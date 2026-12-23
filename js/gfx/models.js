// Modelle im Dark-Fantasy-Miniaturstil: Türme, Monster, Burgen, Könige, Zauber, Umgebung.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';

export const TEAM = { p: 0x6f9fd8, e: 0xd0473b };
const V2 = THREE.Vector2;

// ---------- Materialien (einmalig erzeugt) ----------
export let M = null;
const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
export function initMaterials() {
  if (M) return M;
  const stone = T.stoneTex(0x8a857a, 3), stoneD = T.stoneTex(0x5e5a55, 4, 5), arc = T.stoneTex(0x4a3f5c, 8, 8), frostS = T.stoneTex(0x5f6f7e, 9, 7);
  const roofP = T.shingleTex(0x34465e, 5), roofE = T.shingleTex(0x6a2420, 6), wood = T.plankTex(0x6b4a2e, 7), cob = T.cobbleTex(0xa08a68, 11), ground = T.groundTex(13);
  const metal = T.metalTex(0x50545a, 17), dark = T.metalTex(0x26272c, 18);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  M = {
    stone: std({ map: stone.map, bumpMap: stone.bump, bumpScale: 3 }),
    stoneD: std({ map: stoneD.map, bumpMap: stoneD.bump, bumpScale: 3 }),
    arcane: std({ map: arc.map, bumpMap: arc.bump, bumpScale: 2, roughness: 0.7 }),
    frostStone: std({ map: frostS.map, bumpMap: frostS.bump, bumpScale: 2 }),
    roof: { p: std({ map: roofP.map, bumpMap: roofP.bump, bumpScale: 3, roughness: 0.8 }), e: std({ map: roofE.map, bumpMap: roofE.bump, bumpScale: 3, roughness: 0.8 }) },
    wood: std({ map: wood.map, bumpMap: wood.bump, bumpScale: 2 }),
    woodDark: std({ color: 0x3a2818, roughness: 0.85 }),
    cobble: std({ map: cob.map, bumpMap: cob.bump, bumpScale: 2 }),
    ground: std({ map: ground.map, bumpMap: ground.bump, bumpScale: 3, vertexColors: true }),
    iron: std({ map: metal, metalness: 0.85, roughness: 0.45 }),
    darkSteel: std({ map: dark, metalness: 0.9, roughness: 0.35 }),
    gold: std({ color: 0xc9a050, metalness: 1, roughness: 0.32 }),
    bronze: std({ color: 0x8a5a2c, metalness: 0.9, roughness: 0.4 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xa8ecff, emissive: 0x2aa8e0, emissiveIntensity: 1.4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.88 }),
    orb: glow(2.2, 0.9, 4), orbSoft: new THREE.MeshStandardMaterial({ color: 0x7a3cc8, emissive: 0x9a4cff, emissiveIntensity: 1.6 }),
    rune: { p: glow(0.5, 1.1, 2.4), e: glow(2.6, 0.5, 0.35) },
    frostRune: glow(0.4, 1.8, 2.6),
    window: glow(3, 1.6, 0.5),
    gem: glow(3, 2.2, 0.6),
    eyeY: glow(4, 3.2, 0.4), eyeR: glow(4, 0.5, 0.2), eyeG: glow(0.6, 4, 1.4), eyeO: glow(4, 1.6, 0.2), eyeB: glow(1.2, 2.4, 4),
    skinGob: std({ color: 0x5f7a3c, roughness: 0.75 }), skinOrc: std({ color: 0x4d5a30, roughness: 0.75 }),
    skinTroll: std({ map: stoneD.map, bumpMap: stoneD.bump, bumpScale: 4, color: 0x7d9078, roughness: 0.95 }),
    skin: std({ color: 0xd2a487, roughness: 0.7 }),
    bone: std({ color: 0xd6cdb4, roughness: 0.8 }), boneDark: std({ color: 0x9a9078, roughness: 0.9 }),
    fur: std({ color: 0x2b2230, roughness: 1 }), membrane: std({ color: 0x3a2a3c, roughness: 0.8, side: THREE.DoubleSide }),
    cloth: std({ color: 0x3b2f28, roughness: 1, side: THREE.DoubleSide }), leather: std({ color: 0x4a3322, roughness: 0.8 }),
    clothTeam: { p: std({ color: 0x2f4f7e, roughness: 1, side: THREE.DoubleSide }), e: std({ color: 0x7a1e1a, roughness: 1, side: THREE.DoubleSide }) },
    robeMira: std({ color: 0x2c2448, roughness: 0.9 }), hair: std({ color: 0x6b4a2a, roughness: 1 }), beard: std({ color: 0x8a6a48, roughness: 1 }),
    black: std({ color: 0x0c0c0e, roughness: 1 }),
    robeShaman: std({ color: 0x2e3a26, roughness: 1, side: THREE.DoubleSide }),
    venom: new THREE.MeshStandardMaterial({ color: 0x6cff4a, emissive: 0x3cdc2a, emissiveIntensity: 1.6, roughness: 0.2 }),
    venomGlow: glow(0.9, 3.6, 0.5), bolt: glow(1.6, 2.6, 5), healGlow: glow(1.2, 3.4, 1.2),
    mossStone: std({ map: stoneD.map, bumpMap: stoneD.bump, bumpScale: 3, color: 0x7a8a6a }),
    ghost: new THREE.MeshStandardMaterial({ color: 0xbfd6ff, emissive: 0x5a7cc8, emissiveIntensity: 0.9, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    eyeGhost: glow(1.4, 2.6, 4.5),
    drake: std({ color: 0x8a2e22, roughness: 0.55, metalness: 0.15 }), drakeBelly: std({ color: 0xc89a5a, roughness: 0.7 }),
    drakeWing: std({ color: 0x5a1c18, roughness: 0.75, side: THREE.DoubleSide }),
    fog: new THREE.MeshStandardMaterial({ color: 0xb8c2d2, emissive: 0x4a5668, emissiveIntensity: 0.6, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false, flatShading: true }),
  };
  return M;
}

// ---------- Geometrie-Helfer ----------
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
const lathe = (pts, seg = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg);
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
  pv.add(mesh(geo, mat, 0, -len / 2, 0)); return pv;
}
function eyes(parent, mat, y, z, dx, r = 0.022) {
  parent.add(mesh(sphere(r, 6, 4), mat, -dx, y, z), mesh(sphere(r, 6, 4), mat, dx, y, z));
}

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
    head.add(mesh(cyl(0.08, 0.11, 0.28, 8), M.leather, 0, 0.14));
    head.add(mesh(cone(0.1, 0.18, 8), M.clothTeam[pid], 0, 0.36));
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 4, 12, Math.PI), M.woodDark); bow.position.set(0, 0.22, 0.12); bow.rotation.z = Math.PI / 2; head.add(bow);
    g.add(head);
    // Dach
    const roofY = h + 0.48;
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; g.add(mesh(box(0.05, 0.3, 0.05), M.woodDark, Math.cos(a) * 0.5, h + 0.33, Math.sin(a) * 0.5)); }
    g.add(mesh(lathe([[0.74, 0], [0.66, 0.08], [0.34, 0.42], [0.08, 0.72], [0, 0.8]], 10), M.roof[pid], 0, roofY));
    g.add(mesh(sphere(0.05), M.gold, 0, roofY + 0.82));
    const pole = mesh(cyl(0.012, 0.012, 0.5, 4), M.woodDark, 0, roofY + 1.0); g.add(pole);
    const f = flag(pid, 0.34 + L * 0.04, 0.2); f.position.set(0, roofY + 1.12, 0); g.add(f); g.userData.cloths.push(f);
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
  return g;
}

