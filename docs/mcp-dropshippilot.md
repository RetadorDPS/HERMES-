# Herramientas de DropshipPilot para el MCP de Retador (un solo MCP)

Estado: **función `mcp` v3 desplegada el 29/11/2026 (v87)** (v2 en v86). Fuente en `supabase/functions/mcp/index.ts`; se empaqueta con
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

## Herramientas (15)

El asistente hace lo mismo que el vendedor en la app, sin abrirla: desde un enlace (que le da la persona o que encuentra) o
desde el catálogo, revisa variantes y precios, ajusta lo que pida la persona y lo deja publicado y listo para vender.

| Herramienta | Qué hace | Gasta |
|---|---|---|
| `mi_cuenta` | Plan, lo que queda (hoy y en el periodo), «a la vez», Retador vinculado | nada |
| `buscar_en_proveedor` | Busca en AliExpress o CJ por palabras (en español) | 1 búsqueda (repetida en 24 h no gasta) |
| `buscar_por_foto` | (v94) Busca en AliExpress productos parecidos a una foto del chat: la «ref» `f:…` o la miniatura de Retador; solo descarga de la carpeta del propio vendedor en el almacén de Retador (`product-images/<vendedor_id>/c-<id>-thumb.jpg`, `mcp/fotos.ts`); resultados sin coste (el de la foto es de oferta) | 1 búsqueda (la misma foto en 24 h no gasta) |
| `mi_catalogo` | Lista el catálogo con filtros (texto, categoría sencilla, proveedor, solo listos) | nada |
| `ver_producto` | Ficha: variantes con coste y existencias, peso, envío por país, países sin envío | nada |
| `anadir_al_catalogo` | Trae un producto por su enlace con ficha y envío a EE. UU. | 1 «añadir» (al día no gasta) |
| `completar_ficha` | Pide al proveedor la ficha | 1 ficha (si falla se devuelve) |
| `cotizar_envio` | Envío a los países pedidos (CU se calcula con EE. UU.) | 1 por país nuevo |
| `categorias_retador` | Categorías válidas de Retador | nada |
| `preparar_publicacion` | Todas las variantes publicables con mínimo, propuesto y «te quedan», las que no y por qué, categoría sugerida | nada |
| `publicar_en_retador` | Publica la propuesta o lo elegido (variantes, precios, título, descripción, categoría, envío incluido, precio automático); exige `confirmado` | nada |
| `mis_productos_en_retador` | Lo publicado con `producto_tienda_id`, variantes, envío incluido y precio automático | nada |
| `editar_producto_en_retador` | Precios, pausar/reactivar, título, descripción, envío incluido, reenviar envío u opiniones; exige `confirmado` | nada |
| `precio_automatico` | Vista previa y después encender (con `confirmado`), o apagar | nada |
| `eliminar_de_retador` | Elimina de Retador (no se deshace); exige `confirmado` | nada |

## Seguridad

- Solo atiende llamadas firmadas por el servidor de Retador (secreto en el almacén de la base, nunca en el código).
- Actúa como el vendedor vinculado y por las mismas puertas que la app (`acciones-usuario`, `importar-enlace` v5,
  `retador-tienda`, vía interna con `x-usuario`); nunca llama directamente a CJ ni a AliExpress.
- Publicar exige `confirmado: true`; los textos de proveedor van en `campos_externos`; el coste solo lo ve el vendedor.

## Comprobado con datos reales (29/11/2026)

v87 (`mcp` v3, `retador-tienda` v18), firmando con el secreto real calculado dentro de la base: `tools/list` (14),
`mis_productos_en_retador` de Daniel (zapatillas pausadas con sus variantes, precio automático encendido),
`eliminar_de_retador` sin permiso → se niega sin tocar nada, `preparar_publicacion` de un cepillo de CJ con las tarifas reales
(52 variantes publicables, mínimo 3,84 USD, propuesto 3,99, «te quedan» 0,71, envío a EE. UU. 7,54 y a Cuba 8,40), y la misma
propuesta otra vez tras desplegar `retador-tienda` v18 (arranca bien; sin sesión → 401). En v86: `mi_cuenta`, vendedor sin
vincular → «conecta DropshipPilot», firma falsa → 401. **NO probado** (gastan llamadas al proveedor o cambian la tienda real):
buscar, añadir, completar ficha, cotizar, publicar, editar, precio automático y eliminar desde el asistente (usan las mismas
puertas que la app), ni el peso por variante ni el envío incluido al editar contra el Retador real, ni nada desde el MCP de
Retador (falta que Retador lo construya).

## v94 (06/12/2026): buscar por foto y métodos de envío

- `buscar_por_foto` (función `mcp` v8): probado de verdad firmando como Retador con una foto subida a Retador con
  `retador_importar_fotos_url` (la de la lámpara 3256811555154868): 10 lámparas y marcos de embarazo parecidos, uno marcado
  «ya en el catálogo». La ruta de las fotos de Retador (`product-images/<vendedor_id>/c-<id>-thumb.jpg` y `c-<id>.jpg`) se
  comprobó con esa foto; NO es un contrato escrito de Retador (se le pide que la mantenga o avise). Retador relee `tools/list`
  cada hora, así que la herramienta le aparece sola como `dropship_buscar_por_foto`.
- `ver_producto` y `cotizar_envio` devuelven en `metodos` los métodos de envío que compensan (regla de
  `_compartido/opciones-envio.ts`); `preparar_publicacion` avisa con `envio_aproximado_en` cuando el envío se cotizó con una
  variante más de un 20 % más ligera.
- Al comprador el envío incluido se le llama «Envío gratis», nunca «incluido en el precio» (instrucciones del servidor).
