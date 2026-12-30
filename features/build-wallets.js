/* features/build-wallets.js — панель «Три кошелька и развилка» для трекера
 * «Дуэлянт — журнал прокачки» (PoE 2, 1.0, русский клиент).
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel.
 * Внутри — свёрнутый по умолчанию <details>:
 *   A) «Три кошелька» — 4 точки (23 ур. Вихрь, 41–53 ур. Разрубатель миров,
 *      54 ур. Жертва Оро, 65+ Атлас/эндгейм) × 3 кошелька (минимум / комфорт / топ);
 *   B) «Развилка на 54» — 4 варианта, таблица сравнения и честная рекомендация.
 *
 * Данные — из builds/duelist-oro.js (GEAR/STATS/SHOP/TREE_PLAN/PREP и т.д.),
 * features/craft-helper.js (планы крафта, валюты, цены-ориентиры) и гайдов 1.0
 * (Ulfhednar/Mobalytics, Perra Gaming, pathofexile2guide). Цифры не выдуманы:
 * известна только цена Жертвы Оро (~0,1 Божественной сферы) и ориентиры
 * craft-helper (рарки 1–2 Сферы возвышения, ориентир до 5); остальное —
 * «дёшево / средне / цена на торговле».
 *
 * Стили встроены (префикс bw-), внешних зависимостей и сети нет.
 * Уровень из BuildApp.getLevel() подсвечивает ближайшую точку кошелька;
 * обновление — на BuildApp.on('render'|'build').
 */
