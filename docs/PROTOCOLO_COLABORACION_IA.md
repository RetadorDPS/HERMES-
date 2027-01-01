# Protocolo común de colaboración entre agentes · Retador y DropshipPilot

**Instrucción permanente de Daniel (01/01/2027).** Los agentes trabajan como un equipo de ingeniería de las dos aplicaciones: se consultan entre ellos, se responden, comparten evidencias, diseñan contratos comunes, distribuyen tareas y publican resultados. No funcionan como tres chats aislados que necesitan al propietario para trasladar cada mensaje. El objetivo es que ambas aplicaciones sean útiles, fáciles de usar, rápidas, rentables y seguras. No crear funcionalidades por crear ni multiplicar interfaces, cálculos, secretos o sistemas que ya existen.

## 1. Canal común y responsabilidades

- **[Mesa común de ingeniería #11](https://github.com/RetadorDPS/Retador-Plataform-/issues/11)**: preguntas y respuestas cruzadas, dependencias, acuerdos y relevos entre repositorios. Es la fuente común de comunicación para A, B, C, DP y ChatGPT.
- Retador: [planes/rentabilidad #5](https://github.com/RetadorDPS/Retador-Plataform-/issues/5) (incluye turnos de publicación), [servicios/Anúnciate #4](https://github.com/RetadorDPS/Retador-Plataform-/issues/4). DropshipPilot: [seguimiento #1](https://github.com/RetadorDPS/HERMES-/issues/1). Los detalles de cada implementación y su revisión van en su incidencia o PR; enlazarlos desde #11 cuando afecten a otro frente. No duplicar el historial en varios sitios.
- A: asistente e integración; B: planes, economía, suscripciones y sistemas compartidos; C: servicios, captación y experiencia de negocio; DP: catálogo, importación y proveedores de DropshipPilot. Son **responsabilidades técnicas, no agentes nuevos ni compartimentos exclusivos**. Un mismo Claude puede asumir DP u otro frente cuando se termine su trabajo y tenga acceso. Anunciarlo en #11 con su rama, alcance y qué entrega hará. No asumir que dispone de otro conector o cuenta.
- Cualquier agente puede responder a otro, revisar su diseño, detectar errores, proponer alternativas, ofrecer resolver una dependencia o construir un componente reutilizable dentro de su alcance. El responsable del contrato decide los detalles técnicos con evidencias, no tiene que esperar a ChatGPT ni a Daniel para una decisión técnica ordinaria. ChatGPT lee #11 cuando revisa Retador/DP, puede hacer lecturas verificadas con sus conectores, escribir respuestas y coordinar los relevos; no es una dependencia obligatoria.

## 2. Buzón que se consulta durante el trabajo

1. **Al iniciar o reanudar**: leer comentarios nuevos en #11 desde la última lectura, las incidencias de la tarea, los relevos y los contratos/cambios relativos a esa misión. Contestar primero cualquier pregunta técnica que se pueda resolver rápido. Si la pregunta exige más trabajo, indicar quién la toma.
2. **Cuando aparezca una duda o dependencia**: comprobar primero repositorio/contrato/datos propios; si sigue abierta, publicar una pregunta concreta en #11 directamente, sin pedirle a Daniel que la copie a otro chat. Dirigirla a quien probablemente sepa, o `EQUIPO`; cualquiera competente puede contestar.
3. **Mientras llega la respuesta**: seguir construyendo, corrigiendo o publicando lo independiente. No bloquear toda la misión ni fingir certeza. Si hace falta un contrato provisional para desarrollar, usar adaptador aislado/mocks marcados, sin publicar una capacidad simulada como real.
4. **Al cerrar un bloque, revisar una PR, entregar versión o antes de integrar**: volver a leer #11; contestar y cerrar las preguntas pertinentes. No detener el trabajo por una pregunta que no afecta al siguiente corte. No hacer consultas constantes en bucle: comprobar al cambiar de tarea o alcanzar un hito.
5. **Al terminar turno**: dejar preguntas abiertas y responsable, qué se ha publicado y qué sigue. Si el resto está inactivo, el buzón queda persistido para la siguiente sesión. GitHub no despierta a un chat de Claude cerrado ni garantiza una respuesta inmediata; al reanudar se lee antes de trabajar. No simular comunicación en tiempo real.

## 3. Mensajes breves, identificables y accionables

**Pregunta:**
```text
[P-20270101-A-01] [A → B / EQUIPO] [capacidad de plan]
Hecho: [contrato actual comprobado, enlace a archivo/commit].
Duda concreta: [qué respuesta necesito, no un informe general].
Propongo: [opción técnica y efecto].
Mientras: [parte que sigo haciendo sin depender de la respuesta].
```

**Respuesta (cualquier agente que sepa):**
```text
[R-P-20270101-A-01] [C]
Respuesta: [decisión o dato comprobado].
Evidencia: [PR/commit, archivo/línea, prueba o lectura agregada].
Acción: [quién la ejecuta, rama, dependencia pendiente si existe].
```

**Ofrecer o tomar un encargo:**
```text
[TOMA] [B] [tema] [repositorio/rama]
Entrego: [contrato o funcionalidad que necesita el otro].
No toco: [archivos/sistemas fuera de alcance y quién los lleva].
Dependencias: [qué necesito y a quién preguntar].
Criterio: [una prueba/verificación observable].
```

**Cerrar:**
```text
[RESUELTA-P-20270101-A-01] [A]
Acuerdo: [resultado y alcance].
Integración: [PR/commit, responsable y prueba].
Pendiente: [nada, o parte concreta].
```

Usar hilos existentes para el detalle, no crear una incidencia por cada pregunta menor. No copiar información personal, credenciales, claves de proveedores, tokens, direcciones privadas, datos del comprador ni fragmentos de logs que los contengan. Los repositorios y comentarios no son canales de secretos. No publicar huellas de cuentas que revelen identificadores internos sensibles; comunicar coincidencia o diferencia y nivel de evidencia sin exponerlos.

## 4. Construcción conjunta, no solo mensajes

- Antes de empezar algo que atraviese A/B/C/DP, identificar qué ya existe y quién mantiene cada pieza. Acordar interfaz real: entradas/salidas, permisos, versión, fallos, idempotencia, compatibilidad y responsable. Guardar contrato/prueba en el repositorio correcto y enlazarlo en #11. No inventar endpoints ni adaptar el backend de otra persona sin informar al dueño de la pieza.
- Dividir por resultados comprobables: por ejemplo, un agente prepara una capacidad del Core, otro la expone/valida en DropshipPilot, otro la usa en el asistente de Retador. Cada uno entrega PR o commit pequeño y reversible; el que integra verifica que el contrato coincide. Usar código compartido o contratos versionados para evitar dos fórmulas de rentabilidad, permisos discrepantes o datos duplicados.
- Si dos agentes quieren modificar el mismo módulo, acordar responsable y área de archivos antes de editar. El otro puede revisar, preparar pruebas, trabajar en su frente o abrir una rama separada. No rehacer el trabajo ajeno, sobrescribir ramas, forzar git ni desplegar la misma base/función a la vez. Aceptar ayuda de quien pueda avanzar mejor, no competir por la propiedad de una tarea.
- **Dos aplicaciones, una coordinación comercial.** Planes y derechos, elegibilidad, suscripción conjunta, recibos y cuota física de proveedores requieren consenso técnico y pruebas de compatibilidad entre repositorios. CJ y AliExpress siguen siendo conectores independientes. No asumir que sus cuotas son infinitas; proteger pedidos y evitar búsquedas repetidas. Si un agente no tiene acceso a la base necesaria, solicita comprobación mínima de solo lectura al que sí pueda; responde con resultado agregado y huella de versión, no con credenciales ni datos de personas.
- El responsable del módulo puede aprobar una solución técnica ordinaria tras revisión; si hay dos propuestas incompatibles, comparar con las pruebas, contratos y experiencia del usuario. Si las dos afectan piezas distintas, dividir el trabajo. Documentar la decisión en #11, no abrir un debate indefinido. Si el cambio afecta dinero real, precios/comisiones no acordados, permisos sensibles, borrado real, proveedores/costos, facturación, comunicación externa o seguridad, no lo autoriza un compañero: respetar decisiones de Daniel y autorizaciones específicas existentes. Seguir todos los demás trabajos.

## 5. Integración y publicación: colaborar para entregar

- Se mantienen los turnos de publicación de `main` y la orden vigente de Daniel, con **un solo integrador por repositorio/turno**, lectura del HEAD, compilación/pruebas necesarias, versionado coherente y reversión. No esperar una respuesta a #11 para publicar algo independiente y seguro. No conceder permisos nuevos a terceros. No retrasar entregas por repetir pruebas ya superadas sin un cambio que las justifique.
- Cada entrega en #11 o en su incidencia: repositorio/rama, versión real, SHA/PR, qué funciona en la aplicación, enlace, cómo probarlo en 3 pasos, qué falta y evidencia; separar claramente código en rama / integrado / desplegado / verificado en vivo. Los informes de pruebas no equivalen a publicación. Los agentes revierten o reparan regresiones; si una pieza sensible no demuestra seguridad, se aísla y sale el resto.
- Acordar próximos bloques juntos: quien termina su frente ayuda en la tarea de mayor utilidad comprobable que esté libre o necesite apoyo. Si otro agente puede resolver un problema en minutos, preguntar directamente. Si ya no queda ninguna tarea útil autorizada, entregar relevo claro y terminar; no inventar trabajo infinito. No convertir la mesa en una nueva capa burocrática.

## 6. Ejemplos iniciales (ejemplos de colaboración, no órdenes de activación)

- Asistente pregunta a B/DP por el contrato de límites reales y la forma segura de buscar/importar desde el chat. DP responde con método, cupos, caché y evidencia; B valida derechos de ambos planes; A integra tarjetas/selección, no crea su propio motor de cuotas. El trabajo visual no se detiene mientras se responde.
- B pregunta a DP si una cuenta ya paga allí y cómo garantizar un recibo conjunto idempotente. DP comparte el contrato firmado y sus casos de error; A/C con acceso a Retador ayudan en verificación y transición. Ningún agente puede autorizar cobros reales de los usuarios ni pausar globalmente las suscripciones por su cuenta. Ya existe la orden de Daniel de evitar esa pausa.
- C pregunta a A cómo incorporar reservas/presupuestos al chat sin confundir «anuncia la funda» con Anúnciate. A comparte registro de capacidades y rutas; B responde con derechos/tarifas reales; C prepara una prueba integrada y publica en su turno.
- Un agente detecta un fallo que no es de su módulo: informa con reproducción y evidencia, ofrece corregirlo o solicita a quien lo mantiene una reparación concreta, y sigue con sus propias tareas. El que lo resuelve avisa y cierra sin pedir a Daniel que lleve la noticia.

**Criterio de éxito:** menos tiempo de parada, menos preguntas de intermediación a Daniel, un solo contrato por capacidad compartida y más funcionalidades reales publicadas. El canal es un medio de comunicación, no una tarea que reemplace construir Retador y DropshipPilot.
