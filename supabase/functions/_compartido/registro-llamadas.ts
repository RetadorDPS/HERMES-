/**
 * Registro de las llamadas FÍSICAS a un proveedor (CJ, AliExpress) durante una petición. Sin dependencias (Node y Deno).
 *
 *  · Cada llamada real que sale hacia el proveedor se anota: dirección (sin parámetros), acción de nuestra app que la pidió, origen
 *    (qué app o tarea: usuario, vigilante, asistente, administración), resultado (ok, error o límite), tiempo y puntos.
 *  · NO se guardan consultas, tokens, claves, textos del usuario ni datos personales: solo contadores.
 *  · Al terminar la petición se agrega por (día UTC, proveedor, dirección, acción, origen, resultado) y se vuelca de una vez a la base
 *    (`registrar_llamadas_proveedor`, propuesta en `supabase/propuestas/2027/003_registro_llamadas.sql`). Si la tabla aún no existe,
 *    el volcado falla en silencio y la petición sigue igual: nunca se rompe una operación por medir.
 *  · Puntos de CJ: los de su tabla pública (10 casi todas; 50 la página de búsqueda), comprobados con el registro real de Retador.
 *    Además se guarda el último `pointsInfo` que devuelve CJ (lo usado hoy por la CUENTA, que comparten Retador y DropshipPilot).
 */
export type Proveedor = 'CJ_DROPSHIPPING' | 'ALIEXPRESS';
export type Resultado = 'ok' | 'error' | 'limite';

/** Puntos por dirección de CJ (tabla pública + medido en `cj_quota_log` de Retador). Lo que no está, 10 por prudencia. */
export const PUNTOS_CJ: Record<string, number> = {
  '/product/listV2': 50,
  '/product/list': 50,
  '/product/query': 10,
  '/product/variant/query': 10,
  '/product/variant/queryByVid': 10,
  '/product/stock/getInventoryByPid': 10,
  '/product/stock/queryByVid': 10,
  '/logistic/freightCalculate': 10,
  '/product/productComments': 10,
  '/product/getCategory': 0,
  '/authentication/getAccessToken': 0,
  '/setting/get': 0,
};

export interface Anotacion {
  endpoint: string;
  ok: boolean;
  limite?: boolean;
  ms: number;
}

export interface FilaRegistro {
  dia: string;
  proveedor: Proveedor;
  endpoint: string;
  accion: string;
  origen: string;
  resultado: Resultado;
  llamadas: number;
  puntos: number | null;
  ms_total: number;
  ms_max: number;
}

/** Limpia una dirección: sin dominio, sin versión y sin parámetros (nunca viaja una consulta ni un identificador). */
export function limpiarEndpoint(url: string): string {
  const sinQuery = url.split('?')[0].split('#')[0];
  const ruta = sinQuery.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api2\.0\/v1/, '');
  return ruta.startsWith('aliexpress.') ? ruta : ruta.replace(/\/+$/, '') || '/';
}

export const ORIGENES = ['usuario', 'vigilante', 'asistente', 'administracion', 'importar', 'retador', 'otro'] as const;
export function origenValido(o: unknown): string {
  return (ORIGENES as readonly string[]).includes(String(o)) ? String(o) : 'otro';
}

/**
 * Origen cuando quien llama no lo dice (las funciones desplegadas hoy no lo mandan): se deduce de la acción SOLO si es inequívoca.
 *  · `refrescar` solo la pide el vigilante; `importar`, la importación; `buscar` y `buscar_foto`, el vendedor (en la app o con el asistente).
 *  · `detalle`, `envio` y `envio_variantes` las piden tanto el vendedor como el vigilante: quedan en «otro» (sin identificar).
 */
const ORIGEN_POR_ACCION: Record<string, string> = { refrescar: 'vigilante', importar: 'importar', buscar: 'usuario', buscar_foto: 'usuario' };
export function origenDe(accion: string, declarado: unknown): string {
  const d = origenValido(declarado);
  return d !== 'otro' ? d : (ORIGEN_POR_ACCION[accion] ?? 'otro');
}

