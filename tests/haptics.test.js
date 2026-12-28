// Vibration: Zuordnung, Schalter, kein Dauerbrummen
import test from 'node:test';
import assert from 'node:assert/strict';
import { Haptics, PATTERNS, patternFor } from '../js/haptics.js';

const memory = (v) => { const m = new Map(v ? [['stacksiege-vibrate', v]] : []); return { getItem: k => m.get(k) ?? null, setItem: (k, x) => m.set(k, x) }; };
function make(stored) { const calls = [], clock = { t: 1000 }; return { calls, clock, h: new Haptics({ nav: { vibrate: p => calls.push(p) }, storage: memory(stored), now: () => clock.t }) }; }

test('Nur eigene Aktionen und Treffer vibrieren', () => {
  assert.deepEqual([{ t: 'build', pid: 'p' }, { t: 'build', pid: 'e' }, { t: 'kinghit', pid: 'p' }, { t: 'kinghit', pid: 'e' }, { t: 'shot' }].map(patternFor), ['build', '', 'castle', 'foe', '']);
});

test('Viele Treffer: höchstens ein Muster auf einmal, ein stärkeres setzt sich durch', () => {
  const { h, calls, clock } = make();
  h.handle(Array(20).fill({ t: 'kinghit', pid: 'e' })); assert.equal(calls.length, 1);
  h.handle([{ t: 'kinghit', pid: 'p' }]); assert.deepEqual(calls.at(-1), PATTERNS.castle[1]);
  clock.t += 1000; h.handle([{ t: 'kinghit', pid: 'e' }]); assert.equal(calls.length, 3);
});

test('Schalter: aus bleibt aus, auch nach dem Neuladen. Falscher Wert gilt als an', () => {
  const a = make(); a.h.set(false); a.calls.length = 0; a.h.play('win'); assert.equal(a.calls.length, 0);
  assert.equal(make('off').h.on, false); assert.equal(make('<b>').h.on, true);
  assert.equal(new Haptics({ nav: {}, storage: memory() }).supported, false);
});
