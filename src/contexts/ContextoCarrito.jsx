import { createContext, useEffect, useRef, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { useProductos } from '../hooks/useProductos.js';
import { asegurarSesionInvitada } from './ContextoApi.jsx';
import { adaptarCarrito, obtenerLineasApi, rutaConId } from '../services/adaptarDatosApi.js';

export const ContextoCarrito = createContext(null);
const carritoVacio = () => ({ articulos: [], subtotal: 0, envio: 0, total: 0 });

export function ProveedorCarrito({ children }) {
  const api = useApi();
  const cuentas = useUsuarios();
  const { productos } = useProductos();
  const generacion = cuentas.generacionSesion;
  const actual = useRef({ generacion: -1, datos: carritoVacio(), listo: false, error: '' });
  const [estado, establecerEstado] = useState(actual.current);
  const activo = useRef(false);
  const revision = useRef(0);
  const cola = useRef(Promise.resolve());

  function publicar(datos) {
    actual.current = { ...actual.current, ...datos };
    establecerEstado(actual.current);
  }
  function capturar() {
    return { generacion, revision: revision.current };
  }
  function comprobar(turno) {
    cuentas.comprobarSesion(turno.generacion);
    if (!activo.current || turno.revision !== revision.current || actual.current.generacion !== turno.generacion) {
      throw new Error('El carrito cambió durante la operación.');
    }
    const sesion = cuentas.obtenerEstadoSesion();
    if (!sesion.listo || sesion.error) throw new Error('Espera a que se restablezca la sesión.');
    if (sesion.usuario?.rol === 'vendedor') throw new Error('El vendedor no puede modificar el carrito ni comprar.');
  }
  function registrarError(turno, error) {
    if (activo.current && turno.revision === revision.current &&
        turno.generacion === cuentas.obtenerEstadoSesion().generacion) publicar({ error: error.message });
  }
  async function leerCarrito(turno) {
    comprobar(turno);
    const datos = await api.solicitar('compras', '/carrito');
    comprobar(turno);
    const adaptado = adaptarCarrito(datos);
    publicar({ datos: adaptado, listo: true, error: '' });
    return adaptado;
  }
  async function refrescarCarrito() {
    const turno = capturar();
    try {
      // La lectura posterior a una compra espera las escrituras ya solicitadas;
      // no puede tapar con un GET anterior la cantidad aprobada por un PUT.
      if (actual.current.listo) return await encolar(lectura => leerCarrito(lectura));
      return await leerCarrito(turno);
    } catch (error) {
      registrarError(turno, error);
      throw error;
    }
  }

  useEffect(function cargarCarritoDelPropietario() {
    let cancelado = false;
    activo.current = true;
    revision.current += 1;
    cola.current = Promise.resolve();
    publicar({ generacion, datos: carritoVacio(), listo: false, error: '' });
    const turno = capturar();
    async function cargar() {
      if (!cuentas.listo || cuentas.errorInicializacion) return;
      if (cuentas.usuarioActual?.rol === 'vendedor') {
        publicar({ listo: true });
        return;
      }
      try {
        if (!cuentas.usuarioActual) await asegurarSesionInvitada(api);
        if (!cancelado) await leerCarrito(turno);
      } catch (error) {
        if (!cancelado) registrarError(turno, error);
      }
    }
    cargar();
    return () => { cancelado = true; activo.current = false; revision.current += 1; };
  }, [api, generacion, cuentas.listo, cuentas.errorInicializacion, cuentas.usuarioActual?.id, cuentas.usuarioActual?.rol]);

  function encolar(escritura) {
    const turno = capturar();
    const promesa = cola.current.then(async () => {
      comprobar(turno);
      if (!actual.current.listo) throw new Error('Espera a que termine de cargar el carrito.');
      try {
        const datos = await escritura(turno);
        comprobar(turno);
        return datos;
      } catch (error) {
        registrarError(turno, error);
        throw error;
      }
    });
    // Solo serializar; el llamador conserva la promesa rechazada y su error público.
    cola.current = promesa.catch(() => undefined);
    return promesa;
  }
  async function fijarCantidad(turno, identificador, cantidad) {
    if (!Number.isSafeInteger(cantidad) || cantidad <= 0) throw new Error('La cantidad debe ser un entero positivo.');
    const datos = await api.solicitar('compras', rutaConId('/carrito/articulos', identificador), {
      metodo: 'PUT', cuerpo: { cantidad }
    });
    comprobar(turno);
    const adaptado = adaptarCarrito(datos);
    publicar({ datos: adaptado, listo: true, error: '' });
    return true;
  }
  function agregarProducto(identificador) {
    return encolar(turno => {
      const articulo = actual.current.datos.articulos.find(elemento => elemento.productoId === identificador);
      return fijarCantidad(turno, identificador, (articulo?.cantidad ?? 0) + 1);
    });
  }
  function cambiarCantidad(identificador, cantidad) {
    return encolar(turno => fijarCantidad(turno, identificador, cantidad));
  }
  function eliminarProducto(identificador) {
    return encolar(async turno => {
      await api.solicitar('compras', rutaConId('/carrito/articulos', identificador), { metodo: 'DELETE' });
      comprobar(turno);
      await leerCarrito(turno);
      return true;
    });
  }
  function vaciarCarrito() {
    return encolar(async turno => {
      await api.solicitar('compras', '/carrito', { metodo: 'DELETE' });
      comprobar(turno);
      await leerCarrito(turno);
      return true;
    });
  }

  const visible = estado.generacion === generacion && cuentas.listo && !cuentas.errorInicializacion &&
    cuentas.usuarioActual?.rol !== 'vendedor';
  const datos = visible ? estado.datos : carritoVacio();
  const lineasCarrito = obtenerLineasApi(datos, productos);
  return <ContextoCarrito.Provider value={{
    lineasCarrito, totalUnidades: datos.articulos.reduce((suma, articulo) => suma + articulo.cantidad, 0),
    totales: { subtotal: datos.subtotal, envio: datos.envio, total: datos.total },
    listo: visible && estado.listo, errorCarrito: visible ? estado.error : '',
    agregarProducto, cambiarCantidad, eliminarProducto, vaciarCarrito, refrescarCarrito
  }}>{children}</ContextoCarrito.Provider>;
}
