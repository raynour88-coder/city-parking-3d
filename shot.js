// 로봇이 쏘는 불빛과 불꽃. 건물이나 차에 닿으면 불꽃만 튀고 아무것도 다치지 않는다
(function () {
  const T = THREE;
  function make({ scene, OBS, push, tone, body, rig, bot }) {
    const boltG = new T.CylinderGeometry(.09, .09, 1.5, 8).rotateZ(Math.PI / 2), boltM = new T.MeshBasicMaterial({ color: '#7fe3ff', fog: false }), bolts = Array.from({ length: 12 }, () => { const m = new T.Mesh(boltG, boltM); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, on: 0 }; });
    const dotC = document.createElement('canvas'); dotC.width = dotC.height = 32; { const x = dotC.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffd98a'); g.addColorStop(1, '#ff6a0000'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
    const dotT = new T.CanvasTexture(dotC), sparks = Array.from({ length: 30 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: dotT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }); let sn = 0;
    const burst = (x, h, y, n, v) => { for (let i = 0; i < n; i++) { const s = sparks[sn = (sn + 1) % sparks.length], a = Math.random() * 6.28; Object.assign(s, { t: .45 + Math.random() * .3, x, h, y, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * Math.random(), vh: v * (.2 + Math.random() * .8), k: .35 + Math.random() * .5 }); s.m.visible = true; } };
    function shoot() { const b = bolts.find(q => !q.on); if (!b) return; const c = body(), s = rig().S, f = Math.cos(c.a), g = Math.sin(c.a); Object.assign(b, { on: 1, x: c.x + f * 1.9 * s - g * s, y: c.y + g * 1.9 * s + f * s, h: 3.05 * s + bot.z, vx: f * 46, vy: g * 46, life: 1.3 }); b.m.rotation.y = -c.a; b.m.visible = true; tone(980, .09, .07, 'sawtooth'); tone(1500, .05, .04, 'square'); }
    function tick(dt) {
      for (const b of bolts) {
        if (!b.on) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; let hit = b.life < 0;
        if (!hit) for (const o of OBS) if (o.tall > b.h && Math.abs(o.x - b.x) < 60 && Math.abs(o.y - b.y) < 60 && push({ x: b.x, y: b.y, a: 0, w: .2, h: .2 }, o)) { hit = true; break; }
        if (hit) { b.on = 0; b.m.visible = false; if (b.life >= 0) burst(b.x, b.h, b.y, 5, 4); }
      }
      for (const s of sparks) if (s.t > 0) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt; s.vh -= 14 * dt; if (s.t <= 0 || s.h < 0) { s.t = 0; s.m.visible = false; } }
    }
    function draw() { for (const b of bolts) if (b.on) b.m.position.set(b.x, b.h, b.y); for (const s of sparks) if (s.t > 0) { s.m.position.set(s.x, s.h, s.y); s.m.scale.setScalar(s.k * Math.min(1, s.t * 4)); } }
    return { shoot, tick, draw, flying: () => bolts.filter(b => b.on).length };
  }
  window.SHOT = { make };
})();
