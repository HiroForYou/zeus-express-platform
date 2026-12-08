import { NavLink } from 'react-router-dom';
import ServiceIcon from './ServiceIcon';
import { Lane, SERVICE_LINKS } from '../lib/sections';
import './ServiceShell.css';

const HERO_IMAGES: Record<Lane, string> = {
  agricola: '/images/cargo-agricola.jpg',
  paqueteria: '/images/cargo-paqueteria.jpg',
  general: '/images/cargo-general.jpg',
};

interface Props {
  lane: Lane;
  title: string;
  lead: string;
  /** id of the <h1>; the form uses it as its accessible name. */
  titleId: string;
  children: React.ReactNode;
}

/** Page frame shared by the three service pages: hero, service switcher and one form card of fixed width. */
export default function ServiceShell({ lane, title, lead, titleId, children }: Props) {
  return (
    <main className="service-page" data-lane={lane}>
      <section
        className="page-hero service-hero"
        style={{ '--hero-image': `url('${HERO_IMAGES[lane]}')` } as React.CSSProperties}
      >
        <div className="container service-width">
          <h1 id={titleId}>{title}</h1>
          <p>{lead}</p>
        </div>
      </section>

      <nav className="service-tabs service-width" aria-label="Elige un servicio">
        {SERVICE_LINKS.map((s) => (
          <NavLink key={s.lane} to={s.to} className="service-tab" data-lane={s.lane}>
            <ServiceIcon lane={s.lane} className="service-tab-icon" />
            <span>{s.short}</span>
          </NavLink>
        ))}
      </nav>

      <div className="service-card service-width">{children}</div>
    </main>
  );
}
