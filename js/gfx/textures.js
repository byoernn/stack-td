// Prozedurale Texturen (Canvas): Stein, Ziegel, Holz, Pflaster, Boden, Partikel, Runen.
import * as THREE from 'three';
import { artTexture } from './art.js';

// ---------- Rauschen ----------
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s, period) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = v => ((v % period) + period) % period;
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// Kachelbares fbm: x,y in [0,1)
export function fbm(x, y, s = 1, oct = 4, base = 4) {
  let sum = 0, amp = 0.5, f = base;
  for (let o = 0; o < oct; o++) { sum += amp * vnoise(x * f, y * f, s + o * 17, f); amp *= 0.5; f *= 2; }
  return sum / (1 - Math.pow(0.5, oct));
}
export function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
function tex(c, srgb = true, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const mix = (a, b, t) => a + (b - a) * t;
function rgb(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]; }

// Zeichnet Farb- und Höhenbild Pixel für Pixel. f(u,v) -> [r,g,b,height]
function paint(n, f) {
  const c = canvas(n), h = canvas(n), cx = c.getContext('2d'), hx = h.getContext('2d');
  const ci = cx.createImageData(n, n), hi = hx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [r, g, b, ht] = f(x / n, y / n, x, y), i = (y * n + x) * 4;
    ci.data[i] = r; ci.data[i + 1] = g; ci.data[i + 2] = b; ci.data[i + 3] = 255;
    const hv = Math.max(0, Math.min(255, ht * 255));
    hi.data[i] = hi.data[i + 1] = hi.data[i + 2] = hv; hi.data[i + 3] = 255;
  }
  cx.putImageData(ci, 0, 0); hx.putImageData(hi, 0, 0);
  return { c, h };
}

// Unregelmäßige Steinquader
export function stoneTex(base = 0x77746c, seed = 3, rows = 6) {
  const r = rng(seed), [R, G, B] = rgb(base);
  const bricks = [];
  for (let row = 0; row < rows; row++) {
    let x = row % 2 ? -r() * 0.3 : 0;
    const off = r() * 0.1;
    while (x < 1) { const w = 0.22 + r() * 0.22; bricks.push({ row, x0: x, x1: x + w, tone: 0.75 + r() * 0.4, off }); x += w; }
  }
  const { c, h } = paint(256, (u, v) => {
    const row = Math.floor(v * rows), fv = v * rows - row;
    let br = null;
    for (const b of bricks) if (b.row === row && ((u >= b.x0 && u < b.x1) || (u + 1 >= b.x0 && u + 1 < b.x1))) { br = b; break; }
    const fu = br ? ((u - br.x0 + 1) % 1) / (br.x1 - br.x0) : 0;
    const edge = Math.min(fv, 1 - fv, fu * 3, (1 - fu) * 3);
    const n = fbm(u, v, seed, 5, 8), n2 = fbm(u, v, seed + 9, 3, 32);
    const mortar = edge < 0.06;
    const tone = br ? br.tone : 0.6;
    const k = mortar ? 0.35 : tone * (0.7 + n * 0.5) * (0.85 + n2 * 0.25) * (edge < 0.15 ? 0.8 + edge * 1.3 : 1);
    const moss = Math.max(0, fbm(u, v, seed + 40, 4, 4) - 0.6) * 2.2;
    return [R * k * (1 - moss * 0.4), G * k * (1 + moss * 0.1), B * k * (1 - moss * 0.5), mortar ? 0.1 : 0.55 + n * 0.35 - (edge < 0.15 ? (0.15 - edge) * 2 : 0)];
  });
  return { map: tex(c), bump: tex(h, false) };
}

// Dachschindeln
export function shingleTex(base = 0x5a2e2a, seed = 5) {
  const [R, G, B] = rgb(base), rows = 10, cols = 8;
  const { c, h } = paint(256, (u, v) => {
    const row = Math.floor(v * rows), fv = v * rows - row;
    const uu = u * cols + (row % 2) * 0.5, col = Math.floor(uu), fu = uu - col;
    const round = Math.hypot((fu - 0.5) * 1.4, (1 - fv) * 0.9);
    const t = 0.65 + hash(col, row, seed) * 0.45;
    const n = fbm(u, v, seed, 4, 16);
    const shade = fv < 0.12 ? 0.45 : 0.75 + fv * 0.3;
    const k = t * shade * (0.8 + n * 0.35) * (round > 0.9 ? 0.6 : 1);
    return [R * k, G * k, B * k, fv * 0.8 + n * 0.2];
  });
  return { map: tex(c), bump: tex(h, false) };
}

