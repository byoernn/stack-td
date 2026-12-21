// Spieldaten: Karten, Könige, Karten-Layouts (Maps) und Regeln.
// Koordinaten der Maps sind in Rastereinheiten: Reihe r liegt bei z = r - 2.5,
// Reihe 0 = gegnerischer König (oben), Reihe 5 = eigener König (unten).

export const RULES = {
  stackMax: 7,
  handStart: 5,
  handMax: 8,
  kingHp: 30,
  maxLevel: 5,     // Türme lassen sich bis Stufe 5 stapeln
  energyBase: 2,   // Energie pro Zug = min(base + Zugnummer, cap)
  energyCap: 7,
  fullBonus: 1.5,  // voll geladener Stack: Leben und Angriff ×1.5
  spawnGap: 0.55,  // Sekunden zwischen zwei Monstern einer Welle
};

export const CARDS = {
  // Monster – gehen in den Stack, greifen an und verteidigen
  goblin:   { name: 'Goblin',          type: 'monster', cost: 1, hp: 6,  atk: 2, spd: 1.5, desc: 'Schnell und billig.' },
  bat:      { name: 'Fledermaus',      type: 'monster', cost: 1, hp: 4,  atk: 2, spd: 1.8, fly: true, desc: 'Fliegt: Kanonen treffen sie nicht.' },
  skeleton: { name: 'Skelettschar',    type: 'monster', cost: 2, hp: 3,  atk: 1, spd: 1.3, count: 3, desc: 'Drei Skelette auf einmal.' },
  orc:      { name: 'Ork-Krieger',     type: 'monster', cost: 2, hp: 13, atk: 3, spd: 1.1, desc: 'Solider Kämpfer.' },
  knight:   { name: 'Schwarzer Ritter',type: 'monster', cost: 3, hp: 14, atk: 3, spd: 1.0, armor: 1, desc: 'Rüstung: −1 Schaden pro Treffer.' },
  troll:    { name: 'Höhlentroll',     type: 'monster', cost: 4, hp: 28, atk: 5, spd: 0.8, desc: 'Langsam, aber zäh.' },
  healer:   { name: 'Schamanin',       type: 'monster', cost: 2, hp: 8,  atk: 1, spd: 1.1, heal: 1.6, desc: 'Heilt Monster in der Nähe.' },
  ram:      { name: 'Rammbock',        type: 'monster', cost: 3, hp: 18, atk: 8, spd: 0.6, armor: 2, desc: 'Langsam, gepanzert, schwerer Schlag gegen die Burg.' },
  // Zauber – gehen in den Stack und wirken beim Auslösen auf die Welle
  fireball: { name: 'Feuerball',   type: 'spell', cost: 2, desc: 'Stärkster Gegnerturm verliert 1 Stufe.' },
  frost:    { name: 'Eissturm',    type: 'spell', cost: 2, desc: 'Gegnertürme feuern halb so schnell.' },
  rage:     { name: 'Kriegsschrei',type: 'spell', cost: 1, desc: 'Alle Monster der Welle: +2 Angriff.' },
  shield:   { name: 'Schutzrune',  type: 'spell', cost: 2, desc: 'Alle Monster der Welle: +40 % Leben, +1 Rüstung.' },
  haste:    { name: 'Eile',        type: 'spell', cost: 1, desc: 'Die Welle läuft 35 % schneller.' },
  lightning:{ name: 'Kettenblitz', type: 'spell', cost: 2, desc: 'Gegnertürme sind zu Wellenbeginn 3,5 s gelähmt.' },
  // Türme – kommen aufs Feld; gleicher Turm auf gleichen Platz = Stufe +1
  archer:     { name: 'Bogenturm',   type: 'tower', cost: 2, dmg: 2, rate: 1.25, range: 1.6,  air: true,  desc: 'Trifft Boden und Luft.' },
  cannon:     { name: 'Kanonenturm', type: 'tower', cost: 3, dmg: 4, rate: 0.55, range: 1.45, air: false, splash: 0.6, desc: 'Flächenschaden, nur Bodenziele.' },
  frosttower: { name: 'Frostturm',   type: 'tower', cost: 2, dmg: 1, rate: 1.0,  range: 1.35, air: true,  slow: 1.5, desc: 'Verlangsamt Ziele um 45 %.' },
  mage:       { name: 'Magierturm',  type: 'tower', cost: 3, dmg: 4, rate: 0.7,  range: 1.5,  air: true,  pierce: true, desc: 'Ignoriert Rüstung.' },
  poison:     { name: 'Giftturm',    type: 'tower', cost: 2, dmg: 1, rate: 0.9,  range: 1.4,  air: true,  poison: 1.2, desc: 'Vergiftet: Schaden über 3 s, ignoriert Rüstung.' },
  // Königskarte – nötig für den Spezialangriff
  king: { name: 'Königskarte', type: 'king', cost: 3, desc: 'Im vollen Stack: Spezialangriff deines Königs.' },
};

