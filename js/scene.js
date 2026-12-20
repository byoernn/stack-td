// 3D-Darstellung mit Three.js. Alle Modelle werden aus Grundformen gebaut (keine externen Assets).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MAPS } from './data.js';
import { lanes, towerStats } from './game.js';

const S = 2.2; // Welt-Einheiten pro Rasterfeld
const TEAM = { p: 0x3d8bff, e: 0xff4d3d };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, flatShading: true, ...o });
const M = {
  stone: mat(0x8d8f8a), darkStone: mat(0x5d605c), wood: mat(0x8a5a32), roofWood: mat(0x6b3f22), iron: mat(0x3a3d42, { metalness: 0.5, roughness: 0.4 }),
  gold: mat(0xf2c14e, { metalness: 0.7, roughness: 0.3 }), ice: mat(0x8fe8ff, { emissive: 0x2fb8e0, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }),
  arcane: mat(0x5a3a8c), orb: mat(0xd59cff, { emissive: 0xb45cff, emissiveIntensity: 1.2 }), sand: mat(0xc9a66b), grass: mat(0x3f6b35), leaf: mat(0x2f5a2c), leaf2: mat(0x3c7a35),
  goblin: mat(0x6dbf4b), orc: mat(0x7d8c3a), troll: mat(0x7a8aa0), bone: mat(0xeae4d3), bat: mat(0x3b2a4a), steel: mat(0xb8c0c8, { metalness: 0.6, roughness: 0.35 }),
  red: mat(0xc0392b), black: mat(0x1d1d1f), white: mat(0xffffff),
};
const team = pid => mat(TEAM[pid]);

function mesh(geo, m, x = 0, y = 0, z = 0, cast = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true;
  return o;
}
const cyl = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

// ---------- Modelle ----------
function towerModel(kind, level, pid) {
  const g = new THREE.Group(), head = new THREE.Group();
  const tm = team(pid);
  if (kind === 'archer') {
    g.add(mesh(cyl(0.34, 0.42, 0.7), M.stone, 0, 0.35));
    g.add(mesh(cyl(0.4, 0.36, 0.4), M.wood, 0, 0.9));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(box(0.1, 0.16, 0.1), M.wood, Math.cos(a) * 0.36, 1.17, Math.sin(a) * 0.36)); }
    g.add(mesh(cone(0.5, 0.55), tm, 0, 1.45));
    g.add(mesh(cyl(0.015, 0.015, 0.5), M.wood, 0, 1.9));
    g.add(mesh(box(0.26, 0.15, 0.02), tm, 0.13, 2.05));
  } else if (kind === 'cannon') {
    g.add(mesh(cyl(0.48, 0.55, 0.55, 8), M.darkStone, 0, 0.28));
    g.add(mesh(cyl(0.52, 0.52, 0.1, 8), tm, 0, 0.6));
    head.position.y = 0.75;
    head.add(mesh(ball(0.26), M.iron));
    const barrel = mesh(cyl(0.09, 0.13, 0.7, 10), M.iron, 0, 0.08, 0.32);
    barrel.rotation.x = Math.PI / 2 - 0.25; head.add(barrel);
    g.add(head);
  } else if (kind === 'frosttower') {
    g.add(mesh(cyl(0.22, 0.38, 1.0, 6), M.stone, 0, 0.5));
    g.add(mesh(cyl(0.3, 0.22, 0.12, 6), tm, 0, 1.05));
    head.position.y = 1.55;
    head.add(mesh(new THREE.OctahedronGeometry(0.32), M.ice));
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, c = mesh(new THREE.OctahedronGeometry(0.09), M.ice, Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45); head.add(c); }
    head.userData.spin = 1.2; g.add(head);
  } else if (kind === 'mage') {
    g.add(mesh(cyl(0.2, 0.36, 1.4, 6), M.arcane, 0, 0.7));
    g.add(mesh(cyl(0.28, 0.28, 0.1, 6), tm, 0, 1.15));
    g.add(mesh(cone(0.34, 0.7, 6), M.arcane, 0, 1.75));
    head.position.y = 2.35;
    head.add(mesh(ball(0.16, 2), M.orb));
    head.userData.bob = true; g.add(head);
  }
  for (let i = 0; i < level; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.47 + i * 0.07, 0.035, 6, 20), M.gold, 0, 0.12 + i * 0.12);
    ring.rotation.x = Math.PI / 2; g.add(ring);
  }
  const s = 0.62 * (1 + 0.14 * (level - 1)) * S / 2.2;
  g.scale.setScalar(s);
  g.userData.head = head;
  return g;
}

