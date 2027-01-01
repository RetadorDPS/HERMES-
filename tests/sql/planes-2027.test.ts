/**
 * Prueba de las migraciones PROPUESTAS de los planes 2027 (supabase/propuestas/2027) en un Postgres local (PGlite), con una copia
 * mínima del esquema real. No toca la base de producción.
 *  · Con la versión 'legado', consumir_cuota responde EXACTAMENTE igual que la función de hoy (derechos adquiridos intactos).
 *  · Con la versión '2027-01': Gratis por mes (no TOTAL), cada página nueva gasta 1, páginas por búsqueda del plan, activos y vigilados.
 *  · A medida (ENTERPRISE) nunca pasa a Premium. «Sin límite» sigue sin gastar.
 *  · La marcha atrás deja la base como estaba.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const leer = (r: string) => readFileSync(new URL(r, import.meta.url), 'utf8');
const BASE = leer('./esquema-base-cuotas.sql');
const M1 = leer('../../supabase/propuestas/2027/001_planes_2027_enum.sql');
const M2 = leer('../../supabase/propuestas/2027/002_planes_2027_oferta.sql');
const ATRAS = leer('../../supabase/propuestas/2027/900_marcha_atras.sql');
const M5 = leer('../../supabase/propuestas/2027/005_reserva_activos.sql');

async function base() {
  const db = new PGlite();
  await db.exec(BASE);
  await db.exec(`insert into "User"(id, plan) values ('prueba','TRIAL'),('starter','STARTER'),('pro','PRO'),('medida','ENTERPRISE'),('libre','TRIAL');
                 insert into "UsuarioSinLimite"("userId") values ('libre');`);
  return db;
}
const uno = async (db: PGlite, sql: string, p: unknown[] = []) => ((await db.query<any>(sql, p)).rows[0] ?? {});
const consumir = async (db: PGlite, u: string, tipo: string, n = 1) => (await uno(db, 'select consumir_cuota($1,$2,$3) r', [u, tipo, n])).r;
const sinVersion = (r: any) => { const { version, ...resto } = r ?? {}; return resto; };

/** La misma secuencia de consumos, para comparar antes y después. */
async function secuencia(db: PGlite) {
  const salida: any[] = [];
  for (const [u, tipo, n] of [['prueba', 'FICHA', 1], ['prueba', 'FICHA', 1], ['prueba', 'FICHA', 1], ['prueba', 'IMPORTACION', 10], ['prueba', 'IMPORTACION', 1], ['starter', 'BUSQUEDA', 30], ['starter', 'BUSQUEDA', 1], ['pro', 'COTIZACION_ENVIO', 51], ['medida', 'FICHA', 40], ['libre', 'FICHA', 50], ['nadie', 'FICHA', 1], ['prueba', 'FICHA', 0]] as const) {
    salida.push(await consumir(db, u, tipo, n));
  }
  return salida;
}

test('legado: consumir_cuota responde igual que la función de hoy', async () => {
  const db = await base();
  const antes = await secuencia(db);
  await db.exec(`delete from "UsoCuota"`);
  await db.exec(M1);
  await db.exec(M2);
  const despues = await secuencia(db);
  assert.deepEqual(despues.map(sinVersion), antes);
  assert.ok(despues.filter((r: any) => r.permitido && !r.sinLimite).every((r: any) => r.version === 'legado'));
  // Ninguna cuenta cambia de versión sola
  assert.deepEqual((await db.query<any>(`select distinct "planVersion" v from "User"`)).rows, [{ v: 'legado' }]);
});