// ---------- Sterne (Seltenheit) ----------
// Jede Monster- und Turmkarte gibt es mit 1 bis 5 Sternen. 5 gleiche Karten einer Stufe
// werden in der Schmiede zu 1 Karte der nächsten Stufe; höhere Sterne gibt es auch mit Glück im Booster.
// STAR_CURVE: Stärke-Faktor je Stern (Leben/Angriff bei Monstern, Schaden bei Türmen).
// Anfangs flach, bei 4 und 5 Sternen deutlich stärker (Varianten mit scripts/balance.mjs getestet).
export let STAR_CURVE = [1, 1.8, 3, 6.5, 15];
export const MAX_STAR = 5, FUSE = 5;
export const STAR_COST = [0, 1, 1, 2, 3];          // Glut-Aufschlag je Stern
export const STAR_KEY = ['common', 'rare', 'unique', 'mythic', 'legend'];
export const STAR_NAME = ['Gewöhnlich', 'Selten', 'Einzigartig', 'Mythisch', 'Legendär'];
// Legendäre Karten tragen einen eigenen Namen
const LEGEND_NAMES = {
  goblin: 'Goblin-Häuptling', bat: 'Vampirfürst', skeleton: 'Knochenlegion', orc: 'Ork-Kriegsherr', knight: 'Todesritter',
  troll: 'Bergtroll', healer: 'Hohepriesterin', ram: 'Belagerungsturm',
  archer: 'Adlerhorst', cannon: 'Donnerbastion', frosttower: 'Eiszitadelle', mage: 'Arkanspitze', poison: 'Pestschlund',
};
export const STARABLE = Object.keys(LEGEND_NAMES);
export const starId = (base, star) => (star > 1 ? `${base}_s${star}` : base);
export const baseOf = id => (id ? String(id).replace(/_s\d$/, '') : id);
export const starOf = id => { const m = /_s(\d)$/.exec(id || ''); return m ? +m[1] : 1; };
export const starMul = star => STAR_CURVE[Math.max(1, Math.min(MAX_STAR, star)) - 1];

// Erzeugt die Sternvarianten neu (auch für Balance-Tests mit anderen Kurven)
export function setStarCurve(curve) {
  STAR_CURVE = curve;
  for (const base of STARABLE) {
    const b = CARDS[base];
    for (let s = 2; s <= MAX_STAR; s++) {
      const m = curve[s - 1], c = { ...b, base, star: s, cost: Math.min(7, b.cost + STAR_COST[s - 1]) };
      if (s === MAX_STAR) c.name = LEGEND_NAMES[base];
      if (b.type === 'monster') { c.hp = Math.round(b.hp * m); c.atk = Math.max(1, Math.round(b.atk * m)); if (b.heal) c.heal = Math.round(b.heal * m * 10) / 10; }
      CARDS[starId(base, s)] = c;
    }
  }
}
setStarCurve(STAR_CURVE);

// Reserve: fehlen Karten im Deck, füllen Rekruten auf (unbegrenzt, nicht im Booster)
CARDS.recruit = { name: 'Rekrut', type: 'monster', cost: 1, hp: 5, atk: 1, spd: 1.2, desc: 'Reserve: füllt dein Deck auf, wenn Karten fehlen.' };

// Wirtschaft: Gold, Booster, Belohnungen
export const ECON = {
  startGold: 200, packPrice: 100, packSize: 5, pity: 10,
  starOdds: [0, 0.2, 0.05, 0.012, 0.002],   // Chance je Karte auf ★2 … ★5 (Rest ★1)
  duelWin: [40, 60, 90, 130], firstClear: 100, duelLoss: 15, perWave: 6, perBoss: 20,
  deckSize: 30,
};

