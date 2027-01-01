/**
 * Contrato del plan conjunto 2027: el archivo que comparte DropshipPilot con Retador (`docs/contratos/plan-conjunto-2027.json`), el
 * catálogo de la pantalla y los límites de la base dicen LO MISMO. Y la comisión sale siempre de Retador, nunca de la propuesta.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { decidirPlanConjunto } from '../../supabase/functions/_compartido/plan-conjunto';
import { liquidacion, type TarifasRetador } from '../../supabase/functions/_compartido/retador-costes';
import { CAPACIDAD_DP, CAPACIDAD_RETADOR, NIVELES, PRECIO_MENSUAL, conservaDe } from '../../src/lib/planes/catalogo-2027';

const leer = (r: string) => readFileSync(new URL(r, import.meta.url), 'utf8');
const contrato = JSON.parse(leer('../../docs/contratos/plan-conjunto-2027.json'));

for (const c of contrato.casos) {
  test(`plan conjunto · ${c.nombre}`, () => assert.deepEqual(decidirPlanConjunto(c.actual, c.vendedor, c.oferta_abierta_en_dropshippilot === true), c.resultado));
}

test('desvincular la tienda devuelve al plan gratuito solo lo que venía de Retador', () => {
  assert.deepEqual(decidirPlanConjunto({ plan: 'PRO', planOrigen: 'RETADOR' }, null), { accion: 'volver_a_gratis' });
  assert.deepEqual(decidirPlanConjunto({ plan: 'PRO', planOrigen: 'PROPIO' }, null), { accion: 'nada', motivo: 'sin_cambios' });
});

test('el contrato y la pantalla tienen los mismos precios, capacidades y comisión', () => {
  assert.deepEqual(contrato.precios_usd_mes, PRECIO_MENSUAL);
  for (const n of NIVELES) {
    const d = CAPACIDAD_DP[n];
    assert.deepEqual(contrato.capacidad_dropshippilot[n], { paginas_mes: d.paginasNuevasMes, paginas_por_busqueda: d.paginasPorBusqueda, importaciones_mes: d.importacionesMes, fichas_mes: d.fichasMes, cotizaciones_mes: d.cotizacionesMes, tanda: d.tanda, activos: d.activos, vigilados: d.vigilados });
    assert.equal(contrato.publicaciones_retador[n], CAPACIDAD_RETADOR[n].publicaciones);
    assert.equal(contrato.comision.objetivo_importados_pct[n], CAPACIDAD_RETADOR[n].comisionPct);
    assert.equal(contrato.comision.ejemplo_margen_20_usd[n], conservaDe(20, n));
  }
});

test('los límites preparados para la base (002, sin aplicar) son los del catálogo', async () => {
  const db = new PGlite();
  await db.exec(leer('../sql/esquema-base-cuotas.sql'));
  await db.exec(leer('../../supabase/propuestas/2027/001_planes_2027_enum.sql'));
  await db.exec(leer('../../supabase/propuestas/2027/002_planes_2027_oferta.sql'));
  for (const n of NIVELES) {
    const d = CAPACIDAD_DP[n];
    const limites = (await db.query<any>(`select tipo, "limiteVentana" l, ventana from "PlanOferta" where version = '2027-01' and plan::text = $1`, [n.toUpperCase()])).rows;
    assert.deepEqual(Object.fromEntries(limites.map((x) => [x.tipo, x.l])), { PAGINA: d.paginasNuevasMes, IMPORTACION: d.importacionesMes, FICHA: d.fichasMes, COTIZACION_ENVIO: d.cotizacionesMes });
    assert.ok(limites.every((x) => x.ventana === 'MES'));
    const c = (await db.query<any>(`select "productosPorTanda" t, "paginasPorBusqueda" p, activos a, vigilados v from "PlanOfertaCapacidad" where version = '2027-01' and plan::text = $1`, [n.toUpperCase()])).rows[0];
    assert.deepEqual(c, { t: d.tanda, p: d.paginasPorBusqueda, a: d.activos, v: d.vigilados });
  }
});

test('la cuenta del vendedor usa la comisión que manda Retador: con 20/15/12/10 conserva 16/17/17,60/18 de un margen de 20', () => {
  for (const n of NIVELES) {
    const t: TarifasRetador = { hubUsdPorLibra: 0, diasHubCuba: [0, 0], comisionPctGanancia: CAPACIDAD_RETADOR[n].comisionPct, pasarelaPct: 0, pasarelaFijaUsd: 0, gananciaMinimaRetadorUsd: 0, comisionBase: 'precio_venta_menos_costo_producto_menos_pasarela' };
    assert.equal(liquidacion(50, 30, t, 30).neto, conservaDe(20, n));
  }
});

test('ni las funciones ni las pantallas que calculan dinero leen la comisión de la propuesta', () => {
  for (const f of ['supabase/functions/retador-tienda/index.ts', 'supabase/functions/retador-tienda/retador.ts', 'supabase/functions/_compartido/retador-costes.ts', 'supabase/functions/mcp/index.ts', 'src/lib/real/retador.ts', 'src/lib/retador/plan-publicacion.ts', 'src/components/panel/real/publicar-retador.tsx']) {
    assert.doesNotMatch(leer(`../../${f}`), /catalogo-2027|CAPACIDAD_RETADOR|comisionPct\b/, f);
  }
});
