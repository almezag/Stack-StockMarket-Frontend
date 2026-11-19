# Contrato de integración de los tres servicios

Este documento fija la interfaz para implementar usuarios, catálogo y compras por separado.
Es una decisión técnica de T1, no evidencia de servicios ya funcionando. Los cambios incompatibles
se acuerdan aquí antes de modificar consumidores. Los nombres propios del proyecto están en español.

## 1. Mapa y reglas comunes

| Servicio | Puerto | Responsabilidad y almacenamiento |
| --- | --- | --- |
| usuarios | 8081 | Cuentas, contraseñas, sesiones y roles; H2 persistente propia |
| catalogo | 8082 | Productos, categorías, existencias y reservas; H2 persistente propia |
| compras | 8083 | Carritos, compras y boletas históricas; H2 persistente propia |

Cada aplicación usa Java 21, Spring Boot 3.5.x, Maven, Spring Security OAuth2 Resource Server
para validar JWT y Springdoc 2.8.x. Cada H2 usa archivo/volumen exclusivo; nunca tablas compartidas,
consultas cruzadas ni joins entre bases. Compras consulta catálogo por HTTP; no accede a su H2.
Todas las rutas de las tablas llevan el prefijo real `/api/v1`, incluso las internas.
JSON usa UTF-8. Identificadores de entidades: cadenas opacas e inmutables, no números calculados por React.
Fechas: ISO 8601 en UTC. Listados: arreglos JSON, sin envoltorio ni paginación en esta versión.

- Enteros JSON, no cadenas ni decimales: `precio`, `cantidad`, `stockDisponible` e importes.
- Límite común: `9007199254740991` (máximo entero seguro de JavaScript); validar también sumas y productos.
- Precio y cantidad: mayores que cero; existencias, envío e importes agregados: mayores o iguales a cero.
- Rechazar campos desconocidos en escrituras; nunca aceptar precios, dueño o rol como autoridad del cliente.
  La excepción es `rol` en la administración de cuentas y `precio` en administración de productos.
- Validar otra vez en servidor, aunque React ya lo haya hecho; no exponer entidades de persistencia directamente.

### Respuestas y errores

Una creación devuelve `201`; lectura, actualización y acciones con cuerpo, `200`; eliminación, `204` sin cuerpo.
Las excepciones concretas aparecen en las tablas. Un error siempre tiene esta forma, sin trazas ni secretos:

```json
{"codigo":"VALIDACION","mensaje":"Revisa los datos enviados.","erroresCampos":{"cantidad":"Debe ser un entero positivo."}}
```

`erroresCampos` es un objeto de campo a mensaje; usar `{}` cuando no corresponda a un campo.

| Estado | Uso |
| --- | --- |
| 400 | JSON, campos, formato o límites inválidos |
| 401 | Credenciales, JWT, cookie de renovación o clave interna ausentes/inválidos |
| 403 | Usuario autenticado sin permiso |
| 404 | Recurso inexistente o recurso privado de otro cliente |
| 409 | Duplicado, correo ocupado, existencias insuficientes o transición incompatible |
| 503 | Servicio dependiente no disponible; no fingir éxito ni vaciar el carrito |

Cada servicio publica `/swagger-ui/index.html`, `/v3/api-docs` y `GET /actuator/health`.
Estas rutas no llevan `/api/v1`; salud solo expone estado, no configuración ni detalles sensibles.
Swagger debe describir DTO, estados y seguridad reales; no basta con instalar la dependencia.

## 2. Sesión y permisos

### JWT de acceso

Usuarios firma exclusivamente con HMAC-SHA256 (HS256). `JWT_SECRETO` viene del entorno y contiene
al menos 32 bytes; no hay valor predeterminado de producción ni secreto guardado en el repositorio.
Los tres servicios verifican algoritmo permitido, firma, emisor `stock-usuarios`, audiencia `stock-servicios`
y vencimiento. No aceptan un algoritmo enviado libremente por el cliente.

