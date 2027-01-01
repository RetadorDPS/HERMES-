'use client';

/**
 * «Tu consumo» del vendedor (D4 2027): lo que lleva gastado de su plan, con lo que le queda hoy. Usa la acción `uso` que YA está
 * desplegada (no hace falta nada nuevo en el servidor). Nunca enseña nada de la cuenta del proveedor ni de otras personas.
 */
import { useEffect, useState } from 'react';
import { Gauge, Infinity as Infinito, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/cliente';
import { filasConsumo, type FilaConsumo } from '@/lib/consumo/resumen';

const COLOR: Record<FilaConsumo['estado'], string> = { bien: 'bg-emerald-400/80', casi: 'bg-amber-400/90', agotado: 'bg-rose-400/90' };
const TEXTO: Record<FilaConsumo['estado'], string> = { bien: '', casi: 'Te queda poco', agotado: 'Agotado por ahora' };

export function TuConsumoVista({ filas, ilimitado }: { filas: FilaConsumo[]; ilimitado: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><Gauge className="size-4 text-emerald-300" /> Tu consumo</CardTitle>
        <CardDescription>{ilimitado ? 'Tu cuenta no tiene límite de uso.' : 'Lo que llevas usado de tu plan. Lo que se repite o sale de la memoria no gasta.'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {ilimitado ? (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><Infinito className="size-4" /> Sin límite</p>
        ) : (
          filas.map((f) => (
            <div key={f.tipo} className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[13px]">
                <span className="font-medium">{f.nombre}</span>
                <span className="tabular-nums text-muted-foreground">{f.usado} de {f.limite} {f.periodo}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/[0.06]" role="progressbar" aria-valuemin={0} aria-valuemax={f.limite} aria-valuenow={f.usado} aria-label={f.nombre}>
                <div className={`h-full rounded-full ${COLOR[f.estado]}`} style={{ width: `${Math.max(f.usado > 0 ? 2 : 0, f.pct)}%` }} />
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Hoy {f.usadoHoy} de {f.limiteHoy}.{TEXTO[f.estado] ? ` ${TEXTO[f.estado]}.` : ''} {f.ayuda}
              </p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function TuConsumo() {
  const [estado, setEstado] = useState<{ filas?: FilaConsumo[]; ilimitado?: boolean; error?: boolean }>({});
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase().functions.invoke('acciones-usuario', { body: { accion: 'uso' } });
      if (error || !data?.ok) setEstado({ error: true });
      else setEstado({ filas: filasConsumo(data.limites), ilimitado: Boolean(data.ilimitado) });
    })();
  }, []);
  if (estado.error) return null;
  if (!estado.filas) return <Card><CardContent className="flex items-center gap-2 py-4 text-[13px] text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Cargando tu consumo…</CardContent></Card>;
  return <TuConsumoVista filas={estado.filas} ilimitado={Boolean(estado.ilimitado)} />;
}
