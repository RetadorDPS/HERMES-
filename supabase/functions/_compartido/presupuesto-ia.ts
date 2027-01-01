/**
 * Contrato de presupuesto de IA FUTURA (adenda ARQUITECTURA_CATALOGO_IA_Y_LICENCIAS_2027, apartado 4). Sin dependencias.
 *
 * NADA de esto llama a un modelo ni gasta: la IA propia está APAGADA (`IA_PROPIA_ACTIVA = false`) y solo se activa con permiso de Daniel
 * y cuando el presupuesto global, los términos, el modelo, el coste medido y el margen estén aceptados. Sirve para:
 *  · distinguir los TRES tipos de acción (guiada sin modelo, IA externa del usuario por MCP, IA propia);
 *  · reservar por suscriptor y mes (NO por app): Retador o conjunto 0 / 0,30 / 0,80 / 2,00 USD; DropshipPilot solo, 0 (sin inferencia
 *    propia subvencionada). Un plan conjunto tiene UNA bolsa, nunca dos;
 *  · calcular escenarios de reserva máxima (no son factura ni uso esperado).
 * Seguridad, validación de pedidos y compras NUNCA dependen de esta bolsa.
 */
export const IA_PROPIA_ACTIVA = false as const;

export type NivelPlan = 'gratis' | 'starter' | 'pro' | 'premium';
export type ProductoPlan = 'dropshippilot' | 'retador' | 'ambas';
export type TipoAccion = 'guiada' | 'ia_externa_mcp' | 'ia_propia';

/** Reserva máxima de inferencia por suscriptor y mes (USD). */
export const RESERVA_IA_USD: Record<ProductoPlan, Record<NivelPlan, number>> = {
  dropshippilot: { gratis: 0, starter: 0, pro: 0, premium: 0 },
  retador: { gratis: 0, starter: 0.3, pro: 0.8, premium: 2 },
  ambas: { gratis: 0, starter: 0.3, pro: 0.8, premium: 2 },
};

/** Quién paga cada tipo de acción. */
export const QUIEN_PAGA: Record<TipoAccion, string> = {
  guiada: 'Sin modelo. Gasta servidor y, si llama al proveedor, la cuota del proveedor (presupuesto aparte).',
  ia_externa_mcp: 'El plan de IA del propio usuario (Claude, ChatGPT…). Nuestra suscripción no lo paga ni lo garantiza.',
  ia_propia: 'La bolsa de IA del suscriptor (solo Retador o conjunto). Hoy APAGADA.',
};

/** Precios públicos de referencia (USD por millón de tokens) tomados de la adenda, 01/01/2027. Ejemplo, no contrato. */
export const PRECIOS_REFERENCIA = {
  economico: { entrada: 0.1, salida: 0.5 },
  medio: { entrada: 2, salida: 10 },
  alto: { entrada: 8, salida: 40 },
} as const;

export const costeLlamada = (tokensEntrada: number, tokensSalida: number, p: { entrada: number; salida: number }) =>
  (tokensEntrada * p.entrada + tokensSalida * p.salida) / 1_000_000;

/** Reserva máxima mensual de una población (escenario). `reparto` = proporción Starter/Pro/Premium entre los que pagan. */
export function reservaMensual(o: { activos: number; pctPagadores: number; reparto: [number, number, number]; producto: ProductoPlan; gratisPorUsuario?: number }) {
  const pagadores = Math.round(o.activos * o.pctPagadores);
  const [s, p, pr] = o.reparto;
  const total = s + p + pr;
  const nS = Math.round((pagadores * s) / total);
  const nP = Math.round((pagadores * p) / total);
  const nPr = pagadores - nS - nP;
  const r = RESERVA_IA_USD[o.producto];
  const pago = nS * r.starter + nP * r.pro + nPr * r.premium;
  const gratis = (o.activos - pagadores) * (o.gratisPorUsuario ?? 0);
  return { pagadores, starter: nS, pro: nP, premium: nPr, reservaPago: redondear(pago), reservaGratis: redondear(gratis), total: redondear(pago + gratis) };
}
const redondear = (x: number) => Math.round(x * 100) / 100;

/**
 * ¿Se puede gastar en IA propia? Reserva ANTES de llamar (igual que la cuota del proveedor). Hoy siempre «no» por el interruptor.
 * Con el interruptor encendido: solo si queda bolsa del mes para ese plan y producto, y el coste estimado es finito y positivo.
 */
export function puedeUsarIaPropia(o: { producto: ProductoPlan; nivel: NivelPlan; gastadoMesUsd: number; costeEstimadoUsd: number; activa?: boolean }):
  { permitido: true } | { permitido: false; motivo: 'apagada' | 'sin_bolsa' | 'agotada' | 'datos'; alternativa: string } {
  const alternativa = 'Se ofrece la versión guiada (sin IA) o tu propio asistente por MCP.';
  if (!(o.activa ?? IA_PROPIA_ACTIVA)) return { permitido: false, motivo: 'apagada', alternativa };
  if (!Number.isFinite(o.costeEstimadoUsd) || o.costeEstimadoUsd <= 0) return { permitido: false, motivo: 'datos', alternativa };
  const bolsa = RESERVA_IA_USD[o.producto][o.nivel];
  if (bolsa <= 0) return { permitido: false, motivo: 'sin_bolsa', alternativa };
  if (o.gastadoMesUsd + o.costeEstimadoUsd > bolsa) return { permitido: false, motivo: 'agotada', alternativa };
  return { permitido: true };
}

/** Métricas que se anotarán por acción (telemetría), SIN guardar el texto de la conversación ni datos del proveedor. */
export interface MetricaAccion {
  tipo: TipoAccion;
  herramienta: string;
  ok: boolean;
  latenciaMs: number;
  llamadasProveedor: number;
  puntosProveedor: number | null;
  tokensEntrada: number | null;
  tokensSalida: number | null;
  costeUsd: number | null;
}
