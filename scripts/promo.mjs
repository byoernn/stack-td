// Erzeugt die Katalogbilder in promo/ aus dem laufenden Spiel. Braucht Playwright.
// Aufruf: node scripts/promo.mjs [de|en|alle] [phone|tablet-land|desktop|cover|alle] <Zielordner>
// Danach als WebP ins Repo: python3 scripts/promo-klein.py <Zielordner> promo
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const [lang = 'alle', form = 'alle', out] = process.argv.slice(2);
if (!out) { console.log('Zielordner fehlt, zum Beispiel: node scripts/promo.mjs alle alle /tmp/promo'); process.exit(1); }
const FORMS = {
  phone: { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.625, touch: true },
  'tablet-land': { viewport: { width: 863, height: 360 }, deviceScaleFactor: 2.625, touch: true },
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  cover: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
};
const CLAIM = { de: 'Türme bauen · Stack laden · Welle schicken', en: 'Build towers · Load the stack · Send the wave' };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => {
  const path = q.url.split('?')[0].slice(1) || 'index.html';
  try { const body = readFileSync(new URL(path, root)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const url = `http://localhost:${server.address().port}/`;

/** Läuft im Browser: legt Spielstand und eine Partie an. scene: 'stack' (eigener Zug) oder 'wave' (volle Welle unterwegs). */
async function prepare({ lang, scene }) {
  localStorage.clear();
  localStorage.setItem('stacksiege-lang', lang); localStorage.setItem('stacksiege-quality', 'high'); localStorage.setItem('stacksiege-progress', '3');
  const [{ fresh }, Game, { saveGame }, { CARDS, baseOf, starOf }] = await Promise.all(['meta', 'game', 'resume', 'data'].map(m => import(`/js/${m}.js`)));
  const coll = { goblin: 5, goblin_s5: 1, orc: 4, orc_s3: 2, orc_s4: 1, skeleton_s2: 3, bat_s3: 2, knight_s3: 2, troll_s2: 2, healer_s2: 1, drake_s4: 1, ghost_s3: 1, archer: 3, archer_s3: 2, archer_s4: 1, cannon_s5: 1, frosttower_s2: 3, mage_s4: 1, flame_s3: 1, ballista_s2: 1, fireball: 2, rage: 2, shield: 1, haste: 1, lightning: 1, king: 1 };
  delete coll.king;
  const deck = ['goblin_s5', 'orc_s3', 'orc_s3', 'orc_s4', 'skeleton_s2', 'skeleton_s2', 'bat_s3', 'knight_s3', 'knight_s3', 'troll_s2', 'troll_s2', 'drake_s4', 'ghost_s3', 'healer_s2', 'archer_s3', 'archer_s3', 'archer_s4', 'cannon_s5', 'frosttower_s2', 'frosttower_s2', 'mage_s4', 'flame_s3', 'ballista_s2', 'fireball', 'fireball', 'rage', 'rage', 'shield', 'haste', 'lightning'];
  localStorage.setItem('stacksiege-meta', JSON.stringify({ ...fresh(), gold: 640, coll, deck, seen: Object.fromEntries(Object.keys(coll).map(k => [k, 1])), story: 8, storyDone: true, packs: 12, cleared: ['knappe', 'ritter', 'kriegsherr'] }));
  if (!scene) return;
  const G = Game.newGame('oedland', 'aldric', { diff: 'albtraum', deck, eKing: 'vorn', seed: 5 });
  let uid = 5000; const card = id => ({ uid: uid++, id }), inStack = id => ({ ...card(id), hp: (CARDS[id].hp || 0) * (CARDS[id].count || 1) });
  const TOWERS = { p: [['archer', 3, 3], ['mage', 3, 4], ['frosttower', 2, 2], ['cannon', 4, 5], ['ballista', 2, 2], ['flame', 3, 3]], e: [['archer', 2, 3], ['cannon', 2, 2], ['frosttower', 2, 3], ['mage', 1, 3], ['poison', 2, 2]] };
  for (const side of ['p', 'e']) G.slots.filter(s => s.side === side).forEach((s, i) => { const t = TOWERS[side][i]; if (t) s.tower = { kind: t[0], level: t[1], star: t[2], cd: 0, ax: 0, az: 0 }; });
  Object.assign(G, { round: 7 }); Object.assign(G.players.p, { energy: 7, hp: 26, turns: 7 }); Object.assign(G.players.e, { hp: 31, turns: 6 });
  G.players.e.stack = ['orc_s2', 'skeleton_s2', 'bat_s2', 'troll'].map(inStack);
  G.players.p.hand = ['goblin_s5', 'archer_s4', 'fireball', 'drake_s4', 'cannon_s5', 'healer_s2'].map(card);
  G.players.p.stack = ['orc_s4', 'knight_s3', 'rage', 'troll_s2', 'king'].map(inStack);
  if (scene === 'wave') {
    for (const s of G.slots) if (s.side === 'e' && s.tower) s.tower.star = 1; // die Welle soll weit kommen
    G.players.p.stack = ['goblin', 'orc_s4', 'skeleton_s2', 'knight_s3', 'drake_s4', 'troll_s2', 'king'].map(inStack);
    G.players.p.charged = true; G.turn = 'e'; Game.startTurn(G, 'p');
    for (let i = 0; i < 215 && G.phase === 'wave'; i++) Game.step(G, 0.02);
    Object.assign(G, { speed: 1 });
  }
  G.fx = []; G.log = G.log.slice(-3); G.surgeFrom = 9;
  saveGame(G, -1);
}

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  for (const l of lang === 'alle' ? ['de', 'en'] : [lang]) for (const f of form === 'alle' ? Object.keys(FORMS) : [form]) {
    const { touch, ...size } = FORMS[f], dir = resolve(out, l); mkdirSync(dir, { recursive: true });
    const ctx = await browser.newContext({ ...size, hasTouch: !!touch, isMobile: !!touch, locale: l, serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.setDefaultTimeout(90000);
    page.on('pageerror', e => { failed = true; console.log('FEHLER', f, l, e.message); });
    const click = s => page.evaluate(q => document.querySelector(q).click(), s);
    const shot = n => page.screenshot({ path: `${dir}/${n}.png` }).then(() => console.log(l, n));
    const load = async scene => {
      await page.goto(url + 'manifest.webmanifest'); await page.evaluate(prepare, { lang: l, scene }); await page.goto(url);
      await page.waitForFunction(() => window.__stackSiege && getComputedStyle(document.getElementById('loading')).display === 'none');
      if (scene) { await click('#resumeBtn'); await page.waitForFunction(() => window.__stackSiege.G); }
      await page.waitForTimeout(scene ? 4000 : 1500);
    };
    if (f === 'cover') {
      await load('wave');
      await page.addStyleTag({ content: '.hud,#banner,#toast,#tip,#coach,#cardView,#reveal{display:none!important}#cov{position:fixed;inset:0;z-index:99;background:linear-gradient(90deg,#0b080ee0,#0b080e66 38%,transparent 60%),linear-gradient(0deg,#0b080ecc,transparent 40%)}#cov div{position:absolute;left:84px;bottom:92px}#cov b{display:block;font:700 168px/1 "Grenze Gotisch",serif;color:#f6d999;text-shadow:0 0 40px #ff8a3a88,0 6px 18px #000}#cov span{display:block;margin-top:22px;font:700 40px/1.2 "Alegreya Sans",sans-serif;color:#f3eadb;text-shadow:0 2px 10px #000}' });
      // Feld groß in die rechte Hälfte, links steht der Titel
      await page.evaluate(() => { const { scene } = window.__stackSiege; scene.freeRect = () => ({ l: 620, t: 70, r: 1900, b: 1010 }); scene.frame(); });
      await page.evaluate(c => { const d = document.createElement('div'); d.id = 'cov'; d.innerHTML = `<div><b>Stack &amp; Siege</b><span>${c}</span></div>`; document.body.append(d); }, CLAIM[l]);
      await page.waitForTimeout(2500); await shot('cover');
    } else {
      await load(); await shot(`${f}-1-start`);
      await click('#collBtn'); await page.waitForTimeout(1000); await click('[data-f=starred]'); await page.waitForTimeout(800); await shot(`${f}-4-coll`);
      await click('[data-tab=packs]'); await page.waitForTimeout(600); await click('#openPack'); await page.waitForTimeout(6000);
      await page.evaluate(() => document.querySelector('#packOut')?.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); await shot(`${f}-5-booster`);
      await load('stack'); await shot(`${f}-2-stack`);
      await load('wave'); await shot(`${f}-3-wave`);
    }
    await ctx.close();
  }
} catch (e) { failed = true; console.log('FEHLER', e.message); } finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
