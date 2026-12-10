import { useEffect, useRef, useState } from 'react';
import { clearFormDraft, useFormDraft } from '../hooks/useFormDraft';
import { useUserInvalidAria } from '../hooks/useUserInvalidAria';
import { whatsappUrl } from '../lib/whatsapp';
import PhotoPicker from './PhotoPicker';
import WhatsappIcon from './WhatsappIcon';
import './QuoteForm.css';

export type QuoteField = {
  name: string;
  label: string;
  /** "photos" is a local preview only; nothing is uploaded. */
  type: 'text' | 'tel' | 'email' | 'select' | 'date' | 'textarea' | 'photos';
  required?: boolean;
  placeholder?: string;
  hint?: string;
  error?: string;
  options?: string[];
  /** When the select value is "Otros", ask for the detail in an extra text field. */
  otherLabel?: string;
  autoComplete?: string;
  /** Half-width when the form is wide enough, so short fields sit side by side. */
  half?: boolean;
};

export type QuoteConfig = {
  /** Prefix for field ids; several quote forms can share a page. */
  id: string;
  /** Service name as it appears in the WhatsApp message, e.g. "carga agrícola". */
  service: string;
  fields: QuoteField[];
};

// 9 digits starting with 9, spaces allowed ("987 654 321").
const PHONE_PATTERN = '9\\d{2} ?\\d{3} ?\\d{3}';
// type="email" accepts "luz@gmail"; require a domain with an extension.
const EMAIL_PATTERN = '[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}';
const OTHER = 'Otros';

function todayIso() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function buildMessage(config: QuoteConfig, values: Record<string, string>, photoCount: number) {
  const lines = [`Hola Zeus Express, quiero cotizar ${config.service}.`, ''];
  for (const f of config.fields) {
    if (f.type === 'photos') continue;
    let value = values[f.name]?.trim();
    if (!value) continue;
    if (f.otherLabel && value === OTHER && values[`${f.name}-otro`]?.trim()) {
      value = `${OTHER}: ${values[`${f.name}-otro`].trim()}`;
    }
    if (f.type === 'date') value = formatDate(value);
    lines.push(`*${f.label}:* ${value}`);
  }
  if (photoCount > 0) {
    lines.push('', `Tengo ${photoCount === 1 ? '1 foto' : `${photoCount} fotos`} de la carga y las envío por este chat.`);
  }
  return lines.join('\n');
}

interface Props {
  config: QuoteConfig;
  /** Id of the heading that names the form (aria-labelledby). */
  titleId?: string;
  className?: string;
}

