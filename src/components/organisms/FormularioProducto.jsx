import { useRef, useState } from 'react';
import { useProductos } from '../../hooks/useProductos.js';
import CampoFormulario from '../molecules/CampoFormulario.jsx';
import Boton from '../atoms/Boton.jsx';
import { validarProducto } from '../../utils/validarAdministracion.js';

export default function FormularioProducto({ producto, alGuardar, alCancelar }) {
  const { categorias } = useProductos();
  const bloqueo = useRef(false);
  const [enviando, establecerEnviando] = useState(false);
  const [valores, establecerValores] = useState({
    nombre: producto?.nombre ?? '', categoria: producto?.categoria ?? '',
    descripcion: producto?.descripcion ?? '', emoji: producto?.emoji ?? '📦', precio: producto?.precio ?? '',
    stockDisponible: producto?.stockDisponible ?? ''
  });
  const [errores, establecerErrores] = useState({});
  const [mensajeError, establecerMensajeError] = useState('');
  function cambiarCampo(evento) {
    const nuevosValores = { ...valores, [evento.target.name]: evento.target.value };
    establecerValores(nuevosValores);
    establecerMensajeError('');
    if (Object.keys(errores).length > 0) {
      establecerErrores(validarProducto(nuevosValores));
    }
  }
  async function guardarFormulario(evento) {
    evento.preventDefault();
    if (bloqueo.current) return;
    const erroresActuales = validarProducto(valores);
    if (String(valores.stockDisponible).trim() === '' || !Number.isSafeInteger(Number(valores.stockDisponible)) || Number(valores.stockDisponible) < 0) {
      erroresActuales.stockDisponible = 'Indica un stock entero no negativo.';
    }
    establecerErrores(erroresActuales);
    if (Object.keys(erroresActuales).length > 0) {
      return;
    }
    bloqueo.current = true;
    establecerEnviando(true);
    try {
      await alGuardar(valores, producto?.id ?? null);
    } catch (error) {
      establecerMensajeError(error.message);
      establecerErrores(error.erroresCampos ?? {});
    } finally {
      bloqueo.current = false;
      establecerEnviando(false);
    }
  }
  return (
    <form onSubmit={guardarFormulario} noValidate aria-label="Formulario de producto" className="border rounded p-3 mb-4">
      <h3>{producto ? 'Editar producto' : 'Nuevo producto'}</h3>
      {mensajeError && <p role="alert">{mensajeError}</p>}
      <fieldset disabled={enviando}>
      <CampoFormulario etiqueta="Nombre del producto" identificador="producto-nombre" nombre="nombre" valor={valores.nombre} error={errores.nombre} alCambiar={cambiarCampo} />
      <CampoFormulario etiqueta="Categoría" identificador="producto-categoria" nombre="categoria" tipo="select" valor={valores.categoria} error={errores.categoria} alCambiar={cambiarCampo}>
        <option value="">Selecciona una categoría</option>
        {categorias.map(categoria => <option key={categoria.id} value={categoria.nombre}>{categoria.nombre}</option>)}
      </CampoFormulario>
      <CampoFormulario etiqueta="Descripción" identificador="producto-descripcion" nombre="descripcion" multilinea valor={valores.descripcion} error={errores.descripcion} alCambiar={cambiarCampo} />
      <CampoFormulario etiqueta="Emoji" identificador="producto-emoji" nombre="emoji" valor={valores.emoji} error={errores.emoji} alCambiar={cambiarCampo} />
      <CampoFormulario etiqueta="Precio en CLP" identificador="producto-precio" nombre="precio" tipo="number" valor={valores.precio} error={errores.precio} alCambiar={cambiarCampo} />
      <CampoFormulario etiqueta="Stock disponible" identificador="producto-stock" nombre="stockDisponible" tipo="number" valor={valores.stockDisponible} error={errores.stockDisponible} alCambiar={cambiarCampo} />
      <div className="d-flex gap-2">
        <Boton tipo="submit" deshabilitado={enviando}>{enviando ? 'Guardando producto…' : 'Guardar producto'}</Boton>
        <Boton clase="btn btn-secondary" alPresionar={alCancelar}>Cancelar</Boton>
      </div>
      </fieldset>
    </form>
  );
}
