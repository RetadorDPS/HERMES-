# Proveedores internacionales: registro de Daniel, opinión y plan (02/12/2026)

Daniel trajo un registro de 17 proveedores y servicios para RETADOR / DropshipPilot. Aquí se guarda TAL CUAL (sección 1),
con lo que opina Claude (sección 2) y el plan por fases (sección 3). Nada de esto está construido. Todo lo que dice el
registro sobre APIs, costes y pagos automáticos es información de Daniel **sin verificar**: se considera operativo solo
cuando se compruebe con la API oficial y credenciales reales (regla del propio registro).

Restricción fundamental (del registro): 0 € en suscripciones nuevas; solo se paga mercancía, transporte y servicios de
pedidos reales; nada de contratar planes, ampliar cuotas ni comprar de verdad sin autorización de Daniel.

## 1. Registro (copia fiel de lo que mandó Daniel)

| # | Proveedor | Web / API | Especialidad | Funciones (según el registro) | Coste API (según el registro) | Pago automático | Estado | Prioridad |
|---|---|---|---|---|---|---|---|---|
| 1 | AliExpress | aliexpress.com · open.aliexpress.com | Marketplace y dropshipping | Catálogo, búsqueda, imágenes, variantes, precios, pedidos, seguimiento | Gratis con autorización | Por verificar permisos | Integración existente | Máxima |
| 2 | CJdropshipping | cjdropshipping.com · developers.cjdropshipping.com · gestión API en my.html#/authorize/APIStores · sourcing.cjdropshipping.com | Dropshipping, abastecimiento, almacenes, logística | Catálogo, variantes, inventario, envío, pedidos, pago con saldo, seguimiento, webhooks; abastece de otros (incluido 1688) | Gratis con límites | Con saldo | Cuenta y credenciales existentes | Máxima |
| 3 | 1688 | 1688.com · open.1688.com · aop.alibaba.com | Fabricantes chinos, mayorista | Catálogo, búsqueda, variantes, precio por cantidad, inventario, pedidos y logística según autorización | Por confirmar | — | Alternativa: catálogo con API.SH y compra por CJ | Máxima |
| 4 | Yiwugo | en.yiwugo.com · programa API en /partners/index.html · overseas@yiwugo.com | Mercado mayorista de Yiwu | Productos y tiendas, filtros, marca blanca según acuerdo, pedidos, consolidación, logística | Por confirmar (comercial) | Por verificar | — | Muy alta |
| 5 | Alibaba.com | alibaba.com · openapi.alibaba.com · developer.alibaba.com (apiId=54717) | Fabricantes, mayoristas, dropshipping (ICBU-DropShipping) | Productos, pedidos, envío, pago delegado, seguimiento | Algunas operaciones gratis con autorización | — | Acceso completo pendiente de aprobación | Muy alta |
| 6 | EPROLO | eprolo.com/es · solicitud en /eprolo-api/ | Dropshipping, abastecimiento, almacén, marca | Integración comercial y pedidos | Gratis; sin cuota mensual anunciada | Por verificar | Documentación a pedir al representante | Muy alta |
| 7 | Banggood | banggood.com · /es/dropship.html | Electrónica, herramientas, hogar | Catálogo, imágenes, descripciones, precios, inventario, pedidos, seguimiento | Gratis | Por verificar | — | Muy alta |
| 8 | TVCMALL | tvcmall.com · /es/dropshipping · tvcmall.apifox.cn/api-162165276 | Electrónica, teléfonos, accesorios, repuestos | Categorías, catálogo, variantes, inventario, pedidos, envío, seguimiento; imágenes sin marca de agua con condiciones | Gratis con aprobación | Por verificar | — | Muy alta |
| 9 | HyperSKU | hypersku.com · /pricing/ | Abastecimiento, dropshipping, almacén, marca | Open API, pedidos automáticos, billetera | 0 USD en modalidad básica | Por verificar | Catálogo completo por API por verificar | Alta |
| 10 | SUNSKY | sunsky-online.com/es | Electrónica, teléfonos, repuestos | Catálogo y pedidos | Por confirmar | Por verificar | — | Alta |
| 11 | SaleYee | global.saleyee.com | Hogar, muebles, jardín, herramientas | Catálogo, inventario, pedidos | Por confirmar (solo cuentas Business) | — | — | Media |
| 12 | Chinagoods | chinagoods.com | Mercado de Yiwu digital | Acceso a fabricantes | API pública no confirmada | — | — | Media |
| 13 | DHgate | dhgate.com | Mayorista internacional | Catálogo por terceros; API de compra por verificar | Depende del integrador | — | — | Media |
| 14 | BUYCN | buycn.com/es | Agente de compras en China | MCP de búsqueda, información y enlaces de compra | Por verificar | No confirmada | — | Media |
| 15 | API.SH (servicio) | api.sh · app.api.sh · api.sh/1688-api | Datos del catálogo de 1688 | Búsqueda, imágenes, precios, variantes, inventario; sin compras | Plan gratis de 1.000 consultas/mes (por revalidar) | No | Uso: descubrir en 1688 y comprar por CJ; revisar condiciones de uso comercial | Alta |
| 16 | JTLGO (servicio) | jtlgo.com/es · /developers/ · /mcp/ · endpoint jtlgo.com/api/mcp | Abastecimiento, inspección, consolidación, transporte | Catálogo, cotizaciones, pedidos, compras, logística; entorno de pruebas | Créditos y servicios, por confirmar | — | — | Futura |
| 17 | Elim API (servicio) | elim.asia · in.elim.asia/#/register · /en/docs/ · /en/pricing/ | Catálogos chinos (1688) | Búsqueda, imágenes, precios, variantes, inventario, pedidos, seguimiento | 100 consultas de prueba; 2.000 por 10 USD y 10.000 por 40 USD/mes | — | — | Futura (cuando haya ingresos) |

