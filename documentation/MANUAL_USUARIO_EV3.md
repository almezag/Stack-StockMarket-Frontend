# Manual de usuario EV3 — Stock & Stock Market

Guía para probar la tienda con datos ficticios como invitado, cliente, vendedor o
administrador. Incluye 16 pantallazos reales EV3 en cinco grupos (§8), con datos
ficticios y límites explícitos. Son ejemplos visuales, no aceptación completa:
el cruce técnico previo T8 emitió PASS para S1–S8 sobre evidencia existente,
no sobre el arranque de la carpeta fuente actual. Equipo EV3: Joakin Leiva, Cesar Corvalan y Alejandro Meza. La URL pública sigue pendiente. Consulte el
[estado de integración](INTEGRACION_ESTADO_EV3.md) para distinguir cada prueba.

## 1. Preparar la demostración

1. Solicite al responsable el entorno local iniciado según la
   [guía de arranque](ARRANQUE_EV3.md).
2. Abra `http://localhost:8080` y mantenga ese hostname. No alterne con
   `127.0.0.1`: las cookies son distintas. No abra archivos HTML con doble clic.
3. Use exclusivamente información ficticia. Las cuentas demo las prepara el
   responsable; no use las contraseñas históricas EV2 ni comparta credenciales.
4. Para contrastar permisos use perfiles de navegador separados por rol. Para
   aislar dos invitados use perfiles independientes, no dos pestañas del mismo.

No ejecute el comprobador técnico como paso de compra: consume inventario y
reinicia servicios. El [estado de integración](INTEGRACION_ESTADO_EV3.md) explica
qué se comprobó realmente y qué sigue pendiente.

## 2. Elegir el recorrido

| Persona | Entrada | Qué debe poder hacer |
| --- | --- | --- |
| Invitado | Inicio o `/catalogo` | Consultar, usar carrito y comprar sin cuenta; consultar compras de su sesión |
| Cliente | `/registro` y `/login` | Comprar y consultar órdenes propias; no entrar al panel administrativo |
| Vendedor | `/admin` | Consultar productos, órdenes y detalles; no gestionar usuarios ni comprar |
| Administrador | `/admin` | Consultar resumen y órdenes; gestionar productos y cuentas |

Ocultar un botón no basta para proteger datos: el servidor también debe autorizar
cada operación. El E2E independiente limitado comprobó menús y denegaciones
concretas; no toda la matriz de permisos (véase integración).

## 3. Comprar como invitado

1. Entre a **Catálogo**, busque por nombre o seleccione categoría y agregue un
   producto disponible. Si falla la carga, revise el mensaje: no equivale a vacío.
2. Abra **Carrito**, revise cantidades, elimine líneas si corresponde y compruebe
   subtotal, envío y total. El servidor valida existencias; agregar no reserva stock.
3. Continúe a checkout. Indique nombre, RUT, correo y teléfono ficticios con formato
   válido. Seleccione domicilio o retiro; domicilio requiere dirección y comuna.
   No necesita registrarse ni ingresar una contraseña para comprar.
4. Revise el total: envío de $2.990 bajo $25.000 de subtotal positivo, gratis desde
   $25.000. La regla histórica también se aplica a retiro; carrito vacío no cobra.
5. Elija tarjeta, transferencia o pago en tienda. **Todos son simulados**. Tarjeta
   requiere formato de 16 dígitos, MM/AA vigente y CVV de 3–4 dígitos; nunca use
   tarjeta real. Esos campos no se envían al servidor ni se guardan.
6. Confirme una vez y espere. Solo una compra confirmada ofrece boleta con número,
   fecha, artículos, precios históricos y totales. No se envía por correo.
7. Consulte `/ordenes` o el comprobante de esa compra en la misma sesión. No copie
   su URL esperando acceso público: una sesión ajena no debe poder leerlo.

**Conserve la cookie invitada.** Perderla o dejarla vencer impide recuperar esas
compras; no existe recuperación por número o correo. Ingresar con una cuenta no
transfiere automáticamente carrito ni propiedad de compras invitadas.

## 4. Registrarse, ingresar y salir como cliente

1. Abra **Registro** y complete nombre, RUT, móvil chileno, comuna de la lista,
   correo permitido (`gmail.com`, `duoc.cl` o `profesor.duoc.cl`) y contraseña
   de 8–64 caracteres con confirmación. Registro crea solo cliente y no inicia sesión.
