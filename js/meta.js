// Fortschritt außerhalb der Schlacht: Gold, Kartensammlung, Deck, Booster, Schmiede und Story-Freischaltungen.
// Alles liegt im localStorage des Browsers.
import { CARDS, DECK, ECON, FUSE, MAX_STAR, STARABLE, RULES, baseOf, starOf, starId } from './data.js';
import { cleanMeta } from './clean.js';
import { t } from './i18n.js';

const KEY = 'stacksiege-meta';
const count = arr => arr.reduce((m, id) => ((m[id] = (m[id] || 0) + 1), m), {});
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const ORDER = { monster: 0, spell: 1, tower: 2 };

// Sammelbare Grundkarten (ohne Königskarte und Rekrut)
export const BASES = Object.keys(CARDS).filter(id => !CARDS[id].base && id !== 'king' && id !== 'recruit')
  .sort((a, b) => ORDER[CARDS[a].type] - ORDER[CARDS[b].type] || CARDS[a].cost - CARDS[b].cost);
export const canStar = id => STARABLE.includes(baseOf(id));

export function fresh() {
  // Startsammlung: das Grunddeck plus ein paar Reservekarten
  return {
    gold: ECON.startGold, coll: count([...DECK, 'goblin', 'bat', 'skeleton', 'archer', 'frosttower', 'haste']), deck: [...DECK],
    pity: 0, packs: 0, seen: Object.fromEntries(DECK.map(id => [id, 1])), cleared: [],
    story: 0,          // Anzahl abgeschlossener Story-Kapitel
    storyDone: false,  // alles freigeschaltet (durchgespielt oder übersprungen)
  };
}

