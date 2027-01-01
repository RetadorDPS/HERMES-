/**
 * Autoridad de cuota COMPARTIDA por cuenta de proveedor (Retador + DropshipPilot gastan los mismos 50.000 puntos diarios de CJ).
 * Contrato en `docs/contrato-cuota-compartida.md`. Sin dependencias (Node y Deno).
 *
 * Este archivo tiene:
 *  · los TIPOS del contrato (lo que Retador implementará en su servidor como autoridad central);
 *  · `AutoridadMemoria`: una implementación completa EN MEMORIA que sirve de referencia y de simulador para las pruebas;
 *  · `conCuota`: el ADAPTADOR de DropshipPilot (reserva → llama al proveedor → confirma o cancela).
 *
 * Reglas (docs/REVISION_PRECIOS_Y_CAPACIDAD_2027.md, apartado 4):
 *  · Presupuesto diario por cuenta en bolsas: compradores/pedidos de Retador 15.000 · urgencias 5.000 · acciones de vendedores 10.000 ·
 *    vigilancia 10.000 · operación de Retador 5.000 · colchón 5.000. Se reinicia cada día UTC; no se acumula saldo.
 *  · Lo de compradores y pedidos NUNCA se presta a lo de baja prioridad. El colchón solo lo pueden usar compradores, pedidos y urgencias.
 *  · Se reserva ANTES de llamar al proveedor; se confirma con el gasto real; lo que no se usa se libera (y caduca solo si nadie confirma).
 *  · Si el proveedor dice que la cuenta ha gastado más de lo que sabemos (otra app, un panel), se reconcilia: lo que queda de verdad manda.
 *  · Idempotente: la misma clave es la MISMA operación. Si ya se hizo, se devuelve su resultado guardado sin volver a llamar al
 *    proveedor; si está en curso, se dice «en curso»; si quedó dudosa (caducó sin confirmar), se dice «por reconciliar». Una clave
 *    reutilizada para otra petición distinta se rechaza.
 *  · Una reserva que caduca sin confirmar NO se libera como si no se hubiese llamado: pasa a «incierta» y cuenta como gastada hasta
 *    que se reconcilie (`resolverIncierta`). Solo se libera lo que se sabe seguro que no salió (`cancelar`).
 *  · Esta autoridad EN MEMORIA es la referencia del contrato y el simulador de pruebas, NO un registro de producción: la de verdad
 *    vive en la base de Retador, con bloqueo por cuenta y transacciones.
 *  · Reparto justo: cada inquilino (vendedor) tiene un máximo por día dentro de su bolsa.
 */
export type Prioridad = 'comprador' | 'pedido' | 'urgencia' | 'vendedor' | 'vigilancia' | 'operacion_retador';
export type Bolsa = 'compradores_pedidos' | 'urgencias' | 'acciones_vendedor' | 'vigilancia' | 'operacion_retador' | 'colchon';

export const BOLSA_DE: Record<Prioridad, Bolsa> = {
  comprador: 'compradores_pedidos',
  pedido: 'compradores_pedidos',
  urgencia: 'urgencias',
  vendedor: 'acciones_vendedor',
  vigilancia: 'vigilancia',
  operacion_retador: 'operacion_retador',
};
/** Quién puede tirar del colchón cuando su bolsa se acaba. */
export const PUEDE_USAR_COLCHON: Record<Prioridad, boolean> = { comprador: true, pedido: true, urgencia: true, vendedor: false, vigilancia: false, operacion_retador: false };

export interface PresupuestoCuenta {
  /** Identificador OPACO de la cuenta del proveedor (p. ej. huella del openId de CJ). Nunca la clave. */
  cuenta: string;
  proveedor: 'CJ_DROPSHIPPING' | 'ALIEXPRESS';
  totalDia: number;
  bolsas: Record<Bolsa, number>;
  /** Máximo de puntos al día por inquilino (vendedor) en cada bolsa de baja prioridad. */
  maxPorInquilino: Partial<Record<Bolsa, number>>;
}

/** Propuesta inicial para CJ (no es configuración vigente). */
export const PRESUPUESTO_CJ_PROPUESTO: Omit<PresupuestoCuenta, 'cuenta'> = {
  proveedor: 'CJ_DROPSHIPPING',
  totalDia: 50_000,
  bolsas: { compradores_pedidos: 15_000, urgencias: 5_000, acciones_vendedor: 10_000, vigilancia: 10_000, operacion_retador: 5_000, colchon: 5_000 },
  maxPorInquilino: { acciones_vendedor: 1_000, vigilancia: 1_500 },
};

