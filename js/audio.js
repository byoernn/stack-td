// Prozeduraler Sound mit Web Audio: Atmosphäre, Kampftrommeln und Effekte – ohne Audiodateien.
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const D_MINOR = [62, 65, 67, 69, 72, 74, 77]; // D4 F4 G4 A4 C5 D5 F5

export class Sound {
  constructor() {
    this.ctx = null; this.last = {}; this.battle = false;
    try { this.muted = localStorage.getItem('stacksiege-mute') === '1'; } catch { this.muted = false; }
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master);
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

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('stacksiege-mute', m ? '1' : '0'); } catch { /* egal */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1);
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

  // ---------- Atmosphäre ----------
  ambient() {
    const c = this.ctx;
    // Wind
    const w = c.createBufferSource(); w.buffer = this.noiseBuf; w.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.06; lg.gain.value = 260; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    const wg = c.createGain(); wg.gain.value = 0.07; w.connect(bp); bp.connect(wg); wg.connect(this.music); w.start();
    const lfo2 = c.createOscillator(), lg2 = c.createGain(); lfo2.frequency.value = 0.11; lg2.gain.value = 0.035; lfo2.connect(lg2); lg2.connect(wg.gain); lfo2.start();
    // Tiefer Drone in D
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; lp.Q.value = 2;
    const dl = c.createOscillator(), dg = c.createGain(); dl.frequency.value = 0.04; dg.gain.value = 90; dl.connect(dg); dg.connect(lp.frequency); dl.start();
    const dv = c.createGain(); dv.gain.value = 0.045; lp.connect(dv); dv.connect(this.music);
    const s = c.createGain(); s.gain.value = 0.4; dv.connect(s); s.connect(this.verbIn);
    for (const [f, d] of [[73.42, -6], [73.42, 6], [110, 3], [55, 0]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(); }
    // Ferne Glocken und Chorflächen
    const bell = () => {
      if (!this.muted) {
        const n = D_MINOR[Math.floor(Math.random() * D_MINOR.length)] - (Math.random() < 0.5 ? 12 : 0);
        this.tone({ type: 'sine', f: NOTE(n), dur: 4, gain: 0.035, a: 1.2, out: this.music, rev: 1.2 });
        this.tone({ type: 'triangle', f: NOTE(n + 7), dur: 3.5, gain: 0.012, a: 1.6, out: this.music, rev: 1.2 });
      }
      setTimeout(bell, 4000 + Math.random() * 6000);
    };
    setTimeout(bell, 2500);
  }

  setBattle(on) {
    if (!this.ctx || on === this.battle) return;
    this.battle = on;
    clearInterval(this.drumT);
    if (!on) return;
    let beat = 0;
    this.drumT = setInterval(() => {
      if (this.muted) return;
      const acc = beat % 4 === 0;
      this.tone({ type: 'sine', f: acc ? 95 : 120, f2: 45, dur: 0.35, gain: acc ? 0.32 : 0.16, out: this.music, rev: 0.3 });
      this.noise({ dur: 0.08, gain: acc ? 0.06 : 0.03, type: 'lowpass', f: 900, out: this.music });
      if (beat % 8 === 6) this.tone({ type: 'sine', f: 140, f2: 60, dur: 0.25, gain: 0.14, at: 0.15, out: this.music });
      beat++;
    }, 330);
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
      else if (['build', 'card', 'die', 'clash', 'kinghit', 'release', 'charged', 'royal'].includes(e.t)) this.play(e.t, e);
    }
  }
}
