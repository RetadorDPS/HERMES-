# DropshipPilot · Auditoría económica y técnica (01/01/2027)

**Qué es:** la auditoría de solo lectura que pide `docs/ECONOMIA_CONJUNTA_2027.md` (apartado 5), hecha por Claude en la sesión de
DropshipPilot. **No es una factura ni un precio vigente.** No se ha cambiado nada en producción: no se ha ejecutado SQL de escritura,
desplegado, comprado ni llamado a CJ o AliExpress (cero llamadas a proveedores en esta auditoría).

Cada dato lleva una etiqueta:

- **[MEDIDO]**: leído hoy en una base o un registro real (se dice cuál).
- **[MEDIDO ANTES]**: medido con datos reales en una fecha anterior, en esta misma línea de trabajo (se dice la fecha); puede haber cambiado.
- **[CÓDIGO]**: lo que hace el programa publicado (v97, commit `ad620a8`), comprobado leyendo el código; no es una medición de uso.
- **[PÚBLICO]**: tarifa o regla publicada por el proveedor, leída hoy con la búsqueda web (las páginas oficiales están bloqueadas en
  esta red). Hay que confirmarla en la cuenta.
- **[ESTIMADO]**: cálculo propio con supuestos que se dicen. No es un dato.
- **[NO VERIFICADO]**: no se pudo comprobar. Queda como bloqueo.

---

## 0. Resumen (lo importante en 12 líneas)

1. **Bloqueo principal:** en esta sesión el conector de Supabase solo ve la organización de Retador (producción y staging). El proyecto de
   DropshipPilot (`zucoorfalpylffustiax`) está en OTRA organización y devuelve «sin permiso». **La factura, el plan de Supabase, el
   tamaño de la base y la lista de usuarios de DropshipPilot no se han podido medir hoy.** Hace falta que Daniel vuelva a conectar ese
   proyecto o mande capturas de *Billing → Usage*.
2. **La web cuesta 0:** la app se publica como web estática en GitHub Pages (repositorio público) y habla con Supabase desde el navegador. **[CÓDIGO]**
3. **Uso real hoy (visto desde Retador) [MEDIDO]:** 4 vendedores con DropshipPilot vinculado, 3 lo usaron en los últimos 30 días, 2 tienen
   productos publicados, 28 productos publicados desde DropshipPilot (26 activos) y **0 pedidos**.
4. **El dinero no es el límite. El límite son los puntos de CJ.** La infraestructura cuesta céntimos por usuario. En cambio, CJ da
   **50.000 puntos al día por cuenta** [MEDIDO en Retador y PÚBLICO], y cada página de búsqueda cuesta 50 puntos y casi todo lo demás 10.
5. **Retador y DropshipPilot gastan, casi seguro, los mismos puntos de CJ** [MEDIDO + deducido]: el contador de CJ que guarda Retador
   sube entre dos llamadas de Retador sin que Retador llame (ejemplo real: de 60 a 190 puntos entre las 17:46 y las 20:32 UTC del
   06/12/2026). Falta la prueba definitiva (comparar la cuenta en `/setting/get` desde los dos lados).
6. **AliExpress: misma aplicación para las dos apps** [CÓDIGO: la autorización vuelve por la dirección de Retador, «la app compartida»].
   Su cupo diario **no se conoce** [NO VERIFICADO]: solo está en el panel de AliExpress.
7. **Nunca se ha pasado del 11 % del cupo diario de CJ** [MEDIDO]: el máximo que ha reportado CJ en un día es 5.490 de 50.000 puntos.
8. **Con los límites del documento conjunto no caben 1.000 usuarios activos** en una cuenta de CJ [ESTIMADO]: harían falta entre el
   106 % y el 174 % de los puntos del mes (según el % de pago). Con límites ajustados (apartado 5.4) caben entre ~1.000 (10 % de pago) y ~3.500 (2 % de pago).
9. **Los precios propuestos (7,99 / 14,99 / 29,99 USD) son rentables** [ESTIMADO]: la aportación antes de soporte e impuestos es de
   ~537 USD/mes con 1.000 activos y un 5 % de pago. Lo que no es sostenible son algunas capacidades (búsquedas con muchas páginas,
   vigilancia de 150 productos en Premium, 30 búsquedas con 2 páginas en Gratis).
10. **Desperdicio medido:** 10.708 consultas de «pedidos» a Retador desde el 26/10/2026 con 0 pedidos (unas 160 al día). Además hay
    2.181 consultas de configuración y 2.001 de estado [MEDIDO].
11. **Lo que más puntos consume a escala** [CÓDIGO + ESTIMADO]: las páginas de búsqueda (solo la primera gasta cupo del usuario, pero
    cada página cuesta 50 puntos de CJ) y la vigilancia diaria de productos que no se venden.
