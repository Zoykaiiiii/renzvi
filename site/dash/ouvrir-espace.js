// L’entrée dans l’app remplace la vitrine dans l’historique de cet onglet.
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const lien = e.target.closest?.('a[href]');
  if (!lien || lien.origin !== location.origin || (lien.pathname !== '/login.html' && !lien.hasAttribute('data-espace')) ||
      (lien.target && lien.target !== '_self') || lien.hasAttribute('download')) return;
  e.preventDefault();
  if (lien.hasAttribute('data-espace')) {
    try { localStorage.setItem('renzvi:espace', '1'); } catch {}
  }
  location.replace(lien.href);
}, true);
