import GraficosInventario, { resumirInventario } from './GraficosInventario.jsx';

export default function ResumenAdministracion({ productos, usuarios }) {
  const categorias = resumirInventario(productos);
  return (
    <section aria-labelledby="titulo-resumen-administracion">
      <h2 id="titulo-resumen-administracion">Resumen de administración</h2>
      <p>Productos: {productos.length}</p>
      <p>Usuarios: {usuarios.length}</p>
      <GraficosInventario categorias={categorias} />
      <h3>Productos por categoría</h3>
      <div className="table-responsive">
        <table id="distribucion-inventario" className="table table-striped" aria-label="Distribución por categoría">
          <thead>
            <tr>
              <th scope="col">Categoría</th>
              <th scope="col">Productos</th>
              <th scope="col">Proporción</th>
              <th scope="col">Stock disponible (unidades)</th>
            </tr>
          </thead>
          <tbody>
            {categorias.map(function mostrarCategoria({ categoria, cantidad, stock }) {
              const porcentaje = Math.round(cantidad / productos.length * 100);
              return (
                <tr key={categoria}>
                  <th scope="row">{categoria}</th>
                  <td>{cantidad}</td>
                  <td>{porcentaje}%</td>
                  <td>{stock}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {productos.length === 0 && <p>No hay productos para distribuir por categoría.</p>}
    </section>
  );
}
