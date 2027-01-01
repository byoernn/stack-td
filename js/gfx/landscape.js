// Lebendes Diorama: Die Oberfläche bleibt an Wegen und Sockeln exakt auf Spielhöhe.
// Nur der nicht bespielbare Rand wird geformt. Alle Dekorationen sind visuell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, rng } from './textures.js';
import { plantGeometry, plantMaterial } from './art.js';
import { glbRockGeometry, glbVegetation } from './diorama-glb.js';
import { valleyRelief, rimSurface, cliffSection, CLIFF_LAYERS } from './terrain-profile.js';

export const BIOMES = {
  kristall: { earth:0x8c8455, turf:0x9cba65, rock:0x9ca8a9, cliff:0x77888e, leaf:0xb1c17d, light:0xfff0ce, ambient:0xc2dcf5, water:0x285e72, snow:false, crystal:0x51b9ee },
  zwilling: { earth:0x9d8c63, turf:0x9ead6e, rock:0xaaa79a, cliff:0x838775, leaf:0x799147, light:0xffefd0, ambient:0xc1dbce, water:0x477b72, snow:false },
  oedland: { earth:0xb49a76, turf:0xbbaa70, rock:0x9f907c, cliff:0x8a7863, leaf:0x9b9357, light:0xffe6bc, ambient:0xd9d3ca, snow:false },
  flanke: { earth:0x68605b, turf:0x7d6754, rock:0x686a67, cliff:0x4c4948, leaf:0x76664e, light:0xffd1ab, ambient:0xb3c2c7, lava:0xf35c15 },
  dreizack: { earth:0xc6d4df, turf:0xe9eff0, rock:0x7e96a4, cliff:0x637b8b, leaf:0xa7c8c0, light:0xfff4e4, ambient:0xc1e1ff, water:0x497e9a, snow:true, crystal:0x88d1f6 }
};
const TAU=Math.PI*2;
const color = hex => new THREE.Color(hex);
const clamp = (x, a, b) => Math.max(a, Math.min(b,x));
const noise=(x,z,s)=>fbm((x/40%1+1)%1,(z/40%1+1)%1,s,4,8);

