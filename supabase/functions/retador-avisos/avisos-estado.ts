/**
 * Cuándo se (re)procesa un aviso de Retador. Lógica pura (Node y Deno).
 *  · Nuevo (no hay fila) → sí.
 *  · Procesado sin error → no (duplicado: se contesta «ok» y no se repite el trabajo).
 *  · Procesado CON error → sí (Retador reintenta y esta vez puede salir bien; el barrido de seguridad también lo cubre).
 *  · Recibido y sin procesar: si hace menos de 2 min, otro proceso lo está haciendo → no; si hace más, se cortó → sí.
 */
export const A_MEDIAS_MS = 2 * 60_000;
export function debeProcesarseAviso(previo: { procesadoEn?: string | null; error?: string | null; recibidoEn?: string | null } | null | undefined, ahora: number): boolean {
  if (!previo) return true;
  if (previo.procesadoEn) return Boolean(previo.error);
  const recibido = previo.recibidoEn ? Date.parse(String(previo.recibidoEn).endsWith('Z') || /[+-]\d\d:?\d\d$/.test(String(previo.recibidoEn)) ? String(previo.recibidoEn) : `${previo.recibidoEn}Z`) : 0;
  return !recibido || ahora - recibido > A_MEDIAS_MS;
}

/**
 * Toma ATÓMICA de un aviso (revisión de ChatGPT, P1): antes se leía y luego se insertaba por separado, y dos avisos iguales a la vez
 * podían procesarse los dos. Ahora solo procesa quien gana una de estas dos operaciones, cada una atómica en la base:
 *  1) insertar la fila (la clave primaria `id` impide dos), o
 *  2) si ya existía: UNA actualización condicionada que solo entra si la fila falló o se quedó a medias hace más de 2 minutos
 *     (`update … where id = ? and (error is not null or (procesadoEn is null and recibidoEn < límite)) returning id`).
 * Quien no gana contesta «duplicado» (con éxito, para que Retador no reintente sin fin).
 */
export interface AlmacenAvisos {
  insertar(fila: { id: string; tipo: string; vendedorId: string | null }): Promise<'insertado' | 'duplicado' | 'error'>;
  reclamarSiLibre(id: string, limiteRecibidoIso: string, ahoraIso: string): Promise<boolean | 'error'>;
}
export async function reclamarAviso(almacen: AlmacenAvisos, fila: { id: string; tipo: string; vendedorId: string | null }, ahora: number): Promise<'mio' | 'duplicado' | 'error'> {
  const ins = await almacen.insertar(fila);
  if (ins === 'insertado') return 'mio';
  if (ins === 'error') return 'error';
  const r = await almacen.reclamarSiLibre(fila.id, new Date(ahora - A_MEDIAS_MS).toISOString(), new Date(ahora).toISOString());
  if (r === 'error') return 'error';
  return r ? 'mio' : 'duplicado';
}
