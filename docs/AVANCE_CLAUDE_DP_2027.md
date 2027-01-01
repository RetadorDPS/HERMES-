# Avance de Claude DP (2027)

Una entrada por entrega, la más reciente arriba. Misión: [COORDINACION_TRES_CLAUDE_2027.md](COORDINACION_TRES_CLAUDE_2027.md).

## DP3 · Contrato del plan conjunto y cierre — TERMINADO (01/01/2027, 14:50 UTC)

- **Contrato compartido:** `docs/contratos/plan-conjunto-2027.json`: campos, orden de activación, precios, capacidades, comisión y 13 casos de
  prueba. Claude B puede usarlo tal cual. La prueba obliga a que contrato, pantalla y límites preparados para la base digan lo mismo.
- **Fallo encontrado y corregido (en la rama, sin desplegar):** con un plan conjunto y un nombre de plan desconocido, `retador-tienda` dejaba la
  cuenta en Prueba. Hoy no afecta a nadie, porque Retador solo manda gratis, pro y premium. **Retador no debe anunciar `starter` ni
  `oferta_version` hasta que DP despliegue `retador-tienda`.**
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
| Origen seguro: vigilante (`refrescar`), importar, vendedor (`buscar`, `buscar_foto`) y administración | Quién pide `detalle`, `envio` y `envio_variantes` (vendedor o vigilante): sale como «otro». Se resuelve al desplegar `acciones-usuario` y `monitor-proveedor`, hoy sin autorizar. «Vendedor» incluye lo que pide por el asistente |
| | Lo que gasta Retador con la misma cuenta de CJ: lo mide Retador |

### Resumen a los siete días (solo lectura; repetir desde el 08/01/2027)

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
