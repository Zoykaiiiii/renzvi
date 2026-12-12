const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');

test('Choix de cookies, pochettes et retrait dans un autre onglet', async t => {
  const server = await start();
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await server.close(); });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const banner = page.getByRole('dialog', { name: 'Préférences de cookies' });
  const key = 'flowzvi:cookies';
  const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  await page.goto(server.url);
  await banner.waitFor();
  assert.equal(await banner.getByRole('switch').count(), 0);
  const box = await banner.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
  if (process.env.SHOTS) await banner.screenshot({ path: process.env.SHOTS + '/cookies-mobile.png' });
  await banner.getByRole('button', { name: 'Tout refuser' }).click();
  assert.deepEqual(await stored(), { necessary: true, playlistCovers: false });
  await page.reload();
  assert.equal(await banner.count(), 0);

  const db = server.bac('plein', 'cookies');
  db.rows.ecran.widgets = ['playlist'];
  db.rows.ecran.where.playlist = 'study';
  db.rows.playlist = { provider: 'spotify', kind: 'playlist', id: '37i9dQZF1DX4sWSpwq3LiO', title: 'Piano', thumb: 'https://i.scdn.co/image/test' };
  const dashboard = await context.newPage();
  let requests = 0;
  await dashboard.route('https://i.scdn.co/**', route => {
    requests++;
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
  });
  await dashboard.goto(server.url + '/dashboard.html?profil=plein&bac=cookies');
  const playlist = dashboard.locator('[data-widget=playlist]');
  await playlist.locator('.pl-title').waitFor();
  assert.equal(await playlist.locator('img').count(), 0);
  assert.equal(requests, 0);

  await page.goto(server.url + '/legal.html#navigateur');
  const settings = page.getByRole('button', { name: 'Modifier mes choix de cookies' });
  await settings.click();
  await banner.getByRole('button', { name: 'Tout accepter' }).click();
  assert.deepEqual(await stored(), { necessary: true, playlistCovers: true });
  await playlist.locator('img').waitFor();
  await playlist.scrollIntoViewIfNeeded();
  await dashboard.waitForFunction(() => document.querySelector('.pl-cover').naturalWidth > 0);
  assert.equal(requests, 1);
  assert.equal(await playlist.locator('iframe').count(), 0);
  await settings.click();
  const manage = banner.getByRole('button', { name: 'Gérer les cookies' });
  await manage.click();
  const required = banner.getByRole('switch', { name: /Essentiels/ });
  assert.ok(await required.isDisabled() && await required.isChecked());
  const covers = banner.getByRole('switch', { name: 'Pochettes de playlists' });
  assert.ok(await covers.isChecked());
  await covers.press('Escape');
  assert.equal(await banner.getByRole('switch').count(), 0);
  assert.ok(await manage.evaluate(el => el === document.activeElement));
  await manage.press('Enter');
  await covers.press('Space');
  await banner.getByRole('button', { name: 'Enregistrer' }).click();
  assert.deepEqual(await stored(), { necessary: true, playlistCovers: false });
  await playlist.locator('img').waitFor({ state: 'detached' });
  assert.ok(await settings.evaluate(el => el === document.activeElement));
  assert.deepEqual(errors, []);
});

test('Le bandeau se ferme même si le navigateur refuse le stockage', async t => {
  const server = await start();
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await server.close(); });
  const page = await browser.newPage({ viewport: { width: 320, height: 500 } });
  await page.addInitScript(() => {
    Storage.prototype.setItem = Storage.prototype.getItem = () => { throw new Error('stockage indisponible'); };
  });
  await page.goto(server.url + '/legal.html');
  const dialog = page.getByRole('dialog', { name: 'Préférences de cookies' });
  await dialog.getByRole('button', { name: 'Tout accepter' }).click();
  await dialog.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Modifier mes choix de cookies' }).click();
  await dialog.getByRole('button', { name: 'Gérer les cookies' }).click();
  assert.ok(await dialog.getByRole('switch', { name: 'Pochettes de playlists' }).isChecked());
});
