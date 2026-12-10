import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  api,
  ApiError,
  errorMessage,
  CreateShipmentBody,
  CreateShipmentResponse,
  PricingResponse,
  ShipmentKind,
} from '../api/client';
import CopyButton from './CopyButton';
import { useAddressSuggestions } from '../hooks/useAddressSuggestions';
import { clearFormDraft, useFormDraft } from '../hooks/useFormDraft';
import { useUserInvalidAria } from '../hooks/useUserInvalidAria';
import { SIZE_OPTIONS } from '../lib/status';
import './ShipmentForm.css';

const SIZES = SIZE_OPTIONS.map((s) => ({
  id: s.id,
  label: s.id === 'envelope' ? 'Sobre' : `Caja ${s.id}`,
  hint: s.hint,
}));

const KINDS: Array<{ id: ShipmentKind; label: string; hint: string }> = [
  { id: 'paquete', label: 'Paquete', hint: 'Mercadería o compras' },
  { id: 'encomienda', label: 'Encomienda', hint: 'Envío personal o familiar' },
];

// Same limits as the API (worker/src/domain/constants.ts). null = no weight limit (documents).
const WEIGHT_LIMITS: Record<string, number | null> = {
  envelope: null,
  XXS: 0.25,
  XS: 0.5,
  S: 2,
  M: 5,
  L: 10,
};

// Same length limits as the API (worker/src/schemas.ts). Keep them in sync.
const LIMITS = {
  senderName: { min: 3, max: 100 },
  address: { min: 10, max: 200 },
  recipientName: { min: 3, max: 255 },
  description: { max: 500 },
} as const;
// type="email" accepts "luz@gmail"; the API requires a domain with an extension.
const EMAIL_PATTERN = '[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}';

/**
 * Maps the API validation details ("sender.address must be longer than…") to the form
 * field and a message in plain Spanish. Unknown details fall back to the generic text.
 */
const API_FIELD_ERRORS: Array<{ match: RegExp; field: string; message: string }> = [
  { match: /^sender\.(name |Nombre)/, field: 'sender-name', message: `El nombre del remitente debe tener entre ${LIMITS.senderName.min} y ${LIMITS.senderName.max} caracteres.` },
  { match: /^sender\.(dni |DNI)/, field: 'sender-dni', message: 'El DNI debe tener 8 dígitos.' },
  { match: /^sender\.(phone |Celular)/, field: 'sender-phone', message: 'El celular del remitente debe tener 9 dígitos y empezar con 9.' },
  { match: /^sender\.email/, field: 'sender-email', message: 'Escribe un email válido, por ejemplo nombre@correo.com.' },
  { match: /^sender\.address/, field: 'sender-address', message: `La dirección de origen debe tener entre ${LIMITS.address.min} y ${LIMITS.address.max} caracteres.` },
  { match: /^recipient\.name/, field: 'recipient-name', message: `El nombre del destinatario debe tener entre ${LIMITS.recipientName.min} y ${LIMITS.recipientName.max} caracteres.` },
  { match: /^recipient\.phone/, field: 'recipient-phone', message: 'El celular del destinatario debe tener 9 dígitos y empezar con 9.' },
  { match: /^recipient\.(city|Ciudad)/, field: 'recipient-city', message: 'Elige el destino.' },
  { match: /^package\.(weight|Peso)/, field: 'package-weight', message: 'Revisa el peso del paquete.' },
  { match: /^package\.description/, field: 'package-description', message: `La descripción puede tener hasta ${LIMITS.description.max} caracteres.` },
];

/** Field id -> help text for every field the API rejected. Null if the error is not a mapped 400. */
function describeApiError(err: unknown): Record<string, string> | null {
  if (!(err instanceof ApiError) || err.status !== 400) return null;
  const details = (err.body as { error?: { details?: unknown } } | undefined)?.error?.details;
  if (!Array.isArray(details)) return null;
  const hits = API_FIELD_ERRORS.filter((f) => details.some((d) => typeof d === 'string' && f.match.test(d)));
  if (!hits.length) return null;
  return Object.fromEntries(hits.map((h) => [h.field, h.message]));
}

const EMPTY_FORM: CreateShipmentBody = {
  sender: { name: '', dni: '', phone: '', email: '', address: '' },
  recipient: { name: '', phone: '', city: '' },
  package: { size: 'M', weight: 1, description: '', kind: 'paquete' },
};

const DRAFT_KEY = 'zeus:draft:shipment';

