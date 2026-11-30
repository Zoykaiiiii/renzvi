// Chat du dashboard (labo ?labo=1) : îlot React construit depuis prototype/chat (site/dash/chat-ia.js), sur le serveur de démo.
// Personnage, ouverture/fermeture, brouillon et conversation gardés, message honnête « pas encore branché », défilement,
// clavier, coexistence (Disposer, vue agrandie, verrou, roue des modes, minuteur, points de Pages), téléphone et clavier virtuel.
// Lancement : NODE_PATH=~/pw/node_modules node tests/chat.check.cjs   (SHOTS=dossier pour garder les captures)
const assert = require('node:assert/strict');
const path = require('node:path');
const { build } = require('../prototype/node_modules/esbuild');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');
const { dispose } = require('./menu.cjs');

(async () => {
  const srv = await start();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle'] });
  const errors = [];
  const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
  const open = async (viewport, bac, opts = {}) => {
    const context = await browser.newContext({ viewport, hasTouch: !!opts.touch, isMobile: !!opts.touch, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await opts.prepare?.(page);
    if (!opts.touch) await page.mouse.move(viewport.width / 2, viewport.height / 2);
    await page.goto(`${srv.url}/dashboard.html?profil=${opts.profil ?? 'plein'}&bac=${bac}&labo=${opts.labo ?? 1}${opts.query ?? ''}`);
    await page.waitForSelector('#board .widget:not([hidden])');
    if (opts.labo !== 0) await page.waitForSelector('#renzvi-chat .chat-ia-launch');
    return { page, context };
  };
  const launch = page => page.locator('.chat-ia-launch');
  const panel = page => page.locator('#renzvi-chat-panel');
  const field = page => panel(page).locator('textarea');
  const isOpen = page => panel(page).isVisible();
  const box = async loc => loc.boundingBox();
  const inside = (a, w, h) => a.x >= 0 && a.y >= 0 && a.x + a.width <= w && a.y + a.height <= h;
  const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const face = (page, area) => page.locator(`${area} [data-slot=live-orb]`).first();
  const pose = (page, area, expression) => face(page, area).and(page.locator(`[data-expression=${expression}]`)).waitFor();
  const eyes = orb => orb.locator('canvas').evaluate(c => {
    const gl = c.getContext('webgl');
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    return Object.fromEntries(['look', 'pose', 'blink'].map(name => {
      const value = gl.getUniform(program, gl.getUniformLocation(program, `u_${name}`));
      return [name, typeof value === 'number' ? value : Array.from(value)];
    }));
  });
  const waitForEyes = (page, index, min, max) => page.waitForFunction(({ index, min, max }) => {
    const gl = document.querySelector('#renzvi-chat-panel header canvas')?.getContext('webgl');
    const program = gl?.getParameter(gl.CURRENT_PROGRAM);
    if (!program) return false;
    const value = gl.getUniform(program, gl.getUniformLocation(program, 'u_pose'))[index];
    return value > min && value < max;
  }, { index, min, max }, { timeout: 5000 });

  // 0. Hors labo : rien n'est chargé.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'hors', { labo: 0 });
    await page.waitForTimeout(500);
    assert.equal(await page.locator('#renzvi-chat').count(), 0, 'pas de chat hors labo');
    assert.equal(await page.locator('script[src="dash/chat-ia.js"]').count(), 0, 'le script n’est pas chargé');
    await context.close();
  }

  // 0 bis. Plan Worker : Zvi est là sans le labo ; plan Pro : toujours rien.
  for (const [plan, voit] of [['worker', true], ['pro', false]]) {
    srv.bac('plein', `plan${plan}`).abonnement = { plan, statut: 'actif' };
    const { page, context } = await open({ width: 1440, height: 900 }, `plan${plan}`, { labo: 0 });
    if (voit) {
      await page.waitForSelector('#renzvi-chat .chat-ia-launch', { timeout: 8000 }).catch(() => assert.fail('Worker : Zvi est chargé'));
      assert.equal(await launch(page).getAttribute('aria-label'), 'Ouvrir Zvi');
    } else {
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('#renzvi-chat').count(), 0, 'Pro : pas de Zvi');
    }
    await context.close();
  }

  // 1. Ordinateur : le personnage, l'ouverture au-dessus de lui, le dashboard toujours utilisable à côté.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'bureau');
    const b = await box(launch(page));
    assert.equal(await launch(page).getAttribute('aria-label'), 'Ouvrir Zvi');
    assert.equal(await launch(page).getAttribute('aria-expanded'), 'false');
    assert.ok(inside(b, 1440, 900) && b.x + b.width > 1400 && b.y + b.height > 860, `en bas à droite (${b.x},${b.y})`);
    assert.ok(b.width >= 44 && b.height >= 44, 'cible de 44 px au moins');
    // Le personnage (LiveOrb) : peint en WebGL ; le centre du canevas n'est pas transparent.
    await page.waitForFunction(() => {
      const c = document.querySelector('.chat-ia-launch [data-slot="live-orb"] canvas');
      const gl = c?.getContext('webgl');
      if (!gl || !c.width) return false;
      const px = new Uint8Array(4);
      gl.readPixels(c.width >> 1, c.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px[3] > 0;
    }, null, { timeout: 5000 }).catch(() => assert.fail('le personnage est dessiné'));
    const closedFace = face(page, '.chat-ia-launch');
    for (const [x, y] of [[0, 0], [1439, 899], [b.x + b.width / 2, b.y + b.height / 2]]) {
      await page.mouse.move(x, y);
      await page.waitForTimeout(250);
      assert.ok(Math.abs((await eyes(closedFace)).look[0]) <= .39, 'le pointeur ne dirige pas le regard');
      assert.deepEqual(await box(launch(page)), b, 'le bouton reste immobile');
    }
    await shot(page, 'bureau-ferme');
    const widgets = () => page.locator('#board .widget:not([hidden])').evaluateAll(w => w.map(x => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); }));
    const before = await widgets();
    await launch(page).click();
    assert.equal(await isOpen(page), true);
    assert.equal(await launch(page).getAttribute('aria-expanded'), 'true');
    assert.equal(await launch(page).getAttribute('aria-label'), 'Fermer Zvi');
    await page.waitForFunction(() => document.activeElement?.matches('#renzvi-chat-panel textarea'), null, { timeout: 2000 }).catch(() => assert.fail('le focus va dans la saisie'));
    await page.waitForFunction(() => !document.getElementById('renzvi-chat-panel').getAnimations().length); // fin de l'animation d'ouverture
    const p = await box(panel(page));
    assert.equal(p.width, 350);
    assert.equal(p.height, 460);
    assert.equal(b.y - (p.y + p.height), 12, 'écart avec le personnage');
    assert.deepEqual(await widgets(), before, 'aucun widget ne bouge');
    assert.match(await panel(page).textContent(), /Pas encore branché/, 'l’état du branchement est dit');
    await shot(page, 'bureau-ouvert');
    // Le dashboard reste utilisable à côté : le minuteur démarre, le chat reste ouvert.
    await page.locator('[data-widget=minuteur]').getByRole('button', { name: 'Démarrer' }).click();
    assert.equal(await isOpen(page), true, 'le chat reste ouvert');
    // Envoyer : le message reste, une note honnête, aucune réponse inventée.
    await field(page).click();
    await page.keyboard.type('Explique-moi la mitose.');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('En deux phrases.');
    assert.equal(await field(page).inputValue(), 'Explique-moi la mitose.\nEn deux phrases.', 'Maj + Entrée va à la ligne');
    await page.keyboard.press('Enter');
    const items = panel(page).locator('ol > li');
    await items.nth(1).waitFor();
    assert.equal(await items.count(), 2);
    assert.equal(await items.nth(0).textContent(), 'Explique-moi la mitose.\nEn deux phrases.');
    assert.match(await items.nth(1).textContent(), /pas encore branché/);
    assert.equal(await field(page).inputValue(), '', 'la saisie est vidée');
    // Brouillon et conversation gardés à la fermeture (Échap), focus rendu au personnage.
    await page.keyboard.type('Brouillon en cours');
    await page.keyboard.press('Escape');
    assert.equal(await isOpen(page), false, 'Échap ferme');
    assert.equal(await launch(page).evaluate(n => n === document.activeElement), true, 'focus rendu au personnage');
    await page.keyboard.press('Enter');
    assert.equal(await isOpen(page), true, 'Entrée sur le personnage rouvre');
    await page.waitForFunction(() => document.activeElement?.matches('#renzvi-chat-panel textarea'));
    assert.equal(await field(page).inputValue(), 'Brouillon en cours', 'brouillon gardé');
    assert.equal(await items.count(), 2, 'conversation gardée');
    await shot(page, 'bureau-conversation');
    // Bouton « Réduire le chat ».
    await panel(page).getByRole('button', { name: 'Réduire le chat' }).click();
    assert.equal(await isOpen(page), false);
    assert.equal(await launch(page).evaluate(n => n === document.activeElement), true);
    // Rien d'autre n'a bougé : mode, minuteur.
    assert.equal(await page.locator('[data-widget=minuteur]').getByRole('button', { name: 'Pause' }).count(), 1, 'le minuteur tourne toujours');
    assert.match(await page.textContent('#mode-now'), /Study/);
    await context.close();
  }

  // Les actions Worker passent par le vrai dashboard, avec fournisseur et stockage simulés.
  {
    const bac = srv.bac('plein', 'workerzvi');
    bac.abonnement = { plan: 'worker', statut: 'actif' };
    const avant = bac.rows.notes.text;
    const titre = 'Idées de fonctionnalités pour l’assistant du dashboard';
    const idees = titre + '\n\n' + Array.from({ length: 8 }, (_, i) =>
      `${i + 1}. Idée ${i + 1} : partir des objectifs de la semaine et proposer des étapes faciles à réaliser. Garder les choix dans Notes pour les retrouver après avoir rechargé la page. Préciser le contexte et la prochaine étape.`
    ).join('\n');
    const suiteIdees = 'Priorités du tableau\n\n- Tester le paiement en bac à sable.\n- Vérifier le visuel de la playlist.';
    const demandes = [];
    const dialogues = [];
    const whop = 'Brancher Whop';
    const spotify = 'Corriger la couverture Spotify';
    const cartes = 'Préparer les cartes de révision';
    const chapitre = 'Relire le chapitre';
    const noteConcurrente = 'Ajout depuis Zvi pendant la sauvegarde';
    const questionCours = 'Quel cours du Cahier veux-tu ouvrir ?';
    let suspendreNote;
    let refuserCartes = true;
    let perdreAccuse = true;
    const { page, context } = await open({ width: 1440, height: 900 }, 'workerzvi', {
      labo: 0, reduced: true,
      prepare: async page => {
        page.on('dialog', async dialog => { dialogues.push(dialog.message()); await dialog.dismiss(); });
        await page.route('**/functions/v1/ia', async route => {
          const req = route.request();
          assert.match(req.headers().authorization, /^Bearer /);
          const corps = req.postDataJSON();
          demandes.push(corps);
          let resultat = { texte: 'J’ai tout enregistré.' };
          if (corps.texte === 'Donne-moi des idées.') resultat = { texte: idees };
          else if (corps.texte === 'note tout dans mets note stp') {
            // Ancien format. Le modèle n’a donné que le titre.
            resultat.action = { type: 'note', valeur: titre };
          } else if (corps.texte === 'Donne-moi deux nouvelles idées.') resultat = { texte: suiteIdees };
          else if (corps.texte === 'Ouvre mon cours.') resultat = { texte: 'Je peux t’aider.', actions: [], question: questionCours };
          else if (corps.texte === 'Ajoute la note de test.') resultat.actions = [{ type: 'note', valeur: noteConcurrente }];
          else if (corps.texte.includes('Brancher Whop')) {
            resultat.actions = [
              { type: 'note', source: 'derniere_reponse' },
              { type: 'tache', valeur: whop },
              { type: 'tache', valeur: spotify },
            ];
          } else {
            resultat.question = questionCours;
            resultat.actions = [
              { type: 'note', valeur: 'Révision du soir\n- Préparer les cartes.' },
              { type: 'tache', valeur: cartes },
              { type: 'tache', valeur: chapitre, apres: 1 },
            ];
          }
          await route.fulfill({ json: { ok: true, resultat } });
        });
        await page.route('**/rest/v1/widget_state?*', async route => {
          const req = route.request();
          if (req.method() !== 'PATCH') return route.continue();
          const { data } = req.postDataJSON();
          if (data.text?.endsWith(noteConcurrente) && suspendreNote) await suspendreNote();
          if (refuserCartes && data.items?.some(t => t.text === cartes)) {
            refuserCartes = false;
            return route.fulfill({ status: 500, json: { message: 'Panne simulée' } });
          }
          if (perdreAccuse && data.text?.includes('Priorités du tableau')) {
            perdreAccuse = false;
            assert.equal((await route.fetch()).ok(), true);
            return route.fulfill({ status: 500, json: { message: 'Accusé perdu après écriture' } });
          }
          return route.continue();
        });
      },
    });
    const send = async texte => {
      await field(page).fill(texte);
      await panel(page).getByRole('button', { name: 'Envoyer' }).click();
    };
    const notes = page.locator('#board [data-widget=notes] textarea');
    const tache = nom => page.getByRole('checkbox', { name: nom, exact: true });
    const derniere = () => panel(page).locator('.chat-ia-reply').last();
    const rouvrir = async () => {
      await page.reload();
      await launch(page).click();
      await field(page).waitFor();
    };
    await launch(page).click();
    await send('Donne-moi des idées.');
    await panel(page).getByText(titre, { exact: false }).last().waitFor();
    await send('note tout dans mets note stp');
    await panel(page).getByText('Note ajoutée.', { exact: true }).waitFor();
    assert.ok(idees.length > 1500);
    assert.equal(demandes[1].historique.at(-1).content, idees);
    assert.equal(bac.rows.notes.text, avant + '\n\n' + idees);
    assert.equal(await notes.inputValue(), bac.rows.notes.text);
    await rouvrir();
    assert.equal(await notes.inputValue(), avant + '\n\n' + idees);

    await send('Donne-moi deux nouvelles idées.');
    await panel(page).getByText(/Priorités du tableau/).waitFor();
    await send('Mets ces idées dans mes notes et crée deux tâches : Brancher Whop et Corriger la couverture Spotify');
    await derniere().getByText(/Tâche « Corriger la couverture Spotify » ajoutée/).waitFor();
    assert.equal(bac.rows.notes.text, avant + '\n\n' + idees + '\n\n' + suiteIdees);
    assert.equal(await notes.inputValue(), bac.rows.notes.text);
    assert.equal(await tache(whop).count(), 1);
    assert.equal(await tache(spotify).count(), 1);
    await rouvrir();
    assert.equal(await notes.inputValue(), bac.rows.notes.text);
    assert.equal(await tache(whop).count(), 1);
    assert.equal(await tache(spotify).count(), 1);

    const avantPanne = bac.rows.notes.text;
    await send('Ajoute ma note de révision, crée les tâches du soir et ouvre le cours.');
    await derniere().getByText(/Préparer les cartes de révision » : échec/).waitFor();
    assert.match(await derniere().innerText(), /Note ajoutée[\s\S]*Relire le chapitre » : en attente/);
    assert.doesNotMatch(await derniere().innerText(), /J’ai tout enregistré/);
    assert.match(await derniere().innerText(), /Quel cours du Cahier veux-tu ouvrir \?/);
    assert.equal(await tache(cartes).count(), 0);
    assert.equal(await tache(chapitre).count(), 0);
    const nombreDemandes = demandes.length;
    await derniere().getByRole('button', { name: 'Réessayer', exact: true }).click();
    await derniere().getByText(/Tâche « Relire le chapitre » ajoutée/).waitFor();
    assert.equal(demandes.length, nombreDemandes, 'la reprise ne relance pas le modèle');
    assert.equal(await notes.inputValue(), avantPanne + '\n\nRévision du soir\n- Préparer les cartes.');
    assert.equal(await tache(cartes).count(), 1);
    assert.equal(await tache(chapitre).count(), 1);

    await derniere().getByRole('button', { name: 'Annuler les ajouts' }).click();
    await derniere().getByText(/Note retirée/).waitFor();
    assert.equal(bac.rows.notes.text, avantPanne);
    assert.equal(await tache(cartes).count(), 0);
    assert.equal(await tache(chapitre).count(), 0);
    assert.equal(await tache(spotify).count(), 1);
    assert.deepEqual(dialogues, []);

    await send('Ouvre mon cours.');
    await derniere().getByText(/Quel cours du Cahier veux-tu ouvrir \?/).waitFor();

    const texteDistant = `${avantPanne}\n\nSaisie depuis le deuxième onglet`;
    const retenirNote = async declencher => {
      let reprendre;
      const pause = new Promise(resolve => { reprendre = resolve; });
      suspendreNote = () => pause;
      const attend = page.waitForRequest(r => r.url().includes('/rest/v1/widget_state') && r.method() === 'PATCH' && !!r.postData()?.includes(noteConcurrente));
      await declencher();
      await attend;
      return () => { suspendreNote = undefined; reprendre(); };
    };
    let reprendre = await retenirNote(() => send('Ajoute la note de test.'));
    try {
      assert.equal(await notes.isEditable(), false, 'la saisie attend la version confirmée');
      // Un autre onglet a enregistré après la lecture de Zvi, avant son PATCH.
      bac.rows.notes = { ...bac.rows.notes, text: texteDistant };
      bac.widgetVersions.notes = new Date(Date.parse(bac.widgetVersions.notes) + 1).toISOString();
    } finally { reprendre(); }
    await derniere().getByText(/Note : échec/).waitFor();
    assert.equal(await notes.inputValue(), texteDistant);
    assert.equal(await notes.isEditable(), true);

    reprendre = await retenirNote(() => derniere().getByRole('button', { name: 'Réessayer', exact: true }).click());
    try {
      assert.equal(await panel(page).getByRole('button', { name: 'Traitement en cours' }).isDisabled(), true);
      await field(page).press('Escape');
      await panel(page).waitFor({ state: 'hidden' });
    } finally { reprendre(); }
    await launch(page).click();
    await derniere().getByRole('button', { name: 'Annuler les ajouts' }).click();
    await derniere().getByText('Note retirée.', { exact: true }).waitFor();
    assert.equal(await notes.inputValue(), texteDistant);
    assert.equal(bac.rows.notes.text, texteDistant);
    const texteLocal = `${texteDistant}\n\nSaisie reprise dans le premier onglet`;
    const sauvegarde = page.waitForResponse(r => r.url().includes('/rest/v1/widget_state') && r.request().method() === 'POST' && r.request().postDataJSON().some(ligne => ligne.widget === 'notes' && ligne.data.text === texteLocal));
    await notes.fill(texteLocal);
    assert.ok((await sauvegarde).ok());
    assert.equal(bac.rows.notes.text, texteLocal);
    await context.close();
  }

  // Réponses pilotées par le service, dont les résultats tardifs après annulation.
  {
    const prototype = path.join(__dirname, '..', 'prototype');
    const { outputFiles: [bundle] } = await build({
      stdin: { contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { ChatIA } from './chat/ChatIA';
        window.zviRequests = [];
        const host = document.createElement('div');
        host.id = 'renzvi-chat';
        document.body.append(host);
        const repondre = (envoi, signal) => new Promise((resolve, reject) => {
          window.zviRequests.push({ envoi, signal, resolve, reject });
        });
        createRoot(host).render(<ChatIA repondre={repondre} />);
      `, resolveDir: prototype, loader: 'tsx' },
      alias: { '@': prototype }, bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
    });
    const prepare = page => page.route('**/dash/chat-ia.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.text }));
    const { page, context } = await open({ width: 1440, height: 900 }, 'expressions', { prepare, profil: 'simple' });
    const avatar = face(page, '#renzvi-chat-panel header');
    const expectPose = expression => pose(page, '#renzvi-chat-panel header', expression);
    await avatar.evaluate(orb => {
      window.zviExpressions = [];
      new MutationObserver(() => window.zviExpressions.push(orb.dataset.expression))
        .observe(orb, { attributes: true, attributeFilter: ['data-expression'] });
    });
    const reactions = () => page.evaluate(() => window.zviExpressions.filter(p => p !== 'idle'));
    const send = async texte => {
      await field(page).fill(texte);
      await panel(page).getByRole('button', { name: 'Envoyer' }).click();
      await expectPose('waiting');
    };
    await launch(page).click();
    await expectPose('idle');
    assert.deepEqual(await reactions(), ['opened']);
    const idle = await eyes(avatar);
    await send('Une question');
    await waitForEyes(page, 2, .8, .9);
    const waiting = await eyes(avatar);
    assert.ok(waiting.pose[0] < idle.pose[0] && waiting.pose[1] < idle.pose[1]);
    const reply = panel(page).locator('[role=log] .chat-ia-reply').first();
    await reply.locator('[data-expression=waiting]').waitFor();
    const dots = reply.locator('.chat-ia-thought svg');
    assert.equal(await dots.locator('circle').count(), 3);
    assert.equal(await dots.evaluate(svg => {
      svg.setCurrentTime(.25);
      return [...svg.querySelectorAll('circle')].some(circle => circle.getBBox().y < 9);
    }), true, 'les points montent pendant la réflexion');
    await shot(page, 'zvi-attente');
    await page.mouse.move(20, 20, { steps: 5 });
    assert.ok(Math.abs((await eyes(avatar)).look[0]) < .05);
    await page.evaluate(() => window.zviRequests[0].resolve('Une réponse complète'));
    const answer = reply.getByText('Une réponse complète', { exact: true });
    await reply.locator('[data-expression=speaking]').waitFor();
    assert.equal(await dots.count(), 0, 'les points disparaissent à la réponse');
    const reveal = await answer.evaluate(n => n.getAnimations()[0]?.effect.getKeyframes().map(frame => frame.clipPath));
    assert.deepEqual(reveal, ['inset(0px 100% 0px 0px)', 'inset(0px)']);
    const characterBox = await box(reply.locator('[data-slot=live-orb]'));
    assert.ok(characterBox.x + characterBox.width < (await box(answer)).x, 'Zvi est à gauche de la réponse');
    await expectPose('idle');
    await reply.locator('[data-expression=speaking]').waitFor({ state: 'detached' });
    await shot(page, 'zvi-reponse');
    assert.deepEqual(await reactions(), ['opened', 'waiting', 'replied']);

    await send('Une autre question');
    await page.evaluate(() => window.zviRequests[1].reject(new Error('Service indisponible')));
    await panel(page).getByText('La réponse n’a pas abouti.').waitFor();
    await panel(page).locator('[role=log] [data-expression=limit]').waitFor();
    await shot(page, 'zvi-erreur');
    await expectPose('idle');
    assert.deepEqual(await reactions(), ['opened', 'waiting', 'replied', 'waiting', 'error']);
    await panel(page).getByRole('button', { name: 'Réessayer' }).click();
    await expectPose('waiting');
    assert.equal(await page.evaluate(() => window.zviRequests[2].envoi.texte), 'Une autre question');
    assert.equal(await panel(page).getByText('Une autre question', { exact: true }).count(), 1);
    await panel(page).getByRole('button', { name: 'Arrêter' }).click();
    await expectPose('idle');
    assert.ok(await page.evaluate(() => window.zviRequests[2].signal.aborted));

    await send('À interrompre en fermant');
    await field(page).focus();
    await page.keyboard.press('Escape');
    await pose(page, '.chat-ia-launch', 'idle');
    assert.ok(await page.evaluate(() => window.zviRequests[3].signal.aborted));
    await page.evaluate(() => {
      window.zviRequests[2].resolve('Réponse annulée');
      window.zviRequests[3].reject(new Error('Erreur annulée'));
    });
    await launch(page).click();
    await expectPose('idle');
    assert.deepEqual((await reactions()).slice(-3), ['waiting', 'waiting', 'opened']);
    assert.equal(await panel(page).getByText(/Réponse annulée|La réponse n’a pas abouti/).count(), 0);
    await context.close();
  }

  // 1 bis. Personnaliser le chat : style Verre (défaut) ou Nuit, quatre personnages ; gardé au rechargement. Plus de faux boutons.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'perso');
    await launch(page).click();
    for (const name of ['Search', 'Think', 'Canvas', 'Voice message']) assert.equal(await panel(page).getByRole('button', { name }).count(), 0, `pas de bouton factice ${name}`);
    const send = panel(page).getByRole('button', { name: 'Envoyer' });
    const attach = panel(page).getByRole('button', { name: 'Joindre une image' });
    await attach.hover();
    await attach.focus();
    await page.waitForTimeout(750);
    assert.equal(await page.locator('#renzvi-chat [title], #renzvi-chat svg title, [role=tooltip]').count(), 0);
    assert.equal(await attach.evaluate(el => el === document.activeElement), true);
    assert.equal(await send.isDisabled(), true, 'Envoyer inactif sans message');
    await field(page).fill('Salut');
    assert.equal(await send.isDisabled(), false);
    await field(page).fill('');
    assert.equal(await panel(page).getAttribute('data-style'), 'verre', 'Verre par défaut');
    const fond = () => panel(page).evaluate(n => getComputedStyle(n).backgroundColor);
    const verre = await fond();
    const perso = panel(page).getByRole('button', { name: 'Personnaliser le chat' });
    assert.equal(await page.locator('#renzvi-chat-perso').isVisible(), false);
    await perso.click();
    assert.equal(await perso.getAttribute('aria-expanded'), 'true');
    await shot(page, 'bureau-perso-verre');
    await panel(page).getByRole('button', { name: 'Nuit' }).click();
    await panel(page).getByRole('button', { name: 'Noir' }).click();
    assert.equal(await panel(page).getAttribute('data-style'), 'nuit');
    assert.notEqual(await fond(), verre, 'le fond change');
    assert.equal(await panel(page).getByRole('button', { name: 'Nuit' }).getAttribute('aria-pressed'), 'true');
    await shot(page, 'bureau-perso-nuit');
    await page.reload();
    await page.waitForSelector('#renzvi-chat .chat-ia-launch');
    await launch(page).click();
    assert.equal(await panel(page).getAttribute('data-style'), 'nuit', 'style gardé au rechargement');
    await panel(page).getByRole('button', { name: 'Personnaliser le chat' }).click();
    assert.equal(await panel(page).getByRole('button', { name: 'Noir' }).getAttribute('aria-pressed'), 'true', 'personnage gardé');
    await panel(page).getByRole('button', { name: 'Couleur du thème' }).click();
    await panel(page).getByRole('button', { name: 'Verre' }).click();
    assert.equal(await panel(page).getAttribute('data-style'), 'verre');
    await context.close();
  }

  // 2. Défilement : le fil défile à l'intérieur du panneau, la page ne bouge pas, et on n'est pas ramené en bas en lisant.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'defile');
    await launch(page).click();
    for (let i = 1; i <= 14; i++) { await field(page).fill(`Message ${i}`); await page.keyboard.press('Enter'); }
    const log = panel(page).locator('[role=log]');
    await page.waitForFunction(() => [...document.querySelectorAll('#renzvi-chat-panel ol > li')].some(li => li.textContent === 'Message 14'));
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
    const m = await log.evaluate(n => ({ top: n.scrollTop, max: n.scrollHeight - n.clientHeight }));
    assert.ok(m.max > 100, 'le fil déborde et défile');
    assert.ok(m.max - m.top < 4, `son propre envoi ramène en bas (${JSON.stringify(m)})`);
    const y0 = await page.evaluate(() => scrollY);
    const lb = await box(log);
    await page.mouse.move(lb.x + lb.width / 2, lb.y + 60);
    await page.mouse.wheel(0, -2000);
    await page.waitForFunction(() => document.querySelector('#renzvi-chat-panel [role=log]').scrollTop === 0, null, { timeout: 3000 }).catch(() => assert.fail('remonté dans le fil'));
    assert.equal(await page.evaluate(() => scrollY), y0, 'la page ne défile pas');
    // Fermer puis rouvrir pendant la lecture : on reste où on était.
    await panel(page).getByRole('button', { name: 'Réduire le chat' }).click();
    assert.equal(await isOpen(page), false);
    await launch(page).click();
    await page.waitForTimeout(100);
    assert.equal(await log.evaluate(n => n.scrollTop), 0, 'la lecture n’est pas interrompue');
    await context.close();
  }

  // 3. Coexistence : appui long sur le chat (pas de roue des modes), Disposer, vue agrandie, verrou.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'ensemble');
    await launch(page).click();
    const pb = await box(panel(page).locator('[role=log]'));
    await page.mouse.move(pb.x + 40, pb.y + 80);
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    assert.equal(await page.locator('dialog.mode-wheel[open]').count(), 0, 'pas de roue des modes depuis le chat');
    await dispose(page);
    assert.equal(await page.locator('#renzvi-chat').isVisible(), false, 'caché pendant Disposer');
    await page.click('#custom-done');
    assert.equal(await isOpen(page), true, 'revient ouvert après Disposer');
    await page.getByRole('button', { name: 'Agrandir Minuteur focus' }).click();
    assert.equal(await page.locator('#renzvi-chat').isVisible(), false, 'caché pendant la vue agrandie');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.documentElement.classList.contains('zoom-lock'));
    await page.evaluate(() => document.body.classList.add('locked'));
    assert.equal(await page.locator('#renzvi-chat').isVisible(), false, 'jamais par-dessus le verrou');
    await page.evaluate(() => document.body.classList.remove('locked'));
    assert.equal(await field(page).inputValue(), '', 'rien n’a été tapé à notre insu');
    await context.close();
  }

  // 4. Présentation Pages : le personnage ne cache pas les points de pagination.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'pages', { query: '&vues=1' });
    await page.locator('#vue-pick').getByRole('button', { name: 'Pages' }).click();
    await page.waitForSelector('.board[data-vue=pages]');
    const dots = page.locator('.pg-dots');
    if (await dots.isVisible()) assert.equal(overlap(await box(dots), await box(launch(page))), false, 'points de pagination dégagés');
    await shot(page, 'pages');
    await context.close();
  }

  // 5. Bureau peu haut et téléphone : panneau compact, commandes fixes et fil défilant.
  for (const [bac, viewport, touch] of [
    ['compactbureau', { width: 1152, height: 520 }, false],
    ['compactmobile', { width: 390, height: 844 }, true],
  ]) {
    srv.bac('plein', bac).abonnement = { plan: 'worker', statut: 'actif' };
    const reponse = Array.from({ length: 16 }, (_, i) => `${i + 1}. Relis une idée du cours et essaie de l’expliquer avec tes propres mots.`).join('\n\n');
    const { page, context } = await open(viewport, bac, {
      labo: 0, touch, reduced: true,
      prepare: page => page.route('**/functions/v1/ia', route => route.fulfill({ json: { ok: true, resultat: { texte: reponse } } })),
    });
    await launch(page).click();
    const p = await box(panel(page));
    assert.ok(inside(p, viewport.width, viewport.height));
    assert.equal(p.width, touch ? 366 : 350);
    assert.equal(p.height, touch ? 460 : 424);
    const log = panel(page).getByRole('log');
    assert.equal((await box(log.locator('[data-slot=live-orb]'))).width, 44);
    const accueil = log.locator('.chat-ia-empty p').first();
    const premierAccueil = await accueil.textContent();
    assert.match(premierAccueil, /\?$/);
    await panel(page).getByRole('button', { name: 'Réduire le chat' }).click();
    await launch(page).click();
    const nouvelAccueil = await accueil.textContent();
    assert.match(nouvelAccueil, /\?$/);
    assert.notEqual(nouvelAccueil, premierAccueil, 'une autre phrase à chaque ouverture');
    await shot(page, `${bac}-vide`);
    await field(page).fill('Comment réviser un cours ?');
    assert.equal(await accueil.textContent(), nouvelAccueil, 'la phrase reste stable pendant la saisie');
    await panel(page).getByRole('button', { name: 'Envoyer' }).click();
    await log.getByText(reponse).waitFor();
    assert.equal(await accueil.count(), 0, 'le fil prend la place de la phrase');
    const controls = [panel(page).locator('header'), panel(page).getByRole('button', { name: 'Joindre une image' }), field(page), panel(page).getByRole('button', { name: 'Envoyer' })];
    const avant = await Promise.all(controls.map(box));
    assert.ok(avant.every(a => inside(a, viewport.width, viewport.height)));
    assert.ok(await log.evaluate(n => n.scrollHeight > n.clientHeight));
    await log.evaluate(n => { n.scrollTop = 0; });
    assert.deepEqual(await Promise.all(controls.map(box)), avant, 'les commandes restent fixes');
    await shot(page, `${bac}-reponse`);
    await context.close();
  }

  // La saisie suit le clavier, y compris si la fenêtre visible de la PWA se décale.
  {
    const { page, context } = await open({ width: 390, height: 844 }, 'tel', { touch: true });
    const b = await box(launch(page));
    assert.ok(inside(b, 390, 844), 'personnage dans l’écran');
    await shot(page, 'telephone-ferme');
    await launch(page).tap();
    assert.equal(await isOpen(page), true);
    await page.waitForFunction(() => !document.getElementById('renzvi-chat-panel').getAnimations().length); // fin de l'animation d'ouverture
    const p = await box(panel(page));
    assert.equal(p.x, 12);
    assert.equal(p.width, 366);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de défilement de côté');
    assert.equal(await launch(page).isVisible(), false, 'le personnage s’efface sous la feuille');
    await field(page).fill('Une question au téléphone');
    assert.equal(await panel(page).getByRole('button', { name: 'Envoyer' }).isEnabled(), true, 'Envoyer actif dès qu’on écrit');
    await page.waitForTimeout(250); // fin du fondu du bouton Envoyer
    await shot(page, 'telephone-ouvert');
    // Clavier virtuel : la partie visible passe à 450 px de haut.
    await page.setViewportSize({ width: 390, height: 450 });
    await page.waitForTimeout(300);
    const send = panel(page).getByRole('button', { name: 'Envoyer' });
    assert.ok(inside(await box(field(page)), 390, 450), 'saisie visible au-dessus du clavier');
    assert.ok(inside(await box(send), 390, 450), 'envoi visible au-dessus du clavier');
    await shot(page, 'telephone-clavier');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      Object.defineProperties(visualViewport, { height: { value: 296, configurable: true }, offsetTop: { value: 52, configurable: true } });
      visualViewport.dispatchEvent(new Event('resize'));
      visualViewport.dispatchEvent(new Event('scroll'));
    });
    const clavier = await box(panel(page));
    assert.ok(clavier.y >= 52 && clavier.y + clavier.height <= 348);
    assert.ok((await box(send)).y + (await box(send)).height <= 348, 'envoi accessible dans la fenêtre visible décalée');
    assert.equal(await field(page).evaluate(el => getComputedStyle(el).fontSize), '16px');
    await panel(page).getByRole('button', { name: 'Réduire le chat' }).tap();
    assert.equal(await isOpen(page), false);
    assert.equal(await launch(page).isVisible(), true);
    await launch(page).tap();
    assert.equal(await field(page).inputValue(), 'Une question au téléphone', 'brouillon gardé');
    await context.close();
  }

  // 6. Mouvement réduit : pas d'animation à l'ouverture.
  {
    const { page, context } = await open({ width: 1440, height: 900 }, 'reduit', { reduced: true, profil: 'simple' });
    await Promise.all([
      waitForEyes(page, 0, 1.19, 1.21),
      launch(page).dispatchEvent('click'),
    ]);
    const orb = face(page, '#renzvi-chat-panel header');
    // La pose d’ouverture est temporaire. Comparer le regard au repos pour isoler l’effet de la souris.
    await pose(page, '#renzvi-chat-panel header', 'idle');
    await waitForEyes(page, 0, .99, 1.01);
    const still = await eyes(orb);
    assert.equal(still.blink, 0, 'pas de clignement en mouvement réduit');
    await page.mouse.move(50, 50);
    assert.deepEqual(await eyes(orb), still);
    assert.equal(await panel(page).evaluate(n => getComputedStyle(n).transitionDuration.split(',').every(d => d.trim() === '0s')), true);
    await context.close();
  }

  assert.deepEqual(errors, [], 'aucune erreur de page');
  await browser.close();
  srv.close?.();
  console.log('chat OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
