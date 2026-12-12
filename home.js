// Wishily — ana ekran
const $ = id => document.getElementById(id);
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const KISA = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function bz(p, t) { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]]; }

const Home = {
  prevTaken: null,
  init() {
    $('meds').addEventListener('click', e => { const b = e.target.closest('.med'); if (b) Home.toggle(b.dataset.k); });
    $('openBook').addEventListener('click', () => Book.open());
    $('openSettings').addEventListener('click', () => Setup.open());
    Setup.init();
    if (!S.cfg) Setup.open(); else { Home.build(); Home.render(true); }
    // gün 04.00'te değişince ekran kendini yenilesin
    let day = D.today();
    setInterval(() => { if (D.today() !== day) { day = D.today(); Home.prevTaken = null; Home.render(true); } }, 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && D.today() !== day) { day = D.today(); Home.prevTaken = null; Home.render(true); } });
  },
  toggle(k) {
    const t = D.today();
    const r = Object.assign({}, S.log[t]);
    r[k] = !r[k];
    S.log[t] = r;
    Store.save();
    if (navigator.vibrate) navigator.vibrate(r[k] ? 18 : 8);
    Home.render(false);
  },
  // ilaç listesi ve seri kartı ayarlara göre kurulur
  build() {
    const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let h = '', st = '';
    meds().forEach(i => {
      const m = S.cfg.meds[i], c = medColor(i);
      const n = medTimes(i), keys = [];
      for (let s = 0; s < n; s++) {
        const pre = n > 1 ? i + '.' + s : String(i), when = n > 1 ? ' · ' + SLOT_NAMES[n][s] : '';
        if (m.doses.length) m.doses.forEach(d => keys.push([pre + ':' + d, m.name + ' ' + d + when]));
        else keys.push([pre, m.name + when]);
      }
      keys.forEach(([k, label]) => h += `<button class="med" data-k="${esc(k)}" style="--mc:${c}"><span class="dot" style="background:${c}"></span><span class="nm">${esc(label)}</span><span class="ck"></span></button>`);
      st += `<div class="sr"><span class="dot" style="background:${c}"></span><span data-st="${i}">0 gün</span></div>`;
    });
    $('topDeco').innerHTML = Art.topDeco(THEME_ACCENT[S.cfg.theme || 'cicek']); // üst süsler defter temasının renginde
    $('bookIcon').innerHTML = Art.bookIcon(S.cfg.theme);
    $('meds').innerHTML = h;
    $('meds').classList.toggle('two', $('meds').children.length > 4); // çok satır olursa iki sütun
    $('streakRows').innerHTML = st;
    $('streakRows').classList.toggle('two', meds().length > 3);
    Home.prevTaken = null;
  },
  render(first) {
    const t = D.today(), dt = D.date(t), h = new Date().getHours();
    $('dateText').textContent = `${dt.getDate()} ${AYLAR[dt.getMonth()]} ${GUNLER[D.dow(t)]}`;
    const hi = h >= 5 && h < 12 ? 'Günaydın' : h >= 12 && h < 18 ? 'İyi günler' : h >= 18 ? 'İyi akşamlar' : 'İyi geceler';
    $('greet').textContent = hi + (S.cfg.name ? '\n' + S.cfg.name + '!' : '!');
    document.querySelectorAll('[data-st]').forEach(e => e.textContent = Calc.streak(+e.dataset.st) + ' gün');
    const MEDS = meds();
    const r = Calc.rec(t);
    document.querySelectorAll('.med').forEach(b => b.classList.toggle('on', !!r[b.dataset.k]));

    const taken = {}; MEDS.forEach(m => taken[m] = Calc.taken(t, m));
    const prev = Home.prevTaken;
    Home.drawPlant(taken, prev, first);
    Home.drawWeek();

    const open = MEDS.filter(m => taken[m]), wait = MEDS.filter(m => !taken[m]);
    let cap;
    if (!open.length) cap = 'Çiçekler tomurcukta, açılmayı bekliyor';
    else if (!wait.length) cap = 'Bütün çiçekler açtı, harikasın!';
    else cap = `Bugün ${open.length} çiçek açtı · ${wait.map(m => medName(m) + (medTimes(m) > 1 && Calc.slotsDone(t, m) ? ` (${Calc.slotsDone(t, m)}/${medTimes(m)})` : '')).join(' ve ')} tomurcukta bekliyor`;
    $('caption').textContent = cap;

    if (prev && !first && MEDS.every(m => taken[m]) && !MEDS.every(m => prev[m])) Home.sparkle();
    Home.prevTaken = taken;
    if (typeof Notify !== 'undefined') Notify.saveState();
  },

  drawPlant(taken, prev, first) {
    const P = Calc.plant(), s = P.stage, rand = rng(11), MEDS = meds();
    const nStem = [1, 1, 2, 3, 4, 5, 6][s];
    const H = Math.max([34, 60, 82, 98, 112, 124, 134][s] + P.prog * 8, [0, 0, 0, 0, 62, 74][MEDS.length]); // çok ilaçta çiçekler sığsın
    const leafLen = [13, 17, 20, 22, 24, 25, 26][s];
    const perStem = Math.min(7, [1, 2, 3, 3, 4, 5, 5][s] + Math.round(P.prog * 1.4));
    const fr = [5.5, 6.5, 7, 7.5, 7.8, 8, 8.5][s];
    const bx = 170, by = 160;
    let out = '';
    const stems = [];
    const spread = nStem === 1 ? 0 : Math.min(24, 62 / (nStem - 1));
    for (let i = 0; i < nStem; i++) {
      const a = ((i - (nStem - 1) / 2) * spread + (rand() - .5) * 6) * Math.PI / 180;
      const hh = H * (i === Math.floor(nStem / 2) ? 1 : 0.84 + rand() * 0.14);
      const ex = bx + Math.sin(a) * hh * 0.75, ey = by - Math.cos(a) * hh;
      const bend = (rand() - .5) * hh * 0.35;
      const p = [bx, by, bx + (rand() - .5) * 6, by - hh * 0.4, ex - Math.sin(a) * hh * 0.3 + bend, ey + hh * 0.32, ex, ey];
      stems.push(p);
      out += `<path d="M${p[0]} ${p[1]} C${f1(p[2])} ${f1(p[3])} ${f1(p[4])} ${f1(p[5])} ${f1(p[6])} ${f1(p[7])}" fill="none" stroke="${COL.stem}" stroke-width="${s < 2 ? 1.8 : 2.1}" stroke-linecap="round"/>`;
    }
    // yapraklar
    const leaves = [];
    stems.forEach((p, si) => {
      for (let k = 0; k < perStem; k++) {
        const tt = 0.28 + (0.62 * k) / Math.max(1, perStem - 0.4);
        const a = bz(p, tt), b = bz(p, Math.min(1, tt + 0.02));
        const dir = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        const side = (k + si) % 2 ? 1 : -1;
        leaves.push({ x: a[0], y: a[1], ang: dir + side * (50 + rand() * 12), len: leafLen * (1 - k * 0.06), col: (k + si) % 2 ? COL.leaf2 : COL.leaf });
      }
    });
    if (s >= 1) { leaves.push({ x: bx - 1, y: by - 12, ang: -150, len: leafLen * .95, col: COL.leaf2 }); leaves.push({ x: bx + 2, y: by - 16, ang: -30, len: leafLen * .95, col: COL.leaf }); }
    if (s === 0) { leaves.push({ x: bx, y: by - 14, ang: -145, len: 13, col: COL.leaf }); leaves.push({ x: bx, y: by - 18, ang: -35, len: 13, col: COL.leaf2 }); }
    // solgun yapraklar (dünkü eksik gün)
    const wiltIdx = [];
    if (P.wilt) { // önce üstteki yapraklar sararır; en az bir yaprak yeşil kalır
      const idx = leaves.map((_, i) => i).reverse(), cand = [1, 2, 0].flatMap(r => idx.filter(i => i % 3 === r));
      wiltIdx.push(...cand.slice(0, Math.min(P.wilt, leaves.length - 1))); if (!wiltIdx.length) wiltIdx.push(0);
    }
    leaves.forEach((L, i) => {
      const w = wiltIdx.includes(i);
      out += Art.leaf(L.x, L.y, L.ang + (w ? 14 : 0), L.len, w ? (i % 2 ? COL.wilt2 : COL.wilt) : L.col, !w);
    });
    // düşen yaprak: günde bir kez
    if (P.wilt && first) {
      const key = NS + '-fell';
      if (localStorage.getItem(key) !== D.today()) {
        localStorage.setItem(key, D.today());
        const L = leaves[wiltIdx[0]] || leaves[0];
        out += Art.leaf(L.x + 4, L.y - 2, L.ang + 30, L.len * .9, COL.wilt, false, 'fall');
      }
    }
    // çiçek yerleri: önce dal uçları, yetmezse ana gövdeden çıkan kısa dallar (küçük bitkide buket gibi)
    const n = MEDS.length;
    const main = stems[Math.floor(stems.length / 2)];
    const tipSpot = st => [st[6], st[7] - fr * 0.6];
    const BR = [[0.5, -2.9, -2.2], [0.7, 2.9, -1.3], [0.3, 3.1, -0.9], [0.34, -3.1, 0.3]];
    let spots = [];
    if (nStem >= n) {
      const idx = n === 1 ? [Math.floor(nStem / 2)] : Array.from({ length: n }, (_, k) => Math.round(k * (nStem - 1) / (n - 1)));
      spots = idx.map(k => tipSpot(stems[k]));
    } else {
      spots = stems.map(tipSpot);
      for (let b = 0; spots.length < n; b++) {
        const [t, dx, dy] = BR[b], [ox, oy] = bz(main, t), sx = ox + dx * fr, sy = oy + dy * fr;
        out += `<path d="M${f1(ox)} ${f1(oy)} Q${f1(ox + dx * fr * 0.75)} ${f1(oy - fr * 0.2)} ${f1(sx)} ${f1(sy + fr * 0.7)}" fill="none" stroke="${COL.stem}" stroke-width="1.5" stroke-linecap="round"/>`;
        spots.push([sx, sy]);
      }
    }
    // çiçeklerin yerleri her gün değişsin (gün içinde sabit kalsın)
    const dr = rng(D.today().split('-').reduce((a, b) => a * 31 + +b, 7));
    const order = spots.map((_, k) => k);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(dr() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    MEDS.forEach((m, i) => {
      const [x, y] = spots[order[i]];
      const isNew = prev && taken[m] && !prev[m];
      const closing = prev && !taken[m] && prev[m];
      if (taken[m]) out += Art.flower(f1(x), f1(y), medColor(m), fr, isNew ? 'grow' : '');
      else {
        out += `<path d="M${f1(x)} ${f1(y + fr * .6)} v${f1(fr * .5)}" stroke="${COL.stem}" stroke-width="1.4"/>`;
        out += Art.bud(f1(x), f1(y), medColor(m), fr, closing ? 'grow' : '');
      }
    });
    // saksı
    out += `<path d="M128 158 h84 l-9 54 h-66 z" fill="${COL.pot}"/><rect x="122" y="150" width="96" height="16" rx="3" fill="${COL.potRim}"/><rect x="122" y="164" width="96" height="2" fill="#EBDCC6" opacity="0.6"/>`;
    for (let i = 0; i < 9; i++) out += Art.star(128 + i * 10.5, 158, i % 2 ? 1.8 : 2.8, COL.cream); // kenarda ışıltılar
    // krem süsleme: dalga ve minik çiçekler
    out += `<path d="M134 176 q9 -6 18 0 t18 0 t18 0 t18 0" fill="none" stroke="${COL.cream}" stroke-width="2" stroke-linecap="round"/>`;
    const ini = (S.cfg.name || '').trim().charAt(0).toLocaleUpperCase('tr');
    const pf = [[148, 194, 3.2], [192, 194, 3.2]];
    if (ini) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.textContent = ini; out += `<text x="170" y="204" text-anchor="middle" font-family="Caveat" font-weight="600" font-size="22" fill="${COL.cream}">${t.innerHTML}</text>`; } // adın baş harfi
    else pf.push([170, 197, 3.6]);
    pf.forEach(([x, y, r]) => {
      for (let i = 0; i < 5; i++) { const a = i * 72 * Math.PI / 180, px = f1(x + Math.sin(a) * r * .9), py = f1(y - Math.cos(a) * r * .9); out += `<ellipse cx="${px}" cy="${py}" rx="${f1(r * .6)}" ry="${f1(r * .95)}" transform="rotate(${i * 72} ${px} ${py})" fill="${COL.cream}"/>`; }
      out += `<circle cx="${x}" cy="${y}" r="${f1(r * .4)}" fill="${COL.c}"/>`;
    });
    $('plant').innerHTML = out;
  },

  drawWeek() {
    const t = D.today(), mon = D.monday(t);
    let w = `<path d="M4 40 Q34 30 64 40 T124 40 T184 40 T244 40 T298 40" fill="none" stroke="${COL.stem}" stroke-width="1.6"/>`;
    for (let i = 0; i < 6; i++) { const x = 43 + i * 42, up = i % 2 === 0; w += Art.oval(x, up ? 31 : 49, up ? -50 : 50, 7.5, 3.3); }
    const MEDS = meds();
    const pos = [[[0, 0]], [[-6, 0], [6, 0]], [[0, -10], [8, 5], [-8, 5]], [[0, -11], [9, -1], [0, 9], [-9, -1]], [[0, -11], [10, -3], [6, 9], [-6, 9], [-10, -3]]][MEDS.length - 1];
    const fr = [4.5, 4.2, 4, 3.8, 3.3][MEDS.length - 1];
    const dosed = MEDS.filter(m => S.cfg.meds[m].doses.length);
    $('week').setAttribute('viewBox', `0 16 300 ${64 + dosed.length * 13}`);
    Calc.weekDays(mon).forEach((k, i) => {
      const x = 22 + i * 42, y = 40;
      const fut = k > t, r = Calc.rec(k);
      const any = MEDS.some(m => Calc.taken(k, m));
      if (fut || (!any && k !== t)) w += `<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="${COL.leaf}" stroke-width="1.2"/>`;
      else MEDS.forEach((m, j) => {
        const px = x + pos[j][0], py = y + pos[j][1];
        w += Calc.taken(k, m) ? Art.flower(px, py, medColor(m), fr) : `<ellipse cx="${px}" cy="${py}" rx="${f1(fr * .7)}" ry="${fr}" fill="${medColor(m)}" opacity="0.45"/>`;
      });
      const cur = k === t;
      w += `<text x="${x}" y="74" font-size="11" text-anchor="middle" fill="${cur ? '#4A5640' : '#6B7560'}" font-weight="${cur ? 700 : 400}" font-family="Nunito">${KISA[i]}</text>`;
      dosed.forEach((m, li) => { // dozlar, her biri kendi ilacının renginde
        const lv = Calc.doses(k, m).join('+'); if (!lv) return;
        const t = document.createElement('i'); t.textContent = lv;
        w += `<text x="${x}" y="${88 + li * 13}" font-size="${lv.length > 4 ? 9 : 11}" text-anchor="middle" fill="${medDark(m)}" font-weight="700" font-family="Nunito">${t.innerHTML}</text>`;
      });
    });
    $('week').innerHTML = w;
  },

  sparkle() {
    const box = $('sparkles'), cols = [...meds().map(medColor), '#F6E7D4', '#EDD9A8'];
    for (let i = 0; i < 26; i++) {
      const el = document.createElement('span');
      el.className = 'spark';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110, r = 5 + Math.random() * 6;
      el.style.left = (45 + Math.random() * 10) + '%';
      el.style.top = (25 + Math.random() * 10) + '%';
      el.style.setProperty('--dx', Math.cos(a) * d + 'px');
      el.style.setProperty('--dy', Math.sin(a) * d * 0.8 + 'px');
      el.style.animationDelay = (Math.random() * 0.35) + 's';
      const c = cols[i % cols.length];
      el.innerHTML = i % 3 ? `<svg viewBox="-8 -8 16 16" width="${r * 2}" height="${r * 2}">${Art.star(0, 0, 7, c)}</svg>`
        : `<svg viewBox="-4 -4 8 8" width="${r}" height="${r}"><circle r="3" fill="${c}"/></svg>`;
      box.appendChild(el);
      setTimeout(() => el.remove(), 2400);
    }
    if (navigator.vibrate) navigator.vibrate([20, 40, 30]);
  }
};

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  window.scrollTo(0, 0);
}

