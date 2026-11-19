# Integración EV3 — estado comprobado y límites

React consume los tres servicios mediante contextos remotos y el proxy del mismo
origen. **Cierre técnico: PASS S1–S8 en el cruce independiente final T8.** Hay evidencia de integración
HTTP, suites y E2E con juicio independiente limitado, además de 16 capturas reales;
los dos ZIP históricos tuvieron integridad/extracción comprobadas y juicio limitado.
**Entrega actual:** dos repositorios fuente independientes, backend y frontend,
cada uno con Compose, sin dependencias instaladas, bases ni secretos. Los paquetes y registros externos citados como antecedentes no
se incluyen; sus resultados no verifican el arranque de esta carpeta.
Equipo EV3: Joakin Leiva, Cesar Corvalan y Alejandro Meza.
Quedan la URL pública y la publicación, sujeta a permiso separado.
El dictamen final no ejecutó ni repitió suites, capturas o empaquetado.
Este documento distingue resultados técnicos de aceptación académica. La evidencia
siguiente fue comunicada por el padre; esta actualización documental no la reejecuta.

Ruta de lectura: [ERS](ERS.md) → [arranque](ARRANQUE_EV3.md)
→ [manual](MANUAL_USUARIO_EV3.md). Rutas/DTO: [contrato API](CONTRATO_API.md);
detalles de cada servidor: [backend](ARRANQUE_EV3.md).

## Evidencia disponible

| Etapa | Evidencia observada por el padre |
| --- | --- |
| Adaptador | job-12: 163/163; job-13: build correcto, aún sin consumidor |
| RED de contextos | job-14: 175 compiladas; 12 fallos de contextos y 163 correctas |
| Contextos implementados | job-15: 175 ejecutadas; 71 fallos de UI/fixtures y 104 correctas; los 12 casos de contextos pasan |
| UI corregida | job-16: 181/182; corregida una espera del checkout por el padre, 182/182 local con HTTP simulado; job-17: build Vite correcto, 89 módulos |
| Usuarios | 20/20, con verificación independiente aislada |
| Catálogo | Núcleo 35/35 independiente, revisión nativa aprobada y consumida; ampliación demo 39/39 local por escritor y padre, no nueva aprobación independiente |
| Compras | job-9: 32/32 local, incluido esquema ErrorApi en Swagger |
| Preparador de entorno | 5/5 local; no acredita arranque de servicios |
| Imágenes y salud | job-19 salida 0: cuatro imágenes construidas; job-20 salida 0: cuatro servicios saludables |
| Integración pública | job-24 salida 0: 8/8 casos HTTP por Nginx, incluido reinicio y persistencia |
| Documentación API y frontend servido | Tres documentos Swagger públicos y ErrorApi de compras comprobados; HTML/JS/CSS, ayuda y rechazo de argumentos inválidos del comprobador correctos |

### Qué demuestra el HTTP público

Job-24 cubre compra invitada, cookies opacas HttpOnly/Strict y Path reescrito,
rechazo de Origin/JWT, propiedad del carrito, orden/stock idempotentes y comprobante
privado. También registro/login/JWT de cliente, restricciones entre servicios,
rotación/replay y reinicio conservando boleta, inventario, cuenta, sesión y revocación.
No acredita todas las combinaciones de permisos ni interacción visual.

El reinicio había fallado: job-21 pasó siete casos y encontró 502 del proxy.
La resolución DNS dinámica corrigió ese destino, pero job-23 detectó 400 por
Host interno antes de mutar datos. Preservar Host público resolvió ambos en job-24.
Una comprobación auxiliar esperaba `root`; el montaje existente es `raiz` en
español. Se corrigió la aserción, no un defecto de la aplicación.

El comprobador histórico `scripts/verificar-integracion.mjs` pertenece al proyecto conjunto,
no se incluye ni está adaptado a estos repositorios separados. En su entorno original **muta la
demostración**: consume dos unidades por ejecución, crea cuenta/orden ficticias y
reinicia tres servicios sin eliminar volúmenes. Requiere stock y entorno demo
exclusivo; consulte efectos y límites en la guía de arranque antes de usarlo.
No es una prueba independiente ni un recorrido de navegador.

