import { useUsuarios } from '../hooks/useUsuarios.js';
import FormularioRegistro from '../components/organisms/FormularioRegistro.jsx';

export default function PaginaRegistro() {
  const { usuarioActual, listo } = useUsuarios();
  if (!listo) return <p role="status">Restaurando sesión…</p>;
  if (usuarioActual?.rol === 'vendedor') return <p role="alert">El vendedor solo puede consultar productos y órdenes.</p>;
  return (
    <section className="col-lg-7 mx-auto" aria-labelledby="titulo-registro">
      <h1 id="titulo-registro">Crear una cuenta</h1>
      <p>Registro de clientes mediante el servicio de usuarios. Usa datos ficticios.</p>
      <FormularioRegistro />
    </section>
  );
}
