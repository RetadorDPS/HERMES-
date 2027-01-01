# Contrato: cuota COMPARTIDA de proveedores (Retador + DropshipPilot)

Estado (01/01/2027):

- **Cuota compartida: PROPUESTA.** No está conectada ni activada. Lo que Retador tiene que construir está en el apartado 6.
- **Medición de DropshipPilot (apartado 5): DESPLEGADA** el 01/01/2027. Solo mide; no reserva ni limita nada.

## 1. Por qué

- CJ da **50.000 puntos al día por cuenta**. Es un dato real, pedido a CJ con permiso de Daniel el 01/01/2027 (`/setting/get`:
  `qpsLimit` 100, `pointsInfo.total` 50.000).
- La misma cuenta la usan Retador (compradores, pedidos, operación) y DropshipPilot (vendedores, vigilancia). Hoy cada app se frena
  por su cuenta y **ninguna sabe lo que gasta la otra**.
- Un día malo de una app (un pico de vigilancia, una descarga grande) puede dejar sin cuota a los compradores y pedidos de la otra.
- CJ ya congeló el acceso una vez por exceso de llamadas.
- **AliExpress:** su cuota diaria no se puede consultar por la API. Lo medido es al menos 2.286 llamadas en un día sin rechazos. Sus
  números son **por medir**: el contrato se aplica igual, con el tope que se fije cuando se conozca.

## 2. Presupuesto diario propuesto (CJ, por cuenta)

El presupuesto se reinicia cada día UTC y **no se acumula**.

| Bolsa | Puntos/día | Quién la usa |
|---|---|---|
| Compradores y pedidos (Retador) | 15.000 | comprador, pedido |
| Urgencias | 5.000 | urgencia (p. ej. stock de un producto con carrito abierto) |
| Acciones de vendedores | 10.000 | vendedor (DropshipPilot o Retador): buscar, ficha, cotizar, importar |
| Vigilancia | 10.000 | vigilante de precio y existencias |
| Operación de Retador | 5.000 | tareas internas de Retador |
| Colchón | 5.000 | solo compradores, pedidos y urgencias, cuando se acaba su bolsa |

**Reglas:**

- Lo de compradores, pedidos, urgencias y colchón **nunca se presta** a lo de baja prioridad. Si la cuenta se gasta por fuera (otra
  herramienta, el panel de CJ), lo primero que se corta es lo de baja prioridad.
- **Reparto justo:** cada vendedor tiene como mucho 1.000 puntos al día en acciones y 1.500 en vigilancia. Son cifras propuestas y se
  ajustan cuando haya datos del registro.
- Puntos por dirección de CJ: los de su tabla pública. Son 10 casi todas y 50 la página de búsqueda (`/product/listV2`), y coinciden
  con el `cj_quota_log` de Retador. Están en `_compartido/registro-llamadas.ts` (`PUNTOS_CJ`).

## 3. Operaciones

La autoridad vive en **un solo sitio**: Retador, que es dueño de la cuenta de CJ y de los pedidos. Tiene **seis** operaciones. Los tipos
exactos y la implementación de referencia (`AutoridadMemoria`) están en `supabase/functions/_compartido/cuota-compartida.ts` y mandan
sobre esta tabla.

| Operación | Entrada | Salida |
|---|---|---|
| `reservar` | `clave` (idempotencia), `cuenta` (huella opaca, nunca la clave del proveedor), `app`, `prioridad`, `inquilino` (vendedor opaco o null), `endpoint` (sin parámetros), `puntos`, `caducaEnMs` | `{ ok: true, reserva, bolsa, repetida, estado, resultado? }` con `estado` = `nueva`, `en_curso`, `confirmada` o `incierta`; o `{ ok: false, motivo, reintentarEnMs, mensaje }` con `motivo` = `sin_cupo`, `inquilino`, `datos`, `cuenta` o `clave_reutilizada` |
| `confirmar` | `reserva`, `puntosReales`, `resultado` (opcional) | `{ ok }` (idempotente) |
| `cancelar` | `reserva` | `{ ok }`. Solo cuando se sabe que la llamada no salió |
| `resolverIncierta` | `reserva`, `seLlamo`, `puntosReales` | `{ ok }`. Cierra una reserva dudosa cuando se averigua qué pasó |
| `reconciliar` | `cuenta`, `usadosHoySegunProveedor` (CJ `pointsInfo.usedToday`) | `{ ok, ajuste }` |
| `estado` | `cuenta` | día, total, gastado real, reservado, inciertas y cada bolsa (tope, confirmado, reservado) |

