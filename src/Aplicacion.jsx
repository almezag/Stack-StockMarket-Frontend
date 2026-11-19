import { Route, Routes } from 'react-router-dom';
import PlantillaTienda from './components/templates/PlantillaTienda.jsx';
import PaginaInicio from './pages/PaginaInicio.jsx';
import PaginaNoEncontrada from './pages/PaginaNoEncontrada.jsx';
import PaginaCatalogo from './pages/PaginaCatalogo.jsx';
import PaginaCarrito from './pages/PaginaCarrito.jsx';
import PaginaRegistro from './pages/PaginaRegistro.jsx';
import PaginaInicioSesion from './pages/PaginaInicioSesion.jsx';
import PaginaCheckout from './pages/PaginaCheckout.jsx';
import PaginaPago from './pages/PaginaPago.jsx';
import PaginaConfirmacion from './pages/PaginaConfirmacion.jsx';
import PaginaOrdenes from './pages/PaginaOrdenes.jsx';
import PaginaContacto from './pages/PaginaContacto.jsx';
import PaginaQuienesSomos from './pages/PaginaQuienesSomos.jsx';
import { ProveedorApi } from './contexts/ContextoApi.jsx';
import { ProveedorProductos } from './contexts/ContextoProductos.jsx';
import { ProveedorCarrito } from './contexts/ContextoCarrito.jsx';
import { ProveedorUsuarios } from './contexts/ContextoUsuarios.jsx';
import { ProveedorCompra } from './contexts/ContextoCompra.jsx';
import PaginaAccesoAdministrativo from './pages/PaginaAccesoAdministrativo.jsx';
import PaginaPanelAdministracion from './pages/PaginaPanelAdministracion.jsx';
import RutaAdministracion from './components/templates/RutaAdministracion.jsx';

export default function Aplicacion({ cliente } = {}) {
  return (
    <ProveedorApi cliente={cliente}>
      <ProveedorUsuarios>
        <ProveedorProductos>
          <ProveedorCarrito>
            <ProveedorCompra>
              <Routes>
                <Route element={<PlantillaTienda />}>
                  <Route path="/" element={<PaginaInicio />} />
                  <Route path="/catalogo" element={<PaginaCatalogo />} />
                  <Route path="/carrito" element={<PaginaCarrito />} />
                  <Route path="/registro" element={<PaginaRegistro />} />
                  <Route path="/login" element={<PaginaInicioSesion />} />
                  <Route path="/admin" element={<PaginaAccesoAdministrativo />} />
                  <Route element={<RutaAdministracion />}>
                    <Route path="/panel-administracion" element={<PaginaPanelAdministracion />} />
                  </Route>
                  <Route path="/checkout" element={<PaginaCheckout />} />
                  <Route path="/pago" element={<PaginaPago />} />
                  <Route path="/confirmacion" element={<PaginaConfirmacion />} />
                  <Route path="/confirmacion/:id" element={<PaginaConfirmacion />} />
                  <Route path="/ordenes" element={<PaginaOrdenes />} />
                  <Route path="/contacto" element={<PaginaContacto />} />
                  <Route path="/quienes-somos" element={<PaginaQuienesSomos />} />
                  <Route path="*" element={<PaginaNoEncontrada />} />
                </Route>
              </Routes>
            </ProveedorCompra>
          </ProveedorCarrito>
        </ProveedorProductos>
      </ProveedorUsuarios>
    </ProveedorApi>
  );
}
