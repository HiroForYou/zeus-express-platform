import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import './SiteHeader.css';

const LINKS = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/tarifas', label: 'Tarifas', end: false },
  { to: '/rastrear', label: 'Rastrear', end: false },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile menu whenever the route changes.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container site-header-inner">
        <Link to="/" className="brand" aria-label="Zeus Express, ir al inicio">
          <span className="brand-mark" aria-hidden="true">ZE</span>
          <span className="brand-name">
            ZEUS <span>EXPRESS</span>
          </span>
        </Link>

        <nav className="site-nav" aria-label="Principal">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="site-nav-link">
              {l.label}
            </NavLink>
          ))}
          <Link to="/registrar" className="btn btn-primary site-nav-cta">
            Registrar envío
          </Link>
        </nav>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="visually-hidden">{open ? 'Cerrar menú' : 'Abrir menú'}</span>
          <span className="menu-bars" aria-hidden="true" />
        </button>
      </div>

      <nav id="mobile-menu" className={`mobile-menu ${open ? 'is-open' : ''}`} aria-label="Principal móvil" hidden={!open}>
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className="mobile-menu-link">
            {l.label}
          </NavLink>
        ))}
        <Link to="/registrar" className="btn btn-primary">
          Registrar envío
        </Link>
      </nav>
    </header>
  );
}
