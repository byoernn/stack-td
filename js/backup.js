// Spielstand sichern und wiederherstellen: als Code zum Kopieren oder als Datei.
// Enthält alle Einträge „stacksiege-…“ aus dem localStorage: Gold, Sammlung, Deck, Story, Erfolge,
// Rekorde und Einstellungen. Keine Diagnose-Einträge und keine persönlichen Daten.
// Code-Format: SS1<z|p>.<base64url>.<Prüfsumme>; z = deflate-raw komprimiert, p = unkomprimiert.

import { cleanMeta, cleanProgress, cleanQuality, cleanRecords, cleanSound } from './clean.js';
import { fresh } from './meta.js';
import { GAME_KEY } from './resume.js';

const PREFIX = 'stacksiege-';
const KEYS = ['meta', 'progress', 'records', 'lang', 'sound', 'quality'];
const MAX_CODE = 300 * 1024;
export const APP = 'stack-td';
const N = s => s; // Fehlertexte: Schlüssel für t(), übersetzt in der Oberfläche

// FNV-1a, 32 Bit, als 8 Hex-Zeichen: erkennt Tippfehler und abgeschnittene Codes
function fnv(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const b64url = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

/** Liest den aktuellen Spielstand aus dem localStorage. */
export function collect(storage = localStorage) {
  const d = {};
  for (const k of KEYS) { const v = storage.getItem(PREFIX + k); if (v !== null) d[k] = v; }
  return { app: APP, v: 1, at: new Date().toISOString(), d };
}

/** Prüft eine Sicherung. Gibt eine Fehlermeldung (Schlüssel für t()) oder '' zurück. */
export function check(backup) {
  if (!backup || backup.app !== APP || backup.v !== 1 || typeof backup.d !== 'object' || !backup.d) return N('Das ist kein Spielstand von Stack & Siege.');
  let meta;
  try { meta = JSON.parse(backup.d.meta); } catch { return N('Der Spielstand ist beschädigt.'); }
  if (!meta || typeof meta !== 'object' || !meta.coll || typeof meta.coll !== 'object' || !Array.isArray(meta.deck) || typeof meta.gold !== 'number') return N('Der Spielstand ist beschädigt.');
  for (const k of Object.keys(backup.d)) if (!KEYS.includes(k) || typeof backup.d[k] !== 'string') return N('Der Spielstand ist beschädigt.');
  return '';
}

/** Prüft eine Sicherung und ersetzt falsche Felder durch den Standard. Wirft einen Fehler mit Schlüssel für t(). */
function accept(b) {
  const err = check(b); if (err) throw new Error(err);
  const json = (k, fn) => { if (k in b.d) { let v = null; try { v = JSON.parse(b.d[k]); } catch { /* Standard */ } b.d[k] = JSON.stringify(fn(v)); } };
  json('meta', v => cleanMeta(v, fresh())); json('records', cleanRecords); json('progress', cleanProgress);
  if ('sound' in b.d) b.d.sound = cleanSound(b.d.sound);
  if ('quality' in b.d && !cleanQuality(b.d.quality)) delete b.d.quality;
  return b;
}

/** Kurze Übersicht für die Rückfrage vor dem Laden. */
export function summarize(backup) {
  const m = JSON.parse(backup.d.meta);
  return {
    gold: m.gold, cards: Object.values(m.coll).reduce((a, n) => a + (n > 0 ? n : 0), 0),
    story: m.storyDone ? 8 : m.story || 0, cleared: (m.cleared || []).length,
    ach: Object.keys(m.ach || {}).length, at: backup.at,
  };
}

/** Ersetzt den Spielstand. Danach muss die Seite neu laden. */
export function apply(backup, storage = localStorage) {
  for (const k of KEYS) storage.removeItem(PREFIX + k);
  storage.removeItem(GAME_KEY);   // die laufende Partie gehört zum alten Spielstand
  for (const [k, v] of Object.entries(backup.d)) storage.setItem(PREFIX + k, v);
}

/** Spielstand als Code. */
export async function toCode(backup = collect()) {
  const json = JSON.stringify(backup);
  const raw = new TextEncoder().encode(json);
  const zip = canZip();
  const body = b64url(zip ? await pipe(raw, new CompressionStream('deflate-raw')) : raw);
  const head = `SS1${zip ? 'z' : 'p'}`;
  return `${head}.${body}.${fnv(head + body)}`;
}

/** Code oder Dateiinhalt (JSON) zurück in eine Sicherung. Wirft einen Fehler mit Schlüssel für t(). */
export async function fromText(text) {
  const s = String(text || '').trim();
  if (s.length > MAX_CODE) throw new Error(N('Der Code ist zu lang.'));
  if (s.startsWith('{')) {
    let b; try { b = JSON.parse(s); } catch { throw new Error(N('Der Spielstand ist beschädigt.')); }
    return accept(b);
  }
  const code = s.replace(/\s+/g, '');
  const m = /^(SS1[zp])\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})$/.exec(code);
  if (!m) throw new Error(N('Das ist kein gültiger Code.'));
  if (fnv(m[1] + m[2]) !== m[3]) throw new Error(N('Der Code ist unvollständig oder hat einen Tippfehler.'));
  let bytes = unb64url(m[2]);
  if (m[1] === 'SS1z') {
    if (!canZip()) throw new Error(N('Dieser Browser kann den Code nicht lesen. Nutze die Datei.'));
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  }
  let b; try { b = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error(N('Der Spielstand ist beschädigt.')); }
  return accept(b);
}
