// 거리의 사람들. 남녀노소 열한 가지 몸을 직접 빚고, 걷는 동작은 그래픽 칩(셰이더)에서 계산해 여러 명이 걸어도 가볍다.
(function () {
  const T = THREE, C = c => new T.Color(c).convertSRGBToLinear(), TAU = Math.PI * 2, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const DUSK = new T.Color(.35, .36, .4), SKIN = '#d8a585', LIP = '#b4705f', FLESH = { '#d8a585': '#ffffff', '#c8957a': '#ece4dc', '#cf9a7a': '#f4eeea', '#d19c7c': '#f7f1ec', '#cb9474': '#efe8e2', '#b4705f': '#d3a79a' };   // 살색 부분은 사람마다 다른 피부색을 곱한다
  // slot: 0 정해진 색, 1 머리, 2 윗옷, 3 아래옷. limb: 0 몸, 1/2 왼/오른 다리, 3/4 왼/오른 팔, 5 치마
  let LOW = false;   // 멀리 있는 사람은 면을 줄인다
  const few = (n, k, m) => LOW ? Math.max(m, Math.round(n * k)) : n;
  function maker() {
    const P = [], N = [], K = [], S = [], I = [];
    const put = (g, c, slot = 0, limb = 0) => {
      if (!g) return; if (!slot && FLESH[c]) { slot = 4; c = FLESH[c]; }
      const o = P.length / 3, p = g.attributes.position, n = g.attributes.normal, k = C(c), v = g.userData.shade; for (let i = 0; i < p.count; i++) { const s = v ? v[i] : 1; P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(k.r * s, k.g * s, k.b * s); S.push(slot, limb); }
      for (const i of g.index ? g.index.array : [...Array(p.count).keys()]) I.push(o + i);
    };
    return { put, geo: () => { const g = new T.BufferGeometry(); for (const [n, a, z] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['part', S, 2]]) g.setAttribute(n, new T.Float32BufferAttribute(a, z)); g.setIndex(I); return g; } };
  }
  // 격자 면: f(u, v) → [x, y, z]
  function skin(f, nu, nv, shade, raw) {
    if (!raw) { nu = few(nu, .4, 2); nv = few(nv, .5, 1); }
    const p = [], ix = [], sh = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); sh.push(shade ? shade(i / nu, j / nv) : 1); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.userData.shade = sh;
    const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; if (Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2], p[a * 3 + 1] - p[b * 3 + 1]) < 1e-4) { const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } } return g;
  }
  // 단면을 쌓은 몸통. rows: [높이, 앞뒤 중심, 좌우 중심, 앞뒤 반지름, 좌우 반지름], 위에서 아래로
  const lerpRow = (R, v) => { const t = v * (R.length - 1), i = Math.min(R.length - 2, Math.floor(t)), f = t - i, a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
  const loft = (R, nu = 12, nv = (R.length - 1) * 2, e = 1, shade) => { nu = few(nu, .42, 5); nv = few(nv, .4, 2); const cap = r => [r[0], r[1], r[2], .001, .001], Q = [cap(R[0]), ...Array.from({ length: nv + 1 }, (_, i) => lerpRow(R, i / nv)), cap(R[R.length - 1])]; return skin((u, v) => { const r = Q[Math.round(v * (nv + 2))], a = -u * TAU, c = Math.cos(a), s = Math.sin(a), w = q => Math.sign(q) * Math.pow(Math.abs(q), e); return [r[1] + w(c) * Math.max(.001, r[3]), r[0], r[2] + w(s) * Math.max(.001, r[4])]; }, nu, nv + 2, shade, true); };
  const ball = (x, y, z, a, b, c, w = 10, h = 8) => LOW ? null : new T.SphereGeometry(1, w, h).scale(a, b, c).translate(x, y, z), bx = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);

  // 키 1.74m 어른을 기준으로 만들고 종류마다 줄이거나 바꾼다. x가 앞, z가 오른쪽
  function figure(o) {
    const m = maker(), w = o.wide || 1, f = o.fem ? 1 : 0, belly = o.belly || 0, hs = o.head || 1, st = o.stoop || 0, lean = y => st * Math.pow(Math.max(0, y - 1) / .5, 1.5) * .22;
    const bend = R => R.map(([y, x, z, a, b]) => [y - st * .05 * Math.max(0, y - 1) * 2, x + lean(y), z, a, b]), hem = o.hem || (f ? .93 : .88);
    // 몸통. 옷 주름은 살짝 어두운 띠로
    const crease = (u, v) => .9 + .1 * Math.cos(u * TAU * 3 + v * 9) - (v > .9 ? .12 : 0);
    const chest = f ? .11 : .118, torso = bend([[1.475, -.01, 0, .062, .075], [1.45, -.014, 0, .078, .12 * w], [1.41, -.012, 0, .096, .168 * w * (f ? .92 : 1)], [1.3, .004 + f * .012, 0, chest + f * .02, .176 * w * (f ? .9 : 1)], [1.18, .002, 0, .1 + belly * .5, (f ? .138 : .158) * w], [1.06, .004 + belly * .3, 0, .094 + belly, (f ? .125 : .15) * w], [.97, 0, 0, .108 + belly * .7, (f ? .165 : .165) * w], [hem, 0, 0, .118 + (o.coat ? .02 : 0), (f ? .178 : .172) * w + (o.coat ? .015 : 0)]]);
    m.put(loft(torso, 18, 16, .92, crease), o.topMul || '#fff', 2);
    m.put(loft(bend([[1.0, 0, 0, .1, .15 * w], [.9, 0, 0, .112, .165 * w], [.84, 0, 0, .092, .14 * w], [.78, 0, 0, .04, .07 * w]]), 14, 6), '#ddd', 3);
    if (o.open) { m.put(skin((u, v) => { const y = 1.44 - .5 * v, r = lerpRow(torso, Math.min(.999, v * .72)), a = (.5 - u) * (.5 + v * .35); return [r[1] + r[3] * Math.cos(a) + .007, r[0], r[4] * Math.sin(a) * 1.02]; }, 6, 8), o.open); if (o.tie) m.put(skin((u, v) => { const r = lerpRow(torso, Math.min(.999, .02 + v * .55)), a = (.5 - u) * (.12 + v * .12); return [r[1] + r[3] * Math.cos(a) + .014, r[0], r[4] * Math.sin(a)]; }, 2, 7), o.tie); }
    if (o.belt) m.put(loft(bend([[1.0, 0, 0, .112 + belly * .7, .158 * w], [.965, 0, 0, .114 + belly * .7, .162 * w]]), 16, 1), o.belt);
    // 다리와 신발
    const sk = o.skirt, wd = o.pants || 1;
    for (const s of [-1, 1]) {
      const z = s * .088 * (f ? .95 : 1), leg = [[.93, 0, z, .092, .09], [.78, .004, z, .086 * wd, .082 * wd], [.62, .006, z, .07 * wd, .066 * wd], [.49, .008, z, .058 * wd, .056 * wd], [.36, -.006, z, .06 * wd, .056 * wd], [.22, -.004, z, .05 * wd, .048 * wd], [.085, 0, z, .046 * wd, .045 * wd]], bare = leg.map(([y, x, q, a, b]) => [y, x, q, a / wd * (y < .3 ? .78 : .88), b / wd * (y < .3 ? .78 : .88)]);
      if (sk) { m.put(loft(bare, 10, 12), o.tights || SKIN, 0, s < 0 ? 1 : 2); if (o.sock) m.put(loft([[.3, -.006, z, .047, .046], [.2, -.004, z, .044, .043], [.09, 0, z, .042, .041]], 10, 4), o.sock, 0, s < 0 ? 1 : 2); }
      else if (o.shorts) { m.put(loft(bare, 10, 12), SKIN, 0, s < 0 ? 1 : 2); m.put(loft([[.93, 0, z, .096, .092], [.72, .004, z, .098, .09], [.55, .006, z, .092, .084]], 12, 6), '#fff', 3, s < 0 ? 1 : 2); if (o.sock) m.put(loft([[.26, -.006, z, .049, .048], [.09, 0, z, .044, .043]], 10, 3), o.sock, 0, s < 0 ? 1 : 2); }
      else m.put(loft(leg, 12, 14, .95, (u, v) => .88 + .12 * Math.cos(v * 26 + u * 4) * ss(.35, .6, v)), '#fff', 3, s < 0 ? 1 : 2);
      const sh = o.shoe || '#26231f', sole = o.sole || '#efece6', shoe = (y0, y1, g) => skin((u, v) => { const a = u * TAU, x = Math.cos(a), t = 1 - Math.pow(v, 3) * .55, b = .105 * t * (x > 0 ? 1.62 : .78), top = y1 - (x > 0 ? .035 * x : 0); return [.012 + x * (b + g), y0 + (top - y0) * v, z * 1.06 + Math.sin(a) * (.044 * t + g) * (1 + .15 * x)]; }, 14, 5);
      m.put(shoe(.018, .095, 0), sh, 0, s < 0 ? 1 : 2); m.put(skin((u, v) => { const a = u * TAU, x = Math.cos(a), q = v < 1 ? 1 : 0; return [.012 + x * .11 * (x > 0 ? 1.62 : .78) * (q || .001), v < 1 ? .002 + .026 * v * 1.99 : .028, z * 1.06 + Math.sin(a) * .048 * (q || .001)]; }, 14, 2), sole, 0, s < 0 ? 1 : 2);
    }
    if (sk) m.put(skin((u, v) => { const a = -u * TAU, y = 1.02 - v * (1.02 - sk), k = .1 + (.05 + (o.flare || .04)) * v, q = 1 + .04 * v * Math.cos(a * 9); return [Math.cos(a) * k * q * 1.05, y, Math.sin(a) * (k + .062) * q]; }, 36, 6, (u, v) => .88 + .12 * Math.cos(u * TAU * 9)), '#fff', 3, 5);
    // 팔: 소매가 짧으면 아래는 살
    for (const s of [-1, 1]) {
      const L = s < 0 ? 3 : 4, X = lean(1.4), Z = s * (.178 * w * (f ? .95 : 1) + .012), y0 = 1.425 - st * .04, arm = [[-.004, -.012, -.022, .03, .03], [.035, -.012, -.004, .05, .046], [.085, -.011, .006, .053, .049], [.16, -.008, .02, .05, .048], [.29, 0, .03, .043, .042], [.4, .008, .032, .041, .039], [.52, .014, .034, .032, .031]].map(([d, x, z, a, b]) => [y0 - d, x + X, Z + s * z, a * (f ? .88 : 1), b * (f ? .88 : 1)]);
      if (o.short) { m.put(loft(arm.map(r => [r[0], r[1], r[2], r[3] * .88, r[4] * .88]), 9, 9), SKIN, 0, L); m.put(loft([...arm.slice(0, 3), [y0 - .2, X - .004, Z + s * .022, .06, .058]].map((r, i) => [r[0], r[1], r[2], r[3] * 1.04, r[4] * 1.04]), 11, 5), '#fff', 2, L); }
      else m.put(loft(arm.map(r => [r[0], r[1], r[2], r[3] * (o.coat ? 1.12 : 1.05), r[4] * (o.coat ? 1.12 : 1.05)]), 11, 11, 1, (u, v) => .9 + .1 * Math.cos(v * 20 + u * 6)), o.sleeve || o.topMul || '#fff', o.sleeve ? 0 : 2, L);
      const hx = X + .02, hz = Z + s * .036, hy = y0 - .5; m.put(loft([[hy, hx - .004, hz, .026, .022], [hy - .045, hx + .004, hz, .037, .019], [hy - .1, hx + .012, hz - s * .004, .034, .017], [hy - .155, hx + .016, hz - s * .012, .018, .012]], 9, 6), SKIN, 0, L); m.put(ball(hx + .04, hy - .065, hz - s * .01, .011, .034, .011, 6, 5), SKIN, 0, L);
      if (s > 0 && o.phone) m.put(bx(.012, .145, .072, hx + .03, hy - .1, hz - .032), '#15181c', 0, L);
      if (s > 0 && o.cane) { m.put(new T.CylinderGeometry(.011, .009, .8, 7).translate(hx + .02, hy - .5, hz), '#6a4526', 0, L); m.put(new T.TorusGeometry(.036, .011, 5, 10, Math.PI).translate(hx + .054, hy - .1, hz), '#6a4526', 0, L); }
      if (s < 0 && o.bag) { m.put(bx(.24, .25, .1, hx + .02, hy - .3, hz), o.bag, 0, L); m.put(new T.TorusGeometry(.065, .007, 4, 10, Math.PI).translate(hx + .02, hy - .175, hz), o.bag, 0, L); }
    }
    // 머리: 목, 얼굴, 코, 눈, 귀
    const hx = lean(1.52) + .012, hy = 1.5 - st * .055, A = (x, y, z) => [hx + x * hs, hy + y * hs, z * hs], row = (y, x, a, b) => [hy + y * hs, hx + x * hs, 0, a * hs, b * hs];
    m.put(loft([[hy + .07, hx - .02, 0, .05, .048], [hy - .02, hx - .03, 0, .052, .052], [hy - .08, hx - .036, 0, .06, .068]], 11, 4), '#c8957a');
    const face = [row(.248, -.012, .03, .03), row(.236, -.01, .062, .054), row(.2, -.005, .088, .071), row(.15, 0, .097, .077), row(.1, .003, .095, .074), row(.055, .012, .082, .063), row(.02, .024, .056, .045), row(.004, .03, .03, .026)];
    m.put(loft(face, 16, 16, 1, (u, v) => { const a = Math.cos(u * TAU); return 1 - (a > .3 && v > .44 && v < .56 ? .06 : 0) - (v > .9 ? .12 : 0); }), SKIN);
    m.put(new T.ConeGeometry(.017 * hs, .05 * hs, 7).rotateZ(-.32).translate(...A(.103, .108, 0)), '#cf9a7a'); m.put(ball(...A(.107, .092, 0), .014 * hs, .012 * hs, .017 * hs, 7, 5), '#d19c7c');
    for (const s of [-1, 1]) { m.put(ball(...A(.0885, .133, s * .031), .008 * hs, .0085 * hs, .015 * hs, 8, 6), '#f2efea'); m.put(ball(...A(.0945, .1325, s * .031), .0045 * hs, .0075 * hs, .0075 * hs, 7, 5), '#1b1512'); m.put(bx(.01 * hs, .006 * hs, .032 * hs, ...A(.093, .1545, s * .032)), o.old ? '#8d8883' : '#3a2c24'); m.put(ball(...A(-.004, .115, s * .077), .018 * hs, .029 * hs, .009 * hs, 7, 6), '#cb9474'); }
    m.put(ball(...A(.0925, .058, 0), .006 * hs, .0055 * hs, .024 * hs, 8, 5), LIP);
    if (o.glasses) for (const s of [-1, 1]) { m.put(new T.TorusGeometry(.019 * hs, .0024, 5, 14).rotateY(Math.PI / 2).translate(...A(.104, .132, s * .031)), '#1d1d20'); m.put(bx(.1 * hs, .004, .003, ...A(.055, .136, s * .076)), '#1d1d20'); }
    // 머리카락: 방향마다 내려오는 길이가 다르다
    const hair = o.hair || 'short', back = { short: .055, bob: .0, long: -.2, perm: .035, pony: .06, bald: .06, boy: .06, crop: .075, curl: -.1, bun: .07, two: .1 }[hair], puff = (o.cap || o.beanie ? .3 : 1) * { short: .012, bob: .02, long: .017, perm: .034, pony: .011, bald: .006, boy: .017, crop: .004, curl: .036, bun: .011, two: .022 }[hair], front = hair === 'bald' ? .245 : hair === 'bob' || hair === 'boy' ? .163 : hair === 'crop' ? .205 : hair === 'two' ? .172 : .19, side = hair === 'long' || hair === 'bob' || hair === 'curl' ? back + .015 : hair === 'two' ? .16 : .115;
    m.put(skin((u, v) => { const a = (.5 - u) * TAU, c = Math.cos(a), low = c > .55 ? front : c > -.1 ? side + (front - side) * ss(.32, .55, c) : back + (side - back) * ss(-.55, -.1, c), y = .262 + puff * .6 + (low - .262 - puff * .6) * v; const k = v < .02 ? .02 : 1, q = y > .15 ? Math.sqrt(Math.max(0, 1 - Math.pow((y - .15) / (.113 + puff * .62), 2))) : 1; let rx = .1 * q, rz = .08 * q; const e = 1 + (hair === 'perm' || hair === 'curl' ? .09 * Math.sin(a * 9) * Math.sin(v * 17) : .015 * Math.sin(a * 23)); rx = (rx + puff * q) * k * e; rz = (rz + puff * q) * k * e; if (y < .075) { rx = .1 + puff; rz = .078 + puff; } return A(-.004 + c * rx - (y < .06 ? .012 : 0), y, Math.sin(a) * rz); }, 40, 12, (u, v) => .82 + .18 * Math.sin(u * 90) * Math.sin(u * 37)), '#fff', 1);
    if (hair === 'pony') { m.put(loft([[hy + .2 * hs, hx - .11 * hs, 0, .022, .024], [hy + .14 * hs, hx - .15 * hs, 0, .036, .034], [hy + .02 * hs, hx - .15 * hs, 0, .03, .028], [hy - .09 * hs, hx - .13 * hs, 0, .01, .01]], 9, 7), '#eee', 1); m.put(ball(...A(-.112, .195, 0), .016, .02, .022, 7, 5), o.band || '#d2456a'); }
    if (hair === 'bun') { m.put(ball(...A(-.1, .235, 0), .045, .045, .048, 10, 8), '#f4f4f4', 1); }
    if (hair === 'two') m.put(loft([[hy + .15 * hs, hx - .012 * hs, 0, .1 * hs, .0805 * hs], [hy + .08 * hs, hx - .03 * hs, 0, .082 * hs, .0785 * hs]], 14, 3), '#777', 1);
    if (o.beanie) m.put(skin((u, v) => { const a = -u * TAU, q = Math.sqrt(1 - Math.pow(1 - v, 2.4)), k = v > .74 ? 1.05 : 1; return A(-.008 + Math.cos(a) * .117 * q * k, .165 + .13 * (1 - v), Math.sin(a) * .099 * q * k); }, 20, 9, (u, v) => .86 + .14 * Math.sin(u * TAU * 22)), o.beanie);
    if (o.phones) { m.put(new T.TorusGeometry(.106 * hs, .009, 6, 16, Math.PI).rotateY(Math.PI / 2).translate(...A(-.005, .155, 0)), o.phones); for (const s of [-1, 1]) m.put(ball(...A(-.004, .118, s * .096), .036, .042, .018, 10, 6), o.phones); }
    if (o.beard) m.put(skin((u, v) => { const r = lerpRow(face, .56 + v * .4), a = (.5 - u) * (1.9 - v * .5); return [r[1] + (r[3] + .003) * Math.cos(a), r[0], (r[4] + .003) * Math.sin(a)]; }, 10, 5), o.beard);
    if (o.cap) { m.put(skin((u, v) => { const a = -u * TAU, q = Math.cos(v * 1.5); return A(-.004 + Math.cos(a) * .116 * Math.sqrt(1 - q * q * 0 - Math.pow(1 - v, 2.6)), .185 + .095 * (1 - v), Math.sin(a) * .096 * Math.sqrt(1 - Math.pow(1 - v, 2.6))); }, 18, 7), o.cap); if (o.brim) m.put(skin((u, v) => { const a = -u * TAU, r = .1 + .062 * v; /*위*/ return A(-.004 + Math.cos(a) * (r + .016), .19 - .022 * v, Math.sin(a) * r); }, 20, 1), o.cap), m.put(skin((u, v) => { const a = u * TAU, r = .1 + .062 * v; return A(-.004 + Math.cos(a) * (r + .016), .188 - .022 * v, Math.sin(a) * r); }, 20, 1), '#777'); else m.put(skin((u, v) => { const a = (.5 - u) * 1.9 + 0, r = .1 + .085 * v; return A(-.012 + Math.cos(a) * (r + .01), .193 - .02 * v, Math.sin(a) * r * .95); }, 10, 2), o.cap), m.put(skin((u, v) => { const a = (u - .5) * 1.9, r = .1 + .085 * v; return A(-.012 + Math.cos(a) * (r + .01), .191 - .02 * v, Math.sin(a) * r * .95); }, 10, 2), '#444'); }
    if (o.pack) { const c = o.pack; m.put(loft([[1.44, -.17, 0, .04, .09], [1.41, -.185, 0, .075, .135], [1.25, -.195, 0, .09, .15], [1.05, -.19, 0, .085, .145], [1.0, -.18, 0, .05, .11]], 14, 8, .6), c); m.put(loft([[1.2, -.275, 0, .02, .09], [1.17, -.28, 0, .035, .105], [1.06, -.27, 0, .03, .1]], 12, 4, .6), '#' + new T.Color(c).multiplyScalar(.75).getHexString()); for (const s of [-1, 1]) m.put(skin((u, v) => { const t = Math.min(1, v * 1.7) * Math.PI, f = Math.max(0, v - .59) / .41, q = (u - .5) * .04 * s; return [-.012 - Math.cos(t) * (.098 + f * .03), 1.385 + Math.sin(t) * .085 - f * .25, s * (.088 + f * .012) + q]; }, 1, 14), c); }
    if (o.scarf) m.put(loft([[hy + .02, hx - .02, 0, .075, .078], [hy - .02, hx - .02, 0, .095, .1], [hy - .06, hx - .02, 0, .085, .1]], 14, 5), o.scarf);
    if (o.buttons) for (let i = 0; i < 4; i++) { const r = lerpRow(torso, .3 + i * .16); m.put(ball(r[1] + r[3] + .001, r[0], 0, .005, .009, .009, 6, 4), o.buttons); }
    if (o.vest) m.put(loft(torso.slice(2, 7).map(r => [r[0], r[1], r[2], r[3] + .012, r[4] + .008]), 18, 10, .92, (u, v) => .82 + .18 * Math.abs(Math.sin(v * 22))), o.vest);
    return m.geo();
  }
  const TOPS = { suit: ['#262b36', '#3b3f46', '#1f2f4a', '#4b443d'], shirt: ['#e9ecef', '#7fa6c9', '#c8553d', '#4c6b52', '#2f3742', '#d9b25b', '#8d8f94'], coat: ['#b99b77', '#5c6a7d', '#7a2f35', '#e6ddcf', '#31353d', '#8a6f5a'], bright: ['#e2574c', '#f0b83c', '#4aa3d8', '#7cbf5a', '#ea8fb0', '#8c6cc9'], old: ['#6d5a4a', '#5e6b58', '#7b7f86', '#8a4b52', '#4b5667'], school: ['#22304d', '#3a3d45', '#4c2f36'] };
  const BOT = { suit: null, pants: ['#2b3446', '#1f2125', '#5b6470', '#8a7a62', '#3d4f6e'], skirt: ['#27303f', '#8a3b46', '#c9b79a', '#4a5b52', '#2b2b30'], old: ['#4d4a45', '#6b6258', '#383d47'] };
  const DARK = ['#17130f', '#1f1814', '#2b1f18', '#3a281c'], GREY = ['#b9b7b3', '#d8d6d2', '#8f8d8a', '#6f6c69'], TINT = ['#17130f', '#2b1f18', '#5a3a24', '#7d5230', '#a87a48', '#6b2f22', '#8d8478', '#3c3340'];
  const TONE = ['#f3d3bd', '#ecc6aa', '#e2b595', '#d8a585', '#d8a585', '#cb9672', '#b98260', '#8a5a3e'];
  // s 키 배율, v 걷는 속도(m/s)
  const KINDS = {
    suit: { n: '회사원', s: 1, v: 1.45, top: TOPS.suit, bot: null, hair: DARK, o: { open: '#eef0f2', tie: '#7a2030', shoe: '#17130f', sole: '#2a2522', hem: .85, coat: 1 } },
    man: { n: '청년', s: 1.01, v: 1.35, top: TOPS.shirt, bot: BOT.pants, hair: TINT, o: { short: 1, pack: '#2d3138', shoe: '#e8e8e6', belt: '#2a211a' } },
    phone: { n: '전화 보는 청년', s: .99, v: 1.05, top: ['#4a4f57', '#7a8b6f', '#30384a', '#a7a9ac'], bot: BOT.pants, hair: DARK, hold: 1, o: { phone: 1, cap: '#23262c', coat: 1, shoe: '#d9d5cd' } },
    lady: { n: '긴 머리 여성', s: .94, v: 1.3, top: TOPS.coat, bot: BOT.pants, hair: TINT, o: { fem: 1, hair: 'long', coat: 1, hem: .74, buttons: '#2a2420', shoe: '#3a2a22', sole: '#2a2522', pants: .84 } },
    skirt: { n: '치마 입은 여성', s: .93, v: 1.25, top: TOPS.shirt, bot: BOT.skirt, hair: TINT, o: { fem: 1, hair: 'bob', skirt: .56, hem: .97, flare: .07, shoe: '#2a2023', sole: '#2a2023', bag: '#a4643c' } },
    mom: { n: '장보는 어머니', s: .92, v: 1.15, top: TOPS.coat, bot: BOT.pants, hair: DARK, o: { fem: 1, hair: 'pony', wide: 1.06, belly: .012, bag: '#d8cfa9', shoe: '#dcd6cc', pants: .95 } },
    grandpa: { n: '할아버지', s: .95, v: .85, top: TOPS.old, bot: BOT.old, hair: GREY, o: { old: 1, hair: 'bald', cap: '#5a5046', brim: 1, stoop: .5, belly: .02, cane: 1, glasses: 1, open: '#dad6cc', shoe: '#3a2a20' } },
    grandma: { n: '할머니', s: .87, v: .8, top: ['#a5525e', '#7d5f8d', '#b27a4c', '#5d7f88'], bot: BOT.old, hair: GREY, o: { old: 1, fem: 1, hair: 'perm', stoop: .7, belly: .035, wide: 1.1, vest: '#6a4f5c', bag: '#4a6b57', pants: 1.12, shoe: '#5a3b44' } },
    teen: { n: '학생', s: .97, v: 1.3, top: TOPS.school, bot: ['#4c5563', '#2c3342'], hair: DARK, o: { open: '#f1f2f3', tie: '#8a2a35', pack: '#39424f', hair: 'boy', shoe: '#eceae5' } },
    uncle: { n: '아저씨', s: .98, v: 1.15, top: ['#2f5d8a', '#7a3b3b', '#58764f', '#c9cdd0', '#b98b3e'], bot: BOT.old, hair: DARK, o: { short: 1, hair: 'bald', wide: 1.12, belly: .055, shoe: '#2c221c', beard: '#8f7463' } },
    office: { n: '정장 여성', s: .95, v: 1.35, top: ['#2c313b', '#54586a', '#8b7f73', '#6b2f3a', '#d9d4ca'], bot: ['#2c313b', '#3f434c', '#1f2125'], hair: TINT, o: { fem: 1, hair: 'bun', open: '#f3f1ee', glasses: 1, coat: 1, hem: .88, shoe: '#17130f', sole: '#17130f', pants: .84, bag: '#2a2523' } },
    hood: { n: '후드 청년', s: 1, v: 1.2, top: ['#8f9398', '#c9a13b', '#4d7a68', '#b5533f', '#d8d3ca', '#5c5f8d'], bot: ['#23262b', '#6f6553', '#4a5f80'], hair: TINT, o: { hair: 'two', coat: 1, hem: .86, scarf: '#9a9da1', phones: '#ececec', pants: 1.14, shoe: '#f2f0ec' } },
    curly: { n: '파마 머리 여성', s: .93, v: 1.2, top: ['#d98a5b', '#5f8f8a', '#b8a2cc', '#efe6d8', '#8a3d4b'], bot: BOT.skirt, hair: TINT, o: { fem: 1, hair: 'curl', skirt: .36, hem: .97, flare: .05, shoe: '#e6ded2', bag: '#c7a06a', wide: 1.02 } },
    knit: { n: '털모자 여성', s: .92, v: 1.2, top: ['#e8e2d6', '#a9bfd2', '#d3a3a0', '#7d8f6b', '#3d4350'], bot: ['#3d4f6e', '#1f2125', '#8a7a62'], hair: TINT, o: { fem: 1, hair: 'long', beanie: '#c2685a', scarf: '#e4d7bd', coat: 1, hem: .8, wide: 1.1, shoe: '#a8763f', sole: '#5a4026', pants: .86 } },
    hiker: { n: '등산복 할아버지', s: .96, v: 1.15, top: ['#c23b34', '#2f6fae', '#e07b26', '#4f8a4a'], bot: ['#3a3d42', '#5c5548'], hair: GREY, o: { old: 1, hair: 'crop', cap: '#38424e', pack: '#4e6b3c', stoop: .18, glasses: 1, shoe: '#6a4f38', sole: '#241f1b', open: '#e9e6dc' } },
    sunhat: { n: '모자 쓴 할머니', s: .88, v: .85, top: ['#e3a5b0', '#8fb8b0', '#d9c27a', '#9b86b5'], bot: ['#5b4a63', '#4a5560', '#7a5a4a'], hair: GREY, o: { old: 1, fem: 1, hair: 'perm', cap: '#e8d9b4', brim: 1, stoop: .45, belly: .03, wide: 1.06, pants: 1.16, shoe: '#efe9de', bag: '#b8556a' } },
    worker: { n: '현장 근로자', s: 1.0, v: 1.25, top: ['#3f4b58', '#59616a'], bot: ['#3f4b58', '#6a6354'], hair: DARK, o: { hair: 'crop', cap: '#f1c21b', vest: '#e8641c', wide: 1.08, shoe: '#8a5a2c', sole: '#2a211a', belt: '#2a211a', beard: '#9a7f6e' } },
    runner: { n: '운동하는 사람', s: .99, v: 2.3, top: ['#2bb3a3', '#e2574c', '#f0b83c', '#e9ecef'], bot: ['#23262b', '#2d3a55'], hair: TINT, o: { hair: 'crop', short: 1, shorts: 1, sock: '#f5f5f5', shoe: '#ff6a3d', wide: .96 } },
    uni: { n: '교복 여학생', s: .92, v: 1.25, top: TOPS.school, bot: ['#4c5563', '#7a3440', '#2f4a63'], hair: DARK, o: { fem: 1, hair: 'bob', open: '#f5f5f4', tie: '#8a2a35', skirt: .54, hem: .95, flare: .05, sock: '#f7f7f7', shoe: '#1b1613', pack: '#d8d0c0', phones: '#f2f2f2' } },
    boy2: { n: '모자 쓴 아이', s: .62, v: 1.05, top: TOPS.bright, bot: ['#4a6a94', '#6b7a4a', '#8a6a4a'], hair: DARK, o: { head: 1.32, cap: '#f0b83c', wide: 1.05, belly: .02, pants: 1.12, shoe: '#3a8fd0', scarf: '#f3f0e8' } },
    girl2: { n: '단발 아이', s: .72, v: 1.12, top: TOPS.bright, bot: ['#3c5273', '#a35a72', '#5a5f66'], hair: TINT, o: { head: 1.27, fem: 1, hair: 'bob', pack: '#8c6cc9', shoe: '#ffffff', pants: .92, belly: .012 } },
    boy: { n: '남자아이', s: .7, v: 1.15, top: TOPS.bright, bot: ['#3c5273', '#77694f', '#4a4d52'], hair: DARK, o: { head: 1.28, hair: 'boy', short: 1, shorts: 1, sock: '#f0f0ee', pack: '#2f6fc0', shoe: '#d6413a', wide: .98, belly: .012 } },
    girl: { n: '여자아이', s: .67, v: 1.1, top: ['#f3c6d3', '#fff0c9', '#cfe6f2', '#e98aa5'], bot: ['#e0607f', '#4b6ea8', '#8a6bb5', '#f0b83c'], hair: DARK, o: { head: 1.3, fem: 1, hair: 'pony', skirt: .58, flare: .1, hem: .96, sock: '#ffffff', shoe: '#c23a5a', pack: '#e77f9c', belly: .012 } }
  };
  const HEAD = `attribute vec2 part; attribute vec3 iTop, iBot, iHair; attribute vec4 iAnim, iSkin; uniform float uHold;
vec3 rz(vec3 p, vec3 o, float t){ vec3 q=p-o; float c=cos(t),s=sin(t); return o+vec3(c*q.x-s*q.y, s*q.x+c*q.y, q.z); }
vec3 rx(vec3 p, vec3 o, float t){ vec3 q=p-o; float c=cos(t),s=sin(t); return o+vec3(q.x, c*q.y-s*q.z, s*q.y+c*q.z); }
void pose(inout vec3 p, inout vec3 n){
  float ph=iAnim.x, am=iAnim.y, sit=iAnim.z, wv=iAnim.w, y=p.y; vec3 O=vec3(0.);
  if(part.y>.5&&part.y<2.5){ float q=part.y<1.5?ph:ph+3.14159; float th=mix(am*(.43*sin(q)+.03),1.5,sit), k=mix(.05+am*(.1+.85*pow(max(0.,cos(q)),1.4)),1.5,sit)*smoothstep(.55,.43,y);
    p=rz(p,vec3(0.,.49,0.),-k); n=rz(n,O,-k); float hw=smoothstep(.98,.84,y); p=rz(p,vec3(0.,.9,0.),th*hw); n=rz(n,O,th*hw); }
  else if(part.y>2.5&&part.y<4.5){ float R=part.y>3.5?1.:0., q=R>.5?ph+3.14159:ph; float side=R>.5?1.:-1.; float hold=R*uHold;
    float el=mix(.16+am*(.22+.18*sin(q+3.14159)),1.75,hold), up=mix(-am*.42*sin(q),.5,hold); el=mix(el,.9,sit*(1.-hold)); up=mix(up,.45,sit*(1.-hold)); el=mix(el,.25,wv*R);
    float w=smoothstep(1.2,1.07,y); vec3 e=vec3(0.,1.13,side*.21); p=rz(p,e,el*w); n=rz(n,O,el*w);
    float sw=smoothstep(1.46,1.36,y)*.35+.65; vec3 sh=vec3(0.,1.4,side*.185); p=rz(p,sh,up*sw); n=rz(n,O,up*sw); if(wv*R>.01){ float t=-wv*(2.7+.28*sin(ph)); p=rx(p,sh,t); n=rx(n,O,t); } }
  else if(part.y>4.5){ float d=max(0.,.95-y); p.x+=d*(am*.28*sin(ph*2.+p.z*6.)*.5)+sit*d*.9; p.y+=sit*d*.75; p.x*=1.+am*d*.5; }
  else { float t=am*.05*sin(ph); float c=cos(t*smoothstep(1.,1.4,y)),s=sin(t*smoothstep(1.,1.4,y)); p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z); p.x+=am*.03*smoothstep(.9,1.6,y); }
  float hd=smoothstep(1.5,1.56,y)*step(part.y,.5), fc=fract(iSkin.w)-.5; p.z*=1.+hd*fc*.22; p.x+=hd*fc*.012; p.y+=hd*(y-1.5)*fc*-.16;
  p.y+=-am*.022+am*.03*abs(cos(ph))-sit*.44; }
`;
  const PAINT = `#include <color_vertex>\n if(part.x>3.5) vColor*=iSkin.rgb; else if(part.x>2.5) vColor*=iBot; else if(part.x>1.5) vColor*=iTop; else if(part.x>.5) vColor*=iHair;
 vPat=vec4(position, abs(part.x-2.)<.1?floor(iSkin.w):0.);`;
  // 옷 무늬: 1 가로줄, 2 체크, 3 위아래 배색, 4 세로줄
  const CLOTH = `#include <color_fragment>\n if(vPat.w>.5){ float k=1.; if(vPat.w<1.5) k=mix(1.,.42,smoothstep(.1,.25,sin(vPat.y*105.))); else if(vPat.w<2.5) k=(sin(vPat.y*80.)>.3?.62:1.)*(sin(vPat.z*80.)>.3?.62:1.); else if(vPat.w<3.5) k=vPat.y<1.24?.5:1.; else k=sin(vPat.z*130.)>.72?.7:1.; diffuseColor.rgb*=k; }`;
  const uNo = { value: 0 }, uYes = { value: 1 };
  function mats(hold) {
    const u = hold ? uYes : uNo, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86, envMapIntensity: .75 }), d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    m.onBeforeCompile = s => { s.uniforms.uHold = u; s.fragmentShader = 'varying vec4 vPat;\n' + s.fragmentShader.replace('#include <color_fragment>', CLOTH); s.vertexShader = 'varying vec4 vPat;\n' + HEAD + s.vertexShader.replace('#include <color_vertex>', PAINT).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 pp=position; pose(pp, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = pp;'); };
    d.onBeforeCompile = s => { s.uniforms.uHold = u; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 nn = vec3(0.,1.,0.); pose(transformed, nn);'); };
    m.customProgramCacheKey = () => 'person'; d.customProgramCacheKey = () => 'personD'; return [m, d];
  }
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const NEAR = 20, BASE = (() => { const q = new T.Color(1, 1, 1); return [q.r, q.g, q.b]; })();
  function makePeople(scene, cap = 22) {
    const sets = {}, all = [], M = new T.Matrix4(), S = new T.Vector3();
    for (const k in KINDS) {
      const d = KINDS[k], [m, dm] = mats(d.hold); sets[k] = { d, lod: [0, 1].map(l => {
        LOW = !!l; const g = figure(d.o); LOW = false; const me = new T.InstancedMesh(g, m, cap); me.customDepthMaterial = dm; me.castShadow = !l; me.frustumCulled = false; me.count = 0;
        const at = {}; for (const [n, z] of [['iTop', 3], ['iBot', 3], ['iHair', 3], ['iAnim', 4], ['iSkin', 4]]) { at[n] = new T.InstancedBufferAttribute(new Float32Array(cap * z), z); at[n].setUsage(T.DynamicDrawUsage); g.setAttribute(n, at[n]); } scene.add(me); return { me, at };
      }) };
    }
    const add = (kind, o = {}) => { const d = KINDS[kind], c = q => { const x = C(q).lerp(DUSK, .05); return [x.r, x.g, x.b]; }, top = o.top || pick(d.top), p = { kind, x: 0, y: 0, a: 0, h: 0, ph: rnd() * 6, amp: 0, sit: 0, wave: 0, on: true, s: d.s * (.95 + rnd() * .1), w: .93 + rnd() * .17, skin: [...c(pick(TONE)).map((v, i) => v / BASE[i]), 0], v: d.v * (.92 + rnd() * .16), top: c(top), bot: c(o.bot || (d.bot ? pick(d.bot) : top)), hair: c(pick(d.hair)), ...o.set }; p.skin[3] = (d.o.coat || d.o.open || d.o.vest || o.top ? 0 : pick([0, 0, 0, 1, 2, 3, 4])) + .05 + rnd() * .9; all.push(p); return p; };
    // 가까운 사람부터 그린다
    function sync(cx, cy, far = 115) {
      const by = {}; for (const p of all) { if (!p.on) continue; const d = (p.x - cx) ** 2 + (p.y - cy) ** 2; if (d < far * far) (by[p.kind] = by[p.kind] || []).push([d, p]); }
      for (const k in sets) {
        for (const l of [0, 1]) { const { me, at } = sets[k].lod[l], L = (by[k] || []).filter(e => e[0] > NEAR * NEAR == l); if (L.length > cap) { L.sort((a, b) => a[0] - b[0]); L.length = cap; }
        L.forEach(([, p], i) => { M.makeRotationY(-p.a).scale(S.set(p.s * p.w, p.s, p.s * p.w)).setPosition(p.x, p.h || 0, p.y); me.setMatrixAt(i, M); at.iTop.array.set(p.top, i * 3); at.iBot.array.set(p.bot, i * 3); at.iHair.array.set(p.hair, i * 3); at.iSkin.array.set(p.skin, i * 4); const v = at.iAnim.array; v[i * 4] = p.ph; v[i * 4 + 1] = p.amp; v[i * 4 + 2] = p.sit; v[i * 4 + 3] = p.wave; });
        me.count = L.length; me.visible = L.length > 0; if (L.length) { me.instanceMatrix.needsUpdate = true; for (const n in at) at[n].needsUpdate = true; } }
      }
    }
    return { all, add, sync, KINDS, sets };
  }
  window.PEOPLE = { makePeople, KINDS };
})();
