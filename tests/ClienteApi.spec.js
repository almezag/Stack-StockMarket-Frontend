import { crearClienteApi } from '../src/services/clienteApi.js';

// Datos ficticios; ninguna llamada sale al navegador ni necesita un backend.
const usuario = { id: 'usuario-prueba', nombre: 'Cliente Prueba', correo: 'prueba@gmail.com', rol: 'cliente' };
const credenciales = { correo: usuario.correo, contrasena: 'ClavePrueba123' };
const acceso = { tokenAcceso: 'jwt-inicial-prueba', expiraEn: 600, usuario };
const accesoRenovado = { ...acceso, tokenAcceso: 'jwt-renovado-prueba' };
const carrito = { articulos: [], subtotal: 0, envio: 0, total: 0 };

function respuesta(estado, cuerpo) {
  return {
    ok: estado >= 200 && estado < 300,
    status: estado,
    json: jasmine.createSpy('leer JSON').and.resolveTo(cuerpo)
  };
}

function respuestaError(estado, codigo, mensaje = 'Solicitud rechazada.', erroresCampos = {}) {
  return respuesta(estado, { codigo, mensaje, erroresCampos });
}

function promesaControlada() {
  let resolver;
  const promesa = new Promise(function prepararResolucion(resolve) { resolver = resolve; });
  return { promesa, resolver };
}

