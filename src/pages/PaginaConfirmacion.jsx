import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCompra } from '../hooks/useCompra.js';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { formatearMoneda } from '../utils/formatearMoneda.js';
import ResumenCompra from '../components/organisms/ResumenCompra.jsx';

export default function PaginaConfirmacion() {
  const { id } = useParams();
  const { ultimaOrden, consultarOrden, errorCompra } = useCompra();
  const cuentas = useUsuarios();
  const [revision, establecerRevision] = useState(0);
  const [consulta, establecerConsulta] = useState({ generacion: -1, id: null, cargando: true });
  useEffect(() => {
    let cancelado = false;
    if (!id || !cuentas.listo || cuentas.errorInicializacion) return;
    establecerConsulta({ generacion: cuentas.generacionSesion, id, cargando: true });
    consultarOrden(id).then(orden => {
      if (!cancelado) establecerConsulta({ generacion: cuentas.generacionSesion, id, orden, cargando: false });
    }).catch(error => {
      if (!cancelado) establecerConsulta({ generacion: cuentas.generacionSesion, id,
        error: error.estado === 404 ? 'No se encontró una orden accesible para esta sesión.' : error.message, cargando: false });
    });
    return () => { cancelado = true; };
  }, [id, cuentas.listo, cuentas.generacionSesion, revision]);
  if (!cuentas.listo) return <p role="status">Restaurando sesión…</p>;
  if (cuentas.errorInicializacion) return <p role="alert">{cuentas.errorInicializacion}</p>;
  const actual = consulta.generacion === cuentas.generacionSesion && consulta.id === id ? consulta : null;
  if (id && (!actual || actual.cargando)) return <p role="status">Consultando comprobante…</p>;
  if (id && actual.error) return <p role="alert">{actual.error}</p>;
  const orden = id ? actual.orden : ultimaOrden;
  if (orden && ['PENDIENTE', 'CANCELADA'].includes(orden.estado)) {
    return <section><h1>Estado de compra</h1><p role="status">Compra {orden.estado === 'PENDIENTE' ? 'pendiente' : 'cancelada'}.</p>
      <p>No se confirma una boleta mientras el servicio no confirme la compra.</p>
      <button className="btn btn-primary" onClick={() => establecerRevision(valor => valor + 1)}>Actualizar estado</button>
      <Link className="ms-3" to="/ordenes">Ver órdenes</Link></section>;
  }
  if (!orden) return <section><h1>Confirmación de compra</h1>
    <p>No existe una compra simulada reciente válida para mostrar.</p><Link to="/catalogo">Ir al catálogo</Link></section>;
  const destinatario = orden.destinatario;
  const lineas = orden.elementos.map(elemento => ({ producto: elemento, cantidad: elemento.cantidad }));
  return <section className="comprobante-compra">
    <h1>Compra simulada confirmada</h1>
    {errorCompra && <p role="alert">{errorCompra}</p>}
    <p className="alert alert-info">Venta académica sin cobro real. El servicio administra reservas e inventario de demostración.</p>
    <h2 className="h4">Comprobante de simulación</h2>
    <dl>
      <dt>Número de boleta</dt><dd>{orden.numeroBoleta}</dd>
      <dt>Número de operación</dt><dd>{orden.id}</dd>
      <dt>Fecha</dt><dd><time dateTime={orden.fecha}>{new Date(orden.fecha).toLocaleString('es-CL')}</time></dd>
      <dt>Método elegido (sin cobro)</dt><dd>{orden.metodo}</dd>
      <dt>Destinatario</dt><dd>{destinatario.nombre}</dd>
      <dt>Correo</dt><dd>{destinatario.correo}</dd>
      {destinatario.entrega === 'Despacho a domicilio' && <><dt>Dirección y comuna</dt><dd>{destinatario.direccion}, {destinatario.comuna}</dd></>}
      <dt>Entrega</dt><dd>{destinatario.entrega}</dd>
    </dl>
    <h2 className="h4">Productos emitidos</h2>
    <ul className="list-group">{orden.elementos.map(elemento => <li className="list-group-item" key={elemento.id}>
      {elemento.cantidad} × {elemento.nombre} — precio unitario {formatearMoneda(elemento.precio)} — importe {formatearMoneda(elemento.precio * elemento.cantidad)}
    </li>)}</ul>
    <ResumenCompra lineasCarrito={lineas} totalesServidor={orden.totales} />
    <p className="mt-3">Comprobante del servicio, no una confirmación bancaria. Para recuperarlo como invitado necesitas conservar la cookie de esta sesión.</p>
    <Link className="btn btn-primary" to="/catalogo">Seguir comprando</Link>
  </section>;
}
