const texteZvi = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const nomCompteZvi = /(?:le |mon )?(?:widget )?(?:compte (?:a )?r[ea]m?bours?|decompte)/;
const dansCompteZvi = new RegExp('\\b(?:dans |au |sur |vers )' + nomCompteZvi.source + '\\b');
const creerCompteZvi = new RegExp('\\b(?:cree|ajoute|mets|programme) (?:un |le )?(?!widget )' + nomCompteZvi.source + '\\b');
const correctionCompteZvi = new RegExp('^(?:(?:dans |au |sur |du )?' + nomCompteZvi.source + ')$');
const dansTachesZvi = /\b(?:(?:dans|vers|sur|a) (?:la liste de |mes |les |tes |le widget )?|aux |liste de )taches\b/;
const dansNotesZvi = /\b(?:dans|vers|sur|a) (?:le widget |mes |les |tes |ma |mets )?notes?\b|\b(?:mes|mets) notes?\b/;
const copieNotesZvi = /\b(?:ces idees|(?:ces|les|tes) (?:quatre|\d+) idees|ta (?:derniere )?reponse|note (?:moi )?(?:tout|tt)(?: (?:cela|ca))?)\b/;
const moisZvi = 'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre'.split(' ');
const aliasOutilZvi = { note: 'notes_ajouter', tache: 'tache_creer', mode: 'mode_ouvrir', cours: 'cours_ouvrir' };

function signatureOutilsZvi(actions) {
  return JSON.stringify(actions.map(action => Object.entries(action).filter(([,v]) => v !== undefined).sort(([a],[b]) => a.localeCompare(b))));
}

function destinationCorrectionZvi(texte) {
  const t = texte.replace(/^(?:(?:nan|non|en fait|plutot|je voulais dire|je parlais)[ ,]+)+/, '').replace(/ (?:stp|svp)$/, '');
  if (correctionCompteZvi.test(t)) return 'compte';
  if (/^(?:dans |a |aux )(?:le widget |mes |les )?taches(?: a faire)?$/.test(t)) return 'taches';
  if (/^(?:dans |a )(?:le widget |mes |les |mets )?notes?$/.test(t)) return 'notes';
  return null;
}

function segmentsZvi(demande) {
  const destination = t => {
    if (dansCompteZvi.test(t) || creerCompteZvi.test(t)) return 'compte';
    if (dansTachesZvi.test(t) || /\b(?:cree|ajoute|inscris) (?:(?:une|la|des|les|\d+) )?taches?\b/.test(t)
      || /^(?:mets?|ajoute|inscris|note) que je dois\b/.test(t)) return 'taches';
    if (dansNotesZvi.test(t) || copieNotesZvi.test(t)) return 'notes';
    if (/\ba faire\b/.test(t)) return 'taches';
    return null;
  };
  const morceaux = texteZvi(demande).split(/\s+(?:et|puis)\s+(?=(?:dans|ajoute|mets?|cree|inscris|note)\s)|\s*;\s*/);
  return morceaux.flatMap(texte => {
    const parties = texte.split(/\s+(?:et|puis)\s+/);
    for (let i = parties.length - 1; i > 0; i--) {
      const gauche = parties.slice(0, i).join(' et '), droite = parties.slice(i).join(' et ');
      const a = destination(gauche), b = destination(droite);
      if (a && b && a !== b) return [{ texte: gauche, destination: a }, { texte: droite, destination: b }];
    }
    return [{ texte, destination: destination(texte) }];
  }).slice(0, 10);
}

const dateCompteValide = iso => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso.slice(0, 4) >= '0100'
  && new Date(iso + 'T12:00:00Z').toJSON()?.slice(0, 10) === iso;

