# Cierre de DropshipPilot 2027: estado de cada hito

Fecha: 01/01/2027.

Este documento cumple el encargo de [MISION_CIERRE_DROPSHIPPILOT_2027.md](MISION_CIERRE_DROPSHIPPILOT_2027.md), con la adenda
obligatoria [ARQUITECTURA_CATALOGO_IA_Y_LICENCIAS_2027.md](ARQUITECTURA_CATALOGO_IA_Y_LICENCIAS_2027.md). Sustituye la plantilla
inicial, en la que los seis hitos estaban «Pendiente». No registra estimaciones como medidas.

- **App publicada:** **v98** (commit `d24ab48` en `main`). Página de planes: https://retadordps.github.io/HERMES-/planes/
- **En el servidor:** medición pasiva de proveedores (DP2) y compatibilidad dormida con los planes 2027 (DP4). Oferta 2027 **apagada**.
- **Pendiente de mirar con el conector de DP** (no se pudo el 01/01): primera revisión real del vigilante v7 y primeras filas de CJ.
  Consulta: `docs/consultas/comprobacion-pendiente-dp4.sql`.
- **Medición:** primera fila real (AliExpress, vigilante, 15:20 UTC), igual que el contador antiguo. CJ, todavía sin tráfico. La semana se consulta
  desde el 09/01 UTC con `docs/consultas/medicion-proveedores-7-dias.sql`.
- **Rama de trabajo:** `planificacion/planes-rentabilidad-2027`.
- **Entregas con fecha y evidencia:** [AVANCE_CLAUDE_DP_2027.md](AVANCE_CLAUDE_DP_2027.md).

## Última ronda: DP1 a DP4 (coordinación de los tres Claude)

| Bloque | Estado | Commit | Resultado |
|---|---|---|---|
| **DP1** página de planes | PUBLICADA (v98) | `d24ab48` en `main` | Todo visible, sin «Ver más» ni desplegables. Comisión 20/15/12/10 % junto a lo que conserva el vendedor. 48 estados revisados en la dirección real publicada, 0 fallos. Publicación y comprobaciones de GitHub correctas |
| **DP2** medición de proveedores | DESPLEGADA | `e748dafb` en `main` | Migración `20270101143938`, `cj-catalogo` v21 y `ali-catalogo` v30. Permisos comprobados en la base real. Primeras filas: ver el avance |
| **DP3** contrato y cierre | TERMINADO | rama | Contrato del plan conjunto con 13 casos compartidos; corregido que un nombre de plan desconocido bajase a Prueba; contrato de cuota con sus seis operaciones; la comisión sale siempre de Retador (con prueba) |
| **DP4** compatibilidad dormida | TERMINADA | `eaafc49` en `main` | B1 a B5 aplicados y comprobados por separado: 3 migraciones, `acciones-usuario` v17, `retador-tienda` v25 y `monitor-proveedor` v7. Las 5 cuentas, idénticas. 158 de 158 pruebas |

**Leyenda:**

- **TERMINADO:** código y pruebas hechos.
- **PROBADO:** además, comprobado con datos o pantallas.
- **EN PREVIEW:** se ve en la vista previa, no en la app publicada.
- **BLOQUEADO:** espera algo concreto, con su dueño.

**En producción están** la página de la propuesta (v98), la medición pasiva (DP2) y la compatibilidad dormida (DP4). Sin cobros, gastos, cambios de plan, cambios de
comisión ni llamadas de prueba a proveedores.

## Resumen por hito (D0–D5, historia)

Los estados de esta tabla son anteriores a DP4. De D1, D3 y D4 ya está en el servidor lo que detalla el avance de DP4.

