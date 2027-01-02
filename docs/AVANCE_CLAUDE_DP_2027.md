# Avance de Claude DP (2027)

Una entrada por entrega, la más reciente arriba. Misión: [COORDINACION_TRES_CLAUDE_2027.md](COORDINACION_TRES_CLAUDE_2027.md).

## DP4 · Compatibilidad dormida con los planes 2027 — TERMINADA (01/01/2027, 15:13–15:31 UTC)

Orden: [ORDEN_FINAL_COMPATIBILIDAD_DP_2027.md](ORDEN_FINAL_COMPATIBILIDAD_DP_2027.md). Los cinco actos se hicieron por separado. **No cambia
nada para nadie:** ni planes, ni límites, ni precios, ni cobros. La app sigue en **v98**.

| Acto | Estado | Versión real | Marcha atrás |
|---|---|---|---|
| **B1** oferta 2027 apagada | APLICADO 15:13 y 15:16 | `20270101151307_planes_2027_enum`, `20270101151637_planes_2027_oferta` | `900_marcha_atras.sql`, apartado B1 |
| **B2** reserva de productos activos | APLICADO 15:19 | `20270101151914_reserva_productos_activos` | `900_marcha_atras.sql`, apartado B2 (antes que B1) |
| **B3** `acciones-usuario` | DESPLEGADA 15:20 | v16 → **v17** | Commit `a9b280430fb1808bbbcbd0c0332c8e5480604ff3` |
| **B4** `retador-tienda` | DESPLEGADA 15:21 | v24 → **v25** | Commit `d2484cacaee784939685582cbcf2b13354b71dd3` |
| **B5** `monitor-proveedor` | DESPLEGADA 15:21 | v6 → **v7** | Commit `d2484cacaee784939685582cbcf2b13354b71dd3` |

Las tres funciones salen del commit de `main` `eaafc49ec53e9c89ed2d7bbd589ef9d984a0b11c`. Para volver atrás se despliega el `index.ts` de siempre
con el commit de la tabla. La medición tiene su propia marcha atrás (`901_…`) y no se toca al deshacer los planes.

**Comprobado en la base real**

- Las 5 cuentas son idénticas antes y después (misma huella de todas sus columnas): Prueba, plan propio, versión `legado`. Productos,
  `PlanLimite` y `PlanCapacidad`, también iguales.
- Función de cupo de antes contra la nueva, en una transacción deshecha: 500 consumos, 0 diferencias (138 negados por límite en las dos).
- Reserva de productos activos: las 5 cuentas sin tope y ninguna reserva escrita.
- Permisos: un visitante no lee nada; un usuario con sesión solo ve su cuenta y los límites públicos, y no puede cambiar su plan ni su versión,
  escribir la oferta, leer las reservas ni llamar a las funciones internas.

**Comprobado en las funciones reales**

- `acciones-usuario` y `retador-tienda`: 401 «Sesión no válida» sin sesión.
- Con la cuenta vinculada, por el asistente y solo leyendo: la cuenta conserva plan y derechos. Preparar un producto da lo mismo con la v24 y
  con la v25 (mínimo 16,52, propuesto 20,99, «te quedan» 4,76, envío exacto 1,99), con la configuración y las tarifas pedidas a Retador.
- `monitor-proveedor`: barrido ordinario de las 15:30 con la v7, sin provocarlo: 28 vigilados, `fueraDelPlan` 0, 0 fallos, 0 llamadas y los
  mismos niveles que con la v6 (1 urgente, 27 ociosos). No tocaba revisar ningún producto: la primera revisión real con la v7 es hacia las 16:20 UTC.
- `pedidos-barrido` de las 15:30 llamó a la `retador-tienda` nueva para las 3 tiendas: 3 respuestas correctas, 0 errores.

**Comparación con lo que estaba desplegado** (`tests/despliegue/`): se ejecutan la función publicada antes y la nueva con las mismas peticiones y
se comparan respuesta, cupo, llamadas y escrituras, con Postgres local y proveedores y Retador simulados. Cubre Prueba, Starter, Pro, A medida, sin
límite, administrador, plan propio y conjunto, nombre y versión desconocidos y rechazos. **158 de 158** pruebas de la rama correctas.

**Corregido antes de aplicar**

