# Galería EV3 — 16 capturas reales

Ejemplos visuales del [manual de usuario](../MANUAL_USUARIO_EV3.md), en cinco
grupos. No son aceptación completa. El [estado de integración](../INTEGRACION_ESTADO_EV3.md)
separa estas imágenes de las pruebas HTTP, suites y E2E.

## Procedencia y lectura segura

- Captura: `attempt-e32b17ac761047b784ffff9739a85fc5`, host job-5, salida 0/30 s,
  CAPTURED/complete y `chrome_closed: true` en el [manifiesto original](manifest.json).
- Candidato de construcción: `attempt-0d366c2c9e194db39b89f917dadf35da`;
  mismos pins no transfieren aceptación de otros ciclos.
- El padre copió las 16 PNG y el manifiesto seguro byte por byte, comprobando
  tamaños y SHA-256 contra el original. No se copiaron metadatos runtime Docker
  ni archivos de entorno. El independiente mwihod7r-e-6th3 leyó evidencia/manifiesto
  completos y abrió las 16 PNG: revisión visual limitada sin bloqueo de privacidad
  ni contenido, sin comandos/probes/escrituras ni recálculo propio de hashes.
- Viewport 1440 × 1000, escala 1: son extractos, no páginas completas. Los datos
  de destinatario son explícitamente ficticios. No se ven contraseñas, tarjeta/CVV,
  JWT, cookies ni contenido del perfil del navegador.
- El manifiesto conserva rutas originales `screenshots/<nombre>.png`; en esta
  copia documental las PNG están directamente junto a este README. Para cotejar
  sus bytes/hashes se usa el nombre final de cada entrada, sin modificar el manifiesto.
  Todos los enlaces siguientes son relativos y no requieren el directorio de captura
  original: la carpeta fuente entregada conserva esta estructura.

## 1. Catálogo y carrito invitado

![Catálogo](catalog.png)

Contador de 18 productos y primera fila completa; no todos los productos visibles.

![Carrito](cart.png)

Una unidad de Aceite Vegetal 1L; subtotal $2.490, envío $2.990, total $5.480.

## 2. Checkout y pago simulado

![Validación vacía](checkout-validation.png)

Ejemplos de errores del envío vacío; campos inferiores recortados.

![Datos ficticios en checkout](checkout.png)

Datos ficticios ingresados antes de reenviar; persisten avisos de la validación vacía anterior.

No acredita un checkout válido enviado correctamente.

![Pago simulado](payment.png)

Retiro y pago en tienda seleccionados; tres métodos y total $5.480 visibles,
sin tarjeta ni cobro real.

## 3. Confirmación y orden privada

![Confirmación](confirmation.png)

Compra ficticia confirmada, una unidad, total $5.480; explicación inferior recortada.

![Orden recargada](private-order.png)

Mismo comprobante tras recarga en la misma sesión invitada; explicación inferior
recortada. Hash/render idénticos en llamadas separadas, no compras ni casos
independientes. No demuestra por sí sola aislamiento frente a otra sesión.

## 4. Cliente: recarga, denegación y salida

![Cliente antes](client-before.png)

Vista autenticada antes de recargar, sin credenciales visibles.

![Cliente recargado](client-reload.png)

Misma sesión después de recarga: mismo hash/render, no otro caso independiente.

![Cliente denegado](client-denied.png)

Denegación del panel en interfaz, no prueba autónoma de autorización backend.

![Cliente tras salida](client-logout.png)

Formulario de ingreso tras salir; el render solo no demuestra revocación servidor.

## 5. Vendedor y administrador

![Productos del vendedor](seller-products.png)

Tabla parcial y detalle abierto: stock 19 de este fixture real después de una
compra propia; no cifra global fija. Sin acciones de edición visibles.

![Órdenes del vendedor](seller-orders.png)

Una orden ficticia confirmada enlazada desde el listado autorizado.

![Detalle de orden del vendedor](seller-order.png)

La misma orden, no otra compra; explicación inferior recortada.

![Vendedor denegado](seller-denied.png)

Denegación visible del acceso al carrito para vendedor.

![Opciones administrativas](admin-options.png)

Resumen, Productos y Usuarios; Nuevo producto, Editar y Eliminar en tabla parcial.
No acredita ejecución de esas acciones ni CRUD completo.

## Pendiente

Las imágenes se incluyen en la única carpeta fuente del proyecto EV3; no requieren
paquetes separados ni registros externos. Para preparar el entorno consulte
[Arranque EV3](../ARRANQUE_EV3.md). Esta corrección documental
no ejecuta la copia entregada ni certifica su arranque.
T7 cerró en `159f0b1`; el cruce técnico independiente T8 emitió PASS para S1–S8
con el conjunto de evidencias, no por estas imágenes aisladas. Queda pendiente
la URL pública; publicar requiere autorización separada. El equipo EV3 ya está
identificado en la ERS. No hace falta recapturar ni repetir suites aprobadas
para consultar estas imágenes.
