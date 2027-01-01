/**
 * Catálogo 2027 (propuesta): precios, anual = 10 mensualidades, ahorro de los conjuntos y capacidades de
 * `docs/REVISION_PRECIOS_Y_CAPACIDAD_2027.md`. Si alguien cambia un número, esta prueba lo obliga a cambiarlo aposta.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPACIDAD_DP, CAPACIDAD_RETADOR, NIVELES, PRECIO_MENSUAL, ahorroConjunto, nivelDePlanServidor, precio, puntosClave, filasComparacion } from '../../src/lib/planes/catalogo-2027';

test('precios de lanzamiento propuestos (USD/mes)', () => {
  assert.deepEqual(PRECIO_MENSUAL.dropshippilot, { gratis: 0, starter: 7.99, pro: 14.99, premium: 29.99 });
  assert.deepEqual(PRECIO_MENSUAL.retador, { gratis: 0, starter: 4.99, pro: 9.99, premium: 19.99 });
  assert.deepEqual(PRECIO_MENSUAL.ambas, { gratis: 0, starter: 10.99, pro: 20.99, premium: 42.99 });
});

test('anual = 10 mensualidades, por 12 meses de servicio', () => {
  assert.equal(precio('ambas', 'starter', 'anual').importe, 109.9);
  assert.equal(precio('ambas', 'pro', 'anual').importe, 209.9);
  assert.equal(precio('ambas', 'premium', 'anual').importe, 429.9);
  assert.equal(precio('dropshippilot', 'premium', 'anual').importe, 299.9);
  assert.equal(precio('dropshippilot', 'starter', 'anual').ahorroAnual, 15.98);
  assert.equal(precio('retador', 'gratis', 'anual').importe, 0);
});

test('el conjunto es más barato que la suma: 15,33 / 15,97 / 13,99 %', () => {
  assert.deepEqual(ahorroConjunto('starter', 'mensual'), { importe: 1.99, pct: 15.33 });
  assert.deepEqual(ahorroConjunto('pro', 'mensual'), { importe: 3.99, pct: 15.97 });
  assert.deepEqual(ahorroConjunto('premium', 'mensual'), { importe: 6.99, pct: 13.99 });
  assert.equal(ahorroConjunto('gratis', 'mensual').importe, 0);
});

test('capacidades revisadas: cada página cuenta, Gratis sin vigilancia dedicada, Premium 100 vigilados', () => {
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].paginasNuevasMes), [15, 100, 250, 500]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].paginasPorBusqueda), [1, 2, 3, 4]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].importacionesMes), [5, 30, 100, 250]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].fichasMes), [3, 20, 60, 150]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].cotizacionesMes), [10, 60, 180, 500]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].tanda), [1, 5, 10, 20]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].activos), [5, 25, 75, 100]);
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_DP[n].vigilados), [0, 25, 75, 100]);
  for (const n of NIVELES) assert.ok(CAPACIDAD_DP[n].vigilados <= CAPACIDAD_DP[n].activos, 'los vigilados están dentro de los activos');
  assert.deepEqual(NIVELES.map((n) => CAPACIDAD_RETADOR[n].publicaciones), [20, 50, 150, 500]);
});

test('mapa del plan del servidor: TRIAL es Gratis y A medida nunca se convierte solo en Premium', () => {
  assert.equal(nivelDePlanServidor('TRIAL'), 'gratis');
  assert.equal(nivelDePlanServidor('GRATIS'), 'gratis');
  assert.equal(nivelDePlanServidor('PREMIUM'), 'premium');
  assert.equal(nivelDePlanServidor('ENTERPRISE'), 'a_medida');
  assert.equal(nivelDePlanServidor('LOQUESEA'), null);
});

test('textos sin jerga ni promesas de frecuencia', () => {
  for (const prod of ['ambas', 'dropshippilot', 'retador'] as const) {
    for (const n of NIVELES) {
      const t = puntosClave(prod, n).join(' ');
      assert.doesNotMatch(t, /\b(GB|API|token|cada \d+ (min|h))\b/i);
    }
    assert.ok(filasComparacion(prod).length >= 3);
  }
});
