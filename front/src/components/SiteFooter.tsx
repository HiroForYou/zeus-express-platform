import { Link } from 'react-router-dom';
import { CONTACT } from '../lib/contact';
import { ABOUT_PATH, SERVICE_PATHS } from '../lib/sections';
import './SiteFooter.css';

export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <div className="footer-brand">
            {/* White "ZEUS" for the dark footer. */}
            <img src="/images/logo-zeus-express-light.svg" alt="Zeus Express" width="178" height="44" loading="lazy" />
          </div>
          <p className="footer-text">
            Paquetería y carga con seguimiento en cada tramo. Pagas contra entrega, sin sorpresas.
          </p>
        </div>

        <div>
          <h2 className="footer-title">Servicios</h2>
          <ul>
            <li><Link to="/registrar">Registrar envío</Link></li>
            <li><Link to="/rastrear">Rastrear paquete</Link></li>
            <li><Link to="/tarifas">Ver tarifas</Link></li>
            <li><Link to={SERVICE_PATHS.agricola}>Cotizar carga agrícola</Link></li>
            <li><Link to={SERVICE_PATHS.general}>Cotizar carga general</Link></li>
            <li><Link to={ABOUT_PATH}>Nosotros</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="footer-title">Contacto</h2>
          <ul>
            <li><a href={CONTACT.phoneHref}>{CONTACT.phone}</a></li>
            <li><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
            <li>{CONTACT.place}</li>
          </ul>
        </div>
      </div>

      <div className="container footer-bottom">
        <p>&copy; {year} Zeus Express. Todos los derechos reservados.</p>
        <nav className="footer-legal" aria-label="Información legal">
          <Link to="/reclamos">Reclamos y quejas</Link>
          <Link to="/privacidad">Privacidad</Link>
          <Link to="/terminos">Términos</Link>
          <Link to="/admin" className="footer-admin">Acceso administrador</Link>
        </nav>
      </div>
    </footer>
  );
}
