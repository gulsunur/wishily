// Wishily — bildirimler (saatleri ayarlardan seçilir, varsayılan 22.00 ve 00.00)
// Saat gelince bildirim sunucusu telefona boş bir "uyandırma" yollar; bildirimin yazısını
// telefondaki uygulama, o gün içilmeyen ilaçlara bakarak kendisi seçer (sw.js).
const PUSH_URL = 'https://wishily-bildirim.gulsunurogulmus.workers.dev';
const DEFAULT_REMIND = [22 * 60, 0];
function remindTimes() { return (S.cfg && Array.isArray(S.cfg.remind) && S.cfg.remind.length) ? S.cfg.remind : DEFAULT_REMIND; }
function myZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul'; } catch (e) { return 'Europe/Istanbul'; } }

const StateDB = {
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('wishily-state', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async put(key, val) {
    const db = await StateDB.open();
    return new Promise(res => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, key); tx.oncomplete = res; tx.onerror = res; });
  }
};

const Notify = {
  supported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  // bildirimin yazısı için bugünün durumunu telefona not et (sadece telefonda kalır)
  saveState() {
    if (DEMO || !S.cfg) return;
    const t = D.today();
    StateDB.put('today', { day: t, meds: meds().map(medName), taken: meds().map(i => Calc.taken(t, i)), remind: remindTimes() }).catch(() => { });
  },
  async sub() {
    if (!Notify.supported()) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  },
  async refresh() {
    const st = $('ntStatus'), btn = $('ntBtn');
    if (!Notify.supported()) { st.textContent = 'Bu tarayıcıda bildirim yok. Uygulamayı Chrome\'dan ana ekrana ekleyip oradan aç.'; btn.hidden = true; return; }
    btn.hidden = false;
    if (Notification.permission === 'denied') { st.textContent = 'Bildirim izni kapalı. Telefonun ayarlarından Wishily\'ye bildirim izni ver.'; btn.hidden = true; return; }
    const s = await Notify.sub().catch(() => null);
    if (s) { st.textContent = 'Açık 🌸'; btn.textContent = 'Kapat'; }
    else { st.textContent = 'Kapalı'; btn.textContent = 'Bildirimleri aç'; }
  },
  async toggle() {
    const st = $('ntStatus');
    try {
      const cur = await Notify.sub();
      if (cur) {
        await fetch(PUSH_URL + '/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: cur.endpoint }) }).catch(() => { });
        await cur.unsubscribe();
      } else {
        if (!PUSH_URL) { st.textContent = 'Bildirim sunucusu henüz kurulmadı.'; return; }
        const p = await Notification.requestPermission();
        if (p !== 'granted') { Notify.refresh(); return; }
        st.textContent = 'Açılıyor…';
        const { publicKey } = await (await fetch(PUSH_URL + '/vapid')).json();
        const reg = await navigator.serviceWorker.ready;
        const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Notify.key(publicKey) });
        await Notify.send(s);
        Notify.saveState();
      }
    } catch (e) { st.textContent = 'Olmadı, internet bağlantını kontrol edip tekrar dene.'; return; }
    Notify.refresh();
  },
  // saatleri sunucuya bildir
  async send(s) {
    const times = remindTimes();
    const r = await fetch(PUSH_URL + '/subscribe', { method: 'POST', body: JSON.stringify(Object.assign(s.toJSON(), { times, tz: myZone() })) });
    if (!r.ok) throw new Error('sunucu');
    localStorage.setItem(NS + '-remind-synced', JSON.stringify(times) + myZone());
  },
  // saatler değiştiyse (ya da sunucu henüz bilmiyorsa) sessizce güncelle
  async sync(force) {
    if (DEMO || !Notify.supported() || !PUSH_URL) return;
    if (!force && localStorage.getItem(NS + '-remind-synced') === JSON.stringify(remindTimes()) + myZone()) return;
    const s = await Notify.sub().catch(() => null);
    if (s) await Notify.send(s).catch(() => { });
  },
  key(b64) {
    const p = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  },
  init() {
    $('ntBtn').addEventListener('click', Notify.toggle);
    if (S.cfg) Notify.sync();
  }
};
