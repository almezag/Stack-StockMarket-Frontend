import { useContext } from 'react';
import { ContextoProductos } from '../contexts/ContextoProductos.jsx';

export function useProductos() {
  return useContext(ContextoProductos);
}
