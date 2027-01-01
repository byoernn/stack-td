import { test } from 'node:test';
import assert from 'node:assert/strict';
import {motionPhase,walkPose,flightPose,fallPose} from '../js/gfx/motion.js';
test('Schrittphase aus Wegstrecke, unabhängig von Verlangsamung und Bildrate',()=>{
  const phase=motionPhase(.9,1.8,'orc',.1);
  assert.equal(phase,motionPhase(.9,1.8,'orc',.1));
  assert.ok(motionPhase(.92,1.8,'orc',.1)>phase);
  assert.notEqual(motionPhase(.9,1.8,'goblin',.1),phase);
  assert.ok(motionPhase(.9,2.1,'orc',.1)<phase);
});
test('Stopp, alternierende Schritte und unterschiedliche Gewichtung der Figuren',()=>{
  const p=walkPose('goblin',Math.PI/2,1,1),q=walkPose('goblin',Math.PI/2,1,0);
  assert.ok(p.left>.5&&p.right<-.5);
  assert.equal(q.left,0);assert.ok(Math.abs(q.right)===0);assert.equal(q.pitch,0);
  assert.ok(p.left>walkPose('golem',Math.PI/2,1,1).left);
  assert.ok(Math.abs(p.y)<.1);
});
test('Drache und Fledermaus haben kontinuierliche, unterschiedliche Flügelschläge',()=>{
  const p=flightPose('drake',.4,1), q=flightPose('drake',.40001,1);
  assert.ok(Math.abs(p.wing-q.wing)<.001);assert.notEqual(p.wing,flightPose('bat',.4,1).wing);
  assert.ok(q.y>.9&&q.y<1.1);
});
test('Fallkurve ist absolut, nicht kumulativ: deterministisch und ohne Sprung am Anfang',()=>{
  const start={x:.12,y:.05,z:-.05};
  assert.deepEqual(fallPose(0,start,false),start);
  const mid=fallPose(.7,start,false);fallPose(.4,start,false);assert.deepEqual(fallPose(.7,start,false),mid);
  assert.ok(fallPose(1,start,false).y<mid.y);
  assert.ok(fallPose(1,{...start,y:1},true).y<.1);
});
