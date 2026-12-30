/* features/what-if.js — панель «Если что-то пошло не так» + «ЧаВо по билду»
 * для трекера «Дуэлянт — журнал прокачки» (PoE 2, 1.0).
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel.
 * Внутри свёрнутого <details>: вкладка «Если…» (14 ситуаций: симптом → проверь →
 * сделай) и вкладка «ЧаВо по билду» (20 вопросов с поиском-фильтром).
 * Кнопки-переходы ищут панели по <h2> в #slot-tools, #slot-footer, #slot-aside,
 * #ns-card, #now, #tree, #road (как в troubleshooter); если цели нет — кнопки нет.
 * Уровень и штраф к стихиям берутся из BuildApp.getLevel() и пересчитываются на
 * BuildApp.on('render' | 'build'). Всё офлайн, стили встроены, префикс wi-.
 *
 * Факты сверены с builds/duelist-oro.js, features/tips.js, features/craft-helper.js,
 * features/glossary.js (2026-12-31). «Жидкие эмоции» (Отчуждение, Отвращение,
 * Страх, +5 очков) — из задания; в файлах проекта этот кластер не описан.
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'wi-panel';
  var STYLE_ID = 'wi-style';
  if (typeof doc === 'undefined' || doc.getElementById(PANEL_ID)) return;

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.wi-panel .sec-head{margin-bottom:6px}',
    '.wi-panel .sec-head .meta{white-space:normal}',
    '.wi-lead{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:88ch}',
    '.wi-lead b{color:var(--ink);font-weight:600}',

    /* внешний details */
    '.wi-details{border-top:1px solid var(--line)}',
    '.wi-summary{display:flex;align-items:center;gap:12px;padding:12px 2px 4px;cursor:pointer;list-style:none;outline:none;border-radius:2px}',
    '.wi-summary::-webkit-details-marker{display:none}',
    '.wi-summary::marker{content:""}',
    '.wi-sum-mark{flex:none;width:7px;height:7px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.wi-details[open] > .wi-summary .wi-sum-mark{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.wi-sum-text{min-width:0;font:400 16px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.wi-sum-hint{font:400 12.5px/1.3 var(--f-body);color:var(--mute);letter-spacing:0}',
    '.wi-summary:hover .wi-sum-title{color:#f0c987}',
    '.wi-summary:hover .wi-sum-hint{color:var(--ink-dim)}',
    '.wi-sum-chev{flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.wi-details[open] > .wi-summary .wi-sum-chev{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.wi-summary:hover .wi-sum-chev{border-color:var(--ember)}',
    '.wi-summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.wi-body{padding:10px 0 2px}',

    /* строка «Сейчас» */
    '.wi-now{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 12px;padding:8px 10px;border:1px solid var(--line);border-radius:3px;background:#14100c;font-size:12px;line-height:1.35;color:var(--ink-dim)}',
    '.wi-now-label{flex:none;display:inline-flex;align-items:center;gap:6px;margin-right:2px;font:600 10.5px/1.4 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--brass)}',
    '.wi-now-label::before{content:"";flex:none;width:5px;height:5px;background:var(--ember);transform:rotate(45deg)}',
    '.wi-chip{display:inline-block;max-width:100%;padding:2px 7px;border:1px solid var(--line-2);border-radius:2px;background:#1a140f;color:var(--ink-dim);font:500 11.5px/1.45 var(--f-body);overflow-wrap:anywhere}',
    '.wi-chip--lvl{color:var(--brass);border-color:rgba(217,178,106,.45)}',
    '.wi-chip--pen{color:#ffd2b0;border-color:rgba(255,138,61,.5);background:rgba(255,138,61,.1)}',

    /* вкладки */
    '.wi-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 14px}',
    '.wi-tab{position:relative;display:flex;align-items:flex-start;gap:10px;min-width:0;padding:10px 12px 11px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);color:var(--ink-dim);text-align:left;cursor:pointer;font-family:inherit;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.wi-tab:hover{border-color:var(--line-2);color:var(--ink)}',
    '.wi-tab[aria-selected="true"]{border-color:rgba(255,138,61,.55);background:linear-gradient(180deg,rgba(255,138,61,.13),rgba(255,138,61,.025) 70%,#17110e);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(255,138,61,.08)}',
    '.wi-tab[aria-selected="true"]::after{content:"";position:absolute;left:12px;right:12px;bottom:-1px;height:2px;background:var(--ember)}',
    '.wi-tab:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.wi-tab-no{flex:none;font:400 12px/1.65 var(--f-display);color:var(--ember);opacity:.85;letter-spacing:.03em}',
    '.wi-tab-body{display:flex;flex-direction:column;gap:1px;min-width:0}',
    '.wi-tab-name{font:600 14px/1.3 var(--f-body);color:inherit}',
    '.wi-tab-sub{font-size:11.5px;line-height:1.38;color:var(--mute)}',
    '.wi-tab[aria-selected="true"] .wi-tab-sub{color:var(--ink-dim)}',
    '.wi-tabpanel{min-width:0}',

    /* аккордеоны */
    '.wi-sits{border-top:1px solid var(--line)}',
    '.wi-item{border-bottom:1px solid var(--line);min-width:0}',
    '.wi-item > summary{display:flex;align-items:baseline;gap:10px;padding:10px 2px;cursor:pointer;list-style:none;outline:none;border-radius:2px;color:var(--ink)}',
    '.wi-item > summary::-webkit-details-marker{display:none}',
    '.wi-item > summary::marker{content:""}',
    '.wi-item > summary:hover .wi-item-q{color:#ffd2b0}',
    '.wi-item > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.wi-item-no{flex:none;min-width:20px;font:400 11.5px/1.7 var(--f-display);color:var(--mute);letter-spacing:.03em;font-variant-numeric:tabular-nums}',
    '.wi-item[open] > summary .wi-item-no{color:var(--ember)}',
    '.wi-item-q{flex:1 1 auto;min-width:0;font:500 14.5px/1.36 var(--f-body);color:var(--ink);overflow-wrap:anywhere;transition:color .12s ease}',
    '.wi-item[open] > summary .wi-item-q{color:#fff1e6}',
    '.wi-item > summary::after{content:"";flex:none;align-self:center;width:7px;height:7px;margin:0 3px 0 6px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.wi-item[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.wi-item > summary:hover::after{border-color:var(--ember)}',
    '.wi-item-body{padding:2px 0 14px 30px}',
    '.wi-faq > summary{padding:9px 2px}',
    '.wi-faq > summary .wi-item-q{font-size:14px}',
    '.wi-faq .wi-item-body{padding:0 0 12px 0}',

    /* тело ситуации */
    '.wi-dyn{margin:0 0 10px;padding:6px 10px;border:1px solid var(--line);border-left:2px solid var(--ember);border-radius:2px;background:rgba(255,138,61,.06);color:#e7d7c3;font-size:12.5px;line-height:1.48;max-width:88ch}',
    '.wi-sym{margin:0 0 10px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:88ch}',
    '.wi-sym-label{display:inline-block;margin-right:6px;padding:1px 6px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--brass);font:600 10.5px/1.5 var(--f-body);letter-spacing:.04em;text-transform:uppercase;vertical-align:1px}',
    '.wi-cols{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:10px;align-items:start}',
    '.wi-block{min-width:0;padding:10px 12px 11px;border:1px solid var(--line);border-radius:3px;background:#14100c}',
    '.wi-block--check{border-left:2px solid var(--brass)}',
    '.wi-block--do{border-left:2px solid var(--ember);background:linear-gradient(180deg,rgba(255,138,61,.07),rgba(255,138,61,.02))}',
    '.wi-block-title{margin:0 0 7px;display:flex;align-items:center;gap:7px;font:600 11.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--brass)}',
    '.wi-block-title::before{content:"";flex:none;width:5px;height:5px;background:currentColor;transform:rotate(45deg)}',
    '.wi-block--do .wi-block-title{color:#ffbd8f}',
    '.wi-ul,.wi-ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}',
    '.wi-ul li{position:relative;padding-left:13px;color:var(--ink-dim);font-size:13.5px;line-height:1.48;overflow-wrap:anywhere}',
    '.wi-ul li::before{content:"";position:absolute;left:1px;top:.6em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.wi-ol{counter-reset:wi-do}',
    '.wi-ol li{position:relative;padding-left:24px;color:var(--ink-dim);font-size:13.5px;line-height:1.48;overflow-wrap:anywhere;counter-increment:wi-do}',
    '.wi-ol li::before{content:counter(wi-do);position:absolute;left:0;top:.08em;width:17px;height:17px;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,138,61,.45);border-radius:2px;background:#1b140f;color:#ffd2b0;font:600 10.5px/1 var(--f-body);font-variant-numeric:tabular-nums}',
    '.wi-block b,.wi-sym b,.wi-a b{color:var(--ink);font-weight:600}',

    /* поиск и ЧаВо */
    '.wi-search{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:5px 10px;margin:0 0 10px}',
    '.wi-search-label{font:600 11.5px/1.3 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass);white-space:nowrap}',
    '.wi-search-box{display:flex;align-items:center;gap:6px;min-width:0;max-width:560px}',
    '.wi-search-input{flex:1 1 auto;min-width:0;width:100%;padding:8px 11px;border:1px solid var(--line-2);border-radius:2px;background:#120e0b;color:var(--ink);font:500 13.5px/1.3 var(--f-body);outline:none;caret-color:var(--ember)}',
    '.wi-search-input::placeholder{color:var(--mute);opacity:.9}',
    '.wi-search-input:focus{border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.16)}',
    '.wi-search-input::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}',
    '.wi-clear{flex:none;padding:8px 10px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:500 12px/1.2 var(--f-body);cursor:pointer;white-space:nowrap}',
    '.wi-clear:hover{border-color:var(--ember);color:var(--ink)}',
    '.wi-clear:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.wi-count{grid-column:1 / -1;margin:0;color:var(--mute);font-size:12px;line-height:1.4}',
    '.wi-faq-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:26px;align-items:start;border-top:1px solid var(--line)}',
    '.wi-a{margin:0;color:var(--ink-dim);font-size:13.5px;line-height:1.55;max-width:88ch}',
    '.wi-empty{margin:10px 0 2px;padding:10px 12px;border:1px dashed var(--line-2);border-radius:3px;color:var(--ink-dim);font-size:13.5px;line-height:1.5}',

    /* кнопки-переходы */
    '.wi-nav{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-top:11px;padding-top:10px;border-top:1px dashed var(--line-2)}',
    '.wi-nav-label{font:600 10.5px/1.4 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--mute);margin-right:2px}',
    '.wi-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:500 12.5px/1.25 var(--f-body);text-align:left;cursor:pointer;transition:border-color .15s ease,color .15s ease,background .15s ease}',
    '.wi-btn::before{content:"→";color:var(--ember);font-size:12px;line-height:1}',
    '.wi-btn:hover{border-color:var(--ember);color:var(--ink);background:#1d1511}',
    '.wi-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.wi-btn--primary{border-color:rgba(255,138,61,.55);background:rgba(255,138,61,.1);color:#ffd2b0}',
    '.wi-btn--primary:hover{background:rgba(255,138,61,.18);color:#fff1e6}',

    /* адаптив */
    '@media (max-width:900px){.wi-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:760px){',
    '  .wi-cols{grid-template-columns:1fr}',
    '  .wi-faq-list{grid-template-columns:1fr}',
    '  .wi-item-body{padding-left:0}',
    '}',
    '@media (max-width:560px){',
    '  .wi-sum-text{font-size:15px}',
    '  .wi-tabs{grid-template-columns:1fr}',
    '  .wi-tab{padding:9px 11px}',
    '  .wi-tab-no{line-height:1.5}',
    '  .wi-item-q{font-size:14px}',
    '  .wi-search{grid-template-columns:1fr}',
    '  .wi-search-box{max-width:none}',
    '  .wi-nav{flex-direction:column;align-items:stretch}',
    '  .wi-nav .wi-btn{width:100%}',
    '}',
    '@media (prefers-reduced-motion:reduce){.wi-panel *,.wi-panel *::before,.wi-panel *::after{transition:none !important}}'
  ].join('\n');

  /* ======================= ДАННЫЕ: 14 СИТУАЦИЙ ======================= */
  var SITUATIONS = [
    {
      id: 'attr',
      title: 'Не хватает 62 Силы / 44 Ловкости к 54 ур.',
      dyn: 'attr-line',
      sym: '<b>Жертва Оро</b> требует 54 ур., 62 Силы и 44 Ловкости. Если атрибутов меньше, меч не надеть.',
      check: [
        'Сколько Силы и Ловкости сейчас — в листе персонажа или в «Моих статах».',
        'Кольца, амулет, пояс и перчатки: на них могут быть Сила и Ловкость — вещи с атрибутами не выбрасывай с 20–21 ур.',
        'Узлы дерева на атрибуты по пути: в билде их добирают мелкими узлами и атрибутами.',
        'Руны из «Помощника в крафте» дают резисты, урон, жизнь и броню — атрибутов среди них нет; талисманы в билде и крафте не упоминаются.'
      ],
      action: [
        'Надень или купи кольца, амулет и пояс с Силой/Ловкостью под 62/44, недостающее добери узлами дерева.',
        '«Артефакты ваал» снижают требования к оружию на 30%, но это поздний выбор в «Традициях боя» — к 54 на них не рассчитывай.'
      ],
      nav: ['stats', 'craft', 'savings']
    },
    {
      id: 'spirit',
      title: 'Нет духа на Вестник пепла + Берсерк',
      sym: '«Вестник пепла» и «Берсерк» — по 30 духа, вместе 60. Если духа меньше 60, вторая постоянная аура не включится.',
      check: [
        'Сколько духа в листе персонажа: ориентир — 100 к концу кампании.',
        'Три источника: Фрейторн (Хозяин в Туманах) +30, Болото Азак (Игнагдук) +30, Заражённая крипта в Ориате (квест «Заражённые», 58 ур.) +40.',
        'Не включены ли лишние постоянные навыки, которые едят дух: лишние камни — в запас.'
      ],
      action: [
        'Добери недостающие источники: после Фрейторна и Игнагдука — 60 духа, после крипты — 100.',
        'Сними лишние ауры: на духе в билде держат только Вестник пепла и Берсерк (60), остальное — по ситуации.'
      ],
      nav: ['tips', 'ns']
    },
    {
      id: 'weapon',
      title: 'Не выпал или дорогой хороший двуруч',
      sym: 'Нужен двуруч 41–46 ур. под «Разрубатель миров» (2-й набор), а подходящей базы нет или просят дорого.',
      check: [
        'Лучшая белая база — <b>Эспадон</b> (45 ур.): 46–96 физ. урона, 1.2 атак/с, ≈85.2 урона в секунду без модов.',
        'Подойдёт и другой двуруч 41–46 ур. с высоким физ-уроном — не только Эспадон.',
        'Сначала дешёвое: Точильный камень до +20% качества, руны (Руна железа +16% физ. урона, Руна закалки 6–9 физ. урона, Руна тела — 6% физ. урона в лич).'
      ],
      action: [
        'Найди белую или синюю базу в зонах 45+ либо купи на рынке; крафть по шагам: Сфера превращения → Сфера усиления → Сфера царей (регал) → возвышение, если все моды полезны.',
        'Посчитай физ. урон в секунду в калькуляторе «Помощника в крафте»; Сферу хаоса и Божественную сферу в кампании не трать.'
      ],
      nav: ['craft', 'savings']
    },
    {
      id: 'fire',
      title: 'Огонь-рез не дотянут к 54',
      dyn: 'fire-line',
      sym: 'К 54 ур. штраф к стихиям растёт до −40%, на 60 — до −50%, на 65 — до −60%. С низким огонь-резом Жертву Оро не надевай.',
      check: [
        'Огонь-рез в листе персонажа: цель 75%+ (кап), лучше 80%+ — с запасом под следующий штраф.',
        'Кольца: «Кольцо с рубином» даёт +20–30% к огню; уровень предмета 48+ открывает огонь-рез 26–30%.',
        'Броня или плащ, шлем, пояс: резисты и свободные гнёзда под Руну пустыни (+14% огня; малая +10%, большая +18%, безупречная +22%).',
        'Награды и дерево: +10% огня — Чёрнозев (Акт 3), +5% — татуировки Зал мёртвых (Акт 4); узлы дерева на резисты.'
      ],
      action: [
        'Добери огонь до 75%+ (лучше 80%+): руны пустыни в гнёзда, кольца с огонь-резом, резисты на броне.',
        'Пока огонь-рез ниже цели — не надевай Жертву Оро; после 54 следующий скачок — на 60 ур. (−50%).'
      ],
      nav: ['stats', 'boss']
    },
    {
      id: 'barya2',
      title: 'Не нашёл Барию Джинна на 2 этажа',
      sym: 'Нужны очки 3–4 восхождения (альтернатива Испытаниям Хаоса), а ключа «Бария Джинна на 2 этажа» нет.',
      check: [
        'Подсказка ключа: должны быть указаны 2 этажа и награда в очки восхождения — иначе это не тот ключ.',
        'Ключ падает или покупается на торговле — смотри предложения игроков.',
        'Открывать испытание должен ты сам; друг может помочь в пати.'
      ],
      action: [
        'Купи или найди Барию Джинна на 2 этажа; альтернатива — Испытания Хаоса (4 испытания, ключ с Шйклусиана), очки те же, 3–4.',
        'Перед заходом поставь реликвии на сопротивление Чести и максимум Чести.'
      ],
      nav: ['tips', 'ns']
    },
    {
      id: 'sehem',
      title: 'Провалил Испытание Сехем',
      sym: 'Забег провален, хотя здоровье было полным, или не хватило выживания.',
      check: [
        'Честь — отдельная полоска: удары и ловушки её снижают, на нуле забег провален даже с полным здоровьем; фляги не помогают.',
        'Реликвии на алтаре: сопротивление Чести (до 75% капа) и максимум Чести — важнее урона.',
        'Комнаты и удары: избегай комнат с ловушками, бери комнаты с отдыхом, уклоняйся от слэмов и телеграфов.'
      ],
      action: [
        'Поставь реликвии на сопротивление Чести и максимум Чести, уклоняйся и не стой в телеграфах.',
        'Вернись через 2–3 уровня: больше жизни, резистов и урона; для первого восхождения Балбала у входа возвращает ключ, если забег провален.'
      ],
      nav: ['boss', 'tips']
    },
    {
      id: 'oro-cost',
      title: 'Нет валюты на Жертву Оро',
      sym: 'Жертва Оро стоит ~0,1 Божественной сферы — сейчас таких денег нет.',
      check: [
        'Жертва Оро — уникальный меч: не крафтится, только покупка или дроп; подойдёт любой ролл.',
        'Ориентир цены — ~0,1 Божественной сферы; рынок меняется, сверяй актуальную цену.',
        'Свап не обязателен прямо сейчас: до 54 ур. ты играешь на Вихре, а на боссах — на Разрубателе миров.'
      ],
      action: [
        'Играй на Вихре и Разрубателе миров и копи валюту; план накопления — в «Копилке и плане покупок».',
        'Не трать валюту на броню и лишние крафты: в кампании сферы идут только на оружие.'
      ],
      nav: ['savings', 'craft', 'ns']
    },
    {
      id: 'set3',
      title: 'Не открылся 3-й набор оружия',
      sym: 'Третьего набора оружия под молот с «Наскоком» нет.',
      check: [
        '3-й набор открывает пассивка восхождения <b>Manifold Master</b> («Мастер оружия»).',
        'Она не берётся в один клик: сначала мелкий узел перед ней (1-е очко), затем сама Manifold Master (2-е очко) — всего 2 очка.',
        'У «Мастера оружия» ветки расходятся: к Manifold Master ведёт правая, к Formative Years — левая; перескочить между ними нельзя.'
      ],
      action: [
        'Вложи 2 очка восхождения в ветку Manifold Master (мелкий узел → узел): очки дают только за испытания, по 2 за каждое.',
        'Пока 3-го набора нет, играй на двух: меч под Вихрь и двуруч под Разрубатель миров / Жертву Оро.'
      ],
      nav: ['tree', 'tips']
    },
    {
      id: 'swap-pain',
      title: 'После свапа на 54 больно/жжёт',
      dyn: 'swap-line',
      sym: 'Надел Жертву Оро — и Адский шаг сам сжигает: каждый шаг наносит 400 огня за заряд Жертвенного пламени (до 3).',
      check: [
        'Огонь-рез 75%+ (лучше 80%+), жизнь 1500+, холод и молния 75%.',
        'Лич жизни: «Артефакты ваал» (лич от огня) + кольца и перчатки с похищением жизни.',
        'Оберег <b>Избранник Нгамаху</b> (рубиновый): даёт свирепость, когда по тебе попадают огнём, — срабатывает от твоего же Адского шага.',
        'Сколько пламени накоплено: на 3 зарядах не жми Адский шаг при низком огонь-резе.'
      ],
      action: [
        'Сначала подними огонь-рез и лич — без них Адский шаг жжёт быстрее, чем лечит.',
        'Поставь в пояс Избранник Нгамаху, серебряный и растапливающий обереги.'
      ],
      nav: ['stats', 'craft', 'boss']
    },
    {
      id: 'mana',
      title: 'Кончилась мана до 23 ур.',
      dyn: 'mana-line',
      sym: 'Вихрь (с 22–23 ур.) высасывает ману за пару секунд, а «Вечное движение» ещё не взято.',
      check: [
        '«Вечное движение» взято? Пассивка на 21 очко дерева, брать сразу с Вихрем к 23 ур.: канальные навыки тратят ману на 25% эффективнее.',
        'Фляга маны своего уровня (20+): пей заранее, а не на пустой полоске.',
        'Лишние кнопки: каждый Заряженный разрез и крик тоже стоят маны; в пачке хватает Вихря, Проводящий клинок — по делу.',
        'Мана на вещах: «+ к максимуму маны» и восстановление — амулет, кольца, пояс.'
      ],
      action: [
        'Дойди до «Вечного движения» (21 очко) и проверь, что оно вложено в дереве; без него Вихрь не работает.',
        'Возьми флягу маны и убери лишние навыки с панели.'
      ],
      nav: ['tree', 'stats', 'tips']
    },
    {
      id: 'tree-req',
      title: '«Требования не соблюдены» на узле дерева',
      sym: 'Игра не даёт вложить очко в нужный узел дерева.',
      check: [
        'Сначала нужны соседние узлы: узел берётся только по цепочке от уже взятых.',
        'У «Боевого транса» по пути — «Жидкие эмоции»: «Отчуждение», «Отвращение», «Страх» — это ещё +5 очков.',
        'В «Мастере оружия» ветки расходятся: к Manifold Master и Formative Years ведут разные проходные узлы.'
      ],
      action: [
        'Вложи очки в соседние узлы по пути (у Боевого транса — «Жидкие эмоции», +5 очков) и только потом в целевой узел.',
        'Ошибся с веткой — сделай сброс пассивок за золото (не за валюту).'
      ],
      nav: ['tree', 'tips']
    },
    {
      id: 'boss-dmg',
      title: 'Мало урона по боссу',
      dyn: 'boss-line',
      sym: 'Босс не умирает, хотя оружие вроде свежее.',
      check: [
        'До 54 ур.: Проводящий клинок → Кровавый угар → Отдающиеся удары → Разрубатель миров.',
        'После 54 ур.: Клич преисподней → Отдающиеся удары → Адский шаг (в «Шпаргалке» — с Проводящим клинком в начале).',
        'Проводящий клинок под босса: в шок-земле враги получают на 20% больше урона.',
        'Оружие, камни поддержки и фляга жизни своего уровня (пей заранее): свежий меч/двуруч важнее любой пассивки.'
      ],
      action: [
        'Сверь ротацию своего этапа в «Шпаргалке» и бей по ней; Отдающиеся удары — только на боссов и редких.',
        'Проверь свежесть оружия и связки поддержек; из пассивок урона важнее всего «Боевой транс».'
      ],
      nav: ['cheatsheet', 'boss', 'ns']
    },
    {
      id: 'crowd',
      title: 'Умираю в толпе',
      dyn: 'crowd-line',
      sym: 'Обычные пачки мобов убивают быстрее, чем успеваешь лечить флягой.',
      check: [
        'Жизнь: ориентир 1500+ к 54 ур.; «+ к максимуму жизни» на броне, поясе, кольцах, амулете.',
        'Резисты: огонь, холод и молния 75% с учётом штрафа твоего уровня.',
        'Броня или уклонение, фляга жизни своего уровня: она лечит постепенно — пей заранее.',
        'Обереги против своей беды: Тающий — от заморозки, Серебряный — от замедления, Каменный — от оглушения; Охлаждающий, Заземляющий, Рубцующий и Оберег противоядия — от поджога, шока, кровотечения и яда.'
      ],
      action: [
        'Не стой в толпе: Вихрь — крутись и двигайся (зашёл в пачку, сдвинулся, вышел); после свапа — Адский шаг и уклонение.',
        'Сначала подними жизнь и резисты, потом урон.'
      ],
      nav: ['stats', 'boss']
    },
    {
      id: 'support',
      title: 'Не знаю, где взять нужную поддержку',
      sym: 'Для навыка нужен камень поддержки, а где его взять — непонятно.',
      check: [
        'Связка в «Сборке камней» или в блоке «Навыки» в «Сейчас»: у каждого рабочего навыка должны стоять свои поддержки (у Вихря — Разрастание I, Свирепость I, Быстрые атаки I; с 31 ур. добавляются Зов предков I и Бой вплотную I).',
        'Камни поддержки продаются у торговцев и выпадают в наградах и дропе; лишние камни держи в запасе.',
        'Не ставь вредные поддержки: Жестокость на Вихрь и добавленный огонь/холод на меч с Властью молний.'
      ],
      action: [
        'Сверь связку навыка в «Сборке камней» / «Сейчас» и добудь недостающий камень у торговца или из наград.',
        'Пока камня нет, не распыляйся: 2–3 рабочие кнопки с поддержками лучше пяти без них.'
      ],
      nav: ['now', 'tips', 'ns']
    }
  ];

  /* ======================= ДАННЫЕ: 20 ВОПРОСОВ ======================= */
  var FAQ = [
    {
      q: 'Почему после 54 не Вихрь?',
      a: 'После 54 ты надеваешь Жертву Оро: весь её урон идёт огнём, а главная кнопка — Адский шаг. Меч под Вихрь остаётся в 1-м наборе, но в пачках и на боссах работает связка Клич преисподней → Адский шаг.'
    },
    {
      q: 'Обязателен ли свап на Жертву Оро?',
      a: 'Для этого билда — да, это его финальная точка: Жертва Оро даёт Адский шаг и переводит урон в огонь. Но если валюты нет, можно спокойно играть на Вихре и Разрубателе миров и копить на меч.'
    },
    {
      q: 'Зачем 3 набора оружия?',
      a: 'Наборы переключают оружие под навык: 1-й — меч под Вихрь, 2-й — двуруч под Разрубатель миров и Жертву Оро, 3-й — молот с Наскоком для прыжков. Третий набор открывает пассивка Manifold Master.'
    },
    {
      q: 'Почему нельзя Жестокость на Вихрь?',
      a: '«Жестокость» режет стихийный урон вдвое, а Вихрь в билде бьёт в том числе стихиями. Поэтому её ставят не на Вихрь, а в связку Разрубателя миров.'
    },
    {
      q: 'Почему нельзя огонь/холод на меч с Властью молний?',
      a: 'С «Властью молний» добавленный огонь или холод на мече пропадает впустую — этот урон ничего не даёт. Не трать на такие моды валюту.'
    },
    {
      q: 'Куда девать старый шмот?',
      a: 'Продавай за золото (оно пригодится на сброс пассивок) или разбирай на верстаке — получишь материалы. Не копи хлам в инвентаре.'
    },
    {
      q: 'Что такое Жидкие эмоции?',
      a: 'Это три узла дерева перед «Боевым трансом»: «Отчуждение», «Отвращение» и «Страх». Чтобы взять «Боевой транс», в них нужно вложить +5 очков.'
    },
    {
      q: 'Почему Боевой транс важен?',
      a: 'Он даёт +8 к максимуму свирепости; по словам авторов гайдов, это большая часть урона билда. Берут сразу после «Вечного движения» (≈26 очков дерева, к 25–30 ур.).'
    },
    {
      q: 'Что даёт Избранник Нгамаху?',
      a: 'Уникальный рубиновый оберег: когда по тебе попадают огнём, он даёт свирепость. Так как Адский шаг сам жжёт тебя огнём, оберег заряжается от твоего же удара.'
    },
    {
      q: 'Зачем 62 Силы и 44 Ловкости?',
      a: 'Это требования Жертвы Оро (54 ур.): без них меч не надеть. Добирай кольцами, амулетом, поясом и деревом; «Артефакты ваал» позже снижают требования к оружию на 30%.'
    },
    {
      q: 'Чем отличается Бария 2 этажа от 3 этажа?',
      a: 'Обе за первое прохождение дают +2 очка восхождения, но 2 этажа — альтернатива Испытаниям Хаоса для очков 3–4, а 3 этажа (60+) — надёжный путь к очкам 5–6 вместо 10 испытаний Ультиматума.'
    },
    {
      q: 'Сколько очков восхождения и откуда?',
      a: 'Всего 8 очков — по 2 за каждое из четырёх испытаний: Сехем (Бария Балбалы, 1 этаж, Акт 2), Испытания Хаоса (Акт 3), Бария 60+ (3 этажа) или Ультиматум, Бария 75+ (4 этажа) или Ультиматум 75+ и 3 фрагмента. За уровень очки не дают.'
    },
    {
      q: 'Что такое Громокост/Раттлкейдж?',
      a: 'Босс 1-го этажа Испытания Сехем (Бария Балбалы, 22 ур.), Сотрясатель земли. Уходи из тройного слэма с кольцами и бей после его серии; слаб к холоду, бьёт физикой и огнём.'
    },
    {
      q: 'Зачем нужен Проводящий клинок?',
      a: 'Он оставляет шок-землю, в которой враги получают на 20% больше урона. Кидай под босса или плотную толпу перед Вихрем и связкой; на одиночных мобов не трать.'
    },
    {
      q: 'Когда включать Кровавый угар?',
      a: 'Перед боссом или между фазами, с ~40 ур.: он поглощает свирепость и даёт заряды ярости для Отдающихся ударов. На мобов не трать.'
    },
    {
      q: 'Что делать с золотом?',
      a: 'Главная трата — сброс пассивок: он стоит золото, а не валюту крафта. Золотом же платишь торговцам за базы и фляги; валюту на броню в кампании не трать.'
    },
    {
      q: 'Как работает сброс пассивок?',
      a: 'Ошибиться в дереве не страшно: сброс пассивок стоит золота, а не валюты. Можно перестроить ветку, если ушёл не туда или не хватает атрибутов; точную стоимость игра показывает при сбросе.'
    },
    {
      q: 'Можно ли играть без Адского шага?',
      a: 'Да: без Жертвы Оро можно играть на Вихре (пачки) и Разрубателе миров (боссы). Адский шаг — главная кнопка после свапа на 54, но не единственный способ пройти кампанию.'
    },
    {
      q: 'Почему резисты падают?',
      a: 'Игра сама режет огонь, холод и молнию по уровням: 16 → −10%, 33 → −20%, 45 → −30%, 54 → −40%, 60 → −50%, 65 → −60%. Хаос штраф не задевает; после каждого скачка добивай стихии обратно до 75%.'
    },
    {
      q: 'Что качать после 65?',
      a: 'После Акта 6 начинается Атлас: возьми первые Путевые камни у Дориани, найди Башню Предтеч, собирай Плитки и очки древа Атласа. В билде цели: «Кровь гиганта» + щит, макс. огонь-рез и лич, жизнь 1500+ и хаос-рез; к 75+ — 4-й этаж Сехем (очки 7–8).'
    }
  ];

  /* ======================= УТИЛИТЫ ======================= */
  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function setText(node, text) {
    if (node) node.textContent = text == null ? '' : String(text);
  }

  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  function levelsWord(n) {
    return plural(n, 'уровень', 'уровня', 'уровней');
  }

  /* Штраф к стихийным резистам по уровню: 16→−10, 33→−20, 45→−30, 54→−40, 60→−50, 65→−60. */
  function penaltyFor(level) {
    if (level >= 65) return 60;
    if (level >= 60) return 50;
    if (level >= 54) return 40;
    if (level >= 45) return 30;
    if (level >= 33) return 20;
    if (level >= 16) return 10;
    return 0;
  }

  function penaltyText(mag) {
    return '−' + mag + '%';
  }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }

  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  function slice(list) {
    return Array.prototype.slice.call(list || []);
  }

  /* ======================= КОНТЕКСТ (BuildApp) ======================= */
  function getCtx() {
    var app = window.BuildApp || null;
    var level = 1, data = {}, stage = null;
    if (app) {
      try {
        var raw = (typeof app.getLevel === 'function') ? app.getLevel() : 1;
        level = Math.round(+raw) || 1;
      } catch (e) { level = 1; }
      if (level < 1) level = 1;
      if (level > 100) level = 100;
      try { data = (typeof app.getData === 'function' ? app.getData() : null) || {}; } catch (e2) { data = {}; }
      try { stage = (typeof app.currentStage === 'function' ? app.currentStage() : null) || null; } catch (e3) { stage = null; }
      if (!stage && data && data.STAGES && data.STAGES.length) {
        for (var i = 0; i < data.STAGES.length; i++) {
          var s = data.STAGES[i];
          if (s && level >= s.from && level <= s.to) { stage = s; break; }
        }
      }
    }
    return { level: level, data: data, stage: stage, penalty: penaltyFor(level) };
  }

  function lineAttr(ctx) {
    if (ctx.level < 54) {
      var left = 54 - ctx.level;
      return 'Сейчас ' + ctx.level + ' ур.: до 54 ур. — ' + left + ' ' + levelsWord(left) + '. Проверь Силу и Ловкость заранее.';
    }
    return 'Сейчас ' + ctx.level + ' ур.: 54 ур. уже взят — сверь 62 Силы / 44 Ловкости перед надеванием Жертвы Оро.';
  }

  function lineFire(ctx) {
    var s = 'Сейчас ' + ctx.level + ' ур.: штраф к стихиям ' + penaltyText(ctx.penalty) + '.';
    if (ctx.level < 54) {
      var left = 54 - ctx.level;
      s += ' До 54 ур. — ' + left + ' ' + levelsWord(left) + ' (там будет −40%).';
    } else if (ctx.level < 60) {
      s += ' 54 ур. уже взят; на 60 ур. штраф вырастет до −50%.';
    } else if (ctx.level < 65) {
      s += ' На 65 ур. штраф вырастет до −60%.';
    } else {
      s += ' Это максимальный штраф кампании.';
    }
    return s;
  }

  function lineSwap(ctx) {
    var s = 'Сейчас ' + ctx.level + ' ур.: штраф к стихиям ' + penaltyText(ctx.penalty) + '.';
    if (ctx.level < 54) {
      var left = 54 - ctx.level;
      s += ' До свапа на 54 ур. — ' + left + ' ' + levelsWord(left) + '; раньше 54 Жертву Оро не надевай.';
    } else {
      s += ' Огонь-рез 75%+ (лучше 80%+), жизнь 1500+ и лич — только тогда жми Адский шаг.';
    }
    return s;
  }

  function lineMana(ctx) {
    if (ctx.level < 23) {
      var left = 23 - ctx.level;
      return 'Сейчас ' + ctx.level + ' ур.: до 23 ур. — ' + left + ' ' + levelsWord(left) + '. «Вечное движение» бери сразу с Вихрем.';
    }
    return 'Сейчас ' + ctx.level + ' ур.: 23 ур. уже взят — проверь, что «Вечное движение» вложено в дереве.';
  }

  function lineCrowd(ctx) {
    return 'Сейчас ' + ctx.level + ' ур.: штраф к стихиям ' + penaltyText(ctx.penalty) + '.';
  }

  function lineBoss(ctx) {
    var st = ctx.stage;
    var rot = (ctx.data && ctx.data.ROTATIONS && st) ? ctx.data.ROTATIONS[st.id] : null;
    var bossRot = (rot && rot.boss) ? String(rot.boss) : '';
    if (!st) return bossRot ? ('Ротация на босса: ' + bossRot + '.') : '';
    var where = 'Твой этап (' + ctx.level + ' ур.): ' + ((st.act ? st.act + ' · ' : '') + (st.title || ''));
    if (bossRot) return where + '. Ротация на босса: ' + bossRot + '.';
    return where + '. Ротацию на босса смотри в «Шпаргалке».';
  }

  /* ======================= ПОИСК ПАНЕЛЕЙ И ПЕРЕХОДЫ ======================= */
  var PANEL_SELECTOR = '#slot-tools > *, #slot-footer > *, #slot-aside > *, #ns-card, #now, #tree, #road';

  var refs = null;
  var activeTab = 'if';
  var lastQuery = '';
  var faqCount = FAQ.length;

  function isVisibleNode(node) {
    if (!node || !node.isConnected) return false;
    if (node.hidden) return false;
    if (node.closest && node.closest('[hidden]')) return false;
    return true;
  }

  function findPanelByH2(re) {
    var nodes;
    try { nodes = doc.querySelectorAll(PANEL_SELECTOR); } catch (e) { return null; }
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (refs && node === refs.panel) continue;
      if (!isVisibleNode(node)) continue;
      var heads;
      if (node.tagName === 'H2') heads = [node];
      else if (node.querySelectorAll) heads = node.querySelectorAll('h2');
      else heads = [];
      for (var j = 0; j < heads.length; j++) {
        var txt = (heads[j].textContent || '').trim();
        if (txt && re.test(txt)) return node;
      }
    }
    return null;
  }

  function byIdVisible(id) {
    var node = doc.getElementById(id);
    return node && isVisibleNode(node) ? node : null;
  }

  var NAV = {
    stats: { label: 'К «Моим статам»', find: function () { return findPanelByH2(/Мои статы/i); } },
    boss: { label: 'К «Перед боссом»', find: function () { return findPanelByH2(/Перед боссом/i); } },
    craft: { label: 'К «Помощнику в крафте»', find: function () { return findPanelByH2(/Помощник в крафте/i); } },
    savings: { label: 'К «Копилке и плану покупок»', find: function () { return findPanelByH2(/Копилк/i); } },
    ns: { label: 'К следующему шагу', find: function () { return byIdVisible('ns-card'); } },
    tips: { label: 'К «Полезному»', find: function () { return findPanelByH2(/Полезное/i); } },
    cheatsheet: { label: 'К «Шпаргалке»', find: function () { return byIdVisible('ch-card'); } },
    tree: { label: 'К дереву пассивок', find: function () { return byIdVisible('tree') || findPanelByH2(/Дерево пассивок/i); } },
    now: { label: 'К «Сейчас»', find: function () { return byIdVisible('now'); } }
  };

  function resolveTarget(key) {
    var t = NAV[key];
    if (!t) return null;
    try { return t.find() || null; } catch (e) { return null; }
  }

  function scrollToPanel(panel) {
    if (!panel) return;
    try {
      /* раскрыть закрытые details-обёртки над панелью */
      var p = panel;
      while (p) {
        if (p.tagName === 'DETAILS' && !p.open) p.open = true;
        p = p.parentElement;
      }
      /* если внутри панели всё свёрнуто — раскрыть её details */
      var ds = panel.querySelectorAll ? slice(panel.querySelectorAll('details')) : [];
      if (ds.length) {
        var anyOpen = false;
        for (var i = 0; i < ds.length; i++) if (ds[i].open) anyOpen = true;
        if (!anyOpen) {
          for (var j = 0; j < ds.length; j++) ds[j].open = true;
        }
      }
      if (panel.scrollIntoView) {
        panel.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    } catch (e) {}
  }

  /* ======================= РАЗМЕТКА ======================= */
  function sitHtml(s, i) {
    var no = (i + 1 < 10 ? '0' : '') + (i + 1);
    var h = [];
    h.push('<details class="wi-item wi-sit" data-wi-sit="' + s.id + '" id="wi-sit-' + s.id + '">');
    h.push('<summary class="wi-item-sum"><span class="wi-item-no" aria-hidden="true">' + no + '</span><span class="wi-item-q">' + s.title + '</span></summary>');
    h.push('<div class="wi-item-body">');
    if (s.dyn) h.push('<p class="wi-dyn" data-wi-dyn="' + s.dyn + '" hidden></p>');
    h.push('<p class="wi-sym"><span class="wi-sym-label">Симптом</span> ' + s.sym + '</p>');
    h.push('<div class="wi-cols">');
    h.push('<div class="wi-block wi-block--check"><h4 class="wi-block-title">Проверь</h4><ul class="wi-ul">' + s.check.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul></div>');
    h.push('<div class="wi-block wi-block--do"><h4 class="wi-block-title">Сделай</h4><ol class="wi-ol">' + s.action.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ol></div>');
    h.push('</div>');
    h.push('<div class="wi-nav" data-wi-nav="' + s.id + '" hidden></div>');
    h.push('</div></details>');
    return h.join('');
  }

  function faqHtml(f, i) {
    return '<details class="wi-item wi-faq" data-wi-faq="' + (i + 1) + '">' +
      '<summary class="wi-item-sum"><span class="wi-item-q">' + f.q + '</span></summary>' +
      '<div class="wi-item-body"><p class="wi-a">' + f.a + '</p></div>' +
      '</details>';
  }

  function buildPanel() {
    var sitCount = SITUATIONS.length;
    var sitWord = plural(sitCount, 'ситуация', 'ситуации', 'ситуаций');
    var faqWord = plural(faqCount, 'вопрос', 'вопроса', 'вопросов');
    var h = [];
    h.push('<section class="slot-panel wi-panel" id="' + PANEL_ID + '" aria-labelledby="wi-title">');
    h.push('<div class="sec-head"><h2 id="wi-title">Если что-то пошло не так</h2><span class="meta">скорая помощь и ЧаВо</span></div>');
    h.push('<details class="wi-details" id="wi-details">');
    h.push('<summary class="wi-summary"><span class="wi-sum-mark" aria-hidden="true"></span><span class="wi-sum-text"><span class="wi-sum-title">Если что-то пошло не так</span> <span class="wi-sum-hint">· ' + sitCount + ' ' + sitWord + ' и ' + faqCount + ' ' + faqWord + '</span></span><span class="wi-sum-chev" aria-hidden="true"></span></summary>');
    h.push('<div class="wi-body">');
    h.push('<p class="wi-lead">Короткая скорая помощь для прокачки Дуэлянта: в «Если…» — <b>симптом → проверь → сделай</b>, в «ЧаВо» — короткие ответы о билде. Уровень, этап и штраф к стихиям подставляются по твоему прогрессу.</p>');
    h.push('<div class="wi-now" aria-live="polite"><span class="wi-now-label">Сейчас</span><span class="wi-chip wi-chip--lvl" data-wi="now-level">1 ур.</span><span class="wi-chip" data-wi="now-stage">этап</span><span class="wi-chip wi-chip--pen" data-wi="now-pen">штраф к стихиям 0%</span><span class="wi-chip" data-wi="now-to54">до 54 ур. — 53</span></div>');
    h.push('<div class="wi-tabs" role="tablist" aria-label="Разделы помощи">');
    h.push('<button type="button" class="wi-tab" id="wi-tab-if" role="tab" aria-selected="true" aria-controls="wi-panel-if" data-wi-tab="if"><span class="wi-tab-no" aria-hidden="true">01</span><span class="wi-tab-body"><span class="wi-tab-name">Если…</span><span class="wi-tab-sub">' + sitCount + ' ' + sitWord + ' · симптом → проверь → сделай</span></span></button>');
    h.push('<button type="button" class="wi-tab" id="wi-tab-faq" role="tab" aria-selected="false" aria-controls="wi-panel-faq" data-wi-tab="faq" tabindex="-1"><span class="wi-tab-no" aria-hidden="true">02</span><span class="wi-tab-body"><span class="wi-tab-name">ЧаВо по билду</span><span class="wi-tab-sub">' + faqCount + ' ' + faqWord + ' и ответов</span></span></button>');
    h.push('</div>');
    h.push('<div class="wi-tabpanel" id="wi-panel-if" role="tabpanel" aria-labelledby="wi-tab-if" data-wi-panel="if">');
    h.push('<div class="wi-sits">' + SITUATIONS.map(sitHtml).join('') + '</div>');
    h.push('</div>');
    h.push('<div class="wi-tabpanel" id="wi-panel-faq" role="tabpanel" aria-labelledby="wi-tab-faq" data-wi-panel="faq" hidden>');
    h.push('<div class="wi-search"><label class="wi-search-label" for="wi-faq-q">Поиск по ЧаВо</label><div class="wi-search-box"><input type="search" class="wi-search-input" id="wi-faq-q" placeholder="Например: Вихрь, дух, резисты…" autocomplete="off" spellcheck="false"><button type="button" class="wi-clear" id="wi-faq-clear" hidden>Сбросить</button></div><p class="wi-count" aria-live="polite" data-wi="faq-count">' + faqCount + ' ' + faqWord + '</p></div>');
    h.push('<div class="wi-faq-list" data-wi="faq-list">' + FAQ.map(faqHtml).join('') + '</div>');
    h.push('<p class="wi-empty" hidden>Ничего не нашлось. Попробуй другое слово — например, «Вихрь», «дух» или «резисты».</p>');
    h.push('</div>');
    h.push('</div></details></section>');
    var holder = doc.createElement('div');
    holder.innerHTML = h.join('');
    return holder.firstChild;
  }

  /* ======================= ДИНАМИКА ======================= */
  function refreshDynamic() {
    if (!refs) return;
    var ctx = getCtx();
    var lines = {
      'attr-line': lineAttr(ctx),
      'fire-line': lineFire(ctx),
      'swap-line': lineSwap(ctx),
      'mana-line': lineMana(ctx),
      'crowd-line': lineCrowd(ctx),
      'boss-line': lineBoss(ctx)
    };
    for (var i = 0; i < refs.dynEls.length; i++) {
      var node = refs.dynEls[i];
      var text = lines[node.getAttribute('data-wi-dyn')] || '';
      node.textContent = text;
      node.hidden = !text;
    }
    setText(refs.nowLevel, ctx.level + ' ур.');
    setText(refs.nowStage, ctx.stage ? ((ctx.stage.act ? ctx.stage.act + ' · ' : '') + ctx.stage.title) : 'этап не найден');
    setText(refs.nowPen, 'штраф к стихиям ' + penaltyText(ctx.penalty));
    setText(refs.nowTo54, ctx.level < 54 ? ('до 54 ур. — ' + (54 - ctx.level)) : '54 ур. пройден');
  }

  /* ======================= КНОПКИ-ПЕРЕХОДЫ ======================= */
  var SIT_BY_ID = {};
  SITUATIONS.forEach(function (s) { SIT_BY_ID[s.id] = s; });

  function refreshNavs() {
    if (!refs) return;
    for (var i = 0; i < refs.navEls.length; i++) {
      var box = refs.navEls[i];
      var spec = SIT_BY_ID[box.getAttribute('data-wi-nav')];
      if (!spec) continue;
      var keys = spec.nav || [];
      var avail = [];
      for (var k = 0; k < keys.length; k++) {
        if (resolveTarget(keys[k])) avail.push(keys[k]);
      }
      var sig = avail.join('|');
      if (box.getAttribute('data-wi-sig') === sig) continue;
      box.setAttribute('data-wi-sig', sig);
      while (box.firstChild) box.removeChild(box.firstChild);
      if (!avail.length) { box.hidden = true; continue; }
      box.hidden = false;
      box.appendChild(el('span', 'wi-nav-label', 'Перейти'));
      for (var a = 0; a < avail.length; a++) {
        var key = avail[a];
        var b = el('button', 'wi-btn' + (a === 0 ? ' wi-btn--primary' : ''), NAV[key].label);
        b.type = 'button';
        b.setAttribute('data-wi-go', key);
        box.appendChild(b);
      }
    }
  }

  function onPanelClick(e) {
    var target = e.target;
    var btn = (target && target.closest) ? target.closest('[data-wi-go]') : null;
    if (!btn || !refs || !refs.panel.contains(btn)) return;
    e.preventDefault();
    var node = resolveTarget(btn.getAttribute('data-wi-go'));
    if (node) scrollToPanel(node);
  }

  /* ======================= ВКЛАДКИ ======================= */
  function selectTab(name, focusTab) {
    if (!refs) return;
    if (name !== 'if' && name !== 'faq') name = 'if';
    activeTab = name;
    for (var i = 0; i < refs.tabBtns.length; i++) {
      var b = refs.tabBtns[i];
      var on = b.getAttribute('data-wi-tab') === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on && focusTab) { try { b.focus(); } catch (e) {} }
    }
    for (var j = 0; j < refs.tabPanels.length; j++) {
      var p = refs.tabPanels[j];
      p.hidden = p.getAttribute('data-wi-panel') !== name;
    }
    if (name === 'faq') applyFilter();
  }

  /* ======================= ФИЛЬТР ЧАВО ======================= */
  function applyFilter() {
    if (!refs) return;
    var raw = refs.faqInput.value || '';
    var q = norm(raw);
    var tokens = q ? q.split(' ').filter(function (t) { return !!t; }) : [];
    var filtering = tokens.length > 0;
    var cleared = !filtering && lastQuery !== '';
    var matches = 0;
    for (var i = 0; i < refs.faqItems.length; i++) {
      var item = refs.faqItems[i];
      var ok = true;
      if (filtering) {
        var hay = item.hay;
        if (hay == null) hay = item.hay = norm(item.el.textContent);
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { ok = false; break; }
        }
      }
      item.el.hidden = !ok;
      if (filtering) item.el.open = ok;
      else if (cleared) item.el.open = false;
      if (ok) matches++;
    }
    lastQuery = q;
    refs.faqClear.hidden = raw.length === 0;
    refs.faqList.hidden = filtering && matches === 0;
    refs.faqEmpty.hidden = !(filtering && matches === 0);
    if (filtering) {
      refs.faqCount.textContent = 'Найдено: ' + matches + ' ' + plural(matches, 'вопрос', 'вопроса', 'вопросов') + ' из ' + faqCount;
    } else {
      refs.faqCount.textContent = faqCount + ' ' + plural(faqCount, 'вопрос', 'вопроса', 'вопросов');
    }
  }

  /* ======================= СОБЫТИЯ ======================= */
  function onAppEvent() {
    refreshDynamic();
    refreshNavs();
  }

  function hookApp() {
    if (hookApp.done) return;
    var app = window.BuildApp;
    if (!app || typeof app.on !== 'function') return;
    try {
      app.on('render', onAppEvent);
      app.on('build', onAppEvent);
      hookApp.done = true;
    } catch (e) {}
  }

  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function init() {
    if (refs || doc.getElementById(PANEL_ID)) return;
    var slot = doc.getElementById('slot-footer');
    if (!slot) return;
    injectStyle();
    var panel = buildPanel();
    slot.appendChild(panel);

    refs = {
      panel: panel,
      details: panel.querySelector('#wi-details'),
      tablist: panel.querySelector('.wi-tabs'),
      tabBtns: slice(panel.querySelectorAll('[data-wi-tab]')),
      tabPanels: slice(panel.querySelectorAll('[data-wi-panel]')),
      dynEls: slice(panel.querySelectorAll('[data-wi-dyn]')),
      navEls: slice(panel.querySelectorAll('[data-wi-nav]')),
      nowLevel: panel.querySelector('[data-wi="now-level"]'),
      nowStage: panel.querySelector('[data-wi="now-stage"]'),
      nowPen: panel.querySelector('[data-wi="now-pen"]'),
      nowTo54: panel.querySelector('[data-wi="now-to54"]'),
      faqInput: panel.querySelector('#wi-faq-q'),
      faqClear: panel.querySelector('#wi-faq-clear'),
      faqList: panel.querySelector('[data-wi="faq-list"]'),
      faqEmpty: panel.querySelector('.wi-empty'),
      faqCount: panel.querySelector('[data-wi="faq-count"]'),
      faqItems: slice(panel.querySelectorAll('[data-wi-faq]')).map(function (node) {
        return { el: node, hay: null };
      })
    };

    panel.addEventListener('click', onPanelClick);

    refs.tabBtns.forEach(function (b) {
      b.addEventListener('click', function () { selectTab(b.getAttribute('data-wi-tab'), false); });
    });
    refs.tablist.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k !== 'ArrowRight' && k !== 'ArrowDown' && k !== 'ArrowLeft' && k !== 'ArrowUp' && k !== 'Home' && k !== 'End') return;
      e.preventDefault();
      var next;
      if (k === 'Home') next = 'if';
      else if (k === 'End') next = 'faq';
      else next = activeTab === 'if' ? 'faq' : 'if';
      selectTab(next, true);
    });

    refs.faqInput.addEventListener('input', applyFilter);
    refs.faqInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && refs.faqInput.value) {
        e.preventDefault();
        refs.faqInput.value = '';
        applyFilter();
      }
    });
    refs.faqClear.addEventListener('click', function () {
      refs.faqInput.value = '';
      applyFilter();
      try { refs.faqInput.focus(); } catch (e) {}
    });

    refs.details.addEventListener('toggle', function () {
      if (refs.details.open) { refreshDynamic(); refreshNavs(); }
    });
    slice(panel.querySelectorAll('.wi-sit')).forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (d.open) refreshNavs();
      });
    });

    refreshDynamic();
    refreshNavs();
    applyFilter();
    hookApp();

    window.addEventListener('load', function () {
      hookApp();
      refreshDynamic();
      refreshNavs();
    });

    window.BuildWhatIf = {
      el: panel,
      refresh: function () { refreshDynamic(); refreshNavs(); },
      selectTab: selectTab
    };
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
