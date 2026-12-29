{
  const { CARS, TYPES, OBS, MISSIONS, push, body, place, step, hybrid, parked, trail, trailBody, fly } = RULES, { makeCar, makeCity, PAINTS } = MODELS, T = THREE;
  const $ = i => document.getElementById(i), css = matchMedia('(prefers-reduced-motion:reduce)');
  // 모터는 1단이라 속도에 정비례, 엔진은 rules.js의 변속 계산을 따른다
  const rpmOf = v => K.ev && !K.hy ? Math.abs(v) * K.ev.rpm : P.er || 0;
  // 저장 (이 기기에만)
  const KEY = 'cityparking1', save = { coins: 0, own: ['truck', 'hatch'], type: 'truck', paint: '#f4f5f6', rim: '#cfd5dc', glow: '', wing: false, lift: 0, stars: [], time: 0, snd: true };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
  if (!save.own.includes('truck')) { save.own.push('truck'); save.type = 'truck'; save.paint = '#f4f5f6'; }   // 예전 기록에도 트럭 지급
  if (!save.white) { save.white = 1; if (save.type === 'truck') save.paint = '#f4f5f6'; }   // 기본색을 흰색으로 한 번만 바꿈
  if (save.was) { save.pt = save.pt || {}; save.pt[save.type] = save.paint; save.type = save.was; save.paint = save.pt[save.was] || save.paint; delete save.was; }   // 버스 미션 중에 닫았으면 원래 차로
  if (save.peek) { save.pt = save.pt || {}; save.pt[save.type] = save.paint; save.type = save.peek; save.paint = save.pt[save.peek] || save.paint; delete save.peek; }   // 안 산 차를 구경하다 닫았으면 원래 차로
  const owned = t => !CARS[t].price || save.own.includes(t), num = n => n.toLocaleString('ko-KR');
  if (!CARS[save.type] || CARS[save.type].race || !owned(save.type)) save.type = 'truck';
  save.pt = Object.assign({}, save.pt);                  // 차종별로 마지막에 고른 색
  delete save.hp;                                        // 예전 저장의 내구도. 이제 쓰지 않는다
  let myTime = save.time % 3;                            // 직접 고른 시간대. 미션이 정한 시간대는 저장하지 않는다
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...save, time: myTime })); } catch (e) { } $('cn').textContent = num(save.coins); };

  // 화면
  const ren = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .1, 700); scene.fog = new T.Fog('#fff', 120, 420);
  const hemi = new T.HemisphereLight('#fff', '#888', 1), sun = new T.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(hemi, sun, sun.target);
  const skyG = new T.SphereGeometry(500, 24, 16), sky = new T.Mesh(skyG, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false })); sky.renderOrder = -40; scene.add(sky);
  skyG.setAttribute('color', new T.BufferAttribute(new Float32Array(skyG.attributes.position.count * 3), 3));
  const cityG = new T.Group(); scene.add(cityG); const city = makeCity(cityG), pm = new T.PMREMGenerator(ren);
  const TIMES = [
    { n: '낮', top: '#2f86d6', low: '#cfe8f5', sun: '#fff3dc', i: 2.6, h: 1.05, g: '#8a8f7c', p: [40, 60, 26], night: 0 },
    { n: '노을', top: '#4a63a8', low: '#ffb37a', sun: '#ffb070', i: 2.4, h: .8, g: '#80685c', p: [-64, 24, 22], night: .55 },
    { n: '밤', top: '#0a1230', low: '#33457c', sun: '#a9bfff', i: .5, h: .75, g: '#1c2233', p: [30, 60, -30], night: 1 }];
  // 주차 도시만의 빛. 강동동은 위의 TIMES를 그대로 쓴다
  const CITY = [{ sun: '#fff1da', i: 2.5, h: .62, sk: '#b9d2ea', g: '#6d6a60', e: .82 }, { sun: '#ffb274', i: 2.5, h: .55, sk: '#c9b3c4', g: '#6b5a50', e: .84 }, { sun: '#9db4ea', i: .6, h: .85, sk: '#6b7cab', g: '#4a4850', e: 1.05 }];
  // 날씨: save.wx 고른 날씨(9는 저절로 바뀜), save.wip 와이퍼(0 자동, 1 끔, 2 느리게, 3 빠르게)
  const wx = WEATHER.make({ scene, hemi, glass: MODELS.glassMat, part: MODELS.partMat, still: css.matches }); wx.auto = save.wx === 9; wx.set(wx.auto ? 1 : save.wx || 0, true); wx.mode = save.wip || 0; if (wx.auto) wx.next = 80;
  let lampOn = false, region = null, wide = false;       // region: 넓은 지역(처음 갈 때 만든다). 강동동 또는 도둑잡기의 미로 골목. wide: 지금 그곳에 있는지
  function setTime(k) {
    save.time = k; const t = TIMES[k], a = new T.Color(t.top), b = new T.Color(t.low), P = skyG.attributes.position, K = skyG.attributes.color, c = new T.Color();
    for (let i = 0; i < P.count; i++) { c.copy(b).lerp(a, Math.pow(Math.max(0, P.getY(i) / 500), .6)); K.setXYZ(i, c.r, c.g, c.b); } K.needsUpdate = true;
    scene.fog.color.copy(b); sun.color.set(t.sun); sun.intensity = t.i; hemi.color.set(t.low); hemi.groundColor.set(t.g); hemi.intensity = t.h; city.night(t.night); if (region) region.night(t.night);
    const real = true, sk = city.sky, q = CITY[k]; sky.visible = false; ren.toneMapping = real ? T.ACESFilmicToneMapping : T.NoToneMapping; ren.toneMappingExposure = real ? q.e : 1;
    if (real) { scene.fog.color.setRGB(...city.look(k, wx.now.dark)); scene.fog.near = 90; scene.fog.far = 460; sun.color.set(q.sun); sun.intensity = q.i; hemi.color.set(q.sk); hemi.groundColor.set(q.g); hemi.intensity = q.h; wx.light(sun, hemi, scene.fog, t.night, scene.fog.color.toArray()); } else { scene.fog.near = 120; scene.fog.far = 420; }
    const s2 = new T.Scene(); { const c = sk.clone(); c.position.set(0, 0, 0); c.visible = true; s2.add(c); } const old = scene.environment; scene.environment = pm.fromScene(s2, .02, .1, 600).texture; if (old) old.dispose();   // 하늘은 차를 따라다니므로 가운데로 되돌려 비춘다
    lampOn = t.night > .5; $('lamp').setAttribute('aria-pressed', lampOn);
  }

  const tough = () => mission !== null && !!(MISSIONS[mission].cop || MISSIONS[mission].flee || MISSIONS[mission].race);   // 접촉을 세지 않는 미션
  // 젖은 길과 눈길은 미끄럽다. 도둑잡기와 도망은 그대로
  let wetK = null; const road = () => { const q = wx.now; if (tough() || q.brk === 1) return K; if (!wetK || wetK.of !== K || wetK.q !== q) wetK = { of: K, q, k: { ...K, grip: K.grip * q.grip, brk: K.brk * q.brk, acc: K.acc * (q.snow ? .8 : 1) } }; return wetK.k; };
  const purse = () => $('gHp').textContent = `동전 ${num(save.coins)}개` + (save.type === 'taxi' ? `, 기름 ${liter(fuel())}, 번 돈 ${won(Math.round(save.won || 0))}` : '');
  const parOf = m => Math.round(m.par * (K.lock ? 1.3 : 1));   // 핸들을 많이 돌려야 하는 트럭은 기준 시간을 늘린다
  // 플레이어 차
  let K = CARS[save.type], car, P = place([15, -48, 0], K), gear = 1, mission = null, clock = 0, hitN = 0, hold = 0, hitCool = 0, paused = false;
  const beam = new T.SpotLight('#fff1cf', 0, 45, .55, .6, 1.2); scene.add(beam, beam.target);
  function build() { morph0(); if (rig) { rig.free(); rig = null; } if (car) scene.remove(car.root); const c = body(P, K); K = CARS[save.type]; P = Object.assign(P, { x: c.x - Math.cos(c.a) * K.base / 2, y: c.y - Math.sin(c.a) * K.base / 2 }); car = makeCar(save.type, { ...save }); scene.add(car.root); if (!car.lids) lidOff(1); else { car.lids(lid.k); lidUI(); } jets(); if (jetD) jetD.userData.jet = jetB.userData.jet = 1; $('fly').hidden = !K.fly || !$('mis').hidden; fsd.off('', 1); fsdUI(); wx.outside(car, K); }

  // 선루프, 옆문, 트렁크 여닫기 (열리는 차만). to 목표, k 지금 열린 정도, view 열 때 카메라가 돌아가 보여 줄 방향
  const LID = { sun: ['선루프', 1.5, [.55, .62]], door: ['옆문', 1.7, [.72, .1]], gate: ['트렁크', 1.9, [.35, .12]] }, lid = { to: { sun: 0, door: 0, gate: 0 }, k: { sun: 0, door: 0, gate: 0 }, view: null };
  function lidUI() { for (const b of document.querySelectorAll('[data-lid]')) { const n = b.dataset.lid; b.hidden = !car.lids; b.firstChild.data = LID[n][0] + (lid.to[n] ? ' 닫기' : ' 열기'); b.setAttribute('aria-pressed', !!lid.to[n]); } }
  function lidOff(now) { let was = false; for (const n in LID) { if (n === 'sun' && !now) continue; was = was || !!lid.to[n]; lid.to[n] = 0; if (now) lid.k[n] = 0; } lid.view = null; if (now && car.lids) car.lids(lid.k); lidUI(); return was; }
  function lidGo(n) {
    if (!car.lids || robo() || onFoot()) return; const up = !lid.to[n];
    if (up && n !== 'sun' && Math.abs(P.v) > .6) return toast('차를 세운 뒤에 열 수 있어요');
    lid.to[n] = up ? 1 : 0; lidUI(); tone(up ? 880 : 660, .08, .07, 'sine'); if (up && !css.matches) lid.view = LID[n][2]; if ($('gar').hidden) toast(LID[n][0] + (up ? '를 열어요' : '를 닫아요').replace('를', n === 'door' ? '을' : '를'));
  }
  function lidTick(dt) {
    if (!car.lids) return; if (Math.abs(P.v) > 1.2 && (lid.to.door || lid.to.gate)) { lidOff(); toast('문을 닫고 출발해요'); }
    let ch = false; for (const n in LID) { const d = lid.to[n] - lid.k[n]; if (!d) continue; ch = true; const s = dt / LID[n][1]; lid.k[n] = Math.abs(d) <= s ? lid.to[n] : lid.k[n] + Math.sign(d) * s; if (lid.k[n] === lid.to[n] && !lid.to[n] && n !== 'sun') thump(.16); } if (ch) car.lids(lid.k);
    if (lid.view) { if (look || camN || Math.abs(P.v) > .8 || !$('gar').hidden) lid.view = null; else { const e = 1 - Math.exp(-3 * dt), [o, t] = lid.view; orb += (o - orb) * e; tilt += (t - tilt) * e; if (Math.abs(o - orb) + Math.abs(t - tilt) < .01) lid.view = null; } }
  }

  // 변신: bot.t가 0이면 자동차, 1이면 로봇. 사이에서는 MORPH초 동안 움직인다
  let rig = null; const MORPH = 3.6, bot = { t: 0, was: 0, dir: 0, ph: 0, A: 0, step: 0, yaw: 0, lean: 0, roll: 0, run: 0, foot: 0, z: 0, vz: 0, hit: -1, arm: 0, did: 0, aim: 0, gun: 0, dash: 0, rest: 0 };
  const robo = () => bot.t > 0 || bot.dir > 0, KB = () => robo() && bot.t > .3 ? { ...K, L: 1.5 * rig.S, W: 2.5 * rig.S } : K;   // 로봇일 때 부딪히는 크기
  const $s = (c, v) => document.body.classList.toggle(c, !!v);
  let foot = null; const onFoot = () => !!foot && foot.F.on;   // 운전자가 차 밖에 있는지
  function morph0() { if (foot) foot.stop(); if (!robo()) return; bot.t = bot.was = bot.dir = bot.A = bot.step = bot.yaw = bot.lean = bot.roll = bot.run = bot.z = bot.vz = bot.aim = bot.gun = bot.dash = 0; bot.hit = -1; $s('robo', 0); rig.set(0); wx.outside(car, K); $('bot').setAttribute('aria-pressed', false); $('bot').firstChild.data = '변신'; P.ta = P.a; P.tx = undefined; }
  function morph() {
    if (onFoot()) return;
    if (bot.dir || bot.z > 0) return; const up = bot.t < .5, c = body(P, K);
    const hit = (b, tall) => [...(wide ? region.obs(b.x, b.y) : OBS), ...traffic.map(t => ({ x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W }))].some(o => push(b, o)) || tall && (wide ? region.slabs(b.x, b.y) : RULES.slabs).some(o => o.bot > (P.h || 0) && o.bot < (P.h || 0) + tall + .3 && push(b, o));
    if (up) {
      if (mission !== null) return toast('미션 중에는 변신할 수 없어요'); if (P.air || P.h > P.fl + .1) return toast('땅에 내린 뒤에 변신하세요');
      lidOff(1); wx.outside(car, K, true); rig = rig || ROBOT.make(car, save.type); if (hit({ ...c, w: 2.2 * rig.S, h: 2.6 * rig.S }, rig.tall)) return toast('자리가 좁아요. 넓은 곳에서 변신하세요');
    } else {
      const at = (u, v) => wide ? region.ground(c.x + Math.cos(c.a) * u - Math.sin(c.a) * v, c.y + Math.sin(c.a) * u + Math.cos(c.a) * v) : 1, bad = [-1, 1].some(u => [-1, 1].some(v => [0, 2].includes(at(u * K.L / 2, v * K.W / 2)))) || K.tr && [-9, -5].some(u => [0, 2].includes(at(u, 0)));
      P.ta = P.a; P.tx = undefined; if (bad || hit(c) || K.tr && hit(trailBody({ ...P, tx: P.x, ty: P.y }, K))) return toast('자동차가 될 자리가 좁아요. 조금 움직이세요', 2200);
    }
    if (up) lidOff(1); bot.dir = up ? 1 : -1; $s('robo', up); joy.x = joy.y = 0; stickUI(); turn = 0; if (sig) signal(sig); morphSound(up); $('bot').setAttribute('aria-pressed', up); $('bot').firstChild.data = up ? '자동차' : '변신';
  }
  // 로봇 걷기: 엑셀 앞으로, 브레이크 멈춤과 뒷걸음, 핸들로 돌아서기. 몸 가운데를 축으로 돈다
  function stomp(dt, gas, brake, wheel) {
    let jx = joy.x, jy = joy.y; const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); jx = kx / l; jy = ky / l; } let jl = Math.min(1, Math.hypot(jx, jy)); if (jl < .12) jl = 0; if (jl) wheel = brake = 0, gas = 1;
    if (!bot.dir && bot.show > 0) bot.show = gas || brake || wheel > .05 || wheel < -.05 ? 0 : bot.show - dt;   // 다 변신한 뒤 앞모습을 잠깐 보여주고, 조작하면 바로 뒤로
    if (bot.dir) { bot.t = Math.max(0, Math.min(1, bot.t + bot.dir * dt / MORPH)); if (bot.t === 1 || bot.t === 0) { const up = bot.t === 1; bot.dir = 0; if (!up) { wx.outside(car, K); P.v = 0; P.ta = P.a; P.tx = undefined; } } if (bot.dir) bot.show = bot.dir > 0 ? 2.4 : 0; if (bot.dir > 0 && bot.t > .845 && bot.t - dt / MORPH <= .845) land(); }
    const c = body(P, K), ready = bot.t === 1 && !bot.dir, top = 7.5 * Math.sqrt(rig.S), face = jl ? camA + orb + Math.atan2(jx, jy) : null, dA = face === null ? 0 : Math.atan2(Math.sin(face - P.a), Math.cos(face - P.a)), want = bot.dash > 0 ? top * 2.1 : jl && ready ? top * (jl > .8 ? 1 : jl * .55) * Math.max(0, Math.cos(dA)) : !ready ? 0 : brake ? (P.v > .4 ? 0 : -2.4) : gas ? top : 0, acc = bot.dash > 0 ? 60 : !ready ? 7 : want > P.v && P.v >= 0 ? 4.2 : 9;
    P.v += Math.max(-acc * dt, Math.min(acc * dt, want - P.v)); P.u = P.steer = P.load = 0; const yw = !ready ? 0 : face !== null ? Math.max(-4.6, Math.min(4.6, dA * 7)) : wheel * 1.9;
    bot.dash -= dt; bot.rest -= dt; if (bot.z > 0 || bot.vz > 0) { bot.vz -= 17 * dt; bot.z += bot.vz * dt; if (bot.z <= 0) { bot.z = bot.vz = 0; land(); } }
    if (bot.hit >= 0) { bot.hit += dt / .5; if (bot.hit >= 1) bot.hit = hold1.p ? (bot.arm ^= 1, bot.did = 0, 0) : -1; }
    bot.gun -= dt; bot.aim += ((bot.gun > 0 ? 1 : 0) - bot.aim) * Math.min(1, 14 * dt); if (hold1.s && ready) bot.gun = .7; if (bot.gun > 0 && bot.aim > .75 && (bot.cd = (bot.cd || 0) - dt) <= 0 && (hold1.s || !bot.shot)) { bot.cd = .34; bot.shot = 1; shot.shoot(); } bot.yaw += (yw - bot.yaw) * Math.min(1, 9 * dt); P.a += bot.yaw * dt;
    const x = c.x + Math.cos(P.a) * P.v * dt, y = c.y + Math.sin(P.a) * P.v * dt; P.x = x - Math.cos(P.a) * K.base / 2; P.y = y - Math.sin(P.a) * K.base / 2;
    // 느리면 걷고 빠르면 뛴다. run이 커질수록 발이 땅에 닿는 시간이 짧아지고 두 발이 다 뜨는 순간이 생긴다
    const v = Math.abs(P.v), gv = v / Math.sqrt(rig.S), A = v < .05 ? 0 : Math.min(1.08, .42 + gv * .2), st = v > .05 || Math.abs(bot.yaw) > .15 ? 1 : 0, e = (to, k) => (to - k) * Math.min(1, 5 * dt);
    bot.A += e(A, bot.A); bot.step += e(v > .05 ? Math.min(1, .45 + gv * .25) : st * .6, bot.step); bot.run += (Math.max(0, Math.min(1, (gv - 3) / 3)) - bot.run) * Math.min(1, 4 * dt);
    bot.lean += ((Math.max(-.04, P.v * .02) + (want - P.v) * .022) - bot.lean) * Math.min(1, 4 * dt); bot.roll += (bot.yaw * (.05 + v * .02) - bot.roll) * Math.min(1, 5 * dt);
    if (!(bot.z > 0) && (st || bot.step > .06)) bot.ph += (v > .05 ? Math.sign(P.v) * Math.PI * ROBOT.duty(bot.run) * v / (Math.max(.34, bot.A) * rig.S) : 5 / Math.sqrt(rig.S)) * dt;   // 디딘 발이 땅에서 미끄러지지 않는 빠르기
    const n = Math.floor(bot.ph / Math.PI); if (n !== bot.foot && ready && !(bot.z > 0) && (st || bot.step > .3)) { thump(.1 + Math.min(.16, v * .02)); if (!wide || v > 3) shake = Math.max(shake, .05 + v * .012); } bot.foot = n;
  }
  const dust = Array.from({ length: 16 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ color: '#c9c2b4', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return { m, t: 1 }; });
  function land() { thump(.42); shake = .28; const c = body(P, K); dust.forEach((d, i) => { const a = i / dust.length * 6.283; d.m.material.map = puffT; d.m.material.needsUpdate = true; d.t = 0; d.x = c.x; d.y = c.y; d.h = P.h || 0; d.u = [Math.cos(a), Math.sin(a), .7 + Math.random() * .5]; }); }
  function dusty(dt) { for (const d of dust) { if (d.t >= 1) { d.m.visible = false; continue; } d.t += dt * .9; const r = (1 + 2.6 * (1 - (1 - d.t) ** 3)) * d.u[2]; d.m.visible = true; d.m.position.set(d.x + d.u[0] * r, d.h + .3 + d.t * .7, d.y + d.u[1] * r); d.m.scale.setScalar(.8 + d.t * 2); d.m.material.opacity = Math.max(0, .5 * (1 - d.t)); } }

  // 교통: 신호를 지키며 도심을 다니는 차들. [차종, 색, 최고 속도, 역할]
  const traffic = [['bus', '#2667c9', 8.5, 'bus'], ['bus', '#3c9a52', 8.5, 'bus'], ['sedan', '#e8892b', 11, 'taxi'], ['sedan', '#dfe3e6', 11.5, 'taxi'], ['suv', '#f4f5f6', 10], ['sedan', '#23262b', 10.5], ['hatch', '#f4f5f6', 10], ['truck', '#2f63b8', 9], ['boxy', '#7f868c', 10], ['suv', '#23262b', 10.5], ['sedan', '#8f979e', 10], ['mini', '#e2ded2', 9], ['moto', '#c9302c', 11.5], ['moto', '#25836f', 11], ['hatch', '#a8322c', 10], ['truck', '#f4f5f6', 9]]
    .map(([t, c, top, role]) => { const m = makeCar(t, { paint: c, taxi: role === 'taxi' }); scene.add(m.root); return { t, m, v: 7, top, ring: role === 'bus', k: STREET.NPC[t] || CARS[t] }; }); STREET.reset(traffic);
  const crowd = STREET.makeCrowd(scene, [...RULES.trees.map(t => ({ x: t.x, y: t.y, w: .4, h: .4 })), ...RULES.props, ...[-8.2, 8.2].flatMap(x => [-69, -45, -21, 3, 27, 51, 75].map(y => ({ x, y, w: .3, h: .3 })))]); crowd.mode(false, null, P.x, P.y);
  const props = STREET.build(cityG, MODELS.kit); let cityT = 0;

  // 동전
  const coinG = new T.CylinderGeometry(.55, .55, .12, 20).rotateX(Math.PI / 2), coinM = new T.MeshStandardMaterial({ color: '#ffc91f', metalness: .5, roughness: .3, emissive: '#a06a00', emissiveIntensity: .5 });
  const coin = ([x, y], w) => { const m = new T.Mesh(coinG, coinM); m.position.set(x, 1, y); scene.add(m); return { x, y, m, off: 0, w }; };
  const coins = [[-2.2, -40], [-2.2, 30], [2.2, 45], [2.2, -60], [-30, -2.2], [-60, 2.2], [45, 87.8], [-45, 87.8], [-87.8, 40], [87.8, -45], [87.8, 45], [20, -92.2], [-50, -92.2], [-45, 26], [-45, 60], [60, 63.3], [16, -70], [74, -27], [-50, -50], [70, 30]].map(p => coin(p, 0));

  // 목표 칸
  const goal = new T.Group(), gm = new T.MeshBasicMaterial({ color: '#ffd12e', transparent: true, opacity: .45, depthWrite: false }), gp = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gm), arrow = new T.Mesh(new T.ConeGeometry(.4, .9, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: '#ffd12e' }));
  gp.position.y = .06; goal.add(gp, arrow); goal.visible = false; scene.add(goal);

  // 소리
  // 폰 스피커는 약 300Hz 아래를 거의 못 내므로 엔진음에 높은 배음을 섞는다
  let ac, out, eng, eng2, engF, engG, roadG, jetG, skidG, skidF, ev, hyF, nextRev = 0;
  const rec = {}, on = () => ac && ac.state === 'running' && save.snd;
  function wake() {
    if (!save.snd) return;
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); const vol = ac.createGain(); vol.gain.value = 1.4; vol.connect(out); out.connect(ac.destination); out.input = vol;
      const osc = t => { const o = ac.createOscillator(); o.type = t; o.start(); return o; };
      engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 1200; engG = ac.createGain(); engG.gain.value = 0; eng = osc('sawtooth'); eng2 = osc('square');
      const g2 = ac.createGain(); g2.gain.value = .5; eng.connect(engF); eng2.connect(g2).connect(engF); engF.connect(engG).connect(vol);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
      const road = ac.createBufferSource(), rf = ac.createBiquadFilter(); road.buffer = buf; road.loop = true; rf.type = 'bandpass'; rf.frequency.value = 900; rf.Q.value = .5; roadG = ac.createGain(); roadG.gain.value = 0; road.connect(rf).connect(roadG).connect(vol); road.start();
      const js = ac.createBufferSource(), jf = ac.createBiquadFilter(); js.buffer = buf; js.loop = true; js.playbackRate.value = .8; jf.type = 'bandpass'; jf.frequency.value = 1500; jf.Q.value = .35; jetG = ac.createGain(); jetG.gain.value = 0; js.connect(jf).connect(jetG).connect(vol); js.start();
      // 타이어가 미끄러지는 소리: 좁은 대역의 소음 두 겹
      const ks = ac.createBufferSource(); ks.buffer = buf; ks.loop = true; ks.playbackRate.value = 1.3; skidG = ac.createGain(); skidG.gain.value = 0; skidG.connect(vol); skidF = [[980, 14, 1], [1560, 18, .6]].map(([f, q, v]) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v * 2.6; ks.connect(b).connect(g).connect(skidG); return [b, f]; }); ks.start();
      // 전기차: 모터 회전수에 비례하는 고음 세 줄(m)과 저속 가상 주행음(v)
      const line = (type, to) => { const o = osc(type), g = ac.createGain(); g.gain.value = 0; o.connect(g).connect(to); return { o, g }; };
      // 가상 주행음: 살짝 어긋난 낮은 음들이 천천히 일렁이고, 바람 같은 소리를 얇게 깐다. 저역 필터로 날카로운 소리를 없앤다
      const lfo = osc('sine'), depth = ac.createGain(), vs = ac.createBiquadFilter(); vs.type = 'lowpass'; vs.frequency.value = 520; vs.Q.value = .3; lfo.frequency.value = .3; depth.gain.value = 3; vs.connect(vol);
      const air = ac.createBufferSource(), af = ac.createBiquadFilter(), airG = ac.createGain(); air.buffer = buf; air.loop = true; af.type = 'bandpass'; af.frequency.value = 340; af.Q.value = .8; airG.gain.value = 0; air.connect(af).connect(airG).connect(vol); air.start();
      ev = { m: [line('triangle', vol), line('sine', vol), line('sine', vol)], v: [line('sine', vs), line('sine', vs), line('sine', vs)], af, airG };
      lfo.connect(depth); for (const q of ev.v) depth.connect(q.o.detune);
      // 하이브리드: 실제 4기통 터보 엔진 녹음(pull 가속, cruise 정속)과 차 실내 녹음(cabin)을 회전수에 맞춰 돌린다
      hyF = ac.createBiquadFilter(); hyF.type = 'lowpass'; hyF.frequency.value = 900; hyF.Q.value = .4; hyF.connect(vol);
      for (const [n, s] of Object.entries(window.SOUNDS || {})) ac.decodeAudioData(Uint8Array.from(atob(s.data), c => c.charCodeAt(0)).buffer, b => { const o = ac.createBufferSource(), g = ac.createGain(); o.buffer = b; o.loop = true; o.loopStart = .1; o.loopEnd = .1 + s.len; g.gain.value = 0; o.connect(g).connect(s.hz ? hyF : vol); o.start(0, .1); rec[n] = { o, g, hz: s.hz }; }, () => { });
      if (K.ev) [660, 880, 1175].forEach((f, n) => setTimeout(() => tone(f, .35, .07, 'sine'), 150 + n * 130));   // 시동 알림음
    }
    if (ac.state !== 'running') ac.resume();
  }
  function sound(v) { save.snd = v; $('mSnd').setAttribute('aria-pressed', v); $('mSnd').textContent = v ? '소리 끄기' : '소리 켜기'; if (v) wake(); else if (ac) ac.suspend(); }
  // 브라우저는 첫 터치 뒤에만 소리를 허용한다
  addEventListener('pointerdown', e => { if (!e.target.closest('#mSnd')) wake(); }, true); addEventListener('keydown', wake);
  const whoosh = () => { if (!on()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(620, t + .45); g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g).connect(out.input); o.start(t); o.stop(t + .55); };
  const siren = (up, d, vol = 1) => {                           // 경찰 사이렌 한 토막: 음이 끊기지 않고 올라가거나 내려간다
    if (!on()) return; const t = ac.currentTime, g = ac.createGain(), lp = ac.createBiquadFilter(), a = up ? 620 : 1380, b = up ? 1380 : 620; lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = .8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085 * vol, t + .05); g.gain.setValueAtTime(.085 * vol, t + d - .06); g.gain.linearRampToValueAtTime(0, t + d);
    for (const [ty, k, v] of [['sawtooth', 1, .55], ['square', 1.004, .35]]) { const o = ac.createOscillator(), q = ac.createGain(); o.type = ty; q.gain.value = v; o.frequency.setValueAtTime(a * k, t); o.frequency.exponentialRampToValueAtTime(b * k, t + d); o.connect(q).connect(g); o.start(t); o.stop(t + d); } g.connect(lp).connect(out.input);
  };
  const tone = (f, d, v = .12, type = 'square') => { if (!on()) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(out.input); o.start(); o.stop(ac.currentTime + d); };
  const crash = v => { if (!on()) return; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = n.buffer.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / d.length * 6); g.gain.value = v; n.connect(g).connect(out.input); n.start(); tone(160, .2, v * .6, 'sawtooth'); };

  // 변신 소리: 서보 모터가 도는 소리, 판이 맞물리는 쇳소리, 착지. 때는 robot.js의 움직임과 맞춘다
  const clank = (at, v, f) => { const t = ac.currentTime + at, n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); if (!clank.b) { clank.b = ac.createBuffer(1, ac.sampleRate * .4, ac.sampleRate); const d = clank.b.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / d.length * 9); } n.buffer = clank.b; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4; g.gain.value = v; n.connect(b).connect(g).connect(out.input); n.start(t);
    for (const k of [1, 1.51, 2.37]) { const o = ac.createOscillator(), h = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * .55 * k; h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(v * .16 / k, t + .003); h.gain.exponentialRampToValueAtTime(.0008, t + .16 / k); o.connect(h).connect(out.input); o.start(t); o.stop(t + .2); } };
  const servo = (at, d, f0, f1, v) => { const t = ac.currentTime + at, o = ac.createOscillator(), o2 = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; for (const [q, k] of [[o, 1], [o2, 1.007]]) { q.frequency.setValueAtTime(f0 * k, t); q.frequency.exponentialRampToValueAtTime(f1 * k, t + d); q.connect(b); q.start(t); q.stop(t + d + .05); } b.type = 'bandpass'; b.Q.value = 2.2; b.frequency.setValueAtTime(f0 * 3, t); b.frequency.exponentialRampToValueAtTime(f1 * 3, t + d);
    lf.type = 'square'; lf.frequency.value = 26 + Math.random() * 14; lg.gain.value = v * .35; lf.connect(lg).connect(g.gain); lf.start(t); lf.stop(t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.setValueAtTime(v, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d); b.connect(g).connect(out.input); };
  function morphSound(up) {
    if (!on()) return; const at = x => (up ? x : 1 - x) * MORPH, sv = (a, b, f0, f1, v) => up ? servo(at(a), (b - a) * MORPH, f0, f1, v) : servo(at(b), (b - a) * MORPH, f1, f0, v);
    sv(.02, .12, 180, 420, .07); sv(.12, .4, 90, 240, .1); sv(.24, .44, 300, 620, .05); sv(.38, .6, 210, 130, .08); sv(.5, .7, 420, 880, .045); sv(.66, .84, 260, 520, .06);
    [[.03, .22, 1900], [.09, .16, 2600], [.17, .24, 1300], [.29, .2, 2100], [.42, .3, 900], [.46, .24, 1500], [.52, .2, 2400], [.58, .26, 1200], [.62, .18, 2800], [.66, .26, 1000], [.7, .16, 3100], [.74, .24, 1600], [.78, .2, 2300], [.8, .18, 2900], [.84, .3, 800], [.89, .2, 2500], [.93, .16, 3300]].forEach(([x, v, f]) => clank(Math.max(0, at(x)), v, f * (.94 + Math.random() * .12)));
    if (!up) clank(MORPH - .05, .35, 500);
  }
  const thump = v => { if (!on()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .18); g.gain.setValueAtTime(v * 1.6, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(out.input); o.start(t); o.stop(t + .3); clank(0, v * .7, 620); };

  // 입력
  const inp = { up: 0, dn: 0, gas: 0, brake: 0, hand: 0, wheel: 0 }, keys = {}; let turn = 0, grab = null, dragged = 0; const LOCK = () => !robo() && K.lock || 2.6;
  const joy = { x: 0, y: 0, id: null }, hold1 = { p: 0, s: 0 }, stickE = $('stick'), stickUI = () => { stickE.firstChild.style.transform = `translate(${joy.x * 64}%,${-joy.y * 64}%)`; };
  const stickTo = e => { const r = stickE.getBoundingClientRect(), R = r.width * .36; let x = (e.clientX - r.left - r.width / 2) / R, y = -(e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; stickUI(); };
  stickE.addEventListener('pointerdown', e => { e.preventDefault(); try { stickE.setPointerCapture(e.pointerId); } catch (x) { } joy.id = e.pointerId; stickTo(e); }); stickE.addEventListener('pointermove', e => { if (joy.id === e.pointerId) stickTo(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stickE.addEventListener(n, e => { if (joy.id === e.pointerId) { joy.id = null; joy.x = joy.y = 0; stickUI(); } });
  // 로봇 동작. 주먹과 발사는 누르고 있으면 이어진다
  const act = { p(v) { hold1.p = v; if (v && bot.t === 1 && bot.hit < 0) { bot.hit = 0; bot.did = 0; bot.arm ^= 1; tone(150, .1, .1, 'triangle'); } }, s(v) { hold1.s = v; if (v && bot.t === 1) { bot.gun = .7; bot.shot = 0; } }, j(v) { if (v && bot.t === 1 && !bot.dir && !(bot.z > 0)) { bot.vz = 8.2 * Math.sqrt(rig.S); bot.z = .01; tone(220, .15, .08, 'triangle'); } }, d(v) { if (v && bot.t === 1 && bot.rest <= 0) { bot.dash = .32; bot.rest = 1.2; tone(120, .25, .14, 'sawtooth'); } } };
  const ACT = { KeyJ: 'p', KeyK: 's', Space: 'j', ShiftLeft: 'd', ShiftRight: 'd' };
  // 엑셀이나 조이스틱을 누른 채 다른 손가락으로 버튼을 누르면 브라우저가 click을 보내지 않는다. 그때는 직접 보낸다
  for (const id of ['side', 'blink', 'menu', 'card']) { const box = $(id), ok = new Map(); let at = null, was = 0;
    box.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b && e.pointerType === 'touch') ok.set(e.pointerId, [b, performance.now()]); });
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (e.isTrusted && b === at && performance.now() - was < 500) { e.stopImmediatePropagation(); e.preventDefault(); return; } if (e.isTrusted) for (const v of ok.values()) if (v[0] === b) v[0] = null; }, true);
    addEventListener('pointercancel', e => ok.delete(e.pointerId));
    addEventListener('pointerup', e => { const v = ok.get(e.pointerId); if (!v) return; const r = v[0].getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom, b = v[0]; if (!inside || performance.now() - v[1] > 900) return ok.delete(e.pointerId); setTimeout(() => { ok.delete(e.pointerId); if (v[0]) { at = b; was = performance.now(); b.click(); } }, 90); }); }
  const noGear = () => gear || robo() || toast('기어를 D나 R로 바꾸세요'), honk = () => { if (!cop.on) return; tone(420, .5, .14); tone(530, .5, .14); };
  const gasOn = () => inp.gas || keys.ArrowUp || keys.KeyW || fsd.gas ? 1 : 0, brakeOn = () => inp.brake || fsd.brk || keys.ArrowDown || keys.KeyS ? 1 : keys.Space && !nitro.dr ? Math.abs(P.v) > 6 && !K.tr ? .35 : 1 : 0;
  const press = (id, f) => { const e = $(id), set = v => ev => { ev.preventDefault(); if (v) try { e.setPointerCapture(ev.pointerId); } catch (x) { } e.classList.toggle('on', !!v); f(v); }; e.addEventListener('pointerdown', set(1)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, set(0)); e.addEventListener('contextmenu', ev => ev.preventDefault()); };
  press('gas', v => { inp.gas = v; if (v) noGear(); }); press('brake', v => inp.brake = v); press('horn', v => v && honk()); press('aP', act.p); press('aS', act.s); press('aJ', act.j); press('aD', act.d); press('up', v => inp.up = v); press('dn', v => inp.dn = v);
  const wh = $('wheel'), ang = e => { const r = wh.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  wh.addEventListener('pointerdown', e => { e.preventDefault(); wh.setPointerCapture(e.pointerId); grab = ang(e); });
  wh.addEventListener('pointermove', e => { if (grab === null) return; const a = ang(e), d = Math.atan2(Math.sin(a - grab), Math.cos(a - grab)); grab = a; turn = Math.max(-LOCK(), Math.min(LOCK(), turn + d)); });
  for (const n of ['pointerup', 'pointercancel']) wh.addEventListener(n, () => grab = null);
  // 기어봉: 위아래로 밀면 R N D 자리에 걸린다. 글자를 눌러도 된다
  const gearE = $('gear'), leverE = $('lever'); let lever = null, leverT = '', pull = null;
  const leverUI = () => { if (leverT === save.type) return; if (lever) lever.stop(); leverT = save.type; lever = SHIFT.draw(leverE, leverT); lever.at(SHIFT.Y[gear], true); gearE.setAttribute('aria-label', '기어. ' + lever.name); gearE.classList.toggle('light', leverE.classList.contains('light')); };
  const pullTo = e => { const r = leverE.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * 150 + pull.d, g = SHIFT.near(y); pull.y = y; lever.at(y, true); if (g !== pull.g) { pull.g = g; if (g !== gear) { setGear(g, true); if (gear === g) tone(g ? 150 : 210, .05, .12, 'triangle'); } } };
  gearE.addEventListener('pointerdown', e => { if (pull) return; e.preventDefault(); try { gearE.setPointerCapture(e.pointerId); } catch (x) { } const r = leverE.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * 150, x = (e.clientX - r.left) / r.width * 84, k = SHIFT.Y[gear]; pull = { id: e.pointerId, g: gear, d: x > 30 && Math.abs(y - k) < 26 ? k - y : 0 }; pullTo(e); });
  gearE.addEventListener('pointermove', e => { if (pull && pull.id === e.pointerId) pullTo(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) gearE.addEventListener(n, e => { if (pull && pull.id === e.pointerId) { pull = null; lever.at(SHIFT.Y[gear]); } });
  const setGear = (g, held, own) => { if (fsd.on && !own) fsd.off('기어를 만져서 FSD를 껐어요. 직접 운전하세요'); if (g !== gear && Math.abs(P.v) > 2.5 && g) return toast('멈춘 뒤에 기어를 바꾸세요'); gear = g; leverUI(); if (!held) lever.at(SHIFT.Y[g]); document.querySelectorAll('#gear button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.g === g)); };
  gearE.addEventListener('click', e => e.detail === 0 && e.target.dataset.g && setGear(+e.target.dataset.g));   // 화면 읽기 프로그램용
  // 키보드: 운전 중에는 KEYS, 메뉴가 열리면 화살표로 고르고 Enter로 누르고 Esc로 닫는다. e.code를 쓰므로 한글 입력 상태에서도 된다
  let kb = false; const keyMode = v => { if (kb !== v) document.body.classList.toggle('kb', kb = v); };
  const KEYS = { KeyR: () => setGear(-1), KeyN: () => setGear(0), KeyF: () => setGear(1), KeyQ: () => side(-1), KeyE: () => side(1), KeyM: () => fsdGo(), Comma: () => fsdPick((fsd.level + 1) % 4), KeyH: () => hazard(), KeyC: () => nextCam(), KeyV: () => morph(), KeyL: () => $('lamp').click(), KeyI: () => wipeGo(), Digit8: () => skyGo(wx.auto ? 0 : wx.k === 5 ? 9 : wx.k + 1), KeyU: () => lidGo('sun'), KeyO: () => lidGo('door'), KeyP: () => lidGo('gate'), KeyB: () => { $('horn').classList.add('on'); honk(); }, KeyW: () => noGear(), ArrowUp: () => noGear() };
  const MENU = { Digit1: 'mReg', Digit2: 'mMis', Digit3: 'mCam', Digit4: 'mGar', Digit5: 'mTime', Digit6: 'mSnd', Digit7: 'mKey', Escape: 'mMis' }, DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const items = s => [...s.querySelectorAll('button,input')].filter(b => !b.disabled && b.offsetParent);
  const focusIn = id => { const s = $(id), L = items(s), n = id === 'mis' ? L.find(b => +b.dataset.i === (mission === null ? Math.min(MISSIONS.length - 1, save.stars.filter(Boolean).length) : mission)) : id === 'gar' ? s.querySelector('#gCar [aria-pressed=true]') : id === 'reg' ? s.querySelector('#regs [aria-pressed=true]') : s.querySelector('.go:not([hidden])'); (n || L[0]).focus(); };
  function sheetKey(e, s) {
    const c = e.code, cur = s.contains(document.activeElement) ? document.activeElement : null, d = DIR[c];
    if (c === 'Escape') { e.preventDefault(); return (s.querySelector('[data-x]') || $('eF')).click(); }
    if (d && !(cur && cur.type === 'range' && d[0])) {
      e.preventDefault(); if (!cur) return focusIn(s.id); const mid = b => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, a = mid(cur); let best = null, bd = 1e9;
      for (const b of items(s)) { const m = mid(b), dx = m[0] - a[0], dy = m[1] - a[1], f = dx * d[0] + dy * d[1], q = Math.abs(dx * d[1] + dy * d[0]); if (b === cur || f < 6 || d[0] && q > 24) continue; const v = f * (d[1] ? 4 : 1) + q; if (v < bd) { bd = v; best = b; } }
      if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    } else if ((c === 'Enter' || c === 'NumpadEnter' || c === 'Space') && cur && !e.repeat) {   // 누르면 목록을 새로 그리는 칸이 있어 고른 자리를 되찾는다
      e.preventDefault(); const p = cur.parentNode, n = [...p.children].indexOf(cur); cur.click(); if (!s.hidden && !document.activeElement.closest('.sheet')) { const b = p.children[n]; b && b.offsetParent && !b.disabled ? b.focus() : focusIn(s.id); }
    }
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; keyMode(true); const s = document.querySelector('.sheet:not([hidden])'); if (s) return sheetKey(e, s);
    keys[e.code] = 1; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (robo()) { if (ACT[e.code]) { const b = { p: 'aP', s: 'aS', j: 'aJ', d: 'aD' }[ACT[e.code]]; $(b).classList.add('on'); act[ACT[e.code]](1); return; } } if (robo() || onFoot()) { if (['KeyW', 'KeyR', 'KeyN', 'KeyF', 'KeyQ', 'KeyE', 'KeyH', 'KeyL', 'KeyB', 'ArrowUp'].includes(e.code)) return; }
    if (KEYS[e.code]) KEYS[e.code](); else if (MENU[e.code]) { e.preventDefault(); $(MENU[e.code]).click(); }
  });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') keyMode(false); }, true);
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) keyMode(true);
  addEventListener('keyup', e => { keys[e.code] = 0; if (ACT[e.code]) { $({ p: 'aP', s: 'aS', j: 'aJ', d: 'aD' }[ACT[e.code]]).classList.remove('on'); act[ACT[e.code]](0); } if (e.code === 'Space') e.preventDefault(); if (e.code === 'KeyB') $('horn').classList.remove('on'); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; hold1.p = hold1.s = 0; });
  // 깜박이: -1 왼쪽, 1 오른쪽, 0 끔. 운전대를 그쪽으로 꺾었다 풀면 저절로 꺼진다
  let sig = 0, sigT = 0, sigArm = false, sigLit = false, haz = false;
  const signal = d => { sig = sig === d ? 0 : d; sigT = 0; sigArm = false; $('bL').setAttribute('aria-pressed', sig < 0); $('bR').setAttribute('aria-pressed', sig > 0); };
  const hazard = () => { haz = !haz; sigT = 0; $('bH').setAttribute('aria-pressed', haz); }; $('bH').onclick = hazard;   // 비상등은 다시 누를 때까지 켜져 있다
  $('bL').onclick = () => side(-1); $('bR').onclick = () => side(1);
  // FSD: 켜면 스스로 달린다. 깜박이를 누르면 다음 교차로에서 그쪽으로 돈다
  const fsd = FSD.make({ scene, car: () => P, now: () => cityT, land: () => wide ? region : null, cars: () => traffic.filter(t => !t.off), folk: () => wide ? crowd.P.all.filter(p => p.on) : crowd.road.length ? [...crowd.road.filter(p => p.on !== false).map(p => ({ x: p.x, y: p.y, a: p.a, go: 1 })), ...crowd.P.all.filter(p => p.on && Math.abs(p.x - P.x) < 9 && Math.abs(p.y - P.y) < 9)] : crowd.P.all.filter(p => p.on && Math.abs(p.x - P.x) < 9 && Math.abs(p.y - P.y) < 9),
    gear: g => setGear(g, false, 1), end: (s, quiet) => { if (sig) signal(sig); fsdUI(); if (!quiet) { tone(620, .14, .1, 'sine'); setTimeout(() => tone(440, .2, .1, 'sine'), 130); } if (s) toast(s, 2600); } });
  const fsdUI = () => { const b = $('fsd'); b.hidden = !K.fsd; $('blink').classList.toggle('f', !!K.fsd); b.setAttribute('aria-pressed', fsd.on); $('fsdB').hidden = !fsd.on; fsdList(false); for (const n of [0, 1, 2, 3]) $('blink').classList.toggle('m' + n, n === fsd.level); $('fsdM').firstChild.data = FSD.MODES[fsd.level].n; for (const q of $('fsdL').children) q.setAttribute('aria-pressed', +q.dataset.m === fsd.level); }, fsdList = v => { $('fsdL').hidden = !v; $('fsdM').hidden = $('fsdT').hidden = !!v; $('fsdM').setAttribute('aria-expanded', !!v); },
    fsdPick = n => { if (!fsd.on) return; fsd.pick(n); save.fsd = n; store(); fsdUI(); toast(['초보: 천천히, 앞차와 멀리 떨어져 가요', '평범: 제한 속도에 맞춰 가요', '과속: 빠르게 달리고 느린 차는 앞질러요', '초과속: 아주 빠르게 달리고 느린 차는 앞질러요'][n], 2200); }, side = d => { if (!fsd.on) return signal(d); const m = fsd.ask(d, P); toast(m ? `${m}m 앞에서 ${d > 0 ? '오른쪽' : '왼쪽'}으로 돌게요` : `가까운 곳에 ${d > 0 ? '오른쪽' : '왼쪽'}으로 도는 길이 없어요`, 2200); };
  function fsdGo() {
    if (!K.fsd) return; if (fsd.on) return fsd.off('FSD를 껐어요. 직접 운전하세요'); if (robo() || onFoot()) return; if (mission !== null) return toast('미션에서는 직접 운전해야 해요. FSD는 자유주행에서 켜세요', 2600); if (P.v < -.5) return toast('멈춘 뒤에 켜 주세요');
    if (sig) signal(sig); fsd.pick(save.fsd === undefined ? 1 : save.fsd); fsd.start(P, road()); fsdUI(); [660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, .2, .08, 'sine'), i * 100)); toast('FSD가 운전해요. 핸들이나 브레이크를 잡으면 바로 넘겨줘요', 3400);
  }
  $('fsd').onclick = fsdGo; $('fsdM').onclick = () => fsdList(true); $('fsdL').onclick = e => { const b = e.target.closest('button'); if (b) fsdPick(+b.dataset.m); };
  // 화면을 끌어 둘러보기
  let orb = 0, tilt = 0, look = null;
  $('view').addEventListener('pointerdown', e => { look = [e.clientX, e.clientY]; $('view').setPointerCapture(e.pointerId); });
  $('view').addEventListener('pointermove', e => { if (!look) return; orb -= (e.clientX - look[0]) * .008; tilt = Math.max(-.25, Math.min(.9, tilt + (e.clientY - look[1]) * .005)); look = [e.clientX, e.clientY]; dragged = performance.now(); });
  for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, () => look = null);

  let camN = 0; const CAMS = ['뒤에서', '위에서', '운전석'], nextCam = () => { camN = (camN + 1) % 3; orb = tilt = 0; toast('시점: ' + CAMS[camN]); };
  $('bot').onclick = morph; $('mCam').onclick = nextCam; $('mTime').onclick = () => { setTime(myTime = (save.time + 1) % 3); toast(TIMES[save.time].n); store(); };
  // 가로 전체 화면: 자동 회전이 꺼져 있어도 옆으로 눕힌다. 안 되는 브라우저에서는 방법을 알려준다
  const APP = window.CityApp, wideB = $('mWide'); let laid = false; const isWide = () => APP ? laid : !!document.fullscreenElement, wideT = () => { wideB.textContent = isWide() ? '원래대로' : innerWidth > innerHeight ? '전체 화면' : '가로로'; };
  wideB.onclick = async () => { if (APP) { laid = !laid; APP.wide(laid); return wideT(); } if (isWide()) return document.exitFullscreen(); const say = () => { if (innerWidth < innerHeight) toast('휴대폰의 자동 회전을 켜고 옆으로 돌려 주세요'); }; try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { return say(); } try { await screen.orientation.lock('landscape'); } catch (e) { say(); } };
  document.addEventListener('fullscreenchange', wideT); addEventListener('resize', wideT); wideT();
  // 설정: 큰 제목 하나 안에 묶음 셋. 한 번에 한 묶음만 펼친다
  const heads = [...document.querySelectorAll('#menu .gh')], openG = n => { heads.forEach((h, i) => { h.setAttribute('aria-expanded', i === n); h.nextElementSibling.hidden = i !== n; }); }, menuT = () => { $('mGas').hidden = save.type !== 'taxi'; $('mGas').textContent = TX.gas ? '주유소 안내 끄기' : `주유소 찾기 (${liter(fuel())})`; $('mCam').firstChild.data = '시점: ' + CAMS[camN]; $('mTime').firstChild.data = '시간: ' + TIMES[save.time].n; wxUI(); $('mSns').textContent = save.sns === false ? '센서음 켜기' : '센서음 끄기'; for (const b of document.querySelectorAll('#menu [data-for]')) b.setAttribute('aria-pressed', $(b.dataset.for).getAttribute('aria-pressed') === 'true'); };
  const menuOn = v => { $s('mo', v); $('more').setAttribute('aria-expanded', !!v); if (v) menuT(); }, isMenu = () => document.body.classList.contains('mo'); openG(0); heads.forEach((h, i) => h.onclick = () => openG(h.getAttribute('aria-expanded') === 'true' ? -1 : i));
  $('more').onclick = () => menuOn(!isMenu()); addEventListener('pointerdown', e => { if (isMenu() && !e.target.closest('#menu,#more')) menuOn(false); }, true);
  for (const b of document.querySelectorAll('[data-lid]')) b.onclick = () => lidGo(b.dataset.lid);
  for (const b of document.querySelectorAll('#menu [data-for]')) b.onclick = () => $(b.dataset.for).click(); $('mSns').onclick = () => { save.sns = save.sns === false; store(); };
  $('menu').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.matches('.gh')) return; if (b.matches('#mCam,#mSize,#mTime,#mSnd,#mSns,#mWip,[data-for=lamp]')) menuT(); else menuOn(false); });
  $('lamp').onclick = () => { lampOn = !lampOn; $('lamp').setAttribute('aria-pressed', lampOn); }; $('mSnd').onclick = () => { sound(!save.snd); store(); };
  // 날씨와 와이퍼. 와이퍼 버튼은 비나 눈이 올 때만 화면에 나온다
  function wxUI() { for (const b of document.querySelectorAll('[data-wx]')) b.setAttribute('aria-pressed', +b.dataset.wx === (wx.auto ? 9 : wx.k)); $s('wet', wx.wets); const m = wx.MODES[wx.mode]; $('wipe').querySelector('span').textContent = m; $('mWip').firstChild.data = '와이퍼: ' + m; $('wipe').setAttribute('aria-pressed', wx.speed() > 0); }
  function sky1(k) { wx.set(k); setTimeSky(); wxUI(); }
  function skyGo(k) { wx.auto = k === 9; if (wx.auto) k = wx.pick(); save.wx = wx.auto ? 9 : k; store(); sky1(k); const q = wx.now; toast(wx.auto ? `날씨가 저절로 바뀌어요. 지금은 ${q.n}` : (q.say || '날씨가 맑아요') + (wx.wets && camN !== 2 && k !== 3 ? '. 운전석 시점에서 와이퍼를 볼 수 있어요' : ''), 3000); }
  function wipeGo() { wx.mode = (wx.mode + 1) % 4; save.wip = wx.mode; store(); wxUI(); toast('와이퍼: ' + wx.MODES[wx.mode]); tone(1000, .04, .07); }
  function setTimeSky() { const l = lampOn; setTime(save.time); lampOn = l; $('lamp').setAttribute('aria-pressed', l); }
  for (const b of document.querySelectorAll('[data-wx]')) b.onclick = () => skyGo(+b.dataset.wx); $('wipe').onclick = $('mWip').onclick = wipeGo;
  let tt; function toast(s, ms = 1500) { const e = $('toast'); e.textContent = s; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, ms); }
  if (kb) toast('키보드로 운전하세요. 전체 조작키는 숫자 7', 5000);

  // 시트
  const SH = ['mis', 'gar', 'end', 'reg', 'key'], HUD = ['rk', 'cd', 'fly', 'pads', 'side', 'card', 'catch', 'blink'];
  function open(id) { if (id !== 'gar') unpeek(); SH.forEach(s => $(s).hidden = s !== id); HUD.forEach(h => $(h).hidden = !!id); paused = !!id; if (!id) $('fly').hidden = !K.fly || flee.on; $('top').hidden = id === 'gar'; for (const k of ['gas', 'brake', 'hand', 'up', 'dn']) inp[k] = 0; hold1.p = hold1.s = joy.x = joy.y = 0; joy.id = null; stickUI(); for (const k in keys) keys[k] = 0; grab = null; if (id && kb) focusIn(id); else if (document.activeElement) document.activeElement.blur(); }
  // 하늘 로드스터의 분사: 아래로 여섯 줄기, 뒤로 네 줄기. 떠 있는 동안 바닥에 고리를 그려 내릴 자리를 보여준다
  let jetD, jetB; const ring = new T.Mesh(new T.RingGeometry(1.5, 1.75, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#19c8ff', transparent: true, opacity: .8, depthWrite: false, fog: false })); ring.visible = false; ring.renderOrder = 3; scene.add(ring);
  function jets() {
    jetD = jetB = null; if (!K.fly) return; const b = K.base / 2, fade = (g, ax, s) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const v = Math.max(0, 1 - Math.abs(ax ? p.getX(i) + 2.4 : p.getY(i) - .12) / s); c.push(v, v, v); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
    const mk = L => { const g = MODELS.kit.merge(L.map(q => [q, '#fff'])); return g; }, M = () => new T.MeshBasicMaterial({ vertexColors: true, color: '#d9ecff', transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    const D = []; for (const x of [b - .52, -b - .5, 0]) for (const z of [-.83, .83]) for (const k of [1, .5]) D.push(new T.CylinderGeometry(.04 * k, .26 * k, 2.4, 14, 6, true).translate(x, -1.08, z)); jetD = new T.Mesh(fade(mk(D), 0, 2.4), M());
    const B = []; for (const z of [-.33, -.11, .11, .33]) for (const k of [1, .5]) B.push(new T.CylinderGeometry(.06 * k, .2 * k, 2.8, 14, 6, true).rotateZ(-Math.PI / 2).translate(-3.8, .405, z)); jetB = new T.Mesh(fade(mk(B), 1, 2.8), M());
    for (const m of [jetD, jetB]) { m.visible = false; car.root.add(m); }
  }

  document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { open(null); store(); });
  const starsHtml = n => '★'.repeat(n) + '<s>' + '★'.repeat(3 - n) + '</s>';
  $('mMis').onclick = () => { { const one = (m, i) => `<button data-i="${i}" ${i && !m.free && !save.stars[i - 1] ? 'disabled' : ''}><span>${i + 1}. ${m.name}</span><span class="st">${starsHtml(save.stars[i] || 0)}</span></button>`, pick = v => MISSIONS.map((m, i) => (m.bus ? 1 : m.cop ? 2 : m.taxi ? 3 : m.haul ? 4 : m.flee ? 5 : m.race ? 6 : 0) === v ? one(m, i) : '').join(''), A = '<h2>자동차 주차</h2>' + pick(0), B = '<h2>굴절버스 노선</h2>' + pick(1), D = '<h2>경찰차 도둑 추격 (아주 어려움)</h2><div id="cops"><span>경찰차 고르기</span>' + COPS.map(t => `<button data-cop="${t}" aria-pressed="${copCar() === t}">${CARS[t].name}</button>`).join('') + '</div>' + pick(2), E = '<h2>개인택시 (강동동)</h2>' + pick(3), G = '<h2>쓰레기 수거차</h2>' + pick(4), J = '<h2>도둑이 되어 도망치기 (지금 고른 내 차로)</h2>' + pick(5); $('list').innerHTML = '<h2>고속도로 레이싱 (직선 1000m)</h2>' + pick(6) + (save.type === 'trash' ? G + E + A + B + D + J : isTaxi() || save.type === 'taxi' ? E + A + G + B + D + J : save.type === 'arti' ? B + G + D + J + E + A : ['n74', 'steel', 'mini', 'cab', 'jet'].includes(save.type) || mission !== null && MISSIONS[mission].cop ? D + J + E + G + B + A : mission !== null && MISSIONS[mission].flee ? J + D + A + E + G + B : J + A + D + E + G + B); } open('mis'); const nx = [...$('list').querySelectorAll('[data-i]')].find(b => !b.disabled && !save.stars[+b.dataset.i] && (save.type !== 'taxi' || MISSIONS[b.dataset.i].taxi) && (save.type !== 'trash' || MISSIONS[b.dataset.i].haul)); if (nx) nx.scrollIntoView({ block: 'center' }); };
  // 미션 창과 안내 칸을 작게 또는 크게
  // 위쪽 안내판: 숨김, 작게, 크게. 처음에는 숨긴다
  const sizeUI = () => { const s = save.small !== false; $s('small', s); $s('nocard', !save.info); for (const b of document.querySelectorAll('.zoom')) { b.textContent = b.id ? '안내판: ' + (!save.info ? '숨김' : s ? '작게' : '크게') : s ? '크게' : '작게'; if (!b.id) b.setAttribute('aria-label', s ? '미션 안내 크게 보기' : '미션 안내 작게 보기'); } };
  for (const b of document.querySelectorAll('.zoom')) b.onclick = () => { if (!b.id) save.small = save.small === false; else if (!save.info) { save.info = 1; save.small = true; } else if (save.small !== false) save.small = false; else { save.info = 0; save.small = true; } sizeUI(); store(); }; sizeUI();
  $('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.cop) { save.cop = b.dataset.cop; store(); for (const q of $('cops').querySelectorAll('button')) q.setAttribute('aria-pressed', q === b); return; } const i = +b.dataset.i; if (MISSIONS[i].taxi && !lands[0] || (MISSIONS[i].cop || MISSIONS[i].flee) && !lands[1] || MISSIONS[i].race && !lands[2]) { b.lastChild.textContent = '이동 중…'; return void setTimeout(() => begin(i), 30); } begin(i); };
  // 들르는 곳이 있는 미션: leg번째 장소가 지금 목표다
  let leg = 0; const cur = () => { const m = MISSIONS[mission]; if (m && (m.cop || m.flee)) return m.cop ? cop : flee; return m && m.via && m.via[leg] || m; };
  const mark1 = () => { const g = cur().goal; goal.visible = !tough(); goal.position.set(g.x, 0, g.y); gp.rotation.y = -g.a; gp.scale.set(g.l, 1, g.w); };
  // 손님: 인도에서 손을 흔들다가 차가 서면 걸어와 타고, 도착하면 내려서 걸어간다
  const man = (() => { const p = crowd.P.add('man', { top: '#c8553d', bot: '#2b3446' }); p.on = false; return { p, root: { get visible() { return man.p.on; }, set visible(v) { man.p.on = v; } }, x: 0, y: 0, a: 0, mode: '', t: 0 }; })();
  const crew = {}, casual = man.p;                       // 택시 손님은 부를 때마다 다른 사람이다
  function riderSet(m) {
    man.p.on = false; man.p = casual; if (!m || !m.taxi) return riderOne(m); const who = m.rides[leg >> 1][0]; man.p = crew[who] = crew[who] || crowd.P.add(who); Object.assign(man.p, { wave: 0, amp: 0, sit: 0, h: 0 }); [man.x, man.y] = m.via[leg].goal.man; man.t = 0; man.mode = 'wait'; man.p.on = true;
  }
  function riderOne(m) { man.mode = m && m.rider ? 'wait' : ''; man.root.visible = !!man.mode; if (man.mode) { [man.x, man.y] = m.rider[0]; man.t = 0; } }
  const line = ROUTE.make({ add: crowd.P.add, body: () => body(P, K), tail: () => trailBody(P, K), doors: k => car.doors && car.doors(k), beep: () => tone(1320, .1, .05, 'sine'), hiss: () => { tone(180, .3, .05, 'sawtooth'); tone(620, .12, .06, 'triangle'); },
    still: v => { for (const t of traffic) if (t.ring) t.skip = !v; } });
  // 도둑 추격
  const cop = CHASE.make({ scene, add: crowd.P.add, push, tone, siren, toast, car: makeCar, spec: k => CARS[k], mine: () => K, land: () => region, dress: q => car.police && car.police(Math.max(.001, Math.min(1, q))), flash: (v, now) => car.police && car.police.flash(v, now), jolt: () => { shake = .3; tone(120, .2, .3, 'sawtooth'); }, });
  // 도둑이 되어 도망치기
  const flee = FLEE.make({ scene, kit: MODELS.kit, add: crowd.P.add, push, tone, siren, toast, car: makeCar, spec: k => CARS[k], mine: () => K, land: () => region, jolt: () => { shake = .35; crash(.3); } }), race = RACE.make({ scene, push, tone, car: makeCar, spec: k => CARS[k], jolt: v => { shake = Math.max(shake, v); crash(v); }, count: s => { const e = $('cd'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = /[가-힣]/.test(s) ? 'go' : 'n'; } }), raw = () => cop.on || flee.on;   // raw: 미로 골목에서 하는 도둑잡기와 도망 미션
  // 쓰레기 수거. 통 하나를 비울 때마다 동전을 바로 준다
  const PAY = 30, haul = HAUL.make({ scene, kit: MODELS.kit, arms: () => car.arms, hull: () => car.hull, body: () => body(P, K), sfx: { tone, servo: (...a) => on() && servo(...a), clank: (...a) => on() && clank(...a), thump, hiss: () => { tone(180, .3, .05, 'sawtooth'); tone(620, .12, .06, 'triangle'); } } });
  const busy = () => man.mode === 'in' || man.mode === 'out' || line.busy() || cop.busy() || flee.busy() || haul.busy();
  const chime = m => { [784, 988, 659].forEach((f, i) => setTimeout(() => tone(f, .3, .08, 'sine'), i * 190)); toast(`${leg ? '다음' : '첫'} 정류장은 ${cur().stop}입니다`, 2600); };
  const door = () => { const b = body(P, K), r = K.W / 2 + .3, f = save.type === 'truck' ? K.L * .27 : K.solo ? 3.1 : 0; return [b.x + Math.cos(b.a) * f - Math.sin(b.a) * r, b.y + Math.sin(b.a) * f + Math.cos(b.a) * r]; };
  const thud = () => { tone(95, .16, .3, 'sine'); tone(210, .06, .12, 'triangle'); };
  function walk(dt) {
    if (MISSIONS[mission].cop) { const b = body(P, K); const r = cop.tick(dt, { ...b, v: P.v }, P, traffic.filter(t => !t.off).map(t => ({ x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W })), clock); if (r) finish(r === true, r); return; }
    if (MISSIONS[mission].flee) { const r = flee.tick(dt, { ...body(P, K), v: P.v }, traffic.filter(t => !t.off), clock); if (r) finish(r === true, r); return; }
    if (MISSIONS[mission].race) { const m = MISSIONS[mission], r = race.tick(dt, body(P, K), P, K); if (r !== undefined) finish(r > 0 && r <= m.win, r ? `${r}등으로 들어왔어요. ${m.win > 1 ? `${m.win}등 안에` : '1등으로'} 들어오면 깰 수 있어요.` : '모두 먼저 들어갔어요.'); return; }
    if (MISSIONS[mission].bus) { if (line.tick(dt)) { if (leg >= MISSIONS[mission].via.length) return finish(true); leg++; mark1(); chime(); } return; }
    if (MISSIONS[mission].haul) { const V = MISSIONS[mission].via; if (haul.tick(dt)) { save.coins += PAY; store(); [988, 1319].forEach((f, i) => setTimeout(() => tone(f, .2, .08, 'sine'), i * 110)); if (leg >= V.length) return finish(true); leg++; mark1(); toast(`동전 ${PAY}개! 뒤로 물러난 뒤 다음 쓰레기통으로 가세요`, 3000); } return; }
    if (!man.mode) return; man.t += dt; let go1 = 0; const m = MISSIONS[mission];
    if (busy()) {
      const [x, y] = man.mode === 'in' ? door() : m.taxi ? cur().goal.man : m.rider[1], d = Math.hypot(x - man.x, y - man.y);
      if (d > .08) { go1 = 1; man.a = Math.atan2(y - man.y, x - man.x); const s = Math.min(d, 1.5 * dt); man.x += Math.cos(man.a) * s; man.y += Math.sin(man.a) * s; man.end = 0; if (m.taxi && man.mode === 'out' && TX.run) { save.won = (save.won || 0) + Math.floor(TX.run) * 100; TX.fare = fare(); TX.run = 0; store(); tone(1180, .12, .08, 'sine'); toast(`요금 ${won(TX.fare)}입니다. 안녕히 가세요`, 2000); } }
      else if (man.mode === 'in') { man.mode = 'ride'; man.root.visible = false; thud(); toast(m.taxi ? `${m.rides[leg >> 1][2][2]}까지 가 주세요` + (m.calm ? `. 시속 ${m.calm}km를 넘으면 무서워요` : '') : '손님이 탔어요. 출발하세요', m.calm ? 3600 : 2400); leg++; mark1(); hold = 0; }
      else if ((man.end = (man.end || 0) + dt) > 1.1) { man.mode = 'bye'; if (m.taxi && leg < m.via.length) { leg++; hold = 0; riderSet(m); mark1(); toast(`다음 손님이 ${m.rides[leg >> 1][1][2]}에서 불러요`, 2600); return; } return finish(true); }
    }
    if (!go1 && man.mode !== 'ride') { const b = body(P, K), d = Math.hypot(b.x - man.x, b.y - man.y); man.a = d < 45 ? Math.atan2(b.y - man.y, b.x - man.x) : Math.atan2(3, 1); }
const p = man.p; p.x = man.x; p.y = man.y; p.a = man.a; p.amp += ((go1 ? 1 : 0) - p.amp) * Math.min(1, 8 * dt); p.wave += ((go1 || man.mode !== 'wait' ? 0 : 1) - p.wave) * Math.min(1, 7 * dt); p.ph = go1 ? p.ph + 7.2 * dt : p.ph + 6.5 * dt;
  }
  // 수거를 비출 자리 [앞으로, 옆으로, 높이]: 기둥이나 건물에 가리지 않는 첫 자리. 큰길에서는 찻길 쪽, 골목에서는 앞 위쪽
  let seat4 = [9.5, -8.2, 5]; const look4 = () => {
    const c = body(P, K), f = [Math.cos(c.a), Math.sin(c.a)], tall = innerWidth < innerHeight ? 1.25 : 1; return [[9.5, -8.2, 5], [9.5, 8.2, 5], [10.5, 4.5, 5.6], [10.5, -4.5, 5.6], [11, 2.2, 6.2], [11, -2.2, 6.2]].map(s => s.map(v => v * tall)).find(([u, v, h]) => { for (let i = 3; i <= 11; i++) { const k = i / 11, x = 2.6 + (u - 2.6) * k, y = v * k, z = 2 + (h - 2) * k, q = { x: c.x + f[0] * x - f[1] * y, y: c.y + f[1] * x + f[0] * y, a: 0, w: .9, h: .9 }; if (OBS.some(o => o.kind !== 'edge' && o.tall + 1.5 > z && push(o.kind === 'tree' ? { ...q, w: 3, h: 3 } : q, o))) return false; } return true; }) || [11.5, 0, 6.5].map(v => v * tall);
  };
  // 한 장소에서 1초 멈췄을 때
  function arrive() {
    const m = MISSIONS[mission], v = m.via && m.via[leg]; hold = 0;
    if (m.bus) { goal.visible = false; return line.arrive(leg); }
    if (m.haul) { goal.visible = false; toast('집게 팔로 쓰레기통을 들어 올려요', 1400); seat4 = look4(); return haul.grab(leg); }
    if (m.rider || m.taxi) { const v = m.taxi ? leg % 2 === 0 : m.via && m.via[leg]; goal.visible = false; if (!v) { [man.x, man.y] = door(); man.root.visible = true; thud(); } man.mode = v ? 'in' : 'out'; return; }
    if (!v) return finish(true); leg++; mark1(); tone(784, .2, .1, 'triangle'); toast(v.ok);
  }
  const COPS = ['n74', 'steel', 'boxy', 'mini', 'cab', 'jet'], copCar = () => COPS.includes(save.cop) ? save.cop : 'boxy';
  // 택시 미션의 자리를 실제 길에 맞춘다. 길을 따라 도착하는 방향의 오른쪽 가장자리에 세운다
  function plan(m) {
    if (m.via) return; const S = m.rides.flatMap(([, a, b]) => [a, b]), head = (r, end) => { const L = end ? r.slice().reverse() : r, p = L[0]; let q = L[1]; for (const k of L) if (Math.hypot(k[0] - p[0], k[1] - p[1]) > 6) { q = k; break; } return Math.atan2(q[1] - p[1], q[0] - p[0]) + (end ? Math.PI : 0); };
    const side = (at, a) => { const c = region.curb(at[0], at[1], 1); return c.ow || Math.cos(c.a - a) > 0 ? c : region.curb(at[0], at[1], -1); };
    let c = region.curb(...m.from, 1); c = side(m.from, head(region.path(c.x, c.y, c.a, region.curb(...S[0].slice(0, 2), 1)))); m.start = [c.x, c.y, c.a];
    const V = S.map((s, i) => { if (!i || S[i - 1][2] !== s[2]) c = side(s, head(region.path(c.x, c.y, c.a, region.curb(s[0], s[1], 1)), true)); /* 내린 자리에서 바로 태우면 같은 칸 */ return { goal: c, tip: i % 2 ? `${s[2]}에 내려 주세요` : `${s[2]}에서 손 흔드는 손님 옆에 세우세요` }; });
    const e = V.pop(); m.via = V; m.goal = e.goal; m.tip = e.tip;
  }
  // 택시 길 안내: 작은 지도의 노란 선, 길 위의 화살표, 남은 거리와 다음 방향
  const TX = { pts: null, key: '', left: 0, turn: '', wait: 0, fear: 0, fare: 0, run: 0, warn: 0, gas: false, used: 0, fill: 0, paid: 0, at: 0, dry: 0 };
  const chev = new T.InstancedMesh(new T.ShapeGeometry(new T.Shape([[1, 0], [-.15, .85], [-.75, .85], [.35, 0], [-.75, -.85], [-.15, -.85]].map(p => new T.Vector2(...p)))).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd12e', transparent: true, opacity: .8, depthWrite: false }), 12); chev.frustumCulled = false; chev.visible = false; chev.renderOrder = 2; scene.add(chev); const chevM = new T.Matrix4();
  const isTaxi = () => mission !== null && !!MISSIONS[mission].taxi;
  // 휘발유: 택시 미션에서만 닳는다. 연비 8km/L, 1L 1,780원, 통 50L. 처음에는 2L가 들어 있다
  const GAS = { km: 8, won: 1780, tank: 50 }, fuel = () => save.fuel === undefined ? 2 : save.fuel, liter = n => n.toFixed(n < 10 ? 2 : 1) + 'L', station = () => { const b = body(P, K); return region.pumps.reduce((a, p) => Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? p : a); };
  const aimAt = () => TX.gas ? station() : cur().goal;
  function burn(dt) {
    const f0 = fuel(), d = Math.min(f0, Math.abs(P.v) * dt / 1000 / GAS.km); save.fuel = f0 - d; TX.used += d;
    if (f0 >= 1 && save.fuel < 1) { toast('기름이 1L보다 적어요. 설정에서 주유소 찾기를 누르세요', 3600); tone(700, .2, .08, 'triangle'); }
    if (save.fuel > 0) { TX.dry = 0; return; } if (!TX.dry) { TX.dry = .01; toast('기름이 떨어졌어요. 긴급 주유를 불렀어요', 3000); } P.v *= Math.exp(-1.5 * dt); P.u *= Math.exp(-1.5 * dt);
    TX.dry += dt; if (TX.dry > 5) { TX.dry = 0; save.fuel = 2; save.won = Math.max(0, (save.won || 0) - 2 * GAS.won); store(); toast('긴급 주유 2L를 넣었어요. 손님을 모신 뒤 주유소에 들르세요', 3600); }
  }
  // 노란 주유 칸에 멈추면 저절로 들어간다. 번 돈만큼, 가득 찰 때까지. 출발하면 그친다. 넣는 동안은 true
  function pump(dt) {
    const p = wide && save.type === 'taxi' && !onFoot() && !robo() && region.pumps.find(q => Math.hypot(q.x - P.x, q.y - P.y) < 12), on = p && Math.abs(P.v) < .15 && parked(P, K, { goal: p });
    if (!on) { if (TX.fill) { toast(`${liter(TX.fill)} 넣었어요. ${won(Math.round(TX.paid))}`, 3000); TX.gas = false; store(); } TX.fill = TX.paid = TX.at = 0; return false; }
    if (TX.at < 0) return false; TX.at += dt; if (TX.at < .8) return false; const money = save.won || 0, d = Math.min(3 * dt, GAS.tank - fuel(), money / GAS.won), full = fuel() >= GAS.tank - .005;
    if (d < 1e-4 || full) { TX.at = -1; TX.gas = false; if (TX.fill) { toast(`${full ? '가득 찼어요' : '번 돈만큼 넣었어요'}. ${liter(TX.fill)}, ${won(Math.round(TX.paid))}`, 3400); [660, 880].forEach((f, i) => setTimeout(() => tone(f, .15, .08, 'triangle'), i * 130)); } else toast(full ? '이미 가득 차 있어요' : '번 돈이 없어요. 손님을 먼저 모셔다 드리세요', 3000); TX.fill = TX.paid = 0; save.won = Math.round(money); store(); return false; }
    if (!TX.fill) thud(); save.fuel = fuel() + d; save.won = money - d * GAS.won; TX.fill += d; TX.paid += d * GAS.won; toast(`주유 중 ${liter(TX.fill)}, ${won(Math.round(TX.paid))}. 그만 넣으려면 출발하세요`, 600); return true;
  }
  // 주유소에 들르거나 다른 길로 와서 반대쪽 차로로 닿게 되면, 정차 칸과 손님을 그쪽으로 옮긴다
  function flip(g) {
    const L = TX.pts, m = MISSIONS[mission]; if (TX.gas || !L || L.length < 2 || !g.at || g.ow || Math.hypot(g.x - P.x, g.y - P.y) < 60) return false; const [p, q] = L.slice(-2); if (Math.cos(Math.atan2(q[1] - p[1], q[0] - p[0]) - g.a) > -.5) return false;
    const n = region.curb(...g.at, -g.dir); n.at = g.at; cur().goal = n; mark1(); if (man.mode === 'wait' && leg % 2 === 0 && m.taxi) [man.x, man.y] = n.man; return true;
  }
  function guide(now) {
    const on = (isTaxi() || TX.gas && save.type === 'taxi') && wide && !busy() && !paused; chev.visible = on; if (!on) return; const b = body(P, K), g = aimAt(), key = mission + ':' + leg + ':' + (g.name || '');
    let k = -1, bd = 1e9, f = 0; const near = () => { const L = TX.pts; k = -1; bd = 1e9; for (let i = 1; L && i < L.length; i++) { const p = L[i - 1], q = L[i], dx = q[0] - p[0], dy = q[1] - p[1], u = Math.max(0, Math.min(1, ((b.x - p[0]) * dx + (b.y - p[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(b.x - p[0] - dx * u, b.y - p[1] - dy * u); if (d < bd) { bd = d; k = i; f = u; } } };
    near(); if (key !== TX.key || (bd > 22 && now > TX.wait)) { TX.key = key; TX.wait = now + 1500; TX.pts = region.path(b.x, b.y, b.a, g); if (flip(g)) TX.pts = region.path(b.x, b.y, b.a, aimAt()); near(); }
    const L = TX.pts; if (!L || k < 0) { chev.visible = false; TX.left = Math.hypot(g.x - b.x, g.y - b.y); TX.turn = ''; return; }
    const at = [L[k - 1][0] + (L[k][0] - L[k - 1][0]) * f, L[k - 1][1] + (L[k][1] - L[k - 1][1]) * f], R = [at, ...L.slice(k)], s = [0]; for (let i = 1; i < R.length; i++) s.push(s[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); TX.rest = R; const len = TX.left = s[s.length - 1];
    const pos = d => { d = Math.max(0, Math.min(len, d)); let i = 1; while (i < R.length - 1 && s[i] < d) i++; const u = (d - s[i - 1]) / (s[i] - s[i - 1] || 1); return [R[i - 1][0] + (R[i][0] - R[i - 1][0]) * u, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * u]; }, dir = (a, c) => { const p = pos(a), q = pos(c); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
    let n = 0; const go = (now / 130) % 9; for (let i = 0; i < 12; i++) { const d = 7 + i * 9 + go; if (d > len - 3) break; const a = dir(d - 2, d + 2), p = pos(d); chevM.makeRotationY(-a).setPosition(p[0] - Math.sin(a) * 2.2, .08, p[1] + Math.cos(a) * 2.2); chev.setMatrixAt(n++, chevM); } chev.count = n; chev.instanceMatrix.needsUpdate = true;
    TX.turn = ''; for (let i = 1; i < R.length - 1 && s[i] < 260; i++) { if (s[i] < 4 || len - s[i] < 8) continue; const d = dir(s[i] + 2, s[i] + 14) - dir(s[i] - 14, s[i] - 2), t = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(t) > .7) { TX.turn = `${s[i] < 25 ? '곧' : Math.round(s[i] / 10) * 10 + 'm 앞'} ${Math.abs(t) > 2.5 ? '유턴' : t > 0 ? '우회전' : '좌회전'}`; break; } }
    if (!TX.turn && R.length > 1) { const d = dir(0, 8) - b.a; if (Math.cos(d) < -.5 && Math.abs(P.v) < 6) TX.turn = '반대로 돌리세요'; }
  }
  // 요금: 손님을 태우고 달린 거리 1m마다 100원
  const fare = () => TX.fare + Math.floor(TX.run) * 100, won = n => n.toLocaleString('en') + '원', far = d => d < 1000 ? Math.round(d / 10) * 10 + 'm' : (d / 1000).toFixed(1) + 'km';
  function ride(dt, hits) {
    const m = MISSIONS[mission]; burn(dt); if (man.mode !== 'ride') { TX.run = 0; return; } TX.run += Math.abs(P.v) * dt; if (!m.calm) return;
    const over = Math.abs(P.v) * 3.6 > m.calm + 3; TX.warn -= dt; if (over) TX.fear += dt * .12; if (hits) TX.fear += .25; if ((over || hits) && TX.warn <= 0) { TX.warn = 3; toast('손님이 무서워해요. 천천히 가 주세요', 2000); tone(520, .15, .06, 'triangle'); } TX.fear = Math.min(1, TX.fear);
  }
  const taxiText = m => { const w = leg % 2 === 0, to = m.rides[leg >> 1][w ? 1 : 2][2]; return `${TX.gas ? '주유소' : (w ? '손님: ' : '') + to} ${far(TX.left)}${TX.turn ? ', ' + TX.turn : ''}. ${w ? '' : '요금 ' + won(fare()) + '. '}기름 ${liter(fuel())}. ${m.calm && !w ? `손님 기분 ${Math.round((1 - TX.fear) * 100)}%. ` : ''}${Math.floor(clock)}/${parOf(m)}초, 접촉 ${hitN}회`; };
  function begin(i) {
    if (wide && !MISSIONS[i].taxi && !MISSIONS[i].cop && !MISSIONS[i].flee && !MISSIONS[i].race) go(-1);   // 택시와 도둑잡기, 도망 말고는 주차 도시에서 한다
    const mb = MISSIONS[i].bus, need = MISSIONS[i].taxi ? 'taxi' : MISSIONS[i].haul ? 'trash' : mb ? 'arti' : MISSIONS[i].race ? 'rx' : MISSIONS[i].cop ? copCar() : ''; if (need ? save.type !== need : save.was) { const w = save.was || save.type; delete save.was; if (need && need !== w) save.was = w; swap(need || w); }
    mission = null;
    if ((K.tr || K.solo) && !mb && !MISSIONS[i].haul) { free(); garage(); open('gar'); return toast(K.name + (save.type === 'arti' ? '는 버스 미션만 돼요. 다른 차를 고르세요' : save.type === 'trash' ? '는 수거 미션만 돼요. 다른 차를 고르세요' : '는 자유주행만 돼요'), 3000); }
    morph0(); lidOff(1); leg = 0; const m = MISSIONS[i]; if (m.taxi) { load(); plan(m); go(m.start); Object.assign(TX, { key: '', pts: null, fear: 0, fare: 0, run: 0, warn: 0, hits: 0, gas: false, used: 0, dry: 0 }); } if (m.cop) { load(1); m.start = cop.from(m.at); go(m.start, 1); } if (m.flee) { load(1); m.start = flee.from(m.at); go(m.start, 1); } if (m.race) { load(2); m.start = race.from(m); go(m.start, 2); } mission = i; Object.assign(P, place(m.start, K)); riderSet(m); crowd.show(!!m.taxi, P.x, P.y); line.set(m.bus && m); haul.set(m.haul && m); undress(); cop.set(m.cop && m); flee.set(m.flee && m); race.set(m.race && m); clock = hitN = hold = turn = orb = tilt = 0; const tm = m.time === undefined ? myTime : m.time; if (tm !== save.time) setTime(tm); if (sig) signal(sig); setGear(1); snapCam = true;
    mark1(); open(null); if (m.race) return toast(m.tip, 3000); if (m.bus) chime(); if (m.cop) return toast('경찰차로 변신!', 2200); if (m.flee) return toast('경찰이 뒤에 있어요! 엑셀을 밟으세요', 2200); if (m.taxi) return toast(`손님이 ${m.rides[0][1][2]}에서 불러요. 노란 화살표를 따라가세요`, 3200);
    STREET.clear(traffic, m.start[0], m.start[1], m.bus || m.haul ? 20 : 14); if (m.haul) toast('지도의 노란 점이 쓰레기통이에요. 정면으로 보고 노란 칸에 세우세요', 3600);
  }
  // 지역 이동. n이 -1이면 주차 도시, 아니면 강동동의 n번째 출발 위치
  // k: 0 강동동, 1 도둑잡기의 미로 골목
  const lands = [];
  function load(k = 0) {
    if (!lands[k]) { lands[k] = k === 2 ? RACE.land(city.kit) : REGION.makeRegion(k ? CHASE.town() : GANGDONG, city.kit); scene.add(lands[k].root); if (!k) for (const p of lands[k].coins) coins.push(coin(p, 1)); }
    if (region) region.root.visible = false; region = lands[k]; region.night(TIMES[save.time].night);
  }
  // n이 [x, y, 방향]이면 강동동의 그 자리로 간다 (택시 미션). k가 1이면 미로 골목의 그 자리다
  function go(n, k = 0) {
    const spot = Array.isArray(n) && n; if (k) n = -1; else if (spot) { let d = 1e9; GANGDONG.marks.forEach((k, i) => { const q = Math.hypot(k[4] - spot[0], k[5] - spot[1]); if (k[3] && q < d) { d = q; n = i; } }); }
    morph0(); if (n >= 0) load(); wide = n >= 0 || !!k; cityG.visible = !wide; if (region) region.root.visible = wide; { const l = lampOn; setTime(save.time); lampOn = l; $('lamp').setAttribute('aria-pressed', l); } save.at = n; for (const k in was) delete was[k];
    const s = spot || wide && region.marks[n].slice(4) || (K.tr || K.solo ? [-28, 2.4, 0] : [15, -48, 0]); Object.assign(P, place(s, K), { load: 0 }); turn = orb = tilt = 0; if (sig) signal(sig); setGear(1); snapCam = true; camA = P.a;
    if (wide) { region.focus(P.x, P.y); traffic.forEach(t => { t.px = undefined; t.sig = 0; region.spawn(t, P.x, P.y, 45); }); } else { traffic.forEach(t => { delete t.off; t.m.root.visible = true; }); STREET.reset(traffic); STREET.clear(traffic, P.x, P.y, 14); } crowd.mode(wide, region, P.x, P.y);
  }
  // 강물과 지역 바깥은 막고, 길이 아닌 땅에서는 느려진다
  // 다른 차를 옆으로 민다. 너무 멀리 밀려 더 못 밀면 false
  const shove = (t, x, y) => { if (t.c) { if (x || y) { t.ox = (t.ox || 0) + x; t.oy = (t.oy || 0) + y; } else if (Math.hypot(t.ox || 0, t.oy || 0) > 4) return false; } t.x += x; t.y += y; return true; };
  let tuftW, edgeT = 0, touchT = 0, jamT = 0, jamS = 0, lastX = 0, lastY = 0, movX = 0, movY = 0, jamO = null, ta0 = 0, shyT = 0;
  // 발밑: 건물 옥상, 세워 둔 차, 고가도로처럼 지금 높이 아래에 있는 것 중 가장 높은 곳. wet이면 물이라 내릴 수 없다
  function under(near) {
    const b = body(P, KB()), h = P.h || 0; let top = wide ? region.roof(b.x, b.y, h) : 0, cap = 1e9, wet = false; if (h < .02 && !top && !P.air) { return { top: 0, cap, wet }; }
    for (const o of near) if (o.tall && o.kind !== 'bld' && o.tall <= h + .3 && push(b, o)) { if (o.kind === 'pond') wet = true; else top = Math.max(top, o.tall); }
    for (const o of wide ? region.slabs(b.x, b.y) : RULES.slabs) if (push(b, o)) { if (o.top <= h + .6) top = Math.max(top, o.top); else if (o.bot > h + .3) cap = Math.min(cap, o.bot); }
    if (wide && !top && region.ground(b.x, b.y) === 2) wet = true; return { top, cap, wet };
  }
  function lift(dt, near) {
    const w = under(near), fl = w.top; P.fl = fl; if (P.h + 1.3 > w.cap) { P.h = w.cap - 1.3; P.vh = Math.min(0, P.vh); }
    if (P.air) {
      if (w.wet && P.h < 1.3) { P.h = 1.3; P.vh = Math.max(0, P.vh); if (P.up < 0 && edgeT <= 0) { edgeT = 2; toast('물 위에는 내릴 수 없어요'); } }
      if (P.h <= fl && P.vh <= 0) { P.h = fl; P.vh = 0; P.air = 0; P.yaw = 0; if (Math.abs(P.v) > 1) crash(.12); toast(fl > 5 ? '옥상에 내렸어요' : '착륙'); }
    } else if (P.h > fl + .02) {                            // 옥상이나 고가에서 굴러떨어질 때
      if (K.fly && (w.wet || P.h > fl + .6 && P.vh === 0)) { P.air = 1; return; } P.vh -= 9.8 * dt; P.h += P.vh * dt;
      if (P.h <= fl) { P.h = fl; if (P.vh < -7) crash(.5); P.vh = 0; }
    } else { P.h = fl; P.vh = 0; }
  }
  const maze = () => wide && region === lands[1], track = () => wide && region === lands[2], outside = () => `여기부터는 ${track() ? '고속도로' : maze() ? '미로 골목' : '강동동'} 바깥이에요`;
  // 물가와 지도 끝: 멈추지 않고, 가던 쪽에 가까운 방향으로 가장자리를 따라 미끄러진다
  function shore(dt, x, y, a, stop) {
    const w = P.v < 0 ? -1 : 1, bad = (u, v) => region.ground(u, v) % 2 === 0, k = KB(), cx = x + Math.cos(a) * k.base / 2, cy = y + Math.sin(a) * k.base / 2, R = k.L / 2 + 1.5; let nx = 0, ny = 0;
    for (let i = 0; i < 24; i++) { const c = Math.cos(i * Math.PI / 12), s = Math.sin(i * Math.PI / 12); for (const q of [R * .5, R]) if (bad(cx + c * q, cy + s * q)) { nx -= c; ny -= s; } }
    const l = Math.hypot(nx, ny), ca = Math.cos(a) * w, sa = Math.sin(a) * w; if (l > .5) { nx /= l; ny /= l; } else { nx = -ca; ny = -sa; }
    let tx = -ny, ty = nx; if (tx * ca + ty * sa < 0) { tx = ny; ty = -nx; } const into = Math.max(0, -(ca * nx + sa * ny)), go = Math.abs(P.v) * dt * (1 - .5 * into), d = Math.atan2(ty, tx) - Math.atan2(sa, ca), r = Math.atan2(Math.sin(d), Math.cos(d));
    P.x = x + tx * go + nx * .02; P.y = y + ty * go + ny * .02; P.a = a + Math.max(-4 * dt, Math.min(4 * dt, r)) * Math.min(1, Math.abs(P.v) / 2); P.u *= .9; P.v *= Math.exp(-1.3 * into * dt);
    const c = Math.cos(P.a), s = Math.sin(P.a), mx = P.x + c * k.base / 2, my = P.y + s * k.base / 2; if (bad(mx, my)) { P.x = x; P.y = y; }   // 차 가운데는 절대 넘어가지 않는다
    if (K.tr) trail(P, K); if (edgeT <= 0) { edgeT = 1.5; toast(stop ? '물가입니다. 더 갈 수 없어요' : outside()); if (Math.abs(P.v) * into > 1.5) crash(.2); }
  }
  function terrain(dt, x, y, a) {
    const b = body(P, K), at = (u, v) => region.ground(b.x + Math.cos(b.a) * u - Math.sin(b.a) * v, b.y + Math.sin(b.a) * u + Math.cos(b.a) * v), kb0 = KB(), l = kb0.L / 2, w = kb0.W / 2 - .2, q = [at(l, w), at(l, -w), at(-l, w), at(-l, -w)]; edgeT -= dt;
    if (K.tr && !robo()) { const t = trailBody(P, K), c = Math.cos(t.a), s = Math.sin(t.a); for (const u of [-4.6, 0]) for (const v of [-1, 1]) q.push(region.ground(t.x + c * u - s * v, t.y + s * u + c * v)); }
    if (P.h > .4) { if (q.includes(0)) { P.x = x; P.y = y; P.v *= -.2; P.u *= -.2; if (edgeT <= 0) { edgeT = 1.5; toast(outside()); } } return; }
    const stop = q.find(k => k === 0 || k === 2);
    if (stop !== undefined && raw()) { const e = Math.cos(P.a) < 0 ? Math.PI : 0, d = Math.atan2(Math.sin(e - a), Math.cos(e - a)); P.x = x + Math.cos(e) * Math.abs(P.v) * dt * .6 * Math.sign(P.v || 1); P.y = y; P.a = a + Math.max(-4 * dt, Math.min(4 * dt, d)); }   // 다리는 모두 동서로 놓여 있다. 난간에 스치듯 다리를 따라 돌린다
    else if (stop !== undefined && !robo()) shore(dt, x, y, a, stop);
    else if (stop !== undefined) { P.x = x; P.y = y; P.a = a; if (K.tr && !robo()) { P.ta = ta0; P.tx = undefined; } const v = Math.abs(P.v); P.v *= -.15; P.u = 0; if (edgeT <= 0) { edgeT = 1.5; toast(stop ? '물가입니다. 더 갈 수 없어요' : outside()); if (v > 1.5) crash(.3); } }
    else if (q.every(k => k === 1) && Math.abs(P.v) > 11) P.v -= Math.sign(P.v) * (Math.abs(P.v) - 11) * .16 * dt;   // 들판과 숲: 시속 40km까지는 그대로, 그 위로 조금씩 무겁게
  }
  $('mReg').onclick = () => { if (mission !== null) free(); $('regs').innerHTML = `<button data-n="-1" aria-pressed="${!wide}"><b>주차 도시</b><span>미션을 하는 작은 도시</span></button>` + GANGDONG.marks.map((m, i) => m[3] ? `<button data-n="${i}" aria-pressed="${wide && save.at === i}"><b>${m[0]}</b><span>${m[0] === '에코델타시티' ? '남쪽 새 도시' : '강동동'}</span></button>` : '').join(''); open('reg'); };
  $('regs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n; b.lastChild.textContent = '이동 중…'; setTimeout(() => { go(n); open(null); store(); toast(n < 0 ? '주차 도시' : '강동동: ' + region.marks[n][0]); }, 30); };
  $('mGas').onclick = () => { if (TX.gas) { TX.gas = false; return toast('주유소 안내를 껐어요'); } if (!wide) { go(1); store(); } TX.gas = true; toast(`${station().name}로 안내해요. 노란 칸에 멈추면 기름이 들어가요`, 3600); };
  const undress = () => { if (car.police) { car.police(0); car.police.flash(false, 0); } };
  function free() { mission = null; TX.gas = false; chev.visible = false; riderSet(); crowd.show(false, P.x, P.y); line.set(); haul.set(); cop.set(); flee.set(); race.set(); undress(); if (car.doors) car.doors(0); if (save.was) { const w = save.was; delete save.was; swap(w); if (K.tr || K.solo) go(-1); store(); } if (maze() || track()) go(-1); if (save.time !== myTime) setTime(myTime); goal.visible = false; open(null); }
  function finish(ok, why) {
    const m = MISSIONS[mission], sad = m.taxi && m.calm && TX.fear >= .5, s = ok ? m.race ? Math.max(1, 4 - race.rank) : m.flee ? Math.max(1, 3 - (flee.worst > .6) - (m.bags ? clock > parOf(m) : flee.worst > .85)) : Math.max(1, 3 - (hitN > 0) - (clock > parOf(m)) - (sad ? 1 : 0)) : 0, first = Math.max(0, s - (save.stars[mission] || 0)), pay = ok ? Math.round(m.pay * (.25 + first / 3) / 5) * 5 : 0;
    if (ok) { save.stars[mission] = Math.max(s, save.stars[mission] || 0); save.coins += pay; store(); [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, .25, .1, 'triangle'), i * 120)); }
    $('eT').textContent = ok && m.race && race.rank === 1 ? '우승!' : ok ? (m.done || '주차 성공') : '다시 해볼까요'; $('eS').innerHTML = starsHtml(s);
    const rt = save.rt = save.rt || {}, fast1 = m.race && race.rank && race.time && (!rt[m.name] || race.time < rt[m.name]); if (fast1) { rt[m.name] = Math.round(race.time * 100) / 100; store(); }
    $('eP').textContent = ok && m.race ? `${race.of}대 가운데 ${race.rank}등, ${race.time.toFixed(2)}초${fast1 ? ' (내 최고 기록)' : `, 최고 기록 ${rt[m.name].toFixed(2)}초`}, 최고 시속 ${Math.round(race.top * 3.6)}km, 동전 ${pay}개` : ok && m.flee ? `${m.bags ? `${clock.toFixed(1)}초 (기준 ${parOf(m)}초), 돈 가방 ${m.bags}개` : `${m.hold}초 동안 버텼어요`}, 가장 위험했을 때 ${Math.round(flee.worst * 100)}%, 동전 ${pay}개` : ok ? `${clock.toFixed(1)}초 (기준 ${parOf(m)}초), ${m.cop ? '' : `접촉 ${hitN}회, `}${m.taxi ? `수입 ${won(TX.fare)}, 쓴 기름 ${liter(TX.used)}(${won(Math.round(TX.used * GAS.won))}), ` : ''}${m.calm ? sad ? '손님이 조금 무서워했어요, ' : '손님이 편안해했어요, ' : ''}동전 ${pay}개${m.haul ? `, 수거로 번 동전 ${m.bins.length * PAY}개` : ''}` : why; $('eN').hidden = !ok || mission === MISSIONS.length - 1; open('end');
  }
  $('eR').onclick = () => begin(mission); $('eF').onclick = free; $('eN').onclick = () => begin(mission + 1);

  // 차고
  const RIMS = ['#cfd5dc', '#23262b', '#d9a441', '#d23a32', '#2f6fe0'], GLOW = ['', '#19a7ff', '#ff3bb0', '#2bff88', '#ffb21a'];
  const sw = (id, arr, key, label) => { $(id).innerHTML = arr.map((c, i) => `<button class="sw" data-c="${c}" aria-label="${label} ${i + 1}" aria-pressed="${save[key] === c}" style="background:${c || '#07337f'}">${c ? '' : '끔'}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (b) { save[key] = b.dataset.c; build(); garage(); } }; };
  function garage() {
    $('fix').hidden = false; purse();
    $('gCar').innerHTML = [...new Set(['truck', 'ys', 'ix', 'carni', 'n74', 'steel', 'trash', 'taxi', 'arti', 'jet', 'tank', 'van', 'coupe', 'boxy', 'cab', 'mini', ...TYPES])].filter(t => !CARS[t].race).map(t => `<button data-t="${t}" aria-pressed="${t === save.type}">${CARS[t].name}${owned(t) ? '' : `<small class="price">동전 ${num(CARS[t].price)}</small>`}</button>`).join(''); buyUI();
    sw('gPaint', PAINTS, 'paint', '차체 색'); sw('gRim', RIMS, 'rim', '휠 색'); sw('gGlow', GLOW, 'glow', '하부 조명'); $('gWing').setAttribute('aria-pressed', save.wing); $('gWing').textContent = save.type === 'truck' ? '짐 싣기' : '리어 스포일러'; $('gWing').hidden = !!K.tr || !!K.solo || save.type === 'n74' || save.type === 'carni' || save.type === 'ix' || save.type === 'ys'; $('gH').value = save.lift;
  }
  function swap(t) { save.pt[save.type] = save.paint; save.paint = save.pt[t] || ({ ys: '#f4f5f6', taxi: '#f4f5f6', van: '#22262c', carni: '#f4f5f6', ix: '#9aa4ae', rx: '#e23b2e', coupe: '#1b4f9f', cab: '#8a7446', boxy: '#6e4434', mini: '#e23b2e', jet: '#f4f5f6', steel: '#b9bdc0', n74: '#94979a', tank: '#8fd129', trash: '#2a9d4c', arti: '#f6f7f8' }[t] || save.paint); save.type = t; turn = 0; build(); P.gear = 0; P.er = 0; leverUI(); }
  // 동전으로 사는 차. 사기 전에는 차고에서 구경만 하고(save.peek에 원래 차), 차고를 나가면 원래 차로 돌아온다
  let sure = 0;
  function unpeek() { sure = 0; if (!save.peek) return; const w = save.peek; delete save.peek; swap(w); if (P.h > .3 || K.tr || K.solo) go(wide ? Math.max(0, save.at) : -1); store(); }
  function buyUI() {
    const p = owned(save.type) ? 0 : K.price, left = p - save.coins; $('buy').hidden = !p; if (!p) return;
    $('buyT').textContent = left > 0 ? `동전 ${num(p)}개를 모으면 살 수 있어요. ${num(left)}개 남았어요` : '동전이 다 모였어요. 이제 살 수 있어요'; $('buyB').firstChild.style.width = Math.min(100, save.coins / p * 100) + '%';
    $('gBuy').disabled = left > 0; $('gBuy').textContent = sure ? '한 번 더 누르면 사요' : `동전 ${num(p)}개로 사기`; $('fix').hidden = true;
  }
  $('gBuy').onclick = () => {
    const p = K.price; if (owned(save.type) || save.coins < p) return; if (!sure) { sure = 1; return buyUI(); }
    sure = 0; save.coins -= p; save.own.push(save.type); delete save.peek; store(); garage(); toast(`${K.name}, 이제 내 차예요`, 3000); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .3, .1, 'triangle'), i * 130));
  };
  $('gCar').onclick = e => { const b = e.target.closest('button'); if (!b) return; const t = b.dataset.t; const o = K; if (mission !== null && (MISSIONS[mission].bus || MISSIONS[mission].cop || MISSIONS[mission].flee || MISSIONS[mission].race || MISSIONS[mission].taxi || MISSIONS[mission].haul || CARS[t].tr || CARS[t].solo)) { delete save.was; free(); open('gar'); } sure = 0; const w0 = save.peek || save.type; if (owned(t)) delete save.peek; else save.peek = w0; swap(t); if (o.tr || K.tr || o.solo || K.solo || P.h > .3) { const w = save.at; go(wide ? Math.max(0, w) : -1); } store(); garage(); };
  $('gWing').onclick = () => { save.wing = !save.wing; build(); garage(); }; $('gH').oninput = e => { save.lift = +e.target.value; car.hull.position.y = save.lift / 100; };
  $('mKey').onclick = () => open('key');
  $('mGar').onclick = () => { if (mission !== null) free(); P.v = P.u = 0; garage(); open('gar'); };

  // 지도
  const MQ = $('map').width / 208, MARK = MQ * 1.35, mc = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 640; {
    const x = base.getContext('2d'); x.scale(3, 3); x.translate(320 / 3, 320 / 3); x.fillStyle = '#86b562'; x.fillRect(-107, -107, 214, 214); x.fillStyle = '#c9c5bb'; x.fillRect(7, -83, 76, 76); x.fillRect(7, 7, 76, 76); x.fillRect(-83, -83, 76, 76); x.fillStyle = '#7b828c'; x.fillRect(11, -79, 68, 68);
    x.fillStyle = '#454a52'; for (const r of RULES.ROADS) { x.fillRect(r - 7, -97, 14, 194); x.fillRect(-97, r - 7, 194, 14); }
    for (const o of OBS) { if (o.kind === 'edge') continue; x.save(); x.translate(o.x, o.y); x.rotate(o.a); x.fillStyle = { car: '#dfe4ea', tree: '#4d8f3a', pond: '#4fa9cf' }[o.kind] || '#e9dfcf'; x.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); x.restore(); } }
  function map() {
    const c0 = body(P, K), c = onFoot() ? foot.F : c0;
    if (track()) return race.map(mc, $('map').width, c0, c0.a);
    if (wide) {
      const m = region.map, z = .75; mc.setTransform(MQ, 0, 0, MQ, 0, 0); mc.fillStyle = '#9fae95'; mc.fillRect(0, 0, 208, 208); mc.translate(104, 124); mc.rotate(-c.a - Math.PI / 2); mc.scale(z, z); mc.translate(-c.x, -c.y);
      const R = 190, sx = Math.max(0, (c.x - R - m.x) / m.px), sy = Math.max(0, (c.y - R - m.y) / m.px), sw = Math.min(m.canvas.width - sx, R * 2 / m.px), sh = Math.min(m.canvas.height - sy, R * 2 / m.px); if (sw > 0 && sh > 0) mc.drawImage(m.canvas, sx, sy, sw, sh, m.x + sx * m.px, m.y + sy * m.px, sw * m.px, sh * m.px);
      const dot = (x, y, col, r) => { if (Math.hypot(x - c.x, y - c.y) > 200) return; mc.fillStyle = col; mc.strokeStyle = '#1b1b1b'; mc.lineWidth = 2; mc.beginPath(); mc.arc(x, y, r, 0, 7); mc.fill(); mc.stroke(); };
      if (onFoot()) dot(c0.x, c0.y, '#1d6fe0', 9); for (const t of traffic) dot(t.x, t.y, '#fff', 6); for (const o of coins) if (o.w && !o.off) dot(o.x, o.y, '#ffc91f', 6); for (const k of region.marks) dot(k[1], k[2], '#2fe07c', 9); for (const p of region.pumps) dot(p.x, p.y, '#ff7a1a', 11);
      if (isTaxi() || TX.gas && chev.visible) { const L = TX.rest, g = aimAt(), d = Math.hypot(g.x - c.x, g.y - c.y), f = Math.min(1, 108 / (d || 1)); if (L && chev.visible) for (const [w, col] of [[11, '#1b1b1b'], [7, '#ffd12e']]) { mc.strokeStyle = col; mc.lineWidth = w; mc.lineJoin = mc.lineCap = 'round'; mc.beginPath(); let far = 0; L.forEach(([x, y], i) => { if (far > 1) return; if (Math.hypot(x - c.x, y - c.y) > 260) far++; i ? mc.lineTo(x, y) : mc.moveTo(x, y); }); mc.stroke(); } dot(c.x + (g.x - c.x) * f, c.y + (g.y - c.y) * f, TX.gas ? '#ff7a1a' : leg % 2 ? '#ff3b2f' : '#ffd12e', 12); }
      if (cop.on) {                                        // 도둑: 크게 깜박이는 빨간 점. 지도 밖이면 그 방향 가장자리에 붙는다
        const u = c.a + Math.PI / 2, dx = (cop.goal.x - c.x) * z, dy = (cop.goal.y - c.y) * z, X = dx * Math.cos(u) + dy * Math.sin(u), Y = dy * Math.cos(u) - dx * Math.sin(u), f = Math.min(1, 84 / (Math.abs(X) || 1), (Y < 0 ? 102 : 63) / (Math.abs(Y) || 1)), beat = performance.now() / 700 % 1;
        mc.setTransform(MARK, 0, 0, MARK, (104 + X * f) * MQ, (124 + Y * f) * MQ); mc.beginPath(); mc.arc(0, 0, 14 + beat * 14, 0, 7); mc.strokeStyle = `rgba(255,40,30,${1 - beat})`; mc.lineWidth = 4; mc.stroke(); mc.beginPath(); mc.arc(0, 0, 13, 0, 7); mc.fillStyle = '#ff2a1c'; mc.fill(); mc.strokeStyle = '#fff'; mc.lineWidth = 4; mc.stroke();
      }
      if (flee.on) {                                       // 경찰차: 빨강과 파랑으로 번갈아 깜박인다. 갈 곳은 노란 점(가방)과 초록 점(아지트)
        const u = c.a + Math.PI / 2, now = performance.now(), at = (x, y, r, f) => { const dx = (x - c.x) * z, dy = (y - c.y) * z, X = dx * Math.cos(u) + dy * Math.sin(u), Y = dy * Math.cos(u) - dx * Math.sin(u), k = Math.min(1, 85 / (Math.abs(X) || 1), (Y < 0 ? 103 : 64) / (Math.abs(Y) || 1)); mc.setTransform(MARK, 0, 0, MARK, (104 + X * k) * MQ, (124 + Y * k) * MQ); mc.beginPath(); mc.arc(0, 0, r, 0, 7); mc.fillStyle = f; mc.fill(); mc.strokeStyle = '#fff'; mc.lineWidth = 3; mc.stroke(); };
        if (flee.spot) at(flee.spot.x, flee.spot.y, 13, flee.spot.home ? '#19c266' : '#ffc91f'); for (const o of flee.cars) if (o.x < 9e4) at(o.x, o.y, 11, (now / 220 + o.i | 0) % 2 ? '#1560ff' : '#ff2a1c');
      }
      return arrowOn();
    }
    const z = 1.1; mc.setTransform(MQ, 0, 0, MQ, 0, 0); mc.fillStyle = '#86b562'; mc.fillRect(0, 0, 208, 208); mc.translate(104, 124); mc.rotate(-c.a - Math.PI / 2); mc.scale(z, z); mc.drawImage(base, -c.x * 3 - 320, -c.y * 3 - 320);
    const dot = (x, y, col, r) => { mc.fillStyle = col; mc.strokeStyle = '#1b1b1b'; mc.lineWidth = 1.5; mc.beginPath(); mc.arc((x - c.x) * 3, (y - c.y) * 3, r, 0, 7); mc.fill(); mc.stroke(); };
    if (onFoot()) { const d = Math.hypot(c0.x - c.x, c0.y - c.y), q = Math.min(1, 27 / (d || 1)); dot(c.x + (c0.x - c.x) * q, c.y + (c0.y - c.y) * q, '#1d6fe0', 8); } for (const t of traffic) dot(t.x, t.y, '#fff', 5); if (mission === null) for (const o of coins) if (!o.w && !o.off) dot(o.x, o.y, '#ffc91f', 5);
    if (mission !== null) { const g = cur().goal, d = Math.hypot(g.x - c.x, g.y - c.y), f = Math.min(1, 27 / d); dot(c.x + (g.x - c.x) * f, c.y + (g.y - c.y) * f, '#ffd12e', 10); }
    haul.left().forEach(o => { if (Math.hypot(o.x - c.x, o.y - c.y) < 34) dot(o.x, o.y, '#2fe07c', 6); });

    arrowOn();
  }
  function arrowOn() {
    const q = raw() ? MARK : MQ; mc.setTransform(q, 0, 0, q, 104 * MQ, 124 * MQ); mc.fillStyle = cop.on ? '#1d6fe0' : '#e23b2e'; mc.strokeStyle = '#fff'; mc.lineWidth = 3; mc.beginPath(); mc.moveTo(0, -15); mc.lineTo(10, 11); mc.lineTo(0, 5); mc.lineTo(-10, 11); mc.closePath(); mc.fill(); mc.stroke();
  }

  const shot = SHOT.make({ scene, OBS, push, tone, bot, body: () => body(P, K), rig: () => rig });

  foot = DRIVER.make({ add: crowd.P.add, push, toast, body: () => body(P, K), car: () => K, model: () => car, type: () => save.type, click: thud,
    solid: (x, y) => [...(wide ? region.obs(x, y) : OBS), ...traffic.map(t => ({ x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W, tall: 2 }))], land: (x, y) => !wide || ![0, 2].includes(region.ground(x, y)),
    mine: () => [body(P, K), ...(K.tr ? [trailBody(P, K)] : [])], mode(v) { $s('foot', v); joy.x = joy.y = 0; joy.id = null; stickUI(); inp.gas = inp.brake = 0; $('stick').setAttribute('aria-label', v ? '걸어서 움직이기' : '로봇 움직이기'); if (v && sig) signal(sig); },
    cannot: () => mission !== null ? '미션 중에는 내릴 수 없어요' : robo() ? '자동차로 돌아온 뒤에 내리세요' : P.air || P.h > .1 ? '땅에 내린 뒤에 내리세요' : Math.abs(P.v) > 2.5 ? '차를 세운 뒤에 내리세요' : '' });
  // 차에서 내리기는 뺐다 (0.41). 걷는 코드(driver.js)는 남아 있지만 부르는 곳이 없다

  const puffC = document.createElement('canvas'); puffC.width = puffC.height = 64; { const x = puffC.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const puffT = new T.CanvasTexture(puffC);

  const nitro = NITRO.make({ scene, puff: puffT, tone, toast, whoosh }); let longK = false;

  // 시뮬레이션
  function tick(dt) {
    const lk = (keys.KeyX ? 1 : 0) - (keys.KeyZ ? 1 : 0); if (lk) { orb = Math.max(-3.1, Math.min(3.1, orb + lk * 2 * dt)); dragged = performance.now(); }
    const kw = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    if (kw && !robo() && !onFoot()) turn = Math.max(-LOCK(), Math.min(LOCK(), turn + kw * (K.lock && !robo() ? 13 : 5) * dt));
    else if (grab === null) turn *= Math.exp(-(K.lock && !robo() ? Math.min(3, Math.abs(P.v) * .4) : 5) * dt);   // 트럭 핸들은 실제처럼 굴러갈 때만 저절로 풀린다
    const x0 = P.x, y0 = P.y, a0 = P.a, I = { gas: busy() || onFoot() ? 0 : robo() ? inp.gas : gasOn(), brake: busy() || onFoot() ? 1 : robo() ? inp.brake : brakeOn(), hand: 0, wheel: turn / LOCK(), gear }; ta0 = P.ta;
    let KF = road(); if (fsd.on) {                            // 손이 닿으면 바로 넘겨준다
      if (mission !== null || !K.fsd || robo() || onFoot()) fsd.off('', 1); else if (grab !== null || kw || inp.brake || keys.ArrowDown || keys.KeyS || keys.Space || keys.ShiftLeft || keys.ShiftRight) { fsd.off(''); toast('직접 운전으로 바꿨어요'); I.brake = brakeOn(); I.gas = gasOn(); }
      else { const press = inp.gas || keys.ArrowUp || keys.KeyW ? 1 : 0, o = fsd.drive(dt, P, KF, press); if (o) { I.gas = o.gas; I.brake = o.brake; I.gear = o.gear || gear; I.wheel = o.wheel; turn += Math.max(-7 * dt, Math.min(7 * dt, o.wheel * LOCK() - turn)); KF = { ...KF, acc: o.acc }; if (fsd.sig !== sig) signal(fsd.sig || sig); } else { I.gas = gasOn(); I.brake = brakeOn(); } }
    }
    P.up = K.fly && !flee.on && !busy() && !robo() && !onFoot() ? (inp.up || keys.KeyT ? 1 : 0) - (inp.dn || keys.KeyG ? 1 : 0) : cop.on && busy() && P.air ? -1 : 0; if (P.up > 0 && !P.air) { P.air = 1; if (P.vh < 0) P.vh = 0; }
    const wheels = !race.on && !robo() && !onFoot() && !busy() && !P.air && !(P.h > .1) && !K.tr; nitro.tick(dt, P, I.wheel, gear, inp.drift || keys.Space, inp.boost || keys.ShiftLeft || keys.ShiftRight, wheels); if (nitro.dr) { I.hand = 1; I.gas = 1; if (!inp.brake && !keys.ArrowDown && !keys.KeyS) I.brake = 0; } I.boost = nitro.on; if (nitro.on) I.gas = 1;
    if (race.on) race.input(I, P, dt);
    if (robo()) stomp(dt, I.gas, I.brake || I.hand, I.wheel); else if (P.air) fly(P, K, { ...I, up: P.up }, dt); else step(P, KF, I, dt); if (!robo() && !raw() && !busy() && !onFoot()) { const s = wx.shove(P.v); if (s) { P.x += s[0] * dt; P.y += s[1] * dt; } } if (K.tr && !robo()) trail(P, K);
    if (K.hy && !robo()) hybrid(P, K, onFoot() ? 0 : gasOn(), gear, dt);
    hitCool -= dt; if (!wide) edgeT -= dt; if (wide) { terrain(dt, x0, y0, a0); region.focus(P.x, P.y); }
    if (sig || haz) sigT += dt;
    if (sig && !fsd.on) { if (turn * sig > (K.lock ? 1.6 : .9)) sigArm = true; else if (sigArm && turn * sig < (K.lock ? .5 : .25)) signal(sig); }
    const me = { ...body(P, KB()), v: P.v, up: P.h > 1.8 }, mine = me.up ? [] : [me]; if (K.tr && !robo()) { const t = trailBody(P, K); for (const u of [-.36, 0, .36]) mine.push({ x: t.x + Math.cos(P.ta) * u * K.tr.L, y: t.y + Math.sin(P.ta) * u * K.tr.L }); } if (onFoot()) mine.push({ x: foot.F.x, y: foot.F.y }); cityT += dt;
    for (const t of traffic) if (wide) { t.v += Math.max(-9 * dt, Math.min(3 * dt, Math.min(t.top * .9, STREET.ahead(t, cop.on ? [...traffic, cop.thief] : flee.on ? [...traffic, ...flee.cars] : traffic, mine, crowd.road)) - t.v)); region.drive(t, dt, P.x, P.y); } else STREET.drive(t, dt, cityT, traffic, mine, crowd.road);
    shyT -= dt; if (crowd.step(dt, cityT, me, traffic) && shyT <= 0) { shyT = 3; toast('사람이 있어요. 천천히 가세요'); tone(720, .12, .06, 'triangle'); }
    if (K.tr && !robo()) crowd.step(0, cityT, { ...trailBody(P, K), v: P.v, up: false }, traffic);
    if (!wide && (mission === null || MISSIONS[mission].bus) && !P.air && P.v > 1.5 && shyT <= 0 && !robo() && !fsd.on && STREET.ran(x0, y0, P.x, P.y, P.a, cityT)) { shyT = 3; toast('빨간불이에요. 신호를 지켜 주세요'); }
    const all = [...(wide ? region.obs(P.x + Math.cos(P.a) * 1.4, P.y + Math.sin(P.a) * 1.4) : OBS), ...traffic.map(t => ({ x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W, tall: t.k.tall || 1.6, car: t }))];
    if (man.mode === 'wait') all.push({ x: man.x, y: man.y, a: 0, w: .6, h: .6, tall: 1.8 });
    all.push(...haul.obs());
    if (robo()) for (const o of wide ? region.slabs(me.x, me.y) : RULES.slabs) if (o.bot > (P.h || 0) + .5 && o.bot < (P.h || 0) + rig.tall * bot.t) all.push({ ...o, tall: 99 });   // 로봇은 키가 커서 낮은 지붕 아래로 못 들어간다
    if (P.air || P.h > 0) lift(dt, all); const hh = P.h + bot.z, near = hh > .05 ? all.filter(o => o.kind === 'edge' || !(o.tall <= hh + .3)) : all;   // 지금 높이보다 낮은 것은 넘어간다
    // 자동차는 부딪혀도 멈추지 않는다. 다른 차는 옆으로 밀어내고, 벽에서는 벽을 따라 차 머리를 돌려 가던 쪽으로 미끄러진다
    let slid = false; const scrape = v => { if (v > 2 && hitCool <= 0) { hitCool = .7; crash(Math.min(.3, .08 + v * .015)); shake = Math.max(shake, Math.min(.18, v * .015)); } };
    // 맞닿은 동안은 한 번으로 센다. 별에만 영향을 주고, 많이 부딪혀도 미션은 끝나지 않는다
    const touch = into => { if (mission === null || tough() || into < .15) return; const fresh = touchT <= 0; touchT = .6; if (!fresh) return; hitN++; toast(`접촉 ${hitN}회`); };
    const slide = (h, o) => {
      const ca = Math.cos(P.a), sa = Math.sin(P.a), w = P.v < 0 ? -1 : 1, n = -(ca * h[0] + sa * h[1]) * w;
      if (o.car && shove(o.car, 0, 0)) { const t = o.car, z = Math.sign((t.x - P.x) * -sa + (t.y - P.y) * ca) || 1, q = n > .5 ? 7 * dt : 0; shove(t, -h[0] * h[2] - sa * z * q, -h[1] * h[2] + ca * z * q); t.v = Math.min(t.v, 1); scrape(Math.abs(P.v) * .6); P.v *= Math.exp(-.5 * dt); touch(n * Math.abs(P.v)); return; }
      P.x += h[0] * h[2]; P.y += h[1] * h[2]; if (n > .02) jamO = o; if (n <= .02 || slid) return; slid = true; P.u *= Math.exp(-6 * dt); scrape(Math.abs(P.v) * n);
      let x = ca * w + h[0] * n, y = sa * w + h[1] * n;
      if (n > .97) { const T = cop.on ? cop.thief : flee.on && flee.spot || { x: P.x + ca * w, y: P.y + sa * w }, z = Math.abs(turn) > .3 ? Math.sign((-sa * -h[1] + ca * h[0]) * turn * w) : Math.sign((T.x - P.x) * -h[1] + (T.y - P.y) * h[0]); x = -h[1] * (z || 1); y = h[0] * (z || 1); }   // 정면이면 핸들을 돌린 쪽, 아니면 도둑이나 가던 쪽으로
      const d = Math.atan2(y, x) - Math.atan2(sa * w, ca * w), r = Math.atan2(Math.sin(d), Math.cos(d)); P.a += Math.max(-4.5 * dt, Math.min(4.5 * dt, r)) * Math.min(1, Math.max(0, Math.abs(P.v) - (tough() ? 0 : 1)) / 2); P.v *= Math.exp(-1.3 * n * dt);   // 주차하느라 살살 댄 때는 차 머리를 돌리지 않는다
      touch(n * Math.abs(P.v));
    };
    // 로봇은 부딪힌 만큼 밀려나고 속도를 잃는다
    const bump = h => {
      P.x += h[0] * h[2]; P.y += h[1] * h[2]; const into = -(Math.cos(P.a) * h[0] + Math.sin(P.a) * h[1]) * P.v; if (into > 0) P.v *= 1 - Math.min(1, into / (Math.abs(P.v) || 1) * 1.15); if (hitCool <= 0 && into > 1) { hitCool = .6; thump(.2); }
    };
    touchT -= dt;
    // 구석에 코가 끼면 두 벽 사이에서 떨기만 하므로, 한쪽으로 정해 놓고 빠져나올 때까지 차 머리를 돌린다
    const kj = 1 - Math.exp(-8 * dt); movX += ((P.x - lastX) / dt - movX) * kj; movY += ((P.y - lastY) / dt - movY) * kj; lastX = P.x; lastY = P.y;
    if (!robo() && !P.air && jamO && (I.gas || Math.abs(P.v) > 1.5) && Math.hypot(movX, movY) < Math.max(.2, Math.abs(P.v) * .35)) jamT = Math.min(.45, jamT + dt * (tough() || Math.abs(P.v) > 1.5 ? 1 : .3)); else jamT = Math.max(0, jamT - dt * 2);
    if (jamT > .15) { jamS = jamS || (Math.abs(turn) > .5 ? Math.sign(turn * P.v) : -Math.sign((jamO.x - P.x) * -Math.sin(P.a) + (jamO.y - P.y) * Math.cos(P.a)) * Math.sign(P.v)) || 1; slid = true; P.a += jamS * 2.6 * dt; P.v *= Math.exp(-.8 * dt); } else if (jamT <= 0) jamS = 0;
    jamO = null;
    for (let n = 0; n < 2; n++) for (const o of near) { const h = push(body(P, KB()), o); if (h && o.kind === 'edge' && P.air) { P.x += h[0] * h[2]; P.y += h[1] * h[2]; P.v *= .9; P.u *= .9; if (edgeT <= 0) { edgeT = 1.5; toast('여기가 도시 끝이에요'); } } else if (h && robo()) bump(h); else if (h) slide(h, o); }
    // 뒤에 달린 칸: 차 전체가 옆으로 밀리며 따라간다
    if (K.tr && !robo()) { const t0 = trailBody(P, K), L = wide ? [...region.obs(t0.x, t0.y), ...near.slice(-traffic.length)] : near; for (const o of L) { const h = push(trailBody(P, K), o); if (!h) continue; if (o.car && shove(o.car, -h[0] * h[2], -h[1] * h[2])) { o.car.v = Math.min(o.car.v, 1); scrape(Math.abs(P.v) * .3); touch(.2); continue; } const n = -(Math.cos(P.ta) * h[0] + Math.sin(P.ta) * h[1]) * Math.sign(P.v); P.x += h[0] * h[2]; P.y += h[1] * h[2]; P.tx += h[0] * h[2]; P.ty += h[1] * h[2]; if (n > 0) { P.v *= Math.exp(-3 * n * dt); scrape(Math.abs(P.v) * n); touch(n * Math.abs(P.v)); } } }
    if (cop.on) cop.touch(body(P, K), P); if (flee.on) flee.touch(body(P, K), P);
    shot.tick(dt); if (onFoot()) { let jx = joy.x, jy = joy.y; const ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0); if (kw || ky) { const l = Math.hypot(kw, ky) / (keys.ShiftLeft || keys.ShiftRight ? 1 : .6); jx = kw / l; jy = ky / l; } foot.tick(dt, jx, jy, camA + orb); }
    const filling = pump(dt);
    if (mission !== null) {
      walk(dt); if (mission === null || paused) return; if (busy() || filling) return;   // 손님이 타고 내리거나 기름을 넣는 동안은 시간을 재지 않는다
      clock += dt; if (MISSIONS[mission].taxi) { ride(dt, hitN - (TX.hits || 0)); TX.hits = hitN; } if (tough()) { hold = cop.on ? cop.g : flee.g; return; } const ok = !(P.h > .1) && !P.air && parked(P, K, cur()); gm.color.set(ok ? '#27d56b' : '#ffd12e');
      hold = ok && Math.abs(P.v) < .15 ? hold + dt : 0; if (hold > 1) arrive();
    } else { const b = onFoot() ? foot.F : body(P, K); for (const o of coins) { if (!o.w === wide) continue; if (o.off) { if ((o.off -= dt) <= 0) { o.off = 0; o.m.visible = true; } } else if (Math.hypot(o.x - b.x, o.y - b.y) < 2.4 && !(P.h > 3)) { o.off = 60; o.m.visible = false; save.coins += 10; store(); tone(1200, .15, .08, 'sine'); toast('동전 10개'); } } }
  }
  const where = () => { let b = null, d = 1e9; for (const k of region.marks) { const q = Math.hypot(k[1] - P.x, k[2] - P.y); if (q < d) { d = q; b = k[0]; } } return `부산 강서구 강동동. ${b}${d < 1000 ? ' ' + Math.round(d / 10) * 10 + 'm' : ' ' + (d / 1000).toFixed(1) + 'km'}`; };
  const sonar = SONAR.make({ canvas: $('sonar'), tone: (f, d, v) => tone(f, d, v) });
  function sensor(now) {
    const on = !robo() && !onFoot() && Math.abs(P.v) < 4 && !(P.h > .1) && !P.air && !paused && !race.on && $('gar').hidden; if (!on) return sonar.step(now, null);
    const b = body(P, K); sonar.step(now, { box: b, tail: K.tr ? trailBody(P, K) : null, v: P.v, gear, sound: save.sns !== false, obs: () => [...(wide ? region.obs(b.x, b.y) : OBS).filter(o => o.kind !== 'edge'), ...haul.obs(), ...traffic.filter(t => !t.skip).map(t => ({ x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W })), ...crowd.P.all.filter(p => p.on !== false && Math.abs(p.x - b.x) < 14 && Math.abs(p.y - b.y) < 14).map(p => ({ x: p.x, y: p.y, a: 0, w: .4, h: .4 }))] });
  }
  let shake = 0, snapCam = true, last = performance.now(), acc = 0, frame = 0, rollW = 0; const eye = new T.Vector3(), aim = new T.Vector3(), e2 = new T.Vector3(), a2 = new T.Vector3(), a3 = new T.Vector3();
  let camA = 0, shifted = false, slow = 0, ratio = Math.min(devicePixelRatio, 2);
  // 계산은 1초에 90번, 화면은 60번이나 120번이라 그대로 그리면 차가 떨린다. 직전 위치와 현재 위치 사이를 이어 그린다
  const was = {}, mark = () => { was.x = P.x; was.y = P.y; was.a = P.a; was.h = P.h || 0; bot.was = bot.t; bot.pph = bot.ph; was.r = P.ta - P.a; for (const t of traffic) { t.px = t.x; t.py = t.y; t.pa = t.a; } };
  const mix = (x0, y0, a0, o, k) => x0 === undefined || Math.hypot(o.x - x0, o.y - y0) > 1.5 ? o : { x: x0 + (o.x - x0) * k, y: y0 + (o.y - y0) * k, a: a0 + Math.atan2(Math.sin(o.a - a0), Math.cos(o.a - a0)) * k };
  const low = () => innerHeight < 521 && innerWidth > innerHeight;
  const pit = COCKPIT.make({ ren, scene, wx, spec: t => CARS[t], card: () => { const c = $('card').getBoundingClientRect(), m = $('map').getBoundingClientRect(), k = race.on && !low() ? $('rk').getBoundingClientRect() : m; return { right: Math.max(c.right, m.right, k.right), bottom: Math.max(c.bottom, m.bottom, k.bottom) }; }, menu: () => $('more').getBoundingClientRect(), gear: () => $('gear').getBoundingClientRect().left, dock: y => { $('sonar').style.top = y ? y + 'px' : ''; }, side: () => $('side').getBoundingClientRect(), get fly() { return !!K.fly; }, mode: v => $s('cock', v), label: b => { $('rcam').hidden = !b; if (b) $('rcam').style.cssText = `left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px`; } });
  let popK = 0, swing = 0, tiltF = 0, tiltR = 0, cine = 1, cineK = 0;
  function draw(dt, now) {
    const al = Math.min(1, acc * 90); let c = body(mix(was.x, was.y, was.a, P, al), K); const garageOn = !$('gar').hidden;
    const hN = P.h || 0, H = was.h === undefined || Math.abs(hN - was.h) > 2 ? hN : was.h + (hN - was.h) * al, ease = 1 - Math.exp(-6 * dt); car.root.rotation.order = 'YZX';
    tiltF += ((P.air ? (gasOn() ? -.1 * gear : 0) + (brakeOn() && P.v > 3 ? .1 : 0) + P.vh * .008 : 0) - tiltF) * ease; tiltR += ((P.air ? P.yaw * .2 : 0) - tiltR) * ease;
    car.root.position.set(c.x, H + (P.air ? Math.sin(now / 420) * .035 : 0), c.y); car.root.rotation.set(tiltR, -c.a, tiltF);
    if (car.trailer) { const w = x => Math.atan2(Math.sin(x), Math.cos(x)), n = w(P.ta - P.a), o = was.r === undefined ? n : w(was.r); const r = car.trailer.rotation.y = -(o + w(n - o) * al); if (car.trailer.userData.bend) car.trailer.userData.bend(r); }
    if (jetD) { const f = .8 + Math.random() * .3; jetD.visible = !!P.air; jetB.visible = !!P.air && !!gasOn() && gear > 0; jetD.scale.set(1, (P.up > 0 ? 1.25 : P.up < 0 ? .5 : .85) * f, 1); jetD.position.y = .1 * (1 - jetD.scale.y); jetB.scale.set(1, f, f); }
    ring.visible = P.air && H - (P.fl || 0) > .8; if (ring.visible) { ring.position.set(c.x, (P.fl || 0) + .15, c.y); ring.scale.setScalar(1 + Math.min(3, H * .02)); } rollW -= P.v * dt;
    cop.draw(al, now, TIMES[save.time].night); race.draw(al, now, TIMES[save.time].night); haul.draw(now); flee.draw(al, now, TIMES[save.time].night);
    const dk = Math.min(1, Math.abs(nitro.slip) * 4) * (P.air || robo() ? 0 : 1); nitro.draw(dt, c, K, H, P, paused); if (robo() && !bot.dir) nitro.k = 0;
    car.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -(P.steer * (1 - dk) + Math.max(-.55, Math.min(.55, nitro.slip)) * dk) : 0; w.children[0].rotation.z = rollW / w.userData.r; });
    const bt = bot.was + (bot.t - bot.was) * al, es = bt * bt * (3 - 2 * bt); if (rig && (bt > 0 || rig.grp.visible)) { car.root.position.y = H + bot.z; rig.set(bt, { ph: bot.pph + (bot.ph - bot.pph) * al, A: bot.A, step: bot.step, time: now / 1000, lean: bot.lean, yaw: bot.yaw, roll: bot.roll, run: bot.run, w: c, hit: bot.hit, arm: bot.arm, aim: bot.aim, air: Math.min(1, bot.z * 2) }); } dusty(dt); shot.draw();
    const br = brakeOn() || inp.hand; car.hull.rotation.z += ((br && Math.abs(P.v) > 1 ? -.02 : gasOn() ? .012 : 0) * K.sway - car.hull.rotation.z) * .1; car.hull.rotation.x += (-P.steer * P.v * .006 * K.sway - car.hull.rotation.x) * .1;
    lidTick(dt); fsd.draw(P); if (fsd.on && $('fsdT').textContent !== fsd.text) $('fsdT').textContent = fsd.text;
    if (car.pop) { popK += ((lampOn ? 1 : 0) - popK) * Math.min(1, 6 * dt); car.pop(popK); }   // 튀어나오는 전조등
    car.head.emissiveIntensity = lampOn ? 1.6 : bt > 0 ? .7 * es : 0; car.tail.emissiveIntensity = br ? 2 : lampOn ? .7 : .1; beam.intensity = lampOn ? 7 : 0; $('fly').style.visibility = robo() ? 'hidden' : '';
    const lit = (sig !== 0 || haz) && sigT % .8 < .4; if (lit !== sigLit) { sigLit = lit; if (sig || haz) tone(lit ? 1300 : 950, .04, .1); for (const [id, d] of [['bL', -1], ['bR', 1]]) $(id).classList.toggle('lit', lit && (haz || sig === d)); $('bH').classList.toggle('lit', lit && haz); }
    car.blink.forEach((m, i) => m.emissiveIntensity = lit && (haz || sig === i * 2 - 1) ? 2.5 : 0);
    const f = [Math.cos(c.a), Math.sin(c.a)]; beam.position.set(c.x + f[0] * (K.solo ? 4 : K.cam ? 5.2 : K.tr ? 3 : 1.6), .9 + H, c.y + f[1] * 1.6); beam.target.position.set(c.x + f[0] * 14, H * .4, c.y + f[1] * 14);
    for (const t of traffic) { const q = mix(t.px, t.py, t.pa, t, al); t.m.root.position.set(q.x, 0, q.y); t.m.root.rotation.y = -q.a; for (const w of t.m.wheels) w.children[0].rotation.z = -(wide ? (t.roll = ((t.roll || 0) + t.v * dt) % 1e3) : t.roll) / w.userData.r; t.m.root.visible = !t.off && Math.abs(q.x - c.x) + Math.abs(q.y - c.y) < 210; const bl = (now + t.top * 97) % 800 < 400; t.m.blink[0].emissiveIntensity = t.sig < 0 && bl ? 2.5 : 0; t.m.blink[1].emissiveIntensity = t.sig > 0 && bl ? 2.5 : 0; t.m.head.emissiveIntensity = TIMES[save.time].night * 1.4; t.m.tail.emissiveIntensity = t.v < 4 ? 1.5 : .3; }
    for (const o of coins) { o.m.rotation.y = now / 500; o.m.visible = mission === null && !o.off && !o.w !== wide && Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 400; }
    arrow.position.y = 4 + (css.matches ? 0 : Math.sin(now / 250) * .3);
    if (!look && now - dragged > 1500 && Math.abs(P.v) > 1.5) { orb *= Math.exp(-2.5 * dt); tilt *= Math.exp(-2.5 * dt); }
    // 내리면 화면이 차에서 사람에게로 부드럽게 옮겨 간다
    const fp = foot.draw(al), fk = fp && !garageOn ? foot.F.k * foot.F.k * (3 - 2 * foot.F.k) : 0; if (fk) { c = { x: c.x + (fp.x - c.x) * fk, y: c.y + (fp.y - c.y) * fk, a: foot.F.ph === 'walk' ? fp.a : c.a }; f[0] = Math.cos(c.a); f[1] = Math.sin(c.a); }
    { const ct = c.a + nitro.slip * .55, d = Math.atan2(Math.sin(ct - camA), Math.cos(ct - camA)), jr = (robo() || onFoot()) && !snapCam; camA += d * (snapCam ? 1 : 1 - Math.exp(-(jr ? 1.7 * (1 + Math.cos(d)) * (joy.x || joy.y || keys.ArrowLeft || keys.ArrowRight || keys.KeyA || keys.KeyD || Math.abs(P.v) > .3 ? .5 : onFoot() ? (K.tr ? 0 : .25) : .8) : 5) * dt)); }
    const p = cam.aspect < 1; let up = 0;
    if (garageOn) { const g = now / 4000 + orb, gr = K.solo ? 16 : K.cam ? 21 : K.tr ? 17 : save.type === 'truck' ? 7.2 : 6.2, m = K.solo ? 0 : K.cam ? 4.2 : K.tr ? 3.6 : 0; e2.set(c.x - f[0] * m + Math.cos(g) * gr, K.tr ? 5.5 : K.solo ? 9.5 : 3.1, c.y - f[1] * m + Math.sin(g) * gr); a2.set(c.x - f[0] * m, K.tr ? 1.6 : K.solo ? .9 : .6, c.y - f[1] * m); }
    else if (camN === 0) { const a = camA + orb, r = K.cam ? K.cam[p ? 0 : 1][0] : K.tr ? (p ? 21 : 18) : p ? 9 : 7.4, h = (K.cam ? K.cam[p ? 0 : 1][1] : K.tr ? (p ? 9.5 : 7.5) : p ? 4.6 : 3.1) + (flee.on ? 1.2 : 0) + tilt * 7; e2.set(c.x - Math.cos(a) * r, h, c.y - Math.sin(a) * r); a2.set(c.x + Math.cos(a) * 2.5, p ? .1 : .8, c.y + Math.sin(a) * 2.5); }
    else if (camN === 1) { const m = K.tr ? 4 : K.solo ? 1.5 : 0; e2.set(c.x - f[0] * (.1 + m), (p ? 21 : 17) + m * 3.5, c.y - f[1] * (.1 + m)); a2.set(c.x - f[0] * ((p ? 1.2 : .5) + m), 0, c.y - f[1] * ((p ? 1.2 : .5) + m)); up = 1; }
    else { const a = c.a + orb, [h, fx] = pit.eye(save.type); e2.set(c.x - f[1] * -.35 + f[0] * fx, h, c.y + f[0] * -.35 + f[1] * fx); a2.set(e2.x + Math.cos(a) * 10, h - (p ? 1.5 : low() ? 1.3 : 1.15) - tilt * 5, e2.z + Math.sin(a) * 10); }
    if (fk) { const a = camA + orb; if (camN === 0) { a3.set(c.x - Math.cos(a) * (p ? 5.2 : 4.6), (p ? 2.7 : 2.2) + tilt * 5, c.y - Math.sin(a) * (p ? 5.2 : 4.6)); e2.lerp(a3, fk); a3.set(c.x + Math.cos(a), p ? .75 : 1.1, c.y + Math.sin(a)); a2.lerp(a3, fk); } else if (camN === 1) e2.y -= 6 * fk; else { a3.set(c.x + Math.cos(c.a) * .16, 1.62, c.y + Math.sin(c.a) * .16); e2.lerp(a3, fk); a3.set(c.x + Math.cos(a) * 10, .9, c.y + Math.sin(a) * 10); a2.lerp(a3, fk); } }
    // 긴 차 옆에 서 있을 때는 카메라가 차 속으로 들어가지 않게 사람이 있는 쪽으로 비켜난다
    if (fk && K.tr && camN === 0 && !garageOn) for (const b of [trailBody(P, K), body(P, K)]) { const ca = Math.cos(b.a), sa = Math.sin(b.a), u = (e2.x - b.x) * ca + (e2.z - b.y) * sa, v = (e2.z - b.y) * ca - (e2.x - b.x) * sa, q = (fp.y - b.y) * ca - (fp.x - b.x) * sa < 0 ? -1 : 1, m = (b.h / 2 + 1) * Math.min(1, fk * 2.5); if (Math.abs(u) < b.w / 2 + 1 && v * q < m) { const k = m - v * q; e2.x -= sa * k * q; e2.z += ca * k * q; if (foot.F.ph === 'walk') { e2.y += k * .45; a3.set(c.x, a2.y + .25, c.y); a2.lerp(a3, Math.min(1, k)); } } }
    if (!garageOn && !css.matches) {                     // 승객이 타고 내릴 때와 경찰차로 변신할 때는 앞쪽 옆에서 비춘다
      const v = line.busy() ? 1 : haul.busy() ? 4 : cop.ph === 'change' ? 2 : cop.ph === 'arrest' || cop.ph === 'end' && mission !== null || flee.busy() && flee.t > .5 ? 3 : 0; if (v) cine = v; if (!v && cine === 3) cineK = 0; cineK += ((v && !(v === 2 && cop.t > 2.6) ? 1 : 0) - cineK) * (1 - Math.exp(-3 * dt)); const k = cineK < .002 ? 0 : cineK * cineK * (3 - 2 * cineK);
      if (k && cine === 3) { const g = flee.on ? flee.goal : cop.goal, x = Math.cos(g.a), y = Math.sin(g.a), q = (b, u, v, z) => b.set(g.x + x * u - y * v, z, g.y + y * u + x * v); q(a3, p ? -7.4 : -6, p ? -4.6 : -4, p ? 3 : 2.3); e2.lerp(a3, k); q(a3, 0, -1.1, p ? .2 : .7); a2.lerp(a3, k); }
      else if (k) { const [u, w, h, au, aw, ah] = cine === 4 ? [...seat4, p ? 1.4 : 2, 0, p ? 2.3 : 2.1] : cine === 1 ? (p ? [12.5, 7.2, 4.6, 1, 1.6, .2] : [11, 6.6, 3.4, 1.4, 1.4, .8]) : p ? [5.6, 3.4, 2.3, 0, 0, .1] : [4.6, 2.9, 1.7, 0, 0, .5], q = (b, x, y, z) => b.set(c.x + f[0] * x - f[1] * y, z, c.y + f[1] * x + f[0] * y); q(a3, u, w, h); e2.lerp(a3, k); q(a3, au, aw, ah); a2.lerp(a3, k); }
    }
    { const w = robo() && !css.matches && (bot.dir || bot.show > 0) ? 1 : 0; swing += ((w ? 2.45 : 0) - swing) * (1 - Math.exp(-(w ? 2.6 : 3.2) * dt)); }   // 변신하는 동안 카메라가 앞으로 돌아가 보여준다
    if (es > 0 && !garageOn) { const s = rig.S, lo = !p && innerHeight < 521, x = Math.min(1, bt * 2.6), es = x * x * (3 - 2 * x), a = camN ? c.a + orb : camA + orb + swing; if (camN === 0) { a3.set(c.x - Math.cos(a) * (p ? 12.5 : lo ? 12.5 : 10.5) * s, (p ? 6 : 4.9) * s + tilt * 7, c.y - Math.sin(a) * (p ? 12.5 : lo ? 12.5 : 10.5) * s); e2.lerp(a3, es); a3.set(c.x + Math.cos(a) * 2, (p ? 2 : lo ? 3.9 : 2.7) * s, c.y + Math.sin(a) * 2); a2.lerp(a3, es); } else if (camN === 1) e2.y += 5 * s * es; else { a3.set(c.x + f[0] * .55 * s, 4.85 * s, c.y + f[1] * .55 * s); e2.lerp(a3, es); a3.set(e2.x + Math.cos(a) * 10, e2.y - (p ? 2.6 : 2), e2.z + Math.sin(a) * 10); a2.lerp(a3, es); } }
    // 카메라는 차를 기준으로 한 위치만 부드럽게 바꾼다. 달릴 때 차와 카메라 간격이 흔들리지 않는다
    e2.x -= c.x; e2.z -= c.y; a2.x -= c.x; a2.z -= c.y; const fast = snapCam || camN || garageOn; eye.lerp(e2, fast ? 1 : 1 - Math.exp(-9 * dt)); aim.lerp(a2, fast ? 1 : 1 - Math.exp(-12 * dt)); snapCam = false;
    if (camN === 0 && !garageOn) eye.y = Math.max(.6, eye.y); cam.up.set(up ? f[0] : 0, up ? 0 : 1, up ? f[1] : 0); cam.position.set(eye.x + c.x, eye.y + H, eye.z + c.y); if (shake > .01) { cam.position.y += (Math.random() - .5) * shake * (css.matches ? 0 : 1); shake *= .85; } cam.lookAt(aim.x + c.x, aim.y + H, aim.z + c.y);
    if (garageOn !== shifted) { shifted = garageOn; if (shifted) cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (p ? .29 : .33), innerWidth, innerHeight); else { cam.clearViewOffset(); snapCam = true; } }
    // 속도감: 빨라질수록 시야가 넓어진다
    const inCar = camN === 2 && !garageOn && !fk && !fp && !(bt > 0) && !robo() && cineK < .002;
    const sp0 = Math.abs(P.v), fovT = inCar ? (p ? 78 : low() ? 70 : 64) + (css.matches ? 0 : Math.min(4, sp0 * .12) + nitro.k * 6) : (p ? 66 : 55) + (garageOn || camN === 1 || css.matches ? 0 : Math.min(17, sp0 * .55) + nitro.k * 11); if (Math.abs(fovT - cam.fov) > .02) { cam.fov += (fovT - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    const t = TIMES[save.time].p; sun.position.set(c.x + t[0], t[1], c.y + t[2]); sun.target.position.set(c.x, 0, c.y); sky.position.set(c.x, 0, c.y); city.sky.position.set(c.x, 0, c.y);
    $('rim').setAttribute('transform', `rotate(${turn * 57.3})`); const rev = Math.abs(turn) / 6.283, tell = K.lock && rev > .1; $('rev').style.display = tell ? '' : 'none'; if (tell) $('revT').textContent = (turn < 0 ? '◀' : '') + rev.toFixed(1) + (turn > 0 ? '▶' : '');
    if (frame++ % 4 === 0) {
      guide(now); map(); sensor(now); $('gas').classList.toggle('on', !!gasOn()); if (longK !== !!K.tr) $s('long', longK = !!K.tr); $('brake').classList.toggle('on', !!brakeOn()); $('sp').textContent = Math.round((P.air ? Math.hypot(P.v, P.u) : Math.abs(P.v)) * 3.6); $('rp').textContent = robo() ? '로봇' : P.air ? `높이 ${Math.round(P.h)}m` : (Math.round(rpmOf(P.v, gasOn()) / 50) * 50).toLocaleString('en') + ' rpm'; $('evOn').hidden = !K.hy || !!P.eng || robo(); $('pw').hidden = !K.ev; $('pw').firstChild.style.cssText = P.load < 0 ? `right:50%;width:${-P.load * 50}%;background:#2fe07c` : `left:50%;width:${(P.load || 0) * 50}%;background:#ffd12e`; wh.setAttribute('aria-valuenow', Math.round(turn / LOCK() * 100));
      const m = MISSIONS[mission]; $s('police', cop.on); $s('big', raw()); $s('flee', flee.on); $s('race', race.on); if (race.on) { $('rkN').textContent = race.rank; $('rkO').textContent = `/${race.of}`; $('rkD').textContent = race.ph === 'end' ? '결승선 통과' : `결승까지 ${Math.ceil(race.left)}m`; $('rkT').textContent = race.time.toFixed(1) + '초'; $s('tow', race.tow > .4); $('rkB').innerHTML = race.dots().map(([k, c]) => `<i style="left:${k * 100}%;background:${c}"></i>`).join('') + `<i class="me" style="left:${(1 - race.left / RACE.LEN) * 100}%"></i>`; } if (flee.on) { const e = $('catch'); e.className = flee.k && flee.ph === 'run' ? 'hot' : ''; e.firstChild.textContent = flee.ph === 'bust' ? '붙잡혔어요' : m && m.bags ? `${flee.spot && flee.spot.home ? '아지트' : `돈 가방 ${flee.n}/${m.bags}`}, ${Math.round(Math.hypot(flee.spot.x - P.x, flee.spot.y - P.y))}m` : m ? `남은 시간 ${Math.max(0, Math.ceil(m.hold - clock))}초` : ''; e.lastChild.firstChild.style.cssText = `width:${flee.g * 100}%;background:${flee.g > .55 ? '#ff5a4a' : '#ffd12e'}`; } $('hold').hidden = !m; $('hold').firstChild.style.width = Math.min(100, hold * 100) + '%';
      $('ct').textContent = m ? `${mission + 1}. ${m.name}` : wide ? ((region.road(P.x, P.y) || {}).n || '강동동') : '자유주행'; $('cp').textContent = m ? (m.race ? `${race.rank}등, 결승까지 ${Math.ceil(race.left)}m` : m.flee ? `가장 가까운 경찰차 ${Math.round(Math.min(999, flee.d))}m. 막대가 다 차면 붙잡혀요` : m.cop ? cop.ph === 'change' ? '경찰차로 변신하고 있어요' : cop.ph !== 'run' ? '도둑을 붙잡고 있어요' : `${cop.of > 1 ? `도둑 ${cop.n}/${cop.of}. ` : ''}${cop.d < m.reach ? '좋아요, 계속 붙으세요' : `도둑까지 ${Math.round(cop.d)}m`}. 남은 시간 ${Math.max(0, Math.ceil(m.lim - clock))}초` : haul.busy() ? '쓰레기통을 비우고 있어요' : line.busy() ? `승객이 타고 내려요. 버스에 ${line.count()}명` : m.bus && !parked(P, K, cur()) ? `${cur().stop}로, 승객 ${line.count()}명. ${Math.floor(clock)}/${parOf(m)}초, 접촉 ${hitN}회` : man.mode === 'in' ? '손님이 타고 있어요' : man.mode === 'out' ? '손님이 내리고 있어요' : parked(P, K, cur()) ? '좋아요. 브레이크를 밟고 1초 멈추세요' : m.taxi ? taxiText(m) : `${m.haul ? `쓰레기통 ${leg + 1}/${m.bins.length}. ` : ''}${save.small !== false ? '' : cur().tip + '. '}${Math.floor(clock)}초 / ${parOf(m)}초, 접촉 ${hitN}회`) : onFoot() ? foot.F.ph !== 'walk' ? foot.F.ph === 'out' ? '차에서 내리고 있어요' : '차에 타고 있어요' : foot.near() ? '걸어 다니세요. 타기를 누르면 차에 타요' : '파란 점이 내 차예요. 가까이 가면 탈 수 있어요' : robo() ? '왼쪽 조이스틱으로 움직이세요. 끝까지 밀면 뜁니다' : TX.gas && wide && save.type === 'taxi' ? `주유소 ${far(TX.left)}${TX.turn ? ', ' + TX.turn : ''}. 기름 ${liter(fuel())}, 번 돈 ${won(Math.round(save.won || 0))}` : save.small !== false ? '' : wide ? where() : '동전을 모으거나 미션을 고르세요';
    }
    if (on()) {
      const sp = Math.abs(P.v), t = ac.currentTime, gas = gasOn();
      if (K.hy || !K.ev) {                                 // 폭발 주파수: 4기통은 1회전에 두 번. 하이브리드는 방음이 잘된 차라 부드럽게
        const er = Math.max(600, P.er || 0), fire = er / 30 * (K.cyl || 4) / 4, loud = K.hy ? 1 : K.cyl === 6 ? 1.35 : 1.1; eng.frequency.setTargetAtTime(fire, t, .04); eng2.frequency.setTargetAtTime(fire * 2.005, t, .04); engF.frequency.setTargetAtTime(420 + er * .12 + gas * 350, t, .12);
        const real = rec.pull && rec.cruise, go = !paused && !robo() && !onFoot() && (P.eng || !K.hy);
        engG.gain.setTargetAtTime(go ? (.05 + gas * .055) * (real ? .28 : 1) : 0, t, go ? .16 : .1);
        if (real) {
          for (const r of [rec.pull, rec.cruise]) r.o.playbackRate.setTargetAtTime(fire / r.hz, t, .05);
          const push = gas * Math.min(1, .45 + er / 9000); rec.pull.g.gain.setTargetAtTime(go ? (.03 + push * .36) * loud : 0, t, .12); rec.cruise.g.gain.setTargetAtTime(go ? (.25 - push * .12) * loud : 0, t, go ? .1 : .14);
          hyF.frequency.setTargetAtTime((700 + er * .16 + gas * 900) * loud, t, .15);
        }
      } else { engG.gain.setTargetAtTime(0, t, .05); for (const n of ['pull', 'cruise']) if (rec[n]) rec[n].g.gain.setTargetAtTime(0, t, .05); }
      if (rec.cabin) { rec.cabin.o.playbackRate.setTargetAtTime(.8 + sp * .012, t, .3); rec.cabin.g.gain.setTargetAtTime(K.hy && !paused && !robo() ? Math.min(.4, sp * .016) : 0, t, .2); } { const sk = paused || robo() ? 0 : nitro.heat || 0; skidG.gain.setTargetAtTime(sk * 1.1, t, .05); for (const [b, f] of skidF) b.frequency.setTargetAtTime(f * (.86 + Math.min(.3, sp * .012) + Math.random() * .05), t, .06); }
      jetG.gain.setTargetAtTime(paused ? 0 : !P.air ? nitro.k * .42 : .13 + (P.up > 0 ? .12 : 0) + gas * .07, t, .08); roadG.gain.setTargetAtTime(paused || P.air || robo() ? 0 : Math.min(K.ev ? .2 : .12, sp * (K.ev ? .008 : .006)), t, .15);
      const live = K.ev && !paused && !robo() && !onFoot() ? 1 : 0, turnHz = (K.hy ? sp * K.ev.rpm : rpmOf(P.v)) / 60, soft = K.hy ? .42 : 1, ld = Math.abs(P.load || 0), rise = Math.min(1, sp / 6), kmh = sp * 3.6;
      // 모터 8차, 감속기 17차, 인버터 24차 성분. 힘을 쓰거나 회생할 때 커진다
      [[8, .028 + ld * .085], [17.3, .010 + ld * .032], [24, .006 + ld * .022]].forEach(([order, g], n) => { ev.m[n].o.frequency.setTargetAtTime(Math.max(30, turnHz * order), t, .03); ev.m[n].g.gain.setTargetAtTime(live * rise * g * soft, t, .06); });
      // 멈춰 있으면 거의 들리지 않게, 움직이기 시작하면 서서히 커진다
      const roll = Math.min(1, kmh / 12), vess = live * (gear ? Math.max(0, Math.min(1, (32 - kmh) / 10)) : 0) * (.16 + .84 * roll * roll * (3 - 2 * roll)), up = 1 + kmh / 90;
      [[220, .034], [277.6, .02], [330.6, .022]].forEach(([f, g], n) => { ev.v[n].o.frequency.setTargetAtTime(f * up * (gear < 0 ? .94 : 1), t, .25); ev.v[n].g.gain.setTargetAtTime(vess * g, t, .45); });
      ev.af.frequency.setTargetAtTime(340 + kmh * 9, t, .3); ev.airG.gain.setTargetAtTime(vess * .05, t, .45);
      if (live && gear < 0 && now > nextRev) { nextRev = now + 1000; tone(880, .28, .07, 'sine'); }   // 후진 알림
    }
    if (region) region.root.visible = wide; city.tuft(c.x, c.y, wide ? region.bare : city.lawn, wide !== tuftW); tuftW = wide; if (!wide) city.cars(c.x, c.y); crowd.sync(c.x, c.y); if (!wide) props.lights(cityT);
    { const roofs = frame % 6 === 0 ? wide ? region.slabs(c.x, c.y) : RULES.slabs : null; if (on()) wx.sound(ac, out.input, { inCar, quiet: paused });
      if (wx.draw(dt, { cam, c, h: H, v: P.v, half: [K.L / 2 + .1, K.W / 2 + .1, H + (car.tall = car.tall || new T.Box3().setFromObject(car.hull).max.y - car.root.position.y)], slabs: roofs, inCar, paused, robo: robo(), sfx: on() ? wx.sfx(ac, out.input) : null })) { sky1(wx.pick()); toast(wx.now.say || '날씨가 갰어요', 2600); } }
    if (inCar) pit.render({ wide: low(), type: save.type, c, K, H, cam, dt, turn, steer: P.steer, gear, v: P.v, rpm: rpmOf(P.v, gasOn()), load: P.load, sig, haz, lit: sigLit, root: car.root, paint: car.coat.color, tr: K.tr ? trailBody(P, K) : null, hemi, sun, map: $('map'), place: track() ? '고속도로' : maze() ? '미로 골목' : wide ? '강서구 강동동' : '주차 도시', fast: slow < .019, slow: slow > .03 }); else { pit.off(); ren.render(scene, cam); }
  }
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; slow = slow * .97 + dt * .03; if (slow > .034 && ratio > 1 && frame > 90) { ratio = Math.max(1, ratio - .4); ren.setPixelRatio(ratio); size(); slow = 0; frame = 0; } /* 느린 폰은 해상도를 낮춤 */ if (!paused) for (acc += dt; acc >= 1 / 90 && !paused; acc -= 1 / 90) { mark(); tick(1 / 90); } draw(dt, now); }
  const size = () => { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 55; cam.updateProjectionMatrix(); }; addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : wake(); });

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ p: [P.x, P.y, P.a], mission, leg, clock, hitN, camN, at: wide ? save.at : -1 }));
  function start(d) {
    size(); wxUI(); sound(save.snd !== false); setTime(save.time % 3); build(); setGear(1); if (save.at >= 0 && GANGDONG.marks[save.at]) go(save.at); else if (K.tr || K.solo) go(-1); store(); snapCam = true;
    if (d && d.p) { if (d.at !== undefined) go(d.at); if (MISSIONS[d.mission]) begin(d.mission); if (MISSIONS[d.mission] && MISSIONS[d.mission].via && d.leg && !MISSIONS[d.mission].rider && !MISSIONS[d.mission].bus && !MISSIONS[d.mission].cop && !MISSIONS[d.mission].taxi && !MISSIONS[d.mission].haul) { leg = d.leg; mark1(); } clock = d.clock || 0; hitN = d.hitN || 0; camN = d.camN || 0; [P.x, P.y, P.a] = d.p; P.ta = P.a; P.tx = undefined; }
    requestAnimationFrame(t => { last = t; loop(t); });
  }
  // 안드로이드 뒤로 가기: 열린 창을 닫거나 미션을 나간다. 할 일이 없으면 false
  const back = () => { if (isMenu()) { menuOn(false); return true; } if (SH.every(i => $(i).hidden) && mission === null) return false; if (!$('mis').hidden) open(null); else if (!$('reg').hidden) open(null); else if (!$('gar').hidden) { open(null); store(); } else free(); return true; };
  window.GAME = { race, wx, skyGo, wipeGo, view: n => camN = n, swap: t => swap(t), fsd, fsdGo, frame: dt => draw(dt, performance.now()), TX, haul, cur, guide, pit, sonar, nitro, cop, flee, line, camA: () => camA, shot, foot, joy, act, morph, bot, rig: () => rig, tick, back, audio: () => ({ ac, out }), P, inp, begin, free, go, region: () => region, traffic, man, crowd, ren, scene, cam, time: v => v === undefined ? cityT : cityT = v, state: () => ({ mission, leg, clock, hitN, hold, gear, rpm: rpmOf(P.v), engine: !!P.eng, load: P.load, fov: cam.fov, turn, sig, haz, lit: sigLit, calls: ren.info.render.calls, tris: ren.info.render.triangles }), set: (w, g) => { grab = 0; turn = w; setGear(g); } };
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
