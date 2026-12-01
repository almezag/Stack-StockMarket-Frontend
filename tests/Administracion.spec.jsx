import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useContext } from 'react';
import { Chart } from 'chart.js';
import { MemoryRouter } from 'react-router-dom';
import Aplicacion from '../src/Aplicacion.jsx';
import { ProveedorApi } from '../src/contexts/ContextoApi.jsx';
import { ContextoUsuarios, ProveedorUsuarios } from '../src/contexts/ContextoUsuarios.jsx';
import { ContextoProductos, ProveedorProductos } from '../src/contexts/ContextoProductos.jsx';
import { crearApiPruebas, cuentasPrueba, idProductoPrueba, productosPrueba } from './apoyoApi.js';

let api;
let cuentas;
let catalogo;
function mostrar(ruta = '/admin') {
  return render(<MemoryRouter initialEntries={[ruta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Aplicacion cliente={api.cliente} />
  </MemoryRouter>);
}
function escribir(nombre, valor) { fireEvent.change(screen.getByLabelText(nombre, { exact: true }), { target: { value: valor } }); }
async function disponible() {
  await waitFor(() => { if (screen.getByRole('button', { name: 'Ingresar' }).disabled) throw new Error('Restaurando.'); }, { timeout: 800 });
}
async function ingresar() {
  await disponible(); escribir('Correo electrónico', 'admin@duoc.cl'); escribir('Contraseña', 'AdminDemo123');
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' })); await screen.findByRole('heading', { name: 'Panel administrativo', level: 1 });
  await screen.findByText('Productos: 18'); await screen.findByText('Usuarios: 2');
}
function productos() { fireEvent.click(screen.getByRole('button', { name: 'Productos', exact: true })); }
function usuarios() { fireEvent.click(screen.getByRole('button', { name: 'Usuarios', exact: true })); }
function completarProducto(nombre = 'Pan Integral', precio = '3000') {
  Object.entries({ 'Nombre del producto': nombre, Categoría: 'Panadería', Descripción: 'Pan integral de demostración.', Emoji: '🍞', 'Precio en CLP': precio, 'Stock disponible': '20' })
    .forEach(([campo, valor]) => escribir(campo, valor));
}
function completarUsuario(correo = 'ana@gmail.com') {
  Object.entries({ 'Nombre completo': 'Ana Pérez', 'Correo electrónico': correo, Rol: 'cliente', Contraseña: 'NuevaDemo123' })
    .forEach(([campo, valor]) => escribir(campo, valor));
}
const nuevoUsuario = { nombre: 'Ana Pérez', correo: 'ana@gmail.com', rol: 'cliente', contrasena: 'NuevaDemo123' };
const nuevoProducto = { nombre: 'Pan Integral', categoria: 'Panadería', descripcion: 'Pan integral.', emoji: '🍞', precio: 3000, stockDisponible: 20 };
async function publicoCliente(correo = 'cliente@gmail.com', contrasena = 'ClienteDemo123') {
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
  fireEvent.click(await screen.findByRole('link', { name: 'Ingresar', exact: true }));
  await disponible(); escribir('Correo electrónico', correo); escribir('Contraseña', contrasena);
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
}
function Observar() {
  cuentas = useContext(ContextoUsuarios); catalogo = useContext(ContextoProductos);
  return <p>{cuentas.listo && catalogo.listo ? 'Cuentas preparadas' : 'Cargando'}</p>;
}
async function contextos(usuario = cuentasPrueba.administrador) {
  api = crearApiPruebas({ usuarioInicial: usuario });
  render(<ProveedorApi cliente={api.cliente}><ProveedorUsuarios><ProveedorProductos><Observar /></ProveedorProductos></ProveedorUsuarios></ProveedorApi>);
  await screen.findByText('Cuentas preparadas');
  if (usuario?.rol === 'administrador') await waitFor(() => { if (cuentas.usuarios.length !== 2) throw new Error('Cargando directorio.'); }, { timeout: 800 });
}
async function guardarUsuario(valores, id) { await act(async () => { await cuentas.guardarUsuario(valores, id); }); }

describe('Administración integrada con HTTP simulado', function () {
  beforeEach(() => { api = crearApiPruebas(); cuentas = null; catalogo = null; localStorage.clear(); });
  afterEach(async () => {
    await act(async () => { api.liberar(); });
    expect(api.rutasInesperadas).toEqual([]);
    localStorage.clear();
  });
  it('niega panel anónimo y ofrece acceso administrativo real', async function () {
    mostrar('/panel-administracion'); await screen.findByText('Necesitas una sesión de administrador para acceder al panel.');
    expect(screen.queryByRole('button', { name: 'Productos', exact: true })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Ir al acceso administrativo' })); expect(screen.getByRole('heading', { name: 'Acceso administrativo' })).toBeTruthy();
  });
  it('niega panel al cliente sin destruir su identidad remota', async function () {
    api = crearApiPruebas({ usuarioInicial: cuentasPrueba.cliente }); mostrar('/panel-administracion');
    await screen.findByText('Necesitas una sesión de administrador para acceder al panel.'); expect(screen.getByText('Hola, Cliente Demo')).toBeTruthy();
    expect(api.solicitudes.filter(s => s.ruta.endsWith('/salir'))).toEqual([]);
    expect(document.querySelector('canvas')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Resumen de administración' })).toBeNull();
  });
  ['desconocido', 'eliminado', 'rol-invalido'].forEach(motivo => {
    it(`no concede administración por una sesión local ${motivo}`, async function () {
      localStorage.setItem('stock_react_sesion_v1', JSON.stringify({ usuarioId: motivo, rol: 'administrador' }));
      localStorage.setItem('stock_react_usuarios_v1', JSON.stringify([{ id: motivo, rol: 'administrador' }]));
      mostrar('/panel-administracion'); await screen.findByText('Necesitas una sesión de administrador para acceder al panel.');
      expect(screen.queryByRole('button', { name: 'Usuarios', exact: true })).toBeNull();
      expect(api.solicitudes.filter(s => s.ruta === '/api/usuarios/usuarios')).toEqual([]);
    });
  });
  it('representa conteos y stock real por categoría conservando la tabla', async function () {
    const datos = productosPrueba.slice(0, 3).map((producto, indice) => ({
      ...producto, categoria: indice < 2 ? 'Abarrotes' : 'Lácteos', stockDisponible: [7, 3, 0][indice]
    }));
    api = crearApiPruebas({ usuarioInicial: cuentasPrueba.administrador, productos: datos });
    mostrar('/panel-administracion'); await screen.findByText('Productos: 3');
    const distribucion = screen.getByRole('img', { name: 'Productos por categoría' });
    const stock = screen.getByRole('img', { name: 'Stock disponible por categoría' });
    expect(distribucion.tagName).toBe('CANVAS'); expect(stock.tagName).toBe('CANVAS');
    const dona = Chart.getChart(distribucion);
    const barras = Chart.getChart(stock);
    expect(dona.config.type).toBe('doughnut'); expect(barras.config.type).toBe('bar');
    expect(dona.data.labels).toEqual(['Abarrotes', 'Lácteos']);
    expect(dona.data.datasets[0].data).toEqual([2, 1]);
    expect(barras.data.labels).toEqual(dona.data.labels);
    expect(barras.data.datasets[0].data).toEqual([10, 0]);
    expect(dona.options.animation).toBeFalse(); expect(barras.options.animation).toBeFalse();
    const tabla = screen.getByRole('table', { name: 'Distribución por categoría' });
    expect(within(tabla).getByRole('row', { name: 'Abarrotes 2 67% 10' })).toBeTruthy();
    expect(within(tabla).getByRole('row', { name: 'Lácteos 1 33% 0' })).toBeTruthy();
  });
  it('mantiene consulta de vendedor sin resumen ni gráficos', async function () {
    api = crearApiPruebas({ usuarioInicial: cuentasPrueba.vendedor });
    mostrar('/panel-administracion'); await screen.findByRole('heading', { name: 'Consulta de productos' });
    expect(screen.queryByRole('heading', { name: 'Resumen de administración' })).toBeNull();
    expect(document.querySelector('canvas')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nuevo producto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Resumen', exact: true })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull();
  });
  it('muestra resumen remoto vacío sin NaN ni reposición local', async function () {
    api = crearApiPruebas({ usuarioInicial: cuentasPrueba.administrador, productos: [] }); mostrar('/panel-administracion');
    await screen.findByText('Productos: 0'); await screen.findByText('Usuarios: 2');
    expect(screen.getByText('No hay productos para distribuir por categoría.')).toBeTruthy(); expect(screen.queryByText(/NaN/)).toBeNull();
    expect(document.querySelector('canvas')).toBeNull();
    expect(screen.getByRole('table', { name: 'Distribución por categoría' })).toBeTruthy();
    productos(); expect(screen.getByText('No hay productos registrados.')).toBeTruthy();
  });
  it('ingresa, muestra conteos y restaura sesión por cookie al recargar', async function () {
    const interfaz = mostrar(); await ingresar(); expect(screen.getByRole('table', { name: 'Distribución por categoría' })).toBeTruthy();
    interfaz.unmount(); api.cliente = api.nuevoCliente(); mostrar('/panel-administracion'); await screen.findByText('Productos: 18');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' })); await screen.findByText('Necesitas una sesión de administrador para acceder al panel.');
    expect(api.solicitudes.filter(s => s.ruta.endsWith('/salir')).length).toBe(1);
  });
  it('crea, edita y elimina productos UUID y recotiza el carrito desde servidor', async function () {
    mostrar(); await ingresar(); productos(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo producto' })); completarProducto();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' })); await screen.findByText('Producto guardado.');
    const listado = await api.cliente.solicitar('catalogo', '/productos'); const pan = listado.find(p => p.nombre === 'Pan Integral'); expect(pan.id).toMatch(/^[0-9a-f-]{36}$/);
    fireEvent.click(screen.getByRole('link', { name: 'Catálogo', exact: true })); fireEvent.click(await screen.findByRole('button', { name: 'Agregar Pan Integral al carrito' }));
    await waitFor(() => { if (!screen.getByRole('link', { name: /Carrito/ }).textContent.includes('1')) throw new Error('Agregando.'); }, { timeout: 800 });
    fireEvent.click(screen.getByRole('link', { name: 'Panel administrativo' })); productos(); fireEvent.click(screen.getByRole('button', { name: 'Editar Pan Integral' }));
    escribir('Precio en CLP', '5000'); escribir('Stock disponible', '30'); fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' })); await screen.findByText('Producto guardado.');
    expect(api.solicitudes.some(s => s.metodo === 'PUT' && s.ruta.endsWith('/stock') && s.cuerpo.stockDisponible === 30)).toBeTrue();
    fireEvent.click(screen.getByRole('link', { name: /Carrito/ })); expect(screen.getByRole('region', { name: 'Resumen de compra' }).textContent).toContain('$7.990');
    fireEvent.click(screen.getByRole('link', { name: 'Panel administrativo' })); productos(); fireEvent.click(screen.getByRole('button', { name: 'Eliminar Pan Integral' })); await screen.findByText('Producto eliminado.');
    fireEvent.click(screen.getByRole('link', { name: /Carrito/ })); await screen.findByText('Tu carrito está vacío'); expect((await api.cliente.solicitar('compras', '/carrito')).articulos).toEqual([]);
  });
  it('publica edición y baja de catálogo y conserva ambas al remontar', async function () {
    const interfaz = mostrar(); await ingresar(); productos(); fireEvent.click(screen.getByRole('button', { name: 'Editar Arroz Grado 1 1kg' }));
    escribir('Nombre del producto', 'Arroz actualizado'); escribir('Precio en CLP', '7000'); fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' })); await screen.findByText('Producto guardado.');
    fireEvent.click(screen.getByRole('link', { name: 'Catálogo', exact: true })); expect(screen.getByRole('button', { name: 'Agregar Arroz actualizado al carrito' }).closest('article').textContent).toContain('$7.000');
    interfaz.unmount(); api.cliente = api.nuevoCliente(); mostrar('/panel-administracion'); await screen.findByText('Productos: 18'); productos();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Arroz actualizado' })); await screen.findByText('Producto eliminado.');
    fireEvent.click(screen.getByRole('link', { name: 'Catálogo', exact: true })); expect(screen.queryByRole('button', { name: 'Agregar Arroz actualizado al carrito' })).toBeNull(); expect(screen.getAllByRole('article').length).toBe(17);
  });
  it('valida producto, permite corregir precio y cancelar sin escribir', async function () {
    mostrar(); await ingresar(); productos(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo producto' })); fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(screen.getByLabelText('Nombre del producto').getAttribute('aria-invalid')).toBe('true'); expect(screen.getByLabelText('Descripción').getAttribute('aria-describedby')).toBe('producto-descripcion-error');
    completarProducto('Pan Integral', '0'); fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' })); expect(screen.getByText('Ingresa un precio entero positivo en pesos chilenos.')).toBeTruthy();
    escribir('Precio en CLP', '3000'); expect(screen.getByLabelText('Precio en CLP').getAttribute('aria-invalid')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' })); expect(screen.queryByRole('form', { name: 'Formulario de producto' })).toBeNull(); expect(api.solicitudes.filter(s => s.metodo === 'POST' && s.ruta.endsWith('/productos'))).toEqual([]);
  });
  it('rechaza credenciales de cliente en acceso administrativo y cierra ese acceso', async function () {
    mostrar(); await disponible(); escribir('Correo electrónico', 'cliente@gmail.com'); escribir('Contraseña', 'ClienteDemo123'); fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByText('Esta cuenta es de cliente. No tiene acceso administrativo.'); expect(screen.queryByRole('button', { name: 'Productos', exact: true })).toBeNull(); expect(api.solicitudes.some(s => s.ruta.endsWith('/salir'))).toBeTrue();
  });
  it('crea cliente por HTTP y permite login sin exponer credenciales en UI/Storage', async function () {
    const escritura = spyOn(Storage.prototype, 'setItem').and.callThrough(); mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo usuario' })); completarUsuario();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); await screen.findByText('Usuario guardado.'); expect(screen.queryByText(/PBKDF2|resumen|sal:/)).toBeNull();
    await publicoCliente('ana@gmail.com', 'NuevaDemo123'); await screen.findByText('Hola, Ana Pérez'); expect(escritura).not.toHaveBeenCalled();
  });
  it('rechaza duplicado normalizado y contraseña corta sin solicitud de alta', async function () {
    mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo usuario' })); completarUsuario(' CLIENTE@gmail.com '); escribir('Contraseña', 'corta');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); expect(screen.getByText('Ya existe una cuenta con ese correo.')).toBeTruthy();
    expect(screen.getByLabelText('Correo electrónico').getAttribute('aria-invalid')).toBe('true'); expect(screen.getByLabelText('Contraseña').getAttribute('aria-invalid')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' })); expect(screen.queryByRole('form', { name: 'Formulario de usuario' })).toBeNull(); expect(api.solicitudes.filter(s => s.metodo === 'POST' && s.ruta.endsWith('/usuarios'))).toEqual([]);
  });
  it('refleja protección del último administrador en botón y rechaza degradación en servidor', async function () {
    mostrar(); await ingresar(); usuarios(); expect(screen.getByRole('button', { name: 'Eliminar Administración Demo' }).disabled).toBeTrue();
    expect(screen.getByText('No puedes eliminar ni cambiar el rol del último administrador.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Editar Administración Demo' })); escribir('Rol', 'cliente'); fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' }));
    await within(screen.getByRole('form', { name: 'Formulario de usuario' })).findByText('No puedes eliminar ni cambiar el rol del último administrador.');
    expect((await api.cliente.solicitar('usuarios', '/usuarios')).find(cuenta => cuenta.id === cuentasPrueba.administrador.id).rol).toBe('administrador');
  });
  it('cambia contraseña remota y rechaza la anterior tras recarga', async function () {
    const interfaz = mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Editar Cliente Demo' })); escribir('Contraseña', 'CambioDemo456');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); await screen.findByText('Usuario guardado.');
    await publicoCliente('cliente@gmail.com', 'ClienteDemo123'); await screen.findByText('Correo o contraseña incorrectos.'); interfaz.unmount();
    api.cliente = api.nuevoCliente(); mostrar('/login'); await disponible(); escribir('Correo electrónico', 'cliente@gmail.com'); escribir('Contraseña', 'CambioDemo456'); fireEvent.click(screen.getByRole('button', { name: 'Ingresar' })); await screen.findByText('Hola, Cliente Demo');
  });
  it('elimina cliente remoto e impide volver a ingresar', async function () {
    mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Eliminar Cliente Demo' })); await screen.findByText('Usuario eliminado.');
    expect((await api.cliente.solicitar('usuarios', '/usuarios')).length).toBe(1); await publicoCliente(); await screen.findByText('Correo o contraseña incorrectos.'); expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });
  it('omite contraseña al editar y publica la identidad remota actualizada', async function () {
    await contextos(); await guardarUsuario({ nombre: 'Administradora Actualizada', correo: 'actualizada@duoc.cl', rol: 'administrador', contrasena: '' }, cuentasPrueba.administrador.id);
    expect(cuentas.usuarioActual.nombre).toBe('Administradora Actualizada'); expect(cuentas.usuarioActual.correo).toBe('actualizada@duoc.cl'); expect(cuentas.usuarioActual.credencial).toBeUndefined();
    expect(api.solicitudes.find(s => s.metodo === 'PUT').cuerpo.contrasena).toBeUndefined();
  });
  [cuentasPrueba.cliente, null].forEach(usuario => {
    it(`rechaza mutaciones directas para ${usuario?.rol ?? 'anónimo'} sin filtrar directorio privado`, async function () {
      await contextos(usuario);
      await expectAsync(cuentas.guardarUsuario(nuevoUsuario)).toBeRejectedWithError('Solo un administrador puede modificar estos datos.');
      await expectAsync(cuentas.eliminarUsuario(cuentasPrueba.cliente.id)).toBeRejectedWithError('Solo un administrador puede modificar estos datos.');
      await expectAsync(catalogo.guardarProducto(nuevoProducto)).toBeRejectedWithError('Solo un administrador puede modificar estos datos.');
      await expectAsync(catalogo.eliminarProducto(idProductoPrueba(1))).toBeRejectedWithError('Solo un administrador puede modificar estos datos.');
      expect(cuentas.usuarios).toEqual([]); expect(catalogo.productos.length).toBe(18);
    });
  });
  it('rechaza rol inventado y duplicado por HTTP directo del contexto', async function () {
    await contextos(); await expectAsync(cuentas.guardarUsuario({ ...nuevoUsuario, rol: 'superusuario' })).toBeRejectedWithError('Selecciona cliente, vendedor o administrador.');
    await expectAsync(cuentas.guardarUsuario({ ...nuevoUsuario, correo: ' CLIENTE@gmail.com ' })).toBeRejectedWithError('Ya existe una cuenta con ese correo.'); expect(cuentas.usuarios.length).toBe(2);
  });
  it('rechaza autoeliminación/autodegradación aunque haya otro administrador', async function () {
    await contextos(); await guardarUsuario({ ...nuevoUsuario, nombre: 'Otra Administradora', correo: 'otra@duoc.cl', rol: 'administrador' });
    await expectAsync(cuentas.eliminarUsuario(cuentasPrueba.administrador.id)).toBeRejectedWithError('No puedes eliminar tu propia cuenta ni quitarte el rol de administrador.');
    await expectAsync(cuentas.guardarUsuario({ ...cuentasPrueba.administrador, rol: 'cliente' }, cuentasPrueba.administrador.id)).toBeRejectedWithError('No puedes eliminar tu propia cuenta ni quitarte el rol de administrador.');
    const otra = cuentas.usuarios.find(cuenta => cuenta.correo === 'otra@duoc.cl'); await guardarUsuario({ ...otra, rol: 'cliente' }, otra.id);
    expect(cuentas.usuarioActual.rol).toBe('administrador'); expect(cuentas.usuarios.find(cuenta => cuenta.id === otra.id).rol).toBe('cliente');
  });
  it('rechaza usuarios ausentes conservando el directorio', async function () {
    await contextos(); await expectAsync(cuentas.guardarUsuario(nuevoUsuario, 'ausente')).toBeRejectedWithError('El usuario ya no existe.');
    await expectAsync(cuentas.eliminarUsuario('ausente')).toBeRejectedWithError('El usuario ya no existe.'); expect(cuentas.usuarios.length).toBe(2);
  });
  it('conserva dos altas inmediatas con UUID diferentes del servidor', async function () {
    await contextos(); let resultados;
    await act(async () => { resultados = await Promise.all([catalogo.guardarProducto(nuevoProducto), catalogo.guardarProducto({ ...nuevoProducto, nombre: 'Pan Blanco' })]); });
    expect(resultados[0].id).not.toBe(resultados[1].id); expect(catalogo.productos.length).toBe(20); expect((await api.cliente.solicitar('catalogo', '/productos')).length).toBe(20);
  });
  it('bloquea segunda alta y eliminación mientras la solicitud está pendiente', async function () {
    await contextos(); const liberar = api.demorarSiguiente('POST', '/api/usuarios/usuarios'); let primera;
    act(() => { primera = cuentas.guardarUsuario(nuevoUsuario); });
    await act(async () => {
      await expectAsync(cuentas.guardarUsuario(nuevoUsuario)).toBeRejectedWithError('Espera a que termine la operación actual.');
      await expectAsync(cuentas.eliminarUsuario(cuentasPrueba.cliente.id)).toBeRejectedWithError('Espera a que termine la operación actual.'); liberar(); await primera;
    });
    expect(cuentas.usuarios.length).toBe(3); expect(cuentas.usuarios.filter(cuenta => cuenta.correo === nuevoUsuario.correo).length).toBe(1);
  });
  it('descarta respuestas de un alta en curso si cambia la sesión', async function () {
    await contextos(); const liberar = api.demorarSiguiente('POST', '/api/usuarios/usuarios'); let primera;
    act(() => { primera = cuentas.guardarUsuario(nuevoUsuario); });
    await act(async () => { await cuentas.cerrarSesion(); liberar(); await expectAsync(primera).toBeRejected(); });
    expect(cuentas.usuarioActual).toBeNull(); expect(cuentas.usuarios).toEqual([]);
    await act(async () => { await cuentas.iniciarSesion({ correo: 'admin@duoc.cl', contrasena: 'AdminDemo123' }, 'administrador'); });
    expect(cuentas.usuarios.length).toBe(2);
  });
  it('restaura una cuenta administrativa creada sin inventar RUT o despacho', async function () {
    const interfaz = mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo usuario' })); completarUsuario(); fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); await screen.findByText('Usuario guardado.');
    await publicoCliente('ana@gmail.com', 'NuevaDemo123'); await screen.findByText('Hola, Ana Pérez'); interfaz.unmount(); api.cliente = api.nuevoCliente(); mostrar('/login'); await screen.findByText('Hola, Ana Pérez');
    const alta = api.solicitudes.find(s => s.metodo === 'POST' && s.ruta === '/api/usuarios/usuarios'); expect(Object.keys(alta.cuerpo).sort()).toEqual(['contrasena', 'correo', 'nombre', 'rol']);
  });
  it('explica inicialización 503 sin funciones administrativas', async function () {
    api.fallarSiguiente('POST', '/api/usuarios/autenticacion/renovar'); mostrar('/panel-administracion'); await screen.findByText('Servicio no disponible.');
    expect(screen.queryByRole('button', { name: 'Productos', exact: true })).toBeNull(); expect(screen.queryByRole('heading', { name: 'Panel administrativo' })).toBeNull();
  });
  it('un producto rechazado por 503 no se publica ni anuncia éxito', async function () {
    mostrar(); await ingresar(); productos(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo producto' })); completarProducto(); api.fallarSiguiente('POST', '/api/catalogo/productos');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' })); await screen.findAllByText('Servicio no disponible.'); expect(screen.queryByText('Producto guardado.')).toBeNull();
    expect((await api.cliente.solicitar('catalogo', '/productos')).length).toBe(18); expect(screen.getByRole('form', { name: 'Formulario de producto' })).toBeTruthy();
  });
  [cuentasPrueba.administrador, cuentasPrueba.cliente].forEach(reabierto => {
    it(`conserva nueva edición de ${reabierto.nombre} al terminar la solicitud anterior`, async function () {
      mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Editar Cliente Demo' })); escribir('Contraseña', 'CambioDemo456');
      const liberar = api.demorarSiguiente('PUT', `/api/usuarios/usuarios/${cuentasPrueba.cliente.id}`); fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' }));
      await waitFor(() => { if (!api.solicitudes.some(s => s.metodo === 'PUT')) throw new Error('La solicitud no empezó.'); }, { timeout: 800 });
      if (reabierto.id === cuentasPrueba.cliente.id) { fireEvent.click(screen.getByRole('button', { name: 'Resumen', exact: true })); usuarios(); }
      fireEvent.click(screen.getByRole('button', { name: `Editar ${reabierto.nombre}` })); escribir('Nombre completo', 'Persona Actualizada'); await act(async () => { liberar(); });
      await waitFor(() => { if (api.solicitudes.filter(s => s.ruta === '/api/usuarios/usuarios' && s.metodo === 'GET').length < 2) throw new Error('Actualizando directorio.'); }, { timeout: 800 });
      expect(screen.getByLabelText('Nombre completo').value).toBe('Persona Actualizada'); expect(screen.getByLabelText('Correo electrónico').value).toBe(reabierto.correo); expect(screen.queryByText('Usuario guardado.')).toBeNull();
    });
  });
  it('no informa éxito ante alta 503 y permite reintentar el formulario', async function () {
    mostrar(); await ingresar(); usuarios(); fireEvent.click(screen.getByRole('button', { name: 'Nuevo usuario' })); completarUsuario(); api.fallarSiguiente('POST', '/api/usuarios/usuarios');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); await screen.findByText('Servicio no disponible.'); expect(screen.getByRole('button', { name: 'Guardar usuario' }).disabled).toBeFalse(); expect(screen.queryByText('Usuario guardado.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); await screen.findByText('Usuario guardado.');
  });
});
