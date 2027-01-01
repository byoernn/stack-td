// Modelle im lebenden Fantasy-Diorama: Türme, Monster, Burgen, Könige, Zauber, Umgebung.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { artTexture } from './art.js';
import { glbUnit, glbTower, glbCastle } from './diorama-glb.js';
import { motionPhase, walkPose, flightPose, fallPose, legCycle, attackPose, ease, mix } from './motion.js';

export const TEAM = { p: 0x6f9fd8, e: 0xd0473b };
const V2 = THREE.Vector2;

// ---------- Materialien (einmalig erzeugt) ----------
export let M = null;
const glows = new Map();
const glow = (r, g, b) => {
  const key = `${r},${g},${b}`;
  if (!glows.has(key)) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false }); m.userData.shared = true; glows.set(key, m); }
  return glows.get(key);
};
export function initMaterials() {
  if (M) return M;
  const stone = T.stoneTex(0xb1a697, 3, 8), stoneD = T.stoneTex(0x80786c, 4, 8), arc = T.stoneTex(0x7d778b, 8, 9), frostS = T.stoneTex(0x8397a7, 9, 8);
  const roofP = T.shingleTex(0x385b88, 5), roofE = T.shingleTex(0x8c4033, 6), wood = T.plankTex(0x95734b, 7), cob = T.cobbleTex(0xb3a38b, 11), ground = T.groundTex(13);
  const metal = T.metalTex(0x9ca1a3, 17), dark = T.metalTex(0x4b5155, 18);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  const skin=T.creatureTex('skin',93),leather=T.creatureTex('leather',42),cloth=T.creatureTex('cloth',53),scale=T.creatureTex('scales',17);
  const surface=(t,k)=>({map:t.map,bumpMap:t.bump,bumpScale:k});
  const rock=artTexture('surfaces/rock.webp',stoneD.map);
  const skinFinish=surface(skin,.012),leatherFinish=surface(leather,.015),clothFinish=surface(cloth,.008),scaleFinish=surface(scale,.017);
  M = {
    stone: std({ map: stone.map, bumpMap: stone.bump, bumpScale: 0.075 }),
    stoneD: std({ map: stoneD.map, bumpMap: stoneD.bump, bumpScale: 0.075 }),
    arcane: std({ map: arc.map, bumpMap: arc.bump, bumpScale: 0.06, roughness: 0.7 }),
    frostStone: std({ map: frostS.map, bumpMap: frostS.bump, bumpScale: 0.06 }),
    roof: { p: std({ map: roofP.map, bumpMap: roofP.bump, bumpScale: 0.075, roughness: 0.8 }), e: std({ map: roofE.map, bumpMap: roofE.bump, bumpScale: 0.075, roughness: 0.8 }) },
    wood: std({ map: wood.map, bumpMap: wood.bump, bumpScale: 0.06 }),
    woodDark: std({ color: 0x3a2818, roughness: 0.85 }),
    cobble: std({ map: cob.map, bumpMap: cob.bump, bumpScale: 0.06 }),
    ground: std({ map: ground.map, bumpMap: ground.bump, bumpScale: 0.075, vertexColors: true }),
    iron: std({ map: metal, metalness: 0.85, roughness: 0.45 }),
    darkSteel: std({ map: dark, metalness: 0.9, roughness: 0.35 }),
    gold: std({ color: 0xc6a060, metalness: 0.72, roughness: 0.37 }),
    bronze: std({ color: 0xa78652, metalness: 0.65, roughness: 0.46 }),
    ice: new THREE.MeshStandardMaterial({ color: 0x79c6eb, emissive: 0x166ea7, emissiveIntensity: 0.58, roughness: 0.2, metalness: 0.16 }),
    orb: new THREE.MeshStandardMaterial({ color:0x9a77d7, emissive:0x7846b8, emissiveIntensity:1.0, roughness:.24, metalness:.16 }), orbSoft: new THREE.MeshStandardMaterial({ color: 0x7a3cc8, emissive: 0x9a4cff, emissiveIntensity: 1.6 }),
    rune: { p: glow(0.3, 0.65, 1.4), e: glow(1.45, 0.35, 0.22) },
    frostRune: glow(0.4, 1.8, 2.6),
    window: glow(3, 1.6, 0.5),
    gem: glow(3, 2.2, 0.6),
    eyeY: glow(4, 3.2, 0.4), eyeR: glow(4, 0.5, 0.2), eyeG: glow(0.6, 4, 1.4), eyeO: glow(4, 1.6, 0.2), eyeB: glow(1.2, 2.4, 4),
    skinGob: std({ ...skinFinish,color: 0x82934e, roughness: 0.84 }), skinOrc: std({ ...skinFinish,color: 0x697b43, roughness: 0.84 }),
    skinTroll: std({ ...surface(leather,.027),color: 0x848b7e, roughness: 0.95 }),
    skin: std({ ...skinFinish,color: 0xd2a487, roughness: 0.81 }),
    trim: std({ color:0xb8ab94, roughness:.94 }), trimDark: std({ color:0x777066,roughness:.96 }),
    darkLeather:std({...leatherFinish,color:0x554435,roughness:.91}),
    bone: std({ ...skinFinish,color: 0xd6cdb4, roughness: 0.8 }), boneDark: std({ color: 0x9a9078, roughness: 0.9 }),
    fur: std({ ...leatherFinish,color: 0x3e302c, roughness: 1 }), membrane: std({ ...skinFinish,color: 0x61463e, roughness: 0.8, side: THREE.DoubleSide }),
    cloth: std({ ...clothFinish,color: 0x3b2f28, roughness: 1, side: THREE.DoubleSide }), leather: std({ ...leatherFinish,color: 0x4f3927, roughness: 0.8 }),
    clothTeam: { p: std({ ...clothFinish,color: 0x365b93, roughness: 1, side: THREE.DoubleSide }), e: std({ ...clothFinish,color: 0x99372c, roughness: 1, side: THREE.DoubleSide }) },
    robeMira: std({ color: 0x2c2448, roughness: 0.9 }), hair: std({ color: 0x6b4a2a, roughness: 1 }), beard: std({ color: 0x8a6a48, roughness: 1 }),
    black: std({ color: 0x0c0c0e, roughness: 1 }),
    robeShaman: std({ ...clothFinish,color: 0x34472d, roughness: 1, side: THREE.DoubleSide }),
    venom: new THREE.MeshStandardMaterial({ color: 0x6cff4a, emissive: 0x3cdc2a, emissiveIntensity: 1.6, roughness: 0.2 }),
    venomGlow: glow(0.9, 3.6, 0.5), bolt: glow(1.6, 2.6, 5), healGlow: glow(1.2, 3.4, 1.2),
    mossStone: std({ map:rock,bumpMap:rock,bumpScale:.035,color:0x9ca48b }),
    rawStone:std({map:rock,bumpMap:rock,bumpScale:.045,color:0xc2bcb1}),
    ghost: new THREE.MeshStandardMaterial({ color: 0xbfd6ff, emissive: 0x5a7cc8, emissiveIntensity: 0.9, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    eyeGhost: glow(1.4, 2.6, 4.5),
    drake: { p: std({ ...scaleFinish,color: 0x36688b, roughness: 0.55, metalness: 0.15 }), e: std({ ...scaleFinish,color: 0xa64634, roughness: 0.55, metalness: 0.15 }) }, drakeBelly: std({ ...scaleFinish,color: 0xc89a5a, roughness: 0.7 }),
    drakeWing: { p: std({ ...skinFinish,color: 0x38698e, roughness: 0.75, side: THREE.DoubleSide }), e: std({ ...skinFinish,color: 0x8e4538, roughness: 0.75, side: THREE.DoubleSide }) },
    fog: new THREE.MeshStandardMaterial({ color: 0xb8c2d2, emissive: 0x4a5668, emissiveIntensity: 0.6, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false, flatShading: true }),
    banner: { p: std({ map: T.bannerTex('#315e99', 'p'), side: THREE.DoubleSide, roughness: 1 }), e: std({ map: T.bannerTex('#993a30', 'e'), side: THREE.DoubleSide, roughness: 1 }) },
    shieldFace: { p: std({ color: 0x4f86c8, roughness: 0.55, metalness: 0.3 }), e: std({ color: 0xc23c30, roughness: 0.55, metalness: 0.3 }) },
    steel: std({ map: metal, color: 0xdfe6ee, metalness: 0.75, roughness: 0.38 }),
    char: std({ color: 0x1a1512, roughness: 1 }),
  };
  for (const v of Object.values(M)) for (const m of v.isMaterial ? [v] : Object.values(v)) m.userData.shared = true;
  return M;
}

// ---------- Speicher: Vorlagen teilen, Eigenes freigeben ----------
/** Gibt Geometrien und Materialien unter o frei. Geteiltes (userData.shared) bleibt. */
export function free(o) {
  o.traverse(c => {
    if (c.isSprite) { if (!c.material.userData.shared) c.material.dispose(); return; }
    if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose();
    for (const m of c.material ? [c.material].flat() : []) if (!m.userData.shared) m.dispose();
    if (c.isInstancedMesh) c.dispose();
    if (c.isSkinnedMesh) c.skeleton.dispose();
  });
}
// Fasst unbewegte Teile derselben Gruppe mit gleichem Material zusammen: viel weniger Zeichenaufrufe.
function compact(root) {
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); });
  for (const g of groups) {
    const by = new Map();
    for (const c of g.children) {
      if (!c.isMesh || c.children.length || c.userData.keep || c.userData.cloth || c.renderOrder) continue;
      c.updateMatrix(); if (c.matrix.determinant() <= 0) continue;
      if (!by.has(c.material)) by.set(c.material, []);
      by.get(c.material).push(c);
    }
    for (const [mat, list] of by) {
      if (list.length < 2) continue;
      const geos = list.map(c => {
        const q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
        if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
        return q.applyMatrix4(c.matrix);
      });
      const m = mesh(mergeGeometries(geos), mat);
      m.castShadow = list.some(c => c.castShadow);
      for (const c of list) { g.remove(c); c.geometry.dispose(); }
      for (const q of geos) q.dispose();
      g.add(m);
    }
  }
  return root;
}
// Farbige Lichtkante in der Farbe der Seite: trennt Freund und Feind und löst Figuren vom Boden
const RIM = { p: new THREE.Color(0.2, 0.7, 1.9), e: new THREE.Color(2.0, 0.35, 0.15) }, rims = new Map();
function rimMat(mat, pid, k) {
  const key = mat.uuid + pid + k;
  if (!rims.has(key)) {
    const m = mat.clone(), col = RIM[pid].clone().multiplyScalar(k);
    m.onBeforeCompile = sh => {
      sh.uniforms.rimCol = { value: col };
      sh.fragmentShader = 'uniform vec3 rimCol;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        { float rimF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0, 1.0), 3.2); outgoingLight += rimCol * rimF; }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'rim';
    m.userData.shared = true; rims.set(key, m);
  }
  return rims.get(key);
}
function rimmed(root, pid, k) {
  root.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent) o.material = rimMat(o.material, pid, k); });
  return root;
}
// Kopie einer Vorlage: Geometrien und Materialien werden geteilt, Verweise in userData zeigen auf die Kopie
function copyOf(tpl) {
  const map = new Map();
  const walk = o => {
    const ud = o.userData; o.userData = {};
    const c = o.clone(false); o.userData = ud; map.set(o, c);
    for (const ch of o.children) c.add(walk(ch));
    return c;
  };
  const re = v => v?.isObject3D ? map.get(v) || v : Array.isArray(v) ? v.map(re) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, re(x)])) : v;
  const out = walk(tpl);
  for (const [o, c] of map) {
    c.userData = re(o.userData);
    if (o.userData.cloth) { c.geometry = o.geometry.clone(); c.geometry.userData = {}; }   // Stoff bewegt seine Punkte selbst
  }
  return out;
}
const templates = new Map();
function template(key, make) {
  if (!templates.has(key)) {
    const o = make();
    o.traverse(c => { if (c.geometry) c.geometry.userData.shared = true; if (c.material) c.material.userData.shared = true; });
    templates.set(key, o);
  }
  return copyOf(templates.get(key));
}

