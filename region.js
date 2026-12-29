// 길 그물로 된 넓은 지역(강동동, 도둑잡기의 미로 골목). 도로, 건물, 물길을 3D로 만들고, 가까운 장애물만 골라 준다
(function () {
  const T = THREE, { TYPES } = RULES, CELL = 40, CHUNK = 420;
  function makeRegion(D, kit) {
    const { merge, box, cyl, look } = kit, root = new T.Group(), C = c => new T.Color(c);
    const undo = d => { const o = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; o.push([x / 10, y / 10]); } return o; };
    const zone = D.zone.map(p => p.map(undo)), water = D.water.map(p => p.map(undo)), dong = D.dong.map(p => p.map(undo));
    const roads = D.roads.map(([n, c, w, ow, a, b, d]) => { const p = undo(d), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { n: D.names[n], c, w: w / 10, ow, a, b, p, s, L: s[s.length - 1] }; });
    const nodes = []; for (let i = 0; i < D.nodes.length; i += 2) nodes.push({ x: D.nodes[i] / 10, y: D.nodes[i + 1] / 10, e: [] });
    roads.forEach((r, i) => { nodes[r.a].e.push([i, 1]); nodes[r.b].e.push([i, -1]); });

    // 칸별 색인: 장애물과 도로 조각
    const grid = new Map(), key = (i, j) => i * 100003 + j;
    const put = (x0, y0, x1, y1, kind, o) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) { const k = key(i, j); let g = grid.get(k); if (!g) grid.set(k, g = { obs: [], seg: [], roof: [], slab: [] }); g[kind].push(o); } };
    const solid = o => { const r = Math.hypot(o.w, o.h) / 2 + 4; put(o.x - r, o.y - r, o.x + r, o.y + r, 'obs', o); };
    for (const r of roads) for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], m = r.w / 2 + 6; put(Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, 'seg', { a, b, r }); }
    const deck = o => { const r = Math.hypot(o.w, o.h) / 2 + 4; put(o.x - r, o.y - r, o.x + r, o.y + r, 'slab', o); };
    const cell = (x, y) => grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));

    // 지면 종류를 칠한 그림: 작은 지도에도 쓰고, 물과 바깥을 막는 데도 쓴다
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of zone) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const PX = 3, cv = document.createElement('canvas'), W = cv.width = Math.ceil((x1 - x0) / PX) + 4, H = cv.height = Math.ceil((y1 - y0) / PX) + 4, g = cv.getContext('2d', { willReadFrequently: true });
    const base = () => { g.setTransform(1 / PX, 0, 0, 1 / PX, 2 - x0 / PX, 2 - y0 / PX); }, ring = (ps, c) => { g.fillStyle = c; for (const p of ps) { g.beginPath(); for (const r of p) { r.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } g.fill('evenodd'); } };
    const lines = (f, c, extra) => { g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; for (const r of roads) { if (!f(r)) continue; g.lineWidth = Math.max(PX, r.w + extra); g.beginPath(); r.p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } };
    base(); g.fillStyle = '#000'; g.fillRect(x0 - 99, y0 - 99, 9e4, 9e4); ring(zone, '#0f0'); ring(water, '#00f'); lines(() => 1, '#f00', 3);
    const px = g.getImageData(0, 0, W, H).data, kind = new Uint8Array(W * H); for (let i = 0; i < kind.length; i++) { const a = px[i * 4], b = px[i * 4 + 1], c = px[i * 4 + 2]; kind[i] = a > 90 ? 3 : c > 127 ? 2 : b > 127 ? 1 : 0; }
    const ground = (x, y) => { const i = Math.round((x - x0) / PX + 1.5), j = Math.round((y - y0) / PX + 1.5); return i < 0 || j < 0 || i >= W || j >= H ? 0 : kind[j * W + i]; };   // 0 바깥, 1 땅, 2 물, 3 도로
    g.fillStyle = '#9fae95'; g.fillRect(x0 - 99, y0 - 99, 9e4, 9e4); ring(dong, D.pave ? '#b7b1a4' : '#86b562'); ring(water, '#4fa9cf');
    lines(r => r.c < 4, '#6b7179', 1); lines(r => r.c >= 4, '#3f444c', 2);

    // 바닥은 모두 높이 0에 두고 그리는 순서로 겹친다. 멀리서도 깜빡이지 않는다
    const flat = (geo, mat, order) => { mat.depthWrite = mat.depthTest = false; const m = new T.Mesh(geo, mat); m.renderOrder = order; m.receiveShadow = true; root.add(m); return m; };
    const lam = o => new T.MeshLambertMaterial(o);
    const area = (ps, k = 6) => { const q = []; for (const p of ps) q.push([new T.ShapeGeometry(p.reduce((s, r, i) => { const v = r.map(([x, y]) => new T.Vector2(x, -y)); if (!i) return new T.Shape(v); s.holes.push(new T.Path(v)); return s; }, null)).rotateX(-Math.PI / 2), '#fff']); return uvw(merge(q), k); };
    const tile = (w, h, f, rx, ry, rot) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / rx, 1 / ry); t.rotation = rot; t.anisotropy = 4; t.encoding = T.sRGBEncoding; return t; };
    const paddy = tile(512, 512, x => { const cs = ['#8f9c62', '#c0b478', '#6f8250', '#cdb27a', '#a3a56c', '#7d8f55', '#b89a6c', '#93a35c']; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { x.fillStyle = cs[(i * 3 + j * 5) % 8]; x.fillRect(i * 128, j * 256, 128, 256); x.fillStyle = '#0000001f'; for (let k = 0; k < 128; k += 4) x.fillRect(i * 128 + k, j * 256, 2, 256); x.strokeStyle = '#8c8762'; x.lineWidth = 3; x.strokeRect(i * 128, j * 256, 128, 256); } }, 120, 160, -.5);
