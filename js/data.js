// Spieldaten: Karten, Könige, Karten-Layouts (Maps) und Regeln.
// Koordinaten der Maps sind in Rastereinheiten: Reihe r liegt bei z = r - 2.5,
// Reihe 0 = gegnerischer König (oben), Reihe 5 = eigener König (unten).

export const RULES = {
  stackMax: 7,
  handStart: 5,
  handMax: 8,
  kingHp: 30,
  maxLevel: 3,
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
  // Zauber – gehen in den Stack und wirken beim Auslösen auf die Welle
  fireball: { name: 'Feuerball',   type: 'spell', cost: 2, desc: 'Stärkster Gegnerturm verliert 1 Stufe.' },
  frost:    { name: 'Eissturm',    type: 'spell', cost: 2, desc: 'Gegnertürme feuern halb so schnell.' },
  rage:     { name: 'Kriegsschrei',type: 'spell', cost: 1, desc: 'Alle Monster der Welle: +2 Angriff.' },
  shield:   { name: 'Schutzrune',  type: 'spell', cost: 2, desc: 'Alle Monster der Welle: +40 % Leben, +1 Rüstung.' },
  haste:    { name: 'Eile',        type: 'spell', cost: 1, desc: 'Die Welle läuft 35 % schneller.' },
  // Türme – kommen aufs Feld; gleicher Turm auf gleichen Platz = Stufe +1
  archer:     { name: 'Bogenturm',   type: 'tower', cost: 2, dmg: 2, rate: 1.25, range: 1.6,  air: true,  desc: 'Trifft Boden und Luft.' },
  cannon:     { name: 'Kanonenturm', type: 'tower', cost: 3, dmg: 4, rate: 0.55, range: 1.45, air: false, splash: 0.6, desc: 'Flächenschaden, nur Bodenziele.' },
  frosttower: { name: 'Frostturm',   type: 'tower', cost: 2, dmg: 1, rate: 1.0,  range: 1.35, air: true,  slow: 1.5, desc: 'Verlangsamt Ziele um 45 %.' },
  mage:       { name: 'Magierturm',  type: 'tower', cost: 3, dmg: 4, rate: 0.7,  range: 1.5,  air: true,  pierce: true, desc: 'Ignoriert Rüstung.' },
  // Königskarte – nötig für den Spezialangriff
  king: { name: 'Königskarte', type: 'king', cost: 3, desc: 'Im vollen Stack: Spezialangriff deines Königs.' },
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
    desc: 'Ein langer Schlangenpfad. Gut für Verteidiger.',
    lanes: [[[0, -2.5], [0, -2], [1.5, -2], [1.5, -1], [-1.5, -1], [-1.5, 0], [1.5, 0], [1.5, 1], [-1.5, 1], [-1.5, 2], [0, 2], [0, 2.5]]],
  },
  zwilling: {
    name: 'Zwillingspfad', rows: [1, 2, 1, 1, 2, 1],
    desc: 'Schmales Feld, zwei Wege. Nur 3 Turmplätze je Seite.',
    lanes: [twinL, mirror(twinL)],
  },
  flanke: {
    name: 'Doppelflanke', rows: [1, 3, 5, 5, 3, 1],
    desc: 'Zwei kurze Außenwege. Angreifer sind schnell am König.',
    lanes: [flankL, mirror(flankL)],
  },
};
