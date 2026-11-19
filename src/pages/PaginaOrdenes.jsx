import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCompra } from '../hooks/useCompra.js';
import { useUsuarios } from '../hooks/useUsuarios.js';

export default function PaginaOrdenes() {
  const { listarOrdenes } = useCompra();
  const cuentas = useUsuarios();
  const [consulta, establecerConsulta] = useState({ generacion: -1, cargando: true });
  useEffect(() => {
    let cancelado = false;
    if (!cuentas.listo || cuentas.errorInicializacion) return;
    establecerConsulta({ generacion: cuentas.generacionSesion, cargando: true });
    listarOrdenes().then(ordenes => {
      if (!cancelado) establecerConsulta({ generacion: cuentas.generacionSesion, ordenes, cargando: false });
    }).catch(error => {
      if (!cancelado) establecerConsulta({ generacion: cuentas.generacionSesion, error: error.message, cargando: false });
    });
    return () => { cancelado = true; };
  }, [cuentas.listo, cuentas.generacionSesion]);
  const visible = consulta.generacion === cuentas.generacionSesion;
  return <section>
    <h1>Órdenes</h1>
    <p>Se muestran las órdenes autorizadas por el servicio para esta sesión.</p>
    {cuentas.errorInicializacion ? <p role="alert">{cuentas.errorInicializacion}</p> :
      !cuentas.listo || !visible || consulta.cargando ? <p role="status">Cargando órdenes…</p> :
      consulta.error ? <p role="alert">{consulta.error}</p> :
      consulta.ordenes.length === 0 ? <p>No hay órdenes registradas.</p> :
      <ul className="list-group">{consulta.ordenes.map(orden => <li key={orden.id} className="list-group-item">
        <Link to={`/confirmacion/${encodeURIComponent(orden.id)}`}>{orden.numeroBoleta || orden.id}</Link> — {orden.estado}
      </li>)}</ul>}
  </section>;
}
