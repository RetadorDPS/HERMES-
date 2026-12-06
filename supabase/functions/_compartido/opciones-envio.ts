/**
 * Métodos de envío que VALEN LA PENA para el comprador, a partir de las cotizaciones reales guardadas en la ficha.
 * Archivo SIN dependencias (se prueba en Node y corre en Deno). Lo usan la ficha de la app, el asistente y lo que se manda
 * a Retador, para que todos digan lo mismo.
 *
 * Reglas (06/12/2026, v94):
 *  · Precio: el número del proveedor; «gratis» sin precio cuenta como 0 (nunca se supone gratis si la cotización no lo dice).
 *  · Rapidez: la MEDIA del plazo ((mín + máx) / 2). Comparar solo el máximo engaña: AliExpress Premium a España de la lámpara
 *    3256811555154868 decía 18-22 días frente a 15-24 del estándar GRATIS (media 20 frente a 19,5): costaba 27,40 USD más
 *    y no llegaba antes.
 *  · Un método más caro solo se ofrece si llega de media AL MENOS 1 día antes que todos los más baratos (si no, «no compensa»).
 *  · Predeterminado: el más barato (a igualdad, el más rápido). Es lo que paga el comprador si no cambia nada y lo que cubre
 *    el «envío gratis» del vendedor; los más rápidos se enseñan como alternativa con su precio.
 *  · Como mucho 3 métodos por país: el predeterminado, el más rápido y, si hay, el mejor intermedio.
 *  · Etiquetas neutras («Envío estándar», «Envío rápido», «Envío exprés»): el comprador nunca ve el nombre logístico del
 *    proveedor (lo lleva `codigo`, para pedir con ese método).
 */
import { precioDeOpcion } from "./retador-stock.ts";

export interface OpcionEnvioComprador {
  /** Código del método en el proveedor (AliExpress `code`, CJ `logisticName`), para crear el pedido con él. Null si el proveedor no lo dio. */
  codigo: string | null;
  /** Nombre que da el proveedor (solo para el vendedor; NUNCA para el comprador). */
  nombre: string;
  etiqueta: "Envío estándar" | "Envío rápido" | "Envío exprés";
  precio_usd: number;
  gratis: boolean;
  dias_min: number;
  dias_max: number;
  seguimiento: boolean | null;
  predeterminada: boolean;
  mas_rapida: boolean;
  origen: string | null;
}

/** Mínimo de días de ventaja (de media) para que un método más caro compense. */
export const VENTAJA_MINIMA_DIAS = 1;
export const MAX_OPCIONES = 3;

const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Plazo como enteros válidos, o null si la cotización no lo trae bien (sin plazo no se ofrece: no se inventa). */
export function plazo(o: any): [number, number] | null {
  const a = Number(o?.diasMin);
  const b = Number(o?.diasMax);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const min = Math.floor(a);
  const max = Math.ceil(b);
  if (min < 0 || max < 1 || max < min || min > 120 || max > 150) return null;
  return [min, max];
}

export const mediaDias = (min: number, max: number) => (min + max) / 2;

/** Código del método para pedirlo al proveedor: el `codigo` guardado o, en CJ, su nombre (CJ pide el pedido con `logisticName`). */
export function codigoDeOpcion(o: any, proveedor: "cj" | "aliexpress" | null): string | null {
  if (typeof o?.codigo === "string" && o.codigo.trim()) return o.codigo.trim();
  if (proveedor === "cj" && typeof o?.nombre === "string" && o.nombre.trim()) return o.nombre.trim();
  return null;
}

type Candidata = Omit<OpcionEnvioComprador, "etiqueta" | "predeterminada" | "mas_rapida"> & { media: number };

/**
 * Métodos que compensan (de más barato a más caro), con el predeterminado y el más rápido marcados.
 * `opciones` = las de UNA cotización (un país, uno o varios almacenes ya filtrados por quien llama).
 */
