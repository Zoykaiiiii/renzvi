// NODE_PATH=~/pw/node_modules node tests/modeles.check.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');
const { custom, closeCustom, goMode, showMenu } = require('./menu.cjs');

(async () => {
  const server = await start();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
    const db = server.bac('plein', 'modeles');
    db.abonnement = { plan: 'worker', statut: 'actif' };
    db.files.set('fonds/demo-plein-modeles/fond.jpg', {
      type: 'image/jpeg', data: fs.readFileSync(path.join(__dirname, '../video/dashboard-sombre/fond.jpg')),
    });
    const url = server.url + '/dashboard.html?profil=plein&bac=modeles&labo=1&chill=1';
    await page.goto(url);
    const ids = await page.evaluate(() => WIDGETS.map(w => w.id));
    const first = ['agenda', 'cahier', 'taches', 'vol', 'semaine', 'depenses'];
    const ordered = [...first, ...ids.filter(id => !first.includes(id))];
    await page.evaluate(() => localStorage.setItem('renzvi:vue-defaut', 'grille'));
    db.rows.ecran = { ...db.rows.ecran, widgets: [...ordered, 'bonjour'], where: Object.fromEntries(ids.map(id => [id, 'study'])),
      pages: [{ id: 'study', name: 'Study', wall: 'perso' }, { id: 'chill', name: 'Chill', wall: 'lac' }], sizes: { vol: 's', taches: 'l' },
      widgetModels: { semaine: 'semaine' }, look: { poliFlou: 7, poliOpacite: 88 } };
    db.rows.taches = { items: [{ id: 'long', text: 'Préparer la présentation du séminaire de recherche et relire les notes du cours.'.padEnd(80, '.'), done: false, due: '2020-01-01' }] };
    const draft = page.locator('[data-widget=taches] .add input[type=text]').first();
    const timer = page.locator('[data-widget=minuteur]');
    const models = page.getByRole('group', { name: 'Finition des widgets', exact: true });
    const card = page.locator('[data-widget=vol]');
    const surface = () => card.evaluate(el => getComputedStyle(el).backgroundColor);
    await page.reload();
    await card.locator('.boarding').waitFor();
    await page.locator('#wall .on').waitFor({ state: 'attached' });
    const classic = await surface();
    const studyCards = () => page.locator('#board :is([data-widget=cahier],[data-widget=etude])').evaluateAll(cards => cards.map(el => {
      const style = getComputedStyle(el), title = getComputedStyle(el.querySelector('.head h2'));
      return [style.backgroundColor, style.backdropFilter, style.padding, title.font, title.color];
    }));
    const studyLook = await studyCards();
    assert.equal(studyLook.length, 2);
    const luminance = rgb => rgb.map(byte => {
      const c = byte / 255;
      return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    }).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
    for (const [id, label, color] of [
      ['verre-poli-v1', 'Verre poli', 'rgba(0, 0, 0, 0.64)'],
      ['noir-mat-m4', 'Noir mat', 'rgb(10, 10, 10)'],
      ['classique', 'Classique', classic],
    ]) {
      await page.setViewportSize({ width: 1440, height: 960 });
      await draft.fill('Brouillon de tâche');
      const node = await draft.elementHandle();
      if (await timer.getByRole('button', { name: 'Démarrer' }).isVisible()) await timer.getByRole('button', { name: 'Démarrer' }).click();
      await custom(page);
      const choice = models.getByRole('button', { name: label, exact: true });
      await choice.press('Enter');
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#set-verre').isVisible(), id === 'classique');
      if (id === 'verre-poli-v1') {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
        assert.equal(await surface(), 'rgb(38, 40, 50)');
        assert.equal(await card.evaluate(el => getComputedStyle(el).backdropFilter), 'none');
        await cdp.send('Emulation.setEmulatedMedia', { features: [] });
        await cdp.detach();
      }
      await closeCustom(page);
      const expectedStudyLook = id === 'noir-mat-m4'
        ? studyLook.map(([, , padding, font]) => [color, 'none', padding, font, 'rgb(250, 250, 250)'])
        : studyLook;
      assert.deepEqual(await studyCards(), expectedStudyLook, 'Le Noir mat change seulement la palette des vitrines Study');
      assert.ok(await node.evaluate(el => el.isConnected && el.value === 'Brouillon de tâche'));
      await timer.getByRole('button', { name: 'Pause' }).waitFor();
      assert.equal(await surface(), color);
      if (id === 'noir-mat-m4') {
        assert.equal(await page.locator('[data-widget=semaine] .week-total').evaluate(n => getComputedStyle(n).fontSize), '13px');
        assert.ok(await page.locator('[data-widget=heure] .time').evaluate(n => parseFloat(getComputedStyle(n).fontSize) >= 26));
        const graph = page.locator('[data-widget=semaine] .focus-week-graph');
        const bars = graph.getByRole('button');
        assert.equal(await bars.count(), 7);
        await bars.first().press('Enter');
        assert.equal(await bars.first().getAttribute('aria-pressed'), 'true');
        assert.equal(await graph.getByRole('status').textContent(), await bars.first().getAttribute('aria-label'));
        assert.equal(await page.locator('.agenda-reperes time').count(), 7);
        await page.locator('#board [data-widget=taches] .due.set').click();
        await page.locator('dialog.q-fiche .date-calendar-trigger').click();
        const calendar = page.locator('dialog.date-calendar-dialog');
        const selected = calendar.locator('[data-selected] button');
        assert.equal((await selected.boundingBox()).width, 32);
        await calendar.getByRole('button', { name: 'Mois suivant' }).click();
        assert.equal(await calendar.locator('tbody tr').count(), 6);
        await calendar.getByRole('button', { name: 'Mois précédent' }).click();
        await selected.waitFor();
        await page.keyboard.press('Escape');
        await page.locator('dialog.q-fiche').getByRole('button', { name: 'Annuler' }).click();
      }
      if (id !== 'classique') {
        assert.equal(await page.locator('#bar').evaluate(el => getComputedStyle(el).backgroundColor), color);
        assert.equal(await page.locator('#bar').evaluate(el => getComputedStyle(el, '::before').content), 'none');
        const greeting = page.locator('#bonjour-banner');
        assert.match(await greeting.locator('.bonjour-bilan').textContent(), /1 tâche à faire/);
        assert.equal(await greeting.evaluate(el => getComputedStyle(el).backgroundColor), color);
        const cards = await page.locator('#board .widget[data-widget]').evaluateAll(els => els.map(el => [el.dataset.widget, getComputedStyle(el).backgroundColor]));
        assert.deepEqual(cards.map(([id]) => id).sort(), [...ids].sort());
        for (const [widget, background] of cards) {
          if (id === 'noir-mat-m4' || !['cahier', 'etude'].includes(widget)) assert.equal(background, color, widget);
        }
        const palette = await card.evaluate(el => [
          getComputedStyle(el).color, getComputedStyle(el.querySelector('.bfields dt')).color,
        ]);
        const [r,g,b,a = 1] = color.match(/[\d.]+/g).map(Number);
        const background = luminance([r,g,b].map(v => v * a + 255 * (1-a)));
        for (const ink of palette) assert.ok((luminance(ink.match(/\d+/g).map(Number)) + .05) / (background + .05) >= 4.5, ink);
        assert.equal(await card.evaluate(el => getComputedStyle(el).backdropFilter), id === 'verre-poli-v1' ? 'blur(24px) saturate(1.12)' : 'none');
      }
      await page.waitForFunction(id => JSON.parse(localStorage.getItem('renzvi:look')).modele === id && document.querySelector('#saved').textContent === 'Enregistré', id);
      assert.equal(db.rows.ecran.look.modele, id);
      assert.equal(db.rows.ecran.look.poliFlou, 7);
      assert.deepEqual(db.rows.ecran.sizes, { vol: 's', taches: 'l' });
      await page.reload();
      await card.locator('.boarding').waitFor();
      assert.equal(await surface(), color);
      assert.equal(await draft.inputValue(), 'Brouillon de tâche');
      await timer.getByRole('button', { name: 'Pause' }).waitFor();
      await goMode(page, 'Chill');
      await goMode(page, 'Study');
      assert.equal(await surface(), color);
      if (process.env.SHOTS) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(process.env.SHOTS, id + '-bureau.png') });
      }
      await page.setViewportSize({ width: 320, height: 700 });
      await custom(page);
      assert.ok(await models.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await closeCustom(page);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (id === 'noir-mat-m4') {
        const task = page.locator('#board [data-widget=taches] .row').first();
        assert.ok(await task.evaluate(row => {
          const text = row.querySelector('label span'), due = row.querySelector('.due');
          return text.scrollWidth <= text.clientWidth + 1 && due.offsetTop >= text.offsetTop + text.offsetHeight;
        }));
      }
      await page.locator('#bar-toggle').evaluate(b => { if (b.getAttribute('aria-expanded') === 'true') b.click(); });
      if (process.env.SHOTS) {
        await card.scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(process.env.SHOTS, id + '-mobile.png') });
      }
    }
    await custom(page);
    await models.getByRole('button', { name: 'Noir mat' }).click();
    await page.getByRole('button', { name: "Revenir à l'apparence d'origine" }).click();
    assert.equal(await models.getByRole('button', { name: 'Classique' }).getAttribute('aria-pressed'), 'true');
    await closeCustom(page);
    await page.setViewportSize({ width: 1440, height: 960 });
    const chooseGreeting = async () => {
      await showMenu(page);
      await page.locator('#open-add').click();
      await page.locator('#catalog [data-widget=bonjour]').click();
    };
    const greeting = page.locator('#bonjour-banner');
    const bounds = await greeting.boundingBox();
    assert.ok(bounds.y + bounds.height <= (await page.locator('#board').boundingBox()).y);
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.mouse.down();
    const remove = page.getByRole('dialog', { name: 'Retirer le bandeau Bonjour ?' });
    await remove.waitFor();
    await page.mouse.up();
    assert.equal(await greeting.isVisible(), true);
    await remove.getByRole('button', { name: 'Retirer', exact: true }).click();
    await greeting.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelector('#saved').textContent === 'Enregistré');
    assert.equal(await page.locator('.screen-tools #saved').evaluate(n => getComputedStyle(n).clipPath), 'inset(50%)');
    assert.equal(db.rows.ecran.bonjour, false);
    await page.reload();
    await card.locator('.boarding').waitFor();
    assert.equal(await greeting.isVisible(), false);
    await chooseGreeting();
    await page.locator('#cat-view .stage .bonjour-bilan').waitFor();
    await page.getByRole('button', { name: 'Ajouter : Bonjour' }).click();
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#saved').textContent === 'Enregistré');
    assert.ok(await greeting.locator('#saved').isVisible());
    await page.reload();
    await page.locator('#title-bonjour').waitFor();
    assert.match(await page.locator('#title-bonjour').textContent(), /Léa/);
    assert.equal(await page.locator('#board [data-widget=bonjour]').count(), 0);
    console.log(ids.length + ' widgets, trois modèles, photo, mobile, minuteur, brouillon et rechargement vérifiés.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
