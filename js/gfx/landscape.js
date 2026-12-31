// Lebendes Diorama: Die Oberfläche bleibt an Wegen und Sockeln exakt auf Spielhöhe.
// Nur der nicht bespielbare Rand wird geformt. Alle Dekorationen sind visuell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, rng } from './textures.js';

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
function colored(g,c) {
  const a=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(a,3));
  return g;
}
function mixGeometry(gs) { // Dekorationen in je einem Mesh und wenigen Instanzen.
  for(const g of gs) g.deleteAttribute('uv');
  const prepared=gs.map(g=>g.index?g.toNonIndexed():g);
  const merged=mergeGeometries(prepared);
  for(const g of new Set([...prepared,...gs]))g.dispose();
  return merged;
}
function mat(c,other={}) {return new THREE.MeshStandardMaterial({color:c,roughness:.93,...other});}
function rockGeo(seed) {
  const g=new THREE.IcosahedronGeometry(1,2), p=g.attributes.position;
  // Dieselbe Position wird an allen angrenzenden Dreiecken gleich verformt.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=noise(x*6+seed,y*2+z*6,seed);
    const f=.63+n*.78; p.setXYZ(i,x*f,Math.sign(y)*Math.pow(Math.abs(y),.76)*f,z*f);
  }
  g.computeVertexNormals();
  const c=color(0xffffff), a=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const k=.62+.37*noise(p.getX(i)*8,p.getZ(i)*8+p.getY(i)*3,seed+7);
    c.setRGB(k,k*.97,k*.92);a.set([c.r,c.g,c.b],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(a,3));
  return g;
}
function batch(board,geom,material,items,shadow=true) {
  if(!items.length){geom.dispose();if(!material.userData.shared)material.dispose();return;}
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
  const earth=color(b.earth),turf=color(b.turf),rock=color(b.rock),cliff=color(b.cliff);
  for(let j=0;j<=NZ;j++){
    const z=(j/NZ*2-1)*Z,w=widthAt(z);
    for(let i=0;i<=NX;i++){
      const u=i/NX*2-1, x=u*(w+Math.pow(Math.abs(u),3)*(.5*noise(z*2,0,8)-.25));
      const outer=Math.max(Math.abs(u),Math.abs(z)/Z);
      const y=-.07+Math.max(0,outer-.87)*(.6*noise(x,z,3)-.2); // innen eben
      p.push(x,y,z);uv.push(x*.36,z*.36);
      const n=noise(x,z,51),d=noise(x*2,z*2,73);
      const cc=earth.clone().lerp(turf,clamp((n-.27)*1.6,0,1)).multiplyScalar(.82+d*.32);
      if(outer>.88)cc.lerp(rock,clamp((outer-.88)*3.2,0,.4));
      c.push(cc.r,cc.g,cc.b);
      if(i<NX&&j<NZ){const k=j*(NX+1)+i;id.push(k,k+NX+1,k+1,k+1,k+NX+1,k+NX+2);}
    }
  }
  const top=new THREE.Mesh(geoFrom(p,c,id,uv),mat(0xffffff,{vertexColors:true,map:detail.map,bumpMap:detail.bump,bumpScale:.065}));
  top.receiveShadow=true;board.add(top);
  // Eine geschlossene, unregelmäßig gebrochene Felskante; keine sichtbare Brettplatte.
  for(let j=0;j<=NZ;j++)edge.push(j*(NX+1));
  for(let i=1;i<=NX;i++)edge.push(NZ*(NX+1)+i);
  for(let j=NZ-1;j>=0;j--)edge.push(j*(NX+1)+NX);
  for(let i=NX-1;i>0;i--)edge.push(i);
  const vp=[],vc=[],vi=[],vu=[];
  edge.forEach((id,j)=>{
    const x=p[id*3],y=p[id*3+1],z=p[id*3+2],rad=Math.hypot(x,z)||1;
    for(let k=0;k<4;k++){
      const dist=k===0?0:k*.15+noise(x*2,z*2,k+19)*.36;
      const yy=k===0?y:k===1?-.7-noise(x,z,5)*.24:k===2?-1.5-noise(x,z,7)*.4:-2.7;
      vp.push(x+x/rad*dist,yy,z+z/rad*dist);vu.push(j*.15,yy*.7);
      const q=cliff.clone().lerp(rock,k===0?.37:0).multiplyScalar((k===0?1.06:.68)+noise(x,z,k+11)*.4);
      vc.push(q.r,q.g,q.b);
      if(k<3){const a=j*4+k,nn=((j+1)%edge.length)*4+k;vi.push(a,nn,a+1,a+1,nn,nn+1);}
    }
  });
  const rim=new THREE.Mesh(geoFrom(vp,vc,vi,vu),mat(0xffffff,{vertexColors:true,map:detail.map,bumpMap:detail.bump,bumpScale:.12,side:THREE.DoubleSide}));
  rim.receiveShadow=rim.castShadow=true;board.add(rim);

  // Geröll entlang des Randes, außerhalb der Eingabefläche.
  const stones=[],plants=[],flowers=[],crystals=[];
  for(let i=0;i<130;i++){
    const z=(r()*2-1)*Z,side=r()<.5?-1:1, x=side*(widthAt(z)-.35+r()*.9);
    if(!clear(x,z,.35))continue;
    const s=.16+r()*.39;
    stones.push({x,y:-.09-r()*.28,z,sx:s*(.9+r()*.4),sy:s*(.44+r()*.62),sz:s,r:r()*TAU,color:b.rock});
    if(b.crystal&&r()<.23)crystals.push({x:x+side*.25,y:-.03,z,sx:.14+r()*.13,sy:.65+r()*.7,sz:.12+r()*.13,r:r()*TAU,rz:(r()-.5)*.35});
  }
  // Büschel behalten die Wege, Sockel und Reichweitenmarkierungen frei.
  for(let i=0;i<1050;i++){
    const z=(r()*2-1)*(Z-.22), x=(r()*2-1)*(widthAt(z)-.15);
    if(!clear(x,z,.16)||noise(x,z,91)<.38)continue;
    const size=.44+r()*.65;
    plants.push({x,y:-.02,z,sx:size,sy:size*(b.snow?.56:1),sz:size,r:r()*TAU,color:b.leaf});
    if(!b.snow&&!b.lava&&r()<.16)flowers.push({x,y:.02,z,sx:size*.5,sy:size*.7,sz:size*.5,r:r()*TAU,color:r()<.5?0xc1a5d7:0xdace94});
  }
  batch(board,rockGeo(11),mat(0xffffff,{vertexColors:true}),stones);
  const tuft=[],leafA=color(0x67743b),leafB=color(0xb1b977);
  for(let i=0;i<7;i++){
    const a=i*2.399, s=.06+r()*.04, h=.2+r()*.2;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.035,0,0,.035,0,0,.018,h*.68,-s,0,h,-s*1.6,-.024,h*.58,-s],3));g.setIndex([0,1,2,0,2,4,4,2,3]);g.computeVertexNormals();g.rotateY(a);g.translate(Math.sin(a)*s,0,Math.cos(a)*s);tuft.push(colored(g,leafA.clone().lerp(leafB,r())));
  }
  batch(board,mixGeometry(tuft),mat(0xffffff,{vertexColors:true,side:THREE.DoubleSide}),plants,false);
  const petals=[];
  for(let i=0;i<3;i++){
    const a=i*2.4, x=Math.sin(a)*.1,z=Math.cos(a)*.1,h=.24+i*.04;
    petals.push(colored(new THREE.CylinderGeometry(.012,.012,h,4).translate(x,h/2,z),color(0x58713a)));
    petals.push(colored(new THREE.IcosahedronGeometry(.045,0).translate(x,h,z),color(0xffffff)));
  }
  batch(board,mixGeometry(petals),mat(0xffffff,{vertexColors:true}),flowers,false);
  if(crystals.length)batch(board,new THREE.OctahedronGeometry(1),mat(b.crystal,{roughness:.28,metalness:.18,emissive:b.crystal,emissiveIntensity:.3,flatShading:true}),crystals);
  // Fluss/Rinne liegt vollständig unter der Spielfläche. Der Shader ist bewusst statisch.
  if(b.water||b.lava) {
    const waterGeo=new THREE.PlaneGeometry(43,38,1,1);waterGeo.rotateX(-Math.PI/2);
    const u=waterGeo.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*8,u.getY(i)*8);
    const wm=new THREE.MeshStandardMaterial({color:b.water||b.lava,roughness:b.lava?.76:.55,metalness:b.lava?0:.08,map:b.lava?detail.map:detail.water,bumpMap:b.lava?detail.bump:detail.waterBump,bumpScale:.012,emissive:b.lava||0,emissiveIntensity:b.lava?.48:0});
    const water=new THREE.Mesh(waterGeo,wm);water.position.y=-1.85;water.receiveShadow=true;board.add(water);
  }
  // Tal und seitliche Felsterrassen rahmen die Szene, ohne Sicht auf Wege zu nehmen.
  const cliffs=[];
  for(let i=0;i<33;i++){
    const side=i%2?1:-1,z=(r()*2-1)*17,x=side*(widthAt(clamp(z,-Z,Z))+3.7+r()*8);
    const y=valleyHeight(x,z),s=.65+r()*1.1;
    cliffs.push({x,y:y+s*.37,z,sx:s*(.7+r()*.6),sy:s*(.7+r()*1.6),sz:s,r:r()*TAU,color:b.cliff});
  }
  batch(board,rockGeo(31),mat(0xffffff,{vertexColors:true}),cliffs,false);
  return widthAt(0);
}
