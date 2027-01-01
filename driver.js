// 운전자가 운전석 문으로 타고 내린다. 문은 차 모형에서 그 자리의 면을 그대로 오려 만들어 어느 차에나 꼭 맞는다
(function () {
  const T = THREE;
  // [문 뒤쪽 x, 문 앞쪽(경첩) x, 문 아래 높이]. 차 가운데가 0, 앞이 +
  const DOOR = { truck: [.72, 1.72, .5], hatch: [-.12, .84, .36], sedan: [0, 1, .36], suv: [0, 1, .42], sport: [-.35, .8, .34], coupe: [-.02, 1, .42], ix: [-.02, 1, .42], ys: [-.28, .95, .36], van: [.32, 1.32, .4], grand: [.13, 1.2, .32], carni: [-.2, 1.02, .34], mini: [.08, .92, .34], boxy: [0, 1.02, .46], cab: [-.38, .98, .36], jet: [-.12, .95, .34], tank: [1.72, 2.62, 1], arti: [3.4, 4.4, .46], trash: [2.7, 3.6, 1.2], parcel: [2.51, 3.54, 1.16], cng: [4.06, 5, .5], steel: [.09, 1.15, .49], n74: [-.62, .77, .24], taxi: [-.58, .72, .32] };
  // 삼각형들을 x·y 범위로 잘라 왼쪽 면만 남긴다
  function cut(mesh, D, hw) {
    const g = mesh.geometry, A = g.attributes, ix = g.index, n = ix ? ix.count : A.position.count, names = ['position', 'normal', 'color', 'uv'].filter(k => A[k]), out = {}; for (const k of names) out[k] = [];
    const at = i => { const v = {}; for (const k of names) { const a = A[k], q = []; for (let c = 0; c < a.itemSize; c++) q.push([a.getX, a.getY, a.getZ, a.getW][c].call(a, i)); v[k] = q; } for (let c = 0; c < 3; c++) v.position[c] += mesh.position.getComponent(c); return v; };
    const lerp = (a, b, t) => { const v = {}; for (const k of names) v[k] = a[k].map((x, i) => x + (b[k][i] - x) * t); return v; };
    const clip = (P, ax, lim, s) => { const R = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], da = (a.position[ax] - lim) * s, db = (b.position[ax] - lim) * s; if (da >= 0) R.push(a); if (da * db < 0) R.push(lerp(a, b, da / (da - db))); }); return R; };
    const ps = A.position;
    for (let i = 0; i < n; i += 3) {
      const I = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k), x = I.map(k => ps.getX(k) + mesh.position.x), z = I.map(k => ps.getZ(k) + mesh.position.z);
      if (Math.max(...x) < D[0] || Math.min(...x) > D[1] || Math.max(...z) > -hw * .45 || Math.min(...z) < -hw - .03) continue;
      let P = I.map(at); const [a, b, c] = P.map(v => v.position), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (nz > -.35 * Math.hypot(nx, ny, nz) || !nz) continue;
      P = clip(clip(clip(P, 0, D[0], 1), 0, D[1], -1), 1, D[2], 1); for (let k = 2; k < P.length; k++) for (const v of [P[0], P[k - 1], P[k]]) for (const m of names) out[m].push(...v[m]);
    }
    if (!out.position.length) return null; const q = new T.BufferGeometry(); for (const k of names) q.setAttribute(k, new T.Float32BufferAttribute(out[k], A[k].itemSize)); return q;
  }
  const darkM = new T.MeshStandardMaterial({ color: '#15171b', roughness: .9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), backM = new T.MeshStandardMaterial({ color: '#2b2e34', roughness: .85, side: T.BackSide });
  function makeDoor(car, type, hw) {
    const D = DOOR[type], hole = new T.Group(), leaf = new T.Group(); hole.position.z = -.006; leaf.position.set(D[1], 0, -hw + .04);
    for (const m of car.hull.children) { if (!m.isMesh || m.material.transparent || m.material.blending === T.AdditiveBlending || !m.geometry.attributes.normal || m.rotation.x || m.rotation.y || m.rotation.z) continue; const g = cut(m, D, hw); if (!g) continue; hole.add(new T.Mesh(g, darkM)); const h = g.clone().translate(-D[1], 0, hw - .055); const o = new T.Mesh(h, m.material); o.castShadow = true; leaf.add(o, new T.Mesh(h, backM)); }
    const G = new T.Group(); G.add(hole, leaf); G.visible = false; car.hull.add(G); return { G, leaf, D, free() { car.hull.remove(G); G.traverse(o => o.geometry && o.geometry.dispose()); } };
  }

  function make(X) {
    const p = X.add('hood', { top: '#2f6fae', bot: '#23262b' }); p.on = false; p.run = 0;
    // ph: '' 운전 중, out 내리는 중, walk 걷는 중, to 차로 가는 중, in 타는 중
    const F = { on: false, ph: '', t: 0, x: 0, y: 0, a: 0, v: 0, k: 0, open: 0 }; let door = null, owner = null, way = [], prev = {};
    const loc = (u, v) => { const b = X.body(); return [b.x + Math.cos(b.a) * u - Math.sin(b.a) * v, b.y + Math.sin(b.a) * u + Math.cos(b.a) * v]; }, inv = (x, y) => { const b = X.body(), dx = x - b.x, dy = y - b.y; return [dx * Math.cos(b.a) + dy * Math.sin(b.a), -dx * Math.sin(b.a) + dy * Math.cos(b.a)]; };
    const seat = () => (DOOR[X.type()][0] + DOOR[X.type()][1]) / 2 - .08, hw = () => X.car().W / 2, OUT = () => -hw() - .62;
    const ready = () => { if (owner !== X.model()) { door = makeDoor(X.model(), X.type(), hw()); owner = X.model(); } };
    const free = (x, y, r = .26) => !X.solid(x, y).some(o => X.push({ x, y, a: 0, w: r * 2, h: r * 2 }, o));
    const e = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), set = n => { F.ph = n; F.t = 0; };
    function toggle() {
      if (F.ph === 'walk') { const [u, v] = inv(F.x, F.y), K = X.car(); if (Math.abs(u) > K.L / 2 + 4 || Math.abs(v) > K.W / 2 + 4) return X.toast('차 가까이로 가서 누르세요'); route(u, v); set('to'); return; }
      if (F.ph === 'to') return set('walk'); if (F.ph) return;
      const no = X.cannot(); if (no) return X.toast(no); const [x, y] = loc(seat(), OUT()); if (!free(x, y)) return X.toast('운전석 쪽이 막혀서 내릴 수 없어요. 조금 옮겨 주세요', 2600);
      ready(); F.on = true; F.a = X.body().a; [F.x, F.y] = loc(seat(), -hw() * .5); prev = {}; set('out'); X.mode(true); X.click();
    }
    // 차를 돌아서 운전석 문 앞까지 가는 길. 왼쪽에 있으면 곧장 간다
    function route(u, v) { const K = X.car(), s = seat(), o = OUT(); way = []; if (v > -hw() - .3) { const f = u > 0 || K.tr ? 1 : -1, c = f * (K.L / 2 + .6); if (Math.abs(u) < K.L / 2 + .3 && v > 0) way.push([c, Math.max(v, hw() + .6)]); way.push([c, o]); } way.push([s, o]); }
    function sit() { F.on = false; set(''); F.k = 0; p.on = false; p.sit = p.h = 0; F.open = 0; if (door) door.G.visible = false; X.mode(false); }
    function stop() { if (F.on) sit(); if (owner !== X.model()) { door = null; owner = null; } }
    function move(dx, dy) {
      F.x += dx; F.y += dy; const L = X.solid(F.x, F.y);
      for (let n = 0; n < 2; n++) for (const o of [...L, ...X.mine()]) { const h = X.push({ x: F.x, y: F.y, a: 0, w: .5, h: .5 }, o); if (h) { F.x += h[0] * h[2]; F.y += h[1] * h[2]; } }
    }
    const turnTo = (a, dt, k = 9) => { F.a += Math.atan2(Math.sin(a - F.a), Math.cos(a - F.a)) * Math.min(1, k * dt); };
    function tick(dt, jx, jy, cam) {
      if (!F.on) return; prev = { x: F.x, y: F.y, a: F.a }; F.t += dt; const b = X.body(), left = b.a - Math.PI / 2, high = X.car().tr ? X.car().tr.step || 1 : 0; let v = 0, open = 0; F.k = Math.min(1, F.k + dt * 1.6);
      if (F.ph === 'out') {                               // 문이 열리고, 몸을 돌려 내린 뒤 문을 닫는다
        const m = e((F.t - .5) / .95); open = e(F.t / .5) * (1 - e((F.t - 1.6) / .45)); p.on = F.t > .3; p.sit = 1 - e((F.t - .55) / .6); p.h = high * (1 - m); [F.x, F.y] = loc(seat() + .5 * e((F.t - 1.5) / .4), -hw() * .5 + (OUT() + hw() * .5) * m); F.a = left; v = m > 0 && m < 1 ? .9 : 0; if (F.t > 2.1) { X.click(); set('walk'); }
      } else if (F.ph === 'in') {
        const m = 1 - e((F.t - .45) / .8); open = e(F.t / .45) * (1 - e((F.t - 1.45) / .4)); p.on = F.t < 1.4; p.sit = e((F.t - .7) / .5); p.h = high * (1 - m); [F.x, F.y] = loc(seat(), -hw() * .5 + (OUT() + hw() * .5) * m); turnTo(F.t < .5 ? left + Math.PI : left + Math.PI * (1 - .5 * p.sit), dt, 8); v = m > 0 && m < 1 ? .9 : 0; if (F.t > 1.9) { X.click(); return sit(); } F.k = Math.min(F.k, 1 - e((F.t - 1.2) / .7) * .999);
      } else if (F.ph === 'to') {
        const w = way[0], [x, y] = loc(...w), dx = x - F.x, dy = y - F.y, d = Math.hypot(dx, dy); if (Math.hypot(jx, jy) > .3 && F.t > .4) set('walk'); else if (F.t > 7) [F.x, F.y] = loc(...way[way.length - 1]), way = [];
        else if (d < .12) way.shift(); else { v = Math.min(2.2, .6 + d * 2); turnTo(Math.atan2(dy, dx), dt); move(dx / d * Math.min(d, v * dt), dy / d * Math.min(d, v * dt)); } if (!way.length && F.ph === 'to') { ready(); set('in'); X.click(); }
      } else {
        const l = Math.min(1, Math.hypot(jx, jy)); v = l < .12 ? 0 : l > .85 ? 4 : 1.7 * Math.min(1, l * 1.5); if (v) { const a = cam + Math.atan2(jx, jy), x0 = F.x, y0 = F.y; turnTo(a, dt); move(Math.cos(a) * v * dt, Math.sin(a) * v * dt); if (!X.land(F.x, F.y)) { F.x = x0; F.y = y0; } } else move(0, 0);
      }
      F.v += (v - F.v) * Math.min(1, 9 * dt); F.open = open; p.run = e((F.v - 2) / 1.6); p.amp += ((v ? Math.min(1, .35 + F.v * .45) : 0) - p.amp) * Math.min(1, 9 * dt); p.ph += F.v * (4.8 - p.run * 1.5) * dt * (F.v > .05 ? 1 : 0);
    }
    function draw(al) {
      if (door && owner === X.model()) { door.G.visible = F.open > .002; door.leaf.rotation.y = -F.open * 1.08; } if (!F.on) return null;
      const n = prev.x === undefined || Math.hypot(F.x - prev.x, F.y - prev.y) > 1, x = n ? F.x : prev.x + (F.x - prev.x) * al, y = n ? F.y : prev.y + (F.y - prev.y) * al, a = n ? F.a : prev.a + Math.atan2(Math.sin(F.a - prev.a), Math.cos(F.a - prev.a)) * al; p.x = x; p.y = y; p.a = a; return { x, y, a };
    }
    return { F, p, toggle, tick, draw, stop, near: () => { const [u, v] = inv(F.x, F.y), K = X.car(); return Math.abs(u) < K.L / 2 + 4 && Math.abs(v) < K.W / 2 + 4; } };
  }
  window.DRIVER = { make, DOOR };
})();
