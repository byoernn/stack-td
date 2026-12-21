// Siegquote je Feldzug-Stufe zu festen Zeitpunkten der Sammlung: node scripts/tiers.mjs
const { runPlayer } = await import('./progress.mjs');
const Game = await import('../js/game.js');
const { play } = await import('./balance.mjs');
const { Meta } = await import('../js/meta.js');
const { DIFF_ORDER } = await import('../js/data.js');
const M = ['kristall', 'zwilling', 'flanke'], K = ['aldric', 'mira', 'vorn'], N = 40, P = 4;
console.log('Partien  Ø★  ' + DIFF_ORDER.map(d => d.slice(0, 8).padEnd(9)).join(''));
for (const at of [0, 25, 75, 150, 300]) {
  const sum = Object.fromEntries(DIFF_ORDER.map(d => [d, 0])); let st = 0;
  for (let p = 0; p < P; p++) {
    runPlayer(at); Meta.autoFill(true); const deck = Meta.playDeck();
    st += deck.reduce((a, id) => a + (+(/_s(\d)/.exec(id)?.[1] || 1)), 0) / deck.length;
    for (const diff of DIFF_ORDER) for (let g = 0; g < N; g++) if (play(Game.newGame(M[g % 3], K[g % 3], { diff, deck }), 40000).winner === 'p') sum[diff]++;
  }
  console.log(String(at).padStart(7) + '  ' + (st / P).toFixed(1) + ' ' + DIFF_ORDER.map(d => (Math.round(sum[d] / (N * P) * 100) + '%').padEnd(9)).join(''));
}
