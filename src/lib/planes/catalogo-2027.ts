/**
 * src/lib/planes/catalogo-2027.ts — Catálogo ÚNICO de la oferta 2027 (Retador, DropshipPilot y Ambas; Gratis, Starter, Pro, Premium).
 *
 * ESTADO: PROPUESTA. Es la recomendación comercial de `docs/REVISION_PRECIOS_Y_CAPACIDAD_2027.md`. No es un precio vigente ni se puede
 * contratar. Lo que rige hoy está en `VIGENTE_HOY`, y lo que aplica el servidor está en `PlanLimite` y `PlanCapacidad`.
 * La pantalla lo dice siempre («vista previa»).
 *
 * Reglas:
 *  · USD al mes; anual = 10 mensualidades (pago único por 12 meses de servicio).
 *  · Los conjuntos (Ambas) son UNA suscripción y UN cobro, y su origen es Retador. Ahorro = Retador + DropshipPilot − Ambas.
 *  · Capacidades de DropshipPilot: son el máximo que tendría cada cuenta si la capacidad global lo permite, nunca una garantía para
 *    todos a la vez. Cada PÁGINA nueva de resultados cuenta una vez; lo que sale de la memoria no gasta.
 *  · La seguridad (comprobar precio, existencias y envío al publicar y antes de cobrar) es igual en TODOS los planes, también en Gratis.
 *  · Este archivo no tiene dependencias: lo usan la pantalla, las pruebas y el servidor (se copia al empaquetar las funciones).
 */
export type Nivel = 'gratis' | 'starter' | 'pro' | 'premium';
export type Producto = 'dropshippilot' | 'retador' | 'ambas';
export type Ciclo = 'mensual' | 'anual';

export const NIVELES: Nivel[] = ['gratis', 'starter', 'pro', 'premium'];
export const MESES_DE_ANUAL = 10;
export const VERSION_CATALOGO = '2027-01-propuesta-1';

export const NOMBRE_NIVEL: Record<Nivel, string> = { gratis: 'Gratis', starter: 'Starter', pro: 'Pro', premium: 'Premium' };
export const NOMBRE_PRODUCTO: Record<Producto, string> = { dropshippilot: 'DropshipPilot', retador: 'Retador', ambas: 'Retador + DropshipPilot' };

/** Precio mensual en USD (propuesta de lanzamiento, no vigente). */
export const PRECIO_MENSUAL: Record<Producto, Record<Nivel, number>> = {
  retador: { gratis: 0, starter: 4.99, pro: 9.99, premium: 19.99 },
  dropshippilot: { gratis: 0, starter: 7.99, pro: 14.99, premium: 29.99 },
  ambas: { gratis: 0, starter: 10.99, pro: 20.99, premium: 42.99 },
};

/** Capacidades de DropshipPilot al mes (objetivo de lanzamiento, condicionado a la capacidad real). */
export interface CapacidadDp {
  /** Páginas NUEVAS de resultados al mes (cada página cuenta una vez; la memoria no gasta). */
  paginasNuevasMes: number;
  /** Páginas como mucho por búsqueda. */
  paginasPorBusqueda: number;
  importacionesMes: number;
  fichasMes: number;
  /** Cotizaciones nuevas (país, grupo de variantes iguales o cantidad). */
  cotizacionesMes: number;
  /** Productos que se eligen de una vez (el proveedor siempre se llama de uno en uno). */
  tanda: number;
  /** Productos activos gestionados con DropshipPilot (incluye los vigilados). */
  activos: number;
  /** Productos con vigilancia automática de precio y existencias. 0 = solo comprobación al publicar y al comprar. */
  vigilados: number;
}

export const CAPACIDAD_DP: Record<Nivel, CapacidadDp> = {
  gratis: { paginasNuevasMes: 15, paginasPorBusqueda: 1, importacionesMes: 5, fichasMes: 3, cotizacionesMes: 10, tanda: 1, activos: 5, vigilados: 0 },
  starter: { paginasNuevasMes: 100, paginasPorBusqueda: 2, importacionesMes: 30, fichasMes: 20, cotizacionesMes: 60, tanda: 5, activos: 25, vigilados: 25 },
  pro: { paginasNuevasMes: 250, paginasPorBusqueda: 3, importacionesMes: 100, fichasMes: 60, cotizacionesMes: 180, tanda: 10, activos: 75, vigilados: 75 },
  premium: { paginasNuevasMes: 500, paginasPorBusqueda: 4, importacionesMes: 250, fichasMes: 150, cotizacionesMes: 500, tanda: 20, activos: 100, vigilados: 100 },
};

/** Lo que incluye Retador (lo fija y lo aplica Retador; aquí solo se enseña). */
export interface CapacidadRetador {
  publicaciones: number;
  /** Comisión de Retador por venta (%), sobre la base contractual vigente. */
  comisionPct: number;
}

export const CAPACIDAD_RETADOR: Record<Nivel, CapacidadRetador> = {
  gratis: { publicaciones: 20, comisionPct: 10 },
  starter: { publicaciones: 50, comisionPct: 9 },
  pro: { publicaciones: 150, comisionPct: 8 },
  premium: { publicaciones: 500, comisionPct: 5 },
};

/** Igual en todos los planes (nada de seguridad va detrás de un pago). */
export const INCLUIDO_EN_TODOS = {
  retador: ['Las 15 plantillas de tienda y tu tienda personalizable', 'Asistente guiado', 'Cobro seguro y protección del comprador'],
  dropshippilot: [
    'Catálogo común de CJ y AliExpress',
    'Coste real y envío exacto por variante y país',
    'Precio, existencias y envío comprobados al publicar y antes de cobrar',
    'Cuánto te queda de verdad en cada venta',
  ],
};

