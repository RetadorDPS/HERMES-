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
 *  · Idempotente: la misma clave devuelve la misma reserva (reintentos sin doble gasto).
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

export type RespuestaReserva =
  | { ok: true; reserva: string; bolsa: Bolsa; repetida: boolean }
  | { ok: false; motivo: 'sin_cupo' | 'inquilino' | 'datos' | 'cuenta'; reintentarEnMs: number | null; mensaje: string };

export interface EstadoCuenta {
  dia: string;
  totalDia: number;
  /** Lo gastado de verdad: el mayor entre lo confirmado aquí y lo que informa el proveedor (otros consumidores de la misma cuenta). */
  gastadoReal: number;
  reservado: number;
  porBolsa: Record<Bolsa, { tope: number; confirmado: number; reservado: number }>;
}

/** Lo que Retador implementará como servicio (y `AutoridadMemoria` en pruebas). */
export interface AutoridadCuota {
  reservar(p: PeticionReserva): Promise<RespuestaReserva>;
  confirmar(reserva: string, puntosReales: number): Promise<{ ok: boolean }>;
  cancelar(reserva: string): Promise<{ ok: boolean }>;
  /** El proveedor informa lo usado hoy por la cuenta (CJ `pointsInfo.usedToday`). */
  reconciliar(cuenta: string, usadosHoySegunProveedor: number): Promise<{ ok: boolean; ajuste: number }>;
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
  estado: 'reservada' | 'confirmada' | 'cancelada';
  confirmados: number;
  dia: string;
}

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
    for (const r of this.reservas.values()) if (r.estado === 'reservada' && r.caduca <= ahora) r.estado = 'cancelada';
  }

  private usoDe(cuenta: string, dia: string) {
    const porBolsa = new Map<Bolsa, { confirmado: number; reservado: number }>();
    const porInquilino = new Map<string, number>();
    let confirmado = 0;
    let reservado = 0;
    for (const r of this.reservas.values()) {
      if (r.cuenta !== cuenta || r.dia !== dia || r.estado === 'cancelada') continue;
      const b = porBolsa.get(r.bolsa) ?? { confirmado: 0, reservado: 0 };
      const gasto = r.estado === 'confirmada' ? r.confirmados : r.puntos;
      if (r.estado === 'confirmada') { b.confirmado += r.confirmados; confirmado += r.confirmados; } else { b.reservado += r.puntos; reservado += r.puntos; }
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
      if (r.estado !== 'cancelada') return { ok: true, reserva: r.id, bolsa: r.bolsa, repetida: true };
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
      this.reservas.set(id, { id, clave: p.clave, cuenta: p.cuenta, bolsa, inquilino: p.inquilino, puntos: p.puntos, caduca: ahora + (p.caducaEnMs ?? 120_000), estado: 'reservada', confirmados: 0, dia });
      this.porClave.set(`${p.cuenta}|${p.clave}`, id);
      return { ok: true, reserva: id, bolsa, repetida: false };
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

  async confirmar(reserva: string, puntosReales: number) {
    const r = this.reservas.get(reserva);
    if (!r || r.estado === 'cancelada') return { ok: false };
    if (r.estado === 'confirmada') return { ok: true }; // idempotente
    r.estado = 'confirmada';
    r.confirmados = Math.max(0, Math.round(puntosReales));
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
    return { dia, totalDia: cfg.totalDia, gastadoReal: Math.max(uso.confirmado, inf && inf.dia === dia ? inf.usados : 0), reservado: uso.reservado, porBolsa };
  }
}

/**
 * ADAPTADOR de DropshipPilot: envuelve UNA llamada al proveedor con reserva → llamada → confirmación (o cancelación si no se llamó).
 *  · Si la autoridad dice que no hay cupo, NO se llama al proveedor y se devuelve el motivo (la pantalla ofrece la memoria o espera).
 *  · Si la autoridad no responde: con `activa` (tras la activación coordinada) NO se llama (no hay doble presupuesto); sin activar, se
 *    sigue como hoy con el freno local de siempre (`sinAutoridad`).
 *  · Los puntos reales salen de la respuesta del proveedor cuando los informa; si no, los reservados.
 */
export async function conCuota<T>(
  autoridad: AutoridadCuota | null,
  opciones: { activa: boolean; peticion: PeticionReserva; sinAutoridad?: () => Promise<boolean> },
  llamar: () => Promise<{ resultado: T; puntosReales?: number | null; usadosHoyCuenta?: number | null }>,
): Promise<{ ok: true; resultado: T } | { ok: false; motivo: string; mensaje: string; reintentarEnMs: number | null }> {
  let reserva: string | null = null;
  if (autoridad) {
    let r: RespuestaReserva | null = null;
    try {
      r = await autoridad.reservar(opciones.peticion);
    } catch {
      r = null;
    }
    if (r === null) {
      if (opciones.activa) return { ok: false, motivo: 'autoridad', mensaje: 'No se puede comprobar la capacidad del proveedor ahora. No se ha gastado nada; inténtalo en un momento.', reintentarEnMs: 60_000 };
    } else if (!r.ok) {
      return { ok: false, motivo: r.motivo, mensaje: r.mensaje, reintentarEnMs: r.reintentarEnMs };
    } else {
      reserva = r.reserva;
    }
  }
  if (!reserva && opciones.sinAutoridad && !(await opciones.sinAutoridad())) {
    return { ok: false, motivo: 'freno_local', mensaje: 'Se ha llegado al freno de hoy para este proveedor. No se ha gastado nada.', reintentarEnMs: null };
  }
  try {
    const salida = await llamar();
    if (reserva && autoridad) {
      await autoridad.confirmar(reserva, salida.puntosReales ?? opciones.peticion.puntos).catch(() => undefined);
      if (typeof salida.usadosHoyCuenta === 'number') await autoridad.reconciliar(opciones.peticion.cuenta, salida.usadosHoyCuenta).catch(() => undefined);
    }
    return { ok: true, resultado: salida.resultado };
  } catch (e) {
    // La llamada pudo llegar al proveedor antes de fallar: se confirma lo reservado (es más prudente contar de más que de menos)
    if (reserva && autoridad) await autoridad.confirmar(reserva, opciones.peticion.puntos).catch(() => undefined);
    throw e;
  }
}
