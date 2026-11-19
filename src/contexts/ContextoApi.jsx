import { createContext, useState } from 'react';
import { crearClienteApi } from '../services/clienteApi.js';

export const ContextoApi = createContext(null);
const sesionesInvitadas = new WeakMap();

// StrictMode puede repetir efectos antes de recibir Set-Cookie. Compartir ese POST
// evita crear dos propietarios invitados; un GET 401 nunca llama a este helper.
export function asegurarSesionInvitada(cliente) {
  if (!sesionesInvitadas.has(cliente)) {
    const promesa = cliente.crearSesionInvitada().catch(error => {
      sesionesInvitadas.delete(cliente);
      throw error;
    });
    sesionesInvitadas.set(cliente, promesa);
  }
  return sesionesInvitadas.get(cliente);
}

// Una instancia por proveedor: sesión en memoria compartida, sin singleton global.
export function ProveedorApi({ cliente, children }) {
  const [clientePropio] = useState(() => cliente ?? crearClienteApi());
  return <ContextoApi.Provider value={clientePropio}>{children}</ContextoApi.Provider>;
}