// Kurulum / ayarlar: ad ve en fazla 5 ilaç (dozlar isteğe bağlı, renk seçilebilir). Sadece telefonda saklanır.
const THEME_ACCENT = { cicek: '#D8B4B8', doga: '#DDB096', yildiz: '#8796AE' }; // gül kurusu, şeftali, soluk lacivert
const Setup = {
  colors: [0, 1, 2, 3, 4], times: [1, 1, 1, 1, 1], remind: [1320, 0], theme: 'cicek',
  init() {
    let h = '';
    for (let i = 0; i < MAX_MEDS; i++) {
      h += `<div class="su-med"><div class="su-f"><input class="su-n" maxlength="24" placeholder="${i + 1}. ilacın adı${i ? ' (isteğe bağlı)' : ''}">
        <input class="su-d" maxlength="40" placeholder="Dozlar (isteğe bağlı) · örn. 150, 175">
        <div class="su-times" data-i="${i}"><span>Günde</span>${[1, 2, 3, 4].map(n => `<button class="su-t" data-t="${n}" type="button">${n} kez</button>`).join('')}</div>
        <div class="su-cols" data-i="${i}">${MED_COLORS.map((c, k) => `<button class="su-c" data-c="${k}" style="background:${c}" aria-label="Renk ${k + 1}" type="button"></button>`).join('')}<label class="pal su-pal" aria-label="Başka renk"><svg viewBox="0 0 24 24"><path d="M12 21a9 9 0 0 1 0-18c4.97 0 9 3.58 9 8 0 1.06-.47 2.08-1.32 2.83-.85.75-2 1.17-3.18 1.17H14a2 2 0 0 0-1 3.75A1.3 1.3 0 0 1 12 21"/><circle cx="7.5" cy="10.5" r=".8"/><circle cx="12" cy="7.5" r=".8"/><circle cx="16.5" cy="10.5" r=".8"/></svg><input type="color" value="#B5C99A"></label></div></div></div>`;
    }
    $('suMeds').innerHTML = h;
    $('suMeds').addEventListener('input', e => { // paletten özel renk
      if (e.target.type !== 'color') return;
      const i = +e.target.closest('.su-cols').dataset.i, c = e.target.value.toUpperCase(), j = Setup.colors.indexOf(c);
      if (j >= 0 && j !== i) Setup.colors[j] = Setup.colors[i];
      Setup.colors[i] = c; Setup.paint();
    });
    $('suMeds').addEventListener('click', e => {
      const tb = e.target.closest('.su-t');
      if (tb) { Setup.times[+tb.parentNode.dataset.i] = +tb.dataset.t; Setup.paint(); return; }
      const b = e.target.closest('.su-c'); if (!b) return;
      const i = +b.parentNode.dataset.i, c = +b.dataset.c, j = Setup.colors.indexOf(c);
      if (j >= 0 && j !== i) Setup.colors[j] = Setup.colors[i]; // aynı renk iki ilaçta olmasın: yer değiştirsinler
      Setup.colors[i] = c; Setup.paint();
    });
    $('suThemes').innerHTML = [['cicek', 'Çiçekli'], ['doga', 'Doğa'], ['yildiz', 'Yıldızlı']].map(([k, n]) =>
      `<button class="th-opt" data-th="${k}" type="button"><svg viewBox="0 0 54 54" width="40" height="40" aria-hidden="true">${Art.bookIcon(k)}</svg><span>${n}</span></button>`).join('');
    $('suThemes').addEventListener('click', e => { const b = e.target.closest('.th-opt'); if (b) { Setup.theme = b.dataset.th; Setup.paint(); } });
    $('suSave').addEventListener('click', Setup.save);
    $('ntTimes').addEventListener('click', e => {
      if (e.target.closest('.nt-x')) { Setup.remind.splice(+e.target.closest('.nt-t').dataset.i, 1); Setup.drawRemind(); return; }
      const chip = e.target.closest('.nt-v');
      if (chip) { const i = +chip.parentNode.dataset.i; Wheel.open(Setup.remind[i], m => { Setup.remind[i] = m; Setup.drawRemind(); }); return; }
      if (e.target.closest('.nt-add')) {
        // önerilen saat: birkaç dakika sonrası (5'in katı); kaydırmalı seçici hemen açılır
        const d = new Date(); let m = (Math.ceil((d.getHours() * 60 + d.getMinutes() + 3) / 5) * 5) % 1440;
        while (Setup.remind.includes(m)) m = (m + 5) % 1440;
        Wheel.open(m, v => { Setup.remind.push(v); Setup.drawRemind(); });
      }
    });
  },
  // hatırlatma saatleri: en fazla 4, 5 dakikalık aralıklarla
  drawRemind() {
    let h = '';
    Setup.remind.forEach((m, i) => {
      h += `<div class="nt-t" data-i="${i}"><button class="nt-v" type="button" aria-label="Saati değiştir">${pad(Math.floor(m / 60))}:${pad(m % 60)}</button>${Setup.remind.length > 1 ? '<button class="nt-x" type="button" aria-label="Sil">×</button>' : ''}</div>`;
    });
    if (Setup.remind.length < 4) h += '<button class="nt-add" type="button">+ saat ekle</button>';
    $('ntTimes').innerHTML = h + (Setup.remind.length ? '<p class="nt-tip">Değiştirmek için saate dokun.</p>' : '');
  },
  paint() {
    document.querySelectorAll('.th-opt').forEach(b => b.classList.toggle('on', b.dataset.th === Setup.theme));
    document.querySelectorAll('#suMeds .su-times').forEach(row => row.querySelectorAll('.su-t').forEach(b => b.classList.toggle('on', +b.dataset.t === Setup.times[+row.dataset.i])));
    document.querySelectorAll('#suMeds .su-cols').forEach(row => {
      const i = +row.dataset.i, c = Setup.colors[i], custom = typeof c === 'string';
      row.querySelectorAll('.su-c').forEach(b => b.classList.toggle('on', !custom && +b.dataset.c === c));
      const pal = row.querySelector('.su-pal');
      pal.classList.toggle('on', custom);
      pal.style.background = custom ? c : '';
      pal.style.color = custom ? '#FBF6EE' : '';
      if (custom) pal.querySelector('input').value = c;
    });
  },
  open() {
    const c = S.cfg;
    $('suTitle').textContent = c ? 'Ayarlar' : 'Bahçeni kuralım';
    $('suSave').textContent = c ? 'Kaydet' : 'Bahçemi kur';
    $('suCancel').hidden = !c;
    $('suName').value = c ? c.name : '';
    const ns = document.querySelectorAll('.su-n'), ds = document.querySelectorAll('.su-d');
    Setup.colors = [0, 1, 2, 3, 4];
    Setup.theme = (c && c.theme) || 'cicek';
    Setup.times = [0, 1, 2, 3, 4].map(i => (c && c.meds[i] && c.meds[i].times) || 1);
    Setup.remind = (c && c.remind && c.remind.length ? c.remind : [1320, 0]).slice();
    Setup.drawRemind();
    ns.forEach((n, i) => { const m = c && c.meds[i]; n.value = m ? m.name : ''; ds[i].value = m ? m.doses.join(', ') : ''; if (m && m.color != null) Setup.colors[i] = m.color; });
    // kayıtlı renklerle çakışan varsayılanları düzelt
    const used = new Set(); Setup.colors.forEach((v, i) => { if (used.has(v)) Setup.colors[i] = [0, 1, 2, 3, 4].find(x => !used.has(x) && !Setup.colors.includes(x)); used.add(Setup.colors[i]); });
    Setup.paint();
    $('suErr').textContent = '';
    Notify.refresh();
    show('setup');
  },
  save() {
    const ns = document.querySelectorAll('.su-n'), ds = document.querySelectorAll('.su-d');
    const list = [...ns].map((n, i) => {
      const name = n.value.trim(); if (!name) return null;
      const doses = [...new Set(ds[i].value.split(',').map(x => x.trim()).filter(Boolean))].slice(0, 4);
      return { name, doses, color: Setup.colors[i], times: Setup.times[i] || 1 };
    });
    if (!list.some(Boolean)) { $('suErr').textContent = 'En az bir ilaç yazmalısın'; return; }
    const sh = m => (m - 240 + 1440) % 1440; // gün 04.00'te başladığı için 00.00, 22.00'den sonra gelir
    const remind = [...new Set(Setup.remind)].sort((a, b) => sh(a) - sh(b));
    S.cfg = { name: $('suName').value.trim(), meds: list, theme: Setup.theme, remind };
    // bugünün kaydında artık butonu olmayan tikleri temizle (silinen doz ya da ilaç); geçmiş günler olduğu gibi kalır
    const t = D.today(), r = S.log[t];
    if (r) {
      const valid = new Set();
      list.forEach((m, i) => {
        if (!m) return;
        for (let s = 0; s < m.times; s++) { const pre = m.times > 1 ? i + '.' + s : String(i); if (m.doses.length) m.doses.forEach(d => valid.add(pre + ':' + d)); else valid.add(pre); }
      });
      Object.keys(r).forEach(k => { if (!valid.has(k)) delete r[k]; });
    }
    Store.save();
    Notify.sync();
    Home.build(); show('home'); Home.render(true);
  }
};

