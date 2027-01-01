/**
 * Consumo y capacidad (D4 de la misión de cierre). Lógica pura, sin red: la usan la pantalla del vendedor («Tu consumo») y el panel
 * del administrador, y también `acciones-usuario` (acción `consumo_admin`). Nunca lleva costes del proveedor, correos ni claves.
 */

/* ═════════ Vendedor: lo que lleva gastado de su plan ═════════ */
export interface LimiteUso {
  ventana: 'MES' | 'TOTAL';
  limiteVentana: number;
  usadoVentana: number;
  limiteDia: number;
  usadoDia: number;
}
export interface FilaConsumo {
  tipo: string;
  nombre: string;
  ayuda: string;
  usado: number;
  limite: number;
  usadoHoy: number;
  limiteHoy: number;
  periodo: 'este mes' | 'en total';
  pct: number;
  estado: 'bien' | 'casi' | 'agotado';
}

const NOMBRES: Record<string, { nombre: string; ayuda: string; orden: number }> = {
  PAGINA: { nombre: 'Páginas de resultados', ayuda: 'Cada página nueva de una búsqueda. Repetir una búsqueda en 24 h no gasta.', orden: 0 },
  BUSQUEDA: { nombre: 'Búsquedas', ayuda: 'Cada búsqueda nueva en un proveedor. Repetirla en 24 h no gasta.', orden: 1 },
  IMPORTACION: { nombre: 'Productos añadidos', ayuda: 'Productos que traes a tu catálogo desde un proveedor.', orden: 2 },
  FICHA: { nombre: 'Fichas completas', ayuda: 'Variantes, existencias y opiniones al día. Una ficha de menos de 14 días no gasta.', orden: 3 },
  COTIZACION_ENVIO: { nombre: 'Cotizaciones de envío', ayuda: 'Un país nuevo de un producto. Una cotización de menos de 7 días no gasta.', orden: 4 },
};

export function filasConsumo(limites: Record<string, LimiteUso> | null | undefined): FilaConsumo[] {
  return Object.entries(limites ?? {})
    // Con páginas, BUSQUEDA es solo una copia para apps antiguas: no se enseña dos veces
    .filter(([tipo, l]) => NOMBRES[tipo] && typeof l?.limiteVentana === 'number' && !(tipo === 'BUSQUEDA' && limites?.PAGINA))
    .map(([tipo, l]) => {
      const pct = l.limiteVentana > 0 ? Math.min(100, Math.round((l.usadoVentana / l.limiteVentana) * 100)) : 100;
      const agotado = l.usadoVentana >= l.limiteVentana || l.usadoDia >= l.limiteDia;
      return {
        tipo,
        nombre: NOMBRES[tipo].nombre,
        ayuda: NOMBRES[tipo].ayuda,
        usado: l.usadoVentana,
        limite: l.limiteVentana,
        usadoHoy: l.usadoDia,
        limiteHoy: l.limiteDia,
        periodo: l.ventana === 'TOTAL' ? 'en total' : 'este mes',
        pct,
        estado: agotado ? 'agotado' : pct >= 80 ? 'casi' : 'bien',
      } as FilaConsumo;
    })
    .sort((a, b) => NOMBRES[a.tipo].orden - NOMBRES[b.tipo].orden);
}

/* ═════════ Administrador: proveedores ═════════ */
export interface DiaProveedor {
  proveedor: string;
  dia: string;
  llamadas: number;
  rechazos: number;
  tope: number | null;
}

/** Cuota conocida de cada proveedor (datos REALES, con su origen). Lo que no se sabe se dice. */
export const CUOTA_CONOCIDA: Record<string, { texto: string; puntosDia: number | null; origen: string }> = {
  CJ_DROPSHIPPING: { texto: '50.000 puntos al día por cuenta (si Retador usa la misma cuenta, se comparten; sin confirmar)', puntosDia: 50_000, origen: 'Consultado a CJ el 01/01/2027' },
  ALIEXPRESS: { texto: 'Sin verificar: AliExpress no la publica. El día con más llamadas sin rechazos fue de 2.286 (es un máximo histórico, no un límite)', puntosDia: null, origen: 'Medido en nuestro registro (24/12/2026)' },
};
/** Puntos que CJ cobra como MÍNIMO por llamada (la búsqueda cuesta 50). Sin el registro físico, los puntos son un mínimo, no el dato exacto. */
export const PUNTOS_MINIMOS_CJ = 10;

