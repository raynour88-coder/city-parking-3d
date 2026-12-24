// 변신 로봇: 차 모형을 판별로 잘라 뼈대에 붙이고, t가 0(자동차)에서 1(로봇)로 가는 동안 판마다 다른 때에 접히고 돌아가게 한다
(function () {
  const T = THREE, { CARS } = RULES, { merge } = MODELS.kit;
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = x => x * x * x * (x * (6 * x - 15) + 10), win = (t, a, b) => sm(cl((t - a) / (b - a)));
  const snap = (t, a, b) => { const x = cl((t - a) / (b - a)); return x >= 1 ? 1 : sm(x) + Math.sin(x * Math.PI) * x * x * x * .13; };   // 끝에서 살짝 지나쳤다가 딱 맞물린다
  const kf = (t, k) => { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], x = cl((t - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * x * x * (3 - 2 * x); } return k[k.length - 1][1]; };
  const V = (x, y, z) => new T.Vector3(x, y, z), Q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ'));

  // 모서리를 깎은 판
  function ch(w, h, d, x, y, z, o = {}) {
    const c = Math.min(w, h) * (o.c === undefined ? .22 : o.c), a = w / 2, b = h / 2, t = o.t === undefined ? 1 : o.t, s = new T.Shape(), e = Math.min(.025, d * .25);
    [[-a + c, -b], [a - c, -b], [a, -b + c], [a * t, b - c], [a * t - c, b], [-a * t + c, b], [-a * t, b - c], [-a, -b + c]].forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    const g = new T.ExtrudeGeometry(s, { depth: d - e * 2, bevelThickness: e, bevelSize: e * .8, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -d / 2 + e); if (o.y) g.rotateY(o.y); if (o.z) g.rotateZ(o.z); if (o.x) g.rotateX(o.x); return g.translate(x, y, z);
  }
  const cy = (r, h, x, y, z, ax = 'y', n = 12, r2 = r) => { const g = new T.CylinderGeometry(r2, r, h, n); if (ax === 'z') g.rotateX(Math.PI / 2); if (ax === 'x') g.rotateZ(Math.PI / 2); return g.translate(x, y, z); };

  const D = '#30353d', M = '#6c737d', L = '#a9b0b9', G = '#c79a3e', W = '#ffffff', B = '#8b8f96';
  // 관절 번호
  const PEL = 0, ABD = 1, CH = 2, HEAD = 3, UA = 4, FA = 6, HA = 8, TH = 10, SH = 12, FT = 14, NJ = 16;
  // 기계 뼈대. [관절, 펼쳐지는 때, 접힌 자세 {p 위치, r 회전, s 크기}, 쇠 부품, 차체색 부품, 빛나는 부품]
  function mech() {
    const o = [], add = (j, w, f, s, p, g) => o.push({ j, w, f, s: s || [], p: p || [], g: g || [] });
    add(PEL, [.08, .45], { s: .35 }, [[ch(.42, .42, .62, 0, .02, 0), D], [cy(.2, 1.12, 0, -.1, 0, 'z'), M], [cy(.24, .1, 0, -.1, .44, 'z'), L], [cy(.24, .1, 0, -.1, -.44, 'z'), L], [ch(.16, .5, .2, .24, -.16, 0, { t: 1.3 }), M]]);
    add(PEL, [.62, .8], { p: [-.2, .1, 0], r: [0, 0, 1.6], s: .4 }, [], [[ch(.12, .46, .34, .33, -.06, 0, { t: 1.2 }), W], [ch(.1, .3, .22, .27, .1, .34, { t: 1.2 }), B], [ch(.1, .3, .22, .27, .1, -.34, { t: 1.2 }), B]]);
    add(ABD, [.12, .55], { s: .4 }, [[cy(.2, .7, 0, 0, 0), D], ...[-.24, -.08, .08, .24].map(y => [cy(.3, .09, .02, y, 0, 'y', 10), M]), ...[-1, 1].flatMap(z => [[cy(.045, .75, .2, 0, z * .26), L], [cy(.075, .36, .2, -.16, z * .26), D]])]);
    for (const z of [-1, 1]) for (let i = 0; i < 3; i++) add(ABD, [.55 + i * .05, .73 + i * .05], { p: [-.25, 0, -z * .15], r: [z * 2.4, 0, 0], s: .5 }, [[ch(.2, .15, .2, .22, .22 - i * .2, z * (.33 - i * .03), { y: z * .35 }), i % 2 ? L : M]]);
    add(CH, [.1, .5], { s: .4 }, [[ch(.62, .95, 1.25, -.12, .12, 0, { t: 1.1 }), D], [cy(.2, 2.05, -.02, .5, 0, 'z'), M], [cy(.17, .3, .02, .72, 0), M], [ch(.5, .12, 1.0, -.06, .66, 0), M], [cy(.06, .9, -.42, .1, .3), L], [cy(.06, .9, -.42, .1, -.3), L], [cy(.13, .5, -.5, .15, 0), D]], [], [[ch(.05, .1, .34, .24, -.22, 0), W]]);
    for (const z of [-1, 1]) { add(CH, [.6, .8], { p: [-.2, -.3, -z * .3], r: [z * 1.8, 0, 0], s: .4 }, [[ch(.34, .16, .38, .05, .74, z * .42, { x: -z * .3 }), M], [ch(.4, .5, .1, .06, -.1, z * .68), D]], [[ch(.3, .1, .34, .07, .82, z * .44, { x: -z * .3 }), W]]); for (let i = 0; i < 4; i++) add(CH, [.52 + i * .045, .7 + i * .045], { p: [0, .2, -z * .3], r: [0, z * 2, z], s: .4 }, [[ch(.34, .07, .08, .1, .1 - i * .13, z * .75, { z: .25 }), i % 2 ? M : L]]); }
    // 머리: 투구, 얼굴판, 눈
    add(HEAD, [.66, .84], { p: [-.05, -.35, 0], r: [0, 2.6, 0], s: .5 }, [[ch(.34, .42, .3, 0, .22, 0), D], [ch(.12, .2, .24, .17, .1, 0, { t: 1.15 }), L], [ch(.09, .1, .15, .2, -.02, 0, { t: 1.3 }), M], [cy(.095, .46, -.02, .22, 0, 'z', 10), M], [cy(.05, .52, -.02, .22, 0, 'z', 8), G], [cy(.1, .2, -.02, -.02, 0), D]],
      [[ch(.42, .2, .36, -.02, .42, 0, { t: .8 }), W], [ch(.3, .3, .06, -.05, .24, .19), W], [ch(.3, .3, .06, -.05, .24, -.19), W], [ch(.36, .1, .07, .02, .54, 0, { z: -.15 }), W], [ch(.05, .1, .3, .19, .37, 0), W]], [[ch(.03, .045, .085, .2, .262, .068, { x: .22 }), W], [ch(.03, .045, .085, .2, .262, -.068, { x: -.22 }), W]]);
    for (const z of [-1, 1]) add(HEAD, [.8, .93], { r: [0, 0, 2.2], s: .6 }, [[ch(.07, .34, .04, -.03, .43, z * .245, { t: .4 }), L]]);
    for (const [i, z] of [[0, -1], [1, 1]]) {
      add(UA + i, [.2, .58], { s: .35 }, [[new T.SphereGeometry(.23, 12, 8), M], [cy(.12, .95, 0, -.45, 0), D], [cy(.17, .5, 0, -.42, 0, 'y', 8), M], [cy(.035, .6, .15, -.5, 0), L], [cy(.035, .6, -.15, -.5, 0), L], [cy(.17, .36, 0, -.95, 0, 'z'), L]]);
      add(UA + i, [.58, .78], { p: [0, .1, -z * .15], r: [0, 0, 2.7], s: .4 }, [], [[ch(.36, .52, .12, 0, -.4, z * .2, { t: 1.15 }), W], [ch(.12, .4, .28, .19, -.42, 0), B]]);
      add(FA + i, [.26, .62], { s: .35 }, [[ch(.3, .8, .32, 0, -.45, 0, { t: .85 }), M], [cy(.13, .9, 0, -.5, 0), D], [cy(.12, .12, 0, -.92, 0), L], ...[-.1, 0, .1].map(k => [cy(.025, .6, -.17, -.45, k), L])]);
      add(FA + i, [.62, .83], { p: [0, -.1, -z * .1], r: [z * 2.8, 0, 0], s: .4 }, [[ch(.1, .5, .24, .2, -.5, 0, { t: 1.2 }), D]], [[ch(.13, .62, .34, .2, -.4, 0, { t: 1.25 }), W]]);
      const F = []; for (let k = 0; k < 4; k++) { const q = -.135 + k * .09; F.push([ch(.07, .16, .075, .05, -.3, q, { z: .35 }), L], [ch(.06, .14, .065, .03, -.42, q, { z: -.65 }), M]); }
      add(HA + i, [.66, .84], { p: [0, .35, 0], r: [0, 0, 2.6], s: .45 }, [[cy(.1, .16, 0, 0, 0), D], [ch(.15, .24, .36, 0, -.13, 0), M], ...F, [ch(.07, .2, .08, .1, -.18, -z * .2, { z: .7 }), L]]);
      add(TH + i, [.1, .5], { s: .35 }, [[cy(.16, 1.1, 0, -.55, 0), D], [ch(.36, .62, .34, 0, -.42, 0, { t: 1.15 }), M], [cy(.045, .85, -.2, -.58, .1), L], [cy(.045, .85, -.2, -.58, -.1), L], [cy(.21, .42, 0, -1.15, 0, 'z'), L], [cy(.12, .5, 0, -1.15, 0, 'z'), D]]);
      add(TH + i, [.56, .76], { p: [-.1, -.1, 0], r: [0, 0, -2.6], s: .4 }, [], [[ch(.13, .74, .4, .22, -.45, 0, { t: 1.2 }), W], [ch(.3, .5, .1, .02, -.42, z * .22, { t: 1.2 }), B]]);
      add(SH + i, [.12, .5], { s: .35 }, [[cy(.15, 1.25, 0, -.65, 0), D], [ch(.4, .95, .42, .02, -.7, 0, { t: .8 }), M], [cy(.05, .8, -.24, -.55, .13), L], [cy(.05, .8, -.24, -.55, -.13), L]]);
      add(SH + i, [.6, .78], { p: [-.1, .2, 0], r: [0, 0, 2.6], s: .4 }, [], [[ch(.16, .34, .36, .24, .02, 0, { t: .7 }), W], [ch(.16, .85, .5, .25, -.68, 0, { t: .75 }), W], [ch(.06, .5, .16, .345, -.7, 0), B]]);
      for (const k of [-1, 1]) add(SH + i, [.7 + (k > 0) * .05, .86 + (k > 0) * .05], { p: [-.1, .1, -k * .1], r: [k * 2.2, 0, 0], s: .5 }, [[ch(.34, .5, .09, .06, -.85, k * .29, { t: .8 }), L], [ch(.2, .2, .1, .08, -.4, k * .25), D]]);
      add(FT + i, [.3, .62], { r: [0, 0, 1.4], s: .4 }, [[cy(.15, .44, 0, 0, 0, 'z'), L], [ch(.62, .2, .46, .04, -.2, 0, { t: .8 }), D], [ch(.36, .16, .2, .46, -.23, .13, { t: .7 }), M], [ch(.36, .16, .2, .46, -.23, -.13, { t: .7 }), M]]);
      add(FT + i, [.72, .9], { p: [-.2, .1, 0], r: [0, 0, 2.4], s: .5 }, [], [[ch(.44, .16, .5, .2, -.08, 0, { t: .7, z: -.22 }), W]]);
    }
    return o;
  }

  // 차 모형 자르기: 축에 수직인 평면으로 나눠 가며 조각 번호를 매긴다. 평면에 걸친 삼각형은 실제로 잘라 단면이 반듯하다
  function plan(t, hw, H) {
    const K = CARS[t], b = K.base / 2, f = K.L / 2, cab = { truck: .92, tank: .95 }[t], xa = cab || b - .52, xn = cab || Math.min(b + .22, f - .42), xm = cab ? cab - .02 : -b + .5, belt = H * .6, xd = (xa + xm) / 2;
    const lr = (a, c) => ['z', 0, a, c], N = {};
    // 이름은 아래 TARGET과 짝이 맞는다
    N.front = ['x', xn, lr('HL', 'HR'), lr('NL', 'NR')];
    N.mid = ['y', belt, ['z', -hw * .55, ['x', xd, 'EL', 'DL'], ['z', hw * .55, 'FL', ['x', xd, 'ER', 'DR']]], ['x', xd, 'RB', 'RF']];
    N.rear = ['x', -f + .38, lr('TL', 'TR'), cab ? ['x', (cab - f) / 2, lr('LL', 'LR'), lr('DL', 'DR')] : lr('LL', 'LR')];
    return cab ? ['x', xa, N.rear, lr('NL', 'NR')] : ['x', xa, ['x', xm, N.rear, N.mid], N.front];
  }
  // 조각마다 붙을 관절, 자리, 돌림, 맞출 크기(차 기준 길이, 높이, 폭), 움직이는 때, 지나가는 길의 불룩함
  const P2 = Math.PI / 2, TARGET = {
    NL: { j: CH, p: [.4, .2, -.42], r: [0, .1, -.5], f: [.72, .74, .82], w: [.3, .66], a: [.25, .1, -.55] }, HL: { j: CH, p: [-.02, .66, -1.2], r: [-.18, 0, -.12], f: [.78, .6, .72], w: [.36, .74], a: [0, .5, -.7] },
    DL: { j: CH, p: [-.72, .62, -.78], r: [.25, -.35, 2.05], f: [.95, .6, .2], w: [.2, .66], a: [-.15, .35, -.7] }, EL: { j: FA, p: [-.02, -.5, -.24], r: [0, 0, -P2], f: [.8, .44, .2], w: [.22, .62], a: [0, .1, -.55] },
    LL: { j: SH, p: [-.16, -.72, -.02], r: [0, 0, P2], f: [.98, .5, .62], w: [.13, .46], a: [-.2, 0, -.2] }, TL: { j: FT, p: [-.3, .02, 0], r: [0, 0, .25], f: [.26, .42, .6], w: [.17, .52], a: [-.15, 0, -.1] },
    RF: { j: CH, p: [-.62, .3, 0], r: [0, 0, 1.75], f: [.85, .34, .95], w: [.34, .74], a: [-.3, .7, 0] }, RB: { j: CH, p: [-.5, -.42, 0], r: [0, 0, 1.4], f: [.7, .3, .85], w: [.36, .78], a: [-.4, .3, 0] }, FL: { j: PEL, p: [-.3, .1, 0], r: [0, 0, P2], f: [.5, .16, .6], w: [.2, .56], a: [0, -.15, 0] },
  };
  for (const [a, b] of [['NL', 'NR'], ['HL', 'HR'], ['DL', 'DR'], ['EL', 'ER'], ['LL', 'LR'], ['TL', 'TR']]) { const q = TARGET[a]; TARGET[b] = { j: q.j > HEAD ? q.j + 1 : q.j, p: [q.p[0], q.p[1], -q.p[2]], r: [-q.r[0], -q.r[1], q.r[2]], f: q.f, w: q.w.map(x => x + .035), a: [q.a[0], q.a[1], -q.a[2]] }; }
  const NAMES = Object.keys(TARGET);

  function slice(g0, tree, off, lists) {                  // lists[조각] = 정점 배열
    const g = g0.index ? g0.toNonIndexed() : g0, A = ['position', 'normal', 'color', 'uv'].filter(k => g.attributes[k]).map(k => [k, g.attributes[k].array, g.attributes[k].itemSize]), n = g.attributes.position.count, ax = { x: 0, y: 1, z: 2 }, sz = A.reduce((s, a) => s + a[2], 0);
    const put = (poly, nd) => {
      if (poly.length < 3) return;
      if (typeof nd === 'string') { const o = lists[NAMES.indexOf(nd)]; for (let i = 2; i < poly.length; i++) o.push(poly[0], poly[i - 1], poly[i]); return; }
      const k = ax[nd[0]], c = nd[1], lo = [], hi = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], a = p[k] - c, b = q[k] - c; if (a <= 0) lo.push(p); if (a >= 0) hi.push(p);
        if (a * b < 0) { const u = a / (a - b), m = p.map((x, j) => x + (q[j] - x) * u); lo.push(m); hi.push(m); }
      }
      put(lo, nd[2]); put(hi, nd[3]);
    };
    for (let i = 0; i < n; i += 3) put([0, 1, 2].map(d => { const v = []; for (const [, a, s] of A) for (let j = 0; j < s; j++) v.push(a[(i + d) * s + j]); v[1] += off; return v; }), tree);
    return { A, sz };
  }

  const steel = new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .36, envMapIntensity: 1.1 }), inner = new T.MeshStandardMaterial({ color: '#23272d', metalness: .5, roughness: .55, side: T.BackSide }), glow = new T.MeshBasicMaterial({ color: '#59d4ff', fog: false });
  let kit;

  function make(car, type) {
    const K = CARS[type], hw = K.W / 2, box = new T.Box3(); for (const m of car.hull.children) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
    const H = Math.min(box.max.y, 2.6), S = Math.max(.82, Math.min(1.3, Math.cbrt(K.L * K.W * H / 13))), tree = plan(type, hw, H), off = car.hull.position.y; kit = kit || mech();
    const grp = new T.Group(), nP = NAMES.length, bones = [], N = nP + kit.length; for (let i = 0; i < N; i++) { const b = new T.Bone(); b.matrixAutoUpdate = false; bones.push(b); }
    const skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4())), bb = NAMES.map(() => new T.Box3()), own = [];
    const mesh = (g, m, cast) => { const s = new T.SkinnedMesh(g, m); s.bindMode = 'detached'; s.bind(skel, new T.Matrix4()); s.frustumCulled = false; s.castShadow = cast; grp.add(s); own.push(g); return s; };
    const skin = (g, idx) => { const I = new Uint16Array(idx.length * 4), w = new Float32Array(idx.length * 4); idx.forEach((b, i) => { I[i * 4] = b; w[i * 4] = 1; }); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); return g; };
    // 차 조각
    const v = V();
    for (const m of car.hull.children) {
      const lists = NAMES.map(() => []), { A, sz } = slice(m.geometry, tree, off, lists), n = lists.reduce((s, l) => s + l.length, 0); if (!n) continue;
      const out = A.map(a => new Float32Array(n * a[2])), idx = []; let i = 0;
      lists.forEach((l, b) => { for (const p of l) { let k = 0; A.forEach((a, q) => { for (let j = 0; j < a[2]; j++) out[q][i * a[2] + j] = p[k++]; }); if (Math.abs(p[2]) < hw * 1.05) bb[b].expandByPoint(v.set(p[0], p[1], p[2])); idx.push(b); i++; } });
      const g = new T.BufferGeometry(); A.forEach((a, q) => g.setAttribute(a[0], new T.BufferAttribute(out[q], a[2]))); skin(g, idx); mesh(g, m.material, m.castShadow); if (n > 400) { const s = mesh(g, inner, false); s.renderOrder = -1; }
    }
    // 기계
    for (const [k, mat] of [['s', steel], ['p', car.hull.children[0].material], ['g', glow]]) {
      const parts = [], idx = []; kit.forEach((e, i) => e[k].forEach(([g, c]) => { const q = g.index ? g.toNonIndexed() : g; parts.push([q, c]); for (let n = 0; n < q.attributes.position.count; n++) idx.push(nP + i); })); const g = merge(parts); mesh(skin(g, idx), mat, k !== 'g');
    }
    const med = a => a.slice().sort((x, y) => x - y)[1], one = V(1, 1, 1);
    const piece = NAMES.map((n, i) => {
      if (bb[i].isEmpty()) return null; const t = TARGET[n], c = bb[i].getCenter(V()), d = bb[i].getSize(V()), r = t.f.map((f, k) => f * S / Math.max(.05, d.getComponent(k))), u = med(r), s = r.map(x => Math.min(1.1, Math.max(u * .7, Math.min(u * 1.35, x))));
      return { t, c, s: V(...s), q: Q(...t.r), pop: V(c.x * .35, c.y - H * .45, c.z * 1.6).normalize().multiplyScalar(.09), inv: new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z) };
    });
    // 바퀴: 앞은 어깨 뒤, 뒤는 종아리 바깥
    const wh = car.wheels.filter(w => w.parent === car.root).map((w, i) => { const z = Math.sign(w.position.z), r = w.userData.r, k = Math.min(1, .36 * S / r), side = z < 0 ? 0 : 1; return { w, c: w.position.clone(), s: V(k, k, k), t: i < 2 ? { j: CH, p: [-.52, .78, z * 1.02], w: [.34, .76], a: [-.2, .5, z * .9] } : i < 4 ? { j: SH + side, p: [-.16, -.86, z * .38], w: [.13, .46], a: [-.15, 0, z * .3] } : { j: TH + side, p: [-.1, -.5, z * .34], w: [.2, .6], a: [-.3, .1, z * .5] }, q: Q(0, i < 2 ? z * .5 : 0, 0), pop: V(0, 0, z * .15) }; });

    const J = Array.from({ length: NJ }, () => ({ p: V(), q: new T.Quaternion() })), kq = kit.map(e => ({ r: Q(...(e.f.r || [0, 0, 0])), p: V(...(e.f.p || [0, 0, 0])) })), ID = new T.Quaternion();
    const a = V(), b = V(), c = V(), q = new T.Quaternion(), q2 = new T.Quaternion(), m = new T.Matrix4(), m2 = new T.Matrix4(), X = V(), Y = V(), Zz = V(), sc = V(), rearX = -K.base / 2, CP = V(), CQ = new T.Quaternion(), UP = V(0, 1, 0);
    const child = (j, o, x, y, z, r) => { J[j].p.set(x, y, z).applyQuaternion(J[o].q).add(J[o].p); J[j].q.copy(J[o].q).multiply(r); };
    const limb = (j, from, dir, fwd) => { Y.copy(dir).negate(); X.copy(fwd).addScaledVector(Y, -fwd.dot(Y)).normalize(); Zz.crossVectors(X, Y); m.makeBasis(X, Y, Zz); J[j].p.copy(from); J[j].q.setFromRotationMatrix(m); };
    const foot = p => { p = (p / (2 * Math.PI)) % 1; if (p < 0) p += 1; return p < .5 ? [1 - 4 * p, 0] : [-Math.cos((p - .5) * 2 * Math.PI), Math.sin((p - .5) * 2 * Math.PI)]; };   // 디딘 발은 일정한 속도로 뒤로, 든 발은 앞으로

    // t: 변신 정도, g: { ph 걸음 위상, A 보폭, step 제자리걸음, time, lean, yaw }
    function pose(t, g) {
      const e = (.36 + .64 * win(t, .1, .74)) * S, live = win(t, .84, 1), A = g.A * live, lift = Math.max(g.step, Math.min(1, g.A * 2)) * live, br = Math.sin(g.time * 1.7) * live, f = [foot(g.ph), foot(g.ph + Math.PI)];
      const lean = kf(t, [[0, -1.25], [.14, -1.32], [.5, -.62], [.7, .14], [.86, -.3], [1, 0]]) - g.lean * live, bob = -Math.abs(Math.sin(g.ph)) * .07 * lift;
      const py = kf(t, [[0, .5], [.09, .42], [.4, 1.3], [.58, 1.95], [.72, 2.45], [.84, 2.18], [1, 2.66]]) * S + (bob - A * .12 + br * .012) * S, px = kf(t, [[0, -.5], [.4, -.45], [.75, 0]]) + 0;
      const sway = Math.sin(g.ph) * lift * .06; J[PEL].p.set(px, py, -sway * S); J[PEL].q.copy(Q(sway * .5, -Math.cos(g.ph) * A * .14, lean * .45));
      child(ABD, PEL, 0, .52 * e, 0, Q(0, 0, lean * .3)); child(CH, ABD, 0, .55 * e, 0, Q(-sway * .4, Math.cos(g.ph) * A * .26 + g.yaw * .2 * live, lean * .25 + br * .012));
      child(HEAD, CH, .04 * S, (.35 + .47 * win(t, .66, .84)) * S, 0, Q(0, g.yaw * .5 * live + (1 - live) * Math.sin(t * 9) * .2 + Math.sin(g.time * .45) * .16 * live * (1 - lift), -lean * .7 - .04));
      for (const [i, z] of [[0, -1], [1, 1]]) {
        const sw = (i ? 1 : -1) * Math.cos(g.ph) * A * .55, wd = win(t, .2, .56);
        child(UA + i, CH, -.02 * S, .5 * S * (.4 + .6 * wd), z * (.35 + .77 * wd) * S, Q(-z * (kf(t, [[0, 0], [.3, .2], [.55, 1.05], [.78, .5], [1, .2]]) + br * .012), z * kf(t, [[0, 0], [.55, .5], [1, .12]]), kf(t, [[0, .6], [.4, .9], [.62, .3], [.84, .75], [1, .02]]) - sw));
        child(FA + i, UA + i, 0, -.95 * e, 0, Q(0, -z * .25 * live, kf(t, [[0, 2.5], [.45, 2.1], [.7, .5], [.86, 1.15], [1, .42]]) + Math.max(0, -sw) * .5 + A * .35));
        child(HA + i, FA + i, 0, -.98 * e, 0, Q(0, -z * P2 * .75, .1));
        // 다리: 발 자리를 먼저 정하고 무릎을 구한다. 뒷바퀴 자리에서 한 발씩 떼어 몸 아래로 옮긴다
        const st = win(t, .3 + i * .16, .5 + i * .16), [fx, fy] = f[i], l1 = 1.15 * e, l2 = 1.3 * e; a.set(0, -.1 * e, z * (.3 + .2 * win(t, .1, .5)) * S).applyQuaternion(J[PEL].q).add(J[PEL].p);
        b.set((rearX + .1) * (1 - st) + (z < 0 ? .1 : -.1) * S * st * live * (1 - lift) + fx * A * S, (.32 + Math.sin(st * Math.PI) * .42 + fy * (.12 + g.A * .28) * lift) * S, z * (.5 + .12 * st) * S);
        c.copy(b).sub(a); let d = c.length(); const mx = (l1 + l2) * .997; c.divideScalar(d); if (d > mx) { d = mx; b.copy(a).addScaledVector(c, d); }
        const k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))); X.set(1, 0, z * .12); const F = X.clone().addScaledVector(c, -X.dot(c)).normalize(), dir = c.clone().multiplyScalar(Math.cos(k)).addScaledVector(F, Math.sin(k)), kn = a.clone().addScaledVector(dir, l1);
        limb(TH + i, a, dir, F.clone().multiplyScalar(Math.cos(k)).addScaledVector(c, -Math.sin(k))); const s2 = b.clone().sub(kn).normalize(), side = V().crossVectors(F, c.clone().negate()); limb(SH + i, kn, s2, V().crossVectors(s2, side).negate());
        J[FT + i].p.copy(b); J[FT + i].q.copy(Q(0, -z * .12, fx < 0 && fy > 0 ? -fy * .5 * lift : fy * .25 * lift));
      }
      // 아직 떨어지지 않은 판은 차체 틀에 붙어 함께 들린다
      CQ.copy(Q(0, 0, kf(t, [[0, 0], [.07, -.02], [.45, .42], [.8, .9]]))); CP.set(rearX, .3, 0); const cyv = kf(t, [[0, 0], [.06, -.07], [.5, 1.05 * S], [.8, 1.7 * S]]), pop = win(t, .015, .09);
      const place = (o, tt, c0, s1, q1, n, bone) => {
        const w0 = tt.w[0], u = snap(t, w0, tt.w[1]), j = J[tt.j]; a.copy(c0).sub(CP).applyQuaternion(CQ).add(CP); a.y += cyv; if (o.pop) a.addScaledVector(o.pop, pop * (1 - cl(u)));
        b.set(...tt.p).multiplyScalar(S).applyQuaternion(j.q).add(j.p); a.lerp(b, u); const ar = Math.sin(Math.PI * cl(u)) * S * .75; a.x += tt.a[0] * ar; a.y += tt.a[1] * ar; a.z += tt.a[2] * ar;
        q2.copy(j.q).multiply(q1); q.copy(CQ).slerp(q2, u); sc.copy(one).lerp(s1, u);
      };
      piece.forEach((o, i) => { if (!o) return; place(o, o.t, o.c, o.s, o.q); bones[i].matrixWorld.compose(a, q, sc).multiply(o.inv); });
      for (const o of wh) { place(o, o.t, o.c, o.s, o.q); o.w.position.copy(a); o.w.quaternion.copy(q); o.w.scale.copy(sc); }
      kit.forEach((k, i) => { const u = snap(t, k.w[0], k.w[1]), j = J[k.j], s = (k.f.s + (1 - k.f.s) * u) * S * (k.j === HEAD ? 1.16 : 1); a.copy(kq[i].p).multiplyScalar((1 - u) * S).applyQuaternion(j.q).add(j.p); q.copy(kq[i].r).slerp(ID, u); q2.copy(j.q).multiply(q); if (u <= 0 && k.w[0] > .4 || t < .04) s0(i); else bones[nP + i].matrixWorld.compose(a, q2, sc.set(s, s, s)); });
    }
    const s0 = i => bones[nP + i].matrixWorld.makeScale(1e-4, 1e-4, 1e-4).setPosition(0, .5, 0);
    grp.visible = false; car.root.add(grp);
    const hide = car.root.children.filter(o => o !== grp && !car.wheels.includes(o) && o !== car.trailer);
    return {
      S, tall: 5.25 * S, grp, foot,
      set(t, g) {                                          // 0이면 원래 차 모형으로 되돌린다
        const on = t > 0; if (grp.visible && !on) for (const o of wh) { o.w.position.copy(o.c); o.w.quaternion.identity(); o.w.scale.set(1, 1, 1); } grp.visible = on; for (const o of hide) if (o === car.hull || on) o.visible = !on; if (!on) for (const o of hide) if (o.material && o.material.blending === T.AdditiveBlending && o.position.y === 0 && !o.userData.jet) o.visible = true;
        if (car.trailer) { const k = 1 - win(t, .02, .34); car.trailer.visible = k > .01; car.trailer.scale.set(Math.max(.01, k), Math.max(.01, k), Math.max(.01, k)); } if (on) pose(t, g);
      },
      free() { own.forEach(g => g.dispose()); skel.dispose(); }, info: { J, bones }
    };
  }
  window.ROBOT = { make };
})();
