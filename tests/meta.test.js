// Regeln außerhalb der Schlacht (js/meta.js): Freischaltungen, Deck, Booster, Schmiede, Speichern
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, ECON, FUSE, RULES, baseOf, starOf } from '../js/data.js';
import { BASES, Meta, fresh } from '../js/meta.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const start = (over = {}) => { globalThis.localStorage = memory(); Meta.onSave = null; Meta.s = { ...fresh(), ...over }; return Meta.s; };
/** Führt fn mit festem Zufallswert aus. */
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const cardsIn = c => Object.values(c).reduce((a, b) => a + b, 0);

test('Neuer Spielstand: Deck ist gültig und voll', () => {
  const s = start();
  assert.equal(Meta.deckError(), '');
  assert.equal(Meta.playDeck().length, ECON.deckSize);
  assert.ok(s.deck.every(id => CARDS[id]));
});

test('Freischaltungen wachsen mit jedem Kapitel und fallen nie zurück', () => {
  start(); let last = null;
  for (let story = 0; story <= 8; story++) {
    Meta.s.story = story; const u = Meta.unlocks();
    if (last) for (const k of Object.keys(u)) assert.ok(+u[k] >= +last[k], `Kapitel ${story}: ${k}`);
    last = u;
  }
  Meta.s.storyDone = true;
  assert.deepEqual(Meta.unlocks(), { maxLevel: RULES.maxLevel, stackMax: RULES.stackMax, booster: true, forge: true, modes: true });
});

test('Deck: nicht mehr als 30 Karten und nicht mehr als in der Sammlung, Rekruten füllen auf', () => {
  start({ deck: [], coll: { goblin: 2, orc: 40 } });
  assert.equal(Meta.add('goblin'), ''); assert.equal(Meta.add('goblin'), '');
  assert.ok(Meta.add('goblin'));
  assert.deepEqual([Meta.recruits(), Meta.playDeck().filter(id => id === 'recruit').length], [28, 28]);
  for (let i = 0; i < 28; i++) assert.equal(Meta.add('orc'), '');
  assert.ok(Meta.add('orc'));
  assert.equal(Meta.remove('orc'), ''); assert.ok(Meta.remove('troll'));
  assert.equal(Meta.s.deck.length, 29);
});

test('Deck automatisch: gültig, stärkste Karten zuerst', () => {
  start({ coll: { ...fresh().coll, orc_s3: 2, goblin: 60 } });
  Meta.autoFill(true);
  assert.equal(Meta.deckError(), ''); assert.equal(Meta.s.deck.length, ECON.deckSize); assert.equal(Meta.inDeck('orc_s3'), 2);
});

test('Booster: Preis, 5 Karten, letzte mindestens ★2, spätestens jeder 10. mit ★3', () => {
  start({ gold: ECON.packPrice - 1 });
  assert.ok(Meta.openPack().err); assert.equal(Meta.s.gold, ECON.packPrice - 1);
  Meta.s.gold = ECON.packPrice * 10; const before = cardsIn(Meta.s.coll);
  // Zufall 0,999: immer ★1, nur die Garantien greifen
  for (let i = 1; i <= 10; i++) {
    const { cards } = withRandom(0.999, () => Meta.openPack());
    assert.equal(cards.length, ECON.packSize); assert.equal(cards.at(-1).star, i === 10 ? 3 : 2);
  }
  assert.deepEqual([Meta.s.gold, Meta.s.packs, Meta.s.pity, cardsIn(Meta.s.coll) - before], [0, 10, 0, 50]);
  assert.ok(Meta.openPack().err);
});

test('Booster: nur bekannte Karten, Zauber nur mit ★1', () => {
  start({ gold: ECON.packPrice * 400 });
  for (let i = 0; i < 400; i++) for (const c of Meta.openPack().cards) { assert.ok(CARDS[c.id] && BASES.includes(baseOf(c.id)), c.id); if (CARDS[c.id].type === 'spell') assert.equal(c.star, 1); }
});

test('Schmiede: 5 gleiche Karten werden 1 Karte mit einem Stern mehr', () => {
  start({ coll: { orc: FUSE, fireball: 9, orc_s5: 9, goblin: FUSE - 1 }, deck: Array(FUSE).fill('orc') });
  for (const id of ['fireball', 'orc_s5', 'goblin']) assert.ok(Meta.forge(id).err, id);
  assert.deepEqual(Meta.forge('orc'), { id: 'orc_s2' });
  assert.deepEqual([Meta.owned('orc'), Meta.owned('orc_s2'), starOf('orc_s2')], [0, 1, 2]);
  assert.deepEqual(Meta.s.deck, ['orc_s2'], 'neue Karte nimmt den Platz im Deck ein');
  assert.equal(Meta.deckError(), '');
});

test('Gespeichert und geladen bleibt der Spielstand gleich. Voller Speicher stört nicht', () => {
  start(); Meta.earn(55); Meta.load(); Meta.save();
  const s = structuredClone(Meta.s);
  assert.equal(s.gold, fresh().gold + 55);
  assert.deepEqual(structuredClone(Meta.load().s), s);
  globalThis.localStorage.setItem = () => { throw new Error('voll'); };
  assert.equal(Meta.earn(5), 5);
});
