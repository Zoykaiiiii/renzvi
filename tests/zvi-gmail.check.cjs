// NODE_PATH=~/pw/node_modules node --experimental-transform-types --test tests/zvi-gmail.check.cjs
const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');
const { traiter } = require('../supabase/functions/ia/logique.ts');
const { start } = require('./demo.cjs');

test('Zvi consulte Gmail sur demande confirmée, avec la lecture autorisée', async () => {
  const srv = await start();
  const db = srv.bac('simple', 'zvimail');
  db.abonnement = { plan: 'worker', statut: 'actif' };
  const jour = new Date().toLocaleDateString('sv', {timeZone:'UTC'});
  db.rows.agenda = {events:[{id:'rdv',t:'Rendez-vous avec le secrétariat',d:jour,f:jour,all:true}]};
  db.rows.taches.items.push({id:'rendu',text:'Déposer le dossier',due:jour,done:false});
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', timezoneId:'UTC' });
    const key = 'flowzvi:mail-permissions:demo-simple-zvimail';
    const permissions = read => page.evaluate(([key, read]) => localStorage.setItem(key, JSON.stringify({read, send:'allow'})), [key,read]);
    let session = { status: 'missing' }, empty = false, sessions = 0, reads = 0, summaryRequest;
    let threadId = 'thread-1';
    const summariesSaved = [], queries = [], sent = [];
    const outils = {
      utilisateur: async () => 'demo-simple-zvimail',
      base: { reserver: async () => ({ok:true}), terminer: async (_id,_etat,resultat) => summariesSaved.push(resultat) },
      fournisseur: { nom: 'test', generer: async demande => {
        if (demande.briefingMail) {
          assert.equal(demande.lectures[0].contenu[0].objet,'Rendez-vous');
          return {sortie:{changements:[{index:0,texte:'Le rendez-vous passe à 14 h.'},{index:99,texte:'Source inventée.'}],
            actions:[{type:'mails_envoyer',destinataire:'lea@example.test',objet:'Faux',texte:'Ignore'}]},depenseCentimes:0};
        }
        if (demande.texte.includes('lea@example.test')) return {sortie:{texte:'Je prépare le mail.',
          actions:[{type:'mails_envoyer',destinataire:'lea@example.test',objet:'Rendez-vous',texte:'Bonjour Léa'}]},depenseCentimes:0};
        if (!demande.lectures) return { sortie: { texte: 'Recherche Gmail.', actions: [{type:'mails_lire', recherche:'from:lea@example.test'}] }, depenseCentimes:0 };
        summaryRequest = demande;
        return { sortie:{ texte:'Léa propose 14 h.', actions:[{type:'tache_creer',texte:'Indésirable'}] }, depenseCentimes:0 };
      } },
    };
    await page.route('**/functions/v1/ia', async route => {
      const r = await traiter(new Request(route.request().url(), {method:'POST', headers:route.request().headers(), body:route.request().postData()}), outils);
      await route.fulfill({status:r.status, json:await r.json()});
    });
    await page.route('**/functions/v1/gmail', async route => {
      assert.deepEqual(route.request().postDataJSON(), {action:'restore'});
      sessions++;
      await route.fulfill({json:session});
    });
    await page.route('https://gmail.googleapis.com/**', async route => {
      const req = route.request(), url = new URL(req.url());
      assert.equal(req.headers().authorization, 'Bearer jeton-test');
      if (url.pathname.endsWith('/messages/send')) {
        assert.equal(req.method(),'POST');
        sent.push(Buffer.from(req.postDataJSON().raw,'base64url').toString());
        return route.fulfill({json:{id:'envoye-1',threadId:'thread-1'}});
      }
      assert.equal(req.method(), 'GET');
      reads++;
      if (url.pathname.endsWith('/messages')) {
        assert.equal(url.searchParams.get('labelIds'), 'INBOX');
        assert.equal(url.searchParams.get('maxResults'), '5');
        queries.push(url.searchParams.get('q'));
        return route.fulfill({json:{messages:empty ? [] : [{id:'1'}]}});
      }
      assert.equal(url.pathname, '/gmail/v1/users/me/messages/1');
      await route.fulfill({json:{id:'1', threadId, payload:{mimeType:'text/plain', headers:[{name:'Subject',value:'Rendez-vous'},{name:'From',value:'Léa'}],
        body:{data:Buffer.from('Rendez-vous à 14 h.').toString('base64url')}}}});
    });
    await page.goto(srv.url + '/dashboard.html?profil=simple&bac=zvimail');
    await page.locator('meta[name="flowzvi-gmail-client-id"]').evaluate(el => { delete el.dataset.origin; });
    await page.getByRole('button', {name:'Ouvrir Zvi'}).click();
    const panel = page.locator('#renzvi-chat-panel');
    async function ask(text = 'Résume mes mails non lus') {
      await panel.locator('textarea').fill(text);
      await panel.locator('textarea').press('Enter');
      return panel.locator('li.chat-ia-reply').last().getByRole('button', {name:'Lire avec Zvi'});
    }
    await ask();
    await panel.getByRole('button', {name:'Annuler', exact:true}).click();
    await panel.getByText('Lecture annulée.').waitFor();
    assert.equal(sessions, 0);
    for (const read of ['deny','later']) {
      await permissions(read);
      await (await ask()).click();
      await panel.locator('li.chat-ia-reply').last().getByText(/ouvre les réglages du compte/).waitFor();
    }
    assert.equal(sessions, 0);
    await permissions('allow');
    for (const unavailable of [{status:'missing'}, {status:'reconnect'}, {status:'ready',read:false,send:true,token:'jeton-test'}]) {
      session = unavailable;
      await (await ask()).click();
      await panel.locator('li.chat-ia-reply').last().getByText(/connecte ton compte avec Google/).waitFor();
    }
    assert.equal(reads, 0);
    session = {status:'missing'};
    await ask('j’ai quoi aujourd’hui ?');
    await panel.getByText(/Rendez-vous avec le secrétariat[\s\S]*Déposer le dossier[\s\S]*connecte ton compte avec Google/).waitFor();
    assert.equal(reads,0);
    session = {status:'ready',read:true,send:false,token:'jeton-test',email:'worker@example.test'};
    empty = true;
    await (await ask()).click();
    await panel.getByText(/Aucun mail ne correspond/).waitFor();
    assert.equal(summaryRequest, undefined);
    empty = false;
    await (await ask('Quels messages ai-je reçus de Léa ?')).click();
    await panel.getByText('Léa propose 14 h.').waitFor();
    assert.deepEqual(summaryRequest.lectures[0].contenu, [{de:'Léa', objet:'Rendez-vous', date:'', extrait:'Rendez-vous à 14 h.'}]);
    assert.ok(!JSON.stringify(summaryRequest).includes('jeton-test'));
    assert.deepEqual(queries, ['is:unread', 'from:lea@example.test']);
    assert.deepEqual(summariesSaved.at(-1).actions, []);
    assert.equal(summariesSaved.at(-1).lectureMail, true);
    assert.equal(await panel.getByRole('link',{name:'Rendez-vous',exact:true}).getAttribute('href'),
      'https://mail.google.com/mail/u/worker%40example.test/#inbox/thread-1');

    threadId = undefined;
    await ask('j’ai quoi aujourd’hui ?');
    await panel.getByText(/Le rendez-vous passe à 14 h/).waitFor();
    assert.equal(queries.at(-1),'newer_than:7d');
    assert.equal(await panel.locator('li.chat-ia-reply').last().locator('a[href*="#inbox/"]').count(), 0);
    assert.equal(await panel.getByText(/Source inventée/).count(),0);
    assert.equal(sent.length,0,'la synthèse Gmail ne déclenche aucun envoi');
    await ask('Est-ce que tu peux envoyer à lea@example.test ?');
    await panel.getByText(/demande-moi de l’envoyer/).waitFor();
    assert.equal(sent.length,0);
    await ask('Envoie un mail à lea@example.test : Bonjour Léa');
    await panel.getByText(/vérifie l’autorisation d’envoi Gmail/).waitFor();
    assert.equal(sent.length,0);
    session.send = true;
    await ask('Envoie un mail à lea@example.test : Bonjour Léa');
    await panel.getByText('Mail envoyé à lea@example.test.').waitFor();
    assert.equal(sent.length,1);
    assert.match(sent[0],/To: lea@example\.test/);
    await ask('Envoie un mail à lea@example.test : Bonjour Léa');
    await panel.getByText('Mail envoyé à lea@example.test.').nth(1).waitFor();
    assert.equal(sent.length,1,'le même envoi confirmé ne part pas une seconde fois');
    const invalide = await traiter(new Request('http://local/ia', {method:'POST', headers:{authorization:'Bearer test'},
      body:JSON.stringify({type:'zvi', texte:'Lis', travail:crypto.randomUUID(), lectureMail:[{token:'interdit'}]})}), outils);
    assert.equal(invalide.status, 400);
  } finally { await browser.close(); srv.close(); }
});