function unitModel(kind, pid) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const ring = mesh(new THREE.RingGeometry(0.22, 0.3, 16), new THREE.MeshBasicMaterial({ color: TEAM[pid], transparent: true, opacity: 0.85 }), 0, 0.03, 0, false);
  ring.rotation.x = -Math.PI / 2; g.add(ring);
  const legs = (m, w, h) => { body.add(mesh(box(0.08, h, 0.08), m, -w, h / 2, 0)); body.add(mesh(box(0.08, h, 0.08), m, w, h / 2, 0)); };
  let scale = 1, fly = false;
  if (kind === 'goblin') {
    legs(M.goblin, 0.07, 0.18);
    body.add(mesh(ball(0.16), M.goblin, 0, 0.32));
    body.add(mesh(ball(0.13), M.goblin, 0, 0.55, 0.03));
    const e1 = mesh(cone(0.05, 0.2, 4), M.goblin, -0.15, 0.6), e2 = mesh(cone(0.05, 0.2, 4), M.goblin, 0.15, 0.6);
    e1.rotation.z = 1.2; e2.rotation.z = -1.2; body.add(e1, e2);
    body.add(mesh(box(0.04, 0.3, 0.04), M.wood, 0.17, 0.35, 0.08));
    scale = 0.85;
  } else if (kind === 'bat') {
    body.add(mesh(ball(0.14), M.bat, 0, 0, 0));
    body.add(mesh(cone(0.04, 0.1, 4), M.bat, -0.07, 0.14), mesh(cone(0.04, 0.1, 4), M.bat, 0.07, 0.14));
    const w1 = new THREE.Group(), w2 = new THREE.Group();
    w1.add(mesh(box(0.38, 0.02, 0.2), M.bat, -0.19, 0, 0)); w2.add(mesh(box(0.38, 0.02, 0.2), M.bat, 0.19, 0, 0));
    body.add(w1, w2); body.userData.wings = [w1, w2];
    body.position.y = 0.9; fly = true;
  } else if (kind === 'skeleton') {
    legs(M.bone, 0.05, 0.22);
    body.add(mesh(cyl(0.07, 0.09, 0.26, 6), M.bone, 0, 0.36));
    body.add(mesh(ball(0.1), M.bone, 0, 0.58));
    body.add(mesh(box(0.03, 0.34, 0.03), M.iron, 0.13, 0.38, 0.05));
    scale = 0.8;
  } else if (kind === 'orc') {
    legs(M.orc, 0.1, 0.24);
    body.add(mesh(box(0.38, 0.32, 0.26), M.orc, 0, 0.42));
    body.add(mesh(ball(0.14), M.orc, 0, 0.7, 0.03));
    body.add(mesh(cone(0.025, 0.08, 4), M.bone, -0.06, 0.66, 0.15), mesh(cone(0.025, 0.08, 4), M.bone, 0.06, 0.66, 0.15));
    const axe = mesh(box(0.05, 0.4, 0.05), M.wood, 0.25, 0.45, 0.08); body.add(axe); body.add(mesh(box(0.16, 0.12, 0.03), M.iron, 0.3, 0.62, 0.08));
  } else if (kind === 'knight') {
    legs(M.iron, 0.09, 0.26);
    body.add(mesh(cyl(0.16, 0.2, 0.34, 8), M.steel, 0, 0.44));
    body.add(mesh(cyl(0.12, 0.12, 0.16, 8), M.steel, 0, 0.7));
    body.add(mesh(cone(0.12, 0.12, 8), M.steel, 0, 0.84));
    body.add(mesh(box(0.04, 0.14, 0.18), M.red, 0, 0.88, -0.02));
    body.add(mesh(box(0.04, 0.5, 0.04), M.steel, 0.24, 0.5, 0.1));
    body.add(mesh(box(0.22, 0.28, 0.04), team(pid), -0.22, 0.46, 0.05));
  } else if (kind === 'troll') {
    legs(M.troll, 0.15, 0.3);
    body.add(mesh(ball(0.36), M.troll, 0, 0.62));
    body.add(mesh(ball(0.15), M.troll, 0, 0.98, 0.14));
    body.add(mesh(box(0.12, 0.46, 0.12), M.troll, -0.4, 0.5), mesh(box(0.12, 0.46, 0.12), M.troll, 0.4, 0.5));
    body.add(mesh(cyl(0.06, 0.12, 0.6, 6), M.wood, 0.46, 0.35, 0.15));
    scale = 1.1;
  }
  g.scale.setScalar(scale * 1.15);
  // Lebensbalken
  const bar = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.07), new THREE.MeshBasicMaterial({ color: 0x111111, depthTest: false }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.05), new THREE.MeshBasicMaterial({ color: pid === 'p' ? 0x6fd36f : 0xff6b5b, depthTest: false }));
  fg.position.z = 0.001; bg.renderOrder = 10; fg.renderOrder = 11;
  bar.add(bg, fg); bar.position.y = fly ? 1.35 : (kind === 'troll' ? 1.35 : 1.05);
  g.add(bar);
  g.userData = { body, bar, fg, fly };
  return g;
}

