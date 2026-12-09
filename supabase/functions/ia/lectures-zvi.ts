import type { ActionZvi } from './outils-zvi.ts';

const LIMITE = 16000;
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
export const normalZvi = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/’/g, "'");
export const LECTURES = new Set(['notes_lire', 'chapitre_lire', 'passage_lire', 'revisions_lire', 'taches_lire', 'taches_aujourdhui']);
export type Lecture = { outil: string; portee: string; etat: 'ok' | 'vide' | 'erreur' | 'precision'; contenu?: unknown; partiel?: boolean; choix?: string[];
  note?: { id: string; extrait?: string }; noteChapitre?: string };
type Contexte = { cours?: string; chapitre?: string; selection?: { page: number; pos: number; length: number }; note?: [number, number]; fuseau?: string; jour?: string };
type Ligne = Record<string, unknown>;
export type DonneesZvi = {
  lignes(table: string, params: Record<string, string>, signal: AbortSignal): Promise<Ligne[]>;
  texte(cours: string, signal: AbortSignal): Promise<string[]>;
  cartes(rows: Ligne[], signal: AbortSignal): Promise<void>;
};

export function contexteZvi(brut: unknown): Contexte {
  if (typeof brut !== 'string') return {};
  try {
    const c = JSON.parse(brut), lecture = c?.lecture;
    const cours = typeof lecture?.cours === 'string' && UUID.test(lecture.cours) ? lecture.cours : undefined;
    const chapitre = typeof lecture?.chapitre === 'string' && /^[\w-]{1,40}$/.test(lecture.chapitre) ? lecture.chapitre : undefined;
    const s = lecture?.selection;
    const selection = cours && s && [s.page,s.pos,s.length].every(Number.isInteger) && s.page >= 0 && s.page < 200 &&
      s.pos >= 0 && s.length > 0 && s.length <= 2000 ? { page: s.page, pos: s.pos, length: s.length } : undefined;
    const note = lecture?.note;
    return { cours, chapitre, selection, fuseau: typeof c?.fuseau === 'string' ? c.fuseau.slice(0, 80) : undefined,
      jour: typeof c?.jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.jour) ? c.jour : undefined,
      note: Array.isArray(note) && note.length === 2 && note.every(Number.isInteger) && note[0] >= 0 && note[1] > note[0] && note[1] <= 15000
        ? [note[0],note[1]] : undefined };
  } catch { return {}; }
}

