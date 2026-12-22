// Worker für Stack & Siege auf https://stack-td.byoernn.workers.dev.
// Cloudflare liefert passende Dateien direkt aus. Der Worker läuft für /api/* und wenn keine Datei passt.
// - POST /api/v1/diag: Diagnose-Einträge per Service Binding DIAG an truegames-diag
//   (truegames-core, docs/diagnose.md, Kapitel 6.1). Ohne Binding: 404 diag_disabled.
// - Pfade auf "/": index.html aus dem Ordner.
import { handleDiag } from 'truegames-core/server';

export const SERVICE = 'stack-td';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/v1/diag') return handleDiag(request, env, { service: SERVICE, salt: env.TG_SALT || SERVICE });
    if (url.pathname.startsWith('/api/')) return Response.json({ error: 'not_found' }, { status: 404 });
    if (url.pathname.endsWith('/')) {
      url.pathname += 'index.html';
      return env.ASSETS.fetch(new Request(url, request));
    }
    return new Response('Nicht gefunden', { status: 404 });
  },
};
