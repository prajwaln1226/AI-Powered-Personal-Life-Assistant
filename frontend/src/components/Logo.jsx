/** Brand mark: a small day dial with a protected sleep arc. */
export default function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" stroke="var(--line)" strokeWidth="5" />
      <path d="M16 4 A12 12 0 0 1 28 16" fill="none" stroke="var(--c-education)" strokeWidth="5" />
      <path d="M28 16 A12 12 0 0 1 20.1 27.3" fill="none" stroke="var(--c-fitness)" strokeWidth="5" />
      <path d="M8.5 25.4 A12 12 0 0 1 4.7 12" fill="none" stroke="var(--c-sleep)" strokeWidth="5" />
      <line x1="16" y1="16" x2="22" y2="9" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.2" fill="var(--ink)" />
    </svg>
  );
}
