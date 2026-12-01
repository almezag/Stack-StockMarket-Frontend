import { useRef, useState } from 'react';
import { useProductos } from '../hooks/useProductos.js';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { useCarrito } from '../hooks/useCarrito.js';
import PlantillaAdministracion from '../components/templates/PlantillaAdministracion.jsx';
import ResumenAdministracion from '../components/organisms/ResumenAdministracion.jsx';
import FormularioProducto from '../components/organisms/FormularioProducto.jsx';
import FormularioUsuario from '../components/organisms/FormularioUsuario.jsx';
import TablaProductos from '../components/organisms/TablaProductos.jsx';
import TablaUsuarios from '../components/organisms/TablaUsuarios.jsx';
import Boton from '../components/atoms/Boton.jsx';

export default function PaginaPanelAdministracion() {
  const { generacionSesion } = useUsuarios();
  return <PanelDeSesion key={generacionSesion} />;
}
function PanelDeSesion() {
  const catalogo = useProductos();
  const cuentas = useUsuarios();
  const carrito = useCarrito();
  const soloLectura = cuentas.usuarioActual?.rol === 'vendedor';
  const [seccion, establecerSeccion] = useState(soloLectura ? 'productos' : 'resumen');
  const [edicion, establecerEdicion] = useState(null);
  const [mensaje, establecerMensaje] = useState('');
  const [error, establecerError] = useState('');
  const [eliminando, establecerEliminando] = useState(false);
  const apertura = useRef(0);
  const bloqueo = useRef(false);
  function cambiarSeccion(destino) {
    if (soloLectura && destino !== 'productos') return;
    apertura.current += 1;
    establecerSeccion(destino);
    establecerEdicion(null);
    establecerMensaje('');
    establecerError('');
  }
  function editar(tipo, datos = null) {
    if (soloLectura) return;
    apertura.current += 1;
    establecerEdicion({ tipo, datos, apertura: apertura.current });
    establecerMensaje('');
    establecerError('');
  }
  function cancelar() { apertura.current += 1; establecerEdicion(null); }
  async function guardarProducto(valores, id) {
    const turno = apertura.current;
    const existente = catalogo.productos.find(producto => producto.id === id);
    await catalogo.guardarProducto(valores, id);
    if (id && Number(valores.stockDisponible) !== existente?.stockDisponible) {
      await catalogo.actualizarStock(id, Number(valores.stockDisponible));
    }
    // Una cotización de carrito se vuelve a pedir, no se reconstruye del catálogo.
    try { await carrito.refrescarCarrito(); }
    catch (fallo) { establecerError(fallo.message); }
    if (turno !== apertura.current) return;
    establecerEdicion(null);
    establecerMensaje('Producto guardado.');
  }
  async function guardarUsuario(valores, id) {
    const turno = apertura.current;
    await cuentas.guardarUsuario(valores, id);
    if (turno !== apertura.current) return;
    establecerEdicion(null);
    establecerMensaje('Usuario guardado.');
  }
  async function eliminar(tipo, id) {
    if (bloqueo.current || soloLectura) return;
    bloqueo.current = true;
    establecerEliminando(true);
    establecerError('');
    establecerMensaje('');
    try {
      if (tipo === 'producto') {
        await catalogo.eliminarProducto(id);
        try { await carrito.refrescarCarrito(); } catch (fallo) { establecerError(fallo.message); }
      } else await cuentas.eliminarUsuario(id);
      cancelar();
      establecerMensaje(tipo === 'producto' ? 'Producto eliminado.' : 'Usuario eliminado.');
    } catch (fallo) { establecerError(fallo.message); }
    finally { bloqueo.current = false; establecerEliminando(false); }
  }
  return <PlantillaAdministracion seccionActiva={seccion} alCambiarSeccion={cambiarSeccion} soloLectura={soloLectura}>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert">{error}</p>}
    {catalogo.errorProductos && <p role="alert">{catalogo.errorProductos}</p>}
    {!catalogo.listo ? <p role="status">Cargando catálogo…</p> : !catalogo.catalogoCargado ? null : <>
      {cuentas.usuarioActual?.rol === 'administrador' && seccion === 'resumen' && (cuentas.usuariosListos
        ? <ResumenAdministracion productos={catalogo.productos} usuarios={cuentas.usuarios} />
        : <p role="status">Cargando directorio…</p>)}
      {seccion === 'productos' && <section aria-labelledby="titulo-gestion-productos">
        <h2 id="titulo-gestion-productos">{soloLectura ? 'Consulta de productos' : 'Gestión de productos'}</h2>
        {!soloLectura && <Boton alPresionar={() => editar('producto')} clase="btn btn-primary mb-3">Nuevo producto</Boton>}
        {edicion?.tipo === 'producto' && !soloLectura && <FormularioProducto key={edicion.apertura}
          producto={edicion.datos} alGuardar={guardarProducto} alCancelar={cancelar} />}
        <TablaProductos productos={catalogo.productos} soloLectura={soloLectura} ocupado={eliminando}
          alEditar={producto => editar('producto', producto)} alEliminar={id => eliminar('producto', id)} />
      </section>}
      {!soloLectura && seccion === 'usuarios' && !cuentas.usuariosListos && <p role="status">Cargando directorio…</p>}
      {!soloLectura && seccion === 'usuarios' && cuentas.usuariosListos && <section aria-labelledby="titulo-gestion-usuarios">
        <h2 id="titulo-gestion-usuarios">Gestión de usuarios</h2>
        <Boton alPresionar={() => editar('usuario')} clase="btn btn-primary mb-3">Nuevo usuario</Boton>
        {edicion?.tipo === 'usuario' && <FormularioUsuario key={edicion.apertura} usuario={edicion.datos}
          usuarios={cuentas.usuarios} alGuardar={guardarUsuario} alCancelar={cancelar} />}
        <TablaUsuarios usuarios={cuentas.usuarios} ocupado={eliminando}
          alEditar={usuario => editar('usuario', usuario)} alEliminar={id => eliminar('usuario', id)} />
      </section>}
    </>}
  </PlantillaAdministracion>;
}
