// Spieldaten: Karten, Könige, Karten-Layouts (Maps) und Regeln.
// Koordinaten der Maps sind in Rastereinheiten: Reihe r liegt bei z = r - 2.5,
// Reihe 0 = gegnerischer König (oben), Reihe 5 = eigener König (unten).
// Texte stehen auf Deutsch in t(); die Übersetzungen liegen in js/lang/.
import { t } from './i18n.js';

export const RULES = {
  stackMax: 7,
  handStart: 5,
  handMax: 8,
  kingHp: 30,
  maxLevel: 5,     // Türme lassen sich bis Stufe 5 stapeln
  energyBase: 2,   // Energie pro Zug = min(base + Zugnummer, cap)
  energyCap: 7,
  fullBonus: 1.5,  // voll geladener Stack: Leben und Angriff ×1.5
  sellBack: 0.5,   // Abriss: Anteil der verbauten Glut, den es zurückgibt (abgerundet)
  spawnGap: 0.55,  // Sekunden zwischen zwei Monstern einer Welle
  surgeFrom: 8,    // Ansturm im Duell: ab dieser Runde werden alle Wellen stärker …
  surgeStep: 0.15, // … um diesen Anteil je Runde (Leben und Angriff)
  tiredFrom: 25,   // Belagerungsmüdigkeit: Notbremse, falls trotzdem niemand durchkommt
};

