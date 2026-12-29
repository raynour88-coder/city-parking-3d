// 시내 풍경: 신호등, 신호를 지키는 차, 인도와 횡단보도를 걷는 사람, 정류장과 벤치 같은 거리 시설.
(function () {
  const T = THREE, { CARS, ROADS } = RULES, H = Math.PI / 2, STOP = 11.6, LANE = 2.4, RUN = 90 - STOP * 2;
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], ang = a => Math.atan2(Math.sin(a), Math.cos(a)), C = c => new T.Color(c);
  const NPC = { bus: { L: 11, W: 2.5, base: 5.6, tall: 3.2 }, moto: { L: 1.9, W: .8, base: 1.3, tall: 1.7 } };

  // ── 신호: 방향마다 차례로 직진과 좌회전이 함께 켜지고, 끝에 모든 횡단보도가 한꺼번에 켜진다 ──
  const GREEN = 6.5, AMBER = 1.6, WALK = 14, seat = [], N = (i, j) => i >= 0 && j >= 0 && i < 3 && j < 3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const ap = [0, 1, 2, 3].filter(h => N(i - DX[h], j - DY[h])); seat.push({ i, j, ap, T: ap.length * (GREEN + AMBER) + WALK, o: (i * 7 + j * 11) }); }
  const at = (i, j) => seat[i * 3 + j], clock = (s, t) => ((t + s.o) % s.T + s.T) % s.T;
  const light = (s, h, t) => { const q = clock(s, t), k = s.ap.indexOf(h), r = q - k * (GREEN + AMBER); return k < 0 || r < 0 || r >= GREEN + AMBER ? 'r' : r < GREEN ? 'g' : 'y'; };
  const walk = (s, t) => { const r = clock(s, t) - s.ap.length * (GREEN + AMBER); return r < 0 ? 0 : r < 4 ? 2 : r < WALK - 1 ? 1 : 0; };   // 2 건너기 시작, 1 깜박임, 0 멈춤

  // ── 도심 차들 ──
  const curve = (x, y, a, parts, s) => { for (const [L, k] of parts) { const q = Math.min(s, L); if (k) { x += (Math.sin(a + k * q) - Math.sin(a)) / k; y -= (Math.cos(a + k * q) - Math.cos(a)) / k; a += k * q; } else { x += Math.cos(a) * q; y += Math.sin(a) * q; } if (s <= L) break; s -= L; } return { x, y, a }; };
  const TURN = { 0: [[STOP * 2, 0]], 1: [[3.7, 0], [5.5 * H, 1 / 5.5], [3.7, 0]], [-1]: [[6, 0], [8 * H, -1 / 8], [6, 0]] }, tLen = d => TURN[d].reduce((s, p) => s + p[0], 0);
  const begin = (i, j, h) => [ROADS[i] - DX[h] * (90 - STOP) - DY[h] * LANE, ROADS[j] - DY[h] * (90 - STOP) + DX[h] * LANE];   // (i, j)로 들어가는 차로의 시작
  const front = t => { const c = t.c, h = c.h; if (!c.turn) { const [x, y] = begin(c.i, c.j, h), o = c.off || 0; return { x: x + DX[h] * c.s - DY[h] * o, y: y + DY[h] * c.s + DX[h] * o, a: h * H }; } const [x, y] = [ROADS[c.i] - DX[h] * STOP - DY[h] * LANE, ROADS[c.j] - DY[h] * STOP + DX[h] * LANE]; return curve(x, y, h * H, TURN[c.d], c.s); };
  const choose = t => { const c = t.c, L = [0, 1, -1].filter(d => { const h = (c.h + d + 4) % 4; return N(c.i + DX[h], c.j + DY[h]); }); if (t.ring) return L.includes(-1) && !L.includes(0) ? -1 : L.includes(0) ? 0 : L[0]; const w = L.map(d => d ? 1 : 1.8); let r = Math.random() * w.reduce((a, b) => a + b, 0); return L[w.findIndex(v => (r -= v) <= 0)] ?? L[0]; };
  function settle(t) { const f = front(t); t.fx = f.x; t.fy = f.y; t.a = f.a; t.x = f.x - Math.cos(f.a) * t.k.base / 2; t.y = f.y - Math.sin(f.a) * t.k.base / 2; t.ox = t.oy = 0; t.px = undefined; }
  function place(t, n) { const [i, j, h] = t.ring ? [[0, 0, 2], [0, 1, 1], [1, 2, 0], [2, 1, 3]][n % 4] : (() => { for (let q = n; ; q++) { const i = q % 3, j = (q * 5 / 3 | 0) % 3, h = q % 4; if (N(i - DX[h], j - DY[h])) return [i, j, h]; } })(); t.c = { i, j, h, s: 12 + (n * 17) % 40, turn: 0, d: 0, off: 0 }; t.c.d = choose(t); t.v = 7; t.stuck = 0; t.sig = 0; settle(t); }
  function reset(list) { list.forEach((t, n) => { let k = n; do place(t, k++); while (k < n + 40 && list.some((o, m) => m < n && Math.hypot(o.x - t.x, o.y - t.y) < 13)); }); }
  const clear = (list, x, y, r) => { list.forEach((t, n) => { let k = n + 5; while (Math.hypot(t.x - x, t.y - y) < r + t.k.L / 2 || list.some(o => o !== t && Math.hypot(o.x - t.x, o.y - t.y) < 9)) { place(t, k++); if (k > n + 80) break; } }); };
  // 앞을 보고 낼 수 있는 속도. bodies: 내 차, folk: 길 위의 사람
  function ahead(t, list, mine, folk) {
    const c = Math.cos(t.a), s = Math.sin(t.a), nose = t.k.L / 2; let want = 99;
    for (const o of mine) { const dx = o.x - t.x, dy = o.y - t.y, f = dx * c + dy * s, l = Math.abs(-dx * s + dy * c); if (f > 0 && f < nose + 14 && l < t.k.W / 2 + 1.5) want = Math.min(want, Math.max(0, (f - nose - 3.6) * 1.1)); }
    if (!(t.pass > 0)) for (const o of list) { if (o === t || o.off) continue; const dx = o.x - t.x, dy = o.y - t.y, f = dx * c + dy * s; if (f <= 0 || f > nose + 22) continue; const l = Math.abs(-dx * s + dy * c), same = Math.abs(Math.cos(o.a - t.a)); if (l < (t.k.W + o.k.W * same + o.k.L * .7 * (1 - same)) / 2 + .1) want = Math.min(want, Math.max(0, (f - nose - (same * o.k.L + (1 - same) * o.k.W) / 2 - 2) * .9)); }
    for (const p of folk) { const dx = p.x - t.x, dy = p.y - t.y, f = dx * c + dy * s, l = Math.abs(-dx * s + dy * c); if (f > 0 && f < nose + 9 && l < t.k.W / 2 + .7) want = Math.min(want, Math.max(0, (f - nose - 1.8) * 1.3)); }
    return want;
  }
  function drive(t, dt, now, list, mine, folk) {
    const c = t.c, over = (t.k.L - t.k.base) / 2; let want = Math.min(t.top, ahead(t, list, mine, folk)); t.pass = (t.pass || 0) - dt;
    if (!c.turn) {
      const left = RUN - c.s - over, st = light(at(c.i, c.j), c.h, now); if (left > -1 && (st === 'r' || st === 'y' && left > t.v * t.v / 8)) want = Math.min(want, Math.sqrt(Math.max(0, left - .6) * 5)); if (c.d) want = Math.min(want, Math.sqrt(20 + Math.max(0, left) * 5)); t.sig = left < 26 ? c.d : 0;
      if (t.ring && !t.skip) {                                 // 버스: 정류장 앞에서 갓길로 붙어 손님을 태운다
        const g = BUS.find(b => b.h === c.h && b.i === c.i && b.j === c.j), d = g ? g.s - c.s : 99; c.off += ((g && d < 20 && d > -9 && !c.done ? 1.35 : 0) - c.off) * (1 - Math.exp(-1.1 * dt * Math.min(1, t.v / 3))); if (g && !c.done) { if (d < 14) t.sig = 1; if (d > -.5) want = Math.min(want, Math.sqrt(Math.max(0, d) * 3.4)); if (d < .5) { want = 0; if ((c.wait = (c.wait || 0) + dt) > 6) { c.done = 1; } } } else if (g && c.done && d > -14) t.sig = -1;
      }
      if (!t.ring || t.skip) { const y = t.side && left > 16 ? 1 : 0; if (y || c.off) { c.off += ((y ? 2.1 : 0) - c.off) * (1 - Math.exp(-1.6 * dt * Math.min(1, Math.max(.4, t.v / 2)))); if (Math.abs(c.off) < .01) c.off = 0; } if (y) want = Math.min(want, c.off > 1.7 ? 0 : 4); }   // 사이렌이 다가오면 길 오른쪽으로 비켜선다
    } else if (c.d) { want = Math.min(want, t.ring ? 4.2 : 5); t.sig = c.d; } else t.sig = 0;
    t.v += Math.max(-7 * dt, Math.min(2.4 * dt, want - t.v)); if (t.v < .02) t.v = 0; c.s += t.v * dt;
    if (!c.turn && c.s > RUN) { c.s -= RUN; c.turn = 1; } else if (c.turn && c.s > tLen(c.d)) { c.s -= tLen(c.d); c.h = (c.h + c.d + 4) % 4; c.i += DX[c.h]; c.j += DY[c.h]; c.turn = 0; c.done = c.wait = 0; c.off = 0; c.d = choose(t); }
    if (c.turn && t.v < .3) { if ((t.stuck += dt) > 7) { t.stuck = 0; t.pass = 2.5; } } else t.stuck = 0;
    // 앞바퀴는 길을 따라가고 뒷바퀴는 끌려간다. 긴 차가 자연스럽게 돈다
    const f = front(t), b = t.k.base, rx = t.fx - Math.cos(t.a) * b, ry = t.fy - Math.sin(t.a) * b; t.fx = f.x; t.fy = f.y; if (t.v > 0) t.a = Math.atan2(f.y - ry, f.x - rx); t.x = f.x - Math.cos(t.a) * b / 2; t.y = f.y - Math.sin(t.a) * b / 2; if (t.ox || t.oy) { const m = mine[0], q = m && Math.hypot(m.x - t.x - t.ox, m.y - t.y - t.oy) < 8 ? 1 : Math.exp(-1.2 * dt); t.ox *= q; t.oy *= q; if (Math.hypot(t.ox, t.oy) < .01) t.ox = t.oy = 0; t.x += t.ox; t.y += t.oy; }   // 내 차에 밀려난 만큼. 멀어지면 제 차로로 돌아온다
    t.roll = ((t.roll || 0) + t.v * dt) % 1e3;
  }
  // 정류장: 바깥 순환로의 오른쪽 가장자리. s는 차로 시작부터 앞바퀴까지
  const BUS = [{ i: 0, j: 0, h: 2, s: 40 }, { i: 0, j: 1, h: 1, s: 40 }, { i: 1, j: 2, h: 0, s: 40 }, { i: 2, j: 0, h: 3, s: 40 }].map(b => { const [x, y] = begin(b.i, b.j, b.h), h = b.h; return { ...b, x: x + DX[h] * (b.s - 3) - DY[h] * (99.7 - 92.4), y: y + DY[h] * (b.s - 3) + DX[h] * (99.7 - 92.4), a: h * H }; });

  // ── 걷는 사람들 ──
  // 인도의 선은 길 중심에서 양쪽으로 하나씩, 가로세로 여섯 줄. 이웃한 두 줄 사이가 길이면 횡단보도다
  const line = (n, off) => ROADS[n >> 1] + (n & 1 ? off : -off), cross = (u, v, k) => (Math.min(u, v) & 1) === 0 && k > 0 && k < 5;
  const GROUPS = [['mom', 'boy'], ['mom', 'girl2'], ['grandpa', 'grandma'], ['man', 'lady'], ['teen', 'uni'], ['skirt', 'curly'], ['suit', 'office'], ['knit', 'girl', 'boy2'], ['sunhat', 'girl'], ['hood', 'knit'], ['hiker', 'uncle'], ['uni', 'uni'], ['uncle', 'mom'], ['boy', 'girl2'], ['worker', 'worker'], ['curly', 'boy2'], ['lady', 'office'], ['teen', 'teen'], ['grandpa', 'boy2'], ['hood', 'phone']];
  const LONE = ['suit', 'man', 'phone', 'lady', 'uncle', 'office', 'grandpa', 'sunhat', 'teen', 'curly', 'hiker', 'hood', 'uni', 'boy', 'knit', 'skirt', 'mom', 'grandma', 'worker', 'man', 'lady', 'suit', 'girl2', 'uncle', 'curly', 'hiker', 'phone', 'office', 'hood', 'skirt', 'runner', 'man', 'sunhat', 'teen', 'mom', 'knit', 'uni', 'suit', 'phone', 'runner'];
  function makeCrowd(scene, statics) {
    const P = PEOPLE.makePeople(scene), walkers = [], still = [], rnd = Math.random, grid = new Map(), key = (x, y) => Math.floor(x / 4) * 1009 + Math.floor(y / 4);
    for (const o of statics) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(o.x + i * 4, o.y + j * 4); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); }
    const team = kinds => { const L = kinds.map(k => P.add(k)), lead = L[0]; lead.mates = L.slice(1); lead.v = Math.min(...L.map(p => p.v)) * 1.03; const kid = /boy|girl/; lead.mates.forEach((m, i) => { m.dx = kid.test(m.kind) ? .05 : -.05; m.dy = (i % 2 ? -1 : 1) * (kid.test(m.kind) ? .46 : .6); m.lead = lead; }); walkers.push(lead); return lead; };
    for (const g of GROUPS) team(g); for (const k of LONE) team([k]);
    const LOOPS = [[[-10.3, 25], [-79.7, 25], [-79.7, 57], [-10.3, 57]], [[-45, 25], [-45, 10.3], [-79.7, 10.3], [-79.7, 25]]];
    const runners = ['runner', 'grandpa', 'curly', 'runner', 'sunhat', 'boy2'].map((k, n) => { const p = team([k]); p.loop = LOOPS[n % 2]; p.rev = n % 3 === 0; return p; });
    // 앉아 있거나 기다리는 사람
    const sit = (kind, x, y, a, s = 1) => { const p = P.add(kind); Object.assign(p, { x, y, a, sit: s, still: 1 }); still.push(p); return p; };
    for (const [n, b] of RULES.benches.entries()) { const K = [['grandpa', 'grandma'], ['knit'], ['hood', 'skirt'], ['sunhat'], ['phone'], ['mom', 'girl2']][n % 6]; K.forEach((k, i) => sit(k, b.x + Math.cos(b.a) * .06 - Math.sin(b.a) * (i - (K.length - 1) / 2) * .62, b.y + Math.sin(b.a) * .06 + Math.cos(b.a) * (i - (K.length - 1) / 2) * .62, b.a)); }
    for (const [n, b] of BUS.entries()) [['uni', 'grandma'], ['suit', 'curly', 'phone'], ['uncle', 'boy'], ['hiker', 'office', 'teen']][n].forEach((k, i) => sit(k, b.x + DX[b.h] * (i * 1.1 - 1) + DY[b.h] * .5, b.y + DY[b.h] * (i * 1.1 - 1) - DX[b.h] * .5, b.a - H + (rnd() - .5) * .9, 0).stop = 1);

    const begin = p => {
      p.off = 7.95 + rnd() * 2.6; p.sh = p.want = 0; p.sx = p.sy = 0; p.wait = 0; p.e = undefined;
      if (p.loop) { p.n = Math.floor(rnd() * p.loop.length); const a = p.loop[p.n], b = p.loop[(p.n + 1) % p.loop.length], f = rnd(); p.bx = a[0] + (b[0] - a[0]) * f; p.by = a[1] + (b[1] - a[1]) * f; if (!p.rev) p.n = (p.n + 1) % p.loop.length; }
      else { p.gx = Math.floor(rnd() * 6); p.gy = Math.floor(rnd() * 6); if (rnd() < .5) p.gx = 1 + Math.floor(rnd() * 4); else p.gy = 1 + Math.floor(rnd() * 4); p.bx = line(p.gx, p.off); p.by = line(p.gy, p.off); next(p); const f = rnd() * .9; if (!p.cw) { p.bx += (p.tx - p.bx) * f; p.by += (p.ty - p.by) * f; } }
      p.x = p.bx; p.y = p.by; p.a = Math.atan2((p.ty || 0) - p.by, (p.tx || 0) - p.bx); mates(p, 1);
    };
    // 멀어진 사람은 내 차 둘레의 보이지 않는 곳(뒤쪽이나 아주 먼 앞)에서 다시 걷기 시작한다
    const near = (p, x, y, c, s, first) => { for (let n = 0; n < 14; n++) { begin(p); const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < 82 && d > (first ? 9 : 26) && (first || d > 62 || dx * c + dy * s < -.2 * d) && !(p.cw && !p.hold)) return; } };
    const next = p => {                                   // 갈림길에서 되돌아가지 않는 쪽으로
      const L = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => [p.gx + u, p.gy + v]).filter(([x, y]) => x >= 0 && y >= 0 && x < 6 && y < 6 && !(x === p.ox && y === p.oy)), g = L[Math.floor(rnd() * L.length)];
      const along = g[0] !== p.gx; p.cw = along ? cross(p.gx, g[0], g[1]) : cross(p.gy, g[1], g[0]); p.node = p.cw ? (along ? at(Math.min(p.gx, g[0]) >> 1, g[1] >> 1) : at(g[0] >> 1, Math.min(p.gy, g[1]) >> 1)) : null; p.ox = p.gx; p.oy = p.gy; p.gx = g[0]; p.gy = g[1]; p.tx = line(g[0], p.off); p.ty = line(g[1], p.off); p.hold = !!p.cw;
    };
    const mates = (p, snap) => { for (const m of p.mates) { const c = Math.cos(p.a), s = Math.sin(p.a), x = p.x + c * m.dx - s * m.dy, y = p.y + s * m.dx + c * m.dy, k = snap ? 1 : .05, ox = m.x, oy = m.y; m.x = snap ? x : m.x + (x - m.x) * k; m.y = snap ? y : m.y + (y - m.y) * k; const go = Math.hypot(m.x - ox, m.y - oy); m.mv = snap ? 0 : go; m.a = snap ? p.a : m.a + ang((go * 90 > .3 ? Math.atan2(m.y - oy, m.x - ox) : p.a) - m.a) * .1; m.on = p.on; } };
    let wide = false, region = null, turnN = 0, folks = false; const road = [];   // folks: 걷는 사람은 택시 미션에서만 나온다
    const live = p => folks && (!wide || !p.loop && walkers.indexOf(p) % 2 === 0);
    function mode(w, r, x, y) { wide = w; region = r; for (const p of still) p.on = folks && !w; for (const p of walkers) { p.on = live(p); for (const m of p.mates) m.on = p.on; if (!p.on) continue; if (w) { p.sx = p.sy = p.sh = p.want = 0; region.stroll(p, x, y, 12); p.x = p.bx; p.y = p.by; mates(p, 1); } else if (p.loop) begin(p); else near(p, x, y, 1, 0, true); } }
    const show = (v, x, y) => { if (v !== folks) { folks = v; mode(wide, region, x, y); } };
    // car: 내 차 {x, y, a, w, h, v}. 사람은 스스로 비켜서고, 그래도 닿으면 밀려나 절대 깔리지 않는다. 비켜선 사람 수를 돌려준다
    function step(dt, now, car, cars) {
      road.length = 0; if (!folks) return 0; turnN++; if (!wide && dt) { const p = walkers[turnN % walkers.length]; if (!p.loop && !(p.cw && !p.hold) && Math.hypot(p.x - car.x, p.y - car.y) > 92) near(p, car.x, car.y, Math.cos(car.a), Math.sin(car.a)); } let scared = 0; const cc = Math.cos(car.a), cs = Math.sin(car.a), sp = Math.abs(car.v), dir = car.v < 0 ? -1 : 1;
      const dodge = (p, reach) => {
        const dx = p.x - car.x, dy = p.y - car.y; if (car.up || dx * dx + dy * dy > 900) return false; const u = (dx * cc + dy * cs) * dir, l = -dx * cs + dy * cc, W = car.h / 2, Q = car.w / 2; let hit = false;
        if (sp > .6 && u > 0 && u < Q + 1.2 + sp * 1.15 && Math.abs(l) < W + .75) { const s = Math.sign(l) || 1, q = Math.min(5.5, 1.6 + sp * .45) * dt; p.sx -= cs * s * q; p.sy += cc * s * q; p.jump = .35; hit = u < Q + 1.2 + sp * .7; }
        if (Math.abs(u) < Q + .3 && Math.abs(l) < W + .3) { const ou = Q + .3 - Math.abs(u), ol = W + .3 - Math.abs(l), s = Math.sign(l) || 1, a = Math.sign(u) || 1; if (ol < ou + 1 || sp > 1) { p.sx -= cs * s * ol; p.sy += cc * s * ol; } else { p.sx += cc * a * ou * dir; p.sy += cs * a * ou * dir; } p.jump = .35; hit = true; } if (hit && sp > 3) scared++; return hit;
      };
      for (let n = 0; n < walkers.length; n++) {
        const p = walkers[n]; if (!p.on) { if (wide && live(p) && (turnN + n) % 40 === 0) { region.stroll(p, car.x, car.y, 40); if (p.on) { p.x = p.bx; p.y = p.by; mates(p, 1); } } continue; } let v = p.v, tx, ty;
        if (wide) { const r = region.pace(p, 0, car.x, car.y); if (!r) { p.sx = p.sy = 0; region.stroll(p, car.x, car.y, 40); p.x = p.bx; p.y = p.by; mates(p, 1); continue; } p.hd = r; tx = p.bx + Math.cos(r); ty = p.by + Math.sin(r); }
        else { if (p.loop) [tx, ty] = p.loop[p.n]; else { tx = p.tx; ty = p.ty; } p.hd = Math.atan2(ty - p.by, tx - p.bx); }
        // 횡단보도 앞: 초록불이 켜질 때까지 기다린다
        if (p.hold && !wide) { if (walk(p.node, now) === 2) { p.hold = false; p.go = 1; } else { v = 0; if ((turnN + n * 3) % 12 === 0) { const c = Math.cos(p.hd), s = Math.sin(p.hd); for (const o of P.all) if (o !== p && o.lead !== p && o.on) { const dx = p.x - o.x, dy = p.y - o.y; if (dx * dx + dy * dy < .8) { const side = -dx * s + dy * c || n % 2 - .5; p.want = Math.max(-1.4, Math.min(1.4, p.want + Math.sign(side) * .22)); break; } } } } }
        const c = Math.cos(p.hd), s = Math.sin(p.hd);
        if (p.cw && !p.hold && !wide) { v = Math.max(v * 1.15, 1.32); road.push(p, ...p.mates); }
        if (v && (turnN + n * 3) % 12 === 0) {              // 나무, 가로등, 마주 오는 사람 비켜 가기
          const free = q => { let k = 0; for (const f of [.7, 1.5]) { const x = p.bx + c * f - s * q, y = p.by + s * f + c * q; for (const o of grid.get(key(x, y)) || []) if (Math.abs(o.x - x) < o.w / 2 + .33 && Math.abs(o.y - y) < o.h / 2 + .33) k += 8; for (const o of P.all) if (o !== p && o.lead !== p && o.on && Math.abs(o.x - x) < .5 && Math.abs(o.y - y) < .5) k += 3; } if (!wide && !p.loop) { const o = p.off + q; if (p.off - Math.abs(q) < 7.4 && Math.abs(q) > .8 || p.off + Math.abs(q) > 11.2) k += 1.5; } return k; };
          let best = 1e9; for (const q of [0, p.want, .55, -.55, 1, -1]) { const w = free(q) + Math.abs(q) * .8 + Math.abs(q - p.want) * .3; if (w < best) { best = w; p.want = q; } } p.jam = best > 7;
        }
        if (p.jam) v *= .35; const block = !car.up && Math.abs(car.x - p.x) < 9 && (() => { const dx = p.x + c * .9 - car.x, dy = p.y + s * .9 - car.y; return Math.abs(dx * cc + dy * cs) < car.w / 2 + .4 && Math.abs(-dx * cs + dy * cc) < car.h / 2 + .4; })();
        if (block) { v = 0; if ((p.wait += dt) > 2.5) { p.want = p.want > 0 ? -2.2 : 2.2; p.sh += Math.sign(p.want) * dt; v = .5; } } else p.wait = 0;
        for (const o of cars) if (!o.off && Math.abs(o.x - p.x) < 7 && Math.abs(o.y - p.y) < 7 && p.cw && !p.hold) { const dx = p.x + c - o.x, dy = p.y + s - o.y, a = Math.cos(o.a), b = Math.sin(o.a); if (Math.abs(dx * a + dy * b) < o.k.L / 2 + .3 && Math.abs(-dx * b + dy * a) < o.k.W / 2 + .3) v *= .15; }
        v *= Math.max(0, Math.cos(ang(p.hd - p.a))) ** 2;
        const run = p.jump > 0; if (run) { p.jump -= dt; v *= .3; } else { const l = Math.hypot(p.sx, p.sy), q = Math.min(l, .9 * dt); if (l > 1e-3) { p.sx -= p.sx / l * q; p.sy -= p.sy / l * q; } }
        dodge(p); p.sh += Math.max(-.9 * dt, Math.min(.9 * dt, p.want - p.sh));
        if (wide) region.pace(p, v * dt, car.x, car.y);
        else { p.bx += c * v * dt; p.by += s * v * dt; if (Math.hypot(tx - p.bx, ty - p.by) < Math.max(.06, v * dt * 1.1)) { p.bx = tx; p.by = ty; p.cw = false; if (p.loop) p.n = (p.n + (p.rev ? p.loop.length - 1 : 1)) % p.loop.length; else next(p); } }
        const nx = p.bx - s * p.sh + p.sx, ny = p.by + c * p.sh + p.sy, ox0 = p.x, oy0 = p.y, mv = Math.hypot(nx - ox0, ny - oy0) / dt; p.x = nx; p.y = ny; const face = mv > .3 ? Math.atan2(ny - oy0, nx - ox0) : p.hd; p.a += ang(face - p.a) * Math.min(1, (mv > 1.8 ? 16 : 8) * dt);
        gait(p, mv, dt); mates(p); for (const m of p.mates) { const ox = m.x, oy = m.y; m.sx = m.sy = 0; dodge(m); m.x += m.sx; m.y += m.sy; if (m.jump > 0) m.jump -= dt; if (dt) gait(m, m.mv / dt, dt); }
      }
      if (!wide) for (const p of still) { p.sx = p.sy = 0; if (!p.sit) { p.ox = p.ox ?? p.x; p.oy = p.oy ?? p.y; dodge(p); const mv = Math.hypot(p.sx, p.sy); p.x += p.sx; p.y += p.sy; if (!mv && p.jump > 0) p.jump -= dt; else if (!mv && Math.hypot(car.x - p.ox, car.y - p.oy) > 6) { p.x += (p.ox - p.x) * dt; p.y += (p.oy - p.y) * dt; } gait(p, mv / dt, dt); } }
      return scared;
    }
    const gait = (p, v, dt) => { v = Math.min(v, 4); const t = Math.min(1.35, v / 1.35 / Math.sqrt(p.s)); p.amp += ((v > .1 ? Math.max(.35, t) : 0) - p.amp) * Math.min(1, 8 * dt); p.ph = (p.ph + v * dt * 1.745 / p.s / Math.sin(.43 * Math.max(.35, p.amp))) % 6.28319; };
    return { P, step, mode, show, road, walkers, still, sync: (x, y, f) => P.sync(x, y, f) };
  }

  // ── 거리 시설의 모습 ──
  function build(scene, kit) {
    const { merge, box, cyl } = kit, up = [], glass = [], LAMP = [], WLK = [], P = (x, z, a) => (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v];
    const put = (at, w, h, d, u, y, v, c, a, to = up) => { const [x, z] = at(u, v); to.push([box(w, h, d, x, y, z, -a), c]); };
    for (const s of seat) {
      const cx = ROADS[s.i], cz = ROADS[s.j];
      for (const u of [-1, 1]) for (const v of [-1, 1]) {   // 모퉁이 기둥과 보행 신호
        const x = cx + u * 7.55, z = cz + v * 7.55; up.push([cyl(.1, 6.4, x, 3.2, z, 10, .075), '#8d9399'], [cyl(.2, .35, x, .17, z, 10), '#53575b'], [box(.32, .5, .2, x + .24 * u, 1.35, z), '#d8b13a']);
        for (const ax of [0, 1]) { const f = ax ? [0, -v] : [-u, 0], px = x + f[0] * .2, pz = z + f[1] * .2; if (Math.abs(ax ? x : z) > 97 ) continue; up.push([box(ax ? .36 : .22, .78, ax ? .22 : .36, px, 2.85, pz), '#1d2023']); for (const k of [0, 1]) WLK.push({ s, k, x: px + f[0] * .115, y: 3.04 - k * .37, z: pz + f[1] * .115, r: ax ? (v > 0 ? Math.PI : 0) : (u > 0 ? -H : H) }); }
      }
      for (const h of s.ap) {                              // 차량 신호: 건너편 오른쪽 기둥에서 팔을 뻗는다
        const fx = DX[h], fz = DY[h], rx = -fz, rz = fx, X = cx + fx * 7.55 + rx * 7.55, Z = cz + fz * 7.55 + rz * 7.55, a = h * H, A = P(X, Z, a);
        put(A, .11, .11, 5.4, 0, 6.1, -2.7, '#8d9399', a); put(A, .22, .42, 1.62, -.12, 6.1, -4.9, '#17191b', a); put(A, .05, .56, 1.78, .0, 6.1, -4.9, '#232629', a);
        const left = N(s.i + DX[(h + 3) % 4], s.j + DY[(h + 3) % 4]);
        for (let k = 0; k < 4; k++) { const [x, z] = A(-.24, -5.48 + k * .387); LAMP.push({ s, h, k, left, x, y: 6.1, z, r: -a - H }); }
      }
    }
    // 정류장, 벤치, 휴지통, 볼라드
    for (const b of BUS) { const A = P(b.x, b.y, b.a), g = '#4a4f55'; for (const u of [-2, 2]) for (const v of [-.65, .65]) put(A, .08, 2.5, .08, u, 1.25, v, g, b.a); put(A, 4.5, .1, 1.7, 0, 2.55, 0, '#5b6167', b.a); put(A, 4.5, .28, .06, 0, 2.62, -.86, '#1f7a4a', b.a); put(A, 3.9, 1.7, .03, 0, 1.35, .66, '#9fb8c4', b.a, glass); put(A, .03, 1.7, 1.2, 2, 1.35, 0, '#9fb8c4', b.a, glass); put(A, 2.2, .06, .4, -.6, .47, .38, '#8a6a48', b.a); for (const u of [-1.5, .3]) put(A, .06, .45, .34, u, .22, .38, g, b.a); put(A, .08, 2.9, .08, -2.9, 1.45, -.75, g, b.a); put(A, .06, .6, .6, -2.9, 2.7, -.75, '#1f5fd6', b.a); }
    for (const b of RULES.benches) { const A = P(b.x, b.y, b.a); for (const u of [-.16, 0, .16]) put(A, .13, .045, 1.7, u, .45, 0, '#9a7448', b.a); for (const y of [.62, .8]) put(A, .04, .12, 1.7, -.27, y, 0, '#9a7448', b.a); for (const v of [-.7, .7]) { put(A, .44, .05, .07, -.02, .41, v, '#2f3336', b.a); put(A, .05, .42, .07, .16, .21, v, '#2f3336', b.a); put(A, .05, .9, .07, -.24, .44, v, '#2f3336', b.a); } }
    for (const o of RULES.props) {
      if (o.kind === 'bin') up.push([cyl(.24, .75, o.x, .38, o.y, 14), '#5a6066'], [cyl(.26, .08, o.x, .78, o.y, 14), '#2f3336']);
      if (o.kind === 'pole') { up.push([cyl(.15, 9.2, o.x, 4.6, o.y, 10, .1), '#a09c93'], [cyl(.24, .8, o.x + .3 * (o.z ? 0 : 1), 7, o.y + (o.z ? .3 : 0), 12), '#7d8285']); for (const y of [8.7, 8]) up.push([box(o.z ? .1 : 1.7, .1, o.z ? 1.7 : .1, o.x, y, o.y), '#8a8f92']); }
    }
    for (const x of [-7.8, 7.8]) for (const z of [-1, 1]) for (const u of [0, 1.4, -1.4]) { /* 횡단보도 앞 볼라드 */ up.push([cyl(.09, .75, x + Math.sign(x) * .1, .38, z * (12.6 + u), 10), '#7f858a'], [cyl(.092, .1, x + Math.sign(x) * .1, .62, z * (12.6 + u), 10), '#d9b13b']); }
    // 전깃줄: 전봇대 사이를 늘어진 선으로 잇는다
    const wire = []; for (const L of RULES.lines) for (let i = 1; i < L.length; i++) for (const [o, y] of [[-.8, 8.75], [0, 8.75], [.8, 8.75], [-.6, 8.05], [.6, 8.05]]) { const a = L[i - 1], b = L[i], z = a.x === b.x; for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) wire.push(a.x + (b.x - a.x) * t + (z ? o : 0), y - Math.sin(t * Math.PI) * .75, a.y + (b.y - a.y) * t + (z ? 0 : o)); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#1c1e20' })));
    const m = new T.Mesh(merge(up), new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; scene.add(m); scene.add(new T.Mesh(merge(glass), new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .38, roughness: .08, metalness: .2 })));
    // 등불: 켜진 것만 밝다
    const inst = (geo, L) => { const me = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ toneMapped: false }), L.length), M = new T.Matrix4(); L.forEach((o, i) => { M.makeRotationY(o.r).setPosition(o.x, o.y, o.z); me.setMatrixAt(i, M); me.setColorAt(i, C('#000')); }); me.frustumCulled = false; scene.add(me); return me; };
    const flat = pts => { const g = new T.ShapeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p)))); return g; }, man = new T.PlaneGeometry(.17, .27), lampM = inst(new T.CircleGeometry(.15, 16), LAMP), walkM = inst(man, WLK); void flat;
    const ON = ['#ff2a1c', '#ffb81c', '#21e07f', '#21e07f'].map(C), OFF = ['#2b0d0b', '#2b210b', '#0a2418', '#0a2418'].map(C); let sigK = '';
    function lights(now) {
      const st = seat.map(s => [0, 1, 2, 3].map(h => light(s, h, now)).join('') + (walk(s, now) === 1 && now % 1 < .5 ? 3 : walk(s, now))), k = st.join(); if (k === sigK) return; sigK = k;
      LAMP.forEach((o, i) => { const v = st[o.s.i * 3 + o.s.j][o.h], on = o.k === 0 ? v === 'r' : o.k === 1 ? v === 'y' : v === 'g' && (o.k === 3 || o.left); lampM.setColorAt(i, (on ? ON : OFF)[o.k]); }); lampM.instanceColor.needsUpdate = true;
      WLK.forEach((o, i) => { const v = +st[o.s.i * 3 + o.s.j][4], g = v === 1 || v === 2, on = o.k ? g : !v; walkM.setColorAt(i, on ? ON[o.k ? 2 : 0] : OFF[o.k ? 2 : 0]); }); walkM.instanceColor.needsUpdate = true;
    }
    return { lights };
  }
  // 내 차가 빨간불에 정지선을 넘었는지: 넘는 순간 그 방향 신호를 돌려준다
  function ran(x0, y0, x, y, a, now) { const h = ((Math.round(a / H) % 4) + 4) % 4; if (Math.abs(ang(a - h * H)) > .5) return false; for (const s of seat) { if (!s.ap.includes(h)) continue; const cx = ROADS[s.i], cy = ROADS[s.j], f = (x, y) => (x - cx) * DX[h] + (y - cy) * DY[h], l = -(x - cx) * DY[h] + (y - cy) * DX[h]; if (l > .3 && l < 5 && f(x0, y0) < -10.6 && f(x, y) >= -10.6) return light(s, h, now) === 'r'; } return false; }
  // 도둑 차: 신호를 무시하고 정한 속도로 길을 따라 달아난다
  function flee(t, dt, want, brk) {
    const c = t.c; t.v += Math.max(-brk * dt, Math.min(4.2 * dt, want - t.v)); if (t.v < .02) t.v = 0; c.s += t.v * dt; if (!c.turn && c.s > RUN - 6) c.off *= Math.exp(-3 * dt);
    if (!c.turn && c.s > RUN) { c.s -= RUN; c.turn = 1; } else if (c.turn && c.s > tLen(c.d)) { c.s -= tLen(c.d); c.h = (c.h + c.d + 4) % 4; c.i += DX[c.h]; c.j += DY[c.h]; c.turn = 0; c.off = 0; c.d = choose(t); }
    const f = front(t), b = t.k.base, rx = t.fx - Math.cos(t.a) * b, ry = t.fy - Math.sin(t.a) * b; t.fx = f.x; t.fy = f.y; if (t.v > 0) t.a = Math.atan2(f.y - ry, f.x - rx); t.x = f.x - Math.cos(t.a) * b / 2; t.y = f.y - Math.sin(t.a) * b / 2; t.roll = (t.roll + t.v * dt) % 1e3;
  }
  // 이 차가 u미터 더 가면 있을 자리(차 가운데)
  const peek = (t, u) => { const c = { ...t.c, s: t.c.s + u }; if (!c.turn && c.s > RUN) { c.s -= RUN; c.turn = 1; } if (c.turn && c.s > tLen(c.d)) { c.s -= tLen(c.d); c.h = (c.h + c.d + 4) % 4; c.i += DX[c.h]; c.j += DY[c.h]; c.turn = 0; c.off = 0; } const f = front({ c }), k = Math.min(1, u / t.k.base), a = t.a + ang(f.a - t.a) * k; return { x: f.x - Math.cos(a) * t.k.base / 2, y: f.y - Math.sin(a) * t.k.base / 2, a }; };
  window.STREET = { peek, flee, settle, choose, NPC, BUS, reset, clear, drive, ahead, makeCrowd, build, light, walk, seat, ran, way: { begin, curve, TURN, tLen, at, N, RUN, STOP, LANE, DX, DY } };
})();
