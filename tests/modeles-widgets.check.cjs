const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');
const { showMenu, custom, closeCustom, dispose } = require('./menu.cjs');

test('Les modèles de widget survivent aux finitions et au rechargement', async t => {
  const server = await start();
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); server.close(); });
  const db = server.bac('simple', 'modeleswidgets');
  const today = '2026-12-09';
  db.rows.ecran.widgets = ['agenda', 'taches', 'semaine', 'minuteur'];
  db.rows.ecran.bonjour = false;
  db.rows.ecran.widgetModels = { taches: 'inconnu', semaine: 'liste' };
  db.rows.taches = { items: [
    { id: 'today', text: 'Relire le chapitre avant de préparer le prochain cours', due: today },
    { id: 'late', text: 'Préparer l’oral', due: '2026-12-08', source: 'https://mail.google.com/mail/u/0/#all/ab12' },
  ] };
  db.rows.vol = { log: { [today]: 20 } };
  db.rows.minuteur = { log: { [today]: 25 } };
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.setFixedTime(new Date(today + 'T12:00:00'));
  const url = server.url + '/dashboard.html?profil=simple&bac=modeleswidgets&labo=1';
  await page.goto(url);
  const card = id => page.locator(`#board [data-instance="${id}"]`);
  const tasks = card('taches'), copy = card('taches--2'), focus = card('semaine'), timer = card('minuteur');
  const finishGroup = page.getByRole('group', { name: 'Finition des widgets', exact: true });
  const form = widget => widget.locator('form.add');
  const input = widget => form(widget).locator('input');
  const labels = widget => widget.locator('.row label').allTextContents();
  const save = () => page.waitForFunction(() => document.querySelector('#saved').textContent === 'Enregistré');
  const board = () => page.locator('#board');
  const hideMenu = async () => {
    const open = page.locator('#bar-toggle[aria-expanded=true]');
    if (await open.count()) await open.click();
  };
  const chooseModel = async (widget, label) => {
    await widget.getByRole('combobox', { name: 'Modèle', exact: true }).click();
    await page.getByRole('option', { name: label, exact: true }).click();
  };
  const selectModel = async (widget, label) => {
    const options = widget.locator('.edit-more');
    await options.click();
    await chooseModel(widget, label);
    await options.click();
  };
  const finishes = ['Noir mat', 'Verre poli', 'Classique'];
  const chooseFinish = async name => {
    await custom(page);
    const choice = finishGroup.getByRole('button', { name, exact: true });
    await choice.click();
    assert.equal(await choice.getAttribute('aria-pressed'), 'true');
    await closeCustom(page);
    await hideMenu();
  };

  assert.equal(await tasks.getAttribute('data-widget-model'), 'liste');
  assert.equal(await focus.getAttribute('data-widget-model'), 'essentiel');
  await showMenu(page);
  await page.locator('#open-add').click();
  await page.locator('#catalog [data-widget=taches]').click();
  const catalog = page.locator('#add-dialog');
  await catalog.getByRole('button', { name: 'Ajouter un exemplaire', exact: true }).click();
  await catalog.getByRole('button', { name: 'Ajouter : Tâches', exact: true }).click();
  await catalog.getByRole('button', { name: 'Terminer', exact: true }).click();
  await hideMenu();
  await copy.waitFor();
  assert.equal(await board().locator('[data-widget=taches]:visible').count(), 2);
  assert.deepEqual(await labels(copy), []);
  await input(copy).fill('Rendre le dossier');
  await form(copy).getByRole('button', { name: 'Ajouter' }).click();
  await input(tasks).fill('Brouillon du premier exemplaire');

  const draft = await input(tasks).elementHandle();
  const timerNode = await timer.elementHandle();
  await timer.getByRole('button', { name: 'Démarrer', exact: true }).click();
  await save();
  const run = db.rows.minuteur.run;
  for (const finish of finishes) {
    await chooseFinish(finish);
    if (finish !== finishes[0]) {
      assert.deepEqual(await Promise.all([tasks, copy, focus, timer].map(widget => widget.getAttribute('data-widget-model'))),
        ['echeances', 'rapide', 'semaine', 'cadran']);
      assert.equal((await labels(tasks))[0], 'Préparer l’oral');
      assert.deepEqual(await labels(copy), ['Rendre le dossier']);
    }
    await dispose(page);
    await selectModel(tasks, 'Liste');
    assert.match((await labels(tasks))[0], /Relire le chapitre/);
    await selectModel(tasks, 'Échéances');
    assert.equal((await labels(tasks))[0], 'Préparer l’oral');
    await selectModel(tasks, 'Vue rapide');
    assert.equal(await tasks.locator('.tasks-quick-summary').textContent(), '2 à faire · 1 en retard');
    await selectModel(tasks, 'Échéances');
    await selectModel(copy, 'Vue rapide');

    await selectModel(focus, 'Essentiel');
    assert.equal(await focus.locator('.week-total').textContent(), '45 min');
    assert.equal(await focus.locator('.focus-week-graph').isVisible(), false);
    await selectModel(focus, 'Détail');
    assert.deepEqual(await focus.locator('.focus-week-breakdown dd').allTextContents(), ['20 min', '25 min']);
    assert.ok(await focus.locator('.focus-week-breakdown').isVisible());
    await selectModel(focus, 'Semaine');
    assert.equal(await focus.locator('.focus-week-graph').getByRole('button').count(), 7);

    await selectModel(timer, 'Cadran');
    assert.ok(await timer.locator('.timer-dial').isVisible());
    await selectModel(timer, 'Horizontal');
    assert.ok(await timer.getByRole('timer').isVisible());
    assert.ok(await timer.locator('.bar').isVisible());
    assert.equal(await timer.locator('.timer-dial').isVisible(), false);
    await selectModel(timer, 'Compact');
    assert.equal(await timer.getByRole('textbox', { name: 'Minutes' }).count(), 0);
    await selectModel(timer, 'Cadran');
    await page.locator('#custom-done').click();
    await hideMenu();
    await save();
    assert.deepEqual(db.rows.minuteur.run, run);
    assert.ok(await timerNode.evaluate(node => node.isConnected));
    assert.ok(await draft.evaluate(node => node.isConnected && node.value === 'Brouillon du premier exemplaire'));
    assert.ok(await timer.getByRole('button', { name: 'Pause', exact: true }).isVisible());
    if (process.env.SHOTS && finish === 'Noir mat') await board().screenshot({ path: process.env.SHOTS + '/widgets-noir-1440.png' });
  }

  await chooseFinish('Noir mat');
  await copy.getByRole('checkbox', { name: 'Rendre le dossier' }).check();
  assert.equal(await tasks.getByRole('checkbox', { name: 'Préparer l’oral' }).isChecked(), false);
  assert.equal(await tasks.getByRole('link', { name: /Ouvrir la conversation Gmail/ }).count(), 1);
  await tasks.getByRole('button', { name: /Échéance de « Préparer l’oral »/ }).click();
  await page.getByRole('button', { name: 'Retirer la date' }).click();
  await timer.getByRole('button', { name: 'Pause', exact: true }).click();
  await save();
  assert.deepEqual(db.rows.ecran.widgetModels, { taches: 'echeances', 'taches--2': 'rapide', semaine: 'semaine', minuteur: 'cadran' });
  assert.equal(db.rows.taches.items.length, 2);
  assert.equal(db.rows.taches.items[1].due, undefined);
  assert.deepEqual(db.rows['taches--2'].items.map(({ text, done }) => [text, done]), [['Rendre le dossier', true]]);
  await page.reload();
  await copy.getByRole('checkbox', { name: 'Rendre le dossier' }).waitFor();
  assert.ok(await copy.getByRole('checkbox').isChecked());
  assert.equal(await input(tasks).inputValue(), 'Brouillon du premier exemplaire');
  assert.equal(await tasks.getAttribute('data-widget-model'), 'echeances');
  assert.equal(await copy.getAttribute('data-widget-model'), 'rapide');
  await timer.getByRole('button', { name: 'Reprendre', exact: true }).waitFor();
  await focus.getByRole('button', { name: 'Ouvrir l’historique' }).click();
  await page.getByRole('dialog', { name: 'Historique du focus' }).getByRole('button', { name: 'Fermer' }).click();
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(await board().evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  if (process.env.SHOTS) await board().screenshot({ path: process.env.SHOTS + '/widgets-noir-320.png' });
  await page.goto(url + '&pages=1');
  await page.locator('#board[data-vue=pages]').waitFor();
  await dispose(page);
  await chooseModel(tasks, 'Liste');
  await page.locator('.pg-bar').getByRole('button', { name: 'Terminer', exact: true }).click();
  assert.equal(await tasks.getAttribute('data-widget-model'), 'liste');
  assert.equal(await copy.getAttribute('data-widget-model'), 'rapide');
  assert.deepEqual(errors, []);
});
