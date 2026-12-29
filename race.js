// 고속도로 레이싱: 곧게 뻗은 1000m를 물결 SUV를 닮은 경주차들과 달린다. 길, 상대 차, 출발 신호, 순위를 맡는다
(function () {
  const T = THREE, LEN = 1000, LANE = [-5.4, -1.8, 1.8, 5.4], EDGE = 9.8, X0 = -160, X1 = 1560, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const KR = '"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif';
  // 상대 차의 색: [차체, 줄무늬, 번호]
  const LOOKS = [['#f4f5f6', '#1f5fd6', 11], ['#1b4f9f', '#ffd12e', 7], ['#22262c', '#ff5a1f', 23], ['#ffc928', '#1b1d21', 5], ['#0d8f86', '#f4f5f6', 88], ['#7a2fc4', '#c8f03c', 34], ['#e87a1c', '#f4f5f6', 61]];

  // ── 고속도로. region.js의 지역과 같은 모양으로 답한다 ──
  // x는 달리는 방향, y는 오른쪽. 내 차로 넷은 -7.2 ~ 7.2, 가운데 벽 너머는 맞은편 차로다
  function land(kit) {
    const { merge, box, cyl, look } = kit, root = new T.Group(), lam = o => new T.MeshLambertMaterial(o);
    let seed = 1000; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const uvw = (g, k) => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / k; u[i * 2 + 1] = -p.getZ(i) / k; } g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g; };
    const flat = (g, mat, order) => { mat.depthWrite = mat.depthTest = false; const m = new T.Mesh(g, mat); m.renderOrder = order; m.receiveShadow = true; root.add(m); return m; };
    const rect = (x0, x1, y0, y1, n = 1) => new T.PlaneGeometry(x1 - x0, y1 - y0, n, 1).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (y0 + y1) / 2);
    // 바닥: 풀밭, 갓길, 아스팔트 두 줄기
    flat(uvw(merge([[new T.PlaneGeometry(4200, 2400, 40, 24).rotateX(-Math.PI / 2).translate(600, 0, 0), '#fff']]), 3), look.grass(), -30);
    flat(uvw(merge([[rect(X0 - 500, X1 + 600, -36.5, 13.5, 60), '#b9b5a8']]), 2.2), look.asphalt(), -27);
    flat(uvw(merge([[rect(X0 - 500, X1 + 600, -EDGE - .6, EDGE + .2, 80), '#fff'], [rect(X0 - 500, X1 + 600, -34.6, -13, 80), '#f2f2f2']]), 2.2), look.asphalt(), -24);
    const mark = [], W = '#f1f3f2', Y = '#ffc928';
    for (const [y, c] of [[-7.2, Y], [7.2, W], [-16.6, Y], [-31, W]]) mark.push([rect(X0 - 500, X1 + 600, y - .09, y + .09, 40), c]);
    for (let x = X0 - 100; x < X1 + 300; x += 20) for (const y of [-3.6, 0, 3.6, -20.2, -23.8, -27.4]) mark.push([rect(x, x + 8, y - .08, y + .08), W]);
    const check = (x, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < 18; j++) mark.push([rect(x + i * .8, x + i * .8 + .8, -7.2 + j * .8, -6.4 + j * .8), (i + j) % 2 ? '#15171a' : '#f7f8f8']); }; check(-.4, 2); check(LEN, 4);
    for (let r = 0; r < 4; r++) for (let l = 0; l < 2; l++) { const [x, y] = grid(r * 2 + l); mark.push([rect(x + 2.45, x + 2.6, y - 1.2, y + 1.2), W], [rect(x + 1.3, x + 2.6, y - 1.2, y - 1.06), W], [rect(x + 1.3, x + 2.6, y + 1.06, y + 1.2), W]); }
    // 바닥 글씨: 남은 거리
    const board = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; f(x); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };
    flat(merge(mark), lam({ vertexColors: true }), -22);
    // 세워진 것들은 200m씩 묶는다
    const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), parts = {}, put = (x, g, c) => (parts[Math.floor(x / 200)] = parts[Math.floor(x / 200)] || []).push([g, c]);
    for (let x = X0; x < X1; x += 10) {
      put(x, box(10, .5, .62, x + 5, .25, -EDGE - 1.5), '#c9ccca'); put(x, box(10, .5, .3, x + 5, .72, -EDGE - 1.5), '#d6d9d7');
      for (const y of [EDGE + .75, -35.4]) { put(x, box(10, .3, .07, x + 5, .68, y), '#c3cacf'); put(x, box(10, .06, .1, x + 5, .68, y), '#8d969c'); for (const k of [0, 5]) put(x, box(.12, .7, .12, x + k, .35, y + (y > 0 ? .1 : -.1)), '#8d969c'); put(x, box(.05, .12, .08, x + 2.5, .92, y), '#ff9d1c'); }
    }
    for (const [a, b] of [[60, 260], [430, 610], [760, 930]]) for (let x = a; x < b; x += 5) { put(x, box(4.9, 3.2, .1, x + 2.5, 2.1, 13), x % 25 ? '#9fb8b4' : '#7fa39d'); put(x, box(.16, 4, .2, x, 2, 13), '#77817f'); }   // 방음벽
    // 가로등
    const heads = [], pools = []; for (let x = X0 + 20; x < X1; x += 40) { put(x, cyl(.09, 9, x, 4.5, -EDGE - 1.5, 8), '#8b939a'); put(x, box(.12, .1, 5.2, x, 8.95, -EDGE - 1.5), '#8b939a'); for (const s of [-1, 1]) { heads.push([box(.36, .1, .95, x, 8.9, -EDGE - 1.5 + s * 2.6), '#fff3d6']); pools.push(rect(x - 15, x + 15, -EDGE - 1.5 + s * 9 - 10, -EDGE - 1.5 + s * 9 + 10)); } }
    const headM = new T.MeshStandardMaterial({ color: '#dfe3e4', emissive: '#ffe2a8', emissiveIntensity: 0 }); root.add(new T.Mesh(merge(heads), headM));
    const pool = flat(merge(pools.map(g => [g, '#fff'])), new T.MeshBasicMaterial({ color: '#ffdf9e', transparent: true, opacity: 0, blending: T.AdditiveBlending, fog: false }), -20); { const n = pools.length, u = new Float32Array(n * 12), q = pools[0].index ? 6 : 4, uv = pools[0].attributes.uv, id = pools[0].index, cnt = pool.geometry.attributes.position.count / n; const a = new Float32Array(n * cnt * 2); for (let i = 0; i < n * cnt; i++) { const k = i % cnt, j = cnt === 6 && id ? id.getX(k) : k; a[i * 2] = uv.getX(j); a[i * 2 + 1] = uv.getY(j); } pool.geometry.setAttribute('uv', new T.BufferAttribute(a, 2)); pool.material.map = board(64, 64, x => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, '#aaa'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); }
    // 길 위의 표지판: 초록 거리 표지, 출발과 결승 아치
    const over = (x, h, w, tex, y, c) => { for (const y0 of [-EDGE - 1.5, EDGE + 1.6]) put(x, box(.38, h + 1, .38, x, (h + 1) / 2, y0), c); for (const k of [h - .75, h + .75]) put(x, box(.26, .22, EDGE * 2 + 3.4, x, k, .05), c); const m = new T.Mesh(new T.PlaneGeometry(w, 2.3).rotateY(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex })); m.position.set(x - .22, h, y); root.add(m); const b = new T.Mesh(new T.BoxGeometry(.12, 2.4, w + .1), solid2); b.position.set(x - .12, h, y); root.add(b); }, solid2 = lam({ color: '#6b747b' });
    for (const x of [200, 400, 600, 800]) over(x, 6.6, 9, board(1024, 262, c => { c.fillStyle = '#0d6b3f'; c.fillRect(0, 0, 1024, 262); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 9; c.strokeRect(14, 14, 996, 234); c.font = `800 128px ${KR}`; c.fillText(`결승까지 ${LEN - x}m`, 512, 138, 940); }), 1, '#8b939a');
    const arch = (x, s) => over(x, 6.9, 19, board(2048, 248, c => { for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#15171a' : '#f7f8f8'; c.fillRect(i * 32, j * 31, 32, 31); } c.fillStyle = '#e02a24'; c.fillRect(620, 0, 808, 248); c.fillStyle = '#fff'; c.font = `900 180px ${KR}`; c.fillText(s, 1024, 132); }), 0, '#d5281f'); arch(3, '출 발'); arch(LEN + 1, '결 승');
    for (let x = 100; x < LEN; x += 100) { put(x, box(.08, 1.5, .08, x, .75, EDGE + 1.5), '#8b939a'); const m = new T.Mesh(new T.PlaneGeometry(1.5, .75).rotateY(-Math.PI / 2), new T.MeshBasicMaterial({ map: board(256, 128, c => { c.fillStyle = '#1668b3'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#fff'; c.font = `800 84px ${KR}`; c.fillText(x + 'm', 128, 68, 240); }) })); m.position.set(x, 1.75, EDGE + 1.5); root.add(m); }
    for (const k in parts) { const m = new T.Mesh(merge(parts[k]), solid); m.castShadow = m.receiveShadow = true; root.add(m); }
    // 길가 풍경: 아파트, 나무
    const lit = f => board(256, 256, x => { x.fillStyle = f ? '#000' : '#e8e6df'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const on = rnd(); x.fillStyle = f ? on < .45 ? '#ffd890' : '#0a0c10' : '#566673'; x.fillRect(i * 32 + 5, j * 32 + 8, 22, 15); if (!f) { x.fillStyle = '#cfccc2'; x.fillRect(i * 32 + 2, j * 32 + 25, 28, 4); } } }), day = lit(0), eve = lit(1); for (const t of [day, eve]) t.wrapS = t.wrapT = T.RepeatWrapping;
    const aptM = lam({ map: day, emissive: '#fff', emissiveMap: eve, emissiveIntensity: 0 }), roofM = lam({ color: '#a9a69d' });
    const apt = (x, y, w, d, h) => { const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, s = [d, d, 0, 0, w, w]; for (let i = 0; i < 24; i++) { const f = i >> 2; u.setXY(i, s[f] ? u.getX(i) * Math.round(s[f] / 3.2) / 8 : 0, s[f] ? u.getY(i) * Math.round(h / 3) / 8 : 0); } const m = new T.Mesh(g, [aptM, aptM, roofM, roofM, aptM, aptM]); m.position.set(x, h / 2, y); root.add(m); };
    for (const [x0, s, n] of [[40, 1, 5], [330, -1, 5], [560, 1, 6], [860, -1, 6], [1130, 1, 6], [1380, -1, 4]]) for (let i = 0; i < n; i++) apt(x0 + i * 34, s > 0 ? 62 + (i % 2) * 34 : -84 - (i % 2) * 34, 24, 12, 42 + Math.floor(rnd() * 5) * 6);
    const trees = []; for (let x = X0 - 60; x < X1 + 300; x += 5) for (const s of [1, -1]) if (rnd() < .62) trees.push({ x: x + rnd() * 4, y: s > 0 ? 17.5 + rnd() * rnd() * 30 : -40 - rnd() * rnd() * 30, s: .8 + rnd() * .75, a: rnd() * 6.28, k: rnd() < .7 ? 0 : 1 });
    const TREE = 190, wood = [0, 1].map(k => [look.wood, look.leaf].map((m, i) => { const q = new T.InstancedMesh(look.woods[k][i], m, TREE); q.frustumCulled = false; q.count = 0; root.add(q); return q; })), M = new T.Matrix4(), V = new T.Vector3(), TC = new T.Color(); let fx = 1e9;
    const focus = x => { if (Math.abs(x - fx) < 20) return; fx = x; const n = [0, 0]; for (const t of trees) { if (t.x < x - 45 || t.x > x + 330 || n[t.k] >= TREE) continue; M.makeRotationY(t.a).scale(V.set(t.s, t.s, t.s)).setPosition(t.x, 0, t.y); for (const q of wood[t.k]) q.setMatrixAt(n[t.k], M); { const v = .82 + (t.a * 7 % 10) * .035; wood[t.k][1].setColorAt(n[t.k], TC.setRGB(v * .95, v, v * .92)); } n[t.k]++; } wood.forEach((w, k) => w.forEach(q => { q.count = n[k]; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; })); };
    // 벽: 부딪히면 벽을 따라 미끄러진다
    const wall = (x, y, w, h) => ({ x, y, w, h, a: 0, tall: 3, kind: 'rail' }), mid = (X0 + X1) / 2, OBS = [wall(mid, -EDGE - 2.2, X1 - X0 + 40, 2), wall(mid, EDGE + 1.7, X1 - X0 + 40, 2), wall(X0, 0, 2, 30), wall(X1, 0, 2, 30)], none = [];
    // 맞은편 차로를 지나가는 차들
    const spawn = (t, x) => { if (t.t === 'moto') { t.off = true; t.x = t.y = 1e6; return; } t.off = false; t.ln = t.k.L > 6 ? 0 : Math.floor(Math.random() * 4); t.x = x - 60 + Math.random() * 420; t.y = -18.4 - 3.6 * (3 - t.ln); t.a = Math.PI; t.top2 = 23 + t.ln * 1.6; t.v = t.top2; t.px = undefined; }, drive = (t, dt, x) => { if (t.off) return; t.v = t.top2; t.x -= t.v * dt; if (t.x < x - 90) { t.x = x + 330 + Math.random() * 60; t.px = undefined; } };
    const cv = document.createElement('canvas'); cv.width = cv.height = 4;
    return { root, obs: () => OBS, slabs: () => none, roof: () => 0, ground: (x, y) => y > -EDGE - 2 && y < EDGE + 1.6 ? 3 : 1, bare: (x, y) => y > 15 || y < -38, road: () => ({ n: '고속도로' }), focus, drive, spawn, stroll: p => { p.on = false; }, pace: () => null, coins: [], pumps: [], marks: [], map: { canvas: cv, px: 1, x: 0, y: 0 }, net: { roads: [], nodes: [] }, night(n) { headM.emissiveIntensity = n * 3; pool.visible = n > .3; pool.material.opacity = n * .5; aptM.emissiveIntensity = n * .9; } };
  }
  // 출발 자리: 두 줄로 엇갈려 선다. 0번이 맨 앞. 차 가운데의 자리다
  function grid(i) { return [-4 - i * 7, i % 2 ? 1.8 : -1.8]; }

  function make(X) {
    const R = { on: false, ph: '', t: 0, cars: [], rank: 0, of: 0, tow: 0, left: LEN, top: 0, time: 0 }; let m = null, said = 0, rub = 0, had = 0, late = 0;
    const from = m => [...grid(m.rivals.length), 0];
    function set(mm) {
      for (const c of R.cars) X.scene.remove(c.m.root); R.cars = []; m = mm || null; R.on = !!m; R.ph = ''; if (!m) return;
      R.ph = 'count'; R.t = 0; said = 0; rub = late = R.tow = R.top = R.time = 0; R.of = m.rivals.length + 1; R.rank = had = R.of; R.left = LEN; const K = X.spec('rx');
      R.cars = m.rivals.map((k, i) => { const [x, y] = grid(i), [paint, stripe, no] = LOOKS[(i + (m.look || 0)) % LOOKS.length], c = X.car('rx', { paint, stripe, no, rim: i % 2 ? '#23262b' : '#cfd5dc' }); X.scene.add(c.root); return { i, k: k * (1 + (Math.random() - .5) * .024), m: c, x, y, px: x, py: y, a: 0, v: 0, vy: 0, to: y, roll: 0, wait: .12 + (1 - k) * 1.2 + Math.random() * .12, hop: 2 + Math.random() * 2, K, end: 0 }; });
    }
    const box = c => ({ x: c.x, y: c.y, a: c.a, w: c.K.L, h: c.K.W });
    // 상대 차 하나: 힘껏 달리다가 앞이 막히면 빈 차로로 옮긴다
    function run(c, dt, me) {
      c.px = c.x; c.py = c.y; if (c.wait > 0) { c.wait -= dt; return; }
      const all = [...R.cars, me], gap = (o, y) => Math.abs(o.y - y) < 2.3 ? o.x - c.x : 1e9; let front = 1e9, fv = 99;
      for (const o of all) { if (o === c) continue; const g = gap(o, c.y); if (g > 0 && g < front) { front = g; fv = o.v; } }
      const far = c.x - me.x, k = c.k * (1 + clamp(-far / 40, -1, 1) * (far > 0 ? .035 : .02)), top = 72 * k;   // 너무 벌어지면 조금 늦추고, 처지면 조금 힘을 낸다
      c.v += Math.min(8.4, 100 / Math.max(1, c.v)) * k * k * clamp((top - c.v) / 1.2, 0, 1) * dt; c.v -= c.v * c.v * .00022 * dt; if (c.end) c.v -= Math.min(c.v, 9 * dt);
      if (front < 6.2 && c.v > fv) c.v = Math.max(fv - .5, c.v - 14 * dt);
      c.hop -= dt; if (front < 9 + c.v * .35 && fv < c.v + 1.5 && c.hop < 0 || c.shove) {
        const free = LANE.filter(y => Math.abs(y - c.to) > 1 && Math.abs(y - c.y) < 5.6 && !all.some(o => o !== c && Math.abs((o.to === undefined ? o.y : o.to) - y) < 2.4 && o.x - c.x < 13 && o.x - c.x > -8.5 - Math.max(0, o.v - c.v))); c.hop = .7; if (free.length) c.to = free.sort((a, b) => Math.abs(a - c.y) - Math.abs(b - c.y))[0]; c.shove = 0;
      }
      c.vy += (clamp((c.to - c.y) * 1.8, -4.4, 4.4) * Math.min(1, c.v / 12) - c.vy) * Math.min(1, 6 * dt); c.x += c.v * dt; c.y = clamp(c.y + c.vy * dt, -EDGE + 1, EDGE - 1); c.a = Math.atan2(c.vy, Math.max(8, c.v));
    }
    // 한 스텝 전: 신호를 기다리는 동안은 차가 못 움직이고, 핸들을 놓으면 차 머리가 길 방향으로 돌아온다
    function input(I, P, dt) {
      if (R.ph === 'count') { I.brake = 1; I.gear = 0; P.v = P.u = 0; return; } if (R.ph === 'end') { I.gas = 0; I.brake = .55; }
      if (I.gear < 0) return; const free = Math.abs(I.wheel) < .06; P.a *= Math.exp(-(free ? 2.6 : .5) * dt); const lim = P.v > 14 ? .26 : .6; if (Math.abs(P.a) > lim) P.a += (Math.sign(P.a) * lim - P.a) * Math.min(1, 12 * dt);
    }
    // 끝나면 순위를, 시간이 지나면 0을 돌려준다
    function tick(dt, b, P, K) {
      R.t += dt; const nose = b.x + K.L / 2, me = { x: b.x, y: b.y, v: P.v };
      if (R.ph === 'count') {
        for (const c of R.cars) { c.px = c.x; c.py = c.y; } const n = Math.min(4, Math.floor((R.t - .5) / .9) + 1); if (n > said && n > 0) { said = n; if (n < 4) X.tone(440, .22, .16, 'square'); else { X.tone(880, .6, .18, 'square'); R.ph = 'run'; R.t = 0; X.count('출발!'); return; } X.count(String(4 - n)); } return;
      }
      for (const c of R.cars) { run(c, dt, me); if (!c.end && c.x + K.L / 2 >= LEN) c.end = R.t; }
      rub -= dt; for (const c of R.cars) {                 // 서로 닿으면 멈추지 않고 옆으로 밀거나 앞차를 떠민다
        const h = X.push(b, box(c)); if (!h) continue; const side = Math.abs(h[1]) > Math.abs(h[0]) || Math.abs(c.y - b.y) > 1.25;
        if (side) { const s = Math.sign(b.y - c.y) || 1, d = Math.max(.01, Math.abs(h[1]) > Math.abs(h[0]) ? h[2] : (K.W + c.K.W) / 2 - Math.abs(c.y - b.y)); P.y += s * Math.min(d, 9 * dt) * .6; c.y -= s * Math.min(d, 9 * dt) * .6; c.vy -= s * 14 * dt; if (c.hop < 0) { c.shove = 1; } }
        else if (h[0] < 0) { P.x -= h[2]; const v = P.v; P.v = Math.min(P.v, c.v + .5); c.v += clamp(v - c.v, 0, 3) * (c.v < 70 * c.k ? .12 : 0); c.hop = -1; c.shove = 1; } else { c.x -= h[2]; c.v = Math.min(c.v, P.v); c.hop = -1; }
        if (rub <= 0) { rub = .5; X.jolt(side ? .1 : .16); }
      }
      // 앞차 바로 뒤에 붙으면 바람을 덜 받아 더 빨라진다
      let tow = 0; if (R.ph === 'run' && P.v > 18) for (const c of R.cars) { const g = c.x - b.x - K.L; if (g > -.5 && g < 36 && Math.abs(c.y - b.y) < 1.7) tow = 1; } R.tow += (tow - R.tow) * Math.min(1, 4 * dt); if (R.tow > .3) P.v += 5 * R.tow * dt * clamp((K.max * 1.12 - P.v) / 3, 0, 1);
      if (R.ph === 'run') {
        R.time = R.t; R.top = Math.max(R.top, P.v); R.left = Math.max(0, LEN - nose); R.rank = 1 + R.cars.filter(c => c.end || c.x > b.x).length;
        if (R.rank < had) X.tone(1180, .1, .07, 'triangle'); had = R.rank;
        if (nose >= LEN) { R.rank = 1 + R.cars.filter(c => c.end && c.end < R.t || c.x > b.x).length; R.ph = 'end'; R.t0 = R.t; X.count(R.rank === 1 ? '1등!' : R.rank + '등'); X.tone(R.rank === 1 ? 1047 : 784, .5, .14, 'triangle'); }
        else if (R.cars.every(c => c.end) && (late += dt) > 12) return 0;
      } else if (R.t - R.t0 > 2.2) return R.rank;
    }
    function draw(al, now, night) {
      if (!R.on) return; for (const c of R.cars) { const x = c.px + (c.x - c.px) * al, y = c.py + (c.y - c.py) * al; c.m.root.position.set(x, 0, y); c.m.root.rotation.set(0, -c.a, 0); c.roll = -x / c.m.wr; c.m.wheels.forEach((w, i) => { w.children[0].rotation.z = c.roll; if (i < 2) w.rotation.y = -c.a * .5; }); c.m.head.emissiveIntensity = night * 1.6; c.m.tail.emissiveIntensity = c.end || R.ph === 'count' ? 2 : .3 + night; }
    }
    // 작은 지도: 내 둘레의 차로와 차들. 위가 앞이다
    function map(x, size, P, a) {
      const z = size / 74, w = size / 30, X_ = v => size / 2 + v * w, Y = u => size * .66 - (u - P.x) * z, slab = (c, u0, u1, v0, v1) => { x.fillStyle = c; const y = Y(u1); x.fillRect(X_(v0), y, (v1 - v0) * w, Y(u0) - y); }; x.setTransform(1, 0, 0, 1, 0, 0);
      slab('#7fae5c', P.x - 60, P.x + 90, -60, 60); slab('#4a4f57', P.x - 60, P.x + 90, -EDGE, EDGE); slab('#d6d9d7', P.x - 60, P.x + 90, -EDGE - 1.6, -EDGE); slab('#d6d9d7', P.x - 60, P.x + 90, EDGE, EDGE + 1); for (const v of [-7.2, 7.2]) slab('#fff', P.x - 60, P.x + 90, v - .2, v + .2); for (let u = Math.floor((P.x - 40) / 20) * 20; u < P.x + 60; u += 20) for (const v of [-3.6, 0, 3.6]) slab('#ffffffb0', u, u + 8, v - .15, v + .15);
      for (const f of [0, LEN]) if (Math.abs(f - P.x) < 70) for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) slab((i + j) % 2 ? '#15171a' : '#fff', f + j * 1.5, f + j * 1.5 + 1.5, -7.2 + i * 1.2, -6 + i * 1.2);
      const car = (u, v, a, c, big) => { x.save(); x.translate(X_(v), Y(u)); x.rotate(a); x.fillStyle = c; x.strokeStyle = big ? '#fff' : '#15171a'; x.lineWidth = big ? 8 : 5; const w = size / 13, h = 6.4 * z; x.beginPath(); x.rect(-w / 2, -h / 2, w, h); x.stroke(); x.fill(); x.fillStyle = '#0009'; x.fillRect(-w * .36, -h * .22, w * .72, h * .2); x.restore(); }; for (const c of R.cars) car(c.x, c.y, c.a, LOOKS[(c.i + (m && m.look || 0)) % LOOKS.length][0]); car(P.x, P.y, a, '#e23b2e', 1);
    }
    return Object.assign(R, { set, from, input, tick, draw, map, dots: () => R.cars.map(c => [clamp(c.x / LEN, 0, 1), LOOKS[(c.i + (m && m.look || 0)) % LOOKS.length][0]]) });
  }
  window.RACE = { make, land, LEN };
})();