12. **Antes de fijar precios definitivos** hay que hacer 5 comprobaciones (apartado 6). Ninguna necesita comprar nada ni hacer pruebas
    masivas.

---

## 1. Qué se pudo consultar y qué no

| Fuente | Acceso hoy | Qué se sacó |
|---|---|---|
| Base de DropshipPilot (`zucoorfalpylffustiax`) | **Denegado** («You do not have permission»): está en otra organización | Nada nuevo. Se usan mediciones anteriores con su fecha |
| Facturación de la organización de DropshipPilot | **Denegado** | Nada |
| Base de Retador producción (`qsxtjuhueqdxoduyroli`), solo lectura | Sí | Vínculos, uso de la API de dropship, pedidos, productos publicados desde DP, registro de puntos de CJ |
| Organización de Retador | Sí | Plan **Pro** (`tier_pro`) |
| Código de DropshipPilot v97 (`ad620a8`) | Sí | Coste de cada operación, tareas automáticas, límites por plan |
| Código de Retador (`fab0c0d`, 01/01/2027) | Sí (lectura) | Cómo registra la cuota de CJ y cómo cotiza al comprador |
| Asistente (MCP de Retador → DropshipPilot) | Sí, sin gastar nada | `mi_cuenta` de Daniel: plan TRIAL con marca «sin límite» |
| Páginas oficiales (Supabase, CJ, AliExpress) | **Bloqueadas por la red de esta sesión** (Daniel no autorizó abrirlas) | Tarifas leídas con la búsqueda web: confirmarlas en las cuentas |
| Panel de AliExpress y panel de CJ | No (necesitan la sesión de Daniel) | Nada |

No se han leído ni copiado tokens, claves, correos ni datos personales. Las tablas de tokens de Retador solo se contaron.

---

## 2. Infraestructura y gastos

### 2.1 Lo que se paga y lo que es gratis

| Recurso | Situación | Etiqueta |
|---|---|---|
| Web (pantallas) | GitHub Pages desde un repositorio público (`.github/workflows/pages.yml`): **0 USD** | [CÓDIGO] |
| Servidor propio (Next.js) | **No está publicado.** La «app completa» del repositorio no corre en ningún sitio: 0 USD | [CÓDIGO] |
| Supabase de DropshipPilot (base, 17 funciones, tareas programadas) | Organización distinta de Retador. **Plan y factura desconocidos** | [NO VERIFICADO] |
| Supabase de Retador | Organización «retadormarketplace», plan **Pro** | [MEDIDO] |
| APIs de CJ y AliExpress | Sin precio por llamada. El coste es la **cuota** (puntos o llamadas) | [PÚBLICO] |
| Cobros de planes de DropshipPilot solo | **No activos** («Muy pronto»); los planes conjuntos los cobra Retador | [CÓDIGO] |
| IA para clientes | No hay gasto: el asistente corre en el Claude o ChatGPT del propio vendedor (MCP de Retador) | [CÓDIGO] |

**Tarifas públicas de Supabase [PÚBLICO, confirmar en la cuenta]:**

- **Gratis:** 500 MB de base por proyecto, 5 GB de transferencia y 500.000 llamadas a funciones al mes. Un proyecto se pausa tras una
  semana sin actividad. Como mucho 2 proyectos activos.
- **Pro:** desde 25 USD/mes, con 8 GB de disco, 250 GB de transferencia y 2 millones de llamadas a funciones (después, 2 USD por
  millón). Incluye 10 USD de crédito de cómputo (un proyecto Micro). Cada proyecto más cuesta desde 10 USD/mes.

**Consecuencia práctica [ESTIMADO]:**

- Si DropshipPilot pasara a la organización de Retador, costaría unos **10 USD/mes más** (un proyecto Micro más).
- Si sigue en su propia organización con plan Pro: **25 USD/mes**.
- Si está en el plan Gratis: **0 USD**, pero sin copias diarias de la base y con los topes de arriba.

**Hay que saber cuál de las tres es** (apartado 6).

### 2.2 Tareas automáticas y llamadas a funciones

| Tarea | Frecuencia | Qué hace | Etiqueta |
|---|---|---|---|
| `monitor-proveedor` | cada 10 min (144 al día), como mucho 6 productos por vuelta | Revisa precio y existencias de lo publicado y sincroniza con Retador | [CÓDIGO: migración `20261103000100`] |
| `pedidos-barrido` | cada 30 min (48 al día), una consulta a Retador por tienda | Busca pedidos nuevos | [CÓDIGO: `20261104000100`] |
| `imagen-proveedor` | cada foto que se ve | Sirve la foto del proveedor (caché de 30 días en el navegador; **no se guardan fotos**) | [CÓDIGO] |

