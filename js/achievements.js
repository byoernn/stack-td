// Erfolge, Erfahrung (XP) und Rang. Nach jedem Speichern wird zusätzlich
// localStorage['truegames.progress'] geschrieben (Format v1 des TrueGames-Katalogs).
// Im Browser bleibt der Eintrag ungenutzt; das Spiel hängt nicht von TrueGames ab.
import { CARDS, DIFF_ORDER, KINGS, MAPS, MAX_STAR, STARABLE, starId } from './data.js';
import { Meta, BASES } from './meta.js';
import { cleanRecords } from './clean.js';
import { t } from './i18n.js';
import EN from './lang/en.js';

const store = k => { try { return JSON.parse(localStorage.getItem('stacksiege-' + k)); } catch { return null; } };
const bestWave = () => Math.max(0, ...Object.values(cleanRecords(store('records'))));
const owns = id => Meta.owned(id) > 0;
const anyStar = st => STARABLE.some(b => owns(starId(b, st)));
// N(): markiert deutsche Texte für die Übersetzung, ohne sie sofort zu übersetzen
const N = s => s;
const CHAP = [N('Kapitel 1: Die Grenzwacht'), N('Kapitel 2: Der erste Gegenangriff'), N('Kapitel 3: Volle Wucht'), N('Kapitel 4: Steinmetzkunst'), N('Kapitel 5: Die Krone'), N('Kapitel 6: Kriegsbeute'), N('Kapitel 7: Die Schmiede'), N('Kapitel 8: Der Herr der Grenze')];

// title: deutscher Text (Schlüssel der Übersetzung), done: Bedingung
export const ACHIEVEMENTS = [
  ...CHAP.map((title, i) => ({ id: `chapter_${i + 1}`, title, done: s => s.chaptersWon.includes(i) })),
  ...DIFF_ORDER.map(d => ({ id: `beat_${d}`, title: { knappe: N('Feldzug: Knappe besiegt'), ritter: N('Feldzug: Ritter besiegt'), kriegsherr: N('Feldzug: Kriegsherr besiegt'), albtraum: N('Feldzug: Albtraum besiegt'), blutmond: N('Meisterstufe: Blutmond besiegt'), schatten: N('Meisterstufe: Schattenkönig besiegt'), weltenende: N('Meisterstufe: Weltenende besiegt') }[d], done: s => s.cleared.includes(d) })),
  { id: 'first_booster', title: N('Erster Booster geöffnet'), done: s => s.packs >= 1 },
  { id: 'boosters_25', title: N('25 Booster geöffnet'), done: s => s.packs >= 25 },
  { id: 'forge_first', title: N('Erste Karte geschmiedet'), done: s => (s.forged || 0) >= 1 },
  { id: 'star_3', title: N('Einzigartige Karte besessen'), done: () => anyStar(3) || anyStar(4) || anyStar(5) },
  { id: 'star_5', title: N('Legendäre Karte besessen'), done: () => anyStar(MAX_STAR) },
  { id: 'all_cards', title: N('Alle Grundkarten gesammelt'), done: () => BASES.every(owns) },
  { id: 'endless_10', title: N('10 Wellen gehalten'), done: () => bestWave() >= 10 },
  { id: 'endless_25', title: N('25 Wellen gehalten'), done: () => bestWave() >= 25 },
  { id: 'all_kings', title: N('Mit allen Königen gesiegt'), done: s => Object.keys(KINGS).every(k => s.wins?.kings?.[k]) },
  { id: 'all_maps', title: N('Auf allen Feldern gesiegt'), done: s => Object.keys(MAPS).every(m => s.wins?.maps?.[m]) },
  { id: 'daily_first', title: N('Erste Tagesherausforderung gemeistert'), done: s => (s.daily?.wins || 0) >= 1 },
  { id: 'daily_streak_7', title: N('7 Tage in Folge gemeistert'), done: s => (s.daily?.streak || 0) >= 7 },
];

// Ränge: benötigte XP und Titel
const LEVELS = [
  [0, N('Rekrut')], [150, N('Wachmann')], [400, N('Bogenschütze')], [800, N('Hauptmann')], [1400, N('Ritter')],
  [2200, N('Burgvogt')], [3300, N('Feldherr')], [4800, N('Kriegsherr')], [6800, N('Grenzfürst')], [9500, N('Markgraf')],
  [13000, N('Drachentöter')], [18000, N('Sagenheld')], [25000, N('Bezwinger der Schatten')], [34000, N('Legende der Grenze')],
];
// XP: jedes verdiente Gold zählt 1, jeder Erfolg 100
export function progress() {
  const s = Meta.s, got = ACHIEVEMENTS.filter(a => s.ach?.[a.id]).length;
  const xp = (s.earned || 0) + got * 100;
  let lv = 0; while (lv + 1 < LEVELS.length && xp >= LEVELS[lv + 1][0]) lv++;
  return { xp, level: lv + 1, title: LEVELS[lv][1], next: LEVELS[lv + 1]?.[0] ?? null, floor: LEVELS[lv][0], got, total: ACHIEVEMENTS.length };
}

const both = de => ({ de, en: EN[de] ?? de });
let onUnlock = () => {};
export function onAchievement(fn) { onUnlock = fn; }

// Prüft alle Erfolge, merkt sich den Zeitpunkt des ersten Erreichens und schreibt die Fortschrittsdatei
export function checkAchievements() {
  const s = Meta.s; s.ach ||= {};
  const fresh = [];
  for (const a of ACHIEVEMENTS) if (!s.ach[a.id] && a.done(s)) { s.ach[a.id] = new Date().toISOString(); fresh.push(a); }
  writeProgress();
  for (const a of fresh) {
    onUnlock(a);
    try { window.TrueGames?.event?.({ type: 'achievement', id: a.id }); } catch { /* ohne TrueGames passiert nichts */ }
  }
  return fresh;
}

function writeProgress() {
  const s = Meta.s, p = progress();
  const data = {
    v: 1, updatedAt: new Date().toISOString(), xp: p.xp, level: p.level, levelTitle: both(p.title),
    achievements: ACHIEVEMENTS.map(a => ({ id: a.id, title: both(a.title), unlockedAt: s.ach?.[a.id] || null })),
    stats: {
      bestWave: { label: both(N('Beste Welle')), value: bestWave() },
      chapters: { label: both(N('Story-Kapitel')), value: s.chaptersWon.length },
      campaign: { label: both(N('Feldzug-Stufen besiegt')), value: s.cleared.length },
      boosters: { label: both(N('Booster geöffnet')), value: s.packs },
      cards: { label: both(N('Karten gesammelt')), value: Object.entries(s.coll).filter(([id, n]) => n > 0 && CARDS[id]).length },
    },
  };
  try { localStorage.setItem('truegames.progress', JSON.stringify(data)); } catch { /* egal */ }
}

// Titel in der aktiven Sprache (für die Anzeige im Spiel)
export const achTitle = a => t(a.title);