// Weltboden und Dekoration verwenden dieselbe Höhenfunktion.
export function valleyHeight(x,z) { return valleyRelief(x,z,noise); }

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
function mineral(detail,rough=.88) {
  return mat(0xffffff,{vertexColors:true,map:detail.surface.rock,bumpMap:detail.surface.rock,bumpScale:.026,roughness:rough});
}
// Hexagonal prisms have narrow polished chamfers, asymmetric jagged
// tips and darker mineral roots. Opaque facets avoid transparent sorting.
export function crystalGeo(tint,bevel=true,highlight=tint){
  const pos=[],cols=[], angles=[],N=6,base=color(tint),light=color(highlight).lerp(color(0xe4f6ff),.26);
  for(let i=0;i<N;i++){
    const a=i*TAU/N;
    if(bevel)angles.push(a-.08,a+.08);else angles.push(a);
  }
  const rings=[[-.54,.68,0,0],[-.27,1,0,0],[.57,.82,.055,-.035]];
  const vv=rings.map(([y,r,x,z],k)=>angles.map((a,i)=>[x+Math.cos(a)*r*(1+.07*Math.sin(a*3+1)), y+.04*Math.sin(a*3+k),z+Math.sin(a)*r*(1+.05*Math.cos(a*2+1))]));
  const tip=[.21,1.22,-.13],L=angles.length;
  const tri=(a,b,c,side)=>{
    const bright=bevel&&side%2===0;
    const facet=[.63,.88,.46,1,.70,.54][Math.floor(side/(bevel?2:1))%6];
    for(const v of [a,b,c]){
      const h=clamp((v[1]+.54)/1.76,0,1);
      const q=base.clone().multiplyScalar(.21+.80*h).lerp(light,bright?.42+.28*h:.08+.34*h*facet);
      q.multiplyScalar(bright?1.06:facet);
      pos.push(...v);cols.push(q.r,q.g,q.b);
    }
  };
  for(let i=0;i<L;i++){
    const j=(i+1)%L;
    // Outward winding; side and tip triangles use the same shared hue.
    for(let k=0;k<2;k++){
      tri(vv[k][i],vv[k+1][i],vv[k][j],i);
      tri(vv[k][j],vv[k+1][i],vv[k+1][j],i);
    }
    tri(vv[2][i],tip,vv[2][j],i);
    tri(vv[0][i],vv[0][j],[0,-.55,0],i);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.computeVertexNormals();return g;
}
export function crystalMaterial(tint,strength=.16){
  const m=mat(0xffffff,{vertexColors:true,roughness:.19,metalness:.16,emissive:tint,emissiveIntensity:strength,flatShading:true});
  // A small grazing-angle glint from the existing geometry normal and
  // vertex colour, no added texture / refraction / screen-space pass.
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      #ifdef USE_COLOR
      float glint=pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);
      totalEmissiveRadiance += vColor.rgb*(0.15+glint*0.56);
      #endif`);
  };
  m.customProgramCacheKey=()=> 'diorama-crystal-facets-1';
  return m;
}
export function crystalClusterGeometry(tint,highlight=tint) {
  const parts=[];
  for(let i=0;i<5;i++){
    const a=i*2.39,h=1.02-i*.12,r=.20-i*.023;
    const g=crystalGeo(tint,false,highlight);g.scale(r,h,r);g.rotateZ(i?Math.cos(a)*.37:.06);g.rotateX(i?Math.sin(a)*.36:.03);
    g.translate(i?Math.cos(a)*.26:0,h*.45,i?Math.sin(a)*.26:0);parts.push(g);
  }
  const g=mergeGeometries(parts);for(const p of parts)p.dispose();return g;
}
export function animateLandscapeWater(detail,water,springs,t){
  if(water){
    detail.water.offset.set((t*.021)%1,(t*.014)%1);
    detail.waterBump.offset.copy(detail.water.offset);
  }
  // UV increases towards the foot of the falls. Negative offset moves
  // the foam streaks down the rock face; pause (same t) freezes the flow.
  if(springs)detail.flow.offset.set(0,-((t*.53)%1));
}
function variedRocks(board,detail,items,shadow=true){
  for(let i=0;i<3;i++){
    const m=batch(board,rockGeo(30+i,3),mineral(detail),items.filter((_,k)=>k%3===i),shadow);
    if(m)m.name=shadow?'diorama-rock-outcrops':'diorama-valley-terraces';
  }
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
  m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingSphere();board.add(m);return m;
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
  const edgeWidth=z=>widthAt(z)+.16+.20*noise(z*3,0,8)+.11*Math.sin(z*1.32);
  const surfaceY=(x,z)=>rimSurface(x,z,edgeWidth(z),Z,clear,noise);
  const white=color(0xffffff);
  const earth=white.clone().lerp(color(b.earth),.30),turf=white.clone().lerp(color(b.turf),.22);
  const rock=white.clone().lerp(color(b.rock),.14),cliff=white.clone().lerp(color(b.cliff),.27);
  const topMap=detail.surface[b.snow?'snow':b.lava?'rock':G.mapId==='oedland'?'dirt':'turf'];
  for(let j=0;j<=NZ;j++){
    const z=(j/NZ*2-1)*Z,w=edgeWidth(z);
    for(let i=0;i<=NX;i++){
      const u=i/NX*2-1, x=u*w;
      const outer=Math.max(Math.abs(u),Math.abs(z)/Z);
      const y=surfaceY(x,z); // Wege & Bauplätze bleiben eben
      p.push(x,y,z);uv.push(x*.55,z*.55);
      const n=noise(x,z,51),d=noise(x*2,z*2,73);
      const cc=earth.clone().lerp(turf,clamp((n-.27)*1.6,0,1)).multiplyScalar(.89+d*.25);
      if(outer>.88)cc.lerp(rock,clamp((outer-.88)*3.2,0,.4));
      c.push(cc.r,cc.g,cc.b);
      if(i<NX&&j<NZ){const k=j*(NX+1)+i;id.push(k,k+NX+1,k+1,k+1,k+NX+1,k+NX+2);}
    }
  }
  const top=new THREE.Mesh(geoFrom(p,c,id,uv),mat(0xffffff,{vertexColors:true,map:topMap,bumpMap:topMap,bumpScale:.025}));
  top.name='diorama-surface';top.receiveShadow=true;board.add(top);
  // Eine geschlossene, unregelmäßig gebrochene Felskante; keine sichtbare Brettplatte.
  for(let j=0;j<=NZ;j++)edge.push(j*(NX+1));
  for(let i=1;i<=NX;i++)edge.push(NZ*(NX+1)+i);
  for(let j=NZ-1;j>=0;j--)edge.push(j*(NX+1)+NX);
  for(let i=NX-1;i>0;i--)edge.push(i);
  const vp=[],vc=[],vi=[],vu=[],profile=[],normals=[],layers=CLIFF_LAYERS;
  const moss=color(b.snow?0xe1e8ef:b.lava?0x82736e:G.mapId==='oedland'?0xc1a981:0xa6b66b);
  let length=0;
  const perimeter=edge.reduce((sum,id,j)=>{
    const next=edge[(j+1)%edge.length];
    return sum+Math.hypot(p[id*3]-p[next*3],p[id*3+2]-p[next*3+2]);
  },0);
  const uRepeats=Math.max(2,Math.round(perimeter*.37/2)*2);
  // Duplicate the first profile at the UV seam; mirrored tiles have an
  // even period and do not interpolate across the whole perimeter.
  [...edge,edge[0]].forEach((id,j)=>{
    const x=p[id*3],y=p[id*3+1],z=p[id*3+2];
    const prev=edge[(j+edge.length-1)%edge.length],next=edge[(j+1)%edge.length];
    if(j)length+=Math.hypot(x-p[prev*3],z-p[prev*3+2]);
    // Follow the true outward normal of the terrain rather than pointing
    // every column away from the origin. Corners & bays remain continuous.
    const tx=p[next*3]-p[prev*3],tz=p[next*3+2]-p[prev*3+2],tl=Math.hypot(tx,tz)||1;
    const nx=-tz/tl,nz=tx/tl;
    const {points,broad,cleft,cap}=cliffSection(x,z,y,j===edge.length?0:length,perimeter,nx,nz,noise);
    for(let k=0;k<layers;k++){
      const [xx,yy,zz]=points[k];
      vp.push(xx,yy,zz);vu.push(length/perimeter*uRepeats,yy*.40+cap*.10);
      const ledge=k===1||k===3||k===5||k===7;
      const q=cliff.clone().lerp(rock,ledge?.46:.12).multiplyScalar((ledge?.80:.62)+cap*.16);
      q.multiplyScalar(1-(k?cleft*.23:0)+broad*.05);
      // Moss and snow have an irregular edge and reach the upper shelves.
      q.lerp(moss,k===0?.68:k===1&&cap>.27?.48:k===2&&cap>.46?.25:k===3&&cap>.66?.17:0);
      if(k>5)q.multiplyScalar(.83+.12*cap);
      vc.push(q.r,q.g,q.b);
      if(j<edge.length&&k<layers-1){const a=j*layers+k,nn=(j+1)*layers+k;vi.push(a,a+1,nn,a+1,nn+1,nn);}
    }
    if(j<edge.length){profile.push(points);normals.push([nx,nz]);}
  });
  const rim=new THREE.Mesh(geoFrom(vp,vc,vi,vu),mat(0xffffff,{vertexColors:true,map:detail.surface.cliff,bumpMap:detail.surface.cliff,bumpScale:.059}));
  // Weld the duplicated UV seam's normals without losing independent UVs.
  const nr=rim.geometry.attributes.normal,tmp=new THREE.Vector3();
  for(let k=0;k<layers;k++){
    const e=edge.length*layers+k;
    tmp.set(nr.getX(k)+nr.getX(e),nr.getY(k)+nr.getY(e),nr.getZ(k)+nr.getZ(e)).normalize();
    nr.setXYZ(k,tmp.x,tmp.y,tmp.z);nr.setXYZ(e,tmp.x,tmp.y,tmp.z);
  }
  nr.needsUpdate=true;
  rim.name="diorama-cliff";rim.receiveShadow=rim.castShadow=true;board.add(rim);

  // Geröll entlang des Randes, außerhalb der Eingabefläche.
  const stones=[],plants=[],bushes=[],cliffPines=[],oakTrees=[],crystals=[];
  for(let i=0;i<130;i++){
    const z=(r()*2-1)*Z,side=r()<.5?-1:1, x=side*(edgeWidth(z)-.70+r()*.35);
    if(!clear(x,z,.35))continue;
    const s=.095+r()*.34,tint=color(b.rock).lerp(white,.72);
    stones.push({x,y:surfaceY(x,z)+s*.18,z,sx:s*(.9+r()*.4),sy:s*(.52+r()*.62),sz:s,r:r()*TAU,color:tint.getHex()});
    if(b.crystal&&r()<.15&&clear(x,z,.49)){
      const h=.39+r()*.46;
      for(let j=0;j<4;j++){
        const a=j*TAU/3+r()*.3,scale=j===0?1:.45+r()*.3,d=j===0?0:.18+r()*.1;
        const cx=x+side*.12+Math.cos(a)*d,cz=z+Math.sin(a)*d;
        crystals.push({x:cx,y:surfaceY(cx,cz)+h*scale*.58,z:cz,sx:.17*scale,sy:h*scale,sz:.15*scale,r:r()*TAU,rz:j===0?.04:Math.cos(a)*.35,rx:j===0?.03:Math.sin(a)*.35});
      }
    }
  }
  // Large interlocking rock ribs replace isolated rocks floating in the
  // water. All bases intersect the continuous lower wall, up to 20
  // formations in the existing three instanced batches.
  const wetVoids=b.water&&!b.snow?[[-1,-3.3],[1,3.8]]:[];
  let ribs=0;
  for(let j=2;j<edge.length&&ribs<20;j+=8){
    const [x,y,z]=profile[j][4], [nx,nz]=normals[j];
    if(wetVoids.some(([side,z0])=>side*x>0&&Math.abs(z-z0)<1.15))continue;
    const q=.43+r()*.32,sy=.55+r()*.31;
    const tint=color(b.cliff).lerp(white,.65).multiplyScalar(.91+r()*.09);
    stones.push({x:x+nx*.09,y:y-.10,z:z+nz*.09,sx:q,sy,sz:q*(.71+r()*.23),r:Math.atan2(nx,nz)+r()*.4,rz:(r()-.5)*.09,color:tint.getHex()});
    ribs++;
  }
  // Dichte Pflanzen zwischen Gebäuden und Wegen. Jede Instanz hält den
  // Sockel und die Laufbahn frei; keine Veränderung an den Koordinaten.
  const lush=G.mapId==='kristall'||G.mapId==='zwilling';
  const lowTint=b.snow?0xc2d5d9:b.lava?0x88736e:G.mapId==='oedland'?0xd5c39c:0xffffff;
  for(let i=0;i<(lush?2100:b.snow?850:680);i++){
    const z=(r()*2-1)*(Z-.22), x=(r()*2-1)*(edgeWidth(z)-.30);
    if(!clear(x,z,.13)||noise(x,z,91)<(lush?.32:.44))continue;
    const size=.55+r()*.95;
    plants.push({x,y:surfaceY(x,z)+.015,z,sx:size,sy:size*(b.snow?.48:1),sz:size,r:r()*TAU,color:lowTint});
    if(lush&&r()<.30&&clear(x,z,.35)){
      const s=.54+r()*.80;
      bushes.push({x,y:surfaceY(x,z)+.01,z,sx:s,sy:s*.83,sz:s,r:r()*TAU,color:0xffffff});
    }
  }
  // Kleine Bäume nur auf dem Außenrand. Innen bleibt jede Position frei.
  if(lush||b.snow)for(let i=0;i<34;i++){
    const z=(r()*2-1)*Z,side=r()<.5?-1:1,x=side*(edgeWidth(z)-.60);
    if(Math.abs(z)<1.3||!clear(x,z,.60)||r()<.24)continue;
    const s=.51+r()*.45;
    const tree={x,y:surfaceY(x,z)+.02,z,sx:s,sy:s*(.92+r()*.25),sz:s,r:r()*TAU};
    if(lush&&r()<.52)oakTrees.push(tree);else cliffPines.push(tree);
  }
  // Moss, flowers and tufts also root along the rocky lip rather than
  // uniformly covering the playable grass. Only outer, noninteractive cells.
  if(lush||b.snow)for(let j=0;j<edge.length;j+=2){
    const [x,y,z]=profile[j][0],rad=Math.hypot(x,z)||1;
    if(!clear(x,z,.35)||noise(x*5,z*5,94)<.43)continue;
    const sz=.62+r()*.72;
    plants.push({x:x-x/rad*.13,y:y+.025,z:z-z/rad*.13,sx:sz,sy:sz*(b.snow?.33:.8),sz,r:r()*TAU,color:lowTint});
    if(lush&&r()<.45)bushes.push({x:x-x/rad*.25,y:y+.025,z:z-z/rad*.25,sx:sz*.72,sy:sz*.49,sz:sz*.72,r:r()*TAU,color:0xffffff});
  }
  // Paint roots and the transition between the paths, turf and cliff
  // into the existing terrain vertex colours. Once per map; no added
  // texture fetches, transparent AO decals, meshes or render passes.
  const tc=top.geometry.attributes.color,tp=top.geometry.attributes.position;
  const edgeDust=color(b.snow?0xd4e1e8:b.lava?0x9a8175:0xb8a78a);
  const contacts=[...stones.filter(o=>o.y>-.4),...cliffPines,...oakTrees];
  for(let i=0;i<tp.count;i++){
    const x=tp.getX(i),z=tp.getZ(i);
    const v=new THREE.Color().fromBufferAttribute(tc,i);
    let path=Infinity,contact=0;
    for(const [a,d] of segments)path=Math.min(path,distanceSegment(x,z,a,d));
    // Broad earthen shoulders visually connect the raised stone curbs
    // to the soil without altering the playable lane.
    v.lerp(edgeDust,.22*(1-clamp((path-.49)/.72,0,1)));
    for(const o of contacts){
      const rad=Math.max(.22,Math.max(o.sx,o.sz)*.72);
      const d=Math.hypot(x-o.x,z-o.z)/rad;
      if(d<1.6)contact=Math.max(contact,(1-clamp(d/1.6,0,1))**2);
    }
    v.multiplyScalar(1-.27*contact);
    tc.setXYZ(i,v.r,v.g,v.b);
  }
  tc.needsUpdate=true;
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
  if(crystals.length){const cluster=batch(board,crystalGeo(b.crystal),crystalMaterial(b.crystal),crystals);cluster.name="diorama-crystals";}

  const springs=b.water&&!b.snow?[[-1,-3.3],[1,3.8]].map(([side,z0])=>edge.reduce((best,id,i)=>{
    const score=Math.abs(p[id*3+2]-z0)+(Math.sign(p[id*3])!==side?100:0);
    const old=edge[best]*3,oldScore=Math.abs(p[old+2]-z0)+(Math.sign(p[old])!==side?100:0);
    return score<oldScore?i:best;
  },0)):[];
  // Sample the rock envelope at each waterfall height. The chute rests
  // on the broken wall, not in it. The same envelope anchors the foam.
  const flowDistance=(j,y)=>{
    const [x,,z]=profile[j][0],[nx,nz]=normals[j];
    let best=0;
    for(let dj=-1;dj<=1;dj++){
      const p=profile[(j+dj+edge.length)%edge.length];
      for(let k=1;k<layers;k++)if(y<=p[k-1][1]&&y>=p[k][1]){
        const a=p[k-1],d=p[k],t=(a[1]-y)/(a[1]-d[1]||1);
        best=Math.max(best,(a[0]+(d[0]-a[0])*t-x)*nx+(a[2]+(d[2]-a[2])*t-z)*nz);
        break;
      }
    }
    return best+.10;
  };
  const spray=springs.map(j=>{
    const [x,,z]=profile[j][0],[nx,nz]=normals[j],d=Math.max(1.22,flowDistance(j,-1.842));
    return [x+nx*d,z+nz*d];
  });
  // Vertex-painted shore gradient and quiet water: one existing opaque
  // material, no screen-space reflections/double transparent surface.
  if(b.water||b.lava) {
    const waterGeo=new THREE.PlaneGeometry(43,38,48,44);waterGeo.rotateX(-Math.PI/2);
    const u=waterGeo.attributes.uv, pos=waterGeo.attributes.position, tints=[];
    const deep=color(b.lava?0xa72a12:b.snow?0x306376:0x19485f);
    const shallow=color(b.lava?0xff9638:b.snow?0x77acbf:0x4d9d97);
    for(let i=0;i<u.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      u.setXY(i,x*.51,z*.36);
      const shore=Math.max(Math.abs(x)-edgeWidth(clamp(z,-Z,Z))-.53,Math.abs(z)-Z-.53);
      const bank=Math.abs(valleyHeight(x,z)+1.85);
      const k=Math.max(1-clamp(shore/2.5,0,1),.47*(1-clamp(bank/.45,0,1)));
      const tint=deep.clone().lerp(shallow,k*.80).multiplyScalar(.91+.15*noise(x*3,z*3,85));
      for(const [fx,fz] of spray){
        const foam=1-clamp(Math.hypot(x-fx,z-fz)/1.20,0,1);
        tint.lerp(color(0xd0e9e9),foam*foam*.83);
      }
      tints.push(tint.r,tint.g,tint.b);
    }
    waterGeo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    const wm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:b.lava?.76:.36,metalness:b.lava?0:.13,map:b.lava?detail.map:detail.water,bumpMap:b.lava?detail.bump:detail.waterBump,bumpScale:b.lava?.018:.010,emissive:b.lava||0,emissiveIntensity:b.lava?.36:0});
    const water=new THREE.Mesh(waterGeo,wm);water.name="diorama-water";water.position.y=-1.85;water.receiveShadow=true;board.add(water);
  }
  // Rocky springs spill from the lower cliff shelves on the two wet,
  // non-freezing fields. Both streams are a single small mesh; neither
  // touches a lane nor creates a new lighting or transparency pass.
  if(b.water&&!b.snow){
    const fp=[],fc=[],fi=[],fu=[];
    for(const j of springs){
      const base=fp.length/3, a=profile[j], next=profile[(j+1)%edge.length], prev=profile[(j+edge.length-1)%edge.length];
      const tx=next[0][0]-prev[0][0],tz=next[0][2]-prev[0][2],tl=Math.hypot(tx,tz)||1;
      const [x,y,z]=a[0],[nx,nz]=normals[j];
      // The short upper chute emerges from the stone before rounding the
      // ledge. Widen it at the waterline and give the face pale streaks.
      const heights=[y-.055,y-.20,y-.43,y-.76,y-1.10,-1.57,-1.842];
      const ext=[.18,.44,.72,.90,1.03,1.14,1.22].map((d,k)=>Math.max(d,flowDistance(j,heights[k])));
      const widths=[.29,.34,.36,.33,.36,.37,.45];
      for(let k=0;k<heights.length;k++){
        for(let l=0;l<=6;l++){
          const f=l/3-1, ripple=.027*Math.sin(l*2.7+k*1.1);
          const bulge=.075*(1-f*f);
          fp.push(x+nx*(ext[k]+ripple+bulge)+tx/tl*f*widths[k],heights[k]+ripple,z+nz*(ext[k]+ripple+bulge)+tz/tl*f*widths[k]);
          fu.push(l/6,k*.22);
          const shade=color(l===0||l===6?0x70a7b6:l===1||l===4||k===6?0xe0f3f4:0xa4ccd7);
          shade.multiplyScalar(.90+.10*Math.sin(l*2.7+k*1.2));fc.push(shade.r,shade.g,shade.b);
          if(k<heights.length-1&&l<6){const h=base+k*7+l;fi.push(h,h+7,h+1,h+1,h+7,h+8);}
        }
      }
    }
    const falls=new THREE.Mesh(geoFrom(fp,fc,fi,fu),mat(0xffffff,{vertexColors:true,map:detail.flow,roughness:.36,metalness:.06,emissive:0x9ac4d4,emissiveIntensity:.09,side:THREE.DoubleSide}));
    falls.name="diorama-springs";falls.receiveShadow=true;board.add(falls);
  }
  // Tal und seitliche Felsterrassen rahmen die Szene, ohne Sicht auf Wege zu nehmen.
  const cliffs=[];
  for(let i=0;i<24;i++){
    const side=i%2?1:-1,z=(r()*2-1)*20,x=side*(edgeWidth(clamp(z,-Z,Z))+4.8+r()*8.8);
    const y=valleyHeight(x,z),s=.78+r()*.76;
    // Outcrops join in little groups of real angular rock GLBs; muted
    // distant colors and different scales create visible depth.
    const tint=color(b.cliff).lerp(white,.67).getHex();
    cliffs.push({x,y:y+s*.54,z,sx:s*(.78+r()*.42),sy:s*(.82+r()*.94),sz:s,r:r()*TAU,color:tint});
    cliffs.push({x:x+side*(.35+r()*.82),y:y+s*.20,z:z+.35+r()*.8,sx:s*.66,sy:s*.83,sz:s*.76,r:r()*TAU,color:tint});
    if(i%3===0)cliffs.push({x:x-side*.45,y:y+s*.13,z:z-.66,sx:s*.54,sy:s*.42,sz:s*.55,r:r()*TAU,color:tint});
  }
  variedRocks(board,detail,cliffs,false);
  return widthAt(0);
}
