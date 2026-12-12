// Wishily — pul defteri
const PER_PAGE = 6;
const Book = {
  page: 0, items: [], stamps: {}, justAdded: null,
  init() {
    $('homeIcon').innerHTML = Art.homeIcon();
    $('goHome').addEventListener('click', () => { show('home'); Home.render(true); });
    $('prevPage').addEventListener('click', () => Book.turn(-1));
    $('nextPage').addEventListener('click', () => Book.turn(1));
    $('zoomStamp').addEventListener('click', e => { if (e.target === $('zoomStamp')) $('zoomStamp').hidden = true; });
    // parmakla sayfa çevirme
    let sx = null;
    const pg = $('bookStage');
    pg.addEventListener('pointerdown', e => { sx = e.clientX; });
    pg.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) Book.turn(dx < 0 ? 1 : -1); });
  },
  async open(focusKey) {
    Book.stamps = await StampDB.all().catch(() => ({}));
    Book.build();
    let idx = Book.items.length - 1;
    if (focusKey) { const i = Book.items.findIndex(x => x.key === focusKey); if (i >= 0) idx = i; }
    Book.page = Math.floor(Math.max(0, idx) / PER_PAGE);
    show('book');
    Book.render();
    const w = Calc.thisWeek();
    $('weekPill').textContent = w.restart ? 'Dün eksik kaldı · bugün yeni hafta başlıyor!' : `Bu hafta ${w.done}/7 · pul yolda!`;
  },
  build() {
    const earned = Calc.earnedWeeks();
    Book.items = earned.map((mon, i) => ({ key: mon, n: i + 1, img: Book.stamps[mon] && Book.stamps[mon].img }));
    const w = Calc.thisWeek();
    if (!w.broken) Book.items.push({ key: w.mon, n: earned.length + 1, upcoming: true, left: w.left });
    if (!Book.items.length) Book.items.push({ n: 1, upcoming: true, left: 7, key: w.mon, broken: true });
  },
  // pulun 7 günü: "8–14 Aralık", ay değişirse "28 Kas – 4 Ara"
  range(key) {
    const a = D.date(key), b = D.date(D.add(key, 6)), K = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${AYLAR[a.getMonth()]}` : `${a.getDate()} ${K[a.getMonth()]} – ${b.getDate()} ${K[b.getMonth()]}`;
  },
  pages() { return Math.max(1, Math.ceil(Book.items.length / PER_PAGE)); },
  turn(d) {
    const np = Book.page + d;
    if (np < 0 || np >= Book.pages()) return;
    const pg = $('page');
    pg.className = 'page ' + (d > 0 ? 'out-next' : 'out-prev');
    setTimeout(() => { Book.page = np; Book.render(); pg.className = 'page ' + (d > 0 ? 'in-next' : 'in-prev'); setTimeout(() => pg.className = 'page', 460); }, 430);
  },
  theme() { return (S.cfg && S.cfg.theme) || 'cicek'; },
  pageBg() { return { cicek: COL.cream, doga: '#EFE3CF', yildiz: COL.cream }[Book.theme()]; },
  bg() { const t = Book.theme(); return t === 'doga' ? Book.bgDoga() : t === 'yildiz' ? Book.bgYildiz() : Book.bgCicek(); },
  title(c) { return `<text x="186" y="110" text-anchor="middle" font-family="Caveat" font-size="32" font-weight="600" fill="${c}">Pul koleksiyonum</text>`; },
  bgDoga() {
    const BG = '#EFE3CF', L1 = COL.leaf, L2 = COL.leaf2, L3 = '#A7B79A';
    let s = `<rect width="320" height="560" rx="18" fill="${BG}"/>`;
    for (let y = 22; y < 550; y += 20) for (let x = 16; x < 315; x += 20) s += `<circle cx="${x}" cy="${y}" r="1.6" fill="#D2C0A2"/>`;
    s += `<path d="M22 22 C60 30 90 26 150 34" fill="none" stroke="#6E5A44" stroke-width="1.6"/><path d="M22 22 C26 80 20 200 26 500" fill="none" stroke="#6E5A44" stroke-width="1.6"/>`;
    for (let i = 0; i < 7; i++) { const x = 34 + i * 17, y = 24 + i * 1.4; s += `<ellipse cx="${x}" cy="${f1(y - 6)}" rx="5.5" ry="5" fill="${i % 2 ? L1 : L3}"/><ellipse cx="${x + 4}" cy="${f1(y + 7)}" rx="5" ry="4.6" fill="${i % 2 ? L3 : L2}"/>`; }
    for (let i = 0; i < 23; i++) { const y = 40 + i * 20; s += `<ellipse cx="18" cy="${y}" rx="5" ry="5.4" fill="${i % 2 ? L1 : L3}"/><ellipse cx="33" cy="${y + 8}" rx="5" ry="5" fill="${i % 2 ? L3 : L2}"/>`; }
    const inner = `<rect x="5.3" y="5.6" width="45.4" height="60.8" fill="#C9D6DE"/><circle cx="38" cy="20" r="5" fill="#EDD9A8"/><path d="M5.3 56 L20 34 L30 46 L38 38 L50.7 56 Z" fill="${L2}"/><path d="M5.3 66.4 V56 H50.7 V66.4Z" fill="${L1}"/>`;
    s += `<g transform="translate(265 26) scale(0.6)">${Art.stampFrame(56, 72, BG, inner, '#C9D6DE')}</g>`;
    return s + Book.title('#4F5D48');
  },
  bgYildiz() {
    const BG = COL.cream, NV = '#3E4F6B', NV2 = '#8796AE', NVS = '#5D6E89'; // NVS: biraz soldurulmuş lacivert
    let s = `<rect width="320" height="560" rx="18" fill="${BG}"/>`;
    const clear = (x, y) => (y > 84 && y < 128 && x > 70) || (x < 100 && y < 80) || (x > 84 && x < 172 && y < 66) || (x < 52 && y > 84 && y < 226) || (x > 250 && y < 82); // başlık, ay ve takımyıldızların çevresi boş kalsın
    for (let y = 24; y < 550; y += 24) for (let x = 18; x < 315; x += 24) if (!clear(x, y)) s += Art.star(x, y, (x + y) % 48 === 0 ? 3.5 : 2.9, (x * 7 + y) % 5 ? '#B3BDCB' : NV2, 0.3);
    s += `<path d="M58 34 a22 22 0 1 0 22 30 a17 17 0 1 1 -22 -30Z" fill="${NVS}"/>`;
    const C = [[96, 30], [118, 46], [140, 36], [160, 54]], C2 = [[34, 96], [26, 126], [40, 150], [30, 182], [38, 214]];
    s += `<path d="M${C.map(p => p.join(' ')).join(' L')}" stroke="#A3AEC0" stroke-width="1" fill="none" stroke-dasharray="2 3"/><path d="M${C2.map(p => p.join(' ')).join(' L')}" stroke="#A3AEC0" stroke-width="1" fill="none" stroke-dasharray="2 3"/>`;
    [...C, ...C2].forEach(([x, y], i) => s += Art.star5(x, y, i % 3 ? 4.6 : 6.4, NVS));
    const inner = `<rect x="5.3" y="5.6" width="45.4" height="60.8" fill="${NV}"/><path d="M34 18 a8 8 0 1 0 8 11 a6 6 0 1 1 -8 -11Z" fill="#F3E3C0"/>` + Art.star5(18, 24, 3.6, BG) + Art.star5(24, 42, 2.8, BG) + Art.star5(42, 48, 2.4, BG) + `<path d="M5.3 58 Q20 50 30 56 T50.7 54 V66.4 H5.3Z" fill="${COL.leaf2}"/>`;
    s += `<g transform="translate(265 26) scale(0.6)">${Art.stampFrame(56, 72, BG, inner, NV)}</g>`;
    return s + Book.title(NV);
  },
  bgCicek() {
    const CR = COL.cream;
    let s = `<rect width="320" height="560" rx="18" fill="${CR}"/>`;
    for (let y = 22; y < 550; y += 20) for (let x = 16; x < 315; x += 20) s += `<path d="${Art.heartPath(x, y, 2.6)}" fill="#E7D2CF"/>`;
    s += `<path d="M40 40 C28 90 40 140 22 200 C10 250 30 300 18 360 C10 400 24 440 16 480" fill="none" stroke="${COL.stem}" stroke-width="1.5"/><path d="M40 40 C90 30 130 44 170 30" fill="none" stroke="${COL.stem}" stroke-width="1.3"/>`;
    [[34, 80, 150], [36, 110, 20], [30, 150, 160], [26, 190, 15], [20, 230, 165], [22, 270, 20], [24, 310, 160], [18, 345, 20], [16, 390, 165], [20, 430, 15], [16, 465, 160]].forEach((l, i) => s += Art.leaf(l[0], l[1], l[2], 15, i % 2 ? COL.leaf : COL.leaf2, false));
    [[80, 36, -20], [110, 40, 200], [140, 38, -15], [165, 32, 195]].forEach((l, i) => s += Art.leaf(l[0], l[1], l[2], 12, i % 2 ? COL.leaf : COL.leaf2, false));
    [[30, 128], [22, 250], [20, 330], [18, 410], [125, 40]].forEach(b => s += `<ellipse cx="${b[0]}" cy="${b[1]}" rx="3.6" ry="6.5" fill="#E5AEB6"/><ellipse cx="${b[0]}" cy="${b[1] - 2}" rx="2" ry="3.5" fill="#F0CBD0"/>`);
    for (let i = 0; i < 6; i++) s += `<g transform="translate(42 40) rotate(${i * 60 + 15})"><path d="M0 0 C6 -6 20 -6 30 0 C20 6 6 6 0 0 Z" fill="${i % 2 ? '#F0D2D2' : '#EBC3C6'}"/><path d="M3 0 Q15 -1 27 0" stroke="#D49BA3" stroke-width="0.8" fill="none"/></g>`;
    for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180, x = f1(42 + Math.cos(a) * 14), y = f1(40 + Math.sin(a) * 14); s += `<path d="M42 40 L${x} ${y}" stroke="#B9A24F" stroke-width="0.8"/><ellipse cx="${x}" cy="${y}" rx="1.8" ry="1.1" fill="#C98F5A"/>`; }
    s += `<circle cx="42" cy="40" r="3" fill="#F6E7D4"/>`;
    const tul = `<path d="M28 58 V34" stroke="${COL.leaf2}" stroke-width="2"/><ellipse cx="22" cy="46" rx="7" ry="3" transform="rotate(-40 22 46)" fill="${COL.leaf}"/><path d="M20 30 Q20 18 28 20 Q36 18 36 30 Q28 36 20 30Z" fill="#E5AEB6"/>`;
    s += `<g transform="translate(265 26) scale(0.6)">${Art.stampFrame(56, 72, CR, tul, '#F0D7D7')}</g>`;
    s += `<text x="186" y="110" text-anchor="middle" font-family="Caveat" font-size="32" font-weight="600" fill="#5F6E5A">Pul koleksiyonum</text>`;
    return s;
  },
  stampHTML(img) {
    return `<svg viewBox="0 0 84 102">${Art.stampFrame(84, 102, Book.pageBg(), '')}</svg><img alt="" src="${img}">`;
  },
  zoom(it) {
    const z = $('zoomStamp');
    z.innerHTML = `<div class="zoom-box"><div class="stamp">${Book.stampHTML(it.img)}</div><p class="hand zl">${it.n}. pul<small class="zd">${Book.range(it.key)}</small></p>
      <div class="zoom-btns"><button class="zb" id="zEdit">Düzenle</button><button class="zb del" id="zDel">Sil</button></div></div>`;
    z.hidden = false;
    $('zEdit').addEventListener('click', () => { z.hidden = true; Maker.open(it.key, it.n, it.img); });
    $('zDel').addEventListener('click', async e => {
      const b = e.currentTarget;
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Emin misin? Evet, sil'; return; }
      await StampDB.del(it.key).catch(() => { });
      z.hidden = true;
      Book.open(it.key);
    });
  },
  render() {
    const pg = $('page');
    const items = Book.items.slice(Book.page * PER_PAGE, Book.page * PER_PAGE + PER_PAGE);
    let grid = '';
    items.forEach(it => {
      if (it.img) grid += `<div class="slot"><div class="stamp ${Book.justAdded === it.key ? 'pop' : ''}" data-k="${it.key}">${Book.stampHTML(it.img)}</div><span class="lbl">${it.n}. pul<small class="dt">${Book.range(it.key)}</small></span></div>`;
      else if (!it.upcoming) grid += `<div class="slot"><div class="empty ready" data-make="${it.key}" data-n="${it.n}"><b>${it.n}. pul</b><small>Pulunu yap!</small></div><span class="lbl">&nbsp;<small class="dt">${Book.range(it.key)}</small></span></div>`;
      else grid += `<div class="slot"><div class="empty"><b>${it.n}. pul</b><small>${it.left + ' gün kaldı'}</small></div><span class="lbl">&nbsp;<small class="dt">${Book.range(it.key)}</small></span></div>`;
    });
    pg.dataset.th = Book.theme();
    pg.innerHTML = `<svg class="bg" viewBox="0 0 320 560" aria-hidden="true">${Book.bg()}</svg><div class="grid">${grid}</div>`;
    Book.justAdded = null;
    pg.querySelectorAll('[data-make]').forEach(el => el.addEventListener('click', () => Maker.open(el.dataset.make, +el.dataset.n)));
    pg.querySelectorAll('.stamp[data-k]').forEach(el => el.addEventListener('click', () => {
      const it = Book.items.find(x => x.key === el.dataset.k);
      Book.zoom(it);
    }));
    $('pageNo').textContent = `${Book.page + 1} / ${Book.pages()}`;
    $('prevPage').disabled = Book.page === 0;
    $('nextPage').disabled = Book.page >= Book.pages() - 1;
  }
};
