// Mehrsprachigkeit nach dem gettext-Prinzip: Der deutsche Text ist der Schlüssel.
// t('Zu wenig Glut.') liefert die Übersetzung der aktiven Sprache, sonst den deutschen Text.
// Platzhalter: t('Welle {n}', { n: 3 }). Kontext nach |, wenn ein deutsches Wort mehrdeutig ist: t('Zauber|pl'). Neue Sprache: eine Tabelle in js/lang/ anlegen und in LANGS eintragen.
import EN from './lang/en.js';

export const LANGS = { de: 'Deutsch', en: 'English' };
const TABLES = { de: null, en: EN };
const KEY = 'stacksiege-lang';

function detect() {
  if (typeof window === 'undefined') return 'de';           // Node (Balance-Tests): immer Deutsch
  try { const s = localStorage.getItem(KEY); if (s && LANGS[s]) return s; } catch { /* egal */ }
  for (const l of navigator.languages || [navigator.language || '']) { const k = String(l).slice(0, 2).toLowerCase(); if (LANGS[k]) return k; }
  return 'de';
}
export const LANG = detect();
const table = TABLES[LANG];
export const missing = new Set();   // fehlende Übersetzungen (Prüfskript)

export function t(de, params) {
  let s = de.replace(/\|\w+$/, '');
  if (table) { const x = table[de]; if (x != null) s = x; else missing.add(de); }
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
  return s;
}
// Zahl im Format der Sprache (1.500 bzw. 1,500)
const nf = new Intl.NumberFormat(LANG);
export const num = n => nf.format(n);
export function setLang(l) {
  if (!LANGS[l] || l === LANG) return;
  try { localStorage.setItem(KEY, l); } catch { /* egal */ }
  location.reload();
}
if (typeof document !== 'undefined') document.documentElement.lang = LANG;

// Statische Texte in index.html: Elemente mit data-i18n (Inhalt) und data-i18n-attr="title,aria-label"
export function translateDom(root = document) {
  if (!table) return;
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const key = el.dataset.i18nKey || (el.dataset.i18nKey = el.innerHTML.replace(/\s+/g, ' ').trim());
    el.innerHTML = t(key);
  }
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    for (const a of el.dataset.i18nAttr.split(',')) { const v = el.getAttribute(a); if (v) el.setAttribute(a, t(v)); }
  }
}
