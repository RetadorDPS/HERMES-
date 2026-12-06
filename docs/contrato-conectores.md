# Contrato común de conectores de proveedor (Fase B, 05/12/2026)

Este documento fija **qué entrega cada conector de proveedor y en qué forma**, para que añadir un proveedor nuevo sea
cumplir este contrato y no construir un sistema suelto. El código del contrato está en
`supabase/functions/_compartido/conector.ts` (tipos y comprobaciones, sin depender de ningún proveedor) y las pruebas en
`tests/conectores/`.

## 1. Principios (no cambian)

- **Cada proveedor tiene sus propias funciones** (`cj-*` para CJ, `ali-*` para AliExpress; un proveedor nuevo tendrá las
  suyas, por ejemplo `bg-*`). El contrato dice QUÉ devuelven, no comparte su lógica. Un fallo o un corte de un proveedor
  nunca tumba a otro, y un cambio para uno nunca toca al otro.
- **Lo compartido solo recibe datos ya normalizados**: catálogo común (`CatalogItem` / `CatalogItemDetail`), publicar en
  Retador, precios, vigilancia y pedidos. La puerta central (`acciones-usuario`) solo decide a qué función llamar según el
  proveedor (`FUNCION_DE_PROVEEDOR`) y aplica cupo, turno y caché.
- **Nunca se inventa un dato.** Lo que el proveedor no da viaja como `null` (nunca un 0, «China» ni «envío gratis» por
  defecto). Las comprobaciones del contrato no rellenan ni arreglan nada: solo dicen qué incumple una respuesta.
- **Llamadas al proveedor en serie**, nunca dos a la vez contra el mismo (turno `tomar_turno_proveedor`), con el mínimo
  necesario. CJ ya congeló el acceso una vez y AliExpress corta con `AppApiCallLimit` si se le llama en paralelo.
- **Las claves del proveedor** viven solo como secretos de las funciones; los tokens de sesión, en tablas privadas.
- **El costo del proveedor** lo ve el vendedor de DropshipPilot (lo necesita para su margen), nunca el comprador final:
  no viaja a Retador ni a ninguna tienda.

## 2. Operaciones

Cada operación es una `accion` de la función del proveedor. Las que gastan llamadas o escriben en el catálogo solo se
aceptan por la **vía interna** (clave de servicio), desde la puerta central, `importar-enlace` o `monitor-proveedor`.

| Operación | `accion` | Devuelve | Quién la pide | CJ | AliExpress |
|---|---|---|---|---|---|
| Buscar | `buscar` | `RespuestaBusqueda` (no guarda nada) | `acciones-usuario` (`buscar_proveedor`) | verificada | verificada |
| Buscar por foto | `buscar_foto` | `RespuestaBusqueda` SIN precio (el de la foto es de oferta) | `acciones-usuario` (`buscar_proveedor_foto`) | no la ofrece (ver nota) | verificada |
| Importar por enlace | `importar` | ficha guardada en el catálogo común | `importar-enlace` | verificada | verificada |
| Ficha completa | `detalle` | `FichaNormalizada` guardada | `acciones-usuario` (`completar_ficha`) | verificada | verificada |
| Envío por país | `envio` | `FichaNormalizada.envio` | `acciones-usuario` (`cotizar_envio`) | verificada | verificada |
| Existencias | dentro de `detalle` y `refrescar` | `VarianteFicha.stock` | ficha y monitor | verificada | verificada |
| Vigilar precio y existencias | `refrescar` | cambios (`_compartido/cambios.ts`) | `monitor-proveedor` | verificada | verificada |
| Descarga masiva (solo administración) | `descargar`, `categorias` | filas del catálogo común | Administración | verificada | verificada |
| Pedido al proveedor | — | — | **Retador** | la hace Retador | la hace Retador |
| Pago al proveedor | — | — | **Retador** | la hace Retador | la hace Retador |
| Seguimiento | — | — | **Retador** | la hace Retador | la hace Retador |
| Cancelación y devolución | — | — | **Retador** | por verificar | por verificar |

