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

const CATALOGO = () => ({
  CatalogItem: [
    { id: 'nuevo', provider: 'ALIEXPRESS', externalId: '100', title: 'Sin ficha' },
    { id: 'listo', provider: 'ALIEXPRESS', externalId: '200', title: 'Con ficha' },
    { id: 'cj1', provider: 'CJ_DROPSHIPPING', externalId: '300', title: 'De CJ' },
  ],
  CatalogItemDetail: [{ itemId: 'listo', ficha: fichaSimple, fetchedAt: hace(H) }],
  BusquedaProveedor: [{ proveedor: 'ALIEXPRESS', clave: 'guardada|1', creadoEn: hace(H), respuesta: { buscado: 'guardada', total: 1, hayMas: false, resultados: [{ externalId: '200', titulo: 'x' }] } }],
  UsoProveedorDia: [], Product: [], AvisoRetador: [],
  __rpc: [{ tomar_turno_proveedor: () => true, soltar_turno_proveedor: () => null, sumar_llamadas_proveedor: () => null }],
});
const proveedorBien = (_u: string, c: any) => c.accion === 'buscar' || c.accion === 'buscar_foto'
  ? { ok: true, buscado: c.palabra, total: 400, hayMas: true, llamadasAAliExpress: 1, resultados: [{ externalId: '200', titulo: 'a', url: 'https://x', imagen: null, precioUsd: 1 }] }
  : { ok: true, mensaje: 'hecho', llamadasAAliExpress: 1, informe: (c.ids ?? []).map((id: string) => ({ id, ok: true })), resumen: {}, cotizadas: 1 };
const proveedorMal = () => ({ ok: false, error: 'AppApiCallLimit', llamadasAAliExpress: 1, informe: [] });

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

const foto = 'A'.repeat(2000);
const PETICIONES: any[] = [
  { accion: 'uso' },
  { accion: 'buscar_proveedor', proveedor: 'ALIEXPRESS', palabra: 'lámpara' },
  { accion: 'buscar_proveedor', proveedor: 'ALIEXPRESS', palabra: 'lámpara' }, // repetida: de la memoria
  { accion: 'buscar_proveedor', proveedor: 'ALIEXPRESS', palabra: 'lámpara', pagina: 2 },
  { accion: 'buscar_proveedor', proveedor: 'CJ_DROPSHIPPING', palabra: 'lamp', pagina: 3, orden: 'ventas' },
  { accion: 'buscar_proveedor', proveedor: 'ALIEXPRESS', palabra: 'lámpara', pagina: 16 }, // por encima de cualquier plan
  { accion: 'buscar_proveedor', proveedor: 'ALIEXPRESS', palabra: 'guardada' },
  { accion: 'buscar_proveedor', proveedor: 'OTRO', palabra: 'x y' },
  { accion: 'buscar_proveedor_foto', imagen: foto },
  { accion: 'buscar_proveedor_foto', imagen: 'corta' },
  { accion: 'completar_ficha', itemId: 'nuevo' },
  { accion: 'completar_ficha', itemId: 'cj1' },
  { accion: 'completar_ficha', itemId: 'nuevo' }, // en Prueba, la tercera del día se rechaza
  { accion: 'completar_ficha', itemId: 'listo' }, // ya al día
  { accion: 'completar_ficha', itemId: 'no-existe' },
  { accion: 'cotizar_envio', itemId: 'listo', paises: ['US'] }, // ya cotizado
  { accion: 'cotizar_envio', itemId: 'listo', paises: ['ES', 'FR', 'MX'] },
  { accion: 'cotizar_envio', itemId: 'listo', paises: ['DE', 'IT', 'PT'] }, // en Prueba pasa del día
  { accion: 'cotizar_envio', itemId: 'nuevo', paises: ['ES'] },
  { accion: 'cotizar_envio_variantes', itemId: 'listo', variantes: ['v1'], paises: ['US', 'ES'] },
  { accion: 'calcular_cantidad', itemId: 'listo', variante: 'v1', cantidad: 2, pais: 'US' },
  { accion: 'elegir_plan', plan: 'PREMIUM' },
  { accion: 'elegir_plan', plan: 'TRIAL' },
  { accion: 'inventada' },
  { accion: 'uso' },
];

