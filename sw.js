// Service Worker: macht Stack & Siege offline spielbar.
// Online wird immer die neueste Fassung geladen; VERSION nur erhöhen, wenn Dateien wegfallen.
const VERSION = 'stacksiege-v6';
const CORE = [
  "./",
  "index.html",
  "style.css",
  "fonts/alegreya-sans-latin-1.woff2",
  "fonts/alegreya-sans-latin-3.woff2",
  "fonts/alegreya-sans-latin-5.woff2",
  "fonts/alegreya-sans-latin-7.woff2",
  "fonts/alegreya-sans-latin-ext-0.woff2",
  "fonts/alegreya-sans-latin-ext-2.woff2",
  "fonts/alegreya-sans-latin-ext-4.woff2",
  "fonts/alegreya-sans-latin-ext-6.woff2",
  "fonts/fonts.css",
  "fonts/grenze-gotisch-latin-9.woff2",
  "fonts/grenze-gotisch-latin-ext-8.woff2",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "js/achievements.js",
  "js/backup.js",
  "js/clean.js",
  "js/resume.js",
  "js/daily.js",
  "js/audio.js",
  "js/data.js",
  "js/game.js",
  "js/gfx/models.js",
  "js/gfx/textures.js",
  "js/i18n.js",
  "js/diag.js",
  "vendor/truegames-core/client/diag.js",
  "vendor/truegames-core/client/files.js",
  "vendor/truegames-core/client/navigation.js",
  "vendor/truegames-core/shared/diag.js",
  "vendor/truegames-core/shared/engine.js",
  "js/icons.js",
  "js/lang/en.js",
  "js/main.js",
  "js/meta.js",
  "js/story.js",
  "js/scene.js",
  "vendor/three.module.min.js",
  "vendor/addons/postprocessing/Pass.js",
  "vendor/addons/postprocessing/UnrealBloomPass.js",
  "vendor/addons/postprocessing/OutputPass.js",
  "vendor/addons/postprocessing/RenderPass.js",
  "vendor/addons/postprocessing/EffectComposer.js",
  "vendor/addons/postprocessing/ShaderPass.js",
  "vendor/addons/postprocessing/MaskPass.js",
  "vendor/addons/controls/OrbitControls.js",
  "vendor/addons/environments/RoomEnvironment.js",
  "vendor/addons/shaders/LuminosityHighPassShader.js",
  "vendor/addons/shaders/CopyShader.js",
  "vendor/addons/shaders/OutputShader.js",
  "vendor/addons/utils/BufferGeometryUtils.js",
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Eigene Dateien: erst das Netz (immer die neueste Fassung), ohne Netz aus dem Cache.
// Schriften ändern sich nie: direkt aus dem Cache. Fremde Server werden nie angefragt.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ours = url.origin === location.origin;
  if (!ours) return;
  const fonts = url.pathname.endsWith('.woff2');
  e.respondWith(caches.open(VERSION).then(async cache => {
    if (fonts) {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res;
    }
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    }
  }));
});
