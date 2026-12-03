import { useCallback, useEffect, useState } from 'react';
import './Toast.css';

type Kind = 'ok' | 'error';

/** `const { toast, show } = useToast();` render `{toast}` once and call `show('texto')`. */
export function useToast() {
  const [msg, setMsg] = useState<{ text: string; kind: Kind } | null>(null);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4500);
    return () => clearTimeout(t);
  }, [msg]);

  const show = useCallback((text: string, kind: Kind = 'ok') => setMsg({ text, kind }), []);

  // The live region stays mounted (empty) so screen readers announce changes reliably.
  const toast = (
    <p className={`toast ${msg ? `toast-${msg.kind}` : ''}`} role="status">
      {msg?.text}
    </p>
  );
  return { toast, show };
}
