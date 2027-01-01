// Lebendes Diorama: Die Oberfläche bleibt an Wegen und Sockeln exakt auf Spielhöhe.
// Nur der nicht bespielbare Rand wird geformt. Alle Dekorationen sind visuell.
import * as THREE from 'three';
import { fbm, rng } from './textures.js';
import { plantGeometry, plantMaterial } from './art.js';
import { glbRockGeometry, glbVegetation } from './diorama-glb.js';

export const BIOMES = {
  kristall: { earth:0x747a45, turf:0x829c4b, rock:0x69767b, cliff:0x56646c, leaf:0xb1c17d, light:0xfff0ce, ambient:0xc2dcf5, water:0x285e72, snow:false, crystal:0x51b9ee },
  zwilling: { earth:0x8c7b51, turf:0x819447, rock:0x8b8b73, cliff:0x646955, leaf:0x799147, light:0xffefd0, ambient:0xc1dbce, water:0x477b72, snow:false },
  oedland: { earth:0xb49a76, turf:0xbbaa70, rock:0x9f907c, cliff:0x8a7863, leaf:0x9b9357, light:0xffe6bc, ambient:0xd9d3ca, snow:false },
  flanke: { earth:0x68605b, turf:0x7d6754, rock:0x686a67, cliff:0x4c4948, leaf:0x76664e, light:0xffd1ab, ambient:0xb3c2c7, lava:0xf35c15 },
  dreizack: { earth:0xc6d4df, turf:0xe9eff0, rock:0x7e96a4, cliff:0x637b8b, leaf:0xa7c8c0, light:0xfff4e4, ambient:0xc1e1ff, water:0x497e9a, snow:true, crystal:0x88d1f6 }
};
const TAU=Math.PI*2;
const color = hex => new THREE.Color(hex);
const clamp = (x, a, b) => Math.max(a, Math.min(b,x));
const noise=(x,z,s)=>fbm((x/40%1+1)%1,(z/40%1+1)%1,s,4,8);

// Weltboden und Dekoration verwenden dieselbe Höhenfunktion.
export function valleyHeight(x,z) {
  const d=Math.hypot(x/10,z/11);
  const rise=clamp((d-0.7)/1.4,0,1);
  return -2.35 + rise*rise*(noise(x,z,17)*6.5 + Math.max(0,d-2.1)*1.5);
}

function geoFrom(pos, cols, ids, uv) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  if(uv) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(ids); g.computeVertexNormals(); return g;
}
function mat(c,other={}) {return new THREE.MeshStandardMaterial({color:c,roughness:.93,...other});}
// Fractured sediment layers: flat rock faces, rounded erosion and tall
// clefts. The same coordinates on adjacent faces receive the same displacement.
export function rockGeo(seed, resolution=4) {
  const authored=glbRockGeometry(seed);if(authored)return authored;
  const g=new THREE.BoxGeometry(2,2,2,resolution,resolution+1,resolution), p=g.attributes.position;
  const a=new Float32Array(p.count*3), c=color(0xffffff), uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const rad=Math.hypot(x,y,z), round=.7+.3/rad;
    const n=noise(x*13+seed,y*9+z*13,seed), n2=noise(x*29+y*9,z*29,seed+21);
    const band=Math.sin(y*17+x*2.7+z*3.1), f=.79+n*.38+n2*.13;
    const cut=.075*Math.sign(band)*Math.pow(Math.abs(band),.65);
    p.setXYZ(i,x*round*f+(y*.10)+(cut*.7),y*round*f+(n2-.5)*.11,z*round*f+cut);
    const k=.74+.25*n2+Math.min(.10,Math.max(0,band*.13));
    c.setRGB(k,k*.99,k*.96);a.set([c.r,c.g,c.b],i*3);
    // Each face tiles separately; the uneven mesh breaks repetitive seams.
    uv.setXY(i,uv.getX(i)*1.1,uv.getY(i)*(1.2+seed%3*.15));
  }
  g.computeVertexNormals();
  g.setAttribute('color',new THREE.BufferAttribute(a,3));
  return g;
}
function mineral(detail,rough=.95) {
  return mat(0xdfd9cd,{vertexColors:true,map:detail.surface.rock,bumpMap:detail.surface.rock,bumpScale:.14,roughness:rough});
}
// One geometry for all crystal instances, with broad elongated facets and a
// bevelled tip. Dark roots make the transparent-looking tips read as crystal.
function crystalGeo(){
  const p=[],c=[],idx=[],N=6, rings=[[-.8,.72],[-.51,1],[.57,.78],[1,.035]];
  rings.forEach(([y,r],j)=>{
    for(let i=0;i<N;i++){const a=i*TAU/N;p.push(Math.cos(a)*r,y,Math.sin(a)*r);
      const k=(j===0?.34:j===1?.54:j===2?.94:1)*(.78+(i%3)*.10);
      c.push(k,k,k);}
  });
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<N;i++){
    const a=j*N+i,b=j*N+(i+1)%N;idx.push(a,a+N,b,b,a+N,b+N);
  }
  return geoFrom(p,c,idx).toNonIndexed();
}
function variedRocks(board,detail,items,shadow=true){
  for(let i=0;i<3;i++)batch(board,rockGeo(30+i,3),mineral(detail),items.filter((_,k)=>k%3===i),shadow);
}

