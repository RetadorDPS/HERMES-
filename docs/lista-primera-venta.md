# Lista para la primera venta real (05/12/2026, v91)

Todavía no ha habido ninguna venta (0 pedidos en DropshipPilot y 0 pedidos como vendedor en Retador en los últimos 90 días,
comprobado hoy). Esta lista dice cómo debe ir la primera venta paso a paso, qué está comprobado y qué no, y qué hace cada
uno cuando llegue.

Quién hace qué: **Retador** cobra al comprador, guarda el dinero, compra al proveedor (CJ o AliExpress) con su cuenta,
informa del envío y paga al vendedor en su Billetera (contratos 1.7 y 1.8). **DropshipPilot** trae el producto, lo publica,
vigila precio y existencias, recibe el aviso del pedido y enseña al vendedor cuánto gana.

## AVISO: CJ desactivó el acceso a su API (05/12/2026, 17:52 UTC)

Al probar hoy una búsqueda en CJ, CJ respondió «Your API access has been disabled» (acceso desactivado por CJ). No lo
provocó la prueba: fue una sola llamada y era la única rechazada del día (las otras 216 de hoy habían salido bien). No se
sabe la hora exacta en que CJ lo desactivó. Mientras siga así, en DropshipPilot no se puede buscar, añadir, completar fichas
ni vigilar precio y existencias de productos de CJ (los de AliExpress funcionan con normalidad). **Lo tiene que reactivar
Daniel en su cuenta de CJ**: Mi cuenta → Autorización → API Stores (`cjdropshipping.com/my.html#/authorize/APIStores`).
La compra de un pedido la hace Retador con su propia conexión con CJ, que es aparte y no se ha comprobado aquí.

## El camino de una venta

| # | Paso | Quién | Estado a 05/12/2026 |
|---|---|---|---|
| 1 | El producto está publicado en Retador con precio que no pierde dinero | DropshipPilot | **Comprobado en la app real**: 28 productos publicados en 3 tiendas vinculadas; el servidor niega precios bajo el mínimo |
| 2 | Existencias, envío y precio al día | DropshipPilot (`monitor-proveedor`, cada 10 min) | **Comprobado en datos**: 144 vueltas en 24 h sin fallos y 43 anotaciones en `SyncLog`; si el coste sube y el precio ya no vale, el producto se pausa. **CJ parado hasta que se reactive su API** (ver aviso) |
| 3 | El comprador paga en Retador y el dinero queda retenido | Retador | No comprobado (sin venta) |
| 4 | Retador avisa a DropshipPilot (`pedido_nuevo`, firmado) | Retador → `retador-avisos` | Firma comprobada con avisos reales (`prueba` y `tarifas_cambiadas`); **nunca ha llegado un `pedido_nuevo`** |
| 5 | Si el aviso se pierde, el barrido lo recoge | `pedidos-barrido` (cada 30 min) | **Comprobado en datos**: 48 vueltas en 24 h sin fallos; llega a Retador con las 3 tiendas |
| 6 | Retador compra al proveedor | Retador | No comprobado (sin venta). DropshipPilot no compra (`compras-proveedor` apagada) |
| 7 | Número de seguimiento y estados (comprado, enviado, entregado) | Retador | No comprobado |
| 8 | El vendedor ve la venta, su ganancia y el estado del dinero en «Pedidos» | DropshipPilot (`dropship-finanzas`) | Pantalla construida; sin ventas no se ha visto ninguna cifra real |
| 9 | El dinero pasa a la Billetera del vendedor al liberarse | Retador | No comprobado |
| 10 | Cancelación o devolución | Retador | Sin acordar ni probar |

## Qué hace Daniel cuando llegue la primera venta

1. **No tocar nada del producto** (precio, existencias) hasta que el pedido esté comprado al proveedor.
2. En Retador: comprobar que el pedido aparece pagado y apuntar su número (R-…).
3. En DropshipPilot → **Pedidos**: comprobar que aparece (al momento si llegó el aviso; como mucho en 30 minutos por el
   barrido), con la ganancia y el estado del dinero «retenido».
4. En Retador: comprobar que la compra al proveedor se hizo (estado de la compra) y que las existencias bajaron.
5. Cuando llegue el seguimiento, comprobar que se ve en los dos lados.
6. Cuando se entregue y pasen los días de liberación, comprobar que el dinero aparece en la Billetera de Retador.
7. Decirle a Claude el número del pedido. Claude comprueba en la base (sin tocar nada) el pedido, el aviso recibido, el
   barrido y las anotaciones, y marca como **verificadas** las capacidades `pedido`, `pago` y `seguimiento` del proveedor
   en `ProveedorCapacidad`.

Si algo falla en un paso, se apunta el paso y la hora y no se repite nada a mano: Claude lo revisa en los registros.

## Opción: una compra de prueba controlada (solo si Daniel la autoriza)

Daniel (u otra persona de confianza) compra en Retador el producto publicado más barato y lo recibe. Cuesta dinero real
(producto + envío), por eso **no se hace sin su permiso**. Sirve para recorrer los 10 pasos antes de que compre un cliente.

## Lo que Claude comprueba al recibir el número del pedido (solo lectura)

```sql
-- Pedido guardado en DropshipPilot
select id, "storeId", "storeOrderNumber", status, "fulfillmentStatus", "trackingNumber", "createdAt" from "Order" order by "createdAt" desc limit 5;
-- Avisos y anotaciones de las últimas horas
select type, status, message, "createdAt" from "SyncLog" where "createdAt" > now() - interval '6 hours' order by "createdAt" desc;
-- El barrido de pedidos corrió sin fallos
select status, start_time from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'pedidos-barrido') order by start_time desc limit 5;
```

Y en los registros de funciones: `retador-avisos` (aviso `pedido_nuevo`) y `pedidos-barrido`.
