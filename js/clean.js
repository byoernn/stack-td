// Prüft gespeicherte und importierte Werte Feld für Feld. Falsche Felder fallen auf den Standard zurück.
// Alles aus dem localStorage und aus Sicherungen läuft hier durch, bevor das Spiel es benutzt oder anzeigt.
import { CARDS, DIFFS, DIFF_ORDER, ECON, KINGS, MAPS } from './data.js';

export const CHAPTER_COUNT = 8;
const has = (o, k) => (typeof k === 'string' || typeof k === 'number') && Object.hasOwn(o, k);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const isNum = (v, min = -1e6, max = 1e6) => typeof v === 'number' && v >= min && v <= max;
const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00Z'));
const isTime = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v) && !Number.isNaN(Date.parse(v));
const isName = k => /^[a-z0-9_]{1,40}$/i.test(k) && !(k in {});
// Nur Einträge behalten, deren Schlüssel und Wert stimmen
const entries = (o, okKey, okVal) => (isObj(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => okKey(k) && okVal(v))) : {});
const uniq = (a, ok) => (Array.isArray(a) ? [...new Set(a.filter(ok))] : []);
const playable = id => has(CARDS, id) && id !== 'king' && id !== 'recruit';

/** Fortschritt (stacksiege-meta). def: Standardwerte eines neuen Spielstands. Unbekannte Karten bleiben in der Sammlung, sie werden nie angezeigt. */
export function cleanMeta(raw, def) {
  const s = { ...def, ...(isObj(raw) && isObj(raw.coll) ? raw : {}) };
  for (const k of ['gold', 'pity', 'packs']) if (!isInt(s[k])) s[k] = def[k];
  for (const k of ['earned', 'forged']) if (k in s && !isInt(s[k])) delete s[k];
  if (!isInt(s.story, 0, CHAPTER_COUNT)) s.story = def.story;
  s.storyDone = s.storyDone === true;
  s.coll = entries(s.coll, isName, v => isInt(v));
  s.seen = entries(s.seen, isName, v => isInt(v));
  s.deck = Array.isArray(s.deck) ? s.deck.filter(playable).slice(0, ECON.deckSize) : def.deck;
  s.cleared = uniq(s.cleared, d => DIFF_ORDER.includes(d));
  // Ältere Spielstände ohne das Feld: alle bisher abgeschlossenen Kapitel
  s.chaptersWon = Array.isArray(s.chaptersWon) ? uniq(s.chaptersWon, i => isInt(i, 0, CHAPTER_COUNT - 1)) : Array.from({ length: s.story }, (_, i) => i);
  if ('ach' in s) s.ach = entries(s.ach, isName, isTime);
  if ('wins' in s) s.wins = { kings: entries(s.wins?.kings, k => has(KINGS, k), v => isInt(v)), maps: entries(s.wins?.maps, k => has(MAPS, k), v => isInt(v)) };
  if ('daily' in s) {
    const d = isObj(s.daily) ? s.daily : {};
    s.daily = {
      last: isDay(d.last) ? d.last : null, streak: isInt(d.streak) ? d.streak : 0, wins: isInt(d.wins) ? d.wins : 0,
      tries: entries(d.tries, isDay, v => isInt(v)), best: entries(d.best, isDay, v => isObj(v) && isInt(v.rounds) && isInt(v.hp)),
    };
  }
  return s;
}

/** Rekorde der Endlosen Belagerung: Feld → Welle. */
export const cleanRecords = raw => entries(raw, k => has(MAPS, k), v => isInt(v));
/** Höchste besiegte Feldzug-Stufe, -1 = keine. */
export const cleanProgress = raw => (isInt(raw, -1, DIFF_ORDER.length - 1) ? raw : -1);
export const cleanSound = raw => (['all', 'sfx', 'off'].includes(raw) ? raw : 'all');
export const cleanVibrate = raw => (raw === 'off' ? 'off' : 'on');
export const cleanQuality = raw => (['high', 'mid', 'low'].includes(raw) ? raw : null);

