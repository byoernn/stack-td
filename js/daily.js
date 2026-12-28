// Tagesherausforderung: Jeden Tag gelten für alle dasselbe Feld, dieselben Könige, dasselbe Deck,
// dieselbe Sonderregel und dieselbe Startreihenfolge des Decks. Alles hängt nur vom Datum ab.
// Der Fortschritt (Serie, Siege, Bestwert des Tages) liegt in Meta.s.daily und ist damit Teil der Sicherung.
import { CARDS, MAPS, KINGS, STARABLE, starId } from './data.js';
import { t } from './i18n.js';

export const DAILY = { gold: 80, streakGold: 15, streakMax: 7, diffs: ['ritter', 'ritter', 'kriegsherr', 'ritter', 'kriegsherr', 'ritter', 'kriegsherr'],
  surgeFrom: 15, surgeStep: 0.2 };   // später als im Feldzug, sonst werden die Kriegsherr-Tage zu schwer (scripts/daily.mjs)

/** Datum als JJJJ-MM-TT in der Ortszeit des Geräts. */
export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const dayNo = date => Math.round(Date.parse(date + 'T12:00:00Z') / 864e5);

/** Zahl aus dem Datum: Startwert für den Zufall des Tages. */
export function seedOf(date) {
  let h = 2166136261;
  for (const c of 'stack-td/' + date) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
/** Kleiner, reproduzierbarer Zufallsgenerator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

// Sonderregeln: wirken nur über die Spieloptionen von newGame()
export const RULES_OF_DAY = [
  { id: 'none',    name: t('Offene Feldschlacht'), desc: t('Keine Sonderregel.'), opts: {} },
  { id: 'short',   name: t('Kurzer Stack'),        desc: t('Dein Stack fasst nur 5 Karten, der feindliche auch.'), opts: { stackMax: 5 } },
  { id: 'flat',    name: t('Flache Türme'),        desc: t('Türme lassen sich nur bis Stufe 2 stapeln.'), opts: { maxLevel: 2 } },
  { id: 'fortress',name: t('Festung'),             desc: t('Die feindliche Burg hat 25 % mehr Leben.'), opts: { eHpMul: 1.25 } },
  { id: 'glass',   name: t('Gläserne Krone'),      desc: t('Deine Burg hat nur 22 Leben.'), opts: { pHp: 22 } },
  { id: 'long',    name: t('Langer Stack'),        desc: t('Beide Stacks fassen 9 Karten.'), opts: { stackMax: 9 } },
];

const WANT = { monster: 14, spell: 7, tower: 9 };

/** Alles, was die Partie des Tages festlegt. */
export function challenge(date = today()) {
  const r = rng(seedOf(date));
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const maps = Object.keys(MAPS), kings = Object.keys(KINGS);
  const map = pick(maps), king = pick(kings);
  const eKing = pick(kings.filter(k => k !== king));
  const rule = pick(RULES_OF_DAY);
  // Stufe je Wochentag. Harte Sonderregeln (Festung, Gläserne Krone) immer auf Ritter.
  const diff = rule.opts.eHpMul || rule.opts.pHp ? 'ritter' : DAILY.diffs[((dayNo(date) % 7) + 7) % 7];
  // Festes Deck: 14 Monster, 7 Zauber, 9 Türme. Je Grundkarte höchstens 3, einige mit 2 Sternen.
  const pool = Object.keys(CARDS).filter(id => !CARDS[id].base && id !== 'king' && id !== 'recruit' && WANT[CARDS[id].type]);
  const deck = [];
  for (const [type, n] of Object.entries(WANT)) {
    const ids = pool.filter(id => CARDS[id].type === type);
    const used = {};
    while (deck.filter(id => CARDS[id].type === type).length < n) {
      const id = pick(ids);
      if ((used[id] = (used[id] || 0) + 1) > 3) continue;
      deck.push(STARABLE.includes(id) && r() < 0.25 ? starId(id, 2) : id);
    }
  }
  return { date, seed: seedOf(date), map, king, eKing, rule, diff, deck };
}

/** Optionen für Game.newGame(). */
export function gameOpts(c, kingHp) {
  const o = { mode: 'duel', diff: c.diff, deck: c.deck, eDeck: c.deck, eKing: c.eKing, seed: c.seed, daily: c.date, stackMax: c.rule.opts.stackMax, maxLevel: c.rule.opts.maxLevel, pHp: c.rule.opts.pHp, surgeFrom: DAILY.surgeFrom, surgeStep: DAILY.surgeStep };
  if (c.rule.opts.eHpMul) o.eHp = Math.round(kingHp * c.rule.opts.eHpMul);
  return o;
}

/** Ergebnis eintragen. Gibt { gold, first, streak, best } zurück. */
export function record(s, date, won, rounds, hp) {
  const d = s.daily ||= { last: null, streak: 0, wins: 0, tries: {}, best: {} };
  d.tries[date] = (d.tries[date] || 0) + 1;
  for (const k of Object.keys(d.tries)) if (k < date && Object.keys(d.tries).length > 14) delete d.tries[k];
  if (!won) return { gold: 0, first: false, streak: d.streak, best: d.best[date] || null };
  const prev = d.best[date];
  const better = !prev || rounds < prev.rounds || (rounds === prev.rounds && hp > prev.hp);
  if (better) d.best = { [date]: { rounds, hp } };
  if (d.last === date) return { gold: 0, first: false, streak: d.streak, best: d.best[date], better };
  d.streak = d.last && dayNo(date) - dayNo(d.last) === 1 ? d.streak + 1 : 1;
  d.last = date; d.wins++;
  const gold = DAILY.gold + DAILY.streakGold * Math.min(DAILY.streakMax, d.streak - 1);
  return { gold, first: true, streak: d.streak, best: d.best[date], better };
}

/** Aktuelle Serie: endet, wenn gestern kein Sieg war. */
export function streakNow(s, date = today()) {
  const d = s.daily; if (!d || !d.last) return 0;
  const gap = dayNo(date) - dayNo(d.last);
  return gap <= 1 ? d.streak : 0;
}
