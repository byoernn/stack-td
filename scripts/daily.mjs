// Siegquote der KI-Testspielerin in der Tagesherausforderung über 28 Tage: node scripts/daily.mjs [Partien je Tag]
const Game = await import('../js/game.js');
const { play } = await import('./balance.mjs');
const D = await import('../js/daily.js');
const { DIFFS } = await import('../js/data.js');
const N = +(process.argv[2] || 20), by = {};
for (let i = 0; i < 28; i++) {
  const c = D.challenge(D.today(new Date(2027, 0, 1 + i)));
  let w = 0;
  for (let g = 0; g < N; g++) { const o = D.gameOpts(c, DIFFS[c.diff].kingHp); delete o.seed; if (play(Game.newGame(c.map, c.king, o), 40000).winner === 'p') w++; }
  const k = `${c.diff}/${c.rule.id}`; (by[k] ||= []).push(w / N);
  console.log(c.date, c.map.padEnd(9), c.diff.padEnd(11), c.rule.id.padEnd(9), Math.round(w / N * 100) + '%');
}
console.log(Object.entries(by).map(([k, v]) => `${k}: ${Math.round(v.reduce((a, b) => a + b) / v.length * 100)}%`).join('\n'));