// Sternen-Kranz um einen Turm oder ein Monster: Farbe und Zahl der Steine nach Sternen
const STAR_COL = [0, 0xa99f8c, 0x5aa8ff, 0xc071ff, 0xff7a3c, 0xffcf5a];
const haloMats = {};
export function eliteHalo(r = 0.62, y = 0.05, star = 5) {
  initMaterials();
  const col = STAR_COL[star] || STAR_COL[5];
  const mat = haloMats[star] ||= star >= 5 ? M.gold : new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 });
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, star >= 4 ? 0.035 : 0.022, 6, 40), mat); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
  for (let i = 0; i < star; i++) { const a = i / star * Math.PI * 2, st = mesh(new THREE.OctahedronGeometry(0.06), star >= 5 ? M.gem : mat, Math.cos(a) * r, y + 0.06, Math.sin(a) * r); g.add(st); }
  g.userData.spin = 0.3 + star * 0.1;
  return g;
}

// ---------- Monster ----------
export function unitModel(kind, pid) {
  initMaterials();
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const A = { legs: [], arms: [], wings: [], cape: null, body, kind, fly: false, gait: 9, swing: 0.6 };
  if (kind === 'goblin') {
    A.legs.push(limb(cyl(0.035, 0.03, 0.2, 6), M.skinGob, 0.2, -0.06, 0.22), limb(cyl(0.035, 0.03, 0.2, 6), M.skinGob, 0.2, 0.06, 0.22));
    const torso = new THREE.Group(); torso.position.y = 0.22; torso.rotation.x = 0.35; body.add(torso);
    torso.add(mesh(lathe([[0.0, 0], [0.12, 0.02], [0.14, 0.12], [0.1, 0.26], [0, 0.28]], 8), M.cloth));
    const head = new THREE.Group(); head.position.set(0, 0.34, 0.05); torso.add(head);
    const sk = mesh(sphere(0.12), M.skinGob); sk.scale.set(1, 0.9, 1.1); head.add(sk);
    const nose = mesh(cone(0.03, 0.12, 6), M.skinGob, 0, -0.01, 0.13); nose.rotation.x = Math.PI / 2 + 0.3; head.add(nose);
    for (const s of [-1, 1]) { const e = mesh(cone(0.035, 0.24, 5), M.skinGob, s * 0.15, 0.04, -0.02); e.rotation.set(-0.3, 0, -s * 1.25); head.add(e); }
    eyes(head, M.eyeY, 0.03, 0.1, 0.045);
    A.arms.push(limb(cyl(0.025, 0.02, 0.2, 5), M.skinGob, 0.2, -0.13, 0.24), limb(cyl(0.025, 0.02, 0.2, 5), M.skinGob, 0.2, 0.13, 0.24));
    A.arms.forEach(a => torso.add(a));
    A.arms[1].add(mesh(box(0.02, 0.16, 0.035), M.iron, 0, -0.26, 0.04));
    A.gait = 13; g.scale.setScalar(1.05);
  } else if (kind === 'bat') {
    A.fly = true; body.position.y = 1.0;
    const b = mesh(sphere(0.12), M.fur); b.scale.set(1, 1.1, 1.3); body.add(b);
    const head = new THREE.Group(); head.position.set(0, 0.06, 0.14); body.add(head);
    head.add(mesh(sphere(0.08), M.fur));
    for (const s of [-1, 1]) { const e = mesh(cone(0.035, 0.12, 4), M.fur, s * 0.05, 0.1, 0); e.rotation.z = -s * 0.3; head.add(e); }
    eyes(head, M.eyeR, 0.02, 0.07, 0.03, 0.016);
    const ws = new THREE.Shape();
    ws.moveTo(0, 0.04); ws.lineTo(0.2, 0.1); ws.lineTo(0.42, 0.04); ws.quadraticCurveTo(0.36, -0.04, 0.32, -0.1); ws.quadraticCurveTo(0.26, -0.04, 0.2, -0.1); ws.quadraticCurveTo(0.14, -0.03, 0.08, -0.09); ws.lineTo(0, -0.04);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.08, 0.02, 0);
      const m = mesh(new THREE.ShapeGeometry(ws), M.membrane); m.rotation.x = -Math.PI / 2; m.scale.x = s; w.add(m);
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
    eyes(head, M.eyeG, 0.01, 0.07, 0.03, 0.018);
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.014, 0.012, 0.24, 5), M.bone, 0.24, s * 0.11, 0.54));
    A.arms[1].add(mesh(box(0.02, 0.3, 0.04), M.iron, 0, -0.32, 0.05));
    A.gait = 11; g.scale.setScalar(1.05);
  } else if (kind === 'orc') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.06, 0.05, 0.26, 6), M.leather, 0.26, s * 0.09, 0.28));
    const torso = new THREE.Group(); torso.position.y = 0.28; torso.rotation.x = 0.15; body.add(torso);
    torso.add(mesh(lathe([[0, 0], [0.16, 0.02], [0.2, 0.18], [0.24, 0.32], [0.14, 0.4], [0, 0.4]], 10), M.leather));
    for (const s of [-1, 1]) { const p = mesh(sphere(0.09, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.iron, s * 0.21, 0.36, 0); torso.add(p); }
    const head = new THREE.Group(); head.position.set(0, 0.48, 0.05); torso.add(head);
    head.add(mesh(sphere(0.11), M.skinOrc)); head.add(mesh(box(0.15, 0.07, 0.1), M.skinOrc, 0, -0.07, 0.05));
    for (const s of [-1, 1]) { const t = mesh(cone(0.015, 0.06, 4), M.bone, s * 0.05, -0.03, 0.11); head.add(t); }
    eyes(head, M.eyeR, 0.02, 0.095, 0.04);
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.045, 0.04, 0.28, 6), M.skinOrc, 0.28, s * 0.26, 0.34));
    A.arms.forEach(a => torso.add(a));
    const axe = new THREE.Group(); axe.position.y = -0.32; A.arms[1].add(axe);
    axe.add(mesh(cyl(0.015, 0.015, 0.5, 5), M.woodDark, 0, 0.05, 0.08));
    const bs = new THREE.Shape(); bs.moveTo(0, 0); bs.quadraticCurveTo(0.14, 0.06, 0.16, 0.18); bs.quadraticCurveTo(0.06, 0.12, 0, 0.14);
    const blade = mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.015, bevelEnabled: false }), M.iron, 0, 0.15, 0.08); blade.rotation.y = Math.PI / 2; axe.add(blade);
    A.gait = 9; g.scale.setScalar(1.15);
  } else if (kind === 'knight') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.05, 0.045, 0.28, 8), M.darkSteel, 0.28, s * 0.08, 0.3));
    const torso = new THREE.Group(); torso.position.y = 0.3; body.add(torso);
    torso.add(mesh(lathe([[0, 0], [0.15, 0.0], [0.17, 0.12], [0.2, 0.3], [0.12, 0.38], [0, 0.38]], 10), M.darkSteel));
    torso.add(mesh(box(0.3, 0.06, 0.2), M.darkSteel, 0, 0.32, 0));
    const head = new THREE.Group(); head.position.y = 0.5; torso.add(head);
    head.add(mesh(lathe([[0, -0.08], [0.09, -0.07], [0.1, 0.04], [0.06, 0.12], [0, 0.14]], 10), M.darkSteel));
    head.add(mesh(box(0.12, 0.014, 0.02), M.eyeR, 0, 0.02, 0.09));
    head.add(mesh(box(0.02, 0.1, 0.16), M.clothTeam[pid], 0, 0.16, -0.02));
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.04, 0.035, 0.27, 6), M.darkSteel, 0.27, s * 0.22, 0.32));
    A.arms.forEach(a => torso.add(a));
    A.arms[1].add(mesh(box(0.025, 0.42, 0.05), M.iron, 0, -0.4, 0.06));
    const sh = new THREE.Shape(); sh.moveTo(-0.11, 0.12); sh.lineTo(0.11, 0.12); sh.lineTo(0.1, -0.02); sh.lineTo(0, -0.16); sh.lineTo(-0.1, -0.02);
    const shield = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }), M.clothTeam[pid], -0.05, -0.2, 0.06);
    shield.rotation.y = -Math.PI / 2; A.arms[0].add(shield);
    const capeGeo = new THREE.PlaneGeometry(0.3, 0.44, 4, 6); capeGeo.translate(0, -0.22, 0);
    const cape = mesh(capeGeo, M.clothTeam[pid], 0, 0.36, -0.13); torso.add(cape); A.cape = cape;
    A.gait = 8; A.swing = 0.45; g.scale.setScalar(1.2);
  } else if (kind === 'troll') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.1, 0.09, 0.32, 7), M.skinTroll, 0.32, s * 0.16, 0.34));
    const torso = new THREE.Group(); torso.position.y = 0.34; torso.rotation.x = 0.5; body.add(torso);
    const b = mesh(roughen(sphere(0.34, 12, 10), 0.05, 3), M.skinTroll, 0, 0.3, 0); b.scale.set(1.1, 1, 0.9); torso.add(b);
    torso.add(mesh(lathe([[0.2, 0], [0.3, 0.06], [0.28, 0.2], [0.0, 0.22]], 10), M.leather, 0, 0.02, 0));
    const head = new THREE.Group(); head.position.set(0, 0.58, 0.2); torso.add(head);
    head.add(mesh(roughen(sphere(0.13, 10, 8), 0.02, 5), M.skinTroll));
    head.add(mesh(box(0.16, 0.06, 0.1), M.skinTroll, 0, -0.08, 0.06));
    eyes(head, M.eyeO, 0.03, 0.11, 0.05, 0.02);
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.08, 0.07, 0.5, 7), M.skinTroll, 0.5, s * 0.4, 0.45));
    A.arms.forEach(a => torso.add(a));
    const club = mesh(roughen(lathe([[0.03, 0], [0.04, 0.3], [0.1, 0.5], [0.08, 0.6], [0, 0.62]], 8), 0.015, 2), M.woodDark, 0, -0.85, 0.05);
    club.rotation.x = Math.PI; A.arms[1].add(club);
    A.gait = 6; A.swing = 0.4; g.scale.setScalar(1.25);
  } else if (kind === 'healer') {
    for (const s of [-1, 1]) A.legs.push(limb(cyl(0.03, 0.028, 0.2, 5), M.leather, 0.2, s * 0.05, 0.2));
    const torso = new THREE.Group(); torso.position.y = 0.16; body.add(torso);
    torso.add(mesh(lathe([[0.17, 0], [0.15, 0.1], [0.11, 0.3], [0.08, 0.42], [0, 0.44]], 10), M.robeShaman));
    torso.add(mesh(cyl(0.12, 0.12, 0.03, 10), M.bone, 0, 0.22, 0));
    const head = new THREE.Group(); head.position.y = 0.5; torso.add(head);
    head.add(mesh(sphere(0.09), M.skinGob));
    const hood = mesh(sphere(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), M.robeShaman, 0, 0.01, -0.01); head.add(hood);
    const mask = mesh(box(0.11, 0.13, 0.02), M.bone, 0, -0.01, 0.09); head.add(mask);
    eyes(head, M.eyeG, 0.02, 0.1, 0.03, 0.016);
    for (const s of [-1, 1]) { const h = mesh(cone(0.02, 0.16, 4), M.bone, s * 0.08, 0.14, -0.02); h.rotation.z = -s * 0.5; head.add(h); }
    for (const s of [-1, 1]) A.arms.push(limb(cyl(0.025, 0.02, 0.22, 5), M.robeShaman, 0.22, s * 0.12, 0.38));
    A.arms.forEach(a => torso.add(a));
    const staff = new THREE.Group(); staff.position.set(0, -0.2, 0.06); A.arms[1].add(staff);
    staff.add(mesh(cyl(0.012, 0.014, 0.7, 5), M.woodDark, 0, 0.15, 0));
    staff.add(mesh(sphere(0.05, 10, 8), M.healGlow, 0, 0.52, 0));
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
    const b = mesh(sphere(0.16, 12, 10), M.drake); b.scale.set(1, 0.9, 1.6); body.add(b);
    const belly = mesh(sphere(0.13, 10, 8), M.drakeBelly, 0, -0.05, 0.02); belly.scale.set(0.9, 0.7, 1.4); body.add(belly);
    const neck = mesh(cyl(0.06, 0.09, 0.26, 8), M.drake, 0, 0.1, 0.26); neck.rotation.x = 0.9; body.add(neck);
    const head = new THREE.Group(); head.position.set(0, 0.2, 0.4); body.add(head);
    const skull = mesh(sphere(0.09, 10, 8), M.drake); skull.scale.set(0.9, 0.8, 1.3); head.add(skull);
    const snout = mesh(box(0.1, 0.06, 0.14), M.drake, 0, -0.02, 0.1); head.add(snout);
    for (const s of [-1, 1]) { const h = mesh(cone(0.025, 0.16, 5), M.bone, s * 0.05, 0.07, -0.06); h.rotation.x = -1.1; head.add(h); }
    eyes(head, M.eyeO, 0.03, 0.07, 0.045, 0.016);
    const tail = mesh(cone(0.08, 0.5, 7), M.drake, 0, 0, -0.42); tail.rotation.x = -Math.PI / 2 - 0.2; body.add(tail);
    for (let i = 0; i < 5; i++) body.add(mesh(cone(0.025, 0.07, 4), M.bone, 0, 0.13 - i * 0.012, 0.15 - i * 0.1));
    const ws = new THREE.Shape();
    ws.moveTo(0, 0.06); ws.lineTo(0.3, 0.16); ws.lineTo(0.62, 0.08); ws.quadraticCurveTo(0.52, -0.02, 0.48, -0.14); ws.quadraticCurveTo(0.38, -0.05, 0.3, -0.16); ws.quadraticCurveTo(0.2, -0.05, 0.1, -0.14); ws.lineTo(0, -0.06);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.1, 0.06, 0.02);
      const m = mesh(new THREE.ShapeGeometry(ws), M.drakeWing); m.rotation.x = -Math.PI / 2; m.scale.x = s; w.add(m);
      body.add(w); A.wings.push(w);
    }
    g.scale.setScalar(1.25);
  } else if (kind === 'golem') {
    // Steingolem: grobe Felsbrocken mit glühendem Runenkern
    for (const s of [-1, 1]) A.legs.push(limb(roughen(cyl(0.12, 0.1, 0.32, 6), 0.03, 2), M.stone, 0.32, s * 0.17, 0.34));
    const torso = new THREE.Group(); torso.position.y = 0.34; torso.rotation.x = 0.2; body.add(torso);
    const b = mesh(roughen(new THREE.DodecahedronGeometry(0.34, 1), 0.07, 9), M.stone, 0, 0.3, 0); b.scale.set(1.15, 1, 0.85); torso.add(b);
    torso.add(mesh(new THREE.OctahedronGeometry(0.08), M.rune.e, 0, 0.32, 0.3));
    for (const s of [-1, 1]) torso.add(mesh(roughen(new THREE.DodecahedronGeometry(0.16, 0), 0.04, 4 + s), M.stoneD, s * 0.38, 0.5, 0));
    const head = new THREE.Group(); head.position.set(0, 0.66, 0.08); torso.add(head);
    head.add(mesh(roughen(box(0.22, 0.17, 0.2), 0.03, 6), M.stoneD));
    eyes(head, M.eyeO, 0.01, 0.1, 0.055, 0.024);
    for (let i = 0; i < 3; i++) torso.add(mesh(roughen(new THREE.IcosahedronGeometry(0.05, 0), 0.02, i), M.mossStone, -0.2 + i * 0.18, 0.62 - (i % 2) * 0.1, -0.22));
    for (const s of [-1, 1]) A.arms.push(limb(roughen(cyl(0.1, 0.12, 0.52, 6), 0.03, 3 + s), M.stone, 0.52, s * 0.44, 0.5));
    A.arms.forEach(a => torso.add(a));
    for (const a of A.arms) a.add(mesh(roughen(new THREE.DodecahedronGeometry(0.13, 0), 0.03, 8), M.stoneD, 0, -0.56, 0));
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
    A.gait = 9; A.swing = 0.5; g.scale.setScalar(1.05);
  }
  A.legs.forEach(l => body.add(l));
  // Teamschimmer am Boden
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 24), new THREE.MeshBasicMaterial({ color: TEAM[pid], transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  // Lebensbalken
  const bar = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.06), new THREE.MeshBasicMaterial({ color: 0x0a0808, depthTest: false, transparent: true, opacity: 0.8 }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.04), new THREE.MeshBasicMaterial({ color: pid === 'p' ? 0x8fc8ff : 0xff5a46, depthTest: false }));
  fg.position.z = 0.001; bg.renderOrder = 10; fg.renderOrder = 11;
  bar.add(bg, fg); bar.position.y = A.fly ? 1.4 : kind === 'troll' || kind === 'golem' ? 1.3 : 0.95;
  g.add(bar);
  g.userData = { A, bar, fg };
  return g;
}

