'use client';

/**
 * Panel de consumo y capacidad de la plataforma (solo administrador, D4 2027). Recibe el resumen que da `acciones-usuario`
 * (acción `consumo_admin`) y lo enseña sin costes del proveedor, correos ni claves. La parte del registro físico de llamadas
 * (qué dirección y qué origen gasta la cuota) llega vacía hasta que se aplique su migración, y el panel lo dice.
 */
import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase/cliente';
import { resumenProveedores, type ResumenConsumoAdmin, type ResumenProveedor } from '@/lib/consumo/resumen';

const n = (x: number) => new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions).format(x);
const NOMBRE_PLAN: Record<string, string> = { TRIAL: 'Gratis (prueba)', GRATIS: 'Gratis', STARTER: 'Starter', PRO: 'Pro', PREMIUM: 'Premium', ENTERPRISE: 'A medida' };
const NOMBRE_USO: Record<string, string> = { BUSQUEDA: 'Búsquedas', PAGINA: 'Páginas', IMPORTACION: 'Productos añadidos', FICHA: 'Fichas', COTIZACION_ENVIO: 'Cotizaciones de envío' };
const NOMBRE_AVISO: Record<string, string> = { pedido_nuevo: 'Pedido nuevo', pedido_actualizado: 'Pedido actualizado', producto_cambiado: 'Producto cambiado', tarifas_cambiadas: 'Tarifas cambiadas', prueba: 'Prueba' };

function Estado({ e }: { e: ResumenProveedor['estado'] }) {
  if (e === 'bien') return <Badge variant="success" className="gap-1"><CheckCircle2 className="size-3" /> Con margen</Badge>;
  if (e === 'sin_verificar') return <Badge variant="outline" className="gap-1"><Info className="size-3" /> Cuota sin verificar</Badge>;
  if (e === 'atencion') return <Badge variant="warning" className="gap-1"><Info className="size-3" /> Atención</Badge>;
  return <Badge variant="danger" className="gap-1"><AlertTriangle className="size-3" /> En riesgo</Badge>;
}

