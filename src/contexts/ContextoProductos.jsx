import { createContext, useEffect, useRef, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { adaptarLista, adaptarProducto, rutaConId } from '../services/adaptarDatosApi.js';
import { validarProducto } from '../utils/validarAdministracion.js';

export const ContextoProductos = createContext(null);

export function ProveedorProductos({ children }) {
  const api = useApi();
  const cuentas = useUsuarios();
  const [productos, establecerProductos] = useState([]);
  const [categorias, establecerCategorias] = useState([]);
  const [errorProductos, establecerError] = useState('');
  const [listo, establecerListo] = useState(false);
  const [catalogoCargado, establecerCatalogoCargado] = useState(false);
  const activo = useRef(false);
  const cargaInicial = useRef(null);
  const secuencia = useRef(0);

  useEffect(function cargarCatalogo() {
    let cancelado = false;
    activo.current = true;
    const turno = ++secuencia.current;
    // Reutilizar el GET durante el montaje doble de StrictMode, nunca datos locales.
    if (!cargaInicial.current) {
      cargaInicial.current = (async function solicitarCatalogoInicial() {
        while (activo.current) {
          try {
            return await Promise.all([
              api.solicitar('catalogo', '/productos'), api.solicitar('catalogo', '/categorias')
            ]);
          } catch (error) {
            // El cliente invalida también GET públicos al cambiar identidad.
            // Reintentar solo esa cancelación local, nunca un 401/503 del servidor.
            if (error.codigo !== 'SESION_CAMBIADA' || error.estado !== 0) throw error;
          }
        }
        throw new Error('El catálogo ya no está disponible en esta vista.');
      })();
    }
    cargaInicial.current.then(([datos, categoriasRemotas]) => {
      if (cancelado || turno !== secuencia.current) return;
      const categoriasValidas = adaptarLista(categoriasRemotas, categoria => {
        if (!categoria || typeof categoria.id !== 'string' || typeof categoria.nombre !== 'string' || !categoria.nombre.trim()) {
          throw new Error('El servicio devolvió categorías inválidas.');
        }
        return { id: categoria.id, nombre: categoria.nombre };
      });
      establecerCategorias(categoriasValidas);
      establecerProductos(adaptarLista(datos, adaptarProducto));
      establecerCatalogoCargado(true);
      establecerError('');
    }).catch(error => {
      if (!cancelado && turno === secuencia.current) establecerError(error.message);
    }).finally(() => {
      if (!cancelado) establecerListo(true);
    });
    return () => { cancelado = true; activo.current = false; };
  }, [api]);

  function comprobar(generacion) {
    cuentas.comprobarSesion(generacion);
    if (!activo.current) throw new Error('El catálogo ya no está disponible en esta vista.');
  }
  async function refrescarProductos(generacion = cuentas.generacionSesion) {
    comprobar(generacion);
    const turno = ++secuencia.current;
    const datos = await api.solicitar('catalogo', '/productos');
    comprobar(generacion);
    const lista = adaptarLista(datos, adaptarProducto);
    if (turno === secuencia.current) {
      establecerProductos(lista);
      establecerCatalogoCargado(true);
      establecerError('');
      establecerListo(true);
    }
    return lista;
  }
  async function modificar(ruta, opciones) {
    cuentas.exigirAdministrador();
    const generacion = cuentas.obtenerEstadoSesion().generacion;
    try {
      const datos = await api.solicitar('catalogo', ruta, opciones);
      comprobar(generacion);
      const guardado = datos === undefined ? undefined : adaptarProducto(datos);
      await refrescarProductos(generacion);
      return guardado;
    } catch (error) {
      if (activo.current && cuentas.obtenerEstadoSesion().generacion === generacion) establecerError(error.message);
      throw error;
    }
  }
  async function guardarProducto(valores, identificador = null) {
    cuentas.exigirAdministrador();
    const errores = validarProducto(valores);
    const precio = Number(valores.precio);
    if (Object.keys(errores).length || !Number.isSafeInteger(precio) || precio <= 0) {
      throw new Error('Revisa los datos del producto: el precio debe ser un entero positivo.');
    }
    const cuerpo = {
      nombre: valores.nombre.trim(), categoria: valores.categoria.trim(),
      descripcion: valores.descripcion.trim(), emoji: valores.emoji.trim(), precio
    };
    if (!identificador) {
      // El formulario siguiente debe pedirlo: no se inventa disponibilidad.
      const tipoValido = typeof valores.stockDisponible === 'number' || typeof valores.stockDisponible === 'string';
      if (!tipoValido || String(valores.stockDisponible).trim() === '' ||
          !Number.isSafeInteger(Number(valores.stockDisponible)) || Number(valores.stockDisponible) < 0) {
        throw new Error('Indica las existencias disponibles como un entero no negativo.');
      }
      cuerpo.stockDisponible = Number(valores.stockDisponible);
    }
    return modificar(identificador ? rutaConId('/productos', identificador) : '/productos', {
      metodo: identificador ? 'PUT' : 'POST', cuerpo
    });
  }
  function eliminarProducto(identificador) {
    return modificar(rutaConId('/productos', identificador), { metodo: 'DELETE' });
  }
  async function actualizarStock(identificador, stockDisponible) {
    if (!Number.isSafeInteger(stockDisponible) || stockDisponible < 0) throw new Error('Revisa las existencias disponibles.');
    return modificar(`${rutaConId('/productos', identificador)}/stock`, { metodo: 'PUT', cuerpo: { stockDisponible } });
  }

  return <ContextoProductos.Provider value={{
    productos, categorias, listo, catalogoCargado, errorProductos, backendDisponible: !errorProductos,
    persistenciaDisponible: true, guardarProducto, eliminarProducto, actualizarStock, refrescarProductos
  }}>{children}</ContextoProductos.Provider>;
}
