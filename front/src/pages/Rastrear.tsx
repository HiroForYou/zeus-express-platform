import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError, errorMessage, TrackResponse } from '../api/client';
import CopyButton from '../components/CopyButton';
import StatusBadge from '../components/StatusBadge';
import { STATUS_FLOW, STATUS_LABELS } from '../lib/status';
import './Rastrear.css';

const dateTimeFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
// eta_date is a calendar date (YYYY-MM-DD); format it in UTC so it does not shift a day.
const dateFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' });

export default function Rastrear() {
  const [searchParams, setSearchParams] = useSearchParams();
  const codeParam = searchParams.get('code') ?? '';
  const [code, setCode] = useState(codeParam);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // True when the API did not recognise the code: the input is marked in red.
  const [codeInvalid, setCodeInvalid] = useState(false);
  const [data, setData] = useState<TrackResponse['data'] | null>(null);

  const track = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed) return;
    setError(null);
    setCodeInvalid(false);
    setData(null);
    setLoading(true);
    try {
      const res = await api<TrackResponse>(`/api/shipments/track/${encodeURIComponent(trimmed)}`);
      setData(res.data);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
        setCodeInvalid(true);
        setError(`No encontramos un envío con el código ${trimmed}. Revisa que esté completo, por ejemplo ZE-20260203-001.`);
      } else {
        setError(errorMessage(err, 'No se pudo consultar el envío. Inténtalo de nuevo.'));
      }
    } finally {
      setLoading(false);
    }
  };

  // A shared link (?code=...) runs the search on arrival.
  useEffect(() => {
    if (codeParam) {
      setCode(codeParam);
      track(codeParam);
    }
  }, [codeParam]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    if (trimmed === codeParam) track(trimmed);
    else setSearchParams({ code: trimmed }); // updates the URL; the effect runs the search
  };

  const shareUrl = data
    ? `${window.location.origin}${window.location.pathname}?code=${encodeURIComponent(data.tracking_code)}`
    : '';

  const stepIndex = data ? STATUS_FLOW.indexOf(data.status as (typeof STATUS_FLOW)[number]) : -1;
  const cancelled = data?.status === 'cancelled';

  return (
    <main className="rastrear-page">
      <section className="page-hero page-hero-form" style={{ '--hero-image': "url('/images/warehouse.jpg')" } as React.CSSProperties}>
        <div className="container">
          <h1>Rastrear mi paquete</h1>
          <p>Escribe tu código y mira en qué punto del camino va tu envío.</p>

          <search>
            <form onSubmit={handleSearch} className="rastrear-form" method="get">
              <label htmlFor="tracking-code" className="rastrear-label">Código de rastreo</label>
              <div className="rastrear-row">
                <input
                  id="tracking-code"
                  name="code"
                  type="text"
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  enterKeyHint="search"
                  placeholder="ZE-20260203-001"
                  aria-describedby="tracking-code-hint"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setCodeInvalid(false);
                  }}
                  aria-invalid={codeInvalid || undefined}
                  className={`rastrear-input ${codeInvalid ? 'api-invalid' : ''}`}
                />
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Buscando…' : 'Consultar'}
                </button>
              </div>
              <p id="tracking-code-hint" className="rastrear-hint">Por ejemplo: ZE-20260203-001</p>
            </form>
          </search>
        </div>
      </section>

      <div className="container rastrear-body">
        <p className="rastrear-error" role="alert">{error}</p>
        <p className="visually-hidden" role="status">
          {data ? `Envío ${data.tracking_code}: ${STATUS_LABELS[data.status] ?? data.status}` : ''}
        </p>

        {loading && (
          <div className="card" aria-hidden="true">
            <div className="skeleton" style={{ height: 28, width: '45%', marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 14, marginBottom: 24 }} />
            <div className="skeleton" style={{ height: 70 }} />
          </div>
        )}

        {data && (
          <section className="card rastrear-result" aria-labelledby="rastrear-result-title">
            <div className="rastrear-header">
              <div>
                <h2 id="rastrear-result-title" className="rastrear-code">{data.tracking_code}</h2>
                <p className="rastrear-route">{data.origin} <span aria-hidden="true">→</span><span className="visually-hidden">a</span> {data.destination}</p>
              </div>
              <div className="rastrear-header-side">
                <StatusBadge value={data.status} />
                <CopyButton
                  text={shareUrl}
                  label="Copiar enlace de seguimiento"
                  successMessage="Enlace copiado"
                  className="rastrear-share"
                />
              </div>
            </div>

            {!cancelled && (
              <ol className="progress" aria-label="Progreso del envío">
                {STATUS_FLOW.map((s, i) => (
                  <li
                    key={s}
                    className={`progress-step ${i < stepIndex ? 'is-done' : ''} ${i === stepIndex ? 'is-current' : ''}`}
                    aria-current={i === stepIndex ? 'step' : undefined}
                  >
                    <span className="progress-dot" aria-hidden="true">{i < stepIndex ? '✓' : i + 1}</span>
                    <span className="progress-label">{STATUS_LABELS[s]}</span>
                  </li>
                ))}
              </ol>
            )}

            <dl className="rastrear-facts">
              <div>
                <dt>Destinatario</dt>
                <dd>{data.recipient_name}</dd>
              </div>
              {data.current_location && (
                <div className="rastrear-location">
                  <dt>Ubicación actual</dt>
                  <dd>{data.current_location}</dd>
                </div>
              )}
              {data.eta_date && (
                <div className="rastrear-eta">
                  <dt>Llegada estimada</dt>
                  <dd><time dateTime={data.eta_date}>{dateFormat.format(new Date(data.eta_date))}</time></dd>
                </div>
              )}
            </dl>

            <h3 className="rastrear-subtitle">Historial del envío</h3>
            <ol className="rastrear-timeline">
              {[...data.timeline].reverse().map((item, i) => (
                <li key={`${item.timestamp}-${i}`} className={`timeline-item ${i === 0 ? 'is-latest' : ''}`}>
                  <span className="timeline-dot" aria-hidden="true" />
                  <span className="timeline-status">{STATUS_LABELS[item.status] ?? item.status}</span>
                  <time className="timeline-date" dateTime={item.timestamp}>
                    {dateTimeFormat.format(new Date(item.timestamp))}
                  </time>
                  {item.location && <span className="timeline-location">{item.location}</span>}
                  {item.notes && <span className="timeline-notes">{item.notes}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </main>
  );
}
