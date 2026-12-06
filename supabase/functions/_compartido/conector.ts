/**
 * Contrato común de los CONECTORES de proveedor (Fase B). Detalle y reglas en `docs/contrato-conectores.md`.
 *
 * Archivo SIN dependencias: lo pueden usar las funciones de cada proveedor, la puerta central y las pruebas. No sabe nada de
 * ningún proveedor en concreto: describe la FORMA común de lo que cada conector devuelve (búsqueda, ficha, envío y cambios)
 * y da comprobaciones que dicen qué incumple una respuesta. Las comprobaciones NO arreglan nada ni rellenan huecos: un dato
 * que el proveedor no da se queda en `null` (nunca un 0, «China» ni «envío gratis» inventados).
 *
 * Hoy lo cumplen CJ (`cj-catalogo`) y AliExpress (`ali-catalogo`) tal como están: el contrato se escribió a partir de lo que
 * ya devuelven (pruebas con datos reales en `tests/conectores/`). Un proveedor nuevo tiene que devolver lo mismo.
 */

/** Proveedores con conector. El nombre es el de la columna `provider` de `CatalogItem`. */
export type CodigoProveedor = 'CJ_DROPSHIPPING' | 'ALIEXPRESS' | (string & {});

/* ───────────────────────────── Operaciones ───────────────────────────── */

/**
 * Operaciones del contrato. Cada una es una `accion` de la función del proveedor, llamada SOLO por la vía interna (clave de
 * servicio) y nunca en paralelo contra el mismo proveedor (turno `tomar_turno_proveedor`).
 *  · buscar     → RespuestaBusqueda           (no guarda nada)
 *  · importar   → ficha guardada en CatalogItem + CatalogItemDetail (por enlace)
 *  · detalle    → FichaNormalizada guardada   (completar ficha)
 *  · envio      → FichaNormalizada.envio      (cotizar a países)
 *  · refrescar  → cambios de precio y existencias (monitor)
 *  · pedido, pago, seguimiento, cancelación → hoy los hace RETADOR (él paga al proveedor); un conector nuevo los declara en la
 *    tabla `ProveedorCapacidad` como «no tiene», «por verificar» o «verificada».
 */
export type OperacionConector =
  | 'buscar' | 'importar' | 'detalle' | 'envio' | 'existencias' | 'refrescar'
  | 'pedido' | 'pago' | 'seguimiento' | 'cancelacion';

export const OPERACIONES: OperacionConector[] = ['buscar', 'importar', 'detalle', 'envio', 'existencias', 'refrescar', 'pedido', 'pago', 'seguimiento', 'cancelacion'];

/** Estado de una capacidad en la tabla `ProveedorCapacidad`. */
export type EstadoCapacidad = 'verificada' | 'por_verificar' | 'no_tiene';

/* ───────────────────────────── Respuestas ───────────────────────────── */

/** Toda respuesta lleva `ok`. Si es false, `error` es un texto para personas (sin datos internos) y nunca se gasta cupo. */
export interface RespuestaBase {
  ok: boolean;
  error?: string;
  /** Llamadas reales hechas al proveedor (para el contador `UsoProveedorDia`). Cada conector usa su nombre (llamadasACj, llamadasAAliExpress). */
  [extra: string]: unknown;
}

/** Un resultado de búsqueda (no está en el catálogo todavía). */
export interface ResultadoBusqueda {
  /** Identificador del producto en el proveedor (texto). Obligatorio. */
  externalId: string;
  titulo: string;
  imagen: string | null;
  /** Coste por unidad que cobra la API del proveedor, en USD. null si no lo da. */
  precioUsd: number | null;
  /** Ventas (AliExpress) o tiendas que lo listan (CJ); null si no lo da. */
  popularidad: number | null;
  /** Media de valoraciones (0 a 5); null si no la da. */
  valoracion?: number | null;
  categoria: string | null;
  /** Existencias totales que informa el proveedor; null = desconocido (un 0 solo si el proveedor lo dice, nunca por defecto). */
  stock: number | null;
  /** Enlace a la ficha del proveedor (https). */
  url: string;
}

export interface RespuestaBusqueda extends RespuestaBase {
  buscado?: string;
  pagina?: number;
  total?: number | null;
  hayMas?: boolean;
  resultados: ResultadoBusqueda[];
}

