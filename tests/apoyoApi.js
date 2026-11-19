import { crearClienteApi } from '../src/services/clienteApi.js';
import { productosIniciales } from '../src/data/productosIniciales.js';
import { normalizarCorreo, validarRegistro } from '../src/utils/validarFormularios.js';
import { validarProducto, validarUsuarioAdministrativo, validarCambioAdministrador } from '../src/utils/validarAdministracion.js';
import { validarDestinatario } from '../src/utils/validarCompra.js';

export const cuentasPrueba = {
  cliente: { id: '20000000-0000-4000-8000-000000000001', nombre: 'Cliente Demo', correo: 'cliente@gmail.com', rol: 'cliente' },
  administrador: { id: '20000000-0000-4000-8000-000000000002', nombre: 'Administración Demo', correo: 'admin@duoc.cl', rol: 'administrador' },
  vendedor: { id: '20000000-0000-4000-8000-000000000003', nombre: 'Vendedor Prueba', correo: 'vendedor@duoc.cl', rol: 'vendedor' }
};
export const idProductoPrueba = numero => `10000000-0000-4000-8000-${String(numero).padStart(12, '0')}`;
export const productosPrueba = productosIniciales.map(producto => ({
  ...producto, id: idProductoPrueba(producto.id), stockDisponible: 10000
})); // Stock ficticio explícito SOLO para pruebas; no es una semilla de producción.

