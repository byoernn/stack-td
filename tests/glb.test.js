import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { files } from '../tools/sw-hashes.mjs';
const at = name => new URL('../'+name, import.meta.url);
const dir='assets/models/';
const units=['goblin','orc','troll','knight','recruit','healer','skeleton','bat','drake','golem','ghost','ram'];
const towers=['archer','cannon','frosttower','mage','poison','flame','ballista'];
const names=[...units,...towers.map(x=>'tower-'+x),'castle','rocks','vegetation'];
function readModel(name){
  const b=readFileSync(at(dir+name+'.glb'));
  assert.equal(b.readUInt32LE(0),0x46546c67,name);assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  const end=20+b.readUInt32LE(12);assert.equal(b.readUInt32LE(16),0x4e4f534a);
  const json=JSON.parse(b.toString('utf8',20,end));assert.equal(b.readUInt32LE(end+4),0x004e4942);
  assert.equal(b.readUInt32LE(end),b.length-end-8);
  return {json,b,base:end+8};
}
test('22 lokale GLB-Modelle mit gültigen Zugriffen, Atlas und Offline-Cache',()=>{
  const precache=files(readFileSync(at('sw.js'),'utf8'));
  assert.ok(precache.includes('js/gfx/diorama-glb.js'));
  assert.deepEqual(readdirSync(at(dir)).filter(x=>x.endsWith('.glb')).sort(),names.map(x=>x+'.glb').sort());
  let bytes=readFileSync(at(dir+'atlas.jpg')).length;
  assert.ok(precache.includes(dir+'atlas.jpg'));
  const foliage=readFileSync(at(dir+'vegetation.jpg'));bytes+=foliage.length;
  assert.ok(precache.includes(dir+'vegetation.jpg'));assert.equal(foliage.readUInt16BE(0),0xffd8);
  assert.ok(foliage.length<100*1024,'Vegetationsatlas unter 100 KiB');
  for(const name of names){
    const {json,b,base}=readModel(name);bytes+=b.length;
    assert.ok(precache.includes(dir+name+'.glb'));assert.equal(json.images[0].uri,name==='vegetation'?'vegetation.jpg':'atlas.jpg');
    assert.equal(json.asset.version,'2.0');assert.equal(json.buffers.length,1);
    const dimensions={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},types={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
    for(const a of json.accessors){
      const v=json.bufferViews[a.bufferView],n=dimensions[a.type]*types[a.componentType];
      assert.ok(v.byteOffset+v.byteLength<=b.length-base,name);
      assert.ok((a.byteOffset||0)+(a.count-1)*(v.byteStride||n)+n<=v.byteLength,name);
      if(v.target===34962)assert.equal((v.byteStride||n)%4,0,name);
    }
    for(const mesh of json.meshes){
      assert.equal(mesh.primitives.length,1);
      const p=mesh.primitives[0],pos=json.accessors[p.attributes.POSITION],ind=json.accessors[p.indices];
      assert.equal(ind.count%3,0);assert.ok(pos.count<65536);
      const v=json.bufferViews[ind.bufferView];
      for(let i=0;i<ind.count;i++)assert.ok(b.readUInt16LE(base+v.byteOffset+i*2)<pos.count,name);
      for(const x of ['NORMAL','COLOR_0','TEXCOORD_0','_TEAM'])assert.equal(json.accessors[p.attributes[x]].count,pos.count,name);
    }
  }
  assert.ok(bytes<4*1024*1024,'Alle 3D-Modelle inkl. 35 Turmstufen und Atlas kleiner als 4 MiB');
});
test('Ein Draw-Call pro Körper; Spielbewegungen und Burgschaden haben ihre Gelenke/Teile',()=>{
  for(const unit of units){
    const {json}=readModel(unit);
    assert.equal(json.meshes.length,1);assert.ok(json.extras.triangles<=6000,unit);
    assert.ok(json.skins[0].joints.length<=12);
    const names=json.skins[0].joints.map(i=>json.nodes[i].name),at=json.meshes[0].primitives[0].attributes;
    assert.ok(names.includes('body'));assert.ok(at.JOINTS_0!==undefined);assert.ok(at.WEIGHTS_0!==undefined);
    if(json.extras.fly)assert.ok(names.includes('wingL')&&names.includes('wingR'));
    else if(unit==='ram')assert.ok(names.includes('log')&&names.includes('wheel0')&&names.includes('wheel3'));
    else if(unit!=='ghost')assert.ok(names.includes('armL')&&names.includes('legR')&&names.includes('kneeL')&&names.includes('kneeR')&&names.includes('elbowL')&&names.includes('elbowR'));
  }
  for(const kind of towers){
    const {json}=readModel('tower-'+kind);
    assert.equal(json.extras.levels,5);
    assert.deepEqual(json.nodes.map(n=>n.name),Array.from({length:5},(_,i)=>['base'+(i+1),'head'+(i+1)]).flat());
    assert.deepEqual(json.scenes.map(s=>s.nodes),Array.from({length:5},(_,i)=>[i*2,i*2+1]));
    const counts=new Set();let top=0;
    for(let i=0;i<5;i++){
      const parts=json.scenes[i].nodes.map(n=>json.meshes[json.nodes[n].mesh].primitives[0]);
      const triangles=parts.reduce((sum,p)=>sum+json.accessors[p.indices].count/3,0);
      assert.ok(triangles<4200,kind+' level '+(i+1));
      counts.add(triangles);
      const bounds=parts.map(p=>json.accessors[p.attributes.POSITION]);
      const height=Math.max(...bounds.map(b=>b.max[1]));
      assert.ok(height>top&&height<2.8,kind+' height '+height);top=height;
      assert.ok(bounds.every(b=>b.min[0]>-.82&&b.max[0]<.82&&b.min[2]>-.82&&b.max[2]<.82),kind+' footprint');
      const pivot=json.nodes[i*2+1].extras.pivot;
      assert.ok(pivot[1]>0&&pivot[1]<height,kind+' pivot');
    }
    assert.equal(counts.size,5,kind+' geometry differs, not merely scale');
  }
  const {json}=readModel('castle');assert.deepEqual(json.nodes.map(n=>n.name),['wall','tower','roof','stump','keep','keepRoof']);
  assert.ok(json.extras.triangles<12500);
  assert.equal(json.extras.style,'fortified-ward');
  const tris=Object.fromEntries(json.nodes.map(n=>[n.name,json.accessors[json.meshes[n.mesh].primitives[0].indices].count/3]));
  const whole=tris.wall+4*(tris.tower+tris.roof)+tris.keep+tris.keepRoof;
  assert.ok(whole<=22000,'Unbeschädigte Burg mit vier Türmen im Budget');
  for(const n of json.nodes){
    const bounds=json.accessors[json.meshes[n.mesh].primitives[0].attributes.POSITION];
    assert.ok(bounds.max[1]<=3.2&&bounds.min[1]>=-.05,n.name+' Höhe');
  }
});

test('Drei geschichtete, geschlossene Felsvarianten bleiben im bisherigen GLB-Budget',()=>{
  const {json}=readModel('rocks');
  assert.equal(json.extras.style,'fractured-outcrops');
  assert.deepEqual(json.nodes.map(n=>n.name),['rock0','rock1','rock2']);
  assert.ok(json.extras.triangles<=420);
  for(const mesh of json.meshes){
    const prim=mesh.primitives[0],bounds=json.accessors[prim.attributes.POSITION];
    assert.ok(json.accessors[prim.indices].count/3<=140);
    assert.ok(bounds.max[1]>.6&&bounds.min[1]<-.6);
    assert.ok(bounds.max.every(x=>x<1.6)&&bounds.min.every(x=>x>-1.6));
  }
});

test('Drei plastische Baumtypen teilen sich einen Atlas und bleiben im Geometriebudget',()=>{
  const {json}=readModel('vegetation');
  assert.deepEqual(json.nodes.map(n=>n.name),['oak','pine','snowPine']);
  for(const mesh of json.meshes){
    const prim=mesh.primitives[0];
    assert.ok(json.accessors[prim.indices].count/3<2200);
  }
  assert.ok(json.extras.triangles<4600);
  assert.equal(json.extras.style,'branch-sprays');
});

test('UV-Projektion über Kronen und Nadelästen bleibt auf oberen Flächen flächig',()=>{
  const {json,b,base}=readModel('vegetation');
  let tested=0,covered=0;
  const offset=a=>base+json.bufferViews[json.accessors[a].bufferView].byteOffset+(json.accessors[a].byteOffset||0);
  for(const mesh of json.meshes){
    const p=mesh.primitives[0],pos=offset(p.attributes.POSITION),uv=offset(p.attributes.TEXCOORD_0),ind=offset(p.indices);
    const point=i=>Array.from({length:3},(_,k)=>b.readFloatLE(pos+i*12+k*4));
    const tex=i=>[b.readUInt16LE(uv+i*4)/65535,b.readUInt16LE(uv+i*4+2)/65535];
    for(let i=0;i<json.accessors[p.indices].count;i+=3){
      const ids=[0,1,2].map(k=>b.readUInt16LE(ind+(i+k)*2)),coords=ids.map(point),st=ids.map(tex);
      const tile=([u,v])=>Math.floor(u*2)+2*Math.floor(v*2);
      assert.ok(st.every(q=>tile(q)===tile(st[0])),'Kein Dreieck über Atlasgrenzen');
      if(tile(st[0])===0)continue; // Stamm und Wurzel
      const a=coords[1].map((v,k)=>v-coords[0][k]),d=coords[2].map((v,k)=>v-coords[0][k]);
      const n=[a[1]*d[2]-a[2]*d[1],a[2]*d[0]-a[0]*d[2],a[0]*d[1]-a[1]*d[0]];
      const area=Math.hypot(...n);
      if(area<=1e-5||Math.abs(n[1])<=area*.65)continue;
      tested++;
      const uvArea=Math.abs((st[1][0]-st[0][0])*(st[2][1]-st[0][1])-(st[1][1]-st[0][1])*(st[2][0]-st[0][0]));
      if(uvArea>1e-6)covered++;
    }
  }
  assert.ok(tested>1000&&covered/tested>.95,'Kronentextur darf auf sichtbaren Oberseiten nicht zu Streifen kollabieren');
});

test('GLB-Skelette: Hierarchie, inverse Bindematrizen und normierte Vertex-Gewichte',()=>{
  for(const unit of units){
    const {json,b,base}=readModel(unit),skin=json.skins[0],joints=skin.joints;
    const parents=new Map(),world=new Map();
    for(const node of joints)for(const child of json.nodes[node].children||[]){
      assert.ok(joints.includes(child)&&!parents.has(child));parents.set(child,node);
    }
    const root=skin.skeleton;assert.ok(!parents.has(root));
    const visit=(id,parent=[0,0,0])=>{
      assert.ok(!world.has(id));const t=json.nodes[id].translation;
      const pos=t.map((x,i)=>x+parent[i]);world.set(id,pos);
      for(const child of json.nodes[id].children||[])visit(child,pos);
    };
    visit(root);assert.equal(world.size,joints.length,unit);
    function off(a){return base+(json.bufferViews[json.accessors[a].bufferView].byteOffset||0)+(json.accessors[a].byteOffset||0);}
    const inv=off(skin.inverseBindMatrices),pr=json.meshes[0].primitives[0],a=pr.attributes,
      j=off(a.JOINTS_0),w=off(a.WEIGHTS_0),n=json.accessors[a.POSITION].count;
    joints.forEach((id,i)=>{
      const p=world.get(id);
      for(let k=0;k<3;k++)assert.ok(Math.abs(b.readFloatLE(inv+64*i+48+k*4)+p[k])<1e-6,unit);
      for(const k of [0,5,10,15])assert.equal(b.readFloatLE(inv+64*i+4*k),1);
    });
    let blended=0;const used=new Set();
    for(let i=0;i<n;i++){
      let total=0,influences=0;
      for(let k=0;k<4;k++){
        const weight=b[w+i*4+k],index=b[j+i*4+k];total+=weight;
        assert.ok(index<joints.length);if(weight){influences++;used.add(index);}
      }
      assert.equal(total,255,unit);assert.ok(influences<=2,unit);if(influences>1)blended++;
    }
    for(const [i,id] of joints.entries())if(id!==root)assert.ok(used.has(i),unit+' unused joint '+json.nodes[id].name);
    if(['goblin','orc','troll','knight','recruit','healer','bat','drake'].includes(unit))assert.ok(blended>=8,unit+' needs blended vertices');
    if(json.extras.feet){
      assert.equal(json.extras.feet.length,2);
      for(const label of ['L','R']){
        const find=name=>joints.find(i=>json.nodes[i].name===name);
        assert.equal(parents.get(find('knee'+label)),find('leg'+label));
        assert.equal(parents.get(find('elbow'+label)),find('arm'+label));
      }
    }
  }
});
