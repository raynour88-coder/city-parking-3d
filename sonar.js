// 전후좌우 거리 센서: 차 둘레로 빛을 쏘듯 거리를 재서 가까운 쪽을 작은 그림과 소리로 알려준다
(function () {
  const FAR = { f: 1.5, b: 1.5, l: .9, r: .9 }, COL = ['', '#35d46a', '#ffc21a', '#ff3b2f'];
  // 차 기준 좌표에서 점(px,py)에서 (dx,dy)로 나아갈 때 회전 사각형까지의 거리
  function hit(px, py, dx, dy, o) {
    const c = o.c, s = o.s, x = px - o.x, y = py - o.y, X = x * c + y * s, Y = y * c - x * s, U = dx * c + dy * s, V = dy * c - dx * s; let a = 0, b = 9;
    for (const [p, d, h] of [[X, U, o.w], [Y, V, o.h]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) return 9; continue; } let t0 = (-h - p) / d, t1 = (h - p) / d; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) return 9; }
    return a;
  }
  // box {x, y, a, w 길이, h 폭}, side: 재는 쪽. 앞뒤는 왼쪽, 가운데, 오른쪽으로 나눈다
  function scan(box, obs, sides, out) {
    const c = Math.cos(box.a), s = Math.sin(box.a), L = box.w / 2, W = box.h / 2, near = [];
    for (const o of obs) { const dx = o.x - box.x, dy = o.y - box.y, r = Math.hypot(o.w, o.h) / 2 + Math.hypot(L, W) + 1.6; if (dx * dx + dy * dy > r * r) continue; const a = o.a - box.a; near.push({ x: dx * c + dy * s, y: dy * c - dx * s, c: Math.cos(a), s: Math.sin(a), w: o.w / 2, h: o.h / 2 }); }
    const ray = (k, x, y, dx, dy) => { for (const o of near) { const d = hit(x, y, dx, dy, o); if (d < out[k]) out[k] = d; } };
    for (const e of ['f', 'b']) if (sides.includes(e)) { const q = e === 'f' ? 1 : -1; for (let i = 0; i <= 8; i++) { const v = i / 4 - 1; ray(e + (v < -.4 ? 0 : v > .4 ? 2 : 1), q * L, v * W, q, 0); } for (const v of [-1, 1]) for (const t of [.35, .7, 1.05]) ray(e + (v < 0 ? 0 : 2), q * L, v * W, q * Math.cos(t), v * Math.sin(t)); }
    for (const e of ['l', 'r']) if (sides.includes(e)) { const q = e === 'l' ? -1 : 1, n = Math.ceil(box.w / .35); for (let i = 0; i <= n; i++) ray(e, -L + box.w * i / n, q * W, 0, q); }
  }
  function make(X) {
    const cv = X.canvas, x = cv.getContext('2d'); const rr = (a, b, w, h, r) => { x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }; let next = 0, last = '', still = 0; const NONE = () => ({ f0: 9, f1: 9, f2: 9, b0: 9, b1: 9, b2: 9, l: 9, r: 9 }); let D = NONE();
    const lv = (k, d) => { const m = FAR[k[0]]; return d > m ? 0 : d <= .3 ? 3 : d <= m * .5 ? 2 : 1; };
    function draw(L, big) {
      x.clearRect(0, 0, 132, 204); x.fillStyle = 'rgba(8,20,44,.55)'; x.beginPath(); rr(0, 0, 132, 204, 22); x.fill(); x.lineCap = 'round';
      const arc = (k, cx, cy, r0, a0, a1) => { const n = L[k]; for (let i = 0; i < 3; i++) { x.lineWidth = 7; x.strokeStyle = n && i >= 3 - n ? COL[n] : '#ffffff26'; x.beginPath(); x.arc(cx, cy, r0 + (2 - i) * 10, a0, a1); x.stroke(); } }, U = -Math.PI / 2, B = Math.PI / 2;
      [[-.95, -.36], [-.27, .27], [.36, .95]].forEach(([a, b], i) => { arc('f' + i, 66, 74, 34, U + a, U + b); arc('b' + i, 66, 102, 34, B - b, B - a); });
      const bar = (k, q) => { const n = L[k]; for (let i = 0; i < 3; i++) { x.lineWidth = 6; x.strokeStyle = n && i >= 3 - n ? COL[n] : '#ffffff26'; const u = 66 + q * (25 + (2 - i) * 9); x.beginPath(); x.moveTo(u, 74 + i * 0); x.lineTo(u, 102); x.stroke(); } }; bar('l', -1); bar('r', 1);
      x.fillStyle = '#e9eef6'; x.beginPath(); rr(51, 54, 30, 68, 9); x.fill(); x.fillStyle = '#26364f'; x.beginPath(); rr(55, 68, 22, 12, 3); x.fill(); x.beginPath(); rr(55, 106, 22, 7, 3); x.fill();
      if (big) { x.font = '700 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = 78; x.fillStyle = COL[big[0]]; x.beginPath(); rr(66 - w / 2, 168, w, 30, 9); x.fill(); x.fillStyle = big[0] === 3 ? '#fff' : '#111'; x.fillText(big[1], 66, 184); }
    }
    return {
      get D() { return D; },
      step(now, o) {                                       // o: null이면 끔 { box, tail, obs(), v, gear, sound }
        if (!o) { if (last) { last = ''; cv.hidden = true; } D = NONE(); return; }
        D = NONE(); const obs = o.obs(); if (o.tail) { scan(o.box, obs, 'flr', D); scan(o.tail, obs, 'blr', D); } else scan(o.box, obs, 'fblr', D);
        const L = {}; let top = 0, key = null; for (const k in D) { L[k] = lv(k, D[k]); if (L[k] > top || L[k] === top && top && D[k] < D[key]) { top = L[k]; key = k; } }
        const txt = key && (D[key] < .3 ? Math.round(D[key] * 100) + 'cm' : D[key].toFixed(1) + 'm'), s = top ? Object.values(L).join('') + txt : ''; if (s !== last) { last = s; cv.hidden = !s; if (s) { draw(L, [top, txt]); cv.setAttribute('aria-label', `${{ f: '앞', b: '뒤', l: '왼쪽', r: '오른쪽' }[key[0]]} ${txt}`); } }
        // 소리: 가는 쪽만 울린다. 서 있으면 조용하고, 후진 기어에서는 서 있어도 뒤쪽을 알린다
        if (Math.abs(o.v) > .08) still = now; if (!o.sound || now < next) return; const go = now - still < 900, at = e => Math.min(...Object.keys(D).filter(k => k[0] === e).map(k => D[k]));
        let d = 9, f = 0; if (o.gear < 0) { d = at('b'); f = 1000; } else if (o.gear > 0 && go) { d = at('f'); f = 1350; } const sd = Math.min(D.l, D.r); if (go && sd < .3 && sd < d) { d = sd; f = 800; }
        if (d < 1.5) { next = now + (d < .3 ? 110 : d < .75 ? 280 : 560); X.tone(f, .07, .1); }
      } };
  }
  window.SONAR = { make, scan, hit };
})();
