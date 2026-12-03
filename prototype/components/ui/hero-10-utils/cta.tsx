import Magnet from "@/components/Magnet"

// Bouton d'appel du héros (Hero10). Le composant fourni attendait ce fichier sans le donner :
// il reprend les boutons de la landing (.btn, app/globals.css) au lieu du Button shadcn, pour garder la police et la forme du site.
export type CtaProps = {
  ctaEnabled: boolean
  text: string
  link: string
  variant?: "default" | "outline"
  size?: "default"
}

export function AccountLink({ href, className, children }: Readonly<{ href: string; className: string; children: string }>) {
  if (href !== "/login.html") return <a href={href} className={className}>{children}</a>
  return (
    <>
      <a data-invite="" href={href} className={className}>{children}</a>
      <a data-espace="" href="/dashboard.html" className={className}>Accéder à mon espace</a>
    </>
  )
}

// Le bouton principal garde l'aimant de l'ancien héros (components/Magnet.tsx) : il suit un peu le pointeur qui s'approche.
export function Cta({ cta }: Readonly<{ cta: CtaProps }>) {
  if (cta.variant === "outline")
    return <a href={cta.link} className="btn btn-soft">{cta.text}</a>
  return (
    <Magnet padding={70} magnetStrength={3}>
      <AccountLink href={cta.link} className="btn btn-accent">{cta.text}</AccountLink>
    </Magnet>
  )
}
