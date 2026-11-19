import { StrictMode, useState } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { ProveedorApi } from '../src/contexts/ContextoApi.jsx';
import { ProveedorUsuarios } from '../src/contexts/ContextoUsuarios.jsx';
import { ProveedorProductos } from '../src/contexts/ContextoProductos.jsx';
import { ProveedorCarrito } from '../src/contexts/ContextoCarrito.jsx';
import { ProveedorCompra } from '../src/contexts/ContextoCompra.jsx';
import { useUsuarios } from '../src/hooks/useUsuarios.js';
import { useProductos } from '../src/hooks/useProductos.js';
import { useCarrito } from '../src/hooks/useCarrito.js';
import { useCompra } from '../src/hooks/useCompra.js';
import { crearClienteApi } from '../src/services/clienteApi.js';
import {
  claveUsuarios, claveSesion, claveProductos, claveCarrito
} from '../src/services/almacenamientoLocal.js';

// Integración de hooks con HTTP simulado: no es una prueba E2E ni del servidor.
const producto = {
  id: '10000000-0000-4000-8000-000000000001', nombre: 'Arroz remoto',
  categoria: 'Despensa', descripcion: 'Producto ficticio', emoji: '🍚', precio: 2000,
  stockDisponible: 20
};
const clienteServidor = {
  id: '20000000-0000-4000-8000-000000000001', nombre: 'Cliente Prueba',
  correo: 'cliente.prueba@gmail.com', rol: 'cliente'
};
const administrador = { ...clienteServidor, rol: 'administrador' };
const vendedor = { ...clienteServidor, id: '20000000-0000-4000-8000-000000000002', rol: 'vendedor' };
const destinatario = {
  nombre: 'Persona Prueba', correo: 'persona.prueba@gmail.com', rut: '12.345.678-5',
  telefono: '+56912345678', direccion: 'Calle Ficticia 123', comuna: 'Santiago',
  entrega: 'Despacho a domicilio'
};
const credenciales = { correo: clienteServidor.correo, contrasena: 'ClaveFicticia123' };
const errorDependencia = { codigo: 'DEPENDENCIA_NO_DISPONIBLE', mensaje: 'Intenta nuevamente.', erroresCampos: {} };
const anonimo = { codigo: 'NO_AUTENTICADO', mensaje: 'Sin sesión.', erroresCampos: {} };

function respuesta(datos, estado = 200) {
  return { ok: estado >= 200 && estado < 300, status: estado, json: async () => datos };
}
function acceso(usuario) {
  return respuesta({ tokenAcceso: `jwt-ficticio-${usuario.id}`, expiraEn: 600, usuario });
}
function carrito(cantidad = 1) {
  const subtotal = producto.precio * cantidad;
  const envio = cantidad > 0 && subtotal < 25000 ? 2990 : 0;
  return {
    articulos: cantidad ? [{
      productoId: producto.id, nombre: producto.nombre, categoria: producto.categoria,
      descripcion: producto.descripcion, emoji: producto.emoji,
      precioUnitario: producto.precio, cantidad, total: subtotal
    }] : [], subtotal, envio, total: subtotal + envio
  };
}
function ordenServidor(metodoPago, tipo) {
  return {
    id: '30000000-0000-4000-8000-000000000001', numeroBoleta: 'BOL-2026-000001',
    usuarioId: null, estado: 'CONFIRMADA', fechaCreacion: '2026-06-01T12:00:00Z',
    destinatario: {
      nombre: destinatario.nombre, rut: destinatario.rut,
      correo: destinatario.correo, telefono: destinatario.telefono
    },
    entrega: tipo === 'retiro' ? { tipo } : { tipo, direccion: destinatario.direccion, comuna: destinatario.comuna },
    metodoPago, ...carrito(),
    // La reserva puede cotizar distinto al catálogo mostrado; manda la instantánea.
    articulos: carrito().articulos.map(articulo => ({ ...articulo, precioUnitario: 1750, total: 1750 })),
    subtotal: 1750, total: 4740
  };
}

let consumidor;
let ejecutar;
let rutas;
let solicitudes;
let inesperadas;
let liberaciones;
let cliente;