Requisitos generales del registro (todos): contrato común de conectores (nada de sistemas sueltos); buscador universal;
catálogo maestro compartido; normalización de productos, variantes y SKU; sincronización de precio e inventario;
traducción; comparación de proveedores; precios mayoristas y cantidades mínimas; costes logísticos; importación a tiendas
personales; márgenes y comisiones; compras individuales, mayoristas y colectivas; abastecimiento con agentes; pedidos
manuales, semiautomáticos y automáticos; comprobar fondos antes de comprar; seguimiento logístico unificado; cancelaciones
y devoluciones; liquidación a vendedores; integración con Retador Core y el MCP; caché, paginación y control de cuotas;
seguridad, permisos, idempotencia y auditoría; separar «proveedor de catálogo» y «ejecutor de compra»; comprobar
derechos de republicación de imágenes y productos; comprobar rutas comerciales y aduaneras hacia Cuba; compatibilidad
con lo que ya existe en Retador.

## 2. Opinión de Claude

1. **La base ya está hecha y funciona con dos proveedores.** CJ y AliExpress tienen catálogo, ficha, envío, publicación,
   precio automático, vigilancia y asistente. Pero **todavía no ha entrado ni un pedido real** (0 pedidos en la base a
   02/12/2026). Antes de añadir proveedores conviene cerrar el círculo con los dos que ya hay: una venta real de punta a
   punta (Retador cobra, compra al proveedor, llega el seguimiento, se liquida al vendedor). Cada proveedor nuevo repetirá
   ese recorrido; si falla con dos, fallará con diez.
2. **Un contrato común, pero cada proveedor con sus propias funciones.** El registro pide un contrato común y nuestra regla
   dice que CJ y AliExpress son independientes. No chocan: el contrato fija QUÉ entrega cada conector (buscar, ficha,
   envío, existencias, pedido, pago, seguimiento) y en qué forma; cada proveedor lo cumple con sus propias funciones
   (`cj-*`, `ali-*`, `bg-*`…). Lo compartido (catálogo maestro, publicar, precios, pedidos) solo recibe datos ya
   normalizados. Así un fallo o un corte de un proveedor nunca tumba a otro.
