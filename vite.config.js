import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function destinoServidor(variable, puerto) {
  try {
    const destino = new URL(process.env[variable] || `http://localhost:${puerto}`);
    if (!['http:', 'https:'].includes(destino.protocol) || destino.username || destino.password
        || destino.pathname !== '/' || destino.search || destino.hash) {
      throw new Error('Origen inválido');
    }
    return destino.origin;
  } catch {
    throw new Error(`${variable} debe indicar un origen HTTP(S) sin credenciales ni ruta.`);
  }
}

function crearProxy() {
  return Object.fromEntries([
    ['usuarios', 8081, '/api/v1/autenticacion', '/api/usuarios/autenticacion'],
    ['catalogo', 8082],
    ['compras', 8083, '/api/v1', '/api/compras']
  ].map(([servicio, puerto, rutaCookie, rutaPublica]) => {
    const prefijo = `/api/${servicio}`;
    return [`^${prefijo}(?:/|$)`, {
      target: destinoServidor(`PROXY_${servicio.toUpperCase()}_URL`, puerto),
      changeOrigin: false,
      followRedirects: false,
      timeout: 60000,
      proxyTimeout: 60000,
      rewrite: (ruta) => ruta.replace(new RegExp(`^${prefijo}(?=/|$)`), '/api/v1'),
      ...(rutaCookie ? { cookiePathRewrite: { [rutaCookie]: rutaPublica } } : {})
    }];
  }));
}

function rechazarApiDesconocida(servidor) {
  servidor.middlewares.use((solicitud, respuesta, siguiente) => {
    const ruta = solicitud.url.split('?')[0];
    if (/^\/api(?:\/|$)/.test(ruta) && !/^\/api\/(usuarios|catalogo|compras)(?:\/|$)/.test(ruta)) {
      respuesta.statusCode = 404;
      respuesta.end();
      return;
    }
    siguiente();
  });
}

export default defineConfig({
  plugins: [react(), {
    name: 'rechazar-api-desconocida',
    configureServer: rechazarApiDesconocida,
    configurePreviewServer: rechazarApiDesconocida
  }],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: crearProxy() },
  preview: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: crearProxy() }
});
