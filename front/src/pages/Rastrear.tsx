import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError, TrackResponse } from '../api/client';
import CopyButton from '../components/CopyButton';
import './Rastrear.css';

const STATUS_LABELS: Record<string, string> = {
  registered: 'Registrado',
  in_transit: 'En camino',
  arrived: 'En destino',
  delivered: 'Entregado',
};

const dateTimeFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
// eta_date is a calendar date (YYYY-MM-DD); format it in UTC so it does not shift a day.
const dateFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' });

export default function Rastrear() {
  const [searchParams, setSearchParams] = useSearchParams();
  const codeParam = searchParams.get('code') ?? '';
  const [code, setCode] = useState(codeParam);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackResponse['data'] | null>(null);

  const track = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed) return;
    setError(null);
    setData(null);
    setLoading(true);
    try {
      const res = await api<TrackResponse>(`/api/shipments/track/${encodeURIComponent(trimmed)}`);
      setData(res.data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError(`No encontramos un envío con el código ${trimmed}. Revisa que esté completo, por ejemplo ZE-20260203-001.`);
      } else if (err instanceof ApiError && err.body && typeof err.body === 'object' && 'error' in err.body) {
        const apiError = (err.body as { error: { message?: string } }).error;
        setError(apiError.message ?? 'No se pudo consultar el envío. Inténtalo de nuevo.');
      } else {
        setError('No se pudo conectar con el servidor. Inténtalo de nuevo en unos minutos.');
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

  return (
    <main className="rastrear-page">
      <h1>Rastrear mi paquete</h1>
      <search>
        <form onSubmit={handleSearch} className="rastrear-form" method="get">
          <label htmlFor="tracking-code" className="rastrear-label">Código de rastreo</label>
          <p id="tracking-code-hint" className="rastrear-hint">Por ejemplo: ZE-20260203-001</p>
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
              aria-describedby="tracking-code-hint"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rastrear-input"
            />
            <button type="submit" disabled={loading}>
              {loading ? 'Buscando…' : 'Consultar'}
            </button>
          </div>
        </form>
      </search>

      <p className="rastrear-error" role="alert">{error}</p>
      <p className="visually-hidden" role="status">
        {data ? `Envío ${data.tracking_code}: ${STATUS_LABELS[data.status] ?? data.status}` : ''}
      </p>

      {data && (
        <section className="rastrear-result" aria-labelledby="rastrear-result-title">
          <div className="rastrear-header">
            <h2 id="rastrear-result-title" className="rastrear-code">{data.tracking_code}</h2>
            <CopyButton
              text={shareUrl}
              label="Copiar enlace de seguimiento"
              successMessage="Enlace copiado"
              className="rastrear-share"
            />
          </div>
          <p className="rastrear-status">Estado: {STATUS_LABELS[data.status] ?? data.status}</p>
          {data.current_location && (
            <p className="rastrear-location">Ubicación: {data.current_location}</p>
          )}
          {data.eta_date && (
            <p className="rastrear-eta">
              Llegada estimada: <time dateTime={data.eta_date}>{dateFormat.format(new Date(data.eta_date))}</time>
            </p>
          )}
          <h3 className="visually-hidden">Historial del envío</h3>
          <ol className="rastrear-timeline">
            {data.timeline.map((item, i) => (
              <li key={`${item.timestamp}-${i}`} className="timeline-item">
                <span className="timeline-dot" aria-hidden="true" />
                <span className="timeline-status">{STATUS_LABELS[item.status] ?? item.status}</span>
                <time className="timeline-date" dateTime={item.timestamp}>
                  {dateTimeFormat.format(new Date(item.timestamp))}
                </time>
                {item.location && <span className="timeline-location">{item.location}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
