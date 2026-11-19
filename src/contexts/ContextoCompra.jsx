import { createContext, useEffect, useRef, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { useCarrito } from '../hooks/useCarrito.js';
import { asegurarSesionInvitada } from './ContextoApi.jsx';
import { validarPago } from '../utils/validarCompra.js';
import {
  adaptarOrden, crearCuerpoCompra, huellaCarritoApi, prepararDestinatarioApi, rutaConId
} from '../services/adaptarDatosApi.js';

export const ContextoCompra = createContext(null);
const estadoVacio = generacion => ({ generacion, borrador: null, ultimaOrden: null, error: '', pendiente: false, pendienteRecuperada: null });

export function ProveedorCompra({ children }) {
  const api = useApi();
  const cuentas = useUsuarios();
  const carrito = useCarrito();
  const generacion = cuentas.generacionSesion;
  const [estado, establecerEstado] = useState(() => estadoVacio(generacion));
  const actual = useRef(estado);
  const intento = useRef(null);
  const enCurso = useRef(false);
  const activo = useRef(false);
  const revision = useRef(0);

  function publicar(datos) {
    actual.current = { ...actual.current, ...datos };
    establecerEstado(actual.current);
  }
  function comprobar(turno) {
    cuentas.comprobarSesion(turno.generacion);
    if (!activo.current || turno.revision !== revision.current || turno.generacion !== actual.current.generacion) {
      throw new Error('La compra cambió durante la operación.');
    }
    const sesion = cuentas.obtenerEstadoSesion();
    if (!sesion.listo || sesion.error) throw new Error('Espera a que se restablezca la sesión.');
    if (sesion.usuario?.rol === 'vendedor') throw new Error('El vendedor no puede crear compras.');
  }
  useEffect(function aislarCompraPorSesion() {
    activo.current = true;
    revision.current += 1;
    actual.current = estadoVacio(generacion);
    establecerEstado(actual.current);
    intento.current = null;
    enCurso.current = false;
    return () => { activo.current = false; revision.current += 1; };
  }, [generacion]);

  const visible = estado.generacion === generacion;
  const borrador = visible ? estado.borrador : null;
  const ultimaOrden = visible ? estado.ultimaOrden : null;
  const pendiente = visible && estado.pendiente;
  const carritoValido = carrito.listo && carrito.lineasCarrito.length > 0 && cuentas.usuarioActual?.rol !== 'vendedor';
  let motivoBloqueo = '';
  if (!carritoValido && !pendiente) {
    motivoBloqueo = 'No puedes continuar: necesitas un carrito no vacío con importes válidos.';
  } else if (!borrador) {
    motivoBloqueo = 'No puedes continuar: completa primero los datos de envío en el checkout.';
  } else if (!pendiente && borrador.huellaCarrito !== huellaCarritoApi(carrito.lineasCarrito)) {
    motivoBloqueo = 'No puedes continuar: el carrito o sus precios cambiaron. Revisa nuevamente el checkout.';
  }

  function prepararCompra(valores) {
    comprobar({ generacion, revision: revision.current });
    if (enCurso.current || intento.current || actual.current.pendienteRecuperada || !carritoValido) return false;
    const destinatario = prepararDestinatarioApi(valores);
    if (!destinatario) return false;
    publicar({
      borrador: { id: globalThis.crypto.randomUUID(), destinatario, huellaCarrito: huellaCarritoApi(carrito.lineasCarrito) },
      error: '', pendiente: false
    });
    return true;
  }
  async function confirmarCompra(valoresPago) {
    const turno = { generacion, revision: revision.current };
    comprobar(turno);
    if (enCurso.current) return false;
    if (!actual.current.borrador || (!intento.current && motivoBloqueo) ||
        (!intento.current && Object.keys(validarPago(valoresPago)).length)) return false;
    const borradorActual = actual.current.borrador;
    if (intento.current && intento.current.metodo !== valoresPago.metodo) {
      throw new Error('Hay una compra pendiente. Reintenta con el mismo método de pago.');
    }
    if (!intento.current) {
      intento.current = {
        clave: borradorActual.id, metodo: valoresPago.metodo,
        // Copia inmutable entre intentos, sin tarjeta/CVV ni referencias al formulario.
        serializado: JSON.stringify(crearCuerpoCompra(borradorActual.destinatario, valoresPago.metodo))
      };
    }
    const solicitud = intento.current;
    enCurso.current = true;
    publicar({ pendiente: true, error: '' });
    try {
      const datos = await api.solicitar('compras', '/compras', {
        metodo: 'POST', cuerpo: JSON.parse(solicitud.serializado),
        cabeceras: { 'Idempotency-Key': solicitud.clave }
      });
      comprobar(turno);
      if (datos?.estado !== 'CONFIRMADA') {
        const error = new Error(datos?.estado === 'CANCELADA'
          ? 'La compra fue cancelada por el servicio. Revisa los datos antes de volver a comprar.'
          : 'La compra sigue pendiente. Reintenta con la misma clave.');
        if (datos?.estado === 'CANCELADA') error.codigo = 'COMPRA_CANCELADA';
        throw error;
      }
      const orden = adaptarOrden(datos, borradorActual.id);
      publicar({ ultimaOrden: orden, borrador: null, pendiente: false, pendienteRecuperada: null, error: '' });
      intento.current = null;
      // El servidor consume solo las unidades compradas; jamás DELETE /carrito aquí.
      try {
        await carrito.refrescarCarrito();
      } catch (error) {
        comprobar(turno);
        publicar({ error: `Compra confirmada; no se pudo actualizar el carrito. ${error.message}` });
      }
      comprobar(turno);
      return true;
    } catch (error) {
      if (activo.current && revision.current === turno.revision &&
          cuentas.obtenerEstadoSesion().generacion === turno.generacion) {
        const rechazoDefinitivo = [400, 403, 404].includes(error.estado) || error.codigo === 'COMPRA_CANCELADA';
        if (rechazoDefinitivo) intento.current = null;
        publicar({ error: error.message, pendiente: rechazoDefinitivo ? false : actual.current.pendiente });
      }
      // Un timeout/503/pendiente conserva el borrador, la clave, el cuerpo y la boleta previa.
      throw error;
    } finally {
      if (activo.current && revision.current === turno.revision &&
          cuentas.obtenerEstadoSesion().generacion === turno.generacion) enCurso.current = false;
    }
  }

  function comprobarLectura(turno) {
    cuentas.comprobarSesion(turno.generacion);
    if (!activo.current || turno.revision !== revision.current) throw new Error('La sesión cambió durante la consulta.');
    const sesion = cuentas.obtenerEstadoSesion();
    if (!sesion.listo || sesion.error) throw new Error('No se pudo restaurar la sesión para consultar órdenes.');
  }
  function adaptarConsulta(datos) {
    if (!datos || typeof datos.id !== 'string' || !['PENDIENTE', 'CONFIRMADA', 'CANCELADA'].includes(datos.estado)) {
      throw new Error('El servicio devolvió una orden inválida.');
    }
    return datos.estado === 'CONFIRMADA' ? { ...adaptarOrden(datos), estado: datos.estado } : { id: datos.id, estado: datos.estado };
  }
  async function leerOrdenes(identificador) {
    const turno = { generacion, revision: revision.current };
    comprobarLectura(turno);
    if (!cuentas.obtenerEstadoSesion().usuario) await asegurarSesionInvitada(api);
    comprobarLectura(turno);
    const datos = await api.solicitar('compras', identificador ? rutaConId('/compras', identificador) : '/compras');
    comprobarLectura(turno);
    if (identificador) {
      const orden = adaptarConsulta(datos);
      if (orden.estado === 'CONFIRMADA' && cuentas.obtenerEstadoSesion().usuario?.rol !== 'vendedor') {
        try { await carrito.refrescarCarrito(); }
        catch (error) {
          comprobarLectura(turno);
          publicar({ error: `Comprobante recuperado; no se pudo actualizar el carrito. ${error.message}` });
        }
        comprobarLectura(turno);
      }
      return orden;
    }
    if (!Array.isArray(datos)) throw new Error('El servicio devolvió una lista de órdenes inválida.');
    const ordenes = datos.map(adaptarConsulta);
    const usuario = cuentas.obtenerEstadoSesion().usuario;
    const pendientePropia = datos.find(orden => orden.estado === 'PENDIENTE' && (!usuario || orden.usuarioId === usuario.id));
    publicar({ pendienteRecuperada: pendientePropia?.id ?? null });
    return ordenes;
  }

  return <ContextoCompra.Provider value={{
    borrador, ultimaOrden, carritoValido, motivoBloqueo,
    avisoPersistencia: '', errorCompra: visible ? estado.error : '', pendiente,
    pendienteRecuperada: visible ? estado.pendienteRecuperada : null,
    prepararCompra, confirmarCompra, listarOrdenes: () => leerOrdenes(), consultarOrden: leerOrdenes,
    obtenerUltimaOrden: () => {
      cuentas.comprobarSesion(generacion);
      return actual.current.generacion === generacion ? actual.current.ultimaOrden : null;
    },
    metodoPendiente: visible ? intento.current?.metodo : undefined
  }}>{children}</ContextoCompra.Provider>;
}
