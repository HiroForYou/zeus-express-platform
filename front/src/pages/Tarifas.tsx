import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage, PricingResponse } from '../api/client';
import { SIZE_OPTIONS } from '../lib/status';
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
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    api<PricingResponse>('/api/pricing')
      .then((res) => alive && setData(res.data))
      .catch((e) => alive && setError(errorMessage(e, 'No se pudieron cargar las tarifas.')));
    return () => {
      alive = false;
    };
  }, [attempt]);

  // The API returns rates in arbitrary order; show them smallest to largest.
  const sizes = SIZE_OPTIONS.map((s) => s.id as string).filter((id) => data?.[0]?.rates.some((r) => r.size === id));

  return (
    <main>
      <section className="page-hero" style={{ '--hero-image': "url('/images/port.jpg')" } as React.CSSProperties}>
        <div className="container">
          <h1>Tarifas de envío</h1>
          <p>Precios claros por destino y tamaño, saliendo desde Lima. Pagas contra entrega.</p>
        </div>
      </section>

      <div className="container tarifas-body">
        {error && (
          <div className="tarifas-error" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn-outline" onClick={() => setAttempt((n) => n + 1)}>
              Reintentar
            </button>
          </div>
        )}

        {!data && !error && (
          <div className="card" role="status" aria-label="Cargando tarifas">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton" style={{ height: 44, marginBottom: 10 }} />
            ))}
          </div>
        )}

        {data && data.length === 0 && <p className="card">No hay tarifas disponibles por ahora.</p>}

        {data && data.length > 0 && (
          <>
            {/* Focusable so keyboard users can scroll the table horizontally on small screens. */}
            <div className="card tarifas-card">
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
                      <th scope="col"><span className="visually-hidden">Acción</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((dest) => (
                      <tr key={dest.destination}>
                        <th scope="row">
                          {dest.destination}
                          {dest.department && (
                            <span className="tarifas-place">
                              {[dest.department, dest.province, dest.district].filter(Boolean).join(', ')}
                            </span>
                          )}
                        </th>
                        {sizes.map((size) => {
                          const rate = dest.rates.find((r) => r.size === size);
                          return <td key={size}>{rate ? `S/ ${rate.price.toFixed(2)}` : '—'}</td>;
                        })}
                        <td>
                          <Link
                            to={`/registrar?destino=${encodeURIComponent(dest.destination)}`}
                            className="tarifas-link"
                            aria-label={`Enviar a ${dest.destination}`}
                          >
                            Enviar
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <ul className="tarifas-notes">
              <li>Pago contra entrega en destino. Precios en soles (S/).</li>
              <li>Límites de peso: XXS 0.25 kg, XS 0.5 kg, S 2 kg, M 5 kg, L 10 kg. Los sobres no tienen límite.</li>
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
