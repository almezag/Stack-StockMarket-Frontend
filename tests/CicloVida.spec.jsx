import { StrictMode, useEffect } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { ProveedorApi } from '../src/contexts/ContextoApi.jsx';
import { ProveedorUsuarios } from '../src/contexts/ContextoUsuarios.jsx';
import { useUsuarios } from '../src/hooks/useUsuarios.js';
import { crearApiPruebas } from './apoyoApi.js';

let cuentasActuales;
let montajesDelEfecto;
let limpiezasDelEfecto;

function ObservarCuentas() {
  cuentasActuales = useUsuarios();
  useEffect(function observarCicloDeVida() {
    montajesDelEfecto += 1;
    return function limpiarEfecto() { limpiezasDelEfecto += 1; };
  }, []);
  return <p>{cuentasActuales.listo ? `Usuarios preparados: ${cuentasActuales.usuarios.length}` : 'Preparando cuentas'}</p>;
}

describe('Ciclo de vida con StrictMode y API simulada', function () {
  beforeEach(function prepararCicloDeVida() {
    cuentasActuales = null;
    montajesDelEfecto = 0;
    limpiezasDelEfecto = 0;
  });

  it('restaura sesión una vez efectiva y conserva registro e ingreso tras el doble efecto, sin credenciales locales', async function () {
    const escritura = spyOn(Storage.prototype, 'setItem').and.callThrough();
    const api = crearApiPruebas();
    render(<StrictMode><ProveedorApi cliente={api.cliente}><ProveedorUsuarios>
      <ObservarCuentas />
    </ProveedorUsuarios></ProveedorApi></StrictMode>);
    await screen.findByText('Usuarios preparados: 0');
    expect(montajesDelEfecto).toBe(2);
    expect(limpiezasDelEfecto).toBe(1);
    expect(api.solicitudes.filter(solicitud => solicitud.ruta.endsWith('/renovar')).length).toBe(1);

    await act(async function registrarCuentaNueva() {
      await cuentasActuales.registrarUsuario({
        nombre: 'Persona de Prueba', rut: '12.345.678-5', correo: 'prueba@gmail.com',
        telefono: '+56 9 1234 5678', comuna: 'Santiago',
        contrasena: 'PruebaDemo123', confirmacion: 'PruebaDemo123'
      });
    });
    // Registro no inicia sesión ni publica el directorio privado a un cliente.
    expect(cuentasActuales.usuarioActual).toBeNull();
    expect(cuentasActuales.usuarios).toEqual([]);
    await act(async function ingresarConCuentaNueva() {
      await cuentasActuales.iniciarSesion({ correo: 'prueba@gmail.com', contrasena: 'PruebaDemo123' });
    });
    await waitFor(() => {
      if (cuentasActuales.usuarioActual?.correo !== 'prueba@gmail.com') throw new Error('La cuenta nueva todavía no inició sesión.');
    }, { timeout: 800 });
    expect(cuentasActuales.usuarioActual.rol).toBe('cliente');
    expect(cuentasActuales.usuarios).toEqual([]);
    expect(api.solicitudes.filter(solicitud => solicitud.ruta.endsWith('/registro')).length).toBe(1);
    expect(api.solicitudes.filter(solicitud => solicitud.ruta.endsWith('/login')).length).toBe(1);
    expect(escritura).not.toHaveBeenCalled();
    expect(api.rutasInesperadas).toEqual([]);
    expect(montajesDelEfecto).toBe(2);
  });
});
