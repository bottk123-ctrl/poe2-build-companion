/* features/death-log.js — панель «Дневник смертей» в #slot-aside («почему я умираю»).
 *
 * Хранит смерти активного билда в localStorage `poe2-deaths-v1` — массив
 * [{id, ts, zone, act, cause, note, buildId}], последние 300 записей.
 * Сводка и список фильтруются по активному билду (BuildApp.getActiveBuild().id).
 * Зона/акт при открытии формы подтягиваются из /api/auto (3 с, AbortController),
 * при неудаче — «зона не определилась», запись всё равно доступна.
 * Советы по причинам учитывают уровень (BuildApp.getLevel()) и штраф резистов.
 *
 * Только window.BuildApp (v2) и слот #slot-aside; стили внутри JS, разметка
 * index.html не меняется. Панель монтируется через appendChild и приложением
 * не перерисовывается. Подключается после app.js.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'poe2-deaths-v1';
  var STYLE_ID = 'dl-style';
  var PANEL_ID = 'dl-panel';
  var MAX_RECORDS = 300;
  var LIST_LIMIT = 5;
  var BARS_LIMIT = 5;
  var NOTE_LIMIT = 160;
  var WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  var FETCH_TIMEOUT = 3000;
  var WHERE_FRESH_MS = 20000;
  var REMOTE_BASE = 'http://127.0.0.1:8765';
  var CLEAR_QUESTION = 'Очистить дневник смертей?';
  var EMPTY_TEXT = 'Пока пусто. Умер — нажми „Я умер“, и я подскажу, что чинить.';

  var CAUSES = [
    'Огонь',
    'Холод',
    'Молния',
    'Хаос',
    'Толпа / физ. урон',
    'Босс',
    'Ловушка / комната',
    'Кончились фляги / ресурсы',
    'Другое'
  ];
  var ALIASES = {
    'fire': 'Огонь', 'огонь': 'Огонь', 'огня': 'Огонь',
    'cold': 'Холод', 'холод': 'Холод', 'холода': 'Холод', 'заморозка': 'Холод',
    'lightning': 'Молния', 'молния': 'Молния', 'молнии': 'Молния', 'шок': 'Молния',
    'chaos': 'Хаос', 'хаос': 'Хаос', 'яд': 'Хаос', 'poison': 'Хаос',
    'crowd': 'Толпа / физ. урон', 'phys': 'Толпа / физ. урон', 'физ': 'Толпа / физ. урон', 'толпа': 'Толпа / физ. урон',
    'boss': 'Босс', 'босс': 'Босс',
    'trap': 'Ловушка / комната', 'ловушка': 'Ловушка / комната', 'комната': 'Ловушка / комната',
    'flasks': 'Кончились фляги / ресурсы', 'фляги': 'Кончились фляги / ресурсы', 'ресурсы': 'Кончились фляги / ресурсы', 'мана': 'Кончились фляги / ресурсы',
    'other': 'Другое', 'другое': 'Другое', 'др': 'Другое'
  };
  var CAUSE_BY_LOWER = {};
  CAUSES.forEach(function (c) { CAUSE_BY_LOWER[c.toLowerCase()] = c; });

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.dl-panel .sec-head{margin-bottom:10px}',
    '.dl-panel [hidden]{display:none !important}',
    '.dl-summary{margin:0 0 12px}',
    '.dl-total{margin:0;font-size:14px;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
    '.dl-total b{color:#f2b7ab;font-weight:600}',
    '.dl-top{margin:3px 0 0;font-size:14px;line-height:1.45;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.dl-top b{color:var(--ink);font-weight:600}',
    '.dl-empty{margin:0;color:var(--mute);font-size:13.5px;line-height:1.5}',
    '.dl-tip{margin:9px 0 0;padding:8px 11px 9px;border:1px solid var(--line);border-left:2px solid var(--blood);border-radius:2px;',
    '  background:linear-gradient(90deg,rgba(192,71,58,.09),rgba(192,71,58,.02) 70%,transparent)}',
    '.dl-tip-k{display:block;margin:0 0 2px;font:600 10.5px/1.4 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:#e7a38f}',
    '.dl-tip-t{margin:0;color:var(--ink-dim);font-size:13px;line-height:1.46;overflow-wrap:anywhere}',
    '.dl-bars{display:flex;flex-direction:column;gap:5px;margin:11px 0 0;padding-top:10px;border-top:1px solid var(--line)}',
    '.dl-bar-row{display:grid;grid-template-columns:minmax(0,43%) minmax(24px,1fr) auto;align-items:center;gap:8px;font-size:12px;line-height:1.3;color:var(--ink-dim)}',
    '.dl-bar-label{min-width:0;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.dl-bar-row:first-child .dl-bar-label{color:var(--ink)}',
    '.dl-bar-track{display:block;height:6px;background:#241c16;border-radius:1px;overflow:hidden}',
    '.dl-bar-fill{display:block;height:100%;min-width:3px;background:linear-gradient(90deg,var(--ember-deep),var(--ember));border-radius:1px}',
    '.dl-bar-row:first-child .dl-bar-fill{background:linear-gradient(90deg,var(--blood),var(--ember))}',
    '.dl-bar-val{font-variant-numeric:tabular-nums;color:var(--mute);white-space:nowrap}',
    '.dl-bar-row:first-child .dl-bar-val{color:var(--brass)}',
    '.dl-die{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:11px 14px;border:1px solid rgba(192,71,58,.7);border-radius:3px;',
    '  background:linear-gradient(180deg,rgba(192,71,58,.22),rgba(192,71,58,.07)),#17100e;color:#f6dcd5;',
    '  font:400 17px/1.2 var(--f-display);letter-spacing:.02em;text-align:left;cursor:pointer;',
    '  transition:border-color .2s ease,box-shadow .2s ease,background-color .2s ease,transform .15s ease}',
    '.dl-die-mark{flex:none;width:9px;height:9px;background:var(--blood);transform:rotate(45deg);box-shadow:0 0 12px rgba(192,71,58,.65)}',
    '.dl-die-label{flex:none}',
    '.dl-die-hint{margin-left:auto;font:400 11.5px/1.3 var(--f-body);letter-spacing:0;color:var(--ink-dim);text-align:right}',
    '.dl-die:hover{border-color:var(--blood);background:linear-gradient(180deg,rgba(192,71,58,.32),rgba(192,71,58,.1)),#1a1110;box-shadow:0 0 24px -10px rgba(192,71,58,.75)}',
    '.dl-die:active{transform:translateY(1px)}',
    '.dl-die:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.dl-form{display:flex;flex-direction:column;gap:9px;margin:0;padding:12px 13px 13px;border:1px solid var(--line-2);border-left:3px solid var(--blood);',
    '  border-radius:3px;background:linear-gradient(180deg,#191210,#14100d)}',
    '.dl-where{margin:0;font-size:12.5px;line-height:1.4;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.dl-where-k{color:var(--mute)}',
    '.dl-where-v{color:var(--brass);font-weight:500}',
    '.dl-where-v--mute{color:var(--mute);font-weight:400}',
    '.dl-kicker{display:block;margin:0 0 5px;font:600 11.5px/1.3 var(--f-body);letter-spacing:.06em;text-transform:uppercase;color:var(--brass)}',
    '.dl-chips{display:flex;flex-wrap:wrap;gap:5px}',
    '.dl-chip{padding:5px 9px;border:1px solid var(--line-2);border-radius:2px;background:#16110e;color:var(--ink-dim);',
    '  font:500 12.5px/1.25 var(--f-body);text-align:left;cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.dl-chip:hover{border-color:var(--ember);color:var(--ink)}',
    '.dl-chip[aria-pressed="true"]{border-color:var(--ember);background:var(--ember);color:#1a0f08;font-weight:600;box-shadow:0 0 16px -7px rgba(255,138,61,.8)}',
    '.dl-chip:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.dl-advice{margin:1px 0 0;padding:8px 10px 9px;border-left:2px solid var(--brass);border-radius:0 2px 2px 0;background:rgba(217,178,106,.06)}',
    '.dl-advice-k{display:block;margin:0 0 2px;font:600 10.5px/1.4 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--brass)}',
    '.dl-advice-t{margin:0;color:var(--ink-dim);font-size:13px;line-height:1.46;overflow-wrap:anywhere}',
    '.dl-note-label{display:flex;align-items:baseline;gap:6px;margin-top:1px;font:600 11.5px/1.3 var(--f-body);letter-spacing:.06em;text-transform:uppercase;color:var(--brass)}',
    '.dl-note-label span{font-weight:400;letter-spacing:0;text-transform:none;color:var(--mute);font-size:11.5px}',
    '.dl-note{width:100%;padding:8px 10px;border:1px solid var(--line-2);border-radius:2px;background:#110d0a;color:var(--ink);',
    '  font:400 13.5px/1.35 var(--f-body);outline:none}',
    '.dl-note::placeholder{color:var(--mute);opacity:.85}',
    '.dl-note:focus{border-color:var(--ember)}',
    '.dl-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:2px}',
    '.dl-save{padding:9px 16px;border:1px solid var(--ember);border-radius:2px;background:linear-gradient(180deg,var(--ember),var(--ember-deep));',
    '  color:#1a0f08;font:400 14px/1 var(--f-display);letter-spacing:.02em;cursor:pointer;transition:box-shadow .2s ease,transform .15s ease,filter .2s ease}',
    '.dl-save:hover:not(:disabled){box-shadow:0 0 22px -8px rgba(255,138,61,.85);filter:brightness(1.06)}',
    '.dl-save:active:not(:disabled){transform:translateY(1px)}',
    '.dl-save:disabled{background:#1d1611;border-color:var(--line-2);color:var(--mute);cursor:not-allowed;box-shadow:none;filter:none}',
    '.dl-cancel{padding:8px 12px;border:1px solid var(--line-2);border-radius:2px;background:none;color:var(--ink-dim);font:500 13px/1 var(--f-body);cursor:pointer;',
    '  transition:border-color .2s ease,color .2s ease}',
    '.dl-cancel:hover{border-color:var(--ember);color:var(--ember)}',
    '.dl-save:focus-visible,.dl-cancel:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.dl-list-wrap .kicker{margin:14px 0 2px}',
    '.dl-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}',
    '.dl-item{padding:8px 0 9px;border-bottom:1px solid var(--line)}',
    '.dl-item:last-child{border-bottom:0;padding-bottom:2px}',
    '.dl-item-top{display:flex;align-items:baseline;gap:8px}',
    '.dl-cause{display:inline-block;padding:0 7px;border:1px solid rgba(192,71,58,.55);border-radius:2px;background:rgba(192,71,58,.10);',
    '  color:#f0b3a5;font:600 11.5px/1.7 var(--f-body);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.dl-time{margin-left:auto;flex:none;color:var(--mute);font-size:12px;line-height:1.4;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.dl-place{margin:4px 0 0;color:var(--ink-dim);font-size:13px;line-height:1.4;overflow-wrap:anywhere}',
    '.dl-place--unknown{color:var(--mute)}',
    '.dl-note-text{margin:2px 0 0;color:var(--mute);font-size:12.5px;line-height:1.42;overflow-wrap:anywhere}',
    '.dl-clear{margin-top:10px;padding:7px 11px;font-size:12.5px}',
    '.dl-toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,10px);max-width:calc(100vw - 32px);padding:9px 15px;',
    '  border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:3px;background:#1c1512;color:var(--ink);',
    '  font:500 13.5px/1.4 var(--f-body);box-shadow:0 18px 40px -18px rgba(0,0,0,.95),0 0 24px -12px rgba(255,138,61,.5);',
    '  opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease;z-index:70}',
    '.dl-toast.is-on{opacity:1;transform:translate(-50%,0)}',
    '@media (max-width:900px){.dl-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:420px){.dl-die-hint{display:none}.dl-bar-row{grid-template-columns:minmax(0,44%) minmax(24px,1fr) auto;gap:6px}}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  var PANEL_HTML =
    '<section class="slot-panel dl-panel" id="' + PANEL_ID + '" aria-label="Дневник смертей">' +
      '<div class="sec-head"><h2>Дневник смертей</h2><span class="meta">почему я умираю</span></div>' +
      '<div class="dl-summary" id="dl-summary"></div>' +
      '<button type="button" class="dl-die" id="dl-die" aria-expanded="false" aria-controls="dl-form">' +
        '<span class="dl-die-mark" aria-hidden="true"></span>' +
        '<span class="dl-die-label">Я умер</span>' +
        '<span class="dl-die-hint">записать и разобрать</span>' +
      '</button>' +
      '<form class="dl-form" id="dl-form" hidden novalidate>' +
        '<p class="dl-where" id="dl-where" aria-live="polite"></p>' +
        '<div class="dl-field">' +
          '<span class="dl-kicker" id="dl-cause-label">Причина</span>' +
          '<div class="dl-chips" id="dl-chips" role="group" aria-labelledby="dl-cause-label"></div>' +
        '</div>' +
        '<div class="dl-advice" id="dl-advice" hidden>' +
          '<span class="dl-advice-k">Совет</span>' +
          '<p class="dl-advice-t" id="dl-advice-t"></p>' +
        '</div>' +
        '<label class="dl-note-label" for="dl-note">Заметка <span>необязательно</span></label>' +
        '<input class="dl-note" id="dl-note" type="text" maxlength="' + NOTE_LIMIT + '" placeholder="где/что случилось — по желанию" autocomplete="off">' +
        '<div class="dl-actions">' +
          '<button type="submit" class="dl-save" id="dl-save" disabled>Записать</button>' +
          '<button type="button" class="dl-cancel" id="dl-cancel">Отмена</button>' +
        '</div>' +
      '</form>' +
      '<div class="dl-list-wrap" id="dl-list-wrap"></div>' +
    '</section>';

  /* ======================= СОСТОЯНИЕ ======================= */
  var app = window.BuildApp || null;
  var panel = null, summaryEl = null, dieBtn = null, formEl = null, whereEl = null;
  var chipsEl = null, adviceEl = null, adviceTxtEl = null, noteEl = null, saveBtn = null;
  var cancelBtn = null, listWrap = null;

  var records = [];              /* все записи всех билдов */
  var activeId = 'default';
  var started = false;
  var formOpen = false;
  var selectedCause = '';
  var where = { status: 'idle', act: '', zone: '', at: 0 };
  var whereSeq = 0;
  var fetchCtrl = null;
  var fetchTimer = null;
  var toastEl = null;
  var toastTimer = null;
  var toastHideTimer = null;
  var lastSummaryHtml = '';
  var lastListHtml = '';

  /* ======================= HELPERS ======================= */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  function genId() {
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function getApp() {
    if (!app && window.BuildApp) app = window.BuildApp;
    return app;
  }

  function getActiveId() {
    var a = getApp();
    try {
      if (a && typeof a.getActiveBuild === 'function') {
        var b = a.getActiveBuild();
        if (b && b.id) return String(b.id);
      }
      if (a && typeof a.getData === 'function') {
        var d = a.getData();
        if (d && d.id) return String(d.id);
      }
    } catch (e) {}
    return 'default';
  }

  function getLevel() {
    var a = getApp();
    try {
      var l = a && typeof a.getLevel === 'function' ? +a.getLevel() : 1;
      return isFinite(l) && l > 0 ? l : 1;
    } catch (e) { return 1; }
  }

  /* Штраф к стихийным резистам по уровню: 16→−10, 33→−20, 45→−30, 54→−40, 60→−50, 65→−60. */
  function penalty(level) {
    level = Math.round(+level || 1);
    if (level <= 15) return 0;
    if (level <= 32) return 10;
    if (level <= 44) return 20;
    if (level <= 53) return 30;
    if (level <= 59) return 40;
    if (level <= 64) return 50;
    return 60;
  }
  function penaltyLabel(level) {
    var p = penalty(level);
    return p ? '−' + p + '%' : '0%';
  }

  function advice(cause, level) {
    var pen = penaltyLabel(level);
    switch (cause) {
      case 'Огонь':
        if (level >= 54) {
          return 'Огонь-рез до 75% (с 54 ур. — лучше 80%: он же защищает от самоподжога „Адского шага“). Штраф твоего уровня: ' + pen + '.';
        }
        return 'Огонь-рез до 75% — держи кап, добирай шмотом, рунами и узлами дерева. Штраф твоего уровня: ' + pen + '.';
      case 'Холод':
        return 'Холод-рез до 75% — заморозка убивает; штраф уровня ' + pen + '. Растапливающий оберег против заморозки.';
      case 'Молния':
        return 'Молния-рез до 75% (штраф уровня ' + pen + '); шок усиливает получаемый урон — не стой в шок-лужах.';
      case 'Хаос':
        return 'Хаос-рез хотя бы 0%+: добавь на кольца/амулет/руны, если часто умираешь от яда/хаоса.';
      case 'Толпа / физ. урон':
        return 'Больше жизни и брони/уклонения; „Вихрь“ — крутись и двигайся, не стой в толпе; проверь флягу жизни (качество).';
      case 'Босс':
        return 'Перечитай блок „Боссы и опасности“ своего этапа в „Сейчас“; перед боссом — чек-лист „Перед боссом“; фляга 20+ качества.';
      case 'Ловушка / комната':
        return 'В Испытании Сехем следи за „Честью“ и избегай комнат с ловушками; в Испытаниях Хаоса выбирай меньшие штрафы.';
      case 'Кончились фляги / ресурсы':
        return 'Проверь заряд фляг и их качество; до 23 ур. следи за маной („Вечное движение“); не жми всё подряд.';
      default:
        return 'Запиши заметку, что случилось — по записям проще найти узкое место.';
    }
  }

  function resolveCause(v) {
    if (v == null) return 'Другое';
    var s = String(v).trim();
    if (!s) return 'Другое';
    if (CAUSES.indexOf(s) >= 0) return s;
    var low = s.toLowerCase();
    if (CAUSE_BY_LOWER[low]) return CAUSE_BY_LOWER[low];
    if (ALIASES[low]) return ALIASES[low];
    return 'Другое';
  }

  function normAct(a) {
    if (a == null) return '';
    var s = String(a).trim().slice(0, 40);
    if (!s) return '';
    var m = /^(?:акт|act)\s*([1-6])$/i.exec(s);
    if (m) return 'Акт ' + m[1];
    return s;
  }

  /* ======================= STORAGE ======================= */
  function sanitizeRecord(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var ts = raw.ts;
    if (typeof ts === 'string') {
      var parsed = Date.parse(ts);
      ts = isFinite(parsed) ? parsed : +ts;
    }
    if (typeof ts !== 'number' || !isFinite(ts) || ts <= 0) ts = Date.now();
    var id = raw.id != null && String(raw.id).trim() ? String(raw.id).trim().slice(0, 48) : genId();
    var zone = typeof raw.zone === 'string' ? raw.zone.trim().slice(0, 80) : '';
    var act = typeof raw.act === 'string' ? normAct(raw.act) : '';
    var note = typeof raw.note === 'string' ? raw.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_LIMIT) : '';
    var buildId = raw.buildId != null && String(raw.buildId).trim() ? String(raw.buildId).trim().slice(0, 64) : 'default';
    return {
      id: id, ts: ts, zone: zone, act: act,
      cause: resolveCause(raw.cause), note: note, buildId: buildId
    };
  }

  function loadRecords() {
    var raw = null;
    try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) { return []; }
    if (!raw) return [];
    var arr;
    try { arr = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var r = sanitizeRecord(arr[i]);
      if (r) out.push(r);
    }
    if (out.length > MAX_RECORDS) out = out.slice(out.length - MAX_RECORDS);
    return out;
  }

  function writeRecords() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch (e) {}
  }

  function activeRecords() {
    var id = activeId || 'default';
    return records.filter(function (r) { return (r.buildId || 'default') === id; });
  }

  /* ======================= ВРЕМЯ И МЕСТО ======================= */
  function fmtTime(ts, now) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) return hm;
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + ' ' + hm;
  }

  function placeLabel(r) {
    var parts = [];
    if (r.act) parts.push(r.act);
    if (r.zone) parts.push(r.zone);
    if (!parts.length) return { text: 'зона неизвестна', unknown: true };
    return { text: parts.join(' · '), unknown: false };
  }

  /* ======================= СВОДКА ======================= */
  function buildSummaryHtml() {
    var recs = activeRecords();
    if (!recs.length) return '<p class="dl-empty">' + esc(EMPTY_TEXT) + '</p>';

    var now = Date.now();
    var weekAgo = now - WEEK_MS;
    var week = 0;
    var by = {};
    recs.forEach(function (r) {
      if (r.ts >= weekAgo) week++;
      by[r.cause] = (by[r.cause] || 0) + 1;
    });

    var stats = [];
    CAUSES.forEach(function (c, i) {
      if (by[c]) stats.push({ cause: c, n: by[c], i: i });
    });
    stats.sort(function (a, b) { return b.n - a.n || a.i - b.i; });

    var total = recs.length;
    var top = stats[0];
    var topPct = Math.round(top.n / total * 100);

    var h = '<p class="dl-total">Всего смертей: <b>' + total + '</b> · за 7 дней: <b>' + week + '</b></p>' +
      '<p class="dl-top">Чаще всего: <b>' + esc(top.cause) + '</b> — ' + top.n + ' ' +
        plural(top.n, 'раз', 'раза', 'раз') + ' (' + topPct + '%)</p>' +
      '<div class="dl-tip"><span class="dl-tip-k">Совет</span>' +
        '<p class="dl-tip-t">' + esc(advice(top.cause, getLevel())) + '</p></div>' +
      '<div class="dl-bars" role="list" aria-label="Смерти по причинам">';
    stats.slice(0, BARS_LIMIT).forEach(function (s) {
      var p = Math.round(s.n / total * 100);
      h += '<div class="dl-bar-row" role="listitem">' +
        '<span class="dl-bar-label">' + esc(s.cause) + '</span>' +
        '<span class="dl-bar-track" aria-hidden="true"><i class="dl-bar-fill" style="width:' + p + '%"></i></span>' +
        '<span class="dl-bar-val">' + s.n + ' · ' + p + '%</span>' +
        '</div>';
    });
    h += '</div>';
    return h;
  }

  function renderSummary() {
    if (!summaryEl) return;
    var h = buildSummaryHtml();
    if (h === lastSummaryHtml) return;
    lastSummaryHtml = h;
    summaryEl.innerHTML = h;
  }

  /* ======================= СПИСОК ======================= */
  function buildListHtml() {
    var recs = activeRecords();
    if (!recs.length) return '';
    var now = new Date();
    var recent = recs.map(function (r, i) { return { r: r, i: i }; })
      .sort(function (a, b) { return (b.r.ts - a.r.ts) || (b.i - a.i); })
      .slice(0, LIST_LIMIT)
      .map(function (x) { return x.r; });
    var cnt = recent.length < recs.length ? (recent.length + ' из ' + recs.length) : String(recent.length);
    var h = '<h3 class="kicker">Последние смерти <span class="cnt">' + cnt + '</span></h3><ol class="dl-list">';
    recent.forEach(function (r) {
      var place = placeLabel(r);
      h += '<li class="dl-item">' +
        '<div class="dl-item-top">' +
          '<span class="dl-cause">' + esc(r.cause) + '</span>' +
          '<span class="dl-time">' + esc(fmtTime(r.ts, now)) + '</span>' +
        '</div>' +
        '<div class="dl-place' + (place.unknown ? ' dl-place--unknown' : '') + '">' + esc(place.text) + '</div>' +
        (r.note ? '<p class="dl-note-text">' + esc(r.note) + '</p>' : '') +
        '</li>';
    });
    h += '</ol><button type="button" class="reset dl-clear" id="dl-clear">Очистить дневник</button>';
    return h;
  }

  function renderList() {
    if (!listWrap) return;
    var h = buildListHtml();
    if (h === lastListHtml) return;
    lastListHtml = h;
    listWrap.innerHTML = h;
  }

  /* ======================= ТОСТ ======================= */
  function showToast(text) {
    var layer = document.getElementById('slot-layer');
    if (!layer) return;
    if (!toastEl || !toastEl.parentNode) {
      toastEl = document.createElement('div');
      toastEl.className = 'dl-toast';
      toastEl.id = 'dl-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      layer.appendChild(toastEl);
    }
    if (toastHideTimer) { clearTimeout(toastHideTimer); toastHideTimer = null; }
    toastEl.textContent = text;
    /* перезапуск перехода, если тост уже показан */
    void toastEl.offsetWidth;
    toastEl.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastTimer = null;
      if (!toastEl) return;
      toastEl.classList.remove('is-on');
      toastHideTimer = setTimeout(function () {
        toastHideTimer = null;
        if (toastEl && !toastEl.classList.contains('is-on')) {
          if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
          toastEl = null;
        }
      }, 240);
    }, 2600);
  }

  /* ======================= ЗОНА / АКТ (/api/auto) ======================= */
  function autoUrl() {
    var a = getApp();
    try { return a && typeof a.isSync === 'function' && a.isSync() ? '/api/auto' : REMOTE_BASE + '/api/auto'; }
    catch (e) { return REMOTE_BASE + '/api/auto'; }
  }

  function cancelWhereFetch() {
    if (fetchTimer) { clearTimeout(fetchTimer); fetchTimer = null; }
    if (fetchCtrl) { try { fetchCtrl.abort(); } catch (e) {} fetchCtrl = null; }
  }

  function renderWhere() {
    if (!whereEl) return;
    var txt, mute = false;
    if (where.status === 'loading') { txt = 'смотрю лог игры…'; mute = true; }
    else if (where.status === 'ok') { txt = [where.act, where.zone].filter(Boolean).join(' · '); }
    else { txt = 'зона не определилась'; mute = true; }
    whereEl.innerHTML = '<span class="dl-where-k">Сейчас:</span> ' +
      '<span class="dl-where-v' + (mute ? ' dl-where-v--mute' : '') + '">' + esc(txt) + '</span>';
  }

  function fetchWhere(quiet) {
    var seq = ++whereSeq;
    cancelWhereFetch();

    function fail() {
      if (seq !== whereSeq || !formOpen) return;
      if (quiet) return; /* тихое обновление не затирает прошлую зону */
      where = { status: 'fail', act: '', zone: '', at: 0 };
      renderWhere();
    }

    if (typeof fetch !== 'function') { fail(); return; }

    var ctrl = null;
    try { if (typeof AbortController !== 'undefined') ctrl = new AbortController(); }
    catch (e) { ctrl = null; }
    var finished = false;
    fetchCtrl = ctrl;

    fetchTimer = setTimeout(function () {
      fetchTimer = null;
      if (finished) return;
      finished = true;
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      if (fetchCtrl === ctrl) fetchCtrl = null;
      fail();
    }, FETCH_TIMEOUT);

    var opts = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (ctrl) opts.signal = ctrl.signal;

    var p;
    try { p = fetch(autoUrl(), opts); }
    catch (e) {
      if (!finished) {
        finished = true;
        if (fetchTimer) { clearTimeout(fetchTimer); fetchTimer = null; }
        if (fetchCtrl === ctrl) fetchCtrl = null;
        fail();
      }
      return;
    }

    function cleanup() {
      if (fetchTimer) { clearTimeout(fetchTimer); fetchTimer = null; }
      if (fetchCtrl === ctrl) fetchCtrl = null;
    }

    Promise.resolve(p).then(function (res) {
      if (!res || !res.ok) throw new Error('http');
      return res.json();
    }).then(function (j) {
      if (finished) return;
      finished = true;
      cleanup();
      if (seq !== whereSeq || !formOpen) return;
      var act = normAct(j && j.act);
      var zone = (j && j.zone != null) ? String(j.zone).trim().slice(0, 80) : '';
      if (j && j.ok === true && (act || zone)) {
        where = { status: 'ok', act: act, zone: zone, at: Date.now() };
        renderWhere();
      } else {
        if (!quiet) {
          where = { status: 'fail', act: '', zone: '', at: 0 };
          renderWhere();
        }
      }
    }).catch(function () {
      if (finished) return;
      finished = true;
      cleanup();
      fail();
    });
  }

  /* ======================= ФОРМА ======================= */
  function syncChips() {
    if (!chipsEl) return;
    var btns = chipsEl.querySelectorAll('.dl-chip');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-cause') === selectedCause ? 'true' : 'false');
    }
  }

  function syncSave() {
    if (saveBtn) saveBtn.disabled = !selectedCause;
  }

  function syncAdvice() {
    if (!adviceEl || !adviceTxtEl) return;
    if (!selectedCause) {
      adviceEl.hidden = true;
      adviceTxtEl.textContent = '';
      return;
    }
    adviceTxtEl.textContent = advice(selectedCause, getLevel());
    adviceEl.hidden = false;
  }

  function openForm() {
    if (!formEl || formOpen) return;
    formOpen = true;
    selectedCause = '';
    if (noteEl) noteEl.value = '';
    syncChips();
    syncSave();
    syncAdvice();
    formEl.hidden = false;
    if (dieBtn) {
      dieBtn.hidden = true;
      dieBtn.setAttribute('aria-expanded', 'true');
    }
    if (where.status === 'ok' && Date.now() - where.at < WHERE_FRESH_MS) {
      renderWhere();
      fetchWhere(true); /* освежаем тихо, показываем кэш */
    } else {
      where = { status: 'loading', act: '', zone: '', at: 0 };
      renderWhere();
      fetchWhere(false);
    }
    setTimeout(function () {
      if (!formOpen || !chipsEl) return;
      var first = chipsEl.querySelector('.dl-chip');
      if (first && typeof first.focus === 'function') { try { first.focus({ preventScroll: true }); } catch (e) {} }
    }, 0);
  }

  function closeForm(focusBack) {
    if (!formEl) return;
    whereSeq++;
    cancelWhereFetch();
    formOpen = false;
    selectedCause = '';
    formEl.hidden = true;
    if (dieBtn) {
      dieBtn.hidden = false;
      dieBtn.setAttribute('aria-expanded', 'false');
      if (focusBack && typeof dieBtn.focus === 'function') { try { dieBtn.focus({ preventScroll: true }); } catch (e) {} }
    }
    syncChips();
    syncSave();
    syncAdvice();
  }

  function addRecord(cause, noteText) {
    var rec = {
      id: genId(),
      ts: Date.now(),
      zone: where.status === 'ok' ? where.zone : '',
      act: where.status === 'ok' ? where.act : '',
      cause: resolveCause(cause),
      note: String(noteText == null ? '' : noteText).replace(/\s+/g, ' ').trim().slice(0, NOTE_LIMIT),
      buildId: getActiveId()
    };
    records.push(rec);
    if (records.length > MAX_RECORDS) records = records.slice(records.length - MAX_RECORDS);
    writeRecords();
    closeForm(false);
    renderSummary();
    renderList();
    showToast('Записано: ' + rec.cause);
    if (dieBtn && typeof dieBtn.focus === 'function') { try { dieBtn.focus({ preventScroll: true }); } catch (e) {} }
  }

  function clearDiary() {
    var ok = false;
    try { ok = window.confirm(CLEAR_QUESTION); } catch (e) { ok = false; }
    if (!ok) return;
    var id = activeId || 'default';
    records = records.filter(function (r) { return (r.buildId || 'default') !== id; });
    writeRecords();
    renderSummary();
    renderList();
    showToast('Дневник смертей очищен');
  }

  /* ======================= РЕАКЦИЯ НА ПРИЛОЖЕНИЕ ======================= */
  function onAppChange() {
    var id = getActiveId();
    if (id !== activeId) {
      activeId = id;
      if (formOpen) closeForm(false);
      where = { status: 'idle', act: '', zone: '', at: 0 };
    }
    renderSummary();
    renderList();
    if (formOpen && selectedCause) syncAdvice();
  }

  function onStorage(e) {
    if (e && e.key !== STORAGE_KEY && e.key !== null) return;
    records = loadRecords();
    renderSummary();
    renderList();
    if (formOpen && selectedCause) syncAdvice();
  }

  /* ======================= МОНТАЖ ======================= */
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function mount() {
    if (panel && panel.parentNode) return true;
    var slot = document.getElementById('slot-aside');
    if (!slot) return false;
    injectStyle();

    var holder = document.createElement('div');
    holder.innerHTML = PANEL_HTML;
    panel = holder.firstChild;

    summaryEl = panel.querySelector('#dl-summary');
    dieBtn = panel.querySelector('#dl-die');
    formEl = panel.querySelector('#dl-form');
    whereEl = panel.querySelector('#dl-where');
    chipsEl = panel.querySelector('#dl-chips');
    adviceEl = panel.querySelector('#dl-advice');
    adviceTxtEl = panel.querySelector('#dl-advice-t');
    noteEl = panel.querySelector('#dl-note');
    saveBtn = panel.querySelector('#dl-save');
    cancelBtn = panel.querySelector('#dl-cancel');
    listWrap = panel.querySelector('#dl-list-wrap');

    CAUSES.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dl-chip';
      b.setAttribute('data-cause', c);
      b.setAttribute('aria-pressed', 'false');
      b.textContent = c;
      chipsEl.appendChild(b);
    });

    dieBtn.addEventListener('click', openForm);

    chipsEl.addEventListener('click', function (e) {
      var t = e.target;
      var chip = t && t.closest ? t.closest('.dl-chip') : null;
      if (!chip || !chipsEl.contains(chip)) return;
      selectedCause = chip.getAttribute('data-cause') || '';
      syncChips();
      syncSave();
      syncAdvice();
    });

    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!selectedCause) return;
      addRecord(selectedCause, noteEl ? noteEl.value : '');
    });

    cancelBtn.addEventListener('click', function () { closeForm(true); });

    formEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        closeForm(true);
      }
    });

    listWrap.addEventListener('click', function (e) {
      var t = e.target;
      var btn = t && t.closest ? t.closest('#dl-clear') : null;
      if (btn && listWrap.contains(btn)) clearDiary();
    });

    slot.appendChild(panel);
    return true;
  }

  /* ======================= СТАРТ ======================= */
  function start() {
    if (started) return true;
    var a = getApp();
    if (!a || typeof a.on !== 'function' || typeof a.getLevel !== 'function') return false;
    if (!document.getElementById('slot-aside')) return false;
    if (document.getElementById(PANEL_ID)) { started = true; return true; }
    started = true;

    records = loadRecords();
    activeId = getActiveId();
    if (!mount()) { started = false; return false; }

    a.on('render', onAppChange);
    a.on('build', onAppChange);
    window.addEventListener('storage', onStorage);

    renderSummary();
    renderList();

    window.BuildDeathLog = {
      panel: panel,
      open: openForm,
      close: function () { closeForm(false); },
      refresh: onAppChange
    };
    return true;
  }

  if (!start()) {
    var tries = 0;
    var boot = function () {
      if (start()) return;
      if (++tries < 40) setTimeout(boot, 50);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