function ConsumidorPublico() {
  const usuarios = useUsuarios();
  const productos = useProductos();
  const carritoActual = useCarrito();
  const compra = useCompra();
  const [error, establecerError] = useState('');
  consumidor = { usuarios, productos, carrito: carritoActual, compra };
  ejecutar = async function ejecutarAccion(accion) {
    establecerError('');
    try {
      return await accion();
    } catch (fallo) {
      establecerError(fallo.message);
      return undefined;
    }
  };
  return <>
    <output data-testid="listo">{String(usuarios.listo)}</output>
    <output data-testid="identidad">{JSON.stringify(usuarios.usuarioActual)}</output>
    <output data-testid="usuarios">{JSON.stringify(usuarios.usuarios)}</output>
    <output data-testid="productos">{JSON.stringify(productos.productos)}</output>
    <output data-testid="carrito">{JSON.stringify(carritoActual.lineasCarrito)}</output>
    <output data-testid="orden">{JSON.stringify(compra.ultimaOrden)}</output>
    <output data-testid="borrador">{JSON.stringify(compra.borrador)}</output>
    <p role="alert">{error}</p>
  </>;
}
function montar(estricto = false) {
  const arbol = <ProveedorApi cliente={cliente}>
    <ProveedorUsuarios><ProveedorProductos><ProveedorCarrito><ProveedorCompra>
      <ConsumidorPublico />
    </ProveedorCompra></ProveedorCarrito></ProveedorProductos></ProveedorUsuarios>
  </ProveedorApi>;
  return render(estricto ? <StrictMode>{arbol}</StrictMode> : arbol);
}
function leer(nombre) {
  return JSON.parse(screen.getByTestId(nombre).textContent);
}
function llamadas(metodo, ruta) {
  return solicitudes.filter(solicitud => solicitud.metodo === metodo && solicitud.ruta === ruta);
}
function esperar(comprobar) {
  return waitFor(() => {
    // Jasmine registra expect fallidos pero no lanza: RTL necesita una excepción
    // para reintentar, y así no se confunde un render pendiente con un fallo real.
    if (!comprobar()) throw new Error('La condición pública esperada aún no se cumple.');
  }, { timeout: 800, interval: 10 });
}
async function listo() {
  await esperar(() => screen.getByTestId('listo').textContent === 'true');
}
async function actuar(accion) {
  await act(async () => { await ejecutar(accion); });
}
function diferir() {
  let resolver;
  const promesa = new Promise(resolve => { resolver = resolve; });
  // Incluso si una aserción falla, ninguna petición queda pendiente al desmontar.
  liberaciones.push(() => resolver(respuesta(carrito())));
  return { promesa, resolver };
}
async function esperarCarrito() {
  await esperar(() => llamadas('GET', '/api/compras/carrito').length > 0);
  await esperar(() => {
    const lineas = leer('carrito');
    return lineas.length === 1 && lineas[0].producto.id === producto.id &&
      lineas[0].producto.stockDisponible === producto.stockDisponible && lineas[0].cantidad === 1;
  });
  expect(leer('carrito')).toEqual([{ producto, cantidad: 1 }]);
}

