// Un identifiant par intention, conservé pour chaque tentative. Les reçus et les
// instantanés des confirmations sont détenus par le serveur, jamais par le modèle.
function planOutilsZvi({ actions, question, demande, historique, rpc, synchroniser, resoudre, appliquer }) {
  const normal = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const alias = { note: 'notes_ajouter', tache: 'tache_creer', mode: 'mode_ouvrir', cours: 'cours_ouvrir' };
  const precedente = [...historique].reverse().find(m => m.role === 'assistant')?.content;
  const copier = /\b(?:ces idees|(?:ces|les|tes) (?:quatre|\d+) idees|ta (?:derniere )?reponse|note (?:moi )?tout)\b/.test(normal(demande));
  const ajoutNote = a => ['note', 'notes_ajouter', 'notes_creer'].includes(a.type);
  const uneNote = actions.filter(ajoutNote).length === 1;
  const plan = actions.map(a => {
    const type = alias[a.type] ?? a.type;
    const { valeur, source, apres, ...champs } = a;
    const action = { ...champs, type };
    if (type === 'tache_modifier' && action.echeance === '') action.echeance = null;
    if (valeur !== undefined) action[['mode_ouvrir','cours_ouvrir'].includes(type) ? 'cible' : 'texte'] = valeur;
    if (ajoutNote(a) && (source === 'derniere_reponse' || (uneNote && copier))) {
      action.texte = precedente;
    }
    return { action, apres, id: crypto.randomUUID(), etat: 'pret', message: '' };
  });
  const ciblee = e => ['note_supprimer', 'note_reecrire'].includes(e.action.type);
  const libelle = a => a.type === 'tache_creer' ? 'Tâche « ' + a.texte + ' »' : /^notes?_/.test(a.type) ? 'Notes' : a.type.replaceAll('_', ' ');
  const refus = {
    reseau: 'connexion interrompue, réessaie pour vérifier le résultat.',
    session: 'reconnecte-toi pour utiliser cet outil.', offre: 'cet outil nécessite l’offre Worker.',
    conflit: 'le contenu a changé. Vérifie à nouveau le périmètre.',
    introuvable: 'aucun élément correspondant dans ton espace.', ambigu: 'plusieurs éléments correspondent, précise la cible.',
    invalide: 'les paramètres de cette action sont invalides.', indisponible: 'cette action est indisponible.',
  };
  function echec(etape, r) {
    etape.etat = 'echec';
    etape.message = libelle(etape.action) + ' — ' + (r.message || refus[r.raison] || 'action non exécutée.');
    if (['conflit','expire','expiration','perime'].includes(r.raison)) {
      delete etape.ticket;
      delete etape.cible;
      etape.id = crypto.randomUUID();
    }
  }
  async function appeler(operation, etape, signal, args, scope) {
    return rpc({ p_operation: operation, p_id: etape.id, ...(args && {p_outil: etape.action.type, p_args: args}),
      ...(scope && {p_scope: scope}), ...(etape.ticket && {p_confirmation: etape.ticket}) }, signal);
  }
  async function executer(etape, signal) {
    let r;
    try { r = await appliquer(etape.action, () => appeler('executer', etape, signal), signal); }
    catch { r = { ok: false, raison: 'reseau' }; }
    if (!r.ok) return echec(etape, r);
    etape.etat = 'fait';
    etape.message = r.message || (libelle(etape.action) + ' — effectué.');
    etape.restaurable = r.restaurable === true;
  }
  const resume = () => [...plan.map(e => e.message).filter(Boolean), question].filter(Boolean).join('\n\n');
  async function restaurer(signal) {
    const notesSeules = plan.some(e => e.restaurable && ciblee(e));
    for (const e of [...plan].reverse()) {
      if (notesSeules && !ciblee(e)) continue;
      if (e.etat !== 'fait' || !e.restaurable) continue;
      const r = await appliquer(e.action, () => appeler('annuler', e, signal), signal);
      if (!r.ok) {
        e.message = libelle(e.action) + ' — ' + (r.message || 'restauration impossible.');
        return {texte: resume(), reessayer: restaurer};
      }
      e.etat = 'restaure';
      e.message = r.message || 'Contenu restauré.';
    }
    return {texte: resume()};
  }
  async function avancer(signal, retenter = false) {
    for (const e of plan) {
      if (['fait','abandon','restaure','confirmer','portee','note'].includes(e.etat) || (e.etat === 'echec' && !retenter)) continue;
      if (e.apres !== undefined && plan[e.apres]?.etat !== 'fait') {
        e.message = libelle(e.action) + ' — ' + (plan[e.apres]?.etat === 'abandon' ? 'annulée avec l’action précédente.' : 'en attente de l’action précédente.');
        if (plan[e.apres]?.etat === 'abandon') e.etat = 'abandon';
        continue;
      }
      signal.throwIfAborted();
      if (!e.ticket) {
        const cible = e.cible ?? resoudre(e.action);
        if (!cible.ok) { echec(e,cible); continue; }
        const { type, ...args } = cible.action;
        if (['notes_creer','notes_ajouter'].includes(type) && !args.texte) {
          echec(e,{message:'précise le texte à enregistrer, la réponse précédente est introuvable.'});
          continue;
        }
        if (!await synchroniser(cible.action)) { echec(e,{message:'le tableau attend encore son enregistrement.'}); continue; }
        e.cible = cible;
        const r = await appeler('preparer', e, signal, args, cible.scope);
        if (!r.ok && r.raison === 'perimetre') {
          e.etat = 'portee';
          e.message = r.message || 'Parles-tu du widget Notes, des notes du Cahier ou des deux ?';
          e.portees = r.portees ?? ['widget','cahier','tous'];
          continue;
        }
        if (!r.ok && r.raison === 'note_ambigue' && r.choix?.length) {
          e.etat = 'note';
          e.message = r.message;
          e.choix = r.choix;
          continue;
        }
        if (!r.ok || !r.confirmation) { echec(e,r); continue; }
        e.ticket = r.confirmation;
        if (r.cible_note) e.action.cible = r.cible_note;
        if (r.confirmer) {
          e.etat = 'confirmer';
          e.message = r.message;
          continue;
        }
      }
      await executer(e, signal);
    }
    const suivant = plan.find(e => ['portee','confirmer','note'].includes(e.etat));
    if (suivant?.etat === 'note') {
      return { texte: resume(), choix: suivant.choix.map(({ id, libelle }) => ({ libelle, portee: id, suite: async s => {
        suivant.action.cible = id;
        delete suivant.cible;
        suivant.etat = 'pret';
        suivant.message = '';
        return avancer(s);
      } })) };
    }
    if (suivant?.etat === 'portee') {
      const noms = { widget: 'Widget Notes', cahier: 'Notes du Cahier', tous: 'Les deux' };
      return { texte: resume(), choix: suivant.portees.map(portee => ({ libelle: noms[portee], portee, suite: async s => {
        suivant.action.perimetre = portee;
        delete suivant.cible;
        suivant.etat = 'pret';
        suivant.message = '';
        return avancer(s);
      } })) };
    }
    if (suivant) {
      const e = suivant;
      async function abandonner(s) {
        const r = await appeler('abandonner', e, s);
        if (!r.ok && !['expire','confirmation'].includes(r.raison)) return { texte: r.message || 'Annulation en attente.', reessayer: abandonner };
        e.etat = 'abandon';
        e.message = 'Action annulée.';
        return avancer(s);
      }
      return { texte: resume(), confirmation: {
        libelle: e.action.type.includes('supprimer') ? 'Supprimer' : e.action.type.includes('retirer') ? 'Retirer' : e.action.type === 'focus_arreter' ? 'Arrêter' : 'Modifier',
        accepter: async s => { await executer(e,s); return avancer(s); },
        refuser: abandonner,
      }};
    }
    const candidats = plan.some(e => e.restaurable && ciblee(e)) ? plan.filter(ciblee) : plan;
    const annule = candidats.some(e => e.etat === 'fait' && e.restaurable);
    return { texte: resume(), reessayer: plan.some(e => e.etat === 'echec') ? s => avancer(s,true) : undefined,
      annuler: annule ? restaurer : undefined, libelleAnnuler: candidats.some(ciblee) ? 'Annuler' : plan.some(e => e.action.type.includes('supprimer') || e.action.type.includes('modifier')) ? 'Restaurer' : 'Annuler les ajouts' };
  }
  return { executer: avancer };
}