export interface ResumenProveedor {
  proveedor: string;
  nombre: string;
  hoy: number;
  media7: number;
  pico30: { llamadas: number; dia: string | null };
  rechazos30: number;
  freno: number | null;
  /** Solo CJ: puntos mínimos de hoy sobre los 50.000 (mínimo, no exacto, hasta que exista el registro físico). */
  puntosMinimosHoy: number | null;
  pctCuotaMinimo: number | null;
  /** «sin_verificar»: el proveedor no publica su cuota; el máximo histórico NO es un límite. */
  estado: 'bien' | 'atencion' | 'riesgo' | 'sin_verificar';
  cuota: (typeof CUOTA_CONOCIDA)[string] | null;
}

export function resumenProveedores(filas: DiaProveedor[], hoy: string): ResumenProveedor[] {
  const nombres: Record<string, string> = { CJ_DROPSHIPPING: 'CJ', ALIEXPRESS: 'AliExpress' };
  const porProveedor = new Map<string, DiaProveedor[]>();
  for (const f of filas) porProveedor.set(f.proveedor, [...(porProveedor.get(f.proveedor) ?? []), f]);
  const limite7 = new Date(Date.parse(`${hoy}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10);
  return [...new Set(['CJ_DROPSHIPPING', 'ALIEXPRESS', ...porProveedor.keys()])].map((p) => {
    const dias = (porProveedor.get(p) ?? []).sort((a, b) => a.dia.localeCompare(b.dia));
    const deHoy = dias.find((d) => d.dia === hoy)?.llamadas ?? 0;
    const ultimos7 = dias.filter((d) => d.dia >= limite7 && d.dia <= hoy);
    const media7 = Math.round(ultimos7.reduce((a, d) => a + d.llamadas, 0) / 7);
    const pico = dias.reduce((m, d) => (d.llamadas > m.llamadas ? { llamadas: d.llamadas, dia: d.dia } : m), { llamadas: 0, dia: null as string | null });
    const freno = [...dias].reverse().find((d) => typeof d.tope === 'number')?.tope ?? null;
    const cuota = CUOTA_CONOCIDA[p] ?? null;
    const puntos = p === 'CJ_DROPSHIPPING' ? deHoy * PUNTOS_MINIMOS_CJ : null;
    const pct = puntos !== null && cuota?.puntosDia ? Math.round((puntos / cuota.puntosDia) * 1000) / 10 : null;
    const rechazos30 = dias.reduce((a, d) => a + (d.rechazos ?? 0), 0);
    const rechazoHoy = dias.some((d) => d.dia === hoy && d.rechazos > 0);
    // Sin cuota publicada no se puede decir «con margen»: se dice que está sin verificar (salvo que hoy ya haya rechazos)
    const estado: ResumenProveedor['estado'] = rechazoHoy ? 'riesgo' : !cuota?.puntosDia ? 'sin_verificar' : (pct ?? 0) >= 80 ? 'riesgo' : (pct ?? 0) >= 50 ? 'atencion' : 'bien';
    return { proveedor: p, nombre: nombres[p] ?? p, hoy: deHoy, media7, pico30: pico, rechazos30, freno, puntosMinimosHoy: puntos, pctCuotaMinimo: pct, estado, cuota };
  });
}

/* ═════════ Administrador: cuentas y planes (solo recuentos) ═════════ */
export interface ResumenConsumoAdmin {
  generadoEn: string;
  proveedores: DiaProveedor[];
  registro: { proveedor: string; origen: string; endpoint: string; llamadas: number; puntos: number | null; errores: number }[] | null;
  cuentaCj: { usadosHoy: number; totalDia: number; vistoEn: string } | null;
  cuentasPorPlan: { plan: string; version: string; cuentas: number }[];
  sinLimite: number;
  usoMes: { tipo: string; usado: number }[];
  productos: { publicados: number; vigilados: number };
  avisos: { tipo: string; total: number; conError: number; sinProcesar: number }[];
}
