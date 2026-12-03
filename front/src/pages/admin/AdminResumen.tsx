import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, errorMessage, DashboardData, DashboardResponse } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import { STATUS_LABELS } from '../../lib/status';
import './AdminResumen.css';

const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const dayFmt = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const dateTimeFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short' });
const STATUS_ORDER = ['registered', 'in_transit', 'arrived', 'delivered', 'cancelled'];

function formatHours(h: number | null): string {
  if (h == null) return '—';
  return h >= 48 ? `${(h / 24).toFixed(1)} días` : `${Math.round(h)} h`;
}

function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  );
}

/** 14-day bar chart in plain SVG. A hidden table gives screen readers the same data. */
function DailyChart({ series }: { series: DashboardData['series'] }) {
  const W = 700;
  const H = 220;
  const pad = { l: 28, r: 8, t: 12, b: 28 };
  const max = Math.max(4, ...series.flatMap((d) => [d.created, d.delivered]));
  const niceMax = Math.ceil(max / 2) * 2;
  const band = (W - pad.l - pad.r) / series.length;
  const barW = Math.min(16, band / 2 - 2);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / niceMax);
  const ticks = [0, niceMax / 2, niceMax];

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Envíos creados y entregados por día, últimos 14 días">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="chart-tick">{t}</text>
          </g>
        ))}
        {series.map((d, i) => {
          const cx = pad.l + band * i + band / 2;
          return (
            <g key={d.date}>
              <rect x={cx - barW - 1} y={y(d.created)} width={barW} height={y(0) - y(d.created)} rx="3" className="bar-created">
                <title>{`${dayFmt.format(new Date(d.date))}: ${d.created} creados`}</title>
              </rect>
              <rect x={cx + 1} y={y(d.delivered)} width={barW} height={y(0) - y(d.delivered)} rx="3" className="bar-delivered">
                <title>{`${dayFmt.format(new Date(d.date))}: ${d.delivered} entregados`}</title>
              </rect>
              {(i % 2 === 0 || series.length < 8) && (
                <text x={cx} y={H - 8} textAnchor="middle" className="chart-tick">{dayFmt.format(new Date(d.date)).replace('.', '')}</text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="chart-legend">
        <span><i className="dot dot-created" /> Creados</span>
        <span><i className="dot dot-delivered" /> Entregados</span>
      </figcaption>
      <table className="visually-hidden">
        <caption>Envíos por día</caption>
        <thead><tr><th scope="col">Día</th><th scope="col">Creados</th><th scope="col">Entregados</th></tr></thead>
        <tbody>
          {series.map((d) => (
            <tr key={d.date}><th scope="row">{d.date}</th><td>{d.created}</td><td>{d.delivered}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export default function AdminResumen() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    adminApi<DashboardResponse>('/api/admin/dashboard')
      .then((r) => setData(r.data))
      .catch((e) => setError(errorMessage(e, 'No se pudo cargar el resumen.')));
  }, []);

  useEffect(load, [load]);

  if (error) {
    return (
      <div className="admin-error" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-outline" onClick={load}>Reintentar</button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="resumen-skeleton" role="status" aria-label="Cargando resumen">
        <div className="kpis">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton" style={{ height: 96 }} />)}</div>
        <div className="skeleton" style={{ height: 280 }} />
      </div>
    );
  }

  const totalForBars = Math.max(1, data.totals.shipments);
  const maxDest = Math.max(1, ...data.top_destinations.map((d) => d.shipments));

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Resumen</h1>
          <p>{data.totals.shipments} envíos en total · horario de Lima</p>
        </div>
        <Link to="/admin/envios" className="btn btn-primary">Ver todos los envíos</Link>
      </div>

      <section className="kpis" aria-label="Indicadores">
        <Kpi label="Registrados hoy" value={data.registered_today} />
        <Kpi label="En tránsito" value={data.in_transit} hint="ahora mismo" />
        <Kpi label="Entregados hoy" value={data.delivered_today} />
        <Kpi label="Entrega promedio" value={formatHours(data.avg_delivery_hours)} hint="últimos 90 días" />
      </section>

      <section className="kpis kpis-money" aria-label="Ingresos">
        <Kpi label="Cobrado" value={money.format(data.revenue.collected)} hint="pagos recibidos" />
        <Kpi label="Por cobrar" value={money.format(data.revenue.to_collect)} hint="contra entrega pendiente" />
      </section>

      <div className="resumen-grid">
        <section className="card" aria-labelledby="chart-title">
          <h2 id="chart-title" className="card-title">Últimos 14 días</h2>
          <DailyChart series={data.series} />
        </section>

        <section className="card" aria-labelledby="status-title">
          <h2 id="status-title" className="card-title">Envíos por estado</h2>
          <ul className="bars">
            {STATUS_ORDER.map((s) => {
              const n = data.totals.by_status[s] ?? 0;
              return (
                <li key={s}>
                  <span className="bars-label">{STATUS_LABELS[s]}</span>
                  <span className="bars-track" aria-hidden="true">
                    <span className={`bars-fill bars-${s}`} style={{ width: `${(n / totalForBars) * 100}%` }} />
                  </span>
                  <span className="bars-value">{n}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card" aria-labelledby="dest-title">
          <h2 id="dest-title" className="card-title">Destinos más usados</h2>
          {data.top_destinations.length === 0 ? (
            <p className="muted">Aún no hay envíos.</p>
          ) : (
            <ul className="bars">
              {data.top_destinations.map((d) => (
                <li key={d.destination}>
                  <span className="bars-label">{d.destination}</span>
                  <span className="bars-track" aria-hidden="true">
                    <span className="bars-fill bars-dest" style={{ width: `${(d.shipments / maxDest) * 100}%` }} />
                  </span>
                  <span className="bars-value">{d.shipments}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="late-title">
          <h2 id="late-title" className="card-title">
            Retrasados {data.late.length > 0 && <span className="count-pill">{data.late.length}</span>}
          </h2>
          {data.late.length === 0 ? (
            <p className="muted">Ningún envío pasó su fecha estimada.</p>
          ) : (
            <ul className="mini-list">
              {data.late.map((l) => (
                <li key={l.id}>
                  <Link to={`/admin/envios/${l.id}`}>{l.tracking_code}</Link>
                  <span>{l.destination_city}</span>
                  <span className="late-eta">ETA {l.eta_date}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card resumen-wide" aria-labelledby="recent-title">
          <h2 id="recent-title" className="card-title">Últimos envíos</h2>
          <ul className="mini-list">
            {data.recent.map((r) => (
              <li key={r.id}>
                <Link to={`/admin/envios/${r.id}`}>{r.tracking_code}</Link>
                <span>{r.destination_city}</span>
                <StatusBadge value={r.status} />
                <span className="muted">{dateTimeFmt.format(new Date(r.created_at))}</span>
                <span>{money.format(r.price)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
