// Prozeduraler Sound mit Web Audio: Atmosphäre, Kampftrommeln und Effekte – ohne Audiodateien.
import { cleanSound } from './clean.js';

const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const D_MINOR = [62, 65, 67, 69, 72, 74, 77]; // D4 F4 G4 A4 C5 D5 F5

export class Sound {
  constructor() {
    this.ctx = null; this.last = {}; this.battle = false;
    try { this.mode = cleanSound(localStorage.getItem('stacksiege-sound')); } catch { this.mode = 'all'; }
  }
  get muted() { return this.mode === 'off'; }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = this.mode === 'all' ? 0.5 : 0; this.music.connect(this.master);
    // Hall
    this.verb = c.createConvolver();
    const len = c.sampleRate * 3, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb.buffer = ir;
    this.verbIn = c.createGain(); this.verbIn.gain.value = 0.5; this.verbIn.connect(this.verb); this.verb.connect(this.master);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.ambient();
  }

  setMode(m) {
    this.mode = m;
    try { localStorage.setItem('stacksiege-sound', m); } catch { /* egal */ }
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m === 'off' ? 0 : 0.9, this.ctx.currentTime, 0.1);
    this.music.gain.setTargetAtTime(m === 'all' ? 0.5 : 0, this.ctx.currentTime, 0.3);
  }

  // ---------- Bausteine ----------
  env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone({ type = 'sine', f = 440, f2, dur = 0.3, gain = 0.2, a = 0.005, at = 0, out, rev = 0, filter, q = 1, detune = 0 }) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + a + dur);
    let node = o;
    if (filter) { const fl = c.createBiquadFilter(); fl.type = filter.type || 'lowpass'; fl.frequency.value = filter.f; fl.Q.value = q; node.connect(fl); node = fl; }
    node.connect(g); this.env(g, t, a, dur, gain);
    g.connect(out || this.sfx); if (rev) { const s = c.createGain(); s.gain.value = rev; g.connect(s); s.connect(this.verbIn); }
    o.start(t); o.stop(t + a + dur + 0.05);
  }
  noise({ dur = 0.2, gain = 0.2, type = 'lowpass', f = 1000, f2, q = 1, a = 0.003, at = 0, out, rev = 0 }) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dur);
    s.connect(fl); fl.connect(g); this.env(g, t, a, dur, gain);
    g.connect(out || this.sfx); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.verbIn); }
    s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  }
  ok(key, gap) { const now = this.ctx.currentTime; if ((this.last[key] || 0) + gap > now) return false; this.last[key] = now; return true; }

  // ---------- Atmosphäre und Musik ----------
  ambient() {
    const c = this.ctx;
    // Wind als Grundrauschen
    const w = c.createBufferSource(); w.buffer = this.noiseBuf; w.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.06; lg.gain.value = 260; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    const wg = c.createGain(); wg.gain.value = 0.05; w.connect(bp); bp.connect(wg); wg.connect(this.music); w.start();
    // Komposition: d-Moll, 4/4, je Takt ein Akkord; die Kampfebene kommt während einer Welle dazu
    this.bpm = 66; this.step = 0; this.nextT = c.currentTime + 0.3;
    this.timer = setInterval(() => this.schedule(), 100);
  }

  // Akkorde (MIDI-Grundtöne + Terz/Quint) für 8 Takte
  static PROG = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [50, 53, 57], [43, 46, 50], [45, 49, 52], [50, 53, 57]];
  static MELODY = [ // [Achtel-Position im 8-Takt-Zyklus, MIDI, Länge in Achteln]
    [0, 74, 3], [3, 72, 1], [4, 69, 4], [8, 70, 3], [11, 69, 1], [12, 65, 4], [16, 69, 2], [18, 72, 2], [20, 74, 4],
    [24, 72, 3], [27, 70, 1], [28, 67, 4], [32, 74, 3], [35, 77, 1], [36, 76, 4], [40, 74, 2], [42, 70, 2], [44, 67, 4],
    [48, 69, 3], [51, 70, 1], [52, 73, 4], [56, 74, 8]];

  schedule() {
    const c = this.ctx;
    if (c.state !== 'running') return;
    const e8 = 60 / this.bpm / 2; // Achtel
    while (this.nextT < c.currentTime + 0.35) {
      this.note8(this.step, this.nextT, e8);
      this.step = (this.step + 1) % 64; this.nextT += e8;
    }
  }

  note8(st, t, e8) {
    if (this.mode !== 'all') return;
    const bar = Math.floor(st / 8), pos = st % 8, ch = Sound.PROG[bar], at = t - this.ctx.currentTime;
    const cycle = Math.floor(this.nextCycle ?? 0);
    if (st === 63) this.nextCycle = (this.nextCycle ?? 0) + 1;
    // Streicherfläche je Takt
    if (pos === 0) {
      for (const n of ch) this.string(n, at, e8 * 8.4, 0.022);
      this.tone({ type: 'triangle', f: NOTE(ch[0] - 12), dur: e8 * 7, gain: 0.09, a: 0.08, at, out: this.music, filter: { f: 400 } });
    }
    // Harfen-Arpeggio
    const arp = [0, 1, 2, 1, 0, 2, 1, 2];
    if (pos % 1 === 0 && (this.battle || Math.random() < 0.7)) {
      const n = ch[arp[pos]] + 12 + (pos >= 4 ? 12 : 0);
      this.pluck(n, at, 0.03);
    }
    // Flötenmelodie jeden zweiten Durchlauf
    if (cycle % 2 === 1) for (const [p8, n, len] of Sound.MELODY) if (p8 === st) this.flute(n, at, e8 * len);
    // Kampfebene: Ostinato und Trommeln
    if (this.battle) {
      this.tone({ type: 'sawtooth', f: NOTE(ch[0] - 12), dur: e8 * 0.45, gain: 0.05, a: 0.005, at, out: this.music, filter: { f: 700 } });
      if (pos % 2 === 0) this.tone({ type: 'sawtooth', f: NOTE(ch[0]), dur: e8 * 0.35, gain: 0.025, a: 0.005, at, out: this.music, filter: { f: 1200 } });
      if (pos === 0 || pos === 3 || pos === 6) this.tone({ type: 'sine', f: pos === 0 ? 95 : 120, f2: 45, dur: 0.35, gain: pos === 0 ? 0.3 : 0.16, at, out: this.music, rev: 0.3 });
      if (pos === 4) this.noise({ dur: 0.14, gain: 0.07, type: 'bandpass', f: 1800, q: 0.8, at, out: this.music, rev: 0.3 });
      if (bar === 7 && pos >= 4) this.tone({ type: 'sine', f: 140, f2: 60, dur: 0.2, gain: 0.12, at: at + e8 / 2, out: this.music });
    }
  }

  string(n, at, dur, gain) {
    const c = this.ctx, t = c.currentTime + at, g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = 900; fl.Q.value = 0.5;
    for (const d of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = NOTE(n); o.detune.value = d; o.connect(fl); o.start(t); o.stop(t + dur + 0.6); }
    fl.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.35); g.gain.linearRampToValueAtTime(gain * 0.8, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    g.connect(this.music); const s = c.createGain(); s.gain.value = 0.6; g.connect(s); s.connect(this.verbIn);
  }
  pluck(n, at, gain) {
    this.tone({ type: 'triangle', f: NOTE(n), dur: 1.4, gain, a: 0.003, at, out: this.music, rev: 0.7 });
    this.tone({ type: 'sine', f: NOTE(n + 12), dur: 0.5, gain: gain * 0.4, a: 0.003, at, out: this.music });
  }
  flute(n, at, dur) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o.frequency.value = NOTE(n); v.frequency.value = 5.2; vg.gain.value = 5; v.connect(vg); vg.connect(o.detune);
    o.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.12); g.gain.setValueAtTime(0.04, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    g.connect(this.music); const s = c.createGain(); s.gain.value = 0.9; g.connect(s); s.connect(this.verbIn);
    this.noise({ dur: 0.08, gain: 0.006, type: 'bandpass', f: NOTE(n) * 2, q: 4, at, out: this.music });
    for (const x of [o, v]) { x.start(t); x.stop(t + dur + 0.3); }
  }

  setBattle(on) {
    if (!this.ctx || on === this.battle) return;
    this.battle = on;
    this.bpm = on ? 92 : 66;
  }

  // ---------- Effekte ----------
  play(name, o = {}) {
    if (!this.ctx || this.muted) return;
    const A = this;
    switch (name) {
      case 'click': A.tone({ type: 'triangle', f: 900, f2: 600, dur: 0.05, gain: 0.05 }); break;
      case 'card':
        A.noise({ dur: 0.14, gain: 0.18, type: 'highpass', f: 1800, f2: 5000 });
        A.tone({ type: 'sine', f: o.type === 'spell' ? 660 : 180, f2: o.type === 'spell' ? 990 : 120, dur: 0.18, gain: o.type === 'spell' ? 0.05 : 0.12, rev: 0.3 });
        break;
      case 'build':
        A.tone({ type: 'sine', f: 95, f2: 40, dur: 0.4, gain: 0.45 });
        A.noise({ dur: 0.35, gain: 0.2, type: 'lowpass', f: 700, f2: 200 });
        if (o.level > 1) [74, 77, 81].forEach((n, i) => A.tone({ type: 'triangle', f: NOTE(n + (o.level - 2) * 2), dur: 0.6, gain: 0.07, at: 0.08 + i * 0.09, rev: 0.8 }));
        break;
      case 'archer': if (!A.ok('archer', 0.07)) break;
        A.tone({ type: 'triangle', f: 480 + Math.random() * 60, f2: 160, dur: 0.12, gain: 0.08 });
        A.noise({ dur: 0.05, gain: 0.05, type: 'highpass', f: 3000 }); break;
      case 'cannon': if (!A.ok('cannon', 0.12)) break;
        A.noise({ dur: 0.6, gain: 0.35, type: 'lowpass', f: 1200, f2: 150, rev: 0.4 });
        A.tone({ type: 'sine', f: 75, f2: 32, dur: 0.5, gain: 0.5 }); break;
      case 'frosttower': if (!A.ok('frost', 0.1)) break;
        for (let i = 0; i < 3; i++) A.tone({ type: 'sine', f: 1600 + Math.random() * 1400, dur: 0.3, gain: 0.025, at: i * 0.04, rev: 0.9 }); break;
      case 'mage': if (!A.ok('mage', 0.1)) break;
        A.tone({ type: 'sawtooth', f: 1100, f2: 180, dur: 0.28, gain: 0.06, filter: { type: 'bandpass', f: 900 }, q: 3, rev: 0.6 });
        A.tone({ type: 'sine', f: 1320, f2: 1980, dur: 0.2, gain: 0.025, rev: 0.6 }); break;
      case 'ballista': if (!A.ok('ballista', 0.15)) break;
        A.tone({ type: 'triangle', f: 220, f2: 70, dur: 0.22, gain: 0.14 });
        A.noise({ dur: 0.18, gain: 0.12, type: 'bandpass', f: 900, f2: 300, q: 1.2 }); break;
      case 'poison': if (!A.ok('poison', 0.1)) break;
        for (let i = 0; i < 3; i++) A.tone({ type: 'sine', f: 220 + Math.random() * 200, f2: 500 + Math.random() * 300, dur: 0.08, gain: 0.04, at: i * 0.05 }); break;
      case 'flame': if (!A.ok('flame', 0.12)) break;
        A.noise({ dur: 0.3, gain: 0.12, type: 'bandpass', f: 600, f2: 1400, q: 0.8 }); break;
      case 'zap': if (!A.ok('zap', 0.15)) break;
        A.noise({ dur: 0.5, gain: 0.25, type: 'bandpass', f: 2400, f2: 600, q: 1.5, rev: 0.6 });
        A.tone({ type: 'sawtooth', f: 1800, f2: 90, dur: 0.35, gain: 0.06, filter: { f: 3000 }, rev: 0.6 }); break;
      case 'heal': if (!A.ok('heal', 0.4)) break;
        [81, 86, 88].forEach((n, i) => A.tone({ type: 'sine', f: NOTE(n), dur: 0.4, gain: 0.02, at: i * 0.06, rev: 1 })); break;
      case 'coin': [88, 93].forEach((n, i) => A.tone({ type: 'triangle', f: NOTE(n), dur: 0.25, gain: 0.06, at: i * 0.07, rev: 0.5 })); break;
      case 'pack':
        A.noise({ dur: 0.5, gain: 0.25, type: 'highpass', f: 1200, f2: 4000 });
        A.tone({ type: 'sine', f: 120, f2: 60, dur: 0.4, gain: 0.3 }); break;
      case 'reveal': {
        const r = o.rarity || 'common', base = { common: 69, rare: 74, epic: 78, legend: 81 }[r];
        A.noise({ dur: 0.12, gain: 0.12, type: 'highpass', f: 2500 });
        A.tone({ type: 'triangle', f: NOTE(base), dur: 0.5, gain: 0.06, rev: 0.8 });
        if (r !== 'common') [base + 4, base + 7, base + 12].forEach((n, i) => A.tone({ type: 'sine', f: NOTE(n), dur: 0.9, gain: r === 'rare' ? 0.03 : 0.05, at: 0.08 + i * 0.08, rev: 1.2 }));
        if (r === 'epic' || r === 'legend') A.horn([base - 24, base - 12], 1.6, 0.08, 0.1);
        break;
      }
      case 'forge':
        for (let i = 0; i < 4; i++) { A.tone({ type: 'sine', f: 1300 + i * 90, dur: 0.4, gain: 0.05, at: i * 0.18, rev: 0.6 }); A.noise({ dur: 0.08, gain: 0.2, type: 'bandpass', f: 3000, q: 3, at: i * 0.18 }); }
        A.horn([50, 57, 62], 2, 0.1, 0.75); break;
      case 'hit': if (!A.ok('hit', 0.04)) break;
        A.noise({ dur: 0.06, gain: 0.08, type: 'lowpass', f: 1400 }); break;
      case 'die': if (!A.ok('die', 0.05)) break;
        A.noise({ dur: 0.25, gain: 0.12, type: 'bandpass', f: 500, q: 2 });
        A.tone({ type: 'square', f: 280 + Math.random() * 80, f2: 70, dur: 0.22, gain: 0.03, filter: { f: 1200 } }); break;
      case 'clash':
        [523, 1347, 2120, 3010].forEach((f, i) => A.tone({ type: 'sine', f: f * (0.97 + Math.random() * 0.06), dur: 0.5 - i * 0.08, gain: 0.07 / (i + 1) * 2, rev: 0.4 }));
        A.noise({ dur: 0.08, gain: 0.12, type: 'highpass', f: 2500 }); break;
      case 'kinghit':
        A.tone({ type: 'sine', f: 62, f2: 28, dur: 0.7, gain: 0.6 });
        A.noise({ dur: 0.6, gain: 0.3, type: 'lowpass', f: 600, f2: 120, rev: 0.6 });
        [210, 590, 1130].forEach(f => A.tone({ type: 'sine', f, dur: 0.6, gain: 0.04, rev: 0.6 })); break;
      case 'release':
        for (let i = 0; i < 5; i++) A.tone({ type: 'sine', f: 110, f2: 50, dur: 0.3, gain: 0.25 + i * 0.04, at: i * 0.11 });
        A.horn([50, 57], 0.9, 0.08, 0.5); break;
      case 'charged': A.horn([50, 57], 1.6, 0.13); A.horn([62], 1.2, 0.07, 0.6); break;
      case 'royal':
        A.horn([38, 50, 53, 57, 62], 2.6, 0.12);
        A.tone({ type: 'sine', f: 50, f2: 25, dur: 1.4, gain: 0.6, at: 0.1 });
        A.noise({ dur: 1.6, gain: 0.25, type: 'lowpass', f: 800, f2: 100, at: 0.1, rev: 1 });
        [74, 77, 81, 86].forEach((n, i) => A.tone({ type: 'sawtooth', f: NOTE(n), dur: 2.4, gain: 0.025, a: 0.6, filter: { type: 'bandpass', f: 800 }, q: 2, at: 0.2 + i * 0.05, rev: 1.2 })); break;
      case 'turn': A.tone({ type: 'sine', f: NOTE(74), dur: 1.4, gain: 0.08, rev: 1 }); A.tone({ type: 'sine', f: NOTE(81), dur: 1.2, gain: 0.04, at: 0.12, rev: 1 }); break;
      case 'deny': A.tone({ type: 'square', f: 160, f2: 120, dur: 0.15, gain: 0.04, filter: { f: 800 } }); break;
      case 'win': [62, 66, 69, 74].forEach((n, i) => A.horn([n - 12, n], 1.4 - i * 0.1, 0.09, i * 0.28)); break;
      case 'lose': [62, 60, 57, 50].forEach((n, i) => A.horn([n - 12], 1.4, 0.1, i * 0.45)); break;
    }
  }
  horn(notes, dur, gain, at = 0) {
    const c = this.ctx, t = c.currentTime + at;
    for (const n of notes) {
      const o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
      o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = NOTE(n); o2.frequency.value = NOTE(n); o2.detune.value = 8;
      vib.frequency.value = 5; vg.gain.value = 4; vib.connect(vg); vg.connect(o.detune); vg.connect(o2.detune);
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(1400, t + 0.25); fl.frequency.linearRampToValueAtTime(700, t + dur);
      o.connect(fl); o2.connect(fl); fl.connect(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.18); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(this.sfx); const s = c.createGain(); s.gain.value = 0.7; g.connect(s); s.connect(this.verbIn);
      for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + 0.1); }
    }
  }

  // Spielereignisse in Klang übersetzen
  handle(events) {
    if (!this.ctx) return;
    for (const e of events) {
      if (e.t === 'shot') this.play(e.kind);
      else if (e.t === 'hit') this.play('hit');
      else if (e.t === 'boom') this.play(e.big ? 'kinghit' : 'hit');
      else if (['build', 'card', 'die', 'clash', 'kinghit', 'release', 'charged', 'royal', 'zap', 'heal'].includes(e.t)) this.play(e.t, e);
    }
  }
}
