import { Link } from 'react-router-dom';
import './SiteFooter.css';

export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <div className="footer-brand">
            <span className="brand-mark" aria-hidden="true">ZE</span>
            <span>ZEUS EXPRESS</span>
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
          </ul>
        </div>

        <div>
          <h2 className="footer-title">Contacto</h2>
          <ul>
            <li><a href="tel:+5150033833">500 33 833</a></li>
            <li><a href="mailto:contacto@zeusexpress.pe">contacto@zeusexpress.pe</a></li>
            <li>Lima, Perú</li>
          </ul>
        </div>

        <div>
          <h2 className="footer-title">Equipo</h2>
          <ul>
            <li><Link to="/admin">Acceso administrador</Link></li>
          </ul>
        </div>
      </div>

      <div className="container footer-bottom">
        <p>&copy; {year} Zeus Express. Todos los derechos reservados.</p>
      </div>
    </footer>
  );
}
