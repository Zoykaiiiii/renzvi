import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { Logo } from "@/components/Bits";
import { AccountLink } from "@/components/landing/AccountLink";
import TourActif from "@/components/landing/TourActif";
import Visuel from "@/components/landing/Visuel";
import ZviScene from "@/components/landing/ZviScene";
import EnTete from "@/components/landing/EnTete";
import Fin from "@/components/landing/Fin";
import { inter, mona } from "@/components/landing/polices";
import type { Langue } from "@/lib/langue";
import "./accueil.css";


// Textes de l'accueil en français et en anglais (la langue vient de proxy.ts, d'après le navigateur).
const TXT = {
  fr: {
    titreOnglet: "Folva — tout ton quotidien, sur un seul écran",
    resume: "Tes cours, tes révisions, ton minuteur, tes tâches, tes notes et ta musique réunis dans un tableau que tu composes avec des widgets.",
    sauter: "Aller au contenu",
    creer: "Créer mon espace", acceder: "Accéder à mon espace",
    news: "Prix de lancement : Pro à 7,99 € par mois",
    h1: "Tout ton quotidien, sur un seul écran.",
    lead: "Tes cours, tes révisions, ton minuteur, tes tâches, tes notes et ta musique, réunis dans un tableau que tu composes avec des widgets.",
    voirTarifs: "Voir les tarifs",
    altHero: "Un tableau Folva : des widgets posés sur un fond d'écran",
    s2: ["Organise,", "révise,", "et concentre-toi."],
    tour: [
      { id: "widgets", titre: "Widgets", texte: "Compose ton tableau : déplace, agrandis et range tes widgets en pages et en modes, avec ton fond et ta couleur." },
      { id: "study", titre: "Study", texte: "Importe tes cours en PDF, lis-les dans le Cahier, fais-en des flashcards et révise au bon moment." },
      { id: "focus", titre: "Focus", texte: "Lance un minuteur ou un vol de focus. Ton temps de concentration est compté à la seconde." },
    ],
    integrations: "Intégrations", emploi: "Emploi du temps",
    s3: ["Tout en un,", "sans changer d'appli."],
    s3texte: "Ton tableau se branche aux outils que tu utilises déjà : tes cours sur Google Drive, ton agenda, ton emploi du temps, tes notes Notion et ta musique sur Spotify.",
    gmail: "Gmail est en bêta pour quelques testeurs.",
    bientot: "Bientôt :", et: "et",
  },
  en: {
    titreOnglet: "Folva — your whole day, on one screen",
    resume: "Your classes, study sessions, timer, tasks, notes and music in one board you build with widgets.",
    sauter: "Skip to content",
    creer: "Create my space", acceder: "Go to my space",
    news: "Launch price: Pro at €7.99 a month",
    h1: "Your whole day, on one screen.",
    lead: "Your classes, study sessions, timer, tasks, notes and music, all in one board you build with widgets.",
    voirTarifs: "See pricing",
    altHero: "A Folva board: widgets laid out on a wallpaper",
    s2: ["Plan,", "study,", "and focus."],
    tour: [
      { id: "widgets", titre: "Widgets", texte: "Build your board: move, resize and sort your widgets into pages and modes, with your own wallpaper and color." },
      { id: "study", titre: "Study", texte: "Import your classes as PDFs, read them in the Notebook, turn them into flashcards and review at the right time." },
      { id: "focus", titre: "Focus", texte: "Start a timer or a focus flight. Your focus time is tracked to the second." },
    ],
    integrations: "Integrations", emploi: "Class schedule",
    s3: ["All in one,", "no app switching."],
    s3texte: "Your board connects to the tools you already use: your classes on Google Drive, your calendar, your class schedule, your Notion notes and your music on Spotify.",
    gmail: "Gmail is in beta for a few testers.",
    bientot: "Coming soon:", et: "and",
  },
} satisfies Record<Langue, unknown>;

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const t = TXT[(await params).lang as Langue];
  return { title: t.titreOnglet, description: t.resume };
}

// Deuxième partie (d'après la preview Refero de Framer) : liste fixe à gauche, une grande image par élément à droite.
// Images : site/landing/tour-<id>.webp en 2520 × 1576 (Damien les fournit). Zvi a sa propre section, la dernière. Textes : TXT.tour.

