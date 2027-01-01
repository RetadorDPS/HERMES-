/**
 * Banco de pruebas para comparar una función de Supabase YA DESPLEGADA con la nueva, sin red ni base real:
 * carga el paquete (el desplegado se saca del commit que usa hoy producción), le da una base simulada y proveedores simulados, y
 * apunta las llamadas que hace. Las cuotas pasan por las funciones SQL de verdad en un Postgres local.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const leer = (r: string) => readFileSync(new URL(r, import.meta.url), 'utf8');
/** Lo que corre en producción antes de DP4 (visto en la base el 01/01/2027). */
export const DESPLEGADO: Record<string, string> = {
  'acciones-usuario': 'a9b280430fb1808bbbcbd0c0332c8e5480604ff3',
  'monitor-proveedor': 'd2484cacaee784939685582cbcf2b13354b71dd3',
  'retador-tienda': 'd2484cacaee784939685582cbcf2b13354b71dd3',
};
export const CLAVE = 'clave-de-servicio-de-prueba';
const DE_POSTGRES = new Set(['User', 'PlanLimite', 'PlanCapacidad', 'UsoCuota', 'UsuarioSinLimite', 'PlanOferta', 'PlanOfertaCapacidad', 'PlanOfertaActivacion']);

// Cada base ocupa mucha memoria: se reutilizan dejándolas como nuevas. Si una prueba cambia funciones de la base, la marca con `desechar`
const libres: Record<string, PGlite[]> = { true: [], false: [] };
const enUso: { db: PGlite; mig: boolean }[] = [];
const sucias = new Set<PGlite>();
export const desechar = (db: PGlite) => { sucias.add(db); };
const CUENTAS = `delete from "User"; insert into "User"(id, plan, role, "planOrigen") values ('prueba','TRIAL','OWNER','PROPIO'),('starter','STARTER','OWNER','PROPIO'),('pro','PRO','OWNER','RETADOR'),('medida','ENTERPRISE','OWNER','PROPIO'),('libre','TRIAL','OWNER','PROPIO'),('admin','TRIAL','ADMIN','PROPIO');
    insert into "UsuarioSinLimite"("userId") values ('libre'),('admin');`;
export const cerrarBases = async () => {
  for (const { db, mig } of enUso.splice(0)) {
    if (sucias.has(db)) { await db.close(); continue; }
    await db.exec(`delete from "UsoCuota"; delete from "UsuarioSinLimite"; delete from "Product"; ${mig ? 'delete from "ReservaActivo";' : ''} ${CUENTAS}`);
    libres[String(mig)].push(db);
  }
};
export async function postgres(conMigraciones: boolean) {
  const lista = libres[String(conMigraciones)];
  const db = lista.pop() ?? (await crearBase(conMigraciones));
  enUso.push({ db, mig: conMigraciones });
  return db;
}
async function crearBase(conMigraciones: boolean) {
  const db = new PGlite();
  await db.exec(leer('../sql/esquema-base-cuotas.sql'));
  await db.exec(`alter table "User" add column role text not null default 'OWNER'`);
  await db.exec(CUENTAS);
  if (conMigraciones) for (const m of ['001_planes_2027_enum', '002_planes_2027_oferta', '005_reserva_activos']) await db.exec(leer(`../../supabase/propuestas/2027/${m}.sql`));
  return db;
}

type Fila = Record<string, any>;
export interface Mundo { db: PGlite; tablas: Record<string, Fila[]>; red: (url: string, cuerpo: any, req: RequestInit) => any; llamadas: { url: string; cuerpo: any }[]; escrituras: any[]; rpcs: string[]; ahora: number }

