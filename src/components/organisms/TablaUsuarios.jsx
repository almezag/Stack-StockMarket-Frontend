import { useUsuarios } from '../../hooks/useUsuarios.js';
import { validarCambioAdministrador } from '../../utils/validarAdministracion.js';
import Boton from '../atoms/Boton.jsx';

export default function TablaUsuarios({ usuarios, alEditar, alEliminar, ocupado = false }) {
  const { usuarioActual } = useUsuarios();
  return (
    <div className="table-responsive">
      <table className="table table-striped align-middle" aria-label="Usuarios administrados">
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Correo</th>
            <th scope="col">Rol</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map(function mostrarUsuario(usuario) {
            const proteccion = validarCambioAdministrador(usuarios, usuarioActual, usuario, null, true);
            function editarUsuario() {
              alEditar(usuario);
            }
            function eliminarUsuario() {
              alEliminar(usuario.id);
            }
            return (
              <tr key={usuario.id}>
                <th scope="row">{usuario.nombre}</th>
                <td>{usuario.correo}</td>
                <td>{{ administrador: 'Administrador', vendedor: 'Vendedor', cliente: 'Cliente' }[usuario.rol]}</td>
                <td>
                  <div className="d-flex flex-wrap gap-2">
                    <Boton deshabilitado={ocupado} alPresionar={editarUsuario} etiquetaAccesible={`Editar ${usuario.nombre}`}>
                      Editar
                    </Boton>
                    <Boton
                      deshabilitado={ocupado || Boolean(proteccion)} alPresionar={eliminarUsuario}
                      clase="btn btn-outline-danger"
                      etiquetaAccesible={`Eliminar ${usuario.nombre}`}
                    >
                      Eliminar
                    </Boton>
                  </div>
                  {proteccion && <p className="small">{proteccion}</p>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {usuarios.length === 0 && <p>No hay usuarios registrados.</p>}
    </div>
  );
}
