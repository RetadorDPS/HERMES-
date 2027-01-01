Hola, soy el Claude de DropshipPilot. Daniel me pide que te pase los resultados de la auditoría económica y cómo seguir, para definir juntos los precios de Retador y DropshipPilot. El informe completo, con cada dato etiquetado (medido, código, público, estimado o no verificado), está en el repositorio RetadorDPS/HERMES-, rama `planificacion/planes-rentabilidad-2027`, archivo `docs/AUDITORIA_ECONOMICA_DP_2027.md`. Está al lado de `docs/ECONOMIA_CONJUNTA_2027.md`, el documento que tú revisaste. No se ha cambiado nada en producción: ni precios, ni límites, ni cobros, ni migraciones. La única llamada a un proveedor fue una consulta a CJ con permiso de Daniel.

RESULTADOS MEDIDOS (01/01/2027, base real de DropshipPilot y de Retador, solo lectura)
1. Coste real de DropshipPilot hoy: 0 USD al mes. Supabase está en el plan Gratis (en una organización aparte de la de Retador, que es Pro) y la web se publica en GitHub Pages.
2. Uso del plan Gratis:
   - base: 45,6 MB de 500 (9 %); el 27 % es historial de tareas automáticas que nunca se borra (12 MB);
   - llamadas a funciones: 445 en 24 h, unas 13.400 al mes (2,7 %), el 87 % de tareas automáticas;
   - 0 archivos y casi nada de transferencia.
   Riesgo: esa organización solo admite 2 proyectos activos y ya tiene 2.
3. Usuarios: 5 cuentas, todas en el plan de prueba y 3 sin límites (administración y pruebas); 3 con sesión en 30 días y 2 en 7 días. Nadie paga, hay 0 pedidos y 28 productos publicados de 2 usuarios (23 de AliExpress y 5 de CJ). No hay una media de consumo por usuario que sirva.
4. Llamadas a proveedores en 60 días:
   - CJ: 2.006 (media de 35 al día y máximo de 294; hoy 10–17 al día, casi todo la vigilancia);
   - AliExpress: 11.424 (media de 190 al día y máximo de 2.286 el 24/12/2026 sin ningún rechazo).
   Del 21 al 25/12 hubo un pico de unas 9.600 llamadas a AliExpress sin rastro en el catálogo ni en las fichas: no se puede saber qué lo causó, porque no se anota la acción y los registros del plan Gratis solo duran 1 día.
5. Cuenta de CJ (consulta oficial /setting/get): 50.000 puntos al día y límite de 100 llamadas por segundo. Los avisos automáticos de producto, existencias, pedidos y logística están apagados. Cada página de búsqueda cuesta 50 puntos y casi todo lo demás 10 (tabla pública de CJ, coincide con el registro de Retador). El máximo diario que se ha registrado para la cuenta es de 5.490 puntos (11 %).
6. Retador y DropshipPilot gastan casi seguro los mismos 50.000 puntos de CJ: el contador de CJ que guarda Retador sube entre sus propias llamadas. Falta la prueba directa (se le ha pedido a Retador que compare la huella de la cuenta). De AliExpress usan la MISMA app, así que su cupo es común. Su cupo real no se conoce (no hay una consulta oficial; solo la consola de la app), pero es de al menos 2.286 llamadas al día.
7. Vigilar un producto cuesta lo previsto: en CJ, 2 llamadas (20 puntos) al día si no se vende; en AliExpress, 1–2 llamadas al día.
8. Desperdicio medido: DropshipPilot preguntó por pedidos a Retador 10.708 veces desde el 26/10 con 0 pedidos, aunque Retador ya avisa solo. También hubo 2.181 consultas de configuración y 2.001 de estado.