| Dato del JWT | Contrato |
| --- | --- |
| `sub` | ID inmutable del usuario, nunca correo |
| `rol` | `cliente`, `vendedor` o `administrador` |
| `versionSesion` | Entero no negativo, versión de sesión en usuarios |
| `jti` | Identificador único del token |
| `iss`, `aud` | `stock-usuarios`, `stock-servicios` |
| `iat`, `exp` | Segundos desde época UTC; duración de acceso: 600 segundos |

**Límite educativo de confianza:** compartir un secreto HMAC permite que cualquier servicio que lo conozca
firme tokens. Comprometer catálogo o compras permite suplantar usuarios; no equivale a claves públicas separadas.
No registrar JWT, contraseñas, cookies ni claves. Guardar contraseñas solo mediante hash adaptativo de Spring Security.

### Renovación y cierre

El token de renovación es opaco: 32 bytes aleatorios criptográficos codificados en base64url.
Usuarios guarda solo su resumen SHA-256, usuario, familia de sesión, versión, vencimiento y estado de consumo.
Vence a los 7 días desde su emisión. Cada renovación consume el anterior y crea uno nuevo en una sola transacción.
Solo una petición concurrente puede consumirlo; reutilizar uno consumido devuelve `401` y revoca su familia.
React coordina una única renovación en curso para no provocar esa detección con solicitudes paralelas.

La cookie `renovacion` tiene `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/autenticacion`, sin `Domain`
y duración máxima de 7 días. `Secure` es configurable: falso solo en desarrollo HTTP; verdadero con HTTPS.
El cuerpo nunca devuelve el token de renovación. Salir revoca la familia y expira la misma cookie/ruta.
Registro no inicia sesión. Login y renovación devuelven el mismo cuerpo de acceso:

```json
{"tokenAcceso":"<JWT emitido por usuarios>","expiraEn":600,"usuario":{"id":"<id>","nombre":"<nombre>","correo":"<correo>","rol":"cliente"}}
```

El JWT de acceso vive solo en memoria de React, nunca en localStorage ni otro almacenamiento persistente.
En una recarga, React llama a renovar con `credentials: 'include'` y reconstruye la sesión desde la respuesta.
Las llamadas protegidas usan `Authorization: Bearer <tokenAcceso>`; no confían en roles guardados localmente.

Toda modificación administrativa de una cuenta incrementa `versionSesion` y revoca sus renovaciones activas.
Usuarios compara esa versión y el estado de cuenta al renovar y al consultar la sesión actual.
Salir o modificar una cuenta **no invalida inmediatamente** JWT ya emitidos en los otros servicios:
su permiso puede quedar desactualizado hasta 10 minutos. La revocación inmediata exigiría introspección adicional,
fuera de este contrato; no afirmar que validar la firma consulta automáticamente la versión vigente.

### Navegador, proxy y CORS

El navegador usa rutas del mismo origen del frontend. El proxy de desarrollo aplica exactamente:

| Ruta del navegador | Destino y reescritura |
| --- | --- |
| `/api/usuarios/**` | `http://localhost:8081/api/v1/**` |
| `/api/catalogo/**` | `http://localhost:8082/api/v1/**` |
| `/api/compras/**` | `http://localhost:8083/api/v1/**` |

Se reemplaza el prefijo completo: `/api/usuarios/autenticacion/renovar` llega a
`http://localhost:8081/api/v1/autenticacion/renovar`; no se añade otro `/api/v1` desde React.
**También se reescribe `Set-Cookie Path`** de `/api/v1/autenticacion` a `/api/usuarios/autenticacion`
en el proxy de usuarios: sin esto, el navegador no enviaría la cookie al renovar por la ruta pública.
La expiración al salir debe recibir la misma reescritura. Un proxy HTTPS de despliegue conserva esta correspondencia.

