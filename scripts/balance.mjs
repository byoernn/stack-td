// Balance-Test ohne Grafik: node scripts/balance.mjs
// Vergleicht Sternkurven: Spieler-Bot (Deck mit Sternen a) gegen KI (Deck mit Sternen b).
import * as Game from '../js/game.js';
import { CARDS, DECK, setStarCurve, starId, baseOf, STARABLE } from '../js/data.js';

export function botTurn(G) {
  const P = G.players.p; let did = true, n = 0;
  while (did && n++ < 20) {
    did = false;
    for (const c of [...P.hand]) {
      const d = CARDS[c.id];
      if (d.type === 'tower') { const ids = Game.validSlots(G, 'p', c.id); if (ids.length && !Game.playCard(G, 'p', c.uid, ids[Math.floor(Math.random() * ids.length)])) { did = true; break; } }
      else if (!Game.playCard(G, 'p', c.uid)) { did = true; break; }
    }
  }
  Game.endTurn(G, 'p');
}
// Ein Zug mit der KI-Logik für eine Seite (der Spieler-Bot nutzt sie mit eigenem Profil)
export function aiTurn(G, pid) {
  for (let n = 0; n < 30 && G.phase === 'play' && G.turn === pid; n++) {
    const a = Game.aiAction(G, pid);
    if (a.type === 'play') { if (Game.playCard(G, pid, a.uid, a.slot)) { Game.endTurn(G, pid); break; } }
    else if (a.type === 'release') { if (Game.release(G, pid)) Game.endTurn(G, pid); break; }
    else { Game.endTurn(G, pid); break; }
  }
}
export function play(G, maxGuard = 40000, smart = false) {
  let guard = 0;
  while (G.phase !== 'over' && guard++ < maxGuard) {
    if (G.phase === 'wave') { Game.step(G, 0.02); continue; }
    if (G.turn === 'e') { aiTurn(G, 'e'); continue; }
    if (smart && G.mode !== 'endless') aiTurn(G, 'p'); else botTurn(G);
    if (G.mode === 'endless' && G.waveNo > 120) break;
  }
  return G;
}
export const deckAt = star => DECK.map(id => (STARABLE.includes(baseOf(id)) ? starId(id, star) : id));

const CURVES = {
  'flach→steil [1,1.6,2.5,5,11]': [1, 1.6, 2.5, 5, 11],
  'mittel [1,2,3.5,7,15]': [1, 2, 3.5, 7, 15],
  '×2.5 [1,2.5,6.3,15.6,39]': [1, 2.5, 6.25, 15.6, 39],
  '×5 [1,5,25,125,625]': [1, 5, 25, 125, 625],
};
const N = +(process.argv[2] || 40);
if (process.argv[1]?.endsWith('balance.mjs')) {
  for (const [name, curve] of Object.entries(CURVES)) {
    setStarCurve(curve);
    const row = [];
    for (const [a, b] of [[1, 1], [2, 1], [3, 2], [4, 3], [5, 4], [3, 3], [5, 5]]) {
      let w = 0, rounds = 0;
      for (let g = 0; g < N; g++) {
        const G = play(Game.newGame(['kristall', 'zwilling', 'flanke'][g % 3], 'aldric', { diff: 'ritter', deck: deckAt(a), eDeck: deckAt(b) }));
        if (G.winner === 'p') w++; rounds += G.round;
      }
      row.push(`★${a} vs ★${b}: ${Math.round(w / N * 100)}% (${(rounds / N).toFixed(0)} R)`);
    }
    console.log(name + '\n  ' + row.join(' | '));
  }
}