/** Existencias de una variante en un lugar. `total` null = desconocido. */
export interface StockLugar {
  /** País del almacén (ISO-2) o null si el proveedor no lo dice. */
  pais: string | null;
  total: number | null;
  /** Desglose propio de CJ (almacén de CJ y fábrica); null en los demás. */
  cj?: number | null;
  fabrica?: number | null;
}

export interface VarianteFicha {
  /** Identificador de la variante en el proveedor. */
  vid: string | null;
  /** Código que viaja a Retador (sin comillas ni signos < >, hasta 100 caracteres). */
  sku: string | null;
  nombre: string;
  /** Coste por unidad en USD. */
  precio: number | null;
  stock: StockLugar[];
  pesoGramos: number | null;
  imagen?: string | null;
  largoMm?: number | null;
  anchoMm?: number | null;
  altoMm?: number | null;
}

export interface OpcionEnvio {
  nombre: string;
  /** Precio en USD; null solo si `gratis` es true (AliExpress manda «gratis» sin precio). */
  precio: number | null;
  gratis?: boolean;
  diasMin: number | null;
  diasMax: number | null;
  textoDias?: string | null;
  /** Código del método en el proveedor (para crear el pedido con él). CJ: su `logisticName`. Nunca se enseña al comprador. */
  codigo?: string | null;
  /** Si el método tiene seguimiento (solo si el proveedor lo informa). */
  seguimiento?: boolean | null;
}

export interface CotizacionPais {
  /** Vacía = desde ESE almacén no hay envío a ese país (con `error` si el proveedor dio motivo). */
  opciones: OpcionEnvio[];
  error?: string;
  /** Variante con la que se preguntó (la más barata CON existencias). */
  variante: string | null;
  actualizado: string;
}

export interface EnvioFicha {
  /** porOrigen[paísDelAlmacén][paísDestino] */
  porOrigen: Record<string, Record<string, CotizacionPais>>;
  /** Países a los que el proveedor dijo que NO envía desde ningún almacén (con el motivo real). */
  sinServicio: Record<string, { error: string; variante?: string | null; actualizado: string }>;
  origen?: string | null;
}

/** Ficha completa normalizada (columna `ficha` de `CatalogItemDetail`). */
export interface FichaNormalizada {
  proveedor: CodigoProveedor;
  /** Identificador del producto en el proveedor. */
  pid: string;
  titulo: string;
  enlace: string;
  imagenes: string[];
  variantes: VarianteFicha[];
  precio: { min: number | null; max: number | null; moneda: 'USD'; pais?: string | null };
  envio?: EnvioFicha;
  resenas?: { media: number | null; total: number | null };
  actualizado: string;
}

/* ───────────────────────────── Comprobaciones ───────────────────────────── */

