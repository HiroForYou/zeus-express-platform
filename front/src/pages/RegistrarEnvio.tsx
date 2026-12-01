import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  api,
  ApiError,
  CreateShipmentBody,
  CreateShipmentResponse,
  PricingResponse,
} from '../api/client';
import CopyButton from '../components/CopyButton';
import { useUserInvalidAria } from '../hooks/useUserInvalidAria';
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

// Same limits as the backend (pricing.service.ts). null = no weight limit (documents).
const WEIGHT_LIMITS: Record<string, number | null> = {
  envelope: null,
  XXS: 0.25,
  XS: 0.5,
  S: 2,
  M: 5,
  L: 10,
};

const EMPTY_FORM: CreateShipmentBody = {
  sender: { name: '', dni: '', phone: '', email: '', address: '' },
  recipient: { name: '', phone: '', city: '' },
  package: { size: 'M', weight: 1, description: '' },
};

export default function RegistrarEnvio() {
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const confirmHeadingRef = useRef<HTMLHeadingElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateShipmentResponse['data'] | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [form, setForm] = useState<CreateShipmentBody>(EMPTY_FORM);

  // The form unmounts while the confirmation is shown, so re-attach when it comes back.
  useUserInvalidAria(formRef, !result);

  // Move focus to the confirmation heading so screen readers announce the result.
  useEffect(() => {
    if (result) confirmHeadingRef.current?.focus();
  }, [result]);

  const setSender = (patch: Partial<CreateShipmentBody['sender']>) =>
    setForm((f) => ({ ...f, sender: { ...f.sender, ...patch } }));
  const setRecipient = (patch: Partial<CreateShipmentBody['recipient']>) =>
    setForm((f) => ({ ...f, recipient: { ...f.recipient, ...patch } }));
  const setPackage = (patch: Partial<CreateShipmentBody['package']>) =>
    setForm((f) => ({ ...f, package: { ...f.package, ...patch } }));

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

  const weightLimit = WEIGHT_LIMITS[form.package.size] ?? null;
  const sizeLabel = SIZES.find((s) => s.id === form.package.size)?.label ?? form.package.size;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (weightLimit != null && form.package.weight > weightLimit) {
      setError(`El peso máximo para ${sizeLabel} es ${weightLimit} kg. Elige un tamaño mayor o corrige el peso.`);
      return;
    }
    setLoading(true);
    try {
      const res = await api<CreateShipmentResponse>('/api/shipments/create', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setResult(res.data);
    } catch (err) {
      if (err instanceof ApiError && err.body && typeof err.body === 'object' && 'error' in err.body) {
        const apiError = (err.body as { error: { message?: string } }).error;
        setError(apiError.message ?? 'No se pudo registrar el envío. Revisa los datos e inténtalo de nuevo.');
      } else {
        setError('No se pudo conectar con el servidor. Inténtalo de nuevo en unos minutos.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <main className="registrar-confirm">
        <h1 ref={confirmHeadingRef} tabIndex={-1}>Envío registrado</h1>
        <p className="tracking-label" id="tracking-label">Tu código de rastreo</p>
        <p className="tracking-code" aria-labelledby="tracking-label">{result.tracking_code}</p>
        <CopyButton
          text={result.tracking_code}
          label="Copiar código"
          successMessage="Código copiado"
          className="copy-code-button"
        />
        <p className="price">Precio: S/ {result.price.toFixed(2)}</p>
        <p className="cod-note">Pago contra entrega en destino.</p>
        <div className="registrar-actions">
          <button type="button" onClick={() => navigate(`/rastrear?code=${encodeURIComponent(result.tracking_code)}`)}>
            Rastrear envío
          </button>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setPrice(null);
              setForm(EMPTY_FORM);
            }}
          >
            Registrar otro envío
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="registrar-page">
      <h1 id="registrar-title">Registrar envío</h1>
      <p className="required-note">Los campos con * son obligatorios.</p>
      <form ref={formRef} onSubmit={handleSubmit} className="registrar-form" aria-labelledby="registrar-title" method="post">
        <fieldset>
          <legend>Remitente</legend>
          <div className="field">
            <label htmlFor="sender-name">Nombre completo <span aria-hidden="true">*</span></label>
            <input
              id="sender-name"
              name="sender-name"
              autoComplete="name"
              required
              data-error="sender-name-error"
              value={form.sender.name}
              onChange={(e) => setSender({ name: e.target.value })}
            />
            <p id="sender-name-error" className="field-error">Escribe el nombre del remitente.</p>
          </div>
          <div className="field">
            <label htmlFor="sender-dni">DNI <span aria-hidden="true">*</span></label>
            <input
              id="sender-dni"
              name="sender-dni"
              inputMode="numeric"
              autoComplete="off"
              required
              pattern="\d{8}"
              maxLength={8}
              aria-describedby="sender-dni-hint"
              data-error="sender-dni-error"
              value={form.sender.dni}
              onChange={(e) => setSender({ dni: e.target.value })}
            />
            <p id="sender-dni-hint" className="field-hint">8 dígitos.</p>
            <p id="sender-dni-error" className="field-error">El DNI debe tener 8 dígitos.</p>
          </div>
          <div className="field">
            <label htmlFor="sender-phone">Celular <span aria-hidden="true">*</span></label>
            <input
              id="sender-phone"
              name="sender-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              pattern="9\d{8}"
              maxLength={9}
              aria-describedby="sender-phone-hint"
              data-error="sender-phone-error"
              value={form.sender.phone}
              onChange={(e) => setSender({ phone: e.target.value })}
            />
            <p id="sender-phone-hint" className="field-hint">9 dígitos, empieza con 9.</p>
            <p id="sender-phone-error" className="field-error">El celular debe tener 9 dígitos y empezar con 9.</p>
          </div>
          <div className="field">
            <label htmlFor="sender-email">Email <span aria-hidden="true">*</span></label>
            <input
              id="sender-email"
              name="sender-email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              data-error="sender-email-error"
              value={form.sender.email}
              onChange={(e) => setSender({ email: e.target.value })}
            />
            <p id="sender-email-error" className="field-error">Escribe un email válido, por ejemplo nombre@correo.com.</p>
          </div>
          <div className="field">
            <label htmlFor="sender-address">Dirección de origen <span aria-hidden="true">*</span></label>
            <input
              id="sender-address"
              name="sender-address"
              autoComplete="street-address"
              required
              data-error="sender-address-error"
              value={form.sender.address}
              onChange={(e) => setSender({ address: e.target.value })}
            />
            <p id="sender-address-error" className="field-error">Escribe la dirección desde donde se envía.</p>
          </div>
        </fieldset>

        <fieldset>
          <legend>Destinatario</legend>
          <div className="field">
            <label htmlFor="recipient-name">Nombre completo <span aria-hidden="true">*</span></label>
            <input
              id="recipient-name"
              name="recipient-name"
              autoComplete="off"
              required
              data-error="recipient-name-error"
              value={form.recipient.name}
              onChange={(e) => setRecipient({ name: e.target.value })}
            />
            <p id="recipient-name-error" className="field-error">Escribe el nombre del destinatario.</p>
          </div>
          <div className="field">
            <label htmlFor="recipient-phone">Celular <span aria-hidden="true">*</span></label>
            <input
              id="recipient-phone"
              name="recipient-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              required
              pattern="9\d{8}"
              maxLength={9}
              aria-describedby="recipient-phone-hint"
              data-error="recipient-phone-error"
              value={form.recipient.phone}
              onChange={(e) => setRecipient({ phone: e.target.value })}
            />
            <p id="recipient-phone-hint" className="field-hint">9 dígitos, empieza con 9.</p>
            <p id="recipient-phone-error" className="field-error">El celular debe tener 9 dígitos y empezar con 9.</p>
          </div>
          <div className="field">
            <label htmlFor="recipient-city">Ciudad destino <span aria-hidden="true">*</span></label>
            <select
              id="recipient-city"
              name="recipient-city"
              required
              data-error="recipient-city-error"
              value={form.recipient.city}
              onChange={(e) => {
                setRecipient({ city: e.target.value });
                onCityOrSizeChange(e.target.value, form.package.size);
              }}
            >
              <option value="">Selecciona una ciudad</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <p id="recipient-city-error" className="field-error">Elige la ciudad de destino.</p>
          </div>
        </fieldset>

        <fieldset>
          <legend>Paquete</legend>
          <fieldset className="size-fieldset">
            <legend>Tamaño <span aria-hidden="true">*</span></legend>
            <div className="size-options">
              {SIZES.map((s) => (
                <label key={s.id} className="size-option">
                  <input
                    type="radio"
                    name="size"
                    value={s.id}
                    required
                    checked={form.package.size === s.id}
                    onChange={(e) => {
                      setPackage({ size: e.target.value });
                      onCityOrSizeChange(form.recipient.city, e.target.value);
                    }}
                  />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="package-weight">Peso en kg <span aria-hidden="true">*</span></label>
            <input
              id="package-weight"
              name="package-weight"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max={weightLimit ?? undefined}
              required
              aria-describedby="package-weight-hint"
              data-error="package-weight-error"
              value={form.package.weight}
              onChange={(e) => setPackage({ weight: parseFloat(e.target.value) || 0 })}
            />
            <p id="package-weight-hint" className="field-hint">
              {weightLimit != null ? `Máximo ${weightLimit} kg para ${sizeLabel}.` : `${sizeLabel}: sin límite de peso.`}
            </p>
            <p id="package-weight-error" className="field-error">
              {weightLimit != null
                ? `Escribe un peso entre 0.01 y ${weightLimit} kg, o elige un tamaño mayor.`
                : 'Escribe un peso mayor a 0.'}
            </p>
          </div>
          <p className="price-preview" role="status">
            {form.recipient.city && price != null ? `Precio: S/ ${price.toFixed(2)}` : ''}
          </p>
          <div className="field">
            <label htmlFor="package-description">Descripción (opcional)</label>
            <input
              id="package-description"
              name="package-description"
              autoComplete="off"
              value={form.package.description ?? ''}
              onChange={(e) => setPackage({ description: e.target.value })}
            />
          </div>
        </fieldset>
        <p className="form-error" role="alert">{error}</p>
        <button type="submit" disabled={loading}>
          {loading ? 'Registrando…' : 'Registrar envío'}
        </button>
      </form>
    </main>
  );
}
