// Wishily — veri ve hesaplar
// Gün sabah 04.00'te değişir. Kayıtlar telefonda (localStorage + IndexedDB) durur.
const QS = new URLSearchParams(location.search);
const DEMO = QS.has('demo');
const DEMO_KIND = QS.get('demo') || ''; // ?demo, ?demo=solgun, ?demo=kucuk
const NS = DEMO ? 'wishily-demo' + (DEMO_KIND ? '-' + DEMO_KIND : '') : 'wishily';
const DAY_SHIFT_H = 4;
// İlaçlar kişiye özel: ilk açılışta soruluyor, sadece telefonda saklanıyor.
// S.cfg = { name, meds: [ {name, doses:[...], color} | null, x5 ] }  (renk: MED_COLORS içinden)
// Kayıt anahtarları: dozsuz ilaç "0", dozlu ilaç "2:150" gibi.
const MED_COLORS = ['#DDB096', '#A3B4C2', '#C1A7B0', '#C9BEDD', '#E8B9C2']; // şeftali, soluk mavi, tozlu gül, soft lila, gül kurusu
const MED_DARK = ['#9A6C50', '#5F6E7A', '#7A6570', '#6E6488', '#9A5E6C'];
const MAX_MEDS = 5;
// renk: 0-4 (sabit 5 renk) ya da paletten seçilmiş "#rrggbb"
function colorIdx(i) { const m = S.cfg && S.cfg.meds[i]; return m && m.color != null ? m.color : i; }
function medColor(i) { const c = colorIdx(i); return typeof c === 'string' ? c : MED_COLORS[c]; }
function medDark(i) {
  const c = colorIdx(i); if (typeof c !== 'string') return MED_DARK[c];
  const n = parseInt(c.slice(1), 16), d = v => Math.round(v * 0.55).toString(16).padStart(2, '0');
  return '#' + d(n >> 16 & 255) + d(n >> 8 & 255) + d(n & 255);
}
function meds() { return S.cfg ? S.cfg.meds.map((m, i) => m && m.name ? i : -1).filter(i => i >= 0) : []; }
function medName(i) { return S.cfg.meds[i].name; }
// Günde birden fazla içilen ilaçlar: her içiş ayrı işaretlenir, hepsi içilince o ilaç o gün tamam sayılır.
// Kayıt anahtarı: "1.0" (1. ilaç, 1. içiş), dozluysa "1.0:150". Günde 1 kez içilenlerde eski biçim ("1", "1:150") aynen kalır.
const SLOT_NAMES = { 2: ['sabah', 'akşam'], 3: ['sabah', 'öğle', 'akşam'], 4: ['sabah', 'öğle', 'akşam', 'gece'] };
function medTimes(i) { const m = S.cfg && S.cfg.meds[i]; return m && m.times > 1 ? m.times : 1; }
function parseKey(x) { const m = /^(\d+)(?:\.(\d+))?(?::(.*))?$/.exec(x); return m ? { i: +m[1], slot: m[2] == null ? null : +m[2], dose: m[3] == null ? null : m[3] } : null; }
const STAGES = [0, 1, 3, 7, 14, 30, 60];

const pad = n => String(n).padStart(2, '0');
const D = {
  key(date = new Date()) {
    const x = new Date(date.getTime() - DAY_SHIFT_H * 3600e3);
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  },
  date(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); },
  add(k, n) { const d = D.date(k); d.setDate(d.getDate() + n); return D.key(new Date(d.getTime() + DAY_SHIFT_H * 3600e3)); },
  dow(k) { return (D.date(k).getDay() + 6) % 7; }, // Pzt=0
  monday(k) { return D.add(k, -D.dow(k)); },
  today() { return D.key(); }
};

const Store = {
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(NS)); } catch (e) { }
    if (!s || !s.log) s = { start: D.today(), log: {}, lastColor: null, cfg: null };
    if (!s.cfg && Object.values(s.log).some(r => r && ('c' in r || 'q' in r))) { s.log = {}; s.start = D.today(); } // eski deneme kayıtları
    if (DEMO && !s.demoSeeded) s = Store.seedDemo();
    return s;
  },
  save() { try { localStorage.setItem(NS, JSON.stringify(S)); } catch (e) { } },
  seedDemo() {
    const t = D.today(), start = D.add(D.monday(t), -35);
    // örnek veriler: gerçek kişi ya da ilaç bilgisi içermez
    const s = { start, log: {}, lastColor: null, demoSeeded: true,
      cfg: { name: 'Deniz', meds: [{ name: 'Kalsiyum', doses: [] }, { name: 'D vitamini', doses: [] }, { name: 'Tiroid', doses: ['100', '125'] }] } };
    let k = start, i = 0;
    while (k < t) {
      const miss = (k === D.add(D.monday(t), -24)); // bir hafta bir gün eksik
      s.log[k] = { '0': true, '1': !miss, [i % 2 ? '2:125' : '2:100']: true };
      k = D.add(k, 1); i++;
    }
    s.log[t] = { '0': true, '2:125': true };
    if (DEMO_KIND === 'solgun') s.log[D.add(t, -1)] = { '0': true, '2:100': true }; // dün eksik
    if (DEMO_KIND === 'kucuk') { // 2 günlük minik bitki
      s.start = D.add(t, -2); s.log = {};
      s.log[D.add(t, -2)] = { '0': true, '1': true, '2:100': true }; s.log[D.add(t, -1)] = { '0': true, '1': true, '2:125': true };
      s.log[t] = { '0': true, '1': true, '2:100': true };
    }
    return s;
  }
};
let S = Store.load();

