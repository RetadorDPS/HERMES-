/**
 * ¿Puede Retador cobrar el plan CONJUNTO a esta cuenta sin que pague dos veces? Solo lectura. Sin dependencias (Node y Deno).
 * Destino en DropshipPilot: `supabase/functions/_compartido/elegibilidad.ts`. Contrato: «elegibilidad-conjunto-2027-01».
 *
 *  · Un plan de pago NO es prueba de pago: `facturacion` solo habla de una suscripción real (Stripe o Lemon Squeezy) si existe.
 *  · `elegible` nunca contradice a `sePuedeAplicar` (plan-conjunto.ts): si DropshipPilot no fuera a aplicar el conjunto, aquí sale bloqueado.
 *  · Ante cualquier duda, `desconocido`, y Retador no cobra.
 */
export const CONTRATO = 'elegibilidad-conjunto-2027-01';
export type Decision = 'elegible' | 'plan_propio' | 'enterprise' | 'no_vinculada' | 'desconocido';
export interface Cuenta {
  /** Tiendas de Retador CONECTADAS con ese vendedor, sin las simuladas. */
  tiendas: { userId: string }[];
  usuario?: { plan?: string | null; planOrigen?: string | null; planVersion?: string | null } | null;
  suscripcion?: { status?: string | null; stripeSubscriptionId?: string | null; lemonSubscriptionId?: string | null; currentPeriodEnd?: string | null; cancelAtPeriodEnd?: boolean | null } | null;
}
export interface Elegibilidad {
  decision: Decision;
  motivo: string;
  origen: 'PROPIO' | 'RETADOR' | null;
  plan: string | null;
  version: string | null;
  facturacion: { verificable: boolean; estado: string | null; vigente_hasta: string | null; se_cancela: boolean | null };
}
const GRATIS = ['TRIAL', 'GRATIS'];
const DE_PAGO = ['STARTER', 'PRO', 'PREMIUM'];
const VIVAS = ['ACTIVE', 'TRIALING', 'PAST_DUE', 'UNPAID'];
/** La base guarda las fechas en UTC y sin zona. */
const fecha = (t?: string | null) => { const n = t ? Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(t) ? t : `${t.replace(' ', 'T')}Z`) : NaN; return Number.isFinite(n) ? n : null; };

export function decidirElegibilidad({ tiendas, usuario, suscripcion }: Cuenta, ahora = Date.now()): Elegibilidad {
  const nada = { verificable: false, estado: null, vigente_hasta: null, se_cancela: null };
  const r = (decision: Decision, motivo: string, facturacion: Elegibilidad['facturacion'] = nada): Elegibilidad => {
    const claro = decision !== 'no_vinculada' && motivo !== 'vinculo_ambiguo' && usuario;
    return { decision, motivo, origen: claro && (usuario.planOrigen === 'RETADOR' || usuario.planOrigen === 'PROPIO') ? usuario.planOrigen : null, plan: claro ? usuario.plan ?? null : null, version: claro ? usuario.planVersion ?? 'legado' : null, facturacion };
  };
  const cuentas = new Set(tiendas.map((t) => t.userId));
  if (cuentas.size === 0) return r('no_vinculada', 'sin_tienda_conectada');
  if (cuentas.size > 1 || tiendas.length > 1) return r('desconocido', 'vinculo_ambiguo');
  if (!usuario) return r('desconocido', 'cuenta_no_encontrada');
  const { plan, planOrigen } = usuario;
  if (plan === 'ENTERPRISE') return r('enterprise', 'plan_a_medida');

  // La fila de suscripción nace con cada cuenta, vacía: solo cuenta si tiene un identificador de la pasarela
  let facturacion = nada as Elegibilidad['facturacion'];
  if (suscripcion?.stripeSubscriptionId || suscripcion?.lemonSubscriptionId) {
    const estado = suscripcion.status ?? null, hasta = fecha(suscripcion.currentPeriodEnd);
    facturacion = { verificable: hasta !== null, estado, vigente_hasta: hasta === null ? null : new Date(hasta).toISOString(), se_cancela: suscripcion.cancelAtPeriodEnd ?? null };
    if (estado !== null && VIVAS.includes(estado)) return r('plan_propio', 'suscripcion_propia', facturacion);
    if (estado !== 'CANCELED') return r('desconocido', 'suscripcion_desconocida', facturacion);
    if (hasta === null) return r('desconocido', 'vigencia_no_verificable', facturacion);
    if (hasta > ahora) return r('plan_propio', 'periodo_propio_pagado', facturacion);
  }
  if (!plan || (!GRATIS.includes(plan) && !DE_PAGO.includes(plan))) return r('desconocido', 'plan_desconocido', facturacion);
  if (planOrigen === 'RETADOR') return r('elegible', 'ya_viene_de_retador', facturacion);
  if (planOrigen !== 'PROPIO') return r('desconocido', 'origen_desconocido', facturacion);
  if (GRATIS.includes(plan)) return r('elegible', 'sin_plan_propio', facturacion);
  return r('plan_propio', facturacion.verificable ? 'plan_propio_vencido' : 'plan_propio_sin_factura', facturacion);
}

const aHex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
/** Firma de la RESPUESTA. El prefijo impide que una firma de Retador se devuelva como si fuera una respuesta de DropshipPilot. */
export async function firmarRespuesta(secreto: string, cuerpo: string, ahora = Date.now()): Promise<string> {
  const t = Math.floor(ahora / 1000), llave = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `t=${t},v1=${aHex(await crypto.subtle.sign('HMAC', llave, new TextEncoder().encode(`elegibilidad.${t}.${cuerpo}`)))}`;
}

/** Contesta a la petición YA validada por la firma. `leer` consulta la base; si falla, la respuesta es «desconocido», nunca un permiso. */
export async function responderElegibilidad(peticion: any, secreto: string, leer: (vendedorId: string) => Promise<Cuenta>, ahora = Date.now()): Promise<Response> {
  const json = (cuerpo: unknown, estado: number, firma?: string, texto = JSON.stringify(cuerpo)) =>
    new Response(texto, { status: estado, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(firma ? { 'x-dropship-firma': firma } : {}) } });
  const p = peticion?.params, vendedor = peticion?.vendedor_id;
  if (p?.contrato !== CONTRATO || typeof p?.consulta !== 'string' || p.consulta.length > 100 || p.consulta !== peticion.id || typeof vendedor !== 'string' || !vendedor || vendedor.length > 100)
    return json({ jsonrpc: '2.0', id: null, error: { code: -32602, message: 'Petición no válida' } }, 400);
  let e: Elegibilidad;
  try { e = decidirElegibilidad(await leer(vendedor), ahora); }
  catch { e = { decision: 'desconocido', motivo: 'error_de_lectura', origen: null, plan: null, version: null, facturacion: { verificable: false, estado: null, vigente_hasta: null, se_cancela: null } }; }
  const texto = JSON.stringify({ jsonrpc: '2.0', id: peticion.id, result: { contrato: CONTRATO, consulta: p.consulta, vendedor_id: vendedor, ...e } });
  return json(null, 200, await firmarRespuesta(secreto, texto, ahora), texto);
}