function castleModel(pid) {
  const g = new THREE.Group(), tm = team(pid);
  g.add(mesh(box(1.6, 0.9, 1.2), M.stone, 0, 0.45));
  for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) {
    g.add(mesh(cyl(0.28, 0.3, 1.3, 8), M.stone, x, 0.65, z));
    g.add(mesh(cone(0.36, 0.5, 8), tm, x, 1.55, z));
  }
  g.add(mesh(cyl(0.4, 0.45, 1.6, 8), M.darkStone, 0, 0.8));
  g.add(mesh(cone(0.55, 0.8, 8), tm, 0, 2.0));
  g.add(mesh(cyl(0.02, 0.02, 0.7), M.wood, 0, 2.7));
  const flag = mesh(box(0.5, 0.3, 0.02), tm, 0.25, 2.9); g.add(flag);
  g.add(mesh(box(0.36, 0.5, 0.05), M.wood, 0, 0.25, pid === 'p' ? -0.62 : 0.62));
  g.userData.flag = flag;
  return g;
}

function treeModel(r) {
  const g = new THREE.Group();
  const h = 0.6 + r() * 0.6;
  g.add(mesh(cyl(0.06, 0.09, h * 0.5, 5), M.wood, 0, h * 0.25));
  g.add(mesh(cone(0.38, h, 6), r() < 0.5 ? M.leaf : M.leaf2, 0, h * 0.85));
  g.add(mesh(cone(0.28, h * 0.7, 6), r() < 0.5 ? M.leaf : M.leaf2, 0, h * 1.25));
  g.scale.setScalar(0.8 + r() * 0.7);
  return g;
}

