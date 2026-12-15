const prefix = 'bel-chess:' + encodeURIComponent(self.registration.scope) + ':';
const cacheName = prefix + 'v33';
const files = ['index.html','styles.css','app.mjs','i18n.mjs','outcome.mjs','rules.mjs','match.mjs','ai.mjs','ai-worker.mjs','pieces.svg','throne.svg','icon-192.png','icon-512.png','manifest.webmanifest','LICENSE.txt',
  'results/shared/draw.svg','results/shared/throne-white.svg','results/shared/throne-black.svg',
  'results/cpu/victory-white.svg','results/cpu/victory-black.svg','results/cpu/defeat-white.svg','results/cpu/defeat-black.svg',
  'results/local/victory-white.svg','results/local/victory-black.svg'];
const urls = files.map(file => new URL(file, self.registration.scope).href);
self.addEventListener('install', event => {
  const requests = urls.map(url => new Request(url, {
    cache: 'reload', mode: 'same-origin', credentials: 'omit', redirect: 'error',
  }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)));
});
self.addEventListener('message', event => {
  if (event.data === 'activate-update' && event.source?.url?.startsWith(self.registration.scope)) {
    event.waitUntil(self.skipWaiting());
  }
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  url.hash = '';
  const root = self.registration.scope;
  const index = new URL('index.html', root).href;
  if (event.request.mode === 'navigate' && (url.href === root || url.href === index)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(index)).then(response => response || fetch(event.request)));
  } else if (urls.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(url.href)).then(response => response || fetch(event.request)));
  }
});
