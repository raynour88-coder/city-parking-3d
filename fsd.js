// FSD(스스로 운전): 켜면 길을 따라 신호와 다른 차를 보며 스스로 달린다. 핸들, 브레이크, 기어에 손이 닿으면 바로 넘겨준다
// 앞바퀴 가운데(F)가 길 선을 따라가고, 길이 아닌 곳(주차장)에서는 후진까지 넣어 길을 찾아 차로로 나간다
(function () {
  const T = THREE, { push } = RULES, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HP = Math.PI / 2;
  // 운전 방식. v 제한 속도의 배수, a 엑셀, b 멈추는 세기, lat 굽은 길에서 버티는 힘, gap 앞차와의 거리, pass 앞지르기
  const MODES = [{ n: '초보', v: .62, a: 1.4, b: 1.3, lat: 1.3, gap: 4.6, hw: 1 }, { n: '평범', v: 1, a: 2.3, b: 1.8, lat: 2.1, gap: 2.7, hw: .5 }, { n: '과속', v: 1.55, a: 4, b: 3.2, lat: 3.8, gap: 2.4, hw: .6, pass: 1 }, { n: '초과속', v: 2.45, a: 6.2, b: 5, lat: 5.8, gap: 2.2, hw: .6, pass: 1 }];
  function make(X) {
    // mode: '' 꺼짐, 'halt' 멈추는 중, 'plan' 길 찾는 중, 'leg' 차로로 나가는 중, 'lane' 차로 주행
    const F = { on: false, mode: '', gas: 0, brk: 0, text: '', stat: { plans: 0, fails: 0 } }; let k, W = [], iw = 0, route = [], legs = [], plan = null, slow = 9, see = null, seeN = 0, stuck = 0, wait = 0, creep = 0, lx = 0, ly = 0, land = null, says = '', turnTo = 0, tries = 0, boost = 0, still = 0, M = MODES[1], ov = 0, ovT = 0, lead = null, ovN = 0, nudge = 0, hold = null, slip = 1;
    const wb = () => k.wb || k.base, over = () => (k.L - k.base) / 2, nose = P => ({ x: P.x + Math.cos(P.a) * wb(), y: P.y + Math.sin(P.a) * wb() });

    // ── 도시의 길: 교차로 사이 차로와 교차로 안의 회전 ──
    const S = STREET.way, CITY = 12.2;
    const cityLanes = () => { const o = []; for (const q of STREET.seat) for (const h of q.ap) { const [x, y] = S.begin(q.i, q.j, h); o.push({ r: [q.i, q.j, h], x, y, a: h * HP, L: S.RUN, at: s => [x + S.DX[h] * s, y + S.DY[h] * s, h * HP] }); } return o; };
    const cityOut = ([i, j, h]) => [0, 1, -1].map(d => { const n = (h + d + 4) % 4; return [d, [i + S.DX[n], j + S.DY[n], n]]; }).filter(e => S.N(e[1][0], e[1][1]));
    // 뒤에 단 탱크: 앞바퀴 자리만 주면 앞차 뒷바퀴와 탱크 바퀴가 차례로 따라온다
    const tow = (S, x, y) => { S.a = Math.atan2(y - S.y, x - S.x); S.x = x - Math.cos(S.a) * k.base; S.y = y - Math.sin(S.a) * k.base; S.t = Math.atan2(S.y - S.v, S.x - S.u); S.u = S.x - Math.cos(S.t) * k.tr.D; S.v = S.y - Math.sin(S.t) * k.tr.D; return S; },
      hitch = (x, y, a, t = a) => ({ x, y, a, t, u: x - Math.cos(t) * k.tr.D, v: y - Math.sin(t) * k.tr.D }), tail = (x, y, t) => ({ x: x + Math.cos(t) * k.tr.c, y: y + Math.sin(t) * k.tr.c, a: t, w: k.tr.L, h: k.tr.W });
    // 긴 차는 굽은 곳에서 뒤가 안쪽으로 파고드니, 그만큼 바깥으로 크게 돈다
    function swing(o) {
      if (!k || !k.tr || o.length < 12) return o; const N = o.length, th = i => { const a = o[Math.max(0, i - 2)], b = o[Math.min(N - 1, i + 2)]; return Math.atan2(b.y - a.y, b.x - a.x); }, A = o.map((_, i) => th(i)); let off = new Float32Array(N);
      for (let g = 0; g < 2; g++) {
        const a0 = A[0], S = hitch(o[0].x - Math.cos(a0) * k.base, o[0].y - Math.sin(a0) * k.base, a0), dev = new Float32Array(N); let j = 0;
        for (let i = 1; i < N; i++) { tow(S, o[i].x - Math.sin(A[i]) * off[i], o[i].y + Math.cos(A[i]) * off[i]); while (j < i && Math.hypot(o[j + 1].x - S.u, o[j + 1].y - S.v) <= Math.hypot(o[j].x - S.u, o[j].y - S.v)) j++; dev[j] = -(S.u - o[j].x) * Math.sin(A[j]) + (S.v - o[j].y) * Math.cos(A[j]); }
        for (let i = 0; i < N; i++) off[i] = clamp(off[i] - dev[i] * .6, -1.7, 1.7); for (let q = 0; q < 14; q++) { const c = off.slice(); for (let i = 1; i < N - 1; i++) off[i] = (c[i - 1] + c[i] * 2 + c[i + 1]) / 4; }
      } for (let i = 0; i < N; i++) { o[i].x -= Math.sin(A[i]) * off[i]; o[i].y += Math.cos(A[i]) * off[i]; } return o;
    }
    function cityWay() {
      const o = []; route.forEach((q, n) => {
        const [i, j, h] = q.r, [x, y] = S.begin(i, j, h), end = { gate: t => STREET.light(S.at(i, j), h, X.now() + t), n };
        for (let s = 0; s <= S.RUN; s += .8) o.push({ x: x + S.DX[h] * s, y: y + S.DY[h] * s, v: CITY, n }); Object.assign(o[o.length - 1], { x: x + S.DX[h] * S.RUN, y: y + S.DY[h] * S.RUN }, end);
        if (q.d === undefined) return; const cx = x + S.DX[h] * S.RUN, cy = y + S.DY[h] * S.RUN, L = S.tLen(q.d), v = CITY, e = q.d ? (q.d === 1 ? 4.1 : 5.2) * Math.sqrt(M.lat / 2.1) : 99; for (let s = .6; s < L - .3; s += .6) { const p = S.curve(cx, cy, h * HP, S.TURN[q.d], s); o.push({ x: p.x, y: p.y, v, e, n, in: 1 }); }
      }); return swing(o);
    }

    // ── 강동동의 길: 넓은 길만 골라 서로 오갈 수 있는 묶음 안에서 달린다 ──
    const nets = new Map();
    function core(R) {
      if (nets.has(R)) return nets.get(R); const { roads, nodes } = R.net, ok = r => r.w >= 6 && r.c >= 1 && r.L > 1, id = (e, d) => e * 2 + (d > 0 ? 1 : 0), N = roads.length * 2, use = new Uint8Array(N);
      roads.forEach((r, i) => { if (ok(r)) { use[id(i, 1)] = 1; if (!r.ow) use[id(i, -1)] = 1; } });
      const out = q => { const e = q >> 1, d = q & 1 ? 1 : -1, r = roads[e], n = nodes[d > 0 ? r.b : r.a]; return n.e.filter(([i, z]) => i !== e && use[id(i, z)]).map(([i, z]) => id(i, z)); };
      const next = Array.from({ length: N }, (_, q) => use[q] ? out(q) : []), prev = Array.from({ length: N }, () => []); next.forEach((L, q) => L.forEach(t => prev[t].push(q)));
      // 어디서든 어디로든 갈 수 있는 가장 큰 묶음 (막다른 길은 빠진다)
      const reach = (s, G) => { const m = new Uint8Array(N), Q = [s]; m[s] = 1; while (Q.length) for (const t of G[Q.pop()]) if (!m[t]) { m[t] = 1; Q.push(t); } return m; }; let best = null, bl = 0; const done = new Uint8Array(N);
      for (let q = 0; q < N; q++) if (use[q] && !done[q]) { const a = reach(q, next), b = reach(q, prev), m = new Uint8Array(N); let l = 0; for (let t = 0; t < N; t++) if (a[t] && b[t]) { m[t] = done[t] = 1; l += roads[t >> 1].L; } done[q] = 1; if (l > bl) { bl = l; best = m; } }
      // 묶음 밖(막다른 길, 흙길)에서는 묶음까지 가장 가까운 쪽으로 간다
      roads.forEach((r, i) => { if (r.w >= 5 && r.L > 1) { use[id(i, 1)] = 1; if (!r.ow) use[id(i, -1)] = 1; } }); const way = new Int32Array(N).fill(-1), all = Array.from({ length: N }, () => []); for (let q = 0; q < N; q++) if (use[q]) for (const t of out(q)) all[t].push(q);
      { const Q = []; for (let q = 0; q < N; q++) if (best[q]) { way[q] = q; Q.push(q); } for (let i = 0; i < Q.length; i++) for (const p of all[Q[i]]) if (way[p] < 0) { way[p] = Q[i]; Q.push(p); } }
      const lanes = []; for (let q = 0; q < N; q++) if (way[q] >= 0) { const e = q >> 1, d = q & 1 ? 1 : -1, r = roads[e]; lanes.push({ r: [e, d], L: r.L, at: s => { const p = R.net.pose(r, d > 0 ? s : r.L - s), a = d > 0 ? p.a : p.a + Math.PI, o = r.ow ? 0 : r.w / 4; return [p.x - Math.sin(a) * o, p.y + Math.cos(a) * o, a]; } }); }
      const c = { R, next: next.map((L, q) => best[q] ? L.filter(t => best[t]) : way[q] >= 0 ? [way[q]] : []), lanes, bad: new Map(), seen: new Map(), km: bl / 1000 }; nets.set(R, c); return c;
    }
    const laneLine = (R, [e, d]) => { const r = R.net.roads[e], o = r.ow ? 0 : r.w / 4, p = d > 0 ? r.p : [...r.p].reverse(), q = []; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(p.length - 1, i + 1)], u = i ? Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.atan2(c[1] - b[1], c[0] - b[0]), v = i < p.length - 1 ? Math.atan2(c[1] - b[1], c[0] - b[0]) : u, m = u + wrap(v - u) / 2, l = o / Math.max(.5, Math.cos(wrap(v - u) / 2)); q.push([b[0] - Math.sin(m) * l, b[1] + Math.cos(m) * l]); } return q; };
    const fill = (L, step) => { const o = [L[0]]; let rest = step; for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = rest; for (; s <= l; s += step) o.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); rest = s - l; } return o; };
    // 앞뒤를 잘라 낸 선
    const trim = (L, a, b) => { const cut = (L, t) => { L = [...L]; while (L.length > 1 && t > 0) { const l = Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1]); if (l > t) { L[0] = [L[0][0] + (L[1][0] - L[0][0]) * t / l, L[0][1] + (L[1][1] - L[0][1]) * t / l]; break; } if (L.length === 2) break; t -= l; L.shift(); } return L; }; return cut(cut(L, a).reverse(), b).reverse(); };
    const head = (L, end) => end ? Math.atan2(L[L.length - 1][1] - L[L.length - 2][1], L[L.length - 1][0] - L[L.length - 2][0]) : Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0]);
    function landWay(rs) {
      const R = land, line = rs.map(r => laneLine(R, r)), o = [], cap = i => { const r = R.net.roads[rs[i][0]]; return r.c >= 6 ? 16 : r.c === 5 ? 13.5 : r.c > 2 ? 11 : r.c ? 8.4 : 6.5; }, bend = i => wrap(head(line[i + 1], 0) - head(line[i], 1)), need = i => { const b = Math.abs(bend(i)); return Math.min(b > .5 ? 7.5 : 4, R.net.roads[rs[i][0]].L * .46, R.net.roads[rs[i + 1][0]].L * .46); };
      for (let i = 0; i < rs.length; i++) {
        const a = i ? need(i - 1) : 0, b = i < rs.length - 1 ? need(i) : 0, q = trim(line[i], a, b); for (const p of fill(q, .8)) o.push({ x: p[0], y: p[1], v: cap(i), n: i });
        if (i < rs.length - 1) { const A = q[q.length - 1], E = trim(line[i + 1], b, 0)[0], u = head(q, 1), w = head(line[i + 1], 0), l = Math.hypot(E[0] - A[0], E[1] - A[1]), c = l * (Math.abs(bend(i)) > .5 ? .42 : .36), B = [A[0] + Math.cos(u) * c, A[1] + Math.sin(u) * c], C = [E[0] - Math.cos(w) * c, E[1] - Math.sin(w) * c], m = Math.max(2, Math.ceil(l / .7)); for (let j = 1; j < m; j++) { const t = j / m, z = 1 - t; o.push({ x: z ** 3 * A[0] + 3 * z * z * t * B[0] + 3 * z * t * t * C[0] + t ** 3 * E[0], y: z ** 3 * A[1] + 3 * z * z * t * B[1] + 3 * z * t * t * C[1] + t ** 3 * E[1], v: cap(i), n: i, in: 1 }); } }
      }
      // 짧은 길이 이어지는 곳의 각을 둥글린다
      for (let g = 0; g < 6; g++) for (let i = 1; i < o.length - 1; i++) { o[i].x += (o[i - 1].x + o[i + 1].x - 2 * o[i].x) * .25; o[i].y += (o[i - 1].y + o[i + 1].y - 2 * o[i].y) * .25; }
      return swing(o);
    }
    const obsNear = (x, y) => land ? land.obs(x, y) : RULES.OBS, wet = (x, y) => { const g = land.ground(x, y); return g === 0 || g === 2; };
    // 이 선대로 몰면 건물이나 물에 닿는지 미리 굴려 본다. 처음부터 닿아 있던 것은 뺀다
    function fits(w, from) {
      if (!w.length || w.length < 4) return true; let i = Math.max(0, from), a = Math.atan2(w[Math.min(w.length - 1, i + 1)].y - w[i].y, w[Math.min(w.length - 1, i + 1)].x - w[i].x), x = w[i].x, y = w[i].y, L = null, ox = 1e9, oy = 0; const S = k.tr && hitch(x - Math.cos(a) * k.base, y - Math.sin(a) * k.base, a);
      for (let n = 0; n < 400 && i < w.length - 5; n++) {
        while (i < w.length - 2 && Math.hypot(w[i + 1].x - x, w[i + 1].y - y) < Math.hypot(w[i].x - x, w[i].y - y)) i++; const t = w[Math.min(w.length - 1, i + 3)], d = clamp(wrap(Math.atan2(t.y - y, t.x - x) - a), -.6, .6); x += Math.cos(a + d) * .5; y += Math.sin(a + d) * .5; a += Math.sin(d) * .5 / wb();
        const cx = x - Math.cos(a) * k.base / 2, cy = y - Math.sin(a) * k.base / 2; if (Math.hypot(x - ox, y - oy) > 12) { L = obsNear(x, y); ox = x; oy = y; } const b = { x: cx, y: cy, a, w: k.L + .2, h: k.W + .25 }; for (const o of L) if (push(b, o)) return false; if (S) { tow(S, x, y); const t = tail(S.x, S.y, S.t); for (const o of obsNear(t.x, t.y)) if (push(t, o)) return false; }
        for (const u of [-1, 1]) for (const v of [-1, 1]) if (wet(cx + Math.cos(a) * u * k.L / 2 - Math.sin(a) * v * k.W / 2, cy + Math.sin(a) * u * k.L / 2 + Math.cos(a) * v * k.W / 2)) return false;
      } return true;
    }
    function landNext(r, ask) {
      const C = core(land), R = land.net, me = r[0] * 2 + (r[1] > 0 ? 1 : 0), u = head(laneLine(land, r), 1);
      let L = C.next[me].map(q => { const t = [q >> 1, q & 1 ? 1 : -1], b = wrap(head(laneLine(land, t), 0) - u), key = me + ':' + q + ':' + k.L; if (!C.bad.has(key)) C.bad.set(key, !fits(landWay([r, t]), Math.max(0, landWay([r]).length - 24))); const rd = R.roads[t[0]]; return { t, b, bad: C.bad.get(key), p: (C.bad.get(key) ? 1e-4 : 1) * (Math.abs(b) < .5 ? 2.4 : Math.abs(b) > 2.2 ? .05 : 1) * (rd.c >= 5 ? 1.6 : rd.c > 2 ? 1 : .35) / (1 + 2 * (C.seen.get(q) || 0)) }; });
      if (ask) { const M = L.filter(e => !e.bad && e.b * ask > .45 && Math.abs(e.b) < 2.4); if (!M.length) return null; L = M; } if (!L.length) return null;
      let z = Math.random() * L.reduce((s, e) => s + e.p, 0); const e = L.find(e => (z -= e.p) <= 0) || L[0]; return { r: e.t, b: e.b };
    }

    // ── 갈 길을 이어 붙이고 거리와 속도를 매긴다 ──
    function extend() {
      const far = () => { let l = 0; if (land) { route.forEach((q, i) => { if (i) l += land.net.roads[q.r[0]].L; }); } else l = route.length * 90; return l; };
      while (far() < (land ? 90 + 110 * M.v : 270) && route.length < 40) {
        const q = route[route.length - 1];
        if (!land) { const L = cityOut(q.r), w = L.map(e => e[0] ? 1 : 1.7); let z = Math.random() * w.reduce((a, b) => a + b, 0); const e = L[w.findIndex(v => (z -= v) <= 0)] || L[0]; q.d = e[0]; route.push({ r: e[1] }); }
        else { const e = landNext(q.r); if (!e) break; q.d = Math.abs(e.b) > .5 ? Math.sign(e.b) : 0; const id = e.r[0] * 2 + (e.r[1] > 0 ? 1 : 0), C = core(land); C.seen.set(id, (C.seen.get(id) || 0) + 1); route.push({ r: e.r }); }
      }
      weave();
    }
    function weave(P) {
      W = land ? landWay(route.map(q => q.r)) : cityWay(); let s = 0; W.forEach((p, i) => { if (i) s += Math.hypot(p.x - W[i - 1].x, p.y - W[i - 1].y); p.s = s; });
      for (let i = 4; i < W.length - 4; i++) { const a = W[i - 4], b = W[i], c = W[i + 4], t = Math.abs(wrap(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x))) / ((c.s - a.s) / 2 || 1); if (land) b.e = Math.max(2.6, Math.sqrt(M.lat / Math.max(t, 1e-4))); } for (const p of W) p.v = Math.min(p.v * M.v, k.max * .95);
      const Q = P || X.car(), f = nose(Q); let b = 1e9; iw = 0; W.forEach((p, i) => { const d = Math.hypot(p.x - f.x, p.y - f.y) + p.n * .02; if (d < b && p.n < 2) { b = d; iw = i; } });
    }
    // 지금 서 있는 차로. 방향이 맞고 가까워야 한다
    const lanes = () => land ? core(land).lanes : cityLanes();
    function onLane(P, far = 1, turn = .45) {
      const f = nose(P); let b = null, bd = far; for (const l of lanes()) { const g = l.at(l.L / 2); if (Math.hypot(g[0] - f.x, g[1] - f.y) > l.L / 2 + 8) continue; for (let s = 0; s < l.L - (land ? 1 : over() + .5); s += 1) { const q = l.at(s), dx = f.x - q[0], dy = f.y - q[1], u = dx * Math.cos(q[2]) + dy * Math.sin(q[2]), d = Math.abs(-dx * Math.sin(q[2]) + dy * Math.cos(q[2])); if (Math.abs(u) > .8 || d >= bd || Math.abs(wrap(P.a - q[2])) > turn) continue; bd = d; b = l; } } return b;
    }
    function enter(l) { ov = ovT = 0; lead = null; route = [{ r: l.r }]; extend(); F.mode = 'lane'; stuck = 0; tries = 0; see = null; }

    // ── 차로까지 가는 길 찾기. 앞으로도 뒤로도 가 보며 벽과 세워 둔 차를 피한다 ──
    const RAD = 46, CELL = .5, G = RAD * 2 / CELL | 0;
    function startPlan(P) {
      const x0 = P.x - RAD, y0 = P.y - RAD, D = new Float32Array(G * G).fill(9), H = new Float32Array(G * G).fill(1e9), at = (x, y) => { const i = (x - x0) / CELL | 0, j = (y - y0) / CELL | 0; return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; }, list = [], seen = new Set();
      const src = []; if (land) for (let i = -RAD; i <= RAD; i += 14) for (let j = -RAD; j <= RAD; j += 14) src.push(...land.obs(P.x + i, P.y + j)); else src.push(...RULES.OBS);
      for (const t of X.cars()) if (t.v < .6 && (tries > 0 || !land)) src.push({ x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W, car: 1 });
      const grid = Array.from({ length: 24 * 24 }, () => []), big = RAD * 2 / 24; for (const o of src) {
        if (seen.has(o)) continue; seen.add(o); const r = Math.hypot(o.w, o.h) / 2; if (Math.abs(o.x - P.x) > RAD + r || Math.abs(o.y - P.y) > RAD + r || o.tall && o.bot > 3) continue; list.push(o); const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), ex = Math.abs(c) * o.w / 2 + Math.abs(s) * o.h / 2 + 3, ey = Math.abs(s) * o.w / 2 + Math.abs(c) * o.h / 2 + 3;
        for (let i = Math.max(0, Math.floor((o.x - ex - x0) / big)); i <= Math.min(23, Math.floor((o.x + ex - x0) / big)); i++) for (let j = Math.max(0, Math.floor((o.y - ey - y0) / big)); j <= Math.min(23, Math.floor((o.y + ey - y0) / big)); j++) grid[j * 24 + i].push(o);
        for (let i = Math.max(0, Math.floor((o.x - ex - x0) / CELL)); i <= Math.min(G - 1, Math.floor((o.x + ex - x0) / CELL)); i++) for (let j = Math.max(0, Math.floor((o.y - ey - y0) / CELL)); j <= Math.min(G - 1, Math.floor((o.y + ey - y0) / CELL)); j++) { const dx = x0 + (i + .5) * CELL - o.x, dy = y0 + (j + .5) * CELL - o.y, d = Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - o.w / 2), Math.max(0, Math.abs(-dx * s + dy * c) - o.h / 2)); if (d < D[j * G + i]) D[j * G + i] = d; }
      }
      const R = Math.hypot(k.L, k.W) / 2 + .15, bad = (x, y, a, m = .3) => { const cx = x + Math.cos(a) * k.base / 2, cy = y + Math.sin(a) * k.base / 2, q = at(cx, cy); if (q < 0) return true; if (land) for (const u of [-1, 0, 1]) for (const v of [-1, 1]) if (wet(cx + Math.cos(a) * u * k.L / 2 - Math.sin(a) * v * k.W / 2, cy + Math.sin(a) * u * k.L / 2 + Math.cos(a) * v * k.W / 2)) return true; if (D[q] > R + .4) return false; const b = { x: cx, y: cy, a, w: k.L + m, h: k.W + m }; for (const o of grid[Math.min(23, (cy - y0) / big | 0) * 24 + Math.min(23, (cx - x0) / big | 0)]) if (push(b, o)) return true; return false; },
        pull = (x, y, t, m) => { const b = tail(x, y, t), i = (b.x - x0) / big | 0, j = (b.y - y0) / big | 0; if (i < 0 || j < 0 || i > 23 || j > 23) return true; b.w += m; b.h += m; for (const o of list) if (Math.abs(o.x - b.x) + Math.abs(o.y - b.y) < 9 + o.w + o.h && push(b, o)) return true; return false; };
      // 도착할 수 있는 차로 자리(앞바퀴 기준)
      const goal = new Map(), Q = []; for (const l of lanes()) { const g = l.at(l.L / 2); if (Math.hypot(g[0] - P.x, g[1] - P.y) > l.L / 2 + RAD) continue; for (let s = land ? 2 : 1; s < l.L - (land ? 3 : 9); s += .5) { const q = l.at(s), c = at(q[0], q[1]); if (c < 0 || Math.max(Math.abs(q[0] - P.x), Math.abs(q[1] - P.y)) > RAD - 6) continue; const c0 = Math.cos(q[2]), s0 = Math.sin(q[2]); if (bad(q[0] - c0 * wb(), q[1] - s0 * wb(), q[2], .4) || bad(q[0] - c0 * wb() + c0 * 5, q[1] - s0 * wb() + s0 * 5, q[2], .4)) continue; if (!goal.has(c)) { goal.set(c, []); H[c] = 0; Q.push(c); } goal.get(c).push([q, l]); } }
      if (!Q.length) return null;
      // 가까운 차로까지의 거리(차 폭만큼 부풀린 장애물을 피해서). 앞바퀴 자리에서 잰다
      const B = Array.from({ length: 6000 }, () => []); Q.forEach(c => B[0].push(c)); for (let b = 0; b < B.length; b++) for (let n = 0; n < B[b].length; n++) { const c = B[b][n]; if ((H[c] * 10 | 0) < b) continue; const i = c % G, j = c / G | 0; for (const [u, v, l] of [[1, 0, .5], [-1, 0, .5], [0, 1, .5], [0, -1, .5], [1, 1, .707], [1, -1, .707], [-1, 1, .707], [-1, -1, .707]]) { const p = i + u, q = j + v; if (p < 0 || q < 0 || p >= G || q >= G) continue; const e = q * G + p, w = D[e]; if (w < k.W / 2) continue; const h = H[c] + l * (w < 1.6 ? 1.25 : 1); if (h < H[e] - 1e-4) { H[e] = h; const z = h * 10 | 0; if (z < B.length) B[z].push(e); } } }
      const f = nose(P), h0 = H[at(f.x, f.y)], heap = [], put = n => { heap.push(n); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; }, take = () => { const t = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return t; };
      const tight = bad(P.x, P.y, P.a) || k.tr && pull(P.x, P.y, P.ta, .3) ? .06 : .3; put({ x: P.x, y: P.y, a: P.a, t: P.ta, g: 0, f: h0 > 1e8 ? 0 : h0, d: 0, z: 0, up: null }); return { heap, put, take, H, at, bad, pull, goal, close: new Map(), n: 0, tight, cars: list.some(o => o.car) };
    }
    // 한 번에 조금씩 찾는다. 0 찾는 중, 1 찾음, -1 못 찾음
    function stepPlan(M, budget) {
      const ST = [0, .3, -.3, .56, -.56], DS = 1.05; while (budget--) {
        if (!M.heap.length || M.n++ > 40000) return -1; const c = M.take(), key = (Math.round(c.x / .55) * 7919 + Math.round(c.y / .55)) * 64 + ((Math.round(c.a / (HP / 6)) % 24 + 24) % 24) * 2 + (c.d < 0 ? 1 : 0); if (M.close.has(key)) continue; M.close.set(key, 1);
        const fx = c.x + Math.cos(c.a) * wb(), fy = c.y + Math.sin(c.a) * wb(); if (c.d > 0) { const m = M.at(fx, fy); for (const u of [0, 1, -1, G, -G]) for (const [q, l] of M.goal.get(m + u) || []) if (Math.abs(-(fx - q[0]) * Math.sin(q[2]) + (fy - q[1]) * Math.cos(q[2])) < .4 && Math.abs(wrap(c.a - q[2])) < .16) { M.end = c; M.lane = l; return 1; } }
        const near = c.g < 6 ? M.tight : .3; for (const d of k.tr ? [1] : [1, -1]) for (const z of ST) {
          let { x, y, a, t } = c, no = false; for (let i = 0; i < 3 && !no; i++) { const w = d * DS / 3 * Math.tan(z) / wb(); a += w / 2; x += Math.cos(a) * d * DS / 3; y += Math.sin(a) * d * DS / 3; a += w / 2; if (i !== 1) no = M.bad(x, y, a, near); if (k.tr) t += DS / 3 / k.tr.D * Math.sin(a - t); } if (no || k.tr && (Math.abs(wrap(t - a)) > 1.1 || M.pull(x, y, t, Math.min(near, .2)))) continue;
          const q = M.at(x + Math.cos(a) * wb(), y + Math.sin(a) * wb()); if (q < 0 || M.H[q] > 1e8) continue; const g = c.g + DS * (d < 0 ? 1.5 : 1) + (c.d && c.d !== d ? 3.5 : 0) + Math.abs(z) * .35 + Math.abs(z - c.z) * .35; M.put({ x, y, a, t, d, z, g, f: g + M.H[q] * 1.5, up: c });
        }
      } return 0;
    }
    function takePlan(M) { const L = []; for (let c = M.end; c; c = c.up) L.unshift(c); legs = []; for (let i = 1; i < L.length; i++) { const c = L[i]; let g = legs[legs.length - 1]; if (!g || g.d !== c.d) legs.push(g = { d: c.d, p: [{ x: L[i - 1].x, y: L[i - 1].y, a: L[i - 1].a, z: c.z, s: 0 }] }); const u = L[i - 1]; for (let n = 1; n < 4; n++) { const l = g.p[g.p.length - 1], w = c.d * .35 * Math.tan(c.z) / wb(), a = l.a + w / 2; g.p.push({ x: l.x + Math.cos(a) * c.d * .35, y: l.y + Math.sin(a) * c.d * .35, a: l.a + w, z: c.z, s: l.s + .35 }); } void u; } if (legs.length) legs[legs.length - 1].lane = M.lane; for (const g of legs) g.i = 0; F.mode = legs.length ? 'leg' : 'halt'; stuck = 0; }

    // ── 앞을 본다: 갈 자리마다 그때쯤 거기 있을 차와 사람을 견준다. [남은 거리, 상대 속도, 무엇] ──
    function look(P, poses) {
      const v = Math.max(2.5, Math.abs(P.v)), C = X.cars().filter(t => Math.hypot(t.x - P.x, t.y - P.y) < 50 + v * 3.5), folk = X.folk().filter(p => Math.hypot(p.x - P.x, p.y - P.y) < 30), now = k.tr && tail(P.x, P.y, P.ta); let hit = null;
      for (const q of poses) {
        const b = { x: q.x, y: q.y, a: q.a, w: q.w || k.L + .1, h: q.h || k.W + (q.d < 1 ? .05 : .45) }, t = Math.min(3, q.d / v);
        for (const c of C) { const same = Math.cos(c.a - q.a) > .55; if (q.tail && (same && c.v > 1 || push(now, { x: c.x, y: c.y, a: c.a, w: c.k.L + .3, h: c.k.W + .3 }))) continue; if (same && c.v > 1 && (c.x - q.x) * Math.cos(q.a) + (c.y - q.y) * Math.sin(q.a) < -1 && q.d < 1.5) continue; for (const e of same || c.v < .3 ? [0] : [t, t + .8]) { const m = e ? land ? land.spot(c, c.v * e) : STREET.peek(c, c.v * e) : c, o = { x: m.x, y: m.y, a: m.a, w: c.k.L + .2, h: c.k.W + .1 }; if (push(b, o)) return [q.d, same ? c.v : 0, 'car', c]; } }
        if (q.tail) continue; if (q.d < 26) for (const p of folk) { const m = Math.min(1.6, t), px = p.x + Math.cos(p.a) * (p.go ? 1.2 : 0) * m, py = p.y + Math.sin(p.a) * (p.go ? 1.2 : 0) * m; if (push({ ...b, h: k.W + .7 }, { x: px, y: py, a: 0, w: .5, h: .5 })) return [q.d, 0, 'folk']; }
        if (land && q.d > .5 && q.d < 14 && !hit) { for (const o of land.obs(q.x, q.y)) if (push({ ...b, w: k.L, h: k.W + .05 }, o)) { hit = [q.d, 0, 'wall']; break; } if (hit) return hit; }
      } return null;
    }
    const lanePoses = P => { const L = [], D = Math.min(150, P.v * P.v / (1.7 * M.b) + P.v * .4 + 10), vo = Math.max(5, P.v), S = k.tr && hitch(P.x, P.y, P.a, P.ta); let n = 0; for (let i = iw; i < W.length - 1 && W[i].s - W[iw].s < D; i++) { const d = W[i].s - W[iw].s; if (d < n) continue; n = d + (d < 8 ? .5 : d < 30 ? 1 : 2); const j = Math.min(W.length - 1, i + 1), b = W[Math.max(0, i - 2)], a = d < 3 ? P.a + wrap(Math.atan2(W[j].y - b.y, W[j].x - b.x) - P.a) * d / 3 : Math.atan2(W[j].y - b.y, W[j].x - b.x); const o = ov + clamp(ovT - ov, -d * 2.8 / vo, d * 2.8 / vo); L.push({ x: W[i].x - Math.cos(a) * k.base / 2 - Math.sin(a) * o, y: W[i].y - Math.sin(a) * k.base / 2 + Math.cos(a) * o, a, d }); if (S && d < 34) { tow(S, W[i].x, W[i].y); if (d > .6) L.push({ ...tail(S.x, S.y, S.t), d, tail: 1 }); } } return L; };
    const legPoses = g => { const L = []; for (let i = g.i; i < g.p.length && g.p[i].s - g.p[g.i].s < 7; i += 2) { const q = g.p[i]; L.push({ x: q.x + Math.cos(q.a) * k.base / 2, y: q.y + Math.sin(q.a) * k.base / 2, a: q.a, d: q.s - g.p[g.i].s }); } return L; };

    // 바라는 속도를 엑셀과 브레이크로 바꾼다
    function pedal(P, want, dir) {
      const v = P.v * dir; let a = clamp((want - v) * (want < v ? 4 : 1.7), -k.brk * .8, Math.max(M.a, boost ? Math.min(4, k.acc) : 0)); F.gas = 0; F.brk = 0;
      if (want < .05 && v < .25) { F.brk = 1; return { gas: 0, brake: 1, acc: 0 }; } if (v < -.1) return { gas: 0, brake: .6, acc: 0 };
      if (a > -.3) { a = Math.max(0, a); F.gas = a > .5 ? 1 : 0; return { gas: 1, brake: 0, acc: a + v * v * k.cd + .1 }; } F.brk = a < -1 ? 1 : 0; return { gas: 0, brake: Math.min(1, -a / k.brk), acc: 0 };
    }
    // 앞지르기: 반대 차로가 넉넉히 비었고 앞에 갈림길이나 신호가 없을 때만 나간다. 나갈 폭을 돌려준다
    const dirAt = i => { const a = W[Math.max(0, i - 2)], b = W[Math.min(W.length - 1, i + 2)]; return Math.atan2(b.y - a.y, b.x - a.x); };
    // 원래 차로에서 앞지르는 차 말고 그다음 앞차까지의 거리와 속도
    function ahead(P, c) { let r = null; const ds = W[iw].s; for (const q of X.cars()) { if (q === c || Math.hypot(q.x - P.x, q.y - P.y) > 60 + P.v * 4) continue; let m = 2.4, s = 0, n = 0; for (let i = Math.max(0, iw - 12); i < W.length; i++) { const d = Math.hypot(W[i].x - q.x, W[i].y - q.y); if (d < m) { m = d; s = W[i].s - ds; n = i; } } if (m < 2.4 && s > -k.L) { const v = Math.cos(q.a - dirAt(n)) > .5 ? q.v : 0, g = s - (k.L + q.k.L) / 2 - k.base / 2; if (!r || g < r[0]) r = [g, v]; } } return r; }
    function room(P, c, cap) {
      const ds = W[iw].s, vl = c.v, vo = Math.min(cap, Math.max(P.v, vl + 13)); if (vo < vl + 4 || !see) return 0; const T0 = (see[0] + c.k.L + k.L + 9) / (vo - vl) + Math.max(0, vo - P.v) / M.a * .6 + .8, D = vo * T0 + 6, all = X.cars(); if (W[W.length - 1].s - ds < D) return 0;
      let wide = 9; for (let i = iw; i < W.length && W[i].s - ds < D; i++) { const p = W[i]; if (p.gate || p.in && route[p.n].d || (p.e || 99) < vo * .8) return 0; if (land) { const r = land.net.roads[route[p.n].r[0]]; wide = Math.min(wide, r.ow ? r.w / 4 : r.w / 2); } else wide = 4.8; } if (wide < 2.55) return 0; const nx = ahead(P, c); if (nx && nx[0] + (nx[1] - vo) * T0 < (vo - nx[1]) ** 2 / (2 * M.b) + 9) return 0;
      let n = 0; for (let i = iw; i < W.length && W[i].s - ds < D; i++) { const d = W[i].s - ds; if (d < n) continue; n = d + 3; const a = dirAt(i), x = W[i].x + Math.sin(a) * wide, y = W[i].y - Math.cos(a) * wide, b = { x, y, a, w: k.L + 4, h: k.W + .5 }, t = d / Math.max(4, (P.v + vo) / 2);
        for (const q of all) { if (q === c) continue; for (const e of q.v < .3 ? [0] : [Math.max(0, t - .8), t, t + .8]) { const m = e ? land ? land.spot(q, q.v * e) : STREET.peek(q, q.v * e) : q; if (push(b, { x: m.x, y: m.y, a: m.a, w: q.k.L + 1, h: q.k.W + .2 })) return 0; } }
        if (land) { for (const o of land.obs(x, y)) if (push({ ...b, w: k.L }, o)) return 0; if (wet(x, y)) return 0; } }
      return wide;
    }
    const say = s => { F.text = s; }, halt = n => { F.mode = 'halt'; F.stat.why = (F.stat.why || '') + n + ' '; };
    function drive(dt, P, spec, press) {
      k = spec; land = X.land(); boost = press; const sl = wetness(); if (Math.abs(sl - slip) > .01) { slip = sl; F.pick(F.level); }   // 미끄러운 날은 덜 밟고 일찍 멈춘다
       const f = nose(P), out = (o, d) => ({ gas: o.gas, brake: o.brake, wheel: d, gear: F.gear, acc: o.acc }), lim = Math.min(.62, Math.atan(wb() * k.grip / Math.max(1, P.v * P.v))), aim = z => clamp(z / (k.lock ? .62 : lim), -1, 1); F.sig = 0; F.gear = F.gear || 1;
      if (Math.hypot(P.x - lx, P.y - ly) > 3) return off('', 1), null; lx = P.x; ly = P.y; seeN++; still = Math.abs(P.v) < .15 ? still + dt : 0;
      if (F.mode === 'halt') {
        say('멈추는 중'); if (Math.abs(P.v) > .05) return out(pedal(P, 0, Math.sign(P.v) || 1), 0);
        plan = startPlan(P); F.stat.plans++; if (!plan) { F.stat.fails++; off('가까운 큰길이 없어요. 큰길로 나가서 다시 켜 주세요'); return null; } F.mode = 'plan';
      }
      if (F.mode === 'plan') {
        say('길 찾는 중'); const r = stepPlan(plan, 110), cars = plan.cars; if (r > 0) { F.stat.n = plan.n; takePlan(plan); plan = null; } else if (r < 0) { F.stat.n = plan.n; plan = null; F.stat.fails++; if (cars && tries++ < 6) { wait = 3; F.mode = 'rest'; } else off(k.tr ? '앞으로 나갈 길이 없어요. 머리를 큰길 쪽으로 돌린 뒤 다시 켜 주세요' : '여기서는 나갈 길을 못 찾았어요. 조금 옮긴 뒤 다시 켜 주세요'); } return F.on ? out({ gas: 0, brake: 1, acc: 0 }, 0) : null;
      }
      if (F.mode === 'rest') { say('잠깐 기다리는 중'); if ((wait -= dt) <= 0) halt(1); return out({ gas: 0, brake: 1, acc: 0 }, 0); }
      if (F.mode === 'leg') {
        const g = legs[0], p = g.p; if (F.gear !== g.d && Math.abs(P.v) < .1) { F.gear = g.d; X.gear(g.d); } while (g.i < p.length - 1 && Math.hypot(p[g.i + 1].x - P.x, p[g.i + 1].y - P.y) <= Math.hypot(p[g.i].x - P.x, p[g.i].y - P.y)) g.i++;
        const q = p[g.i], left = p[p.length - 1].s - q.s - ((P.x - q.x) * Math.cos(q.a) + (P.y - q.y) * Math.sin(q.a)) * g.d, e = -(P.x - q.x) * Math.sin(q.a) + (P.y - q.y) * Math.cos(q.a), w = wrap(P.a - q.a), z = clamp(p[Math.min(p.length - 1, g.i + 1)].z - Math.atan(wb() * (g.d > 0 ? .7 * e + 1.7 * w : .7 * e - 1.7 * w)), -.6, .6); say(g.d < 0 ? '후진하는 중' : '차로로 나가는 중');
        if (left < .12 && legs.length === 1 || g.i >= p.length - 1 && legs.length === 1) { const l = g.lane; legs = []; enter(l); return out(pedal(P, 1.5, 1), aim(z)); } if (left < .1 || g.i >= p.length - 1 && Math.abs(P.v) < .1) { if (Math.abs(P.v) > .06) return out(pedal(P, 0, g.d), aim(z)); legs.shift(); return out({ gas: 0, brake: 1, acc: 0 }, aim(legs[0].p[0].z)); }
        if (Math.hypot(e, w) > 1.1) { halt(2); return out(pedal(P, 0, g.d), 0); }
        if (seeN % 4 === 1) see = look(P, legPoses(g)); let want = Math.min(g.d > 0 ? 2.6 : 1.7, Math.sqrt(2 * 1.1 * Math.max(0, left)) + .25); if (Math.abs(P.v) < .1 && Math.abs(P.steer - z) > .12) want = .0; else if (see) { want = Math.min(want, Math.sqrt(2 * 2 * Math.max(0, see[0] - 1.2))); if (want < .1) { say(see[2] === 'folk' ? '사람을 기다리는 중' : '다른 차를 기다리는 중'); stuck += dt; if ((see[2] === 'folk' || see[0] < .7) && stuck > 3) want = 1.2; else if (stuck > 11) { tries = 1; stuck = 0; halt(3); } } } else stuck = Math.max(0, stuck - dt);
        if (want === 0 && !see) return out({ gas: 0, brake: 1, acc: 0 }, aim(z)); if (see) still = 0; if (still > 8) { still = 0; halt(4); } const d = legs[0].lane && left < 7; if (d) F.sig = Math.sign(z) * (Math.abs(z) > .15 ? 1 : 0); return out(pedal(P, want, g.d), aim(z));
      }
      // 차로 주행
      if (F.gear !== 1) { if (Math.abs(P.v) > .1) return out(pedal(P, 0, -1), 0); F.gear = 1; X.gear(1); }
      while (iw < W.length - 2 && Math.hypot(W[iw + 1].x - f.x, W[iw + 1].y - f.y) <= Math.hypot(W[iw].x - f.x, W[iw].y - f.y)) iw++;
      if (W[iw].n > 1 || W[iw].n === 1 && W[iw].s - W[W.findIndex(p => p.n === 1)].s > (k.tr ? 28 : 9)) { route.shift(); extend(); } if (iw > W.length - 12) { enter(onLane(P, 3, .8) || { r: route[route.length - 1].r }); if (iw > W.length - 12) { tries = 0; halt(5); return out(pedal(P, 0, 1), 0); } }
      const here = W[iw], ds = here.s, miss = Math.abs(Math.hypot(here.x - f.x, here.y - f.y) - Math.abs(ov)); if (miss > (k.tr ? 3.4 : 2.8)) { tries = 0; halt(6); return out(pedal(P, 0, 1), 0); }
      const ah = l => { let i = iw; while (i < W.length - 1 && W[i].s < ds + l) i++; return W[i]; }, c0 = ah(1.1 + .34 * Math.abs(P.v)), ca = dirAt(W.indexOf(c0, iw)), c = { x: c0.x - Math.sin(ca) * ov, y: c0.y + Math.cos(ca) * ov }, z = clamp(wrap(Math.atan2(c.y - f.y, c.x - f.x) - P.a), -.62, .62);
      ov += clamp(ovT - ov, -2.8 * dt, 2.8 * dt); const cap = here.v * (press ? 1.4 : 1); let want = Math.min(cap, here.e || 99), why = '', dTurn = 99, dir = 0; const gap = over() + .5;
      for (let i = iw; i < W.length && W[i].s < ds + (land ? 60 + 60 * M.v : 95); i++) {
        const p = W[i], d = p.s - ds; want = Math.min(want, Math.sqrt(Math.min(p.v * (press ? 1.4 : 1), p.e || 99) ** 2 + 2 * M.b * d));
        if (p.in && dTurn === 99 && route[p.n] && route[p.n].d) { dTurn = d; dir = route[p.n].d; }
        if (p.gate && d > -.5) { const far = d + wb() + 1.2, s = p.gate(0), l = d - gap, late = d < 34 && p.gate((route[p.n].d ? .9 : .4) + far / Math.max(2, Math.min(route[p.n].d ? 4 : CITY * M.v, see && see[2] === 'car' && see[0] < l + 8 ? see[1] + 1 : 99, (P.v + Math.sqrt(P.v * P.v + 1.5 * M.a * far)) / 2))) === 'r'; if ((l > -.6 || l > -1.4 && P.v < 3) && (s === 'r' || (s === 'y' || late || p === hold && P.v > 2) && (l > P.v * P.v / Math.max(13, k.brk * 1.4) - .3 || P.v < 2.5 && l > -1.2))) { hold = p; const w = Math.sqrt(2 * Math.min(M.b, 3.4) * Math.max(0, l - .25)); if (w < want) { want = l < .35 ? 0 : w; why = 'light'; } } }
      }
      if (dTurn < 30) F.sig = dir; F.dir = dir; F.dTurn = dTurn;
      if (seeN % 4 === 1) see = look(P, lanePoses(P)); if (see) { const d = see[0] - (see[2] === 'folk' ? 1.6 : M.gap + M.hw * (see[1] > 1 ? P.v : 0)), w = Math.sqrt(see[1] * see[1] * .8 + 2 * 1.4 * M.b * Math.max(0, d)); if (see[2] === 'folk' && land) { if (w < want) { want = Math.max(1.3, w); why = 'folk'; } } else if (w < want) { want = d < .15 ? Math.min(w, see[1] * .7) : w; why = see[2]; } }
      if (lead) {                                          // 앞지르는 중: 지나쳤으면 들어가고, 막히면 속도를 줄여 뒤로 돌아간다
        const u = (lead.x - P.x) * Math.cos(P.a) + (lead.y - P.y) * Math.sin(P.a) - k.base / 2, side = (k.L + lead.k.L) / 2; F.sig = ovT ? -1 : 1; { const m = (k.W + lead.k.W) / 2 + .35 - Math.abs(ov); if (m > 0 && u > -side) want = Math.min(want, Math.max(0, lead.v + (u - side - 1.5) / (m / 2 + .4))); }
        const nx = ovT && ahead(P, lead), need = nx ? Math.max(0, P.v - nx[1]) ** 2 / (2 * M.b) + 4 : 0; if (nx) want = Math.min(want, Math.sqrt(nx[1] * nx[1] + 2 * M.b * Math.max(0, nx[0] - 5)));
        if (ovT && u < -side - 2.5 && (!nx || nx[0] > need)) ovT = 0; else if (ovT && (see && see[2] === 'car' && see[1] < 1 && see[0] < 55 || dTurn < 30 || W[iw].s > ovN)) { if (u > side + 1.5) ovT = 0; else want = Math.min(want, Math.max(0, lead.v - 4)); } if (!ovT && Math.abs(ov) < .1 || lead.off) { ovT = 0; lead = null; }
      } else if (M.pass && !k.tr && why === 'car' && see[1] > 1.5 && see[0] < 14 + P.v * 1.6 && see[1] < cap * .72 && seeN % 27 === 1) { const w = room(P, see[3], cap); if (w) { lead = see[3]; ovT = -w; ovN = W[iw].s + 220; F.stat.pass = (F.stat.pass || 0) + 1; } }
      const block = why && why !== 'light' && Math.abs(P.v) < .3; stuck = block ? stuck + dt : Math.max(0, stuck - dt * 2); const free = block && stuck > 3 && (why === 'folk' || why === 'car' && see[0] < .7 && !(Math.cos(see[3].a - P.a) > .8 && (see[3].x - P.x) * Math.cos(P.a) + (see[3].y - P.y) * Math.sin(P.a) > 3)); if (free || nudge > 0) want = 1.6; nudge = free ? 1.5 : nudge - dt; if (block && stuck > (why === 'wall' ? 1 : k.tr ? 40 : land ? 9 : see[3] && Math.cos(see[3].a - P.a) > .8 ? 60 : 12)) { stuck = 0; tries = 1; halt(7); } if (why) still = 0; if (still > 4) { still = 0; halt(8); tries = 1; }
      say(lead && ovT ? '앞차를 앞지르는 중' : why === 'light' && P.v < 6 ? '빨간불에 멈춤' : why === 'folk' ? '사람을 살피는 중' : why === 'car' && want < 8 ? '앞차를 살피는 중' : dTurn < 45 ? `${Math.max(5, Math.round(dTurn / 5) * 5)}m 앞 ${dir > 0 ? '우회전' : '좌회전'}` : here.in && route[here.n].d ? (route[here.n].d > 0 ? '우회전하는 중' : '좌회전하는 중') : '길 따라 직진');
      return out(pedal(P, want, 1), aim(z));
    }
    function off(msg, quiet) { if (!F.on) return; F.on = false; F.mode = ''; F.gas = F.brk = 0; F.sig = 0; plan = null; ribbon.visible = false; X.end(msg || '', quiet); }
    const wetness = () => { const c = Object.values(RULES.CARS).find(c => c.name === k.name); return c ? clamp(k.brk / c.brk, .5, 1) : 1; };   // 맑은 날과 견준 미끄러움
    function start(P, spec) { k = spec; land = X.land(); slip = wetness(); F.pick(F.level); lx = P.x; ly = P.y; F.on = true; F.gear = 0; tries = 0; stuck = still = 0; see = null; F.text = ''; if (land) core(land); const l = P.v > -.1 && onLane(P); if (l) { F.gear = 1; X.gear(1); enter(l); } else halt(9); }
    // 깜빡이를 누르면 다음 교차로에서 그쪽으로 돈다
    function ask(d, P) {
      if (F.mode !== 'lane') return false; const f = W[iw].s, stop = P.v * P.v / 5 + 5; for (let n = W[iw].n; n < Math.min(route.length, W[iw].n + 6); n++) {
        const i = W.findIndex(p => p.n === n && (p.gate || p.in)); if (i < 0 || W[i].s - f < stop || W[iw].in && W[iw].n === n) continue; const q = route[n]; let r = null; if (land) { const e = landNext(q.r, d); if (e) r = e.r; } else { const e = cityOut(q.r).find(e => e[0] === d); if (e) r = e[1]; } if (!r) continue;
        route.length = n + 1; q.d = d; route.push({ r }); extend(); return Math.max(5, Math.round((W[i].s - f) / 5) * 5);
      } return false;
    }

    // ── 앞길에 까는 파란 띠 ──
    const NQ = 44, pos = new Float32Array((NQ + 1) * 6), col = new Float32Array((NQ + 1) * 8), geo = new T.BufferGeometry(), idx = []; for (let i = 0; i < NQ; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4)); geo.setIndex(idx);
    const ribbon = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false })); ribbon.frustumCulled = false; ribbon.visible = false; ribbon.renderOrder = 2; X.scene.add(ribbon);
    function draw(P) {
      if (!F.on || F.mode !== 'lane' && F.mode !== 'leg') return void (ribbon.visible = false); const L = []; if (F.mode === 'lane') { let n = -1; for (let i = iw + 1; i < W.length - 1 && L.length <= NQ; i++) { const d = W[i].s - W[iw].s; if (d < 1.2 || d < n) continue; n = d + .78; const a = Math.atan2(W[i + 1].y - W[i - 1].y, W[i + 1].x - W[i - 1].x), o = ov + clamp(ovT - ov, -d * .2, d * .2); L.push([W[i].x - Math.sin(a) * o, W[i].y + Math.cos(a) * o, a]); } }
      else { const o = wb(); let n = 0; for (const g of legs) { for (let i = g === legs[0] ? g.i : 0; i < g.p.length && L.length <= NQ; i += 2) { const q = g.p[i]; L.push([q.x + Math.cos(q.a) * (g.d > 0 ? o : 0), q.y + Math.sin(q.a) * (g.d > 0 ? o : 0), q.a]); } if (++n) break; } }
      if (L.length < 2) return void (ribbon.visible = false); ribbon.visible = true; const tone = [[.1, .72, .4], [.1, .5, 1], [1, .55, .1], [1, .16, .16]][F.level], red = see && Math.abs(P.v) < 3; for (let i = 0; i <= NQ; i++) { const q = L[Math.min(i, L.length - 1)], c = Math.cos(q[2]), s = Math.sin(q[2]), a = .62 * Math.min(1, i / 3) * (1 - i / Math.min(NQ, L.length)); for (const u of [0, 1]) { const w = (u ? 1 : -1) * .62, j = i * 6 + u * 3; pos[j] = q[0] - s * w; pos[j + 1] = .06; pos[j + 2] = q[1] + c * w; const m = i * 8 + u * 4; col[m] = red ? .6 : tone[0]; col[m + 1] = red ? .62 : tone[1]; col[m + 2] = red ? .68 : tone[2]; col[m + 3] = Math.max(0, a); } }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    }
    const level = n => { F.level = clamp(n | 0, 0, 3); const m = MODES[F.level]; M = { ...m, v: m.v > 1 ? Math.max(1, m.v * (.4 + .6 * slip)) : m.v, a: m.a * slip, b: Math.min(m.b, 7 * slip * slip), lat: m.lat * slip }; if (k) { M.a = Math.min(M.a, k.acc); M.b = Math.min(M.b, k.brk * .66); M.lat = Math.min(M.lat, k.grip * .6); if (k.tr) { M.gap += 1.2; M.hw += .5; } } if (F.on && F.mode === 'lane') extend(); return M.n; }; level(1);
    return Object.assign(F, { level: 1, pick: level, start, off, drive, draw, ask, core, info: () => ({ mode: F.mode, route, W, iw, see, legs, stuck, tries, ov, ovT, lead }) });
  }
  window.FSD = { make, MODES };
})();
