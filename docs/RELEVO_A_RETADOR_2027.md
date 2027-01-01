# Relevo de DropshipPilot a Retador (2027)

**APROBACIÓN VIGENTE DE DANIEL (01/01/2027).** Leer y ejecutar [COORDINACION_TRES_CLAUDE_2027.md](COORDINACION_TRES_CLAUDE_2027.md). Daniel aprueba la construcción y el cierre en paralelo: 20/15/12/10% de comisión importados sobre margen contractual (80/85/88/90% retenido), 0% venta propia directa, piloto voluntario 3% de propios atribuibles y 10% primera cita elegible captada. Sustituye porcentajes y pausas comerciales antiguas de este documento. Oferta y procesos aún no activos; respetar permisos específicos y pruebas. No activar cobros ni cambiar los contratos actuales. DP publica corte A2 y medición A3/A4/A6 condicionada; B y C trabajan en Retador en ramas propias, sin esperar al conector.

DP debe actualizar este relevo tras ejecutar los cortes autorizados, con versión y evidencia reales. El listado histórico de cinco operaciones se actualiza a seis incluida resolverIncierta según contrato vigente.


Fecha: 01/01/2027. Sirve para desconectar el conector de DropshipPilot (DP), conectar el de Retador y seguir allí sin perder nada.
Todo lo que hace falta está en el repositorio `RetadorDPS/HERMES-`, rama `planificacion/planes-rentabilidad-2027`: no hace falta
volver a conectar DP para leer nada de esto.

- **Estado de cada hito y evidencias:** [CIERRE_DROPSHIPPILOT_2027.md](CIERRE_DROPSHIPPILOT_2027.md).
- **Versión de la app publicada:** v97 (`main`, sin cambios en esta misión).
- **Revisión de ChatGPT:** sus dos fallos P0 y los P1 que dependían de DP están corregidos y probados. Estado punto por punto en el
  cierre, apartado «Revisión de ChatGPT».
- **Vista previa navegable:** https://claude.ai/artifact/1ybKuhU7gU6o2QFrFnyPrg (privada de Daniel).

## 1. Qué queda hecho en DP y dónde

| Pieza | Archivos | Estado |
|---|---|---|
| Oferta 2027 (precios, capacidades, anual = ×10) | `src/lib/planes/catalogo-2027.ts` (fuente única), `src/components/planes/planes-2027.tsx` | En la vista previa; contratación bloqueada |
| Planes en el servidor, versionados | `supabase/propuestas/2027/001`, `002` y `900` (marcha atrás) | Sin aplicar; probado en Postgres local |
| Plan conjunto con nombres iguales | `supabase/functions/_compartido/plan-conjunto.ts` | En el código de `retador-tienda`; solo rige si Retador manda `vendedor.oferta_version = "2027-01"` |
| Página = unidad, activos y vigilados por plan | `acciones-usuario` (`consumirPagina`, `capacidadDe`), `retador-tienda` (`reservarPlazaActivo` + `005_reserva_activos.sql`), `monitor-proveedor/cola.ts` | En el código, sin desplegar; si la base no tiene la migración, todo sigue como hoy. El tope de activos se reserva de forma atómica |
| Registro de llamadas físicas | `_compartido/registro-llamadas.ts`, `003_registro_llamadas.sql` | En el código de `cj-catalogo` y `ali-catalogo`, sin desplegar |
| Cuota compartida (contrato, simulador, adaptador) | `_compartido/cuota-compartida.ts`, `docs/contrato-cuota-compartida.md` | Adaptador corregido (una operación = una llamada física; sin autoridad en modo activo no se llama). Falta la autoridad persistente en Retador |
| Avisos fiables y caché de configuración | `retador-avisos` (`avisos-estado.ts`: toma atómica, `reintentar_pendientes`), `retador-tienda` (`configDe`, siempre fresca al publicar y al cambiar precios) | Sin desplegar |
| Mantenimiento de tareas | `004_mantenimiento_tareas.sql` | En simulación; necesita permiso |
| Consumo del vendedor y del administrador | `src/lib/consumo/resumen.ts`, `src/components/consumo/*`, acción `consumo_admin` | En la vista previa; «Tu consumo» ya funciona con el servidor desplegado |
| Licencias | `docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md`, `_compartido/catalogo-autorizado.ts` | Todo PENDIENTE; precarga, reutilización e IA bloqueadas |
| IA futura | `docs/contrato-ia-futura.md`, `_compartido/presupuesto-ia.ts` | IA propia apagada |
| Vista previa reproducible | `scripts/vista-previa/construir.sh` | Artefacto «Planes 2027 y consumo (propuesta)» |
| Publicación visual mínima (opcional) | `docs/propuestas/publicacion-visual-v98-planes.patch` | Preparada sobre `main`, SIN aplicar ni publicar (ver apartado 4, punto A2) |

