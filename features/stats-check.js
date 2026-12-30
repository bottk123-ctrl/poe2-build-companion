/* features/stats-check.js — панель «Мои статы»: калькулятор готовности персонажа
 * для трекера «Дуэлянт — журнал прокачки» (PoE 2, 1.0).
 *
 * Монтируется в #slot-tools (appendChild) как .slot-panel. Внутри — свёрнутый
 * <details class="sc-details">: сырые резисты (до штрафов уровня), жизнь, дух и
 * атрибуты; расчёт итоговых резистов по уровню из BuildApp.getLevel(), светофор
 * по строкам, вердикт готовности и одна главная рекомендация.
 *
 * Хранение: localStorage['poe2-my-stats-v1'] = {life, fireRaw, coldRaw,
 * lightningRaw, chaosRaw, spirit, str, dex, int} (числа или null). При вводе —
 * запись с debounce 200 мс и событие window 'poe2-stats-change'. Слушает
 * 'storage' и 'poe2-stats-change' для синхронизации извне; пересчёт на
 * BuildApp.on('render') и BuildApp.on('build').
 *
 * Данные (сверено с features/tips.js и крафт-помощником проекта):
 *  - штраф к стихиям по уровню: ≤15 — 0, 16–32 — −10, 33–44 — −20,
 *    45–53 — −30, 54–59 — −40, 60–64 — −50, 65+ — −60 (poe2db, Waystones);
 *  - хаос штрафом уровня не затрагивается, цель ≥0%;
 *  - жизнь (ориентир по уровню): ≤10 — 350, 11–21 — 600, 22–32 — 850,
 *    33–44 — 1000, 45–53 — 1300, 54–59 — 1600, 60–64 — 1900, 65+ — 2000;
 *  - к 54 ур. под «Жертву Оро»: 62 Силы, 44 Ловкости; дух — 100 к концу кампании;
 *  - с 54 ур. огонь-рез — цель 75%+, лучше 80%.
 *
 * Стили встроены (id stats-check-style), внешних зависимостей нет. Никаких
 * сетевых запросов не делает. Подключается после app.js.
 */
