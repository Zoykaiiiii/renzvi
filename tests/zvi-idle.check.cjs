// Mesure les pixels des yeux dans le canevas réellement peint pendant 20 s, chat fermé.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');
(async () => {
  const server = await start();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle'] });
  try {
    const viewport = { width: 390, height: 640 };
    const page = await browser.newPage({ viewport,
      ...(process.env.VIDEO && { recordVideo: { dir: process.env.VIDEO, size: viewport } }) });
    await page.addInitScript(() => localStorage.setItem('renzvi:chat', JSON.stringify({ orbe: 'blanc' })));
    await page.goto(server.url + '/dashboard.html?profil=simple&bac=regard&labo=1');
    const avatar = page.locator('.chat-ia-launch');
    const box = await avatar.boundingBox();
    const visage = avatar.locator('canvas:not([style*="opacity: 0"])');
    await visage.waitFor();
    const samples = await visage.evaluate(canvas => new Promise(resolve => {
      const ctx = canvas.getContext('2d');
      const start = performance.now(), samples = [];
      function frame(now) {
        const w = canvas.width, h = canvas.height, pixels = ctx.getImageData(0, 0, w, h).data;
        let sum = 0, count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] > 250 && pixels[i] < 80) {
            sum += (i / 4) % w;
            count++;
          }
        }
        if (count) samples.push({ t: now - start, x: sum / count / w, count });
        if (now - start < 20000) requestAnimationFrame(frame);
        else resolve(samples);
      }
      requestAnimationFrame(frame);
    }));
    const left = samples.find(s => s.x < .40), right = samples.find(s => s.x > .60);
    assert.ok(left && right, 'les yeux visitent les deux côtés sans déplacement de la souris');
    const counts = samples.filter(s => Math.abs(s.x - .5) < .05).map(s => s.count);
    assert.ok(Math.min(...counts) < .6 * Math.max(...counts), 'clignement au centre');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    assert.ok(samples.every(s => Math.abs(s.x - .5) < .2), 'le regard reste dans les limites du bouton');
    assert.deepEqual(await avatar.boundingBox(), box);
    assert.equal(await avatar.getAttribute('aria-expanded'), 'false');
    await page.close();
    if (process.env.VIDEO) await page.video().saveAs(path.join(process.env.VIDEO, 'zvi-idle.webm'));
    console.log('Regard gauche/droite (ms)', Math.round(left.t), Math.round(right.t), 'et clignement OK');

    // Même taille et même expression : comparer ce que le bouton, l'accueil, l'en-tête
    // et les messages affichent, y compris quand le navigateur refuse WebGL.
    for (const webgl of [true, false]) {
      const view = await browser.newPage({ viewport: webgl ? { width: 1440, height: 900 } : viewport, reducedMotion: 'reduce' });
      if (!webgl) await view.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === 'webgl' ? null : original.call(this, type, ...args);
        };
      });
      await view.goto(server.url + '/dashboard.html?profil=simple&bac=identite&labo=1');
      const launch = view.locator('.chat-ia-launch');
      await launch.waitFor();
      await view.addStyleTag({ content: '#renzvi-chat [data-slot=live-orb] { width:32px!important; height:32px!important; }' });
      const head = '#renzvi-chat-panel header', empty = '.chat-ia-empty', reply = '.chat-ia-reply';
      async function appearance(area, expression = 'idle') {
        const face = view.locator(`${area} [data-slot=live-orb][data-expression="${expression}"]`).first();
        await face.waitFor();
        if (webgl) await face.locator('canvas:not([style*="opacity: 0"])').waitFor();
        else await face.locator(':scope > div').waitFor();
        const result = await face.evaluate(n => {
          const canvas = n.querySelector('canvas'), fallback = n.querySelector('div');
          const style = el => {
            const s = getComputedStyle(el);
            return [s.width, s.height, s.left, s.top, s.backgroundColor, s.backgroundImage, s.borderRadius];
          };
          return { pixels: fallback ? null : canvas.toDataURL(), fallback: fallback && [style(fallback), ...[...fallback.children].map(style)],
            outline: getComputedStyle(n).boxShadow, size: n.clientWidth };
        });
        assert.equal(result.size, 32);
        assert.equal(!!result.pixels, webgl);
        return result;
      }
      const original = await appearance('.chat-ia-launch');
      await launch.click();
      assert.deepEqual(await appearance(head), original);
      assert.deepEqual(await appearance(empty), original);
      await view.evaluate(() => {
        window.renzviZvi = () => new Promise(resolve => { window.repondreTestZvi = resolve; });
        document.dispatchEvent(new Event('renzvi:zvi'));
      });
      await view.locator('#renzvi-chat-panel textarea').fill('Comment commencer ?');
      await view.locator('#renzvi-chat-panel button[aria-label=Envoyer]').click();
      assert.deepEqual(await appearance(head, 'waiting'), await appearance(reply, 'waiting'));
      await view.evaluate(() => window.repondreTestZvi('Ouvre ton cours.'));
      await view.getByText('Ouvre ton cours.', { exact: true }).waitFor();
      assert.deepEqual(await appearance(reply), original);
      if (webgl) {
        await appearance(head);
        await view.emulateMedia({ reducedMotion: 'no-preference' });
        const movement = await view.evaluate(async () => {
          const header = document.querySelector('.chat-ia-head canvas');
          const message = document.querySelector('.chat-ia-reply canvas');
          const frames = new Set();
          for (let i = 0; i < 12; i++) {
            await new Promise(resolve => requestAnimationFrame(resolve));
            const pixels = header.toDataURL();
            if (pixels !== message.toDataURL()) return false;
            frames.add(pixels);
          }
          return frames.size > 1;
        });
        assert.ok(movement, 'les copies animées montrent exactement la même image à chaque frame');
        await view.emulateMedia({ reducedMotion: 'reduce' });
      }
      await view.getByRole('button', { name: 'Personnaliser le chat' }).click();
      await view.getByRole('button', { name: 'Nuit', exact: true }).click();
      for (const name of ['Blanc', 'Noir', 'Couleur du thème', 'Irisé']) {
        await view.getByRole('button', { name, exact: true }).click();
        await view.getByRole('button', { name: 'Personnaliser le chat' }).click();
        const selected = await appearance(head);
        assert.deepEqual(await appearance(reply), selected, name);
        await view.getByRole('button', { name: 'Réduire le chat' }).click();
        assert.deepEqual(await appearance('.chat-ia-launch'), selected, name);
        await launch.click();
        await view.getByRole('button', { name: 'Personnaliser le chat' }).click();
      }
      await view.close();
    }
    console.log('Visages identiques dans le bouton, l’en-tête, l’accueil et le fil, sur les quatre couleurs, avec et sans WebGL.');
  } finally { await browser.close(); await server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
