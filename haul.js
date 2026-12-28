// 쓰레기 수거: 앞 집게 팔로 쓰레기통을 끼워 운전석 위로 넘기고, 짐칸에 쏟은 뒤 제자리에 내려놓는다
(function () {
  const T = THREE, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  const D = 1.3, W = 1.8, H = 1.42, UP = 1.75, TIP = 2.6, NOSE = 4.7;   // 통의 깊이, 집게 구멍까지 넣은 폭, 높이, 팔과 통이 가장 많이 도는 각, 차 가운데에서 앞 끝까지
  const KIND = [['#2f7d4f', '#1f5838'], ['#2c6db5', '#1c4a80'], ['#c9762a', '#8e4f18']], BAG = ['#23262b', '#e9ebe6', '#3b6ea8', '#d8b04a', '#4d8f55', '#b9553d', '#8a6a48'];
  // 때(초): 집게 내밀기, 통에 맞추기, 들기, 쏟기, 내리기, 집게 넣기
  const T1 = .8, T2 = 1.3, T3 = 4, T4 = 5.7, T5 = 7.9, T6 = 8.6;
  function make(X) {
    const { box, cyl, merge } = X.kit, S = X.sfx, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: T.DoubleSide }), mesh = g => { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const bag = (r, x, y, z) => new T.IcosahedronGeometry(r, 1).scale(1, .8, 1.1).rotateY(rnd() * 6).translate(x, y, z), some = (n, r, w, d, y) => merge(Array.from({ length: n }, (_, i) => [bag(r * (.75 + rnd() * .5), (rnd() - .5) * w, y + rnd() * r * .7, (rnd() - .5) * d), BAG[i % BAG.length]]));
    const shape = KIND.map(([a, b]) => {
      const w = 1.36, t = .05, L = [[box(D, .06, w, 0, .16, 0), b], [box(t, H - .16, w, -D / 2 + t / 2, H / 2 + .08, 0), a], [box(t, H - .16, w, D / 2 - t / 2, H / 2 + .08, 0), a]];
      for (const z of [-1, 1]) { L.push([box(D, H - .16, t, 0, H / 2 + .08, z * (w / 2 - t / 2)), a], [box(D + .06, .08, .08, 0, H - .02, z * w / 2), b], [box(D - .1, .2, .04, 0, .7, z * (W / 2 - .02)), b], [box(D - .1, .04, .2, 0, .81, z * .78), b], [box(D - .1, .04, .2, 0, .59, z * .78), b]); for (const x of [-.32, .32]) L.push([box(.07, H - .3, .05, x, H / 2 + .05, z * (w / 2 + .02)), b]); for (const x of [-.48, .48]) L.push([cyl(.08, .06, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(x, .08, z * .5), '#17191c']); }
      for (const x of [-1, 1]) { L.push([box(.08, .08, w + .1, x * D / 2, H - .02, 0), b], [box(.05, .07, w, x * (D / 2 + .01), .45, 0), b]); for (let i = 0; i < 6; i++) L.push([box(.012, .1, .2, x * (D / 2 + .012), 1.16, -.5 + i * .2), i % 2 ? '#f1f2f1' : '#cf2a27']); }
      return { body: merge(L), lid: merge([-1, 1].flatMap(z => [[box(D + .06, .04, w / 2 - .02, -D / 2, 0, z * w / 4), '#2b2f34'], [box(D - .2, .03, .06, -D / 2, .03, z * w / 4), '#3d4248'], [box(.05, .05, .3, -D - .02, .02, z * w / 4), '#17191c']])) };
    }), junk = some(16, .23, .85, .95, H - .22), heapG = some(46, .27, 1.35, 1.8, .55), tick = merge([[box(.13, .42, .13, 0, 0, 0).rotateZ(.75).translate(-.26, .1, 0), '#2fe07c'], [box(.13, .85, .13, 0, 0, 0).rotateZ(-.65).translate(.12, .28, 0), '#2fe07c']]);
    const bits = Array.from({ length: 24 }, (_, i) => { const m = mesh(merge([[i % 3 ? bag(.12 + rnd() * .1, 0, 0, 0) : box(.26, .2, .16, 0, 0, 0), BAG[i % BAG.length]]])); m.visible = false; return { m, r: [rnd(), rnd(), rnd()], t: -1 }; });
    let bins = [], n = -1, t = 0, m = null, off = null, heap = null, fill = 0, host = null;
    const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const rest = b => { X.scene.add(b.g); b.g.position.set(b.x, 0, b.y); b.g.rotation.set(0, -b.a, 0); };
    function set(mm) {
      for (const b of bins) { b.g.removeFromParent(); } bins = []; n = -1; t = fill = 0; m = mm || null; for (const b of bits) { b.m.visible = false; b.t = -1; b.m.removeFromParent(); } if (heap) { heap.removeFromParent(); heap = null; } const A = X.arms(); if (A) A.set(0, 0, 0); if (!m) return;
      host = X.hull(); heap = mesh(heapG); heap.position.set(.62, 1.3, 0); heap.visible = false; host.add(heap); for (const b of bits) host.add(b.m);
      bins = m.bins.map(([x, y, a, k]) => { const g = new T.Group(), lid = mesh(shape[k].lid), full = mesh(junk), ok = new T.Mesh(tick, new T.MeshBasicMaterial({ vertexColors: true })); lid.position.set(D / 2, H + .03, 0); lid.rotation.z = -.2; ok.position.y = 2.2; ok.visible = false; g.add(mesh(shape[k].body), lid, full, ok); const b = { x, y, a, g, lid, full, ok, done: false }; rest(b); return b; });
    }
    // 차 앞에 선 통의 자리를 차 기준으로 잰다: 앞 끝에서 떨어진 거리, 옆으로 비낀 거리, 돌아간 각
    function grab(k) { const b = bins[k], c = X.body(), dx = b.x - c.x, dy = b.y - c.y, [u, v] = rot(dx, dy, -c.a); n = k; t = 0; off = { g: u - D / 2 - NOSE, v, a: ang(b.a - c.a) }; S.servo(0, T1, 240, 420, .05); }
    const pose = () => {
      const up = ease((t - T2) / (T3 - T2)) - ease((t - T4) / (T5 - T4)), jolt = t > T3 && t < T4 ? Math.max(0, Math.sin((t - T3) * 9)) * .05 * ease((T4 - t) / .4) : 0, th = UP * up - jolt, out = ease(t / T1) - ease((t - T5) / (T6 - T5));
      const q = ease((t - T1) / (T2 - T1)) - ease((t - T5 + .35) / .35);   // 통이 집게에 맞춰 선 정도
      return { th, ph: Math.max(0, TIP * ease((th - .45) / (UP - .45))) - jolt * 2, q, gap: Math.max(.08, off.g) * (1 - q) + .1 * q, out };
    };
    const past = (x, dt) => t >= x && t - dt < x;
    // 다 비우고 내려놓으면 true
    function step(dt) {
      if (n < 0) return false; t += dt;
      if (past(T1, dt)) S.clank(0, .3, 1100); if (past(T2, dt)) { S.clank(0, .35, 800); S.servo(0, T3 - T2, 110, 260, .09); } if (past(T3 - .5, dt)) S.clank(0, .3, 1500);
      for (const x of [T3 + .15, T3 + .55, T3 + .95]) if (past(x, dt)) { S.thump(.18); S.clank(.04, .16, 700 + x * 90); } if (past(T4, dt)) S.servo(0, T5 - T4, 240, 110, .08); if (past(T5, dt)) { S.thump(.3); S.servo(0, T6 - T5, 420, 240, .045); }
      const b = bins[n], pour = T3 - .35; if (t > pour) b.done = true; if (t > pour && t < T4 - .4) fill = Math.min(1, fill + dt / (T4 - .4 - pour) / m.bins.length);
      bits.forEach((k, i) => { const at = pour + i / bits.length * 1.15; if (past(at, dt)) { const p = pose(), A = X.arms(), [tx, ty] = rot(A.TB[0] - A.PV[0], A.TB[1] - A.PV[1], p.th), [bx, by] = rot(NOSE - A.TB[0] + p.gap + D / 2 + (k.r[0] - .5) * .8, H - .8, p.ph); k.t = 0; k.p = [A.PV[0] + tx + bx, A.PV[1] + ty + by, (k.r[1] - .5) * 1.1]; k.v = [(.62 - k.p[0]) * 1.3, -.4, 0]; } if (k.t >= 0) { k.t += dt; k.v[1] -= 9.8 * dt; for (let j = 0; j < 3; j++) k.p[j] += k.v[j] * dt; if (k.p[1] < 1.75) k.t = -1; } });
      if (t < T6) return false; b.ok.visible = true; b.lid.rotation.z = 0; rest(b); X.arms().set(0, 0, 0); n = -1; return true;
    }
    function draw(now) {
      if (!m) return; for (const b of bins) if (b.ok.visible) b.ok.rotation.y = now / 700;
      heap.visible = fill > 0; heap.scale.set(1, .25 + fill * .85, 1); for (const k of bits) { k.m.visible = k.t >= 0; if (k.t >= 0) { k.m.position.set(...k.p); k.m.rotation.set(k.t * 5 * k.r[0], k.r[1] * 6, k.t * 6 * k.r[2]); } }
      if (n < 0) return; const b = bins[n], p = pose(), A = X.arms(), hold = t >= T1 && t < T5; A.set(p.th, p.ph, p.out * (p.gap + D + NOSE - A.TB[0]));
      b.full.visible = t < T3 - .3; b.lid.rotation.z = b.done ? -Math.max(0, p.ph - 1.4) * 1.05 - (t > T3 && t < T4 ? Math.sin(t * 9) * .08 : 0) : -.2 - Math.max(0, p.ph - 1.4) * .9;
      if (hold) { const h = X.hull().position.y * (1 - ease((t - T2) / .5) + ease((t - T5 + .5) / .5)); if (b.g.parent !== A.fork) A.fork.add(b.g); b.g.position.set(NOSE - A.TB[0] + p.gap + D / 2, -A.TB[1] - h, off.v * (1 - p.q)); b.g.rotation.set(0, -off.a * (1 - p.q), 0); } else if (b.g.parent !== X.scene) rest(b);
    }
    return { set, grab, tick: step, draw, busy: () => n >= 0, left: () => bins.filter(b => !b.done), obs: () => bins.map(b => ({ x: b.x, y: b.y, a: b.a, w: D, h: W, tall: 1.5, kind: 'dump' })), state: () => ({ n, t, fill }) };
  }
  window.HAUL = { make };
})();
