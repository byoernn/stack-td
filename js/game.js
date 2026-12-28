// Spiellogik ohne Grafik. Der Zustand G ist reines JSON (speicherbar).
import { CARDS, KINGS, MAPS, DECK, MASTER_DECK, RULES, DIFFS, HORDE, AI_STARS, STARABLE, baseOf, starOf, starId, starMul } from './data.js';
import { t } from './i18n.js';

const other = pid => (pid === 'p' ? 'e' : 'p');
// Zufall: normal Math.random. Mit opts.seed (Tagesherausforderung) ist das Mischen beim Start reproduzierbar.
let rand = Math.random;
const rnd = n => Math.floor(rand() * n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- Wege ----------
const laneCache = {};
export function lanes(mapId) {
  if (laneCache[mapId]) return laneCache[mapId];
  return (laneCache[mapId] = MAPS[mapId].lanes.map(pts => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1] };
  }));
}
// Position auf einem Weg. Angreifer 'e' läuft von oben nach unten, 'p' umgekehrt.
export function lanePos(mapId, li, d, attacker) {
  const L = lanes(mapId)[li];
  let s = attacker === 'e' ? d : L.len - d;
  s = Math.max(0, Math.min(L.len, s));
  let i = 1;
  while (i < L.cum.length - 1 && L.cum[i] < s) i++;
  const a = L.pts[i - 1], b = L.pts[i], seg = L.cum[i] - L.cum[i - 1] || 1, t = (s - L.cum[i - 1]) / seg;
  const dx = b[0] - a[0], dz = b[1] - a[1], dir = attacker === 'e' ? 1 : -1;
  return { x: a[0] + dx * t, z: a[1] + dz * t, dx: dx * dir, dz: dz * dir };
}

// Turmwerte nach Stufe (gestapelt) und Sternen (Seltenheit der Karte)
export function towerStats(kind, level, star = 1) {
  const c = CARDS[baseOf(kind)], l = level - 1, m = starMul(star);
  return { ...c, star, dmg: Math.round(c.dmg * (1 + 0.7 * l) * m * 10) / 10, range: c.range + 0.15 * l + 0.05 * (star - 1), rate: c.rate * (1 + 0.15 * l),
    poison: c.poison ? c.poison * (1 + 0.7 * l) * m : 0 };
}

// Hebt n Monster/Türme eines Decks auf die angegebene Sternstufe (für KI-Decks)
export function starUp(deck, n, star) {
  const idx = deck.map((id, i) => [id, i]).filter(([id]) => STARABLE.includes(baseOf(id)) && starOf(id) < star).map(([, i]) => i);
  shuffle(idx);
  for (const i of idx.slice(0, n)) deck[i] = starId(baseOf(deck[i]), star);
  return deck;
}

// ---------- Aufbau ----------
function mkPlayer(G, id, king, cards) {
  const deck = shuffle([...(cards && cards.length ? cards : DECK)]);
  deck.splice(RULES.handStart + rnd(5), 0, 'king'); // Königskarte kommt in den ersten Zügen
  return { id, king, hp: RULES.kingHp, energy: 0, turns: 0, deck, hand: [], stack: [], discard: [], charged: false };
}

