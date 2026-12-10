import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, PricingResponse } from './api/client';
import { useReveal } from './hooks/useReveal';
import BenefitIcon, { BenefitIconName } from './components/BenefitIcon';
import ServiceIcon from './components/ServiceIcon';
import { ABOUT_INTRO, ABOUT_TITLE } from './lib/about';
import { FEATURED_DESTINATIONS } from './lib/destinations';
import { ABOUT_PATH, Lane, SECTION_IDS, SERVICE_PATHS } from './lib/sections';
import './Landing.css';

const STEPS = [
  { n: '1', title: 'Registra tu envío', text: 'Completa los datos en un par de minutos y recibe tu código de rastreo al instante.' },
  { n: '2', title: 'Lo recogemos y movemos', text: 'Tu paquete sale de nuestro almacén en Lima y viaja con seguimiento en cada tramo.' },
  { n: '3', title: 'Pagas al recibir', text: 'El destinatario paga contra entrega. Sin pagos por adelantado ni cargos ocultos.' },
];

type Service = {
  lane: Lane;
  title: string;
  /** Always visible. */
  text: string;
  /** Extra detail: revealed on hover or focus on desktop, hidden in the compact mobile rows. */
  facts: string[];
  cta: string;
  image: string;
};

// The tiles introduce each service; the forms live on their own pages.
const SERVICES: Service[] = [
  {
    lane: 'agricola',
    title: 'Carga agrícola',
    text: 'Plátano, papaya, palta y más, de la chacra al mercado.',
    facts: ['Cotización según tu volumen y destino', 'Camiones de 25 y 30 ton', 'Fotos y audios por WhatsApp'],
    cta: 'Cotizar carga agrícola',
    image: '/images/cargo-agricola.jpg',
  },
  {
    lane: 'paqueteria',
    title: 'Paquetería y encomiendas',
    text: 'Paquetes y encomiendas con tarifas según peso y destino.',
    facts: ['Código de rastreo al instante', 'Pagas contra entrega, sin sorpresas', 'Sobres y cajas hasta 10 kg'],
    cta: 'Registrar envío',
    image: '/images/cargo-paqueteria.jpg',
  },
  {
    lane: 'general',
    title: 'Carga general',
    text: 'Equipos, maquinaria, vehículos, línea blanca y mercadería.',
    facts: ['Maquinaria compacta y vehículos', 'Carga de otras agencias', 'Cotización a tu medida'],
    cta: 'Cotizar carga general',
    image: '/images/cargo-general.jpg',
  },
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

const BENEFITS: { icon: BenefitIconName; title: string; text: string }[] = [
  { icon: 'truck', title: 'Flota versátil', text: 'Camiones de 25 y 30 ton, furgonetas y unidades menores.' },
  { icon: 'pin', title: 'Cobertura nacional', text: 'Conectamos las principales ciudades del Perú.' },
  { icon: 'shield', title: 'Transporte seguro', text: 'Cuidado y responsabilidad en cada carga.' },
  { icon: 'headset', title: 'Atención personalizada', text: 'Cotizaciones a tu medida y seguimiento permanente.' },
];

type DestinationCard = { city: string; department: string | null; from: number };

function useDestinations() {
  const [destinations, setDestinations] = useState<DestinationCard[] | null>(null);
  useEffect(() => {
    let alive = true;
    api<PricingResponse>('/api/pricing')
      .then((res) => {
        if (!alive) return;
        setDestinations(
          res.data.map((d) => ({
            city: d.destination,
            department: d.department,
            from: Math.min(...d.rates.map((r) => r.price)),
          })),
        );
      })
      .catch(() => alive && setDestinations([]));
    return () => {
      alive = false;
    };
  }, []);
  return destinations;
}

export default function Landing() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const destinations = useDestinations();
  useReveal(destinations); // re-scan once the async prices exist

  const byCity = new Map(destinations?.map((d) => [d.city, d]));

  const onTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    navigate(trimmed ? `/rastrear?code=${encodeURIComponent(trimmed)}` : '/rastrear');
  };

  return (
    <main>
      {/* Hero: headline, tracking and the three service tiles share one background and fit in the first screen. */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero-copy">
          <p className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Desde Lima a Huánuco, Ucayali y el VRAEM
          </p>
          <h1 id="hero-title">
            Movemos tu carga,
            <span>impulsamos tu negocio.</span>
          </h1>
          <p className="hero-lead">Transporte de carga general, agrícola y paquetería a nivel nacional.</p>
          <form className="hero-track" id={SECTION_IDS.tracking} onSubmit={onTrack}>
            <label htmlFor="hero-code">Rastrea tu paquete</label>
            <div className="hero-track-row">
              <SearchIcon />
              <input
                id="hero-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="ZE-20260203-001"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
              <button type="submit" className="btn btn-primary">Rastrear</button>
            </div>
          </form>
        </div>

        <div className="container lanes" id={SECTION_IDS.services}>
          <h2 className="visually-hidden">Servicios</h2>
          <ul className="svc-grid">
            {SERVICES.map((s) => (
              <li key={s.lane} className="svc" data-lane={s.lane}>
                <Link
                  to={SERVICE_PATHS[s.lane]}
                  className="svc-link"
                  aria-labelledby={`svc-${s.lane}-title`}
                  aria-describedby={`svc-${s.lane}-text`}
                >
                  <img src={s.image} alt="" width="1200" height="800" loading="eager" decoding="async" />
                  <div className="svc-body">
                    <h3 className="svc-head" id={`svc-${s.lane}-title`}>
                      <ServiceIcon lane={s.lane} className="svc-icon" />
                      {s.title}
                    </h3>
                    <p className="svc-text" id={`svc-${s.lane}-text`}>{s.text}</p>
                    <div className="svc-more">
                      <ul>
                        {s.facts.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <span className="svc-cta">
                      {s.cta}
                      <ArrowIcon />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section className="section how" aria-labelledby="how-title">
        <div className="container how-grid">
          <div className="how-photo reveal">
            <img src="/images/warehouse.jpg" alt="Pasillo de un almacén con estantes llenos de cajas" loading="lazy" width="1000" height="1333" />
          </div>
          <div>
            <header className="section-head left reveal">
              <p className="eyebrow">Cómo funciona</p>
              <h2 id="how-title">Enviar es tan simple como tres pasos</h2>
            </header>
            <ol className="steps">
              {STEPS.map((s, i) => (
                <li key={s.n} className="step reveal" style={{ transitionDelay: `${i * 90}ms` }}>
                  <span className="step-n" aria-hidden="true">{s.n}</span>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Why Zeus Express: the four facts that used to crowd the hero. */}
      <section className="section container" aria-labelledby="why-title">
        <header className="section-head reveal">
          <p className="eyebrow">Por qué Zeus Express</p>
          <h2 id="why-title">Lo que puedes esperar de nosotros</h2>
        </header>
        <ul className="benefit-grid">
          {BENEFITS.map((b, i) => (
            <li key={b.title} className="benefit-card reveal" style={{ transitionDelay: `${i * 70}ms` }}>
              <BenefitIcon name={b.icon} />
              <strong>{b.title}</strong>
              <span>{b.text}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Destinations: four with a photo; the full list with prices is on /tarifas. */}
      <section className="section container" aria-labelledby="dest-title">
        <header className="section-head reveal">
          <p className="eyebrow">Destinos</p>
          <h2 id="dest-title">Llegamos donde tu negocio lo necesita</h2>
          {destinations && destinations.length > 0 && (
            <p className="section-lead">Desde Lima a {destinations.length} destinos en la selva y la sierra del Perú.</p>
          )}
        </header>

        <ul className="dest-grid">
          {FEATURED_DESTINATIONS.map((f) => {
            const info = byCity.get(f.city);
            return (
              <li key={f.city} className="dest-card reveal">
                <Link to={`/registrar?destino=${encodeURIComponent(f.city)}`}>
                  <img src={f.image} alt={f.alt} width="800" height="600" loading="lazy" />
                  <span className="dest-info">
                    <span className="dest-city">{f.city}</span>
                    {info?.department && info.department !== f.city && (
                      <span className="dest-region">{info.department}</span>
                    )}
                    {info ? (
                      <span className="dest-price">desde S/ {info.from.toFixed(2)}</span>
                    ) : (
                      <span className="dest-price dest-price-pending">Enviar aquí</span>
                    )}
                    <span className="dest-note">Pago contra entrega</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="dest-more">
          <Link to="/tarifas" className="btn btn-outline">
            {destinations && destinations.length > 0 ? `Ver los ${destinations.length} destinos y sus tarifas` : 'Ver todas las tarifas'}
            <ArrowIcon />
          </Link>
        </div>
      </section>

      {/* About: a short teaser; the full story is on /nosotros. */}
      <section className="section container about-teaser" aria-labelledby="about-title">
        <div className="about-teaser-copy reveal">
          <p className="eyebrow">Nosotros</p>
          <h2 id="about-title">{ABOUT_TITLE}</h2>
          <p>{ABOUT_INTRO[0]}</p>
          <Link to={ABOUT_PATH} className="btn btn-outline">
            Conoce más sobre Zeus Express
            <ArrowIcon />
          </Link>
        </div>
        <p className="about-stat reveal">
          <strong>+8 años</strong>
          <span>de experiencia operativa fleteando para empresas de carga consolidada y paquetería interprovincial.</span>
        </p>
      </section>

      {/* Final CTA */}
      <section className="cta-band" aria-labelledby="cta-title">
        <div className="container cta-inner reveal">
          <h2 id="cta-title">¿Listo para enviar?</h2>
          <p>Registra tu primer envío ahora y recibe tu código de rastreo al instante.</p>
          <Link to={SERVICE_PATHS.paqueteria} className="btn btn-primary">Registrar envío</Link>
        </div>
      </section>
    </main>
  );
}