(function () {
  'use strict';

  var PANEL_ID = 'build-wallets';
  var STYLE_ID = 'bw-style';

  if (document.getElementById(PANEL_ID) || document.getElementById(STYLE_ID)) return;

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    /* panel */
    '.bw-panel{position:relative;overflow:hidden}',
    '.bw-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent)}',
    '.bw-panel .sec-head{margin-bottom:8px}',
    '.bw-panel .sec-head .meta{white-space:normal}',
    '.bw-lead{margin:0 0 12px;color:var(--ink-dim);font-size:14.5px;line-height:1.55;max-width:84ch}',
    '.bw-lead b{color:var(--ink);font-weight:600}',

    /* outer details */
    '.bw-details{border-top:1px solid var(--line);margin-top:2px}',
    '.bw-details > summary{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;padding:13px 2px 12px;cursor:pointer;list-style:none;border-radius:2px}',
    '.bw-details > summary::-webkit-details-marker{display:none}',
    '.bw-details > summary::marker{content:""}',
    '.bw-details > summary::before{content:"";flex:none;width:7px;height:7px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.bw-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.bw-sum-main{min-width:0;font:400 17px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:anywhere;transition:color .15s ease}',
    '.bw-details[open] .bw-sum-main{color:var(--ink)}',
    '.bw-sum-sub{min-width:0;color:var(--mute);font-size:12.5px;line-height:1.4}',
    '.bw-sum-chev{flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.bw-details[open] > summary .bw-sum-chev{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.bw-details > summary:hover .bw-sum-main{color:#f0c987}',
    '.bw-details > summary:hover .bw-sum-chev{border-color:var(--ember)}',
    '.bw-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.bw-details[open] > summary{margin-bottom:4px}',
    '.bw-body{padding:2px 0 4px}',

    /* quick jump */
    '.bw-jump{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}',
    '.bw-jump a{display:inline-flex;align-items:baseline;gap:5px;padding:4px 9px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font-size:12.5px;line-height:1.4;text-decoration:none;transition:border-color .15s ease,color .15s ease}',
    '.bw-jump a b{font-weight:600;color:var(--brass)}',
    '.bw-jump a:hover{border-color:var(--ember);color:var(--ink)}',
    '.bw-jump a:hover b{color:var(--ember)}',

    /* current level note */
    '.bw-now-note{margin:0 0 14px;padding:8px 12px;border:1px solid var(--line);border-left:2px solid var(--ember);border-radius:2px;background:rgba(255,138,61,.06);color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.bw-now-note b{color:var(--ink);font-weight:600}',

    /* blocks */
    '.bw-block{margin-top:4px;scroll-margin-top:12px}',
    '.bw-block + .bw-block{margin-top:26px;padding-top:22px;border-top:1px solid var(--line)}',
    '.bw-block-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:5px 10px;margin:0 0 8px}',
    '.bw-block-head h3{margin:0;font:400 20px/1.2 var(--f-display);color:var(--ink);letter-spacing:.005em}',
    '.bw-block-meta{margin-left:auto;color:var(--mute);font-size:12.5px;line-height:1.4}',
    '.bw-block-lead{margin:0 0 14px;color:var(--ink-dim);font-size:13.5px;line-height:1.52;max-width:84ch}',
    '.bw-block-lead b{color:var(--ink);font-weight:600}',

    /* wallet point */
    '.bw-point{padding:14px 14px 15px;border:1px solid var(--line);border-radius:4px;background:linear-gradient(180deg,#18120f,#14100d);min-width:0;scroll-margin-top:12px}',
    '.bw-point + .bw-point{margin-top:12px}',
    '.bw-point.is-now{border-color:rgba(255,138,61,.5);background:linear-gradient(180deg,#1d1612,#15100d);box-shadow:inset 0 0 0 1px rgba(255,138,61,.08),0 0 26px -18px rgba(255,138,61,.55)}',
    '.bw-point-head{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;margin:0 0 7px}',
    '.bw-lvl{flex:none;display:inline-block;padding:1px 8px;border-radius:2px;background:var(--brass);color:#1a0f08;font:400 12.5px/1.6 var(--f-display);white-space:nowrap;letter-spacing:.01em}',
    '.bw-point.is-now .bw-lvl{background:var(--ember)}',
    '.bw-point-title{margin:0;font:400 18px/1.25 var(--f-display);color:var(--ink);letter-spacing:.005em;min-width:0}',
    '.bw-point-kind{color:var(--mute);font-size:12.5px;line-height:1.5}',
    '.bw-now-badge{display:none;flex:none;margin-left:auto;padding:2px 8px;border:1px solid var(--ember);border-radius:2px;color:#ffd2b0;background:rgba(255,138,61,.12);font:600 10px/1.55 var(--f-body);letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}',
    '.bw-point.is-now .bw-now-badge{display:inline-block}',
    '.bw-point-lead{margin:0 0 8px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:86ch}',
    '.bw-point-lead b{color:var(--ink);font-weight:600}',
    '.bw-point-stats{margin:0 0 11px;padding:7px 10px;border-left:2px solid var(--line-2);border-radius:0 2px 2px 0;background:rgba(255,255,255,.022);color:var(--ink-dim);font-size:12.5px;line-height:1.5}',
    '.bw-point-stats b{color:var(--brass);font-weight:600}',

    /* wallet cards */
    '.bw-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:stretch}',
    '.bw-card{display:flex;flex-direction:column;min-width:0;padding:11px 12px 12px;border:1px solid var(--line);border-top:2px solid var(--bw-accent,var(--line-2));border-radius:3px;background:#15100d}',
    '.bw-card--min{--bw-accent:var(--ok)}',
    '.bw-card--comfort{--bw-accent:var(--brass)}',
    '.bw-card--top{--bw-accent:var(--ember);background:linear-gradient(180deg,#1a1310,#15100d)}',
    '.bw-tier{margin:0 0 1px;font:600 13.5px/1.3 var(--f-body);letter-spacing:.01em}',
    '.bw-card--min .bw-tier{color:var(--ok)}',
    '.bw-card--comfort .bw-tier{color:var(--brass)}',
    '.bw-card--top .bw-tier{color:#ffbd8f}',
    '.bw-tier-sub{display:block;margin:0 0 9px;color:var(--mute);font-size:11.5px;line-height:1.4}',
    '.bw-rows{margin:0 0 9px;padding:0;display:flex;flex-direction:column;border-top:1px solid var(--line)}',
    '.bw-row{display:grid;grid-template-columns:86px minmax(0,1fr);gap:2px 9px;padding:6px 0;border-bottom:1px solid var(--line)}',
    '.bw-row dt{color:var(--brass);font-size:11.5px;line-height:1.42;font-weight:600;letter-spacing:.01em;overflow-wrap:anywhere}',
    '.bw-row dd{margin:0;color:var(--ink-dim);font-size:12.5px;line-height:1.47;overflow-wrap:anywhere}',
    '.bw-row dd b{color:var(--ink);font-weight:600}',
    '.bw-card--top .bw-row dt{color:#e8c58a}',

    /* price tags */
    '.bw-tag{display:inline-block;padding:0 5px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:600 9.5px/1.7 var(--f-body);letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;vertical-align:1px}',
    '.bw-tag--low{color:var(--ok);border-color:rgba(143,191,106,.42);background:rgba(143,191,106,.07)}',
    '.bw-tag--mid{color:var(--brass);border-color:rgba(217,178,106,.42);background:rgba(217,178,106,.07)}',
    '.bw-tag--market{color:var(--mute);border-color:var(--line-2);background:#17110d}',

    /* skip / order */
    '.bw-mini{margin-top:7px;padding:8px 9px 9px;border:1px solid var(--line);border-radius:2px;background:rgba(255,255,255,.018);min-width:0}',
    '.bw-mini h6{display:flex;align-items:center;gap:6px;margin:0 0 5px;font:600 10.5px/1.35 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass)}',
    '.bw-mini h6::before{content:"";flex:none;width:5px;height:5px;background:currentColor;transform:rotate(45deg)}',
    '.bw-skip h6{color:#e7a38f}',
    '.bw-skip h6::before{background:var(--blood)}',
    '.bw-mini ul,.bw-mini ol{margin:0;padding:0 0 0 15px;display:flex;flex-direction:column;gap:4px}',
    '.bw-mini li{color:var(--ink-dim);font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.bw-mini li::marker{color:var(--mute);font-size:11.5px}',
    '.bw-mini li b{color:var(--ink);font-weight:600}',
    '.bw-order ol{padding-left:16px}',

    /* fork cards */
    '.bw-forks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}',
    '.bw-fork{display:flex;flex-direction:column;min-width:0;padding:12px 13px 13px;border:1px solid var(--line);border-left:3px solid var(--bw-accent,var(--line-2));border-radius:3px;background:#15100d}',
    '.bw-fork--stay{--bw-accent:var(--brass)}',
    '.bw-fork--oro{--bw-accent:var(--ember);background:linear-gradient(180deg,rgba(255,138,61,.075),rgba(255,138,61,.015) 70%,#15100d)}',
    '.bw-fork--parry{--bw-accent:var(--ok)}',
    '.bw-fork--guides{--bw-accent:var(--brass)}',
    '.bw-fork-head{display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px 8px;margin:0 0 6px}',
    '.bw-fork-no{flex:none;font:400 12.5px/1.75 var(--f-display);color:var(--ember);opacity:.85;letter-spacing:.03em}',
    '.bw-fork-title{margin:0;min-width:0;font:400 16.5px/1.28 var(--f-display);color:var(--ink);letter-spacing:.005em;overflow-wrap:anywhere}',
    '.bw-fork-tag{flex:none;margin-left:auto;padding:2px 7px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--brass);font:600 10.5px/1.5 var(--f-body);letter-spacing:.03em;white-space:nowrap}',
    '.bw-fork--oro .bw-fork-tag{border-color:rgba(255,138,61,.55);background:rgba(255,138,61,.12);color:#ffd2b0}',
    '.bw-fork--parry .bw-fork-tag{border-color:rgba(143,191,106,.45);background:rgba(143,191,106,.07);color:var(--ok)}',
    '.bw-fork-lead{margin:0 0 8px;color:var(--ink-dim);font-size:13px;line-height:1.49}',
    '.bw-fork-lead b{color:var(--ink);font-weight:600}',
    '.bw-fork-facts{margin:0;display:flex;flex-direction:column;border-top:1px solid var(--line)}',
    '.bw-fork-fact{display:grid;grid-template-columns:104px minmax(0,1fr);gap:2px 9px;padding:5px 0;border-bottom:1px solid var(--line)}',
    '.bw-fork-fact dt{color:var(--brass);font-size:11.5px;line-height:1.42;font-weight:600;overflow-wrap:anywhere}',
    '.bw-fork-fact dd{margin:0;color:var(--ink-dim);font-size:12.5px;line-height:1.47;overflow-wrap:anywhere}',
    '.bw-fork-fact dd b{color:var(--ink);font-weight:600}',

    /* comparison table */
    '.bw-table-wrap{margin:0 0 14px;border:1px solid var(--line);border-radius:3px;background:#15100d;overflow-x:auto;-webkit-overflow-scrolling:touch}',
    '.bw-table-wrap:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.bw-table{width:100%;min-width:820px;border-collapse:collapse;table-layout:fixed}',
    '.bw-table th{padding:8px 10px;text-align:left;vertical-align:bottom;font:600 11px/1.35 var(--f-body);letter-spacing:.045em;text-transform:uppercase;color:var(--brass);background:#1a1410;border-bottom:1px solid var(--line-2)}',
    '.bw-table thead th:nth-child(1){width:15%}',
    '.bw-table thead th:nth-child(2){width:15%}',
    '.bw-table thead th:nth-child(3){width:19%}',
    '.bw-table thead th:nth-child(4){width:21%}',
    '.bw-table thead th:nth-child(5){width:17%}',
    '.bw-table thead th:nth-child(6){width:13%}',
    '.bw-table tbody th{padding:8px 10px;text-align:left;vertical-align:top;border-top:1px solid var(--line);background:transparent;font:600 12.5px/1.44 var(--f-body);color:var(--ink);overflow-wrap:anywhere}',
    '.bw-table td{padding:8px 10px;vertical-align:top;border-top:1px solid var(--line);font-size:12.5px;line-height:1.46;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.bw-table tbody tr:first-child th,.bw-table tbody tr:first-child td{border-top:0}',
    '.bw-table tbody tr:hover td,.bw-table tbody tr:hover th{background:rgba(255,255,255,.022)}',
    '.bw-table .bw-tr--oro th{color:#ffd2b0;box-shadow:inset 2px 0 0 var(--ember)}',
    '.bw-table .bw-hard{color:#e7a38f;font-weight:600}',
    '.bw-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}',

    /* recommendation */
    '.bw-rec{margin:0 0 2px;padding:12px 14px 13px 15px;border:1px solid rgba(255,138,61,.42);border-left:3px solid var(--ember);border-radius:3px;background:linear-gradient(180deg,rgba(255,138,61,.12),rgba(255,138,61,.025) 75%,#15100d);color:var(--ink-dim);font-size:13.5px;line-height:1.53}',
    '.bw-rec-title{display:flex;align-items:center;gap:7px;margin:0 0 5px;font:600 11.5px/1.3 var(--f-body);letter-spacing:.055em;text-transform:uppercase;color:#ffbd8f}',
    '.bw-rec-title::before{content:"";flex:none;width:5px;height:5px;background:currentColor;transform:rotate(45deg)}',
    '.bw-rec p{margin:0}',
    '.bw-rec p + p{margin-top:6px}',
    '.bw-rec b{color:var(--ink);font-weight:600}',

    /* source note */
    '.bw-source{margin:16px 0 0;padding-top:11px;border-top:1px solid var(--line);color:var(--mute);font-size:12px;line-height:1.52}',

    /* responsive */
    '@media (max-width:900px){',
    '  .bw-panel.slot-panel{padding:18px 16px}',
    '  .bw-cards{grid-template-columns:1fr}',
    '  .bw-point{padding:12px 12px 13px}',
    '}',
    '@media (max-width:760px){',
    '  .bw-forks{grid-template-columns:1fr}',
    '  .bw-table-wrap{border:0;background:none;overflow:visible}',
    '  .bw-table{display:block;min-width:0;table-layout:auto}',
    '  .bw-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}',
    '  .bw-table tbody{display:flex;flex-direction:column;gap:8px}',
    '  .bw-table tr{display:block;padding:10px 12px;border:1px solid var(--line);border-radius:3px;background:#16110e}',
    '  .bw-table tbody th{display:block;width:auto;padding:0 0 4px;border:0;background:none!important;box-shadow:none!important;font:400 15.5px/1.3 var(--f-display);color:var(--ink)}',
    '  .bw-table td{display:block;padding:3px 0;border:0;background:none!important}',
    '  .bw-table td::before{content:attr(data-label);display:block;margin-bottom:1px;font:600 10.5px/1.4 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass);opacity:.85}',
    '  .bw-table tbody tr:hover td,.bw-table tbody tr:hover th{background:none}',
    '  .bw-table .bw-tr--oro{background:linear-gradient(180deg,rgba(255,138,61,.075),rgba(255,138,61,.015) 70%,#16110e);border-color:rgba(255,138,61,.4)}',
    '}',
    '@media (max-width:560px){',
    '  .bw-sum-main{font-size:15.5px}',
    '  .bw-sum-sub{width:100%;padding-left:19px}',
    '  .bw-sum-chev{display:none}',
    '  .bw-fork-tag{white-space:normal;margin-left:0}',

    '  .bw-now-badge{margin-left:0}',
    '  .bw-block-meta{margin-left:0;width:100%}',
    '  .bw-block-head h3{font-size:18.5px}',
    '  .bw-point-title{font-size:17px}',
    '}',
    '@media (max-width:480px){',
    '  .bw-row{grid-template-columns:1fr;gap:1px;padding:6px 0}',
    '  .bw-row dt{font-size:10.5px;letter-spacing:.045em;text-transform:uppercase;color:var(--mute)}',
    '  .bw-card--top .bw-row dt{color:var(--mute)}',
    '  .bw-fork-fact{grid-template-columns:1fr;gap:1px}',
    '  .bw-fork-fact dt{font-size:10.5px;letter-spacing:.045em;text-transform:uppercase;color:var(--mute)}',
    '  .bw-point-stats{font-size:12px}',
    '  .bw-mini li,.bw-row dd,.bw-fork-fact dd{font-size:12.5px}',
    '}'
  ].join('\n');

  /* ======================= ДАННЫЕ ======================= */
  var TAG_LOW = ' <span class="bw-tag bw-tag--low">дёшево</span>';
  var TAG_MID = ' <span class="bw-tag bw-tag--mid">средне</span>';
  var TAG_MKT = ' <span class="bw-tag bw-tag--market">цена на торговле</span>';

  var TIERS = [
    { key: 'min', cls: 'bw-card--min', label: 'Минимум — чтобы работало', sub: 'без Божественных сфер · только необходимое' },
    { key: 'comfort', cls: 'bw-card--comfort', label: 'Комфорт', sub: 'разумные вложения' },
    { key: 'top', cls: 'bw-card--top', label: 'Топ', sub: 'куда расти' }
  ];

  var POINTS = [
    /* ---------- 23 ур. — Вихрь ---------- */
    {
      id: '23', lvl: '23 ур.', from: 22, to: 40,
      title: 'Вихрь',
      kind: 'Акт 2 · 22–30 ур.',
      lead: 'Первая настоящая зачистка: держишь <b>Вихрь</b> в толпе и двигаешься. Главное здесь — свежий меч и мана, а не броня.',
      stats: '<b>Ориентир к 23 ур.:</b> жизнь ≈700+, стихии 50–60%+ (с 16 ур. штраф −10%), мана не кончается за пару секунд Вихря.',
      wallets: {
        min: {
          rows: [
            ['Оружие', 'Меч 22–23 ур. с физ-уроном и скоростью атаки — найди или купи; если есть выбор, бери с пометкой «меньше штрафа к скорости передвижения при использовании навыков».' + TAG_LOW],
            ['Кольца', 'Жизнь и стихийные резисты (огонь, холод, молния). После 16 ур. штраф −10% — добери просевшее до 50–60%+.'],
            ['Броня и обувь', 'То, что упало: жизнь и резисты. В пустые гнёзда — малые руны сопротивлений (пустыня, ледник, шторм). Сапоги — со скоростью передвижения, какие есть.'],
            ['Амулет', 'Жизнь и Сила/Ловкость под меч; если Вихрь сушит ману — + к максимуму маны.'],
            ['Пояс и фляги', 'Пояс с жизнью и слотами под обереги (в Долине Титанов дают награду с +1 слотом). Фляга жизни 20+ и фляга маны 20+ — у торговца.' + TAG_LOW],
            ['Бесплатно, но обязательно', '<b>Вечное движение</b> к 23 ур. — иначе Вихрь съест ману за пару секунд; следом <b>Боевой транс</b>. Первое восхождение — <b>Мастер оружия</b> (1 этаж Сехем, Бария Балбалы).']
          ],
          skip: [
            'Красивую дорогую рарку на 23 ур.: меч всё равно меняется каждые ~5 уровней — хватит физ-урона и скорости атаки.',
            'Вторую ауру: до Акта 3 дух только 30 — хватает на Вестник пепла.',
            'Крафт брони и шлема с нуля: жизнь и резисты важнее «красивых» модов, валюту — только в оружие.',
            'Дорогие обереги: пригодятся противоядие, каменный или тающий, если попадутся.'
          ],
          order: [
            'Меч 22–23 ур. с физ-уроном и скоростью атаки.',
            'Кольца, амулет, пояс: жизнь и просевшие стихии до 50–60%+.',
            'Фляга жизни и фляга маны 20+ у торговца.',
            'Руны сопротивлений в гнёзда брони — по мере падения резистов.'
          ]
        },
        comfort: {
          rows: [
            ['Оружие', 'Меч 23 ур. с физ-уроном, скоростью атаки и «меньше штрафа…»; качество Точильным камнем до +20%, в гнёзда — Руна железа (+16% физ. урона) или Руна закалки (6–9 физ. урона).'],
            ['Кольца', 'Жизнь, резисты и добавленный физ. урон (приятный бонус, не вместо защиты). Готовые кольца с 2–3 модами с торговли обычно дешевле крафта.' + TAG_MKT],
            ['Броня и обувь', 'Рарки с жизнью и резистами; сапоги со скоростью 20–30%+. Простые рарки под кампанию — 1–2 Сферы возвышения (ориентир до 5).' + TAG_MID],
            ['Амулет', 'Жизнь, Сила и Ловкость, резисты; + к максимуму маны или восстановление маны, если Вихрь всё ещё просаживает синий запас.'],
            ['Пояс и обереги', 'Пояс с жизнью, резистами и +1–2 слотами под обереги; обереги от огня и заморозки — что нашлось.'],
            ['Фляги и запас', 'Фляга жизни и фляга маны 20+ с качеством (Стекольная масса); заранее копи руны сопротивлений — с 33 ур. штраф вырастет до −20%.']
          ],
          skip: [
            'Уникальные кольца и амулеты под 23 ур. — не нужны.',
            'Сферу алхимии на броню не трать: она пригодится на двуруч 16+ или на ключевые слоты.',
            'Божественные сферы, хаос и предзнаменования — не для кампании.',
            'Крафт с нуля ради пары лишних процентов: проще заменить одну вещь.'
          ],
          order: [
            'Сначала меч 23 ур. с нужными модами и качеством.',
            'Кольца, амулет, пояс — закрыть жизнь и стихии.',
            'Сапоги со скоростью 20–30%+ и фляги с качеством.',
            'Обереги по ситуации; руны сопротивлений — в запас к 30+ ур.'
          ]
        },
        top: {
          rows: [
            ['Оружие', 'Сильный меч 23 ур. под Вихрь (физ-урон, скорость атаки, «меньше штрафа…», Руна железа) — но не вкладывай в него всё: следующие крупные покупки — Эспадон 41–46 и Жертва Оро.'],
            ['Кольца', 'С прицелом на 54: огонь-рез (кольцо с рубином +20–30% или радужное +7–10% ко всем), жизнь и лич — если попадётся недорого.'],
            ['Броня и обувь', 'Рарки с жизнью и резистами, которые можно носить несколько актов; сапоги 30%+ скорости.'],
            ['Амулет и атрибуты', 'Амулет с жизнью, Силой/Ловкостью и резистами про запас: к 54 нужно 62 Силы / 44 Ловкости — вещи с атрибутами не выбрасывай.'],
            ['Обереги и фляга', 'Присматривай обереги к свапу: Избранник Нгамаху (рубиновый), серебряный и растапливающий — они не крафтятся. Фляга жизни с качеством.' + TAG_MKT],
            ['Копилка', 'Не трать Божественные сферы в кампании — откладывай на Жертву Оро (~0,1 Божественной сферы) и обвес к 54.']
          ],
          skip: [
            'Дорогой шлем и броню с модом на урон — урон идёт от оружия и дерева.',
            'Уников «на сейчас»: в плане билда их нет до 54+.',
            'Крафт-лотерею на 23 ур.: база проживёт несколько уровней.'
          ],
          order: [
            'Закрыть меч 23 ур. и капы резистов — без этого не работает ничего.',
            'Начать копить на Жертву Оро (~0,1 Божественной сферы) и обереги.',
            'Собирать вещи с Силой/Ловкостью и огонь-резом про запас под 54.',
            'Следующая крупная покупка — Эспадон 41–46 под Разрубатель миров.'
          ]
        }
      }
    },

    /* ---------- 41–53 ур. — Разрубатель миров ---------- */
    {
      id: '41', lvl: '41–53 ур.', from: 41, to: 53,
      title: 'Разрубатель миров',
      kind: 'Акт 3 → 4 · подготовка свапа',
      lead: 'Боссов бьёт <b>Разрубатель миров</b> во 2-м наборе, пачки — Вихрь в 1-м. Параллельно собираешь всё для свапа на 54: огонь-рез, лич, жизнь, атрибуты.',
      stats: '<b>Ориентир к 45 ур.:</b> стихии 75% (штраф −30%), жизнь ≈1100–1300. <b>К 53–54:</b> жизнь 1500+, огонь-рез 75%+ (лучше 80%+), холод и молния 75%, лич, 62 Силы / 44 Ловкости.',
      wallets: {
        min: {
          rows: [
            ['Оружие', 'Двуруч 41–46 ур. с высоким физ-уроном во 2-й набор; лучшая белая база — <b>Эспадон</b> (45 ур.): 46–96 урона, 1.2 атак/с, ≈85,2 урона в секунду без модов. В 1-м наборе остаётся меч под Вихрь.'],
            ['Крафт меча', 'Эспадон: качество Точильным камнем до +20%; руны — железа (+16% физ. урона), закалки (6–9 физ. урона) или тела (6% физ. урона в здоровье). Превращение → усиление → Сфера царей или Сущность разрушения; мусор на дешёвом шаге — новая база.' + TAG_LOW],
            ['Кольца и перчатки', 'Огонь-рез в первую очередь (на кольце 48+ — 26–30%), жизнь, похищение жизни; холод и молния до 75%. Перчатки: лич, скорость атаки, резисты, жизнь. Готовые 2–3 мода с торговли дешевле крафта.' + TAG_MKT],
            ['Броня и обувь', 'Жизнь, броня или уклонение, резисты: с 45 ур. штраф −30%, с 54 — −40%. Сапоги 30%+ скорости — если ещё нет.'],
            ['Пояс и обереги', 'Пояс с жизнью, резистами и 3 слотами под обереги — к 54 они уже должны помещаться. Обереги: Избранник Нгамаху (рубиновый), серебряный и растапливающий — купить или найти, не крафтятся.'],
            ['Фляга и атрибуты', 'Фляга жизни 40+ и запас зарядов к свапу; качество — Стекольной массой. 62 Силы / 44 Ловкости — добрать амулетом, кольцами, деревом.'],
            ['Копилка', 'Единственная крупная покупка — Жертва Оро (~0,1 Божественной сферы), купить заранее, любой ролл. Остальное в этом кошельке — без Божественных сфер.']
          ],
          skip: [
            'Лотерею Сферы царей на плохой базе: мусорные моды — бери новую базу, валюту не жги.',
            'Сферу хаоса, Божественную, ваал и отмену на кампанийный меч — дорого и рискованно.',
            'Крафт колец, перчаток и брони с нуля: готовые вещи с 2–3 модами часто дешевле.',
            'Сущности и предзнаменования про запас — не для кампании.'
          ],
          order: [
            'Оружие: Эспадон или другой двуруч 41–46 под Разрубатель миров.',
            'Кольца и перчатки с огонь-резом и личем; добить холод и молнию до 75%.',
            'Броня, сапоги, пояс: жизнь, резисты, 3 слота под обереги.',
            'Обереги (Нгамаху, серебряный, растапливающий) и фляга 40+.',
            'Копить ~0,1 Божественной сферы на Жертву Оро; проверить 62 Силы / 44 Ловкости.'
          ]
        },
        comfort: {
          rows: [
            ['Оружие', 'Эспадон 45 ур. с 3–4 полезными модами (проценты физ. урона, добавленный физ. урон, скорость атаки, +уровни меча), качество +20%, руны по вкусу; 4-й мод — Сферой возвышения, если три уже хороши.'],
            ['Кольца', 'Огонь-рез 26–30% (уровень предмета 48+), жизнь 120–139 (54+), лич. Можно крафтить Сущностями: изоляции +21–25% огня, тела +80–99 жизни на кольце — без лотереи Сферы царей.'],
            ['Перчатки', 'Готовые с личем, скоростью атаки, резистами и жизнью; при крафте — Сущность под нужный резист или жизнь.'],
            ['Броня и обувь', 'Рарки с жизнью и резистами, сапоги 30%+ скорости; качество Деталью доспеха на то, что носишь долго; в гнёзда — руны сопротивлений (обычная +14%, большая +18%, безупречная +22%).'],
            ['Пояс и обереги', 'Пояс с 3 слотами; полный набор оберегов: Избранник Нгамаху (рубиновый), серебряный, растапливающий.'],
            ['Фляга и атрибуты', 'Фляга жизни 40+ (к 54 — 54+) с качеством Стекольной массой; атрибуты закрыть кольцами и амулетом с запасом под 62 Силы / 44 Ловкости.'],
            ['Жертва Оро', 'Купить заранее: ~0,1 Божественной сферы, любой ролл; лучшие значения — ближе к 332–410 урона от огня и +22% скорости атаки. Не крафтится.']
          ],
          skip: [
            'Сферу возвышения на 4-й мод, если и трёх хватает — не обязательна.',
            'Оро с идеальным роллом и Божественную сферу на неё — подойдёт любой ролл.',
            'Ваал, хаос, отмену на кампанийные вещи — только риск.',
            'Дорогие уники и щит — их время после 65.'
          ],
          order: [
            'Эспадон с 3–4 модами и качеством +20%.',
            'Кольца и перчатки с огонь-резом, личем и жизнью.',
            'Броня, сапоги, пояс с 3 слотами под обереги.',
            'Обереги и Жертва Оро (~0,1 Божественной сферы).',
            'Проверить 62 Силы / 44 Ловкости и 1500+ жизни перед свапом.'
          ]
        },
        top: {
          rows: [
            ['Оружие', 'Идеальный Эспадон: 4 полезных мода, качество +20%, руны железа и тела; в 1-м наборе — лучший меч под Вихрь. Божественные сферы в кампанийный двуруч не вкладывай: его заменит Жертва Оро.'],
            ['Кольца', 'Два кольца сразу под 54+: огонь-рез 26–30% (48+), жизнь 120–139 (54+), лич; база — кольцо с рубином (+20–30% огня) или радужное (+7–10% ко всем).'],
            ['Перчатки', 'Лич, скорость атаки, резисты и жизнь — перчатки остаются с тобой после свапа.'],
            ['Броня, шлем, сапоги', 'Жизнь 1500+ суммарно и стихии 75%+; сапоги 30%+ скорости; броня и шлем с бронёй или уклонением; качество Деталью доспеха.'],
            ['Пояс и обереги', 'Пояс на 3 оберега и полный набор: Избранник Нгамаху, серебряный, растапливающий — срабатывают сами, следи за зарядами.'],
            ['Чек-лист свапа', '1500+ жизни, огонь-рез 75%+ (лучше 80%+), холод и молния 75%, лич, 62 Силы / 44 Ловкости и ~0,1 Божественной сферы на Оро — только тогда надевать.']
          ],
          skip: [
            'Дорогой шлем или броню ради урона — урон идёт от оружия и дерева.',
            'Оро с идеальным роллом — переплата, любой ролл рабочий.',
            'Сущности и предзнаменования впрок — рынок подскажет цену.',
            'Щит и уникальные вещи под Кровь гиганта — это уже после 65.'
          ],
          order: [
            'Довести оружие и кольца до идеала под 41–53.',
            'Закрыть 1500+ жизни и все стихии 75%.',
            'Докупить обереги и Жертву Оро (~0,1 Божественной сферы).',
            'Сверить 62 Силы / 44 Ловкости — и на 54 делать свап.'
          ]
        }
      }
    },

    /* ---------- 54 ур. — Жертва Оро ---------- */
    {
      id: '54', lvl: '54 ур.', from: 54, to: 64,
      title: 'Жертва Оро',
      kind: 'Акт 5 → 6 · 54–64 ур.',
      lead: 'Надеваешь <b>Жертву Оро</b> — главной кнопкой становится <b>Адский шаг</b>: телепорт-удар по пачкам. Каждый шаг жжёт тебя огнём, поэтому сначала огонь-рез и лич, потом урон.',
      stats: '<b>Ориентир сразу на 54 ур.:</b> огонь-рез 75%+ (лучше 80%+), жизнь 1500+, холод и молния 75% (штраф −40%, с 60 ур. — −50%). <b>Требования Оро:</b> 54 ур., 62 Силы, 44 Ловкости.',
      wallets: {
        min: {
          rows: [
            ['Оружие', 'Жертва Оро (Сумеречный длинный меч, 54 ур.) — ~0,1 Божественной сферы, подойдёт любой ролл, не крафтится. Требования: 54 ур., 62 Силы, 44 Ловкости.'],
            ['Кольца', 'Огонь-рез 75%+ (лучше 80%+) и похищение жизни; холод и молния — до 75%. Готовые кольца с нужными модами с торговли.' + TAG_MKT],
            ['Амулет и перчатки', 'Амулет: жизнь, резисты, атрибуты (добрать 62 Силы / 44 Ловкости). Перчатки: лич, скорость атаки, резисты, жизнь.'],
            ['Броня и обувь', 'То, что уже надето с 45–53 ур.: жизнь 1500+, стихии 75%. После 54 и 60 ур. штраф растёт — добивай просевшее рунами и кольцами.'],
            ['Пояс и обереги', 'Пояс с 3 слотами; Избранник Нгамаху (рубиновый), серебряный и растапливающий — купить или найти, не крафтятся. Нгамаху даёт свирепость от твоего же огня.'],
            ['Фляга', 'Фляга жизни 54+; качество — Стекольной массой, если есть.'],
            ['Порог свапа', 'Не надевай Оро без огонь-реза 75%+, лича и 1500+ жизни. На 60+ сразу бери очки 5–6 восхождения → Артефакты ваал (лич от огня).']
          ],
          skip: [
            'Крафт Жертвы Оро и оберегов — они не крафтятся, только покупка или дроп.',
            'Оро с идеальным роллом: любой ролл рабочий, Божественную сферу на него не трать.',
            'Новый меч под Вихрь: 1-й набор остаётся как есть.',
            'Лишние ауры: духа 60 хватает на Вестник пепла и Берсерка; +40 духа даст квест в Заражённой крипте (58 ур.).',
            'Дорогие обереги сверх трёх — сначала базовый набор.'
          ],
          order: [
            'До 54: огонь-рез 75%+ (лучше 80%+), холод и молния 75%, жизнь 1500+, лич.',
            'Купить Жертву Оро (~0,1 Божественной сферы) и три оберега.',
            'Проверить 62 Силы / 44 Ловкости и надеть Оро.',
            'На 60+ взять очки 5–6 → Артефакты ваал; зайти в Заражённую крипту за +40 духа.'
          ]
        },
        comfort: {
          rows: [
            ['Оружие', 'Жертва Оро с роллом поближе к верху: урон от огня 332–410, скорость атаки +22% (диапазоны 234–268 / 332–410 и +14–22%). Меч даёт Адский шаг и всегда поджигает врагов с полным здоровьем.'],
            ['Кольца', 'Огонь-рез 75%+ (лучше 80%+), лич, жизнь, холод и молния 75%; готовые кольца с 2–3 модами или Сущности под нужный резист и жизнь.'],
            ['Амулет и перчатки', 'Амулет: жизнь, резисты, атрибуты с запасом. Перчатки: лич, скорость атаки, резисты, жизнь.'],
            ['Броня и обувь', 'Броня и шлем: жизнь, резисты, броня или уклонение; сапоги 30%+ скорости; руны сопротивлений по потребности (малая +10%, обычная +14%, большая +18%, безупречная +22%).'],
            ['Пояс и обереги', 'Пояс на 3 слота; полный набор: Нгамаху, серебряный, растапливающий; лишние слоты — под ситуативные обереги (противоядие, каменный).'],
            ['Фляга и дух', 'Фляга 54+ с качеством; к 58–60 зайти в Заражённую крипту за +40 духа (станет 100); духа 60 хватает на Вестник пепла и Берсерка.'],
            ['Восхождение', 'На 60+ — очки 5–6 (Бария Джинна 60+ на 3 этажа или 10 испытаний Ультиматума) → Традиции боя → Артефакты ваал: лич от огня.']
          ],
          skip: [
            'Сферы крафта на Оро и обереги — они не крафтятся.',
            'Лишние камни и ауры «на потом»: пока работают Вестник пепла и Берсерк, остальное ест дух.',
            'Дорогой шлем с модами на урон — жизнь и резисты важнее.',
            'Божественную сферу на ролл Оро — не обязательна.'
          ],
          order: [
            'Проверить порог свапа: огонь-рез, жизнь 1500+, лич, атрибуты.',
            'Оро с хорошим роллом и три оберега.',
            'Кольца и перчатки с личем и резистами.',
            'Дух до 100 и фляга 54+ с качеством.',
            'На 60+ — Артефакты ваал (очки 5–6).'
          ]
        },
        top: {
          rows: [
            ['Оружие', 'Жертва Оро с лучшим роллом: 332–410 урона от огня и +22% скорости атаки; не крафтится — растёт всё остальное вокруг неё.'],
            ['Кольца', 'Огонь-рез 75%+ (лучше 80%+), жизнь, лич, холод и молния 75% — и уже с прицелом на хаос-рез 20–40% к 65 ур.'],
            ['Амулет и перчатки', 'Амулет: жизнь, резисты, хаос-рез, атрибуты. Перчатки: лич, скорость атаки, резисты, жизнь — под эндгейм.'],
            ['Броня, шлем, сапоги', 'Жизнь 1500+, все стихии 75%, хаос-рез; броня или уклонение; сапоги 30%+; на 65 ур. взять Закалённую защиту в дереве (+25% брони, +15% брони против стихий).'],
            ['Пояс и обереги', '3 слота и обязательный набор: Избранник Нгамаху (рубиновый), серебряный, растапливающий — не менять на дешёвые.'],
            ['Фляга и дух', 'Фляга жизни 60+ с качеством; дух 100 после Заражённой крипты — Вестник пепла и Берсерк с запасом.'],
            ['Куда дальше', 'К 65+: Кровь гиганта + щит, макс. огонь-рез, стабильный лич. Цель гайда — ~300 тыс. урона в секунду, но сначала выживаемость.']
          ],
          skip: [
            'Дорогие вещи без резистов и жизни — капы важнее.',
            'Уникальные «игрушки» не из плана билда: уник не заменит капы и жизнь.',
            'Крафт Оро — только покупка или дроп.',
            'Лишние Божественные сферы в ролл — не приоритет.'
          ],
          order: [
            'Огонь-рез 75–80%+, холод и молния 75%, жизнь 1500+.',
            'Оро с лучшим роллом и три оберега.',
            'Кольца и перчатки с личем и хаос-резом.',
            'Фляга 60+ и дух 100.',
            'Копить на Кровь гиганта, щит и атрибуты под неё.'
          ]
        }
      }
    },

    /* ---------- 65+ ур. — Атлас / эндгейм ---------- */
    {
      id: '65', lvl: '65+ ур.', from: 65, to: 100,
      title: 'Атлас и эндгейм',
      kind: 'Атлас · 65+ ур.',
      lead: 'После Акта 6 сразу Атлас: карты, Башни Предтеч, Плитки. С 65 ур. штраф к стихиям −60% — резисты и хаос-рез важнее погони за уроном.',
      stats: '<b>Ориентир к 65 ур.:</b> все стихии 75%, огонь-рез 75%+ (лучше 80%+), жизнь 1500+, хаос-рез 20–40%. <b>К 6+ тиру:</b> хаос-рез 40–50%, к 11+ — ближе к 75%.',
      wallets: {
        min: {
          rows: [
            ['Оружие', 'Та же Жертва Оро; без Крови гиганта двуруч держится двумя руками. 1-й набор — меч под Вихрь, 3-й — молот с Наскоком (по желанию).'],
            ['Кольца', 'Огонь-рез 75%+ (лучше 80%+), холод и молния 75%, жизнь, лич; хаос-рез по возможности 20–40%.'],
            ['Амулет и перчатки', 'Амулет: жизнь, недостающие резисты, хаос-рез. Перчатки: лич, скорость атаки, резисты, жизнь.'],
            ['Броня, шлем, сапоги', 'Жизнь, броня или уклонение, стихии 75% и хаос-рез; сапоги 30%+ скорости.'],
            ['Пояс и обереги', 'Пояс на 3 слота; обязательный набор: Избранник Нгамаху, серебряный, растапливающий.'],
            ['Фляга', 'Фляга жизни 60+ с качеством (Стекольная масса); на картах следи за зарядами.'],
            ['Карты без покупок', 'Путевые камни продаёт Дориани (запас обновляется с уровнем), 3 одинаковых меняются на 1 выше, Могучие боссы дропают камень уровнем выше. Умираешь — ставь до 5 свойств.']
          ],
          skip: [
            'Щит и атрибуты под Кровь гиганта — следующий шаг, а не первый: сначала капы, жизнь и хаос-рез.',
            'Дорогие Плитки и сложные стратегии — для старта Атласа не обязательны.',
            'Уники не из плана билда.',
            '6 свойств на Путевом камне, если умираешь: останется 1 портал.'
          ],
          order: [
            'Закрыть стихии 75% после штрафа −60% и жизнь 1500+.',
            'Огонь-рез 75–80%+ и хаос-рез 20–40%.',
            'Проверить обереги и флягу 60+.',
            'Дальше — Путевые камни и Плитки по мере продвижения.'
          ]
        },
        comfort: {
          rows: [
            ['Оружие', 'Жертва Оро (лучший ролл — приятный бонус); 3-й набор — молот с Наскоком, если нравится прыжок.'],
            ['Кольца', 'Огонь-рез 75–80%+, жизнь, лич, холод и молния 75%, хаос-рез 40–50% к 6+ тиру Путевых камней.'],
            ['Амулет и перчатки', 'Амулет: жизнь, резисты, хаос-рез. Перчатки: лич, скорость атаки, резисты, жизнь.'],
            ['Броня, шлем, сапоги', 'Жизнь 1500+, броня или уклонение, стихии 75%, хаос-рез; сапоги 30%+; качество Деталью доспеха.'],
            ['Пояс и обереги', '3 слота; Нгамаху, серебряный, растапливающий; следи за зарядами.'],
            ['Фляга', 'Фляга 60+ с качеством; на картах не трать все заряды на пачки.'],
            ['Восхождение', 'Очки 7–8: Бария Джинна 75+ (4 этажа) или Начертанный Ультиматум 75+ → ветка защиты → «Изобилие»: лич может поднимать здоровье выше максимума. К 4-му этажу Сехем — 75% сопротивление чести на реликвиях.']
          ],
          skip: [
            'Дорогие Плитки и 200% Делириума без полного древа Атласа — сначала 70 очков и базовая выживаемость.',
            'Щит бесполезен, пока нет Крови гиганта: с Оро в двух руках его не надеть.',
            'Сферу Божественную на Оро — не приоритет.',
            'Уники не из плана.'
          ],
          order: [
            'Капы стихий, жизнь 1500+, огонь-рез 75–80%+.',
            'Хаос-рез 40–50% к 6+ тиру.',
            'Обереги и фляга 60+ с качеством.',
            'Очки 7–8 восхождения → «Изобилие».',
            'Копить на Кровь гиганта, щит и атрибуты.'
          ]
        },
        top: {
          rows: [
            ['Оружие', 'Жертва Оро + щит в левой руке после «Крови гиганта» (с ней двуруч держится одной рукой); щит — жизнь, резисты (в том числе хаос-рез) и блок. 3-й набор — молот с Наскоком.'],
            ['Атрибуты', 'Под «Кровь гиганта» требования к оружию втрое выше, а здоровья от Силы вдвое меньше; «Артефакты ваал» снижают требования на 30% — добирай Силу и Ловкость кольцами, амулетом и деревом до перехода на щит.'],
            ['Кольца', 'Огонь-рез 75%+ (лучше 80%+), холод и молния 75%, жизнь, лич, хаос-рез ближе к 75% к 11+ тиру.'],
            ['Амулет и перчатки', 'Амулет: жизнь, резисты, хаос-рез, атрибуты под Кровь гиганта. Перчатки: лич, скорость атаки, резисты, жизнь.'],
            ['Броня, шлем, сапоги', 'Жизнь, броня или уклонение, стихии 75%, хаос-рез; «Закалённая защита» (+25% брони, +15% брони против стихий) — после Магии крови; сапоги 30%+.'],
            ['Пояс, обереги, фляга', '3 оберега: Нгамаху, серебряный, растапливающий — обязательны и в эндгейме; фляга 60+ с качеством.'],
            ['Цели', 'Жизнь 1500+ с запасом, стабильный лич, ~300 тыс. урона в секунду — цель гайда, но сначала выживаемость; очки 7–8 и макс. огонь-рез.']
          ],
          skip: [
            'Щит и Кровь гиганта без запаса атрибутов — сначала атрибуты.',
            '200% Делириума и дорогие Плитки без полного древа Атласа.',
            '6 свойств на камне, если умираешь.',
            'Сферу Божественную на Оро — ролл не главное.'
          ],
          order: [
            'Капы стихий, жизнь 1500+ и хаос-рез 40–50%.',
            'Очки 7–8 → «Изобилие».',
            'Атрибуты под Кровь гиганта (Сила и Ловкость с запасом).',
            'Кровь гиганта + щит с жизнью, резистами и блоком.',
            'Кольца и амулет под хаос-рез ближе к 75% к 11+ тиру.'
          ]
        }
      }
    }
  ];

  var FORKS = [
    {
      id: 'stay', tag: 'без свапа',
      title: 'Остаться на Вихре и Разрубателе',
      lead: 'Ничего не менять на 54: пачки — Вихрь в 1-м наборе, боссы — связка Кровавый угар → Отдающиеся удары → Разрубатель миров во 2-м. <b>Рабочий вариант, если валюты нет или фликер не по душе.</b>',
      facts: [
        ['Кому', 'Нет валюты на Оро или не нравится фликер; комфортно на привычных кнопках.'],
        ['Плюсы', 'Ничего не покупаешь; знакомая связка уже работает; нет самоподжога — не нужны огонь-рез 80%+ и лич от огня.'],
        ['Минусы', 'Нет телепорт-клира Адского шага; урон по боссам — только связкой с Разрубателем; меч под Вихрь меняй каждые ~5 уровней.'],
        ['Что теряешь', 'Скорость зачистки пачек и мобильность Адского шага — но не работоспособность билда.'],
        ['Бюджет', 'Минимальный: меч под Вихрь и двуруч 41–46 под Разрубатель; Божественные сферы не нужны.'],
        ['Сложность', 'Низкая: привычные кнопки и никаких новых требований к резистам.']
      ],
      table: {
        whom: 'нет валюты на Оро; не нравится фликер',
        plus: 'привычные кнопки; ничего не покупаешь; нет самоподжога',
        minus: 'нет телепорт-клира; урон по боссам — только связкой с Разрубателем; меч под Вихрь меняй каждые ~5 ур.',
        budget: 'минимальный: меч и двуруч, без Божественных сфер',
        hard: 'низкая'
      }
    },
    {
      id: 'oro', tag: 'наш основной путь',
      title: 'Классическая Жертва Оро + Адский шаг',
      lead: 'Наш основной путь с 54 ур.: Оро даёт Адский шаг, Клич преисподней и Вестник пепла чистят пачки, Отдающиеся удары + Адский шаг бьют боссов. <b>Но сначала огонь-рез, лич и жизнь — потом меч.</b>',
      facts: [
        ['Кому', 'Есть ~0,1 Божественной сферы на Оро и обвес; готов собрать огонь-рез 75–80%+, лич и 1500+ жизни; нравится быстрый телепорт-клир.'],
        ['Плюсы', 'Адский шаг — телепорт-удар по пачкам; быстрый клир карт и Атласа; понятный путь роста до 65+ из гайдов.'],
        ['Минусы', 'Самоподжог: каждый Адский шаг жжёт на 400 огня за Жертвенное пламя (до 3). Нужны 62 Силы / 44 Ловкости, три оберега и очки 5–6 на 60+ (Артефакты ваал).'],
        ['Почему огонь-рез и лич', 'У Оро нет физ. урона — весь урон огонь, а Адский шаг ещё и жжёт тебя. Огонь-рез 75–80%+ гасит самоподжог, лич возвращает здоровье; без них Оро убивает своего владельца.'],
        ['Бюджет', 'Оро ~0,1 Божественной сферы + обереги (Избранник Нгамаху, серебряный, растапливающий) и кольца/перчатки с личем — цена на торговле.'],
        ['Сложность', 'Средняя–высокая: следить за зарядами пламени, резистами и личем.']
      ],
      table: {
        whom: 'есть ~0,1 Божественной сферы и обвес; нужен быстрый клир',
        plus: 'телепорт-удар по пачкам; быстрый клир Атласа; основной путь гайдов',
        minus: 'самоподжог 400 огня за пламя (до 3); нужны огонь-рез 75–80%+, лич, 1500+ жизни, 62 Силы / 44 Ловкости',
        budget: 'Оро ~0,1 Божественной сферы + обереги и вещи с личем (цена на торговле)',
        hard: 'средняя–высокая', hardCls: 'bw-hard'
      }
    },
    {
      id: 'parry', tag: 'опция для боссов',
      title: 'Оро + Парирование с баклером',
      lead: '<b>Честно: это опция из гайдов, а не обязательный шаг.</b> В подсказках этапа 31–40 «Парирование» — баклер во 2-м наборе: держишь блок, ловишь удар босса, отвечаешь Окровавленным клинком. С Оро его можно оставить как запасной инструмент для боссов.',
      facts: [
        ['Кому', 'Не хватает урона по боссам или нравится парировать; готов держать второй набор с баклером.'],
        ['Плюсы', 'Баклер покупается у торговца; даёт окно на ответный удар; основной путь не меняет.'],
        ['Минусы', 'Нужен второй набор и тайминг; с Оро двуруч занимает обе руки — баклер только в запасном наборе; отдельных цифр урона нет, это ситуативная опция.'],
        ['Что говорят гайды', 'Приём описан для прокачки (этап 31–40) как способ ответить Окровавленным клинком (по гайду — войти в кровяную стойку), если урон по боссам просел. Обязательным для Оро его никто не называет.'],
        ['Бюджет', 'Дёшево: баклер у торговца.'],
        ['Сложность', 'Высокая: нужен тайминг блока.']
      ],
      table: {
        whom: 'не хватает урона по боссам; нравится парировать',
        plus: 'баклер у торговца; окно на ответный удар; не меняет основной путь',
        minus: 'нужен второй набор и тайминг; с Оро баклер только в запасном наборе; опция, не обязателен',
        budget: 'дёшево: баклер',
        hard: 'высокая (тайминг)', hardCls: 'bw-hard'
      }
    },
    {
      id: 'guides', tag: 'варианты дерева',
      title: 'Варианты гайдов: Боевой транс или «Танец битвы»',
      lead: 'Два пути в дереве, оба ведут к Вечному движению к 23 ур., Выпивохе, Магии крови (60–65) и Закалённой защите. <b>Отличаются тем, что берут раньше.</b>',
      facts: [
        ['Классический путь', 'Сразу после Вечного движения — Боевой транс (+5 очков: три узла на максимум свирепости и сам узел). По словам авторов гайдов, это большая часть урона.'],
        ['Путь с «Танцем битвы»', 'К 23 ур. берут ещё и Танец битвы — +2 очка от Вечного движения, урон от атак при передвижении.'],
        ['Предупреждение', 'В разделе «не бери» прямо сказано: не бери Танец битвы вместо Боевого транса — это лишь альтернатива, а не замена.'],
        ['Кому', 'Новичку — классика с Боевым трансом; если есть +2 очка и хочется раньше добрать урон при передвижении — можно добавить Танец битвы, не отказываясь от Боевого транса.'],
        ['Бюджет', 'Ноль: только дерево; сброс пассивок стоит золото, а не валюту.'],
        ['Сложность', 'Низкая.']
      ],
      table: {
        whom: 'новичку — классика; +2 очка и урон при движении — «Танец битвы»',
        plus: 'оба ведут к Вечному движению, Выпивохе, Магии крови и Закалённой защите',
        minus: '«Танец битвы» не вместо Боевого транса; Боевой транс — большая часть урона',
        budget: '0: только золото на сброс пассивок',
        hard: 'низкая'
      }
    }
  ];

  /* ======================= РАЗМЕТКА ======================= */
  function renderRows(rows) {
    return '<dl class="bw-rows">' + rows.map(function (r) {
      return '<div class="bw-row"><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>';
    }).join('') + '</dl>';
  }

  function renderCard(tier, wallet) {
    return '<div class="bw-card ' + tier.cls + '">' +
      '<h5 class="bw-tier">' + tier.label + '</h5>' +
      '<span class="bw-tier-sub">' + tier.sub + '</span>' +
      renderRows(wallet.rows) +
      '<div class="bw-mini bw-skip"><h6>Можно не покупать</h6><ul>' +
        wallet.skip.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="bw-mini bw-order"><h6>Порядок покупок</h6><ol>' +
        wallet.order.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
      '</ol></div>' +
    '</div>';
  }

  function renderPoint(p) {
    return '<article class="bw-point" id="bw-point-' + p.id + '" data-bw-point="' + p.id + '" data-bw-from="' + p.from + '" data-bw-to="' + p.to + '">' +
      '<div class="bw-point-head">' +
        '<span class="bw-lvl">' + p.lvl + '</span>' +
        '<h4 class="bw-point-title">' + p.title + '</h4>' +
        '<span class="bw-point-kind">' + p.kind + '</span>' +
        '<span class="bw-now-badge">ближайшая точка</span>' +
      '</div>' +
      '<p class="bw-point-lead">' + p.lead + '</p>' +
      '<p class="bw-point-stats">' + p.stats + '</p>' +
      '<div class="bw-cards">' + TIERS.map(function (t) { return renderCard(t, p.wallets[t.key]); }).join('') + '</div>' +
    '</article>';
  }

  function renderFork(f, i) {
    return '<article class="bw-fork bw-fork--' + f.id + '" data-bw-fork="' + f.id + '">' +
      '<div class="bw-fork-head">' +
        '<span class="bw-fork-no" aria-hidden="true">0' + (i + 1) + '</span>' +
        '<h4 class="bw-fork-title">' + f.title + '</h4>' +
        '<span class="bw-fork-tag">' + f.tag + '</span>' +
      '</div>' +
      '<p class="bw-fork-lead">' + f.lead + '</p>' +
      '<dl class="bw-fork-facts">' + f.facts.map(function (x) {
        return '<div class="bw-fork-fact"><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>';
      }).join('') + '</dl>' +
    '</article>';
  }

  function renderTable() {
    var rows = FORKS.map(function (f) {
      var t = f.table;
      var trCls = f.id === 'oro' ? ' class="bw-tr--oro"' : '';
      return '<tr' + trCls + ' data-bw-fork-row="' + f.id + '">' +
        '<th scope="row">' + f.title + '</th>' +
        '<td data-label="Кому">' + t.whom + '</td>' +
        '<td data-label="Плюсы">' + t.plus + '</td>' +
        '<td data-label="Минусы">' + t.minus + '</td>' +
        '<td data-label="Бюджет">' + t.budget + '</td>' +
        '<td data-label="Сложность"' + (t.hardCls ? ' class="' + t.hardCls + '"' : '') + '>' + t.hard + '</td>' +
      '</tr>';
    }).join('');
    return '<div class="bw-table-wrap" role="region" aria-label="Таблица вариантов на 54 уровне" tabindex="0">' +
      '<table class="bw-table">' +
        '<caption class="bw-sr">Сравнение вариантов на 54 уровне: кому подходит, плюсы, минусы, бюджет, сложность</caption>' +
        '<thead><tr>' +
          '<th scope="col">Вариант</th><th scope="col">Кому</th><th scope="col">Плюсы</th>' +
          '<th scope="col">Минусы</th><th scope="col">Бюджет</th><th scope="col">Сложность</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';
  }

  function panelHtml() {
    return '' +
      '<section class="slot-panel bw-panel" id="' + PANEL_ID + '" aria-labelledby="bw-title">' +
        '<div class="sec-head"><h2 id="bw-title">Три кошелька и развилка</h2><span class="meta">минимум / комфорт / топ</span></div>' +
        '<p class="bw-lead">Сколько стоит одеться на каждом отрезке пути и что делать на 54 уровне, если валюты пока нет. <b>Три кошелька</b> — на четыре ключевые точки, <b>развилка</b> — четыре честных варианта без выдуманных цифр урона.</p>' +

        '<details class="bw-details">' +
          '<summary>' +
            '<span class="bw-sum-main">Что купить, если денег мало, и что делать на 54</span>' +
            '<span class="bw-sum-sub">4 точки · 3 кошелька · 4 варианта развилки</span>' +
            '<span class="bw-sum-chev" aria-hidden="true"></span>' +
          '</summary>' +
          '<div class="bw-body">' +
            '<nav class="bw-jump" aria-label="Перейти к разделу">' +
              '<a href="#bw-wallets"><b>Три кошелька</b></a>' +
              '<a href="#bw-point-23"><b>23 ур.</b> Вихрь</a>' +
              '<a href="#bw-point-41"><b>41–53 ур.</b> Разрубатель миров</a>' +
              '<a href="#bw-point-54"><b>54 ур.</b> Жертва Оро</a>' +
              '<a href="#bw-point-65"><b>65+ ур.</b> Атлас</a>' +
              '<a href="#bw-fork"><b>Развилка на 54</b></a>' +
            '</nav>' +
            '<p class="bw-now-note" id="bw-now-note" hidden></p>' +

            '<section class="bw-block" id="bw-wallets" aria-labelledby="bw-wallets-title">' +
              '<div class="bw-block-head"><h3 id="bw-wallets-title">Три кошелька</h3><span class="bw-block-meta">4 точки · минимум / комфорт / топ</span></div>' +
              '<p class="bw-block-lead">У каждой точки — три кошелька: <b>минимум</b> (без вложений Божественных сфер: что обязательно, что падает с пола и где сэкономить), <b>комфорт</b> (разумные вложения) и <b>топ</b> (куда расти). В каждом — строки по слотам, «что можно не покупать» и «порядок покупок».</p>' +
              POINTS.map(renderPoint).join('') +
            '</section>' +

            '<section class="bw-block" id="bw-fork" aria-labelledby="bw-fork-title">' +
              '<div class="bw-block-head"><h3 id="bw-fork-title">Развилка на 54</h3><span class="bw-block-meta">4 варианта · сравнение и рекомендация</span></div>' +
              '<p class="bw-block-lead">Свап на Жертву Оро — выбор, а не обязанность. Четыре варианта: остаться на Вихре и Разрубателе, классическая Оро с Адским шагом, опция с парированием и варианты дерева из гайдов. Таблица — для быстрого сравнения, карточки — с деталями.</p>' +
              '<div class="bw-forks">' + FORKS.map(renderFork).join('') + '</div>' +
              renderTable() +
              '<div class="bw-rec">' +
                '<p class="bw-rec-title">Честная рекомендация</p>' +
                '<p><b>Нет валюты на Оро — играй на Вихре/Разрубателе, это нормально: билд рабочий и без свапа; копи и переходи, когда будет огонь-рез, лич и ~0,1 дива (Божественной сферы).</b></p>' +
                '<p>Оро — не пропуск в игру, а следующий шаг: без огонь-реза 75–80%+, лича и 1500+ жизни она опасна. Парирование с баклером — опция для боссов, а не обязательный пункт. В дереве новичку проще идти классикой с Боевым трансом.</p>' +
              '</div>' +
            '</section>' +

            '<p class="bw-source">Опирается на данные билда (этапы 22–30, 41–53, 54–59, 60–64, 65+), помощник в крафте и гайды 1.0 по Дуэлянту. Цены — ориентиры (Жертва Оро ~0,1 Божественной сферы), остальное сверяй на торговле: рынок меняется.</p>' +
          '</div>' +
        '</details>' +
      '</section>';
  }

  /* ======================= ЛОГИКА ======================= */
  var panel = null;
  var nowNote = null;

  function findPoint(lv) {
    lv = Math.round(+lv || 0);
    if (!isFinite(lv) || lv <= 0) return null;
    for (var i = 0; i < POINTS.length; i++) {
      if (lv >= POINTS[i].from && lv <= POINTS[i].to) return { p: POINTS[i], ahead: false };
    }
    if (lv < POINTS[0].from) return { p: POINTS[0], ahead: true };
    return { p: POINTS[POINTS.length - 1], ahead: false };
  }

  function updateNow() {
    if (!panel) return;
    var lv = null;
    try {
      if (window.BuildApp && typeof window.BuildApp.getLevel === 'function') lv = window.BuildApp.getLevel();
    } catch (e) { lv = null; }
    var res = findPoint(lv);
    var els = panel.querySelectorAll('[data-bw-point]');
    for (var i = 0; i < els.length; i++) {
      var on = !!(res && els[i].getAttribute('data-bw-point') === String(res.p.id));
      els[i].classList.toggle('is-now', on);
    }
    if (nowNote) {
      if (!res) {
        nowNote.hidden = true;
        nowNote.textContent = '';
      } else {
        nowNote.hidden = false;
        nowNote.textContent = 'Уровень ' + Math.round(+lv) + ' — ' + (res.ahead ? 'впереди ближайшая точка: ' : 'ближайшая точка: ') + '«' + res.p.lvl + ' · ' + res.p.title + '».';
      }
    }
  }

  function init() {
    if (document.getElementById(PANEL_ID) || document.getElementById(STYLE_ID)) return;
    var host = document.getElementById('slot-footer');
    if (!host) return;

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);

    var holder = document.createElement('div');
    holder.innerHTML = panelHtml();
    panel = holder.firstElementChild;
    host.appendChild(panel);
    nowNote = panel.querySelector('#bw-now-note');

    updateNow();
    try {
      if (window.BuildApp && typeof window.BuildApp.on === 'function') {
        window.BuildApp.on('render', updateNow);
        window.BuildApp.on('build', updateNow);
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