«Verificada» = funciona hoy en producción con llamadas reales (ver `CLAUDE.md`, historial de versiones). La tabla
`ProveedorCapacidad` de la base guarda este mismo estado por proveedor y por operación (sección 7).

**Pedido, pago, seguimiento y cancelación los hace Retador**, que cobra al comprador y paga al proveedor (contratos 1.7 y
1.8 con Retador, `docs/contrato-retador.md` y `docs/contrato-pedidos.md`). DropshipPilot es el conector de CATÁLOGO; el
de COMPRA vive en Retador. Para que los dos lados hablen del mismo producto se usa el mismo identificador: `externalId`
del producto y `vid` / `sku` de la variante. La función `cj-pedido` y `compras-proveedor` siguen en el repositorio pero
están apagadas (0 usuarios en modo automático y ningún botón de compra).

## 3. Formas normalizadas

### 3.1 Resultado de búsqueda (`ResultadoBusqueda`)

| Campo | Tipo | Regla |
|---|---|---|
| `externalId` | texto | obligatorio; identificador del producto en el proveedor |
| `titulo` | texto | obligatorio |
| `imagen` | https o `null` | |
| `precioUsd` | número > 0 o `null` | lo que cobra la API del proveedor (no ofertas de su app) |
| `popularidad` | número ≥ 0 o `null` | AliExpress: vendidos; CJ: tiendas que lo listan |
| `valoracion` | 0 a 5 o `null` | opcional |
| `categoria` | texto o `null` | |
| `stock` | número ≥ 0 o `null` | `null` = desconocido; un 0 solo si el proveedor lo dice |
| `url` | https | ficha del producto en el proveedor |

La respuesta (`RespuestaBusqueda`) lleva `ok`, `buscado`, `pagina`, `total` (o `null`), `hayMas`, `resultados` sin
`externalId` repetidos y el número de llamadas reales hechas (`llamadasACj`, `llamadasAAliExpress`…).

### 3.2 Ficha (`FichaNormalizada`, columna `ficha` de `CatalogItemDetail`)

- `proveedor`, `pid`, `titulo`, `enlace` (https), `imagenes` (https), `precio {min, max, moneda: "USD"}`, `actualizado`.
- `variantes[]` (al menos una; **una ficha sin variantes no se guarda**): `vid`, `sku`, `nombre`, `precio` (> 0 o `null`),
  `stock[] {pais, total, cj?, fabrica?}`, `pesoGramos` (o `null`) y medidas si las hay.
  - El `sku` es el código que viaja a Retador: sin comillas, sin `<` `>`, sin caracteres de control y hasta 100 caracteres.
    Si el proveedor no da código se usa su identificador real de variante (AliExpress: `AE-` + `sku_id`).
  - Las existencias se cuentan por lugar; sin dato en ningún lugar = `null` (`existenciasVariante`).
- `envio`:
  - `porOrigen[paísDelAlmacén][paísDestino] = {opciones[], variante, actualizado, error?}`. Cada opción:
    `nombre`, `precio` (solo puede faltar si `gratis: true`; gratis cuenta como 0), `diasMin`, `diasMax`.
    **Lista vacía = ese almacén no envía a ese país** (así lo guarda CJ, que tiene varios almacenes).
  - `sinServicio[paísDestino] = {error, actualizado}`: el proveedor dijo que no envía a ese país (con el motivo real).
  - Se cotiza con la variante más barata **que tiene existencias**.
- `resenas {media (0 a 5), total}` cuando el proveedor las da.

### 3.3 Cambios del monitor (`refrescar`)

Lista de `Cambio` (`_compartido/cambios.ts`): subida o bajada de coste, agotado, stock bajo, variante nueva o retirada,
producto que el proveedor ya no devuelve. El monitor **nunca cambia precios por su cuenta** salvo el precio automático
que el vendedor activó, con sus frenos.

## 4. Errores

