/**
 * DP4: lo que ya está desplegado frente a lo nuevo, con las MISMAS peticiones. Para una cuenta de hoy («legado») tiene que dar lo mismo:
 * respuesta, cupo gastado, llamadas al proveedor y a Retador, y lo que se guarda. Lo nuevo solo puede AÑADIR campos informativos.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cargar, cerrarBases, desechar, mundo, postgres, type Mundo } from './banco';
import type { PGlite } from '@electric-sql/pglite';

const reales = JSON.parse(readFileSync(new URL('../conectores/datos-reales.json', import.meta.url), 'utf8'));
test.afterEach(cerrarBases);
const AHORA = Date.now();
const hace = (ms: number) => new Date(AHORA - ms).toISOString();
const H = 3_600_000;
/** Ficha real de AliExpress con las cotizaciones «recientes» (si no, todo saldría caducado). */
const fichaReal = (() => {
  const f = structuredClone(reales.fichas[0].ficha);
  const fresco = (o: any): any => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (k === 'actualizado') o[k] = hace(H); else fresco(o[k]); } return o; };
  for (const v of f.variantes) v.stock = [{ cj: null, pais: null, total: 50, fabrica: null }];
  return fresco(f);
})();
const q = (actualizado: string) => ({ actualizado, variante: 'v1', opciones: [{ nombre: 'Estándar', origen: 'CN', gratis: false, precio: 3.1, diasMin: 7, diasMax: 12 }] });
const fichaSimple = { variantes: [{ vid: 'v1', sku: 's1', nombre: 'Uno', precio: 5, stock: [{ cj: null, pais: null, total: 30, fabrica: null }], pesoGramos: 200 }], envio: { porOrigen: { CN: { US: q(hace(H)) } } } };

const sinOrigen = (l: Mundo['llamadas']) => l.map(({ url, cuerpo }) => { const { origen: _o, ...c } = cuerpo ?? {}; return { url, cuerpo: c }; });
/** Todo lo de antes sigue igual; lo nuevo solo añade los campos permitidos. */
function soloAnade(antes: any, despues: any, permitidos: string[], ruta = '') {
  if (antes && typeof antes === 'object' && !Array.isArray(antes)) {
    for (const k of Object.keys(antes)) soloAnade(antes[k], despues?.[k], permitidos, `${ruta}.${k}`);
    for (const k of Object.keys(despues ?? {})) if (!(k in antes)) assert.ok(permitidos.includes(k), `campo nuevo no previsto: ${ruta}.${k}`);
  } else assert.deepEqual(despues, antes, ruta);
}
const cuotas = async (db: PGlite) => (await db.query(`select "userId", tipo, clave, usado from "UsoCuota" order by 1,2,3`)).rows;
const cuentas = async (db: PGlite) => (await db.query(`select id, plan, "planOrigen" from "User" order by 1`)).rows;

/* ───────── tienda de Retador ───────── */
const cfgBase = { ok: true, version_contrato: 1, tarifas: { hub_usd_por_libra: 2, comision_pct_ganancia: 10, pasarela_pct: 3.5, pasarela_fija_usd: 0.3, pasarela_a_cargo: 'vendedor', comision_base: 'precio_venta_menos_costo_producto_menos_pasarela', ganancia_minima_retador_usd: 1, dias_hub_cuba: [5, 9] },
  categorias: [{ cat: 'hogar', nombre: 'Hogar', subcategorias: ['Varios'] }], limites: { max_variantes: 100 }, capacidades: { envio_resumen: true, resenas_proveedor: true, peso_variante: true } };
