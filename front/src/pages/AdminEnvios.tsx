import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  api,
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

export default function AdminEnvios() {
  const navigate = useNavigate();
  const [list, setList] = useState<ShipmentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ShipmentListItem | null>(null);
  const [statusForm, setStatusForm] = useState<UpdateStatusBody>({
    status: 'in_transit',
    location: '',
    eta_date: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchList = () => {
    api<AdminShipmentsResponse>('/api/admin/shipments', {
      headers: getAuthHeaders(),
    })
      .then((res) => setList(res.data))
      .catch(() => navigate('/admin', { replace: true }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!localStorage.getItem('zeus_admin_token')) {
      navigate('/admin', { replace: true });
      return;
    }
    fetchList();
  }, [navigate]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    if (!modal) return;
    e.preventDefault();
    setSaving(true);
    try {
      await api(`/api/admin/shipments/${modal.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status: statusForm.status,
          location: statusForm.location || undefined,
          eta_date: statusForm.eta_date || undefined,
          notes: statusForm.notes || undefined,
        }),
      });
      setModal(null);
      setStatusForm({ status: 'in_transit', location: '', eta_date: '', notes: '' });
      fetchList();
    } finally {
      setSaving(false);
    }
  };

  const openModal = (item: ShipmentListItem) => {
    setModal(item);
    setStatusForm({
      status: item.status === 'registered' ? 'in_transit' : item.status,
      location: '',
      eta_date: '',
      notes: '',
    });
  };

  const logout = () => {
    localStorage.removeItem('zeus_admin_token');
    navigate('/admin', { replace: true });
  };

  if (loading) return <div className="admin-envios"><p>Cargando…</p></div>;

  return (
    <div className="admin-envios">
      <div className="admin-envios-header">
        <h1>Envíos (Admin)</h1>
        <button type="button" onClick={logout} className="admin-logout">Cerrar sesión</button>
      </div>
      <div className="admin-envios-table-wrap">
        <table className="admin-envios-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Remitente</th>
              <th>Destino</th>
              <th>Peso</th>
              <th>Precio</th>
              <th>Estado</th>
              <th>Pago</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {list.map((row) => (
              <tr key={row.id}>
                <td>{row.tracking_code}</td>
                <td>{row.sender_name}</td>
                <td>{row.destination_city}</td>
                <td>{row.package_weight} kg</td>
                <td>S/ {row.price.toFixed(2)}</td>
                <td>{row.status}</td>
                <td>{row.payment_status}</td>
                <td>
                  <button type="button" onClick={() => openModal(row)}>
                    Cambiar estado
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length === 0 && <p>No hay envíos.</p>}

      {modal && (
        <div className="admin-modal-overlay" onClick={() => setModal(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Actualizar estado — {modal.tracking_code}</h3>
            <form onSubmit={handleUpdateStatus}>
              <label>Nuevo estado</label>
              <select
                value={statusForm.status}
                onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <label>Ubicación (opcional)</label>
              <input
                value={statusForm.location}
                onChange={(e) => setStatusForm({ ...statusForm, location: e.target.value })}
                placeholder="Ej. Km 450 Carretera Central"
              />
              <label>Fecha estimada llegada (opcional)</label>
              <input
                type="date"
                value={statusForm.eta_date}
                onChange={(e) => setStatusForm({ ...statusForm, eta_date: e.target.value })}
              />
              <label>Notas (opcional)</label>
              <input
                value={statusForm.notes}
                onChange={(e) => setStatusForm({ ...statusForm, notes: e.target.value })}
              />
              <div className="admin-modal-actions">
                <button type="button" onClick={() => setModal(null)}>Cancelar</button>
                <button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
