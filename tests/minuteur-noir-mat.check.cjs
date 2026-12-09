const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');

test('Minuteur Noir mat en Pages, du réglage au compte à rebours', async t => {
  const server = await start();
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await server.close(); });
  for (const width of [1440, 768, 390]) {
    const db = server.bac('simple', String(width));
    db.rows.ecran.widgets = ['minuteur'];
    db.rows.ecran.widgetModels = { minuteur: 'compact' };
    db.rows.ecran.look = { modele: 'noir-mat-m4' };
    db.rows.minuteur = { dur: 54 * 60 };
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(server.url + '/dashboard.html?profil=simple&pages=1&cookies=1&bac=' + width);
    await page.getByRole('button', { name: 'Tout refuser' }).click();
    const widget = page.locator('#board [data-widget=minuteur]');
    const time = widget.getByRole('timer');
    await time.waitFor();
    assert.equal(await time.textContent(), '54:00');
    const size = await time.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    assert.ok(size >= 40, 'Chiffres de ' + size + ' px à ' + width);
    assert.equal(await widget.getByRole('slider').count(), 0);
    assert.ok(await widget.locator('.body').evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1));
    if (process.env.SHOTS) await widget.screenshot({ path: process.env.SHOTS + '/minuteur-' + width + '.png' });
    await widget.getByRole('button', { name: 'Régler' }).click();
    await widget.getByRole('button', { name: '15 min' }).click();
    await widget.getByRole('slider').press('ArrowRight');
    assert.equal(await widget.getByRole('textbox', { name: 'Minutes' }).inputValue(), '16');
    await widget.getByRole('textbox', { name: 'Secondes' }).fill('30');
    await widget.getByRole('textbox', { name: 'Secondes' }).press('Enter');
    await widget.getByRole('button', { name: 'Terminer' }).click();
    assert.equal(await time.textContent(), '16:30');
    await widget.getByRole('button', { name: 'Démarrer' }).click();
    await widget.getByRole('button', { name: 'Pause' }).click();
    await widget.getByRole('button', { name: 'Reprendre' }).click();
    await widget.getByRole('button', { name: 'Remettre' }).click();
    assert.equal(await time.textContent(), '16:30');
    await widget.getByRole('button', { name: 'Régler' }).waitFor();
    await page.close();
  }
});
