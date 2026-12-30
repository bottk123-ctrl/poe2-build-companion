/* features/share-card.js — «Поделиться прогрессом» + «Стрим-режим» (BuildApp v2).
   A) Кнопка «Поделиться» в .ux-bar: рисует PNG-карточку 1200×630 на offscreen-canvas
      (тёмный градиент, ember-свечение, ромбы-искры, эмблема, заголовок, этап, прогресс,
      шкалы до порогов MILESTONES, «Сегодня: +N» из журнала, дата, подпись) и показывает
      превью-модалку в #slot-layer: «Скачать PNG» (blob/objectURL), «Скопировать в буфер», «Закрыть».
   B) Кнопка «Стрим-режим» в .ux-bar: класс body.stream-mode (localStorage poe2-stream-mode-v1),
      прячет панели «Заметки» и «Автоуровень» (по h2), 3D-фон (#bg3d) и кристалл (.sigil3d),
      чуть повышает контраст/масштаб, индикатор «Стрим-режим вкл», выход по Esc.
   Стили внутри (#share-card-style, префикс scard-). Личные заметки (state.notes) НЕ используются. */
(function(){
  'use strict';

  var B = window.BuildApp;
  if (!B) return;

  var STYLE_ID = 'share-card-style';
  var STREAM_KEY = 'poe2-stream-mode-v1';
  var JOURNAL_KEY = 'poe2-duelist-journal-v2';
  var CARD_W = 1200;
  var CARD_H = 630;
  var REPO_LINE = 'Журнал прокачки PoE 2 · github.com/bottk123-ctrl/poe2-build-companion';

  var C = {
    ink: '#efe4d2', inkDim: '#b9aa96', mute: '#8a7c6b', brass: '#d9b26a',
    ember: '#ff8a3d', ok: '#8fbf6a'
  };
  var FONT_DISPLAY = '"Russo One","Bahnschrift","Arial Black",sans-serif';
  var FONT_BODY = '"Golos Text","Segoe UI",system-ui,sans-serif';

  /* ============================================================
     СТИЛИ
     ============================================================ */
  var CSS = [
    /* ----- превью-модалка ----- */
    '.scard-backdrop{position:fixed;inset:0;z-index:88;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:24px;overflow:hidden;background:rgba(8,6,5,.78);pointer-events:auto}',
    '.scard-backdrop[hidden]{display:none}',
    '.scard-dialog{position:relative;box-sizing:border-box;width:min(768px,100%);max-height:94vh;max-height:min(94vh,94dvh);overflow:auto;overscroll-behavior:contain;padding:20px 22px 18px;border:1px solid var(--line-2);border-radius:4px;color:var(--ink);background:radial-gradient(560px 220px at 0% 0%,rgba(255,138,61,.10),transparent 72%),linear-gradient(180deg,#1e1611,#15100d 92%);box-shadow:0 34px 90px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,228,196,.05)}',
    '.scard-dialog:focus{outline:none}',
    '.scard-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:12px}',
    '.scard-headtext{min-width:0}',
    '.scard-kicker{display:flex;align-items:center;gap:8px;margin:0 0 4px;font:600 11.5px/1.3 var(--f-body);color:var(--brass);letter-spacing:.045em;text-transform:uppercase}',
    '.scard-kicker::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg)}',
    '.scard-title{margin:0;font:400 22px/1.15 var(--f-display);color:var(--ink)}',
    '.scard-x{flex:none;width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink-dim);font:400 20px/1 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease}',
    '.scard-x:hover{border-color:var(--ember);color:var(--ember)}',
    '.scard-x:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.scard-shot{display:flex;justify-content:center;min-width:0;margin:0}',
    '.scard-img{display:block;min-width:0;width:auto;height:auto;max-width:min(92vw,720px);max-height:62vh;max-height:min(62vh,62dvh);border:1px solid var(--line-2);border-radius:3px;background:#0f0c0a;box-shadow:0 16px 44px -20px rgba(0,0,0,.92)}',
    '.scard-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:14px}',
    '.scard-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;box-sizing:border-box;min-height:38px;padding:10px 16px;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink);font:500 13.5px/1.15 var(--f-body);text-decoration:none;white-space:nowrap;cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.scard-btn:hover{border-color:var(--ember);color:var(--ember)}',
    '.scard-btn:active{background:#221810}',
    '.scard-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.scard-btn--primary{border-color:var(--ember);background:linear-gradient(180deg,#ff9a55,var(--ember));color:#1a0f08;font-weight:600;box-shadow:0 8px 22px -12px rgba(255,138,61,.65)}',
    '.scard-btn--primary:hover{border-color:#ffb074;background:linear-gradient(180deg,#ffb074,#ff9850);color:#1a0f08}',
    '.scard-btn--primary:active{border-color:var(--ember-deep);background:var(--ember-deep);color:#1a0f08}',
    '.scard-hint{margin:10px 0 0;font:400 12px/1.4 var(--f-body);color:var(--mute)}',
    '@media (max-width:560px){',
    '  .scard-backdrop{padding:10px}',
    '  .scard-dialog{padding:16px 14px 14px}',
    '  .scard-title{font-size:19px}',
    '  .scard-actions{gap:8px}',
    '  .scard-btn{flex:1 1 100%;padding:11px 12px}',
    '}',

    /* ----- тост ----- */
    '.scard-toast{position:absolute;left:50%;bottom:22px;z-index:95;box-sizing:border-box;max-width:calc(100vw - 32px);pointer-events:none;transform:translate(-50%,8px);padding:10px 14px;border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:2px;background:#1b1511;color:var(--ink);font:500 13px/1.35 var(--f-body);box-shadow:0 10px 28px rgba(0,0,0,.5);opacity:0;transition:opacity .18s ease,transform .18s ease}',
    '.scard-toast.show{opacity:1;transform:translate(-50%,0)}',

    /* ----- стрим-режим ----- */
    'body.stream-mode{zoom:1.06;--ink-dim:#cdbfac;--mute:#a0907c;--line:#403329;--line-2:#5c4837}',
    'body.stream-mode #bg3d,body.stream-mode #bg3d-canvas,body.stream-mode .sigil3d,body.stream-mode #sigil-3d{display:none !important}',
    'body.stream-mode .scard-private,body.stream-mode .ux-notes,body.stream-mode .al-panel,body.stream-mode #al-panel{display:none !important}',
    'body.stream-mode .is-tilt{transform:none !important}',
    'body.stream-mode #ns-card,body.stream-mode #ch-card,body.stream-mode .console,body.stream-mode .panel,body.stream-mode .slot-panel{box-shadow:none !important}',
    'body.scard-modal-open{overflow:hidden}',
    '.scard-stream-badge{position:fixed;top:12px;right:12px;z-index:58;display:none;align-items:center;gap:8px;box-sizing:border-box;max-width:calc(100vw - 24px);padding:7px 11px;border:1px solid rgba(255,138,61,.55);border-left:3px solid var(--ember);border-radius:2px;background:rgba(20,15,12,.94);color:var(--ink);font:600 12px/1.2 var(--f-body);letter-spacing:.02em;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.5),0 0 20px -8px rgba(255,138,61,.5);pointer-events:none}',
    '.scard-stream-badge::before{content:"";flex:none;width:7px;height:7px;background:var(--ember);transform:rotate(45deg);box-shadow:0 0 10px rgba(255,138,61,.85)}',
    'body.stream-mode .scard-stream-badge{display:inline-flex}',
    '@media (max-width:560px){',
    '  .scard-stream-badge{top:8px;right:8px;padding:6px 9px;font-size:11.5px}',
    '}',
    '@media (prefers-reduced-motion:reduce){',
    '  .scard-toast,.scard-btn,.scard-x{transition:none}',
    '}'
  ].join('\n');

  function injectStyles(){
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ============================================================
     УТИЛИТЫ
     ============================================================ */
  function lsGet(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
  function pad2(n){ return n < 10 ? '0' + n : '' + n; }
  function formatDate(d){ return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function normText(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function getLayer(){ return document.getElementById('slot-layer') || document.body; }
  function pluralPoints(n){
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return 'пунктов';
    if (b > 1 && b < 5) return 'пункта';
    if (b === 1) return 'пункт';
    return 'пунктов';
  }
  function safeFilePart(s){
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'build';
  }

  /* ---------- тост в #slot-layer ---------- */
  var toastEl = null, toastTimer = null, toastRemoveTimer = null;
  function toast(msg){
    var layer = getLayer();
    if (!toastEl){
      toastEl = document.createElement('div');
      toastEl.className = 'scard-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
    }
    clearTimeout(toastTimer);
    clearTimeout(toastRemoveTimer);
    toastEl.textContent = msg;
    if (toastEl.parentNode !== layer) layer.appendChild(toastEl);
    void toastEl.offsetWidth;
    toastEl.classList.add('show');
    toastTimer = setTimeout(function(){
      toastEl.classList.remove('show');
      toastRemoveTimer = setTimeout(function(){
        if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
      }, 220);
    }, 2200);
  }

  /* ============================================================
     ДАННЫЕ КАРТОЧКИ (без notes!)
     ============================================================ */
  function readTodayDone(buildId){
    try {
      var raw = lsGet(JOURNAL_KEY);
      if (!raw) return null;
      var store = JSON.parse(raw);
      if (!store || typeof store !== 'object' || Array.isArray(store)) return null;
      var rec = store[buildId || 'default'];
      if (!rec || !Array.isArray(rec.events)) return null;
      var now = new Date();
      var start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      var end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      var n = 0;
      for (var i = 0; i < rec.events.length; i++){
        var ev = rec.events[i];
        if (!ev || typeof ev !== 'object') continue;
        var ts = +ev.ts;
        if (!isFinite(ts) || ts < start || ts >= end) continue;
        if (ev.type === 'done') n++;
      }
      return n;
    } catch (e) { return null; }
  }

  function collectMilestones(data, stages, done, level){
    var raw = Array.isArray(data.MILESTONES) ? data.MILESTONES : [];
    var out = [];
    for (var i = 0; i < raw.length && out.length < 2; i++){
      var ms = raw[i];
      if (!ms || typeof ms !== 'object') continue;
      var th = Math.round(+ms.threshold);
      if (!isFinite(th) || th < 1 || th > 100) continue;
      var total = 0, count = 0;
      for (var j = 0; j < stages.length; j++){
        var s = stages[j];
        if (!s || !(+s.from < th)) continue;
        var tasks = s.tasks || [];
        for (var k = 0; k < tasks.length; k++){
          var t = tasks[k];
          if (!t) continue;
          total++;
          if (done[t.id]) count++;
        }
      }
      var complete = total > 0 && count === total;
      var pct = complete ? 100 : (total ? Math.min(99, Math.round(count / total * 100)) : 0);
      var passed = level >= th;
      var title = (typeof ms.title === 'string' && ms.title.trim()) ? ms.title.trim() : ('до ' + th + ' ур.');
      var readyRaw = typeof ms.ready === 'string' ? ms.ready.trim() : '';
      out.push({
        threshold: th, title: title, count: count, total: total, pct: pct,
        complete: complete, passed: passed, readyRaw: readyRaw,
        ready: !!(readyRaw && complete && passed)
      });
    }
    return out;
  }

  function collectModel(){
    var data = {}, st = {}, build = {};
    try { data = (typeof B.getData === 'function' ? B.getData() : null) || {}; } catch (e) { data = {}; }
    try { st = (typeof B.getState === 'function' ? B.getState() : null) || {}; } catch (e) { st = {}; }
    try { build = (typeof B.getActiveBuild === 'function' ? B.getActiveBuild() : null) || {}; } catch (e) { build = {}; }

    var level = Math.round(+st.level);
    if (!isFinite(level) || level < 1){ try { level = Math.round(+B.getLevel()); } catch (e2) {} }
    if (!isFinite(level) || level < 1) level = 1;

    var stages = Array.isArray(data.STAGES) ? data.STAGES : (Array.isArray(build.STAGES) ? build.STAGES : []);
    var tree = Array.isArray(data.TREE) ? data.TREE : (Array.isArray(build.TREE) ? build.TREE : []);
    var done = (st.done && typeof st.done === 'object') ? st.done : {};

    var total = 0, doneCount = 0, i, j;
    for (i = 0; i < stages.length; i++){
      var tasks = (stages[i] && stages[i].tasks) || [];
      for (j = 0; j < tasks.length; j++){
        var t = tasks[j];
        if (!t) continue;
        total++;
        if (done[t.id]) doneCount++;
      }
    }
    for (i = 0; i < tree.length; i++){
      var n = tree[i];
      if (!n) continue;
      total++;
      if (done[n.id]) doneCount++;
    }
    var pct = total ? Math.round(doneCount / total * 100) : 0;

    var cur = null;
    try { cur = (typeof B.currentStage === 'function') ? B.currentStage() : null; } catch (e3) { cur = null; }
    if (!cur || typeof cur !== 'object'){
      for (i = 0; i < stages.length; i++){
        var s = stages[i];
        if (s && level >= +s.from && level <= +s.to){ cur = s; break; }
      }
      if (!cur && stages.length){
        cur = stages[0];
        for (i = 0; i < stages.length; i++) if (stages[i] && +stages[i].from <= level) cur = stages[i];
      }
    } else if (!cur.tasks){
      /* currentStage() может вернуть копию без tasks — для этапа это не важно */
    }

    var shortName = build.short || data.short || build.title || data.title || 'Персонаж';
    var buildId = String(build.id || data.id || 'build');

    return {
      buildId: buildId,
      short: String(shortName),
      level: level,
      act: cur && cur.act ? String(cur.act) : '',
      stageTitle: cur && cur.title ? String(cur.title) : '',
      doneCount: doneCount,
      total: total,
      pct: pct,
      milestones: collectMilestones(data, stages, done, level),
      dayDone: readTodayDone(buildId),
      date: formatDate(new Date())
    };
  }

  /* ============================================================
     ШРИФТЫ И CANVAS
     ============================================================ */
  function waitFonts(){
    return new Promise(function(resolve){
      var finished = false;
      function fin(){ if (finished) return; finished = true; resolve(); }
      var timer = setTimeout(fin, 1500);
      try {
        if (!document.fonts || typeof document.fonts.load !== 'function'){ clearTimeout(timer); fin(); return; }
        var loads = [];
        function pushLoad(spec, sample){
          try {
            var p = document.fonts.load(spec, sample);
            if (p && typeof p.then === 'function') loads.push(p.then(function(){}, function(){}));
          } catch (e) {}
        }
        pushLoad('400 64px "Russo One"', 'Дуэлянт 43 ур.');
        pushLoad('400 24px "Golos Text"', 'Пройдено 100%');
        pushLoad('500 24px "Golos Text"', 'Акт 1 · Первые шаги');
        pushLoad('600 24px "Golos Text"', 'до Вихря (23): 76%');
        var ready = (document.fonts.ready && typeof document.fonts.ready.then === 'function')
          ? document.fonts.ready.then(function(){}, function(){})
          : Promise.resolve();
        Promise.all([ready].concat(loads)).then(function(){ clearTimeout(timer); fin(); }, function(){ clearTimeout(timer); fin(); });
      } catch (e) { clearTimeout(timer); fin(); }
    });
  }

  function canvasToBlob(canvas){
    return new Promise(function(resolve, reject){
      function fromDataUrl(){
        try {
          var url = canvas.toDataURL('image/png');
          var bin = atob(url.split(',')[1]);
          var arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: 'image/png' }));
        } catch (e) { reject(e); }
      }
      if (typeof canvas.toBlob === 'function'){
        try {
          canvas.toBlob(function(b){ if (b && b.size) resolve(b); else fromDataUrl(); }, 'image/png');
        } catch (e) { fromDataUrl(); }
      } else {
        fromDataUrl();
      }
    });
  }

  function rrPath(ctx, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function setFont(ctx, weight, size, family){
    ctx.font = weight + ' ' + size + 'px ' + family;
  }

  function fitText(ctx, raw, weight, family, startSize, minSize, maxWidth){
    var text = String(raw == null ? '' : raw);
    var size = startSize;
    setFont(ctx, weight, size, family);
    while (size > minSize && ctx.measureText(text).width > maxWidth){
      size -= 1;
      setFont(ctx, weight, size, family);
    }
    if (ctx.measureText(text).width > maxWidth){
      var s = text;
      while (s.length > 1 && ctx.measureText(s + '…').width > maxWidth) s = s.slice(0, -1);
      text = s.replace(/[\s.,;:·—–-]+$/, '') + '…';
    }
    return { size: size, text: text };
  }

  function diamond(ctx, cx, cy, halfSide, fill, glowColor, glowBlur){
    ctx.save();
    if (glowColor){ ctx.shadowColor = glowColor; ctx.shadowBlur = glowBlur || 16; }
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = fill;
    ctx.fillRect(-halfSide, -halfSide, halfSide * 2, halfSide * 2);
    ctx.restore();
  }

  function strokeDiamond(ctx, cx, cy, halfSide, stroke, lw, glowColor, glowBlur){
    ctx.save();
    if (glowColor){ ctx.shadowColor = glowColor; ctx.shadowBlur = glowBlur || 12; }
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.strokeRect(-halfSide, -halfSide, halfSide * 2, halfSide * 2);
    ctx.restore();
  }

  function seeded(seed){
    var s = seed >>> 0;
    return function(){
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- фон ---------- */
  function drawBackground(ctx){
    var g = ctx.createLinearGradient(0, 0, 0, CARD_H);
    g.addColorStop(0, '#161110');
    g.addColorStop(0.55, '#13100d');
    g.addColorStop(1, '#0f0c0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    /* ember-свечение слева сверху */
    var rg = ctx.createRadialGradient(150, -60, 10, 150, -60, 640);
    rg.addColorStop(0, 'rgba(255,138,61,.30)');
    rg.addColorStop(0.42, 'rgba(255,122,52,.11)');
    rg.addColorStop(1, 'rgba(255,138,61,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    /* тёплое пятно справа снизу */
    var rg2 = ctx.createRadialGradient(1080, 690, 10, 1080, 690, 540);
    rg2.addColorStop(0, 'rgba(192,71,58,.24)');
    rg2.addColorStop(0.5, 'rgba(217,98,31,.08)');
    rg2.addColorStop(1, 'rgba(192,71,58,0)');
    ctx.fillStyle = rg2;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    /* подсветка под эмблемой-призраком справа */
    var rg3 = ctx.createRadialGradient(1022, 250, 10, 1022, 250, 330);
    rg3.addColorStop(0, 'rgba(255,138,61,.13)');
    rg3.addColorStop(0.6, 'rgba(255,138,61,.035)');
    rg3.addColorStop(1, 'rgba(255,138,61,0)');
    ctx.fillStyle = rg3;
    ctx.fillRect(640, 0, 560, 560);

    /* диагональные лучи */
    ctx.save();
    var beam = ctx.createLinearGradient(800, 0, 560, 630);
    beam.addColorStop(0, 'rgba(255,180,112,.075)');
    beam.addColorStop(0.55, 'rgba(255,138,61,.025)');
    beam.addColorStop(1, 'rgba(255,138,61,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(790, 0); ctx.lineTo(934, 0); ctx.lineTo(574, 630); ctx.lineTo(430, 630); ctx.closePath(); ctx.fill();
    var beam2 = ctx.createLinearGradient(700, 0, 560, 630);
    beam2.addColorStop(0, 'rgba(217,178,106,.055)');
    beam2.addColorStop(1, 'rgba(217,178,106,0)');
    ctx.fillStyle = beam2;
    ctx.beginPath(); ctx.moveTo(704, 0); ctx.lineTo(721, 0); ctx.lineTo(457, 630); ctx.lineTo(440, 630); ctx.closePath(); ctx.fill();
    ctx.restore();

    /* тонкая сетка, гаснущая влево */
    ctx.save();
    var gridG = ctx.createLinearGradient(0, 0, CARD_W, 0);
    gridG.addColorStop(0, 'rgba(217,178,106,0)');
    gridG.addColorStop(0.22, 'rgba(217,178,106,.042)');
    gridG.addColorStop(0.7, 'rgba(217,178,106,.07)');
    gridG.addColorStop(1, 'rgba(217,178,106,.032)');
    ctx.fillStyle = gridG;
    var step = 48;
    for (var x = 0; x <= CARD_W; x += step) ctx.fillRect(x + 0.5, 0, 1, CARD_H);
    for (var y = 0; y <= CARD_H; y += step) ctx.fillRect(0, y + 0.5, CARD_W, 1);
    ctx.restore();
  }

  /* ---------- крупный ромб-призрак справа ---------- */
  function drawGhostEmblem(ctx){
    var cx = 1022, cy = 250;
    function fillD(halfDiag, color){
      var s = halfDiag * Math.SQRT1_2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = color;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.restore();
    }
    function strokeD(halfDiag, color, lw){
      var s = halfDiag * Math.SQRT1_2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.lineWidth = lw;
      ctx.strokeStyle = color;
      ctx.strokeRect(-s, -s, s * 2, s * 2);
      ctx.restore();
    }
    fillD(152, 'rgba(255,138,61,.032)');
    strokeD(152, 'rgba(255,138,61,.18)', 2);
    strokeD(119, 'rgba(217,178,106,.11)', 1.2);
    fillD(82, 'rgba(255,138,61,.045)');
    strokeD(82, 'rgba(255,138,61,.22)', 1.5);
    fillD(29, 'rgba(255,182,116,.16)');
    strokeD(29, 'rgba(255,224,173,.26)', 1.2);
  }

  /* ---------- ромбы-искры ---------- */
  function drawSparks(ctx){
    var rnd = seeded(20261231);
    for (var i = 0; i < 26; i++){
      var x = 26 + rnd() * (CARD_W - 52);
      var y = 24 + rnd() * (CARD_H - 48);
      var big = rnd() < 0.34;
      var diag = big ? 12 + rnd() * 10 : 5 + rnd() * 6;
      var alpha = big ? 0.34 + rnd() * 0.3 : 0.16 + rnd() * 0.24;
      var colRnd = rnd();
      var col = colRnd < 0.38 ? '217,178,106' : (colRnd < 0.72 ? '255,138,61' : '255,198,146');
      /* не сорим крупными искрами по тексту заголовка */
      if (x > 70 && x < 950 && y > 126 && y < 304) x = 952 + rnd() * 196;
      var hs = diag / (2 * Math.SQRT2);
      ctx.save();
      ctx.translate(x, y);
      if (big){ ctx.shadowColor = 'rgba(' + col + ',.8)'; ctx.shadowBlur = 15; }
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(' + col + ',' + alpha.toFixed(3) + ')';
      ctx.fillRect(-hs, -hs, hs * 2, hs * 2);
      ctx.restore();
      if (big){
        ctx.save();
        ctx.strokeStyle = 'rgba(' + col + ',' + (alpha * 0.5).toFixed(3) + ')';
        ctx.lineWidth = 1;
        var r = diag * 0.95;
        ctx.beginPath();
        ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
        ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* ---------- уголки ---------- */
  function drawCorners(ctx){
    var c = 24, L = 30;
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(217,178,106,.55)';
    ctx.beginPath(); ctx.moveTo(c, c + L); ctx.lineTo(c, c); ctx.lineTo(c + L, c); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,178,106,.3)';
    ctx.beginPath(); ctx.moveTo(CARD_W - c - L, c); ctx.lineTo(CARD_W - c, c); ctx.lineTo(CARD_W - c, c + L); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,178,106,.3)';
    ctx.beginPath(); ctx.moveTo(c, CARD_H - c - L); ctx.lineTo(c, CARD_H - c); ctx.lineTo(c + L, CARD_H - c); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CARD_W - c - L, CARD_H - c); ctx.lineTo(CARD_W - c, CARD_H - c); ctx.lineTo(CARD_W - c, CARD_H - c - L); ctx.stroke();
    ctx.restore();
  }

  /* ---------- эмблема ---------- */
  function drawEmblem(ctx, cx, cy){
    strokeDiamond(ctx, cx, cy, 17, 'rgba(255,138,61,.45)', 1.5, 'rgba(255,138,61,.55)', 12);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    var g = ctx.createLinearGradient(-12, -12, 12, 12);
    g.addColorStop(0, '#ffe3b3');
    g.addColorStop(0.42, '#ff8a3d');
    g.addColorStop(1, '#c9531a');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(255,138,61,.85)';
    ctx.shadowBlur = 22;
    ctx.fillRect(-12, -12, 24, 24);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,246,232,.92)';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  /* ---------- шкала ---------- */
  function drawScale(ctx, ms, x, width, labelBase, barTop, barH, barW){
    var RIGHT = x + width;
    var complete = ms.complete, passed = ms.passed;
    var rightText = '', rightColor = C.mute, rightWeight = '500', rightSize = 18;
    if (ms.ready){ rightText = '✓ ' + ms.readyRaw; rightColor = C.ok; rightWeight = '600'; rightSize = 20; }
    else if (complete){ rightText = 'готово'; rightColor = C.ok; rightWeight = '600'; rightSize = 19; }
    else if (passed){ rightText = 'порог пройден'; rightColor = C.brass; rightWeight = '500'; rightSize = 19; }
    else { rightText = ms.count + ' / ' + ms.total; rightColor = C.mute; rightWeight = '500'; rightSize = 18; }

    var rw = 0;
    if (rightText){
      var rs = rightSize;
      setFont(ctx, rightWeight, rs, FONT_BODY);
      rw = ctx.measureText(rightText).width;
      while (rs > 14 && rw > 430){ rs -= 1; setFont(ctx, rightWeight, rs, FONT_BODY); rw = ctx.measureText(rightText).width; }
      rightSize = rs;
      var rtxt = rightText;
      if (rw > 430){
        while (rtxt.length > 1 && ctx.measureText(rtxt + '…').width > 430) rtxt = rtxt.slice(0, -1);
        rightText = rtxt.replace(/[\s.,;:·—–-]+$/, '') + '…';
        rw = ctx.measureText(rightText).width;
      }
    }

    var labelText = ms.title + ': ' + ms.pct + '%';
    var labelMax = width - (rw ? rw + 28 : 0);
    var lf = fitText(ctx, labelText, '600', FONT_BODY, 22, 15, Math.max(120, labelMax));
    ctx.save();
    setFont(ctx, '600', lf.size, FONT_BODY);
    ctx.textAlign = 'left';
    ctx.fillStyle = (passed || complete) ? C.ink : '#c9bca9';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0.1px';
    ctx.fillText(lf.text, x, labelBase);
    ctx.restore();

    if (rightText){
      ctx.save();
      setFont(ctx, rightWeight, rightSize, FONT_BODY);
      ctx.textAlign = 'right';
      if (rightColor === C.ok){ ctx.shadowColor = 'rgba(143,191,106,.35)'; ctx.shadowBlur = 12; }
      ctx.fillStyle = rightColor;
      ctx.fillText(rightText, RIGHT, labelBase);
      ctx.restore();
    }

    /* трек */
    rrPath(ctx, x, barTop, barW, barH, 3);
    ctx.fillStyle = '#211913';
    ctx.fill();
    ctx.save();
    rrPath(ctx, x + 0.5, barTop + 0.5, barW - 1, barH - 1, 2.5);
    ctx.strokeStyle = 'rgba(217,178,106,.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(239,228,210,.075)';
    var ticks = [0.25, 0.5, 0.75];
    for (var ti = 0; ti < ticks.length; ti++){
      ctx.fillRect(Math.round(x + barW * ticks[ti]), barTop + 3, 1, barH - 6);
    }
    ctx.restore();

    /* заполнение */
    var pct = Math.max(0, Math.min(100, +ms.pct || 0));
    if (pct > 0){
      var fw = pct >= 100 ? barW : Math.max(9, Math.round(barW * pct / 100));
      ctx.save();
      rrPath(ctx, x, barTop, barW, barH, 3);
      ctx.clip();
      var fg = ctx.createLinearGradient(x, 0, x + fw, 0);
      if (complete){
        fg.addColorStop(0, '#4f7538');
        fg.addColorStop(0.55, '#7fae5e');
        fg.addColorStop(1, '#a6d886');
        ctx.shadowColor = 'rgba(143,191,106,.55)';
      } else {
        fg.addColorStop(0, '#c9561b');
        fg.addColorStop(0.5, '#ff8a3d');
        fg.addColorStop(1, '#ffb36e');
        ctx.shadowColor = 'rgba(255,138,61,.6)';
      }
      ctx.shadowBlur = 14;
      ctx.fillStyle = fg;
      ctx.fillRect(x, barTop, fw, barH);
      ctx.shadowBlur = 0;
      var sheen = ctx.createLinearGradient(0, barTop, 0, barTop + barH);
      sheen.addColorStop(0, 'rgba(255,255,255,.22)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,.04)');
      sheen.addColorStop(1, 'rgba(0,0,0,.12)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, barTop, fw, barH);
      ctx.restore();

      /* ромб-наконечник */
      var tx = x + fw;
      var ty = barTop + barH / 2;
      diamond(ctx, tx, ty, 5.2, complete ? '#f2ffe0' : '#fff1dd', complete ? 'rgba(143,191,106,.9)' : 'rgba(255,138,61,.9)', 14);
    }
  }

  /* ---------- вся карточка ---------- */
  function drawCard(ctx, m){
    var ML = 76, RIGHT = CARD_W - 76, CW = RIGHT - ML;

    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    drawBackground(ctx);
    drawGhostEmblem(ctx);
    drawSparks(ctx);
    drawCorners(ctx);

    /* верхняя строка: эмблема + надзаголовок */
    drawEmblem(ctx, 100, 86);
    ctx.save();
    ctx.textAlign = 'left';
    setFont(ctx, '600', 18, FONT_BODY);
    ctx.fillStyle = C.brass;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('ЖУРНАЛ ПРОКАЧКИ', 140, 82);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2.2px';
    setFont(ctx, '500', 13, FONT_BODY);
    ctx.fillStyle = 'rgba(185,170,150,.72)';
    ctx.fillText('PATH OF EXILE 2 · 1.0', 141, 105);
    ctx.restore();

    /* заголовок: {short} · {level} ур. */
    var titleText = m.short + ' · ' + m.level + ' ур.';
    var tf = fitText(ctx, titleText, '400', FONT_DISPLAY, 64, 34, CW);
    ctx.save();
    ctx.textAlign = 'left';
    setFont(ctx, '400', tf.size, FONT_DISPLAY);
    var tg = ctx.createLinearGradient(0, 196 - tf.size * 0.86, 0, 196 + tf.size * 0.12);
    tg.addColorStop(0, '#fffaf2');
    tg.addColorStop(0.55, '#f4e4cc');
    tg.addColorStop(1, '#dcc3a0');
    ctx.fillStyle = tg;
    ctx.shadowColor = 'rgba(255,138,61,.22)';
    ctx.shadowBlur = 28;
    ctx.fillText(tf.text, ML, 196);
    ctx.restore();

    /* строка этапа: {act} · {title} */
    var stageText = (m.act ? m.act + ' · ' : '') + m.stageTitle;
    if (stageText){
      var sf = fitText(ctx, stageText, '500', FONT_BODY, 26, 18, CW);
      ctx.save();
      ctx.textAlign = 'left';
      setFont(ctx, '500', sf.size, FONT_BODY);
      ctx.fillStyle = C.brass;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0.2px';
      ctx.fillText(sf.text, ML, 244);
      ctx.restore();
    }

    /* строка прогресса */
    var progText = 'Пройдено: ' + m.doneCount + ' из ' + m.total + ' пунктов · ' + m.pct + '%';
    var pf = fitText(ctx, progText, '400', FONT_BODY, 24, 17, CW);
    ctx.save();
    ctx.textAlign = 'left';
    setFont(ctx, '400', pf.size, FONT_BODY);
    ctx.fillStyle = C.inkDim;
    ctx.fillText(pf.text, ML, 290);
    ctx.restore();

    /* шкалы до порогов */
    for (var i = 0; i < m.milestones.length && i < 2; i++){
      var labelBase = 356 + i * 80;
      drawScale(ctx, m.milestones[i], ML, CW, labelBase, labelBase + 14, 14, CW);
    }

    /* разделитель */
    ctx.save();
    var dg = ctx.createLinearGradient(ML, 0, RIGHT, 0);
    dg.addColorStop(0, 'rgba(217,178,106,.46)');
    dg.addColorStop(0.5, 'rgba(217,178,106,.22)');
    dg.addColorStop(1, 'rgba(217,178,106,.08)');
    ctx.fillStyle = dg;
    ctx.fillRect(ML, 508, CW, 1);
    ctx.restore();

    /* нижняя строка: сегодня + дата слева, подпись справа */
    var by = 562;
    var lx = ML;
    ctx.save();
    if (m.dayDone !== null && m.dayDone !== undefined){
      diamond(ctx, ML + 7, by - 7, 4.2, C.ember, 'rgba(255,138,61,.85)', 12);
      lx += 22;
      var todayText = 'Сегодня: +' + m.dayDone + ' ' + pluralPoints(m.dayDone);
      setFont(ctx, '600', 21, FONT_BODY);
      ctx.fillStyle = C.ember;
      ctx.textAlign = 'left';
      ctx.fillText(todayText, lx, by);
      lx += ctx.measureText(todayText).width + 11;
      setFont(ctx, '400', 19, FONT_BODY);
      ctx.fillStyle = C.mute;
      ctx.fillText('·', lx, by);
      lx += ctx.measureText('·').width + 11;
      setFont(ctx, '500', 19, FONT_BODY);
      ctx.fillStyle = C.inkDim;
      ctx.fillText(m.date, lx, by);
      lx += ctx.measureText(m.date).width;
    } else {
      setFont(ctx, '500', 19, FONT_BODY);
      ctx.fillStyle = C.inkDim;
      ctx.textAlign = 'left';
      ctx.fillText(m.date, lx, by);
      lx += ctx.measureText(m.date).width;
    }
    ctx.restore();

    var sigMax = Math.max(160, RIGHT - (lx + 28));
    var sig = fitText(ctx, REPO_LINE, '400', FONT_BODY, 18, 13, sigMax);
    ctx.save();
    ctx.textAlign = 'right';
    setFont(ctx, '400', sig.size, FONT_BODY);
    ctx.fillStyle = C.mute;
    ctx.fillText(sig.text, RIGHT, by);
    ctx.restore();

    ctx.restore();
  }

  /* ============================================================
     ГЕНЕРАЦИЯ PNG
     ============================================================ */
  var lastResult = null, generating = false;

  function generateCard(){
    var model = collectModel();
    return waitFonts().then(function(){
      var canvas = document.createElement('canvas');
      canvas.width = CARD_W;
      canvas.height = CARD_H;
      var ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas 2d context unavailable');
      drawCard(ctx, model);
      return canvasToBlob(canvas).then(function(blob){
        if (!blob || !blob.size) throw new Error('empty png');
        return {
          blob: blob,
          canvas: canvas,
          width: CARD_W,
          height: CARD_H,
          bytes: blob.size,
          fileName: 'progress-' + safeFilePart(model.buildId) + '-' + model.level + '.png',
          meta: {
            short: model.short, level: model.level, buildId: model.buildId,
            pct: model.pct, done: model.doneCount, total: model.total,
            dayDone: model.dayDone, date: model.date
          }
        };
      });
    });
  }

  /* ============================================================
     ПРЕВЬЮ-МОДАЛКА
     ============================================================ */
  var modalEl = null, dialogEl = null, imgEl = null, dlEl = null, copyBtn = null, closeBtn = null, xBtn = null;
  var blobUrl = '', lastFocus = null, downTarget = null;

  function buildModal(){
    if (modalEl) return;
    modalEl = document.createElement('div');
    modalEl.className = 'scard-backdrop';
    modalEl.id = 'scard-modal';
    modalEl.hidden = true;
    modalEl.innerHTML =
      '<div class="scard-dialog" id="scard-dialog" role="dialog" aria-modal="true" aria-labelledby="scard-title" tabindex="-1">' +
        '<div class="scard-head">' +
          '<div class="scard-headtext">' +
            '<p class="scard-kicker">Поделиться прогрессом</p>' +
            '<h2 class="scard-title" id="scard-title">Карточка готова</h2>' +
          '</div>' +
          '<button type="button" class="scard-x" id="scard-x" aria-label="Закрыть">×</button>' +
        '</div>' +
        '<div class="scard-shot"><img class="scard-img" id="scard-img" width="1200" height="630" alt="Карточка прогресса"></div>' +
        '<div class="scard-actions">' +
          '<a class="scard-btn scard-btn--primary" id="scard-download" href="#" download="progress.png" role="button">Скачать PNG</a>' +
          '<button type="button" class="scard-btn" id="scard-copy">Скопировать в буфер</button>' +
          '<button type="button" class="scard-btn" id="scard-close">Закрыть</button>' +
        '</div>' +
        '<p class="scard-hint">PNG 1200×630 · только прогресс билда, без личных заметок</p>' +
      '</div>';
    getLayer().appendChild(modalEl);

    dialogEl = modalEl.querySelector('#scard-dialog');
    imgEl = modalEl.querySelector('#scard-img');
    dlEl = modalEl.querySelector('#scard-download');
    copyBtn = modalEl.querySelector('#scard-copy');
    closeBtn = modalEl.querySelector('#scard-close');
    xBtn = modalEl.querySelector('#scard-x');

    closeBtn.addEventListener('click', closeModal);
    xBtn.addEventListener('click', closeModal);
    copyBtn.addEventListener('click', copyImage);

    modalEl.addEventListener('pointerdown', function(e){ downTarget = e.target; });
    modalEl.addEventListener('click', function(e){
      if (e.target === modalEl && (downTarget === null || downTarget === modalEl)) closeModal();
      downTarget = null;
    });
    dialogEl.addEventListener('keydown', trapTab);
  }

  function trapTab(e){
    if ((e.key || '') !== 'Tab') return;
    var items = dialogEl.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])');
    var list = [];
    for (var i = 0; i < items.length; i++){
      if (items[i].getClientRects().length) list.push(items[i]);
    }
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogEl)){
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last){
      e.preventDefault();
      first.focus();
    }
  }

  function openModal(res){
    buildModal();
    var layer = getLayer();
    if (modalEl.parentNode !== layer) layer.appendChild(modalEl);
    if (blobUrl){ try { URL.revokeObjectURL(blobUrl); } catch (e) {} blobUrl = ''; }
    blobUrl = URL.createObjectURL(res.blob);
    imgEl.src = blobUrl;
    imgEl.alt = 'Карточка прогресса: ' + res.meta.short + ', ' + res.meta.level + ' ур.';
    dlEl.href = blobUrl;
    dlEl.setAttribute('download', res.fileName);
    dlEl.title = 'Скачать ' + res.fileName;
    var canCopy = !!(navigator.clipboard && window.ClipboardItem && typeof navigator.clipboard.write === 'function');
    copyBtn.title = canCopy ? 'Скопировать картинку в буфер обмена' : 'Браузер не умеет копировать картинки — скачайте PNG';

    lastFocus = document.activeElement;
    modalEl.hidden = false;
    document.body.classList.add('scard-modal-open');
    var shareBtn = document.getElementById('scard-share-btn');
    if (shareBtn) shareBtn.setAttribute('aria-expanded', 'true');
    try { dialogEl.focus({ preventScroll: true }); } catch (e) { try { dialogEl.focus(); } catch (e2) {} }
  }

  function closeModal(){
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    document.body.classList.remove('scard-modal-open');
    var shareBtn = document.getElementById('scard-share-btn');
    if (shareBtn) shareBtn.setAttribute('aria-expanded', 'false');
    if (blobUrl){ try { URL.revokeObjectURL(blobUrl); } catch (e) {} blobUrl = ''; }
    if (imgEl){ try { imgEl.removeAttribute('src'); } catch (e) {} }
    var f = lastFocus;
    lastFocus = null;
    if (f && document.contains(f) && typeof f.focus === 'function'){
      try { f.focus({ preventScroll: true }); } catch (e) {}
    } else if (shareBtn){
      try { shareBtn.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function copyImage(){
    var blob = lastResult && lastResult.blob;
    if (!blob){ toast('Не удалось скопировать — скачай файл'); return; }
    var supported = !!(navigator.clipboard && window.ClipboardItem && typeof navigator.clipboard.write === 'function');
    if (!supported){ toast('Не удалось скопировать — скачай файл'); return; }
    try {
      var item = new ClipboardItem({ 'image/png': blob });
      var p = navigator.clipboard.write([item]);
      if (p && typeof p.then === 'function'){
        p.then(function(){ toast('Карточка скопирована в буфер'); }, function(){ toast('Не удалось скопировать — скачай файл'); });
      } else {
        toast('Карточка скопирована в буфер');
      }
    } catch (e) {
      toast('Не удалось скопировать — скачай файл');
    }
  }

  function openShare(){
    if (generating) return Promise.resolve(false);
    generating = true;
    var btn = document.getElementById('scard-share-btn');
    if (btn){ btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Готовлю…'; }
    return generateCard().then(function(res){
      lastResult = res;
      openModal(res);
      return true;
    }).catch(function(err){
      if (window.console) console.error('[share-card]', err);
      toast('Не удалось собрать карточку');
      return false;
    }).then(function(ok){
      generating = false;
      if (btn){ btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Поделиться'; }
      return ok;
    });
  }

  /* ============================================================
     СТРИМ-РЕЖИМ
     ============================================================ */
  var streamOn = false;
  var PRIVATE_TITLES = { 'заметки': 1, 'автоуровень': 1 };

  function markPrivatePanels(){
    var roots;
    try { roots = document.querySelectorAll('#slot-aside > *, #slot-tools > *, #slot-footer > *, #slot-top > *, #slot-buildbar > *'); }
    catch (e) { roots = []; }
    for (var i = 0; i < roots.length; i++){
      var root = roots[i];
      if (!root || !root.querySelectorAll) continue;
      var hs = root.querySelectorAll('h2');
      for (var j = 0; j < hs.length; j++){
        var t = normText(hs[j].textContent).replace(/[.:!]+$/, '');
        if (PRIVATE_TITLES[t]){ root.classList.add('scard-private'); break; }
      }
    }
    /* известные классы/ид — подстраховка, если заголовок переименуют */
    var known;
    try { known = document.querySelectorAll('.ux-notes, .al-panel, #al-panel, #ux-notes'); } catch (e2) { known = []; }
    for (var k = 0; k < known.length; k++){
      var node = known[k];
      var panel = node.closest ? (node.closest('section, .slot-panel') || node) : node;
      if (panel && panel.classList) panel.classList.add('scard-private');
    }
  }

  /* --- пауза 3D-цикла scene-3d на время стрим-режима (экономия FPS) ---
     scene-3d не отдаёт public API остановки, но каждый кадр сам зовёт
     window.requestAnimationFrame(frame). Перехватываем только его колбэк
     (по исходнику), на время стрим-режима не пускаем его в очередь и
     возвращаем «спящий» id, а при выключении возобновляем цепочку. */
  var origRaf = (typeof window.requestAnimationFrame === 'function') ? window.requestAnimationFrame.bind(window) : null;
  var pausedSceneCb = null;
  var rafPatched = false;

  function isSceneLoopCb(cb){
    try {
      var src = Function.prototype.toString.call(cb);
      return src.indexOf('stepBg(dt, t)') !== -1 && src.indexOf('renderBg(t)') !== -1;
    } catch (e) { return false; }
  }
  function patchRaf(){
    if (!origRaf || rafPatched) return;
    rafPatched = true;
    try {
      var wrapped = function(cb){
        if (streamOn && typeof cb === 'function' && isSceneLoopCb(cb)){
          pausedSceneCb = cb;
          return origRaf(function(){});
        }
        return origRaf(cb);
      };
      window.requestAnimationFrame = wrapped;
    } catch (e) { rafPatched = false; }
  }
  function resumeSceneLoop(){
    if (!pausedSceneCb || !origRaf) return;
    var cb = pausedSceneCb;
    pausedSceneCb = null;
    try { origRaf(cb); } catch (e) {}
  }

  function updateStreamUi(){
    var sb = document.getElementById('scard-stream-btn');
    if (sb){
      sb.setAttribute('aria-pressed', streamOn ? 'true' : 'false');
      sb.title = streamOn
        ? 'Стрим-режим включён: личные панели и 3D-фон скрыты. Выйти — Esc или кнопка'
        : 'Скрыть личные панели и 3D-фон, чуть крупнее текст. Выход — Esc';
    }
    var badge = document.getElementById('scard-stream-badge');
    if (badge) badge.setAttribute('aria-hidden', streamOn ? 'false' : 'true');
  }

  function applyStream(on, persist){
    on = !!on;
    var was = streamOn;
    streamOn = on;
    document.body.classList.toggle('stream-mode', on);
    if (persist) lsSet(STREAM_KEY, on ? '1' : '0');
    if (on){
      markPrivatePanels();
    } else if (was){
      resumeSceneLoop();
    }
    updateStreamUi();
  }

  function buildBadge(){
    if (document.getElementById('scard-stream-badge')) return;
    var b = document.createElement('div');
    b.className = 'scard-stream-badge';
    b.id = 'scard-stream-badge';
    b.setAttribute('role', 'status');
    b.setAttribute('aria-live', 'polite');
    b.title = 'Esc — выйти из стрим-режима';
    b.textContent = 'Стрим-режим вкл';
    document.body.appendChild(b);
  }

  /* ============================================================
     КНОПКИ В .ux-bar
     ============================================================ */
  var uxWatchMO = null, uxWatchTimer = null;

  function ensureBarButtons(){
    var bar = document.querySelector('#slot-tools .ux-bar') || document.querySelector('.ux-bar');
    if (!bar) return false;

    if (!document.getElementById('scard-share-btn')){
      var share = document.createElement('button');
      share.type = 'button';
      share.id = 'scard-share-btn';
      share.className = 'ux-btn scard-share-btn';
      share.textContent = 'Поделиться';
      share.title = 'PNG-карточка прогресса 1200×630 для мессенджера';
      share.setAttribute('aria-haspopup', 'dialog');
      share.setAttribute('aria-expanded', 'false');
      share.addEventListener('click', function(){ openShare(); });
      bar.appendChild(share);
    }
    if (!document.getElementById('scard-stream-btn')){
      var sb = document.createElement('button');
      sb.type = 'button';
      sb.id = 'scard-stream-btn';
      sb.className = 'ux-btn scard-stream-btn';
      sb.textContent = 'Стрим-режим';
      sb.setAttribute('aria-pressed', 'false');
      sb.addEventListener('click', function(){ applyStream(!streamOn, true); });
      bar.appendChild(sb);
    }
    updateStreamUi();
    return true;
  }

  function watchUxBar(){
    if (ensureBarButtons()) return;
    var tools = document.getElementById('slot-tools');
    if (tools && typeof MutationObserver === 'function'){
      try {
        uxWatchMO = new MutationObserver(function(){
          if (ensureBarButtons() && uxWatchMO){ uxWatchMO.disconnect(); uxWatchMO = null; }
        });
        uxWatchMO.observe(tools, { childList: true, subtree: true });
      } catch (e) {}
    }
    var tries = 0;
    uxWatchTimer = setInterval(function(){
      tries++;
      if (ensureBarButtons() || tries > 60){
        clearInterval(uxWatchTimer);
        uxWatchTimer = null;
        if (uxWatchMO){ uxWatchMO.disconnect(); uxWatchMO = null; }
      }
    }, 150);
  }

  /* наблюдаем за слотами, чтобы поймать поздно добавленные панели */
  var privMOs = [];
  function watchPrivatePanels(){
    if (typeof MutationObserver !== 'function') return;
    var ids = ['slot-aside', 'slot-tools', 'slot-footer'];
    for (var i = 0; i < ids.length; i++){
      var t = document.getElementById(ids[i]);
      if (!t) continue;
      try {
        var mo = new MutationObserver(function(){ markPrivatePanels(); });
        mo.observe(t, { childList: true, subtree: true });
        privMOs.push(mo);
      } catch (e) {}
    }
  }

  /* ============================================================
     КЛАВИАТУРА
     ============================================================ */
  var NON_TEXT_INPUT = { checkbox: 1, radio: 1, range: 1, button: 1, submit: 1, reset: 1, file: 1, color: 1, image: 1, hidden: 1 };
  function isTextEntry(t){
    if (!t || t === document || t === window) return false;
    var tag = (t.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT'){
      var tp = String(t.getAttribute('type') || t.type || 'text').toLowerCase();
      return !NON_TEXT_INPUT[tp];
    }
    if (t.isContentEditable) return true;
    if (t.closest && t.closest('[contenteditable=""],[contenteditable="true"]')) return true;
    return false;
  }

  function otherOverlayOpen(){
    var sels = ['.bm-backdrop', '.onb-backdrop', '.onb-pop', '#fh-hud', '#gl-pop', '#tv-tip'];
    for (var i = 0; i < sels.length; i++){
      var list;
      try { list = document.querySelectorAll(sels[i]); } catch (e) { continue; }
      for (var j = 0; j < list.length; j++){
        var n = list[j];
        if (!n || n.hidden) continue;
        if (n.getClientRects && n.getClientRects().length > 0) return true;
      }
    }
    return false;
  }

  function onKeydownEsc(e){
    var key = e.key || '';
    if (key !== 'Escape' && key !== 'Esc' && e.keyCode !== 27) return;
    /* 1) наша превью-модалка закрывается первой */
    if (modalEl && !modalEl.hidden){
      e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      closeModal();
      return;
    }
    if (e.defaultPrevented) return;
    if (!streamOn) return;
    if (isTextEntry(e.target)) return;
    if (otherOverlayOpen()) return;
    e.preventDefault();
    applyStream(false, true);
  }

  /* ============================================================
     ИНИЦИАЛИЗАЦИЯ
     ============================================================ */
  var inited = false;

  function onRender(){
    if (!document.getElementById('scard-share-btn') || !document.getElementById('scard-stream-btn')) ensureBarButtons();
    markPrivatePanels();
  }
  function onBuild(){ markPrivatePanels(); }

  function init(){
    if (inited) return;
    if (!document.body) return;
    inited = true;

    injectStyles();
    buildBadge();
    patchRaf();
    ensureBarButtons();
    watchUxBar();
    markPrivatePanels();
    watchPrivatePanels();

    document.addEventListener('keydown', onKeydownEsc, true);

    if (lsGet(STREAM_KEY) === '1') applyStream(true, false);
    else updateStreamUi();

    if (typeof B.on === 'function'){
      B.on('render', onRender);
      B.on('build', onBuild);
    }

    window.BuildShareCard = {
      version: 1,
      openShare: openShare,
      buildCard: function(){
        return generateCard().then(function(res){ lastResult = res; return res; });
      },
      close: closeModal,
      isOpen: function(){ return !!(modalEl && !modalEl.hidden); },
      getLast: function(){ return lastResult; },
      setStream: function(on){ applyStream(!!on, true); },
      isStream: function(){ return streamOn; },
      refreshPrivacy: markPrivatePanels
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
