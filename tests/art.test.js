import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { files } from '../tools/sw-hashes.mjs';
import { CARDS, KINGS, baseOf } from '../js/data.js';
const at = name => new URL('../'+name, import.meta.url);

test('Alle Basiskarten und Könige haben ein lokales, gecachtes WebP-Kartenbild', () => {
  const ids = [...new Set(Object.keys(CARDS).map(baseOf)), ...Object.keys(KINGS).map(k=>'k_'+k)];
  const list = files(readFileSync(at('sw.js'),'utf8'));
  for(const id of ids){
    const path='assets/art/cards/'+id+'.webp', bytes=readFileSync(at(path));
    assert.ok(list.includes(path),path);
    assert.equal(bytes.toString('ascii',0,4),'RIFF',path);
    assert.equal(bytes.toString('ascii',8,12),'WEBP',path);
  }
  assert.equal(ids.length,32);
});
test('Alle 9 Naturgrafiken liegen als WebP im Offline-Cache, Paket bleibt klein',()=>{
  const list=files(readFileSync(at('sw.js'),'utf8'));
  const all=['surfaces','plants','cards'].flatMap(dir=>readdirSync(at('assets/art/'+dir)).map(f=>'assets/art/'+dir+'/'+f));
  assert.equal(all.length,41);
  let size=0;
  for(const path of all){
    assert.ok(list.includes(path),path);
    const bytes=readFileSync(at(path));size+=bytes.length;
    assert.equal(bytes.toString('ascii',8,12),'WEBP',path);
  }
  assert.ok(size<2*1024*1024,'Grafikpaket unter 2 MiB');
});