Uso medido desde Retador (llamadas que DropshipPilot le hace), `dropship.auditoria` [MEDIDO]:

| Acción | Llamadas | Periodo |
|---|---:|---|
| pedidos | **10.708** | 26/10/2026 – 01/01/2027 (~160 al día) |
| config | 2.181 | 20/10/2026 – 01/01/2027 |
| estado | 2.001 | 20/10/2026 – 01/01/2027 |
| actualizar | 780 (+2 con error) | 20/10/2026 – 01/01/2027 |
| publicar (preparar + terminar) | 46 + 46 | hasta el 12/12/2026 |
| retirar / eliminar / finanzas | 11 / 3 / 1 | — |

El asistente (`dropship_asistente` en `private.mcp_auditoria` de Retador): **126 llamadas, 1 usuario**, desde el 01/12/2026. Tarda de
media 5,7 s y 17 s en el 95 % de los casos [MEDIDO].

**Llamadas a funciones de DropshipPilot al mes [ESTIMADO con el código]:**

- Tareas programadas: unas 6.000 (4.320 del vigilante y 1.440 del barrido).
- Llamadas internas: unas 5.000 de pedidos a `retador-tienda`, más las revisiones y sincronizaciones.

Hoy son **~15.000–20.000 al mes**, sin contar las fotos. Es el 3–4 % del plan Gratis y menos del 1 % del Pro. Las fotos pueden ser la
mayor parte cuando haya muchos usuarios: cada foto vista es una llamada. Hoy no son un coste.

### 2.3 Almacenamiento, base y transferencia

- **Tamaño de la base de DropshipPilot:** [NO VERIFICADO hoy].
- **Últimos datos [MEDIDO ANTES]:** el catálogo común tenía 1.324 productos (28/11/2026). Las fichas completas eran 189, con 3.154
  variantes y 1.351 opciones de envío (05/12/2026). Las de AliExpress eran 144, con 2.417 variantes (06/12/2026). Había 468 búsquedas
  de AliExpress guardadas durante 24 h (05/12/2026).
- **Lo que más ocupa seguramente** es la respuesta cruda del proveedor que se guarda dentro de cada ficha (`raw`) [ESTIMADO, sin
  medir]. Sirvió para rellenar datos nuevos sin volver a llamar (v94 y v97). Se podría recortar a los campos que se usan.
- **Fotos:** no se copian. Se sirven desde el proveedor por `imagen-proveedor`. No ocupan almacenamiento, pero sí transferencia
  [CÓDIGO]. Como referencia: Retador mide 88 KB por foto de catálogo [MEDIDO en el documento conjunto].
- **Transferencia a escala [ESTIMADO]:** supongo 30 MB por usuario activo al mes (fotos en miniatura con caché y datos). Salen 3 GB con
  100 usuarios, 30 GB con 1.000, 150 GB con 5.000 y 300 GB con 10.000. Con 10.000 se pasaría unos 50 GB del plan Pro: unos 4,50 USD
  si el precio es de unos 0,09 USD por GB (confirmar la tarifa).

### 2.4 Usuarios

- **Cuentas de DropshipPilot registradas y activas:** [NO VERIFICADO hoy] (sin acceso a `User` ni a `auth.users` de DropshipPilot).
- **Vistos desde Retador [MEDIDO]:**
  - 4 vendedores vinculados, todos con su clave en vigor;
  - 3 la usaron en los últimos 30 días;
  - 2 tienen productos publicados, 28 en total (26 activos y 2 pausados);
  - 0 pedidos de dropshipping.
- **Consumo medio por usuario:** con 3 o 4 usuarios reales y uno de ellos administrador sin límites, **no hay una media que sirva**. Los
  cálculos del apartado 5 usan supuestos que se dicen en cada caso.

---

## 3. Proveedores

### 3.1 CJ Dropshipping

**Cuota [PÚBLICO y MEDIDO]:**

- CJ reparte **puntos al día por cuenta**: una base de **50.000 puntos** más 100 puntos por cada dólar gastado recientemente en pedidos.
  Se reinician cada día y se reponen cada minuto. Si se acaban, CJ rechaza las llamadas.
- El registro de Retador (`cj_quota_log`, lo que CJ devuelve en `pointsInfo`) dice **50.000 puntos de total diario** en todas las filas
  desde el 24/08/2026 [MEDIDO].

**Coste por llamada [PÚBLICO y MEDIDO en el registro de Retador]:**

