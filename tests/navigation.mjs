// Browser-Test: Zurück-Taste, laufende Schlacht nach dem Neuladen, Sicherung als Datei. Braucht Playwright.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  try { const body = readFileSync(new URL('.' + (path === '/' ? '/index.html' : path), root)); r.writeHead(200, { 'content-type': TYPES[extname(path === '/' ? '.html' : path)] || (path === '/' ? 'text/html' : 'application/octet-stream') }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true, locale: 'de-DE', serviceWorkers: 'block', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 60000 });
  const cdp = await ctx.newCDPSession(page);
  const depth = async () => (await cdp.send('Page.getNavigationHistory')).currentIndex - base;
  let base = 0; base = await depth();
  const click = (id) => page.evaluate((i) => document.getElementById(i).click(), id);
  const open = (id) => page.evaluate((i) => !document.getElementById(i).classList.contains('hidden'), id);
  const step = async (name, act, checks) => {
    await act(); await page.waitForTimeout(500);
    const got = {};
    for (const k of Object.keys(checks)) got[k] = k === 'depth' ? await depth() : k === 'battle' ? await page.evaluate(() => !!window.__stackSiege.G) : k === 'resume' ? await page.evaluate(() => !document.getElementById('resumeBtn').hidden) : await open(k);
    assert.deepEqual(got, checks, name);
    console.log('ok', name);
  };
  const back = () => page.goBack();
  await step('Regeln offen', () => click('rulesBtn'), { rules: true, depth: 1 });
  await step('Diagnose ersetzt Regeln', () => click('diagBtn'), { rules: false, diag: true, depth: 1 });
  await step('Zurück schließt Diagnose', back, { diag: false, start: true, depth: 0 });
  await step('Schlacht', () => click('startBtn'), { start: false, battle: true, depth: 1 });
  await step('Zurück in der Schlacht fragt nach', back, { rules: true, battle: true, depth: 0 });
  await step('Regeln zu: Schlacht geht weiter', () => click('rulesClose'), { rules: false, battle: true, depth: 1 });
  await step('Neu geladen: fortsetzen angeboten', async () => { await page.reload(); await page.waitForTimeout(2500); }, { start: true, battle: false, resume: true, depth: 0 });
  await step('Schlacht fortgesetzt', () => click('resumeBtn'), { start: false, battle: true, depth: 1 });
  await step('Verlassen', async () => { await click('helpBtn'); await click('leaveBtn'); }, { start: true, battle: false, resume: false, depth: 0 });
  await page.evaluate(() => document.querySelector('[data-tab=save]').click());
  const [file] = await Promise.all([page.waitForEvent('download'), click('saveFile')]);
  assert.match(file.suggestedFilename(), /^stack-siege-spielstand-.*\.json$/);
  console.log('ok Sicherung als Datei');
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
