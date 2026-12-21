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

// Elite-Karten: entstehen in der Schmiede aus 5 gleichen Karten und sind allein so stark wie diese 5.
// Monster: 5-fache Leben und Angriff in einem Stack-Platz. Türme: werden direkt auf Stufe 5 gebaut.
const ELITE_NAMES = {
  goblin: 'Goblin-Häuptling', bat: 'Vampirfürst', skeleton: 'Knochenlegion', orc: 'Ork-Kriegsherr', knight: 'Todesritter',
  troll: 'Bergtroll', healer: 'Hohepriesterin', ram: 'Belagerungsturm',
  archer: 'Adlerhorst', cannon: 'Donnerbastion', frosttower: 'Eiszitadelle', mage: 'Arkanspitze', poison: 'Pestschlund',
};
export const FUSE = 5; // so viele gleiche Karten ergeben eine Elite-Karte
for (const [base, name] of Object.entries(ELITE_NAMES)) {
  const b = CARDS[base], e = { ...b, name, base, elite: true, cost: Math.min(7, b.cost * 2 + 1) };
  if (b.type === 'monster') { e.hp = b.hp * FUSE; e.atk = b.atk * FUSE; if (b.heal) e.heal = b.heal * FUSE; e.desc = `So stark wie 5 × ${b.name}. ${b.desc}`; }
  else { e.level = 5; e.desc = `Wird direkt auf Stufe 5 gebaut. ${b.desc}`; }
  CARDS[base + '_e'] = e;
}
export const baseOf = id => CARDS[id]?.base || id;

// Seltenheit für Booster-Packs
export const RARITY = {
  goblin: 'common', bat: 'common', skeleton: 'common', orc: 'common', rage: 'common', haste: 'common', archer: 'common', frosttower: 'common',
  knight: 'rare', healer: 'rare', fireball: 'rare', frost: 'rare', shield: 'rare', cannon: 'rare', poison: 'rare',
  troll: 'epic', ram: 'epic', mage: 'epic', lightning: 'epic',
};
for (const id of Object.keys(ELITE_NAMES)) RARITY[id + '_e'] = 'legend';
export const RARITY_NAME = { common: 'Gewöhnlich', rare: 'Selten', epic: 'Episch', legend: 'Elite' };

// Wirtschaft: Gold, Booster, Belohnungen
export const ECON = {
  startGold: 200, packPrice: 100, packSize: 5, pity: 10,
  odds: { common: 0.72, rare: 0.23, epic: 0.05 }, eliteDrop: 0.02,
  duelWin: [40, 60, 90, 130], firstClear: 100, duelLoss: 15, perWave: 6, perBoss: 20, tutorial: 100,
  deckSize: 30, maxCopies: 4, maxElite: 2,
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

// Stärkere KI-Gegner spielen mit Elite-Karten (ersetzen je eine Grundkarte im Deck)
export const AI_ELITES = { knappe: [], ritter: [], kriegsherr: ['archer_e'], albtraum: ['orc_e', 'knight_e', 'archer_e'] };
