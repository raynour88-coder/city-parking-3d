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

  // 다각형을 밀어낸 판. ex는 옆모습(x, y)을 z로, fr은 앞모습(z, y)을 x로 민다
  const poly = (pts, d, b = .012) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), { depth: Math.max(.002, d - b * 2), bevelThickness: b, bevelSize: b * .8, bevelSegments: 1, steps: 1 }); return g.translate(0, 0, -d / 2 + b); };
  const ex = (pts, d, x = 0, y = 0, z = 0, o = {}) => { const g = poly(pts, d, o.b); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); return g.translate(x, y, z); };
  const fr = (pts, d, x = 0, y = 0, z = 0, o = {}) => { const g = poly(pts, d, o.b).rotateY(-Math.PI / 2); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); return g.translate(x, y, z); };
  const mir = f => [-1, 1].flatMap(z => f(z)), half = (z, pts) => pts.map(p => [p[0] * z, p[1]]);

  const D = '#262a30', M = '#565d67', L = '#9aa2ab', H = '#d3d8dd', G = '#c79a3e', W = '#ffffff', B = '#8b8f96', K0 = '#33363b';
  // 관절 번호
  const PEL = 0, ABD = 1, CH = 2, HEAD = 3, UA = 4, FA = 6, HA = 8, TH = 10, SH = 12, FT = 14, NJ = 16;

  // 차종별 성격. chest 가슴 짜임, door 문 자리, arm/leg 굵기, tall 다리 길이, wide 어깨 폭, head 머리 크기, ac 포인트 색, eye 눈빛, metal 쇠 색
  const STYLE = {
    truck: { chest: 'nose', door: 'shield', arm: 1.25, leg: 1.2, tall: .97, wide: 1.1, head: 1.12, ac: '#e8a020', eye: '#ffb545', metal: '#ffffff', gear: ['stack', 'bolt'] },
    arti: { chest: 'nose', door: 'shield', arm: 1.3, leg: 1.28, tall: 1.08, wide: 1.2, head: 1.06, ac: '#1f6fd6', eye: '#58c8ff', metal: '#cfd8e0', gear: ['pack', 'bolt', 'skirt'] },
    tank: { chest: 'nose', door: 'back', arm: 1.4, leg: 1.35, tall: 1.02, wide: 1.18, head: 1.05, ac: '#d9dde0', eye: '#ff5038', metal: '#c9cfd6', gear: ['cannon', 'pipes'] },
    jet: { chest: 'up', door: 'high', arm: .92, leg: .9, tall: 1.1, wide: 1, head: 1, ac: '#19b8ff', eye: '#43e6ff', metal: '#d8e2ee', gear: ['jetpack', 'fins'] },
    coupe: { chest: 'down', door: 'cape', arm: 1, leg: 1, tall: 1.06, wide: 1.02, head: 1.08, ac: '#c9ced4', eye: '#7fe0ff', metal: '#ffffff', gear: ['sword'] },
    boxy: { chest: 'core', door: 'wing', arm: 1.3, leg: 1.25, tall: .98, wide: 1.2, head: 1.12, ac: '#d9722a', eye: '#ffe9b0', metal: '#cfc8bd', gear: ['gatling'] },
    van: { chest: 'nose', door: 'shoulder', arm: 1.15, leg: 1.12, tall: 1.05, wide: 1.14, head: 1.12, ac: '#d9b45a', eye: '#ffd98a', metal: '#f2ead8', gear: ['skirt', 'mace'] },
    cab: { chest: 'hood', door: 'high', arm: .85, leg: .86, tall: 1.1, wide: .94, head: 1.05, ac: '#f3d98a', eye: '#fff2c8', metal: '#e9d9b4', gear: ['ring'] },
    mini: { chest: 'gaunt', door: 'back', arm: 1.05, leg: 1.1, tall: .84, wide: 1, head: 1.5, ac: '#ffd23a', eye: '#8dff7a', metal: '#ffffff', gear: ['pack'] },
    hatch: { chest: 'gaunt', door: 'cape', arm: 1, leg: .95, tall: 1.03, wide: .98, head: 1.15, ac: '#2fd0a8', eye: '#5affc8', metal: '#ffffff', gear: ['fins'] },
    sedan: { chest: 'nose', door: 'shoulder', arm: 1.05, leg: 1.02, tall: 1.04, wide: 1.06, head: 1.08, ac: '#d8b24a', eye: '#59b4ff', metal: '#ffffff', gear: ['skirt'] },
    suv: { chest: 'core', door: 'cape', arm: 1.15, leg: 1.12, tall: 1, wide: 1.12, head: 1.12, ac: '#b3262c', eye: '#ff7a3a', metal: '#d9d4cc', gear: ['twin', 'skirt'] },
    steel: { chest: 'hood', door: 'shield', arm: 1.28, leg: 1.25, tall: 1.02, wide: 1.18, head: 1.08, ac: '#1f56b5', eye: '#f4f9ff', metal: '#c3c7ca', gear: ['bolt', 'twin'] },
    taxi: { chest: 'up', door: 'cape', arm: 1, leg: 1, tall: 1.03, wide: 1.02, head: 1.12, ac: '#f6dc1d', eye: '#ffb02e', metal: '#d3d8dd', gear: ['blade', 'fins'] },
    sport: { chest: 'up', door: 'high', arm: .95, leg: .95, tall: 1.08, wide: 1.02, head: 1.05, ac: '#17191d', eye: '#ff3a2e', metal: '#aeb4bd', gear: ['blade'] },
  };
  // 얼굴: 눈, 코, 입 또는 마스크. e는 눈 모양 점들
  function face(o) {
    const S = [[ch(.3, .42, .25, -.05, .2, 0), D], [cy(.1, .24, -.03, -.04, 0), D], ...mir(z => [[cy(.022, .2, .05, -.06, z * .08), L]])], P = [], E = [], x = .115;
    S.push([fr([[-.135, .16], [.135, .16], [.15, .3], [-.15, .3]], .06, x - .01, 0, 0), K0]);   // 눈 자리
    S.push(...mir(z => [[fr(half(z, [[.06, .17], [.145, .19], [.13, .0], [.075, -.05]]), .09, x + .01, 0, 0), L]]));   // 볼
    E.push(...mir(z => [[fr(half(z, o.e || [[.025, .212], [.11, .235], [.125, .268], [.03, .238]]), .02, x + .035, 0, 0, { b: .004 }), W]]));
    if (!o.nobrow) S.push(...mir(z => [[fr(half(z, [[.0, .235], [.135, .285], [.135, .325], [.0, .28]]), .08, x + .025, 0, 0), M]]));
    if (o.m === 'mask') { S.push([fr([[-.075, .175], [.075, .175], [.1, .08], [.06, -.05], [-.06, -.05], [-.1, .08]], .07, x + .045, 0, 0), H], [ex([[0, .19], [.045, .1], [.03, -.045], [0, -.05]], .02, x + .075, 0, 0, { b: .004 }), L], ...[.01, .045, .08].flatMap(y => mir(z => [[fr(half(z, [[.022, y], [.072, y + .018], [.07, y + .03], [.022, y + .012]]), .012, x + .083, 0, 0, { b: .002 }), D]]))); }
    else if (o.m === 'mouth') { S.push([ex([[0, .235], [.022, .225], [.052, .125], [0, .115]], .045, x + .03, 0, 0, { b: .006 }), H], [fr([[-.06, .1], [.06, .1], [.075, .065], [-.075, .065]], .06, x + .02, 0, 0), H], [fr([[-.05, .058], [.05, .058], [.045, .045], [-.045, .045]], .03, x + .025, 0, 0, { b: .003 }), D], [fr([[-.075, .04], [.075, .04], [.045, -.06], [-.045, -.06]], .075, x + .025, 0, 0), H], [fr([[-.02, .0], [.02, .0], [.014, -.05], [-.014, -.05]], .02, x + .065, 0, 0, { b: .004 }), M]); }
    else if (o.m === 'grill') { S.push([fr([[-.1, .16], [.1, .16], [.12, .02], [.07, -.07], [-.07, -.07], [-.12, .02]], .06, x + .03, 0, 0), D], ...[-.075, -.045, -.015, .015, .045, .075].map(z => [ch(.03, .2 - Math.abs(z) * .5, .014, x + .066, .048, z, { c: .1 }), H]), [fr([[-.13, .165], [.13, .165], [.12, .14], [-.12, .14]], .08, x + .04, 0, 0), L]); }
    return { S, P, E };
  }
  // 차종마다 다른 머리. 앞이 +x
  const HEADS = {
    // 작업반장: 챙 있는 안전모, 각진 턱, 머리 옆 작업등
    truck() { const f = face({ m: 'mouth', e: [[.03, .2], [.12, .205], [.12, .24], [.03, .235]] }); f.P.push([ex([[-.24, .3], [.2, .3], [.2, .42], [.08, .53], [-.14, .53], [-.24, .43]], .38), W], [ex([[.12, .3], [.33, .29], [.32, .325], [.12, .36]], .4), W], [ch(.4, .07, .1, -.03, .55, 0), W]); f.S.push(...mir(z => [[cy(.075, .1, .0, .2, z * .19, 'z'), M], [cy(.045, .13, .0, .2, z * .19, 'z'), G], [ch(.16, .22, .05, -.02, .1, z * .165), M], [cy(.05, .1, .15, .43, z * .15, 'x'), D]]), [ch(.05, .06, .39, -.03, .34, 0), G]); f.E.push(...mir(z => [[cy(.036, .02, .205, .43, z * .15, 'x'), W]])); return f; },
    // 거인: 굵은 세로 그릴 입, 뒤로 솟은 배기관 뿔, 낮은 이마
    // 노선 대장: 이마의 행선판, 양옆으로 늘어진 큰 거울, 주름진 목
    arti() { const f = face({ m: 'mask', nobrow: 1, e: [[.03, .2], [.13, .2], [.13, .235], [.03, .235]] }); f.P.push([ex([[-.25, .06], [-.12, .3], [.14, .3], [.19, .34], [.17, .5], [.08, .55], [-.2, .55], [-.26, .46]], .38), W]); f.S.push([ch(.03, .1, .33, .19, .42, 0, { c: .1 }), K0], ...[0, 1, 2, 3].map(i => [cy(.15 + (i % 2) * .025, .04, -.04, -.16 + i * .04, 0, 'y', 18), i % 2 ? L : D]), ...mir(z => [[cy(.016, .2, .16, .5, z * .25, 'z', 6), D], [ch(.05, .24, .09, .2, .38, z * .35, { c: .2 }), D], [ch(.012, .2, .07, .172, .38, z * .35, { c: .2 }), H]])); f.E.push([ch(.012, .035, .24, .21, .42, 0, { c: .1 }), W]); return f; },
    tank() { const f = face({ m: 'grill', e: [[.03, .215], [.13, .24], [.13, .262], [.03, .245]] }); f.P.push([ex([[-.26, .12], [-.1, .2], [.1, .28], [.24, .29], [.2, .4], [.02, .47], [-.26, .42]], .42), W], [fr([[-.09, .29], [.09, .29], [.05, .52], [-.05, .52]], .1, .13, 0, 0), W]); f.S.push(...mir(z => [[cy(.05, .62, -.12, .42, z * .245), H], [cy(.062, .06, -.12, .72, z * .245), D], [cy(.065, .2, -.12, .22, z * .245), M], [ch(.3, .3, .07, .0, .1, z * .19, { t: .8 }), M], [ch(.2, .1, .06, .1, -.03, z * .15, { z: .3 }), M]])); f.E.push([fr([[-.02, .33], [.02, .33], [.0, .47]], .02, .2, 0, 0, { b: .004 }), W]); return f; },
    // 하늘: 부리처럼 뾰족한 앞창, 뒤로 뻗은 날개 셋
    jet() { const f = face({ m: 'mask', nobrow: 1, e: [[.0, .2], [.135, .25], [.14, .285], [.0, .245]] }); f.P.push([ex([[-.2, .22], [.1, .3], [.36, .235], [.2, .36], [.02, .46], [-.22, .42]], .3), W], [ex([[.05, .4], [-.12, .5], [-.5, .66], [-.24, .42]], .05), W], ...mir(z => [[ex([[.08, .16], [.02, .34], [-.14, .34], [-.52, .5], [-.2, .14]], .045, 0, 0, z * .185, { ry: z * .22 }), W]])); f.S.push(...mir(z => [[cy(.07, .07, -.02, .22, z * .2, 'z'), L], [ex([[.1, .02], [.02, .13], [-.12, .1], [-.02, -.04]], .05, 0, 0, z * .15), M]])); return f; },
    // 기사: 이마에서 갈라지는 V자 뿔, 볼 가리개
    coupe() { const f = face({ m: 'mask' }); f.P.push([ex([[-.23, .08], [-.1, .28], [.13, .3], [.19, .36], [.1, .48], [-.12, .51], [-.24, .4]], .34), W], ...mir(z => [[ex([[.17, .24], [.06, .3], [-.1, .28], [-.08, .06], [.05, -.07], [.13, .02]], .05, 0, 0, z * .18, { ry: -z * .08 }), W]])); f.S.push(...mir(z => [[fr(half(z, [[.0, .33], [.05, .35], [.3, .66], [.24, .6], [.02, .42]]), .035, .19, 0, 0, { rz: .12 }), G], [cy(.05, .06, -.02, .2, z * .21, 'z'), G]]), [ex([[.06, .46], [.1, .52], [-.2, .62], [-.28, .36], [-.2, .42]], .045), L]); f.E.push([fr([[0, .325], [.03, .36], [0, .41], [-.03, .36]], .03, .215, 0, 0, { b: .005 }), W]); return f; },
    // 순찰대: 네모 투구에 H자 불빛, 지붕 선반
    boxy() { const f = face({ m: 'grill', nobrow: 1, e: [[.02, .222], [.12, .222], [.12, .238], [.02, .238]] }); f.E.push(...mir(z => [[ch(.02, .085, .022, .155, .23, z * .125, { c: .05 }), W], [ch(.02, .085, .022, .155, .23, z * .05, { c: .05 }), W]])); f.P.push([ch(.44, .2, .44, -.03, .4, 0, { c: .15 }), W], ...mir(z => [[ch(.34, .36, .07, -.04, .16, z * .2, { c: .15 }), W]])); f.S.push(...mir(z => [[ch(.42, .035, .035, -.03, .54, z * .15), D], [cy(.05, .06, .02, .16, z * .25, 'z', 8), M], [cy(.012, .34, -.18, .62, z * .2), D]]), ...[-.16, 0, .12].map(x => [ch(.03, .03, .32, x, .525, 0), D]), [ch(.06, .05, .46, .17, .315, 0), M]); return f; },
    // 임금: 다섯 갈래 관, 수염처럼 내려온 턱받이
    van() { const f = face({ m: 'mouth', e: [[.03, .205], [.12, .222], [.125, .25], [.03, .24]] }); f.P.push([ex([[-.22, .02], [-.12, .29], [.13, .3], [.17, .36], [.12, .44], [-.16, .46], [-.24, .38]], .34), W], ...mir(z => [[ex([[.13, .29], [-.12, .3], [-.14, -.04], [.02, -.1], [.08, .1]], .05, 0, 0, z * .18), W]])); f.S.push([ch(.4, .07, .4, -.03, .41, 0, { c: .12 }), G], ...[[0, .3], [.095, .22], [-.095, .22], [.18, .15], [-.18, .15]].map(([z, h]) => [fr([[z - .042, .42], [z + .042, .42], [z * 1.12, .42 + h]], .04, .15 - Math.abs(z) * .35, 0, 0), G]), ...mir(z => [[ex([[-.02, .42], [-.16, .42], [-.12, .56]], .04, 0, 0, z * .19), G], [cy(.05, .06, -.02, .18, z * .21, 'z'), G]]), [fr([[-.07, -.04], [.07, -.04], [.04, -.17], [0, -.23], [-.04, -.17]], .06, .13, 0, 0), G]); f.E.push([fr([[0, .43], [.03, .475], [0, .52], [-.03, .475]], .03, .19, 0, 0, { b: .005 }), W]); return f; },
    // 얼굴 없는 안내 로봇: 매끈한 알 모양에 불빛 한 줄
    cab() { const S = [[cy(.09, .26, -.02, -.02, 0), D], [new T.SphereGeometry(.2, 22, 14).scale(.98, 1.16, .92).translate(.018, .22, 0), '#101216'], ...mir(z => [[cy(.07, .05, -.03, .22, z * .19, 'z', 20), L]])], P = [[new T.SphereGeometry(.21, 24, 12, 0, 6.2832, 0, 1.25).scale(1.02, 1.22, .98).translate(-.01, .235, 0), W], [new T.SphereGeometry(.21, 24, 10, 0, 6.2832, 2.15, 1).scale(1, 1.15, .95).translate(0, .2, 0), W], [ex([[-.2, .3], [-.02, .5], [-.3, .52]], .03), W]], E = []; for (let i = -7; i <= 7; i++) { const a = i * .155; E.push([ch(.02, .028, .033, .217 * Math.cos(a) + .01, .232, .205 * Math.sin(a), { c: .1, y: -a }), W]); } return { S, P, E }; },
    // 꼬마: 큰 동그란 눈 둘과 더듬이
    mini() { const S = [[cy(.08, .2, -.02, -.03, 0), D], [ch(.32, .34, .36, -.02, .19, 0, { c: .3 }), D], ...mir(z => [[cy(.092, .07, .15, .23, z * .1, 'x', 24), H], [cy(.078, .08, .15, .23, z * .1, 'x', 24), D], [cy(.06, .07, -.02, .2, z * .22, 'z', 18), G], [cy(.012, .22, -.04, .5, z * .12), L], [new T.SphereGeometry(.03, 10, 8).translate(-.04, .62, z * .12), G]]), [fr([[-.07, .1], [.07, .1], [.045, .055], [-.045, .055]], .05, .15, 0, 0), L], [fr([[-.05, .088], [.05, .088], [.03, .068], [-.03, .068]], .02, .172, 0, 0, { b: .003 }), D]], P = [[new T.SphereGeometry(.24, 22, 10, 0, 6.2832, 0, 1.4).scale(.98, .84, 1).translate(-.03, .28, 0), W], [ch(.3, .1, .4, -.04, .06, 0, { c: .3 }), W], [ch(.14, .03, .42, .13, .335, 0, { z: -.2 }), W]], E = mir(z => [[cy(.056, .02, .19, .23, z * .1, 'x', 24), W]]); return { S, P, E }; },
    // 정찰병: 한 장짜리 고글과 마이크
    hatch() { const f = face({ m: 'mouth', nobrow: 1, e: [[.0, .19], [.1, .185], [.15, .22], [.14, .285], [.0, .29]] }); f.S.push([fr([[-.165, .29], [-.175, .22], [-.11, .17], [.11, .17], [.175, .22], [.165, .29], [.12, .315], [-.12, .315]], .05, .105, 0, 0), M], ...mir(z => [[cy(.085, .07, -.03, .2, z * .19, 'z', 18), D], [cy(.055, .1, -.03, .2, z * .19, 'z', 18), G]]), [cy(.012, .22, .07, .08, .19, 'x'), L], [cy(.022, .05, .18, .07, .17, 'x'), D], [cy(.013, .4, -.1, .5, -.2), L]); f.P.push([ex([[-.22, .12], [-.12, .3], [.12, .31], [.2, .34], [.1, .46], [-.1, .5], [-.22, .42]], .34), W], [ex([[.12, .42], [.02, .52], [-.22, .47], [-.1, .44]], .1), W]); return f; },
    // 장군: 가운데 볏이 선 고전 투구와 사람 같은 얼굴
    sedan() { const f = face({ m: 'mouth' }); f.P.push([ex([[-.22, .0], [-.12, .3], [.12, .3], [.18, .34], [.13, .45], [-.02, .5], [-.2, .45]], .32), W], ...mir(z => [[ex([[.13, .29], [-.12, .3], [-.12, .0], [-.0, -.06], [.06, .12]], .045, 0, 0, z * .17), W]])); f.S.push([ex([[.2, .36], [.19, .5], [.0, .66], [-.26, .62], [-.34, .3], [-.22, .44], [-.02, .5], [.1, .44]], .06), G], [fr([[-.13, .325], [.13, .325], [.09, .37], [0, .42], [-.09, .37]], .05, .15, 0, 0), G], ...mir(z => [[cy(.045, .05, -.03, .19, z * .2, 'z'), G]])); return f; },
    // 무사: 넓은 초승달 뿔, 목 덮개, 이를 드러낸 가면
    suv() { const f = face({ m: 'grill', e: [[.025, .2], [.115, .235], [.135, .27], [.05, .235]] }); f.P.push([ex([[-.2, .3], [.16, .3], [.14, .42], [.0, .52], [-.14, .5], [-.22, .4]], .36), W], [fr([[-.2, .29], [.2, .29], [.17, .35], [-.17, .35]], .1, .15, 0, 0), W]); const c = []; for (let i = 0; i <= 10; i++) { const a = -2.75 + i * .236; c.push([Math.cos(a + .0) * .36, .7 + Math.sin(a) * .34]); } for (let i = 10; i >= 0; i--) { const a = -2.75 + i * .236; c.push([Math.cos(a) * .3, .73 + Math.sin(a) * .29]); } f.S.push([fr(c, .03, .17, 0, 0, { b: .006 }), G], [cy(.05, .05, .19, .385, 0, 'x', 16), G]); for (let i = 0; i < 3; i++) f.S.push(...mir(z => [[ch(.3 + i * .05, .07, .03, -.08 - i * .02, .22 - i * .075, z * (.2 + i * .04), { x: -z * .5 }), i % 2 ? G : M]]), [ch(.03, .07, .36 + i * .08, -.24 - i * .035, .22 - i * .075, 0, { z: -.5 }), i % 2 ? G : M]); return f; },
    // 강철: 평평한 판을 접은 투구와 가로로 이어진 한 줄 눈
    steel() { const f = face({ m: 'mask', nobrow: 1, e: [[.0, .222], [.14, .232], [.14, .25], [.0, .24]] }); f.P.push([ex([[-.27, .18], [-.08, .28], [.2, .28], [.02, .52], [-.27, .42]], .4), W], ...mir(z => [[ex([[.16, .26], [-.12, .28], [-.2, .0], [.06, -.06]], .05, 0, 0, z * .19), W]])); f.S.push([ch(.03, .05, .3, .15, .236, 0, { c: .1 }), K0]); return f; },
    // 택시 기사: 챙 달린 모자와 노란 마름모 모표
    taxi() { const f = face({ m: 'mouth' }); f.P.push([ex([[-.22, .3], [.14, .3], [.18, .4], [.1, .5], [-.16, .52], [-.26, .42]], .36), W]); f.S.push([ex([[.1, .3], [.3, .27], [.31, .295], [.1, .34]], .34), D], [fr([[0, .5], [.085, .42], [0, .34], [-.085, .42]], .03, .165, 0, 0), G], ...mir(z => [[cy(.05, .05, -.03, .16, z * .2, 'z'), G]])); return f; },
    // 경주용: 화난 눈, 뒤로 누운 가시 넷, 뾰족한 턱
    sport() { const f = face({ m: 'mask', e: [[.015, .19], [.13, .255], [.145, .295], [.02, .222]] }); f.P.push([ex([[-.2, .2], [.08, .31], [.24, .315], [.17, .39], [.0, .46], [-.22, .42]], .32), W], [fr([[-.05, -.02], [.05, -.02], [0, -.13]], .09, .13, 0, 0), W], ...mir(z => [[ex([[.16, .2], [.04, .28], [-.1, .2], [.02, -.02], [.1, -.05]], .045, 0, 0, z * .175), W]])); f.S.push(...mir(z => [[ex([[.1, .4], [-.1, .47], [-.44, .6], [-.16, .38]], .04, 0, 0, z * .1, { ry: z * .15 }), G], [ex([[.02, .28], [-.12, .3], [-.46, .4], [-.16, .2]], .04, 0, 0, z * .19, { ry: z * .2 }), D]])); f.E.push([fr([[-.012, .29], [.012, .29], [.02, .42], [-.02, .42]], .02, .215, 0, 0, { b: .004, rz: .25 }), W]); return f; },
  };

  // 기계 뼈대. [관절, 펼쳐지는 때, 접힌 자세 {p 위치, r 회전, s 크기}, 쇠 부품, 차체색 부품, 빛나는 부품]
  function mech(type) {
    const st = STYLE[type], A = 'AC', o = [], add = (j, w, f, s, p, g) => o.push({ j, w, f, s: s || [], p: p || [], g: g || [] }), has = k => st.gear.includes(k), core = st.chest === 'core' || st.chest === 'gaunt';
    add(PEL, [.08, .45], { s: .35 }, [[ch(.42, .42, .62, 0, .02, 0), D], [cy(.2, 1.12, 0, -.1, 0, 'z'), M], [cy(.24, .1, 0, -.1, .44, 'z'), L], [cy(.24, .1, 0, -.1, -.44, 'z'), L], [ch(.16, .5, .2, .24, -.16, 0, { t: 1.3 }), M], [cy(.12, .06, .3, .04, 0, 'x', 6), L]]);
    add(PEL, [.62, .8], { p: [-.2, .1, 0], r: [0, 0, 1.6], s: .4 }, [[fr([[-.09, .18], [.09, .18], [.05, -.02], [-.05, -.02]], .05, .42, 0, 0), A]], [[fr([[-.19, .22], [.19, .22], [.15, -.1], [.05, -.42], [-.05, -.42], [-.15, -.1]], .12, .34, 0, 0), W], ...mir(z => [[fr(half(z, [[.22, .2], [.52, .16], [.5, -.12], [.36, -.26], [.24, -.06]]), .1, .28, 0, 0, { rz: -.12 }), W]])]);
    if (has('skirt')) for (const z of [-1, 1]) for (let i = 0; i < 2; i++) add(PEL, [.64 + i * .05, .84 + i * .05], { p: [0, .1, -z * .2], r: [z * 2, 0, 0], s: .4 }, [[ch(.26, .1, .05, .02 - i * .1, -.42 - i * .16, z * (.74 + i * .05), { t: .7, x: -z * .3 }), A]], [[ch(.42 - i * .06, .3, .06, .02 - i * .1, -.24 - i * .16, z * (.69 + i * .05), { t: 1.2, x: -z * .25 }), W]]);
    add(ABD, [.12, .55], { s: .4 }, [[cy(.2, .7, 0, 0, 0), D], ...[-.24, -.08, .08, .24].map(y => [cy(.3, .09, .02, y, 0, 'y', 10), M]), ...mir(z => [[cy(.045, .75, .2, 0, z * .26), L], [cy(.075, .36, .2, -.16, z * .26), D], [cy(.03, .7, -.24, 0, z * .2), H]])]);
    for (const z of [-1, 1]) for (let i = 0; i < 3; i++) add(ABD, [.55 + i * .05, .73 + i * .05], { p: [-.25, 0, -z * .15], r: [z * 2.4, 0, 0], s: .5 }, [[ch(.2, .15, .2, .22, .22 - i * .2, z * (.36 - i * .03), { y: z * .35 }), i % 2 ? L : M], [ch(.09, .12, .15, .29, .22 - i * .2, z * .12), i % 2 ? M : K0]]);
    add(CH, [.1, .5], { s: .4 }, [[ch(.62, .95, 1.25, -.12, .12, 0, { t: 1.1 }), D], [cy(.2, 2.05, -.02, .5, 0, 'z'), M], [cy(.17, .3, .02, .72, 0), M], [ch(.5, .12, 1.0, -.06, .66, 0), M], ...mir(z => [[cy(.06, .9, -.42, .1, z * .3), L], [ch(.1, .6, .16, -.46, .2, z * .16, { t: .7 }), M]]), [cy(.13, .5, -.5, .15, 0), D]], [], [[ch(.05, .1, .34, .24, -.22, 0), W]]);
    for (const z of [-1, 1]) {
      add(CH, [.6, .8], { p: [-.2, -.3, -z * .3], r: [z * 1.8, 0, 0], s: .4 }, [[ch(.34, .16, .38, .05, .74, z * .42, { x: -z * .3 }), M], [ch(.4, .5, .1, .06, -.1, z * .68), D]], [[ch(.3, .1, .34, .07, .82, z * .44, { x: -z * .3 }), W]]);
      for (let i = 0; i < 4; i++) add(CH, [.52 + i * .045, .7 + i * .045], { p: [0, .2, -z * .3], r: [0, z * 2, z], s: .4 }, [[ch(.34, .07, .08, .1, .1 - i * .13, z * .75, { z: .25 }), i % 2 ? M : L]]);
      if (core) {                                         // 가슴 갑옷과 빛나는 심장
        add(CH, [.5, .76], { p: [-.3, -.2, -z * .3], r: [0, z * 2, 0], s: .4 }, [[fr(half(z, [[.2, .5], [.62, .56], [.66, .42], [.24, .36]]), .06, .44, 0, 0, { ry: z * .12 }), A], ...[0, 1, 2].map(i => [ch(.05, .035, .22, .47, .13 - i * .07, z * (.4 - i * .03), { y: z * .15 }), D])], [[fr(half(z, [[.14, .62], [.76, .6], [.82, .24], [.6, -.06], [.2, -.2], [.16, .1]]), .2, .34, 0, 0, { ry: z * .12 }), W]]);
        add(CH, [.56, .84], { p: [-.2, -.3, 0], r: [0, 0, 2.2], s: .3 }, z < 0 ? [[cy(.17, .16, .4, .22, 0, 'x', 6), M], [cy(.13, .18, .41, .22, 0, 'x', 20), D], [cy(.05, .22, .41, .22, 0, 'x', 12), H]] : [], [], z < 0 ? [[new T.TorusGeometry(.088, .02, 8, 28).rotateY(Math.PI / 2).translate(.5, .22, 0), W], [cy(.028, .02, .525, .22, 0, 'x'), W]] : []);
      } else add(CH, [.72, .9], { p: [-.2, 0, -z * .3], r: [z * 2, 0, 0], s: .4 }, [[fr(half(z, [[.1, -.34], [.5, -.2], [.42, -.42], [.12, -.5]]), .12, .26, 0, 0), A], [fr(half(z, [[.14, -.2], [.62, -.08], [.55, -.18], [.14, -.32]]), .1, .3, 0, 0), M]]);
    }
    const hd = HEADS[type](); add(HEAD, [.66, .84], { p: [-.05, -.35, 0], r: [0, 2.6, 0], s: .5 }, hd.S.filter(e => e[1] !== G), hd.P, hd.E); add(HEAD, [.8, .94], { p: [-.12, -.1, 0], r: [0, 0, 1.5], s: .5 }, hd.S.filter(e => e[1] === G).map(e => [e[0], A]));
    for (const [i, z] of [[0, -1], [1, 1]]) {
      add(UA + i, [.2, .58], { s: .35 }, [[new T.SphereGeometry(.23, 12, 8), M], [cy(.12, .95, 0, -.45, 0), D], [cy(.17, .5, 0, -.42, 0, 'y', 8), M], [cy(.035, .6, .15, -.5, 0), H], [cy(.035, .6, -.15, -.5, 0), H], [cy(.17, .36, 0, -.95, 0, 'z'), L], [cy(.09, .42, 0, -.95, 0, 'z', 6), D]]);
      add(UA + i, [.58, .78], { p: [0, .1, -z * .15], r: [0, 0, 2.7], s: .4 }, [[ch(.24, .06, .04, 0, -.55, z * .275), A]], [[ch(.36, .52, .12, 0, -.4, z * .2, { t: 1.15 }), W], [ch(.12, .4, .28, .19, -.42, 0), B]]);
      add(UA + i, [.68, .88], { p: [0, -.1, -z * .2], r: [z * 2.4, 0, 0], s: .4 }, [[ex([[-.28, .06], [.28, .06], [.2, -.06], [-.2, -.06]], .05, 0, -.0, z * .34, { rx: -z * .25 }), A]], [[ex([[-.36, .08], [-.2, .34], [.2, .34], [.36, .08], [.2, -.16], [-.2, -.16]], .1, 0, .0, z * .28, { rx: -z * .22 }), W]]);
      add(FA + i, [.26, .62], { s: .35 }, [[ch(.3, .8, .32, 0, -.45, 0, { t: .85 }), M], [cy(.13, .9, 0, -.5, 0), D], [cy(.12, .12, 0, -.92, 0), L], ...[-.1, 0, .1].map(k => [cy(.025, .6, -.17, -.45, k), H])]);
      add(FA + i, [.62, .83], { p: [0, -.1, -z * .1], r: [z * 2.8, 0, 0], s: .4 }, [[ch(.1, .5, .24, .2, -.5, 0, { t: 1.2 }), D], [fr([[-.09, -.24], [.09, -.24], [.05, -.4], [-.05, -.4]], .04, .285, 0, 0), A]], [[fr([[-.2, -.06], [-.08, .06], [.08, .06], [.2, -.06], [.15, -.74], [.06, -.84], [-.06, -.84], [-.15, -.74]], .14, .2, 0, 0), W]], [[ch(.02, .2, .03, .285, -.58, 0, { c: .1 }), W]]);
      const F = []; for (let k = 0; k < 4; k++) { const q = -.135 + k * .09; F.push([ch(.07, .16, .075, .05, -.3, q, { z: .35 }), L], [ch(.06, .14, .065, .03, -.42, q, { z: -.65 }), M], [ch(.04, .1, .07, .1, -.27, q, { z: .35 }), D]); }
      add(HA + i, [.66, .84], { p: [0, .35, 0], r: [0, 0, 2.6], s: .45 }, [[cy(.1, .16, 0, 0, 0), D], [ch(.15, .24, .36, 0, -.13, 0), M], ...F, [ch(.07, .2, .08, .1, -.18, -z * .2, { z: .7 }), L]], [[ch(.06, .18, .32, .09, -.12, 0, { t: .8 }), W]]);
      add(TH + i, [.1, .5], { s: .35 }, [[cy(.16, 1.1, 0, -.55, 0), D], [ch(.36, .62, .34, 0, -.42, 0, { t: 1.15 }), M], [cy(.045, .85, -.2, -.58, .1), H], [cy(.045, .85, -.2, -.58, -.1), H], [cy(.21, .42, 0, -1.15, 0, 'z'), L], [cy(.12, .5, 0, -1.15, 0, 'z'), D], [cy(.07, .52, 0, -1.15, 0, 'z', 6), H]]);
      add(TH + i, [.56, .76], { p: [-.1, -.1, 0], r: [0, 0, -2.6], s: .4 }, [[fr([[-.14, -.62], [.14, -.62], [.1, -.7], [-.1, -.7]], .06, .29, 0, 0), A]], [[fr([[-.2, -.02], [.2, -.02], [.24, -.35], [.15, -.86], [-.15, -.86], [-.24, -.35]], .15, .22, 0, 0), W], [ch(.3, .5, .1, .02, -.42, z * .24, { t: 1.2 }), B]]);
      add(SH + i, [.12, .5], { s: .35 }, [[cy(.15, 1.25, 0, -.65, 0), D], [ch(.4, .95, .42, .02, -.7, 0, { t: .8 }), M], [cy(.05, .8, -.24, -.55, .13), H], [cy(.05, .8, -.24, -.55, -.13), H]]);
      add(SH + i, [.6, .78], { p: [-.1, .2, 0], r: [0, 0, 2.6], s: .4 }, [[fr([[-.1, -.2], [.1, -.2], [.13, -.42], [0, -.5], [-.13, -.42]], .05, .35, 0, 0), D], [fr([[-.24, -.98], [.24, -.98], [.25, -1.08], [-.25, -1.08]], .1, .33, 0, 0), A]], [[fr([[-.17, .02], [-.07, .24], [.07, .24], [.17, .02], [.08, -.16], [-.08, -.16]], .16, .27, 0, 0), W], [fr([[-.19, -.2], [.19, -.2], [.29, -.6], [.26, -1.1], [-.26, -1.1], [-.29, -.6]], .16, .25, 0, 0), W], ...mir(k => [[ex([[-.2, -.5], [.24, -.42], [.26, -1.05], [-.1, -1.1]], .07, 0, 0, k * .28), B]])], [[fr([[-.05, -.62], [.05, -.62], [.035, -.86], [-.035, -.86]], .02, .345, 0, 0, { b: .004 }), W]]);
      for (const k of [-1, 1]) add(SH + i, [.7 + (k > 0) * .05, .86 + (k > 0) * .05], { p: [-.1, .1, -k * .1], r: [k * 2.2, 0, 0], s: .5 }, [[ch(.3, .4, .06, .04, -.8, k * .335, { t: .8 }), L], [ch(.2, .2, .1, .08, -.36, k * .25), D]]);
      add(FT + i, [.3, .62], { r: [0, 0, 1.4], s: .4 }, [[cy(.15, .44, 0, 0, 0, 'z'), L], [ch(.62, .2, .46, .04, -.2, 0, { t: .8 }), D], ...[-.16, 0, .16].map(q => [ex([[.2, -.31], [.66, -.31], [.68, -.25], [.5, -.12], [.2, -.1]], .13, 0, 0, q), M])]);
      add(FT + i, [.72, .9], { p: [-.2, .1, 0], r: [0, 0, 2.4], s: .5 }, [[ch(.1, .05, .4, .42, -.12, 0, { z: -.3 }), A]], [[ex([[-.12, -.24], [.44, -.2], [.46, -.12], [.16, .12], [-.06, .12]], .5), W]]);
      // 무장
      const late = [.74, .95], fold = { p: [-.2, -.2, -z * .2], r: [0, 0, 1.9], s: .35 };
      if (has('cannon')) add(CH, late, fold, [[cy(.15, .9, .1, 1.02, z * .92, 'x', 14), D], [cy(.1, 1.3, .35, 1.02, z * .92, 'x', 14), M], [cy(.135, .16, .95, 1.02, z * .92, 'x', 14), H], [cy(.075, .02, 1.035, 1.02, z * .92, 'x', 14), '#0a0b0c'], [ch(.4, .22, .16, -.1, .86, z * .92), M]], [[ch(.5, .13, .3, -.08, 1.19, z * .92, { t: .85 }), W]]);
      if (has('twin') && i) add(CH, late, fold, [[cy(.07, 1.1, .3, 1.06, .82, 'x', 12), M], [cy(.07, 1.1, .3, 1.06, 1.01, 'x', 12), M], [cy(.09, .1, .82, 1.06, .82, 'x', 12), H], [cy(.09, .1, .82, 1.06, 1.01, 'x', 12), H], [ch(.5, .26, .42, -.16, 1.04, .915), D]], [[ch(.44, .1, .44, -.16, 1.2, .915, { t: .85 }), W]]);
      if (has('stack')) add(CH, late, { p: [0, -.8, 0], r: [0, 0, 0], s: .4 }, [[cy(.065, 1.15, -.42, .95, z * .42), H], [cy(.08, .1, -.42, 1.5, z * .42), D], [cy(.095, .4, -.42, .72, z * .42), M]]);
      if (has('pipes')) add(FA + i, late, fold, [...[-.14, 0, .14].map(k => [cy(.055, .8, .06 + (k ? 0 : .05), -.4, z * .26 + k * .3 * z), H])]);
      if (has('jetpack')) add(CH, late, fold, [[cy(.17, .75, -.62, .22, z * .36, 'y', 16, .13), M], [cy(.12, .2, -.62, -.24, z * .36, 'y', 16, .17), D], [cy(.19, .08, -.62, .4, z * .36, 'y', 16), H], [cy(.13, .16, -.62, .66, z * .36, 'y', 16, .02), A]], [], [[cy(.1, .02, -.62, -.345, z * .36), W]]);
      if (has('fins')) { add(SH + i, late, { p: [0, .2, 0], r: [0, 0, -2], s: .4 }, [[ex([[-.2, -.5], [-.18, -.95], [-.62, -.42], [-.5, -.3]], .04, 0, 0, z * .3, { b: .008 }), A]]); add(FA + i, late, { p: [0, .2, 0], r: [0, 0, -2], s: .4 }, [[ex([[-.14, -.75], [-.14, -.25], [-.46, .16], [-.36, -.3]], .04, 0, 0, z * .16, { b: .008 }), A]]); }
      if (has('blade')) add(FA + i, late, { p: [0, .5, 0], r: [0, 0, 2.6], s: .3 }, [[ex([[-.08, -.1], [-.2, -.3], [-.22, .3], [-.1, .95], [-.02, .2]], .035, 0, 0, z * .25, { b: .012 }), H], [ch(.16, .3, .1, -.1, -.3, z * .22), D]], [], [[ex([[-.21, -.2], [-.23, .3], [-.12, .85], [-.2, .3]], .012, 0, 0, z * .25, { b: .003 }), W]]);
      if (has('sword') && i) add(CH, late, { p: [0, -.7, 0], r: [0, 0, .5], s: .4 }, [[fr([[-.05, 0], [.05, 0], [.05, .1], [.2, .12], [.2, .17], [.045, .17], [.03, .5], [-.03, .5], [-.045, .17], [-.2, .17], [-.2, .12], [-.05, .1]].map(p => [p[0], p[1] + .75]), .06, -.72, 0, 0), A], [fr([[-.075, .82], [.075, .82], [.09, -.9], [0, -1.15], [-.09, -.9]], .035, -.72, 0, 0, { b: .014 }), H]].map(([g, c]) => [g.rotateX(.62).translate(0, .3, .25), c]));
      if (has('mace') && i) add(CH, late, { p: [0, -.7, 0], r: [0, 0, .5], s: .4 }, [[cy(.045, 2.1, -.74, .15, 0), H], [cy(.19, .3, -.74, 1.2, 0, 'y', 8), A], [cy(.12, .42, -.74, 1.2, 0, 'y', 8), M], [cy(.065, .12, -.74, -.92, 0), A], ...[0, 1, 2, 3].map(k => [ch(.5, .2, .05, 0, 0, 0).rotateY(k * .785).translate(-.74, 1.2, 0), L])].map(([g, c]) => [g.rotateX(.6).translate(0, .05, .1), c]));
      if (has('gatling') && i) add(FA + i, late, fold, [...[0, 1, 2, 3, 4, 5].map(k => [cy(.03, .85, .1 * Math.cos(k * 1.047), -.78, z * .36 + .1 * Math.sin(k * 1.047)), M]), [cy(.15, .1, 0, -.95, z * .36), H], [cy(.16, .3, 0, -.42, z * .36, 'y', 10), D], [cy(.05, .87, 0, -.78, z * .36), D]]);
      if (has('bolt')) add(FA + i, late, fold, [[cy(.17, .16, 0, -.18, z * .27, 'z', 6), A], [cy(.09, .22, 0, -.18, z * .27, 'z', 14), H]]);
      if (has('ring') && i) add(CH, late, { p: [0, -.5, 0], r: [0, 1.5, 0], s: .2 }, [[new T.TorusGeometry(.62, .035, 8, 44).rotateY(Math.PI / 2).translate(-.62, .62, 0), A]], [], [[new T.TorusGeometry(.56, .014, 6, 44).rotateY(Math.PI / 2).translate(-.61, .62, 0), W]]);
      if (has('pack') && i) add(CH, late, { p: [0, -.5, 0], r: [0, 0, 1], s: .3 }, [[cy(.17, .7, -.76, .2, .2, 'y', 18), A], [cy(.17, .7, -.76, .2, -.2, 'y', 18), A], [cy(.19, .06, -.76, .36, .2, 'y', 18), D], [cy(.19, .06, -.76, .36, -.2, 'y', 18), D], [cy(.06, .1, -.76, .6, .2), H], [cy(.06, .1, -.76, .6, -.2), H]]);
    }
    for (const e of o) for (const q of e.s) if (q[1] === A) q[1] = st.ac; return o;
  }

  // 차 모형 자르기: 축에 수직인 평면으로 나눠 가며 조각 번호를 매긴다. 평면에 걸친 삼각형은 실제로 잘라 단면이 반듯하다
  function plan(t, hw, H) {
    const K = CARS[t], b = K.base / 2, f = K.L / 2, cab = { truck: .92, tank: .95, arti: 2.9 }[t], xa = cab || b - .52, xn = cab || Math.min(b + .22, f - .42), xm = cab ? cab - .02 : -b + .5, belt = H * .6, xd = (xa + xm) / 2;
    const lr = (a, c) => ['z', 0, a, c], N = {};
    // 이름은 아래 TARGET과 짝이 맞는다
    N.front = ['x', xn, lr('HL', 'HR'), lr('NL', 'NR')];
    N.mid = ['y', belt, ['z', -hw * .55, ['x', xd, 'EL', 'DL'], ['z', hw * .55, 'FL', ['x', xd, 'ER', 'DR']]], ['x', xd, 'RB', 'RF']];
    N.rear = ['x', -f + .38, lr('TL', 'TR'), cab ? ['x', (cab - f) / 2, lr('LL', 'LR'), lr('DL', 'DR')] : lr('LL', 'LR')];
    return cab ? ['x', xa, N.rear, lr('NL', 'NR')] : ['x', xa, ['x', xm, N.rear, N.mid], N.front];
  }
  // 조각마다 붙을 관절, 자리, 돌림, 맞출 크기(차 기준 길이, 높이, 폭), 움직이는 때, 지나가는 길의 불룩함
  const P2 = Math.PI / 2, BASE = {
    NL: { j: CH, p: [.4, .2, -.42], r: [0, .1, -.5], f: [.72, .74, .82], w: [.3, .66], a: [.25, .1, -.55] }, HL: { j: CH, p: [-.02, .66, -1.2], r: [-.18, 0, -.12], f: [.78, .6, .72], w: [.36, .74], a: [0, .5, -.7] },
    DL: { j: CH, p: [-.72, .62, -.78], r: [.25, -.35, 2.05], f: [.95, .6, .2], w: [.2, .66], a: [-.15, .35, -.7] }, EL: { j: FA, p: [-.02, -.5, -.24], r: [0, 0, -P2], f: [.8, .44, .2], w: [.22, .62], a: [0, .1, -.55] },
    LL: { j: SH, p: [-.16, -.72, -.02], r: [0, 0, P2], f: [.98, .5, .62], w: [.13, .46], a: [-.2, 0, -.2] }, TL: { j: FT, p: [-.3, .02, 0], r: [0, 0, .25], f: [.26, .42, .6], w: [.17, .52], a: [-.15, 0, -.1] },
    RF: { j: CH, p: [-.62, .3, 0], r: [0, 0, 1.75], f: [.85, .34, .95], w: [.34, .74], a: [-.3, .7, 0] }, RB: { j: CH, p: [-.5, -.42, 0], r: [0, 0, 1.4], f: [.7, .3, .85], w: [.36, .78], a: [-.4, .3, 0] }, FL: { j: PEL, p: [-.3, .1, 0], r: [0, 0, P2], f: [.5, .16, .6], w: [.2, .56], a: [0, -.15, 0] },
  };
  // 가슴 짜임과 문 자리에 따라 바뀌는 판
  const CHEST = {
    nose: {}, up: { NL: { p: [.34, .3, -.43], r: [.06, .16, .12], f: [.78, .66, .8] } }, down: { NL: { p: [.36, .12, -.4], r: [0, .16, -1.12], f: [.8, .62, .8] } },
    core: { NL: { p: [.02, .68, -1.26], r: [-.16, -.12, -.06], f: [.86, .64, .74], a: [.1, .5, -.6] }, HL: { j: TH, p: [0, -.36, -.3], r: [0, 0, -P2], f: [.72, .42, .3], w: [.24, .64], a: [.2, 0, -.5] } },
    hood: { HL: { p: [.3, .24, -.4], r: [0, .12, -1.3], f: [.74, .46, .78], w: [.32, .72], a: [.3, .4, -.3] }, NL: { p: [-.02, .66, -1.14], r: [-.2, -.25, .2], f: [.66, .5, .62], a: [.1, .5, -.6] } },
    gaunt: { NL: { j: FA, p: [.06, -.46, -.14], r: [0, 0, -P2], f: [.86, .5, .46], w: [.3, .72], a: [.3, .2, -.5] }, EL: { j: CH, p: [0, .78, -1.2], r: [-1.1, 0, 0], f: [.8, .46, .2], a: [0, .5, -.5] }, HL: { p: [-.05, .56, -1.3], r: [-.1, 0, -.1], f: [.66, .5, .5] } },
  }, DOOR = {
    wing: {}, high: { DL: { p: [-.8, 1.02, -.86], r: [.5, -.45, 2.25], f: [1.4, .62, .2] } }, cape: { DL: { p: [-.62, -.2, -.6], r: [.16, -.25, 1.32], f: [1.25, .6, .2] } }, back: { DL: { p: [-.66, .2, -.42], r: [0, -1.35, 1.6], f: [.9, .6, .2] } },
    shoulder: { DL: { p: [-.02, .74, -1.62], r: [.28, 0, .06], f: [1.02, .6, .2], w: [.22, .7] } }, shield: { DL: { j: FA, p: [.02, -.5, -.36], r: [0, 0, -P2], f: [1.15, .74, .22], w: [.26, .7], a: [0, .1, -.6] } },
  };
  function targets(st) {
    const TARGET = {}; for (const k in BASE) TARGET[k] = { ...BASE[k] }; for (const q of [CHEST[st.chest], DOOR[st.door]]) for (const k in q) Object.assign(TARGET[k], q[k]);
    for (const k in TARGET) { const q = TARGET[k], n = q.j >= TH ? st.leg : q.j >= UA ? st.arm : 0; q.p = n ? [q.p[0] * n, q.p[1], q.p[2] * n] : q.j === CH && Math.abs(q.p[2]) > .9 ? [q.p[0], q.p[1], q.p[2] * st.wide] : q.p; }
    for (const [a, b] of [['NL', 'NR'], ['HL', 'HR'], ['DL', 'DR'], ['EL', 'ER'], ['LL', 'LR'], ['TL', 'TR']]) { const q = TARGET[a]; TARGET[b] = { j: q.j > HEAD ? q.j + 1 : q.j, p: [q.p[0], q.p[1], -q.p[2]], r: [-q.r[0], -q.r[1], q.r[2]], f: q.f, w: q.w.map(x => x + .035), a: [q.a[0], q.a[1], -q.a[2]] }; }
    return TARGET;
  }
  const NAMES = ['NL', 'HL', 'DL', 'EL', 'LL', 'TL', 'RF', 'RB', 'FL', 'NR', 'HR', 'DR', 'ER', 'LR', 'TR'];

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

  const steel = new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .34, envMapIntensity: 1.15 }), inner = new T.MeshStandardMaterial({ color: '#23272d', metalness: .5, roughness: .55, side: T.BackSide }), glow = new T.MeshBasicMaterial({ color: '#59d4ff', fog: false });
  const kits = {};

  const duty = run => .62 - run * .29;                    // 한 걸음 중 발이 땅에 닿아 있는 비율
  // o: 눈빛과 쇠의 색을 바꿀 때 { eye, metal }
  function make(car, type, o = {}) {
    const K = CARS[type], hw = K.W / 2, box = new T.Box3(); for (const m of car.hull.children.filter(m => m.geometry)) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
    const H = Math.min(box.max.y, 2.6), S = Math.max(.82, Math.min(1.3, Math.cbrt(K.L * K.W * H / 13))), tree = plan(type, hw, H), off = car.hull.position.y, kit = kits[type] = kits[type] || mech(type), st = STYLE[type], TARGET = targets(st), steelM = steel.clone(), glowM = glow.clone(), WX = [st.wide, st.arm, st.leg], thick = kit.map(e => e.j >= TH ? st.leg : e.j >= UA ? st.arm : 1); steelM.color.set(o.metal || st.metal); glowM.color.set(o.eye || st.eye);
    const grp = new T.Group(), nP = NAMES.length, bones = [], N = nP + kit.length; for (let i = 0; i < N; i++) { const b = new T.Bone(); b.matrixAutoUpdate = false; bones.push(b); }
    const skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4())), bb = NAMES.map(() => new T.Box3()), own = [];
    const mesh = (g, m, cast) => { const s = new T.SkinnedMesh(g, m); s.bindMode = 'detached'; s.bind(skel, new T.Matrix4()); s.frustumCulled = false; s.castShadow = cast; grp.add(s); own.push(g); return s; };
    const skin = (g, idx) => { const I = new Uint16Array(idx.length * 4), w = new Float32Array(idx.length * 4); idx.forEach((b, i) => { I[i * 4] = b; w[i * 4] = 1; }); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); return g; };
    // 차 조각
    const v = V();
    for (const m of car.hull.children.filter(m => m.geometry)) {
      const lists = NAMES.map(() => []), { A, sz } = slice(m.geometry, tree, off, lists), n = lists.reduce((s, l) => s + l.length, 0); if (!n) continue;
      const out = A.map(a => new Float32Array(n * a[2])), idx = []; let i = 0;
      lists.forEach((l, b) => { for (const p of l) { let k = 0; A.forEach((a, q) => { for (let j = 0; j < a[2]; j++) out[q][i * a[2] + j] = p[k++]; }); if (Math.abs(p[2]) < hw * 1.05) bb[b].expandByPoint(v.set(p[0], p[1], p[2])); idx.push(b); i++; } });
      const g = new T.BufferGeometry(); A.forEach((a, q) => g.setAttribute(a[0], new T.BufferAttribute(out[q], a[2]))); skin(g, idx); mesh(g, m.material, m.castShadow); if (n > 400) { const s = mesh(g, inner, false); s.renderOrder = -1; }
    }
    // 기계
    for (const [k, mat] of [['s', steelM], ['p', car.hull.children[0].material], ['g', glowM]]) {
      const parts = [], idx = []; kit.forEach((e, i) => e[k].forEach(([g, c]) => { const q = g.index ? g.toNonIndexed() : g; parts.push([q, c]); for (let n = 0; n < q.attributes.position.count; n++) idx.push(nP + i); })); const g = merge(parts); mesh(skin(g, idx), mat, k !== 'g');
    }
    const med = a => a.slice().sort((x, y) => x - y)[1], one = V(1, 1, 1);
    const piece = NAMES.map((n, i) => {
      if (bb[i].isEmpty()) return null; const t = TARGET[n], c = bb[i].getCenter(V()), d = bb[i].getSize(V()), r = t.f.map((f, k) => f * S / Math.max(.05, d.getComponent(k))), u = med(r), s = r.map(x => Math.min(1.1, Math.max(u * .7, Math.min(u * 1.35, x))));
      return { t, c, s: V(...s), q: Q(...t.r), pop: V(c.x * .35, c.y - H * .45, c.z * 1.6).normalize().multiplyScalar(.09), inv: new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z) };
    });
    // 바퀴: 앞은 어깨 뒤, 뒤는 종아리 바깥
    const wh = car.wheels.filter(w => w.parent === car.root).map((w, i) => { const z = Math.sign(w.position.z), r = w.userData.r, k = Math.min(1, .36 * S / r), side = z < 0 ? 0 : 1; return { w, c: w.position.clone(), s: V(k, k, k), t: i < 2 ? { j: CH, p: [-.52, .78, z * 1.02 * st.wide], w: [.34, .76], a: [-.2, .5, z * .9] } : i < 4 ? { j: SH + side, p: [-.16 * st.leg, -.86, z * (.38 * st.leg + .03)], w: [.13, .46], a: [-.15, 0, z * .3] } : { j: TH + side, p: [-.1, -.5, z * .38 * st.leg], w: [.2, .6], a: [-.3, .1, z * .5] }, q: Q(0, i < 2 ? z * .5 : 0, 0), pop: V(0, 0, z * .15) }; });

    const J = Array.from({ length: NJ }, () => ({ p: V(), q: new T.Quaternion() })), kq = kit.map(e => ({ r: Q(...(e.f.r || [0, 0, 0])), p: V(...(e.f.p || [0, 0, 0])) })), ID = new T.Quaternion();
    const a = V(), b = V(), c = V(), q = new T.Quaternion(), q2 = new T.Quaternion(), m = new T.Matrix4(), m2 = new T.Matrix4(), X = V(), Y = V(), Zz = V(), sc = V(), rearX = -K.base / 2, CP = V(), CQ = new T.Quaternion(), UP = V(0, 1, 0);
    const child = (j, o, x, y, z, r) => { J[j].p.set(x, y, z).applyQuaternion(J[o].q).add(J[o].p); J[j].q.copy(J[o].q).multiply(r); };
    const limb = (j, from, dir, fwd) => { Y.copy(dir).negate(); X.copy(fwd).addScaledVector(Y, -fwd.dot(Y)).normalize(); Zz.crossVectors(X, Y); m.makeBasis(X, Y, Zz); J[j].p.copy(from); J[j].q.setFromRotationMatrix(m); };
    // 한 걸음 주기에서 발의 자리. 발꿈치로 딛고, 발바닥이 붙고, 발끝으로 밀어 낸 뒤 무릎을 접어 앞으로 보낸다. [앞뒤, 높이(드는 정도), 발목 각도]
    const ease = k => k * k * (3 - 2 * k), herm = (k, a, b, u, v) => { const k2 = k * k, k3 = k2 * k; return a * (2 * k3 - 3 * k2 + 1) + u * (k3 - 2 * k2 + k) + b * (3 * k2 - 2 * k3) + v * (k3 - k2); }, foot = (ph, d, run) => {
      let p = (ph / (2 * Math.PI)) % 1; if (p < 0) p += 1; const on = .26 - run * .2, off = -.62 - run * .25;
      if (p < d) { const k = p / d, w = cl((k - .58) / .42); return [1 - 2 * k, 0, k < .22 ? on * (1 - ease(k / .22)) : off * w * w]; }
      const k = (p - d) / (1 - d), r = (1 - d) / d, m = -2 * r * .85;   // 땅에서 떨어질 때와 닿을 때의 속도를 이어 준다
      return [herm(k, -1, 1, m, m), (1 - Math.cos(2 * Math.PI * Math.pow(k, .8))) / 2, k < .65 ? herm(k / .65, off, .14, off * 4.76 * r * .65 * .6, 0) : .14 + (on - .14) * ease((k - .65) / .35)];
    };
    // 발목 각도에 따라 발끝이나 발꿈치를 축으로 굴릴 때 발목이 옮겨 가는 만큼
    const roll = r => { const x = r < 0 ? .6 : -.24, y = -.31, c = Math.cos(r), s = Math.sin(r); return [x - (x * c - y * s), y - (x * s + y * c)]; };

    // 디딘 발은 땅의 그 자리에 붙들어 둔다. 어긋난 만큼은 발을 들어 옮기는 동안 되돌린다. w: 로봇이 선 자리와 방향
    const hold = [0, 1].map(() => ({ x: 0, z: 0, a: 0, on: false, lx: 0, ly: 0, la: 0 })); let was = 0;
    const plant = (h, down, ix, iz, w, k) => {
      const c = Math.cos(w.a), n = Math.sin(w.a);
      if (!down) { h.on = false; h.x *= k; h.z *= k; h.a *= k; return; }
      if (!h.on) { const X = ix + h.x, Z = iz + h.z; h.on = true; h.lx = w.x + X * c - Z * n; h.ly = w.y + X * n + Z * c; h.la = w.a - h.a; return; }
      const dx = h.lx - w.x, dy = h.ly - w.y; h.x = dx * c + dy * n - ix; h.z = -dx * n + dy * c - iz; h.a = w.a - h.la; h.a = Math.atan2(Math.sin(h.a), Math.cos(h.a));
      const d = Math.hypot(h.x, h.z), M = .75 * S; if (d > M || Math.abs(h.a) > .7) { h.x *= Math.min(1, M / d); h.z *= Math.min(1, M / d); h.a = Math.max(-.7, Math.min(.7, h.a)); h.on = false; }
    };
    // t: 변신 정도, g: { ph 걸음 위상, A 보폭, step 발 드는 정도, run 0 걷기 1 뛰기, time, lean, yaw, roll }
    function pose(t, g) {
      const e = (.36 + .64 * win(t, .1, .74)) * S, live = win(t, .84, 1), A = g.A * live, lift = Math.max(g.step, Math.min(1, g.A * 1.5)) * live, run = (g.run || 0) * live, rl = (g.roll || 0) * live, dt = duty(run), br = Math.sin(g.time * 1.7) * live * (1 - lift), f = [foot(g.ph, dt, run), foot(g.ph + Math.PI, dt, run)];
      // 몸통: 디딘 다리 쪽으로 무게가 실리고, 골반과 어깨는 서로 반대로 돈다. 걸을 때는 다리가 곧게 선 순간에 가장 높고, 뛸 때는 그때 가장 낮다
      const mid = g.ph - Math.PI * dt, wt = Math.cos(mid) * lift, up = Math.cos(2 * mid), down = (g.down || 0) * live, air = (g.air || 0) * live, hk = g.hit >= 0 ? g.hit : 1, hw1 = kf(hk, [[0, 0], [.14, 1], [.72, 1], [1, 0]]) * live, blow = kf(hk, [[0, 0], [.26, -.75], [.46, 1.52], [.62, 1.45], [1, 0]]), hb = kf(hk, [[0, 1.2], [.26, 2.1], [.46, .12], [.62, .15], [1, .5]]), side1 = g.arm ? 1 : -1, late = Math.cos(2 * mid - .9), tw = Math.cos(g.ph) * A, tw2 = Math.cos(g.ph - .35) * A, idle = Math.sin(g.time * .55) * live * (1 - lift);
      const lean = kf(t, [[0, -1.25], [.14, -1.32], [.5, -.62], [.7, .14], [.86, -.3], [1, 0]]) - g.lean * live - run * .24 - lift * .03 - down * 1.05 - hw1 * Math.max(0, blow) * .12, bob = lift * ((1 - run) * (.075 * up - .01) + run * (-.1 * up - .17));
      const el = Math.max(0, Math.min(.1, g.time - was)); was = g.time; const side = z => z * (.5 + .12 + (st.leg - 1) * .3 - .15 * lift) * S, home = z => (z < 0 ? .1 : -.1) * S * (1 - lift);
      for (const i of [0, 1]) { const h = hold[i], z = i ? 1 : -1; if (!g.w || live < 1 || air > 0) { h.on = false; h.x = h.z = h.a = 0; } else plant(h, f[i][1] === 0 || lift < .1, home(z) + f[i][0] * A * S, side(z), g.w, Math.exp(-el * f[i][1] * (13 + run * 10))); }
      let py = kf(t, [[0, .5], [.09, .42], [.4, 1.3], [.58, 1.95], [.72, 2.45], [.84, 2.18], [1, 2.75]]) * S * (1 + (st.tall - 1) * .9 * win(t, .3, .8)) + (bob - A * .06 + br * .012 - Math.abs(idle) * .015) * S;
      const px = kf(t, [[0, -.5], [.4, -.45], [.75, 0]]);
      if (live > 0) for (const i of [0, 1]) { const [fx, fy, r] = f[i], o = roll(r * lift * Math.min(1, .25 + A)), L = 2.45 * st.tall * .985, x = fx * A + o[0] * st.leg + hold[i].x / S, h = (.42 + o[1] * st.leg + fy * (.13 + A * .12 + run * .42) * lift + Math.sqrt(Math.max(.5, L * L - x * x))) * S, k = .025 * S; py -= live * k * Math.log(1 + Math.exp(Math.min(40, (py - h) / k))); } py -= down * 1.25 * S;   // 다리가 닿는 높이까지만

      J[PEL].p.set(px, py, (-wt * (.13 - run * .07) + idle * .07) * S); J[PEL].q.copy(Q(wt * .07 + idle * .03 + rl * .4, -tw * .2, lean * .45 + late * .02 * lift));
      child(ABD, PEL, 0, .52 * e, 0, Q(-wt * .05 - idle * .02 + rl * .3, tw2 * .16, lean * .3)); child(CH, ABD, 0, .55 * e, 0, Q(-wt * .075 - idle * .03 + rl * .3, tw2 * .32 + g.yaw * .16 * live + hw1 * side1 * (blow * .4) - (g.aim || 0) * live * .12, lean * .25 + br * .014 - late * .035 * lift));
      child(HEAD, CH, .04 * S, (.35 + .47 * win(t, .66, .84)) * S, 0, Q(wt * .05 - rl * .7, -tw2 * .26 + g.yaw * .32 * live + (1 - live) * Math.sin(t * 9) * .2 + Math.sin(g.time * .45) * .16 * live * (1 - lift), -lean * .7 - .04 + late * .02 * lift));
      for (const [i, z] of [[0, -1], [1, 1]]) {
        // 팔은 반대쪽 다리와 함께 나가고, 아래팔과 손은 조금씩 늦게 따라온다
        const ar = k => -(i ? -1 : 1) * Math.cos(g.ph - k) * Math.min(1, A), sw = ar(.2) * (.42 + run * .3), fl = Math.max(0, ar(.65)), wd = win(t, .2, .56), off = Math.sin(g.time * .8 + i * 2) * live * (1 - lift), pw = (i ? 1 : -1) === side1 ? hw1 : hw1 * .6, am = i ? (g.aim || 0) * live : 0, on = (v, p, q) => { v = v + (p - v) * pw; return v + (q - v) * am; }, hit = (i ? 1 : -1) === side1;
        child(UA + i, CH, -.02 * S, .5 * S * (.4 + .6 * wd), z * (.35 + .77 * wd * st.wide) * S, Q(-z * (kf(t, [[0, 0], [.3, .2], [.55, 1.05], [.78, .5], [1, .2]]) + br * .012 + off * .015 + run * .06) - rl * .3, z * (kf(t, [[0, 0], [.55, .5], [1, .12]]) + fl * .22), on(kf(t, [[0, .6], [.4, .9], [.62, .3], [.84, .75], [1, .02]]) + sw - run * .16 + off * .02 - down * .5, hit ? blow : .55, 1.52 + g.lean + run * .24)));
        child(FA + i, UA + i, 0, -.95 * e, 0, Q(0, -z * (.25 + fl * .25) * live, on(kf(t, [[0, 2.5], [.45, 2.1], [.7, .5], [.86, 1.15], [1, .42]]) + fl * (.4 + run * .15) + A * .12 + run * .8, hit ? hb : 1.9, .06)));
        child(HA + i, FA + i, 0, -.98 * e, 0, Q(0, -z * P2 * .75, .1 + ar(1.1) * .16 * (1 - run * .5)));
        // 다리: 발 자리를 먼저 정하고 무릎을 구한다. 뒷바퀴 자리에서 한 발씩 떼어 몸 아래로 옮긴다
        const sp = win(t, .3 + i * .16, .5 + i * .16), [fx, fy, fr0] = f[i], fr = fr0 * lift * Math.min(1, .25 + A), ro = roll(fr), ll = 1 + (st.tall - 1) * win(t, .3, .8), l1 = 1.15 * e * ll, l2 = 1.3 * e * ll; a.set(0, -.1 * e, z * (.3 + .2 * win(t, .1, .5)) * S).applyQuaternion(J[PEL].q).add(J[PEL].p);
        b.set((rearX + .1) * (1 - sp) + (z < 0 ? .1 : -.1) * S * sp * live * (1 - lift) + (fx * A + ro[0] * (st.leg)) * S + hold[i].x, (.32 + Math.sin(sp * Math.PI) * .42 + ro[1] * st.leg + fy * (.13 + A * .12 + run * .42) * lift + air * (i ? .75 : .4)) * S, z * (.5 + (.12 + (st.leg - 1) * .3 - .15 * lift) * sp) * S + hold[i].z);
        c.copy(b).sub(a); let d = c.length(); const mx = (l1 + l2) * .997; c.divideScalar(d); if (d > mx) { d = mx; b.copy(a).addScaledVector(c, d); }
        const k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))); X.set(1, 0, z * .12 - hold[i].a * .6); const F = X.clone().addScaledVector(c, -X.dot(c)).normalize(), dir = c.clone().multiplyScalar(Math.cos(k)).addScaledVector(F, Math.sin(k)), kn = a.clone().addScaledVector(dir, l1);
        limb(TH + i, a, dir, F.clone().multiplyScalar(Math.cos(k)).addScaledVector(c, -Math.sin(k))); const s2 = b.clone().sub(kn).normalize(), side = V().crossVectors(F, c.clone().negate()); limb(SH + i, kn, s2, V().crossVectors(s2, side).negate());
        J[FT + i].p.copy(b); J[FT + i].q.copy(Q(0, -z * .12 + hold[i].a, fr));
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
      kit.forEach((k, i) => { const u = snap(t, k.w[0], k.w[1]), j = J[k.j], s = (k.f.s + (1 - k.f.s) * u) * S * (k.j === HEAD ? 1.16 * st.head : 1); a.copy(kq[i].p).multiplyScalar((1 - u) * S).applyQuaternion(j.q).add(j.p); q.copy(kq[i].r).slerp(ID, u); q2.copy(j.q).multiply(q); if (u <= 0 && k.w[0] > .4 || t < .04) s0(i); else bones[nP + i].matrixWorld.compose(a, q2, sc.set(s * thick[i], s * (k.j >= FT ? thick[i] : k.j >= TH ? 1 + (st.tall - 1) * u : 1), s * thick[i])); });
    }
    const s0 = i => bones[nP + i].matrixWorld.makeScale(1e-4, 1e-4, 1e-4).setPosition(0, .5, 0);
    grp.visible = false; car.root.add(grp);
    const hide = car.root.children.filter(o => o !== grp && !car.wheels.includes(o) && o !== car.trailer);
    return {
      S, tall: 5.3 * S * (.5 + .5 * st.tall) + .2, grp, foot,
      set(t, g) {                                          // 0이면 원래 차 모형으로 되돌린다
        const on = t > 0; if (grp.visible && !on) for (const o of wh) { o.w.position.copy(o.c); o.w.quaternion.identity(); o.w.scale.set(1, 1, 1); } grp.visible = on; for (const o of hide) if (o === car.hull || on) o.visible = !on; if (!on) for (const o of hide) if (o.material && o.material.blending === T.AdditiveBlending && o.position.y === 0 && !o.userData.jet) o.visible = true;
        if (car.trailer) { const k = 1 - win(t, .02, .34); car.trailer.visible = k > .01; car.trailer.scale.set(Math.max(.01, k), Math.max(.01, k), Math.max(.01, k)); } if (on) pose(t, g);
      },
      free() { own.forEach(g => g.dispose()); steelM.dispose(); glowM.dispose(); skel.dispose(); }, info: { J, bones }
    };
  }
  window.ROBOT = { make, duty };
})();