- En esta base las tablas nuevas nacen con todos los permisos abiertos. La oferta los cierra ahora, con una prueba que lo exige.
- **La oferta tiene dos llaves.** Aunque Retador anuncie `oferta_version`, DP no la aplica mientras su llave (`PlanOfertaActivacion`) esté
  apagada. Tiene un modo de prueba para cuentas concretas. Abrirla necesita permiso de Daniel.
- Un nombre de plan desconocido ya no baja la cuenta a Prueba. Una versión desconocida tampoco cambia nada.
- La tienda pide siempre la configuración a Retador, como antes. Se quitó la memoria de 5 minutos que había en la rama.
- El vigilante agrupaba por cuenta y eso podía cambiar el orden de revisión. Ahora conserva el orden de antes.

**Medición de proveedores (solo lectura)**

- AliExpress, primera fila real a las 15:20 UTC: 1 llamada del vigilante (`aliexpress.ds.product.get`, correcta, 1.583 ms). El contador antiguo subió también 1 (de 16 a 17): coinciden.
- CJ no ha tenido tráfico desde el despliegue de la medición (14:41 UTC): **sin evidencia de filas todavía**. Su próxima revisión ordinaria es hacia las 22:20–22:40 UTC.
- El 01/01 es un día parcial: el contador antiguo suma también lo anterior a las 14:41.
- `CuentaProveedorEstado` sigue vacía: solo guarda el dato oficial de CJ.
- La semana completa va del 02/01 al 08/01 UTC y se consulta **desde el 09/01**. El 08/01 todavía es una ventana parcial.

**Sin comprobar por el cambio de conector (anotado el 02/01/2027)**

El conector ya era el de Retador cuando tocaba mirar estas dos cosas, así que **no se sabe si salieron bien**:

- La primera revisión real de un producto con el vigilante v7 (16:20 UTC del 01/01).
- Las primeras filas de CJ en la medición y su dato oficial de cuota (22:20–22:40 UTC del 01/01).

Consulta preparada, solo de lectura: `docs/consultas/comprobacion-pendiente-dp4.sql`. Se ejecuta la próxima vez que se conecte DropshipPilot, como tarde
con el resumen del 09/01. Si el vigilante fallara, se vuelve a la v6; si fallara CJ, a la v20 (commits en la tabla y en DP2).

**No comprobado:** publicar un producto de verdad, un pedido real, la oferta 2027 encendida y las pantallas con sesión real.

**No hecho, fuera de la orden:** A5, A6, tareas y borrados (004), cron, cuota conjunta, cobros, IA y cambios en Retador.

## DP3 · Contrato del plan conjunto y cierre — TERMINADO (01/01/2027, 14:50 UTC)

- **Contrato compartido:** `docs/contratos/plan-conjunto-2027.json`: campos, orden de activación, precios, capacidades, comisión y 13 casos de
  prueba. Claude B puede usarlo tal cual. La prueba obliga a que contrato, pantalla y límites preparados para la base digan lo mismo.
- **Fallo encontrado y corregido (desplegado después, en DP4):** con un plan conjunto y un nombre de plan desconocido, `retador-tienda` dejaba la
  cuenta en Prueba. Hoy no afecta a nadie, porque Retador solo manda gratis, pro y premium. **Retador no debe anunciar `starter` ni
  `oferta_version` hasta que Daniel autorice la activación** (DP ya está preparado, ver DP4).
- **Comisión:** la manda siempre Retador en `dropship-config`. Una prueba impide que las cuentas lean el número de la propuesta. Con 20/15/12/10 %,
  de un margen de 20 USD el vendedor conserva 16, 17, 17,60 y 18 USD.
- **Compatibilidad:** el contrato de hoy (Gratis → Prueba, Pro → Starter, Premium → Pro) da el mismo resultado que antes.
- **Cuota compartida:** contrato reescrito con sus seis operaciones, `resolverIncierta` incluida.
- **Pruebas:** 134 de 134 en la rama (`npx tsx --test tests/**/*.test.ts`); tipos limpios. Con Postgres local y datos de ejemplo, no en producción.
- **Depende solo de Retador:** activar planes y comisión, abrir las plantillas a todos, autoridad de cuota persistente, confirmar la cuenta de
  CJ, cuota de AliExpress, aviso `pedido_nuevo`, licencias, pagos e IA.

## DP2 · Medición pasiva de proveedores — DESPLEGADA (01/01/2027, 14:39–14:41 UTC)