El log de job-15 se inspeccionó por nombres de fallos y errores, sin consumir los
volcados DOM completos. Inventario: 31 administración, 14 autenticación, 11 catálogo,
14 compra/contacto y 1 inicio = 71. Esta es una única corrección de ese inventario,
además de la funcionalidad de UI ya prevista; no una repetición de verificación independiente.

## Evidencia posterior: alcance y candidato

Los resultados históricos anteriores conservan su origen; no se transfieren
retroactivamente a otro candidato. La fuente histórica de trazabilidad es el registro
ODD `odd/tasks/ev3-microservicios.md`, L127, L132 y L143–L170, excluido de la entrega.
La tabla resume esa procedencia sin requerir el registro para arrancar. No se repiten las pruebas
aprobadas para esta actualización documental.

| Prueba posterior | Ejecución y juicio independiente limitado | Qué no demuestra |
| --- | --- | --- |
| Compras, L127 | Host job-16; mwfq9m60-y-4o4b: PASS limitado, XML de 32 casos, 0 fallos/errores/omitidos, BUILD SUCCESS; imagen preparada y manifiestos de fuentes/pruebas enlazados | No concurrencia multiproceso, compradores distintos por últimas unidades ni aceptación completa de S3–S8 |
| React, L132 | `attempt-42ac9171a0ac4ea69f25495cb9b0042e`, host job-1; mwibvizn-2-nahz: PASS limitado, TOTAL 182 SUCCESS, 0 fallos, omitidos desconocidos; fuentes originales/congeladas sin cambios | HTTP simulado, no API real, cookies reales ni aceptación completa; node_modules reutilizado sin atestación de inmutabilidad |
| Navegador E2E, L145 | `attempt-184c67fdd3974f16a7cb0eda5e618fdf`, host job-4, salida 0/30 s; mwifpdbi-a-zuop: PASS limitado 10/10, sin comandos/probes propios | No toda la matriz administrativa, CRUD completo, expiración ni concurrencia |
| Capturas del manual | `attempt-e32b17ac761047b784ffff9739a85fc5`, host job-5, salida 0/30 s, CAPTURED/complete; mwihod7r-e-6th3 leyó evidencia/manifiesto y abrió las 16 PNG | Revisión visual limitada, no nueva prueba de aceptación E2E |

### Cierres de unidades y artefactos posteriores

T4 Compras (`6cad607`), T5 React (`f2d836a`), T6A semilla (`4dc20af`) y T6B
infraestructura (`6d4ff0d`) cerraron por unidad. El padre comprobó identidad de
27 archivos Compras, 47 React, cinco de semilla y los inputs de infraestructura
con sus snapshots registrados. Los assess nativos committed resultaron not-due,
reviewDue false/under_budget, sin START ni lineage nuevos: no se afirma aprobación
nativa adicional ni aceptación global. Construcción actual, nueve grupos HTTP con
reinicio y DNS con cambio real de IP conservan sus juicios independientes limitados,
candidatos y límites propios; no se reejecutaron al cerrar las unidades.

Antecedente histórico de empaquetado (no entregado): los dos ZIP fuente del intento `891d7378b0194d42a09d83404309235c` fueron creados y
verificados por el padre, ambos comandos con salida 0: frontend 112 miembros /
2137804 bytes; backend 104 miembros / 459403 bytes. CRC, hashes, igualdad de bytes
extraídos y enlaces del manual/galería fueron comprobados por el padre.
El independiente mwiitvip-l-p1w3 emitió PASS limitado de integridad/inventario,
sin comandos ni recálculo propio de hashes; no acredita arranque extraído, firma,
ausencia de secretos incrustados ni aceptación funcional global.
El inventario histórico `entrega/CONTENIDO_ENTREGA.md` conservó ubicaciones y
SHA-256; está excluido de esta entrega y no es una instrucción de instalación.
Los ZIP son snapshots inmutables: las frases pendientes en sus documentos son
históricas, no se reescriben ni recrean para esta reconciliación. Referencias a
ZIP EV2, helpers y ODD no incluidos pueden quedar sin destino dentro del snapshot;
no se presentan como recursos empaquetados ni enlaces comprobados de arranque.

