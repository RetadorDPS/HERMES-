# Cierre de DropshipPilot 2027: estado de cada hito

Fecha: 01/01/2027.

Este documento cumple el encargo de [MISION_CIERRE_DROPSHIPPILOT_2027.md](MISION_CIERRE_DROPSHIPPILOT_2027.md), con la adenda
obligatoria [ARQUITECTURA_CATALOGO_IA_Y_LICENCIAS_2027.md](ARQUITECTURA_CATALOGO_IA_Y_LICENCIAS_2027.md). Sustituye la plantilla
inicial, en la que los seis hitos estaban «Pendiente». No registra estimaciones como medidas.

- **Rama:** `planificacion/planes-rentabilidad-2027` (nada en `main`).
- **Versión de la app publicada:** **v97** (sin cambios: no se ha subido nada a `main`).
- **Vista previa de revisión:** artefacto «Planes 2027 y consumo, vista previa», https://claude.ai/artifact/1ybKuhU7gU6o2QFrFnyPrg
  (privado de Daniel).

**Leyenda:**

- **TERMINADO:** código y pruebas hechos.
- **PROBADO:** además, comprobado con datos o pantallas.
- **EN PREVIEW:** se ve en la vista previa, no en la app publicada.
- **BLOQUEADO:** espera algo concreto, con su dueño.

**Nada de esta misión está activo en producción:**

- ninguna migración aplicada;
- ninguna función desplegada;
- ningún cobro, gasto ni llamada a proveedores.

## Resumen por hito

| Hito | Estado | Commit | Evidencia |
|---|---|---|---|
| D0 Planes 2027 en pantalla | TERMINADO · PROBADO · EN PREVIEW | `2a45c97`, `7078dff` | Pruebas `tests/planes/catalogo-2027.test.ts` (6). Capturas `docs/capturas/planes-2027/` a 360/390/412 px y escritorio, claro y oscuro, sin desplazamiento lateral. 0 botones de pago activos |
| D1 Planes en el servidor | TERMINADO · PROBADO (Postgres local) · BLOQUEADO para aplicar | `a63b4c8` | `supabase/propuestas/2027/001`, `002` y `900`. `tests/sql/planes-2027.test.ts`: la versión de hoy responde IGUAL que la función de producción; Gratis 2027 es mensual; cada página gasta; 12 consumos a la vez → 5 permitidos; la marcha atrás deja todo como estaba |
| D2 Registro de llamadas y cuota compartida | TERMINADO · PROBADO (simulador) · BLOQUEADO para activar | `ae6f555` | `_compartido/registro-llamadas.ts` (ya enganchado en `cj-catalogo` y `ali-catalogo`, sin desplegar). `003_registro_llamadas.sql`. `_compartido/cuota-compartida.ts` + `docs/contrato-cuota-compartida.md`. 9 pruebas, con 50 sesiones a la vez |
| D3 Consumos inútiles y vigilante | TERMINADO · PROBADO (pruebas y datos) · BLOQUEADO para activar | `0e7c46c` | Vigilante por páginas, ociosos cada 60 h y tope por plan (`monitor-proveedor/cola.ts`, 3 pruebas). Avisos que se rehacen (2 pruebas). Caché de 5 min de la configuración de Retador. `004_mantenimiento_tareas.sql` en modo simulación |
| D4 Consumo del vendedor y del administrador | TERMINADO · PROBADO (datos reales) · EN PREVIEW | `c73fe87` | «Tu consumo» en Facturación (usa la acción `uso`, YA desplegada). Panel «Consumo y capacidad» en Administración (acción `consumo_admin`, sin desplegar). Capturas `docs/capturas/consumo-2027/`. 2 pruebas |
| D5 Licencias, IA, cierre y relevo | TERMINADO (documentos y módulos) · licencias BLOQUEADO | este commit | `docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md`, `docs/contrato-ia-futura.md`, `_compartido/presupuesto-ia.ts`, `_compartido/catalogo-autorizado.ts` (3 pruebas), `docs/RELEVO_A_RETADOR_2027.md` |

**Pruebas totales:** 99 de 99 pasan (`npx tsx --test tests/**/*.test.ts`). Los tipos están limpios (`npx tsc --noEmit`). La versión
estática se construye bien (`RUTA_BASE=/HERMES- node scripts/estatico/construir.mjs`).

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

- Nada nuevo en la app real con sesión. Ninguna función desplegada ni migración aplicada, por falta de autorización.
- El panel de Administración con la acción nueva. «Tu consumo» sí usa la acción ya desplegada, pero no se ha visto con sesión real.
- La cuota compartida contra una autoridad real: Retador aún no la tiene.
- La recepción de un `pedido_nuevo` real.
- Las licencias. Todas están PENDIENTES (ver la matriz).

## Autorizaciones pendientes (en UNA lista, para Daniel)

1. Aplicar `001` y `002` (planes 2027 versionados; ninguna cuenta cambia de versión sola) y desplegar `acciones-usuario`,
   `retador-tienda` y `monitor-proveedor` con su paquete.
2. Aplicar `003` (registro de llamadas) y desplegar `cj-catalogo`, `ali-catalogo`, `importar-enlace` y `monitor-proveedor`. Luego
   medir una semana.
3. Limpiar el historial de tareas (`004`, parte A): borra 12.132 filas de más de 14 días y programa la limpieza diaria.
4. Tras una prueba coordinada de `pedido_nuevo` con Retador: barrido de pedidos cada 6 h y reintento de avisos cada hora (`004`,
   parte B).
5. Desplegar `retador-avisos` (los avisos que fallaron se rehacen) y `acciones-usuario` (panel de consumo).
6. Enviar las preguntas de soporte a CJ y a AliExpress (matriz, apartado 3) y mandar las capturas de las consolas.
7. Borrar las funciones de prueba ya desactivadas: `cj-sonda-ajustes`, `ali-sonda-foto`, `sonda-imagen`, `prueba-importar` y
   `retador-prueba`.
8. Poner en marcha la oferta 2027: los precios y los cobros los decide Daniel y el cobro lo hace Retador.