async function cifrado(token: string) {
  const enc = new TextEncoder();
  const mat = await crypto.subtle.importKey('raw', enc.encode('clave-de-servicio-de-prueba'), 'HKDF', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('dropshippilot'), info: enc.encode('token-tienda-v1') }, mat, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = new Uint8Array(12); const b = (x: Uint8Array) => btoa(String.fromCharCode(...x));
  return `v1.${b(iv)}.${b(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(token))))}`;
}
const TOKEN = cifrado('dsp_clave_de_prueba_0123456789');
const TIENDA = async () => ({ id: 'tienda', userId: 'USUARIO', platform: 'RETADOR', name: 'R', status: 'CONNECTED', accessTokenEnc: await TOKEN, settings: { vendedorId: 'v' } });
async function tienda(version: 'desplegado' | 'nuevo', mig: boolean, uid: string, vendedor: any, peticiones: any[], preparar?: (db: PGlite) => Promise<unknown>) {
  const m = await mundo(mig, {
    Store: [{ ...(await TIENDA()), userId: uid }], CatalogItem: [{ id: 'real', provider: 'ALIEXPRESS', externalId: '900', title: 'Real', description: 'Texto', images: fichaReal.imagenes }], CatalogItemDetail: [{ itemId: 'real', ficha: fichaReal, fetchedAt: hace(H) }],
    Product: [], ProductVariant: [], ProductImage: [], SyncLog: [], PricingRule: [], OrderItem: [],
  }, (url, c) => url.endsWith('dropship-estado') ? { ok: true, version_contrato: 1, productos: (c?.refs ?? []).map((ref: string) => ({ ref, existe: true, estado: 'activo', variantes: [{ sku: fichaReal.variantes[0].sku, stock: 50, precio_venta_usd: 24.99 }] })) } : url.endsWith('dropship-config') ? { ...cfgBase, vendedor } : url.endsWith('dropship-publicar') ? { ok: true, version_contrato: 1, producto_id: 'rp1', estado: 'activo', url: 'https://r/p', moderacion: 'aprobado', envio_paises: 2, variantes: [] } : { ok: true, version_contrato: 1, productos: [] });
  m.ahora = AHORA;
  await preparar?.(m.db);
  const f = await cargar('retador-tienda', version, m);
  const r = [];
  for (const p of peticiones) r.push(await f(uid, typeof p === 'function' ? p(m) : p));
  return { m, r };
}
/** Los identificadores nuevos son al azar: se igualan para comparar. */
const sinAzar = (x: unknown) => JSON.parse(JSON.stringify(x).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'ID').replace(/#archivado-\w+/g, ''));

const vendedoresDeHoy: [string, any][] = [
  ['gratis suelto', { id: 'v', plan: 'gratis', plan_conjunto: false }], ['conjunto gratis', { id: 'v', plan: 'gratis', plan_conjunto: true }],
  ['conjunto pro', { id: 'v', plan: 'pro', plan_conjunto: true }], ['conjunto premium', { id: 'v', plan: 'premium', plan_conjunto: true }], ['sin datos de plan', { id: 'v' }],
];
test('retador-tienda · con lo que Retador manda HOY, el plan de cada cuenta queda igual que con la función desplegada', async () => {
  for (const uid of ['prueba', 'starter', 'pro', 'medida']) for (const [nombre, vendedor] of vendedoresDeHoy) {
    const hoy = await tienda('desplegado', false, uid, vendedor, [{ accion: 'config', storeId: 'tienda' }]);
    assert.equal(hoy.r[0].cuerpo.ok, true, JSON.stringify(hoy.r[0].cuerpo));
    for (const mig of [true, false]) {
      const x = await tienda('nuevo', mig, uid, vendedor, [{ accion: 'config', storeId: 'tienda' }]);
      assert.deepEqual(x.r, hoy.r, `${uid} · ${nombre}`);
      assert.deepEqual(await cuentas(x.m.db), await cuentas(hoy.m.db), `${uid} · ${nombre}`);
      if (mig) assert.equal((await x.m.db.query<any>(`select count(*)::int n from "User" where "planVersion" <> 'legado'`)).rows[0].n, 0);
    }
    await cerrarBases();
  }
});

test('retador-tienda · nombres o versiones que no se conocen, y la oferta 2027 con la llave apagada, NO cambian a nadie', async () => {
  const raros = [
    { id: 'v', plan: 'starter', plan_conjunto: true }, { id: 'v', plan: 'oro', plan_conjunto: true }, { id: 'v', plan: 'premium', plan_conjunto: true, oferta_version: '2030-01' },
    { id: 'v', plan: 'premium', plan_conjunto: true, oferta_version: '2027-01' }, { id: 'v', plan: 'starter', plan_conjunto: true, oferta_version: '2027-01' },
  ];
  for (const uid of ['prueba', 'starter', 'pro', 'medida']) for (const v of raros) {
    const x = await tienda('nuevo', true, uid, v, [{ accion: 'config', storeId: 'tienda' }]);
    assert.equal(x.r[0].cuerpo.ok, true);
    assert.deepEqual(await cuentas(x.m.db), await cuentas(await postgres(true)), `${uid} ${JSON.stringify(v)}`);
    await cerrarBases();
  }
  // Lo que corregimos: la función de hoy baja a Prueba a quien venía de Retador si llega un nombre que no conoce
  const antes = await tienda('desplegado', false, 'pro', raros[0], [{ accion: 'config', storeId: 'tienda' }]);
  assert.equal((await cuentas(antes.m.db) as any[]).find((u) => u.id === 'pro').plan, 'TRIAL');
});

test('retador-tienda · preparar, publicar y sincronizar: mismas respuestas, mismos precios y lo mismo enviado a Retador; config siempre recién leída', async () => {
  const sku = fichaReal.variantes[0].sku;
  const pasos = [
    { accion: 'config', storeId: 'tienda' }, { accion: 'preparar', storeId: 'tienda', itemId: 'real' },
    { accion: 'publicar', storeId: 'tienda', itemId: 'real', cat: 'hogar', subcat: 'Varios', variantes: [{ sku, precioVentaUsd: 24.99 }], contenido: { descripcion: 'Texto' } },
    { accion: 'publicar', storeId: 'tienda', itemId: 'real', cat: 'hogar', subcat: 'Varios', variantes: [{ sku, precioVentaUsd: 0.5 }], contenido: { descripcion: 'Texto' } },
    (m: Mundo) => ({ accion: 'sincronizar', productId: m.tablas.Product[0]?.id }),
    (m: Mundo) => ({ accion: 'actualizar', productId: m.tablas.Product[0]?.id, variantes: [{ sku, precioVentaUsd: 29.99 }] }),
    { accion: 'inventada' },
  ];
  for (const uid of ['prueba', 'pro', 'medida', 'libre']) {
    const v = { id: 'v', plan: 'gratis', plan_conjunto: false };
    const hoy = await tienda('desplegado', false, uid, v, pasos);
    assert.equal(hoy.r[1].cuerpo.ok, true, JSON.stringify(hoy.r[1].cuerpo).slice(0, 300));
    for (const mig of [true, false]) {
      const x = await tienda('nuevo', mig, uid, v, pasos);
      assert.deepEqual(sinAzar(x.r), sinAzar(hoy.r), uid);
      assert.deepEqual(sinAzar(x.m.llamadas), sinAzar(hoy.m.llamadas), 'las mismas llamadas a Retador, en el mismo orden');
      assert.deepEqual(sinAzar(x.m.tablas.Product), sinAzar(hoy.m.tablas.Product));
    }
    await cerrarBases();
    // Se llegó de verdad hasta el final: publicado, el precio bajo rechazado y el cambio de precio enviado
    assert.deepEqual([2, 3, 4, 5].map((i) => hoy.r[i].cuerpo.ok), [true, false, true, true], JSON.stringify(hoy.r.slice(2, 6).map((x) => x.cuerpo)).slice(0, 900));
    assert.ok(hoy.m.llamadas.some((l) => l.url.endsWith('dropship-publicar')) && hoy.m.llamadas.some((l) => l.url.endsWith('dropship-actualizar')));
    if (uid === 'prueba') console.log(`   publicar → ${JSON.stringify(hoy.r[2].cuerpo).slice(0, 160)}\n   sincronizar → ${JSON.stringify(hoy.r[4].cuerpo).slice(0, 120)}\n   actualizar → ${JSON.stringify(hoy.r[5].cuerpo).slice(0, 120)}`);
  }
});

test('retador-tienda · si la base falla al reservar plaza, no se publica nada', async () => {
  const x = await tienda('nuevo', true, 'prueba', { id: 'v' }, [{ accion: 'publicar', storeId: 'tienda', itemId: 'real', cat: 'hogar', subcat: 'Varios', variantes: [{ sku: fichaReal.variantes[0].sku, precioVentaUsd: 24.99 }] }],
    (db) => (desechar(db), db.exec(`create or replace function reservar_plaza_activo(p_user text, p_clave text) returns jsonb language sql as $$ select '{"permitido":false,"motivo":"usuario"}'::jsonb $$`)));
  assert.equal(x.r[0].cuerpo.ok, false);
  assert.equal(x.m.llamadas.length, 0);
});
