# Relevo de DropshipPilot a Retador (2027)

> **ADENDA VIGENTE DE DANIEL (01/01/2027):** [ORDEN_FINAL_COMPATIBILIDAD_DP_2027.md](ORDEN_FINAL_COMPATIBILIDAD_DP_2027.md) autoriza únicamente el siguiente corte DP4, compatibilidad inactiva B1–B5 por acto y con condiciones (B5 condicionado); los estados históricos «sin autorizar» de los actos precisos autorizados quedan sustituidos, no significa que estén desplegados. No activar oferta 2027, derechos, cobro, cuota conjunta, A5/A6, 004, otros SQL ni otras funciones. Retador B debe esperar confirmación de versiones/compatibilidad antes de anunciar Starter/oferta_version activa.


Actualizado: 01/01/2027. Sirve para desconectar el conector de DropshipPilot (DP), conectar el de Retador y seguir allí sin perder nada.
Todo está en `RetadorDPS/HERMES-`, rama `planificacion/planes-rentabilidad-2027`: no hace falta volver a conectar DP para leerlo.

- **App publicada:** **v98** (`main`, commit `d24ab48`). Página de planes: https://retadordps.github.io/HERMES-/planes/
- **Desplegado en la base:** medición pasiva de CJ y AliExpress (`cj-catalogo` v21, `ali-catalogo` v30).
- **Sigue siendo propuesta:** los planes 2027, sus límites, sus precios y sus comisiones. Nadie paga ni cambia de plan.
- **Evidencias de cada entrega:** [AVANCE_CLAUDE_DP_2027.md](AVANCE_CLAUDE_DP_2027.md). **Estado de los hitos:**
  [CIERRE_DROPSHIPPILOT_2027.md](CIERRE_DROPSHIPPILOT_2027.md).

## 1. Qué queda hecho en DP y dónde

| Pieza | Archivos | Estado |
|---|---|---|
| Oferta 2027 (precios, capacidades, comisión 20/15/12/10 %, anual = ×10) | `src/lib/planes/catalogo-2027.ts` (fuente única), `src/components/planes/planes-2027.tsx` | PUBLICADA como propuesta en `/planes/` (v98); no se puede contratar |
| Contrato del plan conjunto con casos de prueba | `docs/contratos/plan-conjunto-2027.json`, `tests/planes/contrato-2027.test.ts` | Listo para que Retador lo use tal cual |
| Planes en el servidor, versionados | `supabase/propuestas/2027/001`, `002` y `900` (marcha atrás) | Sin aplicar; probado en Postgres local |
| Plan conjunto con nombres iguales | `supabase/functions/_compartido/plan-conjunto.ts` (`decidirPlanConjunto`) | En el código de `retador-tienda`, **sin desplegar**. Ver el aviso del apartado 2.1 |
| Página = unidad, activos y vigilados por plan | `acciones-usuario` (`consumirPagina`, `capacidadDe`), `retador-tienda` (`reservarPlazaActivo` + `005_reserva_activos.sql`), `monitor-proveedor/cola.ts` | En el código, sin desplegar; si la base no tiene la migración, todo sigue como hoy. El tope de activos se reserva de forma atómica |
| Medición de llamadas reales | `_compartido/registro-llamadas.ts`, migración `20270101143938` | **DESPLEGADA** el 01/01/2027 |
| Cuota compartida (contrato, simulador, adaptador) | `_compartido/cuota-compartida.ts`, `docs/contrato-cuota-compartida.md` | Adaptador corregido (una operación = una llamada física; sin autoridad en modo activo no se llama). Falta la autoridad persistente en Retador |
| Avisos fiables y caché de configuración | `retador-avisos` (`avisos-estado.ts`: toma atómica, `reintentar_pendientes`), `retador-tienda` (`configDe`, siempre fresca al publicar y al cambiar precios) | Sin desplegar |
| Mantenimiento de tareas | `004_mantenimiento_tareas.sql` | En simulación; necesita permiso |
| Consumo del vendedor y del administrador | `src/lib/consumo/resumen.ts`, `src/components/consumo/*`, acción `consumo_admin` | En la vista previa; «Tu consumo» ya funciona con el servidor desplegado |
| Licencias | `docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md`, `_compartido/catalogo-autorizado.ts` | Todo PENDIENTE; precarga, reutilización e IA bloqueadas |
| IA futura | `docs/contrato-ia-futura.md`, `_compartido/presupuesto-ia.ts` | IA propia apagada |
| Vista previa reproducible (planes y consumo con datos de ejemplo) | `scripts/vista-previa/construir.sh` | Ya no hace falta para los planes: se ven en la app |

