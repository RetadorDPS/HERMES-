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

/**
 * ENVÍO EXACTO POR VARIANTE (v95, decisión de Daniel: «nada de aproximado»).
 * El proveedor calcula el envío con el peso y las medidas de la variante. Por eso el envío de una variante es EXACTO solo si se
 * cotizó con ella misma o con otra variante del MISMO peso y las MISMAS medidas. Si no hay ninguna cotización así, ese país queda
 * «por cotizar» para esa variante (nunca se toma el de otra variante ni se estima).
 * Dónde se guarda: `ficha.envio.porOrigen[origen][pais]` (cotización del producto, con `variante` = la que se usó) y
 * `ficha.envio.porVariante[vid][origen][pais]` (cotizaciones pedidas para variantes concretas).
 */
export function grupoEnvio(v: any): string | null {
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? String(Math.round(x * 100) / 100) : null);
  const peso = n(v?.pesoGramos);
  if (!peso) return null; // sin peso no se puede saber si dos variantes cuestan lo mismo
  return [peso, n(v?.largoMm) ?? "-", n(v?.anchoMm) ?? "-", n(v?.altoMm) ?? "-"].join("|");
}

/** Variante de la ficha por su identificador (vid) o por su código (sku). */
export function varianteDe(ficha: any, id: unknown): any | null {
  if (id === null || id === undefined || id === "") return null;
  const lista: any[] = Array.isArray(ficha?.variantes) ? ficha.variantes : [];
  return lista.find((x) => String(x?.vid ?? "") === String(id)) ?? lista.find((x) => String(x?.sku ?? "") === String(id)) ?? null;
}

/** ¿La cotización hecha con la variante `idCotizada` vale EXACTAMENTE para `variante`? (ella misma o mismo peso y medidas). */
export function cotizacionValePara(ficha: any, idCotizada: unknown, variante: any): boolean {
  if (!variante) return false;
  if (idCotizada !== null && idCotizada !== undefined && (String(idCotizada) === String(variante.vid ?? "") || String(idCotizada) === String(variante.sku ?? ""))) return true;
  const g = grupoEnvio(variante);
  const otra = varianteDe(ficha, idCotizada);
  return g !== null && otra !== null && grupoEnvio(otra) === g;
}

export interface CotizacionExacta {
  origen: string;
  actualizado: string | null;
  opciones: any[];
  /** Variante con la que se cotizó (ella misma u otra del mismo peso y medidas). */
  cotizadaCon: string | null;
}

/**
 * Cotizaciones EXACTAS de una variante por país (solo almacenes de `origenes` si se indican). Primero las pedidas para ella o
 * para una gemela (`porVariante`), después la del producto si se hizo con ella o con una gemela. Un país que no esté aquí está
 * «por cotizar» para esta variante.
 */
export function envioExactoDeVariante(ficha: any, variante: any, origenes: Set<string> | null = null): Record<string, CotizacionExacta[]> {
  const salida: Record<string, CotizacionExacta[]> = {};
  const anadir = (pais: string, c: CotizacionExacta) => {
    if (!/^[A-Z]{2}$/.test(pais)) return;
    const lista = (salida[pais] = salida[pais] ?? []);
    if (!lista.some((x) => x.origen === c.origen)) lista.push(c);
  };
  const porVariante = ficha?.envio?.porVariante ?? {};
  for (const [vid, porOrigen] of Object.entries<any>(porVariante)) {
    if (!cotizacionValePara(ficha, vid, variante)) continue;
    for (const [origen, destinos] of Object.entries<any>(porOrigen ?? {})) {
      if (origenes && !origenes.has(origen)) continue;
      for (const [pais, q] of Object.entries<any>(destinos ?? {})) {
        if (!q || q.error || !Array.isArray(q.opciones) || !q.opciones.length) continue;
        anadir(pais, { origen, actualizado: q.actualizado ?? null, opciones: q.opciones.map((o: any) => ({ ...o, origen: o?.origen ?? origen })), cotizadaCon: vid });
      }
    }
  }
  for (const [origen, destinos] of Object.entries<any>(ficha?.envio?.porOrigen ?? {})) {
    if (origenes && !origenes.has(origen)) continue;
    for (const [pais, q] of Object.entries<any>(destinos ?? {})) {
      if (!q || q.error || !Array.isArray(q.opciones) || !q.opciones.length) continue;
      if (!cotizacionValePara(ficha, q.variante, variante)) continue;
      anadir(pais, { origen, actualizado: q.actualizado ?? null, opciones: q.opciones.map((o: any) => ({ ...o, origen: o?.origen ?? origen })), cotizadaCon: q.variante ?? null });
    }
  }
  return salida;
}

