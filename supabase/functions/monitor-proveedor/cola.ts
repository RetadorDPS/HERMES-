/**
 * Cola del vigilante (monitor-proveedor): qué productos toca revisar y cada cuánto. Lógica pura, sin base ni red (Node y Deno).
 *
 * D3 de la misión de cierre (01/01/2027):
 *  · OCIOSO pasa de 24 h a 60 h (dentro de la horquilla 48–72 h acordada): un producto que nadie compra ni está por agotarse no
 *    necesita gastar cuota del proveedor cada día. URGENTE (1 h) y NORMAL (6 h) no cambian.
 *  · Se lee TODO por páginas (`leerPorPaginas`): antes se cortaba en 2.000 productos y 5.000 líneas de pedido sin avisar.
 *  · Tope de vigilados por plan (`aplicarTopeVigilados`): solo rige si la base tiene la oferta 2027 y la cuenta está en esa versión;
 *    con la versión de hoy (`legado`) no hay tope y todo sigue igual. Con 0 (Gratis 2027) no hay vigilancia periódica: se vigila lo
 *    URGENTE igualmente (pedidos pagados o casi agotado), porque ahí está el dinero del comprador.
 *    Qué productos quedan dentro: primero los que tienen pedidos o ventas, después los más recientes.
 */
export type Nivel = 'urgente' | 'normal' | 'ocioso';
export const INTERVALO_MS: Record<Nivel, number> = { urgente: 3_600_000, normal: 6 * 3_600_000, ocioso: 60 * 3_600_000 };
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
  const dentro: P[] = [];
  const fueraPorCuenta: Record<string, number> = {};
  for (const [cuenta, lista] of porCuenta) {
    const tope = topeDe(cuenta);
    if (tope === null) { dentro.push(...lista); continue; }
    const ordenados = [...lista].sort((a, b) => ORDEN_NIVEL[nivelDe(a)] - ORDEN_NIVEL[nivelDe(b)] || String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
    let usados = 0;
    for (const p of ordenados) {
      if (nivelDe(p) === 'urgente' || usados < tope) { dentro.push(p); if (nivelDe(p) !== 'urgente') usados++; }
      else fueraPorCuenta[cuenta] = (fueraPorCuenta[cuenta] ?? 0) + 1;
    }
  }
  return { dentro, fueraPorCuenta };
}
