# Contrato: cuota COMPARTIDA de proveedores (Retador + DropshipPilot)

Estado: **PROPUESTA (D2 de la misión de cierre)**. No hay nada activado ni desplegado. Lo único que Retador tiene que construir está
en el apartado 6. Fecha: 01/01/2027.

## Actualización después de R1 (01/01/2027)

Los tipos y pruebas de `_compartido/cuota-compartida.ts` del commit c661ac4827951649b1a27b5101be96b7707a028f prevalecen frente al esquema histórico de abajo. Ahora son **seis operaciones**: `reservar` devuelve estado nueva/en_curso/confirmada/incierta, posible resultado autorizado e idempotencia; `confirmar` admite resultado opcional; se añade `resolverIncierta(reserva, seLlamo, puntosReales)`. `estado` incluye inciertas. Caducar sin confirmación no libera lo reservado: se conserva como gasto incierto y se reconcilia; no se repite una operación hasta saber qué pasó. Modo activo y autoridad nula o caída: 0 llamadas. La autoridad de producción deberá autenticar actor/app, enlazar clave a hash privado de toda petición y autorización, no almacenar o compartir respuesta de proveedor sin permiso, y devolver alternativa segura si no puede reproducir resultado. Retador debe pasar las 14 pruebas actuales, además de pruebas persistentes y de aislamiento. La integración física aún no existe. ChatGPT ejecutó las 14 de cuota con mock local y todas pasaron. No se autoriza despliegue.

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

La autoridad vive en **un solo sitio**: se propone Retador Core, porque ya es dueño de la cuenta CJ y de los pedidos. Tiene cinco
operaciones:

| Operación | Entrada | Salida |
|---|---|---|
| `reservar` | `clave` (idempotencia), `cuenta` (huella opaca, nunca la clave), `app`, `prioridad`, `inquilino` (vendedor opaco o null), `endpoint` (sin parámetros), `puntos`, `caducaEnMs` | `{ ok, reserva, bolsa, repetida }` o `{ ok:false, motivo: sin_cupo/inquilino/datos/cuenta, reintentarEnMs, mensaje }` |
| `confirmar` | `reserva`, `puntosReales` | `{ ok }` (idempotente) |
| `cancelar` | `reserva` | `{ ok }` |
| `reconciliar` | `cuenta`, `usadosHoySegunProveedor` (CJ `pointsInfo.usedToday`) | `{ ok, ajuste }` |
| `estado` | `cuenta` | día, total, gastado real, reservado y cada bolsa (tope, confirmado, reservado) |

**Garantías:**

- La misma `clave` devuelve la misma reserva, así que un reintento no gasta dos veces.
- Una reserva sin confirmar **caduca sola** (2 min por defecto).
- Reservar se hace en una transacción con bloqueo por cuenta (en la base: `pg_advisory_xact_lock` por cuenta), así que dos reservas a
  la vez nunca ven el mismo saldo.
- «Gastado real» es el MAYOR entre lo confirmado y lo que dice el proveedor.

Los tipos exactos están en `supabase/functions/_compartido/cuota-compartida.ts`. La implementación de referencia es
`AutoridadMemoria`, en el mismo archivo.

## 4. Adaptador de DropshipPilot (`conCuota`)

1. Reserva antes de llamar. Si no hay cupo, **no llama** al proveedor y devuelve el motivo (la pantalla ofrece la memoria o dice
   cuándo se renueva).
2. Llama y confirma con los puntos reales. Con CJ además reconcilia con `pointsInfo.usedToday`.
3. Si la llamada falla después de salir, se confirma lo reservado: es más prudente contar de más que de menos.
4. Si la autoridad no responde:
   - tras la activación coordinada (`activa`), **no se llama** (no hay doble presupuesto);
   - antes de activarla, se sigue como hoy, con el freno local de siempre (`tomar_turno_proveedor` y el tope de `UsoProveedorDia`).

Hoy el adaptador **no está conectado** a las funciones desplegadas: se conecta en el paso de activación (apartado 7).

## 5. Registro de llamadas físicas (ya en el código de DP, sin activar)

- `cj-catalogo` y `ali-catalogo` anotan cada llamada REAL al proveedor:
  - qué se anota: dirección sin parámetros, acción, origen, resultado (ok, error o límite), tiempo y puntos;
  - cuándo se vuelca: una sola vez por petición, agregada por día;
  - dónde se guarda: `LlamadaProveedorDia`, con el último `pointsInfo` de CJ en `CuentaProveedorEstado`.
- El origen lo pone quien llama: `usuario` (acciones-usuario), `importar` (importar-enlace), `vigilante` (monitor-proveedor) y
  `administracion` (pantalla de administración).
- No se guarda ninguna consulta, texto, clave ni dato personal.
- Migración propuesta (no aplicada): `supabase/propuestas/2027/003_registro_llamadas.sql`. Mientras no se aplique, el volcado falla en
  silencio y nada cambia.
- Pruebas: `tests/proveedores/registro-llamadas.test.ts`.
- Sirve para explicar picos como el de AliExpress del 21–25/12/2026, que hoy no se puede explicar, y para el panel de consumo (D4).

## 6. Lo que Retador tiene que hacer (mensaje preparado, sin enviar)

1. Crear en **su** base la autoridad con las cinco operaciones del apartado 3:
   - tablas de presupuesto por cuenta y reservas, con bloqueo por cuenta;
   - exponerla a DropshipPilot con el mismo esquema de firma que los avisos (`x-retador-firma`).
2. Usar la autoridad también en sus propias llamadas a CJ: compradores, pedidos, `cj-quota-log`. Si solo la usa DropshipPilot, el
   reparto no protege nada.
3. Enviar a la autoridad el `pointsInfo.usedToday` que ya lee en `cj_quota_log` (reconciliar).
4. Confirmar el presupuesto del apartado 2, o proponer otro con datos de su registro. El máximo medido en `cj_quota_log` es 5.490
   puntos en un día.
5. Pasar las pruebas: `tests/proveedores/cuota-compartida.test.ts` describe el comportamiento exacto (idempotencia, caducidad,
   reparto justo, nada prestado de compradores y pedidos, 50 sesiones a la vez).

## 7. Activación (NO autorizada todavía; pide permiso de Daniel)

Cada paso espera a que el anterior esté comprobado:

1. Aplicar `003_registro_llamadas.sql` en DP y desplegar `cj-catalogo`, `ali-catalogo`, `acciones-usuario`, `importar-enlace` y
   `monitor-proveedor` con el registro.
2. Medir una semana.
3. Retador construye la autoridad en preproducción y pasa las pruebas.
4. Conectar `conCuota` en `cj-catalogo` en modo **no activo**: reserva, pero si la autoridad falla se sigue como hoy. Medir.
5. Pasar a **activa**.
6. Lo mismo con AliExpress cuando se conozca su tope.
