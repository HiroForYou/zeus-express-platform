import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  api,
  ApiError,
  getAuthHeaders,
  AdminShipmentsResponse,
  ShipmentListItem,
  UpdateStatusBody,
} from '../api/client';
import './AdminEnvios.css';

const STATUS_OPTIONS = [
  { value: 'in_transit', label: 'En tránsito' },
  { value: 'arrived', label: 'En destino' },
  { value: 'delivered', label: 'Entregado' },
];

const STATUS_LABELS: Record<string, string> = {
  registered: 'Registrado',
  in_transit: 'En tránsito',
  arrived: 'En destino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

const PAYMENT_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
  cod: 'Contra entrega',
  refunded: 'Reembolsado',
};

const EMPTY_STATUS_FORM: UpdateStatusBody = { status: 'in_transit', location: '', eta_date: '', notes: '' };

export default function AdminEnvios() {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<ShipmentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShipmentListItem | null>(null);
  const [statusForm, setStatusForm] = useState<UpdateStatusBody>(EMPTY_STATUS_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const goToLogin = useCallback(() => {
    localStorage.removeItem('zeus_admin_token');
    navigate('/admin', { replace: true });
  }, [navigate]);

  const fetchList = useCallback(() => {
    setLoadError(null);
    return api<AdminShipmentsResponse>('/api/admin/shipments', { headers: getAuthHeaders() })
      .then((res) => setList(res.data))
      .catch((err) => {
        // Only an expired or invalid session sends the user back to login.
        if (err instanceof ApiError && err.status === 401) goToLogin();
        else setLoadError('No se pudo cargar la lista de envíos. Recarga la página para intentarlo de nuevo.');
      })
      .finally(() => setLoading(false));
  }, [goToLogin]);

  useEffect(() => {
    if (!localStorage.getItem('zeus_admin_token')) {
      goToLogin();
      return;
    }
    fetchList();
  }, [fetchList, goToLogin]);

  // Light-dismiss fallback for browsers without <dialog closedby> (Safari).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => { pressedOutside = outside(e); };
    const onUp = (e: PointerEvent) => { if (pressedOutside && outside(e)) dialog.close(); };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const openDialog = (item: ShipmentListItem) => {
    setSelected(item);
    setSaveError(null);
    setStatusForm({
      ...EMPTY_STATUS_FORM,
      status: item.status === 'registered' ? 'in_transit' : item.status,
    });
    dialogRef.current?.showModal();
  };

  const closeDialog = () => dialogRef.current?.close();

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api(`/api/admin/shipments/${selected.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status: statusForm.status,
          location: statusForm.location || undefined,
          eta_date: statusForm.eta_date || undefined,
          notes: statusForm.notes || undefined,
        }),
      });
      closeDialog();
      fetchList();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        goToLogin();
        return;
      }
      const message =
        err instanceof ApiError && err.body && typeof err.body === 'object' && 'error' in err.body
          ? (err.body as { error: { message?: string } }).error.message
          : undefined;
      setSaveError(message ?? 'No se pudo guardar el estado. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="admin-envios">
        <p role="status">Cargando envíos…</p>
      </main>
    );
  }

  return (
    <main className="admin-envios">
      <div className="admin-envios-header">
        <h1>Envíos (Admin)</h1>
        <button type="button" onClick={goToLogin} className="admin-logout">Cerrar sesión</button>
      </div>

      {loadError && <p className="admin-envios-error" role="alert">{loadError}</p>}

      {list.length === 0 && !loadError ? (
        <p>Todavía no hay envíos registrados.</p>
      ) : (
        <div className="admin-envios-table-wrap" tabIndex={0} role="region" aria-labelledby="admin-envios-caption">
          <table className="admin-envios-table">
            <caption id="admin-envios-caption" className="visually-hidden">Lista de envíos</caption>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Remitente</th>
                <th scope="col">Destino</th>
                <th scope="col">Peso</th>
                <th scope="col">Precio</th>
                <th scope="col">Estado</th>
                <th scope="col">Pago</th>
                <th scope="col"><span className="visually-hidden">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.tracking_code}</th>
                  <td>{row.sender_name}</td>
                  <td>{row.destination_city}</td>
                  <td>{row.package_weight} kg</td>
                  <td>S/ {row.price.toFixed(2)}</td>
                  <td>{STATUS_LABELS[row.status] ?? row.status}</td>
                  <td>{PAYMENT_LABELS[row.payment_status] ?? row.payment_status}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => openDialog(row)}
                      aria-label={`Cambiar estado de ${row.tracking_code}`}
                    >
                      Cambiar estado
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Native modal: focus containment, Esc, inert page and focus return come from the browser. */}
      <dialog
        ref={dialogRef}
        className="admin-modal"
        aria-labelledby="status-dialog-title"
        closedby="any"
        onClose={() => setSelected(null)}
      >
        {selected && (
          <>
            <h1 id="status-dialog-title">Actualizar estado de {selected.tracking_code}</h1>
            <form onSubmit={handleUpdateStatus} method="post">
              <label htmlFor="status-select">Nuevo estado</label>
              <select
                id="status-select"
                name="status"
                autoFocus
                value={statusForm.status}
                onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <label htmlFor="status-location">Ubicación (opcional)</label>
              <input
                id="status-location"
                name="location"
                autoComplete="off"
                aria-describedby="status-location-hint"
                value={statusForm.location}
                onChange={(e) => setStatusForm({ ...statusForm, location: e.target.value })}
              />
              <p id="status-location-hint" className="field-hint">Por ejemplo: Km 450 Carretera Central</p>
              <label htmlFor="status-eta">Fecha estimada de llegada (opcional)</label>
              <input
                id="status-eta"
                name="eta_date"
                type="date"
                value={statusForm.eta_date}
                onChange={(e) => setStatusForm({ ...statusForm, eta_date: e.target.value })}
              />
              <label htmlFor="status-notes">Notas (opcional)</label>
              <textarea
                id="status-notes"
                name="notes"
                rows={3}
                value={statusForm.notes}
                onChange={(e) => setStatusForm({ ...statusForm, notes: e.target.value })}
              />
              <p className="admin-modal-error" role="alert">{saveError}</p>
              <div className="admin-modal-actions">
                <button type="button" onClick={closeDialog}>Cancelar</button>
                <button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar estado'}</button>
              </div>
            </form>
          </>
        )}
      </dialog>
    </main>
  );
}
