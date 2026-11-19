import { useEffect, useState } from 'react';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { Link, useNavigate } from 'react-router-dom';
import { useCarrito } from '../hooks/useCarrito.js';
import { useCompra } from '../hooks/useCompra.js';
import FormularioPago from '../components/organisms/FormularioPago.jsx';
import ResumenCompra from '../components/organisms/ResumenCompra.jsx';

export default function PaginaPago() {
  const { lineasCarrito, totales, listo, errorCarrito } = useCarrito();
  const cuentas = useUsuarios();
  const { borrador, motivoBloqueo, avisoPersistencia, confirmarCompra, obtenerUltimaOrden,
    pendiente, metodoPendiente, listarOrdenes } = useCompra();
  const [recuperacion, establecerRecuperacion] = useState({ generacion: -1, ordenes: [], error: '', cargando: true });
  useEffect(() => {
    let cancelado = false;
    if (!cuentas.listo || cuentas.errorInicializacion || borrador || cuentas.usuarioActual?.rol === 'vendedor') return;
    establecerRecuperacion({ generacion: cuentas.generacionSesion, ordenes: [], error: '', cargando: true });
    listarOrdenes().then(ordenes => {
      if (!cancelado) establecerRecuperacion({ generacion: cuentas.generacionSesion, ordenes, error: '', cargando: false });
    }).catch(error => {
      if (!cancelado) establecerRecuperacion({ generacion: cuentas.generacionSesion, ordenes: [], error: error.message, cargando: false });
    });
    return () => { cancelado = true; };
  }, [cuentas.listo, cuentas.generacionSesion, Boolean(borrador)]);
  const navegar = useNavigate();

  async function confirmarPago(valores) {
    if (!await confirmarCompra(valores)) {
      return false;
    }
    const orden = obtenerUltimaOrden();
    navegar(`/confirmacion/${encodeURIComponent(orden.id)}`, { replace: true });
    return true;
  }
  if (cuentas.usuarioActual?.rol === 'vendedor') return <p role="alert">El vendedor no puede comprar.</p>;
  if (cuentas.errorInicializacion || (!listo && errorCarrito)) return <p role="alert">{cuentas.errorInicializacion || errorCarrito}</p>;
  if (!cuentas.listo || !listo) return <p role="status">Cargando carrito…</p>;
  if (motivoBloqueo) {
    return (
      <section>
        <h1>Pago simulado</h1>
        <p role="alert">{motivoBloqueo}</p>
        {recuperacion.generacion === cuentas.generacionSesion && <>
          {recuperacion.cargando && <p role="status">Consultando compras anteriores…</p>}
          {recuperacion.error && <p role="alert">{recuperacion.error}</p>}
          {recuperacion.ordenes.filter(orden => orden.estado === 'PENDIENTE').map(orden =>
            <p key={orden.id}>Hay una compra pendiente; no generes otra clave. <Link to={`/confirmacion/${encodeURIComponent(orden.id)}`}>Consultar compra pendiente</Link></p>)}
        </>}
        <Link to="/catalogo">Ir al catálogo</Link>
        <p><Link to="/carrito">Volver al carrito</Link></p>
        <p><Link to="/checkout">Revisar checkout</Link></p>
      </section>
    );
  }
  return (
    <section>
      <h1>Pago simulado</h1>
      {avisoPersistencia && <p role="status" className="alert alert-warning">{avisoPersistencia}</p>}
      <p>Destinatario: {borrador.destinatario.nombre}. Entrega: {borrador.destinatario.entrega}.</p>
      <p>Revisa los importes actuales antes de confirmar. La reserva y el consumo de existencias los resuelve el servicio de compras.</p>
      <div className="row g-4">
        <div className="col-lg-4"><ResumenCompra lineasCarrito={lineasCarrito} totalesServidor={totales} /></div>
        <div className="col-lg-8"><FormularioPago alConfirmar={confirmarPago} pendiente={pendiente} metodoPendiente={metodoPendiente} /></div>
      </div>
      <Link className="d-inline-block mt-3" to="/checkout">Revisar checkout</Link>
    </section>
  );
}
