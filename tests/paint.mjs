// Browser-Test: Leuchten und Lernhinweise zeichnen die Oberfläche nicht in jedem Bild neu. Braucht Playwright.
// SIZE=390x844 wählt den Bildschirm, SHOTS=<Ordner> (mit DPR=2 schärfer) legt Bilder ab. ROOT=<Ordner> prüft einen anderen Stand.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = process.env.ROOT ? pathToFileURL(process.env.ROOT + '/') : new URL('../', import.meta.url);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => {
  const path = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  try { const body = readFileSync(new URL('.' + path, root)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const [width, height] = (process.env.SIZE || '390x844').split('x').map(Number);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1), locale: 'de-DE', serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [], cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `http://localhost:${server.address().port}/`;
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${name}.png` }); };
  const load = async () => {
    await page.goto(url); await page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 60000 });
    // Das 3D-Feld bleibt stehen: Hier zählt nur, wie oft der Browser die Oberfläche neu zeichnet
    await page.evaluate(() => { const c = window.__stackSiege.scene.composer; window.__draw = c.render; c.render = () => {}; });
  };
  const paints = async (name, max = 0.2) => {
    await page.waitForTimeout(1200);   // Einblendungen abwarten
    const events = [], add = (e) => events.push(...e.value);
    cdp.on('Tracing.dataCollected', add);
    await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline', transferMode: 'ReportEvents' });
    const frames = await page.evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 3000 ? done(n) : requestAnimationFrame(f); }; f(); }));
    const end = new Promise((r) => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await end; cdp.off('Tracing.dataCollected', add);
    const raster = events.filter((e) => e.ph === 'X' && e.name === 'RasterTask'), ms = raster.reduce((a, e) => a + e.dur / 1000, 0);
    console.log(`${name}: ${frames} Bilder, ${(raster.length / frames).toFixed(2)} Zeichenaufträge und ${(ms / frames).toFixed(2)} ms je Bild`);
    assert.ok(frames > 60, 'genug Bilder gemessen');
    assert.ok(raster.length / frames < max, `${name}: Oberfläche wird ständig neu gezeichnet`);
    console.log('ok', name);
  };
  await page.goto(url + 'manifest.webmanifest'); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('stacksiege-quality', 'low'); });
  await load(); await paints('Startbildschirm');
  await page.locator('#startBtn').tap();
  await page.waitForSelector('.coach-target'); await paints('Lernhinweis an der Hand');
  await page.evaluate(() => window.__stackSiege.scene.composer.render = window.__draw); await page.waitForTimeout(900); await shot('hinweis');
  assert.equal(await page.evaluate(() => { const r = document.querySelector('#hand .card').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.card'); }), true, 'Karten bleiben antippbar');
  // Voller Stack und Schmiede-Knopf: dieselben Klassen, die das Spiel setzt
  await page.goto(url + 'manifest.webmanifest');
  await page.evaluate(async () => {
    const Game = await import('/js/game.js'), { fresh } = await import('/js/meta.js');
    localStorage.clear(); localStorage.setItem('stacksiege-quality', 'low'); localStorage.setItem('stacksiege-meta', JSON.stringify({ ...fresh(), story: 8, storyDone: true }));
    const G = Game.newGame('kristall', 'aldric', { eKing: 'mira' });
    G.stackMax = 8; G.players.p.charged = true; G.players.p.stack = Array.from({ length: 8 }, (_, i) => ({ uid: 900 + i, id: 'goblin', hp: 6 }));
    localStorage.setItem('stacksiege-battle', JSON.stringify({ v: 1, coach: -1, G }));
  });
  await load(); await page.locator('#resumeBtn').tap(); await page.waitForSelector('.stack.charged'); await paints('Voller Stack');
  await page.evaluate(() => window.__stackSiege.scene.composer.render = window.__draw); await page.waitForTimeout(900); await shot('voller-stack');
  await page.evaluate(() => { window.__stackSiege.scene.composer.render = () => {}; const b = document.createElement('button'); b.className = 'forge ready'; b.textContent = 'Schmieden'; b.style.cssText = 'position:fixed;left:40%;top:40%;z-index:99'; document.querySelector('.stack.charged').classList.remove('charged'); document.body.append(b); });
  await paints('Schmiede-Knopf');
  // Diagnose nennt Rechenzeit und Bereich
  const line = await page.evaluate(async () => {
    const { diag, startDiag } = await import('/js/diag.js'); window.__stackSiege.scene.composer.render = window.__draw; startDiag();
    const lines = []; const log = diag.log; diag.log = (...a) => { lines.push(a); return log.apply(diag, a); };
    const t = performance.now(); while (!lines.some((a) => a[1] === 'perf.detail') && performance.now() - t < 15000) await new Promise((r) => setTimeout(r, 200));
    diag.log = log; return lines.find((a) => a[1] === 'perf.detail')?.[2] || '';
  });
  console.log(line); assert.match(line, /^Rechenzeit [\d.]+ ms, Grafikzeit ([\d.]+|\?) ms, Zug, Leinwand \d+×\d+, Grafik low \(selbst gewählt\), laufende Effekte \d+$/); console.log('ok Diagnose');
  // Grafikzeit mit nachgebildetem Zugang: Die Testumgebung selbst kann sie nicht messen. Ein Modul mit eigenem Zustand, darum ?gpu
  const gpu = await page.evaluate(async () => {
    const { measureGpu, startDiag } = await import('/js/diag.js?gpu'); startDiag();
    let open = 0, made = 0, gone = 0, draws = 0, wrong = 0;
    const gl = { QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2, getExtension: () => ({ TIME_ELAPSED_EXT: 3, GPU_DISJOINT_EXT: 4 }), getParameter: () => false, getQueryParameter: (q, what) => (what === 1 ? draws > q.at + 2 : 12.5e6),
      createQuery: () => (made++, { at: draws }), deleteQuery: () => gone++, beginQuery: () => { if (open++) wrong++; }, endQuery: () => { if (--open) wrong++; } };
    for (let i = 0; i < 80; i++) measureGpu(gl, () => draws++);
    let thrown = false; for (let i = 0; i < 20 && !thrown; i++) try { measureGpu(gl, () => { throw new Error('x'); }); } catch { thrown = true; }
    return { draws, made, gone, open, wrong, thrown };
  });
  console.log(JSON.stringify(gpu)); assert.equal(gpu.draws, 80, 'jedes Bild wird gezeichnet'); assert.ok(gpu.made >= 8 && gpu.made - gpu.gone <= 1, 'Messungen werden freigegeben'); assert.deepEqual([gpu.open, gpu.wrong, gpu.thrown], [0, 0, true]); console.log('ok Grafikzeit');
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
