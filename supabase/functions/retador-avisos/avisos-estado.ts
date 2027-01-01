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
