// Abriss: Lohnt es sich, Türme zu verkaufen, um damit Monster zu bezahlen?
// Vergleicht denselben Bot mit und ohne Verkauf, beide spielen Monster zuerst.
// Aufruf: node scripts/sell.mjs [Partien je Wert]. Ziel: Mit Verkauf höchstens 5 Punkte mehr Siege.
import * as Game from '../js/game.js';
import { CARDS, RULES } from '../js/data.js';
import { aiTurn, deckAt } from './balance.mjs';

const N = +(process.argv[2] || 2000);
// Spielt Monster zuerst. Verkauft Türme, solange damit eine weitere Karte in den Stack passt
function sellAndPlay(G, mode) {
  const P = G.players.p;
  for (let n = 0; n < 20 && G.phase === 'play' && G.turn === 'p'; n++) {
    const mons = P.hand.filter(c => CARDS[c.id].type === 'monster').sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
    if (P.charged || P.stack.length >= G.stackMax || !mons.length) return;
    const now = mons.find(c => CARDS[c.id].cost <= P.energy);
    if (now) { Game.playCard(G, 'p', now.uid); continue; }
    const own = G.slots.filter(s => s.side === 'p' && s.tower).sort((a, b) => Game.sellValue(b.tower) - Game.sellValue(a.tower));
    if (mode === 'ohne' || !own.length || (mode === 'überzählige' && own.length < 4)) return;
    Game.sellTower(G, 'p', own[0].id);
  }
}
function game(map, diff, deck, mode) {
  const G = Game.newGame(map, 'aldric', { diff, deck });
  for (let guard = 0; G.phase !== 'over' && guard < 60000; guard++) {
    if (G.phase === 'wave') Game.step(G, 0.02);
    else { if (G.turn === 'p') sellAndPlay(G, mode); if (G.phase === 'play') aiTurn(G, G.turn); }
  }
  return G.winner === 'p';
}
console.log(`Rückgabe ${RULES.sellBack * 100} %, ${N} Partien je Wert`);
for (const [diff, star] of [['knappe', 1], ['ritter', 1], ['ritter', 2], ['kriegsherr', 2], ['albtraum', 3]]) {
  const row = ['ohne', 'überzählige', 'alle'].map(mode => { let w = 0; for (let i = 0; i < N; i++) w += game(['kristall', 'zwilling', 'flanke', 'oedland', 'dreizack'][i % 5], diff, deckAt(star), mode); return `${mode} ${Math.round(w / N * 100)} %`; });
  console.log(`${diff} ★${star}: ${row.join(' · ')}`);
}
