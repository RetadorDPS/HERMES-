#!/usr/bin/env bash
# Construye la vista previa de revisión de los planes 2027 como página independiente (index.html + app.js + app.css) en ./vista-previa-planes/.
# Usa el MISMO componente de la app (src/components/planes/planes-2027.tsx); no se copia nada a mano.
set -euo pipefail
cd "$(dirname "$0")/../.."
SALIDA=vista-previa-planes
mkdir -p "$SALIDA"
cat > src/__vista_entrada.tsx <<'TSX'
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Planes2027 } from '@/components/planes/planes-2027';
import { PanelConsumoAdmin } from '@/components/consumo/consumo-admin';
import { TuConsumoVista } from '@/components/consumo/tu-consumo';
import { filasConsumo } from '@/lib/consumo/resumen';
import { CONSUMO_EJEMPLO } from '@/lib/consumo/ejemplo-sintetico';
// «Tu consumo» con los límites REALES del plan Gratis (prueba) de hoy y un uso de muestra (el único uso real está en cuentas sin límite)
const USO_MUESTRA = filasConsumo({
  BUSQUEDA: { ventana: 'MES', limiteVentana: 60, usadoVentana: 12, limiteDia: 15, usadoDia: 3 },
  IMPORTACION: { ventana: 'TOTAL', limiteVentana: 20, usadoVentana: 17, limiteDia: 10, usadoDia: 2 },
  FICHA: { ventana: 'TOTAL', limiteVentana: 5, usadoVentana: 5, limiteDia: 2, usadoDia: 1 },
  COTIZACION_ENVIO: { ventana: 'TOTAL', limiteVentana: 10, usadoVentana: 4, limiteDia: 4, usadoDia: 0 },
});
const PESTANAS = [['planes', 'Planes'], ['vendedor', 'Tu consumo'], ['admin', 'Consumo (administrador)']] as const;
function Pagina() {
  const [p, setP] = useState<(typeof PESTANAS)[number][0]>('planes');
  // La página entera sigue el tema elegido en los planes (antes la cabecera se quedaba oscura en el tema claro)
  const [claro, setClaro] = useState(false);
  useEffect(() => { document.body.style.background = claro && p === 'planes' ? 'hsl(210 33% 97%)' : 'hsl(224 30% 6%)'; }, [claro, p]);
  return (
    <main className={`mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10 ${claro && p === 'planes' ? 'text-slate-900' : ''}`}>
      <div className="mb-4 rounded-xl border border-violet-400/40 bg-violet-400/10 px-3 py-2 text-[12.5px]">
        <strong>Propuesta de revisión.</strong> No es la app publicada: nada se contrata, no se cobra y no cambia ninguna cuenta.
      </div>
      <nav className="mb-5 flex flex-wrap gap-1.5" aria-label="Pantallas de la vista previa">
        {PESTANAS.map(([id, texto]) => (
          <button key={id} type="button" onClick={() => setP(id)} aria-pressed={p === id}
            className={`rounded-full border px-3 py-1.5 text-[13px] ${p === id ? 'border-sky-400/60 bg-sky-400/15 ' + (claro && p === 'planes' ? 'text-sky-800' : 'text-sky-200') : (claro && p === 'planes' ? 'border-slate-300 text-slate-600' : 'border-white/10 text-muted-foreground hover:text-foreground')}`}>{texto}</button>
        ))}
      </nav>
      {p === 'planes' && (<>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">Planes</h1>
        <p className={`mb-5 text-sm ${claro ? 'text-slate-600' : 'text-muted-foreground'}`}>Retador, DropshipPilot o las dos juntas. Empieza gratis.</p>
        <Planes2027 modo="previa" temaInicial={claro ? 'claro' : 'oscuro'} alCambiarTema={(t) => setClaro(t === 'claro')} />
      </>)}
      {p === 'vendedor' && (<div className="mx-auto max-w-xl space-y-3">
        <p className="text-[12px] text-muted-foreground">Pantalla Facturación del vendedor. Límites reales del plan de prueba de hoy; el uso es de muestra.</p>
        <TuConsumoVista filas={USO_MUESTRA} ilimitado={false} />
      </div>)}
      {p === 'admin' && (<div className="space-y-3">
        <p className="text-[12px] text-muted-foreground">Administración (solo el equipo). Cifras de EJEMPLO inventadas para ver el diseño: no son datos de nadie.</p>
        <PanelConsumoAdmin datos={CONSUMO_EJEMPLO} etiqueta="Datos de ejemplo" />
      </div>)}
      <p className="mt-6 text-center text-[11.5px] text-muted-foreground">Vista previa de revisión (rama planificacion/planes-rentabilidad-2027). No es la app publicada.</p>
    </main>
  );
}
createRoot(document.getElementById('raiz')!).render(<Pagina />);
TSX
trap 'rm -f src/__vista_entrada.tsx' EXIT
npx esbuild src/__vista_entrada.tsx --bundle --minify --format=iife --jsx=automatic --define:process.env.NODE_ENV='"production"' --define:process.env.NEXT_PUBLIC_SUPABASE_URL='""' --define:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='""' --define:process.env.NEXT_PUBLIC_ESTATICO='"1"' --define:process.env.NEXT_PUBLIC_RUTA_BASE='""' --tsconfig=tsconfig.json --outfile="$SALIDA/app.js"
npx tailwindcss -c tailwind.config.ts -i src/app/globals.css -o "$SALIDA/app.css" --minify
cat > "$SALIDA/index.html" <<'HTML'
<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planes 2027 y consumo (propuesta)</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="app.css"><style>body{font-family:Inter,system-ui,sans-serif;background:hsl(224 30% 6%);color:hsl(210 40% 98%);margin:0}</style>
</head><body class="bg-background text-foreground antialiased"><div id="raiz"><p style="padding:24px">Cargando los planes…</p></div><script src="app.js"></script></body></html>
HTML
echo "Listo: $SALIDA/"
