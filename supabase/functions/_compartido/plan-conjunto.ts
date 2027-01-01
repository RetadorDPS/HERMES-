/**
 * Plan conjunto con Retador: qué plan de DropshipPilot corresponde al plan que informa Retador. Sin dependencias (Node y Deno).
 *
 *  · Contrato 1.6 (HOY, `legado`): Gratis → TRIAL, Pro → STARTER, Premium → PRO.
 *  · Oferta 2027 (PROPUESTA, solo si Retador la anuncia en `dropship-config` con `vendedor.oferta_version = "2027-01"`): el MISMO
 *    nombre en las dos apps (Gratis → Gratis, Starter → Starter, Pro → Pro, Premium → Premium) y versión de límites '2027-01'.
 *    Gratis se guarda como TRIAL (la base lo lee como GRATIS en la versión 2027: así no depende del valor nuevo del tipo).
 *  · Un plan que Retador no nombre de forma conocida no cambia nada (nunca se adivina). Ver `decidirPlanConjunto`.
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

export type DecisionPlan =
  | { accion: 'aplicar'; plan: PlanConjunto['plan']; version: VersionOferta }
  | { accion: 'volver_a_gratis' }
  | { accion: 'nada'; motivo: 'sin_cambios' | 'plan_propio' | 'nombre_desconocido' | 'version_desconocida' | 'version_anterior' | 'oferta_apagada' };

/**
 * Qué hacer con la cuenta cuando Retador manda su configuración. Casos compartidos con Retador: `docs/contratos/plan-conjunto-2027.json`.
 *  · Solo se vuelve al plan gratuito cuando Retador dice que YA NO hay plan conjunto (o se desvincula la tienda).
 *  · Con plan conjunto pero un nombre o una versión que no se conocen, NO se toca nada: un anuncio adelantado o mal escrito no puede
 *    dejar a un cliente de pago en el plan gratuito. (Hasta el 01/01/2027 sí lo hacía.)
 *  · La oferta 2027 necesita DOS llaves: que Retador la anuncie y que DropshipPilot la tenga abierta para esa cuenta (`ofertaAbierta`,
 *    tabla `PlanOfertaActivacion`, apagada). Un anuncio solo no cambia a nadie.
 *  · Una cuenta que ya está en la oferta 2027 no se vuelve a leer con el mapa antiguo («pro» daría STARTER): se queda como está.
 */
export function decidirPlanConjunto(
  actual: { plan?: string | null; planOrigen?: string | null; planVersion?: string | null },
  vendedor: { plan?: unknown; plan_conjunto?: unknown; oferta_version?: unknown } | null | undefined,
  ofertaAbierta = false,
): DecisionPlan {
  if (!vendedor || vendedor.plan_conjunto !== true) return actual.planOrigen === 'RETADOR' ? { accion: 'volver_a_gratis' } : { accion: 'nada', motivo: 'sin_cambios' };
  const anunciada = vendedor.oferta_version;
  if (anunciada !== undefined && anunciada !== null && anunciada !== '2027-01' && anunciada !== 'legado') return { accion: 'nada', motivo: 'version_desconocida' };
  const nuevo = planDesdeRetador(vendedor);
  if (!nuevo) return { accion: 'nada', motivo: 'nombre_desconocido' };
  if (nuevo.version !== 'legado' && !ofertaAbierta) return { accion: 'nada', motivo: 'oferta_apagada' };
  if (!sePuedeAplicar(actual)) return { accion: 'nada', motivo: 'plan_propio' };
  const version = actual.planVersion ?? 'legado';
  if (version !== 'legado' && nuevo.version === 'legado') return { accion: 'nada', motivo: 'version_anterior' };
  if (actual.planOrigen === 'RETADOR' && actual.plan === nuevo.plan && version === nuevo.version) return { accion: 'nada', motivo: 'sin_cambios' };
  return { accion: 'aplicar', ...nuevo };
}
