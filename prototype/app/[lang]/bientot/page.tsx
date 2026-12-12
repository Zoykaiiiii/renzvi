import type { Metadata } from "next";
import EnTete from "@/components/landing/EnTete";
import Orbite, { type Fonction, type TextesOrbite } from "@/components/landing/Orbite";
import { inter, mona } from "@/components/landing/polices";
import type { Langue } from "@/lib/langue";
import "../accueil.css";
import "./bientot.css";

// Page « À venir » : les prochaines fonctions de Folva, sans date (rien de promis).
// « En préparation » = en cours de construction ; « À l'étude » = idée retenue, pas commencée (IDEES.md, memoire.md).
const TXT: Record<Langue, { onglet: string; resume: string; titre: string; lead: string; orbite: TextesOrbite; fonctions: Fonction[]; note: string }> = {
  fr: {
    onglet: "À venir · Folva", resume: "Les prochaines fonctions de Folva.",
    titre: "Ce qui arrive sur Folva.", lead: "Folva grandit brique par brique. Voici ce qu’on prépare, sans date : on préfère te le montrer quand c’est prêt.",
    orbite: { prep: "En préparation", etude: "À l’étude", liees: "Lié à", fermer: "Fermer", aide: "Touche une fonction pour en savoir plus.", liste: "Fonctions à venir" },
    fonctions: [
      { id: "agenda", titre: "Agenda connecté", statut: "prep", liens: ["zvi", "integrations"], texte: "Tes rendez-vous Google Agenda et Outlook, et ton emploi du temps de cours, directement dans ton Agenda Folva." },
      { id: "notion", titre: "Notion", statut: "prep", liens: ["integrations"], texte: "Retrouve tes pages Notion à côté de tes cours et de tes tâches, sans changer d’appli." },
      { id: "zvi", titre: "Zvi proactif", statut: "etude", liens: ["agenda"], texte: "Zvi te propose le résumé de ta journée le matin et te signale une échéance qui approche. Tu choisis ce qu’il peut t’envoyer." },
      { id: "marketplace", titre: "Marketplace", statut: "etude", liens: ["idees"], texte: "Partage ta composition de widgets et récupère celles des autres : un mode révisions, un mode chill, prêts en un clic." },
      { id: "idees", titre: "Boîte à idées", statut: "etude", liens: ["marketplace"], texte: "Propose une fonction, vote pour celles des autres et suis où elles en sont." },
      { id: "sante", titre: "Sport et bien-être", statut: "etude", liens: ["zvi"], texte: "De nouveaux modes pour bouger et souffler entre deux révisions, sur le même tableau." },
      { id: "scans", titre: "Photos de cours", statut: "etude", liens: [], texte: "Importe une photo ou un PDF scanné de ton cours, et retrouve-le dans le Cahier comme un PDF classique." },
      { id: "integrations", titre: "Plus d’intégrations", statut: "etude", liens: ["agenda", "notion"], texte: "Google Classroom, Google Meet, Canva et Todoist, branchés à ton tableau." },
    ],
    note: "Rien n’est daté ni garanti : l’ordre peut changer selon vos retours.",
  },
  en: {
    onglet: "Coming soon · Folva", resume: "What's next for Folva.",
    titre: "What’s coming to Folva.", lead: "Folva grows one piece at a time. Here’s what we’re working on, with no dates: we’d rather show you when it’s ready.",
    orbite: { prep: "In progress", etude: "Exploring", liees: "Related", fermer: "Close", aide: "Tap a feature to learn more.", liste: "Upcoming features" },
    fonctions: [
      { id: "agenda", titre: "Connected calendar", statut: "prep", liens: ["zvi", "integrations"], texte: "Your Google Calendar and Outlook events, plus your class schedule, right in your Folva calendar." },
      { id: "notion", titre: "Notion", statut: "prep", liens: ["integrations"], texte: "Your Notion pages next to your classes and tasks, no app switching." },
      { id: "zvi", titre: "Proactive Zvi", statut: "etude", liens: ["agenda"], texte: "Zvi suggests a summary of your day in the morning and flags an upcoming deadline. You choose what he can send you." },
      { id: "marketplace", titre: "Marketplace", statut: "etude", liens: ["idees"], texte: "Share your widget setup and grab other people’s: a study mode, a chill mode, ready in one click." },
      { id: "idees", titre: "Idea box", statut: "etude", liens: ["marketplace"], texte: "Suggest a feature, vote on others and follow their progress." },
      { id: "sante", titre: "Fitness and wellness", statut: "etude", liens: ["zvi"], texte: "New modes to move and breathe between study sessions, on the same board." },
      { id: "scans", titre: "Class photos", statut: "etude", liens: [], texte: "Import a photo or a scanned PDF of your class and find it in the Notebook like any other PDF." },
      { id: "integrations", titre: "More integrations", statut: "etude", liens: ["agenda", "notion"], texte: "Google Classroom, Google Meet, Canva and Todoist, connected to your board." },
    ],
    note: "Nothing is dated or guaranteed: the order may change based on your feedback.",
  },
};

export async function generateMetadata({ params }: PageProps<"/[lang]/bientot">): Promise<Metadata> {
  const t = TXT[(await params).lang as Langue];
  return { title: t.onglet, description: t.resume };
}

export default async function BientotPage({ params }: PageProps<"/[lang]/bientot">) {
  const lang = (await params).lang as Langue, t = TXT[lang];
  return (
    <div className={`fz ${inter.variable} ${mona.variable}`}>
      <EnTete lang={lang} actif="bientot" />
      <main className="bt">
        <div className="bt-tete">
          <h1>{t.titre}</h1>
          <p>{t.lead}</p>
        </div>
        <Orbite fonctions={t.fonctions} t={t.orbite} />
        <p className="bt-note">{t.note}</p>
      </main>
    </div>
  );
}
