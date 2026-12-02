// Grupos sencillos del catálogo de DropshipPilot (columna `grupo`). Es copia corta de `src/lib/catalogo/grupos.ts` para no arrastrar todas sus reglas al paquete; la prueba `tests/retador/mcp-grupos.test.ts` obliga a que coincidan siempre.
export const GRUPOS_MCP: { id: string; nombre: string }[] = [
  { id: "hogar", nombre: "Hogar" }, { id: "moda", nombre: "Moda" }, { id: "electronica", nombre: "Electrónica" },
  { id: "mascotas", nombre: "Mascotas" }, { id: "belleza", nombre: "Belleza" }, { id: "bebes", nombre: "Bebés y juguetes" },
  { id: "herramientas", nombre: "Herramientas" }, { id: "deportes", nombre: "Deportes" }, { id: "vehiculos", nombre: "Vehículos" },
  { id: "eventos", nombre: "Fiestas y eventos" }, { id: "arte", nombre: "Arte y manualidades" }, { id: "educacion", nombre: "Educación y oficina" },
  { id: "salud", nombre: "Salud y fitness" }, { id: "otros", nombre: "Otros" },
];