// ---------- Geometrie-Helfer ----------
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg);
const cyl = (rt, rb, h, seg = 10, ...rest) => new THREE.CylinderGeometry(rt, rb, h, seg, ...rest);
const cone = (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sphere = (r, w = 12, h = 8, ...rest) => new THREE.SphereGeometry(r, w, h, ...rest);
function twist(geo, amt) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = y * amt, x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); }
  geo.computeVertexNormals(); return geo;
}
export function roughen(geo, amt, seed = 1) {
  geo = mergeVertices(geo.index ? geo.toNonIndexed() : geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = (T.fbm(((x * 0.37 + 10) % 1 + 1) % 1, ((z * 0.37 + y * 0.21 + 10) % 1 + 1) % 1, seed, 3, 4) - 0.5) * 2 * amt;
    const l = Math.hypot(x, y, z) || 1;
    p.setXYZ(i, x + x / l * n, y + y / l * n, z + z / l * n);
  }
  geo.computeVertexNormals(); return geo;
}
// Gliedmaße mit Gelenk oben: Pivot an (x,y,z), Mesh hängt nach unten
function limb(geo, mat, len, x, y, z = 0) {
  const pv = new THREE.Group(); pv.position.set(x, y, z);
  if(geo.type==='CylinderGeometry'){
    const {radiusTop:r,radiusBottom:rb}=geo.parameters;
    const natural=mat===M.skinGob||mat===M.skinOrc||mat===M.skinTroll||mat===M.skin;
    if(natural){
      // Schulter/Oberschenkel, Gelenk, Unterarm und Handgelenk: eine einzige
      // durchgehende Silhouette, weniger Kugelgelenke im Bild.
      const k=mat===M.skinTroll?1.32:1.16;
      const shape=lathe([[rb*.70,-len*.50],[rb,-len*.42],[rb*k,-len*.19],[r*.83,-len*.02],[r*k,len*.25],[r,len*.44],[r*.76,len*.50]],9);
      geo.dispose();geo=shape;
    }else{
      const joint=mesh(sphere(r*.9,8,6),mat,0,-len*.80,0);joint.scale.y=1.1;pv.add(joint);
    }
  }
  pv.add(mesh(geo,mat,0,-len/2,0));return pv;
}
function eyes(parent, mat, y, z, dx, r = 0.022) {
  parent.add(mesh(sphere(r, 6, 4), mat, -dx, y, z), mesh(sphere(r, 6, 4), mat, dx, y, z));
}


// Gestalt statt reiner Grundkörper: gebrochene Kanten, tragende Werksteine,
// Bogenöffnungen und Wappen. Die Teile werden wie die übrigen Modelle kompakt
// zusammengefasst; keine neuen Materialien pro Objekt.
function beveled(w,h,d,b=.025) {
  b=Math.min(b,w/5,h/5,d/4);
  const a=new THREE.Shape();a.moveTo(-w/2+b,-h/2+b);a.lineTo(w/2-b,-h/2+b);
  a.lineTo(w/2-b,h/2-b);a.lineTo(-w/2+b,h/2-b);a.closePath();
  return new THREE.ExtrudeGeometry(a,{depth:d-b*2,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:1,steps:1,curveSegments:2}).translate(0,0,-(d-b*2)/2);
}
function stoneBlock(g,w,h,d,x,y,z,rot=0,dark=false){
  const m=mesh(beveled(w,h,d,.025),dark?M.trimDark:M.trim,x,y,z);m.rotation.y=rot;g.add(m);return m;
}
function archOpening(g,w,h,z,x=0,y=0,door=false) {
  const sh=new THREE.Shape(),r=w/2;
  sh.moveTo(-r,0);sh.lineTo(r,0);sh.lineTo(r,h-r);
  sh.absarc(0,h-r,r,0,Math.PI,false);sh.lineTo(-r,0);
  const o=mesh(new THREE.ShapeGeometry(sh,12),door?M.wood:M.black,x,y,z);g.add(o);
  if(door){
    for(let i=1;i<5;i++){const xx=x-w/2+w*i/5;g.add(mesh(box(.012,h-r*.72,.012),M.woodDark,xx,y+(h-r*.72)/2,z+.007));}
    for(const dy of [.13,.42])g.add(mesh(box(w*.89,.035,.025),M.iron,x,y+h*dy,z+.016));
  }
  if(w<.18)return; // kleine Schießscharten brauchen keinen schweren Keilsteinrahmen
  for(const a of [-1,1]) for(let j=0;j<3;j++)
    stoneBlock(g,.10,(h-r)/3+.012,.095,x+a*(r+.035),y+(j+.5)*(h-r)/3,z+.012,0,j===0);
  for(let i=0;i<9;i++){
    const a=(i+.5)*Math.PI/9,m=stoneBlock(g,.105,.115,.11,x+Math.cos(a)*(r+.04),y+h-r+Math.sin(a)*(r+.04),z+.025,0,i===4);
    m.rotation.z=a-Math.PI/2;
  }
}
function foldDecoration(parent, decoration) {
  decoration.updateMatrix();
  for(const child of [...decoration.children]){
    child.applyMatrix4(decoration.matrix);
    parent.add(child);
  }
  decoration.removeFromParent();
}
function heraldry(g,pid,w,h,x,y,z,rot=0) {
  const banner=new THREE.Group();banner.position.set(x,y,z);banner.rotation.y=rot;
  const sh=new THREE.Shape();sh.moveTo(-w/2,h/2);sh.lineTo(w/2,h/2);sh.lineTo(w/2,-h*.29);sh.lineTo(0,-h/2);sh.lineTo(-w/2,-h*.29);sh.closePath();
  const geo=new THREE.ShapeGeometry(sh),uv=geo.attributes.uv,ps=geo.attributes.position;
  for(let i=0;i<uv.count;i++)uv.setXY(i,ps.getX(i)/w+.5,ps.getY(i)/h+.5);
  banner.add(mesh(geo,M.banner[pid],0,0,.025));
  const beam=mesh(cyl(.025,.025,w+.11,8),M.bronze,0,h/2+.033,.025);beam.rotation.z=Math.PI/2;banner.add(beam);
  foldDecoration(g,banner);
}
function collar(g,r,y,h,seg=12) {
  g.add(mesh(lathe([[r-.045,0],[r,0.025],[r,h-.02],[r-.025,h]],seg),M.trim,0,y,0));
}
function towerDressing(g,kind,L,pid) {
  const head=g.userData.head;
  const spec={archer:[.43,.95+.28*(L-1)],cannon:[.69,.55+.1*(L-1)],ballista:[.53,.5+.14*(L-1)],mage:[.28,1.55+.3*(L-1)],frosttower:[.24,1.2+.25*(L-1)],poison:[.44,.9+.22*(L-1)],flame:[.5,.7+.16*(L-1)]}[kind];
  if(!spec)return;
  const [r,h]=spec,n=kind==='frosttower'?4:kind==='mage'?6:8;
  collar(g,r+.11,.12,.12,n);collar(g,r+.04,Math.max(.32,h*.55),.07,n);
  for(let i=0;i<n;i++){
    const a=TAU*i/n,rr=r+.015,x=Math.sin(a)*rr,z=Math.cos(a)*rr;
    const foot=stoneBlock(g,.16,.17,.13,x,.27,z,a,true);
    foot.rotation.y=a;
    if(i%2===0&&L>=2) {
      const bh=h*(L>=4?.66:.43);
      stoneBlock(g,.145,bh,.105,x,.23+bh*.5,z,a,false);
      stoneBlock(g,.20,.10,.16,x,.24+bh,z,a,true);
    }
    if(L>=3&&i%2===0)stoneBlock(g,.22,.11,.17,Math.sin(a)*(r+.025),h*.82,Math.cos(a)*(r+.025),a,i%4===0);
  }
  if(kind==='archer'||kind==='cannon'||kind==='ballista'||kind==='flame'||kind==='poison'){
    const face=new THREE.Group();face.position.z=r+.025;g.add(face);
    const ww=kind==='archer'?.19:.25,hh=Math.min(.48,h*.65);
    archOpening(face,ww,hh,0,0,.17,true);foldDecoration(g,face);
    const back=new THREE.Group();back.rotation.y=Math.PI/2;back.position.x=r+.025;g.add(back);
    heraldry(back,pid,.25,Math.min(.4,h*.58),0,.28+hh*.6,.03);foldDecoration(g,back);
  }
  if(kind==='mage'||kind==='frosttower'){
    // Magischer Kern mit gefasstem Energiekristall statt eines freischwebenden Lichtpunkts.
    const rr=kind==='mage'?.34:.27;
    for(let i=0;i<3;i++){
      const ring=mesh(new THREE.TorusGeometry(rr+i*.015,.017,5,28),M.bronze);
      ring.rotation.set(i*Math.PI/3,Math.PI/2+i*Math.PI/4,.2);head.add(ring);
    }
    for(let i=0;i<4;i++){const a=i*Math.PI/2,sh=mesh(new THREE.OctahedronGeometry(.065),M.ice,Math.sin(a)*.31,0,Math.cos(a)*.31);sh.scale.y=1.8;head.add(sh);}
  }
  if(kind==='cannon'||kind==='ballista'){
    for(const a of [-1,1]){
      const brace=mesh(beveled(.12,.32,.38,.015),M.woodDark,a*.26,.13,-.04);brace.rotation.x=.21;head.add(brace);
      head.add(mesh(cyl(.085,.085,.035,10).rotateZ(Math.PI/2),M.bronze,a*.33,.18,.1));
    }
  }
  if(L>=4){ // Upgrade = bauliche Erweiterung, nicht nur mehr Edelsteine
    collar(g,r+.15,h*.83,.13,n);
    for(let i=0;i<n;i+=2){const a=i*TAU/n;stoneBlock(g,.17,.23,.17,Math.sin(a)*(r+.10),h*.86,Math.cos(a)*(r+.10),a,true);}
  }
}
const TAU=Math.PI*2;

// ---------- Türme ----------
function gems(g, level, r, y) {
  for (let i = 0; i < level; i++) {
    const a = (i - (level - 1) / 2) * 0.45;
    const gm = mesh(new THREE.OctahedronGeometry(0.05), M.gem, Math.sin(a) * r, y, Math.cos(a) * r);
    g.add(gm);
  }
}
function teamRing(g, pid, r, y) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 4, 32), M.rune[pid]);
  ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
}
function flag(pid, w = 0.32, h = 0.2) {
  const geo = new THREE.PlaneGeometry(w, h, 8, 3); geo.translate(w / 2, 0, 0);
  const f = mesh(geo, M.clothTeam[pid]); f.userData.cloth = { w, base: geo.attributes.position.array.slice() };
  return f;
}

