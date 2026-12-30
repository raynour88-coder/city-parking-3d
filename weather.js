// 날씨: 비, 소나기, 눈, 강풍, 태풍. 하늘과 안개, 떨어지는 물방울과 눈, 젖은 길, 쌓인 눈, 바람, 소리, 앞유리와 와이퍼
(function () {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), lim = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k, r, dt) => 1 - Math.exp(-r * dt);
  // rain 빗줄기, snow 눈, wind 바람(m/s), dark 흐림, fog 안개 거리, wet 젖음, grip 접지력, brk 제동력, push 옆으로 밀리는 속도(m/s), leaf 날리는 잎, bolt 번개, wipe 저절로 와이퍼 빠르기
  const KIND = [
    { n: '맑음', rain: 0, snow: 0, wind: 0, dark: 0, wet: 0, grip: 1, brk: 1, push: 0, leaf: 0, bolt: 0, wipe: 0 },
    { n: '비', rain: .42, snow: 0, wind: 2, dark: .5, fog: [30, 330], wet: .8, grip: .94, brk: .88, push: 0, leaf: 0, bolt: 0, wipe: 1, say: '비가 와요' },
    { n: '소나기', rain: .85, snow: 0, wind: 4, dark: .8, fog: [14, 210], wet: 1, grip: .9, brk: .8, push: 0, leaf: 0, bolt: .5, wipe: 2, say: '소나기가 쏟아져요' },
    { n: '눈', rain: 0, snow: 1, wind: 1.6, dark: .62, fog: [16, 230], wet: 0, grip: .74, brk: .6, push: 0, leaf: 0, bolt: 0, wipe: 1, say: '눈이 와요. 길이 미끄러우니 천천히 달리세요' },
    { n: '강풍', rain: 0, snow: 0, wind: 15, dark: .2, fog: [70, 420], wet: 0, grip: 1, brk: 1, push: .4, leaf: 1, bolt: 0, wipe: 0, say: '바람이 세요. 빨리 달리면 차가 옆으로 밀려요' },
    { n: '태풍', rain: 1, snow: 0, wind: 24, dark: 1, fog: [10, 170], wet: 1, grip: .86, brk: .74, push: .8, leaf: .8, bolt: 1, wipe: 2, say: '태풍이에요. 차가 밀리니 핸들을 꼭 잡으세요' }];
  const MODES = ['자동', '끔', '느리게', '빠르게'];

  // 모든 물체의 겉면에 함께 쓰는 값: x 젖음, y 쌓인 눈, z 시간 / 하늘빛 / 바람
  const uWx = { value: new T.Vector4() }, uSkyC = { value: new T.Color() }, uBlow = { value: new T.Vector4() };
  const C = T.ShaderChunk;
  C.normal_pars_fragment += `
uniform vec4 uWx; uniform vec3 uSkyC;
float wxH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float wxN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wxH(i),wxH(i+vec2(1.,0.)),f.x),mix(wxH(i+vec2(0.,1.)),wxH(i+1.),f.x),f.y);}`;
  C.normal_fragment_maps += `
if(uWx.x+uWx.y>.002){
  vec3 wU=(vec4(normal,0.)*viewMatrix).xyz,wP=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
  float wF=smoothstep(.55,.9,wU.y),wG=wF*(1.-smoothstep(.05,.3,wP.y)),wA=wxN(wP.xz*.55)*.65+wxN(wP.xz*2.7)*.35;
  if(uWx.x>.002){
    float pd=wG*smoothstep(.45,.74,wA)*uWx.x,wt=uWx.x*mix(.25,1.,wF);
    diffuseColor.rgb*=1.-.42*wt*(1.-.25*pd);
    float fr=pow(1.-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);
    totalEmissiveRadiance+=uSkyC*wG*uWx.x*fr*mix(.22,.75,pd);
#ifdef STANDARD
    roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.16),wF*uWx.x*.8);
#endif
  }
  if(uWx.y>.002){
    float ch=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)),k=smoothstep(1.-uWx.y*1.15,1.35-uWx.y*1.15,wA+.12)*wF;
    k*=mix(1.,mix(.08+.5*smoothstep(.42,.72,wA),.95,smoothstep(.025,.08,ch)),wG);
#if defined(STANDARD)&&!defined(USE_METALNESSMAP)
    if(metalness>.2)k*=.32;
#endif
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92),k*.94);
#ifdef STANDARD
    roughnessFactor=mix(roughnessFactor,.9,k);
#endif
  }
}`;
  const hook = s => { s.uniforms.uWx = uWx; s.uniforms.uSkyC = uSkyC; };
  T.Material.prototype.onBeforeCompile = hook;
  // 나무: 바람에 휘고 떤다
  const sway = m => {
    m.onBeforeCompile = s => { hook(s); s.uniforms.uBlow = uBlow; s.vertexShader = 'uniform vec4 uBlow;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  if(uBlow.w>.01){vec3 wo=instanceMatrix[3].xyz;float ph=wo.x*.21+wo.z*.17,q=max(0.,transformed.y-.4),b=q*q*.0042*uBlow.w*(.7+.3*sin(uBlow.z*1.7+ph)+.16*sin(uBlow.z*4.3+ph*2.));
  vec3 wd=vec3(uBlow.x,0.,uBlow.y)*mat3(instanceMatrix);wd/=max(.01,length(instanceMatrix[0].xyz));
  transformed+=wd*b;transformed.y-=b*b*.09;transformed+=vec3(sin(uBlow.z*9.+position.x*7.+ph),sin(uBlow.z*11.+position.z*6.),cos(uBlow.z*8.+position.y*5.))*.012*uBlow.w*min(1.,q*.5);}
#endif`); }; m.customProgramCacheKey = () => 'wxsway'; return m;
  };

  // 떨어지고 날리는 것들. kind 0 비, 1 눈, 2 잎, 3 바람 줄기, 4 바닥에 튀는 물
  const VS = `attribute vec4 seed;attribute vec2 q;uniform vec3 uC,uBox,uOff,uRel,uCar,uHalf;uniform vec4 uSl[4];uniform vec3 uSb[4];uniform float kind,uW,uLen,uK,uT,uY;varying vec2 v;varying float al;varying float sd;
float h1(float n){return fract(sin(n)*43758.5453);}
void main(){v=q;sd=seed.w;al=step(seed.w,uK);vec3 p,a,s;float age=0.;
if(kind>3.5){float t=uT*2.6+seed.y*7.,n=floor(t);age=t-n;p=vec3(fract(seed.x+h1(n+seed.w*91.)),0.,fract(seed.z+h1(n*1.7+seed.w*57.)))*uBox;p.xz=mod(p.xz-uC.xz+uBox.xz*.5,uBox.xz)-uBox.xz*.5+uC.xz;p.y=.06;}
else{p=mod(seed.xyz*uBox+uOff-uC+uBox*.5,uBox)-uBox*.5+uC;if(kind>1.5)p.y=uY+seed.y*uBox.y+sin(uT*2.+seed.x*40.)*.3;if(kind>.5&&kind<2.5)p+=vec3(sin(uT*1.3+seed.x*50.),0.,cos(uT*1.1+seed.z*50.))*.22;}
vec3 dc=p-cameraPosition;float d=length(dc);
float c=cos(uCar.z),n=sin(uCar.z);vec2 l=p.xz-uCar.xy;l=vec2(l.x*c+l.y*n,l.y*c-l.x*n);if(abs(l.x)<uHalf.x&&abs(l.y)<uHalf.y&&p.y<uHalf.z)al=0.;
for(int i=0;i<4;i++){vec4 b=uSl[i];if(b.z<=0.)continue;float cc=cos(uSb[i].x),ss=sin(uSb[i].x);vec2 e=p.xz-b.xy;e=vec2(e.x*cc+e.y*ss,e.y*cc-e.x*ss);if(abs(e.x)<b.z&&abs(e.y)<b.w&&p.y<uSb[i].y)al=0.;}
float R=min(uBox.x,uBox.z)*.5;al*=1.-smoothstep(R*.72,R,length(p.xz-uC.xz));
if(kind>3.5){float r=(.02+.075*age)*(.7+seed.w*.7);al*=(1.-age);a=p+vec3(q.x*r,0.,q.y*r);}
else{al*=smoothstep(.35,1.4,d);float w=uW*(.7+.6*seed.w)+(kind<.5||kind>2.5?d*.0011:d*.0005),L=max(w,length(uRel)*uLen*(.7+.6*seed.y));vec3 dir=normalize(uRel);s=normalize(cross(dir,dc)+vec3(1e-4));
if(kind>1.5&&kind<2.5){float t=uT*(3.+seed.w*5.)+seed.x*30.;dir=normalize(vec3(sin(t),cos(t*.8),cos(t)));s=normalize(cross(dir,dc));L=w;w*=.35+.65*abs(sin(t*1.3));}
a=p+dir*q.y*L+s*q.x*w;}
gl_Position=al<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(a,1.);}`;
  const FS = `uniform vec3 col;uniform float kind,op;varying vec2 v;varying float al,sd;
void main(){float a;vec3 c=col;float r=length(v);if(kind<.5||(kind>2.5&&kind<3.5))a=(1.-abs(v.x))*(1.-v.y*v.y);else if(kind<1.5)a=1.-smoothstep(.35,1.,r);else if(kind<2.5){a=step(abs(v.x),1.-v.y*v.y);c*=mix(vec3(.42,.5,.2),vec3(.72,.5,.22),fract(sd*7.));}else a=smoothstep(.45,.75,r)*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4(c,a*al*op);if(gl_FragColor.a<.004)discard;}`;

  // 앞유리에 맺히는 물방울과 눈. 그림 하나에 그리고, 와이퍼가 지나간 자리를 지운다
  const CW = 768, CH = 384;
  function makePane(S) {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, fog: false }), dark = new T.MeshStandardMaterial({ color: '#0c0d0f', roughness: .6, side: T.DoubleSide });
    const spr = f => { const k = document.createElement('canvas'); k.width = k.height = 64; f(k.getContext('2d')); return k; };
    // 물방울은 바깥 풍경이 거꾸로 비쳐 위가 어둡고 아래가 밝다
    const drop = spr(g => { const b = g.createLinearGradient(0, 8, 0, 56); b.addColorStop(0, 'rgba(38,48,58,.62)'); b.addColorStop(.45, 'rgba(120,134,146,.34)'); b.addColorStop(1, 'rgba(236,244,250,.8)'); g.fillStyle = b; g.beginPath(); g.arc(32, 32, 25, 0, 7); g.fill(); g.strokeStyle = 'rgba(20,28,36,.35)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(24, 20, 5, 3.4, -.6, 0, 7); g.fill(); });
    const flake = spr(g => { const b = g.createRadialGradient(32, 32, 2, 32, 32, 30); b.addColorStop(0, 'rgba(250,252,255,.95)'); b.addColorStop(.5, 'rgba(240,246,252,.75)'); b.addColorStop(1, 'rgba(240,246,252,0)'); g.fillStyle = b; g.fillRect(0, 0, 64, 64); });
    let fit = null, acc = 0, fade = 0, run = [], last = 0, clean = true, blades = [];
    const clear = () => { x.clearRect(0, 0, CW, CH); run = []; tex.needsUpdate = true; clean = true; };
    // p0 왼쪽 아래, p1 오른쪽 아래, p2 오른쪽 위, p3 왼쪽 위
    function set(G, p0, p1, p2, p3) {
      const g = new T.PlaneGeometry(1, 1, 8, 6), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) + .5, v = a.getY(i) + .5, p = p0.clone().lerp(p1, u).lerp(p3.clone().lerp(p2, u), v); a.setXYZ(i, p.x, p.y, p.z); }
      const m = new T.Mesh(g, mat); m.renderOrder = 5; m.frustumCulled = false; G.add(m);
      const W = p0.distanceTo(p1), H = p0.distanceTo(p3), up = p3.clone().add(p2).sub(p0).sub(p1).normalize(), right = p1.clone().sub(p0).normalize(), nor = right.clone().cross(up).normalize(); if (nor.x < 0) nor.negate();
      fit = { m, W, H }; blades = arms(G, W, H, (s, h) => p0.clone().addScaledVector(right, s).addScaledVector(up, h).addScaledVector(nor, .012), right, up, nor, dark); fit.b = blades; clear(); turn(blades, S.wipe.a);
    }
    function step(dt, p) {                                 // p: 날씨, 달리는 속도, 지붕 아래인지
      if (!fit) return; const on = p.rain > .02 || p.snow > .02, w = S.wipe; fit.m.visible = !clean || on; for (const b of blades) b.g.visible = on || w.a > .01; turn(blades, w.a);
      if (!on && clean) return; const px = CW / fit.W, py = CH / fit.H, sp = Math.min(1, p.speed / 25), wet = !p.roof;
      const put = (img, r, a, X = Math.random() * CW, Y = Math.random() * CH) => { x.globalAlpha = a; x.drawImage(img, X - r * px, Y - r * py, r * 2 * px, r * 2 * py); };
      if (wet && p.rain > .02) { acc += dt * p.rain * (150 + sp * 170); while (acc > 1) { acc--; const big = Math.random(); put(drop, big > .93 ? .011 + Math.random() * .007 : .003 + big * .0055, .95); } if (run.length < 16 * p.rain && Math.random() < dt * 9 * p.rain) run.push({ x: Math.random() * CW, y: Math.random() * CH * .7, r: .007 + Math.random() * .005, v: .08 + Math.random() * .3, t: 0 }); }
      if (wet && p.snow > .02) { acc += dt * p.snow * (55 + sp * 130); while (acc > 1) { acc--; put(flake, .008 + Math.random() * .013, .85); } }
      // 흘러내리는 물줄기: 빨리 달리면 바람에 밀려 위로 올라간다
      run = run.filter(q => { q.t += dt; const v = q.v * (sp > .5 ? -1.6 * sp : 1) * (.4 + Math.abs(Math.sin(q.t * 3 + q.x))); const y0 = q.y; q.y += v * dt * py; q.x += Math.sin(q.t * 5 + q.x) * dt * .03 * px; x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(q.x - q.r * px * 1.15, Math.min(y0, q.y) - q.r * py * 1.1, q.r * px * 2.3, Math.abs(q.y - y0) + q.r * py * 2.2); x.globalCompositeOperation = 'source-over'; put(drop, q.r, .95, q.x, q.y); return q.t < 6 && q.y > -20 && q.y < CH + 20; });
      // 오래된 물은 마르고 눈은 녹는다
      fade += dt; if (fade > .1) { x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; x.fillStyle = `rgba(0,0,0,${on && wet ? p.snow > .02 ? .006 : .009 + p.rain * .008 : .05})`; x.fillRect(0, 0, CW, CH); x.globalCompositeOperation = 'source-over'; fade = 0; dry = on ? 0 : dry + .1; if (dry > 9) clear(); else clean = false; }
      if (Math.abs(w.a - last) > .001) {
        x.save(); x.scale(px, py); for (const b of blades) { const a0 = Math.min(last, w.a) - .015, a1 = Math.max(last, w.a) + .015, d = w.a > last ? 1 : -1; x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .97; x.fillStyle = '#000'; x.beginPath(); x.moveTo(b.s + Math.cos(a0) * b.r0, fit.H - b.h - Math.sin(a0) * b.r0); x.arc(b.s, fit.H - b.h, b.r1, -a0, -a1, true); x.arc(b.s, fit.H - b.h, b.r0, -a1, -a0, false); x.closePath(); x.fill();
          // 밀려난 물이나 눈이 날 앞쪽과 끝에 남는다
          x.globalCompositeOperation = 'source-over'; const e = w.a + d * .035, end = w.a > w.top - .06 ? 1 : w.a < .06 ? -1 : 0, edge = end && end !== b.end, sn = p.snow > .02; b.end = end; if (edge || sn) { x.globalAlpha = edge ? sn ? .75 : .3 : .1; x.strokeStyle = sn ? '#f4f8fc' : '#dfe8ee'; x.lineWidth = edge ? sn ? .02 : .008 : .01; x.beginPath(); x.moveTo(b.s + Math.cos(e) * b.r0, fit.H - b.h - Math.sin(e) * b.r0); x.lineTo(b.s + Math.cos(e) * b.r1, fit.H - b.h - Math.sin(e) * b.r1); x.stroke(); } }
        x.restore();
      } last = w.a; x.globalAlpha = 1; mat.color.setScalar(p.lit); tex.needsUpdate = true;
    }
    let dry = 0; return { set, step, clear };
  }
  // 와이퍼 한 쌍. 유리 위의 자리(at)와 세 방향을 받아 어디에나 단다. 누운 채 쉬고 왼쪽 기둥 쪽으로 쓸어 올린다
  function arms(G, W, H, at, right, up, nor, mat) {
    const r1 = Math.min(H * .9, W * .47), basis = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, right.clone().cross(up)));
    const back = right.clone().cross(up).dot(nor) < 0 ? -1 : 1;
    return [.12, .53].map(k => { const g = new T.Group(), s = W * k, h = H * .045, add = (w, d, z, X, Y, Z) => { const m = new T.Mesh(new T.BoxGeometry(w, d, z), mat); m.position.set(X, Y, Z * back); g.add(m); }; g.position.copy(at(s, h)); g.quaternion.copy(basis); const t = r1 / .65;
      add(r1 * .6, .012 * t, .008, r1 * .3, 0, .012); add(r1 * .8, .009 * t, .014, r1 * .6, 0, .002); add(.03 * t, .03 * t, .016, 0, 0, .006); G.add(g); return { g, s, h, r0: r1 * .2, r1, q: basis }; });
  }
  const Zt = V(0, 0, 1), Qt = new T.Quaternion(), turn = (L, a) => { for (const b of L) b.g.quaternion.copy(b.q).multiply(Qt.setFromAxisAngle(Zt, a)); };

  function make(X) {                                       // X: scene, still(움직임 줄이기), toast
    const seeds = n => { const g = new T.BufferGeometry(), S = new Float32Array(n * 16), Q = new Float32Array(n * 8), I = []; for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random(), i / n]; for (let k = 0; k < 4; k++) { S.set(s, (i * 4 + k) * 4); Q.set([k & 1 ? 1 : -1, k & 2 ? 1 : -1], (i * 4 + k) * 2); } const a = i * 4; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } g.setAttribute('seed', new T.BufferAttribute(S, 4)); g.setAttribute('q', new T.BufferAttribute(Q, 2)); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3)); g.setIndex(I); return g; };
    const com = { uC: { value: V(0, 0, 0) }, uCar: { value: V(0, 0, 0) }, uHalf: { value: V(2, 1, 1.5) }, uSl: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uSb: { value: [0, 1, 2, 3].map(() => V(0, 0, 0)) }, uT: { value: 0 } };
    const layer = (kind, n, box, w, len, op) => { const u = { ...com, uBox: { value: V(...box) }, uOff: { value: V(0, 0, 0) }, uRel: { value: V(0, -1, 0) }, uW: { value: w }, uLen: { value: len }, uK: { value: 0 }, uY: { value: 0 }, kind: { value: kind }, op: { value: op }, col: { value: new T.Color() } }, m = new T.Mesh(seeds(n), new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; X.scene.add(m); return { m, u, op }; };
    const rain = layer(0, 2600, [30, 16, 30], .0035, .022, .42), snow = layer(1, 2400, [28, 14, 28], .03, .006, .92), leaf = layer(2, 220, [46, 9, 46], .06, 0, 1), gust = layer(3, 90, [50, 7, 50], .006, .11, .2), pop = layer(4, 420, [26, 1, 26], 0, 0, .5);
    const W = { k: 0, auto: false, next: 0, mode: 0, wet: 0, snow: 0, rain: 0, fall: 0, wind: 0, t: 0, gust: 1, dir: .6, night: 0, roof: false, flash: 0, wipe: { a: 0, d: 0, top: 1.62, rest: 0, on: 0 }, KIND, MODES, get now() { return KIND[W.k]; }, get wets() { const q = KIND[W.k]; return q.rain > 0 || q.snow > 0; } };
    W.pane = makePane(W); let boltT = 6, ext = null, extG = null, snd = null;
    // 날씨에 맞춰 빛과 안개를 바꾼다. 시간대를 정한 바로 뒤에 부른다
    W.light = (sun, hemi, fog, night, rgb) => { W.night = night; const q = KIND[W.k]; uSkyC.value.setRGB(...rgb).convertSRGBToLinear(); const g = 1 - night * .62; for (const l of [rain, snow, gust, pop]) l.u.col.value.setRGB(...(l === snow ? [.97, .98, 1] : [.86, .91, .96])).multiplyScalar(l === snow ? 1 - night * .4 : g); leaf.u.col.value.setScalar(1.15 - night * .7); if (!q.dark) return; sun.intensity *= 1 - .9 * q.dark; hemi.intensity *= 1 + .5 * q.dark * (1 - night * .5); hemi.color.lerp(new T.Color('#c4ccd4'), .6 * q.dark); if (q.fog) [fog.near, fog.far] = q.fog; base = hemi.intensity; };
    let base = 0;
    W.set = (k, now) => { W.k = lim(k | 0, 0, KIND.length - 1); if (now) { const q = KIND[W.k]; W.wet = q.wet; W.snow = q.snow; W.rain = q.rain; W.fall = q.snow; W.wind = q.wind; } if (!KIND[W.k].bolt) boltT = 6; };
    // 저절로 바뀌는 날씨
    W.pick = () => { const L = [0, 0, 1, 1, 2, 3, 4, 5].filter(k => k !== W.k); W.next = 80 + Math.random() * 60; return L[Math.random() * L.length | 0]; };
    // 와이퍼 단계: 0 멈춤, 1 느리게, 2 빠르게
    W.speed = () => { const q = KIND[W.k]; return W.mode === 0 ? W.wets && !W.roof ? q.wipe : 0 : W.mode - 1; };
    function wiper(dt, sfx) {
      const w = W.wipe, s = W.speed(); if (!w.d) { w.rest -= dt; if (s && w.rest <= 0) { w.d = 1; w.f = s; sfx(s); } return; }
      const v = w.f === 2 ? 4.6 : 2.7; w.p = (w.p || 0) + w.d * v * dt / w.top; if (w.p >= 1) { w.p = 1; w.d = -1; sfx(w.f, 1); } else if (w.p <= 0) { w.p = 0; w.d = 0; w.rest = s === 2 ? .02 : 1.1; } w.a = w.top * (.5 - .5 * Math.cos(w.p * Math.PI));
    }
    // 매 화면마다. o: cam, c 차 자리, v 속도, half 차 크기, slabs 지붕들, inCar, paused, ac 소리
    W.draw = (dt, o) => {
      const q = KIND[W.k], hold = o.paused ? 0 : dt; W.t += hold; const t = W.t; W.rain += (q.rain - W.rain) * ease(0, .9, hold); W.fall += (q.snow - W.fall) * ease(0, .7, hold); W.wind += (q.wind - W.wind) * ease(0, .8, hold); W.wet += (q.wet - W.wet) * ease(0, q.wet > W.wet ? .35 : .09, hold); W.snow += (q.snow - W.snow) * ease(0, q.snow > W.snow ? .1 : .2, hold);
      W.dir = .6 + Math.sin(t * .05) * .5; W.gust = .62 + .3 * Math.sin(t * .8) * Math.sin(t * .37 + 1) + .14 * Math.sin(t * 2.3) + (Math.sin(t * .23) > .6 ? .22 : 0);
      const wx = Math.cos(W.dir) * W.wind * W.gust, wz = Math.sin(W.dir) * W.wind * W.gust; uWx.value.set(W.wet < .01 ? 0 : W.wet, W.snow < .01 ? 0 : W.snow, t, 0); uBlow.value.set(Math.cos(W.dir), Math.sin(W.dir), t % 1000, W.wind < 3 ? 0 : W.wind * (.35 + .65 * W.gust) * .5);
      com.uC.value.copy(o.cam.position); com.uC.value.y += 2.5; com.uCar.value.set(o.c.x, o.c.y, o.c.a); com.uHalf.value.set(...o.half); com.uT.value = t % 600;
      if (o.slabs) { const L = o.slabs.map(s => [Math.hypot(s.x - o.c.x, s.y - o.c.y), s]).sort((a, b) => a[0] - b[0]).slice(0, 4); for (let i = 0; i < 4; i++) { const s = L[i] && L[i][1]; if (s) { com.uSl.value[i].set(s.x, s.y, s.w / 2, s.h / 2); com.uSb.value[i].set(s.a, s.bot, 0); } else com.uSl.value[i].set(0, 0, 0, 0); } W.roof = L.some(([, s]) => { const dx = o.c.x - s.x, dy = o.c.y - s.y, c = Math.cos(s.a), n = Math.sin(s.a); return s.bot > o.h + 1 && Math.abs(dx * c + dy * n) < s.w / 2 && Math.abs(dy * c - dx * n) < s.h / 2; }); }
      const cx = Math.cos(o.c.a) * o.v, cz = Math.sin(o.c.a) * o.v, go = (l, k, vx, vy, vz, rel = 1) => { l.m.visible = k > .01; if (!l.m.visible) return; l.u.uK.value = k; const f = l.u.uOff.value, b = l.u.uBox.value; f.set((f.x + vx * hold) % b.x, (f.y + vy * hold) % b.y, (f.z + vz * hold) % b.z); l.u.uRel.value.set(vx - cx * rel, vy, vz - cz * rel); };
      go(rain, W.rain, wx * .6, -10 - W.rain * 2, wz * .6); go(snow, W.fall, wx * .8, -1.5, wz * .8); go(leaf, lim((W.wind - 5) / 10, 0, 1) * (q.leaf || .3), wx * .8, 0, wz * .8); go(gust, lim((W.wind - 6) / 10, 0, 1), wx * 1.7, 0, wz * 1.7, .4); go(pop, W.rain, 0, 0, 0);
      rain.u.op.value = rain.op * (o.inCar ? .8 : 1);
      wiper(hold, (f, back) => o.sfx && o.sfx.swish(o.inCar ? .05 : .014, f, back)); if (ext) { const on = W.wets || W.wipe.a > .01; extG.visible = on && !o.robo; turn(ext, W.wipe.a); }
      if (o.inCar) W.pane.step(hold, { rain: W.rain, snow: W.fall, speed: Math.abs(o.v), roof: W.roof, lit: 1 - W.night * .5 });
      // 번개: 화면이 잠깐 밝아지고 조금 뒤에 천둥이 친다
      if (q.bolt && hold) { boltT -= dt * q.bolt; if (boltT < 0) { boltT = 9 + Math.random() * 12; W.flash = X.still ? 0 : 1; const far = .5 + Math.random() * 2; if (o.sfx) o.sfx.thunder(far); } }
      if (W.flash > 0) { W.flash = Math.max(0, W.flash - dt * 2.6); if (base) X.hemi.intensity = base * (1 + 1.3 * W.flash * W.flash); }
      if (W.auto && hold && (W.next -= dt) < 0) return true; return false;
    };
    // 바깥에서 보이는 와이퍼: 차 앞에서 빛을 쏘아 앞유리의 기울기를 재고 그 위에 단다. 유리를 못 찾으면 달지 않는다
    W.outside = (car, K, drop) => {
      if (extG) { if (extG.parent) extG.parent.remove(extG); extG.traverse(o => o.geometry && o.geometry.dispose()); } ext = extG = null; if (drop) return; const hull = car.hull; hull.updateWorldMatrix(true, true);
      const inv = hull.matrixWorld.clone().invert(), rc = new T.Raycaster(), L = hull.children.filter(m => m.isMesh), d = V(-1, 0, 0).transformDirection(hull.matrixWorld), hitAt = (y, z) => { rc.set(V(K.L / 2 + 1, y, z).applyMatrix4(hull.matrixWorld), d); const h = rc.intersectObjects(L, false)[0]; if (!h) return null; const p = h.point.clone().applyMatrix4(inv); let g = h.object.material === X.glass || !!h.object.material.userData.glass; if (!g && h.object.geometry.attributes.color) { const a = h.object.geometry.attributes.color, f = h.face; g = h.object.material === X.part && a.getX(f.a) + a.getY(f.a) + a.getZ(f.a) < .42; } return { p, g }; };
      let best = [], cur = []; for (let y = .55; y < 3.2; y += .025) { const h = hitAt(y, .12), ok = h && h.g && h.p.x > -K.L * .12 && (!cur.length || Math.abs(h.p.x - cur[cur.length - 1].x) < .14); if (ok) cur.push(h.p); else { if (cur.length > best.length) best = cur; cur = h && h.g ? [h.p] : []; } } if (cur.length > best.length) best = cur;
      if (best.length < 8) return; const a = best[0], b = best[Math.min(best.length - 1, Math.ceil(best.length * .9))], half = z => { let w = .2; for (let k = .2; k < K.W / 2; k += .04) { const h = hitAt(a.y + (b.y - a.y) * .3, k * z); if (!h || !h.g) break; w = k; } return w; }, hw = Math.min(half(1), half(-1)); if (hw < .3) return;
      const up = V(b.x - a.x, b.y - a.y, 0), H = up.length(); up.normalize(); const right = V(0, 0, 1), nor = V(up.y, -up.x, 0); if (nor.x < 0) nor.negate();
      // 휘어진 유리에 파묻히지 않게 가운데가 가장 튀어나온 만큼 띄운다
      let out = 0; for (const p of best) out = Math.max(out, (p.x - a.x) * nor.x + (p.y - a.y) * nor.y); extG = new T.Group(); hull.add(extG); const mat = X.part2 = X.part2 || new T.MeshStandardMaterial({ color: '#6d747b', roughness: .45, metalness: .3 }); ext = arms(extG, hw * 2, H, (s, h) => V(a.x, a.y, -hw + s).addScaledVector(up, h).addScaledVector(nor, out + .012), right, up, nor, mat); extG.visible = false; return true;
    };
    // 소리: 빗소리, 바람 소리. 차 안에서는 먹먹하게
    W.sound = (ac, to, o) => {
      if (!snd) { const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const chain = (type, f, Q, rate) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = Q; g.gain.value = 0; s.connect(b).connect(g).connect(to); s.start(); return { b, g }; };
        snd = { buf, hiss: chain('bandpass', 3200, .35, 1), roof: chain('bandpass', 700, .5, .6), wind: chain('bandpass', 420, 1.1, .5), howl: chain('bandpass', 760, 7, .7) }; }
      const t = ac.currentTime, q = o.quiet ? 0 : 1, r = W.rain * q * (W.roof ? .35 : 1), w = lim(W.wind / 24, 0, 1) * q; snd.hiss.g.gain.setTargetAtTime(r * (o.inCar ? .035 : .1), t, .25); snd.roof.g.gain.setTargetAtTime(r * (o.inCar ? .16 : .05), t, .25);
      snd.wind.b.frequency.setTargetAtTime(300 + W.gust * 420, t, .3); snd.wind.g.gain.setTargetAtTime(w * W.gust * (o.inCar ? .2 : .34), t, .3); snd.howl.b.frequency.setTargetAtTime(480 + W.gust * 620, t, .4); snd.howl.g.gain.setTargetAtTime(w * w * W.gust * W.gust * .3, t, .4);
    };
    W.sfx = (ac, to) => snd && {
      swish(v, f, back) { const t = ac.currentTime, d = f === 2 ? .3 : .5, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = snd.buf; b.type = 'bandpass'; b.Q.value = .9; b.frequency.setValueAtTime(back ? 900 : 620, t); b.frequency.linearRampToValueAtTime(back ? 560 : 980, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + d); },
      thunder(far) { const t = ac.currentTime + far * .7, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), D = 3.6, v = .75 / (1 + far * .5); s.buffer = snd.buf; s.loop = true; s.playbackRate.value = .45; b.type = 'lowpass'; b.frequency.setValueAtTime(1500 / (1 + far), t); b.frequency.exponentialRampToValueAtTime(170, t + D); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); for (const [a, k] of [[.35, .3], [.6, .7], [1.1, .28], [1.5, .45], [2.4, .16]]) g.gain.linearRampToValueAtTime(v * k, t + a); g.gain.linearRampToValueAtTime(0, t + D); s.connect(b).connect(g).connect(to); s.start(t); s.stop(t + D); }
    };
    // 달릴수록 바람에 옆으로 밀린다 [동서, 남북] m/s
    W.shove = v => { const q = KIND[W.k]; if (!q.push) return null; const k = q.push * W.gust * lim((Math.abs(v) - 3) / 12, 0, 1); return [Math.cos(W.dir) * k, Math.sin(W.dir) * k]; };
    W.dry = v => { if (v) { W.keep = [uWx.value.x, uWx.value.y]; uWx.value.x = uWx.value.y = 0; } else if (W.keep) [uWx.value.x, uWx.value.y] = W.keep; };   // 차 안은 젖지 않는다
    return W;
  }
  window.WEATHER = { make, hook, sway, KIND };
})();
