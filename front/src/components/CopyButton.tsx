import { useEffect, useRef, useState } from 'react';
import './CopyButton.css';

type Props = {
  /** Text written to the clipboard. */
  text: string;
  /** Visible button text, which is also its accessible name. */
  label: string;
  /** Message shown and announced after a successful copy. */
  successMessage?: string;
  className?: string;
};

/**
 * Copies text with the Async Clipboard API. The feedback bubble is the live region,
 * so sighted and screen reader users get the same message for success and failure.
 */
export default function CopyButton({ text, label, successMessage = 'Copiado', className }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [message, setMessage] = useState('');
  const timer = useRef<number>();
  const lastMessage = useRef('');

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    window.clearTimeout(timer.current);
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false; // clipboard access can be denied or unavailable outside secure contexts
    }
    let next = ok ? successMessage : 'No se pudo copiar';
    // VoiceOver skips a message identical to the previous one; a no-break space makes it differ.
    if (next === lastMessage.current) next += '\u00A0';
    lastMessage.current = next;
    setState(ok ? 'copied' : 'failed');
    setMessage('');
    requestAnimationFrame(() => setMessage(next));
    timer.current = window.setTimeout(() => {
      setState('idle');
      setMessage('');
    }, 2500);
  };

  return (
    <span className="copy">
      <button
        type="button"
        className={className}
        onClick={copy}
        data-copied={state === 'copied' ? '' : undefined}
        data-failed={state === 'failed' ? '' : undefined}
      >
        {label}
      </button>
      <span className="copy-tip" role="status" data-visible={message ? '' : undefined}>
        {message}
      </span>
    </span>
  );
}
