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

**Actualización del 01/01/2027, segunda pasada:** Daniel conectó la cuenta de Supabase de DropshipPilot y ya se midió su base real.
Todo lo de este apartado está medido hoy salvo lo que dice «estimado».

1. **Coste real de DropshipPilot hoy: 0 USD al mes** [MEDIDO]. La organización de Supabase de DropshipPilot (llamada «Retador», distinta
   de la de Retador producción) está en el **plan Gratis**, y la web se publica gratis en GitHub Pages.
2. **Uso de recursos muy bajo** [MEDIDO]: base de **45,6 MB** de los 500 MB del plan Gratis (9 %); **445 llamadas a funciones en 24 h**
   (~13.400 al mes, el 2,7 % del plan Gratis); 0 archivos guardados; transferencia casi nula.
3. **El 27 % de la base es basura recuperable** [MEDIDO]: el historial de las tareas automáticas (`cron.job_run_details`) ocupa 12 MB
   con 14.771 filas desde el 19/10/2026 y nunca se borra.
4. **Usuarios** [MEDIDO]: 5 cuentas, todas en el plan de prueba (TRIAL), y 3 de ellas sin límites (administración y pruebas). Con sesión
   abierta hay 3 en los últimos 30 días y 2 en los últimos 7. Tienen productos publicados 2 usuarios, con 28 productos (23 de
   AliExpress y 5 de CJ). **Nadie paga y hay 0 pedidos.**
5. **Llamadas a proveedores en 60 días** [MEDIDO, `UsoProveedorDia`]: **CJ 2.006** (media de 35 al día, máximo 294) y
   **AliExpress 11.424** (media de 190 al día, máximo 2.286). Hubo 2 rechazos en cada uno.
6. **Pico de AliExpress sin explicar:** del 21 al 25/12/2026 hubo unas 9.600 llamadas (entre 954 y 2.286 al día) sin cambios en el
   catálogo, las fichas ni los envíos guardados. **No se puede saber qué lo causó**: el registro no guarda la acción y los registros de
   funciones del plan Gratis solo guardan 1 día.
7. **Cupo de AliExpress: al menos 2.286 llamadas al día** [MEDIDO]. Así fue el 24/12 sin ningún rechazo. El cupo real sigue sin
   conocerse, pero no es de 500 ni de 1.500 al día como dicen páginas de terceros.
8. **La vigilancia cuesta lo que dice el modelo** [MEDIDO]:
   - CJ: 10 llamadas al día para 5 productos, es decir, 2 llamadas (20 puntos) por producto y día;
   - AliExpress: 23–50 al día para 23 productos, de 1 a 2 por producto y día.
9. **El límite son los puntos de CJ, no el dinero.** CJ da 50.000 puntos al día por cuenta, y Retador y DropshipPilot los comparten casi
   seguro. Hoy DropshipPilot gasta unos 350 puntos al día con CJ (el 0,7 %).
10. **Con los límites del documento conjunto no caben 1.000 usuarios activos** en una cuenta de CJ [ESTIMADO]. Con límites ajustados
    (apartado 5.4) caben entre ~1.000 (10 % de pago) y ~3.500 (2 % de pago).
11. **Los precios propuestos (7,99 / 14,99 / 29,99 USD) son rentables** [ESTIMADO]: ~537 USD/mes de aportación con 1.000 activos y un
    5 % de pago, antes de soporte e impuestos.
12. **Riesgos del plan Gratis para cobrar** [PÚBLICO y MEDIDO]:
    - solo 2 proyectos activos por organización, y ya están los dos ocupados (DropshipPilot y TrendHunter);
    - 500 MB de base;
    - menos garantías que el plan Pro.
    Antes de cobrar conviene pasar a Pro: unos 10 USD/mes si DropshipPilot se mueve a la organización de Retador (que ya es Pro), o
    25 USD/mes en su propia organización.

---

## 1. Qué se pudo consultar

| Fuente | Acceso | Qué se sacó |
|---|---|---|
| Base de DropshipPilot (`zucoorfalpylffustiax`, Irlanda), solo lectura | **Sí** (segunda pasada) | Tamaños, usuarios, productos, catálogo, llamadas a proveedores, tareas automáticas, registros de 24 h |
| Organización de DropshipPilot (`uclxvanpdzscputflhgp`) | Sí | **Plan Gratis** (`tier_free`); contiene DropshipPilot y TrendHunter (TrendHunter no se tocó) |
| Factura en dinero | No hace falta: el plan Gratis no factura | — |
| Base de Retador producción, solo lectura (primera pasada) | Sí | Vínculos, uso de la API de dropship, pedidos, productos publicados desde DP, registro de puntos de CJ |
| Organización de Retador | Sí | Plan **Pro** |
| Código de DropshipPilot v97 (`ad620a8`) y de Retador (`fab0c0d`) | Sí | Coste de cada operación, tareas automáticas, límites por plan |
| Páginas oficiales (Supabase, CJ, AliExpress) | **Bloqueadas por la red** (Daniel no autorizó abrirlas) | Tarifas leídas con la búsqueda web: confirmarlas en las cuentas |
| Panel de AliExpress y panel de CJ | No (necesitan la sesión de Daniel) | — |

