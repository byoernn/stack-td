// Regeln der Schlacht (js/game.js): Karten, Glut, Türme, Stack, Welle, Endlose Belagerung
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Game from '../js/game.js';
import { CARDS, KINGS, MAPS, RULES } from '../js/data.js';

const duel = (opts = {}) => Game.newGame('oedland', 'aldric', { diff: 'ritter', seed: 7, ...opts });
const empty = G => { for (const P of Object.values(G.players)) Object.assign(P, { hand: [], stack: [], energy: 9 }); return G; };
const give = (G, id, pid = 'p') => { const c = { uid: G.nextUid++, id }; G.players[pid].hand.push(c); return c.uid; };
const stack = (G, pid, ...ids) => { G.players[pid].stack = ids.map(id => ({ uid: G.nextUid++, id, hp: (CARDS[id].hp || 0) * (CARDS[id].count || 1) })); };
const tower = (G, side, kind = 'archer', level = 1) => { const s = G.slots.find(s => s.side === side && !s.tower); s.tower = { kind, level, star: 1, cd: 0, ax: 0, az: 0 }; return s; };
const runWave = G => { for (let i = 0; i < 20000 && G.phase === 'wave'; i++) Game.step(G, 0.02); assert.notEqual(G.phase, 'wave', 'Welle endet nicht'); };
const act = G => { const a = Game.aiAction(G, G.turn), pid = G.turn; assert.equal(a.type === 'play' ? Game.playCard(G, pid, a.uid, a.slot) : a.type === 'release' ? Game.release(G, pid) : Game.endTurn(G, pid), '', JSON.stringify(a)); };
const all = P => P.deck.length + P.hand.length + P.stack.length + P.discard.length;

test('Beginn: 5 Karten und eine gezogene, Glut 3, gleicher Startwert gibt gleiche Reihenfolge', () => {
  const G = duel();
  assert.deepEqual([G.round, G.turn, G.players.p.energy, G.players.p.hand.length, G.players.p.hp], [1, 'p', 3, RULES.handStart + 1, RULES.kingHp]);
  assert.deepEqual(duel().players.p.hand, G.players.p.hand);
});

test('Glut steigt je Zug bis zur Grenze', () => {
  const G = duel(), seen = [];
  for (let i = 0; i < 8; i++) { seen.push(G.players.p.energy); Game.endTurn(G, 'p'); Game.endTurn(G, 'e'); }
  assert.deepEqual(seen, [3, 4, 5, 6, 7, 7, 7, 7]);
});

test('Karten kosten Glut, unerlaubte Züge ändern nichts', () => {
  const G = empty(duel()), uid = give(G, 'goblin');
  G.players.p.energy = 0;
  const before = JSON.stringify(G);
  assert.ok(Game.playCard(G, 'p', uid));                    // zu wenig Glut
  assert.ok(Game.playCard(G, 'p', 99999));                  // Karte fehlt
  assert.ok(Game.playCard(G, 'e', uid));                    // nicht am Zug
  assert.ok(Game.release(G, 'p'));                          // Stack leer
  assert.equal(JSON.stringify(G), before);
  G.players.p.energy = 3;
  assert.equal(Game.playCard(G, 'p', uid), '');
  assert.deepEqual([G.players.p.energy, G.players.p.stack.length, G.players.p.hand.length], [2, 1, 0]);
});

test('Türme: nur eigene Seite, gleicher Turm stapelt bis zur Höchststufe', () => {
  const G = empty(duel({ maxLevel: 2 })), mine = G.slots.find(s => s.side === 'p'), foe = G.slots.find(s => s.side === 'e');
  assert.ok(Game.playCard(G, 'p', give(G, 'archer'), foe.id));
  assert.equal(Game.playCard(G, 'p', give(G, 'archer'), mine.id), '');
  assert.ok(Game.playCard(G, 'p', give(G, 'mage'), mine.id));
  assert.equal(Game.playCard(G, 'p', give(G, 'archer_s2'), mine.id), '');
  assert.deepEqual([mine.tower.kind, mine.tower.level, mine.tower.star], ['archer', 2, 2]);
  assert.ok(Game.playCard(G, 'p', give(G, 'archer'), mine.id));
  assert.ok(!Game.validSlots(G, 'p', 'archer').includes(mine.id));
});

test('Abriss: halbe Glut zurück, Sockel frei, nur eigene Türme im eigenen Zug, nie Gewinn', () => {
  const G = empty(duel()), s = tower(G, 'p', 'cannon', 3), foe = tower(G, 'e');
  assert.ok(Game.sellTower(G, 'p', foe.id)); assert.ok(Game.sellTower(G, 'e', foe.id));
  G.players.p.energy = 1;
  assert.equal(Game.sellTower(G, 'p', s.id), '');
  assert.deepEqual([s.tower, G.players.p.energy], [null, 1 + 4]);
  assert.ok(Game.sellTower(G, 'p', s.id), 'Sockel ist leer');
  assert.ok(Game.validSlots(G, 'p', 'mage').includes(s.id), 'anderer Turm passt jetzt');
  for (const [kind, c] of Object.entries(CARDS)) if (c.type === 'tower' && !c.base) for (let level = 1; level <= RULES.maxLevel; level++) assert.ok(Game.sellValue({ kind, level }) < c.cost * level);
  stack(G, 'p', 'orc'); Game.release(G, 'p'); tower(G, 'p');
  assert.ok(Game.sellTower(G, 'p', G.slots.find(s => s.side === 'p' && s.tower).id), 'nicht während einer Welle');
});

