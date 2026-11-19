import { useContext } from 'react';
import { ContextoCarrito } from '../contexts/ContextoCarrito.jsx';

export function useCarrito() {
  return useContext(ContextoCarrito);
}
