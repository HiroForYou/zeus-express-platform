import { useSearchParams } from 'react-router-dom';
import ServiceShell from '../components/ServiceShell';
import ShipmentForm from '../components/ShipmentForm';

export default function RegistrarEnvio() {
  const [searchParams] = useSearchParams();
  return (
    <ServiceShell
      lane="paqueteria"
      title="Registra tu envío"
      lead="Registra tu envío y realiza el seguimiento de manera rápida y segura."
      titleId="registrar-title"
    >
      <ShipmentForm titleId="registrar-title" confirmHeading="h2" initialCity={searchParams.get('destino') ?? ''} />
    </ServiceShell>
  );
}
