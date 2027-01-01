// Loader for the deliberately small, documented glTF 2.0 subset emitted by
// tools/build-diorama-glb.py. All files are local, versioned and offline.
import * as THREE from 'three';
import { legRig } from './motion.js';
export const UNIT_ASSETS=['goblin','orc','troll','knight','recruit','healer','skeleton','bat','drake','golem','ghost','ram'];
export const TOWER_ASSETS=['archer','cannon','frosttower','mage','poison','flame','ballista'];
export const MODEL_ASSETS=[...UNIT_ASSETS,...TOWER_ASSETS.map(k=>'tower-'+k),'castle','rocks','vegetation'];
const assetURL=name=>new URL('../../assets/models/'+name,import.meta.url);
const models=new Map();
let atlas, material, vegetationMaterial, spectral, ready;
const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const types={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
function parseGLB(buffer,name) {
  const d=new DataView(buffer);
  if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buffer.byteLength)throw Error('GLB header');
  const end=20+d.getUint32(12,true);
  if(d.getUint32(16,true)!==0x4e4f534a||d.getUint32(end+4,true)!==0x004e4942||end+8+d.getUint32(end,true)!==buffer.byteLength)throw Error('GLB chunks');
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,end-20)));
  if(json.asset.version!=='2.0'||json.images?.[0]?.uri!==(name==='vegetation'?'vegetation.jpg':'atlas.jpg'))throw Error('GLB atlas');
  const base=end+8;
  function access(i) {
    const a=json.accessors[i], v=json.bufferViews[a.bufferView], T=types[a.componentType], n=dims[a.type];
    if(!T||!n||a.sparse)throw Error('GLB accessor');
    const off=base+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||n*T.BYTES_PER_ELEMENT;
    let arr;
    if(stride===n*T.BYTES_PER_ELEMENT)arr=new T(buffer,off,a.count*n);
    else {arr=new T(a.count*n);for(let j=0;j<a.count;j++)arr.set(new T(buffer,off+j*stride,n),j*n);}
    return {arr,n,norm:!!a.normalized};
  }
  const axes={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'};
  const parts=new Map(), byMesh=[];
  for(const m of json.meshes) {
    if(m.primitives.length!==1||m.primitives[0].mode!==4)throw Error('GLB primitive');
    const pr=m.primitives[0], g=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(axes))if(pr.attributes[name]!==undefined){
      let {arr,n,norm}=access(pr.attributes[name]);
      // WebGL attributes are normalized once on the GPU; Three's CPU skin
      // bounds use normalized weights reliably as float, even on older builds.
      if(name==='WEIGHTS_0'){arr=Float32Array.from(arr,x=>x/255);norm=false;}
      g.setAttribute(attr,new THREE.BufferAttribute(arr,n,norm));
    }
    const indices=access(pr.indices);g.setIndex(new THREE.BufferAttribute(indices.arr,1));
    const col=access(pr.attributes.COLOR_0),team=access(pr.attributes._TEAM);
    // Geometry is immutable and shared. At most two color variants, not one
    // vertex buffer per enemy. RGB vertex color multiplied with atlas.
    const color=(pid)=>{
      const result=new Float32Array(col.arr.length/4*3);
      const tint=pid==='p'?[.36,.63,1]:pid==='e'?[1,.31,.22]:[1,1,1];
      for(let j=0;j<team.arr.length;j++){
        const uv=g.attributes.uv, magic=team.arr[j]&&pid&&uv.getX(j)>=.75&&uv.getY(j)<.25;
        const max=Math.max(col.arr[j*4],col.arr[j*4+1],col.arr[j*4+2])/255;
        const jewel=pid==='p'?[.22,.72,1]:[1,.39,.18];
        for(let k=0;k<3;k++)result[j*3+k]=magic?max*jewel[k]:col.arr[j*4+k]/255*(team.arr[j]?tint[k]:1);
      }
      return new THREE.BufferAttribute(result,3);
    };
    g.setAttribute('color',color(null));g.computeBoundingBox();g.computeBoundingSphere();g.userData.shared=true;
    byMesh.push({g,color,team:team.arr.some(Boolean),variants:new Map()});
  }
  json.nodes.forEach(node=>{if(node.mesh!==undefined)parts.set(node.name,{...byMesh[node.mesh],pivot:node.extras?.pivot||[0,0,0]});});
  const skin=json.skins?.[0], joints=skin?.joints.map(i=>json.nodes[i]), inverse=skin?access(skin.inverseBindMatrices).arr:null;
  // glTF node indices are not necessarily bone-array offsets. Resolve the
  // explicit parent hierarchy once while loading the shared asset.
  let parents=null;
  if(skin){
    const map=new Map(skin.joints.map((node,i)=>[node,i]));
    parents=Array(joints.length).fill(-1);
    joints.forEach((node,i)=>{for(const child of node.children||[]){const c=map.get(child);if(c!==undefined)parents[c]=i;}});
  }
  return {parts,meta:json.extras,joints,inverse,parents};
}
function atlasPromise(){
  return new Promise((resolve,reject)=>{
    const im=new Image();let timer=setTimeout(()=>reject(Error('atlas timeout')),12000);
    im.onload=()=>{clearTimeout(timer);atlas=new THREE.Texture(im);atlas.flipY=false;atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=4;atlas.needsUpdate=true;
      material=new THREE.MeshStandardMaterial({map:atlas,roughness:.88,metalness:.04,vertexColors:true,side:THREE.DoubleSide});
      // The saturated coloured crystals, flame and eyes use the ivory tile.
      // Emission is calculated from their existing vertex colour: no extra
      // material section, texture or draw call.
      material.onBeforeCompile=shader=>{
        // The narrow exposed mortar core should match the cooler limestone
        // of the geometric ashlar; tint its existing atlas sample, not the
        // characters or team fabric. No second texture lookup.
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          #ifdef USE_MAP
          vec2 diffuseTile = floor(vMapUv * 4.0);
          float masonryCore = (1.0-step(0.5,abs(diffuseTile.x)))*(1.0-step(0.5,abs(diffuseTile.y-2.0)));
          diffuseColor.rgb *= mix(vec3(1.0),vec3(0.62,0.68,0.73),masonryCore);
          #endif`);
        // IRON (2), GOLD (13), and SCALE (6) are already separate
        // atlas tiles. Classify them without an extra texture or material.
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          #ifdef USE_MAP
          vec2 tile = floor(vMapUv * 4.0);
          float metalTile = max((1.0-step(0.5,abs(tile.x-2.0)))*(1.0-step(0.5,abs(tile.y))),
                                (1.0-step(0.5,abs(tile.x-1.0)))*(1.0-step(0.5,abs(tile.y-3.0))));
          float scaleTile = (1.0-step(0.5,abs(tile.x-2.0)))*(1.0-step(0.5,abs(tile.y-1.0)));
          roughnessFactor = mix(roughnessFactor,0.44,metalTile);
          roughnessFactor = mix(roughnessFactor,0.67,scaleTile);
          // Limestone stays matte; slate has a subtle directional sheen.
          float limestone = (1.0-step(0.5,abs(tile.y-2.0)))*(1.0-step(1.5,tile.x));
          float slate = (1.0-step(0.5,abs(tile.y-2.0)))*(1.0-step(0.5,abs(tile.x-3.0)));
          roughnessFactor = mix(roughnessFactor,0.96,limestone);
          roughnessFactor = mix(roughnessFactor,0.74,slate);
          #endif`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          #ifdef USE_MAP
          metalnessFactor = mix(metalnessFactor,0.56,metalTile);
          #endif`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          #if defined(USE_MAP) && defined(USE_COLOR)
          vec3 jewelColor = vColor.rgb;
          float chroma = max(jewelColor.r,max(jewelColor.g,jewelColor.b))-min(jewelColor.r,min(jewelColor.g,jewelColor.b));
          float jewel = step(0.75,vMapUv.x)*(1.0-step(0.25,vMapUv.y))*smoothstep(0.24,0.52,chroma);
          totalEmissiveRadiance += jewelColor*jewel*0.68;
          #endif`);
      };
      material.customProgramCacheKey=()=> 'diorama-atlas-3';
      material.userData.shared=true;resolve();};
    im.onerror=()=>{clearTimeout(timer);reject(Error('atlas unavailable'));};im.src=assetURL('atlas.jpg').href;
  });
}
function vegetationAtlasPromise(){
  return new Promise((resolve,reject)=>{
    const im=new Image(),timer=setTimeout(()=>reject(Error('vegetation atlas timeout')),12000);
    im.onload=()=>{
      clearTimeout(timer);
      const map=new THREE.Texture(im);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
      vegetationMaterial=new THREE.MeshStandardMaterial({map,roughness:.89,metalness:0,vertexColors:true,side:THREE.DoubleSide});
      vegetationMaterial.userData.shared=true;resolve();
    };
    im.onerror=()=>{clearTimeout(timer);reject(Error('vegetation atlas unavailable'));};
    im.src=assetURL('vegetation.jpg').href;
  });
}
async function load(name){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{const response=await fetch(assetURL(name+'.glb'),{signal:ctrl.signal});if(!response.ok)throw Error('HTTP '+response.status);return parseGLB(await response.arrayBuffer(),name);}
  finally{clearTimeout(timer);}
}
export function loadDioramaAssets(){
  return ready ||= (async()=>{
    const [image,foliage,files]=await Promise.all([atlasPromise().then(()=>true,()=>false),vegetationAtlasPromise().then(()=>true,()=>false),Promise.allSettled(MODEL_ASSETS.map(load))]);
    files.forEach((f,i)=>{
      const name=MODEL_ASSETS[i];
      if(f.status==='fulfilled'&&(name==='vegetation'?foliage:image))models.set(name,f.value);
    });
    if(models.size!==MODEL_ASSETS.length)console.warn('GLB: Ersatzmodelle aktiv',MODEL_ASSETS.length-models.size);
    return models.size;
  })();
}
export const loadedDioramaCount=()=>models.size;
function geometry(part,pid){
  if(!pid||!part.team)return part.g;
  if(!part.variants.has(pid)){
    // Attribute buffers are shared, only the color buffer differs by team.
    const g=new THREE.BufferGeometry();
    for(const [k,v] of Object.entries(part.g.attributes))g.setAttribute(k,k==='color'?part.color(pid):v);
    g.setIndex(part.g.index);g.boundingBox=part.g.boundingBox.clone();g.boundingSphere=part.g.boundingSphere.clone();g.userData.shared=true;
    part.variants.set(pid,g);
  }
  return part.variants.get(pid);
}
function meshOf(part,pid){const o=new THREE.Mesh(geometry(part,pid),material);o.castShadow=o.receiveShadow=true;o.userData.dioramaGLB=true;return o;}
export function glbUnit(kind,pid){
  const asset=models.get(kind);if(!asset?.joints)return null;
  const g=new THREE.Group(), body=new THREE.Group();g.add(body);
  const a=asset.meta, A={body,kind,legs:[],arms:[],wings:[],cape:null,fly:!!a.fly,hover:!!a.hover,gait:a.gait,swing:a.swing};
  const bones=asset.joints.map(n=>{const b=new THREE.Bone();b.name=n.name;b.position.fromArray(n.translation||[0,0,0]);return b;});
  // Each instance shares the geometry but owns its articulated hierarchy.
  for(let i=1;i<bones.length;i++)bones[asset.parents[i] < 0 ? 0 : asset.parents[i]].add(bones[i]);
  const inv=bones.map((_,i)=>new THREE.Matrix4().fromArray(asset.inverse,i*16));
  if(kind==='ghost'&&!spectral){spectral=material.clone();Object.assign(spectral,{transparent:true,opacity:.76,depthWrite:false,forceSinglePass:true,emissive:new THREE.Color(0x2a4666),emissiveIntensity:.32});spectral.userData.shared=true;}
  const skin=new THREE.SkinnedMesh(geometry(asset.parts.get('model'),pid),kind==='ghost'?spectral:material);skin.add(bones[0]);skin.bind(new THREE.Skeleton(bones,inv),new THREE.Matrix4());
  skin.castShadow=kind!=='ghost';skin.receiveShadow=true;skin.userData.dioramaGLB=true;
  // Rest pose culling box is expanded for spread wings & weapons. Do not
  // calculate animated bounds by skinning thousands of vertices every frame.
  skin.boundingSphere=skin.geometry.boundingSphere.clone();skin.boundingSphere.radius*=1.6;
  body.add(skin);
  const find=name=>bones.find(b=>b.name===name);
  for(const [keys,arr] of [[['legL','legR'],A.legs],[['armL','armR'],A.arms],[['wingL','wingR'],A.wings]])for(const key of keys){const b=find(key);if(b)arr.push(b);}
  A.knees=['kneeL','kneeR'].map(find);A.elbows=['elbowL','elbowR'].map(find);A.wingTips=['wingtipL','wingtipR'].map(find);
  A.head=find('head');A.tail=find('tail');A.tailTip=find('tailtip');A.wisp=find('wisp');
  if(a.feet&&A.knees.every(Boolean))A.legRigs=A.legs.map((leg,i)=>legRig(leg.position.toArray(),A.knees[i].position.toArray(),a.feet[i]));
  A.cape=find('cape');if(find('log')){A.log=find('log');A.wheels=bones.filter(b=>b.name.startsWith('wheel'));}
  if(A.fly)body.position.y=1;
  g.scale.setScalar(a.scale??1);g.userData.glb=true;g.userData.glbMesh=skin;
  return {g,A,barHeight:a.bar};
}
export function glbTower(kind,level,pid){
  const a=models.get('tower-'+kind);if(!a)return null;
  const L=Math.max(1,Math.min(5,Math.round(level)||1));
  const bp=a.parts.get('base'+L), hp=a.parts.get('head'+L);
  // Only the active stage is added/uploaded to the GPU: two meshes, shared
  // with other towers of the same kind/stage. A failed/incomplete asset uses
  // the existing procedural fallback.
  if(!bp||!hp)return null;
  const g=new THREE.Group(),head=new THREE.Group(),base=meshOf(bp,pid);
  g.add(base);head.position.fromArray(hp.pivot);
  const m=meshOf(hp,pid);m.position.fromArray(hp.pivot).multiplyScalar(-1);head.add(m);
  g.add(head);
  if(kind==='mage'||kind==='frosttower')head.userData.spin=.7;
  g.userData={head,cloths:[],spinners:[],glb:true,level:L,kind};return g;
}
export function glbCastle(pid){
  const a=models.get('castle');if(!a)return null;
  const g=new THREE.Group(),p=(name)=>meshOf(a.parts.get(name),pid),part=(x,z)=>{const o=new THREE.Group();o.position.set(x,0,z);g.add(o);return o;};
  const wall=part(0,0);wall.add(p('wall'));
  const towers=[];
  for(const [x,z] of [[-1.10,.7],[1.10,.7],[1.10,-.7],[-1.10,-.7]]){
    const t=part(x,z),top=new THREE.Group(),stump=new THREE.Group();
    t.add(p('tower'),top,stump);top.add(p('roof'));stump.add(p('stump'));stump.visible=false;towers.push({p:t,top,stump});
  }
  const keep=part(0,-.10),keepTop=new THREE.Group();keep.add(p('keep'),keepTop);keepTop.add(p('keepRoof'));
  // Existing collapse code independently toggles roofs, broken stumps and
  // rubble. Rubble uses the same rock asset, shared across both castles.
  const rubble=[0,1].map(k=>{
    const q=part(k?1:-1,.95);q.visible=false;
    const rr=models.get('rocks')?.parts.get('rock'+k);
    if(rr)for(let i=0;i<5;i++){const m=meshOf(rr,null);m.position.set(Math.sin(i*2.39)*.42,.07,Math.cos(i*2.39)*.42);m.scale.setScalar(.12+(i%3)*.035);m.rotation.y=i*2.4;q.add(m);}return q;
  });
  g.userData={wall,towers,keep,keepTop,rubble,cloths:[],flames:[],fires:[],stage:0,fall:0,glb:true};return g;
}
// The landscape already has a biome-specific rock material. Remap the
// atlas UVs into that texture and preserve authored geometry and normals.
export function glbRockGeometry(seed){
  const part=models.get('rocks')?.parts.get('rock'+Math.abs(seed%3));if(!part)return null;
  const g=part.g;
  // Cylindrical perimeter coordinates give the side faces equal texel
  // density instead of stretching the front projection across the slopes.
  // The left/right seam is split below, preserving original face normals.
  const expanded=g.toNonIndexed();
  const ep=expanded.attributes.position,en=expanded.attributes.normal;
  const mapped=new Float32Array(ep.count*2);
  for(let i=0;i<ep.count;i+=3){
    // A horizontal projection prevents the angular pole on upward faces.
    if(Math.abs(en.getY(i)+en.getY(i+1)+en.getY(i+2))/3>.67){
      for(let k=0;k<3;k++){mapped[(i+k)*2]=ep.getX(i+k)*.82;mapped[(i+k)*2+1]=ep.getZ(i+k)*.82;}
      continue;
    }
    const a=Array.from({length:3},(_,k)=>Math.atan2(ep.getZ(i+k),ep.getX(i+k))/(Math.PI*2)+.5);
    if(Math.max(...a)-Math.min(...a)>.5)for(let k=0;k<3;k++)if(a[k]<.5)a[k]+=1;
    for(let k=0;k<3;k++){mapped[(i+k)*2]=a[k]*2;mapped[(i+k)*2+1]=ep.getY(i+k)*.82;}
  }
  expanded.setAttribute('uv',new THREE.BufferAttribute(mapped,2));expanded.userData={};return expanded;
}

// Static, textured foreground trees share their buffers and the model atlas.
export function glbVegetation(kind){
  const part=models.get('vegetation')?.parts.get(kind);
  return part&&vegetationMaterial?{geometry:part.g,material:vegetationMaterial}:null;
}
