// 도시 지도, 차량 제원, 주행 물리, 충돌, 미션. 단위는 미터. x는 동쪽, z는 남쪽, 각도 0은 동쪽을 봄.
(function (root) {
  const N = -Math.PI / 2, S = Math.PI / 2, EAST = 0, WEST = Math.PI;
  // 성능: pw 바퀴에 닿는 출력(W/kg), cd 공기저항/무게, brk 최대 감속, grip 옆으로 버티는 힘(m/s²), sway 차체 기울기
  // g 단마다 회전 한계(red rpm)에 닿는 속도(m/s), sh 변속에 걸리는 초, cyl 기통 수. 앞 네 차종은 같은 급의 흔한 제원을 본떴다
  const CARS = {
    hatch: { name: '모아 해치', L: 3.9, W: 1.78, base: 2.5, acc: 4, max: 50.8, pw: 49, cd: .00034, brk: 9.4, grip: 8.2, sway: 1, g: [12, 21, 31, 42, 54, 66], red: 6200, sh: .3, cyl: 3 },
    sedan: { name: '한결 세단', L: 4.6, W: 1.86, base: 2.75, acc: 4.4, max: 55.6, pw: 53.3, cd: .00024, brk: 9.8, grip: 8.5, sway: .9, g: [15, 26, 38, 51, 66, 80], red: 6500, sh: .25, cyl: 4 },
    suv: { name: '산들 SUV', L: 4.7, W: 1.95, base: 2.8, acc: 4.4, max: 55.8, pw: 57.9, cd: .00028, brk: 9.3, grip: 7.8, sway: 1.3, g: [9, 15, 22, 30, 38, 47, 58, 70], red: 4400, sh: .2, cyl: 4 },
    sport: { name: '번개 쿠페', L: 4.5, W: 1.94, base: 2.65, acc: 8.2, max: 69.4, pw: 105.1, cd: .00022, brk: 11, grip: 9.8, sway: .55, g: [15, 24, 35, 47, 59, 72, 88, 105], red: 6500, sh: .12, cyl: 6 },
    // 1톤 전기트럭: 135kW, 공차 1,915kg + 운전자면 kg당 약 58W(손실 뺀 값). 최고 115km/h(제조사 가격표), 1단 감속기
    // lock: 핸들을 한쪽 끝까지 돌리는 각(라디안). 1.7바퀴, 양끝 3.4바퀴, 조향비 약 17:1 (공개 제원이 없어 회전반경으로 추정)
    truck: { name: '한짐 1톤 전기트럭', L: 5.1, W: 1.74, base: 2.81, acc: 3.6, max: 32, cd: .00045, brk: 8, grip: 6.4, sway: 1.3, lock: 10.7, ev: { pw: 58, regen: 1.5, rpm: 334 } },
    // 2인승 전기 로보캡: 163kW, 1,412kg. 가속(7초 이내)과 최고 시속 161km는 언론 보도, 전장과 축간거리는 추정
    cab: { name: '금빛 로보캡', L: 4.25, W: 1.75, base: 2.74, acc: 5, max: 44.7, cd: .0002, brk: 9.8, grip: 8.6, sway: .8, ev: { pw: 78, regen: 1.9, rpm: 300 } },
    // 1.6 터보 하이브리드: 엔진 180마력 + 모터 47.7kW, 합산 235마력, 공차 1,895kg (공개 카탈로그). 수출형(215마력)이 0-100km/h 9.6초, 최고 172km/h라 가속만 조금 빠르게 잡았다. 변속 시점은 추정
    // hy: 단마다 엔진이 4,800rpm에 닿는 속도(m/s)
    boxy: { name: '네모 패밀리 SUV', L: 4.83, W: 1.9, base: 2.815, acc: 4.2, max: 47.8, cd: .00025, brk: 9.3, grip: 7.8, sway: 1.25, ev: { pw: 55.9, regen: 1.3, rpm: 230 }, hy: [11, 19, 28, 38, 50, 66] },
    // 쿠페형 SUV: 1.3 터보 152마력, 7단 듀얼클러치, 약 1,340kg, 최고 시속 205km. 0-100km/h는 9.8초(수출형 공개 제원)에 맞췄다. 단별 속도는 추정
    coupe: { name: '날렵 쿠페 SUV', L: 4.57, W: 1.82, base: 2.72, acc: 4.2, max: 58.1, pw: 54.2, cd: .00025, brk: 9.8, grip: 8.1, sway: 1.05, g: [11, 18, 27, 36, 46, 57, 69], red: 5900, sh: .15, cyl: 4 },
    // 의전용 미니밴: 2.5 하이브리드(합산 250마력), 약 2.3톤. 0-100km/h는 해외 시승 실측 9.5초, 최고 속도는 약 180km/h로 잡았다
    van: { name: '라운지 미니밴', L: 5.0, W: 1.85, base: 3.0, acc: 4, max: 50, cd: .00025, brk: 9, grip: 7.4, sway: 1.4, ev: { pw: 54.8, regen: 1.3, rpm: 230 }, hy: [11, 19, 28, 38, 50, 66] },
    // 패밀리 미니밴: 3.5 V6 가솔린 294마력, 8단 자동. 전장 5,155, 전폭 1,995, 축간거리 3,090mm (공개 제원). 무게 약 2.1톤, 단별 속도와 최고 속도는 추정
    carni: { name: '하얀 패밀리밴', L: 5.155, W: 1.995, base: 3.09, acc: 4.6, max: 53, pw: 84, cd: .00026, brk: 9.2, grip: 7.7, sway: 1.35, g: [14, 21, 32, 42, 53, 66, 80, 95], red: 6600, sh: .22, cyl: 6 },
    // 796cc 3기통 수동 경차. 0-100km/h 17초대, 최고 시속 143km (공개 제원)
    mini: { name: '꼬마 경차 800', L: 3.34, W: 1.4, base: 2.335, acc: 2.9, max: 39.7, pw: 35.9, cd: .0005, brk: 8.2, grip: 7.2, sway: 1.35, g: [8.5, 16, 25, 34, 45], red: 6000, sh: .5, cyl: 3 },
    // 2인승 전기 스포츠카: 1,000kW, 1,700kg 미만(목표), 0-97km/h 1.6초 이내, 첫 최고 속도 340km/h (제조사 주장). fly: 냉가스 분사로 떠오른다. 실제는 약 5초지만 게임에서는 계속 난다
    jet: { name: '하늘 로드스터', L: 4.6, W: 1.98, base: 2.825, acc: 17.5, max: 94.4, cd: .00018, brk: 14, grip: 13, sway: .3, fly: 1, ev: { pw: 560, regen: 2, rpm: 200 } },
    // 각진 전기 픽업트럭: 442kW, 3,009kg, 0-60mph 4.1초, 최고 시속 180km, 축간거리 3,635mm (공개 제원). 폭은 거울을 뺀 값
    steel: { name: '은빛 강철트럭', L: 5.75, W: 2.0, base: 3.635, acc: 8, max: 50, cd: .00026, brk: 9.2, grip: 8.2, sway: .9, ev: { pw: 120, regen: 2, rpm: 240 } },
    // 수소 하이브리드 쿠페: 뒷바퀴 모터 합산 500kW 이상, 최고 시속 250km 이상 (제조사 공개 제원). 무게는 공개되지 않아 약 2.4톤으로 어림했다
    n74: { name: '수소 쿠페 74', L: 4.95, W: 1.99, base: 2.905, acc: 9.6, max: 69.5, cd: .00022, brk: 11.5, grip: 10.6, sway: .45, ev: { pw: 185, regen: 2.2, rpm: 210 } },
    // 탱크로리: 사진 속 장난감을 실제 크기로. tr: 뒤 탱크 [길이, 폭, 연결 핀에서 바퀴까지, 연결 핀에서 가운데까지]
    tank: { name: '연두 탱크로리', L: 5.8, W: 2.4, base: 3.25, acc: 1.5, max: 25, pw: 12, cd: .0004, brk: 6, grip: 4.6, sway: .5, lock: 12, g: [2.6, 3.9, 5.7, 8.2, 11.6, 16, 21, 28], red: 2100, idle: 600, sh: .45, cyl: 6, tr: { L: 9.8, W: 2.4, D: 5.92, c: -3.6 } },
    // 전기 굴절버스 18m. tr.h: 가운데 축에서 연결 핀까지, tr.m: 가장 크게 꺾이는 각, eye: 운전석 눈 [높이, 앞으로], cam: 뒤에서 보는 거리와 높이 [세로 화면, 가로 화면]
    arti: { name: '전기 굴절버스', L: 10.4, W: 2.5, base: 5.3, acc: 1.45, max: 23.6, cd: .0004, brk: 5.6, grip: 4.4, sway: .45, lock: 12, ev: { pw: 13, regen: 1.1, rpm: 95 }, tr: { L: 7.4, W: 2.5, D: 4.75, c: -4.5, h: 1.95, m: 1.05, step: .32 }, eye: [2.15, 5.4], cam: [[26, 11.5], [22, 9.5]] },
    // 쓰레기 수거차: 모형 사진의 비율을 실제 크기로. 앞 집게 팔까지 넣은 길이. base: 차 가운데에서 뒷바퀴 두 축 사이까지의 두 배, wb: 앞바퀴에서 뒷바퀴까지(도는 크기). solo: 커서 자유주행만. 성능은 같은 크기 트럭에서 어림
    trash: { name: '초록 쓰레기 수거차', L: 9.4, W: 2.6, base: 2.7, wb: 3.93, acc: 1.7, max: 25, pw: 14, cd: .0004, brk: 6.2, grip: 4.8, sway: .6, lock: 12, g: [2.6, 3.9, 5.7, 8.2, 11.6, 16, 21, 28], red: 2200, idle: 600, sh: .45, cyl: 6, solo: 1, cam: [[17.5, 8], [14.5, 6.4]] },
    // 개인택시: 1980년대 뒷바퀴굴림 해치백 쿠페. 1.6 엔진 130마력. 전장 4,180, 전폭 1,625, 전고 1,335, 축간거리 2,400mm. 단별 속도와 최고 속도는 추정
    taxi: { name: '팝업 개인택시', L: 4.18, W: 1.64, base: 2.4, acc: 5.2, max: 54, pw: 80, cd: .0003, brk: 9.2, grip: 8.3, sway: 1.1, g: [14, 24, 34, 45, 56], red: 7400, sh: .22, cyl: 4 },
    // 도심 SUV 2011년식: 2.0 디젤 184마력, 40kg·m, 6단 자동. 전장 4,410, 전폭 1,820, 축간거리 2,640mm 1,601kg, 0-100km/h 10.2초, 최고 시속 195km (공개 제원). 단별 속도는 추정. price: 동전으로 사야 탈 수 있다. awd: 네 바퀴 굴림이라 출발이 힘차고, 덜 미끄러지고, 미끄러져도 빨리 다시 잡힌다
    ix: { name: '물결 SUV 2011 4WD', L: 4.41, W: 1.82, base: 2.64, acc: 4.2, max: 54.2, pw: 54.5, cd: .00027, brk: 9.4, grip: 8.8, sway: 1.1, g: [10.5, 18, 27.5, 38, 50, 64], red: 4500, sh: .25, cyl: 4, awd: 1, price: 20000 },
    // 전기 SUV 2026년식, 네 바퀴 굴림 롱레인지: 전장 4,790, 전폭 1,920, 전고 1,624, 축간거리 2,890mm 약 1,990kg, 0-100km/h 4.8초, 최고 시속 201km (공개 제원). fsd: 스스로 달리는 기능이 있다
    ys: { name: '번개 SUV Y 2026', L: 4.79, W: 1.92, base: 2.89, acc: 6.2, max: 55.8, cd: .00019, brk: 10.6, grip: 9.6, sway: .6, awd: 1, fsd: 1, ev: { pw: 145, regen: 2.2, rpm: 215 } },
    // 고속도로 레이싱 전용 경주차: 물결 SUV 2011을 낮추고 힘을 키웠다. 성능은 지어낸 값. race: 차고에는 나오지 않는다
    rx: { name: '물결 레이싱카', L: 4.46, W: 1.86, base: 2.64, acc: 6.8, max: 72, pw: 100, cd: .00022, brk: 12, grip: 12, sway: .4, g: [15, 26, 38, 50, 62, 76], red: 7600, sh: .1, cyl: 6, awd: 1, race: 1 },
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
  // 21번 이후 미션 칸
  const B_ = bay, garage = { x: 40.7, y: 70.2, a: N, l: 6.4, w: 3 }, pump2 = { x: 34.3, y: 22, a: N, l: 6, w: 2.6 };
  fit(B_('B', 9), [[B_('B', 8), 'sedan'], [B_('B', 10), 'suv']]);
  fit(B_('E', 8), [[B_('E', 7), 'truck'], [B_('E', 9), 'truck']]);
  fit(B_('F', 7), [[B_('F', 6), 'sedan'], [B_('F', 8), 'hatch']]);
  fit(B_('F', 14), [[B_('F', 13), 'suv'], [B_('F', 15), 'sedan', 1]]);
  fit(B_('A', 12), [[B_('A', 11), 'hatch'], [B_('A', 13), 'suv']]);
  fit(B_('C', 19), [[B_('C', 18), 'suv']]);
  fit(B_('D', 12), [[B_('D', 11), 'truck'], [B_('D', 13), 'truck']]);
  fit(B_('D', 6), [[B_('D', 5), 'sedan'], [B_('D', 7), 'suv']]);
  const curb = (x, y, a, l) => ({ x, y, a, l, w: 2.4 }), row = (g, near) => { bays.push(g); for (const [d, t] of near) park({ ...g, x: g.x + Math.cos(g.a) * d, y: g.y + Math.sin(g.a) * d }, t); };
  const front = curb(-59.6, -5.6, WEST, 6.4), east = curb(95.6, 20, N, 6.1), south = curb(-40, 84.4, WEST, 6);
  row(front, [[5.8, 'sedan'], [-5.8, 'suv']]); row(east, [[5.7, 'hatch'], [-5.7, 'sedan']]); row(south, [[5.75, 'truck'], [-5.75, 'truck']]);
  const zone = (x, y, a) => ({ x, y, a, l: 9, w: 3.2 });      // 잠깐 서는 자리는 넉넉하게
  // 거리 시설: 부딪히는 것만 여기서 자리를 정한다. 모양은 street.js
  const benches = [[-30, 27.4, S], [-62, 27.4, S], [-30, 54.6, N], [-62, 54.6, N], [-22, 59.4, S], [-70, 59.4, S]].map(([x, y, a]) => ({ x, y, a })), props = [], lines = [];
  for (const x of ROADS) for (const y of ROADS) for (const u of [-7.55, 7.55]) for (const v of [-7.55, 7.55]) props.push({ x: x + u, y: y + v, w: .24, h: .24, a: 0, kind: 'sign', tall: 6.4 });
  for (const s of [-1, 1]) { const A = [], B = []; for (let v = -72; v <= 72; v += 24) if (Math.abs(v) > 12) { const a = { x: s * 100.4, y: v, w: .32, h: .32, a: 0, kind: 'pole', tall: 9, z: 0 }, b = { x: v, y: s * 100.4, w: .32, h: .32, a: 0, kind: 'pole', tall: 9, z: 1 }; props.push(a, b); A.push(a); B.push(b); } lines.push(A, B); }
  for (const b of benches) props.push({ x: b.x, y: b.y, w: 1.7, h: .5, a: 0, kind: 'bench', tall: .85 });
  for (const [x, y] of [[-26.5, 27.4], [-58, 54.6], [10.9, 12], [12, -10.7], [-12, 10.8]]) props.push({ x, y, w: .5, h: .5, a: 0, kind: 'bin', tall: .8 });
  const slabs = [{ x: 26, y: 22, w: 17, h: 13, a: 0, bot: 4.6, top: 5.3 }];   // 떠 있는 판(주유소 지붕): 위에 내릴 수 있다
  const OBS = [...solids, ...cars.map(c => Object.assign(c, { tall: c.type === 'truck' ? 1.95 : c.type === 'suv' ? 1.7 : 1.42 })), ...trees.map(t => ({ x: t.x, y: t.y, w: .6, h: .6, a: 0, kind: 'tree', tall: 5 * t.s })), ...props];

  // start: [x, z, 방향], face: 차 앞이 봐야 하는 방향(없으면 양쪽 허용), par: 별 기준 시간, time: 시간대(1 노을, 2 밤)
  // 정류장: [이름, 앞칸 가운데가 설 자리]. 바깥 순환로를 시계 반대 방향으로 돈다
  const STOPS = [['시티타워', -50.6, -95.2, WEST], ['서쪽마을', -95.2, -39.4, S], ['남문시장', -39.4, 95.2, EAST], ['동쪽공원', 95.2, -50.6, N]];
  const line = (name, start, stops, trips, par, pay, time) => { const v = stops.map((s, i) => ({ goal: { x: STOPS[s][1], y: STOPS[s][2], a: STOPS[s][3], l: 14, w: 3.7 }, face: STOPS[s][3], stop: STOPS[s][0], tip: i ? '노란 점을 따라 다음 정류장으로 가세요' : '길 오른쪽 정류장의 노란 칸에 세우세요' })), e = v.pop(); return { name, bus: 1, free: 1, start, stops, trips, via: v, ...e, par, pay, time, done: '운행을 마쳤어요' }; };
  const chase = (name, at, thief, color, top, reach, need, par, lim, pay, time, x) => ({ ...x, name, cop: 1, free: 1, at, thief, color, top, reach, need, par, lim, pay, time, tip: '도둑 차 뒤에 바짝 붙으세요', goal: { x: 0, y: 0, a: 0, l: 1, w: 1 }, done: '도둑을 잡았어요' });
  // 택시: 강동동의 실제 길 위 자리 [동서, 남북]. 정차 칸은 region.js가 그 길의 오른쪽 가장자리에 맞춘다
  const AT = { 우체국: [1368, -4358, '강동동우체국'], 역: [1673, -4187, '대사역'], 대사: [1724, -4405, '대사마을'], 교회: [-533, -1443, '강동교회'], 평강: [587, -2102, '평강로 입구'], 제도: [414, -1676, '제도로'], 들판: [-515, 1138, '제도로 들판'], 학교: [-174, 3022, '삼광초등학교'], 에코: [49, 3563, '에코델타시티'], 중학: [-246, 4134, '가락중학교'], 새집: [294, 3944, '에코평강1로'], 세물: [-282, 4915, '세물중심로'] };
  // rides: 손님마다 [사람, 타는 곳, 내리는 곳], calm: 손님이 무서워하기 시작하는 속도(km/h)
  const taxi = (name, from, rides, par, pay, time, x) => ({ ...x, name, taxi: 1, free: 1, from, rides: rides.map(([who, a, b]) => [who, AT[a], AT[b]]), par, pay, time, done: rides.length > 1 ? '손님들을 모두 모셨어요' : '손님을 잘 모셨어요' });
  // 쓰레기 수거: bins는 쓰레기통마다 [자리 x, y, 차가 바라볼 방향, 종류]. 노란 칸은 통 바로 앞에 놓이고, 집게가 닿게 1.4m까지 떨어져 서도 된다
  const haul = (name, start, bins, par, pay, time) => {
    const v = bins.map(([x, y, a], i) => ({ goal: { x: x - Math.cos(a) * 6.05, y: y - Math.sin(a) * 6.05, a, l: 10.8, w: 3.6 }, face: a, tip: i ? '뒤로 조금 물러난 뒤 다음 쓰레기통으로 가세요' : '쓰레기통을 정면으로 보고 노란 칸에 세우세요' })), e = v.pop();
    return { name, haul: 1, free: 1, start, bins, via: v, ...e, par, pay, time, done: '수거를 마쳤어요' };
  };
  // 도둑이 되어 도망치기: cops: 쫓아오는 경찰차, late: 그중 나중에 오는 수, top: 경찰차 최고 속도(m/s), need: 붙어 있으면 잡히는 시간, flank: 앞질러 막는 차 수, bags: 챙길 돈 가방 수(다 챙기면 아지트로), hold: 가방이 없으면 버텨야 하는 시간
  const flee = (name, at, cops, top, need, pay, time, x) => ({ ...x, name, flee: 1, free: 1, at, cops, top, need, pay, time, par: x.par || x.hold, seed: x.seed || 1, tip: x.bags ? '돈 가방을 챙겨 아지트로 가세요' : '시간이 다 될 때까지 잡히지 마세요', goal: { x: 0, y: 0, a: 0, l: 1, w: 1 }, done: x.bags ? '아지트에 숨었어요' : '도망쳤어요' });
  // 고속도로 레이싱: rivals: 상대 차마다 힘(1이 내 차와 같다). 앞에 있을수록 앞줄에서 출발하고, 나는 맨 뒤다. win: 이 순위 안에 들어야 깬다
  const race = (name, rivals, pay, time, x) => ({ ...x, name, race: 1, free: 1, rivals, win: x && x.win || 3, pay, time, par: 30, tip: '앞차 뒤에 붙으면 더 빨라져요. 옆 차로로 나가 앞지르세요', goal: { x: 0, y: 0, a: 0, l: 1, w: 1 }, done: '결승선 통과' });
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
    // via: 순서대로 들르는 곳. rider: 첫 정차에서 손님이 타고 마지막 정차에서 내린다 [기다리는 곳, 내려서 가는 곳]. free: 앞 미션과 상관없이 열림
    { name: '손님 태워 주기', tip: '손님이 탔어요. 노란 점을 따라 상가 앞에 내려주세요', start: [62, -2.4, WEST], via: [{ goal: zone(-30, -5.3, WEST), face: WEST, tip: '빌딩 앞에서 손 흔드는 손님 옆에 세우세요' }], goal: zone(5.3, 44, N), face: N, rider: [[-31, -8.3], [9.2, 42.6]], par: 170, pay: 450, free: 1, done: '손님을 잘 모셨어요' },
    { name: '깊은 칸 전진주차', tip: '왼쪽 칸입니다. 크게 돌아 앞으로 넣으세요', start: [72, -66.5, WEST], goal: B_('B', 9), face: S, par: 45, pay: 200 },
    { name: '트럭 사이 전진주차', tip: '양옆이 트럭이라 칸이 좁아 보입니다', start: [15, -27.5, EAST], goal: B_('E', 8), face: N, par: 50, pay: 220 },
    { name: '빌딩 앞 평행주차', tip: '앞차 옆에 나란히 선 뒤 후진하세요', start: [-36, -2.4, WEST], goal: front, face: WEST, par: 70, pay: 250, time: 1 },
    { name: '교차로 지나 평행주차', tip: '교차로를 지나 길가 두 번째 칸에 세우세요', start: [-24, 2.4, EAST], goal: street(1), face: EAST, par: 75, pay: 250 },
    { name: '거꾸로 온 사선주차', tip: '칸이 반대로 기울었어요. 지나친 뒤 돌아서 넣으세요', start: [66, 38, WEST], goal: slant(2), face: slant(2).a, par: 70, pay: 260 },
    { name: '택배 배달', tip: '마지막 배달입니다. 노란 점을 따라가세요', start: [2.4, 72, N], via: [{ goal: zone(5.3, 20, N), face: N, tip: '첫 번째 배달지 옆에 세우세요', ok: '1곳 배달 완료' }, { goal: zone(95.3, -45, N), face: N, tip: '두 번째 배달지로 가세요', ok: '2곳 배달 완료' }, { goal: zone(40, -95.3, WEST), face: WEST, tip: '세 번째 배달지로 가세요', ok: '3곳 배달 완료' }], goal: zone(-5.3, -50, S), face: S, par: 200, pay: 420, done: '배달 완료' },
    { name: '주유하고 주차하기', tip: '길 건너 공영주차장 F줄에 세우세요', start: [2.4, 66, N], via: [{ goal: pump2, tip: '먼저 안쪽 주유기 옆에 세우세요', ok: '주유를 마쳤어요' }], goal: B_('F', 7), par: 140, pay: 320 },
    { name: '빌딩 틈 후진', tip: '두 빌딩 사이로 뒤로 들어가세요', start: [-34, -51, WEST], goal: { x: -68, y: -26, a: 0, l: 6, w: 2.8 }, face: EAST, par: 80, pay: 300 },
    { name: '밤의 골목 차고', tip: '어두운 골목입니다. 전조등을 보며 천천히 넣으세요', start: [64, 63.2, WEST], goal: garage, face: S, par: 90, pay: 320, time: 2 },
    { name: '끝 칸 후진주차', tip: '통로 끝까지 가서 왼쪽 마지막 칸에 뒤로 넣으세요', start: [16, -47.8, EAST], goal: B_('C', 19), face: S, par: 60, pay: 280 },
    { name: '연못 옆 주차', tip: '산책로로 우회전해 연못을 지난 뒤 오른쪽으로 도세요', start: [-2.4, 42, S], goal: { x: -65, y: 42, a: N, l: 6, w: 2.8 }, face: N, par: 80, pay: 280, time: 1 },
    { name: '골목에서 방향 바꾸기', tip: '차고 자리를 이용해 반대로 돌려 세우세요', start: [22, 63.2, EAST], goal: { x: 24, y: 63.2, a: 0, l: 6.4, w: 3 }, face: WEST, par: 85, pay: 330 },
    { name: '동쪽 길 틈새주차', tip: '앞뒤 여유가 적습니다. 조금씩 나눠 넣으세요', start: [92.4, 52, N], goal: east, face: N, par: 95, pay: 380, time: 2 },
    { name: '주차장 지그재그', tip: '주차장을 돌아 F줄 칸에 뒤로 넣으세요', start: [15, -66.5, EAST], goal: B_('F', 14), face: N, par: 100, pay: 320 },
    { name: '후진으로 골목 나오기', tip: '차고에서 나와 골목 오른쪽 끝까지 뒤로 가세요', start: [40.7, 70.2, N], goal: { x: 70, y: 63.2, a: 0, l: 6.4, w: 3 }, face: WEST, par: 70, pay: 330 },
    { name: '두 곳 들러 퇴근', tip: '이제 주차장 A줄에 세우면 퇴근입니다', start: [-87.6, 60, N], via: [{ goal: zone(-84.7, -45, N), face: N, tip: '빌딩 옆 길가에 잠깐 세우세요', ok: '첫 번째 일을 마쳤어요' }, { goal: zone(-40, -84.7, EAST), face: EAST, tip: '북쪽 길 빌딩 뒤에 잠깐 세우세요', ok: '두 번째 일을 마쳤어요' }], goal: B_('A', 12), par: 190, pay: 450, time: 1 },
    { name: '트럭 사이 평행주차', tip: '앞뒤가 모두 트럭입니다. 천천히 나눠 넣으세요', start: [-14, 87.6, WEST], goal: south, face: WEST, par: 110, pay: 420 },
    { name: '밤의 트럭 사이 후진', tip: '도시를 지나 주차장 D줄 트럭 사이에 뒤로 넣으세요', start: [-92.4, -60, S], goal: B_('D', 12), face: N, par: 170, pay: 520, time: 2 },
    { name: '마스터 시험', tip: '마지막입니다. 골목 차고에 뒤로 넣으세요', start: [-2.4, -60, S], via: [{ goal: street(3), face: EAST, tip: '1단계. 길가에 평행주차하세요', ok: '1단계 통과' }, { goal: B_('D', 6), face: N, tip: '2단계. 주차장 D줄에 뒤로 넣으세요', ok: '2단계 통과' }], goal: garage, face: N, par: 320, pay: 1000, time: 2 },
    // bus: 굴절버스로 도는 노선. stops: 정류장 번호(차례로), trips: 승객마다 [타는 차례, 내리는 차례]
    line('버스 첫 운행', [40, -92.4, WEST], [0, 1], [[0, 1], [0, 1], [0, 1]], 55, 350),
    line('시티 순환 한 바퀴', [62, -92.4, WEST], [0, 1, 2, 3], [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3], [2, 3]], 110, 600),
    line('밤 막차', [-76, 92.4, EAST], [2, 3, 0, 1], [[0, 1], [0, 2], [0, 3], [0, 3], [1, 2], [1, 3], [1, 3], [2, 3], [2, 3]], 105, 700, 2),
    // cop: 미로 골목(chase.js의 town)에서 도둑을 쫓는다. at: 출발 자리 번호, top: 도둑 최고 속도(m/s), reach: 따라붙은 거리, need: 붙어 있어야 하는 시간, par: 별 기준 시간, lim: 이 시간을 넘기면 놓친다
    // dash: 이따금 확 내뺀다, gang: 이어서 잡을 공범들
    chase('시내 추격', 0, 'hatch', '#5b2c83', 16, 11, 6, 70, 150, 800),
    chase('노을 속 추격', 1, 'sedan', '#23262b', 17, 10.5, 6.5, 75, 150, 1000, 1),
    chase('한밤의 대추격', 2, 'sport', '#c9302c', 18.5, 10, 6.5, 90, 160, 1300, 2, { dash: 1 }),
    chase('아침 순찰', 3, 'cab', '#c9a43a', 18, 10, 7, 75, 150, 900, 0),
    chase('짐차 도둑', 4, 'truck', '#2f6fd0', 16.5, 10.5, 7.5, 80, 150, 950, 0),
    chase('내빼는 해치백', 5, 'hatch', '#d8662a', 17, 10.5, 7, 85, 160, 1100, 1, { dash: 1 }),
    chase('2인조 도둑', 0, 'sedan', '#3a4048', 16, 11, 5.5, 160, 280, 1500, 0, { gang: [{ thief: 'suv', color: '#7a2f2b' }] }),
    chase('큰 차 추격', 1, 'van', '#1d1f24', 17.5, 10.5, 8, 90, 160, 1200, 1),
    chase('밤길의 쿠페', 2, 'coupe', '#a32a2f', 17.5, 10, 7, 95, 165, 1400, 2, { dash: 1 }),
    chase('끈질긴 도둑', 3, 'suv', '#2c5d4a', 16.5, 10.5, 9, 110, 180, 1500, 0),
    chase('번개 도둑', 4, 'sport', '#f0c22c', 18.5, 10, 6.5, 100, 170, 1700, 1, { dash: 1 }),
    chase('밤의 2인조', 5, 'coupe', '#30343c', 17.5, 10, 6, 180, 300, 1900, 2, { gang: [{ thief: 'sedan', color: '#8f2f7d', top: 18 }] }),
    chase('도둑단 소탕 작전', 2, 'van', '#23262b', 17, 10.5, 6, 270, 420, 3000, 2, { gang: [{ thief: 'coupe', color: '#c8642a', top: 17.5 }, { thief: 'sport', color: '#c9302c', top: 18.5, dash: 1 }] }),
    // taxi: 개인택시로 강동동에서 손님을 태운다
    taxi('택시 첫 손님', [105, 2884], [['mom', '학교', '에코']], 150, 400, 0),
    taxi('우체국 심부름', [1648, -4519], [['uncle', '대사', '우체국']], 100, 420, 0),
    taxi('학교 가는 아이', [150, 4284], [['girl2', '새집', '학교']], 220, 480, 0, { calm: 60 }),
    taxi('기차 시간이 급해요', [1394, -4513], [['office', '우체국', '역']], 200, 560, 0),
    taxi('할머니는 천천히', [-929, -1326], [['grandma', '교회', '평강']], 300, 600, 0, { calm: 50 }),
    taxi('노을 들판 길', [701, -1629], [['hiker', '제도', '들판']], 380, 650, 1),
    taxi('이어지는 손님', [115, 3407], [['uni', '에코', '중학'], ['suit', '세물', '에코']], 330, 800, 1),
    taxi('밤의 장거리 손님', [1699, -4338], [['suit', '역', '교회']], 580, 900, 2),
    taxi('개인택시의 하루', [150, 4284], [['mom', '새집', '학교'], ['teen', '학교', '중학'], ['lady', '세물', '에코'], ['grandpa', '에코', '들판']], 900, 1600, 2),
    // haul: 초록 쓰레기 수거차로 쓰레기통을 비운다
    haul('첫 수거', [-20, 92.4, EAST], [[24, 95.5, EAST, 0], [66, 95.5, EAST, 1]], 60, 300, 0),
    haul('아침 큰길 수거', [92.4, 60, N], [[95.5, -26, N, 1], [40, -95.5, WEST, 0], [-24, -95.5, WEST, 2]], 110, 450, 0),
    haul('뒷골목 수거', [2.4, 88, N], [[50, 61.9, EAST, 0], [5.5, 36, N, 2], [-28, -5.5, WEST, 1]], 150, 600, 1),
    haul('주차장과 빌딩 사이', [2.4, -20, N], [[58, -50.4, EAST, 2], [-57, -51.8, WEST, 0], [-84.5, -62, N, 1]], 150, 750, 0),
    haul('공원의 밤', [-2.4, 22, S], [[-46, 57, WEST, 2], [-95.5, 30, S, 0], [24, 95.5, EAST, 1], [95.5, -26, N, 0]], 230, 900, 2),
    haul('온 동네 대청소', [-20, 92.4, EAST], [[24, 95.5, EAST, 0], [95.5, -26, N, 1], [40, -95.5, WEST, 2], [-57, -51.8, WEST, 0], [-28, -5.5, WEST, 1], [-46, 57, WEST, 2]], 380, 1500, 1),
    // flee: 내 차로 미로 골목에서 경찰차를 피해 달아난다
    flee('첫 도주', 0, ['boxy', 'mini'], 13, 6, 700, 0, { hold: 45 }),
    flee('돈 가방 하나', 1, ['boxy', 'mini'], 13.5, 6, 800, 0, { bags: 1, par: 60, seed: 1 }),
    flee('노을 속 도주', 2, ['boxy', 'cab', 'mini'], 14, 5.5, 1000, 1, { hold: 60, late: 1 }),
    flee('밤의 아지트', 3, ['cab', 'boxy', 'mini'], 14, 5.5, 1200, 2, { bags: 2, par: 90, seed: 4, late: 1 }),
    flee('강철트럭 추격대', 4, ['steel', 'steel', 'boxy'], 14.5, 5, 1300, 0, { hold: 70, late: 1, flank: 1 }),
    flee('돈 가방 세 개', 5, ['boxy', 'cab', 'steel'], 14.5, 5, 1600, 1, { bags: 3, par: 125, seed: 9, late: 1, flank: 1 }),
    flee('수소 쿠페 추격대', 1, ['n74', 'n74', 'cab'], 16, 5, 1800, 2, { hold: 80, late: 1, flank: 1 }),
    flee('포위망 뚫기', 4, ['steel', 'boxy', 'cab', 'mini'], 14.5, 5, 2200, 0, { bags: 2, par: 80, seed: 6, late: 2, flank: 1 }),
    flee('백 초의 추격', 2, ['n74', 'boxy', 'steel', 'cab'], 15.5, 4.8, 2600, 1, { hold: 100, late: 2, flank: 1 }),
    flee('마지막 한탕', 0, ['n74', 'steel', 'boxy', 'cab'], 15.5, 4.8, 4000, 2, { bags: 4, par: 130, seed: 5, late: 2, flank: 1 }),
    race('첫 레이스', [.9, .87, .84], 600, 0),
    race('노을 고속도로', [.94, .92, .89, .86], 900, 1, { look: 2 }),
    race('한밤의 질주', [.97, .95, .92, .9, .87], 1200, 2, { look: 4 }),
    race('맞수와 단둘이', [.975], 1400, 0, { look: 2, win: 1 }),
    race('고속도로 결승전', [1.0, .985, .97, .95, .93, .91, .89], 2000, 1, { look: 1 }),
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
  const place = ([x, y, a], k) => ({ x: x - Math.cos(a) * k.base / 2, y: y - Math.sin(a) * k.base / 2, a, v: 0, u: 0, steer: 0, ta: a, tx: undefined, h: 0, vh: 0, air: 0, yaw: 0 });
  // 한 스텝 주행. p는 뒷바퀴 축 기준, in = {gas, brake, hand, wheel(-1..1), gear(1|-1|0)}
  function step(p, k, i, dt) {
    const wb = k.wb || k.base, lim = Math.min(.62, Math.atan(wb * k.grip / Math.max(1, p.v * p.v)));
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
        if (i.gear && s > .3) { const r = k.ev.regen * Math.min(1, s / 3); if (!i.brake) p.v -= Math.sign(p.v) * Math.min(s, r * dt); p.load = -(i.brake ? 1 : .55) * Math.min(1, s / 3); }
      }
    } else {
      gears(p, k, i.gas, i.gear, dt);
      if (i.gas && i.gear) { p.pedal = Math.min(1, (p.pedal || 0) + dt * 5); p.v += i.gear * Math.min(k.acc * (k.awd ? 1.25 : 1), k.pw / Math.max(1, Math.abs(p.v))) * p.pedal * (p.sh > 0 ? .15 : 1) * Math.min(1, Math.max(0, (top - along) / 1.2)) * dt; } else p.pedal = 0;
    }
    if (i.boost && p.v > -1) p.v += (k.acc * .4 + 6) * Math.min(1, Math.max(0, (k.max * 1.3 - p.v) / 3)) * dt; else if (p.v > k.max) p.v -= (p.v - k.max) * .6 * dt;   // 부스터는 최고 속도를 30% 넘긴다
    p.v -= p.v * Math.abs(p.v) * k.cd * dt;              // 공기저항
    const stop = (i.brake * k.brk + i.hand * .8 + (i.gas ? .1 : k.ev && i.gear ? .25 : .7)) * dt;
    p.v = Math.abs(p.v) <= stop ? 0 : p.v - Math.sign(p.v) * stop;
    // 드리프트: 뒷바퀴가 옆으로 흐르고 차 머리가 더 빨리 돈다. 놓으면 잠깐에 걸쳐 다시 잡힌다
    const sl = Math.abs(p.u) / Math.max(1, Math.abs(p.v)), deep = i.hand && p.u * p.steer < 0 ? Math.max(.15, 1 - Math.max(0, sl - .55) * 2.2) : 1;
    p.grab = i.hand ? k.awd ? 2.4 : 1.7 : Math.min(14, (p.grab || 14) + (k.awd ? 42 : 26) * dt);
    const w = p.v / wb * Math.tan(p.steer) * (i.hand ? 1.9 * deep : 1), slide = p.grab < 14;
    p.a += w * dt; if (slide) p.v += p.u * w * dt; p.u -= p.v * w * dt; const u0 = p.u; p.u *= Math.exp(-p.grab * dt);
    if (slide) p.v += (Math.hypot(p.v, u0) - Math.hypot(p.v, p.u)) * .72;   // 옆으로 흐르던 힘의 일부는 앞으로 나간다
    const c = Math.cos(p.a), s = Math.sin(p.a);
    p.x += (c * p.v - s * p.u) * dt; p.y += (s * p.v + c * p.u) * dt;
  }
  const pin = (p, k) => { const h = k.tr.h || 0; return [p.x - Math.cos(p.a) * h, p.y - Math.sin(p.a) * h]; };   // 연결 핀 자리
  // 연결된 탱크: 뒷바퀴는 옆으로 미끄러지지 않고 연결 핀만 따라온다. 후진하면 반대로 꺾인다
  function trail(p, k) {
    const D = k.tr.D, [x, y] = pin(p, k); if (p.tx === undefined) { p.tx = x - Math.cos(p.ta) * D; p.ty = y - Math.sin(p.ta) * D; }
    p.ta = Math.atan2(y - p.ty, x - p.tx); const d = Math.atan2(Math.sin(p.ta - p.a), Math.cos(p.ta - p.a)), M = k.tr.m || 1.3; if (Math.abs(d) > M) { p.ta = p.a + Math.sign(d) * M; p.v *= .97; }
    p.tx = x - Math.cos(p.ta) * D; p.ty = y - Math.sin(p.ta) * D;
  }
  const trailBody = (p, k) => { const [x, y] = pin(p, k); return { x: x + Math.cos(p.ta) * k.tr.c, y: y + Math.sin(p.ta) * k.tr.c, a: p.ta, w: k.tr.L, h: k.tr.W }; };
  // 비행: i.up 1 오르기, -1 내리기, 0 그 높이에 머물기. 핸들은 제자리에서도 방향을 돌린다
  function fly(p, k, i, dt) {
    const to = i.up > 0 ? 7 : i.up < 0 ? -5 : 0; p.vh += Math.max(-10 * dt, Math.min(9 * dt, to - p.vh)); if (p.h > 150 && p.vh > 0) p.vh = 0;
    p.yaw += (i.wheel * 1.25 - p.yaw) * (1 - Math.exp(-5 * dt)); p.steer = i.wheel * .4;
    const cx = p.x + Math.cos(p.a) * k.base / 2, cy = p.y + Math.sin(p.a) * k.base / 2, w = p.yaw * dt, v = p.v, u = p.u; p.a += w; p.v = v * Math.cos(w) + u * Math.sin(w); p.u = u * Math.cos(w) - v * Math.sin(w);   // 가던 방향은 그대로, 차체만 돈다
    if (i.gas && i.gear) p.v += i.gear * (i.gear < 0 ? 7 : 13) * dt; else p.v *= Math.exp(-.3 * dt);
    p.v -= p.v * Math.abs(p.v) * (p.v < 0 ? .05 : .0035) * dt; p.u *= Math.exp(-1.5 * dt); if (i.brake) { const f = Math.max(0, 1 - 15 * dt / Math.max(.01, Math.hypot(p.v, p.u))); p.v *= f; p.u *= f; }
    p.load = i.gas && i.gear ? 1 : .3; const c = Math.cos(p.a), s = Math.sin(p.a);
    p.x = cx + (c * p.v - s * p.u) * dt - c * k.base / 2; p.y = cy + (s * p.v + c * p.u) * dt - s * k.base / 2; p.h += p.vh * dt;
  }
  // 엔진차 변속: 밟으면 회전 한계 가까이에서 올리고, 여유가 있으면 낮은 단으로 내려 힘을 쓴다. 변속하는 동안 힘이 끊긴다
  function gears(p, k, gas, gear, dt) {
    const s = Math.abs(p.v), at = n => s / k.g[n] * k.red, n = k.g.length - 1; let g = gear < 0 ? 0 : Math.min(p.gear || 0, n); p.sh = Math.max(0, (p.sh || 0) - dt);
    if (gear > 0 && !p.sh) { if (g < n && at(g) > k.red * (gas ? .94 : .42)) { g++; if (gas) p.sh = k.sh; } else while (g > 0 && at(g - 1) < k.red * (gas ? .8 : .3)) g--; }
    p.gear = g; const idle = k.idle || k.red * .13, to = gear ? Math.max(gas ? idle * 1.7 : idle, at(g)) : gas ? k.red * .6 : idle; p.er = (p.er || idle) + (to - (p.er || idle)) * (1 - Math.exp(-12 * dt));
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
  root.RULES = { CARS, TYPES, ROADS, ROAD_W, bays, cars, solids, trees, benches, props, lines, OBS, MISSIONS, push, body, place, step, hybrid, trail, trailBody, fly, slabs, parked, gap };
  if (typeof module !== 'undefined') module.exports = root.RULES;
})(typeof window !== 'undefined' ? window : globalThis);
