// Service Worker: macht Stack & Siege offline spielbar und startet auch bei hängendem Netz sofort.
// Alle Dateien kommen zuerst aus dem Cache. Eine neue Version ersetzt den Cache als Ganzes.
// Nach jeder Änderung an einer Datei aus FILES: node tools/sw-hashes.mjs. Bei jeder Version den Cache-Namen anheben.
const PREFIX = 'stacksiege-';
const CACHE = PREFIX + 'v1.11.0' + '-art2';
// './' steht für index.html
const FILES = [
  "./",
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
  "js/autoquality.js",
  "js/data.js",
  "js/game.js",
  "js/gfx/models.js",
  "js/gfx/art.js",
  "assets/art/cards/archer.webp",
  "assets/art/cards/ballista.webp",
  "assets/art/cards/bat.webp",
  "assets/art/cards/cannon.webp",
  "assets/art/cards/curse.webp",
  "assets/art/cards/drake.webp",
  "assets/art/cards/fireball.webp",
  "assets/art/cards/flame.webp",
  "assets/art/cards/fog.webp",
  "assets/art/cards/frost.webp",
  "assets/art/cards/frosttower.webp",
  "assets/art/cards/ghost.webp",
  "assets/art/cards/goblin.webp",
  "assets/art/cards/golem.webp",
  "assets/art/cards/haste.webp",
  "assets/art/cards/healer.webp",
  "assets/art/cards/k_aldric.webp",
  "assets/art/cards/k_mira.webp",
  "assets/art/cards/k_vorn.webp",
  "assets/art/cards/k_ysolde.webp",
  "assets/art/cards/king.webp",
  "assets/art/cards/knight.webp",
  "assets/art/cards/lightning.webp",
  "assets/art/cards/mage.webp",
  "assets/art/cards/orc.webp",
  "assets/art/cards/poison.webp",
  "assets/art/cards/rage.webp",
  "assets/art/cards/ram.webp",
  "assets/art/cards/recruit.webp",
  "assets/art/cards/shield.webp",
  "assets/art/cards/skeleton.webp",
  "assets/art/cards/troll.webp",
  "assets/art/plants/bush.webp",
  "assets/art/plants/grass.webp",
  "assets/art/plants/snow-spruce.webp",
  "assets/art/plants/spruce.webp",
  "assets/art/surfaces/dirt.webp",
  "assets/art/surfaces/rock.webp",
  "assets/art/surfaces/snow.webp",
  "assets/art/surfaces/turf.webp",
  "js/gfx/landscape.js",
  "js/gfx/textures.js",
  "js/haptics.js",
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
  "js/update.js",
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

// Fingerabdrücke (SHA-256, gekürzt), erzeugt mit tools/sw-hashes.mjs
const HASHES = {
  "./": 'addeb433280226f3',
  "style.css": 'a2c582bd52cd40f4',
  "fonts/alegreya-sans-latin-1.woff2": 'b2a5a35a2563a2f9',
  "fonts/alegreya-sans-latin-3.woff2": '55b61d22cc7afd0b',
  "fonts/alegreya-sans-latin-5.woff2": '5acd19a588614d23',
  "fonts/alegreya-sans-latin-7.woff2": '93e1e6c3b5ee009a',
  "fonts/alegreya-sans-latin-ext-0.woff2": 'c76008bc2a70ed1b',
  "fonts/alegreya-sans-latin-ext-2.woff2": '578e5203186650ae',
  "fonts/alegreya-sans-latin-ext-4.woff2": '8f289f338a955d3a',
  "fonts/alegreya-sans-latin-ext-6.woff2": '53602e2a2e8094e5',
  "fonts/fonts.css": '0b400a0d22893549',
  "fonts/grenze-gotisch-latin-9.woff2": '6820b1812cd41eab',
  "fonts/grenze-gotisch-latin-ext-8.woff2": '0fe9ba2a10e0c5d3',
  "manifest.webmanifest": '571a83ab978fe1e3',
  "icons/apple-touch-icon.png": 'e4a9236d5419aaa4',
  "icons/icon-192.png": '76045e3f82c8ee27',
  "icons/icon-512.png": '58d00bc303d5160e',
  "icons/maskable-512.png": '4786d11957ebf791',
  "js/achievements.js": 'c1b1c0f0b1b3e947',
  "js/backup.js": '6678546bd1686609',
  "js/clean.js": 'd1510b48ff5b3df5',
  "js/resume.js": '6b55bd073e19a6c2',
  "js/daily.js": '6d846c790308d5d4',
  "js/audio.js": 'b2a56bf1b6341c60',
  "js/autoquality.js": '2c37ab10b8ba7143',
  "js/data.js": 'c55e357302448056',
  "js/game.js": '5baab853be45813b',
  "js/gfx/models.js": '0db012b9fe0992ee',
  "js/gfx/art.js": 'e63e1f4023289c75',
  "assets/art/cards/archer.webp": '7e486f304f9f17cc',
  "assets/art/cards/ballista.webp": 'a89e79bbccd1a93b',
  "assets/art/cards/bat.webp": 'ffeec6910fc43d5b',
  "assets/art/cards/cannon.webp": '262b935bc9f86600',
  "assets/art/cards/curse.webp": 'ca0d061030a6addf',
  "assets/art/cards/drake.webp": '3d08f95b2268f1d6',
  "assets/art/cards/fireball.webp": 'b94688baff6bfdef',
  "assets/art/cards/flame.webp": 'a70973f7ac7379c5',
  "assets/art/cards/fog.webp": '5f3faaa2bebb73dd',
  "assets/art/cards/frost.webp": 'a5871b4308ab6dec',
  "assets/art/cards/frosttower.webp": 'fe6e0132807a2350',
  "assets/art/cards/ghost.webp": 'f2d2d682eabafc68',
  "assets/art/cards/goblin.webp": '9c465470d610f135',
  "assets/art/cards/golem.webp": '1cae3576c8dd2cee',
  "assets/art/cards/haste.webp": 'b94aa5b3ff7de20b',
  "assets/art/cards/healer.webp": '8f7ee79d24e4b92d',
  "assets/art/cards/k_aldric.webp": '685e79dbb74c75c3',
  "assets/art/cards/k_mira.webp": 'c4bca39cc9209a7d',
  "assets/art/cards/k_vorn.webp": '6b9a1bf19f3c5261',
  "assets/art/cards/k_ysolde.webp": 'b95eabacc6480253',
  "assets/art/cards/king.webp": '6277c930f4a4102b',
  "assets/art/cards/knight.webp": '754224e72078f667',
  "assets/art/cards/lightning.webp": 'c7ea99b6197fb473',
  "assets/art/cards/mage.webp": '37210145983d980a',
  "assets/art/cards/orc.webp": '5c62726c0285e8a3',
  "assets/art/cards/poison.webp": '3eadc4f08349caac',
  "assets/art/cards/rage.webp": '74ef64ee4af115ec',
  "assets/art/cards/ram.webp": '83e94a74847beab6',
  "assets/art/cards/recruit.webp": '92d7792a30e6267b',
  "assets/art/cards/shield.webp": '6ad30c7879250d8a',
  "assets/art/cards/skeleton.webp": 'e0b62112bf6a38da',
  "assets/art/cards/troll.webp": '129bdbb72a3f2163',
  "assets/art/plants/bush.webp": '2592ebd9463e3b2d',
  "assets/art/plants/grass.webp": '6cf62b30f68aa76d',
  "assets/art/plants/snow-spruce.webp": 'a12e3f8771815a22',
  "assets/art/plants/spruce.webp": '853da2999c749457',
  "assets/art/surfaces/dirt.webp": '54d089f326cdb559',
  "assets/art/surfaces/rock.webp": '7caf887c16f2a526',
  "assets/art/surfaces/snow.webp": 'c17e52a6c57a917e',
  "assets/art/surfaces/turf.webp": '5fb7a3f90d6e3fe6',
  "js/gfx/landscape.js": 'e2cc6b21ffbb7d72',
  "js/gfx/textures.js": '1e5335032cf125ed',
  "js/haptics.js": '11398e1f05e7fe21',
  "js/i18n.js": '83240bbff443ff6e',
  "js/diag.js": '54d5b809280577d2',
  "vendor/truegames-core/client/diag.js": 'b7713e39cac0d0ad',
  "vendor/truegames-core/client/files.js": 'c314a6e13eabc805',
  "vendor/truegames-core/client/navigation.js": '305a28d5b728c529',
  "vendor/truegames-core/shared/diag.js": '63617e7454f019d0',
  "vendor/truegames-core/shared/engine.js": '89512476965b642a',
  "js/icons.js": '00389b56c337b9d6',
  "js/lang/en.js": '5032610e3063cb89',
  "js/main.js": '7a5048399f6eb841',
  "js/meta.js": 'bd8779fe41d02d45',
  "js/story.js": '3fd9e9ab27a69f76',
  "js/update.js": '6baeb2d6e78e4a87',
  "js/scene.js": 'd7f414eeddfc304b',
  "vendor/three.module.min.js": '08fd7545d13d2c7f',
  "vendor/addons/postprocessing/Pass.js": 'b3c6128340eaa37e',
  "vendor/addons/postprocessing/UnrealBloomPass.js": '3bd23a1097af75c7',
  "vendor/addons/postprocessing/OutputPass.js": '32f879d217908767',
  "vendor/addons/postprocessing/RenderPass.js": '6c9b8a539ea16e89',
  "vendor/addons/postprocessing/EffectComposer.js": 'd234e578618fa816',
  "vendor/addons/postprocessing/ShaderPass.js": '3b28a1ee27e0eb96',
  "vendor/addons/postprocessing/MaskPass.js": '328cf7db0da5d9be',
  "vendor/addons/controls/OrbitControls.js": '80efaadea4f8a636',
  "vendor/addons/environments/RoomEnvironment.js": '85869bdd22f7cf0b',
  "vendor/addons/shaders/LuminosityHighPassShader.js": '9f4866f9abb2d96f',
  "vendor/addons/shaders/CopyShader.js": '4e3346db194db56a',
  "vendor/addons/shaders/OutputShader.js": '4944cecd49c0d4d1',
  "vendor/addons/utils/BufferGeometryUtils.js": 'c25b7930e570e9ec'
};

// Kurz nach einem Deploy liefert der Server einzelne Dateien noch in der alten Fassung. Darum zählt nur eine Datei mit
// passendem Fingerabdruck. Passt sie nach drei Versuchen nicht, scheitert die Installation, und die bisherige Version bleibt.
// Der Browser versucht es beim nächsten Prüfen auf Updates neu.
async function load(file, tries = 3) {
  // cache: 'reload' umgeht den Browser-Cache
  const res = await fetch(new Request(file, { cache: 'reload' }));
  if (res.ok) {
    const sum = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
    const hex = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (HASHES[file] && hex.startsWith(HASHES[file])) return res;
  }
  if (tries <= 1) throw new Error('Falsche Fassung: ' + file);
  await new Promise((r) => setTimeout(r, 1500));
  return load(file, tries - 1);
}

// Erst alle Dateien prüfen, dann speichern
self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all(FILES.map(async (f) => [f, await load(f)]))
    .then((list) => caches.open(CACHE).then((c) => Promise.all(list.map(([f, res]) => c.put(f, res)))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Startseite: './' und 'index.html' sind dieselbe Datei
  const start = e.request.mode === 'navigate' && ['', 'index.html'].includes(url.pathname.slice(new URL(self.registration.scope).pathname.length));
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(start ? './' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(e.request);
    } catch (err) {
      if (e.request.mode === 'navigate') return (await cache.match('./')) ?? Response.error();
      throw err;
    }
  }));
});