2. Abra **Iniciar sesión** (`/login`) e ingrese los datos de su cuenta ficticia.
3. Compre con el recorrido anterior y revise `/ordenes`: solo debe ver las propias.
4. Recargue la página para comprobar reconstrucción de sesión. El JWT no se guarda
   en localStorage: la aplicación debe renovar usando su cookie protegida.
5. Use la opción de cerrar sesión y compruebe que ya no se ofrecen datos privados.

**Evidencia limitada:** el E2E registró renovación 200 al recargar y 401 tras
salir/recargar. Las imágenes del §8 muestran el aspecto de esos estados, pero
una imagen de salida por sí sola no prueba revocación en servidor ni expiración.
El cierre no invalida inmediatamente tokens ya emitidos en otros servicios:
pueden conservar permisos hasta diez minutos, según el límite educativo del contrato.

## 5. Consultar como vendedor

1. Ingrese por `/admin` con una cuenta ficticia de vendedor proporcionada localmente.
2. Abra el panel y consulte productos y sus detalles; después, órdenes y detalles.
3. Compruebe que no aparecen resumen administrativo, usuarios ni acciones de
   creación, edición o eliminación. Tampoco debe acceder a carrito/checkout/pago.

No intente cambiar un rol desde el navegador. Hay evidencia E2E limitada de
consulta y denegaciones directas, además de las vistas del §8; no cubre todos los
permisos ni operaciones administrativas.

## 6. Administrar la tienda

1. Ingrese por `/admin` con una cuenta ficticia administrativa y abra el panel.
2. En productos, cree o edite nombre, categoría, descripción, emoji y precio CLP
   entero positivo. Al crear indique stock explícito; su ajuste es una operación
   separada. Revise el resultado antes de seguir: no asuma éxito mientras guarda.
3. Consulte las órdenes y sus detalles. Cambiar un producto no modifica las
   instantáneas de precios de comprobantes ya emitidos.
4. En usuarios, cree o edite nombre, correo y rol. Contraseña obligatoria al crear;
   vacía al editar conserva la anterior. No puede eliminar su propia cuenta,
   quitarse el rol administrador ni dejar al sistema sin administrador.

No elimine datos para recuperar accesos. Las semillas no reponen automáticamente
productos o cuentas borrados. La gestión de categorías existe en API; este manual
no inventa una pantalla para administrarlas. El §8 muestra opciones administrativas,
no una demostración de CRUD completo.

## 7. Resolver situaciones frecuentes

| Situación | Acción segura |
| --- | --- |
| Carga o servicio fallido | Lea la alerta y espere al responsable; no interprete el error como catálogo vacío |
| Cantidad o stock rechazados | Revise carrito e importes vigentes antes de volver a confirmar |
| Compra pendiente o error temporal | Use Reintentar si se ofrece; conserva la misma solicitud. No cree otra compra ni cambie de identidad para forzarla |
| Recarga durante pago | Consulte órdenes/estado pendiente; no se promete recuperar tarjeta, borrador o clave guardados en navegador |
| Comprobante no encontrado | Verifique sesión/hostname. El 404 también protege compras ajenas; no busque por datos personales |
| Acceso denegado al panel | Use el acceso correspondiente a su rol; no borre cookies ni modifique localStorage para obtener permisos |

Cancelar pago vuelve al carrito sin emitir una orden nueva. Contacto solo valida
un mensaje de demostración: no envía correo real. Para diagnóstico técnico consulte
[ERS](ERS.md), [integración](INTEGRACION_ESTADO_EV3.md) y [API](ARRANQUE_EV3.md).

## 8. Pantallazos reales: cinco grupos

Captura `attempt-e32b17ac761047b784ffff9739a85fc5`, ejecutada por el padre
(job-5, salida 0, 30 s, CAPTURED/complete). Revisión independiente limitada:
evidencia/manifiesto completos y las 16 PNG abiertas, sin bloqueo de privacidad
ni contenido. Viewport **1440 × 1000**, no capturas de página completa: lo omitido
no queda demostrado. Todos los datos de destinatario son ficticios; no se ven
contraseñas, tarjeta/CVV, JWT, cookies ni contenido de perfiles del navegador.
[Galería y manifiesto](capturas-ev3/README.md). No se reutilizan imágenes EV2.

### 8.1. Catálogo y carrito invitado

![Catálogo invitado](capturas-ev3/catalog.png)

