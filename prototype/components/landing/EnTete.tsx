import Link from "next/link";
import { Logo } from "@/components/Bits";
import { AccountLink } from "@/components/landing/AccountLink";
import type { Langue } from "@/lib/langue";

// Barre du haut, commune à l'accueil et à /tarifs (styles .fz-bar dans app/[lang]/accueil.css).
// Liens Next : passer de l'accueil aux tarifs ne recharge pas la page.
const TXT = {
  fr: { accueil: "Folva, accueil", nav: "Navigation principale", tarifs: "Tarifs", bientot: "À venir", confidentialite: "Confidentialité", connexion: "Connexion", creer: "Créer mon espace", acceder: "Accéder à mon espace" },
  en: { accueil: "Folva, home", nav: "Main navigation", tarifs: "Pricing", bientot: "Coming soon", confidentialite: "Privacy", connexion: "Log in", creer: "Create my space", acceder: "Go to my space" },
};

export default function EnTete({ lang, actif }: { lang: Langue; actif?: "tarifs" | "bientot" }) {
  const t = TXT[lang];
  return (
    <header className="fz-bar">
      <Link href="/" className="fz-mark" aria-label={t.accueil}><Logo className="fz-logo" /><span>Folva</span></Link>
      <nav className="fz-links" aria-label={t.nav}>
        <Link href="/tarifs" aria-current={actif === "tarifs" ? "page" : undefined}>{t.tarifs}</Link>
        <Link href="/bientot" aria-current={actif === "bientot" ? "page" : undefined}>{t.bientot}</Link>
        <a href="/legal.html#confidentialite">{t.confidentialite}</a>
      </nav>
      <div className="fz-bar-act">
        <a data-invite="" className="fz-login" href="/login.html">{t.connexion}</a>
        <AccountLink className="fz-btn fz-btn-sm" acceder={t.acceder}>{t.creer}</AccountLink>
      </div>
    </header>
  );
}
