// 도둑 추격: 꼬마 경차, 네모 SUV, 금빛 로보캡, 하늘 로드스터, 은빛 강철트럭, 수소 쿠페 74가 경찰차로 변신해 달아나는 차를 쫓는다. 도둑은 막히면 비켜 가고, 많이 벌어지면 느려진다
(function () {
  const T = THREE, H = Math.PI / 2, DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  function make(X) {
    const goal = { x: 0, y: 0, a: 0, l: 1, w: 1 }, C = { on: false, ph: '', t: 0, g: 0, d: 0, k: 0, thief: null, goal }; let m = null, all = null, t = null, was = {}, wail = 0, bumpT = 0, soft = 0, best = 0;
    const thug = X.add('hood', { top: '#1b1c20', bot: '#17181b' }), cop = X.add('suit', { top: '#1d3f78', bot: '#18243c' }); thug.on = cop.on = false;
    const pin = new T.Group(), pm = new T.MeshBasicMaterial({ color: '#ff3b2f' }); pin.add(new T.Mesh(new T.ConeGeometry(.55, 1, 4).rotateX(Math.PI), pm)); pin.visible = false; X.scene.add(pin);
    function set(mm) {
      m = all = mm; C.n = 1; C.of = mm ? 1 + (mm.gang || []).length : 0; C.on = !!m; C.ph = ''; C.g = C.k = 0; thug.on = cop.on = false; pin.visible = false; if (t) t.m.root.visible = false; X.lane(null); if (!m) { C.thief = null; return; }
      ride(m.at); t.m.root.visible = true; was = {}; aim(); C.ph = 'change'; C.t = 0; C.a = C.e = 0; wail = 0; X.dress(0);
    }
    function ride(at) {
      if (!t || t.type !== m.thief || t.color !== m.color) { if (t) X.scene.remove(t.m.root); const M = X.car(m.thief, { paint: m.color }); X.scene.add(M.root); t = { color: m.color, type: m.thief, m: M, k: X.spec(m.thief) }; }
      Object.assign(t, { c: { ...at, turn: 0, d: 0, off: 0 }, v: 0, stuck: 0, roll: 0, sig: 0 }); t.c.d = STREET.choose(t); STREET.settle(t); best = soft = 0; C.thief = t;
    }
    // 공범이 있으면 한 구역쯤 떨어진 빈 찻길에서 나타난다
    function next(me, obs) {
      const g = all.gang[C.n - 1]; if (t) t.m.root.visible = false; m = { ...all, dash: 0, ...g }; C.n++; let good = null, gs = 1e9;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let h = 0; h < 4; h++) { if (i - DX[h] < 0 || i - DX[h] > 2 || j - DY[h] < 0 || j - DY[h] > 2) continue; for (const s of [12, 26, 40]) { ride({ i, j, h, s }); const d = Math.hypot(t.x - me.x, t.y - me.y), q = Math.abs(d - 48) + (X.clear({ x: t.x, y: t.y, a: t.a, w: t.k.L + 3, h: t.k.W + .6 }) ? 0 : 500); if (q < gs) { gs = q; good = { i, j, h, s }; } } }
      ride(good); t.m.root.visible = true; was = {}; aim(); C.g = 0; C.ph = 'run'; C.t = 0; thug.on = cop.on = false; X.toast(C.n === C.of ? '마지막 도둑이 달아나요!' : `${C.n}번째 도둑이 달아나요!`, 3000); X.tone(880, .25, .1, 'triangle');
    }
    const aim = () => { goal.x = t.x; goal.y = t.y; goal.a = t.a; };
    // 앞길이 비었는지: 지금 차로, 갓길 쪽, 가운데 쪽 차례로 살핀다
    function lanes(obs) {
      const c = t.c; if (c.turn || t.v < .5 && t.stuck > 1.6) return 0; const h = c.h * H, cur = c.off || 0, len = 9 + t.v * 1.1, R = 90 - 23.2 - c.s; if (R < 13) return 0;
      const free = o => { const L = Math.min(len, R), u = t.k.base / 2 + 2 + L / 2, v = o - cur, q = { x: t.x + DX[c.h] * u - DY[c.h] * v, y: t.y + DY[c.h] * u + DX[c.h] * v, a: h, w: L, h: t.k.W + .35 }; return !obs.some(b => X.push(q, b)); };
      if (free(best)) { if (best && free(0) && (soft += 1) > 60) { soft = 0; best = 0; } return best; } soft = 0; for (const o of [0, 2.5, -2.7]) if (free(o)) return best = o; return best;
    }
    function tick(dt, me, P, obs, list, now) {              // 잡아서 다 끝나면 true
      if (!m) return false; C.t += dt; was = { x: t.x, y: t.y, a: t.a }; bumpT -= dt;
      const d = C.d = Math.hypot(me.x - t.x, me.y - t.y, P.h || 0); let want = 0;
      if ((C.ph === 'run' || C.ph === 'stop' || C.ph === 'change' && C.t > 2.2) && (wail -= dt) <= 0) { wail = 1.1; C.hi = !C.hi; X.siren(C.hi, 1.16); }   // 웨에엥 하고 오르내린다
      if (C.ph === 'change') {
        const q = C.t / 2.4; X.dress(q); if (q > .08 && !C.a) { C.a = 1; X.tone(300, .5, .06, 'sawtooth'); } if (q > .62 && C.a === 1) { C.a = 2; X.tone(140, .2, .2, 'sine'); X.tone(1200, .3, .06, 'sine'); }
        if (C.t > 3) { C.a = 0; C.ph = 'run'; C.t = 0; X.toast('도둑 차가 달아나요! 가까이 따라붙으세요', 3000); }
      } else if (C.ph === 'run') {
        const fast = m.dash && C.t % 9 > 5.5; if (fast && !C.f && d < 45) X.toast('도둑이 속도를 높여요!', 1400); C.f = fast; want = m.top * (fast ? 1.3 : 1); if (d > 60) want = Math.min(want, 5.5); else if (d > 32) want = Math.min(want, m.top * .72); const left = 90 - 23.2 - t.c.s; if (t.c.turn && t.c.d) want = Math.min(want, 7.5); else if (t.c.d) want = Math.min(want, Math.sqrt(56 + Math.max(0, left) * 9));
        const ro = lanes(obs); if (!t.c.turn) t.c.off += Math.max(-2.6 * dt, Math.min(2.6 * dt, (t.c.s > 90 - 23.2 - 12 ? 0 : ro) - t.c.off)) * Math.min(1, t.v / 4);
        const c = Math.cos(t.a), s = Math.sin(t.a), n = t.k.L / 2 + 1.6 + t.v * .22, nose = { x: t.x + c * n, y: t.y + s * n, a: t.a, w: 3 + t.v * .4, h: t.k.W }; if (t.stuck < 2 && obs.some(b => X.push(nose, b))) { want = Math.min(want, 1.2); t.stuck += t.v < 1.6 ? dt : 0; } else t.stuck = t.stuck > 2 ? t.stuck + dt > 4 ? 0 : t.stuck + dt : 0;
        const near = d < m.reach; C.g = Math.max(0, Math.min(1, C.g + dt * (near ? 1 / m.need : d > m.reach * 2.5 ? -.06 : -.02)));
        if (C.g >= 1) { C.ph = 'stop'; C.t = 0; X.toast('잡았어요! 도둑 차가 멈춥니다', 2600); X.tone(1040, .3, .1, 'triangle'); }
      } else if (C.ph === 'stop') {
        want = t.c.turn ? 5 : 0; if (!t.c.turn) t.c.off += (Math.min(2.6, 2.6) - t.c.off) * Math.min(1, dt * t.v * .3);
        if (!want && t.v < .05 && C.t > .8 && (!P.air && !(P.h > .5) || C.t > 9)) {   // 하늘을 날던 경찰차는 내려앉을 때까지 기다린다. 옥상이나 물 위라 못 내리면 도둑 옆에서 나타난다
          C.ph = 'arrest'; C.t = 0; const L = [t.x + Math.sin(t.a) * 1.3, t.y - Math.cos(t.a) * 1.3]; Object.assign(thug, { x: L[0], y: L[1], a: t.a + Math.PI, on: true, sit: 0, wave: 0, amp: 0 }); const b = me, l = b.a - H; Object.assign(cop, { x: b.x + Math.cos(l) * 1.3, y: b.y + Math.sin(l) * 1.3, a: b.a, on: true, sit: 0, wave: 0, amp: 0 }); if (P.h > .5) { cop.x = t.x - Math.cos(t.a) * 6; cop.y = t.y - Math.sin(t.a) * 6; } X.tone(95, .16, .3, 'sine'); }
      } else if (C.ph === 'arrest') {
        const bx = thug.x - Math.cos(t.a) * 1.15, by = thug.y - Math.sin(t.a) * 1.15, dx = bx - cop.x, dy = by - cop.y, q = Math.hypot(dx, dy), go = q > .08; if (go) { const s = Math.min(q, (q > 6 ? 4.6 : 2.8) * dt); cop.x += dx / q * s; cop.y += dy / q * s; cop.a += ang(Math.atan2(dy, dx) - cop.a) * Math.min(1, 9 * dt); } else cop.a += ang(t.a - cop.a) * Math.min(1, 9 * dt);
        cop.run = q > 6 ? 1 : .3; cop.amp += ((go ? 1 : 0) - cop.amp) * Math.min(1, 8 * dt); cop.ph += (go ? 9 : 0) * dt; thug.wave += (1 - thug.wave) * Math.min(1, 5 * dt); if (!go && !C.e) { C.e = C.t; X.toast('도둑을 체포했어요', 2200); X.tone(784, .2, .1, 'triangle'); } if (C.e && C.t > C.e + 1.9 || C.t > 12) { C.e = 0; if (C.n < C.of) { next(me); return false; } C.ph = 'end'; return true; }
      }
      C.k += ((C.ph === 'change' && C.t < 2.7 ? 1 : 0) - C.k) * Math.min(1, 5 * dt);
      if (C.ph === 'run' || C.ph === 'stop') STREET.flee(t, dt, want, C.ph === 'stop' ? 9 : 5.5); aim(); X.lane(C.ph === 'run' ? me : null, list); return false;
    }
    // 도둑 차에 살짝 부딪히면 접촉으로 세지 않고 더 빨리 잡힌다
    function touch(b, P) {
      if (!m || C.ph === 'change' || P.h > 1.6) return; const h = X.push(b, { x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W }); if (!h) return; P.x += h[0] * h[2]; P.y += h[1] * h[2]; if (bumpT < 0 && C.ph === 'run') { bumpT = 1.2; C.g = Math.min(1, C.g + .22); t.v *= .72; X.jolt(); } P.v = Math.min(P.v, Math.max(0, t.v) + .4);
    }
    function draw(al, now, night) {
      if (!m) return; const k = was.x === undefined || Math.hypot(t.x - was.x, t.y - was.y) > 2 ? 1 : al, x = was.x === undefined ? t.x : was.x + (t.x - was.x) * k, y = was.y === undefined ? t.y : was.y + (t.y - was.y) * k, a = was.a === undefined ? t.a : was.a + ang(t.a - was.a) * k;
      t.m.root.position.set(x, 0, y); t.m.root.rotation.y = -a; for (const w of t.m.wheels) w.children[0].rotation.z = -t.roll / w.userData.r; t.m.head.emissiveIntensity = night ? 2 : 0; t.m.tail.emissiveIntensity = C.ph === 'stop' || C.ph === 'arrest' ? 2.4 : night ? 1 : .1; const f = (C.ph === 'stop' || C.ph === 'arrest') && now % 700 < 350 ? 2.4 : 0; t.m.blink.forEach(b => b.emissiveIntensity = f);
      pin.visible = C.ph === 'run'; pin.position.set(x, 3.1 + Math.sin(now / 160) * .22, y); pin.rotation.y = now / 400; X.flash(C.ph === 'change' ? C.t > 1.7 : C.ph !== '', now);
    }
    return Object.assign(C, { set, tick, touch, draw, box: () => t && m && { x: t.x, y: t.y, a: t.a, w: t.k.L, h: t.k.W }, busy: () => C.on && C.ph !== 'run' });
  }
  window.CHASE = { make };
})();