### Los diez casos E2E, sin ampliar su cobertura

- **S4, 5/5:** menús por rol; vendedor y cliente reciben 403 en PUT de producto y
  listado de usuarios; catálogo sin cambios tras esos rechazos.
- **S5, 2/2:** identidad tras recarga con renovación 200; logout seguido de recarga
  con 401. No cubre expiración completa ni toda la seguridad JWT.
- **S6, 1/1:** vendedor consulta productos, órdenes y detalle mediante API real.
  No acredita CRUD completo ni todos los endpoints Swagger.
- **S8, 2/2:** compra invitada por interfaz y mismo comprobante después de recarga.
  No acredita en ese ciclo aislamiento entre invitados, expiración, reintentos
  ni concurrencia.

Chrome llegó ready, categoría none y cierre confirmado/exit 0; el checkpoint
invitado fue complete. Ese estado requiere los postchecks codificados de
IDs/pins/salud/red/volúmenes/fuentes/hashes sin deriva, pero no hay snapshot
postcheck separado ni recálculo independiente de hashes. Stderr suprimido no
significa vacío. El éxito no demuestra retrospectivamente la causa de los
intentos previos fallidos.

### Procedencia de las capturas, distinta de aceptación

El manifiesto conserva la referencia histórica al candidato de construcción
`.ev3-construccion-actual/attempt-0d366c2c9e194db39b89f917dadf35da` (directorio
excluido de la entrega, no requerido para consultar las PNG) y las mismas
imágenes fijadas (pins). Compartir pins **no transfiere aceptación** de otros
ciclos; cada resultado mantiene su candidato/manifiestos y assertions originales.
Los 9 grupos HTTP y la prueba DNS anteriores también son fuentes distintas:
no se reejecutan ni se presentan como nuevas pruebas de este candidato documental.

Las 16 PNG y el manifiesto seguro fueron copiados por el padre sin alterar bytes,
con tamaños/hashes verificados frente al original; sin metadata runtime Docker ni
entorno. [Galería](capturas-ev3/README.md) y
[manual con cinco grupos](MANUAL_USUARIO_EV3.md) documentan viewport, recortes,
datos ficticios y pares de vistas de la misma orden/sesión. No muestran
contraseñas, tarjeta/CVV, JWT, cookies ni contenido del perfil del navegador.
Una denegación visual no prueba autorización del servidor, ni un render de salida
prueba revocación. La revisión independiente no ejecutó probes ni recalculó hashes.

## Composición y API de hooks

`Aplicacion({ cliente })` permite inyectar el cliente en pruebas. Sin inyección,
`ProveedorApi` crea una instancia estable de `crearClienteApi`. La cadena es
API → usuarios → productos → carrito → compra. Los montajes directos en pruebas
incluyen los proveedores reales. `useApi()` devuelve el cliente, no otro sistema
de autenticación. JWT solo en memoria; renovación y sesión invitada usan cookies.

| Contexto | Contrato relevante |
| --- | --- |
| Usuarios | `usuarioActual`, `usuarios`, `listo`, `usuariosListos`, `errorInicializacion`, `errorOperacion`; registro/login/logout/CRUD se esperan. Solo administrador carga directorio. `exigirAdministrador` es síncrono. |
| Productos | `productos`, `categorias`, `listo`, `catalogoCargado`, `errorProductos`; GET sin semillas locales. CRUD asíncrono y recarga. Crear exige stock explícito; cambiar stock usa PUT separado. IDs opacos, nunca `Number(id)`. |
| Carrito | `lineasCarrito=[{producto,cantidad}]`, `totalUnidades`, `totales`, `listo`, `errorCarrito`; escrituras y `refrescarCarrito` asíncronas. PUT absoluto; DELETE 204 seguido de GET. |
| Compra | `prepararCompra` sigue siendo booleano; `confirmarCompra` es promesa de booleano. Conserva borrador/última orden/motivo de bloqueo; añade pendiente, método pendiente, `listarOrdenes`, `consultarOrden`, `obtenerUltimaOrden`, `pendienteRecuperada`. |