const PHASES = ['play', 'wave'];
const cardOk = c => isObj(c) && isInt(c.uid) && has(CARDS, c.id);
const cardsOk = (a, ok) => Array.isArray(a) && a.length <= 200 && a.every(ok);
const playerOk = (P, pid) => isObj(P) && P.id === pid && has(KINGS, P.king) && isNum(P.hp) && isInt(P.energy, 0, 99) && isInt(P.turns)
  && cardsOk(P.deck, id => has(CARDS, id)) && cardsOk(P.discard, id => has(CARDS, id)) && cardsOk(P.hand, cardOk)
  && cardsOk(P.stack, c => cardOk(c) && isNum(c.hp)) && typeof P.charged === 'boolean';
const slotOk = s => isObj(s) && /^s\d_\d$/.test(s.id) && ['p', 'e'].includes(s.side) && isInt(s.r) && isNum(s.x) && isNum(s.z)
  && (s.tower === null || (isObj(s.tower) && CARDS[has(CARDS, s.tower.kind) ? s.tower.kind : '']?.type === 'tower' && isInt(s.tower.level, 1, 5) && isInt(s.tower.star, 1, 5) && isNum(s.tower.cd)));
const plain = o => Object.values(o).every(v => typeof v !== 'object' && (typeof v !== 'string' || isName(v)));
const unitOk = map => u => isObj(u) && plain(u) && isInt(u.uid) && CARDS[has(CARDS, u.kind) ? u.kind : '']?.type === 'monster' && isInt(u.lane, 0, MAPS[map].lanes.length - 1)
  && ['wait', 'walk', 'dead', 'done'].includes(u.state) && ['d', 'spawn', 'hp', 'maxHp', 'atk', 'spd', 'armor', 'x', 'z'].every(k => isNum(u[k], -1e9, 1e9));
const shotOk = s => isObj(s) && plain(s) && has(CARDS, s.kind) && isInt(s.target) && ['x', 'z', 'tx', 'tz', 'dmg'].every(k => isNum(s[k]));
const waveOk = (W, map) => isObj(W) && ((W.attacker === 'p' && W.defender === 'e') || (W.attacker === 'e' && W.defender === 'p')) && isNum(W.t)
  && cardsOk(W.units, unitOk(map)) && cardsOk(W.shots, shotOk) && ['towerRate', 'towerRange', 'towerDmg'].every(k => isNum(W[k], 0, 100));

/** Laufende Partie. Eine Partie mit falschen Feldern lässt sich nicht sinnvoll reparieren: dann null. */
export function cleanGame(G) {
  if (!isObj(G) || !has(MAPS, G.mapId) || !['duel', 'endless'].includes(G.mode) || !has(DIFFS, G.diff) || !PHASES.includes(G.phase) || !['p', 'e'].includes(G.turn)) return null;
  if (![G.nextUid, G.round, G.waveNo, G.waveLimit].every(v => isInt(v)) || ![1, 2, 4].includes(G.speed) || !isInt(G.stackMax, 1, 20) || !isInt(G.maxLevel, 1, 5)) return null;
  // Felder ab 1.7.0; ältere Partien haben sie nicht
  if (![G.surgeFrom ?? 1, G.eTowers ?? 0].every(v => isInt(v, 0, 99)) || !isNum(G.surgeStep ?? 0, 0, 5)) return null;
  if (!(G.story === null || isInt(G.story, 0, CHAPTER_COUNT - 1)) || !(G.daily === null || isDay(G.daily)) || !(G.winner === null || (G.phase === 'wave' && ['p', 'e'].includes(G.winner)))) return null;   // In der letzten Welle steht der Sieger schon fest
  if (!isObj(G.players) || !playerOk(G.players.p, 'p') || !playerOk(G.players.e, 'e') || !isObj(G.maxHp) || !isNum(G.maxHp.p, 1) || !isNum(G.maxHp.e, 1)) return null;
  if (!cardsOk(G.slots, slotOk) || (G.phase === 'wave' ? !waveOk(G.wave, G.mapId) : G.wave !== null)) return null;
  const N = G.nextWave;
  if (G.mode === 'endless' ? !(isObj(N) && isInt(N.n) && isNum(N.hpMul) && cardsOk(N.kinds, k => has(CARDS, k))) : N !== null) return null;
  const log = Array.isArray(G.log) ? G.log.filter(l => isObj(l) && typeof l.msg === 'string' && ['', 'p', 'e', 'big'].includes(l.kind)) : [];
  return { ...G, log, fx: [] };
}