/** A saved draft is trusted only if it has the shape of the form (it comes from storage, so check it). */
function isShipmentDraft(value: unknown): value is CreateShipmentBody {
  const v = value as Partial<CreateShipmentBody> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.sender === 'object' && v.sender !== null &&
    typeof v.recipient === 'object' && v.recipient !== null &&
    typeof v.package === 'object' && v.package !== null &&
    typeof v.sender.name === 'string' &&
    typeof v.recipient.city === 'string' &&
    typeof v.package.size === 'string'
  );
}

type Destination = PricingResponse['data'][number];

/** Destinations grouped by department, in the order the API returns them (alphabetical). */
function groupByDepartment(destinations: Destination[]): Array<[string, Destination[]]> {
  const groups = new Map<string, Destination[]>();
  for (const d of destinations) {
    const key = d.department ?? 'Otros destinos';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
}

/** "Tingo María (Leoncio Prado, Rupa-Rupa)": the department is the optgroup label. */
const destinationLabel = (d: Destination) =>
  d.province && d.district ? `${d.destination} (${d.province}, ${d.district})` : d.destination;

interface Props {
  /** Id of the heading that names the form (aria-labelledby). */
  titleId: string;
  /** Heading level of the confirmation, so it fits the page outline. */
  confirmHeading?: 'h1' | 'h2' | 'h3' | 'h4';
  initialCity?: string;
  className?: string;
}

export default function ShipmentForm({ titleId, confirmHeading: ConfirmHeading = 'h2', initialCity = '', className = '' }: Props) {
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const confirmHeadingRef = useRef<HTMLHeadingElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Fields the API rejected (field id -> help text). Each one clears when the user edits it.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<CreateShipmentResponse['data'] | null>(null);
  const [pricing, setPricing] = useState<Destination[]>([]);
  const [pricingFailed, setPricingFailed] = useState(false);
  const [form, setForm] = useState<CreateShipmentBody>(() => ({
    ...EMPTY_FORM,
    recipient: { ...EMPTY_FORM.recipient, city: initialCity },
  }));

  // Draft: restore what was typed before a reload; a ?destino= from a link wins over the saved city.
  useFormDraft(
    DRAFT_KEY,
    form,
    (draft) => {
      if (!isShipmentDraft(draft)) return;
      setForm({ ...draft, recipient: { ...draft.recipient, city: initialCity || draft.recipient.city } });
    },
    !result,
  );

  // Follow a new ?destino= (a destination card clicked while the form is already on screen).
  useEffect(() => {
    if (initialCity) setForm((f) => ({ ...f, recipient: { ...f.recipient, city: initialCity } }));
  }, [initialCity]);

  // Rates are fetched once and the preview is computed locally (no request per click).
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    // The back can be restarting for a moment: retry a few times before giving up.
    const load = (attempt: number) =>
      api<PricingResponse>('/api/pricing')
        .then((res) => alive && setPricing(res.data))
        .catch(() => {
          if (!alive) return;
          if (attempt < 3) timer = window.setTimeout(() => load(attempt + 1), 1500 * attempt);
          else setPricingFailed(true);
        });
    load(1);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  const addressSuggestions = useAddressSuggestions(form.sender.address);
  const destinationGroups = useMemo(() => groupByDepartment(pricing), [pricing]);
  const price = useMemo(() => {
    const dest = pricing.find((d) => d.destination === form.recipient.city);
    return dest?.rates.find((r) => r.size === form.package.size)?.price ?? null;
  }, [pricing, form.recipient.city, form.package.size]);

  // The form unmounts while the confirmation is shown, so re-attach when it comes back.
  useUserInvalidAria(formRef, !result);

  // Move focus to the confirmation heading so screen readers announce the result.
  useEffect(() => {
    if (result) confirmHeadingRef.current?.focus();
  }, [result]);

  // Editing a field the API rejected removes its error. Field ids are "<section>-<key>".
  const clearFieldErrors = (section: string, patch: object) =>
    setFieldErrors((prev) => {
      const ids = Object.keys(patch).map((k) => `${section}-${k}`).filter((id) => id in prev);
      if (!ids.length) return prev;
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });
  const setSender = (patch: Partial<CreateShipmentBody['sender']>) => {
    clearFieldErrors('sender', patch);
    setForm((f) => ({ ...f, sender: { ...f.sender, ...patch } }));
  };
  const setRecipient = (patch: Partial<CreateShipmentBody['recipient']>) => {
    clearFieldErrors('recipient', patch);
    setForm((f) => ({ ...f, recipient: { ...f.recipient, ...patch } }));
  };
  const setPackage = (patch: Partial<CreateShipmentBody['package']>) => {
    clearFieldErrors('package', patch);
    setForm((f) => ({ ...f, package: { ...f.package, ...patch } }));
  };

  /** Red border (via .api-invalid) plus the help text under a field the API rejected. */
  const apiInvalid = (id: string) => (fieldErrors[id] ? 'api-invalid' : undefined);
  const apiError = (id: string) =>
    fieldErrors[id] ? <p className="field-error field-error-server">{fieldErrors[id]}</p> : null;

  const weightLimit = WEIGHT_LIMITS[form.package.size] ?? null;
  const sizeLabel = SIZES.find((s) => s.id === form.package.size)?.label ?? form.package.size;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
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
      clearFormDraft(DRAFT_KEY);
    } catch (err) {
      const fieldError = describeApiError(err);
      if (fieldError) {
        const ids = Object.keys(fieldError);
        setFieldErrors(fieldError);
        setError(
          ids.length === 1
            ? 'Hay un dato inválido. Corrígelo en la casilla marcada en rojo.'
            : `Hay ${ids.length} datos inválidos. Corrígelos en las casillas marcadas en rojo.`,
        );
        // Let the error styles render, then focus the first failing field.
        window.setTimeout(() => document.getElementById(ids[0])?.focus(), 0);
      } else {
        setError(errorMessage(err, 'No se pudo registrar el envío. Revisa los datos e inténtalo de nuevo.'));
      }
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div className="registrar-confirm card">
        <p className="confirm-check" aria-hidden="true">✓</p>
        <ConfirmHeading ref={confirmHeadingRef} tabIndex={-1}>Envío registrado</ConfirmHeading>
        <p className="tracking-label" id={`${titleId}-tracking-label`}>Tu código de rastreo</p>
        <p className="tracking-code" aria-labelledby={`${titleId}-tracking-label`}>{result.tracking_code}</p>
        <CopyButton
          text={result.tracking_code}
          label="Copiar código"
          successMessage="Código copiado"
          className="copy-code-button"
        />
        <p className="price">Precio: S/ {result.price.toFixed(2)}</p>
        <p className="cod-note">Pago contra entrega en destino.</p>
        <div className="registrar-actions">
          <button type="button" className="btn btn-primary" onClick={() => navigate(`/rastrear?code=${encodeURIComponent(result.tracking_code)}`)}>
            Rastrear envío
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setResult(null);
              setForm(EMPTY_FORM);
            }}
          >
            Registrar otro envío
          </button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={`registrar-form ${className}`} aria-labelledby={titleId} method="post">
      <p className="required-note">Los campos con * son obligatorios.</p>
      <fieldset>
        <legend>Remitente</legend>
        <div className="field">
          <label htmlFor="sender-name">Nombre completo <span aria-hidden="true">*</span></label>
          <input
            id="sender-name"
            className={apiInvalid('sender-name')}
            name="sender-name"
            autoComplete="name"
            placeholder="Ej. Luz Azocar"
            required
            minLength={LIMITS.senderName.min}
            maxLength={LIMITS.senderName.max}
            data-error="sender-name-error"
            value={form.sender.name}
            onChange={(e) => setSender({ name: e.target.value })}
          />
          <p id="sender-name-error" className="field-error">Escribe el nombre del remitente (al menos {LIMITS.senderName.min} letras).</p>
          {apiError('sender-name')}
        </div>
        <div className="field">
          <label htmlFor="sender-dni">DNI <span aria-hidden="true">*</span></label>
          <input
            id="sender-dni"
            className={apiInvalid('sender-dni')}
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
          {apiError('sender-dni')}
        </div>
        <div className="field">
          <label htmlFor="sender-phone">Celular <span aria-hidden="true">*</span></label>
          <input
            id="sender-phone"
            className={apiInvalid('sender-phone')}
            name="sender-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="Ej. 987654321"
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
          {apiError('sender-phone')}
        </div>
        <div className="field">
          <label htmlFor="sender-email">Email <span aria-hidden="true">*</span></label>
          <input
            id="sender-email"
            className={apiInvalid('sender-email')}
            name="sender-email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            pattern={EMAIL_PATTERN}
            maxLength={254}
            data-error="sender-email-error"
            value={form.sender.email}
            onChange={(e) => setSender({ email: e.target.value })}
          />
          <p id="sender-email-error" className="field-error">Escribe un email válido, por ejemplo nombre@correo.com.</p>
          {apiError('sender-email')}
        </div>
        <div className="field">
          <label htmlFor="sender-address">Dirección de origen <span aria-hidden="true">*</span></label>
          <input
            id="sender-address"
            className={apiInvalid('sender-address')}
            name="sender-address"
            autoComplete="off"
            list="sender-address-options"
            required
            minLength={LIMITS.address.min}
            maxLength={LIMITS.address.max}
            aria-describedby="sender-address-hint"
            data-error="sender-address-error"
            value={form.sender.address}
            onChange={(e) => setSender({ address: e.target.value })}
          />
          <datalist id="sender-address-options">
            {addressSuggestions.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <p id="sender-address-hint" className="field-hint">Escribe y elige una sugerencia, o ingrésala a mano (al menos {LIMITS.address.min} caracteres).</p>
          <p id="sender-address-error" className="field-error">Escribe la dirección completa desde donde se envía (al menos {LIMITS.address.min} caracteres).</p>
          {apiError('sender-address')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Destinatario</legend>
        <div className="field">
          <label htmlFor="recipient-name">Nombre completo <span aria-hidden="true">*</span></label>
          <input
            id="recipient-name"
            className={apiInvalid('recipient-name')}
            name="recipient-name"
            autoComplete="off"
            required
            minLength={LIMITS.recipientName.min}
            maxLength={LIMITS.recipientName.max}
            data-error="recipient-name-error"
            value={form.recipient.name}
            onChange={(e) => setRecipient({ name: e.target.value })}
          />
          <p id="recipient-name-error" className="field-error">Escribe el nombre del destinatario (al menos {LIMITS.recipientName.min} letras).</p>
          {apiError('recipient-name')}
        </div>
        <div className="field">
          <label htmlFor="recipient-phone">Celular <span aria-hidden="true">*</span></label>
          <input
            id="recipient-phone"
            className={apiInvalid('recipient-phone')}
            name="recipient-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Ej. 987654321"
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
          {apiError('recipient-phone')}
        </div>
        <div className="field">
          <label htmlFor="recipient-city">Destino <span aria-hidden="true">*</span></label>
          <select
            id="recipient-city"
            className={apiInvalid('recipient-city')}
            name="recipient-city"
            required
            disabled={!pricing.length}
            aria-describedby="recipient-city-hint"
            data-error="recipient-city-error"
            value={form.recipient.city}
            onChange={(e) => setRecipient({ city: e.target.value })}
          >
            <option value="">
              {pricing.length ? 'Selecciona el destino' : pricingFailed ? 'No se pudieron cargar los destinos' : 'Cargando destinos…'}
            </option>
            {destinationGroups.map(([department, list]) => (
              <optgroup key={department} label={department}>
                {list.map((d) => (
                  <option key={d.destination} value={d.destination}>{destinationLabel(d)}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <p id="recipient-city-hint" className="field-hint">
            {pricingFailed ? 'Recarga la página para intentarlo de nuevo.' : 'Agrupados por departamento, con provincia y distrito.'}
          </p>
          <p id="recipient-city-error" className="field-error">Elige el destino.</p>
          {apiError('recipient-city')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Paquete</legend>
        <fieldset className="size-fieldset">
          <legend>Tipo de envío <span aria-hidden="true">*</span></legend>
          <div className="size-options kind-options">
            {KINDS.map((k) => (
              <label key={k.id} className="size-option">
                <input
                  type="radio"
                  name="kind"
                  value={k.id}
                  required
                  checked={form.package.kind === k.id}
                  onChange={() => setPackage({ kind: k.id })}
                />
                <span className="size-label">{k.label}</span>
                <span className="size-hint">{k.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
                  onChange={(e) => setPackage({ size: e.target.value })}
                />
                <span className="size-label">{s.label}</span>
                <span className="size-hint">{s.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="package-weight">Peso aproximado en kg <span aria-hidden="true">*</span></label>
          <input
            id="package-weight"
            className={apiInvalid('package-weight')}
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
          {apiError('package-weight')}
        </div>
        <p className="price-preview" role="status">
          {form.recipient.city && price != null ? `Precio: S/ ${price.toFixed(2)}` : ''}
        </p>
        <div className="field">
          <label htmlFor="package-description">Descripción del contenido <span aria-hidden="true">*</span></label>
          <input
            id="package-description"
            className={apiInvalid('package-description')}
            name="package-description"
            autoComplete="off"
            placeholder="Ej. Ropa, repuestos, documentos, etc."
            required
            maxLength={LIMITS.description.max}
            data-error="package-description-error"
            value={form.package.description ?? ''}
            onChange={(e) => setPackage({ description: e.target.value })}
          />
          <p id="package-description-error" className="field-error">Cuéntanos qué envías.</p>
          {apiError('package-description')}
        </div>
      </fieldset>
      <p className="form-error" role="alert">{error}</p>
      <button type="submit" className="btn btn-primary registrar-submit" disabled={loading}>
        {loading ? 'Registrando…' : price != null ? `Registrar envío · S/ ${price.toFixed(2)}` : 'Registrar envío'}
      </button>
    </form>
  );
}
