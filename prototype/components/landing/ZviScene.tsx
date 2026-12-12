"use client";

// Dernière partie de l'accueil (12 déc. 2026, d'après l'artefact « Folva — partie Zvi ») :
// 1. « Ton assistant IA. » se remplit au défilement, puis Zvi monte et se présente (pistes A et B de l'artefact) ; 2. démo façon keynote (démo 3 de l'artefact) :
// une demande géante s'écrit à gauche, Zvi répond, le widget concerné change en grand à droite ; 3. ce que Zvi sait faire (uniquement des actions réelles, cf. outils-zvi.ts).
import { useEffect, useRef, useState } from "react";
import type { Langue } from "@/lib/langue";
import "./zvi-scene.css";

// Textes en français et en anglais (la page passe la langue choisie par proxy.ts d'après le navigateur).
const TXT = {
  fr: {
    titre: "Ton assistant IA.", bonjour: "Bonjour. Moi, c’est Zvi.", dans: "Ton assistant dans Folva.", zvi: "Zvi, l’assistant de Folva",
    demandes: [
      "Ajoute « Relire le chapitre 4 » à mes tâches pour demain",
      "Lance 25 minutes de focus",
      "Ajoute mon partiel de droit vendredi à 9 h",
      "Résume le chapitre 4 dans mes notes",
    ],
    reponses: ["C’est noté pour demain.", "C’est parti, 25 minutes.", "Ajouté à ton agenda, vendredi 9 h.", "Voilà, l’essentiel est dans tes notes."],
    widgets: ["Tâches", "Minuteur focus", "Agenda", "Notes"],
    taches: ["Envoyer le dossier de stage", "Réviser les flashcards de droit", "Relire le chapitre 4"], auj: "Auj.", demain: "Demain",
    jeu: "Jeu.", ven: "Ven.", cours: "Cours de droit des contrats", partiel: "Partiel de droit",
    aFaire: (n: number) => `${n} à faire`, enCours: "En cours", pret: "Prêt", semaine: "Cette semaine", notes: (n: number) => `${n} note`,
    tuDemandes: "Tu demandes", reflechit: "Zvi réfléchit", essentiel: "Chapitre 4 — l’essentiel", vide: "Aucune note pour l’instant.",
    lire: "Lire la démo", pause: "Pause", lecture: "Lecture", aller: (n: number) => `Aller à la demande ${n}`,
    capTitre: "Ce que Zvi fait pour toi.", capTexte: "Une phrase suffit. Zvi agit sur tes widgets, et te dit toujours ce qu’il a fait.",
    capacites: [
      ["Tâches", "Il ajoute, coche, modifie et date tes tâches. « Qu’est-ce que j’ai aujourd’hui ? » suffit."],
      ["Focus", "Il lance, met en pause ou arrête ton minuteur de concentration, sans que tu lâches ton cours."],
      ["Agenda et comptes à rebours", "Il note tes cours, tes partiels et tes rendez-vous, et compte les jours jusqu’à l’examen."],
      ["Notes", "Il crée, complète et réécrit tes notes, et y range ses réponses quand tu le lui demandes."],
      ["Cours et révisions", "Il ouvre le bon cours au bon chapitre, lit un passage avec toi et fait le point sur tes révisions."],
      ["Ton tableau", "Il ajoute, déplace, agrandit ou retire tes widgets, et change de page pour toi."],
    ],
    mails: "Mails : Zvi lit et envoie tes mails Gmail, en bêta pour quelques testeurs.",
  },
  en: {
    titre: "Your AI assistant.", bonjour: "Hi. I’m Zvi.", dans: "Your assistant in Folva.", zvi: "Zvi, the Folva assistant",
    demandes: [
      "Add “Reread chapter 4” to my tasks for tomorrow",
      "Start 25 minutes of focus",
      "Add my law midterm Friday at 9 am",
      "Summarize chapter 4 in my notes",
    ],
    reponses: ["Got it, it’s on for tomorrow.", "Here we go, 25 minutes.", "Added to your calendar, Friday 9 am.", "Done, the key points are in your notes."],
    widgets: ["Tasks", "Focus timer", "Calendar", "Notes"],
    taches: ["Send the internship application", "Review law flashcards", "Reread chapter 4"], auj: "Today", demain: "Tomorrow",
    jeu: "Thu", ven: "Fri", cours: "Contract law class", partiel: "Law midterm",
    aFaire: (n: number) => `${n} to do`, enCours: "Running", pret: "Ready", semaine: "This week", notes: (n: number) => `${n} note${n === 1 ? "" : "s"}`,
    tuDemandes: "You ask", reflechit: "Zvi is thinking", essentiel: "Chapter 4 — key points", vide: "No notes yet.",
    lire: "Play the demo", pause: "Pause", lecture: "Play", aller: (n: number) => `Go to request ${n}`,
    capTitre: "What Zvi does for you.", capTexte: "One sentence is enough. Zvi works on your widgets and always tells you what he did.",
    capacites: [
      ["Tasks", "He adds, checks off, edits and schedules your tasks. “What do I have today?” is all it takes."],
      ["Focus", "He starts, pauses or stops your focus timer, so you never leave your class notes."],
      ["Calendar and countdowns", "He adds your classes, exams and appointments, and counts the days until the exam."],
      ["Notes", "He creates, expands and rewrites your notes, and saves his answers there when you ask."],
      ["Classes and review", "He opens the right class at the right chapter, reads a passage with you and checks where your review stands."],
      ["Your board", "He adds, moves, resizes or removes your widgets, and switches pages for you."],
    ],
    mails: "Email: Zvi reads and sends your Gmail messages, in beta for a few testers.",
  },
} satisfies Record<Langue, unknown>;
type Textes = (typeof TXT)["fr"];
const DUREE = 6500; // une demande : frappe 0-2 s, réflexion 2,2-3 s, action 3-6 s, sortie 6-6,5 s
const FOCUS = 1500;
const VITESSE = 1.6; // la démo tourne 1,6 fois plus vite que les temps ci-dessus (≈ 4 s par demande)

