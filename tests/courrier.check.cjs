// NODE_PATH=~/pw/node_modules node --test tests/courrier.check.cjs
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const test = require('node:test');
const { chromium, webkit } = require('playwright');
const { start } = require('./demo.cjs');

const clientId = 'flowzvi-test.apps.googleusercontent.com';
const email = 'une-adresse-tres-longue-pour-la-beta@example.fr';
const scope = 'https://www.googleapis.com/auth/gmail.readonly';
const threadLink = id => `https://mail.google.com/mail/u/${encodeURIComponent(email)}/#all/${id}`;
const makeThread = (id, full) => ({
  id, snippet: 'Un suivi à préparer pour vendredi.',
  messages: [...(id === 'fil-0' ? [{
    id: 'message-precedent', internalDate: '1796198400000', labelIds: ['INBOX'],
    payload: {
      headers: [{ name: 'Subject', value: `Suivi ${id}` }, { name: 'From', value: 'Mina Laurent <mina@example.fr>' }],
      ...(full && { mimeType: 'text/plain', body: { data: Buffer.from('Le premier message.').toString('base64url') } }),
    },
  }] : []), {
    id: `message-${id}`, internalDate: String(1796202000000 + Number(id.split('-').at(-1)) * 60_000),
    labelIds: ['INBOX', 'UNREAD', ...(id === 'fil-0' ? ['CATEGORY_SOCIAL', 'STARRED'] : [])],
    payload: {
      headers: [{ name: 'Subject', value: `Suivi ${id}` }, { name: 'From', value: 'Mina Laurent <mina@example.fr>' }],
      ...(full && {
        mimeType: 'text/html',
        body: { data: Buffer.from('<style>style privé</style><p>Voici le document pour vendredi.</p><img src="https://example.org/pixel.png"><script>window.emailScriptRan = true</script>').toString('base64url') },
      }),
    },
  }],
});

