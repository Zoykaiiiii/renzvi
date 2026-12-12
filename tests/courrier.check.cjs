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
const testImage = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');
const messageHtml = remoteImage => `<style>style privé</style><img src="cid:logo%40exemple" alt="Logo intégré" width="32"><p>Voici le document pour vendredi.</p><img src="cid:plan" alt="Plan intégré"><p>Fin du message.</p><img srcset="${remoteImage} 2x" alt="Image distante"><table><tr><td background="${remoteImage}"></td></tr></table><script>window.emailScriptRan = true</script>`;
const makeThread = (id, full, remoteImage) => ({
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
      headers: [
        { name: 'Subject', value: `Suivi ${id}` },
        { name: 'From', value: 'Mina Laurent <mina@example.fr>' },
        { name: 'Message-ID', value: `<${id}@example.fr>` },
      ],
      ...(full && {
        mimeType: 'multipart/related',
        parts: [
          { mimeType: 'text/html', body: id === 'fil-0' ? { data: '', attachmentId: 'html-test' } : { data: Buffer.from(messageHtml(remoteImage)).toString('base64url') } },
          { mimeType: 'image/gif', headers: [{ name: 'Content-ID', value: '<logo@exemple>' }], body: { data: testImage.toString('base64url') } },
          { mimeType: 'image/gif', filename: 'plan.gif', headers: [{ name: 'Content-ID', value: '<plan>' }], body: { attachmentId: 'plan-test' } },
        ],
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
    bac.rows.ecran.look = { theme: 'light', fini: 'poli', poliFlou: 16, titre: 'fraunces', texte: 'inter', coins: 'nets' };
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
    const modal = page.getByRole('dialog', { name: 'Connecter Gmail' });
    const close = modal.getByRole('button', { name: 'Fermer Mail' });
    const cancel = modal.getByRole('button', { name: 'Annuler' });
    assert.ok(await modal.getByRole('button', { name: 'Continuer avec Google' }).isDisabled());
    await modal.getByText('La connexion Gmail n’est pas configurée dans cet environnement.').waitFor();
    const style = await modal.evaluate(el => ({
      color: getComputedStyle(el).color,
      bodyColor: getComputedStyle(document.body).color,
      radius: getComputedStyle(el).borderRadius,
      filter: getComputedStyle(el).backdropFilter,
      titleFont: getComputedStyle(el.querySelector('h1')).fontFamily,
      textFont: getComputedStyle(el.querySelector('p')).fontFamily,
    }));
    assert.equal(style.color, style.bodyColor);
    assert.equal(style.radius, '8px');
    assert.match(style.filter, /^blur\(16px\)/);
    assert.match(style.titleFont, /^Fraunces/);
    assert.match(style.textFont, /^Inter/);
    assert.ok(await close.evaluate(el => document.activeElement === el));
    await page.keyboard.press('Tab');
    assert.ok(await cancel.evaluate(el => document.activeElement === el));
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.id === 'open-courrier');
    await command.click();
    await cancel.click();
    await modal.waitFor({ state: 'hidden' });
    await command.click();
    await close.press('Enter');
    await modal.waitFor({ state: 'hidden' });
    await command.click();
    await modal.waitFor();
    await actualiserPlan('pro', 'Pro');
    await modal.waitFor({ state: 'hidden' });
    assert.equal(await entree.isVisible(), false);
  } finally { await browser.close(); demo.close(); }
});

