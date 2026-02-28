import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Landing from './Landing';
import RegistrarEnvio from './pages/RegistrarEnvio';
import Rastrear from './pages/Rastrear';
import Tarifas from './pages/Tarifas';
import AdminLogin from './pages/AdminLogin';
import AdminEnvios from './pages/AdminEnvios';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/registrar" element={<RegistrarEnvio />} />
        <Route path="/rastrear" element={<Rastrear />} />
        <Route path="/tarifas" element={<Tarifas />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/envios" element={<AdminEnvios />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
