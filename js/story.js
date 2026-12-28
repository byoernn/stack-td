// Story-Modus: acht Kapitel, die alle Funktionen nacheinander einführen und freischalten.
// opts() liefert die Spieleinstellungen, coach die Hinweise während der Schlacht.
import { DECK } from './data.js';
import { t } from './i18n.js';

const noKing = d => d.filter(id => id !== 'king');
const towersDeck = ['archer', 'archer', 'archer', 'archer', 'archer', 'frosttower', 'frosttower', 'frosttower', 'cannon', 'cannon', 'archer', 'frosttower', 'cannon', 'archer', 'frosttower', 'mage', 'mage', 'archer', 'cannon', 'frosttower'];

// Lernkapitel 2 und 4: wenige Feindtürme und ein früher, steiler Ansturm, damit ein Angriff sie nach rund 10 Runden entscheidet.
// Prüfen mit scripts/story.mjs
const LESSON = { eTowers: 2, surgeFrom: 4, surgeStep: 0.25 };

// Hilfen für die Coach-Bedingungen; h = { G, selId, towers, stack }
export const CHAPTERS = [
  {
    title: t('Die Grenzwacht'), sub: t('Türme bauen'),
    intro: t('Goblins aus den Schattenwäldern rücken auf deine Grenzfeste vor. Noch hast du kein Heer – nur Steinmetze und Bogenschützen. Errichte Türme an der Straße und halte drei Wellen stand.'),
    unlock: t('Freigeschaltet: dein Stack mit 3 Plätzen.'),
    opts: () => ({ mode: 'endless', map: 'kristall', waves: 3, maxLevel: 1, stackMax: 3, pHp: 20, hordeStars: false, deck: towersDeck, rig: { p: ['archer', 'archer', 'frosttower', 'archer', 'cannon'] } }),
    coach: [
      { text: t('Willkommen an der Grenze, Feldherr! Unten liegt deine Hand. Jede Karte kostet <b>Glut</b> – die orangen Steine neben deinem König. Wähle einen <b>Bogenturm</b>.'), target: '#hand', until: h => h.selId() === 'archer' || h.towers() > 0 },
      { text: t('Die leuchtenden Sockel sind frei. Bau den Turm direkt an der Straße – dort trifft er am meisten.'), until: h => h.towers() > 0, back: h => h.selId() !== 'archer' && h.towers() === 0 },
      { text: t('Gut so! Bau weiter, solange du Glut hast. Oben siehst du, was die nächste Welle bringt. Dann ruf die Welle.'), target: '#end', until: h => h.G.phase === 'wave' },
      { text: t('Die Türme feuern von selbst. Was durchkommt, trifft deine Burg. Nach jeder Welle ziehst du neue Karten und bekommst mehr Glut.'), until: h => h.G.phase !== 'wave' },
      { text: t('Halte noch zwei Wellen. Tipp: Fahr mit der Maus über einen Turm (oder tipp ihn an), um Reichweite und Schaden zu sehen.'), next: true },
    ],
    reward: 40,
  },
  {
    title: t('Der erste Gegenangriff'), sub: t('Der Stack'),
    intro: t('Der Goblinhäuptling hat sich in einer kleinen Feste verschanzt. Zeit, zurückzuschlagen! Monster und Zauber legst du in deinen Stack – und schickst sie als Welle los.'),
    unlock: t('Freigeschaltet: Stack mit 5 Plätzen und Zauber.'),
    opts: () => ({ mode: 'duel', map: 'oedland', diff: 'knappe', eHp: 12, ...LESSON, maxLevel: 1, stackMax: 3, noKing: true, deck: noKing(DECK).filter(id => !['fireball', 'frost', 'shield', 'haste', 'rage'].includes(id)), eDeck: noKing(DECK).filter(id => id !== 'troll'), rig: { p: ['archer', 'goblin', 'orc', 'skeleton', 'goblin'], e: ['goblin', 'archer', 'goblin', 'bat', 'orc'] } }),
    coach: [
      { text: t('Jetzt kämpfst du gegen einen anderen Feldherrn. Seine Burg steht oben. Bau zuerst einen <b>Bogenturm</b> auf einen deiner Sockel.'), target: '#hand', until: h => h.towers() > 0 },
      { text: t('Monster wandern in deinen <b>Stack</b>. Tippe den <b>Goblin</b> an, um ihn zu lesen. Tippe noch einmal, um ihn auszuspielen.'), target: '#hand', until: h => h.stack() > 0 },
      { text: t('Der Stack ist Angriff <b>und</b> Verteidigung: Erreichen feindliche Monster deine Burg, kämpfen zuerst die Monster in deinem Stack. Beende jetzt deinen Zug.'), target: '#end', until: h => h.G.turn === 'e' },
      { text: t('Der Feind ist am Zug. Seine Karten werden kurz eingeblendet – so siehst du, was er plant.'), until: h => h.G.turn === 'p' && h.G.phase === 'play' },
      { text: t('Lege weitere Monster in den Stack und drück dann <b>Stack auslösen</b>. Deine Welle marschiert zur feindlichen Burg.'), target: '#release', until: h => h.G.phase === 'wave' && h.G.wave.attacker === 'p' },
      { text: t('Feindliche Türme schießen auf deine Monster, was durchkommt, trifft die Burg. Bring sie zu Fall!'), next: true },
    ],
    reward: 40,
  },
  {
    title: t('Volle Wucht'), sub: t('Laden & Zauber'),
    intro: t('Hinter den Hügeln wartet ein besser gerüsteter Gegner. Ein halber Stack wird nicht reichen. Füllst du alle Plätze und beendest den Zug, ist der Stack geladen – und schlägt mit +50 % zu.'),
    unlock: t('Freigeschaltet: Türme stapeln bis Stufe 3.'),
    opts: () => ({ mode: 'duel', map: 'zwilling', diff: 'knappe', eHp: 14, maxLevel: 1, stackMax: 5, noKing: true, deck: noKing(DECK) }),
    coach: [
      { text: t('<b>Zauber</b> wie Kriegsschrei oder Schutzrune liegen ebenfalls im Stack und stärken beim Auslösen die ganze Welle.'), next: true },
      { text: t('Füll alle <b>5 Plätze</b> und beende dann den Zug: Der Stack ist <b>geladen</b>. Der Gegner bekommt einen Zug Vorwarnung, danach stürmt die Welle mit +50 % Leben und Angriff.'), until: h => h.G.players.p.charged },
      { text: t('Geladen! Jetzt hat der Feind einen Zug zur Verteidigung. Fällt eine Karte aus deinem geladenen Stack bei der Abwehr, ist die Ladung gebrochen.'), until: h => h.G.phase === 'wave' && h.G.wave.attacker === 'p' },
      { text: t('Volle Wucht! Wäge künftig ab: früh und schwach auslösen oder alles laden und eine Vorwarnung riskieren.'), next: true },
    ],
    reward: 40,
  },
  {
    title: t('Steinmetzkunst'), sub: t('Türme stapeln'),
    intro: t('Die Baumeister der Grenzfeste haben gelernt, Türme aufzustocken. Legst du denselben Turm auf einen Sockel, auf dem er schon steht, steigt er eine Stufe – bis zu Stufe 3.'),
    unlock: t('Freigeschaltet: Stack mit 7 Plätzen und deine Königskarte.'),
    opts: () => ({ mode: 'duel', map: 'dreizack', diff: 'knappe', eHp: 14, ...LESSON, maxLevel: 3, stackMax: 5, noKing: true, deck: noKing(DECK), rig: { p: ['archer', 'archer', 'goblin', 'archer', 'orc'] } }),
    coach: [
      { text: t('Bau einen <b>Bogenturm</b> und leg dann einen zweiten Bogenturm auf <b>denselben</b> Sockel.'), target: '#hand', until: h => h.G.slots.some(s => s.side === 'p' && s.tower && s.tower.level >= 2) },
      { text: t('Stufe 2! Mehr Schaden, mehr Reichweite, schnellere Schüsse. Edelsteine am Turm zeigen die Stufe. Gewinne jetzt die Schlacht.'), next: true },
    ],
    reward: 40,
  },
  {
    title: t('Die Krone'), sub: t('Königskarte'),
    intro: t('Dein König reitet selbst an die Front. Liegt seine Königskarte in einem voll geladenen Stack, entfesselt er seinen Spezialangriff. Jeder König hat einen anderen.'),
    unlock: t('Freigeschaltet: Kriegsbeute-Booster. Du erhältst 100 Gold.'),
    opts: () => ({ mode: 'duel', map: 'flanke', diff: 'knappe', eHp: 22, maxLevel: 3, stackMax: 7, deck: DECK }),
    coach: [
      { text: t('Dein Stack hat jetzt <b>7 Plätze</b>. Irgendwann ziehst du die <b>Königskarte</b>. Leg sie in den Stack, füll ihn und lade ihn – dann greift dein König ein.'), next: true },
    ],
    reward: 140,
  },
  {
    title: t('Kriegsbeute'), sub: t('Booster & Deckbau'),
    intro: t('Der Sieg füllt deine Schatzkammer. In der Kriegskammer öffnest du Booster mit neuen Karten – manche mit Sternen, die sie stärker machen. Dann stellst du dein eigenes Deck aus 30 Karten zusammen. Fehlende Plätze füllen Rekruten.'),
    unlock: t('Freigeschaltet: die Schmiede. Du erhältst 4 Goblins dazu.'),
    prep: 'packs',
    opts: m => ({ mode: 'duel', map: 'kristall', diff: 'ritter', eHp: 24, maxLevel: 3, stackMax: 7, deck: m.playDeck() }),
    coach: [{ text: t('Diese Schlacht kämpfst du mit deinem eigenen Deck. Viel Glück!'), next: true }],
    reward: 60, gift: ['goblin', 'goblin', 'goblin', 'goblin'],
  },
  {
    title: t('Die Schmiede'), sub: t('Karten verschmelzen'),
    intro: t('Im Glutofen der Grenzfeste werden fünf gleiche Karten zu einer stärkeren verschmolzen: 5 × ★1 ergeben ★2, 5 × ★2 ergeben ★3 – bis hinauf zu ★5, Legendär. Verschmilz deine Goblins, bevor du ausrückst.'),
    unlock: t('Freigeschaltet: Türme stapeln bis Stufe 5.'),
    prep: 'deck',
    opts: m => ({ mode: 'duel', map: 'zwilling', diff: 'ritter', eHp: 40, pHp: 24, maxLevel: 3, stackMax: 7, deck: m.playDeck() }),
    coach: [{ text: t('Karten mit Sternen sind stärker, kosten aber etwas mehr Glut. Ein gutes Deck mischt große und kleine Karten.'), next: true }],
    reward: 60,
  },
  {
    title: t('Der Herr der Grenze'), sub: t('Bossschlacht'),
    intro: t('Der Kriegsherr der Schattenwälder selbst stellt sich dir – mit verstärkten Karten und einer mächtigen Burg. Deine Türme lassen sich nun bis Stufe 5 stapeln. Besiege ihn, und Feldzug und Endlose Belagerung stehen dir offen.'),
    unlock: t('Freigeschaltet: Feldzug und Endlose Belagerung. Du erhältst 200 Gold.'),
    prep: 'deck',
    opts: m => ({ mode: 'duel', map: 'flanke', diff: 'ritter', eHp: 60, pHp: 22, maxLevel: 5, stackMax: 7, deck: m.playDeck() }),
    coach: [{ text: t('Stapel deine besten Türme bis Stufe 5 und setz alles ein, was du gelernt hast.'), next: true }],
    reward: 200,
  },
];
