// Prüft gespeicherte Werte: falsche Felder, alte Spielstände, Sicherungen und die laufende Partie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanGame, cleanMeta, cleanProgress, cleanQuality, cleanRecords, cleanSound } from '../js/clean.js';
import { Meta, fresh } from '../js/meta.js';
import * as Backup from '../js/backup.js';
import * as Game from '../js/game.js';
import * as Daily from '../js/daily.js';
import { CHAPTERS } from '../js/story.js';
import { CHAPTER_COUNT } from '../js/clean.js';
import { MAPS, DIFFS } from '../js/data.js';
import { GAME_KEY, clearGame, loadGame, saveGame } from '../js/resume.js';

const EVIL = '<img src=x onerror=alert(1)>';
function memory(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
const load = meta => { globalThis.localStorage = memory({ 'stacksiege-meta': JSON.stringify(meta) }); return Meta.load().s; };

test('Falsche Felder im Spielstand fallen einzeln auf den Standard zurück', () => {
  const s = load({ gold: EVIL, coll: { goblin: 7, orc: EVIL, bat: -1 }, deck: [1, null, 'goblin', 'gibtsnicht', 'constructor', 'king'], seen: 3, story: 99, storyDone: 'ja', cleared: [EVIL, 'ritter', 'ritter'],
    chaptersWon: [0, 0, EVIL, 50], packs: EVIL, pity: null, earned: 'x', ach: { star_3: EVIL, chapter_1: '2026-12-01T10:00:00.000Z' }, wins: { kings: { aldric: EVIL, mira: 2 } },
    daily: { last: EVIL, streak: EVIL, wins: 1, tries: { [EVIL]: 1 }, best: { '2026-12-01': { rounds: EVIL, hp: 3 } } } });
  assert.equal(s.gold, fresh().gold);
  assert.deepEqual(s.coll, { goblin: 7 });
  assert.deepEqual(s.deck, ['goblin']);
  assert.equal(s.story, 0); assert.equal(s.storyDone, false);
  assert.deepEqual(s.cleared, ['ritter']); assert.deepEqual(s.chaptersWon, [0]);
  assert.deepEqual(Object.keys(s.ach), ['chapter_1']);
  assert.deepEqual(s.wins, { kings: { mira: 2 }, maps: {} });
  assert.deepEqual(s.daily, { last: null, streak: 0, wins: 1, tries: {}, best: {} });
  assert.ok(!JSON.stringify(s).includes('<'));
});

test('Unlesbarer oder leerer Spielstand: neuer Spielstand', () => {
  for (const m of [null, 5, 'x', [], {}, { coll: null }]) assert.deepEqual(load(m), { ...fresh(), chaptersWon: [] });
});

test('Alter Spielstand bleibt vollständig, Elite-Karten werden zu 2 Sternen', () => {
  const s = load({ gold: 250, coll: { goblin: 4, orc_e: 2 }, seen: { orc_e: 1 }, deck: ['goblin', 'orc_e'], pity: 3, packs: 12, cleared: ['knappe'], story: 5, storyDone: false, earned: 900 });
  assert.deepEqual(s.coll, { goblin: 4, orc_s2: 2 });
  assert.deepEqual(s.deck, ['goblin', 'orc_s2']);
  assert.deepEqual(s.chaptersWon, [0, 1, 2, 3, 4]);
  assert.deepEqual([s.gold, s.pity, s.packs, s.story, s.earned], [250, 3, 12, 5, 900]);
});

test('Rekorde, Fortschritt, Ton und Grafik', () => {
  assert.deepEqual(cleanRecords({ kristall: EVIL, oedland: 12, fremd: 3 }), { oedland: 12 });
  assert.deepEqual([cleanProgress(2), cleanProgress(EVIL), cleanProgress(99)], [2, -1, -1]);
  assert.deepEqual([cleanSound('sfx'), cleanSound(EVIL)], ['sfx', 'all']);
  assert.deepEqual([cleanQuality('low'), cleanQuality(EVIL)], ['low', null]);
});

test('Sicherung: Code und Datei bleiben gleich, falsche Felder werden beim Laden ersetzt', async () => {
  const meta = { ...fresh(), chaptersWon: [] };
  const b = Backup.collect(memory({ 'stacksiege-meta': JSON.stringify(meta), 'stacksiege-records': '{"kristall":9}', 'stacksiege-progress': '1', 'stacksiege-sound': 'off', 'stacksiege-quality': 'low' }));
  assert.deepEqual(await Backup.fromText(await Backup.toCode(b)), b);
  assert.deepEqual(await Backup.fromText(JSON.stringify(b)), b);
  const bad = { ...b, d: { ...b.d, meta: JSON.stringify({ ...meta, deck: [1] }), records: JSON.stringify({ kristall: EVIL }), progress: '{kaputt', sound: EVIL, quality: EVIL } };
  const out = await Backup.fromText(JSON.stringify(bad));
  assert.deepEqual(JSON.parse(out.d.meta).deck, []);
  assert.deepEqual([out.d.records, out.d.progress, out.d.sound, out.d.quality], ['{}', '-1', 'all', undefined]);
  await assert.rejects(Backup.fromText(JSON.stringify({ ...b, d: { ...b.d, meta: '{"coll":null,"deck":[],"gold":1}' } })));
});

test('Wiederherstellen entfernt die laufende Partie des alten Spielstands', () => {
  const st = memory({ [GAME_KEY]: 'x' });
  Backup.apply({ d: { meta: '{}' } }, st);
  assert.equal(st.getItem(GAME_KEY), null);
});

// Spielt eine Partie mit dem Bot und prüft in jedem Zug und während der Wellen, dass sich der Zustand sichern lässt
function playThrough(G, limit = 400) {
  const st = memory();
  let checks = 0;
  const check = () => { if (G.phase === 'over') return; saveGame(G, 1, st); const r = loadGame(st); assert.ok(r, `nicht ladbar: ${G.mode} ${G.mapId} ${G.phase}`); assert.deepEqual(r.G, JSON.parse(JSON.stringify({ ...G, fx: [] }))); checks++; };
  for (let i = 0; i < limit && G.phase !== 'over'; i++) {
    check();
    if (G.phase === 'wave') { for (let k = 0; k < 40 && G.phase === 'wave'; k++) Game.step(G, 0.05); continue; }
    const a = Game.aiAction(G, G.turn);
    if (a.type === 'play' && !Game.playCard(G, G.turn, a.uid, a.slot)) continue;
    if (a.type === 'release' && !Game.release(G, G.turn)) continue;
    Game.endTurn(G, G.turn);
  }
  return checks;
}

test('Laufende Partie: jeder Zustand lässt sich sichern und laden, in allen Modi', () => {
  assert.equal(CHAPTERS.length, CHAPTER_COUNT);
  globalThis.localStorage = memory(); Meta.load();
  const games = [];
  for (const map of Object.keys(MAPS)) for (const mode of ['duel', 'endless']) games.push(Game.newGame(map, 'vorn', { mode, diff: 'weltenende' }));
  CHAPTERS.forEach((c, i) => { const o = c.opts(Meta); games.push(Game.newGame(o.map, 'ysolde', { ...o, story: i, eKing: 'vorn' })); });
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) { const c = Daily.challenge(day); games.push(Game.newGame(c.map, c.king, Daily.gameOpts(c, DIFFS[c.diff].kingHp))); }
  for (const G of games) assert.ok(playThrough(G) > 5);
});