export function towerModel(kind, level, pid) {
  initMaterials();
  const authored=glbTower(kind,level,pid);if(authored)return authored;
  return template(`t${kind}${level}${pid}`, () => rimmed(compact(buildTower(kind, level, pid)), pid, 0.14));
}
function buildTower(kind, level, pid) {
  const g = new THREE.Group(), head = new THREE.Group();
  g.userData = { head, cloths: [], spinners: [] };
  const L = level;
  if (kind === 'archer') {
    const h = 1.0 + 0.28 * (L - 1);
    g.add(mesh(lathe([[0.56, 0], [0.56, 0.08], [0.48, 0.14], [0.4, h * 0.55], [0.36, h], [0.42, h + 0.05], [0, h + 0.05]], 12), M.stone));
    // Stützbalken und Plattform
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4, b = mesh(box(0.06, 0.4, 0.06), M.woodDark, Math.cos(a) * 0.43, h - 0.12, Math.sin(a) * 0.43);
      b.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(b);
    }
    g.add(mesh(cyl(0.6, 0.58, 0.1, 12), M.wood, 0, h + 0.1));
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.add(mesh(box(0.05, 0.26, 0.05), M.woodDark, Math.cos(a) * 0.55, h + 0.27, Math.sin(a) * 0.55)); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 4, 20), M.woodDark); rail.rotation.x = Math.PI / 2; rail.position.y = h + 0.38; g.add(rail);
    // Schütze
    head.position.y = h + 0.15;
    head.add(mesh(cyl(0.085,0.12,.23,10),M.clothTeam[pid],0,.13));
    head.add(mesh(sphere(.078,12,8),M.skin,0,.32,.018));
    head.add(mesh(lathe([[.09,0],[.10,.026],[.08,.085],[0,.12]],12),M.steel,0,.34,.01));
    for(const a of [-1,1]){const arm=mesh(cyl(.024,.031,.18,7),M.leather,a*.094,.20,.07);arm.rotation.x=1.06;arm.rotation.z=a*.3;head.add(arm);}

    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 4, 12, Math.PI), M.woodDark); bow.position.set(0, 0.22, 0.12); bow.rotation.z = Math.PI / 2; head.add(bow);
    g.add(head);
    // Offene Wehrplattform: der Schütze bleibt aus der Spielkamera sichtbar.
    const roofY=h+.18;
    collar(g,.61,h+.07,.11,12);
    for(let i=0;i<10;i++){
      const a=i/10*TAU;
      if(i%2===0||L>=4)stoneBlock(g,.19,.18,.16,Math.cos(a)*.54,h+.25,Math.sin(a)*.54,Math.PI/2-a,false);
    }
    const pole=mesh(cyl(.018,.021,.64,6),M.woodDark,-.36,roofY+.52,-.30);g.add(pole);
    const f=flag(pid,.39+L*.03,.24);f.position.set(-.36,roofY+.76,-.30);g.add(f);g.userData.cloths.push(f);
    if(L>=3){
      // gedecktes Magazin hinter der Wehrplattform, nicht über dem Schützen.
      const shed=mesh(box(.34,.26,.31),M.wood,0,h+.25,-.33);g.add(shed);
      const roof=mesh(cone(.28,.28,4),M.roof[pid],0,h+.52,-.33);roof.rotation.y=Math.PI/4;g.add(roof);
    }
    gems(g, L, 0.53, 0.2);
  } else if (kind === 'cannon') {
    const h = 0.55 + 0.1 * (L - 1);
    g.add(mesh(lathe([[0.78, 0], [0.78, 0.06], [0.7, 0.12], [0.66, h], [0.74, h + 0.04], [0.74, h + 0.12], [0, h + 0.12]], 14), M.stoneD));
    const n = 12;
    for (let i = 0; i < n; i++) { if (i % 2) continue; const a = i / n * Math.PI * 2, m = mesh(box(0.2, 0.18, 0.14), M.stoneD, Math.cos(a) * 0.68, h + 0.2, Math.sin(a) * 0.68); m.rotation.y = -a; g.add(m); }
    head.position.y = h + 0.14;
    head.add(mesh(box(0.34, 0.12, 0.5), M.wood, 0, 0.07));
    for (const s of [-1, 1]) { const w = mesh(cyl(0.12, 0.12, 0.05, 12), M.woodDark, s * 0.2, 0.1, -0.06); w.rotation.z = Math.PI / 2; head.add(w); }
    const barrels = L >= 3 ? [-0.1, 0.1] : [0];
    for (const bx of barrels) {
      const br = mesh(lathe([[0.0, 0], [0.13, 0], [0.15, 0.06], [0.12, 0.14], [0.1, 0.62], [0.13, 0.66], [0.11, 0.72], [0.06, 0.72]], 12), M.iron, bx, 0.24, -0.12);
      br.rotation.x = Math.PI / 2 - 0.22; head.add(br);
      if (L >= 2) for (const y of [0.3, 0.5]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 4, 12), M.bronze); band.position.set(bx, 0.24 + Math.cos(0.22) * 0 + y * Math.sin(0.22), -0.12 + y * Math.cos(0.22)); band.rotation.x = -0.22; head.add(band); }
    }
    g.add(head);
    const pole = mesh(cyl(0.012, 0.012, 0.7, 4), M.woodDark, 0.6, h + 0.5, 0.3); g.add(pole);
    const f = flag(pid); f.position.set(0.6, h + 0.75, 0.3); g.add(f); g.userData.cloths.push(f);
    gems(g, L, 0.75, 0.12);
  } else if (kind === 'frosttower') {
    const h = 1.2 + 0.25 * (L - 1);
    const ob = mesh(lathe([[0.55, 0], [0.55, 0.14], [0.4, 0.2], [0.4, 0.28], [0.27, 0.34], [0.2, h], [0.0, h + 0.18]], 4), M.frostStone);
    ob.rotation.y = Math.PI / 4; g.add(ob);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2, r = mesh(box(0.03, h * 0.55, 0.02), M.frostRune, Math.cos(a) * 0.23 * 0.75, h * 0.6, Math.sin(a) * 0.23 * 0.75);
      r.rotation.y = -a; r.position.x = Math.sin(a) * 0.2; r.position.z = Math.cos(a) * 0.2; g.add(r);
    }
    head.position.y = h + 0.55;
    const core = mesh(new THREE.OctahedronGeometry(0.22, 0), M.ice); core.scale.set(0.8, 1.7, 0.8); head.add(core);
    const shards = 3 + L;
    for (let i = 0; i < shards; i++) {
      const a = i / shards * Math.PI * 2, s = mesh(new THREE.OctahedronGeometry(0.07, 0), M.ice, Math.cos(a) * 0.42, Math.sin(i * 2.1) * 0.12, Math.sin(a) * 0.42);
      s.scale.y = 2; s.rotation.z = 0.4; head.add(s);
    }
    head.userData.spin = 0.9; g.add(head);
    teamRing(g, pid, 0.5, 0.16);
    gems(g, L, 0.56, 0.08);
  } else if (kind === 'mage') {
    const h = 1.6 + 0.3 * (L - 1);
    g.add(mesh(lathe([[0.5, 0], [0.5, 0.1], [0.36, 0.16], [0.3, 0.3]], 6), M.arcane));
    const sp = mesh(twist(lathe([[0.3, 0], [0.26, h * 0.3], [0.2, h * 0.7], [0.24, h * 0.8], [0.12, h], [0, h + 0.05]], 6), 1.2), M.arcane, 0, 0.28);
    g.add(sp);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, f = mesh(box(0.08, 0.6, 0.3), M.arcane, Math.cos(a) * 0.3, 0.4, Math.sin(a) * 0.3); f.rotation.y = -a; f.rotation.z = 0.2; g.add(f); }
    const top = h + 0.3;
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, p = mesh(cone(0.04, 0.4, 5), M.arcane, Math.cos(a) * 0.16, top + 0.1, Math.sin(a) * 0.16); p.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(p); }
    head.position.y = top + 0.32;
    head.add(mesh(sphere(0.13, 16, 12), M.orb));
    const plates = L + 1;
    for (let i = 0; i < plates; i++) { const a = i / plates * Math.PI * 2, r = mesh(box(0.1, 0.14, 0.015), M.rune[pid], Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); r.rotation.y = -a + Math.PI / 2; head.add(r); }
    head.userData.spin = -1.5; head.userData.bob = head.position.y; g.add(head);
    teamRing(g, pid, 0.46, 0.13);
    gems(g, L, 0.5, 0.06);
  } else if (kind === 'ballista') {
    // Balliste: Steinsockel, Holzplattform und eine große Armbrust auf Drehkranz
    const h = 0.5 + 0.14 * (L - 1);
    g.add(mesh(lathe([[0.66, 0], [0.66, 0.08], [0.58, 0.14], [0.52, h * 0.7], [0.58, h], [0, h]], 8), M.stone));
    g.add(mesh(cyl(0.62, 0.6, 0.08, 8), M.wood, 0, h + 0.04));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; g.add(mesh(box(0.06, 0.18, 0.06), M.woodDark, Math.cos(a) * 0.58, h + 0.15, Math.sin(a) * 0.58)); }
    head.position.y = h + 0.1;
    head.add(mesh(cyl(0.12, 0.16, 0.14, 8), M.iron, 0, 0.07));
    const stock = mesh(box(0.1, 0.08, 0.8), M.woodDark, 0, 0.22, 0.05); stock.rotation.x = -0.12; head.add(stock);
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.36 + L * 0.02, 0.025, 5, 16, Math.PI * 0.8), M.wood);
    arm.rotation.set(-Math.PI / 2 - 0.12, 0, Math.PI * 0.1); arm.position.set(0, 0.27, 0.2); head.add(arm);
    head.add(mesh(box(0.7 + L * 0.03, 0.01, 0.01), M.bone, 0, 0.27, 0.09));
    const bolt = mesh(cyl(0.014, 0.014, 0.7, 5), M.woodDark, 0, 0.28, 0.12); bolt.rotation.x = Math.PI / 2; head.add(bolt);
    const tip = mesh(cone(0.035, 0.12, 4), M.iron, 0, 0.28, 0.5); tip.rotation.x = Math.PI / 2; head.add(tip);
    for (const s of [-1, 1]) head.add(mesh(cyl(0.05, 0.05, 0.06, 8), M.bronze, s * 0.07, 0.2, -0.28));
    head.scale.setScalar(1.5); g.add(head);
    const pole = mesh(cyl(0.012, 0.012, 0.6, 4), M.woodDark, -0.5, h + 0.3, -0.3); g.add(pole);
    const f = flag(pid, 0.3, 0.18); f.position.set(-0.5, h + 0.52, -0.3); g.add(f); g.userData.cloths.push(f);
    gems(g, L, 0.62, 0.1);
  } else if (kind === 'poison') {
    const h = 0.9 + 0.22 * (L - 1);
    g.add(mesh(roughen(lathe([[0.6, 0], [0.6, 0.08], [0.5, 0.16], [0.42, h * 0.5], [0.46, h], [0.52, h + 0.06], [0, h + 0.06]], 9), 0.03, 4), M.mossStone));
    // Rohre mit grünem Schimmer
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.4, pipe = mesh(cyl(0.035, 0.035, h * 0.8, 6), M.bronze, Math.cos(a) * 0.47, h * 0.45, Math.sin(a) * 0.47);
      g.add(pipe);
      g.add(mesh(sphere(0.045, 6, 4), M.venomGlow, Math.cos(a) * 0.47, 0.1, Math.sin(a) * 0.47));
    }
    // Kessel auf Krallenfüßen
    head.position.y = h + 0.08;
    head.add(mesh(lathe([[0.0, 0], [0.28, 0.02], [0.36, 0.14], [0.36, 0.26], [0.3, 0.34], [0.32, 0.36], [0.28, 0.36], [0.27, 0.32]], 14), M.iron));
    const brew = mesh(cyl(0.29, 0.29, 0.02, 14), M.venom, 0, 0.32); head.add(brew);
    for (let i = 0; i < 2 + L; i++) { const a = i * 2.4, b = mesh(sphere(0.04 + (i % 3) * 0.015, 8, 6), M.venom, Math.cos(a) * 0.15, 0.35 + (i % 2) * 0.04, Math.sin(a) * 0.15); head.add(b); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, c = mesh(cone(0.04, 0.2, 5), M.bone, Math.cos(a) * 0.34, 0.42, Math.sin(a) * 0.34); c.rotation.set(Math.sin(a) * -0.5, 0, Math.cos(a) * 0.5); head.add(c); }
    head.userData.spin = 0.4; g.add(head);
    const pole = mesh(cyl(0.012, 0.012, 0.6, 4), M.woodDark, 0.5, h + 0.3, -0.2); g.add(pole);
    const f = flag(pid, 0.3, 0.18); f.position.set(0.5, h + 0.5, -0.2); g.add(f); g.userData.cloths.push(f);
    teamRing(g, pid, 0.56, 0.12);
    gems(g, L, 0.6, 0.08);
  } else if (kind === 'flame') {
    // Flammenturm: gedrungener Stein mit eiserner Feuerschale und glühenden Spalten
    const h = 0.7 + 0.16 * (L - 1);
    g.add(mesh(roughen(lathe([[0.62, 0], [0.62, 0.08], [0.54, 0.14], [0.5, h * 0.6], [0.56, h], [0, h]], 10), 0.025, 7), M.stoneD));
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.3, c = mesh(box(0.05, h * 0.5, 0.02), glow(4, 1.4, 0.2), Math.cos(a) * 0.53, h * 0.45, Math.sin(a) * 0.53); c.rotation.y = -a + Math.PI / 2; g.add(c); }
    head.position.y = h;
    head.add(mesh(lathe([[0, 0], [0.24, 0.02], [0.4, 0.16], [0.44, 0.26], [0.4, 0.27], [0.36, 0.18], [0.2, 0.1], [0, 0.1]], 14), M.iron));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, c = mesh(cone(0.045, 0.16, 4), M.iron, Math.cos(a) * 0.42, 0.32, Math.sin(a) * 0.42); head.add(c); }
    for (let i = 0; i < 3 + L; i++) { const a = i * 2.2, f = mesh(cone(0.08 + (i % 2) * 0.04, 0.34 + (i % 3) * 0.12, 6), glow(5, 1.3 + (i % 3) * 0.5, 0.2), Math.cos(a) * 0.14 * (i % 2), 0.32, Math.sin(a) * 0.14 * (i % 2)); head.add(f); }
    head.add(mesh(sphere(0.1, 8, 6), glow(6, 3.5, 1.2), 0, 0.22));
    g.add(head);
    const pole = mesh(cyl(0.012, 0.012, 0.6, 4), M.woodDark, 0.55, h + 0.2, 0.25); g.add(pole);
    const f = flag(pid, 0.3, 0.18); f.position.set(0.55, h + 0.42, 0.25); g.add(f); g.userData.cloths.push(f);
    teamRing(g, pid, 0.6, 0.12);
    gems(g, L, 0.64, 0.08);
  }
  towerDressing(g,kind,L,pid);
  return g;
}

// Sternen-Kranz um einen Turm oder ein Monster: Farbe und Zahl der Steine nach Sternen
const STAR_COL = [0, 0xa99f8c, 0x5aa8ff, 0xc071ff, 0xff7a3c, 0xffcf5a];
const haloMats = {};
export function eliteHalo(r = 0.62, y = 0.05, star = 5) {
  initMaterials();
  return template(`h${r},${y},${star}`, () => compact(buildHalo(r, y, star)));
}
function buildHalo(r, y, star) {
  const col = STAR_COL[star] || STAR_COL[5];
  const mat = haloMats[star] ||= star >= 5 ? M.gold : new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.24, metalness: 0.6, roughness: 0.3 });
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, star >= 4 ? 0.035 : 0.022, 6, 40), mat); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
  for (let i = 0; i < star; i++) { const a = i / star * Math.PI * 2, st = mesh(new THREE.OctahedronGeometry(0.06), star >= 5 ? M.gem : mat, Math.cos(a) * r, y + 0.06, Math.sin(a) * r); g.add(st); }
  g.userData.spin = 0.3 + star * 0.1;
  return g;
}

