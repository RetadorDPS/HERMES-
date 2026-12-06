/**
 * Coste EXACTO de varias unidades (v97, «vale tanto y punto»), con los datos reales comprobados el 06/12/2026:
 *  · chaleco de AliExpress: límite real 10 por pedido (con más, AliExpress rechaza el pedido); 2 unidades a EE. UU. = 1,99 de envío;
 *  · proyector de AliExpress: anuncia precio por volumen (≥3: 128,83) que se enseña pero NO se descuenta;
 *  · licuadora de CJ: 3 unidades a EE. UU. = 47,63 de envío (una sola: 19,29; multiplicar habría cobrado 57,87).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCantidad, envioCantidad } from '../../supabase/functions/_compartido/cantidades';

const op = (precio: number, dMin: number, dMax: number, codigo: string) => ({ codigo, nombre: codigo, precio, gratis: false, diasMin: dMin, diasMax: dMax });

const chaleco = {
  variantes: [
    { vid: 'V1', sku: 'S-BLACK', nombre: 'Black · S', precio: 18.29, limiteCompra: 10, stock: [{ total: 34 }], pesoGramos: 300 },
    { vid: 'V2', sku: 'M-BLACK', nombre: 'Black · M', precio: 19.75, limiteCompra: 10, stock: [{ total: 34 }], pesoGramos: 300 },
  ],
  envio: { porCantidad: { V1: { '2': { CN: { US: { opciones: [op(1.99, 9, 16, 'CAINIAO_FULFILLMENT_STD')], actualizado: '2026-12-06T13:24:46Z' } } } } } },
};

test('más unidades que el límite real del proveedor: se niega y lo explica', () => {
  const r = calcularCantidad(chaleco, 'V1', 11, 'US', 'aliexpress');
  assert.equal(r.sePuede, false);
  assert.equal(r.maximo, 10);
  assert.match(r.motivo!, /solo permite 10 unidades/);
});

test('2 unidades: producto 2 × precio real y el envío REAL de las 2 juntas (no el doble)', () => {
  const r = calcularCantidad(chaleco, 'V1', 2, 'US', 'aliexpress');
  assert.equal(r.sePuede, true);
  assert.equal(r.costeProductoUsd, 36.58);
  assert.equal(r.envio?.metodos[0].precio_usd, 1.99);
  assert.equal(r.totalUsd, 38.57);
});

test('una gemela (mismo peso y medidas) usa la cotización exacta de su gemela para la misma cantidad', () => {
  const r = calcularCantidad(chaleco, 'V2', 2, 'US', 'aliexpress');
  assert.equal(r.envio?.metodos[0].precio_usd, 1.99);
  assert.equal(r.costeProductoUsd, 39.5);
});

test('sin cotización para esa cantidad: «por cotizar», nunca se multiplica el envío de una', () => {
  const r = calcularCantidad(chaleco, 'V1', 3, 'US', 'aliexpress');
  assert.equal(r.envio, null);
  assert.equal(r.totalUsd, null);
  assert.equal(r.sePuede, false);
  assert.equal(envioCantidad(chaleco, chaleco.variantes[0], 3, 'US'), null);
});

test('precio por volumen: se enseña el tramo pero el coste usa el precio de una unidad', () => {
  const proyector = { variantes: [{ vid: 'P1', sku: 'P1', nombre: '64G', precio: 130.15, limiteCompra: null, stock: [{ total: 50 }], preciosVolumen: [{ desde: 3, precio: 128.83 }, { desde: 5, precio: 127.52 }, { desde: 7, precio: 126.2 }] }], envio: {} };
  const r = calcularCantidad(proyector, 'P1', 6, 'US', 'aliexpress');
  assert.deepEqual(r.precioVolumenAnunciado, { desde: 5, precio: 127.52 });
  assert.equal(r.costeProductoUsd, 780.9);
  assert.equal(r.limiteProveedor, null, 'sin dato de límite no hay tope (nunca se supone 1)');
});

test('CJ: 3 licuadoras = envío real de las 3 (47,63), no 3 × 19,29', () => {
  const licuadora = {
    variantes: [{ vid: 'L1', sku: 'CJJD112318801AZ', nombre: 'White', precio: 13.54, stock: [{ pais: 'CN', cj: 0, fabrica: 40000 }], pesoGramos: 660 }],
    envio: { porCantidad: { L1: { '3': { CN: { US: { opciones: [op(47.63, 15, 25, 'CJPacket FJTY Eub Special Line'), op(53.19, 7, 13, 'CJPacket SP Sensitive')], actualizado: '2026-12-06T13:30:00Z' } } } } } },
  };
  const r = calcularCantidad(licuadora, 'L1', 3, 'US', 'cj');
  assert.equal(r.envio?.metodos[0].precio_usd, 47.63);
  assert.notEqual(r.envio?.metodos[0].precio_usd, Math.round(3 * 19.29 * 100) / 100);
  assert.equal(r.totalUsd, 88.25);
  assert.equal(r.existencias, 40000);
});
