/**
 * Catálogo precargado y reutilizable (adenda, apartado 3) — SOLO diseño y simulación. No activa ninguna precarga.
 *
 * Regla de oro: reutilizar una ficha entre vendedores o apps, precargarla o dársela a una IA solo se permite cuando la matriz de
 * licencias del proveedor lo marca PERMITIDO para ese uso. Hoy todo está PENDIENTE → bloqueado (docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md).
 * Lo sensible al tiempo (precio, existencias, envío) NUNCA se da por bueno desde la memoria al publicar o antes de cobrar.
 */
export type EstadoLicencia = 'PERMITIDO' | 'NO_PERMITIDO' | 'PENDIENTE';
export type UsoCatalogo = 'mostrar_al_vendedor' | 'reutilizar_entre_vendedores' | 'compartir_entre_apps' | 'precargar' | 'enviar_a_ia';

/** Estado verificado hoy (01/01/2027). Solo «mostrar al vendedor que lo pidió» es el uso actual y normal de la app. */
export const MATRIZ_HOY: Record<'CJ_DROPSHIPPING' | 'ALIEXPRESS', Record<UsoCatalogo, EstadoLicencia>> = {
  CJ_DROPSHIPPING: { mostrar_al_vendedor: 'PENDIENTE', reutilizar_entre_vendedores: 'PENDIENTE', compartir_entre_apps: 'PENDIENTE', precargar: 'PENDIENTE', enviar_a_ia: 'PENDIENTE' },
  ALIEXPRESS: { mostrar_al_vendedor: 'PENDIENTE', reutilizar_entre_vendedores: 'PENDIENTE', compartir_entre_apps: 'PENDIENTE', precargar: 'PENDIENTE', enviar_a_ia: 'PENDIENTE' },
};

/** Puerta única: ¿se puede hacer este uso? PENDIENTE = no (se informa el motivo). Lo que ya hace hoy la app no se corta aquí. */
export function usoPermitido(matriz: typeof MATRIZ_HOY, proveedor: keyof typeof MATRIZ_HOY, uso: UsoCatalogo) {
  const e = matriz[proveedor]?.[uso] ?? 'PENDIENTE';
  return { permitido: e === 'PERMITIDO', estado: e };
}

/** Caducidad propuesta por tipo de dato (ms). Precio/existencias/envío se vuelven a comprobar SIEMPRE al publicar y antes de cobrar. */
export const TTL_PROPUESTO = {
  descripcion: 14 * 86_400_000,
  especificaciones: 14 * 86_400_000,
  fotos_enlace: 14 * 86_400_000,
  precio_coste: 6 * 3_600_000,
  existencias: 1 * 3_600_000,
  envio: 7 * 86_400_000,
} as const;

/**
 * Simulación de precarga (no es medición): con `presupuestoPuntos` al día libres (propuesta: 500 = 5 % del bloque DP de 10.000) y
 * `puntosPorFicha` ilustrativos (60), cuántas fichas caben, y cuántos puntos se ahorrarían con un % de reutilización sobre una demanda.
 */
export function simularPrecarga(o: { presupuestoPuntos: number; puntosPorFicha: number; demandaFichasDia: number; reutilizacion: number; permitido: boolean }) {
  if (!o.permitido) return { fichasPrecargables: 0, puntosSinCache: 0, puntosConCache: 0, ahorroPuntos: 0, bloqueada: true };
  const fichasPrecargables = Math.floor(o.presupuestoPuntos / o.puntosPorFicha);
  const puntosSinCache = o.demandaFichasDia * o.puntosPorFicha;
  const puntosConCache = Math.round(o.demandaFichasDia * (1 - o.reutilizacion)) * o.puntosPorFicha;
  return { fichasPrecargables, puntosSinCache, puntosConCache, ahorroPuntos: puntosSinCache - puntosConCache, bloqueada: false };
}