async function recorrido(version: 'desplegado' | 'nuevo', conMigraciones: boolean, uid: string, red: Mundo['red']) {
  const m = await mundo(conMigraciones, CATALOGO(), red);
  m.ahora = AHORA;
  const f = await cargar('acciones-usuario', version, m);
  const respuestas = [];
  for (const p of PETICIONES) respuestas.push(await f(uid, p));
  return { m, respuestas };
}

const NUEVOS_ACCIONES = ['version', 'plan', 'activos', 'vigilados'];
for (const uid of ['prueba', 'starter', 'pro', 'medida', 'libre', 'admin']) {
  for (const [nombre, red] of [['el proveedor responde', proveedorBien], ['el proveedor falla', proveedorMal]] as const) {
    test(`acciones-usuario · cuenta «${uid}» · ${nombre}: la función nueva y la migración dan lo mismo que hoy`, async () => {
      const hoy = await recorrido('desplegado', false, uid, red);
      // Las cuatro combinaciones que existirán durante el despliegue y la marcha atrás
      for (const [version, mig] of [['desplegado', true], ['nuevo', true], ['nuevo', false]] as const) {
        const x = await recorrido(version, mig, uid, red);
        hoy.respuestas.forEach((r, i) => {
          assert.equal(x.respuestas[i].estado, r.estado);
          soloAnade(r.cuerpo, x.respuestas[i].cuerpo, NUEVOS_ACCIONES, `${version}/${mig}/${PETICIONES[i].accion}#${i}`);
        });
        assert.deepEqual(await cuotas(x.m.db), await cuotas(hoy.m.db), 'mismo cupo gastado');
        assert.deepEqual(await cuentas(x.m.db), await cuentas(hoy.m.db), 'misma cuenta');
        assert.deepEqual(sinOrigen(x.m.llamadas), sinOrigen(hoy.m.llamadas), 'mismas llamadas al proveedor');
      }
      assert.ok(hoy.m.llamadas.length > 0);
    });
  }
}

test('acciones-usuario: consumo_admin solo para el administrador, y sin datos personales', async () => {
  const m = await mundo(true, CATALOGO(), proveedorBien); m.ahora = AHORA;
  const f = await cargar('acciones-usuario', 'nuevo', m);
  for (const u of ['prueba', 'pro', 'medida', 'libre']) assert.equal((await f(u, { accion: 'consumo_admin' })).estado, 403);
  const r = await f('admin', { accion: 'consumo_admin' });
  assert.equal(r.cuerpo.ok, true);
  assert.equal(r.cuerpo.cuentasPorPlan.reduce((a: number, x: any) => a + x.cuentas, 0), 6);
  assert.doesNotMatch(JSON.stringify(r.cuerpo), /@|starter"|prueba/);
  assert.equal(m.llamadas.length, 0);
});

test('acciones-usuario: sin sesión no se atiende, y un fallo de la base NO deja gastar ni llamar', async () => {
  const m = await mundo(true, CATALOGO(), proveedorBien); m.ahora = AHORA;
  const f = await cargar('acciones-usuario', 'nuevo', m);
  assert.equal((await f('prueba', { accion: 'uso' }, { Authorization: 'Bearer otra' })).estado, 401);
  desechar(m.db);
  await m.db.exec(`create or replace function consumir_pagina(p_user text, p_pagina integer) returns jsonb language plpgsql as $$ begin raise exception 'relation consumir_pagina does not exist'; end $$`);
  await assert.rejects(f('prueba', { accion: 'buscar_proveedor', proveedor: 'ALIEXPRESS', palabra: 'mesa' }).then((r) => { if (r.cuerpo.ok === false) throw new Error('cerrado'); }));
  assert.equal(m.llamadas.length, 0);
});