export function animateUnit(g, t, moving, slow) {
  const A = g.userData.A, k = slow ? 0.55 : 1;
  const ph = t * A.gait * k;
  if (A.fly) {
    A.body.position.y = 1.0 + Math.sin(t * 5) * 0.08;
    const w = Math.sin(t * (A.kind === 'drake' ? 7 : 16) * k) * 0.8; if (A.wings[0]) { A.wings[0].rotation.z = w; A.wings[1].rotation.z = -w; }
    return;
  }
  const s = moving ? Math.sin(ph) * A.swing : 0;
  if (A.hover) { A.body.position.y = 0.12 + Math.sin(t * 3) * 0.05; if (A.arms[0]) { A.arms[0].rotation.x = -0.6 + s * 0.3; A.arms[1].rotation.x = -0.6 - s * 0.3; } return; }
  if (A.legs[0]) { A.legs[0].rotation.x = s; A.legs[1].rotation.x = -s; }
  if (A.arms[0]) { A.arms[0].rotation.x = -s * 0.8; A.arms[1].rotation.x = s * 0.8 - 0.3; }
  A.body.position.y = moving ? Math.abs(Math.cos(ph)) * 0.03 : 0;
  if (A.wheels) { for (const w of A.wheels) w.rotation.x = -ph; A.body.position.y = 0; A.log.position.z = Math.max(0, Math.sin(ph * 0.4)) * 0.1; }
  if (A.cape) A.cape.rotation.x = 0.25 + Math.sin(ph * 0.5) * 0.08;
}

