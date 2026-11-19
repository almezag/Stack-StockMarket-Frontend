import Boton from '../atoms/Boton.jsx';

export default function TablaProductos({ productos, alEditar, alEliminar, soloLectura = false, ocupado = false }) {
  return (
    <div className="table-responsive">
      <table className="table table-striped align-middle" aria-label="Productos administrados">
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Categoría</th>
            <th scope="col">Precio CLP</th>
            {!soloLectura && <th scope="col">Acciones</th>}
          </tr>
        </thead>
        <tbody>
          {productos.map(function mostrarProducto(producto) {
            function editarProducto() {
              alEditar(producto);
            }
            function eliminarProducto() {
              alEliminar(producto.id);
            }
            return (
              <tr key={producto.id}>
                <th scope="row">{producto.emoji} {producto.nombre}
                  <details><summary>Ver detalle de {producto.nombre}</summary><p>{producto.descripcion}</p><p>Stock disponible: {producto.stockDisponible}</p></details>
                </th>
                <td>{producto.categoria}</td>
                <td>${producto.precio.toLocaleString('es-CL')}</td>
                {!soloLectura && <td>
                  <div className="d-flex flex-wrap gap-2">
                    <Boton deshabilitado={ocupado} alPresionar={editarProducto} etiquetaAccesible={`Editar ${producto.nombre}`}>
                      Editar
                    </Boton>
                    <Boton
                      deshabilitado={ocupado} alPresionar={eliminarProducto}
                      clase="btn btn-outline-danger"
                      etiquetaAccesible={`Eliminar ${producto.nombre}`}
                    >
                      Eliminar
                    </Boton>
                  </div>
                </td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      {productos.length === 0 && <p>No hay productos registrados.</p>}
    </div>
  );
}
