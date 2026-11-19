import { useRef, useState } from 'react';
import Boton from '../atoms/Boton.jsx';
import { formatearMoneda } from '../../utils/formatearMoneda.js';

export default function FilaCarrito({ linea, alCambiarCantidad, alEliminar }) {
  const { producto, cantidad } = linea;

  const bloqueo = useRef(false);
  const [enviando, establecerEnviando] = useState(false);
  const [error, establecerError] = useState('');
  async function ejecutar(accion) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    establecerEnviando(true);
    establecerError('');
    try { await accion(); }
    catch (fallo) { establecerError(fallo.message); }
    finally { bloqueo.current = false; establecerEnviando(false); }
  }
  function cambiarCantidad(evento) {
    const nuevaCantidad = Number(evento.target.value);
    return ejecutar(() => alCambiarCantidad(producto.id, nuevaCantidad));
  }
  function eliminarProductoSeleccionado() {
    return ejecutar(() => alEliminar(producto.id));
  }

  return (
    <tr>
      <th scope="row">{producto.nombre}</th>
      <td>{formatearMoneda(producto.precio)}</td>
      <td>
        <label htmlFor={`cantidad-${producto.id}`} className="visually-hidden">Cantidad de {producto.nombre}</label>
        <input id={`cantidad-${producto.id}`} type="number" min="1" step="1" value={cantidad}
          disabled={enviando} aria-invalid={Boolean(error)} aria-describedby={error ? `error-${producto.id}` : undefined}
          onChange={cambiarCantidad} className="form-control cantidad-carrito" />
        {error && <p role="alert" id={`error-${producto.id}`}>{error}</p>}
      </td>
      <td>{formatearMoneda(producto.precio * cantidad)}</td>
      <td>
        <Boton clase="btn btn-outline-danger" deshabilitado={enviando} alPresionar={eliminarProductoSeleccionado}
          etiquetaAccesible={`Eliminar ${producto.nombre}`}>
          Eliminar
        </Boton>
      </td>
    </tr>
  );
}
