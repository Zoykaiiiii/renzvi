import Link from "next/link";
import { AccountLink } from "@/components/landing/AccountLink";
import type { Langue } from "@/lib/langue";

// Fin de l'accueil : FAQ en deux colonnes (d'après « Dual Column FAQ », shadcn sur 21st.dev / nusaiba.dev faqs-4),
// puis appel final (d'après « Call To Action » de Tailark sur 21st.dev). Accordéon natif <details> : pas de JavaScript.
// Chaque réponse est vérifiée : site/legal.html (confidentialité), PLANS de site/dashboard.html, page « À venir ».
const TXT: Record<Langue, { surtitre: string; titre: string; intro: string; questions: [string, string][]; ctaTitre: string; ctaTexte: string; creer: string; acceder: string; tarifs: string }> = {
  fr: {
    surtitre: "FAQ", titre: "Tes questions sur Folva", intro: "Les réponses courtes, avant de créer ton espace.",
    questions: [
      ["C’est quoi, Folva ?", "Un tableau personnel qui réunit tes cours, tes révisions, ton minuteur, tes tâches, tes notes et ta musique, sous forme de widgets, sur un seul écran. Zvi, l’assistant IA, agit dedans pour toi."],
      ["C’est gratuit ?", "L’offre Gratuit ne coûte rien et ne demande pas de carte bancaire : widgets de base, 1 cours dans le Cahier, flashcards et révisions du jour. Pro et Worker ajoutent l’IA et plus de cours."],
      ["Les abonnements payants sont ouverts ?", "Pas encore : ils ouvriront bientôt, aux prix de lancement affichés sur la page Tarifs. Aujourd’hui, rien n’est débité."],
      ["Que fait Zvi, exactement ?", "Tu lui écris une phrase, il agit sur tes widgets : il ajoute une tâche, lance ton minuteur, note un examen dans l’agenda, complète tes notes ou ouvre le bon cours. Il te dit toujours ce qu’il a fait. Zvi est inclus dans l’offre Worker."],
      ["Comment j’importe mes cours ?", "En PDF, depuis ton appareil ou depuis Google Drive, dans le Cahier. Tu les lis, tu en fais des flashcards et tu révises au bon moment."],
      ["Mes données sont privées ?", "Oui. Personne d’autre que toi ne voit ton tableau. Pas de publicité, pas de revente, aucun pistage. Tes données sont stockées dans l’Union européenne, et tu peux tout récupérer ou tout effacer."],
      ["Ça marche sur téléphone ?", "Oui, dans le navigateur. Tu peux aussi installer Folva sur ton écran d’accueil, comme une app."],
      ["Quelles applis se branchent à Folva ?", "Aujourd’hui Google Drive et Spotify, et Gmail en bêta pour quelques testeurs. Google Agenda, Outlook, ton emploi du temps et Notion sont en préparation : tout est sur la page À venir."],
    ],
    ctaTitre: "Ton quotidien, enfin au même endroit.", ctaTexte: "Crée ton espace : c’est gratuit, sans carte bancaire.",
    creer: "Créer mon espace", acceder: "Accéder à mon espace", tarifs: "Voir les tarifs",
  },
  en: {
    surtitre: "FAQ", titre: "Your questions about Folva", intro: "Quick answers before you create your space.",
    questions: [
      ["What is Folva?", "A personal board that brings your classes, study sessions, timer, tasks, notes and music together as widgets on one screen. Zvi, the AI assistant, works inside it for you."],
      ["Is it free?", "The Free plan costs nothing and needs no credit card: core widgets, 1 class in the Notebook, flashcards and daily review. Pro and Worker add AI and more classes."],
      ["Are paid plans open?", "Not yet: they open soon, at the launch prices shown on the Pricing page. Nothing is charged today."],
      ["What does Zvi actually do?", "You write one sentence and he works on your widgets: he adds a task, starts your timer, puts an exam in your calendar, expands your notes or opens the right class. He always tells you what he did. Zvi comes with the Worker plan."],
      ["How do I import my classes?", "As PDFs, from your device or Google Drive, into the Notebook. Read them, turn them into flashcards and review at the right time."],
      ["Is my data private?", "Yes. Nobody but you sees your board. No ads, no data selling, no tracking. Your data is stored in the European Union, and you can export or delete all of it."],
      ["Does it work on my phone?", "Yes, in the browser. You can also add Folva to your home screen, like an app."],
      ["Which apps connect to Folva?", "Today Google Drive and Spotify, plus Gmail in beta for a few testers. Google Calendar, Outlook, your class schedule and Notion are in progress: see the Coming soon page."],
    ],
    ctaTitre: "Your whole day, finally in one place.", ctaTexte: "Create your space: it’s free, no credit card needed.",
    creer: "Create my space", acceder: "Go to my space", tarifs: "See pricing",
  },
};

export default function Fin({ lang }: { lang: Langue }) {
  const t = TXT[lang];
  // Première moitié à gauche, seconde à droite : sur téléphone (une colonne), l'ordre reste celui de la liste.
  const moitie = Math.ceil(t.questions.length / 2), colonnes = [t.questions.slice(0, moitie), t.questions.slice(moitie)];
  return (
    <>
      <section className="fz-faq" aria-labelledby="fz-faq-titre">
        <div className="fz-faq-tete">
          <p>{t.surtitre}</p>
          <h2 id="fz-faq-titre">{t.titre}</h2>
          <span>{t.intro}</span>
        </div>
        <div className="fz-faq-cols">
          {colonnes.map((col, c) => (
            <div key={c}>
              {col.map(([q, r]) => (
                <details key={q} className="fz-faq-item">
                  <summary>{q}<i aria-hidden="true" /></summary>
                  <p>{r}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="fz-cta" aria-labelledby="fz-cta-titre">
        <h2 id="fz-cta-titre">{t.ctaTitre}</h2>
        <p>{t.ctaTexte}</p>
        <div className="fz-act">
          <AccountLink className="fz-btn" acceder={t.acceder}>{t.creer}</AccountLink>
          <Link className="fz-btn fz-btn-2" href="/tarifs">{t.tarifs}</Link>
        </div>
      </section>
    </>
  );
}
