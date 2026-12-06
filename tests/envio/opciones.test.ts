/**
 * Métodos de envío que compensan, con datos REALES de la base (06/12/2026).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opcionesQueCompensan, noCompensa } from '../../supabase/functions/_compartido/opciones-envio';

// Lámpara de AliExpress 3256811555154868 → España (dos métodos reales)
const lamparaES = [
  { codigo: 'CAINIAO_STANDARD', nombre: 'Envío estándar AliExpress', precio: null, gratis: true, diasMin: 15, diasMax: 24, seguimiento: true, origen: 'CN' },
  { codigo: 'CAINIAO_PREMIUM', nombre: 'AliExpress Premium shipping', precio: 27.4, gratis: false, diasMin: 18, diasMax: 22, seguimiento: true, origen: 'CN' },
];

test('lámpara a España: el gratis es el predeterminado y el Premium no compensa (no llega antes de media)', () => {
  const r = opcionesQueCompensan(lamparaES, 'aliexpress');
  assert.equal(r.length, 1);
  assert.deepEqual(
    { codigo: r[0].codigo, precio: r[0].precio_usd, gratis: r[0].gratis, dias: [r[0].dias_min, r[0].dias_max], pred: r[0].predeterminada, rapida: r[0].mas_rapida, etiqueta: r[0].etiqueta },
    { codigo: 'CAINIAO_STANDARD', precio: 0, gratis: true, dias: [15, 24], pred: true, rapida: true, etiqueta: 'Envío estándar' },
  );
  assert.equal(noCompensa(lamparaES[1], lamparaES), true);
  assert.equal(noCompensa(lamparaES[0], lamparaES), false);
});

// Producto real de CJ 1453924129165152256 → EE. UU. (muestra de sus 31 métodos)
const cjUS = [
  { nombre: 'LuWei Ordinary US', precio: 14.7, diasMin: 5, diasMax: 11 },
  { nombre: 'CJPacket SF Clothing Line', precio: 15, diasMin: 7, diasMax: 12 },
  { nombre: 'CJPacket Ordinary', precio: 16.28, diasMin: 4, diasMax: 9 },
  { nombre: 'YunExpress Ordinary', precio: 17.02, diasMin: 4, diasMax: 7 },
  { nombre: 'YunExpress Sensitive', precio: 18.15, diasMin: 4, diasMax: 7 },
  { nombre: 'CJPacket Fast Ordinary', precio: 22.94, diasMin: 4, diasMax: 6 },
  { nombre: 'DHL Official', precio: 39.6, diasMin: 3, diasMax: 7 },
  { nombre: 'CJPacket Sea', precio: 82.98, diasMin: 25, diasMax: 30 },
];

test('CJ a EE. UU.: de 8 quedan 3 (estándar, rápido y exprés) y el código es el nombre de CJ', () => {
  const r = opcionesQueCompensan(cjUS, 'cj');
  assert.deepEqual(r.map((o) => [o.codigo, o.precio_usd, o.etiqueta, o.predeterminada, o.mas_rapida]), [
    ['LuWei Ordinary US', 14.7, 'Envío estándar', true, false],
    ['CJPacket Ordinary', 16.28, 'Envío rápido', false, false],
    ['YunExpress Ordinary', 17.02, 'Envío exprés', false, true],
  ]);
  assert.equal(noCompensa(cjUS[6], cjUS), true); // DHL: 39,60 y de media 5 días, igual que YunExpress a 17,02
  assert.equal(noCompensa(cjUS[7], cjUS), true); // por barco: más caro y más lento
});

test('sin precio ni «gratis», o sin plazo, no se ofrece (nada se inventa)', () => {
  assert.deepEqual(opcionesQueCompensan([{ nombre: 'X', precio: null, diasMin: 5, diasMax: 9 }, { nombre: 'Y', precio: 3, diasMin: null, diasMax: null }], 'aliexpress'), []);
});

test('AliExpress sin código guardado: código nulo (no se usa el nombre que ve el comprador)', () => {
  const r = opcionesQueCompensan([{ nombre: 'Envío estándar AliExpress', precio: 2.65, diasMin: 14, diasMax: 22 }], 'aliexpress');
  assert.equal(r[0].codigo, null);
});

import { envioParaRetador } from '../../supabase/functions/_compartido/retador-envio';

const fichaLampara = {
  envio: {
    porOrigen: {
      CN: {
        ES: { actualizado: '2026-12-05T20:13:28Z', opciones: lamparaES },
        US: { actualizado: '2026-12-05T20:13:28Z', opciones: [{ codigo: 'CAINIAO_STANDARD', nombre: 'Envío estándar AliExpress', precio: 2.65, gratis: false, diasMin: 14, diasMax: 22, seguimiento: true }] },
      },
    },
  },
};

test('hacia Retador: sin la capacidad no viajan opciones (igual que antes); con ella, solo las que compensan y sin nombre logístico', () => {
  const sin = envioParaRetador(fichaLampara, null)!;
  assert.deepEqual(sin.destinos.map((d) => [d.pais, d.precio_usd, d.gratis, 'opciones' in d]), [['US', 2.65, false, false], ['ES', 0, true, false]]);
  const con = envioParaRetador(fichaLampara, null, { conOpciones: true, proveedor: 'aliexpress' })!;
  const es = con.destinos.find((d) => d.pais === 'ES')!;
  assert.deepEqual(es.opciones, [{ codigo: 'CAINIAO_STANDARD', etiqueta: 'Envío estándar', precio_usd: 0, gratis: true, dias_min: 15, dias_max: 24, seguimiento: true, predeterminada: true, mas_rapida: true, origen: 'CN' }]);
  assert.ok(!JSON.stringify(con).includes('AliExpress'), 'el nombre logístico del proveedor no viaja a Retador');
});

import { envioExactoDeVariante, enviosExactosDeVariante, grupoEnvio, metodosOfrecidos } from '../../supabase/functions/_compartido/opciones-envio';
import { precioConEnvioSumado, liquidacion, liquidacionEnvioIncluido } from '../../supabase/functions/_compartido/retador-costes';

// Licuadora real de CJ: variantes de pesos distintos; el producto se cotizó con la de 727 g
const fichaPesos = {
  variantes: [
    { vid: 'A', sku: 'SKU-A', pesoGramos: 727, largoMm: 100, anchoMm: 100, altoMm: 200 },
    { vid: 'A2', sku: 'SKU-A2', pesoGramos: 727, largoMm: 100, anchoMm: 100, altoMm: 200 }, // gemela de A (otro color)
    { vid: 'B', sku: 'SKU-B', pesoGramos: 1500, largoMm: 100, anchoMm: 100, altoMm: 200 },
  ],
  envio: {
    porOrigen: { CN: { US: { variante: 'A', actualizado: '2026-12-06T00:00:00Z', opciones: [{ nombre: 'CJPacket Ordinary', precio: 9.78, diasMin: 7, diasMax: 12 }] } } },
    porVariante: { B: { CN: { US: { actualizado: '2026-12-06T01:00:00Z', opciones: [{ nombre: 'CJPacket Ordinary', precio: 14.1, diasMin: 7, diasMax: 12 }] } } } },
  },
};

test('envío EXACTO: cada variante usa su cotización o la de una gemela (mismo peso y medidas); nunca la de otra', () => {
  assert.equal(grupoEnvio(fichaPesos.variantes[0]), grupoEnvio(fichaPesos.variantes[1]));
  assert.deepEqual(enviosExactosDeVariante(fichaPesos, fichaPesos.variantes[0]).porPais, { US: 9.78 });
  assert.deepEqual(enviosExactosDeVariante(fichaPesos, fichaPesos.variantes[1]).porPais, { US: 9.78 }); // gemela
  assert.deepEqual(enviosExactosDeVariante(fichaPesos, fichaPesos.variantes[2]).porPais, { US: 14.1 }); // la suya
  const sinSuya = { ...fichaPesos, envio: { porOrigen: fichaPesos.envio.porOrigen } };
  assert.deepEqual(enviosExactosDeVariante(sinSuya, fichaPesos.variantes[2]), { porPais: {}, porCotizar: ['US'] }); // por cotizar, sin inventar
  assert.equal(envioExactoDeVariante(sinSuya, { vid: 'X' }).US, undefined); // sin peso: solo su propia cotización vale
});

test('métodos ofrecidos: sin tocar nada, los que compensan; el más barato siempre va aunque el vendedor no lo marque', () => {
  const pred = metodosOfrecidos(cjUS, 'cj', null).map((o) => o.codigo);
  assert.deepEqual(pred, ['LuWei Ordinary US', 'CJPacket Ordinary', 'YunExpress Ordinary']);
  const elegidos = metodosOfrecidos(cjUS, 'cj', ['DHL Official']);
  assert.deepEqual(elegidos.map((o) => [o.codigo, o.predeterminada]), [['LuWei Ordinary US', true], ['DHL Official', false]]);
});

const tarifas = { hubUsdPorLibra: 1.99, diasHubCuba: [8, 15] as [number, number], comisionPctGanancia: 15, pasarelaPct: 4.4, pasarelaFijaUsd: 0.3, pasarelaACargo: 'vendedor' as const, gananciaMinimaRetadorUsd: 1 };

test('envío gratis = sumar el envío EXACTO al precio: al vendedor le queda lo mismo (compensando la pasarela)', () => {
  const r = precioConEnvioSumado(18.99, 13.54, 9.78, tarifas);
  const sinEnvio = liquidacion(18.99, 13.54, tarifas, 13.54).neto;
  assert.equal(r.netoSinEnvio, sinEnvio);
  assert.ok(r.neto >= sinEnvio, 'nunca gana menos');
  assert.ok(liquidacionEnvioIncluido(r.precio - 0.01, 13.54, 9.78, tarifas).neto < sinEnvio, 'es el precio más bajo que lo consigue');
  assert.ok(r.precio > 18.99 + 9.78, 'con la pasarela a cargo del vendedor, se compensa también la pasarela de lo sumado');
  const sinPasarela = precioConEnvioSumado(18.99, 13.54, 9.78, { ...tarifas, pasarelaACargo: 'retador' as const });
  assert.equal(sinPasarela.precio, 28.77); // 18,99 + 9,78 exactos
});