- Toda respuesta lleva `ok`. Si `ok` es `false`, lleva `error` en lenguaje de personas, sin datos internos.
- La puerta central añade `codigo`: `datos_invalidos`, `cuota` (límite del plan), `ocupado` (otra consulta en curso a ese
  proveedor), `proveedor` (el proveedor respondió con error) o `error_interno` (no respondió a tiempo).
- Si el proveedor falla, **el cupo gastado se devuelve** (`devolver_cuota`) y la pantalla lo dice.
- Un fallo de red o de límite del proveedor **nunca se guarda como «no envía»** (solo una respuesta real del proveedor).

## 5. Límites, caché e idempotencia

- **Cupo por plan** (`PlanLimite`, `UsoCuota`, `consumir_cuota`): búsquedas, fichas, cotizaciones e importaciones. El
  administrador y la marca «sin límite» no gastan.
- **Turno por proveedor** (`TurnoProveedor`): nunca dos consultas a la vez contra el mismo proveedor.
- **Caché**: una búsqueda repetida en 24 h sale de `BusquedaProveedor` sin llamar al proveedor ni gastar; una ficha de
  menos de 14 días y una cotización de menos de 7 se consideran al día.
- **Idempotencia**: importar dos veces el mismo enlace actualiza el mismo producto (`provider` + `externalId` únicos); un
  producto que ya tiene ficha solo actualiza popularidad y fecha al descargar (`_compartido/catalogo-guardar.ts`); los
  avisos de Retador no se repiten por `id`.
- **Tope diario provisional nuestro** por proveedor (`UsoProveedorDia.tope`: 3000 CJ y 6000 AliExpress). No es dato del
  proveedor: el tope real no se conoce (máximo medido 294 al día en CJ y 65 en AliExpress, un rechazo cada uno).

## 6. Auditoría

- `UsoProveedorDia`: llamadas reales y rechazos por proveedor y día (`sumar_llamadas_proveedor`).
- `SyncLog`: cada cambio que detecta el monitor y cada envío a Retador.
- Registro de funciones: si una búsqueda no cumple el contrato, `acciones-usuario` anota `contrato_conector` con los
  primeros problemas. **No cambia nada de lo que se responde**: sirve para detectar que un proveedor cambió su API.

## 7. Tabla de proveedores y capacidades

- `Proveedor`: código, nombre, web, si está activo (tiene conector funcionando), tipo (catálogo, servicio de datos,
  agente…), prioridad y notas. Hoy activos: CJ y AliExpress. Los otros 17 del registro de Daniel
  (`docs/proveedores-registro-y-plan.md`) están inactivos.
- `ProveedorCapacidad`: por proveedor y operación, estado `verificada`, `por_verificar` o `no_tiene`, quién la hace
  (DropshipPilot o Retador), fecha de verificación y nota. **«Verificada» solo cuando se probó con la API oficial y
  credenciales reales**; todo lo que dice el registro y no se ha probado queda «por verificar».
- Solo el administrador las lee y escribe (no tienen datos para vendedores).

## 8. Cómo se añade un proveedor nuevo

1. Credenciales como secretos de la función (nunca en el repositorio ni en el chat).
2. Función propia `<codigo>-catalogo` con las acciones `buscar`, `importar`, `detalle`, `envio` y `refrescar`, que
   devuelvan las formas de la sección 3. Pruebas con respuestas reales guardadas (como `tests/conectores/datos-reales.json`)
   y `problemasBusqueda` / `problemasFicha` sin problemas.
3. Añadirla a `FUNCION_DE_PROVEEDOR` en la puerta central y a `importar-enlace` y `monitor-proveedor`. Nada más de lo
   compartido cambia.
4. Marcar sus capacidades en `ProveedorCapacidad` a medida que se verifican, y `activo` cuando la cadena completa
   (catálogo → publicar → vigilar) funcione. El pedido lo hace Retador: hay que acordarlo con Retador antes.