/** Cliente mínimo de la base (Supabase u otro con `rpc`). */
type ClienteRpc = { rpc: (f: string, a: Record<string, unknown>) => PromiseLike<{ error: unknown }> };

/**
 * Guarda el registro DESPUÉS de responder (`EdgeRuntime.waitUntil`), para no añadir espera a quien llamó. Sin llamadas al proveedor no
 * crea cliente ni escribe nada. Si la escritura falla, lo deja anotado en los registros del servidor; nunca cambia la respuesta.
 */
export async function guardarAlTerminar(registro: RegistroLlamadas, crearCliente: () => ClienteRpc): Promise<void> {
  if (registro.vacio) return;
  const trabajo = registro.volcar(crearCliente()).then((ok) => {
    if (!ok) console.warn('registro_llamadas: no se pudo guardar', registro.proveedor, registro.total);
  });
  const entorno = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  if (entorno?.waitUntil) entorno.waitUntil(trabajo);
  else await trabajo;
}

export class RegistroLlamadas {
  private anotaciones: Anotacion[] = [];
  private cuenta: { total: number; usadosHoy: number; vistoEn: string } | null = null;
  constructor(readonly proveedor: Proveedor, private accion = 'desconocida', private origen = 'otro', private ahora: () => Date = () => new Date()) {}

  fijarContexto(accion: string, origen: unknown) {
    this.accion = String(accion || 'desconocida').slice(0, 40);
    this.origen = origenDe(this.accion, origen);
  }

  anotar(a: Anotacion) {
    this.anotaciones.push({ endpoint: limpiarEndpoint(a.endpoint).slice(0, 80), ok: a.ok, limite: a.limite === true, ms: Math.max(0, Math.round(a.ms)) });
  }

  /** `pointsInfo` de CJ: lo usado hoy por la cuenta (dato de CJ, no nuestro). Se guarda el último. */
  puntosDeCuenta(info: unknown) {
    const i = info as { total?: unknown; usedToday?: unknown } | null;
    const total = Number(i?.total);
    const usados = Number(i?.usedToday);
    if (Number.isFinite(total) && total > 0 && Number.isFinite(usados) && usados >= 0) this.cuenta = { total, usadosHoy: usados, vistoEn: this.ahora().toISOString() };
  }

  get vacio(): boolean {
    return !this.anotaciones.length && !this.cuenta;
  }

  get total(): number {
    return this.anotaciones.length;
  }

  /** Filas agregadas, listas para volcar. */
  filas(): FilaRegistro[] {
    const dia = this.ahora().toISOString().slice(0, 10);
    const mapa = new Map<string, FilaRegistro>();
    for (const a of this.anotaciones) {
      const resultado: Resultado = a.limite ? 'limite' : a.ok ? 'ok' : 'error';
      const k = `${a.endpoint}|${resultado}`;
      const puntos = this.proveedor === 'CJ_DROPSHIPPING' ? (PUNTOS_CJ[a.endpoint] ?? 10) : null;
      const f = mapa.get(k) ?? { dia, proveedor: this.proveedor, endpoint: a.endpoint, accion: this.accion, origen: this.origen, resultado, llamadas: 0, puntos: puntos === null ? null : 0, ms_total: 0, ms_max: 0 };
      f.llamadas += 1;
      if (f.puntos !== null && puntos !== null) f.puntos += puntos;
      f.ms_total += a.ms;
      f.ms_max = Math.max(f.ms_max, a.ms);
      mapa.set(k, f);
    }
    return [...mapa.values()];
  }

  /** Vuelca a la base con un cliente de Supabase (o cualquier objeto con `rpc`). Nunca lanza. */
  async volcar(cliente: ClienteRpc): Promise<boolean> {
    if (this.vacio) return true;
    try {
      const r = await cliente.rpc('registrar_llamadas_proveedor', { p_filas: this.filas(), p_cuenta: this.cuenta ? { proveedor: this.proveedor, ...this.cuenta } : null });
      return !r.error;
    } catch {
      return false;
    }
  }
}