function Visage({ className }: { className: string }) {
  return <span className={className}><i className="zs-oeil" style={{ left: "32.1%" }} /><i className="zs-oeil" style={{ left: "62.5%" }} /></span>;
}

// Icônes des 6 capacités, dans l'ordre de TXT.capacites.
const ICONES = [
  <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 12.2l2.4 2.3 4.6-5" /></>,
  <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" /></>,
  <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  <><path d="M6 3.5h9l3.5 3.5v13.5H6z" /><path d="M9 11h6M9 15h4" /></>,
  <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></>,
  <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><path d="M17 14v6M14 17h6" /></>,
];

// Intro (piste A + fin de la piste B) : la scène reste collée pendant 320 % de hauteur d'écran.
// « Ton assistant IA. » se remplit lettre à lettre, s'efface vers le haut, Zvi monte du bas jusqu'au centre,
// ouvre les yeux, puis « Bonjour. Moi, c'est Zvi. ».
function IntroZvi({ t }: { t: Textes }) {
  const TITRE = t.titre;
  const bloc = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [vu, setVu] = useState(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setVu(true); setP(1); return; }
    let image = 0;
    const maj = () => {
      image = 0;
      const r = bloc.current?.getBoundingClientRect();
      if (r) setP(Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))));
    };
    const demander = () => { if (!image) image = requestAnimationFrame(maj); };
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVu(true); o.disconnect(); } }, { threshold: 0.2 });
    if (bloc.current) o.observe(bloc.current);
    maj();
    addEventListener("scroll", demander, { passive: true });
    addEventListener("resize", demander);
    return () => { o.disconnect(); cancelAnimationFrame(image); removeEventListener("scroll", demander); removeEventListener("resize", demander); };
  }, []);

  const c = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const e = (t: number) => 1 - Math.pow(1 - t, 3);
  const f = c(p, 0, 0.34) * TITRE.length, q = e(c(p, 0.38, 0.7)), r = e(c(p, 0.72, 0.84));
  const oeil = { transform: `scaleY(${(0.06 + 0.94 * r).toFixed(3)})` };

  return (
    <div ref={bloc} className={"zs-intro" + (vu ? " vu" : "")}>
      <div className="zs-scene">
        <div className="zs-groupe">
          <h2 id="fz-s4-titre" className="zs-titre" aria-label={TITRE}
            style={{ opacity: 1 - c(q, 0.25, 0.9), transform: `translate(-50%, calc(-50% - ${(q * 30).toFixed(2)}svh)) scale(${(1 - 0.3 * q).toFixed(3)})` }}>
            {TITRE.split("").map((l, i) => {
              const v = Math.round(44 + 211 * Math.min(1, Math.max(0, f - i)));
              return <span key={i} aria-hidden="true" style={{ color: `rgb(${v} ${v} ${v})` }}>{l}</span>;
            })}
          </h2>
          <span className="zs-zvi" role="img" aria-label={t.zvi}
            style={{ opacity: Math.min(1, q * 2), transform: `translateY(${((1 - q) * 70).toFixed(2)}svh) scale(${(0.82 + 0.18 * q).toFixed(3)})` }}>
            <i className="zs-oeil" style={{ left: "32.1%", ...oeil }} />
            <i className="zs-oeil" style={{ left: "62.5%", ...oeil }} />
          </span>
        </div>
        <div className="zs-legende" style={{ opacity: c(p, 0.8, 0.95) }}>
          <p>{t.bonjour}</p>
          <span>{t.dans}</span>
        </div>
      </div>
    </div>
  );
}

