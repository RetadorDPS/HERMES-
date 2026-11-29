'use client';

import { ChevronRight, Menu, Server } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useSesion } from '@/components/auth/sesion';
import { UserMenu } from './user-menu';
import { EVENTO_ABRIR_MENU } from './sidebar';

export function Topbar({ title, subtitle, mode, authEnabled = false }: { title: string; subtitle?: string; mode: 'demo' | 'postgres'; authEnabled?: boolean }) {
  // Nada de etiquetas internas (estado de servicios, «Producción», un plan escrito a mano): solo el título y la cuenta
  const { activo, modo: modoSesion, sesion } = useSesion();
  const real = activo && modoSesion === 'real' && Boolean(sesion);

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-white/[0.06] bg-background/70 px-3 py-2 backdrop-blur-xl sm:px-5 sm:py-2.5">
      <button
        type="button"
        aria-label="Abrir el menú"
        onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_MENU))}
        className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-foreground transition hover:bg-white/[0.08] lg:hidden"
      >
        <Menu className="size-5" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
          <span>DropshipPilot</span>
          <ChevronRight className="size-3" />
          <span className="text-foreground/80">{title}</span>
        </div>
        <h1 className="text-lg font-semibold leading-tight tracking-tight sm:truncate sm:text-xl">{title}</h1>
        {subtitle && <p className="line-clamp-2 text-xs text-muted-foreground sm:truncate">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-2">
        {!real && (
          <Badge variant={mode === 'postgres' ? 'success' : 'warning'}>
            <Server className="size-3" />
            {mode === 'postgres' ? 'Tu cuenta' : 'Demostración'}
          </Badge>
        )}

        <UserMenu authEnabled={authEnabled} />
      </div>

    </header>
  );
}
