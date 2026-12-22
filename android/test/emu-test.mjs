// Test der Android-App im Emulator (läuft in .github/workflows/android-emulator.yml).
// Steuert die WebView über die DevTools (nur Debug-APK), macht Screenshots per adb und schreibt results.json.
import { _android as android } from 'playwright-core';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const OUT = process.argv[2] || 'emu-results';
const PKG = 'io.github.byoernn.stacksiege';
const adb = cmd => execSync(`adb ${cmd}`, { encoding: 'utf8', timeout: 30000 }).trim();
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung: ' + what)), ms))]);
const shot = name => execSync(`adb exec-out screencap -p > ${OUT}/${name}.png`, { timeout: 30000 });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = { steps: [], errors: [], console: [] };
const step = (name, data = {}) => { R.steps.push({ name, ...data }); console.log(name, JSON.stringify(data)); try { writeFileSync(`${OUT}/results.json`, JSON.stringify(R, null, 2)); } catch { /* egal */ } };

let device = null;
async function connect() {
  let last = null;
  for (let i = 0; i < 20; i++) {
    try {
      if (!device) [device] = await android.devices();
      const wv = await device.webView({ pkg: PKG }, { timeout: 15000 });
      const page = await wv.page();
      return { b: { close: async () => {} }, page };
    } catch (e) { last = e; }
    await sleep(3000);
  }
  throw new Error('WebView nicht erreichbar: ' + (last && last.message));
}
function watch(page) {
  page.on('pageerror', e => R.errors.push(String(e.message || e)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(m.type() + ': ' + m.text()); });
}
const loaded = page => page.waitForFunction(() => document.getElementById('loading')?.style.display === 'none', null, { timeout: 240000 });

