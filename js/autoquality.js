// Passt die Grafik an die Bildrate an. Reine Rechnung ohne DOM, damit sie sich testen lässt.
// Auf „mittel“ sinkt zuerst nur die Bildschärfe in Schritten. Erst bei starkem Ruckeln kommt die nächste Grafikstufe.
export const DETAIL = [1.75, 1.5, 1.25];   // höchste Pixeldichte je Schritt auf „mittel“
export const SMOOTH = 22, SLOW = 37;       // Bildzeit in ms: darüber nicht flüssig (45 fps), darüber ruckelt es (27 fps)
const WINDOW = 4000, SETTLE = 800;         // Messdauer, Pause nach jeder Änderung
const GAIN = 0.93;                         // So viel kürzer muss die Bildzeit nach einem Schritt sein

export class AutoQuality {
  /** quality: 'high' | 'mid' | 'low'. fixed: Die Person hat die Stufe selbst gewählt, dann ändert sich nur die Schärfe. */
  constructor(quality, fixed = false) { this.set(quality, fixed); }

  set(quality, fixed) { Object.assign(this, { quality, fixed, detail: 0, before: 0, done: false }); this.reset(); }
  reset() { this.times = []; this.sum = 0; this.wait = SETTLE; }

  /** Bildzeit melden. Gibt null oder { quality, detail, ms } zurück, wenn sich etwas ändern soll. */
  add(ms) {
    if (this.quality === 'low' || ms > 500) return null;
    if (this.wait > 0) { this.wait -= ms; return null; }
    this.times.push(ms); this.sum += ms;
    if (this.sum < WINDOW) return null;
    // Das langsamste Zehntel zählt nicht: einzelne Hänger beim Laden sind kein Dauerzustand
    const t = this.times.sort((a, b) => a - b).slice(0, Math.max(1, Math.floor(this.times.length * 0.9))), avg = t.reduce((a, b) => a + b, 0) / t.length;
    this.reset();
    const next = this.decide(avg);
    if (!next) return null;
    Object.assign(this, next);
    return { quality: this.quality, detail: this.detail, ms: Math.round(avg) };
  }

  decide(avg) {
    const { quality, detail, before, fixed } = this, last = DETAIL.length - 1;
    if (quality === 'high') return avg > SLOW && !fixed ? { quality: 'mid', detail: 0, before: 0 } : null;
    if (avg > SLOW) {
      if (detail < last) return { detail: last, before: 0 };
      return fixed ? null : { quality: 'low' };
    }
    if (this.done) return null;
    // Kein Gewinn: Nicht die Grafik bremst, sondern zum Beispiel der Energiesparmodus. Dann lieber wieder scharf.
    if (before && avg > before * GAIN) return { detail: detail - 1, done: true };
    if (avg <= SMOOTH || detail === last) { this.before = 0; return null; }
    return { detail: detail + 1, before: avg };
  }
}
