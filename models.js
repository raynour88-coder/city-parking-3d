// 3D 모델: 자동차 네 종류와 도시. 정적인 것은 합쳐서 그리기 횟수를 줄인다.
(function () {
  THREE.ColorManagement.legacyMode = false; // 색 문자열을 sRGB로 해석
  const T = THREE, C = c => new T.Color(c), { CARS, TYPES } = RULES;
  // 여러 도형을 정점 색이 든 하나의 지오메트리로 합친다
  function merge(parts) {
    const P = [], Nn = [], K = [];
    for (const [g0, color] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0, c = C(color), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); Nn.push(n[i]); }
      for (let i = 0; i < p.length; i += 3) K.push(c.r, c.g, c.b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3));
    return g;
  }
  const box = (w, h, d, x, y, z, ry = 0) => new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
  const cyl = (r, h, x, y, z, s = 14, r2 = r) => new T.CylinderGeometry(r2, r, h, s).translate(x, y, z);
  const disc = (r, w, x, y, z, s = 20) => new T.CylinderGeometry(r, r, w, s).rotateX(Math.PI / 2).translate(x, y, z);
  // 옆모습 [x, y] 점들을 폭 w로 밀어낸다
  function side(pts, w, bevel = .06) {
    const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
    return new T.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 }).translate(0, 0, -w / 2 + bevel);
  }
  // 차체 윤곽: 뒤가 -x, 앞이 +x. body 하부, cab 유리, roof 지붕
  const SHAPE = {
    hatch: { wr: .31, body: [[-1.85, .3], [-1.9, .7], [-1.82, .98], [-.9, .98], [.75, .95], [1.55, .83], [1.86, .62], [1.86, .3]], cab: [[-1.78, .95], [-1.5, 1.42], [.05, 1.46], [.95, .93]], roof: [[-1.55, 1.4], [.08, 1.45], [0, 1.52], [-1.45, 1.49]] },
    sedan: { wr: .33, body: [[-2.2, .3], [-2.25, .7], [-2.15, .96], [-1.3, 1], [1, .95], [1.95, .82], [2.22, .6], [2.22, .3]], cab: [[-1.75, .96], [-1, 1.4], [.2, 1.42], [1.15, .93]], roof: [[-1.05, 1.38], [.23, 1.41], [.13, 1.48], [-.95, 1.46]] },
    suv: { wr: .38, body: [[-2.25, .4], [-2.3, .85], [-2.24, 1.15], [-1.2, 1.17], [1, 1.14], [1.95, 1.04], [2.27, .8], [2.27, .4]], cab: [[-2.15, 1.12], [-1.95, 1.68], [.25, 1.7], [1.1, 1.1]], roof: [[-2.02, 1.66], [.28, 1.69], [.18, 1.77], [-1.9, 1.75]] },
    sport: { wr: .34, body: [[-2.15, .24], [-2.18, .7], [-2.05, .9], [-1.1, .9], [.8, .76], [1.75, .62], [2.18, .44], [2.18, .24]], cab: [[-1.7, .86], [-.75, 1.18], [.1, 1.19], [1.15, .72]], roof: [[-.85, 1.15], [.12, 1.18], [.02, 1.24], [-.7, 1.23]] },
  };
  const geo = {};
  // 1톤 캡오버 트럭: 엔진 위에 앉는 둥근 운전실과 뒤쪽 평판 적재함
  {
    const W = CARS.truck.W - .06, hw = W / 2, b = CARS.truck.base / 2, wr = .33, wr2 = .285, P = [], d = [], put = (a, c, ...q) => a.push([box(...q), c]);
    // 운전실 곡면. 높이 y마다 앞끝 xf와 반폭 hf가 다르고, 앞은 둥근 초타원으로 말린다
    const at = (tab, y) => { let i = 0; while (i < tab.length - 2 && y > tab[i + 1][0]) i++; const [a, b] = [tab[i], tab[i + 1]], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k; };
    const XF = [[.36, 2.46], [.5, 2.52], [.75, 2.53], [.95, 2.5], [1.1, 2.44], [1.27, 2.35], [1.88, 1.86], [1.93, 1.76], [1.96, 1.62], [1.975, 1.45]], HF = [[.36, .82], [.6, hw], [1.15, hw], [1.3, hw - .02], [1.88, hw - .13], [1.93, hw - .17], [1.96, hw - .24], [1.975, hw - .36]];
    const DP = .4, NN = 2.7, BACK = .59, TOP = 1.975, ARCH = .42;
    const S = (t, y) => {                                 // t: -1..1 앞면, 그 바깥은 ±2까지 옆면
      const x0 = at(XF, y) - DP, h = at(HF, y), a = Math.abs(t), g = Math.sign(t) || 1;
      if (a > 1) return [x0 + (BACK - x0) * (a - 1), y, g * h];
      return [x0 + DP * Math.pow(Math.max(0, Math.cos(a * Math.PI / 2)), 2 / NN), y, g * h * Math.pow(Math.sin(a * Math.PI / 2), 2 / NN)];
    };
    const Z = (x, y) => { const x0 = at(XF, y) - DP, h = at(HF, y); return x <= x0 ? h : h * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, (x - x0) / DP), NN)), 1 / NN); };
    // f(u, v)로 격자를 만들고 바깥(운전실 중심의 반대쪽)을 보게 한다. off만큼 표면에서 띄운다
    function sheet(f, nu, nv, off = 0) {
      const v = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push(...f(i / nu, j / nv));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; ix.push(a, b, e, a, e, c); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i++) s += n.getX(i) * (p.getX(i) - 1.5) + n.getY(i) * (p.getY(i) - 1.1) + n.getZ(i) * p.getZ(i);
      if (s < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
      if (off) for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * off, p.getY(i) + n.getY(i) * off, p.getZ(i) + n.getZ(i) * off);
      return g;
    }
    // 네 귀퉁이 [가로, 높이] 사이를 채운 조각. 순서: 아래안, 아래밖, 위밖, 위안
    const quad = (q, map, off, nu = 12, nv = 8) => sheet((u, v) => { const m = k => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v; return map(m(0), m(1)); }, nu, nv, off);
    const face = (q, off, z = 1) => quad(q, (t, y) => S(t * z, y), off), door = (q, off, z) => quad(q, (x, y) => [x, y, z * Z(x, y)], off);
    const rowsY = v => .4 + (TOP - .4) * v;
    P.push([sheet((u, v) => {
      const t = -2 + 4 * u, x = S(t, .5)[0], r = Math.abs(t) > 1 ? ARCH * ARCH - (x - b) ** 2 : 0, lo = r > 0 ? Math.max(.4, wr + Math.sqrt(r)) : .4;
      return S(t, lo + (TOP - lo) * v);
    }, 96, 40), '#fff']);
    P.push([sheet((u, v) => { const p = S(-2 + 4 * u, TOP); return [1.1 + (p[0] - 1.1) * (1 - v * .99), TOP + v * .012, p[2] * (1 - v * .99)]; }, 48, 3), '#fff']);
    P.push([sheet((u, v) => { const y = rowsY(v); return [BACK, y, (u * 2 - 1) * at(HF, y)]; }, 2, 20), '#fff']);
    // 앞면. 치수는 제조사 카탈로그(전장 5105, 전폭 1740, 전고 1970, 축간 2810, 적재함 2860x1630x355mm)를 따른다
    const DK = '#0e1114', GL = '#16222e', LN = '#aab1b8';
    d.push([face([[-.74, 1.255], [.74, 1.255], [.75, 1.9], [-.75, 1.9]], .016), DK], [face([[-.69, 1.3], [.69, 1.3], [.7, 1.865], [-.7, 1.865]], .021), GL]);     // 앞유리와 검은 테두리
    for (const t of [-.52, .0]) d.push([face([[t, 1.33], [t + .46, 1.262], [t + .46, 1.28], [t, 1.345]], .032), '#050607']);                              // 와이퍼
    d.push([face([[-.34, .915], [.34, .915], [.34, .922], [-.34, .922]], .006), LN], [face([[-1, 1.085], [1, 1.085], [1, 1.09], [-1, 1.09]], .004), '#d3d8dc']);     // 막힌 그릴 패널의 이음선
    P.push([sheet((u, v) => S(-1.08 + 2.16 * u, .4 + .29 * v), 40, 6, .035), '#fff'], [sheet((u, v) => { const p = S(-1.08 + 2.16 * u, .69), k = v; return [p[0] + .035 * (1 - k) - .01 * k, .69 + .004 * k, p[2] * (1 + .04 * (1 - k))]; }, 40, 1), '#fff']); // 범퍼
    d.push([face([[-1.08, .69], [1.08, .69], [1.08, .702], [-1.08, .702]], .01), '#3a4046'], [face([[-.5, .415], [.5, .415], [.54, .63], [-.54, .63]], .042), '#15181c']);     // 범퍼 가운데 검은 무늬판
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const t = -.44 + i * .108 + (r % 2 ? .012 : -.012), y = .432 + r * .05; if (Math.abs(t + .035) > .07) d.push([face([[t, y], [t + .07, y], [t + .08, y + .028], [t + .01, y + .028]], .048), '#2d3339']); }
    d.push([box(.02, .12, .53, 2.6, .625, 0), '#4db4d8']);                                                                                               // 전기차 하늘색 번호판
    const round = (t, y, r, off, z) => sheet((u, v) => S(z * (t + Math.cos(u * 6.2832) * r * v * 1.15), y + Math.sin(u * 6.2832) * r * v), 18, 2, off);
    // 전조등: 안쪽 위가 둥글고 바깥으로 갈수록 높아지는 D자 모양
    const lamp = (u0, u1, v0, v1, off, z) => sheet((u, v) => { const k = u0 + (u1 - u0) * u, w = v0 + (v1 - v0) * v, top = .9 + .17 * Math.pow(1 - Math.pow(1 - Math.min(1, k), 2.2), .6); return S(z * (.38 + .66 * k + .03 * w), .712 + (top - .712) * w); }, 16, 8, off);
    put(d, DK, 1.75, .03, W * .86, 1.5, .78, 0); put(d, DK, .55, .04, W * .84, 2.06, .42, 0);     // 바닥
    put(d, DK, .03, .33, .94, BACK - .01, 1.7, 0); put(d, GL, .03, .27, .87, BACK - .016, 1.7, 0);   // 뒤창
    d.push([side([[1.28, 1.97], [1.33, 2.0], [1.43, 2.075], [1.46, 2.075], [1.47, 1.97]].reverse(), .035, 0).translate(0, 0, -.3), DK]);          // 상어 지느러미 안테나
    for (const z of [1, -1]) {
      d.push([door([[1.06, 1.44], [2.1, 1.255], [1.73, 1.885], [1.06, 1.905]], .006, z), DK], [door([[1.09, 1.465], [1.98, 1.315], [1.7, 1.86], [1.09, 1.88]], .01, z), GL]);     // 앞문 유리
      d.push([door([[.79, 1.46], [.99, 1.46], [.99, 1.905], [.77, 1.9]], .006, z), DK], [door([[.8, 1.485], [.965, 1.485], [.965, 1.88], [.79, 1.875]], .01, z), GL]);              // 뒤쪽 창
      for (const q of [[[1.0, 1.0], [1.01, 1.0], [1.03, 1.905], [1.02, 1.905]], [[1.12, .84], [1.13, .845], [1.01, 1.005], [1.0, 1.0]], [[2.2, .74], [2.21, .74], [2.2, 1.255], [2.19, 1.255]]]) d.push([door(q, .005, z), '#767e86']);     // 문틈
      d.push([door([[1.07, 1.175], [2.19, 1.2], [2.19, 1.206], [1.07, 1.181]], .004, z), LN]);                                                        // 옆면 주름선
      d.push([disc(.055, .03, 0, 0, 0, 18).scale(.72, 1, 1).translate(1.075, 1.13, z * (hw + .004)), DK], [box(.09, .022, .02, 1.095, 1.135, z * (hw + .018)), '#4b5259']);    // 둥근 손잡이
      for (let i = 0; i < 4; i++) d.push([door([[.68 + i * .045, .56], [.695 + i * .045, .56], [.705 + i * .045, .67], [.69 + i * .045, .67]], .005, z), DK]);      // 옆 통풍구
      d.push([lamp(0, 1, 0, 1, .008, z), DK], [lamp(.06, .95, .04, .95, .012, z), '#2b333a'], [lamp(.34, .92, .06, .32, .02, z), '#aebac3']);                               // 전조등 바탕
      d.push([round(.72, .545, .042, .042, z), DK], [round(.72, .545, .024, .046, z), '#dfe6ea']);                                            // 둥근 안개등
      const mz = z * (hw + .15); put(d, DK, .07, .05, .16, 2.05, 1.33, z * (hw + .04));                                               // 차체색 사이드미러
      P.push([side([[1.985, 1.33], [1.985, 1.55], [2.0, 1.585], [2.05, 1.59], [2.1, 1.53], [2.115, 1.36], [2.09, 1.31], [2.0, 1.31]].reverse(), .18, .02).translate(0, 0, mz), '#fff']); put(d, '#8fa9ba', .01, .21, .135, 1.972, 1.45, mz);
      d.push([disc(.31, .3, -b, .29, z * (hw - .2)), '#0a0b0d']);
      d.push([sheet((u, v) => { const a = Math.PI * u, r = ARCH - v * .16; return [b + Math.cos(a) * r, wr + Math.sin(a) * r, z * (hw - .012 - v * .1)]; }, 20, 2), '#15181c']);        // 앞바퀴 안쪽
      put(d, '#0d0f12', .03, .34, .3, -b - .4, .34, z * (hw - .18));                                              // 흙받기
      put(d, '#14171b', 1.36, .36, .3, -.24, .48, z * (hw - .2)); for (let i = 0; i < 3; i++) put(d, '#2a3036', .02, .3, .02, -.7 + i * .46, .48, z * (hw - .045));   // 바닥의 배터리 상자
      put(d, '#23272d', 4.4, .14, .1, -.3, .66, z * .38);
      // 적재함 옆문: 위쪽 검은 고무, 눌러 만든 가로 주름, 걸쇠
      put(P, '#fff', 2.97, .3, .05, -1.055, .965, z * (hw - .01)); put(P, '#fff', 2.95, .1, .03, -1.055, .92, z * (hw + .016)); put(d, '#1b1f24', 2.98, .04, .075, -1.055, 1.135, z * (hw - .005));
      for (let i = 0; i < 6; i++) put(P, '#fff', .03, .1, .03, -2.3 + i * .5, 1.055, z * (hw + .012));
      for (const x of [-2.5, .4]) put(d, '#1a1d21', .035, .2, .03, x, 1.02, z * (hw + .025));
      for (let i = 0; i < 6; i++) put(d, '#2b3036', .04, .035, .05, -2.3 + i * .5, .78, z * (hw + .01));
      put(P, '#fff', .07, 1.17, .07, .49, 1.385, z * (hw - .17));                                                   // 운전실 뒤 흰색 보호대
    }
    put(d, '#8a9097', 2.97, .05, W - .06, -1.055, .795, 0); put(P, '#fff', .05, .34, W, .43, .97, 0); put(P, '#fff', .05, .34, W, -2.52, .97, 0); put(d, '#1b1f24', .07, .04, W, -2.52, 1.145, 0);
    put(P, '#fff', .07, .06, W - .3, .49, 1.95, 0); for (const z of [-.3, 0, .3]) put(P, '#fff', .03, .8, .035, .49, 1.55, z);
    put(d, '#1c2025', .08, .12, W * .94, -2.47, .46, 0); put(d, '#4db4d8', .02, .11, .46, -2.55, .665, 0);
    const front = [], rear = [], bl = [[], []];
    for (const [i, z] of [[0, -1], [1, 1]]) {
      const rl = (a, r, zz, x = -2.53) => a.push([disc(r, .05, 0, 0, 0, 18).rotateY(Math.PI / 2).translate(x, .665, z * zz), '#fff']);
      front.push([lamp(.16, .84, .4, .7, .02, z), '#fff'], [lamp(.24, .92, .8, .9, .02, z), '#fff']);
      put(rear, '#fff', .05, .13, .32, -2.52, .665, z * (hw - .22)); d.push([disc(.045, .05, 0, 0, 0, 18).rotateY(Math.PI / 2).translate(-2.535, .665, z * (hw - .31)), '#eef1f3']); rl(bl[i], .045, hw - .14, -2.535);
      bl[i].push([lamp(.12, .3, .1, .3, .022, z), '#fff']); put(bl[i], '#fff', .02, .025, .13, 2.112, 1.39, z * (hw + .16));
    }
    const wheels = [];
    for (const z of [1, -1]) { wheels.push([disc(wr, .2, b, wr, z * (hw - .08)), '#17191c'], [disc(wr * .62, .21, b, wr, z * (hw - .08)), '#c3c8cd'], [disc(wr2, .36, -b, wr2, z * (hw - .17)), '#17191c'], [disc(wr2 * .6, .37, -b, wr2, z * (hw - .17)), '#8d949b']); }
    geo.truck = { paint: merge(P), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front.map(([g]) => [g, '#9db0bd']), ...rear.map(([g]) => [g, '#a01414']), ...bl.flat().map(([g]) => [g, '#c9771c']), ...wheels]), wr, wr2, hw, b, steel: true, plate: [[2.614, .625, .53, .12], [-2.564, .665, .46, .11]] };
  }
  function cargo() {                                     // 짐칸에 실은 상자
    const a = []; let k = 0;
    for (const [x, z, y] of [[-2.05, -.45, 0], [-2.05, .35, 0], [-1.3, -.4, 0], [-1.3, .42, 0], [-.55, -.42, 0], [-.55, .4, 0], [.1, 0, 0], [-1.7, -.05, 1], [-.9, .1, 1]]) { a.push([box(.66, .46, .7, x, 1.07 + y * .47, z), ['#c99a62', '#b98850', '#d6ab76'][k++ % 3]], [box(.67, .47, .08, x, 1.07 + y * .47, z), '#e8d9b8']); }
    return merge(a);
  }
  for (const t of TYPES) {
    if (t === 'truck') continue;
    const s = SHAPE[t], k = CARS[t], W = k.W - .08, f = s.body[6], e = s.body[1], hw = W / 2, b = k.base / 2;
    const paint = merge([[side(s.body, W), '#fff'], [side(s.roof, W - .34, .03), '#fff'], [box(.16, .13, .22, s.cab[3][0] - .32, s.cab[3][1] + .12, hw), '#fff'], [box(.16, .13, .22, s.cab[3][0] - .32, s.cab[3][1] + .12, -hw), '#fff']]);
    const d = [[side(s.cab, W - .24, .05), '#1b2632']];
    // 창틀 기둥
    const mid = (s.cab[1][0] + s.cab[2][0]) / 2;
    for (const z of [1, -1]) {
      d.push([box(.09, s.cab[1][1] - s.cab[0][1], .03, mid, (s.cab[1][1] + s.cab[0][1]) / 2, z * (hw - .115)), '#0c0f13']);
      for (const x of [b, -b]) d.push([disc(s.wr + .07, .1, x, s.wr + .02, z * (hw - .035)), '#0a0b0d']);
      d.push([box(k.base - s.wr * 2.4, .1, .05, 0, s.body[0][1] + .04, z * hw), '#15181c']);
      d.push([box(.2, .035, .03, mid - .22, s.body[4][1] - .13, z * (hw + .005)), '#c8ced6'], [box(.018, .5, .012, mid + .03, s.body[4][1] - .32, z * (hw + .002)), '#222']);
    }
    d.push([box(.05, .16, W * .5, f[0] + .06, f[1] - .13, 0), '#14171b'], [box(.04, .13, .5, e[0] - .055, e[1] - .12, 0), '#f3f3ee'], [box(.04, .1, .46, f[0] + .09, f[1] - .25, 0), '#f3f3ee']);
    d.push([box(.12, .14, W * .92, f[0] - .02, s.body[0][1] + .05, 0), '#1c2025'], [box(.12, .16, W * .92, e[0] + .04, s.body[0][1] + .05, 0), '#1c2025']);
    const front = [], rear = [];
    for (const z of [1, -1]) { front.push([box(.12, .13, .42, f[0] + .02, f[1] + .01, z * (hw - .27)), '#fff']); rear.push([box(.08, .14, .46, e[0] - .05, e[1] + .06, z * (hw - .27)), '#fff']); }
    // 깜박이: 앞뒤 모서리와 사이드미러. 오른쪽이 +z
    const blink = [-1, 1].map(z => merge([[box(.13, .09, .34, f[0] + .02, f[1] - .12, z * (hw - .18)), '#fff'], [box(.1, .1, .4, e[0] - .05, e[1] - .08, z * (hw - .2)), '#fff'], [box(.2, .1, .05, e[0] + .08, e[1] - .08, z * (hw + .01)), '#fff'], [box(.1, .05, .06, s.cab[3][0] - .3, s.cab[3][1] + .12, z * (hw + .1)), '#fff']]));
    const lampsStill = [...front.map(([g]) => [g, '#e9f1f7']), ...rear.map(([g]) => [g, '#a01414'])];
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(s.wr, .22, x, s.wr, z * (hw - .08)), '#17191c'], [disc(s.wr * .64, .23, x, s.wr, z * (hw - .08), 10), '#aab1ba']);
    geo[t] = { paint, detail: merge(d), blink, front: merge(front), rear: merge(rear), still: merge([...d, ...lampsStill, ...wheels]), wr: s.wr, hw, b, tail: s.body[2], plate: [[f[0] + .114, f[1] - .25, .46, .1], [e[0] - .079, e[1] - .12, .5, .13]] };
  }
  const paintMat = (c = '#fff') => new T.MeshStandardMaterial({ color: c, metalness: .35, roughness: .28, vertexColors: true, envMapIntensity: .9 });
  const partMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: .25, roughness: .35, envMapIntensity: .8 });
  function wheelMesh(r, rim) {
    const g = new T.Group();
    g.add(new T.Mesh(disc(r, .22, 0, 0, 0, 24), new T.MeshStandardMaterial({ color: '#141518', roughness: .9 })));
    const sp = [[disc(r * .2, .25, 0, 0, 0), '#fff']];
    for (let i = 0; i < 5; i++) sp.push([box(r * .66, .07 * r * 3, .24, r * .33, 0, 0).rotateZ(i * Math.PI * .4), '#fff']);
    const ring = new T.TorusGeometry(r * .68, r * .07, 6, 24); sp.push([ring.clone().translate(0, 0, .1), '#fff'], [ring.translate(0, 0, -.1), '#fff']);
    g.add(new T.Mesh(merge(sp), rim)); return g;
  }
  // 화물차 바퀴: 6갈래 휠커버. 뒤쪽은 두 짝(dual)
  function steelWheel(r, rim, z, dual) {
    const g = new T.Group(), w = dual ? .17 : .2, dark = [], iron = [];
    for (const o of dual ? [0, -.19] : [0]) dark.push([disc(r, w, 0, 0, z * o, 28), '#17191c']);
    const f = w / 2 * z, R = r * .66; dark.push([disc(R, .01, 0, 0, f, 28), '#1b1f23']); iron.push([new T.TorusGeometry(R * .93, R * .085, 6, 32).translate(0, 0, f), '#fff'], [disc(R * .3, .035, 0, 0, f, 20), '#fff'], [disc(R * .14, .045, 0, 0, f, 16), '#aeb5bb']);
    for (let i = 0; i < 6; i++) { const s = new T.Shape([[.2, -.1], [.62, -.17], [.92, -.36], [.98, 0], [.92, .36], [.62, .17], [.2, .1]].map(q => new T.Vector2(q[0] * R, q[1] * R))); iron.push([new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: false }).translate(0, 0, f - .007 + .004 * z).rotateZ(i * Math.PI / 3), '#fff']); }   // 6갈래 휠커버
    rim.vertexColors = true; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 })), new T.Mesh(merge(iron), rim)); return g;
  }
  // 플레이어와 교통 차량. 원점은 차체 중심 바닥
  function makeCar(t, o = {}) {
    const g = geo[t], root = new T.Group(), hull = new T.Group(); root.add(hull);
    const paint = paintMat(o.paint || '#e23b2e'), rim = new T.MeshStandardMaterial({ color: o.rim || '#cfd5dc', metalness: .6, roughness: .3 });
    const head = new T.MeshStandardMaterial({ color: g.steel ? '#9db0bd' : '#eef5fb', emissive: '#fff3d0', emissiveIntensity: 0 }), tail = new T.MeshStandardMaterial({ color: '#b01818', emissive: '#ff2010', emissiveIntensity: .1 });
    for (const [a, m] of [[g.paint, paint], [g.detail, partMat], [g.front, head], [g.rear, tail]]) { const x = new T.Mesh(a, m); x.castShadow = true; hull.add(x); }
    const blink = g.blink.map(b => { const m = new T.MeshStandardMaterial({ color: '#b5600f', emissive: '#ff8a00', emissiveIntensity: 0 }); hull.add(new T.Mesh(b, m)); return m; });
    const wheels = [];
    for (const x of [g.b, -g.b]) for (const z of [1, -1]) { const h = new T.Group(), r = x < 0 && g.wr2 || g.wr, w = g.steel ? steelWheel(r, rim, z, x < 0) : wheelMesh(r, rim); h.userData.r = r; h.position.set(x, r, z * (g.hw - .08)); h.add(w); root.add(h); wheels.push(h); }
    if (o.plate) for (const [x, y, w, h] of g.plate) { const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, y, 0), plateMat(o.plate, g.steel)); hull.add(m); }
    if (o.wing && t === 'truck') { const m = new T.Mesh(cargo(), partMat); m.castShadow = true; hull.add(m); }
    else if (o.wing) { const [x, y] = g.tail; hull.add(new T.Mesh(merge([[box(.34, .04, g.hw * 1.8, x + .15, y + .3, 0), '#fff'], [box(.12, .3, .05, x + .2, y + .14, .5), '#fff'], [box(.12, .3, .05, x + .2, y + .14, -.5), '#fff']]), paint)); }
    if (o.glow) { const m = new T.Mesh(new T.PlaneGeometry(CARS[t].L + 1.2, CARS[t].W + 1.2).rotateX(-Math.PI / 2).translate(0, .07, 0), new T.MeshBasicMaterial({ color: o.glow, transparent: true, opacity: .75, map: glowTex(), depthWrite: false, blending: T.AdditiveBlending })); root.add(m); }
    hull.position.y = (o.lift || 0) / 100;
    return { root, hull, wheels, blink, head, tail, wr: g.wr };
  }
  const plates = {}; function plateMat(text, ev) {       // 번호판. 전기차는 하늘색, 나머지는 흰색
    const k = text + ev; if (plates[k]) return plates[k];
    const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
    x.fillStyle = ev ? '#5fbfe0' : '#f3f3ee'; x.fillRect(0, 0, 512, 112); x.strokeStyle = x.fillStyle = '#101418'; x.lineWidth = 5; x.strokeRect(7, 7, 498, 98);
    x.font = '700 88px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 60, 460);
    const m = new T.CanvasTexture(c); m.encoding = T.sRGBEncoding; m.anisotropy = 8; return plates[k] = new T.MeshStandardMaterial({ map: m, roughness: .6 });
  }
  let gt; function glowTex() {
    if (gt) return gt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 8, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return gt = new T.CanvasTexture(c);
  }
  const PAINTS = ['#e23b2e', '#f4f5f6', '#1f5fd6', '#22262c', '#ffc928', '#9aa4ae', '#0d8f86', '#e87a1c', '#7a2fc4', '#e85a9b', '#1b4f9f'];

  function makeCity(scene) {
    const flat = [], up = [], q = (x, z, w, d, c, y = .02, a = 0) => flat.push([new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(-a).translate(x, y, z), c]);
    q(0, 0, 700, 700, '#7fae58', -.02);
    // 블록 바닥
    q(45, -45, 76, 76, '#c9c5bb', .01); q(45, -45, 67, 67, '#5d636c', .02); q(8.8 + 2, -48, 5, 11.6, '#5d636c', .025); q(71, -9, 9, 6, '#5d636c', .025);
    q(45, 45, 76, 76, '#c9c5bb', .01); q(39, 40, 60, 19, '#5d636c', .02); q(26, 22, 30, 24, '#737a83', .02); q(39, 63.3, 60, 6.2, '#686d74', .02); q(9, 63.3, 6, 6.2, '#686d74', .02); q(9, 38, 6, 9, '#5d636c', .02); q(40.7, 70.2, 3.2, 7.4, '#8b8478', .025);
    q(-45, -45, 76, 76, '#cfcac0', .01); q(-45, 45, 76, 76, '#6fa84b', .01); q(-45, 45, 3, 76, '#d9c79c', .02); q(-45, 57, 76, 3, '#d9c79c', .02); q(-45, 25, 76, 3, '#d9c79c', .021);
    for (const c of RULES.ROADS) { q(c, 0, 14, 194, '#484d55', .03); q(0, c, 194, 14, '#484d55', .031); }
    // 차선, 정지선, 횡단보도
    for (const c of RULES.ROADS) for (const m of [-45, 45]) {
      for (const o of [-.12, .12]) { q(c + o, m, .1, 68, '#f2b632', .04); q(m, c + o, 68, .1, '#f2b632', .04); }
      for (const s of [-1, 1]) {
        q(c + s * 4.35, m, .12, 68, '#e9ebee', .04); q(m, c + s * 4.35, 68, .12, '#e9ebee', .04);
        for (let i = -5; i <= 5; i++) { q(c + i * 1.15, m + s * 35.6, .6, 2.6, '#eceef0', .042); q(m + s * 35.6, c + i * 1.15, 2.6, .6, '#eceef0', .042); }
      }
    }
    // 주차 칸 선
    for (const b of RULES.bays) {
      const c = Math.cos(b.a), s = Math.sin(b.a), L = (u, v, w, d) => q(b.x + u * c - v * s, b.y + u * s + v * c, w, d, '#f4f6f8', .045, b.a);
      L(0, b.w / 2, b.l, .11); L(0, -b.w / 2, b.l, .11); L(-b.l / 2, 0, .11, b.w); if (b.l > 5.6) L(b.l / 2, 0, .11, b.w);
      else up.push([box(.14, .1, 1.7, b.x - c * (b.l / 2 - .3), .05, b.y - s * (b.l / 2 - .3), -b.a), '#ffc928']);
    }
    // 구조물
    const day = [], tex = facade(), towers = [];
    const tower = (x, z, w, d, h, c) => {
      const g = new T.BoxGeometry(w, h, d).toNonIndexed().translate(x, h / 2, z), n = g.attributes.normal, p = g.attributes.position, uv = [], col = [], k = C(c);
      for (let i = 0; i < p.count; i++) { const ny = Math.abs(n.getY(i)); uv.push(ny > .5 ? 0.01 : (Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i)) / 12, ny > .5 ? 0.01 : p.getY(i) / 12); col.push(k.r, k.g, k.b); }
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); towers.push(g);
      up.push([box(w + .5, .7, d + .5, x, h + .2, z), '#d9d6ce'], [box(w * .3, 2.2, d * .3, x + w * .15, h + 1.4, z), '#a9adb2']);
    };
    const TC = ['#e8d9c2', '#9fc1d6', '#d98b6a', '#f0ece2', '#7f9db5', '#e3b56b', '#c9d2d6'];
    let ti = 0;
    for (const o of RULES.solids) {
      const { x, y, w, h, tall, kind } = o;
      if (kind === 'tower') tower(x, y, w, h, tall, TC[ti++ % 7]);
      if (kind === 'wall') up.push([box(w, tall, h, x, tall / 2, y), '#e4e1d8'], [box(w + .1, .1, h + .1, x, tall, y), '#0b4fc4']);
      if (kind === 'brick') up.push([box(w, tall, h, x, tall / 2, y), '#b5573f'], [box(w + .4, .35, h + .4, x, tall, y), '#e9e3d6']);
      if (kind === 'shop') {
        up.push([box(w, tall, h, x, tall / 2, y), '#f1e6d2'], [box(w + .5, .4, h + .5, x, tall, y), '#8a5a3c']);
        const aw = ['#d43c36', '#1c7f6e', '#f0a727', '#2d5fb8', '#c74f8a'];
        for (let i = 0; i < 5; i++) { const sx = x - w / 2 + 5 + i * 10; up.push([box(8, 2.6, .1, sx, 1.5, y - h / 2 - .04), '#28475a'], [new T.BoxGeometry(8.6, .16, 1.5).rotateX(-.4).translate(sx, 3.15, y - h / 2 - .7), aw[i]], [box(8, 1, .16, sx, 4.4, y - h / 2 - .06), aw[i]], [box(1.6, 1.4, .1, sx - 2.4, 6 - .2, y - h / 2 - .04), '#28475a'], [box(1.6, 1.4, .1, sx + 2.4, 5.8, y - h / 2 - .04), '#28475a']); }
      }
      if (kind === 'pump') up.push([box(1.1, 1.6, .8, x, .9, y - 1), '#f4f4f2'], [box(1.1, 1.6, .8, x, .9, y + 1), '#f4f4f2'], [box(1.2, .2, 4, x, .1, y), '#d5d2c8'], [box(1.12, .4, .5, x, 1.4, y - 1), '#d43c36'], [box(1.12, .4, .5, x, 1.4, y + 1), '#d43c36']);
      if (kind === 'post') up.push([box(.4, 4.6, .4, x, 2.3, y), '#e8e8e6']);
      if (kind === 'pond') { flat.push([new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2).scale(12, 1, 9).translate(x, .03, y), '#d9c79c'], [new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2).scale(10.8, 1, 7.9).translate(x, .04, y), '#4fa9cf']); }
    }
    up.push([box(17, .8, 13, 26, 4.9, 22), '#f6f6f4'], [box(17.1, .35, 13.1, 26, 4.95, 22), '#d43c36']);
    // P 표지판
    for (const [x, z] of [[8.6, -54.8], [70, -8.4]]) up.push([cyl(.08, 3.4, x, 1.7, z), '#8b929b'], [box(1.5, 1.5, .1, x, 3.6, z), '#0b4fc4'], [box(.2, 1, .14, x - .25, 3.6, z), '#fff'], [box(.6, .18, .14, x, 4.01, z), '#fff'], [box(.6, .18, .14, x, 3.6, z), '#fff'], [box(.18, .5, .14, x + .3, 3.8, z), '#fff']);
    // 바깥 풍경
    for (let i = -5; i <= 5; i++) for (const s of [0, 1, 2, 3]) { const h = 9 + ((i * 7 + s * 13 + 60) % 17), v = i * 19 + (s % 2) * 6, c = TC[(i + s * 2 + 20) % 7]; if ((i + s) % 4) tower(...(s < 2 ? [v, s ? 114 : -114, 13, 12, h, c] : [s > 2 ? 114 : -114, v, 12, 13, h, c])); }
    const lamps = [];
    for (const c of [-8.2, 8.2]) for (let v = -72; v <= 72; v += 24) { up.push([cyl(.09, 6, c, 3, v + 3, 8), '#5a626c'], [box(1.8, .1, .16, c - Math.sign(c) * .8, 6, v + 3), '#5a626c']); lamps.push([box(.7, .1, .3, c - Math.sign(c) * 1.5, 5.93, v + 3), '#fff']); }
    const flatM = new T.Mesh(merge(flat), new T.MeshLambertMaterial({ vertexColors: true })); flatM.receiveShadow = true;
    const upM = new T.Mesh(merge(up), new T.MeshLambertMaterial({ vertexColors: true })); upM.castShadow = upM.receiveShadow = true;
    const lampMat = new T.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2a0', emissiveIntensity: 0 }); scene.add(flatM, upM, new T.Mesh(merge(lamps), lampMat));
    const tm = new T.MeshLambertMaterial({ vertexColors: true, map: tex.day, emissive: '#fff', emissiveMap: tex.night, emissiveIntensity: 0 });
    for (const g of towers) { const m = new T.Mesh(g, tm); m.castShadow = true; scene.add(m); }
    // 나무
    const tg = merge([[cyl(.16, 1.8, 0, .9, 0, 7), '#7b5a3c'], [new T.IcosahedronGeometry(1.45, 1).scale(1, 1.05, 1).translate(0, 2.9, 0), '#4d8f3a'], [new T.IcosahedronGeometry(1, 1).translate(.7, 3.7, .3), '#6bab48'], [new T.IcosahedronGeometry(.9, 1).translate(-.8, 3.3, -.4), '#417d33']]);
    const im = new T.InstancedMesh(tg, new T.MeshLambertMaterial({ vertexColors: true }), RULES.trees.length), M = new T.Matrix4();
    RULES.trees.forEach((t, i) => im.setMatrixAt(i, M.makeRotationY(i).scale(new T.Vector3(t.s, t.s, t.s)).setPosition(t.x, 0, t.y))); im.castShadow = true; scene.add(im);
    // 먼 산
    const hill = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, r = 270 + (i * 37 % 40); hill.push([new T.ConeGeometry(60 + i * 13 % 30, 34 + i * 17 % 34, 7).translate(Math.cos(a) * r, 8, Math.sin(a) * r), i % 2 ? '#6f9f86' : '#7dab8c']); }
    scene.add(new T.Mesh(merge(hill), new T.MeshLambertMaterial({ vertexColors: true })));
    // 세워 둔 차
    for (const t of TYPES) {
      const L = RULES.cars.filter(c => c.type === t), A = new T.InstancedMesh(geo[t].paint, paintMat(), L.length), B = new T.InstancedMesh(geo[t].still, partMat, L.length);
      L.forEach((c, i) => { M.makeRotationY(-c.a).setPosition(c.x, 0, c.y); A.setMatrixAt(i, M); B.setMatrixAt(i, M); A.setColorAt(i, C(PAINTS[[1, 3, 5, 1, 2, 0, 6, 5][c.c]])); });
      A.castShadow = B.castShadow = true; A.frustumCulled = B.frustumCulled = im.frustumCulled = false; scene.add(A, B);
    }
    return { night(n) { tm.emissiveIntensity = n * .9; lampMat.emissiveIntensity = n * 2; } };
  }
  function facade() {
    const mk = night => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = night ? '#000' : '#fff'; x.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const X = 12 + i * 64, Y = 14 + j * 64;
        if (night) { x.fillStyle = (i * 7 + j * 5) % 3 ? '#ffd98a' : '#151515'; x.fillRect(X, Y, 40, 38); }
        else { const g = x.createLinearGradient(X, Y, X + 40, Y + 38); g.addColorStop(0, '#8db9d4'); g.addColorStop(1, '#3f6480'); x.fillStyle = g; x.fillRect(X, Y, 40, 38); x.fillStyle = '#fff'; x.fillRect(X + 19, Y, 2, 38); x.fillStyle = '#0002'; x.fillRect(X - 2, Y + 38, 44, 5); }
      }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.encoding = T.sRGBEncoding; return t;
    }; return { day: mk(0), night: mk(1) };
  }
  window.MODELS = { makeCar, makeCity, PAINTS };
})();
