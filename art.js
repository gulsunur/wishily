// Wishily — ortak çizim yardımcıları (SVG)
const COL = {
  c: '#DDB096', q: '#A3B4C2', l: '#C1A7B0',
  leaf: '#8EA58C', leaf2: '#768F77', leafHi: '#B2C2AC', rib: '#5F765F', stem: '#677F67',
  wilt: '#CBBE8C', wilt2: '#BFAF80',
  cream: '#F4EEE3', pink: '#D8B4B8', pot: '#9A6C50', potRim: '#AA7F63', potLine: '#83593F',
  border: '#B9A189', rope: '#B9A48A'
};
const f1 = n => (Math.round(n * 10) / 10);

const Art = {
  flower(x, y, c, r, cls = '') {
    let s = `<g class="${cls}">`;
    for (let i = 0; i < 5; i++) {
      const a = i * 72 * Math.PI / 180, px = f1(x + Math.sin(a) * r * 0.9), py = f1(y - Math.cos(a) * r * 0.9);
      s += `<ellipse cx="${px}" cy="${py}" rx="${f1(r * 0.62)}" ry="${f1(r * 0.95)}" transform="rotate(${i * 72} ${px} ${py})" fill="${c}"/>`;
    }
    return s + `<circle cx="${x}" cy="${y}" r="${f1(r * 0.42)}" fill="${COL.cream}"/></g>`;
  },
  bud(x, y, c, r, cls = '') {
    return `<g class="${cls}"><ellipse cx="${x}" cy="${y}" rx="${f1(r * 0.55)}" ry="${f1(r * 0.9)}" fill="${c}" opacity="0.6"/></g>`;
  },
  oval(x, y, a, rx, ry, c) {
    return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${rx}" ry="${ry}" transform="rotate(${f1(a)} ${f1(x)} ${f1(y)})" fill="${c || COL.leaf}"/>`;
  },
  // sivri uçlu, damarlı yaprak
  leaf(x, y, ang, len, col, rib = true, cls = '') {
    const w = len * 0.3;
    let s = `<g class="${cls}"><g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"><path d="M0 0 C${f1(len * .25)} ${f1(-w)} ${f1(len * .7)} ${f1(-w * .9)} ${f1(len)} 0 C${f1(len * .7)} ${f1(w * .9)} ${f1(len * .25)} ${f1(w)} 0 0 Z" fill="${col}"/>`;
    if (rib) s += `<path d="M0 0 C${f1(len * .25)} ${f1(-w)} ${f1(len * .7)} ${f1(-w * .9)} ${f1(len)} 0 Z" fill="${COL.leafHi}" opacity="0.45"/><path d="M1 0 Q${f1(len * .5)} ${f1(-len * .03)} ${f1(len * .95)} 0" stroke="${COL.rib}" stroke-width="0.8" fill="none"/>`;
    return s + '</g></g>';
  },
  // 5 kollu yıldız
  star5(x, y, r, c) {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + f1(x + Math.cos(a) * rr) + ' ' + f1(y + Math.sin(a) * rr); }
    return `<path d="${d}Z" fill="${c}" stroke="${c}" stroke-width="${f1(r * 0.18)}" stroke-linejoin="round"/>`;
  },
  heartPath(x, y, r) {
    return `M${x} ${y + r} l-${f1(r * 1.1)} -${f1(r * 1.05)} a${f1(r * .55)} ${f1(r * .55)} 0 0 1 ${f1(r * 1.1)} -${f1(r * .75)} a${f1(r * .55)} ${f1(r * .55)} 0 0 1 ${f1(r * 1.1)} ${f1(r * .75)} z`;
  },
  star(x, y, r, c, fat) {
    const k = r * (fat || 0.18);
    return `<path d="M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r}Z" fill="${c}"/>`;
  },
  hangingPot(x, len, w, cls) {
    const o = Art.oval;
    let s = `<g class="sway ${cls}" style="transform-origin:${x}px 0px"><path d="M${x} 0 V${len}" stroke="${COL.rope}" stroke-width="1"/><path d="M${x} ${len} L${x - w / 2} ${len + 6} M${x} ${len} L${x + w / 2} ${len + 6}" stroke="${COL.rope}" stroke-width="1"/>`;
    s += `<path d="M${x - w / 2} ${len + 6} h${w} l-4 ${f1(w * .6)} h-${w - 8} z" fill="${COL.pot}"/><rect x="${x - w / 2 - 2}" y="${len + 4}" width="${w + 4}" height="6" rx="2" fill="${COL.potRim}"/>`;
    const by = len + 8;
    [[-w / 2 + 4, 1], [w / 2 - 4, 1], [0, .7]].forEach((d, k) => {
      const sx = x + d[0], L = 26 * d[1] + k * 4;
      s += `<path d="M${sx} ${by} q${k === 1 ? 6 : -6} ${L / 2} ${k === 1 ? 2 : -2} ${L}" fill="none" stroke="${COL.stem}" stroke-width="1.1"/>`;
      for (let j = 1; j <= 3; j++) s += o(sx + (j % 2 ? 4 : -4), by + j * L / 3.4, j % 2 ? 40 : -40, 4.5, 2.2, j % 2 ? COL.leaf : COL.leaf2);
    });
    return s + '</g>';
  },
  // üstteki sarmaşığın x noktasındaki yüksekliği (sarkan parçalar tam sarmaşıktan başlasın diye)
  vineY(x) {
    const segs = [[0, 6, 50, 30, 100, 12], [100, 12, 140, 0, 170, 14], [170, 14, 210, 30, 250, 10], [250, 10, 295, -4, 340, 8]];
    const g = segs.find(q => x <= q[4]) || segs[3];
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) { const t = (lo + hi) / 2, xt = (1 - t) * (1 - t) * g[0] + 2 * (1 - t) * t * g[2] + t * t * g[4]; if (xt < x) lo = t; else hi = t; }
    const t = (lo + hi) / 2;
    return (1 - t) * (1 - t) * g[1] + 2 * (1 - t) * t * g[3] + t * t * g[5];
  },
  topDeco(acc) {
    const o = Art.oval, vy = Art.vineY, PK = acc || COL.pink;
    let t = `<path d="M0 6 Q50 30 100 12 Q140 0 170 14 Q210 30 250 10 Q295 -4 340 8" fill="none" stroke="${COL.stem}" stroke-width="1.5"/>`;
    // tomurcuklu ipler ve sarkan dallar (önce çizilir, sarmaşığın yaprakları üstte kalsın)
    let hang = '';
    [[56, 15], [150, 13], [215, 16], [292, 11]].forEach(([x, l]) => {
      const y0 = f1(vy(x));
      hang += `<path d="M${x} ${y0} v${l}" stroke="${COL.leaf}" stroke-width="1"/><ellipse cx="${x}" cy="${f1(y0 + l + 2)}" rx="3.2" ry="4.6" fill="${PK}"/>`;
    });
    [85, 262].forEach(x => {
      const y0 = vy(x);
      hang += `<path d="M${x} ${f1(y0)} q-3 14 0 26 q3 10 -2 16" fill="none" stroke="${COL.stem}" stroke-width="1"/>`;
      for (let j = 1; j <= 3; j++) hang += o(x + (j % 2 ? 4 : -4), y0 + j * 12, j % 2 ? 45 : -45, 4.5, 2.2, j % 2 ? COL.leaf : COL.leaf2);
      hang += Art.flower(x - 1, f1(y0 + 22), PK, 2.6);
    });
    t = hang + t;
    [[20, -1, 30], [118, -1, 20], [196, -1, -30], [232, -1, 25], [322, -1, -20]].forEach(p => { const y = vy(p[0]) + p[1]; t += o(p[0], y, p[2], 7, 3.2); });
    return t + Art.hangingPot(24, 8, 24, '') + Art.hangingPot(314, 14, 22, 'b');
  },
  footVine() {
    const o = Art.oval;
    return `<path d="M0 30 Q30 14 60 26 T110 20" fill="none" stroke="${COL.stem}" stroke-width="1.3"/>` + o(18, 21, -35, 6, 2.8) + o(48, 28, 30, 6, 2.8, COL.leaf2) + o(80, 20, -30, 6, 2.8) +
      `<circle cx="33" cy="20" r="3" fill="${COL.pink}"/><circle cx="66" cy="24" r="2.6" fill="${COL.pink}"/><circle cx="98" cy="18" r="2.6" fill="${COL.pink}"/>`;
  },
  bookIcon(th) {
    const star = (x, y, r, c) => Art.star(x, y, r, c);
    if (th === 'doga') return `<rect x="11" y="8" width="32" height="38" rx="4" fill="#8E9C7C"/><rect x="11" y="40" width="32" height="6" rx="2" fill="${COL.cream}"/><rect x="11" y="8" width="4" height="38" rx="2" fill="#6F7D60"/><path d="M27 34 C27 24 31 19 36 17 C36 26 32 31 27 34Z" fill="#EFE3CF"/><path d="M27 34 L33 22" stroke="#8E9C7C" stroke-width="1"/><rect x="40" y="12" width="4" height="16" fill="#B9825F"/>`;
    if (th === 'yildiz') return `<rect x="11" y="8" width="32" height="38" rx="4" fill="#3E4F6B"/><rect x="11" y="40" width="32" height="6" rx="2" fill="${COL.cream}"/><rect x="11" y="8" width="4" height="38" rx="2" fill="#2F3D55"/><path d="M30 18 a7 7 0 1 0 7 10 a5.5 5.5 0 1 1 -7 -10Z" fill="#F3E3C0"/>` + star(23, 32, 2.4, '#F4EEE3') + star(37, 15, 1.6, '#F4EEE3');
    return Art.bookIconFlower();
  },
  bookIconFlower() {
    const o = Art.oval;
    return `<rect x="11" y="8" width="32" height="38" rx="4" fill="#E8C9CD"/><rect x="11" y="40" width="32" height="6" rx="2" fill="${COL.cream}"/><rect x="11" y="8" width="4" height="38" rx="2" fill="${COL.pink}"/><path d="M28 31 l-6-6 a3.5 3.5 0 0 1 6-4 a3.5 3.5 0 0 1 6 4 z" fill="#E0B98C"/><circle cx="12" cy="10" r="4.2" fill="${COL.pink}"/><circle cx="43" cy="43" r="4.2" fill="${COL.pink}"/><circle cx="12" cy="10" r="1.4" fill="${COL.cream}"/><circle cx="43" cy="43" r="1.4" fill="${COL.cream}"/>` + o(18.5, 8, -20, 3.6, 1.8) + o(36, 45, -20, 3.6, 1.8);
  },
  homeIcon() {
    return `<circle cx="23" cy="23" r="22" fill="${COL.cream}"/><path d="M12 23 L23 13 L34 23" fill="${COL.pot}" stroke="${COL.potLine}" stroke-width="1" stroke-linejoin="round"/><rect x="14.5" y="22" width="17" height="12" rx="2" fill="#F0E4D2" stroke="${COL.border}" stroke-width="1"/><rect x="20" y="27" width="6" height="7" rx="3" fill="${COL.q}"/><path d="M10 34 q4 -7 8 0" fill="${COL.leaf}"/><path d="M28 34 q4 -8 8 0" fill="${COL.leaf2}"/><circle cx="13" cy="30" r="1.6" fill="#E5AEB6"/><circle cx="33" cy="29" r="1.6" fill="${COL.c}"/>`;
  },
  // tırtıklı pul çerçevesi; bg = sayfanın rengi (ısırıklar)
  stampFrame(w, h, bg, inner, innerFill = '#FFFDF8') {
    const id = 'sf' + Math.random().toString(36).slice(2, 8);
    const r = Math.max(2.6, w / 26), step = r * 2.9;
    let g = `<defs><clipPath id="${id}"><rect width="${w}" height="${h}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="${w}" height="${h}" fill="#FBF6EE" stroke="${COL.border}" stroke-width="2.8"/>`;
    const nx = Math.round(w / step), ny = Math.round(h / step);
    for (let i = 0; i <= nx; i++) { const x = f1(i * w / nx); g += `<circle cx="${x}" cy="0" r="${f1(r)}" fill="${bg}" stroke="${COL.border}" stroke-width="2.4"/><circle cx="${x}" cy="${h}" r="${f1(r)}" fill="${bg}" stroke="${COL.border}" stroke-width="2.4"/>`; }
    for (let j = 0; j <= ny; j++) { const y = f1(j * h / ny); g += `<circle cx="0" cy="${y}" r="${f1(r)}" fill="${bg}" stroke="${COL.border}" stroke-width="2.4"/><circle cx="${w}" cy="${y}" r="${f1(r)}" fill="${bg}" stroke="${COL.border}" stroke-width="2.4"/>`; }
    g += `</g><rect x="${f1(w * .095)}" y="${f1(h * .078)}" width="${f1(w * .81)}" height="${f1(h * .844)}" fill="${innerFill}" stroke="${COL.border}" stroke-width="0.9"/>`;
    return g + (inner || '');
  },
  heartSwatch(c, mode) {
    const hp = 'M14 25 L4.2 15.2 A5.6 5.6 0 0 1 14 7.6 A5.6 5.6 0 0 1 23.8 15.2 Z';
    const ring = mode === 'sel' ? `<path d="${hp}" fill="none" stroke="${COL.pot}" stroke-width="1.6" transform="translate(14 15) scale(1.24) translate(-14 -15)"/>`
      : mode === 'last' ? `<path d="${hp}" fill="none" stroke="${COL.border}" stroke-width="1.3" stroke-dasharray="2.5 2" transform="translate(14 15) scale(1.24) translate(-14 -15)"/>` : '';
    return `<svg viewBox="0 0 28 28">${ring}<path d="${hp}" fill="${c}"/></svg>`;
  }
};