// ---------- Monster ----------
export function unitModel(kind, pid) {
  initMaterials();
  const authored=glbUnit(kind,pid);if(authored)return attachUnitUI(authored.g,authored.A,kind,pid,authored.barHeight);
  return template(`u${kind}${pid}`, () => rimmed(compact(buildUnit(kind, pid)), pid, 0.26));
}
// Wappenschild am linken Arm
function roundShield(pid, r = 0.12) {
  const g = new THREE.Group();
  const d = mesh(cyl(r, r, 0.025, 14), M.shieldFace[pid]); d.rotation.z = Math.PI / 2; g.add(d);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 5, 18), M.steel); rim.rotation.y = Math.PI / 2; g.add(rim);
  g.add(mesh(sphere(0.035, 8, 6), M.gold, -0.015, 0, 0));
  return g;
}
// A shaped weapon blade and sculptural facial features replace thin boxes.
function bladeModel(length,width,mat=M.steel) {
  const sh=new THREE.Shape();
  sh.moveTo(-width*.45,0);sh.lineTo(width*.45,0);sh.lineTo(width*.5,-length*.73);sh.lineTo(0,-length);sh.lineTo(-width*.5,-length*.73);sh.closePath();
  return mesh(new THREE.ExtrudeGeometry(sh,{depth:width*.15,bevelEnabled:true,bevelThickness:width*.1,bevelSize:width*.10,bevelSegments:1,steps:1}),mat);
}
function facePlanes(head,skin,size,wide=1){
  for(const s of [-1,1]){
    const cheek=mesh(sphere(size*.36,8,5),skin,s*size*.57,-size*.22,size*.64);cheek.scale.set(1.0,.62,.65);head.add(cheek);
    const socket=mesh(sphere(size*.25,8,5),M.darkLeather,s*size*.40,size*.18,size*.83);socket.scale.set(1,.55,.42);head.add(socket);
    const brow=mesh(sphere(size*.39,8,5),skin,s*size*.42,size*.31,size*.78);brow.scale.set(wide,.35,.50);brow.rotation.z=s*.21;head.add(brow);
  }
  const muzzle=mesh(sphere(size*.36,9,6),skin,0,-size*.30,size*.71);muzzle.scale.set(1.2,.65,.76);head.add(muzzle);
}
function rivets(g,x,y,z,r=.018){
  for(const side of [-1,1])g.add(mesh(sphere(r,6,4),M.bronze,x*side,y,z));
}
function leatherStrap(g,w,h,x,y,z,rot){
  const strap=mesh(beveled(w,h,.024,.004),M.darkLeather,x,y,z);strap.rotation.z=rot;g.add(strap);
}
// An organic membrane has curved ribs, not a rigid flat silhouette.
function livingWing(w,s,dragon,pid){
  const scale=dragon?1:.69, points=[[0,.015,.05],[.21,.075,.10],[.46,.045,.02],[.64,0,-.045],[.49,-.025,-.18],[.32,.014,-.23],[.15,-.025,-.17],[.04,0,-.055]].map(([x,y,z])=>new THREE.Vector3(s*x*scale,y*scale,z*scale));
  const mid=new THREE.Vector3(s*.23*scale,.033*scale,-.026*scale);
  const pts=[],uv=[],indices=[];
  for(const p of [...points,mid]){pts.push(p.x,p.y,p.z);uv.push(Math.abs(p.x)/(.65*scale),(p.z/scale+.25)/.37);}
  for(let i=0;i<points.length;i++)indices.push(8,i,(i+1)%points.length);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  w.add(mesh(geo,dragon?M.drakeWing[pid]:M.membrane));
  // Leading arm and delicate finger bones lie on the membrane.
  const link=(a,b,r1,r2)=>{
    const dir=b.clone().sub(a),p=a.clone().add(b).multiplyScalar(.5);
    const o=mesh(cyl(r2*scale,r1*scale,dir.length(),5),dragon?M.drake[pid]:M.fur,p.x,p.y+.006,p.z);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());w.add(o);
  };
  link(points[0],points[1],.035,.021);link(points[1],points[2],.021,.013);link(points[2],points[3],.013,.003);
  for(const i of [4,5,6])link(points[1],points[i],.016,.005);
}
function buildUnit(kind, pid) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const A = { legs: [], arms: [], wings: [], cape: null, body, kind, fly: false, gait: 9, swing: 0.6 };
  if (kind === 'goblin') {
    A.legs.push(limb(cyl(0.035, 0.03, 0.2, 6), M.skinGob, 0.2, -0.06, 0.22), limb(cyl(0.035, 0.03, 0.2, 6), M.skinGob, 0.2, 0.06, 0.22));
    const torso = new THREE.Group(); torso.position.y = 0.22; torso.rotation.x = 0.35; body.add(torso);
    torso.add(mesh(lathe([[0.0, 0], [0.12, 0.02], [0.14, 0.12], [0.1, 0.26], [0, 0.28]], 8), M.cloth));
    const head = new THREE.Group(); head.position.set(0, 0.34, 0.05); torso.add(head);
    head.scale.setScalar(1.25);
    const sk = mesh(sphere(0.12), M.skinGob); sk.scale.set(1, 0.9, 1.1); head.add(sk);
    // Kapuze in Seitenfarbe und Beutesack
    const cowl = mesh(sphere(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M.clothTeam[pid], 0, 0.02, -0.02); cowl.rotation.x = -0.25; head.add(cowl);
    const tipc = mesh(cone(0.06, 0.2, 7), M.clothTeam[pid], 0, 0.12, -0.12); tipc.rotation.x = -1.1; head.add(tipc);
    torso.add(mesh(roughen(sphere(0.1, 8, 6), 0.02, 3), M.leather, 0, 0.18, -0.15));
    torso.add(mesh(cyl(0.135, 0.135, 0.035, 9), M.leather, 0, 0.08, 0));
    const nose = mesh(cone(0.03, 0.12, 6), M.skinGob, 0, -0.01, 0.13); nose.rotation.x = Math.PI / 2 + 0.3; head.add(nose);
    for (const s of [-1, 1]) { const e = mesh(cone(0.035, 0.24, 5), M.skinGob, s * 0.15, 0.04, -0.02); e.rotation.set(-0.3, 0, -s * 1.25); head.add(e); }
    facePlanes(head,M.skinGob,.118,1.14);
    eyes(head, M.eyeY, 0.025, 0.111, 0.044,.015);
    torso.add(mesh(beveled(.19,.135,.045,.014),M.darkLeather,0,.14,.118));
    leatherStrap(torso,.035,.28,0,.14,.149,-.52);rivets(torso,.074,.10,.15,.012);
    const hoodTrim=mesh(new THREE.TorusGeometry(.098,.021,5,13,Math.PI*1.50),M.clothTeam[pid],0,.006,.065);hoodTrim.rotation.z=Math.PI*.22;head.add(hoodTrim);
    A.arms.push(limb(cyl(0.025, 0.02, 0.2, 5), M.skinGob, 0.2, -0.13, 0.24), limb(cyl(0.025, 0.02, 0.2, 5), M.skinGob, 0.2, 0.13, 0.24));
    A.arms.forEach(a => torso.add(a));
    const dagger=bladeModel(.26,.061);dagger.position.set(0,-.20,.05);A.arms[1].add(dagger,mesh(box(.09,.025,.05),M.bronze,0,-.20,.04));
    A.gait = 13; g.scale.setScalar(1.05);
  } else if (kind === 'bat') {
    A.fly = true; body.position.y = 1.0;
    const b = mesh(sphere(0.12), M.fur); b.scale.set(1, 1.1, 1.3); body.add(b);
    const head = new THREE.Group(); head.position.set(0, 0.06, 0.14); body.add(head);
    head.add(mesh(sphere(0.08), M.fur));
    for (const s of [-1, 1]) { const e = mesh(cone(0.045, 0.2, 4), M.fur, s * 0.055, 0.12, 0); e.rotation.z = -s * 0.3; head.add(e); }
    eyes(head, M.eyeR, 0.02, 0.07, 0.03, 0.016);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.08, 0.02, 0);
      livingWing(w,s,false,pid);
      body.add(w); A.wings.push(w);
    }
    g.scale.setScalar(1.3);
  } else if (kind === 'skeleton') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.018, 0.015, 0.26, 5), M.bone, 0.26, s * 0.06, 0.28));
    body.add(mesh(box(0.14, 0.05, 0.06), M.bone, 0, 0.29, 0));
    body.add(mesh(cyl(0.015, 0.015, 0.22, 5), M.bone, 0, 0.4, 0));
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.08 - i * 0.008, 0.012, 4, 10, Math.PI * 1.4), M.bone); r.rotation.set(Math.PI / 2, 0, -Math.PI * 0.2 + Math.PI); r.position.set(0, 0.38 + i * 0.045, 0.01); body.add(r); }
    const head = new THREE.Group(); head.position.y = 0.6; body.add(head);
    head.add(mesh(sphere(0.085), M.bone)); head.add(mesh(box(0.08, 0.04, 0.07), M.boneDark, 0, -0.07, 0.03));
    for(const v of [-1,1]){
      const hollow=mesh(sphere(.031,8,5),M.black,v*.033,.012,.075);hollow.scale.set(1,.83,.5);head.add(hollow);
      const jaw=mesh(sphere(.035,8,5),M.bone,v*.036,-.052,.027);jaw.scale.set(.73,.65,1.1);head.add(jaw);
    }
    for(let i=0;i<5;i++)head.add(mesh(box(.012,.018,.012),M.bone,-.03+i*.015,-.046,.072));
    eyes(head, M.eyeG, 0.01, 0.089, 0.031, 0.012);
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.014, 0.012, 0.24, 5), M.bone, 0.24, s * 0.11, 0.54));
    A.arms.forEach(a => body.add(a));
    A.arms[1].add(mesh(box(0.025, 0.38, 0.055), M.steel, 0, -0.38, 0.05), mesh(box(0.1, 0.025, 0.05), M.bronze, 0, -0.22, 0.05));
    const rs = roundShield(pid); rs.position.set(-0.03, -0.18, 0.04); A.arms[0].add(rs);
    head.scale.setScalar(1.25);
    head.add(mesh(sphere(0.093, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), M.bronze, 0, 0.012, -0.008), mesh(cone(0.02, 0.09, 5), M.bronze, 0, 0.13, 0));
    A.gait = 11; g.scale.setScalar(1.05);
  } else if (kind === 'orc') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.06, 0.05, 0.26, 6), M.leather, 0.26, s * 0.09, 0.28));
    const torso = new THREE.Group(); torso.position.y = 0.28; torso.rotation.x = 0.15; body.add(torso);
    torso.add(mesh(lathe([[0, 0], [0.16, 0.02], [0.2, 0.18], [0.24, 0.32], [0.14, 0.4], [0, 0.4]], 10), M.leather));
    for (const s of [-1, 1]) { const p = mesh(sphere(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.steel, s * 0.22, 0.35, 0); torso.add(p); const sp = mesh(cone(0.03, 0.13, 5), M.bone, s * 0.26, 0.48, 0); sp.rotation.z = -s * 0.4; torso.add(sp); }
    torso.add(mesh(cyl(0.2, 0.18, 0.06, 10), M.clothTeam[pid], 0, 0.06, 0), mesh(box(0.13, 0.2, 0.02), M.clothTeam[pid], 0, -0.06, 0.17), mesh(box(0.07, 0.05, 0.03), M.gold, 0, 0.06, 0.19));
    const head = new THREE.Group(); head.position.set(0, 0.48, 0.05); torso.add(head);
    head.scale.setScalar(1.15);
    const mane = mesh(cone(0.05, 0.22, 5), M.hair, 0, 0.14, -0.06); mane.rotation.x = -0.6; head.add(mane);
    const skull=mesh(sphere(.118,14,10),M.skinOrc);skull.scale.set(1.06,.94,1.06);head.add(skull);
    const jaw=mesh(sphere(.093,12,8),M.skinOrc,0,-.055,.054);jaw.scale.set(1,.62,1);head.add(jaw);
    const brow=mesh(sphere(.083,12,6),M.skinOrc,0,.039,.08);brow.scale.set(1.12,.28,.46);head.add(brow);
    const nose=mesh(sphere(.035,8,6),M.skinOrc,0,-.005,.117);nose.scale.set(1.12,.83,1.1);head.add(nose);
    for(const v of [-1,1]){const ear=mesh(cone(.031,.12,6),M.skinOrc,v*.133,0,-.02);ear.rotation.z=-v*1.12;head.add(ear);}
    torso.add(mesh(beveled(.27,.20,.06,.025),M.darkSteel,0,.26,.19));
    torso.add(mesh(beveled(.11,.20,.02,.008),M.clothTeam[pid],0,.26,.23));
    for (const s of [-1, 1]) { const t = mesh(cone(0.015, 0.06, 4), M.bone, s * 0.05, -0.03, 0.11); head.add(t); }
    facePlanes(head,M.skinOrc,.113,1.16);
    eyes(head,M.eyeR,.024,.114,.044,.014);
    torso.add(mesh(sphere(.11,10,7),M.skinOrc,0,.41,.035));
    for(const v of [-1,1]){
      torso.add(mesh(beveled(.135,.15,.12,.021),M.darkSteel,v*.183,.314,.129));
      for(let j=0;j<3;j++)torso.add(mesh(sphere(.015,6,4),M.bronze,v*(.12+j*.027),.34,.194));
    }
    leatherStrap(torso,.055,.36,.025,.20,.235,-.67);rivets(torso,.078,.115,.239,.014);
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.045, 0.04, 0.28, 6), M.skinOrc, 0.28, s * 0.26, 0.34));
    A.arms.forEach(a => torso.add(a));
    const axe = new THREE.Group(); axe.position.y = -0.32; A.arms[1].add(axe);
    axe.add(mesh(cyl(0.015, 0.015, 0.5, 5), M.woodDark, 0, 0.05, 0.08));
    const bs = new THREE.Shape(); bs.moveTo(0, -0.04); bs.quadraticCurveTo(0.16, -0.02, 0.25, -0.1); bs.quadraticCurveTo(0.3, 0.1, 0.22, 0.28); bs.quadraticCurveTo(0.12, 0.14, 0, 0.16);
    const blade = mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.025, bevelEnabled: false }), M.steel, 0, 0.13, 0.08); blade.rotation.y = Math.PI / 2; axe.add(blade);
    A.gait = 9; g.scale.setScalar(1.15);
  } else if (kind === 'knight') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.05, 0.045, 0.28, 8), M.darkSteel, 0.28, s * 0.08, 0.3));
    const torso = new THREE.Group(); torso.position.y = 0.3; body.add(torso);
    torso.add(mesh(lathe([[0, 0], [0.15, 0.0], [0.17, 0.12], [0.2, 0.3], [0.12, 0.38], [0, 0.38]], 10), M.darkSteel));
    torso.add(mesh(box(0.3, 0.06, 0.2), M.darkSteel, 0, 0.32, 0));
    const head = new THREE.Group(); head.position.y = 0.5; torso.add(head);
    head.add(mesh(lathe([[0, -0.08], [0.09, -0.07], [0.1, 0.04], [0.06, 0.12], [0, 0.14]], 10), M.darkSteel));
    head.add(mesh(box(0.12, 0.014, 0.02), M.eyeR, 0, 0.02, 0.09));
    head.scale.setScalar(1.2);
    for (let i = 0; i < 4; i++) head.add(mesh(sphere(0.045 - i * 0.004, 7, 5), M.shieldFace[pid], 0, 0.17 - i * 0.012, 0.03 - i * 0.055));
    for (const s of [-1, 1]) torso.add(mesh(sphere(0.095, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.steel, s * 0.2, 0.31, 0));
    const chest=mesh(sphere(.18,12,8),M.steel,0,.22,.07);chest.scale.set(1,.93,.8);torso.add(chest);
    torso.add(mesh(box(.055,.20,.022),M.gold,0,.22,.22));
    for(let i=0;i<3;i++)torso.add(mesh(beveled(.30-i*.029,.065,.09,.013),M.darkSteel,0,.06+i*.059,.14));
    for(const v of [-1,1])for(let i=0;i<2;i++)torso.add(mesh(beveled(.115,.065,.15,.013),M.steel,v*.206,.30-i*.056,.015));
    rivets(torso,.092,.225,.21,.012);
    head.add(mesh(beveled(.18,.065,.037,.008),M.steel,0,-.015,.10));
    for(const xx of [-.06,-.02,.02,.06])head.add(mesh(box(.009,.032,.006),M.black,xx,-.015,.124));
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.04, 0.035, 0.27, 6), M.darkSteel, 0.27, s * 0.22, 0.32));
    A.arms.forEach(a => torso.add(a));
    const blade=bladeModel(.52,.074);blade.position.set(0,-.26,.06);A.arms[1].add(blade,mesh(box(.16,.03,.05),M.gold,0,-.26,.06));
    const sh = new THREE.Shape(); sh.moveTo(-0.11, 0.12); sh.lineTo(0.11, 0.12); sh.lineTo(0.1, -0.02); sh.lineTo(0, -0.16); sh.lineTo(-0.1, -0.02);
    const shield = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }), M.shieldFace[pid], -0.05, -0.2, 0.06);
    shield.scale.setScalar(1.35); shield.rotation.y = -Math.PI / 2; A.arms[0].add(shield);
    const capeGeo = new THREE.PlaneGeometry(0.3, 0.44, 4, 6); capeGeo.translate(0, -0.22, 0);
    const cape = mesh(capeGeo, M.clothTeam[pid], 0, 0.36, -0.13); cape.userData.keep = true; torso.add(cape); A.cape = cape;
    A.gait = 8; A.swing = 0.45; g.scale.setScalar(1.2);
  } else if (kind === 'troll') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.1, 0.09, 0.32, 7), M.skinTroll, 0.32, s * 0.16, 0.34));
    const torso = new THREE.Group(); torso.position.y = 0.34; torso.rotation.x = 0.5; body.add(torso);
    const b = mesh(roughen(sphere(0.34, 12, 10), 0.05, 3), M.skinTroll, 0, 0.3, 0); b.scale.set(1.1, 1, 0.9); torso.add(b);
    torso.add(mesh(lathe([[0.2, 0], [0.3, 0.06], [0.28, 0.2], [0.0, 0.22]], 10), M.leather, 0, 0.02, 0));
    const head = new THREE.Group(); head.position.set(0, 0.58, 0.2); torso.add(head);
    head.add(mesh(roughen(sphere(0.13, 10, 8), 0.02, 5), M.skinTroll));
    head.add(mesh(box(0.16, 0.06, 0.1), M.skinTroll, 0, -0.08, 0.06));
    facePlanes(head,M.skinTroll,.135,1.35);
    const nose=mesh(sphere(.059,10,6),M.skinTroll,0,.003,.137);nose.scale.set(1.25,.78,.85);head.add(nose);
    eyes(head,M.eyeO,.035,.131,.053,.015);
    for(const v of [-1,1]){
      const shoulder=mesh(roughen(sphere(.175,10,7),.028,9+v),M.skinTroll,v*.31,.47,.02);shoulder.scale.set(1.25,1.05,1);torso.add(shoulder);
      const pec=mesh(sphere(.17,10,7),M.skinTroll,v*.13,.36,.23);pec.scale.set(1.12,.84,.57);torso.add(pec);
    }
    leatherStrap(torso,.10,.46,0,.30,.31,-.57);rivets(torso,.14,.08,.28,.019);
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.08, 0.07, 0.5, 7), M.skinTroll, 0.5, s * 0.4, 0.45));
    A.arms.forEach(a => torso.add(a));
    const club = mesh(roughen(lathe([[0.03, 0], [0.04, 0.3], [0.1, 0.5], [0.08, 0.6], [0, 0.62]], 8), 0.015, 2), M.woodDark, 0, -0.85, 0.05);
    club.rotation.x = Math.PI; A.arms[1].add(club);
    // Felszacken auf dem Rücken, Hauer, Lendenschurz in Seitenfarbe
    for (let i = 0; i < 5; i++) { const k = mesh(roughen(cone(0.075, 0.26 - i * 0.025, 5), 0.015, i + 2), M.mossStone, (i % 2 ? 0.1 : -0.1), 0.52 - i * 0.07, -0.16 - i * 0.035); k.rotation.x = -0.7 - i * 0.12; torso.add(k); }
    for (const s of [-1, 1]) { const h = mesh(cone(0.025, 0.12, 5), M.bone, s * 0.07, -0.03, 0.13); h.rotation.x = 0.4; head.add(h); }
    torso.add(mesh(box(0.26, 0.26, 0.03), M.clothTeam[pid], 0, -0.02, 0.27));
    for (const a of A.arms) a.add(mesh(cyl(0.09, 0.085, 0.09, 8), M.bronze, 0, -0.4, 0));
    for (let i = 0; i < 5; i++) { const a = i * 1.26, n = mesh(cone(0.022, 0.09, 4), M.steel, Math.cos(a) * 0.1, -1.33, 0.05 + Math.sin(a) * 0.1); n.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4); A.arms[1].add(n); }
    A.gait = 6; A.swing = 0.4; g.scale.setScalar(1.25);
  } else if (kind === 'healer') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.03, 0.028, 0.2, 5), M.leather, 0.2, s * 0.05, 0.2));
    const torso = new THREE.Group(); torso.position.y = 0.16; body.add(torso);
    torso.add(mesh(lathe([[0.17, 0], [0.15, 0.1], [0.11, 0.3], [0.08, 0.42], [0, 0.44]], 10), M.robeShaman));
    torso.add(mesh(cyl(0.12, 0.12, 0.03, 10), M.bone, 0, 0.22, 0));
    const head = new THREE.Group(); head.position.y = 0.5; torso.add(head);
    head.add(mesh(sphere(0.09), M.skinGob));
    const hood = mesh(sphere(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), M.robeShaman, 0, 0.01, -0.01); head.add(hood);
    facePlanes(head,M.skinGob,.09,.95);
    const mask=mesh(beveled(.085,.075,.014,.006),M.bone,0,-.036,.092);head.add(mask);
    torso.add(mesh(new THREE.TorusGeometry(.052,.008,5,14),M.bronze,0,.27,.12),mesh(new THREE.OctahedronGeometry(.035),M.venom,0,.27,.13));
    for(const v of [-1,1])leatherStrap(torso,.026,.32,v*.053,.18,.12,v*.20);
    eyes(head, M.eyeG, 0.02, 0.1, 0.03, 0.016);
    for (const s of [-1, 1]) { const h = mesh(cone(0.026, 0.24, 5), M.bone, s * 0.11, 0.18, -0.02); h.rotation.z = -s * 0.5; head.add(h); const h2 = mesh(cone(0.016, 0.12, 4), M.bone, s * 0.17, 0.19, -0.02); h2.rotation.z = -s * 1.2; head.add(h2); }
    head.scale.setScalar(1.2);
    torso.add(mesh(lathe([[0.1, 0.3], [0.17, 0.24], [0.19, 0.16]], 10), M.clothTeam[pid]));
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.025, 0.02, 0.22, 5), M.robeShaman, 0.22, s * 0.12, 0.38));
    A.arms.forEach(a => torso.add(a));
    const staff = new THREE.Group(); staff.position.set(0, -0.2, 0.06); A.arms[1].add(staff);
    staff.add(mesh(cyl(0.012, 0.014, 0.7, 5), M.woodDark, 0, 0.15, 0));
    staff.add(mesh(sphere(0.075, 10, 8), M.healGlow, 0, 0.54, 0));
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, c = mesh(cone(0.012, 0.09, 4), M.bone, Math.cos(a) * 0.05, 0.46, Math.sin(a) * 0.05); c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); staff.add(c); }
    A.gait = 9; A.swing = 0.4; g.scale.setScalar(1.1);
  } else if (kind === 'ram') {
    A.wheels = [];
    const frame = new THREE.Group(); frame.position.y = 0.16; body.add(frame);
    for (const s of [-1, 1]) frame.add(mesh(box(0.05, 0.05, 0.8), M.woodDark, s * 0.2, 0.05, 0));
    for (const z of [-0.3, 0.3]) frame.add(mesh(box(0.45, 0.05, 0.05), M.woodDark, 0, 0.05, z));
    for (const s of [-1, 1]) for (const z of [-0.28, 0.28]) {
      const w = new THREE.Group(); w.position.set(s * 0.25, 0.0, z);
      const wh = mesh(cyl(0.13, 0.13, 0.05, 12), M.wood); wh.rotation.z = Math.PI / 2; w.add(wh);
      const hub = mesh(cyl(0.04, 0.04, 0.07, 8), M.iron); hub.rotation.z = Math.PI / 2; w.add(hub);
      frame.add(w); A.wheels.push(w);
    }
    // Dach aus Planken
    for (const s of [-1, 1]) { const p = mesh(box(0.04, 0.42, 0.04), M.woodDark, s * 0.2, 0.26, 0); frame.add(p); }
    for (const s of [-1, 1]) { const r = mesh(box(0.32, 0.03, 0.86), M.wood, s * 0.13, 0.5, 0); r.rotation.z = s * -0.55; frame.add(r); }
    frame.add(mesh(box(0.04, 0.04, 0.86), M.iron, 0, 0.58, 0));
    for (const s of [-1, 1]) for (const z of [-0.25, 0.1]) { const r = mesh(box(0.3, 0.012, 0.16), M.clothTeam[pid], s * 0.14, 0.525, z); r.rotation.z = s * -0.55; frame.add(r); }
    // Rammbalken mit Eisenkopf, an Ketten
    const log = new THREE.Group(); log.position.y = 0.26; frame.add(log); A.log = log;
    const trunk = mesh(roughen(cyl(0.07, 0.08, 0.95, 8), 0.01, 7), M.woodDark); trunk.rotation.x = Math.PI / 2; log.add(trunk);
    const tip = mesh(lathe([[0.0, 0], [0.1, 0], [0.11, 0.06], [0.08, 0.16], [0, 0.22]], 8), M.darkSteel, 0, 0, 0.48); tip.rotation.x = Math.PI / 2; log.add(tip);
    for (const s of [-1, 1]) { const horn = mesh(cone(0.03, 0.14, 5), M.bone, s * 0.08, 0.06, 0.55); horn.rotation.set(0.6, 0, -s * 0.9); log.add(horn); }
    eyes(log, M.eyeR, 0.04, 0.6, 0.04, 0.015);
    for (const z of [-0.2, 0.2]) log.add(mesh(cyl(0.006, 0.006, 0.24, 3), M.iron, 0, 0.13, z));
    A.gait = 5; A.swing = 0; g.scale.setScalar(1.15);
  } else if (kind === 'ghost') {
    // Spukgeist: schwebender, durchscheinender Umhang mit leuchtenden Augen
    A.hover = true;
    const torso = new THREE.Group(); torso.position.y = 0.12; body.add(torso);
    const robe = mesh(lathe([[0.0, 0.0], [0.2, 0.0], [0.17, 0.08], [0.15, 0.25], [0.12, 0.42], [0.08, 0.5], [0, 0.52]], 12), M.ghost);
    const p = robe.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.02) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) + Math.sin(a * 5) * 0.05 + 0.03); }
    robe.geometry.computeVertexNormals(); torso.add(robe);
    const head = new THREE.Group(); head.position.y = 0.55; torso.add(head);
    head.add(mesh(sphere(0.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.7), M.ghost));
    head.add(mesh(sphere(0.085, 10, 8), M.black, 0, -0.01, 0.02));
    eyes(head, M.eyeGhost, 0.0, 0.085, 0.035, 0.018);
    for (const s of [-1, 1]) A.arms.push(limb(cone(0.04, 0.3, 6), M.ghost, 0.3, s * 0.15, 0.42));
    A.arms.forEach(a => torso.add(a));
    A.gait = 4; A.swing = 0.5; g.scale.setScalar(1.15);
  } else if (kind === 'drake') {
    // Drachenwelpe: geschuppter Körper, Hals, Schwanz und große Schwingen
    A.fly = true; body.position.y = 1.0;
    const b = mesh(sphere(0.16, 12, 10), M.drake[pid]); b.scale.set(1, 0.9, 1.6); body.add(b);
    const belly = mesh(sphere(0.13, 10, 8), M.drakeBelly, 0, -0.05, 0.02); belly.scale.set(0.9, 0.7, 1.4); body.add(belly);
    const neck = mesh(cyl(0.06, 0.09, 0.26, 8), M.drake[pid], 0, 0.1, 0.26); neck.rotation.x = 0.9; body.add(neck);
    const head = new THREE.Group(); head.position.set(0, 0.2, 0.4); body.add(head);
    const skull = mesh(sphere(0.09, 10, 8), M.drake[pid]); skull.scale.set(0.9, 0.8, 1.3); head.add(skull);
    const snout=mesh(sphere(.071,10,7),M.drake[pid],0,-.025,.105);snout.scale.set(.77,.57,1.45);head.add(snout);
    for(const v of [-1,1]){
      head.add(mesh(sphere(.012,6,4),M.black,v*.032,.0,.173));
      head.add(mesh(cone(.013,.05,5),M.bone,v*.04,-.055,.128));
      const leg=mesh(sphere(.065,8,6),M.drake[pid],v*.12,-.08,-.06);leg.scale.set(.63,1.35,.86);body.add(leg);
      for(let i=0;i<2;i++){const claw=mesh(cone(.014,.064,5),M.bone,v*.115+(i-.5)*.032,-.155,.0);claw.rotation.x=.8;body.add(claw);}
    }
    for (const s of [-1, 1]) { const h = mesh(cone(0.025, 0.16, 5), M.bone, s * 0.05, 0.07, -0.06); h.rotation.x = -1.1; head.add(h); }
    eyes(head, M.eyeO, 0.03, 0.07, 0.045, 0.016);
    const tail = mesh(cone(0.08, 0.5, 7), M.drake[pid], 0, 0, -0.42); tail.rotation.x = -Math.PI / 2 - 0.2; body.add(tail);
    for (let i = 0; i < 5; i++) body.add(mesh(cone(0.025, 0.07, 4), M.bone, 0, 0.13 - i * 0.012, 0.15 - i * 0.1));
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.1, 0.06, 0.02);
      livingWing(w,s,true,pid);
      body.add(w); A.wings.push(w);
    }
    g.scale.setScalar(1.25);
  } else if (kind === 'golem') {
    // Steingolem: grobe Felsbrocken mit glühendem Runenkern
    for (const s of [-1, 1]) A.legs.push(limb(roughen(cyl(0.12, 0.1, 0.32, 6), 0.03, 2), M.rawStone, 0.32, s * 0.17, 0.34));
    const torso = new THREE.Group(); torso.position.y = 0.34; torso.rotation.x = 0.2; body.add(torso);
    const b = mesh(roughen(new THREE.DodecahedronGeometry(0.34, 1), 0.07, 9), M.rawStone, 0, 0.3, 0); b.scale.set(1.15, 1, 0.85); torso.add(b);
    torso.add(mesh(new THREE.OctahedronGeometry(.080),M.rune[pid],0,.32,.30));
    for(const v of [-1,1]){
      const rock=mesh(roughen(new THREE.DodecahedronGeometry(.16,1),.037,7+v),M.mossStone,v*.17,.32,.23);rock.scale.set(1,1.45,.65);torso.add(rock);
      const lower=mesh(roughen(new THREE.DodecahedronGeometry(.14,0),.027,13+v),M.rawStone,v*.22,.12,.12);lower.scale.set(1.3,1,.95);torso.add(lower);
    }
    for (const s of [-1, 1]) torso.add(mesh(roughen(new THREE.DodecahedronGeometry(0.16, 0), 0.04, 4 + s), M.rawStone, s * 0.38, 0.5, 0));
    const head = new THREE.Group(); head.position.set(0, 0.66, 0.08); torso.add(head);
    head.add(mesh(roughen(box(0.22, 0.17, 0.2), 0.03, 6), M.rawStone));
    eyes(head, M.eyeO, 0.01, 0.1, 0.055, 0.024);
    for (let i = 0; i < 3; i++) torso.add(mesh(roughen(new THREE.IcosahedronGeometry(0.05, 0), 0.02, i), M.mossStone, -0.2 + i * 0.18, 0.62 - (i % 2) * 0.1, -0.22));
    for (const s of [-1, 1]) A.arms.push(limb(roughen(cyl(0.1, 0.12, 0.52, 6), 0.03, 3 + s), M.rawStone, 0.52, s * 0.44, 0.5));
    A.arms.forEach(a => torso.add(a));
    for (const a of A.arms) a.add(mesh(roughen(new THREE.DodecahedronGeometry(0.13, 0), 0.03, 8), M.rawStone, 0, -0.56, 0));
    for (const s of [-1, 1]) { const k = mesh(new THREE.OctahedronGeometry(0.11), M.rune[pid], s * 0.38, 0.68, -0.02); k.scale.y = 1.7; k.rotation.z = -s * 0.35; torso.add(k); }
    A.gait = 4.5; A.swing = 0.35; g.scale.setScalar(1.3);
  } else if (kind === 'recruit') {
    // Rekrut: Milizbauer mit Lederwams, Kappe und Speer
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.04, 0.035, 0.24, 6), M.leather, 0.24, s * 0.07, 0.26));
    const torso = new THREE.Group(); torso.position.y = 0.26; body.add(torso);
    torso.add(mesh(lathe([[0, 0], [0.13, 0.0], [0.15, 0.12], [0.15, 0.26], [0.1, 0.32], [0, 0.32]], 9), M.leather));
    torso.add(mesh(box(0.27, 0.05, 0.18), M.clothTeam[pid], 0, 0.12, 0));
    const head = new THREE.Group(); head.position.y = 0.43; torso.add(head);
    head.add(mesh(sphere(0.1, 12, 9), M.skin));
    head.add(mesh(cyl(0.105, 0.11, 0.06, 9), M.clothTeam[pid], 0, 0.06, 0));
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.035, 0.03, 0.24, 6), M.leather, 0.24, s * 0.19, 0.28));
    A.arms.forEach(a => torso.add(a));
    const spear = new THREE.Group(); spear.position.y = -0.24; A.arms[1].add(spear);
    spear.add(mesh(cyl(0.012, 0.012, 0.8, 5), M.woodDark, 0, 0.18, 0.06));
    spear.add(mesh(cone(0.03, 0.12, 4), M.iron, 0, 0.64, 0.06));
    const rs = roundShield(pid, 0.13); rs.position.set(-0.04, -0.17, 0.05); A.arms[0].add(rs);
    head.add(mesh(cyl(0.16, 0.17, 0.02, 12), M.steel, 0, 0.045, 0)); head.scale.setScalar(1.15);
    A.gait = 9; A.swing = 0.5; g.scale.setScalar(1.05);
  }
  if(['orc','knight','troll','goblin','healer','recruit'].includes(kind)){
    const heavy=kind==='orc'||kind==='troll',k=kind==='troll'?1.8:heavy?1.28:kind==='knight'?1.05:.77;
    const armor=kind==='knight'?M.steel:M.darkLeather;
    for(const leg of A.legs){
      const shoe=mesh(sphere(.075*k,10,7),armor,0,-leg.position.y+.04,.035*k);shoe.scale.set(.84,.65,1.45);leg.add(shoe);
    }
    for(const a of A.arms){
      const y=kind==='troll'?-.44:kind==='orc'?-.24:kind==='knight'?-.23:-.17;
      a.add(mesh(cyl(.062*k,.052*k,.078*k,9),kind==='troll'?M.bronze:armor,0,y,0));
      const fist=mesh(sphere(.05*k,8,6),kind==='knight'?M.steel:kind==='orc'?M.skinOrc:kind==='troll'?M.skinTroll:kind==='goblin'?M.skinGob:M.leather,0,y-.06*k,.015);
      fist.scale.set(1,1.12,.96);a.add(fist);
    }
  }
  A.legs.forEach(l => body.add(l));
  return attachUnitUI(g,A,kind,pid);
}
function attachUnitUI(g,A,kind,pid,height){
  // Teamschimmer am Boden
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.245, 28), new THREE.MeshBasicMaterial({ color: pid === 'p' ? 0x58b4ff : 0xff4a38, transparent: true, opacity: 0.58, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  // Lebensbalken
  const bar = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.085), new THREE.MeshBasicMaterial({ color: 0x0a0808, depthTest: false, transparent: true, opacity: 0.8 }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.05), new THREE.MeshBasicMaterial({ color: pid === 'p' ? 0x8fc8ff : 0xff5a46, depthTest: false }));
  fg.position.z = 0.001; bg.renderOrder = 10; fg.renderOrder = 11; bg.castShadow = fg.castShadow = false;
  bar.add(bg, fg); bar.position.y = height ?? (A.fly ? 1.4 : kind === 'troll' || kind === 'golem' ? 1.3 : 0.95);
  g.add(bar);
  Object.assign(g.userData,{ A, bar, fg });
  return g;
}