**Garantías:**

- **Una operación = una llamada.** Solo `estado: nueva` permite llamar. Si la clave se repite: ya hecha, se devuelve el resultado guardado;
  en curso o incierta, no se llama. La misma clave para otra petición se rechaza.
- **Caducar no libera.** Una reserva sin confirmar (2 min por defecto) pasa a incierta y cuenta como gastada hasta resolverla.
- **Sin carreras.** Reservar va en una transacción con bloqueo por cuenta (`pg_advisory_xact_lock`).
- **Gastado real** es el MAYOR entre lo confirmado y lo que dice el proveedor.
- **Sin autoridad, en modo activo, no se llama.**

**Obligatorio en la versión de producción (Retador):** autenticar la app y quién pide con la firma `x-retador-firma`; ligar cada clave a una
huella de la petición completa; guardar en su base (la de memoria es solo la referencia); no guardar ni compartir respuestas del proveedor
mientras su licencia esté pendiente. Si no puede devolver el resultado, contesta «ya hecha», nunca permite repetir.

## 4. Adaptador de DropshipPilot (`conCuota`)

1. Reserva antes de llamar. Si no hay cupo, **no llama** al proveedor y devuelve el motivo (la pantalla ofrece la memoria o dice
   cuándo se renueva).
2. Llama y confirma con los puntos reales. Con CJ además reconcilia con `pointsInfo.usedToday`.
3. Si la llamada falla después de salir, se confirma lo reservado: es más prudente contar de más que de menos.
4. Si la autoridad no responde:
   - tras la activación coordinada (`activa`), **no se llama** (no hay doble presupuesto);
   - antes de activarla, se sigue como hoy, con el freno local de siempre (`tomar_turno_proveedor` y el tope de `UsoProveedorDia`).

Hoy el adaptador **no está conectado** a las funciones desplegadas: se conecta en el paso de activación (apartado 7).

## 5. Medición de llamadas reales (DropshipPilot, desplegada)

- **Desde:** 01/01/2027, 14:41 UTC. `cj-catalogo` v21, `ali-catalogo` v30 y migración `20270101143938_registro_llamadas_proveedor.sql`.
- **Qué anota:** cada llamada real al proveedor, también si falla por red: dirección sin parámetros, acción, origen, resultado, tiempo y
  puntos de CJ estimados con su tabla pública. Se agrega por día y se guarda después de responder.
- **Dónde:** `LlamadaProveedorDia`, y el último dato oficial de la cuenta de CJ en `CuentaProveedorEstado`. Solo lo lee el administrador.
- **No guarda** consultas, textos, claves ni datos personales.
- **Límites y cobertura:** en `AVANCE_CLAUDE_DP_2027.md`. **Resumen de siete días:** `consultas/medicion-proveedores-7-dias.sql`.

## 6. Lo que Retador tiene que hacer (mensaje preparado, sin enviar)

1. Crear en **su** base la autoridad con las seis operaciones del apartado 3:
   - tablas de presupuesto por cuenta y reservas, con bloqueo por cuenta;
   - exponerla a DropshipPilot con el mismo esquema de firma que los avisos (`x-retador-firma`).
2. Usar la autoridad también en sus propias llamadas a CJ: compradores, pedidos, `cj-quota-log`. Si solo la usa DropshipPilot, el
   reparto no protege nada.
3. Enviar a la autoridad el `pointsInfo.usedToday` que ya lee en `cj_quota_log` (reconciliar).
4. Confirmar el presupuesto del apartado 2, o proponer otro con datos de su registro. El máximo medido en `cj_quota_log` es 5.490
   puntos en un día.
5. Pasar las 14 pruebas de `tests/proveedores/cuota-compartida.test.ts` (una llamada por operación, reservas inciertas, reparto justo, nada
   prestado de compradores y pedidos, 50 sesiones a la vez) y añadir las suyas: persistencia, aislamiento entre vendedores y firma.

## 7. Activación (NO autorizada todavía; pide permiso de Daniel)

Cada paso espera a que el anterior esté comprobado:

1. ~~Medición en DP~~ HECHO el 01/01/2027 (apartado 5).
2. Medir una semana: resumen desde el 09/01/2027 UTC.
3. Retador construye la autoridad en preproducción y pasa las pruebas.
4. Conectar `conCuota` en `cj-catalogo` en modo **no activo**: reserva, pero si la autoridad falla se sigue como hoy. Medir.
5. Pasar a **activa**.
6. Lo mismo con AliExpress cuando se conozca su tope.