Los manejadores esperan, capturan errores y bloquean duplicados durante solicitudes.
No navegan ni anuncian éxito por la mera existencia de una promesa. Los mensajes
se muestran como alertas y los errores de campos usan la asociación ARIA existente.
`persistenciaDisponible:true` y `avisoPersistencia:''` permanecen neutrales por
compatibilidad: las páginas ya no los traducen a falsos avisos de Storage.

## Permisos y estados visibles

- Administrador: panel completo, productos, usuarios y órdenes; botones reflejan
  protección de cuenta propia/último administrador, que el servidor vuelve a validar.
- Vendedor: productos con detalle y órdenes con detalle. No resumen/conteos,
  usuarios, edición, eliminación, carrito, checkout ni pago; también se deniega
  acceso directo a las rutas de compra. Acceso administrativo admite vendedor.
- Cliente: tienda y órdenes propias. El panel se deniega con explicación sin
  cerrar una identidad válida. Invitado puede comprar sin crear cuenta.
- Carga, catálogo/carrito vacío y fallo de servicio son estados diferentes. Un 503
  de cantidad mantiene las líneas aprobadas visibles y muestra el error.
- Generaciones de sesión, desmontaje y comprobaciones posteriores al await evitan
  publicar respuestas privadas anteriores. Panel y consultas se aíslan por sesión.
  Esto no promete revocación inmediata de JWT entre servicios: el contrato admite
  hasta diez minutos para tokens ya emitidos en otros servicios.

## Checkout, idempotencia y recuperación

RUT/teléfono usan las validaciones compartidas de perfil. Domicilio requiere
calle y comuna; retiro no inventa dirección. Se conservan tres métodos de pago,
dos entregas y envío de 2990 bajo 25000, gratis desde 25000, también para retiro.
Los importes de carrito y comprobante vienen del servidor.

El borrador solo vive en memoria. POST compra contiene únicamente destinatario,
entrega y método: nunca tarjeta/CVV, dueño, artículos o precios. Tarjeta se valida
como dato temporal del formulario y se limpia al cambiar método o fallar el envío.
Tras 503 se ofrece **Reintentar** con la misma clave y el mismo cuerpo, sin volver
a pedir tarjeta. El borrador pendiente no admite sustitución por otra clave.
CONFIRMADA adapta UUID, BOL, fecha, método, destinatario, elementos históricos y
totales; después se consulta carrito, sin DELETE adicional.

`/confirmacion/:id` recupera por GET con la sesión propietaria; `/confirmacion`
conserva el acceso a la última orden en memoria. 404 ajeno no revela el recurso.
`/ordenes` lista el alcance autorizado por el servidor. Pendiente/cancelada no
se presentan como boletas confirmadas; hay consulta manual de estado.
Al recargar pago se consulta GET compras y se enlaza el pendiente. Checkout también
consulta pendientes propios antes de habilitar otro borrador. El navegador **no**
persiste PII, tarjetas ni claves de idempotencia, ni inventa una clave para retomar
un pendiente recuperado. Esa recuperación usa el estado/reconciliador del servidor;
no implementa un nuevo POST de reanudación sin clave (el DTO GET no expone esa clave).

## Inventario de migración de pruebas

Se conservan los casos de comportamiento y se reemplazan las expectativas de
autoridad local incompatibles con el contrato, no se usa `skip`, `xit` ni éxito
genérico de fetch. Recuento estático esperado: **182 casos** (175 anteriores + 7);
el resultado local posterior fue 182/182. La tabla describe la migración,
no una nueva ejecución ni una verificación independiente.