function seeded(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

// ---------- Szene ----------
export class Scene3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b2f24);
    this.scene.fog = new THREE.Fog(0x1b2f24, 24, 48);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 15, 12.5);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0, 0.6);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.minPolarAngle = 0.25; this.controls.maxPolarAngle = 1.2;
    this.controls.minDistance = 8; this.controls.maxDistance = 42;
    this.scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x2a3a20, 1.1));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(6, 14, 5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    this.scene.add(sun);
    this.board = new THREE.Group(); this.scene.add(this.board);
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.ray = new THREE.Raycaster();
    this.clock = new THREE.Clock();
    this.towers = new Map(); this.units = new Map(); this.shots = new Map(); this.effects = [];
    this.highlighted = new Set(); this.shake = { p: 0, e: 0 };
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Im Hochformat weiter wegzoomen, damit das ganze Feld sichtbar bleibt
    const dist = w / h < 1 ? 19 / Math.max(0.5, w / h) : 21.5;
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, Math.min(dist, 40));
    const d = Math.min(dist, 40);
    this.scene.fog.near = d + 4; this.scene.fog.far = d + 28;
    // Bild nach oben schieben, weil unten Hand und Stack liegen
    const shift = Math.round(h * (w < 820 ? 0.1 : 0.12));
    this.camera.setViewOffset(w, h, 0, shift, w, h);
    this.camera.updateProjectionMatrix();
  }

  build(G) {
    this.board.clear(); this.dyn.clear();
    this.towers.clear(); this.units.clear(); this.shots.clear(); this.effects = [];
    this.slotMeshes = new Map();
    const map = MAPS[G.mapId];
    const r = seeded(7 + G.mapId.length * 13);
    const ground = mesh(new THREE.CircleGeometry(40, 48), M.grass, 0, 0, 0, false);
    ground.rotation.x = -Math.PI / 2; this.board.add(ground);
    // Spielfeld-Plateau
    const plate = mesh(cyl(1, 1, 0.3, 6), mat(0x55604f), 0, -0.1, 0, false);
    plate.scale.set(7.6, 1, 8.6); plate.rotation.y = Math.PI / 6; this.board.add(plate);
    const mid = mesh(box(13, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.4 }), 0, 0.07, 0, false);
    this.board.add(mid);
    // Wege
    for (const L of lanes(G.mapId)) {
      for (let i = 1; i < L.pts.length; i++) {
        const [ax, az] = L.pts[i - 1], [bx, bz] = L.pts[i];
        const len = Math.hypot(bx - ax, bz - az) * S;
        const seg = mesh(box(0.7, 0.04, len), M.sand, (ax + bx) / 2 * S, 0.07, (az + bz) / 2 * S, false);
        seg.rotation.y = Math.atan2(bx - ax, bz - az); this.board.add(seg);
        const joint = mesh(cyl(0.35, 0.35, 0.04, 12), M.sand, bx * S, 0.07, bz * S, false); this.board.add(joint);
      }
    }
    // Turmplätze
    for (const s of G.slots) {
      const g = new THREE.Group();
      g.position.set(s.x * S, 0.05, s.z * S);
      const base = mesh(cyl(0.62, 0.7, 0.22, 6), M.stone.clone(), 0, 0.11);
      base.userData.slotId = s.id;
      const rim = mesh(new THREE.TorusGeometry(0.62, 0.04, 4, 6), new THREE.MeshBasicMaterial({ color: TEAM[s.side], transparent: true, opacity: 0.55 }), 0, 0.23, 0, false);
      rim.rotation.x = Math.PI / 2; rim.rotation.z = Math.PI / 6;
      g.add(base, rim); this.board.add(g);
      this.slotMeshes.set(s.id, { g, base, rim });
    }
    // Burgen
    const last = map.rows.length - 1;
    this.castles = { e: castleModel('e'), p: castleModel('p') };
    this.castles.e.position.set(0, 0, -2.5 * S - 0.6); this.castles.e.rotation.y = Math.PI;
    this.castles.p.position.set(0, 0, (last - 2.5) * S + 0.6);
    this.board.add(this.castles.e, this.castles.p);
    // Deko: Bäume und Felsen außerhalb des Feldes
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = 9.5 + r() * 12;
      const x = Math.cos(a) * d * 1.05, z = Math.sin(a) * d;
      const t = r() < 0.8 ? treeModel(r) : mesh(new THREE.DodecahedronGeometry(0.3 + r() * 0.5, 0), M.darkStone);
      t.position.set(x, 0, z); t.rotation.y = r() * 6; this.board.add(t);
    }
    // Reichweitenring
    this.rangeRing = mesh(new THREE.RingGeometry(0.97, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), 0, 0.1, 0, false);
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.visible = false;
    this.board.add(this.rangeRing);
  }

  highlight(ids) {
    this.highlighted = new Set(ids || []);
    for (const [id, m] of this.slotMeshes) {
      const on = this.highlighted.has(id);
      m.base.material.emissive.setHex(on ? 0xf2c14e : 0x000000);
      m.base.material.emissiveIntensity = on ? 0.5 : 0;
    }
  }

  showRange(G, slotId, kind) {
    const s = slotId && G.slots.find(s => s.id === slotId);
    if (!s || !kind) { this.rangeRing.visible = false; return; }
    const lvl = s.tower && s.tower.kind === kind ? Math.min(3, s.tower.level + 1) : 1;
    const r = towerStats(kind, lvl).range * S;
    this.rangeRing.scale.setScalar(r);
    this.rangeRing.position.set(s.x * S, 0.12, s.z * S);
    this.rangeRing.visible = true;
  }

  pick(cx, cy) {
    const rect = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector2((cx - rect.left) / rect.width * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const hits = this.ray.intersectObjects([...this.slotMeshes.values()].map(m => m.base), false);
    if (hits.length) return hits[0].object.userData.slotId;
    // Auch Klicks auf Türme zählen
    const th = this.ray.intersectObjects([...this.towers.values()].map(t => t.g), true);
    if (th.length) { let o = th[0].object; while (o && !o.userData.slotId) o = o.parent; return o?.userData.slotId; }
    return null;
  }

  burst(x, z, color, n = 8, y = 0.6, size = 0.08, spread = 2) {
    for (let i = 0; i < n; i++) {
      const p = mesh(ball(size, 0), new THREE.MeshBasicMaterial({ color, transparent: true }), x * S, y, z * S, false);
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread + 1, (Math.random() - 0.5) * spread);
      this.dyn.add(p); this.effects.push({ o: p, life: 0.7, max: 0.7, kind: 'part' });
    }
  }
  ringFx(x, z, color, maxR = 1.5, life = 0.6, y = 0.15) {
    const o = mesh(new THREE.RingGeometry(0.8, 1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }), x * S, y, z * S, false);
    o.rotation.x = -Math.PI / 2; this.dyn.add(o);
    this.effects.push({ o, life, max: life, kind: 'ring', maxR });
  }

  consumeFx(G) {
    const last = MAPS[G.mapId].rows.length - 1;
    for (const e of G.fx.splice(0)) {
      if (e.t === 'build') { this.burst(e.x, e.z, 0xf2c14e, 12, 0.3); this.ringFx(e.x, e.z, 0xf2c14e, 1.2); }
      if (e.t === 'boom') { this.burst(e.x, e.z, 0xff8a2a, e.big ? 22 : 10, 0.4, e.big ? 0.12 : 0.08); this.ringFx(e.x, e.z, 0xff6a00, e.big ? 2 : 1.2); }
      if (e.t === 'hit') this.burst(e.x, e.z, e.kind === 'frosttower' ? 0x8fe8ff : e.kind === 'mage' ? 0xd59cff : 0xffe7a0, 4, 0.6, 0.05, 1);
      if (e.t === 'die') this.burst(e.x, e.z, 0xdddddd, 14, e.fly ? 1 : 0.4, 0.07);
      if (e.t === 'kinghit' || e.t === 'clash') {
        const z = e.pid === 'p' ? last - 2.5 : -2.5;
        this.shake[e.pid] = 0.4;
        this.burst(0, z, e.t === 'clash' ? 0xf2c14e : 0xff3b2f, e.t === 'clash' ? 8 : 16, 1.2, 0.09, 3);
      }
      if (e.t === 'release') { const z = e.pid === 'p' ? last - 2.5 : -2.5; this.ringFx(0, z, e.full ? 0xf2c14e : 0xffffff, e.full ? 4 : 2.5, 0.9); }
      if (e.t === 'royal') { const z = e.pid === 'p' ? last - 2.5 : -2.5; this.ringFx(0, z, 0xf2c14e, 7, 1.4); this.burst(0, z, 0xf2c14e, 40, 2, 0.1, 5); }
      if (e.t === 'charged') { const z = e.pid === 'p' ? last - 2.5 : -2.5; this.ringFx(0, z, 0xf2c14e, 3, 1.2, 0.2); }
    }
  }

  sync(G, dt) {
    const t = this.clock.elapsedTime;
    this.consumeFx(G);
    // Türme
    const seen = new Set();
    for (const s of G.slots) {
      if (!s.tower) continue;
      seen.add(s.id);
      const key = s.tower.kind + s.tower.level;
      let e = this.towers.get(s.id);
      if (!e || e.key !== key) {
        if (e) this.dyn.remove(e.g);
        const g = towerModel(s.tower.kind, s.tower.level, s.side);
        g.position.set(s.x * S, 0.27, s.z * S);
        g.userData.slotId = s.id;
        g.scale.multiplyScalar(0.01);
        this.dyn.add(g);
        e = { key, g, pop: 0, base: g.scale.x * 100 };
        this.towers.set(s.id, e);
      }
      if (e.pop < 1) { e.pop = Math.min(1, e.pop + dt * 3); const k = e.pop < 1 ? 1 + Math.sin(e.pop * Math.PI) * 0.25 : 1; e.g.scale.setScalar(e.base * e.pop * k); }
      const h = e.g.userData.head;
      if (h) {
        if (h.userData.spin) h.rotation.y += dt * h.userData.spin;
        if (h.userData.bob) h.position.y = 2.35 + Math.sin(t * 2 + s.x) * 0.08;
        if (s.tower.kind === 'cannon') {
          const target = Math.atan2(s.tower.ax - s.x, s.tower.az - s.z);
          h.rotation.y += (((target - h.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
        }
      }
    }
    for (const [id, e] of this.towers) if (!seen.has(id)) { this.dyn.remove(e.g); this.towers.delete(id); }

    // Monster
    const W = G.wave, live = new Set();
    if (W) for (const u of W.units) {
      if (u.state !== 'walk') continue;
      live.add(u.uid);
      let e = this.units.get(u.uid);
      if (!e) { e = unitModel(u.kind, W.attacker); this.dyn.add(e); this.units.set(u.uid, e); }
      e.position.set(u.x * S, 0.08, u.z * S);
      if (u.dx || u.dz) e.rotation.y = Math.atan2(u.dx, u.dz);
      const b = e.userData.body;
      if (e.userData.fly) { b.position.y = 0.9 + Math.sin(t * 6 + u.uid) * 0.08; const w = Math.sin(t * 18 + u.uid) * 0.6; b.userData.wings[0].rotation.z = w; b.userData.wings[1].rotation.z = -w; }
      else b.position.y = Math.abs(Math.sin(t * 9 + u.uid)) * 0.06;
      b.rotation.z = u.slow > 0 ? Math.sin(t * 30) * 0.05 : 0;
      const bar = e.userData.bar;
      bar.quaternion.copy(e.quaternion).invert().multiply(this.camera.quaternion);
      const f = Math.max(0, u.hp / u.maxHp);
      e.userData.fg.scale.x = Math.max(0.001, f); e.userData.fg.position.x = -0.24 * (1 - f);
    }
    for (const [id, e] of this.units) if (!live.has(id)) { this.dyn.remove(e); this.units.delete(id); }

    // Geschosse
    const liveS = new Set();
    if (W) for (const sh of W.shots) {
      liveS.add(sh.id);
      let o = this.shots.get(sh.id);
      if (!o) {
        const c = { archer: 0xffe08a, cannon: 0x222222, frosttower: 0x8fe8ff, mage: 0xd59cff }[sh.kind];
        o = mesh(ball(sh.kind === 'cannon' ? 0.13 : 0.08, 1), new THREE.MeshBasicMaterial({ color: c }), 0, 0, 0, false);
        o.userData.start = { x: sh.x, z: sh.z };
        this.dyn.add(o); this.shots.set(sh.id, o);
      }
      const st = o.userData.start, total = Math.hypot(sh.tx - st.x, sh.tz - st.z) + 0.001, left = Math.hypot(sh.tx - sh.x, sh.tz - sh.z);
      const arc = sh.kind === 'cannon' ? Math.sin(Math.PI * (1 - left / total)) * 0.8 : 0;
      o.position.set(sh.x * S, 0.8 + arc + (left / total) * 0.6, sh.z * S);
    }
    for (const [id, o] of this.shots) if (!liveS.has(id)) { this.dyn.remove(o); this.shots.delete(id); }

    // Effekte
    this.effects = this.effects.filter(fx => {
      fx.life -= dt;
      const k = 1 - fx.life / fx.max;
      if (fx.kind === 'part') { fx.o.userData.v.y -= 9 * dt; fx.o.position.addScaledVector(fx.o.userData.v, dt); }
      if (fx.kind === 'ring') fx.o.scale.setScalar(0.2 + k * fx.maxR * S / 2);
      fx.o.material.opacity = Math.max(0, 1 - k);
      if (fx.life <= 0) { this.dyn.remove(fx.o); return false; }
      return true;
    });

    // Burgen wackeln bei Treffern, Flaggen wehen
    for (const pid of ['p', 'e']) {
      const c = this.castles[pid];
      this.shake[pid] = Math.max(0, this.shake[pid] - dt);
      c.position.x = this.shake[pid] > 0 ? Math.sin(t * 60) * 0.08 * this.shake[pid] * 3 : 0;
      c.userData.flag.rotation.y = Math.sin(t * 3 + (pid === 'p' ? 0 : 1)) * 0.3;
    }
    // Hervorgehobene Plätze pulsieren
    const pulse = 0.35 + Math.sin(t * 5) * 0.25;
    for (const id of this.highlighted) { const m = this.slotMeshes.get(id); if (m) m.base.material.emissiveIntensity = pulse; }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
