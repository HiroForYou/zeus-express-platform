import { useState } from 'react'
import { Link } from 'react-router-dom'
import './Landing.css'

const TruckIcon = ({ fill = '#e85a1c', size = 80 }: { fill?: string; size?: number }) => (
  <svg width={size} height={size * 0.75} viewBox="0 0 24 24" fill={fill} aria-hidden="true">
    <path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
  </svg>
)

export default function Landing() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  return (
    <>
      {/* Top Bar */}
      <div className="top-bar">
        <div className="container">
          <div className="top-bar-content">
            <div className="top-bar-left">
              <a href="#">
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                </svg>
                Encuentra tu agencia
              </a>
              <Link to="/rastrear">
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21 16.5c-1.14-.5-2.31-.83-3.5-1V14c1.44.3 2.81.68 4.11 1.14.12.04.22.16.22.28v2.08c0 .12-.08.22-.19.26-.95.32-1.87.61-2.81.84-.25.06-.47-.12-.47-.38v-1.72zm-9.5-.5c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4zm0-2c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z" />
                </svg>
                RASTREA
              </Link>
              <a href="#">
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm9 14H6V10h12v10zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z" />
                </svg>
                RASTREA
              </a>
            </div>
            <div className="top-bar-right">
              <a href="#">
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                </svg>
                PE
              </a>
              <a href="#">
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="header">
        <div className="container">
          <div className="header-content">
            <div className="logo">
              <div className="logo-icon">ZE</div>
              <div className="logo-text"><span>Z</span>EUS</div>
            </div>

            <nav className="nav" aria-label="Principal">
              <a href="#" className="nav-item active">
                <svg className="nav-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
                </svg>
                Inicio
              </a>
              <a href="#" className="nav-item">
                <svg className="nav-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
                </svg>
                Servicios
              </a>
              <a href="#" className="nav-item">
                <svg className="nav-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                </svg>
                Rastrea
              </a>
              <a href="#" className="nav-item">
                <svg className="nav-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" />
                </svg>
                Pagado
              </a>
              <a href="#" className="nav-item">
                <svg className="nav-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z" />
                </svg>
                Agencias
              </a>
              <a href="#" className="nav-item">
                <svg className="nav-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
                </svg>
                Tarifas
              </a>
            </nav>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-label="Menú"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
            >
              <span className="hamburger" />
            </button>
          </div>

          <nav id="mobile-nav" aria-label="Principal" className={`mobile-nav ${mobileNavOpen ? 'active' : ''}`}>
            <div className="mobile-nav-grid">
              <a href="#" className="mobile-nav-item">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
                </svg>
                Inicio
              </a>
              <a href="#" className="mobile-nav-item">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
                </svg>
                Servicios
              </a>
              <a href="#" className="mobile-nav-item">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                </svg>
                Rastrea
              </a>
              <a href="#" className="mobile-nav-item">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" />
                </svg>
                Pagado
              </a>
              <a href="#" className="mobile-nav-item">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z" />
                </svg>
                Agencias
              </a>
              <a href="#" className="mobile-nav-item">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
                </svg>
                Tarifas
              </a>
            </div>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div className="hero-content">
            <div className="hero-logo">
              <div className="hero-logo-text">
                <span className="z">Z</span>EUS
              </div>
              <div className="hero-logo-subtitle">EXPRESS</div>
            </div>

            <div className="hero-trucks">
              <div className="truck-card">
                <div className="truck-icon">
                  <TruckIcon fill="#e85a1c" size={80} />
                </div>
              </div>
              <div className="truck-card">
                <div className="truck-icon">
                  <TruckIcon fill="#ff7a3d" size={80} />
                </div>
              </div>
              <div className="truck-card">
                <div className="truck-icon">
                  <TruckIcon fill="#ffffff" size={80} />
                </div>
              </div>
            </div>

            <div className="hero-cta">
              <Link to="/registrar" className="cta-button">Registrar Envío</Link>
              <Link to="/rastrear" className="cta-button cta-button-secondary">Rastrear mi Paquete</Link>
              <Link to="/tarifas" className="cta-button cta-button-secondary">Ver Tarifas</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="services" id="servicios">
        <div className="container">
          <div className="services-grid">
            <div className="service-card">
              <div className="service-image">
                <div className="service-placeholder">
                  <TruckIcon fill="#e85a1c" size={100} />
                </div>
              </div>
              <div className="service-content">
                <h3 className="service-title">Paquetería Express</h3>
                <p className="service-description">Envíos rápidos y seguros para tus paquetes urgentes</p>
                <a href="#" className="service-button">Más Detalles</a>
              </div>
            </div>

            <div className="service-card">
              <div className="service-image">
                <div className="service-placeholder">
                  <TruckIcon fill="#ff7a3d" size={100} />
                </div>
              </div>
              <div className="service-content">
                <h3 className="service-title">Flete Carga Comercial</h3>
                <p className="service-description">Soluciones logísticas para tu negocio, optimizamos costos.</p>
                <a href="#" className="service-button">Más Detalles</a>
              </div>
            </div>

            <div className="service-card">
              <div className="service-image">
                <div className="service-placeholder">
                  <TruckIcon fill="#2d2d2d" size={100} />
                </div>
              </div>
              <div className="service-content">
                <h3 className="service-title">Flete Carga Agrícola</h3>
                <p className="service-description">Transporte confiable para tus productos del campo a su destino</p>
                <a href="#" className="service-button">Más Detalles</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-content">
            <div className="footer-section">
              <div className="footer-logo">
                <div className="footer-logo-icon">ZE</div>
                <div className="footer-logo-text">ZEUS EXPRESS</div>
              </div>
              <p>&copy; 2024 ZEUS EXPRESS. TODOS LOS DERECHOS RESERVADOS.</p>
            </div>

            <div className="footer-section">
              <h4>Compromiso de calidad</h4>
              <p>Recopilamos la confianza en cada orden y entrega.</p>
              <p>Facilitamos envíos</p>
            </div>

            <div className="footer-section">
              <h4>Contacto</h4>
              <a href="#">www.zeusexpress.pe</a>
              <a href="tel:50033833">Tel: 500 33 833</a>
              <a href="mailto:contacto@zeusexpress.pe">contacto@zeusexpress.pe</a>
            </div>

            <div className="footer-section">
              <h4>Enlaces Rápidos</h4>
              <Link to="/">Inicio</Link>
              <Link to="/registrar">Registrar Envío</Link>
              <Link to="/rastrear">Rastrear Envío</Link>
              <Link to="/tarifas">Tarifas</Link>
              <Link to="/admin">Admin</Link>
            </div>
          </div>

          <div className="footer-bottom">
            <p>&copy; 2024 ZEUS EXPRESS. TODOS LOS DERECHOS RESERVADOS.</p>
          </div>
        </div>
      </footer>
    </>
  )
}