## 2. Lo que tiene que construir Retador (DP no lo puede hacer)

1. **Plan conjunto 2027.**
   - Anunciar en `dropship-config` `vendedor.oferta_version = "2027-01"` y usar el MISMO nombre de plan en las dos apps: gratis,
     starter, pro, premium.
   - Mientras no lo anuncie, DP sigue con el contrato 1.6: Gratis → Prueba, Pro → Starter, Premium → Pro.
   - El cobro conjunto lo hace Retador: una sola suscripción y nunca dos cobros.
   - Prueba: `tests/planes/plan-conjunto.test.ts`.
2. **Autoridad de cuota compartida de CJ.**
   - Las 5 operaciones, el presupuesto 15/5/10/10/5/5 mil y la firma `x-retador-firma` (`docs/contrato-cuota-compartida.md`,
     apartado 6).
   - Usarla también en sus propias llamadas a CJ.
   - Debe pasar `tests/proveedores/cuota-compartida.test.ts` (14 pruebas, incluidas las dos de la revisión de ChatGPT).
   - Debe ser un registro PERSISTENTE (en su base, con bloqueo por cuenta), no la autoridad en memoria, que solo es la referencia.
3. **Aviso `pedido_nuevo` de prueba firmado hacia DP.** Sin él no se puede bajar el barrido de pedidos. Hoy corre 48 veces al día
   sin ningún pedido.
4. **Comparar la cuenta de CJ:** que su huella de openId coincida con la de DP (`2f4e9776629d9676`). Si coincide, es la misma cuenta y
   la misma cuota.
5. **Asistente con IA** (si se decide): seguir `docs/contrato-ia-futura.md`. No activar sin el visto bueno de Daniel.
6. Lo que ya estaba pendiente: precio por país, envío por métodos, varias unidades y las categorías. Está en
   `docs/mensaje-para-retador-2.txt` (en `main`).

## 3. Inventario de funciones de DP (leído el 01/01/2027)

**Desplegadas:**

- `acciones-usuario` v16, `cj-catalogo` v20, `ali-catalogo` v29, `retador-tienda` v24, `mcp` v13, `monitor-proveedor` v6.
- `retador-avisos` v2, `importar-enlace` v5, `pedidos-barrido` v2, `retador-desvincular` v1, `imagen-proveedor` v1, `fx-tasas` v1.
- `ali-callback` v2, `compras-proveedor` v4 (apagada en la práctica), `cj-pedido` v1 (sin uso), `retador-simulado` v4 (solo
  administrador).
- **De prueba, desactivadas** (responden 401; se pueden borrar con permiso): `cj-sonda-ajustes` v2, `ali-sonda-foto` v5,
  `sonda-imagen` v2, `prueba-importar` v4, `retador-prueba` v32.

**Tareas programadas:** `monitor-proveedor` cada 10 min (`{"maximo":6}`) y `pedidos-barrido` cada 30 min.

**Cambiadas en la rama y SIN desplegar:**

- Con paquete ya generado en `supabase/paquetes/`: `acciones-usuario`, `retador-tienda`, `monitor-proveedor`, `cj-catalogo` y
  `ali-catalogo`.
- Con paquete también `mcp` (solo cambia la cabecera `x-origen: asistente`).
- Sin paquete (se despliegan con sus archivos): `retador-avisos` e `importar-enlace`.

## 4. Qué está preparado y es seguro publicar (exactamente)

**Regla:** nada de esta lista está hecho. Cada punto es un acto aparte y necesita el permiso concreto de Daniel. Ninguno cambia los
derechos de los usuarios ni activa cobros. «Seguro» significa que, con la base tal como está hoy, el comportamiento para las cuentas
actuales es el mismo (probado), y que tiene marcha atrás.

**A. Seguros: no cambian nada para las cuentas de hoy**

