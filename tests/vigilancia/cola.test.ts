/** Cola del vigilante: páginas completas, ociosos cada 60 h y tope de vigilados por plan (urgentes siempre dentro). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aplicarTopeVigilados, INTERVALO_MS, intervaloDe, leerPorPaginas, topeDeCuenta, trozos, ventanaLectura, type Nivel } from '../../supabase/functions/monitor-proveedor/cola';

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

test('P1: con más productos de los que caben, la lectura rota y en pocas vueltas se ven TODOS', () => {
  assert.deepEqual(ventanaLectura(500, 20_000, 7), [[0, 499]]);
  const vistos = new Set<number>();
  for (let vuelta = 0; vuelta < 3; vuelta++) for (const [d, h] of ventanaLectura(50_000, 20_000, vuelta)) for (let i = d; i <= h; i++) vistos.add(i);
  assert.equal(vistos.size, 50_000, 'en 3 vueltas, los 50.000');
  assert.deepEqual(ventanaLectura(50_000, 20_000, 2), [[40_000, 49_999], [0, 9_999]], 'da la vuelta al final');
});

test('P1: ociosos a 60 h solo con la oferta 2027; las cuentas de hoy siguen a 24 h', () => {
  assert.equal(intervaloDe('ocioso', true), 24 * 3_600_000);
  assert.equal(intervaloDe('ocioso', false), 60 * 3_600_000);
  assert.equal(intervaloDe('urgente', true), 3_600_000);
});

test('P1: tope de vigilados por cuenta sin una llamada por cuenta', () => {
  const cap = [{ version: '2027-01', plan: 'GRATIS', vigilados: 0 }, { version: '2027-01', plan: 'PRO', vigilados: 75 }];
  assert.equal(topeDeCuenta({ plan: 'PRO' }, cap), null, 'legado: sin tope');
  assert.equal(topeDeCuenta({ plan: 'TRIAL', planVersion: '2027-01' }, cap), 0, 'Gratis 2027');
  assert.equal(topeDeCuenta({ plan: 'PRO', planVersion: '2027-01' }, cap), 75);
  assert.equal(topeDeCuenta({ plan: 'PRO', planVersion: '2027-01', sinLimite: true }, cap), null);
  assert.equal(topeDeCuenta({ plan: 'STARTER', planVersion: '2027-01' }, cap), 0, 'sin fila: lo prudente');
});
