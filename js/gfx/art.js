// Eigene, lokal ausgelieferte Spielillustrationen und Materialgrafiken.
// Keine externen Anfragen: Der Service Worker nimmt alle WebP-Dateien mit auf.
import * as THREE from 'three';
export const CARD_ART_IDS = [
  'goblin','bat','skeleton','orc','knight','troll','healer','ram',
  'ghost','golem','drake','recruit','k_aldric','k_mira','k_vorn','k_ysolde',
  'archer','cannon','frosttower','mage','poison','flame','ballista','fireball',
  'frost','rage','shield','haste','lightning','fog','curse','king',
];
const asset = path => new URL('../../assets/art/'+path, import.meta.url).href;
function imageFile(path, timeout=6000) {
  return new Promise((resolve,reject)=>{
    const image=new Image(), timer=setTimeout(()=>reject(new Error(path)),timeout);
    image.onload=()=>{clearTimeout(timer);resolve(image);};
    image.onerror=()=>{clearTimeout(timer);reject(new Error(path));};
    image.src=asset(path);
  });
}
export async function cardArt() {
  const pairs=await Promise.all(CARD_ART_IDS.map(async id=>{
    try{const img=await imageFile('cards/'+id+'.webp');return [id,img.src];}
    catch{return [id,null];}
  }));
  return Object.fromEntries(pairs.filter(([,url])=>url));
}
// Die Textur ist gleich beim ersten Bild benutzbar. Ein fehlendes Bild lässt
// die prozedurale Ersatztextur bestehen; beim Laden ändert sich nur der Inhalt.
export function artTexture(path, fallback, repeat=true) {
  const tex=new THREE.Texture(fallback.image);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;
  tex.repeat.set(1,1);tex.anisotropy=4;tex.needsUpdate=true;
  const image=new Image();
  image.onload=()=>{tex.image=image;tex.needsUpdate=true;};
  image.src=asset(path);
  return tex;
}
// Prozeduraler Ersatz für den Fall, dass eine Pflanzengrafik nicht geladen
// werden kann. Die fertigen Pflanzen sind detaillierte, ausgeschnittene Bilder.
function plantFallback(kind){
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d'),tree=kind==='spruce'||kind==='snow-spruce';
  if(tree){
    x.fillStyle='#66513c';x.fillRect(61,14,7,111);
    for(let i=0;i<6;i++){
      const y=20+i*15,w=13+i*8;
      x.fillStyle=kind==='snow-spruce'?(i%2?'#829a93':'#c3d6d7'):(i%2?'#405a2b':'#60783b');
      x.beginPath();x.moveTo(64,y-18);x.lineTo(64-w,y+26);x.lineTo(64+w,y+26);x.closePath();x.fill();
    }
  }else{
    for(let i=0;i<24;i++){
      const a=i*2.399,w=Math.sin(a)*48,h=26+(i*19)%58;
      x.strokeStyle=i%4?'#6a8b44':'#a7ac61';x.lineWidth=2+(i%3);
      x.beginPath();x.moveTo(64+(i%9)-4,123);x.quadraticCurveTo(64+w*.3,115-h*.6,64+w,123-h);x.stroke();
      if(kind==='bush'&&i%3===0){x.fillStyle=i%2?'#b8a2c9':'#dbbf75';x.beginPath();x.arc(64+w,123-h,4,0,Math.PI*2);x.fill();}
    }
  }
  return new THREE.CanvasTexture(c);
}
let plants;
export function plantArt() {
  if(!plants)plants=Object.fromEntries(['spruce','snow-spruce','bush','grass'].map(id=>{
    const f=plantFallback(id), t=artTexture('plants/'+id+'.webp',f,false);
    f.dispose();return [id,t];
  }));
  return plants;
}
// Gekreuzte, ortsfeste Ebenen statt einer Kamera-senkrechten Werbetafel.
// Bei Drehung bleiben die Pflanzen räumlich sichtbar. Ein InstancedMesh pro Art.
export function plantGeometry(width,height,planes=3) {
  const pos=[],uv=[],idx=[];
  for(let i=0;i<planes;i++){
    const a=i*Math.PI/planes, dx=Math.cos(a)*width/2,dz=Math.sin(a)*width/2, k=pos.length/3;
    pos.push(-dx,0,-dz,dx,0,dz,-dx,height,-dz,dx,height,dz);
    uv.push(0,0,1,0,0,1,1,1);idx.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}
export function plantMaterial(kind) {
  return new THREE.MeshStandardMaterial({map:plantArt()[kind],roughness:1,side:THREE.DoubleSide,
    alphaTest:.40,shadowSide:THREE.DoubleSide,depthWrite:true});
}
