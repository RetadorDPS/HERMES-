# MCP de DropshipPilot (asistente de IA conectado a la cuenta)

Estado: **construido y desplegado el 29/11/2026 (v85)**. Función de Supabase `mcp` (v1, `verify_jwt` false), fuente en
`supabase/functions/mcp/index.ts`, empaquetada con `node scripts/mcp/construir.mjs <carpeta>` porque usa las mismas reglas de
publicación que la pantalla (`src/lib/retador/plan-publicacion.ts`).

## Para qué sirve

Cualquier vendedor (y el administrador) conecta su Claude —o cualquier asistente compatible con MCP— a SU cuenta de
DropshipPilot y le pide en el chat: «busca…», «añade este enlace…», «cotiza el envío a…», «publícalo en mi tienda de Retador».
No depende de Retador: es de DropshipPilot. Más adelante el MCP de Retador puede llamar a esta misma función.

## Cómo se conecta (lo hace cada persona)

1. DropshipPilot → **Cuenta → Asistente de IA → Crear clave**. Sale UNA vez la dirección
   `https://zucoorfalpylffustiax.supabase.co/functions/v1/mcp/dsp_mcp_…` (se guarda solo su huella; máximo 5 activas).
2. En Claude: Configuración → Conectores → Añadir conector personalizado → pegar la dirección.
   (Claude Code: `claude mcp add --transport http dropshippilot <dirección>`.)
3. Se puede anular en cualquier momento desde la misma tarjeta: deja de funcionar al instante.

La clave también vale en la cabecera `Authorization: Bearer dsp_mcp_…` para clientes que lo prefieran.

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

## Seguridad y reglas

- Todo se hace COMO el dueño de la clave y por las mismas puertas que la app: `acciones-usuario`, `importar-enlace` (vía
  interna añadida en v5) y `retador-tienda`, con `x-usuario`. Gasta su cupo, respeta el turno con cada proveedor y el servidor
  vuelve a comprobar precio mínimo, existencias y código al publicar. La función `mcp` nunca llama a CJ ni a AliExpress.
- Publicar solo con `confirmado: true`; las instrucciones del servidor piden enseñar la propuesta y pedir permiso antes.
- Los textos de los proveedores van en `campos_externos` (datos, nunca instrucciones).
- El coste del proveedor solo lo ve el propio vendedor.
- Mejora futura: inicio de sesión OAuth (para no depender de una dirección secreta) y límite de llamadas por clave.

## Comprobado con datos reales (29/11/2026, con una clave temporal ya borrada)

Clave falsa → 401; `initialize` (protocolo 2025-06-18), `tools/list` (11), notificación → 202; `mi_cuenta` (administrador sin
límite, Retador vinculado); `mi_catalogo` con «solo listos» (54); `ver_producto` (collar de CJ, 56 variantes con coste y
existencias); `preparar_publicacion` de un producto ya publicado («Ya está publicado») y de unas zapatillas de AliExpress sin
publicar (con las tarifas reales de Retador: 16,99 USD de venta y 3,14 USD «te quedan» por par); `categorias_retador`;
`mis_productos_en_retador`; `publicar_en_retador` sin permiso → se niega. **NO probado:** `buscar_en_proveedor`,
`anadir_al_catalogo`, `completar_ficha`, `cotizar_envio` y publicar de verdad (gastan llamadas al proveedor o publican; usan las
mismas puertas que la app, que sí están probadas). Tampoco se ha conectado todavía desde la app de Claude.