| Hito | Estado | Commit | Evidencia |
|---|---|---|---|
| D0 Planes 2027 en pantalla | TERMINADO · PROBADO · EN PREVIEW | `2a45c97`, `7078dff` | Pruebas `tests/planes/catalogo-2027.test.ts` (6). Capturas `docs/capturas/planes-2027/` a 360/390/412 px y escritorio, claro y oscuro, sin desplazamiento lateral. 0 botones de pago activos |
| D1 Planes en el servidor | TERMINADO · PROBADO (Postgres local) · BLOQUEADO para aplicar | `a63b4c8` | `supabase/propuestas/2027/001`, `002` y `900`. `tests/sql/planes-2027.test.ts`: la versión de hoy responde IGUAL que la función de producción; Gratis 2027 es mensual; cada página gasta; 12 consumos a la vez → 5 permitidos; la marcha atrás deja todo como estaba |
| D2 Registro de llamadas y cuota compartida | TERMINADO · PROBADO (simulador) · BLOQUEADO para activar | `ae6f555` | `_compartido/registro-llamadas.ts` (ya enganchado en `cj-catalogo` y `ali-catalogo`, sin desplegar). `003_registro_llamadas.sql`. `_compartido/cuota-compartida.ts` + `docs/contrato-cuota-compartida.md`. 9 pruebas, con 50 sesiones a la vez |
| D3 Consumos inútiles y vigilante | TERMINADO · PROBADO (pruebas y datos) · BLOQUEADO para activar | `0e7c46c` | Vigilante por páginas, ociosos cada 60 h y tope por plan (`monitor-proveedor/cola.ts`, 3 pruebas). Avisos que se rehacen (2 pruebas). Caché de 5 min de la configuración de Retador. `004_mantenimiento_tareas.sql` en modo simulación |
| D4 Consumo del vendedor y del administrador | TERMINADO · PROBADO (datos reales) · EN PREVIEW | `c73fe87` | «Tu consumo» en Facturación (usa la acción `uso`, YA desplegada). Panel «Consumo y capacidad» en Administración (acción `consumo_admin`, sin desplegar). Capturas `docs/capturas/consumo-2027/`. 2 pruebas |
| D5 Licencias, IA, cierre y relevo | TERMINADO (documentos y módulos) · licencias BLOQUEADO | `6e43884` | `docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md`, `docs/contrato-ia-futura.md`, `_compartido/presupuesto-ia.ts`, `_compartido/catalogo-autorizado.ts` (3 pruebas), `docs/RELEVO_A_RETADOR_2027.md` |

**Pruebas totales:** 158 de 158 pasan (01/01/2027) (`npx tsx --test tests/**/*.test.ts`). Los tipos están limpios (`npx tsc --noEmit`). La versión
estática se construye bien (`RUTA_BASE=/HERMES- node scripts/estatico/construir.mjs`).

## Revisión de ChatGPT: estado de cada punto (R0–R3)

| Punto | Estado | Commit | Evidencia |
|---|---|---|---|
| **R0** vista previa navegable | TERMINADO · PROBADO · EN PREVIEW | `50970f1` | Artefacto actualizado. En el móvil, 3 puntos por tarjeta y «Ver más»; tema claro en toda la página; aviso «Propuesta»; panel de administración con datos de EJEMPLO (se retiró la copia de datos reales); AliExpress «Cuota sin verificar» y su máximo como «máximo histórico, no es un límite». Comprobado a 360/390/412 px y escritorio, claro y oscuro: 0 desplazamiento lateral, 0 errores y 0 botones de pago. Capturas en `docs/capturas/` |
| **P0-1** sin autoridad, modo activo | CORREGIDO · PROBADO | `80c4c5d` | Reproducido antes (1 llamada) y después (0 llamadas), también con el freno local a favor y con la autoridad caída |
| **P0-2** misma clave dos veces | CORREGIDO · PROBADO | `80c4c5d` | Antes: 2 llamadas y 10 puntos. Después: 1 llamada, 10 puntos y el mismo resultado. A la vez: 1 llamada y la otra «en curso». Clave reutilizada para otra petición: rechazada. Reserva caducada sin confirmar: «incierta», cuenta como gastada y no se repite. Confirmación con reintento. Fallo de red y cambio de día UTC probados |
| **P1** tope de activos con carreras | CORREGIDO · PROBADO (Postgres local) | `1beb1e4` | `005_reserva_activos.sql`: 12 publicaciones a la vez con tope 5 → 5. Se falla cerrado ante un error inesperado; legado y sin límite, sin tope. Los errores al aplicar el plan conjunto quedan anotados y nunca se baja la versión de la oferta |
| **P1** avisos duplicados a la vez | CORREGIDO · PROBADO | `1beb1e4` | Toma atómica (insertar o actualización condicionada): 3 avisos iguales a la vez → 1 procesado; 2 reintentos de uno fallado → 1. El barrido de 30 min NO se toca |
| **P1** vigilante | CORREGIDO · PROBADO | `1beb1e4` | Lectura rotatoria: 50.000 productos con 20.000 por vuelta → todos en 3 vueltas. Catálogo por trozos. Sin una llamada por cuenta. Ociosos a 24 h en las cuentas de hoy; 60 h solo con la oferta 2027 |
| **P1** devolver cupo de PAGINA | COMPROBADO · sin cambios | `1beb1e4` | La función de producción no depende del tipo: devuelve PAGINA en el mes y el día y nunca baja de 0 (prueba en Postgres local con su definición real) |
| **P1** telemetría | CORREGIDO | `1beb1e4` | CJ anota también la llamada sin respuesta (red o tiempo). AliExpress anota el fallo del token. Origen «asistente» propagado desde el MCP a `acciones-usuario` e `importar-enlace` |
| **P1** caché de configuración | CORREGIDO | `fa820fb` | Publicar, actualizar precios y activar el precio automático piden SIEMPRE la configuración fresca a Retador; la caché solo se usa para preparar y sincronizar |
| **R1** conjunto | TERMINADO | — | Todo lo que depende de DP está corregido y probado |
| **R2** producción | B1–B5 HECHOS en DP4; lo demás, BLOQUEADO (autorización de Daniel, acto por acto) | — | Ver «Autorizaciones pendientes» |
| **R3** Retador | BLOQUEADO (Retador) | — | Autoridad de cuota persistente, aviso `pedido_nuevo` de prueba, identidad común de CJ, cuota de AliExpress, plan conjunto e IA. Ver el relevo |

