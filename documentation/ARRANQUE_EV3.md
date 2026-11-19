# Arranque EV3 con dos repositorios

El backend y el frontend se entregan en repositorios separados. Cada uno contiene su propio
`compose.yaml`: no necesita archivos de una carpeta vecina. Ambos deben ejecutarse en el
mismo motor Docker para compartir la red `stock-ev3-compartida`.

## 1. Backend primero

En la raíz del repositorio backend (contiene `usuarios/`, `catalogo/` y `compras/`):

```sh
node scripts/preparar-entorno.mjs
docker compose build
docker compose up -d --wait --wait-timeout 240
```

Requiere Node 24, Docker Compose v2 o posterior y acceso a los registros/dependencias.
El preparador crea el entorno local exclusivamente en el backend. No sobrescribe archivos ni
enlaces. Revise allí las cuentas ficticias en un editor local; no las comparta ni las suba a Git.
No copie ese entorno al frontend. Los secretos nunca llevan prefijo `VITE_`.

El backend crea la red compartida. Las API publican solo en la interfaz local:
`http://localhost:8081`, `http://localhost:8082` y `http://localhost:8083`.
Cada una ofrece `/actuator/health`, `/swagger-ui/index.html` y `/v3/api-docs`.
Las bases H2 permanecen en tres volúmenes separados. No borre los volúmenes para reiniciar.

## 2. Frontend después

En la raíz del repositorio frontend (contiene `package.json`, `Dockerfile` y `nginx.conf`):

```sh
docker compose build
docker compose up -d --wait --wait-timeout 90
```

Abra <http://localhost:8080> y conserve el mismo hostname durante la sesión.
El frontend no necesita secretos ni un archivo de entorno. Nginx encuentra las API por DNS
Docker: `usuarios:8081`, `catalogo:8082`, `compras:8083`. El navegador usa exclusivamente los
prefijos `/api/usuarios`, `/api/catalogo` y `/api/compras` del mismo origen.

Si aparece «network ... declared as external, but could not be found», inicie primero el
backend en el mismo motor Docker. Si el backend está detenido, `/salud` del frontend puede
responder pero las API no estarán disponibles: esa salud no acredita integración completa.
No se usa `depends_on` entre proyectos: espere la salud del backend antes de iniciar frontend.

## Detener y volver a iniciar

Para pausar sin retirar redes ni datos, ejecute `docker compose stop` en cada repositorio.
Para retirar contenedores, ejecute `docker compose down` primero en frontend y luego en backend.
Nunca agregue la opción que borra volúmenes. Si el frontend sigue conectado, Docker no podrá
retirar la red del backend. Para volver a iniciar, siga nuevamente el orden backend → frontend.
No ejecute simultáneamente el antiguo Compose conjunto: utiliza los mismos puertos.

Los proyectos se llaman `stock-ev3-backend` y `stock-ev3-frontend`; sus volúmenes no son los del
antiguo proyecto conjunto `stock-ev3`. No se migran ni eliminan datos anteriores.
Para aislar otra instancia configure `RED_STOCK` con el mismo nombre único en ambos repositorios
y nombres de proyecto distintos mediante `-p` en todos los comandos. Cambiar solo `-p` no aísla
la red nombrada explícitamente. Además debe resolver los puertos del host antes de ejecutarlas
simultáneamente; esta entrega no configura automáticamente esa variante.

## Desarrollo con Vite

Mantenga las API del backend disponibles en los puertos locales 8081–8083. Desde el repositorio
frontend, con Node 24:

```sh
npm ci
npm run dev
```

Vite sirve en `http://127.0.0.1:5173`, con proxy a esas API. No necesita el contenedor frontend.
También puede usar `npm run build` y `npm run preview` sin dev simultáneo.
Los destinos opcionales `PROXY_USUARIOS_URL`, `PROXY_CATALOGO_URL` y `PROXY_COMPRAS_URL` son
configuración del servidor Vite, no secretos ni variables del navegador.

## Contrato y límites

Consulte el [contrato API](CONTRATO_API.md), el [manual](MANUAL_USUARIO_EV3.md) y la
[evidencia histórica de integración](INTEGRACION_ESTADO_EV3.md).
El repositorio backend contiene sus README de servicios y su guía de entorno detallada.
La red compartida es para demostración local, no una configuración productiva multi-host.
HTTP local no sustituye TLS: no exponga estos puertos en una red pública. Para HTTPS deben
coordinarse cookies Secure, origen exacto y terminación TLS. Los pagos son simulados.
