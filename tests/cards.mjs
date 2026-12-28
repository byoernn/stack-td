// Browser-Test: Karten lesen, ausspielen, ziehen, zurücknehmen und Pause, alles mit echtem Touch. Braucht Playwright.
// SHOTS=<Ordner> (mit DPR=2 schärfer) legt zusätzlich Bilder ab. SIZE=390x844 wählt den Bildschirm.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const csp = /Content-Security-Policy: (.+)/.exec(readFileSync(new URL('_headers', root), 'utf8'))[1];
const server = createServer((q, r) => {
  const path = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  try { const body = readFileSync(new URL('.' + path, root)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'content-security-policy': csp }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const [width, height] = (process.env.SIZE || '390x844').split('x').map(Number);
const HAND = ['curse', 'goblin', 'archer', 'fog', 'skeleton', 'ballista', 'troll', 'healer'];
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1), locale: 'de-DE', serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `http://localhost:${server.address().port}/`;
  // Partie mit fester Hand vorbereiten und fortsetzen
  await page.goto(url + 'manifest.webmanifest');
  await page.evaluate(async (hand) => {
    const Game = await import('/js/game.js'), G = Game.newGame('kristall', 'aldric', {});
    G.players.p.hand = hand.map((id, i) => ({ uid: 900 + i, id })); G.players.p.energy = 7;
    localStorage.setItem('stacksiege-battle', JSON.stringify({ v: 1, coach: -1, G }));
    localStorage.setItem('stacksiege-meta', JSON.stringify({ gold: 500, coll: { goblin: 6, archer: 3, fog: 2, orc: 3 }, deck: ['goblin', 'archer'], story: 8, storyDone: true }));
  }, HAND);
  await page.goto(url);
  await page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 60000 });
  await page.locator('#resumeBtn').tap();
  await page.waitForTimeout(1200);
  const shot = (name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${width}-${name}.png` }) : null);
  const state = () => page.evaluate(() => { const { G } = window.__stackSiege, p = G.players.p; return { energy: p.energy, hand: p.hand.length, stack: p.stack.map((c) => c.id), towers: G.slots.filter((s) => s.tower && s.side === 'p').length, view: !document.getElementById('cardView').hidden }; });
  const expect = async (name, want) => { await page.waitForTimeout(350); const got = await state(); for (const k of Object.keys(want)) assert.deepEqual(got[k], want[k], `${name}: ${k}`); console.log('ok', name); };
  // Punkt der Karte, der nicht von der nächsten verdeckt ist
  const at = (id) => page.evaluate((n) => { const el = document.querySelector(`#hand .card[data-uid="${900 + n}"]`); el.scrollIntoView({ inline: 'nearest' }); const r = el.getBoundingClientRect(); return { x: r.left + 24, y: r.top + r.height * 0.6 }; }, HAND.indexOf(id));
  const tapCard = async (id) => { const p = await at(id); await page.touchscreen.tap(p.x, p.y); };
  const slot = () => page.evaluate(() => { const S = window.__stackSiege; for (const s of S.G.slots) { if (s.side !== 'p' || s.tower) continue; const q = S.scene.slotScreen(s.id); if (S.scene.pick(q.x, q.y) === s.id && document.elementFromPoint(q.x, q.y)?.id === 'c') return q; } return null; });
  const cdp = await ctx.newCDPSession(page);
  const drag = async (from, to, hold) => {
    const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    await send('touchStart', from);
    for (let i = 1; i <= 8; i++) { await send('touchMove', { x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }); await page.waitForTimeout(30); }
    if (hold) await hold();
    await send('touchEnd');
  };

  await shot('hand');
  await tapCard('fog');
  await expect('Erster Tipp liest nur', { view: true, stack: [], energy: 7 });
  assert.match(await page.locator('#cardView').innerText(), /Nebelschleier[\s\S]*Gegnertürme: −50 % Reichweite/);
  const box = await page.locator('#cardView').boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'Kartenansicht im Bild');
  await shot('zauber');
  await tapCard('fog');
  await expect('Zweiter Tipp spielt aus', { view: false, stack: ['fog'], energy: 6, hand: 7 });
  await page.locator('#pStack [data-id=fog]').tap();
  await expect('Karte im Stack lesen', { view: true, stack: ['fog'] });
  await page.locator('#undoBtn').tap();
  await expect('Zurücknehmen', { view: false, stack: [], energy: 7, hand: 8 });

  // Volle Hand: Karten verdecken sich nicht, Namen und Werte passen in die Karte
  await page.waitForFunction(() => !document.getElementById('hand').getAnimations({ subtree: true }).length);
  const bad = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#hand .card')].map((c) => ({ c, r: c.getBoundingClientRect() })), out = [];
    cards.forEach(({ c, r }, i) => {
      if (i && cards[i - 1].r.right > r.left + 1) out.push('überdeckt ' + i);
      for (const q of c.querySelectorAll('.nm,.badge')) {
        const range = document.createRange(); range.selectNodeContents(q); const b = range.getBoundingClientRect();
        if (b.left < r.left - 3 || b.right > r.right + 3 || b.bottom > r.bottom + 1) out.push(q.textContent + ' ragt heraus');
      }
    });
    return out;
  });
  assert.deepEqual(bad, [], 'Karten der Hand sind ganz lesbar'); console.log('ok Hand ganz lesbar');
  await tapCard('archer');
  await expect('Turm gewählt', { view: true, towers: 0 });
  await shot('turm');
  const hidden = await page.evaluate(() => { const S = window.__stackSiege, v = document.getElementById('cardView').getBoundingClientRect(); return S.G.slots.filter((s) => { const q = S.scene.slotScreen(s.id); return s.side === 'p' && q.x > v.left && q.x < v.right && q.y > v.top && q.y < v.bottom; }).map((s) => s.id); });
  assert.deepEqual(hidden, [], 'Kartenansicht verdeckt eigene Sockel');
  let s = await slot(); assert.ok(s, 'Sockel frei sichtbar');
  await page.touchscreen.tap(s.x, s.y);
  await expect('Turm gebaut', { view: false, towers: 1, energy: 5 });
  await page.locator('#undoBtn').tap();
  await expect('Turm zurückgenommen', { towers: 0, energy: 7 });

  s = await slot();
  await drag(await at('archer'), s, () => shot('ziehen'));
  await expect('Turm auf den Sockel gezogen', { towers: 1, energy: 5, view: false });
  // Eigenen Turm antippen, abreißen und den Abriss zurücknehmen
  await page.waitForTimeout(600); await page.touchscreen.tap(s.x, s.y);
  await expect('Turm groß zu sehen', { view: true, towers: 1 }); await shot('abriss');
  const sell = page.locator('[data-view=sell]'), sb = await sell.boundingBox();
  assert.ok(sb.height >= 44 && sb.x >= 0 && sb.y + sb.height <= height, 'Knopf zum Abreißen ist erreichbar');
  assert.match(await sell.textContent(), /1 Glut/);
  await sell.tap(); await expect('Turm abgerissen', { view: false, towers: 0, energy: 6 });
  await page.locator('#undoBtn').tap(); await expect('Abriss zurückgenommen', { towers: 1, energy: 5 });
  await page.touchscreen.tap(s.x, s.y); await page.waitForTimeout(400);
  await page.locator('[data-view=close]').tap(); await expect('Turmansicht geschlossen', { view: false, towers: 1 });
  const from = await at('goblin');
  await drag(from, { x: from.x, y: from.y - 20 });
  await expect('Kurz gezogen spielt nichts aus', { stack: [], energy: 5 });
  await drag(await at('goblin'), { x: width / 2, y: height * 0.45 });
  await expect('Monster aufs Feld gezogen', { stack: ['goblin'], energy: 4 });
  await page.evaluate(() => { window.__stackSiege.G.players.p.energy = 1; });
  await tapCard('troll');
  await expect('Zu teure Karte ist lesbar', { view: true });
  await tapCard('troll');
  await expect('Zu teure Karte bleibt auf der Hand', { stack: ['goblin'], hand: 6 });
  if (await page.locator('.bcwhy').count()) await shot('zu-teuer');
  await page.locator('[data-view=close]').tap();
  await expect('Schließen', { view: false });

  await page.locator('#release').tap();
  await page.waitForTimeout(900);
  assert.equal(await page.locator('#undoBtn').isVisible(), false, 'Nach dem Auslösen gibt es kein Zurück');
  await page.locator('#pauseBtn').tap();
  await page.waitForTimeout(300);
  const wave = () => page.evaluate(() => { const { G } = window.__stackSiege; return JSON.stringify([G.phase, G.turn, G.wave]); });
  const before = await wave(); await page.waitForTimeout(1200);
  assert.equal(await wave(), before); console.log('ok Pause hält an');
  await shot('pause');
  await page.locator('#pauseBtn').tap(); await page.waitForTimeout(1000);
  assert.notEqual(await wave(), before); console.log('ok Weiter');

  // Sammlung
  await page.evaluate(() => { document.getElementById('helpBtn').click(); document.getElementById('leaveBtn').click(); });
  await page.locator('#collBtn').tap();
  await page.locator('.cell[data-id=fog] .card').tap();
  await page.waitForTimeout(400);
  assert.match(await page.locator('#cardInfo').innerText(), /Reichweite[\s\S]*Endlose Belagerung/); console.log('ok Karte in der Sammlung lesen');
  await shot('sammlung');
  await page.locator('#cardInfo [data-act=add]').tap();
  assert.equal(await page.locator('#cardInfo .bcctl b').innerText(), '1'); console.log('ok Ins Deck aus der großen Ansicht');
  const size = await page.locator('#cardInfo [data-act=add]').boundingBox(); assert.ok(size.width >= 44 && size.height >= 44);
  await page.goBack(); await page.waitForTimeout(400);
  assert.deepEqual(await page.evaluate(() => ['cardInfo', 'coll'].map((i) => document.getElementById(i).classList.contains('hidden'))), [true, false]); console.log('ok Zurück-Taste schließt nur die Karte');
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); if (process.env.SHOTS) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: `${process.env.SHOTS}/fehler.png` }); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