export default function QuoteForm({ config, titleId, className = '' }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [photoCount, setPhotoCount] = useState(0);
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  useUserInvalidAria(formRef);

  // Draft: one per service, so the agricultural and the general quote do not mix. It keeps only the
  // fields this form has, and only text.
  const draftKey = `zeus:draft:quote:${config.id}`;
  useFormDraft(
    draftKey,
    values,
    (draft) => {
      if (typeof draft !== 'object' || draft === null) return;
      const names = new Set(config.fields.flatMap((f) => [f.name, `${f.name}-otro`]));
      const clean = Object.fromEntries(
        Object.entries(draft as Record<string, unknown>).filter(([k, v]) => names.has(k) && typeof v === 'string'),
      ) as Record<string, string>;
      setValues(clean);
    },
    !sentUrl,
  );

  useEffect(() => {
    if (sentUrl) sentRef.current?.focus();
  }, [sentUrl]);

  const set = (name: string, value: string) => setValues((v) => ({ ...v, [name]: value }));
  const fieldId = (name: string) => `${config.id}-${name}`;

  // Only runs once the browser's own validation passed.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const url = whatsappUrl(buildMessage(config, values, photoCount));
    window.open(url, '_blank', 'noopener');
    setSentUrl(url);
    clearFormDraft(draftKey);
  };

  const renderControl = (f: QuoteField) => {
    const id = fieldId(f.name);
    const common = {
      id,
      name: f.name,
      required: f.required,
      value: values[f.name] ?? '',
      'data-error': f.required || f.type === 'email' || f.type === 'tel' ? `${id}-error` : undefined,
      'aria-describedby': f.hint ? `${id}-hint` : undefined,
    };
    switch (f.type) {
      case 'select':
        return (
          <select {...common} onChange={(e) => set(f.name, e.target.value)}>
            <option value="">{f.placeholder ?? 'Selecciona una opción'}</option>
            {f.options?.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        );
      case 'textarea':
        return (
          <textarea {...common} rows={3} maxLength={500} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
        );
      case 'date':
        return <input {...common} type="date" min={todayIso()} onChange={(e) => set(f.name, e.target.value)} />;
      default:
        return (
          <input
            {...common}
            type={f.type}
            inputMode={f.type === 'tel' ? 'tel' : undefined}
            pattern={f.type === 'tel' ? PHONE_PATTERN : f.type === 'email' ? EMAIL_PATTERN : undefined}
            maxLength={f.type === 'email' ? 254 : 150}
            autoComplete={f.autoComplete ?? 'off'}
            spellCheck={f.type === 'email' ? false : undefined}
            placeholder={f.placeholder}
            onChange={(e) => set(f.name, e.target.value)}
          />
        );
    }
  };

  const defaultError = (f: QuoteField) =>
    f.error ??
    (f.type === 'tel'
      ? 'Escribe un celular de 9 dígitos que empiece con 9.'
      : f.type === 'email'
        ? 'Escribe un correo válido, por ejemplo nombre@correo.com.'
        : f.type === 'select'
          ? `Elige una opción en ${f.label.toLowerCase()}.`
          : `Completa ${f.label.toLowerCase()}.`);

  return (
    <form ref={formRef} className={`quote-form ${className}`} onSubmit={handleSubmit} aria-labelledby={titleId}>
      <p className="required-note">Los campos con * son obligatorios.</p>
      <div className="quote-grid">
        {config.fields.map((f) => f.type === 'photos' ? (
          <PhotoPicker key={f.name} id={fieldId(f.name)} onCountChange={setPhotoCount} />
        ) : (
          <div key={f.name} className={`field ${f.half ? 'is-half' : ''}`}>
            <label htmlFor={fieldId(f.name)}>
              {f.label} {f.required && <span aria-hidden="true">*</span>}
            </label>
            {renderControl(f)}
            {f.hint && <p id={`${fieldId(f.name)}-hint`} className="field-hint">{f.hint}</p>}
            <p id={`${fieldId(f.name)}-error`} className="field-error">{defaultError(f)}</p>

            {f.otherLabel && values[f.name] === OTHER && (
              <div className="field quote-other">
                <label htmlFor={fieldId(`${f.name}-otro`)}>
                  {f.otherLabel} <span aria-hidden="true">*</span>
                </label>
                <input
                  id={fieldId(`${f.name}-otro`)}
                  name={`${f.name}-otro`}
                  required
                  maxLength={100}
                  autoComplete="off"
                  data-error={`${fieldId(`${f.name}-otro`)}-error`}
                  value={values[`${f.name}-otro`] ?? ''}
                  onChange={(e) => set(`${f.name}-otro`, e.target.value)}
                />
                <p id={`${fieldId(`${f.name}-otro`)}-error`} className="field-error">Cuéntanos cuál es.</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {sentUrl && (
        <div ref={sentRef} tabIndex={-1} className="quote-sent" role="status">
          <p>
            <strong>Abrimos WhatsApp con tu solicitud.</strong> Envía el mensaje desde ahí para que te
            respondamos con la cotización.
          </p>
          <p>
            ¿No se abrió? <a href={sentUrl} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
          </p>
        </div>
      )}

      <button type="submit" className="btn btn-whatsapp quote-submit">
        <WhatsappIcon />
        Cotizar por WhatsApp
      </button>
      <p className="quote-note">Puedes enviarnos audios o fotos de tu carga en el mismo chat.</p>
    </form>
  );
}
