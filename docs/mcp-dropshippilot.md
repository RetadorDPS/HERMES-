# Herramientas de DropshipPilot para el MCP de Retador (un solo MCP)

Estado: **función `mcp` v2 desplegada el 29/11/2026 (v86)**. Fuente en `supabase/functions/mcp/index.ts`; se empaqueta con
`node scripts/mcp/construir.mjs <carpeta>` (usa `src/lib/retador/plan-publicacion.ts`) y se despliega con `verify_jwt` false.

## Idea (decisión de Daniel, 29/11/2026)

DropshipPilot y Retador son una sola cosa para el vendedor: entra en Retador, vincula DropshipPilot y conecta su Claude a UN
solo MCP, el de Retador. Desde ahí busca en AliExpress y CJ, añade al catálogo, completa fichas, cotiza envíos y publica en su
tienda. Las herramientas de importar las resuelve DropshipPilot; el MCP de Retador se las reenvía firmadas.

En v85 se probó un MCP aparte con claves personales: se QUITÓ en v86 (tabla `ClaveAsistente` borrada, tarjeta de Cuenta
quitada) para que haya un solo MCP.

## Cómo llama Retador

Contrato completo en `docs/contrato-retador.md` → «Contrato 1.9». En corto: `POST …/functions/v1/mcp`, cabecera
`x-retador-firma` (mismo esquema y secreto que los avisos), cuerpo JSON-RPC (`tools/list`, `tools/call` con `vendedor_id`).

## Herramientas (11)

| Herramienta | Qué hace | Gasta |
|---|---|---|
| `mi_cuenta` | Plan, lo que queda (hoy y en el periodo), «a la vez», Retador vinculado | nada |
| `buscar_en_proveedor` | Busca en AliExpress o CJ por palabras (en español) | 1 búsqueda (repetida en 24 h no gasta) |
| `mi_catalogo` | Lista el catálogo con filtros (texto, categoría sencilla, proveedor, solo listos) | nada |
| `ver_producto` | Ficha: variantes con coste y existencias, peso, envío por país, países sin envío | nada |
| `anadir_al_catalogo` | Trae un producto por su enlace con ficha y envío a EE. UU. | 1 «añadir» (al día no gasta) |
| `completar_ficha` | Pide al proveedor la ficha | 1 ficha (si falla se devuelve) |
| `cotizar_envio` | Envío a los países pedidos (CU se calcula con EE. UU.) | 1 por país nuevo |
| `categorias_retador` | Categorías válidas de Retador | nada |
| `preparar_publicacion` | Propuesta con las reglas de la app: variantes, precio, «te quedan», categoría | nada |
| `publicar_en_retador` | Publica la propuesta; exige `confirmado: true` | nada (Retador cuenta sus productos) |
| `mis_productos_en_retador` | Lo publicado: precio, estado, existencias, enlace | nada |

## Seguridad

- Solo atiende llamadas firmadas por el servidor de Retador (secreto en el almacén de la base, nunca en el código).
- Actúa como el vendedor vinculado y por las mismas puertas que la app (`acciones-usuario`, `importar-enlace` v5,
  `retador-tienda`, vía interna con `x-usuario`); nunca llama directamente a CJ ni a AliExpress.
- Publicar exige `confirmado: true`; los textos de proveedor van en `campos_externos`; el coste solo lo ve el vendedor.

## Comprobado con datos reales (29/11/2026)

Con la firma real de Retador calculada dentro de la base: `tools/list` (11), `mi_cuenta` del vendedor vinculado (Daniel:
sin límite, Retador vinculado), vendedor desconocido → «conecta DropshipPilot», `preparar_publicacion` de unas zapatillas de
AliExpress con las tarifas reales (16,99 USD de venta, 3,14 USD «te quedan» por par), firma falsa → 401. En v85, con el
acceso anterior: `mi_catalogo`, `ver_producto`, `categorias_retador`, `mis_productos_en_retador` y publicar sin permiso → se
niega (mismo código). **NO probado:** buscar, añadir, completar ficha, cotizar y publicar de verdad desde el MCP (gastan
llamadas al proveedor o publican; usan las mismas puertas que la app), ni desde el MCP de Retador (falta que Retador lo
construya).
