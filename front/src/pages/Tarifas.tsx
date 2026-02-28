import { useEffect, useState } from 'react';
import { api, PricingResponse } from '../api/client';
import './Tarifas.css';

const SIZE_LABELS: Record<string, string> = {
  envelope: 'Sobre',
  XXS: 'XXS',
  XS: 'XS',
  S: 'S',
  M: 'M',
  L: 'L',
};

export default function Tarifas() {
  const [data, setData] = useState<PricingResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<PricingResponse>('/api/pricing')
      .then((res) => setData(res.data))
      .catch(() => setError('No se pudieron cargar las tarifas.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="tarifas-page"><p>Cargando tarifas…</p></div>;
  if (error) return <div className="tarifas-page"><p className="tarifas-error">{error}</p></div>;
  if (!data?.length) return <div className="tarifas-page"><p>No hay tarifas disponibles.</p></div>;

  const sizes = data[0]?.rates.map((r) => r.size) ?? [];

  return (
    <div className="tarifas-page">
      <h1>Tarifas de envío</h1>
      <p className="tarifas-origin">Origen: Lima</p>
      <div className="tarifas-table-wrap">
        <table className="tarifas-table">
          <thead>
            <tr>
              <th>Destino</th>
              {sizes.map((s) => (
                <th key={s}>{SIZE_LABELS[s] ?? s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((dest) => (
              <tr key={dest.destination}>
                <td><strong>{dest.destination}</strong></td>
                {dest.rates.map((r) => (
                  <td key={r.size}>S/ {r.price.toFixed(2)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tarifas-note">Pago contra entrega en destino. Precios en soles (S/).</p>
    </div>
  );
}