// Troisième partie (d'après « Integrations Section » de Tailark, vu sur 21st.dev) : une grappe de tuiles en nid d'abeille
// (2, 3, 2) avec Folva au centre, et le texte à droite. Logos officiels en couleur : Google Drive, Google Agenda, Gmail
// (serveur de marque Google) et Outlook (CDN Microsoft) dans site/landing/logos/ ; Spotify = tracé officiel en vert #1ED760 ;
// Notion = son logo noir sur blanc. Agenda, Notion, Outlook et l'emploi du temps ne sont PAS encore codés : à construire avant
// la mise en ligne (memoire.md §55). Ordre des tuiles : rangée du haut, du milieu (Folva au centre), du bas.
// bientot : pas encore codée ; listée « Bientôt » à côté de Gmail, jamais dans les logos qui défilent (pas de promesse de ce qui n'existe pas).
type Integration = { nom: string; src?: string; d?: string; couleur?: string; Icone?: typeof CalendarDays; bientot?: boolean };
// Les logos disponibles défilent de gauche à droite sur trois rangées (même liste, décalée), Folva reste fixe au centre ; au survol, le logo grossit sans arrêter le défilement.
const INTEGRATIONS: Integration[] = [
  { nom: "Google Drive", src: "/landing/logos/google-drive.png" },
  { nom: "Google Agenda", src: "/landing/logos/google-agenda.png" },
  { nom: "Notion", d: "M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" },
  { nom: "Spotify", d: "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" },
  { nom: "Google Classroom", src: "/landing/logos/google-classroom.png", bientot: true },
  { nom: "Google Meet", src: "/landing/logos/google-meet.png", bientot: true },
  { nom: "Emploi du temps", Icone: CalendarDays },
  { nom: "Outlook", src: "/landing/logos/outlook.svg" },
  // Canva : « Icon logo » officiel du pack de canva.dev (règles : icône sous 50 px, 8 px d'espace autour, couleurs intactes).
  { nom: "Canva", src: "/landing/logos/canva-icon.svg", bientot: true },
  { nom: "Todoist", d: "M21 0H3C1.35 0 0 1.35 0 3v3.858s3.854 2.24 4.098 2.38c.31.18.694.177 1.004 0 .26-.147 8.02-4.608 8.136-4.675.279-.161.58-.107.748-.01.164.097.606.348.84.48.232.134.221.502.013.622l-9.712 5.59c-.346.2-.69.204-1.048.002C3.478 10.907.998 9.463 0 8.882v2.02l4.098 2.38c.31.18.694.177 1.004 0 .26-.147 8.02-4.609 8.136-4.676.279-.16.58-.106.748-.008.164.096.606.347.84.48.232.133.221.5.013.62-.208.121-9.288 5.346-9.712 5.59-.346.2-.69.205-1.048.002C3.478 14.951.998 13.506 0 12.926v2.02l4.098 2.38c.31.18.694.177 1.004 0 .26-.147 8.02-4.609 8.136-4.676.279-.16.58-.106.748-.009.164.097.606.348.84.48.232.133.221.502.013.622l-9.712 5.59c-.346.199-.69.204-1.048.001C3.478 18.994.998 17.55 0 16.97V21c0 1.65 1.35 3 3 3h18c1.65 0 3-1.35 3-3V3c0-1.65-1.35-3-3-3z", couleur: "#E44332", bientot: true },
];
// Seules les intégrations qui marchent défilent ; celles à venir sont listées à côté de Gmail.
const DISPO = INTEGRATIONS.filter((g) => !g.bientot);
const A_VENIR = INTEGRATIONS.filter((g) => g.bientot);
const RANGEES = [0, 1, 2].map((d) => [...DISPO.slice(d), ...DISPO.slice(0, d)]);
const COPIES = 2; // deux copies couvrent la largeur ; le défilement avance d'une copie

function LogoIntegration({ g }: { g: Integration }) {
  if (g.src) return <img src={g.src} alt="" width={40} height={40} />; // pas de chargement différé : les copies hors champ entrent en défilant
  if (g.Icone) return <g.Icone aria-hidden="true" strokeWidth={1.5} />;
  if (g.couleur) return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={g.d} fill={g.couleur} /></svg>;
  if (g.nom === "Spotify") return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.5" fill="#000" /><path d={g.d} fill="#1ED760" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5 18.5 2.6 21 5.2v15.4L5.6 21.4 3 18.3V5.5z" fill="#fff" /><path d={g.d} fill="#000" /></svg>;
}