// Holzbretter
export function plankTex(base = 0x6b4a2e, seed = 7) {
  const [R, G, B] = rgb(base), n = 5;
  const { c, h } = paint(256, (u, v) => {
    const p = Math.floor(u * n), fu = u * n - p;
    const grain = fbm((u * 3 + p * 0.37) % 1, v, seed + p, 4, 4);
    const lines = 0.5 + 0.5 * Math.sin((v * 40 + grain * 12 + p * 3) );
    const gap = fu < 0.05 || fu > 0.95;
    const t = 0.75 + hash(p, 0, seed) * 0.35;
    const k = gap ? 0.25 : t * (0.7 + lines * 0.2 + grain * 0.3);
    return [R * k, G * k, B * k, gap ? 0 : 0.5 + lines * 0.2];
  });
  return { map: tex(c), bump: tex(h, false) };
}

// Kopfsteinpflaster (Voronoi)
export function cobbleTex(base = 0x6e655a, seed = 11) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < 32; i++) pts.push([r(), r(), 0.88 + r() * 0.24]);
  const [R, G, B] = rgb(base);
  const { c, h } = paint(256, (u, v) => {
    let d1 = 9, d2 = 9, t = 1;
    for (const [px, py, tone] of pts) for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
      const d = Math.hypot(u - px - ox, v - py - oy);
      if (d < d1) { d2 = d1; d1 = d; t = tone; } else if (d < d2) d2 = d;
    }
    const e = d2 - d1, n = fbm(u, v, seed, 4, 16);
    const gap = e < 0.009;
    const dirt = fbm(u, v, seed + 3, 3, 4);
    const k = gap ? 0.66 : t * (0.86 + n * 0.22) * Math.min(1, 0.87 + e * 5);
    return [mix(R * k, 128 * k, dirt * 0.22), mix(G * k, 109 * k, dirt * 0.22), mix(B * k, 80 * k, dirt * 0.22), gap ? 0 : Math.min(1, 0.4 + e * 6) * (0.8 + n * 0.2)];
  });
  return { map: tex(c), bump: tex(h, false) };
}

// Waldboden: Moos, Erde, Laub
export function groundTex(seed = 13) {
  const { c, h } = paint(512, (u, v) => {
    const n = fbm(u, v, seed, 5, 4), m = fbm(u, v, seed + 5, 4, 16), d = fbm(u, v, seed + 9, 3, 64);
    const moss = Math.min(1, Math.max(0, (n - 0.42) * 3));
    const r = mix(92, 60, moss) * (0.75 + d * 0.4), g = mix(74, 82, moss) * (0.75 + d * 0.4), b = mix(52, 44, moss) * (0.75 + d * 0.4);
    const leaf = hash(Math.floor(u * 140), Math.floor(v * 140), seed) > 0.985;
    return leaf ? [92, 54, 28, 0.7] : [r * (0.8 + m * 0.3), g * (0.8 + m * 0.3), b * (0.8 + m * 0.3), n * 0.6 + d * 0.4];
  });
  return { map: tex(c, true, 14), bump: tex(h, false, 14) };
}

// Gebürstetes, angelaufenes Metall
export function metalTex(base = 0x4a4d52, seed = 17) {
  const [R, G, B] = rgb(base);
  const { c } = paint(128, (u, v) => {
    const s = fbm(u * 0.2 % 1, v, seed, 4, 32), n = fbm(u, v, seed + 2, 4, 8);
    const k = 0.7 + s * 0.3 + n * 0.2;
    return [R * k, G * k, B * k, 0];
  });
  return tex(c);
}

