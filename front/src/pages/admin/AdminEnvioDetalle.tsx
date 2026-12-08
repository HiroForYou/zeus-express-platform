import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi, errorMessage, ApiError, ShipmentDetail } from '../../api/client';
import CopyButton from '../../components/CopyButton';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { NEXT_PAYMENT, NEXT_STATUSES, PAYMENT_LABELS, STATUS_LABELS } from '../../lib/status';
import './AdminEnvioDetalle.css';

type Dialog = 'status' | 'payment' | 'cancel' | 'note' | null;

// API validation details ("location must be shorter than…") -> dialog field id and plain Spanish help.
const API_FIELD_ERRORS: Array<{ match: RegExp; dialog: Dialog; field: string; message: string }> = [
  { match: /^status\b/, dialog: 'status', field: 'm-status', message: 'Elige un estado válido.' },
  { match: /^location\b/, dialog: 'status', field: 'm-loc', message: 'La ubicación puede tener hasta 255 caracteres.' },
  { match: /^eta_date\b/, dialog: 'status', field: 'm-eta', message: 'Elige una fecha válida.' },
  { match: /^notes\b/, dialog: 'status', field: 'm-notes', message: 'La nota puede tener hasta 500 caracteres.' },
  { match: /^payment_status\b/, dialog: 'payment', field: 'm-pay', message: 'Elige un estado de pago válido.' },
  { match: /^notes\b/, dialog: 'payment', field: 'm-pnotes', message: 'Revisa la nota (máximo 300 caracteres).' },
  { match: /^reason\b/, dialog: 'cancel', field: 'm-reason', message: 'Escribe el motivo (al menos 5 caracteres).' },
  { match: /^note\b/, dialog: 'note', field: 'm-note', message: 'La nota debe tener entre 3 y 500 caracteres.' },
];

/** Field id -> help text for the open dialog. Empty when the error is not a mapped 400. */
function describeApiError(err: unknown, dialog: Dialog): Record<string, string> {
  if (!(err instanceof ApiError) || err.status !== 400) return {};
  const details = (err.body as { error?: { details?: unknown } } | undefined)?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(
    API_FIELD_ERRORS.filter(
      (f) => f.dialog === dialog && details.some((d) => typeof d === 'string' && f.match.test(d)),
    ).map((f) => [f.field, f.message]),
  );
}

const money = (n: number) => `S/ ${n.toFixed(2)}`;
const dateTime = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' });

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>{children || '—'}</dd>
    </div>
  );
}

