# Relevo de DropshipPilot a Retador (2027)

> **DP4 TERMINADO (01/01/2027):** B1 a B5 aplicados y comprobados. DP está preparado para la oferta 2027, que sigue **apagada**. Detalle en
> [AVANCE_CLAUDE_DP_2027.md](AVANCE_CLAUDE_DP_2027.md). **Retador no debe anunciar `starter` ni `oferta_version` hasta que Daniel autorice la activación.**

Actualizado: 01/01/2027. Sirve para desconectar el conector de DropshipPilot (DP), conectar el de Retador y seguir allí sin perder nada.
Todo está en `RetadorDPS/HERMES-`, rama `planificacion/planes-rentabilidad-2027`: no hace falta volver a conectar DP para leerlo.

- **App publicada:** **v98** (`main`, commit `d24ab48`). Página de planes: https://retadordps.github.io/HERMES-/planes/
- **En el servidor:** medición pasiva de CJ y AliExpress (`cj-catalogo` v21, `ali-catalogo` v30) y compatibilidad dormida con los planes 2027
  (`acciones-usuario` v17, `retador-tienda` v25, `monitor-proveedor` v7).
- **Sigue siendo propuesta:** los planes 2027, sus límites, sus precios y sus comisiones. Nadie paga ni cambia de plan.
- **Pendiente de mirar con el conector de DP** (no se pudo el 01/01): primera revisión real del vigilante v7 y primeras filas de CJ.
  Consulta: `docs/consultas/comprobacion-pendiente-dp4.sql`.
- **Medición:** primera fila real de AliExpress a las 15:20 UTC; CJ, todavía sin tráfico. La semana se consulta desde el 09/01 UTC con
  `docs/consultas/medicion-proveedores-7-dias.sql` (hace falta el conector de DP solo para eso).
- **Evidencias de cada entrega:** [AVANCE_CLAUDE_DP_2027.md](AVANCE_CLAUDE_DP_2027.md). **Estado de los hitos:**
  [CIERRE_DROPSHIPPILOT_2027.md](CIERRE_DROPSHIPPILOT_2027.md).

## 1. Qué queda hecho en DP y dónde

| Pieza | Archivos | Estado |
|---|---|---|
| Oferta 2027 (precios, capacidades, comisión 20/15/12/10 %, anual = ×10) | `src/lib/planes/catalogo-2027.ts` (fuente única), `src/components/planes/planes-2027.tsx` | PUBLICADA como propuesta en `/planes/` (v98); no se puede contratar |
| Contrato del plan conjunto con casos de prueba | `docs/contratos/plan-conjunto-2027.json`, `tests/planes/contrato-2027.test.ts` | Listo para que Retador lo use tal cual |
| Planes en el servidor, versionados | `supabase/propuestas/2027/001`, `002` y `900` (marcha atrás) | **APLICADO**, con la oferta apagada y todas las cuentas en `legado` |
| Plan conjunto con nombres iguales | `supabase/functions/_compartido/plan-conjunto.ts` (`decidirPlanConjunto`) | **DESPLEGADO** en `retador-tienda` v25 |
| Página = unidad, activos y vigilados por plan | `acciones-usuario` (`consumirPagina`, `capacidadDe`), `retador-tienda` (`reservarPlazaActivo` + `005_reserva_activos.sql`), `monitor-proveedor/cola.ts` | **DESPLEGADO** y dormido: solo actúa con la oferta 2027 |
| Medición de llamadas reales | `_compartido/registro-llamadas.ts`, migración `20270101143938` | **DESPLEGADA** el 01/01/2027 |
| Cuota compartida (contrato, simulador, adaptador) | `_compartido/cuota-compartida.ts`, `docs/contrato-cuota-compartida.md` | Adaptador corregido (una operación = una llamada física; sin autoridad en modo activo no se llama). Falta la autoridad persistente en Retador |
| Avisos fiables | `retador-avisos` (`avisos-estado.ts`: toma atómica, `reintentar_pendientes`) | Sin desplegar (A5) |
| Mantenimiento de tareas | `004_mantenimiento_tareas.sql` | En simulación; necesita permiso |
| Consumo del vendedor y del administrador | `src/lib/consumo/resumen.ts`, `src/components/consumo/*`, acción `consumo_admin` | En la vista previa; «Tu consumo» ya funciona con el servidor desplegado |
| Licencias | `docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md`, `_compartido/catalogo-autorizado.ts` | Todo PENDIENTE; precarga, reutilización e IA bloqueadas |
| IA futura | `docs/contrato-ia-futura.md`, `_compartido/presupuesto-ia.ts` | IA propia apagada |
| Vista previa reproducible (planes y consumo con datos de ejemplo) | `scripts/vista-previa/construir.sh` | Ya no hace falta para los planes: se ven en la app |

## 2. Lo que tiene que construir Retador (DP no lo puede hacer)

