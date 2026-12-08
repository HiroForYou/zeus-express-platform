export type BenefitIconName = 'truck' | 'pin' | 'shield' | 'headset';

// Outline icons on a 24px grid, drawn with the current text color.
const PATHS: Record<BenefitIconName, JSX.Element> = {
  truck: (
    <>
      <path d="M1.5 6.5h12v9h-12z" />
      <path d="M13.5 9.5h4l3 3.2v2.8h-7z" />
      <circle cx="5.5" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
      <path d="M0.5 9.5h3M0 12h2.5" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21.5s-6.5-6.1-6.5-11.2a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11.2-6.5 11.2Z" />
      <circle cx="12" cy="10.2" r="2.4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 2.5 4.5 5.3v5.9c0 4.7 3.2 8.6 7.5 10.3 4.3-1.7 7.5-5.6 7.5-10.3V5.3Z" />
      <path d="m8.6 12 2.4 2.4 4.6-4.8" />
    </>
  ),
  headset: (
    <>
      <path d="M4.5 13.5v-1.8a7.5 7.5 0 0 1 15 0v1.8" />
      <path d="M4.5 13h2.2v5H5.6a1.1 1.1 0 0 1-1.1-1.1Z" />
      <path d="M19.5 13h-2.2v5h1.1a1.1 1.1 0 0 0 1.1-1.1Z" />
      <path d="M18.4 18c0 1.9-2 3-4.4 3h-1.2" />
    </>
  ),
};

export default function BenefitIcon({ name }: { name: BenefitIconName }) {
  return (
    <svg
      className="benefit-icon"
      viewBox="0 0 24 24"
      width="40"
      height="40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