No se han leído ni copiado tokens, claves, correos ni datos personales. Los usuarios solo se contaron.

---

## 2. Infraestructura y gastos

### 2.1 Lo que se paga y lo que es gratis

| Recurso | Situación | Coste | Etiqueta |
|---|---|---:|---|
| Web (pantallas) | GitHub Pages desde un repositorio público | 0 | [CÓDIGO] |
| Servidor propio (Next.js) | No publicado | 0 | [CÓDIGO] |
| Supabase de DropshipPilot | **Plan Gratis**: base, 17 funciones y 2 tareas automáticas | **0** | [MEDIDO] |
| APIs de CJ y AliExpress | Sin precio por llamada; el coste es la cuota | 0 | [PÚBLICO] |
| Cobros de DropshipPilot solo | No activos; los conjuntos los cobra Retador | — | [CÓDIGO] |
| IA para clientes | La pone el propio vendedor (su Claude o ChatGPT, por el MCP de Retador) | 0 | [CÓDIGO] |
| **Total hoy** | | **0 USD/mes** | [MEDIDO] |

**Topes del plan Gratis y uso de DropshipPilot (tarifas públicas por la búsqueda web; confirmar):**

| Recurso | Plan Gratis | Uso de DropshipPilot (medido) | % usado |
|---|---:|---:|---:|
| Base | 500 MB | 45,6 MB | 9 % |
| Llamadas a funciones | 500.000 al mes | 445 en 24 h → ~13.400 al mes | 2,7 % |
| Transferencia | 5 GB al mes | < 1 MB en 24 h (medida parcial de las respuestas con tamaño) | ~0 % |
| Archivos | 1 GB | 0 archivos | 0 % |
| Proyectos activos | 2 por organización | 2 (DropshipPilot y TrendHunter) | **100 %** |

El plan **Pro** cuesta desde 25 USD/mes. Incluye 8 GB de base, 250 GB de transferencia, 2 millones de llamadas a funciones (después,
2 USD por millón) y 10 USD de cómputo, y cada proyecto más cuesta desde 10 USD/mes [PÚBLICO]. **Opción más barata para cobrar:**
mover DropshipPilot a la organización de Retador, que ya es Pro, por unos +10 USD/mes. Hay que valorar si conviene mezclar las dos apps
en la misma organización, por permisos y facturación.

### 2.2 Tareas automáticas y llamadas a funciones

| Tarea | Frecuencia real | Qué hace | Etiqueta |
|---|---|---|---|
| `monitor-proveedor` | cada 10 min: **144 vueltas al día, 0 fallidas** (medido del 18/12 al 01/01), como mucho 6 productos por vuelta | Revisa precio y existencias de lo publicado y sincroniza con Retador | [MEDIDO + CÓDIGO] |
| `pedidos-barrido` | cada 30 min (48 al día) | Busca pedidos nuevos en Retador | [MEDIDO] |
| `imagen-proveedor` | por cada foto vista | Sirve la foto del proveedor (no se guardan fotos); **0 llamadas en 24 h** | [MEDIDO] |

**Llamadas a funciones en las últimas 24 h** [MEDIDO, registros de Supabase]:

| Función | Llamadas |
|---|---:|
| `retador-tienda` | 195 |
| `monitor-proveedor` | 144 |
| `pedidos-barrido` | 48 |
| `ali-catalogo` | 36 |
| `mcp` (asistente) | 17 |
| `cj-catalogo` | 4 |
| `acciones-usuario` | 1 |
| **Total** | **445** |

El **87 % son tareas automáticas**, no uso de personas. `retador-tienda` se lleva la mayor parte porque el barrido de pedidos pregunta por
cada tienda (hay 3 tiendas conectadas).

Vistas desde Retador (`dropship.auditoria`, del 26/10/2026 al 01/01/2027) [MEDIDO]: **10.708 consultas de pedidos con 0 pedidos**,
2.181 de configuración, 2.001 de estado y 780 de actualizar. El asistente tuvo 126 llamadas (1 usuario); tarda de media 5,7 s y 17 s
en el 95 % de los casos.

