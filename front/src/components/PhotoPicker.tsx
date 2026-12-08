import { useEffect, useRef, useState } from 'react';

const MAX_PHOTOS = 6;

type Photo = { id: string; name: string; url: string };

/**
 * Front-end only: shows previews of the chosen photos. Nothing is uploaded;
 * the user attaches them in the WhatsApp chat.
 */
export default function PhotoPicker({ id, onCountChange }: { id: string; onCountChange: (n: number) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [notice, setNotice] = useState('');
  const urlsRef = useRef<string[]>([]);

  useEffect(() => onCountChange(photos.length), [photos.length, onCountChange]);

  // Release the preview URLs when the form goes away.
  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    const room = MAX_PHOTOS - photos.length;
    const added = files.slice(0, room).map((f) => {
      const url = URL.createObjectURL(f);
      urlsRef.current.push(url);
      return { id: `${f.name}-${f.lastModified}-${Math.random().toString(36).slice(2, 7)}`, name: f.name, url };
    });
    setNotice(files.length > room ? `Puedes elegir hasta ${MAX_PHOTOS} fotos.` : '');
    setPhotos((p) => [...p, ...added]);
    e.target.value = ''; // lets the same file be picked again after removing it
  };

  const remove = (photo: Photo) => {
    URL.revokeObjectURL(photo.url);
    urlsRef.current = urlsRef.current.filter((u) => u !== photo.url);
    setPhotos((p) => p.filter((x) => x.id !== photo.id));
    setNotice('');
    inputRef.current?.focus();
  };

  return (
    <div className="field photo-picker">
      <label htmlFor={id}>Fotos de la carga (opcional)</label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/*"
        multiple
        disabled={photos.length >= MAX_PHOTOS}
        aria-describedby={`${id}-hint`}
        onChange={onPick}
      />
      <p id={`${id}-hint`} className="field-hint">
        Hasta {MAX_PHOTOS} fotos. No se suben a la web: al abrir WhatsApp, adjúntalas en el chat.
      </p>
      {notice && <p className="field-hint" role="status">{notice}</p>}
      {photos.length > 0 && (
        <ul className="photo-list" aria-label="Fotos elegidas">
          {photos.map((p) => (
            <li key={p.id}>
              <img src={p.url} alt="" width="96" height="96" />
              <button type="button" className="photo-remove" onClick={() => remove(p)}>
                Quitar <span className="visually-hidden">{p.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