test('Voller Stack lädt, warnt einen Zug vor und stürmt mit Bonus', () => {
  const G = empty(duel({ stackMax: 3 }));
  stack(G, 'p', 'orc', 'orc', 'orc');
  assert.ok(Game.release(G, 'p'), 'voller Stack lädt über das Zugende');
  Game.endTurn(G, 'p');
  assert.ok(G.players.p.charged);
  assert.deepEqual([G.phase, G.turn], ['play', 'e']);
  Game.endTurn(G, 'e');
  assert.deepEqual([G.phase, G.wave.attacker, G.wave.full, G.wave.units[0].hp], ['wave', 'p', true, Math.round(CARDS.orc.hp * RULES.fullBonus)]);
});

test('Der Stack blockt Angreifer. Fällt eine Karte, ist die Ladung gebrochen', () => {
  const G = empty(duel());
  stack(G, 'p', 'troll'); stack(G, 'e', 'goblin'); G.players.e.charged = true;
  const hp = G.players.e.hp;
  assert.equal(Game.release(G, 'p'), ''); runWave(G);
  assert.deepEqual([G.players.e.stack.length, G.players.e.charged], [0, false]);
  assert.equal(G.players.e.hp, hp - CARDS.troll.atk);
});

test('Zauber wirken auf die Welle: Feuerball senkt den stärksten Turm, Schutzrune stärkt Monster', () => {
  const G = empty(duel()), weak = tower(G, 'e'), strong = tower(G, 'e', 'cannon', 3);
  stack(G, 'p', 'fireball', 'shield', 'orc'); Game.release(G, 'p');
  assert.deepEqual([weak.tower.level, strong.tower.level], [1, 2]);
  assert.deepEqual([G.wave.units[0].hp, G.wave.units[0].armor], [Math.round(CARDS.orc.hp * 1.4), 1]);
});

test('Königskarte: Spezialangriff jedes Königs nur im voll geladenen Stack', () => {
  for (const king of Object.keys(KINGS)) for (const full of [false, true]) {
    const G = Game.newGame('oedland', king, { stackMax: 2, seed: 1 }); empty(G); tower(G, 'e', 'archer', 2);
    stack(G, 'p', 'king', 'orc');
    if (full) { Game.endTurn(G, 'p'); G.players.p.hp = 20; Game.endTurn(G, 'e'); } else { G.stackMax = 3; Game.release(G, 'p'); }
    assert.equal(G.wave.royal, full, king);
    assert.equal(G.fx.some(e => e.t === 'royal'), full, king);
  }
});

test('Kanonen treffen keine Flieger, Bogentürme schon', () => {
  for (const [kind, hits] of [['cannon', false], ['archer', true]]) {
    const G = empty(duel()); for (const s of G.slots) if (s.side === 'e') s.tower = { kind, level: 5, star: 1, cd: 0, ax: 0, az: 0 };
    stack(G, 'p', 'bat'); Game.release(G, 'p'); runWave(G);
    assert.equal(G.fx.some(e => e.t === 'shot'), hits, kind);
  }
});

test('Burg fällt: Partie endet, Sieger steht fest, weitere Züge sind gesperrt', () => {
  const G = empty(duel()); G.players.e.hp = 1; stack(G, 'p', 'orc'); Game.release(G, 'p'); runWave(G);
  assert.deepEqual([G.phase, G.winner, G.players.e.hp], ['over', 'p', 0]);
  assert.ok(Game.endTurn(G, 'p'));
});

test('Endlose Belagerung: Welle kommt am Zugende, Limit bringt den Sieg, jede 5. Welle ist ein Kriegsherr', () => {
  const G = Game.newGame('kristall', 'aldric', { mode: 'endless', waves: 1, seed: 3 });
  assert.ok(G.slots.every(s => s.side === 'p'));
  assert.ok(Game.release(G, 'p'), 'Auslösen gibt es hier nicht');
  G.players.p.hp = 500; Game.endTurn(G, 'p'); runWave(G);
  assert.deepEqual([G.winner, G.waveNo], ['p', 1]);
  for (let n = 1; n <= 30; n++) { const w = Game.composeWave(n); assert.ok(w.kinds.length > 0); assert.equal(w.boss, n % 5 === 0); assert.ok(w.hpMul >= Game.composeWave(Math.max(1, n - 1)).hpMul); }
});

test('KI gegen KI: Auf jedem Feld endet jede Partie, keine Karte geht verloren, Werte bleiben gültig', () => {
  for (const map of Object.keys(MAPS)) for (let seed = 0; seed < 4; seed++) {
    const G = Game.newGame(map, 'mira', { diff: 'ritter', seed }); const n = { p: all(G.players.p), e: all(G.players.e) };
    let guard = 0;
    while (!G.winner && guard++ < 5000) {
      if (G.phase === 'wave') runWave(G); else act(G);
      for (const [pid, P] of Object.entries(G.players)) {
        assert.ok(P.energy >= 0 && P.hp >= 0 && P.hand.length <= RULES.handMax && P.stack.length <= G.stackMax, `${map} ${seed}`);
        // Während einer Welle liegen alle Karten schon wieder auf einem Stapel
        assert.equal(all(P), n[pid], `${map} ${seed} ${pid}: Kartenzahl`);
      }
      assert.ok(G.slots.every(s => !s.tower || (s.tower.level >= 1 && s.tower.level <= G.maxLevel)));
    }
    assert.ok(G.winner, `${map} ${seed}: kein Ende`);
  }
});
