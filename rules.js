// 도시 지도, 차량 제원, 주행 물리, 충돌, 미션. 단위는 미터. x는 동쪽, z는 남쪽, 각도 0은 동쪽을 봄.
(function (root) {
  const N = -Math.PI / 2, S = Math.PI / 2, EAST = 0, WEST = Math.PI;
  const CARS = {
    hatch: { name: '모아 해치', L: 3.9, W: 1.78, base: 2.5, acc: 4.2, max: 36 },
    sedan: { name: '한결 세단', L: 4.6, W: 1.86, base: 2.75, acc: 5.2, max: 45 },
    suv: { name: '산들 SUV', L: 4.7, W: 1.95, base: 2.8, acc: 4.8, max: 42 },
    sport: { name: '번개 쿠페', L: 4.5, W: 1.94, base: 2.65, acc: 8.5, max: 62 },
    // 1톤 전기트럭: 135kW, 공차 1,915kg + 운전자면 kg당 약 58W(손실 뺀 값). 120km/h 제한, 1단 감속기
    // lock: 핸들을 한쪽 끝까지 돌리는 각(라디안). 1.7바퀴, 양끝 3.4바퀴, 조향비 약 17:1 (공개 제원이 없어 회전반경으로 추정)
    truck: { name: '한짐 1톤 전기트럭', L: 5.1, W: 1.74, base: 2.81, acc: 3.8, max: 33.4, lock: 10.7, ev: { pw: 58, regen: 1.5, rpm: 334 } },
    // 2인승 전기 로보캡: 163kW, 1,412kg. 전장, 축간거리, 최고 속도는 공개 수치를 찾지 못해 추정
    cab: { name: '금빛 로보캡', L: 4.25, W: 1.75, base: 2.74, acc: 5.4, max: 44, ev: { pw: 95, regen: 1.9, rpm: 300 } },
    // 1.6 터보 하이브리드: 엔진 180마력 + 모터 47.7kW, 합산 235마력, 공차 1,895kg (공개 카탈로그). 최고 속도와 변속 시점은 추정
    // hy: 단마다 엔진이 4,800rpm에 닿는 속도(m/s)
    boxy: { name: '네모 패밀리 SUV', L: 4.83, W: 1.9, base: 2.815, acc: 4.6, max: 52, ev: { pw: 74, regen: 1.3, rpm: 230 }, hy: [11, 19, 28, 38, 50, 66] },
    // 796cc 3기통 수동 경차. 최고 시속 143km
    mini: { name: '꼬마 경차 800', L: 3.34, W: 1.4, base: 2.335, acc: 3.3, max: 39.7 },
  };
  const TYPES = Object.keys(CARS);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // 도로: 중심선 -90, 0, 90, 폭 14
  const ROADS = [-90, 0, 90], ROAD_W = 14;
  const bays = [], cars = [], solids = [], trees = [];
  const solid = (x0, z0, x1, z1, h, kind) => solids.push({ x: (x0 + x1) / 2, y: (z0 + z1) / 2, w: x1 - x0, h: z1 - z0, a: 0, tall: h, kind });
  const park = (b, type, flip) => cars.push({ x: b.x, y: b.y, a: b.a + (flip ? Math.PI : 0), w: CARS[type].L, h: CARS[type].W, kind: 'car', type, c: Math.floor(rnd() * 8) });

  // 북동: 공영주차장. 줄마다 20칸, face는 통로 쪽 방향
  const ROWS = { A: [-73.5, S], B: [-60, N], C: [-54.8, S], D: [-41, N], E: [-35.8, S], F: [-19.2, N] };
  const bay = (r, i) => ({ x: 20 + 2.6 * i, y: ROWS[r][0], a: ROWS[r][1], l: 5.2, w: 2.6 });
  const keep = { F4: 0, A8: 1, D10: 1, B15: 1 };               // 미션 칸은 비우고 1이면 양옆을 채움
  for (const r in ROWS) for (let i = 0; i < 20; i++) {
    const b = bay(r, i); bays.push(b);
    const near = Object.keys(keep).find(k => k[0] === r && Math.abs(k.slice(1) - i) === 1);
    if (r + i in keep) continue;
    const roll = rnd(), t = TYPES[Math.floor(rnd() * 4)], f = rnd() < .5;
    if (near ? keep[near] : roll < .5) park(b, !near && roll < .09 ? 'truck' : t, f);
  }
  const wall = (a, b, c, d) => solid(a, b, c, d, .9, 'wall');
  wall(11, -79, 79, -78.6); wall(78.6, -78.6, 79, -11.4); wall(11, -11.4, 66, -11); wall(76, -11.4, 79, -11);
  wall(11, -78.6, 11.4, -54); wall(11, -42, 11.4, -11.4);

  // 노상 평행주차
  const street = i => ({ x: 18 + 6.4 * i, y: 5.6, a: EAST, l: 6.4, w: 2.4 });
  for (let i = 0; i < 8; i++) { bays.push(street(i)); if ([0, 2, 4, 5, 7].includes(i)) park(street(i), TYPES[i % 4]); }
  const tight = { x: 5.6, y: -27, a: N, l: 6.6, w: 2.4 };
  bays.push(tight, { ...tight, y: -20.4 }, { ...tight, y: -33.6 });
  park({ ...tight, y: -21.1 }, 'sedan'); park({ ...tight, y: -32.9 }, 'suv');

  // 남동: 주유소, 상가(사선주차), 뒷골목 차고
  const slant = i => ({ x: 20 + 3.4 * i, y: 46, a: -Math.PI * 2 / 3 + Math.PI, l: 5.4, w: 2.6 });
  for (let i = 0; i < 12; i++) { bays.push(slant(i)); if (![5, 9, 2].includes(i)) park(slant(i), TYPES[(i * 3) % 4]); }
  solid(14, 50.5, 64, 60, 7, 'shop');
  solid(14, 66.5, 39, 78, 6, 'brick'); solid(42.4, 66.5, 64, 78, 6, 'brick'); solid(39, 74, 42.4, 78, 6, 'brick');
  bays.push({ x: 40.7, y: 70.2, a: N, l: 6.4, w: 3 });
  for (const x of [20, 32]) { solid(x - .6, 20, x + .6, 24, 1.6, 'pump'); solid(x - .2, 17, x + .2, 17.4, 4.6, 'post'); solid(x - .2, 26.6, x + .2, 27, 4.6, 'post'); }

  // 북서: 도심 빌딩
  [[-76, -76, -54, -56, 34], [-46, -78, -32, -58, 52], [-24, -76, -13, -54, 26], [-77, -46, -60, -30, 22], [-26, -44, -13, -28, 40], [-76, -22, -52, -13, 14], [-42, -22, -14, -13, 18]]
    .forEach(b => solid(b[0], b[1], b[2], b[3], b[4], 'tower'));
  // 남서: 공원
  solid(-56, 34, -34, 50, .2, 'pond');
  for (let i = 0; i < 60; i++) {
    const x = -78 + rnd() * 66, y = 12 + rnd() * 66;
    if ((x > -60 && x < -30 && y > 30 && y < 54) || trees.some(t => Math.hypot(t.x - x, t.y - y) < 5)) continue;
    trees.push({ x, y, s: .8 + rnd() * .6 });
  }
  for (let v = -78; v < 80; v += 13) if (Math.abs(v) > 12) trees.push({ x: -9.4, y: v, s: .7 }, { x: v, y: -9.2, s: .7 }, { x: v, y: 81, s: .8 }, { x: 81.2, y: v, s: .8 });
  // 심어 둔 나무가 진입로와 공원 산책로를 막지 않게
  for (let i = trees.length; i--;) { const t = trees[i], path = t.x < -7 && t.y > 7 && (Math.abs(t.y - 57) < 3 || Math.abs(t.y - 25) < 3 || Math.abs(t.x + 45) < 3); if (path || (t.x > 60 && t.y < -8 && t.y > -12 && t.x < 80) || solids.some(s => Math.abs(s.x - t.x) < s.w / 2 + .5 && Math.abs(s.y - t.y) < s.h / 2 + .5)) trees.splice(i, 1); }
  const R = 101; solid(-R - 4, -R - 4, R + 4, -R, 0, 'edge'); solid(-R - 4, R, R + 4, R + 4, 0, 'edge'); solid(-R - 4, -R, -R, R, 0, 'edge'); solid(R, -R, R + 4, R, 0, 'edge');
  // 9번 이후 미션 칸: 비우고 양옆을 채운다. 앞 미션의 배치(난수 순서)를 바꾸지 않도록 맨 뒤에서 고친다
  const clear = b => { for (let i = cars.length; i--;) if (Math.hypot(cars[i].x - b.x, cars[i].y - b.y) < 1) cars.splice(i, 1); };
  const fit = (b, near) => { clear(b); near.forEach(([n, t, f]) => { clear(n); park(n, t, f); }); };
  fit(bay('E', 12), [[bay('E', 11), 'sedan'], [bay('E', 13), 'hatch', 1]]);
  fit(bay('C', 6), [[bay('C', 5), 'suv', 1], [bay('C', 7), 'sedan']]);
  fit(bay('D', 0), [[bay('D', 1), 'suv']]);
  fit(bay('E', 4), [[bay('E', 3), 'hatch'], [bay('E', 5), 'suv', 1]]);
  fit(bay('C', 14), [[bay('C', 13), 'truck'], [bay('C', 15), 'truck']]);
  fit(slant(9), [[slant(8), 'sedan'], [slant(10), 'hatch']]);
  fit(street(6), [[street(5), 'sedan'], [street(7), 'hatch']]);
  const narrow = { x: -5.6, y: 32, a: S, l: 6.2, w: 2.4 };
  bays.push(narrow); park({ ...narrow, y: 26.1 }, 'suv'); park({ ...narrow, y: 37.7 }, 'hatch');
  const OBS = [...solids, ...cars, ...trees.map(t => ({ x: t.x, y: t.y, w: .6, h: .6, a: 0, kind: 'tree' }))];

  // start: [x, z, 방향], face: 차 앞이 봐야 하는 방향(없으면 양쪽 허용), par: 별 기준 시간, time: 시간대(1 노을, 2 밤)
  const MISSIONS = [
    { name: '첫 주차', tip: '오른쪽 빈칸으로 들어가세요', start: [15, -27.5, EAST], goal: bay('F', 4), par: 25, pay: 60 },
    { name: '직각주차', tip: '왼쪽 두 차 사이로 크게 돌아 들어가세요', start: [15, -66.5, EAST], goal: bay('A', 8), par: 40, pay: 90 },
    { name: '후진 직각주차', tip: '칸을 지나친 뒤 R로 바꿔 뒤로 넣으세요', start: [30, -47.8, EAST], goal: bay('D', 10), face: N, par: 50, pay: 120 },
    { name: '사선주차', tip: '기운 방향 그대로 들어가세요', start: [14, 38, EAST], goal: slant(5), face: slant(5).a, par: 35, pay: 110 },
    { name: '길가 평행주차', tip: '앞차 옆에 나란히 선 뒤 후진하세요', start: [20, 2.4, EAST], goal: street(3), face: EAST, par: 60, pay: 160 },
    { name: '골목 차고', tip: '좁은 골목입니다. 여러 번 나눠 꺾어도 됩니다', start: [18, 63.2, EAST], goal: { x: 40.7, y: 70.2, a: N, l: 6.4, w: 3 }, par: 75, pay: 220 },
    { name: '도심에서 주차장까지', tip: '지도의 노란 점을 따라 주차장 B줄로 가세요', start: [-87.8, -20, S].map((v, i) => i ? v : -92.2), goal: bay('B', 15), par: 110, pay: 260 },
    { name: '빠듯한 평행주차', tip: '앞뒤 여유가 적으니 조금씩 나눠 움직이세요', start: [2.4, -14, N], goal: tight, face: N, par: 80, pay: 320 },
    { name: '맞은편 전진주차', tip: '통로 끝에서 들어와 오른쪽 칸에 앞으로 넣으세요', start: [68, -27.5, WEST], goal: bay('E', 12), face: N, par: 45, pay: 150 },
    { name: '왼쪽 후진주차', tip: '이번에는 왼쪽 칸입니다. 지나친 뒤 뒤로 넣으세요', start: [16, -47.8, EAST], goal: bay('C', 6), face: S, par: 50, pay: 180 },
    { name: '주유소 들르기', tip: '주유기 바로 옆에 나란히 세우세요', start: [2.4, 66, N], goal: { x: 22.3, y: 22, a: N, l: 6, w: 2.6 }, par: 50, pay: 180 },
    { name: '구석 칸 후진주차', tip: '왼쪽이 벽인 끝 칸입니다. 벽과의 간격을 보세요', start: [48, -47.8, WEST], goal: bay('D', 0), face: N, par: 60, pay: 210, time: 1 },
    { name: '사선칸 후진주차', tip: '칸을 지나친 뒤 비스듬히 후진하세요', start: [66, 38, WEST], goal: slant(9), face: slant(9).a + WEST, par: 60, pay: 230 },
    { name: '밤길 평행주차', tip: '전조등을 켜고 앞차 옆에서 후진하세요', start: [30, 2.4, EAST], goal: street(6), face: EAST, par: 65, pay: 240, time: 2 },
    { name: '공원 산책로', tip: '공원 오솔길로 우회전해 끝까지 들어가세요', start: [-2.4, 28, S], goal: { x: -68, y: 57, a: 0, l: 6, w: 2.8 }, face: WEST, par: 60, pay: 230, time: 1 },
    { name: '빌딩 뒤 배달', tip: '빌딩 사이로 우회전한 뒤 골목 안쪽에 세우세요', start: [-2.4, -88, S], goal: { x: -28, y: -66, a: N, l: 6, w: 2.8 }, face: N, par: 75, pay: 260 },
    { name: '후진 차고', tip: '차고 앞을 지나친 뒤 뒤로 넣으세요', start: [64, 63.2, WEST], goal: { x: 40.7, y: 70.2, a: N, l: 6.4, w: 3 }, face: N, par: 90, pay: 320 },
    { name: '틈새 평행주차', tip: '앞뒤 여유가 아주 적습니다. 천천히 나눠 넣으세요', start: [-2.4, 16, S], goal: narrow, face: S, par: 90, pay: 360, time: 1 },
    { name: '밤의 도시 횡단', tip: '지도의 노란 점을 따라 주차장 E줄까지 가세요', start: [-87.6, 70, N], goal: bay('E', 4), face: N, par: 120, pay: 380, time: 2 },
    { name: '졸업 시험', tip: '도시를 반 바퀴 돌아 트럭 사이에 후진으로 넣으세요', start: [-70, 92.4, EAST], goal: bay('C', 14), face: S, par: 150, pay: 500, time: 2 },
  ];

  const corners = r => {
    const c = Math.cos(r.a), s = Math.sin(r.a), w = r.w / 2, h = r.h / 2;
    return [[w, h], [w, -h], [-w, -h], [-w, h]].map(([u, v]) => [r.x + u * c - v * s, r.y + u * s + v * c]);
  };
  // 두 회전 사각형이 겹치면 r을 밀어낼 최소 이동 [nx, ny, 깊이], 아니면 null
  function push(r, q) {
    const dx = r.x - q.x, dy = r.y - q.y, reach = (r.w + r.h + q.w + q.h) / 2;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) return null;
    let best = null;
    for (const a of [r.a, r.a + S, q.a, q.a + S]) {
      const c = Math.cos(a), s = Math.sin(a), half = b => Math.abs(b.w / 2 * Math.cos(b.a - a)) + Math.abs(b.h / 2 * Math.sin(b.a - a));
      const d = dx * c + dy * s, o = half(r) + half(q) - Math.abs(d);
      if (o <= 0) return null;
      if (!best || o < best[2]) best = [d < 0 ? -c : c, d < 0 ? -s : s, o];
    }
    return best;
  }
  const body = (p, k, g = 0) => ({ x: p.x + Math.cos(p.a) * k.base / 2, y: p.y + Math.sin(p.a) * k.base / 2, a: p.a, w: k.L + g * 2, h: k.W + g * 2 });
  const place = ([x, y, a], k) => ({ x: x - Math.cos(a) * k.base / 2, y: y - Math.sin(a) * k.base / 2, a, v: 0, u: 0, steer: 0 });
  // 한 스텝 주행. p는 뒷바퀴 축 기준, in = {gas, brake, hand, wheel(-1..1), gear(1|-1|0)}
  function step(p, k, i, dt) {
    const lim = Math.min(.62, Math.atan(k.base * 8.5 / Math.max(1, p.v * p.v)));
    p.steer += Math.max(-2.4 * dt, Math.min(2.4 * dt, (k.lock ? Math.max(-lim, Math.min(lim, i.wheel * .62)) : i.wheel * lim) - p.steer));
    const top = i.gear < 0 ? 9 : k.max, along = p.v * i.gear;
    p.load = i.gas && i.gear ? 1 : 0;                     // 모터 부하: 1 구동, 음수 회생
    if (k.ev) {
      const s = Math.abs(p.v);
      if (i.gas && i.gear) {                              // 출발은 최대 토크, 그 위로는 출력 일정
        p.pedal = Math.min(1, (p.pedal || 0) + dt * 4);
        const f = Math.min(k.acc, k.ev.pw / Math.max(1, s)) * p.pedal * Math.min(1, Math.max(0, (top - along) / 1.2));
        p.v += i.gear * f * dt; p.load = f / k.acc;
      } else {
        p.pedal = 0;
        if (i.gear && s > .3) { const r = k.ev.regen * Math.min(1, s / 3); p.v -= Math.sign(p.v) * Math.min(s, r * dt); p.load = -(i.brake ? 1 : .55) * Math.min(1, s / 3); }
      }
      p.v -= p.v * Math.abs(p.v) * .0006 * dt;            // 공기저항
    } else if (i.gas && i.gear && along < top) p.v += i.gear * i.gas * k.acc * (1 - Math.max(0, along) / top) * dt;
    const stop = (i.brake * 11 + i.hand * 5 + (i.gas ? .1 : k.ev && i.gear ? .25 : .7)) * dt;
    p.v = Math.abs(p.v) <= stop ? 0 : p.v - Math.sign(p.v) * stop;
    const w = p.v / k.base * Math.tan(p.steer) * (i.hand && Math.abs(p.v) > 6 ? 1.6 : 1);
    p.a += w * dt; p.u -= p.v * w * dt; p.u *= Math.exp(-(i.hand ? 1.6 : 14) * dt);
    const c = Math.cos(p.a), s = Math.sin(p.a);
    p.x += (c * p.v - s * p.u) * dt; p.y += (s * p.v + c * p.u) * dt;
  }
  // kick: 켜지는 순간 회전수가 잠깐 솟았다 가라앉는다 (오너 후기의 '웅~')
  // 하이브리드 엔진: 출발과 저속은 모터만, 힘을 더 쓰거나 고속이면 엔진이 켜지고 발을 떼면 잠시 뒤 꺼진다
  function hybrid(p, k, gas, gear, dt) {
    const s = Math.abs(p.v), want = gear > 0 && (gas ? s > 6.5 : s > 30);
    p.wait = want ? 1 : Math.max(0, (p.wait || 0) - dt); if (p.wait > 0 && !p.eng) p.kick = .45; p.eng = p.wait > 0; p.kick = Math.max(0, (p.kick || 0) - dt);
    let g = Math.min(p.gear || 0, k.hy.length - 1); const at = n => s / k.hy[n] * 4800; while (g < k.hy.length - 1 && at(g) > (gas ? 4300 : 2300)) g++; while (g > 0 && at(g) < (gas ? 1900 : 1200)) g--; p.gear = g;
    const to = p.eng ? Math.max(p.kick ? 1900 : 1250, at(g)) : 0; p.er = (p.er || 0) + (to - (p.er || 0)) * (1 - Math.exp(-(to ? 9 : 6) * dt)); if (!to && p.er < 40) p.er = 0;
  }
  const gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  function parked(p, k, m) {
    const g = m.goal, c = Math.cos(g.a), s = Math.sin(g.a);
    if (m.face !== undefined && gap(p.a, m.face) > .4) return false;
    return corners(body(p, k)).every(([x, y]) => (x -= g.x, y -= g.y, Math.abs(x * c + y * s) <= g.l / 2 + .15 && Math.abs(-x * s + y * c) <= g.w / 2 + .1));
  }
  root.RULES = { CARS, TYPES, ROADS, ROAD_W, bays, cars, solids, trees, OBS, MISSIONS, push, body, place, step, hybrid, parked, gap };
  if (typeof module !== 'undefined') module.exports = root.RULES;
})(typeof window !== 'undefined' ? window : globalThis);
