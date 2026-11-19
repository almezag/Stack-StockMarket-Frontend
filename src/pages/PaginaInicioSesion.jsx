import FormularioInicioSesion from '../components/organisms/FormularioInicioSesion.jsx';

export default function PaginaInicioSesion() {
  return (
    <section className="col-lg-5 mx-auto" aria-labelledby="titulo-login">
      <h1 id="titulo-login">Ingresa a tu cuenta</h1>
      <p>Acceso de clientes validado por el servicio de usuarios.</p>
      <FormularioInicioSesion />
    </section>
  );
}