export function opcionesQueCompensan(opciones: any[], proveedor: "cj" | "aliexpress" | null = null): OpcionEnvioComprador[] {
  const candidatas: Candidata[] = [];
  for (const o of Array.isArray(opciones) ? opciones : []) {
    const precio = precioDeOpcion(o);
    const dias = plazo(o);
    if (precio === null || precio < 0 || !dias) continue;
    candidatas.push({
      codigo: codigoDeOpcion(o, proveedor),
      nombre: String(o?.nombre ?? "").trim() || "Envío",
      precio_usd: redondear(precio),
      gratis: precio === 0,
      dias_min: dias[0],
      dias_max: dias[1],
      seguimiento: typeof o?.seguimiento === "boolean" ? o.seguimiento : null,
      origen: typeof o?.origen === "string" ? o.origen : null,
      media: mediaDias(dias[0], dias[1]),
    });
  }
  // Más barato primero; a igualdad de precio, el que llega antes de media y después el de menor máximo
  candidatas.sort((a, b) => a.precio_usd - b.precio_usd || a.media - b.media || a.dias_max - b.dias_max);
  const frente: Candidata[] = [];
  let mejorMedia = Infinity;
  for (const c of candidatas) {
    if (!frente.length || c.media <= mejorMedia - VENTAJA_MINIMA_DIAS) {
      frente.push(c);
      mejorMedia = Math.min(mejorMedia, c.media);
    }
  }
  if (!frente.length) return [];
  // Como mucho 3: el más barato, el más rápido y el intermedio con mejor equilibrio (el más barato de los del medio)
  const elegidas = frente.length <= MAX_OPCIONES ? frente : [frente[0], frente[1], frente[frente.length - 1]];
  const n = elegidas.length;
  return elegidas.map(({ media: _m, ...c }, i) => ({
    ...c,
    etiqueta: i === 0 ? "Envío estándar" : i === n - 1 && n >= 3 ? "Envío exprés" : "Envío rápido",
    predeterminada: i === 0,
    mas_rapida: i === n - 1,
  }));
}

/** ¿Este método no compensa? (más caro que otro y sin llegar de media al menos 1 día antes). Para avisar al vendedor en la ficha. */
export function noCompensa(o: any, todas: any[]): boolean {
  const p = precioDeOpcion(o);
  const d = plazo(o);
  if (p === null || !d) return false;
  const m = mediaDias(d[0], d[1]);
  return todas.some((x) => {
    if (x === o) return false;
    const px = precioDeOpcion(x);
    const dx = plazo(x);
    if (px === null || !dx) return false;
    const mx = mediaDias(dx[0], dx[1]);
    // Otro más barato y este no llega al menos 1 día antes; o el mismo precio y este llega después
    return (px < p && m > mx - VENTAJA_MINIMA_DIAS) || (px === p && m > mx);
  });
}

/** Margen de peso a partir del cual un envío cotizado con otra variante ya no vale para esta: +20 %. */
export const MARGEN_PESO_COTIZADO = 1.2;

/**
 * Países cuyo envío se cotizó con una variante MÁS LIGERA que esta (más de un 20 %): para ella el envío real puede ser mayor
 * y el «te quedan» con envío gratis sería demasiado optimista. CJ da peso por variante (en la base, 21 de 48 productos de CJ
 * tienen variantes que pesan el doble o más que la más ligera); AliExpress da un solo peso para todo el producto.
 * Si se desconoce el peso de alguna de las dos, no se marca (no se inventa). Si EE. UU. sale, también Cuba (pasa por EE. UU.).
 */
export function paisesConEnvioAproximado(ficha: any, pesoVariante: number | null, origenes: Set<string> | null = null): string[] {
  if (typeof pesoVariante !== "number" || !(pesoVariante > 0)) return [];
  const variantes: any[] = Array.isArray(ficha?.variantes) ? ficha.variantes : [];
  const pesoDe = (id: unknown) => {
    const v = variantes.find((x) => id != null && (String(x?.vid ?? "") === String(id) || String(x?.sku ?? "") === String(id)));
    return typeof v?.pesoGramos === "number" && v.pesoGramos > 0 ? v.pesoGramos : null;
  };
  const salida = new Set<string>();
  for (const [origen, destinos] of Object.entries<any>(ficha?.envio?.porOrigen ?? {})) {
    if (origenes && !origenes.has(origen)) continue;
    for (const [pais, q] of Object.entries<any>(destinos ?? {})) {
      if (!Array.isArray(q?.opciones) || !q.opciones.length) continue;
      const cotizada = pesoDe(q?.variante);
      if (cotizada !== null && pesoVariante > cotizada * MARGEN_PESO_COTIZADO) salida.add(pais);
    }
  }
  if (salida.has("US")) salida.add("CU");
  return [...salida].sort();
}
