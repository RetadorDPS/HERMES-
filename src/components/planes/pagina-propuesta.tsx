'use client';

/** Página pública de la propuesta de planes 2027 (`/planes/`). El tema claro u oscuro cambia la página entera, no solo las tarjetas. */
import { useState } from 'react';
import { Planes2027 } from './planes-2027';

export function PaginaPropuesta() {
  const [tema, setTema] = useState<'oscuro' | 'claro'>('oscuro');
  return (
    <div className="planes27 min-h-screen bg-[hsl(var(--p-fondo))] text-[hsl(var(--p-texto))]" data-tema={tema}>
      <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
        <h1 className="mb-3 text-[26px] font-semibold tracking-tight">Elige cómo quieres vender</h1>
        <Planes2027 modo="previa" alCambiarTema={setTema} />
      </main>
    </div>
  );
}
