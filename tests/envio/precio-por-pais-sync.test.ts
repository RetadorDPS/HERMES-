/**
 * Envío gratis con PRECIO POR PAÍS + precio automático + sincronización (v97). Lo importante es el dinero:
 *  · el precio del producto es el de siempre (el comprador de cualquier país lo paga más su envío);
 *  · en cada país con envío gratis el precio es producto + envío EXACTO de ESE país (+ su pasarela): si dos países cuestan distinto
 *    enviar, sus precios son distintos (nunca uno solo para todos);
 *  · si el envío de un país cambia, solo cambia el precio de ese país; el precio automático mueve el precio del producto y los de cada
 *    país se recalculan con él.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planificarSincronizacion, preciosPaisDistintos, type EntradaPlan } from '../../supabase/functions/_compartido/retador-sync';
import { precioConEnvioSumado, liquidacion, liquidacionEnvioIncluido, type TarifasRetador } from '../../supabase/functions/_compartido/retador-costes';
import { REGLA_POR_DEFECTO } from '../../supabase/functions/_compartido/reglas-precio';

const t: TarifasRetador = { hubUsdPorLibra: 1.99, diasHubCuba: [8, 15], comisionPctGanancia: 15, pasarelaPct: 4.4, pasarelaFijaUsd: 0.3, pasarelaACargo: 'vendedor', gananciaMinimaRetadorUsd: 1 };
const COSTE = 13.54;
const porPais = (base: number, envios: Record<string, number>, coste = COSTE) => Object.fromEntries(Object.entries(envios).map(([p, e]) => [p, precioConEnvioSumado(base, coste, e, t).precio]));

function entrada(enviosHoy: Record<string, number>, base: number, previos: Record<string, number>, extra: Partial<EntradaPlan> = {}): EntradaPlan {
  return {
    locales: [{ sku: 'A', titulo: 'Licuadora blanca', stockProveedorPrevio: 100, precioActual: base, costeAntes: COSTE }],
    remotas: new Map([['A', { stock: 100, estimado: false, precio: base }]]),
    actuales: new Map([['A', { stock: 100, coste: { total: COSTE, producto: COSTE } }]]),
    tarifas: t, estadoRemoto: 'activo', admiteEnvio: false, envio: null, huellaEnvioPrevia: null, admiteResenas: false, resenas: null, huellaResenasPrevia: null,
    base: 'producto',
    preciosPais: { previos: new Map([['A', previos]]), calcular: (_sku, b) => porPais(b, enviosHoy) },
    ...extra,
  };
}

test('dos países con envío distinto tienen precios distintos, y a cada uno le queda lo mismo al vendedor', () => {
  const p = porPais(18.99, { US: 19.29, ES: 9.1 });
  assert.ok(p.US > p.ES, 'EE. UU. cuesta más enviar: su precio es mayor');
  const sinEnvio = liquidacion(18.99, COSTE, t, COSTE).neto;
  assert.ok(liquidacionEnvioIncluido(p.US, COSTE, 19.29, t).neto >= sinEnvio - 0.01);
  assert.ok(liquidacionEnvioIncluido(p.ES, COSTE, 9.1, t).neto >= sinEnvio - 0.01);
});

test('mismo envío y mismo coste: nada que mandar', () => {
  const plan = planificarSincronizacion(entrada({ US: 19.29, ES: 9.1 }, 18.99, porPais(18.99, { US: 19.29, ES: 9.1 })));
  assert.equal(plan.preciosPais, undefined);
  assert.equal(plan.precios.length, 0);
  assert.equal(plan.hayCambios, false);
});

test('sube el envío a EE. UU.: cambia SOLO el precio de EE. UU., al céntimo; el precio del producto no se toca', () => {
  const plan = planificarSincronizacion(entrada({ US: 21, ES: 9.1 }, 18.99, porPais(18.99, { US: 19.29, ES: 9.1 })));
  assert.equal(plan.precios.length, 0, 'el precio del producto sigue igual');
  assert.equal(plan.preciosPais?.A.US, precioConEnvioSumado(18.99, COSTE, 21, t).precio);
  assert.equal(plan.preciosPais?.A.ES, porPais(18.99, { ES: 9.1 }).ES);
  assert.equal(plan.hayCambios, true);
});

test('baja el envío: el precio de ese país baja (el comprador no paga de más)', () => {
  const antes = porPais(18.99, { US: 19.29 });
  const plan = planificarSincronizacion(entrada({ US: 15 }, 18.99, antes));
  assert.ok(plan.preciosPais!.A.US < antes.US);
});

test('precio automático + envío gratis: la regla mueve el precio del producto y cada país se recalcula con él', () => {
  const e = entrada({ US: 19.29, ES: 9.1 }, 18.99, porPais(18.99, { US: 19.29, ES: 9.1 }), {
    actuales: new Map([['A', { stock: 100, coste: { total: 10, producto: 10 } }]]),
    auto: { regla: REGLA_POR_DEFECTO, ultimoCambioMs: null, ahoraMs: Date.now() },
  });
  e.preciosPais = { previos: new Map([['A', porPais(18.99, { US: 19.29, ES: 9.1 })]]), calcular: (_s, b) => porPais(b, { US: 19.29, ES: 9.1 }, 10) };
  const plan = planificarSincronizacion(e);
  assert.equal(plan.precios.length, 1);
  const base = plan.precios[0].nuevo;
  assert.notEqual(base, 18.99);
  assert.deepEqual(plan.preciosPais?.A, porPais(base, { US: 19.29, ES: 9.1 }, 10));
});

test('si hoy falta el envío exacto, no se tocan los precios por país (nunca se estima)', () => {
  const e = entrada({ US: 19.29 }, 18.99, porPais(18.99, { US: 19.29 }));
  e.preciosPais = { previos: e.preciosPais!.previos, calcular: () => null };
  assert.equal(planificarSincronizacion(e).preciosPais, undefined);
});

test('preciosPaisDistintos: otro país o medio céntimo', () => {
  assert.equal(preciosPaisDistintos({ US: 10 }, { US: 10.004 }), false);
  assert.equal(preciosPaisDistintos({ US: 10 }, { US: 10.01 }), true);
  assert.equal(preciosPaisDistintos({ US: 10 }, { US: 10, ES: 9 }), true);
});
