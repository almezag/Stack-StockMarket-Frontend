import { useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useCarrito } from '../../hooks/useCarrito.js';
import { useUsuarios } from '../../hooks/useUsuarios.js';
import Boton from '../atoms/Boton.jsx';

export default function BarraNavegacion() {
  const { totalUnidades } = useCarrito();
  const { usuarioActual, cerrarSesion, generacionSesion, obtenerEstadoSesion } = useUsuarios();
  const bloqueo = useRef(false);
  const [saliendo, establecerSaliendo] = useState(false);
  const [error, establecerError] = useState({ generacion: -1, mensaje: '' });
  const vendedor = usuarioActual?.rol === 'vendedor';
  async function salir() {
    if (bloqueo.current) return;
    bloqueo.current = true;
    establecerSaliendo(true);
    establecerError({ generacion: -1, mensaje: '' });
    const operacion = cerrarSesion();
    const generacionSalida = obtenerEstadoSesion().generacion;
    try { await operacion; }
    catch (fallo) {
      if (obtenerEstadoSesion().activo && obtenerEstadoSesion().generacion === generacionSalida) {
        establecerError({ generacion: generacionSalida, mensaje: fallo.message });
      }
    }
    finally { bloqueo.current = false; establecerSaliendo(false); }
  }
  return (
    <header>
      <nav className="navbar navbar-dark bg-dark" aria-label="Navegación principal">
        <div className="container gap-2">
          <Link className="navbar-brand marca-tienda" to={vendedor ? '/catalogo' : '/'} aria-label="Stock & Stock Market">
            <img className="logo-tienda" src="/imagenes/logo-stack-stock.svg" alt="Stack & Stock Market" />
          </Link>
          {!vendedor && <NavLink className="nav-link text-white" to="/" end>
            Inicio
          </NavLink>}
          <NavLink className="nav-link text-white" to="/catalogo">Catálogo</NavLink>
          {!vendedor && <>
            <NavLink className="nav-link text-white" to="/quienes-somos">Quiénes Somos</NavLink>
            <NavLink className="nav-link text-white" to="/contacto">Contacto</NavLink>
          </>}
          {!vendedor && <NavLink className="nav-link text-white" to="/carrito">
            Carrito <span className="badge text-bg-light">{totalUnidades}</span>
          </NavLink>}
          {usuarioActual && <NavLink className="nav-link text-white" to="/ordenes">Órdenes</NavLink>}
          {['administrador', 'vendedor'].includes(usuarioActual?.rol) ? (
            <NavLink className="nav-link text-white" to="/panel-administracion">Panel administrativo</NavLink>
          ) : !usuarioActual ? (
            <NavLink className="nav-link text-white" to="/admin">Acceso administrativo</NavLink>
          ) : null}
          {usuarioActual ? (
            <>
              <span className="text-white">Hola, {usuarioActual.nombre}</span>
              <Boton clase="btn btn-outline-light" alPresionar={salir} deshabilitado={saliendo}>Cerrar sesión</Boton>
            </>
          ) : (
            <>
              <NavLink className="nav-link text-white" to="/login">Ingresar</NavLink>
              <NavLink className="nav-link text-white" to="/registro">Crear cuenta</NavLink>
            </>
          )}
        </div>
      </nav>
      {error.generacion === generacionSesion && error.mensaje && <p role="alert" className="alert alert-danger mb-0">{error.mensaje}</p>}
    </header>
  );
}
