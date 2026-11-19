import { sanearDestinatario } from '../utils/validarCompra.js';

export const pagosApi = {
  'Tarjeta de crédito/débito': 'tarjeta',
  'Transferencia bancaria': 'transferencia',
  'Pago en tienda': 'tienda'
};
const entregasApi = { 'Despacho a domicilio': 'domicilio', 'Retiro en tienda': 'retiro' };
const texto = valor => typeof valor === 'string' && valor.trim().length > 0;
const entero = valor => Number.isSafeInteger(valor) && valor >= 0;

function exigir(condicion) {
  if (!condicion) throw new Error('El servicio devolvió datos inválidos.');
}
export function rutaConId(ruta, identificador) {
  exigir(texto(identificador));
  return `${ruta}/${encodeURIComponent(identificador)}`;
}
export function adaptarUsuario(datos) {
  exigir(datos && ['id', 'nombre', 'correo'].every(campo => texto(datos[campo])) &&
    ['cliente', 'vendedor', 'administrador'].includes(datos.rol));
  return { id: datos.id, nombre: datos.nombre, correo: datos.correo, rol: datos.rol };
}
export function adaptarLista(datos, adaptar) {
  exigir(Array.isArray(datos));
  const lista = datos.map(adaptar);
  exigir(new Set(lista.map(elemento => elemento.id)).size === lista.length);
  return lista;
}
export function adaptarProducto(datos) {
  exigir(datos && ['id', 'nombre', 'categoria', 'descripcion', 'emoji'].every(campo => texto(datos[campo])) &&
    entero(datos.precio) && datos.precio > 0 && entero(datos.stockDisponible));
  return {
    id: datos.id, nombre: datos.nombre, categoria: datos.categoria,
    descripcion: datos.descripcion, emoji: datos.emoji,
    precio: datos.precio, stockDisponible: datos.stockDisponible
  };
}
function adaptarArticulo(datos) {
  exigir(datos && ['productoId', 'nombre', 'categoria', 'descripcion', 'emoji'].every(campo => texto(datos[campo])) &&
    entero(datos.precioUnitario) && datos.precioUnitario > 0 && entero(datos.cantidad) && datos.cantidad > 0 &&
    entero(datos.total) && datos.total === datos.precioUnitario * datos.cantidad);
  return {
    productoId: datos.productoId, nombre: datos.nombre, categoria: datos.categoria,
    descripcion: datos.descripcion, emoji: datos.emoji,
    precioUnitario: datos.precioUnitario, cantidad: datos.cantidad, total: datos.total
  };
}
export function adaptarCarrito(datos) {
  exigir(datos && Array.isArray(datos.articulos) && ['subtotal', 'envio', 'total'].every(campo => entero(datos[campo])));
  const articulos = datos.articulos.map(adaptarArticulo);
  const subtotal = articulos.reduce((suma, articulo) => suma + articulo.total, 0);
  exigir(new Set(articulos.map(articulo => articulo.productoId)).size === articulos.length &&
    Number.isSafeInteger(subtotal) && subtotal === datos.subtotal && datos.total === subtotal + datos.envio);
  // Se comprueba la forma; no se reemplaza la cotización del servidor por un cálculo local.
  return { articulos, subtotal: datos.subtotal, envio: datos.envio, total: datos.total };
}
export function obtenerLineasApi(carrito, productos) {
  return carrito.articulos.map(articulo => {
    const catalogado = productos.find(producto => producto.id === articulo.productoId);
    const producto = {
      id: articulo.productoId, nombre: articulo.nombre, categoria: articulo.categoria,
      descripcion: articulo.descripcion, emoji: articulo.emoji, precio: articulo.precioUnitario
    };
    if (catalogado) producto.stockDisponible = catalogado.stockDisponible;
    return { producto, cantidad: articulo.cantidad };
  });
}
export function huellaCarritoApi(lineas) {
  return JSON.stringify(lineas.map(({ producto, cantidad }) => ({
    id: producto.id, nombre: producto.nombre, precio: producto.precio, cantidad
  })).sort((primero, segundo) => primero.id.localeCompare(segundo.id)));
}
export function prepararDestinatarioApi(valores) {
  return sanearDestinatario(valores);
}
export function crearCuerpoCompra(destinatario, metodo) {
  const tipo = Object.hasOwn(entregasApi, destinatario.entrega) ? entregasApi[destinatario.entrega] : null;
  exigir(tipo && Object.hasOwn(pagosApi, metodo));
  return {
    destinatario: {
      nombre: destinatario.nombre, rut: destinatario.rut,
      correo: destinatario.correo, telefono: destinatario.telefono
    },
    entrega: tipo === 'retiro' ? { tipo } : {
      tipo, direccion: destinatario.direccion, comuna: destinatario.comuna
    },
    metodoPago: pagosApi[metodo]
  };
}
export function adaptarOrden(datos, borradorId) {
  exigir(datos && datos.estado === 'CONFIRMADA' && texto(datos.id) && texto(datos.numeroBoleta) &&
    texto(datos.fechaCreacion) && Number.isFinite(Date.parse(datos.fechaCreacion)) &&
    datos.destinatario && datos.entrega && ['domicilio', 'retiro'].includes(datos.entrega.tipo));
  const metodo = Object.keys(pagosApi).find(etiqueta => pagosApi[etiqueta] === datos.metodoPago);
  exigir(metodo && ['nombre', 'rut', 'correo', 'telefono'].every(campo => texto(datos.destinatario[campo])));
  if (datos.entrega.tipo === 'domicilio') exigir(texto(datos.entrega.direccion) && texto(datos.entrega.comuna));
  const carrito = adaptarCarrito(datos);
  exigir(carrito.articulos.length > 0);
  return {
    id: datos.id, numeroBoleta: datos.numeroBoleta, borradorId,
    fecha: datos.fechaCreacion, simulada: true, metodo,
    destinatario: {
      nombre: datos.destinatario.nombre, rut: datos.destinatario.rut,
      correo: datos.destinatario.correo, telefono: datos.destinatario.telefono,
      entrega: datos.entrega.tipo === 'retiro' ? 'Retiro en tienda' : 'Despacho a domicilio',
      direccion: datos.entrega.tipo === 'domicilio' ? datos.entrega.direccion : '',
      comuna: datos.entrega.tipo === 'domicilio' ? datos.entrega.comuna : ''
    },
    elementos: carrito.articulos.map(articulo => ({
      id: articulo.productoId, nombre: articulo.nombre,
      precio: articulo.precioUnitario, cantidad: articulo.cantidad
    })),
    totales: { subtotal: carrito.subtotal, envio: carrito.envio, total: carrito.total }
  };
}
