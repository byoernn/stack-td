// Fortschritts-Simulation ohne Grafik: node scripts/progress.mjs [Spieler] [Partien]
// Ein Bot spielt den Feldzug (immer die schwerste noch offene Stufe, danach Albtraum),
// verdient Gold wie im Spiel, öffnet Booster, schmiedet alles Mögliche und baut sein Deck automatisch.
// Ausgabe: nach wie vielen Partien jede Stufe fällt, Siegquote je Phase und Endlos-Rekorde.
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const Game = await import('../js/game.js');
const { play } = await import('./balance.mjs');
const { ECON, DIFF_ORDER, STARABLE, MAX_STAR, starId } = await import('../js/data.js');
const { Meta } = await import('../js/meta.js');

const MAPS = ['kristall', 'zwilling', 'flanke'], KINGS = ['aldric', 'mira', 'vorn'];
export function forgeAll() {
  let did = true;
  while (did) { did = false; for (let s = 1; s < MAX_STAR; s++) for (const b of STARABLE) { const id = starId(b, s); while (!Meta.canForge(id)) { Meta.forge(id); did = true; } } }
}
export function runPlayer(games, opts = {}) {
  for (const k of Object.keys(mem)) delete mem[k];
  Meta.load(); Meta.s.storyDone = true; Meta.earn(620);   // Story-Belohnungen
  const res = { clears: {}, wins: [], endless: [], stars: [] };
  let best = 0, lost = false;
  for (let g = 1; g <= games; g++) {
    while (Meta.s.gold >= ECON.packPrice) Meta.openPack();
    forgeAll(); Meta.autoFill(true);
    if (g % 10 === 0) {
      const G = play(Game.newGame(MAPS[g % 3], KINGS[g % 3], { mode: 'endless', deck: Meta.playDeck() }), 400000);
      const w = Math.max(0, G.waveNo - 1); best = Math.max(best, w); res.endless.push(best);
      Meta.earn(w * ECON.perWave + Math.floor(w / 5) * ECON.perBoss);
    }
    // Abwechselnd: schwerste offene Stufe versuchen, nach einer Niederlage die schwerste besiegte Stufe für Gold spielen
    let open = DIFF_ORDER.find(d => !Meta.s.cleared.includes(d)) || DIFF_ORDER[DIFF_ORDER.length - 1];
    if (lost && Meta.s.cleared.length) open = DIFF_ORDER[Math.max(...Meta.s.cleared.map(d => DIFF_ORDER.indexOf(d)))];
    const G = play(Game.newGame(MAPS[g % 3], KINGS[g % 3], { diff: open, deck: Meta.playDeck() }), 40000, opts.smart);
    const i = DIFF_ORDER.indexOf(open), won = G.winner === 'p';
    res.wins.push([open, won]);
    lost = !won && !Meta.s.cleared.includes(open);
    if (won) { let gold = ECON.duelWin[i]; if (!Meta.s.cleared.includes(open)) { Meta.s.cleared.push(open); gold += ECON.firstClear; res.clears[open] = g; } Meta.earn(gold); }
    else Meta.earn(ECON.duelLoss);
    if (g % 25 === 0) res.stars.push(Meta.s.deck.reduce((a, id) => a + (+(/_s(\d)/.exec(id)?.[1] || 1)), 0) / Meta.s.deck.length);
  }
  return res;
}
if (process.argv[1]?.endsWith('progress.mjs')) {
  const P = +(process.argv[2] || 12), N = +(process.argv[3] || 400);
  const all = Array.from({ length: P }, () => runPlayer(N));
  const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : '–'; };
  for (const d of DIFF_ORDER) { const v = all.map(r => r.clears[d]); console.log(`${d.padEnd(11)} geschafft von ${v.filter(Boolean).length}/${P}, Median nach ${med(v)} Partien`); }
  for (const [a, b] of [[0, 50], [50, 100], [100, 150], [150, 200], [200, 300], [300, 400], [400, 600], [600, 800]]) {
    if (a >= N) break;
    const sl = all.flatMap(r => r.wins.slice(a, b)); const w = sl.filter(x => x[1]).length;
    const ds = {}; for (const [d] of sl) ds[d] = (ds[d] || 0) + 1;
    console.log(`Partie ${a + 1}-${b}: Siegquote ${Math.round(w / sl.length * 100)}%, Stufen ${Object.entries(ds).map(([d, n]) => d + ' ' + Math.round(n / sl.length * 100) + '%').join(', ')}`);
  }
  console.log('Endlos-Rekord (Median) alle 10 Partien:', all[0].endless.map((_, i) => med(all.map(r => r.endless[i]))).join(' '));
  console.log('Ø Sterne im Deck alle 25 Partien:', all[0].stars.map((_, i) => (all.reduce((a, r) => a + r.stars[i], 0) / P).toFixed(2)).join(' '));
}
