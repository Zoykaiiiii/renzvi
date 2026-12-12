// Petites pièces partagées de la landing.

/** Logo Folva « Pile » (12 déc. 2026) : trois barres arrondies de plus en plus courtes, à la couleur du texte. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <rect x="6" y="12" width="88" height="19" rx="9.5" />
        <rect x="6" y="40.5" width="60.5" height="19" rx="9.5" />
        <rect x="6" y="69" width="33" height="19" rx="9.5" />
      </g>
    </svg>
  );
}
