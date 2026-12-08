import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import WhatsappIcon from './WhatsappIcon';
import { whatsappUrl } from '../lib/whatsapp';
import { ABOUT_PATH, SERVICE_LINKS } from '../lib/sections';
import './SiteHeader.css';

const PAGE_LINKS = [
  { to: '/tarifas', label: 'Tarifas' },
  { to: '/rastrear', label: 'Rastrea tu envío' },
  { to: ABOUT_PATH, label: 'Nosotros' },
];
const QUOTE_URL = whatsappUrl('Hola Zeus Express, quiero cotizar un envío.');

/** "Servicios" disclosure: a button that shows the three service links. */
function ServicesMenu() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { pathname, hash } = useLocation();

  useEffect(() => setOpen(false), [pathname, hash]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={wrapRef}
      className="services-menu"
      // Leaving the menu with Tab closes it.
      onBlur={(e) => !wrapRef.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        ref={buttonRef}
        type="button"
        className="site-nav-link services-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        Servicios
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <ul id={panelId} className="services-panel" hidden={!open}>
        {SERVICE_LINKS.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className="services-link" onClick={() => setOpen(false)}>
              <span className={`services-dot lane-dot-${s.lane}`} aria-hidden="true" />
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuoteButton({ className = '' }: { className?: string }) {
  return (
    <a href={QUOTE_URL} className={`btn btn-primary ${className}`} target="_blank" rel="noopener noreferrer">
      <WhatsappIcon />
      Cotiza ahora
    </a>
  );
}

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname, hash } = useLocation();

  // Close the mobile menu whenever the route or section anchor changes.
  useEffect(() => setOpen(false), [pathname, hash]);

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
          <img className="brand-logo" src="/images/logo-zeus-express.svg" alt="" width="162" height="40" />
          <span className="brand-tagline" aria-hidden="true">Transporte y Soluciones Logísticas</span>
        </Link>

        <nav className="site-nav" aria-label="Principal">
          <NavLink to="/" end className="site-nav-link">Inicio</NavLink>
          <ServicesMenu />
          {PAGE_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="site-nav-link">{l.label}</NavLink>
          ))}
          <QuoteButton className="site-nav-cta" />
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
        <NavLink to="/" end className="mobile-menu-link">Inicio</NavLink>
        <p className="mobile-menu-group" id="mobile-services-title">Servicios</p>
        <ul className="mobile-menu-sub" aria-labelledby="mobile-services-title">
          {SERVICE_LINKS.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className="mobile-menu-link">{s.label}</Link>
            </li>
          ))}
        </ul>
        {PAGE_LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} className="mobile-menu-link">{l.label}</NavLink>
        ))}
        <QuoteButton />
      </nav>
    </header>
  );
}