5. Probar en serie y con el mínimo de llamadas; comprobar que CJ y AliExpress siguen igual.

## 9. Lo que se comprobó al escribir este contrato (05/12/2026, sin llamar a ningún proveedor)

- Las 189 fichas reales de la base (141 de AliExpress y 48 de CJ; 3154 variantes y 1351 opciones de envío) cumplen el
  contrato. Lo único distinto fue la lista vacía de CJ por almacén (154 casos en 12 productos), que es correcta y toda la
  app ya la lee así: el contrato la admite y CJ no se tocó.
- Las 468 respuestas reales de búsqueda de AliExpress guardadas en caché cumplen el contrato. De CJ no había búsquedas en
  caché; sus 1235 productos del catálogo tienen enlace y foto https y coste mayor que 0.
- Pruebas automáticas: `tests/conectores/contrato.test.ts` con 4 fichas y 2 resultados reales.
- Después de desplegar `acciones-usuario` v13, una búsqueda real nueva en AliExpress por el asistente de Retador
  («lámpara de escritorio led»: 29 920 resultados, 20 recibidos) pasó sin ningún aviso `contrato_conector` en el registro.
  La misma búsqueda en CJ falló primero porque CJ había desactivado el acceso a su API; Daniel lo reactivó el mismo día
  y la búsqueda real en CJ («lamp escritorio led»: 676 resultados, 24 recibidos, uno ya en el catálogo) pasó también sin
  ningún aviso `contrato_conector`. Los dos proveedores quedan comprobados con el contrato en vivo.

## 10. Buscar por foto (05/12/2026, v92)

- AliExpress: `aliexpress.ds.image.search` con la cuenta autorizada. La foto va como archivo (`image_file_bytes`, formulario
  multipart, fuera de la firma) y pide `shpt_to` (país, se usa EE. UU.). Probado de verdad con una función de sonda temporal
  (ya desactivada): sin foto → «falta `shpt_to`»; con la foto de un producto de AliExpress → 10 resultados del mismo tipo y el
  primero era ESE producto (misma foto, título y coste real 3,79 USD) pero con otro número (3256808720520789 en vez de
  1005008906835541); `ds.product.get` acepta ese número igual. Con la foto de un producto de CJ (67 KB) → 10 enfriadores de aire
  parecidos. Devuelve 10 resultados aunque se pidan 20 y no tiene páginas.
- El precio que da es de OFERTA (1,09 USD con un coste real de 3,79): por eso `buscar_foto` devuelve `precioUsd: null` y el coste
  real sale de la ficha al añadir. «Ya en el catálogo» se detecta por el número o por la foto principal (mismo archivo `/kf/…`).
- La documentación oficial no se pudo abrir desde el entorno de trabajo (red cerrada a esas páginas); lo de arriba es lo que
  respondió la API de verdad. El límite de 100 KB de la foto viene de un resumen de la documentación, no se ha probado más
  grande: el navegador reduce la foto por debajo de 95 KB.
- CJ: en su web y su aplicación se busca por foto, pero en lo que se pudo ver de su API solo se busca por palabra. No se
  probó a ciegas contra CJ (ya congeló el acceso dos veces). Mientras CJ no la ofrezca, la búsqueda por foto es solo de AliExpress.

## 11. Método de envío: código y seguimiento (06/12/2026, v94)

Cada opción de envío de la ficha puede llevar `codigo` (el método en el proveedor, para crear el pedido con él: AliExpress
`code`, CJ `logisticName`) y `seguimiento` (booleano, solo si el proveedor lo informa). `ali-catalogo` v27 los guarda; las
fichas anteriores se rellenaron desde la respuesta original guardada en `raw` (157 de 182 opciones; las otras 25 no estaban en
esa respuesta y se quedan sin código). Si el proveedor dice «envío gratis», el precio es 0 aunque traiga otro número. Qué
métodos se ofrecen al comprador lo decide `_compartido/opciones-envio.ts` (ver `docs/contrato-retador.md`, ampliación v94).
