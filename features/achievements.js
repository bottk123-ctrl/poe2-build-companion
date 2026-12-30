/* features/achievements.js — панель «Значки и достижения» для трекера «Дуэлянт — журнал прокачки».
 *
 * Что внутри:
 *   • печати этапов (по числу STAGES: все задачи этапа отмечены);
 *   • большие печати порогов из MILESTONES (уровень >= threshold и все задачи этапов с from < threshold);
 *   • локальные ачивки (проверяются по состоянию: done, level, TREE, журнал poe2-duelist-journal-v2);
 *   • праздник: тост в #slot-layer + короткие искры на canvas для НОВЫХ значков
 *     (первый запуск по билду — без праздника, просто запоминаем seen);
 *   • мягкий «колокол» на WebAudio (по умолчанию выкл, AudioContext только после жеста);
 *   • уведомление о новом уровне: document.title при скрытой вкладке + Notification API (по кнопке).
 *
 * Хранилище: localStorage «poe2-achievements-v1» =
 *   { builds: { [buildId]: { seen: [id, ...] } }, sound: false }.
 * Подключается после app.js; использует только window.BuildApp (v2), #slot-aside и #slot-layer.
 * index.html не правится — панель добавляется в #slot-aside через appendChild.
 */
(function () {
  'use strict';

  var app = window.BuildApp;
  if (!app || typeof app.getData !== 'function' || typeof app.getState !== 'function' || typeof app.on !== 'function') return;
  if (document.getElementById('ach-panel')) return; /* защита от двойной загрузки */

  var STORE_KEY = 'poe2-achievements-v1';
  var JOURNAL_KEY = 'poe2-duelist-journal-v2';
  var JOURNAL_LEGACY_KEY = 'poe2-duelist-journal-v1';
  var STYLE_ID = 'ach-style';
  var PANEL_ID = 'ach-panel';
  var TOAST_ID = 'ach-toast';
  var TOAST_MS = 3800;
  var TOAST_GAP_MS = 280;
  var TOAST_HOVER_MS = 1500;
  var MAX_TOASTS_PER_BURST = 3;
  var FX_MS = 1300;
  var WEEK_DAYS = 7;
  var VETERAN_LEVEL = 54;
  var FIRE_RES_LEVEL = 54;
  var ATLAS_IDS = ['t101', 't102', 't103', 't104', 't105', 't106'];
  var VS = '\uFE0E'; /* текстовое начертание вместо цветного эмодзи */

  /* ---------- стили (префикс ach-) ---------- */
  var CSS = [
    '.ach-panel{position:relative}',
    '.ach-panel .sec-head{margin-bottom:10px}',
    '.ach-meter{margin:0 0 2px}',
    '.ach-panel .kicker{margin:15px 0 7px}',
    '.ach-panel .kicker .cnt{color:var(--mute);font-weight:500;font-size:12px;letter-spacing:.01em}',

    /* печати этапов */
    '.ach-seals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}',
    '.ach-seal{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;min-width:0;padding:8px 4px 6px;border:1px solid var(--line);border-radius:3px;background:#15100d;cursor:default}',
    '.ach-seal-ring{position:relative;display:flex;align-items:center;justify-content:center;flex:none;width:42px;height:42px;border-radius:50%;border:1.5px solid #4a3a2b;background:radial-gradient(circle at 35% 28%,#221a14,#110d0a 72%);color:#7d6c58;font:400 16px/1 var(--f-display);font-variant-numeric:tabular-nums}',
    '.ach-seal-ring::before{content:"";position:absolute;inset:4px;border-radius:50%;border:1px dashed rgba(138,124,107,.5);pointer-events:none}',
    '.ach-seal-glyph{display:block;transform:translateY(-.5px)}',
    '.ach-seal-sub{font-size:11px;line-height:1.2;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.ach-seal.is-on{border-color:rgba(255,138,61,.38);background:linear-gradient(180deg,rgba(255,138,61,.10),rgba(255,138,61,.02))}',
    '.ach-seal.is-on .ach-seal-ring{border-color:#ffd3a4;background:radial-gradient(circle at 34% 26%,#ffe3b8 0%,#ff9c53 38%,#e06c26 72%,#b04914 100%);color:#1d0f07;text-shadow:0 1px 0 rgba(255,228,194,.35);box-shadow:0 0 16px -4px rgba(255,138,61,.62),inset 0 0 0 1px rgba(110,40,8,.35)}',
    '.ach-seal.is-on .ach-seal-ring::before{border-style:solid;border-color:rgba(64,26,6,.42)}',
    '.ach-seal.is-on .ach-seal-sub{color:var(--brass)}',
    '.ach-seal.is-on .ach-seal-sub::before{content:"\\2713\\00a0";color:var(--ember)}',

    /* большие печати порогов */
    '.ach-greats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '.ach-great{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;padding:13px 8px 10px;border:1px solid var(--line);border-radius:3px;background:radial-gradient(95% 70% at 50% 0%,rgba(217,178,106,.055),transparent 72%),#15100d;text-align:center;cursor:default}',
    '.ach-great-seal{position:relative;display:flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;margin:3px 0 9px;transform:rotate(45deg);border-radius:4px;border:1.5px solid #4a3a2b;background:linear-gradient(135deg,#1e1712,#110d0a);color:#8a7660;box-shadow:0 0 0 3px #161110,0 0 0 4px rgba(217,178,106,.25);font:400 17px/1 var(--f-display);font-variant-numeric:tabular-nums}',
    '.ach-great-glyph{display:block;transform:rotate(-45deg)}',
    '.ach-great-name{font:400 13.5px/1.25 var(--f-display);color:var(--mute);overflow-wrap:anywhere}',
    '.ach-great-status{font-size:11.5px;line-height:1.3;color:#7a6c5b;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}',
    '.ach-great.is-on{border-color:rgba(255,138,61,.42);background:radial-gradient(95% 75% at 50% 0%,rgba(255,138,61,.15),transparent 74%),#17110d}',
    '.ach-great.is-on .ach-great-seal{border-color:#ffe2ba;background:linear-gradient(135deg,#ffe4b8 0%,#ff9c53 42%,#e06c26 76%,#a8420f 100%);color:#1d0f07;text-shadow:0 1px 0 rgba(255,230,196,.4);box-shadow:0 0 0 3px #17110d,0 0 0 4px rgba(255,138,61,.62),0 0 22px -1px rgba(255,138,61,.55)}',
    '.ach-great.is-on .ach-great-name{color:#ffe7cf}',
    '.ach-great.is-on .ach-great-status{color:var(--brass)}',
    '.ach-great.is-on .ach-great-status.is-ready{color:#ffbe8c}',

    /* ачивки */
    '.ach-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:7px}',
    '.ach-tile{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;min-height:88px;padding:9px 6px 8px;border:1px solid var(--line);border-radius:3px;background:#14100d;text-align:center;cursor:default}',
    '.ach-ic{display:flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:50%;border:1.5px solid #43352a;background:radial-gradient(circle at 35% 28%,#1c1511,#100c0a 72%);color:#75654f;font:400 16px/1 "Segoe UI Symbol","Segoe UI",sans-serif;font-variant-emoji:text}',
    '.ach-tile-name{font-size:12px;line-height:1.28;color:var(--mute);overflow-wrap:anywhere}',
    '.ach-tile.is-on{border-color:rgba(255,138,61,.42);background:linear-gradient(180deg,rgba(255,138,61,.11),rgba(255,138,61,.025))}',
    '.ach-tile.is-on .ach-ic{border-color:#ffd6a8;background:linear-gradient(160deg,#ffe0b0 0%,#ff8a3d 46%,#d9621f 100%);color:#1d0f07;box-shadow:0 0 14px -3px rgba(255,138,61,.6),inset 0 0 0 1px rgba(90,35,8,.3)}',
    '.ach-tile.is-on .ach-tile-name{color:#f6e7d2;font-weight:500}',
    '.ach-seal:hover,.ach-great:hover,.ach-tile:hover{border-color:#5c4733}',
    '.ach-seal.is-on:hover,.ach-great.is-on:hover,.ach-tile.is-on:hover{border-color:rgba(255,138,61,.72)}',

    /* управление */
    '.ach-controls{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}',
    '.ach-btn{margin:0;padding:7px 11px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);cursor:pointer}',
    '.ach-btn:hover:not(:disabled){border-color:var(--ember);color:var(--ink)}',
    '.ach-btn:disabled{cursor:default;opacity:.75}',
    '.ach-btn.is-on{border-color:rgba(255,138,61,.55);background:rgba(255,138,61,.09);color:var(--ember)}',
    '.ach-btn.is-on:disabled{opacity:1}',
    '.ach-note{margin:9px 0 0;color:var(--mute);font-size:12px;line-height:1.45}',

    /* тост (живёт в #slot-layer) */
    '.ach-toast{position:fixed;top:16px;left:50%;z-index:80;display:flex;align-items:flex-start;gap:11px;width:min(430px,calc(100vw - 20px));margin:0;padding:12px 10px 12px 13px;border:1px solid rgba(255,138,61,.62);border-left:3px solid var(--ember);border-radius:4px;background:linear-gradient(180deg,#241a13,#16110d);color:var(--ink);font:400 13.5px/1.4 var(--f-body);box-shadow:0 22px 48px rgba(0,0,0,.72),0 0 32px -6px rgba(255,138,61,.36),inset 0 1px 0 rgba(255,228,196,.06);transform:translate(-50%,-16px);opacity:0;transition:opacity .26s ease,transform .3s cubic-bezier(.2,.7,.2,1);cursor:pointer;box-sizing:border-box}',
    '.ach-toast.is-in{opacity:1;transform:translate(-50%,0)}',
    '.ach-toast.is-out{opacity:0;transform:translate(-50%,-12px)}',
    '.ach-toast[hidden]{display:none !important}',
    '.ach-toast-ic{display:flex;align-items:center;justify-content:center;flex:none;width:38px;height:38px;border-radius:50%;border:1.5px solid #ffd6a8;background:linear-gradient(160deg,#ffe0b0 0%,#ff8a3d 46%,#d9621f 100%);color:#1d0f07;font:400 17px/1 "Segoe UI Symbol","Segoe UI",sans-serif;font-variant-emoji:text;box-shadow:0 0 16px -3px rgba(255,138,61,.65)}',
    '.ach-toast-body{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}',
    '.ach-toast-kind{font:600 10px/1.3 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--brass)}',
    '.ach-toast-title{font:400 15.5px/1.28 var(--f-display);color:#fff3e2;overflow-wrap:anywhere}',
    '.ach-toast-cond{font-size:12.5px;line-height:1.4;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.ach-toast-x{flex:none;display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:1px solid transparent;border-radius:2px;background:none;color:var(--mute);font:400 18px/1 var(--f-body);cursor:pointer}',
    '.ach-toast-x:hover{color:var(--ink);border-color:var(--line-2)}',

    /* искры */
    '.ach-fx{position:fixed;left:0;top:0;z-index:79;pointer-events:none}',
    '#slot-layer > .ach-fx{pointer-events:none}',

    '@media (max-width:900px){.ach-panel{padding:18px 16px}.ach-toast{top:10px}}',
    '@media (max-width:380px){.ach-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.ach-toast-title{font-size:14.5px}}',
    '@media (prefers-reduced-motion:reduce){.ach-toast{transition:none !important;transform:translate(-50%,0) !important}.ach-toast.is-out{opacity:0}.ach-seal,.ach-great,.ach-tile,.ach-btn{transition:none !important}.ach-fx{display:none}}'
  ].join('\n');

  /* ---------- утилиты ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;';
    });
  }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function plural(n, one, few, many) {
    n = Math.abs(n) % 100; var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }
  function prefersReduced() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function getLayer() {
    return document.getElementById('slot-layer') || document.body || document.documentElement;
  }
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- хранилище ---------- */
  function loadStore() {
    var out = { builds: {}, sound: false };
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return out;
      var j = JSON.parse(raw);
      if (!isObj(j)) return out;
      out.sound = j.sound === true;
      if (isObj(j.builds)) {
        Object.keys(j.builds).forEach(function (id) {
          if (!id) return;
          var rec = j.builds[id];
          if (!isObj(rec) || !Array.isArray(rec.seen)) return;
          var seen = [];
          rec.seen.forEach(function (x) { if (typeof x === 'string' && x) seen.push(x); });
          out.builds[id] = { seen: seen };
        });
      }
    } catch (e) {}
    return out;
  }
  function saveStore() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  /* ---------- чтение состояния приложения ---------- */
  function readState() {
    var data = {}, st = {};
    try { data = app.getData() || {}; } catch (e) { data = {}; }
    try { st = app.getState() || {}; } catch (e) { st = {}; }
    var level = Math.round(+st.level);
    if (!isFinite(level)) level = 1;
    level = Math.max(1, Math.min(100, level));
    var done = isObj(st.done) ? st.done : {};
    return { data: data, level: level, done: done };
  }
  function activeBuildId(data) {
    var id = '';
    try {
      var b = typeof app.getActiveBuild === 'function' ? app.getActiveBuild() : null;
      if (b && b.id) id = b.id;
    } catch (e) {}
    if (!id && data && data.id) id = data.id;
    return String(id || 'default');
  }
  function stageForLevel(stages, level) {
    if (!Array.isArray(stages) || !stages.length) return null;
    var i;
    for (i = 0; i < stages.length; i++) {
      if (stages[i] && level >= stages[i].from && level <= stages[i].to) return stages[i];
    }
    var last = stages[0];
    for (i = 0; i < stages.length; i++) if (stages[i] && stages[i].from <= level) last = stages[i];
    return last || stages[stages.length - 1];
  }
  function shortName(data) {
    return String((data && (data.short || data.title)) || 'Билд');
  }

  /* ---------- журнал: сколько разных дней активности ---------- */
  function countDays(events, daysMap) {
    if (!Array.isArray(events)) return;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!isObj(ev)) continue;
      var ts = +ev.ts;
      if (!isFinite(ts) || ts <= 0) continue;
      var d = new Date(ts);
      daysMap[new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()] = true;
    }
  }
  function journalDays(buildId) {
    var days = {};
    var hasV2 = false;
    try {
      var raw = window.localStorage.getItem(JOURNAL_KEY);
      if (raw) {
        var j = JSON.parse(raw);
        if (isObj(j) && isObj(j[buildId])) {
          hasV2 = true;
          countDays(j[buildId].events, days);
        }
      }
    } catch (e) {}
    if (!hasV2) {
      try {
        var lraw = window.localStorage.getItem(JOURNAL_LEGACY_KEY);
        if (lraw) {
          var lj = JSON.parse(lraw);
          if (isObj(lj)) countDays(lj.events, days);
        }
      } catch (e) {}
    }
    return Object.keys(days).length;
  }

  /* ---------- ачивки ---------- */
  var ACHS = [
    {
      id: 'ach:first-ascend', name: 'Первое восхождение', glyph: '✦' + VS,
      cond: function () { return 'Пройти первое испытание Сехем в Акте 2 (задача t43).'; },
      check: function (c) { return !!c.done.t43; }
    },
    {
      id: 'ach:weapon-master', name: 'Мастер оружия выбран', glyph: '⚔' + VS,
      cond: function () { return 'Выбрать восхождение «Мастер оружия» (задача t44).'; },
      check: function (c) { return !!c.done.t44; }
    },
    {
      id: 'ach:stance-cyclone', name: 'Стойка и Вихрь', glyph: '✹' + VS,
      cond: function () { return 'Взять Вихрь и пассивку «Вечное движение» (задачи t41 и t42).'; },
      check: function (c) { return !!(c.done.t41 && c.done.t42); }
    },
    {
      id: 'ach:war-trance', name: 'Боевой транс', glyph: '✚' + VS,
      cond: function () { return 'Взять «Боевой транс» (задача t46).'; },
      check: function (c) { return !!c.done.t46; }
    },
    {
      id: 'ach:oro-swap', name: 'Свап на Жертву Оро', glyph: '☠' + VS,
      cond: function () { return 'Надеть Жертву Оро (задача t71).'; },
      check: function (c) { return !!c.done.t71; }
    },
    {
      id: 'ach:fire-res', name: 'Огонь-рез 80%+ к 54', glyph: '☄' + VS,
      cond: function (c) {
        return 'Достичь ' + FIRE_RES_LEVEL + ' ур. и закрыть «Огонь-рез 75%+» (t63) — сейчас ' + c.level + ' ур.' +
          (c.done.t63 ? ', задача отмечена.' : ', задача не отмечена.');
      },
      check: function (c) { return c.level >= FIRE_RES_LEVEL && !!c.done.t63; }
    },
    {
      id: 'ach:resists-ok', name: 'Резисты в порядке', glyph: '⛨' + VS,
      cond: function () { return 'Проверить резисты после 33 ур. (задача t58).'; },
      check: function (c) { return !!c.done.t58; }
    },
    {
      id: 'ach:stage-clean', name: 'Этап без долгов', glyph: '✓' + VS,
      cond: function (c) {
        if (c.cleanStages.length) return 'Этапы без долгов: «' + c.cleanStages.join('», «') + '».';
        return 'Закрыть все задачи этапа, когда все этапы до него уже закрыты (сейчас таких: 0).';
      },
      check: function (c) { return c.cleanStages.length > 0; }
    },
    {
      id: 'ach:week', name: 'Неделя в билде', glyph: '☾' + VS,
      cond: function (c) {
        return c.weekDays >= WEEK_DAYS
          ? 'Активность в журнале в ' + WEEK_DAYS + ' разных дней — неделя в билде!'
          : 'Заниматься билдом в ' + WEEK_DAYS + ' разных дней — по журналу (сейчас ' + c.weekDays + ' из ' + WEEK_DAYS + ').';
      },
      check: function (c) { return c.weekDays >= WEEK_DAYS; }
    },
    {
      id: 'ach:half', name: 'Половина пути', glyph: '◐' + VS,
      cond: function (c) {
        return 'Отметить половину всех пунктов билда — задачи и узлы: ' + c.doneAll + ' из ' + c.totalAll + '.';
      },
      check: function (c) { return c.totalAll > 0 && c.doneAll * 2 >= c.totalAll; }
    },
    {
      id: 'ach:whole', name: 'Весь билд собран', glyph: '♛' + VS,
      cond: function (c) {
        return 'Закрыть весь билд — все задачи и узлы дерева: ' + c.doneAll + ' из ' + c.totalAll + '.';
      },
      check: function (c) { return c.totalAll > 0 && c.doneAll >= c.totalAll; }
    },
    {
      id: 'ach:atlas', name: 'Гроза Атласа', glyph: '⚡' + VS,
      when: function (c) { return c.atlasTotal > 0; },
      cond: function (c) {
        return 'Закрыть все задачи Атласа (t101–t106): ' + c.atlasDone + ' из ' + c.atlasTotal + '.';
      },
      check: function (c) { return c.atlasTotal > 0 && c.atlasDone >= c.atlasTotal; }
    },
    {
      id: 'ach:veteran', name: 'Долгожитель', glyph: '▲' + VS,
      cond: function (c) { return 'Достичь ' + VETERAN_LEVEL + ' уровня (сейчас ' + c.level + ').'; },
      check: function (c) { return c.level >= VETERAN_LEVEL; }
    },
    {
      id: 'ach:sniper', name: 'Снайпер', glyph: '◎' + VS,
      cond: function (c) {
        return 'Отметить все узлы дерева пассивок: ' + c.treeDone + ' из ' + c.treeTotal + '.';
      },
      check: function (c) { return c.treeTotal > 0 && c.treeDone >= c.treeTotal; }
    }
  ];

  function milestoneName(m, th) {
    var key = String((m && m.key) || '').toLowerCase();
    if (key === 'cyclone') return 'Вихрь — ' + th + ' ур.';
    if (key === 'oro') return 'Жертва Оро — ' + th + ' ур.';
    var t = String((m && m.title) || '').replace(/^до\s+/i, '').trim();
    return t || ('Порог ' + th + ' ур.');
  }

  /* ---------- расчёт всех значков ---------- */
  function compute() {
    var rs = readState();
    var data = rs.data, done = rs.done, level = rs.level;
    var buildId = activeBuildId(data);
    var stages = Array.isArray(data.STAGES) ? data.STAGES : [];
    var tree = Array.isArray(data.TREE) ? data.TREE : [];
    var items = [];

    /* печати этапов */
    var cleanStages = [];
    var prefixClean = true;
    var allTaskIds = [];
    stages.forEach(function (s, si) {
      if (!isObj(s)) return;
      var tasks = Array.isArray(s.tasks) ? s.tasks.filter(function (t) { return t && t.id; }) : [];
      var total = tasks.length;
      var left = 0;
      tasks.forEach(function (t) { allTaskIds.push(t.id); if (!done[t.id]) left++; });
      var ok = total > 0 && left === 0;
      var title = String(s.title || ('Этап ' + (si + 1)));
      if (ok && prefixClean) cleanStages.push(title);
      if (left > 0) prefixClean = false;
      var sub = (s.from != null && s.to != null) ? (s.from + '–' + s.to + ' ур.') : '';
      var cond = ok
        ? 'Все задачи этапа «' + title + '» закрыты (' + total + ' ' + plural(total, 'задача', 'задачи', 'задач') + ').'
        : 'Закрыть все задачи этапа «' + title + '» (осталось ' + left + ').';
      items.push({
        id: 'seal:' + String(s.id != null ? s.id : ('s' + (si + 1))),
        kind: 'seal',
        name: 'Печать этапа «' + title + '»',
        shortName: title,
        glyph: String(si + 1),
        sub: sub,
        cond: cond,
        ok: ok
      });
    });

    /* большие печати порогов */
    var milestones = Array.isArray(data.MILESTONES) ? data.MILESTONES.slice() : [];
    milestones.sort(function (a, b) { return (+(a && a.threshold) || 0) - (+(b && b.threshold) || 0); });
    milestones.forEach(function (m) {
      if (!isObj(m)) return;
      var th = Math.round(+m.threshold);
      if (!isFinite(th) || th < 1 || th > 100) return;
      var key = String(m.key || ('ms-' + th));
      var name = milestoneName(m, th);
      var earlyLeft = 0;
      stages.forEach(function (s) {
        if (!isObj(s) || !(+s.from < th)) return;
        (Array.isArray(s.tasks) ? s.tasks : []).forEach(function (t) {
          if (t && t.id && !done[t.id]) earlyLeft++;
        });
      });
      var lvlOk = level >= th;
      var ok = lvlOk && earlyLeft === 0;
      var ready = typeof m.ready === 'string' ? m.ready.trim() : '';
      var status, cond;
      if (ok) {
        status = ready || 'Порог взят';
        cond = th + ' ур. достигнут, задачи этапов до ' + th + ' ур. закрыты' + (ready ? ' — ' + ready : '') + '.';
      } else {
        var bits = [];
        if (!lvlOk) bits.push('ур. ' + level + '/' + th);
        if (earlyLeft > 0) bits.push('задач: ' + earlyLeft);
        status = bits.join(' · ');
        var need = [];
        if (!lvlOk) need.push('уровень ' + level + ' из ' + th);
        if (earlyLeft > 0) need.push('осталось задач: ' + earlyLeft);
        cond = 'Достичь ' + th + ' ур. и закрыть все задачи этапов до ' + th + ' ур. (' + need.join(', ') + ').';
      }
      items.push({
        id: 'great:' + key,
        kind: 'great',
        name: 'Печать «' + name + '»',
        shortName: name,
        glyph: String(th),
        sub: name,
        status: status,
        ready: ready,
        cond: cond,
        ok: ok
      });
    });

    /* контекст для ачивок */
    var taskSet = {};
    allTaskIds.forEach(function (id) { taskSet[id] = true; });
    var doneTasks = 0;
    allTaskIds.forEach(function (id) { if (done[id]) doneTasks++; });
    var treeTotal = 0, treeDone = 0;
    tree.forEach(function (n) {
      if (!n || !n.id) return;
      treeTotal++;
      if (done[n.id]) treeDone++;
    });
    var totalAll = allTaskIds.length + treeTotal;
    var doneAll = doneTasks + treeDone;
    var atlasTotal = 0, atlasDone = 0;
    ATLAS_IDS.forEach(function (id) {
      if (!taskSet[id]) return;
      atlasTotal++;
      if (done[id]) atlasDone++;
    });
    var ctx = {
      done: done,
      level: level,
      totalAll: totalAll,
      doneAll: doneAll,
      cleanStages: cleanStages,
      atlasTotal: atlasTotal,
      atlasDone: atlasDone,
      treeTotal: treeTotal,
      treeDone: treeDone,
      weekDays: journalDays(buildId)
    };
    ACHS.forEach(function (a) {
      if (a.when && !a.when(ctx)) return;
      items.push({
        id: a.id,
        kind: 'ach',
        name: a.name,
        shortName: a.name,
        glyph: a.glyph,
        cond: a.cond(ctx),
        ok: !!a.check(ctx)
      });
    });

    var counts = { total: items.length, got: 0, seals: [0, 0], greats: [0, 0], achs: [0, 0] };
    items.forEach(function (it) {
      if (it.ok) counts.got++;
      if (it.kind === 'seal') { counts.seals[1]++; if (it.ok) counts.seals[0]++; }
      else if (it.kind === 'great') { counts.greats[1]++; if (it.ok) counts.greats[0]++; }
      else { counts.achs[1]++; if (it.ok) counts.achs[0]++; }
    });
    return { buildId: buildId, data: data, level: level, done: done, items: items, counts: counts };
  }

  /* ---------- состояние модуля ---------- */
  var store = { builds: {}, sound: false };
  var panel = null;
  var els = null;
  var started = false;

  /* ---------- панель ---------- */
  function sealHtml(it) {
    var label = it.name + ' — ' + it.cond;
    return '<div class="ach-seal' + (it.ok ? ' is-on' : '') + '" data-ach="' + esc(it.id) + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
      '<span class="ach-seal-ring" aria-hidden="true"><span class="ach-seal-glyph">' + esc(it.glyph) + '</span></span>' +
      '<span class="ach-seal-sub" aria-hidden="true">' + esc(it.sub || '') + '</span>' +
    '</div>';
  }
  function greatHtml(it) {
    var label = it.name + ' — ' + it.cond;
    var readyCls = (it.ok && it.ready) ? ' is-ready' : '';
    return '<div class="ach-great' + (it.ok ? ' is-on' : '') + '" data-ach="' + esc(it.id) + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
      '<span class="ach-great-seal" aria-hidden="true"><span class="ach-great-glyph">' + esc(it.glyph) + '</span></span>' +
      '<b class="ach-great-name" aria-hidden="true">' + esc(it.shortName) + '</b>' +
      '<span class="ach-great-status' + readyCls + '" aria-hidden="true">' + esc(it.status || '') + '</span>' +
    '</div>';
  }
  function tileHtml(it) {
    var label = it.name + ' — ' + it.cond;
    return '<div class="ach-tile' + (it.ok ? ' is-on' : '') + '" data-ach="' + esc(it.id) + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
      '<span class="ach-ic" aria-hidden="true">' + esc(it.glyph) + '</span>' +
      '<span class="ach-tile-name" aria-hidden="true">' + esc(it.name) + '</span>' +
    '</div>';
  }
  function updateControls() {
    if (!els) return;
    var sb = els.sound;
    sb.textContent = store.sound ? 'Звук: вкл' : 'Звук: выкл';
    sb.setAttribute('aria-pressed', store.sound ? 'true' : 'false');
    sb.classList.toggle('is-on', !!store.sound);
    sb.title = 'Мягкий колокол при новом значке. По умолчанию выключен.';

    var nb = els.notify;
    if (!window.Notification) { nb.hidden = true; return; }
    nb.hidden = false;
    var perm = 'default';
    try { perm = window.Notification.permission || 'default'; } catch (e) {}
    if (perm === 'granted') {
      nb.textContent = 'Уведомления: вкл';
      nb.disabled = true;
      nb.classList.add('is-on');
      nb.setAttribute('aria-pressed', 'true');
      nb.title = 'Браузерные уведомления о новом уровне включены';
    } else if (perm === 'denied') {
      nb.textContent = 'Уведомления: заблокированы';
      nb.disabled = true;
      nb.classList.remove('is-on');
      nb.setAttribute('aria-pressed', 'false');
      nb.title = 'Уведомления запрещены в настройках браузера для этой страницы';
    } else {
      nb.textContent = 'Включить уведомления';
      nb.disabled = false;
      nb.classList.remove('is-on');
      nb.setAttribute('aria-pressed', 'false');
      nb.title = 'Браузерное уведомление о новом уровне (спросит разрешение)';
    }
  }
  function renderPanel(ctx) {
    if (!panel || !els) return;
    var c = ctx.counts;
    els.meta.textContent = c.got + ' из ' + c.total;
    els.meta.title = 'Получено ' + c.got + ' из ' + c.total + ' значков';
    var pct = c.total ? Math.round(c.got / c.total * 100) : 0;
    els.meterFill.style.width = pct + '%';
    els.meter.className = 'meter ach-meter' + (c.total && c.got === c.total ? ' ok' : '');

    var seals = [], greats = [], achs = [];
    ctx.items.forEach(function (it) {
      if (it.kind === 'seal') seals.push(sealHtml(it));
      else if (it.kind === 'great') greats.push(greatHtml(it));
      else achs.push(tileHtml(it));
    });
    els.seals.innerHTML = seals.join('');
    els.greats.innerHTML = greats.join('');
    els.achs.innerHTML = achs.join('');
    els.seals.hidden = c.seals[1] === 0;
    els.sealsK.hidden = c.seals[1] === 0;
    els.greats.hidden = c.greats[1] === 0;
    els.greatsK.hidden = c.greats[1] === 0;
    els.achs.hidden = c.achs[1] === 0;
    els.achsK.hidden = c.achs[1] === 0;
    els.sealsCnt.textContent = c.seals[1] ? (c.seals[0] + ' / ' + c.seals[1]) : '';
    els.greatsCnt.textContent = c.greats[1] ? (c.greats[0] + ' / ' + c.greats[1]) : '';
    els.achsCnt.textContent = c.achs[1] ? (c.achs[0] + ' / ' + c.achs[1]) : '';
    els.note.textContent = (c.total && c.got === c.total)
      ? 'Все значки собраны — поздравляем!'
      : 'Наведи на знак — увидишь условие. Праздник бывает только за новые значки.';
    updateControls();
  }

  function mount() {
    if (panel && panel.parentNode) return true;
    var slot = document.getElementById('slot-aside');
    if (!slot) return false;
    injectStyle();
    panel = document.createElement('section');
    panel.className = 'slot-panel ach-panel';
    panel.id = PANEL_ID;
    panel.setAttribute('aria-label', 'Значки и достижения');
    panel.innerHTML =
      '<div class="sec-head"><h2>Значки и достижения</h2><span class="meta" id="ach-meta">0 из 0</span></div>' +
      '<div class="meter ach-meter" aria-hidden="true"><i id="ach-meter-fill" style="width:0%"></i></div>' +
      '<h3 class="kicker" id="ach-seals-k">Печати этапов <span class="cnt" id="ach-seals-cnt"></span></h3>' +
      '<div class="ach-seals" id="ach-seals"></div>' +
      '<h3 class="kicker" id="ach-greats-k">Большие печати <span class="cnt" id="ach-greats-cnt"></span></h3>' +
      '<div class="ach-greats" id="ach-greats"></div>' +
      '<h3 class="kicker" id="ach-achs-k">Ачивки <span class="cnt" id="ach-achs-cnt"></span></h3>' +
      '<div class="ach-grid" id="ach-achs"></div>' +
      '<div class="ach-controls">' +
        '<button type="button" class="ach-btn" id="ach-sound" aria-pressed="false">Звук: выкл</button>' +
        '<button type="button" class="ach-btn" id="ach-notify" hidden>Включить уведомления</button>' +
      '</div>' +
      '<p class="ach-note" id="ach-note"></p>';
    slot.appendChild(panel);
    els = {
      meta: panel.querySelector('#ach-meta'),
      meter: panel.querySelector('.ach-meter'),
      meterFill: panel.querySelector('#ach-meter-fill'),
      sealsK: panel.querySelector('#ach-seals-k'),
      sealsCnt: panel.querySelector('#ach-seals-cnt'),
      seals: panel.querySelector('#ach-seals'),
      greatsK: panel.querySelector('#ach-greats-k'),
      greatsCnt: panel.querySelector('#ach-greats-cnt'),
      greats: panel.querySelector('#ach-greats'),
      achsK: panel.querySelector('#ach-achs-k'),
      achsCnt: panel.querySelector('#ach-achs-cnt'),
      achs: panel.querySelector('#ach-achs'),
      sound: panel.querySelector('#ach-sound'),
      notify: panel.querySelector('#ach-notify'),
      note: panel.querySelector('#ach-note')
    };
    els.sound.addEventListener('click', onSoundClick);
    els.notify.addEventListener('click', onNotifyClick);
    return true;
  }

  /* ---------- звук (WebAudio, только после жеста) ---------- */
  var audioCtx = null;
  function ensureAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) {
        var pr = audioCtx.resume();
        if (pr && typeof pr.catch === 'function') pr.catch(function () {});
      }
      return audioCtx;
    } catch (e) { return null; }
  }
  function playBell() {
    try {
      if (!store.sound || !audioCtx) return;
      var ctx = audioCtx;
      if (ctx.state === 'suspended' && ctx.resume) {
        var pr = ctx.resume();
        if (pr && typeof pr.catch === 'function') pr.catch(function () {});
      }
      var t = ctx.currentTime + 0.02;
      var master = ctx.createGain();
      master.gain.value = 0.14;
      master.connect(ctx.destination);
      var notes = [
        { f: 783.99, at: 0.00, dur: 1.05, amp: 0.55 },  /* G5 */
        { f: 1046.50, at: 0.085, dur: 0.95, amp: 0.48 }, /* C6 */
        { f: 1318.51, at: 0.17, dur: 0.90, amp: 0.40 }   /* E6 */
      ];
      notes.forEach(function (n) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.f, t + n.at);
        gain.gain.setValueAtTime(0.0001, t + n.at);
        gain.gain.exponentialRampToValueAtTime(n.amp, t + n.at + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + n.at + n.dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t + n.at);
        osc.stop(t + n.at + n.dur + 0.05);
      });
      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(1567.98, t + 0.17);
      g2.gain.setValueAtTime(0.0001, t + 0.17);
      g2.gain.exponentialRampToValueAtTime(0.05, t + 0.20);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      o2.connect(g2);
      g2.connect(master);
      o2.start(t + 0.17);
      o2.stop(t + 0.90);
    } catch (e) {}
  }
  function onGesture() {
    try { if (store.sound) ensureAudio(); } catch (e) {}
  }
  function onSoundClick() {
    store.sound = !store.sound;
    saveStore();
    if (store.sound) {
      ensureAudio();
      playBell();
    }
    updateControls();
  }
  function onNotifyClick() {
    try {
      if (!window.Notification || typeof window.Notification.requestPermission !== 'function') return;
      var p = window.Notification.requestPermission(function () { updateControls(); });
      if (p && typeof p.then === 'function') {
        p.then(function () { updateControls(); }, function () { updateControls(); });
      }
    } catch (e) { /* глотаем */ }
    updateControls();
  }

  /* ---------- искры (canvas из верхнего правого угла) ---------- */
  var fxState = null;
  function stopFx() {
    if (!fxState) return;
    var st = fxState;
    fxState = null;
    try { if (st.raf) cancelAnimationFrame(st.raf); } catch (e) {}
    try { if (st.timer) clearTimeout(st.timer); } catch (e) {}
    try { if (st.canvas && st.canvas.parentNode) st.canvas.parentNode.removeChild(st.canvas); } catch (e) {}
  }
  function burstConfetti() {
    if (prefersReduced() || document.hidden) return;
    try {
      stopFx();
      var layer = getLayer();
      if (!layer) return;
      var cv = document.createElement('canvas');
      cv.className = 'ach-fx';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.pointerEvents = 'none';
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var W = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 1024);
      var H = Math.max(320, window.innerHeight || document.documentElement.clientHeight || 768);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
      if (layer.firstChild) layer.insertBefore(cv, layer.firstChild); else layer.appendChild(cv);
      var g = cv.getContext('2d');
      if (!g) { try { layer.removeChild(cv); } catch (e2) {} return; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var COLORS = ['#ff8a3d', '#d9621f', '#d9b26a', '#ffd9a6', '#c0473a', '#efe4d2'];
      var n = W < 520 ? 32 : 44;
      var parts = [];
      for (var i = 0; i < n; i++) {
        var sp = 3 + Math.random() * 9;
        var ang = (Math.PI * 0.55) + Math.random() * (Math.PI * 0.4);
        parts.push({
          x: W - 8 - Math.random() * 30,
          y: 10 + Math.random() * 26,
          vx: -Math.abs(Math.cos(ang)) * sp - 1.2,
          vy: -Math.abs(Math.sin(ang)) * sp * 0.55 - Math.random() * 1.8,
          gr: 0.24 + Math.random() * 0.12,
          w: 3.5 + Math.random() * 4.5,
          h: 2.2 + Math.random() * 3,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.42,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          diamond: Math.random() < 0.45
        });
      }
      var nowFn = function () {
        return (window.performance && performance.now) ? performance.now() : Date.now();
      };
      var t0 = nowFn(), last = t0;
      var state = { canvas: cv, raf: 0, timer: 0 };
      fxState = state;
      /* страховка: если rAF тормозит (фоновая вкладка), canvas всё равно уберётся */
      state.timer = setTimeout(function () { if (fxState === state) stopFx(); }, FX_MS + 250);
      var frame = function (now) {
        if (fxState !== state) return;
        if (now == null) now = nowFn();
        var elapsed = now - t0;
        if (elapsed >= FX_MS) { stopFx(); return; }
        var dt = Math.min(34, Math.max(4, now - last)) / 16.667;
        last = now;
        g.clearRect(0, 0, W, H);
        var left = 1 - elapsed / FX_MS;
        var alpha = left < 0.32 ? Math.max(0, left / 0.32) : 1;
        for (var k = 0; k < parts.length; k++) {
          var p = parts[k];
          p.vy += p.gr * dt;
          p.vx *= Math.pow(0.992, dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
          if (p.y > H + 20 || p.x < -20) continue;
          g.save();
          g.globalAlpha = alpha;
          g.fillStyle = p.color;
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          if (p.diamond) {
            g.beginPath();
            g.moveTo(0, -p.w * 0.75);
            g.lineTo(p.w * 0.55, 0);
            g.lineTo(0, p.w * 0.75);
            g.lineTo(-p.w * 0.55, 0);
            g.closePath();
            g.fill();
          } else {
            g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          g.restore();
        }
        state.raf = requestAnimationFrame(frame);
      };
      state.raf = requestAnimationFrame(frame);
    } catch (e) { stopFx(); }
  }

  /* ---------- тосты ---------- */
  var toastEl = null;
  var toastQueue = [];
  var toastBusy = false;
  var toastClosing = false;
  var toastTimer = 0;
  var toastNextTimer = 0;
  var toastCurrent = null;

  function toastKicker(kind) {
    if (kind === 'seal') return 'Печать этапа';
    if (kind === 'great') return 'Большая печать';
    return 'Ачивка';
  }
  function ensureToast() {
    if (toastEl && toastEl.parentNode) return toastEl;
    var layer = getLayer();
    if (!layer) return null;
    var el = document.createElement('div');
    el.className = 'ach-toast';
    el.id = TOAST_ID;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.hidden = true;
    el.innerHTML =
      '<span class="ach-toast-ic" id="ach-toast-ic" aria-hidden="true"></span>' +
      '<span class="ach-toast-body">' +
        '<span class="ach-toast-kind" id="ach-toast-kind"></span>' +
        '<b class="ach-toast-title" id="ach-toast-title"></b>' +
        '<span class="ach-toast-cond" id="ach-toast-cond"></span>' +
      '</span>' +
      '<button type="button" class="ach-toast-x" id="ach-toast-x" aria-label="Закрыть уведомление">×</button>';
    el.addEventListener('click', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      closeToast();
    });
    el.addEventListener('mouseenter', function () {
      if (!toastBusy || toastClosing) return;
      clearTimeout(toastTimer);
      toastTimer = 0;
    });
    el.addEventListener('mouseleave', function () {
      if (!toastBusy || toastClosing || toastTimer) return;
      toastTimer = setTimeout(closeToast, TOAST_HOVER_MS);
    });
    layer.appendChild(el);
    toastEl = el;
    return el;
  }
  function enqueueToast(item) {
    if (!item) return;
    if (toastCurrent && toastCurrent.id === item.id) return;
    for (var i = 0; i < toastQueue.length; i++) if (toastQueue[i].id === item.id) return;
    toastQueue.push(item);
    if (!toastBusy) showNextToast();
  }
  function showNextToast() {
    if (toastBusy) return;
    var item = toastQueue.shift();
    if (!item) return;
    var el = ensureToast();
    toastBusy = true;
    toastClosing = false;
    toastCurrent = item;
    if (!el) { toastBusy = false; toastCurrent = null; return; }
    var ic = el.querySelector('#ach-toast-ic');
    var kind = el.querySelector('#ach-toast-kind');
    var title = el.querySelector('#ach-toast-title');
    var cond = el.querySelector('#ach-toast-cond');
    if (ic) ic.textContent = item.glyph || ('✦' + VS);
    if (kind) kind.textContent = toastKicker(item.kind);
    if (title) title.textContent = 'Получено: ' + item.name;
    if (cond) cond.textContent = item.cond || '';
    el.classList.remove('is-out', 'is-in');
    el.hidden = false;
    void el.offsetWidth; /* перезапуск перехода */
    el.classList.add('is-in');
    if (store.sound) playBell();
    if (!prefersReduced()) burstConfetti();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(closeToast, TOAST_MS);
  }
  function closeToast() {
    if (!toastBusy || toastClosing) return;
    toastClosing = true;
    clearTimeout(toastTimer);
    toastTimer = 0;
    var el = toastEl;
    var finish = function () {
      if (el) {
        el.hidden = true;
        el.classList.remove('is-in', 'is-out');
      }
      toastBusy = false;
      toastClosing = false;
      toastCurrent = null;
      if (toastQueue.length) {
        clearTimeout(toastNextTimer);
        toastNextTimer = setTimeout(showNextToast, prefersReduced() ? 60 : TOAST_GAP_MS);
      }
    };
    if (el && !prefersReduced()) {
      el.classList.remove('is-in');
      el.classList.add('is-out');
      setTimeout(finish, 200);
    } else {
      finish();
    }
  }

  /* ---------- праздник за новые значки ---------- */
  function processAwards(ctx) {
    var id = ctx.buildId;
    var rec = store.builds[id];
    if (!rec) {
      /* первый запуск по этому билду: запоминаем уже полученное, праздника нет */
      var seen0 = [];
      ctx.items.forEach(function (it) { if (it.ok) seen0.push(it.id); });
      store.builds[id] = { seen: seen0 };
      saveStore();
      return;
    }
    var seen = Array.isArray(rec.seen) ? rec.seen : [];
    var seenMap = {};
    seen.forEach(function (x) { if (typeof x === 'string') seenMap[x] = true; });
    var known = {};
    ctx.items.forEach(function (it) { known[it.id] = true; });
    var fresh = [];
    ctx.items.forEach(function (it) {
      if (it.ok && !seenMap[it.id]) {
        fresh.push(it);
        seenMap[it.id] = true;
        seen.push(it.id);
      }
    });
    var cleaned = [], used = {};
    seen.forEach(function (x) {
      if (known[x] && !used[x]) { used[x] = true; cleaned.push(x); }
    });
    var changed = fresh.length > 0 || cleaned.length !== rec.seen.length;
    rec.seen = cleaned;
    if (changed) saveStore();
    for (var i = 0; i < fresh.length && i < MAX_TOASTS_PER_BURST; i++) enqueueToast(fresh[i]);
  }

  /* ---------- левел-ап: заголовок вкладки и Notification ---------- */
  var prevLevel = null;
  var notifiedUpTo = null;
  var prevStageId = '';
  var titleOverridden = false;
  var baseTitle = '';

  function applyTitleOverride(level, data) {
    if (!titleOverridden) {
      baseTitle = document.title;
      titleOverridden = true;
    }
    try { document.title = '▲ ' + level + ' ур. — ' + shortName(data); } catch (e) {}
  }
  function restoreTitle() {
    if (!titleOverridden) return;
    titleOverridden = false;
    try { if (baseTitle) document.title = baseTitle; } catch (e) {}
    baseTitle = '';
  }
  function sendLevelNotification(level, data, stageChanged) {
    try {
      if (!window.Notification) return;
      if (window.Notification.permission !== 'granted') return;
      var st = stageForLevel(data && data.STAGES, level);
      var body = '«' + shortName(data) + '»';
      if (st && st.title) body += stageChanged ? ' · новый этап: «' + st.title + '»' : ' · этап «' + st.title + '»';
      var n = new window.Notification('Новый уровень ' + level, { body: body, tag: 'poe2-ach-level-' + level });
      n.onclick = function () { try { window.focus(); n.close(); } catch (e) {} };
    } catch (e) {}
  }

  function onRender() {
    var rs = readState();
    var level = rs.level;
    var st = stageForLevel(rs.data.STAGES, level);
    var stageId = st ? String(st.id) : '';
    if (prevLevel == null) {
      prevLevel = level;
      notifiedUpTo = level;
      prevStageId = stageId;
    } else if (level > prevLevel) {
      if (document.hidden) applyTitleOverride(level, rs.data);
      if (notifiedUpTo == null || level > notifiedUpTo) {
        notifiedUpTo = level;
        sendLevelNotification(level, rs.data, stageId !== prevStageId);
      }
      prevLevel = level;
      prevStageId = stageId;
    } else {
      prevLevel = level;
      prevStageId = stageId;
    }
    refresh();
  }
  function onChange() {
    refresh();
  }
  function onBuild() {
    var rs = readState();
    var st = stageForLevel(rs.data.STAGES, rs.level);
    prevLevel = rs.level;
    notifiedUpTo = rs.level;
    prevStageId = st ? String(st.id) : '';
    if (titleOverridden) {
      /* приложение уже сменило заголовок на новый билд — он и станет базовым */
      baseTitle = document.title;
      applyTitleOverride(rs.level, rs.data);
    }
    refresh();
  }
  function onVisibility() {
    if (!document.hidden) {
      restoreTitle();
      refresh();
    }
  }
  function onStorage(e) {
    if (e && e.key !== STORE_KEY) return;
    store = loadStore();
    updateControls();
  }

  function refresh() {
    var ctx = compute();
    renderPanel(ctx);
    processAwards(ctx);
  }

  /* ---------- старт ---------- */
  function start() {
    if (started) return true;
    if (!document.getElementById('slot-aside')) return false;
    started = true;
    store = loadStore();
    mount();
    document.addEventListener('pointerdown', onGesture, true);
    document.addEventListener('keydown', onGesture, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    app.on('render', onRender);
    app.on('change', onChange);
    app.on('build', onBuild);
    var rs = readState();
    prevLevel = rs.level;
    notifiedUpTo = rs.level;
    var st0 = stageForLevel(rs.data.STAGES, rs.level);
    prevStageId = st0 ? String(st0.id) : '';
    refresh();
    return true;
  }

  window.BuildAchievements = {
    version: 1,
    refresh: function () { if (started) refresh(); }
  };

  if (!start()) {
    var tries = 0;
    var boot = function () {
      if (start()) return;
      if (++tries < 60) setTimeout(boot, 50);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
