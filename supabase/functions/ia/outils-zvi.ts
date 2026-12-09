// Schémas du plan proposé par le modèle. Les droits, les cibles réelles et les reçus
// d'exécution sont vérifiés séparément par la RPC zvi_outil, sous la session du compte.
export const outilsZvi: Record<string, string> = {
  mails_lire: 'recherche?', mails_envoyer: 'destinataire objet texte', mail_ouvrir: '',
  notes_lire: 'cible? perimetre?', notes_creer: 'texte', notes_ajouter: 'texte', notes_modifier: 'texte cible?',
  note_supprimer: 'cible? perimetre?', note_reecrire: 'texte cible? perimetre?',
  notes_supprimer: 'perimetre?', annotations_supprimer: 'perimetre?', annotation_creer: 'texte',
  taches_lire: '', taches_aujourdhui: '', tache_creer: 'texte echeance?', tache_modifier: 'cible texte? echeance?',
  tache_cocher: 'cible fait?', tache_supprimer: 'cible',
  compte_ajouter: 'titre? date?', compte_modifier: 'cible date?', compte_lire: '', compte_supprimer: 'cible', tache_vers_compte: 'cible date?',
  agenda_lire: 'date?', agenda_ajouter: 'titre date heure? fin? lieu?', agenda_modifier: 'cible titre? date? heure? fin? lieu?', agenda_supprimer: 'cible',
  briefing_lire: '', trajet_cours: '',
  widget_ajouter: 'cible mode? page?', widget_ouvrir: 'cible',
  widget_deplacer: 'cible mode? page? colonne? ligne?', widget_redimensionner: 'cible largeur hauteur',
  widget_retirer: 'cible', mode_ouvrir: 'cible', page_ouvrir: 'page mode?',
  cours_ouvrir: 'cible', chapitre_ouvrir: 'cible chapitre',
  chapitre_lire: '', passage_lire: 'cible?', revisions_lire: '',
  vol_demarrer: 'minutes', focus_demarrer: 'minutes', focus_pause: '', focus_reprendre: '', focus_arreter: '',
};

type Valeur = string | number | boolean;
export type ActionZvi = { type: string; valeur?: string; source?: string; apres?: number } & Record<string, Valeur>;

export function lireAction(a: Record<string, unknown>, index: number): ActionZvi | null {
  if (!a || typeof a !== 'object' || typeof a.type !== 'string' || !Object.hasOwn(outilsZvi, a.type)) return null;
  const type = a.type, schema = outilsZvi[type].split(' ').filter(Boolean);
  const champs = schema.map(k => k.replace('?', ''));
  const ref = ['notes_ajouter', 'notes_creer'].includes(type) && a.source === 'derniere_reponse';
  if (Object.keys(a).some(k => !['type','apres','segment',...champs,...(ref ? ['source'] : [])].includes(k))) return null;
  const out: ActionZvi = { type };
  if (a.segment !== undefined) {
    if (typeof a.segment !== 'number' || !Number.isInteger(a.segment) || a.segment < 0 || a.segment > 9) return null;
    out.segment = a.segment;
  }
  if (a.apres !== undefined) {
    if (typeof a.apres !== 'number' || !Number.isInteger(a.apres) || a.apres < 0 || a.apres >= index) return null;
    out.apres = a.apres;
  }
  if (ref) out.source = 'derniere_reponse';
  for (const [i, champ] of champs.entries()) {
    const v = a[champ];
    if (ref && champ === 'texte') continue;
    if (v === undefined && schema[i].endsWith('?')) continue;
    if (type === 'compte_ajouter' && (v == null || (champ === 'date' && (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v))))) continue;
    if (['minutes','page','colonne','ligne','largeur','hauteur'].includes(champ)) {
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 1000) return null;
      if (type === 'vol_demarrer' && (v < 5 || v > 180)) return null;
    } else if (champ === 'fait') {
      if (typeof v !== 'boolean') return null;
    } else {
      const max = champ === 'titre' || champ === 'lieu' ? (type.startsWith('agenda_') ? 80 : 60)
        : champ === 'destinataire' ? 254 : champ === 'texte' ? (type.startsWith('tache') ? 140 : type === 'annotation_creer' || type === 'mails_envoyer' ? 4000 : 15000) : 200;
      if (typeof v !== 'string' || v.length > max || (!v.trim() && !['echeance','objet','lieu'].includes(champ))) return null;
      if (champ === 'perimetre' && !(type.startsWith('note_') ? ['widget','cahier'] : ['widget','cahier','tous']).includes(v)) return null;
      if (champ === 'echeance' && v !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
      if (champ === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
      if (['heure','fin'].includes(champ) && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)) return null;
    }
    out[champ] = typeof v === 'string' ? v.trim() : v;
  }
  if (type === 'tache_modifier' && !('texte' in out || 'echeance' in out)) return null;
  if (type === 'agenda_modifier' && !champs.some(k => k !== 'cible' && k in out)) return null;
  return out;
}
