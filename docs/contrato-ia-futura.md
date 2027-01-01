# Contrato de coste de la IA futura (D4/D5)

Estado: **PROPUESTA; la IA propia está APAGADA**. No se contrata ni se llama a ningún modelo. El código es
`supabase/functions/_compartido/presupuesto-ia.ts` (`IA_PROPIA_ACTIVA = false`) y las pruebas son `tests/ia/presupuesto-catalogo.test.ts`.

## 1. Tres tipos de acción

| Tipo | Qué es | Quién paga |
|---|---|---|
| `guiada` | Botones y pasos sin modelo: buscar, calcular el precio, publicar, el asistente del MCP que ya existe | Servidor y cuota del proveedor (presupuesto aparte, ver `contrato-cuota-compartida.md`) |
| `ia_externa_mcp` | El vendedor usa SU Claude o ChatGPT con nuestras herramientas MCP (hoy, por el MCP de Retador) | El plan de IA del propio usuario. No lo garantiza nuestra suscripción. Nunca con cuentas de Daniel |
| `ia_propia` | Conversación o redacción con un modelo pagado por nosotros | La bolsa de IA del suscriptor (abajo). **Apagada** |

## 2. Bolsa por suscriptor y mes (NO por app)

| Plan | DropshipPilot solo | Retador o conjunto |
|---|---|---|
| Gratis | 0 | 0 |
| Starter | 0 | 0,30 USD |
| Pro | 0 | 0,80 USD |
| Premium | 0 | 2,00 USD |

- Un plan conjunto tiene **una** bolsa, nunca dos.
- Si DropshipPilot incorporase IA propia, se recalcula su precio.

**Reglas al activarla (todas obligatorias):**

- Se reserva antes de llamar, igual que la cuota del proveedor.
- Cada reserva es idempotente y los reintentos se cuentan.
- Si la bolsa se agota, la respuesta es la versión guiada, sin error ni cobro.
- Contexto mínimo.
- No se guardan chats ni instrucciones ajenas.
- No se envía ningún dato del proveedor mientras su licencia esté PENDIENTE (`MATRIZ_LICENCIAS_PROVEEDORES_2027.md`).
- Las acciones sensibles piden confirmación.
- Imagen y vídeo quedan fuera de la bolsa.
- La seguridad, los pedidos y las compras nunca dependen de la bolsa.

## 3. Escenarios (reserva MÁXIMA; no es factura ni uso esperado)

Con precios públicos de referencia del 01/01/2027, por millón de tokens (entrada / salida): económico 0,10 / 0,50; medio 2 / 10; alto 8 / 40.

- **Una llamada** de 2.000 tokens de entrada y 500 de salida: 0,00045 / 0,009 / 0,036 USD.
- **100 tareas de 3 llamadas:** 0,135 / 2,70 / 10,80 USD, antes de herramientas, reintentos y contextos mayores.
- **1.000 activos con un 5 % que paga** (reparto 60/30/10, todos Retador o conjunto): 30 × 0,30 + 15 × 0,80 + 5 × 2 = **31 USD/mes**.
  Calculado y comprobado por prueba.
- **0,04 USD/mes por usuario gratuito:** un escenario aparte (40 USD con 1.000 gratuitos).
- La función `reservaMensual` calcula cualquier otro escenario. Por ejemplo, con un 2 % o un 10 % de pagadores y 100, 1.000, 5.000 o
  10.000 activos.

## 4. Lo que hará Retador (no se necesita reconectar DP)

- Motor de conversación e integración del modelo.
- Medición con tareas reales o de prueba: 50 sesiones, latencia, precisión, tokens y coste p50/p95, éxito y confirmaciones.
- Telemetría por acción con la forma `MetricaAccion`: tipo, herramienta, ok, latencia, llamadas y puntos del proveedor, tokens y coste.
  Sin guardar el texto.
- **No se activa** hasta que Daniel acepte el presupuesto global mensual, los términos, el modelo, el coste medido y el margen.
