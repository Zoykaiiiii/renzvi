// Vérifie le premier écran de l'accueil (prototype/app/page.tsx) dans un vrai Chromium, sur la version de production :
// titre, phrase et appel visibles à l'arrivée, sombre ou clair selon le navigateur, pas de débordement, rien sous le premier écran.
// Lancement : cd prototype && npm run build && npx next start -p 3100, puis
//   NODE_PATH=~/pw/node_modules node tests/hero.check.cjs        (URL=… pour une autre adresse)
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:3100/';

(async () => {
  const browser = await chromium.launch();
  for (const colorScheme of ['dark', 'light']) {
    for (const [name, viewport] of [['ordinateur', { width: 1440, height: 900 }], ['tablette', { width: 768, height: 1024 }], ['téléphone', { width: 390, height: 844 }], ['petit téléphone', { width: 320, height: 640 }]]) {
      const page = await browser.newPage({ viewport, colorScheme });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(URL, { waitUntil: 'networkidle' });
      const h1 = page.locator('h1');
      assert.equal((await h1.textContent()).trim(), 'Tout ton quotidien, sur un seul écran.');
      const t = await h1.boundingBox();
      const lh = await h1.evaluate((n) => parseFloat(getComputedStyle(n).lineHeight));
      assert.ok(t.height < lh * 2.5, `${name} : titre sur deux lignes au plus`);
      const cta = page.locator('.fz-hero [data-invite]', { hasText: 'Créer mon espace' });
      assert.equal(await cta.getAttribute('href'), '/login.html');
      const c = await cta.boundingBox();
      assert.ok(c.y + c.height <= viewport.height, `${name} : appel visible à l'arrivée`);
      assert.ok(c.height >= (viewport.width < 900 ? 44 : 40), `${name} : appel assez grand`);
      assert.equal(await page.locator('.fz-hero a[href="/tarifs"]').count(), 2, 'annonce et second bouton vers les tarifs');
      const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.fz')).backgroundColor);
      assert.equal(bg, colorScheme === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)', `${name} : fond ${colorScheme}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} : pas de défilement horizontal`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2), `${name} : rien sous le premier écran`);
      assert.deepEqual(errors, [], `${name} : aucune erreur de page`);
      await page.close();
    }
  }
  await browser.close();
  console.log('accueil OK');
})().catch((e) => { console.error(e); process.exit(1); });