export function animateUnit(g, t, moving, slow, motion) {
  const ud=g.userData,A=ud.A, time=motion?.time ?? t;
  const offset=motion ? (motion.uid*2.399)% (Math.PI*2) : 0;
  // In card portraits there is no simulation; use the original time basis.
  const ph=motion ? motionPhase(motion.distance,ud.size||g.scale.x,A.kind,offset) : t*A.gait;
  const active=ud.activity=motion && ud.activity!==undefined
    ? mix(ud.activity,Number(moving),1-Math.exp(-motion.dt*10)) : Number(moving);
  if(A.fly){
    const p=flightPose(A.kind,time,offset);
    A.body.position.y=p.y;A.body.rotation.set(p.pitch,0,p.roll);
    A.wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*p.wing;});
    A.wingTips?.forEach((w,i)=>{if(w){w.rotation.z=(i?1:-1)*(.18+.34*Math.cos(time*(A.kind==='drake'?7:16)+offset-.8));w.rotation.y=(i?-1:1)*.12*Math.sin(time*(A.kind==='drake'?7:16)+offset);}});
    if(A.tail)A.tail.rotation.y=.18*Math.sin(time*3+offset);
    if(A.tailTip){A.tailTip.rotation.y=.26*Math.sin(time*3+offset-.75);A.tailTip.rotation.x=.12*Math.sin(time*3+offset);}
    return;
  }
  if(A.hover){
    A.body.position.y=.12+Math.sin(time*3+offset)*.05;
    A.body.rotation.x=.06*active;A.body.rotation.z=.045*Math.sin(time*2+offset);
    A.arms.forEach((arm,i)=>{arm.rotation.x=-.6+(i?-1:1)*Math.sin(time*3+offset)*.14;});
    if(A.wisp){A.wisp.rotation.x=.16+.18*Math.sin(time*3+offset-.6);A.wisp.rotation.y=.15*Math.sin(time*2+offset);}
    return;
  }
  if(A.wheels){
    const angle=motion ? -motion.distance/(.159*Math.max(.5,ud.size||g.scale.x)) : -ph;
    A.wheels.forEach(w=>{w.rotation.x=angle;});
    A.body.position.y=.012*active*Math.abs(Math.sin(angle*2));
    A.body.rotation.set(0,0,.018*active*Math.sin(angle*2));
    A.log.position.z=.026*active*Math.sin(angle);
    return;
  }
  const p=walkPose(A.kind,ph,time,active);
  const articulated=!!A.legRigs, bodyY=articulated?p.y*.23-.026*active:p.y;
  if(A.legs[0]){
    if(articulated){
      A.legs.forEach((leg,i)=>{const pose=legCycle(A.kind,ph+i*Math.PI,active,bodyY,p.pitch,A.legRigs[i]);leg.rotation.x=pose.hip;A.knees[i].rotation.x=pose.knee;});
    }else{A.legs[0].rotation.x=p.left;A.legs[1].rotation.x=p.right;}
  }
  if(A.arms[0]){
    A.arms[0].rotation.x=p.armL;A.arms[1].rotation.x=p.armR;
    const shield=A.kind==='knight'||A.kind==='recruit';
    if(A.elbows?.[0])A.elbows[0].rotation.x=shield?-.80:-.35-.18*active*Math.sin(ph);
    if(A.elbows?.[1])A.elbows[1].rotation.x=A.kind==='healer'?-.50:-.28+.18*active*Math.sin(ph);
  }
  A.body.position.y=bodyY;A.body.rotation.set(p.pitch,p.yaw,p.roll);
  if(A.head){A.head.rotation.x=-p.pitch*.62+.035*Math.sin(ph);A.head.rotation.y=-p.yaw*.7;A.head.rotation.z=-p.roll*.7;}
  if(A.cape)A.cape.rotation.x=p.cape;
}

