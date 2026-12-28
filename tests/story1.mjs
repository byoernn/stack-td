// Browser-Test: Ein Neuling spielt Kapitel 1 mit echtem Touch bis zum Sieg, holt die Belohnung und startet Kapitel 2.
// Prüft dabei Vibration mit Schalter und die Version in den Regeln. SIZE und SHOTS wie in tests/start.mjs. Braucht Playwright.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => {
  const path = q.url.split('?')[0].slice(1) || 'index.html';
  try { const body = readFileSync(new URL(path, root)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const [width, height] = (process.env.SIZE || '390x844').split('x').map(Number);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false, page;
const shot = name => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${width}-${name}.png` }) : null);
try {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1), locale: 'de-DE', serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    localStorage.getItem('stacksiege-quality') ?? localStorage.setItem('stacksiege-quality', 'low');
    window.__vib = []; Object.defineProperty(navigator, 'vibrate', { value: p => { window.__vib.push(p); return true; } });
  });
  page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const url = `http://localhost:${server.address().port}/`;
  const ready = () => page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 60000 });
  const vib = () => page.evaluate(() => window.__vib.splice(0));
  await page.goto(url); await ready();
  await shot('start');
  await page.locator('#rulesBtn').tap();
  assert.equal(await page.locator('#version').textContent(), 'Version ' + readFileSync(new URL('version.txt', root), 'utf8').trim());
  await page.locator('#version').scrollIntoViewIfNeeded(); await shot('version');
  assert.ok(!await page.locator('#vibBtn').isVisible(), 'Knopfspalte verdeckt die Regeln nicht');
  await page.locator('#rulesClose').tap();
  console.log('ok Version steht in den Regeln');

  await page.locator('#startBtn').tap();
  await page.waitForFunction(() => window.__stackSiege.G?.story === 0); await page.waitForTimeout(1500);
  const state = () => page.evaluate(() => { const { G } = window.__stackSiege; return { phase: G.phase, wave: G.waveNo, towers: G.slots.filter(s => s.tower).length, energy: G.players.p.energy, winner: G.winner, hp: G.players.p.hp }; });
  // Nächster spielbarer Turm auf der Hand und ein freier, wirklich antippbarer Sockel
  const move = () => page.evaluate(() => {
    const S = window.__stackSiege, G = S.G;
    const s = G.slots.filter(s => !s.tower).map(s => ({ id: s.id, ...S.scene.slotScreen(s.id) })).find(q => S.scene.pick(q.x, q.y) === q.id && document.elementFromPoint(q.x, q.y)?.id === 'c');
    const cards = [...document.querySelectorAll('#hand .card')].map(el => ({ el, c: G.players.p.hand.find(c => c.uid === +el.dataset.uid) }));
    const hit = cards.find(({ el, c }) => c && !el.classList.contains('off') && ['archer', 'cannon', 'frosttower'].includes(c.id) && { archer: 2, cannon: 3, frosttower: 2 }[c.id] <= G.players.p.energy);
    if (!s || !hit) return null;
    hit.el.scrollIntoView({ inline: 'nearest' }); const r = hit.el.getBoundingClientRect();
    return { card: { x: r.left + 24, y: r.top + r.height * 0.6 }, slot: { x: s.x, y: s.y } };
  });
  await shot('hinweis');
  const seen = await page.evaluate(() => {
    const S = window.__stackSiege, c = document.getElementById('coach').getBoundingClientRect(), g = document.querySelector('#pKing .embers').getBoundingClientRect();
    const over = g.top < c.bottom && g.bottom > c.top && g.left < c.right && g.right > c.left;
    return { glut: !over, sockel: S.G.slots.filter(s => { const q = S.scene.slotScreen(s.id); return S.scene.pick(q.x, q.y) === s.id && document.elementFromPoint(q.x, q.y)?.id === 'c'; }).length };
  });
  assert.ok(seen.glut && seen.sockel >= 3, 'Der erste Hinweis verdeckt Glut oder Sockel: ' + JSON.stringify(seen)); console.log('ok Hinweis lässt Glut und Sockel frei', seen.sockel);
  await vib();
  for (let round = 1; round <= 3; round++) {
    for (let i = 0; i < 4; i++) {
      const m = await move(); if (!m) break;
      const before = (await state()).towers;
      await page.touchscreen.tap(m.card.x, m.card.y); await page.waitForTimeout(400);
      // Nach dem Antippen kann die Kartenansicht den Sockel verschieben: Ziel neu bestimmen
      const t = await move(); await page.touchscreen.tap((t || m).slot.x, (t || m).slot.y); await page.waitForTimeout(600);
      assert.equal((await state()).towers, before + 1, `Runde ${round}: Turm gebaut`);
    }
    const s = await state(); assert.ok(s.towers > 0);
    if (round === 1) {
      assert.ok((await vib()).length > 0, 'Bauen vibriert'); console.log('ok Türme gebaut, Handy vibriert');
      if (await page.locator('#moreBtn').isVisible()) await page.locator('#moreBtn').tap();
      await page.waitForTimeout(300); await shot('menue');
      const b = await page.locator('#vibBtn').boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= width && b.width >= 44 && b.height >= 44, 'Schalter sichtbar');
      await page.locator('#vibBtn').tap(); assert.equal(await page.locator('#vibBtn').getAttribute('aria-pressed'), 'false');
      await page.waitForTimeout(300); await shot('vibration-aus'); await vib();
      if (await page.locator('#more.on').count()) await page.locator('#moreBtn').tap();
    }
    await page.locator('#end').tap();
    await page.waitForFunction(n => window.__stackSiege.G.waveNo === n, round);
    if (round === 1) { await page.waitForTimeout(1500); await shot('welle'); }
    // Die Welle rechnet die Spiellogik selbst zu Ende, die Software-Grafik wäre zu langsam
    await page.evaluate(async () => { const { step } = await import('/js/game.js'), { G } = window.__stackSiege; for (let i = 0; i < 20000 && G.phase === 'wave'; i++) step(G, 0.02); });
    await page.waitForTimeout(700);
    console.log('ok Welle', round, JSON.stringify(await state()));
  }
  assert.equal((await state()).winner, 'p');
  assert.deepEqual(await vib(), [], 'Schalter aus: keine Vibration'); console.log('ok Vibration bleibt aus');
  await page.locator('#over').waitFor({ state: 'visible', timeout: 30000 }); await page.waitForTimeout(2500); await shot('sieg');
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('stacksiege-meta')));
  assert.equal(meta.story, 1); assert.ok(meta.gold > 200);
  console.log('ok Kapitel 1 geschafft, Gold', meta.gold);

  await page.locator('#nextBtn').tap();
  await page.waitForFunction(() => window.__stackSiege.G?.story === 1, null, { timeout: 20000 });
  console.log('ok Kapitel 2 beginnt');
  await page.reload(); await ready();
  assert.equal(await page.locator('#vibBtn').getAttribute('aria-pressed'), 'false');
  assert.ok(await page.locator('#resumeBtn').isVisible());
  console.log('ok nach dem Neuladen: Schalter und Schlacht erhalten');
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); await shot('fehler'); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