export default function AdminEnvioDetalle() {
  const { id } = useParams();
  const { toast, show } = useToast();
  const [s, setS] = useState<ShipmentDetail | null>(null);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Fields the API rejected (id -> help text). Each one clears when edited.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const clearField = (id: string) =>
    setFieldErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  const apiInvalid = (id: string) => (fieldErrors[id] ? 'api-invalid' : undefined);
  const apiError = (id: string) =>
    fieldErrors[id] ? <p className="field-error field-error-server">{fieldErrors[id]}</p> : null;

  // Dialog fields. Each dialog renders only its own.
  const [status, setStatus] = useState('');
  const [location, setLocation] = useState('');
  const [eta, setEta] = useState('');
  const [text, setText] = useState('');
  const [payment, setPayment] = useState('');

  const load = useCallback(() => {
    setError(null);
    adminApi<{ data: ShipmentDetail }>(`/api/admin/shipments/${id}`)
      .then((r) => setS(r.data))
      .catch((e) =>
        setError({
          status: e instanceof ApiError ? e.status : undefined,
          message: errorMessage(e, 'No se pudo cargar el envío.'),
        }),
      );
  }, [id]);

  useEffect(load, [load]);

  const open = (d: Exclude<Dialog, null>) => {
    if (!s) return;
    setFormError(null);
    setFieldErrors({});
    setLocation('');
    setEta('');
    setText('');
    setStatus(NEXT_STATUSES[s.status]?.[0] ?? '');
    setPayment(NEXT_PAYMENT[s.payment_status]?.[0] ?? '');
    setDialog(d);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!s || !dialog) return;
    setBusy(true);
    setFormError(null);
    setFieldErrors({});
    const base = `/api/admin/shipments/${s.id}`;
    try {
      if (dialog === 'status') {
        await adminApi(`${base}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, location: location.trim() || undefined, eta_date: eta || undefined, notes: text.trim() || undefined }),
        });
        show(`Estado actualizado: ${STATUS_LABELS[status]}.`);
      } else if (dialog === 'payment') {
        await adminApi(`${base}/payment`, {
          method: 'PATCH',
          body: JSON.stringify({ payment_status: payment, notes: text.trim() || undefined }),
        });
        show(`Pago actualizado: ${PAYMENT_LABELS[payment]}.`);
      } else if (dialog === 'cancel') {
        await adminApi(`${base}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason: text.trim() }) });
        show('Envío cancelado.');
      } else {
        await adminApi(`${base}/notes`, { method: 'POST', body: JSON.stringify({ note: text.trim() }) });
        show('Nota agregada.');
      }
      setDialog(null);
      load();
    } catch (err) {
      const fields = describeApiError(err, dialog);
      const ids = Object.keys(fields);
      if (ids.length) {
        setFieldErrors(fields);
        setFormError(
          ids.length === 1
            ? 'Hay un dato inválido. Corrígelo en la casilla marcada en rojo.'
            : `Hay ${ids.length} datos inválidos. Corrígelos en las casillas marcadas en rojo.`,
        );
        window.setTimeout(() => document.getElementById(ids[0])?.focus(), 0);
      } else {
        setFormError(errorMessage(err, 'No se pudo guardar el cambio.'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="admin-error" role="alert">
        <p>{error.status === 404 || error.status === 400 ? 'No encontramos ese envío.' : error.message}</p>
        <div className="detail-actions">
          <Link to="/admin/envios" className="btn btn-outline">Volver a la lista</Link>
          {error.status !== 404 && error.status !== 400 && <button type="button" className="btn btn-outline" onClick={load}>Reintentar</button>}
        </div>
      </div>
    );
  }

  if (!s) {
    return (
      <div className="detail-skeleton" role="status" aria-label="Cargando envío">
        <div className="skeleton" style={{ height: 80 }} />
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    );
  }

  const nextStatuses = NEXT_STATUSES[s.status] ?? [];
  const nextPayments = s.status === 'cancelled' ? (s.payment_status === 'paid' ? ['refunded'] : []) : NEXT_PAYMENT[s.payment_status] ?? [];
  const trackUrl = `${window.location.origin}/rastrear?code=${encodeURIComponent(s.tracking_code)}`;
  const history = [...s.history].reverse();

  return (
    <>
      <nav aria-label="Ruta de navegación" className="crumbs">
        <Link to="/admin/envios">← Envíos</Link>
      </nav>

      <header className="detail-head card">
        <div>
          <h1 className="detail-code">{s.tracking_code}</h1>
          <p className="muted">Creado el {dateTime.format(new Date(s.created_at))}</p>
        </div>
        <div className="detail-badges">
          <StatusBadge value={s.status} />
          <StatusBadge value={s.payment_status} kind="payment" />
          <CopyButton text={trackUrl} label="Copiar enlace de rastreo" successMessage="Enlace copiado" className="detail-copy" />
        </div>
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card" aria-labelledby="d-actions">
            <h2 id="d-actions" className="card-title">Acciones</h2>
            <div className="detail-actions">
              {nextStatuses.length > 0 && (
                <button type="button" className="btn btn-primary" onClick={() => open('status')}>Cambiar estado</button>
              )}
              {nextPayments.length > 0 && (
                <button type="button" className="btn btn-outline" onClick={() => open('payment')}>
                  {nextPayments[0] === 'paid' ? 'Registrar cobro' : 'Reembolsar'}
                </button>
              )}
              <button type="button" className="btn btn-outline" onClick={() => open('note')}>Agregar nota interna</button>
              {s.status === 'registered' && (
                <button type="button" className="btn btn-outline btn-danger-outline" onClick={() => open('cancel')}>Cancelar envío</button>
              )}
            </div>
            {nextStatuses.length === 0 && nextPayments.length === 0 && (
              <p className="muted" style={{ marginTop: '0.75rem' }}>
                Este envío ya está cerrado. Solo puedes agregar notas.
              </p>
            )}
          </section>

          <section className="card" aria-labelledby="d-shipment">
            <h2 id="d-shipment" className="card-title">Envío</h2>
            <dl className="facts">
              <Fact label="Destino">{s.destination_city}</Fact>
              <Fact label="Ubicación actual">{s.current_location}</Fact>
              <Fact label="Llegada estimada">{s.eta_date ? dateOnly.format(new Date(s.eta_date)) : null}</Fact>
              <Fact label="Entregado">{s.delivered_at ? dateTime.format(new Date(s.delivered_at)) : null}</Fact>
              <Fact label="Tipo de envío">{s.shipment_kind === 'encomienda' ? 'Encomienda' : 'Paquete'}</Fact>
              <Fact label="Tamaño">{s.package_size === 'envelope' ? 'Sobre' : `Caja ${s.package_size}`}</Fact>
              <Fact label="Peso">{`${s.package_weight} kg${s.weight_limit ? ` (máx. ${s.weight_limit})` : ''}`}</Fact>
              <Fact label="Contenido">{s.package_description}</Fact>
              <Fact label="Precio">{money(s.price)}</Fact>
              <Fact label="Pago">{PAYMENT_LABELS[s.payment_status] ?? s.payment_status}</Fact>
              <Fact label="Fecha de cobro">{s.payment_date ? dateTime.format(new Date(s.payment_date)) : null}</Fact>
            </dl>
          </section>

          <section className="card" aria-labelledby="d-people">
            <h2 id="d-people" className="card-title">Personas</h2>
            <div className="people">
              <div>
                <h3>Remitente</h3>
                <dl className="facts facts-1">
                  <Fact label="Nombre">{s.sender_name}</Fact>
                  <Fact label="DNI">{s.sender_dni}</Fact>
                  <Fact label="Celular">{s.sender_phone && <a href={`tel:+51${s.sender_phone}`}>{s.sender_phone}</a>}</Fact>
                  <Fact label="Email">{s.sender_email && <a href={`mailto:${s.sender_email}`}>{s.sender_email}</a>}</Fact>
                  <Fact label="Dirección de origen">{s.origin_address}</Fact>
                </dl>
              </div>
              <div>
                <h3>Destinatario</h3>
                <dl className="facts facts-1">
                  <Fact label="Nombre">{s.recipient_name}</Fact>
                  <Fact label="Celular">{s.recipient_phone && <a href={`tel:+51${s.recipient_phone}`}>{s.recipient_phone}</a>}</Fact>
                  <Fact label="Dirección">{s.destination_address}</Fact>
                </dl>
              </div>
            </div>
          </section>
        </div>

        <section className="card detail-history" aria-labelledby="d-history">
          <h2 id="d-history" className="card-title">Historial</h2>
          <ol className="history">
            {history.map((h, i) => (
              <li key={`${h.created_at}-${i}`} className={`${h.internal ? 'is-internal' : ''} ${i === 0 ? 'is-latest' : ''}`}>
                <span className="history-dot" aria-hidden="true" />
                <div className="history-line">
                  <strong>{STATUS_LABELS[h.status] ?? h.status}</strong>
                  {h.internal && <span className="internal-tag">Interna</span>}
                </div>
                <time dateTime={h.created_at} className="muted">{dateTime.format(new Date(h.created_at))}</time>
                {h.location && <span className="history-text">{h.location}</span>}
                {h.notes && <span className="history-text">{h.notes}</span>}
                {h.actor && <span className="history-actor">por {h.actor}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Modal
        open={dialog !== null}
        title={
          dialog === 'status' ? `Cambiar estado de ${s.tracking_code}`
          : dialog === 'payment' ? 'Actualizar pago'
          : dialog === 'cancel' ? 'Cancelar envío'
          : 'Nota interna'
        }
        onClose={() => setDialog(null)}
      >
        <form onSubmit={submit}>
          {dialog === 'status' && (
            <>
              <label htmlFor="m-status">Nuevo estado</label>
              <select id="m-status" autoFocus className={apiInvalid('m-status')} value={status} onChange={(e) => { setStatus(e.target.value); clearField('m-status'); }}>
                {nextStatuses.map((v) => <option key={v} value={v}>{STATUS_LABELS[v]}</option>)}
              </select>
              {apiError('m-status')}
              <label htmlFor="m-loc">Ubicación (opcional)</label>
              <input id="m-loc" autoComplete="off" className={apiInvalid('m-loc')} value={location} onChange={(e) => { setLocation(e.target.value); clearField('m-loc'); }} />
              {apiError('m-loc')}
              <p className="field-hint">Por ejemplo: Km 450 Carretera Central</p>
              <label htmlFor="m-eta">Fecha estimada de llegada (opcional)</label>
              <input id="m-eta" type="date" className={apiInvalid('m-eta')} value={eta} onChange={(e) => { setEta(e.target.value); clearField('m-eta'); }} />
              {apiError('m-eta')}
              <label htmlFor="m-notes">Nota visible para el cliente (opcional)</label>
              <textarea id="m-notes" rows={2} maxLength={500} className={apiInvalid('m-notes')} value={text} onChange={(e) => { setText(e.target.value); clearField('m-notes'); }} />
              {apiError('m-notes')}
            </>
          )}
          {dialog === 'payment' && (
            <>
              <label htmlFor="m-pay">Nuevo estado de pago</label>
              <select id="m-pay" autoFocus className={apiInvalid('m-pay')} value={payment} onChange={(e) => { setPayment(e.target.value); clearField('m-pay'); }}>
                {nextPayments.map((v) => <option key={v} value={v}>{PAYMENT_LABELS[v]}</option>)}
              </select>
              {apiError('m-pay')}
              <label htmlFor="m-pnotes">Nota (opcional)</label>
              <textarea id="m-pnotes" rows={2} maxLength={300} className={apiInvalid('m-pnotes')} value={text} onChange={(e) => { setText(e.target.value); clearField('m-pnotes'); }} />
              {apiError('m-pnotes')}
              <p className="field-hint">Queda en el historial como nota interna.</p>
            </>
          )}
          {dialog === 'cancel' && (
            <>
              <p className="modal-lead">Solo se cancelan envíos que aún no salieron. Esta acción no se puede deshacer.</p>
              <label htmlFor="m-reason">Motivo</label>
              <textarea id="m-reason" autoFocus rows={3} required minLength={5} maxLength={300} className={apiInvalid('m-reason')} value={text} onChange={(e) => { setText(e.target.value); clearField('m-reason'); }} />
              {apiError('m-reason')}
            </>
          )}
          {dialog === 'note' && (
            <>
              <label htmlFor="m-note">Nota (solo la ve el equipo)</label>
              <textarea id="m-note" autoFocus rows={3} required minLength={3} maxLength={500} className={apiInvalid('m-note')} value={text} onChange={(e) => { setText(e.target.value); clearField('m-note'); }} />
              {apiError('m-note')}
            </>
          )}
          <p className="modal-error" role="alert">{formError}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={() => setDialog(null)}>Volver</button>
            <button type="submit" className={`btn ${dialog === 'cancel' ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>
              {busy ? 'Guardando…' : dialog === 'cancel' ? 'Cancelar envío' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>

      {toast}
    </>
  );
}
