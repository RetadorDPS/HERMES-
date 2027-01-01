# Relevo de DropshipPilot a Retador (2027)

Fecha: 01/01/2027. Sirve para desconectar el conector de DropshipPilot (DP), conectar el de Retador y seguir allí sin perder nada.
Todo lo que hace falta está en el repositorio `RetadorDPS/HERMES-`, rama `planificacion/planes-rentabilidad-2027`: no hace falta
volver a conectar DP para leer nada de esto.

- **Estado de cada hito y evidencias:** [CIERRE_DROPSHIPPILOT_2027.md](CIERRE_DROPSHIPPILOT_2027.md).
- **Versión de la app publicada:** v97 (`main`, sin cambios en esta misión).

## 1. Qué queda hecho en DP y dónde

| Pieza | Archivos | Estado |
|---|---|---|
| Oferta 2027 (precios, capacidades, anual = ×10) | `src/lib/planes/catalogo-2027.ts` (fuente única), `src/components/planes/planes-2027.tsx` | En la vista previa; contratación bloqueada |
| Planes en el servidor, versionados | `supabase/propuestas/2027/001`, `002` y `900` (marcha atrás) | Sin aplicar; probado en Postgres local |
| Plan conjunto con nombres iguales | `supabase/functions/_compartido/plan-conjunto.ts` | En el código de `retador-tienda`; solo rige si Retador manda `vendedor.oferta_version = "2027-01"` |
| Página = unidad, activos y vigilados por plan | `acciones-usuario` (`consumirPagina`, `capacidadDe`), `retador-tienda` (`comprobarTopeActivos`), `monitor-proveedor/cola.ts` | En el código, sin desplegar; si la base no tiene la migración, todo sigue como hoy |
| Registro de llamadas físicas | `_compartido/registro-llamadas.ts`, `003_registro_llamadas.sql` | En el código de `cj-catalogo` y `ali-catalogo`, sin desplegar |
| Cuota compartida (contrato, simulador, adaptador) | `_compartido/cuota-compartida.ts`, `docs/contrato-cuota-compartida.md` | Falta la autoridad en Retador |
| Avisos fiables y caché de configuración | `retador-avisos` (`avisos-estado.ts`, `reintentar_pendientes`), `retador-tienda` (`configDe`) | Sin desplegar |
| Mantenimiento de tareas | `004_mantenimiento_tareas.sql` | En simulación; necesita permiso |
| Consumo del vendedor y del administrador | `src/lib/consumo/resumen.ts`, `src/components/consumo/*`, acción `consumo_admin` | En la vista previa; «Tu consumo» ya funciona con el servidor desplegado |
| Licencias | `docs/MATRIZ_LICENCIAS_PROVEEDORES_2027.md`, `_compartido/catalogo-autorizado.ts` | Todo PENDIENTE; precarga, reutilización e IA bloqueadas |
| IA futura | `docs/contrato-ia-futura.md`, `_compartido/presupuesto-ia.ts` | IA propia apagada |
| Vista previa reproducible | `scripts/vista-previa/construir.sh` | Artefacto «Planes 2027 y consumo, vista previa» |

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
   - Debe pasar `tests/proveedores/cuota-compartida.test.ts`.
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
- Sin paquete (se despliegan con sus archivos): `retador-avisos` e `importar-enlace`.

## 4. Despliegue seguro (cuando Daniel autorice, paso a paso)

**Cómo se despliega:** igual que hasta ahora (`CLAUDE.md`, «Despliegue de funciones»).

1. `node scripts/desplegar/empaquetar.mjs <función>`.
2. Subir el paquete a `main`.
3. Desplegar un `index.ts` de una línea que importa el paquete desde ese commit.

**Orden, con una comprobación en cada paso:**

1. Aplicar `001` y, aparte, `002`.
   - Comprobar como usuario `authenticated` que las cuentas siguen en `legado` y que `consumir_cuota` responde igual.
   - La prueba local ya lo hace: `tests/sql/planes-2027.test.ts`.
2. Desplegar `acciones-usuario`.
   - Comprobar `uso` y una búsqueda (solo la página 1 gasta en `legado`).
3. Aplicar `003` y desplegar `cj-catalogo`, `ali-catalogo` e `importar-enlace`.
   - Comprobar que se llenan filas en `LlamadaProveedorDia`.
4. Desplegar `monitor-proveedor`.
   - Comprobar una vuelta: `fueraDelPlan = 0` con `legado`.
5. Desplegar `retador-tienda` y `retador-avisos`.
6. Para pasar una cuenta a la oferta 2027: `update "User" set "planVersion" = '2027-01' where id = …`, de una en una y con permiso.

**Marcha atrás:**

- Se vuelve a desplegar el `index.ts` del commit anterior. Las versiones anteriores están en `CLAUDE.md` de `main`.
- `900_marcha_atras.sql` deja la base como hoy. Probado en local.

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
3. Las 8 autorizaciones de `CIERRE_DROPSHIPPILOT_2027.md`.
