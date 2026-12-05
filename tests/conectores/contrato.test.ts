/**
 * CJ y AliExpress cumplen el contrato común de conectores TAL COMO ESTÁN (datos reales de la base, sin llamar a ningún proveedor),
 * y las comprobaciones detectan lo que el contrato prohíbe (números imposibles, códigos que Retador rechaza, fichas sin variantes…).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  envioMasBarato, existenciasVariante, problemasBusqueda, problemasFicha, problemasResultado,
  type EnvioFicha, type FichaNormalizada,
} from '../../supabase/functions/_compartido/conector';

const datos = JSON.parse(readFileSync(new URL('./datos-reales.json', import.meta.url), 'utf8')) as {
  fichas: Array<{ proveedor: string; ficha: FichaNormalizada }>;
  busquedas: Record<string, unknown[]>;
};

test('las fichas reales de CJ y AliExpress cumplen el contrato', () => {
  const proveedores = new Set(datos.fichas.map((f) => f.proveedor));
  assert.ok(proveedores.has('CJ_DROPSHIPPING') && proveedores.has('ALIEXPRESS'), 'hay fichas de los dos proveedores');
  for (const { proveedor, ficha } of datos.fichas) assert.deepEqual(problemasFicha(ficha), [], `${proveedor} ${ficha.pid}`);
});

test('las búsquedas reales cumplen el contrato', () => {
  for (const [proveedor, resultados] of Object.entries(datos.busquedas)) {
    assert.deepEqual(problemasBusqueda({ ok: true, resultados }), [], proveedor);
  }
});

test('las comprobaciones detectan lo que el contrato prohíbe', () => {
  const bueno = datos.busquedas.ALIEXPRESS[0] as Record<string, unknown>;
  assert.ok(problemasResultado({ ...bueno, stock: -1 }).some((m) => m.includes('stock')), 'un stock negativo no vale');
  assert.ok(problemasResultado({ ...bueno, stock: '12' }).some((m) => m.includes('stock')), 'un stock en texto no vale');
  assert.deepEqual(problemasResultado({ ...bueno, stock: null }), [], 'stock desconocido = null');
  assert.ok(problemasResultado({ ...bueno, precioUsd: 0 }).length > 0, 'un precio 0 no vale');
  assert.ok(problemasResultado({ ...bueno, url: 'http://x' }).length > 0, 'sin https no vale');
  assert.ok(problemasBusqueda({ ok: true, resultados: [bueno, bueno] }).some((m) => m.includes('repetido')));
  assert.ok(problemasBusqueda({ ok: false }).length > 0, 'un fallo sin mensaje para personas no vale');
  assert.deepEqual(problemasBusqueda({ ok: false, error: 'El proveedor no respondió' }), []);

  const ficha = structuredClone(datos.fichas[0].ficha);
  assert.ok(problemasFicha({ ...ficha, variantes: [] }).some((m) => m.includes('sin variantes')));
  const conSkuMalo = structuredClone(ficha);
  conSkuMalo.variantes[0].sku = 'ROJO "grande"';
  assert.ok(problemasFicha(conSkuMalo).some((m) => m.includes('sku')));
  // Un almacén sin envío a un país se guarda con la lista vacía (CJ): es válido. Una opción sin precio que no es gratis, no.
  const sinOpciones = structuredClone(ficha);
  Object.values(Object.values(sinOpciones.envio!.porOrigen)[0])[0].opciones = [];
  assert.deepEqual(problemasFicha(sinOpciones), []);
  const sinPrecio = structuredClone(ficha);
  const opcion = Object.values(Object.values(sinPrecio.envio!.porOrigen)[0])[0].opciones[0];
  opcion.precio = null; opcion.gratis = false;
  assert.ok(problemasFicha(sinPrecio).some((m) => m.includes('precio inválido')));
  const alReves = structuredClone(ficha);
  const op2 = Object.values(Object.values(alReves.envio!.porOrigen)[0])[0].opciones[0];
  op2.diasMin = 20; op2.diasMax = 5;
  assert.ok(problemasFicha(alReves).some((m) => m.includes('diasMin > diasMax')));
});

test('existencias: sin dato no es cero', () => {
  assert.equal(existenciasVariante({ stock: [{ pais: null, total: null }] }), null);
  assert.equal(existenciasVariante({ stock: [{ pais: 'CN', total: 3 }, { pais: 'US', total: 2 }] }), 5);
  assert.equal(existenciasVariante({ stock: [] }), null);
});

test('envío más barato: gratis cuenta como 0 y un país sin cotizar es null', () => {
  const e: EnvioFicha = {
    porOrigen: {
      CN: { US: { opciones: [{ nombre: 'A', precio: 4, diasMin: 7, diasMax: 12 }, { nombre: 'B', precio: null, gratis: true, diasMin: 10, diasMax: 20 }], variante: '1', actualizado: '2026-12-05T00:00:00Z' } },
      US: { US: { opciones: [{ nombre: 'C', precio: 2, diasMin: 2, diasMax: 5 }], variante: '1', actualizado: '2026-12-05T00:00:00Z' } },
    },
    sinServicio: {},
  };
  assert.deepEqual(envioMasBarato(e, 'US'), { origen: 'CN', precio: 0, diasMin: 10, diasMax: 20 });
  assert.equal(envioMasBarato(e, 'ES'), null);
  const real = datos.fichas.find((f) => f.proveedor === 'CJ_DROPSHIPPING')!.ficha;
  assert.equal(envioMasBarato(real.envio, 'US')?.precio, 18.1);
});
