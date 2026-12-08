import { Link } from 'react-router-dom';
import { ABOUT_INTRO, ABOUT_TITLE, ABOUT_VALUES, ABOUT_VISION } from '../lib/about';
import { SERVICE_PATHS } from '../lib/sections';
import './Nosotros.css';

export default function Nosotros() {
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

        <div className="nosotros-actions">
          <Link to={SERVICE_PATHS.paqueteria} className="btn btn-primary">Registrar envío</Link>
          <Link to="/tarifas" className="btn btn-outline">Ver tarifas</Link>
        </div>
      </div>
    </main>
  );
}