| Llamada a CJ | Puntos |
|---|---:|
| `/product/listV2` (una página de búsqueda) | **50** (mediana medida 50) |
| `/product/query` (datos del producto) | **10** (mediana medida 10) |
| `/product/stock/getInventoryByPid` y `/product/stock/queryByVid` (existencias) | **10** (medida: 10 en 5 de 5) |
| `/product/variant/queryByVid` (variantes) | **10** (medida: 10 en 5 de 5) |
| `/logistic/freightCalculate` (envío) | **10** (mediana medida 10 en 595 filas) |
| Opiniones, categorías, `variant/query` por producto | no salen en la tabla pública (la tabla dice que lo que no sale no gasta) [NO VERIFICADO] |

**Velocidad (llamadas por segundo):**

- La documentación de autenticación dice 1 por segundo. La página de límites dice que CJ puede ajustarlo y que son como mucho 10 por
  segundo por dirección [PÚBLICO].
- **El valor real de la cuenta (`qpsLimit`) no se ha leído** [NO VERIFICADO]. Sale de `/setting/get`, y DropshipPilot no tiene esa
  acción: añadirla sería desplegar, y no se ha hecho.
- DropshipPilot ya llama siempre **de una en una** (un solo turno por proveedor) [CÓDIGO].

**¿Comparten cuota Retador y DropshipPilot?**

- **Casi seguro que sí** [MEDIDO + deducción]. CJ devuelve en cada respuesta los puntos usados hoy por la **cuenta**, y Retador los guarda.
- Entre dos llamadas seguidas de Retador el contador sube 10 (lo que cuesta su propia llamada). Pero entre llamadas separadas por horas
  sube mucho más sin que Retador haga nada:
  - 06/12/2026, de 60 a las 17:46 a 190 a las 20:32 UTC: 130 puntos ajenos a Retador, unas 13 llamadas;
  - 28/11/2026, de 500 a las 13:18 a 660 a las 18:18 UTC: 160 puntos ajenos.
- La única otra aplicación con la clave de CJ de Daniel es DropshipPilot (el vigilante llama a CJ cada 10 min), y el 05/12/2026 Daniel
  reactivó el acceso a la API en **su** cuenta de CJ para que volviera a funcionar DropshipPilot.
- **Falta la prueba definitiva:** leer `/setting/get` (una llamada) desde cada app y comparar el identificador de la cuenta.

**Consumo histórico:**

- **Máximo diario reportado por CJ: 5.490 puntos (11 % del cupo)** en toda la historia del registro (desde el 24/08/2026). En los
  últimos 30 días: 300 puntos como máximo, en 7 días con uso [MEDIDO].
- Lo más que ha llamado DropshipPilot a CJ en un día: **294 llamadas** (05/12/2026) [MEDIDO ANTES].
- **Aviso:** el registro de Retador tiene filas con el contador a 0 en medio de otras (se ve en el 28/11). El campo «puntos usados» que
  calcula Retador no es fiable para sumar; vale el máximo del día [MEDIDO].

**Freno propio de DropshipPilot:** 3.000 llamadas de CJ al día [CÓDIGO]. Son **30.000 puntos: el 60 % del cupo compartido**, sin contar
lo que gasta Retador con sus compradores. Se debería bajar y reservar una parte para pedidos y compradores (apartado 4.4).

### 3.2 AliExpress

- **Misma aplicación para las dos apps** [CÓDIGO]: la autorización de DropshipPilot vuelve por la dirección de retorno de Retador («única
  de la app compartida», v20). El límite de llamadas de AliExpress es **por aplicación y por método**, así que **el cupo se comparte**.
  Cada app tiene su propio permiso de la cuenta del vendedor.
- **Cupo diario y por segundo:** [NO VERIFICADO]. No está publicado de forma general. Páginas de terceros citan 500 o 1.500 llamadas al
  día según el nivel, datos que no sirven como prueba. Solo se ve en el panel de la app (open.aliexpress.com).
- **Medido:** como mucho **65 llamadas al día** desde DropshipPilot (05/12/2026) [MEDIDO ANTES]. Hubo algún rechazo suelto
  `AppApiCallLimit` al llamar en paralelo [MEDIDO ANTES], por eso todo va en serie.

### 3.3 Cuántas llamadas gasta cada operación (DropshipPilot v97)

