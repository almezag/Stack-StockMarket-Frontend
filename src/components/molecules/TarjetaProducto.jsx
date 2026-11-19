import { useRef, useState } from 'react';
import Boton from '../atoms/Boton.jsx';
import { formatearMoneda } from '../../utils/formatearMoneda.js';

export default function TarjetaProducto({ producto, alAgregar }) {
  const bloqueo = useRef(false);
  const [enviando, establecerEnviando] = useState(false);
  const [error, establecerError] = useState('');
  async function agregarProductoSeleccionado() {
    if (bloqueo.current) return;
    bloqueo.current = true;
    establecerEnviando(true);
    establecerError('');
    try { await alAgregar(producto.id); }
    catch (fallo) { establecerError(fallo.message); }
    finally { bloqueo.current = false; establecerEnviando(false); }
  }

  return (
    <article className="card h-100 tarjeta-producto">
      <div className="ilustracion-producto text-center" aria-hidden="true">{producto.emoji}</div>
      <div className="card-body d-flex flex-column">
        <span className="badge text-bg-light align-self-start mb-2">{producto.categoria}</span>
        <h3 className="h5 card-title">{producto.nombre}</h3>
        <p className="card-text text-secondary">{producto.descripcion}</p>
        <div className="mt-auto d-flex flex-wrap gap-2 justify-content-between align-items-center">
          <strong>{formatearMoneda(producto.precio)}</strong>
          {alAgregar && <Boton alPresionar={agregarProductoSeleccionado} deshabilitado={enviando} etiquetaAccesible={`Agregar ${producto.nombre} al carrito`}>
            Agregar
          </Boton>}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </article>
  );
}
