// Vibration auf dem Handy: kurz bei eigenen Aktionen, länger bei Treffern der eigenen Burg. Abschaltbar.
import { cleanVibrate } from './clean.js';

const KEY = 'stacksiege-vibrate';
// Muster in Millisekunden: an, aus, an … Die Zahl davor ist der Rang: Ein stärkeres Muster ersetzt ein schwächeres.
export const PATTERNS = {
  card: [1, [10]], build: [1, [18]], foe: [2, [25]], charged: [3, [25, 50, 25]],
  royal: [4, [40, 40, 80]], castle: [4, [70]], win: [5, [40, 60, 40, 60, 140]], lose: [5, [220]],
};

/** Ordnet einem Ereignis aus G.fx ein Muster zu, sonst ''. */
export function patternFor(e) {
  if (e.t === 'kinghit') return e.pid === 'p' ? 'castle' : 'foe';
  if (e.t === 'royal') return 'royal';
  return ['card', 'build', 'charged'].includes(e.t) && e.pid === 'p' ? e.t : '';
}

export class Haptics {
  constructor({ nav = globalThis.navigator, storage = globalThis.localStorage, now = () => performance.now() } = {}) {
    this.nav = nav; this.storage = storage; this.now = now; this.until = 0; this.rank = 0;
    this.on = true;
    try { this.on = cleanVibrate(storage.getItem(KEY)) === 'on'; } catch { /* egal */ }
  }
  get supported() { return typeof this.nav?.vibrate === 'function'; }

  set(on) {
    this.on = on;
    try { this.storage.setItem(KEY, on ? 'on' : 'off'); } catch { /* egal */ }
    if (on) this.play('build'); else if (this.supported) this.nav.vibrate(0);
  }

  play(name) {
    const [rank, pattern] = PATTERNS[name] || [];
    if (!rank || !this.on || !this.supported) return;
    const t = this.now();
    // Nach jedem Muster 150 ms Ruhe, sonst brummt das Handy bei vielen Treffern durchgehend
    if (t < this.until && rank <= this.rank) return;
    this.rank = rank; this.until = t + pattern.reduce((a, b) => a + b, 0) + 150;
    this.nav.vibrate(pattern);
  }

  handle(events) { for (const e of events) { const p = patternFor(e); if (p) this.play(p); } }
}
