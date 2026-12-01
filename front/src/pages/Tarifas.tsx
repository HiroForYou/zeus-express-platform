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
      .catch(() => setError('No se pudieron cargar las tarifas. Recarga la página para intentarlo de nuevo.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <main className="tarifas-page"><p role="status">Cargando tarifas…</p></main>;
  if (error) return <main className="tarifas-page"><p className="tarifas-error" role="alert">{error}</p></main>;
  if (!data?.length) return <main className="tarifas-page"><p>No hay tarifas disponibles por ahora.</p></main>;

  const sizes = data[0]?.rates.map((r) => r.size) ?? [];

  return (
    <main className="tarifas-page">
      <h1>Tarifas de envío</h1>
      <p className="tarifas-origin">Origen: Lima</p>
      {/* Focusable so keyboard users can scroll the table horizontally on small screens. */}
      <div className="tarifas-table-wrap" tabIndex={0} role="region" aria-labelledby="tarifas-caption">
        <table className="tarifas-table">
          <caption id="tarifas-caption" className="visually-hidden">
            Precio por destino y tamaño de paquete, en soles
          </caption>
          <thead>
            <tr>
              <th scope="col">Destino</th>
              {sizes.map((s) => (
                <th key={s} scope="col">{SIZE_LABELS[s] ?? s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((dest) => (
              <tr key={dest.destination}>
                <th scope="row">{dest.destination}</th>
                {dest.rates.map((r) => (
                  <td key={r.size}>S/ {r.price.toFixed(2)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tarifas-note">Pago contra entrega en destino. Precios en soles (S/).</p>
    </main>
  );
}