| Operación del usuario | CJ (llamadas → puntos) | AliExpress (llamadas) | ¿Gasta cupo del plan del usuario? | Etiqueta |
|---|---|---|---|---|
| Buscar, página 1 | 1 → 50 | 1 (2 si busca un teléfono y la categoría devuelve pocos) | sí, 1 búsqueda | [CÓDIGO] |
| Buscar, páginas 2 a 15 («ver más») | 1 → **50 cada una** | 1 cada una | **no** | [CÓDIGO] |
| Repetir la misma búsqueda en 24 h | 0 | 0 | no | [CÓDIGO] |
| Buscar por foto | — (CJ no lo tiene) | 1 | sí, 1 búsqueda | [CÓDIGO] |
| Añadir un producto (importar) | 4–5 llamadas (datos, variantes, existencias, opiniones) + 1 envío por almacén → **~40–60** | 1–2 (ficha; repite 1 vez con otro país si no hay variantes) + 1 envío | sí, 1 importación | [CÓDIGO + PÚBLICO] |
| Completar o renovar la ficha (menos de 14 días: no llama) | ~4 → **~30–40** | 1–2 | sí, 1 ficha | [CÓDIGO] |
| Cotizar el envío de un producto | 1 por almacén × país → 10 cada uno | 1 por país | sí, 1 por país nuevo (menos de 7 días: no llama) | [CÓDIGO] |
| Envío exacto de variantes | 1 por grupo de variantes iguales × almacén × país | 1 por grupo × país | sí, 1 por grupo y país | [CÓDIGO] |
| Coste de N unidades | 1 por almacén (10) | 1 | 1 cotización si no está de las últimas 24 h | [CÓDIGO] |
| Vigilancia (cada vez que se revisa un producto) | 2 (variantes + existencias) → **20** | 1 | no | [CÓDIGO] |
| Mantenimiento de lo vigilado | ficha cada 14 días (~40) + 2 países de envío cada 5 días (20) | ídem | no | [CÓDIGO] |

**Coste de vigilar un producto de CJ [ESTIMADO con la tabla de arriba]:**

- Si no se vende (revisión cada 24 h): **~27 puntos al día** (20 + 40/14 + 20/5).
- Si se vende (cada 6 h): ~87.
- Si es urgente (cada hora): ~487.

Un mismo producto publicado por varios vendedores **se vigila una sola vez** [CÓDIGO]. Lo que ya está en el catálogo común no se vuelve
a pedir mientras esté al día [CÓDIGO].

---

## 4. Capacidad y optimización

### 4.1 Cuántos productos se pueden vigilar a la vez

- **Tope del programa [CÓDIGO]:** 6 productos por vuelta × 144 vueltas = **864 revisiones al día**. Da para 864 productos que no se
  venden, 216 que se venden o 36 urgentes (con el máximo permitido de 15 por vuelta: 2.160 revisiones).
- **Tope de puntos de CJ [ESTIMADO]:** reservando 20.000 puntos al día para la vigilancia (40 % del cupo), caben unos **740 productos
  de CJ que no se venden**, o unos 230 que se venden, o unos 40 urgentes.
- **Hoy [MEDIDO]:** 28 productos publicados, muy lejos de cualquier tope.
- **Además, el programa lee como mucho 2.000 productos y 5.000 líneas de pedido por vuelta** [CÓDIGO]. Con más, los que pasen de ahí no
  se revisarían. Hay que paginarlo antes de crecer.

### 4.2 Cuántos usuarios gratis se pueden mantener

- **Por dinero:** miles. Un usuario gratis cuesta céntimos de transferencia y de llamadas a funciones [ESTIMADO].
- **Por puntos de CJ [ESTIMADO]:**

  | Gratis | Puntos al mes si lo gasta todo en CJ (peor caso) | Puntos al mes de uso normal | Usuarios que caben (solo gratis) |
  |---|---:|---:|---|
  | Como propone el documento conjunto (30 búsquedas con 2 páginas y 5 productos vigilados) | ~7.600 | ~1.070 | ~160 (peor caso) / ~1.100 (normal) |
  | Ajustado (apartado 5.4) | ~1.220 | ~124 | ~980 (peor caso) / ~9.700 (normal) |

  «Uso normal» supone que:
  - el usuario gasta el 25 % de su cupo, la mitad en AliExpress;
  - ve 1,5 páginas por búsqueda y el 30 % de las búsquedas salen de la memoria;
  - publica el 40 % de su tope de productos vigilados.

  Todo esto **son supuestos, no medidas**.

### 4.3 Recursos que hoy se desperdician