function dateZvi(texte, jour, repere, jourPartiel) {
  const t = texteZvi(texte);
  const iso = t.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (iso) return { date: dateCompteValide(iso) ? iso : null, extrait: iso };
  const ecrire = (an, mois, n, extrait) => {
    const date = [an, mois, n].map(v => String(v).padStart(2, '0')).join('-');
    return { date: dateCompteValide(date) ? date : null, extrait };
  };
  const lettre = new RegExp('\\b(\\d{1,2})(?:er)? (' + moisZvi.join('|') + ')(?: (\\d{4}))?\\b').exec(t);
  const nombre = /\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?\b/.exec(t);
  const m = lettre || nombre;
  if (m) {
    const mois = lettre ? moisZvi.indexOf(m[2]) + 1 : Number(m[2]);
    const an = Number(m[3] || jour.slice(0, 4));
    const date = ecrire(an, mois, m[1], m[0]);
    return !m[3] && date.date && date.date < jour ? ecrire(an + 1, mois, m[1], m[0]) : date;
  }
  const jours = 'lundi mardi mercredi jeudi vendredi samedi dimanche'.split(' ');
  const semaine = /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( de la semaine prochaine| prochain)?\b/.exec(t);
  if (semaine) {
    const brut = jours.indexOf(semaine[1]) - Q.jourSemaine(jour);
    const delta = semaine[2] === ' de la semaine prochaine' ? brut + 7 : (brut + 7) % 7;
    return { date: Q.plus(jour, delta || (semaine[2] ? 7 : 0)), extrait: semaine[0] };
  }
  const relatif = /\b(apres-demain|demain|aujourd'hui)\b/.exec(t);
  if (relatif) return { date: Q.plus(jour, { 'apres-demain': 2, demain: 1, "aujourd'hui": 0 }[relatif[1]]), extrait: relatif[0] };
  const jourSeul = /^(?:(?:non|nan|plutot|finalement)[ ,]+)?(?:la date (?:c'est |est )?|(?:c'est|pour|avant) )?(?:le )?(\d{1,2})(?:er)?(?: (?:stp|svp|s'il te plait))?[.!?]*$/.exec(t);
  if (jourSeul) return repere
    ? ecrire(repere.slice(0, 4), repere.slice(5, 7), jourSeul[1], jourSeul[0])
    : { date: null, extrait: jourSeul[0], jour: Number(jourSeul[1]) };
  if (jourPartiel) {
    const m = new RegExp('^(?:en )?(' + moisZvi.join('|') + ') (\\d{4})(?: (?:stp|svp))?$').exec(t);
    if (m) return ecrire(m[2], moisZvi.indexOf(m[1]) + 1, jourPartiel, m[0]);
  }
  return null;
}

function repereDateZvi(historique) {
  for (const {role, content} of [...historique].reverse()) {
    if (role !== 'user') continue;
    const mois = [...new Set(segmentsZvi(content).filter(s => !s.destination || s.destination === 'compte').flatMap(s => [
      ...[...s.texte.matchAll(/\b(\d{4}-\d{2})-\d{2}\b/g)].map(m => m[1]),
      ...[...s.texte.matchAll(new RegExp('\\b(' + moisZvi.join('|') + ') (\\d{4})\\b', 'g'))]
        .map(m => m[2] + '-' + String(moisZvi.indexOf(m[1]) + 1).padStart(2, '0')),
    ]))];
    if (mois.length) return mois.length === 1 ? mois[0] : null;
  }
  return null;
}

function actionCompteZvi(action, segment, jour, repere) {
  const date = dateZvi(segment, jour, repere);
  // Le modèle signale aussi les formulations de date que le calculateur civil ne connaît pas.
  // Une mention de date est nécessaire pour accepter ce résultat.
  const dateModele = /\b(?:le \d+|avant |echeance |pour le |la meme date|ce jour|d'ici|fin d[eu]|dans \d+ jours)\b/.test(segment) && dateCompteValide(action.date);
  return { ...action, date: date ? date.date : dateModele ? action.date : undefined };
}

function titreCompteZvi(segment, jour, repere) {
  const date = dateZvi(segment, jour, repere);
  const texte = segment.replace(dansCompteZvi, ' ').replace(creerCompteZvi, ' ').trim()
    .replace(/^(?:ajoute|inscris|cree|mets|note|marque)(?: que)? (?:je dois |il faut )?/, '')
    .replace(/^(?:ma|mes|la|les|une) notes? (?:sur )?/, '').trim();
  const titre = (date ? texte.replace(date.extrait, '') : texte).replace(/\b(?:d'ici le|avant le|pour le|avant|pour|pr|le)\s*$/, '')
    .replace(/[\s,.!?/:;-]+$/, '').trim();
  return titre && titre.length <= 60 && !/^(?:ca|cela|l[ae]|la note|l'evenement|mon evenement|mets|ajoute|inscris|copie)$/.test(titre)
    ? titre[0].toUpperCase() + titre.slice(1) : undefined;
}

const ajoutCompteExpliciteZvi = t => /^\s*(?:s'il te plait |stp )?(?:ajoute|inscris|cree|mets|note|marque|copie|enregistre|rajoute)\b/.test(t)
  || dansCompteZvi.test(t) && /^\s*(?:ajoute|inscris|cree|mets|note|marque|copie|enregistre|rajoute)\b/.test(t.replace(dansCompteZvi, '').trim());
const autreActionCompteZvi = t => /^(?:je veux (?:voir|supprimer|modifier) |ouvre|lis|liste|affiche|montre|supprime|efface|retire|enleve|modifie|change|combien|qu'est-ce|quels?|quelles?|y a quoi)\b/
  .test(t.replace(dansCompteZvi, '').trim());

function filtrerOutilsZvi(actions, segments, jour, repere) {
  const route = type => type === 'compte_ajouter' ? 'compte' : /^notes?(?:_|$)/.test(type) ? 'notes' : /^taches?(?:_|$)/.test(type) ? 'taches' : null;
  const positions = new Set(), signatures = new Set(), uniques = new Set(), valides = [];
  const aCompte = segments.some(s => s.destination === 'compte');
  const aNotes = segments.some(s => s.destination === 'notes');
  const correspond = (s, a) => !s.destination || s.destination === route(a.type);
  for (const [index, proposition] of actions.entries()) {
    const {segment, valeur, ...a} = proposition;
    if (Object.hasOwn(aliasOutilZvi, a.type)) a.type = aliasOutilZvi[a.type];
    if (valeur !== undefined) a[['mode_ouvrir','cours_ouvrir'].includes(a.type) ? 'cible' : 'texte'] = valeur;
    if (aCompte && !aNotes && (route(a.type) === 'notes' || /^annotations?_/.test(a.type))) continue;
    const candidats = segments.map((s, i) => ({...s, i})).filter(s => correspond(s, a));
    const clause = segment == null
      ? candidats.find(s => s.destination === route(a.type)) ?? candidats[0]
      : candidats.find(s => s.i === segment);
    if (!clause || (a.apres != null && !positions.has(a.apres))) continue;
    if (a.type === 'compte_ajouter' && autreActionCompteZvi(clause.texte)) continue;
    if (aCompte && ['notes_modifier','note_reecrire','note_supprimer','notes_supprimer'].includes(a.type)
      && !/\b(?:reecris|reformule|retravaille|remplace|corrige|modifie|supprime|efface|retire)\b/.test(clause.texte)) continue;
    const action = a.type === 'compte_ajouter' ? actionCompteZvi(a, clause.texte, jour, repere) : a;
    if (action.type === 'tache_creer' && aCompte) {
      const date = dateZvi(clause.texte, jour, repere);
      if (date?.date) action.echeance = date.date; else delete action.echeance;
    }
    if (['tache_creer','compte_ajouter'].includes(action.type) && /\b(?:mets?|note|ajoute|inscris) (?:que )?je dois\b/.test(clause.texte)) {
      if (uniques.has(clause.i)) continue;
      uniques.add(clause.i);
    }
    const signature = JSON.stringify(Object.keys(action).filter(k => k !== 'apres').sort().map(k =>
      [k, typeof action[k] === 'string' ? texteZvi(action[k]) : action[k]]));
    if (signatures.has(signature)) continue;
    signatures.add(signature);
    if (a.apres != null) action.apres = valides.findIndex(e => e.index === a.apres);
    positions.add(index);
    valides.push({ index, action });
  }
  return valides.map(e => e.action);
}

// Un identifiant par intention, conservé pour chaque tentative. Les reçus et les
// instantanés des confirmations sont détenus par le serveur, jamais par le modèle.
function planOutilsZvi({ actions, question, synthese, demande, historique, rpc, synchroniser, resoudre, appliquer, ajouterCompte }) {
  const precedente = historique.findLast(m => m.role === 'assistant')?.content;
  const copier = copieNotesZvi.test(texteZvi(demande));
  const ajoutNote = a => ['notes_ajouter', 'notes_creer'].includes(a.type);
  const uneNote = actions.filter(ajoutNote).length === 1;
  const plan = actions.map(a => {
    const { source, apres, ...action } = a;
    const { type } = action;
    if (type === 'tache_modifier' && action.echeance === '') action.echeance = null;
    if (ajoutNote(a) && (source === 'derniere_reponse' || (uneNote && copier))) {
      action.texte = precedente;
    }
    return { action, apres, id: crypto.randomUUID(), etat: 'pret', message: '' };
  });
  const ciblee = e => ['note_supprimer', 'note_reecrire'].includes(e.action.type);
  const libelle = a => a.type === 'compte_ajouter' ? 'Compte à rebours' : a.type === 'tache_creer' ? 'Tâche « ' + a.texte + ' »'
    : /^notes?_/.test(a.type) ? 'Notes' : a.type.replaceAll('_', ' ');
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
    etape.raison = r.raison;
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
    try {
      r = etape.action.type === 'compte_ajouter'
        ? await ajouterCompte(etape.id, etape.action, signal)
        : await appliquer(etape.action, () => appeler('executer', etape, signal), signal);
    }
    catch { r = { ok: false, raison: 'reseau' }; }
    if (!r.ok) return echec(etape, r);
    etape.etat = 'fait';
    etape.message = r.message || (libelle(etape.action) + ' — effectué.');
    etape.restaurable = r.restaurable === true;
    delete etape.action.datePrecedente;
    delete etape.action.creerSiAbsent;
  }
  const messages = etapes => {
    const question = etapes.find(e => e.etat === 'preciser');
    return etapes.filter(e => e.etat !== 'preciser' || e === question).map(e => e.message).filter(Boolean);
  };
  const resume = () => [synthese, ...messages(plan), question].filter(Boolean).join('\n\n');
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
  async function avancer(signal, retenter = false, seule) {
    for (const e of plan) {
      if (seule && seule !== e) continue;
      if (['fait','abandon','restaure','confirmer','portee','note'].includes(e.etat) || (e.etat === 'echec' && !retenter)) continue;
      if (e.apres !== undefined && plan[e.apres]?.etat !== 'fait') {
        e.message = libelle(e.action) + ' — ' + (plan[e.apres]?.etat === 'abandon' ? 'annulée avec l’action précédente.' : 'en attente de l’action précédente.');
        if (plan[e.apres]?.etat === 'abandon') e.etat = 'abandon';
        continue;
      }
      signal.throwIfAborted();
      if (e.action.type === 'compte_ajouter') {
        const {titre, date} = e.action;
        if (!titre || !dateCompteValide(date)) {
          e.etat = 'preciser';
          e.message = titre ? 'Quelle date complète pour « ' + titre + ' » ?' : 'Quel titre pour le compte à rebours ?';
        } else {
          await executer(e, signal);
        }
        continue;
      }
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
    const vues = seule ? [seule] : plan;
    const texte = seule || plan.some(e => e.etat === 'preciser') ? messages(vues).join('\n\n') : resume();
    return { texte, reessayer: vues.some(e => e.etat === 'echec') ? s => avancer(s,true,seule) : undefined,
      annuler: annule && !seule ? restaurer : undefined,
      libelleAnnuler: candidats.some(ciblee) ? 'Annuler' : plan.some(e => e.action.type.includes('supprimer') || e.action.type.includes('modifier')) ? 'Restaurer'
        : plan.some(e => e.action.type === 'compte_ajouter') ? 'Annuler les autres ajouts' : 'Annuler les ajouts' };
  }

  function reprendre({destination, date, proposition} = {}) {
    const enAttente = plan.filter(e => ['echec','preciser'].includes(e.etat));
    const type = destination === 'compte' ? 'compte_ajouter' : destination === 'taches' ? 'tache_creer'
      : destination === 'notes' ? 'notes_ajouter' : proposition?.type ?? (date ? 'compte_ajouter' : undefined);
    const options = enAttente.filter(e => !type || e.action.type === type);
    const comptesEnregistres = !enAttente.length && type === 'compte_ajouter' && date?.date
      ? plan.filter(e => e.etat === 'fait' && e.action.type === type) : [];
    const e = options.length === 1 ? options[0]
      : !options.length && destination && enAttente.length === 1 && ['tache_creer','compte_ajouter','notes_ajouter'].includes(enAttente[0].action.type) ? enAttente[0]
      : comptesEnregistres.length === 1 ? comptesEnregistres[0] : null;
    if (!e) return null;
    const avant = e.action;
    let action = { ...avant };
    if (type && type !== avant.type) {
      const titre = avant.titre ?? avant.texte;
      const quand = avant.date ?? avant.echeance;
      action = type === 'compte_ajouter' ? {type, titre, date: quand}
        : type === 'tache_creer' ? {type, texte: titre, ...(quand && {echeance: quand})} : {type, texte: titre};
      // Si le premier outil a pu écrire avant la perte de la réponse, son identifiant
      // reste attaché à cette écriture. La destination explicitement corrigée a son propre reçu.
      e.id = crypto.randomUUID();
      delete e.ticket;
      delete e.cible;
    }
    if (proposition && proposition.type === action.type) {
      const {apres, segment, ...champs} = proposition;
      for (const [cle, valeur] of Object.entries(champs)) if (action[cle] == null) action[cle] = valeur;
      if (action.type === 'compte_ajouter' && proposition.date) action.date = proposition.date;
    }
    if (date && action.type === 'compte_ajouter' && (date.date || e.raison !== 'reseau')) {
      action.date = date.date;
      e.jourPartiel = date.jour;
    }
    if (action.type === 'compte_ajouter' && avant.type === action.type && dateCompteValide(avant.date) && action.date !== avant.date) {
      action.datePrecedente ??= avant.date;
      action.creerSiAbsent ??= e.etat !== 'fait';
    }
    e.action = action;
    e.etat = 'pret';
    e.message = '';
    return { executer: s => avancer(s, true, e) };
  }
  return {
    executer: avancer, reprendre,
    contexte: () => plan.map(e => ({ action: e.action, etat: e.etat, ...(e.jourPartiel && {jour: e.jourPartiel}),
      ...(e.message && !/(?:_lire|_aujourdhui)$/.test(e.action.type) && { resultat: e.message.slice(0, 180) }) })),
  };
}