test('Laufende Partie mit falschen Feldern wird verworfen', () => {
  const ok = () => JSON.parse(JSON.stringify({ ...Game.newGame('kristall', 'aldric', {}), fx: [] }));
  assert.ok(cleanGame(ok()));
  const bad = [G => { G.players.p.hp = EVIL; }, G => { G.players.p.hand[0].id = 'gibtsnicht'; }, G => { G.players.e.king = EVIL; }, G => { G.mapId = 'constructor'; }, G => { G.players.p.energy = EVIL; },
    G => { G.slots[0].tower = { kind: 'goblin', level: 1, star: 1, cd: 0 }; }, G => { G.phase = 'wave'; }, G => { G.phase = 'over'; }, G => { G.maxHp = null; }, G => { G.speed = 0; }, G => { G.round = EVIL; }];
  for (const f of bad) { const G = ok(); f(G); assert.equal(cleanGame(G), null, String(f)); }
  const G = ok(); G.log.push({ msg: 'x', kind: EVIL }); assert.ok(!JSON.stringify(cleanGame(G)).includes('<'));
  for (const v of [null, 1, 'x', []]) assert.equal(cleanGame(v), null);
});

test('Laufende Partie: Ende und kaputter Eintrag', () => {
  const st = memory();
  saveGame({ ...Game.newGame('kristall', 'aldric', {}), phase: 'over' }, 0, st);
  assert.equal(loadGame(st), null);
  st.setItem(GAME_KEY, '{kaputt'); assert.equal(loadGame(st), null);
  saveGame(Game.newGame('kristall', 'aldric', {}), 2, st); assert.equal(loadGame(st).coach, 2);
  // Format der Version 1.5.1: ohne Nummer des Hinweises
  st.setItem(GAME_KEY, JSON.stringify({ v: 1, G: { ...Game.newGame('kristall', 'aldric', {}), fx: [] } })); assert.equal(loadGame(st).coach, -1);
  clearGame(st); assert.equal(loadGame(st), null);
});