| # | Desperdicio | Prueba | Arreglo propuesto (no hecho) | Ahorro |
|---|---|---|---|---|
| 1 | Se pregunta a Retador por pedidos cada 30 min por tienda aunque Retador ya avisa solo (`pedido_nuevo`, avisos firmados y registrados) | 10.708 consultas, 0 pedidos [MEDIDO] | Fiarse del aviso y dejar un barrido de seguridad cada 6 h | ~90 % de esas llamadas [ESTIMADO] |
| 2 | Se lee la configuración de Retador en casi cada acción | 2.181 `config` y 2.001 `estado` [MEDIDO] | Guardarla hasta que llegue el aviso `tarifas_cambiadas`, que ya existe | la mayoría [ESTIMADO] |
| 3 | «Ver más resultados» no gasta cupo del usuario pero sí 50 puntos de CJ por página, hasta 15 páginas | [CÓDIGO + PÚBLICO] | Contar cada página como una búsqueda, o dar solo 2–3 páginas nuevas y el resto desde la memoria | la fuga más grande a escala [ESTIMADO] |
| 4 | Retador y DropshipPilot cotizan y revisan por separado el mismo producto de CJ con la misma cuenta | cachés separadas en las dos bases [MEDIDO: `cj_freight_quote_cache` de Retador, 143 filas] | Memoria común de envío y existencias, o que Retador use la cotización exacta que ya le manda DropshipPilot | sin medir |
| 5 | Lo que no se vende se revisa cada 24 h, aunque Retador vuelve a comprobar precio y existencias al cobrar | [CÓDIGO en las dos apps] | Cada 48–72 h para lo que no se vende, con la comprobación al cobrar como seguridad | hasta 2/3 de la vigilancia [ESTIMADO] |
| 6 | El freno propio de CJ (3.000 llamadas al día) no descuenta a Retador | [CÓDIGO] | Tope compartido: reservar puntos para Retador, pedidos y urgencias | evita cortes |
| 7 | Cada foto es una llamada a una función y gasta transferencia | [CÓDIGO] | Caché de red delante o miniaturas ya reducidas | sin medir |
| 8 | Respuestas crudas completas dentro de las fichas | [CÓDIGO] | Guardar solo los campos que se usan; el resto, solo el tiempo justo | sin medir (tamaño no medido) |

### 4.4 Cómo reducir sin perder calidad (orden recomendado)

1. **Tope compartido de puntos de CJ** para las dos apps, con partes reservadas: compradores y pedidos de Retador primero, después
   urgencias, después usuarios y al final el mantenimiento. Sin esto, un usuario que busca mucho puede dejar sin cotización a un comprador.
2. **Páginas de búsqueda que cuenten** (punto 3) y memoria de búsquedas común para todos durante 24 h (ya existe) → las búsquedas
   populares cuestan 0 a partir del segundo usuario.
3. **Barrido de pedidos por aviso** (punto 1) y **configuración guardada** (punto 2).
4. **Vigilancia por riesgo:** lo que no se vende cada 48–72 h, lo que se vende cada 6 h y lo urgente cada hora, con la comprobación al
   cobrar siempre activa.
5. **Memoria común de envío entre las dos apps** (punto 4).
6. **Recortar lo crudo guardado** (punto 8) después de medir cuánto ocupa.

**Los puntos crecen con las ventas:** CJ suma 100 puntos por cada dólar gastado recientemente en pedidos [PÚBLICO]. Con ventas reales
el cupo crece (hoy 0 pedidos).

---

## 5. Rentabilidad y suscripciones

### 5.1 Precios

| Plan | Hoy en el código (no se cobra) | Propuesto en `ECONOMIA_CONJUNTA_2027.md` |
|---|---|---|
| Gratis / Prueba | 0 (TRIAL con cupos en TOTAL) | 0 permanente |
| Starter | 19 USD/mes | 7,99 |
| Pro | 49 USD/mes | 14,99 |
| Premium | «a medida desde 149» (ENTERPRISE) | 29,99 (nivel nuevo; ENTERPRISE se mantiene aparte) |

Los conjuntos de hoy los cobra Retador: Gratis 0, Pro 34 y Premium 79 USD/mes [CÓDIGO]. El documento conjunto propone 10,99, 20,99 y
42,99 USD/mes.

### 5.2 Supuestos del cálculo [ESTIMADO]

- **Reparto de los que pagan:** 60 % Starter, 30 % Pro, 10 % Premium (el del documento conjunto). Precio medio: **12,29 USD**.
- **Pasarela:** 6 % + 0,30 USD por cobro (prudente, como el documento; la tarifa real de Stripe no está contratada ni verificada).
  Media: **1,04 USD por cobro**.
- **Supabase [ESTIMADO]:**
  - 100 y 1.000 activos: 25 USD (Pro);
  - 5.000: 75 USD (Pro + cómputo mayor);
  - 10.000: 125 USD.
  Los precios del cómputo mayor son de catálogo y no se han verificado hoy.
- **Transferencia:** 30 MB por activo al mes; lo que pase de 250 GB, a 0,09 USD/GB (confirmar).
- **Llamadas a funciones:** 2.000 por activo al mes; lo que pase de 2 millones, a 2 USD por millón.
- **No incluido:** soporte humano, impuestos, reembolsos, ni el trabajo de Daniel. **No son datos medidos**: el cálculo da la aportación
  antes de esos gastos.

### 5.3 Resultado mensual de DropshipPilot solo (USD) [ESTIMADO]