export interface PeticionReserva {
  /** Clave de idempotencia (la misma en los reintentos). */
  clave: string;
  cuenta: string;
  app: 'retador' | 'dropshippilot';
  prioridad: Prioridad;
  /** Inquilino opaco (vendedor) para el reparto justo; null en operaciones de la plataforma. */
  inquilino: string | null;
  /** Dirección o método del proveedor (sin parámetros) y puntos que se van a gastar como mucho. */
  endpoint: string;
  puntos: number;
  /** Cuánto dura la reserva si nadie la confirma (por defecto 2 min). */
  caducaEnMs?: number;
}

/** Estado de la operación de una clave: nueva (se puede llamar), en curso, ya hecha o dudosa (hay que reconciliar antes). */
export type EstadoOperacion = 'nueva' | 'en_curso' | 'confirmada' | 'incierta';

export type RespuestaReserva =
  | { ok: true; reserva: string; bolsa: Bolsa; repetida: boolean; estado: EstadoOperacion; resultado?: unknown }
  | { ok: false; motivo: 'sin_cupo' | 'inquilino' | 'datos' | 'cuenta' | 'clave_reutilizada'; reintentarEnMs: number | null; mensaje: string };

export interface EstadoCuenta {
  dia: string;
  totalDia: number;
  /** Lo gastado de verdad: el mayor entre lo confirmado aquí y lo que informa el proveedor (otros consumidores de la misma cuenta). */
  gastadoReal: number;
  reservado: number;
  /** Reservas que caducaron sin confirmar: cuentan como gastadas hasta que se reconcilien. */
  inciertas: number;
  porBolsa: Record<Bolsa, { tope: number; confirmado: number; reservado: number }>;
}

/** Lo que Retador implementará como servicio (y `AutoridadMemoria` en pruebas). */
export interface AutoridadCuota {
  reservar(p: PeticionReserva): Promise<RespuestaReserva>;
  /** Confirma el gasto real y guarda el resultado (para devolverlo si se repite la misma clave). */
  confirmar(reserva: string, puntosReales: number, resultado?: unknown): Promise<{ ok: boolean }>;
  cancelar(reserva: string): Promise<{ ok: boolean }>;
  /** El proveedor informa lo usado hoy por la cuenta (CJ `pointsInfo.usedToday`). */
  reconciliar(cuenta: string, usadosHoySegunProveedor: number): Promise<{ ok: boolean; ajuste: number }>;
  /** Una reserva incierta se resuelve con lo que se sabe: si la llamada salió (y cuánto gastó) o si no salió. */
  resolverIncierta(reserva: string, seLlamo: boolean, puntosReales: number): Promise<{ ok: boolean }>;
  estado(cuenta: string): Promise<EstadoCuenta | null>;
}

interface Reserva {
  id: string;
  clave: string;
  cuenta: string;
  bolsa: Bolsa;
  inquilino: string | null;
  puntos: number;
  caduca: number;
  estado: 'reservada' | 'confirmada' | 'cancelada' | 'incierta';
  confirmados: number;
  dia: string;
  /** Huella de la petición: una misma clave solo vale para la MISMA petición. */
  huella: string;
  resultado?: unknown;
}
const huellaDe = (p: PeticionReserva) => [p.app, p.prioridad, p.inquilino ?? '', p.endpoint, p.puntos].join('|');

const diaUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Implementación de referencia en memoria. Todas las operaciones son síncronas por dentro (sin `await` entre leer y escribir), así que
 * dos reservas a la vez nunca ven el mismo saldo: es el mismo efecto que una transacción con bloqueo en la base real.
 */
export class AutoridadMemoria implements AutoridadCuota {
  private cuentas = new Map<string, PresupuestoCuenta>();
  private reservas = new Map<string, Reserva>();
  private porClave = new Map<string, string>();
  /** Lo que el proveedor dijo que la cuenta gastó hoy (incluye a los demás consumidores). */
  private informado = new Map<string, { dia: string; usados: number }>();
  private siguiente = 1;
  constructor(presupuestos: PresupuestoCuenta[], private reloj: () => number = () => Date.now()) {
    for (const p of presupuestos) this.cuentas.set(p.cuenta, p);
  }

