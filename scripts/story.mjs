// Story-Kapitel ohne Grafik: node scripts/story.mjs [Partien]
// Zeigt je Kapitel und Bot: Siegquote, Runden (Median, 90 %-Wert), Anteil ab Runde 25 und Anteil der Partien, die ein Angriff beendet.
// Zufall: legt Karten wahllos. KI: spielt mit den Regeln der KI. Laden: teuerste Karten zuerst, löst erst voll geladen aus.
import * as Game from '../js/game.js';
import { play, aiTurn } from './balance.mjs';
import { CARDS } from '../js/data.js';
import { CHAPTERS } from '../js/story.js';
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const { Meta } = await import('../js/meta.js');
const { forgeAll } = await import('./progress.mjs');

function chargeTurn(G) {
  for (let did = true; did;) {
    did = false;
    for (const c of [...G.players.p.hand].sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost)) {
      const slot = CARDS[c.id].type === 'tower' ? Game.validSlots(G, 'p', c.id)[0] : undefined;
      if (CARDS[c.id].type === 'tower' && !slot) continue;
      if (!Game.playCard(G, 'p', c.uid, slot)) { did = true; break; }
    }
  }
  Game.endTurn(G, 'p');
}
function playCharge(G) {
  for (let i = 0; G.phase !== 'over' && i < 40000; i++) {
    if (G.phase === 'wave') Game.step(G, 0.02);
    else if (G.turn === 'e') aiTurn(G, 'e');
    else chargeTurn(G);
  }
  return G;
}
const BOTS = { Zufall: G => play(G), KI: G => play(G, 40000, true), Laden: playCharge };
const N = +(process.argv[2] || 200), q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
for (let i = 1; i < CHAPTERS.length; i++) {
  for (const [name, bot] of Object.entries(BOTS)) {
    const rounds = []; let won = 0, late = 0, attack = 0;
    for (let n = 0; n < N; n++) {
      Meta.load(); Object.assign(Meta.s, Meta.s, { story: i });
      if (i >= 5) { Meta.earn(300); while (Meta.s.gold >= 100) Meta.openPack(); if (i >= 6) forgeAll(); Meta.autoFill(true); }
      const o = CHAPTERS[i].opts(Meta);
      const G = bot(Game.newGame(o.map, 'aldric', { ...o, story: i }));
      for (const k of Object.keys(mem)) delete mem[k];
      Meta.s = null;
      rounds.push(G.round); if (G.winner === 'p') won++; if (G.round >= 25) late++;
      if (!/erschöpft/.test(G.log[G.log.length - 1].msg)) attack++;
    }
    rounds.sort((a, b) => a - b);
    const pc = x => (Math.round(x / N * 100) + ' %').padStart(6);
    console.log(`Kapitel ${i + 1} ${name.padEnd(7)} Sieg ${pc(won)} · Runden Median ${String(q(rounds, .5)).padStart(2)}, 90 % bis ${String(q(rounds, .9)).padStart(2)} · ab Runde 25 ${pc(late)} · durch Angriff ${pc(attack)}`);
  }
}
