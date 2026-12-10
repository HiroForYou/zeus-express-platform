import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Landing from './Landing';

// Inner pages load on demand so the landing stays light.
const RegistrarEnvio = lazy(() => import('./pages/RegistrarEnvio'));
const Cotizar = lazy(() => import('./pages/Cotizar'));
const Nosotros = lazy(() => import('./pages/Nosotros'));
const Legal = lazy(() => import('./pages/Legal'));
const Rastrear = lazy(() => import('./pages/Rastrear'));
const Tarifas = lazy(() => import('./pages/Tarifas'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminResumen = lazy(() => import('./pages/admin/AdminResumen'));
const AdminEnvios = lazy(() => import('./pages/AdminEnvios'));
const AdminEnvioDetalle = lazy(() => import('./pages/admin/AdminEnvioDetalle'));
const AdminTarifas = lazy(() => import('./pages/admin/AdminTarifas'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status" className="visually-hidden">Cargando…</p>}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/registrar" element={<RegistrarEnvio />} />
            <Route path="/rastrear" element={<Rastrear />} />
            <Route path="/tarifas" element={<Tarifas />} />
            <Route path="/cotizar/:servicio" element={<Cotizar />} />
            <Route path="/nosotros" element={<Nosotros />} />
            <Route path="/privacidad" element={<Legal kind="privacidad" />} />
            <Route path="/terminos" element={<Legal kind="terminos" />} />
            <Route path="/reclamos" element={<Legal kind="reclamos" />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          {/* Admin has its own chrome, without the public header/footer. */}
          <Route path="/admin" element={<AdminLogin />} />
          <Route element={<AdminLayout />}>
            <Route path="/admin/resumen" element={<AdminResumen />} />
            <Route path="/admin/envios" element={<AdminEnvios />} />
            <Route path="/admin/envios/:id" element={<AdminEnvioDetalle />} />
            <Route path="/admin/tarifas" element={<AdminTarifas />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
