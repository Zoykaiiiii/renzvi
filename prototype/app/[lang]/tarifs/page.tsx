import type { Metadata } from "next";
import { PricingSection, type PricingPlan } from "@/components/ui/pricing";
import EnTete from "@/components/landing/EnTete";
import Comparaison from "@/components/landing/Comparaison";
import { inter, mona } from "@/components/landing/polices";
import "../accueil.css";
import "./pricing.css";


import type { Langue } from "@/lib/langue";

// Textes de /tarifs en français et en anglais (langue choisie par proxy.ts d'après le navigateur). Prix TTC, en euros dans les deux langues.
const TXT = {
  fr: {
    titreOnglet: "Tarifs · Folva", resume: "Découvre les offres Gratuit, Pro et Worker de Folva.",
    titre: "Choisis ton offre",
    description: "Prix de lancement, TTC.\nLes abonnements payants ouvriront bientôt : rien n’est débité aujourd’hui.",
    mois: "mois", creer: "Créer mon espace", commencer: "Commencer gratuitement", gratuit: "Gratuit",
    descGratuit: "Organise ton quotidien.", descPro: "Révise tes cours avec l’IA.", descWorker: "Pour les gros volumes de cours.",
    fGratuit: ["Minuteur, tâches, notes et habitudes", "Cahier, flashcards et révisions du jour", "Pages, modes et fonds d’écran"],
    fPro: ["Tout le plan Gratuit", "Cartes, quiz et résumés à partir de tes cours", "Schémas et espace Study", "Polices perso et fond d’écran en vidéo"],
    fWorker: ["Tout le plan Pro", "Zvi, l’assistant de ton tableau", "4 fois plus de crédits IA que Pro", "PDF jusqu’à 300 pages"],
    locale: "fr-FR",
  },
  en: {
    titreOnglet: "Pricing · Folva", resume: "See Folva's Free, Pro and Worker plans.",
    titre: "Choose your plan",
    description: "Launch prices, tax included.\nPaid plans open soon: nothing is charged today.",
    mois: "month", creer: "Create my space", commencer: "Start for free", gratuit: "Free",
    descGratuit: "Organize your day.", descPro: "Study your classes with AI.", descWorker: "For heavy course loads.",
    fGratuit: ["Timer, tasks, notes and habits", "Notebook, flashcards and daily review", "Pages, modes and wallpapers"],
    fPro: ["Everything in Free", "Flashcards, quizzes and summaries from your classes", "Diagrams and Study space", "Custom fonts and video wallpaper"],
    fWorker: ["Everything in Pro", "Zvi, your board's assistant", "4x more AI credits than Pro", "PDFs up to 300 pages"],
    locale: "en-US",
  },
} satisfies Record<Langue, unknown>;

export async function generateMetadata({ params }: PageProps<"/[lang]/tarifs">): Promise<Metadata> {
  const t = TXT[(await params).lang as Langue];
  return { title: t.titreOnglet, description: t.resume };
}

const offres = (t: (typeof TXT)["fr"]): PricingPlan[] => [
  {
    name: t.gratuit,
    price: "0",
    yearlyPrice: "0",
    period: t.mois,
    description: t.descGratuit,
    features: t.fGratuit,
    buttonText: t.creer,
    href: "/login.html",
  },
  {
    name: "Pro",
    price: "7.99",
    yearlyPrice: "6.39",
    annualTotal: "76.70",
    period: t.mois,
    description: t.descPro,
    features: t.fPro,
    buttonText: t.commencer,
    href: "/login.html",
    isPopular: true,
  },
  {
    name: "Worker",
    price: "14.99",
    yearlyPrice: "11.99",
    annualTotal: "143.90",
    period: t.mois,
    description: t.descWorker,
    features: t.fWorker,
    buttonText: t.commencer,
    href: "/login.html",
  },
];

// Même habillage que l'accueil (barre du haut, polices, couleurs) ; sous les cartes, le tableau de comparaison.
export default async function TarifsPage({ params }: PageProps<"/[lang]/tarifs">) {
  const lang = (await params).lang as Langue, t = TXT[lang];
  return (
    <div className={`fz ${inter.variable} ${mona.variable}`}>
      <EnTete lang={lang} actif="tarifs" />
      <main className="pricing-reference text-foreground">
        <PricingSection
          plans={offres(t)}
          title={t.titre}
          description={t.description}
          currency="EUR"
          locale={t.locale}
        />
        <Comparaison lang={lang} />
      </main>
    </div>
  );
}
