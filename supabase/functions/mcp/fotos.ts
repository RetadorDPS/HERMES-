/**
 * Fotos de Retador para buscar por foto desde el asistente. Las fotos que la persona sube en el chat (retador_elegir_fotos,
 * retador_recibir_fotos o retador_importar_fotos_url) viven en el almacén PÚBLICO de Retador, en la carpeta del propio
 * vendedor: `product-images/<vendedor_id>/c-<id>-thumb.jpg` (miniatura) y `c-<id>.jpg` (comprobado el 06/12/2026 con una foto
 * real). Solo se acepta ESA carpeta (la del vendedor que firma la llamada): ninguna otra dirección ni red interna.
 */
export const ALMACEN_FOTOS_RETADOR = "https://qsxtjuhueqdxoduyroli.supabase.co/storage/v1/object/public/product-images/";
export const MAX_FOTO_BYTES = 100 * 1024; // lo que admite AliExpress
const RE_REF = /^f:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const RE_ARCHIVO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}\.(jpe?g|png|webp)$/i;

/** Direcciones candidatas (de la más ligera a la más pesada) para una «ref» o una dirección de Retador. */
export function direccionesFoto(foto: string, vendedorId: string): string[] | null {
  const carpeta = `${ALMACEN_FOTOS_RETADOR}${vendedorId}/`;
  if (!/^[0-9a-f-]{36}$/i.test(vendedorId)) return null;
  const ref = foto.trim().match(RE_REF);
  if (ref) return [`${carpeta}c-${ref[1].toLowerCase()}-thumb.jpg`, `${carpeta}c-${ref[1].toLowerCase()}.jpg`];
  let u: URL;
  try {
    u = new URL(foto.trim());
  } catch {
    return null;
  }
  const completa = `${u.origin}${u.pathname}`;
  if (u.protocol !== "https:" || !completa.startsWith(carpeta)) return null;
  const archivo = completa.slice(carpeta.length);
  if (!RE_ARCHIVO.test(archivo)) return null;
  // Si nos dan la foto grande, se prueba antes su miniatura (pesa menos y basta para buscar)
  const mini = archivo.replace(/^(c-[0-9a-f-]{36})\.(jpe?g|png|webp)$/i, "$1-thumb.jpg");
  return [...new Set([`${carpeta}${mini}`, completa])];
}

