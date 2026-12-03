// L’entrée dans l’app remplace la vitrine dans l’historique de cet onglet.
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const lien = e.target.closest?.('a[href]');
  if (!lien || lien.origin !== location.origin || (lien.pathname !== '/login.html' && !lien.hasAttribute('data-espace')) ||
      (lien.target && lien.target !== '_self') || lien.hasAttribute('download')) return;
  e.preventDefault();
  location.replace(lien.href);
}, true);

// Une ancre visitée avant la connexion peut encore laisser une entrée de vitrine dans l’historique.
function reprendreEspace() {
  try {
    if (sessionStorage.getItem('renzvi:espace')) location.replace('/dashboard.html');
  } catch {}
}
if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') reprendreEspace();
addEventListener('pageshow', e => { if (e.persisted) reprendreEspace(); });
