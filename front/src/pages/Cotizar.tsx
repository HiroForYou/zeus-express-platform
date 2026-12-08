import { useParams } from 'react-router-dom';
import QuoteForm from '../components/QuoteForm';
import ServiceShell from '../components/ServiceShell';
import { AGRICOLA_QUOTE, GENERAL_QUOTE } from '../lib/quotes';
import NotFound from './NotFound';

const SERVICES = {
  agricola: {
    lane: 'agricola',
    title: 'Cotiza tu carga agrícola',
    lead: 'Completa los datos de tu producción, el origen y el destino para recibir una cotización personalizada.',
    config: AGRICOLA_QUOTE,
  },
  general: {
    lane: 'general',
    title: 'Cotiza tu carga general',
    lead: 'Mercadería, vehículos, equipos, maquinaria compacta o carga de otras agencias.',
    config: GENERAL_QUOTE,
  },
} as const;

export default function Cotizar() {
  const { servicio = '' } = useParams();
  if (!Object.prototype.hasOwnProperty.call(SERVICES, servicio)) return <NotFound />;
  const service = SERVICES[servicio as keyof typeof SERVICES];

  return (
    <ServiceShell lane={service.lane} title={service.title} lead={service.lead} titleId="cotizar-title">
      <QuoteForm config={service.config} titleId="cotizar-title" />
    </ServiceShell>
  );
}
