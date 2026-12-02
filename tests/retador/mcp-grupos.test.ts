// La lista corta de grupos del asistente (función mcp) debe coincidir con la de la base (src/lib/catalogo/grupos.ts).
// Ejecutar: npx tsx tests/retador/mcp-grupos.test.ts
import assert from 'node:assert/strict';
import { GRUPOS_MCP } from '../../supabase/functions/mcp/grupos';
import { GRUPO_OTROS, GRUPOS_CATALOGO } from '../../src/lib/catalogo/grupos';

const deLaBase = new Map<string, string>();
for (const g of [...GRUPOS_CATALOGO, GRUPO_OTROS]) if (!deLaBase.has(g.id)) deLaBase.set(g.id, g.nombre);
assert.deepEqual(new Map(GRUPOS_MCP.map((g) => [g.id, g.nombre])), deLaBase);
console.log('grupos del asistente: correcto');