Usar `fetch` con `credentials: 'include'` en login, renovar y salir. Si se accede directamente entre orígenes,
CORS permite únicamente los orígenes exactos configurados por `ORIGEN_FRONTEND` (lista separada por comas),
con credenciales; jamás `*`. Declarar métodos y cabeceras necesarios, incluidos Authorization e Idempotency-Key.
CORS no reemplaza autenticación ni protección CSRF: autenticación rechaza un `Origin` de navegador ajeno
al origen permitido, además de SameSite=Strict; la clave interna nunca se habilita para llamadas del navegador.

## 3. Usuarios

`Usuario` público: `{id,nombre,correo,rol}`. Nunca incluir contraseña, resumen o token de renovación.
Perfil de registro: `{nombre,correo,contrasena,confirmacion,rut,telefono,comuna}`.
Mantener validaciones EV2: correo normalizado con trim y minúsculas, dominios `gmail.com`, `duoc.cl`
o `profesor.duoc.cl`; contraseña de 8–64 caracteres y confirmación coincidente; nombre completo de
2–60 caracteres, letras con separadores espacio, apóstrofo o guion; RUT chileno con dígito verificador;
teléfono móvil chileno; comuna de la lista existente de `frontend/src/data/comunas.js`.
El correo normalizado es único; duplicado devuelve `409`. Registro público siempre crea `cliente`;
si recibe `rol`, rechaza el campo, no lo usa. No incluir datos reales de personas en semillas o ejemplos.

| Método y ruta | Acceso y entrada | Salida |
| --- | --- | --- |
| POST `/autenticacion/registro` | Público; perfil de registro | 201 `Usuario` |
| POST `/autenticacion/login` | Público; `{correo,contrasena}` | 200 cuerpo de acceso y cookie |
| POST `/autenticacion/renovar` | Cookie; sin cuerpo | 200 cuerpo de acceso y cookie rotada; 401 si inválida |
| POST `/autenticacion/salir` | Cookie si existe; sin cuerpo | 204; idempotente, siempre expira cookie |
| GET `/autenticacion/actual` | JWT y cuenta/versión vigentes | 200 `Usuario`; 401 si sesión inválida |
| GET `/usuarios` | Administrador | 200 `Usuario[]` |
| GET `/usuarios/{id}` | Administrador | 200 `Usuario` |
| POST `/usuarios` | Administrador; `{nombre,correo,contrasena,rol}` | 201 `Usuario` |
| PUT `/usuarios/{id}` | Administrador; `{nombre,correo,rol,contrasena?}` | 200 `Usuario` |
| DELETE `/usuarios/{id}` | Administrador | 204; cuenta deshabilitada y renovaciones revocadas |

La administración admite los tres roles y valida nombre/correo igual que registro; no exige datos de despacho.
En PUT omitir `contrasena` conserva la existente; si se envía, debe cumplir 8–64 caracteres.
Prohibir eliminar la propia cuenta o quitarse el rol de administrador, y eliminar/degradar al último administrador
(`409`); comprobarlo transaccionalmente frente a cambios concurrentes. No reutilizar IDs de cuentas eliminadas.
Las semillas se habilitan solo con perfil explícito `demo`, usando cuentas ficticias y credenciales suministradas
por entorno. Nunca reiniciar datos existentes ni repoblar automáticamente una base válidamente vacía.

## 4. Catálogo e inventario

`Producto`: `{id,nombre,categoria,descripcion,emoji,precio,stockDisponible}`. `categoria` conserva el nombre
visible de EV2, no un objeto nuevo; debe coincidir con una categoría activa. `Categoria`: `{id,nombre}`.
Nombre, descripción y emoji son textos no vacíos tras trim. Categorías tienen nombres únicos normalizados
(trim, sin distinguir mayúsculas); también se rechazan nombres de producto duplicados con esa normalización.

