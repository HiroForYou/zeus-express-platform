import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi, errorMessage, RateRow } from '../../api/client';
import { useToast } from '../../components/Toast';
import { SIZE_OPTIONS } from '../../lib/status';
import './AdminTarifas.css';

function RateCell({ rate, onSave }: { rate: RateRow; onSave: (id: string, patch: { price?: number; active?: boolean }) => Promise<boolean> }) {
  const [value, setValue] = useState(rate.price.toFixed(2));
  const [saving, setSaving] = useState(false);

  // Follow server changes (after a reload or a failed save).
  useEffect(() => setValue(rate.price.toFixed(2)), [rate.price]);

  const commit = async () => {
    const n = Number(value);
    if (!Number.isFinite(n) || n === rate.price) {
      setValue(rate.price.toFixed(2));
      return;
    }
    setSaving(true);
    const ok = await onSave(rate.id, { price: Math.round(n * 100) / 100 });
    if (!ok) setValue(rate.price.toFixed(2));
    setSaving(false);
  };

  const label = `${rate.destination}, ${rate.size === 'envelope' ? 'sobre' : `talla ${rate.size}`}`;

  return (
    <td className={rate.active ? '' : 'rate-off'}>
      <div className="rate-cell">
        <span className="rate-currency" aria-hidden="true">S/</span>
        <input
          type="number"
          inputMode="decimal"
          min="0.5"
          max="1000"
          step="0.5"
          value={value}
          disabled={saving}
          aria-label={`Precio ${label}`}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            if (e.key === 'Escape') setValue(rate.price.toFixed(2));
          }}
        />
        <label className="rate-active" title={rate.active ? 'Tarifa activa' : 'Tarifa desactivada'}>
          <input
            type="checkbox"
            checked={rate.active}
            disabled={saving}
            aria-label={`Activa: ${label}`}
            onChange={async (e) => {
              setSaving(true);
              await onSave(rate.id, { active: e.target.checked });
              setSaving(false);
            }}
          />
        </label>
      </div>
    </td>
  );
}

export default function AdminTarifas() {
  const { toast, show } = useToast();
  const [rates, setRates] = useState<RateRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    adminApi<{ data: RateRow[] }>('/api/admin/pricing')
      .then((r) => setRates(r.data))
      .catch((e) => setError(errorMessage(e, 'No se pudieron cargar las tarifas.')));
  }, []);

  useEffect(load, [load]);

  const save = useCallback(
    async (id: string, patch: { price?: number; active?: boolean }) => {
      try {
        const res = await adminApi<{ data: { id: string; price: number; active: boolean } }>(`/api/admin/pricing/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        setRates((prev) => prev?.map((r) => (r.id === id ? { ...r, price: res.data.price, active: res.data.active } : r)) ?? prev);
        show(patch.active === false ? 'Tarifa desactivada: ya no se aceptan envíos con esta combinación.' : 'Tarifa guardada.');
        return true;
      } catch (e) {
        show(errorMessage(e, 'No se pudo guardar la tarifa.'), 'error');
        return false;
      }
    },
    [show],
  );

  const byDestination = useMemo(() => {
    const map = new Map<string, Map<string, RateRow>>();
    for (const r of rates ?? []) {
      if (!map.has(r.destination)) map.set(r.destination, new Map());
      map.get(r.destination)!.set(r.size, r);
    }
    return [...map.entries()];
  }, [rates]);

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Tarifas</h1>
          <p>Los cambios se aplican a los envíos nuevos. Los ya registrados conservan su precio.</p>
        </div>
      </div>

      {error && (
        <div className="admin-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline" onClick={load}>Reintentar</button>
        </div>
      )}

      {!rates && !error && (
        <div className="card" role="status" aria-label="Cargando tarifas">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 8 }} />)}
        </div>
      )}

      {rates && (
        <div className="card rates-card">
          <div className="rates-wrap" tabIndex={0} role="region" aria-labelledby="rates-caption">
            <table className="rates-table">
              <caption id="rates-caption" className="visually-hidden">Precio por destino y tamaño, editable</caption>
              <thead>
                <tr>
                  <th scope="col">Destino</th>
                  {SIZE_OPTIONS.map((s) => (
                    <th key={s.id} scope="col">{s.id === 'envelope' ? 'Sobre' : s.id}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {byDestination.map(([destination, sizes]) => (
                  <tr key={destination}>
                    <th scope="row">{destination}</th>
                    {SIZE_OPTIONS.map((s) => {
                      const rate = sizes.get(s.id);
                      return rate ? <RateCell key={s.id} rate={rate} onSave={save} /> : <td key={s.id}>—</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted rates-help">
            Enter o salir del campo guarda el precio, Esc lo descarta. La casilla activa o desactiva la combinación.
          </p>
        </div>
      )}

      {toast}
    </>
  );
}
