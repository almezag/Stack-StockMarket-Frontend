const serviciosPermitidos = ['usuarios', 'catalogo', 'compras'];
const rolesPermitidos = ['cliente', 'vendedor', 'administrador'];

function crearError(estado, codigo, mensaje, erroresCampos = {}) {
  const error = new Error(mensaje);
  error.estado = estado;
  error.codigo = codigo;
  error.erroresCampos = erroresCampos;
  return error;
}

function errorRespuesta(estado) {
  return crearError(estado, 'RESPUESTA_INVALIDA', 'El servicio devolvió una respuesta inválida.');
}

function esObjeto(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function esTexto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function copiarUsuario(usuario) {
  if (!esObjeto(usuario) || !['id', 'nombre', 'correo'].every(campo => esTexto(usuario[campo])) ||
      !rolesPermitidos.includes(usuario.rol)) {
    throw errorRespuesta(200);
  }
  // Nunca devolver propiedades adicionales, contraseñas ni el DTO de acceso.
  return { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol };
}

function crearRuta(servicio, ruta) {
  if (!serviciosPermitidos.includes(servicio) || typeof ruta !== 'string') {
    throw crearError(0, 'DESTINO_INVALIDO', 'El destino de la solicitud no está permitido.');
  }
  let rutaDecodificada = ruta;
  for (let intento = 0; intento < 8; intento += 1) {
    // Rechazar ambigüedades de proxy/URL, también con codificación repetida.
    if (!rutaDecodificada.startsWith('/') || rutaDecodificada.startsWith('//') ||
        /[\\?#:;\s\u0000-\u001f\u007f]/.test(rutaDecodificada) ||
        /%2f|%5c/i.test(rutaDecodificada) ||
        rutaDecodificada.split('/').some(segmento => segmento === '.' || segmento === '..')) {
      break;
    }
    if (!rutaDecodificada.includes('%')) return `/api/${servicio}${ruta}`;
    try {
      rutaDecodificada = decodeURIComponent(rutaDecodificada);
    } catch {
      break;
    }
  }
  throw crearError(0, 'DESTINO_INVALIDO', 'El destino de la solicitud no está permitido.');
}

function prepararPeticion({ metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  const cabecerasPropias = {};
  for (const [nombre, valor] of Object.entries(cabeceras)) {
    // El adaptador es el único dueño de Authorization. Cookie y Origin son del navegador.
    if (!['authorization', 'cookie', 'origin'].includes(nombre.toLowerCase())) {
      cabecerasPropias[nombre] = valor;
    }
  }
  const peticion = { method: metodo, credentials: 'include', headers: cabecerasPropias };
  if (cuerpo !== undefined) {
    // Serializar una vez: un 401 no debe alterar la compra ni su clave de idempotencia.
    for (const nombre of Object.keys(cabecerasPropias)) {
      if (nombre.toLowerCase() === 'content-type') delete cabecerasPropias[nombre];
    }
    cabecerasPropias['Content-Type'] = 'application/json';
    peticion.body = JSON.stringify(cuerpo);
  }
  return peticion;
}

// Cada instancia comparte su sesión entre futuros contextos, nunca entre dueños distintos.
// API pública: Usuario en login/renovar/obtenerSesion (null al restaurar sin cookie);
// Usuario en registro; undefined en salir/crearSesionInvitada; JSON o undefined en solicitar.
export function crearClienteApi({ fetch: fetchInyectado = globalThis.fetch } = {}) {
  let tokenAcceso = null;
  let usuarioActual = null;
  let generacionSesion = 0;
  let renovacionEnCurso = null;

  function comprobarGeneracion(generacion) {
    if (generacion !== generacionSesion) {
      throw crearError(0, 'SESION_CAMBIADA', 'La sesión cambió durante la solicitud.');
    }
  }

  function descartarSesion() {
    generacionSesion += 1;
    tokenAcceso = null;
    usuarioActual = null;
    renovacionEnCurso = null;
  }

  function guardarAcceso(datos, generacion) {
    comprobarGeneracion(generacion);
    if (!esObjeto(datos) || !esTexto(datos.tokenAcceso) || /\s/.test(datos.tokenAcceso) ||
        !Number.isSafeInteger(datos.expiraEn) || datos.expiraEn <= 0) {
      throw errorRespuesta(200);
    }
    const usuario = copiarUsuario(datos.usuario);
    tokenAcceso = datos.tokenAcceso;
    usuarioActual = usuario;
    // El rol viene del servicio; esta comprobación de forma no concede permisos.
    return { ...usuario };
  }

  async function enviar(ruta, peticion, token = null) {
    const opciones = { ...peticion, headers: { ...peticion.headers } };
    if (token) opciones.headers.Authorization = `Bearer ${token}`;
    let respuesta;
    try {
      respuesta = await fetchInyectado(ruta, opciones);
    } catch {
      // No adjuntar cause, URL, JWT ni mensaje técnico de fetch.
      throw crearError(0, 'ERROR_RED', 'No se pudo conectar con el servicio.');
    }
    if (respuesta.status === 204) return undefined;
    let datos;
    try {
      datos = await respuesta.json();
    } catch {
      throw errorRespuesta(respuesta.status);
    }
    if (!respuesta.ok) {
      // Solo el DTO público de error; nunca propagar HTML, trazas u otros campos.
      if (!esObjeto(datos) || !/^[A-Z][A-Z0-9_]{0,79}$/.test(datos.codigo) ||
          !esTexto(datos.mensaje) || datos.mensaje.length > 500 ||
          /[\u0000-\u001f\u007f]/.test(datos.mensaje) || !esObjeto(datos.erroresCampos) ||
          !Object.values(datos.erroresCampos).every(valor => typeof valor === 'string')) {
        throw errorRespuesta(respuesta.status);
      }
      throw crearError(respuesta.status, datos.codigo, datos.mensaje, { ...datos.erroresCampos });
    }
    return datos;
  }

  function enviarAutenticacion(accion, cuerpo) {
    return enviar(crearRuta('usuarios', `/autenticacion/${accion}`), prepararPeticion({ metodo: 'POST', cuerpo }));
  }

  async function login(credenciales) {
    // Una intención nueva invalida operaciones anteriores, incluso si el login falla.
    descartarSesion();
    const generacion = generacionSesion;
    const datos = await enviarAutenticacion('login', {
      correo: credenciales.correo, contrasena: credenciales.contrasena
    });
    return guardarAcceso(datos, generacion);
  }

  async function registro(perfil) {
    return copiarUsuario(await enviarAutenticacion('registro', perfil));
  }

  async function renovar() {
    if (renovacionEnCurso) return { ...await renovacionEnCurso.promesa };
    const generacion = generacionSesion;
    const renovacion = { promesa: null };
    renovacionEnCurso = renovacion;
    renovacion.promesa = (async function ejecutarRenovacion() {
      try {
        const datos = await enviarAutenticacion('renovar');
        return guardarAcceso(datos, generacion);
      } catch (error) {
        comprobarGeneracion(generacion);
        // No degradar un fallo autenticado a invitado ni borrar un login posterior.
        throw error;
      } finally {
        if (renovacionEnCurso === renovacion) renovacionEnCurso = null;
      }
    })();
    return { ...await renovacion.promesa };
  }

  // Restauración explícita al recargar, no GET /autenticacion/actual.
  async function obtenerSesion() {
    if (usuarioActual) return { ...usuarioActual };
    const generacion = generacionSesion;
    try {
      return await renovar();
    } catch (error) {
      comprobarGeneracion(generacion);
      if (error.estado === 401) return null;
      throw error;
    }
  }

  async function salir() {
    // Limpiar antes de HTTP: también ante error o respuestas de acceso tardías.
    descartarSesion();
    await enviarAutenticacion('salir');
  }

  async function crearSesionInvitada() {
    await enviar(crearRuta('compras', '/sesiones-invitadas'), prepararPeticion({ metodo: 'POST' }));
  }

  async function solicitar(servicio, ruta, opciones = {}) {
    const destino = crearRuta(servicio, ruta);
    const peticion = prepararPeticion(opciones);
    const tokenInicial = tokenAcceso;
    const generacion = generacionSesion;
    try {
      const datos = await enviar(destino, peticion, tokenInicial);
      comprobarGeneracion(generacion);
      return datos;
    } catch (error) {
      comprobarGeneracion(generacion);
      if (error.estado !== 401 || !tokenInicial) throw error;
      // Un 401 tardío del JWT anterior reutiliza el ya renovado sin rotar otra vez.
      if (tokenAcceso === tokenInicial) await renovar();
      comprobarGeneracion(generacion);
      if (!tokenAcceso) throw error;
      // Una sola repetición, también para compras, conservando cuerpo y cabeceras.
      const datos = await enviar(destino, peticion, tokenAcceso);
      comprobarGeneracion(generacion);
      return datos;
    }
  }

  return { login, registro, renovar, obtenerSesion, salir, crearSesionInvitada, solicitar };
}
