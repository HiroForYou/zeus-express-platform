import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  api,
  ApiError,
  CreateShipmentBody,
  CreateShipmentResponse,
  PricingResponse,
} from '../api/client';
import './RegistrarEnvio.css';

const CITIES = ['Tarapoto', 'Pucallpa', 'Ayacucho', 'Pichari', 'San Francisco', 'Cajamarca'];
const SIZES = [
  { id: 'envelope', label: 'Sobre' },
  { id: 'XXS', label: 'Caja XXS' },
  { id: 'XS', label: 'Caja XS' },
  { id: 'S', label: 'Caja S' },
  { id: 'M', label: 'Caja M' },
  { id: 'L', label: 'Caja L' },
];

const WEIGHT_LIMITS: Record<string, number | null> = {
  envelope: 0,
  XXS: 0.25,
  XS: 0.5,
  S: 2,
  M: 5,
  L: 10,
};

export default function RegistrarEnvio() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateShipmentResponse['data'] | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [form, setForm] = useState<CreateShipmentBody>({
    sender: { name: '', dni: '', phone: '', email: '', address: '' },
    recipient: { name: '', phone: '', city: '' },
    package: { size: 'M', weight: 1, description: '' },
  });

  const fetchPrice = async (city: string, size: string) => {
    try {
      const res = await api<PricingResponse>('/api/pricing', { parse: 'json' });
      const dest = res.data.find((d) => d.destination === city);
      const rate = dest?.rates.find((r) => r.size === size);
      setPrice(rate ? rate.price : null);
    } catch {
      setPrice(null);
    }
  };

  const onCityOrSizeChange = (city: string, size: string) => {
    if (city && size) fetchPrice(city, size);
    else setPrice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const limit = WEIGHT_LIMITS[form.package.size];
    if (limit != null && form.package.weight > limit) {
      setError(`El peso máximo para ${form.package.size} es ${limit} kg.`);
      setLoading(false);
      return;
    }
    try {
      const res = await api<CreateShipmentResponse>('/api/shipments/create', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setResult(res.data);
    } catch (err) {
      if (err instanceof ApiError && err.body && typeof err.body === 'object' && 'error' in err.body) {
        const e = (err.body as { error: { message?: string } }).error;
        setError(e.message ?? 'Error al registrar el envío.');
      } else {
        setError('Error de conexión. Verifica que el backend esté en marcha.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div className="registrar-confirm">
        <h2>Envío registrado</h2>
        <p className="tracking-label">Tu código de rastreo</p>
        <p
          className="tracking-code"
          onClick={() => navigator.clipboard.writeText(result.tracking_code)}
          title="Copiar"
        >
          {result.tracking_code}
        </p>
        <p className="price">Precio: S/ {result.price.toFixed(2)}</p>
        <p className="cod-note">Pago contra entrega en destino.</p>
        <div className="registrar-actions">
          <button type="button" onClick={() => navigate('/rastrear')}>
            Rastrear envío
          </button>
          <button type="button" onClick={() => { setResult(null); setForm({ sender: { name: '', dni: '', phone: '', email: '', address: '' }, recipient: { name: '', phone: '', city: '' }, package: { size: 'M', weight: 1, description: '' } }); }}>
            Registrar otro
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="registrar-page">
      <h1>Registrar envío</h1>
      <form onSubmit={handleSubmit} className="registrar-form">
        <fieldset>
          <legend>Remitente</legend>
          <label>Nombre completo *</label>
          <input
            required
            value={form.sender.name}
            onChange={(e) => setForm({ ...form, sender: { ...form.sender, name: e.target.value } })}
          />
          <label>DNI (8 dígitos) *</label>
          <input
            required
            pattern="\d{8}"
            maxLength={8}
            value={form.sender.dni}
            onChange={(e) => setForm({ ...form, sender: { ...form.sender, dni: e.target.value } })}
          />
          <label>Celular (9 dígitos) *</label>
          <input
            required
            pattern="9\d{8}"
            maxLength={9}
            placeholder="9XXXXXXXX"
            value={form.sender.phone}
            onChange={(e) => setForm({ ...form, sender: { ...form.sender, phone: e.target.value } })}
          />
          <label>Email *</label>
          <input
            required
            type="email"
            value={form.sender.email}
            onChange={(e) => setForm({ ...form, sender: { ...form.sender, email: e.target.value } })}
          />
          <label>Dirección de origen *</label>
          <input
            required
            value={form.sender.address}
            onChange={(e) => setForm({ ...form, sender: { ...form.sender, address: e.target.value } })}
          />
        </fieldset>
        <fieldset>
          <legend>Destinatario</legend>
          <label>Nombre completo *</label>
          <input
            required
            value={form.recipient.name}
            onChange={(e) => setForm({ ...form, recipient: { ...form.recipient, name: e.target.value } })}
          />
          <label>Celular *</label>
          <input
            required
            pattern="9\d{8}"
            maxLength={9}
            value={form.recipient.phone}
            onChange={(e) => setForm({ ...form, recipient: { ...form.recipient, phone: e.target.value } })}
          />
          <label>Ciudad destino *</label>
          <select
            required
            value={form.recipient.city}
            onChange={(e) => {
              setForm({ ...form, recipient: { ...form.recipient, city: e.target.value } });
              onCityOrSizeChange(e.target.value, form.package.size);
            }}
          >
            <option value="">Selecciona</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </fieldset>
        <fieldset>
          <legend>Paquete</legend>
          <label>Tamaño *</label>
          <div className="size-options">
            {SIZES.map((s) => (
              <label key={s.id} className="size-option">
                <input
                  type="radio"
                  name="size"
                  value={s.id}
                  checked={form.package.size === s.id}
                  onChange={(e) => {
                    setForm({ ...form, package: { ...form.package, size: e.target.value } });
                    onCityOrSizeChange(form.recipient.city, e.target.value);
                  }}
                />
                {s.label}
              </label>
            ))}
          </div>
          <label>Peso (kg) *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            max={WEIGHT_LIMITS[form.package.size] ?? 10}
            required
            value={form.package.weight}
            onChange={(e) => setForm({ ...form, package: { ...form.package, weight: parseFloat(e.target.value) || 0 } })}
          />
          {form.recipient.city && form.package.size && price != null && (
            <p className="price-preview">Precio: S/ {price.toFixed(2)}</p>
          )}
          <label>Descripción (opcional)</label>
          <input
            value={form.package.description ?? ''}
            onChange={(e) => setForm({ ...form, package: { ...form.package, description: e.target.value } })}
          />
        </fieldset>
        {error && <p className="form-error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Registrando…' : 'Registrar envío'}
        </button>
      </form>
    </div>
  );
}
