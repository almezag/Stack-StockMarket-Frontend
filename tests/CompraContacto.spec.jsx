import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { ProveedorApi } from '../src/contexts/ContextoApi.jsx';
import { ProveedorUsuarios } from '../src/contexts/ContextoUsuarios.jsx';
import { ProveedorProductos } from '../src/contexts/ContextoProductos.jsx';
import { ProveedorCarrito, ContextoCarrito } from '../src/contexts/ContextoCarrito.jsx';
import { ProveedorCompra, ContextoCompra } from '../src/contexts/ContextoCompra.jsx';
import Aplicacion from '../src/Aplicacion.jsx';
import { crearApiPruebas, productosPrueba } from './apoyoApi.js';

let api;
const destinatario = { nombre: 'Ana Pérez', rut: '12.345.678-5', telefono: '+56912345678', correo: 'ana@gmail.com', direccion: 'Calle Uno 123', comuna: 'Santiago', entrega: 'Despacho a domicilio' };
function IrAPago() { const navegar = useNavigate(); return <button onClick={() => navegar('/pago')}>Volver al pago de prueba</button>; }
function mostrar(ruta = '/catalogo') {
  return render(<MemoryRouter initialEntries={[ruta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Aplicacion cliente={api.cliente} /><IrAPago />
  </MemoryRouter>);
}
function escribir(nombre, valor) { fireEvent.change(screen.getByLabelText(nombre, { exact: true }), { target: { value: valor } }); }
function completar() {
  Object.entries({ Nombre: destinatario.nombre, RUT: destinatario.rut, Teléfono: destinatario.telefono,
    Correo: destinatario.correo, Dirección: destinatario.direccion, Comuna: destinatario.comuna
  }).forEach(([nombre, valor]) => escribir(nombre, valor));
}
async function checkout() {
  fireEvent.click(await screen.findByRole('button', { name: 'Agregar Arroz Grado 1 1kg al carrito' }));
  fireEvent.click(screen.getByRole('link', { name: /Carrito/ }));
  fireEvent.click(await screen.findByRole('link', { name: 'Continuar al checkout' }));
  await screen.findByRole('heading', { name: 'Datos de envío' });
}
async function pago() {
  await checkout(); completar(); fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
  await screen.findByRole('heading', { name: 'Pago simulado', level: 1 });
}
async function confirmar(metodo = 'Pago en tienda') {
  fireEvent.click(screen.getByLabelText(metodo)); fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' }));
  await screen.findByRole('heading', { name: 'Compra simulada confirmada' });
}
const solicitudesCompra = () => api.solicitudes.filter(s => s.metodo === 'POST' && s.ruta === '/api/compras/compras');
const resumen = () => screen.getByRole('region', { name: 'Resumen de compra' }).textContent;

describe('Compra invitada y contacto con HTTP simulado', function () {
  it('recupera un pendiente al recargar pago sin generar otra clave ni pedir tarjeta', async function () {
    const id = '30000000-0000-4000-8000-000000000001';
    api = crearApiPruebas({ ordenes: [{ id, estado: 'PENDIENTE', propietario: 'invitado-prueba' }] });
    mostrar('/pago');
    fireEvent.click(await screen.findByRole('link', { name: 'Consultar compra pendiente' }));
    await screen.findByText('Compra pendiente.');
    expect(screen.queryByLabelText('Número de tarjeta')).toBeNull();
    expect(solicitudesCompra()).toEqual([]);
  });
  it('no expone un comprobante ajeno aunque se conozca su UUID', async function () {
    const id = '30000000-0000-4000-8000-000000000002';
    api = crearApiPruebas({ ordenes: [{ id, estado: 'CONFIRMADA', propietario: 'otro-invitado' }] });
    mostrar(`/confirmacion/${id}`);
    await screen.findByText('No se encontró una orden accesible para esta sesión.');
    expect(screen.queryByRole('heading', { name: 'Compra simulada confirmada' })).toBeNull();
  });
  beforeEach(() => { api = crearApiPruebas(); localStorage.clear(); });
  afterEach(async () => {
    await act(async () => { api.liberar(); });
    expect(api.rutasInesperadas).toEqual([]);
    localStorage.clear();
  });
  it('rechaza dos confirmaciones inmediatas desde proveedores reales y emite una sola compra', async function () {
    let compra;
    let carrito;
    api = crearApiPruebas({ articulos: [{ id: '1', cantidad: 1 }] });
    function Observar() {
      compra = useContext(ContextoCompra); carrito = useContext(ContextoCarrito);
      return <p>{compra.ultimaOrden ? 'Orden emitida' : carrito.listo ? 'Carrito listo' : 'Cargando'}</p>;
    }
    render(<ProveedorApi cliente={api.cliente}><ProveedorUsuarios><ProveedorProductos><ProveedorCarrito><ProveedorCompra>
      <Observar />
    </ProveedorCompra></ProveedorCarrito></ProveedorProductos></ProveedorUsuarios></ProveedorApi>);
    await screen.findByText('Carrito listo');
    act(() => { expect(compra.prepararCompra(destinatario)).toBeTrue(); });
    let primera; let segunda;
    await act(async () => {
      const confirmarCompra = compra.confirmarCompra;
      [primera, segunda] = await Promise.all([confirmarCompra({ metodo: 'Pago en tienda' }), confirmarCompra({ metodo: 'Pago en tienda' })]);
    });
    expect(primera).toBeTrue(); expect(segunda).toBeFalse(); expect(solicitudesCompra().length).toBe(1);
    expect(screen.getByText('Orden emitida')).toBeTruthy(); expect(carrito.lineasCarrito).toEqual([]);
    expect(compra.ultimaOrden.id).toMatch(/^[0-9a-f-]{36}$/); expect(compra.ultimaOrden.numeroBoleta).toContain('BOL-');
  });
  it('recorre catálogo, carrito, checkout, pago y boleta sin cuenta', async function () {
    mostrar(); await pago(); await confirmar();
    expect(screen.getByText('Ana Pérez')).toBeTruthy(); expect(screen.getByText(/1 × Arroz Grado 1 1kg/)).toBeTruthy();
    expect(resumen()).toContain('$4.880'); expect((await api.cliente.solicitar('compras', '/carrito')).articulos).toEqual([]);
    expect(solicitudesCompra()[0].cabeceras.Authorization).toBeUndefined();
  });
  it('explica acceso sin carrito y ofrece regreso real', async function () {
    mostrar('/pago'); await screen.findByText(/No puedes continuar/);
    fireEvent.click(screen.getByRole('link', { name: 'Ir al catálogo' })); expect((await screen.findAllByRole('article')).length).toBe(18);
  });
  it('recupera comprobante por URL del servidor al remontar y bloquea volver a pagar', async function () {
    const interfaz = mostrar(); await pago(); await confirmar('Transferencia bancaria');
    const id = screen.getByText(/^[0-9a-f-]{36}$/).textContent;
    expect(resumen()).toContain('$4.880');
    expect(screen.getByText('Transferencia bancaria')).toBeTruthy(); expect(screen.getByText(/BOL-/)).toBeTruthy();
    expect(Number.isFinite(Date.parse(screen.getByText(/2026/).getAttribute('datetime')))).toBeTrue();
    interfaz.unmount(); api.cliente = api.nuevoCliente();
    const recarga = mostrar(`/confirmacion/${id}`); await screen.findByText(id); expect(screen.getByText('Ana Pérez')).toBeTruthy();
    recarga.unmount(); api.cliente = api.nuevoCliente(); mostrar('/pago'); await screen.findByText(/No puedes continuar/);
    expect(screen.queryByRole('button', { name: 'Confirmar pago piloto' })).toBeNull(); expect(solicitudesCompra().length).toBe(1);
  });
  it('valida y formatea tarjeta temporal; DTO y Storage nunca reciben tarjeta ni CVV', async function () {
    const escritura = spyOn(Storage.prototype, 'setItem').and.callThrough(); const consola = spyOn(console, 'log');
    mostrar(); await pago(); expect(screen.queryByLabelText('Número de tarjeta')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' })); expect(screen.getByText('Selecciona un método de pago.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Tarjeta de crédito/débito')); fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' }));
    expect(screen.getByLabelText('Número de tarjeta').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Número de tarjeta').getAttribute('aria-describedby')).toBe('pago-numero-error');
    escribir('Número de tarjeta', '4111111111111111'); escribir('Vencimiento (MM/AA)', '1299'); escribir('CVV', '9876');
    expect(screen.getByLabelText('Número de tarjeta').value).toBe('4111 1111 1111 1111'); expect(screen.getByLabelText('Vencimiento (MM/AA)').value).toBe('12/99');
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' })); await screen.findByRole('heading', { name: 'Compra simulada confirmada' });
    const cuerpo = solicitudesCompra()[0].cuerpo;
    expect(Object.keys(cuerpo).sort()).toEqual(['destinatario', 'entrega', 'metodoPago']);
    expect(cuerpo.destinatario).toEqual({ nombre: destinatario.nombre, rut: destinatario.rut, correo: destinatario.correo, telefono: destinatario.telefono });
    expect(cuerpo.entrega).toEqual({ tipo: 'domicilio', direccion: destinatario.direccion, comuna: destinatario.comuna });
    expect(cuerpo.metodoPago).toBe('tarjeta'); expect(JSON.stringify(cuerpo)).not.toContain('4111'); expect(JSON.stringify(cuerpo)).not.toContain('9876');
    expect(resumen()).toContain('$4.880'); expect(escritura).not.toHaveBeenCalled(); expect(consola).not.toHaveBeenCalled();
  });
  it('rechaza tarjeta incompleta/vencida y permite otro método sin emitir antes', async function () {
    mostrar(); await pago(); fireEvent.click(screen.getByLabelText('Tarjeta de crédito/débito'));
    escribir('Número de tarjeta', '12345678'); escribir('Vencimiento (MM/AA)', '0100'); escribir('CVV', '12');
    fireEvent.blur(screen.getByLabelText('Vencimiento (MM/AA)')); fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' }));
    expect(screen.getByText('La tarjeta está vencida.')).toBeTruthy(); expect(screen.getByLabelText('CVV').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Número de tarjeta').getAttribute('aria-invalid')).toBe('true'); expect(solicitudesCompra()).toEqual([]);
    await confirmar('Transferencia bancaria');
  });
  it('limpia tarjeta al cambiar método y cancela sin emitir compra', async function () {
    mostrar(); await pago(); fireEvent.click(screen.getByLabelText('Tarjeta de crédito/débito')); escribir('Número de tarjeta', '4111111111111111');
    fireEvent.click(screen.getByLabelText('Pago en tienda')); expect(screen.queryByLabelText('Número de tarjeta')).toBeNull();
    fireEvent.click(screen.getByLabelText('Tarjeta de crédito/débito')); expect(screen.getByLabelText('Número de tarjeta').value).toBe('');
    fireEvent.click(screen.getByRole('link', { name: 'Cancelar pago y volver al carrito' }));
    expect((await screen.findByLabelText('Cantidad de Arroz Grado 1 1kg')).value).toBe('1'); expect(solicitudesCompra()).toEqual([]);
  });
  it('muestra errores asociados de checkout, normaliza correo y conserva retiro', async function () {
    mostrar(); await checkout(); fireEvent.blur(screen.getByLabelText('Nombre')); expect(screen.getByLabelText('Nombre').getAttribute('aria-invalid')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' })); expect(screen.getByLabelText('Dirección').getAttribute('aria-invalid')).toBe('true');
    completar(); escribir('Correo', 'correo inválido'); fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    expect(screen.getByLabelText('Correo').getAttribute('aria-invalid')).toBe('true');
    escribir('Correo', ' ANA@gmail.com '); escribir('Método de entrega', 'Retiro en tienda');
    expect(screen.queryByLabelText('Dirección')).toBeNull(); fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    await screen.findByText(/Entrega: Retiro en tienda/); expect(resumen()).toContain('$4.880'); await confirmar();
    expect(solicitudesCompra()[0].cuerpo.destinatario.correo).toBe('ana@gmail.com'); expect(solicitudesCompra()[0].cuerpo.entrega).toEqual({ tipo: 'retiro' });
  });
  it('exige revisar un borrador si cambia el carrito y no restaura datos privados locales', async function () {
    const interfaz = mostrar(); await pago(); fireEvent.click(screen.getByRole('link', { name: 'Cancelar pago y volver al carrito' }));
    fireEvent.change(await screen.findByLabelText('Cantidad de Arroz Grado 1 1kg'), { target: { value: '2' } });
    await waitFor(() => { if (!resumen().includes('$6.770')) throw new Error('Actualizando cantidad.'); }, { timeout: 800 });
    fireEvent.click(screen.getByRole('button', { name: 'Volver al pago de prueba' })); await screen.findByText(/el carrito o sus precios cambiaron/);
    fireEvent.click(screen.getByRole('link', { name: 'Revisar checkout' })); expect((await screen.findByLabelText('Nombre')).value).toBe('Ana Pérez');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' })); await screen.findByRole('heading', { name: 'Pago simulado', level: 1 }); expect(resumen()).toContain('$6.770');
    interfaz.unmount(); api.cliente = api.nuevoCliente(); mostrar('/pago'); await screen.findByText(/completa primero los datos de envío/);
  });
  it('emite precios y cantidades del servidor y envío gratis desde el umbral', async function () {
    api = crearApiPruebas({ productos: [{ ...productosPrueba[0], precio: 5000 }], articulos: [{ id: '1', cantidad: 5 }] });
    mostrar('/checkout'); await screen.findByRole('heading', { name: 'Datos de envío' }); completar();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' })); await screen.findByRole('heading', { name: 'Pago simulado', level: 1 }); await confirmar();
    expect(screen.getByText(/5 × Arroz/)).toBeTruthy(); expect(resumen()).toContain('$25.000'); expect(resumen()).toContain('Gratis');
    const lista = await api.cliente.solicitar('compras', '/compras'); expect(lista[0].articulos[0].precioUnitario).toBe(5000); expect(lista[0].envio).toBe(0);
  });
  it('503 de compra no anuncia confirmación ni consume carrito y permite reintentar', async function () {
    api.fallarSiguiente('POST', '/api/compras/compras'); mostrar(); await pago();
    fireEvent.click(screen.getByLabelText('Pago en tienda')); fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' }));
    await screen.findByText('Servicio no disponible.'); expect(screen.queryByRole('heading', { name: 'Compra simulada confirmada' })).toBeNull();
    expect((await api.cliente.solicitar('compras', '/carrito')).articulos[0].cantidad).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' })); await screen.findByRole('heading', { name: 'Compra simulada confirmada' });
  });
  it('reintenta con mismo cuerpo y clave y no borra unidades mediante DELETE adicional', async function () {
    api.fallarSiguiente('POST', '/api/compras/compras'); mostrar(); await pago();
    fireEvent.click(screen.getByLabelText('Pago en tienda')); fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' }));
    await screen.findByText('Servicio no disponible.'); fireEvent.click(screen.getByRole('button', { name: 'Reintentar' })); await screen.findByRole('heading', { name: 'Compra simulada confirmada' });
    const [primera, segunda] = solicitudesCompra(); expect(segunda.cuerpo).toEqual(primera.cuerpo);
    expect(segunda.cabeceras['Idempotency-Key']).toBe(primera.cabeceras['Idempotency-Key']);
    expect(api.solicitudes.filter(s => s.metodo === 'DELETE' && s.ruta.includes('/carrito'))).toEqual([]);
    expect(screen.getByRole('link', { name: /Carrito/ }).textContent).toContain('0');
  });
  it('completa compra con Storage denegado sin falsas promesas de recuperación local', async function () {
    spyOn(Storage.prototype, 'getItem').and.throwError('Denegado'); spyOn(Storage.prototype, 'setItem').and.throwError('Denegado');
    mostrar(); await pago(); await confirmar(); expect(screen.getByText('Ana Pérez')).toBeTruthy();
    expect(screen.queryByText(/No se pudo guardar el borrador/)).toBeNull(); expect(screen.getByText(/conservar la cookie/)).toBeTruthy();
  });
  it('explica confirmación ausente y checkout vacío sin inventar venta', async function () {
    const interfaz = mostrar('/confirmacion'); await screen.findByText(/No existe una compra simulada reciente válida/);
    interfaz.unmount(); mostrar('/checkout'); await screen.findByText(/No puedes continuar/); expect(screen.queryByRole('button', { name: 'Continuar al pago' })).toBeNull();
  });
  it('ignora borradores, boletas y productos locales corruptos', async function () {
    localStorage.setItem('stock_react_borrador_compra_v1', '{'); localStorage.setItem('stock_react_ultima_orden_v1', '{"simulada":true}');
    localStorage.setItem('stock_react_carrito_v1', '[{"id":9999,"cantidad":1}]'); const interfaz = mostrar('/pago'); await screen.findByText(/No puedes continuar/);
    interfaz.unmount(); mostrar('/confirmacion'); await screen.findByText(/No existe una compra simulada reciente válida/); expect(solicitudesCompra()).toEqual([]);
  });
  it('requiere borrador aun con carrito remoto válido y vuelve al checkout por enlace', async function () {
    api = crearApiPruebas({ articulos: [{ id: '1', cantidad: 1 }] }); mostrar('/pago'); await screen.findByText(/completa primero los datos de envío/);
    fireEvent.click(screen.getByRole('link', { name: 'Revisar checkout' })); expect(await screen.findByLabelText('Dirección')).toBeTruthy();
  });
  it('mantiene misión, visión, valores y navegación a contacto', function () {
    mostrar('/quienes-somos'); expect(screen.getByRole('heading', { name: 'Misión' })).toBeTruthy();
    expect(screen.getByText('Integrar e-commerce e inventario POS en una sola operación.')).toBeTruthy(); expect(screen.getByText('Confianza, simplicidad, disponibilidad y servicio.')).toBeTruthy();
    const nav = within(screen.getByRole('navigation')); expect(nav.getByRole('link', { name: 'Quiénes Somos' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(nav.getByRole('link', { name: 'Contacto' })); expect(nav.getByRole('link', { name: 'Contacto' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('img', { name: /Mapa de ubicación/ }).getAttribute('src')).toBe('/imagenes/mapa.jpg');
  });
  it('valida contacto sin fingir envío de correo y limpia solo el mensaje', async function () {
    mostrar('/contacto'); fireEvent.click(screen.getByRole('button', { name: 'Validar mensaje' })); expect(screen.getByLabelText('Nombre completo').getAttribute('aria-invalid')).toBe('true');
    Object.entries({ 'Nombre completo': 'Ana Pérez', Correo: 'ana@gmail.com', Teléfono: '+56912345678', Asunto: 'Despacho', Mensaje: 'Quisiera consultar por el despacho.' }).forEach(([nombre, valor]) => escribir(nombre, valor));
    fireEvent.click(screen.getByRole('button', { name: 'Validar mensaje' })); await screen.findByText(/no se ha enviado un correo real/);
    expect(screen.getByLabelText('Mensaje').value).toBe(''); expect(localStorage.getItem('stock_react_contacto_v1')).toBeNull();
    escribir('Nombre completo', 'Ana'); expect(screen.queryByText(/no se ha enviado un correo real/)).toBeNull();
    fireEvent.blur(screen.getByLabelText('Mensaje')); expect(screen.getByLabelText('Mensaje').getAttribute('aria-describedby')).toBe('contacto-mensaje-error');
  });
});
