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

/* ───────── vigilante ───────── */
const DIA = 24 * H;
const producto = (id: string, userId: string, ext: string, extra: any = {}) => ({ id, userId, storeId: 't', supplierId: 'sA', supplierProductId: ext, storeProductId: `r-${id}`, status: 'ACTIVE', stockTotal: 50, isMonitored: true, createdAt: hace(40 * DIA), rawPayload: {}, ...extra });
const itemCat = (ext: string, vence: number, provider = 'ALIEXPRESS', lastSync = 7 * H) => ({ id: `c${ext}`, provider, externalId: ext, refreshDueAt: new Date(AHORA + vence).toISOString(), lastSyncedAt: hace(lastSync), rawPayload: { monitor: { fichaCompletaEn: hace(DIA), envioRevisadoEn: hace(DIA) } } });
const MONITOR = () => ({
  Supplier: [{ id: 'sA', type: 'ALIEXPRESS' }, { id: 'sC', type: 'CJ_DROPSHIPPING' }],
  Product: [
    producto('p01', 'prueba', '1'), producto('p02', 'starter', '2', { stockTotal: 2 }), producto('p03', 'pro', '3', { createdAt: hace(2 * DIA) }),
    producto('p04', 'medida', '4', { supplierId: 'sC' }), producto('p05', 'libre', '5', { supplierId: 'sC' }), producto('p06', 'admin', '6'),
    producto('p07', 'pro', '1'), producto('p08', 'pro', '8'), producto('p09', 'prueba', '9', { status: 'DRAFT' }), producto('p10', 'prueba', '10', { isMonitored: false }),
    producto('p11', 'pro', '11', { supplierId: 'sC', createdAt: hace(DIA) }),
  ],
  OrderItem: [{ id: 'o1', productId: 'p06', orderId: 'ped' }], Order: [{ id: 'ped', status: 'PAID', orderedAt: hace(DIA) }],
  CatalogItem: [itemCat('1', -5 * H), itemCat('2', 5 * H), itemCat('3', -4 * H), itemCat('4', -3 * H, 'CJ_DROPSHIPPING'), itemCat('5', -2 * H, 'CJ_DROPSHIPPING'), itemCat('6', -H), itemCat('8', 3 * H),
    { ...itemCat('11', 3 * H, 'CJ_DROPSHIPPING'), rawPayload: { monitor: { fichaCompletaEn: hace(20 * DIA), envioRevisadoEn: hace(6 * DIA) } } }],
  CatalogItemDetail: [{ itemId: 'c11', ficha: { envio: { porOrigen: { CN: { US: q(hace(6 * DIA)), ES: q(hace(7 * DIA)) } } } } }, { itemId: 'c3', ficha: {} }],
  ProductVariant: [{ id: 'va', productId: 'p01', supplierVariantId: 'v', sku: 's', isActive: true }], SyncLog: [], UsoProveedorDia: [], TurnoProveedor: [],
  __rpc: [{ monitor_secreto_valido: (a: any) => a.p_secreto === 'bueno', monitor_adquirir: () => true, monitor_liberar: () => null, tomar_turno_proveedor: () => true, soltar_turno_proveedor: () => null, sumar_llamadas_proveedor: () => null }],
});
const redMonitor = (limite: boolean) => (url: string, c: any) => url.endsWith('retador-tienda') ? { ok: true, enviado: false }
  : limite ? { ok: false, error: 'Api call limit', llamadasAAliExpress: 1, informe: [] }
    : { ok: true, llamadasACj: c.ids?.length ?? 1, informe: (c.ids ?? []).map((id: string) => ({ id, ok: id !== 'c4', ...(id === 'c4' ? { error: 'sin respuesta' } : {}), cambios: id === 'c1' ? [{ tipo: 'AGOTADO', vid: 'v', nombre: 'V', antes: 3, ahora: 0 }] : [] })) };

async function vueltas(version: 'desplegado' | 'nuevo', mig: boolean, limite: boolean, maximo = 6) {
  const m = await mundo(mig, MONITOR() as any, redMonitor(limite));
  const f = await cargar('monitor-proveedor', version, m);
  const r = [];
  // Cuatro días de barridos cada 10 minutos serían 576 vueltas; con una por hora ya se ven todos los plazos (1 h, 6 h y 24 h)
  for (let h = 0; h < 96; h += 1) { m.ahora = AHORA + h * H; r.push((await f('x', { maximo }, { 'x-monitor-secreto': 'bueno' })).cuerpo); }
  return { m, r };
}
for (const limite of [false, true]) {
  test(`monitor-proveedor · 96 vueltas${limite ? ' con el proveedor pidiendo calma' : ''}: mismas llamadas, mismos plazos y mismos avisos para las cuentas de hoy`, async () => {
    const hoy = await vueltas('desplegado', false, limite);
    for (const mig of [true, false]) {
      const x = await vueltas('nuevo', mig, limite);
      hoy.r.forEach((r, i) => { soloAnade(r, x.r[i], ['fueraDelPlan'], `vuelta ${i}`); assert.equal(x.r[i].fueraDelPlan ?? 0, 0); });
      assert.deepEqual(sinOrigen(x.m.llamadas), sinOrigen(hoy.m.llamadas));
      assert.deepEqual(x.m.escrituras, hoy.m.escrituras, 'lo que guarda (plazos y avisos) es idéntico');
    }
    assert.ok(hoy.m.llamadas.length > 20, `se ejercitó de verdad (${hoy.m.llamadas.length})`);
  });
}
test('monitor-proveedor: sin la clave del barrido no hace nada', async () => {
  const m = await mundo(true, MONITOR() as any, redMonitor(false)); m.ahora = AHORA;
  const f = await cargar('monitor-proveedor', 'nuevo', m);
  assert.equal((await f('admin', {}, { 'x-monitor-secreto': 'malo' })).estado, 401);
  assert.equal((await f('admin', {})).estado, 401);
  assert.equal(m.llamadas.length, 0);
});