1. **Plan conjunto 2027.** Contrato y 13 casos en `docs/contratos/plan-conjunto-2027.json`.
   - **Aviso importante:** DP ya entiende `starter` y `oferta_version` (`retador-tienda` v25), pero **no hay que anunciarlos todavía**. Hacen falta
     dos llaves: el anuncio de Retador y la de DP (`PlanOfertaActivacion`, hoy `apagada`). Con la de DP apagada, el anuncio no cambia a nadie.
   - **Orden de activación** (cada paso, con permiso de Daniel):
     1. Validar precios, capacidades y comisión, y abrir las plantillas a los cuatro planes en Retador.
     2. En DP, poner la llave en `prueba` con UNA cuenta.
     3. Retador anuncia `oferta_version = "2027-01"` solo a esa cuenta.
     4. Comprobar plan, límites, comisión, plantillas y una sola factura, y que las demás cuentas no cambian.
     5. Abrir al resto, con otro permiso.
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

- Del 01/01/2027: `cj-catalogo` **v21**, `ali-catalogo` **v30**, `acciones-usuario` **v17**, `retador-tienda` **v25** y `monitor-proveedor` **v7**.
- `mcp` v13.
- `retador-avisos` v2, `importar-enlace` v5, `pedidos-barrido` v2, `retador-desvincular` v1, `imagen-proveedor` v1, `fx-tasas` v1.
- `ali-callback` v2, `compras-proveedor` v4 (apagada en la práctica), `cj-pedido` v1 (sin uso), `retador-simulado` v4 (solo
  administrador).
- **De prueba, desactivadas** (responden 401; se pueden borrar con permiso): `cj-sonda-ajustes` v2, `ali-sonda-foto` v5,
  `sonda-imagen` v2, `prueba-importar` v4, `retador-prueba` v32.

**Tareas programadas:** `monitor-proveedor` cada 10 min (`{"maximo":6}`) y `pedidos-barrido` cada 30 min.

**Cambiadas en la rama y SIN desplegar:**

- Con paquete en `supabase/paquetes/`: `mcp` (solo cambia la cabecera `x-origen: asistente`).
- Sin paquete (se despliegan con sus archivos): `retador-avisos` e `importar-enlace`.

## 4. Qué está preparado y es seguro publicar (exactamente)

**Regla:** cada punto pendiente es un acto aparte y necesita el permiso concreto de Daniel. Ninguno cambia los derechos de los usuarios ni
activa cobros. «Seguro» significa que, con la base como está hoy, el comportamiento para las cuentas actuales es el mismo (probado) y que
tiene marcha atrás.

**A. Seguros: no cambian nada para las cuentas de hoy**

| # | Acto | Estado | Marcha atrás |
|---|---|---|---|
| A2 | Página `/planes` en la app (v98) | **HECHO** 01/01/2027, 14:38 UTC, commit `d24ab48` | `git revert d24ab48` en `main` |
| A3 | Migración de la medición (003) | **HECHO** 01/01/2027, 14:39 UTC, `20270101143938` | `901_marcha_atras_medicion_003.sql`. Se puede dejar: nadie más usa esas tablas |
| A4 | `cj-catalogo` v21 y `ali-catalogo` v30 | **HECHO** 01/01/2027, 14:40 UTC, commit `e748dafb` | Volver a desplegar el `index.ts` de una línea con el commit `a9b280430fb1808bbbcbd0c0332c8e5480604ff3` (v20 y v29) |
| A5 | Desplegar `retador-avisos` (un aviso repetido a la vez se procesa una sola vez; los que fallaron se rehacen) | Preparado, sin autorizar | Desplegar la versión anterior (v2) |
| A6 | Desplegar `importar-enlace` y `mcp` (marcan el origen `asistente`) | **No hizo falta**: el origen se deduce de la acción. Sin desplegar | Desplegar la versión anterior |

**B. Compatibilidad dormida: HECHA el 01/01/2027 (DP4)**

| # | Acto | Estado | Marcha atrás |
|---|---|---|---|
| B1 | Oferta 2027 apagada | **HECHO** 15:13 y 15:16 UTC, `20270101151307` y `20270101151637` | `900_marcha_atras.sql`, apartado B1, después de B2 |
| B2 | Reserva de productos activos | **HECHO** 15:19 UTC, `20270101151914` | `900_marcha_atras.sql`, apartado B2 |
| B3 | `acciones-usuario` v17 | **HECHO** 15:20 UTC, commit `eaafc49` | Commit `a9b280430fb1808bbbcbd0c0332c8e5480604ff3` (v16) |
| B4 | `retador-tienda` v25 | **HECHO** 15:21 UTC, commit `eaafc49` | Commit `d2484cacaee784939685582cbcf2b13354b71dd3` (v24) |
| B5 | `monitor-proveedor` v7 | **HECHO** 15:21 UTC, commit `eaafc49` | Commit `d2484cacaee784939685582cbcf2b13354b71dd3` (v6) |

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
deshace los planes (005 y 002), probado en local; la medición va aparte, en `901`. Ojo: con cuentas en `2027-01` no se ejecuta sin decidir
antes a qué plan vuelven.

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
3. Qué actos pendientes del apartado 4 (A5 y el grupo C) autoriza, uno por uno.
