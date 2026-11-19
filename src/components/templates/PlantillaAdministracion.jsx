import Boton from '../atoms/Boton.jsx';

export default function PlantillaAdministracion({ seccionActiva, alCambiarSeccion, soloLectura = false, children }) {
  function mostrarResumen() {
    alCambiarSeccion('resumen');
  }
  function mostrarProductos() {
    alCambiarSeccion('productos');
  }
  function mostrarUsuarios() {
    alCambiarSeccion('usuarios');
  }
  return (
    <section aria-labelledby="titulo-panel-administracion">
      <h1 id="titulo-panel-administracion">Panel administrativo</h1>
      <p className="alert alert-warning">Los servicios autorizan cada operación. El pago es simulado y las existencias son de demostración.</p>
      <nav aria-label="Secciones administrativas" className="d-flex flex-wrap gap-2 mb-4">
        {!soloLectura && <Boton alPresionar={mostrarResumen} clase="btn btn-outline-primary" presionado={seccionActiva === 'resumen'}>Resumen</Boton>}
        <Boton alPresionar={mostrarProductos} clase="btn btn-outline-primary" presionado={seccionActiva === 'productos'}>Productos</Boton>
        {!soloLectura && <Boton alPresionar={mostrarUsuarios} clase="btn btn-outline-primary" presionado={seccionActiva === 'usuarios'}>Usuarios</Boton>}
      </nav>
      {children}
    </section>
  );
}
