// Empaqueta una función de Supabase en UN solo archivo y lo deja en `supabase/paquetes/<funcion>.js`.
// Para qué: desplegar sin copiar a mano cien mil caracteres. El archivo se sube al repositorio (público) y la función desplegada
// solo tiene una línea que lo importa desde ESE commit (dirección fija de jsDelivr, no cambia aunque cambie `main`):
//   import 'https://raw.githubusercontent.com/RetadorDPS/HERMES-/<commit completo>/supabase/paquetes/<funcion>.js';
// Supabase descarga y empaqueta el archivo al desplegar; después no depende de GitHub.
// Uso: node scripts/desplegar/empaquetar.mjs retador-tienda | mcp | acciones-usuario | ali-catalogo | cj-catalogo
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const funcion = process.argv[2];
const admitidas = ['retador-tienda', 'mcp', 'acciones-usuario', 'ali-catalogo', 'cj-catalogo', 'monitor-proveedor'];
if (!admitidas.includes(funcion)) {
  console.error(`Indica la función: ${admitidas.join(' | ')}`);
  process.exit(1);
}
const salida = resolve(`supabase/paquetes/${funcion}.js`);
await build({
  entryPoints: [`supabase/functions/${funcion}/index.ts`],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'esnext',
  charset: 'utf8',
  outfile: salida,
  // `mcp` usa las mismas reglas de publicación que la pantalla (src/lib/...); las librerías de estilos no hacen falta en el servidor
  alias: { '@': resolve('src'), clsx: resolve('scripts/mcp/sin-estilos.ts'), 'tailwind-merge': resolve('scripts/mcp/sin-estilos.ts') },
  // Lo de Deno (jsr:/npm:) lo resuelve Supabase al desplegar
  external: ['jsr:*', 'npm:*'],
  legalComments: 'none',
  logLevel: 'warning',
});
// Los acentos combinados de las expresiones regulares se escriben escapados
// La línea de tipos del entorno de Supabase no hace falta dentro del paquete (la pone la función que lo importa)
const texto = readFileSync(salida, 'utf8')
  .replace(/^import "jsr:@supabase\/functions-js\/edge-runtime\.d\.ts";\n/m, '')
  .replace(/[̀-ͯ]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
writeFileSync(salida, `// Paquete GENERADO con: node scripts/desplegar/empaquetar.mjs ${funcion} (no editar a mano)\n${texto}`);
console.log(`Listo: ${salida} (${texto.length} caracteres)`);