| # | Acto | Qué cambia | Marcha atrás |
|---|---|---|---|
| A1 | Vista previa (artefacto privado) | Ya hecho. No toca la app | — |
| A2 | Aplicar `docs/propuestas/publicacion-visual-v98-planes.patch` a `main` (→ v98) | Añade SOLO la página `/planes` con la propuesta marcada como tal. No toca el registro, «Elige tu plan», Facturación, cuentas ni funciones. Probado: construcción correcta, `/HERMES-/planes/` responde bien a 390 px sin desplazamiento lateral, 66 pruebas de `main` pasan. Hace pública la PROPUESTA de precios: decisión de Daniel | Revertir ese commit |
| A3 | Aplicar `003_registro_llamadas.sql` | Solo crea dos tablas y una función de anotar. Nadie las usa hasta A4 | `900_marcha_atras.sql` (parte del 003) |
| A4 | Desplegar `cj-catalogo` y `ali-catalogo` (tras A3) | Empiezan a anotar sus llamadas. Mismas respuestas; una escritura más por petición | Volver a desplegar el `index.ts` anterior |
| A5 | Desplegar `retador-avisos` | Avisos duplicados a la vez: solo uno se procesa. Los que fallaron se rehacen al reintentar | Ídem |
| A6 | Desplegar `importar-enlace` y `mcp` | Solo marcan el origen de las llamadas (`x-origen`) | Ídem |

**B. Seguros tras comprobarlos en la base real (necesitan las migraciones del plan, sin activar la oferta)**

| # | Acto | Condición | Qué comprobar después |
|---|---|---|---|
| B1 | Aplicar `001` y `002` | Ninguna cuenta cambia: todas quedan en `legado` | Como `authenticated` y con la clave de servicio: `consumir_cuota` responde igual que hoy (lo hace la prueba local con su definición real) |
| B2 | Aplicar `005_reserva_activos.sql` | Requiere B1. Con `legado` no hay tope | `reservar_plaza_activo` devuelve `sinTope` para las cuentas de hoy |
| B3 | Desplegar `acciones-usuario` | Sin B1 cae a lo de hoy; con B1 en `legado` responde igual. Añade el panel de consumo (solo administrador) | `uso` y una búsqueda: solo la página 1 gasta |
| B4 | Desplegar `retador-tienda` | Tope de activos solo en la oferta 2027; configuración fresca al publicar | Preparar y publicar un producto de prueba con permiso |
| B5 | Desplegar `monitor-proveedor` | Mismos plazos para las cuentas de hoy (ociosos 24 h). Lectura rotatoria | Una vuelta: `fueraDelPlan = 0` |

**C. NO seguros todavía (necesitan algo más que un permiso)**

- Pasar cuentas a la oferta 2027 (`planVersion = '2027-01'`). Cambia derechos: primero Daniel valida los precios, beneficios y
  capacidades, y Retador el plan conjunto.
- Publicar la rama entera en `main`. Cambia «Elige tu plan» y Facturación reales con precios aún no validados.
- `004` parte B (barrido de pedidos cada 6 h y reintento horario de avisos). Solo tras un `pedido_nuevo` de prueba firmado por
  Retador y comprobado de principio a fin.
- `004` parte A (borrar 12.132 filas del historial de tareas). Es seguro pero BORRA: acto aparte y explícito.
- Borrar las 5 funciones de prueba desactivadas. Acto aparte.
- Conectar `conCuota` con una autoridad real. Falta la autoridad persistente de Retador.
- Cobros, precarga de catálogo, compartir datos de proveedores e IA propia. Bloqueados por la matriz de licencias y el contrato de IA.

**Cómo se despliega** (igual que hasta ahora, `CLAUDE.md`, «Despliegue de funciones»):

1. `node scripts/desplegar/empaquetar.mjs <función>`.
2. Subir el paquete a `main`.
3. Desplegar un `index.ts` de una línea que importa el paquete desde ese commit.

**Marcha atrás:** volver a desplegar el `index.ts` del commit anterior (versiones en el `CLAUDE.md` de `main`). `900_marcha_atras.sql`
deja la base como hoy (001, 002, 003 y 005), probado en local.

**Estado por fases de la revisión:**

- **R0 TERMINADO.** Vista previa navegable.
- **R1 TERMINADO.** Correcciones de DP y sus pruebas.
- **R2 PENDIENTE de autorización** (tablas A y B).
- **R3 PENDIENTE de Retador** (apartado 2).

## 5. Reglas que siguen vigentes

- No hay cobros, gastos ni precargas sin permiso.
- CJ y AliExpress son independientes.
- Las llamadas a los proveedores van en serie.
- El coste del proveedor nunca le llega al comprador.
- Nunca se inventan datos.
- Todo se comprueba a 390 px.
- Cada columna nueva lleva su `grant select`.

## 6. Preguntas abiertas para Daniel

1. ¿Shopee es otro proveedor o se refería a CJ? En DP no hay nada de Shopee.
2. Capturas de las consolas de CJ y de AliExpress (sin claves).
3. Qué actos de las tablas A y B del apartado 4 autoriza, uno por uno.
