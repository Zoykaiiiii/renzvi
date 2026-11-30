// Parcours du répondant Worker jusqu'aux vrais widgets. Seuls le plan IA et les reçus RPC sont simulés.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');

(async () => {
  const srv = await start();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader'] });
  try {
    for (const mobile of [false, true]) {
      const bac = mobile ? 'zvimobile' : 'zvibureau';
      const db = srv.bac('plein', bac);
      db.abonnement = { plan: 'worker', statut: 'actif' };
      const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1360, height: 844 }, reducedMotion: 'reduce', hasTouch: mobile });
      const erreurs = [];
      page.on('pageerror', e => erreurs.push(e.message));
      const tickets = new Map(), recus = new Set();
      let action, refuser = false, avantExecution, apresPreparation;
      await page.route('**/functions/v1/ia', r => r.fulfill({ json: { ok: true, resultat: { texte: '', actions: [action] } } }));
      await page.route('**/rest/v1/rpc/zvi_outil', async r => {
        const p = r.request().postDataJSON();
        let resultat;
        if (p.p_operation === 'preparer') {
          apresPreparation?.(p.p_args, p.p_scope);
          tickets.set(p.p_id, { outil: p.p_outil, args: p.p_args });
          resultat = { ok: true, confirmation: p.p_id, confirmer: p.p_outil === 'widget_retirer' };
        } else {
          const entree = tickets.get(p.p_id);
          assert.equal(p.p_confirmation, p.p_id);
          if (avantExecution) await avantExecution();
          if (refuser) resultat = { ok: false, message: 'État refusé par le serveur.' };
          else if (entree.outil === 'notes_ajouter') {
            db.rows.notes = { text: db.rows.notes.text + '\n' + entree.args.texte };
            resultat = { ok: true, widget: 'notes', data: db.rows.notes, message: 'Note ajoutée.' };
          } else if (entree.outil === 'tache_creer') {
            db.rows.taches = { items: [...db.rows.taches.items, { id: p.p_id, text: entree.args.texte, done: false }] };
            resultat = { ok: true, widget: 'taches', data: db.rows.taches, message: 'Tâche ajoutée.' };
          } else if (entree.outil === 'annotation_creer') {
            resultat = { ok: true, cahier: true, message: 'Annotation ajoutée.' };
          } else resultat = { ok: true, client: true, deja: recus.has(p.p_id), ...entree };
          if (resultat.ok) recus.add(p.p_id);
        }
        await r.fulfill({ json: resultat });
      });
      const cours = { id: 'c1', title: 'Algèbre', subject: 'Maths', kind: 'texte', file_name: 'a.txt', file_size: 20, page_count: 1, text_chars: 20,
        chapters: [{ id: 'i', title: 'Intro', page: 0, offset: 0 }, { id: 'v', title: 'Vecteurs', page: 0, offset: 8 }] };
      await page.route('**/rest/v1/study_courses?**', r => r.fulfill({ json: [cours] }));
      await page.route('**/cours/**/texte.json', r => r.fulfill({ json: { pages: ['Intro   Vecteurs des plans'] } }));
      await page.goto(srv.url + '/dashboard.html?profil=plein&pages=1&bac=' + bac);
      await page.waitForFunction(() => typeof window.renzviZvi === 'function' && document.querySelector('.board[data-vue=pages]'));
      async function demander(type, args = {}, confirmer = false) {
        action = { type, ...args };
        return page.evaluate(async oui => {
          const signal = new AbortController().signal;
          const plan = await window.renzviZvi({ texte: 'Exécute ma demande.', fichiers: [] }, signal, []);
          const sortie = await plan.executer(signal);
          window.reessayerZviTest = sortie.reessayer && (() => sortie.reessayer(signal).then(r => r.texte));
          return oui ? (await sortie.confirmation.accepter(signal)).texte : sortie.texte;
        }, confirmer);
      }
      refuser = true;
      assert.match(await demander('focus_demarrer', { minutes: 9 }), /refusé/);
      assert.equal(await page.evaluate(() => window.renzviMinuteurLive().state), 'idle');
      refuser = false;
      avantExecution = () => { db.panne = true; };
      assert.match(await demander('focus_demarrer', { minutes: 9 }), /enregistrement/);
      const fin = await page.evaluate(() => Date.now() + window.renzviMinuteurLive().ms);
      avantExecution = undefined;
      db.panne = false;
      assert.match(await page.evaluate(() => window.reessayerZviTest()), /démarrée/);
      assert.ok(db.rows.minuteur.run.end);
      assert.ok(Math.abs(db.rows.minuteur.run.end - fin) <= 2, 'le rejeu conserve la session déjà démarrée');
      assert.equal(db.rows.minuteur.dur, 540);
      assert.match(await demander('focus_pause'), /pause/);
      assert.ok(db.rows.minuteur.run.left);
      assert.match(await demander('focus_reprendre'), /reprise/);
      assert.match(await demander('focus_arreter'), /arrêtée/);
      assert.equal(db.rows.minuteur.run, null);

      assert.match(await demander('mode_ouvrir', { cible: 'Chill' }), /Chill/);
      assert.equal(await page.locator('#bar-mode-name').textContent(), 'Chill');
      await page.getByRole('button', { name: 'Ajouter une page' }).click();
      const n = await page.locator('.pg-dot').count();
      assert.match(await demander('page_ouvrir', { page: 1 }), /ouverte/);
      assert.match(await demander('widget_ajouter', { cible: 'Heure', page: n }), /ajouté/);
      assert.equal(db.rows.ecran.vues.places.pages.chill.d.heure.p, n - 1);
      assert.match(await demander('widget_redimensionner', { cible: 'heure', largeur: 3, hauteur: 1 }), /redimensionné/);
      assert.match(await demander('widget_deplacer', { cible: 'heure', colonne: 8, ligne: 4 }), /déplacé/);
      assert.deepEqual(db.rows.ecran.vues.places.pages.chill.d.heure, { p: n - 1, c: 7, r: 3, w: 3, h: 1 });
      assert.match(await demander('widget_ouvrir', { cible: 'Tâches' }), /ouvert/);
      assert.equal(await page.locator('#bar-mode-name').textContent(), 'Study');
      assert.match(await demander('widget_retirer', { cible: 'Heure' }, true), /retiré/);
      assert.equal(db.rows.ecran.widgets.includes('heure'), false);

      const notes = page.locator('[data-widget=notes] textarea.notes');
      await notes.evaluate(t => { t.value = 'brouillon'; t.dispatchEvent(new Event('input')); });
      avantExecution = async () => assert.equal(await notes.evaluate(t => t.readOnly), true);
      apresPreparation = () => assert.equal(db.rows.notes.text, 'brouillon', 'saisie locale enregistrée avant la préparation serveur');
      assert.match(await demander('notes_ajouter', { texte: 'suite' }), /ajoutée/);
      assert.equal(await notes.inputValue(), 'brouillon\nsuite');
      assert.equal(await notes.evaluate(t => t.readOnly), false);
      apresPreparation = undefined;
      const coche = page.locator('[data-widget=taches] .row input[type=checkbox]').first();
      avantExecution = () => coche.evaluate(c => c.click());
      assert.match(await demander('tache_creer', { texte: 'Nouvelle tâche serveur' }), /ajoutée/);
      assert.equal(db.rows.taches.items[0].done, true);
      assert.equal(db.rows.taches.items.at(-1).text, 'Nouvelle tâche serveur');
      assert.equal(await page.locator('[data-widget=taches] .row').count(), db.rows.taches.items.length);
      avantExecution = undefined;

      apresPreparation = args => assert.deepEqual(args, { cible: 'c1', chapitre: 'v' });
      assert.match(await demander('chapitre_ouvrir', { cible: 'Algebre', chapitre: 'Vecteurs' }), /Vecteurs.*Algèbre/);
      assert.equal(db.rows.cahier.at.c1.chapter, 'v');
      assert.equal(await page.locator('[data-widget=cahier].cahier-open').count(), 1);
      apresPreparation = () => assert.fail('aucune préparation sans sélection réelle');
      assert.match(await demander('annotation_creer', { texte: 'une note' }), /Sélectionne le passage/);
      const bloc = page.locator('.cahier-open .cahier-block').filter({ hasText: 'Vecteurs' }).first();
      await bloc.waitFor({ state: 'attached' });
      await bloc.evaluate(b => {
        const texte = document.createTreeWalker(b, NodeFilter.SHOW_TEXT).nextNode();
        const range = document.createRange();
        const pos = texte.textContent.indexOf('Vecteurs');
        range.setStart(texte, pos); range.setEnd(texte, pos + 8);
        getSelection().removeAllRanges(); getSelection().addRange(range);
      });
      await page.locator('.chat-ia-launch').click();
      const champ = page.locator('#renzvi-chat-panel textarea').first();
      await champ.fill('Annote ce passage');
      apresPreparation = (_, scope) => assert.deepEqual(scope.selection, { course_id: 'c1', page: 0, pos: 8, length: 8, quote: 'Vecteurs' });
      assert.match(await demander('annotation_creer', { texte: 'une note' }), /Annotation ajoutée/);
      assert.deepEqual(erreurs, []);
      await page.close();
    }
    console.log('Zvi dashboard OK — ordinateur et mobile');
  } finally { await browser.close(); await srv.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