// Weicher Partikel
export function softSprite() {
  const c = canvas(64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Rauchwolke (unregelmäßig)
export function smokeSprite() {
  const { c } = paint(64, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2, n = fbm(u, v, 21, 4, 4);
    const a = Math.max(0, 1 - d - (n - 0.5) * 0.8);
    return [255, 255, 255, a];
  });
  // Höhe als Alpha übernehmen
  const x = c.getContext('2d'), img = x.getImageData(0, 0, 64, 64);
  for (let y = 0; y < 64; y++) for (let i = 0; i < 64; i++) {
    const d = Math.hypot(i / 64 - 0.5, y / 64 - 0.5) * 2, n = fbm(i / 64, y / 64, 21, 4, 4);
    img.data[(y * 64 + i) * 4 + 3] = Math.max(0, Math.min(255, (1 - d - (n - 0.5) * 0.8) * 255));
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Runenkreis für Turmplätze (als Alpha/Emissive)
export function runeRingTex(seed = 23) {
  const c = canvas(256), x = c.getContext('2d'), r = rng(seed);
  x.translate(128, 128);
  x.strokeStyle = '#fff'; x.lineCap = 'round';
  x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 118, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, 96, 0, Math.PI * 2); x.stroke();
  const n = 16;
  for (let i = 0; i < n; i++) {
    x.save(); x.rotate(i / n * Math.PI * 2); x.translate(0, -107); x.lineWidth = 2.2;
    x.beginPath();
    const k = Math.floor(r() * 5);
    if (k === 0) { x.moveTo(0, -7); x.lineTo(0, 7); x.moveTo(0, -3); x.lineTo(5, -7); }
    if (k === 1) { x.moveTo(-4, 7); x.lineTo(0, -7); x.lineTo(4, 7); }
    if (k === 2) { x.moveTo(0, -7); x.lineTo(0, 7); x.moveTo(-4, -2); x.lineTo(4, 2); }
    if (k === 3) { x.moveTo(-4, -7); x.lineTo(4, 0); x.lineTo(-4, 7); }
    if (k === 4) { x.moveTo(0, -7); x.lineTo(0, 7); x.moveTo(0, 0); x.lineTo(5, 5); x.moveTo(0, 0); x.lineTo(-5, 5); }
    x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); return t;
}

// Fahnenstoff mit Wappen
export function bannerTex(color, emblem) {
  const c = canvas(128), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  x.strokeStyle = '#d8b46a'; x.lineWidth = 5; x.strokeRect(6, 6, 116, 116);
  x.fillStyle = '#d8b46a'; x.translate(64, 64);
  if (emblem === 'p') { x.beginPath(); x.moveTo(0, -36); x.lineTo(28, -20); x.lineTo(24, 18); x.lineTo(0, 38); x.lineTo(-24, 18); x.lineTo(-28, -20); x.closePath(); x.fill(); x.fillStyle = color; x.fillRect(-4, -26, 8, 52); x.fillRect(-18, -8, 36, 8); }
  else { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 16 : 36; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Neutrale, kachelbare Materialmaske für Fels, Erde und Schnee. Die Feldfarben
// kommen aus Vertexfarben, damit die fünf Landschaften keine eigenen Texturen laden.
export function landscapeTex(seed=67) {
  const {c,h}=paint(256,(u,v,x,y)=>{
    const a=fbm(u,v,seed,4,4),b=fbm(u,v,seed+7,4,16),grain=hash(x,y,seed+9);
    const vein=Math.abs(Math.sin(v*28+6*a+u*5));
    const k=0.73+a*.15+b*.11+grain*.07+(vein<.07?-.1:0);
    return [255*k,250*k,241*k,.25+a*.3+b*.28+grain*.17];
  });
  const wave=paint(128,(u,v)=>{
    const a=fbm(u,v,seed+15,4,4);
    const band=Math.sin(2*Math.PI*(v*12+a*2.7+Math.sin(u*2*Math.PI)*.38));
    const fine=fbm(u,v,seed+21,3,16);
    const k=.82+.035*band+.08*fine;
    return [k*255,k*255,k*255,.5+.025*band+.1*fine];
  });
  // Vertikal lang gezogene Schaumfäden; periodisch in Y, damit das
  // Wasser über dieselbe Textur ohne Sprung nach unten laufen kann.
  const flow=paint(128,(u,v)=>{
    const a=fbm(u,v,seed+43,3,5),b=fbm(u,v,seed+61,3,12);
    const f=.5+.5*Math.sin(2*Math.PI*(u*11+.145*Math.sin(v*Math.PI*2)+.18*a));
    const streak=Math.pow(f,5)*(.48+.52*b),foam=.5+.5*Math.sin(v*Math.PI*8+u*Math.PI*4+a*4.5);
    const k=.48+.31*a+.20*streak+.10*foam;
    return [k*235,k*249,k*255,.5];
  });
  const map=tex(c),bump=tex(h,false);
  const surface=Object.fromEntries(['rock','turf','snow','dirt','cliff'].map(id=>[id,artTexture('surfaces/'+id+'.webp',map)]));
  surface.cliff.wrapS=surface.cliff.wrapT=surface.rock.wrapS=surface.rock.wrapT=THREE.MirroredRepeatWrapping;
  return {map,bump,surface,water:tex(wave.c),waterBump:tex(wave.h,false),flow:tex(flow.c)};
}

// Kleine Illustrationsbühnen für die gerenderten Spielmodelle. Die Figur bleibt
// dieselbe wie auf dem Feld; Tiefe, Silhouetten und Licht werden ins Bild komponiert.
export function portraitBackdrop(w,h,id) {
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d'),seed=[...id].reduce((a,v)=>a*31+v.charCodeAt(0),11)>>>0,r=rng((seed%2147483646)+1);
  const spell=['fireball','frost','rage','shield','haste','lightning','fog','curse','king'].includes(id);
  const tower=['archer','cannon','frosttower','mage','poison','ballista','flame'].includes(id);
  const icy=['frost','frosttower','ghost','shield','lightning'].includes(id);
  const warm=['flame','fireball','rage','cannon'].includes(id);
  const arc=['mage','curse','fog'].includes(id);
  const sky=icy?['#263d5a','#a4c7d7']:warm?['#45372f','#d5a36c']:arc?['#3c304d','#a49bbd']:tower?['#36556a','#bcb7a1']:['#34382d','#9d997e'];
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,sky[0]);g.addColorStop(.64,sky[1]);g.addColorStop(1,'#302d26');x.fillStyle=g;x.fillRect(0,0,w,h);
  const halo=x.createRadialGradient(w*.38,h*.25,1,w*.38,h*.25,w*.6);
  halo.addColorStop(0,icy?'rgba(208,242,255,.55)':'rgba(255,230,179,.52)');halo.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=halo;x.fillRect(0,0,w,h);
  if(!spell){
    // Tiefengestaffelte Bergketten und Ruinen.
    for(let j=0;j<3;j++){
      x.beginPath();x.moveTo(0,h);x.lineTo(0,h*(.45+j*.12));
      for(let i=0;i<18;i++)x.lineTo(i*w/17,h*(.41+j*.13)+(r()-.5)*h*(.34-j*.075));
      x.lineTo(w,h);x.closePath();x.fillStyle=['#687b86','#596965','#444a3a'][j];if(warm)x.fillStyle=['#948575','#756c5b','#504c3f'][j];x.globalAlpha=.72;x.fill();x.globalAlpha=1;
    }
    for(let i=0;i<12;i++){
      const xx=r()*w,yy=h*(.68+r()*.2),hh=h*(.08+r()*.28),ww=hh*.27;
      if(xx>w*.31&&xx<w*.69)continue;
      x.fillStyle=warm?'#655847':'#34493c';x.globalAlpha=.55;
      if(tower||i%3===0){x.fillRect(xx-ww*.32,yy-hh*.9,ww*.64,hh);x.fillRect(xx-ww*.42,yy-hh,ww*.25,hh*.2);x.fillRect(xx+ww*.12,yy-hh,ww*.25,hh*.2);}
      else{for(let k=0;k<3;k++){x.beginPath();x.moveTo(xx,yy-hh*(1-k*.23));x.lineTo(xx-ww*(.65+k*.17),yy-hh*(.48-k*.19));x.lineTo(xx+ww*(.65+k*.17),yy-hh*(.48-k*.19));x.fill();}}
      x.globalAlpha=1;
    }
    const floor=x.createLinearGradient(0,h*.65,0,h);floor.addColorStop(0,'rgba(78,75,58,0)');floor.addColorStop(1,'rgba(53,45,33,.88)');
    x.fillStyle=floor;x.fillRect(0,h*.65,w,h*.35);
  } else {
    x.save();x.translate(w*.5,h*.48);x.strokeStyle=icy?'rgba(200,238,255,.32)':'rgba(255,210,150,.30)';
    for(let j=0;j<3;j++){x.beginPath();x.ellipse(0,0,w*(.22+j*.04),h*(.25+j*.045),j*.3,0,Math.PI*2);x.lineWidth=j===1?1.5:.7;x.stroke();}
    for(let i=0;i<24;i++){x.rotate(Math.PI/12);x.beginPath();x.moveTo(w*.28,0);x.lineTo(w*.31,0);x.stroke();}
    x.restore();
  }
  for(let i=0;i<350;i++){x.fillStyle=i%2?'rgba(255,235,195,.045)':'rgba(15,20,20,.055)';x.fillRect(r()*w,r()*h,1+r()*2,1+r()*2);}
  return c;
}


// Materialstruktur von Haut, Leder, Schuppen und Stoff; neutral, damit die
// Teamfarbe und Beleuchtung nicht in die Textur eingebrannt werden.
export function creatureTex(kind,seed=91) {
  const {c,h}=paint(128,(u,v,x,y)=>{
    const a=fbm(u,v,seed,4,5),b=fbm(u,v,seed+7,3,22),n=hash(x,y,seed+13);
    let rel=.34+a*.26+b*.22+n*.18;
    if(kind==='skin')rel=.45+a*.20+b*.16+n*.19;
    else if(kind==='leather')rel=.32+a*.29+b*.19+n*.2;
    else if(kind==='scales'){
      const row=Math.floor(v*18),w=((u*12+(row%2)*.5)%1)-.5,z=(v*18%1)-.5;
      const seam=Math.abs(w)+Math.abs(z)*.66;
      rel=seam>.5?.34:.53+(.5-seam)*.65+n*.06;
    }else if(kind==='cloth'){
      rel=.47+a*.2+.10*Math.sin(x*2.4)+.10*Math.sin(y*2.4)+n*.06;
    }
    const k=.74+rel*.33;return [255*k,252*k,246*k,rel];
  });
  return {map:tex(c),bump:tex(h,false)};
}