/** Pure time-parametrized exit poses, independent of render frame rate. */
export function finishUnit(g, k, mode) {
  const ud=g.userData,A=ud.A;
  ud.bar.visible=false;
  const from=ud.exitPose ||= {x:A.body.rotation.x,y:A.body.position.y,z:A.body.rotation.z,yaw:A.body.rotation.y,
    forward:A.body.position.z,armL:A.arms[0]?.rotation.x,armR:A.arms[1]?.rotation.x,
    elbowL:A.elbows?.[0]?.rotation.x,elbowR:A.elbows?.[1]?.rotation.x,log:A.log?.position.z,
    wing:A.wings[0]?.rotation.z,wingtip:A.wingTips?.[0]?.rotation.z,head:A.head?.rotation.x,wisp:A.wisp?.rotation.x};
  if(mode==='attack'){
    const p=attackPose(A.kind,k,from);
    if(A.arms[1]){A.arms[1].rotation.x=p.armR;A.arms[0].rotation.x=p.armL;}
    if(A.elbows?.[1]){A.elbows[1].rotation.x=p.elbowR;A.elbows[0].rotation.x=p.elbowL;}
    if(A.log)A.log.position.z=p.log;
    A.body.rotation.set(p.pitch,p.yaw,p.roll);A.body.position.set(0,p.y,p.forward);
    A.wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*p.wing;});
    A.wingTips?.forEach((w,i)=>{if(w)w.rotation.z=(i?-1:1)*p.wingtip;});
    if(A.head)A.head.rotation.x=p.head;
    if(A.wisp)A.wisp.rotation.x=p.wisp;
    if(k>.75)g.scale.setScalar(ud.size*(1-ease((k-.75)/.25)*.98));
  }else{
    const p=fallPose(k,from,A.fly);A.body.rotation.x=p.x;A.body.position.y=p.y;A.body.rotation.z=p.z;
  }
}