| Método y ruta | Acceso y entrada | Salida |
| --- | --- | --- |
| GET `/productos` | Público; solo activos | 200 `Producto[]` |
| GET `/productos/{id}` | Público; activo | 200 `Producto` |
| GET `/categorias` | Público | 200 `Categoria[]` |
| GET `/categorias/{id}` | Público | 200 `Categoria` |
| POST `/productos` | Administrador; producto sin `id` | 201 `Producto` |
| PUT `/productos/{id}` | Administrador; `{nombre,categoria,descripcion,emoji,precio}` | 200 `Producto` |
| PUT `/productos/{id}/stock` | Administrador; `{stockDisponible}` | 200 `Producto` |
| DELETE `/productos/{id}` | Administrador | 204 |
| POST `/categorias` | Administrador; `{nombre}` | 201 `Categoria` |
| PUT `/categorias/{id}` | Administrador; `{nombre}` | 200 `Categoria` |
| DELETE `/categorias/{id}` | Administrador | 204; 409 si tiene productos asociados |

Vendedor puede consultar productos/categorías, nunca mutarlos. Categoría desconocida: `400`; duplicado: `409`.
Renombrar categoría actualiza sus productos en la misma transacción. Eliminar producto referenciado es baja lógica;
no borrar reservas ni instantáneas históricas. No reservar productos inactivos.
Actualizar existencias fija solo unidades disponibles, sin tocar las ya reservadas; serializar con las reservas.
No inventar existencias por defecto: son obligatorias al crear. Cualquier valor de semilla será una
**suposición técnica de demostración**, declarada junto a la semilla, no un dato de negocio obtenido de EV2.

### Reservas internas: solo servidor de compras

Todas estas rutas exigen `X-Clave-Interna`, obtenida de `CLAVE_INTERNA` del entorno, distinta de `JWT_SECRETO`.
No hay valor predeterminado; no viaja a React, Swagger del navegador ni registros. No basta un JWT de administrador.
`id` de reserva coincide con `identificadorCompra`, único y generado por compras antes de llamar.

| Método y ruta | Entrada | Salida |
| --- | --- | --- |
| POST `/interno/reservas` | `{identificadorCompra,articulos:[{productoId,cantidad}]}` | 201 reserva nueva; 200 repetición idéntica |
| GET `/interno/reservas/{id}` | Sin cuerpo | 200 reserva; 404 si no existe |
| POST `/interno/reservas/{id}/confirmar` | Sin cuerpo | 200 reserva |
| POST `/interno/reservas/{id}/cancelar` | Sin cuerpo | 200 reserva |

Reserva: `{identificadorCompra,estado,articulos,subtotal}`; estado `RESERVADA`, `CONFIRMADA` o `CANCELADA`.
Cada artículo devuelto es una instantánea `{productoId,nombre,categoria,descripcion,emoji,precioUnitario,cantidad,total}`
calculada por catálogo; total = precioUnitario × cantidad, subtotal = suma de totales.
Rechazar lista vacía, producto repetido, cantidad no entera/positiva, desbordes y producto inexistente/inactivo.
Comparar reintentos por compra y conjunto normalizado producto/cantidad, sin depender del orden del arreglo.
Mismo ID con contenido diferente: `409`; idéntico: misma instantánea y estado actual, sin recalcular precios.

Reservar bloquea filas de productos en orden estable y valida todo dentro de una transacción: descuenta todas
las unidades disponibles o ninguna (`409` por insuficiencia). Una restricción única protege el ID de compra.
Confirmar finaliza sin descontar otra vez; cancelar restaura una sola vez. Confirmada y cancelada son terminales:
repetir su propia acción devuelve lo mismo; intentar la contraria devuelve `409`. Un POST repetido de una reserva
cancelada devuelve esa reserva cancelada: nunca resucita. No hay caducidad automática que compita con confirmación.

## 5. Carrito, compras y boletas

