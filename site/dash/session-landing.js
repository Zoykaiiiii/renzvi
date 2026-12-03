// Le dashboard vérifie la session à l’ouverture. La vitrine lit seulement son état local.
(() => {
  const key = 'sb-xjkmztfsyyccveaeyzov-auth-token';
  function actualiser() {
    let session;
    try { session = JSON.parse(localStorage.getItem(key)); } catch {}
    const connecte = Boolean(session?.access_token && session?.refresh_token);
    document.documentElement.toggleAttribute('data-session', connecte);
    if (connecte && ['/', '/index.html'].includes(location.pathname)) {
      try {
        if (localStorage.getItem('renzvi:espace') || sessionStorage.getItem('renzvi:espace')) location.replace('/dashboard.html');
      } catch {}
    }
  }
  actualiser();
  addEventListener('pageshow', actualiser);
  addEventListener('storage', e => { if (e.key === key || e.key === 'renzvi:espace' || e.key === null) actualiser(); });
})();
