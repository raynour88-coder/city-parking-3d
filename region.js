// 실제 지도를 바탕으로 한 넓은 지역(강동동). gangdong.js의 도로, 건물, 물길을 3D로 만들고, 가까운 장애물만 골라 준다
(function () {
  const T = THREE, { TYPES } = RULES, CELL = 40, CHUNK = 420;
  function makeRegion(D, kit) {
    const { merge, facade, box, cyl } = kit, root = new T.Group(), C = c => new T.Color(c);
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
    g.fillStyle = '#9fae95'; g.fillRect(x0 - 99, y0 - 99, 9e4, 9e4); ring(dong, '#86b562'); ring(water, '#4fa9cf');
    lines(r => r.c < 4, '#6b7179', 1); lines(r => r.c >= 4, '#3f444c', 2);

    // 바닥은 모두 높이 0에 두고 그리는 순서로 겹친다. 멀리서도 깜빡이지 않는다
    const flat = (geo, mat, order) => { mat.depthWrite = mat.depthTest = false; const m = new T.Mesh(geo, mat); m.renderOrder = order; m.receiveShadow = true; root.add(m); return m; };
    const lam = o => new T.MeshLambertMaterial(o);
    const area = ps => { const q = []; for (const p of ps) q.push([new T.ShapeGeometry(p.reduce((s, r, i) => { const v = r.map(([x, y]) => new T.Vector2(x, -y)); if (!i) return new T.Shape(v); s.holes.push(new T.Path(v)); return s; }, null)).rotateX(-Math.PI / 2), '#fff']); return merge(q); };
    const tile = (w, h, f, rx, ry, rot) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / rx, 1 / ry); t.rotation = rot; t.anisotropy = 4; t.encoding = T.sRGBEncoding; return t; };
    const paddy = tile(512, 512, x => { const cs = ['#8fae55', '#a8b765', '#7ea04c', '#b9b36c', '#93a95a', '#86a850', '#a39d62', '#7c9c4a']; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { x.fillStyle = cs[(i * 3 + j * 5) % 8]; x.fillRect(i * 128, j * 256, 128, 256); x.fillStyle = '#00000012'; for (let k = 0; k < 128; k += 8) x.fillRect(i * 128 + k, j * 256, 3, 256); x.strokeStyle = '#6f7d45'; x.lineWidth = 5; x.strokeRect(i * 128, j * 256, 128, 256); } }, 120, 160, -.5);
    const soil = tile(256, 256, x => { x.fillStyle = '#a9b07c'; x.fillRect(0, 0, 256, 256); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 500; i++) { x.fillStyle = ['#b8b48a', '#98a56c', '#a29f78', '#8fa062'][i % 4]; x.fillRect(r() * 256, r() * 256, 4 + r() * 16, 3 + r() * 9); } }, 60, 60, 0);
    const plane = (y0, y1, map, o) => { const a = 9000, geo = new T.PlaneGeometry(a * 2, y1 - y0).rotateX(-Math.PI / 2).translate(0, 0, (y0 + y1) / 2), p = geo.attributes.position, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); flat(geo, lam({ map, color: '#8f8f8f' }), o); };
    plane(-12000, D.south, paddy, -30); plane(D.south, 12000, soil, -30);
    flat(area(water.map(p => p)), lam({ color: '#1f5670' }), -28);

    // 도로 리본. 구역별로 묶어 보이는 곳만 그린다
    const chunks = {}, slot = (x, y, k) => { const id = Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK), c = chunks[id] || (chunks[id] = {}); return c[k] || (c[k] = []); };
    const ribbon = (p, w, y = 0, up) => {
      const P = [], N = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = [q[0] - a[0], q[1] - a[1]], e = [b[0] - q[0], b[1] - q[1]], u = Math.hypot(...d) || 1, v = Math.hypot(...e) || 1, t = i === 0 ? [e[0] / v, e[1] / v] : i === p.length - 1 ? [d[0] / u, d[1] / u] : [d[0] / u + e[0] / v, d[1] / u + e[1] / v], l = Math.hypot(...t) || 1, k = i && i < p.length - 1 ? Math.min(1.6, 2 / l) : 1; return [-t[1] / l * k * w / 2, t[0] / l * k * w / 2]; });
      for (let i = 1; i < p.length; i++) { const [a, b, m, n] = [p[i - 1], p[i], N[i - 1], N[i]], A = [a[0] - m[0], y, a[1] - m[1]], B = [a[0] + m[0], y, a[1] + m[1]], E = [b[0] - n[0], y, b[1] - n[1]], F = [b[0] + n[0], y, b[1] + n[1]]; P.push(...A, ...B, ...F, ...A, ...F, ...E); if (up) P.push(...A, ...F, ...B, ...A, ...E, ...F); }
      const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(P, 3)); h.computeVertexNormals(); return h;
    };
    const cut = (r, a, b) => { const o = []; const at = s => pose(r, s); o.push(at(a)); for (let i = 0; i < r.p.length; i++) if (r.s[i] > a && r.s[i] < b) o.push(r.p[i]); o.push(at(b)); return o.map(q => Array.isArray(q) ? q : [q.x, q.y]); };
    const pose = (r, s) => { s = Math.max(0, Math.min(r.L, s)); let i = 1; while (i < r.p.length - 1 && r.s[i] < s) i++; const a = r.p[i - 1], b = r.p[i], k = (s - r.s[i - 1]) / (r.s[i] - r.s[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    const disc = (n, d) => new T.CircleGeometry(d / 2, 14).rotateX(-Math.PI / 2).translate(n.x, 0, n.y);
    for (const r of roads) for (let s = 0; s < r.L - .01; s += 200) {     // 긴 길은 200m씩
      const q = cut(r, s, Math.min(r.L, s + 200)), m = q[q.length >> 1], dirt = r.c === 0, col = dirt ? '#b7a983' : r.c === 4 ? '#7a7b7c' : r.c < 4 ? '#666b72' : '#4a4f57';
      slot(m[0], m[1], 'edge').push([ribbon(q, r.w), dirt ? '#a59771' : r.c > 4 ? '#e4e6e8' : '#8d9198']); slot(m[0], m[1], 'road').push([ribbon(q, r.w - (dirt ? .5 : .36)), col]);
    }
    nodes.forEach(n => { if (!n.e.length) return; const b = n.e.map(e => roads[e[0]]).sort((a, b) => b.w - a.w)[0], dirt = b.c === 0; slot(n.x, n.y, 'edge').push([disc(n, b.w), dirt ? '#a59771' : b.c > 4 ? '#e4e6e8' : '#8d9198']); slot(n.x, n.y, 'road').push([disc(n, b.w - (dirt ? .5 : .36)), dirt ? '#b7a983' : b.c === 4 ? '#7a7b7c' : b.c < 4 ? '#666b72' : '#4a4f57']); });
    for (const r of roads) {                                              // 중앙선. 교차로 앞에서 끊는다
      if (r.w < 6 || r.c === 0 || r.ow && r.w < 7.5) continue; const s0 = nodes[r.a].e.length > 2 ? 10 : 0, s1 = r.L - (nodes[r.b].e.length > 2 ? 10 : 0), dash = r.ow || r.w < 9;
      for (let s = s0; s < s1 - 1; s += dash ? 8 : 60) { const q = cut(r, s, Math.min(s1, s + (dash ? 3 : 60))), m = q[0]; slot(m[0], m[1], 'mark').push([ribbon(q, dash ? .13 : .16), r.ow ? '#eef0f2' : '#f2b632']); }
    }

    // 건물
    const tex = facade(), HOUSE = ['#e8ded0', '#d8d3c6', '#c9b79c', '#e3d3bd', '#d6dcd8'], ROOF = ['#b2543c', '#3f6f8e', '#4e7d57', '#8a5a3c', '#7a7f86'], SHED = ['#cfd6db', '#b9c6cf', '#dcd8cc', '#a9bccb', '#c4cdbf'], APT = ['#efeae0', '#e4e7ea', '#e9dfcd'];
    const wallMat = new T.MeshLambertMaterial({ vertexColors: true, map: tex.day, emissive: '#fff', emissiveMap: tex.night, emissiveIntensity: 0 }), plainMat = lam({ vertexColors: true });
    D.blds.forEach(([h10, k, d], n) => {
      const p = undo(d), h = h10 / 10, cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length; let ar = 0; p.forEach((q, i) => { const e = p[(i + 1) % p.length]; ar += q[0] * e[1] - e[0] * q[1]; }); if (ar < 0) p.reverse();
      const P = [], UV = [], K = [], Nn = [], col = C((k === 1 ? APT : k === 3 ? SHED : HOUSE)[n % (k === 1 ? 3 : 5)]), win = k < 3;
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, u = win ? l / 12 : 0, v = win ? h / 11.6 : 0;
        for (const [q, y, U, V] of [[a, 0, 0, 0], [b, h, u, v], [b, 0, u, 0], [a, 0, 0, 0], [a, h, 0, v], [b, h, u, v]]) { P.push(q[0], y, q[1]); Nn.push(nx, 0, ny); UV.push(U + .01, V + .01); K.push(col.r, col.g, col.b); }
        if (l > .5) solid({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: l, h: .4, a: Math.atan2(b[1] - a[1], b[0] - a[0]), kind: 'bld', tall: h });
      });
      { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); put(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 'roof', { p, top: h + (k === 1 ? 1.2 : .3) }); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); slot(cx, cy, 'wall').push(g);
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

    // 묶어서 장면에 넣기
    const flatM = () => lam({ vertexColors: true });
    const joinUV = L => { const n = L.reduce((s, g) => s + g.attributes.position.count, 0), out = new T.BufferGeometry(); for (const [k, z] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = new Float32Array(n * z); let o = 0; for (const g of L) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, z)); } return out; };
    const mats = { edge: flatM(), road: flatM(), mark: flatM() };
    for (const id in chunks) { const c = chunks[id]; for (const [k, o] of [['edge', -26], ['road', -24], ['mark', -22]]) if (c[k]) flat(merge(c[k]), mats[k], o); if (c.solid) { const m = new T.Mesh(merge(c.solid), plainMat); m.castShadow = m.receiveShadow = true; root.add(m); } if (c.wall) { const m = new T.Mesh(joinUV(c.wall), wallMat); m.castShadow = m.receiveShadow = true; root.add(m); } }

    // 나무, 비닐하우스, 세워 둔 차: 수천 개라 가까운 것만 그린다
    const crowd = (geo, mat, items, max, far, shade) => { const m = new T.InstancedMesh(geo, mat, max), M = new T.Matrix4(), S = new T.Vector3(); m.frustumCulled = false; m.castShadow = shade; m.count = 0; root.add(m); return (x, y) => { const L = []; for (const o of items) { const d = (o.x - x) ** 2 + (o.y - y) ** 2; if (d < far * far) L.push([d, o]); } if (L.length > max) { L.sort((a, b) => a[0] - b[0]); L.length = max; } L.forEach(([, o], i) => { M.makeRotationY(-o.a).scale(S.set(o.s * (o.l || 1), o.s, o.s)).setPosition(o.x, 0, o.y); m.setMatrixAt(i, M); }); m.count = L.length; m.instanceMatrix.needsUpdate = true; }; };
    const trees = []; for (let i = 0; i < D.trees.length; i += 3) { const t = { x: D.trees[i] / 10, y: D.trees[i + 1] / 10, s: D.trees[i + 2] / 10, a: i }; trees.push(t); solid({ x: t.x, y: t.y, w: .5, h: .5, a: 0, kind: 'tree', tall: t.s * 4.4 }); }
    const greens = D.green.map(([x, y, a, L]) => { const o = { x: x / 10, y: y / 10, a: a / 1000, s: 1, l: L / 40 }; solid({ x: o.x, y: o.y, w: L, h: 6.6, a: o.a, kind: 'green', tall: 3 }); return o; });
    const arch = new T.CylinderGeometry(3.3, 3.3, 40, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0), ap = arch.attributes.position; let low = 0; for (let i = 0; i < ap.count; i++) low = Math.min(low, ap.getY(i)); if (low < -1) arch.rotateX(Math.PI / 2); low = 0; for (let i = 0; i < ap.count; i++) low = Math.min(low, ap.getY(i)); if (low < -1) arch.rotateX(Math.PI); arch.scale(1, .95, 1); arch.computeVertexNormals();
    const hoop = [[arch, '#e3ebea']]; for (let i = -18; i <= 18; i += 6) hoop.push([new T.TorusGeometry(3.33, .05, 4, 10, Math.PI).rotateY(Math.PI / 2).scale(1, .95, 1).translate(i, 0, 0), '#9fb0b2']); for (const z of [1, -1]) hoop.push([box(.1, 2.1, 1.8, z * 20.05, 1.05, 0), '#7f9196']);
    const refresh = [crowd(kit.tree, lam({ vertexColors: true }), trees, 170, 210, true), crowd(merge(hoop), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), greens, 90, 420, true)];
    let rx = 1e9, ry = 1e9; const focus = (x, y) => { if (Math.hypot(x - rx, y - ry) < 25) return; rx = x; ry = y; for (const f of refresh) f(x, y); };

    // 지금 달리는 길
    const road = (x, y) => { const c = cell(x, y); let best = null, bd = 1e9; if (c) for (const { a, b, r } of c.seg) { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k) - r.w / 2; if (d < bd) { bd = d; best = r; } } return bd < 4 ? best : null; };

    // 교통: 길을 따라 오른쪽으로 달리다가 교차로에서 아무 길이나 고른다
    const wide = roads.map((r, i) => i).filter(i => roads[i].w >= 6.2 && roads[i].c >= 3 && roads[i].L > 25);
    const spot = (t, look) => { const r = roads[t.e], s = Math.max(0, Math.min(r.L, t.s + look)), q = pose(r, t.d > 0 ? s : r.L - s), a = t.d > 0 ? q.a : q.a + Math.PI, o = r.ow ? 0 : r.w / 4; return { x: q.x - Math.sin(a) * o, y: q.y + Math.cos(a) * o, a }; };
    const spawn = (t, x, y, near) => { for (let n = 0; n < 400; n++) { const e = wide[Math.floor(Math.random() * wide.length)], r = roads[e], s = Math.random() * r.L, q = pose(r, s), d = Math.hypot(q.x - x, q.y - y); if (d > near && d < 330) { t.e = e; t.d = r.ow || Math.random() < .5 ? 1 : -1; t.s = t.d > 0 ? s : r.L - s; Object.assign(t, spot(t, 0), { v: 8, stuck: 0, off: false }); return; } } t.off = true; t.x = t.y = 1e6; };
    const next = t => { const r = roads[t.e], n = nodes[t.d > 0 ? r.b : r.a], c = n.e.filter(([i, d]) => i !== t.e && roads[i].w >= 6 && roads[i].c >= 3 && !(roads[i].ow && d < 0)); const pick = c[Math.floor(Math.random() * c.length)]; if (pick) [t.e, t.d] = pick; else if (r.ow) return false; else t.d *= -1; t.s = 0; return true; };
    const drive = (t, dt, x, y) => {
      if (t.off) { if (Math.random() < .01) spawn(t, x, y, 130); return; }
      const far = Math.hypot(t.x - x, t.y - y); t.stuck = t.v < .4 ? t.stuck + dt : 0; if (far > 380 || (t.stuck > 7 && far > 25)) return spawn(t, x, y, 130);
      let r = roads[t.e]; t.s += t.v * dt; if (t.s > r.L) { const over = t.s - r.L; if (!next(t)) return spawn(t, x, y, 130); t.s = over; }
      const g = spot(t, 0), k = 1 - Math.exp(-4 * dt), ox = t.x, oy = t.y; t.x += (g.x - t.x) * k + Math.cos(g.a) * t.v * dt * (1 - k); t.y += (g.y - t.y) * k + Math.sin(g.a) * t.v * dt * (1 - k);
      const mx = t.x - ox, my = t.y - oy, h = Math.hypot(mx, my) > .02 ? Math.atan2(my, mx) : t.a; t.a += Math.atan2(Math.sin(h - t.a), Math.cos(h - t.a)) * (1 - Math.exp(-7 * dt));
    };

    // 동전: 큰길 위에 드문드문
    const coins = []; for (const i of wide) { const r = roads[i], q = spot({ e: i, d: 1, s: r.L / 2 }, 0); if (!coins.some(c => Math.hypot(c[0] - q.x, c[1] - q.y) < 260)) coins.push([q.x, q.y]); }
    const none = [];
    return {
      root, obs: (x, y) => { const c = cell(x, y); return c ? c.obs : none; }, slabs: (x, y) => { const c = cell(x, y); return c ? c.slab : none; },
      roof: (x, y, h) => { const c = cell(x, y); let t = 0; if (c) for (const r of c.roof) { if (r.top > h + .6 || r.top < t) continue; let on = false; for (let i = 0, j = r.p.length - 1; i < r.p.length; j = i++) { const [a, b] = r.p[i], [e, f] = r.p[j]; if (b > y !== f > y && x < (e - a) * (y - b) / (f - b) + a) on = !on; } if (on) t = r.top; } return t; }, ground, road, focus, drive, spawn, coins, marks: D.marks, map: { canvas: cv, px: PX, x: x0 - 2 * PX, y: y0 - 2 * PX }, stats: { roads: roads.length, W, H },
      night(n) { wallMat.emissiveIntensity = n * .9; }
    };
  }
  window.REGION = { makeRegion };
})();
