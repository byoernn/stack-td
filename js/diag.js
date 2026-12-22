// Diagnose nach dem TrueGames-Standard (truegames-core, docs/diagnose.md).
// Standardmäßig aus. Nur die Person schaltet sie ein: Regeln → Diagnose, oder ?diag=1 in der Adresse.
// Einträge im Format OTLP-JSON. Auf GitHub Pages und in der Android-App gibt es keinen Versand an einen Server,
// nur den Datei-Export und, in der TrueGames-App, die Übergabe an window.TrueGames.
// Ausnahme: auf der Worker-Adresse sendet das Modul alle 10 s an /api/v1/diag (siehe ONLINE).
// Nie an diag.log() übergeben: Namen, Freitext, Spielstände.
import { createDiag } from '../vendor/truegames-core/client/diag.js';

export const VERSION = '1.3.0';
export const SERVICE = 'stack-td';
window.STACKSIEGE_VERSION = VERSION;

// Auf der Worker-Adresse (*.workers.dev) gibt es /api/v1/diag: Der Worker leitet an truegames-diag weiter.
// GitHub Pages und die Android-App haben keinen Worker: nur Datei-Export und TrueGames-App.
export const ONLINE = /\.workers\.dev$/.test(location.hostname);
export const diag = createDiag({ service: SERVICE, version: VERSION, endpoint: ONLINE ? '/api/v1/diag' : null });

/** Daten der Android-App von Stack & Siege, falls vorhanden. */
export function appInfo() {
  try { return window.StackSiegeApp ? JSON.parse(window.StackSiegeApp.info()) : null; } catch { return null; }
}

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
  const app = appInfo();
  diag.log('INFO', 'app.info', app ? `App ${app.version} (${app.code}), Android ${app.android}, ${app.device}` : 'Browser');
  diag.log('INFO', 'device.info', `Bildschirm ${innerWidth}×${innerHeight} @${devicePixelRatio}x, Kerne ${navigator.hardwareConcurrency || '?'}, Speicher ${navigator.deviceMemory || '?'} GB`);
  diag.log('INFO', 'gfx.info', glInfo());
}

// Bildrate: Mittelwert über 5 s als Messwert perf.fps, nur bei laufender Diagnose
let fpsOn = false;
function fpsLoop() {
  if (fpsOn) return;
  fpsOn = true;
  let frames = 0, t0 = performance.now();
  const tick = now => {
    if (!diag.active) { fpsOn = false; return; }
    frames++;
    if (now - t0 >= 5000) {
      if (!document.hidden) diag.metric('perf.fps', Math.round(frames * 1000 / (now - t0)), '1/s');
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

/** Datei speichern: TrueGames-App, eigene Android-App oder Download im Browser. */
export function exportDiag() {
  if (!diag.active) return null;
  if (window.TrueGames?.apiVersion >= 1) return diag.exportFile();
  if (window.StackSiegeApp) {
    window.StackSiegeApp.save(`truegames-diag-${SERVICE}-${diag.run}.json`, JSON.stringify(diag.exportRequest(), null, 1));
    return 'android';
  }
  return diag.exportFile();
}

/** Lesbare Zusammenfassung des laufenden Laufs für die Anzeige. */
export function summary() {
  const app = appInfo();
  const lines = [
    `Stack & Siege ${VERSION}${app ? ` · App ${app.version}, Android ${app.android}, ${app.device}` : ' · Browser'}`,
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
