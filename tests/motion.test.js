import { test } from 'node:test';
import assert from 'node:assert/strict';
import {motionPhase,walkPose,flightPose,fallPose,legRig,solveLeg,legCycle,attackPose} from '../js/gfx/motion.js';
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

test('Knie-IK trifft erreichbares Fußziel, hält Knochenlängen und bleibt endlich',()=>{
  const rig=legRig([0,.33,0],[0,-.16,.045],[0,.055,-.01]);
  for(const [y,z] of [[-.25,.07],[-.20,-.08],[-.27,0]]){
    const {hip,knee}=solveLeg(rig,y,z);
    const a=rig.restA-hip,b=rig.restB-hip-knee;
    assert.ok(Math.abs(-rig.thigh*Math.cos(a)-rig.shin*Math.cos(b)-y)<1e-6);
    assert.ok(Math.abs(rig.thigh*Math.sin(a)+rig.shin*Math.sin(b)-z)<1e-6);
  }
  for(const y of [-20,0,.2])assert.ok(Number.isFinite(solveLeg(rig,y,0).knee));
  for(let i=0;i<100;i++){
    const p=legCycle('orc',i*.1,1,-.01,.08,rig);
    assert.ok(Number.isFinite(p.hip)&&Number.isFinite(p.knee));
  }
  const a=legCycle('orc',0,1,-.01,.08,rig),b=legCycle('orc',2*Math.PI,1,-.01,.08,rig);
  assert.deepEqual(a,b);
});
test('Angriffe beginnen ohne Sprung, unterscheiden sich je Kreaturentyp und sind deterministisch',()=>{
  const start={x:.12,y:.05,z:-.05,armR:-.43,elbowR:-.2,yaw:.07,forward:.01,wing:.2};
  for(const kind of ['goblin','orc','troll','knight','drake','bat','ram','healer','ghost','golem','recruit','skeleton']){
    const p=attackPose(kind,0,start);
    assert.equal(p.armR,start.armR);assert.equal(p.pitch,start.x);assert.equal(p.y,start.y);assert.equal(p.forward,start.forward);
    for(let i=0;i<=100;i++)assert.ok(Object.values(attackPose(kind,i/100,start)).every(Number.isFinite),kind);
  }
  assert.notDeepEqual(attackPose('goblin',.35,start),attackPose('troll',.35,start));
  assert.ok(attackPose('ram',.6,start).log>0);
  assert.ok(attackPose('drake',.6,start).y<attackPose('drake',.30,start).y);
});
