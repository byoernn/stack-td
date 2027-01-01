// Diagnose nach dem TrueGames-Standard (truegames-core, docs/diagnose.md).
// Standardmäßig aus. Nur die Person schaltet sie ein: Regeln → Diagnose, oder ?diag=1 in der Adresse.
// Einträge im Format OTLP-JSON. Lokal gibt es keinen Versand an einen Server,
// nur den Datei-Export und, in der TrueGames-App, die Übergabe an window.TrueGames.
// Ausnahme: auf der Worker-Adresse sendet das Modul alle 10 s an /api/v1/diag (siehe ONLINE).
// Nie an diag.log() übergeben: Namen, Freitext, Spielstände.
import { createDiag } from '../vendor/truegames-core/client/diag.js';
import { saveFile } from '../vendor/truegames-core/client/files.js';

export const VERSION = '1.11.3';
export const SERVICE = 'stack-td';
window.STACKSIEGE_VERSION = VERSION;

// Auf der Worker-Adresse (*.workers.dev) gibt es /api/v1/diag: Der Worker leitet an truegames-diag weiter.
// Lokale Server haben keinen Worker: nur Datei-Export und TrueGames-App.
export const ONLINE = /\.workers\.dev$/.test(location.hostname);
export const diag = createDiag({ service: SERVICE, version: VERSION, endpoint: ONLINE ? '/api/v1/diag' : null });

/** Grafikchip und größte Textur, ohne Daten der Person. */
export function glInfo() {
  try {
    const c = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!c) return 'kein WebGL';
    const ext = c.getExtension('WEBGL_debug_renderer_info');
    return `${ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER)}, max. Textur ${c.getParameter(c.MAX_TEXTURE_SIZE)}`;
  } catch (e) { return `WebGL-Fehler: ${e.message}`; }
}

// Beim Einschalten einmal Gerät und Grafik festhalten
function startInfo() {
  diag.log('INFO', 'app.info', window.TrueGames ? 'TrueGames-App' : 'Browser');
  diag.log('INFO', 'device.info', `Bildschirm ${innerWidth}×${innerHeight} @${devicePixelRatio}x, Kerne ${navigator.hardwareConcurrency || '?'}, Speicher ${navigator.deviceMemory || '?'} GB`);
  diag.log('INFO', 'gfx.info', glInfo());
}

// Wohin geht die Zeit? Rechenzeit (Spiellogik und Zeichenbefehle) und Zeit des Grafikchips je Bild, nur bei laufender Diagnose.
// Die Grafikzeit misst jedes achte Bild. Kann der Browser das nicht, steht „?“ in der Zeile.
const cost = { cpu: 0, n: 0, gpu: 0, g: 0, i: 0, ext: undefined, query: null };
/** Führt draw() aus und misst dabei die Zeit des Grafikchips. */
export function measureGpu(gl, draw) {
  if (!diag.active) return draw();
  if (cost.ext === undefined) cost.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const { ext, query } = cost;
  if (!ext) return draw();
  if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { cost.gpu += gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6; cost.g++; }
    gl.deleteQuery(query); cost.query = null;
  }
  if (cost.query || cost.i++ % 8) return draw();
  const q = gl.createQuery();
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
  try { draw(); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); cost.query = q; }
}
/** Rechenzeit eines Bildes in ms melden. */
export function frameCost(ms) { if (diag.active) { cost.cpu += ms; cost.n++; } }

// Bildrate: Mittelwert über 5 s als Messwert perf.fps, nur bei laufender Diagnose
let fpsOn = false, situation = () => '';
/** Beschreibt für die Diagnose, was gerade läuft: nur technische Angaben, kein Spielstand. */
export function setSituation(f) { situation = f; }
function fpsLoop() {
  if (fpsOn) return;
  fpsOn = true;
  let frames = 0, t0 = performance.now();
  const tick = now => {
    if (!diag.active) { fpsOn = false; return; }
    frames++;
    if (now - t0 >= 5000) {
      if (!document.hidden) diag.metric('perf.fps', Math.round(frames * 1000 / (now - t0)), '1/s');
      if (!document.hidden) diag.log('INFO', 'perf.detail', `Rechenzeit ${cost.n ? (cost.cpu / cost.n).toFixed(1) : '?'} ms, Grafikzeit ${cost.g ? (cost.gpu / cost.g).toFixed(1) : '?'} ms, ${situation()}`);
      cost.cpu = cost.n = cost.gpu = cost.g = 0;
      frames = 0; t0 = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function startDiag() {
  const fresh = !diag.active;
  diag.start();
  if (fresh) startInfo();
  fpsLoop();
  return diag.run;
}

/** Datei speichern. App-Version 1 übernimmt die Einträge selbst ('app'), sonst gilt das Ergebnis von saveFile() aus dem Kern. */
export async function exportDiag() {
  if (!diag.active) return null;
  if (window.TrueGames?.apiVersion === 1) return diag.exportFile();
  return saveFile({ name: `truegames-diag-${SERVICE}-${diag.run}.json`, mime: 'application/json', data: JSON.stringify(diag.exportRequest(), null, 1) });
}

/** Lesbare Zusammenfassung des laufenden Laufs für die Anzeige. */
export function summary() {
  const lines = [
    `Stack & Siege ${VERSION} · ${window.TrueGames ? 'TrueGames-App' : 'Browser'}`,
    `Grafik: ${glInfo()}`,
  ];
  const req = diag.exportRequest();
  if (!req) return lines.concat('', 'Diagnose ist aus.').join('\n');
  const recs = req.resourceLogs[0].scopeLogs[0].logRecords;
  const attr = (r, k) => { const a = r.attributes.find(x => x.key === k); return a ? (a.value.stringValue ?? a.value.intValue ?? a.value.doubleValue) : ''; };
  lines.push(`Lauf: ${diag.run} · ${recs.length} Einträge`, '');
  for (const r of recs.slice(-40)) {
    const time = new Date(Number(String(r.timeUnixNano).slice(0, -6))).toLocaleTimeString();
    const ev = attr(r, 'event.name');
    const body = ev === 'metric' ? `${attr(r, 'truegames.metric.name')} = ${attr(r, 'truegames.metric.value')} ${attr(r, 'truegames.metric.unit')}` : r.body.stringValue;
    lines.push(`${time} ${r.severityText} ${ev}: ${body}`);
  }
  return lines.join('\n');
}

// Eine laufende Diagnose übersteht das Neuladen: Bildrate weiter messen
if (diag.active) fpsLoop();

// Für den Emulator-Test und die Fehlersuche in der Konsole
window.__diag = { diag, start: startDiag, summary, exportDiag };
