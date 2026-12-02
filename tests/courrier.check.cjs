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
  messages: [{
    id: `message-${id}`, internalDate: '1796202000000', labelIds: ['INBOX', 'UNREAD'],
    payload: {
      headers: [{ name: 'Subject', value: `Suivi ${id}` }, { name: 'From', value: 'Mina Laurent <mina@example.fr>' }],
      ...(full && {
        mimeType: 'text/html',
        body: { data: Buffer.from('<style>style privé</style><p>Voici le document pour vendredi.</p><img src="https://example.org/pixel.png"><script>window.emailScriptRan = true</script>').toString('base64url') },
      }),
    },
  }],
});

test('Courrier est réservé à Worker et indique la configuration manquante', async () => {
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
    const command = page.getByRole('button', { name: 'Courrier', exact: true });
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
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Courrier' }).waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.id === 'open-courrier');
    await command.click();
    await page.getByRole('dialog', { name: 'Courrier' }).waitFor();
    await actualiserPlan('pro', 'Pro');
    await page.getByRole('dialog', { name: 'Courrier' }).waitFor({ state: 'hidden' });
    assert.equal(await entree.isVisible(), false);
  } finally { await browser.close(); demo.close(); }
});

test('Courrier lit les conversations, garde le retour mobile et enregistre le lien dans Tâches', async () => {
  const demo = await start();
  demo.bac('simple', 'courrier').abonnement = { plan: 'worker', statut: 'actif' };
  const browser = await (process.env.COURRIER_WEBKIT ? webkit : chromium).launch();
  const out = process.env.COURRIER_SCREENSHOTS;
  if (out) mkdirSync(out, { recursive: true });
  let expired = false;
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
    let consentCount = 0;
    await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({
      contentType: 'text/javascript',
      body: `window.google={accounts:{oauth2:{initTokenClient(config) {
        if (config.client_id !== ${JSON.stringify(clientId)} || config.scope !== ${JSON.stringify(scope)} || config.include_granted_scopes !== false) throw Error('Autorisation trop large');
        return {requestAccessToken() { config.callback({access_token:'test-token', expires_in:3600, scope:config.scope}) }};
      }}}};`,
    }));
    const ids = Array.from({ length: 16 }, (_, index) => `fil-${index}`);
    await page.route('https://gmail.googleapis.com/gmail/v1/users/me/**', async route => {
      assert.equal(route.request().headers().authorization, 'Bearer test-token');
      const url = new URL(route.request().url());
      const name = url.pathname.split('/').at(-1);
      if (name === 'profile') { consentCount++; return route.fulfill({ json: { emailAddress: email } }); }
      if (expired) return route.fulfill({ status: 401, json: {} });
      if (name === 'threads') return route.fulfill({ json: { threads: ids.map(id => ({ id })) } });
      return route.fulfill({ json: makeThread(name, url.searchParams.get('format') === 'full') });
    });
    await page.goto(`${demo.url}/dashboard.html?profil=simple&bac=courrier`);
    const command = page.getByRole('button', { name: 'Courrier', exact: true });
    await command.click();
    await page.getByRole('button', { name: 'Continuer avec Google' }).click();
    const dialog = page.getByRole('dialog', { name: 'Courrier' });
    await dialog.locator('.courrier-row').first().waitFor();
    const account = page.getByLabel('Réglages du compte Gmail');
    const headerBefore = await account.boundingBox();
    assert.equal(await dialog.locator('img').count(), 1);
    const folders = await dialog.getByRole('navigation', { name: 'Dossiers' }).boundingBox();
    const conversations = await dialog.getByRole('region', { name: 'Conversations' }).boundingBox();
    const reader = await dialog.getByRole('region', { name: 'Message ouvert' }).boundingBox();
    assert.ok(folders.x < conversations.x && conversations.x < reader.x);
    await dialog.locator('.courrier-row').first().click();
    await dialog.getByText('Voici le document pour vendredi.').waitFor();
    assert.deepEqual(await account.boundingBox(), headerBefore);
    assert.equal(trackerLoaded, false);
    assert.equal(await page.evaluate(() => window.emailScriptRan), undefined);
    assert.equal(await dialog.getByRole('link', { name: 'Ouvrir dans Gmail' }).getAttribute('href'), threadLink(ids[0]));
    if (out) {
      await page.screenshot({ path: `${out}/courrier-clair.png` });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.body.classList.add('has-wall'); });
      await page.screenshot({ path: `${out}/courrier-verre-sombre.png` });
    }
    await page.setViewportSize({ width: 320, height: 670 });
    await dialog.getByRole('button', { name: 'Conversations' }).click();
    assert.equal(await dialog.getByRole('navigation', { name: 'Dossiers' }).isVisible(), false);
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
    await dialog.getByRole('button', { name: 'Conversations' }).click();
    await page.waitForFunction(expected => document.querySelector('.courrier-list .courrier-scroll').scrollTop === expected, scrollBefore);
    assert.equal(await row.evaluate(button => button === document.activeElement), true);
    await account.click();
    await dialog.getByText(email, { exact: true }).last().waitFor();
    await account.click();
    await row.click();
    await dialog.getByRole('button', { name: 'Créer une tâche' }).click();
    await dialog.getByText('Tâche enregistrée').waitFor();
    assert.equal(demo.bac('simple', 'courrier').rows.taches.items.filter(task => task.source === threadLink(ids[10])).length, 1);
    expired = true;
    await dialog.getByRole('button', { name: 'Conversations' }).click();
    await dialog.getByRole('button', { name: 'Non lus' }).click();
    await dialog.getByText('Ta connexion Gmail a expiré').waitFor();
    await dialog.getByRole('button', { name: 'Reconnecter Gmail' }).waitFor();
    assert.equal(await dialog.locator('.courrier-row').count(), 0);
    assert.equal(consentCount, 1);
    expired = false;
    await dialog.getByRole('button', { name: 'Reconnecter Gmail' }).click();
    await dialog.locator('.courrier-row').first().waitFor();
    assert.equal(consentCount, 2);
    await dialog.getByRole('button', { name: 'Fermer Courrier' }).click();
    await page.setViewportSize({ width: 1440, height: 900 });
    const task = page.getByRole('link', { name: `Ouvrir la conversation Gmail de « Suivi ${ids[10]} »` });
    await task.waitFor();
    assert.equal(await task.getAttribute('href'), threadLink(ids[10]));
    await page.reload();
    await task.waitFor();
    assert.equal(await task.getAttribute('href'), threadLink(ids[10]));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); demo.close(); }
});