test('Mail lit les conversations, garde le retour mobile et enregistre le lien dans Tâches', async () => {
  const useWebKit = Boolean(process.env.COURRIER_WEBKIT);
  const ids = Array.from({ length: 16 }, (_, index) => `fil-${index}`);
  let expired = false;
  let linked = false;
  let consentCount = 0;
  let wantsSend = false;
  let sendAllowed = false;
  let sentCount = 0;
  let sentMessage;
  let restoreCount = 0;
  let accessNumber = 0;
  let rejectedToken;
  let fullReads = 0;
  function mockGmail(url, authorization, method) {
    assert.match(authorization, /^Bearer test-token-\d+$/);
    if (url.pathname.endsWith('/messages/send')) {
      assert.equal(method, 'POST');
      assert.equal(sendAllowed, true);
      sentCount++;
      return { json: { id: 'envoye' } };
    }
    assert.equal(method, 'GET');
    const name = url.pathname.split('/').at(-1);
    if (expired || authorization === rejectedToken) return { status: 401, json: {} };
    if (name === 'html-test') return { json: { data: Buffer.from(messageHtml(remoteImage)).toString('base64url') } };
    if (name === 'plan-test') return { json: { data: testImage.toString('base64url') } };
    if (name === 'threads') {
      const rows = url.searchParams.get('labelIds') === 'CATEGORY_SOCIAL' ? ids.slice(0, 1) : ids;
      return { json: { threads: rows.map(id => ({ id })) } };
    }
    const full = url.searchParams.get('format') === 'full';
    if (full) fullReads++;
    return { json: makeThread(name, full, remoteImage) };
  }
  const ready = () => ({ status: 'ready', email, token: `test-token-${++accessNumber}`, expiresAt: Date.now() + 3600_000, read: true, send: sendAllowed });
  const state = () => `test-state-${consentCount}`;
  const demo = await start(0, {
    mockGmail: useWebKit ? mockGmail : undefined,
    gmailSession(body, headers) {
      assert.match(headers.authorization, /^Bearer /);
      assert.equal(headers['x-requested-with'], 'XmlHttpRequest');
      if (body.action === 'start') {
        consentCount++;
        assert.equal(body.read, true);
        wantsSend = body.send;
        if (wantsSend) assert.equal(body.sameAccount, true);
        const params = new URLSearchParams({ state: state(), redirect_uri: `${demo.url}/gmail-retour.html`, scope });
        return { status: 'authorize', url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` };
      }
      if (body.action === 'finish') {
        assert.equal(body.state, state());
        assert.equal(body.code, 'test-code');
        linked = true;
        sendAllowed = wantsSend;
        return ready();
      }
      if (body.action === 'disconnect') {
        linked = false;
        return { status: 'missing' };
      }
      assert.equal(body.action, 'restore');
      restoreCount++;
      if (!linked) return { status: 'missing' };
      return expired ? { status: 'reconnect', email } : ready();
    },
  });
  const remoteImage = useWebKit ? `${demo.url}/dash/google-g.png?mail-image` : 'https://example.org/pixel.png';
  demo.bac('simple', 'courrier').abonnement = { plan: 'worker', statut: 'actif' };
  demo.bac('simple', 'courrier').rows.ecran.look = { theme: 'dark', fini: 'classique' };
  const browser = await (useWebKit ? webkit : chromium).launch();
  const out = process.env.COURRIER_SCREENSHOTS;
  if (out) mkdirSync(out, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let trackerLoaded = false;
    page.on('request', request => { if (request.url() === remoteImage) trackerLoaded = true; });
    if (!useWebKit) await page.route(remoteImage, route => route.fulfill({ contentType: 'image/gif', body: testImage }));
    await page.addInitScript(id => document.addEventListener('DOMContentLoaded', () => {
      const gmail = document.querySelector('meta[name="flowzvi-gmail-client-id"]');
      if (!gmail) return;
      gmail.content = id;
      delete gmail.dataset.origin;
    }), clientId);
    await page.addInitScript(useWebKit => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: text => { window.copiedDraft = text; return Promise.resolve(); } },
      });
      if (useWebKit) {
        // La simulation évite les requêtes externes que WebKit refuse dans ce navigateur de test.
        const fetch = window.fetch.bind(window);
        window.fetch = (input, init) => typeof input === 'string' && input.startsWith('https://gmail.googleapis.com/')
          ? fetch(input.replace('https://gmail.googleapis.com/', '/__gmail/'), init)
          : fetch(input, init);
      }
    }, useWebKit);
    await page.route('https://accounts.google.com/o/oauth2/v2/auth?**', route => {
      const params = new URL(route.request().url()).searchParams;
      const callback = new URL(params.get('redirect_uri'));
      callback.searchParams.set('state', params.get('state'));
      callback.searchParams.set('code', 'test-code');
      return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(callback.href)})</script>` });
    });
    if (!useWebKit) await page.route('https://gmail.googleapis.com/gmail/v1/users/me/**', async route => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (request.method() === 'POST') sentMessage = request.postDataJSON();
      return route.fulfill({ headers, ...mockGmail(new URL(request.url()), request.headers().authorization, request.method()) });
    });
    await page.goto(`${demo.url}/dashboard.html?profil=simple&bac=courrier&pages=1`);
    const command = page.getByRole('button', { name: 'Mail', exact: true });
    await command.waitFor();
    const dashboardBefore = await page.locator('#board').boundingBox();
    const modeBefore = await page.locator('#bar-mode-name').textContent();
    await command.click();
    const setup = page.getByRole('dialog', { name: 'Connecter Gmail' });
    const continueWithGoogle = setup.getByRole('button', { name: 'Continuer avec Google' });
    await setup.getByText('Consulte tes mails et transforme un message en tâche.').waitFor();
    assert.ok(await continueWithGoogle.isDisabled());
    await setup.getByRole('group', { name: 'Lire mes mails' }).getByRole('radio', { name: 'Autoriser' }).check();
    assert.ok(await setup.getByRole('group', { name: 'Envoyer des mails' }).getByRole('radio', { name: 'Plus tard' }).isChecked());
    await page.locator('.courrier-google:enabled').waitFor();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const box = await setup.boundingBox();
      assert.equal(box.width, Math.min(440, width - 16));
      assert.ok(Math.abs(box.x + box.width / 2 - width / 2) < 1);
      assert.ok(Math.abs(box.y + box.height / 2 - 450) < 1);
      assert.equal(await setup.locator('.courrier-connect').evaluate(el => getComputedStyle(el).padding), '28px');
      assert.equal(await setup.locator('h1').evaluate(el => getComputedStyle(el).fontSize), '22px');
      assert.equal(await setup.locator('#courrier-description').evaluate(el => getComputedStyle(el).fontSize), '14px');
      const logos = await setup.locator('.courrier-connect-logos > *').evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()));
      assert.ok(logos.every(icon => Math.abs(icon.x + icon.width / 2 - width / 2) < 1), JSON.stringify({ width, box, logos }));
      assert.ok(logos[0].bottom < logos[1].top && logos[1].bottom < logos[2].top);
      assert.ok([logos[0], logos[2]].every(icon => icon.width === 48 && icon.height === 48));
      assert.deepEqual(await setup.locator('.courrier-connect-tile').evaluateAll(tiles => tiles.map(tile => getComputedStyle(tile).borderRadius)), ['10px', '10px']);
      assert.ok(await setup.evaluate(el => el.scrollWidth === el.clientWidth));
      const [proceed, cancel] = await setup.locator('.courrier-connect-actions button').evaluateAll(buttons => buttons.map(el => el.getBoundingClientRect().toJSON()));
      assert.ok(Math.abs(proceed.left + proceed.width / 2 - width / 2) < 1);
      assert.ok(cancel.top > proceed.bottom);
      assert.ok(await setup.locator('.courrier-connect-gmail img').evaluate(img => img.complete && img.naturalWidth > 0));
      if (out) await page.screenshot({ path: `${out}/connexion-gmail-${width}.png` });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const accountState = demo.bac('simple', 'courrier');
    accountState.verrou = { code: '123456', revision: 'gmail-lock', auto: 0, fails: 0, until: 0 };
    await Promise.all([
      page.waitForResponse(res => res.url().endsWith('/functions/v1/gmail') && res.request().postDataJSON()?.action === 'finish'),
      continueWithGoogle.click(),
    ]);
    const pin = page.locator('.lock-screen .code-slots__input');
    await pin.waitFor();
    await pin.pressSequentially('123');
    assert.equal(await page.locator('.lock-screen .code-slots__slot[data-filled]').count(), 3);
    assert.equal(await pin.evaluate(el => el === document.activeElement), true);
    assert.equal(await page.locator('#courrier-dialog').evaluate(el => el.open), false);
    await pin.pressSequentially('456');
    await pin.waitFor({ state: 'hidden' });
    accountState.verrou = null;
    await command.waitFor();
    await command.click();
    const dialog = page.getByRole('dialog', { name: 'Mail', exact: true });
    const firstRow = dialog.locator('.courrier-row').first();
    const gmailAlert = dialog.getByRole('alert');
    await firstRow.or(gmailAlert).first().waitFor();
    assert.ok(await firstRow.isVisible(), await dialog.innerText());
    assert.equal(consentCount, 1);
    assert.deepEqual(await page.evaluate(() => [
      sessionStorage.getItem('flowzvi:mail-oauth'), sessionStorage.getItem('flowzvi:mail-return'),
    ]), [null, null]);
    const expand = dialog.getByRole('button', { name: 'Agrandir Mail' });
    const reduce = dialog.getByRole('button', { name: 'Réduire Mail' });
    const dock = await dialog.boundingBox();
    assert.equal(await dialog.evaluate(panel => panel.getAnimations().length), 0);
    const resizeButton = await expand.boundingBox();
    const title = await dialog.getByRole('heading', { name: 'Mail', exact: true }).boundingBox();
    const close = dialog.getByRole('button', { name: 'Fermer Mail' });
    assert.ok(dock.width >= 0.60 * 1440 && dock.width <= 0.65 * 1440 && dock.x >= 0 && dock.x < 20);
    assert.ok(title.x < resizeButton.x && resizeButton.x < (await close.boundingBox()).x);
    assert.equal(await dialog.locator('h1 svg[viewBox="0 0 100 100"]').count(), 1, 'logo Folva dans le titre de Mail');
    assert.deepEqual(await page.locator('#board').boundingBox(), dashboardBefore);
    assert.equal(await page.locator('#bar-mode-name').textContent(), modeBefore);
    assert.equal(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').backgroundColor), 'rgba(0, 0, 0, 0)');
    assert.equal(await dialog.getByRole('region', { name: 'Message ouvert' }).isVisible(), true);
    assert.equal(await dialog.locator('.courrier-row[aria-current]').count(), 0);
    assert.equal(fullReads, 0);
    await dialog.getByRole('heading', { name: 'Mail', exact: true }).click();
    assert.ok(await dialog.isVisible());
    await page.mouse.click(dock.x + dock.width + 20, dock.y + 50);
    await dialog.waitFor({ state: 'hidden' });
    await command.click();
    await dialog.waitFor();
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
    assert.equal(await account.locator('img').getAttribute('src'), '/dash/gmail.png');
    await page.waitForFunction(() => document.querySelector('.courrier-account summary img')?.naturalWidth > 0);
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
    await page.waitForFunction(() => document.querySelector('img[alt="Plan intégré"]')?.naturalWidth === 1);
    const order = await dialog.locator('article').last().locator('p, img.mail-message-image').evaluateAll(nodes =>
      nodes.map(node => node.tagName === 'IMG' ? node.alt : node.textContent));
    assert.deepEqual(order, ['Logo intégré', 'Voici le document pour vendredi.', 'Plan intégré', 'Fin du message.']);
    const logo = dialog.getByRole('img', { name: 'Logo intégré' });
    assert.equal(await logo.getAttribute('width'), '32');
    await page.waitForFunction(() => document.querySelector('img[alt="Logo intégré"]')?.naturalWidth > 0);
    assert.equal(trackerLoaded, false);
    await dialog.getByRole('button', { name: 'Afficher les images distantes' }).click();
    await page.waitForFunction(() => document.querySelector('img[alt="Image distante"]')?.naturalWidth > 0);
    assert.equal(trackerLoaded, true);
    await page.waitForFunction(() => document.querySelector('img[alt="Image du message"]')?.naturalWidth > 0);
    await account.click();
    await dialog.getByLabel('Toujours afficher les images distantes').check();
    await account.click();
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
    await back.click();
    rejectedToken = `Bearer test-token-${accessNumber}`;
    const beforeRenewal = restoreCount;
    await dialog.getByRole('button', { name: 'Non lus' }).click();
    await firstRow.waitFor();
    assert.equal(restoreCount, beforeRenewal + 1);
    assert.equal(consentCount, 1);
    expired = true;
    await dialog.getByRole('button', { name: 'Tous', exact: true }).click();
    await setup.getByText('Ta connexion Gmail a expiré', { exact: false }).waitFor();
    assert.equal(await dialog.count(), 0);
    assert.equal(consentCount, 1);
    expired = false;
    await Promise.all([
      page.waitForResponse(res => res.url().endsWith('/functions/v1/gmail') && res.request().postDataJSON()?.action === 'finish'),
      continueWithGoogle.click(),
    ]);
    await page.locator('#bar-toggle').click();
    await command.waitFor();
    assert.equal(await page.locator('#courrier-dialog').evaluate(el => el.open), false);
    await command.click();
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
    assert.ok(enter.start <= -dock.width && enter.end === dock.x);
    assert.equal(enter.duration, 200);
    await dialog.locator('.courrier-row').first().waitFor();
    assert.equal(consentCount, 2);
    assert.deepEqual(await dialog.boundingBox(), dock);
    const exit = await close.evaluate(async button => {
      const panel = button.closest('dialog');
      button.click();
      const [animation] = panel.getAnimations();
      const duration = animation.effect.getTiming().duration;
      const endpoint = new DOMMatrix(animation.effect.getKeyframes().at(-1).transform).m41 + panel.offsetLeft;
      animation.pause();
      animation.currentTime = duration / 2;
      await animation.ready;
      const midpoint = panel.getBoundingClientRect().x;
      animation.finish();
      return { midpoint, duration, endpoint };
    });
    assert.ok(exit.midpoint < dock.x - 100 && exit.midpoint > exit.endpoint, JSON.stringify(exit));
    assert.ok(exit.endpoint <= -dock.width);
    assert.equal(exit.duration, 200);
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    await task.waitFor();
    assert.equal(await task.getAttribute('href'), threadLink(ids[10]));
    const beforeReloadRestore = restoreCount;
    await page.evaluate(() => {
      const fetch = window.fetch.bind(window);
      window.fetch = async (url, init) => {
        if (String(url).endsWith('/functions/v1/gmail') && JSON.parse(init.body).action === 'restore') {
          window.fetch = fetch;
          await new Promise(resolve => { window.resumeGmail = resolve; });
        }
        return fetch(url, init);
      };
    });
    await command.click();
    await page.waitForFunction(() => !!window.resumeGmail);
    try {
      await page.getByRole('status').filter({ hasText: 'Ouverture de Mail' }).waitFor();
      assert.equal(await page.locator('.courrier-google, .courrier-connect-logos').count(), 0);
    } finally { await page.evaluate(() => window.resumeGmail()); }
    await firstRow.waitFor();
    assert.equal(restoreCount, beforeReloadRestore + 1);
    assert.equal(consentCount, 2);
    assert.equal(await dialog.getByRole('button', { name: 'Continuer avec Google' }).count(), 0);
    await account.click();
    const permissionSend = dialog.getByRole('group', { name: 'Envoyer des mails' });
    await permissionSend.getByRole('radio', { name: 'Refuser' }).check();
    await account.click();
    await dialog.getByRole('button', { name: 'Nouveau mail', exact: true }).click();
    const message = dialog.getByRole('textbox', { name: 'Message', exact: true });
    await dialog.getByRole('textbox', { name: 'Destinataire' }).fill('team@example.fr');
    await dialog.getByRole('textbox', { name: 'Objet' }).fill('Réunion');
    await message.fill('À jeudi !');
    const send = dialog.getByRole('button', { name: 'Envoyer', exact: true });
    assert.equal(await send.count(), 0);
    await account.click();
    await permissionSend.getByRole('radio', { name: 'Plus tard' }).check();
    await account.click();
    await send.click();
    assert.equal(consentCount, 2);
    assert.equal(sentCount, 0);
    await Promise.all([
      page.waitForResponse(res => res.url().endsWith('/functions/v1/gmail') && res.request().postDataJSON()?.action === 'finish'),
      dialog.getByRole('button', { name: 'Autoriser l’envoi avec Google' }).click(),
    ]);
    await message.waitFor();
    assert.equal(await message.inputValue(), 'À jeudi !');
    assert.equal(consentCount, 3);
    assert.equal(sentCount, 0);
    await send.click();
    await dialog.getByText('Message envoyé.', { exact: true }).waitFor();
    assert.equal(sentCount, 1);
    assert.equal(await message.inputValue(), '');
    if (!useWebKit) {
      const mime = Buffer.from(sentMessage.raw, 'base64url').toString('utf8');
      assert.match(mime, /To: team@example.fr/);
      assert.match(mime, /Subject: =\?UTF-8\?B\?UsOpdW5pb24=\?=/);
      assert.equal(Buffer.from(mime.split('\r\n\r\n')[1], 'base64').toString('utf8'), 'À jeudi !');
    }
    await dialog.getByRole('button', { name: 'Retour', exact: true }).click();
    await firstRow.click();
    await page.waitForFunction(() => document.querySelector('img[alt="Image distante"]')?.naturalWidth > 0);
    assert.equal(await dialog.getByRole('button', { name: 'Afficher les images distantes' }).count(), 0);
    await dialog.getByRole('button', { name: 'Répondre', exact: true }).click();
    await dialog.getByRole('textbox', { name: 'Ta réponse' }).fill('Merci !');
    await send.click();
    await dialog.getByText('Message envoyé.', { exact: true }).waitFor();
    assert.equal(sentCount, 2);
    if (!useWebKit) {
      assert.equal(sentMessage.threadId, ids[0]);
      assert.match(Buffer.from(sentMessage.raw, 'base64url').toString('utf8'), /In-Reply-To: <fil-0@example.fr>/);
    }
    await page.evaluate(({ email, threadId }) => {
      const key = Object.keys(localStorage).find(key => key.startsWith('flowzvi:mail-permissions:'));
      sessionStorage.setItem(key.replace('mail-permissions:', 'mail-draft:'), JSON.stringify({
        email, expiresAt: Date.now() + 60000, draft: {
          to: 'original@example.fr', subject: 'Re: Suivi', body: 'Réponse reprise',
          reply: { threadId, messageId: '<original@example.fr>', references: '' },
        },
      }));
    }, { email, threadId: ids[0] });
    await page.reload();
    await dialog.getByRole('textbox', { name: 'Ta réponse' }).waitFor();
    await send.click();
    await dialog.getByText('Message envoyé.', { exact: true }).waitFor();
    if (!useWebKit) {
      const mime = Buffer.from(sentMessage.raw, 'base64url').toString('utf8');
      assert.match(mime, /To: original@example.fr/);
      assert.match(mime, /In-Reply-To: <original@example.fr>/);
    }
    await account.click();
    await dialog.getByRole('button', { name: 'Déconnecter de Mail' }).click();
    await continueWithGoogle.waitFor();
    await setup.getByRole('button', { name: 'Fermer Mail' }).click();
    await setup.waitFor({ state: 'hidden' });
    await page.reload();
    await task.waitFor();
    await command.click();
    await continueWithGoogle.waitFor();
    assert.deepEqual(errors, []);
  } finally { await browser.close(); demo.close(); }
});

