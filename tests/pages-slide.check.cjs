// NODE_PATH=~/pw/node_modules [VIDEO=/tmp/videos] node tests/pages-slide.check.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { start } = require('./demo.cjs');

(async () => {
  const server = await start(), browser = await chromium.launch();
  const states = {
    inspiration: { p: 0, c: 0, r: 0, w: 4, h: 3 },
    compte: { p: 0, c: 0, r: 3, w: 4, h: 3 },
    etude: { p: 0, c: 4, r: 0, w: 8, h: 4 },
    notes: { p: 1, c: 0, r: 0, w: 6, h: 3 },
  };
  async function open(bac, width, touch = false, reducedMotion = 'no-preference') {
    const viewport = { width, height: touch ? 840 : 900 };
    const { rows } = server.bac('plein', bac);
    Object.assign(rows.ecran, {
      widgets: Object.keys(states),
      where: Object.fromEntries(Object.keys(states).map(id => [id, 'study'])),
      look: { theme: 'dark' },
      vues: { v: 1, places: { pages: { study: { n: 3, d: states } } } },
    });
    const context = await browser.newContext({
      viewport, hasTouch: touch, isMobile: touch, reducedMotion,
      ...(process.env.VIDEO && bac === 'bureau' && { recordVideo: { dir: process.env.VIDEO, size: viewport } }),
    });
    const page = await context.newPage();
    await page.goto(server.url + `/dashboard.html?profil=plein&bac=${bac}&pages=1&labo=1`);
    await page.locator('#dashboard-entrance').waitFor({ state: 'detached' });
    await page.locator('.pg-dot').first().waitFor();
    return { page, context };
  }
  const dot = (page, index) => page.locator('.pg-dot').nth(index);
  const setPoint = (page, index) => dot(page, index).evaluate(b => b.click());
  const settled = page => page.waitForFunction(() =>
    !document.querySelector('#board').getAnimations({ subtree: true }).some(a => a.effect.getTiming().duration === 230 && a.playState === 'running'));
  async function aligned(page, index) {
    await settled(page);
    assert.equal(await dot(page, index).getAttribute('aria-current'), 'page');
    await page.evaluate(({ index, states }) => {
      const v = document.querySelector('.pg-viewport'), grid = document.querySelector('#screen').getBoundingClientRect();
      if (v.scrollLeft !== index * v.clientWidth || document.documentElement.scrollWidth !== v.clientWidth) throw Error('Alignement du cadre');
      for (const [id, state] of Object.entries(states)) {
        const r = document.querySelector(`#board [data-widget=${id}]`).getBoundingClientRect();
        const inside = r.left >= grid.left - 1 && r.right <= grid.right + 1;
        const offscreen = r.right <= 0 || r.left >= v.clientWidth;
        if (state.p === index ? !inside : !offscreen) throw Error(`Position finale de ${id}`);
      }
    }, { index, states });
  }

  async function throughGutters(page, index, checkLeft) {
    const result = await page.evaluate(({ index, checkLeft }) => {
      const board = document.querySelector('#board'), viewport = board.parentElement;
      const grid = document.querySelector('#screen').getBoundingClientRect();
      const fixed = () => ['#wall', '.screen-tools', '.pg-dots'].map(sel => {
        const { x, y, width, height } = document.querySelector(sel).getBoundingClientRect();
        return [x, y, width, height];
      });
      const before = fixed();
      document.querySelectorAll('.pg-dot')[index].click();
      const slide = box => box.getAnimations().find(a => a.effect.getTiming().duration === 230);
      const cards = [...board.querySelectorAll('.widget:not([hidden])')].filter(slide);
      const animations = cards.map(slide);
      const direction = index ? 1 : -1, incoming = board.querySelector(`[data-widget=${index ? 'notes' : 'etude'}]`);
      const start = parseFloat(slide(incoming)?.effect.getKeyframes()[0].translate);
      const seen = new Set();
      for (let t = 5; t < 230; t += 5) {
        animations.forEach(a => { a.currentTime = t; });
        for (const card of cards) {
          const r = card.getBoundingClientRect();
          for (const [side, l, h] of [['left', 2, grid.left - 2], ['right', grid.right + 2, viewport.clientWidth - 2]]) {
            const first = Math.max(l, r.left + 4), last = Math.min(h, r.right - 4);
            if (first < last && document.elementFromPoint((first + last) / 2, r.top + 36)?.closest('.widget') === card) seen.add(side);
          }
        }
      }
      animations.forEach(a => a.finish());
      return { direction: Math.sign(start) === direction, left: !checkLeft || seen.has('left'), right: seen.has('right'), fixed: JSON.stringify(fixed()) === JSON.stringify(before) };
    }, { index, checkLeft });
    assert.deepEqual(result, { direction: true, left: true, right: true, fixed: true });
    await aligned(page, index);
  }

  async function swipe(context, page, from, to, y) {
    const cdp = await context.newCDPSession(page);
    try {
      const send = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] });
      await send('touchStart', from);
      for (let i = 1; i <= 10; i++) await send('touchMove', from + (to - from) * i / 10);
      await send('touchEnd');
    } finally { await cdp.detach(); }
  }

  try {
    const { page, context } = await open('bureau', 1440);
    const video = page.video();
    if (video) {
      await page.waitForTimeout(500);
      await dot(page, 1).click();
      await page.waitForTimeout(900);
      await dot(page, 0).click();
      await page.waitForTimeout(900);
      await context.close();
      await video.saveAs(`${process.env.VIDEO}/renzvi-slide-widgets.webm`);
    }
    const desktop = video ? await open('bureauverification', 1440) : { page, context };
    for (const expanded of [false, true]) {
      if (expanded) await desktop.page.locator('#bar-toggle').click();
      await throughGutters(desktop.page, 1, !expanded);
      await throughGutters(desktop.page, 0, !expanded);
    }
    await desktop.page.evaluate(async () => {
      const dots = document.querySelectorAll('.pg-dot');
      dots[1].click();
      await new Promise(requestAnimationFrame);
      dots[2].click();
    });
    await aligned(desktop.page, 2);
    await desktop.page.evaluate(() => { document.documentElement.dataset.densite = 'aeree'; });
    await desktop.page.waitForFunction(() => document.querySelector('#board').style.getPropertyValue('--pg-columns').includes(' 24px '));
    await aligned(desktop.page, 2);
    await setPoint(desktop.page, 0);
    await aligned(desktop.page, 0);
    const moving = desktop.page;
    const title = await moving.locator('[data-widget=inspiration] > .head h2').boundingBox();
    const original = await moving.locator('[data-widget=inspiration]').boundingBox();
    const x = title.x + 10, y = title.y + title.height / 2, edge = 1418;
    await moving.mouse.move(x, y);
    await moving.mouse.down();
    await moving.locator('[data-widget=inspiration].lifted').waitFor();
    const during = moving.waitForFunction(({ edge, dx }) => {
      const notes = document.querySelector('[data-widget=notes]');
      if (!notes.getAnimations().some(a => a.effect.getTiming().duration === 230 && a.playState === 'running')) return false;
      const box = document.querySelector('[data-widget=inspiration]');
      return {
        fixed: getComputedStyle(box).position === 'fixed',
        aligned: Math.abs(box.getBoundingClientRect().left + dx - edge) < 2,
        animated: box.getAnimations().some(a => a.effect.getTiming().duration === 230),
      };
    }, { edge, dx: x - original.x });
    await moving.mouse.move(edge, y, { steps: 5 });
    assert.deepEqual(await (await during).jsonValue(), { fixed: true, aligned: true, animated: false });
    await moving.mouse.move(x, y + 360, { steps: 6 });
    await moving.locator('.pg-drop:not(.bad)').waitFor();
    await moving.mouse.up();
    await moving.waitForFunction(() => document.querySelector('#saved').textContent === 'Enregistré');
    const rows = server.bac('plein', video ? 'bureauverification' : 'bureau').rows;
    assert.equal(rows.ecran.vues.places.pages.study.d.inspiration.p, 1);
    await desktop.context.close();

    for (const reduced of [false, true]) {
      const { page, context } = await open(reduced ? 'reduit' : 'mobile', 390, true, reduced ? 'reduce' : 'no-preference');
      for (const expanded of [false, true]) {
        if (expanded) {
          await page.setViewportSize({ width: 680, height: 840 });
          await page.waitForFunction(() => document.querySelector('.pg-viewport').clientWidth === 680);
          await page.locator('#bar-toggle').tap();
        }
        // Commencer à droite du tiroir pour tester le geste lorsque le menu est ouvert.
        const [left, right] = expanded ? [306, 674] : [8, 382];
        for (const [from, to, index] of [[right, left, 1], [left, right, 0]]) {
          await swipe(context, page, from, to, 540);
          await page.waitForFunction(index => {
            const v = document.querySelector('.pg-viewport');
            return v.scrollLeft === index * v.clientWidth;
          }, index, { timeout: 4000 }).catch(async error => {
            const physical = await page.locator('.pg-viewport').evaluate((v, x) => ({
              x: v.scrollLeft, target: document.elementFromPoint(x, 540)?.className,
            }), from);
            throw new Error(`Balayage vers ${index + 1}, menu ${expanded ? 'ouvert' : 'replié'}, réduction ${reduced}, ${JSON.stringify(physical)}. ${error.message}`);
          });
          await aligned(page, index);
        }
        await setPoint(page, 1);
        if (reduced) {
          assert.equal(await page.locator('#board').evaluate(b => b.getAnimations({ subtree: true }).some(a => a.effect.getTiming().duration === 230)), false);
        }
        await aligned(page, 1);
        await setPoint(page, 0);
        await aligned(page, 0);
      }
      await context.close();
    }
    console.log('Slide des widgets : marges, alignement, clics et gestes tactiles OK');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
