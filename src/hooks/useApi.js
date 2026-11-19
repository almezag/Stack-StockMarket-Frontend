import { useContext } from 'react';
import { ContextoApi } from '../contexts/ContextoApi.jsx';

export function useApi() {
  const cliente = useContext(ContextoApi);
  if (!cliente) {
    throw new Error('useApi requiere ProveedorApi.');
  }
  return cliente;
}