/** Envío exacto más barato de una variante por país (USD) y los países que el producto tiene cotizados pero esta variante NO. */
export function enviosExactosDeVariante(ficha: any, variante: any, origenes: Set<string> | null = null): { porPais: Record<string, number>; porCotizar: string[] } {
  const exacto = envioExactoDeVariante(ficha, variante, origenes);
  const porPais: Record<string, number> = {};
  for (const [pais, cots] of Object.entries(exacto)) {
    const precios = cots.flatMap((c) => c.opciones.map((o: any) => precioDeOpcion(o))).filter((p): p is number => typeof p === "number" && p >= 0);
    if (precios.length) porPais[pais] = redondear(Math.min(...precios));
  }
  const delProducto = new Set<string>();
  for (const [origen, destinos] of Object.entries<any>(ficha?.envio?.porOrigen ?? {})) {
    if (origenes && !origenes.has(origen)) continue;
    for (const [pais, q] of Object.entries<any>(destinos ?? {})) if (Array.isArray(q?.opciones) && q.opciones.length && !q.error) delProducto.add(pais);
  }
  const porCotizar = [...delProducto].filter((p) => porPais[p] === undefined && p !== "CU").sort();
  return { porPais, porCotizar };
}

/**
 * Métodos que ofrece el vendedor en un país. `elegidos` = códigos que marcó (null = no tocó nada: los que compensan).
 * El más barato SIEMPRE va (es lo que el comprador ve de entrada). Los que no tienen código no se pueden pedir con ese método:
 * solo se ofrecen si son el más barato (Retador lo cotiza en vivo igual).
 */
export function metodosOfrecidos(opciones: any[], proveedor: "cj" | "aliexpress" | null, elegidos: string[] | null): OpcionEnvioComprador[] {
  const todas = opcionesValidas(opciones, proveedor);
  if (!todas.length) return [];
  const recomendadas = opcionesQueCompensan(opciones, proveedor);
  const base = elegidos === null ? recomendadas : todas.filter((o, i) => i === 0 || (o.codigo !== null && elegidos.includes(o.codigo)));
  const lista = base.some((o) => o.codigo === todas[0].codigo && o.precio_usd === todas[0].precio_usd) ? base : [todas[0], ...base];
  const n = lista.length;
  // Etiquetas y marcas de nuevo, sobre lo que de verdad se ofrece (más barato primero)
  const ordenada = [...lista].sort((a, b) => a.precio_usd - b.precio_usd || mediaDias(a.dias_min, a.dias_max) - mediaDias(b.dias_min, b.dias_max));
  const masRapida = [...ordenada].sort((a, b) => mediaDias(a.dias_min, a.dias_max) - mediaDias(b.dias_min, b.dias_max) || a.precio_usd - b.precio_usd)[0];
  return ordenada.map((o, i) => ({
    ...o,
    etiqueta: i === 0 ? "Envío estándar" : o === masRapida && n >= 3 ? "Envío exprés" : "Envío rápido",
    predeterminada: i === 0,
    mas_rapida: o === masRapida,
  }));
}

/** Todas las opciones con precio y plazo reales, de más barata a más cara (sin descartar ninguna). */
export function opcionesValidas(opciones: any[], proveedor: "cj" | "aliexpress" | null): OpcionEnvioComprador[] {
  const salida: OpcionEnvioComprador[] = [];
  const vistos = new Set<string>();
  for (const o of Array.isArray(opciones) ? opciones : []) {
    const precio = precioDeOpcion(o);
    const dias = plazo(o);
    if (precio === null || precio < 0 || !dias) continue;
    const codigo = codigoDeOpcion(o, proveedor);
    const clave = `${codigo ?? o?.nombre}|${precio}|${dias.join("-")}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push({
      codigo, nombre: String(o?.nombre ?? "").trim() || "Envío", etiqueta: "Envío estándar", precio_usd: redondear(precio), gratis: precio === 0,
      dias_min: dias[0], dias_max: dias[1], seguimiento: typeof o?.seguimiento === "boolean" ? o.seguimiento : null, predeterminada: false, mas_rapida: false,
      origen: typeof o?.origen === "string" ? o.origen : null,
    });
  }
  return salida.sort((a, b) => a.precio_usd - b.precio_usd || mediaDias(a.dias_min, a.dias_max) - mediaDias(b.dias_min, b.dias_max));
}