// ---------- Burg ----------
export function castleModel(pid) {
  initMaterials();
  const g = new THREE.Group(); g.userData = { cloths: [], flames: [] };
  const roof = M.roof[pid];
  const wallH = 0.9;
  g.add(mesh(box(2.2, wallH, 1.4), M.stone, 0, wallH / 2));
  // Zinnen
  for (let i = -5; i <= 5; i++) for (const z of [-0.66, 0.66]) if (i % 2 === 0) g.add(mesh(box(0.16, 0.16, 0.12), M.stone, i * 0.2, wallH + 0.08, z));
  for (const [x, z] of [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]]) {
    g.add(mesh(lathe([[0.36, 0], [0.34, 1.3], [0.4, 1.35], [0.4, 1.5], [0, 1.5]], 12), M.stone, x, 0, z));
    g.add(mesh(lathe([[0.46, 0], [0.38, 0.1], [0.14, 0.55], [0, 0.75]], 12), roof, x, 1.5, z));
    g.add(mesh(box(0.06, 0.14, 0.02), M.window, x, 1.0, z + (z > 0 ? 0.35 : -0.35)));
  }
  // Bergfried
  g.add(mesh(box(0.9, 2.1, 0.9), M.stoneD, 0, 1.05, -0.1));
  for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) { const a = i * Math.PI / 2; const m = mesh(box(0.18, 0.18, 0.12), M.stoneD, Math.cos(a) * 0.45 + Math.sin(a) * j * 0.3, 2.19, Math.sin(a) * 0.45 - 0.1 + Math.cos(a) * j * 0.3); m.rotation.y = a; g.add(m); }
  const keepRoof = mesh(lathe([[0.66, 0], [0.54, 0.12], [0.2, 0.85], [0, 1.15]], 4), roof, 0, 2.15, -0.1); keepRoof.rotation.y = Math.PI / 4; g.add(keepRoof);
  for (const [x, y] of [[-0.2, 1.4], [0.2, 1.4], [0, 1.8]]) g.add(mesh(box(0.08, 0.18, 0.02), M.window, x, y, 0.36));
  // Tor
  g.add(mesh(box(0.5, 0.62, 0.08), M.black, 0, 0.31, 0.7));
  g.add(mesh(box(0.42, 0.55, 0.04), M.wood, 0, 0.28, 0.74));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 6, 12, Math.PI), M.stoneD); arch.position.set(0, 0.6, 0.72); g.add(arch);
  // Fahnen
  for (const x of [-1.1, 1.1]) {
    g.add(mesh(cyl(0.015, 0.015, 0.8, 4), M.woodDark, x, 2.55, 0.7));
    const geo = new THREE.PlaneGeometry(0.5, 0.32, 10, 4); geo.translate(0.25, 0, 0);
    const tx = T.bannerTex(pid === 'p' ? '#2f4f7e' : '#7a1e1a', pid);
    const f = mesh(geo, new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide, roughness: 1 }), x, 2.78, 0.7);
    f.userData.cloth = { w: 0.5, base: geo.attributes.position.array.slice() }; g.add(f); g.userData.cloths.push(f);
  }
  // Fackeln am Tor
  for (const x of [-0.42, 0.42]) {
    g.add(mesh(cyl(0.02, 0.015, 0.25, 5), M.woodDark, x, 0.65, 0.78));
    const fl = new THREE.Mesh(sphere(0.05, 6, 4), glow(4, 1.8, 0.4)); fl.position.set(x, 0.8, 0.78); fl.scale.y = 1.6; g.add(fl); g.userData.flames.push(fl);
  }
  return g;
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
function colored(geo, hex) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
export function pineGeometry() {
  const parts = [colored(cyl(0.05, 0.08, 0.6, 5).translate(0, 0.3, 0), 0x3a2a1c)];
  for (let i = 0; i < 4; i++) parts.push(colored(roughen(cone(0.5 - i * 0.1, 0.7, 7), 0.06, i + 1).translate(0, 0.55 + i * 0.36, 0), [0x1f3324, 0x243a28, 0x1b2d20, 0x22382a][i]));
  return mergeGeometries(parts.map(p => { p.deleteAttribute('uv'); return p; }));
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
export function brazierModel() {
  initMaterials();
  const g = new THREE.Group();
  g.add(mesh(lathe([[0.18, 0], [0.12, 0.05], [0.05, 0.1], [0.05, 0.6], [0.22, 0.72], [0.26, 0.85], [0, 0.82]], 10), M.iron));
  const fl = new THREE.Mesh(cone(0.16, 0.35, 8), glow(4, 1.5, 0.3)); fl.position.y = 0.98; g.add(fl);
  g.userData.flame = fl;
  return g;
}
