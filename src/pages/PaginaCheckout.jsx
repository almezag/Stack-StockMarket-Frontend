import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useUsuarios } from '../hooks/useUsuarios.js';
import { useCarrito } from '../hooks/useCarrito.js';
import { useCompra } from '../hooks/useCompra.js';
import FormularioCheckout from '../components/organisms/FormularioCheckout.jsx';
import ResumenCompra from '../components/organisms/ResumenCompra.jsx';

export default function PaginaCheckout() {
  const { lineasCarrito, listo, errorCarrito, totales } = useCarrito();
  const cuentas = useUsuarios();
  const { borrador, carritoValido, prepararCompra, avisoPersistencia, listarOrdenes, pendienteRecuperada } = useCompra();
  const [consulta, establecerConsulta] = useState({ generacion: -1, cargando: true });
  useEffect(() => {
    let cancelado = false;
    if (!cuentas.listo || cuentas.errorInicializacion || cuentas.usuarioActual?.rol === 'vendedor') return;
    listarOrdenes().then(() => {
      if (!cancelado) establecerConsulta({ generacion: cuentas.generacionSesion, cargando: false });
    }).catch(error => {
      if (!cancelado) establecerConsulta({ generacion: cuentas.generacionSesion, cargando: false, error: error.message });
    });
    return () => { cancelado = true; };
  }, [cuentas.listo, cuentas.generacionSesion]);
  const navegar = useNavigate();

  function continuarAlPago(valores) {
    if (!prepararCompra(valores)) {
      return false;
    }
    navegar('/pago');
    return true;
  }
  if (cuentas.usuarioActual?.rol === 'vendedor') return <p role="alert">El vendedor no puede comprar.</p>;
  if (cuentas.errorInicializacion || errorCarrito) return <p role="alert">{cuentas.errorInicializacion || errorCarrito}</p>;
  if (!cuentas.listo || !listo) return <p role="status">Cargando carrito…</p>;
  if (consulta.generacion !== cuentas.generacionSesion || consulta.cargando) return <p role="status">Consultando compras pendientes…</p>;
  if (consulta.error) return <p role="alert">{consulta.error}</p>;
  if (pendienteRecuperada) return <section><h1>Compra pendiente</h1><p>No puedes iniciar otra compra mientras esta siga pendiente.</p>
    <Link to={`/confirmacion/${encodeURIComponent(pendienteRecuperada)}`}>Consultar compra pendiente</Link></section>;
  if (!carritoValido) {
    return (
      <section>
        <h1>Checkout</h1>
        <p role="alert">No puedes continuar: necesitas productos con importes válidos en el carrito.</p>
        <Link to="/catalogo">Ir al catálogo</Link>
        <p><Link to="/carrito">Volver al carrito</Link></p>
      </section>
    );
  }
  return (
    <section>
      <h1>Checkout</h1>
      <p>Información para preparar la orden simulada.</p>
      {avisoPersistencia && <p role="status" className="alert alert-warning">{avisoPersistencia}</p>}
      <div className="row g-4">
        <div className="col-lg-8"><FormularioCheckout destinatarioInicial={borrador?.destinatario} alContinuar={continuarAlPago} /></div>
        <div className="col-lg-4"><ResumenCompra lineasCarrito={lineasCarrito} totalesServidor={totales} /></div>
      </div>
      <Link className="d-inline-block mt-3" to="/carrito">Volver al carrito</Link>
    </section>
  );
}
