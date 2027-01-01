# Matriz de licencias y permisos por proveedor (D5)

Fecha: 01/01/2027. Estado: **todo PENDIENTE de verificar**.

- Nada de esto es un dictamen legal.
- No se ha visto el contrato aceptado en las consolas reales de CJ ni de AliExpress.
- No se pudieron abrir sus páginas de documentación desde aquí: la red de la sesión está cerrada y Daniel no autorizó abrirla.
- Las fuentes públicas son las que cita la adenda `ARQUITECTURA_CATALOGO_IA_Y_LICENCIAS_2027.md`.

**Regla:** mientras un uso esté PENDIENTE, lo NUEVO queda bloqueado en el código. Eso es precargar, reutilizar entre vendedores,
compartir entre apps y enviar a una IA (`_compartido/catalogo-autorizado.ts`, `MATRIZ_HOY`). Lo que la app ya hace hoy (el vendedor
busca, ve y publica lo que él pide) sigue igual: no se corta nada de forma unilateral.

## 1. Proveedores integrados hoy

| Proveedor | Integración real en DP | Cuenta |
|---|---|---|
| CJ Dropshipping | Sí: `cj-catalogo` y `cj-pedido` (esta última sin uso: Retador paga al proveedor) | 1 cuenta; 50.000 puntos al día, `qpsLimit` 100 (consulta oficial del 01/01/2027); huella de openId `2f4e9776629d9676` |
| AliExpress | Sí: `ali-catalogo` y `ali-callback` (autorización de la cuenta) | 1 app; cuota no publicada; máximo medido sin rechazos 2.286 llamadas en un día |
| Shopee | **No hay ninguna integración en el código de DP** (ni funciones ni tablas) | — |

**Shopee:** Daniel lo mencionó. En DP no existe nada de Shopee. Hay que preguntar a Daniel si se refería a CJ o a un tercer proveedor
que todavía no está integrado.

## 2. Matriz (PERMITIDO / NO PERMITIDO / PENDIENTE)

| Uso | CJ | AliExpress | Qué falta para decidir |
|---|---|---|---|
| Tipo de app y país de la cuenta | PENDIENTE | PENDIENTE | Captura de la consola (tipo de app, país y categoría de uso propio o para terceros) |
| Contrato aplicable y fecha | PENDIENTE (público: acuerdo CJ del 12/06/2025, III.3) | PENDIENTE (público: API Use Agreement y acuerdo de desarrollador del 27/10/2024) | Confirmar cuál aceptó la cuenta real |
| Dropshipping para el propio vendedor | PENDIENTE (es el uso para el que existe la API) | PENDIENTE | Consola |
| SaaS multiusuario: que varios vendedores usen nuestra app con NUESTRA cuenta | PENDIENTE | PENDIENTE (el acuerdo distingue apps de uso propio y para terceros) | Pregunta 1 de soporte |
| Enseñar datos e imágenes al vendedor que los pidió | PENDIENTE | PENDIENTE | Es lo que hace la app hoy; confirmar |
| Enseñar datos e imágenes al comprador final | PENDIENTE (los materiales de CJ se limitan a vender sus productos) | PENDIENTE | Pregunta 2 |
| Guardar en caché y por cuánto | PENDIENTE | PENDIENTE (restricciones de almacenamiento y de acceso de terceros, 7.3) | Pregunta 3 |
| Reutilizar una ficha entre vendedores | PENDIENTE → **bloqueado** | PENDIENTE → **bloqueado** | Pregunta 3 |
| Compartir datos entre DP y Retador (dos dominios) | PENDIENTE → **bloqueado** | PENDIENTE → **bloqueado** | Pregunta 4 |
| Precarga de fichas sin que nadie las pida | PENDIENTE → **bloqueado** | PENDIENTE → **bloqueado** | Pregunta 3 |
| Enviar datos del proveedor a una IA | PENDIENTE → **bloqueado** | PENDIENTE → **bloqueado** | Pregunta 5 |
| Datos de usuarios: autorización por vendedor, borrado y revocación | PENDIENTE | PENDIENTE (artículo 8) | Pregunta 6 |
| Cobrar por nuestro software a vendedores que usan la API | PENDIENTE | PENDIENTE (servicios técnicos «temporalmente gratis»; puede cobrar) | Pregunta 1 |
| Avisos automáticos del proveedor (webhooks) | Apagados (consulta oficial: todos CANCEL) | — | Solo se activan con permiso y tras verificar la firma |

## 3. Preguntas para soporte (preparadas, SIN enviar)

**A CJ:**

1. Nuestra aplicación es un programa por suscripción para vendedores de dropshipping. Usamos UNA cuenta de API de CJ para buscar y
   enseñar productos a varios vendedores. ¿Lo permite el acuerdo, o cada vendedor debe usar su propia cuenta o autorización?
2. ¿Podemos enseñar las fotos y descripciones de CJ al comprador final en la tienda del vendedor (Retador)?
3. ¿Cuánto tiempo podemos guardar datos de producto (descripción, especificaciones, enlaces de fotos) y reutilizar la misma ficha
   para varios vendedores? Precio, existencias y envío los comprobamos siempre antes de vender.
4. Nuestras dos apps (Retador y DropshipPilot) son del mismo dueño y comparten la cuenta. ¿Pueden compartir los datos de CJ?
5. ¿Podemos pasar descripciones de productos de CJ a un modelo de IA para redactar textos de venta?
6. ¿Los 50.000 puntos diarios son por cuenta o por app? ¿Hay un límite por método?

**A AliExpress:** las mismas preguntas 1 a 5. Además:

- ¿Qué cuota diaria y por método tiene nuestra app?
- ¿En qué categoría (uso propio o para terceros) está registrada?

## 4. Lo que se pide a Daniel (sin contraseñas, claves ni tokens)

- Capturas de la consola de CJ (Authorization → API) y de la consola de AliExpress (app, categoría, cuota y contrato aceptado).
- Si Shopee es otro proveedor o se refería a CJ.
- Permiso para enviar las preguntas del apartado 3.
