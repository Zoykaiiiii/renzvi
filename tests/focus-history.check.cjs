// Chromium, avec les deux journaux du vrai dashboard et une date stable de fin de mois.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');

(async () => {
  const server = await start();
  const browser = await chromium.launch();
  if (process.env.SHOTS) mkdirSync(process.env.SHOTS, { recursive: true });
  try {
    for (const width of [1440, 820, 320]) {
      const mobile = width === 320, name = mobile ? 'mobile' : width === 1440 ? 'bureau' : 'bureauetroit';
      const bac = server.bac('plein', name);
      bac.rows.ecran.widgets = ['notes', 'semaine'];
      bac.rows.ecran.sizes = { semaine: 's' };
      if (mobile) bac.rows.ecran.look = { theme: 'dark' };
      bac.rows.ecran.vues = { v: 1, places: { pages: { study: { n: 2, d: {
        notes: { p: 1, c: 0, r: 0, w: 4, h: 3 }, semaine: { p: 1, c: 0, r: 3, w: 4, h: 2 },
      } } } } };
      bac.rows.vol = { day: '2026-11-25', minutes: 25, log: { '2026-11-25': 25, '2026-11-04': 75 } };
      bac.rows.minuteur = { day: '2026-11-29', minutes: 30, log: {
        '2026-11-26': 45, '2026-11-29': 30, '2026-11-30': 55, '2026-11-20': 95, '2026-11-12': 40,
      } };
      const page = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : mobile ? 640 : 560 }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-11-30T12:00:00') });
      await page.goto(server.url + '/dashboard.html?profil=plein&bac=' + name + '&pages=1');
      const widget = page.locator('[data-widget=semaine]');
      await widget.waitFor({ state: 'attached' });
      await page.locator('.pg-dot').nth(1).click();
      const open = widget.getByRole('button', { name: 'Ouvrir l’historique', exact: true });
      await open.scrollIntoViewIfNeeded();
      assert.equal(await widget.locator('.week-total').textContent(), '55 min');
      assert.equal(await widget.locator('.body select').count(), 0);
      const dimensions = await widget.evaluate(w => {
        const body = w.querySelector('.body'), last = w.querySelector('.focus-history-open');
        return { overflow: getComputedStyle(body).overflowY, scroll: body.scrollHeight, body: body.clientHeight,
          button: last.getBoundingClientRect().bottom, bottom: w.getBoundingClientRect().bottom,
          parts: [...w.children].map(n => [n.className, n.offsetHeight]), width: w.offsetWidth };
      });
      assert.ok(dimensions.overflow === 'visible' && dimensions.scroll <= dimensions.body + 1 &&
        dimensions.button <= dimensions.bottom, `plus petit widget à ${width}px : ${JSON.stringify(dimensions)}`);
      if (process.env.SHOTS && width === 1440) await widget.screenshot({ path: process.env.SHOTS + '/focus-widget-compact.png' });
      const position = await page.evaluate(() => [scrollY, document.querySelector('.pg-viewport').scrollLeft]);
      await open.click();
      const panel = page.getByRole('dialog', { name: 'Historique du focus' });
      const days = panel.locator('.focus-history-day');
      const amount = panel.locator('.focus-history-total'), detail = panel.getByRole('status');
      assert.equal(await panel.getByRole('button', { name: '7 jours', exact: true }).getAttribute('aria-pressed'), 'true');
      assert.equal(await days.count(), 7);
      assert.equal(await amount.textContent(), '2 h 35 min');
      assert.match(await detail.textContent(), /lundi 30 novembre · 55 min/);
      await panel.getByRole('button', { name: '14 jours', exact: true }).click();
      assert.equal(await days.count(), 14);
      assert.equal(await amount.textContent(), '4 h 10 min');
      await panel.getByRole('button', { name: 'Ce mois', exact: true }).click();
      assert.equal(await days.count(), 30);
      assert.equal(await amount.textContent(), '6 h 05 min');
      const target = panel.locator('[data-day="2026-11-04"]');
      if (mobile) await target.tap(); else await target.click();
      assert.match(await detail.textContent(), /mercredi 4 novembre · 1 h 15 min/);
      assert.ok(await panel.evaluate(p => {
        const grid = p.querySelector('.focus-history-bars'), bounds = grid.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth && grid.scrollWidth <= grid.clientWidth + 1
          && [...grid.children].every(b => b.getBoundingClientRect().width > 0);
      }));
      if (process.env.SHOTS && width !== 820) await panel.screenshot({ path: process.env.SHOTS + '/focus-historique-' + name + '.png' });
      await panel.getByRole('button', { name: 'Fermer' }).click();
      await panel.waitFor({ state: 'detached' });
      assert.deepEqual(await page.evaluate(() => [scrollY, document.querySelector('.pg-viewport').scrollLeft]), position);
      await widget.getByRole('button', { name: 'Agrandir Temps de focus' }).click();
      assert.equal(await days.count(), 7);
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
      assert.equal(await open.count(), 1);
      await page.close();
    }

    const bac = server.bac('plein', 'videfocus');
    bac.rows.ecran.widgets = ['semaine'];
    bac.rows.vol = {};
    bac.rows.minuteur = { log: { '2026-11-16': 35, '2026-11-02': 65 } };
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-11-29T12:00:00') });
    await page.goto(server.url + '/dashboard.html?profil=plein&bac=videfocus&pages=1');
    const widget = page.locator('[data-widget=semaine]');
    assert.equal(await widget.locator('.week-total').textContent(), '0 min');
    assert.ok(await widget.getByText('Aucune session cette semaine.').isVisible());
    await widget.locator('.focus-history-open').tap();
    const panel = page.locator('dialog.focus-history');
    assert.ok(await panel.getByText('Aucune session sur cette période.').isVisible());
    await panel.getByRole('button', { name: '14 jours', exact: true }).tap();
    assert.equal(await panel.locator('.focus-history-total').textContent(), '35 min');
    await panel.getByRole('button', { name: 'Ce mois', exact: true }).tap();
    assert.equal(await panel.locator('.focus-history-total').textContent(), '1 h 40 min');
    console.log('Temps de focus : petit widget, mobile 320 px, périodes, historique ancien, sélection et retour OK.');
  } finally { await browser.close(); await server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
