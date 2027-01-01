/**
 * src/lib/planes/catalogo-2027.ts — Catálogo ÚNICO de la oferta 2027 (Retador, DropshipPilot y Ambas; Gratis, Starter, Pro, Premium).
 *
 * ESTADO: PROPUESTA aprobada por Daniel el 01/01/2027 para construirla (`docs/COORDINACION_TRES_CLAUDE_2027.md`). No es un precio
 * vigente ni se puede contratar. Lo que rige hoy está en `VIGENTE_HOY`, y lo que aplica el servidor está en `PlanLimite` y `PlanCapacidad`.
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
export const VERSION_CATALOGO = '2027-01-propuesta-2';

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
  /**
   * Comisión de Retador (%) en ventas de productos IMPORTADOS, sobre el margen sujeto a comisión del contrato. No es un % del precio de
   * venta. Objetivo 2027 (20/15/12/10): NO cambia las liquidaciones de hoy, que las calcula Retador con sus tarifas vigentes.
   */
  comisionPct: number;
}

export const CAPACIDAD_RETADOR: Record<Nivel, CapacidadRetador> = {
  gratis: { publicaciones: 20, comisionPct: 20 },
  starter: { publicaciones: 50, comisionPct: 15 },
  pro: { publicaciones: 150, comisionPct: 12 },
  premium: { publicaciones: 500, comisionPct: 10 },
};

/** Parte del margen de importados sujeto a comisión que conserva el vendedor (%). Solo con Retador: DropshipPilot solo no cobra comisión. */
export const conservaPct = (nivel: Nivel) => 100 - CAPACIDAD_RETADOR[nivel].comisionPct;

/** De un margen dado (USD), lo que conserva el vendedor en ese nivel. Ejemplo para explicar el porcentaje; no es una liquidación. */
export const conservaDe = (margenUsd: number, nivel: Nivel) => Math.round(margenUsd * conservaPct(nivel)) / 100;

/** Igual en todos los planes, también en Gratis (nada de seguridad va detrás de un pago). `hoy` = ya funciona; si no, llega con la oferta. */
export const INCLUIDO_EN_TODOS: Record<'retador' | 'dropshippilot', { texto: string; hoy: boolean }[]> = {
  dropshippilot: [
    { texto: 'Busca en CJ y AliExpress desde un solo sitio', hoy: true },
    { texto: 'Conoce el coste y el envío exactos de cada variante y país', hoy: true },
    { texto: 'Ve cuánto te queda en cada venta antes de publicar', hoy: true },
    { texto: 'Publica solo lo que tiene existencias reales', hoy: true },
  ],
  retador: [
    { texto: 'Precio, existencias y envío revisados otra vez antes de cobrar un importado', hoy: true },
    { texto: 'Las 15 plantillas y la personalización de tu tienda (hoy, solo en Pro y Premium)', hoy: false },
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

/** Qué resuelve cada nivel, según lo que se contrate. */
export const LEMA: Record<Producto, Record<Nivel, string>> = {
  ambas: {
    gratis: 'Empieza a vender sin cuota mensual.',
    starter: 'Más catálogo y menos trabajo repetitivo.',
    pro: 'Haz crecer tu negocio sin gestionarlo todo a mano.',
    premium: 'Gestiona más catálogo y conserva más de cada venta.',
  },
  retador: {
    gratis: 'Empieza a vender sin cuota mensual.',
    starter: 'Más productos a la venta y más margen para ti.',
    pro: 'Un escaparate amplio que te deja más por venta.',
    premium: 'El mayor catálogo y la comisión más baja.',
  },
  dropshippilot: {
    gratis: 'Encuentra tus primeros productos y calcula tus costes.',
    starter: 'Convierte tu catálogo en una operación organizada.',
    pro: 'Haz crecer tu catálogo sin revisarlo todo a mano.',
    premium: 'Trabaja con un catálogo de mayor volumen.',
  },
};

export interface GrupoBeneficios {
  tema: string;
  /** `cifra` va destacada delante del texto. */
  puntos: { cifra: string; texto: string }[];
}

/**
 * TODO lo que da cada nivel, agrupado por tema y con su cifra. La pantalla lo enseña entero: nada se esconde detrás de un botón.
 * Los grupos y el orden son iguales en los cuatro niveles para poder compararlos de un vistazo.
 */
export function beneficios(producto: Producto, nivel: Nivel): GrupoBeneficios[] {
  const dp = CAPACIDAD_DP[nivel];
  const rt = CAPACIDAD_RETADOR[nivel];
  const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
  const deRt: GrupoBeneficios[] = [{ tema: 'Vende en Retador', puntos: [{ cifra: fmt(rt.publicaciones), texto: 'productos publicados a la vez' }] }];
  const deDp: GrupoBeneficios[] = [
    {
      tema: 'Encuentra productos',
      puntos: [
        { cifra: fmt(dp.paginasNuevasMes), texto: 'páginas nuevas de resultados al mes' },
        { cifra: fmt(dp.paginasPorBusqueda), texto: `${plural(dp.paginasPorBusqueda, 'página', 'páginas')} como máximo en cada búsqueda` },
      ],
    },
    {
      tema: 'Llena tu catálogo',
      puntos: [
        { cifra: fmt(dp.importacionesMes), texto: 'productos nuevos al mes' },
        { cifra: fmt(dp.tanda), texto: `${plural(dp.tanda, 'producto', 'productos juntos')} en cada tanda` },
      ],
    },
    {
      tema: 'Decide con datos',
      puntos: [
        { cifra: fmt(dp.cotizacionesMes), texto: 'cotizaciones de envío nuevas al mes' },
        { cifra: fmt(dp.fichasMes), texto: 'fichas actualizadas cuando lo necesites, al mes' },
      ],
    },
    {
      tema: 'Mantén todo al día',
      puntos: [
        { cifra: fmt(dp.activos), texto: 'productos activos con DropshipPilot' },
        dp.vigilados > 0
          ? { cifra: fmt(dp.vigilados), texto: 'productos con vigilancia automática de precio y existencias' }
          : { cifra: '0', texto: 'productos con vigilancia automática: se comprueban al publicar' },
      ],
    },
  ];
  if (producto === 'retador') return deRt;
  if (producto === 'dropshippilot') return deDp;
  return [...deRt, ...deDp];
}
