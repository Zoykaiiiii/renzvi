import { contexteZvi, intentionZvi, LECTURES, lireZvi, normalZvi, type DonneesZvi, type Lecture } from './lectures-zvi.ts';
import type { Demande } from './fournisseur.ts';
import type { ActionZvi } from './outils-zvi.ts';
import { objetValide, planValide, retrouver, SortieInvalide, valider } from './valider.ts';

type Passages = { cours: string; titre: string; chapitre: string; passages: {page:number; offset:number; texte:string}[] };
type Texte = { texte: string; actions: ActionZvi[]; action: ActionZvi | null; question?: string; reprise?: boolean };
const reponse = (texte: string, actions: ActionZvi[] = []) => ({ texte, actions, action: null });
const garder = (plan: ActionZvi[], predicat: (a: ActionZvi) => boolean) => {
  const indexes = new Map<number,number>();
  return plan.flatMap((a,i) => {
    if (!predicat(a) || a.apres !== undefined && !indexes.has(a.apres) && !LECTURES.has(plan[a.apres]?.type)) return [];
    const {apres, ...outil} = a;
    indexes.set(i,indexes.size);
    return [{...outil,...(apres !== undefined && indexes.has(apres) && {apres:indexes.get(apres)})} as ActionZvi];
  });
};

export async function tourZvi(demande: Demande, travail: string, donnees: DonneesZvi, signal: AbortSignal,
  generer: (d: Demande) => Promise<unknown>) {
  const contexte = contexteZvi(demande.contexte);
  const intent = intentionZvi(demande.texte, contexte);
  const texteNormal = normalZvi(demande.texte);
  const compte = /\b(?:compte (?:a )?r[ea]m?bours?|decompte)\b/.test(texteNormal);
  const notes = /\bnotes?\b/.test(texteNormal);
  const notesDestination = /\b(?:dans|a|vers) (?:le widget |mes |les |ma )?notes?\b/.test(texteNormal);
  const restant = texteNormal.replace(intent.demandeNote ?? '', '').replace(intent.cartes ? /\b(?:et|puis)\s+(?:ajoute|enregistre|sauvegarde)[- ]les\b/ : /^$/, '');
  const mixte = /\b(?:et|puis)\s+(?:cree|ajoute|lance|ouvre|mets|programme)\b/.test(restant);
  let plan: Texte | undefined;
  if (!intent.lectures.length || mixte) {
    plan = planValide(await generer(demande));
    if (!notes && !intent.synthese && !demande.historique?.some(m => m.role === 'user' && /\bnotes?\b/i.test(m.content))) {
      plan.actions = garder(plan.actions, a => a.type !== 'notes_lire');
    }
    if (compte && !notesDestination) {
      plan.actions = garder(plan.actions, a => a.type === 'notes_lire' ? notes : !/^notes?_/.test(a.type) && a.type !== 'note');
      if (plan.action?.type === 'note') plan.action = null;
    }
  }
  const lectures = [...intent.lectures, ...(plan?.actions.filter(a => LECTURES.has(a.type) && !intent.lectures.some(l => l.type === a.type)) ?? [])];
  if (!lectures.length) return plan!;
  const listeBrute = /^(?:lis|liste|affiche) mes (notes|taches)[.!?]?$/i.exec(texteNormal)?.[1];
  if (!intent.lectures.length && listeBrute && lectures.length === 1 && lectures[0].type === listeBrute + '_lire'
      && !lectures[0].cible && !lectures[0].perimetre) return plan!;

  const demandes = new Map(lectures.map(a => [a.type, a]));
  const resultats = await Promise.all([...demandes.values()].slice(0,3).map(async (action): Promise<Lecture> => {
    try { return await lireZvi(donnees, action, contexte, signal); }
    catch (e) {
      if (signal.aborted) throw e;
      return { outil:action.type, portee:action.type === 'notes_lire' ? 'tes notes' :
        action.type === 'revisions_lire' ? 'tes révisions' : action.type.startsWith('taches_') ? 'tes tâches et échéances' : 'ton chapitre', etat:'erreur' };
    }
  }));
  const traces = resultats.map(({outil,portee,etat,partiel}) => ({outil,portee,etat,...(partiel && {partiel})}));
  const avis = resultats.filter(r => r.etat !== 'ok').map(r => {
    if (r.etat === 'vide') return r.outil === 'revisions_lire' ? 'Tu n’as aucune carte planifiée à revoir aujourd’hui.' :
      r.outil === 'taches_aujourdhui' ? 'Tu n’as aucune tâche prévue aujourd’hui ni échéance à venir dans les sept jours.' :
      `Je n’ai trouvé aucun contenu dans ce périmètre (${r.portee}).`;
    if (r.etat === 'erreur') return `Je n’ai pas pu lire ce contenu (${r.portee}). Réessaie dans un instant.`;
    if (r.choix?.length) return 'Quelle note veux-tu que je lise ?\n' + r.choix.map(s => '• ' + s).join('\n');
    if (r.outil === 'notes_lire') return 'Ouvre le chapitre du Cahier ou indique quelle note tu veux que je lise.';
    return r.outil === 'passage_lire' ? 'Sélectionne le passage dans le Cahier ou donne-moi un extrait exact.' : 'Ouvre le chapitre dans le Cahier.';
  });
  const lus = resultats.filter(r => r.etat === 'ok');
  const actions = plan && (!intent.lectures.length || mixte)
    ? garder(plan.actions, a => {
      const dependance = a.apres === undefined ? undefined : plan.actions[a.apres]?.type;
      return !LECTURES.has(a.type) && !(intent.notesAction && /^notes?_/.test(a.type)) &&
        (!dependance || !LECTURES.has(dependance) || lus.some(r => r.outil === dependance));
    }) : [];
  if (!lus.length) return { ...reponse(avis.join('\n\n'), actions), synthese:true, lectures:traces };

  let texte = '';
  let cartes: Awaited<ReturnType<typeof cartesDuPassage>> = [];
  if (lus.length === 1 && lus[0].outil === 'taches_aujourdhui') texte = programme(lus[0].contenu);
  else {
    const lecturesModele = resultats.map(({outil,portee,etat,contenu,partiel}) => ({outil,portee,etat,contenu,partiel}));
    const finale = objetValide(await generer({...demande, lectures:lecturesModele, cartes:intent.cartes || undefined}));
    texte = typeof finale.texte === 'string' ? finale.texte.trim().slice(0,4000) : '';
    if (!texte && !intent.cartes) throw new SortieInvalide('synthèse absente');
    const source = lus.find(r => r.outil === 'passage_lire')?.contenu as Passages | undefined;
    if (source && intent.cartes) {
      cartes = await cartesDuPassage(finale, source, intent.cartes, travail);
      if (!cartes.length) throw new SortieInvalide('aucune flashcard valide');
      texte = cartes.map((carte,i) => `${i+1}. ${carte.front}\n   ${carte.back}`).join('\n\n');
      const compte = `${cartes.length} carte${cartes.length > 1 ? 's' : ''}`;
      texte = (cartes.length < intent.cartes ? `${compte} préparées sur ${intent.cartes} demandées.\n\n` : '') + texte;
      if (intent.enregistrer) {
        let sauve = false;
        for (let essai = 0; essai < 2 && !sauve && !signal.aborted; essai++) {
          try { await donnees.cartes(cartes,signal); sauve = true; } catch { /* mêmes identifiants à la relance */ }
        }
        texte += sauve ? `\n\n${compte} enregistrées dans « ${source.titre.slice(0,60)} ».`
          : '\n\nLes cartes sont préparées. L’enregistrement n’a pas pu être confirmé.';
        if (!sauve) cartes = [];
      } else cartes = [];
    }
  }
  const portees = lus.map(r=>r.portee);
  const partiel = lus.some(r=>r.partiel);
  if (intent.synthese || partiel) texte = `${texte}\n\nSource : ${portees.join(', ')}${partiel ? ' (lecture partielle, limite atteinte)' : ''}.`;
  const note = lus.find(l => l.outil === 'notes_lire');
  if (intent.notesAction && note) {
    if (intent.remplacer) {
      if (note.partiel) texte += '\n\nLa note a été lue en partie. Son texte est conservé.';
      else if (note.note?.extrait) actions.push({type:'note_reecrire', cible:note.note.id, extrait:note.note.extrait,
        texte, perimetre:note.note.id === 'widget' ? 'widget' : 'cahier'});
      else texte += '\n\nQuelle note veux-tu remplacer par ce résumé ?';
    } else if (note.portee === 'Widget Notes') actions.push({type:'notes_ajouter', texte});
    else if (note.noteChapitre) actions.push({type:'note_reecrire', perimetre:'cahier', cible:note.noteChapitre, ajouter:true, texte});
  }
  return { ...reponse([texte, ...avis].filter(Boolean).join('\n\n'),actions), synthese:true, lectures:traces,
    cartesEnregistrees: intent.enregistrer ? cartes.length : 0 };
}

