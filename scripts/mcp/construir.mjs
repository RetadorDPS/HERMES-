// Empaqueta la función `mcp` en un solo archivo para desplegarla en Supabase.
// Hace falta porque usa las MISMAS reglas de publicación que la pantalla (src/lib/retador/plan-publicacion.ts y lo que importa).
// Uso: node scripts/mcp/construir.mjs [carpeta de salida]   → deja <salida>/index.ts listo para desplegar (verify_jwt false).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const salida = resolve(process.argv[2] ?? 'dist-mcp');
mkdirSync(salida, { recursive: true });
await build({
  entryPoints: ['supabase/functions/mcp/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'esnext',
  charset: 'utf8',
  outfile: `${salida}/index.ts`,
  alias: { '@': resolve('src'), clsx: resolve('scripts/mcp/sin-estilos.ts'), 'tailwind-merge': resolve('scripts/mcp/sin-estilos.ts') },
  // Lo de Deno (jsr:/npm:) lo resuelve Supabase al desplegar
  external: ['jsr:*', 'npm:*'],
  legalComments: 'none',
  logLevel: 'warning',
});
// Los acentos combinados de las expresiones regulares se escriben escapados (el editor de despliegue los puede perder)
const archivo = `${salida}/index.ts`;
const texto = readFileSync(archivo, 'utf8').replace(/[\u0300-\u036f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
writeFileSync(archivo, texto);
console.log(`Listo: ${archivo}`);
