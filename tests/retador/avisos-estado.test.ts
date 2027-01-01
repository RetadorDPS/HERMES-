/** Avisos de Retador: idempotentes, pero un aviso fallado o cortado se vuelve a hacer. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debeProcesarseAviso } from '../../supabase/functions/retador-avisos/avisos-estado';

const ahora = Date.parse('2027-01-01T12:00:00Z');
test('nuevo sí; hecho bien no; hecho con error sí', () => {
  assert.equal(debeProcesarseAviso(null, ahora), true);
  assert.equal(debeProcesarseAviso({ procesadoEn: '2027-01-01T11:00:00Z', error: null }, ahora), false);
  assert.equal(debeProcesarseAviso({ procesadoEn: '2027-01-01T11:00:00Z', error: 'HTTP 500' }, ahora), true);
});
test('a medias: en marcha no se duplica; cortado hace más de 2 min se rehace', () => {
  assert.equal(debeProcesarseAviso({ procesadoEn: null, recibidoEn: '2027-01-01T11:59:30' }, ahora), false);
  assert.equal(debeProcesarseAviso({ procesadoEn: null, recibidoEn: '2027-01-01T11:50:00' }, ahora), true);
});

import { reclamarAviso, type AlmacenAvisos } from '../../supabase/functions/retador-avisos/avisos-estado';

/** Almacén en memoria con las MISMAS garantías que la base: insertar por clave primaria y actualización condicionada atómica. */
function almacen() {
  const filas = new Map<string, { procesadoEn: string | null; error: string | null; recibidoEn: string }>();
  let reloj = '2027-01-01T12:00:00.000Z';
  const a: AlmacenAvisos & { filas: typeof filas; poner: (id: string, f: any) => void } = {
    filas,
    poner: (id, f) => filas.set(id, f),
    async insertar(f) { await Promise.resolve(); if (filas.has(f.id)) return 'duplicado'; filas.set(f.id, { procesadoEn: null, error: null, recibidoEn: reloj }); return 'insertado'; },
    async reclamarSiLibre(id, limite, ahoraIso) {
      await Promise.resolve();
      const f = filas.get(id);
      if (!f) return false;
      const libre = f.error !== null || (f.procesadoEn === null && f.recibidoEn < limite);
      if (!libre) return false;
      filas.set(id, { procesadoEn: null, error: null, recibidoEn: ahoraIso });
      return true;
    },
  };
  return a;
}

test('P1: dos avisos iguales a la vez → solo uno se procesa', async () => {
  const al = almacen();
  const fila = { id: 'av-1', tipo: 'pedido_nuevo', vendedorId: 'v' };
  const r = await Promise.all([reclamarAviso(al, fila, ahora), reclamarAviso(al, fila, ahora), reclamarAviso(al, fila, ahora)]);
  assert.deepEqual(r.filter((x) => x === 'mio').length, 1);
});

test('P1: aviso que falló se reclama UNA vez aunque lleguen dos reintentos a la vez; uno hecho bien nunca', async () => {
  const al = almacen();
  al.poner('av-err', { procesadoEn: '2027-01-01T11:00:00.000Z', error: 'HTTP 500', recibidoEn: '2027-01-01T11:00:00.000Z' });
  const r = await Promise.all([reclamarAviso(al, { id: 'av-err', tipo: 'pedido_nuevo', vendedorId: 'v' }, ahora), reclamarAviso(al, { id: 'av-err', tipo: 'pedido_nuevo', vendedorId: 'v' }, ahora)]);
  assert.equal(r.filter((x) => x === 'mio').length, 1);
  al.poner('av-ok', { procesadoEn: '2027-01-01T11:00:00.000Z', error: null, recibidoEn: '2027-01-01T11:00:00.000Z' });
  assert.equal(await reclamarAviso(al, { id: 'av-ok', tipo: 'pedido_nuevo', vendedorId: 'v' }, ahora), 'duplicado');
  // Fallo al anotar → error (Retador reintentará)
  const roto: AlmacenAvisos = { insertar: async () => 'error', reclamarSiLibre: async () => 'error' };
  assert.equal(await reclamarAviso(roto, { id: 'x', tipo: 't', vendedorId: null }, ahora), 'error');
});