test('Mail est réservé à Worker et indique la configuration manquante', async () => {
  const demo = await start();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const url = `${demo.url}/dashboard.html?profil=simple&bac=courriervide`;
    const bac = demo.bac('simple', 'courriervide');
    const actualiserPlan = async (plan, nom) => {
      bac.abonnement = { plan, statut: 'actif' };
      await page.locator('#menu').evaluate(menu => menu.dispatchEvent(new ToggleEvent('toggle', { newState: 'open' })));
      await page.waitForFunction(nom => document.querySelector('#plan-nom').textContent === nom, nom);
    };
    await page.goto(url);
    await page.locator('#open-modes').waitFor();
    const entree = page.locator('#open-courrier');
    assert.equal(await entree.isVisible(), false);
    await actualiserPlan('pro', 'Pro');
    assert.equal(await entree.isVisible(), false);
    await actualiserPlan('worker', 'Worker');
    const command = page.getByRole('button', { name: 'Mail', exact: true });
    await command.waitFor();
    const icon = await command.locator('svg').boundingBox();
    const otherIcon = await page.locator('#open-modes svg').boundingBox();
    assert.equal(icon.x, otherIcon.x);
    assert.equal(icon.width, otherIcon.width);
    await page.locator('#bar-toggle').click();
    assert.equal(await command.locator('span').evaluate(element => getComputedStyle(element).clipPath), 'none');
    await command.click();
    await page.getByRole('heading', { name: 'Retrouve tes mails ici' }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Connecter Gmail' }).isDisabled());
    await page.getByText('La connexion Gmail n’est pas configurée dans cet environnement.').waitFor();
    await page.getByRole('button', { name: 'Agrandir Mail' }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Mail' }).waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.id === 'open-courrier');
    await command.click();
    await page.getByRole('dialog', { name: 'Mail' }).waitFor();
    await page.getByRole('button', { name: 'Agrandir Mail' }).waitFor();
    await actualiserPlan('pro', 'Pro');
    await page.getByRole('dialog', { name: 'Mail' }).waitFor({ state: 'hidden' });
    assert.equal(await entree.isVisible(), false);
  } finally { await browser.close(); demo.close(); }
});

test('Mail lit les conversations, garde le retour mobile et enregistre le lien dans Tâches', async () => {
  const useWebKit = Boolean(process.env.COURRIER_WEBKIT);
  const ids = Array.from({ length: 16 }, (_, index) => `fil-${index}`);
  let expired = false;
  let consentCount = 0;
  let fullReads = 0;
  function mockGmail(url, authorization, method) {
    assert.equal(authorization, 'Bearer test-token');
    assert.equal(method, 'GET');
    const name = url.pathname.split('/').at(-1);
    if (name === 'profile') { consentCount++; return { json: { emailAddress: email } }; }
    if (expired) return { status: 401, json: {} };
    if (name === 'threads') {
      const rows = url.searchParams.get('labelIds') === 'CATEGORY_SOCIAL' ? ids.slice(0, 1) : ids;
      return { json: { threads: rows.map(id => ({ id })) } };
    }
    const full = url.searchParams.get('format') === 'full';
    if (full) fullReads++;
    return { json: makeThread(name, full) };
  }
  const demo = await start(0, useWebKit ? mockGmail : undefined);
  demo.bac('simple', 'courrier').abonnement = { plan: 'worker', statut: 'actif' };
  const browser = await (useWebKit ? webkit : chromium).launch();
  const out = process.env.COURRIER_SCREENSHOTS;
  if (out) mkdirSync(out, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let trackerLoaded = false;
    await page.route('https://example.org/pixel.png', route => { trackerLoaded = true; return route.abort(); });
    await page.addInitScript(id => document.addEventListener('DOMContentLoaded', () => {
      const gmail = document.querySelector('meta[name="flowzvi-gmail-client-id"]');
      gmail.content = id;
      delete gmail.dataset.origin;
      document.querySelector('meta[name="flowzvi-gmail-icon"]').content = '/dash/google-g.png';
    }), clientId);
    await page.addInitScript(({ clientId, scope, useWebKit }) => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: text => { window.copiedDraft = text; return Promise.resolve(); } },
      });
      window.googleConsentRequests = 0;
      window.google = { accounts: { oauth2: { initTokenClient(config) {
        if (config.client_id !== clientId || config.scope !== scope || config.include_granted_scopes !== false) {
          throw Error('Autorisation trop large');
        }
        return { requestAccessToken() {
          window.googleConsentRequests++;
          config.callback({ access_token: 'test-token', expires_in: 3600, scope });
        } };
      } } } };
      if (useWebKit) {
        // La simulation évite les requêtes externes que WebKit refuse dans ce navigateur de test.
        const fetch = window.fetch.bind(window);
        window.fetch = (input, init) => typeof input === 'string' && input.startsWith('https://gmail.googleapis.com/')
          ? fetch(input.replace('https://gmail.googleapis.com/', '/__gmail/'), init)
          : fetch(input, init);
      }
    }, { clientId, scope, useWebKit });
    if (!useWebKit) await page.route('https://gmail.googleapis.com/gmail/v1/users/me/**', async route => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization' };
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      return route.fulfill({ headers, ...mockGmail(new URL(request.url()), request.headers().authorization, request.method()) });
    });
    await page.goto(`${demo.url}/dashboard.html?profil=simple&bac=courrier&pages=1`);
    const command = page.getByRole('button', { name: 'Mail', exact: true });
    await command.waitFor();
    const dashboardBefore = await page.locator('#board').boundingBox();
    const welcomeBefore = await page.locator('#hello').textContent();
    await command.click();
    await page.getByRole('button', { name: 'Continuer avec Google' }).click();
    const dialog = page.getByRole('dialog', { name: 'Mail' });
    const firstRow = dialog.locator('.courrier-row').first();
    const gmailAlert = dialog.getByRole('alert');
    await firstRow.or(gmailAlert).first().waitFor();
    assert.ok(await firstRow.isVisible(), `${await dialog.innerText()} (Google : ${await page.evaluate(() => window.googleConsentRequests)}, profil : ${consentCount})`);
    const expand = dialog.getByRole('button', { name: 'Agrandir Mail' });
    const reduce = dialog.getByRole('button', { name: 'Réduire Mail' });
    const dock = await dialog.boundingBox();
    assert.equal(await dialog.evaluate(panel => panel.getAnimations().length), 0);
    const resizeButton = await expand.boundingBox();
    const title = await dialog.getByRole('heading', { name: 'Mail', exact: true }).boundingBox();
    const close = dialog.getByRole('button', { name: 'Fermer Mail' });
    assert.ok(dock.width >= 0.60 * 1440 && dock.width <= 0.65 * 1440 && dock.x + dock.width >= 1420);
    assert.ok(title.x < resizeButton.x && resizeButton.x < (await close.boundingBox()).x);
    assert.equal(await dialog.locator('h1 use[href="#renzvi-square"]').count(), 4);
    assert.deepEqual(await page.locator('#board').boundingBox(), dashboardBefore);
    assert.equal(await page.locator('#hello').textContent(), welcomeBefore);
    assert.equal(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').backgroundColor), 'rgba(0, 0, 0, 0)');
    assert.equal(await dialog.getByRole('region', { name: 'Message ouvert' }).isVisible(), true);
    assert.equal(await dialog.locator('.courrier-row[aria-current]').count(), 0);
    assert.equal(fullReads, 0);
    const dockColumns = await dialog.locator('[data-mail-pane]').evaluateAll(columns => columns.map(column => column.getBoundingClientRect().width));
    assert.ok(dockColumns[0] > 135 && dockColumns[1] >= 245 && dockColumns[2] >= 298);
    await dialog.locator('.courrier-row').first().click();
    await dialog.getByText('Voici le document pour vendredi.').waitFor();
    if (out) await page.screenshot({ path: `${out}/courrier-panneau.png` });
    await dialog.getByRole('button', { name: 'Répondre', exact: true }).click();
    const reply = dialog.getByRole('textbox', { name: 'Ta réponse' });
    await reply.fill('Je te réponds vendredi.');
    await dialog.getByRole('button', { name: 'Copier le texte' }).click();
    await dialog.getByText('Texte copié.').waitFor();
    assert.equal(await page.evaluate(() => window.copiedDraft), 'Je te réponds vendredi.');
    await expand.click();
    assert.ok((await dialog.boundingBox()).width > 1400);
    assert.equal(await reply.inputValue(), 'Je te réponds vendredi.');
    assert.equal(await dialog.getByRole('link', { name: 'Continuer dans Gmail' }).getAttribute('href'), threadLink(ids[0]));
    await dialog.getByRole('button', { name: 'Masquer la réponse' }).click();
    assert.equal(await dialog.getByRole('link', { name: 'Ouvrir dans Gmail' }).getAttribute('href'), threadLink(ids[0]));
    const account = page.getByLabel('Réglages du compte Gmail');
    const headerBefore = await account.boundingBox();
    assert.equal(await dialog.locator('img').count(), 1);
    const folders = await dialog.getByRole('navigation', { name: 'Dossiers' }).boundingBox();
    const conversations = await dialog.getByRole('region', { name: 'Conversations' }).boundingBox();
    const reader = await dialog.getByRole('region', { name: 'Message ouvert' }).boundingBox();
    assert.ok(folders.x < conversations.x && conversations.x < reader.x);
    const splitter = dialog.getByRole('separator', { name: 'Redimensionner les dossiers' });
    await splitter.focus();
    await splitter.press('ArrowRight');
    await page.waitForFunction(width => document.querySelector('#mail-folders').getBoundingClientRect().width > width, folders.width);
    await splitter.press('ArrowLeft');
    const sort = dialog.getByRole('button', { name: 'Trier les conversations' });
    await sort.click();
    await dialog.getByRole('menuitemradio', { name: 'Plus récents' }).click();
    await dialog.locator('.courrier-row').first().getByText(`Suivi ${ids.at(-1)}`, { exact: true }).waitFor();
    await sort.click();
    await dialog.getByRole('menuitemradio', { name: 'Ordre Gmail' }).click();
    await dialog.locator('.courrier-row').first().click();
    await dialog.getByText('Voici le document pour vendredi.').waitFor();
    assert.equal(await dialog.getByText('Le premier message.').count(), 0);
    const earlier = dialog.getByRole('button', { name: '1 message précédent' });
    await earlier.click();
    await dialog.getByText('Le premier message.').waitFor();
    await earlier.click();
    assert.deepEqual(await account.boundingBox(), headerBefore);
    assert.equal(trackerLoaded, false);
    assert.equal(await page.evaluate(() => window.emailScriptRan), undefined);
    assert.equal(await dialog.getByRole('link', { name: 'Ouvrir dans Gmail' }).getAttribute('href'), threadLink(ids[0]));
    if (out) {
      await page.screenshot({ path: `${out}/courrier-clair.png` });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.body.classList.add('has-wall'); });
      await page.screenshot({ path: `${out}/courrier-verre-sombre.png` });
    }
    await reduce.click();
    assert.deepEqual(await dialog.boundingBox(), dock);
    assert.equal(await dialog.getByRole('link', { name: 'Ouvrir dans Gmail' }).getAttribute('href'), threadLink(ids[0]));
    assert.equal(await dialog.getByRole('region', { name: 'Conversations', exact: true }).isVisible(), true);
    await dialog.getByRole('button', { name: 'Nouveau mail', exact: true }).click();
    await dialog.getByRole('textbox', { name: 'Destinataire' }).fill('destinataire@example.fr');
    await dialog.getByRole('textbox', { name: 'Objet' }).fill('Réunion du jeudi');
    await dialog.getByRole('textbox', { name: 'Message', exact: true }).fill('Mon brouillon.');
    await expand.click();
    await reduce.click();
    assert.equal(await dialog.getByRole('textbox', { name: 'Message', exact: true }).inputValue(), 'Mon brouillon.');
    const compose = new URL(await dialog.getByRole('link', { name: 'Continuer dans Gmail' }).getAttribute('href'));
    assert.equal(compose.searchParams.get('to'), 'destinataire@example.fr');
    assert.equal(compose.searchParams.get('su'), 'Réunion du jeudi');
    assert.equal(compose.searchParams.has('body'), false);
    await dialog.getByRole('button', { name: 'Retour', exact: true }).click();
    await page.setViewportSize({ width: 768, height: 900 });
    await page.waitForFunction(() => {
      const folders = document.querySelector('#mail-folders').getBoundingClientRect();
      const reader = document.querySelector('#mail-reader').getBoundingClientRect();
      const group = document.querySelector('.mail-group').getBoundingClientRect();
      return folders.width === 55 && Math.abs(reader.right - group.right) < 1;
    });
    if (out) await page.screenshot({ path: `${out}/courrier-compact.png` });
    await expand.click();
    await page.setViewportSize({ width: 320, height: 670 });
    await reduce.click();
    assert.ok((await dialog.boundingBox()).width < 320);
    assert.equal(await dialog.getByRole('region', { name: 'Conversations', exact: true }).isVisible(), false);
    const back = dialog.getByRole('button', { name: 'Conversations', exact: true });
    await back.click();
    assert.equal(await dialog.getByRole('navigation', { name: 'Dossiers' }).isVisible(), false);
    await dialog.getByRole('button', { name: 'Ouvrir les dossiers' }).click();
    const drawer = dialog.getByRole('dialog', { name: 'Dossiers' });
    await drawer.getByRole('button', { name: 'Réseaux sociaux' }).click();
    await drawer.waitFor({ state: 'hidden' });
    await dialog.getByRole('heading', { name: 'Réseaux sociaux' }).waitFor();
    await dialog.locator('.courrier-row').first().waitFor();
    assert.equal(await dialog.locator('.courrier-row').count(), 1);
    await dialog.getByRole('button', { name: 'Ouvrir les dossiers' }).click();
    if (out) await page.screenshot({ path: `${out}/courrier-dossiers.png` });
    await drawer.getByRole('button', { name: 'Réception' }).click();
    await dialog.locator('.courrier-row').nth(10).waitFor();
    await dialog.getByRole('button', { name: 'Nouveau mail', exact: true }).click();
    const composerBody = dialog.getByRole('textbox', { name: 'Message', exact: true });
    assert.equal(await composerBody.inputValue(), 'Mon brouillon.');
    await composerBody.focus();
    await page.setViewportSize({ width: 320, height: 400 });
    const mobileClose = await close.boundingBox();
    assert.ok(mobileClose.y >= 0 && mobileClose.y + mobileClose.height < 400);
    await page.setViewportSize({ width: 320, height: 670 });
    await dialog.getByRole('button', { name: 'Retour', exact: true }).click();
    const search = dialog.getByRole('searchbox', { name: 'Rechercher dans les mails' });
    await search.fill('suivi');
    await search.press('Enter');
    await dialog.locator('.courrier-row').nth(10).waitFor();
    if (out) await page.screenshot({ path: `${out}/courrier-liste-mobile.png` });
    const scroll = dialog.locator('.courrier-list .courrier-scroll');
    const row = dialog.locator('.courrier-row').nth(10);
    await row.scrollIntoViewIfNeeded();
    const scrollBefore = await scroll.evaluate(element => element.scrollTop);
    assert.ok(scrollBefore > 0);
    await row.click();
    await dialog.getByText('Voici le document pour vendredi.').waitFor();
    const fits = await dialog.evaluate(element => element.scrollWidth === element.clientWidth);
    assert.equal(fits, true);
    if (out) await page.screenshot({ path: `${out}/courrier-mobile.png` });
    await dialog.getByRole('button', { name: 'Créer une tâche' }).click();
    await dialog.getByText('Tâche enregistrée').waitFor();
    await back.click();
    await page.waitForFunction(expected => document.querySelector('.courrier-list .courrier-scroll').scrollTop === expected, scrollBefore);
    assert.equal(await search.inputValue(), 'suivi');
    await page.waitForFunction(button => button === document.activeElement, await row.elementHandle());
    await account.click();
    await dialog.getByText(email, { exact: true }).last().waitFor();
    await account.click();
    await row.click();
    await dialog.getByRole('button', { name: 'Créer une tâche' }).click();
    await dialog.getByText('Tâche enregistrée').waitFor();
    assert.equal(demo.bac('simple', 'courrier').rows.taches.items.filter(task => task.source === threadLink(ids[10])).length, 1);
    expired = true;
    await back.click();
    await dialog.getByRole('button', { name: 'Non lus' }).click();
    await dialog.getByText('Ta connexion Gmail a expiré').waitFor();
    await dialog.getByRole('button', { name: 'Reconnecter Gmail' }).waitFor();
    assert.equal(await dialog.locator('.courrier-row').count(), 0);
    assert.equal(consentCount, 1);
    expired = false;
    await dialog.getByRole('button', { name: 'Reconnecter Gmail' }).click();
    await dialog.locator('.courrier-row').first().waitFor();
    assert.equal(consentCount, 2);
    await close.click();
    await page.setViewportSize({ width: 1440, height: 900 });
    const task = page.getByRole('link', { name: `Ouvrir la conversation Gmail de « Suivi ${ids[10]} »` });
    await task.waitFor();
    assert.equal(await task.getAttribute('href'), threadLink(ids[10]));

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await command.click();
    const enter = await dialog.evaluate(el => {
      const [animation] = el.getAnimations();
      animation.pause();
      animation.currentTime = 0;
      const start = el.getBoundingClientRect().x;
      animation.finish();
      return { start, end: el.getBoundingClientRect().x, duration: animation.effect.getTiming().duration };
    });
    assert.ok(enter.start >= 1440 && enter.end < 1440);
    assert.equal(enter.duration, 200);
    await dialog.locator('.courrier-row').first().waitFor();
    assert.equal(consentCount, 2);
    assert.equal(await page.evaluate(() => window.googleConsentRequests), 2);
    assert.deepEqual(await dialog.boundingBox(), dock);
    const exit = await close.evaluate(async button => {
      const panel = button.closest('dialog');
      button.click();
      const [animation] = panel.getAnimations();
      const duration = animation.effect.getTiming().duration;
      const endpoint = new DOMMatrix(animation.effect.getKeyframes().at(-1).transform).m41 + panel.offsetLeft;
      const positions = [];
      while (panel.open) {
        positions.push(panel.getBoundingClientRect().x);
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      return { positions, duration, endpoint };
    });
    assert.ok(exit.positions.some(position => position > dock.x + 100), JSON.stringify(exit.positions));
    assert.ok(exit.endpoint >= 1440);
    assert.equal(exit.duration, 200);
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    await task.waitFor();
    assert.equal(await task.getAttribute('href'), threadLink(ids[10]));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); demo.close(); }
});