- **Alcance:** actos A3 y A4. A6 (`importar-enlace`, `mcp`) **no ha hecho falta**: el origen se deduce de la acción cuando es inequívoca.
- **Proyecto:** DropshipPilot (`zucoorfalpylffustiax`), comprobado antes de tocar nada.
- **Migración aplicada:** `20270101143938_registro_llamadas_proveedor.sql` (dos tablas y una función; nada más).
- **Funciones:** `cj-catalogo` v20 → **v21** y `ali-catalogo` v29 → **v30**, desde el commit de `main` `e748dafb`.
- **Permisos comprobados en la base real:** seguridad por filas activa; un visitante no lee; un usuario con sesión no puede escribir ni llamar
  a la función, y solo el administrador ve filas; solo el servidor escribe. Las 5 cuentas y sus planes siguen igual.
- **Arranque comprobado:** las dos responden 401 «Sesión no válida» a una llamada sin sesión, sin tocar al proveedor.
- **Diferencia con lo desplegado antes:** solo añade líneas de medición; las respuestas no cambian. Se guarda después de responder.
- **Marcha atrás:** volver a desplegar el `index.ts` de una línea con el commit
  `a9b280430fb1808bbbcbd0c0332c8e5480604ff3` (v20 y v29). Las tablas pueden quedarse: nadie más las usa.
- **Primeras filas:** ver el apartado «Primeras mediciones».

### Cobertura y límites de la medición

| Se mide | No se mide (todavía) |
|---|---|
| Toda llamada de `cj-catalogo` y `ali-catalogo`: buscar, foto, ficha, envío, vigilancia, importar, descargas de administración, token y reintentos, también si fallan por red | `ali-callback` (autorizar la cuenta), `cj-pedido` (sin uso) y las fotos de `imagen-proveedor` (no gastan cuota) |
| Puntos de CJ **estimados** con su tabla pública, y aparte el dato **oficial** de la cuenta cuando CJ lo manda en su respuesta | La cuota de AliExpress: no la publica. Un máximo histórico no es un límite |
| Origen seguro: vigilante (`refrescar`), importar, vendedor (`buscar`, `buscar_foto`) y administración | Quién pide `detalle`, `envio` y `envio_variantes` (vendedor o vigilante): salía como «otro». Desde DP4 (v17 y v7) esas dos funciones mandan el origen. «Vendedor» incluye lo que pide por el asistente |
| | Lo que gasta Retador con la misma cuenta de CJ: lo mide Retador |

### Resumen a los siete días (solo lectura; ejecutar desde el 09/01/2027 UTC)

`docs/consultas/medicion-proveedores-7-dias.sql`

## DP1 · Página de planes 2027 — PUBLICADA en v98 (01/01/2027, 14:38 UTC)

- **Enlace:** https://retadordps.github.io/HERMES-/planes/
- **Commit en `main`:** `d24ab48` (antes: `8715c32`, v97). Publicación de GitHub Pages y comprobaciones automáticas: correctas.
- **Contenido:** Retador, DropshipPilot y las dos; mensual y anual; claro y oscuro. Todo a la vista: se han quitado «Ver más», la tabla
  plegada y «Qué rige hoy» plegado. Comisión 20/15/12/10 % al lado de lo que conserva el vendedor (80/85/88/90 %), con su base. DropshipPilot
  solo no habla de comisión.
- **Hallazgo:** hoy las plantillas de Retador son solo de Pro y Premium. La página lo dice y marca «para todos» como novedad de la oferta.
- **No cambia:** registro, «Elige tu plan», Facturación, planes vigentes, cuentas, cobros ni funciones. Sin botones de contratar.
- **Pruebas antes de publicar:** 69 de 69 en `main`; tipos limpios; construcción igual que GitHub. En navegador, 48 estados (360, 390, 412 y
  1366 px × claro y oscuro × 3 selectores × mensual y anual): 0 fallos de precio, capacidad, comisión, desbordes, textos ocultos o botones
  de pago. Capturas en `docs/capturas/planes-2027/`.
- **Comprobada en la dirección REAL** (01/01/2027, tras publicarse): los mismos 48 estados, 0 fallos; la portada dice v98 y catálogo, entrada, «Elige
  tu plan» y Facturación responden bien. Las capturas son de la página real.
- **Marcha atrás:** `git revert d24ab48` en `main`.
