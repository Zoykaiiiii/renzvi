// Le composant React est chargé à la première visite et quand on rouvre ses préférences.
(() => {
  const key = 'flowzvi:cookies';
  function read() {
    try {
      const prefs = JSON.parse(localStorage.getItem(key));
      if (prefs?.necessary === true && typeof prefs.playlistCovers === 'boolean') return prefs;
    } catch {}
    return null;
  }

  let prefs = read(), host, unmount, opener;
  window.flowzviPlaylistCovers = () => prefs?.playlistCovers === true;

  function close() {
    unmount?.();
    unmount = null;
    host?.remove();
    host = null;
    opener?.focus({ preventScroll: true });
    opener = null;
  }
  function apply(next) {
    prefs = next;
    close();
    window.dispatchEvent(new Event('flowzvi:cookies'));
    if (!prefs) show();
  }
  async function show(trigger) {
    if (host) {
      host.querySelector('button')?.focus();
      return;
    }
    opener = trigger;
    const target = document.createElement('div');
    host = target;
    document.body.append(target);
    try {
      const { mount } = await import('./cookies-ui.js');
      if (host === target) unmount = mount(target, prefs, apply, Boolean(trigger));
    } catch {
      if (host === target) close();
    }
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-cookie-settings]');
    if (trigger) show(trigger);
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(read());
  });
  apply(prefs);
})();