/** Barras de llamadas por día (una serie, un color). Al pasar el dedo o el ratón se ve el día y la cifra. */
function BarrasDias({ dias, referencia }: { dias: { dia: string; llamadas: number }[]; referencia?: { valor: number; texto: string } }) {
  const max = Math.max(1, referencia?.valor ?? 0, ...dias.map((d) => d.llamadas));
  return (
    <div className="relative">
      <div className="flex h-24 items-end gap-[2px]" role="img" aria-label="Llamadas por día de los últimos 30 días">
        {dias.map((d) => (
          <div key={d.dia} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${d.dia.split('-').reverse().join('/')}: ${n(d.llamadas)} llamadas`}>
            <div className="w-full rounded-t-[4px] bg-sky-400/80 group-hover:bg-sky-300" style={{ height: `${Math.max(d.llamadas > 0 ? 2 : 0, (d.llamadas / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      {referencia && (
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-white/40" style={{ bottom: `${(referencia.valor / max) * 96}px` }}>
          <span className="absolute -top-[18px] left-0 rounded bg-background/90 px-1 text-[10px] text-muted-foreground">{referencia.texto} ({n(referencia.valor)})</span>
        </div>
      )}
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{dias[0]?.dia.split('-').reverse().slice(0, 2).join('/')}</span>
        <span>hoy</span>
      </div>
    </div>
  );
}

function ultimos30(filas: ResumenConsumoAdmin['proveedores'], proveedor: string, hoy: string) {
  const mapa = new Map(filas.filter((f) => f.proveedor === proveedor).map((f) => [f.dia, f.llamadas]));
  const fin = Date.parse(`${hoy}T00:00:00Z`);
  return Array.from({ length: 30 }, (_, i) => {
    const dia = new Date(fin - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    return { dia, llamadas: mapa.get(dia) ?? 0 };
  });
}

export function PanelConsumoAdmin({ datos, etiqueta }: { datos: ResumenConsumoAdmin; etiqueta?: string }) {
  const hoy = datos.generadoEn.slice(0, 10);
  const resumen = resumenProveedores(datos.proveedores, hoy);
  const cuentas = datos.cuentasPorPlan.reduce((a, c) => a + c.cuentas, 0);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <Activity className="size-4 text-sky-300" /> Consumo y capacidad
          {etiqueta && <Badge variant="outline">{etiqueta}</Badge>}
        </CardTitle>
        <CardDescription>Llamadas reales a los proveedores, cuentas por plan y avisos de Retador. Sin costes, correos ni claves.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          {resumen.map((p) => (
            <div key={p.proveedor} className="min-w-0 space-y-2 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-semibold">{p.nombre}</p>
                <Estado e={p.estado} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div><p className="text-lg font-semibold tabular-nums">{n(p.hoy)}</p><p className="text-[11px] text-muted-foreground">hoy</p></div>
                <div><p className="text-lg font-semibold tabular-nums">{n(p.media7)}</p><p className="text-[11px] text-muted-foreground">media 7 días</p></div>
                <div><p className="text-lg font-semibold tabular-nums">{n(p.pico30.llamadas)}</p><p className="text-[11px] text-muted-foreground">pico 30 días</p></div>
              </div>
              <BarrasDias dias={ultimos30(datos.proveedores, p.proveedor, hoy)} referencia={p.proveedor === 'ALIEXPRESS' ? { valor: 2286, texto: 'máximo histórico, no es un límite' } : undefined} />
              <p className="text-[11px] text-muted-foreground">
                Cuota: {p.cuota?.texto ?? 'sin dato'} <span className="opacity-70">({p.cuota?.origen ?? 'sin fuente'})</span>.
                {p.puntosMinimosHoy !== null && <> Hoy, como mínimo {n(p.puntosMinimosHoy)} puntos ({p.pctCuotaMinimo?.toLocaleString("es-ES")} %) contando solo DropshipPilot.</>}
                {p.rechazos30 > 0 && <> {p.rechazos30} {p.rechazos30 === 1 ? 'rechazo' : 'rechazos'} por límite en 30 días.</>}
              </p>
            </div>
          ))}
        </div>

        {datos.cuentaCj && (
          <p className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[12px]">
            Cuenta de CJ (Retador + DropshipPilot): {n(datos.cuentaCj.usadosHoy)} de {n(datos.cuentaCj.totalDia)} puntos hoy, según CJ.
          </p>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          <div className="min-w-0 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[12px] font-medium">Cuentas por plan ({cuentas})</p>
            <ul className="mt-1 space-y-0.5 text-[12px] text-muted-foreground">
              {datos.cuentasPorPlan.map((c) => (
                <li key={`${c.plan}-${c.version}`} className="flex justify-between gap-2"><span>{NOMBRE_PLAN[c.plan] ?? c.plan}{c.version !== 'legado' ? ` · oferta ${c.version}` : ''}</span><span className="tabular-nums">{c.cuentas}</span></li>
              ))}
              <li className="flex justify-between gap-2"><span>de ellas sin límite</span><span className="tabular-nums">{datos.sinLimite}</span></li>
            </ul>
          </div>
          <div className="min-w-0 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[12px] font-medium">Uso de los planes este mes</p>
            {datos.usoMes.length ? (
              <ul className="mt-1 space-y-0.5 text-[12px] text-muted-foreground">
                {datos.usoMes.map((u) => <li key={u.tipo} className="flex justify-between gap-2"><span>{NOMBRE_USO[u.tipo] ?? u.tipo}</span><span className="tabular-nums">{n(u.usado)}</span></li>)}
              </ul>
            ) : <p className="mt-1 text-[12px] text-muted-foreground">Nadie ha gastado cupo este mes (las cuentas sin límite no cuentan).</p>}
          </div>
          <div className="min-w-0 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[12px] font-medium">Productos y avisos (30 días)</p>
            <ul className="mt-1 space-y-0.5 text-[12px] text-muted-foreground">
              <li className="flex justify-between gap-2"><span>Publicados en Retador</span><span className="tabular-nums">{datos.productos.publicados}</span></li>
              <li className="flex justify-between gap-2"><span>Vigilados</span><span className="tabular-nums">{datos.productos.vigilados}</span></li>
              {datos.avisos.map((a) => (
                <li key={a.tipo} className="flex justify-between gap-2"><span>Aviso: {NOMBRE_AVISO[a.tipo] ?? a.tipo}</span><span className="tabular-nums">{a.total}{a.conError ? ` · ${a.conError} con error` : ''}{a.sinProcesar ? ` · ${a.sinProcesar} pendientes` : ''}</span></li>
              ))}
              {!datos.avisos.some((a) => a.tipo === 'pedido_nuevo') && <li className="text-amber-300/90">Aún no ha llegado ningún aviso de pedido nuevo.</li>}
            </ul>
          </div>
        </div>

        <details className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[12px]">
          <summary className="cursor-pointer font-medium">Qué gasta la cuota (por origen y dirección, 7 días)</summary>
          {datos.registro === null ? (
            <p className="mt-2 text-muted-foreground">Se verá cuando se active el registro de llamadas (pendiente de autorización). Hoy solo se sabe el total por día.</p>
          ) : datos.registro.length === 0 ? (
            <p className="mt-2 text-muted-foreground">Sin llamadas registradas en 7 días.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left">
                <thead className="text-muted-foreground"><tr><th className="py-1 pr-2 font-normal">Proveedor</th><th className="pr-2 font-normal">Origen</th><th className="pr-2 font-normal">Dirección</th><th className="pr-2 text-right font-normal">Llamadas</th><th className="pr-2 text-right font-normal">Puntos</th><th className="text-right font-normal">Errores</th></tr></thead>
                <tbody>
                  {datos.registro.map((r) => (
                    <tr key={`${r.proveedor}${r.origen}${r.endpoint}`} className="border-t border-white/[0.05]">
                      <td className="py-1 pr-2">{r.proveedor === 'CJ_DROPSHIPPING' ? 'CJ' : 'AliExpress'}</td><td className="pr-2">{r.origen}</td><td className="pr-2 font-mono text-[11px]">{r.endpoint}</td>
                      <td className="pr-2 text-right tabular-nums">{n(r.llamadas)}</td><td className="pr-2 text-right tabular-nums">{r.puntos === null ? '—' : n(r.puntos)}</td><td className="text-right tabular-nums">{r.errores}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>

        <details className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[12px]">
          <summary className="cursor-pointer font-medium">Ver las cifras por día</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[300px] text-left">
              <thead className="text-muted-foreground"><tr><th className="py-1 pr-2 font-normal">Día</th><th className="pr-2 text-right font-normal">CJ</th><th className="text-right font-normal">AliExpress</th></tr></thead>
              <tbody>
                {ultimos30(datos.proveedores, 'CJ_DROPSHIPPING', hoy).map((d, i) => (
                  <tr key={d.dia} className="border-t border-white/[0.05]">
                    <td className="py-0.5 pr-2">{d.dia.split('-').reverse().join('/')}</td><td className="pr-2 text-right tabular-nums">{n(d.llamadas)}</td><td className="text-right tabular-nums">{n(ultimos30(datos.proveedores, 'ALIEXPRESS', hoy)[i].llamadas)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

/** Versión conectada: pide el resumen al servidor. Si la función desplegada aún no tiene la acción, lo dice sin romper nada. */
export function ConsumoAdminReal() {
  const [estado, setEstado] = useState<{ datos?: ResumenConsumoAdmin; aviso?: string }>({});
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase().functions.invoke('acciones-usuario', { body: { accion: 'consumo_admin' } });
      if (error || !data?.ok) setEstado({ aviso: 'El panel de consumo se activa cuando se despliegue la nueva versión del servidor.' });
      else setEstado({ datos: data as ResumenConsumoAdmin });
    })();
  }, []);
  if (estado.datos) return <PanelConsumoAdmin datos={estado.datos} />;
  return (
    <Card>
      <CardContent className="flex items-center gap-2 py-4 text-[13px] text-muted-foreground">
        {estado.aviso ? <><Info className="size-4" /> {estado.aviso}</> : <><Loader2 className="size-4 animate-spin" /> Cargando el consumo…</>}
      </CardContent>
    </Card>
  );
}