describe('Cliente API de usuarios, catálogo y compras', function describirClienteApi() {
  let fetchSimulado;
  let cliente;
  let escribirAlmacenamiento;

  beforeEach(function prepararCliente() {
    fetchSimulado = jasmine.createSpy('fetch simulado');
    cliente = crearClienteApi({ fetch: fetchSimulado });
    // Storage.prototype cubre tanto localStorage como sessionStorage.
    escribirAlmacenamiento = spyOn(Storage.prototype, 'setItem');
  });

  afterEach(function comprobarAusenciaDePersistencia() {
    expect(escribirAlmacenamiento).not.toHaveBeenCalled();
  });

  async function iniciarSesion() {
    fetchSimulado.and.resolveTo(respuesta(200, acceso));
    await cliente.login(credenciales);
    fetchSimulado.calls.reset();
  }

  function esperarPeticion(indice, ruta, metodo = 'GET', cuerpo, cabeceras = {}) {
    const opciones = { method: metodo, credentials: 'include', headers: { ...cabeceras } };
    if (cuerpo !== undefined) {
      opciones.headers['Content-Type'] = 'application/json';
      opciones.body = JSON.stringify(cuerpo);
    }
    expect(fetchSimulado.calls.argsFor(indice)).toEqual([ruta, opciones]);
  }

  it('ingresa con el DTO exacto y usa el JWT únicamente desde memoria', async function comprobarLogin() {
    fetchSimulado.and.returnValues(Promise.resolve(respuesta(200, acceso)), Promise.resolve(respuesta(200, carrito)));
    expect(await cliente.login(credenciales)).toEqual(usuario);
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/usuarios/autenticacion/login', 'POST', credenciales);
    esperarPeticion(1, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${acceso.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('admite fetch global por defecto sin realizar tráfico real', async function comprobarDependenciaPredeterminada() {
    const fetchGlobal = spyOn(globalThis, 'fetch').and.resolveTo(respuesta(200, []));
    const clientePredeterminado = crearClienteApi();
    expect(await clientePredeterminado.solicitar('catalogo', '/productos')).toEqual([]);
    expect(fetchGlobal).toHaveBeenCalledOnceWith('/api/catalogo/productos', {
      method: 'GET', credentials: 'include', headers: {}
    });
  });

  it('registra el perfil sin iniciar sesión ni crear una cuenta adicional', async function comprobarRegistro() {
    const perfil = {
      nombre: usuario.nombre, correo: usuario.correo, contrasena: credenciales.contrasena,
      confirmacion: credenciales.contrasena, rut: '12.345.678-5', telefono: '+56 9 1234 5678', comuna: 'Ñuñoa'
    };
    fetchSimulado.and.returnValues(Promise.resolve(respuesta(201, usuario)), Promise.resolve(respuesta(200, carrito)));
    expect(await cliente.registro(perfil)).toEqual(usuario);
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/usuarios/autenticacion/registro', 'POST', perfil);
    esperarPeticion(1, '/api/compras/carrito');
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('restaura explícitamente tras recargar mediante POST renovar y reconstruye el JWT', async function comprobarRestauracion() {
    fetchSimulado.and.returnValues(Promise.resolve(respuesta(200, accesoRenovado)), Promise.resolve(respuesta(200, usuario)));
    expect(await cliente.obtenerSesion()).toEqual(usuario);
    expect(await cliente.solicitar('usuarios', '/autenticacion/actual')).toEqual(usuario);
    esperarPeticion(0, '/api/usuarios/autenticacion/renovar', 'POST');
    esperarPeticion(1, '/api/usuarios/autenticacion/actual', 'GET', undefined, { Authorization: `Bearer ${accesoRenovado.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('actualiza la memoria al renovar directamente', async function comprobarRenovacion() {
    await iniciarSesion();
    fetchSimulado.and.returnValues(Promise.resolve(respuesta(200, accesoRenovado)), Promise.resolve(respuesta(200, carrito)));
    expect(await cliente.renovar()).toEqual(usuario);
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/usuarios/autenticacion/renovar', 'POST');
    esperarPeticion(1, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${accesoRenovado.tokenAcceso}` });
  });

  it('coordina renovaciones simultáneas en una sola petición', async function comprobarRenovacionUnica() {
    const renovacion = promesaControlada();
    fetchSimulado.and.returnValue(renovacion.promesa);
    const primera = cliente.renovar();
    const segunda = cliente.renovar();
    const resultados = Promise.all([primera, segunda]);
    renovacion.resolver(respuesta(200, accesoRenovado));
    expect(await resultados).toEqual([usuario, usuario]);
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    esperarPeticion(0, '/api/usuarios/autenticacion/renovar', 'POST');
  });

  it('solo convierte 401 en anónimo durante restauración explícita', async function comprobarRestauracionAnonima() {
    fetchSimulado.and.callFake(async function responderSinSesion(ruta) {
      return ruta.endsWith('/renovar')
        ? respuestaError(401, 'NO_AUTENTICADO')
        : respuesta(200, carrito);
    });
    expect(await cliente.obtenerSesion()).toBeNull();
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/usuarios/autenticacion/renovar', 'POST');
    esperarPeticion(1, '/api/compras/carrito');
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('propaga el 401 de renovación directa en lugar de fingir restauración anónima', async function comprobarRenovacionInvalida() {
    fetchSimulado.and.resolveTo(respuestaError(401, 'NO_AUTENTICADO'));
    await expectAsync(cliente.renovar()).toBeRejectedWith(jasmine.objectContaining({ estado: 401, codigo: 'NO_AUTENTICADO' }));
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('no oculta una caída del servicio al restaurar', async function comprobarRestauracionNoDisponible() {
    fetchSimulado.and.resolveTo(respuestaError(503, 'NO_DISPONIBLE'));
    await expectAsync(cliente.obtenerSesion()).toBeRejectedWith(jasmine.objectContaining({ estado: 503, codigo: 'NO_DISPONIBLE' }));
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('sale con cookie y descarta el JWT sin intentar analizar un 204', async function comprobarSalida() {
    await iniciarSesion();
    const sinContenido = respuesta(204);
    fetchSimulado.and.returnValues(Promise.resolve(sinContenido), Promise.resolve(respuesta(200, carrito)));
    expect(await cliente.salir()).toBeUndefined();
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/usuarios/autenticacion/salir', 'POST');
    esperarPeticion(1, '/api/compras/carrito');
    expect(sinContenido.json).not.toHaveBeenCalled();
  });

  it('aísla JWT y renovación en curso entre instancias', async function comprobarAislamiento() {
    await iniciarSesion();
    const otraInstancia = crearClienteApi({ fetch: fetchSimulado });
    fetchSimulado.and.resolveTo(respuesta(200, carrito));
    await otraInstancia.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/compras/carrito');
    const renovacion = promesaControlada();
    fetchSimulado.calls.reset();
    fetchSimulado.and.returnValue(renovacion.promesa);
    const resultados = Promise.all([cliente.renovar(), otraInstancia.renovar()]);
    renovacion.resolver(respuesta(200, accesoRenovado));
    await resultados;
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('coordina un único refresh para dos 401 y repite cada petición con el nuevo JWT', async function comprobarReintentoCoordinado() {
    await iniciarSesion();
    fetchSimulado.and.callFake(async function responderPorToken(ruta, opciones) {
      if (ruta.endsWith('/renovar')) return respuesta(200, accesoRenovado);
      if (opciones.headers.Authorization === `Bearer ${acceso.tokenAcceso}`) return respuestaError(401, 'NO_AUTENTICADO');
      return respuesta(200, carrito);
    });
    const resultados = await Promise.all([
      cliente.solicitar('compras', '/carrito'),
      cliente.solicitar('compras', '/carrito')
    ]);
    expect(resultados).toEqual([carrito, carrito]);
    expect(fetchSimulado).toHaveBeenCalledTimes(5);
    const llamadas = fetchSimulado.calls.allArgs();
    expect(llamadas.filter(([ruta]) => ruta.endsWith('/renovar')).length).toBe(1);
    expect(llamadas.filter(([, opciones]) => opciones.headers.Authorization === `Bearer ${acceso.tokenAcceso}`).length).toBe(2);
    expect(llamadas.filter(([, opciones]) => opciones.headers.Authorization === `Bearer ${accesoRenovado.tokenAcceso}`).length).toBe(2);
    llamadas.forEach(function comprobarSolicitud([ruta, opciones]) {
      if (ruta.endsWith('/renovar')) {
        expect(opciones).toEqual({ method: 'POST', credentials: 'include', headers: {} });
      } else {
        expect(ruta).toBe('/api/compras/carrito');
        expect(opciones).toEqual({ method: 'GET', credentials: 'include', headers: {
          Authorization: jasmine.stringMatching(/^Bearer jwt-(inicial|renovado)-prueba$/)
        } });
      }
    });
  });

  it('propaga un segundo 401 sin bucle ni degradación a invitado', async function comprobarLimiteReintento() {
    await iniciarSesion();
    fetchSimulado.and.returnValues(
      Promise.resolve(respuestaError(401, 'NO_AUTENTICADO')),
      Promise.resolve(respuesta(200, accesoRenovado)),
      Promise.resolve(respuestaError(401, 'SESION_INVALIDA'))
    );
    await expectAsync(cliente.solicitar('compras', '/carrito')).toBeRejectedWith(jasmine.objectContaining({ estado: 401, codigo: 'SESION_INVALIDA' }));
    esperarPeticion(0, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${acceso.tokenAcceso}` });
    esperarPeticion(1, '/api/usuarios/autenticacion/renovar', 'POST');
    esperarPeticion(2, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${accesoRenovado.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(3);
  });

  it('no reenvía como invitado si falla la renovación tras un 401 autenticado', async function comprobarFalloRenovacion() {
    await iniciarSesion();
    fetchSimulado.and.resolveTo(respuestaError(401, 'NO_AUTENTICADO'));
    await expectAsync(cliente.solicitar('compras', '/carrito')).toBeRejectedWith(jasmine.objectContaining({ estado: 401 }));
    esperarPeticion(1, '/api/usuarios/autenticacion/renovar', 'POST');
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('propaga 403 sin renovar ni recurrir a sesión invitada', async function comprobarPermisoDenegado() {
    await iniciarSesion();
    fetchSimulado.and.resolveTo(respuestaError(403, 'SIN_PERMISO'));
    await expectAsync(cliente.solicitar('compras', '/carrito')).toBeRejectedWith(jasmine.objectContaining({ estado: 403, codigo: 'SIN_PERMISO' }));
    esperarPeticion(0, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${acceso.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('crea sesión invitada y opera el carrito solo con cookie, sin Origin manual ni cuenta', async function comprobarInvitado() {
    const sinContenido = respuesta(204);
    fetchSimulado.and.returnValues(
      Promise.resolve(sinContenido), Promise.resolve(respuesta(200, carrito)),
      Promise.resolve(respuesta(200, carrito)), Promise.resolve(sinContenido)
    );
    expect(await cliente.crearSesionInvitada()).toBeUndefined();
    expect(await cliente.solicitar('compras', '/carrito')).toEqual(carrito);
    await cliente.solicitar('compras', '/carrito/articulos/producto-prueba', { metodo: 'PUT', cuerpo: { cantidad: 2 } });
    expect(await cliente.solicitar('compras', '/carrito/articulos/producto-prueba', { metodo: 'DELETE' })).toBeUndefined();
    esperarPeticion(0, '/api/compras/sesiones-invitadas', 'POST');
    esperarPeticion(1, '/api/compras/carrito');
    esperarPeticion(2, '/api/compras/carrito/articulos/producto-prueba', 'PUT', { cantidad: 2 });
    esperarPeticion(3, '/api/compras/carrito/articulos/producto-prueba', 'DELETE');
    expect(sinContenido.json).not.toHaveBeenCalled();
    expect(fetchSimulado).toHaveBeenCalledTimes(4);
  });

  it('propaga el 401 invitado sin renovar ni recrear silenciosamente su carrito', async function comprobarInvitadoVencido() {
    fetchSimulado.and.resolveTo(respuestaError(401, 'NO_AUTENTICADO'));
    await expectAsync(cliente.solicitar('compras', '/carrito')).toBeRejectedWith(jasmine.objectContaining({ estado: 401 }));
    esperarPeticion(0, '/api/compras/carrito');
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('mapea el error JSON común preservando código, mensaje y errores por campo', async function comprobarErrorValidacion() {
    const erroresCampos = { correo: 'Correo inválido.' };
    fetchSimulado.and.resolveTo(respuestaError(400, 'VALIDACION', 'Revisa los datos enviados.', erroresCampos));
    await expectAsync(cliente.login(credenciales)).toBeRejectedWith(jasmine.objectContaining({
      estado: 400, codigo: 'VALIDACION', message: 'Revisa los datos enviados.', erroresCampos
    }));
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('conserva Idempotency-Key exacta ante 503 y deja el reintento de compra al llamador', async function comprobarCompraNoDisponible() {
    const cuerpo = {
      destinatario: { nombre: usuario.nombre, rut: '12.345.678-5', correo: usuario.correo, telefono: '+56 9 1234 5678' },
      entrega: { tipo: 'retiro' }, metodoPago: 'tienda'
    };
    const cabeceras = { 'Idempotency-Key': 'Compra-Prueba_Aa-001' };
    fetchSimulado.and.resolveTo(respuestaError(503, 'NO_DISPONIBLE'));
    const opciones = { metodo: 'POST', cuerpo, cabeceras };
    await expectAsync(cliente.solicitar('compras', '/compras', opciones)).toBeRejectedWith(jasmine.objectContaining({ estado: 503, codigo: 'NO_DISPONIBLE' }));
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    esperarPeticion(0, '/api/compras/compras', 'POST', cuerpo, cabeceras);
    expect(cabeceras).toEqual({ 'Idempotency-Key': 'Compra-Prueba_Aa-001' });
    fetchSimulado.and.resolveTo(respuesta(201, { id: 'compra-prueba', estado: 'CONFIRMADA' }));
    expect(await cliente.solicitar('compras', '/compras', opciones)).toEqual({ id: 'compra-prueba', estado: 'CONFIRMADA' });
    esperarPeticion(1, '/api/compras/compras', 'POST', cuerpo, cabeceras);
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it('rechaza fallos de red con Error saneado, sin filtrar el mensaje técnico ni fingir éxito', async function comprobarFalloRed() {
    fetchSimulado.and.rejectWith(new TypeError('Detalle técnico privado: jwt-inicial-prueba'));
    let errorRecibido;
    try {
      await cliente.solicitar('catalogo', '/productos');
    } catch (error) {
      errorRecibido = error;
    }
    expect(errorRecibido instanceof Error).toBeTrue();
    expect(errorRecibido.message.length).toBeGreaterThan(0);
    expect(errorRecibido.message).not.toContain('Detalle técnico privado');
    expect(errorRecibido.message).not.toContain(acceso.tokenAcceso);
    expect(JSON.stringify(errorRecibido)).not.toContain('Detalle técnico privado');
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('reutiliza el JWT vigente cuando llega tarde otro 401 del token anterior', async function comprobar401Tardio() {
    await iniciarSesion();
    const respuestaTardia = promesaControlada();
    fetchSimulado.and.returnValues(
      respuestaTardia.promesa,
      Promise.resolve(respuestaError(401, 'NO_AUTENTICADO')),
      Promise.resolve(respuesta(200, accesoRenovado)),
      Promise.resolve(respuesta(200, carrito)),
      Promise.resolve(respuesta(200, carrito))
    );
    const peticionTardia = cliente.solicitar('compras', '/carrito');
    expect(await cliente.solicitar('compras', '/carrito')).toEqual(carrito);
    respuestaTardia.resolver(respuestaError(401, 'NO_AUTENTICADO'));
    expect(await peticionTardia).toEqual(carrito);
    esperarPeticion(2, '/api/usuarios/autenticacion/renovar', 'POST');
    esperarPeticion(4, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${accesoRenovado.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(5);
  });

  ['login', 'renovar'].forEach(function definirAccesoTardio(accion) {
    it(`descarta la respuesta tardía de ${accion} después de salir`, async function comprobarSalidaDuranteAcceso() {
      await iniciarSesion();
      const accesoTardio = promesaControlada();
      fetchSimulado.and.returnValues(
        accesoTardio.promesa, Promise.resolve(respuesta(204)), Promise.resolve(respuesta(200, carrito))
      );
      const operacion = accion === 'login' ? cliente.login(credenciales) : cliente.renovar();
      const rechazo = expectAsync(operacion).toBeRejectedWith(jasmine.objectContaining({ codigo: 'SESION_CAMBIADA' }));
      await cliente.salir();
      accesoTardio.resolver(respuesta(200, accesoRenovado));
      await rechazo;
      await cliente.solicitar('compras', '/carrito');
      esperarPeticion(2, '/api/compras/carrito');
      expect(fetchSimulado).toHaveBeenCalledTimes(3);
    });
  });

  it('descarta el JWT al salir aunque HTTP falle y propaga ese fallo', async function comprobarSalidaFallida() {
    await iniciarSesion();
    fetchSimulado.and.rejectWith(new TypeError('Detalle privado de transporte'));
    await expectAsync(cliente.salir()).toBeRejectedWith(jasmine.objectContaining({ estado: 0, codigo: 'ERROR_RED' }));
    fetchSimulado.and.resolveTo(respuesta(200, carrito));
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(0, '/api/usuarios/autenticacion/salir', 'POST');
    esperarPeticion(1, '/api/compras/carrito');
  });

  it('no borra un nuevo login ni repite una petición del dueño anterior ante un fallo tardío', async function comprobarCambioDeDueno() {
    await iniciarSesion();
    const peticionAnterior = promesaControlada();
    fetchSimulado.and.returnValues(
      peticionAnterior.promesa, Promise.resolve(respuesta(200, accesoRenovado)), Promise.resolve(respuesta(200, carrito))
    );
    const rechazo = expectAsync(cliente.solicitar('compras', '/carrito')).toBeRejectedWith(
      jasmine.objectContaining({ codigo: 'SESION_CAMBIADA' })
    );
    await cliente.login(credenciales);
    peticionAnterior.resolver(respuestaError(401, 'NO_AUTENTICADO'));
    await rechazo;
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(2, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${accesoRenovado.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(3);
  });

  it('repite una compra tras 401 con el mismo cuerpo y clave aunque el llamador los modifique', async function comprobarInstantaneaDeCompra() {
    await iniciarSesion();
    const primerIntento = promesaControlada();
    const cuerpo = { entrega: { tipo: 'retiro' }, metodoPago: 'tienda' };
    const cabeceras = { 'Idempotency-Key': 'Compra-Renovacion_Aa-001' };
    fetchSimulado.and.returnValues(
      primerIntento.promesa, Promise.resolve(respuesta(200, accesoRenovado)), Promise.resolve(respuesta(201, { id: 'compra-prueba' }))
    );
    const compra = cliente.solicitar('compras', '/compras', { metodo: 'POST', cuerpo, cabeceras });
    cuerpo.metodoPago = 'transferencia';
    cabeceras['Idempotency-Key'] = 'Otra-Clave';
    primerIntento.resolver(respuestaError(401, 'NO_AUTENTICADO'));
    expect(await compra).toEqual({ id: 'compra-prueba' });
    const cuerpoOriginal = { entrega: { tipo: 'retiro' }, metodoPago: 'tienda' };
    esperarPeticion(0, '/api/compras/compras', 'POST', cuerpoOriginal, {
      'Idempotency-Key': 'Compra-Renovacion_Aa-001', Authorization: `Bearer ${acceso.tokenAcceso}`
    });
    esperarPeticion(2, '/api/compras/compras', 'POST', cuerpoOriginal, {
      'Idempotency-Key': 'Compra-Renovacion_Aa-001', Authorization: `Bearer ${accesoRenovado.tokenAcceso}`
    });
    expect(fetchSimulado).toHaveBeenCalledTimes(3);
  });

  it('posee Authorization y devuelve copias de usuario sin aceptar Cookie u Origin manuales', async function comprobarCabecerasPropias() {
    await iniciarSesion();
    const copia = await cliente.obtenerSesion();
    copia.rol = 'administrador';
    expect(await cliente.obtenerSesion()).toEqual(usuario);
    fetchSimulado.and.resolveTo(respuesta(200, carrito));
    await cliente.solicitar('compras', '/carrito', { cabeceras: {
      authorization: 'Bearer ajeno', Authorization: 'Bearer otro', Cookie: 'invitado=ajeno', Origin: 'https://externo.invalid'
    } });
    esperarPeticion(0, '/api/compras/carrito', 'GET', undefined, { Authorization: `Bearer ${acceso.tokenAcceso}` });
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('sanea errores de JSON sin incluir el detalle técnico ni afirmar éxito', async function comprobarJsonInvalido() {
    const respuestaInvalida = respuesta(200);
    respuestaInvalida.json.and.rejectWith(new SyntaxError('Detalle privado del servidor'));
    fetchSimulado.and.resolveTo(respuestaInvalida);
    await expectAsync(cliente.solicitar('catalogo', '/productos')).toBeRejectedWith(jasmine.objectContaining({
      estado: 200, codigo: 'RESPUESTA_INVALIDA', message: 'El servicio devolvió una respuesta inválida.'
    }));
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });

  it('no guarda JWT si el DTO de usuario está incompleto', async function comprobarAccesoInvalido() {
    fetchSimulado.and.returnValues(
      Promise.resolve(respuesta(200, { ...acceso, usuario: { id: usuario.id } })),
      Promise.resolve(respuesta(200, carrito))
    );
    await expectAsync(cliente.login(credenciales)).toBeRejectedWith(jasmine.objectContaining({ codigo: 'RESPUESTA_INVALIDA' }));
    await cliente.solicitar('compras', '/carrito');
    esperarPeticion(1, '/api/compras/carrito');
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  [
    ['externo', '/productos'], ['https://externo.invalid', '/productos'],
    ['usuarios', 'https://externo.invalid/datos'], ['usuarios', '//externo.invalid/datos'],
    ['usuarios', '/../compras/carrito'], ['usuarios', '/autenticacion/../../compras/carrito'],
    ['usuarios', '/%2e%2e/compras/carrito'], ['usuarios', '/..%2fcompras/carrito'],
    ['usuarios', '/%252e%252e/compras/carrito'], ['usuarios', '/..\\compras/carrito']
  ].forEach(function definirRutaRechazada([servicio, ruta]) {
    it(`rechaza destino inseguro ${servicio} ${ruta} antes de enviar credenciales`, async function comprobarDestino() {
      await iniciarSesion();
      await expectAsync(cliente.solicitar(servicio, ruta)).toBeRejectedWithError();
      expect(fetchSimulado).not.toHaveBeenCalled();
    });
  });
});
