// Prüft die Kopfzeilen für Cloudflare und die Dateiliste des Service Workers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { files, stamp } from '../tools/sw-hashes.mjs';

const root = new URL('../', import.meta.url);
const read = f => fs.readFileSync(new URL(f, root), 'utf8');

test('CSP erlaubt genau die Importmap aus index.html und keine anderen Inline-Skripte', () => {
  const csp = /Content-Security-Policy: (.+)/.exec(read('_headers'))[1];
  const html = read('index.html');
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(inline.length, 1);
  assert.ok(csp.includes(`'sha256-${createHash('sha256').update(inline[0]).digest('base64')}'`), 'Prüfsumme in _headers erneuern');
  assert.ok(!/script-src[^;]*unsafe/.test(csp));
  assert.ok(!/\son\w+=/.test(html));
});

test('Service Worker: alle Module und Stile stehen in FILES, Fingerabdrücke sind aktuell', () => {
  const sw = read('sw.js'), list = files(sw);
  for (const dir of ['js', 'vendor', 'fonts', 'icons']) for (const f of fs.readdirSync(new URL(dir, root), { recursive: true })) if (/\.(js|css|woff2|png)$/.test(f)) assert.ok(list.includes(`${dir}/${f}`), `${dir}/${f}`);
  assert.equal(new Set(list).size, list.length);
  // Mit falschem Fingerabdruck lehnt jedes Gerät das Update ab
  assert.ok(stamp(sw, f => fs.readFileSync(new URL(f, root))) === sw, 'Fingerabdrücke veraltet: node tools/sw-hashes.mjs');
});

test('Version ist an allen Stellen gleich', () => {
  execFileSync(process.execPath, ['tools/check-version.mjs'], { cwd: root, stdio: 'pipe' });
});

test('Kern-Kopie stimmt mit dem Paket überein', () => {
  for (const f of ['client/diag.js', 'client/files.js', 'client/navigation.js', 'shared/diag.js']) assert.equal(read(`vendor/truegames-core/${f}`), read(`node_modules/truegames-core/src/${f}`), f);
  assert.ok(read('vendor/truegames-core/shared/engine.js').includes(`'${JSON.parse(read('node_modules/truegames-core/package.json')).version}'`));
});