test('2027: Gratis se renueva cada mes, cada página nueva gasta y no pasa de las páginas del plan', async () => {
  const db = await base();
  await db.exec(M1);
  await db.exec(M2);
  await db.exec(`update "User" set "planVersion" = '2027-01' where id in ('prueba','starter','medida')`);
  const r1 = await uno(db, `select consumir_pagina('prueba', 1) r`);
  assert.equal(r1.r.permitido, true);
  assert.equal(r1.r.plan, 'GRATIS', 'TRIAL se lee como GRATIS');
  assert.equal(r1.r.ventana, 'MES', 'Gratis es mensual, no un total de prueba');
  assert.equal((await uno(db, `select consumir_pagina('prueba', 2) r`)).r.motivo, 'paginas', 'Gratis: 1 página por búsqueda');
  for (let i = 0; i < 4; i++) assert.equal((await uno(db, `select consumir_pagina('prueba', 1) r`)).r.permitido, true);
  assert.equal((await uno(db, `select consumir_pagina('prueba', 1) r`)).r.motivo, 'dia', '5 páginas al día en Gratis');
  // Starter: 2 páginas por búsqueda, la 2.ª también gasta
  assert.equal((await uno(db, `select consumir_pagina('starter', 2) r`)).r.tipo, 'PAGINA');
  assert.equal((await uno(db, `select consumir_pagina('starter', 3) r`)).r.motivo, 'paginas');
  assert.equal((await uno(db, `select usado from "UsoCuota" where "userId"='starter' and tipo='PAGINA' and clave like 'M:%'`)).usado, 1);
  // Importaciones de Gratis: 3 al día
  for (let i = 0; i < 3; i++) assert.equal((await consumir(db, 'prueba', 'IMPORTACION')).permitido, true);
  assert.equal((await consumir(db, 'prueba', 'IMPORTACION')).motivo, 'dia');
});

test('legado: consumir_pagina gasta solo la página 1 (como hoy) y respeta las páginas del plan', async () => {
  const db = await base();
  await db.exec(M1);
  await db.exec(M2);
  const p1 = (await uno(db, `select consumir_pagina('prueba', 1) r`)).r;
  assert.equal(p1.tipo, 'BUSQUEDA');
  const p2 = (await uno(db, `select consumir_pagina('prueba', 2) r`)).r;
  assert.equal(p2.sinGasto, true);
  assert.equal((await uno(db, `select consumir_pagina('prueba', 4) r`)).r.motivo, 'paginas', 'TRIAL legado: 3 páginas');
  assert.equal((await uno(db, `select usado from "UsoCuota" where "userId"='prueba' and tipo='BUSQUEDA' and clave like 'M:%'`)).usado, 1);
  assert.equal((await uno(db, `select consumir_pagina('libre', 40) r`)).r.permitido, true, 'sin límite: sin tope de páginas');
});

test('capacidad: activos y vigilados solo en 2027; A medida sigue siendo A medida', async () => {
  const db = await base();
  await db.exec(M1);
  await db.exec(M2);
  const leg = (await uno(db, `select capacidad_de_usuario('pro') c`)).c;
  assert.deepEqual(leg, { version: 'legado', plan: 'PRO', productosPorTanda: 20, paginasPorBusqueda: 10, activos: null, vigilados: null });
  await db.exec(`update "User" set "planVersion" = '2027-01'`);
  assert.deepEqual((await uno(db, `select capacidad_de_usuario('prueba') c`)).c, { version: '2027-01', plan: 'GRATIS', productosPorTanda: 1, paginasPorBusqueda: 1, activos: 5, vigilados: 0 });
  assert.equal((await uno(db, `select capacidad_de_usuario('pro') c`)).c.vigilados, 75);
  const medida = (await uno(db, `select capacidad_de_usuario('medida') c`)).c;
  assert.equal(medida.plan, 'ENTERPRISE');
  assert.equal(medida.activos, null);
  // PREMIUM solo llega si se elige expresamente
  await db.exec(`update "User" set plan = 'PREMIUM' where id = 'pro'`);
  assert.equal((await uno(db, `select capacidad_de_usuario('pro') c`)).c.vigilados, 100);
});

test('el contador no deja pasar del límite aunque lleguen consumos a la vez', async () => {
  const db = await base();
  await db.exec(M1);
  await db.exec(M2);
  await db.exec(`update "User" set "planVersion" = '2027-01' where id = 'prueba'`);
  const r = await Promise.all(Array.from({ length: 12 }, () => consumir(db, 'prueba', 'COTIZACION_ENVIO')));
  assert.equal(r.filter((x: any) => x.permitido).length, 5, 'Gratis: 5 cotizaciones al día, ni una más');
  assert.equal((await uno(db, `select usado from "UsoCuota" where "userId"='prueba' and tipo='COTIZACION_ENVIO' and clave like 'D:%'`)).usado, 5);
});

test('marcha atrás: todo vuelve a responder como hoy', async () => {
  const db = await base();
  const antes = await secuencia(db);
  await db.exec(`delete from "UsoCuota"`);
  await db.exec(M1);
  await db.exec(M2);
  await db.exec(M5);
  await db.exec(ATRAS);
  const despues = await secuencia(db);
  assert.deepEqual(despues, antes);
  const cols = (await db.query<any>(`select column_name from information_schema.columns where table_name='User' and column_name='planVersion'`)).rows;
  assert.equal(cols.length, 0);
});