export const KINGS = {
  aldric: { name: 'König Aldric',    special: 'Schlachtruf', desc: 'Angriff aller Monster der Welle ×2.' },
  mira:   { name: 'Königin Mira',    special: 'Sternenfall', desc: 'Alle gegnerischen Türme verlieren 1 Stufe.' },
  vorn:   { name: 'Nekrokönig Vorn', special: 'Totenheer',   desc: '6 zusätzliche Skelette marschieren mit.' },
};

export const DECK = [
  'goblin', 'goblin', 'goblin', 'bat', 'bat', 'skeleton', 'skeleton',
  'orc', 'orc', 'orc', 'knight', 'knight', 'troll', 'troll',
  'fireball', 'fireball', 'frost', 'rage', 'rage', 'shield', 'haste',
  'archer', 'archer', 'archer', 'cannon', 'cannon', 'frosttower', 'frosttower', 'mage', 'mage',
];

const mirror = lane => lane.map(([x, z]) => [-x, z]);
const flankL = [[0, -2.5], [-1.5, -2], [-2.7, -1], [-2.7, 1], [-1.5, 2], [0, 2.5]];
const twinL = [[0, -2.5], [-0.6, -2.1], [-1.25, -1.5], [-1.25, 1.5], [-0.6, 2.1], [0, 2.5]];

export const MAPS = {
  kristall: {
    name: 'Kristall', rows: [1, 3, 5, 5, 3, 1],
    desc: 'Ein langer Schlangenpfad. Gut für Verteidiger.', horde: 1,
    lanes: [[[0, -2.5], [0, -2], [1.5, -2], [1.5, -1], [-1.5, -1], [-1.5, 0], [1.5, 0], [1.5, 1], [-1.5, 1], [-1.5, 2], [0, 2], [0, 2.5]]],
  },
  zwilling: {
    name: 'Zwillingspfad', rows: [1, 2, 1, 1, 2, 1],
    desc: 'Schmales Feld, zwei Wege. Nur 3 Turmplätze je Seite.', horde: 0.55,
    lanes: [twinL, mirror(twinL)],
  },
  flanke: {
    name: 'Doppelflanke', rows: [1, 3, 5, 5, 3, 1],
    desc: 'Zwei kurze Außenwege. Angreifer sind schnell am König.', horde: 0.6,
    lanes: [flankL, mirror(flankL)],
  },
};

// Schwierigkeitsgrade der KI (Feldzug: in dieser Reihenfolge)
export const DIFFS = {
  knappe:     { name: 'Knappe',     desc: 'Der Feind zögert und hat weniger Glut.', energy: -1, kingHp: 24, draw: 1, lazy: 0.35, smart: false },
  ritter:     { name: 'Ritter',     desc: 'Ein ebenbürtiger Gegner.',               energy: 0,  kingHp: 30, draw: 1, lazy: 0.08, smart: false },
  kriegsherr: { name: 'Kriegsherr', desc: '+1 Glut, stärkere Burg, kontert.',        energy: 1,  kingHp: 36, draw: 1.25, lazy: 0,    smart: true },
  albtraum:   { name: 'Albtraum',   desc: '+2 Glut, Burg mit 44 Leben, kontert.',     energy: 2,  kingHp: 44, draw: 1.6, lazy: 0,    smart: true },
};
export const DIFF_ORDER = ['knappe', 'ritter', 'kriegsherr', 'albtraum'];

// Endlosmodus: Monster, ab welcher Welle sie kommen, und ihr Wellenpreis
export const HORDE = [['goblin', 1, 1], ['orc', 2, 2], ['bat', 3, 1], ['skeleton', 4, 2], ['healer', 5, 2], ['knight', 6, 3], ['troll', 8, 4], ['ram', 10, 4]];

// KI-Decks: [Anzahl, Sterne] – so viele Monster/Türme werden auf diese Stufe gehoben
export const AI_STARS = { knappe: [], ritter: [[6, 2]], kriegsherr: [[12, 2], [2, 3]], albtraum: [[10, 3], [4, 4]] };
