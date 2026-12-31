// Browser-Test: zwei Fenster mit demselben Spielstand. Keines überschreibt, was das andere gespeichert hat. Braucht Playwright.
// ROOT=<Ordner> prüft einen anderen Stand.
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
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE', serviceWorkers: 'block' });
  const errors = [];
  const open = async () => {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => document.getElementById('loading').style.display === 'none', null, { timeout: 60000 });
    return page;
  };
  const a = await open();
  await a.evaluate(async () => { const { Meta } = await import('/js/meta.js'); Meta.s.story = 8; Meta.s.storyDone = true; Meta.s.gold = 5000; Meta.save(); });
  const b = await open();
  const shown = (page) => page.evaluate(() => +document.getElementById('goldStart').textContent.replace(/\D/g, ''));
  const stored = () => a.evaluate(() => JSON.parse(localStorage.getItem('stacksiege-meta')));
  assert.equal(await shown(b), 5000);

  // Fenster B kauft einen Booster mit echtem Touch
  await b.locator('#collBtn').tap(); await b.locator('#coll [data-tab=packs]').tap(); await b.locator('#openPack').tap();
  const after = await stored(); assert.equal(after.packs, 1);
  await a.bringToFront();
  await a.waitForFunction((g) => +document.getElementById('goldStart').textContent.replace(/\D/g, '') === g, after.gold, { timeout: 5000 });
  console.log('ok Fenster A zeigt den Kauf aus Fenster B');

  // Fenster A gewinnt danach eine Schlacht: Belohnung und Kauf bleiben beide
  await a.locator('[data-mode=duel]').tap(); await a.locator('#startBtn').tap();
  await a.waitForFunction(() => window.__stackSiege.G);
  await b.evaluate(async () => { const { Meta } = await import('/js/meta.js'); Meta.earn(7); });
  await a.evaluate(() => { const G = window.__stackSiege.G; G.winner = 'p'; G.phase = 'over'; });
  await a.locator('#over').waitFor({ state: 'visible', timeout: 15000 });
  const end = await stored();
  assert.equal(end.packs, 1, 'Booster aus Fenster B'); assert.ok(end.gold > after.gold + 7, `Belohnung und Gold beider Fenster: ${end.gold}`); assert.deepEqual(end.cleared, ['knappe']);
  console.log('ok Belohnung aus A und Gold aus B zählen beide');
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