test('registro de llamadas: suma por día y dirección y guarda el último dato de la cuenta (sin datos personales)', async () => {
  const db = await base();
  await db.exec(`alter table "User" add column role text default 'USER'; create schema if not exists auth; create or replace function auth.uid() returns uuid language sql as $$ select null::uuid $$; create schema if not exists private; create or replace function private.es_admin() returns boolean language sql security definer as $$ select coalesce(current_setting('prueba.admin', true), '') = 'si' $$; grant usage on schema private to authenticated; grant execute on function private.es_admin() to authenticated;`);
  await db.exec(leer('../../supabase/propuestas/2027/003_registro_llamadas.sql'));
  const fila = { dia: '2027-01-01', proveedor: 'CJ_DROPSHIPPING', endpoint: '/product/query', accion: 'refrescar', origen: 'vigilante', resultado: 'ok', llamadas: 2, puntos: 20, ms_total: 900, ms_max: 600 };
  await db.query(`select registrar_llamadas_proveedor($1::jsonb, $2::jsonb)`, [JSON.stringify([fila]), JSON.stringify({ proveedor: 'CJ_DROPSHIPPING', total: 50000, usadosHoy: 100, vistoEn: '2027-01-01T10:00:00Z' })]);
  await db.query(`select registrar_llamadas_proveedor($1::jsonb, $2::jsonb)`, [JSON.stringify([{ ...fila, llamadas: 1, puntos: 10, ms_max: 700 }]), JSON.stringify({ proveedor: 'CJ_DROPSHIPPING', total: 50000, usadosHoy: 90, vistoEn: '2027-01-01T09:00:00Z' })]);
  // Un vendedor no ve nada ni puede escribir; el administrador ve, pero tampoco escribe
  await db.exec(`set role authenticated`);
  assert.equal((await db.query(`select * from "LlamadaProveedorDia"`)).rows.length, 0);
  assert.equal((await db.query(`select * from "CuentaProveedorEstado"`)).rows.length, 0);
  await assert.rejects(db.query(`select registrar_llamadas_proveedor('[]'::jsonb, null)`), /permission denied/);
  await assert.rejects(db.query(`delete from "LlamadaProveedorDia"`), /permission denied/);
  await db.exec(`set prueba.admin = 'si'`);
  assert.equal((await db.query(`select * from "LlamadaProveedorDia"`)).rows.length, 1);
  await db.exec(`reset role; set role anon`);
  await assert.rejects(db.query(`select * from "LlamadaProveedorDia"`), /permission denied/);
  await db.exec(`reset role`);
  const r = await uno(db, `select llamadas, puntos, ms_total::int t, ms_max from "LlamadaProveedorDia"`);
  assert.deepEqual(r, { llamadas: 3, puntos: 30, t: 1800, ms_max: 700 });
  assert.equal((await uno(db, `select usados_hoy from "CuentaProveedorEstado"`)).usados_hoy, 100, 'un dato más viejo no pisa al nuevo');
});

test('P1: tope de activos sin carreras — 12 publicaciones a la vez con tope 5 → 5 plazas; legado y sin límite sin tope', async () => {
  const db = await base();
  await db.exec(M1); await db.exec(M2); await db.exec(M5);
  // Legado: sin tope
  assert.equal((await uno(db, `select reservar_plaza_activo('prueba','a') r`)).r.sinTope, true);
  await db.exec(`update "User" set "planVersion" = '2027-01' where id in ('prueba','libre')`);
  await db.exec(`delete from "ReservaActivo"`);
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => uno(db, `select reservar_plaza_activo('prueba', $1) r`, [`pub-${i}`])));
  assert.equal(r.filter((x: any) => x.r.permitido).length, 5, 'Gratis 2027: 5 activos');
  // Con 3 publicados de verdad, quedan 2 plazas
  await db.exec(`delete from "ReservaActivo"; insert into "Product"("userId","storeProductId") values ('prueba','r1'),('prueba','r2'),('prueba','r3')`);
  assert.equal((await uno(db, `select reservar_plaza_activo('prueba','x1') r`)).r.permitido, true);
  assert.equal((await uno(db, `select reservar_plaza_activo('prueba','x1') r`)).r.repetida, true, 'la misma publicación no gasta dos plazas');
  assert.equal((await uno(db, `select reservar_plaza_activo('prueba','x2') r`)).r.permitido, true);
  assert.equal((await uno(db, `select reservar_plaza_activo('prueba','x3') r`)).r.motivo, 'tope');
  await db.exec(`select liberar_plaza_activo('prueba','x2')`);
  assert.equal((await uno(db, `select reservar_plaza_activo('prueba','x3') r`)).r.permitido, true, 'al liberar se recupera la plaza');
  assert.equal((await uno(db, `select reservar_plaza_activo('libre','z') r`)).r.sinTope, true, 'sin límite no tiene tope');
});