export function intentionZvi(texte: string, contexte: Contexte) {
  const t = normalZvi(texte);
  const synthese = /\b(?:resum\w*|synthe\w*|summari[sz]\w*|summary)\b/.test(t);
  const nombre = /\b(\d{1,2})\s*(?:flash\s*cards?|cartes)\b/.exec(t);
  const cartes = /\b(?:fais|cree|genere|prepare|ajoute|produis)\b[\s\S]*\b(?:flash\s*cards?|cartes)\b/.test(t) ? Math.max(1, Math.min(10, Number(nombre?.[1] ?? 8))) : 0;
  const enregistrer = cartes > 0 && /(?:^|,\s*|\b(?:et|puis)\s+)(?:ajoute|enregistre|sauvegarde|mets[\s\S]{0,55}dans (?:mes|les) (?:flashcards|cartes))\b/.test(t);
  const notes = synthese && (/\bnotes?\b/.test(t) || !/\b(?:chapitre|passage|cours)\b/.test(t) && !contexte.cours && /\b(?:tout|tt)\s+(?:ca|cela)\b/.test(t));
  const demandeNote = notes ? /(?:,\s*|\b(?:et|puis)\s+)(mets?|ajoute|insere|ecris|colle|enregistre|remplace|reecris)\b[^,.!?]*?\b(?:bas|suite|notes?|resume)\b/.exec(t) : null;
  const notesAction = !!demandeNote;
  const remplacer = demandeNote?.[1] === 'remplace' || demandeNote?.[1] === 'reecris';
  const cible = /[«“"]([^»”"\n]{1,200})[»”"]/.exec(texte)?.[1].trim()
    ?? /\b(?:r[ée]sume|synth[ée]tise)\s+(?:la|ma)\s+note\s+([^.,!?\n]{1,200}?)(?=\s+(?:stp|s'il te plaît|et|puis)\b|[.,!?\n]|$)/i.exec(texte)?.[1].trim();
  const uneNote = notes && /\b(?:cette|la|ma|this) note\b/.test(t);
  const clarification = notes && /\b(?:widget notes|notes du widget)\b/.test(t) ? 'widget' : notes && /\b(?:cahier|chapitre)\b/.test(t) ? 'cahier' : undefined;
  const aujourd = /\b(?:quoi a faire|dois-je faire|(?:j'ai|ai-je) (?:a )?faire)\b[\s\S]*\baujourd'hui\b/.test(t);
  const revisions = /\b(?:quoi|qu'est-ce|quelles?|quels?)\b[\s\S]*\b(?:revoir|reviser|revisions?)\b/.test(t);
  const passage = /\b(?:ce|le|un) passage\b/.test(t);
  const lectures: ActionZvi[] = [];
  if (notes) lectures.push({type:'notes_lire', ...(clarification && {perimetre:clarification}), ...(cible && {cible}), ...(uneNote && {une:true})});
  else if (synthese && !passage && !/\b(?:gmail|(?:e-?)?mails?|courriels?)\b/.test(t) && (contexte.cours || /\b(?:chapitre|cours)\b/.test(t))) lectures.push({type:'chapitre_lire'});
  if (cartes || synthese && passage) lectures.push({type:'passage_lire', ...(cible && {cible}), ...(passage && {selectionRequise:true})});
  if (revisions) lectures.push({type:'revisions_lire'});
  if (aujourd) lectures.push({type:'taches_aujourdhui'});
  return { synthese, cartes, enregistrer, notesAction, remplacer, demandeNote:demandeNote?.[0], lectures };
}

const text = (v: unknown) => typeof v === 'string' ? v : '';
function collection(outil: string, portee: string, lignes: string[], tronque = false): Lecture {
  let restant = LIMITE;
  const contenu: string[] = [];
  for (const ligne of lignes.filter(s => s.trim())) {
    if (!restant) { tronque = true; break; }
    contenu.push(ligne.slice(0, restant));
    tronque ||= ligne.length > restant;
    restant -= Math.min(ligne.length, restant);
  }
  return { outil, portee, etat: contenu.length ? 'ok' : 'vide', contenu, partiel: tronque };
}
const blocs = (s: string) => s.split(/\n[\t ]*\n/).filter(t => t.trim());
const eq = (v: string) => 'eq.' + v;

export function donneesZvi(url: string, cle: string, jeton: string, utilisateur: string): DonneesZvi {
  const headers = { apikey: cle, authorization: 'Bearer ' + jeton };
  return {
    async lignes(table, params, signal) {
      const r = await fetch(`${url}/rest/v1/${table}?${new URLSearchParams({ ...params, user_id: eq(utilisateur) })}`, { headers, signal });
      if (!r.ok) throw new Error('Lecture refusée');
      const data = await r.json();
      if (!Array.isArray(data)) throw new Error('Lecture invalide');
      return data;
    },
    async texte(cours, signal) {
      const r = await fetch(`${url}/storage/v1/object/authenticated/cours/${encodeURIComponent(utilisateur)}/${encodeURIComponent(cours)}/texte.json`, { headers, signal });
      if (!r.ok) throw new Error('Cours indisponible');
      const data = await r.json();
      if (!Array.isArray(data?.pages) || !data.pages.every((p: unknown) => typeof p === 'string')) throw new Error('Cours illisible');
      return data.pages;
    },
    async cartes(rows, signal) {
      const plan = await fetch(`${url}/rest/v1/rpc/renzvi_plan`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}', signal });
      if (!plan.ok || await plan.json() !== 'worker') throw new Error('Worker requis');
      const r = await fetch(`${url}/rest/v1/study_cards?on_conflict=id`, { method: 'POST', signal,
        headers: { ...headers, 'content-type': 'application/json', prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(rows.map(row => ({ ...row, user_id: utilisateur }))) });
      if (!r.ok) throw new Error('Sauvegarde refusée');
    },
  };
}

function echeanceLocale(c: Contexte) {
  const f = (fuseau: string) => new Intl.DateTimeFormat('sv', {timeZone:fuseau, year:'numeric',month:'2-digit',day:'2-digit'});
  let format;
  try { format = f(c.fuseau || 'UTC'); } catch { format = f('UTC'); }
  const jour = c.jour ?? format.format(new Date());
  const base = Date.parse(jour + 'T00:00:00Z');
  if (!Number.isFinite(base)) return echeanceLocale({fuseau:c.fuseau});
  // Recherche de minuit civil, y compris les jours de bascule d’heure.
  let bas = base, haut = base + 172800000;
  while (haut - bas > 1) {
    const milieu = Math.floor((bas + haut) / 2);
    if (format.format(milieu) > jour) haut = milieu;
    else bas = milieu;
  }
  return { jour, fin: new Date(haut).toISOString(), semaine: new Date(base + 7 * 86400000).toISOString().slice(0, 10) };
}

export async function lireZvi(d: DonneesZvi, a: ActionZvi, c: Contexte, signal: AbortSignal): Promise<Lecture> {
  const outil = a.type;
  const precision = (portee: string): Lecture => ({ outil, portee, etat:'precision' });
  const widget = async (...noms: string[]) => {
    const lignes = await d.lignes('widget_state', {select:'widget,data',widget:`in.(${noms.join(',')})`}, signal);
    return new Map(lignes.map(row => [row.widget, row.data as Ligne]));
  };
  if (outil === 'notes_lire') {
    const dansCahier = a.perimetre === 'cahier' || a.perimetre !== 'widget' && !(a.une && c.note) && !!c.cours && !!c.chapitre;
    const portee = dansCahier ? 'Notes du chapitre du Cahier' : 'Widget Notes';
    let lignes: {texte:string; id:string}[], tronque = false;
    let noteChapitre: string | undefined;
    if (dansCahier) {
      if (!c.cours || !c.chapitre) return precision(portee);
      const [notes, cours] = await Promise.all([
        d.lignes('study_notes', {select:'body',course_id:eq(c.cours),chapter_id:eq(c.chapitre),limit:'1'}, signal),
        d.lignes('study_courses', {select:'chapters',id:eq(c.cours),limit:'1'}, signal),
      ]);
      const chapitres = Array.isArray(cours[0]?.chapters) ? cours[0].chapters as Ligne[] : [];
      const index = chapitres.findIndex(ch => ch.id === c.chapitre);
      if (index < 0) return {outil,portee,etat:'erreur'};
      const ch = chapitres[index], suivant = chapitres[index+1];
      const annotations = await d.lignes('study_annotations', {select:'id,note,page,pos',course_id:eq(c.cours),kind:'eq.passage',note:'not.is.null',
        and:`(or(page.gt.${Number(ch.page)},and(page.eq.${Number(ch.page)},pos.gte.${Number(ch.offset)}))${suivant ? `,or(page.lt.${Number(suivant.page)},and(page.eq.${Number(suivant.page)},pos.lt.${Number(suivant.offset)}))` : ''})`,order:'page.asc,pos.asc',limit:'41'}, signal);
      noteChapitre = 'c:' + c.cours + ':' + c.chapitre;
      lignes = [...(text(notes[0]?.body).trim() ? [{id:noteChapitre,texte:text(notes[0].body)}] : []),
        ...annotations.slice(0,40).map(row => ({id:'a:' + text(row.id),texte:text(row.note)})).filter(l => l.texte.trim())];
      tronque = annotations.length > 40;
    } else {
      const w = await widget('notes');
      const texteWidget = text(w.get('notes')?.text);
      let fin = 0;
      lignes = blocs(texteWidget).flatMap(texte => {
        const debut = texteWidget.indexOf(texte,fin);
        fin = debut+texte.length;
        return a.une && !a.cible && c.note && (debut >= c.note[1] || fin <= c.note[0]) ? [] : [{texte,id:'widget'}];
      });
    }
    if (a.cible) lignes = lignes.filter(note => normalZvi(note.texte).includes(normalZvi(String(a.cible))));
    if ((a.cible || a.une) && lignes.length > 1) return { ...precision(portee), choix:lignes.slice(0,5).map(l => l.texte.split('\n')[0].slice(0,100)) };
    const l = lignes.length === 1 ? lignes[0] : undefined;
    return { ...collection(outil, portee, lignes.map(ligne => ligne.texte), tronque),
      noteChapitre, ...(l && {note:{id:l.id,extrait:l.texte}}) };
  }
  if (outil === 'taches_aujourdhui' || outil === 'taches_lire') {
    const w = await widget('taches', ...(outil === 'taches_aujourdhui' ? ['compte'] : []));
    const { jour, semaine } = echeanceLocale(c);
    const items = (key: string): Ligne[] => Array.isArray(w.get(key)?.items) ? w.get(key)!.items as Ligne[] : [];
    if (outil === 'taches_lire') return collection(outil, 'Widget Tâches',
      items('taches').map(x => `${x.done ? 'Terminée' : 'À faire'} · ${text(x.text)}${x.due ? ' · ' + text(x.due) : ''}`));
    const taches = items('taches').filter(x => !x.done).map(x => ({titre:text(x.text), date:text(x.due) || null}));
    const compte = items('compte').filter(x => text(x.date) >= jour && text(x.date) <= semaine).map(x => ({titre:text(x.title), date:text(x.date)}));
    return {outil,portee:'Tâches et Compte à rebours',etat:taches.length || compte.length ? 'ok' : 'vide',contenu:{
      jour, aujourd_hui:taches.filter(x => x.date === jour), retards:taches.filter(x => x.date && x.date < jour),
      sans_date:taches.filter(x => !x.date), compte,
    }};
  }
  if (outil === 'revisions_lire') {
    const { fin } = echeanceLocale(c);
    const cartes = await d.lignes('study_cards', {select:'deck,front,due',due:'lt.'+fin,fsrs:'not.is.null',order:'due.asc',limit:'41'}, signal);
    return collection(outil, 'Cartes déjà planifiées et dues aujourd’hui ou en retard',
      cartes.slice(0,40).map(x => `${text(x.deck)} · ${text(x.front)} · ${text(x.due)}`), cartes.length > 40);
  }

  const portee = outil === 'passage_lire' ? 'Passage du Cahier' : 'Chapitre du Cahier';
  if (!c.cours || !c.chapitre) return precision(portee);
  const [cours] = await d.lignes('study_courses', {select:'title,chapters',id:eq(c.cours),limit:'1'}, signal);
  if (!cours) return {outil,portee,etat:'erreur'};
  const chapitres = Array.isArray(cours.chapters) ? cours.chapters as Ligne[] : [];
  const index = chapitres.findIndex(ch => ch.id === c.chapitre);
  if (index < 0) return precision(portee);
  const ch = chapitres[index], suivant = chapitres[index+1];
  const pages = await d.texte(c.cours, signal);
  let morceaux = [];
  const selection = outil === 'passage_lire' && !a.cible ? c.selection : undefined;
  if (a.selectionRequise && !selection && !a.cible) return precision(portee);
  const debut = Number(ch.page), fin = suivant ? Number(suivant.page) : pages.length-1;
  if (selection) {
    if (selection.page < debut || selection.page > fin || !pages[selection.page] ||
        selection.page === debut && selection.pos < Number(ch.offset) ||
        selection.page === fin && suivant && selection.pos + selection.length > Number(suivant.offset)) return precision(portee);
    morceaux = [{page:selection.page,offset:selection.pos,texte:pages[selection.page].slice(selection.pos, selection.pos+selection.length)}];
  } else {
    for (let page = debut; page <= fin && page < pages.length; page++) {
      if (typeof pages[page] !== 'string') continue;
      const offset = page === debut ? Number(ch.offset) : 0;
      morceaux.push({page,offset,texte:pages[page].slice(offset, page === fin && suivant ? Number(suivant.offset) : undefined)});
    }
    if (outil === 'passage_lire' && a.cible) morceaux = morceaux.flatMap(m => {
      const pos = m.texte.toLowerCase().indexOf(String(a.cible).toLowerCase());
      return pos < 0 ? [] : [{...m,offset:m.offset+pos,texte:m.texte.slice(pos,pos+String(a.cible).length)}];
    });
  }
  let reste = LIMITE, partiel = false;
  const passages = morceaux.flatMap(m => {
    if (!m.texte.trim()) return [];
    const texte = m.texte.slice(0,reste);
    partiel ||= texte.length < m.texte.length;
    reste -= texte.length;
    return texte ? [{...m,texte}] : [];
  });
  return {outil,portee:outil === 'passage_lire' && !selection && !a.cible ? 'Chapitre ouvert du Cahier' : portee,
    etat:passages.length ? 'ok' : 'vide', contenu:{titre:text(cours.title),chapitre:text(ch.title),cours:c.cours,passages},partiel};
}