try {
  let { b, page } = await connect(); watch(page);
  const t0 = Date.now(); await loaded(page);
  step('geladen', { s: Math.round((Date.now() - t0) / 1000), url: page.url(), lang: await page.evaluate(() => document.documentElement.lang),
    size: await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]),
    webgl: await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); return c ? c.getParameter(c.RENDERER) : 'kein WebGL2'; }),
    ua: await page.evaluate(() => navigator.userAgent) });
  // Diagnose nach TrueGames-Standard einschalten: ist anfangs aus
  step('Diagnose', await page.evaluate(() => { const off = !window.__diag.diag.active; return { warAus: off, run: window.__diag.start() }; }));
  await sleep(3000); shot('1-start-neu');

  // Spielstand mit fertiger Story und Sammlung, dann neu laden
  await page.evaluate(() => {
    const coll = {}; for (const id of ['goblin', 'orc', 'ghost', 'drake', 'knight', 'troll', 'bat', 'skeleton', 'archer', 'cannon', 'ballista', 'mage', 'frosttower', 'fog', 'rage', 'fireball', 'shield', 'ghost_s3', 'ballista_s4']) coll[id] = 4;
    localStorage.setItem('stacksiege-meta', JSON.stringify({ gold: 500, coll, deck: [], pity: 0, packs: 0, seen: {}, cleared: ['knappe', 'ritter', 'kriegsherr', 'albtraum'], story: 8, storyDone: true, chaptersWon: [0, 1, 2, 3, 4, 5, 6, 7] }));
    localStorage.setItem('stacksiege-progress', '3');
  });
  await page.reload(); await loaded(page); await sleep(2000);
  await page.click('[data-mode=duel]'); await sleep(500);
  shot('2-start-feldzug');
  step('Stufen', { diffs: await page.$$eval('#diffChoice .chip b', e => e.map(x => x.textContent)) });

  // Kriegskammer mit Auto-Deck
  await page.click('#collBtn'); await sleep(800); await page.click('#autoDeck').catch(() => {}); await sleep(800);
  shot('3-kriegskammer');
  await page.click('#collClose'); await sleep(500);

  // Duell auf Ödland, der Bot spielt für den Spieler
  await page.click('[data-map=oedland]'); await page.click('[data-diff=blutmond]'); await page.click('#startBtn'); await sleep(2500);
  shot('4-duell');
  const canvasPng = async name => {
    const url = await page.evaluate(() => { const sc = window.__stackSiege.scene; sc.composer.render(); return sc.renderer.domElement.toDataURL('image/png'); });
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    return page.evaluate(() => { const sc = window.__stackSiege.scene, gl = sc.renderer.getContext(); sc.composer.render(); const px = new Uint8Array(4 * 64); gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px); let sum = 0; for (const v of px) sum += v; return { avg: Math.round(sum / px.length), floatRT: sc.floatRT, bloom: sc.bloom.enabled, w: gl.drawingBufferWidth, h: gl.drawingBufferHeight, lost: gl.isContextLost(), canvas: [sc.renderer.domElement.clientWidth, sc.renderer.domElement.clientHeight] }; });
  };
  try { step('Zeichenfläche', await within(canvasPng('4b-canvas-direkt'), 90000, 'Zeichenfläche')); } catch (e) { R.errors.push(e.message); }
  try { writeFileSync(`${OUT}/diagnose.json`, await within(page.evaluate(() => JSON.stringify(window.__diag.diag.exportRequest(), null, 1)), 60000, 'Diagnose')); writeFileSync(`${OUT}/diagnose.txt`, await page.evaluate(() => window.__diag.summary())); } catch (e) { R.errors.push(e.message); }
  const play = secs => page.evaluate(async secs => {
    const Game = await import(new URL('js/game.js', location.href).href); const S = window.__stackSiege, G = S.G;
    const t0 = performance.now(); let frames = 0;
    while (S.G === G && G.phase !== 'over' && performance.now() - t0 < secs * 1000) {
      await new Promise(r => requestAnimationFrame(r)); frames++;
      if (G.phase === 'play' && G.turn === 'p') for (let k = 0; k < 12 && G.phase === 'play' && G.turn === 'p'; k++) {
        const a = Game.aiAction(G, 'p');
        if (a.type === 'play') { if (Game.playCard(G, 'p', a.uid, a.slot)) Game.endTurn(G, 'p'); }
        else if (a.type === 'release') { if (Game.release(G, 'p')) Game.endTurn(G, 'p'); break; }
        else { Game.endTurn(G, 'p'); break; }
      }
    }
    return { phase: G.phase, round: G.round, fps: Math.round(frames / ((performance.now() - t0) / 1000)), units: G.wave?.units.length || 0 };
  }, secs);
  step('Duell gespielt', await within(play(45), 120000, 'Duell'));
  shot('5-duell-spaeter');

  // Querformat
  try { adb('emu rotate'); } catch (e) { R.errors.push('Drehen: ' + e.message); } await sleep(5000);
  step('quer', { size: await page.evaluate(() => [innerWidth, innerHeight]) });
  shot('6-quer-duell');
  step('Duell quer', await within(play(20), 90000, 'Duell quer'));
  shot('7-quer-spaeter');

  // Zurück-Taste: öffnet im Spiel das Regelfenster mit „Partie verlassen“
  adb('shell input keyevent 4'); await sleep(1500);
  const rules = await page.evaluate(() => ({ rules: !document.getElementById('rules').classList.contains('hidden'), leave: !document.getElementById('leaveBtn').hidden }));
  step('Zurück im Spiel', rules); shot('8-quer-zurueck');
  await page.click('#leaveBtn'); await sleep(1500);
  step('Partie verlassen', { start: await page.evaluate(() => !document.getElementById('start').classList.contains('hidden')) });

  // Endlos auf Ödland im Hochformat
  try { adb('emu rotate'); adb('emu rotate'); adb('emu rotate'); } catch (e) { R.errors.push('Drehen: ' + e.message); } await sleep(5000);
  await page.click('[data-mode=endless]'); await page.click('[data-map=oedland]'); await page.click('#startBtn'); await sleep(2000);
  await page.evaluate(async () => { const Game = await import(new URL('js/game.js', location.href).href); const G = window.__stackSiege.G;
    for (const c of [...G.players.p.hand]) { const sl = Game.validSlots(G, 'p', c.id); Game.playCard(G, 'p', c.uid, sl[0]); } Game.endTurn(G, 'p'); });
  await sleep(6000); shot('9-endlos-welle');
  await page.evaluate(() => window.__stackSiegeBack()); await page.click('#leaveBtn'); await sleep(1000);

  // Neustart der App: Spielstand bleibt erhalten?
  adb(`shell am force-stop ${PKG}`); await sleep(1000);
  adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(3000);
  try { await b.close(); } catch { /* egal */ }
  ({ b, page } = await connect()); watch(page); await loaded(page);
  step('nach Neustart', { gold: await page.evaluate(() => JSON.parse(localStorage.getItem('stacksiege-meta') || '{}').gold), progress: await page.evaluate(() => localStorage.getItem('truegames.progress')?.length || 0) });

  // Zurück auf dem Startbildschirm beendet die App
  adb('shell input keyevent 4'); await sleep(2500);
  const top = adb('shell dumpsys activity activities').split('\n').find(l => /topResumedActivity|mResumedActivity/.test(l)) || '';
  step('Zurück auf Start', { appImVordergrund: top.includes(PKG), top: top.trim() });
} catch (e) {
  R.errors.push('TEST: ' + (e.stack || e));
  try { shot('fehler'); } catch { /* egal */ }
}
writeFileSync(`${OUT}/results.json`, JSON.stringify(R, null, 2));
console.log(JSON.stringify(R, null, 2));
process.exit(0);
