// NODE_PATH=~/pw/node_modules node tests/widgets-par-espace.check.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');
const { goMode, showMenu } = require('./menu.cjs');

(async () => {
  const server = await start();
  const browser = await chromium.launch();
  try {
    const db = server.bac('plein', 'espaces');
    const originalTasks = structuredClone(db.rows.taches);
    const originalNotes = structuredClone(db.rows.notes);
    Object.assign(db.rows.ecran, {
      widgets: ['taches', 'notes'], where: { taches: 'study', notes: 'study' },
      pages: [{ id: 'study', name: 'Study' }, { id: 'sport', name: 'Sport' }],
    });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.url + '/dashboard.html?profil=plein&bac=espaces&pages=1');
    await page.locator('#board[data-vue=pages]').waitFor();
    const card = id => page.locator(`#board [data-instance="${id}"]`);
    const catalog = async type => {
      await showMenu(page);
      await page.locator('#open-add').click();
      await page.locator(`#catalog [data-widget=${type}]`).click();
      return page.locator('#add-dialog');
    };
    const add = async (type, title) => {
      const dialog = await catalog(type);
      await dialog.getByRole('button', { name: `Ajouter : ${title}`, exact: true }).click();
      await dialog.getByRole('button', { name: 'Terminer', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      const toggle = page.locator('#bar-toggle[aria-expanded=true]');
      if (await toggle.count()) await toggle.click();
    };
    const save = () => page.waitForFunction(() => document.querySelector('#saved').textContent === 'Enregistré');

    await card('taches').locator('form input').fill('Brouillon Study');
    await goMode(page, 'Sport');
    await add('taches', 'Tâches');
    const sport = card('taches--2');
    assert.equal(await sport.locator('form input').inputValue(), '');
    assert.equal(await sport.locator('.row').count(), 0);
    await sport.locator('form input').fill('Préparer les chaussures de course');
    await sport.locator('form').getByRole('button', { name: 'Ajouter' }).click();
    await sport.getByRole('checkbox').check();
    await add('notes', 'Notes');
    const sportNotes = card('notes--2').locator('textarea');
    assert.equal(await sportNotes.inputValue(), '');
    await sportNotes.fill('Plan de séance Sport');
    await save();
    assert.deepEqual(db.rows.taches, originalTasks);
    assert.deepEqual(db.rows.notes, originalNotes);
    assert.equal(db.rows['taches--2'].items[0].done, true);
    assert.equal(db.rows['notes--2'].text, 'Plan de séance Sport');

    await page.reload();
    await sport.getByRole('checkbox').waitFor();
    assert.equal(await sport.getByRole('checkbox').isChecked(), true);
    assert.equal(await sportNotes.inputValue(), 'Plan de séance Sport');
    const dialog = await catalog('taches');
    await dialog.getByRole('button', { name: 'Retirer : Tâches' }).click();
    await page.keyboard.press('Escape');
    await sport.waitFor({ state: 'detached' });
    await add('taches', 'Tâches');
    await sport.getByRole('checkbox').waitFor();
    assert.equal(await sport.getByRole('checkbox').isChecked(), true);
    await goMode(page, 'Study');
    assert.equal(await card('taches').locator('form input').inputValue(), 'Brouillon Study');
    assert.equal(await card('notes').locator('textarea').inputValue(), originalNotes.text);
    assert.notEqual(await card('taches').locator('.row').count(), 0);
    assert.equal(await sport.isVisible(), false);
    assert.deepEqual(errors, []);
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    await mobile.goto(server.url + '/dashboard.html?profil=plein&bac=espaces&pages=1');
    await mobile.locator('#board[data-vue=pages]').waitFor();
    await goMode(mobile, 'Sport');
    const mobileTask = mobile.locator('#board [data-instance="taches--2"]').getByRole('checkbox');
    assert.equal(await mobileTask.isChecked(), true);
    assert.equal(await mobile.locator('#board [data-instance="taches"]').isVisible(), false);
    console.log('Exemplaires par espace : contenu, brouillon, retrait, réinstallation et rechargement vérifiés.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