function batch(board,geom,material,items,shadow=true) {
  if(!items.length){if(!geom.userData.shared)geom.dispose();if(!material.userData.shared)material.dispose();return;}
  const m=new THREE.InstancedMesh(geom,material,items.length);
  const dummy=new THREE.Object3D();
  items.forEach((v,i)=>{
    dummy.position.set(v.x,v.y,v.z);
    dummy.rotation.set(v.rx||0,v.r||0,v.rz||0);
    dummy.scale.set(v.sx||1,v.sy||1,v.sz||1);
    dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
    if(v.color)m.setColorAt(i,color(v.color));
  });
  m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingSphere();board.add(m);
}
const distanceSegment=(x,z,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
};
export function buildLandscape(board,G,rows,lanes,S,detail) {
  const b=BIOMES[G.mapId]||BIOMES.kristall, r=rng(43+[...G.mapId].reduce((n,c)=>n+c.charCodeAt(0),0)*23);
  const segments=lanes.flatMap(l=>l.pts.slice(1).map((p,i)=>[l.pts[i].map(v=>v*S),p.map(v=>v*S)]));
  // Auch das Menü hat keine Slots in G; die Platzreserve wird aus rows abgeleitet.
  const slots=rows.flatMap((n,i)=>i===0||i===rows.length-1?[]:Array.from({length:n},(_,k)=>[(k-(n-1)/2)*S,(i-2.5)*S]));
  const clear=(x,z,margin=0)=>!slots.some(([sx,sz])=>Math.hypot(x-sx,z-sz)<.85+margin)
    && !segments.some(([a,c])=>distanceSegment(x,z,a,c)<.58+margin)
    && !([-6.4,6.4].some(c=>Math.abs(x)<1.9+margin&&Math.abs(z-c)<1.55+margin))
    && ! (Math.abs(z)<.15+margin);
  // Bei schmalen Feldern wird das Gelände entlang der echten Wege schmaler.
  const widthAt=z=>{
    const a=clamp(z/S+2.5,0,5), i=Math.floor(a), f=a-i;
    const radial=k=>Math.max(3,((rows[k]||1)-1)*S/2+1.35);
    const w=radial(i)*(1-f)+radial(Math.min(5,i+1))*f;
    const pathWidth=Math.max(0,...segments.filter(([p,q])=>z>=Math.min(p[1],q[1])-.7&&z<=Math.max(p[1],q[1])+.7).map(([p,q])=>Math.max(Math.abs(p[0]),Math.abs(q[0]))+.95));
    return Math.max(w,pathWidth)+.75;
  };
  const Z=8.45, NX=40,NZ=48, p=[],c=[],id=[],uv=[],edge=[];
  const white=color(0xffffff);
  const earth=white.clone().lerp(color(b.earth),.25),turf=white.clone().lerp(color(b.turf),.18);
  const rock=white.clone().lerp(color(b.rock),.22),cliff=white.clone().lerp(color(b.cliff),.36);
  const topMap=detail.surface[b.snow?'snow':b.lava?'rock':G.mapId==='oedland'?'dirt':'turf'];
  for(let j=0;j<=NZ;j++){
    const z=(j/NZ*2-1)*Z,w=widthAt(z);
    for(let i=0;i<=NX;i++){
      const u=i/NX*2-1, x=u*(w+Math.pow(Math.abs(u),3)*(.5*noise(z*2,0,8)-.25));
      const outer=Math.max(Math.abs(u),Math.abs(z)/Z);
      const y=-.065+Math.max(0,outer-.84)*(.7*noise(x,z,3)-.18); // innen eben
      p.push(x,y,z);uv.push(x*.55,z*.55);
      const n=noise(x,z,51),d=noise(x*2,z*2,73);
      const cc=earth.clone().lerp(turf,clamp((n-.27)*1.6,0,1)).multiplyScalar(.82+d*.32);
      if(outer>.88)cc.lerp(rock,clamp((outer-.88)*3.2,0,.4));
      c.push(cc.r,cc.g,cc.b);
      if(i<NX&&j<NZ){const k=j*(NX+1)+i;id.push(k,k+NX+1,k+1,k+1,k+NX+1,k+NX+2);}
    }
  }
  const top=new THREE.Mesh(geoFrom(p,c,id,uv),mat(0xffffff,{vertexColors:true,map:topMap,bumpMap:topMap,bumpScale:.045}));
  top.receiveShadow=true;board.add(top);
  // Eine geschlossene, unregelmäßig gebrochene Felskante; keine sichtbare Brettplatte.
  for(let j=0;j<=NZ;j++)edge.push(j*(NX+1));
  for(let i=1;i<=NX;i++)edge.push(NZ*(NX+1)+i);
  for(let j=NZ-1;j>=0;j--)edge.push(j*(NX+1)+NX);
  for(let i=NX-1;i>0;i--)edge.push(i);
  const vp=[],vc=[],vi=[],vu=[];
  edge.forEach((id,j)=>{
    const x=p[id*3],y=p[id*3+1],z=p[id*3+2],rad=Math.hypot(x,z)||1;
    for(let k=0;k<7;k++){
      const strata=[0,.16,.29,.21,.45,.37,.57];
      const dist=k===0?0:strata[k]+noise(x*7,z*7,k+19)*.46;
      const yy=k===0?y:-.39*k+(noise(x*5,z*5,k+11)-.5)*.32;
      vp.push(x+x/rad*dist,yy,z+z/rad*dist);vu.push(j*.11,yy*.69);
      const q=cliff.clone().lerp(rock,k===0?.37:0).multiplyScalar((k===0?1.04:.75)+noise(x*2,z*2,k+11)*.25);
      vc.push(q.r,q.g,q.b);
      if(k<6){const a=j*7+k,nn=((j+1)%edge.length)*7+k;vi.push(a,nn,a+1,a+1,nn,nn+1);}
    }
  });
  const rim=new THREE.Mesh(geoFrom(vp,vc,vi,vu),mat(0xffffff,{vertexColors:true,map:detail.surface.rock,bumpMap:detail.surface.rock,bumpScale:.1,side:THREE.DoubleSide}));
  rim.receiveShadow=rim.castShadow=true;board.add(rim);

  // Geröll entlang des Randes, außerhalb der Eingabefläche.
  const stones=[],plants=[],bushes=[],cliffPines=[],oakTrees=[],crystals=[];
  for(let i=0;i<170;i++){
    const z=(r()*2-1)*Z,side=r()<.5?-1:1, x=side*(widthAt(z)-.35+r()*.9);
    if(!clear(x,z,.35))continue;
    const s=.14+r()*.45,tint=color(b.rock).lerp(white,.61);
    stones.push({x,y:-.08-r()*.15,z,sx:s*(.9+r()*.4),sy:s*(.52+r()*.62),sz:s,r:r()*TAU,color:tint.getHex()});
    // Short, broken pillars along the rock face, below the gameplay surface.
    if(r()<.58){
      const size=.28+r()*.41, yy=-1.05-r()*.26;
      stones.push({x:x+side*.28,y:yy,z,sx:size*.88,sy:.84+r()*.76,sz:size,r:r()*TAU,rz:(r()-.5)*.12,color:tint.getHex()});
    }
    if(b.crystal&&r()<.15&&clear(x,z,.49)){
      const h=.34+r()*.43;
      for(let j=0;j<4;j++){
        const a=j*TAU/3+r()*.3,scale=j===0?1:.45+r()*.3,d=j===0?0:.18+r()*.1;
        crystals.push({x:x+side*.20+Math.cos(a)*d,y:h*scale*.41,z:z+Math.sin(a)*d,sx:.16*scale,sy:h*scale,sz:.15*scale,r:r()*TAU,rz:j===0?.04:Math.cos(a)*.35,rx:j===0?.03:Math.sin(a)*.35});
      }
    }
  }
  // Dichte Pflanzen zwischen Gebäuden und Wegen. Jede Instanz hält den
  // Sockel und die Laufbahn frei; keine Veränderung an den Koordinaten.
  const lush=G.mapId==='kristall'||G.mapId==='zwilling';
  const lowTint=b.snow?0xb7c6bb:b.lava?0x665342:G.mapId==='oedland'?0xb3a47b:0xffffff;
  for(let i=0;i<(lush?2100:b.snow?850:680);i++){
    const z=(r()*2-1)*(Z-.22), x=(r()*2-1)*(widthAt(z)-.15);
    if(!clear(x,z,.13)||noise(x,z,91)<(lush?.32:.44))continue;
    const size=.65+r()*.85;
    plants.push({x,y:-.032,z,sx:size,sy:size*(b.snow?.48:1),sz:size,r:r()*TAU,color:lowTint});
    if(lush&&r()<.21&&clear(x,z,.47)){
      const s=.65+r()*.65;
      bushes.push({x,y:-.035,z,sx:s,sy:s*.83,sz:s,r:r()*TAU,color:0xffffff});
    }
  }
  // Kleine Bäume nur auf dem Außenrand. Innen bleibt jede Position frei.
  if(lush||b.snow)for(let i=0;i<34;i++){
    const z=(r()*2-1)*Z,side=r()<.5?-1:1,x=side*(widthAt(z)-.41);
    if(Math.abs(z)<1.3||!clear(x,z,.60)||r()<.24)continue;
    const s=.51+r()*.45;
    const tree={x,y:-.04,z,sx:s,sy:s*(.92+r()*.25),sz:s,r:r()*TAU};
    if(lush&&r()<.52)oakTrees.push(tree);else cliffPines.push(tree);
  }
  variedRocks(board,detail,stones);
  batch(board,plantGeometry(.46,.29,3),plantMaterial('grass'),plants,false);
  batch(board,plantGeometry(.78,.51,3),plantMaterial('bush'),bushes,false);
  const pineKind=b.snow?'snowPine':'pine',pine=glbVegetation(pineKind),oak=glbVegetation('oak');
  // Close trees have bark, branches and solid crown volume; the distant
  // forest remains inexpensive atlas billboards. No new gameplay obstacles.
  if(pine)batch(board,pine.geometry,pine.material,cliffPines,true);
  else batch(board,plantGeometry(1.13,2.1,3),plantMaterial(b.snow?'snow-spruce':'spruce'),cliffPines,false);
  if(oak)batch(board,oak.geometry,oak.material,oakTrees,true);
  else batch(board,plantGeometry(1.13,1.7,3),plantMaterial('spruce'),oakTrees,false);
  if(crystals.length)batch(board,crystalGeo(),mat(b.crystal,{vertexColors:true,roughness:.23,metalness:.22,emissive:b.crystal,emissiveIntensity:.18,flatShading:true,side:THREE.DoubleSide}),crystals);

  // Fluss/Rinne liegt vollständig unter der Spielfläche. Der Shader ist bewusst statisch.
  if(b.water||b.lava) {
    const waterGeo=new THREE.PlaneGeometry(43,38,1,1);waterGeo.rotateX(-Math.PI/2);
    const u=waterGeo.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*8,u.getY(i)*8);
    const wm=new THREE.MeshStandardMaterial({color:b.water||b.lava,roughness:b.lava?.76:.55,metalness:b.lava?0:.08,map:b.lava?detail.map:detail.water,bumpMap:b.lava?detail.bump:detail.waterBump,bumpScale:.012,emissive:b.lava||0,emissiveIntensity:b.lava?.48:0});
    const water=new THREE.Mesh(waterGeo,wm);water.position.y=-1.85;water.receiveShadow=true;board.add(water);
  }
  // Tal und seitliche Felsterrassen rahmen die Szene, ohne Sicht auf Wege zu nehmen.
  const cliffs=[];
  for(let i=0;i<30;i++){
    const side=i%2?1:-1,z=(r()*2-1)*17,x=side*(widthAt(clamp(z,-Z,Z))+3.7+r()*8);
    const y=valleyHeight(x,z),s=.65+r()*1.0;
    const tint=color(b.cliff).lerp(white,.58).getHex();
    cliffs.push({x,y:y+s*.35,z,sx:s*(.75+r()*.45),sy:s*(.9+r()*1.2),sz:s,r:r()*TAU,color:tint});
    cliffs.push({x:x+side*(.4+r()*.8),y:y+s*.12,z:z+.4+r()*.8,sx:s*.65,sy:s*.95,sz:s*.7,r:r()*TAU,color:tint});
  }
  variedRocks(board,detail,cliffs,false);
  return widthAt(0);
}
