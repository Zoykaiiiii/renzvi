// Le dashboard vérifie la session à l’ouverture. La vitrine lit seulement son état local.
(() => {
  const key = 'sb-xjkmztfsyyccveaeyzov-auth-token';
  function actualiser() {
    let session;
    try { session = JSON.parse(localStorage.getItem(key)); } catch {}
    document.documentElement.toggleAttribute('data-session', Boolean(session?.access_token && session?.refresh_token));
  }
  actualiser();
  addEventListener('pageshow', actualiser);
  addEventListener('storage', e => { if (e.key === key || e.key === null) actualiser(); });
})();