const soil = tile(512, 512, x => { const cs = ['#8b9a5c', '#a5906c', '#75895a', '#b7a37c', '#94a468', '#66804e', '#ab9a70', '#839556', '#9b8562', '#8a9e60', '#b4ac7a', '#6f8552']; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const X = i * 128, Y = j * 171, c = (i * 5 + j * 7) % 12; x.fillStyle = cs[c]; x.fillRect(X, Y, 128, 171); x.fillStyle = '#0000001c'; if (c % 3) { for (let k = 0; k < 128; k += 8) x.fillRect(X + k, Y, 4, 171); } else for (let k = 0; k < 171; k += 9) x.fillRect(X, Y + k, 128, 4); x.strokeStyle = '#a3966e'; x.lineWidth = 4; x.strokeRect(X, Y, 128, 171); } }, 110, 110, 0);
const uvw = (g, k) => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / k; u[i * 2 + 1] = -p.getZ(i) / k; } g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g; };
    const white = g => { g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
    paddy.repeat.set(1, 1); paddy.rotation = 0; soil.repeat.set(1, 1);
    // 논과 밭: 풀 무늬 위에 논배미 색을 곱한다
    const plane = (y0, y1, map, fs, o) => { const geo = new T.PlaneGeometry(18000, y1 - y0, 60, 40).rotateX(-Math.PI / 2).translate(0, 0, (y0 + y1) / 2); flat(white(uvw(geo, 3)), look.grass(map, fs), o); };
    plane(-12000, D.south, paddy, new T.Vector2(3 / 120, 3 / 160), -30); plane(D.south, 12000, soil, new T.Vector2(3 / 110, 3 / 110), -30);
    if (D.pave) flat(area(dong), lam({ color: '#a39d92' }), -29);   // 도시 바닥
    flat(area(water.map(p => p)), new T.MeshStandardMaterial({ color: '#3b5a5c', roughness: .09, metalness: .3, envMapIntensity: 1.3, normalMap: look.bumps(look.noise(256, 8, 4), 256, 6), normalScale: new T.Vector2(.18, .18) }), -28);

    // 도로 리본. 구역별로 묶어 보이는 곳만 그린다
    const chunks = {}, slot = (x, y, k) => { const id = Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK), c = chunks[id] || (chunks[id] = {}); return c[k] || (c[k] = []); };
    const ribbon = (p, w, y = 0, up) => {
      const P = [], N = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = [q[0] - a[0], q[1] - a[1]], e = [b[0] - q[0], b[1] - q[1]], u = Math.hypot(...d) || 1, v = Math.hypot(...e) || 1, t = i === 0 ? [e[0] / v, e[1] / v] : i === p.length - 1 ? [d[0] / u, d[1] / u] : [d[0] / u + e[0] / v, d[1] / u + e[1] / v], l = Math.hypot(...t) || 1, k = i && i < p.length - 1 ? Math.min(1.6, 2 / l) : 1; return [-t[1] / l * k * w / 2, t[0] / l * k * w / 2]; });
      for (let i = 1; i < p.length; i++) { const [a, b, m, n] = [p[i - 1], p[i], N[i - 1], N[i]], A = [a[0] - m[0], y, a[1] - m[1]], B = [a[0] + m[0], y, a[1] + m[1]], E = [b[0] - n[0], y, b[1] - n[1]], F = [b[0] + n[0], y, b[1] + n[1]]; P.push(...A, ...B, ...F, ...A, ...F, ...E); if (up) P.push(...A, ...F, ...B, ...A, ...E, ...F); }
      const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(P, 3)); h.computeVertexNormals(); return h;
    };
    const cut = (r, a, b) => { const o = []; const at = s => pose(r, s); o.push(at(a)); for (let i = 0; i < r.p.length; i++) if (r.s[i] > a && r.s[i] < b) o.push(r.p[i]); o.push(at(b)); return o.map(q => Array.isArray(q) ? q : [q.x, q.y]); };
    const pose = (r, s) => { s = Math.max(0, Math.min(r.L, s)); let i = 1; while (i < r.p.length - 1 && r.s[i] < s) i++; const a = r.p[i - 1], b = r.p[i], k = (s - r.s[i - 1]) / (r.s[i] - r.s[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    // near1은 가장 가까운 포장도로와 그 위의 자리
    const paved = r => r.c >= 3 && r.w >= 5, near1 = (x, y, ok = paved) => { let b = null, bd = 1e9; roads.forEach((r, i) => { if (!ok(r)) return; for (let k = 1; k < r.p.length; k++) { const p = r.p[k - 1], q = r.p[k], dx = q[0] - p[0], dy = q[1] - p[1], f = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - p[0] - dx * f, y - p[1] - dy * f); if (d < bd) { bd = d; b = { i, r, s: r.s[k - 1] + f * (r.s[k] - r.s[k - 1]) }; } } }); return b; };
    // 주유소: 실제 주소의 자리(낙동북로 65, 142). u는 길을 따라 앞, v는 길 가운데에서 오른쪽으로 잰 거리
    const PUMP = (D.pave ? [] : [['낙동북로 65 주유소', 1537.2, -4242.7, 16.4, 0], ['낙동북로 142 주유소', 2229, -3946.4, 25, 1]]).map(([name, x, y, deep, office]) => { const n = near1(x, y, r => r.c === 7), q = pose(n.r, n.s), c = Math.cos(q.a), s = Math.sin(q.a), at = (u, v) => [q.x + c * u - s * v, q.y + s * u + c * v], [gx, gy] = at(0, 9.8); return { name, a: q.a, at, deep, office, x: gx, y: gy, l: 12, w: 4, in: (X, Y, m = 0) => { const u = (X - q.x) * c + (Y - q.y) * s, v = (Y - q.y) * c - (X - q.x) * s; return Math.abs(u) < 21 + m && v > 4 - m && v < deep + m; } }; }), pumpAt = (x, y, m) => PUMP.some(p => p.in(x, y, m));
    const disc = (n, d) => new T.CircleGeometry(d / 2, 14).rotateX(-Math.PI / 2).translate(n.x, 0, n.y);
    const bare = (x, y) => !D.pave && ground(x, y) === 1 && !pumpAt(x, y, 1) && ground(x + 2.6, y) !== 3 && ground(x - 2.6, y) !== 3 && ground(x, y + 2.6) !== 3 && ground(x, y - 2.6) !== 3;
    const near = {}; for (const [, , d] of D.blds) { const p = undo(d)[0], i = Math.floor(p[0] / 50), j = Math.floor(p[1] / 50); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (i + a) + ',' + (j + b); near[k] = (near[k] || 0) + 1; } }
    for (const r of roads) for (let s = 0; s < r.L - .01; s += 200) {     // 긴 길은 200m씩
      const q = cut(r, s, Math.min(r.L, s + 200)), m = q[q.length >> 1], dirt = r.c === 0, col = dirt ? '#fff' : r.c === 4 ? '#e9e7e2' : r.c < 4 ? '#fff' : '#d2d5da', town = !dirt && r.w >= 5.5 && (near[Math.floor(m[0] / 50) + ',' + Math.floor(m[1] / 50)] || 0) > 1;
      if (!dirt) slot(m[0], m[1], town ? 'walk' : 'verge').push([ribbon(q, r.w + (town ? 5 : 1.1)), town ? '#f0eee8' : '#c9c4b8']);
      slot(m[0], m[1], dirt ? 'soil' : 'edge').push([ribbon(q, r.w), dirt ? '#cfc6a8' : r.c > 4 ? '#e4e6e8' : '#a5a7a8']); slot(m[0], m[1], dirt ? 'soil' : 'road').push([ribbon(q, r.w - (dirt ? .5 : .36)), col]);
    }
    nodes.forEach(n => { if (!n.e.length) return; const b = n.e.map(e => roads[e[0]]).sort((a, b) => b.w - a.w)[0], dirt = b.c === 0; slot(n.x, n.y, dirt ? 'soil' : 'edge').push([disc(n, b.w), dirt ? '#cfc6a8' : b.c > 4 ? '#e4e6e8' : '#a5a7a8']); slot(n.x, n.y, dirt ? 'soil' : 'road').push([disc(n, b.w - (dirt ? .5 : .36)), dirt ? '#fff' : b.c === 4 ? '#e9e7e2' : b.c < 4 ? '#fff' : '#d2d5da']); });
    for (const r of roads) {                                              // 중앙선. 교차로 앞에서 끊는다
      if (r.w < 6 || r.c === 0 || r.ow && r.w < 7.5) continue; const s0 = nodes[r.a].e.length > 2 ? 10 : 0, s1 = r.L - (nodes[r.b].e.length > 2 ? 10 : 0), dash = r.ow || r.w < 9;
      for (let s = s0; s < s1 - 1; s += dash ? 8 : 60) { const q = cut(r, s, Math.min(s1, s + (dash ? 3 : 60))), m = q[0]; slot(m[0], m[1], 'mark').push([ribbon(q, dash ? .13 : .16), r.ow ? '#eef0f2' : '#f2b632']); }
    }

    // 건물
    const HOUSE = ['#f4ece0', '#fff', '#e6d8c2', '#f2e3d0', '#eef2f0'], ROOF = ['#96513f', '#4b6a80', '#55735b', '#7d5a45', '#74787d'], SHED = ['#e6ebee', '#c3d0d8', '#ece7da', '#9fb6c6', '#cbd3c4'], APT = ['#fff', '#f0f3f6', '#fbf0e0'];
    const plainMat = lam({ vertexColors: true }), fine = look.noise(256, 40, 3), rust = look.noise(256, 5, 4), tin = look.tex(look.pixels(256, (i, x, y) => { const v = 214 + Math.sin(x / 256 * 6.28318 * 16) * 26 + (fine[i] - .5) * 24, k = Math.max(0, rust[i] - .62) * 2.2 * (y / 256); return [v - k * 60, v - k * 105, v - k * 130]; }));
    const wallMats = { ...look.mats, tin: new T.MeshStandardMaterial({ map: tin, vertexColors: true, roughness: .55, metalness: .25 }) };
    D.blds.forEach(([h10, k, d], n) => {
      const p = undo(d), h = h10 / 10, cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length; let ar = 0; p.forEach((q, i) => { const e = p[(i + 1) % p.length]; ar += q[0] * e[1] - e[0] * q[1]; }); if (ar < 0) p.reverse();
      const P = [], UV = [], K = [], Nn = [], col = C((k === 1 ? APT : k === 3 ? SHED : HOUSE)[n % (k === 1 ? 3 : 5)]), win = k !== 3, skin = k === 1 ? 'apt' : k === 2 ? ['office', 'brick', 'villa', 'glass'][n % 4] : k === 3 ? 'tin' : n % 3 ? 'villa' : 'brick', nf = win ? Math.max(1, Math.round(h / 3)) : 0;
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, u = win ? Math.max(1, Math.round(l / 3.2)) / 4 : l / 4, v = win ? nf / 4 : h / 4;
        for (const [q, y, U, V] of [[a, 0, 0, 0], [b, h, u, v], [b, 0, u, 0], [a, 0, 0, 0], [a, h, 0, v], [b, h, u, v]]) { P.push(q[0], y, q[1]); Nn.push(nx, 0, ny); UV.push(U, V); const g0 = y ? 1 : .8; K.push(col.r * g0, col.g * g0, col.b * g0); }
        if (l > .5) solid({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: l, h: .4, a: Math.atan2(b[1] - a[1], b[0] - a[0]), kind: 'bld', tall: h });
      });
      { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); put(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 'roof', { p, top: h + (k === 1 ? 1.2 : .3) }); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); slot(cx, cy, 'wall_' + skin).push(g);
      const rc = k === 1 ? '#9aa0a5' : k === 2 ? '#b9bcb8' : ROOF[(n * 7) % 5], grow = k > 2 ? 1 + .5 / Math.sqrt(Math.abs(ar) / 2) : 1, v = p.map(([x, y]) => new T.Vector2(cx + (x - cx) * grow, -(cy + (y - cy) * grow)));
      slot(cx, cy, 'solid').push([new T.ExtrudeGeometry(new T.Shape(v), { depth: k === 1 ? 1.2 : .3, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, h, 0), rc]);
      if (k > 2) { const e = p.map((a, i) => [Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1]), i]).sort((a, b) => b[0] - a[0])[0], a = p[e[1]], b = p[(e[1] + 1) % p.length], an = Math.atan2(b[1] - a[1], b[0] - a[0]), dw = k === 3 ? 4 : 1.1, dh = k === 3 ? Math.min(h - 1, 4) : 2.1; if (e[0] > dw + 1) slot(cx, cy, 'solid').push([new T.BoxGeometry(dw, dh, .12).rotateY(-an).translate((a[0] + b[0]) / 2, dh / 2, (a[1] + b[1]) / 2), k === 3 ? '#5b6b78' : '#6a4a34']); }
    });

    // 고가도로와 철길: 위로 지나가는 풍경. 기둥은 부딪힌다
    for (const [n, w, h, d] of D.decks) { const p = undo(d); for (let i = 1; i < p.length; i += 6) { const q = p.slice(i - 1, i + 6), m = q[q.length >> 1]; if (q.length < 2) continue; const put = slot(m[0], m[1], 'solid'); put.push([ribbon(q, w, h, 1), '#6d7278']);
      for (let j = 1; j < q.length; j++) { const a = q[j - 1], b = q[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]); deck({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: l + 1, h: w, a: an, bot: h - 1.1, top: h }); for (const z of [1, -1]) put.push([new T.BoxGeometry(l + .3, 1.9, .35).translate(0, 0, z * w / 2).rotateY(-an).translate((a[0] + b[0]) / 2, h - .1, (a[1] + b[1]) / 2), '#c9ccca']); } } }
    for (const [x, y, a, o, h] of D.pillars) { const X = x / 10, Y = y / 10, A = a / 1000, put = slot(X, Y, 'solid'); for (const z of o ? [o, -o] : [0]) { const px = X - Math.sin(A) * z, py = Y + Math.cos(A) * z; put.push([cyl(.8, h - .8, px, (h - .8) / 2, py, 10), '#b9bdbb']); solid({ x: px, y: py, w: 1.5, h: 1.5, a: A, kind: 'post', tall: h - 1 }); } put.push([new T.BoxGeometry(1.7, 1, Math.max(6, o * 2 + 1.7)).rotateY(-A).translate(X, h - .9, Y), '#aeb3b1']); }

    // 표지판: 장소 이름과 길 이름
    const sign = (text, bg, w) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(10, 10, 492, 108); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 70; do x.font = `700 ${s}px "Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif`; while (x.measureText(text).width > 460 && (s -= 4) > 20); x.fillText(text, 256, 68); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.MeshBasicMaterial({ map: t, side: T.FrontSide }); };
    const stand = (x, y, a, text, bg, w) => { const m = sign(text, bg); for (const s of [0, Math.PI]) { const q = new T.Mesh(new T.PlaneGeometry(w, w / 4), m); q.position.set(x, 3.4, y); q.rotation.y = -a - Math.PI / 2 + s; q.translateZ(.06); root.add(q); } slot(x, y, 'solid').push([cyl(.07, 3.4, x, 1.7, y, 6), '#8b929b']); };
    const beside = (r, s, z) => { const q = pose(r, s); return { x: q.x - Math.sin(q.a) * z * (r.w / 2 + 1.6), y: q.y + Math.cos(q.a) * z * (r.w / 2 + 1.6), a: q.a }; };
    const seen = {}; for (const r of [...roads].sort((a, b) => b.L - a.L)) { if (!r.n || r.c < 2 || r.L < 60) continue; const m = pose(r, 14), L = seen[r.n] || (seen[r.n] = []); if (L.length > 4 || L.some(q => Math.hypot(q.x - m.x, q.y - m.y) < 500)) continue; for (const z of [1, -1]) { const q = beside(r, 14, z); if (ground(q.x, q.y) !== 2) { L.push(m); stand(q.x, q.y, q.a, r.n, '#1668b3', 3); break; } } }
    for (const [n, x, y, go, sx, sy, a] of D.marks) if (n !== '조정경기장길') { const q = { x: sx + Math.cos(a) * 22 - Math.sin(a) * 4.6, y: sy + Math.sin(a) * 22 + Math.cos(a) * 4.6 }; stand(q.x, q.y, a, n, '#1d7a46', 3.6); }

    // 주유소: 바닥, 지붕, 주유기, 사무실, 가격 간판
    const board = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return new T.MeshBasicMaterial({ map: t }); }, KR = '"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif';
    const band = board(512, 64, x => { x.fillStyle = '#e8702a'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#fff'; x.fillRect(0, 52, 512, 5); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 40px ${KR}`; x.fillText('주유소', 256, 28); });
    const price = board(256, 512, x => { x.fillStyle = '#12355b'; x.fillRect(0, 0, 256, 512); x.fillStyle = '#e8702a'; x.fillRect(0, 0, 256, 150); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 68px ${KR}`; x.fillText('주유소', 128, 78); x.font = `700 50px ${KR}`; x.fillText('휘발유', 128, 215); x.fillStyle = '#0a1420'; x.fillRect(18, 258, 220, 100); x.fillStyle = '#ffd12e'; x.font = `800 82px ${KR}`; x.fillText('1780', 128, 311); x.fillStyle = '#fff'; x.font = `600 34px ${KR}`; x.fillText('원 / L', 128, 395); x.fillText('24시간', 128, 460); });
    const floor = [], paint = [];
    for (const p of PUMP) {
      const tilt = (g, u, v) => { const [x, y] = p.at(u, v); return g.rotateY(-p.a).translate(x, 0, y); }, L = slot(p.x, p.y, 'solid'), add = (w, h, d, u, y, v, c) => L.push([tilt(new T.BoxGeometry(w, h, d).translate(0, y, 0), u, v), c]), hard = (w, d, u, v, tall) => { const [x, y] = p.at(u, v); solid({ x, y, w, h: d, a: p.a, kind: 'post', tall }); };
      const sheet = (w, d, u, v, c, to) => to.push([tilt(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), u, v), c]), face = (m, w, h, u, y, v, turn) => { const q = new T.Mesh(new T.PlaneGeometry(w, h), m), [x, z] = p.at(u, v); q.position.set(x, y, z); q.rotation.y = -p.a + turn; root.add(q); };
      sheet(40, p.deep - 4.5, 0, (p.deep + 4.5) / 2, '#aeb2b3', floor);
      for (const v of [-2, 2]) sheet(12, .16, 0, 9.8 + v, '#ffd12e', paint); for (const u of [-6, 6]) sheet(.16, 4.16, u, 9.8, '#ffd12e', paint);
      add(9, .18, 1.3, 0, .09, 13, '#c4c8c8'); for (const u of [-3.6, 3.6]) { add(.42, 6.2, .42, u, 3.1, 13, '#eef0f0'); hard(.5, .5, u, 13, 6.5); }
      for (const u of [-1.5, 1.5]) { add(1, 1.75, .62, u, 1.05, 13, '#f4f5f5'); add(1.04, .34, .66, u, 1.84, 13, '#e8702a'); add(.62, .36, .68, u, 1.4, 13, '#17222e'); add(.12, .5, .12, u + .6, 1.1, 12.82, '#1d2329'); add(.09, .16, .3, u + .6, 1.32, 12.66, '#3aa757'); hard(1.1, .8, u, 13, 2); }
      add(16, .75, 8.4, 0, 6.55, 11.2, '#f3f4f3'); add(15.2, .06, 7.6, 0, 6.15, 11.2, '#ffffff'); for (const u of [-4.5, 0, 4.5]) for (const v of [9, 13.2]) add(1.2, .05, .5, u, 6.11, v, '#fff6d8');
      face(band, 16, .75, 0, 6.55, 6.98, Math.PI); face(band, 16, .75, 0, 6.55, 15.42, 0); face(band, 8.4, .75, 8.02, 6.55, 11.2, Math.PI / 2); face(band, 8.4, .75, -8.02, 6.55, 11.2, -Math.PI / 2);
      add(.3, 4, 1.9, 15.5, 2.6, 13.8, '#12355b'); add(.2, .8, .3, 15.5, .4, 13.8, '#8b929b'); for (const s of [1, -1]) face(price, 1.9, 3.8, 15.5 + s * .17, 2.62, 13.8, s * Math.PI / 2); hard(.4, 2, 15.5, 13.8, 5);   // 전철 기둥에 가리지 않게 안쪽에 세운다
      if (p.office) { add(11, 3.3, 5, 0, 1.65, 21, '#eceae4'); add(11.4, .3, 5.4, 0, 3.45, 21, '#e8702a'); add(7.6, 1.7, .06, -1.2, 1.55, 18.48, '#3d5a6c'); add(1.3, 2.3, .06, 4, 1.15, 18.48, '#2c4454'); hard(11, 5, 0, 21, 3.6); }
    }
    if (floor.length) { flat(merge(floor), lam({ vertexColors: true }), -25); flat(merge(paint), lam({ vertexColors: true }), -21); }
    // 골목을 반쯤 막은 물건: [x, y, 각도, 길이, 폭, 높이, 색, 띠 색]
    for (const [x, y, a, w, h, tall, col, band2] of D.blocks || []) { const L = slot(x, y, 'solid'), put1 = (w, y0, t, h, c) => L.push([new T.BoxGeometry(w, t, h).rotateY(-a).translate(x, y0 + t / 2, y), c]); put1(w, 0, tall, h, col); put1(w + .04, tall * .62, tall * .2, h + .04, band2); solid({ x, y, w, h, a, kind: 'post', tall }); }

    // 묶어서 장면에 넣기
    const flatM = () => lam({ vertexColors: true });
    const joinUV = L => { const n = L.reduce((s, g) => s + g.attributes.position.count, 0), out = new T.BufferGeometry(); for (const [k, z] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = new Float32Array(n * z); let o = 0; for (const g of L) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, z)); } return out; };
    const mats = { verge: look.asphalt(), walk: look.paving(), soil: look.dirt(), edge: flatM(), road: look.asphalt(), mark: flatM() }, SZ = { walk: 1.6, soil: 2.4 };
    for (const id in chunks) { const c = chunks[id]; for (const [k, o] of [['verge', -27], ['walk', -26.5], ['soil', -26.2], ['edge', -26], ['road', -24], ['mark', -22]]) if (c[k]) flat(uvw(merge(c[k]), SZ[k] || 2.2), mats[k], o); if (c.solid) { const m = new T.Mesh(merge(c.solid), plainMat); m.castShadow = m.receiveShadow = true; root.add(m); } for (const k in wallMats) if (c['wall_' + k]) { const m = new T.Mesh(joinUV(c['wall_' + k]), wallMats[k]); m.castShadow = m.receiveShadow = true; root.add(m); } }

    // 나무, 비닐하우스, 세워 둔 차: 수천 개라 가까운 것만 그린다
    const crowd = (geo, mat, items, max, far, shade, tint) => { const m = new T.InstancedMesh(geo, mat, max), M = new T.Matrix4(), S = new T.Vector3(), col = new T.Color(); m.receiveShadow = !!shade; m.frustumCulled = false; m.castShadow = shade; m.count = 0; root.add(m); return (x, y) => { const L = []; for (const o of items) { const d = (o.x - x) ** 2 + (o.y - y) ** 2; if (d < far * far) L.push([d, o]); } if (L.length > max) { L.sort((a, b) => a[0] - b[0]); L.length = max; } L.forEach(([, o], i) => { M.makeRotationY(-o.a).scale(S.set(o.s * (o.l || 1), o.s, o.s)).setPosition(o.x, 0, o.y); m.setMatrixAt(i, M); if (tint) { const v = .82 + (o.a * 7 % 10) * .035; m.setColorAt(i, col.setRGB(v * (.9 + (o.a * 3 % 7) * .035), v, v * .92)); } }); if (tint && L.length) m.instanceColor.needsUpdate = true; m.count = L.length; m.instanceMatrix.needsUpdate = true; }; };
    const trees = []; for (let i = 0; i < D.trees.length; i += 3) { const t = { x: D.trees[i] / 10, y: D.trees[i + 1] / 10, s: D.trees[i + 2] / 10, a: i }; if (pumpAt(t.x, t.y, 2)) continue; trees.push(t); solid({ x: t.x, y: t.y, w: .5, h: .5, a: 0, kind: 'tree', tall: t.s * 4.4 }); }
    const greens = D.green.filter(([x, y]) => !pumpAt(x / 10, y / 10, 22)).map(([x, y, a, L]) => { const o = { x: x / 10, y: y / 10, a: a / 1000, s: 1, l: L / 40 }; solid({ x: o.x, y: o.y, w: L, h: 6.6, a: o.a, kind: 'green', tall: 3 }); return o; });
    const arch = new T.CylinderGeometry(3.3, 3.3, 40, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0), ap = arch.attributes.position; let low = 0; for (let i = 0; i < ap.count; i++) low = Math.min(low, ap.getY(i)); if (low < -1) arch.rotateX(Math.PI / 2); low = 0; for (let i = 0; i < ap.count; i++) low = Math.min(low, ap.getY(i)); if (low < -1) arch.rotateX(Math.PI); arch.scale(1, .95, 1); arch.computeVertexNormals();
    const hoop = [[arch, '#e3ebea']]; for (let i = -18; i <= 18; i += 6) hoop.push([new T.TorusGeometry(3.33, .05, 4, 10, Math.PI).rotateY(Math.PI / 2).scale(1, .95, 1).translate(i, 0, 0), '#9fb0b2']); for (const z of [1, -1]) hoop.push([box(.1, 2.1, 1.8, z * 20.05, 1.05, 0), '#7f9196']);
    const kinds = [trees.filter(t => t.a % 12 < 8), trees.filter(t => t.a % 12 >= 8)], refresh = [...[0, 1].flatMap(k => [crowd(look.woods[k][0], look.wood, kinds[k], 170, 260, true), crowd(look.woods[k][1], look.leaf, kinds[k], 170, 260, true, true)]), crowd(merge(hoop), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), greens, 90, 420, true)];
    let rx = 1e9, ry = 1e9; const focus = (x, y) => { if (Math.hypot(x - rx, y - ry) < 25) return; rx = x; ry = y; for (const f of refresh) f(x, y); };

    // 지금 달리는 길
    const road = (x, y) => { const c = cell(x, y); let best = null, bd = 1e9; if (c) for (const { a, b, r } of c.seg) { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k) - r.w / 2; if (d < bd) { bd = d; best = r; } } return bd < 4 ? best : null; };

    // 교통: 길을 따라 오른쪽으로 달리다가 교차로에서 아무 길이나 고른다
    const wide = roads.map((r, i) => i).filter(i => roads[i].w >= 6.2 && roads[i].c >= 3 && roads[i].L > 25);
    const spot = (t, look) => { const r = roads[t.e], s = Math.max(0, Math.min(r.L, t.s + look)), q = pose(r, t.d > 0 ? s : r.L - s), a = t.d > 0 ? q.a : q.a + Math.PI, o = r.ow ? 0 : r.w / 4; return { x: q.x - Math.sin(a) * o, y: q.y + Math.cos(a) * o, a }; };
    const spawn = (t, x, y, near) => { if (!(D.pave && t.k.L > 6)) for (let n = 0; n < 400; n++) { const e = wide[Math.floor(Math.random() * wide.length)], r = roads[e], s = Math.random() * r.L, q = pose(r, s), d = Math.hypot(q.x - x, q.y - y); if (d > near && d < 330) { t.e = e; t.d = r.ow || Math.random() < .5 ? 1 : -1; t.s = t.d > 0 ? s : r.L - s; Object.assign(t, spot(t, 0), { v: 8, stuck: 0, off: false }); return; } } t.off = true; t.x = t.y = 1e6; };
    const next = t => { const r = roads[t.e], n = nodes[t.d > 0 ? r.b : r.a], c = n.e.filter(([i, d]) => i !== t.e && roads[i].w >= 6 && roads[i].c >= 3 && !(roads[i].ow && d < 0)); const pick = c[Math.floor(Math.random() * c.length)]; if (pick) [t.e, t.d] = pick; else if (r.ow) return false; else t.d *= -1; t.s = 0; return true; };
    const drive = (t, dt, x, y) => {
      if (t.off) { if (Math.random() < .01) spawn(t, x, y, 130); return; }
      const far = Math.hypot(t.x - x, t.y - y); t.stuck = t.v < .4 ? t.stuck + dt : 0; if (far > 380 || (t.stuck > 7 && far > 25)) return spawn(t, x, y, 130);
      let r = roads[t.e]; t.s += t.v * dt; if (t.s > r.L) { const over = t.s - r.L; if (!next(t)) return spawn(t, x, y, 130); t.s = over; }
      const g = spot(t, 0), k = 1 - Math.exp(-4 * dt), ox = t.x, oy = t.y; t.x += (g.x - t.x) * k + Math.cos(g.a) * t.v * dt * (1 - k); t.y += (g.y - t.y) * k + Math.sin(g.a) * t.v * dt * (1 - k);
      const mx = t.x - ox, my = t.y - oy, h = Math.hypot(mx, my) > .02 ? Math.atan2(my, mx) : t.a; t.a += Math.atan2(Math.sin(h - t.a), Math.cos(h - t.a)) * (1 - Math.exp(-7 * dt));
    };

    // 택시: 길 찾기와 승강장
    // 길 오른쪽 가장자리의 정차 칸과 손님이 서는 자리. 모퉁이에서 16m는 띄운다. dir은 길을 그은 방향(1) 또는 반대(-1)
    const curb = (x, y, dir = 1) => { const n = near1(x, y, r => paved(r) && r.w >= 6 && r.L >= 40), q = pose(n.r, Math.max(16, Math.min(n.r.L - 16, n.s))), a = dir > 0 ? q.a : q.a + Math.PI, o = n.r.w / 2 - 1.7, u = n.r.w / 2 + .9; return { x: q.x - Math.sin(a) * o, y: q.y + Math.cos(a) * o, a: Math.atan2(Math.sin(a), Math.cos(a)), l: 12, w: 4, man: [q.x - Math.sin(a) * u, q.y + Math.cos(a) * u], road: n.r.n, ow: n.r.ow, at: [x, y], dir }; };
    // 찻길을 따라가는 가장 짧은 길. 일방통행을 지키고, 지금 보는 방향과 반대로 떠나거나 교차로에서 되돌아 나오면 멀게 친다
    const path = (x, y, a, g) => {
      const A = near1(x, y), B = near1(g.x, g.y), N = nodes.length, D1 = new Float64Array(N).fill(1e12), via = new Array(N).fill(null), done = new Uint8Array(N), H = [];
      const push = (d, n) => { let i = H.push([d, n]) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
      const qa = pose(A.r, A.s).a, turn = d => Math.cos((d > 0 ? qa : qa + Math.PI) - a) < -.2 ? 90 : 0, seg = (r, s, e) => { const o = [pose(r, s)].map(q => [q.x, q.y]); if (e > s) { for (let k = 0; k < r.p.length; k++) if (r.s[k] > s && r.s[k] < e) o.push(r.p[k]); } else for (let k = r.p.length; k--;) if (r.s[k] < s && r.s[k] > e) o.push(r.p[k]); const q = pose(r, e); o.push([q.x, q.y]); return o; };
      let best = 1e12, end = null; const gd = Math.cos(pose(B.r, B.s).a - g.a) > 0 ? 1 : -1;   // 승강장이 있는 쪽 차로로 다가간다
      if (A.i === B.i) { const d = B.s >= A.s ? 1 : -1; if (!(A.r.ow && d < 0)) { best = Math.abs(B.s - A.s) + turn(d) + (d !== gd ? 60 : 0); end = -1; } }
      const start = (n, d, c) => { if (c < D1[n]) { D1[n] = c; via[n] = [-1, d]; push(c, n); } }; start(A.r.b, 1, A.r.L - A.s + turn(1)); if (!A.r.ow) start(A.r.a, -1, A.s + turn(-1));
      while (H.length) { const [d, n] = pop(); if (done[n] || d > best) continue; done[n] = 1; const last = via[n][0] < 0 ? A.i : via[n][0];
        for (const [e, z] of nodes[n].e) { const r = roads[e], back = e === last ? 120 : 0; if (r.ow && z < 0 || !paved(r)) continue; if (e === B.i) { const c = d + back + (z > 0 ? B.s : r.L - B.s) + (z !== gd ? 60 : 0); if (c < best) { best = c; end = [n, z]; } } const m = z > 0 ? r.b : r.a, c = d + r.L + back + (r.w < 6 ? r.L * .5 : 0); if (c < D1[m]) { D1[m] = c; via[m] = [e, z, n]; push(c, m); } } }
      if (end === null) return null; if (end === -1) return seg(A.r, A.s, B.s); const parts = [seg(B.r, end[1] > 0 ? 0 : B.r.L, B.s)]; let n = end[0]; while (via[n][0] >= 0) { const [e, z, m] = via[n], r = roads[e]; parts.push(seg(r, z > 0 ? 0 : r.L, z > 0 ? r.L : 0)); n = m; } parts.push(seg(A.r, A.s, via[n][1] > 0 ? A.r.L : 0));
      const o = []; for (const s of parts.reverse()) for (const q of s) if (!o.length || Math.hypot(q[0] - o[o.length - 1][0], q[1] - o[o.length - 1][1]) > .3) o.push(q); return o;
    };

    // 걷는 사람: 길 가장자리를 따라간다. stroll은 새 자리, pace는 v미터 나아가고 향한 방향을 돌려준다(끝이거나 멀면 null)
    const edge = (p, s) => { const r = roads[p.re], q = pose(r, s), o = p.rz * (r.w / 2 + .9 + p.ro); return { x: q.x - Math.sin(q.a) * o, y: q.y + Math.cos(q.a) * o, a: q.a + (p.rd < 0 ? Math.PI : 0) }; };
    // 걸어도 되는 자리: 땅이거나 자기 길의 가장자리. 다른 큰길 위와 물, 건물 속은 안 된다
    const free = (p, x, y) => { const g = ground(x, y), c = cell(x, y); if (g % 2 === 0 || !c) return false; for (const { a, b, r } of c.seg) { if (r === roads[p.re] || r.w < 5.5) continue; const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k) < r.w / 2 + .3) return false; } return true; };
    const stroll = (p, x, y, min) => {
      p.on = false; for (let n = 0; n < 24; n++) {
        const a = Math.random() * 6.283, d = min + Math.random() * 95, c = cell(x + Math.cos(a) * d, y + Math.sin(a) * d); if (!c || !c.seg.length) continue; const e = roads.indexOf(c.seg[Math.floor(Math.random() * c.seg.length)].r), r = roads[e]; if (r.L < 20 || D.pave && r.w < 6) continue;
        p.re = e; p.rz = Math.random() < .5 ? 1 : -1; p.rd = Math.random() < .5 ? 1 : -1; p.ro = Math.random() * .7; let best = 1e9; for (let s = 5; s < r.L; s += 12) { const q = pose(r, s), m = Math.hypot(q.x - x, q.y - y); if (m > min && m < 130 && Math.random() < .5 && Math.abs(m - d) < best) { best = Math.abs(m - d); p.rs = s; } } if (best > 60) continue;
        const q = edge(p, p.rs); if (!free(p, q.x, q.y) || c.obs.some(o => Math.hypot(o.x - q.x, o.y - q.y) < Math.max(o.w, o.h) / 2 + .5)) continue; p.bx = q.x; p.by = q.y; p.a = q.a; p.on = true; return;
      }
    };
    const pace = (p, v, x, y) => {                        // v가 0이면 방향만 묻는다. 막히면 그 자리에서 돌아선다
      const r = roads[p.re]; if (v) { const s = p.rs + v * p.rd, q = edge(p, s); if (s < 1 || s > r.L - 1 || !free(p, q.x, q.y)) p.rd *= -1; else p.rs = s; }
      const q = edge(p, p.rs); if (Math.hypot(q.x - x, q.y - y) > 170) return null; p.bx = q.x; p.by = q.y; return q.a || 1e-6;
    };

    // 동전: 큰길 위에 드문드문
    const coins = []; for (const i of wide) { const r = roads[i], q = spot({ e: i, d: 1, s: r.L / 2 }, 0); if (!coins.some(c => Math.hypot(c[0] - q.x, c[1] - q.y) < 260)) coins.push([q.x, q.y]); }
    const none = [];
    return {
      root, obs: (x, y) => { const c = cell(x, y); return c ? c.obs : none; }, slabs: (x, y) => { const c = cell(x, y); return c ? c.slab : none; },
      roof: (x, y, h) => { const c = cell(x, y); let t = 0; if (c) for (const r of c.roof) { if (r.top > h + .6 || r.top < t) continue; let on = false; for (let i = 0, j = r.p.length - 1; i < r.p.length; j = i++) { const [a, b] = r.p[i], [e, f] = r.p[j]; if (b > y !== f > y && x < (e - a) * (y - b) / (f - b) + a) on = !on; } if (on) t = r.top; } return t; }, net: { roads, nodes, pose }, ground, bare, road, curb, path, focus, drive, spot, spawn, stroll, pace, coins, pumps: PUMP, marks: D.marks, map: { canvas: cv, px: PX, x: x0 - 2 * PX, y: y0 - 2 * PX }, stats: { roads: roads.length, W, H },
      night() {}
    };
  }
  window.REGION = { makeRegion };
})();
