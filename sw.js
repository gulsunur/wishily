// Wishily — uygulamanın internetsiz de açılmasını sağlar
const CACHE = 'wishily-v34';
const FILES = [
  './', 'index.html', 'style.css', 'fonts.css', 'art.js', 'data.js', 'home.js', 'book.js', 'notify.js', 'maker.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/badge-96.png',
  'fonts/caveat-latin-500-normal.woff2', 'fonts/caveat-latin-ext-500-normal.woff2',
  'fonts/caveat-latin-600-normal.woff2', 'fonts/caveat-latin-ext-600-normal.woff2',
  'fonts/nunito-latin-400-normal.woff2', 'fonts/nunito-latin-ext-400-normal.woff2',
  'fonts/nunito-latin-600-normal.woff2', 'fonts/nunito-latin-ext-600-normal.woff2',
  'fonts/nunito-latin-700-normal.woff2', 'fonts/nunito-latin-ext-700-normal.woff2'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// önce internetten güncelini dene, olmazsa kayıtlı kopyayı aç
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});

// Bildirim: sunucu sadece "uyandırır"; yazıyı telefondaki kayıtlara bakıp burada seçiyoruz.
function readState() {
  return new Promise(res => {
    const r = indexedDB.open('wishily-state', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('today'); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); };
    r.onerror = () => res(null);
  });
}
function todayKey() {
  const x = new Date(Date.now() - 4 * 3600e3), p = n => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}
self.addEventListener('push', e => {
  e.waitUntil(readState().then(st => {
    // bugün bundan önce bir hatırlatma daha vardıysa "unutmadın değil mi" desin (gün 04.00'te başlar)
    const sh = m => (m - 240 + 1440) % 1440, d = new Date(), now = sh(d.getHours() * 60 + d.getMinutes());
    const times = (st && st.remind) || [1320, 0];
    const late = times.some(m => sh(m) < now - 7);
    let wait = [];
    if (st && st.meds) wait = st.day === todayKey() ? st.meds.filter((_, i) => !st.taken[i]) : st.meds.slice();
    const list = wait.length > 1 ? wait.slice(0, -1).join(', ') + ' ve ' + wait[wait.length - 1] : (wait[0] || '');
    let title, body;
    if (st && st.meds && !wait.length) { title = 'Tüm ilaçlarını içmişsin, harikasın ✨'; body = 'Bugün bütün çiçeklerin açtı 🌸'; }
    else if (!late) { title = 'İlaç saati 🌷'; body = list ? `${list} tomurcukta bekliyor` : 'Çiçeklerin açmayı bekliyor'; }
    else { title = 'Unutmadın, değil mi? 🌙'; body = list ? `${list} hâlâ tomurcukta` : 'Çiçeklerin hâlâ tomurcukta'; }
    return self.registration.showNotification(title, {
      body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'wishily-hatirlatma', renotify: true, data: { url: './' }
    });
  }));
});
