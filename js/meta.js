// Fortschritt außerhalb der Schlacht: Gold, Kartensammlung, Deck, Booster-Packs und Schmiede.
// Alles liegt im localStorage des Browsers.
import { CARDS, DECK, RARITY, ECON, FUSE, baseOf } from './data.js';

const KEY = 'stacksiege-meta';
const count = arr => arr.reduce((m, id) => ((m[id] = (m[id] || 0) + 1), m), {});
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Alle sammelbaren Karten (ohne Königskarte), Grundkarten zuerst, dann Elite
export const ALL_CARDS = Object.keys(CARDS).filter(id => id !== 'king').sort((a, b) => {
  const ea = CARDS[a].elite ? 1 : 0, eb = CARDS[b].elite ? 1 : 0, order = { monster: 0, spell: 1, tower: 2 };
  return ea - eb || order[CARDS[a].type] - order[CARDS[b].type] || CARDS[a].cost - CARDS[b].cost;
});
export const limitOf = id => (CARDS[id].elite ? ECON.maxElite : ECON.maxCopies);

function fresh() {
  // Startsammlung: das Grunddeck plus ein paar Reservekarten
  return { gold: ECON.startGold, coll: count([...DECK, 'goblin', 'bat', 'skeleton', 'archer', 'frosttower', 'haste']), deck: [...DECK], pity: 0, packs: 0, seen: Object.fromEntries(DECK.map(id => [id, 1])), cleared: [], tutorialPaid: false };
}

export const Meta = {
  s: null,
  load() {
    try { this.s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { this.s = null; }
    if (!this.s || !this.s.coll) this.s = fresh();
    return this;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* egal */ } },

  owned(id) { return this.s.coll[id] || 0; },
  inDeck(id) { return this.s.deck.filter(x => x === id).length; },
  deckCounts() { return count(this.s.deck); },

  canAdd(id) {
    if (this.s.deck.length >= ECON.deckSize) return 'Das Deck ist voll (30).';
    if (this.inDeck(id) >= this.owned(id)) return 'Keine weitere Karte in der Sammlung.';
    if (this.inDeck(id) >= limitOf(id)) return `Höchstens ${limitOf(id)} Stück pro Karte.`;
    return '';
  },
  add(id) { const e = this.canAdd(id); if (!e) { this.s.deck.push(id); this.save(); } return e; },
  remove(id) { const i = this.s.deck.lastIndexOf(id); if (i < 0) return 'Nicht im Deck.'; this.s.deck.splice(i, 1); this.save(); return ''; },

  deckError() {
    if (this.s.deck.length !== ECON.deckSize) return `Dein Deck hat ${this.s.deck.length} von ${ECON.deckSize} Karten.`;
    for (const [id, n] of Object.entries(this.deckCounts())) if (n > this.owned(id) || n > limitOf(id)) return `Zu viele ${CARDS[id].name} im Deck.`;
    return '';
  },

  // Deck auffüllen: zuerst Elite, dann teure Monster und Türme, so dass Typen gemischt bleiben
  autoFill(reset = false) {
    if (reset) this.s.deck = [];
    const c = this.deckCounts();
    const pool = ALL_CARDS.filter(id => this.owned(id) > (c[id] || 0))
      .sort((a, b) => (CARDS[b].elite ? 1 : 0) - (CARDS[a].elite ? 1 : 0) || (RANK[RARITY[b]] - RANK[RARITY[a]]) || CARDS[a].cost - CARDS[b].cost);
    let added = true;
    while (this.s.deck.length < ECON.deckSize && added) {
      added = false;
      for (const id of pool) {
        if (this.s.deck.length >= ECON.deckSize) break;
        const n = this.s.deck.filter(x => x === id).length;
        if (n < this.owned(id) && n < limitOf(id)) { this.s.deck.push(id); added = true; }
      }
    }
    this.save();
  },

  earn(n) { this.s.gold += n; this.save(); return n; },

  // ---------- Booster ----------
  rollRarity() {
    const r = Math.random(), o = ECON.odds;
    return r < o.epic ? 'epic' : r < o.epic + o.rare ? 'rare' : 'common';
  },
  openPack() {
    if (this.s.gold < ECON.packPrice) return { err: 'Nicht genug Gold.' };
    this.s.gold -= ECON.packPrice;
    const rar = Array.from({ length: ECON.packSize }, () => this.rollRarity());
    if (rar[4] === 'common') rar[4] = 'rare';                                  // letzte Karte mindestens selten
    if (!rar.includes('epic') && this.s.pity >= ECON.pity - 1) rar[4] = 'epic'; // Pity: spätestens jedes 10. Pack episch
    let elite = Math.random() < ECON.eliteDrop;
    const cards = rar.map((r, i) => {
      if (elite && i === 4) { r = 'legend'; }
      const ids = Object.keys(RARITY).filter(id => RARITY[id] === r);
      const id = pick(ids);
      const isNew = !this.s.seen[id];
      this.s.seen[id] = 1;
      this.s.coll[id] = (this.s.coll[id] || 0) + 1;
      return { id, rarity: r, isNew };
    });
    const hit = cards.some(c => c.rarity === 'epic' || c.rarity === 'legend');
    this.s.pity = hit ? 0 : this.s.pity + 1;
    this.s.packs++;
    this.save();
    return { cards };
  },
  pityLeft() { return ECON.pity - this.s.pity; },

  // ---------- Schmiede: 5 gleiche Karten → 1 Elite-Karte ----------
  canForge(base) {
    if (!CARDS[base + '_e']) return 'Diese Karte lässt sich nicht schmieden.';
    if (this.owned(base) < FUSE) return `Du brauchst ${FUSE} Stück (hast ${this.owned(base)}).`;
    return '';
  },
  forge(base) {
    const err = this.canForge(base);
    if (err) return { err };
    const el = base + '_e';
    this.s.coll[base] -= FUSE;
    this.s.coll[el] = (this.s.coll[el] || 0) + 1;
    this.s.seen[el] = 1;
    // Deck anpassen: überzählige Grundkarten raus, Elite-Karte rein, Lücken füllen
    let removed = 0;
    while (this.inDeck(base) > this.owned(base)) { this.s.deck.splice(this.s.deck.lastIndexOf(base), 1); removed++; }
    if (removed && this.inDeck(el) < limitOf(el)) this.s.deck.push(el);
    if (this.s.deck.length < ECON.deckSize) this.autoFill();
    this.save();
    return { id: el };
  },
};
const RANK = { common: 0, rare: 1, epic: 2, legend: 3 };
export { baseOf };
