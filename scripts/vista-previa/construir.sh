#!/usr/bin/env bash
# Construye la vista previa de revisión de los planes 2027 como página independiente (index.html + app.js + app.css) en ./vista-previa-planes/.
# Usa el MISMO componente de la app (src/components/planes/planes-2027.tsx); no se copia nada a mano.
set -euo pipefail
cd "$(dirname "$0")/../.."
SALIDA=vista-previa-planes
mkdir -p "$SALIDA"
cat > src/__vista_entrada.tsx <<'TSX'
import { createRoot } from 'react-dom/client';
import { Planes2027 } from '@/components/planes/planes-2027';
function Pagina() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Planes</h1>
      <p className="mb-5 text-sm text-muted-foreground">Retador, DropshipPilot o las dos juntas. Empieza gratis.</p>
      <Planes2027 modo="previa" />
      <p className="mt-6 text-center text-[11.5px] text-muted-foreground">Vista previa de revisión (rama planificacion/planes-rentabilidad-2027). No es la app publicada.</p>
    </main>
  );
}
createRoot(document.getElementById('raiz')!).render(<Pagina />);
TSX
trap 'rm -f src/__vista_entrada.tsx' EXIT
npx esbuild src/__vista_entrada.tsx --bundle --minify --format=iife --jsx=automatic --define:process.env.NODE_ENV='"production"' --tsconfig=tsconfig.json --outfile="$SALIDA/app.js"
npx tailwindcss -c tailwind.config.ts -i src/app/globals.css -o "$SALIDA/app.css" --minify
cat > "$SALIDA/index.html" <<'HTML'
<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planes 2027 vista previa</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="app.css"><style>body{font-family:Inter,system-ui,sans-serif;background:hsl(224 30% 6%);color:hsl(210 40% 98%);margin:0}</style>
</head><body class="bg-background text-foreground antialiased"><div id="raiz"><p style="padding:24px">Cargando los planes…</p></div><script src="app.js"></script></body></html>
HTML
echo "Listo: $SALIDA/"
