/* features/farm-journal.js — панель «Дневник фарма» в #slot-footer.
 *
 * Локальный учёт сессий фарма активного билда: способ, минуты, дивы, экзальты,
 * золото, камни/плитки и заметка. Хранит в localStorage `poe2-farm-journal-v1`:
 *   { "<buildId>": { sessions: [ {id, ts, strategy, minutes, div, ex, gold, shards, note} ] } }
 * У каждого билда свой дневник (до 200 последних сессий), битые данные чинятся
 * или отбрасываются. Доход в час считается только по введённым числам.
 *
 * Внутри панели — <details> (по умолчанию свёрнут): форма «Записать сессию»,
 * сводка, таблица по способам (сортировка по дивам/час, бейдж лучшего),
 * график по дням за 7 дней, последние сессии с удалением, очистка дневника
 * и качественное «Сравнение стратегий» из BuildApp.getData().FARMING.
 *
 * Только window.BuildApp (v2) и слот #slot-footer; index.html не меняется.
 * Стили встроены (префикс fj-), сети нет. Подключается после app.js.
 */
(function () {
  'use strict';

  var doc = document;
  var STORAGE_KEY = 'poe2-farm-journal-v1';
  var STYLE_ID = 'fj-style';
  var PANEL_ID = 'fj-panel';
  var MAX_SESSIONS = 200;
  var RECENT_LIMIT = 8;
  var CHART_DAYS = 7;
  var CHART_H = 60;
  var STRATEGY_MAX = 80;
  var NOTE_MAX = 140;
  var CLEAR_QUESTION = 'Очистить дневник фарма?';
  var WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  /* Запасной список для ручного ввода, когда у билда нет FARMING. */
  var FALLBACK_STRATEGIES = [
    'Атлас: быстрый клир', 'Разлом', 'Делириум', 'Ритуал', 'Экспедиция', 'Испытание Сехем', 'Испытание Хаоса'
  ];

  /* Качественная оценка способов из FARMING (1.0): без цифр прибыли.
     Ключи — название способа в нижнем регистре, ё → е. */
  var KNOW = {
    'атлас: быстрый клир': {
      risk: 'низкий',
      speed: 'высокая — пачки чистятся за секунды',
      loot: 'карты, башни Предтеч; Путевые камни — на сустейн',
      need: 'Путевые камни 1 тира+, стихии 75%, жизнь 1500+',
      verdict: 'новичку — проще всего'
    },
    'разлом': {
      risk: 'низкий',
      speed: 'очень высокая — волны под телепорт-удары',
      loot: 'кровь улья, дары утробы, осколки и кольца Разлома',
      need: 'Плитка Разлома или Разлом на карте; открытые планировки',
      verdict: 'для быстрого клира'
    },
    'делириум': {
      risk: 'средний',
      speed: 'высокая — туман густо спавнит монстров',
      loot: 'осколки Симулякра, жидкие эмоции',
      need: 'Зеркало Делириума (Плитка Делириума) и хороший клир пачек',
      verdict: 'бюджетный вход, нужен плотный клир'
    },
    'ритуал': {
      risk: 'средний',
      speed: 'высокая — возрождённые пачки чистятся разом',
      loot: 'предзнаменования, уникальные вещи',
      need: 'Плитка Ритуала или алтари Ритуала на карте',
      verdict: 'для быстрого клира'
    },
    'экспедиция': {
      risk: 'средний',
      speed: 'средняя — волны быстро, но темп задаёт взрывчатка',
      loot: 'руны, сплавы, журналы Экспедиции',
      need: 'Плитка Экспедиции или Журнал экспедиции; для Великих — Путевые камни 6+ тира',
      verdict: 'нужны вложения'
    },
    'испытание сехем': {
      risk: 'высокий',
      speed: 'средняя — быстрый клир экономит время, но честь не прощает пропусков',
      loot: 'уникальные реликвии и камни у Зарока, Вечного',
      need: 'Бария Джинна 75+ (4 этажа); 75% сопротивление чести на реликвиях',
      verdict: 'ради очков восхождения 7–8'
    },
    'испытание хаоса': {
      risk: 'высокий',
      speed: 'средняя — клир быстрый, но на боссах решают уклонения',
      loot: 'ядра душ',
      need: 'Начертанный Ультиматум 75+ (10 раундов), желательно хаос-рез 40–50%+',
      verdict: 'нужны билеты; решают уклонения, а не скорость'
    }
  };

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.fj-panel .sec-head{margin-bottom:8px}',
    '.fj-details{margin-top:4px;border-top:1px solid var(--line)}',
    '.fj-summary{display:flex;align-items:center;gap:10px;padding:11px 2px 3px;border-radius:2px;cursor:pointer;list-style:none;color:var(--brass);font:500 14px/1.35 var(--f-body);user-select:none}',
    '.fj-summary::-webkit-details-marker{display:none}',
    '.fj-summary::marker{content:""}',
    '.fj-sum-mark{flex:none;width:7px;height:7px;margin:0 4px 0 3px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);transition:transform .15s ease}',
    '.fj-details[open] .fj-sum-mark{transform:rotate(45deg)}',
    '.fj-summary:hover{color:var(--ember)}',
    '.fj-summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.fj-body{padding:12px 0 2px}',
    '.fj-panel [hidden]{display:none !important}',
    /* форма */
    '.fj-form{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-areas:"strategy strategy strategy strategy minutes minutes div div ex ex gold gold" "shards shards note note note note note note note note btn btn";gap:9px 10px;align-items:end;margin:0 0 10px;padding:12px 13px 13px;border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:3px;background:linear-gradient(180deg,#191210,#14100d)}',
    '.fj-field{display:flex;flex-direction:column;gap:4px;min-width:0;margin:0}',
    '.fj-field.fj-f-strategy{grid-area:strategy}',
    '.fj-field.fj-f-minutes{grid-area:minutes}',
    '.fj-field.fj-f-div{grid-area:div}',
    '.fj-field.fj-f-ex{grid-area:ex}',
    '.fj-field.fj-f-gold{grid-area:gold}',
    '.fj-field.fj-f-shards{grid-area:shards}',
    '.fj-field.fj-f-note{grid-area:note}',
    '.fj-lbl{font:600 11.5px/1.3 var(--f-body);color:var(--brass);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.fj-lbl small{margin-left:3px;font-weight:400;font-size:11px;color:var(--mute)}',
    '.fj-input,.fj-select{display:block;width:100%;min-width:0;height:36px;margin:0;padding:6px 9px;border:1px solid var(--line-2);border-radius:2px;background:#110d0a;color:var(--ink);font:400 13.5px/1.3 var(--f-body);outline:none;transition:border-color .15s ease}',
    '.fj-input::placeholder{color:var(--mute);opacity:.55}',
    '.fj-input:hover,.fj-select:hover{border-color:#5d4836}',
    '.fj-input:focus,.fj-select:focus{border-color:var(--ember)}',
    '.fj-input:focus-visible,.fj-select:focus-visible{outline:2px solid var(--ember);outline-offset:1px}',
    '.fj-select{appearance:none;-webkit-appearance:none;padding-right:26px;background-image:linear-gradient(45deg,transparent 50%,var(--brass) 50%),linear-gradient(135deg,var(--brass) 50%,transparent 50%);background-position:calc(100% - 15px) 15px,calc(100% - 10px) 15px;background-size:5px 5px,5px 5px;background-repeat:no-repeat;cursor:pointer;text-overflow:ellipsis}',
    '.fj-select option{background:#17110d;color:var(--ink)}',
    '.fj-select:disabled{opacity:.6;cursor:default}',
    '.fj-btn{grid-area:btn;height:36px;padding:0 14px;border:1px solid var(--ember);border-radius:2px;background:linear-gradient(180deg,var(--ember),var(--ember-deep));color:#1a0f08;font:400 14px/1 var(--f-display);letter-spacing:.02em;white-space:nowrap;cursor:pointer;transition:box-shadow .2s ease,filter .2s ease,transform .15s ease}',
    '.fj-btn:hover{filter:brightness(1.07);box-shadow:0 0 22px -8px rgba(255,138,61,.85)}',
    '.fj-btn:active{transform:translateY(1px)}',
    '.fj-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.fj-status{margin:0 0 12px;font-size:13px;line-height:1.45;color:var(--ok);overflow-wrap:anywhere}',
    '.fj-status:empty{display:none}',
    '.fj-status.is-err{color:#f0b3a5}',
    /* сводка и сетка */
    '.fj-sum{margin:2px 0 4px;font-size:14.5px;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
    '.fj-sum b{color:var(--ember);font-weight:600}',
    '.fj-empty{margin:6px 0 4px;color:var(--mute);font-size:13.5px;line-height:1.5}',
    '.fj-duo{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:6px 24px;align-items:start}',
    '.fj-col-l,.fj-col-r{min-width:0}',
    '.fj-panel .kicker{margin:16px 0 8px}',
    '.fj-col-l > .kicker:first-child,.fj-col-r > .kicker:first-child{margin-top:4px}',
    /* таблицы */
    '.fj-tw{position:relative;margin:0;border-top:1px solid var(--line);overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}',
    '.fj-tw:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.fj-table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums}',
    '.fj-table th{padding:8px 8px 7px;text-align:right;vertical-align:bottom;border-bottom:1px solid var(--line-2);color:var(--mute);font:600 10.5px/1.3 var(--f-body);letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}',
    '.fj-table td{padding:8px 8px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);color:var(--ink-dim);white-space:nowrap}',
    '.fj-table tbody tr:last-child td{border-bottom:0}',
    '.fj-table th:first-child,.fj-table td:first-child{text-align:left;padding-left:2px}',
    '.fj-table th:last-child,.fj-table td:last-child{padding-right:2px}',
    '.fj-table--rates{min-width:520px}',
    '.fj-table--rates td.fj-name{min-width:128px;color:var(--ink);white-space:normal;overflow-wrap:anywhere}',
    '.fj-name-t{display:block;font-weight:500}',
    '.fj-table--rates tr.is-best td{background:rgba(255,138,61,.055)}',
    '.fj-table--rates tr.is-best td:first-child{box-shadow:inset 2px 0 0 var(--ember)}',
    '.fj-badge{display:inline-block;margin-top:3px;padding:1px 6px;border:1px solid rgba(255,138,61,.55);border-radius:2px;background:rgba(255,138,61,.10);color:var(--ember);font:600 10px/1.6 var(--f-body);letter-spacing:.02em;white-space:nowrap}',
    '.fj-rate{color:var(--brass);font-weight:600}',
    '.fj-dash{color:var(--mute)}',
    /* график */
    '.fj-chart{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;margin:0;padding:6px 0 2px;border-top:1px solid var(--line)}',
    '.fj-col{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}',
    '.fj-val{font-size:10.5px;line-height:1.2;color:var(--ink-dim);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.fj-col.is-zero .fj-val{color:var(--mute)}',
    '.fj-col.is-ex .fj-val{color:var(--brass)}',
    '.fj-track{display:flex;align-items:flex-end;justify-content:center;width:100%;height:' + CHART_H + 'px;padding:0 2px;border-bottom:1px solid var(--line-2)}',
    '.fj-bar{display:block;width:min(100%,22px);height:1px;background:linear-gradient(180deg,var(--ember),var(--ember-deep));border-radius:2px 2px 0 0;opacity:.85}',
    '.fj-col.is-today .fj-bar{opacity:1;box-shadow:0 0 10px rgba(255,138,61,.4)}',
    '.fj-col.is-ex .fj-bar{background:linear-gradient(180deg,var(--brass),#8a6a35);opacity:.9}',
    '.fj-col.is-zero .fj-bar{background:var(--line-2);opacity:.8;box-shadow:none}',
    '.fj-day{font-size:11.5px;line-height:1.2;color:var(--ink-dim)}',
    '.fj-date{font-size:10px;line-height:1.2;color:var(--mute);font-variant-numeric:tabular-nums}',
    '.fj-col.is-today .fj-day{color:var(--ember);font-weight:600}',
    /* последние сессии */
    '.fj-recent{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}',
    '.fj-rec{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:start;padding:9px 0;border-bottom:1px solid var(--line)}',
    '.fj-rec:last-child{border-bottom:0}',
    '.fj-rec-main{min-width:0}',
    '.fj-rec-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}',
    '.fj-rec-when{font-size:12px;line-height:1.4;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.fj-rec-min{font-size:12px;line-height:1.4;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.fj-rec-top{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;margin-top:1px}',
    '.fj-rec-name{color:var(--ink);font-weight:600;font-size:13.5px;line-height:1.4;overflow-wrap:anywhere}',
    '.fj-rec-gain{color:var(--brass);font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
    '.fj-rec-note{margin:2px 0 0;color:var(--ink-dim);font-size:12.5px;line-height:1.42;overflow-wrap:anywhere}',
    '.fj-del{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:1px solid var(--line-2);border-radius:2px;background:none;color:var(--mute);font:400 17px/1 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.fj-del:hover{border-color:var(--blood);color:#f0b3a5;background:rgba(192,71,58,.12)}',
    '.fj-del:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.fj-clear{margin-top:12px;padding:7px 11px;font-size:12.5px}',
    /* сравнение стратегий */
    '.fj-tw--compare{border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#17120f,#14100d);margin-top:2px}',
    '.fj-table--compare{min-width:840px;table-layout:fixed}',
    '.fj-table--compare th{padding:9px 10px;text-align:left;background:rgba(255,228,196,.025)}',
    '.fj-table--compare td{padding:10px;text-align:left;vertical-align:top;white-space:normal;color:var(--ink-dim);font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.fj-table--compare th:first-child,.fj-table--compare td:first-child{padding-left:12px}',
    '.fj-table--compare th:last-child,.fj-table--compare td:last-child{padding-right:12px}',
    '.fj-table--compare .fj-c-name{width:15%}',
    '.fj-table--compare .fj-c-risk{width:88px}',
    '.fj-table--compare .fj-c-speed{width:17%}',
    '.fj-table--compare .fj-c-loot{width:29%}',
    '.fj-table--compare .fj-c-verdict{width:16%}',
    '.fj-table--compare td.fj-c-name{color:var(--ink)}',
    '.fj-c-name b{font-weight:600;color:var(--ink)}',
    '.fj-table--compare td.fj-c-verdict{color:var(--brass)}',
    '.fj-risk{display:inline-block;padding:1px 7px;border:1px solid var(--line-2);border-radius:2px;font:600 11px/1.65 var(--f-body);white-space:nowrap}',
    '.fj-risk.is-low{color:var(--ok);border-color:rgba(143,191,106,.5);background:rgba(143,191,106,.08)}',
    '.fj-risk.is-mid{color:var(--brass);border-color:rgba(217,178,106,.5);background:rgba(217,178,106,.08)}',
    '.fj-risk.is-high{color:#e7a38f;border-color:rgba(192,71,58,.55);background:rgba(192,71,58,.10)}',
    '.fj-c-k{color:var(--mute);font-size:11.5px}',
    /* адаптив */
    '@media (max-width:980px){.fj-duo{grid-template-columns:minmax(0,1fr);gap:6px}}',
    '@media (max-width:900px){' +
      '.fj-panel.slot-panel{padding:18px 16px}' +
      '.fj-form{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:"strategy strategy" "minutes minutes" "div ex" "gold shards" "note note" "btn btn";gap:8px}' +
    '}',
    '@media (max-width:760px){' +
      '.fj-summary{font-size:13.5px}' +
      '.fj-table th,.fj-table td{padding-left:6px;padding-right:6px}' +
      '.fj-table--rates{min-width:540px}' +
      '.fj-chart{gap:4px}' +
      '.fj-val{font-size:10px}' +
    '}',
    '@media (max-width:420px){.fj-lbl{font-size:11px}.fj-date{font-size:9.5px}}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  var FIELDS_HTML =
    '<label class="fj-field fj-f-strategy" id="fj-strategy-field">' +
      '<span class="fj-lbl">Способ</span>' +
      '<select class="fj-select" id="fj-strategy" name="strategy"></select>' +
    '</label>' +
    '<label class="fj-field fj-f-strategy" id="fj-custom-field" hidden>' +
      '<span class="fj-lbl">Способ <small>свой</small></span>' +
      '<input class="fj-input" id="fj-custom" name="strategyCustom" type="text" maxlength="' + STRATEGY_MAX + '" placeholder="например, Разлом" list="fj-presets" autocomplete="off">' +
    '</label>' +
    '<label class="fj-field fj-f-minutes">' +
      '<span class="fj-lbl">Минут</span>' +
      '<input class="fj-input" id="fj-minutes" name="minutes" type="number" inputmode="numeric" min="1" max="600" step="1" placeholder="напр. 30">' +
    '</label>' +
    '<label class="fj-field fj-f-div">' +
      '<span class="fj-lbl">Дивы</span>' +
      '<input class="fj-input" id="fj-div" name="div" type="number" inputmode="decimal" min="0" step="0.1" placeholder="0">' +
    '</label>' +
    '<label class="fj-field fj-f-ex">' +
      '<span class="fj-lbl">Экзальты</span>' +
      '<input class="fj-input" id="fj-ex" name="ex" type="number" inputmode="decimal" min="0" step="0.1" placeholder="0">' +
    '</label>' +
    '<label class="fj-field fj-f-gold">' +
      '<span class="fj-lbl">Золото</span>' +
      '<input class="fj-input" id="fj-gold" name="gold" type="number" inputmode="numeric" min="0" step="1" placeholder="необязательно">' +
    '</label>' +
    '<label class="fj-field fj-f-shards">' +
      '<span class="fj-lbl">Камни/плитки, шт</span>' +
      '<input class="fj-input" id="fj-shards" name="shards" type="number" inputmode="numeric" min="0" step="1" placeholder="необязательно">' +
    '</label>' +
    '<label class="fj-field fj-f-note">' +
      '<span class="fj-lbl">Заметка</span>' +
      '<input class="fj-input" id="fj-note" name="note" type="text" maxlength="' + NOTE_MAX + '" placeholder="необязательно — что выпало или как шло" autocomplete="off">' +
    '</label>' +
    '<button type="submit" class="fj-btn" id="fj-add">Записать</button>';

  var PANEL_HTML =
    '<div class="sec-head"><h2 id="fj-title">Дневник фарма</h2><span class="meta">сессии и доход в час</span></div>' +
    '<details class="fj-details" id="fj-details">' +
      '<summary class="fj-summary"><span class="fj-sum-mark" aria-hidden="true"></span><span>Дневник фарма · сколько и что приносит</span></summary>' +
      '<div class="fj-body">' +
        '<form class="fj-form" id="fj-form" novalidate autocomplete="off">' + FIELDS_HTML + '</form>' +
        '<datalist id="fj-presets">' +
          FALLBACK_STRATEGIES.map(function (s) { return '<option value="' + esc(s) + '"></option>'; }).join('') +
        '</datalist>' +
        '<p class="fj-status" id="fj-status" role="status" aria-live="polite"></p>' +
        '<div class="fj-data" id="fj-data"></div>' +
      '</div>' +
    '</details>';

  /* ======================= СОСТОЯНИЕ ======================= */
  var store = {};                 /* { buildId: { sessions: [...] } } */
  var activeId = '';
  var farmSig = '';
  var currentFarming = [];

  var panel = null, summaryEl = null;
  var form = null, strategyField = null, strategySel = null, customField = null, customInput = null;
  var minutesEl = null, divEl = null, exEl = null, goldEl = null, shardsEl = null, noteEl = null;
  var statusEl = null, dataEl = null;

  /* ======================= ХЕЛПЕРЫ ======================= */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function cleanText(v, max) {
    var s = typeof v === 'string' ? v : (v == null ? '' : String(v));
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length > max) s = s.slice(0, max).replace(/\s+$/, '');
    return s;
  }

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function fmtNum(n) {
    var r = Math.round((n + Number.EPSILON) * 100) / 100;
    if (!isFinite(r)) r = 0;
    var s = r.toFixed(2).replace(/\.?0+$/, '');
    return (s === '' || s === '-0') ? '0' : s;
  }

  function fmt1(n) {
    var r = Math.round((n + 1e-9) * 10) / 10;
    return r.toFixed(1);
  }

  function compactVal(n) { return n >= 100 ? String(Math.round(n)) : fmtNum(n); }

  function fmtDur(min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 0) return m + ' мин';
    return h + ' ч' + (m ? ' ' + m + ' мин' : '');
  }

  function fmtWhen(ts, now) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    var date = pad(d.getDate()) + '.' + pad(d.getMonth() + 1);
    if (now && d.getFullYear() !== now.getFullYear()) date += '.' + d.getFullYear();
    return date + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function fmtGain(s) {
    var out = '+' + fmtNum(s.div) + ' див · ' + fmtNum(s.ex) + ' экз';
    if (s.gold > 0) out += ' · золото: ' + fmtNum(s.gold);
    if (s.shards > 0) out += ' · камни/плитки: ' + fmtNum(s.shards);
    return out;
  }

  function normKey(s) {
    return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }

  var seq = 0;
  function genId(ts) {
    seq++;
    return 's' + (ts || Date.now()).toString(36) + seq.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function parseInput(v) {
    var s = String(v == null ? '' : v).trim().replace(',', '.');
    if (!s) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function cleanNum(v, max) {
    var n = typeof v === 'number' ? v : parseInput(v);
    if (n == null || !isFinite(n) || n < 0) n = 0;
    if (n > max) n = max;
    return n;
  }

  /* ======================= ХРАНИЛИЩЕ ======================= */
  function readRaw() {
    try { return window.localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  function writeStore() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  function sanitizeSession(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var strategy = typeof raw.strategy === 'string' ? cleanText(raw.strategy, STRATEGY_MAX) : '';
    if (!strategy) return null;
    var ts = Number(raw.ts);
    if (!isFinite(ts) || ts <= 0) ts = Date.now();
    var minutes = Math.round(Number(raw.minutes));
    if (!isFinite(minutes) || minutes < 1) minutes = 1;
    if (minutes > 600) minutes = 600;
    var id = (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim().slice(0, 64) : genId(ts);
    return {
      id: id,
      ts: ts,
      strategy: strategy,
      minutes: minutes,
      div: round2(cleanNum(raw.div, 1e9)),
      ex: round2(cleanNum(raw.ex, 1e9)),
      gold: Math.round(cleanNum(raw.gold, 1e9)),
      shards: Math.round(cleanNum(raw.shards, 1e9)),
      note: cleanText(raw.note, NOTE_MAX)
    };
  }

  function loadStore() {
    var out = {};
    var raw = readRaw();
    if (!raw) return out;
    try {
      var j = JSON.parse(raw);
      if (!j || typeof j !== 'object' || Array.isArray(j)) return out;
      Object.keys(j).forEach(function (id) {
        if (!id) return;
        var rec = j[id];
        var list = Array.isArray(rec) ? rec : (rec && typeof rec === 'object' && Array.isArray(rec.sessions) ? rec.sessions : null);
        if (!list) return;
        var sessions = [];
        list.forEach(function (item) {
          var s = sanitizeSession(item);
          if (s) sessions.push(s);
        });
        if (sessions.length > MAX_SESSIONS) sessions = sessions.slice(sessions.length - MAX_SESSIONS);
        if (sessions.length) out[id] = { sessions: sessions };
      });
    } catch (e) { return out; }
    return out;
  }

  function getRecord(create) {
    var rec = store[activeId];
    if ((!rec || !Array.isArray(rec.sessions)) && create) {
      rec = { sessions: [] };
      store[activeId] = rec;
    }
    return (rec && Array.isArray(rec.sessions)) ? rec : null;
  }

  /* ======================= ДАННЫЕ БИЛДА ======================= */
  function getActiveId() {
    var app = window.BuildApp;
    if (!app) return '';
    if (typeof app.getActiveBuild === 'function') {
      try { var b = app.getActiveBuild(); if (b && b.id) return String(b.id); } catch (e) {}
    }
    if (typeof app.getData === 'function') {
      try { var d = app.getData(); if (d && d.id) return String(d.id); } catch (e) {}
    }
    return '';
  }

  function readFarming() {
    var app = window.BuildApp;
    var data = null;
    if (app && typeof app.getData === 'function') {
      try { data = app.getData(); } catch (e) { data = null; }
    }
    if (!data || !Array.isArray(data.FARMING)) return [];
    var out = [], seen = {};
    data.FARMING.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var title = typeof item.title === 'string' ? cleanText(item.title, STRATEGY_MAX) : '';
      if (!title || seen[title]) return;
      seen[title] = true;
      out.push({
        title: title,
        tag: typeof item.tag === 'string' ? item.tag.trim() : '',
        text: typeof item.text === 'string' ? item.text.trim() : '',
        needs: typeof item.needs === 'string' ? item.needs.trim() : ''
      });
    });
    if (out.length > 12) out = out.slice(0, 12);
    return out;
  }

  /* ======================= ОЦЕНКА СТРАТЕГИЙ ======================= */
  function assess(item) {
    var known = KNOW[normKey(item.title)];
    var tag = item.tag || '';
    var tagL = tag.toLowerCase();
    if (known) {
      return {
        risk: known.risk,
        speed: known.speed,
        loot: known.loot,
        need: item.needs || known.need,
        verdict: known.verdict
      };
    }
    var verdict = 'подбирай под темп и бюджет';
    if (/новичк/.test(tagL)) verdict = 'новичку — проще всего';
    else if (/вложен/.test(tagL)) verdict = 'нужны вложения';
    else if (/быстр.*клир/.test(tagL)) verdict = 'для быстрого клира';
    else if (/бюджет/.test(tagL)) verdict = 'бюджетный вариант';
    else if (/билет/.test(tagL)) verdict = 'нужны билеты';
    else if (/очк|восхожд/.test(tagL)) verdict = 'ради очков восхождения';
    var risk = /новичк/.test(tagL) ? 'низкий' : 'средний';
    var speed = /быстр.*клир/.test(tagL) ? 'высокая' : 'средняя';
    return {
      risk: risk,
      speed: speed,
      loot: cleanText(item.text, 400) || '—',
      need: item.needs || '',
      verdict: verdict
    };
  }

  /* ======================= ОТРИСОВКА ДАННЫХ ======================= */
  function buildSummary(sessions) {
    var total = 0;
    sessions.forEach(function (s) { total += s.minutes; });
    total = Math.round(total);
    var h = Math.floor(total / 60), m = total % 60;
    return '<p class="fj-sum" id="fj-summary">Сессий: <b>' + sessions.length +
      '</b> · всего времени: <b>' + h + ' ч ' + m + ' мин</b></p>';
  }

  function buildRates(sessions) {
    var map = {}, list = [];
    sessions.forEach(function (s) {
      var g = map[s.strategy];
      if (!g) {
        g = map[s.strategy] = { strategy: s.strategy, n: 0, min: 0, div: 0, ex: 0 };
        list.push(g);
      }
      g.n += 1; g.min += s.minutes; g.div += s.div; g.ex += s.ex;
    });
    list.forEach(function (g) {
      g.dph = g.min > 0 ? Math.round((g.div * 60 / g.min + 1e-9) * 10) / 10 : null;
      g.eph = g.min > 0 ? Math.round((g.ex * 60 / g.min + 1e-9) * 10) / 10 : null;
    });
    list.sort(function (a, b) {
      var an = a.dph == null, bn = b.dph == null;
      if (an !== bn) return an ? 1 : -1;
      if (!an && b.dph !== a.dph) return b.dph - a.dph;
      if (!an && b.eph !== a.eph) return b.eph - a.eph;
      if (b.min !== a.min) return b.min - a.min;
      if (b.n !== a.n) return b.n - a.n;
      return a.strategy.localeCompare(b.strategy, 'ru');
    });
    var best = (list.length && list[0].dph != null && list[0].dph > 0) ? list[0] : null;
    var rows = list.map(function (g) {
      var isBest = best === g;
      return '<tr' + (isBest ? ' class="is-best"' : '') + '>' +
        '<td class="fj-name"><span class="fj-name-t">' + esc(g.strategy) + '</span>' +
          (isBest ? ' <span class="fj-badge">лучший по дивам/час</span>' : '') + '</td>' +
        '<td>' + g.n + '</td>' +
        '<td>' + esc(fmtDur(g.min)) + '</td>' +
        '<td>' + esc(fmtNum(g.div)) + '</td>' +
        '<td>' + esc(fmtNum(g.ex)) + '</td>' +
        '<td>' + (g.dph == null ? '<span class="fj-dash">—</span>' : '<span class="fj-rate">' + fmt1(g.dph) + '</span>') + '</td>' +
        '<td>' + (g.eph == null ? '<span class="fj-dash">—</span>' : fmt1(g.eph)) + '</td>' +
      '</tr>';
    }).join('');
    return '<h3 class="kicker">Доход в час <span class="cnt">по способам</span></h3>' +
      '<div class="fj-tw" role="region" aria-label="Доход по способам фарма" tabindex="0">' +
        '<table class="fj-table fj-table--rates" id="fj-rates">' +
          '<thead><tr><th>Способ</th><th>Сессий</th><th>Время</th><th>Дивы</th><th>Экз</th><th>Див/час</th><th>Экз/час</th></tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>';
  }

  function buildChart(sessions, now) {
    var y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    var days = [], maxDiv = 0, maxEx = 0;
    for (var i = CHART_DAYS - 1; i >= 0; i--) {
      var day = new Date(y, m, d - i);
      var s = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
      var e = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
      var dv = 0, ex = 0;
      for (var k = 0; k < sessions.length; k++) {
        var se = sessions[k];
        if (se.ts >= s && se.ts < e) { dv += se.div; ex += se.ex; }
      }
      dv = round2(dv); ex = round2(ex);
      if (dv > maxDiv) maxDiv = dv;
      if (dv === 0 && ex > maxEx) maxEx = ex;
      days.push({ date: day, key: pad(day.getDate()) + '.' + pad(day.getMonth() + 1), div: dv, ex: ex, today: i === 0 });
    }
    var html = '<h3 class="kicker">По дням <span class="cnt">последние 7 дней · дивы</span></h3>' +
      '<div class="fj-chart" id="fj-chart" role="group" aria-label="Дивы по дням за последние 7 дней">';
    days.forEach(function (day) {
      var wd = WEEKDAYS[day.date.getDay()];
      var mode, h, val;
      if (day.div > 0) {
        mode = 'div';
        h = Math.max(4, Math.round(CHART_H * day.div / (maxDiv || 1)));
        val = compactVal(day.div) + ' див';
      } else if (day.ex > 0) {
        mode = 'ex';
        h = Math.max(4, Math.round(CHART_H * 0.7 * day.ex / (maxEx || 1)));
        val = compactVal(day.ex) + ' экз';
      } else {
        mode = 'zero'; h = 1; val = '—';
      }
      var cls = 'fj-col is-' + mode + (day.today ? ' is-today' : '');
      var label = day.key + ' (' + wd + ')' + (day.today ? ', сегодня' : '') + ': ' +
        fmtNum(day.div) + ' див, ' + fmtNum(day.ex) + ' экз' + (mode === 'ex' ? ' (только экз)' : '');
      html += '<div class="' + cls + '" data-day="' + day.key + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
        '<span class="fj-val">' + esc(val) + '</span>' +
        '<div class="fj-track"><i class="fj-bar" style="height:' + h + 'px"></i></div>' +
        '<span class="fj-day">' + wd + '</span>' +
        '<span class="fj-date">' + day.key + '</span>' +
      '</div>';
    });
    html += '</div>';
    return html;
  }

  function buildRecent(sessions, now) {
    var list = sessions.slice(-RECENT_LIMIT).reverse();
    var items = list.map(function (s) {
      var when = fmtWhen(s.ts, now);
      return '<li class="fj-rec" data-session="' + esc(s.id) + '">' +
        '<div class="fj-rec-main">' +
          '<div class="fj-rec-meta"><span class="fj-rec-when">' + esc(when) + '</span>' +
            '<span class="fj-rec-min">' + s.minutes + ' мин</span></div>' +
          '<div class="fj-rec-top"><span class="fj-rec-name">' + esc(s.strategy) + '</span>' +
            '<span class="fj-rec-gain">' + esc(fmtGain(s)) + '</span></div>' +
          (s.note ? '<p class="fj-rec-note">' + esc(s.note) + '</p>' : '') +
        '</div>' +
        '<button type="button" class="fj-del" data-fj-del="' + esc(s.id) + '" aria-label="Удалить запись: ' +
          esc(s.strategy + ', ' + when) + '" title="Удалить запись">×</button>' +
      '</li>';
    }).join('');
    return '<h3 class="kicker">Последние сессии <span class="cnt">' + list.length + ' из ' + sessions.length + '</span></h3>' +
      '<ul class="fj-recent" id="fj-recent">' + items + '</ul>' +
      '<button type="button" class="reset fj-clear" id="fj-clear">Очистить дневник</button>';
  }

  function buildCompare() {
    if (!currentFarming.length) return '';
    var rows = currentFarming.map(function (item) {
      var a = assess(item);
      var riskCls = a.risk === 'низкий' ? 'is-low' : (a.risk === 'высокий' ? 'is-high' : 'is-mid');
      var need = cleanText(item.needs || a.need, 300);
      return '<tr>' +
        '<td class="fj-c-name"><b>' + esc(item.title) + '</b></td>' +
        '<td class="fj-c-tag">' + esc(item.tag || '—') + '</td>' +
        '<td class="fj-c-risk"><span class="fj-risk ' + riskCls + '">' + esc(a.risk) + '</span></td>' +
        '<td class="fj-c-speed">' + esc(a.speed) + '</td>' +
        '<td class="fj-c-loot"><span class="fj-c-k">Добыча:</span> ' + esc(a.loot) +
          (need ? '<br><span class="fj-c-k">Нужно:</span> ' + esc(need) : '') + '</td>' +
        '<td class="fj-c-verdict">' + esc(a.verdict) + '</td>' +
      '</tr>';
    }).join('');
    return '<h3 class="kicker" id="fj-compare-title">Сравнение стратегий <span class="cnt">качественно, без цифр прибыли</span></h3>' +
      '<div class="fj-tw fj-tw--compare" role="region" aria-label="Сравнение стратегий фарма" tabindex="0">' +
        '<table class="fj-table fj-table--compare" id="fj-compare">' +
          '<thead><tr>' +
            '<th class="fj-c-name">Способ</th>' +
            '<th class="fj-c-tag">Для кого / тег</th>' +
            '<th class="fj-c-risk">Риск</th>' +
            '<th class="fj-c-speed">Скорость клира</th>' +
            '<th class="fj-c-loot">Что продавать / что нужно</th>' +
            '<th class="fj-c-verdict">Вердикт</th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>';
  }

  function renderData() {
    if (!dataEl) return;
    var rec = getRecord(false);
    var sessions = rec ? rec.sessions : [];
    var now = new Date();
    var html = buildSummary(sessions);
    if (sessions.length) {
      html += '<div class="fj-duo">' +
        '<div class="fj-col-l">' + buildRates(sessions) + buildChart(sessions, now) + '</div>' +
        '<div class="fj-col-r">' + buildRecent(sessions, now) + '</div>' +
      '</div>';
    } else {
      html += '<p class="fj-empty">Пока пусто — запиши первую сессию, и здесь появятся доход в час, график по дням и последние записи.</p>';
    }
    html += buildCompare();
    dataEl.innerHTML = html;
  }

  /* ======================= ФОРМА И ДЕЙСТВИЯ ======================= */
  function setStatus(msg, isErr) {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    statusEl.classList.toggle('is-err', !!isErr);
  }

  function showErr(msg, field) {
    setStatus(msg, true);
    if (field && typeof field.focus === 'function') {
      try { field.focus(); } catch (e) {}
    }
  }

  function rebuildStrategies() {
    if (!strategySel || !strategyField || !customField || !customInput) return;
    if (currentFarming.length) {
      strategySel.innerHTML = currentFarming.map(function (it) {
        return '<option value="' + esc(it.title) + '">' + esc(it.title) + '</option>';
      }).join('');
      strategySel.disabled = false;
      strategyField.hidden = false;
      customField.hidden = true;
      customInput.value = '';
    } else {
      strategySel.innerHTML = '';
      strategySel.disabled = true;
      strategyField.hidden = true;
      customField.hidden = false;
    }
  }

  function addSession() {
    if (!form) return;
    var hasList = currentFarming.length > 0;
    var strategy;
    if (hasList) {
      strategy = cleanText(strategySel.value, STRATEGY_MAX);
      if (!strategy) { showErr('Выбери способ фарма.', strategySel); return; }
    } else {
      strategy = cleanText(customInput.value, STRATEGY_MAX);
      if (!strategy) { showErr('Укажи способ фарма.', customInput); return; }
    }
    var minutes = parseInput(minutesEl.value);
    if (minutes == null) { showErr('Укажи минуты — целое число от 1 до 600.', minutesEl); return; }
    minutes = Math.round(minutes);
    if (minutes < 1 || minutes > 600) { showErr('Минуты — целое число от 1 до 600.', minutesEl); return; }

    var fields = [
      ['div', divEl, 'Дивы'], ['ex', exEl, 'Экзальты'],
      ['gold', goldEl, 'Золото'], ['shards', shardsEl, 'Камни/плитки']
    ];
    var vals = { div: 0, ex: 0, gold: 0, shards: 0 };
    for (var i = 0; i < fields.length; i++) {
      var key = fields[i][0], el = fields[i][1], label = fields[i][2];
      if (String(el.value).trim() === '') { vals[key] = 0; continue; }
      var n = parseInput(el.value);
      if (n == null || n < 0) { showErr(label + ' — число от 0 (или оставь пусто).', el); return; }
      vals[key] = n;
    }

    var ts = Date.now();
    var sess = {
      id: genId(ts),
      ts: ts,
      strategy: strategy,
      minutes: minutes,
      div: round2(cleanNum(vals.div, 1e9)),
      ex: round2(cleanNum(vals.ex, 1e9)),
      gold: Math.round(cleanNum(vals.gold, 1e9)),
      shards: Math.round(cleanNum(vals.shards, 1e9)),
      note: cleanText(noteEl.value, NOTE_MAX)
    };
    var rec = getRecord(true);
    rec.sessions.push(sess);
    if (rec.sessions.length > MAX_SESSIONS) rec.sessions = rec.sessions.slice(rec.sessions.length - MAX_SESSIONS);
    writeStore();

    try { form.reset(); } catch (e) {
      [minutesEl, divEl, exEl, goldEl, shardsEl, noteEl].forEach(function (el) { el.value = ''; });
      customInput.value = '';
    }
    if (!hasList) customInput.value = '';
    setStatus('Записано: ' + strategy + ', ' + minutes + ' мин', false);
    renderData();
  }

  function focusAfterRemove() {
    var next = null;
    if (dataEl) next = dataEl.querySelector('[data-fj-del]');
    if (!next) next = doc.getElementById('fj-clear');
    if (!next) next = summaryEl;
    if (next && typeof next.focus === 'function') {
      try { next.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function removeSession(id) {
    var rec = getRecord(false);
    if (!rec || !id) return;
    var before = rec.sessions.length;
    rec.sessions = rec.sessions.filter(function (s) { return s.id !== id; });
    if (rec.sessions.length === before) return;
    writeStore();
    renderData();
    setStatus('Запись удалена.', false);
    focusAfterRemove();
  }

  function clearDiary() {
    var ok = false;
    try { ok = window.confirm(CLEAR_QUESTION); } catch (e) { ok = false; }
    if (!ok) return;
    var rec = getRecord(false);
    if (!rec || !rec.sessions.length) return;
    store[activeId] = { sessions: [] };
    writeStore();
    renderData();
    setStatus('Дневник фарма очищен.', false);
    if (summaryEl && typeof summaryEl.focus === 'function') {
      try { summaryEl.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  /* ======================= СИНХРОНИЗАЦИЯ С БИЛДОМ ======================= */
  function sync(force) {
    if (!panel) return;
    var id = getActiveId() || 'default';
    var farming = readFarming();
    var sig = JSON.stringify(farming);
    if (!force && id === activeId && sig === farmSig) return;
    var buildChanged = id !== activeId;
    activeId = id;
    farmSig = sig;
    currentFarming = farming;
    rebuildStrategies();
    if (buildChanged && form) {
      try { form.reset(); } catch (e) {}
      setStatus('', false);
    }
    renderData();
  }

  /* ======================= МОНТАЖ ======================= */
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
    panel = doc.createElement('section');
    panel.className = 'slot-panel fj-panel';
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', 'fj-title');
    panel.innerHTML = PANEL_HTML;
    slot.appendChild(panel);

    summaryEl = panel.querySelector('.fj-summary');
    form = panel.querySelector('#fj-form');
    strategyField = panel.querySelector('#fj-strategy-field');
    strategySel = panel.querySelector('#fj-strategy');
    customField = panel.querySelector('#fj-custom-field');
    customInput = panel.querySelector('#fj-custom');
    minutesEl = panel.querySelector('#fj-minutes');
    divEl = panel.querySelector('#fj-div');
    exEl = panel.querySelector('#fj-ex');
    goldEl = panel.querySelector('#fj-gold');
    shardsEl = panel.querySelector('#fj-shards');
    noteEl = panel.querySelector('#fj-note');
    statusEl = panel.querySelector('#fj-status');
    dataEl = panel.querySelector('#fj-data');

    if (form) {
      form.addEventListener('submit', function (e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        addSession();
      });
    }
    panel.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      var del = t.closest('[data-fj-del]');
      if (del && panel.contains(del)) {
        removeSession(del.getAttribute('data-fj-del'));
        return;
      }
      var clr = t.closest('#fj-clear');
      if (clr && panel.contains(clr)) clearDiary();
    });
  }

  /* ======================= СТАРТ ======================= */
  var started = false;
  function start() {
    if (started) return true;
    var app = window.BuildApp;
    if (!app || typeof app.on !== 'function' || typeof app.getData !== 'function') return false;
    if (!doc.getElementById('slot-footer')) return false;
    started = true;
    store = loadStore();
    injectStyle();
    mount();
    if (!panel) { started = false; return false; }
    app.on('render', function () { sync(false); });
    app.on('build', function () { sync(false); });
    sync(true);
    return true;
  }

  function boot() {
    if (start()) return;
    var tries = 0;
    var tick = function () {
      if (start()) return;
      if (++tries < 40) setTimeout(tick, 50);
    };
    tick();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
