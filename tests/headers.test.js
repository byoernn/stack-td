// Prüft die Kopfzeilen für Cloudflare und die Dateiliste des Service Workers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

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

test('Service Worker: alle Dateien aus CORE sind da, alle Module aus js/ und dem Kern stehen darin', () => {
  const core = JSON.parse(/const CORE = (\[[\s\S]*?\]);/.exec(read('sw.js'))[1].replace(/,\s*\]/, ']'));
  for (const f of core) assert.ok(fs.existsSync(new URL(f, root)), f);
  for (const dir of ['js', 'vendor/truegames-core']) for (const f of fs.readdirSync(new URL(dir, root), { recursive: true })) if (f.endsWith('.js')) assert.ok(core.includes(`${dir}/${f}`), `${dir}/${f}`);
});

test('Kern-Kopie stimmt mit dem Paket überein', () => {
  for (const f of ['client/diag.js', 'client/files.js', 'client/navigation.js', 'shared/diag.js']) assert.equal(read(`vendor/truegames-core/${f}`), read(`node_modules/truegames-core/src/${f}`), f);
  assert.ok(read('vendor/truegames-core/shared/engine.js').includes(`'${JSON.parse(read('node_modules/truegames-core/package.json')).version}'`));
});
