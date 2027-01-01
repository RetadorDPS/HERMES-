import type { Metadata } from 'next';
import { PaginaPropuesta } from '@/components/planes/pagina-propuesta';

export const metadata: Metadata = { title: 'Propuesta de planes 2027 · DropshipPilot', robots: { index: false, follow: false } };

/** Propuesta de los planes 2027: solo se lee; desde aquí no se puede contratar nada ni cambia ninguna cuenta. */
export default function PaginaPlanes() {
  return <PaginaPropuesta />;
}
