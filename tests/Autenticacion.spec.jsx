import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Aplicacion from '../src/Aplicacion.jsx';
import { crearApiPruebas, cuentasPrueba } from './apoyoApi.js';

let api;
function mostrar(ruta = '/registro') {
  return render(<MemoryRouter initialEntries={[ruta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Aplicacion cliente={api.cliente} />
  </MemoryRouter>);
}
function escribir(nombre, valor) {
  fireEvent.change(screen.getByLabelText(nombre, { exact: true }), { target: { value: valor } });
}
async function disponible(nombre = 'Ingresar') {
  await waitFor(() => {
    if (screen.getByRole('button', { name: nombre }).disabled) throw new Error('El formulario sigue ocupado.');
  }, { timeout: 800 });
}
function registro(correo = '  CAMILA@gmail.com  ') {
  Object.entries({ 'Nombre completo': 'Camila Muñoz', RUT: '12.345.678-5', 'Correo electrónico': correo,
    Teléfono: '+56912345678', Comuna: 'Ñuñoa', Contraseña: 'ClaveDemo123', 'Confirmar contraseña': 'ClaveDemo123'
  }).forEach(([nombre, valor]) => escribir(nombre, valor));
}
async function ingresar(correo = 'cliente@gmail.com', contrasena = 'ClienteDemo123') {
  await disponible();
  escribir('Correo electrónico', correo);
  escribir('Contraseña', contrasena);
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
}
const llamadas = accion => api.solicitudes.filter(s => s.ruta.endsWith(`/${accion}`));

describe('Cuentas de clientes mediante HTTP simulado', function () {
  beforeEach(() => { api = crearApiPruebas(); localStorage.clear(); });
  afterEach(async () => {
    await act(async () => { api.liberar(); });
    expect(api.rutasInesperadas).toEqual([]);
    localStorage.clear();
  });

  it('no depende de escrituras locales para conservar las cuentas remotas', async function () {
    localStorage.setItem('stock_react_usuarios_v1', 'registro anterior');
    spyOn(Storage.prototype, 'setItem').and.throwError('Escritura denegada');
    mostrar('/login');
    await ingresar();
    await screen.findByText('Hola, Cliente Demo');
    expect(screen.queryByText(/No se pueden guardar nuevos cambios/)).toBeNull();
    expect(localStorage.getItem('stock_react_usuarios_v1')).toBe('registro anterior');
    expect(llamadas('login').length).toBe(1);
  });
  it('crea una cuenta remota, ingresa y cierra sesión sin guardar credenciales', async function () {
    const escritura = spyOn(Storage.prototype, 'setItem').and.callThrough();
    mostrar();
    await disponible('Crear cuenta');
    registro();
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(screen.getByRole('button', { name: 'Creando cuenta…' }).disabled).toBeTrue();
    await screen.findByText(/Cuenta creada/);
    expect(llamadas('registro')[0].cuerpo.correo).toBe('camila@gmail.com');
    expect(llamadas('registro')[0].cuerpo.rol).toBeUndefined();
    fireEvent.click(screen.getByRole('link', { name: 'Iniciar sesión ahora' }));
    await ingresar('camila@gmail.com', 'ClaveDemo123');
    await screen.findByText('Hola, Camila Muñoz');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await screen.findByRole('link', { name: 'Ingresar', exact: true });
    expect(screen.queryByText('Hola, Camila Muñoz')).toBeNull();
    expect(llamadas('salir').length).toBe(1);
    expect(escritura).not.toHaveBeenCalled();
  });
  it('asocia errores de RUT y confirmación sin solicitar registro inválido', async function () {
    mostrar(); await disponible('Crear cuenta'); registro();
    escribir('RUT', '12.345.678-9'); escribir('Confirmar contraseña', 'OtraClave123');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    const campo = screen.getByLabelText('RUT');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(campo.getAttribute('aria-describedby')).textContent).toContain('RUT');
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeTruthy();
    expect(llamadas('registro')).toEqual([]);
  });
  it('rechaza credenciales sin crear sesión', async function () {
    mostrar('/login'); await ingresar('cliente@gmail.com', 'Incorrecta123');
    await screen.findByText('Correo o contraseña incorrectos.');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });
  it('mantiene límites 8–64 y permite corregir registro', async function () {
    mostrar(); await disponible('Crear cuenta'); registro();
    for (const contrasena of ['corta', 'a'.repeat(65)]) {
      escribir('Contraseña', contrasena); escribir('Confirmar contraseña', contrasena);
      fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
      expect(screen.getByLabelText('Contraseña', { exact: true }).getAttribute('aria-invalid')).toBe('true');
      expect(screen.queryByText(/Cuenta creada/)).toBeNull();
    }
    escribir('Contraseña', 'a'.repeat(64)); escribir('Confirmar contraseña', 'a'.repeat(64));
    expect(screen.getByLabelText('Contraseña', { exact: true }).getAttribute('aria-invalid')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await screen.findByText(/Cuenta creada/);
  });
  it('valida correo y contraseña de login y permite corregirlos', async function () {
    mostrar('/login'); await disponible();
    escribir('Correo electrónico', 'sin-correo'); escribir('Contraseña', 'corta');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(screen.getByLabelText('Correo electrónico').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Contraseña').getAttribute('aria-invalid')).toBe('true');
    escribir('Correo electrónico', 'cliente@gmail.com'); escribir('Contraseña', 'a'.repeat(65));
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(screen.getByLabelText('Contraseña').getAttribute('aria-invalid')).toBe('true');
    escribir('Contraseña', 'ClienteDemo123'); fireEvent.blur(screen.getByLabelText('Contraseña'));
    expect(screen.getByLabelText('Contraseña').getAttribute('aria-invalid')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByText('Hola, Cliente Demo');
  });
  it('rechaza correo duplicado normalizado por el servicio', async function () {
    mostrar(); await disponible('Crear cuenta'); registro(' CLIENTE@gmail.com ');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await screen.findAllByText('Ya existe una cuenta con ese correo.');
    expect(screen.getByLabelText('Correo electrónico').getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByText(/Cuenta creada/)).toBeNull();
    expect(llamadas('registro').length).toBe(1);
  });
  it('rechaza administrador en login público y revoca el acceso obtenido', async function () {
    mostrar('/login'); await ingresar('admin@duoc.cl', 'AdminDemo123');
    await screen.findByText(/Esta cuenta es administrativa/);
    expect(llamadas('salir').length).toBe(1);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });
  it('restaura identidad remota e ignora nombre y rol locales', async function () {
    api = crearApiPruebas({ usuarioInicial: cuentasPrueba.cliente });
    localStorage.setItem('stock_react_sesion_v1', JSON.stringify({ nombre: 'Nombre falso', rol: 'administrador' }));
    mostrar('/login'); await screen.findByText('Hola, Cliente Demo');
    expect(screen.queryByText('Nombre falso')).toBeNull();
    expect(llamadas('renovar').length).toBe(1);
  });
  it('una sesión local desconocida no concede identidad ni altera datos remotos', async function () {
    localStorage.setItem('stock_react_sesion_v1', '{"usuarioId":"inexistente","rol":"administrador"}');
    mostrar('/login'); await disponible();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    await ingresar(); await screen.findByText('Hola, Cliente Demo');
  });
  it('un rol desconocido del servicio no concede una sesión', async function () {
    api = crearApiPruebas({ usuarioInicial: { ...cuentasPrueba.cliente, rol: 'superusuario' } });
    mostrar('/login'); await screen.findByText('El servicio devolvió una respuesta inválida.');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });
  it('JSON local corrupto no crea demostraciones ni restaura una sesión', async function () {
    localStorage.setItem('stock_react_usuarios_v1', '{'); localStorage.setItem('stock_react_sesion_v1', '[]');
    mostrar('/login'); await disponible();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    expect(localStorage.getItem('stock_react_usuarios_v1')).toBe('{');
  });
  it('registro e ingreso siguen disponibles con Storage denegado sin falsos avisos', async function () {
    spyOn(Storage.prototype, 'getItem').and.throwError('Denegado'); spyOn(Storage.prototype, 'setItem').and.throwError('Denegado');
    mostrar(); await disponible('Crear cuenta'); registro();
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' })); await screen.findByText(/Cuenta creada/);
    fireEvent.click(screen.getByRole('link', { name: 'Iniciar sesión ahora' }));
    await ingresar('camila@gmail.com', 'ClaveDemo123'); await screen.findByText('Hola, Camila Muñoz');
    expect(screen.queryByText(/No se pueden guardar nuevos cambios/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await screen.findByRole('link', { name: 'Ingresar', exact: true });
  });
  it('no informa éxito con registro 503 y permite reintentar sin criptografía local', async function () {
    api.fallarSiguiente('POST', '/api/usuarios/autenticacion/registro');
    mostrar(); await disponible('Crear cuenta'); registro();
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' })); await screen.findByText('Servicio no disponible.');
    expect(screen.queryByText(/Cuenta creada/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Crear cuenta' }).disabled).toBeFalse();
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' })); await screen.findByText(/Cuenta creada/);
  });
  it('distingue restauración 503 de una sesión anónima válida', async function () {
    api.fallarSiguiente('POST', '/api/usuarios/autenticacion/renovar');
    mostrar('/login'); await screen.findByText('Servicio no disponible.');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    expect(api.solicitudes.filter(s => s.ruta.includes('sesiones-invitadas'))).toEqual([]);
  });
  it('mantiene enlaces públicos y acceso administrativo operativo', function () {
    mostrar('/login'); const navegacion = within(screen.getByRole('navigation'));
    expect(navegacion.getByRole('link', { name: 'Crear cuenta' }).getAttribute('href')).toBe('/registro');
    expect(navegacion.getByRole('link', { name: 'Ingresar' }).getAttribute('aria-current')).toBe('page');
    expect(navegacion.getByRole('link', { name: 'Acceso administrativo' }).getAttribute('href')).toBe('/admin');
  });
});
