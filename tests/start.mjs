// Browser-Test: Startbildschirm. Der Startknopf ist immer sichtbar und antippbar, Neulinge sehen nur Kapitel 1. Braucht Playwright.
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
const STATES = {
  neuling: null,
  kapitel5: { story: 4 },
  fertig: { story: 8, storyDone: true },
};
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1), locale: 'de-DE', serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `http://localhost:${server.address().port}/`;
  const load = async () => { await page.goto(url); await page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 60000 }); };
  const look = () => page.evaluate(() => {
    const b = document.getElementById('startBtn').getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    const panel = document.querySelector('#start .panel');
    return { x, y, bottom: Math.round(b.bottom), h: Math.round(b.height), hit: document.elementFromPoint(x, y)?.id === 'startBtn', words: document.getElementById('start').innerText.trim().split(/\s+/).length, locks: (document.getElementById('start').innerText.match(/🔒/g) || []).length, side: panel.scrollWidth - panel.clientWidth, cut: [...document.querySelectorAll('#start button, #start button b')].filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()) };
  });
  for (const [name, meta] of Object.entries(STATES)) {
    await page.goto(url + 'manifest.webmanifest');
    await page.evaluate(async (m) => {
      localStorage.clear(); localStorage.setItem('stacksiege-quality', '"low"');
      const { fresh } = await import('/js/meta.js');
      if (m) localStorage.setItem('stacksiege-meta', JSON.stringify({ ...fresh(), ...m }));
    }, meta);
    await load();
    const s = await look();
    console.log(name, JSON.stringify(s));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${name}.png` });
    if (process.env.ROOT) continue;
    assert.ok(s.hit && s.bottom <= height && s.h >= 44, `${name}: Startknopf sichtbar und groß genug`);
    assert.equal(s.locks, 0, `${name}: keine Schlösser`);
    assert.equal(s.side, 0, `${name}: nichts ragt seitlich heraus`);
    assert.deepEqual(s.cut, [], `${name}: Beschriftungen passen in ihre Knöpfe`);
    // Auch am Ende des Inhalts bleibt der Knopf stehen, und der letzte Text ist erreichbar
    await page.evaluate(() => { document.querySelector('#start .panel').scrollTop = 1e6; });
    assert.ok((await look()).hit, `${name}: Startknopf nach dem Scrollen`);
    assert.ok(await page.evaluate(() => document.querySelector('#start .age').getBoundingClientRect().bottom <= document.querySelector('.startbar').getBoundingClientRect().top), `${name}: Inhalt endet über der Leiste`);
    console.log('ok', name);
  }
  if (!process.env.ROOT) {
    // Auswahl mit echtem Touch: Die Beschreibung folgt der Wahl
    await page.evaluate(() => { document.querySelector('#start .panel').scrollTop = 0; });
    await page.locator('[data-mode=endless]').tap();
    assert.match(await page.locator('#modeDesc').innerText(), /Welle für Welle/);
    await page.locator('[data-map=oedland]').tap();
    assert.match(await page.locator('#mapDesc').innerText(), /kreuzen.*Rekord/);
    console.log('ok Auswahl zeigt eine Beschreibung');
    await page.locator('[data-mode=story]').tap();
    await page.locator('[data-chap="1"]').tap();
    await page.touchscreen.tap(...Object.values(await look()).slice(0, 2));
    await page.waitForFunction(() => window.__stackSiege.G?.story === 1);
    console.log('ok Kapitel 2 mit einem Tipp gestartet');
    // Unterbrochene Schlacht: beide Knöpfe in der Leiste
    await page.goto(url + 'manifest.webmanifest');
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('stacksiege-battle')); d.G.round = 6; d.coach = -1; localStorage.setItem('stacksiege-battle', JSON.stringify(d)); });
    await load();
    const r = await page.evaluate(() => [...document.querySelectorAll('.startbtns button')].map((b) => { const q = b.getBoundingClientRect(); return !b.hidden && q.width > 100 && q.bottom <= innerHeight && b.scrollWidth <= b.clientWidth; }));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-fortsetzen.png` });
    assert.deepEqual(r, [true, true], 'Fortsetzen und Starten sichtbar');
    console.log('ok Schlacht fortsetzen in der Leiste');
    await page.locator('#resumeBtn').tap();
    await page.waitForFunction(() => /Runde 6 · .*Ansturm \+75 %/.test(document.getElementById('banner').textContent), null, { timeout: 15000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-ansturm.png` });
    console.log('ok Ansturm im Banner');
  }
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
