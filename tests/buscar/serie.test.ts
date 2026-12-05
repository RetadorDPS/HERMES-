/**
 * «Los dos» del buscador: se pregunta a los proveedores EN SERIE (nunca a la vez), si uno falla el otro sigue, y los
 * resultados se intercalan sin repetir y sin juntar productos de proveedores distintos.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarEnSerie, claveResultado, intercalar, PROVEEDORES_EN_SERIE, type PaginaBusqueda, type ProveedorBusqueda, type ResultadoBusqueda } from '../../src/lib/real/buscar';

const res = (proveedor: ProveedorBusqueda, externalId: string): ResultadoBusqueda => ({
  externalId, proveedor, titulo: `Producto ${externalId}`, imagen: null, precioUsd: 1, popularidad: null, categoria: null, stock: null, url: 'https://x', itemId: null,
});
const pagina = (proveedor: ProveedorBusqueda, ids: string[]): PaginaBusqueda => ({
  proveedor, buscado: 'x', pagina: 1, total: ids.length, hayMas: false, resultados: ids.map((i) => res(proveedor, i)), ordenAplicado: true, gastado: 1, desdeCache: false,
});

test('en serie: nunca dos llamadas a la vez y en el orden fijo', async () => {
  let enCurso = 0;
  let maximo = 0;
  const orden: string[] = [];
  const falso = async (p: ProveedorBusqueda) => {
    enCurso++;
    maximo = Math.max(maximo, enCurso);
    orden.push(p);
    await new Promise((r) => setTimeout(r, 15));
    enCurso--;
    return pagina(p, ['1']);
  };
  const r = await buscarEnSerie(PROVEEDORES_EN_SERIE.map((p) => ({ proveedor: p, pagina: 1 })), 'x', falso);
  assert.equal(maximo, 1);
  assert.deepEqual(orden, ['ALIEXPRESS', 'CJ_DROPSHIPPING']);
  assert.ok(r.every((x) => x.pagina && !x.error));
});

test('si un proveedor falla, el otro sigue y su error va aparte', async () => {
  const falso = async (p: ProveedorBusqueda) => {
    if (p === 'ALIEXPRESS') throw new Error('Hay otra consulta en curso');
    return pagina(p, ['a']);
  };
  const r = await buscarEnSerie(PROVEEDORES_EN_SERIE.map((p) => ({ proveedor: p, pagina: 1 })), 'x', falso);
  assert.equal(r[0].error, 'Hay otra consulta en curso');
  assert.equal(r[0].pagina, null);
  assert.equal(r[1].pagina?.resultados.length, 1);
});

test('intercalar: uno y uno, sin repetir, y el mismo número en dos proveedores son dos productos', () => {
  const ali = [res('ALIEXPRESS', '1'), res('ALIEXPRESS', '2'), res('ALIEXPRESS', '3'), res('ALIEXPRESS', '1')];
  const cj = [res('CJ_DROPSHIPPING', '1'), res('CJ_DROPSHIPPING', '9')];
  const m = intercalar([ali, cj]);
  assert.deepEqual(m.map(claveResultado), ['ALIEXPRESS:1', 'CJ_DROPSHIPPING:1', 'ALIEXPRESS:2', 'CJ_DROPSHIPPING:9', 'ALIEXPRESS:3']);
  assert.deepEqual(intercalar([ali.slice(0, 2)]).map((x) => x.externalId), ['1', '2'], 'con un solo proveedor queda igual');
  assert.deepEqual(intercalar([]), []);
});
