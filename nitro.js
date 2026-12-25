// 드리프트와 부스터: 미끄러지는 만큼 게이지가 차고, 부스터를 쓰면 줄어든다
(function () {
  const T = THREE, FULL = 3, LAST = 2.8, SEG = 220;       // 알맞게 미끄러져서 가득 채우는 시간, 가득 찬 부스터가 가는 시간(초)
  function make(X) {
    const N = { g: 0, on: false, dr: false, k: 0, slip: 0 }; let dry = 0, told = false, heat = 0, n = 0, last = null, gapT = 0, puffT = 0;
    // 타이어 자국
    const pos = new Float32Array(SEG * 2 * 18), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); const marks = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#0c0d10', transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); marks.frustumCulled = false; X.scene.add(marks);
    const smoke = Array.from({ length: 64 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: X.puff, color: '#eef1f4', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; X.scene.add(m); return { m, t: 1 }; });
    // 뒤로 뿜는 불꽃
    const cone = (r, l, c, o) => new T.Mesh(new T.ConeGeometry(r, l, 14, 1, true).rotateZ(Math.PI / 2).translate(-l / 2, 0, 0), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    const jets = [-1, 1].map(s => { const g = new T.Group(); g.add(cone(.17, 1.9, '#2a7bff', .55), cone(.1, 1.15, '#bfe6ff', .9)); g.s = s; g.visible = false; X.scene.add(g); return g; });
    function reset() { N.on = N.dr = false; last = null; }
    // want: 드리프트 누름, push: 부스터 누름, ok: 지금 바퀴로 달리는 차인지
    function tick(dt, P, wheel, gear, want, push, ok) {
      dry -= dt; const s = Math.hypot(P.v, P.u || 0);
      if (!ok || gear < 1) N.dr = false; else if (N.dr) N.dr = !!want && s > 4 && P.v > 0; else N.dr = !!want && P.v > 6 && Math.abs(wheel) > .18;
      N.slip = ok && P.v > 3 ? Math.atan2(P.u || 0, P.v) : 0; const a = Math.abs(N.slip);
      if (N.dr && a > .12) { const b = N.g; N.g = Math.min(1, N.g + dt / FULL * Math.min(1.25, a / .35) * Math.min(1, s / 11)); if (N.g === 1 && b < 1) { X.tone(880, .12, .1, 'triangle'); setTimeout(() => X.tone(1320, .25, .1, 'triangle'), 110); X.toast('부스터가 가득 찼어요!'); } }
      const go = !!push && ok && gear > 0 && N.g > 0 && X.fit(); if (go && !N.on) X.whoosh(); N.on = go; if (go) N.g = Math.max(0, N.g - dt / LAST);
      if (push && ok && !go && !N.held && dry <= 0) { dry = 2.5; X.toast(!X.fit() ? '차가 고장나 부스터를 쓸 수 없어요' : gear < 1 ? '전진 기어에서 쓸 수 있어요' : '부스터가 비었어요. 드리프트로 채우세요'); } N.held = push && (go || N.held || dry > 0);
      N.k += ((go ? 1 : 0) - N.k) * Math.min(1, 9 * dt); heat += ((ok && (N.dr || a > .2) && s > 4 ? Math.min(1, a / .3) : 0) - heat) * Math.min(1, 10 * dt); N.heat = heat;
    }
    function draw(dt, c, K, H, P, paused) {
      const f = [Math.cos(c.a), Math.sin(c.a)], at = (u, v) => [c.x + f[0] * u - f[1] * v, c.y + f[1] * u + f[0] * v], rx = -K.base / 2, hw = K.W / 2 - .17, skid = heat > .3 && !(P.h > .1) && !paused;
      if (skid) {
        const now = [-1, 1].map(s => at(rx, s * hw)), w = .1; if (last && Math.hypot(now[0][0] - last[0][0], now[0][1] - last[0][1]) > .28) {
          if (Math.hypot(now[0][0] - last[0][0], now[0][1] - last[0][1]) < 3) { for (let i = 0; i < 2; i++) { const [ax, ay] = last[i], [bx, by] = now[i], l = Math.hypot(bx - ax, by - ay) || 1, px = -(by - ay) / l * w, py = (bx - ax) / l * w, y = H + .035, p0 = last.e ? last.e[i] : [ax + px, ay + py, ax - px, ay - py], e = [bx + px, by + py, bx - px, by - py]; pos.set([p0[0], y, p0[1], p0[2], y, p0[3], e[0], y, e[1], e[0], y, e[1], p0[2], y, p0[3], e[2], y, e[3]], n % (SEG * 2) * 18); n++; (now.e = now.e || [])[i] = e; } geo.attributes.position.needsUpdate = true; } last = now;
        } else if (!last) last = now;
        puffT -= dt; if (puffT <= 0) { puffT = .025; for (const p of now) { const q = smoke.find(q => q.t >= 1); if (!q) break; q.t = 0; q.x = p[0]; q.y = p[1]; q.h = H; q.r = Math.random(); q.vx = f[0] * P.v * .22; q.vy = f[1] * P.v * .22; } }
      } else last = null;
      for (const q of smoke) { if (q.t < 1 && !paused) q.t += dt * 1.15; q.m.visible = q.t < 1; if (!q.m.visible) continue; q.x += q.vx * dt; q.y += q.vy * dt; q.m.position.set(q.x, q.h + .25 + q.t * 1.1, q.y); q.m.scale.setScalar(.6 + q.t * 2.6 + q.r * .5); q.m.material.opacity = (1 - q.t) * Math.min(1, q.t * 14) * .7; }
      for (const g of jets) { g.visible = N.k > .04; if (!g.visible) continue; const [x, y] = at(-K.L / 2 + .06, g.s * K.W * .27), k = N.k * (.8 + Math.random() * .35); g.position.set(x, H + .36, y); g.rotation.y = -c.a; g.scale.set(k, .6 + N.k * .5, .6 + N.k * .5); }
    }
    return Object.assign(N, { tick, draw, reset });
  }
  window.NITRO = { make };
})();
