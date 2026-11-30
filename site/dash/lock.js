// Verrou de confidentialité de l’écran. L’authentification et la sécurité par ligne protègent le compte.
(() => {
  const LEN = 6, ITER = 210000, FREE_TRIES = 5, BASE_WAIT = 30000, MAX_WAIT = 15 * 60000;
  const AUTO = [[0, 'Jamais'], [5, 'Après 5 min sans activité'], [15, 'Après 15 min sans activité'], [30, 'Après 30 min sans activité']];
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const node = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });
  const btn = (cls, text, onclick) => Object.assign(node('button', cls, text), { type: 'button', onclick });
  async function derive(code, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  }
  // Un code trop évident ne cache rien : mêmes chiffres, suite, ou les classiques.
  function weak(code) {
    if (/^(\d)\1+$/.test(code)) return true;
    const d = [...code].map(Number);
    const step = d[1] - d[0];
    if (Math.abs(step) === 1 && d.every((x, i) => i === 0 || x - d[i - 1] === step)) return true;
    return ['121212', '112233', '123123', '696969', '159753'].includes(code);
  }

  window.renzviLock = function (ctx) {
    const KEY = `renzvi:verrou:${ctx.userId}`;
    let ancien = null;
    try {
      const r = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (r?.v === 1 && r.salt && r.hash) ancien = r;
    } catch {}
    function retirerAncien() {
      ancien = null;
      try { localStorage.removeItem(KEY); } catch {}
    }
    let rec = ancien, locked = false, back = null, lastActive = Date.now(), hiddenAt = 0, waitTimer = 0, onChangeUi = () => {};
    let file = Promise.resolve();
    function envoyer(action, params = {}) {
      const prochain = file.then(async () => {
        const avant = rec;
        const resultat = await ctx.sync(action, params);
        if (resultat.revision && ancien) retirerAncien();
        rec = resultat.revision ? resultat : ancien;
        if (avant?.revision !== rec?.revision || avant?.auto !== rec?.auto || !!avant !== !!rec) onChangeUi();
        return resultat;
      });
      file = prochain.catch(() => {});
      return prochain;
    }
    const waitLeft = () => Math.max(0, (rec?.until ?? 0) - Date.now());

    async function refresh() {
      const revision = rec?.revision;
      await envoyer('etat');
      if (rec && (rec.revision !== revision || !initialise)) lock();
      if (!rec && locked) unlock();
      if (locked && !checking) showWait();
      initialise = true;
    }
    let initialise = false;

    // ---------- L'écran verrouillé ----------
    const veil = node('div', 'lock-screen');
    veil.setAttribute('role', 'dialog');
    veil.setAttribute('aria-modal', 'true');
    veil.setAttribute('aria-labelledby', 'lock-title');
    veil.hidden = true;
    const card = node('div', 'lock-card');
    const mark = node('div', 'lock-mark');
    mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="9" height="9" rx="3" fill="currentColor"/><rect x="13" y="2" width="9" height="9" rx="3" fill="currentColor" opacity=".3"/><rect x="2" y="13" width="9" height="9" rx="3" fill="currentColor" opacity=".3"/><rect x="13" y="13" width="9" height="9" rx="3" fill="currentColor" opacity=".3"/></svg>';
    const h = node('h1', 'lock-title', 'Écran verrouillé');
    h.id = 'lock-title';
    const sub = node('p', 'lock-sub', 'Entre ton code à 6 chiffres.');
    const msg = node('p', 'lock-msg');
    msg.id = 'lock-msg';
    msg.setAttribute('role', 'alert');
    const slots = window.CodeSlots({ length: LEN, label: 'Code de l’écran', describedBy: 'lock-msg', onComplete: code => tryUnlock(code) });
    const forgot = btn('link lock-forgot', 'Code oublié ?', () => askForgot());
    const forgotBox = node('div', 'lock-forgot-box');
    forgotBox.hidden = true;
    card.append(mark, h, sub, slots.el, msg, forgot, forgotBox);
    veil.append(card);
    document.body.append(veil);

    function askForgot() {
      forgotBox.replaceChildren(
        node('p', '', 'Reconnecte-toi avec Google ou un code reçu par email pour réinitialiser le verrou du compte.'),
        (() => {
          const a = node('div', 'actions');
          const out = btn('primary', 'Me déconnecter', async () => {
            out.disabled = true;
            try {
              const ok = await ctx.signOut(async () => {
                if (rec?.revision && !(await envoyer('recuperer')).ok) return false;
                retirerAncien();
                return true;
              });
              if (ok) return;
            } catch {}
            out.disabled = false;
            msg.textContent = 'La réinitialisation n’a pas pu démarrer. Réessaie.';
          });
          a.append(btn('ghost', 'Annuler', () => { forgotBox.hidden = true; forgot.hidden = false; slots.focus(); }), out);
          return a;
        })(),
      );
      forgot.hidden = true;
      forgotBox.hidden = false;
      forgotBox.querySelector('.primary').focus();
    }
    function showWait() {
      clearTimeout(waitTimer);
      const left = waitLeft();
      slots.disable(left > 0);
      if (left > 0) {
        msg.textContent = `Trop d’essais. Réessaie dans ${left >= 60000 ? `${Math.ceil(left / 60000)} min` : `${Math.ceil(left / 1000)} s`}.`;
        waitTimer = setTimeout(showWait, 1000);
      } else if (/^Trop/.test(msg.textContent)) { msg.textContent = ''; slots.focus(); }
    }
    let checking = false;
    async function tryUnlock(code) {
      if (waitLeft() > 0 || checking) return;
      // La vérification prend un instant (PBKDF2) : pas de deuxième essai pendant ce temps.
      checking = true;
      slots.disable(true);
      let ok;
      try {
        if (ancien && rec === ancien) {
          ok = await derive(code, unb64(ancien.salt)) === ancien.hash;
          if (ok) ok = (await envoyer('definir', { p_nouveau: code, p_auto: ancien.auto })).ok;
          else {
            const fails = (ancien.fails ?? 0) + 1;
            ancien.fails = fails;
            ancien.until = fails >= FREE_TRIES ? Date.now() + Math.min(MAX_WAIT, BASE_WAIT * 2 ** (fails - FREE_TRIES)) : 0;
            try { localStorage.setItem(KEY, JSON.stringify(ancien)); } catch {}
          }
        } else {
          ok = (await envoyer('verifier', { p_code: code })).ok;
          if (!rec) ok = true;
        }
      } catch {
        msg.textContent = 'Impossible de vérifier le code. Réessaie.';
        slots.clear();
        slots.disable(false);
        slots.focus();
        return;
      } finally {
        checking = false;
      }
      slots.disable(false);
      if (ok) {
        const revision = rec?.revision;
        slots.setStatus('success');
        msg.textContent = '';
        setTimeout(() => {
          if (locked && rec?.revision === revision) unlock();
          else slots.clear();
        }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420);
        return;
      }
      const fails = rec?.fails ?? 0;
      slots.setStatus('error');
      msg.textContent = fails === 0 ? 'Entre le code actuel de ton compte.' : fails >= FREE_TRIES ? '' : `Code incorrect. ${FREE_TRIES - fails > 1 ? `Encore ${FREE_TRIES - fails} essais` : 'Encore 1 essai'} avant une attente.`;
      setTimeout(() => { slots.setStatus('idle'); showWait(); if (waitLeft() === 0) slots.focus(); }, 420);
    }
    function lock() {
      if (!rec || locked) return;
      locked = true;
      back = document.activeElement;
      ctx.closeAll();
      document.body.classList.add('locked');
      // Tout le reste devient inerte : ni clic, ni clavier, ni lecteur d'écran. Le minuteur et les sons continuent.
      for (const n of document.body.children) if (n !== veil && n.tagName !== 'SCRIPT') { n.dataset.lockInert = n.inert ? 'keep' : ''; n.inert = true; }
      slots.clear();
      msg.textContent = '';
      forgotBox.hidden = true;
      forgot.hidden = false;
      veil.hidden = false;
      showWait();
      if (waitLeft() === 0) slots.focus();
      ctx.say('Écran verrouillé');
    }
    function unlock() {
      clearTimeout(waitTimer);
      locked = false;
      veil.hidden = true;
      document.body.classList.remove('locked');
      for (const n of document.body.children) if ('lockInert' in n.dataset) { n.inert = n.dataset.lockInert === 'keep'; delete n.dataset.lockInert; }
      lastActive = Date.now();
      slots.clear();
      if (back?.isConnected && back !== document.body) back.focus();
      ctx.say('Écran déverrouillé');
    }

    // ---------- Verrouillage automatique ----------
    for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, () => { if (!locked) lastActive = Date.now(); }, { passive: true, capture: true });
    const autoMs = () => (rec?.auto ?? 0) * 60000;
    setInterval(() => { if (!locked && autoMs() && Date.now() - lastActive >= autoMs()) lock(); }, 15000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (!locked && autoMs() && hiddenAt && Date.now() - hiddenAt >= autoMs()) lock();
      refresh().catch(() => {});
    });

    // ---------- Réglages ----------
    const dlg = node('dialog', 'glass lock-setup');
    dlg.setAttribute('aria-labelledby', 'lock-setup-title');
    document.body.append(dlg);
    // steps : 'verify' (code actuel), 'new', 'confirm'. then : 'set' | 'off'
    function flow(then) {
      const back2 = document.activeElement;
      const steps = [...(rec ? ['verify'] : []), ...(then === 'set' ? ['new', 'confirm'] : [])];
      let i = 0, first = '', actuel = null;
      const title = node('h2', '', then === 'off' ? 'Désactiver le verrou' : rec ? 'Changer le code' : 'Choisir un code');
      title.id = 'lock-setup-title';
      const lead = node('p', 'desc');
      const err = node('p', 'lock-msg');
      err.id = 'lock-setup-msg';
      err.setAttribute('role', 'alert');
      const slot = node('div', 'lock-setup-slot');
      const actions = node('div', 'actions');
      actions.append(btn('ghost', 'Annuler', () => dlg.close()));
      dlg.replaceChildren(title, lead, slot, err, actions);
      let cs = null;
      async function done(code) {
        const step = steps[i];
        cs.disable(true);
        try {
          if (step === 'verify') {
            if (waitLeft() > 0) throw new Error('Trop d’essais. Attends un peu avant de réessayer.');
            const r = await envoyer(then === 'off' ? 'desactiver' : 'verifier', { p_code: code });
            if (!r.ok) throw new Error('Code incorrect.');
            if (then === 'off') { dlg.close(); ctx.say('Verrou désactivé sur le compte'); return; }
            actuel = code;
          } else if (step === 'new') {
            if (weak(code)) throw new Error('Ce code est trop facile à deviner. Évite les suites et les chiffres répétés.');
            first = code;
          } else {
            if (code !== first) {
              i = steps.indexOf('new');
              first = '';
              show();
              err.textContent = 'Les deux codes ne sont pas identiques. Recommence.';
              return;
            }
            const r = await envoyer('definir', { p_code: actuel, p_nouveau: code });
            if (!r.ok) throw new Error('Le code a changé sur un autre appareil. Ferme cette fenêtre et réessaie.');
            cs.setStatus('success');
            setTimeout(() => { dlg.close(); ctx.say('Verrou activé sur le compte'); }, 420);
            return;
          }
          i++;
          show();
        } catch (erreur) {
          err.textContent = erreur.message;
          cs.setStatus('error');
          setTimeout(() => { if (dlg.open) { cs.setStatus('idle'); cs.disable(false); cs.focus(); } }, 420);
        }
      }
      function show() {
        cs?.destroy();
        const step = steps[i];
        lead.textContent = step === 'verify' ? 'Entre ton code actuel.' : step === 'new' ? 'Choisis 6 chiffres. Évite ta date de naissance et les suites.' : 'Entre-le une seconde fois pour confirmer.';
        err.textContent = '';
        cs = window.CodeSlots({ length: LEN, label: step === 'verify' ? 'Code actuel' : step === 'new' ? 'Nouveau code' : 'Confirmer le code', describedBy: 'lock-setup-msg', onComplete: done });
        slot.replaceChildren(cs.el);
        cs.focus();
      }
      dlg.onclose = () => { cs?.destroy(); back2?.isConnected && back2.focus(); };
      dlg.showModal();
      show();
    }

    // onState(activé) : prévient le menu du compte, qui affiche l'état dans sa ligne repliée.
    function settingsSection({ onState } = {}) {
      const sec = node('section', 'set-sec lock-set');
      sec.setAttribute('aria-labelledby', 'set-lock');
      const h3 = node('h3', '', 'Verrouillage de l’écran');
      h3.id = 'set-lock';
      const state = node('p', 'desc lock-state');
      const tools = node('div', 'lock-tools');
      const autoRow = node('div', 'set-row');
      const autoLabel = node('label', '', 'Verrouiller seul');
      autoLabel.htmlFor = 'lock-auto';
      const auto = node('select');
      auto.id = 'lock-auto';
      for (const [v, t] of AUTO) auto.append(Object.assign(node('option', '', t), { value: String(v) }));
      auto.onchange = async () => {
        try {
          if (!(await envoyer('auto', { p_auto: Number(auto.value) })).ok) throw new Error();
          lastActive = Date.now();
        } catch {
          draw();
          state.textContent = 'Le délai n’a pas pu être enregistré. Réessaie.';
        }
      };
      autoRow.append(autoLabel, auto);
      // L'essentiel en une phrase ; les limites et le code oublié restent à un clic.
      const help = node('p', 'desc lock-help', 'Le même code verrouille l’écran sur tous les appareils connectés à ton compte.');
      const more = node('details', 'lock-more');
      more.append(node('summary', '', 'Limites et code oublié'), node('p', 'desc', 'Ce verrou masque l’écran. La connexion Flowzvi protège ton compte. Pour réinitialiser un code oublié, reconnecte-toi dans les 15 minutes suivant la demande.'));
      function draw() {
        const on = !!rec;
        state.textContent = on ? 'Activé sur ton compte.' : 'Désactivé.';
        tools.replaceChildren(...(on
          ? [btn('primary', 'Verrouiller maintenant', () => lock()), btn('ghost', 'Changer le code', () => flow('set')), btn('ghost', 'Désactiver', () => flow('off'))]
          : [btn('primary', 'Choisir un code', () => flow('set'))]));
        autoRow.hidden = !on;
        auto.value = String(rec?.auto ?? 0);
        onState?.(on);
      }
      onChangeUi = draw;
      draw();
      sec.append(h3, state, tools, autoRow, help, more);
      return sec;
    }

    return { lock, refresh, isLocked: () => locked, enabled: () => !!rec, settingsSection };
  };
})();