**Decisión del usuario: compra invitada permitida**, sin crear cuenta y con los datos esenciales del checkout.
Compras ofrece `POST /sesiones-invitadas` sin cuerpo: crea una sesión opaca y devuelve `204` con cookie
`invitado` HttpOnly, SameSite=Strict, Path=/api/v1, Secure configurable igual que renovación, máximo 7 días.
Si la cookie sigue vigente, conserva la sesión; no reinicia su carrito. El valor tiene 32 bytes aleatorios;
solo su resumen SHA-256, vencimiento e ID interno se guardan en H2. No aparece en cuerpos, URLs ni logs.
El proxy de compras reescribe Path=/api/v1 a /api/compras para enviarla también al consultar comprobantes.
Las escrituras con cookie validan Origin contra la lista exacta permitida; SameSite no reemplaza ese control.
Una cookie ausente, alterada o vencida no da acceso a carritos ni órdenes: `401`; crear sesión no recupera otra.
Cada sesión invitada tiene carrito y compras propios. No se permite buscar comprobantes por correo o número
sin acreditar la sesión propietaria. Perder la cookie impide recuperar esa compra como invitado; se informa
sin prometer recuperación por correo. No hay envío real de comprobantes.
Cliente y administrador autenticados tienen carrito propio según `sub`; un administrador no suplanta a otro
cliente. Un JWT inválido presente produce `401`, nunca una degradación silenciosa a sesión invitada.
Vendedor no tiene carrito ni puede crear compras (`403`), aunque conserve una cookie invitada.
No mezclar automáticamente carritos o compras al ingresar: una transferencia de cantidades desde el carrito
invitado requiere acción explícita y validación del servidor; nunca cambia el propietario de órdenes emitidas.

`Carrito`: `{articulos,subtotal,envio,total}`; artículos con el formato de instantánea anterior, cotizados con
precios actuales, sin reservar todavía. Subtotal cero implica envío cero; el carrito vacío devuelve artículos `[]`.

| Método y ruta | Entrada y acceso | Salida |
| --- | --- | --- |
| POST `/sesiones-invitadas` | Público; sin cuerpo | 204 y cookie de sesión invitada |
| GET `/carrito` | Invitado con cookie o cliente/administrador, propio | 200 `Carrito` |
| PUT `/carrito/articulos/{productoId}` | Propio; `{cantidad}` fija cantidad, no incrementa | 200 `Carrito` |
| DELETE `/carrito/articulos/{productoId}` | Propio; idempotente | 204 |
| DELETE `/carrito` | Propio; idempotente | 204 |
| POST `/compras` | Invitado con cookie o cliente/administrador; `Idempotency-Key` | 201 compra registrada; 200 repetición |
| GET `/compras` | Invitado/cliente: propias; administrador/vendedor: todas | 200 `Compra[]` |
| GET `/compras/{id}` | Mismo alcance de lectura | 200 `Compra`; 404 ajena para cliente |

POST recibe solo `{destinatario:{nombre,rut,correo,telefono},entrega:{tipo,direccion,comuna},metodoPago}`;
textos obligatorios y datos personales validados como registro. `entrega.tipo` admite `domicilio` o `retiro`;
para domicilio, dirección no vacía de máximo 200 caracteres y comuna válida; para retiro no inventar dirección.
Conservar ambos métodos de entrega existentes y la regla histórica de envío incluso para retiro.
`metodoPago` admite `tarjeta`, `transferencia` o `tienda`, siempre simulados; React conserva las etiquetas
«Tarjeta de crédito/débito», «Transferencia bancaria» y «Pago en tienda». No aceptar tarjeta ni CVV en DTO,
base de datos o logs. Dueño, artículos, precios, envío, total, ID y estado los decide el servidor desde su carrito.
`Compra`: `{id,numeroBoleta,usuarioId,estado,fechaCreacion,destinatario,entrega,metodoPago,articulos,subtotal,envio,total}`.
`usuarioId` es null para compra invitada; la relación de propiedad con la sesión invitada queda solo en servidor.
No exponer el identificador interno ni el resumen de esa sesión. La identidad se resuelve desde JWT o cookie,
nunca desde campos enviados por el cliente. La unicidad de idempotencia usa ese propietario, también invitado.
Antes de obtener la reserva, una compra pendiente tiene `articulos: []` e importes `null`; no inventar precios.
Artículos e importes confirmados son instantáneas históricas, no referencias a precios actuales. Envío: 2990 CLP si el
subtotal positivo es menor que 25000; 0 desde 25000. No crear compras con carrito vacío.
`numeroBoleta` es una cadena inmutable asignada por compras. React debe adaptar explícitamente los sanitizadores
antiguos `BOR-`/`SSM-` a este DTO; no descartar compras válidas por exigir aquellos prefijos locales.

