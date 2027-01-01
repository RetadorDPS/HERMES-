/**
 * Cola del vigilante (monitor-proveedor): qué productos toca revisar y cada cuánto. Lógica pura, sin base ni red (Node y Deno).
 *
 * D3 de la misión de cierre (01/01/2027):
 *  · OCIOSO: 60 h (horquilla 48–72 h) SOLO en cuentas de la oferta 2027; las cuentas de hoy («legado») siguen con 24 h (derechos
 *    adquiridos; revisión de ChatGPT). URGENTE (1 h) y NORMAL (6 h) no cambian. Todo se comprueba siempre al vender.
 *  · Se lee por páginas (`leerPorPaginas`). Si hay más productos de los que caben en una vuelta, la lectura ROTA (`ventanaLectura`):
 *    cada vuelta empieza en otro sitio y en pocas vueltas se ven todos, sin estado guardado (antes empezaba siempre por el mismo).
 *  · Tope de vigilados por plan (`aplicarTopeVigilados`): solo rige si la base tiene la oferta 2027 y la cuenta está en esa versión;
 *    con la versión de hoy (`legado`) no hay tope y todo sigue igual. Con 0 (Gratis 2027) no hay vigilancia periódica: se vigila lo
 *    URGENTE igualmente (pedidos pagados o casi agotado), porque ahí está el dinero del comprador.
 *    Qué productos quedan dentro: primero los que tienen pedidos o ventas, después los más recientes.
 */
export type Nivel = 'urgente' | 'normal' | 'ocioso';
export const INTERVALO_MS: Record<Nivel, number> = { urgente: 3_600_000, normal: 6 * 3_600_000, ocioso: 60 * 3_600_000 };
export const OCIOSO_LEGADO_MS = 24 * 3_600_000;
/** Plazo hasta la próxima revisión. Si alguno de los dueños sigue en la versión de hoy, lo ocioso se queda en 24 h. */
export const intervaloDe = (nivel: Nivel, algunoLegado: boolean) => (nivel === 'ocioso' && algunoLegado ? OCIOSO_LEGADO_MS : INTERVALO_MS[nivel]);

/**
 * Qué trozo leer en esta vuelta cuando hay más filas (`total`) que las que caben (`maximo`). `vuelta` cambia en cada ejecución
 * (p. ej. el número de bloque de 10 minutos): cada vuelta empieza donde acabó la anterior y da la vuelta al final.
 * Con total ≤ máximo se lee todo. Devuelve rangos [desde, hasta] inclusivos.
 */
export function ventanaLectura(total: number, maximo: number, vuelta: number): [number, number][] {
  if (total <= maximo) return total > 0 ? [[0, total - 1]] : [];
  const inicio = (vuelta * maximo) % total;
  const fin = inicio + maximo - 1;
  return fin < total ? [[inicio, fin]] : [[inicio, total - 1], [0, fin - total]];
}

/** Tope de vigilados por cuenta SIN una llamada por cuenta: con la versión y el plan de cada una y la tabla de la oferta. */
export function topeDeCuenta(
  cuenta: { plan: string; planVersion?: string | null; sinLimite?: boolean },
  capacidades: { version: string; plan: string; vigilados: number | null }[],
): number | null {
  const version = cuenta.planVersion ?? 'legado';
  if (cuenta.sinLimite || version === 'legado') return null;
  const plan = cuenta.plan === 'TRIAL' ? 'GRATIS' : cuenta.plan;
  const c = capacidades.find((x) => x.version === version && x.plan === plan);
  return c ? c.vigilados : 0; // versión nueva sin fila = lo más prudente (sin vigilancia periódica; lo urgente siempre entra)
}
export const ORDEN_NIVEL: Record<Nivel, number> = { urgente: 0, normal: 1, ocioso: 2 };
export const TAMANO_PAGINA = 1000;

/** Lee todas las filas de una consulta por páginas de `TAMANO_PAGINA`, hasta `maximo` (freno de seguridad, nunca silencioso). */
export async function leerPorPaginas<T>(pagina: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error?: unknown }>, maximo = 50_000): Promise<{ filas: T[]; cortado: boolean }> {
  const filas: T[] = [];
  for (let desde = 0; desde < maximo; desde += TAMANO_PAGINA) {
    const { data, error } = await pagina(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error('No se pudo leer la lista completa');
    const lote = data ?? [];
    filas.push(...lote);
    if (lote.length < TAMANO_PAGINA) return { filas, cortado: false };
  }
  return { filas, cortado: true };
}

/** Parte una lista en trozos (para `in (...)` con muchos identificadores). */
export function trozos<T>(lista: T[], tamano = 300): T[][] {
  const r: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) r.push(lista.slice(i, i + tamano));
  return r;
}

export interface ProductoVigilado {
  id: string;
  userId: string;
  createdAt?: string | null;
}

/**
 * Deja dentro, por cuenta, como mucho `tope` productos (null = sin tope). Los urgentes entran siempre.
 * Devuelve los que se vigilan y cuántos se quedaron fuera por cuenta (para enseñarlo en su pantalla de consumo).
 */
export function aplicarTopeVigilados<P extends ProductoVigilado>(
  productos: P[],
  topeDe: (userId: string) => number | null,
  nivelDe: (p: P) => Nivel,
): { dentro: P[]; fueraPorCuenta: Record<string, number> } {
  const porCuenta = new Map<string, P[]>();
  for (const p of productos) porCuenta.set(p.userId, [...(porCuenta.get(p.userId) ?? []), p]);
  const dentro = new Set<P>();
  const fueraPorCuenta: Record<string, number> = {};
  for (const [cuenta, lista] of porCuenta) {
    const tope = topeDe(cuenta);
    if (tope === null) { for (const p of lista) dentro.add(p); continue; }
    const ordenados = [...lista].sort((a, b) => ORDEN_NIVEL[nivelDe(a)] - ORDEN_NIVEL[nivelDe(b)] || String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
    let usados = 0;
    for (const p of ordenados) {
      if (nivelDe(p) === 'urgente' || usados < tope) { dentro.add(p); if (nivelDe(p) !== 'urgente') usados++; }
      else fueraPorCuenta[cuenta] = (fueraPorCuenta[cuenta] ?? 0) + 1;
    }
  }
  // En el mismo orden en que llegaron (no agrupados por cuenta): con plazos iguales, el orden de revisión no cambia
  return { dentro: productos.filter((p) => dentro.has(p)), fueraPorCuenta };
}
