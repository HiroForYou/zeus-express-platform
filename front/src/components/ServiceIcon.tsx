import type { Lane } from '../lib/sections';

// One icon per service, as in mejoras.pdf: leaf (agrícola), box (paquetería), forklift (general).
// Drawn on a 24px grid with the current text colour, so each column tints its own icon.
const PATHS: Record<Lane, JSX.Element> = {
  agricola: (
    <>
      <path d="M20 4C11 4 5 8.5 5 15c0 1.6.4 3 1 4.2C8 13.5 12 10 16 8c-3.6 2.6-6.6 6-8.6 11.3 1.3.9 3 1.4 4.9 1.4C18.5 20.7 20 13 20 4Z" fill="currentColor" stroke="none" />
    </>
  ),
  paqueteria: (
    <>
      <path d="M12 2.8 20.5 7v10L12 21.2 3.5 17V7Z" />
      <path d="M3.5 7 12 11.2 20.5 7M12 11.2v10" />
      <path d="m7.7 4.9 8.5 4.3v3.6" />
    </>
  ),
  general: (
    <>
      <path d="M3 18.5V10h6l2.5 4.5v4" />
      <path d="M4.5 10V6h3l1.5 4" />
      <path d="M15 4v14.5h6.5" />
      <path d="M11.5 18.5H15" />
      <circle cx="6" cy="18.5" r="1.8" />
      <circle cx="12" cy="18.5" r="1.8" />
    </>
  ),
};

export default function ServiceIcon({ lane, className = 'service-icon' }: { lane: Lane; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="48"
      height="48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[lane]}
    </svg>
  );
}
