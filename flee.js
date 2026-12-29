// 도둑이 되어 도망치기: 내 차로 미로 골목(chase.js의 town)을 달아난다. 경찰차들은 길 그물에서 나까지 가장 가까운 길을 찾아 쫓고, 뒤쪽 미션에서는 한두 대가 내가 가는 갈림길을 앞질러 막는다
(function () {
  const T = THREE, H = Math.PI / 2, ang = a => Math.atan2(Math.sin(a), Math.cos(a)), lim = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  function make(X) {
    // g: 잡히는 정도 0~1, worst: 가장 위험했던 때, d: 가장 가까운 경찰차까지, spot: 지금 갈 곳
    const goal = { x: 0, y: 0, a: 0, l: 1, w: 1 }, F = { on: false, ph: '', t: 0, g: 0, worst: 0, d: 99, n: 0, cars: [], spot: null, goal };
    let m = null, D = null, G = null, wail = 0, hi = false, up = 1, ram = 0, near = null, places = [], late = false; const pool = {};
    const thug = X.add('hood', { top: '#1b1c20', bot: '#17181b' }), cop = X.add('suit', { top: '#1d3f78', bot: '#18243c' }); thug.on = cop.on = false;

    // 갈 곳: 돈 가방(노란 빛)과 아지트(초록 빛)
    const beam = new T.Group(), bm = new T.MeshBasicMaterial({ color: '#ffd12e', transparent: true, opacity: .32, depthWrite: false, side: T.DoubleSide, fog: false }), rm = new T.MeshBasicMaterial({ color: '#ffd12e', transparent: true, opacity: .85, depthWrite: false });
    beam.add(new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 26, 20, 1, true).translate(0, 13, 0), bm), new T.Mesh(new T.RingGeometry(2.1, 2.6, 36).rotateX(-H).translate(0, .09, 0), rm)); beam.visible = false; X.scene.add(beam);
    const bag = (() => {
      const { merge, box, cyl } = X.kit, L = [[new T.SphereGeometry(.62, 16, 12).scale(1, .95, .85).translate(0, .6, 0), '#b98a4e'], [cyl(.2, .34, 0, 1.24, 0, 14), '#b98a4e'], [cyl(.25, .08, 0, 1.16, 0, 14), '#6d4a22'], [cyl(.33, .05, 0, 0, 0, 20).rotateX(H).translate(0, .62, .53), '#f3e2b0']];
      for (const y of [.56, .68]) L.push([box(.42, .05, .04, 0, y, .57), '#2f7a3c']); for (const z of [-1, 1]) L.push([box(.05, .34, .04, z * .1, .62, .57), '#2f7a3c']);
      const g = new T.Mesh(merge(L), new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 })); g.castShadow = true; g.visible = false; X.scene.add(g); return g;
    })();

    // ── 길 ──
    let alive = null;                                      // 막다른 골목이 아닌 길. 돈 가방은 여기에만 놓는다
    const map = () => { G = X.land().net; if (D) return; D = CHASE.town(); alive = G.roads.map(() => true); for (let again = true; again;) { again = false; G.nodes.forEach(n => { const L = n.e.filter(([e]) => alive[e]); if (L.length === 1) { alive[L[0][0]] = false; again = true; } }); } };
    const pose = (e, d, s) => { const r = G.roads[e], u = lim(d > 0 ? s : r.L - s, 0, r.L), q = G.pose(r, u), a = d > 0 ? q.a : q.a + Math.PI, j = D.jams[e]; let o = r.w > 6 ? r.w / 4 : 0; if (j) o = -j[1] * d * 1.15 * ease(1.6 - Math.abs(u - j[0]) / 7); return [q.x - Math.sin(a) * o, q.y + Math.cos(a) * o, a]; };   // chase.js의 lane과 같다
    const at = (x, y) => { let b = null, bd = 1e9; G.roads.forEach((r, e) => { for (let i = 1; i < r.p.length; i++) { const p = r.p[i - 1], q = r.p[i], dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy || 1, u = lim(((x - p[0]) * dx + (y - p[1]) * dy) / l, 0, 1), k = Math.hypot(x - p[0] - dx * u, y - p[1] - dy * u); if (k < bd) { bd = k; b = { e, s: r.s[i - 1] + u * Math.sqrt(l), d: k }; } } }); return b; };
    // 목표까지 남은 거리와 다음 길. 갈림길이 110개뿐이라 그때그때 새로 센다
    function tree(to) {
      const N = G.nodes.length, dist = new Array(N).fill(1e9), via = new Array(N).fill(null), done = new Array(N).fill(false), r = G.roads[to.e]; dist[r.a] = to.s; dist[r.b] = r.L - to.s;
      for (; ;) { let n = -1; for (let i = 0; i < N; i++) if (!done[i] && dist[i] < 1e9 && (n < 0 || dist[i] < dist[n])) n = i; if (n < 0) break; done[n] = true; for (const [e, d] of G.nodes[n].e) { const q = G.roads[e], o = d > 0 ? q.b : q.a, c = dist[n] + q.L; if (c < dist[o]) { dist[o] = c; via[o] = [e, -d, n]; } } }
      return { to, dist, via };
    }
    // 지금 자리에서 목표까지 부드러운 선. 모퉁이마다 둥글게 돌고 돌 수 있는 빠르기를 적어 둔다
    function route(x, y, a, v, W, grip) {
      const c = at(x, y), r = G.roads[c.e], S = [], to = W.to, face = d => Math.cos(G.pose(r, c.s).a + (d > 0 ? 0 : Math.PI) - a) < -.2 ? 14 + v * 2 : 0;
      if (c.e === to.e) { const d = to.s > c.s ? 1 : -1; S.push([c.e, d, d > 0 ? c.s : r.L - c.s, d > 0 ? to.s : r.L - to.s]); }
      else {
        const f = r.L - c.s + W.dist[r.b] + face(1), b = c.s + W.dist[r.a] + face(-1), d = f < b ? 1 : -1; let n = d > 0 ? r.b : r.a; S.push([c.e, d, d > 0 ? c.s : r.L - c.s, r.L]);
        for (let k = 0; k < 7; k++) { const q = W.via[n]; if (!q) { const l = G.roads[to.e], z = l.a === n ? 1 : -1; S.push([to.e, z, 0, z > 0 ? to.s : l.L - to.s]); break; } S.push([q[0], q[1], 0, G.roads[q[0]].L]); n = q[2]; }
      }
      const P = [{ x, y }], put = q => { const p = P[P.length - 1]; if (Math.hypot(q[0] - p.x, q[1] - p.y) > .6) P.push({ x: q[0], y: q[1] }); };
      S.forEach(([e, d, s0, s1], i) => {
        const l = G.roads[e], R = Math.min(l.L * .4, l.w > 6 ? 8 : 6), end = i < S.length - 1 ? Math.min(s1, l.L - R) : s1, beg = i ? R : s0 + 4;
        if (i) { const p = P[P.length - 1], f = pose(e, d, beg), n = G.nodes[d > 0 ? l.a : l.b], o = P.length > 1 ? P[P.length - 2] : p, h = Math.atan2(p.y - o.y, p.x - o.x), z = Math.cos(h) * Math.sin(f[2]) - Math.sin(h) * Math.cos(f[2]), g = Math.abs(z) > .25 && P.length > 2 ? ((f[0] - p.x) * Math.sin(f[2]) - (f[1] - p.y) * Math.cos(f[2])) / z : -1, L = Math.hypot(f[0] - p.x, f[1] - p.y), cx = g > 0 && g < L * 1.5 ? p.x + Math.cos(h) * g : g < 0 && Math.abs(z) > .25 ? n.x : (p.x + f[0]) / 2, cy = g > 0 && g < L * 1.5 ? p.y + Math.sin(h) * g : g < 0 && Math.abs(z) > .25 ? n.y : (p.y + f[1]) / 2, x0 = p.x, y0 = p.y; for (let k = 1; k <= 7; k++) { const u = k / 7, w = 1 - u; put([w * w * x0 + 2 * w * u * cx + u * u * f[0], w * w * y0 + 2 * w * u * cy + u * u * f[1]]); } }
        for (let s = beg; s < end; s += 2.2) put(pose(e, d, s)); if (end > beg) put(pose(e, d, end));
      });
      let s = 0; P.forEach((p, i) => { if (i) s += Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y); p.s = s; });
      P.forEach((p, i) => { const o = P[Math.max(0, i - 2)], q = P[Math.min(P.length - 1, i + 2)], h = i && i < P.length - 1 ? Math.abs(ang(Math.atan2(q.y - p.y, q.x - p.x) - Math.atan2(p.y - o.y, p.x - o.x))) : 0, k = h / Math.max(1.5, (q.s - o.s) / 2); p.v = i > 2 && k > .02 ? Math.sqrt(grip / k) : 99; }); return P;
    }
    const clear = (x0, y0, x1, y1, w = 1.6) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), R = X.land(); for (let s = 0; s < l; s += 3) { const x = x0 + (x1 - x0) * s / l, y = y0 + (y1 - y0) * s / l; if (R.ground(x, y) === 2) return false; for (const o of R.obs(x, y)) if (o.kind !== 'edge' && X.push({ x, y, a, w: 3, h: w }, o)) return false; } return true; };

    // ── 경찰차 ──
    function car(t, i) { const L = pool[t] || (pool[t] = []); let c = L.find(q => !q.used); if (!c) { const M = X.car(t, { paint: '#f7f8fa' }), k = X.spec(t); X.scene.add(M.root); if (M.police) M.police(1); c = { type: t, m: M, k }; L.push(c); } c.used = true; return Object.assign(c, { i, v: 0, roll: 0, path: null, plan: 0, slow: 0, back: 0, stun: 0, hits: 0, far: 0, w: c.k.L, h: c.k.W, was: null }); }
    // 내 눈에 안 보이는 길에서 나를 보고 나타난다
    function appear(c, me, lo, hiD) {
      let best = null, bs = 1e9; for (let n = 0; n < 90; n++) { const e = Math.floor(Math.random() * G.roads.length), r = G.roads[e]; if (r.L < 24) continue; const d = Math.random() < .5 ? 1 : -1, q = pose(e, d, 8 + Math.random() * (r.L - 16)), l = Math.hypot(q[0] - me.x, q[1] - me.y); if (l < lo || F.cars.some(o => o !== c && Math.hypot(o.x - q[0], o.y - q[1]) < 14)) continue; const s = Math.max(0, l - hiD) + (Math.cos(Math.atan2(me.y - q[1], me.x - q[0]) - q[2]) < 0 ? 12 : 0) + (clear(me.x, me.y, q[0], q[1], .4) ? 60 : 0) + Math.random() * 10; if (s < bs) { bs = s; best = q; } }
      if (best) { c.x = best[0]; c.y = best[1]; c.a = best[2]; } c.v = 5; c.path = null; c.plan = c.slow = c.back = c.stun = c.hits = c.far = 0; c.was = null;
    }
    const from = k => { map(); const [e, d] = D.from[k]; return pose(e, d, 25); };
    function set(mm) {
      m = mm; for (const c of F.cars) { c.used = false; c.m.root.visible = false; } F.cars = []; F.on = !!m; F.ph = ''; F.g = F.worst = F.n = F.t = 0; F.d = 99; F.of = m ? m.bags || 0 : 0; F.spot = near = null; thug.on = cop.on = beam.visible = bag.visible = late = false; if (!m) return;
      map(); const k = X.mine(); up = 1 + (.6 * lim(k.grip, 6.4, 11.5) / 7.8 + .4 * lim(k.acc, 2.9, 9) / 4.4 - 1) * .75;   // 빠른 차를 고르면 경찰차도 그만큼 빨라진다
      const [e, d] = D.from[m.at], q = pose(e, d, 7), s = pose(e, d, 25); places = []; if (m.bags) { let seed = 77 + m.seed * 1301, p = s; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let n = 0; n <= m.bags; n++) { let b = null, bs = 1e9; for (let i = 0; i < 60; i++) { const e = Math.floor(rnd() * G.roads.length), r = G.roads[e]; if (r.L < 30 || !alive[e]) continue; const o = pose(e, 1, r.L * .5), l = Math.hypot(o[0] - p[0], o[1] - p[1]), w = Math.abs(l - 150) + places.reduce((v, z) => v + Math.max(0, 110 - Math.hypot(z[0] - o[0], z[1] - o[1])), 0); if (w < bs) { bs = w; b = o; } } places.push(b); p = b; } }
      const c = car(m.cops[0], 0); [c.x, c.y, c.a] = q; F.cars.push(c); show(); F.ph = 'go'; wail = 0;
      const M = { x: s[0], y: s[1] }; for (let i = 1; i < m.cops.length - (m.late || 0); i++) { const c = car(m.cops[i], i); F.cars.push(c); c.x = c.y = 1e5; appear(c, M, 50, 85); c.v = 0; }
    }
    function show() { F.spot = null; if (!m.bags) return; const p = places[F.n], home = F.n >= m.bags; F.spot = { x: p[0], y: p[1], home }; bm.color.set(home ? '#27e07a' : '#ffd12e'); rm.color.copy(bm.color); }

    const box = c => ({ x: c.x, y: c.y, a: c.a, w: c.k.L, h: c.k.W });
    function drive(c, dt, me, W, W2, traffic) {
      const dx = me.x - c.x, dy = me.y - c.y, d = Math.hypot(dx, dy), pv = Math.abs(me.v), grip = 9 * up; let want = m.top * up, tx, ty;
      if ((c.plan -= dt) <= 0) { c.plan = .3 + Math.random() * .12; c.see = d < 42 && clear(c.x, c.y, me.x, me.y); c.path = c.see ? null : route(c.x, c.y, c.a, Math.abs(c.v), c.i % 2 && c.i < 2 * (m.flank || 0) && d > 34 ? W2 : W, grip); c.p = 0; }
      if (d > 70) want *= 1.22; else if (d < 17) want = Math.min(want * 1.1, pv + 2.6);
      if (c.path) {
        const L = c.path, ld = 4 + Math.abs(c.v) * .42; while (c.p < L.length - 2 && Math.hypot(L[c.p + 1].x - c.x, L[c.p + 1].y - c.y) < Math.hypot(L[c.p].x - c.x, L[c.p].y - c.y)) c.p++; const s = L[c.p].s; let q = L[L.length - 1]; for (let i = c.p; i < L.length; i++) if (L[i].s >= s + ld) { q = L[i]; break; }
        for (let i = c.p; i < L.length && L[i].s < s + 40; i++) want = Math.min(want, Math.sqrt(L[i].v * L[i].v + 14 * Math.max(0, L[i].s - s - 1))); if (G.roads[at(c.x, c.y).e].w < 6) want *= .9; tx = q.x; ty = q.y;
      } else { const k = Math.min(.7, d / 30); tx = me.x + Math.cos(me.a) * me.v * k; ty = me.y + Math.sin(me.a) * me.v * k; }
      const al = ang(Math.atan2(ty - c.y, tx - c.x) - c.a), ld = Math.max(4, Math.hypot(tx - c.x, ty - c.y)); if (Math.abs(al) > 1) want = Math.min(want, 5.5); else if (!c.path && Math.abs(al) > .35) want = Math.min(want, 10);
      if (c.stun > 0) { c.stun -= dt; want = 0; }
      if (c.back > 0) { c.back -= dt; want = -5; }
      c.v += lim(want - c.v, -10 * dt, (c.v < 12 ? 6.2 : 4.2) * up * dt);
      const s = Math.abs(c.v), w = lim(s * 2 * Math.sin(lim(al, -H, H)) / ld * (Math.abs(al) > H ? 3 : 1), -Math.min(s / 4.9, grip * 1.1 / Math.max(1, s)), Math.min(s / 4.9, grip * 1.1 / Math.max(1, s))); c.a += w * dt; c.st = lim(w * 2.8 / Math.max(2, s), -.5, .5);
      const x0 = c.x, y0 = c.y; c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt; c.roll = (c.roll + c.v * dt) % 1e3;
      const R = X.land(); let hit = false; for (let n = 0; n < 2; n++) for (const o of R.obs(c.x, c.y)) { const h = X.push(box(c), o); if (!h) continue; hit = true; c.x += h[0] * h[2]; c.y += h[1] * h[2]; const g = -(Math.cos(c.a) * h[0] + Math.sin(c.a) * h[1]) * Math.sign(c.v); if (g > .02 && c.back <= 0) { const t = Math.sin(ang(Math.atan2(ty - c.y, tx - c.x) - Math.atan2(h[1], h[0]))) > 0 ? 1 : -1, r = ang(Math.atan2(h[0] * t, -h[1] * t) - c.a); if (Math.abs(r) < H) c.a += lim(r, -3 * dt, 3 * dt); c.v *= Math.exp(-2.2 * g * dt); } }
      if (R.ground(c.x + Math.cos(c.a) * 2 * Math.sign(c.v), c.y + Math.sin(c.a) * 2 * Math.sign(c.v)) === 2) { c.x = x0; c.y = y0; c.v *= -.3; hit = true; }
      for (const t of traffic) { if (Math.abs(t.x - c.x) + Math.abs(t.y - c.y) > 12) continue; const h = X.push(box(c), { x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W }); if (h) { t.x -= h[0] * h[2]; t.y -= h[1] * h[2]; t.v = Math.min(t.v, 1); c.v *= Math.exp(-.6 * dt); } }
      for (const o of F.cars) if (o !== c) { const h = X.push(box(c), box(o)); if (h) { c.x += h[0] * h[2] * .5; c.y += h[1] * h[2] * .5; o.x -= h[0] * h[2] * .5; o.y -= h[1] * h[2] * .5; if (h[0] * Math.cos(c.a) + h[1] * Math.sin(c.a) < -.4) c.v *= Math.exp(-3 * dt); } }
      // 끼었으면 뒤로 뺐다가 다시, 그래도 안 되거나 너무 뒤처지면 다른 길로 나타난다
      const moved = Math.hypot(c.x - x0, c.y - y0) / dt; c.slow = moved < 1.2 && d > 9 && c.stun <= 0 && c.back <= 0 ? c.slow + dt : Math.max(0, c.slow - dt * .5); if (c.slow > .9) { c.slow = 0; c.back = .9; c.hits++; } if (moved > 7) c.hits = Math.max(0, c.hits - dt * .4);
      c.far = d > 115 ? c.far + dt : 0; if ((c.hits > 2.5 || c.far > 3) && d > 38) appear(c, me, 48, 80);
    }
    // 도망에 성공하면 true, 붙잡히면 까닭
    function tick(dt, me, traffic, clock) {
      if (!m) return false; F.t += dt; ram -= dt; for (const c of F.cars) c.was = { x: c.x, y: c.y, a: c.a }; goal.x = me.x; goal.y = me.y; goal.a = me.a;
      near = null; F.d = 999; for (const c of F.cars) { const d = Math.hypot(c.x - me.x, c.y - me.y); if (d < F.d) { F.d = d; near = c; } }
      if (F.ph !== 'end' && (wail -= dt) <= 0) { wail = 1.1; hi = !hi; X.siren(hi, 1.16, lim(1.15 - F.d / 90, .12, 1)); }
      if (F.ph === 'go' && F.t > 2) { F.ph = 'run'; F.t = 0; X.toast(m.bags ? '도망치세요! 노란 빛의 돈 가방부터 챙기세요' : `도망치세요! ${m.hold}초만 버티면 돼요`, 3000); }
      if (F.ph === 'run') {
        const c = at(me.x, me.y), r = G.roads[c.e], W = tree(c), f = Math.cos(G.pose(r, c.s).a - me.a) * (me.v < -1 ? -1 : 1) > 0 ? 1 : -1, n = f > 0 ? r.b : r.a, W2 = F.cars.length > 1 ? tree({ e: c.e, s: f > 0 ? r.L : 0 }) : W;   // W2: 내가 가는 쪽 갈림길
        F.cars.forEach(c => drive(c, dt, me, W, W2, traffic)); if (F.cars.length < m.cops.length && F.t > (F.cars.length - (m.cops.length - (m.late || 0)) + 1) * 16) { const c = car(m.cops[F.cars.length], F.cars.length); c.x = c.y = 1e5; F.cars.push(c); appear(c, me, 50, 80); X.toast('경찰차가 한 대 더 왔어요!', 2200); X.tone(880, .25, .1, 'triangle'); }
        let k = 0; for (const c of F.cars) if (c.stun <= 0 && Math.hypot(c.x - me.x, c.y - me.y) < 7.6) k++; F.g = lim(F.g + dt * (k ? (1 + (k - 1) * .4) * (Math.abs(me.v) < 4 ? 1.7 : 1) / m.need : F.d > 16 ? -.2 : -.08), 0, 1); F.worst = Math.max(F.worst, F.g); F.k = k;
        if (k && F.g > .55 && !late) { late = true; X.toast('곧 붙잡혀요! 멈추지 말고 떼어 놓으세요', 1800); X.tone(720, .2, .1, 'triangle'); } if (F.g < .3) late = false;
        if (F.g >= 1) { F.ph = 'bust'; F.t = 0; X.toast('붙잡혔어요!', 2400); X.tone(200, .5, .14, 'sawtooth'); const l = me.a - H; Object.assign(thug, { x: me.x + Math.cos(l) * 1.5, y: me.y + Math.sin(l) * 1.5, a: me.a + Math.PI, on: false, sit: 0, wave: 0, amp: 0 }); Object.assign(cop, { x: near.x + Math.sin(near.a) * 1.5, y: near.y - Math.cos(near.a) * 1.5, a: near.a, on: false, sit: 0, wave: 0, amp: 0 }); return false; }
        if (F.spot && Math.hypot(F.spot.x - me.x, F.spot.y - me.y) < 4.6) { if (F.spot.home) { F.ph = 'end'; return true; } F.n++; show(); [988, 1319].forEach((f, i) => setTimeout(() => X.tone(f, .2, .1, 'sine'), i * 110)); X.toast(F.n >= m.bags ? '돈 가방을 다 챙겼어요! 초록 빛의 아지트로 가세요' : `돈 가방 ${F.n}/${m.bags}. 다음 노란 빛으로 가세요`, 2800); }
        if (m.hold && clock >= m.hold) { F.ph = 'end'; return true; }
      } else if (F.ph === 'bust') {
        for (const c of F.cars) { c.v *= Math.exp(-5 * dt); c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt; const h = X.push(box(c), { x: me.x, y: me.y, a: me.a, w: X.mine().L, h: X.mine().W }); if (h) { c.x += h[0] * h[2]; c.y += h[1] * h[2]; } }
        if (F.t > .7) {
          thug.on = cop.on = true; const l = me.a - H, r = X.mine().W / 2 + .55; thug.x = me.x + Math.cos(l) * r; thug.y = me.y + Math.sin(l) * r; const bx = thug.x - Math.cos(me.a) * 1.15, by = thug.y - Math.sin(me.a) * 1.15, dx = bx - cop.x, dy = by - cop.y, q = Math.hypot(dx, dy), go = q > .1; if (go) { const s = Math.min(q, 4.2 * dt); cop.x += dx / q * s; cop.y += dy / q * s; cop.a += ang(Math.atan2(dy, dx) - cop.a) * Math.min(1, 9 * dt); } else cop.a += ang(me.a - cop.a) * Math.min(1, 9 * dt);
          cop.run = .6; cop.amp += ((go ? 1 : 0) - cop.amp) * Math.min(1, 8 * dt); cop.ph += (go ? 9 : 0) * dt; thug.wave += (1 - thug.wave) * Math.min(1, 5 * dt);
        }
        if (F.t > 3.8) { F.ph = 'end'; return m.bags ? `경찰에게 붙잡혔어요. 돈 가방 ${F.n}/${m.bags}개를 챙겼습니다.` : `경찰에게 붙잡혔어요. ${Math.floor(clock)}초 동안 버텼습니다.`; }
      }
      return false;
    }
    // 경찰차와 부딪히면 서로 밀려난다. 세게 들이받으면 그 경찰차가 잠깐 멈칫한다
    function touch(body, P) {
      if (!m || F.ph === 'bust' || F.ph === 'end') return; for (const c of F.cars) {
        const h = X.push(body, box(c)); if (!h) continue; P.x += h[0] * h[2] * .5; P.y += h[1] * h[2] * .5; c.x -= h[0] * h[2] * .5; c.y -= h[1] * h[2] * .5;
        const into = -(Math.cos(P.a) * h[0] + Math.sin(P.a) * h[1]) * P.v, his = (Math.cos(c.a) * h[0] + Math.sin(c.a) * h[1]) * c.v; if (his > 0) c.v *= .97; if (into > 0) P.v *= .985;
        if (ram < 0 && F.ph === 'run' && Math.max(into, his) > 3) { ram = .9; X.jolt(); if (into > 6 && into > his) { c.stun = 2; c.v *= -.3; P.v *= .85; } else { c.v *= .6; F.g = Math.min(1, F.g + .04); } }
      }
    }
    function draw(al, now, night) {
      if (!m) return; for (const c of F.cars) {
        const w = c.was, j = !w || Math.hypot(c.x - w.x, c.y - w.y) > 2, x = j ? c.x : w.x + (c.x - w.x) * al, y = j ? c.y : w.y + (c.y - w.y) * al, a = j ? c.a : w.a + ang(c.a - w.a) * al; c.m.root.visible = c.x < 9e4; c.m.root.position.set(x, 0, y); c.m.root.rotation.y = -a;
        c.m.wheels.forEach((q, i) => { if (i < 2) q.rotation.y = -(c.st || 0); q.children[0].rotation.z = -c.roll / q.userData.r; }); c.m.head.emissiveIntensity = night ? 2 : 0; c.m.tail.emissiveIntensity = F.ph === 'bust' || c.v < 1 ? 2.2 : night ? 1 : .1; if (c.m.police) c.m.police.flash(true, now + c.i * 230);
      }
      const s = F.ph !== 'bust' && F.ph !== 'end' && F.spot; beam.visible = !!s; bag.visible = !!s && !s.home; if (s) { beam.position.set(s.x, 0, s.y); bm.opacity = .28 + Math.sin(now / 260) * .07; bag.position.set(s.x, .5 + Math.sin(now / 300) * .12, s.y); bag.rotation.y = now / 700; bag.scale.setScalar(1.25); }
    }
    return Object.assign(F, { from, set, tick, touch, draw, busy: () => F.on && F.ph === 'bust', tree, route, at });
  }
  window.FLEE = { make };
})();