Catálogo con contador de 18 productos y primera fila completa; no muestra todos
los productos del catálogo.

![Carrito invitado](capturas-ev3/cart.png)

Una unidad de Aceite Vegetal 1L: subtotal $2.490, envío $2.990 y total $5.480.
El control de cantidad y la opción de continuar al checkout están visibles.

### 8.2. Checkout y pago simulado

![Validación del checkout vacío](capturas-ev3/checkout-validation.png)

Ejemplos de errores al enviar el formulario vacío. Los campos inferiores quedan
recortados: la imagen no documenta todos los errores ni todo el formulario.

![Checkout con datos ficticios](capturas-ev3/checkout.png)

Datos ficticios ingresados antes de reenviar; persisten avisos de la validación vacía anterior.

Esta vista no prueba un checkout válido enviado correctamente.

![Selección del pago simulado](capturas-ev3/payment.png)

Retiro en tienda y pago en tienda seleccionados; se ven tres métodos, total
$5.480 y botón de confirmación. No hay cobro real ni datos de tarjeta visibles.

### 8.3. Confirmación y orden privada

![Confirmación de compra invitada](capturas-ev3/confirmation.png)

Comprobante de la compra ficticia: pago en tienda, retiro, una unidad y total
$5.480. La explicación inferior queda recortada.

![Misma orden después de recargar](capturas-ev3/private-order.png)

Mismo comprobante en la sesión invitada tras recarga, con explicación inferior
recortada. Ambas PNG tienen el mismo hash/render: son llamadas de captura
separadas sobre la misma orden, no dos compras ni casos independientes.
La imagen sola no acredita aislamiento frente a otra sesión.

### 8.4. Cliente: recarga, denegación y salida

![Cliente antes de recargar](capturas-ev3/client-before.png)

Vista de cliente autenticado antes de recargar, sin credenciales visibles.

![Cliente después de recargar](capturas-ev3/client-reload.png)

La misma sesión conserva su representación tras recarga. Las dos capturas tienen
el mismo hash/render; no constituyen sesiones o casos independientes adicionales.

![Panel denegado al cliente](capturas-ev3/client-denied.png)

Denegación visible del panel para cliente: evidencia de interfaz, no prueba por
sí sola de autorización del backend.

![Vista después de cerrar sesión](capturas-ev3/client-logout.png)

Formulario de ingreso tras salir. Este render por sí solo no demuestra revocación
en servidor; el 401 tras salida/recarga pertenece a la prueba E2E separada.

### 8.5. Vendedor y administrador

![Consulta de productos del vendedor](capturas-ev3/seller-products.png)

Tabla parcialmente visible, sin acciones de edición; detalle de Aceite Vegetal
abierto con stock 19 en este fixture real tras una compra propia. No es una cifra
global fija ni una promesa sobre otro entorno.

![Órdenes del vendedor](capturas-ev3/seller-orders.png)

Listado autorizado con una orden ficticia confirmada y enlace a su detalle.

![Detalle de orden consultado por vendedor](capturas-ev3/seller-order.png)

Detalle de esa misma orden; la explicación inferior queda recortada. No es otra
compra ni una prueba de toda la matriz de acceso.

![Carrito denegado al vendedor](capturas-ev3/seller-denied.png)

Vista de denegación de acceso al carrito para vendedor.

![Opciones del administrador](capturas-ev3/admin-options.png)

Resumen, Productos y Usuarios; Nuevo producto, Editar y Eliminar visibles en una
tabla parcial. Mostrar acciones no demuestra su ejecución ni CRUD completo.

### 8.6. Entrega actual y límites

Se entregan dos repositorios independientes, backend y frontend, cada uno con su
Compose. No incluyen dependencias instaladas, bases ni secretos. El destinatario prepara el entorno según el arranque.
Los dos ZIP previos y sus controles son antecedentes históricos excluidos de esta
entrega: no acreditan arranque de la carpeta actual, firma ni aceptación global.
Equipo identificado en la ERS; queda la URL pública pendiente. T4–T7 cerraron por unidad y
T8 dio PASS a los requisitos técnicos definidos; publicar requiere autorización.
Véanse [integración](INTEGRACION_ESTADO_EV3.md) y
[arranque](ARRANQUE_EV3.md). Estas capturas y su
revisión visual limitada no constituyen por sí solas aceptación global; el PASS
técnico final T8 se apoya además en las suites y pruebas registradas.