3. **Separar catálogo y compra, como pide el registro, y decidir quién hace cada cosa.** Hoy DropshipPilot es el motor de
   catálogo e importación y **Retador es quien cobra y paga al proveedor** (contratos 1.7 y 1.8). Propuesta: los
   conectores de CATÁLOGO viven en DropshipPilot y los de COMPRA en Retador, con el mismo contrato y el mismo identificador
   de producto y variante a los dos lados. Hay que acordarlo con Retador antes de empezar, porque Retador también tiene
   funciones propias de CJ y AliExpress y no debe haber dos integraciones del mismo proveedor haciendo lo mismo.
4. **El cuello de botella no será el código, sino los permisos.** Alibaba (ICBU), Yiwugo, EPROLO, TVCMALL, Banggood y SUNSKY
   piden aprobación, contacto comercial o cuenta especial. Eso tarda semanas y no depende de nosotros: conviene pedirlos
   todos pronto (solo trámites, sin coste) y construir el conector del primero que conteste con acceso real.
5. **1688 tiene la vía más barata ya abierta:** descubrir productos con un servicio de datos (API.SH, si su plan gratuito y
   sus condiciones de uso comercial lo permiten) y comprar a través del abastecimiento de CJ, que ya tenemos. No hace falta
   pedir la API oficial de 1688 para empezar.
6. **Riesgos que hay que revisar proveedor por proveedor antes de integrarlo:**
   - si sus condiciones permiten revender con fotos y textos (derechos de imagen; TVCMALL ya avisa de condiciones);
   - si permiten vender o enviar cuando el destino final es Cuba, aunque pase por EE. UU. (riesgo de bloqueo de cuenta);
   - límites de llamadas reales (CJ ya congeló el acceso una vez);
   - si el pago automático existe de verdad por API o solo en su web.
   Ninguno de estos puntos se puede dar por bueno sin leer sus condiciones y probar con credenciales.
7. **Mantener la regla de 0 € mensuales.** Elim y JTLGO cuestan dinero o créditos: quedan para cuando haya ingresos, como
   dice el registro.

## 3. Plan por fases (propuesta; se ejecuta solo cuando Daniel lo diga)

**Fase A — Cerrar lo que ya hay (sin coste, sin proveedores nuevos)**
- Primera venta real de punta a punta con CJ y con AliExpress (pedido, compra por Retador, seguimiento, liquidación).
- Redesplegar `retador-tienda` (v19, ya escrita) y adaptar la sugerencia de categoría a las 263 subcategorías nuevas de Retador.
- Medir los límites reales de llamadas de CJ y AliExpress con el contador que ya existe.

*Estado a 05/12/2026 (v90):*
- HECHO: `retador-tienda` v19 desplegada (entidades HTML traducidas en el servidor y aviso de existencias propio de
  AliExpress); arranca (sin sesión → 401) y respondió 200 a dos «preparar» reales por el asistente.
- HECHO: sugerencia de categoría con las subcategorías nuevas de Retador (regla propia de Teléfonos y Altavoces, exclusiones
  por título, reglas y afinados para audio, higiene bucal, mascotas, Halloween, Navidad, medición, escritorio…). Probada con
  163 productos reales del catálogo: los que caían en «Otros» bajan de 22 a 2. Prueba `tests/retador/categorias-retador-real.test.ts`
  con la lista real de Retador. En el asistente (`mcp` v6): un altavoz real sale «Electrónica › Altavoces».
- MEDIDO (sin forzar a los proveedores, como manda la regla): del 03/11 al 05/12 CJ llevó 1665 llamadas (máximo 294 en un
  día, media 56) y AliExpress 851 (máximo 65, media 26), con UN solo rechazo cada uno (CJ el 03/12 con 294; AliExpress el
  01/12 con 65). Conclusión honesta: nunca nos hemos acercado al tope real, así que el tope real NO se conoce todavía; con
  este uso no hay riesgo. Sigue el freno provisional nuestro (3000 CJ, 6000 AliExpress). El contador seguirá midiendo.
