// 주차 도시(미션 지도)의 겉모습: 길, 땅, 하늘, 건물, 나무. 무늬는 모두 여기서 그려 만든다. 충돌과 배치는 rules.js 그대로다.
(function () {
  const T = THREE, { box, cyl, merge, parked } = MODELS.kit, C = c => new T.Color(c);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], mixN = (a, b, k) => a + (b - a) * k, sat = v => v < 0 ? 0 : v > 1 ? 1 : v;

  // 이어 붙여도 표시가 안 나는 잡음. n칸 정사각형, 격자 cell개에서 시작해 oct번 겹친다
  function noise(n, cell, oct, gain = .5) {
    const out = new Float32Array(n * n); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, cell *= 2, amp *= gain) {
      const g = new Float32Array(cell * cell).map(rnd), X0 = new Uint16Array(n), X1 = new Uint16Array(n), F = new Float32Array(n); sum += amp;
      for (let i = 0; i < n; i++) { const u = i * cell / n, a = Math.floor(u), f = u - a; X0[i] = a % cell; X1[i] = (a + 1) % cell; F[i] = f * f * (3 - 2 * f); }
      for (let y = 0; y < n; y++) { const a = X0[y] * cell, b = X1[y] * cell, fy = F[y]; for (let x = 0; x < n; x++) { const p = g[a + X0[x]], q = g[a + X1[x]], r = g[b + X0[x]], s = g[b + X1[x]], t = p + (q - p) * F[x]; out[y * n + x] += amp * (t + (r + (s - r) * F[x] - t) * fy); } }
    }
    for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, color = true, wrap = true) => { const t = new T.CanvasTexture(c); if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (color) t.encoding = T.sRGBEncoding; return t; };
  const pixels = (n, f) => { const [c, x] = canvas(n, n), m = x.createImageData(n, n), d = m.data; for (let i = 0; i < n * n; i++) { const r = f(i, i % n, i / n | 0); d[i * 4] = r[0]; d[i * 4 + 1] = r[1]; d[i * 4 + 2] = r[2]; d[i * 4 + 3] = r.length > 3 ? r[3] : 255; } x.putImageData(m, 0, 0); return c; };
  const bumps = (h, n, k) => tex(pixels(n, (i, x, y) => { const dx = (h[y * n + (x + n - 1) % n] - h[y * n + (x + 1) % n]) * k, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * k, l = 127 / Math.hypot(dx, dy, 1); return [128 + dx * l, 128 + dy * l, 128 + l]; }), false);

  // ── 바닥 무늬 ──
  let grassT; const N = 512, macro = noise(256, 4, 5), macroT = tex(pixels(256, i => { const v = sat((macro[i] - .28) * 2.2) * 255; return [v, v, v]; }), false);
  // 가까이의 무늬가 멀리서 바둑판처럼 보이지 않게 큰 얼룩을 곱한다
  const ground = (map, normal, k, amt, field, fs) => { const m = new T.MeshLambertMaterial({ map, vertexColors: true, normalMap: normal || null }); if (normal) m.normalScale.set(k, k); m.onBeforeCompile = s => { WEATHER.hook(s); s.uniforms.mac = { value: macroT }; s.uniforms.amt = { value: amt }; if (field) { s.uniforms.fld = { value: field }; s.uniforms.fs = { value: fs }; s.fragmentShader = 'uniform sampler2D fld; uniform vec2 fs;\n' + s.fragmentShader; } s.fragmentShader = 'uniform sampler2D mac; uniform float amt;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float mk = texture2D(mac, vUv * .083).r * .6 + texture2D(mac, vUv * .021 + .37).r * .4; diffuseColor.rgb *= 1. + amt * (mk * 2. - 1.);' + (field ? ' vec2 fu = vec2(vUv.x * .878 - vUv.y * .479, vUv.x * .479 + vUv.y * .878); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.333))), diffuseColor.rgb, .4) * pow(texture2D(fld, fu * fs).rgb, vec3(1.1)) * 1.75;' : '')); }; m.customProgramCacheKey = () => 'ground' + (field ? 1 : 0); return m; };
  function asphalt() {
    const soft = noise(N, 6, 5), grit = noise(N, 128, 2, .8), h = grit.map((g, i) => g + (rnd() - .5) * .5);
    return ground(tex(pixels(N, i => { const s = h[i], v = 92 + (s - .5) * 46 + (soft[i] - .5) * 24, w = s > .98 ? 24 : 0; return [v + w, v + w, v + 3 + w]; })), bumps(h, N, .9), .32, .2);
  }
  function paving() {                                    // 보도블록 20×10cm 벽돌쌓기, 한 장에 1.6m
    const g = noise(N, 32, 4), big = noise(N, 4, 3), W = 64, H = 32, tone = new Float32Array(256).map(rnd), h = new Float32Array(N * N), id = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = y / H | 0, xx = (x + (r % 2) * W / 2) % N, c = xx / W | 0, e = Math.min(xx % W, W - 1 - xx % W, y % H, H - 1 - y % H); h[y * N + x] = Math.min(1, e / 3) + g[y * N + x] * .25; id[y * N + x] = (r * 8 + c) & 255; }
    return ground(tex(pixels(N, i => { const t = tone[id[i]], j = h[i] < .55 ? .55 : 1, v = (138 + t * 30 + (g[i] - .5) * 50 + (big[i] - .5) * 24) * j, red = t > .86 ? 1 : 0; return [v + 8 + red * 14, v + 2 - red * 18, v - 6 - red * 26]; })), bumps(h, N, 1.6), .7, .16);
  }
  function grass(field, fs) {
    const [c, x] = canvas(N, N), b = noise(N, 5, 5); x.drawImage(pixels(N, i => { const v = b[i]; return [80 + v * 38, 84 + v * 34, 54 + v * 22]; }), 0, 0);
    for (let i = 0; i < 15000; i++) { const X = rnd() * N, Y = rnd() * N, l = 4 + rnd() * 9, a = -1.57 + (rnd() - .5) * 1.8, q = rnd(); x.strokeStyle = q < .16 ? '#aaa06c' : q < .5 ? '#5a6a3c' : q < .85 ? '#76844c' : '#929c62'; x.globalAlpha = .55; x.lineWidth = 1 + rnd(); for (const ox of [0, X > N - 12 ? -N : X < 12 ? N : 0]) for (const oy of [0, Y > N - 12 ? -N : Y < 12 ? N : 0]) { x.beginPath(); x.moveTo(X + ox, Y + oy); x.lineTo(X + ox + Math.cos(a) * l, Y + oy + Math.sin(a) * l); x.stroke(); } }
    grassT = grassT || tex(c); return ground(grassT, null, 1, .3, field, fs);
  }
  function dirt() { const g = noise(N, 64, 3, .8), b = noise(N, 5, 4), h = g.map((v, i) => v + b[i]); return ground(tex(pixels(N, i => { const v = (g[i] - .5) * 60 + (b[i] - .5) * 50 + (rnd() - .5) * 16; return [166 + v, 143 + v, 110 + v]; })), bumps(h, N, 1.2), .7, .14); }
  function paintMat() {                                  // 닳은 도색: 군데군데 벗겨져 아스팔트가 비친다
    const a = noise(N, 60, 3, .8), b = noise(N, 6, 4), t = tex(pixels(N, i => { const v = 226 + (a[i] - .5) * 40; return [v, v, v, 255 * sat((a[i] * .55 + b[i] * .6 - .36) * 7) * .94]; }));
    return new T.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  // 길 위의 흔적 [바퀴 자국, 기름 얼룩, 금, 맨홀, 땜질]
  function marksTex() {
    const [c, x] = canvas(1280, 256), n = noise(256, 6, 5), at = (k, f) => { const m = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const [v, a] = f(i, (i % 256) / 128 - 1, (i / 256 | 0) / 128 - 1); m.data[i * 4] = m.data[i * 4 + 1] = m.data[i * 4 + 2] = v; m.data[i * 4 + 3] = a * 255; } x.putImageData(m, k * 256, 0); };
    at(0, (i, u, v) => [14, sat(Math.exp(-Math.pow((Math.abs(v) - .5) * 4.6, 2)) * .34 * (.55 + n[i] * .9)) * sat((1 - Math.abs(u)) * 6)]);
    at(1, (i, u, v) => [10, sat((.62 - Math.hypot(u, v) + (n[i] - .5) * 1.1) * 2.2) * .5]);
    at(2, () => [0, 0]); at(3, () => [0, 0]);
    at(4, (i, u, v) => { const e = Math.min(1 - Math.abs(u), 1 - Math.abs(v)); return [e < .05 ? 12 : 30, e < .012 ? 0 : e < .05 ? .75 : .42 + (n[i] - .5) * .3]; });
    x.strokeStyle = '#0c0d0e'; x.lineCap = 'round'; for (let k = 0; k < 3; k++) { let X = 522, Y = 60 + k * 66; while (X < 758) { const nx = X + 5 + rnd() * 9, ny = Math.max(12, Math.min(244, Y + (rnd() - .5) * 17)); x.lineWidth = 1 + rnd() * 1.8; x.globalAlpha = .75; x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke(); if (rnd() < .12) { x.lineWidth = 1; x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + 14, ny + (rnd() - .5) * 46); x.stroke(); } X = nx; Y = ny; } }
    x.globalAlpha = 1; x.save(); x.translate(896, 128); x.fillStyle = '#1b1c1e'; x.beginPath(); x.arc(0, 0, 118, 0, 7); x.fill(); x.fillStyle = '#47494b'; x.beginPath(); x.arc(0, 0, 106, 0, 7); x.fill(); x.fillStyle = '#2b2d2f'; for (let a = -5; a < 6; a++) for (let b = -5; b < 6; b++) if (Math.hypot(a, b) < 5) x.fillRect(a * 19 - 6, b * 19 - 6, 12, 12); x.restore();
    const t = tex(c, true, false); return t;
  }

  // ── 건물 겉면: 가로 4칸 × 세로 4층이 한 장 ──
  const S = 512, Q = 128;
  function skin(style) {
    const [c, x] = canvas(S, S), [r, y] = canvas(S, S), [e, z] = canvas(256, 256), n = noise(S, 5, 5), fine = noise(S, 90, 2);
    const base = { apt: '#d8d0c2', glass: '#2c3a44', office: '#a9a49a', brick: '#8a5443', villa: '#c5c4be' }[style]; x.fillStyle = base; x.fillRect(0, 0, S, S); y.fillStyle = 'rgb(0,225,0)'; y.fillRect(0, 0, S, S); z.fillStyle = '#000'; z.fillRect(0, 0, 256, 256);
    if (style === 'brick') for (let j = 0; j < 64; j++) for (let i = -1; i < 22; i++) { const v = rnd(); x.fillStyle = `rgb(${128 + v * 40},${70 + v * 26},${54 + v * 20})`; x.fillRect(i * 24 + (j % 2) * 12 + 1, j * 8 + 1, 22, 6); }
    if (style === 'villa') { x.strokeStyle = '#a9a8a2'; for (let i = 0; i <= S; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); } for (let j = 0; j < 16; j++) for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 64 + (j % 2) * 32, j * 32); x.lineTo(i * 64 + (j % 2) * 32, j * 32 + 32); x.stroke(); } }
    if (style === 'office') { x.strokeStyle = '#8d887e'; for (let i = 0; i <= S; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke(); } }
    // 창 하나: 유리는 하늘을 비추고(금속성), 안쪽에 커튼과 어둠이 비친다
    const pane = (X, Y, w, h, o = {}) => {
      const v = rnd(), g = x.createLinearGradient(X, Y, X + w * .4, Y + h), k = o.k || 1; g.addColorStop(0, `rgb(${70 * k},${88 * k},${100 * k})`); g.addColorStop(1, `rgb(${30 * k},${40 * k},${48 * k})`); x.fillStyle = g; x.fillRect(X, Y, w, h);
      if (!o.bare && v < .5) { x.fillStyle = v < .2 ? '#cfc7b6aa' : v < .35 ? '#9aa3a899' : '#e2ddd077'; if (v < .25) x.fillRect(X, Y, w, h * (.3 + rnd() * .5)); else { x.fillRect(X, Y, w * .28, h); x.fillRect(X + w * .74, Y, w * .26, h); } }
      y.fillStyle = 'rgb(0,28,170)'; y.fillRect(X, Y, w, h);
      if (rnd() < (o.lit || .42)) { z.fillStyle = pick(['#ffd9a0', '#ffe9c8', '#f4c987', '#dfe8f0']); z.globalAlpha = .45 + rnd() * .55; z.fillRect(X / 2, Y / 2, w / 2, h / 2); z.globalAlpha = 1; }
    };
    const solid = (X, Y, w, h, col, rough = 200) => { x.fillStyle = col; x.fillRect(X, Y, w, h); y.fillStyle = `rgb(0,${rough},0)`; y.fillRect(X, Y, w, h); z.fillStyle = '#000'; z.fillRect(X / 2, Y / 2, w / 2, h / 2); };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const X = i * Q, Y = j * Q;
      if (style === 'glass') { for (const [a, w] of [[2, 61], [65, 61]]) { const k = .85 + rnd() * .5; pane(X + a, Y + 3, w, 88, { bare: rnd() < .8, k, lit: .5 }); x.fillStyle = `rgb(${34 * k},${46 * k},${54 * k})`; x.fillRect(X + a, Y + 94, w, 31); y.fillStyle = 'rgb(0,60,120)'; y.fillRect(X + a, Y + 94, w, 31); } solid(X, Y, 3, Q, '#8c959b', 90); solid(X, Y + 91, Q, 2, '#7d868c', 90); }
      if (style === 'office') { solid(X, Y + 22, Q, 4, '#7f7a71'); for (const a of [4, 46, 88]) pane(X + a, Y + 28, 38, 62, { lit: .55 }); solid(X, Y + 90, Q, 5, '#c9c4b9'); x.fillStyle = '#0003'; x.fillRect(X, Y + 95, Q, 3); }
      if (style === 'apt') {
        if (i % 2 === 0) { solid(X + 8, Y + 16, 112, 92, '#efece4'); for (const a of [13, 41, 69, 95]) pane(X + a, Y + 21, a === 95 ? 21 : 25, 54, { lit: .5 }); solid(X + 8, Y + 78, 112, 30, '#c9c1b2'); x.strokeStyle = '#9c958a'; x.lineWidth = 2; for (let k = 0; k < 14; k++) { x.beginPath(); x.moveTo(X + 12 + k * 8, Y + 80); x.lineTo(X + 12 + k * 8, Y + 104); x.stroke(); } x.fillStyle = '#0004'; x.fillRect(X + 8, Y + 108, 112, 6); if (rnd() < .6) { solid(X + 88, Y + 84, 22, 18, '#e4e4e0'); x.strokeStyle = '#8f8f8b'; x.beginPath(); x.arc(X + 97, Y + 93, 6, 0, 7); x.stroke(); } }
        else { solid(X + 30, Y + 26, 66, 58, '#f0ede6'); pane(X + 34, Y + 30, 28, 50); pane(X + 65, Y + 30, 27, 50); x.fillStyle = '#0003'; x.fillRect(X + 28, Y + 84, 70, 5); }
      }
      if (style === 'brick' || style === 'villa') {
        solid(X + 22, Y + 24, 84, 68, style === 'brick' ? '#d9d2c4' : '#6b6e70'); pane(X + 27, Y + 29, 36, 57); pane(X + 66, Y + 29, 35, 57); solid(X + 18, Y + 90, 92, 7, style === 'brick' ? '#cfc7b8' : '#8d8f8e'); x.fillStyle = '#0004'; x.fillRect(X + 18, Y + 97, 92, 4);
        if (rnd() < .35) { solid(X + 74, Y + 100, 30, 20, '#dedfdc'); x.strokeStyle = '#8b8d8c'; x.lineWidth = 2; x.beginPath(); x.arc(X + 86, Y + 110, 7, 0, 7); x.stroke(); } if (style === 'villa' || rnd() < .4) { x.strokeStyle = style === 'villa' ? '#e4e6e6' : '#3b3f42'; x.lineWidth = 1.5; for (let k = 0; k < 11; k++) { x.beginPath(); x.moveTo(X + 24 + k * 8, Y + 64); x.lineTo(X + 24 + k * 8, Y + 92); x.stroke(); } x.beginPath(); x.moveTo(X + 22, Y + 64); x.lineTo(X + 106, Y + 64); x.stroke(); }
      }
    }
    // 빗물 자국과 때
    const m = x.getImageData(0, 0, S, S), d = m.data, run = new Float32Array(S).map(rnd); for (let i = 0; i < S * S; i++) { const k = 1 + (n[i] - .5) * (style === 'glass' ? .1 : .3) + (fine[i] - .5) * .12 - (style === 'glass' ? 0 : .1 * run[i % S] * ((i / S | 0) % Q / Q)); d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; } x.putImageData(m, 0, 0);
    const rt = tex(r, false); return new T.MeshStandardMaterial({ map: tex(c), roughnessMap: rt, metalnessMap: rt, roughness: 1, metalness: 1, vertexColors: true, emissive: '#fff', emissiveMap: tex(e), emissiveIntensity: 0, envMapIntensity: 1.1 });
  }
  // 1층 상가 16칸. 간판은 흔한 업종 이름만 쓴다
  function shops() {
    const [c, x] = canvas(1024, 1024), [e, z] = canvas(1024, 1024), names = ['약국', '커피', '분식', '부동산', '세탁소', '미용실', '치과', '꽃집', '문구점', '빵집', '안경', '슈퍼', '국밥', '치킨', '태권도', '정육점'], bg = ['#1d6b45', '#3a2a22', '#c33a2c', '#1f4e93', '#2f7fa8', '#7c3f6d', '#e9ecec', '#f0e8da', '#d99a1e', '#6e4a2c', '#17202a', '#b8322b', '#7a2418', '#e0a21c', '#23488a', '#a82a2a'];
    z.fillStyle = '#000'; z.fillRect(0, 0, 1024, 1024);
    names.forEach((n, i) => {
      const X = i % 4 * 256, Y = (i / 4 | 0) * 256; x.fillStyle = pick(['#8c8880', '#6e6a66', '#a39c90', '#575a5c']); x.fillRect(X, Y, 256, 256); x.fillStyle = '#2a2d2f'; x.fillRect(X + 10, Y + 78, 236, 170);
      const lit = i !== 6 && i !== 14; for (const [a, w] of [[14, 74], [92, 72], [168, 74]]) { const g = x.createLinearGradient(X + a, Y + 82, X + a + w, Y + 244); g.addColorStop(0, '#5f6f78'); g.addColorStop(.5, '#39444b'); g.addColorStop(1, '#1f262b'); x.fillStyle = g; x.fillRect(X + a, Y + 82, w, 162); for (let k = 0; k < 9; k++) { x.fillStyle = pick(['#b98f5a55', '#d8d0bd44', '#7a4a3a55', '#4d6a5a55']); x.fillRect(X + a + 4 + rnd() * (w - 26), Y + 140 + rnd() * 70, 8 + rnd() * 16, 10 + rnd() * 24); } if (lit) { z.fillStyle = '#c9a878'; z.fillRect(X + a, Y + 82, w, 150); } }
      x.fillStyle = '#c8ccce'; x.fillRect(X + 158, Y + 150, 3, 44); x.fillStyle = bg[i]; x.fillRect(X + 6, Y + 14, 244, 58); x.fillStyle = '#ffffff22'; x.fillRect(X + 6, Y + 14, 244, 5); x.fillStyle = '#0006'; x.fillRect(X + 6, Y + 72, 244, 8);
      const dark = i === 6 || i === 7; for (const [q, col] of [[x, dark ? '#1c5c8c' : '#fff'], [z, dark ? '#9fc3dd' : '#fff']]) { if (q === z) { z.globalAlpha = .55; z.fillStyle = bg[i]; z.fillRect(X + 6, Y + 14, 244, 58); z.globalAlpha = 1; } q.fillStyle = col; q.font = '700 44px "Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(n, X + 128, Y + 45, 220); }
    });
    return new T.MeshStandardMaterial({ map: tex(c, true, false), roughness: .55, metalness: .1, vertexColors: true, emissive: '#fff', emissiveMap: tex(e, true, false), emissiveIntensity: 0 });
  }
  // 나뭇잎 뭉치
  function leaves() {
    const [c, x] = canvas(256, 256); for (let i = 0; i < 520; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 108 * (.8 + .2 * Math.sin(a * 5)), l = 7 + rnd() * 9, k = i / 520; x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(rnd() * 6.283); x.fillStyle = `rgb(${56 + k * 50 + rnd() * 26},${78 + k * 50 + rnd() * 20},${38 + k * 26})`; x.beginPath(); x.ellipse(0, 0, l, l * .5, 0, 0, 7); x.fill(); x.restore(); }
    const t = tex(c, true, false); return new T.MeshLambertMaterial({ map: t, alphaTest: .45, vertexColors: true });
  }
  // 나무 한 그루: 줄기와 가지, 그리고 가지 끝마다 모인 잎 뭉치. kind 0 넓은잎나무, 1 소나무
  function treeGeo(kind = 0) {
    const bark = kind ? '#6b4a38' : '#5e5245', trunk = [], lobes = [], bend = kind ? .22 : .06, arm = (x, y, z, X, Y, Z, r0, r1) => { const a = new T.Vector3(x, y, z), b = new T.Vector3(X, Y, Z), d = b.clone().sub(a), l = d.length(); trunk.push([new T.CylinderGeometry(r1, r0, l, 7).translate(0, l / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(l))).translate(x, y, z), bark]); };
    if (kind) { arm(0, 0, 0, .12, 1.6, .05, .17, .13); arm(.12, 1.6, .05, -.12, 3.1, -.06, .13, .09); arm(-.12, 3.1, -.06, .1, 4.5, .04, .09, .03); for (const [y, r, n] of [[2.35, 1.35, 4], [3.05, 1.15, 4], [3.7, .85, 3], [4.4, .3, 1]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + y * 2.1, R = r * (.8 + rnd() * .35), x = Math.cos(a) * R, z = Math.sin(a) * R; arm(0, y - .35, 0, x * .8, y, z * .8, .05, .02); lobes.push([x, y + rnd() * .16, z, .72, .26, 9]); } }
    else { arm(0, 0, 0, bend, 1.5, -.03, .17, .12); arm(bend, 1.5, -.03, -.04, 2.7, .05, .12, .07); arm(0, 0, 0, .12, .12, .1, .16, .05); lobes.push([0, 4.25, 0, .72, .62, 13], [.1, 3.3, 0, .9, .8, 10]); for (let i = 0; i < 8; i++) { const a = i * 2.4 + .3, y = 2.55 + (i % 4) * .42 + rnd() * .15, R = (i % 4 === 3 ? .75 : 1.05) * (.85 + rnd() * .3), x = Math.cos(a) * R, z = Math.sin(a) * R; arm(0, 1.45 + (i % 4) * .3, 0, x * .85, y - .1, z * .85, .055, .018); lobes.push([x, y, z, .62 + rnd() * .16, .5 + rnd() * .12, 11]); } }
    const P = [], N3 = [], U = [], K = [], v = new T.Vector3(), up = new T.Vector3(0, 0, 1), q = new T.Quaternion(), w = new T.Vector3(), top = 4.9, low = kind ? 2.1 : 2;
    for (const [lx, ly, lz, R, h, n] of lobes) for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399 + lx * 9, o = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); v.set(lx + o.x * R * .72, ly + o.y * h * .72, lz + o.z * R * .72); w.copy(o).add(new T.Vector3(rnd() - .5, kind ? 1.3 : rnd() - .3, rnd() - .5)).normalize(); q.setFromUnitVectors(up, w).multiply(new T.Quaternion().setFromAxisAngle(up, rnd() * 6.28));
      const s = (kind ? .4 : .44) + rnd() * .2, c4 = [[-s, -s, 0, 0], [s, -s, 1, 0], [s, s, 1, 1], [-s, s, 0, 1]].map(([X, Y, u, t]) => [new T.Vector3(X, Y, 0).applyQuaternion(q).add(v), u, t]), out = Math.min(1, Math.hypot(v.x, (v.y - 3.3) * 1.1, v.z) / 1.35), sh = (.42 + .58 * sat((v.y - low) / (top - low) * .75 + out * .4 - .05)) * (y < -.2 ? .8 : 1), m = new T.Vector3(o.x + v.x * .6, o.y * .7 + .5, o.z + v.z * .6).normalize(), t3 = kind ? [sh * .62, sh * .78, sh * .78] : [sh, sh, sh];
      for (const k of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) { const [p, u, t] = c4[k]; P.push(p.x, p.y, p.z); N3.push(m.x, m.y, m.z); U.push(u, t); K.push(...t3); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N3, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return [merge(trunk), g];
  }

  // ── 하늘: 시간대마다 한 번 그려 두고 다시 쓴다 ──
  const SKY = [{ zen: [52, 108, 178], mid: [122, 172, 216], hor: [205, 221, 230], glow: [255, 246, 225], lit: [255, 253, 248], dim: [158, 172, 190], cover: .5, dir: [40, 60, 26], hill: '#6d8791' },
    { zen: [58, 78, 130], mid: [156, 134, 158], hor: [246, 184, 132], glow: [255, 196, 120], lit: [255, 206, 160], dim: [120, 98, 126], cover: .46, dir: [-64, 24, 22], hill: '#7a6876' },
    { zen: [7, 11, 26], mid: [15, 22, 44], hor: [46, 52, 74], glow: [120, 140, 180], lit: [52, 58, 80], dim: [18, 22, 38], cover: .52, dir: [30, 60, -30], hill: '#131a2a' }];
  // 흐린 하늘: 구름이 해를 가린다. d는 흐린 정도 0~1
  const GREY = [[150, 158, 168], [128, 112, 116], [34, 38, 52]], gloom = (k, d) => { const g = GREY[k], f = 1.12 - d * .5, c = v => g.map(q => Math.round(Math.min(255, q * v * f))), hor = c(1.18); return { ...SKY[k], zen: c(.62), mid: c(.84), hor, glow: c(1.05), lit: c(1.02), dim: c(.6), cover: .3 }; };
  let cloud; const skies = {};
  function skyTex(k, gl0 = 0) {
    const id = k + '/' + gl0; if (skies[id]) return skies[id]; cloud = cloud || noise(512, 4, 7, .55);
    const s = gl0 ? gloom(k, gl0) : SKY[k], W = gl0 ? 768 : 1536, H = gl0 ? 192 : 384, [c, x] = canvas(W, H), m = x.createImageData(W, H), d = m.data, L = Math.hypot(...s.dir), sx = s.dir[0] / L, sy = s.dir[1] / L, sz = s.dir[2] / L;
    const cl = (u, v) => { u = (u % 512 + 512) % 512; v = (v % 512 + 512) % 512; const a = u | 0, b = v | 0, f = u - a, g = v - b, a1 = (a + 1) & 511, b1 = (b + 1) & 511; return mixN(mixN(cloud[b * 512 + a], cloud[b * 512 + a1], f), mixN(cloud[b1 * 512 + a], cloud[b1 * 512 + a1], f), g); };
    for (let j = 0; j < H; j++) {
      const el = (1 - (j + .5) / H) * Math.PI / 2, y = Math.sin(el), r = Math.cos(el), t = Math.pow(y, .55), far = 96 / (y + .13);
      for (let i = 0; i < W; i++) {
        // SphereGeometry의 u 방향에 맞춘다
        const a = (i + .5) / W * 6.28318, X = -Math.cos(a) * r, Z = Math.sin(a) * r, dot = Math.max(0, X * sx + y * sy + Z * sz), gl = Math.pow(dot, 9) * .34 + Math.pow(dot, 90) * .5 + (k === 2 ? 0 : sat((dot - .9994) * 5000)), u = X * far, v = Z * far, n = cl(u, v), den = sat((n - s.cover) * 6.5) * sat(y * 9), sh = sat(.62 + (n - cl(u + sx * 9, v + sz * 9)) * 5), o = (j * W + i) * 4, g0 = (rnd() - .5) * 2;
        for (let q = 0; q < 3; q++) { let b = t < .5 ? mixN(s.hor[q], s.mid[q], t * 2) : mixN(s.mid[q], s.zen[q], t * 2 - 1); b = mixN(b, s.glow[q], sat(gl)); b = mixN(b, mixN(s.dim[q], s.lit[q], sh) * (1 - sat(gl) * .1), den * (.88 - .35 * (1 - sat(y * 3)))); d[o + q] = b + g0; } d[o + 3] = 255;
        if (k === 2 && !gl0 && den < .1 && rnd() < .0011 * sat(y * 3)) { const b = 90 + rnd() * 165; d[o] = d[o + 1] = d[o + 2] = b; }
      }
    }
    x.putImageData(m, 0, 0); const q = new T.CanvasTexture(c); q.encoding = T.sRGBEncoding; q.wrapS = T.RepeatWrapping; return skies[id] = q;
  }

  function makeCity(scene) {
    const F = { road: [], pave: [], grass: [], dirt: [] }, line = [], up = [], day = [], q = (to, x, z, w, d, c = '#fff', y = .02, a = 0) => to.push([new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(-a).translate(x, y, z), c]);
    const ln = (x, z, w, d, c = '#fff', a = 0) => q(line, x, z, w, d, c, .045, a), Y1 = '#e0a92e', LOT = '#d9dadd', CB = '#a9a69f';
    // 블록 바닥
    q(F.grass, 0, 0, 700, 700, '#fff', -.04); q(F.pave, 0, 0, 226, 226, '#e9e7e2', -.01); q(F.road, 0, 0, 194, 194, '#fff', 0);
    q(F.pave, 45, -45, 76, 76, '#fff', .01); q(F.road, 45, -45, 67, 67, LOT, .02); q(F.road, 9.2, -48, 4.6, 11.6, LOT, .02); q(F.road, 71, -9.2, 9, 4.6, LOT, .02);
    q(F.pave, 45, 45, 76, 76, '#fff', .01); q(F.road, 39, 40, 60, 19, LOT, .02); q(F.road, 26, 22, 30, 24, '#f4f2ee', .021); q(F.road, 39, 63.3, 60, 6.2, '#c4c5c8', .02); q(F.road, 9, 63.3, 4, 6.2, '#c4c5c8', .02); q(F.road, 9, 38, 4, 9, LOT, .02); q(F.road, 40.7, 70.2, 3.2, 7.4, '#e8e2d8', .025);
    q(F.pave, -45, -45, 76, 76, '#f2efe9', .01); q(F.pave, -45, 45, 76, 76, '#fff', .01); q(F.grass, -45, 45, 70, 70, '#fff', .02); q(F.dirt, -45, 45, 3, 76, '#fff', .03); q(F.dirt, -45, 57, 76, 3, '#fff', .031); q(F.dirt, -45, 25, 76, 3, '#fff', .032);
    // 경계석: 진입로에서는 끊는다
    const curb = (x0, z0, x1, z1, gaps = []) => { const v = x0 === x1; let a = v ? z0 : x0; const end = v ? z1 : x1; for (const [g0, g1] of [...gaps, [end, end]]) { if (g0 > a) up.push(v ? [box(.28, .1, g0 - a, x0, .02, (a + g0) / 2), CB] : [box(g0 - a, .1, .28, (a + g0) / 2, .02, z0), CB]); a = g1; } };
    const blk = (sx, sz, w = [], e = [], n = [], s = []) => { const x0 = sx > 0 ? 7 : -83, z0 = sz > 0 ? 7 : -83; curb(x0, z0, x0, z0 + 76, w); curb(x0 + 76, z0, x0 + 76, z0 + 76, e); curb(x0, z0, x0 + 76, z0, n); curb(x0, z0 + 76, x0 + 76, z0 + 76, s); };
    const px = [[-46.6, -43.4]], pz = [[23.4, 26.6], [55.4, 58.6]]; blk(1, -1, [[-53.8, -42.2]], [], [], [[66.5, 75.5]]); blk(1, 1, [[33.5, 42.5], [60.2, 66.4]]); blk(-1, -1); blk(-1, 1, pz, pz, px, px);
    for (const s of [-97, 97]) { curb(s, -97, s, 97); curb(-97, s, 97, s); }
    // 차선, 정지선, 횡단보도, 점자블록, 직진 화살표
    const arrow = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c - v * s, z + u * s + v * c]; ln(...at(-.9, 0), 2.6, .16, '#fff', a); const g = new T.BufferGeometry(), p = [[1.7, 0], [.4, -.42], [.4, .42]].flatMap(([u, v]) => { const [X, Z] = at(u, v); return [X, .045, Z]; }); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2]); line.push([g, '#fff']); };
    const deco = [], mark = (k, x, z, w, d, a = 0) => { const g = new T.PlaneGeometry(w, d), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (k + .004 + u.getX(i) * .992) / 5); deco.push(g.rotateX(-Math.PI / 2).rotateY(-a).translate(x, .036, z).toNonIndexed()); };
    for (const c of RULES.ROADS) for (const m of [-45, 45]) {
      for (const o of [-.12, .12]) { ln(c + o, m, .1, 66, Y1); ln(m, c + o, 66, .1, Y1); }
      for (const s of [-1, 1]) {
        ln(c + s * 4.35, m, .12, 66); ln(m, c + s * 4.35, 66, .12); ln(c + s * 6.6, m, .1, 66, Y1); ln(m, c + s * 6.6, 66, .1, Y1);
        ln(c - s * 2.25, m + s * 33.4, 4, .36); ln(m + s * 33.4, c + s * 2.25, .36, 4); arrow(c - s * 2.2, m + s * 26, s * Math.PI / 2); arrow(m + s * 26, c + s * 2.2, s > 0 ? 0 : Math.PI);
        for (let i = -5; i <= 5; i++) { ln(c + i * 1.15, m + s * 35.6, .55, 2.8); ln(m + s * 35.6, c + i * 1.15, 2.8, .55); }
        for (const t of [-1, 1]) { q(up, c + t * 7.7, m + s * 35.6, .6, 2.6, '#c9992c', .03); q(up, m + s * 35.6, c + t * 7.7, 2.6, .6, '#c9992c', .03); }
        for (let i = 0; i < 4; i++) { mark(0, m - 24.7 + i * 16.5, c + s * 2.2, 17.5, 3.4); mark(0, c + s * 2.2, m - 24.7 + i * 16.5, 17.5, 3.4, Math.PI / 2); }
        for (let i = 0; i < 3; i++) { mark(2, c + (rnd() - .5) * 10, m + (rnd() - .5) * 60, 4 + rnd() * 3, 2.4, rnd() * 3); mark(2, m + (rnd() - .5) * 60, c + (rnd() - .5) * 10, 4 + rnd() * 3, 2.4, rnd() * 3); }
        mark(3, c + s * 1.1, m + s * 14, .85, .85); mark(3, m - s * 18, c + s * 3.3, .85, .85); mark(4, c + s * 2.4, m - s * 9, 2.2, 5 + rnd() * 3); mark(4, m + s * 8, c - s * 2.6, 4 + rnd() * 4, 2);
      }
    }
    for (const b of RULES.bays) {
      const c = Math.cos(b.a), s = Math.sin(b.a), L = (u, v, w, d) => ln(b.x + u * c - v * s, b.y + u * s + v * c, w, d, '#fff', b.a);
      L(0, b.w / 2, b.l, .11); L(0, -b.w / 2, b.l, .11); L(-b.l / 2, 0, .11, b.w); if (b.l > 5.6) L(b.l / 2, 0, .11, b.w);
      else for (const v of [-.62, .62]) { const X = b.x - c * (b.l / 2 - .5) - s * v, Z = b.y - s * (b.l / 2 - .5) + c * v; up.push([box(.15, .1, .55, X, .05, Z, -b.a), '#2b2c2e'], [box(.16, .06, .13, X, .075, Z, -b.a), '#d9a21f']); }
      if (rnd() < .55) mark(1, b.x + c * (1 + rnd()) , b.y + s * (1 + rnd()), 1 + rnd(), .8 + rnd(), rnd() * 3); if (rnd() < .12) mark(2, b.x, b.y, 4, 1.8, rnd() * 3);
    }
    for (const z of [-67, -48, -27.5]) for (let i = 0; i < 4; i++) mark(0, 24 + i * 15, z, 16, 3.2);

    // 건물
    const mats = { apt: skin('apt'), glass: skin('glass'), office: skin('office'), brick: skin('brick'), villa: skin('villa') }, shopM = shops(), near = {}, far = {}, front = [];
    const quad = (list, a, b, c4, uv, col) => { const n = [b[2] - a[2], 0, a[0] - b[0]], l = Math.hypot(...n), k = C(col), v = [[a[0], c4[0], a[2]], [b[0], c4[0], b[2]], [b[0], c4[1], b[2]], [a[0], c4[1], a[2]]], w = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]; for (const i of [0, 2, 1, 0, 3, 2]) { list.P.push(...v[i]); list.N.push(-n[0] / l, 0, -n[2] / l); list.U.push(...w[i]); list.K.push(k.r, k.g, k.b); } };
    const bag = () => ({ P: [], N: [], U: [], K: [] }), geoOf = b => { const g = new T.BufferGeometry(); for (const [n, a, s] of [['position', b.P, 3], ['normal', b.N, 3], ['uv', b.U, 2], ['color', b.K, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); return g; }, F1 = bag();
    // 네 옆면. 창이 잘리지 않게 칸 수와 층 수를 정수로 맞춘다
    const sides = (x, z, w, d) => [[[x + w / 2, 0, z + d / 2], [x - w / 2, 0, z + d / 2], w], [[x - w / 2, 0, z - d / 2], [x + w / 2, 0, z - d / 2], w], [[x + w / 2, 0, z - d / 2], [x + w / 2, 0, z + d / 2], d], [[x - w / 2, 0, z + d / 2], [x - w / 2, 0, z - d / 2], d]];
    const building = (x, z, w, d, h, style, col, o = {}) => {
      const set = o.far ? far : near, L = set[style] || (set[style] = bag()), g0 = o.shop ? 3.8 : 0, fl = Math.max(1, Math.round((h - g0) / (style === 'glass' ? 3.6 : 3.1))), off = Math.floor(rnd() * 4) / 4;
      for (const [a, b, len] of sides(x, z, w, d)) { const n = Math.max(1, Math.round(len / 3.3)); quad(L, a, b, [g0, h], [off, 0, off + n / 4, fl / 4], col); if (g0) { const k = Math.max(1, Math.round(len / 5)); const s0 = Math.floor(rnd() * 16); for (let i = 0; i < k; i++) { const s = (s0 + i * 5) % 16, u = s % 4 / 4, v = 1 - (s >> 2) / 4, p = t => [mixN(a[0], b[0], t), 0, mixN(a[2], b[2], t)]; quad(F1, p(i / k), p((i + 1) / k), [0, g0], [u + .25, v - .25, u, v], '#fff'); } } }
      const roof = o.far ? day : up, para = col === '#fff' ? '#b9b4aa' : col; roof.push([new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, h, z), o.far ? '#7c8580' : pick(['#4d6f5b', '#5a6f63', '#8a8983'])]);
      for (const [a, b, c, e] of [[w, .25, 0, d / 2 - .1], [w, .25, 0, -d / 2 + .1], [.25, d, w / 2 - .1, 0], [.25, d, -w / 2 + .1, 0]]) if (!o.far) up.push([box(a + .12, 1.1, b + .12, x + c, h + .45, z + e), para]);
      if (g0) up.push([box(w + .5, .22, d + .5, x, g0 + .02, z), '#8f8b83']);
      if (!o.far) { up.push([box(3.4, 2.6, 3, x - w * .2, h + 1.3, z + d * .15), '#c2bdb2'], [cyl(1, 1.7, x + w * .25, h + 1.5, z - d * .2, 14), pick(['#d0a83a', '#3f79a8', '#c9ccca'])], [box(2.2, .5, 2.2, x + w * .25, h + .4, z - d * .2), '#777a7a']); for (let i = 0; i < 3; i++) up.push([box(1, 1, .8, x + w * (.05 + i * .1), h + .55, z + d * .32), '#d5d6d3']); }
    };
    const TW = [['glass', '#dfe8ee'], ['glass', '#fff'], ['office', '#fff'], ['brick', '#fff'], ['office', '#d9d3c8'], ['villa', '#fff'], ['brick', '#e8dcd2']]; let ti = 0;
    for (const o of RULES.solids) {
      const { x, y, w, h, tall, kind } = o;
      if (kind === 'tower') { const [s, c] = TW[ti++ % 7]; building(x, y, w, h, tall, s, c, { shop: 1 }); }
      if (kind === 'shop') building(x, y, w, h, tall, 'villa', '#f3eee4', { shop: 1 });
      if (kind === 'brick') { if (w > 5) building(x, y, w, h, tall, 'brick', '#fff'); else up.push([box(w, tall, h, x, tall / 2, y), '#7b4b3c'], [box(3.1, 2.7, .1, x, 1.4, y - h / 2 - .03), '#6c7276']); }
      if (kind === 'wall') { up.push([box(w, tall, h, x, tall / 2, y), '#a8a59d'], [box(w + .1, .12, h + .1, x, tall, y), '#8b8880']); }
      if (kind === 'pump') for (const s of [-1, 1]) up.push([box(.9, 1.7, .7, x, .98, y + s), '#dfe1df'], [box(.92, .34, .72, x, 1.62, y + s), '#b3302a'], [box(.94, .4, .4, x, 1.18, y + s), '#1d2a30'], [box(1.2, .16, 2, x, .08, y + s), '#b5b2aa']);
      if (kind === 'post') up.push([box(.4, 4.6, .4, x, 2.3, y), '#c9cac8'], [box(.44, .9, .44, x, .5, y), '#c9992c']);
    }
    up.push([box(17, .7, 13, 26, 4.95, 22), '#e2e3e1'], [box(17.12, .28, 13.12, 26, 4.95, 22), '#a92d27']);
    for (const [x, z] of [[8.6, -54.8], [70, -8.4]]) {   // P 표지판은 앞뒤 모두 바로 읽힌다
      up.push([cyl(.06, 3.4, x, 1.7, z), '#7c8286'], [box(1.3, 1.3, .06, x, 3.6, z), '#0d3f94']);
      for (const f of [1, -1]) for (const [w, h, u, y] of [[.16, .86, -.22, 3.6], [.52, .15, 0, 3.955], [.52, .15, 0, 3.6], [.15, .43, .26, 3.78]]) up.push([box(w, h, .03, x + u * f, y, z + f * .04), '#eee']);
    }
    // 길 건너편 건물과 멀리 보이는 아파트 단지
    const FS = ['villa', 'brick', 'office', 'glass', 'apt'], FC = ['#fff', '#ece6da', '#dcd8d0', '#f4efe6', '#d8dee2'];
    for (let i = -5; i <= 5; i++) for (const s of [0, 1, 2, 3]) if ((i + s) % 4) { const v = i * 19 + (s % 2) * 6, h = 9 + (i * 7 + s * 13 + 60) % 17, a = s % 2 ? 114 : -114, st = FS[(i + s * 2 + 20) % 4]; building(...(s < 2 ? [v, a, 14 + (i & 1) * 2, 12] : [a, v, 12, 14 + (i & 1) * 2]), h, st, FC[(i * 3 + s + 20) % 5], { shop: 1 }); }
    for (let i = 0; i < 96; i++) { const a = i * 2.39996, r = 140 + (i / 96) * 130, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r * 1.05; if (Math.max(Math.abs(x), Math.abs(z)) < 134) continue; const flat = i % 3 === 0; building(x, z, flat ? (i & 1 ? 34 : 12) : 13 + i % 5, flat ? (i & 1 ? 12 : 34) : 13 + i % 4, flat ? 30 + i * 7 % 18 : 9 + i * 11 % 18, flat ? 'apt' : FS[i % 4], FC[i % 5], { far: 1 }); }

    // 가로등
    const lamps = [], pools = [];
    for (const c of [-8.2, 8.2]) for (let v = -72; v <= 72; v += 24) { const s = Math.sign(c); up.push([cyl(.09, 6.6, c, 3.3, v + 3, 10, .05), '#54595d'], [cyl(.16, .5, c, .25, v + 3, 10), '#44494d'], [box(2, .07, .08, c - s * .95, 6.55, v + 3), '#54595d'], [box(.75, .08, .26, c - s * 1.7, 6.52, v + 3), '#3f4447']); lamps.push([box(.6, .03, .18, c - s * 1.7, 6.465, v + 3), '#fff']); pools.push([new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2).translate(c - s * 1.7, .055, v + 3), '#fff']); }

    const planar = (parts, size) => { const g = merge(parts), p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / size; u[i * 2 + 1] = -p.getZ(i) / size; } g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g; };
    const add = (g, m, cast, recv = true) => { const o = new T.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = recv; scene.add(o); return o; };
    add(planar(F.grass, 3.2), grass()); add(planar(F.pave, 1.6), paving()); add(planar(F.road, 2.6), asphalt()); add(planar(F.dirt, 2.6), dirt());
    { const g = new T.BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(n, new T.Float32BufferAttribute(deco.flatMap(d => [...d.attributes[n].array]), s)); add(g, new T.MeshLambertMaterial({ map: marksTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })).renderOrder = 1; }
    add(planar(line, 2.2), paintMat()).renderOrder = 2;
    add(merge(up), new T.MeshLambertMaterial({ vertexColors: true }), true); add(merge(day), new T.MeshLambertMaterial({ vertexColors: true }));
    for (const s in near) add(geoOf(near[s]), mats[s], true); for (const s in far) add(geoOf(far[s]), mats[s], false, false); add(geoOf(F1), shopM, true);
    const lampMat = new T.MeshStandardMaterial({ color: '#dfe3e6', emissive: '#ffe0ae', emissiveIntensity: 0 }); add(merge(lamps), lampMat, false, false);
    const [pc, pp] = canvas(128, 128), pg = pp.createRadialGradient(64, 64, 2, 64, 64, 64); pg.addColorStop(0, '#fff'); pg.addColorStop(.35, '#777'); pg.addColorStop(1, '#000'); pp.fillStyle = pg; pp.fillRect(0, 0, 128, 128);
    const poolG = new T.BufferGeometry(), pu = []; { const m = merge(pools); for (const n of ['position', 'normal']) poolG.setAttribute(n, m.attributes[n]); for (const [g] of pools) pu.push(...g.toNonIndexed().attributes.uv.array); poolG.setAttribute('uv', new T.Float32BufferAttribute(pu, 2)); }
    const poolM = new T.MeshBasicMaterial({ map: tex(pc, false, false), color: '#8a6c42', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), pool = add(poolG, poolM, false, false); pool.renderOrder = 3;

    // 연못
    const ring = (r, d, y) => new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(r, 1, d).translate(-45, y, 42); add(planar([[ring(12, 9, .034), '#cfc6b4']], 1.6), paving()); const wn = noise(256, 8, 4), water = add(planar([[ring(10.9, 8, .045), '#fff']], 5), new T.MeshStandardMaterial({ color: '#24413f', roughness: .06, metalness: .35, normalMap: bumps(wn, 256, 6), envMapIntensity: 1.4 })); water.material.normalScale.set(.25, .25);
    { const st = []; for (let i = 0; i < 52; i++) { const a = i / 52 * 6.283, s = .3 + rnd() * .3; st.push([new T.DodecahedronGeometry(s, 0).scale(1.2, .55, 1).rotateY(rnd() * 3).translate(-45 + Math.cos(a) * 11, .05, 42 + Math.sin(a) * 8.1), pick(['#8c8a83', '#77766f', '#9d9a91'])]); } add(merge(st), new T.MeshLambertMaterial({ vertexColors: true }), true); }

    // 나무
const wood = WEATHER.sway(new T.MeshLambertMaterial({ vertexColors: true })), leaf = WEATHER.sway(leaves()), woods = [treeGeo(0), treeGeo(1)], M = new T.Matrix4();
    for (const kind of [0, 1]) {                          // 공원에는 소나무가 섞여 있다
      const L = RULES.trees.map((t, i) => [t, i]).filter(([t, i]) => (Math.abs(t.x) < 80 && Math.abs(t.y) < 80 && Math.abs(t.x) > 11 && Math.abs(t.y) > 11 && i % 5 < 2 ? 1 : 0) === kind), tr = new T.InstancedMesh(woods[kind][0], wood, L.length), lf = new T.InstancedMesh(woods[kind][1], leaf, L.length);
      L.forEach(([t, i], n) => { M.makeRotationY(i * 1.7).scale(new T.Vector3(t.s, t.s * (.95 + i % 5 * .06), t.s)).setPosition(t.x, 0, t.y); tr.setMatrixAt(n, M); lf.setMatrixAt(n, M); const v = .85 + rnd() * .3; lf.setColorAt(n, new T.Color(v * (.92 + rnd() * .2), v, v * .92)); }); for (const m of [tr, lf]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
    }

    // 먼 산: 겹겹의 능선. 멀수록 하늘빛에 묻힌다
    const wn2 = noise(256, 24, 4, .7), wood2 = tex(pixels(256, i => { const v = 150 + (wn2[i] - .5) * 210; return [v, v, v]; }));
    const hills = [[330, 66, .3], [300, 46, .5], [276, 28, .72]].map(([r, h, k], l) => {
      const n = noise(512, 4, 7, .52), m = 512, R = 7, P = [], K = [], U = [], ix = [], H = i => h * (.12 + 1.25 * Math.pow(sat((n[l * 97 * 512 + i % m] - .2) * 1.5), 1.3));
      for (let i = 0; i <= m; i++) { const a = i / m * 6.28319, t = H(i), sl = (H(i + 3) - H(i + m - 3)) / h; for (let q = 0; q <= R; q++) { const v = q / R, e = n[((l * 97 + 40 + q * 9) % 512) * 512 + i % m]; P.push(Math.cos(a) * (r - (1 - v) * 14), -6 + (t + 6) * v, Math.sin(a) * (r - (1 - v) * 14)); const c = .74 + (e - .5) * 1.1 + sl * .9 + v * .1; K.push(c, c, c); U.push(i / m * 48, v * t / 26); } }
      for (let i = 0; i < m; i++) for (let q = 0; q < R; q++) { const a = i * (R + 1) + q, b = a + R + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix);
      // 숲 무늬는 가까운 산일수록 또렷하고, 먼 산은 공기에 묻힌다
      const mt = new T.MeshBasicMaterial({ fog: false, side: T.DoubleSide, toneMapped: false, vertexColors: true, map: wood2 }), o = new T.Mesh(g, mt); mt.onBeforeCompile = s => { mt.air = s.uniforms.air = { value: mt.airV || new T.Color() }; mt.kk = s.uniforms.kk = { value: mt.kv === undefined ? k : mt.kv }; s.fragmentShader = 'uniform vec3 air; uniform float kk;\n' + s.fragmentShader.replace('#include <color_fragment>', 'float sh = vColor.r * (.45 + diffuseColor.r / max(diffuse.r, .001) * 1.6); diffuseColor.rgb = mix(air, diffuse * sh, kk);'); };
      o.renderOrder = -30 + l; mt.depthWrite = false; return { mt, k, o };
    });

    // 풀포기: 차 둘레 풀밭에만 심는다. 칸마다 자리가 정해져 있어 움직여도 튀지 않는다
    const tuft = (() => {
      const [c, x] = canvas(128, 128); for (let i = 0; i < 46; i++) { const X = 20 + rnd() * 88, l = 40 + rnd() * 82, w = (rnd() - .5) * 60; x.strokeStyle = pick(['#6a7a42', '#7f8c52', '#97a066', '#5a6a3a', '#ada578']); x.lineWidth = 2 + rnd() * 2.4; x.beginPath(); x.moveTo(X, 128); x.quadraticCurveTo(X, 128 - l * .6, X + w, 128 - l); x.stroke(); }
      const g = [0, 2.1, 4.2].map(a => new T.PlaneGeometry(.62, .34).translate(0, .16, 0).rotateY(a)), P = [], N = [], U = []; for (const q of g) for (const i of [...q.index.array, ...[...q.index.array].reverse()]) { P.push(...q.attributes.position.array.slice(i * 3, i * 3 + 3)); N.push(0, 1, 0); U.push(...q.attributes.uv.array.slice(i * 2, i * 2 + 2)); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      const MAX = 900, me = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ map: tex(c, true, false), alphaTest: .4 }), MAX), Q = new T.Matrix4(), V = new T.Vector3(), K = new T.Color(); me.count = 0; me.frustumCulled = false; me.receiveShadow = true; scene.parent.add(me); let ox = 1e9, oy = 1e9;
      return (x, y, ok, now) => { if (!now && Math.abs(x - ox) + Math.abs(y - oy) < 4) return; ox = x; oy = y; let n = 0; const S = 1.5, R = 26, h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
        for (let i = Math.floor((x - R) / S); i <= (x + R) / S; i++) for (let j = Math.floor((y - R) / S); j <= (y + R) / S; j++) { const r = h(i, j), X = (i + r) * S, Y = (j + h(j, i)) * S, d = Math.hypot(X - x, Y - y); if (d > R || r < .25 || n >= MAX || !ok(X, Y)) continue; const k = (.55 + r * .8) * Math.min(1, (R - d) / 6); Q.makeRotationY(r * 40).scale(V.set(k, k * (.7 + h(i, j + 9) * .8), k)).setPosition(X, 0, Y); me.setMatrixAt(n, Q); const v = .8 + r * .4; me.setColorAt(n++, K.setRGB(v, v, v * .95)); }
        me.count = n; me.instanceMatrix.needsUpdate = true; if (me.instanceColor) me.instanceColor.needsUpdate = true; };
    })(), lawn = (x, y) => { const a = Math.max(Math.abs(x), Math.abs(y)); if (a > 113.6) return true; return x > -79.6 && x < -10.4 && y > 10.4 && y < 79.6 && Math.abs(x + 45) > 1.8 && Math.abs(y - 57) > 1.8 && Math.abs(y - 25) > 1.8 && ((x + 45) / 12.6) ** 2 + ((y - 42) / 9.6) ** 2 > 1; };

    const cars = parked(scene);
    const sky = new T.Mesh(new T.SphereGeometry(500, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })), hor = new T.Mesh(new T.CylinderGeometry(500, 500, 400, 48, 1, true).translate(0, -200, 0), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })); sky.renderOrder = hor.renderOrder = -40; sky.add(hor); for (const h of hills) sky.add(h.o); scene.parent.add(sky);   // 하늘과 산은 두 지역이 함께 쓴다
    return {
      sky, cars, tuft, lawn, kit: { ...MODELS.kit, look: { asphalt, grass, dirt, paving, mats, wood, leaf, woods, tex, noise, pixels, ground, bumps } },
      // k번째 시간대의 하늘과 지평선 색. 안개는 화면 색으로 바로 섞이므로 sRGB 값 그대로 돌려준다
      look(k, d = 0) { const s = d ? gloom(k, d) : SKY[k], rgb = s.hor.map(v => v / 255); sky.material.map = skyTex(k, d); sky.material.needsUpdate = true; hor.material.color.setRGB(...rgb).convertSRGBToLinear(); for (const h of hills) { h.mt.kv = h.k * (1 - d * .8); if (h.mt.kk) h.mt.kk.value = h.mt.kv; h.mt.color.set(s.hill); h.mt.airV = h.mt.airV || new T.Color(); h.mt.airV.copy(hor.material.color); if (h.mt.air) h.mt.air.value = h.mt.airV; } return rgb; },
      night(n) { for (const s in mats) mats[s].emissiveIntensity = n * 1.1; shopM.emissiveIntensity = n * 1.25; lampMat.emissiveIntensity = n * 4; pool.visible = n > .3; poolM.opacity = n; }
    };
  }
  MODELS.makeCity = makeCity;
})();
