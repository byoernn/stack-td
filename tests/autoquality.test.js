// Automatische Grafik: Schärfe sinkt schrittweise, nur wenn es hilft
import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoQuality, DETAIL } from '../js/autoquality.js';

/** Spielt `seconds` mit der Bildzeit ms(quality, detail) durch und gibt alle Änderungen zurück. */
function run(q, ms, seconds = 60) {
  const out = [];
  for (let t = 0; t < seconds * 1000;) { const d = ms(q.quality, q.detail); t += d; const c = q.add(d); if (c) out.push([c.quality, c.detail]); }
  return out;
}
const pixels = (q, d) => (q === 'low' ? 1 : DETAIL[d] ** 2);

test('Flüssig: nichts ändert sich', () => { assert.deepEqual(run(new AutoQuality('mid'), () => 16.7), []); });

test('31 fps, die Grafik bremst: Schärfe sinkt, bis es flüssig ist, nie auf „niedrig“', () => {
  const q = new AutoQuality('mid'), ms = (s, d) => 32 * pixels(s, d) / DETAIL[0] ** 2;
  assert.deepEqual(run(q, ms), [['mid', 1], ['mid', 2]]);
  assert.ok(ms('mid', 2) <= 22);
});

test('31 fps, das Handy begrenzt selbst: Schärfe kommt zurück und bleibt', () => {
  assert.deepEqual(run(new AutoQuality('mid'), () => 32, 300), [['mid', 1], ['mid', 0]]);
});

test('Starkes Ruckeln: gleich der letzte Schritt, dann „niedrig“', () => {
  assert.deepEqual(run(new AutoQuality('mid'), () => 60), [['mid', 2], ['low', 2]]);
  assert.deepEqual(run(new AutoQuality('high'), () => 60), [['mid', 0], ['mid', 2], ['low', 2]]);
});

test('Ruckelt es erst später in der Welle: zuerst die Schärfe, dann „niedrig“', () => {
  const q = new AutoQuality('mid');
  run(q, () => 32); assert.equal(q.detail, 0);
  assert.deepEqual(run(q, () => 60), [['mid', 2], ['low', 2]]);
});

test('Selbst gewählte Stufe bleibt, nur die Schärfe passt sich an', () => {
  assert.deepEqual(run(new AutoQuality('mid', true), () => 60), [['mid', 2]]);
  assert.deepEqual(run(new AutoQuality('high', true), () => 60), []);
});

test('Einzelne Hänger lösen nichts aus', () => {
  let n = 0; assert.deepEqual(run(new AutoQuality('mid'), () => (n++ % 40 ? 16.7 : 180)), []);
});