const Calc = {
  rec(k) { return S.log[k] || {}; },
  marks(k, i) { const r = Calc.rec(k); return Object.keys(r).filter(x => r[x]).map(parseKey).filter(p => p && p.i === i); },
  // o gün kaç içiş yapıldı (günde 2-3 kez içilenler için)
  slotsDone(k, i) {
    const ps = Calc.marks(k, i), n = medTimes(i);
    if (n === 1) return ps.length ? 1 : 0;
    if (ps.some(p => p.slot === null)) return n; // ayar değişmeden önceki eski kayıt
    return new Set(ps.filter(p => p.slot < n).map(p => p.slot)).size;
  },
  taken(k, i) { return Calc.slotsDone(k, i) >= medTimes(i); },
  doses(k, i) { return Calc.marks(k, i).filter(p => p.dose !== null).map(p => p.dose); },
  complete(k) { const ms = meds(); return ms.length > 0 && ms.every(i => Calc.taken(k, i)); },
  streak(m) {
    let k = D.today();
    if (!Calc.taken(k, m)) k = D.add(k, -1);
    let n = 0;
    while (k >= S.start && Calc.taken(k, m)) { n++; k = D.add(k, -1); }
    return n;
  },
  stageOf(g) { let s = 0; STAGES.forEach((t, i) => { if (g >= t) s = i; }); return s; },
  // Bitkinin büyümesi: tam gün = +1; her eksik gün 2 yaprak daha sararır (1 gün: 2, 2 gün: 4...); art arda 3 eksik gün = bir aşama küçülür
  plant() {
    const t = D.today();
    let g = 0, miss = 0, k = S.start;
    while (k < t) {
      if (Calc.complete(k)) { g++; miss = 0; }
      else { miss++; if (miss % 3 === 0) g = STAGES[Math.max(0, Calc.stageOf(g) - 1)]; }
      k = D.add(k, 1);
    }
    if (Calc.complete(t)) { g++; miss = 0; }
    const stage = Calc.stageOf(g);
    const next = STAGES[stage + 1];
    const prog = next ? (g - STAGES[stage]) / (next - STAGES[stage]) : Math.min(1, (g - 60) / 60);
    return { g, stage, prog, wilt: miss * 2, missDays: miss };
  },
  // Pul haftası = aralıksız 7 tam gün (o günün TÜM ilaçları içilmiş). Bir gün bile eksikse sayaç sıfırlanır,
  // ertesi gün yeni hafta başlar. Başlangıçtan önceki günler sayılmaz. Pul anahtarı = o 7 günün ilk günü.
  weekDays(mon) { return Array.from({ length: 7 }, (_, i) => D.add(mon, i)); },
  scan() {
    const t = D.today(), earned = [];
    let run = 0, k = S.start;
    const step = () => { if (Calc.complete(k)) { run++; if (run === 7) { earned.push(D.add(k, -6)); run = 0; } } else run = 0; };
    while (k < t) { step(); k = D.add(k, 1); }
    let inProgress = run; // bugün henüz bitmediyse eksik sayılmaz
    if (Calc.complete(t)) { step(); inProgress = run; }
    return { earned, run: inProgress, todayDone: Calc.complete(t) };
  },
  earnedWeeks() { return Calc.scan().earned; },
  thisWeek() {
    const t = D.today(), r = Calc.scan(), done = r.run;
    const mon = !r.todayDone ? D.add(t, -done) : done ? D.add(t, 1 - done) : D.add(t, 1); // devam eden 7 günün ilk günü
    const y = D.add(t, -1);
    const restart = done === 0 && !r.todayDone && y >= S.start && !Calc.complete(y);
    return { mon, done, broken: false, restart, left: 7 - done };
  }
};

// Pul resimleri IndexedDB'de (fotoğraflar büyük olabileceği için)
const StampDB = {
  db: null,
  open() {
    if (StampDB.db) return Promise.resolve(StampDB.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open(NS + '-stamps', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('stamps');
      r.onsuccess = () => { StampDB.db = r.result; res(r.result); };
      r.onerror = () => rej(r.error);
    });
  },
  async all() {
    const db = await StampDB.open();
    return new Promise(res => {
      const out = {}, tx = db.transaction('stamps').objectStore('stamps').openCursor();
      tx.onsuccess = e => { const c = e.target.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
      tx.onerror = () => res(out);
    });
  },
  async del(key) {
    const db = await StampDB.open();
    return new Promise((res, rej) => { const tx = db.transaction('stamps', 'readwrite'); tx.objectStore('stamps').delete(key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  },
  async put(key, img) {
    const db = await StampDB.open();
    return new Promise((res, rej) => { const tx = db.transaction('stamps', 'readwrite'); tx.objectStore('stamps').put({ img, at: Date.now() }, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  }
};

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
