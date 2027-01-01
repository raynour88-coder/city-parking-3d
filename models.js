// 3D 모델: 자동차와 도시. 정적인 것은 합쳐서 그리기 횟수를 줄인다.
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
  // f(u, v)로 격자를 만들고 바깥(기준점 cx, cy의 반대쪽)을 보게 한다. off만큼 표면에서 띄운다
  function sheet(f, nu, nv, off = 0, cx = 1.5, cy = 1.1) {
    const v = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; ix.push(a, b, e, a, e, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i++) s += n.getX(i) * (p.getX(i) - cx) + n.getY(i) * (p.getY(i) - cy) + n.getZ(i) * p.getZ(i);
    if (s < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
    if (off) for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * off, p.getY(i) + n.getY(i) * off, p.getZ(i) + n.getZ(i) * off);
    return g;
  }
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
  // 곡면 차체. 옆모습(top 지붕선, belt 어깨선, roof 지붕 반폭)과 앞뒤 모서리의 둥근 정도로 전체 표면을 만든다
  function shell(o) {
    const { HW, X0, X1, DF, DR, NF, NR, top, belt, roof, low = .23, soft = .35, eave = .86, bulge = 1.25, lean = () => 0, mod } = o;
    // fair: 점 사이를 물결 없이 잇는 곡선 (단조 3차)
    const fair = tab => { const n = tab.length, h = [], m = [], t = []; for (let i = 0; i < n - 1; i++) { h.push(tab[i + 1][0] - tab[i][0]); m.push((tab[i + 1][1] - tab[i][1]) / h[i]); } for (let i = 0; i < n; i++) t.push(i === 0 ? m[0] : i === n - 1 ? m[n - 2] : m[i - 1] * m[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / m[i - 1] + (h[i] + 2 * h[i - 1]) / m[i])); tab.fair = { h, t }; };
    const lin = (tab, x) => { if (o.fair) { if (!tab.fair) fair(tab); let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; const { h, t } = tab.fair, k = Math.max(0, Math.min(1, (x - tab[i][0]) / h[i])), a = k * k * (3 - 2 * k), b = k * (1 - k) ** 2, c = k * k * (k - 1); return tab[i][1] * (1 - a) + tab[i + 1][1] * a + h[i] * (b * t[i] + c * t[i + 1]); } let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; const [a, b] = [tab[i], tab[i + 1]], k = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))), q = k * k * (3 - 2 * k); return a[1] + (b[1] - a[1]) * ((1 - soft) * k + soft * q); };
    const wide = x => x > X1 - DF ? HW * Math.pow(Math.max(0, 1 - Math.pow((x - X1 + DF) / DF, NF)), 1 / NF) : x < X0 + DR ? HW * Math.pow(Math.max(0, 1 - Math.pow((X0 + DR - x) / DR, NR)), 1 / NR) : HW;
    // s: 0 바닥, 1 어깨선, 2 지붕 모서리, 3 지붕 가운데
    const Q = (x, s, z) => {
      const w = wide(x), yb = lin(belt, x), yt = lin(top, x), r = Math.min(w, lin(roof, x) * w / HW), ye = yb + (yt - yb) * eave; let p;
      if (s <= 1) p = [x, low + (yb - low) * s, z * w * (1 - .07 * (1 - s) ** 2 - .02 * s ** 3)];
      else if (s <= 2) { const k = s - 1; p = [x, yb + (ye - yb) * k, z * (w * .98 + (r - w * .98) * Math.pow(k, bulge))]; }
      else { const k = s - 2; p = [x, ye + (yt - ye) * Math.sin(k * Math.PI / 2), z * r * Math.cos(k * Math.PI / 2)]; }
      p[0] += lean(x, p[1]); if (mod) { const q = mod(p[0], p[1], Math.abs(p[2])); return [q[0], q[1], z * q[2]]; } return p;
    };
    const S = (x, y) => { const yb = lin(belt, x), ye = yb + (lin(top, x) - yb) * eave; return y <= yb ? (y - low) / (yb - low) : 1 + Math.min(1, (y - yb) / (ye - yb || 1)); };
    const xs = []; for (let i = 0; i <= 14; i++) xs.push(X0 + DR - DR * Math.pow(Math.cos(i / 14 * Math.PI / 2), 2 / NR)); for (let i = 1; i < 48; i++) xs.push(X0 + DR + (X1 - DF - X0 - DR) * i / 48); for (let i = 14; i >= 0; i--) xs.push(X1 - DF + DF * Math.pow(Math.cos(i / 14 * Math.PI / 2), 2 / NF));
    const body = () => sheet((u, v) => { const w = v * 6 - 3; return Q(xs[Math.round(u * (xs.length - 1))], 3 - Math.abs(w), w < 0 ? -1 : 1); }, xs.length - 1, 72, 0, 0, .6);
    const on = (x0, x1, s0, s1, z, off, nu = 18, nv = 6) => sheet((u, v) => { const q = [x0, x1].map(f => typeof f === 'function' ? f(v) : f); return Q(q[0] + (q[1] - q[0]) * u, s0 + (s1 - s0) * v, z); }, nu, nv, off, 0, .6);
    // 옆면 조각: 아래 모서리 둘, 위 모서리 둘을 [x, 높이]로 준다
    const quad = (a, b, c, e, z, off, nu = 10, nv = 5) => sheet((u, v) => { const x = (a[0] + (b[0] - a[0]) * u) * (1 - v) + (e[0] + (c[0] - e[0]) * u) * v, y = (a[1] + (b[1] - a[1]) * u) * (1 - v) + (e[1] + (c[1] - e[1]) * u) * v; return Q(x, S(x, y), z); }, nu, nv, off, 0, .6);
    // 꺾은선 아래를 바닥까지 채우는 옆면 조각 (바퀴 덮개)
    const under = (L, y0, z, off) => { const n = 24, x0 = L[0][0], x1 = L[L.length - 1][0]; return sheet((u, v) => { const x = x0 + (x1 - x0) * u; let i = 0; while (i < L.length - 2 && x > L[i + 1][0]) i++; const [a, b] = [L[i], L[i + 1]], yt = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]), y = y0 + (yt - y0) * v; return Q(x, S(x, y), z); }, n, 8, off, 0, .6); };
    // 앞(e=1)과 뒤(e=-1)를 가로로 감는 띠. z0, z1은 가운데에서 옆으로 잰 거리
    const band = (e, z0, z1, y0, y1, off, nu = 30) => { const n = e > 0 ? NF : NR, tt = z => Math.sign(z) * Math.asin(Math.pow(Math.min(1, Math.abs(z) / HW), n / 2)), t0 = tt(z0), t1 = tt(z1); return sheet((u, v) => { const t = t0 + (t1 - t0) * u, a = Math.abs(t), g = q => typeof q === 'function' ? q(u) : q, y = g(y0) + (g(y1) - g(y0)) * v, x = (e > 0 ? X1 - DF : X0 + DR) + e * (e > 0 ? DF : DR) * Math.pow(Math.max(0, Math.cos(a)), 2 / n), s = y <= lin(belt, x) ? 1 - .07 * (1 - S(x, y)) ** 2 - .02 * S(x, y) ** 3 : .98; return [x + lean(x, y), y, Math.sign(t) * HW * Math.pow(Math.sin(a), 2 / n) * s]; }, nu, 3, off, 0, .6); };
    // 위에서 본 윤곽을 따라 가운데에서 u만큼 간 자리의 x. 모서리를 돌면 옆면으로 이어진다
    const arcs = {}; for (const e of [1, -1]) { const L = [[0, e > 0 ? X1 : X0]], n = e > 0 ? NF : NR, D = e > 0 ? DF : DR; let l = 0, pz = 0, px = L[0][1]; for (let i = 1; i <= 600; i++) { const z = 1 - (1 - i / 600) ** 3, x = (e > 0 ? X1 - DF : X0 + DR) + e * D * Math.pow(Math.max(0, 1 - z ** n), 1 / n); l += Math.hypot(z * HW - pz, x - px); pz = z * HW; px = x; L.push([l, x]); } arcs[e] = L; }
    const arc = (e, u) => { const L = arcs[e], n = L.length - 1; if (u >= L[n][0]) return L[n][1] - e * (u - L[n][0]); let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; if (L[m][0] > u) b = m; else a = m; } return L[a][1] + (L[b][1] - L[a][1]) * (u - L[a][0]) / (L[b][0] - L[a][0]); };
    const fine = () => { const X = [], N = 20, M = 60, sv = []; for (let i = 0; i <= N; i++) X.push(X0 + DR - DR * Math.pow(Math.cos(i / N * Math.PI / 2), 2 / NR)); for (let i = 1; i < M; i++) X.push(X0 + DR + (X1 - DF - X0 - DR) * i / M); for (let i = N; i >= 0; i--) X.push(X1 - DF + DF * Math.pow(Math.cos(i / N * Math.PI / 2), 2 / NF)); for (let i = 0; i < 28; i++) sv.push(i / 28); for (let i = 0; i < 9; i++) sv.push(1 + i / 9); for (let i = 0; i <= 16; i++) sv.push(2 + i / 16); const R = sv.length - 1; return sheet((u, v) => { const k = Math.round(v * 2 * R) - R; return Q(X[Math.round(u * (X.length - 1))], sv[R - Math.abs(k)], k < 0 ? -1 : 1); }, X.length - 1, 2 * R, 0, 0, .6); };
    return { Q, S, body, on, quad, under, band, arc, fine };
  }
  const ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, hump = (x, w) => Math.exp(-x * x / w / w);
  // 모서리가 둥근 상자 (거울, 손잡이)
  const pod = (w, h, d, x, y, z, k = .6) => { const g = new T.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v), k); p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2); } g.computeVertexNormals(); return g.translate(x, y, z); };
  // shell 위에 그림을 오려 붙이는 도구. side는 [앞뒤, 높이], face는 [가운데에서 표면을 따라 잰 거리, 높이], top은 [앞뒤, 좌우 비율] 좌표의 다각형을 받는다. 세 번째 값이 1인 점은 곡선을 당기는 점
  function decals(K, wells) {
    const bend = L => { const o = []; L.forEach((p, i) => { if (!p[2]) return o.push(p); const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], A = a[2] ? [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2] : a, B = b[2] ? [(b[0] + p[0]) / 2, (b[1] + p[1]) / 2] : b; if (a[2]) o.push(A); for (let k = 1; k < 7; k++) { const t = k / 7; o.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * p[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * p[1] + t * t * B[1]]); } }); return o; };
    function patch(map, pts, off = .006, h = 0, m = .1) {
      const P = [], N = [], at = (a, b) => { const p = map(a, b), q = map(a + .004, b), r = map(a, b + .004), u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1, s = n[0] * (p[0] - Math.max(-1.6, Math.min(1.6, p[0] * .8))) + n[1] * (p[1] - .75) * .6 + n[2] * p[2] < 0 ? -1 / l : 1 / l; n = n.map(v => v * s); return [p, n]; };
      const L = bend(pts), cache = new Map(), get = q => { const k = q[0].toFixed(5) + ',' + q[1].toFixed(5); if (!cache.has(k)) cache.set(k, at(q[0], q[1])); return cache.get(k); }, up = (q, e) => q[0].map((v, i) => v + q[1][i] * e);
      const tri = (a, b, c) => {
        const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), bc = Math.hypot(b[0] - c[0], b[1] - c[1]), ca = Math.hypot(c[0] - a[0], c[1] - a[1]), M = Math.max(ab, bc, ca), mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (M > m) { if (M === ab) { const q = mid(a, b); tri(a, q, c); tri(q, b, c); } else if (M === bc) { const q = mid(b, c); tri(a, b, q); tri(a, q, c); } else { const q = mid(c, a); tri(a, b, q); tri(q, b, c); } return; }
        let T3 = [get(a), get(b), get(c)]; const [p, q, r] = T3.map(t => up(t, off + h)), u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]), n = T3[0][1]; if ((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0) T3 = [T3[0], T3[2], T3[1]];
        for (const t of T3) { P.push(...up(t, off + h)); N.push(...t[1]); }
      };
      const V = L.map(p => new T.Vector2(p[0], p[1])); for (const f of T.ShapeUtils.triangulateShape(V, [])) tri(L[f[0]], L[f[1]], L[f[2]]);
      if (h) { let A = 0; L.forEach((p, i) => { const q = L[(i + 1) % L.length]; A += p[0] * q[1] - q[0] * p[1]; }); L.forEach((p, i) => {   // 도드라진 조각의 옆벽
        const q = L[(i + 1) % L.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / m)); for (let k = 0; k < n; k++) {
          const a = get([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]), b = get([p[0] + (q[0] - p[0]) * (k + 1) / n, p[1] + (q[1] - p[1]) * (k + 1) / n]), Q4 = [up(a, 0), up(b, 0), up(b, off + h), up(a, off + h)], u = Q4[1].map((v, j) => v - Q4[0][j]), w = a[1]; let o = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...o) || 1;
          const c = map((p[0] + q[0]) / 2 + (q[1] - p[1]) * Math.sign(A) * .05, (p[1] + q[1]) / 2 - (q[0] - p[0]) * Math.sign(A) * .05), e = o[0] * (c[0] - a[0][0]) + o[1] * (c[1] - a[0][1]) + o[2] * (c[2] - a[0][2]) < 0 ? -1 : 1; o = o.map(v => v * e / l);
          for (const j of e > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { P.push(...Q4[j]); N.push(...o); }
        } }); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
    }
    const seam = (map, pts, w, off = .004, h = 0) => { const L = bend(pts), nn = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2]; }); return patch(map, [...L.map((p, i) => [p[0] + nn[i][0], p[1] + nn[i][1]]), ...L.map((p, i) => [p[0] - nn[i][0], p[1] - nn[i][1]]).reverse()], off, h); };
    const S = z => (x, y) => K.Q(x, K.S(x, y), z), F = (e, z = 1) => (u, y) => { const x = K.arc(e, Math.abs(u)); return K.Q(x, K.S(x, y), u * z < 0 ? -1 : 1); }, U = (x, w) => K.Q(x, 2 + (1 - Math.abs(w)) * .999, w < 0 ? -1 : 1);
    const sym = L => [...L, ...L.filter(p => p[0] > 1e-6).map(p => [-p[0], ...p.slice(1)]).reverse()];
    // 바퀴 자리를 뚫은 차체
    const body = () => {
      const g = K.fine(), ix = g.index.array, p = g.attributes.position.array, n = g.attributes.normal.array, P = [], N = [], D = v => { if (Math.abs(v[2]) < .45) return 1; let d = 1; for (const [c, y, R] of wells) d = Math.min(d, (v[1] < y ? Math.abs(v[0] - c) : Math.hypot(v[0] - c, v[1] - y)) - R); return d; };
      for (let i = 0; i < ix.length; i += 3) {
        const t = [0, 1, 2].map(k => { const j = ix[i + k] * 3; return [p[j], p[j + 1], p[j + 2], n[j], n[j + 1], n[j + 2]]; }), d = t.map(D); let o = [];
        if (Math.min(...d) >= 0) o = t; else if (Math.max(...d) > 0) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], e = d[k], f = d[(k + 1) % 3]; if (e >= 0) o.push(a); if (e * f < 0) { const u = e / (e - f); o.push(a.map((v, j) => v + (b[j] - v) * u)); } }
        for (let k = 2; k < o.length; k++) for (const v of [o[0], o[k - 1], o[k]]) { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); }
      }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return q;
    };
    // 바퀴 자리 안쪽 벽: 바퀴를 바라보게 뒤집는다
    const liner = low => { const o = []; for (const [c, y, R] of wells) for (const z of [1, -1]) { const P = [], N = [], L = [[c + R, low]]; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; L.push([c + Math.cos(a) * R, y + Math.sin(a) * R]); } L.push([c - R, low]); const O = L.map(q => S(z)(...q)); for (let i = 0; i < L.length - 1; i++) { const a = O[i], b = O[i + 1], A = [a[0], a[1], z * .5], B = [b[0], b[1], z * .5], n = [c - a[0], y - a[1], 0], l = Math.hypot(...n), f = [a, A, b, b, A, B, a, b, A, b, B, A]; for (const v of f) { P.push(...v); N.push(...n.map(q => q / l)); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.push(g, disc(y - .01, .02, c, y, z * .5, 28), box(R * 2, .3, .02, c, y + .2, z * .5)); } return o; };
    const ring = (c, y, R, w, low) => { const a = [], b = []; for (let i = 0; i <= 22; i++) { const t = i / 22 * Math.PI; a.push([c + Math.cos(t) * (R + w), y + Math.sin(t) * (R + w)]); b.push([c + Math.cos(t) * R, y + Math.sin(t) * R]); } return [[c + R + w, low], ...a, [c - R - w, low], [c - R, low], ...b.reverse(), [c + R, low]]; };
    return { patch, seam, S, F, U, sym, body, liner, ring };
  }
  const oval = (x, y, a, b, n = 28) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * a, y + Math.sin(i / n * 6.2832) * b]);
  // 의전용 미니밴: 전장 약 5,000, 전폭 1,850, 전고 1,955, 축간거리 3,000mm (공개 제원). 상표와 엠블럼은 넣지 않았다
  {
    const b = CARS.van.base / 2, wr = .365, R = .41, HW = .92, d = [], p = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#0d0f12', GL = '#46525c', W1 = '#e9edf0', X0 = -2.5, X1 = 2.43, low = .2;
    const K = shell({ HW, X0, X1, low, DF: .66, DR: .3, NF: 2.9, NR: 3.6, soft: .4, eave: .9, bulge: 1.15,
      top: [[X0, 1.8], [-2.3, 1.875], [-1.6, 1.925], [-.5, 1.95], [.1, 1.935], [.62, 1.82], [1.72, 1.27], [2.0, 1.215], [2.25, 1.15], [X1, 1.075]],
      belt: [[X0, 1.31], [-.1, 1.275], [1, 1.235], [1.6, 1.2], [2, 1.15], [X1, 1.04]], roof: [[X0, .69], [-1, .725], [.1, .71], [.6, .7], [1.7, .8], [X1, .8]],
      lean: (x, y) => x < -1.9 ? Math.max(0, y - 1.25) * .3 * Math.min(1, (-1.9 - x) / .5) : x > 2 ? -Math.max(0, y - .6) * .13 * Math.min(1, (x - 2) / .3) : 0,
      mod: (x, y, a) => {
        const f = ss(1.8, 2.25, x), k = ss(.42, .8, a) * (1 - ss(.3, .85, y)), m = ss(-1.3, -.8, x) * (1 - ss(.6, 1.05, x)); let X = x + f * (.085 * k + .035 * (1 - ss(.22, .33, y)) + .02 * ss(.99, 1.045, y) * (1 - ss(1.08, 1.12, y))), A = a, Y = y;
        if (a > .3) { A += f * .025 * k - m * .04 * hump(y - .72, .17) + m * .016 * (1 - ss(.3, .46, y)) + .013 * hump(y - 1.13, .06) * (x < 1.6 ? 1 : 0); for (const c of [b, -b]) if (y < 1) A += .016 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R, .06); }
        const r = ss(-2.2, -2.42, x) || (x < -2.42 ? 1 : 0); X -= r * .04 * (1 - ss(.6, .66, y)); if (x > 1.75 && y > 1.03) Y += .012 * hump(a - .56 - (2.4 - x) * .12, .05); return [X, Y, A];
      } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D;
    p.push([D.body(), '#fff']); for (const g of D.liner(low)) d.push([g, '#08090a']); d.push([box(1.9, .06, 1.5, 0, .215, 0), '#111316'], [box(4.6, .06, .9, 0, .23, 0), '#111316']);
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off, h) => d.push([patch(Sd, L, off, h), c]), Q = (L, off = .012) => G.push([patch(Sd, L, off), GL]);
      // 창: 앞은 기둥 뒤 삼각창과 앞문, 뒤는 뒤끝까지 이어지는 검은 띠
      P([[1.53, 1.255], [1.02, 1.525], [.52, 1.735, 1], [.0, 1.815], [-.7, 1.845], [-2.2, 1.81], [-2.5, 1.76], [-2.5, 1.325], [-.1, 1.322], [.02, 1.28]], BK, .006);
      Q([[1.42, 1.275], [1, 1.5], [.68, 1.635], [.8, 1.29]]); Q([[.72, 1.292], [.6, 1.665], [.42, 1.728, 1], [.07, 1.785], [.07, 1.315]]); Q([[-.15, 1.352], [-.15, 1.81], [-.7, 1.822], [-1.14, 1.812], [-1.2, 1.352]]); Q([[-1.29, 1.352], [-1.23, 1.808], [-2.12, 1.775], [-2.3, 1.75], [-2.37, 1.352]]);
      C1.push([seam(Sd, [[-2.5, 1.328], [-.12, 1.328]], .017, .014), W1], [patch(Sd, [[-.2, 1.336], [-.02, 1.336], [.1, 1.278], [.04, 1.262], [-.09, 1.312]], .016), W1], [seam(Sd, [[.05, 1.27], [1.55, 1.246]], .016, .014), W1]);
      C1.push([patch(Sd, [[.88, .27], [-.96, .285], [-.98, .345], [-.86, .318], [.88, .292]], .008, .006), W1]);
      // 문틈
      const J = '#121417', w = .009; d.push([seam(Sd, [[1.02, 1.24], [1.035, .9], [1.0, .38], [.96, .3]], w), J], [seam(Sd, [[-.06, 1.31], [-.05, .3]], w), J], [seam(Sd, [[-1.33, 1.32], [-1.33, 1.02], [-1.29, .9, 1], [-1.06, .55], [-1.0, .32]], w), J], [seam(Sd, [[1.0, .315], [-.98, .315]], .006), J], [seam(Sd, [[-2.44, .63], [-1.96, .63]], .006), J]);
      if (z < 0) d.push([seam(Sd, [[-1.62, 1.1], [-1.82, 1.1], [-1.82, .93], [-1.62, .93], [-1.62, 1.1]], .006), J]);
      for (const x of [.14, -.27]) { P(oval(x, 1.13, .1, .038, 18), '#30343a', .005); C1.push([pod(.22, .04, .05, x, 1.134, z * (HW + .008)), W1]); }
      // 거울: 차체색 위쪽과 검은 아래쪽
      p.push([pod(.17, .17, .27, .84, 1.4, z * 1.07, .72), '#fff']); d.push([pod(.175, .07, .272, .842, 1.335, z * 1.07, .7), '#15171a'], [box(.09, .1, .12, .86, 1.29, z * .945), '#15171a'], [pod(.02, .13, .22, .76, 1.4, z * 1.07, .5), '#39434c']);
    }
    // 앞유리, 와이퍼, 뒷유리
    G.push([patch(U, [[1.71, -.97], [1.76, 0, 1], [1.71, .97], [1.1, .965], [.6, .95], [.52, 0, 1], [.6, -.95], [1.1, -.965]], .008, 0, .09), '#2c363f']); d.push([patch(U, [[1.8, -.9], [1.83, 0, 1], [1.8, .9], [1.71, .97], [1.76, 0, 1], [1.71, -.97]], .009), BK], [seam(U, [[1.72, -.1], [1.6, .7]], .016, .02), BK], [seam(U, [[1.72, -.75], [1.63, .02]], .016, .02), BK]);
    d.push([patch(F(-1), sym([[0, 1.322], [1.15, 1.322], [1.15, 1.77], [0, 1.77]]), .008), BK]); G.push([patch(F(-1), sym([[0, 1.36], [.84, 1.36], [.76, 1.73], [0, 1.745]]), .014), '#2c363f']);
    p.push([side([[-1.9, 1.895], [-2.25, 1.893], [-2.49, 1.862], [-2.5, 1.838], [-2.3, 1.84], [-2.0, 1.8]], 1.36, .014), '#fff']); d.push([box(.02, .016, .42, -2.5, 1.826, 0), '#7d1420'], [new T.ConeGeometry(.06, .11, 4).scale(1.9, 1, .4).translate(-1.75, 1.97, 0), '#e4e7ea']);
    // 앞: 방패 모양 그릴에 어긋나게 쌓은 은색 조각, 옆으로 날카롭게 빠지는 등, 송곳니처럼 튀어나온 범퍼
    const f = F(1), GH = [[0, 1.02], [.5, 1.028], [.72, 1.0], [.8, .88], [.785, .72], [.73, .48], [.66, .35, 1], [.5, .295], [0, .285]], gw = y => y > .88 ? .8 - (y - .88) * .6 : y > .72 ? .785 + (y - .72) * .09 : y > .48 ? .73 + (y - .48) * .23 : .52 + (y - .3) * 1.16;
    d.push([patch(f, sym(GH), .008), BK]);
    for (let r = 0; r < 8; r++) {
      const y0 = .335 + r * .088, bow = u => y0 + .022 * (u / .7) ** 2, g = gw(y0) - .02; d.push([seam(f, Array.from({ length: 13 }, (_, i) => { const u = (i / 6 - 1) * g; return [u, bow(u) - .02]; }), .007, .012), '#30353b']);
      for (let i = -5; i <= 5; i++) { const u = (i + (r % 2) * .5) * .158, k = Math.sign(u) * .012; if (Math.abs(u) + .055 > g || r > 5 && Math.abs(u) < .12) continue; const a = u - .056, c = u + .056; C1.push([patch(f, [[a, bow(a) + .002], [c, bow(c) + .002], [c + k, bow(c) + .02], [a + k, bow(a) + .02]], .02), r > 5 ? '#aeb4ba' : W1]); d.push([seam(f, [[c + .011, bow(c) - .018], [c + .023 + k, bow(c) + .064]], .006, .013), '#4b525a'], [patch(f, [[a, bow(a) - .014], [c, bow(c) - .014], [c, bow(c) + .001], [a, bow(a) + .001]], .014), '#23282e']); }
    }
    C1.push([seam(f, [...oval(0, .955, .092, .06), [.092, .955]], .016, .02, .012), W1]);
    const nose = K.Q(X1, .99, 1)[0];
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z), pf = (L, c, off = .014, h = 0) => d.push([patch(f, L, off, h), c]);
      pf([[.5, 1.03], [.95, 1.075], [1.36, 1.14], [1.33, 1.1], [1.14, .985, 1], [.8, .86], [.66, .86]], BK, .009);
      G.push([patch(f, [[.6, 1.022], [.95, 1.062], [1.33, 1.126], [1.26, 1.05], [1.02, .975], [.74, .935], [.68, .965]], .013), '#a3adb5']);
      front.push([patch(f, [[.61, 1.022], [.95, 1.062], [1.32, 1.124], [1.295, 1.098], [.95, 1.038], [.65, .998]], .018), '#fff']); for (const u of [.8, .92, 1.04]) front.push([patch(f, [[u, .965 + (u - .8) * .16], [u + .08, .976 + (u - .8) * .17], [u + .098, 1.012 + (u - .8) * .17], [u + .018, 1.001 + (u - .8) * .16]], .018), '#fff']);
      for (const [a, y] of [[.84, .885], [.99, .93], [1.12, .985]]) { C1.push([patch(f, [[a, y], [a + .115, y + .032], [a + .125, y + .046], [a + .01, y + .014]], .016), W1]); }
      for (const [a, y] of [[.76, .93], [.9, .968]]) C1.push([patch(f, [[a, y - .012], [a + .1, y + .012], [a + .11, y + .022], [a + .01, y - .002]], .016), '#9aa1a8']);
      pf([[.87, .68], [1.02, .575], [1.12, .31], [1.09, .29], [1.0, .34]], BK, .01); C1.push([patch(f, [[.85, .705], [.905, .7], [1.05, .58], [1.145, .31], [1.105, .295], [1.01, .565], [.875, .665]], .012, .014), W1]); front.push([patch(f, [[1.0, .47], [1.045, .46], [1.05, .43], [1.005, .435]], .016), '#fff']);
      bl[i].push([patch(f, [[.7, 1.004], [.95, 1.031], [1.27, 1.082], [1.262, 1.07], [.95, 1.021], [.72, .994]], .02), '#fff'], [box(.02, .02, .14, .926, 1.4, z * 1.09), '#fff'], [patch(r, [[.62, 1.15], [1.0, 1.19], [1.0, 1.205], [.62, 1.165]], .024), '#fff']);
      // 뒤: 옆으로 길게 파고드는 붉은 등
      G.push([patch(r, [[.36, 1.235], [.7, 1.27], [1.02, 1.302], [1.52, 1.312], [1.2, 1.2], [1.05, 1.13, 1], [.62, 1.09], [.5, 1.14]], .016), '#7c1220']);
      for (let k = 0; k < 3; k++) rear.push([patch(r, [[.47 + k * .05, 1.215 - k * .042], [.8, 1.25 - k * .045], [1.2 - k * .05, 1.285 - k * .048], [1.2 - k * .06, 1.268 - k * .048], [.8, 1.23 - k * .045], [.48 + k * .05, 1.2 - k * .042]], .021), '#fff']);
      rear.push([patch(r, [[.96, .6], [1.0, .6], [1.02, .42], [.985, .4]], .012), '#fff']); d.push([patch(r, [[.945, .615], [1.012, .615], [1.035, .41], [.975, .385]], .008), '#1a1c20']);
      d.push([seam(r, [[.86, 1.12], [.84, .75], [.8, .66], [0, .655]], .008), '#121417']);
    });
    // 뒤 가운데의 검은 판은 번호판 쪽으로 V자로 내려온다
    d.push([patch(F(-1), sym([[0, 1.262], [.5, 1.275], [1.0, 1.31], [1.02, 1.12], [.62, 1.07], [.44, .955], [.37, .9], [0, .9]]), .01), BK]); C1.push([seam(F(-1), [[-1.55, 1.322], [-1, 1.315], [-.5, 1.286], [0, 1.272, 1], [.5, 1.286], [1, 1.315], [1.55, 1.322]], .016, .02), W1], [seam(F(-1), [...oval(0, 1.21, .075, .045), [.075, 1.21]], .013, .02, .008), W1]);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .23, x, wr, z * (HW - .13), 24), '#17191c'], [disc(wr * .74, .24, x, wr, z * (HW - .13), 24), '#8f959b']);
    geo.van = { paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge(C1), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...C1, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .06, b, tail: [-2.35, 1.7], fan: true, plate: [[F(1)(0, .52)[0] + .03, .5, .52, .11], [F(-1)(0, 1)[0] - .02, 1.0, .52, .11]] };
  }
  // 볼록한 구역(평면 [a, b, c, d]마다 ax + by + cz + d ≥ 0이 안쪽)으로 도형을 오려 안과 밖으로 나눈다
  function carve(parts, planes) {
    const In = [], Out = [], put = (o, L) => { for (let i = 2; i < L.length; i++) for (const v of [L[0], L[i - 1], L[i]]) { o.P.push(v[0], v[1], v[2]); o.N.push(v[3], v[4], v[5]); } }, D = (v, q) => v[0] * q[0] + v[1] * q[1] + v[2] * q[2] + q[3];
    const clip = (L, q, s) => { const o = []; L.forEach((a, i) => { const b = L[(i + 1) % L.length], e = D(a, q) * s, f = D(b, q) * s; if (e >= 0) o.push(a); if (e * f < 0) o.push(a.map((x, j) => x + (b[j] - x) * e / (e - f))); }); return o; };
    for (const [g0, c] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, n = g.attributes.normal.array, a = { P: [], N: [] }, b = { P: [], N: [] };
      for (let i = 0; i < p.length; i += 9) { let L = [0, 3, 6].map(k => [p[i + k], p[i + k + 1], p[i + k + 2], n[i + k], n[i + k + 1], n[i + k + 2]]); const W = L; if (planes.some(q => L.every(v => D(v, q) <= 0))) { put(b, W); continue; } for (const q of planes) { if (L.length < 3) break; put(b, clip(L, q, -1)); L = clip(L, q, 1); } put(a, L); }
      for (const [o, T0] of [[a, In], [b, Out]]) if (o.P.length) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(o.P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(o.N, 3)); T0.push([q, c]); }
    }
    return [In, Out];
  }
  // 겉판 안쪽에 덧댄 안감: 뒤집어서 안에서만 보인다
  function lining(g0, off) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, n = g.attributes.normal.array, P = [], N = [];
    for (let i = 0; i < p.length; i += 9) for (const k of [0, 6, 3]) { P.push(p[i + k] - n[i + k] * off, p[i + k + 1] - n[i + k + 1] * off, p[i + k + 2] - n[i + k + 2] * off); N.push(-n[i + k], -n[i + k + 1], -n[i + k + 2]); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return q;
  }
  // 문틀: 점들을 따라 dir 쪽으로 꺾어 들어간 띠. 양쪽에서 보인다
  function jamb(pts, dir) {
    const P = [], N = [], v = a => new T.Vector3(...a); for (let i = 0; i < pts.length - 1; i++) { const a = v(pts[i]), b = v(pts[i + 1]), e = v(dir), c = b.clone().add(e), d = a.clone().add(e), n = b.clone().sub(a).cross(e).normalize(); for (const [L, s] of [[[a, b, c, a, c, d], 1], [[a, c, b, a, d, c], -1]]) for (const q of L) { P.push(q.x, q.y, q.z); N.push(n.x * s, n.y * s, n.z * s); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
  }
  const dense = (L, m = .06) => L.flatMap((a, i) => { const b = L[(i + 1) % L.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / m)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }).concat([L[0]]);
  // 하얀 패밀리밴: 사용자가 찍은 모형 사진의 비율. 전장 5,155, 전폭 1,995, 축간거리 3,090mm는 공개 제원. 상표와 엠블럼은 넣지 않았다. 앞문, 미닫이문, 트렁크, 선루프 두 장이 열린다
  {
    const b = CARS.carni.base / 2, wr = .37, R = .418, HW = .985, p = [], d = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#0e1013', GL = '#3d4852', W1 = '#e6eaed', X0 = -2.6, X1 = 2.5, low = .2, TRIM = '#a59d90', JB = '#c9cbcb';
    const K = shell({ HW, X0, X1, low, DF: .74, DR: .3, NF: 2.7, NR: 3.6, soft: .4, eave: .9, bulge: 1.15,
      top: [[X0, 1.56], [-2.45, 1.625], [-2.1, 1.675], [-1.4, 1.715], [-.6, 1.735], [.05, 1.725], [.42, 1.67], [1.5, 1.165], [1.75, 1.125], [2.1, 1.095], [2.32, 1.05], [X1, .985]],
      belt: [[X0, 1.16], [-1.2, 1.12], [.8, 1.08], [1.5, 1.06], [2, 1.02], [X1, .94]], roof: [[X0, .69], [-1.2, .735], [.1, .72], [.6, .72], [1.5, .84], [X1, .84]],
      lean: (x, y) => x < -1.9 ? Math.max(0, y - 1.17) * .5 * Math.min(1, (-1.9 - x) / .5) : x > 2 ? -Math.max(0, y - .62) * .16 * Math.min(1, (x - 2) / .3) : 0,
      mod: (x, y, a) => {
        const f = ss(1.95, 2.35, x), k = ss(.42, .8, a) * (1 - ss(.3, .8, y)), m = ss(-1.3, -.8, x) * (1 - ss(.6, 1.05, x)); let X = x + f * (.05 * k + .03 * (1 - ss(.24, .36, y)) + .02 * hump(y - .6, .06)), A = a, Y = y;
        if (a > .3) { A += -m * .03 * hump(y - .62, .2) + m * .014 * (1 - ss(.3, .46, y)) + .012 * hump(y - 1.03, .07) * (x < 1.9 ? 1 : 0); for (const c of [b, -b]) if (y < 1) A += .016 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R, .07); }
        const r = ss(-2.3, -2.52, x); X -= r * (.045 * (1 - ss(.5, .56, y)) + .02 * hump(y - 1.0, .1)); if (x > 1.6 && y > .95) Y += .013 * hump(a - .4 - (2.5 - x) * .06, .045); return [X, Y, A];
      } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D, body = [[D.body(), '#fff']];
    D.liner(low).forEach((g, i) => { d.push([g, '#08090a']); if (i % 3 === 0) d.push([lining(g, .012), '#6f6a62']); });
    for (const x of [b, -b]) for (const z of [1, -1]) d.push([disc(R + .012, .02, x, wr, z * .484, 28), '#1d1c1b'], [box(R * 2 + .02, .2, .02, x, .28, z * .484), '#1d1c1b']);
    // 옆면
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off, h) => d.push([patch(Sd, L, off, h), c]), Q = (L, off = .012) => G.push([patch(Sd, L, off), GL]), J = '#15181b';
      P([[1.42, 1.112], [1.0, 1.31], [.62, 1.49], [.42, 1.565, 1], [.1, 1.592], [-.6, 1.6], [-1.7, 1.582], [-2.6, 1.5], [-2.6, 1.205], [-1.4, 1.165], [-.2, 1.13], [1.0, 1.108]], BK, .006);
      Q([[.98, 1.145], [.62, 1.42], [.36, 1.535, 1], [.1, 1.562], [-.12, 1.566], [-.12, 1.155]]); Q([[-.29, 1.16], [-.29, 1.572], [-1.24, 1.568], [-1.34, 1.185]]); Q([[-1.8, 1.215], [-1.62, 1.545], [-2.2, 1.505], [-2.34, 1.48], [-2.42, 1.235]]);
      C1.push([patch(Sd, [[-1.52, 1.17], [-1.4, 1.588], [-1.6, 1.585], [-1.82, 1.195], [-2.6, 1.225], [-2.6, 1.198]], .016, .004), '#c3c8cc'], [seam(Sd, [[1.3, 1.1], [.6, 1.106], [-.2, 1.124], [-1.55, 1.166]], .013, .012), '#b9bfc4']);
      P([[1.12, low], [1.1, .285], [-1.1, .285], [-1.12, low]], '#17191c', .005, .006); P([[2.0, low], [1.985, .33], [2.5, .4], [2.5, low]], '#17191c', .004); P([[-2.0, low], [-1.985, .33], [-2.6, .47], [-2.6, low]], '#17191c', .004);
      d.push([seam(Sd, [[1.5, 1.05], [1.75, .97], [2.08, .82, 1], [2.14, .66]], .006), J], [seam(Sd, [[-1.62, 1.09], [-2.55, 1.06]], .007), '#a9aeb2'], [seam(Sd, [[-2.03, .5], [-2.3, .62], [-2.5, .82]], .006), J], [seam(Sd, [[-1.57, 1.04], [-2.3, 1.02]], .006), J]);
      if (z < 0) d.push([seam(Sd, [[-1.66, .985], [-1.84, .985], [-1.85, .97], [-1.85, .85], [-1.83, .835], [-1.67, .835], [-1.65, .85], [-1.65, .97], [-1.66, .985]], .006), J]);
      for (const x of [.04, -.44]) P(oval(x, .985, .1, .036, 18), '#9fa4a8', .004);
      C1.push([seam(Object.assign((x, w) => U(x, w * z), {}), [[.18, .86], [-.2, .845], [-1.6, .845], [-2.12, .87]], .024, .012, .026), '#c9ced2']);
    }
    // 앞유리와 와이퍼, 지붕 골, 안테나
    G.push([patch(U, [[1.5, -.97], [1.58, 0, 1], [1.5, .97], [.95, .965], [.46, .95], [.4, 0, 1], [.46, -.95], [.95, -.965]], .008, 0, .09), '#2b343c']); d.push([patch(U, [[1.6, -.93], [1.68, 0, 1], [1.6, .93], [1.5, .97], [1.58, 0, 1], [1.5, -.97]], .009), BK], [seam(U, [[1.55, -.1], [1.42, .66]], .016, .02), BK], [seam(U, [[1.55, -.75], [1.45, .0]], .016, .02), BK]);
    for (const w of [-.5, -.25, 0, .25, .5]) d.push([seam(U, [[-1.46, w], [-2.0, w]], .008, .003), '#cfd2d4']); d.push([new T.ConeGeometry(.06, .11, 4).scale(1.9, 1, .4).translate(-2.13, 1.71, 0), '#eceeef']);
    // 앞: 은색 테를 두른 넓은 그릴, 그릴 위 끝에서 이어지는 등, 검은 아래 범퍼와 은색 받침
    const f0 = F(1), r0 = F(-1), GR = [[0, .915], [.44, .925], [.56, .9], [.53, .79], [.42, .665], [.36, .645], [0, .64]], gw = y => y > .79 ? .53 + (y - .79) * .2 : .4 + (y - .65) * .92;
    d.push([patch(f0, sym(GR), .008), BK]); for (let r = 0; r < 7; r++) { const y = .672 + r * .036, g = gw(y) - .03; for (let i = -14; i <= 14; i++) { const u = (i + (r % 2) * .5) * .036; if (Math.abs(u) > g) continue; d.push([patch(f0, [[u - .004, y - .016], [u + .01, y - .012], [u + .004, y + .016], [u - .01, y + .012]], .013), r % 2 ? '#4a5057' : '#383d43']); } }
    C1.push([seam(f0, [[-.6, .912], [-.565, .79], [-.44, .648], [-.36, .626], [.36, .626], [.44, .648], [.565, .79], [.6, .912]], .026, .014, .014), W1], [seam(f0, [[-.95, .985], [-.5, .944], [0, .934, 1], [.5, .944], [.95, .985]], .012, .012, .006), W1]);
    d.push([patch(f0, sym([[0, .46], [.62, .46], [.84, .41], [1.05, .54], [1.1, .5], [1.06, .3], [1.0, low], [0, low]]), .008, .01), '#15171a']); for (const y of [.36, .4, .435]) d.push([seam(f0, [[-.62, y], [.62, y]], .009, .022), '#3a4046']);
    C1.push([seam(f0, [[-1.07, .53], [-.86, .385], [-.62, .33], [.62, .33], [.86, .385], [1.07, .53]], .022, .022, .01), W1], [patch(f0, sym([[0, .285], [.5, .285], [.58, .25], [.5, .225], [0, .225]]), .022, .01), '#b9bfc4']);
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z);
      d.push([patch(f, [[.56, .925], [.95, .968], [1.34, 1.03], [1.36, .985], [1.22, .885], [1.0, .84], [.62, .825]], .009), BK]); G.push([patch(f, [[.6, .912], [.95, .952], [1.3, 1.006], [1.3, .98], [1.19, .9], [.99, .858], [.65, .842]], .013), '#98a3ab']);
      front.push([patch(f, [[.6, .914], [.95, .954], [1.31, 1.012], [1.3, .985], [.95, .93], [.62, .892]], .018), '#fff'], [patch(f, [[1.27, .985], [1.3, .985], [1.2, .894], [1.0, .85], [.8, .84], [.8, .856], [.98, .868], [1.17, .91]], .018), '#fff']); for (const u of [.7, .83, .96, 1.08]) front.push([patch(f, [[u, .872 + (u - .7) * .08], [u + .075, .878 + (u - .7) * .08], [u + .085, .902 + (u - .7) * .1], [u + .01, .896 + (u - .7) * .1]], .018), '#fff']);
      front.push([patch(f, [[.86, .335], [1.0, .4], [1.0, .378], [.87, .315]], .024), '#fff']); bl[i].push([patch(f, [[.66, .9], [.95, .934], [1.27, .986], [1.268, .975], [.95, .923], [.66, .889]], .022), '#fff'], [patch(r, [[.86, 1.11], [1.14, 1.125], [1.14, 1.112], [.86, 1.096]], .028), '#fff']);
      G.push([patch(r, [[0, 1.075], [.6, 1.075], [.9, 1.065], [1.12, 1.055], [1.32, 1.17], [1.3, 1.19], [.9, 1.175], [0, 1.165]], .014), '#7a0f1b']); rear.push([patch(r, [[0, 1.15], [.7, 1.152], [1.0, 1.16], [1.24, 1.176], [1.23, 1.163], [1.0, 1.146], [.7, 1.138], [0, 1.136]], .02), '#fff'], [patch(r, [[.0, 1.1], [.6, 1.1], [.84, 1.094], [.84, 1.082], [.6, 1.086], [0, 1.086]], .02), '#fff']);
      rear.push([patch(r, [[.86, .43], [1.02, .44], [1.02, .418], [.86, .41]], .022), '#fff']); C1.push([patch(r, [[.5, .38], [.78, .385], [.76, .35], [.5, .345]], .024), W1]);
    });
    // 뒤: 검은 유리, 은색 줄, 검은 범퍼
    d.push([patch(r0, sym([[0, 1.215], [1.3, 1.215], [1.3, 1.5], [0, 1.545]]), .008), BK]); G.push([patch(r0, sym([[0, 1.245], [.8, 1.245], [.72, 1.5], [0, 1.525]]), .014), '#2b343c']); C1.push([seam(r0, [[-1.3, 1.205], [-.8, 1.198], [0, 1.192, 1], [.8, 1.198], [1.3, 1.205]], .018, .018), W1]);
    d.push([seam(r0, [[-.33, 1.25], [.05, 1.3]], .014, .024), BK], [patch(r0, sym([[0, .78], [.2, .78], [.225, .755], [.2, .73], [0, .73]]), .007), '#c5c9cc'], [patch(r0, sym([[0, .765], [.13, .765], [.13, .745], [0, .745]]), .012), '#5d6368'], [patch(r0, sym([[0, .475], [.75, .475], [1.0, .455], [1.28, .4], [1.28, low], [0, low]]), .01, .008), '#17191c']); C1.push([patch(r0, sym([[0, .29], [.7, .29], [.82, .33], [.86, .31], [.72, .245], [0, .24]]), .022, .01), '#c5cacd']);

    const GAP = '#565b60';
    // 열리는 조각을 오려 낸다. 층: body 차체, p 차체색 장식, d 어두운 부품, G 유리, C 은색, r 뒤등
    const L = { body, p, d, G, C: C1, r: rear }, take = planes => { const o = {}; for (const k in L) { const [a, c] = carve(L[k], planes); o[k] = a; L[k] = c; } for (const [g] of o.body) o.d.push([lining(g, .03), TRIM]); return o; };
    const edge = (P, z) => P.map((a, i) => { const c = P[(i + 1) % P.length], q = [c[1] - a[1], a[0] - c[0]], s = P.reduce((t, e) => t + (e[0] - a[0]) * q[0] + (e[1] - a[1]) * q[1], 0) < 0 ? -1 : 1; return [q[0] * s, q[1] * s, 0, -(a[0] * q[0] + a[1] * q[1]) * s]; }).concat(z ? [[0, 0, z, -.6]] : []);
    const lids = [], pack = (o, q) => lids.push({ ...q, paint: merge([...o.body, ...o.p]), detail: merge(o.d), glass: o.G.length ? merge(o.G) : 0, chrome: o.C.length ? merge(o.C) : 0, rear: o.r.length ? merge(o.r) : 0 }), e = (k, a = 0, c = 1) => ss(a, c, k), jam = [];
    const FD = [[-.2, .335], [1.0, .335], [1.03, 1.12], [.98, 1.295], [.42, 1.572], [-.2, 1.605]], SDR = [[-.205, .335], [-.93, .335], [-1.48, .93], [-1.53, 1.06], [-1.41, 1.6], [-.205, 1.605]];
    for (const z of [1, -1]) {
      const Pi = []; for (let i = 0; i <= 14; i++) { const q = S(z)(-.26, .33 + i * .09); Pi.push([q[0], q[1], q[2] - z * .06]); } jam.push([jamb(Pi, [.12, 0, 0]), JB]);
      const Sd = S(z), ring = P => dense(P).map(q => Sd(...q)), inn = [0, 0, -z * .05];
      for (const P of [FD, SDR]) L.d.push(...P.map((a, i) => [seam(Sd, [a, P[(i + 1) % P.length]], .014, .0075), GAP]));
      for (const P of [FD, SDR]) { const o = take(edge(P, z)), J = ring(P); jam.push([jamb(J, [0, 0, -z * .09]), JB]); o.d.push([jamb(J, inn), JB]);
        if (P === FD) {
          o.p.push([pod(.17, .15, .25, .93, 1.2, z * 1.09, .72), '#fff'], [pod(.21, .036, .045, .04, .99, z * (HW + .008)), '#fff']); o.d.push([box(.09, .07, .14, .95, 1.125, z * .985), '#15171a'], [pod(.02, .12, .2, .85, 1.2, z * 1.09, .5), '#39434c'], [box(.7, .16, .05, .3, .86, z * .885), '#3a3632'], [box(.5, .05, .09, .25, .96, z * .87), '#8a6a4a']);
          pack(o, { n: 'door', axis: 'y', pivot: [1.0, 0, z * .95], pose: k => ({ r: z * 1.08 * e(k) }) });
        } else { o.p.push([pod(.21, .036, .045, -.44, .99, z * (HW + .008)), '#fff']); o.d.push([box(.8, .16, .05, -.75, .86, z * .885), '#3a3632']); pack(o, { n: 'door', pose: k => ({ m: [-1.0 * e(k, .16, 1), 0, z * .125 * e(k, 0, .3)] }) }); }
      }
    }
    // 트렁크: 지붕 끝의 경첩을 축으로 위로 열린다
    {
      const ZG = .8, YG = .53, XG = -2.29; for (const s of [1, -1]) { const Y = []; for (let i = 0; i <= 12; i++) { const y = YG + .97 * i / 12; let u = .6; while (u < 1.1 && Math.abs(r0(u, y)[2]) < ZG) u += .004; Y.push([s * u, y]); } L.d.push([seam(r0, Y, .012, .0165), GAP]); } L.d.push([seam(r0, [[-.84, YG], [.84, YG]], .012, .0075), GAP]);
      const o = take([[-1, 0, 0, XG], [0, 1, 0, -YG], [0, 0, 1, ZG], [0, 0, -1, ZG]]), uAt = y => { let u = .6; while (u < 1.1 && Math.abs(r0(u, y)[2]) < ZG) u += .004; return u; }, side1 = []; for (let i = 0; i <= 18; i++) { const y = YG + (1.5 - YG) * i / 18, u = uAt(y); side1.push(r0(u, y)); }
      const foot = []; for (let i = 0; i <= 20; i++) foot.push(r0(-uAt(YG) + 2 * uAt(YG) * i / 20, YG)); const m = side1.map(q => [q[0], q[1], -q[2]]);
      for (const [A, t] of [[side1, .1], [m, .1], [foot, .1]]) { jam.push([jamb(A, [t, 0, 0]), JB]); o.d.push([jamb(A, [.045, 0, 0]), JB]); }
      o.p.push([side([[-2.27, 1.655], [-2.46, 1.622], [-2.565, 1.59], [-2.57, 1.568], [-2.4, 1.49], [-2.25, 1.52]], 1.3, .012), '#fff']); o.r.push([box(.02, .014, .42, -2.573, 1.579, 0), '#fff']); o.d.push([box(.03, .3, .9, -2.5, .85, 0), '#6b655c']);
      pack(o, { n: 'gate', axis: 'z', pivot: [-2.24, 1.68, 0], plate: [F(-1)(0, 1)[0] - .03, .985, .52, .11], pose: k => ({ r: -1.3 * e(k) }) });
    }
    // 선루프 두 장: 살짝 들린 뒤 뒤로 미끄러진다
    for (const [x0, x1, mv] of [[-.26, .34, -.56], [-1.3, -.6, -.68]]) {
      const w = .62, o = take([[1, 0, 0, -x0], [-1, 0, 0, x1], [0, 1, 0, -1.55], [0, 0, 1, U(0, w)[2]], [0, 0, -1, U(0, w)[2]]]); o.body = []; const P = [[x1, -w], [x1, w], [x0, w], [x0, -w]], J = dense(P).map(q => U(...q)); jam.push([jamb(J, [0, -.07, 0]), '#2a2d31']);
      const g = patch(U, P, .004, 0, .08); o.G = [[g, '#15191d']]; o.d = [[lining(g, .02), '#24282c'], [jamb(J, [0, -.02, 0]), '#24282c']]; o.C = []; o.p = [[box(.001, .001, .001, x0 + .1, 1.6, 0), '#fff']]; lids.push({ n: 'sun', glass: merge(o.G), detail: merge(o.d), pose: k => ({ m: [mv * e(k, .15, 1), .045 * e(k, 0, .22), 0] }) });
    }
    for (const [g] of L.body) L.d.push([lining(g, .03), TRIM]); L.d.push(...jam);
    // 실내: 바닥, 계기판, 핸들, 세 줄 의자, 짐칸의 가방
    const H = [], CU = '#a8835a', CD = '#7d5f40', FL = '#4b4640', seat = (x, z, w) => H.push([box(.42, .2, w * .7, x, .5, z), '#24272b'], [pod(.54, .19, w, x + .02, .66, z, .45), CU], [pod(.15, .66, w, 0, .3, 0, .45).rotateZ(.2).translate(x - .24, .68, z), CU], [pod(.1, .52, w * .56, .035, .3, 0, .4).rotateZ(.2).translate(x - .23, .68, z), CD], [pod(.1, .17, .27, x - .4, 1.29, z, .55), CU]);
    H.push([box(3.36, .1, 1.72, -.55, .29, 0), FL], [box(.95, .1, .98, -1.55, .345, 0), FL], [box(.62, .1, 1.62, -2.27, .39, 0), FL], [box(.05, .82, 1.8, 1.24, .62, 0), '#26292d'], [box(.42, .22, 1.74, 1.06, .96, 0), '#2c2f34'], [box(.02, .05, 1.6, .845, .97, 0), CU], [box(.03, .14, .74, .85, 1.1, -.12), '#0c0f13'], [box(1.0, .3, .26, .45, .5, 0), '#2c2f34'], [box(.6, .02, .2, .42, .66, 0), '#8f9499']);
    H.push([new T.TorusGeometry(.18, .017, 8, 28).rotateY(Math.PI / 2).rotateZ(.38).translate(.7, .98, -.42), '#17191c'], [box(.2, .04, .05, .8, .95, -.42), '#17191c'], [pod(.03, .12, .13, .7, .98, -.42), '#17191c']);
    for (const x of [.32, -.62]) for (const z of [.43, -.43]) seat(x, z, .52); seat(-1.5, .27, .5); seat(-1.5, -.27, .5);
    H.push([pod(.24, .5, .4, -2.18, .69, -.24, .25), '#2f6fae'], [pod(.2, .36, .34, -2.17, .62, .26, .25), '#c8553a'], [box(.02, .03, .16, -2.18, .955, -.24), '#22262b']);
    d.length = 0; d.push(...L.d, ...H, [box(4.6, .06, .9, 0, .22, 0), '#111316'], [box(2.1, .06, 1.6, 0, .215, 0), '#111316']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .23, x, wr, z * (HW - .13), 24), '#17191c'], [disc(wr * .74, .24, x, wr, z * (HW - .13), 24), '#b9bfc5']);
    geo.carni = { lids, wing: true, paint: merge([...L.body, ...L.p]), detail: merge(d), glass: merge(L.G), chrome: merge(L.C), blink: bl.map(merge), front: merge(front), rear: merge(L.r), still: merge([...d, ...L.G, ...L.C, ...front, ...wheels]), wr, hw: HW - .05, b, tail: [-2.4, 1.6], twin: true, plate: [[F(1)(0, .53)[0] + .035, .54, .52, .11]] };
  }
  /*GRAND*/
  // 은하 그랜드밴: 2018년 공식 카탈로그의 옆, 앞, 뒤 사진에 자를 대고 잰 자리. 전장 5,150, 전폭 1,920, 전고 1,925, 축간거리 3,200mm (공개 제원). 상표와 엠블럼은 넣지 않았다. 앞문, 양쪽 미닫이문, 뒷문이 열린다
  {
    const b = CARS.grand.base / 2, wr = .35, R = .415, HW = .955, p = [], d = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#0d0f11', GL = '#39444d', W1 = '#e6eaed', SV = '#85898c', X0 = -2.6, X1 = 2.5, low = .215, CLAD = .505, TRIM = '#8f8a84', JB = '#34373a';
    const K = shell({ HW, X0, X1, low, DF: .8, DR: .3, NF: 2.5, NR: 3.6, soft: .4, eave: .9, bulge: 1.28,
      top: [[X0, 1.78], [-2.5, 1.845], [-2.2, 1.89], [-1.06, 1.922], [-.2, 1.915], [.2, 1.885], [.5, 1.835], [.8, 1.745], [1.2, 1.53], [1.56, 1.32], [1.78, 1.268], [2.06, 1.185], [2.3, 1.08], [X1, .985]],
      belt: [[X0, 1.27], [-1.2, 1.25], [.8, 1.215], [1.25, 1.2], [1.6, 1.165], [2, 1.09], [2.3, .99], [X1, .925]], roof: [[X0, .78], [-1.2, .77], [.1, .74], [.6, .7], [1.2, .75], [1.6, .83], [X1, .83]],
      lean: (x, y) => x < -1.9 ? (.14 * Math.max(0, y - .6) + .34 * Math.max(0, y - 1.26)) * Math.min(1, (-1.9 - x) / .5) : x > 1.95 ? -Math.max(0, y - .6) * .19 * Math.min(1, (x - 1.95) / .3) : 0,
      mod: (x, y, a) => {
        const f = ss(1.95, 2.35, x), r = ss(-2.2, -2.5, x), m = ss(-1.15, -.75, x) * (1 - ss(.75, 1.15, x)); let X = x, A = a;
        X += f * (.045 * (1 - ss(.5, .56, y)) * ss(.2, .3, y) - .03 * ss(.5, .85, a) * hump(y - .42, .12)); X -= r * .075 * (1 - ss(.562, .592, y));
        if (a > .3 && y < 1.4) {
          A += -m * .03 * hump(y - .8, .16) + m * .016 * hump(y - .585, .035) + .01 * hump(y - 1.215, .03) * ss(1.5, 1.2, x);
          // 앞뒤 바퀴 위로 불룩한 덮개: 위쪽에 각이 서고 문 쪽으로 비스듬히 내려온다
          for (const [c, s] of [[b, -1], [-b, 1]]) { const q = (x - c) * s, L = q < .18 ? .985 : .985 - (q - .18) * .72; A += .03 * (1 - ss(L - .02, L + .03, y)) * ss(.8, .6, q); A += .012 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R, .05); }
        }
        if (x > 1.7 && y > 1) return [X, y + .012 * hump(a - .52 - (2.5 - x) * .1, .05), A]; return [X, y, A];
      } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D, body = [[D.body(), '#fff']];
    D.liner(low).forEach((g, i) => { d.push([g, '#08090a']); if (i % 3 === 0) d.push([lining(g, .012), '#55514c']); });
    for (const x of [b, -b]) for (const z of [1, -1]) d.push([disc(R - .012, .02, x, wr + .06, z * .484, 28), '#1d1c1b'], [box(R * 2 + .02, .22, .02, x, .3, z * .484), '#1d1c1b']);
    const arc0 = (c, s, y0) => { const o = [], a0 = Math.asin((y0 - wr) / (R + .004)); for (let i = 0; i <= 8; i++) { const a = a0 * (1 - i / 8); o.push([c + s * Math.cos(a) * (R + .004), wr + Math.sin(a) * (R + .004)]); } o.push([c + s * (R + .004), low]); return o; };
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off, h) => d.push([patch(Sd, L, off, h), c]), Q = (L, off = .012, c = GL) => G.push([patch(Sd, L, off), c]), J = '#15181b';
      // 은색 아랫단: 앞바퀴에서 뒷바퀴까지, 그리고 바퀴 바깥쪽
      P([...arc0(b, -1, CLAD), ...arc0(-b, 1, CLAD).reverse()], SV, .008, .006);
      d.push([seam(Sd, [[1.08, .335], [-1.02, .335]], .012, .016), '#7d8184'], [seam(Sd, [[1.12, CLAD + .004], [-1.13, CLAD + .004]], .008, .016), '#d5d9db']);
      P([[1.08, low], [1.08, .285], [-1.08, .285], [-1.08, low]], '#17191c', .016, .004);
      P([...arc0(-b, -1, CLAD + .045), [-2.5, low], [-2.5, CLAD + .045]], SV, .008);
      // 창: 앞문 유리와 앞 삼각창, 미닫이문의 넓은 검은 유리와 작은 여닫이창, 뒤쪽 유리
      P([[1.045, 1.262], [1.075, 1.5], [.82, 1.68], [.62, 1.762], [.4, 1.795, 1], [.2, 1.795], [.185, 1.5], [.21, 1.4], [.31, 1.29, 1], [.42, 1.28]], BK, .006);
      Q([[1.015, 1.285], [1.03, 1.49], [.79, 1.655], [.6, 1.735], [.4, 1.765, 1], [.232, 1.765], [.222, 1.5], [.245, 1.41], [.34, 1.315, 1], [.44, 1.308]]);
      P([[1.43, 1.222], [1.2, 1.425], [1.205, 1.232]], BK, .008);
      Q([[.075, 1.7], [.07, 1.81, 1], [-.02, 1.818], [-1.055, 1.828], [-1.06, 1.262], [.0, 1.268], [.05, 1.272, 1], [.062, 1.35]], .009, '#1c2329');
      Q([[-1.085, 1.828], [-1.95, 1.8], [-2.1, 1.775, 1], [-2.13, 1.68], [-2.26, 1.48], [-2.28, 1.42, 1], [-2.21, 1.33], [-2.14, 1.275, 1], [-2.04, 1.273], [-1.085, 1.264]], .009, '#1c2329');
      Q([[-.02, 1.37], [-.02, 1.7], [-.36, 1.7], [-.36, 1.37]], .013); C1.push([seam(Sd, [[-.02, 1.37], [-.02, 1.7], [-.36, 1.7], [-.36, 1.37], [-.02, 1.37]], .014, .014), '#4a5157']);
      Q([[-.43, 1.35], [-.43, 1.72], [-.94, 1.72], [-.94, 1.35]], .013); Q([[-1.16, 1.4], [-1.16, 1.705], [-1.84, 1.69], [-1.93, 1.6], [-1.93, 1.45], [-1.85, 1.395]], .013);
      // 창 둘레의 은색 줄
      C1.push([seam(Sd, [[1.2, 1.215], [.14, 1.228], [-1.06, 1.24]], .01, .012), '#b9bfc4'], [seam(Sd, [[-1.08, 1.246], [-2.07, 1.256], [-2.2, 1.275], [-2.3, 1.42], [-2.31, 1.5]], .015, .012), W1]);
      // 손잡이 자리: 검은 타원과 가로 막대, 미닫이문의 세로 막대
      d.push([seam(Sd, [[.14, 1.145], [.42, 1.145], [.45, 1.12], [.45, 1.02], [.42, .995], [.14, .995]], .006), J], [seam(Sd, [[.11, 1.145], [-.21, 1.148], [-.24, 1.12], [-.24, 1.02], [-.21, .995], [.11, .995]], .006), J]);
      P(oval(.3, 1.07, .115, .058, 20), '#0b0d0f', .009); P([[-.05, 1.015], [-.05, 1.13], [-.21, 1.13], [-.225, 1.07, 1], [-.21, 1.015]], '#0b0d0f', .009);
      // 볼록한 덮개의 각과 문 아래 주름
      for (const [L, w] of [[[[1.86, .985], [1.5, 1.0], [1.36, .975], [1.2, .89], [1.02, .7]], .008], [[[-1.02, .72], [-1.2, .92], [-1.4, 1.01], [-1.6, 1.035], [-2.36, 1.055]], .008], [[[1.0, .57], [-1.0, .57]], .006]]) d.push([seam(Sd, L, w, .004), '#2a2e33']);
      if (z < 0) d.push([seam(Sd, [[-1.33, .985], [-1.52, .985], [-1.535, .97], [-1.535, .88], [-1.52, .865], [-1.33, .865], [-1.315, .88], [-1.315, .97], [-1.33, .985]], .006), J]);
      d.push([seam(Sd, [[-1.075, 1.255], [-1.075, 1.885]], .008, .011), J], [seam(Sd, [[1.62, 1.2], [1.9, 1.13], [2.0, 1.07]], .006), J], [seam(Sd, [[2.06, .84], [2.0, .68], [2.02, .52]], .006), J], [seam(Sd, [[-2.02, .575], [-2.45, .575]], .01), J]);
      // 흙받기
      for (const c of [b, -b]) d.push([box(.03, .2, .2, c - R - .035, .24, z * (HW - .13)), '#101214']);
    }
    // 앞유리, 와이퍼, 지붕 골, 안테나
    G.push([patch(U, [[1.5, -.96], [1.6, 0, 1], [1.5, .96], [1.1, .955], [.72, .945], [.62, 0, 1], [.72, -.945], [1.1, -.955]], .008, 0, .09), '#2b343c']); d.push([patch(U, [[1.6, -.93], [1.7, 0, 1], [1.6, .93], [1.5, .96], [1.6, 0, 1], [1.5, -.96]], .009), BK], [seam(U, [[1.6, -.12], [1.46, .66]], .016, .02), BK], [seam(U, [[1.6, -.78], [1.48, -.02]], .016, .02), BK]);
    for (const w of [-.62, -.31, 0, .31, .62]) d.push([seam(U, [[-.1, w], [-1.95, w]], .008, .003), '#2a2e33']); d.push([new T.ConeGeometry(.05, .085, 4).scale(2.1, 1, .4).translate(-1.98, 1.95, 0), '#15181b']);
    d.push([seam(U, [[1.72, -.95], [1.72, .95]], .008, .003), '#15181b']);
    // 앞: 은색 여섯 줄의 큰 사다리꼴 그릴, 두 방 전조등, 검은 안개등 자리, 은색 아래 입술
    const flat = m => (u, y) => { if (Math.abs(u) >= .03) return m(u, y); const a = m(-.03, y), c = m(.03, y), k = (u + .03) / .06; return a.map((v, i) => v + (c[i] - v) * k); }, f0 = flat(F(1)), r0 = flat(F(-1)), gw = y => y > .87 ? .565 + (y - .87) * .1 : .4 + (y - .585) * .578;
    d.push([patch(f0, sym([[0, .978], [.576, .972], [.565, .87], [.4, .585], [0, .585]]), .008), BK]);
    for (let i = 0; i < 6; i++) { const y = .625 + i * .058, g = gw(y) - .012; C1.push([seam(f0, [[-g, y + .006], [-g * .6, y], [0, y - .003], [g * .6, y], [g, y + .006]], .02 - i * .0008, .018, .012), W1]); d.push([seam(f0, [[-g, y - .026], [g, y - .026]], .014, .014), '#23282d']); }
    C1.push([seam(f0, [[-.585, .974], [0, .984, 1], [.585, .974]], .018, .018, .012), W1], [seam(f0, [[-.578, .98], [-.572, .87], [-.412, .59], [-.385, .57], [.385, .57], [.412, .59], [.572, .87], [.578, .98]], .024, .022, .014), W1]);
    d.push([patch(f0, sym([[0, .37], [.5, .37], [.56, .41], [.6, .3], [.55, .275], [0, .275]]), .008), '#121416']); for (const y of [.3, .33]) d.push([seam(f0, [[-.5, y], [.5, y]], .009, .018), '#34393f']);
    d.push([patch(f0, sym([[0, .275], [.58, .275], [.84, .285], [1.0, .3], [1.09, .4], [1.11, .505], [1.13, .505], [1.13, low], [0, low]]), .012, .012), SV]);
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z), E = (L, c, off = .012, h = 0) => d.push([patch(f, L, off, h), c]);
      E([[.565, .985], [.85, 1.022], [1.3, 1.075], [1.33, 1.045], [1.2, .96], [1.1, .855], [.98, .828], [.67, .842], [.58, .885]], BK, .009);
      G.push([patch(f, [[.6, .968], [.85, 1.0], [1.22, 1.045], [1.14, .94], [1.06, .866], [.97, .846], [.69, .857], [.61, .9]], .013), '#5d6870']);
      // 위와 바깥을 감싸는 흰 띠, 둥근 볼록 렌즈, 안쪽 칸, 주황 등
      front.push([patch(f, [[.59, .982], [.85, 1.018], [1.31, 1.07], [1.31, 1.045], [1.19, 1.02], [.85, .985], [.6, .957]], .02), '#fff'], [patch(f, [[1.2, 1.04], [1.27, 1.045], [1.17, .95], [1.09, .862], [.98, .835], [.84, .838], [.84, .852], [.97, .855], [1.05, .876], [1.12, .95]], .02), '#fff']);
      d.push([patch(f, oval(.965, .925, .062, .058, 24), .019, .006), '#c9d0d5'], [patch(f, oval(.965, .925, .05, .046, 24), .026), '#14181c']); front.push([patch(f, oval(.965, .925, .038, .036, 20), .03), '#fff'], [patch(f, [[.66, .95], [.8, .968], [.82, .95], [.73, .9], [.67, .905]], .021), '#fff']);
      C1.push([patch(f, [[.81, .985], [.85, .985], [.76, .885], [.69, .875], [.69, .885], [.75, .9]], .024), W1]); bl[i].push([patch(f, [[.7, .872], [.82, .868], [.86, .85], [.71, .856]], .022), '#fff']);
      // 안개등 자리
      E([[.5, .4], [.6, .55], [.74, .565], [1.0, .55], [1.06, .515], [1.05, .37], [.97, .29], [.62, .28], [.56, .33]], '#101214', .014, .008); C1.push([seam(f, [[.565, .455], [.615, .543], [.74, .556], [1.0, .541]], .01, .026), '#8d949a']);
      C1.push([patch(f, [[.64, .5], [.72, .518], [1.0, .5], [1.0, .445], [.75, .42]], .025), '#59626a']); front.push([patch(f, [[.78, .496], [.95, .488], [.95, .452], [.8, .438]], .03), '#fff']); for (const y of [.33, .365]) d.push([seam(f, [[.62, y], [1.0, y + .01]], .008, .027), '#30353a']);
      bl[i].push([box(.02, .018, .1, 1.146, 1.375, z * 1.07), '#fff']);
      // 뒤: 세로로 긴 등. 위 칸과 아래 칸에 ㄷ자 붉은 빛, 사이에 은색 칸
      G.push([patch(r, [[.835, 1.325], [.98, 1.345], [1.12, 1.33], [1.2, 1.18], [1.23, 1.06], [1.17, .84], [1.1, .765], [.84, .77], [.82, 1.04]], .016, .004), '#8d1420']);
      const ring = (L, w) => rear.push([seam(r, L, w, .031), '#fff']); ring([[.86, 1.3], [1.06, 1.312], [1.13, 1.2], [1.15, 1.115], [.86, 1.1]], .026); ring([[.86, 1.0], [1.15, 1.005], [1.12, .86], [1.06, .805], [.86, .81]], .028); rear.push([patch(r, [[.89, 1.265], [1.0, 1.265], [1.06, 1.15], [.9, 1.15]], .029), '#fff']);
      C1.push([patch(r, [[.835, 1.035], [1.215, 1.035], [1.22, 1.075], [.835, 1.075]], .034), W1]); bl[i].push([patch(r, oval(.93, .905, .04, .046, 18), .032), '#fff']);
    });
    // 뒤: 위로 불룩한 유리와 그 아래 은색 줄, 번호판 자리, 은색 범퍼
    G.push([patch(r0, sym([[0, 1.262], [.45, 1.27], [.785, 1.315], [.8, 1.55], [.775, 1.725], [0, 1.74]]), .012), '#242c33']); C1.push([seam(r0, [[-.8, 1.305], [-.45, 1.258], [0, 1.246], [.45, 1.258], [.8, 1.305]], .015, .016), W1]);
    d.push([seam(r0, [[-.42, 1.335], [-.02, 1.29]], .02, .024), BK], [seam(r0, [[-.8, 1.052], [.8, 1.052]], .008, .005), '#2a2e33'], [seam(r0, [[-.41, .84], [-.37, .62], [.37, .62], [.41, .84]], .012), '#121416'], [patch(r0, sym([[0, .848], [.41, .848], [.405, .8], [0, .8]]), .007), '#121416']);
    p.push([patch(r0, sym([[0, .895], [.41, .895], [.42, .845], [0, .845]]), .012, .03), '#fff']); C1.push([seam(r0, [[-.4, .85], [.4, .85]], .012, .046), W1], [seam(r0, [[-.36, .622], [.36, .622]], .014, .02), W1]);
    d.push([patch(r0, sym([[0, .55], [.8, .55], [1.32, .55], [1.32, low], [0, low]]), .01, .006), SV], [patch(r0, sym([[0, .597], [.82, .597], [.82, .58], [0, .58]]), .006, .006), '#15181b']);

    // 열리는 조각 (하얀 패밀리밴과 같은 방식)
    const GAP = '#15181b', L = { body, p, d, G, C: C1, r: rear }, take = planes => { const o = {}; for (const k in L) { const [a, c] = carve(L[k], planes); o[k] = a; L[k] = c; } for (const [g] of o.body) o.d.push([lining(g, .03), TRIM]); return o; };
    const edge = (P, z) => P.map((a, i) => { const c = P[(i + 1) % P.length], q = [c[1] - a[1], a[0] - c[0]], s = P.reduce((t, e) => t + (e[0] - a[0]) * q[0] + (e[1] - a[1]) * q[1], 0) < 0 ? -1 : 1; return [q[0] * s, q[1] * s, 0, -(a[0] * q[0] + a[1] * q[1]) * s]; }).concat([[0, 0, z, -.6]]);
    const lids = [], pack = (o, q) => lids.push({ ...q, paint: merge([...o.body, ...o.p]), detail: merge(o.d), glass: o.G.length ? merge(o.G) : 0, chrome: o.C.length ? merge(o.C) : 0, rear: o.r.length ? merge(o.r) : 0 }), e = (k, a = 0, c = 1) => ss(a, c, k), jam = [];
    const FD = [[.129, .32], [1.1, .32], [1.195, .55], [1.205, 1.4], [1.1, 1.54], [.83, 1.735], [.62, 1.815], [.129, 1.845]], SDR = [[.121, .32], [-1.0, .32], [-1.07, .5], [-1.07, 1.85], [.121, 1.845]];
    for (const z of [1, -1]) {
      const Sd = S(z), ring = P => dense(P).map(q => Sd(...q)), Pi = []; for (let i = 0; i <= 14; i++) { const q = Sd(.125, .32 + i * .108); Pi.push([q[0], q[1], q[2] - z * .06]); } jam.push([jamb(Pi, [-.12, 0, 0]), JB]);
      for (const P of [FD, SDR]) L.d.push(...P.map((a, i) => [seam(Sd, [a, P[(i + 1) % P.length]], .012, .0165), GAP]));
      for (const P of [FD, SDR]) { const o = take(edge(P, z)), J = ring(P); jam.push([jamb(J, [0, 0, -z * .09]), JB]); o.d.push([jamb(J, [0, 0, -z * .05]), JB]);
        if (P === FD) {
          o.p.push([pod(.19, .18, .21, 1.05, 1.39, z * 1.05, .7), '#fff'], [pod(.24, .034, .045, .3, 1.075, z * (HW + .004)), '#fff']); o.d.push([box(.09, .05, .12, 1.08, 1.32, z * .96), '#15171a'], [pod(.02, .145, .17, .955, 1.39, z * 1.05, .5), '#39434c'], [box(.8, .16, .05, .6, .9, z * .87), '#2f2c2a'], [box(.5, .05, .09, .55, 1.0, z * .855), '#5a3a2c']);
          pack(o, { n: 'door', axis: 'y', pivot: [1.19, 0, z * .93], pose: k => ({ r: z * 1.08 * e(k) }) });
        } else { o.p.push([pod(.034, .1, .04, -.13, 1.072, z * (HW + .002)), '#fff']); o.d.push([box(.9, .16, .05, -.5, .9, z * .87), '#2f2c2a']); pack(o, { n: 'door', pose: k => ({ m: [-1.02 * e(k, .16, 1), 0, z * .125 * e(k, 0, .3)] }) }); }
      }
    }
    {
      const ZG = .79, YG = .575, XG = -2.16, uAt = y => { let u = .6; while (u < 1.1 && Math.abs(r0(u, y)[2]) < ZG) u += .004; return u; };
      for (const s of [1, -1]) { const Y = []; for (let i = 0; i <= 12; i++) { const y = YG + 1.12 * i / 12; Y.push([s * uAt(y), y]); } L.d.push([seam(r0, Y, .012, .0165), GAP]); }
      const o = take([[-1, 0, 0, XG], [0, 1, 0, -YG], [0, 0, 1, ZG], [0, 0, -1, ZG]]), side1 = []; for (let i = 0; i <= 18; i++) { const y = YG + (1.7 - YG) * i / 18; side1.push(r0(uAt(y), y)); }
      const foot = []; for (let i = 0; i <= 20; i++) foot.push(r0(-uAt(YG) + 2 * uAt(YG) * i / 20, YG)); const m = side1.map(q => [q[0], q[1], -q[2]]);
      for (const A of [side1, m, foot]) { jam.push([jamb(A, [.1, 0, 0]), JB]); o.d.push([jamb(A, [.045, 0, 0]), JB]); }
      // 지붕 끝의 날개와 뒤를 비추는 둥근 거울
      o.p.push([side([[-2.1, 1.885], [-2.27, 1.87], [-2.37, 1.845], [-2.375, 1.82], [-2.3, 1.78], [-2.12, 1.8]], 1.36, .012), '#fff']); o.r.push([box(.02, .016, .4, -2.377, 1.832, 0), '#fff']); o.d.push([box(.03, .34, .9, -2.42, .95, 0), '#5d5852'], [box(.1, .02, .02, -2.46, 1.79, .3), '#101214'], [pod(.05, .13, .24, -2.52, 1.73, .3, .5), '#15181b']);
      pack(o, { n: 'gate', axis: 'z', pivot: [-2.12, 1.88, 0], plate: [F(-1)(0, .735)[0] - .03, .735, .52, .11], pose: k => ({ r: -1.35 * e(k) }) });
    }
    for (const [g] of L.body) L.d.push([lining(g, .03), TRIM]); L.d.push(...jam);
    // 실내: 바닥, 계기판, 핸들, 네 줄 의자
    const H = [], CU = '#6a4334', CD = '#4d3026', FL = '#3f3c39', seat = (x, z, w) => H.push([box(.42, .24, w * .7, x, .56, z), '#24272b'], [pod(.52, .19, w, x + .02, .75, z, .45), CU], [pod(.15, .7, w, 0, .32, 0, .45).rotateZ(.18).translate(x - .24, .77, z), CU], [pod(.1, .54, w * .56, .035, .32, 0, .4).rotateZ(.18).translate(x - .23, .77, z), CD], [pod(.1, .17, .27, x - .4, 1.44, z, .55), CU]);
    H.push([box(3.2, .1, 1.66, -.35, .37, 0), FL], [box(.95, .1, .96, -1.6, .42, 0), FL], [box(.45, .1, 1.5, -2.25, .47, 0), FL], [box(.05, .9, 1.7, 1.42, .75, 0), '#26292d'], [box(.42, .24, 1.66, 1.24, 1.12, 0), '#2c2f34'], [box(.02, .06, 1.5, 1.025, 1.13, 0), '#6a4334'], [box(.03, .16, .3, 1.03, 1.27, 0), '#0c0f13'], [box(.2, .36, .34, 1.08, .86, 0), '#2c2f34']);
    H.push([new T.TorusGeometry(.19, .017, 8, 28).rotateY(Math.PI / 2).rotateZ(.45).translate(.89, 1.14, -.42), '#17191c'], [box(.2, .04, .05, 1.0, 1.1, -.42), '#17191c'], [pod(.03, .12, .13, .89, 1.14, -.42), '#17191c']);
    for (const z of [.44, -.44]) { seat(.54, z, .52); seat(-.22, z, .54); seat(-.93, z, .54); } seat(-1.8, .245, .46); seat(-1.8, -.245, .46);
    d.length = 0; d.push(...L.d, ...H, [box(4.5, .06, .9, 0, .27, 0), '#111316'], [box(2.2, .06, 1.55, 0, .275, 0), '#111316']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .23, x, wr, z * (HW - .13), 24), '#17191c'], [disc(wr * .68, .24, x, wr, z * (HW - .13), 24), '#b9bfc5']);
    geo.grand = { lids, wing: true, paint: merge([...L.body, ...L.p]), detail: merge(d), glass: merge(L.G), chrome: merge(L.C), blink: bl.map(merge), front: merge(front), rear: merge(L.r), still: merge([...d, ...L.G, ...L.C, ...front, ...wheels]), wr, hw: HW - .05, b, tail: [-2.4, 1.8], pair: true, plate: [[F(1)(0, .46)[0] + .035, .47, .52, .11]] };
  }
  /*END*/
  // 쿠페형 SUV: 지붕이 뒤 끝까지 비스듬히 흐른다. 전장 4,570, 전폭 1,820, 전고 1,570, 축간거리 2,720mm. 상표와 엠블럼은 넣지 않았다
  {
    const b = CARS.coupe.base / 2, wr = .345, R = .4, HW = .905, d = [], p = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#0f1114', CL = '#2a2d31', GL = '#46525c', W1 = '#e6eaed', X0 = -2.33, X1 = 2.235, low = .22;
    const K = shell({ HW, X0, X1, low, DF: .84, DR: .5, NF: 2.35, NR: 2.6, soft: .5, eave: .88, bulge: 1.12,
      top: [[X0, 1.17], [-2.24, 1.215], [-1.6, 1.385], [-1.1, 1.5], [-.5, 1.565], [0, 1.567], [.34, 1.51], [1.2, 1.085], [1.5, 1.045], [1.95, .98], [X1, .905]],
      belt: [[X0, 1.1], [-1.6, 1.14], [-.3, 1.05], [.9, 1.0], [1.3, .99], [1.9, .93], [X1, .872]], roof: [[X0, .66], [-1.7, .6], [-1, .6], [.1, .59], [.4, .61], [1.2, .74], [X1, .76]],
      lean: (x, y) => x < -1.95 ? Math.max(0, .95 - y) * .1 * Math.min(1, (-1.95 - x) / .3) : x > 1.9 ? -Math.max(0, y - .62) * .22 * Math.min(1, (x - 1.9) / .3) : 0,
      mod: (x, y, a) => {
        const f = ss(1.7, 2.1, x), r = 1 - ss(-2.25, -1.9, x), m = ss(-1.0, -.6, x) * (1 - ss(.5, .95, x)); let X = x, Y = y, A = a;
        X += f * (.035 * (1 - ss(.32, .42, y)) + .025 * hump(y - .56, .07)); X -= r * (.05 * ss(1.1, 1.17, y) + .045 * (1 - ss(.62, .74, y)) - .02 * hump(y - .84, .08));
        if (a > .3 && y < 1.15) { A += -m * .03 * hump(y - .62, .13) + m * .012 * (1 - ss(.38, .5, y)); A += .02 * hump(y - (.93 + (x < 0 ? -x * .06 : 0)), .07) * (x < -.6 ? 1 : ss(-.2, -.6, x) + .4); for (const c of [b, -b]) A += .028 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R - .02, .09) * ss(1.0, .8, y); }
        if (x > 1.15 && y > .84) Y += .011 * (hump(a - .5 - (2.2 - x) * .16, .045) + .7 * hump(a - .2 - (2.2 - x) * .12, .045)) * ss(1.15, 1.35, x); return [X, Y, A];
      } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D;
    p.push([D.body(), '#fff']); for (const g of D.liner(low)) d.push([g, '#08090a']); d.push([box(1.7, .06, 1.45, 0, .235, 0), '#111316'], [box(4.1, .06, .9, 0, .25, 0), '#111316']);
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off, h) => d.push([patch(Sd, L, off, h), c]), Q = (L, off = .012) => G.push([patch(Sd, L, off), GL]), J = '#101215', w = .009;
      // 검은 몸 둘레: 바퀴 테와 문 아래
      for (const c of [b, -b]) P(D.ring(c, wr, R, .062, low), CL, .004, .014);
      P([[.9, low], [.9, .335], [.6, .35], [-.55, .435], [-.9, .5], [-.9, low]], CL, .004, .012); C1.push([patch(Sd, [[.6, .352], [.56, .372], [-.6, .462], [-.8, .478], [-.6, .44]], .008, .008), '#aab0b6']);
      // 창: 뒤로 갈수록 뾰족하게 좁아지는 하나의 띠
      P([[.93, 1.018], [.62, 1.2], [.28, 1.385], [-.1, 1.452, 1], [-.5, 1.462], [-.95, 1.425, 1], [-1.4, 1.335], [-1.72, 1.232], [-1.66, 1.205], [-1.2, 1.15], [-.3, 1.072]], BK, .006);
      Q([[.82, 1.04], [.58, 1.19], [.27, 1.36], [-.05, 1.42, 1], [-.22, 1.432], [-.27, 1.086]]); Q([[-.37, 1.092], [-.33, 1.437], [-.6, 1.44, 1], [-1.02, 1.392], [-1.2, 1.17]]); Q([[-1.28, 1.182], [-1.11, 1.372], [-1.4, 1.312], [-1.64, 1.235], [-1.6, 1.217]]);
      C1.push([seam(Sd, [[.95, 1.012], [-.3, 1.062], [-1.2, 1.14], [-1.7, 1.21]], .013, .012), '#c9ced3']);
      d.push([seam(Sd, [[.9, 1.0], [.97, .9, 1], [.95, .5], [.9, .34]], w), J], [seam(Sd, [[-.3, 1.05], [-.31, .8], [-.27, .44]], w), J], [seam(Sd, [[-1.2, 1.14], [-1.32, 1.0], [-1.28, .86, 1], [-1.0, .72], [-.9, .52]], w), J], [seam(Sd, [[1.75, .87], [1.25, .985]], .007), J]);
      for (const x of [-.12, -1.08]) { const y = x < -1 ? .985 : .935; P(oval(x, y, .1, .036, 18), '#1b1d20', .004); p.push([pod(.21, .038, .045, x, y + .004, z * (HW + .012)), '#fff']); }
      // 앞 휀더의 두 줄 장식
      P([[.99, .885], [1.24, .87], [1.27, .845], [1.2, .81], [.99, .8]], BK, .006); C1.push([patch(Sd, [[.99, .88], [1.24, .865], [1.23, .85], [.99, .86]], .012), W1], [patch(Sd, [[.99, .838], [1.24, .84], [1.21, .825], [.99, .82]], .012), W1]);
      p.push([pod(.16, .14, .24, .72, 1.12, z * 1.03, .75), '#fff']); d.push([pod(.165, .05, .24, .722, 1.066, z * 1.03, .7), '#15171a'], [box(.09, .07, .12, .74, 1.04, z * .915), '#15171a'], [pod(.02, .11, .2, .642, 1.12, z * 1.03, .5), '#39434c']);
    }
    G.push([patch(U, [[1.18, -.96], [1.24, 0, 1], [1.18, .96], [.75, .955], [.34, .93], [.26, 0, 1], [.34, -.93], [.75, -.955]], .008, 0, .09), '#2c363f']); d.push([patch(U, [[1.27, -.88], [1.31, 0, 1], [1.27, .88], [1.18, .96], [1.24, 0, 1], [1.18, -.96]], .009), BK], [seam(U, [[1.2, -.1], [1.08, .68]], .015, .02), BK], [seam(U, [[1.2, -.72], [1.1, .02]], .015, .02), BK]);
    d.push([patch(U, [[-1.0, -.93], [-.93, 0, 1], [-1.0, .93], [-1.6, .9], [-2.1, .86], [-2.14, 0, 1], [-2.1, -.86], [-1.6, -.9]], .006, 0, .09), BK]); G.push([patch(U, [[-1.06, -.86], [-1.0, 0, 1], [-1.06, .86], [-2.04, .79], [-2.08, 0, 1], [-2.04, -.79]], .011, 0, .09), '#2c363f']);
    d.push([new T.ConeGeometry(.06, .11, 4).scale(1.9, 1, .4).translate(-.86, 1.585, 0), '#15171a']);
    const f0 = F(1), r0 = F(-1);
    // 앞: 가운데가 처진 그릴과 양쪽으로 날개처럼 뻗는 은색 줄
    d.push([patch(f0, sym([[0, .82], [.1, .845], [.52, .862], [.6, .85], [.53, .745], [.42, .665, 1], [.3, .65], [0, .645]]), .007), BK]);
    for (let r = 0; r < 5; r++) { const y = .675 + r * .033, g = [.36, .47, .51, .54, .565][r]; for (let i = -9; i <= 9; i++) { const u = (i + (r % 2) * .5) * .062; if (Math.abs(u) + .024 > g || Math.abs(u) < .11) continue; d.push([patch(f0, [[u - .024, y - .005], [u + .024, y - .005], [u + .019, y + .009], [u - .019, y + .009]], .012), '#4e555d']); } }
    d.push([patch(f0, sym([[0, .868], [.075, .866], [.125, .84], [.11, .72], [.05, .665, 1], [0, .662]]), .013), '#1b1e22']); C1.push([seam(f0, [...oval(0, .772, .058, .076), [.058, .772]], .022, .018, .012), W1]);
    for (const z of [-1, 1]) C1.push([patch(F(1, z), [[.115, .838], [.3, .856], [.62, .872], [.62, .858], [.3, .84], [.12, .815]], .016), W1]);
    d.push([patch(f0, sym([[0, .478], [.56, .478], [.74, .4], [.66, .345], [0, .34]]), .008), BK]); for (const y of [.378, .41, .442]) d.push([seam(f0, [[-.6, y], [.6, y]], .009, .013), '#3b4148']); d.push([patch(f0, [[-.1, .475], [.1, .475], [.1, .345], [-.1, .345]], .016), '#17191c']);
    d.push([patch(f0, sym([[0, .336], [.7, .34], [1.0, .33], [1.24, .37], [1.24, low], [0, low]]), .006, .006), CL]); C1.push([patch(f0, sym([[0, .325], [.66, .33], [.76, .29], [.66, .255], [0, .245]]), .012, .012), '#b4babf']);
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z);
      // ㄷ자 등
      d.push([patch(f, [[.6, .872], [.9, .905], [1.24, .955], [1.29, .93], [1.2, .81], [1.0, .775], [.76, .8]], .007), BK]); G.push([patch(f, [[.66, .862], [.9, .888], [1.2, .93], [1.21, .9], [1.14, .815], [1.0, .79], [.79, .812]], .012), '#76828c']);
      front.push([patch(f, [[.6, .872], [.9, .906], [1.24, .957], [1.3, .932], [1.18, .765], [1.1, .72], [.87, .708], [.9, .73], [1.08, .745], [1.13, .775], [1.225, .915], [1.2, .932], [.9, .885], [.62, .856]], .016), '#fff']); for (const u of [.84, .95, 1.05]) front.push([patch(f, [[u, .822], [u + .07, .826], [u + .085, .862], [u + .01, .855]], .018), '#fff']);
      d.push([patch(f, [[.74, .545], [1.04, .562], [1.1, .5], [1.05, .43], [.84, .425]], .007), BK]); C1.push([patch(f, [[1.02, .552], [1.05, .553], [1.09, .5], [1.045, .442], [.87, .438], [.88, .456], [1.02, .463], [1.055, .5]], .013), W1]); front.push([patch(f, [[.82, .49], [.98, .497], [.97, .476], [.84, .47]], .014), '#fff']); d.push([seam(f, [[.79, .525], [1.0, .535]], .008, .013), '#4a5057']);
      bl[i].push([patch(f, [[.7, .87], [.9, .892], [1.18, .934], [1.175, .92], [.9, .88], [.71, .86]], .02), '#fff'], [box(.02, .02, .13, .802, 1.13, z * 1.05), '#fff']);
      // 뒤: 가운데까지 가늘게 이어지는 물결 모양 붉은 등
      G.push([patch(r, [[.02, 1.035], [.4, 1.045], [.62, 1.075], [1.0, 1.09], [1.42, 1.08], [1.36, .96], [1.0, .905], [.72, .9], [.56, .925], [.44, .99, 1], [.28, 1.008], [.02, 1.008]], .01), '#7a101c']);
      rear.push([patch(r, [[.1, 1.027], [.4, 1.034], [.62, 1.063], [1.0, 1.076], [1.36, 1.07], [1.32, .975], [1.0, .922], [.74, .916], [.75, .932], [1.0, .938], [1.28, .985], [1.31, 1.05], [1.0, 1.058], [.63, 1.046], [.42, 1.018], [.1, 1.014]], .017), '#fff']); C1.push([patch(r, [[.5, 1.0], [.6, 1.03], [.78, 1.03], [.78, .955], [.62, .945]], .016), '#dfe4e8']);
      bl[i].push([patch(r, [[.82, 1.03], [1.2, 1.035], [1.18, .985], [.82, .955]], .016), '#fff']);
      // 뒤 범퍼: 양끝 숨구멍, 반사판
      d.push([patch(r, [[.66, .72], [1.0, .755], [1.04, .62], [.72, .59]], .008), BK]); for (let k = 0; k < 4; k++) d.push([seam(r, [[.7 + k * .008, .62 + k * .03], [1.01 - k * .003, .645 + k * .03]], .012, .014), '#454b52']);
      d.push([patch(r, [[.68, .425], [.96, .44], [.94, .365], [.75, .355]], .02), '#15171a']); rear.push([patch(r, [[.7, .415], [.94, .43], [.925, .377], [.76, .367]], .024), '#fff']); d.push([seam(r, [[.76, 1.17], [.74, .9], [.62, .78], [.0, .775]], .008), '#101215']);
    });
    d.push([patch(r0, sym([[0, .755], [.34, .755], [.44, .68], [.6, .575], [1.05, .57], [1.42, .52], [1.42, low], [0, low]]), .006, .008), CL]); C1.push([patch(r0, sym([[0, .37], [.24, .37], [.32, .41], [.5, .41], [.7, .28], [.62, .25], [0, .25]]), .014, .014), '#c3c8cc'], [seam(r0, [...oval(0, 1.02, .052, .066), [.052, 1.02]], .02, .018, .012), W1]);
    d.push([seam(r0, [[-.74, 1.135], [.74, 1.135]], .012, .006), '#0c0d0f'], [box(.02, .014, .34, r0(0, 1.18)[0] - .004, 1.185, 0), '#7d1420']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .22, x, wr, z * (HW - .12), 24), '#17191c'], [disc(wr * .7, .23, x, wr, z * (HW - .12), 24), '#8f959b']);
    geo.coupe = { paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge(C1), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...C1, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .05, b, tail: [-2.25, 1.1], twin: true, plate: [[f0(0, .56)[0] + .025, .56, .52, .11], [r0(0, .66)[0] - .03, .66, .52, .11]] };
  }
  // 물결 SUV: 2011년 카탈로그의 옆, 앞, 뒤 사진에 자를 대고 잰 자리. 전장 4,410, 전폭 1,820, 전고 1,655, 축간거리 2,640mm (공개 제원). 상표와 엠블럼은 넣지 않았다
  {
    const b = CARS.ix.base / 2, wr = .345, R = .405, HW = .905, d = [], p = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#0c0d0f', CL = '#25282c', GL = '#3f4b54', W1 = '#e6eaed', J = '#17191c', X0 = -2.2, X1 = 2.2, low = .24;
    const K = shell({ HW, X0, X1, low, DF: .86, DR: .56, NF: 2.35, NR: 2.6, soft: .45, eave: .885, bulge: 1.1,
      top: [[X0, 1.14], [-2.08, 1.215], [-1.62, 1.515], [-1.45, 1.605], [-1.0, 1.642], [-.4, 1.658], [.08, 1.64], [.34, 1.565], [1.08, 1.175], [1.3, 1.13], [1.62, 1.07], [1.88, .995], [2.06, .94], [X1, .885]],
      belt: [[X0, 1.1], [-1.9, 1.17], [-1.5, 1.225], [-1.0, 1.205], [-.3, 1.145], [.6, 1.085], [1.0, 1.065], [1.5, 1.025], [1.82, .955], [2.06, .885], [X1, .835]], roof: [[X0, .72], [-1.75, .625], [-1.2, .61], [-.3, .61], [.2, .6], [.45, .625], [1.1, .74], [1.5, .75], [X1, .7]],
      lean: (x, y) => x < -1.8 ? Math.max(0, y - .66) * .1 * Math.min(1, (-1.8 - x) / .3) : x > 1.8 ? -Math.max(0, y - .56) * .22 * Math.min(1, (x - 1.8) / .3) : 0,
      mod: (x, y, a) => {
        const f = ss(1.75, 2.1, x), r = 1 - ss(-2.12, -1.8, x), m = ss(-1.0, -.55, x) * (1 - ss(.55, .95, x)); let X = x, Y = y, A = a;
        X += f * (.022 * hump(y - .69, .035) * (1 - ss(.45, .6, a)) - .03 * ss(.4, .26, y)); X -= r * (.035 * (1 - ss(.7, .84, y)) * ss(.3, .6, y));
        Y += r * .13 * ss(.5, .24, y);
        if (a > .3 && y < 1.3) {
          A -= m * .045 * hump(y - (.53 - x * .05), .085); A += m * .014 * hump(y - (.8 - x * .02), .1); A += .02 * hump(y - (1.0 - Math.max(0, -x) * .03), .03) * ss(1.55, 1.2, x) * ss(-.7, -.1, x); A += .026 * hump(y - (1.0 - x * .085), .045) * ss(-.45, -1.1, x);
          for (const c of [b, -b]) A += .034 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R - .035, .1) * ss(1.0, .8, y);
        }
        if (x > 1.05 && y > .84) Y += .012 * hump(a - .31 - (2.2 - x) * .09, .035) * ss(1.05, 1.3, x) * ss(2.1, 1.85, x) + .012 * ss(.38, .3, a) * ss(1.1, 1.4, x) * ss(2.1, 1.85, x); return [X, Y, A];
      } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D;
    // 사진의 앞모습과 뒷모습에서 잰 자리를 겉면의 자리로 바꾼다. v가 1.1보다 작으면 가운데에서 옆으로 잰 거리, 크면 옆에서 본 앞뒤 자리
    const on = e => { const f = F(e), g = (v, y) => { const s = Math.sign(v) || 1, w = Math.abs(v); let a = 0, c = 2.6; for (let i = 0; i < 26; i++) { const m = (a + c) / 2, q = f(m, y); if (w < 1.1 ? Math.abs(q[2]) < w : e * K.arc(e, m) > w) a = m; else c = m; } return s * a; }; return L => L.map(q => [g(q[0], q[1]), ...q.slice(1)]); }, A = on(1), B = on(-1);
    p.push([D.body(), '#fff']); for (const g of D.liner(low)) d.push([g, '#08090a']); d.push([box(1.6, .06, 1.45, 0, .27, 0), '#111316'], [box(3.7, .08, 1.1, 0, .3, 0), '#111316']);
    for (const x of [b, -b]) for (const z of [1, -1]) d.push([disc(.348, .02, x, wr + .08, z * .484, 32), '#08090a']);
    const tube = (L, r) => new T.TubeGeometry(new T.CatmullRomCurve3(L.map(q => new T.Vector3(...q))), 40, r, 8).toNonIndexed();
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off, h) => d.push([patch(Sd, L, off, h), c]), Q = (L, off = .012) => G.push([patch(Sd, L, off), GL]), w = .009;
      // 문 아래 검은 받침: 뒷바퀴 앞에서 위로 휘어 오른다
      P([[.93, low], [.93, .385], [.3, .398], [-.62, .418], [-.76, .45, 1], [-.93, .585], [-1.0, .585], [-.93, low]], CL, .005, .012);
      P([[-1.6, .625], [-1.94, .635], [-1.94, low], [-1.6, low]], CL, .004); P([[1.69, .395], [1.9, .4], [1.9, low], [1.69, low]], CL, .004); for (const c of [b, -b]) P(D.ring(c, wr, R, .014, low), CL, .003, .006);
      // 창: 아랫선이 뒤로 솟고, 뒤 끝은 둥글게 모인다
      P([[.93, 1.09], [.56, 1.345], [.28, 1.49, 1], [-.02, 1.555, 1], [-.4, 1.572], [-.8, 1.555], [-1.18, 1.505], [-1.37, 1.455, 1], [-1.4, 1.415, 1], [-1.2, 1.31, 1], [-.95, 1.24, 1], [-.6, 1.205], [-.2, 1.178], [.55, 1.115]], BK, .006);
      Q([[.55, 1.145], [.5, 1.33], [.27, 1.455, 1], [.02, 1.515, 1], [-.17, 1.53], [-.13, 1.195]]); Q([[-.36, 1.21], [-.33, 1.54], [-.7, 1.535], [-.95, 1.505], [-1.09, 1.31], [-.85, 1.25, 1]]); Q([[-1.17, 1.335], [-1.03, 1.5], [-1.2, 1.468], [-1.35, 1.425, 1]]);
      d.push([seam(Sd, [[.82, 1.09], [.855, .95, 1], [.845, .7], [.81, .39]], w), J], [seam(Sd, [[-.25, 1.17], [-.235, .95], [-.235, .41]], w), J], [seam(Sd, [[-1.17, 1.3], [-1.3, 1.15, 1], [-1.12, .9], [-.93, .625], [-.8, .5]], w), J], [seam(Sd, [[1.46, 1.045], [1.2, 1.085], [.96, 1.115]], .007), J], [seam(Sd, [[-1.62, .8], [-1.92, 1.0]], .006), J]);
      if (z < 0) d.push([seam(Sd, oval(-1.55, 1.0, .08, .075, 20).concat([[-1.47, 1.0]]), .005), J]);
      for (const [x, y] of [[-.05, .975], [-1.03, 1.015]]) { P(oval(x, y - .008, .115, .042, 18), '#4d5358', .004); C1.push([pod(.225, .036, .045, x, y + .004, z * (HW + .008)), W1]); }
      p.push([pod(.16, .135, .24, .67, 1.205, z * 1.0, .62), '#fff']); d.push([pod(.11, .05, .2, .68, 1.13, z * .915, .7), '#15171a'], [pod(.02, .1, .2, .593, 1.205, z * 1.0, .5), '#39434c']);
      C1.push([patch(Sd, oval(1.02, .985, .05, .017, 16), .006, .008), W1]);
      C1.push([tube([[.2, 1.565, z * .565], [.06, 1.63, z * .55], [-.3, 1.672, z * .54], [-.8, 1.672, z * .54], [-1.2, 1.645, z * .545], [-1.48, 1.565, z * .56]], .017), '#c3c8cc']);
    }
    // 앞유리, 와이퍼, 뒷유리, 지붕 끝 날개, 안테나
    G.push([patch(U, [[1.06, -.965], [1.13, 0, 1], [1.06, .965], [.7, .955], [.38, .93], [.28, 0, 1], [.38, -.93], [.7, -.955]], .008, 0, .09), '#2c363f']); d.push([patch(U, [[1.15, -.9], [1.2, 0, 1], [1.15, .9], [1.06, .965], [1.13, 0, 1], [1.06, -.965]], .009), BK], [seam(U, [[1.09, -.1], [1.0, .7]], .015, .02), BK], [seam(U, [[1.09, -.72], [1.01, .02]], .015, .02), BK]);
    G.push([patch(U, [[-1.6, -.86], [-1.56, 0, 1], [-1.6, .86], [-1.85, .93], [-2.0, .95], [-2.06, .82, 1], [-2.065, 0, 1], [-2.06, -.82, 1], [-2.0, -.95], [-1.85, -.93]], .008, 0, .06), '#1f262c']); d.push([seam(U, [[-2.03, -.05], [-1.98, .55]], .014, .02), BK]);
    p.push([side([[-1.3, 1.6], [-1.5, 1.6], [-1.73, 1.555], [-1.74, 1.54], [-1.62, 1.5], [-1.35, 1.53]], 1.16, .012), '#fff']); d.push([box(.14, .03, 1.1, -1.65, 1.507, 0), '#16181b'], [box(.02, .03, .3, -1.725, 1.523, 0), '#5d1018'], [tube([[-1.17, 1.645, 0], [-1.25, 1.75, 0], [-1.3, 1.81, 0]], .008), '#15171a'], [pod(.09, .03, .05, -1.16, 1.65, 0), '#15171a']);
    const f0 = F(1), r0 = F(-1);
    // 앞: 위 그릴과 그 아래 은색 띠, 차체색 다리, 아래로 좁아지는 큰 아래 그릴
    d.push([patch(f0, sym(A([[0, .845], [.32, .845], [.42, .832], [.455, .805], [.37, .752], [.28, .732], [0, .728]])), .008), BK]); for (const y of [.762, .8]) d.push([seam(f0, A([[-.36, y], [.36, y]]), .007, .012), '#30353a']);
    C1.push([patch(f0, A([[-.47, .81], [-.37, .748], [-.28, .73], [0, .726], [.28, .73], [.37, .748], [.47, .81], [.38, .72], [.29, .696], [0, .692], [-.29, .696], [-.38, .72]]), .012, .008), '#c9ced2'], [patch(f0, sym(A(oval(0, .772, .088, .043, 28).filter(q => q[0] >= -1e-6).sort((a, c) => c[1] - a[1]))), .02, .008), '#aab0b5']); d.push([patch(f0, oval(0, .772, .072, .031, 24), .03), '#23272b']);
    d.push([patch(f0, sym(A([[0, .652], [.3, .66], [.505, .676], [.43, .575], [.37, .492], [.3, .462, 1], [0, .455]])), .008), BK]); for (let k = 0; k < 5; k++) { const y = .488 + k * .036, g = .36 + (y - .488) * .78; d.push([seam(f0, A([[-g, y], [0, y], [g, y]]), .007, .012), '#2b3035']); }
    d.push([patch(f0, sym(A([[0, .35], [.42, .35], [.5, .32], [.56, .315], [.8, .355], [1.7, .395], [1.7, low], [0, low]])), .006, .004), CL]); d.push([patch(f0, sym(A([[0, .325], [.4, .325], [.52, .26], [0, .26]])), .013), BK]);
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z);
      d.push([seam(f, A([[.46, .815], [.525, .782], [.545, .735], [.505, .676]]), .006), J], [seam(f, A([[.45, .835], [.53, .84]]), .008), J]);
      // 앞등: 안쪽 아래가 둥글고 옆으로 길게 치켜 올라간다. 바깥에 둥근 렌즈, 안쪽에 반사판
      const HL = [[.53, .838], [.6, .866], [.68, .925], [.745, .98], [1.62, 1.022], [1.46, 1.047], [1.58, .965], [1.72, .885], [.8, .8, 1], [.69, .768, 1], [.61, .786]], In = (k, L) => { const c = [.725, .87]; return L.map(q => q[0] > 1.1 ? [q[0] + (1.75 - q[0]) * k, q[1] + (.93 - q[1]) * k, q[2]] : [q[0] + (c[0] - q[0]) * k, q[1] + (c[1] - q[1]) * k, q[2]]); };
      d.push([patch(f, A(HL), .006), BK]); G.push([patch(f, A(In(.1, HL)), .012), '#75818a']);
      const ring = (x, y, a, c, n, t) => { C1.push([seam(f, A([...oval(x, y, a, a * 1.02, 20), [x + a, y]]), t, .02), W1]); front.push([patch(f, A(oval(x, y, c, c, 18)), .019), '#fff']); }; ring(.745, .882, .056, .03, 18, .009); d.push([patch(f, A(oval(.745, .882, .05, .05, 18)), .015), '#69747d']);
      front.push([patch(f, A([[.575, .845], [.64, .872], [.675, .9], [.672, .83], [.655, .8], [.61, .8]]), .018), '#fff']); C1.push([patch(f, A([[.68, .83], [.79, .825], [.76, .8], [.69, .785], [.67, .8]]), .017), '#dfe4e8']); bl[i].push([patch(f, A([[1.7, .985], [1.56, 1.02], [1.62, .97], [1.72, .92]]), .018), '#fff']);
      // 안개등: 안쪽이 뾰족한 검은 자리와 둥근 등
      d.push([patch(f, A([[.53, .452], [.68, .495], [.8, .54], [.838, .52], [.842, .41], [.8, .392], [.62, .392]]), .007), BK]); d.push([seam(f, A([[.53, .462], [.68, .506], [.8, .552], [.845, .53]]), .006, .006), '#6d747a']); C1.push([seam(f, A([...oval(.745, .46, .056, .056, 18), [.801, .46]]), .009, .014), '#9aa2a9']); front.push([patch(f, A(oval(.745, .46, .038, .038, 18)), .013), '#fff']);
      // 뒷등: 안쪽은 트렁크 위로 들어가고, 옆으로 돌아 앞쪽으로 뾰족하다. 아래 줄은 흰색
      G.push([patch(r, B([[.5, 1.085], [.62, 1.125], [.74, 1.158], [1.93, 1.178], [1.72, 1.188], [1.55, 1.178], [1.66, 1.115], [1.86, 1.03], [.8, .965], [.72, .965], [.6, .985], [.555, 1.02]]), .01), '#8a0f1b']);
      rear.push([patch(r, B([[.53, 1.083], [.63, 1.112], [.74, 1.143], [1.92, 1.163], [1.72, 1.172], [1.62, 1.166], [1.74, 1.1], [1.9, 1.045], [.74, 1.04], [.58, 1.04]]), .016), '#fff']); C1.push([patch(r, B([[.575, 1.025], [.7, 1.032], [.7, .98], [.61, .993]]), .016), '#cdc6c4'], [patch(r, B([[.79, 1.034], [.835, 1.036], [.835, .985], [.79, .978]]), .016), '#cdc6c4']); d.push([seam(r, B([[.705, 1.15], [.705, .965]]), .01, .019), J]);
      bl[i].push([patch(r, B([[.725, 1.032], [.79, 1.034], [.79, .978], [.725, .978]]), .017), '#fff'], [patch(S(z), oval(1.02, .985, .034, .009, 14), .016), '#fff']);
      G.push([patch(r, B([[.585, .5], [.74, .5], [.8, .54], [.84, .595], [.74, .575], [.64, .53]]), .024), '#8a0f1b']); rear.push([patch(r, B([[.62, .508], [.735, .508], [.79, .545], [.82, .582], [.74, .562], [.65, .526]]), .03), '#fff']);
      d.push([seam(r, B([[.7, 1.215], [.705, .95], [.675, .72], [.6, .665, 1], [.3, .645], [0, .64]]), .009), J], [seam(r, B([[.41, 1.04], [.335, .82]]), .006), '#4a4f54']);
    });
    d.push([patch(r0, sym(B([[0, .5], [.6, .49], [.8, .54], [1.95, .635], [1.6, .625], [1.6, low], [0, low]])), .016, .004), CL], [patch(r0, sym(B([[0, .385], [.5, .385], [.64, .33], [.82, .31], [.82, .27], [0, .27]])), .024), BK], [seam(r0, B([[-.27, 1.042], [.27, 1.042]]), .012, .008), '#33383c']);
    // 트렁크 오른쪽 아래의 4WD 글자, 차 밑의 뒤 차동 장치와 구동축
    const put = (L, u0) => C1.push([seam(r0, B(L.map(q => [u0 + q[0] * 1.45, .775 + q[1] * 1.45])), .0095, .012, .006), '#d9dee2']); put([[.02, .04], [0, .013], [.031, .013]], .49); put([[.022, .03], [.022, 0]], .49); put([[0, .04], [.01, 0], [.021, .03], [.032, 0], [.042, .04]], .55); put([[0, 0], [0, .04]], .627); put([[0, .04], [.016, .038], [.028, .02], [.016, .002], [0, 0]], .627);
    d.push([pod(.34, .2, .3, -b, .3, 0, .7), '#3a3e43'], [disc(.035, 1.3, -b, wr, 0, 10), '#2a2d31'], [disc(.035, 2.3, 0, 0, 0, 10).rotateY(Math.PI / 2).translate(0, .265, 0), '#2a2d31']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .22, x, wr, z * (HW - .12), 24), '#17191c'], [disc(wr * .7, .23, x, wr, z * (HW - .12), 24), '#8f959b']);
    geo.ix = { paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge(C1), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...C1, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .05, b, tail: [-1.95, 1.3], pair: true, wing: true, plate: [[f0(0, .39)[0] + .03, .392, .52, .11], [r0(0, .92)[0] - .02, .925, .52, .11]] };
    // 고속도로 레이싱의 경주차: 같은 차체에 큰 뒷날개, 앞 날, 옆 치마, 배기구, 줄무늬와 번호. 줄무늬는 makeCar가 그린다
    const wing = () => { const L = [[box(.42, .045, 1.72, -2.28, 1.62, 0).rotateZ(0), BK], [box(.05, .07, 1.72, -2.47, 1.655, 0), '#d5281f']]; for (const z of [1, -1]) L.push([box(.5, .3, .03, -2.28, 1.62, z * .87), BK], [new T.BoxGeometry(.13, .74, .04).rotateZ(.32).translate(-2.13, 1.27, z * .5), '#2a2d31'], [box(3.0 - 1.1, .1, .07, 0, .25, z * .93), '#d5281f'], [box(1.9, .03, .14, 0, .2, z * .95), BK], [cyl(.055, .22, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(-2.22, .33, z * .5), '#b9bfc4'], [cyl(.042, .02, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(-2.335, .33, z * .5), '#050506'], [new T.BoxGeometry(.3, .02, .2).rotateZ(.3).translate(2.08, .42, z * .86), BK]); L.push([box(.42, .035, 1.84, 2.1, .2, 0), BK], [box(.03, .05, 1.84, 2.31, .205, 0), '#d5281f'], [box(.3, .11, .42, .1, 1.67, 0), BK]); return merge(L); };
    let extraG; geo.rx = { ...geo.ix, livery: 1, extra: hull => { const m = new T.Mesh(extraG = extraG || wing(), partMat); m.castShadow = true; hull.add(m); return {}; } };
  }
  // 번개 SUV Y: 2025년에 얼굴이 바뀐 전기 SUV의 옆, 앞, 뒤 실제 사진에 자를 대고 잰 자리. 전장 4,790, 전폭 1,920, 전고 1,624, 축간거리 2,890mm (공개 제원). 상표와 글자는 넣지 않았다
  {
    const b = CARS.ys.base / 2, wr = .356, R = .428, HW = .95, d = [], p = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#0b0c0e', CL = '#26292d', GL = '#2b343b', W1 = '#e6eaed', J = '#121417', X0 = -2.45, X1 = 2.32, low = .2, DR = .52, NR = 3;
    const K = shell({ HW, X0, X1, low, DF: .74, DR, NF: 2.5, NR, fair: true, eave: .885, bulge: 1.12,
      top: [[X0, 1.16], [-2.3, 1.225], [-2.12, 1.305], [-1.94, 1.39], [-1.72, 1.472], [-1.415, 1.551], [-1.065, 1.605], [-.7, 1.625], [-.35, 1.625], [-.05, 1.598], [.2, 1.54], [.466, 1.43], [.7, 1.305], [.98, 1.15], [1.25, 1.082], [1.56, 1.012], [1.86, .925], [2.1, .84], [2.24, .785], [X1, .745]],
      belt: [[X0, 1.08], [-2.1, 1.15], [-1.7, 1.215], [-1.33, 1.2], [-.36, 1.132], [.55, 1.075], [.9, 1.07], [1.3, 1.02], [1.7, .925], [2.0, .82], [2.2, .74], [X1, .7]], roof: [[X0, .79], [-1.95, .725], [-1.2, .7], [-.3, .695], [.2, .695], [.5, .7], [1.0, .735], [1.5, .77], [X1, .75]],
      lean: (x, y) => x > 1.8 ? -Math.max(0, y - .7) * .3 * Math.min(1, (x - 1.8) / .3) : 0,
      mod: (x, y, a) => {
        const f = ss(1.8, 2.15, x), r = 1 - ss(-2.3, -1.9, x), m = ss(-.95, -.4, x) * (1 - ss(.45, .95, x)); let X = x, Y = y, A = a;
        X += r * (.065 * ss(.6, .7, y) + .045 * ss(.8, 1.0, y)) + r * .05 * ss(.42, .24, y); X -= f * (.035 * ss(.4, .24, y) + .02 * hump(y - .5, .1) * ss(.55, .8, a)); Y += r * .05 * ss(.4, .2, y);
        if (a > .3) A -= .075 * ss(.74, 1.08, y) * ss(-1.35, -2.0, x) * Math.min(1, a / .8);
        if (a > .3 && y < 1.3) {
          A -= m * .03 * hump(y - (.5 - x * .03), .13); A += m * .012 * ss(.36, .26, y); A += .012 * hump(y - (1.0 - x * .05), .06) * ss(1.5, 1.1, x) * ss(-1.9, -1.4, x);
          for (const c of [b, -b]) A += .022 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R - .05, .13) * ss(1.05, .8, y);
          A += .03 * hump(x + 1.75, .4) * hump(y - 1.05, .12);
        }
        if (x > 1.05 && y > .78) Y += .014 * hump(a - .6 - (2.2 - x) * .06, .07) * ss(1.05, 1.35, x) * ss(2.15, 1.9, x); return [X, Y, A];
      } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D;
    // v가 1.1보다 작으면 가운데에서 옆으로 잰 거리, 크면 옆에서 본 앞뒤 자리
    const on = e => { const f = F(e), g = (v, y) => { const s = Math.sign(v) || 1, w = Math.abs(v); let a = 0, c = 2.6; for (let i = 0; i < 26; i++) { const m = (a + c) / 2, q = f(m, y); if (w < 1.1 ? Math.abs(q[2]) < w : e * K.arc(e, m) > w) a = m; else c = m; } return s * a; }; return L => L.map(q => [g(q[0], q[1]), ...q.slice(1)]); }, A = on(1), B = on(-1);
    p.push([D.body(), '#fff']); D.liner(low).forEach((g, i) => { if (i % 3 !== 1) d.push([g, '#070809']); }); for (const x of [b, -b]) d.push([box(R * 2, .4, 1.1, x, low + .2, 0), '#070809']); d.push([box(1.7, .06, 1.5, 0, .22, 0), '#111316'], [box(4.0, .08, 1.1, 0, .25, 0), '#111316']);
    for (const x of [b, -b]) for (const z of [1, -1]) d.push([disc(.36, .02, x, wr + .08, z * .484, 32), '#070809']);
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off, h) => d.push([patch(Sd, L, off, h), c]), Q = (L, off = .012) => G.push([patch(Sd, L, off), GL]), w = .009;
      // 아랫단과 바퀴 둘레의 무광 검정
      P([[1.03, low], [1.03, .262], [.3, .275], [-.6, .29], [-.98, .3], [-1.02, low]], CL, .006, .01); for (const c of [b, -b]) P(D.ring(c, wr, R, .042, low), CL, .003, .012); P([[-1.88, .33], [-2.05, .335], [-2.05, low], [-1.88, low]], CL, .005); P([[1.87, .285], [2.0, .285], [2.0, low], [1.87, low]], CL, .005);
      // 창 하나로 이어진 검은 띠: 앞 끝은 뾰족하고, 지붕선을 따라 뒤로 내려와 둥글게 모인다
      P([[.86, 1.082], [.6, 1.235], [.34, 1.385, 1], [.07, 1.5, 1], [-.2, 1.545], [-.52, 1.556], [-.89, 1.541], [-1.26, 1.482], [-1.52, 1.405, 1], [-1.66, 1.355, 1], [-1.62, 1.315, 1], [-1.36, 1.2], [-.36, 1.128], [.4, 1.083]], BK, .008);
      Q([[.54, 1.094], [.56, 1.225], [.32, 1.365, 1], [.06, 1.472, 1], [-.19, 1.52], [-.385, 1.531], [-.27, 1.146]]); Q([[-.5, 1.532], [-.89, 1.517], [-1.235, 1.462], [-1.225, 1.213], [-.43, 1.155]]); Q([[-1.275, 1.452], [-1.5, 1.385, 1], [-1.615, 1.345], [-1.345, 1.222], [-1.265, 1.216]]); Q([[.77, 1.1], [.62, 1.19], [.6, 1.098]]);
      // 문틈, 충전구
      d.push([seam(Sd, [[.88, 1.06], [.945, .9, 1], [.96, .57], [.94, .29]], w), J], [seam(Sd, [[-.34, 1.13], [-.28, .985], [-.218, .67], [-.212, .49], [-.23, .3]], w), J], [seam(Sd, [[-1.35, 1.2], [-1.372, 1.12, 1], [-1.305, .9], [-1.22, .79]], w), J], [seam(Sd, [[-1.88, .655], [-2.2, .7]], .007), J], [seam(Sd, [[1.84, .8], [1.9, .72]], .006), J]);
      // 숨은 문손잡이와 앞 펜더의 카메라 조각
      for (const x of [-.08, -1.12]) { P([[x - .115, .965 - x * .058], [x + .1, .958 - x * .058], [x + .115, .972 - x * .058], [x + .1, .99 - x * .058], [x - .1, .997 - x * .058]], '#16181b', .004); d.push([seam(Sd, [[x - .1, 1.0 - x * .058], [x + .1, .993 - x * .058]], .004, .006), '#8d949a']); }
      P([[.985, .885], [1.03, .905], [1.14, .895], [1.09, .86], [1.03, .85]], '#0e1012', .006, .006);
      // 거울: 차체색 뚜껑, 검은 아래와 팔
      p.push([pod(.17, .125, .23, .665, 1.16, z * 1.0, .55), '#fff']); d.push([pod(.165, .035, .235, .665, 1.095, z * 1.0, .6), '#15171a'], [pod(.1, .028, .22, .69, 1.085, z * .9, .7), '#15171a'], [pod(.02, .1, .2, .583, 1.155, z * 1.0, .5), '#3d4750']);
    }
    // 앞유리에서 지붕 끝까지 이어지는 유리, 뒷유리
    G.push([patch(U, [[.96, -.95], [1.03, 0, 1], [.96, .95], [.6, .95], [.24, .93], [.2, 0, 1], [.24, -.93], [.6, -.95]], .008, 0, .09), GL]);
    G.push([patch(U, [[.215, -.93], [.175, 0, 1], [.215, .93], [-.3, .92], [-1.08, .91], [-1.1, 0, 1], [-1.08, -.91], [-.3, -.92]], .008, 0, .1), '#11151a']); d.push([patch(U, [[.28, -.92], [.24, 0, 1], [.28, .92], [.19, .92], [.15, 0, 1], [.19, -.92]], .011, 0, .09), BK], [seam(U, [[-1.092, -.91], [-1.112, 0, 1], [-1.092, .91]], .014, .01), J]);
    G.push([patch(U, [[-1.12, -.905], [-1.14, 0, 1], [-1.12, .905], [-1.6, .87], [-2.0, .8], [-2.07, .6, 1], [-2.085, 0, 1], [-2.07, -.6, 1], [-2.0, -.8], [-1.6, -.87]], .008, 0, .08), '#161c21']);
    d.push([patch(U, [[1.05, -.9], [1.11, 0, 1], [1.05, .9], [.96, .95], [1.03, 0, 1], [.96, -.95]], .007), BK], [seam(U, [[1.03, .5], [1.035, -.35]], .016, .016), '#15171a'], [seam(U, [[1.0, -.78], [1.045, -.05]], .016, .016), '#15171a']);
    for (const z of [1, -1]) d.push([seam(U, [[1.06, z * .72], [1.5, z * .655], [1.9, z * .59], [2.16, z * .53]], .008), J], [seam(U, [[-1.12, z * .95], [-1.6, z * .93], [-2.02, z * .9]], .007), J]);
    // 오리 꼬리처럼 들린 트렁크 끝
    { const plan = z => X0 + DR - DR * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z) / HW), NR)), 1 / NR);
      p.push([sheet((u, v) => { const w = u * 2 - 1, q = U(-2.075, w * .985), k = Math.abs(w) ** 4, z = q[2] * (1 + .1 * v * (1 - v) * 4 + .07 * Math.min(1, v * 2)), xt = plan(z) + .015 + k * .05, yt = 1.262 - .055 * k - .012 * w * w, xb = plan(z) + .115; let t = v * 3; if (t < 2) { t /= 2; const e = 1 - t, mx = (q[0] + xt) / 2, my = Math.min(q[1], yt) - .012; return [e * e * q[0] + 2 * t * e * mx + t * t * xt, e * e * (q[1] + .004) + 2 * t * e * my + t * t * yt, z]; } t -= 2; return [xt + (xb - xt) * t * t + .012 * Math.min(1, t * 8), yt - .02 * Math.min(1, t * 8) - (yt - 1.17) * .75 * t, z]; }, 48, 24, 0, -1.9, 1.0), '#fff']); }
    const f0 = F(1), r0 = F(-1);
    // 앞: 끝에서 끝까지 이어지는 가는 불빛, 번호판 아래 넓은 공기 구멍, 검은 턱
    d.push([seam(f0, A([[-.53, .737], [0, .735], [.53, .737]]), .046, .007), BK]); front.push([seam(f0, A([[-.53, .734], [0, .732], [.53, .734]]), .015, .012), '#fff']);
    d.push([patch(f0, sym(A([[0, .41], [.5, .41], [.53, .4], [.6, .302], [0, .298]])), .006), BK]); for (let k = 0; k < 4; k++) { const y = .322 + k * .022, g = .575 - k * .015; d.push([seam(f0, A([[-g, y], [0, y], [g, y]]), .006, .011), '#33383d']); } d.push([patch(f0, A(oval(0, .392, .022, .016, 14)), .013), '#3a4046']);
    d.push([patch(f0, sym(A([[0, .288], [.6, .288], [.86, .298], [2.0, .287], [1.86, .285], [1.86, low], [0, low]])), .006, .01), CL], [seam(f0, A([[-.86, .45], [-.66, .425, 1], [-.55, .425], [.55, .425], [.66, .425, 1], [.86, .45]]), .006, .003), J]); d.push([seam(f0, [...oval(-.47, .53, .032, .032, 18), [-.438, .53]], .004, .004), J]);
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z);
      // 앞등: 안쪽은 가는 불빛과 만나고 바깥으로 갈수록 두꺼워지며 치켜 올라간다
      d.push([patch(f, A([[.5, .716], [.5, .756], [.7, .792], [.835, .836], [1.87, .858], [1.81, .848], [1.88, .806], [.858, .782], [.68, .738]]), .005), BK]); front.push([patch(f, A([[.53, .731], [.53, .745], [.7, .778], [.83, .819], [1.9, .837], [1.92, .82], [.85, .802], [.68, .76]]), .011), '#fff']); C1.push([seam(f, A([[.53, .722], [.68, .744], [.855, .786]]), .006, .013), '#f4f7f9']); bl[i].push([patch(f, A([[1.865, .846], [1.835, .845], [1.885, .816], [1.905, .818]]), .013), '#fff']);
      // 범퍼의 낮은 등과 세로 공기 길
      d.push([patch(f, A([[.62, .624], [.7, .574], [.86, .584], [.885, .655], [.75, .636]]), .006), BK]); G.push([patch(f, A([[.655, .616], [.715, .586], [.85, .594], [.866, .64], [.76, .626]]), .011), '#6b757d']); front.push([patch(f, A([[.78, .616], [.85, .625], [.846, .606], [.784, .6]]), .015), '#fff']);
      d.push([patch(f, A([[.862, .585], [.885, .655], [.908, .655], [.905, .42], [.872, .352], [.852, .362], [.878, .43]]), .006), BK]);
      // 뒷등: 'ㄷ'자 검은 유리. 위 끝에서 가운데까지 이어지고 옆으로 돌아간다
      G.push([patch(r, B([[0, 1.156], [.72, 1.154], [.82, 1.142], [2.12, 1.146], [1.93, 1.142], [2.1, .985], [.8, .985], [.55, .985], [.515, 1.024], [.735, 1.03], [.757, 1.085], [.72, 1.112], [0, 1.114]]), .008), '#15080a']);
      rear.push([seam(r, B([[0, 1.107], [.715, 1.105], [.75, 1.082, 1], [.738, 1.036]]), .013, .012), '#fff'], [patch(r, B([[1.985, 1.122], [2.12, 1.122], [2.14, 1.05], [2.07, 1.055]]), .013), '#fff'], [seam(r, B([[.56, 1.018], [.78, 1.02], [.81, 1.05, 1], [.815, 1.12]]), .009, .013), '#fff']); C1.push([patch(r, B([[.58, 1.01], [.68, 1.011], [.68, .992], [.58, .992]]), .013), '#cdd2d6']); bl[i].push([patch(r, B([[.69, 1.011], [.8, 1.013], [.8, .993], [.69, .992]]), .013), '#fff'], [patch(S(z), [[1.045, .888], [1.12, .89], [1.08, .87], [1.045, .87]], .015), '#fff']);
      d.push([seam(r, B([[.632, .985], [.622, .82], [.618, .64]]), .009), J], [seam(r, B([[0, .722], [.62, .722], [.85, .716], [2.12, .7]]), .007), J]);
      d.push([seam(r, B([[0, .638], [.62, .638], [.675, .612, 1], [.815, .41]]), .036, .012, .012), '#33373c']);
      rear.push([patch(r, B([[.475, .598], [.655, .592], [.668, .566], [.49, .572]]), .024), '#fff']);
      if (z < 0) d.push([seam(S(z), [[-2.06, .96], [-1.93, 1.13], [-1.98, 1.145]], .006), J]);
    });
    d.push([patch(r0, sym(B([[0, .64], [.62, .64], [.69, .61], [.81, .425], [2.1, .372], [1.88, .335], [1.88, low], [0, low]])), .01, .006), CL], [patch(r0, sym(B([[0, .61], [.6, .61], [.655, .58], [.755, .355], [.47, .36], [.37, .422], [0, .422]])), .018), '#17191c'], [patch(r0, sym(B([[0, .418], [.36, .418], [.46, .345], [.72, .335], [.72, .25], [0, .25]])), .02, .012), '#2c3035'], [seam(r0, [...oval(-.42, .49, .028, .028, 16), [-.392, .49]], .004, .021), '#30343a']); d.push([patch(r0, oval(0, 1.133, .016, .011, 12), .013), '#50575d']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .24, x, wr, z * (HW - .12), 24), '#17191c'], [disc(wr * .73, .25, x, wr, z * (HW - .12), 24), '#3a3e44']);
    geo.ys = { paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge(C1), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...C1, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .03, b, tail: [-2.1, 1.25], swirl: true, wing: true, plate: [[f0(0, .51)[0] + .022, .515, .52, .11], [r0(0, .53)[0] - .03, .53, .52, .11]] };
  }
  // 개인택시: 사용자가 꾸민 장난감 택시의 사진에서 잰 비율. 흰 차체와 검은 아랫단, 탄소 무늬 보닛, 튀어나오는 전조등, 노란 택시 딱지, 지붕의 마름모 표시등
  {
    const b = CARS.taxi.base / 2, wr = .3, R = .345, HW = .81, d = [], p = [], G = [], C1 = [], front = [], rear = [], bl = [[], []], BK = '#101113', CL = '#1b1c1f', GL = '#4d3a37', CU = '#a8573a', X0 = -2.05, X1 = 2.04, low = .21;
    const K = shell({ HW, X0, X1, low, DF: .3, DR: .24, NF: 4.2, NR: 5, soft: .12, eave: .88, bulge: 1.05,
      top: [[X0, .885], [-1.9, .93], [-1.02, 1.235], [-.75, 1.3], [-.4, 1.335], [-.02, 1.32], [.16, 1.27], [.84, .945], [1.4, .865], [1.8, .765], [X1, .69]],
      belt: [[X0, .84], [-1.6, .865], [.75, .855], [1.4, .79], [1.8, .705], [X1, .62]], roof: [[X0, .73], [-1.8, .69], [-1, .6], [0, .565], [.2, .575], [.82, .69], [1.5, .71], [X1, .71]],
      lean: (x, y) => x > 1.7 ? -Math.max(0, y - .57) * .55 * Math.min(1, (x - 1.7) / .3) : 0,
      mod: (x, y, a) => { let X = x, A = a; X += ss(1.8, 1.98, x) * .06 * (1 - ss(.5, .63, y)) - (1 - ss(-1.98, -1.84, x)) * .05 * (1 - ss(.515, .54, y)); if (a > .3) for (const c of [b, -b]) A += .02 * hump(Math.hypot(x - c, Math.max(0, y - wr)) - R - .02, .07) * (1 - ss(.6, .8, y)); return [X, y, A]; } });
    const D = decals(K, [[b, wr, R], [-b, wr, R]]), { patch, seam, S, F, U, sym } = D, f0 = F(1), r0 = F(-1);
    p.push([D.body(), '#fff']); for (const g of D.liner(low)) d.push([g, '#08090a']); d.push([box(1.6, .06, 1.35, 0, .225, 0), '#111316'], [box(3.8, .06, .85, 0, .235, 0), '#111316']);
    for (const z of [1, -1]) {
      const Sd = S(z), P = (L, c, off = .006, h) => d.push([patch(Sd, L, off, h), c]), J = '#0c0d0f', w = .012;
      for (const c of [b, -b]) P(D.ring(c, wr, R, .055, low), CL, .004, .014);
      P([[.81, low], [.79, .43], [-.79, .43], [-.81, low]], CL, .004, .008); P([[.82, .505], [.8, .55], [-.8, .55], [-.82, .505]], BK, .005, .01);   // 검은 아랫단과 옆 몰딩
      P([[-1.6, .505], [-1.6, .545], [-1.84, .545], [-1.84, .505]], BK, .005, .008); P([[-1.6, low], [-1.58, .36], [-1.84, .36], [-1.84, low]], CL, .004, .006); P([[1.58, low], [1.5, .575], [1.8, .575], [1.8, low]], CL, .004, .004);
      // 창 둘: 흰 기둥이 사이에 있고 테두리만 검다
      P([[.66, .87], [.13, 1.215], [-.47, 1.25], [-.55, .87]], BK); P([[-.63, .875], [-.63, 1.24], [-.92, 1.2], [-1.6, .935], [-1.62, .89]], BK);
      G.push([patch(Sd, [[.55, .892], [.11, 1.187], [-.44, 1.22], [-.5, .892]], .011), GL], [patch(Sd, [[-.68, .9], [-.68, 1.208], [-.9, 1.176], [-1.53, .93], [-1.53, .91]], .011), GL]);
      P([[.72, .826], [.7, .868], [-.58, .868], [-.58, .826]], BK, .008);
      d.push([seam(Sd, [[.72, .85], [.74, .7], [.72, .3]], w), J], [seam(Sd, [[-.59, 1.24], [-.59, .3]], w), J], [seam(Sd, [[1.75, .69], [.84, .845]], .008), J], [seam(Sd, [[-1.62, .8], [-1.78, .8], [-1.78, .66], [-1.62, .66], [-1.62, .8]], .006), '#5d6166']);
      P(oval(-.47, .8, .07, .02, 14), BK, .012);
      d.push([pod(.09, .12, .2, .57, .95, z * .96, .5), BK], [box(.06, .04, .16, .57, .9, z * .82), BK], [pod(.02, .09, .16, .525, .95, z * .96, .5), '#5d6a75']);
      for (const c of [b, -b]) d.push([box(.02, .22, .2, c - R - .03, .245, z * (HW - .12)), '#0d0e10']);   // 흙받기
      bl[z > 0 ? 1 : 0].push([patch(Sd, [[1.62, .6], [1.62, .635], [1.82, .625], [1.82, .592]], .012), '#fff']);
    }
    // 앞유리, 검은 해치와 열선이 있는 뒷유리
    d.push([patch(U, [[.86, -.99], [.9, 0, 1], [.86, .99], [.5, .97], [.17, .93], [.12, 0, 1], [.17, -.93], [.5, -.97]], .006, 0, .09), BK]); G.push([patch(U, [[.8, -.9], [.84, 0, 1], [.8, .9], [.5, .88], [.23, .85], [.18, 0, 1], [.23, -.85], [.5, -.88]], .012, 0, .09), GL]);
    for (const w0 of [-.62, .04]) d.push([seam(U, [[.84, w0], [.76, w0 + .62]], .014, .02), '#050607']);
    d.push([patch(U, [[-1.0, -.99], [-1.0, .99], [-1.5, .99], [-2.03, .99], [-2.03, -.99], [-1.5, -.99]], .006, 0, .09), BK], [patch(U, [[-1.12, -.8], [-1.12, .8], [-1.8, .82], [-1.8, -.82]], .009, 0, .09), '#2a2c30']); G.push([patch(U, [[-1.15, -.75], [-1.15, .75], [-1.77, .77], [-1.77, -.77]], .013, 0, .09), GL]);
    for (let i = 0; i < 11; i++) { const x = -1.19 - i * .053; d.push([seam(U, [[x, -.7], [x, 0], [x, .7]], .007, .016), CU]); }
    // 앞: 가로 줄 그릴, 검은 범퍼, 주황 등
    d.push([patch(f0, sym([[0, .575], [1.0, .575], [1.0, .6], [.78, .69], [0, .69]]), .008), BK]); for (const y of [.598, .622, .646]) d.push([seam(f0, [[-.38, y], [0, y], [.38, y]], .007, .016), '#4a4e54']);
    d.push([patch(f0, sym([[0, low], [1.06, low], [1.06, .57], [0, .57]]), .014, .006), CL], [patch(f0, sym([[0, .55], [1.06, .55], [1.06, .572], [0, .572]]), .022, .014), '#26282c'], [patch(f0, sym([[0, .455], [.7, .455], [.7, .515], [0, .515]]), .022), '#08090a']);
    for (let i = -4; i <= 4; i++) d.push([seam(f0, [[i * .105, .46], [i * .105, .51]], .01, .027), '#33363b']);
    d.push([pod(.12, .075, 1.44, f0(0, .69)[0] - .015, .685, 0, .3), BK]);
    // 뒤: 검은 판, 붉은 등, 흰 범퍼
    d.push([patch(r0, sym([[0, .54], [.98, .54], [.98, .74], [.85, .77], [.84, .85], [.8, .884], [0, .884]]), .012), BK], [patch(r0, sym([[0, low], [1.02, low], [1.02, .345], [0, .345]]), .005, .006), CL], [seam(r0, [[-1.0, .5], [0, .5], [1.0, .5]], .008, .006), '#8d9196'], [pod(.09, .035, 1.46, -2.025, .9, 0, .3), BK], [disc(.028, .14, 0, 0, 0, 12).rotateY(Math.PI / 2).translate(-2.1, .23, -.42), '#777c82']);
    [-1, 1].forEach((z, i) => {
      const f = F(1, z), r = F(-1, z);
      front.push([patch(f, [[.4, .3], [.6, .3], [.6, .355], [.4, .355]], .027), '#fff']);
      bl[i].push([patch(f, [[.52, .462], [.73, .462], [.73, .508], [.52, .508]], .03), '#fff'], [patch(r, [[.82, .6], [.94, .6], [.94, .71], [.82, .71]], .024), '#fff']);
      d.push([patch(r, [[.36, .58], [.96, .58], [.96, .73], [.36, .73]], .016), '#3a0c10']); rear.push([patch(r, [[.6, .6], [.8, .6], [.8, .71], [.6, .71]], .024), '#fff'], [patch(r, [[.4, .6], [.58, .6], [.58, .71], [.4, .71]], .022), '#fff']);
    });
    // 딱지: 표면을 따라 붙이고 그림 좌표를 단다. q(점) → [가로, 세로] 0~1
    const uv = (g, q) => { const P = g.attributes.position, L = []; for (let i = 0; i < P.count; i++) L.push(...q(P.getX(i), P.getY(i), P.getZ(i))); g.setAttribute('uv', new T.Float32BufferAttribute(L, 2)); return g; };
    const hood = uv(patch(U, [[.93, -.97], [.95, 0], [.93, .97], [1.4, .97], [1.64, .97], [2.02, .97], [2.02, -.97], [1.64, -.97], [1.4, -.97]], .007, 0, .08), (x, y, z) => [z * 9, x * 9]);
    const note = uv(patch(U, [[1.06, -.33], [1.06, .33], [1.6, .33], [1.6, -.33]], .013, 0, .08), (x, y, z) => [.5 - z / .7, 1 - (x - 1.055) / .55]);
    const sign = [1, -1].map(z => uv(patch(S(z), [[.66, .565], [.66, .815], [-.54, .815], [-.54, .565]], .02, 0, .08), (x, y) => [z > 0 ? (x + .54) / 1.2 : (.66 - x) / 1.2, (y - .565) / .25]));
    const back = uv(patch(r0, sym([[0, .765], [.4, .765], [.4, .87], [0, .87]]), .02, 0, .08), (x, y, z) => [(z + .4) / .8, (y - .765) / .105]);
    for (const s of [-.5, .5]) d.push([seam(U, [[.95, s], [1.98, s]], .01, .01), '#050607'], [disc(.018, .012, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(1.0, .945, s * .55), '#c9ced3']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .2, x, wr, z * (HW - .1), 24), '#17191c'], [disc(wr * .66, .21, x, wr, z * (HW - .1), 24), '#2c2e31']);
    // 그림. 글꼴이 늦게 도착하면 다시 그린다
    let art; const paint = () => {
      if (art) return art; const Y = '#f6dc1d', ink = '#23251f', mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const go = () => { x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = x.lineJoin = 'round'; f(x, w, h); t.needsUpdate = true; }; go(); if (document.fonts) document.fonts.load('80px "Do Hyeon"', '개인경남').then(go, () => 0); return t; }, M = (map, o) => new T.MeshStandardMaterial({ map, roughness: .6, envMapIntensity: .5, ...o }), font = s => `${s}px "Do Hyeon","Noto Sans KR","Noto Sans CJK KR",sans-serif`;
      const weave = mk(64, 64, (x, w) => { x.fillStyle = '#131417'; x.fillRect(0, 0, w, w); x.strokeStyle = '#4c4f55'; x.lineWidth = 5; for (let i = -64; i < 128; i += 16) { x.beginPath(); x.moveTo(i - 8, 72); x.lineTo(i + 72, -8); x.stroke(); } }); weave.wrapS = weave.wrapT = T.RepeatWrapping;
      art = {
        hood: M(weave, { roughness: .32, metalness: .35, envMapIntensity: 1 }),
        note: M(mk(256, 256, x => { x.fillStyle = Y; x.fillRect(0, 0, 256, 256); x.fillStyle = x.strokeStyle = ink; x.font = font(74); x.fillText('TAXI', 128, 56); x.lineWidth = 7; x.strokeRect(112, 92, 32, 24); x.strokeRect(82, 116, 92, 42); x.strokeRect(48, 158, 160, 44); for (const q of [76, 180]) { x.beginPath(); x.arc(q, 180, 12, 0, 7); x.stroke(); } x.strokeRect(54, 202, 18, 34); x.strokeRect(184, 202, 18, 34); })),
        sign: M(mk(768, 160, (x, w, h) => { x.fillStyle = Y; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = ink; x.lineWidth = 8; x.strokeRect(5, 5, w - 10, h - 10); x.font = font(128); x.fillText('경남 00-000', w / 2, h / 2 + 6, w - 60); })),   // 실제 번호 대신 0
        back: M(mk(768, 100, (x, w, h) => { x.fillStyle = Y; x.fillRect(0, 0, w, h); x.fillStyle = ink; x.font = font(92); [...'TAXI'].forEach((c, i) => x.fillText(c, 120 + i * 176, h / 2 + 4)); })),
        lamp: M(mk(256, 160, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#16181b'; x.lineWidth = 9; x.beginPath(); x.moveTo(128, 9); x.lineTo(245, 80); x.lineTo(128, 151); x.lineTo(11, 80); x.closePath(); x.stroke(); x.font = font(66); x.fillText('개인', 128, 84); }), { emissive: '#fff', emissiveIntensity: .12 })
      }; art.lamp.emissiveMap = art.lamp.map; return art;
    };
    const lid = merge([[box(.27, .035, .29, -.135, .012, 0), '#17181b'], [box(.2, .12, .015, -.11, -.05, .137), '#17181b'], [box(.2, .12, .015, -.11, -.05, -.137), '#17181b'], [box(.02, .125, .27, -.03, -.055, 0), '#17181b']]), lens = merge([[box(.015, .095, .225, -.012, -.055, 0), '#fff']]), sg = [];
    { const s = new T.Shape([[0, .2], [.31, .0], [0, -.2], [-.31, 0]].map(q => new T.Vector2(...q))), g = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-.025, 0, 0); sg.push(g.translate(0, .27, 0)); }
    const lampF = [1, -1].map(e => { const g = new T.BufferGeometry(), a = [[0, .2, .5, 1], [.31, 0, 1, .5], [0, -.2, .5, 0], [-.31, 0, 0, .5]]; g.setAttribute('position', new T.Float32BufferAttribute(a.flatMap(q => [e * .027, q[1] + .27, -e * q[0]]), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(a.flatMap(() => [e, 0, 0]), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(a.flatMap(q => [q[2], q[3]]), 2)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; });
    // 차마다 붙이는 것. pop(k): 0이면 전조등을 눕히고 1이면 세운다
    const extra = (hull, head) => {
      const A = paint(); for (const [g, m] of [[hood, A.hood], [note, A.note], [sign[0], A.sign], [sign[1], A.sign], [back, A.back]]) hull.add(new T.Mesh(g, m));
      const top = new T.Group(); top.position.set(-.22, 1.322, 0); top.scale.setScalar(.84); top.add(new T.Mesh(merge([...sg.map(g => [g, '#f4f5f6']), [box(.05, .1, .2, 0, .05, 0), '#f4f5f6'], [box(.22, .02, .34, 0, .01, 0), '#e8eaec'], [box(.23, .006, .35, 0, .003, 0), '#16181b']]), partMat)); for (const g of lampF) top.add(new T.Mesh(g, A.lamp)); hull.add(top);
      const L = [1, -1].map(z => { const o = new T.Group(), q = new T.Group(), y = K.Q(1.66, 2.4, 1)[1]; o.position.set(1.65, y, z * .54); o.rotation.z = -.27; q.position.x = 0; const a = new T.Mesh(lid, partMat); a.castShadow = true; q.add(a, new T.Mesh(lens, head)); q.children.forEach(m => m.position.x = .27); o.add(q); hull.add(o); return o; });
      const pop = k => { for (const o of L) o.rotation.z = -.27 + k * .52; A.lamp.emissiveIntensity = .12 + k * .5; }; pop(0); return { pop };
    };
    geo.taxi = { paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge([[box(.01, .01, .01, 0, .3, 0), '#888']]), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .02, b, tail: [-1.95, .9], eight: true, amber: true, extra, plate: [[f0(0, .33)[0] + .035, .33, .4, .1], [r0(0, .64)[0] - .025, .645, .36, .1]] };
  }
  // 경광등: 받침, 빨간 등, 파란 등
  const lamps = w => [[[box(.24, .05, w, 0, .025, 0), '#22262b'], [box(.18, .09, .16 * w, 0, .09, 0), '#e9edf0']], [[box(.2, .12, .38 * w, 0, .11, .29 * w), '#fff']], [[box(.2, .12, .38 * w, 0, .11, -.29 * w), '#fff']]].map(merge);
  // 각진 가족용 SUV: 공개 카탈로그의 도면에서 잰 비율. 전장 4,830, 전폭 1,900, 전고 1,720, 축간거리 2,815mm
  {
    const b = CARS.boxy.base / 2, wr = .377, HW = .945, d = [], p = [], DK = '#101114', GL = '#1a222b', BK = '#17191d';
    const K = shell({ HW, X0: -2.46, X1: 2.37, DF: .3, DR: .24, NF: 3.4, NR: 4.2, soft: .15, eave: .93, bulge: 1.05,
      top: [[-2.46, 1.66], [-2, 1.705], [-1, 1.722], [-.1, 1.715], [.24, 1.685], [1.06, 1.2], [1.5, 1.16], [2, 1.12], [2.24, 1.07], [2.37, 1.035]],
      belt: [[-2.46, 1.25], [0, 1.225], [.95, 1.185], [1.12, 1.13], [2, 1.05], [2.37, 1.0]], roof: [[-2.46, .66], [-1, .68], [.24, .66], [1.06, .8], [2.37, .82]],
      lean: (x, y) => x < -1.7 ? Math.max(0, y - 1.24) * .42 * Math.min(1, (-1.7 - x) / .5) : x > 2 ? -Math.max(0, y - .75) * .1 * Math.min(1, (x - 2) / .3) : 0 });
    const arch = (c, k, h, z, off) => K.under([[c - .56 * k, .5], [c - .5 * k, .68 + h], [c - .29 * k, .89 + h], [c + .3 * k, .89 + h], [c + .5 * k, .68 + h], [c + .56 * k, .5]], .23, z, off);
    p.push([K.body(), '#fff']);
    for (const z of [1, -1]) {
      for (const c of [b, -b]) { p.push([arch(c, 1.27, .11, z, .045), '#fff']); d.push([arch(c, 1, 0, z, .058), DK], [disc(wr + .05, .1, c, wr + .01, z * (HW - .045), 32), '#0a0a0c']); }
      d.push([K.quad([-.9, .235], [.9, .235], [.9, .54], [-.9, .54], z, .02, 16, 3), DK], [K.quad([-.8, .4], [.82, .4], [.82, .45], [-.8, .45], z, .03, 16, 1), '#8f959b'], [K.quad([-2.38, .235], [-1.82, .235], [-1.88, .6], [-2.38, .6], z, .013, 5, 3), DK], [K.quad([1.9, .235], [2.26, .235], [2.26, .33], [1.94, .33], z, .015, 4, 2), DK]);
      // 옆유리: 검은 띠 하나에 창 세 칸
      d.push([K.quad([-2.3, 1.262], [.98, 1.215], [.27, 1.645], [-2.2, 1.65], z, .008, 30, 8), BK]);
      const W = (a, b, c, e) => d.push([K.quad(a, b, c, e, z, .015), '#38485a']);
      W([-.1, 1.255], [.62, 1.255], [.2, 1.6], [-.17, 1.615]); W([-.98, 1.27], [-.32, 1.265], [-.32, 1.62], [-.98, 1.625]); W([-1.86, 1.3], [-1.5, 1.3], [-1.52, 1.61], [-1.86, 1.61]);
      for (const x of [-1.32, -2.06]) d.push([K.quad([x - .06, 1.295], [x + .06, 1.295], [x + .05, 1.62], [x - .05, 1.62], z, .016, 2, 5), '#4a5057']);
      for (const x of [.9, -.2, -1.27]) d.push([K.quad([x - .006, .54], [x + .006, .54], [x + .006, 1.2], [x - .006, 1.2], z, .006, 1, 8), '#2a2420']);
      for (const x of [.02, -1.08]) { d.push([K.quad([x - .15, 1.1], [x + .13, 1.1], [x + .13, 1.15], [x - .15, 1.15], z, .006, 4, 2), '#2a2420']); p.push([box(.27, .035, .035, x, 1.115, z * (HW + .012)), '#fff']); }
      d.push([box(.08, .1, .12, .74, 1.17, z * .96), DK]); p.push([new T.SphereGeometry(.13, 14, 10).scale(.62, .78, 1.05).translate(.72, 1.27, z * 1.04), '#fff']);
      d.push([box(2.1, .045, .05, -1.05, 1.775, z * .63), '#17181b']); for (const x of [-2, -1.05, -.1]) d.push([box(.16, .07, .045, x, 1.73, z * .63), '#17181b']);
      d.push([K.band(1, z * .7, z * .84, .4, .71, .012), DK], [K.quad([1.94, .85], [2.28, .84], [2.28, 1.02], [1.99, 1.02], z, .008, 4, 3), '#1c2126']);
      d.push([K.quad([-2.38, .77], [-1.86, .77], [-2, .9], [-2.38, .9], z, .009, 8, 3), '#6d1020']);
    }
    // 앞유리와 뒷유리
    d.push([sheet((u, v) => { const x = 1.03 - .74 * v, w = u * 2 - 1, q = K.Q(x, 2 + (1 - Math.abs(w)) * .999, w < 0 ? -1 : 1); return q; }, 28, 12, .008, 0, .6), GL]);
    d.push([K.band(-1, -.735, .735, 1.27, 1.6, .012), BK], [K.band(-1, -.6, .6, 1.31, 1.55, .018), '#33424f']);
    p.push([new T.BoxGeometry(.4, .04, 1.2).rotateZ(.1).translate(-2.18, 1.685, 0), '#fff']); d.push([box(.03, .025, .5, -2.375, 1.65, 0), '#7d1420'], [new T.ConeGeometry(.05, .1, 4).translate(-1.95, 1.77, 0), DK]);
    // 앞: 검은 그릴, 가운데를 가르는 불빛 한 줄, 양끝 H자 등
    d.push([K.band(1, -.944, .944, .84, 1.02, .009, 44), DK]);
    for (const y of [.862, .888, .955, .981]) for (let i = -9; i <= 9; i++) d.push([K.band(1, i * .058 - .02, i * .058 + .02, y - .007, y + .007, .014, 1), '#3a3f45']);
    d.push([K.band(1, -.64, .64, .6, .72, .01), DK], [K.band(1, -.66, .66, .3, .49, .01), DK], [K.band(1, -.944, .944, .22, .33, .016, 44), DK], [K.band(1, -.5, .5, .25, .29, .024), '#8f959b']);
    for (const y of [.35, .39, .43]) d.push([K.band(1, -.6, .6, y, y + .012, .016), '#3a3f45']);
    const front = [[K.band(1, -.56, .56, .926, .94, .018), '#fff']], rear = [], bl = [-1, 1].map(() => []);
    [-1, 1].forEach((z, i) => {
      const F = (a, c, y0, y1) => front.push([K.band(1, z * a, z * c, y0, y1, .02, 6), '#fff']), R = (a, c, y0, y1) => rear.push([K.band(-1, z * a, z * c, y0, y1, .02, 6), '#fff']);
      F(.6, .645, .955, 1.005); F(.6, .645, .86, .91); F(.79, .84, .955, 1.005); F(.79, .84, .86, .91); F(.6, .84, .922, .943);
      R(.36, .43, .848, .88); R(.36, .43, .79, .822); R(.72, .79, .848, .88); R(.72, .79, .79, .822); R(.4, .75, .828, .842); R(.35, .84, .6, .618);
      d.push([K.band(-1, z * .33, z * .944, .77, .9, .01), '#4a0c18'], [K.band(-1, z * .34, z * .86, .59, .645, .012), '#6d1020']);
      bl[i].push([K.band(1, z * .66, z * .77, .925, .94, .026, 6), '#fff'], [K.band(-1, z * .56, z * .84, .624, .642, .022, 6), '#fff'], [box(.03, .03, .12, .79, 1.28, z * 1.12), '#fff']);
    });
    d.push([K.band(-1, -.33, .33, .77, .9, .01), '#23262a'], [K.band(-1, -.88, .88, 1.055, 1.068, .006), '#5a5048'], [K.band(-1, -.944, .944, .235, .6, .014, 44), DK], [K.band(-1, -.34, .34, .56, .65, .013), DK], [K.band(-1, -.8, .8, .5, .53, .022), '#8f959b'], [box(4.2, .08, 1.6, 0, .24, 0), DK], [box(.1, .07, .15, -2.44, .3, .55), '#8f959b']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .24, x, wr, z * (HW - .1), 24), '#17191c'], [disc(wr * .74, .25, x, wr, z * (HW - .1), 24), '#8f959b']);
    // 경찰차 옷: 띠는 바퀴 덮개 뒤로 들어가고, 경광등은 지붕 앞쪽에 얹는다
    const suit = []; for (let i = 0; i < 14; i++) { const x1 = 1.9 - i * .3, x0 = x1 - .29, L = []; for (const z of [1, -1]) L.push([K.quad([x0, .8], [x1, .8], [x1, .97], [x0, .97], z, .014, 4, 3), '#1c4fb4'], [K.quad([x0, .755], [x1, .755], [x1, .786], [x0, .786], z, .015, 4, 1), '#ffd12e']); suit.push({ x: x1, g: merge(L) }); }
    const dome = lamps(1.24);
    geo.boxy = { suit, dome, cop: { top: [-.2, 1.722], side: [.35, .655, .46, .2], hood: [1.62, 1.172, .74, .32, -.1] }, paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .02, b, tail: [-2.3, 1.55], spokes: true, plate: [[2.4, .545, .52, .11], [-2.485, .54, .52, .11]] };
  }
  // 1990년대 국민 경차: 전장 3,340, 전폭 1,400, 전고 1,395, 축간거리 2,335mm (공개 제원)
  {
    const b = CARS.mini.base / 2, wr = .262, HW = .695, d = [], p = [], DK = '#1c1e21', GL = '#27323c', BM = '#2a2d31';
    const K = shell({ HW, X0: -1.63, X1: 1.66, DF: .22, DR: .16, NF: 3, NR: 4, low: .2, soft: .2, eave: .92, bulge: 1.1,
      top: [[-1.63, 1.3], [-1.35, 1.365], [-.7, 1.395], [0, 1.385], [.22, 1.35], [.86, .9], [1.3, .845], [1.55, .79], [1.66, .73]],
      belt: [[-1.63, .86], [0, .845], [.75, .825], [.95, .8], [1.66, .7]], roof: [[-1.63, .53], [-.7, .55], [.22, .53], [.86, .6], [1.66, .6]],
      lean: (x, y) => x < -1.1 ? Math.max(0, y - .84) * .42 * Math.min(1, (-1.1 - x) / .4) : 0 });
    p.push([K.body(), '#fff']);
    for (const z of [1, -1]) {
      for (const c of [b, -b]) { p.push([K.under([[c - .36, .3], [c - .31, .5], [c - .17, .61], [c, .64], [c + .17, .61], [c + .31, .5], [c + .36, .3]], .2, z, .014), '#fff']); d.push([disc(wr + .032, .08, c, wr + .012, z * (HW - .046), 32), '#0c0d0f']); }
      const W = (...q) => d.push([K.quad(...q, z, .008), GL]);
      W([-.13, .875], [.72, .875], [.22, 1.29], [-.17, 1.315]); W([-.93, .885], [-.2, .88], [-.24, 1.315], [-.9, 1.32]); W([-1.4, .9], [-.99, .89], [-.97, 1.33], [-1.23, 1.315]);
      for (const x of [.74, -.165, -.96]) d.push([K.quad([x - .005, .26], [x + .005, .26], [x + .005, .87], [x - .005, .87], z, .005, 1, 8), '#3c3f42']);
      d.push([K.quad([-.74, .43], [.74, .43], [.74, .485], [-.74, .485], z, .016, 16, 1), BM]);
      for (const x of [-.02, -.78]) d.push([box(.15, .03, .025, x, .765, z * (HW + .004)), DK]);
      d.push([box(.05, .1, .15, .62, .93, z * (HW + .04)), DK], [K.quad([-1.6, .488], [-1.18, .488], [-1.18, .5], [-1.6, .5], z, .012, 6, 1), DK], [K.quad([1.24, .465], [1.6, .465], [1.6, .477], [1.24, .477], z, .012, 6, 1), DK]);
    }
    d.push([sheet((u, v) => { const w = u * 2 - 1; return K.Q(.82 - .55 * v, 2 + (1 - Math.abs(w)) * .999, w < 0 ? -1 : 1); }, 24, 10, .007, 0, .6), GL]);
    d.push([K.band(-1, -.52, .52, .9, 1.27, .01), GL]);
    // 앞: 네모난 전조등 사이의 얇은 그릴, 검은 범퍼
    p.push([K.band(1, -.69, .69, .2, .475, .035, 40), '#fff'], [K.band(-1, -.69, .69, .2, .5, .035, 40), '#fff']);
    d.push([K.band(1, -.36, .36, .6, .63, .008), DK], [K.band(1, .02, .4, .33, .43, .042), '#111316'], [K.band(1, -.69, .69, .47, .482, .033, 40), DK], [K.band(-1, -.69, .69, .496, .508, .033, 40), DK]);
    for (const y of [.352, .38, .408]) d.push([K.band(1, .03, .39, y - .004, y + .004, .046), '#4a4f54']);
    d.push([K.band(-1, -.5, .5, .845, .852, .005), '#3c3f42'], [box(2.9, .06, 1.15, 0, .21, 0), DK]);
    const front = [], rear = [], bl = [-1, 1].map(() => []);
    [-1, 1].forEach((z, i) => {
      d.push([K.band(1, z * .37, z * .69, .5, .69, .008), '#8d949b']); front.push([K.band(1, z * .385, z * .66, .515, .675, .014, 10), '#fff']);
      rear.push([K.band(-1, z * .53, z * .69, .61, .82, .012, 8), '#fff']);
      bl[i].push([K.band(1, z * .46, z * .61, .345, .385, .045, 6), '#fff'], [K.band(-1, z * .53, z * .69, .525, .605, .012, 6), '#fff']);
    });
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .15, x, wr, z * (HW - .08), 24), '#17191c'], [disc(wr * .66, .16, x, wr, z * (HW - .08), 24), '#b9bec3']);
    // 경찰차 옷: 옆면 띠를 앞에서 뒤로 여러 장으로 나눠 한 장씩 뒤집으며 입힌다
    const suit = []; for (let i = 0; i < 12; i++) { const x1 = 1.56 - i * .26, x0 = x1 - .25, L = []; for (const z of [1, -1]) { L.push([K.quad([x0, .665], [x1, .665], [x1, .8], [x0, .8], z, .012, 3, 3), '#1c4fb4'], [K.quad([x0, .63], [x1, .63], [x1, .658], [x0, .658], z, .013, 3, 1), '#ffd12e']); } suit.push({ x: x1, g: merge(L) }); }
    const dome = lamps(1);
    geo.mini = { suit, dome, cop: { top: [-.35, 1.385], side: [.3, .565, .42, .18], hood: [1.22, .872, .6, .26, -.13] }, paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW, b, tail: [-1.5, 1.25], tin: true, plate: [[1.703, .36, .335, .17, -.19], [-1.672, .36, .335, .17]], old: true };
  }
  // 2인승 로보캡: 실제 사진에서 잰 옆모습. 폭 1,753, 높이 1,407mm는 공개 수치, 전장과 축간거리는 사진으로 추정
  {
    const b = CARS.cab.base / 2, wr = .368, HW = .872, d = [], p = [], DK = '#0c0d0f', GL = '#11161c', LN = '#2b2619';
    const K = shell({ HW, X0: -2.13, X1: 2.12, DF: .56, DR: .2, NF: 2.35, NR: 3.6, low: .2, soft: .22, eave: .84, bulge: 1.5,
      top: [[-2.13, .93], [-1.75, 1.05], [-1.24, 1.2], [-.9, 1.292], [-.6, 1.355], [-.3, 1.392], [-.05, 1.4], [.15, 1.38], [.38, 1.3], [.75, 1.105], [1.08, .925], [1.45, .81], [1.8, .695], [2.12, .56]],
      belt: [[-2.13, .885], [-1.5, .975], [-.8, 1.0], [0, .96], [.7, .9], [1.08, .85], [1.6, .71], [2.12, .535]], roof: [[-2.13, .84], [-1.75, .7], [-1.1, .55], [-.3, .52], [.25, .54], [.75, .64], [1.08, .7], [1.6, .76], [2.12, .84]],
      lean: (x, y) => x < -1.8 ? (y - .9) * -.16 * Math.min(1, (-1.8 - x) / .3) : 0 });
    p.push([K.body(), '#fff']);
    for (const z of [1, -1]) {
      for (const c of [b, -b]) d.push([disc(wr + .042, .12, c, wr + .015, z * (HW - .055), 40), DK]);
      // 활처럼 휜 좁은 옆유리. 뒤끝이 뾰족하다
      const arc = [[-1.36, 1.075, 1.09], [-1.15, 1.05, 1.155], [-.8, 1.03, 1.235], [-.4, 1.015, 1.3], [0, 1, 1.32], [.3, .985, 1.25], [.6, .965, 1.115], [.86, .945, .965]], at = (x, k) => { let i = 0; while (i < arc.length - 2 && x > arc[i + 1][0]) i++; const [a, c] = [arc[i], arc[i + 1]]; return a[k] + (c[k] - a[k]) * (x - a[0]) / (c[0] - a[0]); };
      const pane = (x0, x1, off, c, m = 0) => d.push([sheet((u, v) => { const x = x0 + (x1 - x0) * u, y0 = at(x, 1) + m, y1 = Math.max(y0, at(x, 2) - m); return K.Q(x, K.S(x, y0 + (y1 - y0) * v), z); }, 30, 6, off, 0, .6), c]);
      pane(-1.36, .86, .008, DK); pane(-1.2, -.56, .013, '#26323d', .018); pane(-.47, .78, .013, '#26323d', .018);
      const line = L => { for (let i = 1; i < L.length; i++) { const [a, c] = [L[i - 1], L[i]]; d.push([K.quad([c[0], c[1]], [c[0] + .012, c[1]], [a[0] + .012, a[1]], [a[0], a[1]], z, .005, 1, 5), LN]); } };
      line([[-.52, 1.015], [-.5, .8], [-.43, .5], [-.36, .29]]); line([[.9, .92], [.9, .7], [.82, .45], [.74, .29]]);
      d.push([K.quad([-.98, .2], [.98, .2], [.98, .285], [-.98, .285], z, .012, 20, 2), DK], [K.quad([-2.12, .2], [-1.72, .2], [-1.77, .47], [-2.12, .47], z, .012, 8, 3), DK]);
      d.push([K.quad([1.02, .79], [1.1, .78], [1.09, .8], [1.03, .81], z, .008, 2, 1), DK]);
    }
    d.push([sheet((u, v) => { const w = u * 2 - 1, x = 1.05 - .98 * v - .1 * w * w * (1 - v); return K.Q(x, 2 + (1 - Math.abs(w)) * .999, w < 0 ? -1 : 1); }, 32, 18, .008, 0, .6), GL]);
    // 앞: 보닛 끝의 가는 틈과 양끝으로 치켜 올라간 얇은 등, 앞으로 내민 검은 받침
    const slit = (z0, z1, h0, h1, off) => sheet((u, v) => { const z = z0 + (z1 - z0) * u, a = Math.abs(z) / HW, t = Math.asin(Math.pow(Math.min(.9999, a), 1.175)), x = 1.56 + .56 * Math.pow(Math.cos(t), .85), y = .485 + .2 * a * a + h0 + (h1 - h0) * v; return [x, y, z]; }, 40, 2, off, 0, .5);
    d.push([slit(-.8, .8, 0, .018, .012), DK], [K.band(1, -.84, .84, .2, .285, .03, 40), DK], [new T.CylinderGeometry(.86, .86, .035, 40, 1, false, 0, Math.PI).scale(.68, 1, 1).translate(1.6, .205, 0), DK]);
    const front = [], rear = [[K.band(-1, -.868, .868, .815, .85, .012, 50), '#fff']], bl = [];
    for (const z of [-1, 1]) {
      d.push([slit(...(z > 0 ? [.42, .83] : [-.83, -.42]), -.006, .05, .014), DK]); front.push([slit(...(z > 0 ? [.46, .8] : [-.8, -.46]), .014, .03, .022), '#fff']);
      bl.push([[K.quad([1.62, .3], [1.655, .3], [1.655, .5], [1.62, .5], z, .012, 1, 4), '#fff'], [K.band(-1, z * .62, z * .85, .822, .843, .018, 8), '#fff']]);
    }
    // 뒤: 끝을 가로지르는 붉은 한 줄, 창 없는 뒷면, 두꺼운 검은 범퍼
    d.push([K.band(-1, -.871, .871, .852, .885, .008, 50), DK], [K.band(-1, -.871, .871, .2, .475, .016, 50), DK], [K.band(-1, -.4, .4, .3, .42, .022, 10), '#1b1d20'], [box(3.7, .06, 1.5, 0, .2, 0), DK]);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .2, x, wr, z * (HW - .085), 28), '#17191c'], [disc(wr * .83, .21, x, wr, z * (HW - .085), 28), '#8a7446']);
    // 경찰차 옷: 창 아래 선을 따라 비스듬히 흐르는 띠. 뒷바퀴 덮개 위를 지나고 앞바퀴 앞에서 끝난다
    const suit = [], sy = x => .745 - .04 * x; for (let i = 0; i < 12; i++) { const x1 = .94 - i * .24, x0 = x1 - .23, L = []; for (const z of [1, -1]) L.push([K.quad([x0, sy(x0)], [x1, sy(x1)], [x1, sy(x1) + .085], [x0, sy(x0) + .085], z, .013, 4, 3), '#1c4fb4'], [K.quad([x0, sy(x0) + .1], [x1, sy(x1) + .1], [x1, sy(x1) + .122], [x0, sy(x0) + .122], z, .014, 4, 1), '#ffd12e']); suit.push({ x: x1, g: merge(L) }); }
    const dome = lamps(.92);
    geo.cab = { suit, dome, cop: { top: [-.12, 1.398], side: [.2, .55, .46, .2], hood: [1.42, .838, .6, .26, -.315] }, paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .005, b, tail: [-2, .85], aero: true, plate: [[2.135, .385, .46, .1], [-2.09, .36, .46, .1]] };
  }
  // 은빛 강철트럭: 사용자가 꾸민 경찰 모형차 사진에서 잰 비율. 축간거리 3,635, 높이 약 1,790mm는 공개 수치. 평평한 판만으로 된 차체라 꼭짓점을 그대로 잇는다
  {
    const b = CARS.steel.base / 2, wr = .445, p = [], d = [], G = [], front = [], rear = [], bl = [[], []], BK = '#141517', DK = '#0b0c0d', GL = '#0c0d11', LN = '#4b4f53';
    const cr = x => 1.1 + (2.34 - x) * .0359, zs = (x, y) => .955 - (cr(x) - y) * .12, hoodY = x => 1.79 - (x - .26) * .3317, roofY = x => 1.79 - (.26 - x) * .1558;
    const A = [.26, 1.79, .7], P1 = [2.34, 1.1, .955], P2 = [2.6, hoodY(2.6), .68], CR = [-2.95, 1.29, .955];
    // 평면 조각: L은 모양을 나눌 2차원 점, f는 3차원 자리. 바깥(가운데에서 먼 쪽)을 보게 뒤집는다
    const flat = (L, f, uv) => {
      const P = L.map(q => f(...q)), I = T.ShapeUtils.triangulateShape(L.map(q => new T.Vector2(q[0], q[1])), []), v = [], n = [], t = [], a = new T.Vector3(), c = new T.Vector3(), o = new T.Vector3(), N = new T.Vector3();
      for (const i of I) { let k = i; a.fromArray(P[k[0]]); c.fromArray(P[k[1]]).sub(a); o.fromArray(P[k[2]]).sub(a); N.crossVectors(c, o).normalize(); if (N.x * a.x * .35 + N.y * (a.y - .8) + N.z * a.z < 0) { k = [k[0], k[2], k[1]]; N.negate(); } for (const j of k) { v.push(...P[j]); n.push(N.x, N.y, N.z); if (uv) t.push(...uv[j]); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); return g;
    };
    const UN = new T.Vector3(...P1).sub(new T.Vector3(...A)).cross(new T.Vector3(...CR).sub(new T.Vector3(...A))).normalize(), zu = (x, y) => A[2] - (UN.x * (x - A[0]) + UN.y * (y - A[1])) / UN.z;   // 창이 있는 윗면
    const low = (z, off = 0) => (x, y) => [x, y, z * (zs(x, y) + off)], upp = (z, off = 0) => (x, y) => [x, y, z * (zu(x, y) + off)], hood = (off = 0) => (x, z) => [x, hoodY(x) + off, z], roof = (off = 0) => (x, z) => [x, roofY(x) + off, z];
    p.push([flat([[A[0], -.7], [P1[0], -.955], [P2[0], -.68], [P2[0], .68], [P1[0], .955], [A[0], .7]], hood()), '#fff'], [flat([[A[0], -.7], [A[0], .7], [CR[0], .955], [CR[0], -.955]], roof()), '#fff']);
    // 앞유리, 지붕 유리, 짐칸 덮개
    G.push([flat([[.27, -.62], [1.74, -.79], [1.83, -.4], [1.85, 0], [1.83, .4], [1.74, .79], [.27, .62]], hood(.008)), GL], [flat([[.25, -.62], [.25, .62], [-.94, .72], [-.94, -.72]], roof(.008)), GL]);
    d.push([flat([[-1.1, -.73], [-1.1, .73], [-2.82, .86], [-2.82, -.86]], roof(.008)), DK]); for (let i = 0; i < 12; i++) { const x = -1.2 - i * .135; d.push([flat([[x, -.72], [x, .72], [x - .012, .72], [x - .012, -.72]], roof(.011)), '#2b2e32']); }
    d.push([flat([[1.8, -.05], [1.82, -.05], [1.72, .62], [1.7, .62]], hood(.014)), '#050607']);
    for (const z of [1, -1]) {
      p.push([flat([[P1[0], P1[1]], [CR[0], CR[1]], [A[0], A[1]]], upp(z)), '#fff']);
      p.push([flat([[2.34, 1.1], [2.33, .75], [2.29, .75], [2.1, .99], [1.53, .99], [1.19, .66], [1.17, .49], [-1.17, .49], [-1.21, .62], [-1.57, .98], [-2.15, .98], [-2.36, .76], [-2.86, .76], [-2.95, 1.29]], low(z)), '#fff']);
      const W = (L, off, c, a) => a.push([flat(L, upp(z, off)), c]), w = x => cr(x) + .045;
      W([[1.86, w(1.86)], [.3, 1.725], [.1, 1.7], [-.92, 1.525], [-.98, w(-.98)]], .006, DK, d); W([[1.6, w(1.6) + .02], [.3, 1.7], [.13, 1.678], [.13, w(.13) + .02]], .011, '#1a1e24', G); W([[.05, w(.05) + .02], [.05, 1.664], [-.89, 1.503], [-.94, w(-.94) + .02]], .011, '#1a1e24', G);
      for (const [x0, y0, x1, y1] of [[1.2, .5, 1.13, 1.14], [.09, .5, .09, 1.18], [-.93, .5, -.96, 1.21]]) d.push([flat([[x0, y0], [x0 + .013, y0], [x1 + .013, y1], [x1, y1]], low(z, .004)), LN]);
      d.push([flat([[2.33, cr(2.33) - .004], [-2.94, cr(-2.94) - .004], [-2.94, cr(-2.94) - .012], [2.33, cr(2.33) - .012]], low(z, .003)), '#84888b']);
      // 각진 바퀴 덮개: 겉판과, 두께를 보이는 바깥 테와 안쪽 테
      for (const c of [b, -b]) {
        const m = c > 0 ? 1 : -1, O = [[.55, .5], [.52, .72], [.3, 1.02], [-.3, 1.02], [-.65, .67], [-.67, .4]].map(([x, y]) => [c + x * m, y]), I = [[.46, .5], [.45, .7], [.25, .945], [-.25, .945], [-.52, .66], [-.55, .4]].map(([x, y]) => [c + x * m, y]), K1 = low(z, .055), K0 = low(z, -.01), K2 = low(z, -.3);
        d.push([flat([...O, ...[...I].reverse()], K1), BK]);
        const lip = (L, F, s, col) => { for (let i = 1; i < L.length; i++) { const q = [K1(...L[i - 1]), K1(...L[i]), F(...L[i]), F(...L[i - 1])], t = [q[0], q[1], q[2], q[0], q[2], q[3]], a = new T.Vector3(...q[1]).sub(new T.Vector3(...q[0])), e = new T.Vector3(...q[2]).sub(new T.Vector3(...q[0])), n = a.cross(e).normalize(), mid = [(q[0][0] + q[1][0]) / 2 - c, (q[0][1] + q[1][1]) / 2 - .5], v = n.x * mid[0] + n.y * mid[1] > 0 === s > 0; if (!v) n.negate(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute((v ? t : [t[0], t[2], t[1], t[3], t[5], t[4]]).flat(), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(t.flatMap(() => [n.x, n.y, n.z]), 3)); d.push([g, col]); } };
        lip(O, K0, 1, '#1c1e20'); lip(I, K2, -1, '#08090a');
      }
      d.push([box(2.36, .12, .1, 0, .43, z * .9), BK]);
      d.push([box(.05, .16, .16, 1.3, 1.31, z * 1.04), BK], [box(.05, .03, .16, 1.32, 1.23, z * .93), BK], [box(.012, .12, .12, 1.27, 1.31, z * 1.04), '#5d6a75']);
      bl[z > 0 ? 1 : 0].push([box(.02, .05, .012, 1.3, 1.31, z * 1.125), '#fff'], [box(.012, .05, .1, -2.957, 1.16, z * .8), '#fff']);
    }
    // 앞얼굴: 가운데 판과 양옆으로 꺾인 판. band는 [가운데 위, 옆 위, 가운데 아래, 옆 아래] 높이
    const nose = (t0, t1, u0, u1, o0, o1, col, a, s0 = 0, s1 = 1) => {
      const pt = (k, y, o) => { const x = P1[0] + (P2[0] - P1[0]) * k, z = P1[2] + (P2[2] - P1[2]) * k; return [x + o, y, z + o * .5]; }, mix = (a, b, k) => a + (b - a) * k;
      for (const z of [1, -1]) { const Q = [[s0, 0], [s1, 0], [s1, 1], [s0, 1]]; a.push([flat(Q, (k, v) => { const [x, y, w] = pt(k, v ? mix(u1, u0, k) : mix(t1, t0, k), v ? o1 : o0); return [x, y, z * w]; }), col]); }
      if (s1 === 1) a.push([flat([[-1, 0], [1, 0], [1, 1], [-1, 1]], (k, v) => { const [x, y, w] = pt(1, v ? u0 : t0, v ? o1 : o0); return [x, y, k * w]; }), col]);
    };
    const n0 = P2[1], n1 = P1[1]; nose(n0, n1, .7, .75, 0, -.02, '#fff', p); nose(n0 - .012, n1 - .012, n0 - .065, n1 - .065, .004, .004, DK, d, .06); nose(n0 - .034, n1 - .034, n0 - .045, n1 - .045, .009, .009, '#fff', front, .09);
    nose(.72, .77, .7, .75, .05, .055, BK, d); nose(.7, .75, .56, .6, .055, .05, BK, d); nose(.56, .6, .44, .48, .05, -.1, DK, d); nose(.722, .772, .718, .768, -.03, .05, '#24262a', d);
    nose(.9, .9, .82, .82, .003, 0, '#2a2c30', d, .3, .66); nose(.888, .888, .832, .832, .008, .005, '#fff', front, .34, .62);
    // 뒤: 곧게 선 짐칸 문, 가로지르는 붉은 등, 끝이 들린 검은 범퍼
    const tail = (off = 0) => (z, y) => [-2.95 + (1.29 - y) * .17 - off, y, z], q4 = (z0, z1, y0, y1) => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
    p.push([flat([[-.955, 1.29], [.955, 1.29], [.89, .76], [-.89, .76]], tail()), '#fff']);
    d.push([flat(q4(-.87, .87, 1.075, 1.235), tail(.004)), '#2a0608'], [flat(q4(-.88, .88, 1.244, 1.25), tail(.004)), LN]); rear.push([flat(q4(-.86, .86, 1.085, 1.225), tail(.008)), '#fff']);
    for (const z of [1, -1]) for (const [q, r] of [[.75, .05], [.6, .026]]) d.push([disc(r, .01, 0, 0, 0, 18).rotateY(Math.PI / 2).translate(-2.973, 1.155, z * q), '#4a0a0e']);
    d.push([side([[-2.36, .5], [-2.34, .73], [-2.92, .75], [-3.0, .72], [-2.97, .57], [-2.6, .47]], 1.84, .008), BK], [box(5.0, .3, 1.36, -.15, .62, 0), DK], [box(4.85, .3, 1.1, -.15, .85, 0), DK], [box(3.0, .3, 1.7, 0, .56, 0), DK], [box(.25, .3, 1.6, 2.42, .62, 0), DK]);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .28, x, wr, z * .77, 24), '#17191c'], [disc(wr * .6, .285, x, wr, z * .77, 20), '#26282b']);
    // 경찰 스티커. 그림을 그려 평면에 붙인다. 방패는 실제 문양이 아니라 새로 그린 것
    const flatUV = (L, f, u) => flat(L, f, u), quadUV = (x0, x1, y0, y1, f, flip) => flatUV([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, flip ? [[1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 1]]);
    let art; const draw = () => {
      if (art) return art; const BL = '#1f56b5', OR = '#e9a04a', F = '"Do Hyeon","Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif', mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const go = () => { x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; f(x, w, h); t.needsUpdate = true; }; go(); if (document.fonts) document.fonts.load('80px "Do Hyeon"', '경찰형사기동순찰과학수사').then(go, () => 0); return new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2 }); };
      const strip = r => mk(1536, 112, (x, w, h) => {      // r: 앞이 오른쪽인 면
        const X = q => r ? w - q : q; x.beginPath(); x.moveTo(X(46), 0); x.lineTo(X(w), 0); x.lineTo(X(w), h); x.lineTo(X(0), h); x.closePath(); x.fillStyle = OR; x.fill(); x.beginPath(); x.moveTo(X(50), 9); x.lineTo(X(w), 9); x.lineTo(X(w), h - 9); x.lineTo(X(15), h - 9); x.closePath(); x.fillStyle = BL; x.fill();
        x.fillStyle = '#fff'; x.font = `70px ${F}`; x.fillText('형사', X(464), h / 2 + 4); x.font = `900 62px Roboto,Arial,sans-serif`; x.fillText('POLICE', X(1310), h / 2 + 4);
        for (const q of [625, 745]) { x.strokeStyle = '#10131a'; x.lineWidth = 17; x.strokeRect(X(q) - 42, h / 2 - 10, 84, 20); x.strokeStyle = '#eef0f2'; x.lineWidth = 9; x.strokeRect(X(q) - 42, h / 2 - 10, 84, 20); }
      });
      const label = s => mk(384, 112, (x, w, h) => { x.fillStyle = BL; x.fillRect(0, 0, w, h); x.strokeStyle = '#dfe6f2'; x.lineWidth = 5; x.strokeRect(2, 2, w - 4, h - 4); x.fillStyle = '#fff'; x.font = `88px ${F}`; x.fillText(s, w / 2, h / 2 + 5, w - 22); });
      art = {
        L: strip(false), R: strip(true), sun: label('기동순찰'), sci: label('과학수사'),
        shield: mk(256, 272, x => {
          const sh = k => { x.beginPath(); x.moveTo(128, 8 + k); x.quadraticCurveTo(70, 34 + k * .6, 14 + k, 26 + k); x.quadraticCurveTo(6 + k, 190 - k * .4, 128, 266 - k * 1.2); x.quadraticCurveTo(250 - k, 190 - k * .4, 242 - k, 26 + k); x.quadraticCurveTo(186, 34 + k * .6, 128, 8 + k); x.closePath(); };
          sh(0); x.fillStyle = '#fff'; x.fill(); sh(5); x.fillStyle = OR; x.fill(); sh(14); x.fillStyle = BL; x.fill(); x.fillStyle = '#f2a83c';
          for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(128, 96 + i * 12); x.quadraticCurveTo(128 + s * 52, 86 + i * 14, 128 + s * (92 - i * 15), 54 + i * 26); x.quadraticCurveTo(128 + s * (74 - i * 9), 100 + i * 20, 128, 116 + i * 13); x.fill(); }
          x.beginPath(); x.ellipse(128, 120, 17, 40, 0, 0, 7); x.fill(); x.beginPath(); x.arc(128, 74, 14, 0, 7); x.fill(); x.beginPath(); x.moveTo(108, 160); x.lineTo(148, 160); x.lineTo(138, 142); x.lineTo(118, 142); x.fill(); x.fillStyle = '#d8332c'; x.beginPath(); x.arc(128, 122, 12, 0, 7); x.fill();
          x.fillStyle = '#fff'; x.font = '900 34px Roboto,Arial,sans-serif'; x.fillText('POLICE', 128, 192); x.font = `30px ${F}`; x.fillText('경', 54, 150); x.fillText('찰', 202, 150);
        }),
        pol: mk(384, 144, (x, w, h) => { x.fillStyle = '#d9e021'; x.fillRect(0, 0, w, h); x.fillStyle = '#d6232e'; for (let i = -3; i < 6; i++) { x.beginPath(); const m = w / 2; for (const s of [-1, 1]) { x.moveTo(m + s * i * 88, h); x.lineTo(m + s * (i * 88 + 44), h); x.lineTo(m + s * (i * 88 + 134), 0); x.lineTo(m + s * (i * 88 + 90), 0); x.closePath(); } x.fill(); } x.font = '900 86px Roboto,Arial,sans-serif'; x.lineWidth = 16; x.strokeStyle = '#fff'; x.strokeText('POLICE', w / 2, h / 2 + 5, w - 40); x.fillStyle = BL; x.fillText('POLICE', w / 2, h / 2 + 5, w - 40); }),
        no: mk(384, 116, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#15171a'; x.lineWidth = 8; x.strokeRect(5, 5, w - 10, h - 10); x.font = `80px ${F}`; x.fillText('경찰 2025', w / 2, h / 2 + 5, w - 40); })
      }; return art;
    };
    // dress(): 변신할 때 앞에서 뒤로 한 장씩 붙는 조각 [모양, 재질, x]
    const dress = () => {
      const a = draw(), L = [], add = (g, m, x) => L.push({ m: new T.Mesh(g, m), x });
      for (const z of [1, -1]) {
        const f = low(z, .008), s = z > 0, N = 6, x0 = 1.44, x1 = -1.56;
        for (let i = 0; i < N; i++) { const h = x0 + (x1 - x0) * i / N, t = x0 + (x1 - x0) * (i + 1) / N, u = i / N, v = (i + 1) / N, U = q => s ? 1 - q : q; add(flatUV([[h, cr(h) - .225], [t, cr(t) - .225], [t, cr(t) - .018], [h, cr(h) - .018]], f, [[U(u), 0], [U(v), 0], [U(v), 1], [U(u), 1]]), s ? a.R : a.L, h); }
        const sx = -.37, sy = cr(sx) - .16; add(quadUV(sx - .185, sx + .185, sy - .2, sy + .19, low(z, .013), !s), a.shield, sx);
      }
      const H = hood(.007), lay = (z0, z1, x0, x1) => flatUV([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], H, [[1, 1], [1, 0], [0, 0], [0, 1]]);
      add(lay(.27, .69, 2.0, 2.13), a.sun, 2.1); add(lay(-.69, -.27, 2.0, 2.13), a.sci, 2.1); add(lay(-.17, .17, 1.94, 2.28), a.shield, 2.2);
      const B = tail(.012); add(quadUV(-.8, -.36, .87, .99, B), a.sci, -2.9); add(quadUV(-.24, .24, .85, 1.0, B), a.pol, -2.9); add(quadUV(.36, .8, .87, .99, B), a.sun, -2.9);
      add(new T.PlaneGeometry(.46, .13).rotateY(Math.PI / 2).translate(2.665, .645, -.4), a.no, 2.6); add(new T.PlaneGeometry(.46, .13).rotateY(-Math.PI / 2).translate(-3.02, .645, 0), a.no, -2.95);
      return L;
    };
    const lime = []; for (const z of [1, -1]) lime.push([flat([[z * .945, 1.27], [z * .885, 1.27], [z * .845, .84], [z * .895, .84]], tail(.01)), '#cfe05a'], [flat([[z * .3, .7], [z * .86, .7], [z * .86, .61], [z * .3, .61]], (q, y) => [-3.022 + (.72 - y) * .2, y, q]), '#f3dc2c']);
    const suit = [{ x: -2.8, g: merge(lime) }];
    // 경광등: 붉은 반쪽(+z)과 파란 반쪽, 흰 양끝과 가운데
    const cap = (z, c) => [side([[-.17, .03], [.17, .03], [.17, .1], [.11, .18], [-.11, .18], [-.17, .1]], .07, 0).translate(0, 0, z), c], half = z => [[side([[-.165, .03], [.165, .03], [.165, .11], [.1, .19], [-.1, .19], [-.165, .11]], .46, .004).translate(0, 0, z), '#fff']];
    const dome = [[[box(.3, .06, 1.1, 0, 0, 0), '#1b1d20'], cap(.545, '#e9edf0'), cap(-.545, '#e9edf0'), cap(0, '#e9edf0'), ...[.27, -.27].flatMap(z => [1, -1].map(x => [box(.012, .014, .47, x * .168, .068, z), '#f4f6f8']))], half(.275), half(-.275)].map(merge);
    geo.steel = { suit, dress, dome, cop: { top: [.06, 1.765], paint: '#c3c7ca' }, raw: true, toy: true, paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge([[box(.01, .01, .01, 0, .5, 0), '#888']]), amber: true, white: true, blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: .85, b, tail: [-2.6, 1.2], plate: [[2.662, .645, .46, .1, -.4], [-3.01, .645, .46, .1]] };
  }
  // 수소 쿠페 74: 제조사 공개 사진에서 잰 비율. 전장 4,952, 전폭 1,995, 전고 1,331, 축간거리 2,905mm는 공개 수치. 좌표는 옆 사진에서 바퀴 사이를 0으로 잡아 옮겼다
  {
    const b = CARS.n74.base / 2, wr = .365, R = .408, p = [], d = [], G = [], front = [], rear = [], bl = [[], []], BK = '#131417', DK = '#0a0b0c', GL = '#0d0f13', LN = '#3d4043', { patch, seam } = decals({}, []);
    const lin = tab => x => { let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; const [a, c] = [tab[i], tab[i + 1]], k = Math.max(0, Math.min(1, (x - a[0]) / (c[0] - a[0]))); return a[1] + (c[1] - a[1]) * k; }, mix = (a, c, k) => a + (c - a) * k, soft = (f, r) => x => { let s = 0; for (let i = -4; i <= 4; i++) s += f(x + i * r / 4); return s / 9; };
    // 어깨선 높이, 옆면 반폭, 유리 아랫선 반폭, 지붕 가운데 높이, 지붕 모서리 높이와 반폭
    const ySh = soft(lin([[-2.38, .85], [-1.9, .872], [-1.2, .885], [-.6, .878], [.72, .853], [1.05, .818], [1.35, .782], [1.6, .742], [1.85, .69], [2.0, .65], [2.13, .61], [2.3, .555]]), .1);
    const W0 = soft(lin([[-2.38, .9], [-2.2, .945], [-1.9, .985], [-1.0, .985], [-.86, .972], [-.6, .905], [.5, .9], [.8, .912], [1.05, .95], [1.25, .965], [1.6, .965], [1.9, .925], [2.13, .87], [2.3, .83]]), .1), tuck = soft(lin([[-2.38, .6], [-1.9, 1], [1.6, 1], [2.0, 0]]), .12);
    const zw = (x, y) => W0(x) - tuck(x) * (.095 * Math.pow(Math.max(0, y - .56) / .32, 1.8) + .05 * Math.pow(Math.max(0, .5 - y) / .37, 1.4)), zs = x => zw(x, ySh(x));
    const zb = lin([[-2.38, .8], [-1.9, .76], [-.9, .79], [-.5, .81], [.72, .8]]), yc = lin([[-2.38, .872], [-2.2, .895], [-1.99, .965], [-1.573, 1.105], [-1.216, 1.232], [-1.05, 1.28], [-.877, 1.308], [-.5, 1.331], [-.15, 1.327], [-.02, 1.313], [.1, 1.282], [.74, .905]]), ze = lin([[-2.38, .79], [-1.99, .7], [-1.5, .63], [-.9, .59], [.1, .59], [.42, .69], [.74, .8]]);
    const drop = lin([[-2.38, .012], [-1.6, .03], [-.9, .04], [.1, .035], [.74, .045]]), ye = x => yc(x) - drop(x), yb = x => ySh(x) + (x > 0 ? .006 : .02);
    const low = z => (x, y) => [x, y, z * zw(x, y)], cab = z => (x, y) => { const k = Math.max(0, Math.min(1, (y - yb(x)) / Math.max(.02, ye(x) - yb(x)))); return [x, y, z * (mix(zb(x), ze(x), k) + .018 * Math.sin(k * Math.PI))]; };
    const top = (x, v) => [x + Math.max(0, Math.min(1, (x - .1) / .64)) * .11 * (1 - v * v), mix(ye(x), yc(x), 1 - Math.pow(Math.abs(v), 2.6)), v * ze(x)];
    const xN = z => 2.29 - .16 * Math.pow(Math.min(1, Math.abs(z) / .87), 2.6), xT = z => -2.39 + .045 * Math.pow(Math.min(1, Math.abs(z) / .9), 3), hc = soft(lin([[.7, .905], [1.1, .872], [1.6, .81], [1.98, .728], [2.29, .632]]), .06);
    const hood = (u, v) => { const zz = v * .87, x1 = xN(zz), x = mix(.74 + .11 * (1 - v * v), x1, u), z = v * zs(Math.min(2.13, x)), s = ySh(Math.min(2.13, x)), a = Math.abs(v), k = 1 - Math.pow(a, 3.2); return [x, mix(s, hc(x), k) + .014 * hump(a - mix(.7, .84, u), .05) * (1 - u) ** .5, z]; };
    // 옆판. 바퀴 자리를 둥글게 파고 어깨선을 따라간다
    const arch = c => { const o = [], y0 = .13, a0 = Math.asin((y0 - wr) / R); for (let i = 0; i <= 26; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 26; o.push([c + Math.cos(a) * R, wr + Math.sin(a) * R]); } return o; }, crown = []; for (let i = 0; i <= 44; i++) { const x = mix(-2.35, 2.13, i / 44); crown.push([x, ySh(x)]); }
    const shell = [[2.13, .13], ...arch(b), ...arch(-b), [-2.35, .13], ...crown];
    p.push([sheet((u, v) => hood(u, v * 2 - 1), 30, 44, 0, 0, 0), '#fff'], [sheet((u, v) => { const q = Math.sin((v - .5) * Math.PI); return top(mix(-2.38, .74, u), q); }, 90, 32, 0, 0, .5), '#fff']);
    const glassTop = (x0, x1, e0, e1, off, c, a = G) => a.push([sheet((u, v) => { const x = mix(x0, x1, u); return top(x, (v * 2 - 1) * mix(e0, e1, u)); }, 22, 24, off, 0, .4), c]);
    glassTop(.715, .125, .955, .93, .006, GL); glassTop(-.93, -2.06, .92, .9, .006, GL);
    for (let i = 0; i < 8; i++) { const x = -1.52 - i * .066; glassTop(x, x - .038, .72, .72, .02, '#1d2024', d); }          // 뒷유리 위 가로 살
    d.push([sheet((u, v) => { const [x, y, z] = hood(0, v * 2 - 1); return [x - .05 + .07 * u, y + .004, z * .95]; }, 1, 30, 0, 0, 0), DK]);   // 와이퍼 자리
    for (const z of [1, -1]) {
      const L = low(z), C = cab(z), at = (pts, off, c, a = d, h = 0, m = .1) => a.push([patch(L, pts, off, h, m), c]), on = (pts, off, c, a = d) => a.push([patch(C, pts, off), c]), line = (pts, w = .009, c = LN) => d.push([seam(L, pts, w, .004), c]);
      p.push([patch(L, shell, 0, 0, .075), '#fff']);
      p.push([sheet((u, v) => { const x = mix(-2.38, .74, u); return C(x, mix(yb(x), ye(x), v)); }, 60, 10, 0, 0, .3), '#fff'], [sheet((u, v) => { const x = mix(-2.38, .74, u); return [x, mix(ySh(x), yb(x), v), z * mix(zs(Math.max(-2.35, x)), zb(x), v)]; }, 60, 2, 0, 0, 0), '#fff']);
      // 옆 창: 앞문 창, 은색 기둥, 뒤로 뾰족한 뒤 창
      on([[-.665, 1.228], [.085, 1.222], [.655, .878], [-.43, .893], [-.615, .925]], .006, GL, G); on([[-.92, 1.2], [-.92, .935], [-1.62, .925], [-1.98, .935], [-1.56, 1.068]], .006, GL, G);
      for (let i = 0; i < 6; i++) { const x = -1.6 - i * .045; on([[x, .935], [x + .012, .935], [x - .055, 1.045 - i * .016], [x - .067, 1.045 - i * .016]], .012, '#9da2a6'); }
      d.push([disc(.034, .02, -1.7, .975, z * (C(-1.7, .975)[2] * z + .012), 18), '#1a1c1f'], [disc(.034, .02, -1.79, .968, z * (C(-1.79, .968)[2] * z + .012), 18), '#c8281c']);
      // 문과 덮개 이음선
      line([[.772, .845], [.765, .36], [.79, .24]]); line([[-.62, .87], [-.635, .8], [-.625, .41]]); line([[-1.03, .585], [-.9, .575]]); line([[-2.34, .615], [-1.78, .605]], .013, '#0c0d0e'); line([[.772, .505], [1.08, .49]], .011, '#0c0d0e'); line([[1.83, .475], [2.12, .47]], .011, '#0c0d0e');
      // 아래 검은 판: 뒷바퀴 앞에서 문 밑으로 비스듬히 내려간다
      at([[-1.05, .47], [-.98, .345], [-.62, .4], [-.255, .235], [.76, .235], [.78, .34], [1.02, .225], [1.075, .13], [-1.09, .13]], .012, BK); at([[-1.03, .37], [-.97, .36], [-.62, .405], [-.6, .42], [-.64, .53], [-.76, .565], [-1.0, .39]], .006, BK);
      at([[-1.0, .15], [-.59, .15], [-.59, .315], [-1.0, .315]], .018, '#1d1f22'); for (let i = 0; i < 4; i++) at([[-.985 + i * .1, .165], [-.905 + i * .1, .165], [-.905 + i * .1, .3], [-.985 + i * .1, .3]], .022, '#040405');
      for (let i = 0; i < 22; i++) { const x = -.12 + i * .038; at([[x, .15], [x + .009, .15], [x - .036, .195], [x - .045, .195]], .017, '#8f959a'); }
      at([[-.24, .215], [.75, .215], [.75, .235], [-.27, .235]], .03, '#b9bdc0');
      // 문 뒤 흡기구: 은색 테와 검은 그물
      at([[-.99, .815], [-.66, .83], [-.625, .8], [-.625, .5], [-.77, .5], [-.95, .62], [-.99, .66]], .012, '#fff', p); at([[-.915, .795], [-.665, .802], [-.64, .775], [-.64, .53], [-.755, .53], [-.915, .655]], .02, '#08090a');
      for (let i = 0; i < 7; i++) at([[-.895 + i * .036, .665 - i * .018], [-.888 + i * .036, .662 - i * .018], [-.888 + i * .036, .785], [-.895 + i * .036, .785]], .024, '#2b2e32');
      // 뒷바퀴 뒤 아래와 앞바퀴 앞 아래
      at([[-2.35, .13], [-1.8, .13], [-1.862, .27], [-2.06, .4], [-2.35, .485]], .01, BK); at([[1.8, .13], [2.0, .13], [1.93, .3], [1.92, .47], [1.862, .47], [1.866, .3]], .01, BK);
      for (const c of [b, -b]) {
        const lip = [], in0 = arch(c), F = in0.map(q => L(...q)); lip.push(sheet((u, v) => { const q = F[Math.round(u * 26)]; return [q[0], q[1], mix(q[2], z * .56, v)]; }, 26, 1, 0, c, wr)); const g = lip[0], N = g.attributes.normal, P = g.attributes.position, ix = [...g.index.array]; let s = 0; for (let i = 0; i < P.count; i++) s += N.getX(i) * (P.getX(i) - c) + N.getY(i) * (P.getY(i) - wr);
        if (s > 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); } d.push([g, '#060607'], [disc(R + .01, .02, c, wr, z * .56, 28), '#050506']);
        const o = in0.map(([x, y]) => [c + (x - c) * 1.028, wr + (y - wr) * 1.028]); at([...o, ...in0.slice().reverse()], .004, '#17181a');
      }
      // 거울
      d.push([side([[.52, .885], [.7, .875], [.66, .93], [.6, .955]], .13, .004).translate(0, 0, z * .85), BK], [side([[.5, .925], [.68, .925], [.655, .99], [.52, 1.005]], .2, .012).translate(0, 0, z * .985), BK], [box(.012, .06, .16, .494, .965, z * .985), '#5d6a75']); bl[z > 0 ? 1 : 0].push([box(.018, .012, .15, .675, .95, z * .99), '#fff']);
    }
    // 앞얼굴. a는 가운데에서 잰 거리
    const F = (out = 0) => (q, y) => [xN(q) + out, y, q], F2 = (q, y) => { const k = Math.max(0, Math.min(1, (.335 - y) / .2)), s = 1 + .055 * k; return [xN(q) - .035 + .075 * k, y, q * s]; }, T1 = z => mix(ySh(2.13), hc(xN(z)), 1 - Math.pow(Math.min(1, Math.abs(z) / .87), 3.2));
    const strip = (f, z0, z1, y0, y1, off, c, a, n = 30) => { const g = q => typeof q === 'function' ? q : () => q; a.push([sheet((u, v) => { const z = mix(z0, z1, u); return f(z, mix(g(y0)(z), g(y1)(z), v)); }, n, 3, off, 0, .4), c]); };
    strip(F(), -.87, .87, .33, T1, 0, '#fff', p); strip(F(), -.85, .85, .388, .566, .006, DK, d); strip(F(.022), -.84, .84, .392, .452, 0, '#26282c', d); strip(F(.011), -.84, .84, .452, .458, .012, '#8b9095', d); d.push([box(.03, .012, 1.3, 2.27, .455, 0), '#15171a']);
    for (let i = 0; i < 46; i++) { const z = -.46 + i * .02; strip(F(), z, z + .006, .47, .555, .01, '#23262a', d, 1); }
    // 점으로 켜지는 등: U자 두 개씩
    const px = (f, z0, y0, e, col, a, w = .017, nx = 10, ny = 4) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { if (j > 1 && i > 0 && i < nx - 1) continue; const [x, y, z] = f(z0 + i * w, y0 + j * w); a.push([box(.01, w * .72, w * .72, x + e * .012, y, z), col]); } };
    for (const s of [1, -1]) for (const c of [.44, .63]) px(F(), s > 0 ? c : -c - .153, .488, 1, '#fff', front);
    // 아래 범퍼: 은색 양끝, 검은 흡기구, 앞 날개판
    strip(F2, -.87, .87, .125, .335, 0, '#fff', p); d.push([patch(F2, [[-.6, .15], [.6, .15], [.71, .285], [.68, .308], [-.68, .308], [-.71, .285]], .012), '#050506']); d.push([box(.09, .17, .016, 2.29, .22, 0), '#1c1e21'], [box(.02, .012, 1.16, 2.275, .225, 0), '#24272b']);
    p.push([sheet((u, v) => { const z = (u * 2 - 1) * .93, x = F2(z / 1.055, .125)[0]; return [mix(x - .3, x + .035, v), .122, z]; }, 30, 2, 0, 0, 1), '#fff']); d.push([sheet((u, v) => { const z = (u * 2 - 1) * .93, x = F2(z / 1.055, .125)[0] + .035; return [x, mix(.098, .122, v), z]; }, 30, 1, 0, 0, .11), BK]);
    for (const s of [1, -1]) { p.push([sheet((u, v) => { const y = mix(.125, .335, v), a = F2(.87, y), c = low(1)(2.13, y); return [mix(a[0], 1.98, u), y, s * mix(a[2], Math.min(a[2], zw(1.98, y) + .03 * (1 - v)), u)]; }, 6, 6, 0, 0, .3), '#fff']); bl[s > 0 ? 1 : 0].push([patch(F(.022), [[s * .62, .41], [s * .8, .41], [s * .8, .425], [s * .62, .425]], .008), '#fff']); }
    // 뒤: 들린 꼬리 끝, 검은 등판, 은색 띠, 큰 공기 배출판
    const B = (out = 0) => (q, y) => [xT(q) - out + Math.max(0, .85 - y) * .03, y, q], top2 = () => .85;
    strip(B(), -.9, .9, .13, top2, 0, '#fff', p); p.push([sheet((u, v) => { const z = (v * 2 - 1) * .9, x = xT(z); return [mix(x - .025, -2.2, u), mix(.885, mix(ySh(-2.2), yc(-2.2), 1 - Math.pow(Math.abs(z / .9), 3)), u), z]; }, 4, 30, 0, 0, 0), '#fff'], [sheet((u, v) => { const z = (u * 2 - 1) * .9; return [xT(z) - .025 * v, mix(.795, .885, v), z]; }, 30, 2, 0, 0, .8), '#fff']);
    for (const s of [1, -1]) p.push([patch((x, y) => [x, y, s * mix(.9, zw(-2.2, y), (x + 2.37) / .17)], [[-2.37, .885], [-2.2, .862], [-2.2, .79], [-2.345, .795]], .001), '#fff']);
    strip(B(), -.875, .875, .545, .785, .007, DK, d); strip(B(.012), -.87, .87, .548, .635, 0, '#1b1d20', d); strip(B(.03), -.9, .9, .13, .455, 0, BK, d); d.push([box(.09, .02, 1.78, -2.4, .458, 0), BK]);
    for (const s of [1, -1]) for (const c of [.42, .64]) px(B(.004), s > 0 ? c : -c - .19, .665, -1, '#fff', rear, .021);
    for (let i = 0; i < 9; i++) { const z = -.68 + i * .17; if (i !== 4) d.push([side([[-2.25, .1], [-2.25, .42], [-2.42, .42], [-2.5, .24], [-2.5, .1]], .014, 0).translate(0, 0, z), '#1f2125']); } d.push([box(.2, .02, 1.5, -2.42, .1, 0), '#1a1c1f']);
    rear.push([patch((q, y) => [-2.428, y, q], [[-.1, .44], [.1, .44], [0, .33]], .002), '#fff']); d.push([patch((q, y) => [-2.426, y, q], [[-.15, .462], [.15, .462], [0, .295]], .0), '#4a0d0b']); for (const s of [1, -1]) { rear.push([patch(B(.03), [[s * .8, .2], [s * .815, .2], [s * .815, .42], [s * .8, .42]], .008), '#fff']); bl[s > 0 ? 1 : 0].push([patch(B(.012), [[s * .42, .6], [s * .83, .6], [s * .83, .618], [s * .42, .618]], .008), '#fff']); }
    // 큰 뒷날개
    const blade = [[-2.62, 1.2], [-2.2, 1.165], [-2.14, 1.15], [-2.2, 1.14], [-2.6, 1.135]]; d.push([side(blade, 1.74, .004), '#17191c'], [box(.012, .085, 1.74, -2.62, 1.18, 0), '#1c1e22']);
    for (const s of [1, -1]) d.push([side([[-2.646, 1.215], [-2.14, 1.215], [-2.14, 1.165], [-2.29, 1.11], [-2.646, 1.075]], .018, 0).translate(0, 0, s * .88), '#202327'], [side([[-2.3, .87], [-2.13, .9], [-2.3, 1.15], [-2.42, 1.15]], .03, .003).translate(0, 0, s * .56), '#1a1c1f']);
    d.push([box(4.2, .05, 1.5, 0, .14, 0), DK], [box(1.9, .5, 1.5, 0, .4, 0), DK], [box(.4, .36, 1.1, 1.9, .34, 0), DK], [box(.4, .4, 1.5, -2.1, .4, 0), DK]);
    // 경찰차 옷: 문에서는 어깨 아래로 곧게, 흡기구를 건너 뒷바퀴 위로 이어지는 띠
    const suit = [], sy = lin([[-2.3, .755], [-1.0, .785], [-.6, .69], [.95, .67]]); for (let i = 0; i < 16; i++) { const x1 = 1.0 - i * .206, x0 = x1 - .198; if (x1 > -.99 && x0 < -.63) continue; const Q = []; for (const z of [1, -1]) { const t = x => [[x0, sy(x0)], [x1, sy(x1)]]; const [a, c] = t(), f = low(z), q = (m, n, o, col) => Q.push([patch(f, [[a[0], a[1] + m], [c[0], c[1] + m], [c[0], c[1] + n], [a[0], a[1] + n]], o), col]); q(0, .066, .009, '#1c4fb4'); q(.074, .092, .01, '#ffd12e'); } suit.push({ x: x1, g: merge(Q) }); }
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .24, x, wr, z * .82, 28), '#17191c'], [disc(wr * .74, .25, x, wr, z * .82, 24), '#c9cdd0']);
    // 앞 범퍼와 뒷유리의 숫자
    let art; const num = () => { if (art) return art; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; x.strokeStyle = '#fff'; x.lineWidth = 15; x.lineJoin = 'miter'; x.beginPath(); x.moveTo(30, 24); x.lineTo(112, 24); x.lineTo(84, 106); x.moveTo(146, 20); x.lineTo(136, 74); x.lineTo(226, 74); x.moveTo(204, 40); x.lineTo(190, 108); x.stroke(); return art = new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }); };
    const card = (f, a0, a1, b0, b1, off) => { const P = [], U = []; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(...f(mix(a0, a1, u), mix(b0, b1, v)).map((k, i) => k + off[i])); U.push(u, v); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g; };
    const extra = hull => { const m = num(), k = m.clone(); k.color.set('#24272b'); hull.add(new T.Mesh(card(F2, -.7, -.88, .17, .28, [.014, 0, 0]), k), new T.Mesh(card((v, x) => top(x, v), .08, .56, -1.36, -1.12, [-.006, .014, 0]), m)); return {}; };
    geo.n74 = { suit, dome: lamps(.9), cop: { top: [-.34, 1.325], side: [.08, .53, .46, .19], hood: [1.5, .845, .52, .22, -.15] }, extra, raw: true, disc: true, wing: true, paint: merge(p), detail: merge(d), glass: merge(G), chrome: merge([[box(.01, .01, .01, 0, .4, 0), '#888']]), amber: true, blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...G, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: .9, b, tail: [-2.2, .9], plate: [[2.345, .225, .4, .09], [-2.45, .56, .4, .1]] };
  }
  // 하늘을 나는 2인승: 2026년 공개 차량 사진에서 잰 비율. 폭 약 2,000, 축간거리 2,825mm는 공개 수치, 전장과 높이는 사진으로 추정
  {
    const b = CARS.jet.base / 2, wr = .345, HW = .99, d = [], p = [], DK = '#101113', GL = '#17130b';
    const K = shell({ HW, X0: -2.3, X1: 2.3, DF: .38, DR: .12, NF: 3.5, NR: 5, low: .2, soft: .04, eave: .93, bulge: 1,
      top: [[-2.3, .9], [-1.72, .885], [-.32, 1.135], [.02, 1.15], [.3, 1.115], [1.2, .81], [1.5, .79], [1.85, .69], [2.3, .52]],
      belt: [[-2.3, .8], [-1.4, .78], [-.5, .7], [.95, .72], [1.3, .75], [1.6, .735], [2.3, .47]], roof: [[-2.3, .9], [-1.72, .72], [-.3, .56], [.2, .57], [1.2, .8], [2.3, .88]],
      lean: (x, y) => x < -2 ? (y - .5) * -.22 * Math.min(1, (-2 - x) / .3) : 0 });
    p.push([K.body(), '#fff']);
    const top = (x0, x1, w0, w1, off, c) => d.push([sheet((u, v) => { const w = u * 2 - 1, x = x0 + (x1 - x0) * v, k = w0 + (w1 - w0) * v; return K.Q(x, 2 + (1 - Math.abs(w) * k) * .999, w < 0 ? -1 : 1); }, 28, 12, off, 0, .5), c]);
    top(1.17, .2, .97, .97, .007, GL); top(.19, -.3, .97, .97, .007, '#0c0c0d'); top(-.31, -1.7, .97, .9, .007, GL);
    for (const z of [1, -1]) {
      for (const c of [b, -b]) d.push([disc(wr + .022, .12, c, wr + .012, z * (HW - .055), 40), '#0a0a0b']);
      d.push([K.quad([-.42, .745], [1.02, .735], [.3, 1.02], [-.36, 1.06], z, .007, 24, 6), GL], [K.quad([-1.22, .905], [-.45, .75], [-.39, 1.055], [-1.2, .925], z, .007, 14, 6), GL]);
      const seam = (x0, y0, x1, y1) => d.push([K.quad([x0, y0], [x0 + .011, y0], [x1 + .011, y1], [x1, y1], z, .004, 1, 8), '#4c4e52']);
      seam(-.62, .34, -.44, .74); seam(.86, .34, 1.0, .72); seam(-1.72, .56, -1.62, .87);
      d.push([K.quad([.86, .585], [1.0, .585], [1.0, .63], [.9, .635], z, .009, 3, 2), DK], [K.quad([.9, .572], [1.0, .572], [1.0, .585], [.9, .585], z, .009, 3, 1), '#7c241b']);
      d.push([K.quad([-.97, .2], [.97, .2], [.97, .3], [-.97, .345], z, .016, 20, 2), DK], [box(1.6, .05, .1, 0, .17, z * (HW - .05)), '#1b1c1f'], [K.quad([-2.29, .2], [-1.8, .2], [-1.8, .43], [-2.3, .55], z, .014, 8, 3), DK], [K.quad([1.8, .2], [2.29, .2], [2.29, .33], [1.82, .3], z, .014, 8, 2), DK]);
      for (const x of [b - .52, -b - .5]) d.push([cyl(.05, .13, x, .16, z * .84, 12, .038), '#8d9196']);     // 바퀴 뒤에서 아래를 보는 노즐
      const cr = []; for (let i = 0; i < 2; i++) cr.push(sheet((u, v) => { const x = 1.2 + 1.02 * u, k = .8 + v * .008; return K.Q(x, 2 + (1 - (i ? .52 + .24 * u : k)) * .999 + (i ? v * .008 : 0), z); }, 14, 1, .005, 0, .4)); d.push([cr[1], '#8b8d90']);
    }
    d.push([K.band(1, -.93, .93, .2, .345, .03, 40), DK], [K.band(1, -.72, .72, .345, .375, .006, 40), '#1a1b1e'], [K.band(-1, -.985, .985, .2, .555, .018, 40), DK], [K.band(-1, -.6, .6, .22, .3, .06, 24), '#1d1e21'], [box(4, .06, 1.6, 0, .19, 0), DK]);
    for (const z of [-.33, -.11, .11, .33]) d.push([new T.CylinderGeometry(.088, .07, .15, 18, 1, false).rotateZ(Math.PI / 2).translate(-2.36, .405, z), '#a4a8ad'], [new T.CylinderGeometry(.068, .068, .152, 18).rotateZ(Math.PI / 2).translate(-2.363, .405, z), '#151618']);
    const front = [], rear = [[K.band(-1, -.955, .955, .578, .602, .012, 44), '#fff']], bl = [];
    for (const z of [-1, 1]) { front.push([K.band(1, ...(z > 0 ? [.42, .9] : [-.9, -.42]), .398, .42, .012, 14), '#fff']); bl.push([[K.band(1, ...(z > 0 ? [.62, .92] : [-.92, -.62]), .3, .32, .04, 8), '#fff'], [K.band(-1, ...(z > 0 ? [.62, .95] : [-.95, -.62]), .606, .628, .014, 8), '#fff']]); }
    // 경찰차 옷: 문에서는 낮게 가다가 뒷바퀴 앞에서 옆유리를 따라 치켜 올라가는 띠
    const suit = [], sy = x => x > -.45 ? .6 : x > -1.05 ? .6 + (-.45 - x) * .225 : .735; for (let i = 0; i < 14; i++) { const x1 = .84 - i * .215, x0 = x1 - .206, L = []; for (const z of [1, -1]) L.push([K.quad([x0, sy(x0)], [x1, sy(x1)], [x1, sy(x1) + .08], [x0, sy(x0) + .08], z, .012, 4, 3), '#1c4fb4'], [K.quad([x0, sy(x0) + .092], [x1, sy(x1) + .092], [x1, sy(x1) + .112], [x0, sy(x0) + .112], z, .013, 4, 1), '#ffd12e']); suit.push({ x: x1, g: merge(L) }); }
    const dome = lamps(1);
    geo.jet = { suit, dome, cop: { top: [-.08, 1.142], side: [.2, .455, .46, .2], hood: [1.6, .788, .5, .22, -.27] }, paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d]), wr, hw: HW - .01, b, tail: [-2.2, .82], aero: true, coal: true, plate: [[2.337, .27, .46, .1], [-2.383, .255, .46, .1]] };
  }
  // 연두색 탱크로리: 장난감 사진에서 잰 비율을 실제 트럭 크기로 키웠다. 앞머리와 탱크가 따로 꺾인다
  {
    const b = CARS.tank.base / 2, wr = .5, d = [], p = [], BK = '#17191c', GY = '#85898d', ST = '#5b6063', WT = '#eceeea';
    const slab = (pts, z, th = .02) => new T.ExtrudeGeometry(new T.Shape(pts.map(q => new T.Vector2(...q))), { depth: th, bevelEnabled: false }).translate(0, 0, z - th / 2);
    const rod = (r, L, x, y, z) => new T.CylinderGeometry(r, r, L, 12).rotateZ(Math.PI / 2).translate(x, y, z);
    const hood = (x, y, R, z, w, a0 = 0, a1 = Math.PI) => sheet((u, v) => { const a = a0 + (a1 - a0) * u; return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + (v - .5) * w]; }, 18, 1, 0, x, y - 3);
    p.push([side([[.69, 1.0], [.69, 3.18], [.74, 3.41], [.85, 3.4], [1.05, 3.31], [2.02, 3.29], [2.35, 3.17], [2.57, 2.91], [2.7, 2.53], [2.81, 1.7], [2.84, 1.3], [2.84, 1.0]], 2.3, .09), '#fff']);
    d.push([side([[2.29, .31], [2.29, .89], [2.88, .89], [2.93, .7], [2.88, .31]], 2.36, .05), BK], [box(1.7, .4, 2.2, 1.55, .78, 0), BK], [box(5.3, .28, .95, -.1, .82, 0), BK], [box(.05, 2.1, 1.9, .57, 2.1, 0), '#22252a']);
    d.push([side([[2.86, 1.7], [2.945, 1.7], [2.86, 2.5], [2.77, 2.5]], 2.08, .01), '#11171c'], [side([[2.72, 2.5], [3.08, 2.4], [3.1, 2.49], [2.74, 2.68]], 2.36, .03), BK], [box(.75, .05, .95, 1.72, 3.41, 0), BK]);
    for (const z of [-.66, -.22, .22, .66]) d.push([new T.SphereGeometry(.05, 10, 8).translate(2.63, 3.0, z), '#1c2023']);
    d.push([box(.06, .62, 1.72, 2.95, 1.1, 0), '#0e0f11']); for (let i = 0; i < 5; i++) for (const s of [1, -1]) d.push([box(.05, .05, .84, 0, 0, 0).rotateX(s * -.07).translate(2.99, .86 + i * .125, s * .41), '#aeb3b7']);
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) d.push([box(.012, .25, .07, 0, 0, 0).rotateX(s * .5).translate(2.953, 1.555, s * (.12 + i * .185)), ST]);
    d.push([box(.09, .2, 1.1, 2.98, .45, 0), '#23262a']); for (const z of [1, -1]) d.push([box(.05, .16, .34, 2.99, .43, z * .86), '#2b2f33']);
    for (const z of [1, -1]) {
      const Z = z * 1.152;
      d.push([slab([[1.93, 1.62], [2.76, 1.62], [2.62, 2.44], [1.93, 2.44]], Z), '#11171c'], [slab([[1.88, .98], [1.9, .98], [1.9, 2.5], [1.88, 2.5]], Z), '#33402a'], [slab([[1.0, .98], [1.015, .98], [1.015, 3.1], [1.0, 3.1]], Z), '#33402a'], [box(.26, .07, .03, 1.98, 1.4, Z), '#20260f'], [box(.28, .5, .02, 1.3, 3.02, z * 1.14), '#5d7f22']);
      for (let i = 0; i < 4; i++) { const x = 1.1 + i * .16; d.push([slab([[x, 1.12], [x + .08, 1.12], [x + .22, 1.52], [x + .14, 1.52]], Z), ST]); d.push([box(.17, .075, .015, 2.8, 1.02 + i * .14, Z), ST]); }
      d.push([box(.13, .82, .24, 2.78, 2.02, z * 1.36), BK], [box(.05, .07, .3, 2.8, 2.45, z * 1.25), BK], [box(.02, .6, .19, 2.71, 2.08, z * 1.36), '#7f95a3']);
      d.push([disc(.64, .05, b, .52, z * 1.12, 28), '#0b0c0d'], [hood(b, .5, .64, z * 1.09, .18), BK]);
      d.push([box(1.62, .5, .3, .05, .6, z * .98), BK], [box(1.62, .05, .34, .05, .87, z * .98), GY], [box(.3, .12, .02, .45, .62, z * 1.135), '#2e3237'], [box(.3, .12, .02, -.2, .62, z * 1.135), '#2e3237']);
      for (const x of [-1.12, -2.13]) d.push([hood(x, .5, .6, z * .93, .56, .25, Math.PI - .25), BK]);
      d.push([box(.04, .5, .5, -2.74, .62, z * .93), '#101113']);
    }
    d.push([cyl(.5, .1, -b, 1.02, 0, 20), '#2c2f33']);
    const front = [], bl = [], rear = [[box(.03, .1, .3, -2.77, .7, .8), '#fff'], [box(.03, .1, .3, -2.77, .7, -.8), '#fff']];
    for (const z of [-1, 1]) { front.push([box(.05, .27, .36, 2.985, .77, z * .92), '#fff']); bl.push([[box(.05, .07, .36, 2.99, .6, z * .92), '#fff'], [box(.12, .08, .03, 2.6, 1.02, z * 1.17), '#fff']]); }
    // 탱크: 앞뒤 끝이 둥근 타원통
    const CY = 2.25, RY = .87, RZ = 1.2, X1 = 1.3, X0 = -8.4, N = 2.25, tp = [], td = [], zAt = y => RZ * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y - CY) / RY, N)), 1 / N), sp = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    td.push([sheet((u, v) => { const n = 14, i = u * 40; let x, k; if (i <= n || i >= 40 - n) { const q = i <= n ? i / n : (40 - i) / n, f = q * Math.PI / 2; k = Math.pow(Math.sin(f), .55); const e = .42 * (1 - Math.pow(Math.max(0, Math.cos(f)), .8)); x = i <= n ? X1 - e : X0 + e; } else { k = 1; x = X1 - .42 + (X0 - X1 + .84) * (i - n) / (40 - 2 * n); } const a = v * Math.PI * 2; return [x, CY + sp(Math.sin(a), 2 / N) * RY * k, sp(Math.cos(a), 2 / N) * RZ * k]; }, 40, 40, 0, -3.5, CY), WT]);
    const strip = (x0, x1, y0, y1, z, off) => sheet((u, v) => { const y = y0 + (y1 - y0) * v; return [x0 + (x1 - x0) * u, y, z * (zAt(y) + off)]; }, 1, 5, 0, -3.5, CY);
    td.push([box(9, .16, .78, -3.6, 3.13, 0), ST]); for (const z of [1, -1]) td.push([box(9, .14, .05, -3.6, 3.24, z * .39), GY]);
    for (const x of [-.15, -2.45, -4.7, -7]) td.push([cyl(.25, .1, x, 3.26, 0, 20), GY], [cyl(.12, .14, x - .05, 3.29, 0, 14), ST], [box(.34, .08, .12, x + .33, 3.3, 0), GY], [box(.1, .14, .34, x + .5, 3.27, 0), ST]);
    tp.push([box(9.3, .3, .9, -3.55, 1.2, 0), '#fff']); td.push([box(.75, .14, 2.2, .95, 1.3, 0), WT], [box(8, .2, 1.1, -3.7, 1.42, 0), WT]);
    for (const z of [1, -1]) {
      tp.push([strip(1, -8.2, 2.06, 2.3, z, .006), '#fff']);
      for (const x of [-2.75, -3.45, -7.1, -7.75]) td.push([box(.25, .34, .16, x, 1.62, z * .93), WT]); for (const x of [.1, -.75]) td.push([box(.09, .4, .2, x, 1.62, z * .9), WT]);
      td.push([box(1.35, .05, .34, -.35, 1.38, z * 1.02), WT], [rod(.085, 5.7, -5.25, 1.33, z * 1.1), GY]); for (const x of [-2.4, -3.1, -7.3, -8.05]) td.push([rod(.11, .1, x, 1.33, z * 1.1), '#9a9ea2']);
      td.push([box(.76, .42, .05, -5.3, 1.6, z * 1.2), '#55595d']);
      for (const y of [.86, .44]) { td.push([box(2.5, .09, .05, -2.95, y, z * 1.1), '#a5a9ad']); for (let i = 0; i < 8; i++) td.push([box(.3, .055, .012, -1.86 - i * .31, y, z * 1.13), i % 2 ? '#c9302c' : '#f1f1ee']); }
      for (const x of [-1.72, -2.95, -4.18]) td.push([box(.06, .85, .06, x, .84, z * 1.08), GY]);
      tp.push([box(2.35, .05, .52, -5.92, 1.09, z * .95), '#fff'], [hood(-4.94, .5, .61, z * .95, .52, .3, Math.PI / 2), '#fff'], [hood(-6.89, .5, .61, z * .95, .52, Math.PI / 2, Math.PI - .15), '#fff']); td.push([box(2.9, .5, .1, -5.92, .7, z * .62), '#141517']);
      td.push([box(.1, .17, .5, -8.46, .93, z * .72), '#c9432f'], [box(.1, .32, .06, -8.44, .7, z * .5), GY]);
    }
    for (const z of [-.24, .24]) td.push([cyl(.04, 2, -8.55, 2.2, z, 8), ST], [box(.6, .06, .06, -8.28, 3.2, z), ST]); for (let i = 0; i < 6; i++) td.push([box(.04, .05, .46, -8.55, 1.4 + i * .28, 0), GY]);
    td.push([cyl(.05, 1.7, -8.55, 2.3, .72, 8), ST], [box(.5, .07, .07, -8.33, 3.15, .72), ST], [box(.04, .5, .62, -8.52, 1.52, -.63), '#5c6064'], [box(.22, .16, 2.3, -8.42, 1.11, 0), WT], [box(.1, .17, 2.3, -8.43, .93, 0), GY], [box(.1, .17, 2.24, -8.5, .5, 0), GY]);
    for (let i = 0; i < 6; i++) { const z = -.5 + i * .2; td.push([box(.012, .12, .1, 0, 0, 0).rotateX(z > 0 ? .6 : -.6).translate(-8.556, .5, z), i % 2 ? '#f1f1ee' : '#c9302c']); }
    const tl = [], tb = []; for (const z of [-1, 1]) { tl.push([box(.05, .1, .3, -8.5, .77, z * .8), '#fff']); tb.push([[box(.05, .1, .14, -8.5, .77, z * 1.04), '#fff']]); }
    // 스티커: 앞에서 뒤로 가는 순서가 좌우 반대다
    const deco = z => { const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const x = c.getContext('2d'), W = 2048 / 9.2, at = X => z > 0 ? (X + 8.2) * W : (1 - X) * W; x.textAlign = 'center'; x.textBaseline = 'middle';
      const m = at(-3.57); x.fillStyle = '#1c2f5c'; x.beginPath(); x.moveTo(m - 270, 0); x.lineTo(m + 270, 0); x.quadraticCurveTo(m + 330, 48, m + 270, 96); x.lineTo(m - 270, 96); x.quadraticCurveTo(m - 330, 48, m - 270, 0); x.fill(); x.fillStyle = '#fff'; x.font = 'italic 900 80px Arial,Roboto,sans-serif'; x.fillText('OIL TANK', m, 52, 520);
      x.fillStyle = '#1c2a10'; x.font = '800 38px Arial,Roboto,sans-serif'; x.fillText('FLAMMABLE', at(-7.45), 43, 250); const q = at(.72); x.fillStyle = '#fff'; x.strokeStyle = '#d2322b'; x.lineWidth = 6; x.lineJoin = 'round'; x.beginPath(); x.moveTo(q, 18); x.lineTo(q + 26, 64); x.lineTo(q - 26, 64); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#222'; x.fillRect(q - 2, 34, 4, 15); x.fillRect(q - 2, 53, 4, 4);
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const g = strip(z > 0 ? -8.2 : 1, z > 0 ? 1 : -8.2, 1.92, 2.4, z, .013); const uv = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 1; i++) uv.push(i, j / 5); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return [g, new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -1 })]; };
    const card = (w, h, draw) => { const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return new T.MeshStandardMaterial({ map: t, roughness: .5 }); };
    const txt = (x, s, W, H, f, col) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${f}px Arial,Roboto,sans-serif`; x.fillText(s, W, H); };
    let art; const make = () => art || (art = { side: [deco(1), deco(-1)], warn: card(.68, .35, (x, W, H) => { x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, W, H); x.fillStyle = '#c9302c'; x.fillRect(0, H * .72, W, H * .28); txt(x, '⚠ WARNING', W / 2, H * .87, 28, '#fff'); x.strokeStyle = '#c9302c'; x.lineWidth = 7; x.beginPath(); x.arc(W / 2, H * .36, 34, 0, 7); x.moveTo(W / 2 - 24, H * .36 - 24); x.lineTo(W / 2 + 24, H * .36 + 24); x.stroke(); }), name: card(.5, .15, (x, W, H) => { x.fillStyle = '#4c5154'; x.fillRect(0, 0, W, H); txt(x, 'TRUCK', W / 2, H * .55, 56, '#12140f'); }) });
    geo.tank = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d]), wr, hw: 1.08, b, tail: [0, 0], big: true, axles: [b, -1.12, -2.13], plate: [[3.03, .45, .52, .11]],
      trailer: { paint: merge(tp), detail: merge(td), tail: merge(tl), blink: tb.map(merge), axles: [-4.94, -5.92, -6.89], plate: [-8.49, .72, .52, .11], make } };
  }
  // 초록 쓰레기 수거차: 모형 사진에서 잰 비율을 실제 크기로(1m = 사진 200점). 앞에 집게 팔, 가운데는 위가 열린 통, 뒤는 둥근 문
  {
    const wr = .5, F = 2.58, R1 = -.75, R2 = -1.95, p = [], d = [], front = [], rear = [], bl = [[], []], arm = [], ram = [], fork = [], BK = '#17191c', DK = '#0c0d0f', IR = '#4a4846', GY = '#8b9095', SV = '#c6cacd', WT = '#f1f2f1', GR = '#2a9d4c', RD = '#cf2a27', GL = '#10161b';
    const slab = (pts, z, th = .02) => new T.ExtrudeGeometry(new T.Shape(pts.map(q => new T.Vector2(...q))), { depth: th, bevelEnabled: false }).translate(0, 0, z - th / 2);
    const rod = (r, a, c, z, s = 12) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); return new T.CylinderGeometry(r, r, L, s).rotateZ(Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2).translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z); };
    const bar = (a, c, z, h, w) => box(Math.hypot(c[0] - a[0], c[1] - a[1]), h, w, 0, 0, 0).rotateZ(Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z);
    const hood = (x, R, z, w, a0, a1) => sheet((u, v) => { const a = a0 + (a1 - a0) * u; return [x + Math.cos(a) * R, wr + Math.sin(a) * R, z + (v - .5) * w]; }, 18, 1, 0, x, wr - 3);
    const lamp = (r, x, y, z) => disc(r, .05, 0, 0, 0, 16).rotateY(Math.PI / 2).translate(x, y, z), bulge = y => -3.98 - .72 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 2) / 1.02, 2)));
    // 차대
    d.push([box(6.2, .34, .95, -.95, .76, 0), BK], [box(1.6, .5, 1.7, 1.15, .7, 0), BK], [box(.06, .5, 1.75, -4.08, .62, 0), BK], [box(.05, .07, 1.7, -4.2, .42, 0), GY]); for (let i = 0; i < 8; i++) d.push([box(.012, .06, .2, -4.23, .42, -.74 + i * .211), i % 2 ? RD : WT]); for (const z of [-.36, .36]) d.push([box(.12, .3, .05, -4.14, .55, z), GY]);
    // 짐칸 뒤쪽(닫힌 부분)과 앞쪽(위가 열린 통)
    p.push([box(3.66, 2.2, 2.36, -2.17, 2.08, 0), '#fff'], [box(3.4, .05, 2.1, -2.1, 3.2, 0), '#eef4ef'], [box(2.1, .06, 2.3, .72, 1.02, 0), '#c8d2ca'], [slab([[-.36, 1.05], [1.0, 1.05], [1.7, 1.75], [1.7, 1.82], [.9, 1.3], [-.36, 1.3]], 0, 2.3), '#cfd9d1'], [box(.05, 1.3, 2.3, 1.74, 2.38, 0), '#fff']);
    d.push([box(.02, 1.6, 2.1, -.325, 2.26, 0), '#10271a']);
    p.push([new T.ExtrudeGeometry(new T.Shape([[1.72, -1.16], [1.95, -1.16], [2.62, -.74], [2.62, .74], [1.95, 1.16], [1.72, 1.16]].map(q => new T.Vector2(...q))), { depth: .05, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 3.02, 0), '#fff']);
    for (const x of [-3.1, -2.1, -1.2, -.42]) p.push([box(.06, .06, 2.2, x, 3.24, 0), '#fff']); p.push([rod(.035, [-3.5, 3.29], [-.8, 3.29], 0), '#fff'], [box(.1, .1, .2, -3.45, 3.27, 0), '#fff'], [box(.1, .1, .2, -2.4, 3.27, 0), '#fff']);
    // 둥근 뒷문
    const curve = []; for (let i = 0; i <= 28; i++) { const a = Math.PI / 2 + Math.PI * i / 28; curve.push([-3.98 + Math.cos(a) * .69, 2 + Math.sin(a) * .99]); }
    p.push([side(curve, 2.3, .03), '#fff'], [box(.34, .2, 2.44, -4.1, 1.0, 0), '#fff'], [box(.16, .14, 2.36, -4.02, 3.06, 0), '#fff']);
    for (let i = 0; i < 10; i++) d.push([box(.02, .11, .23, bulge(2.25) - .012, 2.25, -1.035 + i * .23), i % 2 ? WT : RD]);
    d.push([new T.CylinderGeometry(.022, .022, .62, 8).translate(bulge(2.6) - .13, 2.6, -.42), GY], [box(.05, .04, .42, bulge(2.3) - .09, 2.3, -.22), GY], [box(.14, .16, .3, bulge(2.25) - .09, 2.27, .04), GY], [box(.1, .1, .1, bulge(2.25) - .08, 2.4, .04), '#6a6e72'], [lamp(.06, bulge(2.25) - .14, 2.24, -.16), '#6a6e72'], [lamp(.06, bulge(2.25) - .14, 2.24, .24), '#6a6e72'], [box(.02, .05, .16, bulge(2.25) - .165, 2.27, .04), DK]);
    for (const z of [1, -1]) {
      const Z = z * 1.2, at = y => -.29 + (3.3 - y) * .59;
      // 옆벽: 앞은 비스듬히 잘리고 흰색에서 초록으로 사선으로 나뉜다
      p.push([slab([[-.36, .98], [1.5, .98], [1.78, 1.75], [1.8, 3.0], [1.7, 3.04], [1.09, 3.32], [-.36, 3.32]], z * 1.185, .05), '#fff'], [box(3.5, .16, .05, -2.05, 3.24, z * 1.185), '#fff']);
      d.push([slab([[at(3.32), 3.32], [1.09, 3.32], [1.7, 3.04], [1.8, 3.0], [1.78, 1.75], [1.5, .98], [at(.98), .98]], z * 1.215, .015), WT]);
      for (let i = 0; i < 7; i++) { const y = 3.08 - i * .29, x1 = y < 1.75 ? 1.5 + (y - .98) * .36 : 1.76, m = at(y); p.push([box(m + .33, .07, .035, (m - .33) / 2, y, z * 1.225), '#fff']); d.push([box(x1 - m, .07, .035, (x1 + m) / 2, y, z * 1.23), '#fafbfa']); }
      if (z > 0) { p.push([box(.05, .82, .035, .32, 1.68, 1.228), '#fff']); d.push([box(.05, .82, .035, 1.05, 1.68, 1.232), '#fafbfa']); }
      p.push([box(.1, 2.36, .09, -.36, 2.14, Z), '#fff'], [box(.1, 2.3, .09, -3.72, 2.13, Z), '#fff'], [box(3.4, .09, .07, -2.04, 3.02, Z), '#fff'], [box(3.4, .05, .06, -2.04, 3.13, Z), '#fff'], [box(3.4, .06, .07, -2.04, 1.12, Z), '#fff'], [box(.22, 2.05, .07, -3.92, 2.1, z * 1.19), '#fff']);
      p.push([slab([[-4.14, 2.95], [-3.7, 2.95], [-3.3, 3.24], [-3.7, 3.42], [-4.02, 3.42]], z * 1.17, .1), '#fff'], [box(.14, .16, .1, -.18, 1.95, z * 1.25), '#fff'], [box(.26, .24, .1, -3.72, 1.28, z * 1.22), '#fff'], [box(.36, .2, .42, -4.42, 2.78, z * .94), '#fff']);
      for (let i = 0; i < 11; i++) d.push([box(.285, .13, .015, -3.52 + i * .3, 1.02, z * 1.222), i % 2 ? RD : WT]);
      // 뒷문 여닫는 실린더와 볼트
      d.push([rod(.075, [-4.05, 2.6], [-3.97, 1.45], z * 1.27), GY], [rod(.045, [-4.07, 2.8], [-3.95, 1.25], z * 1.27), SV], [box(.2, .24, .1, -4.06, 2.78, z * 1.25), GY], [box(.2, .16, .1, -3.95, 1.24, z * 1.25), GY]); for (const [x, y] of [[-3.86, 3.3], [-4.06, 2.78], [-3.95, 1.24], [-3.62, 1.2]]) d.push([disc(.055, .12, x, y, z * 1.26, 8), SV]);
      for (let i = 0; i < 4; i++) d.push([box(.012 + .1, .11, .012, bulge(2.25) + .13 + i * .11, 2.25, z * 1.156), i % 2 ? WT : RD]);
      d.push([new T.CapsuleGeometry(.09, .3, 4, 10).translate(-2.95, 1.42, z * 1.25), SV], [box(.2, .06, .12, -2.95, 1.18, z * 1.25), GY]);
      // 바퀴 덮개와 흙받이
      d.push([hood(F, .64, z * 1.06, .22, -.15, Math.PI - .1), BK], [disc(.62, .05, F, wr + .02, z * 1.0, 28), DK]); for (const x of [-2.7, -3.35]) d.push([box(.05, .5, .52, x, .6, z * .88), DK]); d.push([box(.35, .3, .3, -2.98, .72, z * .85), BK]); for (const x of [R1, R2]) d.push([disc(.56, .05, x, wr, z * .7, 24), DK]);
      // 집게 팔: 회전축에서 올라가 운전석 위를 넘어 앞으로 내려온다
      const A = z * 1.3, J = [[1.74, 1.06], [1.98, 1.42], [2.16, 1.75], [2.3, 2.42], [2.52, 2.62], [3.95, 2.78], [4.2, 2.64], [4.43, 1.85], [4.34, .68]];
      J.forEach((q, i) => { arm.push([disc(i ? .085 : .17, .09, q[0], q[1], A, i ? 14 : 6), IR]); if (i) arm.push([bar(J[i - 1], q, A, .17, .09), IR], [bar(J[i - 1], q, z * 1.33, .06, .05), '#5b5856']); });
      arm.push([disc(.075, .12, 1.74, 1.06, A, 12), DK], [disc(.11, .13, 1.93, 1.55, z * 1.27, 12), IR], [disc(.06, .17, 1.93, 1.55, A, 10), SV]);
      ram.push([rod(.075, [-.06, 1.1], [1.05, 1.36], z * 1.29), GY], [rod(.035, [1.0, 1.35], [1.93, 1.55], z * 1.29), '#6c6a68']); d.push([disc(.06, .14, -.08, 1.1, z * 1.29, 10), SV]);
      arm.push([rod(.075, [4.6, 1.62], [4.53, .95], z * 1.27), GY], [rod(.035, [4.61, 1.7], [4.52, .78], z * 1.27), SV], [bar([4.43, 1.72], [4.62, 1.68], z * 1.27, .12, .12), IR], [bar([4.36, .72], [4.54, .74], z * 1.27, .13, .12), IR]); for (const [x, y] of [[4.61, 1.68], [4.52, .74], [4.36, .7]]) arm.push([disc(.055, .18, x, y, z * 1.28, 10), SV]);
      // 앞 갈퀴
      fork.push([bar([4.52, .66], [4.56, 1.36], z * .8, .1, .09), IR], [bar([4.56, 1.36], [4.62, 1.46], z * .8, .09, .09), IR]); arm.push([box(.16, .17, .5, 4.52, .7, z * 1.0), IR]);
      // 운전석 옆
      const C = z * 1.062; d.push([slab([[2.8, 1.86], [3.63, 1.86], [3.5, 2.5], [2.8, 2.5]], C), GL], [slab([[3.02, 1.68], [3.67, 1.5], [3.69, 1.3], [3.14, 1.5]], C), GR], [slab([[2.8, 1.74], [2.93, 1.705], [3.03, 1.535], [2.91, 1.58]], C), GR], [slab([[2.66, 1.775], [2.73, 1.755], [2.82, 1.605], [2.75, 1.63]], C), GR]);
      d.push([box(.012, 1.45, .012, 2.7, 1.98, C), '#9fa3a5'], [box(.24, .07, .03, 2.86, 1.38, C), '#d9dbda'], [slab([[2.25, 2.68], [3.42, 2.68], [3.42, 2.72], [2.25, 2.72]], C), GR], [box(.13, .52, .2, 3.62, 2.08, z * 1.17), BK], [box(.05, .05, .2, 3.58, 2.36, z * 1.12), WT], [box(.02, .42, .15, 3.553, 2.08, z * 1.17), '#8d9ea8']);
      d.push([box(.3, .28, .12, 3.42, .58, z * 1.02), DK], [box(.3, .05, .2, 3.42, .5, z * 1.05), '#33373b']);
    }
    arm.push([new T.CylinderGeometry(.045, .045, 1.7, 14).rotateX(Math.PI / 2).translate(4.52, .7, 0), SV]);
    // 오른쪽 은색 공구함과 검은 흡기통, 왼쪽 흰 탱크와 사다리
    d.push([box(1.0, .5, .3, .66, .74, 1.05), SV]); for (const x of [.38, .92]) d.push([box(.05, .53, .33, x, .74, 1.05), '#e4e7e8']); d.push([side([[2.16, 1.7], [2.16, 2.98], [2.3, 3.06], [2.62, 3.02], [2.72, 2.86], [2.72, 2.72], [2.4, 2.66], [2.4, 1.7]], .3, .04).translate(0, 0, 1.0), '#131417']);
    d.push([box(.75, .4, .26, .5, .76, -1.05), '#e9ebea'], [box(.26, .46, .28, 1.08, .76, -1.05), WT]); for (const x of [.24, .76]) d.push([disc(.12, .05, x, .8, -1.19, 18), DK]); d.push([disc(.13, .05, .5, .8, -1.19, 18), WT]);
    for (const x of [-.52, -.84]) d.push([box(.05, 2.62, .05, x, 2.12, -1.33), GY], [box(.05, .05, .2, x, 3.42, -1.24), GY]); for (let i = 0; i < 10; i++) d.push([box(.32, .035, .035, -.68, .9 + i * .27, -1.33), GY]);
    // 운전석: 위는 흰색, 아래는 검정
    d.push([side([[2.26, 1.24], [2.26, 2.7], [2.34, 2.81], [3.14, 2.81], [3.46, 2.74], [3.585, 2.6], [3.72, 1.86], [3.76, 1.24]], 2.1, .06), WT]);
    const ar = []; for (let i = 0; i <= 14; i++) { const a = -.12 + (Math.PI + .2) * i / 14; ar.push([F + Math.cos(a) * .62, wr + Math.sin(a) * .62]); } d.push([side([[3.8, .36], ...ar, [1.94, .5], [1.94, 1.14], [3.79, 1.18], [3.83, .8]], 2.08, .04), BK]);
    d.push([side([[3.655, 2.56], [3.68, 2.56], [3.83, 1.86], [3.79, 1.86]], 1.8, .01), GL], [side([[3.5, 2.8], [3.76, 2.56], [3.79, 2.66], [3.54, 2.9]], 2.16, .02), BK], [box(.05, .03, .7, 3.845, 1.87, .3), DK], [box(.05, .03, .7, 3.845, 1.87, -.3), DK]);
    d.push([side([[3.84, .72], [3.92, .72], [3.89, 1.42], [3.82, 1.42]], 1.62, .02), DK]); for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) d.push([box(.02, .05, .13, 3.925 - i * .006, .8 + i * .125, (k - 4 + (i % 2) * .5 - .25) * .175), '#3b3f43']); d.push([lamp(.12, 3.93, 1.12, 0), '#b9bdc0'], [lamp(.095, 3.936, 1.12, 0), DK]);
    d.push([box(.1, .22, 1.9, 3.86, .5, 0), BK], [box(.02, .07, 1.0, 3.915, .62, 0), SV], [box(.5, .03, .5, 3.1, 2.885, 0), WT], [box(.36, .03, .5, 3.1, 2.895, 0), '#15171a']); for (let i = 0; i < 5; i++) d.push([box(.45, .012, .02, 2.78 - .1, 2.876, -.6 + i * .3), '#c9cbca']);
    for (const z of [-1, 1]) {
      const k = z < 0 ? 0 : 1; front.push([box(.06, .15, .32, 3.9, .7, z * .84), '#fff'], [box(.05, .07, .22, 3.91, .45, z * .82), '#fff']); bl[k].push([box(.05, .05, .32, 3.9, .81, z * .84), '#fff'], [box(.1, .06, .02, 3.3, 1.12, z * 1.05), '#fff'], [lamp(.045, -4.28, 1.0, z * 1.14), '#fff']);
      for (const q of [.84, 1.04]) { d.push([lamp(.082, -4.595, 2.78, z * q), WT]); rear.push([lamp(.062, -4.605, 2.78, z * q), '#fff']); } for (const q of [.6, .78, .96]) { d.push([lamp(.07, -4.265, 1.0, z * q), WT]); rear.push([lamp(.053, -4.275, 1.0, z * q), '#fff']); }
      d.push([cyl(.075, .05, 3.1, 2.89, z * .56, 16), '#2a2d30']);
    }
    // 스티커는 그림 한 장에 모아 한 번에 그린다. [그림 속 자리 x, y, 폭, 높이]
    let art; const signs = () => {
      if (art) return art; const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), FN = 'px Arial,Roboto,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const say = (s, X, Y, f, col, w, st = '900 ') => { x.font = st + f + FN; x.fillStyle = col; x.fillText(s, X, Y, w); };
      const loop = (X, Y, r, col) => { x.fillStyle = x.strokeStyle = col; x.lineWidth = r * .36; x.lineJoin = 'bevel'; const s = Math.sin(Math.PI / 6), k = Math.cos(Math.PI / 6), y = -r * .72; for (let i = 0; i < 3; i++) { x.save(); x.translate(X, Y + r * .1); x.rotate(i * Math.PI * 2 / 3); x.beginPath(); x.moveTo(-s * r * .5, y + k * r * .5); x.lineTo(0, y); x.lineTo(s * r * .42, y + k * r * .42); x.stroke(); x.translate(s * r * .4, y + k * r * .4); x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, -r * .34); x.lineTo(r * .38, 0); x.lineTo(0, r * .34); x.fill(); x.restore(); } x.lineJoin = 'round'; };
      const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
      x.fillStyle = '#f7f8f6'; x.fillRect(0, 0, 1024, 440); x.strokeStyle = '#14171a'; x.lineWidth = 8; rr(12, 12, 1000, 416, 14); x.stroke(); x.strokeStyle = GR; x.lineWidth = 11; rr(48, 52, 348, 336, 44); x.stroke(); loop(222, 236, 158, GR);
      say('G', 555, 168, 290, '#14171a'); say('O', 800, 168, 290, '#d22a2e'); x.fillStyle = '#d22a2e'; x.fillRect(440, 292, 520, 6); x.font = '900 92' + FN; x.fillStyle = '#14171a'; [...'GREEN'].forEach((s, i) => x.fillText(s, 490 + i * 104, 352));
      // 뒷문 주의판
      x.fillStyle = '#f2c81e'; x.fillRect(0, 448, 1024, 236); x.save(); x.beginPath(); x.rect(0, 448, 1024, 34); x.rect(0, 650, 1024, 34); x.rect(0, 448, 40, 236); x.rect(984, 448, 40, 236); x.clip(); x.fillStyle = '#17181a'; for (let i = -4; i < 16; i++) { x.beginPath(); x.moveTo(i * 80, 684); x.lineTo(i * 80 + 40, 684); x.lineTo(i * 80 + 220, 448); x.lineTo(i * 80 + 180, 448); x.fill(); } x.restore();
      x.fillStyle = '#17181a'; x.beginPath(); x.moveTo(112, 494); x.lineTo(166, 588); x.lineTo(58, 588); x.fill(); say('!', 112, 554, 66, '#f2c81e'); say('CAUTION', 545, 546, 124, '#17181a', 700); say('VEHICLE STOPS AND BACKS FREQUENTLY', 512, 622, 44, '#17181a', 900);
      say('TRUCK', 256, 756, 120, '#14171a', 500); say('GO', 620, 756, 110, '#3a3e42'); say('POWER', 800, 760, 54, '#d22a2e', 190, 'italic 900 ');
      x.fillStyle = '#17191c'; x.fillRect(0, 830, 330, 100); say('PLEASE DO', 200, 860, 38, '#fff', 210); say('NOT LITTER', 200, 902, 38, '#fff', 210); x.fillStyle = '#fff'; x.fillRect(34, 862, 40, 50); x.fillRect(28, 850, 52, 7);
      x.fillStyle = GR; x.fillRect(350, 830, 150, 180); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(425, 846); x.lineTo(486, 958); x.lineTo(364, 958); x.fill(); say('!', 425, 920, 82, '#17191c'); x.fillStyle = '#d22a2e'; x.fillRect(350, 968, 150, 42); say('CAUTION', 425, 990, 31, '#fff');
      loop(610, 918, 82, GR); say('RECYCLE', 610, 1002, 30, '#14171a'); loop(780, 918, 82, '#d22a2e');
      x.fillStyle = '#f7f8f6'; x.fillRect(880, 830, 140, 180); x.fillStyle = '#d22a2e'; x.fillRect(880, 830, 140, 46); say('DANGER', 950, 855, 32, '#fff'); x.fillStyle = '#17191c'; x.fillRect(892, 888, 116, 110); say('!', 950, 946, 96, '#fff');
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const P = [], N = [], U = [], quad = (q, n, [X, Y, w, h]) => { const uv = [[X, Y + h], [X + w, Y + h], [X + w, Y], [X, Y]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(...n); U.push(uv[i][0] / 1024, 1 - uv[i][1] / 1024); } };
      const wall = (x0, x1, y0, y1, Z, r) => { const z = Math.sign(Z), a = z > 0 ? x0 : x1, b = z > 0 ? x1 : x0; quad([[a, y0, Z], [b, y0, Z], [b, y1, Z], [a, y1, Z]], [0, 0, z], r); };
      for (const z of [1, -1]) { wall(-3.42, -1.14, 1.79, 2.77, z * 1.186, [0, 0, 1024, 440]); wall(-1.2, -.68 + (z > 0 ? 0 : -.3) + .02, 1.3, 1.45, z * 1.186, [0, 830, 330, 100]); wall(3.14, 3.68, 1.2, 1.35, z * 1.066, [540, 690, 370, 130]); wall(-4.42, -4.16, 1.3, 1.63, z * 1.156, [880, 830, 140, 180]);
        const v = [[2.36, 2.02], [2.36, 2.58], [2.52, 2.58], [2.52, 2.02]], Z = z * 1.066; quad((z > 0 ? [v[3], v[0], v[1], v[2]] : [v[1], v[2], v[3], v[0]]).map((_, i) => { const q = z > 0 ? [[2.52, 2.02], [2.52, 2.58], [2.36, 2.58], [2.36, 2.02]][i] : [[2.36, 2.02], [2.36, 2.58], [2.52, 2.58], [2.52, 2.02]][i]; return [q[0], q[1], Z]; }), [0, 0, z], [6, 696, 500, 120]); }
      wall(1.42, 1.68, 2.1, 2.4, -1.25, [350, 830, 150, 180]); wall(1.36, 1.62, 1.66, 1.95, -1.25, [520, 830, 180, 185]); wall(1.12, 1.35, 1.66, 1.95, -1.25, [700, 830, 160, 185]);
      { const xs = y => 3.832 - (y - 1.18) * .057; quad([[xs(1.5), 1.5, .48], [xs(1.5), 1.5, -.48], [xs(1.72), 1.72, -.48], [xs(1.72), 1.72, .48]], [1, .06, 0], [6, 696, 500, 120]); }
      for (let i = 0; i < 5; i++) { const y0 = 1.24 + i * .08, y1 = y0 + .08, a = bulge(y0) - .034, b = bulge(y1) - .034, n = Math.hypot(b - a, .08); quad([[a, y0, -.75], [a, y0, .75], [b, y1, .75], [b, y1, -.75]], [-.08 / n, (b - a) / n, 0], [0, 448 + 236 * (4 - i) / 5, 1024, 236 / 5]); }
      const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s));
      const glow = (c, e) => new T.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: .35, roughness: .25 });
      return art = [[g, new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .02, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2 })], ...[[-.56, '#1d4fd0', '#1560ff'], [.56, '#d4201c', '#ff1a10']].map(([z, c, e]) => [merge([[cyl(.09, .17, 3.1, 2.98, z, 16, .08), '#fff']]), glow(c, e)])];
    };
    // 집게 팔. 쉬는 모습은 한 덩어리(rest)로 두고, 수거할 때만 회전축에서 도는 팔, 갈퀴, 유압 실린더로 바꿔 끼운다
    // set(th, ph, ext): 팔이 올라간 각, 갈퀴와 통이 땅에서 기운 각, 앞으로 내민 집게 길이. fork에 쓰레기통을 붙인다
    let parts; const PV = [1.74, 1.06], TB = [4.52, .7], shift = (L, [x, y]) => merge(L.map(([g, c]) => [g.clone().translate(-x, -y, 0), c]));
    const arms = hull => {
      parts = parts || { rest: merge([...arm, ...ram, ...fork]), arm: shift(arm, PV), fork: shift(fork, TB), tine: merge([-1, 1].map(z => [box(1, .1, .1, .5, 0, z * .8), SV])), tube: merge([-1, 1].map(z => [rod(.075, [0, 0], [1.12, 0], z * 1.29), GY])), pin: merge([-1, 1].map(z => [rod(.035, [-1, 0], [0, 0], z * 1.29), '#6c6a68'])) };
      const mesh = g => { const m = new T.Mesh(g, partMat); m.castShadow = true; return m; }, rest = mesh(parts.rest), all = new T.Group(), A = new T.Group(), fk = new T.Group(), tine = mesh(parts.tine), tube = mesh(parts.tube), pin = mesh(parts.pin);
      A.position.set(...PV, 0); fk.position.set(TB[0] - PV[0], TB[1] - PV[1], 0); tube.position.set(-.06, 1.1, 0); A.add(mesh(parts.arm), fk); fk.add(mesh(parts.fork), tine); all.add(A, tube, pin); all.visible = false; hull.add(rest, all);
      const set = (th, ph, ext) => { const on = th > 0 || ext > 0; rest.visible = !on; all.visible = on; if (!on) return; A.rotation.z = th; fk.rotation.z = ph - th; tine.visible = ext > .02; tine.scale.x = Math.max(.02, ext); const x = PV[0] + Math.cos(th) * .19 - Math.sin(th) * .49, y = PV[1] + Math.sin(th) * .19 + Math.cos(th) * .49; pin.position.set(x, y, 0); tube.rotation.z = pin.rotation.z = Math.atan2(y - 1.1, x + .06); };
      return { set, fork: fk, PV, TB };
    };
    const extra = hull => { for (const [g, m] of signs()) hull.add(new T.Mesh(g, m)); return { arms: arms(hull) }; };
    geo.trash = { extra, wing: true, paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d, ...arm, ...ram, ...fork]), wr, hw: 1.08, b: CARS.trash.base / 2, tail: [0, 0], big: true, axles: [F, R1, R2], plate: [[3.93, .5, .52, .11], [-4.115, .7, .52, .11]] };
  }
  // 전기 굴절버스: 앞칸과 뒤칸이 주름 통로로 이어진 18m 버스. 앞칸 원점은 앞축과 가운데 축의 중간, 뒤칸 원점은 연결 핀
  {
    const K = CARS.arti, b = K.base / 2, wr = .48, GL = '#10161c', GL2 = '#1d2831', BK = '#15181b', GY = '#6d767d', BL = '#1f6fd6', p = [], d = [], tp = [], td = [], front = [], rear = [], bl = [], tb = [], LO = .34, HI = 3.2;
    // 바퀴 자리를 둥글게 파낸 옆모습
    const arch = x => { const o = [], R = .6, a0 = Math.asin((wr - LO) / R); for (let i = 0; i <= 12; i++) { const a = -a0 + (Math.PI + 2 * a0) * i / 12; o.push([x + Math.cos(a) * R, wr + Math.sin(a) * R]); } return o; };
    p.push([side([[5.13, LO], ...arch(b), ...arch(-b), [-3.8, LO], [-3.8, HI], [4.1, HI], [4.6, 3.1], [4.88, 2.86], [5.04, 2.3], [5.13, 1.25]], 2.5, .07), '#fff']);
    tp.push([side([[-.8, LO], ...arch(-K.tr.D), [-8.08, LO], [-8.13, .7], [-8.13, 2.7], [-8.03, 3.05], [-7.8, HI], [-.8, HI]], 2.5, .07), '#fff']);
    // 지붕 위 배터리와 냉난방기 덮개
    p.push([side([[-3.6, 3.2], [-3.5, 3.46], [2.6, 3.46], [3.5, 3.2]], 2.0, .05), '#fff']); tp.push([side([[-7.6, 3.2], [-7.3, 3.46], [-1.3, 3.46], [-1.1, 3.2]], 2.0, .05), '#fff']);
    for (const [L, x] of [[d, .9], [d, -2.1], [td, -3.1], [td, -5.9]]) { L.push([box(1.5, .05, 1.3, x, 3.475, 0), '#c3c9ce']); for (let i = 0; i < 6; i++) L.push([box(.05, .03, 1.2, x - .6 + i * .24, 3.505, 0), '#8d959c']); }
    // 바닥 틀과 바퀴집 안쪽
    d.push([box(8.7, .5, 1.36, .6, .5, 0), BK], [box(8.8, .06, 2.3, .6, 1.12, 0), BK]); td.push([box(7.2, .5, 1.36, -4.5, .5, 0), BK], [box(7.2, .06, 2.3, -4.5, 1.12, 0), BK]);
    // 앞유리는 옆 창까지 감긴다. 위쪽에 행선판
    d.push([side([[5.13, 1.12], [5.235, 1.12], [5.155, 2.3], [5.01, 2.88], [4.86, 3.02], [4.7, 2.95]], 2.36, .03), GL], [box(.04, .1, 2.1, 5.24, 1.09, 0), BL], [side([[5.0, .3], [5.0, .62], [5.25, .62], [5.24, .3]], 2.44, .05), BK], [box(.02, .09, 1.1, 5.255, .74, 0), '#2a3036']);
    for (const z of [-1, 1]) { d.push([box(.02, .62, .025, 0, 0, 0).rotateX(z * .95).translate(5.235, 1.38, z * .42), '#0a0b0c'], [box(.5, .05, .05, 5.2, 3.0, z * 1.2), BK], [box(.12, .42, .24, 5.46, 2.72, z * 1.24), BK], [box(.02, .36, .19, 5.395, 2.72, z * 1.24), '#aebbc4']); }
    // 뒷면: 뒤창, 점검문, 범퍼
    td.push([box(.04, .95, 1.96, -8.22, 2.12, 0), GL], [box(.04, .62, 1.9, -8.215, 1.0, 0), '#dfe3e6'], [box(.05, .02, 1.9, -8.23, 1.33, 0), GY], [box(.14, .26, 2.42, -8.2, .47, 0), BK]); for (let i = 0; i < 5; i++) td.push([box(.02, .025, .9, -8.24, .84 + i * .08, 0), '#9aa3aa']);
    // 옆 창 띠, 파란 선, 문
    const win = (L, x0, x1, bars, z) => { const Z = z * 1.253, m = (x0 + x1) / 2, w = x1 - x0; L.push([box(w, 1.62, .012, m, 2.05, Z), GL], [box(w, .045, .016, m, 1.215, Z), BL], [box(w, .035, .016, m, 2.88, Z), BL]); for (const [a, c] of bars) L.push([box(c - a - .05, 1.02, .016, (a + c) / 2, 1.86, Z), GL2], [box(c - a - .05, .02, .02, (a + c) / 2, 2.12, Z), '#0b0f12']); };
    const door = (L, x, w) => { const Z = 1.258; L.push([box(w, 2.08, .012, x, 1.47, Z), '#0c1014']); for (const s of [-1, 1]) L.push([box(w / 2 - .06, 1.9, .02, x + s * w / 4, 1.5, Z), GL2], [box(.035, 1.98, .03, x + s * (w / 2 - .02), 1.48, Z), GY], [box(.03, .7, .05, x + s * .07, 1.35, Z + .015), '#e8b820']); L.push([box(w + .04, .04, .03, x, 2.49, Z), GY], [box(w, .05, .06, x, .44, Z), '#e8b820']); };
    const gap = (x0, x1, n) => Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n]);
    win(d, -3.78, 5.0, gap(-3.7, 4.95, 6), -1); win(d, -3.78, 5.0, [...gap(-3.7, -1.0, 2), ...gap(.75, 3.35, 2)], 1); door(d, 4.12, 1.24); door(d, -.15, 1.36);
    win(td, -8.1, -.82, gap(-7.9, -.95, 5), -1); win(td, -8.1, -.82, [...gap(-7.9, -3.45, 3), ...gap(-1.95, -.95, 1)], 1); door(td, -2.7, 1.36);
    for (const z of [-1, 1]) {
      front.push([box(.05, .13, .46, 5.23, .87, z * .9), '#fff'], [box(.04, .03, .62, 5.235, .975, z * .86), '#fff']); bl.push([[box(.05, .07, .2, 5.225, .78, z * 1.1), '#fff'], [box(.16, .07, .02, 3.42, 1.03, z * 1.262), '#fff']]);
      rear.push([box(.05, .42, .14, -8.23, 1.02, z * 1.1), '#fff'], [box(.04, .05, .7, -8.24, 2.95, z * .36), '#fff']); tb.push([[box(.05, .16, .14, -8.23, 1.34, z * 1.1), '#fff'], [box(.16, .07, .02, -1.6, 1.03, z * 1.262), '#fff']]);
      for (const x of [1.6, .4, -1.4]) d.push([box(.12, .05, .02, x, .5, z * 1.262), '#e08a1c']); for (const x of [-1.3, -3.6, -6.4]) td.push([box(.12, .05, .02, x, .5, z * 1.262), '#e08a1c']);
    }
    // 글씨: 창 위 검은 띠와 앞뒤 행선판
    const tag = (W, H, draw) => { const c = document.createElement('canvas'); c.width = Math.round(W * 200); c.height = Math.round(H * 200); const x = c.getContext('2d'); x.textBaseline = 'middle'; draw(x, c.width, c.height); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }, F = 'px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif';
    const hex = (x, X, Y, r) => { for (let i = 0; i < 9; i++) { const u = X + (i * 53 % 7) * r * .9, v = Y + (i * 31 % 3 - 1) * r * .8; x.fillStyle = ['#1f6fd6', '#3e9bff', '#123f86'][i % 3]; x.beginPath(); x.moveTo(u, v - r / 2); x.lineTo(u + r / 2, v + r / 3); x.lineTo(u - r / 2, v + r / 3); x.fill(); } };
    const lit = t => new T.MeshBasicMaterial({ map: t, transparent: true }), plane = (w, h, x, y, z, ry) => new T.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z);
    let art; const make = () => { if (art) return art; const a = lit(tag(4.6, .26, (x, W, H) => { x.fillStyle = '#fff'; x.font = `800 ${H * .74}` + F; x.fillText('전기 굴절버스', 10, H * .54); x.fillStyle = '#4aa3ff'; x.font = `500 ${H * .62}` + F; x.fillText('ZERO EMISSION BUS', H * 6.2, H * .54); hex(x, W - H * 3.6, H * .5, H * .5); })), c = lit(tag(1.8, .28, (x, W, H) => { x.fillStyle = '#0a0b0c'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffa41f'; x.font = `800 ${H * .74}` + F; x.textAlign = 'center'; x.fillText('B1 시티 순환', W / 2, H * .54, W - 16); }));
      return art = { hull: [[plane(4.6, .26, .6, 2.66, 1.264, 0), a], [plane(4.6, .26, .6, 2.66, -1.264, Math.PI), a], [new T.PlaneGeometry(1.8, .28).rotateY(Math.PI / 2).rotateZ(.32).translate(5.12, 2.72, 0), c]], side: [[plane(4.6, .26, -4.2, 2.66, 1.264, 0), a], [plane(4.6, .26, -4.2, 2.66, -1.264, Math.PI), a], [plane(1.5, .24, -8.245, 2.5, 0, -Math.PI / 2), c]] }; };
    // 주름 통로: 앞칸 끝과 뒤칸 앞을 잇는 고리들을 꺾인 만큼 부채꼴로 편다
    const RN = 33;
    // 고리의 모서리 점은 위 오른쪽부터 한 바퀴 돈다
    const loop = []; { const w = 1.2, y0 = .42, y1 = 3.24, r = .2; for (let k = 0; k < 4; k++) for (let i = 0; i <= 3; i++) { const q = (k + i / 3) * Math.PI / 2, cy0 = k === 0 || k === 3 ? y1 - r : y0 + r, cz = k < 2 ? w - r : r - w; loop.push([cy0 + Math.cos(q) * r, cz + Math.sin(q) * r]); } }
    const bellows = () => {
      const m = loop.length, g = new T.BufferGeometry(), v = new Float32Array(RN * m * 3), col = new Float32Array(RN * m * 3), ix = []; let last = 9;
      for (let i = 0; i < RN; i++) for (let j = 0; j < m; j++) { const c = i % 2 ? .27 : .06; col.set([c, c * 1.04, c * 1.08], (i * m + j) * 3); if (i < RN - 1) { const a = i * m + j, e = i * m + (j + 1) % m; ix.push(a, a + m, e, e, a + m, e + m); } }
      g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(ix);
      const o = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide })); o.castShadow = true; o.frustumCulled = false;
      return { o, set(r) { if (Math.abs(r - last) < .002) return; last = r; const E = .84, hx = Math.cos(r) * E, hz = Math.sin(r) * E; for (let i = 0; i < RN; i++) { const t = i / (RN - 1), s = (1 - t) * (1 - t), x = hx * s - E * t * t, z = hz * s, a = -r * (1 - t), k = i % 2 ? 1 : .925, ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j < m; j++) { const y = (loop[j][0] - 1.83) * (i % 2 ? 1 : .96) + 1.83, q = loop[j][1] * k; v.set([x + q * sa, y, z + q * ca], (i * m + j) * 3); } } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } };
    };
    geo.arti = { doors: [[4.12, 1.24], [-.15, 1.36], [-2.7, 1.36, 1]], paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge([[box(.02, .05, .2, -3.79, 3.0, 0), '#fff']]), still: merge([...p, ...d]), wr, hw: 1.13, b, tail: [0, 0], big: true, plate: [[5.303, .46, .52, .11]],
      trailer: { x: -b - K.tr.h, paint: merge(tp), detail: merge(td), tail: merge(rear), blink: tb.map(merge), axles: [-K.tr.D], wz: 1.05, plate: [-8.275, .47, .52, .11], make, bellows } };
  }
  // 파란 시내버스 143: 모형 사진의 비율을 실제 크기로. 창이 비쳐서 좌석이 보인다. 원점은 차 가운데
  {
    const K = CARS.cng, F = K.wb - K.base / 2, B = -K.base / 2, wr = .5, BK = '#121416', GY = '#5d646b', SV = '#b9bfc4', p = [], d = [], gl = [], front = [], rear = [], bl = [], V3 = (x, y, z) => new T.Vector3(x, y, z);
    const at = (tab, y) => { let i = 0; while (i < tab.length - 2 && y > tab[i + 1][0]) i++; const [a, b] = [tab[i], tab[i + 1]], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k; };
    const LO = .35, TOP = 2.93, R = .23, HB = 1.25, XF = [[.35, 5.47], [.7, 5.5], [.98, 5.5], [1.03, 5.46], [1.3, 5.43], [2.4, 5.27], [2.7, 5.18], [2.93, 5.0]], XR = [[.35, 5.5], [2.1, 5.5], [2.7, 5.42], [2.93, 5.24]], DF = .22, DR = .12;
    const H = y => y <= TOP - R ? HB : HB - R + Math.sqrt(Math.max(0, R * R - (y - TOP + R) ** 2)), bend = t => 1 - Math.pow(Math.max(0, 1 - Math.min(1, Math.abs(t)) ** 3), 1 / 3);
    // 앞면과 뒷면: t는 -1..1 가로 자리, y는 높이
    const FR = (t, y) => [at(XF, y) - DF * bend(t), y, t * H(y)], RE = (t, y) => [-at(XR, y) + DR * bend(t), y, t * H(y)];
    const pane = (S, t0, t1, y0, y1, off = 0, nu = 24, nv = 6) => sheet((u, v) => S(t0 + (t1 - t0) * u, y0 + (y1 - y0) * v), nu, nv, off, 0, 1.4);
    const quad = (S, q, off, nu = 8, nv = 4) => sheet((u, v) => S((q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[3][0] * (1 - u) + q[2][0] * u) * v, (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[3][1] * (1 - u) + q[2][1] * u) * v), nu, nv, off, 0, 1.4);
    // 앞면
    p.push([pane(FR, -1, 1, LO, 1.31, 0, 40, 14), '#fff'], [pane(FR, -1, 1, 2.86, TOP, 0, 40, 3), '#fff']);
    d.push([pane(FR, -1, 1, 1.31, 1.4, .004, 40, 2), BK], [pane(FR, -1, 1, 2.4, 2.86, .004, 40, 6), BK], [pane(FR, -1, 1, LO, .6, .02, 40, 4), BK], [pane(FR, -1, 1, .6, .605, .012, 40, 1), BK]);
    for (const s of [-1, 1]) d.push([pane(FR, s * .95, s, 1.4, 2.4, .004, 6, 8), BK]);
    gl.push(pane(FR, -.95, .95, 1.4, 2.4, .002, 36, 10));
    d.push([quad(FR, [[-.49, .58], [.49, .58], [.47, .82], [-.47, .82]], .012, 12), '#3e62c4'], [quad(FR, [[-.465, .6], [.465, .6], [.445, .8], [-.445, .8]], .02, 12), '#08090a']);
    for (const s of [-1, 1]) {
      d.push([quad(FR, [[s * .5, .57], [s, .66], [s, .92], [s * .6, .84]], .024, 14), '#59656f'], [quad(FR, [[s * .5, .555], [s, .645], [s, .66], [s * .5, .57]], .027, 14), '#c6ced4']);
      const spot = (t, y, r, o) => sheet((u, v) => FR(s * (t + Math.cos(u * 6.2832) * r * v / 1.25), y + Math.sin(u * 6.2832) * r * v), 18, 2, o);
      for (const [t, y, r] of [[.67, .71, .055], [.78, .74, .075]]) d.push([spot(t, y, r * 1.22, .029), '#e3e8ec']), front.push([spot(t, y, r, .034), '#fff']);
      bl.push([[quad(FR, [[s * .87, .69], [s * .98, .7], [s * .98, .86], [s * .87, .83]], .032, 6), '#fff']]);
      d.push([spot(.74, .47, .07, .026), '#2b2f33'], [spot(.74, .47, .05, .03), '#0a0b0c']);
    }
    // 뒷면
    p.push([pane(RE, -1, 1, LO, 2.05, 0, 40, 8), '#fff'], [pane(RE, -1, 1, 2.77, TOP, 0, 40, 5), '#fff']); for (const s of [-1, 1]) p.push([pane(RE, s * .86, s, 2.05, 2.77, 0, 8, 6), '#fff']);
    d.push([pane(RE, -.86, .86, 2.05, 2.12, .006, 30, 1), BK], [pane(RE, -.86, .86, 2.71, 2.77, .006, 30, 1), BK]); for (const s of [-1, 1]) d.push([pane(RE, s * .82, s * .86, 2.1, 2.73, .006, 2, 4), BK]);
    gl.push(pane(RE, -.83, .83, 2.11, 2.72, .002, 24, 4)); d.push([pane(RE, -1, 1, LO, .7, .02, 40, 4), BK], [pane(RE, -.3, .3, .44, .66, .026, 8, 2), '#1d2023'], [pane(RE, -.77, .77, .72, 1.93, .004, 24, 6), '#1b3a93']);
    for (const s of [-1, 1]) { d.push([pane(RE, s * .82, s, .77, 1.42, .012, 8, 6), '#3a0a10']); for (const [y, h] of [[.79, .13], [1.1, .13], [1.255, .14]]) rear.push([pane(RE, s * .84, s * .985, y, y + h, .02, 8, 2), '#fff']); bl[s < 0 ? 0 : 1].push([pane(RE, s * .84, s * .985, .945, 1.075, .021, 8, 2), '#fff']); }
    // 지붕: 둥근 모서리까지 한 장으로 덮는다
    p.push([sheet((u, v) => { const w = u * 2 - 1, e = Math.abs(w), s = Math.sign(w) || 1, a = Math.min(1, (1 - e) / .2) * Math.PI / 2, y = TOP - R + R * Math.sin(a), t = e > .8 ? s : w / .8, z = e > .8 ? s * (HB - R + R * Math.cos(a)) : t * (HB - R), x0 = -at(XR, y) + DR * bend(t), x1 = at(XF, y) - DF * bend(t); return [x0 + (x1 - x0) * v, y + (e < .8 ? .012 * (1 - t * t) : 0), z]; }, 50, 6, 0, 0, 1.4), '#fff']);
    // 옆면: 아래 벽은 차체 색, 창 둘레는 검은 띠. 창은 진짜 구멍이고 유리를 따로 끼운다
    const xe = y => at(XF, y) - DF, X0 = -5.38, wall = (pts, z, c, L, holes = []) => { const s = new T.Shape(pts.map(q => new T.Vector2(...q))); for (const h of holes) { const [a, b, y0, y1] = h, q = .03, k = new T.Path(); k.moveTo(a + q, y0); k.lineTo(b - q, y0); k.quadraticCurveTo(b, y0, b, y0 + q); k.lineTo(b, y1 - q); k.quadraticCurveTo(b, y1, b - q, y1); k.lineTo(a + q, y1); k.quadraticCurveTo(a, y1, a, y1 - q); k.lineTo(a, y0 + q); k.quadraticCurveTo(a, y0, a + q, y0); s.holes.push(k); } L.push([new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }).translate(0, 0, z > 0 ? HB - .05 : -HB), c]); };
    const RA = .6, arch = x => { const o = [], a0 = Math.asin((wr - LO) / RA); for (let i = 0; i <= 14; i++) { const a = -a0 + (Math.PI + 2 * a0) * i / 14; o.push([x + Math.cos(a) * RA, wr + Math.sin(a) * RA]); } return o; };
    const W0 = 1.33, W1 = 2.66, D1 = [4.16, 5.06], D2 = [-.42, .98], cutY = .42, up = ([a, b]) => [[b, LO], [b, W0], [a, W0], [a, LO]];
    wall([[xe(LO), LO], ...arch(F), ...arch(B), [X0, LO], [X0, W0], [xe(W0), W0]], -1, '#fff', p);
    wall([[xe(LO), LO], ...up(D1), ...arch(F), ...up(D2), ...arch(B), [X0, LO], [X0, W0], [xe(W0), W0]], 1, '#fff', p);
    for (const s of [-1, 1]) {
      wall([[X0, W1], [xe(W1), W1], [xe(2.71), 2.71], [X0, 2.71]], s, '#fff', p); p.push([box(10.1, .035, .02, 0, 2.7, s * 1.252), '#fff']);
      for (const x of [F, B]) p.push([new T.TorusGeometry(RA + .012, .032, 6, 26, Math.PI + .5).rotateZ(-.25).translate(x, wr, s * 1.245), '#fff']);
      for (const x of [F, B]) d.push([box(1.24, .95, .04, x, .8, s * .62), '#0c0d0e'], [box(1.24, .04, .62, x, 1.14, s * .92), '#0c0d0e']);
    }
    const band = (z, x0, x1, bars) => {                   // 창 한 벌: 아래 큰 창과 위쪽 작은 창
      const h = []; for (const [a, b, low] of bars) { h.push([a, b, 1.4, low ? 2.24 : 2.19]); if (!low) h.push([a, b, 2.25, 2.59]); gl.push(box(b - a + .02, low ? .86 : 1.21, .008, (a + b) / 2, low ? 1.82 : 1.995, z * (HB - .02))); }
      wall([[x0, W0], [x1 || xe(W0), W0], [x1 || xe(W1), W1], [x0, W1]], z, BK, d, h); for (const [, b] of bars) if (b < (x1 || 9) - .12) d.push([box(.012, 1.3, .01, b + .045, 2, z * 1.253), '#2c3135']);
    };
    band(-1, X0 + .02, 0, [[-5.24, -4.45], [-4.36, -3.4], [-3.31, -1.9], [-1.81, -.94], [-.85, -.2], [-.11, .53], [.62, 1.6], [1.69, 2.68], [2.77, 3.96], [4.06, 5.0, 1]]);
    band(1, X0 + .02, -.5, [[-5.2, -4.1], [-4.01, -2.95], [-2.86, -1.4], [-1.31, -.6]]); band(1, 1.1, 4.08, [[1.19, 2.08], [2.17, 3.05], [3.14, 4.0, 1]]);
    for (const [a, b] of [[-.5, -.42], [.98, 1.1], [4.08, 4.16]]) p.push([box(b - a, 1.34, .05, (a + b) / 2, 1.995, HB - .025), '#fff']); wall([[5.06, W0], [xe(W0), W0], [xe(W1), W1], [5.0, W1]], 1, '#fff', p);
    for (const [a, b] of [D1, D2]) {                      // 닫힌 문: 두 짝
      const m = (a + b) / 2, w = b - a; d.push([box(w, .05, .06, m, 2.62, HB - .02), SV], [box(w, .07, .07, m, .385, HB - .03), '#2a2e32'], [box(.03, 2.2, .05, a + .015, 1.52, HB - .015), SV], [box(.03, 2.2, .05, b - .015, 1.52, HB - .015), SV]);
      for (const s of [-1, 1]) { const q = m + s * w / 4, u = w / 2 - .04; for (const k of [-1, 1]) d.push([box(.04, 2.16, .04, q + k * (u / 2 - .02), 1.5, HB - .012), BK]); d.push([box(u, .06, .04, q, .45, HB - .012), BK], [box(u, .05, .04, q, 2.56, HB - .012), BK], [box(.02, .55, .03, q - s * (u / 2 - .09), 1.35, HB + .012), SV]); gl.push(box(u - .06, 2.1, .008, q, 1.5, HB - .012)); }
    }
    // 뒤쪽 옆면의 그릴과 점검문 이음선, 주황 옆등
    for (const s of [-1, 1]) {
      const Z = s * 1.252; for (const [x, y0, y1] of [[-4.76, .46, .98], [-3.7, .46, .98]]) { d.push([box(.56, y1 - y0, .008, x, (y0 + y1) / 2, Z), '#16203f']); for (let i = 0; i < 8; i++) d.push([box(.56, .012, .012, x, y0 + .04 + i * .065, Z), '#3a55a8']); for (let i = 0; i < 6; i++) d.push([box(.012, y1 - y0, .012, x - .23 + i * .092, (y0 + y1) / 2, Z), '#3a55a8']); }
      for (const x of [-4.26, -3.24]) d.push([box(.01, .92, .006, x, .82, Z), '#152a6b']); d.push([box(1.02, .01, .006, -3.75, 1.27, Z), '#152a6b']);
      for (const x of s < 0 ? [4.36, 2.5, -1.62] : [2.75, 1.22, -4.2]) d.push([box(.16, .07, .02, x, .45, Z), '#d9731c']);
      bl[s < 0 ? 0 : 1].push([box(.14, .06, .02, 2.72, .72, s * 1.256), '#fff']);
    }
    // 지붕 위: 하얀 냉방기, 환기창, 앞쪽 둥근 환풍기
    d.push([side([[-1.68, 2.9], [-1.55, 3.13], [2.6, 3.16], [3.0, 2.9]], 2.02, .06), '#eef0f3'], [box(1.7, .02, .72, 1.75, 3.222, 0), '#d5d9df'], [box(1.5, .03, .5, 1.75, 3.23, 0), '#f1f3f5'], [box(1.72, .02, 1.0, -.38, 3.2, 0), '#dadee3']);
    for (const s of [-1, 1]) for (const x of [-.8, .04]) { d.push([box(.78, .03, .2, x, 3.2, s * .84), '#0e1012']); for (let i = 0; i < 9; i++) d.push([box(.012, .035, .2, x - .36 + i * .09, 3.203, s * .84), '#3d4347']); for (const q of [-.05, .05]) d.push([box(.78, .035, .012, x, 3.203, s * .84 + q), '#3d4347']); }
    for (const [x, z] of [[.24, -.18], [-.07, .17], [-.38, -.18], [-.69, .17], [-1.0, -.18]]) { d.push([cyl(.155, .03, x, 3.215, z, 20), '#0d0f10'], [new T.TorusGeometry(.155, .022, 6, 22).rotateX(Math.PI / 2).translate(x, 3.232, z), '#f1f3f5'], [cyl(.03, .03, x, 3.225, z, 8), '#4a5055']); for (let i = 0; i < 4; i++) d.push([box(.27, .006, .02, 0, 0, 0).rotateY(i * Math.PI / 4).translate(x, 3.234, z), '#33383c']); }
    for (const x of [3.6, -3.9]) p.push([box(.84, .05, .8, x, 2.955, 0), '#fff'], [box(.62, .05, .58, x, 2.995, 0), '#fff'], [cyl(.2, .06, x, 3.04, 0, 18), '#fff']); p.push([cyl(.21, .13, 4.55, 2.99, -.62, 20, .19), '#fff'], [box(.1, .05, .62, 4.98, 2.935, 0), '#fff']); for (const z of [-.24, 0, .24]) d.push([cyl(.03, .03, 5.0, 2.965, z, 8), '#d98a2b']);
    // 거울: 앞 모서리에서 휘어 내려온 검은 팔
    for (const q of [[[5.05, 2.62, 1.2], [5.38, 2.74, 1.36], [5.68, 2.66, 1.5], [5.76, 2.4, 1.55], [5.74, 2.15, 1.55]], [[5.05, 2.58, -1.2], [5.3, 2.66, -1.36], [5.48, 2.54, -1.45], [5.52, 2.34, -1.48], [5.5, 2.12, -1.48]]]) { const e = q[4]; d.push([new T.TubeGeometry(new T.CatmullRomCurve3(q.map(v => V3(...v))), 18, .045, 8), BK], [side([[-.09, -.24], [-.06, .24], [.07, .24], [.11, .1], [.11, -.12], [.05, -.24]], .26, .03).translate(e[0], e[1] - .1, e[2]), BK], [box(.01, .4, .2, e[0] - .125, e[1] - .1, e[2]), '#9fb0bb']); }
    // 와이퍼
    for (const [t, k] of [[.42, .5], [-.42, .5]]) d.push([quad(FR, [[t - k / 2, 1.42], [t - k / 2 + .02, 1.41], [t + k / 2, 1.5], [t + k / 2 - .02, 1.51]], .02, 8, 1), '#050607']);
    // 바닥과 안쪽: 앞은 낮은 바닥, 뒤는 한 단 높다
    d.push([box(10.4, .26, 1.16, 0, .46, 0), '#1a1c1f'], [box(1.0, .05, 2.36, 4.72, .52, 0), GY], [box(4.55, .05, 2.36, .57, .5, 0), GY], [box(10.3, .03, 1.2, 0, .6, 0), GY], [box(2.2, .06, 2.36, -4.26, 1.0, 0), GY], [box(2.2, .4, 2.36, -4.26, .8, 0), '#2a2d31'], [box(10.1, .03, 2.2, -.1, 2.7, 0), '#d8dce0'], [box(.34, .34, 2.1, 5.0, 1.2, 0), '#33383d'], [box(.03, 1.0, .72, 3.88, 1.5, -.84), '#6e757c']);
    const ST = '#6b727a', chair = (x, z, y) => d.push([box(.44, .1, .42, x, y + .42, z), ST], [box(.1, .72, .42, 0, .36, 0).rotateZ(.12).translate(x - .24, y + .44, z), ST], [box(.09, .14, .24, x - .33, y + 1.2, z), '#82898f']);
    for (const z of [-.98, -.55]) for (const x of [2.45, 1.65, .85, .05, -.75]) chair(x, z, .52); for (const x of [2.45, 1.65]) chair(x, .95, .52); for (const x of [-1.9, -2.75, -3.6, -4.4]) for (const z of [-.98, -.55, .55, .98]) chair(x, z, x < -3 ? 1.0 : .95); for (const z of [-.96, -.48, 0, .48, .96]) chair(-4.98, z, 1.0);
    chair(4.35, -.72, .75); d.push([new T.TorusGeometry(.22, .02, 6, 24).rotateY(Math.PI / 2).rotateZ(-1).translate(4.86, 1.5, -.72), '#17191c']);
    for (const [x, z] of [[1.05, .7], [-.5, .7], [3.0, .6], [-1.3, -.35], [4.05, .45]]) d.push([cyl(.018, 2.1, x, 1.62, z, 8), '#d7dbdf']); for (const z of [-.45, .45]) d.push([box(8.2, .025, .025, -.6, 2.45, z), '#d7dbdf']);
    // 글씨와 그림: 한 장에 모아 그리고 자리마다 잘라 붙인다. 붓글씨는 나눔손글씨 붓(OFL)의 윤곽
    const BR = [[2241, 'M106 -532Q105 -540 108 -549Q110 -558 111 -566Q112 -576 112 -584Q112 -592 115 -601Q136 -583 148 -558Q161 -532 168 -504Q175 -475 178 -445Q181 -415 183 -388Q183 -377 182 -375Q187 -375 192 -374Q196 -374 201 -374Q214 -371 222 -359Q231 -347 241 -336Q256 -319 254 -302Q251 -284 241 -265Q240 -264 242 -262L250 -261Q252 -260 255 -260Q258 -259 260 -258Q268 -255 276 -248Q285 -241 291 -236Q299 -231 304 -228Q308 -225 310 -220Q315 -200 306 -176Q298 -151 282 -126Q265 -100 242 -76Q219 -53 195 -35Q189 -30 182 -26Q176 -21 170 -17Q165 -17 160 -15Q155 -13 152 -15Q144 -20 142 -30Q140 -40 140 -47Q140 -51 137 -57Q134 -63 134 -67Q134 -74 134 -80Q135 -86 136 -92Q142 -159 162 -216Q182 -272 205 -317Q163 -312 124 -302Q85 -292 46 -281Q41 -279 38 -283Q36 -287 32 -291Q28 -295 24 -299Q21 -303 19 -308Q18 -311 16 -316Q14 -321 14 -324Q14 -327 16 -328Q18 -329 19 -331Q46 -346 80 -358Q113 -371 155 -374Q134 -409 121 -450Q108 -490 106 -532ZM356 159Q354 151 352 140Q350 130 348 125Q346 120 342 113Q337 106 335 101Q327 56 332 8Q338 -41 350 -77Q352 -84 356 -89Q359 -94 362 -100Q366 -108 368 -114Q370 -121 374 -126Q383 -126 387 -116Q391 -107 392 -94Q393 -82 392 -73Q392 -71 392 -70Q391 -69 391 -68Q425 -89 448 -100Q472 -111 501 -117Q529 -120 549 -113Q552 -101 552 -86Q553 -72 551 -60Q548 -40 541 -20Q534 1 526 21Q518 41 510 58Q501 75 495 87Q535 78 584 62Q633 47 672 32Q672 47 661 58Q650 69 636 80Q626 88 618 98Q611 109 602 114Q588 120 570 126Q553 132 536 138Q518 143 502 147Q485 151 473 153Q466 155 464 152Q461 149 457 144Q454 140 450 136Q447 132 448 126Q448 124 449 121Q450 118 451 116Q458 98 467 76Q476 54 484 32Q493 9 500 -12Q506 -33 508 -48Q497 -44 482 -38Q466 -32 449 -26Q432 -19 415 -12Q398 -6 385 -1Q380 47 372 86Q364 126 356 159ZM562 -511Q562 -493 560 -477Q559 -461 557 -445Q556 -430 553 -400Q550 -371 546 -336Q543 -301 539 -264Q535 -226 532 -196Q531 -186 530 -178Q529 -169 527 -161Q522 -166 520 -171Q517 -176 514 -194Q513 -200 508 -214Q504 -229 503 -236Q500 -265 500 -300Q501 -335 504 -370Q507 -404 513 -436Q519 -467 527 -489Q530 -499 534 -508Q539 -518 544 -528Q551 -528 554 -525Q558 -522 560 -519Q562 -513 562 -511ZM185 -108Q205 -122 222 -137Q240 -152 249 -166Q256 -179 246 -196Q237 -214 224 -229Q217 -213 210 -196Q204 -178 199 -162Q194 -145 190 -131Q186 -117 185 -108ZM1160 -385Q1160 -390 1172 -399Q1175 -401 1178 -402Q1182 -402 1186 -403Q1198 -406 1198 -404Q1199 -363 1199 -326Q1199 -290 1198 -254Q1196 -219 1194 -184Q1191 -149 1187 -110Q1185 -96 1184 -83Q1183 -70 1179 -58Q1170 -72 1166 -88Q1162 -104 1160 -121Q1159 -128 1157 -134Q1155 -140 1155 -148Q1153 -197 1155 -265Q1135 -248 1117 -240Q1082 -222 1046 -204Q1010 -187 973 -170Q970 -116 966 -76Q962 -37 959 -21Q958 -20 958 -17Q957 -15 957 -14Q957 -12 955 -12Q948 -11 938 -21Q936 -26 931 -30Q926 -35 924 -41Q913 -83 910 -130Q908 -177 912 -226Q916 -275 926 -325Q935 -375 949 -423Q950 -425 952 -429Q954 -433 956 -432Q958 -432 960 -428Q963 -425 966 -422Q969 -418 972 -412Q975 -407 978 -404Q979 -358 978 -312Q978 -267 976 -222Q1021 -244 1066 -263Q1110 -282 1155 -296Q1156 -319 1157 -342Q1158 -364 1160 -385ZM700 -294Q702 -227 704 -164Q707 -101 715 -44Q730 -52 750 -66Q770 -80 792 -97Q814 -114 836 -132Q857 -151 875 -168Q877 -169 879 -172Q881 -174 883 -174Q886 -174 886 -169Q886 -164 887 -162L883 -150Q885 -145 882 -140Q879 -135 876 -130Q849 -85 812 -42Q776 1 725 39Q719 44 713 45Q708 46 706 42Q703 39 698 34Q694 31 690 28Q687 25 684 18Q680 10 676 4Q671 -2 669 -9Q649 -66 651 -128Q653 -191 662 -251Q664 -259 668 -266Q673 -273 677 -281Q682 -292 686 -301Q689 -310 691 -310Q694 -310 696 -304Q698 -302 699 -300Q700 -299 700 -294ZM1381 16Q1408 1 1438 -16Q1467 -32 1496 -47Q1524 -62 1550 -74Q1576 -86 1595 -92Q1606 -95 1618 -100Q1629 -106 1634 -103Q1611 -83 1581 -62Q1551 -40 1519 -19Q1487 2 1454 20Q1422 39 1395 52Q1378 60 1372 63Q1366 66 1358 63Q1350 59 1347 52Q1344 45 1346 28Q1360 -32 1379 -82Q1398 -133 1426 -187Q1403 -182 1380 -173Q1358 -164 1331 -155Q1329 -154 1325 -152Q1321 -149 1318 -151Q1313 -154 1308 -162Q1304 -169 1299 -172Q1296 -178 1295 -188Q1294 -197 1296 -202Q1299 -209 1300 -210Q1302 -210 1304 -215Q1305 -218 1311 -218Q1317 -219 1320 -221Q1345 -241 1366 -264Q1387 -287 1402 -308Q1418 -330 1428 -348Q1439 -366 1444 -378Q1445 -382 1434 -384Q1423 -386 1412 -386Q1402 -386 1390 -384Q1378 -383 1366 -381Q1351 -378 1338 -373Q1324 -368 1319 -362Q1319 -359 1326 -356Q1332 -352 1335 -350Q1325 -344 1309 -346Q1301 -347 1294 -352Q1288 -356 1282 -361Q1277 -364 1274 -366Q1270 -367 1270 -371Q1269 -393 1292 -412Q1307 -424 1332 -434Q1357 -443 1384 -448Q1411 -453 1436 -454Q1462 -454 1479 -448Q1493 -443 1499 -434Q1500 -432 1502 -427Q1505 -422 1508 -416Q1510 -410 1512 -405Q1514 -400 1514 -397Q1516 -389 1512 -382Q1508 -375 1506 -367Q1503 -355 1494 -340Q1484 -326 1470 -310Q1457 -293 1440 -276Q1424 -259 1407 -243Q1426 -251 1448 -255Q1471 -259 1488 -258Q1494 -259 1500 -256Q1505 -252 1509 -247Q1513 -242 1514 -236Q1516 -229 1513 -224L1504 -209Q1499 -204 1494 -200Q1488 -197 1486 -193Q1473 -169 1462 -150Q1452 -130 1440 -108Q1429 -85 1415 -56Q1401 -27 1381 16ZM1754 -27Q1754 -20 1748 -18Q1743 -16 1741 -8Q1739 -3 1736 5Q1734 13 1729 14Q1725 15 1722 8Q1707 -35 1700 -98Q1694 -162 1692 -228Q1691 -294 1694 -354Q1696 -413 1699 -448Q1700 -458 1708 -463Q1715 -468 1718 -469Q1729 -474 1732 -478Q1736 -481 1738 -479Q1742 -476 1742 -470Q1743 -464 1745 -461Q1750 -407 1754 -350Q1757 -293 1758 -235Q1782 -252 1811 -262Q1840 -273 1869 -278Q1898 -284 1924 -286Q1951 -287 1970 -287Q1966 -277 1960 -268Q1954 -258 1950 -256Q1935 -251 1912 -244Q1889 -238 1863 -230Q1837 -221 1810 -209Q1783 -197 1759 -181Q1759 -141 1758 -102Q1756 -64 1754 -27ZM2181 -506Q2175 -471 2168 -431Q2160 -391 2153 -351Q2146 -311 2141 -274Q2136 -237 2135 -209L2120 -165Q2113 -158 2111 -148Q2109 -138 2109 -127Q2109 -116 2110 -105Q2110 -94 2108 -85Q2107 -80 2100 -74Q2094 -69 2090 -66Q2086 -63 2085 -63Q2084 -63 2076 -63Q2072 -118 2073 -176Q2074 -235 2080 -292Q2085 -350 2096 -404Q2107 -459 2123 -506Q2128 -511 2134 -512Q2139 -514 2147 -518Q2160 -526 2170 -526Q2175 -522 2178 -516Q2182 -511 2181 -506ZM2128 40Q2139 55 2128 69Q2118 82 2104 89Q2093 94 2088 92Q2084 90 2078 88Q2074 86 2064 84Q2055 81 2052 76Q2045 65 2042 52Q2040 40 2040 25Q2040 19 2045 16Q2050 12 2058 10Q2065 9 2072 9Q2079 9 2084 10Q2093 13 2095 18Q2097 24 2102 28Q2116 40 2128 40Z'], [2390, 'M419 -384Q422 -411 440 -429Q445 -433 450 -435Q455 -437 457 -429Q460 -414 459 -395Q456 -357 453 -306Q450 -256 447 -205Q499 -245 544 -270Q590 -296 626 -324L628 -330Q632 -338 638 -345Q645 -352 652 -356Q660 -361 667 -362Q674 -364 678 -361Q686 -354 688 -347Q690 -340 689 -333Q688 -326 685 -318Q682 -311 681 -304Q676 -281 670 -254Q665 -226 660 -199Q654 -172 650 -148Q646 -123 644 -106Q643 -101 646 -93Q650 -85 648 -81Q645 -78 640 -66Q639 -63 640 -56Q640 -48 639 -45L633 -38Q624 -48 617 -69Q610 -90 608 -105Q608 -143 610 -181Q611 -219 616 -257Q576 -219 532 -188Q489 -156 443 -109V-90Q445 -76 444 -60Q442 -43 440 -38Q423 -49 416 -66Q408 -84 405 -105Q403 -139 404 -179Q405 -219 408 -261Q403 -250 398 -240Q394 -231 392 -221Q328 -133 270 -72Q213 -11 168 23Q161 23 156 20Q151 16 146 14Q138 12 132 12Q125 11 120 7Q115 3 110 -2Q105 -6 100 -11Q94 -41 96 -77Q98 -113 106 -150Q113 -187 125 -222Q137 -258 151 -287Q158 -283 160 -268Q161 -254 162 -237Q163 -222 160 -222Q158 -221 157 -217Q146 -172 140 -134Q135 -96 134 -72Q143 -72 162 -84Q182 -96 206 -115Q231 -134 260 -159Q288 -184 316 -210Q343 -235 368 -260Q393 -284 411 -303Q413 -325 415 -346Q417 -366 419 -384ZM236 -330Q252 -324 245 -311Q242 -305 234 -299Q226 -293 219 -293H45Q31 -295 26 -299Q20 -303 18 -308Q16 -314 16 -322Q15 -329 23 -331Q37 -336 46 -340Q56 -344 76 -345Q87 -346 102 -346Q116 -346 131 -346Q146 -345 160 -344Q175 -342 187 -340Q200 -338 212 -336Q225 -333 236 -330ZM1000 -598Q1008 -523 1004 -440Q999 -358 963 -270H966Q979 -266 991 -261Q996 -259 1001 -258Q1006 -256 1009 -253Q1018 -244 1003 -221Q964 -150 934 -80Q943 -82 954 -86Q964 -91 969 -90Q989 -88 998 -82Q1001 -80 1005 -80Q1009 -79 1010 -77Q1014 -69 1012 -56Q1011 -44 1010 -39Q1008 -16 1005 12Q1002 39 992 54Q981 71 964 80Q947 90 930 104Q917 115 898 121Q879 127 868 127Q866 127 872 124Q879 121 881 116Q873 117 870 114Q867 111 863 109Q859 107 854 106Q850 106 848 101Q846 97 846 92Q847 86 847 82Q849 39 861 -4Q873 -46 889 -85Q905 -124 922 -160Q939 -195 952 -225Q943 -226 920 -220Q898 -215 872 -208Q845 -202 820 -196Q794 -190 779 -190Q775 -190 770 -201Q768 -203 766 -205Q764 -207 763 -209Q760 -216 758 -226Q757 -237 762 -241Q801 -269 841 -277Q881 -285 932 -277Q932 -314 932 -356Q933 -398 936 -438Q938 -477 942 -510Q945 -544 951 -564Q954 -574 960 -584Q966 -595 971 -602Q973 -605 976 -604Q979 -603 982 -600Q984 -597 987 -594Q990 -591 992 -591Q994 -590 996 -595Q997 -600 1000 -598ZM1363 -273Q1384 -273 1396 -266Q1407 -260 1408 -258Q1408 -257 1404 -254Q1399 -252 1392 -249Q1386 -246 1379 -244Q1372 -241 1366 -240Q1346 -235 1314 -228Q1282 -220 1250 -211L1238 -88Q1235 -84 1230 -84Q1226 -83 1221 -80Q1218 -78 1211 -74Q1204 -69 1201 -67Q1193 -63 1190 -64Q1188 -66 1187 -71Q1179 -162 1185 -258Q1191 -354 1221 -445Q1223 -448 1224 -450Q1224 -452 1229 -452Q1231 -452 1236 -446Q1241 -441 1244 -440Q1255 -436 1265 -428Q1275 -421 1272 -411Q1267 -371 1264 -332Q1260 -292 1255 -252Q1278 -257 1308 -264Q1337 -270 1363 -273ZM1103 -24Q1105 -20 1106 -7Q1108 6 1106 15Q1103 33 1100 53Q1098 73 1100 99Q1166 86 1230 63Q1293 40 1357 14Q1360 14 1362 12Q1363 10 1365 12Q1367 14 1365 19Q1363 24 1363 28Q1363 40 1358 45Q1326 63 1290 82Q1255 102 1218 118Q1181 133 1144 142Q1106 152 1071 150Q1066 148 1064 144Q1063 140 1061 135Q1059 130 1060 119Q1060 108 1059 103Q1058 98 1055 93Q1052 88 1052 83Q1054 50 1068 18Q1082 -13 1103 -24ZM881 65Q893 67 904 64Q914 60 922 55Q931 50 937 44Q943 37 946 31Q958 0 916 -37Q897 15 881 65ZM1592 -183Q1610 -192 1635 -201Q1660 -210 1684 -218Q1709 -225 1730 -230Q1752 -236 1764 -238Q1767 -236 1772 -238Q1776 -241 1777 -239Q1778 -236 1776 -235Q1773 -234 1771 -230Q1768 -224 1761 -220Q1759 -219 1757 -214Q1755 -210 1753 -209Q1739 -203 1720 -194Q1700 -185 1679 -175Q1658 -165 1638 -156Q1617 -146 1602 -139Q1597 -137 1592 -136Q1588 -136 1585 -134Q1564 -128 1558 -135Q1555 -139 1558 -145Q1560 -151 1561 -157Q1562 -162 1560 -168Q1557 -173 1559 -178Q1569 -206 1580 -236Q1592 -267 1602 -295Q1612 -323 1620 -346Q1628 -370 1631 -384Q1619 -382 1602 -376Q1585 -370 1566 -362Q1547 -354 1528 -346Q1510 -337 1494 -330Q1492 -291 1492 -254Q1493 -216 1494 -187Q1494 -184 1488 -177Q1483 -170 1483 -167Q1483 -156 1482 -146Q1480 -135 1475 -133Q1466 -162 1461 -198Q1456 -235 1454 -272Q1451 -310 1452 -344Q1452 -378 1454 -403Q1455 -406 1454 -407Q1454 -408 1454 -410Q1455 -411 1459 -415Q1463 -419 1473 -427Q1476 -427 1480 -428Q1485 -430 1490 -430Q1494 -431 1497 -430Q1500 -428 1500 -423Q1499 -415 1498 -407Q1498 -399 1497 -391Q1522 -408 1558 -426Q1594 -444 1627 -453Q1632 -454 1635 -454Q1638 -455 1643 -456Q1648 -457 1654 -454Q1660 -452 1664 -451Q1675 -448 1680 -440Q1686 -433 1691 -425Q1698 -417 1703 -410Q1708 -404 1701 -389Q1687 -341 1656 -290Q1626 -238 1592 -183ZM1762 12Q1762 16 1785 9Q1808 2 1844 -12Q1879 -25 1921 -44Q1963 -62 2001 -82Q2003 -83 2006 -84Q2008 -86 2010 -85Q2012 -85 2012 -83L2004 -67Q2002 -58 2000 -54Q1997 -51 1995 -46Q1993 -41 1992 -32Q1990 -23 1986 -20Q1932 22 1876 48Q1820 73 1771 89Q1764 91 1760 88Q1756 85 1750 85Q1743 85 1735 86Q1727 87 1722 82Q1714 73 1711 66Q1708 58 1703 47Q1701 42 1698 35Q1695 28 1696 21Q1698 -8 1704 -38Q1710 -67 1721 -94Q1724 -101 1734 -114Q1743 -127 1748 -134Q1751 -138 1756 -145Q1760 -152 1765 -158Q1768 -160 1768 -157Q1768 -154 1769 -152Q1773 -148 1773 -137Q1773 -120 1772 -100Q1770 -80 1768 -60Q1767 -40 1765 -22Q1763 -3 1762 12ZM1902 -512Q1902 -467 1902 -421Q1901 -375 1900 -331Q1898 -287 1894 -247Q1891 -207 1885 -175V-158Q1875 -158 1870 -166Q1868 -172 1868 -175Q1862 -220 1859 -269Q1856 -318 1856 -367Q1856 -416 1859 -462Q1862 -507 1868 -546Q1871 -557 1878 -557Q1882 -557 1884 -548Q1887 -539 1892 -530Q1894 -525 1898 -521Q1902 -517 1902 -512ZM2241 -27Q2247 -26 2255 -26Q2263 -26 2269 -24Q2275 -22 2280 -17Q2284 -12 2290 -9Q2298 -1 2294 12Q2293 14 2292 17Q2292 20 2290 23Q2290 43 2289 66Q2288 90 2285 115Q2282 140 2278 164Q2274 187 2268 207Q2262 213 2260 213Q2257 213 2255 206Q2253 200 2248 193Q2246 189 2244 184Q2242 178 2242 171Q2247 106 2242 41Q2231 43 2217 46Q2203 49 2187 52Q2171 55 2156 58Q2140 62 2127 65Q2116 68 2108 66Q2100 64 2091 58Q2086 55 2078 52Q2070 49 2065 44Q2063 42 2058 40Q2054 37 2053 35Q2051 30 2056 25Q2060 20 2064 17Q2078 10 2092 4Q2106 -2 2121 -7Q2123 -31 2125 -60Q2127 -89 2132 -120Q2138 -150 2148 -180Q2157 -211 2173 -239Q2115 -231 2063 -229Q2011 -227 1978 -232Q1978 -243 1981 -250Q1984 -256 1992 -261Q2000 -266 2010 -274Q2021 -281 2032 -283Q2074 -288 2108 -292Q2143 -296 2174 -300Q2188 -348 2194 -393Q2201 -438 2203 -486Q2203 -508 2180 -508Q2167 -508 2150 -507Q2133 -506 2114 -504Q2096 -503 2078 -502Q2059 -500 2044 -498Q2035 -496 2034 -503Q2034 -504 2037 -510Q2040 -516 2045 -520Q2048 -522 2052 -526Q2057 -529 2062 -531Q2077 -535 2096 -538Q2115 -541 2133 -542Q2151 -544 2166 -544Q2180 -545 2186 -544Q2191 -542 2195 -540Q2199 -537 2203 -535Q2208 -532 2213 -529Q2218 -526 2222 -522Q2225 -519 2226 -516Q2228 -512 2230 -507Q2235 -486 2233 -458Q2231 -430 2225 -402Q2219 -373 2210 -346Q2200 -320 2190 -302Q2219 -306 2246 -310Q2272 -313 2298 -316Q2305 -317 2311 -315Q2317 -313 2322 -313Q2327 -313 2336 -312Q2345 -311 2348 -309Q2353 -304 2358 -300Q2364 -297 2367 -292Q2369 -289 2368 -286Q2368 -282 2368 -278Q2330 -267 2286 -258Q2243 -249 2198 -242Q2196 -223 2193 -196Q2190 -169 2186 -138Q2182 -108 2176 -77Q2171 -46 2164 -19Q2187 -24 2206 -26Q2226 -28 2241 -27Z'], [4648, 'M174 -74Q176 -61 172 -48Q169 -34 174 -23Q177 -15 176 1Q176 17 174 28Q168 28 162 24Q157 19 151 12Q144 4 136 -4Q127 -11 123 -23Q110 -74 103 -130Q96 -187 93 -245Q90 -303 90 -360Q89 -416 89 -467Q89 -484 93 -488Q95 -490 98 -488Q102 -487 107 -486Q112 -485 116 -482Q120 -480 122 -478Q125 -475 128 -474Q131 -473 132 -468Q140 -369 151 -271Q162 -173 174 -74ZM653 -34Q702 -40 746 -48Q789 -56 828 -66Q867 -76 904 -88Q940 -101 976 -115Q991 -122 1003 -122Q1011 -122 1010 -115Q1012 -110 1014 -110Q1016 -109 1016 -97Q1016 -86 1010 -76Q1004 -66 999 -60Q990 -50 967 -38Q944 -27 912 -15Q880 -3 844 9Q808 21 774 31Q739 41 710 48Q682 56 666 59Q657 61 649 54Q641 46 636 44Q622 37 620 26Q619 15 612 -1Q604 -16 601 -32Q598 -49 597 -65Q595 -106 597 -147Q599 -188 601 -232Q603 -275 603 -322Q603 -368 598 -421Q600 -426 606 -422Q611 -418 617 -416Q622 -414 626 -412Q630 -411 633 -406Q643 -388 648 -344Q654 -299 656 -244Q657 -189 656 -132Q655 -76 653 -34ZM1202 -289 1185 -272Q1193 -273 1210 -276Q1226 -280 1242 -280Q1254 -278 1262 -272Q1270 -266 1272 -249Q1276 -225 1284 -200Q1293 -176 1298 -152Q1302 -128 1297 -106Q1292 -85 1270 -68Q1247 -33 1220 -10Q1192 14 1162 18Q1142 21 1118 12Q1094 4 1083 -17Q1080 -15 1078 -16Q1076 -18 1074 -20Q1072 -22 1070 -21Q1069 -20 1068 -22Q1067 -25 1067 -30V-32V-34Q1068 -69 1074 -104Q1079 -140 1090 -174Q1102 -207 1120 -236Q1139 -266 1168 -289Q1178 -295 1190 -293Q1192 -293 1195 -293Q1198 -293 1202 -289ZM1168 -221Q1162 -222 1161 -225Q1160 -228 1162 -232Q1163 -237 1166 -243Q1168 -249 1168 -255Q1147 -236 1136 -209Q1124 -182 1119 -154Q1114 -125 1114 -98Q1115 -71 1117 -51Q1119 -34 1124 -24Q1129 -13 1139 -11Q1150 -8 1168 -17Q1194 -30 1210 -53Q1226 -76 1236 -102Q1240 -116 1242 -136Q1245 -155 1241 -172Q1236 -195 1216 -206Q1195 -216 1168 -221ZM1586 -320Q1586 -250 1568 -182Q1550 -115 1527 -55Q1525 -49 1520 -44Q1515 -40 1510 -35Q1499 -23 1490 -13Q1482 -3 1471 5Q1463 12 1450 18Q1438 25 1433 20Q1414 -12 1400 -44Q1387 -76 1378 -110Q1368 -143 1361 -178Q1354 -214 1348 -252Q1346 -260 1349 -264Q1352 -268 1356 -271Q1359 -273 1360 -278Q1360 -284 1365 -286Q1373 -281 1377 -270Q1381 -260 1387 -249Q1392 -240 1396 -234Q1401 -229 1406 -218Q1418 -190 1428 -147Q1438 -104 1450 -58Q1469 -83 1484 -108Q1498 -132 1509 -156Q1520 -181 1530 -206Q1541 -230 1553 -256Q1557 -264 1562 -272Q1568 -281 1572 -289Q1577 -297 1579 -304Q1581 -312 1586 -320ZM1868 -308Q1875 -301 1881 -292Q1887 -284 1891 -275Q1899 -256 1900 -238Q1900 -219 1885 -193Q1868 -165 1842 -146Q1815 -127 1784 -122Q1762 -118 1740 -122Q1718 -127 1698 -142Q1692 -137 1688 -128Q1685 -118 1686 -110Q1688 -96 1696 -80Q1705 -63 1715 -57Q1732 -50 1762 -56Q1793 -62 1828 -74Q1862 -87 1896 -102Q1929 -118 1953 -129Q1953 -123 1950 -121Q1948 -119 1944 -114Q1939 -109 1933 -102Q1927 -95 1919 -90Q1909 -84 1904 -74Q1899 -65 1885 -57Q1866 -47 1846 -36Q1827 -26 1808 -18Q1789 -9 1770 -4Q1750 0 1731 -2Q1718 -4 1710 -9Q1701 -14 1689 -24Q1683 -29 1675 -34Q1667 -39 1663 -44Q1646 -69 1640 -98Q1634 -126 1638 -154Q1641 -183 1652 -210Q1663 -238 1681 -261Q1691 -274 1706 -288Q1720 -301 1738 -312Q1755 -322 1774 -328Q1794 -334 1814 -333Q1822 -332 1828 -328Q1835 -325 1843 -321Q1848 -319 1856 -316Q1863 -312 1868 -308ZM1839 -249Q1837 -258 1828 -265Q1819 -272 1808 -276Q1797 -281 1786 -282Q1775 -283 1770 -281Q1762 -278 1752 -270Q1741 -263 1732 -253Q1722 -243 1714 -232Q1705 -220 1701 -210Q1699 -207 1698 -200Q1696 -194 1698 -191Q1710 -176 1734 -176Q1757 -176 1784 -187Q1810 -198 1821 -210Q1822 -212 1826 -217Q1829 -222 1832 -228Q1835 -234 1838 -240Q1840 -246 1839 -249ZM2320 -326Q2320 -301 2328 -270Q2335 -240 2335 -204Q2335 -153 2337 -102Q2339 -51 2352 0Q2365 13 2367 26Q2369 38 2369 51Q2369 59 2362 76Q2356 93 2352 102Q2314 45 2296 -24Q2279 -92 2276 -164Q2272 -235 2280 -306Q2288 -378 2301 -442Q2307 -436 2309 -426Q2311 -417 2313 -406Q2315 -401 2316 -391Q2318 -381 2318 -370Q2319 -358 2320 -346Q2320 -335 2320 -326ZM2645 -335Q2643 -329 2638 -324Q2634 -320 2628 -318Q2622 -315 2616 -314Q2611 -313 2609 -313Q2596 -313 2584 -302Q2571 -292 2558 -279L2435 -138Q2459 -127 2495 -113Q2531 -99 2570 -80Q2609 -61 2646 -37Q2683 -13 2709 17Q2728 30 2734 37Q2739 44 2739 49Q2739 54 2738 58Q2737 62 2743 68Q2745 77 2742 82Q2738 87 2739 90Q2740 94 2736 92Q2731 90 2726 85Q2694 53 2656 30Q2618 7 2576 -12Q2533 -30 2486 -45Q2438 -60 2388 -76Q2365 -81 2360 -95Q2356 -104 2360 -114Q2363 -123 2366 -130Q2373 -144 2375 -158Q2377 -172 2386 -187Q2411 -212 2438 -244Q2464 -277 2492 -304Q2521 -331 2554 -347Q2586 -363 2624 -357Q2640 -356 2646 -348Q2651 -340 2645 -335ZM2979 -341Q2985 -341 2996 -342Q3008 -344 3021 -343Q3034 -342 3046 -338Q3057 -333 3063 -320Q3083 -300 3096 -264Q3109 -227 3111 -186Q3113 -146 3102 -107Q3091 -68 3063 -44Q3052 -33 3035 -16Q3018 2 3001 19Q2987 33 2972 44Q2957 54 2938 57Q2928 59 2922 54Q2916 48 2905 41Q2897 36 2886 32Q2875 29 2869 21Q2814 -49 2793 -153Q2790 -169 2792 -194Q2794 -219 2802 -246Q2809 -273 2824 -300Q2838 -326 2859 -345Q2879 -364 2911 -375Q2921 -381 2932 -380Q2944 -379 2956 -376Q2966 -374 2972 -366Q2979 -358 2979 -341ZM3063 -222Q3057 -241 3042 -258Q3028 -276 3010 -290Q2993 -303 2974 -312Q2954 -321 2937 -324Q2928 -324 2914 -316Q2900 -309 2886 -297Q2872 -285 2860 -270Q2848 -254 2843 -239Q2832 -205 2838 -162Q2845 -120 2865 -86Q2885 -53 2917 -36Q2949 -20 2990 -38Q3009 -44 3025 -66Q3041 -89 3052 -117Q3062 -145 3066 -174Q3069 -203 3063 -222ZM3554 -376Q3554 -332 3539 -295Q3532 -276 3520 -258Q3508 -239 3494 -222Q3479 -204 3464 -188Q3448 -173 3435 -160Q3465 -151 3502 -140Q3538 -130 3574 -116Q3610 -102 3643 -84Q3676 -67 3700 -45Q3707 -39 3709 -34Q3711 -28 3711 -20Q3711 -12 3712 -10Q3712 -8 3708 -2Q3705 3 3704 9Q3704 15 3700 17Q3695 19 3690 15Q3633 -22 3556 -52Q3478 -82 3401 -104Q3393 -104 3386 -101Q3379 -98 3369 -94Q3361 -91 3348 -87Q3334 -83 3333 -87Q3333 -103 3342 -116Q3351 -129 3358 -143Q3366 -160 3368 -165Q3371 -170 3376 -176Q3380 -181 3386 -188Q3391 -196 3402 -207Q3427 -231 3444 -252Q3462 -274 3474 -294Q3485 -315 3493 -335Q3501 -355 3509 -375Q3444 -373 3392 -364Q3340 -356 3285 -342Q3291 -304 3294 -256Q3297 -209 3300 -159Q3302 -109 3305 -60Q3308 -10 3316 32Q3321 46 3319 57Q3318 60 3318 62Q3318 64 3316 66Q3278 -24 3262 -128Q3245 -233 3263 -337Q3256 -336 3244 -333Q3232 -330 3218 -326Q3205 -322 3192 -318Q3180 -314 3171 -312L3148 -309Q3145 -318 3150 -322Q3154 -327 3156 -334Q3163 -358 3185 -370Q3194 -375 3200 -382Q3206 -389 3214 -393Q3241 -404 3275 -412Q3309 -420 3344 -424Q3380 -429 3416 -428Q3451 -428 3483 -421Q3493 -419 3502 -414Q3511 -408 3520 -404L3536 -394Q3557 -391 3554 -376ZM4071 -244Q4081 -242 4086 -240Q4090 -239 4091 -234L4074 -210Q4068 -205 4058 -202Q4049 -199 4041 -197Q4018 -195 3990 -194Q3962 -193 3932 -192Q3902 -190 3872 -189Q3841 -188 3814 -187Q3814 -145 3814 -109Q3815 -73 3817 -51Q3842 -55 3875 -64Q3908 -73 3946 -85Q3984 -97 4025 -111Q4066 -125 4105 -140Q4119 -145 4132 -148Q4144 -152 4157 -156Q4157 -152 4156 -150Q4155 -149 4153 -147Q4150 -139 4144 -133Q4138 -128 4132 -124Q4127 -120 4123 -117Q4118 -113 4114 -105Q4111 -97 4100 -90Q4035 -50 3969 -24Q3903 2 3829 23Q3812 28 3802 24Q3792 21 3785 6Q3783 -2 3780 -7Q3777 -12 3766 -20Q3761 -24 3761 -34Q3761 -43 3760 -54Q3758 -78 3758 -112Q3757 -147 3758 -186H3732Q3723 -187 3719 -188Q3715 -190 3707 -198Q3707 -205 3710 -207Q3714 -209 3717 -213Q3720 -217 3722 -222Q3725 -227 3730 -229Q3735 -230 3742 -231Q3750 -232 3760 -234Q3762 -271 3764 -308Q3765 -345 3767 -377H3753Q3741 -377 3736 -380Q3732 -382 3730 -384Q3728 -387 3727 -390Q3726 -392 3721 -393Q3713 -394 3713 -396Q3713 -398 3709 -400Q3705 -403 3712 -407Q3720 -411 3728 -423Q3735 -430 3736 -434Q3738 -438 3749 -443Q3759 -448 3787 -449Q3815 -450 3850 -448Q3885 -447 3922 -444Q3958 -440 3984 -435Q4000 -431 4013 -426Q4026 -420 4038 -411Q4038 -408 4034 -408Q4029 -407 4027 -405Q4023 -402 4019 -400Q4015 -399 4012 -397Q4008 -395 4004 -394Q3988 -389 3970 -386Q3953 -382 3932 -380Q3910 -378 3882 -378Q3853 -377 3816 -377Q3815 -348 3814 -313Q3814 -278 3814 -241Q3862 -246 3920 -250Q3979 -253 4030 -254Q4041 -254 4051 -249Q4061 -244 4071 -244ZM4612 -179Q4609 -174 4604 -172Q4598 -171 4593 -168Q4588 -165 4583 -160Q4578 -155 4573 -152Q4587 -98 4595 -58Q4603 -18 4605 2Q4607 22 4608 46Q4609 70 4609 90Q4609 105 4608 114Q4606 124 4603 133Q4591 118 4584 101Q4576 84 4568 67Q4551 16 4536 -40Q4520 -96 4505 -154Q4477 -155 4445 -155Q4413 -155 4381 -155Q4349 -155 4320 -154Q4292 -154 4271 -153Q4269 -147 4267 -139Q4261 -126 4257 -110Q4253 -95 4250 -78Q4247 -60 4243 -41Q4239 -22 4233 -3Q4246 -3 4258 -12Q4271 -20 4284 -20Q4275 -11 4268 0Q4262 11 4257 29Q4256 34 4251 40Q4246 45 4244 48Q4242 52 4240 56Q4238 61 4235 63Q4228 67 4223 68Q4218 68 4216 65Q4208 53 4206 40Q4203 26 4201 11Q4201 -16 4208 -59Q4215 -102 4226 -151Q4218 -153 4210 -158Q4202 -164 4196 -166Q4185 -171 4178 -172Q4171 -172 4163 -179L4224 -195Q4229 -195 4237 -197Q4249 -244 4261 -287Q4273 -330 4284 -360Q4292 -383 4304 -413Q4315 -443 4330 -470Q4346 -498 4366 -518Q4385 -538 4408 -543Q4415 -545 4422 -546Q4429 -547 4437 -547Q4445 -547 4449 -540Q4453 -532 4461 -521Q4466 -512 4470 -506Q4475 -499 4480 -479Q4504 -406 4525 -332Q4546 -259 4562 -194L4623 -181ZM4408 -500Q4391 -477 4376 -450Q4361 -422 4346 -386Q4331 -351 4316 -306Q4301 -260 4285 -203Q4337 -209 4389 -210Q4441 -211 4492 -206Q4471 -287 4451 -364Q4431 -440 4408 -500Z']], PX = 270, F1 = 'px "Do Hyeon","Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif', F2 = 'px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif';
    const txt = (x, s, X, Y, h, c, a = 'left', w, f = '700 ', F = F2) => { x.font = f + h + F; x.fillStyle = c; x.textAlign = a; x.fillText(s, X, Y, w); };
    const brush = (x, n, X, Y, w, c) => { const [W, s] = BR[n], k = w / W; x.save(); x.translate(X, Y); x.scale(k, k); x.fillStyle = c; x.fill(new Path2D(s)); x.restore(); };
    const cngO = (x, X, Y, r) => { x.save(); x.translate(X, Y); x.rotate(-.25); x.fillStyle = '#f0bf1d'; x.beginPath(); x.ellipse(0, 0, r * 1.3, r, 0, 0, 7); x.fill(); x.restore(); txt(x, 'CNG', X, Y + r * .06, r * .86, '#2b3f92', 'center', r * 2.1, '900 '); };
    const ink = (x, X, Y, r) => { for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(${110 + i * 3},${18 + i % 4 * 9},${36 + i % 3 * 9},.4)`; x.beginPath(); x.ellipse(X + (i * 37 % 11 - 5) * r * .1, Y + (i * 23 % 9 - 4) * r * .11, r * (.45 + i % 5 * .1), r * (.4 + i % 4 * .11), i, 0, 7); x.fill(); } };
    const slogan = (x, W, Y, h) => { x.save(); x.beginPath(); x.rect(0, 0, W, h); x.clip(); ink(x, W * .05, h * .84, h * .32); x.restore(); brush(x, 0, W * .13, h * .52, W * .37, '#1b1d24'); brush(x, 1, W * .52, h * .52, W * .4, '#27407c'); const S = [['우리는 ', '#2a3566'], ['신호위반', '#c3222b'], ['을 절대 하지 않습니다', '#2a3566']]; x.font = '900 100' + F2; const f = Math.min(h * .15, W * .62 / x.measureText(S.map(q => q[0]).join('')).width * 100); let X = W * .26; for (const [s, c] of S) { txt(x, s, X, h * .77, f, c, 'left', undefined, '900 '); X += x.measureText(s).width; } };
    const dots = (x, W, H, n) => { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#0009'; for (let i = 0; i < W; i += n) x.fillRect(i, 0, 1, H); for (let i = 0; i < H; i += n) x.fillRect(0, i, W, 1); x.globalCompositeOperation = 'source-over'; };
    const stops = ['북한산국립공원', '성신여대입구', '종로2~4가', '명동', '고속터미널', '압구정동', '무역센터', '은마아파트', '개포동'];
    const ART = {
      ad: [2.52, .92, (x, W, H) => { x.fillStyle = '#dfe2e6'; x.fillRect(0, 0, W, H); slogan(x, W, 0, H); }],
      back: [1.88, 1.18, (x, W, H) => { x.fillStyle = '#58a9cf'; x.fillRect(0, 0, W, H); const h = H * .58; x.save(); x.translate(W * .02, H * .02); x.fillStyle = '#e3e5e8'; x.fillRect(0, 0, W * .96, h); slogan(x, W * .96, 0, h); x.restore(); txt(x, '천연가스버스', W / 2, H * .72, H * .11, '#f0c53a', 'center', undefined, '900 '); cngO(x, W / 2, H * .87, H * .075); }],
      korea: [1.4, .86, (x, W, H) => { x.fillStyle = '#e6e8ea'; x.fillRect(0, 0, W, H); const r = H * .22, X = W * .2, Y = H * .42; x.save(); x.translate(X, Y); x.rotate(.5); x.fillStyle = '#23408f'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.fillStyle = '#c4242c'; x.beginPath(); x.arc(0, 0, r, Math.PI, 0); x.arc(r / 2, 0, r / 2, 0, Math.PI, true); x.arc(-r / 2, 0, r / 2, 0, Math.PI); x.fill(); x.fillStyle = '#23408f'; x.beginPath(); x.arc(r / 2, 0, r / 2, 0, 7); x.fill(); x.fillStyle = '#c4242c'; x.beginPath(); x.arc(-r / 2, 0, r / 2, 0, 7); x.fill(); x.restore(); brush(x, 0, W * .44, H * .34, W * .42, '#17181c'); brush(x, 1, W * .42, H * .67, W * .54, '#17181c'); brush(x, 2, W * .38, H * .92, W * .56, '#17181c'); }],
      led: [1.7, .32, (x, W, H) => { x.fillStyle = '#1a1318'; x.fillRect(0, 0, W, H); txt(x, '143', W * .03, H * .54, H * .96, '#ff3326', 'left', W * .3); txt(x, '정릉', W * .47, H * .29, H * .42, '#c6e64a', 'center'); txt(x, '북한산', W * .47, H * .74, H * .42, '#c6e64a', 'center'); txt(x, '↔', W * .665, H * .52, H * .5, '#ff3326', 'center'); txt(x, '개포동', W * .85, H * .53, H * .46, '#c6e64a', 'center'); dots(x, W, H, 4); }],
      ledS: [.86, .27, (x, W, H) => { x.fillStyle = '#0d1210'; x.fillRect(0, 0, W, H); txt(x, 'Bukhan', W * .15, H * .32, H * .3, '#7fd04a', 'center', W * .28); txt(x, 'san', W * .15, H * .7, H * .3, '#7fd04a', 'center'); txt(x, '143', W * .5, H * .54, H * .86, '#a4ea4e', 'center', W * .36); txt(x, 'Gaepo', W * .85, H * .32, H * .3, '#7fd04a', 'center', W * .28); txt(x, '-dong', W * .85, H * .7, H * .3, '#7fd04a', 'center'); dots(x, W, H, 4); }],
      map: [1.66, .56, (x, W, H) => { x.fillStyle = '#e9ebed'; x.fillRect(0, 0, W, H); const n = stops.length, w = W * .78 / n; stops.forEach((s, i) => { const e = !i || i === n - 1, X = W * .01 + i * w; if (e) { x.fillStyle = '#272b45'; x.fillRect(X, H * .03, w * .9, H * .94); } else { x.fillStyle = '#9aa0a8'; x.fillRect(X + w * .94, H * .05, 1.5, H * .9); } const h = Math.min(H * .15, H * .9 / s.length); [...s].forEach((c, k) => txt(x, c, X + w * .45, H * .5 + (k - (s.length - 1) / 2) * h, h * .92, e ? '#fff' : '#20242c', 'center')); }); x.fillStyle = '#272b45'; x.fillRect(W * .8, H * .03, W * .19, H * .94); txt(x, '143', W * .895, H * .25, H * .3, '#fff', 'center'); txt(x, '북한산국립공원', W * .895, H * .5, H * .13, '#fff', 'center', W * .17); txt(x, '↕', W * .895, H * .65, H * .14, '#fff', 'center'); txt(x, '개포동', W * .895, H * .82, H * .15, '#fff', 'center'); }],
      no: [.5, .3, (x, W, H) => txt(x, '143', W / 2, H * .54, H * .98, '#14161a', 'center', W, '500 ')], noW: [.42, .26, (x, W, H) => txt(x, '143', W / 2, H * .54, H * .98, '#eef1f4', 'center', W)],
      noR: [.5, .3, (x, W, H) => { x.fillStyle = '#24439f'; x.fillRect(0, 0, W, H); txt(x, '143', W / 2, H * .55, H * .9, '#eef1f4', 'center', W * .9); }], id: [.42, .18, (x, W, H) => txt(x, '1641', W / 2, H * .55, H * .98, '#eef1f4', 'center', W, '500 ')],
      gas: [.96, .24, (x, W, H) => { cngO(x, H * .62, H * .5, H * .42); txt(x, '천연가스버스', H * 1.3, H * .54, H * .6, '#f0c53a', 'left', W - H * 1.35, '900 '); }], gas2: [.66, .36, (x, W, H) => { cngO(x, W * .3, H * .32, H * .27); txt(x, '천연가스버스', W * .5, H * .82, H * .3, '#f0c53a', 'center', W, '900 '); }],
      chair: [.22, .22, (x, W, H) => { x.fillStyle = '#f0bf1d'; x.fillRect(0, 0, W, H); x.strokeStyle = x.fillStyle = '#15171a'; x.lineWidth = W * .08; x.lineCap = 'round'; x.beginPath(); x.arc(W * .4, H * .2, W * .08, 0, 7); x.fill(); x.beginPath(); x.moveTo(W * .42, H * .36); x.lineTo(W * .44, H * .56); x.lineTo(W * .64, H * .56); x.lineTo(W * .74, H * .78); x.stroke(); x.beginPath(); x.arc(W * .44, H * .64, W * .2, .5, 4); x.stroke(); }]
    };
    let sheetArt; const UVS = {}, paintArt = () => {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.textBaseline = 'middle'; let X = 4, Y = 4, h = 0;
      for (const [k, [w, q, f]] of Object.entries(ART).sort((a, b) => b[1][1] - a[1][1])) { const W = Math.round(w * PX), Q = Math.round(q * PX); if (X + W > 2044) { X = 4; Y += h + 6; h = 0; } x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, W, Q); x.clip(); f(x, W, Q); x.restore(); UVS[k] = [X / 2048, 1 - (Y + Q) / 1024, W / 2048, Q / 1024]; X += W + 6; h = Math.max(h, Q); }
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return { std: new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2 }), lit: new T.MeshBasicMaterial({ map: t }) };
    };
    // f(u, v): 그림의 왼쪽 아래가 (0, 0)
    const stick = (list) => { const P = [], N = [], U = []; for (const [k, f, nu = 1, nv = 1] of list) { const [u0, v0, uw, vh] = UVS[k], pt = (i, j) => [f(i / nu, j / nv), [u0 + uw * i / nu, v0 + vh * j / nv]]; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), e = pt(i, j + 1), n = V3(...b[0]).sub(V3(...a[0])).cross(V3(...e[0]).sub(V3(...a[0]))).normalize(); for (const q of [a, b, c, a, c, e]) { P.push(...q[0]); N.push(n.x, n.y, n.z); U.push(...q[1]); } } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g; };
    const L_ = (k, x, y) => { const [w, h] = ART[k]; return [k, (u, v) => [x + w / 2 - w * u, y - h / 2 + h * v, -1.259]]; }, R_ = (k, x, y) => { const [w, h] = ART[k]; return [k, (u, v) => [x - w / 2 + w * u, y - h / 2 + h * v, 1.259]]; };
    const face = (S, s, k, z, y, off) => { const [w, h] = ART[k]; return [k, (u, v) => { const Y = y - h / 2 + h * v, q = S((z + s * (w / 2 - w * u)) / H(Y), Y); q[0] += s * off; return q; }, 12, 6]; };
    let G1, G2; const GM = new T.MeshStandardMaterial({ color: '#5f7480', transparent: true, opacity: .42, roughness: .06, metalness: .3, envMapIntensity: 1.2, depthWrite: false }); GM.userData.glass = true; const gg = merge(gl.map(g => [g, '#fff']));
    const extra = hull => {
      if (!sheetArt) { sheetArt = paintArt(); G1 = stick([L_('ad', .76, .8), L_('no', -1.28, .92), L_('gas', 4.62, 1.0), L_('id', 4.53, 2.45), R_('korea', -1.13, .82), R_('map', 2.02, 1.0), R_('chair', 1.12, 1.2), R_('gas2', -4.78, 1.18), face(FR, 1, 'noW', .88, 1.56, .012), face(FR, 1, 'gas', -.62, 1.56, .012), face(RE, -1, 'back', 0, 1.325, .012), face(RE, -1, 'noR', .72, 2.29, .012)]); G2 = stick([face(FR, 1, 'led', 0, 2.62, .012), R_('ledS', 3.57, 2.43)]); }
      const g = new T.Mesh(gg, GM); g.renderOrder = 1; const a = new T.Mesh(G1, sheetArt.std); a.renderOrder = 2; hull.add(g, a, new T.Mesh(G2, sheetArt.lit)); return {};
    };
    geo.cng = { extra, wing: true, doors: [[4.61, .9], [.28, 1.4]], paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d]), wr, hw: 1.12, b: K.base / 2, tail: [0, 0], big: true, axles: [F, B], plate: [[5.53, .7, .52, .11], [-5.532, .55, .52, .11]] };
  }
  // 거리의 차: 시내버스와 배달 오토바이
  {
    const p = [], d = [], b = 2.8, GL = '#141b21', wr = .48;
    p.push([side([[-5.45, .42], [-5.5, 2.75], [-5.4, 3.0], [-5.1, 3.1], [5.05, 3.1], [5.3, 3.0], [5.43, 2.6], [5.5, 1.25], [5.5, .42]], 2.5, .1), '#fff']);
    d.push([side([[5.4, 1.12], [5.625, 1.12], [5.555, 2.56], [5.3, 2.56]], 2.3, .01), GL], [side([[5.2, 2.56], [5.56, 2.56], [5.44, 2.96], [5.1, 2.96]], 2.1, .01), '#0c0d0f'], [box(.02, .2, 1.3, 5.53, 2.75, 0), '#e58a1c'], [box(.05, 1.0, 2.0, -5.61, 2.15, 0), GL], [box(9.6, .18, 1.5, -.1, 3.16, 0), '#d6dadd'], [box(1.9, .24, 1.6, -2.6, 3.2, 0), '#b4babf'], [box(10.9, .22, 2.36, 0, .36, 0), '#23272b']);
    for (const z of [1, -1]) { const Z = z * 1.253; d.push([box(10.2, .98, .02, -.12, 2.05, Z), GL]); for (let i = 0; i < 7; i++) d.push([box(.05, .98, .03, -4.2 + i * 1.42, 2.05, Z), '#2c3339']); d.push([box(10.4, .1, .02, -.1, 1.36, Z), '#f1f3f4'], [box(.08, .34, .2, 5.62, 2.2, z * 1.36), '#17191b'], [box(.3, .05, .1, 5.5, 2.42, z * 1.3), '#17191b']); for (const x of [b, -b]) d.push([disc(wr + .1, .06, x, .52, z * 1.24, 28), '#0b0c0d']); }
    for (const x of [4.25, -.35]) { d.push([box(1.15, 2.05, .03, x, 1.55, 1.255), '#10161b'], [box(.05, 2.05, .035, x, 1.55, 1.258), '#5d666d'], [box(1.25, .06, .035, x, 2.6, 1.258), '#5d666d']); }
    const front = [], rear = [], bl = []; for (const z of [-1, 1]) { front.push([box(.05, .2, .42, 5.61, .86, z * .88), '#fff']); rear.push([box(.05, .34, .16, -5.61, 1.1, z * 1.05), '#fff']); bl.push([[box(.05, .1, .2, 5.61, 1.03, z * 1.05), '#fff'], [box(.05, .16, .16, -5.61, 1.4, z * 1.05), '#fff'], [box(.2, .08, .02, 3.4, 1.0, z * 1.265), '#fff']]); }
    geo.bus = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d]), wr, hw: 1.14, b, tail: [0, 0], big: true, plate: [[5.63, .62, .52, .11], [-5.63, .62, .52, .11]] };
  }
  {
    const p = [], d = [], BK = '#16181a', wheel = x => { d.push([new T.TorusGeometry(.21, .06, 8, 20).translate(x, .27, 0), BK], [disc(.15, .05, x, .27, 0, 14), '#9aa0a5']); };
    wheel(.65); wheel(-.62); d.push([side([[-.62, .3], [-.2, .28], [.25, .3], [.3, .42], [-.15, .5], [-.62, .52]], .26, .04), '#2c3033'], [cyl(.03, .8, .55, .62, 0, 8), '#8f959a'], [box(.03, .03, .62, .44, 1.0, 0), BK], [side([[-.72, .66], [.1, .66], [.12, .76], [-.72, .8]], .26, .04), BK]);
    p.push([side([[.38, .36], [.5, .36], [.58, .98], [.44, 1.02]], .36, .05), '#fff'], [side([[-.8, .5], [-.12, .5], [-.05, .66], [-.78, .7]], .3, .05), '#fff'], [side([[.45, .44], [.9, .48], [.82, .56], [.5, .54]], .13, .03), '#fff'], [box(.5, .46, .5, -.72, 1.06, 0), '#fff']); d.push([box(.52, .05, .52, -.72, 1.3, 0), BK], [box(.02, .1, .36, -.985, .655, 0), BK], [box(.2, .03, .06, -.88, .665, 0), BK]);
    // 타고 있는 사람: 헬멧과 조끼
    const cap = (r, l, x, y, z, rz, rx, c) => d.push([new T.CapsuleGeometry(r, l, 4, 10).rotateZ(rz).rotateX(rx).translate(x, y, z), c]);
    cap(.16, .34, -.14, 1.12, 0, -.12, 0, '#30363d'); for (const z of [1, -1]) { cap(.072, .34, .1, .82, z * .14, 1.4, 0, '#22262e'); cap(.06, .34, .3, .6, z * .15, -.1, 0, '#22262e'); cap(.05, .2, .38, .4, z * .15, 1.57, 0, '#e2e0dc'); cap(.052, .2, .02, 1.24, z * .22, .95, 0, '#30363d'); cap(.043, .24, .27, 1.09, z * .25, 1.2, 0, '#30363d'); }
    d.push([new T.SphereGeometry(.155, 14, 10).scale(1.08, 1, .95).translate(-.06, 1.6, 0), '#e9ebec'], [new T.SphereGeometry(.13, 12, 8).scale(.9, .7, .95).translate(.0, 1.59, 0), '#11161b']);
    geo.moto = { paint: merge(p), detail: merge(d), blink: [-1, 1].map(z => merge([[box(.05, .05, .08, .62, .86, z * .2), '#fff'], [box(.05, .05, .08, -.98, .74, z * .16), '#fff']])), front: merge([[disc(.07, .1, 0, 0, 0).rotateY(Math.PI / 2).translate(.62, .86, 0), '#fff']]), rear: merge([[box(.05, .08, .2, -.98, .84, 0), '#fff']]), still: merge([...p, ...d]), wr: .27, hw: .1, b: .65, axles: [], tail: [0, 0], plate: [[-1.0, .655, .34, .08]] };
  }
  // 반쪽 짐칸 택배차: 장난감 사진의 비율을 실제 크기로. 앞쪽 반은 지붕 있는 짐칸, 뒤쪽 반은 덮개 없는 적재함. 원점은 차 가운데
  {
    const K = CARS.parcel, R1 = -.64, R2 = -1.85, F = K.wb + (R1 + R2) / 2, wr = .5, p = [], d = [], front = [], rear = [], bl = [[], []], lids = [];
    const WT = '#f1f0ec', W2 = '#dcdcd7', BK = '#131518', DK = '#1d2024', GY = '#747b82', GL = '#17222b', SV = '#b8bec4', OR = '#f08422', TE = '#b9cbe0', WD = '#8a6f4e', HW = 1.15, BV = .13;
    const tap = y => 1 - .022 * (y - 1), bow = z => .1 * (z / HW) ** 2, lim = v => Math.max(0, Math.min(1, v)), fx = y => y < 1.45 ? 3.73 : 3.73 - (y - 1.45) * .11;
    // 앞면 위의 점. 가운데가 살짝 나오고 모서리는 둥글다
    const FR = (z, y, off = 0) => { const e = Math.max(0, Math.abs(z) / tap(y) - (HW - BV)); return [fx(y) - bow(z) - (BV - Math.sqrt(Math.max(0, BV * BV - e * e))) + off, y, z]; };
    const quad = (q, off, nu = 10, nv = 4) => sheet((u, v) => { const a = [0, 1].map(i => (q[0][i] * (1 - u) + q[1][i] * u) * (1 - v) + (q[3][i] * (1 - u) + q[2][i] * u) * v); return FR(a[0], a[1], off); }, nu, nv, 0, 0, 1.3);
    const shape = a => new T.Shape(a.map(q => new T.Vector2(...q)));
    // 옆모습을 밀어내고 모서리를 둥글린 뒤, 위로 갈수록 좁히고 앞면을 활처럼 휜다
    const block = (pts, w, b, f = tap, seg = 5, steps = 14) => { const g = new T.ExtrudeGeometry(shape(pts), { depth: w - b * 2, bevelEnabled: true, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: seg, steps }).translate(0, 0, -w / 2 + b), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i), x = a.getX(i), k = lim((x - 2.6) / 1.1); a.setXYZ(i, x - bow(z) * k * k * (3 - 2 * k), a.getY(i), z * f(a.getY(i))); } g.computeVertexNormals(); return g; };
    const slab = (pts, z, t = .02) => { const g = new T.ExtrudeGeometry(shape(pts), { depth: t, bevelEnabled: false }).translate(0, 0, z < 0 ? -t : 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = lim((a.getX(i) - 2.6) / 1.1); a.setXYZ(i, a.getX(i) - .1 * k * k * (3 - 2 * k), a.getY(i), a.getZ(i) + z * HW * tap(a.getY(i))); } g.computeVertexNormals(); return g; };
    const arc = (x, r, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, wr + Math.sin(a) * r]; }), rect = (a, b, c, e) => [[a, c], [b, c], [b, e], [a, e]];
    // 운전석 아래 몸통과 높은 지붕
    p.push([block([[1.78, .46], [F - .5, .46], ...arc(F, .5, Math.PI - .05, .05), [F + .52, .46], [3.66, .46], [3.73, .62], [3.73, 1.45], [3.63, 2.4], [1.78, 2.4]], HW * 2, BV), '#fff']);
    p.push([block([[1.76, 2.3], [3.68, 2.3], [3.68, 2.62], [3.5, 2.95], [3.36, 3.06], [1.98, 3.04], [1.76, 2.92]], 2.24, .12, y => 1 - .07 * (y - 2.3)), '#fff']);
    d.push([disc(.56, 2.0, F, wr + .04, 0, 28), BK], [box(1.8, .5, 1.9, 2.66, .78, 0), BK]);
    for (const z of [1, -1]) {
      const C = z;
      p.push([slab([...arc(F, .72, Math.PI, .03), ...arc(F, .61, .03, Math.PI)], C, .035), '#fff']);
      // 창문과 문 틈, 손잡이
      for (const [a, b, c, e] of [[2.62, 3.46, 1.6, 2.16], [2.02, 2.42, 1.6, 2.16]]) { p.push([slab(rect(a - .05, b + .05, c - .05, e + .05), C, .012), '#e2eef0']); d.push([slab(rect(a, b, c, e), C, .02), GL]); }
      for (const q of [rect(2.5, 2.512, 1.16, 2.28), rect(3.54, 3.552, 1.2, 2.28), rect(2.5, 3.552, 2.27, 2.282), rect(2.5, 3.1, 1.155, 1.167)]) d.push([slab(q, C, .006), '#1c5f60']);
      d.push([slab([[2.56, 1.3], [2.76, 1.3], [2.68, 1.48], [2.58, 1.48]], C, .02), '#1f6a6a'], [slab(rect(2.58, 2.72, 1.42, 1.46), C, .05), WT], [slab(rect(1.98, 2.46, 1.24, 1.246), C, .006), '#1c5f60'], [slab(rect(1.98, 2.46, 1.49, 1.496), C, .006), '#1c5f60']);
      p.push([slab([[3.2, .52], [3.5, .52], [3.5, .68], [3.28, .68]], C, .015), '#d5e4e6']);
      // 지붕 옆의 흰 판과 거울
      d.push([slab([[2.0, 2.5], [3.3, 2.5], [3.22, 2.74], [2.0, 2.74]], z * .99, .03), WT]);
      d.push([box(.12, .5, .22, 3.62, 1.84, z * 1.33), BK], [box(.02, .42, .17, 3.552, 1.84, z * 1.33), '#8d9ea8']); for (const y of [1.66, 2.06]) p.push([box(.07, .08, .18, 3.55, y, z * 1.16), '#fff']);
      // 앞 모서리의 공기구멍, 전조등, 안개등
      for (let i = 0; i < 4; i++) { const y = 1.0 + i * .085; d.push([quad([[z * (.9 + i * .03), y], [z * 1.07, y + .02], [z * 1.07, y + .055], [z * (.9 + i * .03), y + .035]], .012, 6, 2), '#1b6668']); }
      d.push([quad([[z * .82, .66], [z * 1.1, .7], [z * 1.1, .93], [z * .92, .88]], .014, 10), WT]); front.push([quad([[z * .87, .7], [z * 1.02, .725], [z * 1.02, .88], [z * .945, .855]], .026, 8), '#fff']);
      bl[z < 0 ? 0 : 1].push([quad([[z * 1.03, .73], [z * 1.09, .74], [z * 1.09, .9], [z * 1.03, .885]], .026, 5), '#fff'], [slab(rect(3.36, 3.5, 1.02, 1.08), C, .03), '#fff']); d.push([disc(.05, .04, 0, 0, 0, 16).rotateY(Math.PI / 2).translate(FR(z * .92, .56)[0] + .01, .56, z * .92), WT]);
    }
    // 앞유리, 흰 격자판, 햇빛 가리개
    d.push([quad([[-1.0, 1.64], [1.0, 1.64], [.98, 2.36], [-.98, 2.36]], .012, 20, 8), GL], [quad([[-.9, 1.58], [.9, 1.58], [.9, 1.6], [-.9, 1.6]], .01, 16, 1), '#1c5f60']);
    d.push([quad([[-.72, .78], [.72, .78], [.95, 1.45], [-.95, 1.45]], .022, 20, 6), WT]); for (let i = 0; i < 7; i++) { const y = .81 + i * .092, h = .72 + (y - .78) * .343; d.push([quad([[-h + .03, y], [h - .03, y], [h - .01, y + .05], [-h + .01, y + .05]], .045, 20, 1), '#fbfaf6'], [quad([[-h + .03, y - .012], [h - .03, y - .012], [h - .03, y], [-h + .03, y]], .03, 20, 1), '#a9a9a3']); }
    d.push([new T.CylinderGeometry(1, 1, .03, 28).rotateZ(Math.PI / 2).scale(1, .1, .19).translate(3.79, 1.2, 0), '#c9c9c3'], [new T.CylinderGeometry(1, 1, .04, 28).rotateZ(Math.PI / 2).scale(1, .078, .165).translate(3.79, 1.2, 0), '#fff']);
    d.push([quad([[-1.1, .63], [1.1, .63], [1.1, .64], [-1.1, .64]], .008, 24, 1), '#1c5f60'], [quad([[-.34, .47], [.34, .47], [.34, .61], [-.34, .61]], .012, 8, 1), DK]);
    d.push([block([[3.5, 2.38], [3.86, 2.38], [3.93, 2.5], [3.88, 2.62], [3.5, 2.66]], 2.44, .04, () => 1, 3), BK]);
    d.push([new T.BoxGeometry(.03, .28, 1.3).rotateZ(Math.atan(.545)).translate(3.58, 2.795, 0), WT]);
    // 지붕 위 주황 작업등
    d.push([box(.78, .06, 1.62, 2.98, 3.07, 0), BK], [box(.42, .33, .34, 3.06, 3.24, 0), BK]); for (const z of [-.6, -.2, .2, .6]) d.push([cyl(.07, .07, 2.7, 3.12, z, 14), WT]);
    const lampG = merge([-1, 1].map(z => [side([[2.86, 3.1], [3.27, 3.1], [3.22, 3.36], [2.92, 3.36]], .58, .03).translate(0, 0, z * .46), '#fff'])); for (const z of [-1, 1]) for (let i = 0; i < 6; i++) d.push([box(.012, .24, .012, 3.275 - .0, 3.22, z * (.24 + i * .09)).rotateZ(0), '#c85f10']);
    // 차대, 공구함, 뒷바퀴 덮개
    d.push([box(5.2, .3, .9, -1.05, .84, 0), BK], [box(5.1, .08, 2.1, -1.16, 1.02, 0), DK]);
    for (const z of [1, -1]) {
      d.push([box(.92, .56, .42, .9, .78, z * .86), GY], [box(.84, .1, .34, .9, 1.08, z * .88), '#8d8f98']); for (const y of [.5, .7, .9]) d.push([box(1.04, .06, .08, .9, y, z * 1.12), BK]); for (const x of [.4, 1.4]) d.push([box(.06, .5, .1, x, .72, z * 1.1), BK], [box(.06, .06, .4, x, .9, z * .92), BK]);
      const a = [...arc(R2, .68, Math.PI + .1, Math.PI / 2, 12), ...arc(R1, .68, Math.PI / 2, -.1, 12)], q = [...arc(R1, .6, -.1, Math.PI / 2, 12), ...arc(R2, .6, Math.PI / 2, Math.PI + .1, 12)]; d.push([side([...a, ...q], .5, .015).translate(0, 0, z * .95), WT], [box(.3, .22, .3, -2.9, .92, z * .9), W2]);
      for (const x of [R1, R2]) d.push([disc(.56, .05, x, wr, z * .66, 24), DK]); d.push([box(.03, .42, .46, -2.72, .55, z * .92), DK]);
    }
    // 바닥 둘레의 흰 테: 네모 홈이 이어진다
    const X0 = -3.74, XM = -1.14, X1 = 1.42, Y0 = 1.06, Y1 = 1.25, TOP = 3.3, HB = 1.2;
    d.push([box(X1 - X0 - .06, .07, HB * 2 - .1, (X0 + X1) / 2, Y1 - .05, 0), WD]); for (let i = 0; i < 9; i++) d.push([box(XM - X0 - .06, .006, .012, (X0 + XM) / 2, Y1 - .012, -1.0 + i * .25), '#55432d']);
    for (const z of [1, -1]) { d.push([box(X1 - X0, Y1 - Y0, .07, (X0 + X1) / 2, (Y0 + Y1) / 2, z * (HB - .03)), WT]); for (let i = 0; i < 15; i++) d.push([box(.26, .09, .01, X0 + .2 + i * .34, (Y0 + Y1) / 2, z * (HB + .008)), '#c3c3bd']); }
    d.push([box(.06, Y1 - Y0, HB * 2, X0 + .03, (Y0 + Y1) / 2, 0), WT], [box(.06, Y1 - Y0, HB * 2, X1 - .03, (Y0 + Y1) / 2, 0), WT]);
    // 앞쪽 반: 지붕 있는 짐칸. 속이 비어 있어 뒷문을 열면 안이 보인다
    const bw = X1 - XM, bx = (X1 + XM) / 2, bh = TOP - Y1, N = 6, ph = (bh - .16) / N;
    d.push([box(.05, bh, HB * 2, X1 - .025, Y1 + bh / 2, 0), WT], [box(bw, .05, HB * 2 - .02, bx, TOP - .03, 0), WT]); for (let i = 0; i < 9; i++) d.push([box(bw - .04, .03, .09, bx, TOP + .01, -1.04 + i * .26), '#fbfbf8']);
    for (const z of [1, -1]) {
      d.push([box(bw, bh, .05, bx, Y1 + bh / 2, z * (HB - .05)), '#e9e9e5']); for (const x of [XM + .05, X1 - .05]) d.push([box(.1, bh + .04, .09, x, Y1 + bh / 2, z * (HB - .03)), WT]); d.push([box(bw, .09, .09, bx, TOP - .03, z * (HB - .03)), WT]);
      for (let i = 1; i < N; i++) d.push([box(bw - .1, .055, .05, bx, Y1 + .05 + i * ph, z * (HB - .012)), '#fbfbf8']);
      // 뒤쪽 모서리의 비스듬한 색 띠
      for (let i = 0; i < N; i++) { const a = Y1 + .05 + i * ph + (i ? .03 : 0), b = Y1 + .05 + (i + 1) * ph - .03, k = y => XM + .1 + .92 - (y - Y1) * .36, g = new T.ExtrudeGeometry(shape(i ? [[XM + .1, a], [k(a), a], [k(b), b], [XM + .1, b]] : rect(XM + .1, X1 - .1, a, b)), { depth: .012, bevelEnabled: false }).translate(0, 0, z * (HB - .019) - .006); p.push([g, TE]); }
      for (let i = 0; i < 9; i++) d.push([new T.SphereGeometry(.022, 8, 5).translate(X1 + .003, Y1 + .15 + i * .22, z * 1.1), W2], [new T.SphereGeometry(.022, 8, 5).translate(X1 + .003, Y1 + .15 + i * .22, z * .93), W2]);
      for (const y of [2.85, 3.02]) d.push([box(.1, .05, .12, X1 + .02, y, z * 1.02), W2]);
      // 뒷문: 바깥으로 활짝 열린다. 긴 막대 손잡이
      const o = { paint: merge([[new T.CylinderGeometry(.028, .028, 1.62, 10).translate(XM - .09, Y1 + bh / 2, z * .2), '#fff'], ...[-.72, 0, .72].map(y => [box(.09, .1, .1, XM - .06, Y1 + bh / 2 + y, z * .2), '#fff'])]), detail: merge([[box(.045, bh - .16, HB - .1, XM - .012, Y1 + bh / 2 - .01, z * (HB - .09) / 2), WT], [box(.012, bh - .34, HB - .34, XM - .04, Y1 + bh / 2 - .01, z * (HB - .06) / 2), '#fbfbf8'], ...[-.7, 0, .7].map(y => [box(.07, .12, .05, XM - .02, Y1 + bh / 2 + y, z * (HB - .1)), W2])]) }, e = k => k * k * (3 - 2 * k);
      lids.push({ n: 'door', axis: 'y', pivot: [XM - .02, 0, z * (HB - .1)], pose: k => ({ r: z * 1.53 * e(k) }), ...o });
      // 뒤쪽 반: 덮개 없는 적재함의 낮은 옆판
      const sx = [X0 + .05, -2.89, -2.02, XM - .04], y0 = Y1, y1 = 1.84; for (const x of sx) d.push([box(.07, y1 - y0 + .02, .09, x, (y0 + y1) / 2, z * (HB - .03)), WT]);
      for (let i = 0; i < 3; i++) { const a = sx[i] + .035, b = sx[i + 1] - .035, m = (a + b) / 2; p.push([box(b - a, y1 - y0 - .05, .035, m, (y0 + y1) / 2 - .01, z * (HB - .035)), '#fff']); for (let j = 0; j < 3; j++) p.push([box(b - a - .06, .05, .02, m, y0 + .12 + j * .165, z * (HB - .012)), '#fff']); }
      d.push([box(XM - X0, .06, .08, (X0 + XM) / 2, y1, z * (HB - .03)), WT]); for (let i = 0; i < 6; i++) d.push([box(.09, .03, .05, X0 + .3 + i * .44, 1.03, z * (HB + .01)), DK]);
      // 뒤쪽 아래: 차체 색 받침과 등
      p.push([box(.1, .34, .5, X0 + .03, .88, z * .9), '#fff']); rear.push([box(.02, .11, .17, X0 - .03, .9, z * 1.03), '#fff'], [box(.02, .11, .1, X0 - .03, .9, z * .72), '#fff']); bl[z < 0 ? 0 : 1].push([box(.02, .11, .12, X0 - .03, .9, z * .86), '#fff']);
    }
    p.push([box(.08, .16, 1.34, X0 + .04, .96, 0), '#fff']); d.push([box(.05, .17, .62, X0 - .005, .78, 0), DK]);
    // 적재함 뒷문: 아래를 축으로 뒤로 눕는다
    { const g = [], h = []; h.push([box(.045, .58, 2.2, X0 + .03, 1.545, 0), '#fff']); for (let j = 0; j < 3; j++) h.push([box(.02, .05, 2.1, X0, 1.37 + j * .165, 0), '#fff']); g.push([box(.07, .06, 2.24, X0 + .03, 1.82, 0), WT]); for (const z of [-1.08, 1.08]) g.push([box(.07, .5, .08, X0 + .03, 1.55, z), WT], [box(.05, .1, .05, X0 - .02, 1.74, z), GY]); for (const z of [-.7, 0, .7]) g.push([box(.05, .08, .12, X0, 1.28, z), GY]);
      lids.push({ n: 'gate', axis: 'z', pivot: [X0 + .02, 1.27, 0], pose: k => ({ r: 1.56 * k * k * (3 - 2 * k) }), paint: merge(h), detail: merge(g) }); }
    // 짐칸 앞 냉방기: 운전석 지붕 위로 나온 코와 아래 줄무늬 통
    d.push([side([[1.0, 3.33], [1.72, 3.66], [2.24, 3.66], [2.24, 3.26], [1.94, 3.2], [1.7, 2.84], [1.7, 1.4], [1.43, 1.4], [1.43, 3.33]], .96, .025), WT], [box(.24, 1.36, 2.0, 1.55, 2.02, 0), W2]); for (let i = 0; i < 9; i++) d.push([box(.27, .035, 2.03, 1.55, 1.42 + i * .15, 0), '#f8f8f5']); d.push([box(.3, .06, 2.2, 1.56, 1.24, 0), WT]);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) d.push([box(.012, .045, .11, 2.262, 3.33 + j * .085, -.34 + i * .17), '#50575c']); for (const z of [-1, 1]) { d.push([box(.36, .2, .012, 1.94, 3.46, z * .485), W2]); for (let i = 0; i < 6; i++) d.push([box(.32, .012, .016, 1.94, 3.38 + i * .032, z * .487), '#a7aaa8']); d.push([disc(.12, .02, 1.58, 3.02, z * .485, 24), W2], [box(.2, .03, .03, 1.58, 3.02, z * .488), WT], [box(.03, .2, .03, 1.58, 3.02, z * .488), WT]); }
    // 적재함과 짐칸에 실은 택배 상자. 짐칸 문이 열리는 자리는 비워 둔다
    const load = () => { const b = [], C1 = ['#c89a62', '#b98a54', '#d2a972', '#a97c49'], put = (x, y, z, w, h, l, i) => b.push([box(w, h, l, x, y + h / 2, z), C1[i % 4]], [box(w + .006, h + .006, .07, x, y + h / 2, z), '#e7d3a8'], [box(.012, h * .34, l * .3, x - w / 2 - .003, y + h * .55, z + l * .24), '#f5f5f1']);
      put(-3.3, Y1, -.72, .6, .42, .7, 0); put(-3.28, Y1, .1, .62, .56, .74, 1); put(-3.32, Y1, .82, .5, .38, .5, 2); put(-2.68, Y1, -.6, .5, .5, .8, 3); put(-2.66, Y1, .42, .5, .34, .8, 2); put(-3.3, Y1 + .42, -.7, .44, .3, .5, 2); put(-2.66, Y1 + .34, .4, .4, .3, .52, 0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) put(.95 - (j % 2) * .06, Y1 + j * .5, -.82 + i * .55, .62, .48, .5, i + j); for (let i = 0; i < 3; i++) put(.25, Y1, -.72 + i * .7, .55, .44, .6, i + 1); return merge(b); };
    // 옆면 글씨: 내려받은 글꼴이 준비되면 한 번 더 그린다
    let art; const signs = () => {
      if (art) return art; const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
      const draw = () => { const FN = '"Do Hyeon","Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif'; x.clearRect(0, 0, 1024, 768); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
        x.fillStyle = '#1f6f86'; x.font = '380px ' + FN; x.fillText('택배', 610, 290, 760);
        // 달리는 상자 그림
        x.fillStyle = '#d99a4e'; x.fillRect(60, 200, 170, 160); x.fillStyle = '#b97a35'; x.fillRect(60, 200, 170, 34); x.fillStyle = '#f4e2bd'; x.fillRect(132, 200, 28, 160); x.strokeStyle = '#1f6f86'; x.lineWidth = 14; x.lineCap = 'round'; for (const [y, a] of [[225, 2], [282, 14], [338, 4]]) { x.beginPath(); x.moveTo(a, y); x.lineTo(40, y); x.stroke(); }
        x.fillStyle = '#1f6f86'; x.font = '120px ' + FN; x.fillText('오늘도 안전 배송', 512, 510, 1000); x.font = '130px ' + FN; x.fillText('택배', 512, 690, 1000); t.needsUpdate = true; };
      draw(); if (document.fonts && document.fonts.load) document.fonts.load('40px "Do Hyeon"', '택배').then(draw, () => {});
      const P = [], N = [], U = [], q4 = (q, n, [X, Y, w, h]) => { const uv = [[X, Y + h], [X + w, Y + h], [X + w, Y], [X, Y]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(...n); U.push(uv[i][0] / 1024, 1 - uv[i][1] / 768); } };
      for (const z of [1, -1]) { const a = z > 0 ? -.34 : 1.32, b = z > 0 ? 1.32 : -.34, Z = z * (HB + .018); q4([[a, 1.9, Z], [b, 1.9, Z], [b, 2.81, Z], [a, 2.81, Z]], [0, 0, z], [0, 40, 1024, 560]); const w = z > 0 ? [2.3, 3.0] : [3.0, 2.3], zs = y => z * (HW * .99 * tap(y) + .034); q4([[w[0], 2.51, zs(2.51)], [w[1], 2.51, zs(2.51)], [w[1], 2.73, zs(2.73)], [w[0], 2.73, zs(2.73)]], [0, 0, z], [292, 618, 440, 138]); }
      { const X = y => 3.7 - (y - 2.62) * .545; q4([[X(2.69), 2.69, .36], [X(2.69), 2.69, -.36], [X(2.9), 2.9, -.36], [X(2.9), 2.9, .36]], [.88, .47, 0], [292, 618, 440, 138]); }
      const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s));
      return art = [[g, new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .02, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 })], [lampG, new T.MeshStandardMaterial({ color: OR, emissive: '#ff7a10', emissiveIntensity: .35, roughness: .3 })]];
    };
    const extra = hull => { for (const [g, m] of signs()) hull.add(new T.Mesh(g, m)); return {}; };
    geo.parcel = { extra, lids, load, wing: true, paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d]), wr, hw: 1.06, b: K.base / 2, tail: [0, 0], big: true, axles: [F, R1, R2], plate: [[3.752, .54, .52, .11], [X0 - .034, .78, .52, .11]] };
  }
  function cargo() {                                     // 짐칸에 실은 상자
    const a = []; let k = 0;
    for (const [x, z, y] of [[-2.05, -.45, 0], [-2.05, .35, 0], [-1.3, -.4, 0], [-1.3, .42, 0], [-.55, -.42, 0], [-.55, .4, 0], [.1, 0, 0], [-1.7, -.05, 1], [-.9, .1, 1]]) { a.push([box(.66, .46, .7, x, 1.07 + y * .47, z), ['#c99a62', '#b98850', '#d6ab76'][k++ % 3]], [box(.67, .47, .08, x, 1.07 + y * .47, z), '#e8d9b8']); }
    return merge(a);
  }
  for (const t of TYPES) {
    if (geo[t]) continue;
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
  const glassMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .07, envMapIntensity: 1.1 }), chromeMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: .88, roughness: .16, envMapIntensity: 1.35 });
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
  function tinWheel(r, rim, z) {                         // 12인치 철제 휠: 구멍 8개와 작은 허브 덮개
    const g = new T.Group(), f = .075 * z, dark = [[disc(r, .15, 0, 0, 0, 28), '#16181a']], sp = [[disc(r * .74, .024, 0, 0, f, 28), '#fff'], [new T.TorusGeometry(r * .73, r * .035, 6, 28).translate(0, 0, f + .008 * z), '#fff'], [disc(r * .24, .035, 0, 0, f + .01 * z, 18), '#fff']];
    for (let i = 0; i < 8; i++) dark.push([box(r * .09, r * .2, .008, r * .56, 0, f + .012 * z).rotateZ(i * Math.PI / 4), '#1d2023']);
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function spokeWheel(r, rim, z) {                       // 21인치 다살 휠: 얇은 타이어 안쪽에 두 겹 살 20개
    const g = new T.Group(), f = .12 * z, dark = [[disc(r, .24, 0, 0, 0, 36), '#131416'], [disc(r * .78, .02, 0, 0, f, 36), '#1b1d20']], sp = [];
    for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; sp.push([box(r * .56, r * (i % 2 ? .035 : .06), .03, r * .47, 0, f + .01 * z).rotateZ(a), '#fff']); }
    sp.push([new T.TorusGeometry(r * .77, r * .02, 6, 40).translate(0, 0, f + .012 * z), '#fff'], [disc(r * .15, .04, 0, 0, f, 20), '#fff']);
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function twinWheel(r, rim, z) {                        // 18인치 휠: 가운데에서 둘로 갈라지는 살 다섯 쌍
    const g = new T.Group(), f = .11 * z, R = r * .72, dark = [[disc(r, .22, 0, 0, 0, 36), '#141518'], [disc(R, .02, 0, 0, f, 36), '#1d2024']], sp = [];
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const s = new T.Shape([[.12, .015], [.5, .03], [.96, .24], [.86, .5], [.42, .25], [.12, .17]].map(q => new T.Vector2(q[0] * R, q[1] * R * k))); sp.push([new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }).translate(0, 0, f - .01 + .012 * z).rotateZ(i * Math.PI * .4), '#fff']); }
    sp.push([new T.TorusGeometry(R * .97, R * .035, 6, 40).translate(0, 0, f + .012 * z), '#fff'], [disc(R * .21, .04, 0, 0, f, 20), '#fff'], [disc(R * .13, .05, 0, 0, f, 16), '#5a6066']);
    rim.vertexColors = true; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function pairWheel(r, rim, z) {                        // 18인치 휠: 나란한 살 두 개씩 다섯 쌍
    const g = new T.Group(), f = .11 * z, R = r * .73, dark = [[disc(r, .22, 0, 0, 0, 36), '#141518'], [disc(R, .02, 0, 0, f, 36), '#202327']], sp = [];
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const s = new T.Shape([[.1, .02], [.96, .1], [.97, .31], [.6, .25], [.1, .19]].map(q => new T.Vector2(q[0] * R, q[1] * R * k))); sp.push([new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }).translate(0, 0, f - .01 + .012 * z).rotateZ(i * Math.PI * .4 + Math.PI / 2), '#fff']); }
    sp.push([new T.TorusGeometry(R * .97, R * .035, 6, 40).translate(0, 0, f + .012 * z), '#fff'], [disc(R * .2, .04, 0, 0, f, 20), '#fff'], [disc(R * .12, .05, 0, 0, f, 16), '#80868c']);
    rim.vertexColors = true; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function eightWheel(r, rim, z) {                       // 15인치 여덟 살 휠: 깊은 테와 곧은 살
    const g = new T.Group(), f = .1 * z, R = r * .72, dark = [[disc(r, .2, 0, 0, 0, 36), '#121315'], [disc(R, .02, 0, 0, f - .012 * z, 36), '#060607']], sp = [];
    for (let i = 0; i < 8; i++) sp.push([box(R * .8, R * .17, .025, R * .55, 0, f).rotateZ(i * Math.PI / 4), '#fff']);
    sp.push([new T.TorusGeometry(R * .97, R * .05, 6, 40).translate(0, 0, f + .008 * z), '#fff'], [disc(R * .26, .035, 0, 0, f, 20), '#fff'], [disc(R * .13, .06, 0, 0, f, 16), '#fff']);
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function fanWheel(r, rim, z) {                         // 19인치 휠: 넓은 살 열 개와 그 사이 가는 살
    const g = new T.Group(), f = .115 * z, R = r * .74, dark = [[disc(r, .225, 0, 0, 0, 36), '#141518'], [disc(R, .02, 0, 0, f, 36), '#17191c']], sp = [];
    for (let i = 0; i < 10; i++) { const s = new T.Shape([[.16, -.05], [.95, -.15], [.97, .1], [.16, .05]].map(q => new T.Vector2(q[0] * R, q[1] * R))); sp.push([new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }).translate(0, 0, f - .01 + .012 * z).rotateZ(i * Math.PI / 5), i % 2 ? '#8b9198' : '#fff'], [box(R * .72, R * .025, .02, R * .58, 0, f + .008 * z).rotateZ((i + .5) * Math.PI / 5), '#aab0b6']); }
    sp.push([new T.TorusGeometry(R * .98, R * .03, 6, 40).translate(0, 0, f + .012 * z), '#fff'], [disc(R * .2, .04, 0, 0, f, 20), '#fff'], [disc(R * .13, .05, 0, 0, f, 16), '#3a3e44']);
    rim.vertexColors = true; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function bigWheel(r, rim, z, dual) {                    // 대형 트럭 바퀴: 두꺼운 타이어, 구멍 10개 휠. 뒤는 두 짝
    const g = new T.Group(), w = dual ? .52 : .3, f = w / 2 * z, sp = [], dark = [[disc(r, w, 0, 0, (dual ? -.1 : 0) * z, 32), '#15171a'], [disc(r * .6, .02, 0, 0, f - (dual ? .1 : 0) * z, 24), '#2a2d31']], q = f - (dual ? .1 : 0) * z;
    sp.push([new T.TorusGeometry(r * .58, r * .045, 6, 32).translate(0, 0, q + .012 * z), '#fff'], [disc(r * .5, .03, 0, 0, q, 28), '#dfe2e4'], [disc(r * .2, .1, 0, 0, q + .03 * z, 18), '#fff']);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; dark.push([disc(r * .05, .04, Math.cos(a) * r * .39, Math.sin(a) * r * .39, q + .003 * z, 10), '#1a1c1f']); }
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 })), new T.Mesh(merge(sp), rim)); rim.vertexColors = true; return g;
  }
  function toyWheel(r, rim, z) {                         // 두꺼운 험로 타이어, 움푹 들어간 검은 휠과 볼트 열 개
    const g = new T.Group(), f = .14 * z, R = r * .62, dark = [[disc(r, .27, 0, 0, 0, 36), '#121314'], [new T.TorusGeometry((r + R) / 2, (r - R) / 2 * .98, 6, 40).scale(1, 1, .3).translate(0, 0, f - .012 * z), '#17181a'], [disc(R, .01, 0, 0, f - .002 * z, 32), '#050506']], sp = [[new T.TorusGeometry(R * .96, .014, 6, 36).translate(0, 0, f + .006 * z), '#fff'], [disc(R * .58, .03, 0, 0, f, 10), '#fff'], [disc(R * .22, .07, 0, 0, f, 16), '#fff']];
    for (let i = 0; i < 36; i++) dark.push([box(.03, .012, .275, 0, r, 0).rotateZ(i * Math.PI / 18), '#1f2123']); for (let i = 0; i < 10; i++) sp.push([disc(R * .075, .05, Math.cos(i * Math.PI / 5) * R * .42, Math.sin(i * Math.PI / 5) * R * .42, f, 8), '#fff']);
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 })), new T.Mesh(merge(sp), rim)); return g;
  }
  const inkMat = new T.MeshStandardMaterial({ color: '#202225', roughness: .5, metalness: .4 });
  const ironMat = new T.MeshStandardMaterial({ color: '#34373c', roughness: .42, metalness: .55 });
  const turbineMat = new T.MeshStandardMaterial({ color: '#e6e5e1', roughness: .42, metalness: .35 });
  const stormMat = new T.MeshStandardMaterial({ color: '#4a4f56', roughness: .42, metalness: .5 });
  const coalMat = new T.MeshStandardMaterial({ color: '#1b1c1e', roughness: .6, metalness: .2 });
  function swirlWheel(r, rim, z) {                       // 19인치 덮개 휠: 바람개비처럼 휘어 도는 넓은 날개 다섯 장과 그 사이 깊은 틈
    const g = new T.Group(), f = .12 * z, q = r * .735, dark = [[disc(r, .24, 0, 0, 0, 48), '#141518'], [disc(q * 1.02, .01, 0, 0, f, 48), '#08090a'], [new T.TorusGeometry(q * 1.015, r * .012, 6, 48).translate(0, 0, f + .004 * z), '#26282c'], [new T.TorusGeometry(r * .9, r * .008, 5, 48).translate(0, 0, f), '#26282b']], sp = [], arc = (a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a), Math.sin(a)]; });
    for (let i = 0; i < 5; i++) {
      const L = [[.12, -.13], [.42, -.17], [.62, -.33], ...arc(-.42, .46), [.6, .26], [.16, .13]], s = new T.Shape(L.map(e => new T.Vector2(e[0] * q, e[1] * q)));
      sp.push([new T.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, f - .006 + .006 * z).rotateZ(i * Math.PI * .4 + .75), '#fff']);
      dark.push([box(q * .8, .012, .012, q * .56, q * -.235, f + .007 * z).rotateZ(i * Math.PI * .4 + .62), '#5a6067']);
    }
    sp.push([disc(q * .21, .03, 0, 0, f, 26), '#fff']); dark.push([disc(q * .13, .036, 0, 0, f, 20), '#1c1e21']);
    rim.vertexColors = true; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  function aeroWheel(r, rim, z) {                         // 차체색 원판 덮개. 가운데 작은 단추와 옅은 동심원
    const g = new T.Group(), f = .1 * z, dark = [[disc(r, .2, 0, 0, 0, 40), '#121315'], [new T.TorusGeometry(r * .68, .004, 5, 48).translate(0, 0, f + .014 * z), '#4a3f28'], [disc(r * .035, .03, 0, 0, f + .01 * z, 12), '#4a3f28'], [box(r * .16, .006, .004, r * .72, 0, f + .013 * z), '#4a3f28']];
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge([[disc(r * .84, .024, 0, 0, f, 44), '#fff']]), rim)); return g;
  }
  function discWheel(r, rim, z, back) {                   // 막힌 원판 휠: 흰 줄이 끊어진 타이어, 가운데로 파인 은색 판
    const g = new T.Group(), w = back ? .22 : .19, f = w / 2 * z, q = r * .77, dark = [[disc(r, w, 0, 0, 0, 44), '#131416']], sp = [];
    for (let i = 0; i < 4; i++) dark.push([new T.TorusGeometry(r * .9, r * .02, 4, 14, Math.PI / 2 - .1).rotateZ(i * Math.PI / 2 + .05).scale(1, 1, .5).translate(0, 0, f), '#e9ecee']);
    const cone = new T.LatheGeometry([[0, -.032], [q * .24, -.03], [q * .6, -.006], [q * .63, .003], [q * .97, .005], [q, -.004]].map(a => new T.Vector2(...a)), 48).rotateX(z > 0 ? Math.PI / 2 : -Math.PI / 2).translate(0, 0, f + .037 * z); if (cone.attributes.normal.getZ(20) * z < 0) { const n = cone.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    sp.push([cone, '#fff']); dark.push([disc(r * .1, .05, 0, 0, f - .008 * z, 22), back ? '#c4242a' : '#5b6066'], [disc(r * .045, .054, 0, 0, f - .008 * z, 14), '#e6e8ea']);
    for (let i = 0; i < 36; i++) dark.push([box(.014, .005, .006, q * .93, 0, f + .042 * z).rotateZ(i * Math.PI / 18), '#3a3d41']);
    rim.vertexColors = true; rim.side = T.DoubleSide; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
  }
  // 플레이어와 교통 차량. 원점은 차체 중심 바닥
  const PLATE = '22가7983';                              // 모든 차의 번호판
  // 경주차 줄무늬: 차체 자리로 칠한다. 지붕과 보닛에 두 줄, 옆면 뒤쪽에 비스듬한 띠, 문과 지붕에 번호
  function livery(paint, stripe, no) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.clearRect(0, 0, 256, 256); x.fillStyle = '#15171a'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 114, 0, 7); x.fill(); x.fillStyle = '#15171a'; x.font = '900 158px Arial,Roboto,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(no, 128, 138, 180);
    const t = new T.CanvasTexture(c); t.anisotropy = 8; const s2 = new T.Color(stripe);
    paint.onBeforeCompile = s => {
      T.Material.prototype.onBeforeCompile.call(paint, s); s.uniforms.lvN = { value: t }; s.uniforms.lvC = { value: s2 };
      s.vertexShader = 'varying vec3 lvP; varying vec3 lvD;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlvP = position; lvD = normal;');
      s.fragmentShader = 'uniform sampler2D lvN; uniform vec3 lvC; varying vec3 lvP; varying vec3 lvD;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 n = normalize(lvD); vec2 q = vec2(-9.); float e = .008;
          if (n.y > .45 && lvP.y > .8) { float d = abs(abs(lvP.z) - .24); diffuseColor.rgb = mix(lvC, diffuseColor.rgb, smoothstep(.13 - e, .13 + e, d)); q = vec2(lvP.z / .78 + .5, (lvP.x + .75) / .78 + .5); }
          else if (abs(n.z) > .35) { float k = lvP.x + lvP.y * .75; float a = smoothstep(-.62 - e, -.62 + e, k); float b = smoothstep(-.52 - e, -.52 + e, k) * (1. - smoothstep(-.42 - e, -.42 + e, k)); diffuseColor.rgb = mix(lvC, diffuseColor.rgb, a * (1. - b)); q = vec2(sign(lvP.z) * (lvP.x - .32) / .5 + .5, (lvP.y - .68) / .5 + .5); }
          if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec4 w = texture2D(lvN, q); diffuseColor.rgb = mix(diffuseColor.rgb, w.rgb, w.a); } }`);
    }; paint.customProgramCacheKey = () => 'livery';
  }
  function makeCar(t, o = {}) {
    o = { plate: PLATE, ...o };
    const g = geo[t], ev = plateKind(t), root = new T.Group(), hull = new T.Group(); root.add(hull);
    const paint = paintMat(o.paint || '#e23b2e'), rim = new T.MeshStandardMaterial({ color: o.rim || '#cfd5dc', metalness: .6, roughness: .3 });
    if (g.raw) { paint.metalness = .62; paint.roughness = .4; }
    if (g.livery) livery(paint, o.stripe || '#f4f5f6', o.no || 1);
    const head = new T.MeshStandardMaterial({ color: g.steel ? '#9db0bd' : g.amber ? '#f3e6c4' : '#eef5fb', emissive: g.amber && !g.white ? '#ffa62b' : '#fff3d0', emissiveIntensity: 0 }), tail = new T.MeshStandardMaterial({ color: '#b01818', emissive: '#ff2010', emissiveIntensity: .1 });
    for (const [a, m] of [[g.paint, paint], [g.detail, partMat], [g.front, head], [g.rear, tail]]) { const x = new T.Mesh(a, m); x.castShadow = true; hull.add(x); }
    if (g.glass) hull.add(new T.Mesh(g.glass, glassMat), new T.Mesh(g.chrome, chromeMat));
    const blink = g.blink.map(b => { const m = new T.MeshStandardMaterial({ color: g.glass && !g.amber ? '#d3cdbf' : '#b5600f', emissive: '#ff8a00', emissiveIntensity: 0 }); hull.add(new T.Mesh(b, m)); return m; });
    const wheels = [];
    for (const x of g.axles || [g.b, -g.b]) for (const z of [1, -1]) { const h = new T.Group(), r = x < 0 && g.wr2 || g.wr, w = g.big ? bigWheel(r, rim, z, x < 0) : g.disc ? discWheel(r, !o.rim || o.rim === '#cfd5dc' ? turbineMat : rim, z, x < 0) : g.steel ? steelWheel(r, rim, z, x < 0) : g.aero ? aeroWheel(r, g.coal && (!o.rim || o.rim === '#cfd5dc') ? coalMat : !o.rim || o.rim === '#cfd5dc' ? paint : rim, z) : g.toy ? toyWheel(r, !o.rim || o.rim === '#cfd5dc' ? inkMat : rim, z) : g.eight ? eightWheel(r, !o.rim || o.rim === '#cfd5dc' ? ironMat : rim, z) : g.swirl ? swirlWheel(r, !o.rim || o.rim === '#cfd5dc' ? stormMat : rim, z) : g.pair ? pairWheel(r, rim, z) : g.twin ? twinWheel(r, rim, z) : g.fan ? fanWheel(r, rim, z) : g.spokes ? spokeWheel(r, rim, z) : g.tin ? tinWheel(r, rim, z) : wheelMesh(r, rim); h.userData.r = r; h.position.set(x, r, z * (g.hw - .08)); h.add(w); root.add(h); wheels.push(h); }
    let trailer; if (g.trailer) {
      const t = g.trailer, a = t.make(); trailer = new T.Group(); trailer.position.x = t.x === undefined ? -g.b : t.x; root.add(trailer);
      for (const [q, m] of [[t.paint, paint], [t.detail, partMat], [t.tail, tail]]) { const x = new T.Mesh(q, m); x.castShadow = true; trailer.add(x); } t.blink.forEach((q, i) => trailer.add(new T.Mesh(q, blink[i])));
      for (const [q, m] of a.side) trailer.add(new T.Mesh(q, m));
      for (const [q, m] of a.hull || []) hull.add(new T.Mesh(q, m)); if (t.bellows) { const w = t.bellows(); w.set(0); trailer.add(w.o); trailer.userData.bend = w.set; }
      if (a.warn) for (const z of [1, -1]) { const w = new T.Mesh(new T.PlaneGeometry(.68, .35), a.warn), n = new T.Mesh(new T.PlaneGeometry(.5, .15), a.name); w.position.set(-5.3, 1.6, z * 1.23); n.position.set(2.4, 1.2, z * 1.168); if (z < 0) w.rotation.y = n.rotation.y = Math.PI; trailer.add(w); hull.add(n); }
      for (const x of t.axles) for (const z of [1, -1]) { const h = new T.Group(); h.userData.r = .48; h.position.set(x, .48, z * (t.wz || .93)); h.add(bigWheel(.48, rim, z, true)); trailer.add(h); wheels.push(h); }
      if (o.plate) { const [x, y, w, h] = t.plate; trailer.add(new T.Mesh(new T.PlaneGeometry(w, h).rotateY(-Math.PI / 2).translate(x, y, 0), plateMat(o.plate, !!ev))); }
    }
    // 버스 문: 열리면 두 짝이 바깥으로 접히고 밝은 안쪽이 보인다
    let doors; if (g.doors) {
      const S = new T.Group(), R = new T.Group(), lv = [], wall = new T.MeshStandardMaterial({ color: '#59646d', emissive: '#fff1d6', emissiveIntensity: .28, roughness: .9 }), step = new T.MeshStandardMaterial({ color: '#2a2f34', roughness: .9 }), pane = new T.MeshStandardMaterial({ color: '#24313b', roughness: .25, metalness: .2 }), bar = new T.MeshStandardMaterial({ color: '#e8b820', roughness: .5 }); hull.add(S); if (trailer) trailer.add(R);
      for (const [x, w, back] of g.doors) { const G = back ? R : S; G.add(new T.Mesh(box(w - .06, 1.96, .02, x, 1.5, 1.283), wall), new T.Mesh(box(w - .06, .34, .03, x, .64, 1.285), step), new T.Mesh(box(.04, 1.7, .04, x, 1.6, 1.3), bar)); for (const s of [-1, 1]) { const l = new T.Group(), q = w / 2 - .03; l.position.set(x + s * w / 2, 0, 1.3); l.add(new T.Mesh(box(q, 1.94, .035, -s * q / 2, 1.5, 0), pane), new T.Mesh(box(.03, .7, .06, -s * (q - .08), 1.35, .02), bar)); l.userData.s = s; G.add(l); lv.push(l); } }
      S.visible = R.visible = false; doors = k => { S.visible = R.visible = k > .01; for (const l of lv) l.rotation.y = l.userData.s * k * 1.5; };
    }
    let police; if (g.suit) {                             // police(q): q가 0이면 보통 차, 1이면 경찰차
      let G = null, L = [], B, red, blue, txt, col0; const e = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
      const build = () => { G = new T.Group(); hull.add(G); L = g.suit.map(s => { const m = new T.Mesh(s.g, partMat); G.add(m); return { m, x: s.x }; }); if (g.dress) for (const s of g.dress()) { G.add(s.m); L.push(s); } L.sort((a, b) => b.x - a.x); const st = Math.min(.055, .7 / L.length); L.forEach((l, i) => l.t = i * st); B = new T.Group(); B.position.set(...g.cop.top, 0); red = new T.MeshStandardMaterial({ color: '#d8201c', emissive: '#ff1a10', emissiveIntensity: 0, roughness: .3 }); blue = new T.MeshStandardMaterial({ color: '#1b52d8', emissive: '#1560ff', emissiveIntensity: 0, roughness: .3 }); [partMat, red, blue].forEach((m, i) => B.add(new T.Mesh(g.dome[i], m))); G.add(B);
        col0 = paint.color.clone(); if (!g.cop.side) return;
        const c = document.createElement('canvas'); c.width = 256; c.height = 112; const x = c.getContext('2d'); x.font = '900 104px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#143a86'; x.fillText('경찰', 128, 60); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; txt = new T.MeshStandardMaterial({ map: t, transparent: true, opacity: 0, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
        for (const z of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(g.cop.side[2], g.cop.side[3]), txt); m.position.set(g.cop.side[0], g.cop.side[1], z * (g.hw + (t === 'boxy' ? .034 : .012))); if (z < 0) m.rotation.y = Math.PI; G.add(m); } const h = new T.Mesh(new T.PlaneGeometry(g.cop.hood[2], g.cop.hood[3]).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), txt); h.position.set(g.cop.hood[0], g.cop.hood[1], 0); h.rotation.z = g.cop.hood[4]; G.add(h); };
      const W = new T.Color(g.cop.paint || '#f7f8fa'); police = q => { if (!G) { if (!q) return; build(); } G.visible = q > 0; paint.color.copy(col0).lerp(W, e(q * 1.8)); L.forEach((l, i) => { const k = e((q * 1.75 - .25 - l.t) / .28); l.m.visible = k > .01; l.m.scale.set(1, 1, 1); l.m.position.y = (1 - k) * .3; l.m.scale.y = Math.max(.01, k); }); const b = e((q - .55) / .3); B.visible = b > .01; B.scale.set(1, b, .2 + .8 * b); B.rotation.x = (1 - b) * Math.PI; if (txt) txt.opacity = e((q - .7) / .25); };
      police.flash = (on, now) => { if (!G) return; const k = Math.floor(now / 90) % 8; red.emissiveIntensity = on && (k === 0 || k === 2) ? 5 : on ? .5 : 0; blue.emissiveIntensity = on && (k === 4 || k === 6) ? 5 : on ? .5 : 0; };
    }
    if (o.plate) for (const q of g.plate) { const m = new T.Mesh(plateGeo(q), plateMat(o.plate, ev)); hull.add(m); }
    let stock; if (o.wing && t === 'truck') { const m = new T.Mesh(cargo(), partMat); m.castShadow = true; hull.add(m); }
    else if (o.wing && g.load) { const m = stock = new T.Mesh(g.load(), partMat); m.castShadow = true; hull.add(m); }
    else if (o.wing && !g.trailer && !g.wing) { const [x, y] = g.tail; hull.add(new T.Mesh(merge([[box(.34, .04, g.hw * 1.8, x + .15, y + .3, 0), '#fff'], [box(.12, .3, .05, x + .2, y + .14, .5), '#fff'], [box(.12, .3, .05, x + .2, y + .14, -.5), '#fff']]), paint)); }
    if (o.glow) { const m = new T.Mesh(new T.PlaneGeometry(CARS[t].L + 1.2, CARS[t].W + 1.2).rotateX(-Math.PI / 2).translate(0, .07, 0), new T.MeshBasicMaterial({ color: o.glow, transparent: true, opacity: .75, map: glowTex(), depthWrite: false, blending: T.AdditiveBlending })); root.add(m); }
    if (o.taxi) { const y = geo[t].roofY || (geo[t].paint.computeBoundingBox(), geo[t].roofY = geo[t].paint.boundingBox.max.y), m = new T.Mesh(merge([[box(.22, .13, .62, -.1, y + .06, 0), '#f6f1df'], [box(.225, .05, .4, -.1, y + .065, 0), '#d8701a']]), new T.MeshStandardMaterial({ vertexColors: true, emissive: '#c79a4a', emissiveIntensity: .35 })); hull.add(m); }
    // 열리는 조각: 닫혔을 때는 차체와 똑같은 자리에 있어 로봇 변신이 그대로 잘라 쓴다. lids({ sun, door, gate })는 0 닫힘, 1 열림
    let lids; if (g.lids) {
      const ax = { y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) }, v = new T.Vector3(), L = g.lids.map(q => ({ q, M: [[q.paint, paint], [q.detail, partMat], [q.glass, glassMat], [q.chrome, chromeMat], [q.rear, tail], [q.plate && o.plate && plateGeo(q.plate), q.plate && plateMat(o.plate, ev)]].filter(e => e[0]).map(([a, m]) => { const x = new T.Mesh(a, m); x.castShadow = m === paint; hull.add(x); return x; }) }));
      lids = k => { for (const { q, M } of L) { const s = q.pose(k[q.n] || 0), a = q.pivot || [0, 0, 0]; for (const m of M) { m.quaternion.setFromAxisAngle(ax[q.axis || 'y'], s.r || 0); v.set(...a).applyQuaternion(m.quaternion); m.position.set(a[0] - v.x + (s.m ? s.m[0] : 0), a[1] - v.y + (s.m ? s.m[1] : 0), a[2] - v.z + (s.m ? s.m[2] : 0)); } } };
    }
    const more = g.extra ? g.extra(hull, head) : {};
    hull.position.y = (o.lift || 0) / 100;
    return { root, hull, stock, coat: paint, wheels, trailer, doors, police, lids, lidOf: g.lids && new Set(g.lids.map(q => q.n)), pop: more.pop, arms: more.arms, blink, head, tail, wr: g.wr };
  }
  const plateKind = t => geo[t].old ? 2 : !!(CARS[t] || {}).ev && !CARS[t].hy;
  const plateGeo = ([x, y, w, h, z = 0]) => new T.PlaneGeometry(w, h).rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z);
  const plates = {}; function plateMat(text, ev) {       // 번호판. 전기차는 하늘색, 나머지는 흰색
    const k = text + ev; if (plates[k]) return plates[k];
    const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
    if (ev === 2) {                                       // 옛 초록 번호판: 두 줄
      c.height = 260; x.fillStyle = '#0f6b41'; x.fillRect(0, 0, 512, 260); x.strokeStyle = x.fillStyle = '#eef2ec'; x.lineWidth = 7; x.strokeRect(9, 9, 494, 242); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 84px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif'; x.fillText(text.slice(0, -4), 256, 62); x.font = '700 150px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif'; x.fillText(text.slice(-4), 256, 172, 440);
      const m = new T.CanvasTexture(c); m.encoding = T.sRGBEncoding; m.anisotropy = 8; return plates[k] = new T.MeshStandardMaterial({ map: m, roughness: .6 });
    }
    x.fillStyle = ev ? '#5fbfe0' : '#f3f3ee'; x.fillRect(0, 0, 512, 112); x.strokeStyle = x.fillStyle = '#101418'; x.lineWidth = 5; x.strokeRect(7, 7, 498, 98);
    x.font = '700 88px "Noto Sans KR","Noto Sans CJK KR",Roboto,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 60, 460);
    const m = new T.CanvasTexture(c); m.encoding = T.sRGBEncoding; m.anisotropy = 8; return plates[k] = new T.MeshStandardMaterial({ map: m, roughness: .6 });
  }
  let gt; function glowTex() {
    if (gt) return gt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 8, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return gt = new T.CanvasTexture(c);
  }
  const PAINTS = ['#e23b2e', '#f4f5f6', '#1f5fd6', '#22262c', '#ffc928', '#9aa4ae', '#0d8f86', '#e87a1c', '#7a2fc4', '#e85a9b', '#1b4f9f', '#8a7446', '#6e4434', '#8fd129', '#2a9d4c', '#3a3f49', '#304eb2', '#45c5c0'];

  const treeGeo = merge([[cyl(.16, 1.8, 0, .9, 0, 7), '#7b5a3c'], [new T.IcosahedronGeometry(1.45, 1).scale(1, 1.05, 1).translate(0, 2.9, 0), '#4d8f3a'], [new T.IcosahedronGeometry(1, 1).translate(.7, 3.7, .3), '#6bab48'], [new T.IcosahedronGeometry(.9, 1).translate(-.8, 3.3, -.4), '#417d33']]);
  function parked(scene) {
    const M = new T.Matrix4(), near = [];
    // 세워 둔 차
    for (const t of TYPES) {
      if (!RULES.cars.some(c => c.type === t)) continue;
      const L = RULES.cars.filter(c => c.type === t), A = new T.InstancedMesh(geo[t].paint, paintMat(), L.length), B = new T.InstancedMesh(geo[t].still, partMat, L.length);
      L.forEach((c, i) => { M.makeRotationY(-c.a).setPosition(c.x, 0, c.y); A.setMatrixAt(i, M); B.setMatrixAt(i, M); A.setColorAt(i, C(PAINTS[[1, 3, 5, 1, 2, 0, 6, 5][c.c]])); });
      A.castShadow = B.castShadow = true; A.frustumCulled = B.frustumCulled = false; scene.add(A, B);
      for (const q of geo[t].plate) { const N = new T.InstancedMesh(plateGeo(q), plateMat(PLATE, plateKind(t)), L.length); L.forEach((c, i) => N.setMatrixAt(i, M.makeRotationY(-c.a).setPosition(c.x, 0, c.y))); N.frustumCulled = false; scene.add(N); }
      if (geo[t].paint.attributes.position.count > 12000) {   // 정교한 차는 멀리 있을 때 상자 몇 개로 바꿔 그린다
        const bb = new T.Box3().setFromBufferAttribute(geo[t].paint.attributes.position), x1 = bb.max.x, x0 = bb.min.x, h = bb.max.y, w = (bb.max.z - bb.min.z) * .94, W = 1.62, dark = '#15191d', wh = [];
        for (const x of [x1 - .75, x0 + 1.15]) for (const z of [-1, 1]) wh.push([cyl(.32, .22, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(x, .32, z * .68), dark]);
        const a = merge([[side([[x1 - 1.75, .45], [x1 - 1.75, h], [x1 - .75, h], [x1 - .12, 1.15], [x1, .45]], W, .05), '#fff'], [box(x1 - x0 - 1.95, .36, W, (x0 + x1 - 1.95) / 2, .92, 0), '#fff']]), b = merge([...wh, [side([[x1 - .72, h - .1], [x1 - .14, 1.2], [x1 - .06, 1.2], [x1 - .64, h - .1]], W * .88, .01), dark], [box(.62, .42, W + .02, x1 - 1.05, h - .42, 0), dark], [box(x1 - x0 - .3, .24, W * .7, (x0 + x1) / 2, .55, 0), dark]]); void w;
        const A2 = new T.InstancedMesh(a, A.material, L.length), B2 = new T.InstancedMesh(b, partMat, L.length); A2.castShadow = true; A2.frustumCulled = B2.frustumCulled = false; scene.add(A2, B2); const tint = L.map(c => C(PAINTS[[1, 3, 5, 1, 2, 0, 6, 5][c.c]])); let ox = 1e9, oy = 1e9;
        for (const m of [A2]) m.setColorAt(0, tint[0]);
        near.push((x, y) => { if (Math.abs(x - ox) + Math.abs(y - oy) < 3) return; ox = x; oy = y; let n = 0, f = 0; L.forEach((c, i) => { M.makeRotationY(-c.a).setPosition(c.x, 0, c.y); if (Math.hypot(c.x - x, c.y - y) < 34) { A.setMatrixAt(n, M); B.setMatrixAt(n, M); A.setColorAt(n++, tint[i]); } else { A2.setMatrixAt(f, M); B2.setMatrixAt(f, M); A2.setColorAt(f++, tint[i]); } }); A.count = B.count = n; A2.count = B2.count = f; for (const m of [A, B, A2, B2]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } });
      }
    }
    return (x, y) => { for (const f of near) f(x, y); };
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
  window.MODELS = { makeCar, PAINTS, glassMat, partMat, kit: { merge, facade, box, cyl, tree: treeGeo, parked } };
})();