| Archivo | Casos conservados / añadidos | Semántica de reemplazo |
| --- | --- | --- |
| Administracion.spec.jsx | 31 / 0 | Mismos accesos, resumen, CRUD compartido, corrección/cancelación, cambio/omisión de contraseña, propia/última cuenta, ausentes, concurrencia y formularios reabiertos. Storage/PBKDF2 se sustituyen por HTTP aprobado/rechazado o demorado, UUID, directorio autorizado y ausencia de escrituras. Inicialización/alta/producto fallidos ahora son 503. |
| Autenticacion.spec.jsx | 16 / 0 | Registro/login/logout, límites 8–64, ARIA, duplicados normalizados, rol equivocado, sesión/rol corruptos, Storage denegado y enlaces. Identidad remota prevalece; no semillas ni credenciales locales. Fallos criptográficos del navegador se sustituyen por registro/restauración 503. Una restauración fallida no concede identidad invitada. |
| CatalogoCarrito.spec.jsx | 12 / 0 | Mantiene 18 productos como fixture HTTP, búsqueda sin acentos, categorías/URL, cantidades, eliminación, importes, recarga y vacío. Caché/JSON local corrupto o Storage denegado no alteran servidor; desaparecen las antiguas cuatro lecturas iniciales de Storage (ahora cero). |
| CompraContacto.spec.jsx | 18 / 2 | Conserva doble confirmación, flujo invitado, guardas, recarga, tarjeta/formato, cambio de método, errores checkout, cambio de carrito, umbral, fallos, Storage, datos corruptos, enlaces/contacto. Prefijos BOR/SSM y rollback parcial de Storage se reemplazan por UUID/BOL remoto, mismo cuerpo/clave tras 503 y ausencia de DELETE extra. Añade pendiente recuperado y comprobante ajeno 404. |
| Aplicacion.spec.jsx | 7 / 3 | Misma identidad, alcance, enlaces, pie y navegación; backend inyectado y espera de destacados. Añade compra invitada por UI, visibilidad vendedor y guarda directa de checkout. |
| ValidacionesAdministracion.spec.js | originales + 1 | Acepta vendedor, sigue rechazando rol inventado; contraseña omitida al editar, no null ni contraseña corta. |
| ValidacionesCompra.spec.js | originales + 1 | Destinatario incorpora RUT/teléfono y dominio contractual; conserva saneamiento, tarjeta, contacto y límites. Regresión domicilio obligatorio frente a retiro sin dirección. |

`CicloVida.spec.jsx` conserva la migración anterior con StrictMode y fixture HTTP.
Los 39 casos del cliente y los 12 de contextos no se han modificado en esta unidad.
Almacenamiento y validaciones generales permanecen intactos. Las esperas nuevas
usan excepciones/condiciones o `findBy`: un `expect` Jasmine dentro de waitFor no
es por sí solo una señal de reintento para RTL.

`apoyoApi.js` conserva cookie/sesión del servidor simulado entre clientes nuevos,
tiene mapas de contraseñas ficticias, roles, CRUD, carritos por dueño, boletas e
idempotencia; rechaza métodos/rutas no implementados y los registra. Sus 18 productos
y stock explícito de 10000 son solo fixtures, no una autoridad/semilla de producción.
No prueba hashes del servidor, seguridad de cookies reales ni una integración E2E.

## Pendiente y trazabilidad

- El E2E de diez casos mantiene sus límites. El cruce final T8 incorpora también
  las assertions de las suites HTTP ya aprobadas: CRUD requerido, expiración JWT
  e invitada, aislamiento y reintentos están cubiertos según los requisitos.
  No añade una matriz ilimitada ni concurrencia multiproceso como requisitos.
- Las 16 capturas reales están enlazadas al manual; los controles de los dos ZIP
  históricos no verifican la carpeta fuente actual. Faltan
  URL pública y cualquier publicación. T7 cerró en `159f0b1`.
- Integrantes EV3 informados por el equipo y registrados en la ERS. La URL pública
  sigue pendiente; publicar requiere autorización separada.
- No hay polling automático ni POST de reanudación de un pendiente tras perder su
  clave en memoria; la UI ofrece GET del estado y evita otra compra pendiente propia.
- El intento independiente anterior de compras de cero pruebas por cuota histórica
  se conserva como tal; no demuestra caída actual ni aprobación. L127 aporta una
  prueba específica posterior limitada de Compras y L132 de React, no borra ese
  historial. Construcción/runtime/DNS conservan sus pruebas y candidatos propios;
  el cruce final T8 usó esas procedencias sin repetir pruebas ni extrapolar
  resultados a imágenes históricas. T4–T7 cerraron por unidad; PASS técnico S1–S8.