| Activos | % que paga | Pagan | Ingresos | Pasarela | Fijos | **Aportación** |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 2 % | 2 | 24,58 | 2,07 | 25,00 | **−2,49** |
| 100 | 5 % | 5 | 61,45 | 5,19 | 25,00 | **31,26** |
| 100 | 10 % | 10 | 122,90 | 10,37 | 25,00 | **87,53** |
| 1.000 | 2 % | 20 | 245,80 | 20,75 | 25,00 | **200,05** |
| 1.000 | 5 % | 50 | 614,50 | 51,87 | 25,00 | **537,63** |
| 1.000 | 10 % | 100 | 1.229,00 | 103,74 | 25,00 | **1.100,26** |
| 5.000 | 2 % | 100 | 1.229,00 | 103,74 | 91,00 | **1.034,26** |
| 5.000 | 5 % | 250 | 3.072,50 | 259,35 | 91,00 | **2.722,15** |
| 5.000 | 10 % | 500 | 6.145,00 | 518,70 | 91,00 | **5.535,30** |
| 10.000 | 2 % | 200 | 2.458,00 | 207,48 | 165,50 | **2.085,02** |
| 10.000 | 5 % | 500 | 6.145,00 | 518,70 | 165,50 | **5.460,80** |
| 10.000 | 10 % | 1.000 | 12.290,00 | 1.037,40 | 165,50 | **11.087,10** |

Si DropshipPilot sigue en el plan Gratis de Supabase y está dentro de sus topes, los fijos con 100 activos serían 0, y todas las
filas de 100 saldrían positivas.

**¿Cabe esa población en los puntos de CJ?** (puntos de uso normal al mes frente al 80 % de 1,5 millones = 1,2 millones para
DropshipPilot) [ESTIMADO]:

| Activos | Límites del documento conjunto (2 % / 5 % / 10 % de pago) | Límites ajustados (2 % / 5 % / 10 %) |
|---:|---|---|
| 100 | 11 % / 13 % / 17 % | 3 % / 5 % / 10 % |
| 1.000 | **106 % / 132 % / 174 %** | 28 % / 54 % / 97 % |
| 5.000 | 531 % / 658 % / 869 % | 139 % / 269 % / 485 % |
| 10.000 | 1.062 % / 1.316 % / 1.738 % | 277 % / 537 % / 971 % |

**Lectura:** los precios dan para pagar la infraestructura con holgura desde unos pocos clientes. El tope real de usuarios lo pone
la cuota de CJ:

- con una sola cuenta de CJ y sin ventas que sumen puntos, caben entre **~1.000 usuarios activos** (10 % de pago), **~1.850** (5 %) y **~3.500** (2 %) con límites
  ajustados;
- para 5.000 o 10.000 hacen falta más puntos (ventas), memoria común entre usuarios y entre las dos apps, y más peso de AliExpress;
  el cupo de AliExpress **no se conoce** y también puede ser el límite.

### 5.4 Capacidades por plan: propuesta ajustada (para decidir con números, no definitiva)

Es la misma idea que la del documento conjunto, con tres cambios: cada página cuenta como búsqueda, Gratis no tiene vigilancia
periódica (ya lo proponía el documento) y Premium ofrece menos páginas.

| Al mes | Gratis | Starter 7,99 | Pro 14,99 | Premium 29,99 |
|---|---:|---:|---:|---:|
| Búsquedas nuevas (cada página cuenta) | 15 (1 página) | 100 (hasta 2) | 250 (hasta 3) | 500 (hasta 4) |
| Productos añadidos | 5 | 30 | 100 | 250 |
| Fichas renovadas a mano | 3 | 20 | 60 | 150 |
| Cotizaciones nuevas (país, variante o cantidad) | 10 | 60 | 180 | 500 |
| Productos vigilados automáticamente | 0 (comprobación al comprar) | 25 | 75 | 150 |
| Puntos de CJ al mes, peor caso, todo en CJ | ~1.220 | ~33.000 | ~107.000 | ~244.000 |

- **En todos los planes:** coste real y mínimo de Retador, comprobación de precio y existencias al cobrar, y envío exacto.
- **La vigilancia no se vende por frecuencia fija:** 24–72 h si no se vende, 6 h si se vende, 1 h si es urgente. Los productos de
  varios vendedores se vigilan una vez.
- **Control de admisión:** si el tope compartido de puntos se acerca al límite, los usuarios nuevos esperan antes de pagar (como pide
  el documento conjunto).
- **Premium con 150 productos vigilados** es el punto más caro. Diez usuarios Premium que lo usen todo en CJ gastarían 2,4 millones de
  puntos al mes, más que todo el cupo. Se puede mantener solo si la mayoría de sus productos se reparten con AliExpress o se venden
  (y así suman puntos). Alternativa más prudente: 100 productos vigilados.

