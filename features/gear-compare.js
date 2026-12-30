/* features/gear-compare.js — «Старое против нового»: панель в #slot-footer.
 *
 * Сравнение двух предметов без выдуманных порогов DPS:
 *  - Оружие: физ. DPS = (мин. + макс.) / 2 × атак в секунду; Δ% = (нов − стар) / стар × 100;
 *    добавленный стихийный урон — отдельной оценкой (средний × APS, без эффективности навыка);
 *    проверка требований кандидата к 54 ур. (62 Силы / 44 Ловкости, «Артефакты ваал» −30%).
 *  - Броня / кольцо: дельты жизнь / резисты / дух / атрибуты / броня / уклонение / скорость;
 *    если в localStorage есть 'poe2-my-stats-v1' — проверка, не просядет ли итоговый
 *    стихийный резист (сырой + штраф уровня) ниже капа 75% после замены.
 *
 * Введённые значения хранятся в localStorage 'poe2-gear-compare-v1'.
 * Стили встроены (<style id="gc-style">), внешних зависимостей нет.
 * Подключается после app.js: <script src="features/gear-compare.js"></script>.
 */
(function(){
  'use strict';

  var PANEL_ID = 'gear-compare';
  var STYLE_ID = 'gc-style';
  var STORE_KEY = 'poe2-gear-compare-v1';
  var STATS_KEY = 'poe2-my-stats-v1';

  if (document.getElementById(PANEL_ID) || document.getElementById(STYLE_ID)) return;

  /* ======================= ОПОРЫ БИЛДА ======================= */
  var REQ_LEVEL = 54;
  var REQ_STR = 62;
  var REQ_DEX = 44;
  var VAAL_CUT = 0.30;   /* «Артефакты ваал» снижают требования на 30% */
  var RES_CAP = 75;      /* кап стихийных резистов по умолчанию */
  var SAME_EPS = 1;      /* |Δ%| < 1% — «примерно одинаково» (допуск отображения, не порог DPS) */

  var MODES = ['weapon', 'armor'];

  /* ======================= ПОЛЯ ======================= */
  var FIELDS = {
    weapon: [
      { key: 'min',    label: 'Мин. физ. урон', ph: '40', num: true, step: '0.01' },
      { key: 'max',    label: 'Макс. физ. урон', ph: '80', num: true, step: '0.01' },
      { key: 'aps',    label: 'Атак в секунду', ph: '1.2', num: true, step: '0.01' },
      { key: 'elem',   label: 'Добавленный стихийный урон (средний, необяз.)', ph: '0', num: true, step: '0.01' },
      { key: 'reqStr', label: 'Требования: Сила (необяз.)', ph: '62', num: true, step: '1' },
      { key: 'reqDex', label: 'Требования: Ловкость (необяз.)', ph: '44', num: true, step: '1' },
      { key: 'runes',  label: 'Гнёзда / руны (необяз. текст)', ph: 'Руна железа, Руна пустыни…', text: true }
    ],
    armor: [
      { key: 'life',      label: 'Жизнь', ph: '100', num: true, step: '1' },
      { key: 'fire',      label: 'Огонь, %', ph: '30', num: true, step: '1' },
      { key: 'cold',      label: 'Холод, %', ph: '20', num: true, step: '1' },
      { key: 'lightning', label: 'Молния, %', ph: '20', num: true, step: '1' },
      { key: 'chaos',     label: 'Хаос, %', ph: '—', num: true, step: '1' },
      { key: 'spirit',    label: 'Дух', ph: '—', num: true, step: '1' },
      { key: 'str',       label: 'Сила', ph: '—', num: true, step: '1' },
      { key: 'dex',       label: 'Ловкость', ph: '—', num: true, step: '1' },
      { key: 'int',       label: 'Интеллект', ph: '—', num: true, step: '1' },
      { key: 'armour',    label: 'Броня (необяз.)', ph: '—', num: true, step: '1', optional: true },
      { key: 'evasion',   label: 'Уклонение (необяз.)', ph: '—', num: true, step: '1', optional: true },
      { key: 'move',      label: 'Скорость передвижения, % (для обуви, необяз.)', ph: '—', num: true, step: '1', optional: true }
    ]
  };

  /* порядок строк в таблице дельт и в «Итог: …» */
  var ARMOR_STATS = [
    { key: 'life',      label: 'Жизнь',                gen: 'жизни',               unit: '' },
    { key: 'fire',      label: 'Огонь',                gen: 'огня',                unit: '%' },
    { key: 'cold',      label: 'Холод',                gen: 'холода',              unit: '%' },
    { key: 'lightning', label: 'Молния',               gen: 'молнии',              unit: '%' },
    { key: 'chaos',     label: 'Хаос',                 gen: 'хаоса',               unit: '%' },
    { key: 'spirit',    label: 'Дух',                  gen: 'духа',                unit: '' },
    { key: 'str',       label: 'Сила',                 gen: 'Силы',                unit: '' },
    { key: 'dex',       label: 'Ловкость',             gen: 'Ловкости',            unit: '' },
    { key: 'int',       label: 'Интеллект',            gen: 'Интеллекта',          unit: '' },
    { key: 'armour',    label: 'Броня',                gen: 'брони',               unit: '', optional: true },
    { key: 'evasion',   label: 'Уклонение',            gen: 'уклонения',           unit: '', optional: true },
    { key: 'move',      label: 'Скорость передвижения', gen: 'скорости передвижения', unit: '%', optional: true }
  ];

  var RES_ELEM = [
    { key: 'fire',      rawKey: 'fireRaw',      acc: 'огонь' },
    { key: 'cold',      rawKey: 'coldRaw',      acc: 'холод' },
    { key: 'lightning', rawKey: 'lightningRaw', acc: 'молния' }
  ];
  var RES_LABELS = { fire: 'Огонь', cold: 'Холод', lightning: 'Молния', chaos: 'Хаос' };

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.gc-panel{position:relative;overflow:hidden}',
    '.gc-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent)}',
    '.gc-panel .sec-head{margin-bottom:8px}',
    '.gc-panel .sec-head .meta{white-space:normal}',

    /* details */
    '.gc-details{border-top:1px solid var(--line);margin-top:2px}',
    '.gc-details > summary{display:flex;align-items:center;gap:10px;padding:11px 2px 5px;cursor:pointer;list-style:none;outline:none;border-radius:2px;font:400 15.5px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em}',
    '.gc-details > summary::-webkit-details-marker{display:none}',
    '.gc-details > summary::marker{content:""}',
    '.gc-details > summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.gc-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.gc-details > summary::after{content:"";flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.gc-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.gc-details > summary:hover{color:#f0c987}',
    '.gc-details > summary:hover::after{border-color:var(--ember)}',
    '.gc-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.gc-sum{min-width:0;overflow-wrap:anywhere}',
    '.gc-body{padding:12px 0 2px}',

    /* mode chips + actions */
    '.gc-bar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 12px;margin:0 0 12px}',
    '.gc-chips{display:inline-flex;gap:6px;flex-wrap:wrap}',
    '.gc-chip{position:relative;padding:8px 14px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);color:var(--ink-dim);font:500 13.5px/1.2 var(--f-body);cursor:pointer;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.gc-chip:hover{border-color:var(--line-2);color:var(--ink)}',
    '.gc-chip[aria-selected="true"]{border-color:rgba(255,138,61,.55);background:linear-gradient(180deg,rgba(255,138,61,.14),rgba(255,138,61,.03) 70%,#17110e);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(255,138,61,.08)}',
    '.gc-chip[aria-selected="true"]::after{content:"";position:absolute;left:12px;right:12px;bottom:-1px;height:2px;background:var(--ember)}',
    '.gc-chip:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.gc-actions{display:inline-flex;gap:6px;flex-wrap:wrap}',
    '.gc-btn{padding:7px 11px;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.gc-btn:hover{border-color:var(--ember);color:var(--ember)}',
    '.gc-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.gc-btn--ghost{border-color:var(--line);background:none;color:var(--mute)}',
    '.gc-btn--ghost:hover{color:#f0b3a5;border-color:#6b3a2c}',

    /* columns */
    '.gc-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}',
    '.gc-col{position:relative;display:flex;flex-direction:column;gap:9px;min-width:0;padding:12px 13px 13px;border:1px solid var(--line);border-radius:3px;background:#15100d}',
    '.gc-col--old{border-top:2px solid var(--line-2)}',
    '.gc-col--new{border-top:2px solid var(--ember);background:radial-gradient(120% 90% at 100% 0%,rgba(255,138,61,.08),transparent 60%),#15100d}',
    '.gc-col-title{margin:0;font:400 16px/1.2 var(--f-display);letter-spacing:.01em;color:var(--brass)}',
    '.gc-col--new .gc-col-title{color:#ffb680}',
    '.gc-col-sub{display:block;margin-top:2px;font:500 11.5px/1.35 var(--f-body);color:var(--mute)}',
    '.gc-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
    '.gc-field label{font-size:12px;line-height:1.3;color:var(--ink-dim);font-weight:500;overflow-wrap:anywhere}',
    '.gc-field input{width:100%;min-width:0;padding:8px 10px;border:1px solid var(--line-2);border-radius:2px;background:#100c09;color:var(--ink);font:500 15px/1.3 var(--f-body);font-variant-numeric:tabular-nums;caret-color:var(--ember);appearance:textfield;-moz-appearance:textfield}',
    '.gc-field input::-webkit-outer-spin-button,.gc-field input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.gc-field input::placeholder{color:var(--mute);opacity:.6}',
    '.gc-field input:hover{border-color:#5c4937}',
    '.gc-field input:focus{outline:none;border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.18)}',
    '.gc-calc{font-size:11.5px;line-height:1.35;color:var(--brass);font-variant-numeric:tabular-nums}',
    '.gc-calc:empty{display:none}',

    /* result card */
    '.gc-result{position:relative;margin-top:12px;padding:12px 14px 13px;border:1px solid var(--line);border-left:3px solid var(--line-2);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);min-width:0}',
    '.gc-result--up{border-color:rgba(143,191,106,.38);border-left-color:var(--ok);background:radial-gradient(110% 120% at 100% 0%,rgba(143,191,106,.10),transparent 58%),linear-gradient(180deg,#1a1611,#15100d)}',
    '.gc-result--down{border-color:#4a2a24;border-left-color:var(--blood);background:radial-gradient(110% 120% at 100% 0%,rgba(192,71,58,.11),transparent 58%),linear-gradient(180deg,#1b1310,#15100d)}',
    '.gc-result--same{border-left-color:var(--brass)}',
    '.gc-result-kicker{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin-bottom:6px}',
    '.gc-rk{font:600 11.5px/1.35 var(--f-body);letter-spacing:.055em;text-transform:uppercase;color:var(--brass)}',
    '.gc-formula{font-size:12px;line-height:1.4;color:var(--mute);font-variant-numeric:tabular-nums}',
    '.gc-dps-line{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;color:var(--ink-dim);font-size:13.5px;line-height:1.45;font-variant-numeric:tabular-nums}',
    '.gc-dps-line:empty{display:none}',
    '.gc-dps-line b{font:400 22px/1.1 var(--f-display);color:var(--ink)}',
    '.gc-dps-old b{color:var(--ink-dim)}',
    '.gc-dps-new b{color:#fff3e2}',
    '.gc-dps-arrow{color:var(--ember);opacity:.85}',
    '.gc-dps-unit{color:var(--mute);font-size:12.5px}',
    '.gc-dps-badge{display:inline-block;margin-left:2px;padding:1px 7px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;font:600 12.5px/1.55 var(--f-body);color:var(--ink-dim);font-variant-numeric:tabular-nums}',
    '.gc-dps-badge--up{color:#b9e28f;border-color:rgba(143,191,106,.45)}',
    '.gc-dps-badge--down{color:#e7a38f;border-color:#5c332b}',
    '.gc-dps-badge--same{color:var(--brass)}',
    '.gc-verdict{margin:8px 0 0;font:400 20px/1.25 var(--f-display);letter-spacing:.005em;color:var(--ink)}',
    '.gc-result--up .gc-verdict{color:#b9e28f;text-shadow:0 0 22px rgba(143,191,106,.22)}',
    '.gc-result--down .gc-verdict{color:#e7a38f}',
    '.gc-result--same .gc-verdict{color:var(--brass)}',
    '.gc-result--idle .gc-verdict{font:500 13.5px/1.45 var(--f-body);color:var(--mute)}',
    '.gc-est{display:flex;flex-direction:column;gap:2px;margin-top:10px;padding-top:9px;border-top:1px dashed var(--line-2)}',
    '.gc-est-title{font:600 11.5px/1.35 var(--f-body);letter-spacing:.045em;text-transform:uppercase;color:var(--brass)}',
    '.gc-est-nums{font-size:13.5px;line-height:1.45;color:var(--ink);font-variant-numeric:tabular-nums}',
    '.gc-est-note{font-size:12px;line-height:1.4;color:var(--mute)}',
    '.gc-reqbox{margin-top:10px;padding:9px 11px 10px;border:1px solid var(--line);border-radius:2px;background:#14100d}',
    '.gc-reqbox--ok{border-color:rgba(143,191,106,.35)}',
    '.gc-reqbox--bad{border-color:#4a2a24;background:rgba(192,71,58,.06)}',
    '.gc-req-main{margin:0;font-size:13.5px;line-height:1.45;color:var(--ink-dim)}',
    '.gc-reqbox--ok .gc-req-main{color:#cfe6b5}',
    '.gc-reqbox--bad .gc-req-main{color:#f0c0b2}',
    '.gc-req-hint{margin:4px 0 0;font-size:12px;line-height:1.42;color:var(--mute)}',

    /* warnings */
    '.gc-warnbox{margin-top:10px;padding:10px 12px 11px;border:1px solid #4a2a24;border-radius:3px;background:rgba(192,71,58,.06)}',
    '.gc-warn-title{margin:0 0 6px;font:600 12.5px/1.3 var(--f-body);letter-spacing:.04em;text-transform:uppercase;color:#e7a38f;display:flex;align-items:center;gap:7px}',
    '.gc-warn-title::before{content:"";flex:none;width:5px;height:5px;background:var(--blood);transform:rotate(45deg)}',
    '.gc-warn-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}',
    '.gc-warn-list li{position:relative;padding-left:12px;font-size:13px;line-height:1.46;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.gc-warn-list li::before{content:"";position:absolute;left:1px;top:.62em;width:4px;height:4px;background:var(--blood);transform:rotate(45deg)}',

    /* armor table + summary */
    '.gc-idle{margin:0;color:var(--mute);font-size:13.5px;line-height:1.5}',
    '.gc-table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}',
    '.gc-table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}',
    '.gc-table th,.gc-table td{padding:6px 8px;text-align:right;border-top:1px solid var(--line);font-size:13px;line-height:1.35;vertical-align:baseline}',
    '.gc-table thead th{border-top:0;padding-top:0;font:600 11px/1.35 var(--f-body);letter-spacing:.045em;text-transform:uppercase;color:var(--brass);white-space:nowrap}',
    '.gc-table th:first-child,.gc-table td:first-child{text-align:left;padding-left:0}',
    '.gc-table th:last-child,.gc-table td:last-child{padding-right:0}',
    '.gc-table tbody th{font-weight:500;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.gc-table td{color:var(--ink-dim)}',
    '.gc-table td.gc-d--up{color:#a9d680;font-weight:600}',
    '.gc-table td.gc-d--down{color:#e7a38f;font-weight:600}',
    '.gc-table td.gc-d--zero{color:var(--mute)}',
    '.gc-summary{margin:10px 0 0;padding-top:9px;border-top:1px solid var(--line);font-size:14.5px;line-height:1.5;color:var(--ink)}',
    '.gc-sum-label{color:var(--brass);font-weight:600}',
    '.gc-sum-part{font-weight:600;font-variant-numeric:tabular-nums}',
    '.gc-sum-part--up{color:#a9d680}',
    '.gc-sum-part--down{color:#e7a38f}',
    '.gc-sum-part--zero{color:var(--mute);font-weight:500}',

    /* stats check (poe2-my-stats-v1) */
    '.gc-statsbox{margin-top:10px;padding:10px 12px 11px;border:1px solid var(--line);border-left:3px solid var(--brass);border-radius:3px;background:#14100d}',
    '.gc-stats-head{margin:0 0 4px;font:600 11.5px/1.4 var(--f-body);letter-spacing:.045em;text-transform:uppercase;color:var(--brass)}',
    '.gc-stats-now{margin:0;font-size:13.5px;line-height:1.45;color:var(--ink-dim);font-variant-numeric:tabular-nums}',
    '.gc-stats-note{margin:5px 0 0;font-size:12px;line-height:1.42;color:var(--mute)}',
    '.gc-stats-ok{margin:5px 0 0;font-size:13px;line-height:1.42;color:#b9e28f}',
    '.gc-stats-warn{margin-top:6px}',
    '.gc-stats-warn li{color:#f0c0b2}',
    '.gc-stats-warn li::before{background:var(--ember)}',

    '.gc-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}',

    /* responsive */
    '@media (max-width:900px){.gc-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:560px){',
    '  .gc-cols{gap:8px}',
    '  .gc-col{padding:10px 9px 11px;gap:8px}',
    '  .gc-col-title{font-size:15px}',
    '  .gc-field label{font-size:11.5px}',
    '  .gc-field input{padding:8px 8px;font-size:14px}',
    '  .gc-result{padding:11px 11px 12px}',
    '  .gc-verdict{font-size:18px}',
    '  .gc-dps-line b{font-size:20px}',
    '  .gc-table th,.gc-table td{padding:6px 4px;font-size:12.5px}',
    '  .gc-table thead th{font-size:10px;letter-spacing:.02em}',
    '}'
  ].join('\n');

  /* ======================= УТИЛИТЫ ======================= */
  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function round1(n){ var r = Math.round(n * 10) / 10; return r === 0 ? 0 : r; }
  function fmtNum(n){
    if (n == null || !isFinite(n)) return '—';
    var r = round1(n);
    var s = (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
    return s.charAt(0) === '-' ? '−' + s.slice(1) : s;
  }
  function signed(n, digits){
    digits = digits == null ? 1 : digits;
    var k = Math.pow(10, digits);
    var r = Math.round(n * k) / k;
    if (r === 0) return '0';
    var abs = Math.abs(r);
    var s = (Math.abs(abs - Math.round(abs)) < 1e-9) ? String(Math.round(abs)) : abs.toFixed(digits);
    return (r > 0 ? '+' : '−') + s;
  }
  function plural(n, one, few, many){
    n = Math.abs(Math.round(n)) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }
  function parseNum(v){
    v = String(v == null ? '' : v).trim().replace(',', '.');
    if (!v) return NaN;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }
  function parseNonNeg(v){
    var n = parseNum(v);
    return (!isNaN(n) && n >= 0) ? n : NaN;
  }
  function readStats(){
    var raw;
    try { raw = localStorage.getItem(STATS_KEY); } catch (e) { return null; }
    if (!raw) return null;
    var obj;
    try { obj = JSON.parse(raw); } catch (e) { return null; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    var keys = ['life', 'fireRaw', 'coldRaw', 'lightningRaw', 'chaosRaw', 'spirit', 'str', 'dex', 'int'];
    var out = {}, any = false;
    keys.forEach(function(k){
      var v = obj[k], n = null;
      if (typeof v === 'number' && isFinite(v)) n = v;
      else if (typeof v === 'string' && v.trim() !== '' && isFinite(+v)) n = +v;
      out[k] = n;
      if (n !== null) any = true;
    });
    return any ? out : null;
  }

  /* ======================= РАЗМЕТКА ======================= */
  function fieldHtml(mode, side, f){
    var id = 'gc-' + (mode === 'weapon' ? 'w' : 'a') + '-' + side + '-' + f.key;
    var attrs = 'data-gc-mode="' + mode + '" data-gc-side="' + side + '" data-gc-key="' + f.key + '"';
    var input = f.text
      ? '<input type="text" id="' + id + '" ' + attrs + ' placeholder="' + esc(f.ph) + '" autocomplete="off" spellcheck="false" maxlength="80">'
      : '<input type="number" id="' + id + '" ' + attrs + ' inputmode="decimal" step="' + (f.step || '0.01') + '" placeholder="' + esc(f.ph) + '" autocomplete="off">';
    return '<div class="gc-field">' +
      '<label for="' + id + '">' + esc(f.label) + '</label>' + input +
      (f.key === 'elem' ? '<span class="gc-calc" data-gc-elemcalc="' + side + '"></span>' : '') +
    '</div>';
  }

  function colsHtml(mode, fields){
    return '<div class="gc-cols">' + ['old', 'new'].map(function(side){
      var title = side === 'old' ? 'Сейчас' : 'Кандидат';
      var sub = side === 'old' ? 'что надето сейчас' : 'что предлагают надеть';
      return '<div class="gc-col gc-col--' + side + '">' +
        '<h3 class="gc-col-title">' + title + '<span class="gc-col-sub">' + sub + '</span></h3>' +
        fields.map(function(f){ return fieldHtml(mode, side, f); }).join('') +
      '</div>';
    }).join('') + '</div>';
  }

  function weaponPaneHtml(){
    return '<div class="gc-pane" id="gc-pane-weapon" role="tabpanel" aria-labelledby="gc-tab-weapon" data-gc-pane="weapon">' +
      colsHtml('weapon', FIELDS.weapon) +
      '<div class="gc-result gc-result--idle" id="gc-w-result" aria-live="polite">' +
        '<div class="gc-result-kicker"><span class="gc-rk">Физ. урон в секунду</span>' +
          '<span class="gc-formula">(мин. + макс.) ÷ 2 × атак в секунду · Δ = (новое − старое) ÷ старое × 100</span></div>' +
        '<div class="gc-dps-line" id="gc-w-dps"></div>' +
        '<p class="gc-verdict" id="gc-w-verdict"></p>' +
        '<div class="gc-est" id="gc-w-est" hidden></div>' +
        '<div class="gc-reqbox" id="gc-w-req" hidden></div>' +
      '</div>' +
      '<div class="gc-warnbox">' +
        '<h4 class="gc-warn-title">Из частых ошибок билда</h4>' +
        '<ul class="gc-warn-list">' +
          '<li>С Властью молний добавленный огонь/холод на мече пропадает впустую.</li>' +
          '<li>Не ставь Жестокость на Вихрь — режет стихийный урон вдвое.</li>' +
        '</ul>' +
      '</div>' +
    '</div>';
  }

  function armorPaneHtml(){
    return '<div class="gc-pane" id="gc-pane-armor" role="tabpanel" aria-labelledby="gc-tab-armor" data-gc-pane="armor" hidden>' +
      colsHtml('armor', FIELDS.armor) +
      '<div class="gc-result gc-result--idle" id="gc-a-result" aria-live="polite">' +
        '<div class="gc-result-kicker"><span class="gc-rk">Разница статов</span>' +
          '<span class="gc-formula">новое − старое · пустое поле = 0</span></div>' +
        '<div id="gc-a-deltas"></div>' +
        '<p class="gc-summary" id="gc-a-summary" hidden></p>' +
        '<div class="gc-statsbox" id="gc-a-stats" hidden></div>' +
      '</div>' +
    '</div>';
  }

  function panelHtml(){
    return '' +
      '<section class="slot-panel gc-panel" id="' + PANEL_ID + '" aria-labelledby="gc-title">' +
        '<div class="sec-head"><h2 id="gc-title">Старое против нового</h2><span class="meta">менять или не менять</span></div>' +
        '<details class="gc-details" id="gc-details">' +
          '<summary><span class="gc-sum">Старое против нового · сравнить два предмета</span></summary>' +
          '<div class="gc-body">' +
            '<div class="gc-bar">' +
              '<div class="gc-chips" role="tablist" aria-label="Что сравниваем">' +
                '<button type="button" class="gc-chip" role="tab" id="gc-tab-weapon" aria-controls="gc-pane-weapon" aria-selected="true" data-gc-mode="weapon">Оружие</button>' +
                '<button type="button" class="gc-chip" role="tab" id="gc-tab-armor" aria-controls="gc-pane-armor" aria-selected="false" tabindex="-1" data-gc-mode="armor">Броня / кольцо</button>' +
              '</div>' +
              '<div class="gc-actions">' +
                '<button type="button" class="gc-btn" id="gc-swap" title="Поменять столбцы «Сейчас» и «Кандидат» местами">Поменять местами</button>' +
                '<button type="button" class="gc-btn gc-btn--ghost" id="gc-clear" title="Очистить поля выбранной вкладки">Очистить</button>' +
              '</div>' +
            '</div>' +
            weaponPaneHtml() +
            armorPaneHtml() +
          '</div>' +
        '</details>' +
      '</section>';
  }

  /* ======================= СОСТОЯНИЕ ======================= */
  var state = { mode: 'weapon', weapon: { old: {}, new: {} }, armor: { old: {}, new: {} } };
  var panel, chips = [];
  var inputs = { weapon: { old: {}, new: {} }, armor: { old: {}, new: {} } };
  var wResult, dpsEl, verdictEl, estEl, reqEl, elemCalc = {};
  var aResult, deltasEl, summaryEl, statsEl;

  function loadState(){
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
      if (raw.mode === 'weapon' || raw.mode === 'armor') state.mode = raw.mode;
      MODES.forEach(function(m){
        ['old', 'new'].forEach(function(side){
          var src = raw[m] && raw[m][side];
          if (!src || typeof src !== 'object' || Array.isArray(src)) return;
          FIELDS[m].forEach(function(f){
            var v = src[f.key];
            if (typeof v === 'string') state[m][side][f.key] = v.slice(0, f.text ? 80 : 24);
            else if (typeof v === 'number' && isFinite(v)) state[m][side][f.key] = String(v);
          });
        });
      });
    } catch (e) {}
  }
  function saveState(){
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function gv(m, s, k){
    var inp = inputs[m] && inputs[m][s] && inputs[m][s][k];
    return inp ? inp.value : '';
  }

  /* ======================= РАСЧЁТЫ ======================= */
  /* Штраф к стихийным резистам по уровню (как в features/tips.js и stats-check.js) */
  function resistPenalty(lvl){
    lvl = Math.round(+lvl) || 1;
    if (lvl <= 15) return 0;
    if (lvl <= 32) return -10;
    if (lvl <= 44) return -20;
    if (lvl <= 53) return -30;
    if (lvl <= 59) return -40;
    if (lvl <= 64) return -50;
    return -60;
  }
  function currentLevel(){
    try {
      var app = window.BuildApp;
      if (app && typeof app.getLevel === 'function') {
        var l = +app.getLevel();
        if (isFinite(l) && l > 0) return Math.round(l);
      }
      if (app && typeof app.getState === 'function') {
        var s = app.getState();
        if (s && isFinite(+s.level) && +s.level > 0) return Math.round(+s.level);
      }
    } catch (e) {}
    return 1;
  }

  /* ----- оружие ----- */
  function updateWeapon(){
    var oMin = parseNonNeg(gv('weapon', 'old', 'min'));
    var oMax = parseNonNeg(gv('weapon', 'old', 'max'));
    var oAps = parseNonNeg(gv('weapon', 'old', 'aps'));
    var nMin = parseNonNeg(gv('weapon', 'new', 'min'));
    var nMax = parseNonNeg(gv('weapon', 'new', 'max'));
    var nAps = parseNonNeg(gv('weapon', 'new', 'aps'));

    var oOk = !isNaN(oMin) && !isNaN(oMax) && !isNaN(oAps) && oAps > 0 && oMin <= oMax;
    var nOk = !isNaN(nMin) && !isNaN(nMax) && !isNaN(nAps) && nAps > 0 && nMin <= nMax;
    var oDps = oOk ? ((oMin + oMax) / 2) * oAps : NaN;
    var nDps = nOk ? ((nMin + nMax) / 2) * nAps : NaN;

    /* добавленный стихийный урон — отдельная оценка (средний × APS) */
    var oElem = parseNonNeg(gv('weapon', 'old', 'elem'));
    var nElem = parseNonNeg(gv('weapon', 'new', 'elem'));
    var oElemHas = !isNaN(oElem) && oElem > 0;
    var nElemHas = !isNaN(nElem) && nElem > 0;
    var oElemDps = (oElemHas && !isNaN(oAps) && oAps > 0) ? oElem * oAps : NaN;
    var nElemDps = (nElemHas && !isNaN(nAps) && nAps > 0) ? nElem * nAps : NaN;
    if (elemCalc.old) elemCalc.old.textContent = oElemHas ? (isNaN(oElemDps) ? 'нужна скорость атаки' : '≈ ' + oElemDps.toFixed(1) + ' в сек') : '';
    if (elemCalc.new) elemCalc.new.textContent = nElemHas ? (isNaN(nElemDps) ? 'нужна скорость атаки' : '≈ ' + nElemDps.toFixed(1) + ' в сек') : '';

    var kind = 'idle', verdict = '', dpsHtml = '';
    if (oOk && nOk) {
      if (oDps > 0) {
        var delta = (nDps - oDps) / oDps * 100;
        var rd = round1(delta);
        var dTxt = signed(delta, 1) + '%';
        if (Math.abs(rd) < SAME_EPS) { kind = 'same'; verdict = 'Примерно одинаково: ' + dTxt + ' физ. урона'; }
        else if (rd > 0) { kind = 'up'; verdict = 'Менять: ' + dTxt + ' физ. урона'; }
        else { kind = 'down'; verdict = 'Не менять: ' + dTxt + ' физ. урона'; }
        dpsHtml = '<span class="gc-dps-old">Сейчас <b>' + oDps.toFixed(1) + '</b></span>' +
          '<span class="gc-dps-arrow" aria-hidden="true">→</span>' +
          '<span class="gc-dps-new">Кандидат <b>' + nDps.toFixed(1) + '</b></span>' +
          '<span class="gc-dps-unit">физ. урона в секунду</span>' +
          '<span class="gc-dps-badge gc-dps-badge--' + kind + '">' + dTxt + '</span>';
      } else {
        kind = 'same';
        verdict = 'Старый DPS равен нулю — процент не посчитать. Кандидат: ' + nDps.toFixed(1) + ' в сек.';
        dpsHtml = '<span class="gc-dps-old">Сейчас <b>0.0</b></span>' +
          '<span class="gc-dps-arrow" aria-hidden="true">→</span>' +
          '<span class="gc-dps-new">Кандидат <b>' + nDps.toFixed(1) + '</b></span>' +
          '<span class="gc-dps-unit">физ. урона в секунду</span>';
      }
    } else if (oOk || nOk) {
      dpsHtml = (oOk
          ? '<span class="gc-dps-old">Сейчас <b>' + oDps.toFixed(1) + '</b></span><span class="gc-dps-unit">физ. урона в секунду</span>'
          : '') +
        (nOk
          ? '<span class="gc-dps-new">Кандидат <b>' + nDps.toFixed(1) + '</b></span><span class="gc-dps-unit">физ. урона в секунду</span>'
          : '');
      verdict = 'Заполни мин., макс. урон и атак в секунду для обоих предметов (мин. ≤ макс., атак в секунду > 0) — посчитаю физ. DPS и разницу.';
    } else {
      verdict = 'Введи мин. и макс. физ. урон и атак в секунду для «Сейчас» и «Кандидат» — покажу физ. DPS и выгоду замены.';
    }

    wResult.classList.remove('gc-result--idle', 'gc-result--up', 'gc-result--down', 'gc-result--same');
    wResult.classList.add('gc-result--' + kind);
    dpsEl.innerHTML = dpsHtml;
    verdictEl.textContent = verdict;

    /* стихийный урон — отдельной строкой, в вердикт не входит */
    if (!isNaN(oElemDps) || !isNaN(nElemDps)) {
      estEl.hidden = false;
      var nums = 'Сейчас: ' + (isNaN(oElemDps) ? '—' : '≈ ' + oElemDps.toFixed(1)) +
        ' → Кандидат: ' + (isNaN(nElemDps) ? '—' : '≈ ' + nElemDps.toFixed(1)) + ' в секунду';
      if (!isNaN(oElemDps) && !isNaN(nElemDps) && oElemDps > 0) {
        nums += ' · ' + signed((nElemDps - oElemDps) / oElemDps * 100, 1) + '%';
      }
      estEl.innerHTML = '<span class="gc-est-title">Добавленный стихийный урон · отдельная оценка</span>' +
        '<span class="gc-est-nums">' + nums + '</span>' +
        '<span class="gc-est-note">средний стихийный урон × атак в секунду — оценка без эффективности навыка; в вердикте не участвует</span>';
    } else {
      estEl.hidden = true;
      estEl.innerHTML = '';
    }

    /* требования кандидата к 54 ур. */
    var rs = parseNonNeg(gv('weapon', 'new', 'reqStr'));
    var rd = parseNonNeg(gv('weapon', 'new', 'reqDex'));
    var hasRs = !isNaN(rs), hasRd = !isNaN(rd);
    if (!hasRs && !hasRd) {
      reqEl.hidden = true;
      reqEl.innerHTML = '';
      reqEl.classList.remove('gc-reqbox--ok', 'gc-reqbox--bad');
    } else {
      reqEl.hidden = false;
      var lacks = [], good = [];
      if (hasRs) {
        if (rs > REQ_STR) lacks.push(fmtNum(rs - REQ_STR) + ' Силы');
        else good.push('Сила ' + fmtNum(rs) + ' ≤ ' + REQ_STR);
      }
      if (hasRd) {
        if (rd > REQ_DEX) lacks.push(fmtNum(rd - REQ_DEX) + ' Ловкости');
        else good.push('Ловкость ' + fmtNum(rd) + ' ≤ ' + REQ_DEX);
      }
      var main, hint;
      if (lacks.length) {
        reqEl.classList.remove('gc-reqbox--ok');
        reqEl.classList.add('gc-reqbox--bad');
        main = 'Требования к ' + REQ_LEVEL + ' ур.: не хватает ' + lacks.join(' и ') + '.';
        if (good.length) main += ' ' + good.join(', ') + ' — хватает.';
        hint = 'Артефакты ваал снижают требования на 30% — с ними хватит Силы ' +
          Math.ceil(REQ_STR * (1 - VAAL_CUT)) + ' и Ловкости ' + Math.ceil(REQ_DEX * (1 - VAAL_CUT)) +
          ' (вместо ' + REQ_STR + ' / ' + REQ_DEX + ').';
      } else {
        reqEl.classList.remove('gc-reqbox--bad');
        reqEl.classList.add('gc-reqbox--ok');
        main = 'Требования к ' + REQ_LEVEL + ' ур.: хватает — ' + good.join(', ') + '.';
        hint = 'Артефакты ваал снижают требования на 30% — пригодятся, если попадётся меч с требованиями выше ' + REQ_STR + ' / ' + REQ_DEX + '.';
      }
      reqEl.innerHTML = '<p class="gc-req-main">' + main + '</p><p class="gc-req-hint">' + hint + '</p>';
    }
  }

  /* ----- броня / кольцо ----- */
  function armorNum(side, key){
    var n = parseNum(gv('armor', side, key));
    return isNaN(n) ? 0 : n;
  }

  function updateArmor(){
    var rowsHtml = '', sumParts = [], anyRow = false, anyDelta = false;
    var deltas = {};
    ARMOR_STATS.forEach(function(s){
      var o = armorNum('old', s.key), n = armorNum('new', s.key);
      var d = n - o;
      deltas[s.key] = d;
      if (o === 0 && n === 0) return;
      anyRow = true;
      var cls = d > 0 ? 'up' : (d < 0 ? 'down' : 'zero');
      if (d !== 0) {
        anyDelta = true;
        sumParts.push('<span class="gc-sum-part gc-sum-part--' + cls + '">' +
          signed(d, 1) + (s.unit === '%' ? '%' : '') + ' ' + s.gen + '</span>');
      }
      rowsHtml += '<tr><th scope="row">' + s.label + '</th>' +
        '<td>' + fmtNum(o) + (s.unit === '%' ? '%' : '') + '</td>' +
        '<td>' + fmtNum(n) + (s.unit === '%' ? '%' : '') + '</td>' +
        '<td class="gc-d--' + cls + '">' + signed(d, 1) + (s.unit === '%' ? '%' : '') + '</td></tr>';
    });

    aResult.classList.remove('gc-result--idle', 'gc-result--up', 'gc-result--down', 'gc-result--same');
    if (!anyRow) {
      aResult.classList.add('gc-result--idle');
      deltasEl.innerHTML = '<p class="gc-idle">Введи жизнь, резисты и остальные статы для «Сейчас» и «Кандидат» — покажу таблицу разницы и итог.</p>';
      summaryEl.hidden = true;
      summaryEl.innerHTML = '';
    } else {
      aResult.classList.add(anyDelta ? 'gc-result--same' : 'gc-result--idle');
      deltasEl.innerHTML = '<div class="gc-table-wrap"><table class="gc-table">' +
        '<caption class="gc-sr">Разница статов: кандидат минус сейчас</caption>' +
        '<thead><tr><th scope="col">Параметр</th><th scope="col">Сейчас</th><th scope="col">Кандидат</th><th scope="col">Разница</th></tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody></table></div>';
      summaryEl.hidden = false;
      summaryEl.innerHTML = '<span class="gc-sum-label">Итог:</span> ' +
        (sumParts.length ? sumParts.join(', ') : '<span class="gc-sum-part gc-sum-part--zero">без изменений</span>');
    }

    /* проверка по 'poe2-my-stats-v1' — только если там есть сырые резисты */
    var stats = readStats();
    var hasAnyRes = !!(stats && (stats.fireRaw !== null || stats.coldRaw !== null || stats.lightningRaw !== null || stats.chaosRaw !== null));
    if (!hasAnyRes) {
      statsEl.hidden = true;
      statsEl.innerHTML = '';
      return;
    }
    var lvl = currentLevel();
    var pen = resistPenalty(lvl);
    var nowParts = [], warnItems = [], unchecked = [], checkedChanged = 0;

    RES_ELEM.forEach(function(e){
      var raw = stats[e.rawKey];
      if (raw === null) {
        if (deltas[e.key] !== 0) unchecked.push(e.acc);
        return;
      }
      var oldTotal = raw + pen;
      var newTotal = raw + deltas[e.key] + pen;
      nowParts.push(e.acc + ' ' + fmtNum(oldTotal) + '%');
      if (deltas[e.key] !== 0) {
        checkedChanged++;
        /* предупреждаем, если замена уводит ниже капа (или усугубляет уже просевший резист) */
        if (newTotal < RES_CAP && (oldTotal >= RES_CAP || newTotal < oldTotal)) {
          warnItems.push('после замены ' + e.acc + ' станет ' + fmtNum(newTotal) + '% — ниже капа ' + RES_CAP +
            '% (сейчас ' + fmtNum(oldTotal) + '%)');
        }
      }
    });
    /* хаос: штрафа уровня нет, цель — не ниже нуля */
    if (stats.chaosRaw !== null) {
      var cRaw = stats.chaosRaw, cNew = cRaw + deltas.chaos;
      nowParts.push('хаос ' + fmtNum(cRaw) + '%');
      if (deltas.chaos !== 0) {
        checkedChanged++;
        if (cNew < 0 && (cRaw >= 0 || cNew < cRaw)) {
          warnItems.push('после замены хаос станет ' + fmtNum(cNew) + '% — ниже нуля (сейчас ' + fmtNum(cRaw) + '%)');
        }
      }
    } else if (deltas.chaos !== 0) {
      unchecked.push('хаос');
    }

    var h = '<p class="gc-stats-head">Проверка по твоим статам · ' + lvl + ' ур., штраф к стихиям ' + fmtNum(pen) + '%</p>' +
      '<p class="gc-stats-now">Сейчас: ' + nowParts.join(', ') + '.</p>';
    if (warnItems.length) {
      h += '<ul class="gc-warn-list gc-stats-warn">' + warnItems.map(function(t){ return '<li>' + t + '</li>'; }).join('') + '</ul>';
    } else if (checkedChanged === 0) {
      h += '<p class="gc-stats-note">Введи резисты на предметах — проверю, не просядет ли итог после замены ниже капа ' + RES_CAP + '%.</p>';
    } else if (!unchecked.length) {
      h += '<p class="gc-stats-ok">После замены резисты не просядут ниже капа ' + RES_CAP + '%.</p>';
    }
    if (unchecked.length) {
      h += '<p class="gc-stats-note">В «Мои статы» нет ' +
        unchecked.map(function(k){ return '«' + RES_LABELS[k] + '»'; }).join(', ') + ' — эту строку проверь вручную.</p>';
    }
    statsEl.hidden = false;
    statsEl.innerHTML = h;
  }

  function recalc(mode){
    if (mode === 'armor') updateArmor();
    else updateWeapon();
  }

  /* ======================= ИНТЕРАКТИВ ======================= */
  function setMode(mode, focus){
    if (mode !== 'weapon' && mode !== 'armor') mode = 'weapon';
    state.mode = mode;
    chips.forEach(function(chip){
      var m = chip.getAttribute('data-gc-mode');
      var on = m === mode;
      chip.setAttribute('aria-selected', on ? 'true' : 'false');
      chip.tabIndex = on ? 0 : -1;
      if (on && focus) { try { chip.focus(); } catch (e) {} }
      var pane = panel.querySelector('[data-gc-pane="' + m + '"]');
      if (pane) pane.hidden = !on;
    });
    saveState();
    recalc(mode);
  }

  function applyState(){
    MODES.forEach(function(m){
      ['old', 'new'].forEach(function(side){
        FIELDS[m].forEach(function(f){
          var inp = inputs[m][side][f.key];
          if (inp) inp.value = state[m][side][f.key] || '';
        });
      });
    });
    setMode(state.mode, false);
  }

  function swapSides(){
    var mode = state.mode;
    FIELDS[mode].forEach(function(f){
      var a = state[mode].old[f.key] || '';
      var b = state[mode].new[f.key] || '';
      state[mode].old[f.key] = b;
      state[mode].new[f.key] = a;
      inputs[mode].old[f.key].value = b;
      inputs[mode].new[f.key].value = a;
    });
    saveState();
    recalc(mode);
  }

  function clearMode(){
    var mode = state.mode;
    FIELDS[mode].forEach(function(f){
      state[mode].old[f.key] = '';
      state[mode].new[f.key] = '';
      inputs[mode].old[f.key].value = '';
      inputs[mode].new[f.key].value = '';
    });
    saveState();
    recalc(mode);
  }

  function init(){
    if (document.getElementById(PANEL_ID)) return;
    var host = document.getElementById('slot-footer');
    if (!host) return;

    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);

    var holder = document.createElement('div');
    holder.innerHTML = panelHtml();
    panel = holder.firstElementChild;
    host.appendChild(panel);

    chips = Array.prototype.slice.call(panel.querySelectorAll('.gc-chip'));
    Array.prototype.slice.call(panel.querySelectorAll('input[data-gc-key]')).forEach(function(inp){
      var m = inp.getAttribute('data-gc-mode');
      var s = inp.getAttribute('data-gc-side');
      var k = inp.getAttribute('data-gc-key');
      if (inputs[m] && inputs[m][s]) inputs[m][s][k] = inp;
    });

    wResult = panel.querySelector('#gc-w-result');
    dpsEl = panel.querySelector('#gc-w-dps');
    verdictEl = panel.querySelector('#gc-w-verdict');
    estEl = panel.querySelector('#gc-w-est');
    reqEl = panel.querySelector('#gc-w-req');
    elemCalc.old = panel.querySelector('[data-gc-elemcalc="old"]');
    elemCalc.new = panel.querySelector('[data-gc-elemcalc="new"]');
    aResult = panel.querySelector('#gc-a-result');
    deltasEl = panel.querySelector('#gc-a-deltas');
    summaryEl = panel.querySelector('#gc-a-summary');
    statsEl = panel.querySelector('#gc-a-stats');

    loadState();
    applyState();

    /* ввод */
    panel.addEventListener('input', function(e){
      var inp = e.target;
      if (!inp || !inp.getAttribute) return;
      var k = inp.getAttribute('data-gc-key');
      if (!k) return;
      var m = inp.getAttribute('data-gc-mode');
      var s = inp.getAttribute('data-gc-side');
      if (!state[m] || !state[m][s]) return;
      state[m][s][k] = inp.value;
      saveState();
      recalc(m);
    });

    /* чипы режимов */
    chips.forEach(function(chip){
      chip.addEventListener('click', function(){
        setMode(chip.getAttribute('data-gc-mode'), false);
      });
      chip.addEventListener('keydown', function(e){
        var k = e.key, idx = chips.indexOf(chip), next = -1;
        if (k === 'ArrowRight' || k === 'ArrowDown') next = (idx + 1) % chips.length;
        else if (k === 'ArrowLeft' || k === 'ArrowUp') next = (idx - 1 + chips.length) % chips.length;
        else if (k === 'Home') next = 0;
        else if (k === 'End') next = chips.length - 1;
        if (next < 0) return;
        e.preventDefault();
        setMode(chips[next].getAttribute('data-gc-mode'), true);
      });
    });

    panel.querySelector('#gc-swap').addEventListener('click', swapSides);
    panel.querySelector('#gc-clear').addEventListener('click', clearMode);

    /* уровень мог измениться — обновить штраф в проверке резистов */
    try {
      var app = window.BuildApp;
      if (app && typeof app.on === 'function') app.on('render', updateArmor);
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