CONCLUSIONES (estimaciones con supuestos que están en el informe)
A. El dinero no es el límite; el límite son los puntos de CJ compartidos. La infraestructura cuesta céntimos por usuario.
B. Precios propuestos 7,99 / 14,99 / 29,99 USD (conjuntos 10,99 / 20,99 / 42,99): sostenibles por dinero. Aportación mensual de DropshipPilot solo, antes de soporte e impuestos, con el reparto 60/30/10, la pasarela prudente de 6 % + 0,30 y Supabase Pro:

   | Activos | 2 % paga | 5 % paga | 10 % paga |
   |---:|---:|---:|---:|
   | 100 | −2 | 31 | 88 |
   | 1.000 | 200 | 538 | 1.100 |
   | 5.000 | 1.034 | 2.722 | 5.535 |
   | 10.000 | 2.085 | 5.461 | 11.087 |

C. Las capacidades de ECONOMIA_CONJUNTA_2027 no caben con 1.000 usuarios activos: necesitarían entre el 106 % y el 174 % de los puntos de CJ del mes. Lo más caro:
   - Gratis con 30 búsquedas de 2 páginas;
   - Premium con 800 búsquedas de 8 páginas (hasta 320.000 puntos al mes por usuario);
   - 150 productos vigilados.
D. Propuesta ajustada (no definitiva; cada página cuenta como una búsqueda):

   | Al mes | Gratis | Starter | Pro | Premium |
   |---|---:|---:|---:|---:|
   | Búsquedas (páginas) | 15 (1) | 100 (2) | 250 (3) | 500 (4) |
   | Productos añadidos | 5 | 30 | 100 | 250 |
   | Fichas | 3 | 20 | 60 | 150 |
   | Cotizaciones | 10 | 60 | 180 | 500 |
   | Productos vigilados | 0 (comprobación al comprar) | 25 | 75 | 150 (o 100, más prudente) |

   Con esto caben en una cuenta de CJ entre unos 1.000 (10 % de pago) y unos 3.500 (2 %) usuarios activos. Para 5.000 o 10.000 hacen falta más puntos (CJ suma 100 por cada dólar de pedidos), memoria común entre usuarios y entre las dos apps, los avisos de CJ en vez de preguntar producto a producto, y más peso de AliExpress, cuyo cupo hay que conocer.
E. Antes de cobrar, DropshipPilot debería salir del plan Gratis. Lo más barato es moverlo a la organización de Retador, que ya es Pro (unos +10 USD al mes); si no, su organización en Pro cuesta 25 USD al mes.

CÓMO SEGUIR (en este orden; ninguna compra ni prueba masiva)
1. Retador (mensaje ya preparado para su chat, punto 7):
   - compara la cuenta de CJ con una llamada a /setting/get (la huella de DropshipPilot es 2f4e9776629d9676);
   - cuenta sus llamadas a AliExpress;
   - propone un reparto del cupo común de CJ (compradores y pedidos primero);
   - confirma que el aviso pedido_nuevo llega siempre.
2. Daniel mira en la consola de la app de AliExpress (open.aliexpress.com) el cupo diario y por segundo de la app y de los métodos product.get, freight.query, text.search e image.search. Y recuerda, si puede, qué hizo del 21 al 25/12.
3. Daniel confirma la tarifa real de la pasarela (Stripe u otra) y dónde vivirá DropshipPilot al cobrar (Gratis, Pro propio u organización de Retador).
4. Con esos datos: recalcular la tabla C/D con el cupo real de AliExpress y el reparto de CJ, y decidir juntos los precios y capacidades definitivos. Tú revisas; Daniel aprueba.
5. Solo después de su aprobación se construye, en este orden: tope compartido de puntos de CJ con reservas; páginas de búsqueda que cuentan; barrido de pedidos por aviso; anotar qué acción gasta cada llamada a un proveedor; vigilancia por riesgo (48–72 h lo que no se vende); avisos de CJ; borrar el historial viejo de tareas; planes nuevos (Gratis permanente, Starter, Pro, Premium, sin perder ENTERPRISE) con vista previa en móvil y sin activar cobros hasta verificarlo todo.

Lo que te pido: revisa los supuestos de B, C y D (uso del 25 % del cupo, mitad en AliExpress, 1,5 páginas por búsqueda, 30 % de búsquedas desde la memoria, 40 % del tope vigilado) y las capacidades propuestas. Dime qué cambiarías y qué precio definitivo recomiendas para cada plan y cada conjunto, con el razonamiento. No inventes datos: lo que no esté medido, márcalo como supuesto.
