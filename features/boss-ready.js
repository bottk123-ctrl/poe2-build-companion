/* features/boss-ready.js — панель «Перед боссом»: чек-лист готовности к боссу текущего этапа.
 *
 * Монтируется в #slot-tools (appendChild) как .slot-panel. Внутри — свёрнутый
 * <details class="br-details">: выбор босса/опасности из ENCOUNTERS текущего этапа
 * (или ближайшего предыдущего, где они есть), 2–3 строки тактики, проверка статов
 * из localStorage['poe2-my-stats-v1'] (сырые резисты ДО штрафа уровня), чекбоксы
 * «Фляга жизни 20+ качества» / «Обереги надеты» (localStorage['poe2-boss-ready-v1'])
 * и вердикт: «Можно идти» / «Рано: не хватает: …» / «Заполни „Мои статы“».
 *
 * Стили внутри, внешних зависимостей нет, сетевых запросов нет.
 * Слушает: window 'poe2-stats-change', window 'storage', BuildApp.on('render'|'build').
 * Кнопка «К „Моим статам“» ищет панель по заголовку h2 «Мои статы» в #slot-tools
 * (если панели ещё нет — просто прокручивает к #slot-tools).
 */
(function () {
  'use strict';

  var PANEL_ID = 'boss-ready-panel';
  var STYLE_ID = 'boss-ready-styles';
  var STATS_KEY = 'poe2-my-stats-v1';
  var CHECKS_KEY = 'poe2-boss-ready-v1';
  var STAT_KEYS = ['life', 'fireRaw', 'coldRaw', 'lightningRaw', 'chaosRaw', 'spirit', 'str', 'dex', 'int'];

  var doc = document;
  if (doc.getElementById(PANEL_ID)) return; // защита от двойной загрузки

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.br-panel .sec-head{margin-bottom:6px}',
    '.br-panel .br-summary{display:flex;align-items:center;gap:8px;min-width:0;padding:8px 2px 7px 0;cursor:pointer;list-style:none;outline:none;border-radius:2px;color:var(--brass);font:400 15.5px/1.3 var(--f-display);letter-spacing:.01em;user-select:none}',
    '.br-panel .br-summary::-webkit-details-marker{display:none}',
    '.br-panel .br-summary::marker{content:""}',
    '.br-panel .br-summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.br-panel .br-details[open] > .br-summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.br-panel .br-summary::after{content:"";flex:none;width:8px;height:8px;margin:0 5px 0 2px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.br-panel .br-details[open] > .br-summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.br-panel .br-summary:hover{color:#f0c987}',
    '.br-panel .br-summary:hover::after{border-color:var(--ember)}',
    '.br-panel .br-summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.br-panel .br-sum-title{flex:none;white-space:nowrap}',
    '.br-panel .br-sum-boss{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mute);font:400 12.5px/1.3 var(--f-body);letter-spacing:0}',
    '.br-panel .br-chip{flex:none;margin-left:auto;display:inline-flex;align-items:center;padding:2px 8px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:600 12px/1.5 var(--f-body);letter-spacing:.01em;white-space:nowrap}',
    '.br-panel .br-chip--ok{color:var(--ok);border-color:rgba(143,191,106,.45);background:rgba(143,191,106,.08)}',
    '.br-panel .br-chip--bad{color:#f3b6a6;border-color:rgba(192,71,58,.65);background:rgba(192,71,58,.14)}',
    '.br-panel .br-chip--na{color:var(--brass);border-color:rgba(217,178,106,.45);background:rgba(217,178,106,.08)}',
    '.br-panel .br-body{padding:8px 0 2px 16px}',

    /* босс + тактика */
    '.br-panel .br-boss{display:grid;grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr);gap:10px 22px;align-items:start;margin:0 0 12px}',
    '.br-panel .br-pick,.br-panel .br-tactic{min-width:0}',
    '.br-panel .br-lab{display:flex;align-items:baseline;gap:8px;margin:0 0 5px;font:600 12px/1.4 var(--f-body);color:var(--brass);letter-spacing:.02em;min-width:0}',
    '.br-panel .br-select{display:block;width:100%;max-width:100%;min-width:0;min-height:36px;padding:6px 8px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink);font:500 13.5px/1.35 var(--f-body);cursor:pointer;text-overflow:ellipsis}',
    '.br-panel .br-select:hover{border-color:var(--ember)}',
    '.br-panel .br-select:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.br-panel .br-select:disabled{opacity:.6;cursor:default}',
    '.br-panel .br-tactic-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-dim);font-weight:500;letter-spacing:0}',
    '.br-panel .br-tactic-text{margin:0;color:var(--ink-dim);font-size:13.5px;line-height:1.5;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}',
    '.br-panel .br-noboss{margin:0 0 12px;color:var(--mute);font-size:13px;line-height:1.45}',

    /* вердикт */
    '.br-panel .br-verdict{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;margin:0 0 12px;padding:9px 12px;border:1px solid var(--line-2);border-left:3px solid var(--line-2);border-radius:3px;background:#17110d;min-width:0}',
    '.br-panel .br-verdict--ok{border-left-color:var(--ok);background:rgba(143,191,106,.07)}',
    '.br-panel .br-verdict--bad{border-left-color:var(--blood);background:rgba(192,71,58,.08)}',
    '.br-panel .br-verdict--na{border-left-color:var(--brass);background:rgba(217,178,106,.06)}',
    '.br-panel .br-verdict-text{flex:1 1 auto;margin:0;min-width:0;font:400 15.5px/1.35 var(--f-display);color:var(--ink);overflow-wrap:anywhere}',
    '.br-panel .br-verdict--ok .br-verdict-text{color:#d5e6c2}',
    '.br-panel .br-verdict--bad .br-verdict-text{color:#f6d3c8}',
    '.br-panel .br-btn{flex:none;padding:7px 14px;border:1px solid var(--ember);border-radius:2px;background:var(--ember);color:#1a0f08;font:400 13.5px/1.15 var(--f-display);letter-spacing:.01em;white-space:nowrap;cursor:pointer;transition:background .15s ease,box-shadow .15s ease}',
    '.br-panel .br-btn:hover{background:#ffa05c;box-shadow:0 4px 16px rgba(255,138,61,.25)}',
    '.br-panel .br-btn:focus-visible{outline:2px solid var(--ember);outline-offset:3px}',
    '.br-panel .br-verdict-sub{flex:1 1 100%;margin:0;color:var(--mute);font-size:12.5px;line-height:1.45}',

    /* чек-лист статов */
    '.br-panel .br-list{list-style:none;margin:0 0 12px;padding:0;border-top:1px solid var(--line)}',
    '.br-panel .br-row{display:flex;align-items:flex-start;gap:10px;padding:7px 2px;border-bottom:1px solid var(--line);min-width:0}',
    '.br-panel .br-mark{flex:none;width:7px;height:7px;margin-top:6px;transform:rotate(45deg);background:var(--line-2)}',
    '.br-panel .br-row--ok .br-mark{background:var(--ok)}',
    '.br-panel .br-row--bad .br-mark{background:var(--blood);box-shadow:0 0 8px rgba(192,71,58,.55)}',
    '.br-panel .br-row--na .br-mark{background:transparent;border:1.5px solid var(--mute)}',
    '.br-panel .br-row--info .br-mark{background:transparent;border:1.5px solid var(--brass)}',
    '.br-panel .br-row-main{flex:1 1 auto;min-width:0}',
    '.br-panel .br-row-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 8px}',
    '.br-panel .br-name{font-size:14px;font-weight:600;line-height:1.35;color:var(--ink)}',
    '.br-panel .br-row--na .br-name{color:var(--ink-dim)}',
    '.br-panel .br-status{display:inline-block;padding:0 7px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--mute);font:600 11.5px/1.55 var(--f-body);white-space:nowrap}',
    '.br-panel .br-row--ok .br-status{color:var(--ok);border-color:rgba(143,191,106,.4);background:rgba(143,191,106,.07)}',
    '.br-panel .br-row--bad .br-status{color:#f3b6a6;border-color:rgba(192,71,58,.6);background:rgba(192,71,58,.14)}',
    '.br-panel .br-row--info .br-status{color:var(--brass);border-color:rgba(217,178,106,.4);background:rgba(217,178,106,.06)}',
    '.br-panel .br-detail{margin:2px 0 0;color:var(--ink-dim);font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.br-panel .br-detail b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}',
    '.br-panel .br-row--bad .br-detail b{color:#f6d3c8}',
    '.br-panel .br-hint{display:inline-block;margin-left:8px;padding:0 6px;border:1px solid rgba(217,178,106,.4);border-radius:2px;background:rgba(217,178,106,.08);color:var(--brass);font:600 11.5px/1.6 var(--f-body);white-space:nowrap;vertical-align:1px}',
    '.br-panel .br-sub{margin:1px 0 0;color:var(--mute);font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}',

    /* чекбоксы «подтверди сам» */
    '.br-panel .br-checks{border-top:1px solid var(--line);padding-top:9px}',
    '.br-panel .br-checks-title{margin:0 0 4px;font:600 12px/1.4 var(--f-body);color:var(--brass);letter-spacing:.02em}',
    '.br-panel .br-check{position:relative;display:flex;align-items:flex-start;gap:10px;padding:5px 2px;margin:0;cursor:pointer;min-width:0}',
    '.br-panel .br-check input{position:absolute;opacity:0;width:1px;height:1px;margin:0}',
    '.br-panel .br-box{flex:none;width:17px;height:17px;margin-top:1px;border:1.5px solid #5b4a39;background:#110d0a;position:relative;transition:border-color .18s ease,background-color .18s ease,box-shadow .2s ease}',
    '.br-panel .br-check:hover .br-box{border-color:#8a6a45;box-shadow:0 0 12px -4px rgba(255,138,61,.4)}',
    '.br-panel .br-check input:checked + .br-box{background:var(--ember);border-color:var(--ember);box-shadow:0 0 14px -2px rgba(255,138,61,.55)}',
    '.br-panel .br-check input:checked + .br-box::after{content:"";position:absolute;left:4px;top:0;width:6px;height:11px;border:solid #14100d;border-width:0 2.5px 2.5px 0;transform:rotate(40deg)}',
    '.br-panel .br-check input:focus-visible + .br-box{outline:2px solid var(--ember);outline-offset:2px}',
    '.br-panel .br-check-txt{flex:1 1 auto;min-width:0;font-size:13.5px;line-height:1.45;color:var(--ink-dim)}',
    '.br-panel .br-check.is-on .br-check-txt{color:var(--ink)}',
    '.br-panel .br-check-state{flex:none;padding-top:1px;color:var(--mute);font-size:12px;line-height:1.5;white-space:nowrap}',
    '.br-panel .br-check.is-on .br-check-state{color:var(--ok)}',
    '.br-panel .br-note{margin:9px 0 0;color:var(--mute);font-size:12px;line-height:1.45}',

    '@media (max-width:900px){.br-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:760px){.br-panel .br-sum-boss{display:none}}',
    '@media (max-width:700px){.br-panel .br-boss{grid-template-columns:minmax(0,1fr);gap:10px}}',
    '@media (max-width:560px){',
    '  .br-panel .br-body{padding-left:0}',
    '  .br-panel .br-summary{font-size:14.5px;gap:7px}',
    '  .br-panel .br-chip{font-size:11.5px;padding:2px 7px}',
    '  .br-panel .br-verdict{padding:8px 10px}',
    '  .br-panel .br-verdict-text{font-size:14.5px}',
    '  .br-panel .br-btn{flex:1 1 auto}',
    '}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  var HTML = [
    '<div class="sec-head"><h2 id="br-title">Перед боссом</h2><span class="meta">готовность к боссу</span></div>',
    '<details class="br-details" id="br-details">',
      '<summary class="br-summary">',
        '<span class="br-sum-title">Чек-лист готовности</span>',
        '<span class="br-sum-boss" id="br-sum-boss"></span>',
        '<span class="br-chip" id="br-chip">заполни статы</span>',
      '</summary>',
      '<div class="br-body">',
        '<div class="br-boss" id="br-boss">',
          '<div class="br-pick">',
            '<label class="br-lab" for="br-select">Босс или опасность</label>',
            '<select class="br-select" id="br-select" aria-label="Босс или опасность этапа"></select>',
          '</div>',
          '<div class="br-tactic">',
            '<p class="br-lab">Тактика <span class="br-tactic-name" id="br-tactic-name"></span></p>',
            '<p class="br-tactic-text" id="br-tactic-text"></p>',
          '</div>',
        '</div>',
        '<p class="br-noboss" id="br-noboss" hidden>Для этого этапа боссы и опасности не указаны — ориентируйся на статы и механику.</p>',
        '<div class="br-verdict" id="br-verdict" role="status" aria-live="polite">',
          '<p class="br-verdict-text" id="br-verdict-text"></p>',
          '<button type="button" class="br-btn" id="br-btn" hidden>К „Моим статам“</button>',
          '<p class="br-verdict-sub" id="br-verdict-sub" hidden></p>',
        '</div>',
        '<ul class="br-list" id="br-list" aria-label="Проверка статов и резистов"></ul>',
        '<div class="br-checks" role="group" aria-label="Проверь сам">',
          '<p class="br-checks-title">Проверь сам</p>',
          '<label class="br-check"><input type="checkbox" data-br-check="flask"><span class="br-box" aria-hidden="true"></span><span class="br-check-txt">Фляга жизни 20+ качества</span><span class="br-check-state">не отмечено</span></label>',
          '<label class="br-check"><input type="checkbox" data-br-check="charms"><span class="br-box" aria-hidden="true"></span><span class="br-check-txt">Обереги надеты (по ситуации: серебряный/растапливающий/Избранник Нгамаху)</span><span class="br-check-state">не отмечено</span></label>',
        '</div>',
        '<p class="br-note">Ориентир по гайдам, а не гарантия — смотри и на механику босса</p>',
      '</div>',
    '</details>'
  ].join('');

  /* ======================= УТИЛИТЫ ======================= */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* Число для показа: до одного знака, минус — типографский */
  function fmt(n) {
    var r = Math.round(n * 10) / 10;
    if (r === 0) r = 0;
    return r < 0 ? '−' + String(Math.abs(r)) : String(r);
  }

  /* ======================= РАСЧЁТЫ ======================= */
  /* Штраф к стихийным резистам по уровню (огонь/холод/молния) */
  function penalty(lvl) {
    if (lvl <= 15) return 0;
    if (lvl <= 32) return -10;
    if (lvl <= 44) return -20;
    if (lvl <= 53) return -30;
    if (lvl <= 59) return -40;
    if (lvl <= 64) return -50;
    return -60;
  }

  /* Ориентир по жизни для уровня */
  function lifeTarget(lvl) {
    if (lvl <= 10) return 350;
    if (lvl <= 21) return 600;
    if (lvl <= 32) return 850;
    if (lvl <= 44) return 1000;
    if (lvl <= 53) return 1300;
    if (lvl <= 59) return 1600;
    if (lvl <= 64) return 1900;
    return 2000;
  }

  /* Статы из localStorage['poe2-my-stats-v1']; null — если ключа/данных нет */
  function readStats() {
    var raw;
    try { raw = localStorage.getItem(STATS_KEY); } catch (e) { return null; }
    if (!raw) return null;
    var obj;
    try { obj = JSON.parse(raw); } catch (e) { return null; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    var out = {}, any = false;
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i], v = obj[k], n = null;
      if (typeof v === 'number' && isFinite(v)) n = v;
      else if (typeof v === 'string' && v.trim() !== '' && isFinite(+v)) n = +v;
      out[k] = n;
      if (n !== null) any = true;
    }
    return any ? out : null;
  }

  /* Галочки «подтверди сам»: {v:1, flask:bool, charms:bool} */
  function readChecks() {
    var out = { flask: false, charms: false };
    try {
      var raw = localStorage.getItem(CHECKS_KEY);
      if (!raw) return out;
      var obj = JSON.parse(raw);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        out.flask = !!obj.flask;
        out.charms = !!obj.charms;
      }
    } catch (e) {}
    return out;
  }
  function writeChecks() {
    try {
      localStorage.setItem(CHECKS_KEY, JSON.stringify({ v: 1, flask: !!checks.flask, charms: !!checks.charms }));
    } catch (e) {}
  }

  /* Короткая тактика: до 3 первых предложений (плюс CSS-обрезка до 3 строк) */
  function tacticPreview(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    var parts = [], rest = s, m;
    for (var i = 0; i < 3 && rest; i++) {
      m = /^([\s\S]*?[.!?])(?:\s+|$)/.exec(rest);
      if (!m) { parts.push(rest); break; }
      parts.push(m[1].trim());
      rest = rest.slice(m[0].length);
    }
    return parts.join(' ');
  }

  /* Модель чек-листа: строки, недоборы, недостающие данные, вердикт */
  function evaluate(stats, lvl) {
    var pen = penalty(lvl);
    var rows = [];
    var shortfalls = []; // {key, text} — критичные недоборы, попадают в вердикт
    var missing = [];    // {key, name} — критичные поля без данных
    var noData = !stats;

    function rawOf(k) { return stats ? stats[k] : null; }
    function addMissing(key, name) { missing.push({ key: key, name: name }); }

    function element(key, statKey, name, label, target, hint) {
      var raw = rawOf(statKey);
      if (raw === null) {
        addMissing(key, label);
        rows.push({
          key: key, name: name, kind: 'na', badge: 'нет данных',
          main: 'нет данных',
          sub: (noData ? 'заполни статы' : 'не заполнен сырой резист') + ' · цель ' + target + '%',
          hint: hint || ''
        });
        return;
      }
      var total = raw + pen;
      var lack = target - total;
      var sub = 'сырой ' + fmt(raw) + '% · штраф ' + fmt(pen) + '%';
      if (lack > 0) {
        sub += ' · цель ' + target + '%';
        shortfalls.push({ key: key, text: label + ' (недобор ' + fmt(lack) + '%)' });
        rows.push({
          key: key, name: name, kind: 'bad', badge: 'недобор ' + fmt(lack) + '%',
          main: 'итог ' + fmt(total) + '% · недобор ' + fmt(lack) + '%', sub: sub, hint: hint || ''
        });
      } else {
        rows.push({
          key: key, name: name, kind: 'ok', badge: 'ок',
          main: 'итог ' + fmt(total) + '% · цель ' + target + '%', sub: sub, hint: hint || ''
        });
      }
    }

    /* Огонь: с 54 ур. цель 80% — для Жертвы Оро */
    var fireTarget = lvl >= 54 ? 80 : 75;
    var fireHint = lvl >= 54 ? 'для Жертвы Оро' : '';
    element('fire', 'fireRaw', 'Огонь', 'огонь', fireTarget, fireHint);
    element('cold', 'coldRaw', 'Холод', 'холод', 75, '');
    element('lightning', 'lightningRaw', 'Молния', 'молния', 75, '');

    /* Хаос: без штрафа уровня, цель 0% (мягкая проверка) */
    (function () {
      var raw = rawOf('chaosRaw');
      if (raw === null) {
        addMissing('chaos', 'хаос');
        rows.push({
          key: 'chaos', name: 'Хаос', kind: 'na', badge: 'нет данных', main: 'нет данных',
          sub: (noData ? 'заполни статы' : 'не заполнен сырой резист') + ' · цель 0%', hint: ''
        });
        return;
      }
      if (raw < 0) {
        var lack = 0 - raw;
        shortfalls.push({ key: 'chaos', text: 'хаос (недобор ' + fmt(lack) + '%)' });
        rows.push({
          key: 'chaos', name: 'Хаос', kind: 'bad', badge: 'недобор ' + fmt(lack) + '%',
          main: 'итог ' + fmt(raw) + '% · недобор ' + fmt(lack) + '%',
          sub: 'сырой ' + fmt(raw) + '% · без штрафа уровня · цель 0%', hint: ''
        });
      } else {
        rows.push({
          key: 'chaos', name: 'Хаос', kind: 'ok', badge: 'ок',
          main: 'итог ' + fmt(raw) + '% · цель 0%',
          sub: 'сырой ' + fmt(raw) + '% · без штрафа уровня (мягкая проверка)', hint: ''
        });
      }
    })();

    /* Жизнь: ориентир по уровню */
    (function () {
      var life = rawOf('life');
      var target = lifeTarget(lvl);
      if (life === null) {
        addMissing('life', 'жизнь');
        rows.push({
          key: 'life', name: 'Жизнь', kind: 'na', badge: 'нет данных', main: 'нет данных',
          sub: (noData ? 'заполни статы' : 'не заполнена жизнь') + ' · цель ' + target + ' для ' + lvl + ' ур.', hint: ''
        });
        return;
      }
      if (life < target) {
        var lack = target - life;
        shortfalls.push({ key: 'life', text: 'жизнь (недобор ' + fmt(lack) + ' до ' + target + ')' });
        rows.push({
          key: 'life', name: 'Жизнь', kind: 'bad', badge: 'недобор ' + fmt(lack),
          main: fmt(life) + ' · недобор ' + fmt(lack) + ' до ' + target,
          sub: 'ориентир для ' + lvl + ' ур.', hint: ''
        });
      } else {
        rows.push({
          key: 'life', name: 'Жизнь', kind: 'ok', badge: 'ок',
          main: fmt(life) + ' · цель ' + target, sub: 'ориентир для ' + lvl + ' ур.', hint: ''
        });
      }
    })();

    /* Сила/Ловкость к 54: до 40 ур. — инфо-строка; 40–44 — показываем, но не блокирует; 45+ — недобор */
    if (lvl < 40) {
      var s0 = rawOf('str'), d0 = rawOf('dex');
      var subInfo = 'не блокирует вердикт';
      if (s0 !== null || d0 !== null) {
        subInfo += ' · сейчас ' + (s0 !== null ? fmt(s0) : '—') + ' / ' + (d0 !== null ? fmt(d0) : '—');
      }
      rows.push({
        key: 'attr-info', name: 'Сила и Ловкость', kind: 'info', badge: 'инфо',
        main: 'к 54: 62 Силы / 44 Ловкости', sub: subInfo, hint: ''
      });
    } else {
      var blocking = lvl >= 45;
      var attr = function (key, statKey, name, target) {
        var v = rawOf(statKey);
        var sub = blocking ? 'к 54 ур.' : 'к 54 ур. · до 45 ур. не блокирует вердикт';
        if (v === null) {
          if (blocking) addMissing(key, name.toLowerCase());
          rows.push({
            key: key + '-54', name: name + ' (к 54)', kind: 'na', badge: 'нет данных',
            main: 'нет данных · цель ' + target, sub: sub, hint: ''
          });
          return;
        }
        if (v < target) {
          var lack = target - v;
          if (blocking) shortfalls.push({ key: key + '-54', text: name + ' (недобор ' + fmt(lack) + ' к 54)' });
          rows.push({
            key: key + '-54', name: name + ' (к 54)', kind: 'bad', badge: 'недобор ' + fmt(lack),
            main: fmt(v) + ' · недобор ' + fmt(lack) + ' к 54', sub: sub, hint: ''
          });
        } else {
          rows.push({
            key: key + '-54', name: name + ' (к 54)', kind: 'ok', badge: 'ок',
            main: fmt(v) + ' · цель ' + target, sub: sub, hint: ''
          });
        }
      };
      attr('str', 'str', 'Сила', 62);
      attr('dex', 'dex', 'Ловкость', 44);
    }

    /* Дух: ориентир 100 к концу кампании — инфо, не блокирует */
    (function () {
      var sp = rawOf('spirit');
      if (sp === null) {
        rows.push({
          key: 'spirit', name: 'Дух', kind: 'na', badge: 'нет данных',
          main: 'нет данных · ориентир 100', sub: 'к концу кампании · не блокирует вердикт', hint: ''
        });
      } else if (sp >= 100) {
        rows.push({
          key: 'spirit', name: 'Дух', kind: 'ok', badge: 'ок',
          main: fmt(sp) + ' · ориентир 100', sub: 'к концу кампании · не блокирует вердикт', hint: ''
        });
      } else {
        rows.push({
          key: 'spirit', name: 'Дух', kind: 'info', badge: 'инфо',
          main: fmt(sp) + ' · ориентир 100', sub: 'к концу кампании · не блокирует вердикт', hint: ''
        });
      }
    })();

    /* Вердикт */
    var verdict;
    if (noData) {
      verdict = { kind: 'na', text: 'Заполни „Мои статы“ — без них не посчитать', sub: '', button: true };
    } else if (shortfalls.length) {
      var names = shortfalls.map(function (x) { return x.text; }).join(', ');
      var subV = missing.length ? 'Нет данных: ' + missing.map(function (m) { return m.name; }).join(', ') : '';
      verdict = { kind: 'bad', text: 'Рано: не хватает: ' + names, sub: subV, button: false };
    } else if (missing.length) {
      verdict = {
        kind: 'na',
        text: 'Заполни „Мои статы“: нет данных по: ' + missing.map(function (m) { return m.name; }).join(', '),
        sub: '', button: true
      };
    } else {
      verdict = { kind: 'ok', text: 'Можно идти', sub: '', button: false };
    }

    return { rows: rows, shortfalls: shortfalls, missing: missing, verdict: verdict, noData: noData, level: lvl, penalty: pen };
  }

  /* ======================= СОСТОЯНИЕ И DOM ======================= */
  var mounted = false;
  var refs = null;
  var checks = { flask: false, charms: false };
  var bossList = [];
  var bossSource = null;
  var selIdx = 0;
  var listSig = '';

  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function getLevel(app) {
    var lvl = NaN;
    try { if (typeof app.getState === 'function') lvl = +((app.getState() || {}).level); } catch (e) {}
    if (!isFinite(lvl)) {
      try { if (typeof app.getLevel === 'function') lvl = +app.getLevel(); } catch (e2) {}
    }
    if (!isFinite(lvl) || lvl < 1) lvl = 1;
    return Math.max(1, Math.round(lvl));
  }

  /* ENCOUNTERS текущего этапа; если пусто — ближайшего предыдущего с ENCOUNTERS */
  function resolveEncounters(app, data, lvl) {
    var stages = Array.isArray(data.STAGES) ? data.STAGES : [];
    var idx = -1, i, j;
    var cur = null;
    if (typeof app.currentStage === 'function') {
      try { cur = app.currentStage(); } catch (e) { cur = null; }
    }
    if (cur && cur.id) {
      for (i = 0; i < stages.length; i++) {
        if (stages[i] && stages[i].id === cur.id) { idx = i; break; }
      }
    }
    if (idx < 0 && cur) {
      for (i = 0; i < stages.length; i++) {
        if (stages[i] === cur) { idx = i; break; }
      }
    }
    if (idx < 0 && stages.length) {
      idx = 0;
      for (i = 0; i < stages.length; i++) {
        var st = stages[i];
        if (st && (+st.from || 0) <= lvl) idx = i;
      }
    }
    var stage = idx >= 0 ? stages[idx] : null;
    for (i = idx; i >= 0; i--) {
      var rawList = stages[i] && Array.isArray(stages[i].ENCOUNTERS) ? stages[i].ENCOUNTERS : [];
      var clean = [];
      for (j = 0; j < rawList.length; j++) {
        var e = rawList[j];
        if (!e || typeof e !== 'object') continue;
        var name = typeof e.name === 'string' ? e.name.trim() : '';
        var text = typeof e.text === 'string' ? e.text.trim() : '';
        if (!name || !text) continue;
        clean.push({ name: name, text: text });
      }
      if (clean.length) return { stage: stages[i], current: stage, list: clean };
    }
    return { stage: null, current: stage, list: [] };
  }

  function renderBoss() {
    var b = bossList[selIdx] || null;
    refs.sumBoss.textContent = b ? b.name : '';
    if (!b) {
      refs.tacticName.textContent = '';
      refs.tacticText.textContent = '';
      refs.tacticText.removeAttribute('title');
      return;
    }
    refs.tacticName.textContent = b.name;
    refs.tacticName.setAttribute('title', b.name);
    refs.tacticText.textContent = tacticPreview(b.text) || 'Тактика не расписана — смотри механику в игре.';
    refs.tacticText.setAttribute('title', b.text);
  }

  function syncBosses(res) {
    var names = [];
    for (var n = 0; n < res.list.length; n++) names.push(res.list[n].name);
    var sig = (res.stage ? res.stage.id : '') + '\u0001' + names.join('\u0002');
    bossList = res.list;
    bossSource = res.stage;
    if (sig !== listSig) {
      listSig = sig;
      selIdx = 0; // при смене этапа/списка — на первого
      refs.select.innerHTML = '';
      if (!bossList.length) {
        var empty = doc.createElement('option');
        empty.value = '';
        empty.textContent = '— нет данных —';
        refs.select.appendChild(empty);
        refs.select.disabled = true;
        refs.bossEl.hidden = true;
        refs.noBossEl.hidden = false;
      } else {
        for (var i = 0; i < bossList.length; i++) {
          var opt = doc.createElement('option');
          opt.value = String(i);
          opt.textContent = bossList[i].name;
          refs.select.appendChild(opt);
        }
        refs.select.disabled = false;
        refs.bossEl.hidden = false;
        refs.noBossEl.hidden = true;
      }
    }
    if (selIdx < 0 || selIdx >= bossList.length) selIdx = 0;
    if (bossList.length && refs.select.selectedIndex !== selIdx) refs.select.selectedIndex = selIdx;
    renderBoss();
  }

  function renderRows(model) {
    var h = '';
    for (var i = 0; i < model.rows.length; i++) {
      var r = model.rows[i];
      h += '<li class="br-row br-row--' + r.kind + '" data-br-row="' + esc(r.key) + '">' +
        '<span class="br-mark" aria-hidden="true"></span>' +
        '<div class="br-row-main">' +
          '<div class="br-row-head"><span class="br-name">' + esc(r.name) + '</span>' +
            '<span class="br-status">' + esc(r.badge) + '</span></div>' +
          '<p class="br-detail"><b>' + esc(r.main) + '</b>' +
            (r.hint ? ' <span class="br-hint">' + esc(r.hint) + '</span>' : '') + '</p>' +
          (r.sub ? '<p class="br-sub">' + esc(r.sub) + '</p>' : '') +
        '</div>' +
      '</li>';
    }
    refs.list.innerHTML = h;
  }

  function renderVerdict(model) {
    var v = model.verdict;
    refs.verdict.className = 'br-verdict br-verdict--' + v.kind;
    refs.verdictText.textContent = v.text;
    refs.btn.hidden = !v.button;

    var sub = v.sub || '';
    if (v.kind === 'ok') {
      sub = 'Критичные статы в норме для ' + model.level + ' ур.';
      if (!(checks.flask && checks.charms)) sub += ' Фляга и обереги не отмечены — проверь сам.';
    }
    refs.verdictSub.textContent = sub;
    refs.verdictSub.hidden = !sub;

    var chip, chipCls;
    if (v.kind === 'ok') { chip = 'можно идти'; chipCls = 'br-chip br-chip--ok'; }
    else if (v.kind === 'bad') { chip = 'рано: не хватает ' + model.shortfalls.length; chipCls = 'br-chip br-chip--bad'; }
    else { chip = 'заполни статы'; chipCls = 'br-chip br-chip--na'; }
    refs.chip.className = chipCls;
    refs.chip.textContent = chip;
  }

  function syncChecks() {
    var inputs = refs.panel.querySelectorAll('input[data-br-check]');
    for (var i = 0; i < inputs.length; i++) {
      var k = inputs[i].getAttribute('data-br-check');
      var on = !!checks[k];
      if (inputs[i].checked !== on) inputs[i].checked = on;
      var label = inputs[i].parentNode;
      if (label && label.classList) label.classList.toggle('is-on', on);
      var state = label ? label.querySelector('.br-check-state') : null;
      if (state) state.textContent = on ? 'отмечено' : 'не отмечено';
    }
  }

  function refresh() {
    if (!mounted || !refs) return;
    var app = window.BuildApp;
    if (!app || typeof app.getData !== 'function') return;
    var data = {};
    try { data = app.getData() || {}; } catch (e) { data = {}; }
    var lvl = getLevel(app);
    var res = resolveEncounters(app, data, lvl);
    syncBosses(res);
    var stats = readStats();
    var model = evaluate(stats, lvl);
    renderRows(model);
    renderVerdict(model);
    syncChecks();
  }

  /* К „Моим статам“: ищем панель по h2 «Мои статы» в #slot-tools, раскрываем её details и скроллим */
  function openStats() {
    var slot = doc.getElementById('slot-tools');
    var target = null;
    if (slot) {
      var heads = slot.querySelectorAll('h2');
      for (var i = 0; i < heads.length; i++) {
        var h = heads[i];
        if (h.closest && h.closest('#' + PANEL_ID)) continue;
        if (h.closest && h.closest('[hidden]')) continue;
        var t = (h.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (t.indexOf('мои статы') !== -1) { target = h; break; }
      }
    }
    var panel = null;
    if (target) {
      panel = target.closest ? (target.closest('.slot-panel') || target.closest('section') || target.parentNode) : target.parentNode;
      if (panel) {
        var dets = panel.querySelectorAll('details');
        for (var j = 0; j < dets.length; j++) dets[j].open = true;
      }
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    }
    var scrollEl = panel || slot;
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    if (scrollEl && scrollEl.scrollIntoView) {
      try { scrollEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }
      catch (e2) { try { scrollEl.scrollIntoView(); } catch (e3) {} }
    }
    if (target && target.focus) {
      try { target.focus({ preventScroll: true }); } catch (e4) {}
    }
  }

  function onStorage(e) {
    if (!e) { checks = readChecks(); refresh(); return; }
    if (e.key === null || e.key === CHECKS_KEY) {
      checks = readChecks();
      refresh();
    } else if (e.key === STATS_KEY) {
      refresh();
    }
  }

  function bind() {
    refs.select.addEventListener('change', function () {
      var i = refs.select.selectedIndex;
      if (i >= 0 && i < bossList.length) selIdx = i;
      renderBoss();
    });
    var inputs = refs.panel.querySelectorAll('input[data-br-check]');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-br-check');
        if (k !== 'flask' && k !== 'charms') return;
        checks[k] = !!e.target.checked;
        writeChecks();
        refresh();
      });
    }
    refs.btn.addEventListener('click', openStats);
  }

  function mount() {
    if (mounted || doc.getElementById(PANEL_ID)) { mounted = true; return; }
    var slot = doc.getElementById('slot-tools');
    if (!slot) return;
    var section = doc.createElement('section');
    section.className = 'slot-panel br-panel';
    section.id = PANEL_ID;
    section.setAttribute('aria-labelledby', 'br-title');
    section.innerHTML = HTML;
    slot.appendChild(section);

    refs = {
      panel: section,
      details: section.querySelector('#br-details'),
      sumBoss: section.querySelector('#br-sum-boss'),
      chip: section.querySelector('#br-chip'),
      bossEl: section.querySelector('#br-boss'),
      noBossEl: section.querySelector('#br-noboss'),
      select: section.querySelector('#br-select'),
      tacticName: section.querySelector('#br-tactic-name'),
      tacticText: section.querySelector('#br-tactic-text'),
      verdict: section.querySelector('#br-verdict'),
      verdictText: section.querySelector('#br-verdict-text'),
      verdictSub: section.querySelector('#br-verdict-sub'),
      btn: section.querySelector('#br-btn'),
      list: section.querySelector('#br-list')
    };
    bind();
    mounted = true;
    refresh();
    window.BuildBossReady = { panel: section, refresh: refresh, openStats: openStats };
  }

  function init() {
    if (mounted) return;
    var app = window.BuildApp;
    var slot = doc.getElementById('slot-tools');
    if (!app || !slot) return;
    injectStyle();
    checks = readChecks();
    mount();
    if (typeof app.on === 'function') {
      app.on('render', refresh);
      app.on('build', refresh);
    }
    window.addEventListener('poe2-stats-change', refresh);
    window.addEventListener('storage', onStorage);
  }

  if (doc.getElementById('slot-tools')) init();
  else if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
