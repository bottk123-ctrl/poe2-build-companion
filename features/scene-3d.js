/* features/scene-3d.js — «Кузница»: 3D-фон, кристалл-эмблема и tilt карточек.
   Только vanilla JS + Canvas 2D + CSS-переменные. Без внешних библиотек и CDN.
   Не зависит от DOM плагинов: фон и эмблема живут в собственных узлах,
   tilt — по делегированию pointer-событий, поэтому перерисовки плагинов ему не страшны. */
(function () {
  'use strict';
  if (window.__forge3d) return;
  window.__forge3d = true;

  var doc = document;
  var hasCanvas = (function () {
    try { var c = doc.createElement('canvas'); return !!(c.getContext && c.getContext('2d')); }
    catch (e) { return false; }
  })();
  if (!hasCanvas || !doc.body) return;

  var TAU = Math.PI * 2;
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var mqFine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
  function isReduced() { return !!(mqReduce && mqReduce.matches); }
  function isFine() { return !!(mqFine && mqFine.matches); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }

  /* ---------- палитра и спрайты свечения ---------- */
  var COLORS = {
    ember: [255, 138, 61],
    deep:  [217, 98, 31],
    brass: [217, 178, 106],
    blood: [192, 71, 58],
    ink:   [239, 228, 210]
  };
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function makeGlow(c, core) {
    var s = 64, cv = doc.createElement('canvas'); cv.width = cv.height = s;
    var g = cv.getContext('2d');
    var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,246,232,' + core + ')');
    gr.addColorStop(0.16, rgba(c, 0.82));
    gr.addColorStop(0.42, rgba(c, 0.26));
    gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return cv;
  }
  var GLOW = {};
  Object.keys(COLORS).forEach(function (k) { GLOW[k] = makeGlow(COLORS[k], k === 'ink' ? 0.72 : 0.95); });

  /* ================= фоновая 3D-сцена ================= */
  var bgWrap = doc.createElement('div');
  bgWrap.id = 'bg3d'; bgWrap.setAttribute('aria-hidden', 'true');
  var bgCanvas = doc.createElement('canvas');
  bgCanvas.id = 'bg3d-canvas';
  bgWrap.appendChild(bgCanvas);
  doc.body.insertBefore(bgWrap, doc.body.firstChild);
  var bgCtx = bgCanvas.getContext('2d');

  var W = 0, H = 0, DPR = 1;
  var parts = [], flashes = [], rings = [];
  var cam = { mx: 0, my: 0, tx: 0, ty: 0, sy: 0, tsy: 0 };
  var nextBurst = 1.3;

  var KIND_COLORS = {
    ember: ['ember', 'ember', 'ember', 'deep', 'brass', 'brass', 'blood', 'ink'],
    shard: ['brass', 'ember', 'deep', 'brass', 'ink', 'blood'],
    spark: ['ember', 'ember', 'brass', 'ink'],
    dust:  ['ink', 'ink', 'brass', 'ember']
  };
  function pickKind() {
    var r = Math.random();
    return r < 0.5 ? 'ember' : r < 0.76 ? 'shard' : r < 0.9 ? 'spark' : 'dust';
  }
  function makePart(kind, z) {
    var p = {
      kind: kind || pickKind(),
      x: rand(-1.4, 1.4), y: rand(-1.35, 1.35),
      z: z || (0.32 + Math.pow(Math.random(), 0.8) * 3.1),
      col: null, size: 8, alpha: 0.6, vy: 0.02, vz: 0.012,
      swayA: rand(0.006, 0.03), swayF: rand(0.25, 0.8), swayP: rand(0, TAU),
      tw: rand(0.6, 2.2), twP: rand(0, TAU), flare: Math.random() < 0.3,
      rot: rand(0, TAU), vrot: rand(-0.7, 0.7), tumP: rand(0, TAU), tumF: rand(0.5, 1.5),
      tail: 12, sx: 0, sy: 0, depth: 0.5, vis: false
    };
    p.col = pick(KIND_COLORS[p.kind]);
    if (p.kind === 'ember') {
      p.size = rand(6.5, 15); p.alpha = rand(0.5, 0.95);
      p.vy = rand(0.012, 0.048); p.vz = rand(0.008, 0.034);
    } else if (p.kind === 'shard') {
      p.size = rand(3.4, 8.2); p.alpha = rand(0.32, 0.62);
      p.vy = rand(0.008, 0.03); p.vz = rand(0.004, 0.022);
    } else if (p.kind === 'spark') {
      p.size = rand(1.6, 2.6); p.alpha = rand(0.6, 1);
      p.vy = rand(0.055, 0.16); p.vz = rand(0.015, 0.05);
      p.tail = rand(10, 26); p.vrot = 0;
    } else {
      p.size = rand(2.2, 4.6); p.alpha = rand(0.2, 0.42);
      p.vy = rand(0.004, 0.016); p.vz = rand(0.002, 0.012);
      p.swayA = rand(0.002, 0.012);
    }
    return p;
  }
  function targetCount() { return clamp(Math.round(W * H / 13000) + 46, 68, 130); }
  function adjustParts() {
    var n = targetCount();
    while (parts.length < n) parts.push(makePart());
    if (parts.length > n) parts.length = n;
  }
  function updateScrollRef() {
    var se = doc.scrollingElement || doc.documentElement;
    var max = Math.max(1, (se ? se.scrollHeight : H) - (window.innerHeight || H));
    var y = window.pageYOffset || (se ? se.scrollTop : 0) || 0;
    cam.tsy = clamp(y / max, 0, 1) * 0.16;
  }
  function resizeBg() {
    W = Math.max(1, window.innerWidth || doc.documentElement.clientWidth || 1280);
    H = Math.max(1, window.innerHeight || doc.documentElement.clientHeight || 800);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    bgCanvas.width = Math.max(1, Math.round(W * DPR));
    bgCanvas.height = Math.max(1, Math.round(H * DPR));
    adjustParts();
    updateScrollRef();
  }

  function spawnBurst() {
    if (!W || !H) return;
    var ox, oy, i;
    var near = [];
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.vis && p.depth > 0.45 && p.sx > W * 0.06 && p.sx < W * 0.94 && p.sy > H * 0.08 && p.sy < H * 0.9) near.push(p);
    }
    if (near.length && Math.random() < 0.65) {
      var src = pick(near); ox = src.sx; oy = src.sy;
    } else {
      ox = rand(W * 0.08, W * 0.92); oy = rand(H * 0.1, H * 0.86);
    }
    rings.push({ x: ox, y: oy, life: 0.5, max: 0.5, r0: 3, r1: rand(20, 42) });
    var n = 4 + ((Math.random() * 6) | 0);
    for (var k = 0; k < n; k++) {
      var a = rand(0, TAU), sp = rand(28, 120), life = rand(0.45, 1.15);
      flashes.push({
        x: ox, y: oy, px: ox, py: oy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - rand(6, 32),
        life: life, max: life, size: rand(1.1, 2.3),
        col: pick(['ember', 'ember', 'brass', 'ink', 'deep'])
      });
    }
    if (flashes.length > 140) flashes.splice(0, flashes.length - 140);
  }

  function stepBg(dt, t) {
    var k1 = Math.min(1, dt * 3.4), k2 = Math.min(1, dt * 4.2);
    cam.mx += (cam.tx - cam.mx) * k1;
    cam.my += (cam.ty - cam.my) * k1;
    cam.sy += (cam.tsy - cam.sy) * k2;

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y -= p.vy * dt;
      p.x += Math.sin(t * p.swayF + p.swayP) * p.swayA * dt;
      p.z -= p.vz * dt;
      if (p.vrot) p.rot += p.vrot * dt;
      if (p.y < -1.38) { p.y = 1.38; p.x = rand(-1.4, 1.4); }
      if (p.x < -1.5) p.x = 1.5; else if (p.x > 1.5) p.x = -1.5;
      if (p.z < 0.3) { p.z = rand(2.6, 3.45); p.x = rand(-1.4, 1.4); p.y = rand(-1.2, 1.38); }
    }

    nextBurst -= dt;
    if (nextBurst <= 0) { spawnBurst(); nextBurst = rand(1.3, 3.2); }

    for (var f = flashes.length - 1; f >= 0; f--) {
      var s = flashes[f];
      s.px = s.x; s.py = s.y;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= (1 - 1.1 * dt); s.vy = s.vy * (1 - 1.1 * dt) - 10 * dt;
      s.life -= dt;
      if (s.life <= 0) flashes.splice(f, 1);
    }
    for (var r = rings.length - 1; r >= 0; r--) {
      rings[r].life -= dt;
      if (rings[r].life <= 0) rings.splice(r, 1);
    }
  }

  function renderBg(t) {
    if (!W || !H) return;
    var c = bgCtx;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';

    var cx = W * 0.5, cy = H * 0.5;
    var S = Math.sqrt(W * H) / 900;
    var panX = cam.mx * 0.042;
    var panY = cam.my * 0.034 - cam.sy;

    parts.sort(function (a, b) { return b.z - a.z; });

    var i, p, persp, sx, sy, depth, sz, tw, a, d;
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      persp = 1.25 / (0.55 + p.z * 0.62);
      sx = cx + (p.x * 0.58 * W - panX * W) * persp;
      sy = cy + (p.y * 0.56 * H - panY * H) * persp;
      depth = clamp((3.55 - p.z) / 3.2, 0, 1);
      p.sx = sx; p.sy = sy; p.depth = depth; p.vis = false;
      sz = p.size * persp * S;
      if (sx < -sz * 3 || sx > W + sz * 3 || sy < -sz * 3 || sy > H + sz * 3) continue;
      p.vis = true;

      tw = 0.7 + 0.3 * Math.sin(t * p.tw + p.twP);
      if (p.flare) {
        var fl = Math.sin(t * p.tw * 0.53 + p.twP * 1.7);
        if (fl > 0.9) tw += (fl - 0.9) * 5.5;
      }
      a = p.alpha * (0.32 + 0.68 * depth) * tw;

      if (p.kind === 'ember' || p.kind === 'dust') {
        d = sz * (p.kind === 'dust' ? 1.5 : 1.6);
        c.globalAlpha = clamp(a, 0, 1);
        c.drawImage(GLOW[p.col], sx - d / 2, sy - d / 2, d, d);
      } else if (p.kind === 'shard') {
        var h = sz * 1.35;
        c.globalAlpha = clamp(a * 0.4, 0, 1);
        c.drawImage(GLOW[p.col], sx - h * 1.9, sy - h * 1.9, h * 3.8, h * 3.8);
        var flip = 0.22 + 0.78 * Math.abs(Math.cos(t * p.tumF + p.tumP));
        c.save();
        c.translate(sx, sy);
        c.rotate(p.rot);
        c.scale(flip, 1);
        c.beginPath();
        c.moveTo(0, -h); c.lineTo(h * 0.62, 0); c.lineTo(0, h); c.lineTo(-h * 0.62, 0);
        c.closePath();
        c.globalAlpha = 1;
        c.fillStyle = rgba(COLORS[p.col], 0.1 + 0.16 * depth);
        c.fill();
        c.globalAlpha = clamp(a * 0.95, 0, 1);
        c.lineWidth = Math.max(0.6, 0.9 * Math.min(1.6, persp));
        c.strokeStyle = rgba(COLORS[p.col], 0.9);
        c.stroke();
        if (depth > 0.45) {
          c.globalAlpha = 1;
          c.beginPath();
          c.moveTo(0, -h); c.lineTo(h * 0.62, 0); c.lineTo(0, 0);
          c.closePath();
          c.fillStyle = rgba([255, 238, 214], 0.42 * a);
          c.fill();
        }
        c.restore();
      } else { /* spark */
        var flick = 0.55 + 0.45 * Math.sin(t * p.tw * 2.4 + p.twP);
        if (flick < 0.12) flick = 0.12;
        var len = p.tail * persp * S * flick;
        var grd = c.createLinearGradient(sx, sy, sx, sy + len);
        grd.addColorStop(0, rgba(COLORS[p.col], clamp(a * 0.95, 0, 1)));
        grd.addColorStop(1, rgba(COLORS[p.col], 0));
        c.globalAlpha = 1;
        c.strokeStyle = grd;
        c.lineWidth = Math.max(0.8, sz * 0.72);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - Math.sin(t * p.swayF + p.swayP) * len * 0.25, sy + len);
        c.stroke();
        var gd = sz * 4.2;
        c.globalAlpha = clamp(a * flick, 0, 1);
        c.drawImage(GLOW[p.col], sx - gd / 2, sy - gd / 2, gd, gd);
      }
    }

    /* кольца и искры редких «вспышек» */
    c.lineCap = 'round';
    for (i = 0; i < rings.length; i++) {
      var rg = rings[i], rr = clamp(rg.life / rg.max, 0, 1);
      var rad = lerp(rg.r1, rg.r0, rr * rr);
      c.globalAlpha = 1;
      c.strokeStyle = rgba(COLORS.ember, 0.34 * rr * rr);
      c.lineWidth = 1.1;
      c.beginPath(); c.arc(rg.x, rg.y, rad, 0, TAU); c.stroke();
    }
    for (i = 0; i < flashes.length; i++) {
      var s = flashes[i], lf = clamp(s.life / s.max, 0, 1);
      var al = lf * lf * (3 - 2 * lf);
      c.globalAlpha = 1;
      var g2 = c.createLinearGradient(s.px, s.py, s.x, s.y);
      g2.addColorStop(0, rgba(COLORS[s.col], 0));
      g2.addColorStop(1, rgba(COLORS[s.col], clamp(0.95 * al, 0, 1)));
      c.strokeStyle = g2;
      c.lineWidth = s.size * (0.5 + 0.5 * lf);
      c.beginPath(); c.moveTo(s.px, s.py); c.lineTo(s.x, s.y); c.stroke();
      var gd2 = s.size * (5 + 4 * lf);
      c.globalAlpha = clamp(al, 0, 1);
      c.drawImage(GLOW[s.col], s.x - gd2 / 2, s.y - gd2 / 2, gd2, gd2);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  /* ================= кристалл-эмблема в шапке ================= */
  var sig = (function initSigil() {
    var brand = doc.querySelector('.top .brand') || doc.querySelector('.brand');
    if (!brand) return null;
    var canvas = doc.createElement('canvas');
    canvas.id = 'sigil-3d';
    canvas.className = 'sigil3d';
    canvas.setAttribute('aria-hidden', 'true');
    brand.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    if (!ctx) { brand.removeChild(canvas); return null; }

    var R = 25, CX = 52, CY = 52, FOCAL = 3.7;
    var V = [[0, -1.42, 0], [0.86, 0, 0], [0, 0, 0.86], [-0.86, 0, 0], [0, 0, -0.86], [0, 1.3, 0]];
    var F = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]];
    var EDGES = [[0, 1], [0, 2], [0, 3], [0, 4], [5, 1], [5, 2], [5, 3], [5, 4], [1, 2], [2, 3], [3, 4], [4, 1]];
    var Lx = -0.5, Ly = -0.62, Lz = 0.6;
    var HL = Math.sqrt(Lx * Lx + Ly * Ly + (Lz + 1) * (Lz + 1)) || 1;

    /* glow-провода: полилинии в единицах R от центра, с предрасчётом длины */
    var WIRES = [
      { pts: [[-0.55, 0.1], [-1.32, 0.1], [-1.52, -0.1], [-1.9, -0.1]], ph: 0.0 },
      { pts: [[0.55, -0.3], [1.16, -0.3], [1.38, -0.52], [1.9, -0.52]], ph: 0.37 },
      { pts: [[-0.28, -0.9], [-0.28, -1.42], [-0.56, -1.7], [-0.56, -1.9]], ph: 0.68 },
      { pts: [[0.36, 0.9], [0.36, 1.42], [0.66, 1.72], [0.66, 1.9]], ph: 0.19 }
    ];
    WIRES.forEach(function (w) {
      var total = 0, segs = [];
      for (var i = 1; i < w.pts.length; i++) {
        var a = w.pts[i - 1], b = w.pts[i];
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var len = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        segs.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], len: len, start: total });
        total += len;
      }
      w.segs = segs; w.total = total;
    });
    function pointOn(w, dist) {
      var segs = w.segs;
      for (var i = 0; i < segs.length; i++) {
        var sg = segs[i];
        if (dist <= sg.start + sg.len || i === segs.length - 1) {
          var k = clamp((dist - sg.start) / sg.len, 0, 1);
          return [lerp(sg.x1, sg.x2, k), lerp(sg.y1, sg.y2, k)];
        }
      }
      return segs[0] ? [segs[0].x2, segs[0].y2] : [0, 0];
    }

    var sparks = [];
    for (var si = 0; si < 16; si++) {
      sparks.push({
        a: rand(0, TAU), r: rand(1.0, 1.86), sp: rand(0.35, 1.05) * (Math.random() < 0.5 ? -1 : 1),
        yo: rand(-1.25, 1.15), ya: rand(0.12, 0.5), yf: rand(0.4, 1.2), yp: rand(0, TAU),
        size: rand(2.0, 4.2), col: pick(['ember', 'ember', 'brass', 'ink']), tw: rand(1.4, 3.2), ph: rand(0, TAU)
      });
    }

    var cw = 104, chh = 104, sdpr = 1;
    var yaw = 0.7, yawOff = 0, pitchOff = 0, hover = 0, hoverT = 0;
    var hoverYawT = 0, hoverPitchT = 0;

    function rotPoint(v, cyw, syw, cp, sp, cr, sr) {
      var x1 = v[0] * cyw + v[2] * syw;
      var z1 = -v[0] * syw + v[2] * cyw;
      var y2 = v[1] * cp - z1 * sp;
      var z2 = v[1] * sp + z1 * cp;
      return [x1 * cr - y2 * sr, x1 * sr + y2 * cr, z2];
    }
    function mixFace(l, s, hov) {
      var r, g, b, k;
      if (l < 0.5) { k = l * 2; r = lerp(46, 214, k); g = lerp(22, 98, k); b = lerp(12, 38, k); }
      else { k = (l - 0.5) * 2; r = lerp(214, 255, k); g = lerp(98, 176, k); b = lerp(38, 108, k); }
      r = Math.min(255, r + s * 150 + 14 * hov);
      g = Math.min(238, g + s * 130 + 10 * hov);
      b = Math.min(215, b + s * 105 + 6 * hov);
      return [r | 0, g | 0, b | 0];
    }

    function resize() {
      var r = canvas.getBoundingClientRect();
      cw = Math.max(0, Math.round(r.width)) || 104;
      chh = Math.max(0, Math.round(r.height)) || 104;
      sdpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(cw * sdpr), h = Math.round(chh * sdpr);
      if (canvas.width !== w) canvas.width = Math.max(1, w);
      if (canvas.height !== h) canvas.height = Math.max(1, h);
    }

    function step(dt) {
      var k = Math.min(1, dt * 6);
      hover += (hoverT - hover) * k;
      yaw += dt * (0.5 + hover * 1.35);
      yawOff += (hoverYawT - yawOff) * Math.min(1, dt * 5);
      pitchOff += (hoverPitchT - pitchOff) * Math.min(1, dt * 5);
    }

    function draw(t) {
      var w = canvas.width, h = canvas.height;
      if (!w || !h) return;
      var c = ctx;
      c.setTransform(w / 104, 0, 0, h / 104, 0, 0);
      c.clearRect(0, 0, 104, 104);
      var hov = isReduced() ? 0 : hover;
      var yv = yaw + yawOff;
      var pv = 0.3 + 0.1 * Math.sin(t * 0.62) + pitchOff;
      var rv = 0.06 * Math.sin(t * 0.43);
      var cyw = Math.cos(yv), syw = Math.sin(yv), cp = Math.cos(pv), sp = Math.sin(pv), cr = Math.cos(rv), sr = Math.sin(rv);
      var i, j;

      /* 1) glow-провода */
      c.lineJoin = 'miter'; c.lineCap = 'butt';
      for (i = 0; i < WIRES.length; i++) {
        var wr = WIRES[i], pts = wr.pts;
        c.beginPath();
        for (j = 0; j < pts.length; j++) {
          var px = CX + pts[j][0] * R, py = CY + pts[j][1] * R;
          if (j === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.strokeStyle = 'rgba(217,178,106,' + (0.3 + 0.18 * hov) + ')';
        c.lineWidth = 1;
        c.stroke();
        c.save();
        c.shadowColor = 'rgba(255,138,61,' + (0.55 + 0.35 * hov) + ')';
        c.shadowBlur = 4 + 3 * hov;
        c.strokeStyle = 'rgba(255,160,90,' + (0.14 + 0.12 * hov) + ')';
        c.lineWidth = 1.4;
        c.stroke();
        c.restore();
        var e = pts[pts.length - 1], ex = CX + e[0] * R, ey = CY + e[1] * R;
        c.save();
        c.translate(ex, ey); c.rotate(Math.PI / 4);
        c.fillStyle = 'rgba(217,178,106,.92)';
        c.shadowColor = 'rgba(255,138,61,.85)'; c.shadowBlur = 5 + 4 * hov;
        c.fillRect(-2.1, -2.1, 4.2, 4.2);
        c.restore();
      }
      /* импульсы, бегущие по проводам */
      for (i = 0; i < WIRES.length; i++) {
        var w2 = WIRES[i];
        var s = (((t * 0.42 + w2.ph) % 1) + 1) % 1;
        var pp = pointOn(w2, s * w2.total);
        var ppx = CX + pp[0] * R, ppy = CY + pp[1] * R;
        var pa = (0.6 + 0.4 * hov) * (0.3 + 0.7 * Math.sin(Math.PI * s));
        c.globalAlpha = clamp(pa, 0, 1);
        c.drawImage(GLOW.ember, ppx - 4.6, ppy - 4.6, 9.2, 9.2);
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,236,206,' + (0.85 * pa) + ')';
        c.beginPath(); c.arc(ppx, ppy, 1.1, 0, TAU); c.fill();
      }

      /* 2) искры на орбитах (считаем позиции; задние — до кристалла, передние — после) */
      var spArr = [];
      for (i = 0; i < sparks.length; i++) {
        var q = sparks[i];
        var ang = q.a + t * q.sp * (1 + 0.4 * hov);
        var wx = Math.cos(ang) * q.r, wz = Math.sin(ang) * q.r;
        var wy = q.yo + Math.sin(t * q.yf + q.yp) * q.ya;
        var rp = rotPoint([wx, wy, wz], cyw, syw, cp, sp, cr, sr);
        var ps = FOCAL / (FOCAL - rp[2]);
        var twk = 0.55 + 0.45 * Math.sin(t * q.tw + q.ph);
        var sa = clamp((0.42 + 0.58 * clamp((rp[2] + 1.6) / 3.2, 0, 1)) * twk * (0.82 + 0.3 * hov), 0, 1);
        spArr.push({ x: CX + rp[0] * R * ps, y: CY + rp[1] * R * ps, z: rp[2], a: sa, size: q.size * (0.75 + 0.35 * ps), col: q.col });
      }
      for (i = 0; i < spArr.length; i++) {
        if (spArr[i].z >= 0) continue;
        c.globalAlpha = spArr[i].a;
        c.drawImage(GLOW[spArr[i].col], spArr[i].x - spArr[i].size / 2, spArr[i].y - spArr[i].size / 2, spArr[i].size, spArr[i].size);
      }
      c.globalAlpha = 1;

      /* 3) тёплое ядро-свечение */
      var pulse = 0.82 + 0.18 * Math.sin(t * 1.5);
      var gr = c.createRadialGradient(CX, CY, 2, CX, CY, R * (2.35 + 0.35 * hov));
      gr.addColorStop(0, 'rgba(255,150,80,' + (0.34 * pulse + 0.12 * hov) + ')');
      gr.addColorStop(0.45, 'rgba(217,98,31,' + (0.14 * pulse + 0.06 * hov) + ')');
      gr.addColorStop(1, 'rgba(217,98,31,0)');
      c.fillStyle = gr;
      c.beginPath(); c.arc(CX, CY, R * (2.4 + 0.35 * hov), 0, TAU); c.fill();

      /* 4) кристалл (октаэдр): вершины, грани, рёбра, блики */
      var verts = [];
      for (i = 0; i < V.length; i++) {
        var rv2 = rotPoint(V[i], cyw, syw, cp, sp, cr, sr);
        var ps2 = FOCAL / (FOCAL - rv2[2]);
        verts.push({ x: CX + rv2[0] * R * ps2, y: CY + rv2[1] * R * ps2, z: rv2[2], wx: rv2[0], wy: rv2[1], wz: rv2[2] });
      }
      var faces = [];
      for (i = 0; i < F.length; i++) {
        var f = F[i], A = verts[f[0]], B = verts[f[1]], D = verts[f[2]];
        var ux = B.wx - A.wx, uy = B.wy - A.wy, uz = B.wz - A.wz;
        var vx2 = D.wx - A.wx, vy2 = D.wy - A.wy, vz2 = D.wz - A.wz;
        var nx = uy * vz2 - uz * vy2, ny = uz * vx2 - ux * vz2, nz = ux * vy2 - uy * vx2;
        var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        var mx = (A.wx + B.wx + D.wx) / 3, my = (A.wy + B.wy + D.wy) / 3, mz = (A.wz + B.wz + D.wz) / 3;
        if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        var lam = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
        var nh = Math.max(0, (nx * Lx + ny * Ly + nz * (Lz + 1)) / HL);
        faces.push({ f: f, z: (A.z + B.z + D.z) / 3, front: nz > 0, lam: lam, spec: Math.pow(nh, 22) });
      }
      faces.sort(function (p, q2) { return p.z - q2.z; });
      c.lineJoin = 'round';
      for (i = 0; i < faces.length; i++) {
        var fa = faces[i], P0 = verts[fa.f[0]], P1 = verts[fa.f[1]], P2 = verts[fa.f[2]];
        c.beginPath(); c.moveTo(P0.x, P0.y); c.lineTo(P1.x, P1.y); c.lineTo(P2.x, P2.y); c.closePath();
        if (!fa.front) {
          c.fillStyle = 'rgba(128,56,26,' + (0.16 + 0.1 * fa.lam) + ')';
          c.fill();
        } else {
          var col = mixFace(fa.lam, fa.spec, hov);
          c.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.84 + 0.1 * hov) + ')';
          c.fill();
          if (fa.spec > 0.08) {
            c.fillStyle = 'rgba(255,244,226,' + clamp(fa.spec * 0.55, 0, 0.6) + ')';
            c.fill();
          }
        }
      }
      for (i = 0; i < EDGES.length; i++) {
        var e0 = verts[EDGES[i][0]], e1 = verts[EDGES[i][1]];
        var ez = (e0.z + e1.z) / 2;
        var ea = clamp(0.25 + 0.62 * ((ez + 1.2) / 2.4), 0.18, 0.95);
        c.beginPath(); c.moveTo(e0.x, e0.y); c.lineTo(e1.x, e1.y);
        c.save();
        c.shadowColor = 'rgba(255,138,61,' + (0.75 + 0.25 * hov) + ')';
        c.shadowBlur = 4 + 3 * hov;
        c.lineWidth = 1.05 + 0.3 * clamp(ez + 0.4, 0, 1);
        c.strokeStyle = 'rgba(255,206,150,' + clamp(ea * (0.85 + 0.15 * hov), 0, 1) + ')';
        c.stroke();
        c.restore();
      }
      for (i = 0; i < verts.length; i++) {
        var vv = verts[i];
        var va = clamp(0.35 + 0.65 * ((vv.z + 1.2) / 2.4), 0.15, 1) * (0.85 + 0.15 * Math.sin(t * 2.1 + i * 1.7));
        var vs = 7 + ((i === 0 || i === 5) ? 3 : 0) + 3 * hov;
        c.globalAlpha = clamp(va, 0, 1);
        c.drawImage(GLOW.ember, vv.x - vs / 2, vv.y - vs / 2, vs, vs);
      }
      c.globalAlpha = 1;

      /* 5) передние искры */
      for (i = 0; i < spArr.length; i++) {
        var sq = spArr[i];
        if (sq.z < 0) continue;
        c.globalAlpha = sq.a;
        c.drawImage(GLOW[sq.col], sq.x - sq.size / 2, sq.y - sq.size / 2, sq.size, sq.size);
      }
      c.globalAlpha = 1;
    }

    function pointerMove(x, y) {
      if (isReduced()) { hoverT = 0; hoverYawT = 0; hoverPitchT = 0; return; }
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) { hoverT = 0; return; }
      var dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
      var inside = Math.abs(dx) <= r.width / 2 + 12 && Math.abs(dy) <= r.height / 2 + 12;
      hoverT = inside ? 1 : 0;
      if (inside) {
        hoverYawT = clamp(dx / (r.width / 2), -1, 1) * 0.55;
        hoverPitchT = clamp(dy / (r.height / 2), -1, 1) * 0.28;
      } else {
        hoverYawT = 0; hoverPitchT = 0;
      }
    }
    function clearHover() { hoverT = 0; hoverYawT = 0; hoverPitchT = 0; }

    resize();
    return { canvas: canvas, resize: resize, step: step, draw: draw, pointerMove: pointerMove, clearHover: clearHover };
  })();

  /* ================= CSS 3D-tilt карточек ================= */
  var TILT_SEL = '.console, #ns-card, #ch-card, .slot-panel, .panel';
  var tiltCard = null;

  function tiltAllowed() {
    return !isReduced() && isFine() && (window.innerWidth || 0) > 900;
  }
  function resetTilt() {
    if (tiltCard) { tiltCard.classList.remove('is-tilt'); tiltCard = null; }
  }
  function onMove(e) {
    var x = e.clientX, y = e.clientY;
    if (typeof x !== 'number' || typeof y !== 'number') return;
    cam.tx = clamp((x / Math.max(1, W)) * 2 - 1, -1, 1);
    cam.ty = clamp((y / Math.max(1, H)) * 2 - 1, -1, 1);
    if (sig) sig.pointerMove(x, y);
    if (e.pointerType === 'touch') return;
    if (!tiltAllowed()) { resetTilt(); return; }
    var el = e.target && e.target.closest ? e.target.closest(TILT_SEL) : null;
    if (el !== tiltCard) {
      if (tiltCard) tiltCard.classList.remove('is-tilt');
      tiltCard = el;
    }
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (r.width < 60 || r.height < 24) return;
    var nx = clamp((x - r.left) / r.width, 0, 1);
    var ny = clamp((y - r.top) / r.height, 0, 1);
    var max = 3.1;
    if (el.classList.contains('console')) max = 2.1;
    else if (el.classList.contains('slot-panel')) max = 2.3;
    else if (el.classList.contains('panel')) max = 1.9;
    var st = el.style;
    st.setProperty('--rx', ((0.5 - ny) * 2 * max).toFixed(2) + 'deg');
    st.setProperty('--ry', ((nx - 0.5) * 2 * max).toFixed(2) + 'deg');
    st.setProperty('--mx', (nx * 100).toFixed(1) + '%');
    st.setProperty('--my', (ny * 100).toFixed(1) + '%');
    if (!el.classList.contains('is-tilt')) el.classList.add('is-tilt');
  }
  function onLeave() {
    cam.tx = 0; cam.ty = 0;
    resetTilt();
    if (sig) sig.clearHover();
  }

  /* ================= общий цикл ================= */
  var last = 0, rafId = 0;
  function frame(now) {
    rafId = 0;
    if (doc.hidden || isReduced()) return;
    var t = now / 1000;
    var dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.016;
    last = now;
    stepBg(dt, t);
    renderBg(t);
    if (sig) { sig.step(dt, t); sig.draw(t); }
    rafId = window.requestAnimationFrame(frame);
  }
  function start() {
    if (rafId || doc.hidden || isReduced()) return;
    last = 0;
    rafId = window.requestAnimationFrame(frame);
  }
  function stop() {
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
  }
  function renderStatic() {
    cam.mx = cam.my = cam.sy = 0;
    renderBg(0.8);
    if (sig) sig.draw(0.8);
  }

  resizeBg();
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onMove, { passive: true });
  doc.addEventListener('mouseleave', onLeave);
  window.addEventListener('blur', onLeave);
  window.addEventListener('scroll', function () {
    updateScrollRef();
    resetTilt();
  }, { passive: true });

  var rszPending = 0;
  window.addEventListener('resize', function () {
    if (rszPending) return;
    rszPending = window.requestAnimationFrame(function () {
      rszPending = 0;
      resizeBg();
      if (sig) sig.resize();
      resetTilt();
      if (isReduced()) renderStatic();
    });
  }, { passive: true });

  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) stop();
    else if (isReduced()) renderStatic();
    else start();
  });

  function onReduceChange() {
    if (isReduced()) { stop(); resetTilt(); if (sig) sig.clearHover(); renderStatic(); }
    else start();
  }
  if (mqReduce) {
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduceChange);
    else if (mqReduce.addListener) mqReduce.addListener(onReduceChange);
  }
  if (mqFine) {
    var onFineChange = function () { if (!isFine()) resetTilt(); };
    if (mqFine.addEventListener) mqFine.addEventListener('change', onFineChange);
    else if (mqFine.addListener) mqFine.addListener(onFineChange);
  }

  if (isReduced()) renderStatic();
  else start();
})();
