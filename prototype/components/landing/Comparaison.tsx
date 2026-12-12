import type { Langue } from "@/lib/langue";

// Tableau « Comparer les offres » sous les cartes de /tarifs. Uniquement ce que les offres annoncent déjà
// (PLANS de site/dashboard.html, CAHIER_LIMITS de site/study/cahier.js) : rien d'inventé.
// true = inclus, false = non inclus, texte = valeur.
type Ligne = [string, boolean | string, boolean | string, boolean | string];
type Groupe = { titre: string; lignes: Ligne[] };

const TXT: Record<Langue, { titre: string; offre: string; offres: [string, string, string]; prix: [string, string, string]; mois: string; inclus: string; non: string; groupes: Groupe[]; note: string }> = {
  fr: {
    titre: "Comparer les offres", offre: "Offre", offres: ["Gratuit", "Pro", "Worker"], prix: ["0 €", "7,99 €", "14,99 €"], mois: "/ mois",
    inclus: "Inclus", non: "Non inclus",
    groupes: [
      { titre: "Ton tableau", lignes: [
        ["Widgets de base : minuteur, tâches, notes, habitudes", true, true, true],
        ["Modes, pages et fonds d’écran", true, true, true],
        ["Fond d’écran en vidéo", false, true, true],
        ["Tes propres polices", false, true, true],
        ["Dictée et widgets Chill", false, true, true],
      ] },
      { titre: "Study", lignes: [
        ["Cours dans le Cahier", "1", "10", "Illimités"],
        ["Flashcards et révisions du jour", true, true, true],
        ["Quiz, Schémas et Mon espace Study", false, true, true],
      ] },
      { titre: "IA", lignes: [
        ["IA sur tes cours : cartes, quiz et résumés", false, true, true],
        ["Quantité d’IA", false, "Standard", "4 fois Pro"],
        ["Pages par PDF pour l’IA", false, "60", "300"],
        ["Zvi, l’assistant de ton tableau", false, false, true],
      ] },
    ],
    note: "Prix de lancement, TTC. Les abonnements payants ouvriront bientôt : rien n’est débité aujourd’hui.",
  },
  en: {
    titre: "Compare plans", offre: "Plan", offres: ["Free", "Pro", "Worker"], prix: ["€0", "€7.99", "€14.99"], mois: "/ month",
    inclus: "Included", non: "Not included",
    groupes: [
      { titre: "Your board", lignes: [
        ["Core widgets: timer, tasks, notes, habits", true, true, true],
        ["Modes, pages and wallpapers", true, true, true],
        ["Video wallpaper", false, true, true],
        ["Your own fonts", false, true, true],
        ["Dictation and Chill widgets", false, true, true],
      ] },
      { titre: "Study", lignes: [
        ["Classes in the Notebook", "1", "10", "Unlimited"],
        ["Flashcards and daily review", true, true, true],
        ["Quizzes, Diagrams and My Study space", false, true, true],
      ] },
      { titre: "AI", lignes: [
        ["AI on your classes: flashcards, quizzes and summaries", false, true, true],
        ["Amount of AI", false, "Standard", "4x Pro"],
        ["Pages per PDF for AI", false, "60", "300"],
        ["Zvi, your board's assistant", false, false, true],
      ] },
    ],
    note: "Launch prices, tax included. Paid plans open soon: nothing is charged today.",
  },
};

function Case({ v, t }: { v: boolean | string; t: (typeof TXT)["fr"] }) {
  if (typeof v === "string") return <td>{v}</td>;
  return <td>{v
    ? <svg className="cmp-oui" viewBox="0 0 24 24" role="img" aria-label={t.inclus}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    : <span className="cmp-non" role="img" aria-label={t.non}>—</span>}</td>;
}

export default function Comparaison({ lang }: { lang: Langue }) {
  const t = TXT[lang];
  return (
    <section className="cmp" aria-labelledby="cmp-titre">
      <h2 id="cmp-titre">{t.titre}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col"><span className="fz-masque">{t.offre}</span></th>
            {t.offres.map((o, i) => <th key={o} scope="col"><b>{o}</b><span>{t.prix[i]} <small>{t.mois}</small></span></th>)}
          </tr>
        </thead>
        {t.groupes.map((g) => (
          <tbody key={g.titre}>
            <tr className="cmp-groupe"><th scope="colgroup" colSpan={4}>{g.titre}</th></tr>
            {g.lignes.map(([nom, ...v]) => (
              <tr key={nom}><th scope="row">{nom}</th>{v.map((x, i) => <Case key={i} v={x} t={t} />)}</tr>
            ))}
          </tbody>
        ))}
      </table>
      <p className="cmp-note">{t.note}</p>
    </section>
  );
}
