import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Aplicacion from '../src/Aplicacion.jsx';
import { crearApiPruebas, cuentasPrueba } from './apoyoApi.js';

function renderizarAplicacion(rutaInicial = '/', api = crearApiPruebas()) {
  return render(
    <MemoryRouter
      initialEntries={[rutaInicial]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Aplicacion cliente={api.cliente} />
    </MemoryRouter>
  );
}

function obtenerTituloPrincipal() {
  return screen.getByRole('heading', { level: 1 });
}

beforeEach(function limpiarAlmacenamiento() {
  localStorage.clear();
});
afterEach(function restaurarAlmacenamiento() {
  localStorage.clear();
});

describe('Compra invitada por interfaz con HTTP simulado', function () {
  it('completa checkout sin cuenta y navega solo tras la boleta del servidor', async function () {
    const api = crearApiPruebas({ articulos: [{ id: '1', cantidad: 1 }] });
    renderizarAplicacion('/checkout', api);
    await screen.findByRole('heading', { name: 'Datos de envío' });
    const datos = { Nombre: 'Persona Prueba', RUT: '12.345.678-5', Correo: 'persona@gmail.com',
      Teléfono: '+56912345678', Dirección: 'Calle Ficticia 123', Comuna: 'Santiago' };
    Object.entries(datos).forEach(([nombre, valor]) => {
      fireEvent.change(screen.getByLabelText(nombre, { exact: true }), { target: { value: valor } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    await screen.findByRole('heading', { name: 'Pago simulado', level: 1 });
    fireEvent.click(screen.getByLabelText('Pago en tienda'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pago piloto' }));
    await screen.findByRole('heading', { name: 'Compra simulada confirmada' });
    expect(screen.getByText(/BOL-/)).toBeTruthy();
    const solicitud = api.solicitudes.find(s => s.metodo === 'POST' && s.ruta === '/api/compras/compras');
    expect(Object.keys(solicitud.cuerpo).sort()).toEqual(['destinatario', 'entrega', 'metodoPago']);
    expect(solicitud.cabeceras.Authorization).toBeUndefined();
    expect(api.rutasInesperadas).toEqual([]);
  });
});

describe('Visibilidad de vendedor con HTTP simulado', function () {
  it('muestra productos y órdenes sin usuarios, conteos ni controles de compra', async function () {
    const api = crearApiPruebas({ usuarioInicial: cuentasPrueba.vendedor });
    renderizarAplicacion('/panel-administracion', api);
    await screen.findByRole('heading', { name: 'Panel administrativo', level: 1 });
    expect(screen.queryByRole('button', { name: 'Usuarios', exact: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Resumen', exact: true })).toBeNull();
    expect(screen.queryByRole('link', { name: /Carrito/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nuevo producto' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Órdenes', exact: true }));
    await screen.findByRole('heading', { name: 'Órdenes', level: 1 });
    expect(api.rutasInesperadas).toEqual([]);
  });
  it('bloquea checkout directo para vendedor sin mutaciones HTTP', async function () {
    const api = crearApiPruebas({ usuarioInicial: cuentasPrueba.vendedor });
    renderizarAplicacion('/checkout', api);
    await screen.findByText(/El vendedor no puede comprar/);
    expect(api.solicitudes.filter(s => s.ruta.includes('/api/compras/carrito'))).toEqual([]);
  });
});

describe('Navegación inicial de la tienda', function describirNavegacion() {
  it('presenta la identidad de la tienda en el inicio', function comprobarInicio() {
    renderizarAplicacion();

    const titulo = screen.getByRole('heading', {
      level: 1,
      name: 'Stock & Stock Market'
    });

    expect(titulo.textContent).toBe('Stock & Stock Market');
  });

  it('explica el alcance académico y las funciones disponibles', async function comprobarAlcance() {
    renderizarAplicacion();

    expect(screen.getByText(/demostración académica/i).textContent)
      .toContain('demostración académica implementada con React');
    expect(screen.getByText(/La administración utiliza/i).textContent)
      .toContain('simular una compra sin cobros reales');
    expect((await screen.findAllByRole('button', { name: /^Agregar .* al carrito$/ })).length).toBe(4);
  });

  it('no anuncia la conservación de la primera evaluación en el inicio', function comprobarAusenciaDeVersionAnterior() {
    renderizarAplicacion();

    expect(screen.getByRole('heading', { level: 1 }).textContent)
      .toBe('Stock & Stock Market');
    expect(screen.queryByText(/primera evaluación.*conserva/i)).toBeNull();
  });

  it('ofrece solamente enlaces operativos al inicio', function comprobarEnlaces() {
    renderizarAplicacion();

    const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' });
    const enlaces = within(navegacion).getAllByRole('link');

    expect(enlaces.length).toBe(9);
    expect(within(navegacion).getByRole('link', { name: 'Acceso administrativo' }).getAttribute('href')).toBe('/admin');
    expect(within(navegacion).getByRole('link', { name: 'Contacto' }).getAttribute('href')).toBe('/contacto');
    expect(within(navegacion).getByRole('link', { name: 'Quiénes Somos' }).getAttribute('href')).toBe('/quienes-somos');
    expect(within(navegacion).getByRole('link', { name: 'Ingresar' })
      .getAttribute('href')).toBe('/login');
    expect(within(navegacion).getByRole('link', { name: 'Crear cuenta' })
      .getAttribute('href')).toBe('/registro');
    expect(within(navegacion).getByRole('link', { name: 'Catálogo' })
      .getAttribute('href')).toBe('/catalogo');
    expect(within(navegacion).getByRole('link', { name: /Carrito/ })
      .getAttribute('href')).toBe('/carrito');
    expect(within(navegacion).getByRole('link', { name: 'Inicio' })
      .getAttribute('aria-current')).toBe('page');
  });

  it('mantiene el pie de página en el inicio', function comprobarPieInicio() {
    renderizarAplicacion();

    expect(screen.getByRole('contentinfo').textContent)
      .toContain('Sin compras ni cobros reales');
    expect(screen.getAllByRole('main').length).toBe(1);
  });

  it('muestra una página no encontrada con la plantilla compartida', function comprobarRutaDesconocida() {
    renderizarAplicacion('/ruta-inexistente');

    expect(obtenerTituloPrincipal().textContent).toBe('Página no encontrada');
    expect(screen.getByRole('navigation')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Inicio' })
      .getAttribute('aria-current')).toBeNull();
  });

  it('regresa realmente al inicio desde una ruta desconocida', function comprobarRegreso() {
    renderizarAplicacion('/otra-ruta-desconocida');

    fireEvent.click(screen.getByRole('link', { name: 'Volver al inicio' }));

    expect(obtenerTituloPrincipal().textContent).toBe('Stock & Stock Market');
    expect(screen.queryByText('Página no encontrada')).toBeNull();
  });
});
