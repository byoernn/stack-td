// Prüft den Worker ohne Cloudflare: Aufruf mit nachgebauten Bindings.
// Start: npm test (lädt tests/cf-stub.mjs über --import).
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/index-route.js';

const assets = { fetch: async () => new Response('asset', { status: 200 }) };
const req = (path, init) => new Request(`https://stack-td.byoernn.workers.dev${path}`, init);
const body = { resourceLogs: [{ resource: { attributes: [] }, scopeLogs: [{ logRecords: [] }] }] };
const post = () => req('/api/v1/diag', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4' }, body: JSON.stringify(body) });

test('Diagnose geht mit der Spiel-ID stack-td an DIAG', async () => {
  let seen;
  const env = { ASSETS: assets, DIAG: { ingest: async (payload, meta) => { seen = { payload, meta }; return { status: 200, body: { run: 'X', accepted: 0, rejected: 0 } }; } } };
  const res = await worker.fetch(post(), env);
  assert.equal(res.status, 200);
  assert.equal(seen.meta.service, 'stack-td');
  assert.deepEqual(seen.payload, body);
  assert.ok(seen.meta.ipKey && !String(seen.meta.ipKey).includes('1.2.3.4'));
});

test('Ohne Binding DIAG: 404 diag_disabled', async () => {
  const res = await worker.fetch(post(), { ASSETS: assets });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'diag_disabled');
});

test('Nur JSON per POST', async () => {
  const env = { ASSETS: assets, DIAG: { ingest: async () => ({ status: 200, body: {} }) } };
  assert.equal((await worker.fetch(req('/api/v1/diag'), env)).status, 405);
  assert.equal((await worker.fetch(req('/api/v1/diag', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' }), env)).status, 415);
});

test('Andere API-Pfade: 404. "/" liefert index.html, unbekannte Dateien 404', async () => {
  let asked;
  const env = { ASSETS: { fetch: async (r) => { asked = new URL(r.url).pathname; return new Response('asset'); } } };
  assert.equal((await worker.fetch(req('/api/v1/x'), env)).status, 404);
  assert.equal(await (await worker.fetch(req('/'), env)).text(), 'asset');
  assert.equal(asked, '/index.html');
  assert.equal((await worker.fetch(req('/fehlt.js'), env)).status, 404);
});
