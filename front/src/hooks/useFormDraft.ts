import { useEffect, useRef } from 'react';

/**
 * Keeps what the user has typed so a reload or an accidental back does not lose it.
 *
 * - Stored in sessionStorage, so it disappears when the tab closes (the forms hold a DNI and phone
 *   numbers; localStorage would leave them on a shared computer).
 * - Restored once, on mount, through `onRestore` (the caller validates the shape).
 * - Saved 400 ms after the last change. A form back at its initial state removes the draft.
 * - `enabled` false (for example, once the form was sent) stops saving.
 */
export function useFormDraft<T>(key: string, value: T, onRestore: (draft: unknown) => void, enabled = true): void {
  const initialJson = useRef(JSON.stringify(value));
  const restored = useRef(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw) onRestore(JSON.parse(raw));
    } catch {
      // Storage blocked or a corrupt draft: start empty.
    }
    restored.current = true;
    // Only on mount: the draft must not overwrite what the user types later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!enabled || !restored.current) return;
    const timer = window.setTimeout(() => {
      try {
        const json = JSON.stringify(value);
        if (json === initialJson.current) window.sessionStorage.removeItem(key);
        else window.sessionStorage.setItem(key, json);
      } catch {
        // Storage full or blocked: the form still works, just without a draft.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [key, value, enabled]);
}

export function clearFormDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Nothing to clear.
  }
}