### 2.3 Almacenamiento, base y transferencia [MEDIDO]

| Tabla | Tamaño | Filas | Nota |
|---|---:|---:|---|
| `cron.job_run_details` | **12,3 MB** | 14.771 | Historial de las tareas automáticas desde el 19/10/2026; **nunca se borra** (27 % de la base) |
| `CatalogItem` | 7,5 MB | ~2.655 (1.420 de AliExpress y 1.235 de CJ) | ~2,8 KB por producto |
| `CatalogItemDetail` | 4,7 MB | 213 fichas (164 de AliExpress y 49 de CJ) | ~22 KB por ficha, casi todo la respuesta cruda del proveedor |
| `SyncLog` | 2,3 MB | ~1.781 | Registro de cambios y avisos |
| `auth.refresh_tokens` | 1,1 MB | ~2.505 | Sesiones |
| Resto | < 1 MB cada una | — | — |
| **Base total** | **45,6 MB** | | |

- **Archivos:** 0. Las fotos no se copian.
- **Cómo crecería [ESTIMADO con los tamaños medidos]:** 10.000 productos en el catálogo (~28 MB) y 5.000 fichas (~110 MB) caben en el
  plan Gratis. Con 50.000 productos y 20.000 fichas (~580 MB) ya no cabría y haría falta Pro (8 GB).

### 2.4 Usuarios [MEDIDO]

| Dato | Valor |
|---|---:|
| Cuentas registradas | 5 |
| Plan | TRIAL las 5 (3 con la marca «sin límite»: administración y pruebas) |
| Con sesión abierta en 30 días / en 7 días | 3 / 2 |
| Con actividad registrada en 30 días | 2 |
| Con productos publicados | 2 (28 productos: 23 de AliExpress y 5 de CJ) |
| Tiendas de Retador conectadas | 3 |
| Búsquedas, fichas y cotizaciones contadas en el plan (histórico) | 6 fichas y 4 cotizaciones (1 usuario); lo demás lo hicieron cuentas sin límite, que no se cuentan |
| Pedidos | 0 |

**Consumo medio por usuario:** no hay una media que sirva. Casi todo el uso es del administrador y de pruebas, sin límite y sin contar.
Los cálculos del apartado 5 usan supuestos que se dicen en cada caso.

---

## 3. Proveedores

### 3.1 CJ Dropshipping

**Consulta oficial de la cuenta desde DropshipPilot (`/setting/get`, 01/01/2027 06:37 UTC, una sola llamada con permiso de Daniel)
[MEDIDO]:** se hizo con una función temporal que reutilizó el permiso de acceso ya guardado (no se pidió otro) y que quedó desactivada
al terminar (ahora responde 401).

| Dato | Valor | Qué significa |
|---|---|---|
| `pointsInfo` | total **50.000**, usados hoy **20**, restantes 50.000 | Cupo diario confirmado. Los 20 puntos son las 2 llamadas de DropshipPilot de hoy: Retador todavía no había llamado a CJ hoy |
| `qpsLimit` | **100** | Límite por segundo de la cuenta. Aun así, CJ pone como mucho 10 por segundo por dirección (página pública) y DropshipPilot llama de una en una |
| `quotaLimits` | 1.000 en cada una de las 103 direcciones de la API, `quotaType` 0, **usadas: 0 en todas** | Parecen los contadores del sistema antiguo (antes de los puntos): marcan 0 incluso en las que se usan cada día. Manda el cupo de puntos [interpretación] |
| `callback` (avisos de CJ) | producto, existencias, pedido y logística: **todos APAGADOS** (`CANCEL`) | **CJ puede avisar solo** de cambios de producto y existencias. Hoy se pregunta producto a producto (apartado 4.3, punto 11) |
| `isSandbox` | false | Cuenta real |
| Cuenta | `openId` con huella SHA-256 `2f4e9776629d9676` (primeros 16 caracteres) | Sirve para comparar con la cuenta que usa Retador sin enseñar el número |

**¿Es la misma cuenta que la de Retador?** Sigue sin la prueba directa. Hoy el contador de CJ solo tenía los 20 puntos de DropshipPilot,
porque Retador no había llamado todavía. Para cerrarlo, el Claude de Retador hace una llamada a `/setting/get` y compara la huella
SHA-256 de su `openId`. Basta también con que la siguiente fila de su `cj_quota_log` de hoy marque en «usados hoy» más de lo que gastó
el propio Retador.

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

**Velocidad (llamadas por segundo):** la cuenta tiene `qpsLimit` **100** [MEDIDO, ver arriba].