## 2. Lo que tiene que construir Retador (DP no lo puede hacer)

1. **Plan conjunto 2027.** Contrato y 13 casos en `docs/contratos/plan-conjunto-2027.json`.
   - **Aviso importante:** no anunciar todavía `starter` ni `oferta_version` en `dropship-config`. La `retador-tienda` desplegada hoy (v24) no
     conoce el nombre `starter`: con un plan conjunto, dejaría la cuenta en Prueba. Está corregido en la rama (`decidirPlanConjunto`), sin
     desplegar. Orden: primero DP (B1 y B4 del apartado 4), después Retador, con una cuenta de prueba.
   - Con `vendedor.oferta_version = "2027-01"` los nombres son iguales en las dos apps: gratis, starter, pro, premium. Sin ella sigue el
     contrato de hoy: Gratis → Prueba, Pro → Starter, Premium → Pro.
   - **Un solo cobro**, siempre en Retador. DP no cobra a quien tiene plan conjunto.
   - **Comisión:** la manda Retador en `tarifas.comision_pct_ganancia`, con su base. DP calcula con ese número; nunca con el de la propuesta
     (hay una prueba que lo impide). Mientras Retador no lo cambie, todo se liquida como hoy.
   - **Plantillas:** hoy solo las tienen Pro y Premium (`src/screens/Store.jsx`). La oferta las promete a los cuatro planes: hay que abrirlas
     antes de activarla.
2. **Autoridad de cuota compartida de CJ** (`docs/contrato-cuota-compartida.md`).
   - **Seis** operaciones: `reservar`, `confirmar`, `cancelar`, `resolverIncierta`, `reconciliar` y `estado`.
   - Presupuesto diario propuesto: 15.000 compradores y pedidos, 5.000 urgencias, 10.000 vendedores, 10.000 vigilancia, 5.000 operación de
     Retador y 5.000 de colchón. Firma `x-retador-firma`.
   - Registro PERSISTENTE en su base, con bloqueo por cuenta. La autoridad en memoria de DP es solo la referencia.
   - Usarla también en sus propias llamadas a CJ.
   - Debe pasar las 14 pruebas de `tests/proveedores/cuota-compartida.test.ts` y las suyas de persistencia y aislamiento.
3. **Aviso `pedido_nuevo` de prueba firmado hacia DP.** Sin él no se puede bajar el barrido de pedidos. Hoy corre 48 veces al día
   sin ningún pedido.
4. **Comparar la cuenta de CJ:** que su huella de openId coincida con la de DP (`2f4e9776629d9676`). Si coincide, es la misma cuenta y
   la misma cuota.
5. **Asistente con IA** (si se decide): seguir `docs/contrato-ia-futura.md`. No activar sin el visto bueno de Daniel.
6. Lo que ya estaba pendiente: precio por país, envío por métodos, varias unidades y las categorías. Está en
   `docs/mensaje-para-retador-2.txt` (en `main`).

## 3. Inventario de funciones de DP (leído el 01/01/2027)

**Desplegadas:**

- `acciones-usuario` v16, `cj-catalogo` **v21**, `ali-catalogo` **v30** (estas dos, del 01/01/2027), `retador-tienda` v24, `mcp` v13, `monitor-proveedor` v6.
- `retador-avisos` v2, `importar-enlace` v5, `pedidos-barrido` v2, `retador-desvincular` v1, `imagen-proveedor` v1, `fx-tasas` v1.
- `ali-callback` v2, `compras-proveedor` v4 (apagada en la práctica), `cj-pedido` v1 (sin uso), `retador-simulado` v4 (solo
  administrador).