// ---------- Burg ----------
export function castleModel(pid) {
  initMaterials();
  const authored=glbCastle(pid);if(authored)return authored;
  const c = template('c' + pid, () => rimmed(compact(buildCastle(pid)), pid, 0.12));
  c.userData.stage = 0; c.userData.fall = 0;
  return c;
}
function buildCastle(pid) {
  const g = new THREE.Group(), roof = M.roof[pid], wallH = 0.9;
  g.userData = { cloths: [], flames: [], towers: [], fires: [] };
  const part = (x, z) => { const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p); return p; };
  const wall = g.userData.wall = part(0, 0);
  wall.add(mesh(beveled(2.2,wallH,1.4,.035),M.stone,0,wallH/2));
  for (const z of [-.69,.69]) {
    const facade=new THREE.Group(); facade.position.z=z; facade.rotation.y=z<0?Math.PI:0; wall.add(facade);
    facade.add(mesh(beveled(2.22,.13,.14,.018),M.trim,0,.12,0),mesh(beveled(2.2,.10,.11,.018),M.trimDark,0,.85,0));
    for(const x of [-.86,.86]){stoneBlock(facade,.22,.62,.18,x,.42,.04,0,true);stoneBlock(facade,.32,.13,.22,x,.17,.07);heraldry(facade,pid,.255,.55,x,.62,.14);}
    archOpening(facade,.48,.72,.10,0,.025,true);foldDecoration(wall,facade);
  }
  // Zinnen
  for (let i = -5; i <= 5; i++) for (const z of [-0.66, 0.66]) if (i % 2 === 0) stoneBlock(wall,.17,.18,.15,i*.2,wallH+.08,z,0,i%4===0);
  // Ecktürme: jeder mit eigenem Dach, damit sie einzeln Schaden nehmen
  for (const [x, z] of [[-1.1, 0.7], [1.1, 0.7], [1.1, -0.7], [-1.1, -0.7]]) {
    const p = part(x, z), top = new THREE.Group(); p.add(top);
    p.add(mesh(lathe([[.43,0],[.43,.13],[.38,.19],[.32,.72],[.34,1.22],[.42,1.34],[.42,1.5],[0,1.5]],16),M.stone));
    collar(p,.43,.09,.11,12);collar(p,.37,.57,.07,12);collar(p,.44,1.27,.12,12);
    for(let j=0;j<8;j++){
      const a=j*TAU/8,xx=Math.sin(a)*.37,zz=Math.cos(a)*.37;
      stoneBlock(p,.14,.19,.13,xx,1.42,zz,a,j%2===0);
      if(j%2===0){const f=new THREE.Group();f.position.set(Math.sin(a)*.347,.76,Math.cos(a)*.347);f.rotation.y=a;p.add(f);archOpening(f,.095,.26,.012,0,0,false);foldDecoration(p,f);}
    }
    if(z>0)heraldry(p,pid,.27,.54,0,.85,.39);else heraldry(p,pid,.27,.54,0,.85,-.39,Math.PI);
    p.add(mesh(box(0.06, 0.14, 0.02), M.window, 0, 1.0, z > 0 ? 0.35 : -0.35));
    top.add(mesh(lathe([[.47,0],[.47,.055],[.39,.12],[.31,.30],[.16,.60],[.055,.79],[0,.86]],16),roof,0,1.51,0));
    collar(top,.47,1.51,.055,12);top.add(mesh(sphere(.047,8,6),M.gold,0,2.38,0));
    if (z > 0) {
      top.add(mesh(cyl(0.015, 0.015, 0.8, 4), M.woodDark, 0, 2.55, 0));
      const geo = new THREE.PlaneGeometry(0.5, 0.32, 10, 4); geo.translate(0.25, 0, 0);
      const f = mesh(geo, M.banner[pid], 0, 2.78, 0);
      f.userData.cloth = { w: 0.5, base: geo.attributes.position.array.slice() }; top.add(f); g.userData.cloths.push(f);
    }
    // Bruchkante unter dem Dach, sichtbar ohne Dach
    const stump = new THREE.Group(); stump.visible = false; p.add(stump);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; stump.add(mesh(roughen(box(0.17, 0.12 + (i * 7 % 5) * 0.07, 0.13), 0.02, i), M.stoneD, Math.cos(a) * 0.3, 1.54, Math.sin(a) * 0.3)); }
    g.userData.towers.push({ p, top, stump });
  }
  // Bergfried
  const keep = g.userData.keep = part(0, -0.1), kTop = g.userData.keepTop = new THREE.Group(); keep.add(kTop);
  keep.add(mesh(beveled(.96,2.1,.96,.035),M.stoneD,0,1.05,0));
  for(const a of [-1,1])for(const b of [-1,1]){
    for(let j=0;j<5;j++)stoneBlock(keep,.16,.36,.15,a*.46,.22+j*.38,b*.46,0,j%2===0);
  }
  keep.add(mesh(beveled(1.1,.12,1.1,.025),M.trim,0,1.9,0));
  for(const z of [-.49,.49]){const f=new THREE.Group();f.position.z=z;f.rotation.y=z<0?Math.PI:0;keep.add(f);archOpening(f,.22,.55,.02,0,1.24,false);heraldry(f,pid,.30,.64,0,.9,.09);foldDecoration(keep,f);}

  for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) { const a = i * Math.PI / 2; const m = mesh(box(0.18, 0.18, 0.12), M.stoneD, Math.cos(a) * 0.45 + Math.sin(a) * j * 0.3, 2.19, Math.sin(a) * 0.45 + Math.cos(a) * j * 0.3); m.rotation.y = a; keep.add(m); }
  const keepRoof = mesh(lathe([[0.66, 0], [0.54, 0.12], [0.2, 0.85], [0, 1.15]], 4), roof, 0, 2.15, 0); keepRoof.rotation.y = Math.PI / 4; kTop.add(keepRoof);
  for (const [x, y] of [[-0.2, 1.4], [0.2, 1.4], [0, 1.8]]) keep.add(mesh(box(0.08, 0.18, 0.02), M.window, x, y, 0.46));
  // Fackeln am Tor
  for (const x of [-0.42, 0.42]) {
    wall.add(mesh(cyl(0.02, 0.015, 0.25, 5), M.woodDark, x, 0.65, 0.78));
    const fl = new THREE.Mesh(sphere(0.05, 6, 4), glow(4, 1.8, 0.4)); fl.position.set(x, 0.8, 0.78); fl.scale.y = 1.6; fl.userData.keep = true; wall.add(fl); g.userData.flames.push(fl);
  }
  // Trümmer und Ruß je Schadensstufe
  g.userData.rubble = [0, 1].map(k => {
    const q = new THREE.Group(); q.visible = false; g.add(q);
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + k, m = mesh(roughen(new THREE.DodecahedronGeometry(0.08 + (i % 4) * 0.035, 0), 0.02, i + 1), i % 3 ? M.stone : M.char, (k ? 1.1 : -1.1) + Math.cos(a) * (0.25 + (i % 3) * 0.16), 0.05, 0.95 + Math.sin(a) * 0.3); q.add(m); }
    for (let i = 0; i < 3; i++) { const b = mesh(box(0.05, 0.05, 0.6), M.char, (k ? 0.9 : -0.9) + i * 0.12, 0.08 + i * 0.03, 0.95); b.rotation.set(0.15 * i, i * 1.1, 0.2); q.add(b); }
    return q;
  });
  return g;
}
/** Schadensstufe: 0 heil, 1 ein Turm ohne Dach, 2 zusätzlich Bergfried und zweiter Turm zerstört. */
export function castleStage(c, stage) {
  const u = c.userData; u.stage = stage;
  u.towers.forEach((t, i) => {
    const broken = stage >= 1 && i === 0 || stage >= 2 && (i === 1 || i === 2);
    t.top.visible = !broken; t.stump.visible = broken; t.p.rotation.z = broken ? (i ? -0.07 : 0.07) : 0;
  });
  u.keepTop.visible = stage < 2; u.rubble[0].visible = stage >= 1; u.rubble[1].visible = stage >= 2;
}
/** Einsturz, k = 0…1. */
export function castleFall(c, k) {
  const u = c.userData; u.fall = k;
  u.towers.forEach((t, i) => {
    const q = Math.max(0, Math.min(1, (k - i * 0.1) / 0.45)), e = q * q;
    t.p.position.y = -e * 1.15; t.p.rotation.z = (i === 0 || i === 3 ? 1 : -1) * e * 0.7; t.p.rotation.x = (i < 2 ? 1 : -1) * e * 0.35;
  });
  const q = Math.max(0, Math.min(1, (k - 0.35) / 0.5)), e = q * q;
  u.keep.position.y = -e * 1.75; u.keep.rotation.z = e * 0.3; u.keep.rotation.x = e * 0.25; u.wall.position.y = -e * 0.5;
  if (k > 0) for (const r of u.rubble) r.visible = true;
}

// ---------- Könige (Büsten für Porträts) ----------
export function kingModel(id) {
  initMaterials();
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.5, 0], [0.55, 0.2], [0.42, 0.45], [0.2, 0.6], [0, 0.62]], 16), id === 'mira' ? M.robeMira : id === 'vorn' ? M.darkSteel : id === 'ysolde' ? M.darkSteel : M.iron));
  if (id === 'ysolde') { const cape = mesh(cyl(0.3, 0.52, 0.55, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8), M.clothTeam.p, 0, 0.3, -0.05); g.add(cape); const sash = mesh(box(0.7, 0.08, 0.05), M.gold, 0, 0.42, 0.36); sash.rotation.x = -0.3; g.add(sash); }
  const head = new THREE.Group(); head.position.y = 0.85; g.add(head);
  if (id === 'aldric') {
    head.add(mesh(sphere(0.2, 16, 12), M.skin));
    const beard = mesh(cone(0.18, 0.32, 10), M.beard, 0, -0.2, 0.06); beard.rotation.x = Math.PI; head.add(beard);
    head.add(mesh(sphere(0.205, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), M.hair, 0, 0.02, -0.01));
    eyes(head, M.black, 0.03, 0.18, 0.07, 0.02);
    const crown = mesh(cyl(0.2, 0.19, 0.08, 16), M.gold, 0, 0.2, 0); head.add(crown);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; head.add(mesh(cone(0.035, 0.12, 4), M.gold, Math.cos(a) * 0.19, 0.29, Math.sin(a) * 0.19)); }
    for (const s of [-1, 1]) g.add(mesh(sphere(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.iron, s * 0.42, 0.45, 0));
    const sash = mesh(box(0.7, 0.3, 0.05), M.clothTeam.p, 0, 0.35, 0.37); sash.rotation.x = -0.3; g.add(sash);
  } else if (id === 'mira') {
    head.add(mesh(sphere(0.19, 16, 12), M.skin));
    const hood = mesh(sphere(0.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), M.robeMira, 0, 0.02, -0.04); head.add(hood);
    eyes(head, M.eyeB, 0.03, 0.17, 0.065, 0.02);
    const circ = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 24), M.gold); circ.position.y = 0.1; circ.rotation.x = Math.PI / 2 - 0.2; head.add(circ);
    head.add(mesh(new THREE.OctahedronGeometry(0.05), M.orb, 0, 0.14, 0.19));
    g.add(mesh(sphere(0.09, 12, 8), M.orb, 0.36, 0.7, 0.2));
  } else if (id === 'ysolde') {
    // Königin Ysolde: Plattenrüstung, Flügelhelm, Turmschild
    head.add(mesh(sphere(0.19, 16, 12), M.skin));
    head.add(mesh(sphere(0.215, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), M.iron, 0, 0.03, -0.01));
    head.add(mesh(box(0.035, 0.09, 0.03), M.iron, 0, 0.1, 0.205));
    head.add(mesh(sphere(0.2, 14, 10, Math.PI * 0.7, Math.PI * 1.6, Math.PI * 0.35, Math.PI * 0.45), M.hair, 0, -0.02, -0.02));
    eyes(head, M.eyeB, 0.03, 0.17, 0.065, 0.02);
    for (const s of [-1, 1]) { const w = mesh(cone(0.06, 0.3, 4), M.gold, s * 0.22, 0.14, -0.02); w.rotation.z = -s * 0.9; head.add(w); }
    for (const s of [-1, 1]) { const braid = mesh(cyl(0.035, 0.02, 0.36, 6), M.hair, s * 0.15, -0.16, -0.08); braid.rotation.z = s * 0.15; head.add(braid); }
    for (const s of [-1, 1]) g.add(mesh(sphere(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.iron, s * 0.42, 0.45, 0));
    const sh = new THREE.Shape(); sh.moveTo(-0.2, 0.3); sh.lineTo(0.2, 0.3); sh.lineTo(0.2, -0.15); sh.lineTo(0, -0.32); sh.lineTo(-0.2, -0.15);
    const shield = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), M.clothTeam.p, -0.45, 0.42, 0.3); shield.rotation.y = -0.5; g.add(shield);
    const boss = mesh(sphere(0.06, 8, 6), M.gold, -0.43, 0.44, 0.36); g.add(boss);
  } else {
    head.add(mesh(sphere(0.19, 14, 10), M.bone));
    head.add(mesh(box(0.2, 0.1, 0.14), M.boneDark, 0, -0.15, 0.04));
    eyes(head, M.eyeG, 0.02, 0.15, 0.07, 0.035);
    const crown = mesh(cyl(0.2, 0.18, 0.06, 8), M.darkSteel, 0, 0.18, 0); head.add(crown);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; head.add(mesh(cone(0.025, i % 2 ? 0.1 : 0.2, 4), M.darkSteel, Math.cos(a) * 0.19, i % 2 ? 0.25 : 0.3, Math.sin(a) * 0.19)); }
    const hood = mesh(sphere(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.black, 0, -0.05, -0.08); head.add(hood);
  }
  return g;
}

