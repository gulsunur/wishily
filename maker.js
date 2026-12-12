// Wishily — pulunu yap (çizim ekranı)
const Maker = {
  W: 214, H: 268, R: 3,
  tool: 'pen', color: '#9A6C50', size: 4, z: 1, tx: 0, ty: 0,
  undo: [], redo: [], img: null, placing: false, px: 0, py: 0, ps: 1, base: 1,
  weekKey: null, n: 1,
  THEME: ['#DDB096', '#A3B4C2', '#C1A7B0', '#8EA58C', '#9A6C50', '#5F6E5A'],

  init() {
    const M = Maker, W = M.W, H = M.H;
    $('mkFrame').insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 264 318" aria-hidden="true">${Art.stampFrame(264, 318, '#E3D5C1', '')}</svg>`);
    M.ph = $('ph'); M.dr = $('dr');
    [M.ph, M.dr].forEach(c => { c.width = W * M.R; c.height = H * M.R; });
    M.pc = M.ph.getContext('2d'); M.dc = M.dr.getContext('2d', { willReadFrequently: true });
    M.pc.scale(M.R, M.R); M.dc.scale(M.R, M.R);

    document.querySelectorAll('.tool[data-t]').forEach(b => b.addEventListener('click', () => {
      M.tool = b.dataset.t;
      document.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x === b));
    }));
    $('size').addEventListener('input', e => M.size = +e.target.value);
    $('undo').addEventListener('click', () => { if (!M.undo.length) return; M.redo.push(M.snapData()); M.put(M.undo.pop()); });
    $('redo').addEventListener('click', () => { if (!M.redo.length) return; M.undo.push(M.snapData()); M.put(M.redo.pop()); });
    $('zin').addEventListener('click', () => M.zoomAt(M.z + 0.5, W / 2, H / 2));
    $('zout').addEventListener('click', () => M.zoomAt(M.z - 0.5, W / 2, H / 2));
    $('clearAll').addEventListener('click', () => { M.snap(); M.dc.clearRect(0, 0, W, H); M.img = null; M.pc.clearRect(0, 0, W, H); M.endPlacing(); });
    $('photo').addEventListener('click', () => $('file').click());
    $('file').addEventListener('change', M.loadPhoto);
    $('psz').addEventListener('input', e => { M.ps = e.target.value / 100; M.drawPhoto(); });
    $('place').addEventListener('click', () => { M.endPlacing(); $('mkMsg').textContent = 'Şimdi üstüne çizebilirsin'; });
    $('mkClose').addEventListener('click', () => Book.open());
    $('saveStamp').addEventListener('click', M.save);
    M.swatches();
    M.pointer();
  },

  open(weekKey, n, oldImg) {
    const M = Maker;
    M.weekKey = weekKey; M.n = n;
    $('mkTitle').textContent = `${n}. haftanın pulu`;
    M.dc.clearRect(0, 0, M.W, M.H); M.pc.clearRect(0, 0, M.W, M.H);
    M.img = null; M.undo = []; M.redo = []; M.z = 1; M.tx = 0; M.ty = 0; M.apply(); M.endPlacing();
    $('mkMsg').textContent = '';
    if (oldImg) { // eski pulu silgiyle düzeltilebilsin diye çizim katmanına koy
      const im = new Image();
      im.onload = () => { M.dc.globalCompositeOperation = 'source-over'; M.dc.drawImage(im, 0, 0, M.W, M.H); };
      im.src = oldImg;
    }
    show('maker');
  },

  swatches() {
    const M = Maker, box = $('sws');
    box.innerHTML = '';
    const sel = M.color;
    M.THEME.forEach(c => {
      const b = document.createElement('button');
      b.className = 'heart'; b.setAttribute('aria-label', 'Renk');
      b.innerHTML = Art.heartSwatch(c, sel === c ? 'sel' : '');
      b.addEventListener('click', () => { M.color = c; M.swatches(); });
      box.appendChild(b);
    });
    const last = S.lastColor;
    const lb = document.createElement('button');
    lb.className = 'heart'; lb.setAttribute('aria-label', 'Son kullanılan renk');
    lb.innerHTML = last ? Art.heartSwatch(last, sel === last ? 'sel' : 'last') : Art.heartSwatch('#FBF6EE', 'last');
    lb.addEventListener('click', () => { if (last) { M.color = last; M.swatches(); } else box.querySelector('input').click(); });
    box.appendChild(lb);
    const pl = document.createElement('label');
    pl.className = 'pal'; pl.setAttribute('aria-label', 'Tüm renkler');
    pl.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 21a9 9 0 0 1 0-18c4.97 0 9 3.58 9 8 0 1.06-.47 2.08-1.32 2.83-.85.75-2 1.17-3.18 1.17H14a2 2 0 0 0-1 3.75A1.3 1.3 0 0 1 12 21"/><circle cx="7.5" cy="10.5" r=".8"/><circle cx="12" cy="7.5" r=".8"/><circle cx="16.5" cy="10.5" r=".8"/></svg><input type="color" value="${last || '#C97F6A'}">`;
    pl.querySelector('input').addEventListener('input', e => { M.color = e.target.value; });
    pl.querySelector('input').addEventListener('change', e => { M.color = e.target.value; S.lastColor = M.color; Store.save(); M.swatches(); });
    box.appendChild(pl);
  },

  apply() {
    const M = Maker;
    M.tx = Math.min(0, Math.max(M.W - M.W * M.z, M.tx));
    M.ty = Math.min(0, Math.max(M.H - M.H * M.z, M.ty));
    $('zw').style.transform = `translate(${M.tx}px,${M.ty}px) scale(${M.z})`;
    $('zl').textContent = (Math.round(M.z * 10) / 10) + 'x';
  },
  zoomAt(nz, cx, cy) {
    const M = Maker; nz = Math.min(4, Math.max(1, nz));
    M.tx = cx - (cx - M.tx) * nz / M.z; M.ty = cy - (cy - M.ty) * nz / M.z; M.z = nz; M.apply();
  },
  snapData() { return Maker.dc.getImageData(0, 0, Maker.dr.width, Maker.dr.height); },
  snap() { const M = Maker; M.undo.push(M.snapData()); if (M.undo.length > 15) M.undo.shift(); M.redo = []; },
  put(d) { const c = Maker.dc; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.putImageData(d, 0, 0); c.restore(); },
  pos(e) { const r = Maker.dr.getBoundingClientRect(); return { x: (e.clientX - r.left) * Maker.W / r.width, y: (e.clientY - r.top) * Maker.H / r.height, t: performance.now() }; },
  vpPos(e) { const r = $('vp').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },
  rgba(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; },

  seg(a, b) {
    const M = Maker, dc = M.dc, size = M.size;
    dc.globalCompositeOperation = M.tool === 'eraser' ? 'destination-out' : 'source-over';
    dc.lineCap = 'round'; dc.lineJoin = 'round';
    if (M.tool === 'water') {
      const d = Math.hypot(b.x - a.x, b.y - a.y), st = Math.max(0.6, size * 0.25);
      for (let t = 0; t <= d; t += st) {
        const x = a.x + (b.x - a.x) * t / (d || 1), y = a.y + (b.y - a.y) * t / (d || 1), r = size * (0.9 + Math.random() * 0.4);
        const g = dc.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, M.rgba(M.color, 0.09)); g.addColorStop(1, M.rgba(M.color, 0));
        dc.fillStyle = g; dc.beginPath(); dc.arc(x, y, r, 0, 7); dc.fill();
      }
      return;
    }
    if (M.tool === 'pen') {
      const dt = Math.max(1, b.t - a.t), v = Math.hypot(b.x - a.x, b.y - a.y) / dt * M.z;
      const tw = size * Math.min(1.5, Math.max(0.3, 1.5 - v * 0.9));
      M.lw = M.lw == null ? tw : M.lw * 0.7 + tw * 0.3;
      dc.strokeStyle = M.color; dc.lineWidth = M.lw;
    } else {
      dc.strokeStyle = M.tool === 'eraser' ? '#000' : M.color;
      dc.lineWidth = M.tool === 'eraser' ? size * 1.6 : size;
    }
    dc.beginPath(); dc.moveTo(a.x, a.y); dc.lineTo(b.x, b.y); dc.stroke();
  },

  pointer() {
    const M = Maker, vp = $('vp'), pts = new Map();
    let pinch = null, panLast = null, drawing = false, last = null;
    vp.addEventListener('pointerdown', e => {
      vp.setPointerCapture(e.pointerId); pts.set(e.pointerId, M.vpPos(e));
      if (pts.size === 2) {
        if (drawing && M.undo.length) M.put(M.undo.pop()); // iki parmak = çizim değil, yakınlaştırma
        drawing = false;
        const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: M.z, ps: M.ps }; return;
      }
      if (M.placing) { panLast = M.pos(e); return; }
      if (M.tool === 'hand') { panLast = M.vpPos(e); return; }
      M.snap(); drawing = true; M.lw = null; last = M.pos(e);
      M.seg(last, { x: last.x + 0.1, y: last.y + 0.1, t: last.t + 16 });
    });
    vp.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, M.vpPos(e));
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()], k = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d;
        if (M.placing) { M.ps = Math.min(3, Math.max(0.5, pinch.ps * k)); $('psz').value = Math.round(M.ps * 100); M.drawPhoto(); }
        else M.zoomAt(pinch.z * k, (a.x + b.x) / 2, (a.y + b.y) / 2);
        return;
      }
      if (M.placing && panLast) { const p = M.pos(e); M.px += p.x - panLast.x; M.py += p.y - panLast.y; panLast = p; M.drawPhoto(); return; }
      if (M.tool === 'hand' && panLast) { const p = M.vpPos(e); M.tx += p.x - panLast.x; M.ty += p.y - panLast.y; panLast = p; M.apply(); return; }
      if (!drawing) return;
      const p = M.pos(e); M.seg(last, p); last = p;
    });
    ['pointerup', 'pointercancel'].forEach(ev => vp.addEventListener(ev, e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; drawing = false; panLast = null; }));
    vp.addEventListener('wheel', e => { e.preventDefault(); const p = M.vpPos(e); M.zoomAt(M.z * (e.deltaY < 0 ? 1.15 : 0.87), p.x, p.y); }, { passive: false });
  },

  loadPhoto(e) {
    const M = Maker, f = e.target.files[0]; if (!f) return;
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      M.img = im; M.base = Math.max(M.W / im.width, M.H / im.height); M.px = 0; M.py = 0; M.ps = 1;
      $('psz').value = 100; M.placing = true; $('phBar').hidden = false;
      $('mkMsg').textContent = 'Kaydır, büyüt, sonra yerleştir'; M.drawPhoto();
    };
    im.src = u; e.target.value = '';
  },
  drawPhoto() {
    const M = Maker; M.pc.clearRect(0, 0, M.W, M.H); if (!M.img) return;
    const w = M.img.width * M.base * M.ps, h = M.img.height * M.base * M.ps;
    M.pc.drawImage(M.img, M.W / 2 - w / 2 + M.px, M.H / 2 - h / 2 + M.py, w, h);
  },
  endPlacing() { Maker.placing = false; $('phBar').hidden = true; },

  async save() {
    const M = Maker;
    const out = document.createElement('canvas'); out.width = M.W * M.R; out.height = M.H * M.R;
    const o = out.getContext('2d');
    o.fillStyle = '#FFFDF8'; o.fillRect(0, 0, out.width, out.height);
    o.drawImage(M.ph, 0, 0); o.drawImage(M.dr, 0, 0);
    const img = out.toDataURL('image/jpeg', 0.88);
    try {
      await StampDB.put(M.weekKey, img);
      Book.justAdded = M.weekKey;
      if (navigator.vibrate) navigator.vibrate(30);
      Book.open(M.weekKey);
    } catch (err) { $('mkMsg').textContent = 'Kaydedilemedi, tekrar dene'; }
  }
};

Notify.init();
Home.init();
Book.init();
Maker.init();
