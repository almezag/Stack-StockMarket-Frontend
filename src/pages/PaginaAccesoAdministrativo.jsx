import { Navigate } from 'react-router-dom';
import { useUsuarios } from '../hooks/useUsuarios.js';
import FormularioInicioSesion from '../components/organisms/FormularioInicioSesion.jsx';

export default function PaginaAccesoAdministrativo() {
  const { usuarioActual } = useUsuarios();
  if (['administrador', 'vendedor'].includes(usuarioActual?.rol)) {
    return <Navigate to="/panel-administracion" replace />;
  }
  return (
    <section aria-labelledby="titulo-acceso-administrativo">
      <h1 id="titulo-acceso-administrativo">Acceso administrativo</h1>
      <p>Utiliza una cuenta con rol administrador o vendedor. El ingreso público sigue siendo exclusivo para clientes.</p>
      <p className="alert alert-warning">Los permisos se comprueban también en cada servicio. La revocación de JWT en otros servicios puede tardar hasta diez minutos.</p>
      <FormularioInicioSesion rolEsperado="administrador" />
    </section>
  );
}
