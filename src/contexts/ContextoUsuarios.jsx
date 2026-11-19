import { createContext, useEffect, useRef, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { normalizarCorreo, validarRegistro, validarInicioSesion } from '../utils/validarFormularios.js';
import { adaptarLista, adaptarUsuario, rutaConId } from '../services/adaptarDatosApi.js';

export const ContextoUsuarios = createContext(null);

export function ProveedorUsuarios({ children }) {
  const api = useApi();
  const control = useRef({ activo: false, generacion: 0, usuario: null, listo: false, error: '' });
  const [estado, establecerEstado] = useState({ ...control.current });
  const [lista, establecerLista] = useState({ generacion: 0, usuarios: [], listo: false });
  const [errorOperacion, establecerErrorOperacion] = useState('');
  const secuenciaLista = useRef(0);
  const operacion = useRef(null);

  function vigente(generacion) {
    return control.current.activo && control.current.generacion === generacion;
  }
  function comprobarSesion(generacion) {
    if (!vigente(generacion)) {
      const error = new Error('La sesión cambió durante la operación.');
      error.codigo = 'SESION_CAMBIADA';
      throw error;
    }
  }
  function publicar(datos) {
    Object.assign(control.current, datos);
    establecerEstado({ ...control.current });
  }
  function cambiarIdentidad() {
    const generacion = control.current.generacion + 1;
    publicar({ generacion, usuario: null, listo: false, error: '' });
    establecerLista({ generacion, usuarios: [], listo: false });
    establecerErrorOperacion('');
    operacion.current = null;
    secuenciaLista.current += 1;
    return generacion;
  }
  async function refrescarUsuarios(generacion = estado.generacion) {
    comprobarSesion(generacion);
    if (control.current.usuario?.rol !== 'administrador') throw new Error('Solo un administrador puede consultar las cuentas.');
    const secuencia = ++secuenciaLista.current;
    const datos = await api.solicitar('usuarios', '/usuarios');
    comprobarSesion(generacion);
    const usuarios = adaptarLista(datos, adaptarUsuario);
    if (secuencia === secuenciaLista.current) establecerLista({ generacion, usuarios, listo: true });
    return usuarios;
  }

  useEffect(function restaurarSesion() {
    let cancelado = false;
    control.current.activo = true;
    const generacion = control.current.generacion;
    publicar({ listo: false, error: '' });
    async function restaurar() {
      try {
        const usuario = await api.obtenerSesion();
        if (cancelado || !vigente(generacion)) return;
        publicar({ usuario, listo: true });
        if (usuario?.rol === 'administrador') await refrescarUsuarios(generacion);
      } catch (error) {
        if (!cancelado && vigente(generacion)) publicar({ listo: true, error: error.message });
      }
    }
    restaurar();
    return () => {
      cancelado = true;
      control.current.activo = false;
      control.current.generacion += 1;
    };
  }, [api]);

  async function registrarUsuario(valores) {
    if (Object.keys(validarRegistro(valores)).length) throw new Error('Revisa los campos del registro.');
    const generacion = control.current.generacion;
    comprobarSesion(generacion);
    // Lista explícita: el registro público nunca envía un rol ni guarda credenciales.
    const usuario = await api.registro({
      nombre: valores.nombre.trim(), correo: normalizarCorreo(valores.correo),
      contrasena: valores.contrasena, confirmacion: valores.confirmacion,
      rut: valores.rut.trim(), telefono: valores.telefono.trim(), comuna: valores.comuna
    });
    comprobarSesion(generacion);
    if (usuario.rol !== 'cliente') throw new Error('El servicio devolvió un perfil de registro inválido.');
    return usuario;
  }
  async function iniciarSesion(valores, rolEsperado = 'cliente') {
    if (Object.keys(validarInicioSesion(valores)).length) throw new Error('Revisa los campos de inicio de sesión.');
    if (!['cliente', 'administrador', 'vendedor'].includes(rolEsperado)) throw new Error('El tipo de acceso no es válido.');
    comprobarSesion(control.current.generacion);
    const generacion = cambiarIdentidad();
    try {
      const usuario = await api.login({ correo: normalizarCorreo(valores.correo), contrasena: valores.contrasena });
      comprobarSesion(generacion);
      // El acceso administrativo también sirve al vendedor; la ruta decide qué vistas mostrar.
      const permitido = usuario.rol === rolEsperado || (rolEsperado === 'administrador' && usuario.rol === 'vendedor');
      if (!permitido) {
        await api.salir();
        comprobarSesion(generacion);
        throw new Error(rolEsperado === 'cliente'
          ? 'Esta cuenta es administrativa. Ingresa desde el acceso administrativo.'
          : 'Esta cuenta es de cliente. No tiene acceso administrativo.');
      }
      publicar({ usuario, listo: true, error: '' });
      if (usuario.rol === 'administrador') await refrescarUsuarios(generacion);
      comprobarSesion(generacion);
      return usuario;
    } catch (error) {
      if (vigente(generacion)) publicar({ listo: true, error: error.message });
      throw error;
    }
  }
  async function cerrarSesion() {
    comprobarSesion(control.current.generacion);
    const generacion = cambiarIdentidad();
    try {
      await api.salir();
      comprobarSesion(generacion);
      publicar({ listo: true, error: '' });
    } catch (error) {
      if (vigente(generacion)) publicar({ listo: true, error: error.message });
      throw error;
    }
  }
  function exigirAdministrador() {
    comprobarSesion(estado.generacion);
    if (!control.current.listo || control.current.usuario?.rol !== 'administrador') {
      throw new Error('Solo un administrador puede modificar estos datos.');
    }
    return control.current.usuario;
  }
  async function modificarUsuario(ruta, opciones) {
    exigirAdministrador();
    const generacion = control.current.generacion;
    if (operacion.current === generacion) throw new Error('Espera a que termine la operación actual.');
    operacion.current = generacion;
    establecerErrorOperacion('');
    try {
      const datos = await api.solicitar('usuarios', ruta, opciones);
      comprobarSesion(generacion);
      const usuario = datos === undefined ? undefined : adaptarUsuario(datos);
      if (usuario?.id === control.current.usuario?.id) publicar({ usuario });
      await refrescarUsuarios(generacion);
      return usuario;
    } catch (error) {
      if (vigente(generacion)) establecerErrorOperacion(error.message);
      throw error;
    } finally {
      if (operacion.current === generacion) operacion.current = null;
    }
  }
  function guardarUsuario(valores, identificador = null) {
    const cuerpo = { nombre: valores.nombre.trim(), correo: normalizarCorreo(valores.correo), rol: valores.rol };
    if (!identificador || valores.contrasena) cuerpo.contrasena = valores.contrasena;
    return modificarUsuario(identificador ? rutaConId('/usuarios', identificador) : '/usuarios', {
      metodo: identificador ? 'PUT' : 'POST', cuerpo
    });
  }
  function eliminarUsuario(identificador) {
    return modificarUsuario(rutaConId('/usuarios', identificador), { metodo: 'DELETE' });
  }

  return <ContextoUsuarios.Provider value={{
    usuarios: lista.generacion === estado.generacion ? lista.usuarios : [],
    usuarioActual: estado.usuario, listo: estado.listo, errorInicializacion: estado.error,
    usuariosListos: lista.generacion === estado.generacion && lista.listo,
    // Compatibilidad: ya no hay persistencia local que pueda emitir avisos EV2.
    persistenciaDisponible: true, backendDisponible: !estado.error && !errorOperacion, errorOperacion,
    generacionSesion: estado.generacion, comprobarSesion,
    obtenerEstadoSesion: () => ({ ...control.current }),
    registrarUsuario, iniciarSesion, cerrarSesion, guardarUsuario, eliminarUsuario,
    exigirAdministrador, refrescarUsuarios
  }}>{children}</ContextoUsuarios.Provider>;
}
