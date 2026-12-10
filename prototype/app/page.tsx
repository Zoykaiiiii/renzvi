import type { Metadata } from "next";
import { Inter, Mona_Sans } from "next/font/google";
import { Logo } from "@/components/Bits";
import { AccountLink } from "@/components/landing/AccountLink";
import Visuel from "@/components/landing/Visuel";
import "./accueil.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-inter" });
// GT Walsheim (titres de la référence) est payante : Mona Sans est la remplaçante libre conseillée (SIL OFL).
const mona = Mona_Sans({ subsets: ["latin"], weight: "500", variable: "--font-mona" });

export const metadata: Metadata = {
  title: "Flowzvi — tout ton quotidien, sur un seul écran",
  description: "Tes cours, tes révisions, ton minuteur, tes tâches, tes notes et ta musique réunis dans un tableau que tu composes avec des widgets.",
};

// La bande d'images du bas : une image par cadre, fichiers dans site/landing/ (Damien les fournit).
const BANDE = [
  { nom: "bande-1.webp", w: 300, h: 560 }, { nom: "bande-2.webp", w: 140, h: 560 }, { nom: "bande-3.webp", w: 315, h: 560 },
  { nom: "bande-4.webp", w: 315, h: 560 }, { nom: "bande-5.webp", w: 140, h: 560 }, { nom: "bande-6.webp", w: 315, h: 560 },
  { nom: "bande-7.webp", w: 300, h: 560 },
];

export default function Page() {
  return (
    <div className={`fz ${inter.variable} ${mona.variable}`}>
      <a href="#contenu" className="fz-skip">Aller au contenu</a>
      <header className="fz-bar">
        <a href="/" className="fz-mark" aria-label="Flowzvi, accueil"><Logo className="fz-logo" /><span>Flowzvi</span></a>
        <nav className="fz-links" aria-label="Navigation principale">
          <a href="/tarifs">Tarifs</a>
          <a href="/legal.html#confidentialite">Confidentialité</a>
        </nav>
        <div className="fz-bar-act">
          <a data-invite="" className="fz-login" href="/login.html">Connexion</a>
          <AccountLink className="fz-btn fz-btn-sm">Créer mon espace</AccountLink>
        </div>
      </header>

      <main id="contenu" className="fz-hero">
        <a className="fz-news" href="/tarifs">Prix de lancement : Pro à 7,99 € par mois <span aria-hidden="true">→</span></a>
        <h1>Tout ton quotidien, sur un seul écran.</h1>
        <p className="fz-lead">Tes cours, tes révisions, ton minuteur, tes tâches, tes notes et ta musique, réunis dans un tableau que tu composes avec des widgets.</p>
        <div className="fz-act">
          <AccountLink className="fz-btn">Créer mon espace</AccountLink>
          <a className="fz-btn fz-btn-2" href="/tarifs">Voir les tarifs</a>
        </div>
        <ul className="fz-band" aria-label="Aperçus de tableaux Flowzvi">
          {BANDE.map((b) => (
            <li key={b.nom} style={{ ["--w" as string]: b.w }}>
              <Visuel nom={b.nom} w={b.w} h={b.h} alt="" sizes="25vw" className="fz-tile" />
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