- PENDIENTE (necesita a Daniel y un comprador de verdad): la primera venta real de punta a punta. Hoy hay 0 pedidos.

**Fase B — El contrato común de conectores (sin coste)**
- Documento `docs/contrato-conectores.md`: operaciones (buscar, ficha, envío, existencias, pedido, pago, seguimiento,
  cancelación), formato normalizado de producto, variante y SKU, errores y límites, idempotencia y auditoría.
- Tabla de proveedores en la base con sus capacidades marcadas «verificada / por verificar / no tiene».
- Poner CJ y AliExpress detrás del contrato SIN cambiar lo que ya hacen (pruebas antes y después).
- Buscador universal: pregunta a los proveedores activos en serie, con cupo y caché, y junta resultados en el catálogo
  maestro (el mismo producto de dos proveedores se agrupa y se comparan precio, envío y plazo).

*Estado a 05/12/2026 (v91):*
- HECHO: contrato común en `docs/contrato-conectores.md`, con su código (`supabase/functions/_compartido/conector.ts`) y
  pruebas con datos reales (`tests/conectores/`). CJ y AliExpress lo cumplen TAL COMO ESTÁN: comprobado sin llamar a los
  proveedores con las 189 fichas reales de la base y las 468 respuestas de búsqueda de AliExpress en caché. La puerta
  central anota en el registro cualquier búsqueda que no lo cumpla, sin cambiar lo que responde.
- HECHO: tablas `Proveedor` y `ProveedorCapacidad` (solo administrador). CJ y AliExpress activos con búsqueda, importar,
  ficha, envío, existencias y vigilancia «verificada»; pedido, pago y seguimiento «por verificar» (los hace Retador y aún no
  ha habido ninguna venta). Los otros 15 proveedores del registro, inactivos y todo «por verificar».
- HECHO: buscador «Los dos»: pregunta a AliExpress y después a CJ, en serie, con el cupo y la caché de siempre.
- NO HECHO, a propósito: agrupar «el mismo producto» de dos proveedores. Las APIs no dan un código común (ni código de
  barras), y juntarlos por parecido del título mezclaría productos distintos. Cada tarjeta dice de qué proveedor es y la
  comparación de precio y envío se hace en su ficha. Se podrá agrupar cuando un proveedor dé un código común.
- PREPARADO: `docs/lista-primera-venta.md` con los 10 pasos de una venta y qué hacer cuando llegue la primera.

**Fase C — Trámites de acceso (sin coste; los envía Daniel, Claude los prepara)**
- Solicitudes y correos para Alibaba ICBU-DropShipping, Yiwugo (overseas@yiwugo.com), EPROLO, Banggood, TVCMALL, HyperSKU y
  SUNSKY, con las mismas preguntas para todos: catálogo por API, existencias, envío por país, pedido y pago automático por
  API, seguimiento, límites, derechos de imágenes, destino final Cuba, coste.
- Registro en API.SH (plan gratuito) solo para leer sus condiciones de uso comercial.

**Fase D — Primer proveedor nuevo**
- El primero que dé acceso real y gratuito, de uno en uno: credenciales como secretos, conector propio, pruebas en serie y
  mínimas, y la misma cadena que CJ/AliExpress (catálogo → publicar → vigilar → pedido).

**Fase E — 1688 por la vía barata**
- Catálogo de 1688 con API.SH (si las condiciones lo permiten) y compra por el abastecimiento de CJ.

**Fase F — Mayorista y logística**
- Precios por cantidad y cantidades mínimas, compras colectivas, agentes (BUYCN, JTLGO cuando haya ingresos), consolidación
  y seguimiento unificado, devoluciones y liquidación.
