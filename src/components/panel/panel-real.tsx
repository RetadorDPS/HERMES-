'use client';

/**
 * Pantallas con DATOS REALES (Supabase) de la versión estática.
 * Se elige por la ruta del navegador, porque en GitHub Pages cada pantalla ya
 * viene construida con los datos de ejemplo y aquí se sustituye por la real.
 */
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { sinBase } from '@/lib/ruta';
import { CatalogoReal } from './real/catalogo-real';
import { AdminReal, AjustesReal, PuestaEnMarchaReal } from './real/cuenta-real';
import { FacturacionReal } from './real/facturacion-real';
import { ImportarReal } from './real/importar-real';
import { MonitorReal } from './real/monitor-real';
import { ProductosReal, TiendasReal } from './real/listados-real';
import { PedidosReal } from './real/pedidos-real';
import { PreciosReal } from './real/precios-real';
import { ProveedoresReal } from './real/proveedores-real';
import { ResumenReal } from './real/resumen-real';

export function PanelReal() {
  const ruta = sinBase(usePathname() ?? '/').replace(/\/+$/, '') || '/';

  if (ruta === '/dashboard') return <ResumenReal />;
  if (ruta === '/products') return <ProductosReal />;
  if (ruta === '/orders') return <PedidosReal />;
  if (ruta === '/stores') return <TiendasReal />;
  if (ruta === '/catalog') return <CatalogoReal />;
  if (ruta === '/billing') return <FacturacionReal />;
  if (ruta === '/pricing') return <PreciosReal />;
  if (ruta === '/settings') return <AjustesReal />;
  if (ruta === '/admin') return <AdminReal />;
  if (ruta === '/setup') return <PuestaEnMarchaReal />;

  if (ruta === '/import') return <ImportarReal />;
  if (ruta === '/monitor') return <MonitorReal />;
  if (ruta === '/suppliers') return <ProveedoresReal />;
  // Cualquier otra dirección (por ejemplo una antigua) no enseña pantallas a medio hacer: ofrece volver al resumen o al catálogo
  return (
    <div className="glass-card mx-auto mt-10 max-w-md p-6 text-center">
      <Compass className="mx-auto size-8 text-indigo-300" />
      <h1 className="mt-3 text-lg font-semibold">Esta página no existe</h1>
      <p className="mt-1 text-sm text-muted-foreground">Puede que el enlace sea antiguo. Vuelve al resumen o al catálogo para seguir.</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button asChild size="sm"><Link href="/dashboard">Ir al resumen</Link></Button>
        <Button asChild size="sm" variant="outline"><Link href="/catalog">Ver el catálogo</Link></Button>
      </div>
    </div>
  );
}