- La documentación de autenticación dice 1 por segundo. La página de límites dice que CJ puede ajustarlo y que son como mucho 10 por
  segundo por dirección [PÚBLICO].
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
- **DropshipPilot con CJ en 60 días:** 2.006 llamadas; máximo 294 (03/12/2026); desde el 06/12, **10–17 al día**, casi todo el vigilante
  con 5 productos de CJ [MEDIDO]. Son unos 100–170 puntos al día, el 0,3 % del cupo.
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
- **Medido (60 días, `UsoProveedorDia`):** 11.424 llamadas, con una media de 190 al día, un máximo de **2.286 el 24/12/2026 sin ningún
  rechazo** y 2 rechazos en total. El cupo diario de la app es, por tanto, **de al menos 2.286 llamadas** [MEDIDO]. Sin el pico del
  21–25/12, DropshipPilot gasta 23–76 llamadas al día.
- Hubo algún rechazo suelto `AppApiCallLimit` al llamar en paralelo [MEDIDO ANTES], por eso todo va en serie.
- **No hay una consulta oficial del cupo de AliExpress** (a diferencia de `/setting/get` de CJ): no aparece en la documentación pública
  encontrada y no se ha probado a ciegas. Solo se ve en la consola de la app (open.aliexpress.com), con la sesión de Daniel.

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
| 9 | Historial de tareas automáticas sin borrar | 12,3 MB, el 27 % de la base [MEDIDO] | Borrar lo de más de 7 días cada semana (`cron.job_run_details`) | ~12 MB |
| 11 | Se pregunta a CJ producto a producto cada 24 h o cada 6 h aunque CJ puede avisar de los cambios | avisos de producto y existencias APAGADOS en la cuenta [MEDIDO con `/setting/get`] | Suscribirse a los avisos de CJ (`/webhook/product/subscribe`) y dejar la revisión periódica como seguridad, más espaciada | gran parte de la vigilancia de CJ [ESTIMADO; comprobar si los avisos cubren precio y existencias por variante] |
| 10 | No se sabe QUÉ gastó las llamadas a un proveedor | pico de ~9.600 llamadas a AliExpress del 21 al 25/12 sin rastro [MEDIDO] | Guardar en `UsoProveedorDia` (o una tabla hermana) la acción y la función que llama | permite controlar la cuota |
| 8 | Respuestas crudas completas dentro de las fichas | ~22 KB por ficha [MEDIDO: 4,7 MB / 213] | Guardar solo los campos que se usan; el resto, solo el tiempo justo | la mayor parte de esos 4,7 MB |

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
- **Supabase [ESTIMADO]:** hoy cuesta 0 (Gratis, medido), pero se supone Pro para poder cobrar:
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

1. ~~Acceso a la base de DropshipPilot~~ **hecho** (segunda pasada, 01/01/2027).
2. ~~CJ desde DropshipPilot~~ **hecho** (apartado 3.1): 50.000 puntos al día y `qpsLimit` 100. **Falta la misma llamada desde Retador**
   para comparar la huella de la cuenta (`2f4e9776629d9676`).
3. **AliExpress:** Daniel mira en open.aliexpress.com el cupo diario y por segundo de la app y de cada método que se usa: `product.get`,
   `freight.query`, `text.search` e `image.search`. Hoy solo se sabe que es de al menos 2.286 llamadas al día.
4. **Pico del 21–25/12 en AliExpress:** saber qué fue. Si Daniel recuerda qué hizo esos días (búsquedas largas, descargas en
   Administración, pruebas con el asistente), se anota. Si no, hay que empezar a guardar la acción que gasta cada llamada (apartado 4.3,
   punto 10).
5. **Pasarela:** la tarifa contratada real (la del cálculo es prudente).
6. **Decidir dónde vive DropshipPilot al cobrar:** seguir en Gratis, pasar su organización a Pro (25 USD) o moverlo a la de Retador
   (~+10 USD).
7. **Decidir el tope compartido de CJ** (cuánto para Retador, pedidos, urgencias y usuarios) y **después** recalcular el apartado 5 con
   los números reales.

Hasta entonces no se toca ningún precio, límite, cobro ni migración.

---

## 7. Fuentes

- Base de DropshipPilot (solo lectura, 01/01/2027):
  - tamaños de tablas, `auth.users` y `auth.refresh_tokens` (solo recuentos);
  - `User`, `Store`, `Product`, `CatalogItem`, `CatalogItemDetail`, `UsoProveedorDia`, `UsoCuota`, `SyncLog`, `PlatformCredential`;
  - `cron.job` y `cron.job_run_details`;
  - registros de funciones de 24 h;
  - plan de la organización.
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
