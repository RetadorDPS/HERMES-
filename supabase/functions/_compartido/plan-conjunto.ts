/**
 * Plan conjunto con Retador: qué plan de DropshipPilot corresponde al plan que informa Retador. Sin dependencias (Node y Deno).
 *
 *  · Contrato 1.6 (HOY, `legado`): Gratis → TRIAL, Pro → STARTER, Premium → PRO.
 *  · Oferta 2027 (PROPUESTA, solo si Retador la anuncia en `dropship-config` con `vendedor.oferta_version = "2027-01"`): el MISMO
 *    nombre en las dos apps (Gratis → Gratis, Starter → Starter, Pro → Pro, Premium → Premium) y versión de límites '2027-01'.
 *    Gratis se guarda como TRIAL (la base lo lee como GRATIS en la versión 2027: así no depende del valor nuevo del tipo).
 *  · Un plan que Retador no nombre de forma conocida no cambia nada (nunca se adivina).
 *  · A medida (ENTERPRISE) es un contrato propio: el plan conjunto nunca lo baja ni lo convierte.
 */
export type VersionOferta = 'legado' | '2027-01';
export interface PlanConjunto {
  plan: 'TRIAL' | 'STARTER' | 'PRO' | 'PREMIUM';
  version: VersionOferta;
}

const LEGADO: Record<string, PlanConjunto['plan']> = { gratis: 'TRIAL', pro: 'STARTER', premium: 'PRO' };
const OFERTA_2027: Record<string, PlanConjunto['plan']> = { gratis: 'TRIAL', starter: 'STARTER', pro: 'PRO', premium: 'PREMIUM' };

export function planDesdeRetador(vendedor: { plan?: unknown; plan_conjunto?: unknown; oferta_version?: unknown } | null | undefined): PlanConjunto | null {
  if (!vendedor || vendedor.plan_conjunto !== true) return null;
  const nombre = String(vendedor.plan ?? '').trim().toLowerCase();
  if (vendedor.oferta_version === '2027-01') {
    const plan = OFERTA_2027[nombre];
    return plan ? { plan, version: '2027-01' } : null;
  }
  const plan = LEGADO[nombre];
  return plan ? { plan, version: 'legado' } : null;
}

/** ¿Se puede aplicar el plan de Retador a esta cuenta? Solo si lo que tiene venía de Retador o es el plan gratuito; nunca un A medida. */
export function sePuedeAplicar(actual: { plan?: string | null; planOrigen?: string | null }): boolean {
  if (actual.plan === 'ENTERPRISE') return false;
  return actual.planOrigen === 'RETADOR' || actual.plan === 'TRIAL' || actual.plan === 'GRATIS';
}
