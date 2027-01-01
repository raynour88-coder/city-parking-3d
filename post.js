// 택배 배달: 물류센터에서 벨트를 타고 온 상자를 적재함에 싣고, 드론이 집 앞까지 날라 준다
(function () {
  const T = THREE, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), mid = (a, b, k) => a + (b - a) * k;
  const BED = 1.25, PAD = [-.35, 3.34, 0], SLOT = [[-3.22, -.55], [-3.22, .55], [-2.42, -.55], [-2.42, .55], [-1.66, -.55], [-1.66, .55]];   // 적재함 바닥 높이, 드론 자리(짐칸 지붕), 상자 자리 [앞뒤, 좌우]
  const SIZE = [[.62, .5, .82], [.58, .62, .7], [.64, .42, .8], [.56, .54, .74], [.6, .46, .84], [.58, .58, .72]], CARD = ['#c89a62', '#b98a54', '#d2a972', '#bd8d58', '#cfa468', '#b58650'], HUE = ['#e23b2e', '#1d6fe0', '#1f9a55', '#f08422', '#8a4fd0', '#d8a400'];   // 배달 번호마다 정해진 색. 상자와 집의 번호판이 같다
  // 벨트: 상자마다 EACH초 간격으로 나와 RIDE초 동안 실려 오고 HOP초 동안 적재함으로 내려앉는다
  const EACH = .62, RIDE = 1.5, HOP = .6, BELT = 2.25, FROM = 8.6, TO = 3.1, U = -2.4;
  // 드론의 때(초): 상자 위로, 내려가 잡기, 들기, 집 앞까지, 내려놓기, 놓고 올라가기, 지붕으로 돌아오기
  const D1 = .9, D2 = 1.5, D3 = 2.3, D4 = 4, D5 = 5, D6 = 5.7, D7 = 7.6, HIGH = 5.4, BIG = 1.4;
  function make(X) {
    const { box, cyl, merge } = X.kit, S = X.sfx, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), mesh = (g, m = mat) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
    const paper = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const go = () => { x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; f(x); t.needsUpdate = true; }; go(); if (document.fonts && document.fonts.load) document.fonts.load('40px "Do Hyeon"', '물류').then(go, () => {}); return t; }, FN = '"Do Hyeon","Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif';
    const no = []; const label = i => no[i] = no[i] || new T.MeshStandardMaterial({ roughness: .6, map: paper(64, 64, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = HUE[i]; x.fillRect(4, 4, 56, 56); x.fillStyle = '#fff'; x.font = '52px ' + FN; x.fillText(i + 1, 32, 35); }) });
    const tick = merge([[box(.13, .42, .13, 0, 0, 0).rotateZ(.75).translate(-.26, .1, 0), '#2fe07c'], [box(.13, .85, .13, 0, 0, 0).rotateZ(-.65).translate(.12, .28, 0), '#2fe07c']]), tickM = new T.MeshBasicMaterial({ vertexColors: true });
    // 상자: 바닥 가운데가 원점
    const parcel = i => { const [w, h, l] = SIZE[i], g = new T.Group(); g.add(mesh(merge([[box(w, h, l, 0, h / 2, 0), CARD[i]], [box(w + .006, h + .006, .08, 0, h / 2, 0), '#eddcb4']]))); for (const [x, y, z, rx, ry] of [[0, h + .006, l * .27, -Math.PI / 2, 0], [0, h / 2, l / 2 + .005, 0, 0], [0, h / 2, -l / 2 - .005, 0, Math.PI]]) { const m = new T.Mesh(new T.PlaneGeometry(.26, .26), label(i)); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); g.add(m); } return g; };
    // 드론: 네 팔과 도는 날개, 아래 집게 두 짝. 원점은 집게 끝, 상자 윗면에 닿는 곳
    let rotor = [], claw = []; const droneMake = () => {
      const g = new T.Group(), L = [[box(.56, .2, .4, 0, .4, 0), '#f08422'], [box(.34, .1, .26, .04, .54, 0), '#fff'], [box(.06, .08, .2, .26, .39, 0), '#131518'], [box(.16, .1, .16, 0, .28, 0), '#3a4046']];
      for (const x of [-1, 1]) for (const z of [-1, 1]) { L.push([box(.62, .05, .07, 0, 0, 0).rotateY(-x * z * .72).translate(x * .36, .42, z * .32), '#2b3036'], [cyl(.055, .13, x * .58, .47, z * .5, 12), '#131518'], [box(.035, .3, .035, x * .3, .2, z * .3), '#2b3036'], [new T.TorusGeometry(.34, .016, 5, 24).rotateX(Math.PI / 2).translate(x * .58, .5, z * .5), '#f08422']); const r = new T.Group(); r.position.set(x * .58, .55, z * .5); r.add(new T.Mesh(box(.62, .012, .05, 0, 0, 0), new T.MeshStandardMaterial({ color: '#20242a' })), new T.Mesh(new T.CircleGeometry(.31, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#dfe8ee', transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false }))); g.add(r); rotor.push(r); }
      g.add(mesh(merge(L)));
      for (const z of [-1, 1]) { const c = mesh(merge([[box(.1, .05, .2, 0, .22, z * .1), '#5b636b'], [box(.1, .26, .035, 0, .09, z * .2), '#5b636b']])); g.add(c); claw.push([c, z]); }
      g.add(mesh(merge([...[-.18, .18].map(z => [box(.03, .05, .05, .26, .46, z), '#fff'])]), new T.MeshBasicMaterial({ color: '#ff3b2f' }))); g.scale.setScalar(BIG); return g;
    };
    const glow = () => new T.MeshStandardMaterial({ color: '#2f4150', roughness: .2, metalness: .3, emissive: '#ffcf7a', emissiveIntensity: 0 });
    const gable = (w, d, h, y, z) => new T.ExtrudeGeometry(new T.Shape([[-d / 2, 0], [d / 2, 0], [0, h]].map(q => new T.Vector2(...q))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(0, y, z);
    // 집: x는 길을 따라, +z는 길에서 멀어지는 쪽. 원점은 현관 앞 매트
    const WALL = ['#f2ead9', '#dfe8ea', '#e8d3bd', '#dfe3cf'], ROOF = ['#a8483a', '#40566e', '#6b4a38', '#3f6a57'], DOOR = ['#2f6a5e', '#8a3f2c', '#2d4d7a', '#7a5a2e'];
    function house(k, i, lit) {
      const L = [], win = [], W = 8.4, D = 6, H = 3, F = 2.2, z0 = F + D / 2, c = WALL[k % 4], WH = '#f8f7f3', p = (g, q) => L.push([g, q]);
      p(box(W + .2, .3, D + .2, 0, .15, z0), '#9b958a'); p(box(W, H, D, 0, .3 + H / 2, z0), c); p(gable(W, D, 1.7, H + .3, z0), c);
      for (const s of [-1, 1]) p(box(W + .9, .14, D / 2 * 1.3, 0, 0, 0).rotateX(s * Math.atan(1.7 / 3)).translate(0, H + .3 + .8, z0 + s * (D / 4 + .1)), ROOF[k % 4]); p(box(W + .94, .16, .3, 0, H + 2.06, z0), ROOF[k % 4]); p(box(.7, 1.3, .7, W * .28, H + 1.7, z0 + .9), '#8d5a48');
      // 현관: 계단, 문, 처마
      p(box(1.9, .15, .9, 0, .075, F - .42), '#b7b0a3'); p(box(1.26, 2.3, .08, 0, 1.45, F - .02), WH); p(box(1.02, 2.1, .1, 0, 1.36, F - .04), DOOR[k % 4]); p(box(.05, .2, .08, .38, 1.35, F - .12), '#d9c27a'); p(box(2.1, .1, 1.1, 0, 2.75, F - .5), ROOF[k % 4]); for (const s of [-1, 1]) p(box(.09, 2.6, .09, s * .92, 1.4, F - .96), WH);
      for (const x of [-2.75, 2.75]) { p(box(1.9, 1.5, .08, x, 1.85, F - .02), WH); win.push([box(1.66, 1.26, .1, x, 1.85, F - .03), '#fff']); p(box(.07, 1.26, .12, x, 1.85, F - .04), WH); p(box(1.9, .28, .3, x, .98, F - .16), '#8a6a48'); for (let j = 0; j < 6; j++) p(new T.IcosahedronGeometry(.17, 0).translate(x - .75 + j * .3, 1.2, F - .18), ['#4d8f3a', '#e0574a', '#5b9c43', '#f2c53d'][(j + k) % 4]); }
      for (const s of [-1, 1]) win.push([box(.1, 1.2, 1.6, s * (W / 2), 1.85, z0), '#fff']); win.push([box(.3, .18, .2, .85, 2.35, F - .1), '#fff']);
      // 울타리와 우편함
      for (const s of [-1, 1]) { p(box(2.9, .07, .05, s * 2.75, .62, -.35), WH); p(box(2.9, .07, .05, s * 2.75, .3, -.35), WH); for (let j = 0; j < 9; j++) p(box(.1, .82, .05, s * (1.35 + j * .35), .41, -.38), WH); }
      p(box(.09, 1, .09, -1.1, .5, -.3), '#5b636b'); p(box(.34, .3, .5, -1.1, 1.1, -.3), HUE[i]); return deck(L, win, i, [0, 2.95, F - 1.08], lit);
    }
    // 집과 가게 앞이 함께 쓰는 것: 매트, 번호판, 불이 켜지는 창
    function deck(L, win, i, sign, lit) {
      L.push([box(1.3, .04, 1, 0, .03, 0), HUE[i]], [box(1.1, .05, .8, 0, .03, 0), '#6e5a44'], [box(.62, .62, .06, sign[0], sign[1], sign[2]), '#fff']);
      const g = new T.Group(), n = new T.Mesh(new T.PlaneGeometry(.54, .54), label(i)), w = glow(); n.position.set(sign[0], sign[1], sign[2] - .035); n.rotation.y = Math.PI; g.add(mesh(merge(L)), n); if (win.length) g.add(new T.Mesh(merge(win), w)); g.userData.w = w; return g;
    }
    // 가게나 건물 앞: 번호 팻말과 매트만 놓는다
    const stand = i => deck([[box(.08, 1.5, .08, 1, .75, .25), '#5b636b'], [box(.4, .06, .4, 1, .03, .25), '#3d444b']], [], i, [1, 1.55, .2]);
    // 물류센터: 셔터 두 개, 간판, 적재함 쪽으로 뻗은 벨트
    let depotG = null, rollers = null; function depot() {
      if (depotG) return depotG; const g = new T.Group(), L = [], p = (q, c) => L.push([q, c]), W = 15, D = 8, H = 5.6, z = 7.6 + D / 2, cx = -2.6, TE = '#45c5c0', GY = '#d9dcda';
      p(box(W, H, D, cx, H / 2, z), GY); p(box(W + .3, .35, D + .3, cx, H + .1, z), '#8f979c'); p(box(W + .04, 1.1, .1, cx, 4.75, z - D / 2 - .03), TE); for (let i = 0; i < 15; i++) p(box(.06, 4.1, .05, cx - W / 2 + .5 + i, 2.1, z - D / 2 - .02), '#c3c8c7');
      for (const [x, w] of [[U, 2.6], [U - 4.4, 3], [U + 4.2, 3]]) { p(box(w + .3, 3.5, .1, x, 1.75, z - D / 2 - .05), '#f0c419'); p(box(w, 3.3, .12, x, 1.65, z - D / 2 - .07), x === U ? '#14181c' : '#9aa3a8'); if (x !== U) for (let i = 0; i < 10; i++) p(box(w, .03, .14, x, .3 + i * .32, z - D / 2 - .08), '#7d868b'); }
      const N = z - D / 2, B0 = TO, B1 = N + .6, bm = (B0 + B1) / 2, bl = B1 - B0; p(box(1.1, .1, bl, U, BELT - .12, bm), '#22272c'); for (const s of [-1, 1]) { p(box(.08, .26, bl, U + s * .58, BELT - .04, bm), TE); for (const q of [B0 + .5, N - .6]) p(box(.1, BELT - .2, .1, U + s * .5, (BELT - .2) / 2, q), '#5b636b'); } for (const q of [B0 + .5, N - .6]) p(box(1.1, .08, .08, U, .6, q), '#5b636b');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { const x = U + 3.2 + j * .95 + i * .45, y = .16 + i * .7; p(box(.86, .66, .8, x, y + .33, N - 1.1), CARD[(i + j) % 6]); p(box(.87, .67, .1, x, y + .33, N - 1.1), '#eddcb4'); } p(box(3, .14, 1.1, U + 4.1, .07, N - 1.1), '#8a6f4e');
      g.add(mesh(merge(L))); const s = new T.Mesh(new T.PlaneGeometry(6.4, .86), new T.MeshStandardMaterial({ transparent: true, roughness: .6, map: paper(512, 69, x => { x.fillStyle = '#fff'; x.font = '60px ' + FN; x.fillText('오늘도 물류센터', 256, 38, 500); }) })); s.position.set(cx, 4.76, N - .1); s.rotation.y = Math.PI; g.add(s);
      rollers = []; for (let i = 0; i < 12; i++) { const r = new T.Mesh(box(1.02, .015, .1, 0, 0, 0), new T.MeshStandardMaterial({ color: '#4a525a' })); r.position.set(U, BELT - .062, 0); g.add(r); rollers.push(r); } g.userData.b = [B0, bl]; return depotG = g;
    }
    let m = null, list = [], homes = [], dep = null, drone = null, host = null, mode = 0, t = 0, n = -1, fly = null, spin = 0, roll = 0; const v = new T.Vector3(), w = new T.Vector3(), yaw = new T.Quaternion(), flat = new T.Quaternion();
    const spot = h => [h.goal.x - Math.sin(h.goal.a) * h.d, h.goal.y + Math.cos(h.goal.a) * h.d], low = .06;
    const rest = (q, h) => { X.scene.add(q.g); const [x, y] = spot(h); q.g.position.set(x, low, y); q.g.rotation.set(0, -h.goal.a + Math.PI / 2, 0); };
    const inBed = (q, i) => { host.add(q.g); q.g.position.set(SLOT[i][0], BED, SLOT[i][1]); q.g.rotation.set(0, 0, 0); };
    function set(mm) {
      for (const q of list) q.g.removeFromParent(); for (const h of homes) h.g.removeFromParent(); if (depotG) depotG.removeFromParent(); if (drone) drone.removeFromParent(); list = []; homes = []; mode = 0; n = -1; t = 0; fly = null; m = mm || null; X.stock(!m); if (!m) return;
      host = X.hull(); dep = m.depot.goal; const g = depot(); g.position.set(dep.x, 0, dep.y); g.rotation.y = -dep.a; X.scene.add(g); drone = drone || droneMake(); dock();
      list = m.homes.map((h, i) => { const q = { g: parcel(i), at: 'in' }; q.g.visible = false; X.scene.add(q.g); return q; });
      homes = m.homes.map((h, i) => { const g = h.house ? house(h.house - 1, i) : stand(i), [x, y] = spot(h), ok = new T.Mesh(tick, tickM); g.position.set(x, 0, y); g.rotation.y = -h.goal.a; ok.position.y = 1.5; ok.visible = false; g.add(ok); X.scene.add(g); return { g, ok, h, x, y, done: false }; });
    }
    const dock = () => { host.add(drone); drone.position.set(PAD[0], PAD[1], PAD[2]); drone.rotation.set(0, 0, 0); };
    // k가 0이면 물류센터에서 싣기, 아니면 k번째 집에 배달
    function start(k) { t = 0; if (!k) { mode = 1; if (fly) { fly = null; dock(); } S.servo(0, EACH * list.length + RIDE, 120, 128, .035); return; } n = k - 1; mode = 2; fly = { h: homes[n], q: list[n], i: n }; S.servo(0, D1, 180, 620, .05); S.servo(D1, D5 - D1, 520, 470, .03); }
    const past = (x, dt) => t >= x && t - dt < x, last = () => EACH * (list.length - 1) + RIDE + HOP + .35;
    // 다 싣거나 상자를 집 앞에 놓으면 true. 드론은 달리는 동안 지붕으로 돌아온다
    function step(dt) {
      if (!mode) { if (fly && (t += dt) > D7) { fly = null; dock(); S.clank(0, .12, 1500); } return false; }
      t += dt;
      if (mode === 1) { list.forEach((q, i) => { if (past(EACH * i + RIDE + HOP, dt)) { S.thump(.14); q.at = 'bed'; inBed(q, i); } }); if (t < last()) return false; mode = 0; t = 0; return true; }
      if (past(D2, dt)) S.clank(0, .2, 1300); if (past(D5, dt)) { S.thump(.12); S.clank(.05, .12, 1000); fly.q.at = 'home'; rest(fly.q, fly.h.h); [[784, .1], [622, .5]].forEach(([f, d]) => S.bell(f, d)); fly.h.done = true; S.servo(.1, D7 - D5, 480, 200, .025); }
      if (t > D6) fly.h.ok.visible = true; if (t < (homes.every(h => h.done) ? D7 : D6)) return false; mode = 0; return true;   // 마지막 집에서는 드론이 지붕에 앉을 때까지 본다
    }
    function draw(dt, now) {
      if (!m) return; const night = X.night(); for (const h of homes) { h.g.userData.w.emissiveIntensity = h.done ? 1.1 : night * .55; if (h.ok.visible) h.ok.rotation.y = now / 700; }
      if (mode === 1) {
        roll += dt * (FROM - TO) / RIDE; host.updateWorldMatrix(true, false);
        list.forEach((q, i) => {
          const a = t - EACH * i, k = a / RIDE; q.g.visible = a > 0; if (a <= 0 || q.at === 'bed') return; if (q.g.parent !== X.scene) X.scene.add(q.g);
          const z = mid(FROM, TO + .35, Math.min(1, k)), c = Math.cos(dep.a), s = Math.sin(dep.a), x0 = dep.x + U * c - z * s, y0 = dep.y + U * s + z * c, h = ease((a - RIDE) / HOP), u = Math.max(0, Math.min(1, (a - RIDE) / HOP));
          w.set(SLOT[i][0], BED, SLOT[i][1]); host.localToWorld(w); q.g.position.set(mid(x0, w.x, h), mid(BELT, w.y, u * u) + Math.sin(u * Math.PI) * .45, mid(y0, w.z, h)); q.g.rotation.set(0, mid(-dep.a + Math.PI / 2, -dep.a + (Math.PI / 2), h) - h * Math.PI / 2, 0);
        });
      }
      if (rollers) { const [b, l] = depotG.userData.b; rollers.forEach((r, i) => { r.position.z = b + l - ((i / rollers.length * l + roll) % l); }); }
      spin += ((fly ? 1 : 0) - spin) * Math.min(1, dt * 5); for (const [i, r] of rotor.entries()) { r.rotation.y += (i % 3 ? 1 : -1) * spin * dt * 46; r.children[1].visible = spin > .3; }
      if (!fly) { for (const [c, z] of claw) c.position.z = 0; return; }
      // 드론의 길: 지붕 자리, 상자 위, 집 앞 위를 세계 좌표로 잇는다. 차가 움직여도 지붕 자리는 따라온다
      const q = fly.q, [, h] = SIZE[fly.i], H = BED + h; host.updateWorldMatrix(true, false); if (drone.parent !== X.scene) X.scene.add(drone);
      const P0 = host.localToWorld(v.set(...PAD)).toArray(), P1 = host.localToWorld(v.set(SLOT[fly.i][0], H, SLOT[fly.i][1])).toArray(), P2 = [fly.h.x, low + h, fly.h.y], up = (a, y) => [a[0], y, a[2]], go = (a, b, t0, t1, lift = 0) => { const k = ease((t - t0) / (t1 - t0)); return a.map((c, i) => mid(c, b[i], k) + (i === 1 ? Math.sin(k * Math.PI) * lift : 0)); };
      const p = t < D1 ? go(P0, up(P1, H + 1.9), 0, D1, 1.1) : t < D2 ? go(up(P1, H + 1.9), P1, D1, D2) : t < D3 ? go(P1, up(P1, HIGH), D2 + .15, D3) : t < D4 ? go(up(P1, HIGH), up(P2, HIGH - 1.6), D3, D4, .3) : t < D5 ? go(up(P2, HIGH - 1.6), P2, D4, D5) : t < D6 ? go(P2, up(P2, HIGH - 1.2), D5 + .15, D6) : go(up(P2, HIGH - 1.2), P0, D6, D7, 1.2);
      const a0 = host.getWorldQuaternion(yaw), lean = .2 * (Math.sin(Math.PI * Math.max(0, Math.min(1, (t - D3) / (D4 - D3)))) + Math.sin(Math.PI * Math.max(0, Math.min(1, (t - D6) / (D7 - D6)))) * -.9); drone.position.set(...p); if (t > D1 && t < D2 || t > D3) drone.position.y += t < D6 && t > D5 - .3 ? 0 : Math.sin(now / 160) * .015; drone.quaternion.copy(a0); drone.quaternion.multiply(flat.setFromAxisAngle(w.set(1, 0, 0), lean));
      const grip = ease((t - D2 + .12) / .2) - ease((t - D5) / .2), half = SIZE[fly.i][2] / 2 - .2; for (const [c, z] of claw) c.position.z = z * ((half + .2) / BIG - .2 + .12 * (1 - grip)) * (ease(t / D1) - ease((t - D6) / .6));
      if (t >= D2 && t < D5) { if (q.g.parent !== X.scene) X.scene.add(q.g); q.g.position.copy(drone.position); q.g.quaternion.copy(drone.quaternion); w.set(0, -h, 0).applyQuaternion(drone.quaternion); q.g.position.add(w); }
    }
    // 길 안쪽에 선 집, 벨트
    const obs = () => { if (!m) return []; const at = (g, u, z, x, h) => ({ x: g.x + Math.cos(g.a) * u - Math.sin(g.a) * z, y: g.y + Math.sin(g.a) * u + Math.cos(g.a) * z, a: g.a, w: x, h, tall: 3, kind: 'house' }); return [at(dep, U, (TO + 8) / 2, 1.3, 8 - TO), ...m.homes.filter(h => h.house).map(h => at(h.goal, 0, h.d + 3.9, 8.6, 8.8))]; };
    return { set, start, tick: step, draw, busy: () => mode > 0, loading: () => mode === 1, done: () => homes.filter(h => h.done).length, left: () => homes.filter(h => !h.done), obs, state: () => ({ mode, t, n, fly: !!fly, at: list.map(q => q.at) }) };
  }
  window.POST = { make };
})();