export function crearApiPruebas({ usuarioInicial = null, productos = productosPrueba, articulos = [], ordenes = [] } = {}) {
  let sesion = usuarioInicial;
  const cuentas = [cuentasPrueba.cliente, cuentasPrueba.administrador];
  if (usuarioInicial && !cuentas.some(cuenta => cuenta.id === usuarioInicial.id)) cuentas.push(usuarioInicial);
  const contrasenas = new Map([
    [cuentasPrueba.cliente.id, 'ClienteDemo123'], [cuentasPrueba.administrador.id, 'AdminDemo123'],
    [cuentasPrueba.vendedor.id, 'VendedorDemo123']
  ]);
  let catalogo = structuredClone(productos);
  const categorias = [...new Set([...catalogo.map(producto => producto.categoria), 'Panadería'])]
    .map((nombre, indice) => ({ id: `categoria-${indice}`, nombre }));
  const tokens = new Map();
  const carritos = new Map();
  const compras = structuredClone(ordenes);
  const idempotencias = new Map();
  const solicitudes = [];
  const rutasInesperadas = [];
  const fallos = new Map();
  const pausas = new Map();
  const liberaciones = [];
  let invitado = false;
  const propietarioInicial = usuarioInicial?.id ?? 'invitado-prueba';
  carritos.set(propietarioInicial, articulos.map(articulo => ({
    productoId: String(articulo.id).length < 12 ? idProductoPrueba(articulo.id) : articulo.id, cantidad: articulo.cantidad
  })));
  function responder(datos, estado = 200) {
    const instantanea = structuredClone(datos);
    return { ok: estado >= 200 && estado < 300, status: estado, json: async () => structuredClone(instantanea) };
  }
  function error(estado, mensaje, erroresCampos = {}) {
    return responder({ codigo: estado === 503 ? 'DEPENDENCIA_NO_DISPONIBLE' : 'VALIDACION', mensaje, erroresCampos }, estado);
  }
  function acceso(usuario) {
    const token = `token-prueba-${usuario.id}`;
    tokens.set(token, usuario);
    return responder({ tokenAcceso: token, expiraEn: 600, usuario });
  }
  function cotizar(propietario) {
    const lineas = (carritos.get(propietario) ?? []).flatMap(linea => {
      const producto = catalogo.find(elemento => elemento.id === linea.productoId);
      return producto ? [{ productoId: producto.id, nombre: producto.nombre, categoria: producto.categoria,
        descripcion: producto.descripcion, emoji: producto.emoji, precioUnitario: producto.precio,
        cantidad: linea.cantidad, total: producto.precio * linea.cantidad }] : [];
    });
    const subtotal = lineas.reduce((suma, linea) => suma + linea.total, 0);
    const envio = subtotal > 0 && subtotal < 25000 ? 2990 : 0;
    return { articulos: lineas, subtotal, envio, total: subtotal + envio };
  }
  async function fetchSimulado(ruta, opciones) {
    const clave = `${opciones.method} ${ruta}`;
    let cuerpo;
    try { cuerpo = opciones.body === undefined ? undefined : JSON.parse(opciones.body); }
    catch { return error(400, 'JSON inválido.'); }
    solicitudes.push({ ruta, metodo: opciones.method, cuerpo, cabeceras: { ...opciones.headers } });
    if (pausas.has(clave)) {
      const promesa = pausas.get(clave);
      pausas.delete(clave);
      await promesa;
    }
    if (fallos.has(clave)) {
      const fallo = fallos.get(clave);
      fallos.delete(clave);
      return error(fallo.estado, fallo.mensaje);
    }
    const autorizado = tokens.get(opciones.headers.Authorization?.replace(/^Bearer /, ''));
    const propietario = autorizado?.id ?? (invitado ? 'invitado-prueba' : null);
    const admin = autorizado?.rol === 'administrador';
    if (clave === 'POST /api/usuarios/autenticacion/renovar') return sesion ? acceso(sesion) : error(401, 'Sin sesión.');
    if (clave === 'POST /api/usuarios/autenticacion/login') {
      const usuario = cuentas.find(cuenta => cuenta.correo === normalizarCorreo(cuerpo.correo) && contrasenas.get(cuenta.id) === cuerpo.contrasena);
      if (!usuario) return error(401, 'Correo o contraseña incorrectos.');
      sesion = usuario;
      return acceso(usuario);
    }
    if (clave === 'POST /api/usuarios/autenticacion/salir') {
      sesion = null;
      tokens.clear();
      return responder(undefined, 204);
    }
    if (clave === 'POST /api/usuarios/autenticacion/registro') {
      const errores = validarRegistro(cuerpo);
      if ('rol' in cuerpo || Object.keys(errores).length) return error(400, 'Revisa los campos del registro.', errores);
      if (cuentas.some(cuenta => cuenta.correo === normalizarCorreo(cuerpo.correo))) return error(409, 'Ya existe una cuenta con ese correo.', { correo: 'Ya existe una cuenta con ese correo.' });
      const usuario = { id: crypto.randomUUID(), nombre: cuerpo.nombre.trim(), correo: normalizarCorreo(cuerpo.correo), rol: 'cliente' };
      cuentas.push(usuario);
      contrasenas.set(usuario.id, cuerpo.contrasena);
      return responder(usuario, 201);
    }
    if (/^\/api\/usuarios\/usuarios(?:\/[^/]+)?$/.test(ruta) &&
        (ruta === '/api/usuarios/usuarios' ? ['GET', 'POST'] : ['GET', 'PUT', 'DELETE']).includes(opciones.method)) {
      if (!admin) return error(403, 'Solo un administrador puede modificar estos datos.');
      const id = ruta.split('/')[4];
      const objetivo = cuentas.find(cuenta => cuenta.id === id);
      if (opciones.method === 'GET') return id ? objetivo ? responder(objetivo) : error(404, 'El usuario ya no existe.') : responder(cuentas);
      if (id && !objetivo) return error(404, 'El usuario ya no existe.');
      if (opciones.method === 'DELETE' || opciones.method === 'PUT') {
        const proteccion = validarCambioAdministrador(cuentas, autorizado, objetivo, cuerpo?.rol, opciones.method === 'DELETE');
        if (proteccion) return error(409, proteccion);
      }
      if (opciones.method === 'DELETE') {
        cuentas.splice(cuentas.indexOf(objetivo), 1);
        contrasenas.delete(id);
        return responder(undefined, 204);
      }
      if (['POST', 'PUT'].includes(opciones.method)) {
        const errores = validarUsuarioAdministrativo(cuerpo, cuentas, id);
        if (Object.keys(errores).length) return error(errores.correo?.includes('existe') ? 409 : 400, Object.values(errores)[0], errores);
        const usuario = { id: id ?? crypto.randomUUID(), nombre: cuerpo.nombre.trim(), correo: normalizarCorreo(cuerpo.correo), rol: cuerpo.rol };
        if (id) cuentas.splice(cuentas.indexOf(objetivo), 1, usuario); else cuentas.push(usuario);
        if (cuerpo.contrasena) contrasenas.set(usuario.id, cuerpo.contrasena);
        if (sesion?.id === usuario.id) sesion = usuario;
        return responder(usuario, id ? 200 : 201);
      }
    }
    if (clave === 'GET /api/catalogo/categorias') return responder(categorias);
    if (clave === 'GET /api/catalogo/productos') return responder(catalogo);
    if (/^\/api\/catalogo\/productos(?:\/[^/]+(?:\/stock)?)?$/.test(ruta) &&
        (ruta === '/api/catalogo/productos' ? ['POST'] : ruta.endsWith('/stock') ? ['PUT'] : ['GET', 'PUT', 'DELETE']).includes(opciones.method)) {
      const id = ruta.split('/')[4];
      const producto = catalogo.find(elemento => elemento.id === id);
      if (opciones.method === 'GET') return producto ? responder(producto) : error(404, 'El producto ya no existe.');
      if (!admin) return error(403, 'Solo un administrador puede modificar estos datos.');
      if (id && !producto) return error(404, 'El producto ya no existe.');
      if (opciones.method === 'DELETE') { catalogo = catalogo.filter(elemento => elemento.id !== id); return responder(undefined, 204); }
      if (opciones.method === 'PUT' && ruta.endsWith('/stock')) {
        if (!Number.isSafeInteger(cuerpo.stockDisponible) || cuerpo.stockDisponible < 0) return error(400, 'Stock inválido.');
        Object.assign(producto, cuerpo);
        return responder(producto);
      }
      if (['POST', 'PUT'].includes(opciones.method)) {
        const errores = validarProducto(cuerpo);
        if (!categorias.some(categoria => categoria.nombre === cuerpo.categoria)) errores.categoria = 'Categoría desconocida.';
        if (!id && (!Number.isSafeInteger(cuerpo.stockDisponible) || cuerpo.stockDisponible < 0)) errores.stockDisponible = 'Indica stock explícito.';
        if (Object.keys(errores).length) return error(400, Object.values(errores)[0], errores);
        const nuevo = { ...cuerpo, id: id ?? crypto.randomUUID(), stockDisponible: id ? producto.stockDisponible : cuerpo.stockDisponible };
        if (id) Object.assign(producto, nuevo); else catalogo.push(nuevo);
        return responder(nuevo, id ? 200 : 201);
      }
    }
    if (clave === 'POST /api/compras/sesiones-invitadas') { invitado = true; return responder(undefined, 204); }
    if (ruta.startsWith('/api/compras/')) {
      if (!propietario) return error(401, 'Sin sesión de compras.');
      if (ruta.includes('/carrito') && autorizado?.rol === 'vendedor') return error(403, 'El vendedor no tiene carrito.');
      if (clave === 'GET /api/compras/carrito') return responder(cotizar(propietario));
      if (clave === 'DELETE /api/compras/carrito') { carritos.set(propietario, []); return responder(undefined, 204); }
      if (/^\/api\/compras\/carrito\/articulos\/[^/]+$/.test(ruta) && ['PUT', 'DELETE'].includes(opciones.method)) {
        const id = ruta.split('/')[5];
        const actuales = carritos.get(propietario) ?? [];
        if (opciones.method === 'DELETE') { carritos.set(propietario, actuales.filter(linea => linea.productoId !== id)); return responder(undefined, 204); }
        if (opciones.method === 'PUT') {
          if (!Number.isSafeInteger(cuerpo.cantidad) || cuerpo.cantidad <= 0 || !catalogo.some(producto => producto.id === id)) return error(400, 'Cantidad o producto inválido.');
          carritos.set(propietario, [...actuales.filter(linea => linea.productoId !== id), { productoId: id, cantidad: cuerpo.cantidad }]);
          return responder(cotizar(propietario));
        }
      }
      if (clave === 'GET /api/compras/compras') return responder(compras.filter(compra => admin || autorizado?.rol === 'vendedor' || compra.propietario === propietario).map(({ propietario: _propietario, ...compra }) => compra));
      if (opciones.method === 'GET' && /^\/api\/compras\/compras\/[^/]+$/.test(ruta)) {
        const compra = compras.find(elemento => elemento.id === ruta.split('/')[4] && (admin || autorizado?.rol === 'vendedor' || elemento.propietario === propietario));
        if (!compra) return error(404, 'Orden no encontrada.');
        const { propietario: _propietario, ...publica } = compra;
        return responder(publica);
      }
      if (clave === 'POST /api/compras/compras') {
        if (autorizado?.rol === 'vendedor') return error(403, 'El vendedor no puede comprar.');
        const claveCompra = `${propietario}:${opciones.headers['Idempotency-Key']}`;
        const anterior = idempotencias.get(claveCompra);
        if (anterior) return JSON.stringify(anterior.cuerpo) === JSON.stringify(cuerpo) ? responder(anterior.compra) : error(409, 'La clave tiene otro contenido.');
        const datos = { ...cuerpo.destinatario, ...cuerpo.entrega, entrega: cuerpo.entrega?.tipo === 'retiro' ? 'Retiro en tienda' : 'Despacho a domicilio' };
        if (Object.keys(cuerpo).sort().join(',') !== 'destinatario,entrega,metodoPago' || Object.keys(validarDestinatario(datos)).length || !['tarjeta', 'transferencia', 'tienda'].includes(cuerpo.metodoPago)) return error(400, 'Revisa los datos de compra.');
        const cotizacion = cotizar(propietario);
        if (!cotizacion.articulos.length) return error(409, 'El carrito está vacío.');
        const compra = { id: crypto.randomUUID(), numeroBoleta: `BOL-PRUEBA-${compras.length + 1}`, usuarioId: autorizado?.id ?? null,
          estado: 'CONFIRMADA', fechaCreacion: '2026-06-01T12:00:00Z', ...structuredClone(cuerpo), ...cotizacion };
        compras.push({ ...compra, propietario });
        idempotencias.set(claveCompra, { cuerpo: structuredClone(cuerpo), compra });
        carritos.set(propietario, []);
        return responder(compra, 201);
      }
    }
    rutasInesperadas.push(clave);
    return error(500, `Ruta no implementada en fixture: ${clave}`);
  }
  return {
    cliente: crearClienteApi({ fetch: fetchSimulado }), solicitudes, rutasInesperadas,
    nuevoCliente: () => crearClienteApi({ fetch: fetchSimulado }),
    fallarSiguiente(metodo, ruta, estado = 503, mensaje = 'Servicio no disponible.') { fallos.set(`${metodo} ${ruta}`, { estado, mensaje }); },
    demorarSiguiente(metodo, ruta) {
      let resolver;
      const promesa = new Promise(resolve => { resolver = resolve; });
      pausas.set(`${metodo} ${ruta}`, promesa);
      liberaciones.push(resolver);
      return resolver;
    },
    liberar: () => liberaciones.forEach(resolver => resolver())
  };
}
