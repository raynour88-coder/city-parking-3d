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
    const { HW, X0, X1, DF, DR, NF, NR, top, belt, roof, low = .23, soft = .35, eave = .86, bulge = 1.25, lean = () => 0 } = o;
    const lin = (tab, x) => { let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; const [a, b] = [tab[i], tab[i + 1]], k = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))), q = k * k * (3 - 2 * k); return a[1] + (b[1] - a[1]) * ((1 - soft) * k + soft * q); };
    const wide = x => x > X1 - DF ? HW * Math.pow(Math.max(0, 1 - Math.pow((x - X1 + DF) / DF, NF)), 1 / NF) : x < X0 + DR ? HW * Math.pow(Math.max(0, 1 - Math.pow((X0 + DR - x) / DR, NR)), 1 / NR) : HW;
    // s: 0 바닥, 1 어깨선, 2 지붕 모서리, 3 지붕 가운데
    const Q = (x, s, z) => {
      const w = wide(x), yb = lin(belt, x), yt = lin(top, x), r = Math.min(w, lin(roof, x) * w / HW), ye = yb + (yt - yb) * eave; let p;
      if (s <= 1) p = [x, low + (yb - low) * s, z * w * (1 - .07 * (1 - s) ** 2 - .02 * s ** 3)];
      else if (s <= 2) { const k = s - 1; p = [x, yb + (ye - yb) * k, z * (w * .98 + (r - w * .98) * Math.pow(k, bulge))]; }
      else { const k = s - 2; p = [x, ye + (yt - ye) * Math.sin(k * Math.PI / 2), z * r * Math.cos(k * Math.PI / 2)]; }
      p[0] += lean(x, p[1]); return p;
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
    return { Q, S, body, on, quad, under, band };
  }
  // 의전용 미니밴: 전장 약 5,000, 전폭 1,850, 전고 1,955, 축간거리 3,000mm (공개 제원). 상표와 엠블럼은 넣지 않았다
  {
    const b = CARS.van.base / 2, wr = .365, HW = .92, d = [], p = [], DK = '#15171a', GL = '#18202a', BK = '#0f1114', CR = '#c3c8cd', X0 = -2.5, X1 = 2.45;
    const K = shell({ HW, X0, X1, low: .2, DF: .62, DR: .3, NF: 2.7, NR: 3.4, soft: .4, eave: .9, bulge: 1.15,
      top: [[X0, 1.83], [-2.3, 1.885], [-1.6, 1.93], [-.5, 1.955], [.1, 1.935], [.46, 1.85], [1.62, 1.235], [1.95, 1.165], [2.25, 1.1], [X1, 1.02]],
      belt: [[X0, 1.24], [-.2, 1.215], [1.2, 1.15], [1.7, 1.12], [2.2, 1.055], [X1, .98]], roof: [[X0, .68], [-1, .72], [.1, .7], [.5, .69], [1.6, .8], [X1, .78]],
      lean: (x, y) => x < -1.9 ? Math.max(0, y - 1.2) * .3 * Math.min(1, (-1.9 - x) / .5) : x > 2 ? -Math.max(0, y - .6) * .2 * Math.min(1, (x - 2) / .3) : 0 });
    const arch = (c, R, z, off) => { const L = [[c - R - .015, .3]]; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); L.push([c + Math.cos(a) * R, wr + Math.sin(a) * R]); } L.push([c + R + .015, .3]); return K.under(L, .205, z, off); }, up = (a, c) => u => a + (c - a) * u;
    p.push([K.body(), '#fff']);
    for (const z of [1, -1]) {
      for (const c of [b, -b]) { p.push([arch(c, .475, z, .02), '#fff']); d.push([arch(c, .42, z, .026), '#0a0b0d'], [disc(wr + .04, .1, c, wr + .01, z * (HW - .035), 36), '#08090a']); }
      p.push([K.quad([-.96, .205], [.96, .205], [.96, .36], [-.96, .33], z, .028, 16, 3), '#fff'], [K.quad([-2.36, .205], [-2.0, .205], [-2.03, .4], [-2.36, .44], z, .018, 5, 3), '#fff']);
      d.push([K.quad([-.9, .262], [.9, .262], [.9, .284], [-.9, .284], z, .036, 16, 1), CR]);
      // 옆유리: 뒤 기둥까지 검게 이어져 지붕이 떠 보인다. 가운데 기둥에서 아래선이 한 번 꺾인다
      d.push([K.quad([-2.44, 1.262], [.02, 1.25], [.02, 1.835], [-2.4, 1.8], z, .008, 30, 8), BK], [K.quad([.0, 1.185], [1.36, 1.17], [.42, 1.76], [.0, 1.835], z, .008, 18, 8), BK]);
      d.push([K.quad([-2.44, 1.246], [-.02, 1.234], [-.02, 1.252], [-2.44, 1.264], z, .014, 30, 1), CR], [K.quad([-.03, 1.234], [.12, 1.17], [.17, 1.188], [.0, 1.27], z, .015, 4, 2), CR], [K.quad([.12, 1.168], [1.38, 1.152], [1.36, 1.17], [.12, 1.187], z, .014, 16, 1), CR]);
      const W = (a, b, c, e) => d.push([K.quad(a, b, c, e, z, .015, 12, 6), '#33414f']);
      W([.09, 1.215], [.74, 1.2], [.42, 1.72], [.09, 1.79]); W([.82, 1.195], [1.24, 1.185], [.5, 1.68], [.5, 1.67]); W([-1.12, 1.285], [-.08, 1.28], [-.08, 1.8], [-1.1, 1.8]); W([-2.1, 1.29], [-1.24, 1.287], [-1.22, 1.79], [-2.06, 1.765]);
      for (const [x, y] of [[1.02, 1.14], [.0, 1.2]]) d.push([K.quad([x - .006, .36], [x + .006, .36], [x + .006, y], [x - .006, y], z, .005, 1, 10), '#15171a']);
      d.push([K.quad([-1.2, .88], [-1.188, .88], [-1.168, 1.23], [-1.18, 1.23], z, .005, 1, 6), '#15171a'], [K.quad([-1.02, .36], [-1.008, .36], [-1.188, .88], [-1.2, .88], z, .005, 1, 8), '#15171a'], [K.quad([-2.38, 1.13], [-1.2, 1.13], [-1.2, 1.138], [-2.38, 1.138], z, .004, 10, 1), '#15171a']);
      for (const x of [.17, -.17]) d.push([K.quad([x - .11, 1.0], [x + .11, 1.0], [x + .11, 1.05], [x - .11, 1.05], z, .005, 4, 2), '#1a1c1f'], [box(.21, .028, .034, x, 1.026, z * (HW + .004)), CR]);
      p.push([K.quad([-.9, .5], [.92, .44], [.92, .47], [-.9, .55], z, .012, 16, 2), '#fff']);
      if (z < 0) d.push([K.quad([-1.86, .9], [-1.64, .9], [-1.64, .91], [-1.86, .91], z, .004, 3, 1), '#15171a']);
      d.push([box(.08, .07, .14, .92, 1.17, z * .95), DK]); p.push([new T.SphereGeometry(.14, 16, 12).scale(.6, .68, 1.05).translate(.92, 1.27, z * 1.05), '#fff']); d.push([box(.12, .02, .2, .93, 1.185, z * 1.05), DK]);
      // 옆으로 돌아간 뒤등 끝
      d.push([K.quad([-2.42, 1.1], [-2.06, 1.215], [-2.02, 1.243], [-2.42, 1.243], z, .01, 8, 3), '#6d1020']);
    }
    // 앞유리와 뒷유리, 지붕 끝 날개
    const glass = (x0, x1, off, e) => sheet((u, v) => { const w = u * 2 - 1; return K.Q(x0 + (x1 - x0) * v, 2 + (1 - Math.abs(w) * e) * .999, w < 0 ? -1 : 1); }, 28, 14, off, 0, .6);
    d.push([glass(1.6, .42, .008, .97), GL], [box(.05, .03, 1.3, 1.64, 1.232, 0), DK], [K.band(-1, -.9, .9, 1.24, 1.8, .012, 40), BK], [K.band(-1, -.7, .7, 1.29, 1.74, .018), '#2c3944']);
    p.push([new T.BoxGeometry(.4, .035, 1.36).rotateZ(.11).translate(-2.17, 1.897, 0), '#fff']); d.push([box(.02, .018, .4, -2.385, 1.868, 0), '#7d1420'], [new T.ConeGeometry(.055, .1, 4).scale(1.6, 1, .5).translate(-1.7, 1.965, 0), DK]);
    for (const z of [1, -1]) p.push([sheet((u, v) => { const q = K.Q(1.7 + .66 * u, 2.4 + .1 * u, z); q[1] += .012 * Math.sin(v * Math.PI); q[2] += (v - .5) * .05 * z; return q; }, 14, 4, .004, 0, .6), '#fff']);
    // 앞: 범퍼 아래까지 내려오는 큰 그릴. 벽돌처럼 엇갈린 짧은 은색 조각이 여섯 줄
    const gw = y => y > .8 ? .66 + (y - .8) * .35 : .5 + .16 * Math.sin((y - .27) / .53 * Math.PI / 2);
    for (let i = 0; i < 18; i++) { const y = .27 + i * .0405; d.push([K.band(1, -gw(y + .02), gw(y + .02), y, y + .043, .012, 40), BK]); }
    for (let r = 0; r < 7; r++) { const y = .325 + r * .1; d.push([K.band(1, -gw(y) + .01, gw(y) - .01, y - .034, y - .028, .018, 30), '#2f343a']); for (let i = -4; i <= 4; i++) { const c = (i + (r % 2) * .5) * .155; if (Math.abs(c) + .06 < gw(y) && !(r > 4 && Math.abs(c) < .09)) d.push([K.band(1, c - .052, c + .052, y - .004, y + .014, .02, 3), '#6b7279'], [K.band(1, c - .052, c + .052, y + .01, y + .016, .024, 3), '#c9ced3']); } }
    d.push([K.band(1, -.075, .075, .84, .96, .022, 4), '#1f2328'], [K.band(1, -.72, .72, .996, 1.01, .02, 40), CR]);
    const front = [], rear = [], bl = [-1, 1].map(() => []);
    [-1, 1].forEach((z, i) => {
      const F = (a, c, y0, y1, o = .024, n = 8) => front.push([K.band(1, z * a, z * c, y0, y1, o, n), '#fff']), R = (a, c, y0, y1, o = .02, n = 8) => rear.push([K.band(-1, z * a, z * c, y0, y1, o, n), '#fff']), DD = (e, a, c, y0, y1, o, col, n = 10) => d.push([K.band(e, z * a, z * c, y0, y1, o, n), col]);
      DD(1, .5, .91, up(.9, .885), up(.99, 1.03), .016, '#1b2127', 14); DD(1, .62, .908, up(.77, .85), up(.905, .89), .014, BK, 12);
      F(.53, .9, up(.966, 1.004), up(.98, 1.02)); F(.53, .56, .905, .97); for (const a of [.6, .69, .78]) F(a, a + .06, .915, .95, .022, 2);
      for (let k = 0; k < 3; k++) DD(1, .68 + k * .07, .74 + k * .07, .835 + k * .012, .855 + k * .012, .02, '#8d949b', 2);
      DD(1, .74, .875, up(.4, .3), up(.63, .5), .012, BK, 8); DD(1, .725, .885, up(.625, .5), up(.65, .53), .024, CR, 8); DD(1, .862, .888, .27, .53, .024, CR, 2); F(.79, .84, .36, .4, .02, 3);
      // 뒤: 얇게 이어지는 띠와 양끝 붉은 등
      DD(-1, .34, .915, up(1.1, 1.08), 1.235, .016, '#560d16', 16); for (const y of [1.115, 1.155, 1.195]) R(.42, .9, y, y + .018, .022, 10); R(.36, .39, 1.11, 1.22, .022, 2); DD(-1, .52, .64, 1.134, 1.152, .023, '#d5d9dd', 3);
      DD(-1, .845, .885, .36, .56, .014, BK, 3); R(.853, .877, .375, .545, .02, 2);
      bl[i].push([K.band(1, z * .56, z * .88, up(.95, .98), up(.961, .992), .03, 8), '#fff'], [K.band(-1, z * .66, z * .88, 1.134, 1.152, .026, 5), '#fff'], [box(.03, .02, .12, .85, 1.27, z * 1.12), '#fff']);
    });
    for (let i = 0; i < 6; i++) d.push([K.band(-1, -.3 - i * .012, .3 + i * .012, .87 + i * .06, .932 + i * .06, .014, 14), BK]); d.push([K.band(-1, -.91, .91, 1.236, 1.254, .02, 40), CR], [K.band(-1, -.76, .76, .57, .576, .005, 30), '#15171a'], [K.band(-1, -.9, .9, .2, .27, .01, 40), DK], [box(4.1, .08, 1.6, 0, .215, 0), DK]);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .23, x, wr, z * (HW - .1), 24), '#17191c'], [disc(wr * .74, .24, x, wr, z * (HW - .1), 24), '#8f959b']);
    geo.van = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .02, b, tail: [-2.35, 1.85], fan: true, plate: [[X1 + .03, .43, .52, .11], [-2.53, .96, .52, .11]] };
  }
  // 쿠페형 SUV: 지붕이 뒤 끝까지 비스듬히 흐른다. 전장 4,570, 전폭 1,820, 전고 1,570, 축간거리 2,720mm. 상표와 엠블럼은 넣지 않았다
  {
    const b = CARS.coupe.base / 2, wr = .345, HW = .905, d = [], p = [], DK = '#17191c', GL = '#1a222b', BK = '#121417', CR = '#b9bfc5', X0 = -2.33, X1 = 2.235;
    const top = [[X0, 1.13], [-2.26, 1.165], [-1.9, 1.275], [-1.4, 1.42], [-.8, 1.53], [-.2, 1.57], [.16, 1.55], [.42, 1.46], [1.06, 1.15], [1.35, 1.12], [1.8, 1.06], [2.08, .995], [X1, .915]];
    const belt = [[X0, 1.05], [-1.9, 1.1], [-1, 1.1], [0, 1.055], [.9, 1.015], [1.2, 1.01], [1.8, .965], [X1, .87]];
    const K = shell({ HW, X0, X1, low: .25, DF: .8, DR: .52, NF: 2.3, NR: 2.5, soft: .5, eave: .88, bulge: 1.12, top, belt, roof: [[X0, .6], [-1.9, .63], [-1, .61], [.1, .6], [.9, .72], [1.3, .76], [X1, .74]],
      lean: (x, y) => x < -1.95 ? Math.max(0, .92 - y) * .16 * Math.min(1, (-1.95 - x) / .3) : x > 1.9 ? -Math.max(0, y - .66) * .26 * Math.min(1, (x - 1.9) / .3) : 0 });
    // 둥근 바퀴 덮개
    const arch = (c, R, z, off) => { const L = [[c - R - .015, .32]]; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); L.push([c + Math.cos(a) * R, wr + Math.sin(a) * R]); } L.push([c + R + .015, .32]); return K.under(L, .262, z, off); };
    // 옆유리: 어깨선에서 지붕 모서리까지를 따라가므로 뒤로 갈수록 저절로 좁아진다
    const pane = (x0, x1, y0, y1, z, off, nu = 24, sk = 0) => sheet((u, v) => { const s = y0 + (y1 - y0) * v; return K.Q(x0 + (x1 - x0) * u + sk * (v - .5), s, z); }, nu, 6, off, 0, .6);
    p.push([K.body(), '#fff']);
    for (const z of [1, -1]) {
      for (const c of [b, -b]) { p.push([arch(c, .49, z, .026), '#fff']); d.push([arch(c, .445, z, .037), DK], [disc(wr + .035, .1, c, wr + .01, z * (HW - .035), 36), '#08090a']); }
      d.push([K.quad([-.92, .27], [.92, .27], [.92, .47], [-.92, .44], z, .02, 16, 3), DK], [K.quad([-.84, .445], [.7, .47], [.7, .492], [-.84, .467], z, .026, 14, 1), CR]);
      d.push([K.quad([-2.1, .25], [-1.76, .25], [-1.8, .46], [-2.1, .46], z, .02, 5, 3), DK], [K.quad([1.74, .24], [2.0, .24], [2.0, .34], [1.78, .34], z, .016, 4, 2), DK]);
      // 창 테두리, 창 세 칸
      d.push([pane(-1.86, 1.02, 1.05, 1.95, z, .007, 40), BK], [pane(-1.84, .98, 1.02, 1.07, z, .013, 40), CR]);
      for (const [x0, x1, sk] of [[-.07, .86, 0], [-1.0, -.15, .03], [-1.62, -1.09, .06]]) d.push([pane(x0, x1, 1.14, 1.88, z, .014, 14, sk), '#34424f']);
      for (const [x, y] of [[.93, 1.03], [-.1, 1.06], [-1.06, 1.08]]) d.push([K.quad([x - .006, .47], [x + .006, .47], [x + .006, y], [x - .006, y], z, .006, 1, 8), '#15171a']);
      for (const x of [.06, -.9]) { p.push([box(.23, .034, .035, x, .935, z * (HW + .006)), '#fff']); }
      d.push([K.quad([.98, .86], [1.2, .875], [1.22, .91], [.98, .91], z, .008, 5, 2), BK], [K.quad([1.0, .88], [1.17, .888], [1.17, .898], [1.0, .892], z, .014, 4, 1), CR]);   // 앞 휀더 장식
      p.push([K.quad([-.88, .6], [.84, .56], [.84, .6], [-.88, .645], z, .012, 14, 2), '#fff']);   // 문 아래 주름
      d.push([box(.08, .08, .12, .8, 1.06, z * .92), DK], [new T.SphereGeometry(.12, 14, 10).scale(.66, .42, 1).translate(.79, 1.09, z * 1.0), DK]); p.push([new T.SphereGeometry(.128, 16, 12).scale(.66, .7, 1.02).translate(.795, 1.135, z * 1.0), '#fff']);
      for (let i = 0; i < 3; i++) d.push([K.band(-1, z * .69, z * .8, .6 + i * .035, .62 + i * .035, .014, 4), '#5a6067']);   // 뒤 범퍼 양끝 숨구멍
    }
    // 앞유리, 뒤로 길게 누운 뒷유리
    const glass = (x0, x1, off, c, e = 1) => sheet((u, v) => { const w = u * 2 - 1; return K.Q(x0 + (x1 - x0) * v, 2 + (1 - Math.abs(w) * e) * .999, w < 0 ? -1 : 1); }, 28, 14, off, 0, .6);
    d.push([glass(1.09, .3, .008, GL), GL], [glass(-1.02, -2.08, .008, BK, .96), BK], [glass(-1.1, -2.0, .013, GL, .84), '#26313b'], [box(.05, .03, 1.2, 1.12, 1.147, 0), DK]);
    p.push([new T.BoxGeometry(.2, .035, 1.14).rotateZ(.12).translate(-2.215, 1.168, 0), '#fff']); d.push([box(.02, .018, .36, -2.318, 1.158, 0), '#7d1420'], [new T.ConeGeometry(.055, .1, 4).scale(1.6, 1, .5).translate(-.86, 1.56, 0), DK]);
    for (const z of [1, -1]) p.push([sheet((u, v) => { const x = 1.2 + .92 * u, q = K.Q(x, 2.42 + .1 * u, z); q[1] += .012 * Math.sin(v * Math.PI); q[2] += (v - .5) * .05 * z; return q; }, 14, 4, .004, 0, .6), '#fff']);   // 보닛 주름
    // 앞: 아래로 좁아지는 넓은 그릴과 C자 등. 엠블럼 자리는 민무늬
    const up = (a, c) => u => a + (c - a) * u;             // 띠의 높이를 비스듬히
    for (let i = 0; i < 14; i++) { const y = .67 + i * .0146, k = i / 13; d.push([K.band(1, -.47 - .13 * Math.sin(k * 1.57), .47 + .13 * Math.sin(k * 1.57), y, y + .016, .008, 30), BK]); }
    d.push([K.band(1, -.6, .6, .872, .888, .018, 40), CR]);
    for (const [y, w] of [[.7, .44], [.735, .49], [.77, .53], [.805, .55], [.84, .57]]) for (let i = -7; i <= 7; i++) if (Math.abs(i * .075) + .03 < w && Math.abs(i) > 1) d.push([K.band(1, i * .075 - .024, i * .075 + .024, y - .005, y + .005, .016, 1), '#7d848b']);
    d.push([K.band(1, -.09, .09, .72, .85, .02, 4), '#22262b']);
    d.push([K.band(1, -.6, .6, .395, .5, .01, 40), BK], [K.band(1, -.9, .9, .255, .385, .014, 44), DK], [K.band(1, -.62, .62, .3, .345, .024, 30), CR]); for (const y of [.42, .448, .476]) d.push([K.band(1, -.56, .56, y - .004, y + .004, .017, 30), '#454b52']);
    const front = [], rear = [], bl = [-1, 1].map(() => []);
    [-1, 1].forEach((z, i) => {
      const F = (a, c, y0, y1, o = .02, n = 8) => front.push([K.band(1, z * a, z * c, y0, y1, o, n), '#fff']), R = (a, c, y0, y1, o = .02, n = 8) => rear.push([K.band(-1, z * a, z * c, y0, y1, o, n), '#fff']), DD = (e, a, c, y0, y1, o, col, n = 10) => d.push([K.band(e, z * a, z * c, y0, y1, o, n), col]);
      DD(1, .59, .885, up(.815, .79), up(.885, .925), .011, '#1d2329', 14); F(.6, .87, up(.868, .905), up(.882, .92)); F(.855, .882, up(.72, .74), .91, .021, 3); F(.73, .872, up(.7, .725), up(.716, .745));
      for (const a of [.62, .69, .76]) F(a, a + .045, .815, .855, .018, 2);
      DD(1, .63, .86, up(.44, .455), up(.545, .575), .012, BK, 10); F(.65, .83, up(.455, .47), up(.467, .482), .02); DD(1, .81, .835, .485, .55, .02, CR, 2);
      // 뒤: 가운데로 갈수록 가늘어지며 이어지는 붉은 등
      DD(-1, .36, .898, up(.925, .885), up(.985, 1.035), .009, '#4a0c14', 16); DD(-1, .1, .37, up(.945, .925), up(.972, .985), .009, '#4a0c14', 8); R(.4, .885, up(.975, 1.012), up(.987, 1.03), .02, 14); R(.5, .87, up(.918, .894), up(.93, .908), .02, 12); R(.868, .892, .894, 1.02); R(.11, .41, up(.957, .972), up(.966, .985), .018, 10); R(.49, .515, .92, .98); DD(-1, .55, .7, up(.94, .93), up(.968, .975), .016, '#c9ccd0', 4);
      R(.58, .74, .43, .468, .022, 5);
      bl[i].push([K.band(1, z * .62, z * .84, up(.858, .885), up(.868, .897), .024, 8), '#fff'], [K.band(-1, z * .71, z * .85, up(.93, .92), up(.975, .985), .018, 5), '#fff'], [box(.03, .02, .1, .72, 1.135, z * 1.06), '#fff']);
    });
    d.push([K.band(-1, -.9, .9, .255, .56, .012, 44), DK], [K.band(-1, -.3, .3, .55, .76, .008, 14), DK], [K.band(-1, -.55, .55, .31, .39, .024, 24), CR], [K.band(-1, -.8, .8, .8, .807, .005, 30), '#15171a'], [box(3.5, .08, 1.45, -.05, .26, 0), DK], [box(.1, .045, .11, -2.17, .27, .5), '#8f959b']);
    const wheels = []; for (const x of [b, -b]) for (const z of [1, -1]) wheels.push([disc(wr, .22, x, wr, z * (HW - .1), 24), '#17191c'], [disc(wr * .7, .23, x, wr, z * (HW - .1), 24), '#8f959b']);
    geo.coupe = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .02, b, tail: [-2.25, 1.15], twin: true, plate: [[X1 + .025, .585, .52, .11], [-2.33, .66, .52, .11]] };
  }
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
    geo.boxy = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .02, b, tail: [-2.3, 1.55], spokes: true, plate: [[2.4, .545, .52, .11], [-2.485, .54, .52, .11]] };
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
    geo.mini = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW, b, tail: [-1.5, 1.25], tin: true, plate: [[1.703, .36, .335, .17, -.19], [-1.672, .36, .335, .17]], old: true };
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
    geo.cab = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...d, ...front, ...rear.map(([g]) => [g, '#a01414']), ...wheels]), wr, hw: HW - .005, b, tail: [-2, .85], aero: true, plate: [[2.135, .385, .46, .1], [-2.09, .36, .46, .1]] };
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
    geo.jet = { paint: merge(p), detail: merge(d), blink: bl.map(merge), front: merge(front), rear: merge(rear), still: merge([...p, ...d]), wr, hw: HW - .01, b, tail: [-2.2, .82], aero: true, coal: true, plate: [[2.325, .27, .46, .1], [-2.375, .27, .46, .1]] };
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
    p.push([side([[.38, .36], [.5, .36], [.58, .98], [.44, 1.02]], .36, .05), '#fff'], [side([[-.8, .5], [-.12, .5], [-.05, .66], [-.78, .7]], .3, .05), '#fff'], [side([[.45, .44], [.9, .48], [.82, .56], [.5, .54]], .13, .03), '#fff'], [box(.5, .46, .5, -.72, 1.06, 0), '#fff']); d.push([box(.52, .05, .52, -.72, 1.3, 0), BK]);
    // 타고 있는 사람: 헬멧과 조끼
    const cap = (r, l, x, y, z, rz, rx, c) => d.push([new T.CapsuleGeometry(r, l, 4, 10).rotateZ(rz).rotateX(rx).translate(x, y, z), c]);
    cap(.16, .34, -.14, 1.12, 0, -.12, 0, '#30363d'); for (const z of [1, -1]) { cap(.072, .34, .1, .82, z * .14, 1.4, 0, '#22262e'); cap(.06, .34, .3, .6, z * .15, -.1, 0, '#22262e'); cap(.05, .2, .38, .4, z * .15, 1.57, 0, '#e2e0dc'); cap(.052, .2, .02, 1.24, z * .22, .95, 0, '#30363d'); cap(.043, .24, .27, 1.09, z * .25, 1.2, 0, '#30363d'); }
    d.push([new T.SphereGeometry(.155, 14, 10).scale(1.08, 1, .95).translate(-.06, 1.6, 0), '#e9ebec'], [new T.SphereGeometry(.13, 12, 8).scale(.9, .7, .95).translate(.0, 1.59, 0), '#11161b']);
    geo.moto = { paint: merge(p), detail: merge(d), blink: [-1, 1].map(z => merge([[box(.05, .05, .08, .62, .86, z * .2), '#fff'], [box(.05, .05, .08, -.98, .74, z * .16), '#fff']])), front: merge([[disc(.07, .1, 0, 0, 0).rotateY(Math.PI / 2).translate(.62, .86, 0), '#fff']]), rear: merge([[box(.05, .08, .2, -.98, .84, 0), '#fff']]), still: merge([...p, ...d]), wr: .27, hw: .1, b: .65, axles: [], tail: [0, 0], plate: [] };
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
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const s = new T.Shape([[.12, .03], [.5, .06], [.97, .33], [.93, .44], [.44, .19], [.12, .15]].map(q => new T.Vector2(q[0] * R, q[1] * R * k))); sp.push([new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }).translate(0, 0, f - .01 + .012 * z).rotateZ(i * Math.PI * .4), '#fff']); }
    sp.push([new T.TorusGeometry(R * .97, R * .035, 6, 40).translate(0, 0, f + .012 * z), '#fff'], [disc(R * .21, .04, 0, 0, f, 20), '#fff'], [disc(R * .13, .05, 0, 0, f, 16), '#5a6066']);
    rim.vertexColors = true; g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge(sp), rim)); return g;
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
  const coalMat = new T.MeshStandardMaterial({ color: '#1b1c1e', roughness: .6, metalness: .2 });
  function aeroWheel(r, rim, z) {                         // 차체색 원판 덮개. 가운데 작은 단추와 옅은 동심원
    const g = new T.Group(), f = .1 * z, dark = [[disc(r, .2, 0, 0, 0, 40), '#121315'], [new T.TorusGeometry(r * .68, .004, 5, 48).translate(0, 0, f + .014 * z), '#4a3f28'], [disc(r * .035, .03, 0, 0, f + .01 * z, 12), '#4a3f28'], [box(r * .16, .006, .004, r * .72, 0, f + .013 * z), '#4a3f28']];
    g.add(new T.Mesh(merge(dark), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), new T.Mesh(merge([[disc(r * .84, .024, 0, 0, f, 44), '#fff']]), rim)); return g;
  }
  // 플레이어와 교통 차량. 원점은 차체 중심 바닥
  function makeCar(t, o = {}) {
    const g = geo[t], root = new T.Group(), hull = new T.Group(); root.add(hull);
    const paint = paintMat(o.paint || '#e23b2e'), rim = new T.MeshStandardMaterial({ color: o.rim || '#cfd5dc', metalness: .6, roughness: .3 });
    const head = new T.MeshStandardMaterial({ color: g.steel ? '#9db0bd' : '#eef5fb', emissive: '#fff3d0', emissiveIntensity: 0 }), tail = new T.MeshStandardMaterial({ color: '#b01818', emissive: '#ff2010', emissiveIntensity: .1 });
    for (const [a, m] of [[g.paint, paint], [g.detail, partMat], [g.front, head], [g.rear, tail]]) { const x = new T.Mesh(a, m); x.castShadow = true; hull.add(x); }
    const blink = g.blink.map(b => { const m = new T.MeshStandardMaterial({ color: '#b5600f', emissive: '#ff8a00', emissiveIntensity: 0 }); hull.add(new T.Mesh(b, m)); return m; });
    const wheels = [];
    for (const x of g.axles || [g.b, -g.b]) for (const z of [1, -1]) { const h = new T.Group(), r = x < 0 && g.wr2 || g.wr, w = g.big ? bigWheel(r, rim, z, x < 0) : g.steel ? steelWheel(r, rim, z, x < 0) : g.aero ? aeroWheel(r, g.coal && (!o.rim || o.rim === '#cfd5dc') ? coalMat : !o.rim || o.rim === '#cfd5dc' ? paint : rim, z) : g.twin ? twinWheel(r, rim, z) : g.fan ? fanWheel(r, rim, z) : g.spokes ? spokeWheel(r, rim, z) : g.tin ? tinWheel(r, rim, z) : wheelMesh(r, rim); h.userData.r = r; h.position.set(x, r, z * (g.hw - .08)); h.add(w); root.add(h); wheels.push(h); }
    let trailer; if (g.trailer) {
      const t = g.trailer, a = t.make(); trailer = new T.Group(); trailer.position.x = -g.b; root.add(trailer);
      for (const [q, m] of [[t.paint, paint], [t.detail, partMat], [t.tail, tail]]) { const x = new T.Mesh(q, m); x.castShadow = true; trailer.add(x); } t.blink.forEach((q, i) => trailer.add(new T.Mesh(q, blink[i])));
      for (const [q, m] of a.side) trailer.add(new T.Mesh(q, m));
      for (const z of [1, -1]) { const w = new T.Mesh(new T.PlaneGeometry(.68, .35), a.warn), n = new T.Mesh(new T.PlaneGeometry(.5, .15), a.name); w.position.set(-5.3, 1.6, z * 1.23); n.position.set(2.4, 1.2, z * 1.168); if (z < 0) w.rotation.y = n.rotation.y = Math.PI; trailer.add(w); hull.add(n); }
      for (const x of t.axles) for (const z of [1, -1]) { const h = new T.Group(); h.userData.r = .48; h.position.set(x, .48, z * .93); h.add(bigWheel(.48, rim, z, true)); trailer.add(h); wheels.push(h); }
      if (o.plate) { const [x, y, w, h] = t.plate; trailer.add(new T.Mesh(new T.PlaneGeometry(w, h).rotateY(-Math.PI / 2).translate(x, y, 0), plateMat(o.plate, false))); }
    }
    if (o.plate) for (const [x, y, w, h, z = 0] of g.plate) { const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z), plateMat(o.plate, g.old ? 2 : !!CARS[t].ev && !CARS[t].hy)); hull.add(m); }
    if (o.wing && t === 'truck') { const m = new T.Mesh(cargo(), partMat); m.castShadow = true; hull.add(m); }
    else if (o.wing && !g.trailer) { const [x, y] = g.tail; hull.add(new T.Mesh(merge([[box(.34, .04, g.hw * 1.8, x + .15, y + .3, 0), '#fff'], [box(.12, .3, .05, x + .2, y + .14, .5), '#fff'], [box(.12, .3, .05, x + .2, y + .14, -.5), '#fff']]), paint)); }
    if (o.glow) { const m = new T.Mesh(new T.PlaneGeometry(CARS[t].L + 1.2, CARS[t].W + 1.2).rotateX(-Math.PI / 2).translate(0, .07, 0), new T.MeshBasicMaterial({ color: o.glow, transparent: true, opacity: .75, map: glowTex(), depthWrite: false, blending: T.AdditiveBlending })); root.add(m); }
    if (o.taxi) { const y = geo[t].roofY || (geo[t].paint.computeBoundingBox(), geo[t].roofY = geo[t].paint.boundingBox.max.y), m = new T.Mesh(merge([[box(.22, .13, .62, -.1, y + .06, 0), '#f6f1df'], [box(.225, .05, .4, -.1, y + .065, 0), '#d8701a']]), new T.MeshStandardMaterial({ vertexColors: true, emissive: '#c79a4a', emissiveIntensity: .35 })); hull.add(m); }
    hull.position.y = (o.lift || 0) / 100;
    return { root, hull, wheels, trailer, blink, head, tail, wr: g.wr };
  }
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
  const PAINTS = ['#e23b2e', '#f4f5f6', '#1f5fd6', '#22262c', '#ffc928', '#9aa4ae', '#0d8f86', '#e87a1c', '#7a2fc4', '#e85a9b', '#1b4f9f', '#8a7446', '#6e4434', '#8fd129'];

  const treeGeo = merge([[cyl(.16, 1.8, 0, .9, 0, 7), '#7b5a3c'], [new T.IcosahedronGeometry(1.45, 1).scale(1, 1.05, 1).translate(0, 2.9, 0), '#4d8f3a'], [new T.IcosahedronGeometry(1, 1).translate(.7, 3.7, .3), '#6bab48'], [new T.IcosahedronGeometry(.9, 1).translate(-.8, 3.3, -.4), '#417d33']]);
  function parked(scene) {
    const M = new T.Matrix4(), near = [];
    // 세워 둔 차
    for (const t of TYPES) {
      if (!RULES.cars.some(c => c.type === t)) continue;
      const L = RULES.cars.filter(c => c.type === t), A = new T.InstancedMesh(geo[t].paint, paintMat(), L.length), B = new T.InstancedMesh(geo[t].still, partMat, L.length);
      L.forEach((c, i) => { M.makeRotationY(-c.a).setPosition(c.x, 0, c.y); A.setMatrixAt(i, M); B.setMatrixAt(i, M); A.setColorAt(i, C(PAINTS[[1, 3, 5, 1, 2, 0, 6, 5][c.c]])); });
      A.castShadow = B.castShadow = true; A.frustumCulled = B.frustumCulled = false; scene.add(A, B);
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
  window.MODELS = { makeCar, PAINTS, kit: { merge, facade, box, cyl, tree: treeGeo, parked } };
})();
