/** Bouton de compte : « Créer mon espace » pour un visiteur, « Accéder à mon espace » une fois connecté (dash/session-landing.js choisit). */
export function AccountLink({ className, children }: { className: string; children: string }) {
  return (
    <>
      <a data-invite="" href="/login.html" className={className}>{children}</a>
      <a data-espace="" href="/dashboard.html" className={className}>Accéder à mon espace</a>
    </>
  );
}