export default async function Page({ params }: PageProps<"/[lang]">) {
  const lang = (await params).lang as Langue, t = TXT[lang], TOUR = t.tour;
  const nom = (g: Integration) => g.nom === "Emploi du temps" ? t.emploi : g.nom;
  return (
    <div className={`fz ${inter.variable} ${mona.variable}`}>
      <a href="#contenu" className="fz-skip">{t.sauter}</a>
      <EnTete lang={lang} />

      <main id="contenu">
      <section className="fz-hero">
        <div className="fz-intro">
          <a className="fz-news" href="/tarifs">{t.news} <span aria-hidden="true">→</span></a>
          <h1>{t.h1}</h1>
          <p className="fz-lead">{t.lead}</p>
          <div className="fz-act">
            <AccountLink className="fz-btn" acceder={t.acceder}>{t.creer}</AccountLink>
            <a className="fz-btn fz-btn-2" href="/tarifs">{t.voirTarifs}</a>
          </div>
        </div>
        {/* Hero façon Notion : une grande capture du tableau sous les boutons. Fichier : site/landing/hero-tableau.webp (2504 × 1566). */}
        <Visuel nom="hero-tableau.webp" w={2504} h={1566} alt={t.altHero} sizes="(max-width: 1300px) 100vw, 1252px" priority className="fz-hero-img" />
      </section>

      <section className="fz-s2" aria-labelledby="fz-s2-titre">
        <h2 id="fz-s2-titre">{t.s2[0]}<br /> {t.s2[1]}<br /> {t.s2[2]}</h2>
        <div className="fz-tour">
          <ol className="fz-tour-list">
            {TOUR.map((t, i) => (
              <li key={t.id} data-actif={i === 0 ? "" : undefined} style={{ ["--n" as string]: i }}>
                <h3>{t.titre}</h3>
                <div className="fz-tour-txt"><p>{t.texte}</p></div>
              </li>
            ))}
          </ol>
          <div className="fz-tour-imgs">
            {TOUR.map((t, i) => (
              <figure key={t.id} style={{ ["--n" as string]: i }}>
                <Visuel nom={`tour-${t.id}.webp`} w={2520} h={1576} alt={`Folva, ${t.titre}`} sizes="(max-width: 899px) 100vw, 1260px" className="fz-frame" />
              </figure>
            ))}
          </div>
        </div>
        <TourActif />
      </section>

      <section className="fz-s3" aria-labelledby="fz-s3-titre">
        <ul className="fz-grappe" aria-label={t.integrations}>
          {RANGEES.map((rangee, r) => (
            <li key={r} className="fz-grappe-rangee" aria-hidden={r > 0 || undefined}>
              <ul className="fz-defile" style={{ ["--duree" as string]: `${[38, 46, 42][r]}s`, ["--copies" as string]: COPIES }}>
                {Array.from({ length: COPIES }, () => rangee).flat().map((g, i) => (
                  <li key={i} className="fz-tuile" aria-hidden={i >= rangee.length || undefined}><LogoIntegration g={g} /><span className="fz-masque">{nom(g)}</span></li>
                ))}
              </ul>
            </li>
          ))}
          <li className="fz-tuile fz-tuile-centre"><Logo className="fz-logo" /><span className="fz-masque">Folva</span></li>
        </ul>
        <div className="fz-s3-texte">
          <h2 id="fz-s3-titre">{t.s3[0]}<br /> {t.s3[1]}</h2>
          <p>{t.s3texte}</p>
          <p className="fz-s3-beta"><img src="/landing/logos/gmail.png" alt="" width={20} height={20} loading="lazy" />{t.gmail}</p>
          <p className="fz-s3-beta fz-s3-bientot"><span className="fz-s3-logos" aria-hidden="true">{A_VENIR.filter((g) => g.src || g.d || g.Icone).map((g) => <LogoIntegration key={g.nom} g={g} />)}</span>
            {t.bientot} {A_VENIR.map(nom).join(", ").replace(/, ([^,]*)$/, ` ${t.et} $1`)}.</p>
          <AccountLink className="fz-btn fz-btn-2" acceder={t.acceder}>{t.creer}</AccountLink>
        </div>
      </section>

      {/* Dernière partie : Zvi en scène, sa démo et ce qu'il sait faire (components/landing/ZviScene.tsx). */}
      <ZviScene lang={lang} />
      {/* FAQ et appel final (components/landing/Fin.tsx). */}
      <Fin lang={lang} />
      </main>
    </div>
  );
}