### Idempotencia y recuperación sin transacción distribuida

`Idempotency-Key` es una cadena opaca de 1–128 caracteres, única por dueño, conservada con la compra.
Primer intento guarda ID, cuerpo normalizado y copia del carrito en transacción local como `PENDIENTE`.
Misma clave/cuerpo retoma o devuelve esa compra, sin leer un carrito nuevo; cuerpo distinto devuelve `409`.
Si el reintento sigue bloqueado por una dependencia devuelve `503`; GET permite observar el pendiente.
No se permite otra compra pendiente del mismo carrito con clave diferente (`409`).

1. Compras pide reserva con su ID y artículos persistidos; guarda la instantánea e importes de catálogo.
2. Pide confirmar esa reserva; solo con confirmación comprobada marca la compra `CONFIRMADA`.
3. Tras confirmación, consume únicamente las cantidades compradas del carrito, una sola vez y en transacción
   local; conserva cantidades añadidas posteriormente. Nunca vacía el carrito ante error.
4. Si se comprueba un rechazo definitivo sin reserva, marca `CANCELADA`. Si hay reserva y se debe cancelar,
   solicita cancelación y comprueba el estado antes de marcarla; no cancela una reserva confirmada.

Un corte o timeout deja `PENDIENTE`, responde `503` y conserva la clave: el cliente reintenta con la misma.
Un reconciliador del servidor retoma pendientes al reiniciar y periódicamente: consulta GET de reserva;
si está confirmada finaliza localmente, si cancelada cancela localmente, si reservada reintenta confirmar.
Un 404 permite repetir la reserva con el mismo ID/payload, nunca con otro ID. Ante dependencia caída,
reintenta con espera creciente y límite por ejecución; mantiene pendiente para un siguiente ciclo.
Bloquear la compra al procesarla evita reconciliadores simultáneos. Una confirmación/cancelación en carrera
se resuelve consultando el estado terminal de catálogo, no suponiendo éxito tras un timeout.
`CONFIRMADA` y `CANCELADA` son terminales; cancelar no borra historia. No hay transacción atómica entre H2:
la recuperación se basa en estados persistentes e idempotencia, y el pago sigue siendo una simulación.

## 6. Trazabilidad y siguiente trabajo

| Especificación | Aporte documental de T1 |
| --- | --- |
| S1 | Identificadores propios en español y DTO comprensibles |
| S2 | Decisiones trazadas al resumen de materiales en la tarea; sin añadir ejemplos ajenos como requisitos |
| S3 | Tres aplicaciones independientes y tres H2 persistentes |
| S4 | Permisos explícitos de cliente, vendedor y administrador en servidor |
| S5 | JWT, renovación rotativa, recarga y límites reales de revocación |
| S6 | CRUD, rutas, errores, Swagger y contrato React/proxy |
| S7 | Base del documento de integración; no reemplaza manual, capturas, ERS ni paquetes finales |

Usuarios y catálogo pueden implementarse en paralelo usando este contrato. Compras depende del protocolo de
reservas; React debe adaptar sesión, cookie, carrito y boletas. Las pruebas ejecutables, Compose, capturas y
validación independiente corresponden a tareas posteriores: ninguna se declara aprobada por este documento.