**Lo que sigue abierto de la revisión (no depende de DP o no es código):**

- La autoridad en memoria es la referencia del contrato, NO un registro de producción. El de verdad lo construye Retador con su base.
- «Nunca devolver dos veces» el mismo cupo se garantiza en el código que llama (la marca `gastado` se apaga tras devolver). La base
  no lleva identificador de operación para devolver cupo. Si Retador centraliza las cuotas, conviene añadirlo allí.
- Los beneficios diferenciales de cada plan (no solo límites) y los precios siguen siendo PROPUESTA hasta que Daniel los valide.

## Datos medidos (consultas de solo lectura a la base real, 01/01/2027)

**Cuentas, productos y cuotas:**

- 5 cuentas, todas con el plan de prueba; 3 de ellas sin límite.
- 28 productos publicados y vigilados; 0 pedidos.
- Uso de cupo este mes: ninguno (el único uso es de cuentas sin límite).
- CJ: 50.000 puntos al día por cuenta y `qpsLimit` 100, según la consulta oficial.
- DropshipPilot gastó como mucho 294 llamadas a CJ en un día (03/12/2026). Son como mínimo unos 2.940 puntos, un 6 % de la cuota.

**AliExpress:**

- La cuota no está publicada.
- El máximo sin rechazos fue de 2.286 llamadas el 24/12/2026.
- El pico del 21 al 25/12 (954 → 2.286 → 1.905) **no se puede explicar** sin el registro físico del D2.

**Avisos de Retador:**

- Se han recibido 16: 10 de producto cambiado, 4 de tarifas y 2 de prueba.
- Todos están procesados y ninguno dio error.
- **Nunca ha llegado un `pedido_nuevo`.**

**Historial de tareas programadas:** 12 MB y 14.820 filas; 12.132 tienen más de 14 días.

**Tareas programadas:** el vigilante corre cada 10 min y el barrido de pedidos cada 30 min.

**Funciones desplegadas:** ver el inventario del relevo, apartado 3.

## Lo que NO se ha verificado

- Las pantallas de la rama con sesión real («Tu consumo», «Consumo y capacidad», planes en Facturación): no están publicadas.
- El panel de Administración con la acción nueva. «Tu consumo» sí usa la acción ya desplegada, pero no se ha visto con sesión real.
- La cuota compartida contra una autoridad real: Retador aún no la tiene.
- La recepción de un `pedido_nuevo` real.
- Las licencias. Todas están PENDIENTES (ver la matriz).

## Autorizaciones pendientes: una por acto, nunca un permiso global

La lista exacta, con lo que es seguro y lo que no, está en [RELEVO_A_RETADOR_2027.md](RELEVO_A_RETADOR_2027.md), apartado 4. Cada
punto es un acto separado y se pide por separado. Borrar filas o funciones, cuotas, precios y cobros no forman parte del mismo acto.
