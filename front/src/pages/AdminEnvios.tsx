import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  adminApi,
  adminDownload,
  api,
  errorMessage,
  AdminShipmentsResponse,
  BulkResult,
  ShipmentListItem,
} from '../api/client';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { STATUS_LABELS, PAYMENT_LABELS } from '../lib/status';
import './AdminEnvios.css';

const PAGE_SIZE = 15;
const BULK_STATUSES = ['in_transit', 'arrived', 'delivered'];
const dateFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' });
const money = (n: number) => `S/ ${n.toFixed(2)}`;

const COLUMNS: Array<{ key: string; label: string; sortable?: string }> = [
  { key: 'tracking', label: 'Código', sortable: 'tracking_code' },
  { key: 'date', label: 'Fecha', sortable: 'created_at' },
  { key: 'people', label: 'Remitente → Destinatario' },
  { key: 'dest', label: 'Destino', sortable: 'destination' },
  { key: 'pkg', label: 'Paquete' },
  { key: 'price', label: 'Precio', sortable: 'price' },
  { key: 'status', label: 'Estado', sortable: 'status' },
  { key: 'pay', label: 'Pago' },
];

export default function AdminEnvios() {
  const [params, setParams] = useSearchParams();
  const { toast, show } = useToast();

  // Filters live in the URL: shareable, and they survive going to a detail and back.
  const q = params.get('q') ?? '';
  const status = params.get('estado') ?? '';
  const pay = params.get('pago') ?? '';
  const dest = params.get('destino') ?? '';
  const from = params.get('desde') ?? '';
  const to = params.get('hasta') ?? '';
  const sort = params.get('orden') ?? 'created_at';
  const dir = params.get('dir') === 'ASC' ? 'ASC' : 'DESC';
  const page = Math.max(1, parseInt(params.get('p') ?? '1', 10) || 1);

  const setParam = useCallback(
    (patch: Record<string, string>, keepPage = false) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          if (!keepPage) next.delete('p');
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => setParam({ q: search.trim() }), 350);
    return () => clearTimeout(t);
  }, [search, q, setParam]);

  const [list, setList] = useState<ShipmentListItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, total_pages: 1 });
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('in_transit');
  const [bulkLocation, setBulkLocation] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set('search', q);
    if (status) p.set('status', status);
    if (pay) p.set('payment_status', pay);
    if (dest) p.set('destination', dest);
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    p.set('sort', sort);
    p.set('order', dir);
    return p;
  }, [q, status, pay, dest, from, to, sort, dir]);

  const load = useCallback(() => {
    setError(null);
    const p = new URLSearchParams(query);
    p.set('page', String(page));
    p.set('limit', String(PAGE_SIZE));
    adminApi<AdminShipmentsResponse>(`/api/admin/shipments?${p}`)
      .then((res) => {
        setList(res.data);
        setMeta(res.meta);
        setSelected(new Set());
      })
      .catch((e) => setError(errorMessage(e, 'No se pudo cargar la lista de envíos.')))
      .finally(() => setLoading(false));
  }, [query, page]);

  useEffect(load, [load]);

  useEffect(() => {
    api<{ data: string[] }>('/api/pricing/destinations')
      .then((r) => setCities(r.data))
      .catch(() => setCities([]));
  }, []);

  const toggleSort = (col: string) =>
    setParam({ orden: col, dir: sort === col && dir === 'DESC' ? 'ASC' : 'DESC' });

  const allSelected = list.length > 0 && list.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(list.map((r) => r.id)));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const hasFilters = !!(q || status || pay || dest || from || to);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await adminDownload(`/api/admin/shipments/export?${query}`, 'envios.csv');
      show('Exportación lista.');
    } catch (e) {
      show(errorMessage(e, 'No se pudo exportar.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const applyBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkBusy(true);
    setBulkError(null);
    try {
      const res = await adminApi<{ data: BulkResult }>('/api/admin/shipments/bulk-status', {
        method: 'PATCH',
        body: JSON.stringify({
          ids: [...selected],
          status: bulkStatus,
          location: bulkLocation.trim() || undefined,
        }),
      });
      const { updated, failed } = res.data;
      setBulkOpen(false);
      setBulkLocation('');
      show(
        failed.length
          ? `${updated.length} actualizados, ${failed.length} rechazados (${failed[0].reason})`
          : `${updated.length} envíos actualizados a "${STATUS_LABELS[bulkStatus]}".`,
        failed.length ? 'error' : 'ok',
      );
      load();
    } catch (err) {
      setBulkError(errorMessage(err, 'No se pudo aplicar el cambio.'));
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Envíos</h1>
          <p>{loading ? 'Cargando…' : `${meta.total} ${meta.total === 1 ? 'resultado' : 'resultados'}`}</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={exportCsv} disabled={exporting || meta.total === 0}>
          {exporting ? 'Exportando…' : 'Exportar CSV'}
        </button>
      </div>

      <form className="filters card" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field filters-search">
          <label htmlFor="f-q">Buscar</label>
          <input
            id="f-q"
            type="search"
            placeholder="Código, nombre, DNI o celular"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="f-status">Estado</label>
          <select id="f-status" value={status} onChange={(e) => setParam({ estado: e.target.value })}>
            <option value="">Todos</option>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-pay">Pago</label>
          <select id="f-pay" value={pay} onChange={(e) => setParam({ pago: e.target.value })}>
            <option value="">Todos</option>
            {Object.entries(PAYMENT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-dest">Destino</label>
          <select id="f-dest" value={dest} onChange={(e) => setParam({ destino: e.target.value })}>
            <option value="">Todos</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-from">Desde</label>
          <input id="f-from" type="date" value={from} max={to || undefined} onChange={(e) => setParam({ desde: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="f-to">Hasta</label>
          <input id="f-to" type="date" value={to} min={from || undefined} onChange={(e) => setParam({ hasta: e.target.value })} />
        </div>
        {hasFilters && (
          <button type="button" className="btn btn-outline filters-clear" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>
            Limpiar filtros
          </button>
        )}
      </form>

      {selected.size > 0 && (
        <div className="bulk-bar" role="region" aria-label="Acciones sobre la selección">
          <strong>{selected.size} seleccionados</strong>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => { setBulkError(null); setBulkOpen(true); }}>
              Cambiar estado
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setSelected(new Set())}>Quitar selección</button>
          </div>
        </div>
      )}

      {error && (
        <div className="admin-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline" onClick={load}>Reintentar</button>
        </div>
      )}

      {loading ? (
        <div className="card" role="status" aria-label="Cargando envíos">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ height: 42, marginBottom: 8 }} />)}
        </div>
      ) : list.length === 0 && !error ? (
        <div className="card admin-empty">
          <p>{hasFilters ? 'Ningún envío coincide con los filtros.' : 'Todavía no hay envíos registrados.'}</p>
        </div>
      ) : (
        <div className="card admin-card">
          <div className="admin-envios-table-wrap" tabIndex={0} role="region" aria-labelledby="admin-envios-caption">
            <table className="admin-envios-table">
              <caption id="admin-envios-caption" className="visually-hidden">Lista de envíos</caption>
              <thead>
                <tr>
                  <th scope="col" className="col-check">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Seleccionar todos los de esta página" />
                  </th>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={c.sortable && sort === c.sortable ? (dir === 'ASC' ? 'ascending' : 'descending') : undefined}
                    >
                      {c.sortable ? (
                        <button type="button" className="sort-btn" onClick={() => toggleSort(c.sortable!)}>
                          {c.label}
                          <span aria-hidden="true">{sort === c.sortable ? (dir === 'ASC' ? ' ▲' : ' ▼') : ''}</span>
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((row) => (
                  <tr key={row.id} className={selected.has(row.id) ? 'is-selected' : ''}>
                    <td className="col-check">
                      <input
                        type="checkbox"
                        checked={selected.has(row.id)}
                        onChange={() => toggleOne(row.id)}
                        aria-label={`Seleccionar ${row.tracking_code}`}
                      />
                    </td>
                    <th scope="row">
                      <Link to={`/admin/envios/${row.id}`} className="code-link">{row.tracking_code}</Link>
                    </th>
                    <td>{dateFmt.format(new Date(row.created_at))}</td>
                    <td className="cell-people">
                      <span>{row.sender_name}</span>
                      <span className="muted">→ {row.recipient_name}</span>
                    </td>
                    <td>{row.destination_city}</td>
                    <td>{row.package_size === 'envelope' ? 'Sobre' : row.package_size} · {row.package_weight} kg</td>
                    <td>{money(row.price)}</td>
                    <td><StatusBadge value={row.status} /></td>
                    <td><StatusBadge value={row.payment_status} kind="payment" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <nav className="pager" aria-label="Paginación">
            <span>Página {meta.page} de {meta.total_pages}</span>
            <div>
              <button type="button" className="btn btn-outline" disabled={page <= 1} onClick={() => setParam({ p: String(page - 1) }, true)}>
                Anterior
              </button>
              <button type="button" className="btn btn-outline" disabled={page >= meta.total_pages} onClick={() => setParam({ p: String(page + 1) }, true)}>
                Siguiente
              </button>
            </div>
          </nav>
        </div>
      )}

      <Modal open={bulkOpen} title={`Cambiar estado de ${selected.size} envíos`} onClose={() => setBulkOpen(false)}>
        <form onSubmit={applyBulk}>
          <label htmlFor="bulk-status">Nuevo estado</label>
          <select id="bulk-status" value={bulkStatus} autoFocus onChange={(e) => setBulkStatus(e.target.value)}>
            {BULK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <label htmlFor="bulk-location">Ubicación (opcional)</label>
          <input id="bulk-location" autoComplete="off" value={bulkLocation} onChange={(e) => setBulkLocation(e.target.value)} />
          <p className="field-hint">
            Cada envío se valida por separado: los que no puedan pasar a ese estado se omiten y se te avisa.
          </p>
          <p className="modal-error" role="alert">{bulkError}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={() => setBulkOpen(false)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={bulkBusy}>
              {bulkBusy ? 'Aplicando…' : 'Aplicar'}
            </button>
          </div>
        </form>
      </Modal>

      {toast}
    </>
  );
}
