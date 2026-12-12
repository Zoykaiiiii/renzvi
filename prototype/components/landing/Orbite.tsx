"use client";

// Fonctions à venir en orbite autour de Folva, d'après « Radial Orbital Timeline » (Jatin Yadav, 21st.dev, MIT),
// réécrit pour Folva : code source verrouillé sur 21st.dev. Pas de dates ni de jauge d'avancement (rien de promis) :
// seulement « En préparation » ou « À l'étude ». La rotation est une animation CSS (pas de rendu React à chaque image) ;
// un clic sur une fonction arrête la rotation et ouvre sa fiche, avec les fonctions liées.
import { useState } from "react";
import { CalendarDays, Sparkles, Store, Lightbulb, HeartPulse, ScanText, Blocks, NotebookPen, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/Bits";

export type Fonction = { id: string; titre: string; texte: string; statut: "prep" | "etude"; liens: string[] };
export type TextesOrbite = { prep: string; etude: string; liees: string; fermer: string; aide: string; liste: string };

const ICONES: Record<string, LucideIcon> = {
  agenda: CalendarDays, notion: NotebookPen, zvi: Sparkles, marketplace: Store,
  idees: Lightbulb, sante: HeartPulse, scans: ScanText, integrations: Blocks,
};

export default function Orbite({ fonctions, t }: { fonctions: Fonction[]; t: TextesOrbite }) {
  const [choix, setChoix] = useState<string | null>(null);
  const actif = fonctions.find((f) => f.id === choix);
  const n = fonctions.length;

  return (
    <div className="orb" data-pause={actif ? "" : undefined}>
      <div className="orb-scene">
        <div className="orb-anneau" aria-hidden="true" />
        <div className="orb-centre"><Logo className="orb-logo" /></div>
        <ul className="orb-tour" aria-label={t.liste}>
          {fonctions.map((f, i) => {
            const Icone = ICONES[f.id] ?? Sparkles;
            const lie = actif?.liens.includes(f.id);
            return (
              <li key={f.id} className="orb-place" style={{ ["--i" as string]: i, ["--n" as string]: n }}>
                <button type="button" className="orb-noeud" data-statut={f.statut}
                  data-actif={choix === f.id ? "" : undefined} data-lie={lie ? "" : undefined}
                  aria-pressed={choix === f.id} onClick={() => setChoix(choix === f.id ? null : f.id)}>
                  <span className="orb-pastille"><Icone aria-hidden="true" strokeWidth={1.6} /></span>
                  <span className="orb-nom">{f.titre}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="orb-fiche" aria-live="polite">
        {actif ? (
          <>
            <p className="orb-statut" data-statut={actif.statut}>{actif.statut === "prep" ? t.prep : t.etude}</p>
            <h2>{actif.titre}</h2>
            <p>{actif.texte}</p>
            {actif.liens.length > 0 && (
              <div className="orb-liees">
                <span>{t.liees}</span>
                {actif.liens.map((id) => {
                  const f = fonctions.find((x) => x.id === id);
                  return f && <button key={id} type="button" onClick={() => setChoix(id)}>{f.titre}</button>;
                })}
              </div>
            )}
            <button type="button" className="orb-fermer" onClick={() => setChoix(null)}>{t.fermer}</button>
          </>
        ) : <p className="orb-aide">{t.aide}</p>}
      </div>
    </div>
  );
}