  private liberarCaducadas(ahora: number) {
    // Caducada sin confirmar ≠ no llamada: puede haber salido hacia el proveedor. Cuenta como gastada hasta reconciliarla
    for (const r of this.reservas.values()) if (r.estado === 'reservada' && r.caduca <= ahora) r.estado = 'incierta';
  }

  private usoDe(cuenta: string, dia: string) {
    const porBolsa = new Map<Bolsa, { confirmado: number; reservado: number }>();
    const porInquilino = new Map<string, number>();
    let confirmado = 0;
    let reservado = 0;
    for (const r of this.reservas.values()) {
      if (r.cuenta !== cuenta || r.dia !== dia || r.estado === 'cancelada') continue;
      const b = porBolsa.get(r.bolsa) ?? { confirmado: 0, reservado: 0 };
      // Confirmada = lo real; incierta = lo reservado como gastado (prudente); reservada = apartada
      const gasto = r.estado === 'confirmada' ? r.confirmados : r.puntos;
      if (r.estado === 'reservada') { b.reservado += r.puntos; reservado += r.puntos; } else { b.confirmado += gasto; confirmado += gasto; }
      porBolsa.set(r.bolsa, b);
      if (r.inquilino) porInquilino.set(`${r.bolsa}|${r.inquilino}`, (porInquilino.get(`${r.bolsa}|${r.inquilino}`) ?? 0) + gasto);
    }
    return { porBolsa, porInquilino, confirmado, reservado };
  }

  async reservar(p: PeticionReserva): Promise<RespuestaReserva> {
    const ahora = this.reloj();
    this.liberarCaducadas(ahora);
    const previa = this.porClave.get(`${p.cuenta}|${p.clave}`);
    if (previa) {
      const r = this.reservas.get(previa)!;
      if (r.huella !== huellaDe(p)) return { ok: false, motivo: 'clave_reutilizada', reintentarEnMs: null, mensaje: 'Esa clave ya se usó para otra operación' };
      // Cancelada = se sabe que no salió: se puede volver a intentar con la misma clave. Lo demás NO autoriza otra llamada
      if (r.estado !== 'cancelada') {
        const estado: EstadoOperacion = r.estado === 'reservada' ? 'en_curso' : r.estado;
        return { ok: true, reserva: r.id, bolsa: r.bolsa, repetida: true, estado, resultado: r.estado === 'confirmada' ? r.resultado : undefined };
      }
    }
    const cfg = this.cuentas.get(p.cuenta);
    if (!cfg) return { ok: false, motivo: 'cuenta', reintentarEnMs: null, mensaje: 'Cuenta de proveedor desconocida' };
    if (!Number.isFinite(p.puntos) || p.puntos < 0 || !BOLSA_DE[p.prioridad]) return { ok: false, motivo: 'datos', reintentarEnMs: null, mensaje: 'Petición no válida' };
    const dia = diaUtc(ahora);
    const uso = this.usoDe(p.cuenta, dia);
    const inf = this.informado.get(p.cuenta);
    const gastadoReal = Math.max(uso.confirmado, inf && inf.dia === dia ? inf.usados : 0);
    const libreGlobal = cfg.totalDia - gastadoReal - uso.reservado;
    const manana = Date.UTC(new Date(ahora).getUTCFullYear(), new Date(ahora).getUTCMonth(), new Date(ahora).getUTCDate() + 1) - ahora;

    const propia = BOLSA_DE[p.prioridad];
    const candidatas: Bolsa[] = PUEDE_USAR_COLCHON[p.prioridad] ? [propia, 'colchon'] : [propia];
    for (const bolsa of candidatas) {
      const b = uso.porBolsa.get(bolsa) ?? { confirmado: 0, reservado: 0 };
      const libreBolsa = cfg.bolsas[bolsa] - b.confirmado - b.reservado;
      if (p.puntos > libreBolsa) continue;
      // El gasto ajeno (otras apps o paneles) se come primero lo de baja prioridad: la parte de compradores y pedidos siempre queda
      const reservaAlta = PUEDE_USAR_COLCHON[p.prioridad] ? 0 : this.reservaIntocable(cfg, uso);
      if (p.puntos > libreGlobal - reservaAlta) continue;
      const tope = p.inquilino ? cfg.maxPorInquilino[bolsa] : undefined;
      if (tope !== undefined && (uso.porInquilino.get(`${bolsa}|${p.inquilino}`) ?? 0) + p.puntos > tope) {
        return { ok: false, motivo: 'inquilino', reintentarEnMs: manana, mensaje: 'Has llegado a tu parte de hoy de esta cuenta del proveedor. Mañana se renueva.' };
      }
      const id = `r${this.siguiente++}`;
      this.reservas.set(id, { id, clave: p.clave, cuenta: p.cuenta, bolsa, inquilino: p.inquilino, puntos: p.puntos, caduca: ahora + (p.caducaEnMs ?? 120_000), estado: 'reservada', confirmados: 0, dia, huella: huellaDe(p) });
      this.porClave.set(`${p.cuenta}|${p.clave}`, id);
      return { ok: true, reserva: id, bolsa, repetida: false, estado: 'nueva' };
    }
    return { ok: false, motivo: 'sin_cupo', reintentarEnMs: manana, mensaje: 'La cuenta del proveedor no tiene más capacidad hoy para esta tarea. Se reintenta mañana.' };
  }