export const Meta = {
  s: null,
  text: null,   // so stand der Spielstand zuletzt im Speicher: gelesen oder selbst geschrieben
  load() {
    let raw = null;
    try { this.text = localStorage.getItem(KEY); raw = JSON.parse(this.text); } catch { raw = null; }
    // Alte Elite-Karten (5 gleiche) entsprechen jetzt 2 Sternen
    if (Array.isArray(raw?.deck)) raw.deck = raw.deck.map(id => (typeof id === 'string' && id.endsWith('_e') ? id.slice(0, -2) + '_s2' : id));
    this.s = cleanMeta(raw, fresh());
    for (const k of ['coll', 'seen']) for (const id of Object.keys(this.s[k])) if (id.endsWith('_e')) { const n = id.slice(0, -2) + '_s2'; this.s[k][n] = (this.s[k][n] || 0) + this.s[k][id]; delete this.s[k][id]; }
    return this;
  },
  /**
   * Übernimmt den Stand eines anderen Fensters. Muss vor jeder Änderung an `s` laufen, sonst überschreibt `save()` ihn.
   * Gibt true zurück, wenn der Stand neu ist. Dann ist `Meta.s` ein neues Objekt.
   */
  sync() {
    try { const now = localStorage.getItem(KEY); if (now === null || now === this.text) return false; } catch { return false; }
    this.load();
    return true;
  },
  write() { const text = JSON.stringify(this.s); try { localStorage.setItem(KEY, text); this.text = text; } catch { /* egal */ } },
  onSave: null,   // z. B. Erfolge prüfen (js/achievements.js)
  save() {
    this.write();
    if (this.onSave && !this.saving) { this.saving = true; try { if (this.onSave()) this.write(); } catch { /* egal */ } this.saving = false; }
  },

  // ---------- Freischaltungen durch den Story-Modus ----------
  // Kapitel 1–3: keine Turmstapel, Kapitel 4: bis Stufe 3, ab Kapitel 8: bis Stufe 5
  unlocks() {
    if (this.s.storyDone) return { maxLevel: RULES.maxLevel, stackMax: RULES.stackMax, booster: true, forge: true, modes: true };
    const n = this.s.story; // abgeschlossene Kapitel
    return {
      maxLevel: n >= 7 ? 5 : n >= 3 ? 3 : 1,
      stackMax: n >= 4 ? 7 : n >= 2 ? 5 : 3,
      booster: n >= 5, forge: n >= 6, modes: false,
    };
  },

  owned(id) { return this.s.coll[id] || 0; },
  inDeck(id) { return this.s.deck.filter(x => x === id).length; },
  deckCounts() { return count(this.s.deck); },
  ownedIds() { return Object.keys(this.s.coll).filter(id => this.s.coll[id] > 0 && CARDS[id]); },

  // Beliebig viele gleiche Karten – begrenzt nur durch die Sammlung und 30 Plätze
  canAdd(id) {
    if (this.s.deck.length >= ECON.deckSize) return t('Das Deck ist voll ({n}).', { n: ECON.deckSize });
    if (this.inDeck(id) >= this.owned(id)) return t('Keine weitere Karte in der Sammlung.');
    return '';
  },
  add(id) { this.sync(); const e = this.canAdd(id); if (!e) { this.s.deck.push(id); this.save(); } return e; },
  remove(id) { this.sync(); const i = this.s.deck.lastIndexOf(id); if (i < 0) return t('Nicht im Deck.'); this.s.deck.splice(i, 1); this.save(); return ''; },
  recruits() { return Math.max(0, ECON.deckSize - this.s.deck.length); },
  // Deck für die Schlacht: fehlende Plätze füllen Rekruten
  playDeck() { return [...this.s.deck, ...Array(this.recruits()).fill('recruit')]; },
  deckError() {
    if (this.s.deck.length > ECON.deckSize) return t('Dein Deck hat mehr als {n} Karten.', { n: ECON.deckSize });
    for (const [id, n] of Object.entries(this.deckCounts())) if (n > this.owned(id)) return t('Zu viele {card} im Deck.', { card: CARDS[id].name });
    return '';
  },
  // Säubert das Deck nach Schmieden o. Ä.
  fixDeck() { const c = {}; this.s.deck = this.s.deck.filter(id => (c[id] = (c[id] || 0) + 1) <= this.owned(id)); },

  // Deck automatisch: ausgewogene Mischung, stärkste Karten zuerst
  autoFill(reset = false) {
    this.sync();
    if (reset) this.s.deck = [];
    const want = { monster: 14, spell: 7, tower: 9 };
    const have = { monster: 0, spell: 0, tower: 0 };
    for (const id of this.s.deck) have[CARDS[id].type]++;
    const pool = this.ownedIds().filter(id => CARDS[id].type in want)
      .sort((a, b) => starOf(b) - starOf(a) || CARDS[b].cost - CARDS[a].cost);
    for (const pass of [0, 1]) {
      let added = true;
      while (added && this.s.deck.length < ECON.deckSize) {
        added = false;
        for (const id of pool) {
          if (this.s.deck.length >= ECON.deckSize) break;
          const t = CARDS[id].type;
          if (pass === 0 && have[t] >= want[t]) continue;
          // höchstens 4 gleiche pro Runde, damit es gemischt bleibt
          if (this.inDeck(id) < this.owned(id) && (pass === 1 || this.inDeck(id) < 4 + Math.floor(have[t] / 8))) { this.s.deck.push(id); have[t]++; added = true; }
        }
      }
    }
    this.save();
  },

  earn(n) { this.sync(); this.s.gold += n; this.s.earned = (this.s.earned || 0) + n; this.save(); return n; },

  // ---------- Booster ----------
  rollStar() {
    const o = ECON.starOdds, r = Math.random();
    let acc = 0;
    for (let s = MAX_STAR; s >= 2; s--) { acc += o[s - 1]; if (r < acc) return s; }
    return 1;
  },
  openPack() {
    this.sync();
    if (this.s.gold < ECON.packPrice) return { err: t('Nicht genug Gold.') };
    this.s.gold -= ECON.packPrice;
    const stars = Array.from({ length: ECON.packSize }, () => this.rollStar());
    const last = ECON.packSize - 1;
    if (stars[last] < 2) stars[last] = 2;                                                  // letzte Karte mindestens ★2
    if (Math.max(...stars) < 3 && this.s.pity >= ECON.pity - 1) stars[last] = 3;           // Pity: spätestens jedes 10. Pack ★3
    const cards = stars.map(star => {
      // Zauber gibt es nur mit 1 Stern
      const base = star > 1 ? pick(STARABLE) : pick(BASES);
      const id = starId(base, star);
      const isNew = !this.s.seen[id];
      this.s.seen[id] = 1;
      this.s.coll[id] = (this.s.coll[id] || 0) + 1;
      return { id, star, isNew };
    });
    this.s.pity = Math.max(...stars) >= 3 ? 0 : this.s.pity + 1;
    this.s.packs++;
    this.save();
    return { cards };
  },
  pityLeft() { return ECON.pity - this.s.pity; },

  // ---------- Schmiede: 5 gleiche Karten einer Stufe → 1 Karte der nächsten Stufe ----------
  canForge(id) {
    if (!canStar(id)) return t('Zauber lassen sich nicht schmieden.');
    if (starOf(id) >= MAX_STAR) return t('Schon legendär.');
    if (this.owned(id) < FUSE) return t('Du brauchst {n} Stück (hast {have}).', { n: FUSE, have: this.owned(id) });
    return '';
  },
  forge(id) {
    this.sync();
    const err = this.canForge(id);
    if (err) return { err };
    const up = starId(baseOf(id), starOf(id) + 1);
    const wasInDeck = this.inDeck(id);
    this.s.coll[id] -= FUSE;
    this.s.coll[up] = (this.s.coll[up] || 0) + 1;
    this.s.seen[up] = 1;
    this.s.forged = (this.s.forged || 0) + 1;
    this.fixDeck();
    // Lagen die verschmolzenen Karten im Deck, nimmt die neue Karte ihren Platz ein
    if (wasInDeck > this.inDeck(id) && this.s.deck.length < ECON.deckSize) this.s.deck.push(up);
    this.save();
    return { id: up };
  },
};
export { baseOf, starOf };
