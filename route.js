// 버스 미션의 승객: 정류장에서 기다리다 앞문으로 타고, 내릴 곳에서 가운데 문과 뒷문으로 내린다
(function () {
  const KIND = ['uni', 'grandma', 'suit', 'phone', 'mom', 'boy', 'hiker', 'office', 'curly', 'uncle'], DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  function make(X) {
    const crew = KIND.map(k => { const p = X.add(k); p.on = false; return p; }); let L = [], stops = [], leg = 0, on = false, serve = 0, open = 0, t = 0;
    // 정류장 기준 자리: u는 달리는 방향, v는 인도 쪽
    const spot = (s, u, v) => { const b = STREET.BUS[s]; return [b.x + DX[b.h] * u - DY[b.h] * v, b.y + DY[b.h] * u + DX[b.h] * v]; };
    // 문 앞. 0 앞문, 1 가운데 문, 2 뒤칸 문
    const door = (n, out = .45) => { const b = X.body(), G = X.gate(), [q, u] = G ? [b, G[Math.min(n, 1)]] : n < 2 ? [b, [4.12, -.15][n]] : [X.tail(), 1.8], r = q.h / 2 + out; return [q.x + Math.cos(q.a) * u - Math.sin(q.a) * r, q.y + Math.sin(q.a) * u + Math.cos(q.a) * r]; };
    function set(m) {
      on = !!m; serve = open = leg = 0; crew.forEach(p => { p.on = false; p.h = p.wave = p.amp = 0; }); L = []; X.still(!on); if (!on) return; stops = m.stops; const n = {};
      L = m.trips.map(([a, b], i) => { const k = n[a] = (n[a] || 0) + 1, p = crew[i], [x, y] = spot(stops[a], 2.9 - k * .95, -1.35 + (k % 2) * .35); Object.assign(p, { x, y, a: STREET.BUS[stops[a]].a - Math.PI / 2, on: true }); return { p, a, b, mode: 'wait', w: [], d: 0 }; });
    }
    function arrive(k) {                                   // 문을 열고, 내릴 사람이 먼저 내린 뒤 탈 사람이 탄다
      leg = k; serve = 1; t = 0; X.hiss(); let i = 0; const s = stops[k];
      for (const o of L) if (o.b === k && o.mode === 'in') { o.mode = 'off'; o.n = X.gate() ? 1 : 1 + i % 2; o.d = .8 + i * (X.gate() ? .7 : .35); o.w = [spot(s, -4.2 - i * .5 - (o.n > 1 ? 5 : 0), -1.2), spot(s, -6.5 - i * 1.1 - (o.n > 1 ? 4 : 0), .2 + (i % 3) * .5)]; i++; }
      let j = 0; for (const o of L) if (o.a === k && o.mode === 'wait') { o.mode = 'on'; o.d = .9 + (i ? .9 : 0) + j * .7; o.w = null; j++; }
    }
    function tick(dt) {                                    // 다 타고 내려 문이 닫히면 true
      if (!on) return false; t += dt; let left = 0; const b = X.body();
      for (const o of L) {
        const p = o.p; let go = 0; if (!p.on && o.mode !== 'off') continue;
        if (o.mode === 'on' || o.mode === 'off') {
          left += o.mode === 'on' || !p.on ? 1 : 0;
          if (serve && t > o.d) {
            if (o.mode === 'off' && !p.on) { [p.x, p.y] = door(o.n, -.3); p.h = .3; p.on = true; o.w.unshift(door(o.n, .55)); }
            if (o.mode === 'on' && !o.w) o.w = [door(0, .5), door(0, -.35)];
            const w = o.w[0], dx = w[0] - p.x, dy = w[1] - p.y, d = Math.hypot(dx, dy);
            if (d < .06) { o.w.shift(); if (!o.w.length) { if (o.mode === 'on') { o.mode = 'in'; p.on = false; p.h = 0; X.beep(); } else o.mode = 'bye'; } }
            else { go = 1; const s = Math.min(d, 1.6 * dt), a = Math.atan2(dy, dx); p.x += dx / d * s; p.y += dy / d * s; p.a += Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a)) * Math.min(1, 10 * dt); }
            const lift = o.mode === 'on' ? o.w && o.w.length === 1 : o.mode === 'off' && o.w.length === 3; p.h += ((lift ? .3 : 0) - p.h) * Math.min(1, 9 * dt); if (o.mode === 'off' && o.w.length > 2) left++;
          }
        } else if (o.mode === 'wait' && Math.hypot(b.x - p.x, b.y - p.y) < 40) { const a = Math.atan2(b.y - p.y, b.x - p.x); p.a += Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a)) * Math.min(1, 3 * dt); }
        p.amp += ((go ? 1 : 0) - p.amp) * Math.min(1, 8 * dt); p.ph += (go ? 7.4 : 0) * dt; const wv = o.mode === 'wait' && o.a >= leg && Math.hypot(b.x - p.x, b.y - p.y) < 28 && L.find(q => q.a === o.a) === o ? 1 : 0; p.wave += (wv - p.wave) * Math.min(1, 7 * dt); if (wv) p.ph += 6.5 * dt;
      }
      const want = serve && (left || t < .9) ? 1 : 0; if (serve && !want && open > .99) X.hiss(); open += Math.max(-1.5 * dt, Math.min(1.5 * dt, want - open)); X.doors(open * open * (3 - 2 * open));
      if (serve && !left && t > 1 && open < .01) { serve = 0; return true; } return false;
    }
    return { set, arrive, tick, on: () => on, busy: () => on && !!serve, count: () => L.filter(o => o.mode === 'in' || o.mode === 'off' && !o.p.on).length, list: () => L };
  }
  window.ROUTE = { make };
})();
