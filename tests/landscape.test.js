import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valleyRelief, rimSurface, cliffSection, CLIFF_LAYERS } from '../js/gfx/terrain-profile.js';
const noise=(x,z,s)=>.5+.5*Math.sin(x*.29+z*.37+s*1.7);
test('Landschaft: ebene Bauflächen, niedrige Randmulden und entferntere Bergkämme',()=>{
  let highest=0;
  for(let x=-42;x<=42;x+=.5)for(let z=-42;z<=42;z+=.5){
    if(Math.hypot(x,z)<=42)highest=Math.max(highest,valleyRelief(x,z,noise));
    if(Math.abs(x)<6&&Math.abs(z)<8)assert.ok(valleyRelief(x,z,noise)<-1.6);
  }
  assert.ok(highest<6,'Tal bleibt im Kamerabereich unter 6 Welteinheiten');
  assert.ok(valleyRelief(68,20,noise)>6,'Bergsilhouette beginnt außerhalb des Kamerabereichs');
  for(let x=-8;x<=8;x+=.25)for(let z=-8;z<=8;z+=.25){
    const protectedZone=(x,z)=>Math.abs(x)>2&&Math.abs(z)>1;
    const h=rimSurface(x,z,8,8.45,protectedZone,noise);
    assert.ok(h<=-.065&&h>=-.31);
    if(!protectedZone(x,z))assert.equal(h,-.065);
  }
});
test('Felsprofil: geschlossene Kante, periodische Naht und aufeinander liegende Terrassen',()=>{
  for(let i=0;i<60;i++){
    const a=2*Math.PI*i/60,x=6*Math.cos(a),z=8*Math.sin(a),nx=Math.cos(a),nz=Math.sin(a);
    const out=cliffSection(x,z,-.11,i/60*48,48,nx,nz,noise);
    assert.equal(out.points.length,CLIFF_LAYERS);
    assert.deepEqual(out.points[0],[x,-.11,z]);
    assert.ok(out.points.at(-1)[1]<-2.8);
    for(let k=1;k<out.points.length;k++){
      assert.ok(out.points[k][1]<out.points[k-1][1],'jede Schicht tiefer');
      assert.ok((out.points[k][0]-x)*nx+(out.points[k][2]-z)*nz>0,'Absatz außerhalb der Spielfläche');
      assert.ok(out.points[k].every(Number.isFinite));
    }
  }
  const a=cliffSection(6,-1,-.12,0,48,1,0,noise).points;
  const b=cliffSection(6,-1,-.12,48,48,1,0,noise).points;
  for(let i=0;i<a.length;i++)for(let k=0;k<3;k++)assert.ok(Math.abs(a[i][k]-b[i][k])<1e-10);
});