S1: nombres y estilo existentes. S3/S6: consumidores React de los tres servicios.
S4/S5: roles remotos, guardas e identidad en memoria. S8: invitado, datos esenciales,
idempotencia y acceso a comprobantes por dueño. Cada unidad aislada conserva sus
límites; el cruce técnico final S1–S8 figura a continuación.


## Dictamen técnico final T8

El independiente `mwijjqpv-s-hojb` emitió **PASS S1–S8 contra los requisitos
nombrados** tras leer assertions y evidencias existentes. No ejecutó comandos,
pruebas ni probes, ni recalculó hashes: no es prueba funcional nueva. Las
atribuciones originales y la identidad de fuentes registradas se conservan.
Las limitaciones del E2E de diez casos no equivalen a ausencia de las siguientes
pruebas HTTP aprobadas en el conjunto:

| Requisito | Assertions concretas leídas en suites aprobadas |
| --- | --- |
| S1/S3 | `DemostracionCatalogoTest`: comparación independiente de 18 productos, persistencia y no sobrescritura; Compose con tres volúmenes y runtime actual/reinicio/DNS registrados |
| S2 | ERS vincula materiales y S1–S8; lectura original registrada, sin releer material externo |
| S4 | `SeguridadUsuariosTest`: directorio admin200/vendor-cliente403 y CRUD administrativo; `ContratoCatalogoHttpTest`: escrituras denegadas y producto intacto; `ContratoComprasHttpTest`: personal consulta órdenes, cliente ajeno404; menús reales en E2E |
| S5 | `SeguridadUsuariosTest`: claims HS256 y rechazo401 de firma alterada, token vencido, issuer/audience/algoritmo incorrectos; rotación/replay; `ContratoAutenticacionTest`: renovación, logout y revocación; E2E recarga/renovación200 y logout401 |
| S6 | `ContratoCatalogoHttpTest`: alta/lectura/edición/baja de categorías y productos/stock; usuarios CRUD; Compras carrito PUT/GET/DELETE/vaciado; Swagger en los tres servicios; React/API real registrado |
| S8 | `ContratoComprasHttpTest`: dos invitados/carritos aislados, compra sin JWT, reintento con una deducción, dueño200/ajeno404, reloj avanzado ocho días con401, reconciliación de confirmación ambigua |
| S7 | Manual/ERS/APIs/integración, 16 PNG revisadas y dos ZIP verificados con juicios independientes limitados registrados |

Fuentes de assertions: `backend/usuarios/src/test/java/cl/stock/usuarios/`,
`backend/catalogo/src/test/java/cl/stock/catalogo/` y
`backend/compras/src/test/java/cl/stock/compras/`, junto a las pruebas React.
Resultados ejecutados: Usuarios20/20, Catálogo35/35 y demo39/39 local,
Compras32/32, React182, runtime actual9grupos/DNS, E2E10/10; conservar alcances y
candidatos descritos arriba. No se exige esperar siete días reales para probar
expiración ni borrar/editar arbitrariamente comprobantes históricos para llamar
CRUD al dominio de compras.

Sin bloqueador funcional demostrado en este cruce. No certifica seguridad de
producción, autenticidad firmada, ejecución de la copia extraída, recuperación
de desastre ni concurrencia multiproceso. Integrantes registrados en la ERS;
URL pública pendiente y publicación sujeta a permiso separado. Los ZIP
mantienen sus snapshots y hashes originales, sin reconstrucción.


### Antecedente histórico: paquetes actualizados con integrantes

Tras informar Joakin Leiva, Cesar Corvalan y Alejandro Meza, el padre creó el
intento `9e682345b0ae44279f00d6ff0cb8d1b1`: creación y verificación fuente/ZIP/
extracción con salida 0. Comprobó nombres dentro de la ERS empaquetada, CRC,
tamaños y SHA256. Conserva 112 miembros frontend y 104 backend; los hashes
de aquel snapshot están en el inventario histórico externo, no incluido. El intento `891d...` y su dictamen
independiente se conservan como históricos, sin transferir ese juicio a los
bytes documentales nuevos. No se cambió código ni se repitieron suites; tampoco
se ejecutó la aplicación extraída. Los dos intentos permanecen intactos.
