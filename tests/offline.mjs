// Browser-Test: Service Worker. Start ohne Netz und bei hängendem Netz, Update ohne Handgriff,
// kein Neuladen in der Schlacht, gemischter Stand auf dem Server. Braucht Playwright.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import assert from 'node:assert/strict';
import { stamp } from '../tools/sw-hashes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const file = f => readFileSync(new URL(f, root));
let hang = false, changed = {}; // changed: Pfad → neuer Inhalt
const waiting = [];
const server = createServer((q, r) => {
  if (hang) { waiting.push(r); return; } // Verbindung steht, es kommt nie eine Antwort
  let path = q.url.split('?')[0].slice(1) || 'index.html';
  try { const body = changed[path] ?? file(path); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const url = `http://localhost:${server.address().port}/`;

// Neue Fassung: Version in diag.js und Cache-Name geändert, Fingerabdrücke neu
const diag = v => file('js/diag.js').toString().replace(/VERSION = '[^']+'/, `VERSION = '${v}'`);
const sw = v => stamp(file('sw.js').toString().replace(/v\d+\.\d+\.\d+'/, `v${v}'`), f => (f === 'js/diag.js' ? diag(v) : file(f)));

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE' });
  await ctx.addInitScript(() => { localStorage.setItem('stacksiege-quality', 'low'); });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const ready = () => page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 30000 });
  const version = () => page.evaluate(() => window.STACKSIEGE_VERSION);
  const update = () => page.evaluate(async () => { try { await (await navigator.serviceWorker.getRegistration()).update(); } catch { /* erwartet */ } });
  const cached = v => page.waitForFunction(async v => (await caches.keys()).some(k => k.endsWith('v' + v)) && !(await navigator.serviceWorker.getRegistration()).installing, v, { timeout: 30000 });
  const first = file('version.txt').toString().trim();

  await page.goto(url + '?sw=1'); await ready();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r)); });
  assert.equal(await version(), first);

  await ctx.setOffline(true); await page.reload(); await ready(); await ctx.setOffline(false);
  console.log('ok ohne Netz startet das Spiel');

  hang = true; const t0 = Date.now(); await page.reload(); await ready();
  console.log('ok hängendes Netz: Start nach', Date.now() - t0, 'ms');
  hang = false; for (const r of waiting.splice(0)) r.destroy();

  // Update während einer Schlacht: erst nach der Schlacht neu laden
  await page.evaluate(() => { document.getElementById('startBtn').click(); window.__mark = 1; });
  await page.waitForFunction(() => window.__stackSiege.G);
  changed = { 'js/diag.js': diag('99.0.0'), 'sw.js': sw('99.0.0') };
  await update(); await cached('99.0.0'); await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.__mark), 1, 'in der Schlacht neu geladen');
  console.log('ok Update in der Schlacht lädt nicht neu');
  await page.evaluate(() => { document.getElementById('helpBtn').click(); document.getElementById('leaveBtn').click(); });
  await page.waitForFunction(() => window.STACKSIEGE_VERSION === '99.0.0', null, { timeout: 30000 }); await ready();
  console.log('ok nach der Schlacht läuft die neue Version');

  // Update im Menü
  changed = { 'js/diag.js': diag('99.0.1'), 'sw.js': sw('99.0.1') };
  await update().catch(() => {}); // das Neuladen bricht den Aufruf ab
  await page.waitForFunction(() => window.STACKSIEGE_VERSION === '99.0.1', null, { timeout: 30000 }); await ready();
  console.log('ok Update im Menü kommt ohne Handgriff an');

  // Neue sw.js, aber noch die alte Skriptdatei: bisherige Version bleibt
  changed = { 'js/diag.js': diag('99.0.1'), 'sw.js': sw('99.0.2') };
  await update(); await page.waitForTimeout(6000);
  await page.reload(); await ready();
  assert.equal(await version(), '99.0.1');
  assert.deepEqual(await page.evaluate(() => caches.keys()), ['stacksiege-v99.0.1']);
  console.log('ok gemischter Stand: bisherige Version bleibt');

  // Update nur durch Öffnen, mit frischem Profil: Hier stößt der Test die Prüfung nicht an
  assert.deepEqual(errors, []);
  changed = {}; await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE' });
  await ctx2.addInitScript(() => { localStorage.setItem('stacksiege-quality', 'low'); });
  const before = await ctx2.newPage(); await before.goto(url + '?sw=1');
  await before.waitForFunction(async () => { const reg = await navigator.serviceWorker.getRegistration(); return reg?.active?.state === 'activated' && !!navigator.serviceWorker.controller; }, null, { timeout: 30000 });
  await before.close();
  changed = { 'js/diag.js': diag('99.0.3'), 'sw.js': sw('99.0.3') };
  const after = await ctx2.newPage(); await after.goto(url + '?sw=1');
  after.on('pageerror', e => errors.push(e.message));
  await after.waitForFunction(() => window.STACKSIEGE_VERSION === '99.0.3', null, { timeout: 15000 });
  console.log('ok Update kommt gleich beim Öffnen an');
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.stack); } finally { await browser.close(); server.closeAllConnections(); server.close(); }
process.exit(failed ? 1 : 0);
