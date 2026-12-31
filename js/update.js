// Meldet den Service Worker an und lädt nach einem Update einmal neu.
// busy(): true, solange ein Neuladen stört (Schlacht, offenes Fenster). Danach lädt das Spiel von selbst neu.
export function watchUpdates({ busy = () => false } = {}) {
  let ready = false;
  const reload = () => { if (ready && !busy()) { ready = false; location.reload(); } };
  // Beim allerersten Besuch gibt es keine alte Version, also kein Neuladen
  let known = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!known) { known = true; return; }
    if (!ready) setInterval(reload, 1000);
    ready = true;
    reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    // Beim Öffnen fragt der Browser oft nicht selbst nach. Ohne diese Zeile bleibt eine kurze Sitzung auf der alten Version
    if (known) reg.update().catch(() => { /* ohne Netz egal */ });
    // Eine installierte App bleibt oft tagelang offen: beim Zurückkehren nach einem Update sehen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { /* ohne Netz egal */ }); });
  }).catch(err => console.warn('Offline-Modus nicht verfügbar', err));
}
