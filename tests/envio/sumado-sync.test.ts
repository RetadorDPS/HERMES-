/**
 * Envío gratis SUMADO AL PRECIO + precio automático + sincronización (v96). Lo importante es el dinero:
 *  · el precio publicado = precio del producto + envío EXACTO (+ su pasarela) al céntimo, ni más ni menos;
 *  · si solo cambia el envío (sube o baja), el precio se ajusta al momento: el comprador no paga de más y el vendedor no pierde;
 *  · el precio automático mueve el precio del PRODUCTO con la regla y después se vuelve a sumar el envío.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planificarSincronizacion, type EntradaPlan } from '../../supabase/functions/_compartido/retador-sync';
import { precioConEnvioSumado, liquidacion, liquidacionEnvioIncluido, type TarifasRetador } from '../../supabase/functions/_compartido/retador-costes';
import { REGLA_POR_DEFECTO } from '../../supabase/functions/_compartido/reglas-precio';

const t: TarifasRetador = { hubUsdPorLibra: 1.99, diasHubCuba: [8, 15], comisionPctGanancia: 15, pasarelaPct: 4.4, pasarelaFijaUsd: 0.3, pasarelaACargo: 'vendedor', gananciaMinimaRetadorUsd: 1 };
const COSTE = 13.54;

function entrada(envioHoy: number, precioProducto: number, publicado: number, extra: Partial<EntradaPlan> = {}): EntradaPlan {
  return {
    locales: [{ sku: 'A', titulo: 'Licuadora blanca', stockProveedorPrevio: 100, precioActual: publicado, costeAntes: COSTE }],
    remotas: new Map([['A', { stock: 100, estimado: false, precio: publicado }]]),
    actuales: new Map([['A', { stock: 100, coste: { total: COSTE, producto: COSTE } }]]),
    tarifas: t, estadoRemoto: 'activo', admiteEnvio: false, envio: null, huellaEnvioPrevia: null, admiteResenas: false, resenas: null, huellaResenasPrevia: null,
    base: 'producto',
    envioSumado: { precioProducto: new Map([['A', precioProducto]]), sumar: (_sku, base) => precioConEnvioSumado(base, COSTE, envioHoy, t).precio },
    ...extra,
  };
}

test('mismo envío y mismo coste: no se toca el precio (nada que mandar)', () => {
  const publicado = precioConEnvioSumado(18.99, COSTE, 19.29, t).precio;
  const plan = planificarSincronizacion(entrada(19.29, 18.99, publicado));
  assert.equal(plan.precios.length, 0);
  assert.equal(plan.pausar, false);
});

test('el envío SUBE: el precio sube al céntimo y al vendedor le queda lo mismo', () => {
  const antes = precioConEnvioSumado(18.99, COSTE, 19.29, t).precio;
  const plan = planificarSincronizacion(entrada(21.0, 18.99, antes));
  assert.equal(plan.precios.length, 1);
  const nuevo = plan.precios[0].nuevo;
  assert.equal(nuevo, precioConEnvioSumado(18.99, COSTE, 21.0, t).precio);
  assert.ok(liquidacionEnvioIncluido(nuevo, COSTE, 21.0, t).neto >= liquidacion(18.99, COSTE, t, COSTE).neto);
  assert.equal(plan.preciosProducto?.A, 18.99);
});

test('el envío BAJA: el precio baja (el comprador no paga de más)', () => {
  const antes = precioConEnvioSumado(18.99, COSTE, 19.29, t).precio;
  const plan = planificarSincronizacion(entrada(15.0, 18.99, antes));
  assert.equal(plan.precios[0].nuevo, precioConEnvioSumado(18.99, COSTE, 15.0, t).precio);
  assert.ok(plan.precios[0].nuevo < antes);
});

test('precio automático + envío gratis: la regla mueve el precio del PRODUCTO y se vuelve a sumar el envío', () => {
  const antes = precioConEnvioSumado(18.99, COSTE, 19.29, t).precio;
  // El coste del proveedor baja a 10,00: la regla propone otro precio de producto
  const e = entrada(19.29, 18.99, antes, {
    actuales: new Map([['A', { stock: 100, coste: { total: 10, producto: 10 } }]]),
    auto: { regla: REGLA_POR_DEFECTO, ultimoCambioMs: null, ahoraMs: Date.now() },
    envioSumado: { precioProducto: new Map([['A', 18.99]]), sumar: (_sku, base) => precioConEnvioSumado(base, 10, 19.29, t).precio },
  });
  const plan = planificarSincronizacion(e);
  assert.equal(plan.precios.length, 1);
  const base = plan.preciosProducto!.A;
  assert.notEqual(base, 18.99, 'la regla cambió el precio del producto');
  assert.equal(plan.precios[0].nuevo, precioConEnvioSumado(base, 10, 19.29, t).precio, 'publicado = producto + envío exacto');
});

test('si falta hoy el envío exacto, no se toca el precio (nunca se estima)', () => {
  const antes = precioConEnvioSumado(18.99, COSTE, 19.29, t).precio;
  const plan = planificarSincronizacion(entrada(19.29, 18.99, antes, { envioSumado: { precioProducto: new Map([['A', 18.99]]), sumar: () => null } }));
  assert.equal(plan.precios.length, 0);
});
