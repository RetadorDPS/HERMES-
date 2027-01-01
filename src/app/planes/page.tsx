import type { Metadata } from 'next';
import { Planes2027 } from '@/components/planes/planes-2027';

export const metadata: Metadata = { title: 'Planes 2027 (vista previa) · DropshipPilot', robots: { index: false, follow: false } };

/** Vista previa pública de los planes 2027: no se puede contratar nada desde aquí. */
export default function PaginaPlanes() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Planes</h1>
      <p className="mb-5 text-sm text-muted-foreground">Retador, DropshipPilot o las dos juntas. Empieza gratis.</p>
      <Planes2027 modo="previa" />
    </main>
  );
}
