// 도둑 추격: 경찰차로 변신해 미로 골목에서 달아나는 차를 쫓는다. 도둑은 내 자리를 보고 갈림길을 고르고, 막히면 비켜 간다. 오래 멀어지면 놓친다
(function () {
  const T = THREE, H = Math.PI / 2, ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), ang = a => Math.atan2(Math.sin(a), Math.cos(a)), LOSE = 16, FAR = 100;   // FAR미터 넘게 벌어진 채 LOSE초가 지나면 놓친다

  // ── 미로 골목: 좁은 골목, 막다른 길, 물길과 다리로 된 도둑잡기 전용 도시. region.js가 읽는 모양으로 만든다 ──
  function town() {
    let seed = 20261228; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
    const GX = [46, 40, 50, 44, 42, 62, 44, 48, 40, 46], GY = [44, 40, 48, 42, 46, 40, 50, 42, 44], NX = GX.length + 1, NY = GY.length + 1, X = [0], Y = [0]; GX.forEach(g => X.push(X[X.length - 1] + g)); GY.forEach(g => Y.push(Y[Y.length - 1] + g));
    const W = X[NX - 1], V = Y[NY - 1], MX = [0, 3, 8, NX - 1], MY = [0, 5, NY - 1], BRIDGE = [0, 2, 5, 7, NY - 1], id = (i, j) => i * NY + j;   // MX, MY: 찻길. 나머지는 골목
    const at = []; for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const mx = MX.includes(i), my = MY.includes(j); at.push([X[i] - W / 2 + (mx ? 0 : (rnd() - .5) * 13), Y[j] - V / 2 + (my ? 0 : (rnd() - .5) * 13)]); }
    // 다리는 물길을 곧게 건넌다
    for (const j of BRIDGE) if (!MY.includes(j)) { const y = Y[j] - V / 2; at[id(5, j)][1] = at[id(6, j)][1] = y; }
    let E = []; for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { if (i + 1 < NX && (i !== 5 || BRIDGE.includes(j))) E.push({ a: id(i, j), b: id(i + 1, j), w: MY.includes(j) ? 9 : 5.2 }); if (j + 1 < NY) E.push({ a: id(i, j), b: id(i, j + 1), w: MX.includes(i) ? 9 : 5.2 }); }
    // 골목을 솎아 미로로 만든다. 모든 갈림길이 이어져 있게 두고, 몇 곳만 막다른 길이 된다
    const deg = n => E.reduce((s, e) => s + (e.a === n) + (e.b === n), 0), whole = () => { const seen = new Set([0]), q = [0]; while (q.length) { const n = q.pop(); for (const e of E) { const m = e.a === n ? e.b : e.b === n ? e.a : -1; if (m >= 0 && !seen.has(m)) { seen.add(m); q.push(m); } } } return seen.size === NX * NY; };
    let cut = 44, dead = 9; for (let n = 0; n < 900 && cut; n++) { const e = pick(E); if (e.w > 6 || Math.abs(e.a - e.b) > 1 && Math.floor(e.a / NY) === 5) continue; const low = Math.min(deg(e.a), deg(e.b)); if (low < 2 || low === 2 && !dead) continue; E = E.filter(o => o !== e); if (!whole()) E.push(e); else { cut--; if (low === 2) dead--; } }
    const has = new Map(E.map(e => [e.a + ',' + e.b, e])), edge = (a, b) => has.get(Math.min(a, b) + ',' + Math.max(a, b));
    const enc = p => { const o = []; let x = 0, y = 0; for (const q of p) { const u = Math.round(q[0] * 10), v = Math.round(q[1] * 10); o.push(u - x, v - y); x = u; y = v; } return o; }, rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const blds = [], trees = [], blocks = [];
    const house = (p, big) => { let ar = 0; p.forEach((q, i) => { const e = p[(i + 1) % p.length]; ar += q[0] * e[1] - e[0] * q[1]; }); if (Math.abs(ar) < 50) return; const h = big ? 14 + rnd() * 16 : 6 + rnd() * 9; blds.push([Math.round(h * 10), big ? pick([1, 2, 2]) : pick([2, 2, 4, 4, 4]), enc(p)]); };
    // 볼록한 땅을 가운데 선으로 나눈다
    const split = p => { const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); let k = 0, L = 0; p.forEach((q, i) => { const e = p[(i + 1) % p.length], l = Math.hypot(e[0] - q[0], e[1] - q[1]); if (l > L) { L = l; k = i; } }); const e = p[(k + 1) % p.length], d = [(e[0] - p[k][0]) / L, (e[1] - p[k][1]) / L], f = q => (q[0] - c[0]) * d[0] + (q[1] - c[1]) * d[1], A = [], B = []; p.forEach((q, i) => { const n = p[(i + 1) % p.length], a = f(q), b = f(n); (a >= 0 ? A : B).push(q); if (a * b < 0) { const t = a / (a - b), m = [q[0] + (n[0] - q[0]) * t, q[1] + (n[1] - q[1]) * t]; A.push(m); B.push(m); } }); return [A, B]; };
    // 한 블록: 네 변을 길 폭만큼 안으로 들이고, 길이 만나는 모퉁이는 조금 깎는다. 길이 없는 변은 옆 블록과 맞닿는다
    const block = (q, ws, big) => {
      const n = 4, side = q.map((a, i) => { const b = q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; return { x: a[0] + nx * ws[i], y: a[1] + ny * ws[i], u: (b[0] - a[0]) / l, v: (b[1] - a[1]) / l }; });
      const c = side.map((s, i) => { const o = side[(i + n - 1) % n], z = o.u * s.v - o.v * s.u, t = ((s.x - o.x) * s.v - (s.y - o.y) * s.u) / z; return [o.x + o.u * t, o.y + o.v * t]; }), P = [];
      c.forEach((p, i) => { const o = side[(i + n - 1) % n], s = side[i]; if (ws[i] && ws[(i + n - 1) % n]) { const k = 2.6; P.push([p[0] - o.u * k, p[1] - o.v * k], [p[0] + s.u * k, p[1] + s.v * k]); } else P.push(p); });
      for (const h of split(P)) for (const g of rnd() < .55 ? split(h) : [h]) house(g, big && rnd() < .5);
    };
    const gap = e => e ? e.w / 2 + (e.w > 6 ? 2.7 : .85) : 0, plaza = new Set(['1,3', '7,6', '4,7', '9,1']);
    for (let i = 0; i + 1 < NX; i++) for (let j = 0; j + 1 < NY; j++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1), q = [at[a], at[b], at[c], at[d]], ws = [gap(edge(a, b)), gap(edge(b, c)), gap(edge(d, c)), gap(edge(a, d))];
      if (i === 5) {                                        // 가운데는 물길. 양쪽 둑에 집이 늘어선다
        const m = X[5] + 31 - W / 2; block([q[0], [m - 10, q[0][1]], [m - 10, q[3][1]], q[3]], [ws[0], .4, ws[2], ws[3]]); block([[m + 10, q[1][1]], q[1], q[2], [m + 10, q[2][1]]], [ws[0], ws[1], ws[2], .4]);
      } else if (plaza.has(i + ',' + j)) { const x = q.reduce((s, p) => s + p[0], 0) / 4, y = q.reduce((s, p) => s + p[1], 0) / 4; for (const [u, v] of [[0, 0], [8, 7], [-8, 6], [7, -8], [-9, -7]]) trees.push(Math.round((x + u) * 10), Math.round((y + v) * 10), 8 + Math.floor(rnd() * 5)); }   // 공터: 가로질러 갈 수 있다
      else block(q, ws, MX.includes(i) || MX.includes(i + 1) || MY.includes(j) || MY.includes(j + 1));
    }
    // 바깥을 둘러싼 건물
    { const o = 7.4, D = 15, w2 = W / 2, v2 = V / 2; for (let s = -w2 - o; s < w2 + o - 1; s += 21) { const e = Math.min(w2 + o, s + 21); house(rect(s, -v2 - o - D, e, -v2 - o), 1); house(rect(s, v2 + o, e, v2 + o + D), 1); } for (let s = -v2 - o - D; s < v2 + o + D - 1; s += 20) { const e = Math.min(v2 + o + D, s + 20); house(rect(-w2 - o - D, s, -w2 - o, e), 1); house(rect(w2 + o, s, w2 + o + D, e), 1); } }
    // 골목 한쪽을 막은 물건: 공사 가림막, 쌓아 둔 상자, 큰 쓰레기통
    const KIND = [[2.6, 1.7, 1.15, '#e8702a', '#f7f8fa'], [2.2, 1.7, 1.5, '#a87c4a', '#7d5a34'], [2.4, 1.6, 1.35, '#2f6b4a', '#1f4a33']]; let nb = 30;
    for (const e of [...E].sort(() => rnd() - .5)) { if (!nb || e.w > 6 || e.b - e.a > 1 && Math.floor(e.a / NY) === 5) continue; const p = at[e.a], q = at[e.b], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 36) continue; nb--; const s = L * (.42 + rnd() * .16), z = rnd() < .5 ? 1 : -1, a = Math.atan2(q[1] - p[1], q[0] - p[0]), k = pick(KIND), v = z * (3.3 - k[1] / 2); e.jam = [s, z]; blocks.push([p[0] + Math.cos(a) * s - Math.sin(a) * v, p[1] + Math.sin(a) * s + Math.cos(a) * v, a, ...k]); }
    const m = X[5] + 31 - W / 2, all = rect(-W / 2 - 24, -V / 2 - 24, W / 2 + 24, V / 2 + 24);
    const roads = E.map(e => [0, e.w > 6 ? 6 : 4, Math.round(e.w * 10), 0, e.a, e.b, enc([at[e.a], at[e.b]])]);
    // 출발 자리: 찻길과 골목에서 고루. [길 번호, 방향]
    const from = [[id(3, 2), id(3, 3), -1], [id(1, 5), id(2, 5), 1], [id(8, 6), id(8, 7), 1], [id(9, 0), id(10, 0), -1], [id(0, 7), id(0, 8), -1], [id(6, 9), id(7, 9), 1]].map(([a, b, d]) => [E.indexOf(edge(a, b)), d]);
    return { pave: 1, names: [''], roads, nodes: at.flatMap(p => [Math.round(p[0] * 10), Math.round(p[1] * 10)]), zone: [[enc(all)]], dong: [[enc(all)]], water: [[enc(rect(m - 8, -V / 2 - 24, m + 8, V / 2 + 24))]], south: 0, blds, green: [], trees, decks: [], pillars: [], marks: [], blocks, jams: E.map(e => e.jam), from };
  }

  function make(X) {
    const goal = { x: 0, y: 0, a: 0, l: 1, w: 1 }, seen = { x: 0, y: 0, live: true }, C = { on: false, ph: '', t: 0, g: 0, d: 0, k: 0, far: 0, thief: null, goal, seen }; let m = null, all = null, t = null, was = {}, wail = 0, bumpT = 0, lookT = 0, told = 0;
    const thug = X.add('hood', { top: '#1b1c20', bot: '#17181b' }), cop = X.add('suit', { top: '#1d3f78', bot: '#18243c' }); thug.on = cop.on = false;
    const pin = new T.Group(), pm = new T.MeshBasicMaterial({ color: '#ff3b2f' }); pin.add(new T.Mesh(new T.ConeGeometry(.55, 1, 4).rotateX(Math.PI), pm)); pin.visible = false; X.scene.add(pin);

    // ── 도둑의 길 ──
    let D = null, G = null, alive = null;                  // D: 지도 자료, G: 길 그물, alive: 막다른 길을 뺀, 도둑이 다니는 길
    const map = () => { if (D) return; D = town(); G = X.land().net; alive = G.roads.map(() => true); for (let again = true; again;) { again = false; G.nodes.forEach(n => { const L = n.e.filter(([e]) => alive[e]); if (L.length === 1) { alive[L[0][0]] = false; again = true; } }); } };
    const from = k => { map(); const [e, d] = D.from[k], r = G.roads[e], [x, y, a] = lane(e, d, 7); return [x, y, a]; };
    // 길 e를 d 방향으로 s미터 간 자리. 찻길에서는 오른쪽 차로, 골목에서는 물건을 비켜 간다
    const lane = (e, d, s) => { const r = G.roads[e], u = d > 0 ? s : r.L - s, q = G.pose(r, u), a = d > 0 ? q.a : q.a + Math.PI; let o = r.w > 6 ? r.w / 4 : 0; const j = D.jams[e]; if (j) o = -j[1] * d * 1.15 * ease(1.6 - Math.abs(u - j[0]) / 7); return [q.x - Math.sin(a) * o, q.y + Math.cos(a) * o, a]; };
    const put = (x, y) => { const L = t.P, p = L[L.length - 1], s = p ? p.s + Math.hypot(x - p.x, y - p.y) : 0; if (!p || s - p.s > .15) L.push({ x, y, s, v: 99, a: 0, w: G.roads[t.e].w }); };
    const add = (e, d, s0) => {                            // 길 하나를 이어 붙인다. 모퉁이는 둥글게
      const r = G.roads[e], R = Math.min(r.L * .4, r.w > 6 ? 8.5 : 6.2), first = lane(e, d, s0 || R), L = t.P, p = L[L.length - 1]; t.e = e; t.dir = d;
      if (p) { const z = Math.cos(p.a) * Math.sin(first[2]) - Math.sin(p.a) * Math.cos(first[2]), dx = first[0] - p.x, dy = first[1] - p.y, k = Math.abs(z) > .2 ? (dx * Math.sin(first[2]) - dy * Math.cos(first[2])) / z : 0, l = Math.hypot(dx, dy), g = k > 0 && k < l * 1.5 ? k : l / 2, cx = p.x + Math.cos(p.a) * g, cy = p.y + Math.sin(p.a) * g, x0 = p.x, y0 = p.y; for (let i = 1; i <= 10; i++) { const u = i / 10, w = 1 - u; put(w * w * x0 + 2 * w * u * cx + u * u * first[0], w * w * y0 + 2 * w * u * cy + u * u * first[1]); } } else put(first[0], first[1]);
      for (let s = (s0 || R) + 2; s < r.L - R; s += 2) { const q = lane(e, d, s); put(q[0], q[1]); } const q = lane(e, d, r.L - R); put(q[0], q[1]); L[L.length - 1].a = q[2];
      for (let i = Math.max(1, t.n - 3); i < L.length - 1; i++) { const a = L[Math.max(0, i - 2)], b = L[i], c = L[Math.min(L.length - 1, i + 2)], h = Math.abs(ang(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x))), k = h / Math.max(1, (c.s - a.s) / 2); b.k = k; b.v = k > .015 ? Math.sqrt(t.grip / k) : 99; } t.n = L.length;
    };
    // 갈림길: 경찰차에게서 멀어지는 쪽을 고르고, 바짝 쫓기면 골목으로 꺾는다. 방금 지난 길은 피한다
    const turn = me => {
      const r = G.roads[t.e], n = G.nodes[t.dir > 0 ? r.b : r.a], out = n.e.filter(([e]) => e !== t.e && alive[e]); if (!out.length) return add(t.e, -t.dir); const d0 = Math.hypot(me.x - t.x, me.y - t.y), near = d0 < 30, h0 = t.P[t.P.length - 1].a; let best = null, bs = -1e9;
      for (const [e, d] of out) { const q = G.roads[e], m = G.nodes[d > 0 ? q.b : q.a], c = lane(e, d, 1), bend = Math.abs(ang(c[2] - h0)), D1 = Math.hypot(m.x - me.x, m.y - me.y), s = D1 * .5 + Math.random() * 22 + (near ? (bend > .7 ? 14 : 0) + (q.w < 6 ? 8 : 0) : q.w > 6 ? 4 : 0) - (t.old.includes(e) ? 26 : 0); if (s > bs) { bs = s; best = [e, d]; } }
      t.old.push(best[0]); if (t.old.length > 5) t.old.shift(); add(best[0], best[1]);
    };
    const spotAt = (s, o = 0) => { const L = t.P; let i = t.i; while (i < L.length - 1 && L[i].s < s) i++; while (i > 1 && L[i - 1].s > s) i--; const a = L[i - 1], b = L[i], k = (s - a.s) / (b.s - a.s || 1), h = Math.atan2(b.y - a.y, b.x - a.x); return { i, x: a.x + (b.x - a.x) * k - Math.sin(h) * o, y: a.y + (b.y - a.y) * k + Math.cos(h) * o, a: h, w: b.w, k: b.k || 0 }; };

    function set(mm) {
      m = all = mm; C.n = 1; C.of = mm ? 1 + (mm.gang || []).length : 0; C.on = !!m; C.ph = ''; C.g = C.k = C.far = 0; C.slip = C.late = false; thug.on = cop.on = false; pin.visible = false; if (t) t.m.root.visible = false; if (!m) { C.thief = null; return; }
      map(); const [e, d] = D.from[m.at], f = lane(e, d, 7); ride(e, d, 36, { x: f[0], y: f[1] }); t.m.root.visible = true; was = {}; aim(); see(f, true); C.ph = 'change'; C.t = 0; C.a = C.e = 0; wail = 0; X.dress(0);
    }
    // up: 빠른 경찰차를 고르면 도둑도 그만큼 잘 돌고 빨리 달린다
    function ride(e, d, s, me) {
      const up = 1 + (Math.max(7.2, Math.min(11.5, X.mine().grip)) / 7.8 - 1) * .7;
      if (!t || t.type !== m.thief || t.color !== m.color) { if (t) X.scene.remove(t.m.root); const M = X.car(m.thief, { paint: m.color }); X.scene.add(M.root); t = { color: m.color, type: m.thief, m: M, k: X.spec(m.thief) }; }
      Object.assign(t, { P: [], n: 0, i: 1, s: 0, e, dir: d, old: [e], up, grip: 9.5 * up, v: 0, off: 0, want: 0, stuck: 0, roll: 0, a: 0 }); C.thief = t; const q = lane(e, d, s); t.x = q[0]; t.y = q[1]; add(e, d, s); while (t.P[t.P.length - 1].s < 50) turn(me); const p = spotAt(.01); t.a = p.a; t.fx = p.x; t.fy = p.y; body();
    }
    const body = () => { t.x = t.fx - Math.cos(t.a) * t.k.base / 2; t.y = t.fy - Math.sin(t.a) * t.k.base / 2; };
    // 공범은 두세 구역 떨어진 길에서 나타난다
    function next(me) {
      const g = all.gang[C.n - 1]; if (t) t.m.root.visible = false; m = { ...all, dash: 0, ...g }; C.n++; let best = null, bs = 1e9; G.roads.forEach((r, e) => { if (!alive[e] || r.L < 38) return; for (const d of [1, -1]) { const q = lane(e, d, 12), l = Math.hypot(q[0] - me.x, q[1] - me.y), away = Math.cos(Math.atan2(q[1] - me.y, q[0] - me.x) - q[2]), s = Math.abs(l - 62) - away * 12 + Math.random() * 14; if (s < bs) { bs = s; best = [e, d]; } } });
      ride(best[0], best[1], 12, me); t.m.root.visible = true; was = {}; aim(); see(me, true); C.g = C.far = 0; C.ph = 'run'; C.t = 0; thug.on = cop.on = false; X.toast(C.n === C.of ? '마지막 도둑이 달아나요!' : `${C.n}번째 도둑이 달아나요!`, 3000); X.tone(880, .25, .1, 'triangle');
    }
    const aim = () => { goal.x = t.x; goal.y = t.y; goal.a = t.a; };
    // 건물에 가리면 지도에 바로 나오지 않는다. 2.5초마다 들어오는 제보 자리만 안다
    const sight = (x, y) => { const R = X.land(), d = Math.hypot(t.x - x, t.y - y); if (d > 120) return false; for (let s = 3; s < d - 2; s += 3) if (R.roof(x + (t.x - x) * s / d, y + (t.y - y) * s / d, 99) > 0) return false; return true; };
    const see = (me, now) => { seen.live = now || sight(me.x, me.y); if (seen.live || C.t > told) { seen.x = t.x; seen.y = t.y; told = C.t + 2.5; } };
    // 앞이 막혔으면 비켜 갈 자리를 고른다. 골목에는 다른 차가 없다
    function dodge(obs, len) {
      const near = obs.filter(o => Math.hypot(o.x - t.x, o.y - t.y) < len + 12), free = o => { for (let s = t.k.L * .5; s < len; s += 2.5) { const p = spotAt(t.s + s, o); if (p.w < 6 && o) break; if (near.some(b => X.push({ x: p.x, y: p.y, a: p.a, w: 3, h: t.k.W + .5 }, b))) return s; } return 1e3; };
      if (!near.length) { t.want = 0; return 1e3; } let best = 0, bs = -1; for (const o of [0, t.want, -3.6, 1.5, -5.6]) { const f = free(o) - Math.abs(o) * .1; if (f > bs) { bs = f; best = o; } } t.want = best; return bs;
    }
    function run(dt, want, me, obs) {
      while (t.P[t.P.length - 1].s < t.s + 46) turn(me); if (t.i > 60) { t.P.splice(0, 40); t.i -= 40; t.n -= 40; }
      const brk = 9; for (let i = t.i; i < t.P.length && t.P[i].s < t.s + 40; i++) { const p = t.P[i]; want = Math.min(want, Math.sqrt(p.v * p.v + 2 * brk * .8 * Math.max(0, p.s - t.s - 1))); }
      const here = spotAt(t.s); if (obs) { const len = 9 + t.v * 1.15, f = dodge(obs, len); if (f < len && t.stuck < 2) { want = Math.min(want, Math.max(0, f - 5) * 1.3); if (t.v < 1) t.stuck += dt; } else t.stuck = t.stuck > 2 && t.stuck < 4 ? t.stuck + dt : 0; }
      if (here.w < 6) t.want = 0; t.off += Math.max(-4.5 * dt, Math.min(4.5 * dt, t.want - t.off)) * Math.min(1, t.v / 4);
      t.v += Math.max(-brk * dt, Math.min((t.v < 12 ? 6 : 4) * t.up * dt, want - t.v)); if (t.v < .02) t.v = 0; t.s += t.v * dt; const f = spotAt(t.s, t.off); t.i = f.i; C.bend = f.k;
      const b = t.k.base, rx = t.fx - Math.cos(t.a) * b, ry = t.fy - Math.sin(t.a) * b; t.fx = f.x; t.fy = f.y; if (t.v > 0) t.a = Math.atan2(f.y - ry, f.x - rx); body(); t.roll = (t.roll + t.v * dt) % 1e3;
    }
    function tick(dt, me, P, obs, clock) {                 // 잡아서 다 끝나면 true, 놓치면 까닭
      if (!m) return false; C.t += dt; was = { x: t.x, y: t.y, a: t.a }; bumpT -= dt;
      const d = C.d = Math.hypot(me.x - t.x, me.y - t.y, P.h || 0); let want = 0;
      if ((C.ph === 'run' || C.ph === 'stop' || C.ph === 'change' && C.t > 2.2) && (wail -= dt) <= 0) { wail = 1.1; C.hi = !C.hi; X.siren(C.hi, 1.16); }   // 웨에엥 하고 오르내린다
      if (C.ph === 'change') {
        const q = C.t / 2.4; X.dress(q); if (q > .08 && !C.a) { C.a = 1; X.tone(300, .5, .06, 'sawtooth'); } if (q > .62 && C.a === 1) { C.a = 2; X.tone(140, .2, .2, 'sine'); X.tone(1200, .3, .06, 'sine'); }
        if (C.t > 3) { C.a = 0; C.ph = 'run'; C.t = 0; told = 0; X.toast(`${m.lim}초 안에 잡으세요! 바짝 붙어야 잡혀요`, 3000); }
      } else if (C.ph === 'run') {
        const fast = m.dash && C.t % 9 > 5.5; if (fast && !C.f && d < 45) X.toast('도둑이 속도를 높여요!', 1400); C.f = fast; const alley = spotAt(t.s).w < 6;
        want = m.top * (1 + (t.up - 1) * .6) * (fast ? 1.2 : 1) * (alley ? .8 : 1); if (d > 75) want *= .5; else if (d > 45) want *= .74;   // 따돌렸다 싶으면 조금 늦춘다
        const up = P.h > 2, near = d < m.reach && !up; C.g = Math.max(0, Math.min(1, C.g + dt * (near ? 1 / m.need : d > m.reach * 2.5 ? -.12 : -.05)));   // 하늘에서는 도둑을 볼 수만 있고 잡을 수는 없다
        if ((lookT -= dt) <= 0) { lookT = .2; see(me); }
        C.far = d > FAR ? C.far + dt : Math.max(0, C.far - dt * 3); if (C.far > LOSE) return '너무 멀어져서 도둑을 놓쳤습니다. 도둑이 꺾는 골목을 놓치지 마세요.'; const slip = C.far > 3, late = m.lim - clock < 30; if (slip && !C.slip) X.toast(`도둑을 놓치기 직전이에요! ${Math.ceil(LOSE - C.far)}초 안에 따라붙으세요`, 2600); else if (late && !C.late) X.toast('30초 남았어요!', 2200); C.slip = slip; C.late = late; pm.color.set(near ? '#ffd12e' : '#ff3b2f'); if (clock > m.lim) return `${m.lim}초 안에 잡지 못해 도둑이 달아났습니다.`;
        if (C.g >= 1) { C.ph = 'stop'; C.t = 0; X.toast('잡았어요! 도둑 차가 멈춥니다', 2600); X.tone(1040, .3, .1, 'triangle'); }
      } else if (C.ph === 'stop') {
        want = C.bend > .05 ? 4 : 0;
        if (t.v < .05 && C.t > .8 && (!P.air && !(P.h > .5) || C.t > 9)) {   // 하늘을 날던 경찰차는 내려앉을 때까지 기다린다. 옥상이나 물 위라 못 내리면 도둑 옆에서 나타난다
          C.ph = 'arrest'; C.t = 0; const L = [t.x + Math.sin(t.a) * 1.3, t.y - Math.cos(t.a) * 1.3]; Object.assign(thug, { x: L[0], y: L[1], a: t.a + Math.PI, on: true, sit: 0, wave: 0, amp: 0 }); const b = me, l = b.a - H; Object.assign(cop, { x: b.x + Math.cos(l) * 1.3, y: b.y + Math.sin(l) * 1.3, a: b.a, on: true, sit: 0, wave: 0, amp: 0 }); if (P.h > .5) { cop.x = t.x - Math.cos(t.a) * 6; cop.y = t.y - Math.sin(t.a) * 6; } X.tone(95, .16, .3, 'sine'); }
      } else if (C.ph === 'arrest') {
        const bx = thug.x - Math.cos(t.a) * 1.15, by = thug.y - Math.sin(t.a) * 1.15, dx = bx - cop.x, dy = by - cop.y, q = Math.hypot(dx, dy), go = q > .08; if (go) { const s = Math.min(q, (q > 6 ? 4.6 : 2.8) * dt); cop.x += dx / q * s; cop.y += dy / q * s; cop.a += ang(Math.atan2(dy, dx) - cop.a) * Math.min(1, 9 * dt); } else cop.a += ang(t.a - cop.a) * Math.min(1, 9 * dt);
        cop.run = q > 6 ? 1 : .3; cop.amp += ((go ? 1 : 0) - cop.amp) * Math.min(1, 8 * dt); cop.ph += (go ? 9 : 0) * dt; thug.wave += (1 - thug.wave) * Math.min(1, 5 * dt); if (!go && !C.e) { C.e = C.t; X.toast('도둑을 체포했어요', 2200); X.tone(784, .2, .1, 'triangle'); } if (C.e && C.t > C.e + 1.9 || C.t > 12) { C.e = 0; if (C.n < C.of) { next(me); return false; } C.ph = 'end'; return true; }
      }
      C.k += ((C.ph === 'change' && C.t < 2.7 ? 1 : 0) - C.k) * Math.min(1, 5 * dt);
      if (C.ph === 'run' || C.ph === 'stop') run(dt, want, me, C.ph === 'run' ? obs : null); aim(); if (C.ph === 'stop') see(me, true); return false;
    }
    // 도둑 차에 살짝 부딪히면 접촉으로 세지 않고 조금 더 빨리 잡힌다
    function touch(b, P) {
      if (!m || C.ph === 'change' || P.h > 1.6) return; const h = X.push(b, { x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W }); if (!h) return; P.x += h[0] * h[2]; P.y += h[1] * h[2]; if (bumpT < 0 && C.ph === 'run') { bumpT = 1.5; C.g = Math.min(1, C.g + .08); t.v *= .88; X.jolt(); } P.v = Math.min(P.v, Math.max(0, t.v) + .4);
    }
    function draw(al, now, night) {
      if (!m) return; const k = was.x === undefined || Math.hypot(t.x - was.x, t.y - was.y) > 2 ? 1 : al, x = was.x === undefined ? t.x : was.x + (t.x - was.x) * k, y = was.y === undefined ? t.y : was.y + (t.y - was.y) * k, a = was.a === undefined ? t.a : was.a + ang(t.a - was.a) * k;
      t.m.root.position.set(x, 0, y); t.m.root.rotation.y = -a; for (const w of t.m.wheels) w.children[0].rotation.z = -t.roll / w.userData.r; t.m.head.emissiveIntensity = night ? 2 : 0; t.m.tail.emissiveIntensity = C.ph === 'stop' || C.ph === 'arrest' ? 2.4 : night ? 1 : .1; const f = (C.ph === 'stop' || C.ph === 'arrest') && now % 700 < 350 ? 2.4 : 0; t.m.blink.forEach(b => b.emissiveIntensity = f);
      pin.visible = C.ph === 'run'; pin.position.set(x, 3.1 + Math.sin(now / 160) * .22, y); pin.rotation.y = now / 400; X.flash(C.ph === 'change' ? C.t > 1.7 : C.ph !== '', now);
    }
    return Object.assign(C, { from, set, tick, touch, draw, box: () => t && m && { x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W }, busy: () => C.on && C.ph !== 'run' });
  }
  window.CHASE = { make, town, LOSE };
})();
