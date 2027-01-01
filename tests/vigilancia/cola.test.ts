/** Cola del vigilante: páginas completas, ociosos cada 60 h y tope de vigilados por plan (urgentes siempre dentro). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aplicarTopeVigilados, INTERVALO_MS, leerPorPaginas, trozos, type Nivel } from '../../supabase/functions/monitor-proveedor/cola';

test('ocioso entre 48 y 72 h; urgente y normal como antes', () => {
  assert.equal(INTERVALO_MS.urgente, 3_600_000);
  assert.equal(INTERVALO_MS.normal, 6 * 3_600_000);
  assert.ok(INTERVALO_MS.ocioso >= 48 * 3_600_000 && INTERVALO_MS.ocioso <= 72 * 3_600_000);
});

test('lee las 2.500 filas por páginas (antes se cortaba en 2.000)', async () => {
  const todas = Array.from({ length: 2500 }, (_, i) => i);
  const r = await leerPorPaginas(async (d, h) => ({ data: todas.slice(d, h + 1) }));
  assert.equal(r.filas.length, 2500);
  assert.equal(r.cortado, false);
  const freno = await leerPorPaginas(async (d, h) => ({ data: todas.slice(d, h + 1) }), 2000);
  assert.equal(freno.cortado, true, 'si hay más del freno lo dice');
  await assert.rejects(leerPorPaginas(async () => ({ data: null, error: 'x' })));
  assert.deepEqual(trozos([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

test('tope por plan: sin tope (legado) todo dentro; con tope, primero urgentes y luego los más recientes', () => {
  const p = (id: string, userId: string, createdAt: string) => ({ id, userId, createdAt });
  const lista = [p('a', 'u1', '2026-01-01'), p('b', 'u1', '2026-06-01'), p('c', 'u1', '2026-03-01'), p('urg', 'u1', '2025-01-01'), p('x', 'u2', '2026-01-01')];
  const nivel = (x: { id: string }): Nivel => (x.id === 'urg' ? 'urgente' : 'ocioso');
  const sin = aplicarTopeVigilados(lista, () => null, nivel);
  assert.equal(sin.dentro.length, 5);
  const con = aplicarTopeVigilados(lista, (u) => (u === 'u1' ? 1 : null), nivel);
  assert.deepEqual(con.dentro.map((x) => x.id).sort(), ['b', 'urg', 'x']);
  assert.deepEqual(con.fueraPorCuenta, { u1: 2 });
  const gratis = aplicarTopeVigilados(lista, (u) => (u === 'u1' ? 0 : null), nivel);
  assert.deepEqual(gratis.dentro.map((x) => x.id).sort(), ['urg', 'x'], 'Gratis 2027: sin vigilancia periódica, lo urgente sí');
});
