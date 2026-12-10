// Petites pièces partagées de la landing.

export function Logo({ light = false, className = "" }: { light?: boolean; className?: string }) {
  const c = light ? "#fff" : "#242424";
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="9" height="9" rx="3" fill={c} />
      <rect x="13" y="2" width="9" height="9" rx="3" fill={c} opacity={light ? 0.45 : 0.25} />
      <rect x="2" y="13" width="9" height="9" rx="3" fill={c} opacity={light ? 0.45 : 0.25} />
      <rect x="13" y="13" width="9" height="9" rx="3" fill={c} opacity={light ? 0.45 : 0.25} />
    </svg>
  );
}
