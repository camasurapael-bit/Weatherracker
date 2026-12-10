/* =====================================================================
   Animated weather backgrounds (canvas, no libraries)
   - one layer behind the whole app, one inside the hero card
   - reacts to the weather code + day/night shown on the home screen
   - pauses when the tab is hidden, honours "reduce motion", can be switched off
   ===================================================================== */
(function () {
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  /* ---------- sprites, drawn once ---------- */
  function cloudSprite() {
    const c = document.createElement('canvas'); c.width = 320; c.height = 150;
    const x = c.getContext('2d');
    [[80, 98, 56], [138, 72, 68], [205, 90, 60], [258, 104, 42], [118, 108, 52], [190, 110, 52]].forEach(([bx, by, r]) => {
      const g = x.createRadialGradient(bx, by, 0, bx, by, r);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.55, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(bx, by, r, 0, TAU); x.fill();
    });
    return c;
  }
  function fogSprite() {
    const c = document.createElement('canvas'); c.width = 520; c.height = 110;
    const x = c.getContext('2d');
    x.translate(260, 55); x.scale(1, .22);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 260);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(-260, -260, 520, 520);
    return c;
  }
  const CLOUD = cloudSprite(), FOG = fogSprite();

  /* ---------- weather code -> what to animate ---------- */
  function configFor(code, isDay) {
    const night = isDay === 0;
    const c = { night, rain: 0, snow: 0, storm: false, cloud: 0, fog: false, sun: false, stars: 0 };
    if (code === 0) { c.cloud = 0; }
    else if (code <= 2) { c.cloud = 1; }
    else if (code === 3) { c.cloud = 2; }
    else if (code === 45 || code === 48) { c.fog = true; c.cloud = 1; }
    else if (code >= 51 && code <= 57) { c.rain = 1; c.cloud = 2; }
    else if (code === 61 || code === 80) { c.rain = 1; c.cloud = 2; }
    else if (code === 63 || code === 81) { c.rain = 2; c.cloud = 2; }
    else if (code === 65 || code === 66 || code === 67 || code === 82) { c.rain = 3; c.cloud = 2; }
    else if ((code >= 71 && code <= 77) || code === 85 || code === 86) { c.snow = (code === 75 || code === 86) ? 2 : 1; c.cloud = 2; }
    else if (code >= 95) { c.rain = 3; c.storm = true; c.cloud = 2; }
    c.sun = !night && code <= 2;
    c.stars = night && !c.rain && !c.snow && !c.fog ? (c.cloud >= 2 ? .35 : 1) : 0;
    return c;
  }

  /* ---------- lightning is shared so both layers flash together ---------- */
  const shared = { flash: 0, bolt: null, next: 2.5, again: false };
  function makeBolt() {
    const pts = []; let x = rnd(.2, .8), y = 0; const end = rnd(.45, .72);
    pts.push([x, y]);
    while (y < end) { y += rnd(.04, .09); x += rnd(-.06, .06); pts.push([x, y]); }
    return pts;
  }
  function stepStorm(dt, active) {
    if (!active) { shared.flash = 0; shared.bolt = null; return; }
    shared.next -= dt;
    if (shared.next <= 0) { shared.flash = 1; shared.bolt = makeBolt(); shared.again = Math.random() < .5; shared.next = rnd(3.5, 9); }
    if (shared.flash > 0) {
      shared.flash = Math.max(0, shared.flash - dt * 2.6);
      if (shared.again && shared.flash < .4) { shared.flash = .85; shared.again = false; }
      if (shared.flash === 0) shared.bolt = null;
    }
  }

  /* ---------- a scene = one canvas ---------- */
  class Scene {
    constructor(cv, opt) {
      this.cv = cv; this.ctx = cv.getContext('2d'); this.opt = opt;
      this.cfg = null; this.w = 0; this.h = 0; this.dpr = 1; this.t = rnd(0, 50);
      this.shoot = null; this.nextShoot = rnd(5, 10);
      if ('ResizeObserver' in window) new ResizeObserver(() => this.resize()).observe(cv);
      else window.addEventListener('resize', () => this.resize());
    }
    visible() { return !!this.cv.offsetParent || this.cv.getClientRects().length > 0; }
    setCfg(cfg) { this.cfg = cfg; this.build(); if (reduce) this.draw(0); }
    resize() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight;
      if (!w || !h || (w === this.w && h === this.h)) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.w = w; this.h = h;
      this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
      this.build(); if (reduce) this.draw(0);
    }
    build() {
      const c = this.cfg, o = this.opt;
      if (!c || !this.w) return;
      const area = Math.max(.35, Math.min(2.2, this.w * this.h / (390 * 844)));
      const n = (base) => Math.max(0, Math.round(base * area * o.density));
      this.rain = []; this.snow = []; this.stars = []; this.clouds = []; this.fogs = []; this.motes = [];
      const rn = [0, 42, 90, 150][c.rain];
      for (let i = 0; i < n(rn); i++) {
        const near = Math.random() < .4;
        this.rain.push({ x: rnd(0, this.w * 1.25), y: rnd(-this.h, this.h), l: near ? rnd(16, 26) : rnd(9, 16), v: near ? rnd(820, 1050) : rnd(520, 720), near });
      }
      const sn = [0, 46, 105][c.snow];
      for (let i = 0; i < n(sn); i++) {
        const big = Math.random() < .35;
        this.snow.push({ x: rnd(0, this.w), y: rnd(-this.h, this.h), r: big ? rnd(2, 3.2) : rnd(1, 1.8), v: big ? rnd(34, 58) : rnd(20, 38), sw: rnd(.6, 1.6), ph: rnd(0, TAU), big });
      }
      for (let i = 0; i < n(70 * c.stars); i++) this.stars.push({ x: rnd(0, this.w), y: rnd(0, this.h * .78), r: rnd(.5, 1.5), ph: rnd(0, TAU), sp: rnd(.6, 2.2) });
      const cc = [0, 3, 5][c.cloud];
      for (let i = 0; i < Math.round(cc * o.clouds); i++) {
        const s = rnd(.7, 1.7);
        this.clouds.push({ x: rnd(-200, this.w), y: rnd(-10, this.h * .6), s, v: rnd(5, 16) * (s > 1.2 ? 1.2 : 1), a: rnd(.5, 1) });
      }
      if (c.fog) for (let i = 0; i < 4; i++) this.fogs.push({ y: this.h * (.2 + i * .2), v: rnd(.12, .25), off: rnd(0, TAU), a: rnd(.5, .9) });
      if (c.sun) for (let i = 0; i < n(14); i++) this.motes.push({ x: rnd(0, this.w), y: rnd(0, this.h), r: rnd(.8, 2), v: rnd(6, 16), ph: rnd(0, TAU) });
    }
    draw(dt) {
      const c = this.cfg, ctx = this.ctx, w = this.w, h = this.h;
      if (!c || !w) return;
      const A = this.opt.alpha, t = (this.t += dt);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // warm sun glow from the top-right corner, gently breathing
      if (c.sun) {
        const p = .86 + .14 * Math.sin(t * .6);
        const g = ctx.createRadialGradient(w * .9, -h * .02, 0, w * .9, -h * .02, w * 1.05);
        g.addColorStop(0, 'rgba(255,200,70,' + (.2 * p * A).toFixed(3) + ')');
        g.addColorStop(.45, 'rgba(255,165,40,' + (.06 * p * A).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,165,40,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,220,120,' + (.35 * A).toFixed(2) + ')';
        ctx.beginPath();
        this.motes.forEach((m) => {
          m.y -= m.v * dt; m.x += Math.sin(t * .5 + m.ph) * 4 * dt;
          if (m.y < -4) { m.y = h + 4; m.x = rnd(0, w); }
          ctx.moveTo(m.x + m.r, m.y); ctx.arc(m.x, m.y, m.r, 0, TAU);
        });
        ctx.fill();
      }
      // cool moon-side glow on clear nights
      if (c.night && c.stars) {
        const g = ctx.createRadialGradient(w * .12, -h * .02, 0, w * .12, -h * .02, w * .9);
        g.addColorStop(0, 'rgba(120,150,255,' + (.14 * A).toFixed(3) + ')'); g.addColorStop(1, 'rgba(120,150,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }

      // twinkling stars + an occasional shooting star
      if (this.stars.length) {
        ctx.fillStyle = '#fff';
        this.stars.forEach((s) => {
          ctx.globalAlpha = (.18 + .82 * (.5 + .5 * Math.sin(t * s.sp + s.ph))) * .8 * A;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
        });
        ctx.globalAlpha = 1;
        if (!reduce) {
          this.nextShoot -= dt;
          if (!this.shoot && this.nextShoot <= 0) { this.shoot = { x: rnd(w * .3, w), y: rnd(0, h * .25), vx: -rnd(380, 520), vy: rnd(160, 240), life: 1 }; this.nextShoot = rnd(9, 18); }
          if (this.shoot) {
            const s = this.shoot; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 1.4;
            if (s.life <= 0) this.shoot = null;
            else {
              ctx.strokeStyle = 'rgba(255,255,255,' + (s.life * .9 * A).toFixed(2) + ')'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * .09, s.y - s.vy * .09); ctx.stroke();
            }
          }
        }
      }

      // drifting clouds
      if (this.clouds.length) {
        const base = (c.cloud === 2 ? .11 : .07) * (c.night ? .7 : 1) * A;
        this.clouds.forEach((cl) => {
          cl.x += cl.v * dt;
          if (cl.x > w + 40) cl.x = -320 * cl.s;
          ctx.globalAlpha = Math.min(.6, base * cl.a);
          ctx.drawImage(CLOUD, cl.x, cl.y, 320 * cl.s, 150 * cl.s);
        });
        ctx.globalAlpha = 1;
      }

      // slow fog banks
      this.fogs.forEach((f) => {
        ctx.globalAlpha = .16 * f.a * A;
        const fw = w * 1.7, x = -w * .35 + Math.sin(t * f.v + f.off) * w * .22;
        ctx.drawImage(FOG, x, f.y - 55, fw, 110);
      });
      ctx.globalAlpha = 1;

      // rain: far + near layers drawn as two batched strokes
      if (this.rain.length) {
        ctx.lineCap = 'round';
        [false, true].forEach((near) => {
          ctx.strokeStyle = 'rgba(176,214,255,' + ((near ? .42 : .2) * A).toFixed(3) + ')';
          ctx.lineWidth = near ? 1.4 : 1;
          ctx.beginPath();
          this.rain.forEach((d) => {
            if (d.near !== near) return;
            d.y += d.v * dt; d.x -= d.v * .18 * dt;
            if (d.y > h + d.l) { d.y = -d.l; d.x = rnd(0, w * 1.25); }
            ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * .18, d.y + d.l);
          });
          ctx.stroke();
        });
      }

      // snow
      if (this.snow.length) {
        [false, true].forEach((big) => {
          ctx.fillStyle = 'rgba(255,255,255,' + ((big ? .85 : .55) * A).toFixed(2) + ')';
          ctx.beginPath();
          this.snow.forEach((f) => {
            if (f.big !== big) return;
            f.y += f.v * dt; f.x += Math.sin(t * f.sw + f.ph) * 16 * dt;
            if (f.y > h + 4) { f.y = -4; f.x = rnd(0, w); }
            ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, TAU);
          });
          ctx.fill();
        });
      }

      // lightning
      if (c.storm && shared.flash > 0) {
        ctx.fillStyle = 'rgba(190,206,255,' + (shared.flash * .17 * A).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
        if (shared.bolt && shared.flash > .3) {
          ctx.save();
          ctx.strokeStyle = 'rgba(238,242,255,' + Math.min(1, shared.flash * 1.1).toFixed(2) + ')';
          ctx.lineWidth = 1.7; ctx.lineJoin = 'round'; ctx.shadowColor = '#9db6ff'; ctx.shadowBlur = 14;
          ctx.beginPath();
          shared.bolt.forEach((p, i) => { const X = p[0] * w, Y = p[1] * h; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
          ctx.stroke(); ctx.restore();
        }
      }
    }
  }

  /* ---------- wiring ---------- */
  const app = document.querySelector('.app');
  const mainCv = document.getElementById('fx'), heroCv = document.getElementById('fx-hero');
  const scenes = [];
  if (mainCv) scenes.push(new Scene(mainCv, { alpha: 1, density: 1, clouds: 1 }));
  if (heroCv) scenes.push(new Scene(heroCv, { alpha: 1.5, density: 1.1, clouds: .8 }));

  let cfg = null, key = '', enabled = true, raf = 0, last = 0;
  const anyStorm = () => !!(cfg && cfg.storm && enabled);

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const d = (ts - last) / 1000;
    if (d < 0.028) return;               // ~35 fps is plenty for ambient motion and easy on battery
    last = ts;
    const dt = Math.min(d, .06);
    stepStorm(dt, anyStorm());
    scenes.forEach((s) => { if (s.visible()) s.draw(dt); });
  }
  function run() {
    if (reduce || raf || !enabled || !cfg || document.hidden) return;
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else run(); });

  window.FX = {
    setWeather(code, isDay) {
      const k = code + ':' + (isDay === 0 ? 'n' : 'd');
      if (k === key) return;
      key = k; cfg = configFor(code, isDay);
      scenes.forEach((s) => { s.resize(); s.setCfg(cfg); });
      run();
    },
    setEnabled(on) {
      enabled = !!on;
      if (app) app.classList.toggle('fx-off-user', !enabled);
      if (!enabled) { stop(); scenes.forEach((s) => { if (s.w) s.ctx.clearRect(0, 0, s.cv.width, s.cv.height); }); }
      else { scenes.forEach((s) => { s.resize(); s.build(); }); run(); }
    },
    setScreen(name) { if (app) app.classList.toggle('fx-off', name === 'map'); }
  };
})();
