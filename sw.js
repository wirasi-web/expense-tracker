/* Service worker: เก็บไฟล์แอปไว้ในเครื่องเพื่อใช้งานตอนออฟไลน์ และรับสลิปที่แชร์เข้ามา (Android) */
var CACHE = 'ledger-v2';
var FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'favicon-32.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== 'slip-share'; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  var url = new URL(req.url);

  /* รับรูปสลิปที่แชร์เข้ามาจากแอปอื่น (Web Share Target) แล้วส่งต่อให้หน้าแอปอ่าน */
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async function () {
      try {
        var fd = await req.formData();
        var f = fd.get('slip');
        if (f) {
          var c = await caches.open('slip-share');
          await c.put(self.registration.scope + 'shared-slip',
            new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } }));
        }
      } catch (err) {}
      return Response.redirect(self.registration.scope + '?slip=1', 303);
    })());
    return;
  }

  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  /* ออนไลน์: ใช้ไฟล์ล่าสุดจากเซิร์ฟเวอร์และอัปเดตแคช / ออฟไลน์: ใช้ไฟล์จากแคช */
  e.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('index.html'); });
      })
  );
});
