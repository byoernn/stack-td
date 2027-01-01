// Browser-Test: Grafik. Der Speicher wächst nicht mit jedem Feldaufbau, alle Grafikstufen zeichnen ein Bild. Braucht Playwright.
// SIZE=390x844, SHOTS=<Ordner> (mit DPR=2 schärfer), ROOT=<Ordner> prüft einen anderen Stand, SCENES=aufbau,welle,automatik,ende wählt Teile.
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
const want = (process.env.SCENES || 'aufbau,welle,automatik,ende').split(','), old = !!process.env.ROOT;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1), locale: 'de-DE', serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `http://localhost:${server.address().port}/`;
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${name}.png` }); };
  // Partie mit Türmen auf beiden Seiten; die eigene Welle ist schon unterwegs
  // Erst weg vom Spiel: Beim Verlassen speichert es seine Partie und überschriebe sonst die vorbereitete
  const prepare = async (map, quality) => { await page.goto(url + 'manifest.webmanifest'); await page.evaluate(async ([map, quality]) => {
    const Game = await import('/js/game.js'), { fresh } = await import('/js/meta.js');
    localStorage.clear();
    if (quality) localStorage.setItem('stacksiege-quality', quality);
    localStorage.setItem('stacksiege-meta', JSON.stringify({ ...fresh(), story: 8, storyDone: true }));
    const G = Game.newGame(map, 'aldric', { eKing: 'mira' }), kinds = ['archer', 'cannon', 'frosttower', 'mage', 'poison', 'ballista', 'flame'];
    G.slots.forEach((s, i) => { if (i % 2 === 0) s.tower = { kind: kinds[(i / 2) % 7], level: 1 + i % 3, star: 1, cd: 0, ax: 0, az: 0 }; });
    G.players.p.stack = ['knight', 'orc', 'goblin', 'skeleton', 'troll', 'healer', 'drake'].map((id, i) => ({ uid: 900 + i, id, hp: { knight: 14, orc: 13, goblin: 6, skeleton: 9, troll: 28, healer: 8, drake: 24 }[id] }));
    G.stackMax = 8; Game.release(G, 'p'); G.wave.units.forEach(u => { u.hp = u.maxHp = 90; });
    for (let i = 0; i < 260; i++) Game.step(G, 0.02);
    G.speed = 1; G.fx = [];
    localStorage.setItem('stacksiege-battle', JSON.stringify({ v: 1, coach: -1, G }));
  }, [map, quality]); };
  const load = async () => { await page.goto(url); await page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 60000 }); };

  if (want.includes('aufbau')) {
    await prepare('kristall', 'low'); await load();
    const mem = await page.evaluate(async () => {
      const Game = await import('/js/game.js'), s = window.__stackSiege.scene, out = [], maps = ['kristall', 'oedland', 'flanke'];
      for (let i = 0; i < 31; i++) {
        const G = Game.newGame(maps[i % 3], 'aldric', {});
        G.slots.forEach((q, k) => { q.tower = { kind: k % 2 ? 'archer' : 'mage', level: 2, star: 2, cd: 0, ax: 0, az: 0 }; });
        s.build(G); s.sync(G, 0.02);
        if (i % 3 === 0) out.push({ ...s.renderer.info.memory });
      }
      return out;
    });
    console.log('Speicher nach 1, 4, … 31 Aufbauten:', mem.map((m) => `${m.geometries}/${m.textures}`).join(' '));
    if (!old) { assert.ok(mem.at(-1).geometries <= mem[1].geometries + 5 && mem.at(-1).textures <= mem[1].textures + 2, 'Speicher bleibt gleich'); console.log('ok Speicher bleibt bei 31 Aufbauten gleich'); }
  }
  if (want.includes('welle')) {
    for (const [map, q] of old ? [['kristall', null], ['zwilling', null]] : [['kristall', null], ['zwilling', null], ['oedland', 'high'], ['flanke', 'low'], ['dreizack', 'mid']]) {
      await prepare(map, q); await load();
      await page.locator('#resumeBtn').tap();
      await page.waitForTimeout(1800);
      if (map === 'kristall' && !old && await page.locator('#moreBtn').isVisible()) {
        assert.equal(await page.locator('#helpBtn').isVisible(), false, 'Seltene Knöpfe sind eingeklappt');
        await page.locator('#moreBtn').tap(); await page.locator('#qualBtn').waitFor({ state: 'visible' }); await shot('menue');
        await page.locator('#moreBtn').tap(); await page.locator('#qualBtn').waitFor({ state: 'hidden' }); console.log('ok Menü auf und zu');
      }
      const r = await page.evaluate(async () => { const s = window.__stackSiege.scene, c = s.canvas; s.composer.render(); const d = document.createElement('canvas'); d.width = d.height = 40; const x = d.getContext('2d'); x.drawImage(c, 0, 0, 40, 40); const p = x.getImageData(0, 0, 40, 40).data; let sum = 0; for (let i = 0; i < p.length; i += 4) sum += (p[i] + p[i + 1] + p[i + 2]) / 3; return { stufe: s.quality, pixel: c.width / c.clientWidth, samples: s.composer.renderTarget1.samples, hell: Math.round(sum / 1600), glb: await import('/js/gfx/diorama-glb.js').then(m=>m.loadedDioramaCount(),()=>0), towers: [...s.towers.values()].every(o=>o.g.userData.glb), castles: Object.values(s.castles).every(o=>o.userData.glb), units: [...s.units.values()].every(o=>o.userData.glb), landscape: ['diorama-cliff','diorama-water','diorama-springs'].map(name=>!!s.board.getObjectByName(name)), waterAnimation: (()=>{ if (!s.landDetail?.flow) return null; const a=s.landDetail.water.offset.x, b=s.landDetail.flow.offset.y; s.sync(window.__stackSiege.G,.19); const moved=[s.landDetail.water.offset.x!==a,s.landDetail.flow.offset.y!==b], x=s.landDetail.water.offset.x,y=s.landDetail.flow.offset.y; s.sync(window.__stackSiege.G,0); return {moved,paused:x===s.landDetail.water.offset.x&&y===s.landDetail.flow.offset.y}; })() }; });
      console.log(map, JSON.stringify(r)); await shot('welle-' + map);
      if (!old) { assert.ok(r.hell > 20, 'Bild ist nicht schwarz'); assert.equal(r.glb,22,'Alle GLBs geladen'); assert.ok(r.towers&&r.castles&&r.units,'GLBs statt Ersatzmodelle'); assert.ok(r.stufe === 'low' || r.samples > 0, 'Kantenglättung an'); assert.deepEqual(r.landscape,[true,map!=='oedland',['kristall','zwilling'].includes(map)],'Biome-spezifische Fels- und Wassermeshes'); assert.deepEqual(r.waterAnimation.moved,[['kristall','zwilling','dreizack'].includes(map),['kristall','zwilling'].includes(map)],'UV-Fluss je Biom'); assert.ok(r.waterAnimation.paused,'Wasseranimation pausiert ohne dt'); console.log('ok Bild auf Stufe', r.stufe); }
    }
  }
  if (want.includes('automatik') && !old) {
    // Bildzeiten eines Handys nachstellen: 32 ms bei voller Schärfe. Gezeichnet wird erst am Ende, sonst dauert es zu lange.
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window); let clock = performance.now(), last = 0;
      window.requestAnimationFrame = (f) => raf((now) => { if (now !== last) { last = now; clock += window.__frameMs ? window.__frameMs(window.__stackSiege.scene) : 600; } f(clock); });   // über 500 ms zählt die Automatik nicht mit
    });
    for (const [name, model, end] of [['Grafik bremst', '(s) => 32 * s.ratio ** 2 / 1.75 ** 2', 1.25], ['Handy begrenzt', '() => 32', 1.75]]) {
      await prepare('kristall', null); await load(); await page.locator('#resumeBtn').tap(); await page.waitForTimeout(800);
      const r = await page.evaluate(async ([model]) => {
        const s = window.__stackSiege.scene, draw = s.composer.render, set = s.setQuality, steps = [s.ratio];
        s.setQuality = function (...a) { set.apply(this, a); steps.push(this.ratio); };
        s.composer.render = () => {}; window.__frameMs = eval(model);
        const t0 = performance.now(); let n = 0;
        await new Promise((done) => { const f = () => (++n > 900 || performance.now() - t0 > 40000 ? done() : requestAnimationFrame(f)); f(); });
        s.composer.render = draw; draw.call(s.composer);
        const d = document.createElement('canvas'); d.width = d.height = 40; const x = d.getContext('2d'); x.drawImage(s.canvas, 0, 0, 40, 40);
        return { n, steps, stufe: s.quality, breite: s.canvas.width, hell: Math.max(...x.getImageData(0, 0, 40, 40).data.filter((_, i) => i % 4 < 3)) };
      }, [model]);
      console.log(name, JSON.stringify(r)); await shot('schaerfe-' + end);
      const dpr = +(process.env.DPR || 1);
      assert.equal(r.stufe, 'mid'); assert.equal(r.steps.at(-1), Math.min(dpr, end)); assert.ok(r.steps.length > 2, 'Automatik hat reagiert'); assert.ok(r.hell > 20, 'Bild ist nicht schwarz');
      console.log('ok Automatik:', name);
    }
  }
  if (want.includes('ende') && !old) {
    await prepare('oedland', 'low'); await load();
    await page.locator('#resumeBtn').tap();
    await page.waitForFunction(() => window.__stackSiege.G);
    await page.evaluate(() => { const G = window.__stackSiege.G; G.players.e.hp = 6; G.players.p.hp = 14; });
    await page.waitForTimeout(1200); await shot('beschaedigt');
    assert.deepEqual(await page.evaluate(() => { const c = window.__stackSiege.scene.castles; return [c.e.userData.stage, c.p.userData.stage]; }), [2, 1], 'Schadensstufen der Burgen');
    await page.evaluate(async () => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 2600 ? 9000 : ms, ...a);   // Zeit für das Bild vom Einsturz
      const Game = await import('/js/game.js'), G = window.__stackSiege.G; G.players.e.hp = 1; G.players.e.stack = []; for (const s of G.slots) if (s.side === 'e') s.tower = null; for (let i = 0; i < 6000 && G.phase !== 'over'; i++) Game.step(G, 0.02); });
    await page.waitForFunction(() => window.__stackSiege.scene.castles.e.userData.fall > 0.3, null, { timeout: 15000 }); await shot('einsturz');
    await page.waitForFunction(() => !document.getElementById('over').classList.contains('hidden'), null, { timeout: 20000 });
    console.log('ok Burg zeigt Schaden und stürzt ein');
  }
  assert.deepEqual(errors, []);
} catch (e) { failed = true; console.log('FEHLER', e.message); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