(function () {
  'use strict';

  var doc = document;
  var STORAGE_KEY = 'poe2-my-stats-v1';
  var EVT_NAME = 'poe2-stats-change';
  var PANEL_ID = 'stats-check';
  var STYLE_ID = 'stats-check-style';

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  var KEYS = ['life', 'fireRaw', 'coldRaw', 'lightningRaw', 'chaosRaw', 'spirit', 'str', 'dex', 'int'];
  var KEY_NAMES = {
    fireRaw: 'Огонь', coldRaw: 'Холод', lightningRaw: 'Молния', chaosRaw: 'Хаос',
    life: 'Жизнь', str: 'Сила', dex: 'Ловкость', spirit: 'Дух', int: 'Интеллект'
  };

  /* ======================= ПОЛЯ ВВОДА ======================= */
  var FIELDS = [
    { key: 'life', label: 'Жизнь', unit: '', small: '', ph: '800', min: 0, allowNeg: false },
    { key: 'fireRaw', label: 'Огонь', unit: '%', small: '', ph: '50', min: 0, allowNeg: false },
    { key: 'coldRaw', label: 'Холод', unit: '%', small: '', ph: '30', min: 0, allowNeg: false },
    { key: 'lightningRaw', label: 'Молния', unit: '%', small: '', ph: '60', min: 0, allowNeg: false },
    { key: 'chaosRaw', label: 'Хаос', unit: '%', small: 'без штрафа', ph: '0', min: -100, allowNeg: true },
    { key: 'spirit', label: 'Дух', unit: '', small: 'ориентир 100', ph: '60', min: 0, allowNeg: false },
    { key: 'str', label: 'Сила', unit: '', small: 'к 54: 62', ph: '62', min: 0, allowNeg: false },
    { key: 'dex', label: 'Ловкость', unit: '', small: 'к 54: 44', ph: '44', min: 0, allowNeg: false },
    { key: 'int', label: 'Интеллект', unit: '', small: 'без оценки', ph: '20', min: 0, allowNeg: false }
  ];

  /* ======================= ТАБЛИЦА ШТРАФОВ ======================= */
  var PEN_ROWS = [
    { label: '≤15', val: '0%', max: 15, pen: 0 },
    { label: '16–32', val: '−10%', max: 32, pen: -10 },
    { label: '33–44', val: '−20%', max: 44, pen: -20 },
    { label: '45–53', val: '−30%', max: 53, pen: -30 },
    { label: '54–59', val: '−40%', max: 59, pen: -40 },
    { label: '60–64', val: '−50%', max: 64, pen: -50 },
    { label: '65+', val: '−60%', max: Infinity, pen: -60 }
  ];
  var THRESHOLDS = [16, 33, 45, 54, 60, 65];

  function penIndex(lvl) {
    for (var i = 0; i < PEN_ROWS.length; i++) {
      if (lvl <= PEN_ROWS[i].max) return i;
    }
    return PEN_ROWS.length - 1;
  }
  function penaltyOf(lvl) { return PEN_ROWS[penIndex(lvl)].pen; }
  function nextThreshold(lvl) {
    for (var i = 0; i < THRESHOLDS.length; i++) {
      if (lvl < THRESHOLDS[i]) return THRESHOLDS[i];
    }
    return null;
  }
  function lifeGoalOf(lvl) {
    if (lvl <= 10) return 350;
    if (lvl <= 21) return 600;
    if (lvl <= 32) return 850;
    if (lvl <= 44) return 1000;
    if (lvl <= 53) return 1300;
    if (lvl <= 59) return 1600;
    if (lvl <= 64) return 1900;
    return 2000;
  }
  function fireGoalOf(lvl) { return lvl >= 54 ? 80 : 75; }

  /* ======================= ФОРМАТИРОВАНИЕ ======================= */
  function fmt(n) {
    if (n == null || !isFinite(n)) return '';
    var r = Math.round(n * 10) / 10;
    return String(r);
  }
  function numPct(n) { return (n < 0 ? '−' : '') + fmt(Math.abs(n)) + '%'; }
  function signed(n) {
    var r = Math.round(n * 10) / 10;
    if (r === 0) return '0';
    return (r > 0 ? '+' : '−') + fmt(Math.abs(r));
  }
  function penStr(p) { return p === 0 ? '0%' : '−' + Math.abs(p) + '%'; }
  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  /* ======================= СОСТОЯНИЕ ======================= */
  function emptyState() {
    var o = {};
    KEYS.forEach(function (k) { o[k] = null; });
    return o;
  }
  function normState(obj) {
    var out = {};
    KEYS.forEach(function (k) {
      var v = obj && typeof obj === 'object' ? obj[k] : null;
      if (typeof v === 'number' && isFinite(v)) out[k] = Math.round(v * 100) / 100;
      else if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) out[k] = Math.round(Number(v) * 100) / 100;
      else out[k] = null;
    });
    return out;
  }
  function sameState(a, b) {
    if (!a || !b) return false;
    for (var i = 0; i < KEYS.length; i++) {
      if (a[KEYS[i]] !== b[KEYS[i]]) return false;
    }
    return true;
  }
  function cloneState(st) {
    var o = {};
    KEYS.forEach(function (k) { o[k] = st[k]; });
    return o;
  }
  function parseInput(val, allowNeg) {
    var s = String(val == null ? '' : val).trim().replace(',', '.');
    if (!s) return null;
    var n = Number(s);
    if (!isFinite(n)) return null;
    if (!allowNeg && n < 0) n = 0;
    if (n < -999999) n = -999999;
    if (n > 999999) n = 999999;
    return Math.round(n * 100) / 100;
  }
  function readStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
      return normState(obj);
    } catch (e) { return null; }
  }

  function level() {
    try {
      if (window.BuildApp && typeof window.BuildApp.getLevel === 'function') {
        var lv = Number(window.BuildApp.getLevel());
        if (isFinite(lv) && lv >= 1) return Math.min(100, Math.round(lv));
      }
    } catch (e) {}
    return 1;
  }

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.sc-panel{position:relative;overflow:hidden}',
    '.sc-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent)}',
    '.sc-panel .sec-head{margin-bottom:4px}',
    '.sc-panel .sec-head .meta{white-space:normal}',

    /* summary / details */
    '.sc-details{border-top:1px solid var(--line);margin-top:2px}',
    '.sc-details > summary{display:flex;align-items:center;flex-wrap:nowrap;gap:6px 10px;padding:11px 2px 10px 0;cursor:pointer;list-style:none;outline:none;border-radius:2px;color:var(--ink);user-select:none}',
    '.sc-details > summary::-webkit-details-marker{display:none}',
    '.sc-details > summary::marker{content:""}',
    '.sc-details > summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.sc-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.sc-details > summary::after{content:"";flex:none;width:8px;height:8px;margin:0 5px 0 3px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.sc-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.sc-details > summary:hover .sc-sum-title{color:#f0c987}',
    '.sc-details > summary:hover::after{border-color:var(--ember)}',
    '.sc-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.sc-sum-title{flex:0 1 auto;min-width:0;font:400 16px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:break-word}',

    /* status chip */
    '.sc-chip{display:inline-flex;align-items:center;gap:6px;flex:none;margin-left:auto;padding:3px 9px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--mute);font:600 11.5px/1.4 var(--f-body);letter-spacing:.02em;white-space:nowrap}',
    '.sc-chip::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;background:currentColor}',
    '.sc-chip[data-state="ok"]{color:var(--ok);border-color:rgba(143,191,106,.45);background:rgba(143,191,106,.08)}',
    '.sc-chip[data-state="bad"]{color:#e7a38f;border-color:rgba(192,71,58,.55);background:rgba(192,71,58,.1)}',
    '.sc-chip[data-state="empty"]{color:var(--mute)}',

    /* body */
    '.sc-body{padding:2px 0 4px}',
    '.sc-hint{margin:0 0 12px;color:var(--ink-dim);font-size:13px;line-height:1.52;max-width:88ch}',

    /* fields */
    '.sc-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px 10px;margin:0 0 12px}',
    '.sc-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
    '.sc-field label{display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:12px;line-height:1.3;color:var(--ink-dim);font-weight:500}',
    '.sc-field label small{font-size:10.5px;color:var(--mute);font-weight:400;white-space:nowrap}',
    '.sc-input-wrap{position:relative;display:flex;align-items:center;min-width:0}',
    '.sc-field input{width:100%;min-width:0;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line-2);border-radius:2px;background:#100c09;color:var(--ink);font:500 15px/1.3 var(--f-body);font-variant-numeric:tabular-nums;caret-color:var(--ember);appearance:textfield;-moz-appearance:textfield}',
    '.sc-field input.has-unit{padding-right:24px}',
    '.sc-field input::-webkit-outer-spin-button,.sc-field input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.sc-field input::placeholder{color:var(--mute);opacity:.55}',
    '.sc-field input:hover{border-color:#5c4937}',
    '.sc-field input:focus{outline:none;border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.18)}',
    '.sc-unit{position:absolute;right:9px;font-size:12px;line-height:1;color:var(--mute);pointer-events:none}',

    /* level line */
    '.sc-lvl{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;margin:0 0 10px;padding:8px 11px;border:1px solid var(--line);border-left:2px solid var(--brass);border-radius:2px;background:#16110e;font-size:12.5px;line-height:1.45;color:var(--ink-dim)}',
    '.sc-lvl b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}',
    '.sc-lvl .sc-lvl-next{color:var(--mute)}',

    /* result rows */
    '.sc-rows{display:flex;flex-direction:column;gap:5px;margin:0 0 12px}',
    '.sc-row{display:grid;grid-template-columns:8px minmax(0,1fr) auto;align-items:start;gap:10px;padding:7px 11px 8px;border:1px solid var(--line);border-radius:2px;background:#15100d;min-width:0}',
    '.sc-dot{width:8px;height:8px;margin-top:6px;border-radius:50%;background:var(--mute);box-sizing:border-box}',
    '.sc-row--ok .sc-dot{background:var(--ok);box-shadow:0 0 8px rgba(143,191,106,.45)}',
    '.sc-row--bad{border-color:rgba(192,71,58,.42);background:linear-gradient(90deg,rgba(192,71,58,.09),rgba(192,71,58,.015) 60%,#15100d)}',
    '.sc-row--bad .sc-dot{background:var(--blood);box-shadow:0 0 8px rgba(192,71,58,.5)}',
    '.sc-row--info .sc-dot{background:var(--brass)}',
    '.sc-row--none .sc-dot{background:transparent;border:1px solid var(--line-2)}',
    '.sc-row-main{min-width:0}',
    '.sc-row-line{display:flex;flex-wrap:wrap;align-items:baseline;gap:1px 8px;min-width:0}',
    '.sc-row-name{font:600 13.5px/1.42 var(--f-body);color:var(--ink);letter-spacing:.005em}',
    '.sc-row--none .sc-row-name{color:var(--mute);font-weight:500}',
    '.sc-row-goal{font-size:11.5px;line-height:1.45;color:var(--mute)}',
    '.sc-row-calc{font-size:12.5px;line-height:1.45;color:var(--ink-dim);font-variant-numeric:tabular-nums}',
    '.sc-row-calc b{color:var(--ink);font-weight:600;font-size:13.5px}',
    '.sc-row--none .sc-row-calc{color:var(--mute)}',
    '.sc-row-next{display:block;margin-top:1px;font-size:11.5px;line-height:1.42;color:var(--mute);font-variant-numeric:tabular-nums}',
    '.sc-row-state{align-self:start;padding-top:1px;font:600 12px/1.55 var(--f-body);color:var(--mute);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.sc-row--ok .sc-row-state{color:var(--ok)}',
    '.sc-row--bad .sc-row-state{color:#e7a38f}',
    '.sc-row--info .sc-row-state{color:var(--brass)}',
    '.sc-row--none .sc-row-state{color:var(--mute);font-weight:500}',

    /* verdict */
    '.sc-verdict{position:relative;margin:0 0 10px;padding:12px 16px 13px;border:1px solid var(--line-2);border-left:3px solid var(--brass);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);min-width:0}',
    '.sc-verdict--ok{border-color:rgba(143,191,106,.4);border-left-color:var(--ok);background:radial-gradient(120% 130% at 100% 0%,rgba(143,191,106,.13),transparent 55%),linear-gradient(180deg,#17170f,#15100d)}',
    '.sc-verdict--bad{border-color:rgba(192,71,58,.45);border-left-color:var(--blood);background:radial-gradient(120% 130% at 100% 0%,rgba(192,71,58,.14),transparent 55%),linear-gradient(180deg,#1b1210,#15100d)}',
    '.sc-verdict--empty{border-left-color:var(--brass)}',
    '.sc-verdict-label{margin:0 0 3px;font:600 11px/1.3 var(--f-body);letter-spacing:.06em;text-transform:uppercase;color:var(--brass)}',
    '.sc-verdict--ok .sc-verdict-label{color:var(--ok)}',
    '.sc-verdict--bad .sc-verdict-label{color:#e7a38f}',
    '.sc-verdict-text{margin:0;font:400 clamp(20px,2.3vw,27px)/1.24 var(--f-display);color:var(--ink);overflow-wrap:anywhere;letter-spacing:.005em}',
    '.sc-verdict--ok .sc-verdict-text{text-shadow:0 0 22px rgba(143,191,106,.22)}',
    '.sc-verdict--bad .sc-verdict-text{text-shadow:0 0 22px rgba(192,71,58,.2)}',
    '.sc-verdict-sub{margin:6px 0 0;font-size:12.5px;line-height:1.5;color:var(--ink-dim);max-width:84ch}',
    '.sc-verdict-sub:empty{display:none}',

    /* recommendation */
    '.sc-rec{position:relative;margin:0 0 12px;padding:9px 12px 9px 34px;border:1px solid var(--line);border-left:2px solid var(--ember);border-radius:2px;background:rgba(255,138,61,.055);font-size:13.5px;line-height:1.5;color:var(--ink-dim);min-width:0}',
    '.sc-rec::before{content:"!";position:absolute;left:11px;top:10px;width:16px;height:16px;border-radius:50%;background:var(--ember);color:#1a0f08;font:700 11px/16px var(--f-body);text-align:center}',

    /* penalty table */
    '.sc-pen-label{margin:2px 0 6px;font:600 11px/1.3 var(--f-body);letter-spacing:.055em;text-transform:uppercase;color:var(--brass)}',
    '.sc-pen{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:0 0 12px}',
    '.sc-pen-cell{display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 4px 6px;border:1px solid var(--line);border-radius:2px;background:#14100d;min-width:0}',
    '.sc-pen-lvl{font-size:11px;line-height:1.35;color:var(--mute);white-space:nowrap}',
    '.sc-pen-val{font:600 13px/1.3 var(--f-body);color:var(--ink-dim);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.sc-pen-cell.is-cur{border-color:rgba(255,138,61,.6);background:linear-gradient(180deg,rgba(255,138,61,.14),rgba(255,138,61,.03));box-shadow:inset 0 0 0 1px rgba(255,138,61,.08)}',
    '.sc-pen-cell.is-cur .sc-pen-lvl{color:var(--brass)}',
    '.sc-pen-cell.is-cur .sc-pen-val{color:var(--ember)}',

    /* footer */
    '.sc-foot{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;margin:2px 0 0}',
    '.sc-reset{background:none;border:1px solid var(--line-2);color:var(--ink-dim);padding:5px 11px;font:500 12.5px/1.3 var(--f-body);cursor:pointer;border-radius:2px;transition:border-color .15s ease,color .15s ease}',
    '.sc-reset:hover{border-color:var(--ember);color:var(--ember)}',
    '.sc-reset:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.sc-foot-note{font-size:11.5px;line-height:1.4;color:var(--mute)}',

    /* responsive */
    '@media (max-width:900px){.sc-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:640px){.sc-fields{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sc-pen{grid-template-columns:repeat(4,minmax(0,1fr))}.sc-row{gap:8px;padding:7px 9px 8px}}',
    '@media (max-width:420px){.sc-sum-title{font-size:14px}.sc-chip{padding:2px 7px;font-size:11px;gap:5px}.sc-row-state{white-space:normal}.sc-verdict-text{font-size:20px}.sc-verdict{padding:11px 12px 12px}}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  function fieldHtml(f) {
    return '<div class="sc-field">' +
      '<label for="sc-' + f.key + '">' + f.label + (f.small ? '<small>' + f.small + '</small>' : '') + '</label>' +
      '<div class="sc-input-wrap">' +
        '<input type="number" id="sc-' + f.key + '" data-sc-key="' + f.key + '" inputmode="numeric" step="1" min="' + f.min + '" placeholder="' + f.ph + '" autocomplete="off" spellcheck="false"' + (f.unit ? ' class="has-unit"' : '') + '>' +
        (f.unit ? '<span class="sc-unit" aria-hidden="true">' + f.unit + '</span>' : '') +
      '</div>' +
    '</div>';
  }

  function penCellsHtml() {
    return PEN_ROWS.map(function (r) {
      return '<div class="sc-pen-cell" data-sc-pen><span class="sc-pen-lvl">' + r.label + '</span><span class="sc-pen-val">' + r.val + '</span></div>';
    }).join('');
  }

  function panelHtml() {
    return '<section class="slot-panel sc-panel" id="' + PANEL_ID + '" aria-labelledby="sc-title">' +
      '<div class="sec-head"><h2 id="sc-title">Мои статы</h2><span class="meta">резисты и готовность · PoE 2</span></div>' +
      '<details class="sc-details" id="sc-details">' +
        '<summary>' +
          '<span class="sc-sum-title">Мои статы — готовность</span>' +
          '<span class="sc-chip" id="sc-chip" data-state="empty" aria-live="polite">не заполнено</span>' +
        '</summary>' +
        '<div class="sc-body">' +
          '<p class="sc-hint">Резисты вводи со шмоток/дерева — без штрафа уровня. В листе персонажа видно уже итоговое значение: прибавь к нему штраф своего уровня (таблица ниже).</p>' +
          '<div class="sc-fields">' + FIELDS.map(fieldHtml).join('') + '</div>' +
          '<div class="sc-lvl" id="sc-lvl"></div>' +
          '<div class="sc-rows" id="sc-rows"></div>' +
          '<div class="sc-verdict sc-verdict--empty" id="sc-verdict" aria-live="polite">' +
            '<p class="sc-verdict-label">Вердикт</p>' +
            '<p class="sc-verdict-text" id="sc-vtext">Заполни статы</p>' +
            '<p class="sc-verdict-sub" id="sc-vsub"></p>' +
          '</div>' +
          '<p class="sc-rec" id="sc-rec" aria-live="polite"></p>' +
          '<p class="sc-pen-label">Штраф к стихиям по уровню</p>' +
          '<div class="sc-pen" role="table" aria-label="Штраф к стихиям огня, холода и молнии по уровню персонажа">' + penCellsHtml() + '</div>' +
          '<div class="sc-foot">' +
            '<button type="button" class="sc-reset" id="sc-reset">Сбросить</button>' +
            '<span class="sc-foot-note">Хранится в этом браузере · синхронизируется с «Перед боссом»</span>' +
          '</div>' +
        '</div>' +
      '</details>' +
    '</section>';
  }

  /* ======================= РАСЧЁТ И ОТРИСОВКА ======================= */
  var state = emptyState();
  var els = null;

  function critKeys(lvl) {
    return ['fireRaw', 'coldRaw', 'lightningRaw', 'chaosRaw', 'life'].concat(lvl >= 54 ? ['str', 'dex'] : []);
  }

  function rowHtml(r) {
    return '<div class="sc-row sc-row--' + r.status + '">' +
      '<span class="sc-dot" aria-hidden="true"></span>' +
      '<div class="sc-row-main">' +
        '<div class="sc-row-line">' +
          '<span class="sc-row-name">' + r.name + '</span>' +
          (r.goal ? '<span class="sc-row-goal">' + r.goal + '</span>' : '') +
          (r.calc ? '<span class="sc-row-calc">' + r.calc + '</span>' : '') +
        '</div>' +
        (r.next ? '<span class="sc-row-next">' + r.next + '</span>' : '') +
      '</div>' +
      '<span class="sc-row-state">' + r.state + '</span>' +
    '</div>';
  }

  function render() {
    if (!els) return;
    var lvl = level();
    var pen = penaltyOf(lvl);
    var nextLvl = nextThreshold(lvl);
    var st = state;
    var rows = [];
    var deficits = [];
    var anyFilled = false;
    KEYS.forEach(function (k) { if (st[k] != null) anyFilled = true; });

    function add(r) {
      rows.push(rowHtml(r));
      if (r.def > 0 && r.critical) deficits.push({ key: r.key, name: r.name, def: r.def });
    }

    /* --- стихийные резисты --- */
    [
      { key: 'fireRaw', kind: 'fire', name: 'Огонь' },
      { key: 'coldRaw', kind: 'cold', name: 'Холод' },
      { key: 'lightningRaw', kind: 'lightning', name: 'Молния' }
    ].forEach(function (el) {
      var raw = st[el.key];
      var isFire = el.kind === 'fire';
      var goalShort = isFire ? fireGoalOf(lvl) : 75;
      var goalText = isFire && lvl >= 54 ? 'цель 75%+ (лучше 80%)' : 'цель 75%';
      if (raw == null) {
        add({ key: el.key, name: el.name, status: 'none', goal: goalText + ' · штраф ' + penStr(pen), calc: '', state: 'нет данных', next: '' });
        return;
      }
      var total = raw + pen;
      var def = Math.max(0, goalShort - total);
      var status = def > 0 ? 'bad' : 'ok';
      var stateText = def > 0 ? 'недобор ' + fmt(def) + '%' : (total > goalShort ? 'запас +' + fmt(total - goalShort) + '%' : 'ок');
      var nextHtml = '';
      if (nextLvl != null) {
        var nPen = penaltyOf(nextLvl);
        var nTotal = raw + nPen;
        var nGoal = isFire ? fireGoalOf(nextLvl) : 75;
        var nDef = Math.max(0, nGoal - nTotal);
        nextHtml = 'на следующем пороге (' + nextLvl + ' ур.): итог ' + numPct(nTotal) + ' → недобор ' + fmt(nDef) + '%';
      }
      add({
        key: el.key, name: el.name, status: status,
        goal: goalText + ' · штраф ' + penStr(pen),
        calc: fmt(raw) + ' − ' + Math.abs(pen) + ' = <b>' + numPct(total) + '</b>',
        state: stateText, next: nextHtml, def: def, critical: true
      });
    });

    /* --- хаос --- */
    (function () {
      var raw = st.chaosRaw;
      if (raw == null) {
        add({ key: 'chaosRaw', name: 'Хаос', status: 'none', goal: 'цель ≥0% · без штрафа уровня', calc: '', state: 'нет данных', next: '' });
        return;
      }
      var def = Math.max(0, -raw);
      add({
        key: 'chaosRaw', name: 'Хаос', status: def > 0 ? 'bad' : 'ok',
        goal: 'цель ≥0% · без штрафа уровня',
        calc: '<b>' + numPct(raw) + '</b>',
        state: def > 0 ? 'недобор ' + fmt(def) + '%' : (raw > 0 ? 'запас +' + fmt(raw) + '%' : 'ок'),
        next: '', def: def, critical: true
      });
    })();

    /* --- жизнь --- */
    (function () {
      var goal = lifeGoalOf(lvl);
      var raw = st.life;
      if (raw == null) {
        add({ key: 'life', name: 'Жизнь', status: 'none', goal: 'ориентир ' + goal + ' (' + lvl + ' ур.)', calc: '', state: 'нет данных', next: '' });
        return;
      }
      var def = Math.max(0, goal - raw);
      add({
        key: 'life', name: 'Жизнь', status: def > 0 ? 'bad' : 'ok',
        goal: 'ориентир ' + goal + ' для ' + lvl + ' ур.',
        calc: '<b>' + fmt(raw) + '</b>',
        state: def > 0 ? 'недобор ' + fmt(def) : (raw > goal ? 'запас +' + fmt(raw - goal) : 'ок'),
        next: '', def: def, critical: true
      });
    })();

    /* --- сила и ловкость (к 54) --- */
    [
      { key: 'str', name: 'Сила', goal: 62 },
      { key: 'dex', name: 'Ловкость', goal: 44 }
    ].forEach(function (a) {
      var raw = st[a.key];
      var infoOnly = lvl < 54;
      var goalText = 'к 54 ур.: ' + a.goal + (infoOnly ? ' · инфо' : ' · требование');
      if (raw == null) {
        add({ key: a.key, name: a.name, status: 'none', goal: goalText, calc: '', state: 'нет данных', next: '' });
        return;
      }
      var diff = raw - a.goal;
      var status, stateText;
      if (diff < 0) {
        stateText = 'не хватает ' + fmt(-diff);
        status = infoOnly ? 'info' : 'bad';
      } else {
        stateText = diff > 0 ? 'запас +' + fmt(diff) : 'ок';
        status = 'ok';
      }
      add({
        key: a.key, name: a.name, status: status, goal: goalText,
        calc: '<b>' + fmt(raw) + '</b>', state: stateText, next: '',
        def: diff < 0 ? -diff : 0, critical: !infoOnly
      });
    });

    /* --- дух (инфо) --- */
    (function () {
      var raw = st.spirit;
      if (raw == null) {
        add({ key: 'spirit', name: 'Дух', status: 'none', goal: 'ориентир 100 к концу кампании · инфо', calc: '', state: 'нет данных', next: '' });
        return;
      }
      var diff = raw - 100;
      var stateText = diff > 0 ? 'запас +' + fmt(diff) : (diff === 0 ? 'ок' : 'не хватает ' + fmt(-diff));
      add({
        key: 'spirit', name: 'Дух', status: diff >= 0 ? 'ok' : 'info',
        goal: 'ориентир 100 к концу кампании · инфо',
        calc: '<b>' + fmt(raw) + '</b>', state: stateText, next: '', critical: false
      });
    })();

    /* --- интеллект (справочно) --- */
    (function () {
      var raw = st.int;
      if (raw == null) {
        add({ key: 'int', name: 'Интеллект', status: 'none', goal: 'справочно, без оценки', calc: '', state: 'нет данных', next: '' });
        return;
      }
      add({ key: 'int', name: 'Интеллект', status: 'info', goal: 'справочно, без оценки', calc: '<b>' + fmt(raw) + '</b>', state: 'справочно', next: '', critical: false });
    })();

    /* --- заполненность критичных полей --- */
    var crit = critKeys(lvl);
    var missing = crit.filter(function (k) { return st[k] == null; });
    var allCritFilled = missing.length === 0;

    /* --- чип в summary --- */
    var chipState, chipText;
    if (deficits.length > 0) {
      chipState = 'bad';
      chipText = 'недобор ' + deficits.length;
    } else if (allCritFilled) {
      chipState = 'ok';
      chipText = 'ок';
    } else {
      chipState = 'empty';
      chipText = 'не заполнено';
    }
    els.chip.setAttribute('data-state', chipState);
    els.chip.textContent = chipText;

    /* --- строка уровня --- */
    var nextTxt = nextLvl != null
      ? 'следующий порог: ' + nextLvl + ' ур. (' + penStr(penaltyOf(nextLvl)) + ')'
      : 'дальше штраф не растёт (максимум −60%)';
    els.lvl.innerHTML = '<span>Уровень <b>' + lvl + '</b></span>' +
      '<span>штраф к стихиям <b>' + penStr(pen) + '</b></span>' +
      '<span class="sc-lvl-next">' + nextTxt + '</span>';

    /* --- строки --- */
    els.rows.innerHTML = rows.join('');

    /* --- подсветка текущей ступени штрафа --- */
    var curIdx = penIndex(lvl);
    for (var i = 0; i < els.penCells.length; i++) {
      els.penCells[i].classList.toggle('is-cur', i === curIdx);
    }

    /* --- вердикт --- */
    var verdictState, verdictText, verdictSub;
    if (deficits.length > 0) {
      verdictState = 'bad';
      verdictText = 'Недобор: ' + deficits.map(function (d) {
        var isPct = d.key === 'fireRaw' || d.key === 'coldRaw' || d.key === 'lightningRaw' || d.key === 'chaosRaw';
        return d.name + ' −' + fmt(d.def) + (isPct ? '%' : '');
      }).join(', ');
      verdictSub = 'Для ' + lvl + ' ур.: штраф к стихиям ' + penStr(pen) + ', ориентир жизни ' + lifeGoalOf(lvl) + '. Закрой красные строки — и можно двигаться дальше.';
    } else if (allCritFilled) {
      verdictState = 'ok';
      verdictText = 'Готов к этапу';
      verdictSub = 'Для ' + lvl + ' ур.: резисты и жизнь в норме.' +
        (nextLvl != null
          ? ' Следующий порог — ' + nextLvl + ' ур. (' + penStr(penaltyOf(nextLvl)) + '): резисты просядут ещё на ' + Math.abs(penaltyOf(nextLvl) - pen) + '%.'
          : ' Держи огонь 80%+ и жизнь 2000+ в эндгейме.');
    } else {
      verdictState = 'empty';
      verdictText = 'Заполни статы';
      if (!anyFilled) {
        verdictSub = 'Впиши цифры из листа персонажа — посчитаю итоговые резисты, недобор и готовность к ' + lvl + ' ур.';
      } else {
        verdictSub = 'Осталось заполнить: ' + missing.map(function (k) { return KEY_NAMES[k]; }).join(', ') + '.';
      }
    }
    els.verdict.className = 'sc-verdict sc-verdict--' + verdictState;
    els.vtext.textContent = verdictText;
    els.vsub.textContent = verdictSub;

    /* --- главная рекомендация --- */
    els.rec.textContent = buildRecommendation(lvl, deficits, allCritFilled, anyFilled, missing, nextLvl, pen);
  }

  function buildRecommendation(lvl, deficits, allCritFilled, anyFilled, missing, nextLvl, pen) {
    var st = state;
    if (deficits.length > 0) {
      var d = deficits[0];
      if (d.key === 'fireRaw' || d.key === 'coldRaw' || d.key === 'lightningRaw') {
        var meta = {
          fireRaw: { name: 'огонь', rune: 'пустыни', ring: 'с огнём' },
          coldRaw: { name: 'холод', rune: 'ледника', ring: 'с холодом' },
          lightningRaw: { name: 'молния', rune: 'шторма', ring: 'с молнией' }
        }[d.key];
        var goal = d.key === 'fireRaw' ? fireGoalOf(lvl) : 75;
        var n = Math.max(1, Math.ceil(d.def / 14));
        return 'Добери ' + meta.name + '-рез: не хватает ' + fmt(d.def) + '% до ' + goal + '% — это ~' + n + ' ' +
          plural(n, 'руна', 'руны', 'рун') + ' ' + meta.rune + ' или кольцо ' + meta.ring + '.';
      }
      if (d.key === 'chaosRaw') {
        return 'Добери хаос-рез: не хватает ' + fmt(d.def) + '% до 0% — кольцо или амулет с хаосом, узлы дерева.';
      }
      if (d.key === 'life') {
        var nl = Math.max(1, Math.ceil(d.def / 60));
        return 'Добери жизнь: не хватает ' + fmt(d.def) + ' до ориентира ' + lifeGoalOf(lvl) + ' — это ~' + nl + ' ' +
          plural(nl, 'руна', 'руны', 'рун') + ' тела (+60) или вещь с +жизнью.';
      }
      if (d.key === 'str') {
        return 'Добери Силу: не хватает ' + fmt(d.def) + ' до 62 для «Жертвы Оро» — амулет или кольцо с Силой, узлы дерева.';
      }
      if (d.key === 'dex') {
        return 'Добери Ловкость: не хватает ' + fmt(d.def) + ' до 44 для «Жертвы Оро» — амулет или кольцо с Ловкостью, узлы дерева.';
      }
    }
    if (allCritFilled) {
      if (st.spirit != null && st.spirit < 100) {
        return 'Резисты и жизнь в порядке. Добери дух до 100 к концу кампании: сейчас ' + fmt(st.spirit) + ', не хватает ' + fmt(100 - st.spirit) + '.';
      }
      if (nextLvl != null) {
        return 'Резисты и жизнь в порядке для ' + lvl + ' ур. Следующий порог — ' + nextLvl + ' ур.: штраф к стихиям станет ' +
          penStr(penaltyOf(nextLvl)) + ', резисты просядут ещё на ' + Math.abs(penaltyOf(nextLvl) - pen) + '%.';
      }
      return 'Резисты и жизнь в порядке. В эндгейме держи огонь 80%+ и жизнь 2000+.';
    }
    if (!anyFilled) {
      return 'Впиши сырые резисты, жизнь и атрибуты из листа персонажа — калькулятор покажет, чего не хватает к ' + lvl + ' ур.';
    }
    return 'Заполни оставшиеся поля: ' + missing.map(function (k) { return KEY_NAMES[k]; }).join(', ') + ' — тогда посчитаю готовность полностью.';
  }

  /* ======================= СОХРАНЕНИЕ ======================= */
  var saveTimer = null;

  function dispatchChange() {
    var detail = cloneState(state);
    try {
      window.dispatchEvent(new CustomEvent(EVT_NAME, { detail: detail }));
    } catch (e) {
      try {
        var ev = doc.createEvent('CustomEvent');
        ev.initCustomEvent(EVT_NAME, false, false, detail);
        window.dispatchEvent(ev);
      } catch (e2) {}
    }
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    dispatchChange();
  }
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      persist();
    }, 200);
  }
  function syncInputs() {
    FIELDS.forEach(function (f) {
      var el = els.inputs[f.key];
      var v = state[f.key];
      var s = v == null ? '' : String(v);
      if (el.value !== s) el.value = s;
    });
  }
  function applyExternal(next) {
    if (!next) return;
    if (sameState(next, state)) return;
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    state = normState(next);
    syncInputs();
    render();
  }
  function onStorage(e) {
    if (!e) return;
    if (e.storageArea && e.storageArea !== window.localStorage) return;
    if (e.key != null && e.key !== STORAGE_KEY) return;
    var next = null;
    if (e.key === STORAGE_KEY) {
      if (e.newValue == null) {
        next = emptyState();
      } else {
        try { next = normState(JSON.parse(e.newValue)); } catch (err) { return; }
      }
    } else {
      next = readStorage() || emptyState();
    }
    applyExternal(next);
  }
  function onStatsEvent(e) {
    var next = null;
    if (e && e.detail && typeof e.detail === 'object') next = normState(e.detail);
    if (!next) next = readStorage();
    if (next) applyExternal(next);
  }

  /* ======================= МОНТАЖ ======================= */
  function init() {
    if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;
    var slot = doc.getElementById('slot-tools');
    if (!slot) return;

    var style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(style);

    var holder = doc.createElement('div');
    holder.innerHTML = panelHtml();
    var panel = holder.firstElementChild;
    slot.appendChild(panel);

    els = {
      panel: panel,
      chip: panel.querySelector('#sc-chip'),
      lvl: panel.querySelector('#sc-lvl'),
      rows: panel.querySelector('#sc-rows'),
      verdict: panel.querySelector('#sc-verdict'),
      vtext: panel.querySelector('#sc-vtext'),
      vsub: panel.querySelector('#sc-vsub'),
      rec: panel.querySelector('#sc-rec'),
      reset: panel.querySelector('#sc-reset'),
      penCells: Array.prototype.slice.call(panel.querySelectorAll('[data-sc-pen]')),
      inputs: {}
    };
    FIELDS.forEach(function (f) {
      var inp = panel.querySelector('#sc-' + f.key);
      els.inputs[f.key] = inp;
      inp.addEventListener('input', function () {
        var n = parseInput(inp.value, f.allowNeg);
        if (state[f.key] !== n) {
          state[f.key] = n;
          render();
          scheduleSave();
        }
      });
      inp.addEventListener('change', function () {
        var n = parseInput(inp.value, f.allowNeg);
        if (state[f.key] !== n) {
          state[f.key] = n;
          render();
          scheduleSave();
        }
        var s = state[f.key] == null ? '' : String(state[f.key]);
        if (inp.value !== s) inp.value = s;
      });
    });

    els.reset.addEventListener('click', function () {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      state = emptyState();
      syncInputs();
      render();
      persist();
    });

    /* стартовые данные из localStorage */
    var stored = readStorage();
    if (stored) state = stored;
    syncInputs();
    render();

    /* синхронизация извне */
    window.addEventListener('storage', onStorage);
    window.addEventListener(EVT_NAME, onStatsEvent);

    /* пересчёт при смене уровня / билда */
    try {
      if (window.BuildApp && typeof window.BuildApp.on === 'function') {
        window.BuildApp.on('render', render);
        window.BuildApp.on('build', render);
      }
    } catch (e) {}

    window.BuildStatsCheck = {
      panel: panel,
      refresh: render,
      getState: function () { return cloneState(state); }
    };
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
