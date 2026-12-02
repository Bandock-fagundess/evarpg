// EVA RPG service worker: rede primeiro, cache como reserva
const C = 'evarpg-v28';
const BASE = ['/', '/index.html', '/css/style.css', '/js/main.js', '/js/install.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/img/eva.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(BASE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)).catch(() => {}); return res; }).catch(() => caches.match(r).then(m => m || caches.match('/'))));
});