- **De prueba, desactivadas** (responden 401; se pueden borrar con permiso): `cj-sonda-ajustes` v2, `ali-sonda-foto` v5,
  `sonda-imagen` v2, `prueba-importar` v4, `retador-prueba` v32.

**Tareas programadas:** `monitor-proveedor` cada 10 min (`{"maximo":6}`) y `pedidos-barrido` cada 30 min.

**Cambiadas en la rama y SIN desplegar:**

- Con paquete ya generado en `supabase/paquetes/`: `acciones-usuario`, `retador-tienda` y `monitor-proveedor`.
- Con paquete también `mcp` (solo cambia la cabecera `x-origen: asistente`).
- Sin paquete (se despliegan con sus archivos): `retador-avisos` e `importar-enlace`.

## 4. Qué está preparado y es seguro publicar (exactamente)

**Regla:** cada punto pendiente es un acto aparte y necesita el permiso concreto de Daniel. Ninguno cambia los derechos de los usuarios ni
activa cobros. «Seguro» significa que, con la base como está hoy, el comportamiento para las cuentas actuales es el mismo (probado) y que
tiene marcha atrás.

**A. Seguros: no cambian nada para las cuentas de hoy**

| # | Acto | Estado | Marcha atrás |
|---|---|---|---|
| A2 | Página `/planes` en la app (v98) | **HECHO** 01/01/2027, 14:38 UTC, commit `d24ab48` | `git revert d24ab48` en `main` |
| A3 | Migración de la medición (003) | **HECHO** 01/01/2027, 14:39 UTC, `20270101143938` | Parte del 003 en `900_marcha_atras.sql`. Se puede dejar: nadie más usa esas tablas |
| A4 | `cj-catalogo` v21 y `ali-catalogo` v30 | **HECHO** 01/01/2027, 14:40 UTC, commit `e748dafb` | Volver a desplegar el `index.ts` de una línea con el commit `a9b280430fb1808bbbcbd0c0332c8e5480604ff3` (v20 y v29) |
| A5 | Desplegar `retador-avisos` (un aviso repetido a la vez se procesa una sola vez; los que fallaron se rehacen) | Preparado, sin autorizar | Desplegar la versión anterior (v2) |
| A6 | Desplegar `importar-enlace` y `mcp` (marcan el origen `asistente`) | **No hizo falta**: el origen se deduce de la acción. Sin desplegar | Desplegar la versión anterior |

**B. Seguros tras comprobarlos en la base real (necesitan las migraciones del plan, sin activar la oferta)**

| # | Acto | Condición | Qué comprobar después |
|---|---|---|---|
| B1 | Aplicar `001` y `002` | Ninguna cuenta cambia: todas quedan en `legado` | Como `authenticated` y con la clave de servicio: `consumir_cuota` responde igual que hoy (lo hace la prueba local con su definición real) |
| B2 | Aplicar `005_reserva_activos.sql` | Requiere B1. Con `legado` no hay tope | `reservar_plaza_activo` devuelve `sinTope` para las cuentas de hoy |
| B3 | Desplegar `acciones-usuario` | Sin B1 cae a lo de hoy; con B1 en `legado` responde igual. Añade el panel de consumo (solo administrador) | `uso` y una búsqueda: solo la página 1 gasta |
| B4 | Desplegar `retador-tienda` | Tope de activos solo en la oferta 2027; configuración fresca al publicar; un plan conjunto con nombre desconocido ya no baja a nadie. **Obligatorio antes de que Retador anuncie la oferta 2027** | Abrir Productos y preparar un producto; publicar uno de prueba, con permiso |
| B5 | Desplegar `monitor-proveedor` | Mismos plazos para las cuentas de hoy (ociosos 24 h). Lectura rotatoria | Una vuelta: `fueraDelPlan = 0` |

**C. NO seguros todavía (necesitan algo más que un permiso)**

- Pasar cuentas a la oferta 2027 (`planVersion = '2027-01'`). Cambia derechos: primero Daniel valida los precios, beneficios y
  capacidades, y Retador el plan conjunto.
- Publicar la rama entera en `main`. Cambia «Elige tu plan» y Facturación reales con una oferta que todavía no se puede contratar.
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
3. Qué actos pendientes del apartado 4 (A5 y B1 a B5) autoriza, uno por uno.
