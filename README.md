# Frontend React de Stock & Stock Market — EV3

La interfaz consume Usuarios, Catálogo y Compras mediante API; no usa cuentas ni
productos de localStorage como autoridad. Contextos y hooks organizan el estado;
los formularios esperan operaciones remotas y muestran errores del servidor.

## Arranque

Este es el repositorio frontend independiente. Suba **el contenido de esta carpeta** como
raíz de su repositorio frontend: `package.json`, `src/`, `public/`, `Dockerfile`,
`nginx.conf`, `compose.yaml` y documentación. No incluya la carpeta backend.
Se entregan fuentes y lockfile, sin dependencias instaladas ni secretos.

1. Siga [Arranque EV3](documentation/ARRANQUE_EV3.md): inicie primero el backend
   desde su propio repositorio. Su Compose crea la red Docker compartida.
2. Desde este repositorio, ejecute `docker compose up -d --build --wait` y abra
   `http://localhost:8080`. Alternativamente, para desarrollar con las API disponibles:

   ```bash
   npm ci
   npm run dev
   ```

   Vite usa `http://127.0.0.1:5173` y su proxy. No alterne hostname durante una
   sesión. Iniciar React sin las API no ofrece una tienda funcional.
3. Consulte el [manual EV3](documentation/MANUAL_USUARIO_EV3.md) por rol.
   Las cuentas ficticias se generan localmente según la guía de arranque.

Para compilar y previsualizar (con las API disponibles y sin dev simultáneo):

```bash
npm run build
npm run preview
```

Preview usa el mismo puerto estricto y proxy que dev. No acredita despliegue
productivo; las rutas React necesitan fallback SPA en el servidor web.

## Pruebas y límites

Jasmine define los casos, Karma los ejecuta en Chrome Headless y React Testing
Library opera el DOM. Vite sirve y compila; no es Vitest. Con Chrome instalado,
adapte `CHROME_BIN` a su ejecutable local:

```bash
CHROME_BIN=/usr/bin/google-chrome npm test -- --single-run
CHROME_BIN=/usr/bin/google-chrome npm run test:coverage
```

En PowerShell configure primero `$env:CHROME_BIN` con la ruta local de Chrome.
La cobertura se genera en `coverage/`; no se entrega preinstalada.

Resultados EV3 previamente registrados: **182/182** con HTTP simulado, build de
89 módulos y E2E limitado **10/10** con API real. No se reejecutaron para esta
corrección documental ni desde la carpeta de entrega. El E2E aislado no cubre
CRUD completo, toda la matriz de permisos ni expiración. Consulte el
[estado de integración](documentation/INTEGRACION_ESTADO_EV3.md) para procedencia.

JWT vive solo en memoria; renovación y propiedad invitada usan cookies protegidas.
El servidor decide stock, precios y totales. Los pagos son simulados: no use
información personal ni tarjetas reales. HTTP local no es seguridad productiva.

## Documentación

- [ERS](documentation/ERS.md), [contrato API](documentation/CONTRATO_API.md) y
  [conexión con los servicios](documentation/ARRANQUE_EV3.md).
- [Manual con 16 capturas](documentation/MANUAL_USUARIO_EV3.md) y
  [galería](documentation/capturas-ev3/README.md), con límites visuales explícitos.
- [Testing](documentation/COBERTURA_TESTING.md) y
  [presentación](documentation/GUIA_PRESENTACION.md): separan antecedentes históricos
  de instrucciones EV3; no atribuya sus métricas históricas a la aplicación actual.

Equipo: Joakin Leiva, Cesar Corvalan y Alejandro Meza. URL pública pendiente;
no se declara publicación ni certificación de la copia entregada.