function programme(contenu: unknown) {
  const c = contenu as Record<string, {titre:string;date:string|null}[]>;
  const lignes = (titre:string, valeurs: {titre:string;date:string|null}[]) =>
    valeurs.length ? titre + '\n' + valeurs.map(x => '• ' + x.titre + (x.date ? ' · ' + x.date : '')).join('\n') : '';
  return [lignes('Prévues aujourd’hui', c.aujourd_hui) || 'Tu n’as aucune tâche prévue aujourd’hui.',
    lignes('En retard', c.retards), lignes('Sans date', c.sans_date), lignes('Compte à rebours', c.compte)].filter(Boolean).join('\n\n').slice(0,4000);
}

async function cartesDuPassage(sortie: Record<string,unknown>, source: Passages, nombre: number, travail: string) {
  const nettoye = valider('cartes', sortie, '') as {cartes:{question:string;reponse:string}[]};
  const brutes = sortie.cartes as Record<string,unknown>[];
  const seen = new Set<string>();
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zvi-cartes:' + travail)));
  const cle = Array.from(bytes.slice(0,15), b => b.toString(16).padStart(2,'0')).join('');
  return nettoye.cartes.slice(0,nombre).flatMap((c,i) => {
    const question = c.question.toLowerCase();
    if (seen.has(question)) return [];
    seen.add(question);
    const citation = brutes.find(b => typeof b?.question === 'string' && b.question.trim().replace(/\s+/g,' ').slice(0,300) === c.question)?.citation;
    const liaison = source.passages.flatMap(p => {
      const r = retrouver(p.texte,citation);
      return r ? [{course_id:source.cours,src_page:p.page,src_offset:p.offset+r.debut,src_length:r.longueur}] : [];
    })[0];
    if (!liaison) return [];
    const hex = cle + i.toString(16).padStart(2,'0');
    const id = [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    return [{id,kind:'qa',deck:source.titre.slice(0,60) || 'Cahier',front:c.question,back:c.reponse,...liaison}];
  });
}
