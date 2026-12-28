const CACHE = 'code-life-v2';
const FILES = ['./', './index.html', './styles.css', './app.js', './import.js', './swipe.js', './tweaks.js', './logfix.js', './memo.js', './ui.js', './steps.js', './sleep.js', './topics.js', './mylist2.js', './daytype.js', './vitals2.js', './entered.js', './ihb.js', './dragsort.js', './dragsort2.js', './dragsort3.js', './timefmt.js', './suppsets.js', ./logpfc.js', ./activegoals.js', ./sleepgoal.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' }))))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