export const CARDS = {
  // Monster – gehen in den Stack, greifen an und verteidigen
  goblin:   { name: t('Goblin'),          type: 'monster', cost: 1, hp: 6,  atk: 2, spd: 1.5, desc: t('Schnell und billig.') },
  bat:      { name: t('Fledermaus'),      type: 'monster', cost: 1, hp: 4,  atk: 2, spd: 1.8, fly: true, desc: t('Fliegt: Kanonen treffen sie nicht.') },
  skeleton: { name: t('Skelettschar'),    type: 'monster', cost: 2, hp: 3,  atk: 1, spd: 1.3, count: 3, desc: t('Drei Skelette auf einmal.') },
  orc:      { name: t('Ork-Krieger'),     type: 'monster', cost: 2, hp: 13, atk: 3, spd: 1.1, desc: t('Solider Kämpfer.') },
  knight:   { name: t('Schwarzer Ritter'),type: 'monster', cost: 3, hp: 14, atk: 3, spd: 1.0, armor: 1, desc: t('Rüstung: −1 Schaden pro Treffer.') },
  troll:    { name: t('Höhlentroll'),     type: 'monster', cost: 4, hp: 28, atk: 5, spd: 0.8, desc: t('Langsam, aber zäh.') },
  healer:   { name: t('Schamanin'),       type: 'monster', cost: 2, hp: 8,  atk: 1, spd: 1.1, heal: 1.6, desc: t('Heilt Monster in der Nähe.') },
  ram:      { name: t('Rammbock'),        type: 'monster', cost: 3, hp: 18, atk: 8, spd: 0.6, armor: 2, desc: t('Langsam, gepanzert, schwerer Schlag gegen die Burg.') },
  ghost:    { name: t('Spukgeist'),       type: 'monster', cost: 2, hp: 9,  atk: 3, spd: 1.25, dodge: 0.4, desc: t('Durchscheinend: weicht 40 % der Schüsse aus. Flächenschaden trifft immer.') },
  golem:    { name: t('Steingolem'),      type: 'monster', cost: 5, hp: 30, atk: 5, spd: 0.6, armor: 0, unslow: true, desc: t('Riesig und zäh. Verlangsamung wirkt nicht.') },
  drake:    { name: t('Drachenwelpe'),    type: 'monster', cost: 4, hp: 24, atk: 5, spd: 0.95, fly: true, desc: t('Fliegt und hält viel aus.') },
  // Zauber – gehen in den Stack und wirken beim Auslösen auf die Welle
  fireball: { name: t('Feuerball'),   type: 'spell', cost: 2, desc: t('Stärkster Gegnerturm verliert 1 Stufe.'), defend: t('Jedes Monster der Horde verliert 5 Leben.') },
  frost:    { name: t('Eissturm'),    type: 'spell', cost: 2, desc: t('Gegnertürme feuern halb so schnell.'), defend: t('Die Horde läuft 30 % langsamer.') },
  rage:     { name: t('Kriegsschrei'),type: 'spell', cost: 1, desc: t('Alle Monster der Welle: +2 Angriff.'), defend: t('Deine Türme machen 40 % mehr Schaden.') },
  shield:   { name: t('Schutzrune'),  type: 'spell', cost: 2, desc: t('Alle Monster der Welle: +40 % Leben, +1 Rüstung.'), defend: t('Deine Burg erhält 4 Leben.') },
  haste:    { name: t('Eile'),        type: 'spell', cost: 1, desc: t('Die Welle läuft 35 % schneller.'), defend: t('Deine Türme feuern 35 % schneller.') },
  lightning:{ name: t('Kettenblitz'), type: 'spell', cost: 2, desc: t('Gegnertürme sind zu Wellenbeginn 3,5 s gelähmt.'), defend: t('Die Horde ist zu Beginn 2,5 s gelähmt.') },
  fog:      { name: t('Nebelschleier'), type: 'spell', cost: 1, desc: t('Gegnertürme: −50 % Reichweite.'), defend: t('Die Horde läuft 15 % langsamer, deine Türme haben 20 % mehr Reichweite.') },
  curse:    { name: t('Fluch'),       type: 'spell', cost: 2, desc: t('Gegnertürme: −40 % Schaden.'), defend: t('Die Horde hat 1 Rüstung weniger.') },
  // Türme – kommen aufs Feld; gleicher Turm auf gleichen Platz = Stufe +1
  archer:     { name: t('Bogenturm'),   type: 'tower', cost: 2, dmg: 2, rate: 1.25, range: 1.6,  air: true,  desc: t('Trifft Boden und Luft.') },
  cannon:     { name: t('Kanonenturm'), type: 'tower', cost: 3, dmg: 4, rate: 0.55, range: 1.45, air: false, splash: 0.6, desc: t('Flächenschaden, nur Bodenziele.') },
  frosttower: { name: t('Frostturm'),   type: 'tower', cost: 2, dmg: 1, rate: 1.0,  range: 1.35, air: true,  slow: 1.5, desc: t('Verlangsamt Ziele um 45 %.') },
  mage:       { name: t('Magierturm'),  type: 'tower', cost: 3, dmg: 4, rate: 0.7,  range: 1.5,  air: true,  pierce: true, desc: t('Ignoriert Rüstung.') },
  poison:     { name: t('Giftturm'),    type: 'tower', cost: 2, dmg: 1, rate: 0.9,  range: 1.4,  air: true,  poison: 1.2, desc: t('Vergiftet: Schaden über 3 s, ignoriert Rüstung.') },
  flame:      { name: t('Flammenturm'), type: 'tower', cost: 2, dmg: 2, rate: 1.6,  range: 1.2,  air: false, splash: 0.5,  desc: t('Kurze Reichweite, Flammen treffen mehrere Bodenziele.') },
  ballista:   { name: t('Balliste'),    type: 'tower', cost: 3, dmg: 5, rate: 0.45, range: 2.1,  air: true,  heavy: 2, desc: t('Größte Reichweite. Doppelter Schaden gegen gepanzerte Ziele.') },
  // Königskarte – nötig für den Spezialangriff
  king: { name: t('Königskarte'), type: 'king', cost: 3, desc: t('Im vollen Stack: Spezialangriff deines Königs.') },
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
export const STAR_NAME = [t('Gewöhnlich'), t('Selten'), t('Einzigartig'), t('Mythisch'), t('Legendär')];
// Legendäre Karten tragen einen eigenen Namen
const LEGEND_NAMES = {
  goblin: t('Goblin-Häuptling'), bat: t('Vampirfürst'), skeleton: t('Knochenlegion'), orc: t('Ork-Kriegsherr'), knight: t('Todesritter'),
  troll: t('Bergtroll'), healer: t('Hohepriesterin'), ram: t('Belagerungsturm'), ghost: t('Banshee'), drake: t('Urdrache'), golem: t('Titan aus Stein'),
  archer: t('Adlerhorst'), cannon: t('Donnerbastion'), frosttower: t('Eiszitadelle'), mage: t('Arkanspitze'), poison: t('Pestschlund'), ballista: t('Sturmspeer'), flame: t('Höllenschlund'),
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
CARDS.recruit = { name: t('Rekrut'), type: 'monster', cost: 1, hp: 5, atk: 1, spd: 1.2, desc: t('Reserve: füllt dein Deck auf, wenn Karten fehlen.') };

// Wirtschaft: Gold, Booster, Belohnungen
export const ECON = {
  startGold: 200, packPrice: 100, packSize: 5, pity: 10,
  starOdds: [0, 0.2, 0.05, 0.012, 0.002],   // Chance je Karte auf ★2 … ★5 (Rest ★1)
  duelWin: [40, 60, 90, 130, 170, 220, 280], firstClear: 100, duelLoss: 15, perWave: 6, perBoss: 20,
  deckSize: 30,
};

export const KINGS = {
  aldric: { name: t('König Aldric'),    special: t('Schlachtruf'), desc: t('Angriff aller Monster der Welle ×2.') },
  mira:   { name: t('Königin Mira'),    special: t('Sternenfall'), desc: t('Alle gegnerischen Türme verlieren 1 Stufe.') },
  vorn:   { name: t('Nekrokönig Vorn'), special: t('Totenheer'),   desc: t('6 zusätzliche Skelette marschieren mit.') },
  ysolde: { name: t('Königin Ysolde'),  special: t('Eisenwall'),   desc: t('Alle Monster der Welle: +3 Rüstung und 50 % mehr Leben. Deine Burg +4 Leben.') },
};

export const DECK = [
  'goblin', 'goblin', 'goblin', 'bat', 'bat', 'skeleton', 'skeleton',
  'orc', 'orc', 'orc', 'knight', 'knight', 'troll', 'troll',
  'fireball', 'fireball', 'frost', 'rage', 'rage', 'shield', 'haste',
  'archer', 'archer', 'archer', 'cannon', 'cannon', 'frosttower', 'frosttower', 'mage', 'mage',
];

// Deck der Meisterstufen: das Startdeck mit den neueren Karten
export const MASTER_DECK = [
  'goblin', 'goblin', 'ghost', 'bat', 'bat', 'skeleton', 'skeleton',
  'orc', 'orc', 'ghost', 'knight', 'knight', 'troll', 'drake',
  'fireball', 'fireball', 'frost', 'rage', 'fog', 'shield', 'haste',
  'archer', 'archer', 'archer', 'cannon', 'ballista', 'frosttower', 'frosttower', 'mage', 'mage',
];

const mirror = lane => lane.map(([x, z]) => [-x, z]);
const flankL = [[0, -2.5], [-1.5, -2], [-2.7, -1], [-2.7, 1], [-1.5, 2], [0, 2.5]];
const cross = [[0, -2.5], [0, -2], [-2, -2], [-2, 0], [2, 0], [2, 2], [0, 2], [0, 2.5]];
const forkL = [[0, -2.5], [-1.2, -2], [-2.2, -1], [-2.2, 1], [-1.2, 2], [0, 2.5]];
const twinL = [[0, -2.5], [-0.6, -2.1], [-1.25, -1.5], [-1.25, 1.5], [-0.6, 2.1], [0, 2.5]];

export const MAPS = {
  kristall: {
    name: t('Kristall'), rows: [1, 3, 5, 5, 3, 1],
    desc: t('Ein langer Schlangenpfad. Gut für Verteidiger.'), horde: 1,
    lanes: [[[0, -2.5], [0, -2], [1.5, -2], [1.5, -1], [-1.5, -1], [-1.5, 0], [1.5, 0], [1.5, 1], [-1.5, 1], [-1.5, 2], [0, 2], [0, 2.5]]],
  },
  zwilling: {
    name: t('Zwillingspfad'), rows: [1, 2, 1, 1, 2, 1],
    desc: t('Schmales Feld, zwei Wege. Nur 3 Turmplätze je Seite.'), horde: 0.55,
    lanes: [twinL, mirror(twinL)],
  },
  oedland: {
    name: t('Ödland'), rows: [1, 4, 4, 4, 4, 1],
    desc: t('Zwei Wege kreuzen sich in der Mitte. Türme dort treffen beide.'), horde: 0.6,
    lanes: [cross, mirror(cross)],
  },
  flanke: {
    name: t('Doppelflanke'), rows: [1, 3, 5, 5, 3, 1],
    desc: t('Zwei kurze Außenwege. Angreifer sind schnell am König.'), horde: 0.6,
    lanes: [flankL, mirror(flankL)],
  },
  dreizack: {
    name: t('Dreizack'), rows: [1, 2, 4, 4, 2, 1],
    desc: t('Drei Wege: zwei Flanken und ein Pfad mitten durchs Feld.'), horde: 0.5,
    lanes: [forkL, [[0, -2.5], [0, 2.5]], mirror(forkL)],
  },
};

// Schwierigkeitsgrade der KI (Feldzug: in dieser Reihenfolge)
export const DIFFS = {
  knappe:     { name: t('Knappe'),     desc: t('Der Feind zögert und hat weniger Glut.'), energy: -1, kingHp: 24, draw: 1, lazy: 0.35, smart: false },
  ritter:     { name: t('Ritter'),     desc: t('Ein ebenbürtiger Gegner.'),               energy: 0,  kingHp: 30, draw: 1, lazy: 0.08, smart: false },
  kriegsherr: { name: t('Kriegsherr'), desc: t('+1 Glut, stärkere Burg, kontert.'),        energy: 1,  kingHp: 36, draw: 1.25, lazy: 0,    smart: true },
  albtraum:   { name: t('Albtraum'),   desc: t('+2 Glut, Burg mit 44 Leben, kontert.'),     energy: 2,  kingHp: 44, draw: 1.6, lazy: 0,    smart: true },
  // Meisterstufen: erscheinen nacheinander, sobald die vorige Stufe besiegt ist
  blutmond:   { name: t('Blutmond'),     desc: t('Meisterstufe: einzigartige Truppen, erste Mythen, Burg mit 50 Leben.'), energy: 2, kingHp: 50, draw: 1.7, lazy: 0, smart: true, master: true },
  schatten:   { name: t('Schattenkönig'),desc: t('Meisterstufe: viele mythische Karten und eine Legende.'), energy: 2, kingHp: 56, draw: 1.8, lazy: 0, smart: true, master: true },
  weltenende: { name: t('Weltenende'),   desc: t('Meisterstufe: Mythen und Legenden, +3 Glut, Burg mit 64 Leben.'), energy: 3, kingHp: 64, draw: 2, lazy: 0, smart: true, master: true },
};
export const DIFF_ORDER = ['knappe', 'ritter', 'kriegsherr', 'albtraum', 'blutmond', 'schatten', 'weltenende'];

// Endlosmodus: Monster, ab welcher Welle sie kommen, und ihr Wellenpreis
export const HORDE = [['goblin', 1, 1], ['orc', 2, 2], ['bat', 3, 1], ['skeleton', 4, 2], ['healer', 5, 2], ['knight', 6, 3], ['ghost', 7, 2], ['troll', 8, 4], ['ram', 10, 4], ['drake', 12, 4], ['golem', 16, 6]];

// KI-Decks: [Anzahl, Sterne] – so viele Monster/Türme werden auf diese Stufe gehoben
export const AI_STARS = { knappe: [], ritter: [[6, 2]], kriegsherr: [[12, 2], [2, 3]], albtraum: [[10, 3], [4, 4]],
  blutmond: [[23, 3], [4, 4]], schatten: [[23, 3], [8, 4], [1, 5]], weltenende: [[23, 3], [12, 4], [3, 5]] };
