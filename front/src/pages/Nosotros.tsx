import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, PricingResponse } from '../api/client';
import ServiceIcon from '../components/ServiceIcon';
import { ABOUT_INTRO, ABOUT_TITLE, ABOUT_VALUES, ABOUT_VISION } from '../lib/about';
import { Lane, SERVICE_LINKS, SERVICE_PATHS } from '../lib/sections';
import './Nosotros.css';

// The same descriptions the landing tiles are based on (mejoras.pdf).
const SERVICE_TEXT: Record<Lane, string> = {
  agricola: 'Transporte de plátano, papaya, palta y otros productos agrícolas, según tu volumen y destino.',
  paqueteria: 'Paquetes, encomiendas y mercadería de menor volumen, con tarifas según peso y destino.',
  general: 'Equipos, maquinaria de menor tamaño, vehículos, línea blanca y mercadería en general.',
};

/** Departments we deliver to, with how many destinations each has, from the live price list. */
function useCoverage() {
  const [coverage, setCoverage] = useState<Array<{ department: string; count: number }> | null>(null);
  useEffect(() => {
    let alive = true;
    api<PricingResponse>('/api/pricing')
      .then((res) => {
        if (!alive) return;
        const counts = new Map<string, number>();
        for (const d of res.data) {
          const key = d.department ?? 'Otros';
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        setCoverage([...counts.entries()].map(([department, count]) => ({ department, count })).sort((a, b) => b.count - a.count || a.department.localeCompare(b.department, 'es')));
      })
      .catch(() => alive && setCoverage([]));
    return () => {
      alive = false;
    };
  }, []);
  return coverage;
}

export default function Nosotros() {
  const coverage = useCoverage();
  const total = coverage?.reduce((n, c) => n + c.count, 0) ?? 0;

  return (
    <main>
      <section className="page-hero" style={{ '--hero-image': "url('/images/warehouse.jpg')" } as React.CSSProperties}>
        <div className="container">
          <h1>Nosotros</h1>
          <p>Operador logístico peruano de carga consolidada, paquetería y carga agrícola.</p>
        </div>
      </section>

      <div className="container nosotros-body">
        <section className="nosotros-intro" aria-labelledby="nosotros-title">
          <div className="nosotros-copy">
            <p className="eyebrow">Quiénes somos</p>
            <h2 id="nosotros-title">{ABOUT_TITLE}</h2>
            {ABOUT_INTRO.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          <aside className="nosotros-values card" aria-label="Lo que nos distingue">
            <ul>
              {ABOUT_VALUES.map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          </aside>
        </section>

        <section className="nosotros-vision" aria-labelledby="vision-title">
          <h2 id="vision-title" className="eyebrow">Nuestra visión</h2>
          <p>{ABOUT_VISION}</p>
        </section>

        <section aria-labelledby="que-hacemos-title">
          <h2 id="que-hacemos-title" className="nosotros-heading">Qué hacemos</h2>
          <ul className="nosotros-services">
            {SERVICE_LINKS.map((s) => (
              <li key={s.lane} data-lane={s.lane}>
                <Link to={SERVICE_PATHS[s.lane]} className="nosotros-service">
                  <ServiceIcon lane={s.lane} className="nosotros-service-icon" />
                  <span className="nosotros-service-title">{s.label}</span>
                  <span className="nosotros-service-text">{SERVICE_TEXT[s.lane]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {coverage && coverage.length > 0 && (
          <section aria-labelledby="donde-title">
            <h2 id="donde-title" className="nosotros-heading">Dónde operamos</h2>
            <p className="nosotros-coverage-lead">
              Salimos desde Lima a {total} destinos en {coverage.length} departamentos, con foco en el VRAEM y la ruta
              Huánuco - Ucayali.
            </p>
            <ul className="nosotros-chips">
              {coverage.map((c) => (
                <li key={c.department}>
                  <strong>{c.department}</strong>
                  <span>{c.count === 1 ? '1 destino' : `${c.count} destinos`}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="nosotros-actions">
          <Link to={SERVICE_PATHS.paqueteria} className="btn btn-primary">Registrar envío</Link>
          <Link to="/tarifas" className="btn btn-outline">Ver tarifas</Link>
        </div>
      </div>
    </main>
  );
}
