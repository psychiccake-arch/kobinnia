// Bump VERSION whenever any app file changes, so devices pick up the update.
const VERSION = 'kobinnia-22';
const FILES = ['./', 'style.css', 'main.js', 'editor.js', 'draw.js', 'paint.js', 'tapes.js', 'scrap.js', 'shapes.js', 'find.js', 'fill.js', 'coloring.js', 'pdf.js', 'stencils.js', 'mine.js', 'smudge.js', 'curl.js', 'tour.js', 'templates.js', 'landscape.js', 'stickers.js', 'stickers2.js', 'covers.js', 'store.js', 'sync.js', 'merge.js', 'ui.js', 'fonts.js', 'Code.gs.txt', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png', ...['nunito-400', 'nunito-700', 'caveat-500', 'patrick-hand-400', 'lora-400', 'pacifico-400'].map(f => `fonts/${f}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kobinnia-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