// Kaydırmalı saat seçici (telefonun alarm ekranındaki gibi). Dakikalar 5'er: bildirim sunucusu 5 dakikada bir bakıyor.
const Wheel = {
  H: 44, el: null, done: null,
  build() {
    const col = (cls, vals) => `<div class="wh-col ${cls}">${'<div class="wh-i"></div>'.repeat(2)}${vals.map(v => `<div class="wh-i" data-v="${v}">${pad(v)}</div>`).join('')}${'<div class="wh-i"></div>'.repeat(2)}</div>`;
    const el = document.createElement('div');
    el.className = 'wh-back'; el.hidden = true;
    el.innerHTML = `<div class="wh-sheet" role="dialog" aria-label="Hatırlatma saati"><p class="hand wh-t">Hatırlatma saati</p>
      <div class="wh-box"><div class="wh-band"></div>${col('wh-h', Array.from({ length: 24 }, (_, n) => n))}<span class="wh-colon">:</span>${col('wh-m', Array.from({ length: 12 }, (_, n) => n * 5))}</div>
      <div class="wh-btns"><button class="zb" type="button" data-a="no">Vazgeç</button><button class="btn big" type="button" data-a="ok">Tamam</button></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'), back = e.target === el;
      if (!a && !back) { const it = e.target.closest('.wh-i[data-v]'); if (it) Wheel.go(it.parentNode, +it.dataset.v, true); return; }
      const ok = a && a.dataset.a === 'ok';
      if (ok && Wheel.done) Wheel.done(Wheel.val('.wh-h') * 60 + Wheel.val('.wh-m'));
      el.hidden = true; Wheel.done = null;
    });
    el.querySelectorAll('.wh-col').forEach(c => {
      let last = -1;
      c.addEventListener('scroll', () => {
        const k = Wheel.idx(c);
        if (k !== last) { last = k; Wheel.mark(c); if (navigator.vibrate) navigator.vibrate(4); } // minik tık hissi
      }, { passive: true });
    });
    Wheel.el = el;
  },
  idx(c) { return Math.max(0, Math.min(c.querySelectorAll('.wh-i[data-v]').length - 1, Math.round(c.scrollTop / Wheel.H))); },
  val(sel) { const c = Wheel.el.querySelector(sel); return +c.querySelectorAll('.wh-i[data-v]')[Wheel.idx(c)].dataset.v; },
  mark(c) { const k = Wheel.idx(c); c.querySelectorAll('.wh-i[data-v]').forEach((it, j) => it.className = 'wh-i' + (j === k ? ' on' : Math.abs(j - k) === 1 ? ' near' : '')); },
  go(c, v, smooth) {
    const items = [...c.querySelectorAll('.wh-i[data-v]')], j = Math.max(0, items.findIndex(it => +it.dataset.v === v));
    c.scrollTo({ top: j * Wheel.H, behavior: smooth ? 'smooth' : 'instant' }); Wheel.mark(c);
  },
  open(m, done) {
    if (!Wheel.el) Wheel.build();
    Wheel.done = done; Wheel.el.hidden = false;
    Wheel.go(Wheel.el.querySelector('.wh-h'), Math.floor(m / 60));
    Wheel.go(Wheel.el.querySelector('.wh-m'), m % 60 - m % 5);
  }
};
