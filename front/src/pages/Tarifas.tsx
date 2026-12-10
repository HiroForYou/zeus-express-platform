import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage, PricingResponse } from '../api/client';
import { SIZE_OPTIONS } from '../lib/status';
import './Tarifas.css';

type Destination = PricingResponse['data'][number];

/** Lower case without accents, so "tarapoto", "Tarapoto" and "Hùánuco"-style typing all match. */
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const money = (n: number) => `S/ ${n.toFixed(2)}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Padre Abad" or "La Convención · Pichari": province and district, without repeating the destination or its department. */
function placeLine(d: Destination): string {
  const seen = new Set([normalize(d.destination), normalize(d.department ?? '')]);
  const parts: string[] = [];
  for (const part of [d.province, d.district]) {
    if (!part) continue;
    const key = normalize(part);
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(part);
  }
  return parts.join(' · ');
}

/** Destinations grouped by department, departments in alphabetical order. */
function groupByDepartment(list: Destination[]): Array<[string, Destination[]]> {
  const groups = new Map<string, Destination[]>();
  for (const d of list) {
    const key = d.department ?? 'Otros destinos';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
}

const sendTo = (d: Destination) => `/registrar?destino=${encodeURIComponent(d.destination)}`;

export default function Tarifas() {
  const [data, setData] = useState<PricingResponse['data'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');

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

  // The API returns rates in arbitrary order: use the order of SIZE_OPTIONS (smallest to largest), with its weight hint.
  const sizes = useMemo(
    () => SIZE_OPTIONS.filter((s) => data?.some((d) => d.rates.some((r) => r.size === s.id))),
    [data],
  );

  // Search by destination, department, province or district; accents and case do not matter.
  const visible = useMemo(() => {
    if (!data) return [];
    const q = normalize(query);
    if (!q) return data;
    return data.filter((d) => normalize([d.destination, d.department, d.province, d.district].filter(Boolean).join(' ')).includes(q));
  }, [data, query]);
  const groups = useMemo(() => groupByDepartment(visible), [visible]);
  const allGroups = useMemo(() => (data ? groupByDepartment(data).length : 0), [data]);

  const priceOf = (d: Destination, size: string) => d.rates.find((r) => r.size === size)?.price;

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
          <div className="tarifas-board" role="status" aria-label="Cargando tarifas">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton" style={{ height: 52, margin: 12 }} />
            ))}
          </div>
        )}

        {data && data.length === 0 && <p className="tarifas-empty">No hay tarifas disponibles por ahora.</p>}

        {data && data.length > 0 && (
          <>
            <div className="tarifas-search">
              <label htmlFor="tarifas-q">Buscar destino</label>
              <input
                id="tarifas-q"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ej. Pucallpa, Huanta o Ayacucho"
                autoComplete="off"
                spellCheck={false}
              />
              <p className="tarifas-count" role="status">
                {query.trim()
                  ? visible.length === 0
                    ? 'No encontramos ese destino. Prueba con otro nombre o con el departamento.'
                    : `${visible.length} de ${data.length} destinos`
                  : `${plural(data.length, 'destino', 'destinos')} en ${plural(allGroups, 'departamento', 'departamentos')}`}
              </p>
            </div>

            <div className="tarifas-board" hidden={visible.length === 0}>
              {/* Wide screens: one table. It is not a scroll container, so its header can stay fixed while scrolling. */}
              <table className="tarifas-table">
                <caption className="visually-hidden">Precio por destino y tamaño de paquete, en soles, agrupado por departamento</caption>
                <thead>
                  <tr>
                    <th scope="col">Destino</th>
                    {sizes.map((s) => (
                      <th key={s.id} scope="col">
                        <span className="size-name">{s.label}</span>
                        <span className="size-hint">{s.hint}</span>
                      </th>
                    ))}
                    <th scope="col"><span className="visually-hidden">Acción</span></th>
                  </tr>
                </thead>
                {groups.map(([department, items]) => (
                  <tbody key={department}>
                    <tr className="tarifas-group">
                      <th scope="colgroup" colSpan={sizes.length + 2}>
                        {department}{' '}
                        <span>{plural(items.length, 'destino', 'destinos')}</span>
                      </th>
                    </tr>
                    {items.map((dest) => (
                      <tr key={dest.destination}>
                        <th scope="row">
                          {dest.destination}
                          {placeLine(dest) && <span className="tarifas-place">{placeLine(dest)}</span>}
                        </th>
                        {sizes.map((s) => {
                          const price = priceOf(dest, s.id);
                          return <td key={s.id}>{price != null ? money(price) : '—'}</td>;
                        })}
                        <td>
                          <Link to={sendTo(dest)} className="tarifas-link" aria-label={`Enviar a ${dest.destination}`}>
                            Enviar
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>

              {/* Phones and tablets: one card per destination instead of a table that scrolls sideways. */}
              <div className="tarifas-cards">
                {groups.map(([department, items], i) => (
                  <section key={department} aria-labelledby={`tarifas-dep-${i}`}>
                    <h2 id={`tarifas-dep-${i}`}>
                      {department}{' '}
                      <span>{plural(items.length, 'destino', 'destinos')}</span>
                    </h2>
                    <ul>
                      {items.map((dest) => (
                        <li key={dest.destination} className="tarifas-item">
                          <div className="tarifas-item-head">
                            <div>
                              <strong className="tarifas-item-name">{dest.destination}</strong>
                              {placeLine(dest) && <span className="tarifas-place">{placeLine(dest)}</span>}
                            </div>
                            <Link to={sendTo(dest)} className="tarifas-link" aria-label={`Enviar a ${dest.destination}`}>
                              Enviar
                            </Link>
                          </div>
                          <dl className="tarifas-prices">
                            {sizes.map((s) => {
                              const price = priceOf(dest, s.id);
                              return (
                                <div key={s.id}>
                                  <dt>
                                    {s.label}
                                    <small>{s.hint}</small>
                                  </dt>
                                  <dd>{price != null ? money(price) : '—'}</dd>
                                </div>
                              );
                            })}
                          </dl>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </div>

            <ul className="tarifas-notes">
              <li>Pago contra entrega en destino. Precios en soles (S/).</li>
              <li>Elige el tamaño según el peso del paquete. Los sobres, para documentos, no tienen límite de peso.</li>
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