test('Les messages de Personnaliser et de Gmail gardent leur police d’interface', async () => {
  const demo = await start();
  const browser = await chromium.launch();
  try {
    const bac = demo.bac('simple', 'courrierpolice');
    bac.abonnement = { plan: 'worker', statut: 'actif' };
    bac.rows.ecran.look = { fini: 'poli', titre: 'fraunces' };
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${demo.url}/dashboard.html?profil=simple&bac=courrierpolice`);
    await page.locator('#open-custom').click();
    await page.locator('#pager-texte [aria-label="Page 4 sur 4"]').click();
    await page.getByRole('button', { name: 'Source Serif 4', exact: true }).click();
    const saved = page.locator('#set-saved').filter({ hasText: /^Enregistré$/ });
    await saved.waitFor();
    const family = locator => locator.evaluate(el => getComputedStyle(el).fontFamily);
    const ui = await family(saved);
    assert.equal(ui, '"Hanken Grotesk", system-ui, sans-serif');
    await page.locator('#settings-close').click();
    await page.locator('meta[name="flowzvi-gmail-client-id"]').evaluate(el => { delete el.dataset.origin; });
    await page.route('**/functions/v1/gmail', route => route.fulfill({ status: 503, body: '' }));
    await page.locator('#open-courrier').click();
    const modal = page.getByRole('dialog', { name: 'Connecter Gmail' });
    const error = modal.getByRole('alert');
    await error.getByText('Impossible de vérifier la connexion Gmail. Réessaie.').waitFor();
    assert.equal(await family(error), ui);
    assert.equal(await family(modal.getByRole('button', { name: 'Réessayer' })), ui);
    assert.match(await family(modal.locator('h1')), /^Fraunces/);
    assert.match(await family(modal.locator('#courrier-description')), /^"Source Serif 4"/);
    await page.setViewportSize({ width: 320, height: 640 });
    const metrics = await error.evaluate(el => {
      const style = getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.color = 'var(--error)';
      el.append(probe);
      const themeError = getComputedStyle(probe).color;
      probe.remove();
      return [style.fontSize, style.fontWeight, style.lineHeight, style.color === themeError,
        el.scrollWidth === el.clientWidth, el.offsetHeight > 20, document.fonts.check('500 14px "Hanken Grotesk"')];
    });
    assert.deepEqual(metrics, ['14px', '500', '20px', true, true, true, true]);
  } finally { await browser.close(); demo.close(); }
});
