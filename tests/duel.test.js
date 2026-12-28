// Regeln im Duell: Ansturm, Grenze für Feindtürme, Partien aus älteren Versionen
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Game from '../js/game.js';
import { cleanGame } from '../js/clean.js';
import { CARDS, RULES } from '../js/data.js';
import { CHAPTERS } from '../js/story.js';

const duel = (opts = {}) => Game.newGame('oedland', 'aldric', { diff: 'knappe', ...opts });
/** Löst in Runde `round` einen Stack mit einem Ork aus und gibt das Monster der Welle zurück. */
function orcIn(G, pid, round) {
  Object.assign(G, { round, turn: pid, phase: 'play', wave: null });
  G.players[pid].stack = [{ uid: 9000, id: 'orc', hp: CARDS.orc.hp }];
  assert.equal(Game.release(G, pid), '');
  return G.wave.units[0];
}

test('Ansturm steigt schrittweise und gilt für beide Seiten gleich', () => {
  const G = duel();
  for (let r = 1; r < RULES.surgeFrom; r++) assert.equal(Game.surge(G, r), 0);
  let last = 0;
  for (let r = RULES.surgeFrom; r <= RULES.tiredFrom; r++) { const s = Game.surge(G, r); assert.ok(Math.abs(s - last - RULES.surgeStep) < 1e-9); last = s; }
  for (const pid of ['p', 'e']) {
    const early = orcIn(duel(), pid, RULES.surgeFrom - 1), late = orcIn(duel(), pid, RULES.surgeFrom + 3);
    assert.deepEqual([early.hp, early.atk], [CARDS.orc.hp, CARDS.orc.atk]);
    assert.deepEqual([late.hp, late.atk], [CARDS.orc.hp, CARDS.orc.atk].map(v => Math.round(v * (1 + 4 * RULES.surgeStep))));
  }
});

test('Kein Ansturm in der Endlosen Belagerung', () => {
  assert.equal(Game.surge(Game.newGame('kristall', 'aldric', { mode: 'endless' }), 40), 0);
});

test('Der Ansturm wird einmal angekündigt', () => {
  const G = duel({ surgeFrom: 3 });
  for (let i = 0; i < 12; i++) Game.endTurn(G, G.turn);
  assert.equal(G.log.filter(l => l.msg.startsWith('Der Ansturm beginnt')).length, 1);
});

test('Lernkapitel: Der Feind baut höchstens 2 Türme, du beliebig viele', () => {
  const G = Game.newGame('oedland', 'aldric', { ...CHAPTERS[1].opts(), story: 1 });
  for (const pid of ['e', 'p']) {
    const P = G.players[pid];
    Object.assign(G, { turn: pid }); P.energy = 99;
    P.hand = Array.from({ length: 4 }, (_, i) => ({ uid: 9100 + i, id: 'archer' }));
    for (const c of [...P.hand]) { const s = Game.validSlots(G, pid, c.id)[0]; if (s) assert.equal(Game.playCard(G, pid, c.uid, s), ''); }
  }
  const count = pid => G.slots.filter(s => s.side === pid && s.tower).length;
  assert.deepEqual([count('e'), count('p')], [2, 4]);
  const free = G.slots.find(s => s.side === 'e' && !s.tower);
  G.turn = 'e';
  assert.notEqual(Game.canPlay(G, 'e', 9102, free.id), '');
});

test('Partie aus 1.6.0 ohne die neuen Felder läuft weiter', () => {
  const old = JSON.parse(JSON.stringify(duel()));
  for (const k of ['surgeFrom', 'surgeStep', 'eTowers']) delete old[k];
  const G = cleanGame(old);
  assert.ok(G);
  assert.equal(Game.surge(G, RULES.surgeFrom), RULES.surgeStep);
  assert.ok(Game.validSlots(G, 'e', 'archer').length > 2);
  assert.equal(cleanGame({ ...old, surgeStep: '<b>' }), null);
});
