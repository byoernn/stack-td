// Diagnose: zeichnet Fehler, Warnungen, Bildrate und Geräteinfos auf (nur lokal, nichts wird gesendet).
// Klassisches Skript, läuft vor allen Modulen, damit auch Ladefehler erfasst werden.
// Bericht: window.__diag.report(); im Spiel über Regeln → Diagnose teilen oder herunterladen.
window.STACKSIEGE_VERSION = '1.1.0';
(function () {
  var t0 = Date.now(), logs = [], fps = [], MAX = 400;
  function push(kind, msg) {
    logs.push('[' + ((Date.now() - t0) / 1000).toFixed(1) + 's] ' + kind + ': ' + String(msg).slice(0, 2000));
    if (logs.length > MAX) logs.shift();
  }
  function fmt(args) {
    return Array.prototype.map.call(args, function (a) {
      if (a instanceof Error) return a.stack || a.message;
      if (typeof a === 'object') { try { return JSON.stringify(a); } catch (e) { return String(a); } }
      return String(a);
    }).join(' ');
  }
  addEventListener('error', function (e) {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) push('LADEFEHLER', e.target.src || e.target.href);
    else push('FEHLER', (e.error && e.error.stack) || (e.message + ' @ ' + e.filename + ':' + e.lineno + ':' + e.colno));
  }, true);
  addEventListener('unhandledrejection', function (e) { var r = e.reason; push('PROMISE', (r && r.stack) || r); });
  ['error', 'warn'].forEach(function (k) {
    var orig = console[k];
    console[k] = function () { push(k === 'error' ? 'KONSOLE-FEHLER' : 'WARNUNG', fmt(arguments)); return orig.apply(console, arguments); };
  });
  // Bildrate: Mittelwert je Sekunde, die letzten 3 Minuten
  var frames = 0, last = performance.now();
  (function tick(now) {
    frames++;
    if (now - last >= 1000) { if (!document.hidden) fps.push(Math.round(frames * 1000 / (now - last))); if (fps.length > 180) fps.shift(); frames = 0; last = now; }
    requestAnimationFrame(tick);
  })(last);

  function gl() {
    try {
      var c = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!c) return 'kein WebGL';
      var ext = c.getExtension('WEBGL_debug_renderer_info');
      return (ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) + ' / ' + c.getParameter(ext.UNMASKED_VENDOR_WEBGL) : c.getParameter(c.RENDERER)) + ', max. Textur ' + c.getParameter(c.MAX_TEXTURE_SIZE);
    } catch (e) { return 'WebGL-Fehler: ' + e.message; }
  }
  function store(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  window.__diag = {
    log: push,
    report: function (extra) {
      var meta = {}; try { meta = JSON.parse(store('stacksiege-meta') || '{}'); } catch (e) { /* egal */ }
      var cs = getComputedStyle(document.documentElement), app = null;
      try { app = window.StackSiegeApp && JSON.parse(window.StackSiegeApp.info()); } catch (e) { /* egal */ }
      var sorted = fps.slice().sort(function (a, b) { return a - b; });
      var lines = [
        'Stack & Siege – Diagnosebericht',
        'Zeit: ' + new Date().toISOString() + ' (läuft seit ' + Math.round((Date.now() - t0) / 1000) + ' s)',
        'Version: ' + (window.STACKSIEGE_VERSION || '?') + (app ? ' · App ' + app.version + ' (' + app.code + '), Android ' + app.android + ', ' + app.device : ' · Browser'),
        'Adresse: ' + location.href,
        'Browser: ' + navigator.userAgent,
        'Sprache: ' + document.documentElement.lang + ' (Gerät: ' + (navigator.languages || [navigator.language]).join(', ') + ')',
        'Bildschirm: ' + innerWidth + '×' + innerHeight + ' @' + devicePixelRatio + 'x, ' + (screen.orientation ? screen.orientation.type : '?') + ', Touch ' + (navigator.maxTouchPoints || 0),
        'Safe Area: ' + ['top', 'right', 'bottom', 'left'].map(function (s) { return cs.getPropertyValue('--sa-' + s).trim() || '?'; }).join(' '),
        'Kerne: ' + (navigator.hardwareConcurrency || '?') + ', Speicher: ' + (navigator.deviceMemory || '?') + ' GB',
        'Grafik: ' + gl(),
        'Grafikstufe: ' + (store('stacksiege-quality') || 'automatisch') + ', Ton: ' + (store('stacksiege-sound') || '?'),
        'Bildrate (fps): aktuell ' + (fps[fps.length - 1] || '?') + ', Median ' + (sorted[sorted.length >> 1] || '?') + ', schlechteste 10 % ' + (sorted[Math.floor(sorted.length * 0.1)] || '?') + ' (' + fps.length + ' s gemessen)',
        'Spielstand: Gold ' + meta.gold + ', Story ' + meta.story + (meta.storyDone ? ' (fertig)' : '') + ', besiegt: ' + (meta.cleared || []).join(', ') + ', Deck ' + (meta.deck || []).length + ', Booster ' + meta.packs,
        'Endlos-Rekorde: ' + (store('stacksiege-records') || '–'),
      ];
      if (extra) lines.push(extra);
      lines.push('', 'Fehler und Meldungen (' + logs.length + '):');
      lines = lines.concat(logs.length ? logs : ['(keine)']);
      return lines.join('\n');
    },
  };
})();
