import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Aplicacion from '../src/Aplicacion.jsx';
import { crearApiPruebas, productosPrueba, idProductoPrueba } from './apoyoApi.js';

let api;
function mostrar(ruta = '/catalogo') {
  return render(<MemoryRouter initialEntries={[ruta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Aplicacion cliente={api.cliente} />
  </MemoryRouter>);
}
async function agregar() {
  fireEvent.click(await screen.findByRole('button', { name: 'Agregar Arroz Grado 1 1kg al carrito' }));
  await waitFor(() => {
    if (screen.getByRole('button', { name: 'Agregar Arroz Grado 1 1kg al carrito' }).disabled) throw new Error('Agregando.');
  }, { timeout: 800 });
}
function abrirCarrito() { fireEvent.click(screen.getByRole('link', { name: /Carrito/ })); }
function resumen() { return screen.getByRole('region', { name: 'Resumen de compra' }).textContent; }
async function cantidad(valor, nombre = 'Arroz Grado 1 1kg') {
  const campo = await screen.findByLabelText(`Cantidad de ${nombre}`);
  fireEvent.change(campo, { target: { value: valor } });
  await waitFor(() => { if (campo.disabled) throw new Error('Actualizando.'); }, { timeout: 800 });
}
const carrito = () => api.cliente.solicitar('compras', '/carrito');

describe('Catálogo y carrito por HTTP simulado', function () {
  beforeEach(() => { api = crearApiPruebas(); localStorage.clear(); });
  afterEach(async () => {
    await act(async () => { api.liberar(); });
    expect(api.rutasInesperadas).toEqual([]);
    localStorage.clear();
  });
  it('conserva 18 productos y búsqueda sin acentos combinada con categoría', async function () {
    mostrar(); expect((await screen.findAllByRole('article')).length).toBe(18);
    fireEvent.change(screen.getByLabelText('Buscar producto'), { target: { value: ' cafe ' } });
    expect(screen.getAllByRole('article').length).toBe(1);
    expect(screen.getByRole('heading', { name: 'Café Tradicional 170g' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'Lácteos' } });
    expect(screen.queryAllByRole('article').length).toBe(0);
    expect(screen.getByText(/No encontramos productos/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Buscar producto'), { target: { value: '' } });
    expect(screen.getByRole('heading', { name: 'Leche Entera 1L' })).toBeTruthy();
  });
  it('preselecciona categoría desde URL y permite cambiarla', async function () {
    mostrar('/catalogo?categoria=Bebidas'); await screen.findAllByRole('article');
    expect(screen.getByLabelText('Categoría').value).toBe('Bebidas');
    expect(screen.getAllByRole('article').length).toBe(3);
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'Snacks' } });
    expect(screen.getAllByRole('article').length).toBe(2);
  });
  it('incrementa duplicados, fija cantidad absoluta, muestra totales y elimina', async function () {
    mostrar(); await agregar(); await agregar(); abrirCarrito();
    expect((await screen.findByLabelText('Cantidad de Arroz Grado 1 1kg')).value).toBe('2');
    expect(resumen()).toContain('$3.780'); expect(resumen()).toContain('$2.990'); expect(resumen()).toContain('$6.770');
    await cantidad('3'); expect(resumen()).toContain('$5.670');
    expect((await carrito()).articulos.map(linea => linea.cantidad)).toEqual([3]);
    const escrituras = api.solicitudes.filter(s => s.metodo === 'PUT');
    expect(escrituras[2].cuerpo).toEqual({ cantidad: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Arroz Grado 1 1kg' }));
    await screen.findByText('Tu carrito está vacío');
    expect((await carrito()).articulos).toEqual([]);
    expect(screen.queryByRole('button', { name: /pago/i })).toBeNull();
  });
  it('restaura carrito remoto al remontar sin duplicar nombres ni precios', async function () {
    const interfaz = mostrar(); await agregar(); interfaz.unmount();
    api.cliente = api.nuevoCliente(); mostrar('/carrito');
    expect((await screen.findByLabelText('Cantidad de Arroz Grado 1 1kg')).value).toBe('1');
    expect(resumen()).toContain('$4.880'); expect(localStorage.getItem('ss_cart')).toBeNull();
  });
  it('cotiza desde servidor e ignora nombres, precios e IDs locales', async function () {
    api = crearApiPruebas({ productos: [{ ...productosPrueba[0], nombre: 'Arroz actualizado', precio: 5000 }], articulos: [{ id: '1', cantidad: 5 }] });
    localStorage.setItem('stock_react_carrito_v1', '[{"id":999,"cantidad":99,"nombre":"Nombre obsoleto","precio":1}]');
    mostrar('/carrito'); await screen.findByText('Arroz actualizado');
    expect(screen.queryByText('Nombre obsoleto')).toBeNull(); expect(resumen()).toContain('$25.000'); expect(resumen()).toContain('Gratis');
    expect((await carrito()).articulos[0].productoId).toBe(idProductoPrueba(1));
  });
  it('rechaza cantidades no positivas/no enteras y admite cantidades grandes válidas', async function () {
    mostrar(); await agregar(); abrirCarrito();
    for (const valor of ['', '0', '-1', '1.5']) {
      await cantidad(valor);
      expect(screen.getByLabelText('Cantidad de Arroz Grado 1 1kg').value).toBe('1');
    }
    await cantidad('1000'); expect(screen.getByLabelText('Cantidad de Arroz Grado 1 1kg').value).toBe('1000');
    expect(resumen()).toContain('Gratis');
  });
  it('JSON y estructuras locales corruptos no alteran el carrito de servidor', async function () {
    localStorage.setItem('stock_react_productos_v1', '{'); localStorage.setItem('stock_react_carrito_v1', '[null,{"cantidad":0}]');
    api = crearApiPruebas({ articulos: [{ id: '4', cantidad: 3 }] }); mostrar('/carrito');
    expect((await screen.findByLabelText('Cantidad de Café Tradicional 170g')).value).toBe('3');
    expect(screen.getAllByRole('spinbutton').length).toBe(1);
    expect(localStorage.getItem('stock_react_productos_v1')).toBe('{');
  });
  it('opera con Storage denegado mediante cookie y API', async function () {
    spyOn(Storage.prototype, 'getItem').and.throwError('Denegado'); spyOn(Storage.prototype, 'setItem').and.throwError('Denegado');
    mostrar(); await agregar(); abrirCarrito();
    expect((await screen.findByLabelText('Cantidad de Arroz Grado 1 1kg')).value).toBe('1');
  });
  it('ignora categoría desconocida y permite limpiar selección', async function () {
    mostrar('/catalogo?categoria=NoExiste'); await screen.findAllByRole('article');
    expect(screen.getByLabelText('Categoría').value).toBe('todas');
    expect(screen.getAllByRole('article').length).toBe(18);
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'Snacks' } }); expect(screen.getAllByRole('article').length).toBe(2);
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'todas' } }); expect(screen.getAllByRole('article').length).toBe(18);
  });
  it('no repone catálogo remoto vacío aunque haya semillas o carrito locales', async function () {
    api = crearApiPruebas({ productos: [] }); localStorage.setItem('stock_react_productos_v1', JSON.stringify(productosPrueba));
    mostrar(); await screen.findByText(/No encontramos productos/); expect(screen.queryAllByRole('article').length).toBe(0);
    abrirCarrito(); await screen.findByText('Tu carrito está vacío');
  });
  it('no lee Storage al montar, filtrar o actualizar cantidades', async function () {
    const lectura = spyOn(Storage.prototype, 'getItem').and.callThrough();
    mostrar(); await agregar();
    fireEvent.change(screen.getByLabelText('Buscar producto'), { target: { value: 'arroz' } });
    abrirCarrito(); await cantidad('2'); expect(lectura).not.toHaveBeenCalled();
  });
  it('muestra vacío remoto pese a JSON inválido y conserva enlace real al catálogo', async function () {
    localStorage.setItem('stock_react_carrito_v1', '{'); mostrar('/carrito'); await screen.findByText('Tu carrito está vacío');
    fireEvent.click(screen.getByRole('link', { name: 'Ir al catálogo' })); expect((await screen.findAllByRole('article')).length).toBe(18);
    expect(within(screen.getByRole('navigation')).getByRole('link', { name: 'Catálogo' }).getAttribute('aria-current')).toBe('page');
  });
});