const esTexto = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
const esNumeroONulo = (x: unknown) => x === null || (typeof x === 'number' && Number.isFinite(x));
const esPositivoONulo = (x: unknown) => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0);
const esHttps = (x: unknown) => typeof x === 'string' && /^https:\/\//i.test(x);
const esFecha = (x: unknown) => typeof x === 'string' && !Number.isNaN(Date.parse(x));
const esPais = (x: unknown) => typeof x === 'string' && /^[A-Z]{2}$/.test(x);
/** Lo que Retador rechaza en un código de variante (ver contrato de Retador). */
const SKU_INVALIDO = /[<>"'\u0000-\u001f\u007f]/;

/** Problemas de un resultado de búsqueda (lista vacía = cumple el contrato). */
export function problemasResultado(r: unknown): string[] {
  const p: string[] = [];
  const x = r as Record<string, unknown>;
  if (!x || typeof x !== 'object') return ['no es un objeto'];
  if (!esTexto(x.externalId)) p.push('externalId vacío');
  if (!esTexto(x.titulo)) p.push('titulo vacío');
  if (!(x.imagen === null || esHttps(x.imagen))) p.push('imagen no es https ni null');
  if (!(x.precioUsd === null || (typeof x.precioUsd === 'number' && x.precioUsd > 0))) p.push('precioUsd debe ser > 0 o null');
  if (!esPositivoONulo(x.popularidad)) p.push('popularidad debe ser ≥ 0 o null');
  if (x.valoracion !== undefined && !(x.valoracion === null || (typeof x.valoracion === 'number' && x.valoracion >= 0 && x.valoracion <= 5))) p.push('valoracion fuera de 0 a 5');
  if (!(x.categoria === null || typeof x.categoria === 'string')) p.push('categoria debe ser texto o null');
  if (!esPositivoONulo(x.stock)) p.push('stock debe ser ≥ 0 o null');
  if (!esHttps(x.url)) p.push('url no es https');
  return p;
}

/** Problemas de una respuesta de búsqueda completa. */
export function problemasBusqueda(r: unknown): string[] {
  const x = r as Record<string, unknown>;
  if (!x || typeof x !== 'object') return ['no es un objeto'];
  if (typeof x.ok !== 'boolean') return ['falta ok'];
  if (!x.ok) return esTexto(x.error) ? [] : ['ok:false sin error para personas'];
  if (!Array.isArray(x.resultados)) return ['resultados no es una lista'];
  const p: string[] = [];
  (x.resultados as unknown[]).forEach((res, i) => problemasResultado(res).forEach((m) => p.push(`resultado ${i}: ${m}`)));
  const ids = (x.resultados as Array<{ externalId?: unknown }>).map((r) => String(r?.externalId));
  if (new Set(ids).size !== ids.length) p.push('externalId repetido en la misma página');
  return p;
}

/** Problemas de una variante de ficha. */
export function problemasVariante(v: unknown): string[] {
  const p: string[] = [];
  const x = v as Record<string, unknown>;
  if (!x || typeof x !== 'object') return ['no es un objeto'];
  if (!(x.vid === null || esTexto(x.vid))) p.push('vid debe ser texto o null');
  if (!(x.sku === null || esTexto(x.sku))) p.push('sku debe ser texto o null');
  if (typeof x.sku === 'string' && (SKU_INVALIDO.test(x.sku) || x.sku.length > 100)) p.push('sku con caracteres que Retador rechaza o más de 100');
  if (x.vid === null && x.sku === null) p.push('sin vid ni sku: no se puede identificar');
  if (typeof x.nombre !== 'string') p.push('nombre debe ser texto');
  if (!(x.precio === null || (typeof x.precio === 'number' && x.precio > 0))) p.push('precio debe ser > 0 o null');
  if (!Array.isArray(x.stock)) p.push('stock debe ser una lista de lugares');
  else (x.stock as unknown[]).forEach((s, i) => {
    const l = s as Record<string, unknown>;
    if (!(l?.pais === null || esPais(l?.pais))) p.push(`stock ${i}: pais debe ser ISO-2 o null`);
    if (!esPositivoONulo(l?.total)) p.push(`stock ${i}: total debe ser ≥ 0 o null`);
  });
  if (!esPositivoONulo(x.pesoGramos)) p.push('pesoGramos debe ser ≥ 0 o null');
  return p;
}

/** Problemas del envío de una ficha. */
export function problemasEnvio(e: unknown): string[] {
  const p: string[] = [];
  const x = e as Record<string, unknown>;
  if (!x || typeof x !== 'object') return ['no es un objeto'];
  if (!x.porOrigen || typeof x.porOrigen !== 'object') return ['falta porOrigen'];
  for (const [origen, destinos] of Object.entries(x.porOrigen as Record<string, unknown>)) {
    if (!esPais(origen)) p.push(`origen ${origen}: no es ISO-2`);
    for (const [pais, cot] of Object.entries((destinos ?? {}) as Record<string, unknown>)) {
      const c = cot as Record<string, unknown>;
      if (!esPais(pais)) p.push(`${origen}→${pais}: destino no es ISO-2`);
      if (!esFecha(c?.actualizado)) p.push(`${origen}→${pais}: falta la fecha`);
      // Lista vacía = ESE almacén no envía a ese país (así lo guarda CJ, que tiene varios almacenes); es válido.
      if (!Array.isArray(c?.opciones)) { p.push(`${origen}→${pais}: opciones debe ser una lista`); continue; }
      (c.opciones as unknown[]).forEach((o, i) => {
        const op = o as Record<string, unknown>;
        if (!esTexto(op?.nombre)) p.push(`${origen}→${pais} opción ${i}: sin nombre`);
        const gratis = op?.gratis === true;
        if (!(gratis ? esNumeroONulo(op?.precio) : typeof op?.precio === 'number' && op.precio >= 0)) p.push(`${origen}→${pais} opción ${i}: precio inválido (solo puede faltar si es gratis)`);
        if (!esNumeroONulo(op?.diasMin) || !esNumeroONulo(op?.diasMax)) p.push(`${origen}→${pais} opción ${i}: días inválidos`);
        if (typeof op?.diasMin === 'number' && typeof op?.diasMax === 'number' && op.diasMin > op.diasMax) p.push(`${origen}→${pais} opción ${i}: diasMin > diasMax`);
        if (op?.codigo !== undefined && op.codigo !== null && !esTexto(op.codigo)) p.push(`${origen}→${pais} opción ${i}: código inválido`);
        if (op?.seguimiento !== undefined && op.seguimiento !== null && typeof op.seguimiento !== 'boolean') p.push(`${origen}→${pais} opción ${i}: seguimiento inválido`);
      });
    }
  }
  if (x.sinServicio !== undefined) {
    if (!x.sinServicio || typeof x.sinServicio !== 'object') p.push('sinServicio no es un objeto');
    else for (const [pais, s] of Object.entries(x.sinServicio as Record<string, unknown>)) {
      if (!esPais(pais)) p.push(`sinServicio ${pais}: no es ISO-2`);
      if (!esTexto((s as Record<string, unknown>)?.error)) p.push(`sinServicio ${pais}: sin motivo`);
    }
  }
  return p;
}

/** Problemas de una ficha completa (lista vacía = cumple el contrato). */
export function problemasFicha(f: unknown): string[] {
  const p: string[] = [];
  const x = f as Record<string, unknown>;
  if (!x || typeof x !== 'object') return ['no es un objeto'];
  if (!esTexto(x.proveedor)) p.push('falta proveedor');
  if (!esTexto(x.pid)) p.push('falta pid');
  if (!esTexto(x.titulo)) p.push('titulo vacío');
  if (!esHttps(x.enlace)) p.push('enlace no es https');
  if (!Array.isArray(x.imagenes) || (x.imagenes as unknown[]).some((i) => !esHttps(i))) p.push('imagenes deben ser direcciones https');
  if (!Array.isArray(x.variantes) || !(x.variantes as unknown[]).length) p.push('sin variantes (una ficha sin variantes no se guarda)');
  else (x.variantes as unknown[]).forEach((v, i) => problemasVariante(v).forEach((m) => p.push(`variante ${i}: ${m}`)));
  const precio = x.precio as Record<string, unknown> | undefined;
  if (!precio || precio.moneda !== 'USD' || !esNumeroONulo(precio.min) || !esNumeroONulo(precio.max)) p.push('precio debe ser {min, max, moneda: USD}');
  if (x.envio !== undefined) problemasEnvio(x.envio).forEach((m) => p.push(`envio: ${m}`));
  const r = x.resenas as Record<string, unknown> | undefined;
  if (r && (!(r.media === null || r.media === undefined || (typeof r.media === 'number' && r.media >= 0 && r.media <= 5)) || !(r.total === null || r.total === undefined || esPositivoONulo(r.total)))) p.push('resenas fuera de rango');
  if (!esFecha(x.actualizado)) p.push('falta la fecha de actualizado');
  return p;
}

/* ───────────────────────────── Ayudas comunes ───────────────────────────── */

/** Existencias totales de una variante; null si ningún lugar da dato (sin dato ≠ 0). */
export function existenciasVariante(v: Pick<VarianteFicha, 'stock'>): number | null {
  const con = (v.stock ?? []).filter((s) => typeof s.total === 'number' && Number.isFinite(s.total));
  return con.length ? con.reduce((a, s) => a + (s.total as number), 0) : null;
}

/** Envío más barato a un país desde cualquier almacén (gratis cuenta como 0). null si no está cotizado. */
export function envioMasBarato(e: EnvioFicha | undefined, pais: string): { origen: string; precio: number; diasMin: number | null; diasMax: number | null } | null {
  let mejor: { origen: string; precio: number; diasMin: number | null; diasMax: number | null } | null = null;
  for (const [origen, destinos] of Object.entries(e?.porOrigen ?? {})) {
    for (const op of destinos?.[pais]?.opciones ?? []) {
      const precio = op.gratis ? 0 : op.precio;
      if (typeof precio !== 'number') continue;
      if (!mejor || precio < mejor.precio) mejor = { origen, precio, diasMin: op.diasMin, diasMax: op.diasMax };
    }
  }
  return mejor;
}
