/* features/atlas-tracker.js — панель «Атлас и боссы» для трекера «Дуэлянт — журнал прокачки».
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel. Внутри — свёрнутый
 * по умолчанию <details>: тиры Атласа 1–16, очки пассивок Атласа (0–70) и
 * реестр верховных боссов 1.0. Всё хранится локально, у каждого билда своё:
 *   localStorage['poe2-atlas-v1'] = {
 *     "<buildId>": {
 *       tiers: { "1": { passed, boss, stock, tablet }, ... },
 *       atlasPoints: number,
 *       bosses: { "<id>": true }
 *     }
 *   }
 * Стили встроены (префикс at-), сетевых запросов нет. Подключается после app.js.
 *
 * Факты: s9 «Атлас · эндгейм» (builds/duelist-oro.js), SHOP/FARMING s9.
 * Боссы вне ENCOUNTERS сверены с 1.0-данными (poe2db.tw/ru, rankedboost, game8).
 */
(function () {
  'use strict';

  var doc = document;
  var App = window.BuildApp;
  var STORAGE_KEY = 'poe2-atlas-v1';
  var STYLE_ID = 'atlas-tracker-styles';
  var PANEL_ID = 'atlas-panel';
  var TITLE_ID = 'atlas-title';
  var DETAILS_ID = 'atlas-details';
  var BODY_ID = 'atlas-body';
  var TIER_COUNT = 16;
  var POINTS_MAX = 70;
  var TIER_KEYS = ['passed', 'boss', 'stock', 'tablet'];

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  var TOGGLES = [
    { key: 'passed', label: 'прошёл', short: 'прошёл', full: 'прошёл' },
    { key: 'boss', label: 'Могучий босс', short: 'босс', full: 'Могучий босс убит' },
    { key: 'stock', label: 'запас камней', short: 'запас', full: 'запас камней' },
    { key: 'tablet', label: 'Плитка активна', short: 'плитка', full: 'Плитка активна' }
  ];

  /* Верховные боссы 1.0. lvl/tiers — порог для чипа-ориентира «рано / можно идти». */
  var BOSSES = [
    {
      id: 'arbiter-ash',
      name: 'Арбитр пепла',
      where: 'Горящий монолит · ключи из трёх Цитаделей крепости Предтеч',
      reward: 'Открывает центр крепости · 6 уникальных вещей (только с него)',
      lvl: 75, tiers: 10
    },
    {
      id: 'divine-arbiter',
      name: 'Божественный арбитр',
      where: 'Центр крепости Предтеч · после Арбитра пепла',
      reward: 'Доп. очки пассивок Атласа · 6 уникальных вещей',
      lvl: 80, tiers: 13
    },
    {
      id: 'xesht',
      name: 'Ксешт, Мы-Что-Едины',
      where: 'Искажённые владения · верховный босс Разлома',
      reward: 'Очки ветки Разлома за повторные победы',
      lvl: 75, tiers: 10
    },
    {
      id: 'tangmazu',
      name: 'Тангмазу, Ворон-Плут',
      where: 'Делириум · Симулякр → «Отражение Ворона» к зеркалу у Увядшей ивы',
      reward: '6 уникальных вещей Делириума (4 — только с него)',
      lvl: 80, tiers: 12
    },
    {
      id: 'king-mists',
      name: 'Хозяин в Туманах',
      where: 'Ритуал: набрать дань на алтарях → «Встреча с Хозяином» → Граница небытия',
      reward: 'Уникальные вещи: «Из ничего», «Находчивость», «Прагматизм», «Гнёт теней»',
      lvl: 70, tiers: 6
    },
    {
      id: 'olroth',
      name: 'Олрот, Исток падения и Отродье',
      where: 'Экспедиция: Олрот даёт «Расколовшийся Трискелион» → перековать → Отродье (Развалины Кингсмарша)',
      reward: 'Финал Экспедиции · уникальные вещи Экспедиции',
      lvl: 80, tiers: 12
    },
    {
      id: 'zarokh',
      name: 'Зарок, Вечный',
      where: '4-е испытание Сехем (4 этажа, 75+) · «Бария Джинна 75+»',
      reward: 'Очки 7–8 → «Defensive Styles» → «Изобилие»',
      lvl: 75, tiers: 0
    },
    {
      id: 'trialmaster',
      name: 'Мастер испытаний',
      where: 'Испытание Хаоса: «Начертанный Ультиматум 75+», 10 раундов → 3 ключа с боссов 10-го раунда',
      reward: 'Очки 7–8 восхождения за первую победу',
      lvl: 75, tiers: 0
    },
    {
      id: 'atziri',
      name: 'Атзири',
      where: 'Храм Атзири (руины ваал) · убить Шипокадо, царского архитектора, на зоне 75+ и проложить путь в Покои Атзири',
      reward: '«Медальон Атзири» → 5 сундуков: эксклюзивные уникальные вещи и валюта Вмешательства',
      lvl: 75, tiers: 10
    }
  ];

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.at-panel{position:relative}',
    '.at-panel::before{content:"";position:absolute;top:0;left:0;width:140px;height:2px;background:linear-gradient(90deg,var(--ember),transparent);pointer-events:none}',
    '.at-panel .sec-head{margin-bottom:10px}',
    '.at-panel .sec-head .meta{white-space:normal}',

    /* аккордеон */
    '.at-details{border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410 0%,#161110 100%)}',
    '.at-details > summary{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;padding:11px 12px;list-style:none;cursor:pointer;outline:none;border-radius:2px;font:400 15.5px/1.3 var(--f-display);letter-spacing:.01em;color:var(--brass)}',
    '.at-details > summary::-webkit-details-marker{display:none}',
    '.at-details > summary::marker{content:""}',
    '.at-details > summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.at-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.at-details > summary::after{content:"";flex:none;width:8px;height:8px;margin-left:2px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.at-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.at-details > summary:hover{color:#f0c987}',
    '.at-details > summary:hover::after{border-color:var(--ember)}',
    '.at-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.at-details[open] > summary{border-bottom:1px solid var(--line);border-radius:2px 2px 0 0}',
    '.at-sum-main{min-width:0;overflow-wrap:anywhere}',
    '.at-sum-count{margin-left:auto;font:500 12px/1.4 var(--f-body);color:var(--ink-dim);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.at-body{padding:14px 14px 16px}',
    '.at-sec{min-width:0}',
    '.at-sec + .at-sec{margin-top:16px;padding-top:16px;border-top:1px solid var(--line)}',

    /* заголовки и прогресс */
    '.at-kicker{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:600 13px/1.3 var(--f-body);color:var(--brass)}',
    '.at-kicker::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg)}',
    '.at-prog{margin:0 0 10px}',
    '.at-prog-line{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;margin:0 0 5px;font-size:13px;line-height:1.4;color:var(--ink-dim)}',
    '.at-prog-line b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}',
    '.at-prog-pct{color:var(--mute);font-size:12px;font-variant-numeric:tabular-nums}',
    '.at-meter{position:relative;height:7px;border-radius:2px;background:#241c16;overflow:hidden}',
    '.at-meter > i{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:2px;background:linear-gradient(90deg,var(--ember-deep),var(--ember));transition:width .25s ease}',
    '.at-meter.is-full > i{background:linear-gradient(90deg,#5f8a45,var(--ok))}',

    /* тиры */
    '.at-tiers{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
    '.at-tier{--at-c:#d8cdbd;position:relative;min-width:0;display:flex;flex-direction:column;gap:7px;padding:8px 9px 9px;border:1px solid var(--line);border-left:3px solid var(--at-c);border-radius:3px;background:linear-gradient(180deg,#19130f 0%,#15100d 100%)}',
    '.at-tier.at-g-white{--at-c:#d8cdbd}',
    '.at-tier.at-g-yellow{--at-c:var(--brass)}',
    '.at-tier.at-g-red{--at-c:#d05a4d}',
    '.at-tier.at-g-cor{--at-c:var(--ember);border-color:rgba(255,138,61,.42);border-left-color:var(--ember);background:linear-gradient(180deg,rgba(255,138,61,.11) 0%,#1a130e 55%,#15100d 100%);box-shadow:inset 0 0 0 1px rgba(255,138,61,.07),0 8px 22px -16px rgba(255,138,61,.55)}',
    '.at-tier.is-passed{outline:1px solid rgba(255,138,61,.3);outline-offset:-1px}',
    '.at-tier-top{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0}',
    '.at-tier-num{flex:none;font:400 22px/1 var(--f-display);letter-spacing:.02em;color:var(--at-c);font-variant-numeric:tabular-nums}',
    '.at-g-white .at-tier-num{color:var(--ink)}',
    '.at-g-cor .at-tier-num{text-shadow:0 0 18px rgba(255,138,61,.45)}',
    '.at-tier-grp{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 9.5px/1.2 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--at-c);opacity:.9}',
    '.at-togs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}',
    '.at-tog{--at-tog-c:var(--ember);--at-tog-b:rgba(255,138,61,.55);--at-tog-bg:rgba(255,138,61,.14);display:flex;align-items:center;gap:5px;min-width:0;min-height:32px;margin:0;padding:4px 6px;border:1px solid var(--line);border-radius:2px;background:#14100d;color:var(--ink-dim);font:500 11px/1.15 var(--f-body);text-align:left;cursor:pointer;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.at-tog:hover{border-color:var(--line-2);color:var(--ink)}',
    '.at-tog:focus-visible{outline:2px solid var(--ember);outline-offset:2px;position:relative;z-index:1}',
    '.at-tog > span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.at-tog-short{display:none}',
    '.at-tog-passed{--at-tog-c:var(--ember);--at-tog-b:rgba(255,138,61,.55);--at-tog-bg:rgba(255,138,61,.14)}',
    '.at-tog-boss{--at-tog-c:#d25b4e;--at-tog-b:rgba(192,71,58,.65);--at-tog-bg:rgba(192,71,58,.17)}',
    '.at-tog-stock{--at-tog-c:var(--ok);--at-tog-b:rgba(143,191,106,.55);--at-tog-bg:rgba(143,191,106,.13)}',
    '.at-tog-tablet{--at-tog-c:var(--brass);--at-tog-b:rgba(217,178,106,.55);--at-tog-bg:rgba(217,178,106,.13)}',
    '.at-box{flex:none;width:11px;height:11px;border:1.5px solid #5b4a39;background:#0f0c0a;position:relative;transition:background-color .15s ease,border-color .15s ease}',
    '.at-tog[aria-pressed="true"],.at-kill[aria-pressed="true"]{color:var(--ink);border-color:var(--at-tog-b,var(--ember));background:var(--at-tog-bg,rgba(255,138,61,.14))}',
    '.at-tog[aria-pressed="true"] .at-box,.at-kill[aria-pressed="true"] .at-box{background:var(--at-tog-c,var(--ember));border-color:var(--at-tog-c,var(--ember))}',
    '.at-tog[aria-pressed="true"] .at-box::after,.at-kill[aria-pressed="true"] .at-box::after{content:"";position:absolute;left:2px;top:-2px;width:4px;height:8px;border:solid #14100d;border-width:0 2px 2px 0;transform:rotate(40deg)}',
    '.at-hint{margin:10px 0 0;padding:8px 10px;border-left:2px solid var(--line-2);background:rgba(255,255,255,.018);color:var(--mute);font-size:12.5px;line-height:1.5}',
    '.at-hint b{color:var(--ink-dim);font-weight:600}',

    /* очки Атласа */
    '.at-points-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 12px;margin:0 0 10px}',
    '.at-points-label{color:var(--ink-dim);font-size:13.5px;line-height:1.4}',
    '.at-points-ctrl{display:flex;align-items:center;gap:6px}',
    '.at-step{width:30px;height:38px;flex:none;padding:0;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink);font:400 18px/1 var(--f-display);cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.at-step:hover{border-color:var(--ember);color:var(--ember);background-color:rgba(255,138,61,.055)}',
    '.at-step:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.at-points-input{width:74px;height:38px;margin:0;padding:2px 6px;border:1px solid var(--line-2);border-radius:2px;background:#110d0a;color:var(--ink);font:400 21px/1 var(--f-display);text-align:center;font-variant-numeric:tabular-nums;-moz-appearance:textfield;appearance:textfield}',
    '.at-points-input::-webkit-outer-spin-button,.at-points-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.at-points-input:hover{border-color:#6b553f}',
    '.at-points-input:focus-visible{outline:2px solid var(--ember);outline-offset:2px;border-color:var(--ember)}',
    '.at-points-max{color:var(--mute);font-size:12.5px;white-space:nowrap}',
    '.at-points .at-meter{margin:0 0 8px}',
    '.at-points-hint{margin:0;color:var(--mute);font-size:12.5px;line-height:1.45}',

    /* боссы */
    '.at-rule{margin:0 0 10px;color:var(--mute);font-size:12.5px;line-height:1.45;max-width:92ch}',
    '.at-rule b{color:var(--ink-dim);font-weight:600}',
    '.at-bosses{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:stretch}',
    '.at-boss{position:relative;min-width:0;display:flex;flex-direction:column;gap:8px;padding:11px 12px 12px 14px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#19130f 0%,#15100d 100%);overflow-wrap:anywhere}',
    '.at-boss::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;border-radius:3px 0 0 3px;background:linear-gradient(180deg,var(--blood) 0%,rgba(74,58,43,.5) 100%)}',
    '.at-boss.is-dead{border-color:rgba(143,191,106,.32);background:linear-gradient(180deg,#18160f 0%,#14120e 100%)}',
    '.at-boss.is-dead::before{background:linear-gradient(180deg,var(--ok) 0%,rgba(143,191,106,.25) 100%)}',
    '.at-boss-head{display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px 8px}',
    '.at-boss-name{margin:0;min-width:0;flex:1 1 150px;font:400 15.5px/1.25 var(--f-display);letter-spacing:.01em;color:var(--ink)}',
    '.at-chip{flex:none;display:inline-block;padding:1px 7px;border:1px solid var(--line-2);border-radius:2px;font:600 11px/1.6 var(--f-body);white-space:nowrap}',
    '.at-chip-early{color:#e7a38f;border-color:rgba(192,71,58,.55);background:rgba(192,71,58,.12)}',
    '.at-chip-go{color:var(--ok);border-color:rgba(143,191,106,.55);background:rgba(143,191,106,.12)}',
    '.at-boss-info{margin:0;display:flex;flex-direction:column;gap:5px}',
    '.at-boss-row{display:grid;grid-template-columns:58px minmax(0,1fr);gap:2px 8px;align-items:baseline;margin:0}',
    '.at-boss-row dt{color:var(--brass);font:600 10.5px/1.5 var(--f-body);letter-spacing:.02em;white-space:nowrap}',
    '.at-boss-row dd{margin:0;min-width:0;color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.at-boss-foot{margin-top:auto;padding-top:2px;display:flex}',
    '.at-kill{--at-tog-c:var(--ember);--at-tog-b:rgba(255,138,61,.6);--at-tog-bg:rgba(255,138,61,.14);display:inline-flex;align-items:center;gap:6px;min-height:32px;margin:0;padding:5px 11px;border:1px solid var(--line-2);border-radius:2px;background:#14100d;color:var(--ink-dim);font:600 12.5px/1.2 var(--f-body);cursor:pointer;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.at-kill:hover{border-color:var(--ember);color:var(--ink)}',
    '.at-kill:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',

    /* адаптив */
    '@media (max-width:1000px){.at-bosses{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@media (max-width:900px){.at-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:860px){.at-tiers{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@media (max-width:640px){',
    '  .at-bosses{grid-template-columns:1fr}',
    '  .at-body{padding:12px 10px 14px}',
    '  .at-details > summary{padding:10px 10px;font-size:14.5px}',
    '  .at-sum-count{font-size:11.5px}',
    '}',
    '@media (max-width:520px){',
    '  .at-tog-txt{display:none}',
    '  .at-tog-short{display:inline}',
    '  .at-tog{padding:4px 4px;gap:3px;font-size:10px}',
    '  .at-tier{padding:7px 6px 8px}',
    '  .at-box{width:10px;height:10px}',
    '}',
    '@media (max-width:420px){',
    '  .at-tiers{gap:6px}',
    '  .at-tier{padding:7px 6px 8px}',
    '  .at-tier-num{font-size:20px}',
    '  .at-tier-grp{font-size:9px;letter-spacing:.03em}',
    '  .at-boss-row{grid-template-columns:54px minmax(0,1fr);gap:2px 7px}',
    '  .at-step{width:28px;height:36px}',
    '  .at-points-input{width:68px;height:36px;font-size:20px}',
    '}',
    '@media (max-width:380px){.at-tog{font-size:10px;padding:4px 3px;gap:2px}}',
    '@media (max-width:339px){.at-tiers{grid-template-columns:1fr}}'
  ].join('\n');

  /* ======================= ХРАНИЛИЩЕ ======================= */
  var store = {};          /* { buildId: { tiers, atlasPoints, bosses } } */
  var activeId = '';

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  function clampInt(v, lo, hi) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) n = lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function emptyRec() { return { tiers: {}, atlasPoints: 0, bosses: {} }; }

  function sanitizeRec(raw) {
    var out = emptyRec();
    if (!isObj(raw)) return out;
    var t, i, k, src, rec, any;
    if (isObj(raw.tiers)) {
      for (t = 1; t <= TIER_COUNT; t++) {
        src = raw.tiers[String(t)];
        if (!isObj(src)) continue;
        rec = { passed: false, boss: false, stock: false, tablet: false };
        any = false;
        for (i = 0; i < TIER_KEYS.length; i++) {
          k = TIER_KEYS[i];
          if (src[k] === true) { rec[k] = true; any = true; }
        }
        if (any) out.tiers[String(t)] = rec;
      }
    }
    if (typeof raw.atlasPoints === 'number' && isFinite(raw.atlasPoints)) {
      out.atlasPoints = clampInt(raw.atlasPoints, 0, POINTS_MAX);
    }
    if (isObj(raw.bosses)) {
      for (i = 0; i < BOSSES.length; i++) {
        if (raw.bosses[BOSSES[i].id] === true) out.bosses[BOSSES[i].id] = true;
      }
    }
    return out;
  }

  function readStore() {
    var out = {};
    var raw = null, parsed = null;
    try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) return out;
    try { parsed = JSON.parse(raw); } catch (e) { return out; }
    if (!isObj(parsed)) return out;
    Object.keys(parsed).forEach(function (id) {
      if (!id || !isObj(parsed[id])) return;
      out[id] = sanitizeRec(parsed[id]);
    });
    return out;
  }

  function saveStore() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  function recView() {
    return isObj(store[activeId]) ? store[activeId] : emptyRec();
  }

  function rec() {
    if (!isObj(store[activeId])) store[activeId] = emptyRec();
    if (!isObj(store[activeId].tiers)) store[activeId].tiers = {};
    if (!isObj(store[activeId].bosses)) store[activeId].bosses = {};
    return store[activeId];
  }

  function currentBuildId() {
    try {
      if (App && typeof App.getData === 'function') {
        var d = App.getData();
        if (d && typeof d.id === 'string' && d.id) return d.id;
      }
    } catch (e) {}
    try {
      if (App && typeof App.getActiveBuild === 'function') {
        var b = App.getActiveBuild();
        if (b && typeof b.id === 'string' && b.id) return b.id;
      }
    } catch (e) {}
    return 'default';
  }

  function currentLevel() {
    try {
      if (App && typeof App.getLevel === 'function') {
        var lv = Number(App.getLevel());
        if (isFinite(lv)) return lv;
      }
    } catch (e) {}
    return 1;
  }

  /* ======================= DOM ======================= */
  var panel = null;
  var detailsEl = null;
  var els = {};
  var tierRefs = {};
  var bossRefs = [];

  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function groupOf(t) {
    if (t <= 5) return { cls: 'at-g-white', label: 'белый' };
    if (t <= 10) return { cls: 'at-g-yellow', label: 'жёлтый' };
    if (t <= 15) return { cls: 'at-g-red', label: 'красный' };
    return { cls: 'at-g-cor', label: 'осквернённый' };
  }

  function thresholdText(b) {
    var parts = [];
    if (b.lvl > 0) parts.push('уровень ' + b.lvl + '+');
    if (b.tiers > 0) parts.push('пройдено тиров ' + b.tiers + '+');
    return 'Ориентир: ' + parts.join(' и ');
  }

  function buildHint() {
    var p = el('p', 'at-hint');
    p.innerHTML = '<b>Могучие боссы</b> дают Путевой камень уровнем выше; <b>16-й тир</b> — осквернением 15-го; 3 камня → 1 на верстаке. <b>Плитки</b> — в Машину картоходца; в <b>крепостях Предтеч</b> — очки пассивок Атласа.';
    return p;
  }

  function buildTierCard(t) {
    var g = groupOf(t);
    var card = el('article', 'at-tier ' + g.cls);
    card.setAttribute('data-tier', String(t));
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', 'Тир ' + t + ', ' + g.label);

    var top = el('div', 'at-tier-top');
    top.appendChild(el('span', 'at-tier-num', String(t)));
    top.appendChild(el('span', 'at-tier-grp', g.label));
    card.appendChild(top);

    var togs = el('div', 'at-togs');
    var btns = {};
    TOGGLES.forEach(function (tg) {
      var btn = el('button', 'at-tog at-tog-' + tg.key);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', 'false');
      var full = 'Тир ' + t + ' · ' + tg.full;
      btn.title = full;
      btn.setAttribute('aria-label', full);
      var box = el('i', 'at-box');
      box.setAttribute('aria-hidden', 'true');
      btn.appendChild(box);
      btn.appendChild(el('span', 'at-tog-txt', tg.label));
      btn.appendChild(el('span', 'at-tog-short', tg.short));
      btn.addEventListener('click', function () { toggleTier(t, tg.key); });
      btns[tg.key] = btn;
      togs.appendChild(btn);
    });
    card.appendChild(togs);
    tierRefs[String(t)] = { card: card, btns: btns };
    return card;
  }

  function buildRow(label, text) {
    var row = el('div', 'at-boss-row');
    row.appendChild(el('dt', null, label));
    row.appendChild(el('dd', null, text));
    return row;
  }

  function buildBossCard(b) {
    var card = el('article', 'at-boss');
    card.setAttribute('data-boss', b.id);

    var head = el('div', 'at-boss-head');
    head.appendChild(el('h3', 'at-boss-name', b.name));
    var chip = el('span', 'at-chip at-chip-early', 'рано');
    chip.title = thresholdText(b);
    head.appendChild(chip);
    card.appendChild(head);

    var info = el('dl', 'at-boss-info');
    info.appendChild(buildRow('Где/вход', b.where));
    info.appendChild(buildRow('Награда', b.reward));
    card.appendChild(info);

    var foot = el('div', 'at-boss-foot');
    var kill = el('button', 'at-kill');
    kill.type = 'button';
    kill.setAttribute('aria-pressed', 'false');
    kill.setAttribute('aria-label', b.name + ': убит');
    kill.title = 'Отметить, что босс убит';
    var box = el('i', 'at-box');
    box.setAttribute('aria-hidden', 'true');
    kill.appendChild(box);
    kill.appendChild(el('span', null, 'Убит'));
    kill.addEventListener('click', function () { toggleBoss(b.id); });
    foot.appendChild(kill);
    card.appendChild(foot);

    bossRefs.push({ card: card, chip: chip, kill: kill, data: b });
    return card;
  }

  function buildShell() {
    panel = el('section', 'slot-panel at-panel');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', TITLE_ID);

    var head = el('div', 'sec-head');
    var h2 = el('h2', null, 'Атлас и боссы');
    h2.id = TITLE_ID;
    head.appendChild(h2);
    head.appendChild(el('span', 'meta', 'прогресс эндгейма'));
    panel.appendChild(head);

    detailsEl = el('details', 'at-details');
    detailsEl.id = DETAILS_ID;

    var summary = el('summary');
    summary.appendChild(el('span', 'at-sum-main', 'Атлас и боссы · прогресс эндгейма'));
    els.sumCount = el('span', 'at-sum-count', 'тиры 0/' + TIER_COUNT + ' · боссы 0/' + BOSSES.length);
    els.sumCount.id = 'at-sum-count';
    summary.appendChild(els.sumCount);
    detailsEl.appendChild(summary);

    var body = el('div', 'at-body');
    body.id = BODY_ID;

    /* --- 1. тиры --- */
    var secTiers = el('div', 'at-sec at-sec-tiers');
    secTiers.appendChild(el('div', 'at-kicker', 'Атлас: тиры 1–16'));

    var progT = el('div', 'at-prog');
    var lineT = el('div', 'at-prog-line');
    var spanT = el('span');
    spanT.appendChild(doc.createTextNode('Пройдено тиров: '));
    els.tiersCount = el('b', null, '0 из ' + TIER_COUNT);
    els.tiersCount.id = 'at-tiers-count';
    spanT.appendChild(els.tiersCount);
    lineT.appendChild(spanT);
    els.tiersPct = el('span', 'at-prog-pct', '0%');
    els.tiersPct.id = 'at-tiers-pct';
    lineT.appendChild(els.tiersPct);
    progT.appendChild(lineT);

    els.tiersMeter = el('div', 'at-meter');
    els.tiersMeter.id = 'at-tiers-meter';
    els.tiersMeter.setAttribute('role', 'progressbar');
    els.tiersMeter.setAttribute('aria-label', 'Пройдено тиров');
    els.tiersMeter.setAttribute('aria-valuemin', '0');
    els.tiersMeter.setAttribute('aria-valuemax', String(TIER_COUNT));
    els.tiersMeter.setAttribute('aria-valuenow', '0');
    els.tiersBar = el('i');
    els.tiersMeter.appendChild(els.tiersBar);
    progT.appendChild(els.tiersMeter);
    secTiers.appendChild(progT);

    var grid = el('div', 'at-tiers');
    grid.id = 'at-tiers';
    for (var t = 1; t <= TIER_COUNT; t++) grid.appendChild(buildTierCard(t));
    secTiers.appendChild(grid);
    secTiers.appendChild(buildHint());
    body.appendChild(secTiers);

    /* --- 2. очки пассивок Атласа --- */
    var secPoints = el('div', 'at-sec at-sec-points');
    secPoints.appendChild(el('div', 'at-kicker', 'Очки пассивок Атласа'));
    var points = el('div', 'at-points');

    var topP = el('div', 'at-points-top');
    var labelP = el('label', 'at-points-label', 'Сколько очков уже взял');
    labelP.setAttribute('for', 'at-points');
    topP.appendChild(labelP);

    var ctrl = el('div', 'at-points-ctrl');
    els.pointsMinus = el('button', 'at-step', '−');
    els.pointsMinus.type = 'button';
    els.pointsMinus.setAttribute('aria-label', 'На 1 очко меньше');
    els.pointsMinus.title = 'Минус 1';
    els.pointsInput = el('input', 'at-points-input');
    els.pointsInput.type = 'number';
    els.pointsInput.id = 'at-points';
    els.pointsInput.min = '0';
    els.pointsInput.max = String(POINTS_MAX);
    els.pointsInput.step = '1';
    els.pointsInput.value = '0';
    els.pointsInput.setAttribute('inputmode', 'numeric');
    els.pointsInput.setAttribute('autocomplete', 'off');
    els.pointsInput.setAttribute('aria-describedby', 'at-points-hint');
    els.pointsPlus = el('button', 'at-step', '+');
    els.pointsPlus.type = 'button';
    els.pointsPlus.setAttribute('aria-label', 'На 1 очко больше');
    els.pointsPlus.title = 'Плюс 1';
    ctrl.appendChild(els.pointsMinus);
    ctrl.appendChild(els.pointsInput);
    ctrl.appendChild(els.pointsPlus);
    ctrl.appendChild(el('span', 'at-points-max', 'из ' + POINTS_MAX));
    topP.appendChild(ctrl);
    points.appendChild(topP);

    var lineP = el('div', 'at-prog-line');
    var spanP = el('span');
    spanP.appendChild(doc.createTextNode('Взято очков: '));
    els.pointsText = el('b', null, '0 / ' + POINTS_MAX);
    els.pointsText.id = 'at-points-text';
    spanP.appendChild(els.pointsText);
    lineP.appendChild(spanP);
    els.pointsPct = el('span', 'at-prog-pct', '0%');
    els.pointsPct.id = 'at-points-pct';
    lineP.appendChild(els.pointsPct);
    points.appendChild(lineP);

    els.pointsMeter = el('div', 'at-meter');
    els.pointsMeter.id = 'at-points-meter';
    els.pointsMeter.setAttribute('role', 'progressbar');
    els.pointsMeter.setAttribute('aria-label', 'Очки пассивок Атласа');
    els.pointsMeter.setAttribute('aria-valuemin', '0');
    els.pointsMeter.setAttribute('aria-valuemax', String(POINTS_MAX));
    els.pointsMeter.setAttribute('aria-valuenow', '0');
    els.pointsBar = el('i');
    els.pointsMeter.appendChild(els.pointsBar);
    points.appendChild(els.pointsMeter);

    var hintP = el('p', 'at-points-hint', 'В основном древе — 70 очков, ещё есть в специализациях.');
    hintP.id = 'at-points-hint';
    points.appendChild(hintP);
    secPoints.appendChild(points);
    body.appendChild(secPoints);

    /* --- 3. верховные боссы --- */
    var secBosses = el('div', 'at-sec at-sec-bosses');
    secBosses.appendChild(el('div', 'at-kicker', 'Верховные боссы'));

    var progB = el('div', 'at-prog');
    var lineB = el('div', 'at-prog-line');
    var spanB = el('span');
    spanB.appendChild(doc.createTextNode('Убито: '));
    els.bossCount = el('b', null, '0 из ' + BOSSES.length);
    els.bossCount.id = 'at-boss-count';
    spanB.appendChild(els.bossCount);
    lineB.appendChild(spanB);
    els.bossPct = el('span', 'at-prog-pct', '0%');
    els.bossPct.id = 'at-boss-pct';
    lineB.appendChild(els.bossPct);
    progB.appendChild(lineB);

    els.bossMeter = el('div', 'at-meter');
    els.bossMeter.id = 'at-boss-meter';
    els.bossMeter.setAttribute('role', 'progressbar');
    els.bossMeter.setAttribute('aria-label', 'Убито верховных боссов');
    els.bossMeter.setAttribute('aria-valuemin', '0');
    els.bossMeter.setAttribute('aria-valuemax', String(BOSSES.length));
    els.bossMeter.setAttribute('aria-valuenow', '0');
    els.bossBar = el('i');
    els.bossMeter.appendChild(els.bossBar);
    progB.appendChild(els.bossMeter);
    secBosses.appendChild(progB);

    var rule = el('p', 'at-rule');
    rule.innerHTML = '<b>Ориентир:</b> чип «рано» — пока уровень персонажа или число пройденных тиров ниже порога босса; порог — в подсказке к чипу.';
    secBosses.appendChild(rule);

    var bossGrid = el('div', 'at-bosses');
    bossGrid.id = 'at-bosses';
    BOSSES.forEach(function (b) { bossGrid.appendChild(buildBossCard(b)); });
    secBosses.appendChild(bossGrid);
    body.appendChild(secBosses);

    detailsEl.appendChild(body);
    panel.appendChild(detailsEl);
    return panel;
  }

  /* ======================= ДЕЙСТВИЯ ======================= */
  function toggleTier(t, key) {
    var r = rec();
    var id = String(t);
    var cur = isObj(r.tiers[id]) ? r.tiers[id] : { passed: false, boss: false, stock: false, tablet: false };
    var next = { passed: cur.passed === true, boss: cur.boss === true, stock: cur.stock === true, tablet: cur.tablet === true };
    next[key] = !next[key];
    var any = next.passed || next.boss || next.stock || next.tablet;
    if (any) r.tiers[id] = next;
    else delete r.tiers[id];
    saveStore();
    refresh();
  }

  function toggleBoss(id) {
    var r = rec();
    if (r.bosses[id] === true) delete r.bosses[id];
    else r.bosses[id] = true;
    saveStore();
    refresh();
  }

  function setPoints(value, fromInput) {
    if (!panel) return;
    var pts = clampInt(value, 0, POINTS_MAX);
    var r = rec();
    if (r.atlasPoints !== pts) { r.atlasPoints = pts; saveStore(); }
    if (!fromInput) els.pointsInput.value = String(pts);
    refresh();
  }

  function normalizePoints() {
    if (!panel) return;
    var raw = els.pointsInput.value;
    var n = raw === '' ? 0 : Number(raw);
    setPoints(n, false);
  }

  /* ======================= ОТРИСОВКА СОСТОЯНИЯ ======================= */
  function refresh() {
    if (!panel) return;
    var r = recView();
    var level = currentLevel();
    var t, i, k, refs, tr, on;

    var passedCount = 0;
    for (t = 1; t <= TIER_COUNT; t++) {
      tr = isObj(r.tiers[String(t)]) ? r.tiers[String(t)] : null;
      var passed = !!(tr && tr.passed === true);
      if (passed) passedCount++;
      refs = tierRefs[String(t)];
      if (!refs) continue;
      refs.card.classList.toggle('is-passed', passed);
      for (i = 0; i < TIER_KEYS.length; i++) {
        k = TIER_KEYS[i];
        on = !!(tr && tr[k] === true);
        if (refs.btns[k].getAttribute('aria-pressed') !== (on ? 'true' : 'false')) {
          refs.btns[k].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
      }
    }

    var tPct = Math.round(passedCount / TIER_COUNT * 100);
    els.tiersCount.textContent = passedCount + ' из ' + TIER_COUNT;
    els.tiersPct.textContent = tPct + '%';
    els.tiersBar.style.width = (passedCount / TIER_COUNT * 100) + '%';
    els.tiersMeter.setAttribute('aria-valuenow', String(passedCount));
    els.tiersMeter.classList.toggle('is-full', passedCount >= TIER_COUNT);

    /* очки */
    var pts = clampInt(r.atlasPoints, 0, POINTS_MAX);
    var pPct = Math.round(pts / POINTS_MAX * 100);
    els.pointsText.textContent = pts + ' / ' + POINTS_MAX;
    els.pointsPct.textContent = pPct + '%';
    els.pointsBar.style.width = (pts / POINTS_MAX * 100) + '%';
    els.pointsMeter.setAttribute('aria-valuenow', String(pts));
    els.pointsMeter.classList.toggle('is-full', pts >= POINTS_MAX);
    if (doc.activeElement !== els.pointsInput) {
      var want = String(pts);
      if (els.pointsInput.value !== want) els.pointsInput.value = want;
    }

    /* боссы */
    var killed = 0;
    for (i = 0; i < bossRefs.length; i++) {
      refs = bossRefs[i];
      var b = refs.data;
      var dead = r.bosses[b.id] === true;
      if (dead) killed++;
      refs.card.classList.toggle('is-dead', dead);
      if (refs.kill.getAttribute('aria-pressed') !== (dead ? 'true' : 'false')) {
        refs.kill.setAttribute('aria-pressed', dead ? 'true' : 'false');
      }
      var canGo = !(level < b.lvl || passedCount < b.tiers);
      var chipText = canGo ? 'можно идти' : 'рано';
      var chipCls = 'at-chip ' + (canGo ? 'at-chip-go' : 'at-chip-early');
      if (refs.chip.textContent !== chipText) refs.chip.textContent = chipText;
      if (refs.chip.className !== chipCls) refs.chip.className = chipCls;
    }

    var bPct = Math.round(killed / BOSSES.length * 100);
    els.bossCount.textContent = killed + ' из ' + BOSSES.length;
    els.bossPct.textContent = bPct + '%';
    els.bossBar.style.width = (killed / BOSSES.length * 100) + '%';
    els.bossMeter.setAttribute('aria-valuenow', String(killed));
    els.bossMeter.classList.toggle('is-full', killed >= BOSSES.length);

    els.sumCount.textContent = 'тиры ' + passedCount + '/' + TIER_COUNT + ' · боссы ' + killed + '/' + BOSSES.length;
  }

  /* ======================= МОНТАЖ И ИНИЦИАЛИЗАЦИЯ ======================= */
  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function mount() {
    if (doc.getElementById(PANEL_ID)) return;
    var slot = doc.getElementById('slot-footer');
    if (!slot) return;
    slot.appendChild(buildShell());
  }

  function bindPoints() {
    els.pointsInput.addEventListener('input', function () {
      var raw = els.pointsInput.value;
      if (raw === '') { setPoints(0, true); return; }
      var n = Number(raw);
      if (!isFinite(n)) return;
      setPoints(n, true);
    });
    els.pointsInput.addEventListener('change', normalizePoints);
    els.pointsInput.addEventListener('blur', normalizePoints);
    els.pointsMinus.addEventListener('click', function () { setPoints(rec().atlasPoints - 1, false); });
    els.pointsPlus.addEventListener('click', function () { setPoints(rec().atlasPoints + 1, false); });
  }

  function init() {
    injectStyle();
    store = readStore();
    activeId = currentBuildId();
    mount();
    if (!panel) return;
    bindPoints();
    if (App && typeof App.on === 'function') {
      App.on('render', refresh);
      App.on('build', function () {
        activeId = currentBuildId();
        refresh();
      });
    }
    refresh();
    window.BuildAtlas = { panel: panel, refresh: refresh, storageKey: STORAGE_KEY };
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
