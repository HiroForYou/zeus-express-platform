import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, PricingResponse } from './api/client';
import { useReveal } from './hooks/useReveal';
import './Landing.css';

const STEPS = [
  { n: '1', title: 'Registra tu envío', text: 'Completa los datos en un par de minutos y recibe tu código de rastreo al instante.' },
  { n: '2', title: 'Lo recogemos y movemos', text: 'Tu paquete sale de nuestro almacén en Lima y viaja con seguimiento en cada tramo.' },
  { n: '3', title: 'Pagas al recibir', text: 'El destinatario paga contra entrega. Sin pagos por adelantado ni cargos ocultos.' },
];

const SERVICES = [
  {
    title: 'Paquetería Express',
    text: 'Envíos rápidos y seguros para tus paquetes urgentes, de sobres a cajas de 10 kg.',
    image: '/images/service-express.jpg',
    alt: 'Una persona entrega una caja de cartón a otra',
    to: '/registrar',
    cta: 'Registrar envío',
  },
  {
    title: 'Flete de Carga Comercial',
    text: 'Soluciones logísticas para tu negocio, con costos optimizados por volumen.',
    image: '/images/service-comercial.jpg',
    alt: 'Vista aérea de un puerto con miles de contenedores',
    to: '/tarifas',
    cta: 'Ver tarifas',
  },
  {
    title: 'Flete de Carga Agrícola',
    text: 'Transporte confiable de tus productos del campo hasta su destino.',
    image: '/images/service-agricola.jpg',
    alt: 'Campo de cultivo dorado al atardecer',
    to: '/tarifas',
    cta: 'Ver tarifas',
  },
];

const STATS = [
  { value: '6', label: 'destinos en el país' },
  { value: '24/7', label: 'seguimiento en línea' },
  { value: '100%', label: 'pago contra entrega' },
];

function useFromPrices() {
  const [prices, setPrices] = useState<{ city: string; from: number }[] | null>(null);
  useEffect(() => {
    let alive = true;
    api<PricingResponse>('/api/pricing')
      .then((res) => {
        if (!alive) return;
        setPrices(
          res.data.map((d) => ({ city: d.destination, from: Math.min(...d.rates.map((r) => r.price)) })),
        );
      })
      .catch(() => alive && setPrices([]));
    return () => {
      alive = false;
    };
  }, []);
  return prices;
}

export default function Landing() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const prices = useFromPrices();
  useReveal(prices); // re-scan once the async destination cards exist

  const onTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    navigate(trimmed ? `/rastrear?code=${encodeURIComponent(trimmed)}` : '/rastrear');
  };

  return (
    <main>
      {/* Hero */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="hero-eyebrow">Envíos y logística en todo el Perú</p>
            <h1 id="hero-title">
              Tu carga llega, <span>nosotros la cuidamos</span> en el camino.
            </h1>
            <p className="hero-lead">
              Registra tu envío en minutos, sigue cada tramo en tiempo real y paga solo cuando tu paquete llega a destino.
            </p>
            <div className="hero-cta">
              <Link to="/registrar" className="btn btn-primary">Registrar envío</Link>
              <Link to="/tarifas" className="btn btn-ghost">Ver tarifas</Link>
            </div>
          </div>

          <form className="track-card" onSubmit={onTrack} aria-labelledby="track-title">
            <h2 id="track-title">Rastrea tu paquete</h2>
            <p>Ingresa tu código para ver dónde está ahora.</p>
            <label htmlFor="hero-code" className="visually-hidden">Código de rastreo</label>
            <input
              id="hero-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ZE-20260203-001"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <button type="submit" className="btn btn-primary">Consultar</button>
          </form>
        </div>
      </section>

      {/* Stats */}
      <section className="stats container reveal" aria-label="Zeus Express en cifras">
        {STATS.map((s) => (
          <div key={s.label} className="stat">
            <strong>{s.value}</strong>
            <span>{s.label}</span>
          </div>
        ))}
      </section>

      {/* Services */}
      <section className="section container" id="servicios" aria-labelledby="servicios-title">
        <header className="section-head reveal">
          <p className="eyebrow">Servicios</p>
          <h2 id="servicios-title">Una solución para cada tipo de carga</h2>
        </header>
        <div className="services-grid">
          {SERVICES.map((s, i) => (
            <article key={s.title} className="service-card reveal" style={{ transitionDelay: `${i * 80}ms` }}>
              <img src={s.image} alt={s.alt} loading="lazy" width="900" height="600" />
              <div className="service-body">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <Link to={s.to} className="service-link">{s.cta} <span aria-hidden="true">→</span></Link>
              </div>
            </article>
          ))}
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

      {/* Destinations */}
      <section className="section container" aria-labelledby="dest-title">
        <header className="section-head reveal">
          <p className="eyebrow">Destinos</p>
          <h2 id="dest-title">Llegamos donde tu negocio lo necesita</h2>
        </header>
        <ul className="dest-grid">
          {prices === null &&
            Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="dest-card" aria-hidden="true">
                <div className="skeleton" style={{ height: 22, width: '60%' }} />
                <div className="skeleton" style={{ height: 16, width: '40%', marginTop: 10 }} />
              </li>
            ))}
          {prices?.map((p) => (
            <li key={p.city} className="dest-card reveal">
              <Link to={`/registrar?destino=${encodeURIComponent(p.city)}`}>
                <span className="dest-city">{p.city}</span>
                <span className="dest-price">desde S/ {p.from.toFixed(2)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {prices?.length === 0 && <p className="dest-empty">Consulta nuestras tarifas actualizadas en la sección de tarifas.</p>}
      </section>

      {/* Final CTA */}
      <section className="cta-band" aria-labelledby="cta-title">
        <div className="container cta-inner reveal">
          <h2 id="cta-title">¿Listo para enviar?</h2>
          <p>Registra tu primer envío ahora y recibe tu código de rastreo al instante.</p>
          <Link to="/registrar" className="btn btn-primary">Registrar envío</Link>
        </div>
      </section>
    </main>
  );
}
