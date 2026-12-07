// Service worker: מאפשר התקנה על הטלפון ופתיחה מהירה גם בקליטה חלשה.
// דפים — רשת קודם (עם גיבוי מהמטמון); קבצי האתר — מהמטמון ומתעדכנים ברקע. קריאות API אף פעם לא נשמרות.
const CACHE = 'hlm-v1';
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png'];
// עמודי משחק שהם קובץ עצמאי, ולא חלק מהאפליקציה
const STANDALONE = ['/hanukkah-quiz', '/escape-hanukkah'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;

  if (req.mode === 'navigate') {
    const path = url.pathname.replace(/\/$/, '');
    const key = STANDALONE.includes(path) ? path : '/';
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        if (res.ok) caches.open(CACHE).then((c) => c.put(key, copy));
        return res;
      }).catch(() => caches.match(key).then((hit) => hit || caches.match('/'))),
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
        return res;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});
