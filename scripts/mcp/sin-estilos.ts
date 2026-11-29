// Sustituto para el servidor: `src/lib/utils.ts` importa librerías de estilos (clsx, tailwind-merge) que la función `mcp` no usa.
export const clsx = (...xs: unknown[]) => xs.filter(Boolean).join(' ');
export const twMerge = (s: string) => s;
export type ClassValue = unknown;