/** Lo que rige HOY (para enseñar la diferencia entre lo vigente y lo propuesto). */
export const VIGENTE_HOY = {
  dropshippilot: 'Prueba 0 · Starter 19 · Pro 49 USD/mes · A medida desde 149 (el cobro de estos planes no está activo)',
  ambas: 'Gratis 0 · Pro 34 · Premium 79 USD/mes (los cobra Retador)',
};

/** Plan del servidor → nivel 2027. ENTERPRISE (A medida) sigue aparte: nunca se convierte solo en Premium. */
export type PlanServidor = 'TRIAL' | 'STARTER' | 'PRO' | 'ENTERPRISE' | 'GRATIS' | 'PREMIUM';
export function nivelDePlanServidor(plan: string | null | undefined): Nivel | 'a_medida' | null {
  switch (plan) {
    case 'GRATIS':
    case 'TRIAL':
      return 'gratis';
    case 'STARTER':
      return 'starter';
    case 'PRO':
      return 'pro';
    case 'PREMIUM':
      return 'premium';
    case 'ENTERPRISE':
      return 'a_medida';
    default:
      return null;
  }
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface PrecioCiclo {
  /** Importe que se paga en el ciclo (USD). */
  importe: number;
  periodo: 'al mes' | 'al año';
  /** Equivalente al mes (en el anual). */
  equivalenteMes: number;
  /** Lo que se ahorra pagando al año frente a 12 meses sueltos. */
  ahorroAnual: number;
}

export function precio(producto: Producto, nivel: Nivel, ciclo: Ciclo): PrecioCiclo {
  const m = PRECIO_MENSUAL[producto][nivel];
  if (ciclo === 'mensual') return { importe: m, periodo: 'al mes', equivalenteMes: m, ahorroAnual: 0 };
  const anual = r2(m * MESES_DE_ANUAL);
  return { importe: anual, periodo: 'al año', equivalenteMes: r2(anual / 12), ahorroAnual: r2(m * 12 - anual) };
}

/** Ahorro del conjunto frente a contratar Retador y DropshipPilot por separado (en el mismo ciclo). */
export function ahorroConjunto(nivel: Nivel, ciclo: Ciclo): { importe: number; pct: number } {
  const suelto = precio('retador', nivel, ciclo).importe + precio('dropshippilot', nivel, ciclo).importe;
  const junto = precio('ambas', nivel, ciclo).importe;
  if (suelto <= 0) return { importe: 0, pct: 0 };
  return { importe: r2(suelto - junto), pct: r2(((suelto - junto) / suelto) * 100) };
}

const fmt = (n: number) => n.toLocaleString('es-ES');

/** Frases cortas de lo que da cada nivel (para las tarjetas), sin jerga. */
export function puntosClave(producto: Producto, nivel: Nivel): string[] {
  const dp = CAPACIDAD_DP[nivel];
  const rt = CAPACIDAD_RETADOR[nivel];
  const deDp = [
    `${fmt(dp.importacionesMes)} productos nuevos al mes`,
    `${fmt(dp.paginasNuevasMes)} páginas de búsqueda nuevas al mes`,
    dp.vigilados > 0 ? `Vigilancia automática de ${fmt(dp.vigilados)} productos` : 'Comprobación al publicar y al vender',
    `${fmt(dp.cotizacionesMes)} cotizaciones de envío exactas`,
  ];
  const deRt = [`${fmt(rt.publicaciones)} productos publicados`, `Comisión del ${rt.comisionPct} % por venta`];
  if (producto === 'retador') return [...deRt, 'Todas las plantillas de tienda'];
  if (producto === 'dropshippilot') return deDp;
  return [...deRt, ...deDp.slice(0, 3)];
}

/** Filas de la comparación completa (para la tabla plegable). */
export function filasComparacion(producto: Producto): { titulo: string; valores: Record<Nivel, string> }[] {
  const porNivel = (f: (n: Nivel) => string) => Object.fromEntries(NIVELES.map((n) => [n, f(n)])) as Record<Nivel, string>;
  const dp: { titulo: string; valores: Record<Nivel, string> }[] = [
    { titulo: 'Páginas de búsqueda nuevas al mes', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].paginasNuevasMes)) },
    { titulo: 'Páginas por búsqueda', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].paginasPorBusqueda)) },
    { titulo: 'Productos nuevos al mes', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].importacionesMes)) },
    { titulo: 'Fichas renovadas a petición', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].fichasMes)) },
    { titulo: 'Cotizaciones de envío nuevas', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].cotizacionesMes)) },
    { titulo: 'Productos de una vez', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].tanda)) },
    { titulo: 'Productos activos con DropshipPilot', valores: porNivel((n) => fmt(CAPACIDAD_DP[n].activos)) },
    { titulo: 'Vigilancia automática', valores: porNivel((n) => (CAPACIDAD_DP[n].vigilados ? `${fmt(CAPACIDAD_DP[n].vigilados)} productos` : 'Al publicar y al vender')) },
  ];
  const rt: { titulo: string; valores: Record<Nivel, string> }[] = [
    { titulo: 'Productos publicados en Retador', valores: porNivel((n) => fmt(CAPACIDAD_RETADOR[n].publicaciones)) },
    { titulo: 'Comisión por venta', valores: porNivel((n) => `${CAPACIDAD_RETADOR[n].comisionPct} %`) },
    { titulo: 'Plantillas de tienda', valores: porNivel(() => 'Las 15') },
  ];
  if (producto === 'retador') return rt;
  if (producto === 'dropshippilot') return dp;
  return [...rt, ...dp];
}
