/* features/tree-visual.js — панель «Дерево — схема» для трекера «Дуэлянт — журнал прокачки».
 *
 * Рисует наглядный маршрут дерева пассивок активного билда (BuildApp v2):
 * вертикальная извилистая лента снизу вверх: «Старт» → ключевые узлы по порядку
 * (TREE) → финальный узел сверху. Между узлами — точки-очки (разница points)
 * и подпись «+N очк.». Опциональные узлы вынесены в боковую пунктирную ветку.
 * Узлы кликабельны (BuildApp.toggleTask) и доступны с клавиатуры (Enter/Space),
 * наведение/фокус показывает поповер с названием, когда брать, заметкой и очками.
 *
 * Панель вставляется в .side ПЕРЕД панелью #tree; приложение её не перерисовывает.
 * Все стили — в <style id="tv-style">, создаваемом из этого файла.
 * Подключается после app.js: <script src="features/tree-visual.js"></script>.
 */
(function () {
  'use strict';

  var app = window.BuildApp;
  if (!app || typeof app.getData !== 'function' || typeof app.getState !== 'function') return;
  if (document.getElementById('tv-panel')) return; // защита от двойной загрузки

  var side = document.querySelector('.side');
  if (!side) return;

  var STYLE_ID = 'tv-style';
  var PANEL_ID = 'tv-panel';
  var TIP_ID = 'tv-tip';

  /* ---------- геометрия схемы (координаты viewBox, ширина 340) ---------- */
  var W = 340;
  var PAD_R = 10;                    // правый отступ текста
  var X_LEFT = 40, X_RIGHT = 82, X_MID = 61, X_OPT = 112;
  var LX = 116, LX_OPT = 138;        // левый край подписи узла
  var TOP_1 = 13, TOP_2 = 25, BOT = 25, TOP_START = 10;
  var CLEAR = 10;                    // зазор между подписями соседних узлов
  var COST_FREE = 19;                // высота зоны под подпись «+N очк.» (11px текст + отступы)
  var CHIP_TOP = 7, CHIP_H = 18, CHIP_PAD = 7, ITEM_GAP = 6;
  var NAME_FS = 13.5, CHIP_FS = 12, BADGE_FS = 10.5, BADGE_LS = 0.045;
  var NAME_FONT = '400 ' + NAME_FS + 'px "Russo One", Bahnschrift, "Arial Black", sans-serif';
  var UI_FONT = '600 ' + CHIP_FS + 'px "Golos Text", "Segoe UI", system-ui, sans-serif';
  var BADGE_FONT = '600 ' + BADGE_FS + 'px "Golos Text", "Segoe UI", system-ui, sans-serif';
  var BADGE_TEXT = 'СЛЕДУЮЩИЙ';
  var DOTS_CLR = 16;                 // отступ точек-очков от центров узлов
  var MAX_DOTS = 24;                 // больше точек рисуем уплотнённой дорожкой (число в подписи точное)
  var BOTTOM_PAD = 30, TOP_PAD = 12;

  /* ---------- стили ---------- */
  var CSS = [
    '.tv-hint{margin:-2px 0 11px;color:var(--mute);font-size:12.5px;line-height:1.45}',
    '.tv-stage{position:relative;margin:0 0 11px;padding:5px 3px 3px;border:1px solid var(--line);border-radius:3px;' +
      'background:radial-gradient(120% 55% at 12% 100%,rgba(255,138,61,.09),transparent 62%),' +
      'radial-gradient(80% 45% at 102% 0%,rgba(217,178,106,.055),transparent 60%),' +
      'linear-gradient(180deg,#15100d,#120e0b);overflow:hidden}',
    '.tv-svg{display:block;width:100%;height:auto;overflow:visible;user-select:none;-webkit-user-select:none;touch-action:manipulation}',
    '.tv-decor{fill:none;stroke:var(--brass);stroke-width:1;opacity:.13;pointer-events:none}',
    '.tv-decor path{opacity:.7}',

    /* маршрут */
    '.tv-track{fill:none;stroke:#2b211a;stroke-width:5;stroke-linecap:round;pointer-events:none}',
    '.tv-line{fill:none;stroke-linecap:round;pointer-events:none}',
    '.tv-line--done-glow{stroke:var(--ember);stroke-width:7;opacity:.13}',
    '.tv-line--done{stroke:var(--ember);stroke-width:2.2}',
    '.tv-line--next{stroke:var(--brass);stroke-width:1.6;stroke-dasharray:1.6 5;opacity:.9}',
    '.tv-line--future{stroke:#75604a;stroke-width:1.4;stroke-dasharray:1.6 5;opacity:.85}',
    '.tv-branch{fill:none;stroke-width:1.5;stroke-linecap:round;stroke-dasharray:4 4;pointer-events:none}',
    '.tv-branch--done{stroke:var(--ember);opacity:.8}',
    '.tv-branch--next{stroke:var(--ember);opacity:.6}',
    '.tv-branch--future{stroke:#806c56;opacity:.9}',
    '.tv-dot{pointer-events:none}',
    '.tv-dot--done{fill:var(--ember)}',
    '.tv-dot--next{fill:var(--brass)}',
    '.tv-dot--future{fill:#806a53}',
    '.tv-cost{font:600 12px var(--f-body);font-variant-numeric:tabular-nums;pointer-events:none}',
    '.tv-cost--done{fill:#ff9c5a}',
    '.tv-cost--next{fill:var(--brass)}',
    '.tv-cost--future{fill:#b79c78}',

    /* старт */
    '.tv-start-out{fill:#14100d;stroke:#6b5742;stroke-width:1.4}',
    '.tv-start-in{fill:var(--brass)}',
    '.tv-start-t{font:600 12px var(--f-body);letter-spacing:.09em;fill:var(--mute);text-anchor:middle}',

    /* узлы */
    '.tv-node{cursor:pointer;outline:none}',
    '.tv-hit{fill:#000;fill-opacity:0;pointer-events:all}',
    '.tv-focus{fill:rgba(255,138,61,.055);stroke:var(--ember);stroke-width:1.5;opacity:0;pointer-events:none;transition:opacity .12s ease}',
    '.tv-panel .tv-node:focus{outline:none}',
    '.tv-panel .tv-node:focus-visible{outline:none}',
    '.tv-node:focus-visible .tv-focus{opacity:1}',
    '.tv-halo{pointer-events:none}',
    '.tv-ring{fill:none;stroke:var(--ember);stroke-width:1.1;opacity:.5;pointer-events:none}',
    '.tv-node--opt .tv-ring{stroke-dasharray:4 3}',
    '.tv-pulse{fill:none;stroke:var(--ember);stroke-width:1.5;pointer-events:none;transform-box:fill-box;transform-origin:center;' +
      'animation:tv-pulse 1.9s cubic-bezier(.2,.65,.3,1) infinite}',
    '@keyframes tv-pulse{0%{transform:scale(.82);opacity:.9}70%{transform:scale(1.55);opacity:0}100%{transform:scale(1.55);opacity:0}}',
    '.tv-diamond{stroke-width:1.4;transition:stroke .15s ease,fill .15s ease,stroke-opacity .15s ease}',
    '.tv-node--done .tv-diamond{fill:url(#tv-done-grad);stroke:rgba(255,224,190,.8);stroke-width:.9}',
    '.tv-node--next .tv-diamond{fill:#24170f;stroke:var(--ember);stroke-width:1.8}',
    '.tv-node--future .tv-diamond{fill:#17120e;stroke:var(--brass);stroke-opacity:.72}',
    '.tv-node--future.tv-node--opt .tv-diamond{fill:#130f0c;stroke:#7f6b56;stroke-opacity:.95;stroke-dasharray:3.2 2.6}',
    '.tv-node--done.tv-node--opt .tv-diamond{fill-opacity:.86;stroke:rgba(255,205,155,.85);stroke-dasharray:3 2.2}',
    '.tv-num{font-family:var(--f-display);font-size:11px;text-anchor:middle}',
    '.tv-node--done .tv-num{fill:#1d0f07}',
    '.tv-node--next .tv-num{fill:var(--ember)}',
    '.tv-node--future .tv-num{fill:var(--brass);opacity:.92}',
    '.tv-node--future.tv-node--opt .tv-num{fill:var(--mute)}',
    '.tv-node--done.tv-node--opt .tv-num{fill:#1d0f07;opacity:1}',
    '.tv-check circle{fill:#1b120c;stroke:var(--ember);stroke-width:1.2}',
    '.tv-check path{fill:none;stroke:#ffe0b8;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}',
    '.tv-name{font-family:var(--f-display);font-size:13.5px;font-weight:400;fill:var(--ink);letter-spacing:.005em;transition:fill .15s ease}',
    '.tv-node--done .tv-name{fill:#ffe0bd}',
    '.tv-node--next .tv-name{fill:#fff3e2}',
    '.tv-node--future.tv-node--opt .tv-name{fill:var(--ink-dim)}',
    '.tv-node--done.tv-node--opt .tv-name{fill:#e9c8a5}',
    '.tv-node:hover .tv-name{fill:#fff6ea}',
    '.tv-node:hover .tv-diamond{stroke:#ffd9ad;stroke-opacity:1}',
    '.tv-node--future:hover .tv-diamond,.tv-node--future.tv-node--opt:hover .tv-diamond{stroke:var(--ember);stroke-opacity:.95}',
    '.tv-chip{fill:#1c1511;stroke:var(--line-2);stroke-width:1}',
    '.tv-chip-t{font:600 12px var(--f-body);fill:var(--brass)}',
    '.tv-node--done .tv-chip{fill:rgba(255,138,61,.07);stroke:rgba(255,138,61,.34)}',
    '.tv-node--done .tv-chip-t{fill:#ffb47e}',
    '.tv-node--next .tv-chip{fill:rgba(255,138,61,.14);stroke:rgba(255,138,61,.65)}',
    '.tv-node--next .tv-chip-t{fill:#ffd3a6}',
    '.tv-node--opt .tv-chip{fill:#16110e;stroke:#5f4f40;stroke-dasharray:3 2.4}',
    '.tv-node--opt .tv-chip-t{fill:var(--ink-dim)}',
    '.tv-node--done.tv-node--opt .tv-chip{fill:rgba(255,138,61,.07);stroke:rgba(255,138,61,.34)}',
    '.tv-node--done.tv-node--opt .tv-chip-t{fill:#e3a878}',
    '.tv-node--next.tv-node--opt .tv-chip{fill:rgba(255,138,61,.14);stroke:rgba(255,138,61,.65)}',
    '.tv-node--next.tv-node--opt .tv-chip-t{fill:#ffd3a6}',
    '.tv-badge{fill:var(--ember)}',
    '.tv-badge-t{font:600 10.5px var(--f-body);letter-spacing:.045em;fill:#1c0f07}',
    '.tv-cost-in{font:600 12px var(--f-body);fill:var(--brass)}',

    /* легенда и «Не бери» */
    '.tv-legend{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;line-height:1.4;color:var(--ink-dim)}',
    '.tv-legend li{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}',
    '.tv-legend svg{display:block;flex:none;width:15px;height:15px}',
    '.tv-avoid{margin-top:15px;padding:10px 12px 11px;border:1px solid #4a2a24;border-radius:3px;background:rgba(192,71,58,.06)}',
    '.tv-avoid .kicker{margin:0 0 7px;color:#e7a38f}',
    '.tv-avoid .kicker::before{background:var(--blood)}',
    '.tv-avoid-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}',
    '.tv-avoid-list li{position:relative;padding-left:14px;color:var(--ink-dim);font-size:13px;line-height:1.42;overflow-wrap:anywhere}',
    '.tv-avoid-list li::before{content:"";position:absolute;left:1px;top:.52em;width:5px;height:5px;background:var(--blood);transform:rotate(45deg)}',

    /* поповер (живёт в #slot-layer) */
    '.tv-tip{position:fixed;z-index:70;left:0;top:0;max-width:min(270px,calc(100vw - 16px));padding:10px 12px 11px;' +
      'border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:3px;' +
      'background:linear-gradient(180deg,#221913,#18120e);color:var(--ink);font:400 13px/1.45 var(--f-body);' +
      'box-shadow:0 16px 38px rgba(0,0,0,.62),0 0 22px rgba(255,138,61,.10);pointer-events:none;opacity:0;transition:opacity .12s ease}',
    '#slot-layer > .tv-tip{pointer-events:none}',
    '.tv-tip.show{opacity:1}',
    '.tv-tip-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin-bottom:3px}',
    '.tv-tip-name{font:400 15px/1.25 var(--f-display);color:#fff3e2}',
    '.tv-tip-state{font:600 10px/1.5 var(--f-body);letter-spacing:.05em;text-transform:uppercase;padding:0 6px;border-radius:2px;' +
      'border:1px solid var(--line-2);color:var(--brass);white-space:nowrap}',
    '.tv-tip-state--done{background:rgba(255,138,61,.16);border-color:rgba(255,138,61,.55);color:#ffbf8a}',
    '.tv-tip-state--next{background:var(--ember);border-color:var(--ember);color:#1a0f08}',
    '.tv-tip-state--opt{border-style:dashed;color:var(--mute)}',
    '.tv-tip-when{font-size:12.5px;line-height:1.45;color:var(--brass);margin-bottom:5px;overflow-wrap:anywhere}',
    '.tv-tip-lvl{display:inline-block;margin-right:6px;padding:0 5px;border:1px solid var(--line-2);border-radius:2px;' +
      'background:#1d1611;color:var(--ink-dim);font-size:11.5px;line-height:1.5;white-space:nowrap}',
    '.tv-tip-note{margin:0;color:var(--ink-dim);font-size:13px;line-height:1.45;overflow-wrap:anywhere}',
    '.tv-tip-foot{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 10px;margin-top:7px;' +
      'padding-top:6px;border-top:1px solid var(--line);font-size:12px;line-height:1.35}',
    '.tv-tip-pts{color:var(--ember);font-weight:600;white-space:nowrap}',
    '.tv-tip-do{color:var(--mute)}',
    '.tv-tip[hidden]{display:none !important}',

    '@media (prefers-reduced-motion:reduce){.tv-pulse{animation:none;display:none}.tv-focus,.tv-name,.tv-diamond,.tv-tip{transition:none}}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- утилиты ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  function plural(n, one, few, many) {
    n = Math.abs(n) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }
  function pointsLabel(n) { return n + ' ' + plural(n, 'очко', 'очка', 'очков'); }
  function isOptional(n) {
    var level = String(n.level == null ? '' : n.level);
    var when = String(n.when == null ? '' : n.when).trim();
    var note = String(n.note == null ? '' : n.note);
    return /опцион/i.test(level) || /^если/i.test(when) || /опционально/i.test(note);
  }
  function levelLabel(n) {
    var lv = String(n.level == null ? '' : n.level).trim();
    if (lv) {
      if (/^\d/.test(lv)) return 'к ' + lv + ' ур.';
      return lv;
    }
    var w = String(n.when == null ? '' : n.when).trim();
    return w || '';
  }
  function stateWord(n) {
    if (n.state === 'done') return 'взято';
    if (n.state === 'next') return 'следующий';
    return n.opt ? 'опционально' : 'впереди';
  }
  function stateClass(n) {
    if (n.state === 'done') return 'done';
    if (n.state === 'next') return 'next';
    return 'future';
  }

  var mctx = null;
  try { mctx = document.createElement('canvas').getContext('2d'); } catch (e) { mctx = null; }
  function textW(text, font) {
    if (mctx) {
      try {
        mctx.font = font;
        var w = mctx.measureText(String(text)).width;
        if (w > 0) return w;
      } catch (e) {}
    }
    var m = /(\d+(?:\.\d+)?)px/.exec(font);
    return String(text).length * (m ? +m[1] : 12) * 0.62;
  }
  function ellipsize(text, maxW, font) {
    text = String(text);
    if (textW(text, font) <= maxW) return text;
    var t = text;
    while (t.length > 1 && textW(t + '…', font) > maxW) t = t.slice(0, -1);
    return t.replace(/[\s,.;:—–-]+$/, '') + '…';
  }
  function wrapName(name, maxW) {
    name = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (!name) return ['Узел'];
    if (textW(name, NAME_FONT) <= maxW) return [name];
    var words = name.split(' ');
    if (words.length === 1) return [ellipsize(name, maxW, NAME_FONT)];
    var l1 = '', i = 0;
    for (; i < words.length; i++) {
      var test = l1 ? l1 + ' ' + words[i] : words[i];
      if (l1 && textW(test, NAME_FONT) > maxW) break;
      if (!l1 && textW(test, NAME_FONT) > maxW) { l1 = ellipsize(words[i], maxW, NAME_FONT); i++; break; }
      l1 = test;
    }
    if (i >= words.length) return [l1];
    var rest = words.slice(i).join(' ');
    return [l1, ellipsize(rest, maxW, NAME_FONT)];
  }

  /* ---------- иконки легенды ---------- */
  function legendIcon(kind) {
    var open = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">';
    if (kind === 'done') {
      return open + '<path d="M8 1.6 L14.4 8 L8 14.4 L1.6 8 Z" fill="#ff8a3d" stroke="#ffd6a8" stroke-width=".8"/>' +
        '<path d="M5.2 8.1 L7.2 10.1 L10.9 5.9" fill="none" stroke="#1d0f07" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (kind === 'next') {
      return open + '<circle cx="8" cy="8" r="7" fill="none" stroke="#ff8a3d" stroke-width="1" opacity=".5"/>' +
        '<path d="M8 2.6 L13.4 8 L8 13.4 L2.6 8 Z" fill="#24170f" stroke="#ff8a3d" stroke-width="1.5"/></svg>';
    }
    if (kind === 'future') {
      return open + '<path d="M8 2.6 L13.4 8 L8 13.4 L2.6 8 Z" fill="#17120e" stroke="#d9b26a" stroke-opacity=".78" stroke-width="1.3"/></svg>';
    }
    return open + '<path d="M8 2.6 L13.4 8 L8 13.4 L2.6 8 Z" fill="#130f0c" stroke="#8a7660" stroke-width="1.3" stroke-dasharray="2.6 2"/></svg>';
  }

  /* ---------- монтаж ---------- */
  injectStyle();

  var panel = document.createElement('section');
  panel.className = 'panel tv-panel';
  panel.id = PANEL_ID;
  panel.setAttribute('aria-label', 'Дерево пассивок — схема');
  panel.innerHTML =
    '<div class="sec-head"><h2>Дерево — схема</h2><span class="meta" id="tv-meta"></span></div>' +
    '<p class="tv-hint">Нажми на узел, чтобы отметить. Точки — очки пассивок между узлами.</p>' +
    '<div class="tv-stage" id="tv-stage"></div>' +
    '<ul class="tv-legend" aria-label="Обозначения">' +
      '<li>' + legendIcon('done') + 'взято</li>' +
      '<li>' + legendIcon('next') + 'следующий</li>' +
      '<li>' + legendIcon('future') + 'впереди</li>' +
      '<li>' + legendIcon('optional') + 'опционально</li>' +
    '</ul>' +
    '<div class="tv-avoid" id="tv-avoid" hidden></div>';

  var anchorTree = document.getElementById('tree');
  if (anchorTree && anchorTree.parentNode === side) side.insertBefore(panel, anchorTree);
  else side.insertBefore(panel, side.firstChild);

  var metaEl = panel.querySelector('#tv-meta');
  var stageEl = panel.querySelector('#tv-stage');
  var avoidEl = panel.querySelector('#tv-avoid');

  var layer = document.getElementById('slot-layer') || document.body;
  var tip = document.createElement('div');
  tip.className = 'tv-tip';
  tip.id = TIP_ID;
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('aria-hidden', 'true');
  tip.hidden = true;
  layer.appendChild(tip);

  /* ---------- состояние отрисовки ---------- */
  var lastNodes = [];
  var lastBuildId = null;
  var tipId = '';
  var tipVisible = false;
  var pendingFocusId = '';

  /* ---------- геометрия ленты ---------- */
  function bezPt(A, B, t, G) {
    var k = G * 0.45;
    var p1y = A.y - k, p2y = B.y + k;
    var mt = 1 - t;
    var a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
    return {
      x: a * A.x + b * A.x + c * B.x + d * B.x,
      y: a * A.y + b * p1y + c * p2y + d * B.y
    };
  }
  function tAtY(A, B, G, y) {
    var lo = 0, hi = 1;
    for (var i = 0; i < 22; i++) {
      var mid = (lo + hi) / 2;
      if (bezPt(A, B, mid, G).y > y) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  function spineD(A, B, G) {
    var k = G * 0.45;
    return 'M' + r1(A.x) + ',' + r1(A.y) +
      ' C' + r1(A.x) + ',' + r1(A.y - k) + ' ' + r1(B.x) + ',' + r1(B.y + k) + ' ' + r1(B.x) + ',' + r1(B.y);
  }

  /* ---------- сборка SVG ---------- */
  function buildSvg(nodes, doneMap, nextId) {
    var i, j;

    /* метрики подписей */
    nodes.forEach(function (n) {
      n.lx = n.opt ? LX_OPT : LX;
      n.lines = wrapName(n.name, W - PAD_R - n.lx);
      n.topExt = n.lines.length > 1 ? TOP_2 : TOP_1;
      n.botExt = BOT;
      n.lvlText = levelLabel(n);
      n.state = doneMap[n.id] ? 'done' : (n.id === nextId ? 'next' : 'future');
    });

    /* стоимость опциональной ветки — разница с предыдущим узлом в порядке TREE */
    var seqPts = 0;
    nodes.forEach(function (n) {
      n.optCost = (n.opt && n.pts != null && seqPts != null) ? n.pts - seqPts : null;
      seqPts = n.pts != null ? n.pts : null;
    });

    /* разбиваем на основной маршрут (обязательные) и боковые ветки (опциональные) */
    var start = { start: true, pts: 0, x: X_MID, topExt: TOP_START, botExt: 0, u: 0 };
    var groups = [];
    var prevSpine = start;
    var pending = [];
    nodes.forEach(function (n) {
      if (n.opt) { pending.push(n); return; }
      var delta = (n.pts != null && prevSpine.pts != null) ? n.pts - prevSpine.pts : null;
      groups.push({ A: prevSpine, B: n, opts: pending, delta: delta });
      pending = [];
      prevSpine = n;
    });
    var trailing = pending;

    var spineIdx = 0;
    groups.forEach(function (g) {
      g.B.x = (spineIdx % 2 === 0) ? X_LEFT : X_RIGHT;
      spineIdx++;
    });

    /* вертикальная раскладка: u — расстояние вверх от «Старта» */
    var segs = [];
    groups.forEach(function (g) {
      var all = [g.A].concat(g.opts).concat([g.B]);
      var m = all.length - 1;
      var mins = [];
      for (i = 0; i < m; i++) mins.push(all[i].topExt + all[i + 1].botExt + CLEAR);
      var hasCost = g.delta != null && g.delta > 0;
      if (hasCost) mins[0] = g.A.topExt + all[1].botExt + Math.max(CLEAR, COST_FREE);
      var sumMin = 0;
      for (i = 0; i < m; i++) sumMin += mins[i];
      var G;
      if (hasCost) {
        var gDots = 48 + Math.min(44, g.delta * 2.8);
        G = Math.max(sumMin, gDots);
      } else {
        G = sumMin + 12; // просто соединительная линия — чуть свободнее
      }
      var gaps = mins.slice();
      gaps[hasCost ? 0 : (m - 1)] += G - sumMin;
      var curU = g.A.u;
      for (i = 0; i < m; i++) {
        curU += gaps[i];
        all[i + 1].u = curU;
      }
      segs.push({ A: g.A, B: g.B, opts: g.opts, G: G, delta: g.delta, hasCost: hasCost });
    });

    /* опциональные узлы после последнего обязательного (или после старта) */
    var prevT = prevSpine;
    trailing.forEach(function (n) {
      n.u = prevT.u + prevT.topExt + n.botExt + 14;
      prevT = n;
    });

    var maxU = 0, topNode = null;
    nodes.forEach(function (n) { if (n.u > maxU) { maxU = n.u; topNode = n; } });
    var topExt = topNode ? topNode.topExt : TOP_START;
    var H = BOTTOM_PAD + maxU + topExt + TOP_PAD;
    function Y(u) { return H - BOTTOM_PAD - u; }

    start.y = Y(0);
    nodes.forEach(function (n) {
      if (n.opt) n.x = X_OPT;
      n.y = Y(n.u);
    });

    var s = [];
    s.push('<svg class="tv-svg" viewBox="0 0 ' + W + ' ' + r1(H) + '" width="100%" preserveAspectRatio="xMidYMid meet" ' +
      'role="group" aria-label="Схема дерева пассивок: ' + nodes.length + ' ' + plural(nodes.length, 'узел', 'узла', 'узлов') + '">');

    /* defs + фон */
    s.push('<defs>' +
      '<radialGradient id="tv-halo-grad" cx="50%" cy="50%" r="50%">' +
        '<stop offset="0" stop-color="#ff9a4d" stop-opacity=".4"/>' +
        '<stop offset=".5" stop-color="#ff8a3d" stop-opacity=".14"/>' +
        '<stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<linearGradient id="tv-done-grad" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#ffd9a6"/><stop offset=".45" stop-color="#ff8a3d"/><stop offset="1" stop-color="#d9621f"/>' +
      '</linearGradient>' +
      '<radialGradient id="tv-bg-grad" cx="14%" cy="100%" r="92%">' +
        '<stop offset="0" stop-color="#ff8a3d" stop-opacity=".10"/>' +
        '<stop offset=".5" stop-color="#ff8a3d" stop-opacity=".02"/>' +
        '<stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/>' +
      '</radialGradient>' +
    '</defs>');
    s.push('<rect x="0" y="0" width="' + W + '" height="' + r1(H) + '" fill="url(#tv-bg-grad)" aria-hidden="true"/>');

    /* декоративные окружности-компас у старта */
    s.push('<g class="tv-decor" transform="translate(' + X_MID + ',' + r1(start.y) + ')" aria-hidden="true">' +
      '<circle r="23"/><circle r="35" stroke-dasharray="2 6"/><path d="M-41,0 H41 M0,-46 V24"/></g>');

    /* пунктирные ветки к опциональным узлам */
    segs.forEach(function (sg) {
      sg.opts.forEach(function (o) {
        var t = tAtY(sg.A, sg.B, sg.G, o.y);
        var p = bezPt(sg.A, sg.B, t, sg.G);
        var ex = X_OPT - 12, dx = ex - p.x;
        var d = 'M' + r1(p.x) + ',' + r1(p.y) +
          ' C' + r1(p.x + dx * 0.5) + ',' + r1(p.y) + ' ' + r1(ex - dx * 0.5) + ',' + r1(o.y) + ' ' + r1(ex) + ',' + r1(o.y);
        s.push('<path class="tv-branch tv-branch--' + stateClass(o) + '" d="' + d + '" aria-hidden="true"/>');
      });
    });
    prevT = prevSpine;
    trailing.forEach(function (o, idx) {
      var d;
      if (idx === 0) {
        var sx = prevT.x, sy = prevT.y, ex = X_OPT - 12, ey = o.y, dx = ex - sx;
        d = 'M' + r1(sx) + ',' + r1(sy) +
          ' C' + r1(sx + dx * 0.55) + ',' + r1(sy) + ' ' + r1(ex - dx * 0.45) + ',' + r1(ey) + ' ' + r1(ex) + ',' + r1(ey);
      } else {
        d = 'M' + X_OPT + ',' + r1(prevT.y - 12) + ' L' + X_OPT + ',' + r1(o.y + 12);
      }
      s.push('<path class="tv-branch tv-branch--' + stateClass(o) + '" d="' + d + '" aria-hidden="true"/>');
      prevT = o;
    });

    /* сегменты основного маршрута: дорожка, линия, точки-очки, подпись стоимости */
    segs.forEach(function (sg) {
      var A = sg.A, B = sg.B, G = sg.G;
      var d = spineD(A, B, G);
      var stCls = stateClass(B);
      s.push('<path class="tv-track" d="' + d + '" aria-hidden="true"/>');
      if (stCls === 'done') {
        s.push('<path class="tv-line tv-line--done-glow" d="' + d + '" aria-hidden="true"/>');
        s.push('<path class="tv-line tv-line--done" d="' + d + '" aria-hidden="true"/>');
      } else {
        s.push('<path class="tv-line tv-line--' + stCls + '" d="' + d + '" aria-hidden="true"/>');
      }
      if (sg.delta != null && sg.delta > 0) {
        var nDots = Math.min(MAX_DOTS, sg.delta);
        var usable = Math.max(1, G - DOTS_CLR * 2);
        var rad = nDots <= 9 ? 1.55 : (nDots <= 15 ? 1.4 : 1.25);
        var dotCls = 'tv-dot tv-dot--' + stCls;
        for (j = 0; j < nDots; j++) {
          var yT = A.y - DOTS_CLR - usable * (j + 0.5) / nDots;
          var pt = bezPt(A, B, tAtY(A, B, G, yT), G);
          s.push('<circle class="' + dotCls + '" cx="' + r1(pt.x) + '" cy="' + r1(pt.y) + '" r="' + rad + '" aria-hidden="true"/>');
        }
        var upper = sg.opts.length ? sg.opts[0] : B;
        var topEdge = A.y - A.topExt;
        var botEdge = upper.y + upper.botExt;
        var baseY = (topEdge + botEdge) / 2 + 4.2;
        s.push('<text class="tv-cost tv-cost--' + stCls + '" x="' + LX + '" y="' + r1(baseY) + '" aria-hidden="true">+' + sg.delta + ' очк.</text>');
      }
    });

    /* старт */
    s.push('<g transform="translate(' + X_MID + ',' + r1(start.y) + ')" aria-hidden="true">' +
      '<circle class="tv-start-out" r="8.5"/><path class="tv-start-in" d="M0,-4 L4,0 L0,4 L-4,0 Z"/></g>');
    s.push('<text class="tv-start-t" x="' + X_MID + '" y="' + r1(start.y + 22) + '" aria-hidden="true">СТАРТ</text>');

    /* узлы (в порядке TREE — он же порядок табуляции) */
    nodes.forEach(function (n) {
      s.push(nodeMarkup(n));
    });

    s.push('</svg>');
    return s.join('');
  }

  function nodeMarkup(n) {
    var x = n.x, y = n.y, lx = n.lx;
    var avail = W - PAD_R - lx;
    var stCls = stateClass(n);
    var cls = 'tv-node tv-node--' + stCls + (n.opt ? ' tv-node--opt' : '');

    /* строка 2: чип уровня, бейдж «следующий», стоимость опциональной ветки */
    var items = [], i;
    if (n.lvlText) items.push({ k: 'chip', text: n.lvlText });
    if (n.state === 'next') items.push({ k: 'badge', text: BADGE_TEXT });
    if (n.opt && n.optCost != null && n.optCost > 0) items.push({ k: 'cost', text: '+' + n.optCost + ' очк.' });
    items.forEach(function (it) {
      if (it.k === 'chip') it.w = textW(it.text, UI_FONT) + CHIP_PAD * 2;
      else if (it.k === 'badge') it.w = textW(it.text, BADGE_FONT) + BADGE_TEXT.length * BADGE_FS * BADGE_LS + 12;
      else it.w = textW(it.text, UI_FONT);
    });
    function totalW(list) {
      var t = 0;
      list.forEach(function (it, idx) { t += it.w + (idx ? ITEM_GAP : 0); });
      return t;
    }
    if (items.length > 1 && items[items.length - 1].k === 'cost' && totalW(items) > avail) items.pop();
    if (items.length && items[0].k === 'chip') {
      var others = 0;
      for (i = 1; i < items.length; i++) others += items[i].w + ITEM_GAP;
      var maxTxt = avail - others - CHIP_PAD * 2;
      if (maxTxt < 28) { items = [items[0]]; maxTxt = avail - CHIP_PAD * 2; }
      if (textW(items[0].text, UI_FONT) > maxTxt) items[0].text = ellipsize(items[0].text, Math.max(20, maxTxt), UI_FONT);
      items[0].w = Math.min(avail, textW(items[0].text, UI_FONT) + CHIP_PAD * 2);
    }

    /* aria-label */
    var sw = stateWord(n);
    var aria = n.name +
      (n.lvlText ? ', ' + n.lvlText : '') +
      (n.opt && !/опцион/i.test(n.lvlText) ? ', опционально' : '') +
      ', ' + sw +
      (n.pts != null ? ', ≈' + pointsLabel(n.pts) : '') +
      '. ' + (n.state === 'done' ? 'Нажми, чтобы снять отметку' : 'Нажми, чтобы отметить');

    var out = '<g class="' + cls + '" data-id="' + esc(n.id) + '" role="button" tabindex="0" aria-pressed="' +
      (n.state === 'done' ? 'true' : 'false') + '" aria-label="' + esc(aria) + '">';

    /* зона наведения/клика и рамка фокуса */
    var bx = Math.min(x - 19, lx - 8);
    var bw = (W - 6) - bx;
    var by = y - n.topExt - 5;
    var bh = n.topExt + n.botExt + 10;
    out += '<rect class="tv-focus" x="' + r1(bx) + '" y="' + r1(by) + '" width="' + r1(bw) + '" height="' + r1(bh) + '" rx="4"/>';
    out += '<rect class="tv-hit" x="' + r1(bx) + '" y="' + r1(by) + '" width="' + r1(bw) + '" height="' + r1(bh) + '" rx="4" pointer-events="all" aria-hidden="true"/>';

    if (n.state === 'done') {
      out += '<circle class="tv-halo" cx="' + r1(x) + '" cy="' + r1(y) + '" r="22" fill="url(#tv-halo-grad)" aria-hidden="true"/>';
    }

    /* маркер-ромб */
    out += '<g class="tv-marker" transform="translate(' + r1(x) + ',' + r1(y) + ')" aria-hidden="true">';
    if (n.state === 'next') out += '<circle class="tv-pulse" r="18"/><circle class="tv-ring" r="16.5"/>';
    out += '<path class="tv-diamond" d="M0,-12 L12,0 L0,12 L-12,0 Z"/>';
    out += '<text class="tv-num" y="3.9">' + (n.idx + 1) + '</text>';
    if (n.state === 'done') {
      out += '<g class="tv-check" transform="translate(9.5,-9.5)"><circle r="6.2"/>' +
        '<path d="M-2.7,0.2 L-0.8,2.3 L2.8,-2.4"/></g>';
    }
    out += '</g>';

    /* название (1–2 строки) */
    var firstBase = y - (n.lines.length > 1 ? 15 : 2);
    out += '<text class="tv-name" x="' + r1(lx) + '" y="' + r1(firstBase) + '" aria-hidden="true">';
    for (i = 0; i < n.lines.length; i++) {
      out += '<tspan x="' + r1(lx) + '"' + (i ? ' dy="13"' : '') + '>' + esc(n.lines[i]) + '</tspan>';
    }
    out += '</text>';

    /* строка 2 */
    var cur = lx, cTop = y + CHIP_TOP;
    items.forEach(function (it, idx) {
      if (idx) cur += ITEM_GAP;
      if (it.k === 'chip') {
        out += '<rect class="tv-chip" x="' + r1(cur) + '" y="' + r1(cTop) + '" width="' + r1(it.w) + '" height="' + CHIP_H + '" rx="2"/>';
        out += '<text class="tv-chip-t" x="' + r1(cur + CHIP_PAD) + '" y="' + r1(cTop + 13.2) + '" aria-hidden="true">' + esc(it.text) + '</text>';
      } else if (it.k === 'badge') {
        out += '<rect class="tv-badge" x="' + r1(cur) + '" y="' + r1(cTop) + '" width="' + r1(it.w) + '" height="' + CHIP_H + '" rx="2"/>';
        out += '<text class="tv-badge-t" x="' + r1(cur + it.w / 2) + '" y="' + r1(cTop + 12.8) + '" text-anchor="middle" aria-hidden="true">' + esc(it.text) + '</text>';
      } else {
        out += '<text class="tv-cost-in" x="' + r1(cur) + '" y="' + r1(cTop + 13.2) + '" aria-hidden="true">' + esc(it.text) + '</text>';
      }
      cur += it.w;
    });

    out += '</g>';
    return out;
  }

  /* ---------- поповер ---------- */
  function findNodeData(id) {
    for (var i = 0; i < lastNodes.length; i++) if (lastNodes[i].id === id) return lastNodes[i];
    return null;
  }
  function nodeById(id) {
    var list = stageEl.querySelectorAll('.tv-node');
    for (var i = 0; i < list.length; i++) if (list[i].getAttribute('data-id') === id) return list[i];
    return null;
  }
  function placeTip(g) {
    var anchor = g.querySelector('.tv-diamond') || g;
    var r = anchor.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    var vh = window.innerHeight || document.documentElement.clientHeight || 768;
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var gap = 14, m = 8;
    var left, top;
    if (r.left - gap - tw >= m) {
      /* слева от ромба — не перекрывает подписи схемы */
      left = r.left - gap - tw;
      top = r.top + r.height / 2 - th / 2;
    } else if (r.right + gap + tw <= vw - m) {
      left = r.right + gap;
      top = r.top + r.height / 2 - th / 2;
    } else {
      /* на узком экране — под узлом (или над ним), по центру в пределах окна */
      left = Math.max(m, Math.min(vw - tw - m, r.left + r.width / 2 - tw / 2));
      top = r.bottom + 10;
      if (top + th > vh - m) top = r.top - th - 10;
    }
    if (top < m) top = m;
    if (top + th > vh - m) top = Math.max(m, vh - th - m);
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
  }
  function showTipFor(id) {
    if (panel.hidden || !id) { hideTip(); return; }
    var n = findNodeData(id);
    var g = nodeById(id);
    if (!n || !g) { hideTip(); return; }
    var sc = n.state === 'done' ? 'done' : (n.state === 'next' ? 'next' : (n.opt ? 'opt' : 'future'));
    var whenBits = '';
    if (n.lvlText) whenBits += '<span class="tv-tip-lvl">' + esc(n.lvlText) + '</span>';
    if (n.when) whenBits += esc(n.when);
    var html =
      '<div class="tv-tip-head"><span class="tv-tip-name">' + esc(n.name) + '</span>' +
        '<span class="tv-tip-state tv-tip-state--' + sc + '">' + esc(stateWord(n)) + '</span></div>' +
      (whenBits ? '<div class="tv-tip-when">' + whenBits + '</div>' : '') +
      (n.note ? '<p class="tv-tip-note">' + esc(n.note) + '</p>' : '') +
      '<div class="tv-tip-foot">' +
        (n.pts != null ? '<span class="tv-tip-pts">≈' + esc(pointsLabel(n.pts)) + '</span>' : '') +
        '<span class="tv-tip-do">' + (n.state === 'done' ? 'Нажми, чтобы снять отметку' : 'Нажми, чтобы отметить') + '</span>' +
      '</div>';
    tip.innerHTML = html;
    tip.hidden = false;
    tipId = id;
    tipVisible = true;
    placeTip(g);
    tip.classList.add('show');
  }
  function hideTip() {
    tipVisible = false;
    tipId = '';
    tip.classList.remove('show');
    tip.hidden = true;
    if (tip.innerHTML) tip.innerHTML = '';
  }

  /* ---------- основная перерисовка ---------- */
  function draw() {
    var data = app.getData() || {};
    var tree = Array.isArray(data.TREE) ? data.TREE : [];
    if (!tree.length) {
      panel.hidden = true;
      lastNodes = [];
      lastBuildId = null;
      stageEl.innerHTML = '';
      avoidEl.hidden = true;
      avoidEl.innerHTML = '';
      hideTip();
      pendingFocusId = '';
      return;
    }

    var st = app.getState() || {};
    var doneMap = st.done || {};
    var buildId = data.id == null ? '' : String(data.id);

    /* сохранить фокус и открытый поповер между перерисовками */
    var focusId = pendingFocusId || '';
    pendingFocusId = '';
    var ae = document.activeElement;
    if (!focusId && ae && ae.closest && panel.contains(ae)) {
      var fg = ae.closest('.tv-node');
      if (fg) focusId = fg.getAttribute('data-id') || '';
    }
    var keepTipId = (tipVisible && lastBuildId === buildId) ? tipId : '';
    hideTip();

    var nodes = tree.map(function (raw, idx) {
      raw = raw || {};
      var pts = (typeof raw.points === 'number' && isFinite(raw.points)) ? Math.round(raw.points) : null;
      var id = raw.id == null ? '' : String(raw.id);
      var n = {
        idx: idx,
        id: id,
        name: String(raw.name == null ? '' : raw.name),
        when: String(raw.when == null ? '' : raw.when),
        note: String(raw.note == null ? '' : raw.note),
        level: raw.level == null ? '' : raw.level,
        pts: pts
      };
      n.opt = isOptional(n);
      return n;
    });

    /* «следующий» — первый неотмеченный по порядку TREE (как в #tree) */
    var nextId = '';
    for (var i = 0; i < nodes.length; i++) {
      if (!doneMap[nodes[i].id]) { nextId = nodes[i].id; break; }
    }

    lastNodes = nodes;
    lastBuildId = buildId;

    /* заголовок */
    var meta = nodes.length + ' ' + plural(nodes.length, 'узел', 'узла', 'узлов');
    var maxPts = null;
    nodes.forEach(function (n) { if (n.pts != null && (maxPts == null || n.pts > maxPts)) maxPts = n.pts; });
    if (maxPts != null) meta += ' · ≈' + pointsLabel(maxPts);
    metaEl.textContent = meta;
    metaEl.title = 'Узлов: ' + nodes.length + (maxPts != null ? ', максимум очков по маршруту: ' + maxPts : '');

    panel.hidden = false;
    stageEl.innerHTML = buildSvg(nodes, doneMap, nextId);

    /* «Не бери» */
    var avoid = Array.isArray(data.TREE_AVOID) ? data.TREE_AVOID.filter(function (x) { return typeof x === 'string' && x.trim(); }) : [];
    if (avoid.length) {
      avoidEl.hidden = false;
      avoidEl.innerHTML = '<h3 class="kicker">Не бери</h3><ul class="tv-avoid-list">' +
        avoid.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>';
    } else {
      avoidEl.hidden = true;
      avoidEl.innerHTML = '';
    }

    /* вернуть фокус */
    if (focusId) {
      var g2 = nodeById(focusId);
      if (g2) { try { g2.focus({ preventScroll: true }); } catch (e) { try { g2.focus(); } catch (e2) {} } }
    }
    /* вернуть поповер, если он был открыт и не открылся заново через focusin */
    if (keepTipId && !tipVisible && nodeById(keepTipId)) showTipFor(keepTipId);
  }

  /* ---------- интерактив ---------- */
  function toggleNode(g) {
    var id = g.getAttribute('data-id') || '';
    if (!id || typeof app.toggleTask !== 'function') return;
    pendingFocusId = id;
    app.toggleTask(id);
  }

  panel.addEventListener('click', function (e) {
    var g = e.target && e.target.closest ? e.target.closest('.tv-node') : null;
    if (!g || !panel.contains(g)) return;
    toggleNode(g);
  });
  panel.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
    var g = e.target && e.target.closest ? e.target.closest('.tv-node') : null;
    if (!g || !panel.contains(g)) return;
    e.preventDefault();
    if (e.repeat) return;
    toggleNode(g);
  });
  panel.addEventListener('mouseover', function (e) {
    var g = e.target && e.target.closest ? e.target.closest('.tv-node') : null;
    if (!g) return;
    var id = g.getAttribute('data-id') || '';
    if (id && id !== tipId) showTipFor(id);
  });
  panel.addEventListener('mouseout', function (e) {
    var g = e.target && e.target.closest ? e.target.closest('.tv-node') : null;
    if (!g) return;
    var to = e.relatedTarget;
    if (to && g.contains(to)) return;
    hideTip();
  });
  panel.addEventListener('focusin', function (e) {
    var g = e.target && e.target.closest ? e.target.closest('.tv-node') : null;
    if (g) showTipFor(g.getAttribute('data-id') || '');
  });
  panel.addEventListener('focusout', function (e) {
    var g = e.target && e.target.closest ? e.target.closest('.tv-node') : null;
    if (!g) return;
    var to = e.relatedTarget;
    if (to && g.contains(to)) return;
    hideTip();
  });

  window.addEventListener('scroll', function () { if (tipVisible) hideTip(); }, true);
  window.addEventListener('resize', function () { if (tipVisible) hideTip(); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && tipVisible) hideTip();
  });

  app.on('render', draw);
  app.on('build', draw);

  draw();

  /* перерисовать, когда подгрузятся шрифты (чтобы переносы названий были точными) */
  try {
    if (document.fonts && document.fonts.ready && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(function () { draw(); }, function () {});
    }
  } catch (e) {}
})();