// ---------- Zauber (für Kartenbilder) ----------
export function spellModel(id) {
  initMaterials();
  const g = new THREE.Group();
  if (id === 'fireball') {
    g.add(mesh(sphere(0.3, 16, 12), glow(6, 2.4, 0.4)));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, f = mesh(cone(0.12, 0.55, 6), glow(4, 1.1 + (i % 3) * 0.4, 0.15), Math.cos(a) * 0.15 - 0.3, Math.sin(a) * 0.15, 0); f.rotation.z = Math.PI / 2; g.add(f); }
    g.rotation.z = 0.5;
  } else if (id === 'frost') {
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, s = mesh(new THREE.OctahedronGeometry(0.12 + (i % 3) * 0.04), M.ice, Math.cos(a) * 0.25, (i % 2) * 0.1 - 0.05, Math.sin(a) * 0.25); s.scale.y = 2.4; s.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5); g.add(s); }
    const c = mesh(new THREE.OctahedronGeometry(0.2), M.ice); c.scale.y = 2.2; g.add(c);
  } else if (id === 'rage') {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.5, -0.2, 0), new THREE.Vector3(-0.1, 0.05, 0), new THREE.Vector3(0.3, 0.1, 0), new THREE.Vector3(0.55, 0.35, 0)]);
    const tube = new THREE.TubeGeometry(curve, 24, 1, 10);
    const p = tube.attributes.position, steps = 24;
    for (let i = 0; i < p.count; i++) { const seg = Math.floor(i / 11), t = seg / steps, c = curve.getPointAt(Math.min(1, t)); const r = 0.04 + t * 0.16; const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(c); v.setLength(r); p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z); }
    tube.computeVertexNormals();
    g.add(mesh(tube, M.bone));
    for (const t of [0.3, 0.6, 0.95]) { const c = curve.getPointAt(t), band = new THREE.Mesh(new THREE.TorusGeometry(0.04 + t * 0.16 + 0.01, 0.02, 4, 16), M.bronze); band.position.copy(c); band.lookAt(c.clone().add(curve.getTangentAt(t))); g.add(band); }
  } else if (id === 'shield') {
    const sh = new THREE.Shape(); sh.moveTo(-0.4, 0.45); sh.lineTo(0.4, 0.45); sh.lineTo(0.38, -0.05); sh.lineTo(0, -0.55); sh.lineTo(-0.38, -0.05);
    g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03, bevelSegments: 2 }), M.iron));
    g.add(mesh(box(0.06, 0.7, 0.02), M.rune.p, 0, -0.02, 0.1));
    g.add(mesh(box(0.5, 0.06, 0.02), M.rune.p, 0, 0.15, 0.1));
  } else if (id === 'haste') {
    const s = new THREE.Shape(); s.moveTo(0.05, 0.6); s.lineTo(-0.28, 0.0); s.lineTo(-0.02, 0.02); s.lineTo(-0.12, -0.6); s.lineTo(0.3, 0.1); s.lineTo(0.04, 0.08); s.lineTo(0.2, 0.6);
    g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), glow(4, 3.2, 0.6)));
  } else if (id === 'lightning') {
    const s = new THREE.Shape(); s.moveTo(0.12, 0.65); s.lineTo(-0.2, 0.12); s.lineTo(0.02, 0.1); s.lineTo(-0.22, -0.32); s.lineTo(-0.02, -0.3); s.lineTo(-0.16, -0.7); s.lineTo(0.3, -0.12); s.lineTo(0.08, -0.12); s.lineTo(0.3, 0.3); s.lineTo(0.1, 0.3); s.lineTo(0.3, 0.65);
    g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), M.bolt));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(sphere(0.035, 6, 4), M.bolt, Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.1)); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 4, 40), M.bolt); ring.position.z = -0.1; g.add(ring);
  } else if (id === 'fog') {
    // Nebelschleier: Wolkenballen um einen schwachen Lichtkern
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39, r = 0.12 + (i % 4) * 0.09;
      const c = mesh(roughen(new THREE.IcosahedronGeometry(0.13 + (i % 3) * 0.05, 2), 0.035, i + 3), M.fog, Math.cos(a) * r * 1.4, Math.sin(i * 1.3) * 0.1 - (i % 4) * 0.03, Math.sin(a) * r * 0.5);
      c.scale.y = 0.7; g.add(c);
    }
    for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.42 + i * 0.1, 0.012, 4, 40, Math.PI * 1.2), M.fog); w.rotation.set(Math.PI / 2 + 0.25, 0, i * 2); w.position.y = -0.05 + i * 0.07; g.add(w); }
    g.add(mesh(sphere(0.07, 10, 8), M.eyeGhost, 0.05, 0.02, 0.18));
  } else if (id === 'curse') {
    // Fluch: Totenschädel in violettem Rauchring
    const skull = mesh(sphere(0.24, 14, 10), M.bone); skull.scale.set(1, 1.05, 1.1); g.add(skull);
    g.add(mesh(box(0.2, 0.1, 0.16), M.bone, 0, -0.2, 0.08));
    for (const s of [-1, 1]) g.add(mesh(sphere(0.06, 8, 6), glow(3, 0.6, 4.5), s * 0.09, 0.02, 0.22));
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.38 + i * 0.08, 0.02, 5, 40, Math.PI * 1.5), glow(1.6 + i * 0.4, 0.3, 2.6)); r.rotation.set(Math.PI / 2 + 0.3 - i * 0.2, 0, i * 2.1); g.add(r); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(sphere(0.03, 6, 4), glow(3, 0.6, 4.5), Math.cos(a) * 0.5, Math.sin(a * 2) * 0.1, Math.sin(a) * 0.5)); }
  } else if (id === 'king') {
    g.add(mesh(cyl(0.42, 0.38, 0.22, 24, 1, true), M.gold));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mesh(cone(0.07, 0.3, 4), M.gold, Math.cos(a) * 0.4, 0.25, Math.sin(a) * 0.4)); g.add(mesh(sphere(0.04, 6, 4), M.gold, Math.cos(a) * 0.4, 0.42, Math.sin(a) * 0.4)); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; g.add(mesh(new THREE.OctahedronGeometry(0.06), i % 2 ? M.eyeR : M.eyeB, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42)); }
    g.rotation.x = 0.35;
  }
  return g;
}

// ---------- Umgebung ----------
// Kristallgruppe (Kristall), gefrorene Zacke (Dreizack) oder Lavastein (Doppelflanke)
export function shardGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) { const h = 1.5 - i * 0.22, a = i * 1.35, o = new THREE.OctahedronGeometry(0.2 - i * 0.02); o.scale(1, h / 0.3, 1); o.rotateZ(i ? Math.cos(a) * 0.5 : 0.05); o.rotateX(i ? Math.sin(a) * 0.5 : 0); o.translate(i ? Math.cos(a) * -0.24 : 0, h * 0.35, i ? Math.sin(a) * 0.24 : 0); parts.push(o); }
  return mergeGeometries(parts);
}
function colored(geo, hex) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
export function pineGeometry(snow=false) {
  const parts=[colored(cyl(.035,.075,1.7,6).translate(0,.85,0),0x6a492f)];
  const tones=snow?[0x3d665e,0x6a8a82,0x9ab8b7,0xbad2d8,0xdae7e9]:[0x304b31,0x405e37,0x4c6a3d,0x577349,0x5d8050];
  for(let i=0;i<5;i++){
    const radius=.56-i*.085,h=.75-i*.045,y=.55+i*.28;
    const g=roughen(lathe([[0,0],[radius*.8,.02],[radius,.13],[radius*.72,.25],[0,h]],8),.06,i+4);
    g.rotateY(i*.72);g.translate(Math.sin(i*1.6)*.035,y,Math.cos(i*1.6)*.035);
    parts.push(colored(g,tones[i]));
  }
  return mergeGeometries(parts.map(p=>{p.deleteAttribute('uv');return p;}));
}
export function deadTreeGeometry() {
  const parts = [colored(cyl(0.05, 0.1, 1.4, 6).translate(0, 0.7, 0), 0x3b3028)];
  for (let i = 0; i < 4; i++) { const b = cyl(0.015, 0.035, 0.6, 4); b.translate(0, 0.3, 0); b.rotateZ(0.8 + (i % 2) * 0.3); b.rotateY(i * 1.6); b.translate(0, 0.7 + i * 0.18, 0); parts.push(colored(b, 0x3b3028)); }
  return mergeGeometries(parts.map(p => { p.deleteAttribute('uv'); return p; }));
}
export function rockGeometry(seed) { return colored(roughen(new THREE.DodecahedronGeometry(0.5, 1), 0.14, seed), 0x6a6660); }
export function graveGeometry() {
  const s = new THREE.Shape(); s.moveTo(-0.15, 0); s.lineTo(0.15, 0); s.lineTo(0.15, 0.32); s.absarc(0, 0.32, 0.15, 0, Math.PI, false); s.lineTo(-0.15, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  g.deleteAttribute('uv');
  return colored(g, 0x77736a);
}
export function pillarModel(r) {
  initMaterials();
  const g = new THREE.Group(), h = 0.8 + r() * 1.4;
  g.add(mesh(box(0.45, 0.15, 0.45), M.stone, 0, 0.075));
  g.add(mesh(cyl(0.16, 0.18, h, 10), M.stone, 0, 0.15 + h / 2));
  if (r() < 0.5) g.add(mesh(box(0.4, 0.12, 0.4), M.stone, 0, 0.2 + h));
  g.rotation.z = (r() - 0.5) * 0.15;
  return g;
}
// Verfallener Bogen außerhalb des Spielfelds, aus wiederverwendeter Steinoptik.
export function ruinArchModel(r) {
  const g=new THREE.Group(),radius=.69;
  for(const side of [-1,1]){
    stoneBlock(g,.67,.21,.6,side*radius,.105,0);
    for(let i=0;i<4;i++)stoneBlock(g,.39,.29,.45,side*radius,.34+i*.29,0,(r()-.5)*.11,i%3===0);
    stoneBlock(g,.48,.14,.53,side*radius,1.47,0);
  }
  for(let i=0;i<11;i++){
    const a=(i+.5)*Math.PI/11;
    const b=stoneBlock(g,.225,.33,.41,Math.cos(a)*radius,1.6+Math.sin(a)*radius,0,0,i===5);
    b.rotation.z=a-Math.PI/2;
  }
  g.rotation.y=r()*Math.PI;return compact(g);
}
export function brazierModel() {
  initMaterials();
  return template('brazier', () => compact(buildBrazier()));
}
function buildBrazier() {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0.18, 0], [0.12, 0.05], [0.05, 0.1], [0.05, 0.6], [0.22, 0.72], [0.26, 0.85], [0, 0.82]], 10), M.iron));
  const fl = new THREE.Mesh(cone(0.16, 0.35, 8), glow(4, 1.5, 0.3)); fl.position.y = 0.98; g.add(fl);
  g.userData.flame = fl;
  return g;
}
