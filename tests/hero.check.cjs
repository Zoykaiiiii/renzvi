// Vérifie le premier écran de l'accueil (prototype/app/page.tsx) dans un vrai Chromium, sur la version de production :
// titre, phrase et appel visibles à l'arrivée, sombre ou clair selon le navigateur, pas de débordement,
// puis la deuxième partie (titre, grand cadre, trois étapes) sous le premier écran.
// Lancement : cd prototype && npm run build && npx next start -p 3100, puis
//   NODE_PATH=~/pw/node_modules node tests/hero.check.cjs        (URL=… pour une autre adresse)
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:3100/';

(async () => {
  const browser = await chromium.launch();
  for (const colorScheme of ['dark', 'light']) {
    for (const [name, viewport] of [['ordinateur', { width: 1440, height: 900 }], ['tablette', { width: 768, height: 1024 }], ['téléphone', { width: 390, height: 844 }], ['petit téléphone', { width: 320, height: 640 }]]) {
      const page = await browser.newPage({ viewport, colorScheme, locale: 'fr-FR' }); // navigateur en français : accueil en français (proxy.ts)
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
      assert.ok(c.height >= (viewport.width < 900 ? 44 : 40) - 0.5, `${name} : appel assez grand (${c.height})`);
      assert.equal(await page.locator('.fz-hero a[href="/tarifs"]').count(), 2, 'annonce et second bouton vers les tarifs');
      const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.fz')).backgroundColor);
      assert.equal(bg, colorScheme === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)', `${name} : fond ${colorScheme}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} : pas de défilement horizontal`);
      // Hero façon Notion : une grande capture centrée (2504 × 1566) sous les boutons, son haut visible à l'arrivée.
      const hero = await page.evaluate(() => { const r = document.querySelector('.fz-hero-img').getBoundingClientRect(); const b = document.querySelector('.fz-act').getBoundingClientRect(); return { ...r.toJSON(), sousBoutons: r.top - b.bottom }; });
      assert.ok(Math.abs(hero.left + hero.width / 2 - viewport.width / 2) <= 1, `${name} : capture centrée`);
      assert.ok(Math.abs(hero.width / hero.height - 2504 / 1566) < 0.02, `${name} : capture au format 2504 × 1566`);
      assert.ok(Math.abs(hero.width - Math.min(1252, viewport.width - (viewport.width < 900 ? 32 : 48))) <= 1, `${name} : capture large (${hero.width}px)`);
      assert.ok(Math.abs(hero.sousBoutons - (viewport.width < 900 ? 32 : 56)) < 2, `${name} : capture juste sous les boutons (${hero.sousBoutons}px)`);
      assert.ok(hero.top < viewport.height - 60, `${name} : le haut de la capture se voit à l'arrivée`);
      // Deuxième partie : titre, puis 3 éléments et leurs 3 images (format 2520 × 1576), sous le premier écran.
      const s2 = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        return {
          h2: document.querySelector('.fz-s2 h2').textContent, top: r(document.querySelector('.fz-s2 h2')).top, mark: r(document.querySelector('.fz-mark')),
          items: [...document.querySelectorAll('.fz-tour-list > li')].map((li) => ({ ...r(li).toJSON(), actif: li.hasAttribute('data-actif') })),
          imgs: [...document.querySelectorAll('.fz-tour-imgs > figure')].map((f) => r(f).toJSON()),
        };
      });
      assert.equal(s2.h2, 'Organise, révise, et concentre-toi.');
      // Sur téléphone, la capture est basse : voir le titre suivant en bas du premier écran est normal (comme chez Notion).
      if (viewport.width >= 768) assert.ok(s2.top >= viewport.height - 2, `${name} : le titre de la deuxième partie est sous le premier écran`);
      assert.equal(s2.items.length, 3, 'trois éléments'); assert.equal(s2.imgs.length, 3, 'trois images');
      assert.ok(s2.items[0].actif && s2.items.slice(1).every((i) => !i.actif), `${name} : le premier élément est allumé au départ`);
      assert.ok(Math.abs(s2.items[0].left - s2.mark.left) <= 1, `${name} : liste alignée sur le logo`);
      assert.ok(s2.imgs.every((f) => Math.abs(f.width / f.height - 2520 / 1576) < 0.02), `${name} : images au format 2520 × 1576`);
      // Dernière partie : Zvi en scène, puis la démo (cadre dans l'écran) et les 6 capacités.
      const zs = await page.evaluate(() => {
        const s4 = document.querySelector('.fz-s4'), zv = s4.querySelector('.zs-zvi'), zvi = { width: zv.offsetWidth, height: zv.offsetHeight }, cadre = s4.querySelector('.zs-keynote').getBoundingClientRect();
        return { last: s4.nextElementSibling?.className === 'fz-faq' && s4.nextElementSibling.nextElementSibling?.className === 'fz-cta' && !s4.nextElementSibling.nextElementSibling.nextElementSibling, rond: Math.abs(zvi.width - zvi.height) < 1, zvi: zvi.width, right: cadre.right, cartes: s4.querySelectorAll('.zs-cartes li').length, fond: getComputedStyle(s4).backgroundColor };
      });
      assert.ok(zs.last, `${name} : après Zvi, la FAQ puis l'appel final, en dernier`);
      assert.equal(await page.locator('.fz-faq details').count(), 8, `${name} : 8 questions`);
      const q = page.locator('.fz-faq summary').first();
      await q.click();
      assert.ok(await page.locator('.fz-faq details').first().evaluate((d) => d.open), `${name} : la question s'ouvre`);
      await q.click();
      assert.equal(await page.locator('.fz-cta [data-invite]').getAttribute('href'), '/login.html', `${name} : appel final vers l'inscription`);
      assert.equal(zs.fond, 'rgb(0, 0, 0)', `${name} : partie Zvi sur fond noir`);
      assert.ok(zs.rond && zs.zvi >= 190, `${name} : Zvi en grand et rond`);
      assert.ok(zs.right <= viewport.width + 1, `${name} : démo dans l'écran`);
      assert.equal(zs.cartes, 6, `${name} : six capacités de Zvi`);
      if (viewport.width >= 900) {
        assert.ok(s2.imgs[0].left > s2.items[0].right + 40, `${name} : images à droite de la liste`);
        assert.ok(s2.imgs[0].right > viewport.width, `${name} : les images débordent à droite`);
        // Sauts directs (comme un rechargement en milieu de page) : l'image dont le haut a passé 55 % de l'écran allume
        // son élément, même dans le désordre ; la liste reste collée à 154px du haut.
        for (const i of [2, 1, 0]) {
          await page.evaluate((i) => { const b = document.querySelectorAll('.fz-tour-imgs > figure')[i].getBoundingClientRect(); window.scrollBy(0, b.top - innerHeight * 0.4); }, i);
          await page.waitForTimeout(150);
          const etat = await page.evaluate(() => ({ actifs: [...document.querySelectorAll('.fz-tour-list > li')].map((li) => li.hasAttribute('data-actif')), haut: document.querySelector('.fz-tour-list').getBoundingClientRect().top }));
          assert.deepEqual(etat.actifs, [0, 1, 2].map((j) => j === i), `${name} : l'image ${i + 1} allume son élément`);
          if (i > 0) assert.ok(Math.abs(etat.haut - 154) < 2, `${name} : liste collée à 154px (mesuré ${etat.haut})`);
        }
        await page.evaluate(() => window.scrollTo(0, 0));
      } else {
        // Téléphone : chaque élément juste au-dessus de son image, dans l'ordre.
        const ordre = s2.items.flatMap((it, i) => [it.top, s2.imgs[i].top]);
        assert.ok(ordre.every((y, i) => i === 0 || y > ordre[i - 1]), `${name} : texte puis image, élément par élément`);
        assert.ok(s2.imgs.every((f) => f.right <= viewport.width + 1), `${name} : images dans l'écran`);
      }
      // Troisième partie : trois rangées de logos qui défilent de gauche à droite, Folva fixe au centre, texte à côté (ordinateur) ou dessous (téléphone).
      await page.locator('.fz-grappe').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => [...document.querySelectorAll('.fz-s3 img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
      const s3 = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect().toJSON();
        return { h2: document.querySelector('.fz-s3 h2').textContent, taille: parseFloat(getComputedStyle(document.querySelector('.fz-s3 h2')).fontSize),
          rangees: [...document.querySelectorAll('.fz-grappe-rangee')].map((l) => l.querySelectorAll('.fz-tuile').length),
          noms: [...document.querySelectorAll('.fz-grappe-rangee:not([aria-hidden]) .fz-tuile:not([aria-hidden]) .fz-masque, .fz-tuile-centre .fz-masque')].map((n) => n.textContent),
          defile: [...document.querySelectorAll('.fz-defile')].map((d) => getComputedStyle(d).animationName),
          centre: r(document.querySelector('.fz-tuile-centre')), grappe: r(document.querySelector('.fz-grappe')), texte: r(document.querySelector('.fz-s3-texte')),
          logos: [...document.querySelectorAll('.fz-s3 img')].every((i) => i.complete && i.naturalWidth > 0) };
      });
      assert.equal(s3.h2, "Tout en un, sans changer d'appli.");
      assert.ok(s3.taille >= 30, `${name} : titre de la troisième partie assez grand (${s3.taille}px)`);
      assert.deepEqual(s3.rangees, [12, 12, 12], 'trois rangées de 6 logos, en 2 copies pour boucler');
      assert.deepEqual(s3.noms, ['Google Drive', 'Google Agenda', 'Notion', 'Spotify', 'Emploi du temps', 'Outlook', 'Folva'], 'chaque logo qui défile nommé une fois ; Classroom, Canvas et Todoist sont à côté de Gmail');
      assert.ok(s3.defile.every((n) => n === 'fz-defile'), `${name} : les rangées défilent`);
      assert.ok(Math.abs(s3.centre.left + s3.centre.width / 2 - (s3.grappe.left + s3.grappe.width / 2)) < 1, `${name} : Folva au centre de la grappe`);
      assert.ok(s3.logos, `${name} : logos chargés`);
      if (viewport.width >= 900) assert.ok(s3.grappe.right < s3.texte.left, `${name} : grappe à gauche du texte`);
      else assert.ok(s3.grappe.bottom <= s3.texte.top, `${name} : grappe au-dessus du texte`);
      await page.evaluate(() => window.scrollTo(0, 0));
      assert.deepEqual(errors, [], `${name} : aucune erreur de page`);
      await page.close();
    }
  }
  // Navigateur en anglais (ou autre langue) : accueil, partie Zvi et tarifs en anglais.
  for (const locale of ['en-US', 'de-DE']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL, { waitUntil: 'networkidle' });
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', `${locale} : page en anglais`);
    assert.equal((await page.locator('h1').textContent()).trim(), 'Your whole day, on one screen.');
    assert.equal(await page.locator('.zs-cap-tete h2').textContent(), 'What Zvi does for you.');
    await page.getByRole('button', { name: 'Accept all', exact: true }).waitFor(); // bandeau cookies en anglais
    await page.goto(new globalThis.URL('/tarifs', URL).href, { waitUntil: 'networkidle' });
    assert.equal((await page.locator('h1').textContent()).trim(), 'Choose your plan');
    assert.equal(await page.locator('.fz-bar a[href="/tarifs"][aria-current="page"]').count(), 1, `${locale} : tarifs dans la même barre que l'accueil`);
    assert.deepEqual(await page.locator('.cmp thead b').allTextContents(), ['Free', 'Pro', 'Worker'], `${locale} : tableau de comparaison`);
    // Page « À venir » : 8 fonctions en orbite qui tournent ; un clic ouvre la fiche et arrête la rotation.
    await page.goto(new globalThis.URL('/bientot', URL).href, { waitUntil: 'networkidle' });
    assert.equal((await page.locator('h1').textContent()).trim(), 'What’s coming to Folva.');
    const noeuds = page.locator('.orb-noeud');
    assert.equal(await noeuds.count(), 8, `${locale} : 8 fonctions à venir`);
    const avant = await noeuds.first().boundingBox();
    await page.waitForTimeout(1500);
    const apres = await noeuds.first().boundingBox();
    assert.ok(Math.hypot(apres.x - avant.x, apres.y - avant.y) > 2, `${locale} : l'orbite tourne`);
    await noeuds.first().click({ force: true });
    assert.equal(await page.locator('.orb-fiche h2').textContent(), 'Connected calendar');
    assert.equal(await page.locator('.orb[data-pause]').count(), 1, `${locale} : rotation arrêtée sur la fiche`);
    assert.deepEqual(errors, [], `${locale} : aucune erreur de page`);
    await page.close();
  }
  await browser.close();
  console.log('accueil OK');
})().catch((e) => { console.error(e); process.exit(1); });
