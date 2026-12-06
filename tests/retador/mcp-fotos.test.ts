/**
 * Buscar por foto desde el asistente: solo se aceptan fotos de la carpeta del PROPIO vendedor en el almacén de Retador
 * (comprobado el 06/12/2026: `product-images/<vendedor_id>/c-<id>-thumb.jpg`). Cualquier otra dirección se rechaza.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { direccionesFoto, ALMACEN_FOTOS_RETADOR } from '../../supabase/functions/mcp/fotos';

const V = '75efdce3-5678-4c7a-81c5-3b5d9726d839';
const F = '8576dff6-fd39-4569-a210-f82c02c5d65f';
const carpeta = `${ALMACEN_FOTOS_RETADOR}${V}/`;

test('una «ref» da primero la miniatura y después la foto', () => {
  assert.deepEqual(direccionesFoto(`f:${F}`, V), [`${carpeta}c-${F}-thumb.jpg`, `${carpeta}c-${F}.jpg`]);
});

test('la miniatura real se acepta tal cual (sin parámetros)', () => {
  assert.deepEqual(direccionesFoto(`${carpeta}c-${F}-thumb.jpg?t=1`, V), [`${carpeta}c-${F}-thumb.jpg`]);
});

test('la foto grande prueba antes su miniatura', () => {
  assert.deepEqual(direccionesFoto(`${carpeta}c-${F}.jpg`, V), [`${carpeta}c-${F}-thumb.jpg`, `${carpeta}c-${F}.jpg`]);
});

test('se rechaza lo que no es de la carpeta del vendedor', () => {
  const otro = 'f8c0f099-d81e-47dd-8b32-cce28198b5f3';
  assert.equal(direccionesFoto(`${ALMACEN_FOTOS_RETADOR}${otro}/c-${F}-thumb.jpg`, V), null); // otro vendedor
  assert.equal(direccionesFoto(`https://ae01.alicdn.com/kf/S1.jpg`, V), null); // otro servidor
  assert.equal(direccionesFoto(`http://${carpeta.slice(8)}c-${F}.jpg`, V), null); // sin https
  assert.equal(direccionesFoto(`${carpeta}sub/c-${F}.jpg`, V), null); // subcarpetas
  assert.equal(direccionesFoto(`${carpeta}..%2F..%2Fsecreto.jpg`, V), null); // escapar de la carpeta
  assert.equal(direccionesFoto(`${carpeta}c-${F}.gif`, V), null); // formato que AliExpress no admite
  assert.equal(direccionesFoto(`f:${F}`, 'no-es-un-id'), null); // vendedor no válido
  assert.equal(direccionesFoto('iVBORw0KGgoAAAANSUhEUg', V), null); // una imagen en base64
});
