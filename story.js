// 이야기 미션 "새벽단". 등장인물, 이름, 줄거리는 이 게임을 위해 새로 지은 것이다.
(function () {
  const T = THREE, NAME = { ga: '가온', han: '하늬', ma: '마루', bk: '흑연 장군', so: '그을음단', me: '' };
  // 단계: say 대화, go 이동, bot 변신, drums 과녁, foes 전투, orbs 모으기, chase 추격, guard 탑 지키기
  const CH = [
    { name: '잠에서 깬 자동차', time: 0, at: [15, -48, 0], steps: [
      { say: [['me', '정비사 하늬가 낡은 차의 시동을 걸자, 계기판에 처음 보는 별 무늬가 떠올랐다.'], ['han', '어? 이 차, 방금 말을 한 것 같은데…'], ['ga', '백 년 만에 눈을 떴다. 나는 가온. 멀리서 온 새벽단의 로봇이다.'], ['han', '로봇이라고요? 그럼 일어서 볼 수 있어요?']] },
      { bot: 1, tip: '빨간 변신 버튼을 누르세요' }, { say: [['han', '세상에, 진짜였어!'], ['ga', '몸이 굳었군. 조금 걸어 봐야겠다.']] },
      { go: [44, -48, 4], tip: '왼쪽 조이스틱으로 노란 칸까지 걸어가세요' }, { say: [['ga', '이제 팔을 풀 차례다. 저 빈 드럼통이면 되겠지.']] },
      { drums: [[54, -48], [59, -46], [63, -49]], tip: '주먹과 발사로 드럼통 3개를 쓰러뜨리세요' }, { say: [['ga', '좋아, 힘이 돌아왔다. 그런데 하늘에 그을음 냄새가 난다.'], ['han', '그을음이요?'], ['ga', '별빛을 훔치는 녀석들, 그을음단이다. 곧 이 도시로 온다.']] }] },
    { name: '첫 번째 그을음', time: 0, at: [71, -30, Math.PI / 2], steps: [
      { say: [['han', '남쪽 공터에 검은 차들이 나타났대요. 번호판도 없고요!'], ['ga', '사람들을 먼저 대피시켜 줘. 내가 간다.']] },
      { go: [72, 22, 6], tip: '남쪽 공터로 달려가세요' }, { say: [['so', '별씨앗 냄새가 나는군. 새벽단이 아직 살아 있었나?'], ['ga', '이 도시에는 손대지 못한다.']] },
      { foes: [['sedan', 48, 28, 60], ['hatch', 50, 16, 50]], tip: '변신해서 그을음단을 막으세요' }, { say: [['ga', '이 녀석들은 졸개다. 별씨앗을 찾으러 온 거야.'], ['han', '별씨앗이 뭔데요?'], ['ga', '우리 고향 별의 마지막 불씨. 여러 조각으로 나누어 이 도시에 숨겨 두었지.']] }] },
    { name: '하늬를 데려와라', time: 1, at: [90, 40, -Math.PI / 2], steps: [
      { say: [['han', '가온! 별씨앗 지도를 찾았는데, 검은 차가 저를 따라와요!'], ['ga', '그 자리에 있어. 바로 간다.']] },
      { go: [3, 50, 5], who: [8.6, 50], time: 60, tip: '하늬가 있는 곳으로 가세요' }, { say: [['han', '탔어요! 빨리 출발해요!']], ride: 1 },
      { go: [-87, -50, 6], time: 75, tip: '하늬를 태우고 서쪽 길로 빠져나가세요' }, { say: [['so', '지도를 내놓아라.'], ['ga', '하늬, 뒤로 물러나 있어.']] },
      { foes: [['suv', -87, -76, 80], ['sedan', -90, -20, 70, 1]], tip: '뒤쫓아 온 그을음단을 막으세요. 총알은 점프나 돌진으로 피해요' }, { say: [['han', '지도에 따르면 조각은 다섯 개예요.'], ['ga', '녀석들보다 먼저 모아야 한다.']] }] },
    { name: '흩어진 별씨앗', time: 0, at: [10, 0, 0], steps: [
      { say: [['han', '조각이 낮에만 잠깐 빛난대요. 해가 지기 전에 다 모아요!'], ['ga', '달리는 건 자신 있지.']] },
      { orbs: [[90, -45], [45, -90], [-45, -90], [-90, 0], [0, 45]], time: 140, tip: '빛나는 조각 5개를 모으세요' }, { say: [['ga', '다 모았다. 따뜻하군… 고향이 떠오르는 빛이야.'], ['me', '그때 지붕 위에서 검은 그림자가 내려앉더니, 조각 하나를 낚아채 달아났다.']] }] },
    { name: '달아나는 그림자', time: 2, at: [-20, 2.5, 0], steps: [
      { say: [['so', '느림보 고철은 따라오지도 못하겠지!'], ['ga', '하늬, 꽉 잡아.']] },
      { chase: { t: 'sport', from: [8, 2.5], path: [[90, 0], [90, 90], [0, 90], [0, 0]], v: 10.5 }, time: 150, tip: '그림자에 바짝 붙으세요' },
      { say: [['so', '칫, 어쩔 수 없군. 여기서 끝내 주지.']] }, { foes: [['sport', 0, 0, 130, 1, 'near']], tip: '그림자를 쓰러뜨리고 조각을 되찾으세요' },
      { say: [['ga', '조각을 되찾았다.'], ['so', '크크… 이미 늦었다. 장군님이 오신다.']] }] },
    { name: '불빛 탑을 지켜라', time: 1, at: [90, 60, -Math.PI / 2], steps: [
      { say: [['han', '공터에 불빛 탑을 세웠어요. 별씨앗을 넣으면 우주로 신호를 보낼 수 있어요.'], ['ga', '신호가 닿으면 흩어진 새벽단이 답할 거다.'], ['han', '그런데 충전하는 동안 녀석들이 몰려올 거예요!']] }, { go: [70, 34, 6], tip: '공터의 불빛 탑으로 가세요' },
      { guard: [60, 26, 160], waves: [[['sedan', 78, 14, 50], ['hatch', 40, 36, 50]], [['suv', 40, 14, 75], ['sedan', 78, 38, 55]], [['sport', 78, 30, 75, 1], ['suv', 38, 28, 75]]], tip: '탑이 부서지지 않게 지키세요' },
      { say: [['me', '탑에서 푸른 빛줄기가 하늘로 솟았다. 잠시 뒤, 별 하나가 깜박이며 대답했다.'], ['han', '봤어요? 누가 대답했어요!']] }] },
    { name: '둘이서 함께', time: 0, at: [0, 30, Math.PI / 2], steps: [
      { say: [['ma', '가온 형! 신호 보고 바다 건너서 달려왔어!'], ['ga', '마루! 무사했구나.'], ['ma', '인사는 나중에. 남쪽 큰길에 녀석들이 잔뜩이야.']] }, { ally: ['coupe', 4, 40] },
      { go: [0, 82, 7], tip: '마루와 함께 남쪽 큰길로 가세요' }, { foes: [['suv', 22, 90, 80], ['hatch', -22, 90, 55, 1]], tip: '마루와 함께 싸우세요' }, { foes: [['sport', 24, 90, 80, 1], ['sedan', -24, 90, 65], ['suv', 0, 62, 80]], tip: '한 무리가 더 왔어요' },
      { say: [['ma', '역시 형이랑 싸우니까 든든하네.'], ['ga', '방심하지 마라. 땅이 울리고 있다.'], ['bk', '새벽단이여. 그 불씨는 이제 내 것이다.']] }] },
    { name: '흑연 장군', time: 2, at: [0, 60, -Math.PI / 2], steps: [
      { say: [['bk', '작은 별 하나 때문에 이렇게까지 버티다니.'], ['ga', '작은 불빛도 어두운 밤에는 길이 된다.'], ['han', '가온, 도시 사람들이 모두 응원하고 있어요!']] }, { go: [0, 24, 6], tip: '가운데 네거리로 가세요' },
      { foes: [['tank', 0, -14, 230, 0, 'boss']], tip: '흑연 장군과 맞서세요. 팔을 치켜들면 피하세요' },
      { say: [['bk', '제법이군. 하지만 이제부터 진짜다!'], ['ma', '형, 나도 왔어! 마지막은 같이 끝내자!']] }, { ally: ['coupe', 8, 20] }, { foes: [['tank', 0, -8, 260, 1, 'rage'], ['hatch', 18, 0, 50]], tip: '마루와 힘을 합쳐 장군을 쓰러뜨리세요' },
      { say: [['bk', '별빛이… 이렇게 따뜻한 것이었나.'], ['me', '흑연 장군의 갑옷에서 그을음이 벗겨지고, 그 자리에 옅은 별 무늬가 드러났다.'], ['ga', '그도 원래는 우리와 같은 별에서 왔다.'], ['han', '이제 고향으로 돌아가요?'], ['ga', '아니. 별씨앗은 이 도시에서 싹을 틔웠다. 여기가 우리 집이다.'], ['me', '가온은 다시 평범한 자동차가 되어 주차장으로 돌아갔다. 도움이 필요한 누군가가 시동을 걸 때까지.']] }] }
  ];

  function make(X) {
    const { scene, $, P, bot, toast, tone, thump, crash, OBS, push, save } = X, ents = [], S = { on: false, ch: 0, i: 0, hp: 100 }, cache = {};
    let step = null, tm = 0, left = 0, got = 0, calm = 0, tower = null, thp = 0, wave = 0, talk = [], ti = 0, near = 0, wp = 0, safe = 0;
    const me = () => { const b = X.body(); return { x: b.x, y: b.y, a: b.a, z: bot.z, r: 1.15 * (X.rig() ? X.rig().S : 1), me: 1 }; }, robo = () => bot.t === 1 && !bot.dir;
    // 총알, 불꽃
    const boltG = new T.CylinderGeometry(.09, .09, 1.5, 8).rotateZ(Math.PI / 2), bolts = Array.from({ length: 26 }, () => { const m = new T.Mesh(boltG, new T.MeshBasicMaterial({ color: '#7fe3ff', fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, on: 0 }; });
    const dotC = document.createElement('canvas'); dotC.width = dotC.height = 32; { const x = dotC.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffd98a'); g.addColorStop(1, '#ff6a0000'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
    const dotT = new T.CanvasTexture(dotC), sparks = Array.from({ length: 48 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: dotT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }); let sn = 0;
    const burst = (x, h, y, n = 8, v = 6) => { for (let i = 0; i < n; i++) { const s = sparks[sn = (sn + 1) % sparks.length], a = Math.random() * 6.28; Object.assign(s, { t: .45 + Math.random() * .3, x, h, y, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * Math.random(), vh: v * (.2 + Math.random() * .8), k: .35 + Math.random() * .5 }); s.m.visible = true; } };
    const zap = (e, x, y, h, tx, ty, th, team, dmg) => { const b = bolts.find(q => !q.on); if (!b) return; const d = Math.hypot(tx - x, ty - y, th - h) || 1, v = team ? 46 : 21; Object.assign(b, { on: 1, x, y, h, vx: (tx - x) / d * v, vy: (ty - y) / d * v, vh: (th - h) / d * v, team, dmg, life: team ? 1.3 : 2.4 }); b.m.material.color.set(team ? '#7fe3ff' : '#ff5a3c'); b.m.visible = true; tone(team ? 980 : 520, .09, .07, 'sawtooth'); tone(team ? 1500 : 760, .05, .04, 'square'); };
    const barM = (c, o) => { const m = new T.Sprite(new T.SpriteMaterial({ color: c, depthTest: false, transparent: true, opacity: o, fog: false })); m.renderOrder = o < 1 ? 20 : 21; m.visible = false; scene.add(m); return m; }, blast = (x, h, y) => { burst(x, h, y, 22, 10); crash(.5); X.shake(.35); };

    // 로봇 한 대. 차로 달려와 변신하고, 걷고, 때리고, 쏜다
    function robot(type, team, n) {
      const key = type + team + n; if (cache[key]) return cache[key];
      const car = X.makeCar(type, { paint: team ? '#1b4f9f' : type === 'tank' ? '#1b1c20' : '#24262b', rim: team ? '#cfd5dc' : '#3a1512' }), rig = ROBOT.make(car, type, team ? {} : { eye: '#ff3a22', metal: '#5b6068' }); scene.add(car.root); car.root.visible = false; if (!team) { car.head.color.set('#ff8a70'); car.head.emissive.set('#ff3a22'); }
      return cache[key] = { type, car, rig, team, S: rig.S, r: 1.15 * rig.S, k: RULES.CARS[type], bg: barM('#101318', .75), fg: barM(team ? '#4fc3ff' : '#ff5a4a', 1) };
    }
    function spawn(d, team) {
      const [type, x, y, hp, gun, mode] = d, n = ents.filter(e => e.type === type && e.team === team && e.on).length, e = robot(type, team, n), c = me(), boss = type === 'tank';
      Object.assign(e, { on: 1, x, y, a: Math.atan2(c.y - y, c.x - x), v: 0, t: 0, dir: 0, hp: hp || 100, max: hp || 100, gun, boss, rage: mode === 'rage', ph: 0, A: 0, step: 0, run: 0, lean: 0, yaw: 0, hit: -1, arm: 0, aim: 0, cd: 1 + Math.random(), cg: 2 + Math.random() * 1.5, stun: 0, dead: 0, wait: 0, roll: 0, kx: 0, ky: 0 });
      if (mode === 'near') { e.x = c.x + Math.cos(c.a) * 13; e.y = c.y + Math.sin(c.a) * 13; e.a = c.a + Math.PI; } if (boss) e.dir = 1; delete e.px; if (!ents.includes(e)) ents.push(e); e.car.root.visible = true; settle(e); return e;
    }
    const drop = e => { e.on = 0; e.t = 0; e.car.root.visible = e.bg.visible = e.fg.visible = false; e.rig && e.rig.set(0); };
    const clearAll = () => { for (const e of ents) drop(e); ents.length = 0; for (const b of bolts) { b.on = 0; b.m.visible = false; } orbs.forEach(o => o.m.visible = false); drums.forEach(o => { o.on = 0; o.m.visible = false; }); if (tower) tower.visible = false; chaser = null; X.person(null); X.goal(null); };
    const settle = e => { for (let n = 0; n < 2; n++) for (const o of OBS) { if (Math.abs(o.x - e.x) > 30 && o.w < 60 || Math.abs(o.y - e.y) > 30 && o.h < 60) continue; if (o.tall < .5) continue; const h = push({ x: e.x, y: e.y, a: e.a, w: e.r * 2, h: e.r * 2 }, o); if (h) { e.x += h[0] * h[2]; e.y += h[1] * h[2]; } } };
    // 조각, 드럼통, 탑
    const orbG = new T.OctahedronGeometry(.75), orbs = Array.from({ length: 5 }, () => { const m = new T.Mesh(orbG, new T.MeshBasicMaterial({ color: '#8ff0ff', fog: false })); const h = new T.Mesh(new T.CylinderGeometry(.5, .9, 26, 12, 1, true), new T.MeshBasicMaterial({ color: '#59d4ff', transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); h.position.y = 12; m.add(h); m.visible = false; scene.add(m); return { m, on: 0 }; });
    const drums = Array.from({ length: 3 }, () => { const m = new T.Mesh(MODELS.kit.merge([[new T.CylinderGeometry(.75, .75, 2.2, 20).translate(0, 1.1, 0), '#d8701a'], [new T.TorusGeometry(.76, .05, 6, 20).rotateX(Math.PI / 2).translate(0, .75, 0), '#f1efe6'], [new T.TorusGeometry(.76, .05, 6, 20).rotateX(Math.PI / 2).translate(0, 1.5, 0), '#f1efe6']]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 })); m.castShadow = true; m.visible = false; scene.add(m); return { m, on: 0, r: .9, drum: 1 }; });
    function towerUp(x, y) {
      if (!tower) { const P = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; P.push([new T.CylinderGeometry(.09, .14, 9, 8).rotateZ(.13).translate(1.1, 4.4, 0).rotateY(a), '#c9ced4']); } for (const h of [1.5, 3.5, 5.5, 7.4]) P.push([new T.TorusGeometry(1.55 - h * .13, .06, 6, 20).rotateX(Math.PI / 2).translate(0, h, 0), '#8d949c']); P.push([new T.CylinderGeometry(1.9, 2.1, .4, 20).translate(0, .2, 0), '#5a6068']); tower = new T.Mesh(MODELS.kit.merge(P), new T.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .4 })); tower.castShadow = true; const g = new T.Mesh(new T.IcosahedronGeometry(.8, 1), new T.MeshBasicMaterial({ color: '#8ff0ff', fog: false })); g.position.y = 9.2; const l = new T.Mesh(new T.CylinderGeometry(.35, .35, 60, 10, 1, true), new T.MeshBasicMaterial({ color: '#59d4ff', transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); l.position.y = 39; tower.add(g, l); tower.ray = l; scene.add(tower); }
      tower.position.set(x, 0, y); tower.visible = true; tower.x = x; tower.y = y; tower.r = 2;
    }
    let chaser = null;
    const foes = () => ents.filter(e => e.on && !e.team && !e.dead), targets = () => [...foes().filter(e => e.t > .6), ...drums.filter(d => d.on)];
    const pick = (c, L, far) => { let b = null, d = far; for (const e of L) { const q = Math.hypot(e.x - c.x, e.y - c.y) - e.r; if (q < d) { d = q; b = e; } } return b; };

    function harm(e, dmg, x, y) {
      if (e.drum) { e.hp -= dmg; burst(e.x, 1.4, e.y, 8); thump(.25); if (e.hp <= 0) { e.on = 0; e.fall = 1; e.fa = Math.atan2(e.y - y, e.x - x); tone(180, .3, .2, 'triangle'); } return; }
      if (e.dead || e.t < .6) return; e.hp -= dmg; e.stun = e.boss ? .08 : .28; const d = Math.hypot(e.x - x, e.y - y) || 1, k = e.boss ? 2 : 6; e.kx = (e.x - x) / d * k; e.ky = (e.y - y) / d * k; burst(e.x, 3 * e.S, e.y, 9); if (!e.boss && e.hit < .4) e.hit = -1;
      if (e.hp <= 0) { if (e.team) { e.hp = 30; return; } e.dead = .01; blast(e.x, 3 * e.S, e.y); }
    }
    function pain(dmg) { if (!S.on || safe > 0) return; S.hp = Math.max(0, S.hp - dmg); safe = .25; tm = 0; X.shake(.25); crash(.3); if (S.hp <= 0) { safe = 9; toast('쓰러졌어요. 다시 일어납니다', 2200); setTimeout(() => S.on && run(S.i), 1500); } }
    // 내 로봇의 주먹과 총
    function strike() { const c = me(), L = targets(); let ok = 0; for (const e of L) { const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy) - e.r, a = Math.atan2(Math.sin(Math.atan2(dy, dx) - c.a), Math.cos(Math.atan2(dy, dx) - c.a)); if (d < 3.1 * X.rig().S && Math.abs(a) < 1) { harm(e, 15, c.x, c.y); ok = 1; } } if (ok) { thump(.35); X.shake(.12); } }
    function shoot() { const c = me(), s = X.rig().S, e = pick(c, targets(), 45), n = 1.0 * s, x = c.x + Math.cos(c.a) * 1.9 * s - Math.sin(c.a) * n, y = c.y + Math.sin(c.a) * 1.9 * s + Math.cos(c.a) * n, h = 3.05 * s + bot.z, face = e && Math.cos(Math.atan2(e.y - c.y, e.x - c.x) - c.a) > .3; zap(null, x, y, h, face ? e.x : x + Math.cos(c.a) * 20, face ? e.y : y + Math.sin(c.a) * 20, face ? e.drum ? 1.2 : 2.9 * e.S : h, 1, 8); }
    const aimAt = () => pick(me(), targets(), 16);

    function gait(e, dt, want) {
      const s = Math.sqrt(e.S), v = Math.abs(e.v), gv = v / s, A = v < .05 ? 0 : Math.min(1.08, .42 + gv * .2), st = v > .05 || Math.abs(e.yaw) > .15 ? 1 : 0, k = Math.min(1, 5 * dt);
      e.A += (A - e.A) * k; e.step += ((v > .05 ? Math.min(1, .45 + gv * .25) : st * .6) - e.step) * k; e.run += (Math.max(0, Math.min(1, (gv - 3) / 3)) - e.run) * Math.min(1, 4 * dt); e.lean += (e.v * .02 + (want - e.v) * .02 - e.lean) * Math.min(1, 4 * dt);
      if (st || e.step > .06) e.ph += (v > .05 ? Math.sign(e.v) * Math.PI * ROBOT.duty(e.run) * v / (Math.max(.34, e.A) * e.S) : 5 / s) * dt;
    }
    function think(e, dt) {
      if (e.dead) { e.dead += dt; e.v *= .9; if (e.dead > 1.5 && !e.boom) { e.boom = 1; burst(e.x, 1.4, e.y, 16, 8); } if (e.dead > 2.3) { e.boom = 0; drop(e); } return; }
      const c = me(), L = e.team ? foes() : ['me', ...ents.filter(q => q.on && q.team), ...(tower && tower.visible && step && step.guard ? [tower, tower] : [])]; if (!e.team && !L.includes(e.goal)) e.goal = L[Math.floor(Math.random() * L.length)];
      const g = e.team ? pick(e, L, 60) : e.goal === 'me' ? c : e.goal, t0 = g || { x: c.x - Math.cos(c.a) * 5 - Math.sin(c.a) * 5, y: c.y - Math.sin(c.a) * 5 + Math.cos(c.a) * 5, r: 1, idle: 1 };
      e.cr = (e.cr || 0) - dt; if (e.cr < 0) { e.cr = 5; if (!e.team) e.goal = null; }
      const dx = t0.x - e.x, dy = t0.y - e.y, d = Math.hypot(dx, dy) - (t0.r || 1) - e.r, want = Math.atan2(dy, dx), da = Math.atan2(Math.sin(want - e.a), Math.cos(want - e.a));
      e.stun -= dt; e.cd -= dt; e.cg -= dt; e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.exp(-6 * dt); e.ky *= Math.exp(-6 * dt);
      if (e.t < 1) {                                       // 차로 달려오다가 가까워지면 변신
        if (!e.dir) { const w = d > (e.team ? 14 : 11) ? 12 : 0; e.v += Math.max(-14 * dt, Math.min(7 * dt, w - e.v)); e.a += Math.max(-1.6 * dt, Math.min(1.6 * dt, da)); e.wait += dt; if (w === 0 && e.v < 2 && (!e.team || !t0.idle) || e.wait > 5 && !e.team) { e.dir = 1; X.sound(); } }
        else { e.v *= Math.exp(-5 * dt); e.t = Math.min(1, e.t + dt / 2.4); if (e.t === 1) { e.dir = 0; thump(.3); X.shake(.12); } }
        e.x += Math.cos(e.a) * e.v * dt; e.y += Math.sin(e.a) * e.v * dt; e.roll -= e.v * dt; settle(e); return;
      }
      const reach = 1.7 * e.S, go = e.stun > 0 || e.hit >= 0 || e.aim > .3 ? 0 : t0.idle ? (d > 3 ? Math.min(7, d) : 0) : d > reach ? (e.rage ? 5.6 : e.boss ? 3.6 : 4.6) * Math.sqrt(e.S) : d < .2 ? -1.5 : 0;
      e.yaw += (Math.max(-2.6, Math.min(2.6, da * 5)) * (e.hit > .3 ? .2 : 1) - e.yaw) * Math.min(1, 9 * dt); e.a += e.yaw * dt; const w = go * Math.max(0, Math.cos(da)); e.v += Math.max(-12 * dt, Math.min(8 * dt, w - e.v)); e.x += Math.cos(e.a) * e.v * dt; e.y += Math.sin(e.a) * e.v * dt; gait(e, dt, w);
      if (!t0.idle && e.hit < 0 && e.cd < 0 && d < reach + .5 && Math.abs(da) < .5 && e.stun < 0) { e.hit = 0; e.did = 0; e.arm ^= 1; }
      if (e.hit >= 0) {                                     // 팔을 뒤로 뺐다가 친다. 그 사이에 피할 수 있다
        e.hit += dt / (e.boss ? 1.15 : e.team ? .6 : .95); if (e.hit > .42 && !e.did) { e.did = 1; const p = g && g.me ? me() : t0, q = Math.hypot(p.x - e.x, p.y - e.y) - (p.r || 1) - e.r, ok = q < reach + 1 && Math.cos(Math.atan2(p.y - e.y, p.x - e.x) - e.a) > .5; tone(140, .1, .12, 'triangle'); if (ok) { const dm = e.boss ? 18 : e.team ? 9 : 9; if (p.me) { if (p.z < 1.1 && bot.dash <= 0) { pain(dm); burst(p.x, 2.8, p.y, 8); X.knock(Math.atan2(p.y - e.y, p.x - e.x), e.boss ? 7 : 4); } } else if (p === tower) { thp -= dm; burst(p.x + (e.x - p.x) * .3, 2, p.y + (e.y - p.y) * .3, 8); thump(.25); } else harm(p, dm, e.x, e.y); } }
        if (e.hit >= 1) { e.hit = -1; e.cd = (e.rage ? .5 : e.team ? .7 : 1.1) + Math.random() * .8; }
      }
      e.aim += ((e.shot > 0 ? 1 : 0) - e.aim) * Math.min(1, 9 * dt); if (e.shot > 0) { e.shot -= dt; if (e.shot < .35 && !e.fired) { e.fired = 1; const n = 1.0 * e.S, x = e.x + Math.cos(e.a) * 1.9 * e.S - Math.sin(e.a) * n, y = e.y + Math.sin(e.a) * 1.9 * e.S + Math.cos(e.a) * n; zap(e, x, y, 3.05 * e.S, t0.x, t0.y, t0 === tower ? 3 : 2.6, e.team, e.boss ? 12 : 7); } }
      if ((e.gun || e.team) && !t0.idle && e.cg < 0 && d > 6 && d < 32 && Math.abs(da) < .25 && e.hit < 0) { e.cg = (e.rage ? 1.6 : 2.6) + Math.random(); e.shot = .85; e.fired = 0; }
      for (const o of [...ents.filter(q => q.on && q !== e && !q.dead), { ...c, r: robo() ? c.r : 1.8 }, ...(tower && tower.visible ? [tower] : [])]) { const x = e.x - o.x, y = e.y - o.y, q = Math.hypot(x, y) || 1, m = e.r + o.r * .9 - q; if (m > 0) { e.x += x / q * m; e.y += y / q * m; } }
      settle(e);
    }

    function flight(dt) {
      const c = me();
      for (const b of bolts) {
        if (!b.on) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt; b.life -= dt; let hit = b.life < 0 || b.h < 0;
        if (!hit) for (const e of b.team ? targets() : ents.filter(q => q.on && q.team && q.t > .6)) if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + .5 && b.h < 5.4 * (e.S || .5)) { harm(e, b.dmg, b.x - b.vx, b.y - b.vy); hit = 1; break; }
        if (!hit && !b.team) { if (Math.hypot(c.x - b.x, c.y - b.y) < c.r + .2 && b.h > bot.z + .1 && b.h < bot.z + 5 && !(bot.dash > 0)) { pain(b.dmg); hit = 1; } else if (tower && tower.visible && Math.hypot(tower.x - b.x, tower.y - b.y) < 1.8) { thp -= b.dmg; hit = 1; } }
        if (!hit) for (const o of OBS) if (o.tall > b.h && Math.abs(o.x - b.x) < 60 && Math.abs(o.y - b.y) < 60 && push({ x: b.x, y: b.y, a: 0, w: .2, h: .2 }, o)) { hit = 1; break; }
        if (hit) { b.on = 0; b.m.visible = false; if (b.life >= 0) burst(b.x, Math.max(.3, b.h), b.y, 5, 4); }
      }
    }

    // 단계 진행
    const need = (h, a) => { S.hp = 100; safe = 0; };
    function start(i) {
      if (!X.ready()) return; X.enter(); S.on = true; S.ch = i; clearAll(); X.time(CH[i].time); X.put(CH[i].at); toast('이야기를 준비하고 있어요'); quiet(1);
      setTimeout(() => { const n = {}; for (const s of CH[i].steps) { const L = [...(s.foes || []), ...(s.waves || []).flat()]; if (s.foes || s.waves) { for (const w of s.waves || [s.foes]) { const m = {}; for (const f of w) { m[f[0]] = (m[f[0]] || 0) + 1; n[f[0]] = Math.max(n[f[0]] || 0, m[f[0]]); } } } if (s.ally) robot(s.ally[0], 1, 0); if (s.chase) robot(s.chase.t, 0, 0); } for (const t in n) for (let k = 0; k < n[t]; k++) robot(t, 0, k); run(0); }, 60);
    }
    const quiet = v => { if (calm !== v) { calm = v; X.calm(v); } };
    function run(i) {
      const C = CH[S.ch]; for (const e of ents) if (!e.team || i < S.i) drop(e); for (let k = ents.length - 1; k >= 0; k--) if (!ents[k].on) ents.splice(k, 1); bolts.forEach(b => { b.on = 0; b.m.visible = false; });
      if (i >= C.steps.length) return win(); S.i = i; step = C.steps[i]; left = step.time || 0; got = near = wave = wp = 0; need(); X.goal(null); chaser = null; if (tower && !step.guard) tower.visible = false; if (!step.go || !step.who) X.person(null);
      if (step.say) { talk = step.say; ti = 0; line(); X.open('talk'); return; }
      if (step.ally) { spawn([...step.ally, 200], 1); return run(i + 1); }
      if (step.go) { X.goal(step.go[0], step.go[1], step.go[2] * 1.3); if (step.who) X.person(...step.who); }
      if (step.drums) step.drums.forEach(([x, y], k) => { const d = drums[k]; Object.assign(d, { on: 1, x, y, hp: 24, fall: 0 }); d.m.visible = true; d.m.position.set(x, 0, y); d.m.rotation.set(0, 0, 0); });
      if (step.orbs) step.orbs.forEach(([x, y], k) => { const o = orbs[k]; o.on = 1; o.x = x; o.y = y; o.m.visible = true; o.m.position.set(x, 1.3, y); });
      if (step.foes) step.foes.forEach(f => spawn(f, 0));
      if (step.chase) { const q = step.chase; chaser = spawn([q.t, ...q.from, 100], 0); chaser.a = 0; }
      if (step.guard) { towerUp(step.guard[0], step.guard[1]); thp = step.guard[2]; tower.ray.visible = false; step.waves[0].forEach(f => spawn(f, 0)); }
      if (step.foes || step.guard) if (bot.t < .5 && !bot.dir) toast('변신 버튼을 눌러 로봇으로 싸우세요', 3000);
    }
    const next = () => { tone(784, .2, .1, 'triangle'); run(S.i + 1); };
    function line() { const [w, s] = talk[ti]; $('tkN').textContent = NAME[w]; $('tkN').hidden = !NAME[w]; $('tkT').textContent = s; $('tkB').textContent = ti < talk.length - 1 ? '다음' : '계속하기'; $('talk').dataset.w = w; }
    function say() { if (++ti < talk.length) return line(); X.open(null); run(S.i + 1); }
    function skip() { X.open(null); run(S.i + 1); }
    function win() {
      const first = (save.story || 0) <= S.ch, pay = first ? 150 : 40; save.story = Math.max(save.story || 0, S.ch + 1); X.pay(pay); step = null; [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .25, .1, 'triangle'), i * 120));
      const last = S.ch === CH.length - 1; X.result(last ? '이야기 끝' : `${S.ch + 1}장 완료`, last ? `도시는 다시 평화를 찾았어요. 동전 ${pay}개` : `다음 장: ${CH[S.ch + 1].name}. 동전 ${pay}개`, !last);
    }
    function lose(s) { toast(s, 2200); const i = S.i; safe = 9; left = 1e9; setTimeout(() => { if (S.on && S.i === i) { const p = S.back; if (p) X.put(p); run(i); } }, 1400); }
    function stop() { if (!S.on) return; S.on = false; step = null; clearAll(); for (const k in cache) { const e = cache[k]; scene.remove(e.car.root, e.bg, e.fg); e.rig.free(); delete cache[k]; } quiet(0); X.leave(); }

    function tick(dt) {
      flight(dt); for (const s of sparks) if (s.t > 0) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt; s.vh -= 14 * dt; if (s.t <= 0 || s.h < 0) { s.t = 0; s.m.visible = false; } }
      for (const d of drums) if (d.fall) { d.fall = Math.min(1, d.fall); const r = d.m.rotation; d.k = (d.on ? 0 : (d.k || 0) + dt * 3); d.m.position.x += Math.cos(d.fa) * dt * 2 * Math.max(0, 1 - d.k * .4); d.m.position.z += Math.sin(d.fa) * dt * 2 * Math.max(0, 1 - d.k * .4); r.set(Math.sin(d.fa) * Math.min(1.5, d.k), 0, -Math.cos(d.fa) * Math.min(1.5, d.k)); d.m.position.y = Math.min(1.5, d.k) * .5; if (d.k > 6) { d.fall = d.k = 0; d.m.visible = false; } }
      if (!S.on || !step) return; safe -= dt; tm += dt; if (tm > 5) S.hp = Math.min(100, S.hp + 5 * dt);
      if (!S.back || S.bi !== S.i) { const b = me(); S.back = [b.x, b.y, b.a]; S.bi = S.i; }
      for (const e of ents) { if (!e.on) continue; e.px = e.x; e.py = e.y; e.pa = e.a; e.pt = e.t; e.pph = e.ph; if (e === chaser) flee(e, dt); else think(e, dt); }
      const c = me(); if (robo()) for (const e of ents) if (e.on && !e.dead && e.t > .5) { const x = c.x - e.x, y = c.y - e.y, q = Math.hypot(x, y) || 1, m = e.r + c.r * .9 - q; if (m > 0) { P.x += x / q * m * .5; P.y += y / q * m * .5; } }
      if (left > 0 && left < 1e8 && (left -= dt) <= 0) return lose('시간이 다 됐어요. 다시 해 볼까요');
      if (step.bot) { if (robo()) next(); }
      else if (step.go) { if (Math.hypot(c.x - step.go[0], c.y - step.go[1]) < step.go[2] && Math.abs(P.v) < (step.who ? 1.5 : 99)) next(); }
      else if (step.drums) { if (drums.every(d => !d.on)) next(); }
      else if (step.orbs) { for (const o of orbs) if (o.on && Math.hypot(o.x - c.x, o.y - c.y) < 4) { o.on = 0; o.m.visible = false; got++; tone(1100 + got * 120, .2, .1, 'sine'); burst(o.x, 1.3, o.y, 12); toast(`조각 ${got}/${step.orbs.length}`); } if (got >= step.orbs.length) next(); }
      else if (step.chase) { const d = Math.hypot(chaser.x - c.x, chaser.y - c.y); near = Math.max(0, Math.min(3, near + (d < 11 ? dt : -dt * .3))); if (near >= 3) next(); }
      else if (step.guard) { if (thp <= 0) { blast(tower.x, 5, tower.y); return lose('탑이 부서졌어요. 다시 지켜 봐요'); } if (!foes().length && !ents.some(e => e.on && e.dead)) { if (++wave >= step.waves.length) { wave = 0; tower.ray.visible = true; return next(); } toast(`${wave + 1}번째 무리가 와요`); step.waves[wave].forEach(f => spawn(f, 0)); } }
      else if (step.foes) { if (!foes().length && !ents.some(e => e.on && e.dead)) next(); }
    }
    // 달아나는 차: 길목을 따라 달린다. 너무 멀어지면 조금 늦춘다
    function flee(e, dt) {
      const q = step.chase, w = q.path[wp % q.path.length], c = me(), dx = w[0] - e.x, dy = w[1] - e.y, d = Math.hypot(dx, dy), far = Math.hypot(e.x - c.x, e.y - c.y); if (d < 9) wp++; const da = Math.atan2(Math.sin(Math.atan2(dy, dx) - e.a), Math.cos(Math.atan2(dy, dx) - e.a));
      const v = (far > 45 ? .6 : far > 28 ? .85 : 1) * q.v * (Math.abs(da) > .4 ? .7 : 1); e.v += Math.max(-8 * dt, Math.min(5 * dt, v - e.v)); e.a += Math.max(-1.5 * dt, Math.min(1.5 * dt, da * 3)); e.x += Math.cos(e.a) * e.v * dt; e.y += Math.sin(e.a) * e.v * dt; e.roll -= e.v * dt;
    }
    function draw(al, now, cam) {
      for (const b of bolts) if (b.on) { b.m.position.set(b.x, b.h, b.y); b.m.rotation.set(0, -Math.atan2(b.vy, b.vx), Math.atan2(b.vh, Math.hypot(b.vx, b.vy)), 'YZX'); }
      for (const s of sparks) if (s.t > 0) { s.m.position.set(s.x, s.h, s.y); s.m.scale.setScalar(s.k * Math.min(1, s.t * 4)); }
      for (const o of orbs) if (o.on) { o.m.rotation.y = now / 600; o.m.position.y = 1.3 + Math.sin(now / 400) * .2; }
      if (tower && tower.visible) tower.children[0].scale.setScalar(1 + Math.sin(now / 200) * .12);
      for (const e of ents) {
        if (!e.on) continue; const m = (a, b) => a === undefined || Math.abs(b - a) > 3 ? b : a + (b - a) * al, x = m(e.px, e.x), y = m(e.py, e.y), a = e.pa === undefined ? e.a : e.pa + Math.atan2(Math.sin(e.a - e.pa), Math.cos(e.a - e.pa)) * al, t = m(e.pt, e.t), R = e.car.root;
        R.position.set(x, 0, y); R.rotation.y = -a; if (e.t <= 0) for (const w of e.car.wheels) w.children[0].rotation.z = e.roll / w.userData.r; e.car.head.emissiveIntensity = 1.2;
        e.rig.set(t, { ph: m(e.pph, e.ph), A: e.A, step: e.step, time: now / 1000 + e.max, lean: e.lean, yaw: e.yaw, roll: 0, run: e.run, w: { x, y, a }, hit: e.hit, arm: e.arm, aim: e.aim, down: e.dead ? Math.min(1, e.dead / .8) : 0 });
        const show = !e.dead && e.t > .6 && e.hp < e.max + 1 && !e.team, W = e.boss ? 3.4 : 2, k = Math.max(.02, e.hp / e.max); e.bg.visible = e.fg.visible = show; if (show) { const h = e.rig.tall + .7; e.bg.position.set(x, h, y); e.fg.position.set(x, h, y); e.bg.scale.set(W + .12, .36, 1); e.fg.scale.set(W * k, .22, 1); e.fg.center.set(.5 / k, .5); }
      }
    }
    const info = () => { const C = CH[S.ch]; if (!step) return [`${S.ch + 1}장. ${C.name}`, '']; const L = left > 0 && left < 1e8 ? ` 남은 시간 ${Math.ceil(left)}초` : ''; return [`${S.ch + 1}장. ${C.name}`, (step.tip || '') + (step.orbs ? ` (${got}/${step.orbs.length})` : step.chase ? ` (${Math.round(near / 3 * 100)}%)` : step.guard ? `. 탑 ${Math.max(0, Math.round(thp / step.guard[2] * 100))}%, ${wave + 1}/${step.waves.length}번째` : '') + '.' + L]; };
    // 지도에 찍을 점: [x, y, 색]
    const marks = () => !S.on || !step ? [] : [...(step.go ? [[step.go[0], step.go[1], '#ffd12e']] : []), ...orbs.filter(o => o.on).map(o => [o.x, o.y, '#59d4ff']), ...drums.filter(o => o.on).map(o => [o.x, o.y, '#d8701a']), ...ents.filter(e => e.on && !e.dead).map(e => [e.x, e.y, e.team ? '#4fc3ff' : '#ff3a22']), ...(step.guard ? [[step.guard[0], step.guard[1], '#8ff0ff']] : [])];
    return { S, CH, start, stop, tick, draw, info, marks, say, skip, strike, shoot, aimAt, run, again: () => start(S.ch), next: () => start(S.ch + 1), calm: () => calm, foes, ents, left: () => left, step: () => step, target: () => { const m = marks().filter(q => q[2] !== '#4fc3ff' && q[2] !== '#8ff0ff'); const c = me(); return m.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.y) - Math.hypot(b[0] - c.x, b[1] - c.y))[0]; }, tower: v => v === undefined ? thp : thp = v };
  }
  window.STORY = { make, CH };
})();