export default function ZviScene({ lang }: { lang: Langue }) {
  const t_ = TXT[lang], DEMANDES = t_.demandes, REPONSES = t_.reponses, WIDGETS = t_.widgets;
  const demo = useRef<HTMLDivElement>(null);
  const [T, setT] = useState(0);
  const [lecture, setLecture] = useState(false);
  const [lance, setLance] = useState(false);

  // La démo démarre quand le cadre est bien visible. Mouvement réduit : pas de lecture auto, demande 1 déjà faite.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(3200); return; }
    const el = demo.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLance(true); setLecture(true); o.disconnect(); } }, { threshold: 0.45 });
    o.observe(el);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    if (!lecture) return;
    let avant = performance.now(), image = requestAnimationFrame(function pas(maintenant) {
      // Le premier horodatage de requestAnimationFrame peut précéder performance.now() : jamais de pas négatif.
      // Pas calculé ici : React lit l'updater plus tard, quand avant a déjà bougé.
      const pas_ = VITESSE * Math.max(0, maintenant - avant);
      avant = maintenant;
      setT((x) => (x + pas_) % (4 * DUREE));
      image = requestAnimationFrame(pas);
    });
    return () => cancelAnimationFrame(image);
  }, [lecture]);

  const i = Math.floor(T / DUREE), t = T % DUREE;
  const c = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const apres = t >= 3000, action = apres && t < 6000, frappe = lance && t < 2000;
  const n = frappe ? Math.floor(DEMANDES[i].length * Math.min(1, t / 1900)) : DEMANDES[i].length;
  const entree = lance ? c(t, 0, 500) : 1, sortie = c(t, 6000, 6500), op = Math.min(entree, 1 - sortie);
  const sec = i === 1 && apres ? Math.max(0, FOCUS - Math.floor((t - 3000) / 1000)) : FOCUS;

  const taches = [
    { texte: t_.taches[0], quand: "", fait: true, neuf: false },
    { texte: t_.taches[1], quand: t_.auj, fait: false, neuf: false },
    ...(i === 0 && apres ? [{ texte: t_.taches[2], quand: t_.demain, fait: false, neuf: true }] : []),
  ];
  const evenements = [
    { jour: t_.jeu, heure: "10:00", titre: t_.cours, neuf: false },
    ...(i === 2 && apres ? [{ jour: t_.ven, heure: "09:00", titre: t_.partiel, neuf: true }] : []),
  ];
  const info = [t_.aFaire(taches.filter((x) => !x.fait).length), apres ? t_.enCours : t_.pret, t_.semaine, t_.notes(apres ? 1 : 0)][i];
  const aller = (j: number) => { setLance(true); setLecture(true); setT(j * DUREE); };
  const basculer = () => { if (!lance) { aller(0); return; } setLecture((x) => !x); };

  return (
    <section className="fz-s4" aria-labelledby="fz-s4-titre">
      <IntroZvi t={t_} />

      <div ref={demo} className="zs-demo">
        <div className="zs-barres" aria-hidden="true">
          {DEMANDES.map((d, j) => <span key={d}><i style={{ width: `${j < i ? 100 : j > i ? 0 : (t / DUREE) * 100}%` }} /></span>)}
        </div>

        <div className="zs-keynote">
          <div className="zs-gauche">
            <p className="zs-numero">{String(i + 1).padStart(2, "0")} / 04 · {t_.tuDemandes}</p>
            <p className="zs-demande" style={{ opacity: op }}>{DEMANDES[i].slice(0, n)}{frappe && <i className="zs-curseur" />}</p>
            <div className="zs-reponse" aria-live="polite">
              <Visage className="zs-avatar" />
              {t >= 2200 && t < 3000 && lance && <span className="zs-points" aria-label={t_.reflechit}><i /><i /><i /></span>}
              {(action || !lance) && <p key={i} className="zs-pop">{REPONSES[i]}</p>}
            </div>
          </div>

          <div className={"zs-carte" + (action ? " zs-hl" : "")} style={{ opacity: op, transform: `translateY(${((1 - entree) * 40 - sortie * 40).toFixed(1)}px)` }}>
            <div className="zs-carte-tete"><b>{WIDGETS[i]}</b><span>{info}</span></div>
            {i === 0 && taches.map((x) => (
              <div key={x.texte} className={"zs-ligne" + (x.fait ? " zs-fait" : "") + (x.neuf ? " zs-neuf" : "")}>
                <span className="zs-case" /><span className="zs-l-texte">{x.texte}</span><span className="zs-quand">{x.quand}</span>
              </div>
            ))}
            {i === 1 && (
              <div className="zs-minuteur">
                <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle cx="50" cy="50" r="44" style={{ strokeDashoffset: 276.5 * (1 - sec / FOCUS) }} /></svg>
                <span>{String(Math.floor(sec / 60)).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}</span>
              </div>
            )}
            {i === 2 && evenements.map((x) => (
              <div key={x.titre} className={"zs-ligne" + (x.neuf ? " zs-neuf" : "")}>
                <span className="zs-heure"><small>{x.jour}</small><b>{x.heure}</b></span><span className="zs-trait" /><span className="zs-l-texte">{x.titre}</span>
              </div>
            ))}
            {i === 3 && (apres
              ? <div className="zs-note zs-neuf"><b>{t_.essentiel}</b><i style={{ width: "94%" }} /><i style={{ width: "80%" }} /><i style={{ width: "88%" }} /><i style={{ width: "70%" }} /><i style={{ width: "52%" }} /></div>
              : <p className="zs-vide">{t_.vide}</p>)}
          </div>
        </div>

        <div className="zs-commandes">
          <button type="button" className="zs-lecture" onClick={basculer}>{!lance ? t_.lire : lecture ? t_.pause : t_.lecture}</button>
          {DEMANDES.map((d, j) => (
            <button key={d} type="button" className="zs-chap" aria-label={t_.aller(j + 1)} aria-current={i === j || undefined} onClick={() => aller(j)}><span /></button>
          ))}
        </div>
      </div>

      <div className="zs-capacites">
        <div className="zs-cap-tete">
          <h2>{t_.capTitre}</h2>
          <p>{t_.capTexte}</p>
        </div>
        <ul className="zs-cartes">
          {t_.capacites.map(([titre, texte], k) => (
            <li key={titre}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONES[k]}</svg>
              <h3>{titre}</h3>
              <p>{texte}</p>
            </li>
          ))}
        </ul>
        <p className="zs-mails">{t_.mails}</p>
      </div>
    </section>
  );
}
