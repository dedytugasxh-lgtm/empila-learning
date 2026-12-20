/* Service worker Empila — aset statis cache-dulu + segarkan di latar.
   Permintaan API Google Apps Script TIDAK PERNAH di-cache. Naikkan VERSI setiap rilis. */
var VERSI = 'empila-1.0.0';
var INTI = ['./', './index.html', './css/app.css?v=1.0.0', './js/config.js?v=1.0.0', './js/ikon.js?v=1.0.0', './js/inti.js?v=1.0.0', './js/publik.js?v=1.0.0', './js/admin.js?v=1.0.0',
  './fonts/poppins-400.woff2', './fonts/poppins-500.woff2', './fonts/poppins-600.woff2', './fonts/poppins-700.woff2', './fonts/jetbrains-mono-600.woff2',
  './img/logo.svg', './img/icon-192.png', './manifest.json'];
self.addEventListener('install', function (ev) { ev.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(INTI); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (ev) {
  var req = ev.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                                   // POST ke GAS: langsung jaringan
  if (/script\.google(usercontent)?\.com|accounts\.google\.com|googleapis\.com/.test(url.hostname)) return;   // API & login Google: jangan di-cache
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {                                                      // halaman: jaringan dulu, cadangan offline
    ev.respondWith(fetch(req).then(function (r) { var salin = r.clone(); caches.open(VERSI).then(function (c) { c.put('./index.html', salin); }); return r; }).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  ev.respondWith(caches.match(req).then(function (hit) {                              // aset: cache dulu, segarkan di latar
    var jaringan = fetch(req).then(function (r) { if (r && r.ok) { var s = r.clone(); caches.open(VERSI).then(function (c) { c.put(req, s); }); } return r; }).catch(function () { return hit; });
    return hit || jaringan;
  }));
});
