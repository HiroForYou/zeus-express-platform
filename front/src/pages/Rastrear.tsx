import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError, TrackResponse } from '../api/client';
import './Rastrear.css';

const STATUS_LABELS: Record<string, string> = {
  registered: 'Registrado',
  in_transit: 'En camino',
  arrived: 'En destino',
  delivered: 'Entregado',
};

export default function Rastrear() {
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') ?? '';
  const [code, setCode] = useState(codeParam);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackResponse['data'] | null>(null);

  useEffect(() => {
    if (codeParam && !data && !loading) {
      setCode(codeParam);
    }
  }, [codeParam]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setError(null);
    setData(null);
    setLoading(true);
    try {
      const res = await api<TrackResponse>(`/api/shipments/track/${encodeURIComponent(trimmed)}`);
      setData(res.data);
    } catch (err) {
      if (err instanceof ApiError && err.body && typeof err.body === 'object' && 'error' in err.body) {
        const e = (err.body as { error: { message?: string } }).error;
        setError(e.message ?? 'Código no encontrado.');
      } else {
        setError('Código no encontrado o error de conexión.');
      }
    } finally {
      setLoading(false);
    }
  };

  const shareLink = () => {
    if (!data) return;
    const url = `${window.location.origin}${window.location.pathname}?code=${data.tracking_code}`;
    navigator.clipboard.writeText(url);
    alert('Enlace copiado al portapapeles.');
  };

  return (
    <div className="rastrear-page">
      <h1>Rastrear mi paquete</h1>
      <p className="rastrear-hint">Ingresa tu código de rastreo (ej. ZE-20260203-001)</p>
      <form onSubmit={handleSearch} className="rastrear-form">
        <input
          type="text"
          placeholder="ZE-YYYYMMDD-XXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="rastrear-input"
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Buscando…' : 'Consultar'}
        </button>
      </form>
      {error && <p className="rastrear-error">{error}</p>}
      {data && (
        <div className="rastrear-result">
          <div className="rastrear-header">
            <span className="rastrear-code">{data.tracking_code}</span>
            <button type="button" onClick={shareLink} className="rastrear-share">
              Compartir enlace
            </button>
          </div>
          <p className="rastrear-status">Estado: {STATUS_LABELS[data.status] ?? data.status}</p>
          {data.current_location && (
            <p className="rastrear-location">Ubicación: {data.current_location}</p>
          )}
          {data.eta_date && (
            <p className="rastrear-eta">Llegada estimada: {data.eta_date}</p>
          )}
          <div className="rastrear-timeline">
            {data.timeline.map((item, i) => (
              <div key={i} className="timeline-item">
                <span className="timeline-dot" />
                <span className="timeline-status">{STATUS_LABELS[item.status] ?? item.status}</span>
                <span className="timeline-date">
                  {new Date(item.timestamp).toLocaleString('es-PE')}
                </span>
                {item.location && <span className="timeline-location">{item.location}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