// opts: { mode: 'duel' | 'endless', diff: Schlüssel aus DIFFS, deck: Spielerdeck, eDeck: KI-Deck,
//         rig: { p: [...], e: [...] } (feste erste Karten), stackMax, maxLevel, eHp, pHp,
//         waves (Endlos: nach so vielen Wellen gewonnen), surgeFrom und surgeStep (Ansturm: ab welcher Runde, Zuschlag je Runde),
//         eTowers (höchstens so viele Türme für den Gegner, 0 = keine Grenze), story: Kapitelnummer }
export function newGame(mapId, kingId, opts = {}) {
  if (opts.seed != null) { let a = opts.seed >>> 0; rand = () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  try { return setup(mapId, kingId, opts); } finally { rand = Math.random; }
}
function setup(mapId, kingId, opts) {
  const map = MAPS[mapId], mode = opts.mode || 'duel', diff = opts.diff || 'ritter';
  const others = Object.keys(KINGS).filter(k => k !== kingId);
  const G = { mapId, mode, diff, nextUid: 1, turn: 'p', phase: 'play', round: 0, winner: null, speed: 2, log: [], fx: [], wave: null, slots: [], waveNo: 0, nextWave: null, tutorial: !!opts.tutorial, story: opts.story ?? null, daily: opts.daily || null,
    stackMax: opts.stackMax || RULES.stackMax, maxLevel: opts.maxLevel || RULES.maxLevel, waveLimit: opts.waves || 0, hordeStars: opts.hordeStars ?? true,
    surgeFrom: opts.surgeFrom || RULES.surgeFrom, surgeStep: opts.surgeStep || RULES.surgeStep, eTowers: opts.eTowers || 0 };
  const last = map.rows.length - 1;
  map.rows.forEach((n, r) => {
    if (r === 0 || r === last) return;
    // Im Endlosmodus gehört das ganze Feld dir
    for (let i = 0; i < n; i++) G.slots.push({ id: `s${r}_${i}`, r, x: i - (n - 1) / 2, z: r - 2.5, side: mode === 'endless' || r >= last / 2 ? 'p' : 'e', tower: null });
  });
  // KI-Deck: je nach Stufe mit höheren Sternen
  let eDeck = opts.eDeck ? [...opts.eDeck] : [...(DIFFS[diff]?.master ? MASTER_DECK : DECK)];
  if (mode === 'duel' && !opts.eDeck) for (const [n, star] of AI_STARS[diff] || []) starUp(eDeck, n, star);
  G.players = { p: mkPlayer(G, 'p', kingId, opts.deck), e: mkPlayer(G, 'e', opts.eKing || others[rnd(others.length)], eDeck) };
  if (opts.noKing) for (const P of Object.values(G.players)) P.deck = P.deck.filter(id => id !== 'king');
  if (mode === 'duel') G.players.e.hp = opts.eHp || DIFFS[diff].kingHp;
  if (mode === 'endless') G.players.p.hp = 30;
  if (opts.pHp) G.players.p.hp = opts.pHp;
  G.maxHp = { p: G.players.p.hp, e: G.players.e.hp };
  for (const pid of ['p', 'e']) if (opts.rig?.[pid]) { const P = G.players[pid]; for (const id of opts.rig[pid]) { const i = P.deck.indexOf(id); if (i >= 0) P.deck.splice(i, 1); } P.deck.unshift(...opts.rig[pid]); }
  for (const pid of ['p', 'e']) draw(G, pid, RULES.handStart);
  if (mode === 'endless') log(G, t('Endlose Belagerung auf „{map}“. Halte so viele Wellen wie möglich!', { map: map.name }));
  else log(G, t('Kampf auf „{map}“: {a} gegen {b} ({diff}).', { map: map.name, a: KINGS[kingId].name, b: KINGS[G.players.e.king].name, diff: DIFFS[diff].name }));
  startTurn(G, 'p');
  return G;
}

export function log(G, msg, kind = '') { G.log.push({ msg, kind }); if (G.log.length > 60) G.log.shift(); }
function fx(G, e) { G.fx.push(e); if (G.fx.length > 200) G.fx.shift(); }
const who = pid => (pid === 'p' ? t('Du') : t('Gegner'));

function draw(G, pid, n = 1) {
  const P = G.players[pid];
  for (let k = 0; k < n; k++) {
    if (!P.deck.length) { P.deck = shuffle(P.discard); P.discard = []; if (!P.deck.length) return; }
    const id = P.deck.shift();
    if (P.hand.length >= RULES.handMax) { P.discard.push(id); continue; }
    P.hand.push({ uid: G.nextUid++, id });
  }
}

// ---------- Züge ----------
/** Ansturm im Duell: Zuschlag auf Leben und Angriff jeder Welle in Runde `round`. 0 = noch keiner. */
export function surge(G, round = G.round) {
  if (G.mode !== 'duel') return 0;
  // Partien aus Version 1.6.0 und älter haben die Felder nicht
  return Math.max(0, round - (G.surgeFrom || RULES.surgeFrom) + 1) * (G.surgeStep || RULES.surgeStep);
}

export function startTurn(G, pid) {
  const P = G.players[pid], D = DIFFS[G.diff] || DIFFS.ritter;
  G.turn = pid;
  if (pid === 'p') G.round++;
  P.turns++;
  if (G.mode === 'endless') {
    P.energy = Math.min(RULES.energyBase + P.turns, 9);
    draw(G, pid, P.turns === 1 ? 0 : 2);
    G.nextWave = composeWave(G.waveNo + 1, MAPS[G.mapId].horde);
    return;
  }
  const bonus = pid === 'e' ? D.energy : 0;
  P.energy = Math.max(1, Math.min(RULES.energyBase + P.turns + bonus, RULES.energyCap + Math.max(0, bonus)));
  draw(G, pid, pid === 'e' ? Math.floor(D.draw) + (Math.random() < D.draw % 1 ? 1 : 0) : 1);
  if (pid === 'p' && surge(G) > 0 && !surge(G, G.round - 1)) log(G, t('Der Ansturm beginnt: Ab jetzt werden alle Wellen jede Runde stärker.'), 'big');
  if (G.round >= RULES.tiredFrom) {
    const dmg = Math.min(5, G.round - RULES.tiredFrom + 1);
    P.hp = Math.max(0, P.hp - dmg);
    log(G, pid === 'p' ? t('Belagerungsmüdigkeit: deine Burg verliert {n} Leben.', { n: dmg }) : t('Belagerungsmüdigkeit: gegnerische Burg verliert {n} Leben.', { n: dmg }));
    fx(G, { t: 'kinghit', pid, dmg });
    if (P.hp <= 0 && !G.winner) { G.winner = other(pid); G.phase = 'over'; log(G, pid === 'p' ? t('Niederlage. Deine Burg ist erschöpft.') : t('Sieg! Die gegnerische Burg ist erschöpft.'), 'big'); return; }
  }
  if (P.charged) {
    if (P.stack.length === G.stackMax) {
      log(G, t('{who}: voll geladener Stack wird ausgelöst!', { who: who(pid) }), 'big');
      releaseStack(G, pid, true);
    } else P.charged = false;
  }
}

// ---------- Endlosmodus ----------
export function composeWave(n, factor = 1) {
  let budget = (2 + n * 1.5 + Math.max(0, n - 10) * 0.6) * factor;
  const pool = HORDE.filter(h => h[1] <= n), kinds = [];
  while (budget >= 1) {
    const ok = pool.filter(h => h[2] <= budget);
    if (!ok.length) break;
    // spätere Wellen bevorzugen teurere Monster
    const w = ok.map(h => 1 + h[2] * Math.min(1, n / 10));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while (r > w[i]) r -= w[i++];
    kinds.push(ok[i][0]); budget -= ok[i][2];
  }
  return { n, kinds, boss: n % 5 === 0, hpMul: 1 + 0.06 * (n - 1) + 0.003 * (n - 1) ** 2 };
}

function spawnHorde(G) {
  const P = G.players.p, NW = G.nextWave || composeWave(G.waveNo + 1, MAPS[G.mapId].horde);
  G.waveNo = NW.n;
  const m = { hpMul: NW.hpMul, spd: 1, towerRate: 1, towerDmg: 1, burn: 0, hpCut: 1 };
  // Zauber und Königskarte im Stack wirken jetzt als Verteidigung und werden verbraucht
  const used = P.stack.filter(c => CARDS[c.id].type !== 'monster');
  P.stack = P.stack.filter(c => CARDS[c.id].type === 'monster');
  for (const c of used) {
    if (CARDS[c.id].type === 'spell') fx(G, { t: 'spell', id: c.id, pid: 'p', defend: true });
    if (c.id === 'rage') m.towerDmg *= 1.4;
    if (c.id === 'haste') m.towerRate *= 1.35;
    if (c.id === 'frost') m.spd *= 0.7;
    if (c.id === 'fog') m.spd *= 0.85, m.towerRangeP = 1.2;
    if (c.id === 'curse') m.armorCut = (m.armorCut || 0) + 1;
    if (c.id === 'fireball') m.burn += 5;
    if (c.id === 'lightning') m.stun = (m.stun || 0) + 2.5;
    if (c.id === 'shield') { P.hp += 4; log(G, t('Schutzrune: Burg +4 Leben.')); }
    if (c.id === 'king') {
      const k = KINGS[P.king];
      log(G, t('{king}: {special} zur Verteidigung!', { king: k.name, special: k.special }), 'big');
      fx(G, { t: 'royal', pid: 'p', king: P.king });
      if (P.king === 'aldric') m.towerDmg *= 1.5;
      if (P.king === 'mira') m.hpCut = 0.65;
      if (P.king === 'vorn') for (let i = 0; i < 3 && P.stack.length < G.stackMax; i++) P.stack.push({ uid: G.nextUid++, id: 'skeleton', hp: 9, summoned: true });
      if (P.king === 'ysolde') { P.hp += 6; m.towerRate *= 1.25; }
    }
    P.discard.push(c.id);
  }
  if (m.stun) log(G, t('Kettenblitz: Die Horde ist zu Beginn gelähmt.'));
  if (used.length) log(G, t('Verteidigungszauber: {list}.', { list: used.map(c => CARDS[c.id].name).join(', ') }));
  const nLanes = lanes(G.mapId).length, gap = Math.max(0.28, 0.62 - NW.n * 0.012);
  const units = [];
  // Späte Wellen bringen Monster mit Sternen
  const hordeStar = () => {
    if (!G.hordeStars) return 1;
    const n = NW.n, r = Math.random(), c = x => Math.max(0, Math.min(1, x));
    if (r < c((n - 60) / 40) * 0.6) return 5;
    if (r < c((n - 40) / 30) * 0.6) return 4;
    if (r < c((n - 25) / 25) * 0.6) return 3;
    if (r < c((n - 12) / 20) * 0.6) return 2;
    return 1;
  };
  const add = (kind, hpMul, boss) => {
    const d = CARDS[kind], star = boss ? 1 : hordeStar(), sm = starMul(star);
    const hp = Math.max(1, Math.round(d.hp * hpMul * sm * m.hpCut) - m.burn);
    units.push({ uid: G.nextUid++, kind, lane: units.length % nLanes, d: 0, state: 'wait', spawn: units.length * gap, hp, maxHp: Math.max(hp, 1),
      star, atk: Math.round(d.atk * sm) + Math.floor(NW.n / 6) + (boss ? 6 : 0), spd: d.spd * m.spd * (boss ? 0.8 : 1), armor: Math.max(0, (d.armor || 0) + (NW.n >= 12 ? 1 : 0) + (boss ? 2 : 0) - (m.armorCut || 0)), unslow: !!d.unslow, fly: !!d.fly, slow: 0, x: 0, z: 0, boss: !!boss,
      heal: (d.heal || 0) * NW.hpMul, stun: m.stun || 0, dodge: d.dodge || 0 });
  };
  for (const k of NW.kinds) for (let i = 0; i < (CARDS[k].count || 1); i++) add(k, NW.hpMul);
  if (NW.boss) add('troll', NW.hpMul * 3.2, true);
  G.wave = { attacker: 'e', defender: 'p', units, t: 0, shots: [], towerRate: m.towerRate, towerRange: m.towerRangeP || 1, towerDmg: m.towerDmg, full: NW.boss, royal: false, endsTurn: false, leaks: 0, horde: true };
  G.phase = 'wave';
  log(G, NW.boss ? t('Welle {n} – Kriegsherr der Horde!: {m} Monster.', { n: NW.n, m: units.length }) : t('Welle {n}: {m} Monster.', { n: NW.n, m: units.length }), NW.boss ? 'big' : '');
  fx(G, { t: 'release', pid: 'e', full: NW.boss });
}

export function canPlay(G, pid, uid, slotId) {
  if (G.phase !== 'play' || G.turn !== pid) return t('Nicht dein Zug.');
  const P = G.players[pid];
  const card = P.hand.find(c => c.uid === uid);
  if (!card) return t('Karte nicht auf der Hand.');
  const def = CARDS[card.id];
  if (def.cost > P.energy) return t('Zu wenig Glut.');
  if (def.type === 'tower') {
    const s = G.slots.find(s => s.id === slotId);
    if (!s) return t('Wähle einen Turmplatz.');
    if (s.side !== pid) return t('Nur auf deiner Feldseite.');
    if (!s.tower && towersFull(G, pid)) return t('Kein weiterer Turm erlaubt.');
    if (s.tower && s.tower.kind !== baseOf(card.id)) return t('Dort steht ein anderer Turm.');
    if (s.tower && s.tower.level >= G.maxLevel) return G.maxLevel === 1 ? t('Türme stapeln kannst du noch nicht.') : t('Turm hat schon die Höchststufe ({n}).', { n: G.maxLevel });
    return '';
  }
  if (P.charged) return t('Stack ist voll geladen.');
  if (P.stack.length >= G.stackMax) return t('Stack ist voll ({n}).', { n: G.stackMax });
  return '';
}

// Grenze für neue Türme des Gegners (Lernkapitel); vorhandene darf er weiter stapeln
const towersFull = (G, pid) => pid === 'e' && G.eTowers > 0 && G.slots.filter(s => s.side === 'e' && s.tower).length >= G.eTowers;

export function validSlots(G, pid, kind) {
  const b = baseOf(kind), full = towersFull(G, pid);
  return G.slots.filter(s => s.side === pid && (s.tower ? s.tower.kind === b && s.tower.level < G.maxLevel : !full)).map(s => s.id);
}

export function playCard(G, pid, uid, slotId) {
  const err = canPlay(G, pid, uid, slotId);
  if (err) return err;
  const P = G.players[pid];
  const idx = P.hand.findIndex(c => c.uid === uid);
  const card = P.hand.splice(idx, 1)[0];
  const def = CARDS[card.id];
  P.energy -= def.cost;
  if (def.type === 'tower') {
    const s = G.slots.find(s => s.id === slotId);
    const star = starOf(card.id);
    // Gestapelt: Stufe +1; die Sterne des Turms richten sich nach der besten Karte im Stapel
    if (s.tower) { s.tower.level++; s.tower.star = Math.max(s.tower.star || 1, star); log(G, t('{who}: {card} auf Stufe {n}.', { who: who(pid), card: def.name, n: s.tower.level }), pid); }
    else { s.tower = { kind: baseOf(card.id), level: 1, star, cd: 0, ax: 0, az: 0 }; log(G, t('{who}: {card} gebaut.', { who: who(pid), card: def.name + (star > 1 ? ' ' + '★'.repeat(star) : '') }), pid); }
    P.discard.push(card.id);
    fx(G, { t: 'build', x: s.x, z: s.z, level: s.tower.level, pid });
  } else {
    P.stack.push({ uid: card.uid, id: card.id, hp: def.type === 'monster' ? def.hp * (def.count || 1) : 0 });
    log(G, t('{who}: {card} in den Stack ({n}/{max}).', { who: who(pid), card: def.name, n: P.stack.length, max: G.stackMax }), pid);
    fx(G, { t: 'card', pid, type: def.type });
  }
  return '';
}

/** Glut für den Abriss: Anteil der Kosten aller gestapelten Karten, ohne Aufschlag für Sterne. */
export const sellValue = tower => Math.floor(CARDS[tower.kind].cost * tower.level * RULES.sellBack);

/** Reißt einen eigenen Turm ab. Gibt '' oder den Grund zurück, warum es nicht geht. Die Glut verfällt am Zugende. */
export function sellTower(G, pid, slotId) {
  if (G.phase !== 'play' || G.turn !== pid) return t('Nicht dein Zug.');
  const s = G.slots.find(s => s.id === slotId);
  if (!s?.tower || s.side !== pid) return t('Dort steht kein eigener Turm.');
  const n = sellValue(s.tower);
  G.players[pid].energy += n;
  log(G, t('{who}: {card} abgerissen, {n} Glut zurück.', { who: who(pid), card: CARDS[s.tower.kind].name, n }), pid);
  fx(G, { t: 'boom', x: s.x, z: s.z, big: true });
  s.tower = null;
  return '';
}

export function release(G, pid) {
  if (G.phase !== 'play' || G.turn !== pid) return t('Nicht dein Zug.');
  if (G.mode === 'endless') return t('Im Endlosmodus verteidigt dein Stack die Burg.');
  const P = G.players[pid];
  if (!P.stack.length) return t('Stack ist leer.');
  if (P.charged) return t('Stack ist schon voll geladen.');
  if (P.stack.length === G.stackMax) return t('Voller Stack: beende den Zug, um ihn zu laden.');
  log(G, t('{who}: Stack ausgelöst ({n} Karten, ohne Bonus).', { who: who(pid), n: P.stack.length }), pid);
  releaseStack(G, pid, false);
  G.wave.endsTurn = true;
  return '';
}

export function endTurn(G, pid) {
  if (G.phase !== 'play' || G.turn !== pid) return t('Nicht dein Zug.');
  if (G.mode === 'endless') { spawnHorde(G); return ''; }
  const P = G.players[pid];
  if (P.stack.length === G.stackMax && !P.charged) {
    P.charged = true;
    log(G, pid === 'p' ? t('Du: Stack voll geladen! Der Gegner hat einen Zug zur Verteidigung.') : t('Gegner: Stack voll geladen! Du hast einen Zug zur Verteidigung.'), 'big');
    fx(G, { t: 'charged', pid });
  }
  startTurn(G, other(pid));
  return '';
}

function downgrade(G, s, why) {
  if (!s || !s.tower) return;
  const name = CARDS[s.tower.kind].name;
  s.tower.level--;
  fx(G, { t: 'boom', x: s.x, z: s.z, big: true });
  if (s.tower.level <= 0) { s.tower = null; log(G, t('{why}: {name} zerstört.', { why, name }), 'big'); }
  else log(G, t('{why}: {name} fällt auf Stufe {n}.', { why, name, n: s.tower.level }));
}

function releaseStack(G, pid, full) {
  const P = G.players[pid], O = G.players[other(pid)];
  const cards = P.stack.splice(0);
  P.charged = false;
  const royal = full && cards.some(c => c.id === 'king');
  const push = (full ? RULES.fullBonus : 1) * (1 + surge(G));
  const m = { atk: 0, atkMul: push, hpMul: push, armor: 0, spd: 1, towerRate: 1, extra: 0 };
  const enemyTowers = () => G.slots.filter(s => s.side === O.id && s.tower);
  for (const c of cards) {
    if (CARDS[c.id].type === 'spell') fx(G, { t: 'spell', id: c.id, pid });
    if (c.id === 'rage') m.atk += 2;
    if (c.id === 'shield') { m.hpMul *= 1.4; m.armor += 1; }
    if (c.id === 'haste') m.spd *= 1.35;
    if (c.id === 'frost') m.towerRate *= 0.5;
    if (c.id === 'fog') m.towerRange = (m.towerRange || 1) * 0.5;
    if (c.id === 'curse') m.towerDmg = (m.towerDmg || 1) * 0.6;
    if (c.id === 'lightning') { m.stun = 3.5; enemyTowers().forEach(s => fx(G, { t: 'zap', x: s.x, z: s.z })); }
    if (c.id === 'fireball') {
      const t = enemyTowers().sort((a, b) => b.tower.level * CARDS[b.tower.kind].cost - a.tower.level * CARDS[a.tower.kind].cost)[0];
      if (t) downgrade(G, t, CARDS.fireball.name);
    }
  }
  if (royal) {
    const k = KINGS[P.king];
    log(G, t('{king}: {special}!', { king: k.name, special: k.special }), 'big');
    fx(G, { t: 'royal', pid, king: P.king });
    if (P.king === 'aldric') m.atkMul *= 2;
    if (P.king === 'mira') enemyTowers().forEach(s => downgrade(G, s, KINGS.mira.special));
    if (P.king === 'vorn') m.extra = 6;
    if (P.king === 'ysolde') { m.armor += 3; m.hpMul *= 1.5; P.hp += 4; }
  }
  const units = [];
  const nLanes = lanes(G.mapId).length;
  const add = (kind, scale) => {
    const d = CARDS[kind];
    units.push({
      uid: G.nextUid++, kind, lane: units.length % nLanes, d: 0, state: 'wait', spawn: units.length * RULES.spawnGap,
      hp: Math.max(1, Math.round(d.hp * m.hpMul * scale)), maxHp: Math.max(1, Math.round(d.hp * m.hpMul)),
      atk: Math.round((d.atk + m.atk) * m.atkMul), spd: d.spd * m.spd, armor: (d.armor || 0) + m.armor, fly: !!d.fly, slow: 0, x: 0, z: 0,
      kind: baseOf(kind), star: starOf(kind), heal: d.heal || 0, dodge: d.dodge || 0, unslow: !!d.unslow,
    });
  };
  for (const c of cards) {
    const d = CARDS[c.id];
    if (d.type !== 'monster') continue;
    const n = d.count || 1, scale = c.hp / (d.hp * n); // angeschlagene Verteidiger bleiben angeschlagen
    for (let i = 0; i < n; i++) add(c.id, scale);
  }
  for (let i = 0; i < m.extra; i++) add('skeleton', 1);
  P.discard.push(...cards.map(c => c.id));
  G.wave = { attacker: pid, defender: O.id, units, t: 0, shots: [], towerRate: m.towerRate, towerRange: m.towerRange || 1, towerDmg: m.towerDmg || 1, full, royal, endsTurn: false, stun: m.stun || 0 };
  G.phase = 'wave';
  fx(G, { t: 'release', pid, full });
}

// ---------- Welle simulieren ----------
export function step(G, dt) {
  const W = G.wave;
  if (!W) return;
  W.t += dt;
  for (const u of W.units) {
    if (u.state === 'wait' && W.t >= u.spawn) u.state = 'walk';
    if (u.state !== 'walk') continue;
    u.slow = Math.max(0, u.slow - dt);
    if (u.poison > 0) {
      const v = Math.min(u.poison, dt) * u.pdps;
      u.poison -= dt; u.hp -= v; u.pacc = (u.pacc || 0) + v;
      if (u.pacc >= 1 || u.poison <= 0) { if (u.pacc >= 0.1) fx(G, { t: 'dmg', x: u.x, z: u.z, v: Math.round(u.pacc * 10) / 10, fly: u.fly, poison: true }); u.pacc = 0; }
      if (u.hp <= 0) { u.state = 'dead'; fx(G, { t: 'die', x: u.x, z: u.z, fly: u.fly }); continue; }
    }
    if (u.heal) {
      u.hcd = (u.hcd || 0) - dt;
      if (u.hcd <= 0) {
        u.hcd = 1;
        let any = false;
        for (const o of W.units) if (o.state === 'walk' && o.hp < o.maxHp && Math.hypot(o.x - u.x, o.z - u.z) <= 0.9) { o.hp = Math.min(o.maxHp, o.hp + u.heal); any = true; }
        if (any) fx(G, { t: 'heal', x: u.x, z: u.z });
      }
    }
    if (u.stun > 0) { u.stun -= dt; if (!u.x && !u.z) { const p = lanePos(G.mapId, u.lane, u.d, W.attacker); u.x = p.x; u.z = p.z; } continue; }
    u.d += u.spd * (u.slow > 0 ? 0.55 : 1) * dt;
    const p = lanePos(G.mapId, u.lane, u.d, W.attacker);
    u.x = p.x; u.z = p.z; u.dx = p.dx; u.dz = p.dz;
    if (u.d >= lanes(G.mapId)[u.lane].len) arrive(G, u);
  }
  for (const s of G.slots) {
    const t = s.tower;
    if (!t || s.side !== W.defender || W.t < (W.stun || 0)) continue;
    const st = towerStats(t.kind, t.level, t.star || 1);
    t.cd = Math.max(0, t.cd - dt * W.towerRate);
    if (t.cd > 0) continue;
    let best = null;
    for (const u of W.units) {
      if (u.state !== 'walk' || (u.fly && !st.air)) continue;
      if (Math.hypot(u.x - s.x, u.z - s.z) > st.range * (W.towerRange || 1)) continue;
      if (!best || u.d > best.d) best = u;
    }
    if (!best) continue;
    t.cd = 1 / st.rate;
    t.ax = best.x; t.az = best.z;
    fx(G, { t: 'shot', kind: t.kind, x: s.x, z: s.z });
    W.shots.push({ id: G.nextUid++, kind: t.kind, x: s.x, z: s.z, y: 0.9, target: best.uid, tx: best.x, tz: best.z, dmg: st.dmg * (W.towerDmg || 1), splash: st.splash || 0, slow: st.slow || 0, pierce: !!st.pierce, heavy: st.heavy || 0, poison: st.poison ? st.poison * (W.towerDmg || 1) : 0 });
  }
  for (const sh of W.shots) {
    const u = W.units.find(u => u.uid === sh.target);
    if (u && u.state === 'walk') { sh.tx = u.x; sh.tz = u.z; }
    const dx = sh.tx - sh.x, dz = sh.tz - sh.z, dist = Math.hypot(dx, dz), v = 7 * dt;
    if (dist <= v) { sh.done = true; hit(G, sh, u); }
    else { sh.x += dx / dist * v; sh.z += dz / dist * v; }
  }
  W.shots = W.shots.filter(s => !s.done);
  if (W.units.every(u => u.state === 'dead' || u.state === 'done') && !W.shots.length) endWave(G);
}

function damage(G, u, dmg, pierce) {
  if (u.state !== 'walk') return;
  const v = pierce ? dmg : Math.max(1, dmg - u.armor);
  u.hp -= v;
  fx(G, { t: 'dmg', x: u.x, z: u.z, v: Math.round(v * 10) / 10, fly: u.fly });
  if (u.hp <= 0) { u.state = 'dead'; fx(G, { t: 'die', x: u.x, z: u.z, fly: u.fly }); }
}

function hit(G, sh, u) {
  const W = G.wave;
  if (sh.splash) {
    fx(G, { t: 'boom', x: sh.tx, z: sh.tz });
    for (const o of W.units) if (o.state === 'walk' && !o.fly && Math.hypot(o.x - sh.tx, o.z - sh.tz) <= sh.splash) damage(G, o, sh.dmg, sh.pierce);
    return;
  }
  if (!u || u.state !== 'walk') return;
  // Spukgeist: weicht Einzelschüssen aus
  if (u.dodge && Math.random() < u.dodge) { fx(G, { t: 'miss', x: u.x, z: u.z, fly: u.fly }); return; }
  if (sh.slow && !u.unslow) u.slow = sh.slow;
  if (sh.poison) { u.pdps = u.poison > 0 ? Math.max(u.pdps, sh.poison) : sh.poison; u.poison = 3; }
  fx(G, { t: 'hit', x: u.x, z: u.z, kind: sh.kind });
  damage(G, u, sh.heavy && u.armor > 0 ? sh.dmg * sh.heavy : sh.dmg, sh.pierce);
}

// Monster erreicht den König: zuerst blockt der Stack des Verteidigers (oberste Monsterkarte zuerst)
function arrive(G, u) {
  const W = G.wave, O = G.players[W.defender];
  u.state = 'done';
  let hp = u.hp;
  for (let i = O.stack.length - 1; i >= 0 && hp > 0; i--) {
    const c = O.stack[i], d = CARDS[c.id];
    if (d.type !== 'monster') continue;
    const datk = d.atk * (d.count || 1);
    const rU = Math.ceil(hp / datk), rD = Math.ceil(c.hp / Math.max(1, u.atk));
    fx(G, { t: 'clash', pid: O.id });
    if (rD < rU) hp -= datk * rD, c.hp = 0;
    else { c.hp -= u.atk * rU; hp = 0; }
    if (c.hp <= 0) {
      O.stack.splice(i, 1); if (!c.summoned) O.discard.push(c.id);
      log(G, O.id === 'p' ? t('{card} in deinem Stack fällt bei der Verteidigung.', { card: d.name }) : t('{card} im gegnerischen Stack fällt bei der Verteidigung.', { card: d.name }));
      if (O.charged) { O.charged = false; log(G, O.id === 'p' ? t('Deine Ladung ist gebrochen!') : t('Gegnerische Ladung gebrochen!'), 'big'); }
    }
  }
  if (hp > 0) {
    W.leaks = (W.leaks || 0) + 1;
    O.hp = Math.max(0, O.hp - u.atk);
    fx(G, { t: 'kinghit', pid: O.id, dmg: u.atk });
    if (O.hp <= 0 && !G.winner) { G.winner = W.attacker; log(G, W.attacker === 'p' ? t('Sieg! Der gegnerische König ist gefallen.') : t('Niederlage. Dein König ist gefallen.'), 'big'); }
  }
}

function endWave(G) {
  const W = G.wave;
  const killed = W.units.filter(u => u.state === 'dead').length;
  if (W.units.length) log(G, t('Welle vorbei: {k} von {n} Monstern besiegt.', { k: killed, n: W.units.length }));
  G.wave = null;
  for (const s of G.slots) if (s.tower) s.tower.cd = 0;
  if (G.winner) { G.phase = 'over'; return; }
  G.phase = 'play';
  if (W.horde) {
    if (G.waveLimit && G.waveNo >= G.waveLimit) { G.winner = 'p'; G.phase = 'over'; log(G, t('Alle {n} Wellen gehalten!', { n: G.waveLimit }), 'big'); return; }
    if (!W.leaks) { log(G, t('Welle {n} ohne Verluste gehalten! Bonuskarte.', { n: G.waveNo }), 'big'); draw(G, 'p', 1); }
    else log(G, t('Welle {n} überstanden.', { n: G.waveNo }), 'big');
    startTurn(G, 'p');
    return;
  }
  if (W.endsTurn) endTurn(G, W.attacker);
}

// ---------- Gegner-KI ----------
function coverage(G, s, range) {
  let n = 0;
  lanes(G.mapId).forEach((L, li) => {
    for (let d = 0; d < L.len; d += 0.1) { const p = lanePos(G.mapId, li, d, 'e'); if (Math.hypot(p.x - s.x, p.z - s.z) <= range) n++; }
  });
  return n;
}

// pid: wer zieht (Standard: KI). Für den Spieler-Bot der Balance-Tests gibt es ein eigenes Profil.
const BOT = { lazy: 0, smart: true };
export function aiAction(G, pid = 'e') {
  const opp = other(pid), me = G.players[pid], op = G.players[opp];
  const hand = me.hand.filter(c => !canPlay(G, pid, c.uid, CARDS[c.id].type === 'tower' ? validSlots(G, pid, c.id)[0] : undefined));
  const monstersIn = st => st.filter(c => CARDS[c.id].type === 'monster').length;
  const threat = monstersIn(op.stack) >= 3 || op.charged;
  const myTowers = G.slots.filter(s => s.side === pid && s.tower).length;
  const D = pid === 'e' ? DIFFS[G.diff] || DIFFS.ritter : BOT;
  if (D.lazy && Math.random() < D.lazy) return { type: 'end' };
  // Starke Gegner kontern einen geladenen Stack mit einem eigenen Angriff
  if (D.smart && op.charged && monstersIn(me.stack) >= 2 && !me.charged && me.stack.length < G.stackMax) return { type: 'release' };
  const mySlots = G.slots.filter(s => s.side === pid).length;
  const towers = hand.filter(c => CARDS[c.id].type === 'tower').sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
  const placeTower = c => {
    const r = CARDS[c.id].range;
    const best = validSlots(G, pid, c.id).map(id => G.slots.find(s => s.id === id))
      .map(s => ({ s, score: coverage(G, s, r) * (s.tower ? 1.6 : 1) }))
      .sort((a, b) => b.score - a.score)[0];
    return best && { type: 'play', uid: c.uid, slot: best.s.id };
  };

  // Bei Gefahr (oder ohne Verteidigung) zuerst Türme
  if (towers.length && (threat || myTowers < 2 || (myTowers < mySlots / 3 && Math.random() < 0.2))) {
    const a = placeTower(towers[0]);
    if (a) return a;
  }
  if (!me.charged) {
    const king = hand.find(c => c.id === 'king');
    if (king && me.stack.length >= 2) return { type: 'play', uid: king.uid };
    const mons = hand.filter(c => CARDS[c.id].type === 'monster').sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
    if (mons.length) return { type: 'play', uid: mons[0].uid };
    const spell = hand.find(c => CARDS[c.id].type === 'spell' && (c.id === 'fireball' || monstersIn(me.stack) >= 2));
    if (spell) return { type: 'play', uid: spell.uid };
  }
  for (const c of towers) { const a = placeTower(c); if (a) return a; }
  // Früh auslösen, wenn der Spieler keine Türme hat
  const opTowers = G.slots.filter(s => s.side === opp && s.tower).length;
  if (!me.charged && me.stack.length >= Math.min(3, G.stackMax - 1) && me.stack.length < G.stackMax && monstersIn(me.stack) >= 2 && (opTowers === 0 || Math.random() < 0.1)) return { type: 'release' };
  return { type: 'end' };
}
