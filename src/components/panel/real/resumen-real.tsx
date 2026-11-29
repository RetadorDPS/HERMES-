'use client';

import Link from 'next/link';
import { Boxes, CheckCircle2, Circle, CreditCard, Link2, Truck, TrendingUp } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { KpiCard } from '@/components/dashboard/kpi-card';
import { obtenerPerfil, obtenerResumen } from '@/lib/real/datos';
import { estadoPlan } from '@/lib/real/plan';
import { obtenerTiendaRetador } from '@/lib/real/retador';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import { PantallaReal, useCarga } from './comun';

/** Nombre del plan tal como lo ve el vendedor (los códigos internos no se enseñan). */
const NOMBRE_PLAN: Record<string, string> = { TRIAL: 'Prueba', STARTER: 'Starter', PRO: 'Pro', ENTERPRISE: 'A medida' };

export function ResumenReal() {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [resumen, cuenta, plan, tienda] = await Promise.all([obtenerResumen(), obtenerPerfil(), estadoPlan(), obtenerTiendaRetador().catch(() => null)]);
    return { resumen, ...cuenta, plan, vinculada: tienda?.status === 'CONNECTED' };
  });
  const r = datos?.resumen;
  const nombrePlan = datos?.plan ? NOMBRE_PLAN[datos.plan.plan] ?? datos.plan.plan : null;
  const nombre = datos?.perfil?.name || datos?.perfil?.email?.split('@')[0] || '';

  const pasos = r
    ? [
        { hecho: Boolean(datos?.vinculada), titulo: 'Vincula tu cuenta de Retador', texto: 'Hace falta para publicar en tu tienda.', href: '/stores' },
        { hecho: r.reglas > 0, titulo: 'Fija tu regla de margen', texto: 'Opcional: si no, se usa la de 40 % de margen.', href: '/pricing' },
        { hecho: r.productos > 0, titulo: 'Publica tu primer producto', texto: 'Busca en el catálogo o pega un enlace de AliExpress o CJ.', href: '/catalog' },
      ]
    : [];
  const completados = pasos.filter((p) => p.hecho).length;

  return (
    <PantallaReal
      titulo={nombre ? `Hola, ${nombre}` : 'Resumen'}
      subtitulo={r ? `${formatNumber(r.productos)} productos · ${formatNumber(r.pedidosPendientes)} pedidos pendientes` : 'Tu cuenta'}
      cargando={cargando}
      error={error}
      alRecargar={recargar}
      tour="screen:dashboard"
    >
      {r && (
        <>
          {r.tiendasConError > 0 && (
            <Alert variant="danger" title="Tu vinculación con Retador necesita atención">
              Revísala en <Link className="underline" href="/stores">Tiendas</Link>: mientras tanto tus productos no se actualizan desde aquí.
            </Alert>
          )}

          <section className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            <KpiCard label="Productos" value={formatNumber(r.productos)} sub={`${formatNumber(r.productosAgotados)} agotados`} icon={Boxes} accent="sky" />
            <KpiCard label="Retador" value={datos?.vinculada ? 'Vinculada' : 'Sin vincular'} sub={r.tiendasConError ? 'necesita atención' : datos?.vinculada ? 'lista para publicar' : 'vincúlala en Tiendas'} icon={Link2} accent="indigo" />
            <KpiCard label="Pedidos pendientes" value={formatNumber(r.pedidosPendientes)} sub={`${formatNumber(r.sinPreparar)} sin preparar`} icon={Truck} accent="amber" />
            <KpiCard label="Beneficio acumulado" value={formatCurrency(r.beneficio)} sub={`${formatCurrency(r.ingresos)} vendidos`} icon={TrendingUp} accent="emerald" />
          </section>

          <section className="grid gap-3 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Primeros pasos</CardTitle>
                <CardDescription>
                  {completados === pasos.length ? 'Todo listo.' : `${completados} de ${pasos.length} completados · te llevará unos minutos`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {pasos.map((p, i) => (
                  <Link
                    key={p.titulo}
                    href={p.href}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border px-3 py-2.5 transition hover:bg-white/[0.04]',
                      p.hecho ? 'border-emerald-500/20 bg-emerald-500/[0.05]' : 'border-white/[0.07] bg-white/[0.02]',
                    )}
                  >
                    {p.hecho ? <CheckCircle2 className="size-5 shrink-0 text-emerald-400" /> : <Circle className="size-5 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium">
                        {i + 1}. {p.titulo}
                      </span>
                      <span className="block text-[11.5px] text-muted-foreground">{p.texto}</span>
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="size-4 text-indigo-300" />
                  Tu plan
                </CardTitle>
                <CardDescription>{nombrePlan ? `Plan ${nombrePlan}` : 'Plan sin elegir'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-[12.5px]">
                <p className="text-muted-foreground">
                  {datos?.plan?.origen === 'RETADOR' ? 'Tu plan viene de Retador: es el mismo en las dos apps.' : 'Lo que te queda de tu plan se ve al buscar, añadir y publicar.'}
                </p>
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link href="/billing">Ver tu plan</Link>
                </Button>
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </PantallaReal>
  );
}