### 5.5 ¿Son sostenibles los precios del documento conjunto?

- **Precios (7,99 / 14,99 / 29,99; conjuntos 10,99 / 20,99 / 42,99): sí, por dinero** [ESTIMADO]. El coste de infraestructura por
  usuario de pago es de céntimos, y la pasarela se lleva ~1,04 USD de media. Los «costes variables» del documento conjunto (1,48 /
  2,75 / 5,40 USD) son sobre todo reserva de soporte, no infraestructura medida: hay que decidirlos con datos de soporte reales.
- **Capacidades del documento: no del todo** [ESTIMADO]:
  - Gratis con 30 búsquedas y 2 páginas;
  - Premium con 800 búsquedas y 8 páginas, que gastaría hasta 320.000 puntos al mes él solo;
  - vigilancia de 150 productos;
  - todo ello con una sola cuenta de CJ compartida con Retador.
  Con 1.000 activos ya no cabe (apartado 5.3).
- **Comparación del documento:** DSers Basic gratis, Advanced 19,90 y Pro 49,90 USD; AutoDS desde 26,90 USD. No se ha verificado
  hoy y no es el mismo servicio. Los precios propuestos quedan por debajo; hay margen para subir Premium si se quiere.

---

## 6. Qué falta para cerrar los números (en orden, nada se compra ni se prueba en masa)

1. **Acceso a DropshipPilot** (Daniel): volver a conectar el proyecto `zucoorfalpylffustiax` en el conector de Supabase de esta sesión,
   o mandar capturas de *Billing* y *Usage* de su organización. Con eso se miden:
   - plan y factura;
   - tamaño de la base y de cada tabla (`pg_total_relation_size`);
   - usuarios registrados y activos en 30 días;
   - `UsoCuota` por mes y día;
   - `UsoProveedorDia` de los últimos 60 días;
   - registros de funciones y del vigilante.
2. **CJ, una llamada desde cada app** a `/setting/get`: el `qpsLimit`, los `quotaLimits` y el identificador de la cuenta, para
   confirmar que es la misma. En DropshipPilot hace falta añadir esa acción y desplegarla, **con permiso de Daniel**.
3. **AliExpress:** Daniel mira en open.aliexpress.com el cupo diario y por segundo de la app y de cada método que se usa: `product.get`,
   `freight.query`, `text.search` e `image.search`.
4. **Stripe u otra pasarela:** la tarifa contratada real (la del cálculo es prudente).
5. **Decidir el tope compartido de CJ** (cuánto para Retador, pedidos, urgencias y usuarios) y **después** recalcular el apartado 5 con
   los números reales.

Hasta entonces no se toca ningún precio, límite, cobro ni migración.

---

## 7. Fuentes

- Base de Retador producción (solo lectura, 01/01/2027):
  - `cj_quota_log`;
  - `dropship.tokens`, `dropship.auditoria`, `dropship.pedidos`, `dropship.limites` y `dropship.uso`;
  - `public.products` (con `dropship_ref`);
  - `private.mcp_auditoria`;
  - tamaños de las cachés de CJ y AliExpress.
- Código de DropshipPilot v97 (`ad620a8`):
  - `supabase/functions/monitor-proveedor`, `cj-catalogo`, `ali-catalogo`, `acciones-usuario` e `imagen-proveedor`;
  - migraciones `20261019000300`, `20261022000300`, `20261102000100`, `20261103000100`, `20261104000100`, `20261127000200` y
    `20261128000100`;
  - `src/lib/planes-catalogo.ts` y `.github/workflows/pages.yml`.
- Código de Retador `fab0c0d`: `supabase/functions/cj-buyer-freight-quote` (registro de `pointsInfo`) y `src/shared/backend.js` (tope
  de unidades por pedido).
- Mediciones anteriores con su fecha: historial de `CLAUDE.md` (v81, v82, v90, v91, v97).
- Tarifas públicas (búsqueda web del 01/01/2027; las páginas oficiales están bloqueadas en esta red):
  [Supabase, precios](https://supabase.com/pricing) ·
  [Supabase, facturación](https://supabase.com/docs/guides/platform/billing-on-supabase) ·
  [CJ, reglas de puntos](https://developers.cjdropshipping.com/en/api/api2/standard/points.html) ·
  [CJ, límites de frecuencia](https://developers.cjdropshipping.com/en/api/start/limit.html) ·
  [CJ, autenticación](https://developers.cjdropshipping.com/en/api/api2/api/auth.html) ·
  [CJ, `/setting/get`](https://developers.cjdropshipping.cn/zh/api/api2/api/setting.html).
