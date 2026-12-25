// 거리의 사람들. 실제 인체 자료로 빚은 스물세 사람을 뼈대로 움직인다. 모형과 옷감 사진은 bodies.js에 있고, 다 받아지면 거리에 나타난다
(function () {
  const T = THREE, C = c => new T.Color(c).convertSRGBToLinear();
  const DUSK = new T.Color(.35, .36, .4);
  const TOPS = { suit: ['#262b36', '#3b3f46', '#1f2f4a', '#4b443d'], shirt: ['#e9ecef', '#7fa6c9', '#c8553d', '#4c6b52', '#2f3742', '#d9b25b', '#8d8f94'], coat: ['#b99b77', '#5c6a7d', '#7a2f35', '#e6ddcf', '#31353d', '#8a6f5a'], bright: ['#e2574c', '#f0b83c', '#4aa3d8', '#7cbf5a', '#ea8fb0', '#8c6cc9'], old: ['#6d5a4a', '#5e6b58', '#7b7f86', '#8a4b52', '#4b5667'], school: ['#22304d', '#3a3d45', '#4c2f36'] };
  const BOT = { suit: null, pants: ['#2b3446', '#1f2125', '#5b6470', '#8a7a62', '#3d4f6e'], skirt: ['#27303f', '#8a3b46', '#c9b79a', '#4a5b52', '#2b2b30'], old: ['#4d4a45', '#6b6258', '#383d47'] };
  const DARK = ['#17130f', '#1f1814', '#2b1f18', '#3a281c'], GREY = ['#b9b7b3', '#d8d6d2', '#8f8d8a', '#6f6c69'], TINT = ['#17130f', '#1d1712', '#2b1f18', '#3a281c', '#4a3020', '#5a3a24', '#241a1c', '#7a5434'], FAIR = ['#b98d52', '#8a5a30', '#6b3a22', '#3a281c'];
  const TONE = [[1, 1, 1], [1.05, 1.04, 1.03], [.92, .9, .88], [.98, .93, .89], [.84, .8, .77], [1.02, .99, .95]];
  // s 키 배율, v 걷는 속도(m/s)
  const KINDS = {
    suit: { n: '회사원', s: 1, v: 1.45, top: TOPS.suit, bot: null, hair: DARK },
    man: { n: '청년', s: 1.01, v: 1.35, top: TOPS.shirt, bot: BOT.pants, hair: TINT, pat: 1 },
    phone: { n: '전화 보는 청년', s: .99, v: 1.05, top: ['#4a4f57', '#7a8b6f', '#30384a', '#a7a9ac'], bot: BOT.pants, hair: DARK, hold: 1 },
    lady: { n: '긴 머리 여성', s: .94, v: 1.3, top: TOPS.coat, bot: BOT.pants, hair: TINT },
    skirt: { n: '치마 입은 여성', s: .93, v: 1.25, top: TOPS.shirt, bot: BOT.skirt, hair: TINT },
    mom: { n: '장보는 어머니', s: .92, v: 1.15, top: TOPS.coat, bot: BOT.pants, hair: DARK, pat: 1 },
    grandpa: { n: '할아버지', s: .95, v: .85, top: TOPS.old, bot: BOT.old, hair: GREY },
    grandma: { n: '할머니', s: .87, v: .8, top: ['#a5525e', '#7d5f8d', '#b27a4c', '#5d7f88'], bot: BOT.old, hair: GREY },
    teen: { n: '학생', s: .97, v: 1.3, top: TOPS.school, bot: ['#4c5563', '#2c3342'], hair: DARK },
    uncle: { n: '아저씨', s: .98, v: 1.15, top: ['#2f5d8a', '#7a3b3b', '#58764f', '#c9cdd0', '#b98b3e'], bot: BOT.old, hair: DARK, pat: 1 },
    office: { n: '정장 여성', s: .95, v: 1.35, top: ['#2c313b', '#54586a', '#8b7f73', '#6b2f3a', '#d9d4ca'], bot: ['#2c313b', '#3f434c', '#1f2125'], hair: TINT },
    hood: { n: '후드 청년', s: 1, v: 1.2, top: ['#8f9398', '#c9a13b', '#4d7a68', '#b5533f', '#d8d3ca', '#5c5f8d'], bot: ['#23262b', '#6f6553', '#4a5f80'], hair: FAIR, pat: 1 },
    curly: { n: '파마 머리 여성', s: .93, v: 1.2, top: ['#d98a5b', '#5f8f8a', '#b8a2cc', '#efe6d8', '#8a3d4b'], bot: BOT.skirt, hair: FAIR, pat: 1 },
    knit: { n: '털모자 여성', s: .92, v: 1.2, top: ['#e8e2d6', '#a9bfd2', '#d3a3a0', '#7d8f6b', '#3d4350'], bot: ['#3d4f6e', '#1f2125', '#8a7a62'], hair: TINT },
    hiker: { n: '등산복 할아버지', s: .96, v: 1.15, top: ['#c23b34', '#2f6fae', '#e07b26', '#4f8a4a'], bot: ['#3a3d42', '#5c5548'], hair: GREY },
    sunhat: { n: '모자 쓴 할머니', s: .88, v: .85, top: ['#e3a5b0', '#8fb8b0', '#d9c27a', '#9b86b5'], bot: ['#5b4a63', '#4a5560', '#7a5a4a'], hair: GREY },
    worker: { n: '현장 근로자', s: 1.0, v: 1.25, top: ['#3f4b58', '#59616a'], bot: ['#3f4b58', '#6a6354'], hair: DARK },
    runner: { n: '운동하는 사람', s: .99, v: 2.3, top: ['#2bb3a3', '#e2574c', '#f0b83c', '#e9ecef'], bot: ['#23262b', '#2d3a55'], hair: TINT, run: 1 },
    uni: { n: '교복 여학생', s: .92, v: 1.25, top: TOPS.school, bot: ['#4c5563', '#7a3440', '#2f4a63'], hair: DARK },
    boy2: { n: '모자 쓴 아이', s: .62, v: 1.05, top: TOPS.bright, bot: ['#4a6a94', '#6b7a4a', '#8a6a4a'], hair: DARK, pat: 1 },
    girl2: { n: '단발 아이', s: .72, v: 1.12, top: TOPS.bright, bot: ['#3c5273', '#a35a72', '#5a5f66'], hair: DARK },
    boy: { n: '남자아이', s: .7, v: 1.15, top: TOPS.bright, bot: ['#3c5273', '#77694f', '#4a4d52'], hair: DARK, pat: 1 },
    girl: { n: '여자아이', s: .67, v: 1.1, top: ['#f3c6d3', '#fff0c9', '#cfe6f2', '#e98aa5'], bot: ['#e0607f', '#4b6ea8', '#8a6bb5', '#f0b83c'], hair: DARK, pat: 1 },
  };
  // 뼈: 0 골반 1 허리 2 가슴 3 목 4 머리 | 5-7 왼팔 8-10 오른팔 | 11-13 왼다리 14-16 오른다리
  const NB = 17, ROWS = 192, PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
  const HEAD = `attribute vec4 tone, bi, bw, iTop, iSkin; attribute vec3 iBot, iHair; uniform sampler2D uBones;
mat4 boneAt(float b){ int x=int(b+.5)*3, y=int(iTop.w+.5); vec4 a=texelFetch(uBones,ivec2(x,y),0), c=texelFetch(uBones,ivec2(x+1,y),0), d=texelFetch(uBones,ivec2(x+2,y),0); return mat4(a.x,c.x,d.x,0., a.y,c.y,d.y,0., a.z,c.z,d.z,0., a.w,c.w,d.w,1.); }
mat4 skinAt(){ mat4 m=boneAt(bi.x)*bw.x; if(bw.y>.01) m+=boneAt(bi.y)*bw.y; if(bw.z>.01) m+=boneAt(bi.z)*bw.z; if(bw.w>.01) m+=boneAt(bi.w)*bw.w; return m; }
`;
  const PAINT = `float sl=floor(tone.a*255.+.5); vCol=tone.rgb*(sl>3.5?iSkin.rgb*vec3(.8,.725,.665):sl>2.5?iBot*2.9:sl>1.5?iTop.rgb*2.9:sl>.5?iHair*2.9:vec3(1.)); vPat=vec4(position, abs(sl-2.)<.1?floor(iSkin.w):0.);`;
  // 옷 무늬: 1 가로줄, 2 체크, 3 위아래 배색, 4 세로줄
  const CLOTH = `#include <color_fragment>
 diffuseColor.rgb*=vCol; if(vPat.w>.5){ float k=1.; if(vPat.w<1.5) k=mix(1.,.42,smoothstep(.1,.25,sin(vPat.y*105.))); else if(vPat.w<2.5) k=(sin(vPat.y*80.)>.3?.62:1.)*(sin(vPat.z*80.)>.3?.62:1.); else if(vPat.w<3.5) k=vPat.y<1.24?.5:1.; else k=sin(vPat.z*130.)>.72?.7:1.; diffuseColor.rgb*=k; }`;
  let MAP = null, BASES = null; const waiting = [];
  // bodies.js를 풀어 도형으로 만든다
  function unpack() {
    if (BASES || !window.BODIES) return !!BASES;
    const s = atob(BODIES.bin), n = s.length, B = new Uint8Array(n); for (let i = 0; i < n; i++) B[i] = s.charCodeAt(i);
    const D = new DataView(B.buffer), out = {};
    for (const k in BODIES.meta) out[k] = BODIES.meta[k].l.map(([o, nv, io, ni]) => {
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Uint16Array(nv * 2), K = new Uint8Array(nv * 4), I = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4);
      for (let i = 0, q = o; i < nv; i++, q += 28) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = D.getInt16(q + j * 2, true) / 16000; N[i * 4 + j] = D.getInt8(q + 8 + j); K[i * 4 + j] = B[q + 16 + j]; } K[i * 4 + 3] = B[q + 6]; U[i * 2] = D.getUint16(q + 12, true); U[i * 2 + 1] = D.getUint16(q + 14, true); for (let j = 0; j < 4; j++) { I[i * 4 + j] = B[q + 20 + j]; W[i * 4 + j] = B[q + 24 + j]; } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('uv', new T.BufferAttribute(U, 2, true)); g.setAttribute('tone', new T.BufferAttribute(K, 4, true)); g.setAttribute('bi', new T.BufferAttribute(I, 4)); g.setAttribute('bw', new T.BufferAttribute(W, 4, true));
      g.setIndex(new T.BufferAttribute(new Uint16Array(B.buffer.slice(io, io + ni * 2)), 1)); return g;
    });
    MAP = new T.Texture(); MAP.flipY = false; MAP.encoding = T.sRGBEncoding; MAP.anisotropy = 4; const im = new Image(); im.onload = () => { MAP.image = im; MAP.needsUpdate = true; for (const f of waiting.splice(0)) f(); }; im.src = BODIES.img; BODIES.bin = BODIES.img = null; BASES = out; return true;
  }
  function mats(tex) {
    const m = new T.MeshStandardMaterial({ map: MAP, alphaTest: .4, side: T.DoubleSide, roughness: .84, envMapIntensity: .8 }), d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    m.onBeforeCompile = s => { s.uniforms.uBones = tex; s.fragmentShader = 'varying vec4 vPat; varying vec3 vCol;\n' + s.fragmentShader.replace('#include <color_fragment>', CLOTH); s.vertexShader = 'varying vec4 vPat; varying vec3 vCol;\n' + HEAD + s.vertexShader.replace('#include <color_vertex>', PAINT).replace('#include <beginnormal_vertex>', 'mat4 SK=skinAt(); vec3 objectNormal=mat3(SK)*normal;').replace('#include <begin_vertex>', 'vec3 transformed=(SK*vec4(position,1.)).xyz;'); };
    d.onBeforeCompile = s => { s.uniforms.uBones = tex; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=(skinAt()*vec4(position,1.)).xyz;'); };
    m.customProgramCacheKey = () => 'person2'; d.customProgramCacheKey = () => 'person2D'; return [m, d];
  }
  // 한 사람의 자세: 뼈마다 3×4 행렬을 계산해 표(텍스처)의 한 줄에 적는다
  const G = Array.from({ length: NB }, () => new Float64Array(12)), RT = new Float64Array(9), sin = Math.sin, cos = Math.cos, max = Math.max;
  // z축(앞뒤로 흔들기) → y축(비틀기) → x축(옆으로) 순서로 돌린다
  function joint(b, J, z = 0, y = 0, x = 0, up = 0, side = 0) {
    const cz = cos(z), sz = sin(z), cy = cos(y), sy = sin(y), cx = cos(x), sx = sin(x), r = RT, o = G[b], j = J[b], P = PAR[b];
    const a0 = cy * cz, a1 = -cy * sz, a2 = sy, b0 = sz, b1 = cz, b2 = 0, c0 = -sy * cz, c1 = sy * sz, c2 = cy;
    r[0] = a0; r[1] = a1; r[2] = a2; r[3] = cx * b0 - sx * c0; r[4] = cx * b1 - sx * c1; r[5] = cx * b2 - sx * c2; r[6] = sx * b0 + cx * c0; r[7] = sx * b1 + cx * c1; r[8] = sx * b2 + cx * c2;
    const t0 = j[0] - (r[0] * j[0] + r[1] * j[1] + r[2] * j[2]), t1 = j[1] + up - (r[3] * j[0] + r[4] * j[1] + r[5] * j[2]), t2 = j[2] + side - (r[6] * j[0] + r[7] * j[1] + r[8] * j[2]);
    if (P < 0) { o[0] = r[0]; o[1] = r[1]; o[2] = r[2]; o[3] = t0; o[4] = r[3]; o[5] = r[4]; o[6] = r[5]; o[7] = t1; o[8] = r[6]; o[9] = r[7]; o[10] = r[8]; o[11] = t2; return; }
    const p = G[P]; for (let i = 0; i < 12; i += 4) { const e = p[i], f = p[i + 1], g = p[i + 2]; o[i] = e * r[0] + f * r[3] + g * r[6]; o[i + 1] = e * r[1] + f * r[4] + g * r[7]; o[i + 2] = e * r[2] + f * r[5] + g * r[8]; o[i + 3] = e * t0 + f * t1 + g * t2 + p[i + 3]; }
  }
  // 디딜 때는 발이 일정한 속도로 뒤로 가야 땅에서 미끄러지지 않는다. 앞으로 내딛는 동안은 매끄럽게 잇는다
  const swing = q => { let t = (q / Math.PI + .5) % 2; if (t < 0) t += 2; return t < 1 ? ((-8 * t + 12) * t - 2) * t - 1 : 1 - 2 * (t - 1); };
  const mix = (a, b, t) => a + (b - a) * t;
  function pose(p, B, d, D, row) {
    const J = B.J, ph = p.ph, am = p.amp, sit = p.sit, wv = p.wave, run = d.run ? am : (p.run || 0) * am, leg = [], T0 = performance.now() * .001 + p.x; let low = 9;
    for (const s of [0, 1]) {
      const q = ph + s * Math.PI, c = max(0, cos(q)), h = 11 + s * 3, th = mix(am * .05 + run * .12 + Math.asin(sin(.43 * am) * swing(q)), 1.5, sit), k = mix(.04 + am * (.1 + (.85 + run * .5) * Math.pow(c, 1.4)), 1.5, sit), ft = mix(-(th - k) * .72 + am * .1 * max(0, sin(q)), 0, sit), pitch = th - k + ft;
      const L1 = J[h][1] - J[h + 1][1], L2 = J[h + 1][1] - J[h + 2][1], H = J[h + 2][1] - B.low; low = Math.min(low, J[h][1] - L1 * cos(th) - L2 * cos(th - k) - H * cos(pitch) - (pitch < 0 ? -sin(pitch) * .15 : sin(pitch) * .06)); leg.push([th, k, ft]);
    }
    const S = sin(ph), up = mix(-low, .47 - J[11][1], sit), tw = am * .09 * S * (1 - sit), idle = (1 - am) * (1 - sit);
    joint(0, J, -.02 * am - run * .1, tw, am * .022 * cos(ph), up, idle * .012 * sin(T0 * .7)); joint(1, J, 0, -tw * .8, -am * .02 * cos(ph)); joint(2, J, .012 * sin(T0 * 1.6), -tw * 1.1, idle * .015 * sin(T0 * .7)); joint(3, J, d.hold ? -.18 : 0, tw * .5); joint(4, J, d.hold ? -.24 : .02 * am, tw * .5 + idle * .3 * sin(T0 * .31) * sin(T0 * .17));
    for (const s of [0, 1]) {
      const b = 5 + s * 3, q = ph + s * Math.PI, hold = s && d.hold ? 1 : 0, w = s ? wv : 0; let u = -am * (.4 + run * .25) * sin(q), e = .1 + am * (.2 - .16 * sin(q)) + run * 1.25, o = 0;
      u = mix(u, hold ? .7 : .45, max(hold, sit * (1 - hold))); e = mix(e, hold ? 1.85 : .8, max(hold, sit)); if (w > .01) { u = mix(u, 0, w); e = mix(e, .3, w); o = -w * (2.6 + .28 * S); }
      joint(b, J, u, 0, o); joint(b + 1, J, e, hold * -.35); joint(b + 2, J, hold * .2, hold * -1.2);
      const h = 11 + s * 3; joint(h, J, leg[s][0], 0, 0); joint(h + 1, J, -leg[s][1]); joint(h + 2, J, leg[s][2]);
    }
    let i = row * NB * 12; for (let b = 0; b < NB; b++) { const g = G[b]; for (let k = 0; k < 12; k++) D[i++] = g[k]; }
  }
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const DIST = [11, 30, 115];   // 거리에 따라 면을 세 단계로 줄인다
  function makePeople(scene, cap = 22) {
    const sets = {}, all = [], M = new T.Matrix4(), S = new T.Vector3(), D = new Float32Array(ROWS * NB * 12), bones = new T.DataTexture(D, NB * 3, ROWS, T.RGBAFormat, T.FloatType), uB = { value: bones };
    // 발밑 그늘
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x2 = cv.getContext('2d'), gr = x2.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.45, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
    const foot = new T.InstancedMesh(new T.PlaneGeometry(.95, .72).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ROWS); foot.frustumCulled = false; foot.count = 0; scene.add(foot);
    function build() {
      const [m, dm] = mats(uB);
      for (const k in KINDS) sets[k] = { d: KINDS[k], B: BODIES.meta[k], lod: BASES[k].map((b, l) => {
        const g = new T.BufferGeometry(); g.index = b.index; for (const n in b.attributes) g.attributes[n] = b.attributes[n]; const me = new T.InstancedMesh(g, m, cap); me.customDepthMaterial = dm; me.castShadow = l < 2; me.frustumCulled = false; me.count = 0;
        const at = {}; for (const [n, z] of [['iTop', 4], ['iBot', 3], ['iHair', 3], ['iSkin', 4]]) { at[n] = new T.InstancedBufferAttribute(new Float32Array(cap * z), z); at[n].setUsage(T.DynamicDrawUsage); g.setAttribute(n, at[n]); } scene.add(me); return { me, at };
      }) };
    }
    if (unpack() && MAP.image) build(); else waiting.push(build);
    const add = (kind, o = {}) => { const d = KINDS[kind], c = q => { const x = C(q).lerp(DUSK, .03); return [x.r, x.g, x.b]; }, top = o.top || pick(d.top), p = { kind, x: 0, y: 0, a: 0, h: 0, ph: rnd() * 6, amp: 0, sit: 0, wave: 0, on: true, s: d.s * (.96 + rnd() * .08), w: .95 + rnd() * .12, v: d.v * (.92 + rnd() * .16), top: c(top), bot: c(o.bot || (d.bot ? pick(d.bot) : top)), hair: c(pick(d.hair)), skin: [...pick(TONE), (d.pat && !o.top ? pick([0, 0, 1, 2, 3, 4]) : 0) + .1], ...o.set }; all.push(p); return p; };
    // 가까운 사람부터 그린다
    function sync(cx, cy, far = DIST[2]) {
      let row = 0, ft = 0; const by = {}, seen = []; for (const p of all) { if (!p.on) continue; const d = (p.x - cx) ** 2 + (p.y - cy) ** 2; if (d < far * far) seen.push([d, p]); }
      if (seen.length > ROWS) { seen.sort((a, b) => a[0] - b[0]); seen.length = ROWS; } for (const e of seen) (by[e[1].kind] = by[e[1].kind] || []).push(e);
      for (const k in sets) {
        const Q = sets[k]; for (const l of [0, 1, 2]) { const { me, at } = Q.lod[l], lo = l ? DIST[l - 1] ** 2 : -1, hi = l < 2 ? DIST[l] ** 2 : 1e9, L = (by[k] || []).filter(e => e[0] > lo && e[0] <= hi); if (L.length > cap) L.length = cap;
        L.forEach(([, p], i) => { pose(p, Q.B, Q.d, D, row); M.makeRotationY(-p.a).scale(S.set(p.s * p.w, p.s, p.s * p.w)).setPosition(p.x, p.h || 0, p.y); me.setMatrixAt(i, M); if (l < 2 && !p.sit) { M.setPosition(p.x, (p.h || 0) + .012, p.y); foot.setMatrixAt(ft++, M); } at.iTop.array.set(p.top, i * 4); at.iTop.array[i * 4 + 3] = row++; at.iBot.array.set(p.bot, i * 3); at.iHair.array.set(p.hair, i * 3); at.iSkin.array.set(p.skin, i * 4); });
        me.count = L.length; me.visible = L.length > 0; if (L.length) { me.instanceMatrix.needsUpdate = true; for (const n in at) at[n].needsUpdate = true; } }
      }
      foot.count = ft; foot.visible = ft > 0; foot.instanceMatrix.needsUpdate = true; if (row) bones.needsUpdate = true;
    }
    return { all, add, sync, KINDS, sets };
  }
  window.PEOPLE = { makePeople, KINDS, ready: unpack };
  if (window.BODIES) unpack();
})();