  /** Lo que queda sin usar de las bolsas que pueden ser de compradores, pedidos y urgencias (no se presta a lo de baja prioridad). */
  private reservaIntocable(cfg: PresupuestoCuenta, uso: ReturnType<AutoridadMemoria['usoDe']>) {
    let n = 0;
    for (const bolsa of ['compradores_pedidos', 'urgencias', 'colchon'] as Bolsa[]) {
      const b = uso.porBolsa.get(bolsa) ?? { confirmado: 0, reservado: 0 };
      n += Math.max(0, cfg.bolsas[bolsa] - b.confirmado - b.reservado);
    }
    return n;
  }

  async confirmar(reserva: string, puntosReales: number, resultado?: unknown) {
    const r = this.reservas.get(reserva);
    if (!r || r.estado === 'cancelada') return { ok: false };
    if (r.estado === 'confirmada') return { ok: true }; // idempotente
    // Una confirmación tardía de una incierta también vale: ya se sabe lo que pasó
    r.estado = 'confirmada';
    r.confirmados = Math.max(0, Math.round(puntosReales));
    r.resultado = resultado;
    return { ok: true };
  }

  async resolverIncierta(reserva: string, seLlamo: boolean, puntosReales: number) {
    const r = this.reservas.get(reserva);
    if (!r || r.estado !== 'incierta') return { ok: false };
    if (seLlamo) { r.estado = 'confirmada'; r.confirmados = Math.max(0, Math.round(puntosReales)); }
    else r.estado = 'cancelada';
    return { ok: true };
  }

  async cancelar(reserva: string) {
    const r = this.reservas.get(reserva);
    if (!r) return { ok: false };
    if (r.estado === 'reservada') r.estado = 'cancelada';
    return { ok: true };
  }

  async reconciliar(cuenta: string, usadosHoySegunProveedor: number) {
    const dia = diaUtc(this.reloj());
    if (!this.cuentas.has(cuenta) || !Number.isFinite(usadosHoySegunProveedor)) return { ok: false, ajuste: 0 };
    const previo = this.informado.get(cuenta);
    const usados = previo && previo.dia === dia ? Math.max(previo.usados, usadosHoySegunProveedor) : usadosHoySegunProveedor;
    this.informado.set(cuenta, { dia, usados });
    const propio = this.usoDe(cuenta, dia).confirmado;
    return { ok: true, ajuste: Math.max(0, usados - propio) };
  }

  async estado(cuenta: string): Promise<EstadoCuenta | null> {
    const cfg = this.cuentas.get(cuenta);
    if (!cfg) return null;
    const ahora = this.reloj();
    this.liberarCaducadas(ahora);
    const dia = diaUtc(ahora);
    const uso = this.usoDe(cuenta, dia);
    const inf = this.informado.get(cuenta);
    const porBolsa = Object.fromEntries(
      (Object.keys(cfg.bolsas) as Bolsa[]).map((b) => [b, { tope: cfg.bolsas[b], confirmado: uso.porBolsa.get(b)?.confirmado ?? 0, reservado: uso.porBolsa.get(b)?.reservado ?? 0 }]),
    ) as EstadoCuenta['porBolsa'];
    const inciertas = [...this.reservas.values()].filter((r) => r.cuenta === cuenta && r.dia === dia && r.estado === 'incierta').length;
    return { dia, totalDia: cfg.totalDia, gastadoReal: Math.max(uso.confirmado, inf && inf.dia === dia ? inf.usados : 0), reservado: uso.reservado, inciertas, porBolsa };
  }
}