test('P1: devolver_cuota de hoy también devuelve PAGINA (oferta 2027) en el mes y el día', async () => {
  const db = await base();
  await db.exec(M1); await db.exec(M2);
  await db.exec(`update "User" set "planVersion" = '2027-01' where id = 'starter'`);
  await uno(db, `select consumir_pagina('starter', 1) r`);
  await uno(db, `select consumir_pagina('starter', 2) r`);
  await db.exec(`select devolver_cuota('starter','PAGINA',1)`);
  const filas = (await db.query<any>(`select clave, usado from "UsoCuota" where "userId"='starter' and tipo='PAGINA' order by clave`)).rows;
  assert.deepEqual(filas.map((f: any) => f.usado), [1, 1], 'día y mes bajan de 2 a 1');
  await db.exec(`select devolver_cuota('starter','PAGINA',5)`);
  assert.ok((await db.query<any>(`select usado from "UsoCuota" where "userId"='starter' and tipo='PAGINA'`)).rows.every((f: any) => f.usado === 0), 'nunca baja de 0');
});

test('DP4: lo nuevo nace cerrado — la app solo lee límites; ni escribe, ni vacía tablas, ni llama a funciones internas', async () => {
  const db = await base();
  await db.exec(M1); await db.exec(M2); await db.exec(M5);
  const tablas = ['PlanOferta', 'PlanOfertaCapacidad', 'PlanOfertaActivacion', 'ReservaActivo'];
  for (const t of tablas) for (const rol of ['anon', 'authenticated']) for (const p of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
    assert.equal((await uno(db, `select has_table_privilege($1, $2, $3) r`, [rol, `public."${t}"`, p])).r, false, `${rol} ${p} ${t}`);
  }
  const lee = async (rol: string, t: string) => (await uno(db, `select has_table_privilege($1, $2, 'SELECT') r`, [rol, `public."${t}"`])).r;
  assert.deepEqual(await Promise.all(tablas.map((t) => lee('authenticated', t))), [true, true, false, false]);
  assert.deepEqual(await Promise.all(tablas.map((t) => lee('anon', t))), [false, false, false, false]);
  const fns = ['plan_efectivo(text)', 'consumir_cuota(text,text,integer)', 'consumir_pagina(text,integer)', 'capacidad_de_usuario(text)', 'oferta_abierta(text,text)', 'reservar_plaza_activo(text,text)', 'liberar_plaza_activo(text,text)'];
  for (const f of fns) for (const rol of ['anon', 'authenticated']) assert.equal((await uno(db, `select has_function_privilege($1, $2, 'EXECUTE') r`, [rol, `public.${f}`])).r, false, `${rol} ${f}`);
  for (const f of fns) assert.equal((await uno(db, `select has_function_privilege('service_role', $1, 'EXECUTE') r`, [`public.${f}`])).r, true);
  // La versión del plan: la app la lee, no la cambia; y solo admite valores conocidos
  assert.equal((await uno(db, `select has_column_privilege('authenticated','public."User"','planVersion','UPDATE') r`)).r, false);
  await assert.rejects(db.exec(`update "User" set "planVersion" = '2028-01' where id = 'prueba'`), /User_planVersion_check/);
});

test('DP4: la llave de la oferta está apagada; en prueba abre solo a las cuentas de la lista', async () => {
  const db = await base();
  await db.exec(M1); await db.exec(M2);
  const abierta = async (u: string, v = '2027-01') => (await uno(db, `select oferta_abierta($1, $2) r`, [u, v])).r;
  assert.deepEqual([await abierta('prueba'), await abierta('pro'), await abierta('prueba', '2028-01')], [false, false, false]);
  await db.exec(`update "PlanOfertaActivacion" set estado = 'prueba', "cuentasPrueba" = '{pro}'`);
  assert.deepEqual([await abierta('prueba'), await abierta('pro')], [false, true]);
  // Aplicar otra vez la migración no la cambia ni la abre
  await db.exec(M2);
  assert.equal(await abierta('prueba'), false);
});