function crearCliente(m: Mundo) {
  const filasDe = async (t: string): Promise<Fila[] | { error: any }> => {
    if (!DE_POSTGRES.has(t)) return (m.tablas[t] ??= []);
    try { return (await m.db.query<Fila>(`select * from public."${t}"`)).rows; } catch (e) { return { error: { code: '42P01', message: String((e as Error).message) } }; }
  };
  const num = (v: any) => (v instanceof Date ? v.toISOString() : v);
  const desde = (tabla: string) => {
    const filtros: ((f: Fila) => boolean)[] = [];
    let orden: [string, boolean][] = []; let rango: [number, number] | null = null; let uno: false | 'quiza' | 'si' = false;
    let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'; let datos: any; let opciones: any = {}; let campos = '*'; let conflicto = 'id';
    const camino = (f: Fila, c: string) => { const p = c.split(/->>|->/); let v: any = f[p[0].replace(/"/g, '')]; for (const k of p.slice(1)) v = v?.[k]; return num(v); };
    const igual = (a: any, b: any) => (typeof b === 'string' && typeof a !== 'string' && a != null ? String(a) === b : a === b);
    const q: any = {
      select(c = '*', o: any = {}) { campos = c; opciones = { ...opciones, ...o }; return q; },
      insert(d: any) { op = 'insert'; datos = d; return q; }, update(d: any) { op = 'update'; datos = d; return q; },
      upsert(d: any, o: any = {}) { op = 'upsert'; datos = d; conflicto = o.onConflict ?? 'id'; return q; }, delete() { op = 'delete'; return q; },
      eq(c: string, v: any) { filtros.push((f) => igual(camino(f, c), v)); return q; }, neq(c: string, v: any) { filtros.push((f) => !igual(camino(f, c), v)); return q; },
      in(c: string, v: any[]) { filtros.push((f) => v.some((x) => igual(camino(f, c), x))); return q; }, is(c: string, v: any) { filtros.push((f) => (camino(f, c) ?? null) === v); return q; },
      not(c: string, o: string, v: any) { if (o !== 'is') throw new Error('not ' + o); filtros.push((f) => (camino(f, c) ?? null) !== v); return q; },
      gt(c: string, v: any) { filtros.push((f) => camino(f, c) > v); return q; }, gte(c: string, v: any) { filtros.push((f) => camino(f, c) >= v); return q; },
      lt(c: string, v: any) { filtros.push((f) => camino(f, c) < v); return q; }, lte(c: string, v: any) { filtros.push((f) => camino(f, c) <= v); return q; },
      contains() { return q; }, or() { return q; },
      order(c: string, o: any = {}) { orden.push([c, o.ascending !== false]); return q; }, limit(n: number) { rango = [0, n - 1]; return q; }, range(a: number, b: number) { rango = [a, b]; return q; },
      maybeSingle() { uno = 'quiza'; return q; }, single() { uno = 'si'; return q; },
      async correr() {
        const base = await filasDe(tabla);
        if ('error' in base) return { data: null, error: (base as any).error, count: null };
        // Una columna que no existe da error, como en la base real (así se prueba la función nueva SIN la migración)
        if (DE_POSTGRES.has(tabla) && op === 'select' && campos !== '*') {
          const cols = (await m.db.query<any>(`select column_name c from information_schema.columns where table_name = $1`, [tabla])).rows.map((x) => x.c);
          for (const c of campos.split(',').map((x) => x.trim().replace(/"/g, ''))) if (!cols.includes(c)) return { data: null, error: { code: '42703', message: `column ${c} does not exist` }, count: null };
        }
        let r = (base as Fila[]).filter((f) => filtros.every((g) => g(f)));
        if (op === 'insert' || op === 'upsert') {
          const nuevas = (Array.isArray(datos) ? datos : [datos]).map((d) => ({ ...d }));
          m.escrituras.push([op, tabla, nuevas]);
          if (DE_POSTGRES.has(tabla)) throw new Error('escritura no prevista en ' + tabla);
          r = [];
          for (const d of nuevas) {
            const claves = conflicto.split(',');
            const ya = op === 'upsert' ? (base as Fila[]).find((f) => claves.every((k) => f[k] === d[k])) : undefined;
            if (ya) { Object.assign(ya, d); r.push(ya); } else { const n = { id: d.id ?? `${tabla}-${(base as Fila[]).length + 1}`, ...d }; (base as Fila[]).push(n); r.push(n); }
          }
        } else if (op === 'update') {
          m.escrituras.push(['update', tabla, r.map((f) => f.id), datos]);
          for (const f of r) {
            if (DE_POSTGRES.has(tabla)) { const k = Object.keys(datos); await m.db.query(`update public."${tabla}" set ${k.map((c, i) => `"${c}" = $${i + 1}`).join(', ')} where id = $${k.length + 1}`, [...k.map((c) => datos[c]), f.id]); } else Object.assign(f, structuredClone(datos));
          }
        } else if (op === 'delete') { m.escrituras.push(['delete', tabla, r.length]); m.tablas[tabla] = (base as Fila[]).filter((f) => !r.includes(f)); }
        const count = opciones.count ? r.length : null;
        for (const [c, asc] of [...orden].reverse()) r = [...r].sort((a, b) => { const x = camino(a, c), y = camino(b, c); return (x === y ? 0 : x == null ? 1 : y == null ? -1 : x < y ? -1 : 1) * (asc ? 1 : -1); });
        if (rango) r = r.slice(rango[0], rango[1] + 1); else r = r.slice(0, 1000);
        const copia = structuredClone(r);
        if (uno) return copia.length || uno === 'quiza' ? { data: copia[0] ?? null, error: null, count } : { data: null, error: { code: 'PGRST116', message: 'sin filas' }, count };
        return { data: opciones.head ? null : copia, error: null, count };
      },
      then(ok: any, mal: any) { return q.correr().then(ok, mal); },
    };
    return q;
  };
  return {
    from: desde,
    auth: { getUser: async () => ({ data: { user: null } }) },
    rpc(nombre: string, args: Record<string, any> = {}) {
      const correr = async () => {
        m.rpcs.push(nombre);
        if (nombre in (m.tablas.__rpc?.[0] ?? {})) return { data: m.tablas.__rpc[0][nombre](args), error: null };
        const existe = (await m.db.query(`select 1 from pg_proc where proname = $1`, [nombre])).rows.length > 0;
        if (!existe) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } };
        const k = Object.keys(args);
        const r = await m.db.query<any>(`select public.${nombre}(${k.map((c, i) => `${c} => $${i + 1}`).join(', ')}) r`, k.map((c) => args[c]));
        return { data: r.rows[0]?.r ?? null, error: null };
      };
      return correr();
    },
  };
}

/** Carga un paquete y devuelve una función para llamarlo con el mundo dado. Cada carga es un módulo nuevo (sin memoria compartida). */
export async function cargar(funcion: string, version: 'desplegado' | 'nuevo', m: Mundo) {
  const texto = version === 'nuevo' ? leer(`../../supabase/paquetes/${funcion}.js`)
    : execFileSync('git', ['show', `${DESPLEGADO[funcion]}:supabase/paquetes/${funcion}.js`], { encoding: 'utf8', maxBuffer: 1e8 });
  const g = globalThis as any;
  let manejador: ((r: Request) => Promise<Response>) | null = null;
  const entorno = { env: { get: (k: string) => ({ SUPABASE_URL: 'https://base.prueba', SUPABASE_SERVICE_ROLE_KEY: CLAVE })[k as 'SUPABASE_URL'] ?? 'secreto-de-prueba-de-32-caracteres!!' }, serve: (f: any) => { manejador = f; } };
  const red = async (url: any, req: RequestInit = {}) => {
    const cuerpo = typeof req.body === 'string' ? JSON.parse(req.body) : null;
    m.llamadas.push({ url: String(url), cuerpo });
    const r = await m.red(String(url), cuerpo, req);
    return new Response(JSON.stringify(r.__cuerpo ?? r), { status: r.__estado ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
  // Reloj fijo y pausas sin espera, para que las dos versiones vivan exactamente el mismo momento
  class Reloj extends Date { constructor(...a: any[]) { super(...((a.length ? a : [m.ahora]) as [])); } static now() { return m.ahora; } }
  g.__banco = { Deno: entorno, createClient: () => crearCliente(m), fetch: red, Date: Reloj, setTimeout: (f: any) => setTimeout(f, 0) };
  const codigo = `const { Deno, createClient, fetch, Date, setTimeout } = globalThis.__banco;\n` + texto.replace(/^import .*"(jsr|npm):.*$/gm, '');
  const archivo = join(mkdtempSync(join(tmpdir(), 'dp4-')), 'funcion.mjs');
  writeFileSync(archivo, codigo);
  await import(pathToFileURL(archivo).href);
  return async (uid: string, cuerpo: any, cabeceras: Record<string, string> = {}) => {
    const r = await manejador!(new Request('https://base.prueba/f', { method: 'POST', headers: { Authorization: `Bearer ${CLAVE}`, 'x-usuario': uid, 'Content-Type': 'application/json', ...cabeceras }, body: JSON.stringify(cuerpo) }));
    return { estado: r.status, cuerpo: await r.json() };
  };
}

export const mundo = async (conMigraciones: boolean, tablas: Record<string, Fila[]>, red: Mundo['red']): Promise<Mundo> => ({ db: await postgres(conMigraciones), tablas: structuredCloneConFunciones(tablas), red, llamadas: [], escrituras: [], rpcs: [], ahora: Date.now() });
const structuredCloneConFunciones = (t: Record<string, Fila[]>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, k === '__rpc' ? v : structuredClone(v)]));
