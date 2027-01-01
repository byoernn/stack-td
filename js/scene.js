// 3D-Szene: lebendes Fantasy-Diorama mit Lichtstimmungen je Landschaft.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { DETAIL } from './autoquality.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MAPS, RULES, CARDS, baseOf, starOf } from './data.js';
import { diag, measureGpu } from './diag.js';
import { lanes, towerStats } from './game.js';
import * as T from './gfx/textures.js';
import { BIOMES, buildLandscape, valleyHeight, rockGeo, crystalClusterGeometry, crystalMaterial, animateLandscapeWater } from './gfx/landscape.js';
import { plantGeometry, plantMaterial } from './gfx/art.js';
import { M, TEAM, initMaterials, mesh, free, finishUnit, castleStage, castleFall, towerModel, eliteHalo, unitModel, animateUnit, castleModel, kingModel, spellModel, deadTreeGeometry, graveGeometry, pillarModel, ruinArchModel, brazierModel } from './gfx/models.js';

const S = 2.2; // Welt-Einheiten pro Rasterfeld
const FOG = 0x1d1a22;
// Wetter je Feld: Farbe, Größe, Fallgeschwindigkeit (negativ = steigt), seitliches Treiben, Nebeldichte
const WEATHER = {
  kristall: { color: [1.6, 2.8, 5], size: 0.26, vy: -0.25, sway: 0.25, fog: 0.03 },   // Kristallfunken
  zwilling: { color: [1.2, 1.4, 1.9], size: 0.2, vy: 7, sway: 0.05, fog: 0.036 },  // Regen
  oedland:  { color: [0.75, 0.62, 0.5], size: 0.24, vy: 0.5, sway: 0.6, fog: 0.034 },  // Asche
  flanke:   { color: [3, 1.3, 0.4], size: 0.2, vy: -0.45, sway: 0.15, fog: 0.03 },   // Glut
  dreizack: { color: [2, 2.1, 2.4], size: 0.3, vy: 0.9, sway: 0.35, fog: 0.033 },   // Schnee
};

// Aussehen je Feld: Platten, Weg, Boden, Bäume, Himmel (oben, Mitte, Horizont), Nebel, Licht von vorn und Besonderheit am Rand.
// Jede Landschaft hat eine eigene Farbe für Wege, Atmosphäre und Licht.
const LOOK = {
  kristall: { plate: 0x8c9ab4, road: 0xffe9c6, ground: 0x5c6880, tree: 0x8fa6c0, sky: [0x587a9b, 0x8cabc0, 0xc3d2d7], fog: 0x9caebd, key: 0xe2edff, pines: 195, dead: 8, graves: 6, shard: [0x9fe4ff, 0x2f9fe0, 1.1, 34] },
  zwilling: { plate: 0x84977a, road: 0xf2dcb4, ground: 0x64755a, tree: 0x9fc090, sky: [0x526d7a, 0x91a99e, 0xc1c6b0], fog: 0x91a799, key: 0xe7f5e1, pines: 270, dead: 10, graves: 34 },
  oedland:  { plate: 0xb8935f, road: 0xffe6bc, ground: 0x9a7a54, tree: 0xc0a070, sky: [0x7890a0, 0xbab5a4, 0xd4c19e], fog: 0xb7ad98, key: 0xffeed2, pines: 0, dead: 70, graves: 26 },
  flanke:   { plate: 0x8a716c, road: 0xffd8b4, ground: 0x5c4644, tree: 0x7c5c54, sky: [0x52606d, 0x857979, 0xb68b6f], fog: 0x867c77, key: 0xd9e4ed, pines: 50, dead: 44, graves: 10, shard: [0x3a2420, 0xe0440c, 0.75, 26] },
  dreizack: { plate: 0xb4c4da, road: 0xf2dcc0, ground: 0xa0b2cc, tree: 0xd0e4f6, sky: [0x6689b1, 0xa4bacd, 0xdbe5ec], fog: 0xb7c9da, key: 0xeef4ff, pines: 180, dead: 14, graves: 6, shard: [0xd8f2ff, 0x3f7ca8, 0.4, 16] },
};
const clamp01 = x => Math.max(0, Math.min(1, x));

const VignetteShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5;
      float v = (1.0 - smoothstep(0.20, 0.90, length(d * vec2(1.15, 1.0))));
      c.rgb *= mix(0.90, 1.0, v);
      float n = fract(sin(dot(vUv * 731.0 + time, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * 0.004;
      c.rgb = mix(c.rgb, c.rgb * vec3(1.02, 1.0, 0.98), 0.3);
      gl_FragColor = c; }`,
};

function skyDome() {
  const geo = new THREE.SphereGeometry(180, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x0b0e1c) }, mid: { value: new THREE.Color(0x2a2234) }, hor: { value: new THREE.Color(0x6a3f33) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, mid, hor; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0.08 ? mix(mid, top, smoothstep(0.08, 0.6, h)) : mix(hor, mid, smoothstep(-0.05, 0.08, h));
        float glowSun = pow(max(0.0, dot(vP, normalize(vec3(-0.6, 0.12, -0.8)))), 12.0);
        c += vec3(0.8, 0.65, 0.45) * glowSun * 0.18; gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat); m.userData.u = mat.uniforms; return m;
}

// Band entlang eines Weges (für Pflaster)
function ribbon(pts, width) {
  const pos = [], uv = [], idx = [];
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let mx = 1;
    if (i > 0 && i < pts.length - 1) {
      const d1x = p.x - a.x, d1z = p.z - a.z, l1 = Math.hypot(d1x, d1z) || 1;
      mx = 1 / Math.max(0.5, (d1x / l1) * dx + (d1z / l1) * dz);
    }
    const nx = -dz * width / 2 * mx, nz = dx * width / 2 * mx;
    if (i > 0) acc += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    pos.push(p.x + nx, 0.02, p.z + nz, p.x - nx, 0.02, p.z - nz);
    uv.push(0, acc / width, 1, acc / width);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export class Scene3D {
  constructor(canvas) {
    initMaterials();
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(FOG);
    this.scene.fog = new THREE.FogExp2(FOG, 0.03);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.47;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    const wide = canvas.clientWidth > canvas.clientHeight * 1.15;
    this.camera.position.set(wide ? 15 : 0, wide ? 10.6 : 15, wide ? 6 : 14);
    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.target.set(0, 0, 0.6); c.enablePan = false; c.enableDamping = true;
    c.minPolarAngle = 0.25; c.maxPolarAngle = 1.25; c.minDistance = 8; c.maxDistance = 42;
    // Warmes Sonnenlicht, kühles Fülllicht und Himmelsreflexe
    this.hemi = new THREE.HemisphereLight(0xd2e5f3, 0x80776a, 0.93); this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffefd0, 2.35);
    sun.position.set(-5.5, 14, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
    this.scene.add(sun);
    const moon = this.key = new THREE.DirectionalLight(0xdfe8ff, 0.80); moon.position.set(10, 9, 6); this.scene.add(moon);
    this.sky = skyDome(); this.scene.add(this.sky);
    this.board = new THREE.Group(); this.scene.add(this.board);
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.terrain();
    // Partikel
    this.soft = T.softSprite(); this.smoke = T.smokeSprite();
    this.parts = [];
    this.embers();
    // Nachbearbeitung
    // Kann die GPU nicht in Halbfloat-Puffer zeichnen (manche ältere Geräte, Emulatoren), bliebe das Bild
    // schwarz: dann 8-Bit-Puffer und kein Bloom
    this.floatRT = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
    if (!this.floatRT) diag.log('WARN', 'gfx.fallback', 'Keine Halbfloat-Puffer: Nachbearbeitung mit 8 Bit, ohne Bloom');
    this.composer = this.floatRT ? new EffectComposer(r) : new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.42, 1.25);
    this.bloom.enabled = this.floatRT;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.vignette = new ShaderPass(VignetteShader); this.composer.addPass(this.vignette);
    this.ray = new THREE.Raycaster();
    this.towers = new Map(); this.units = new Map(); this.shots = new Map(); this.leaving = [];
    // Freier Bereich zwischen den Leisten in CSS-Pixeln { l, t, r, b }; main.js setzt die Funktion
    this.freeRect = null;
    this.highlighted = new Set(); this.shake = { p: 0, e: 0 };
    this.lights = [];
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.setQuality('high');
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.frame();
  }

  // Kamera so nah wie möglich: Alle Sockel und beide Burgen füllen den freien Bereich zwischen den Leisten.
  // Die Blickrichtung bleibt, wenn der Spieler die Ansicht gedreht hat. Sonst gewinnt die Neigung mit dem größten Bild.
  frame() {
    const cam = this.camera, W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (!W || !H) return;
    const f = this.freeRect?.() || { l: 0, t: H * 0.08, r: W, b: H * 0.75 };
    const fw = Math.max(80, f.r - f.l), fh = Math.max(80, f.b - f.t);
    const tgt = this.controls.target, off = cam.position.clone().sub(tgt), az = Math.atan2(off.x, off.z), pol = Math.acos(clamp01(off.y / off.length()));
    const turned = Math.abs(az) > 0.02 || Math.abs(pol - (this.pol ?? pol)) > 0.02;
    const tan = Math.tan(cam.fov * Math.PI / 360), up = new THREE.Vector3(0, 1, 0);
    const pts = this.bounds || [[-5, 0, 0], [5, 0, 0], [0, 0, -7], [0, 0, 7], [0, 2.4, -6.4], [0, 2, 6.4]].map(p => new THREE.Vector3(...p));
    let best = null;
    for (const polar of turned ? [pol] : [0.5, 0.58, 0.66, 0.74, 0.82, 0.9]) {
      const dir = new THREE.Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az));
      const right = new THREE.Vector3().crossVectors(up, dir).normalize(), top = new THREE.Vector3().crossVectors(dir, right);
      const extent = d => {
        const e = [1e9, -1e9, 1e9, -1e9];
        for (const p of pts) {
          const q = p.clone().sub(tgt), z = d - q.dot(dir), k = H / 2 / (tan * z), x = q.dot(right) * k, y = q.dot(top) * k;
          e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); e[2] = Math.min(e[2], y); e[3] = Math.max(e[3], y);
        }
        return e;
      };
      let lo = 11, hi = 60;
      for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, e = extent(d); if (e[1] - e[0] > fw || e[3] - e[2] > fh) lo = d; else hi = d; }
      // Größe einer Figur in der Bildmitte; flachere Sicht zeigt mehr von ihr
      const score = (0.75 + Math.sin(polar) * 0.45) / hi;
      if (!best || score > best.score) best = { score, d: hi, e: extent(hi), dir, polar };
    }
    if (!turned) this.pol = best.polar;
    cam.position.copy(tgt).addScaledVector(best.dir, best.d);
    this.scene.fog.density = (this.fogBase || 0.03) * 17 / (best.d + 4);
    const cx = (best.e[0] + best.e[1]) / 2, cy = -(best.e[2] + best.e[3]) / 2;
    cam.setViewOffset(W, H, Math.round(W / 2 + cx - (f.l + f.r) / 2), Math.round(H / 2 + cy - (f.t + f.b) / 2), W, H);
    cam.updateProjectionMatrix();
  }

  // Grafikstufe: 'high' (Bloom, große Schatten), 'mid' (Handy: scharf und geglättet, ohne Bloom), 'low' (nur bei Ruckeln)
  // detail: Schritt der Bildschärfe auf 'mid', 0 = am schärfsten (js/autoquality.js)
  setQuality(q, detail = 0) {
    this.quality = q;
    const low = q === 'low', high = q === 'high', c = this.composer;
    this.bloom.enabled = high && this.floatRT;
    // Kantenglättung im Zwischenbild: Die Glättung der Leinwand selbst wirkt hier nicht
    const samples = low ? 0 : Math.min(!high && detail === DETAIL.length - 1 ? 2 : 4, this.renderer.capabilities.maxSamples || 0);
    if (c.renderTarget1.samples !== samples) for (const t of [c.renderTarget1, c.renderTarget2]) { t.samples = samples; t.dispose(); }
    const ratio = this.ratio = Math.min(devicePixelRatio, low ? 1 : high ? 2 : DETAIL[detail]);
    this.renderer.setPixelRatio(ratio); c.setPixelRatio(ratio);
    // Low: cache the static shadow map between changes to buildings.
    this.sun.shadow.autoUpdate = !low; this.sun.shadow.needsUpdate = true;
    const size = high ? 2048 : low ? 1024 : 1536;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.emberPts.geometry.setDrawRange(0, high ? 210 : 100);
    this.resize();
  }

  resetView() {
    this.controls.target.set(0, 0, 0.6); this.pol = undefined;
    const wide = this.canvas.clientWidth > this.canvas.clientHeight * 1.15;
    this.camera.position.set(wide ? 15 : 0, wide ? 10.6 : 15, wide ? 6 : 14);
    this.resize();
  }

  terrain() {
    const geo = new THREE.PlaneGeometry(140, 140, 100, 100); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const n = T.fbm(((x / 60) % 1 + 1) % 1, ((z / 60) % 1 + 1) % 1, 5, 5, 3);
      const y = valleyHeight(x,z);
      p.setY(i, y);
      const k = 0.82 + n * 0.3;
      col[i * 3] = k * 0.95; col[i * 3 + 1] = k; col[i * 3 + 2] = k * 0.85;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.groundMat = M.ground.clone();
    this.landDetail = T.landscapeTex(); this.groundMat.map=this.landDetail.map; this.groundMat.bumpMap=this.landDetail.bump; this.groundMat.bumpScale=.1;
    // Eigene UV-Skalierung des Weltbodens, damit die Textur des Spielareals unverändert bleibt.
    this.landDetail.map.repeat.set(1,1); this.landDetail.bump.repeat.set(1,1);
    const uv=geo.attributes.uv; for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*38,uv.getY(i)*38); const t = new THREE.Mesh(geo, this.groundMat); t.receiveShadow = true;
    this.worldGround=t;this.scene.add(t);
  }

  paintValley(biome,look) {
    // Layered desaturation and exposed rock on slope/height, written once
    // to the existing world mesh. Not a second terrain pass or texture.
    const g=this.worldGround.geometry,p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;
    const stone=new THREE.Color(biome.cliff),earth=new THREE.Color(biome.earth),fog=new THREE.Color(look.fog);
    const white=new THREE.Color(0xffffff),q=new THREE.Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),h=p.getY(i),dist=Math.hypot(x,z);
      const v=T.fbm(((x/60)%1+1)%1,((z/60)%1+1)%1,5,4,3);
      const rock=clamp01((1-n.getY(i))*2.2+Math.max(0,h-2.7)*.07+(v-.50)*.5);
      q.copy(white).lerp(earth,.20).lerp(stone,.55*rock);
      q.multiplyScalar(.81+.22*v);
      q.lerp(fog,clamp01((dist-22)/42)*.24);
      c.setXYZ(i,q.r,q.g,q.b);
    }
    c.needsUpdate=true;
  }

  embers() {
    // Halb so viele wie früher. Über dem Brett bleibt nur jeder achte Punkt, damit Figuren frei stehen.
    const n = 210, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x, z; do { x = (Math.random() - 0.5) * 26; z = (Math.random() - 0.5) * 26; } while (i % 8 && Math.abs(x) < 6.2 && Math.abs(z) < 7.6);
      pos[i * 3] = x; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = z;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: new THREE.Color(3, 1.3, 0.4), size: 0.09, map: this.soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
    this.emberPts = new THREE.Points(g, m); this.scene.add(this.emberPts);
  }

  build(G) {
    // Altes Feld samt Geometrien und eigenen Materialien freigeben, sonst wächst der Grafikspeicher mit jeder Partie
    this.sun.shadow.needsUpdate = true;
    free(this.board); free(this.dyn);
    this.board.clear(); this.dyn.clear(); this.parts = []; this.leaving = [];
    for (const l of this.lights) { this.scene.remove(l); l.dispose(); }
    this.lights = [];
    this.towers.clear(); this.units.clear(); this.shots.clear();
    this.slotMeshes = new Map();
    const map = MAPS[G.mapId];
    const rnd = T.rng(7 + G.mapId.length * 13);
    this.weather = WEATHER[G.mapId] || WEATHER.flanke;
    this.emberPts.material.color.setRGB(...this.weather.color); this.emberPts.material.size = this.weather.size;
    this.fogBase = this.weather.fog;
    const look = this.look = LOOK[G.mapId] || LOOK.flanke;
    this.scene.fog.color.set(look.fog); this.scene.background.set(look.fog); this.key.color.set(look.key);
    ['top', 'mid', 'hor'].forEach((k, i) => this.sky.userData.u[k].value.set(look.sky[i]));
    const biome=BIOMES[G.mapId]||BIOMES.kristall;
    this.sun.color.set(biome.light); this.hemi.color.set(biome.ambient);
    // Retain distinct weather: warmer, softer fill in the forests, cooler
    // and restrained in snow and volcanic ash. Same lights and shadow map.
    this.sun.intensity=biome.snow?2.12:biome.lava?2.2:2.35;
    this.hemi.intensity=biome.snow?.81:biome.lava?.76:.93;
    this.key.intensity=biome.lava?.66:biome.snow?.74:.80;
    const terrainMap=this.landDetail.surface[biome.snow?'snow':biome.lava?'rock':G.mapId==='oedland'?'dirt':'turf'];
    this.groundMat.map=terrainMap;this.groundMat.bumpMap=terrainMap;this.groundMat.bumpScale=.018;
    this.groundMat.color.set(0xffffff).lerp(new THREE.Color(biome.earth),.19);
    this.paintValley(biome,look);
    this.fogBase *= 1.02;
    this.emberPts.material.size *= .55;
    this.runeTex ||= T.runeRingTex();
    const edgeWidth=buildLandscape(this.board,G,map.rows,lanes(G.mapId),S,this.landDetail);
    this.waterAnimation={water:!!biome.water,springs:!!biome.water&&!biome.snow};
    // Diskrete Grenzsteine: gut sichtbar, aber keine magische Leuchtkette.
    for(let x=-3.6;x<=3.6;x+=1.2) {
      const o=mesh(new THREE.BoxGeometry(.13,.06,.13),M.bronze,x,.008,0);
      o.rotation.y=Math.PI/4; this.board.add(o);
    }
    // Pflasterwege mit Randsteinen
    const curbs = [], roadMat = M.cobble.clone(); roadMat.userData = {}; roadMat.map=this.landDetail.surface.dirt;roadMat.bumpMap=this.landDetail.surface.dirt;roadMat.color.set(G.mapId==='flanke'?0xb19a86:biome.snow?0xe0e7e9:0xe9d8bd);roadMat.bumpScale=.032;
    for (const L of lanes(G.mapId)) {
      const pts = [];
      for (let i = 1; i < L.pts.length; i++) {
        const [ax, az] = L.pts[i - 1], [bx, bz] = L.pts[i];
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) * 4));
        for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push({ x: (ax + (bx - ax) * k / n) * S, z: (az + (bz - az) * k / n) * S });
      }
      // Ecken abrunden
      const sm = pts.map((p, i) => i === 0 || i === pts.length - 1 ? p : { x: (pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, z: (pts[i - 1].z + p.z * 2 + pts[i + 1].z) / 4 });
      const road = new THREE.Mesh(ribbon(sm, 1.1), roadMat); road.receiveShadow = true; this.board.add(road);
      for (let i = 1; i < sm.length - 1; i += 1) {
        const a = sm[i - 1], b = sm[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
        for (const s of [-1, 1]) curbs.push({ x: sm[i].x - dz / l * 0.52 * s, z: sm[i].z + dx / l * 0.52 * s, r: Math.atan2(dx, dz) });
      }
    }
    const curbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.105, 0.07, 0.24), M.stoneD, curbs.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    curbs.forEach((c, i) => { q.setFromAxisAngle(up, c.r + (rnd() - 0.5) * 0.2); sc.set(1, 0.7 + rnd() * 0.6, 1); m4.compose(new THREE.Vector3(c.x, 0.04, c.z), q, sc); curbMesh.setMatrixAt(i, m4); });
    curbMesh.castShadow = false; curbMesh.receiveShadow = true; this.board.add(curbMesh);
    // Turmplätze: Sockel mit Runenkreis
    const runeTex = this.runeTex;
    for (const s of G.slots) {
      const g = new THREE.Group(); g.position.set(s.x * S, 0, s.z * S);
      const base = mesh(new THREE.LatheGeometry([[0.78, 0], [0.78, 0.08], [0.7, 0.14], [0.68, 0.2], [0, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 8), M.stone);
      base.rotation.y = Math.PI / 8; base.userData.slotId = s.id;
      const runeMat = new THREE.MeshBasicMaterial({ alphaMap: runeTex, color: new THREE.Color(TEAM[s.side]).multiplyScalar(1.4), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
      const rune = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), runeMat); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.205;
      g.add(base, rune);
      const rim=mesh(new THREE.TorusGeometry(.68,.038,5,20),M.bronze,0,.156,0); rim.rotation.x=Math.PI/2; g.add(rim);
      this.board.add(g);
      this.slotMeshes.set(s.id, { g, base, rune, color: new THREE.Color(TEAM[s.side]).multiplyScalar(1.4) });
    }
    // Burgen mit Fackellicht
    const last = map.rows.length - 1;
    this.castles = { e: castleModel('e'), p: castleModel('p') };
    this.castles.e.position.set(0, 0, -2.5 * S - 0.9);
    this.castles.p.position.set(0, 0, (last - 2.5) * S + 0.9); this.castles.p.rotation.y = Math.PI;
    for (const pid of ['e', 'p']) {
      const c = this.castles[pid]; this.board.add(c);
      const l = new THREE.PointLight(0xff9a4a, 3, 5, 1.8); l.position.set(c.position.x, 1.2, c.position.z + (pid === 'p' ? -1.3 : 1.3));
      this.scene.add(l); this.lights.push(l);
    }
    // Feuerschalen an den Rändern
    this.braziers = [];
    const edgeX=Math.min(6.1,edgeWidth-.35);
    for (const [x, z] of [[-edgeX, 0], [edgeX, 0]]) {
      const b = brazierModel(); b.position.set(x, 0, z); this.board.add(b); this.braziers.push(b);
      const l = new THREE.PointLight(0xff8a3a, 2, 4, 1.8); l.position.set(x, 1.3, z); this.scene.add(l); this.lights.push(l);
    }
    // Wald, Felsen, Ruinen, Gräber
    const scatter = (geo, mat, n, rmin, rmax, smin, smax, avoid, concentrated=false) => {
      const im = new THREE.InstancedMesh(geo, mat, n); let k = 0;
      for (let i = 0; i < n * 4 && k < n; i++) {
        const a = rnd() * Math.PI * 2, d = rmin + Math.pow(rnd(),concentrated?2.1:1) * (rmax - rmin), x = Math.cos(a) * d * 1.1, z = Math.sin(a) * d;
        if (avoid && avoid(x, z)) continue;
        const y = valleyHeight(x,z);
        q.setFromAxisAngle(up, rnd() * 6.3); const s = smin + rnd() * (smax - smin); sc.set(s, s * (0.85 + rnd() * 0.3), s);
        m4.compose(new THREE.Vector3(x, y, z), q, sc); im.setMatrixAt(k++, m4);
      }
      im.count = k; im.castShadow = false; im.receiveShadow = true; this.board.add(im);
    };
    const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, color: 0xffffff }), rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, color: look.ground });
    const nearCastle = (x, z) => Math.abs(x) < 3 && Math.abs(z) > 6 && Math.abs(z) < 11;
    // Preserve gaps in the forest so the viewer can see the terrain
    // ridges, ruins and water behind the play area. Grouping and planting
    // height use a persistent seed; no new instances.
    const grove=(x,z)=>T.fbm(((x/32)%1+1)%1,((z/32)%1+1)%1,153,4,4);
    if (look.pines) scatter(plantGeometry(1.32,2.25,3), plantMaterial(biome.snow?'snow-spruce':'spruce'), look.pines, 12.2, 39, 1.15, 2.6, (x,z)=>nearCastle(x,z)||grove(x,z)<.40||((biome.water||biome.lava)&&valleyHeight(x,z)<-1.65), true);
    scatter(deadTreeGeometry(), vc, look.dead, 10, 22, 1, 1.8, nearCastle);
    scatter(rockGeo(7,3),new THREE.MeshStandardMaterial({vertexColors:true,map:this.landDetail.surface.rock,bumpMap:this.landDetail.surface.rock,bumpScale:.025,roughness:.9,color:0xdfdcd1}),40,10.6,29,.28,.8,nearCastle);
    scatter(graveGeometry(), rock, look.graves, 9.6, 14, 0.9, 1.3, (x, z) => z > -4 || nearCastle(x, z));
    if (look.shard) {
      const [color, emissive,emissiveIntensity,n]=look.shard;
      scatter(crystalClusterGeometry(color,emissive),crystalMaterial(emissive,Math.min(.34,emissiveIntensity*.42)),n,9.2,17,.7,1.7,nearCastle);
    }
    for (let i = 0; i < 4; i++) {
      const a = rnd() * Math.PI * 2, d = 10 + rnd() * 3; let x = Math.cos(a) * d * 1.1, z = Math.sin(a) * d;
      if(biome.water||biome.lava)for(let k=0;k<7&&valleyHeight(x,z)<-1.58;k++){x*=1.08;z*=1.08;}
      if (nearCastle(x, z)) continue;
      const p = i<2 ? ruinArchModel(rnd) : pillarModel(rnd); p.position.set(x, valleyHeight(x,z), z); this.board.add(p);
    }
    // Reichweitenring
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.8), transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.visible = false;
    this.board.add(this.rangeRing);
    // Punkte, die immer im Bild sein müssen
    const v = (x, y, z) => new THREE.Vector3(x, y, z), zc = 2.5 * S + 0.9;
    this.bounds = [v(-1.5, 0, zc + 1.15), v(1.5, 0, zc + 1.15), v(0, 3.3, -zc), v(-1.5, 2.1, -zc), v(1.5, 2.1, -zc), v(0,3.3,zc), v(-1.5,0,-zc-1.15), v(1.5,0,-zc-1.15)];
    for (const { pts } of lanes(G.mapId)) for (const [x, z] of pts) this.bounds.push(v(x * S - 0.5, 0, z * S), v(x * S + 0.5, 0, z * S));
    for (const s of MAPS[G.mapId].rows.flatMap((n, i) => [[-(n - 1) / 2, i - 2.5], [(n - 1) / 2, i - 2.5]])) this.bounds.push(v(s[0] * S - 0.85, 0.2, s[1] * S), v(s[0] * S + 0.85, 0.2, s[1] * S));
    this.frame();
  }

  highlight(ids) {
    this.highlighted = new Set(ids || []);
    for (const [id, m] of this.slotMeshes) {
      const on = this.highlighted.has(id);
      m.rune.material.color.copy(on ? new THREE.Color(2.6, 1.9, 0.7) : m.color);
      m.rune.material.opacity = on ? 1 : 0.8;
    }
  }

  showRange(G, slotId, kind) {
    const s = slotId && G.slots.find(s => s.id === slotId);
    if (!s || !kind) { this.rangeRing.visible = false; return; }
    const b = baseOf(kind), mx = G.maxLevel || RULES.maxLevel, same = s.tower && s.tower.kind === b;
    const lvl = same ? Math.min(mx, s.tower.level + 1) : 1, star = Math.max(starOf(kind), same ? s.tower.star || 1 : 1);
    this.rangeRing.scale.setScalar(towerStats(b, lvl, star).range * S);
    this.rangeRing.position.set(s.x * S, 0.25, s.z * S);
    this.rangeRing.visible = true;
  }

  // Bildschirmposition eines Turmplatzes (für Karten-Animationen)
  slotScreen(id) {
    const m = this.slotMeshes?.get(id); if (!m) return null;
    const v = m.g.getWorldPosition(new THREE.Vector3()); v.y += 0.6; v.project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  pick(cx, cy) {
    if (!this.slotMeshes) return null;
    const rect = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector2((cx - rect.left) / rect.width * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const hits = this.ray.intersectObjects([...this.slotMeshes.values()].map(m => m.base), false);
    if (hits.length) return hits[0].object.userData.slotId;
    const th = this.ray.intersectObjects([...this.towers.values()].map(t => t.g), true);
    if (th.length) { let o = th[0].object; while (o && !o.userData.slotId) o = o.parent; return o?.userData.slotId; }
    return null;
  }

  // ---------- Partikel ----------
  spawn(o) {
    if (this.parts.length > 500) return;
    const mat = new THREE.SpriteMaterial({ map: o.smoke ? this.smoke : this.soft, color: o.color, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !o.add, opacity: o.op ?? 1 });
    const s = new THREE.Sprite(mat);
    s.position.set(o.x, o.y, o.z); s.scale.setScalar(o.size);
    this.dyn.add(s);
    this.parts.push({ s, v: o.v || new THREE.Vector3(), life: o.life, max: o.life, grow: o.grow || 0, g: o.g ?? 0, op: o.op ?? 1, size: o.size });
  }
  sparks(x, y, z, color, n, speed = 3, life = 0.5, size = 0.12) {
    for (let i = 0; i < n; i++) this.spawn({ x, y, z, color, add: true, size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.8), g: -6, v: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed) });
  }
  puff(x, y, z, color, n, size = 0.5, life = 1.2, op = 0.5) {
    for (let i = 0; i < n; i++) this.spawn({ x: x + (Math.random() - 0.5) * 0.3, y, z: z + (Math.random() - 0.5) * 0.3, color, smoke: true, size, life: life * (0.7 + Math.random() * 0.6), grow: 1.2, g: 0.6, op, v: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6) });
  }
  shockwave(x, z, color, maxR = 1.5, life = 0.6) {
    const o = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    o.rotation.x = -Math.PI / 2; o.position.set(x, 0.12, z); this.dyn.add(o);
    this.parts.push({ s: o, ring: true, life, max: life, maxR, op: 1 });
  }

  // Schwebende Zahl (Canvas-Sprite, nach Text zwischengespeichert)
  floatText(text, x, y, z, color = '#ffe6b0', size = 0.5, life = 0.9) {
    this.textCache = this.textCache || new Map();
    const key = text + color;
    let tex = this.textCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const x2 = c.getContext('2d');
      x2.font = '700 46px "Grenze Gotisch", Georgia, serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
      x2.lineWidth = 7; x2.strokeStyle = 'rgba(10,6,4,.9)'; x2.strokeText(text, 64, 34);
      x2.fillStyle = color; x2.fillText(text, 64, 34);
      tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      if (this.textCache.size > 200) this.textCache.clear();
      this.textCache.set(key, tex);
    }
    if (this.parts.length > 500) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    s.renderOrder = 20; s.position.set(x + (Math.random() - 0.5) * 0.3, y, z); s.scale.set(size * 2, size, 1);
    this.dyn.add(s);
    this.parts.push({ s, v: new THREE.Vector3(0, 1.1, 0), life, max: life, grow: 0, g: -0.6, op: 1, size, text: true });
  }

  consumeFx(G) {
    const last = MAPS[G.mapId].rows.length - 1;
    const castleZ = pid => (pid === 'p' ? last - 2.5 : -2.5) * S + (pid === 'p' ? 0.9 : -0.9);
    for (const e of G.fx.splice(0)) {
      const x = (e.x || 0) * S, z = (e.z || 0) * S;
      if (e.t === 'build') { this.puff(x, 0.3, z, 0x8a8070, 10, 0.7, 1.4, 0.6); this.sparks(x, 0.5, z, new THREE.Color(3, 2.2, 0.8), 18, 3, 0.8); this.shockwave(x, z, new THREE.Color(2.4, 1.8, 0.6), 1.3); }
      if (e.t === 'boom') { this.sparks(x, 0.5, z, new THREE.Color(4, 1.6, 0.4), e.big ? 30 : 12, e.big ? 5 : 3, 0.6, 0.16); this.puff(x, 0.4, z, 0x2a2622, e.big ? 12 : 6, 0.8, 1.6, 0.7); this.shockwave(x, z, new THREE.Color(3, 1.2, 0.3), e.big ? 2.4 : 1.2); }
      if (e.t === 'hit') { const c = { frosttower: new THREE.Color(0.8, 2.4, 3.5), mage: new THREE.Color(2.6, 1, 4), archer: new THREE.Color(2, 1.6, 1), flame: new THREE.Color(4, 1.6, 0.3), ballista: new THREE.Color(2.4, 1.8, 1.2), poison: new THREE.Color(0.8, 3.4, 0.5) }[e.kind] || new THREE.Color(2, 2, 2); this.sparks(x, 0.6, z, c, 6, 2, 0.35, 0.1); }
      if (e.t === 'die') { this.puff(x, e.fly ? 1 : 0.3, z, 0x4a4438, 6, 0.6, 1.2, 0.6); this.spawn({ x, y: e.fly ? 1.2 : 0.6, z, color: new THREE.Color(1.2, 1.8, 2.4), add: true, size: 0.35, life: 1.4, g: 1.5, v: new THREE.Vector3(0, 0.8, 0) }); }
      if (e.t === 'miss' && this.quality !== 'low') this.floatText('~', x, e.fly ? 1.9 : 1.4, z, '#b8c8ff', 0.5);
      if (e.t === 'shot') for (const q of this.towers.values()) if (Math.abs(q.g.position.x - x) < 0.1 && Math.abs(q.g.position.z - z) < 0.1) q.kick = 1;
      if (e.t === 'shot' && e.kind === 'cannon') this.puff(x, 0.9, z, 0x5a5650, 4, 0.4, 0.9, 0.55);
      if (e.t === 'dmg' && this.quality !== 'low' || e.t === 'dmg' && e.v >= 3) this.floatText(String(e.v), x, e.fly ? 1.9 : 1.4, z, e.poison ? '#9cff7a' : e.v >= 4 ? '#ffb070' : '#f3e2c0', e.v >= 4 ? 0.55 : 0.42);
      if (e.t === 'heal') { for (let i = 0; i < 6; i++) this.spawn({ x: x + (Math.random() - 0.5) * 0.8, y: 0.3, z: z + (Math.random() - 0.5) * 0.8, color: new THREE.Color(1, 3.4, 1.2), add: true, size: 0.14, life: 0.9, g: 1.4, v: new THREE.Vector3(0, 0.6, 0) }); }
      if (e.t === 'zap') { this.sparks(x, 1.6, z, new THREE.Color(1.6, 2.6, 5), 24, 4, 0.6, 0.12); this.shockwave(x, z, new THREE.Color(1.4, 2.2, 4.5), 1.4); }
      if (e.t === 'kinghit') this.floatText('−' + e.dmg, 0, 3.2, castleZ(e.pid), '#ff5a46', 1.0, 1.6);
      if (e.t === 'kinghit' || e.t === 'clash') {
        const cz = castleZ(e.pid);
        this.shake[e.pid] = 0.45;
        if (e.t === 'clash') this.sparks(0, 0.8, cz, new THREE.Color(3.5, 2.6, 1), 14, 4, 0.4, 0.1);
        else { this.sparks(0, 1.2, cz, new THREE.Color(4, 1, 0.4), 20, 4, 0.7, 0.15); this.puff(0, 1, cz, 0x2a2420, 8, 1, 1.6, 0.7); }
      }
      if (e.t === 'release') this.shockwave(0, castleZ(e.pid), e.full ? new THREE.Color(3, 2, 0.6) : new THREE.Color(1.6, 1.6, 1.8), e.full ? 5 : 3, 1);
      if (e.t === 'spell') this.spellFx(G, e, castleZ);
      if (e.t === 'royal') { const cz = castleZ(e.pid); this.shockwave(0, cz, new THREE.Color(4, 2.8, 0.8), 9, 1.6); this.sparks(0, 2, cz, new THREE.Color(4, 3, 1), 60, 7, 1.4, 0.18); }
      if (e.t === 'charged') { const cz = castleZ(e.pid); this.shockwave(0, cz, new THREE.Color(3, 2, 0.6), 3.5, 1.4); this.sparks(0, 1.5, cz, new THREE.Color(4, 2.6, 0.8), 30, 3, 1.2); }
    }
  }

  // Sichtbare Wirkung eines Zaubers beim Auslösen
  spellFx(G, e, castleZ) {
    const C = { frost: [0.9, 2.4, 4], fog: [1.6, 1.7, 1.9], curse: [2.6, 0.5, 3.8], rage: [4, 0.8, 0.4], shield: [1, 2, 4.4], haste: [4, 3.2, 0.6], fireball: [4.5, 1.6, 0.3], lightning: [1.6, 2.6, 5] }[e.id];
    if (!C) return;
    const col = new THREE.Color(...C);
    const foe = e.defend ? null : (e.pid === 'p' ? 'e' : 'p');
    const own = castleZ(e.pid);
    // Zauber gegen Türme: Wirkung an jedem gegnerischen Turm
    if (foe && ['frost', 'fog', 'curse'].includes(e.id)) {
      for (const s of G.slots) {
        if (s.side !== foe || !s.tower) continue;
        const x = s.x * S, z = s.z * S;
        if (e.id === 'fog') this.puff(x, 0.9, z, 0x9aa4b4, 8, 1.1, 2.2, 0.35);
        else { this.sparks(x, 1.2, z, col, 14, 2.2, 0.9, 0.12); this.shockwave(x, z, col, 1.1, 0.8); }
        if (e.id === 'frost') this.puff(x, 0.6, z, 0xbfe4ff, 4, 0.7, 1.4, 0.3);
      }
      return;
    }
    // Stärkungen der eigenen Welle und Verteidigungszauber: Wirkung an der eigenen Burg
    this.shockwave(0, own, col, e.id === 'shield' ? 3.2 : 2.4, 0.9);
    this.sparks(0, 1.2, own, col, e.id === 'rage' ? 36 : 22, e.id === 'haste' ? 5 : 3, 0.9, 0.14);
    if (e.id === 'fog' || e.id === 'frost') this.puff(0, 1, castleZ(e.pid === 'p' ? 'e' : 'p'), e.id === 'fog' ? 0x9aa4b4 : 0xbfe4ff, 10, 1.4, 2.4, 0.35);
  }

  clothWave(f, t) {
    const c = f.userData.cloth, p = f.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = c.base[i * 3]; p.setZ(i, Math.sin(x * 14 - t * 5) * 0.04 * (x / c.w)); }
    p.needsUpdate = true;
  }

  // ---------- Bild für Bild ----------
  sync(G, dt) {
    const t = this.time = (this.time || 0) + dt;   // dt = 0 hält in der Pause alle Bewegungen an
    if(this.waterAnimation)animateLandscapeWater(this.landDetail,this.waterAnimation.water,this.waterAnimation.springs,t);
    if (G) this.consumeFx(G);
    // Türme
    const seen = new Set();
    if (G) for (const s of G.slots) {
      if (!s.tower) continue;
      seen.add(s.id);
      const star = s.tower.star || 1, key = s.tower.kind + s.tower.level + 's' + star;
      let e = this.towers.get(s.id);
      if (!e || e.key !== key) {
        if (e) { this.dyn.remove(e.g); free(e.g); }
        const g = towerModel(s.tower.kind, s.tower.level, s.side);
        if (star > 1) { const halo = eliteHalo(0.68, 0.06, star); g.add(halo); g.userData.halo = halo; }
        g.position.set(s.x * S, 0.2, s.z * S);
        g.rotation.y = s.side === 'p' ? Math.PI : 0;
        g.userData.slotId = s.id;
        this.dyn.add(g);
        e = { key, g, pop: 0 };
        this.towers.set(s.id, e);
      }
      if (e.pop < 1) { this.sun.shadow.needsUpdate = true; e.pop = Math.min(1, e.pop + dt * 2.5); const k = 1 - Math.pow(1 - e.pop, 3); e.g.scale.set(1, k, 1); }
      // Rückstoß beim Schuss
      if (e.kick > 0) { e.kick = Math.max(0, e.kick - dt * 4); const k = Math.sin(e.kick * Math.PI) * (e.kick > 0.5 ? 1 : 0.6); const hd = e.g.userData.head; if (hd.userData.spin) hd.scale.setScalar(1 + k * 0.3); else { hd.position.x = -Math.sin(hd.rotation.y) * k * 0.16; hd.position.z = -Math.cos(hd.rotation.y) * k * 0.16; } }
      const ud = e.g.userData, h = ud.head;
      if (h.userData.spin) h.rotation.y += dt * h.userData.spin;
      if (h.userData.bob) h.position.y = h.userData.bob + Math.sin(t * 2 + s.x) * 0.07;
      if (s.tower.kind === 'cannon' || s.tower.kind === 'archer' || s.tower.kind === 'ballista') {
        const target = Math.atan2(s.tower.ax - s.x, s.tower.az - s.z) - e.g.rotation.y;
        h.rotation.y += (((target - h.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
      }
      for (const f of ud.cloths) this.clothWave(f, t + s.x);
      if (ud.halo) ud.halo.rotation.y += dt * 0.6;
    }
    for (const [id, e] of this.towers) if (!seen.has(id)) { this.sun.shadow.needsUpdate = true; this.dyn.remove(e.g); free(e.g); this.towers.delete(id); }

    // Monster
    const W = G && G.wave, live = new Set();
    if (W) for (const u of W.units) {
      if (u.state !== 'walk') continue;
      live.add(u.uid);
      let e = this.units.get(u.uid);
      if (!e) { e = unitModel(u.kind, W.attacker); const st = u.star || 1; e.scale.multiplyScalar(u.boss ? 2.05 : 1.68 * (1 + (st - 1) * 0.08)); if (st > 1 || u.boss) e.add(eliteHalo(0.3, 0.04, u.boss ? 5 : st)); e.userData.size = e.scale.x; e.userData.hp = u.hp; e.userData.flinch = 0; this.dyn.add(e); this.units.set(u.uid, e); this.puff(u.x * S, 0.2, u.z * S, 0x3a3028, 3, 0.4, 0.8, 0.4); }
      // On low/mobile quality, the cached static shadow map and contact rings
      // replace per-unit animated shadow renders.
      const lowShadow=this.quality==='low';
      if(e.userData.shadowLow!==lowShadow){
        e.traverse(m=>{if(!m.isMesh)return;if(m.userData.originalShadow===undefined)m.userData.originalShadow=m.castShadow;m.castShadow=!lowShadow&&m.userData.originalShadow;});
        e.userData.shadowLow=lowShadow;
      }
      e.position.set(u.x * S, 0.03, u.z * S);
      if (u.dx || u.dz) { const target = Math.atan2(u.dx, u.dz); e.rotation.y += (((target - e.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10); }
      animateUnit(e, t + u.uid, !(u.stun > 0), u.slow > 0, {distance:u.d*S, time:W.t, uid:u.uid, dt});
      // Treffer: kurz zusammenzucken
      const ud = e.userData; if (u.hp < ud.hp - 0.4) ud.flinch = 1; ud.hp = u.hp; ud.flinch = Math.max(0, ud.flinch - dt * 6);
      e.scale.set(ud.size * (1 + ud.flinch * 0.12), ud.size * (1 - ud.flinch * 0.16), ud.size * (1 + ud.flinch * 0.12)); ud.state = u;
      const bar = e.userData.bar;
      bar.quaternion.copy(e.quaternion).invert().multiply(this.camera.quaternion);
      const f = Math.min(1, Math.max(0, u.hp / u.maxHp));
      e.userData.fg.scale.x = Math.max(0.001, f); e.userData.fg.position.x = -0.22 * (1 - f);
      if (u.slow > 0 && Math.random() < dt * 8) this.spawn({ x: u.x * S, y: 0.5, z: u.z * S, color: new THREE.Color(0.8, 2, 3), add: true, size: 0.12, life: 0.6, g: 0.5 });
    }
    for (const [id, e] of this.units) if (!live.has(id)) {
      // Wer fällt, kippt um. Wer die Burg erreicht, schlägt zu.
      e.scale.setScalar(e.userData.size); this.units.delete(id);
      this.leaving.push({ e, k: 0, mode: e.userData.state?.state === 'dead' ? 'fall' : 'attack' });
    }
    this.leaving = this.leaving.filter(l => {
      l.k += dt * (l.mode === 'attack' ? 1.7 : 1.25);
      if (l.k >= 1) { this.dyn.remove(l.e); free(l.e); return false; }
      finishUnit(l.e, l.k, l.mode); return true;
    });

    // Geschosse
    const liveS = new Set();
    if (W) for (const sh of W.shots) {
      liveS.add(sh.id);
      let o = this.shots.get(sh.id);
      if (!o) {
        o = new THREE.Group();
        if (sh.kind === 'archer') { o.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4).rotateX(Math.PI / 2), M.woodDark)); o.add(mesh(new THREE.ConeGeometry(0.025, 0.07, 4).rotateX(Math.PI / 2).translate(0, 0, 0.22), M.iron)); }
        else if (sh.kind === 'ballista') { o.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5).rotateX(Math.PI / 2), M.woodDark)); o.add(mesh(new THREE.ConeGeometry(0.045, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.4), M.iron)); }
        else if (sh.kind === 'cannon') o.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), M.iron));
        else { const c = sh.kind === 'frosttower' ? new THREE.Color(1, 3, 4.5) : sh.kind === 'poison' ? new THREE.Color(0.8, 4, 0.6) : sh.kind === 'flame' ? new THREE.Color(5, 1.8, 0.3) : new THREE.Color(3.5, 1.2, 5); o.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }))); o.userData.trail = c; }
        o.userData.start = { x: sh.x, z: sh.z };
        this.dyn.add(o); this.shots.set(sh.id, o);
      }
      const st = o.userData.start, total = Math.hypot(sh.tx - st.x, sh.tz - st.z) + 0.001, left = Math.hypot(sh.tx - sh.x, sh.tz - sh.z);
      const arc = (sh.kind === 'cannon' ? 1.1 : sh.kind === 'archer' ? 0.5 : sh.kind === 'ballista' ? 0.25 : 0.15) * Math.sin(Math.PI * (1 - left / total));
      const np = new THREE.Vector3(sh.x * S, 0.6 + arc + (left / total) * 0.9, sh.z * S);
      if (o.position.lengthSq()) o.lookAt(np.clone().add(np.clone().sub(o.position)));
      o.position.copy(np);
      if (o.userData.trail && Math.random() < 0.8) this.spawn({ x: np.x, y: np.y, z: np.z, color: o.userData.trail, add: true, size: 0.16, life: 0.3 });
      if (sh.kind === 'cannon' && Math.random() < 0.4) this.spawn({ x: np.x, y: np.y, z: np.z, color: 0x6a6660, smoke: true, size: 0.2, life: 0.6, grow: 1, op: 0.35 });
    }
    for (const [id, o] of this.shots) if (!liveS.has(id)) { this.dyn.remove(o); free(o); this.shots.delete(id); }

    // Partikel
    this.parts = this.parts.filter(p => {
      p.life -= dt;
      const k = 1 - p.life / p.max;
      if (p.ring) { p.s.scale.setScalar(0.2 + k * p.maxR * S / 2); p.s.material.opacity = Math.max(0, 1 - k); }
      else {
        p.v.y += p.g * dt; p.s.position.addScaledVector(p.v, dt);
        if (p.text) p.s.scale.set(p.size * 2, p.size, 1); else p.s.scale.setScalar(p.size * (1 + p.grow * k));
        p.s.material.opacity = p.op * Math.max(0, 1 - k) * Math.min(1, k * 8 + 0.3);
      }
      if (p.life <= 0) { this.dyn.remove(p.s); p.s.material.dispose(); if (p.ring) p.s.geometry.dispose(); return false; }
      return true;
    });
    // Glut steigt auf
    const ep = this.emberPts.geometry.attributes.position;
    const WX = this.weather || WEATHER.flanke;
    for (let i = 0; i < ep.count; i++) {
      let y = ep.getY(i) - dt * WX.vy * (0.7 + (i % 7) * 0.1);
      if (y > 8) y = 0; else if (y < 0) y = 8;
      ep.setY(i, y); ep.setX(i, ep.getX(i) + Math.sin(t * 0.7 + i) * dt * WX.sway);
    }
    ep.needsUpdate = true;

    // Burgen, Fahnen, Flammen, Licht
    if (this.castles) for (const pid of ['p', 'e']) {
      const c = this.castles[pid];
      this.shake[pid] = Math.max(0, this.shake[pid] - dt);
      c.position.x = this.shake[pid] > 0 ? Math.sin(t * 70) * 0.25 * this.shake[pid] : 0;
      for (const f of c.userData.cloths) this.clothWave(f, t + (pid === 'p' ? 0 : 2));
      // Schaden in Stufen, am Ende Einsturz
      const P = G?.players?.[pid], mx = G?.maxHp?.[pid] || RULES.kingHp;
      if (P) {
        const lost = G.phase === 'over' && G.winner && G.winner !== pid, share = P.hp / mx, stage = G.mode === 'endless' && pid === 'e' ? 0 : share <= 0.25 ? 2 : share <= 0.5 ? 1 : 0;
        if (stage !== c.userData.stage) { this.sun.shadow.needsUpdate = true; if (stage > c.userData.stage && G.phase !== 'over') { this.puff(pid === 'p' ? 1 : -1, 1.6, c.position.z, 0x8a8072, 10, 0.9, 1.6, 0.7); this.shockwave(0, c.position.z, new THREE.Color(2.4, 1.6, 0.8), 2.4, 0.9); } castleStage(c, stage); }
        if (lost && c.userData.fall < 1) {
          this.sun.shadow.needsUpdate = true; const before = c.userData.fall; castleFall(c, Math.min(1, before + dt / 1.6)); this.shake[pid] = Math.max(this.shake[pid], 0.2);
          if (Math.floor(before * 9) !== Math.floor(c.userData.fall * 9)) { const x = (Math.random() - 0.5) * 2.4; this.puff(x, 0.4, c.position.z, 0x9a8f80, 7, 1.1, 1.8, 0.75); this.sparks(x, 0.8, c.position.z, new THREE.Color(4, 1.8, 0.5), 10, 4, 0.8, 0.13); }
          if (before < 0.75 && c.userData.fall >= 0.75) { this.shockwave(0, c.position.z, new THREE.Color(4, 2.4, 0.8), 7, 1.2); this.puff(0, 0.6, c.position.z, 0xa89c8a, 16, 1.6, 2.4, 0.7); }
        }
        // Rauch und Glut über einer beschädigten Burg
        if (stage && Math.random() < dt * 5 * stage) { const x = c.position.x + (pid === 'p' ? 1.1 : -1.1) * (Math.random() < 0.7 ? 1 : -0.2); this.puff(x, 1.7, c.position.z, 0x2c2824, 1, 0.5, 1.8, 0.45); if (Math.random() < 0.5) this.sparks(x, 1.6, c.position.z, new THREE.Color(4, 1.5, 0.3), 1, 1.2, 0.9, 0.12); }
      }
      for (const fl of c.userData.flames) fl.scale.set(1, 1.5 + Math.sin(t * 17 + fl.position.x * 9) * 0.25, 1);
    }
    this.lights.forEach((l, i) => { l.intensity = (i < 2 ? 3.4 : 2.2) * (0.85 + Math.sin(t * 11 + i * 3) * 0.08 + Math.sin(t * 23 + i) * 0.06); });
    if (this.braziers) for (const b of this.braziers) { const f = b.userData.flame; f.scale.set(1 + Math.sin(t * 13) * 0.06, 1 + Math.sin(t * 9 + b.position.x) * 0.15, 1); if (Math.random() < dt * 10) this.spawn({ x: b.position.x, y: 1.1, z: b.position.z, color: new THREE.Color(4, 1.6, 0.3), add: true, size: 0.12, life: 0.9, g: 1.5, v: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.8, (Math.random() - 0.5) * 0.3) }); }
    const pulse = 0.65 + Math.sin(t * 5) * 0.3;
    for (const id of this.highlighted) { const m = this.slotMeshes.get(id); if (m) m.rune.material.opacity = pulse; }

    this.controls.autoRotate = !G; this.controls.autoRotateSpeed = 0.35;
    this.controls.update();
    this.vignette.uniforms.time.value = t;
    measureGpu(this.renderer.getContext(), () => this.composer.render());
  }

  // ---------- Kartenbilder aus den 3D-Modellen ----------
  static portraits(kinds) {
    initMaterials();
    const W = 360, H = 264;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(W, H, false); r.setPixelRatio(1);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04;
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.65;
    scene.add(new THREE.HemisphereLight(0xd0dce8, 0x75634d, 1.35));
    const key = new THREE.DirectionalLight(0xffe2c0, 3.2); key.position.set(-3, 4, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9bbbe6, 2.0); rim.position.set(3, 2, -4); scene.add(rim);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 50);
    const out = {};
    for (const { id, make, view } of kinds) {
      const obj = make(); scene.add(obj);
      obj.updateMatrixWorld(true);
      // Nur sichtbare Teile zählen (Lebensbalken und Teamring sind ausgeblendet)
      // Flieger: nur sichtbare Teile zählen, sonst schwebt das Tier am oberen Rand (Bodenring ist ausgeblendet)
      let box = new THREE.Box3();
      if (view?.tight) obj.traverseVisible(o => { if (o.isMesh) box.expandByObject(o); }); else box = box.setFromObject(obj);
      const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      const fit = Math.max(size.y, size.x / (W / H) * 0.95) * (view?.zoom || 1);
      const dist = fit / 2 / Math.tan(15 * Math.PI / 180) * 1.12;
      const az = view?.az ?? 0.6, el = view?.el ?? 0.2;
      cam.position.set(ctr.x + Math.sin(az) * Math.cos(el) * dist, ctr.y + Math.sin(el) * dist, ctr.z + Math.cos(az) * Math.cos(el) * dist);
      cam.lookAt(ctr);
      r.render(scene, cam);
      const art=T.portraitBackdrop(W,H,id),ctx=art.getContext('2d');
      ctx.drawImage(r.domElement,0,0,W,H);
      // Dezente Vignette innerhalb der Karte, nicht auf dem Spielfeld.
      const shade=ctx.createRadialGradient(W*.5,H*.44,H*.12,W*.5,H*.48,W*.65);
      shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(15,12,10,.42)');
      ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
      out[id] = art.toDataURL('image/webp',.94);
      scene.remove(obj); free(obj);
    }
    scene.environment?.dispose(); pm.dispose(); r.dispose(); r.forceContextLoss();
    return out;
  }
}

export const PORTRAIT_SPECS = () => [
  ...['goblin', 'bat', 'skeleton', 'orc', 'knight', 'troll', 'healer', 'ram', 'ghost', 'drake', 'golem', 'recruit'].map(id => ({ id, make: () => { const g = unitModel(id, 'e'); g.userData.bar.visible = false; g.children.forEach(c => { if (c.geometry && c.geometry.type === 'RingGeometry') c.visible = false; }); animateUnit(g, 0.4, true, false); if (id === 'skeleton') { const grp = new THREE.Group(); for (const x of [-0.3, 0, 0.3]) { const s = unitModel('skeleton', 'e'); s.userData.bar.visible = false; s.children.forEach(c => { if (c.geometry && c.geometry.type === 'RingGeometry') c.visible = false; }); animateUnit(s, x * 3, true, false); s.position.set(x, 0, -Math.abs(x)); grp.add(s); } return grp; } return g; }, view: id === 'drake' || id === 'bat' ? { az: 0.5, el: 0.45, tight: true, zoom: 1.15 } : { az: 0.5, el: 0.12 } })),
  ...['archer', 'cannon', 'frosttower', 'mage', 'poison', 'ballista', 'flame'].map(id => ({ id, make: () => { const g = towerModel(id, 2, 'p'); g.userData.head.rotation.y = 0.6; return g; }, view: { az: 0.7, el: 0.25, zoom: id === 'ballista' ? 1.15 : 1 } })),
  ...['fireball', 'frost', 'rage', 'shield', 'haste', 'lightning', 'fog', 'curse', 'king'].map(id => ({ id, make: () => spellModel(id), view: { az: id === 'shield' || id === 'haste' || id === 'lightning' || id === 'fog' ? 0.3 : 0.5, el: 0.15, zoom: 1.1 } })),
  ...['aldric', 'mira', 'vorn', 'ysolde'].map(id => ({ id: 'k_' + id, make: () => kingModel(id), view: { az: 0.35, el: 0.1 } })),
];