describe('Consumidores públicos de contextos con cliente HTTP inyectado', function () {
beforeEach(function prepararHttpSimulado() {
  localStorage.clear();
  // Evitar derivación de semillas: lista vacía válida, no un stub del proveedor.
  localStorage.setItem(claveUsuarios, '[]');
  solicitudes = [];
  inesperadas = [];
  liberaciones = [];
  rutas = new Map([
    ['POST /api/usuarios/autenticacion/renovar', () => respuesta(anonimo, 401)],
    ['POST /api/usuarios/autenticacion/login', () => acceso(clienteServidor)],
    ['POST /api/usuarios/autenticacion/salir', () => respuesta(undefined, 204)],
    ['GET /api/usuarios/usuarios', () => respuesta([])],
    ['GET /api/catalogo/productos', () => respuesta([producto])],
    ['GET /api/catalogo/categorias', () => respuesta([{ id: 'categoria-despensa', nombre: 'Despensa' }])],
    ['POST /api/compras/sesiones-invitadas', () => respuesta(undefined, 204)],
    ['GET /api/compras/carrito', () => respuesta(carrito())],
    ['GET /api/compras/compras', () => respuesta([])]
  ]);
  spyOn(globalThis, 'fetch').and.callFake(() => {
    inesperadas.push('fetch global: debe usarse el cliente inyectado');
    return Promise.reject(new Error('Red real prohibida'));
  });
  cliente = crearClienteApi({ fetch: async (ruta, opciones) => {
    const solicitud = {
      ruta, metodo: opciones.method, cabeceras: opciones.headers,
      credenciales: opciones.credentials,
      cuerpo: opciones.body === undefined ? undefined : JSON.parse(opciones.body)
    };
    solicitudes.push(solicitud);
    const manejar = rutas.get(`${solicitud.metodo} ${ruta}`);
    if (!manejar) {
      inesperadas.push(`${solicitud.metodo} ${ruta}`);
      return respuesta({ codigo: 'RUTA_INESPERADA', mensaje: 'Ruta no preparada.', erroresCampos: {} }, 500);
    }
    return manejar(solicitud);
  } });
});
afterEach(async function cerrarHttpSimulado() {
  await act(async () => { liberaciones.forEach(liberar => liberar()); });
  cleanup();
  expect(inesperadas).toEqual([]);
  localStorage.clear();
});

  it('restaura obtenerSesion al montar en StrictMode e ignora autoridad de roles locales', async function () {
    localStorage.setItem(claveUsuarios, JSON.stringify([{
      ...administrador, rut: '', telefono: '', comuna: '',
      credencial: { algoritmo: 'PBKDF2-SHA-256', iteraciones: 100000, sal: 'ab'.repeat(16), resumen: 'cd'.repeat(32) }
    }]));
    localStorage.setItem(claveSesion, JSON.stringify({ usuarioId: administrador.id, rol: 'administrador' }));
    rutas.set('POST /api/usuarios/autenticacion/renovar', () => acceso(clienteServidor));
    const restaurar = spyOn(cliente, 'obtenerSesion').and.callThrough();
    montar(true);
    await listo();
    await esperar(() => restaurar.calls.count() > 0);
    expect(llamadas('POST', '/api/usuarios/autenticacion/renovar').length).toBeGreaterThan(0);
    await esperar(() => leer('identidad')?.id === clienteServidor.id && leer('identidad')?.rol === 'cliente');
    expect(leer('identidad')).toEqual(clienteServidor);
  });

  it('espera la identidad del login remoto antes de publicarla', async function () {
    const pendiente = diferir();
    rutas.set('POST /api/usuarios/autenticacion/login', () => pendiente.promesa);
    montar();
    await listo();
    let operacion;
    act(() => { operacion = ejecutar(() => consumidor.usuarios.iniciarSesion(credenciales)); });
    await esperar(() => llamadas('POST', '/api/usuarios/autenticacion/login').length === 1);
    expect(leer('identidad')).toBeNull();
    await act(async () => { pendiente.resolver(acceso(clienteServidor)); await operacion; });
    expect(leer('identidad')).toEqual(clienteServidor);
  });

  it('administra crear, editar y eliminar vendedor usando DTO e identificador del backend', async function () {
    rutas.set('POST /api/usuarios/autenticacion/renovar', () => acceso(administrador));
    let cuentasServidor = [];
    rutas.set('GET /api/usuarios/usuarios', () => respuesta(cuentasServidor));
    rutas.set('POST /api/usuarios/usuarios', () => {
      cuentasServidor = [vendedor];
      return respuesta(vendedor, 201);
    });
    const editado = { ...vendedor, nombre: 'Vendedor Editado' };
    rutas.set(`PUT /api/usuarios/usuarios/${vendedor.id}`, () => {
      cuentasServidor = [editado];
      return respuesta(editado);
    });
    rutas.set(`DELETE /api/usuarios/usuarios/${vendedor.id}`, () => {
      cuentasServidor = [];
      return respuesta(undefined, 204);
    });
    montar();
    await listo();
    await actuar(() => consumidor.usuarios.guardarUsuario({ ...vendedor, contrasena: 'ClaveFicticia123' }));
    expect(llamadas('POST', '/api/usuarios/usuarios').map(s => s.cuerpo.rol)).toEqual(['vendedor']);
    expect(leer('usuarios')).toContain(vendedor);
    await actuar(() => consumidor.usuarios.guardarUsuario(editado, vendedor.id));
    expect(llamadas('PUT', `/api/usuarios/usuarios/${vendedor.id}`).length).toBe(1);
    expect(leer('usuarios')).toContain(editado);
    await actuar(() => consumidor.usuarios.eliminarUsuario(vendedor.id));
    expect(llamadas('DELETE', `/api/usuarios/usuarios/${vendedor.id}`).length).toBe(1);
    expect(leer('usuarios')).not.toContain(editado);
  });

  it('publica exclusivamente el catálogo GET aunque exista un catálogo local contradictorio', async function () {
    localStorage.setItem(claveProductos, JSON.stringify([{ ...producto, id: 1, nombre: 'Caché obsoleta', precio: 1 }]));
    montar();
    await esperar(() => llamadas('GET', '/api/catalogo/productos').length > 0);
    await esperar(() => leer('productos').length === 1 && leer('productos')[0].id === producto.id);
    expect(leer('productos')).toEqual([producto]);
  });

  it('crea sesión invitada 204 y carga su carrito sin confiar en cantidades locales', async function () {
    localStorage.setItem(claveCarrito, JSON.stringify([{ id: 1, cantidad: 99 }]));
    montar();
    await listo();
    await esperarCarrito();
    expect(llamadas('POST', '/api/compras/sesiones-invitadas').length).toBeGreaterThan(0);
    const creacion = solicitudes.findIndex(s => s.ruta === '/api/compras/sesiones-invitadas');
    const lectura = solicitudes.findIndex(s => s.ruta === '/api/compras/carrito');
    expect(creacion).toBeLessThan(lectura);
    expect(solicitudes[lectura].credenciales).toBe('include');
    expect(solicitudes[lectura].cabeceras.Authorization).toBeUndefined();
  });

  it('PUT fija cantidad absoluta y no publica cambios antes del éxito remoto', async function () {
    const pendiente = diferir();
    rutas.set(`PUT /api/compras/carrito/articulos/${producto.id}`, async () => {
      const resultado = await pendiente.promesa;
      rutas.set('GET /api/compras/carrito', () => respuesta(carrito(4)));
      return resultado;
    });
    montar();
    await esperarCarrito();
    let operacion;
    act(() => { operacion = ejecutar(() => consumidor.carrito.cambiarCantidad(producto.id, 4)); });
    await esperar(() => llamadas('PUT', `/api/compras/carrito/articulos/${producto.id}`).length === 1);
    expect(llamadas('PUT', `/api/compras/carrito/articulos/${producto.id}`)[0].cuerpo).toEqual({ cantidad: 4 });
    expect(leer('carrito')[0].cantidad).toBe(1);
    await act(async () => { pendiente.resolver(respuesta(carrito(4))); await operacion; });
    expect(leer('carrito')[0].cantidad).toBe(4);
  });

  it('conserva el carrito observable y comunica el error de cantidad ante 503', async function () {
    rutas.set(`PUT /api/compras/carrito/articulos/${producto.id}`, () => respuesta(errorDependencia, 503));
    montar();
    await esperarCarrito();
    const anterior = leer('carrito');
    await actuar(() => consumidor.carrito.cambiarCantidad(producto.id, 4));
    expect(llamadas('PUT', `/api/compras/carrito/articulos/${producto.id}`).length).toBe(1);
    expect(leer('carrito')).toEqual(anterior);
    expect(screen.getByRole('alert').textContent).toContain(errorDependencia.mensaje);
  });

  [
    ['Tarjeta de crédito/débito', 'tarjeta', 'Despacho a domicilio', 'domicilio'],
    ['Transferencia bancaria', 'transferencia', 'Retiro en tienda', 'retiro'],
    ['Pago en tienda', 'tienda', 'Despacho a domicilio', 'domicilio']
  ].forEach(([etiqueta, metodo, entrega, tipo]) => {
    it(`compra invitada ${metodo}/${tipo}: reintenta 503 con igual clave y adapta la boleta del servidor`, async function () {
      const orden = ordenServidor(metodo, tipo);
      let intentos = 0;
      rutas.set('POST /api/compras/compras', () => {
        intentos += 1;
        if (intentos === 1) return respuesta(errorDependencia, 503);
        rutas.set('GET /api/compras/carrito', () => respuesta(carrito(0)));
        return respuesta(orden, 201);
      });
      montar();
      await listo();
      await esperarCarrito();
      await actuar(() => consumidor.compra.prepararCompra({ ...destinatario, entrega }));
      const pago = { metodo: etiqueta, numeroTarjeta: '4111111111111111', vencimiento: '12/99', cvv: '123' };
      await actuar(() => consumidor.compra.confirmarCompra(pago));
      expect(llamadas('POST', '/api/compras/compras').length).toBe(1);
      expect(leer('orden')).toBeNull();
      expect(leer('borrador')).not.toBeNull();
      expect(leer('carrito')[0].cantidad).toBe(1);
      expect(screen.getByRole('alert').textContent).toContain(errorDependencia.mensaje);
      await actuar(() => consumidor.compra.confirmarCompra(pago));
      const compras = llamadas('POST', '/api/compras/compras');
      expect(compras.length).toBe(2);
      expect(compras[0].cabeceras['Idempotency-Key']).toEqual(jasmine.any(String));
      expect(compras[0].cabeceras['Idempotency-Key'].length).toBeGreaterThan(0);
      expect(compras[1].cabeceras['Idempotency-Key']).toBe(compras[0].cabeceras['Idempotency-Key']);
      expect(compras[0].cuerpo).toEqual({ destinatario: orden.destinatario, entrega: orden.entrega, metodoPago: metodo });
      expect(compras[1].cuerpo).toEqual(compras[0].cuerpo);
      expect(compras[0].cabeceras.Authorization).toBeUndefined();
      const comprobante = leer('orden');
      expect(comprobante.id).toBe(orden.id);
      expect(comprobante.numeroBoleta).toBe(orden.numeroBoleta);
      expect(comprobante.fecha).toBe(orden.fechaCreacion);
      expect(comprobante.metodo).toBe(etiqueta);
      expect(comprobante.simulada).toBeTrue();
      expect(comprobante.elementos).toEqual([{ id: producto.id, nombre: producto.nombre, precio: 1750, cantidad: 1 }]);
      expect(comprobante.totales).toEqual({ subtotal: 1750, envio: 2990, total: 4740 });
      await esperar(() => leer('carrito').length === 0);
      expect(leer('carrito')).toEqual([]);
    });
  });

  it('salir y cambiar cuenta descarta datos privados y respuestas tardías del propietario anterior', async function () {
    rutas.set('POST /api/usuarios/autenticacion/renovar', () => acceso(clienteServidor));
    montar();
    await listo();
    await esperarCarrito();
    await actuar(() => consumidor.compra.prepararCompra(destinatario));
    const pendiente = diferir();
    rutas.set(`PUT /api/compras/carrito/articulos/${producto.id}`, () => pendiente.promesa);
    let operacion;
    act(() => { operacion = ejecutar(() => consumidor.carrito.cambiarCantidad(producto.id, 8)); });
    await esperar(() => llamadas('PUT', `/api/compras/carrito/articulos/${producto.id}`).length === 1);
    rutas.set('GET /api/compras/carrito', () => respuesta(carrito(0)));
    await actuar(() => consumidor.usuarios.cerrarSesion());
    expect(llamadas('POST', '/api/usuarios/autenticacion/salir').length).toBe(1);
    expect(leer('identidad')).toBeNull();
    expect(leer('carrito')).toEqual([]);
    expect(leer('borrador')).toBeNull();
    expect(leer('orden')).toBeNull();
    const otraCuenta = { ...clienteServidor, id: '20000000-0000-4000-8000-000000000003' };
    rutas.set('POST /api/usuarios/autenticacion/login', () => acceso(otraCuenta));
    await actuar(() => consumidor.usuarios.iniciarSesion(credenciales));
    await act(async () => { pendiente.resolver(respuesta(carrito(8))); await operacion; });
    expect(leer('identidad')).toEqual(otraCuenta);
    expect(leer('carrito')).toEqual([]);
    expect(leer('orden')).toBeNull();
  });

  it('vendedor conserva identidad y catálogo pero no puede mutar carrito ni crear compras', async function () {
    rutas.set('POST /api/usuarios/autenticacion/renovar', () => acceso(vendedor));
    montar();
    await listo();
    await esperar(() => leer('identidad')?.id === vendedor.id && leer('identidad')?.rol === 'vendedor');
    await esperar(() => leer('productos').length === 1 && leer('productos')[0].id === producto.id);
    expect(leer('identidad')).toEqual(vendedor);
    expect(leer('productos')).toEqual([producto]);
    await actuar(() => consumidor.carrito.agregarProducto(producto.id));
    await actuar(() => consumidor.carrito.cambiarCantidad(producto.id, 2));
    await actuar(() => consumidor.carrito.eliminarProducto(producto.id));
    await actuar(() => consumidor.carrito.vaciarCarrito());
    await actuar(() => consumidor.compra.prepararCompra(destinatario));
    await actuar(() => consumidor.compra.confirmarCompra({ metodo: 'Pago en tienda' }));
    expect(solicitudes.filter(s => s.ruta.startsWith('/api/compras/') && s.metodo !== 'GET')).toEqual([]);
    expect(leer('carrito')).toEqual([]);
    expect(leer('orden')).toBeNull();
  });
});