/**
 * ADAPTADOR de DropshipPilot: UNA operación = como mucho UNA llamada física al proveedor.
 *  · Activa (tras la activación coordinada): sin autoridad (null, caída o con error) NUNCA se llama al proveedor, ni con freno local.
 *  · No activa (hoy): si no hay autoridad se sigue como hoy, con el freno local (`sinAutoridad`).
 *  · Misma clave repetida: si ya se hizo, se devuelve el resultado guardado SIN llamar; si está en curso o dudosa, no se llama.
 *  · Sin cupo: no se llama y se dice cuándo se renueva.
 *  · Tras llamar se confirma lo real (con reintento). Si la confirmación no entra, la reserva caducará como «incierta» y contará como
 *    gastada: nunca se pierde un gasto. Si la llamada falla después de salir, se confirma lo reservado (contar de más, no de menos).
 */
export type SalidaConCuota<T> =
  | { ok: true; resultado: T; repetida?: boolean; confirmacionPendiente?: boolean }
  | { ok: false; motivo: string; mensaje: string; reintentarEnMs: number | null };

export async function conCuota<T>(
  autoridad: AutoridadCuota | null,
  opciones: { activa: boolean; peticion: PeticionReserva; sinAutoridad?: () => Promise<boolean> },
  llamar: () => Promise<{ resultado: T; puntosReales?: number | null; usadosHoyCuenta?: number | null }>,
): Promise<SalidaConCuota<T>> {
  const sinCapacidad = { ok: false as const, motivo: 'autoridad', mensaje: 'No se puede comprobar la capacidad del proveedor ahora. No se ha gastado nada; inténtalo en un momento.', reintentarEnMs: 60_000 };
  let reserva: string | null = null;
  if (autoridad) {
    let r: RespuestaReserva | null = null;
    try {
      r = await autoridad.reservar(opciones.peticion);
    } catch {
      r = null;
    }
    if (r === null) {
      if (opciones.activa) return sinCapacidad;
    } else if (!r.ok) {
      return { ok: false, motivo: r.motivo, mensaje: r.mensaje, reintentarEnMs: r.reintentarEnMs };
    } else if (r.repetida) {
      // La misma operación otra vez: nunca una segunda llamada física
      if (r.estado === 'confirmada' && r.resultado !== undefined) return { ok: true, resultado: r.resultado as T, repetida: true };
      if (r.estado === 'confirmada') return { ok: false, motivo: 'ya_hecha', mensaje: 'Esta operación ya se hizo.', reintentarEnMs: null };
      if (r.estado === 'en_curso') return { ok: false, motivo: 'en_curso', mensaje: 'Esta operación ya está en marcha. Espera un momento.', reintentarEnMs: 5_000 };
      return { ok: false, motivo: 'por_reconciliar', mensaje: 'Hay que comprobar si esta operación llegó al proveedor antes de repetirla.', reintentarEnMs: 60_000 };
    } else {
      reserva = r.reserva;
    }
  } else if (opciones.activa) {
    return sinCapacidad;
  }
  if (!reserva && opciones.sinAutoridad && !(await opciones.sinAutoridad())) {
    return { ok: false, motivo: 'freno_local', mensaje: 'Se ha llegado al freno de hoy para este proveedor. No se ha gastado nada.', reintentarEnMs: null };
  }
  let salida: Awaited<ReturnType<typeof llamar>>;
  try {
    salida = await llamar();
  } catch (e) {
    if (reserva && autoridad) await confirmarConReintento(autoridad, reserva, opciones.peticion.puntos, undefined);
    throw e;
  }
  let confirmacionPendiente = false;
  if (reserva && autoridad) {
    confirmacionPendiente = !(await confirmarConReintento(autoridad, reserva, salida.puntosReales ?? opciones.peticion.puntos, salida.resultado));
    if (typeof salida.usadosHoyCuenta === 'number') await autoridad.reconciliar(opciones.peticion.cuenta, salida.usadosHoyCuenta).catch(() => undefined);
  }
  return confirmacionPendiente ? { ok: true, resultado: salida.resultado, confirmacionPendiente } : { ok: true, resultado: salida.resultado };
}

async function confirmarConReintento(a: AutoridadCuota, reserva: string, puntos: number, resultado: unknown): Promise<boolean> {
  for (let intento = 0; intento < 2; intento++) {
    try {
      if ((await a.confirmar(reserva, puntos, resultado)).ok) return true;
    } catch {
      /* se reintenta una vez; si tampoco entra, caducará como «incierta» y contará como gastada */
    }
  }
  return false;
}
