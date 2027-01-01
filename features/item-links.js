/* features/item-links.js — панель «Нужные предметы — где купить» для трекера PoE 2.
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel.
 * Внутри — свёрнутый <details> со статичным списком покупок по билду «Дуэлянт — Жертва Оро»:
 * поиск по RU/EN-названию, чипы категорий, карточки с подсказками и ссылками:
 *   - «Торговля» — официальный поиск PoE 2 в лиге Conquerors of Wraeclast (?q=JSON) или биржа валют;
 *   - «База»     — poe2db.tw/ru/<Slug> (только проверенные страницы);
 *   - «Копировать» — EN-название в буфер обмена (Clipboard API + fallback через textarea).
 * Стили встроены, сетевых запросов нет. Подключается после app.js.
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'item-links';
  var STYLE_ID = 'il-style';

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  /* ======================= ССЫЛКИ ======================= */
  var TRADE_BASE = 'https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast';
  var TRADE_EXCHANGE = 'https://www.pathofexile.com/trade2/exchange/poe2/Conquerors%20of%20Wraeclast';
  var DB_BASE = 'https://poe2db.tw/ru/';
  var COPY_RESET_MS = 1200;

  /* ======================= КАТЕГОРИИ ======================= */
  var CATS = [
    { id: 'all', label: 'Все' },
    { id: 'weapon', label: 'Оружие' },
    { id: 'unique', label: 'Уникальные' },
    { id: 'charms', label: 'Обереги и фляги' },
    { id: 'trials', label: 'Испытания и валюта' },
    { id: 'upgrade', label: 'Что заменить первым' }
  ];

  var CAT_LABEL = {
    weapon: 'Оружие',
    unique: 'Уникальные',
    charms: 'Обереги и фляги',
    trials: 'Испытания и валюта',
    upgrade: 'Что заменить первым'
  };

  /* ======================= ДАННЫЕ =======================
   * trade.kind:
   *   'name'     — уникальный/именной предмет: {"query":{"name":"..."}}
   *   'type'     — базовая база/обменный предмет: {"query":{"type":"..."}}
   *   'exchange' — валюта: биржа trade2/exchange
   *   'search'   — общий поиск без q (для редких апгрейдов по фильтрам)
   * db — проверенный слаг poe2db.tw/ru (HTTP 200); null — кнопку «База» не показываем.
   * copy — EN-имя для кнопки «Копировать»; null — кнопки нет (у апгрейда нет одного имени).
   */
  var CARDS = [
    /* ---------- Оружие: двуручные мечи по уровням ---------- */
    {
      id: 'bastard-sword',
      cat: 'weapon',
      ru: 'Меч-бастард',
      en: 'Bastard Sword',
      aliases: ['Бастард'],
      when: '6–13 ур. — сильный двуруч на старт; падает с «Отточенного вооружения» в Красной Долине.',
      what: 'Физ. % / добавленный физ. урон / скорость атаки; на 6 ур. хватит белой или синей базы.',
      trade: { kind: 'type', value: 'Bastard Sword' },
      db: 'Bastard_Sword',
      copy: 'Bastard Sword'
    },
    {
      id: 'vampiric-longsword',
      cat: 'weapon',
      ru: 'Длинный меч-кровопийца',
      en: 'Vampiric Longsword',
      when: '14–20 ур. — плавный переход к Вихрю; если не выпал, подойдёт другой двуруч 14–15 ур.',
      what: 'Физ. % / добавленный физ. урон / скорость атаки; без добавленного огня и холода.',
      trade: { kind: 'type', value: 'Vampiric Longsword' },
      db: 'Vampiric_Longsword',
      copy: 'Vampiric Longsword'
    },
    {
      id: 'arced-blade',
      cat: 'weapon',
      ru: 'Изогнутый клинок',
      en: 'Arced Blade',
      when: '31–32 ур. — база под Вихрь перед следующим мечом.',
      what: 'Физ. % / добавленный физ. урон / скорость атаки; «меньше штрафа к скорости передвижения при использовании навыков».',
      trade: { kind: 'type', value: 'Arced Blade' },
      db: 'Arced_Blade',
      copy: 'Arced Blade'
    },
    {
      id: 'flourished-longsword',
      cat: 'weapon',
      ru: 'Расцвеченный длинный меч',
      en: 'Flourished Longsword',
      when: '33–40 ур. — основной двуруч под Вихрь до Разрубателя миров.',
      what: 'Физ. % / добавленный физ. урон / скорость атаки; 33 ур., 39 Силы / 29 Ловкости.',
      trade: { kind: 'type', value: 'Flourished Longsword' },
      db: 'Flourished_Longsword',
      copy: 'Flourished Longsword'
    },
    {
      id: 'arming-longsword',
      cat: 'weapon',
      ru: 'Эспадон',
      en: 'Arming Longsword',
      aliases: ['Espadon'],
      when: '41–46 ур. — двуруч под Разрубатель миров (2-й набор); качество +20% Точильным камнем.',
      what: 'Лучшая белая база 45 ур.: 46–96 урона, 1.2 атак/с. EN-имя на poe2db и торговле — Arming Longsword (не Espadon); ищи физ. % / добавленный физ. / скорость атаки.',
      trade: { kind: 'type', value: 'Arming Longsword' },
      db: 'Arming_Longsword',
      copy: 'Arming Longsword'
    },
    {
      id: 'twilight-longsword',
      cat: 'weapon',
      ru: 'Сумеречный длинный меч',
      en: 'Twilight Longsword',
      when: '54 ур. — база Жертвы Оро; 62 Силы / 44 Ловкости.',
      what: 'Если нужна именно база под Оро: физ. % / скорость атаки; но готовый уникальный меч обычно дешевле крафта.',
      trade: { kind: 'type', value: 'Twilight Longsword' },
      db: 'Twilight_Longsword',
      copy: 'Twilight Longsword'
    },

    /* ---------- Уникальные ---------- */
    {
      id: 'oros-sacrifice',
      cat: 'unique',
      ru: 'Жертва Оро',
      en: "Oro's Sacrifice",
      when: 'к 54 ур. — свап на фликер; ~0,1 Божественной сферы, подойдёт любой ролл, не крафтится.',
      what: 'Огонь 234–268 / 332–410, скорость атаки 14–22%; бери ближе к верху диапазона; 54 ур., 62 Силы / 44 Ловкости.',
      trade: { kind: 'name', value: "Oro's Sacrifice" },
      db: 'Oros_Sacrifice',
      copy: "Oro's Sacrifice"
    },
    {
      id: 'ngamahus-chosen',
      cat: 'unique',
      ru: 'Избранник Нгамаху',
      en: "Ngamahu's Chosen",
      aliases: ['оберег с рубином', 'рубиновый оберег'],
      when: 'к 54 ур. — рубиновый оберег: даёт свирепость (ярость) от твоего же огня; купи или найди заранее.',
      what: 'Уникальный оберег с рубином: срабатывает от огня, +25% к огонь-резу на 4 сек.; смотри бонус к максимуму зарядов 30–40%.',
      trade: { kind: 'name', value: "Ngamahu's Chosen" },
      db: 'Ngamahus_Chosen',
      copy: "Ngamahu's Chosen"
    },

    /* ---------- Обереги и фляги ---------- */
    {
      id: 'ruby-charm',
      cat: 'charms',
      ru: 'Рубиновый оберег',
      en: 'Ruby Charm',
      aliases: ['оберег с рубином'],
      when: 'На пояс — от огня; бюджетная база под Избранника Нгамаху, но без свирепости.',
      what: 'Тип Ruby Charm; +25% к сопротивлению огню на 4 сек., срабатывает, когда получаешь урон от огня.',
      trade: { kind: 'type', value: 'Ruby Charm' },
      db: 'Ruby_Charm',
      copy: 'Ruby Charm'
    },
    {
      id: 'silver-charm',
      cat: 'charms',
      ru: 'Серебряный оберег',
      en: 'Silver Charm',
      when: 'К 54 ур. — в обязательный набор оберегов; от замедления.',
      what: 'Тип Silver Charm; срабатывает от замедления, 3 сек. скорость не замедляется.',
      trade: { kind: 'type', value: 'Silver Charm' },
      db: 'Silver_Charm',
      copy: 'Silver Charm'
    },
    {
      id: 'thawing-charm',
      cat: 'charms',
      ru: 'Растапливающий оберег',
      en: 'Thawing Charm',
      aliases: ['тающий оберег'],
      when: 'К 54 ур. — в обязательный набор оберегов; от заморозки (на poe2db — «Тающий оберег»).',
      what: 'Тип Thawing Charm; срабатывает от заморозки, 3 сек. иммунитет к заморозке.',
      trade: { kind: 'type', value: 'Thawing Charm' },
      db: 'Thawing_Charm',
      copy: 'Thawing Charm'
    },
    {
      id: 'stone-charm',
      cat: 'charms',
      ru: 'Каменный оберег',
      en: 'Stone Charm',
      when: 'К 54 ур. — третий оберег в набор; от оглушения.',
      what: 'Тип Stone Charm; срабатывает при оглушении, 3 сек. нельзя оглушить.',
      trade: { kind: 'type', value: 'Stone Charm' },
      db: 'Stone_Charm',
      copy: 'Stone Charm'
    },
    {
      id: 'ultimate-life-flask',
      cat: 'charms',
      ru: 'Фляга жизни',
      en: 'Ultimate Life Flask',
      aliases: ['совершенный флакон жизни', 'флакон жизни'],
      when: '60+ ур. — фляга жизни на финал кампании; качество 20% Стекольной массой.',
      what: 'Тип Ultimate Life Flask (совершенный флакон жизни): 60 ур., 920 здоровья за 3 сек., 75 зарядов.',
      trade: { kind: 'type', value: 'Ultimate Life Flask' },
      db: 'Ultimate_Life_Flask',
      copy: 'Ultimate Life Flask'
    },

    /* ---------- Испытания и валюта ---------- */
    {
      id: 'djinn-barya',
      cat: 'trials',
      ru: 'Бария Джинна',
      en: 'Djinn Barya',
      when: 'Испытание Сехем: для очков 3–4 — 2 этажа; 5–6 — 60+, 3 этажа; 7–8 — 75+, 4 этажа.',
      what: 'Тип Djinn Barya; смотри награду в подсказке ключа — нужны очки восхождения; перед 4-м этажом — 75% сопротивление чести на реликвиях.',
      trade: { kind: 'type', value: 'Djinn Barya' },
      db: 'Djinn_Barya',
      copy: 'Djinn Barya'
    },
    {
      id: 'inscribed-ultimatum',
      cat: 'trials',
      ru: 'Начертанный ультиматум',
      en: 'Inscribed Ultimatum',
      when: 'Альтернатива для очков восхождения: 5–6 → 10 раундов; 7–8 → 10 раундов и 3 ключа с боссов.',
      what: 'Тип Inscribed Ultimatum; 10 раундов Испытания Хаоса; для очков 7–8 — 75+, затем 3 ключа с боссов 10-го раунда.',
      trade: { kind: 'type', value: 'Inscribed Ultimatum' },
      db: 'Inscribed_Ultimatum',
      copy: 'Inscribed Ultimatum'
    },
    {
      id: 'divine-orb',
      cat: 'trials',
      ru: 'Божественная сфера',
      en: 'Divine Orb',
      when: 'Ценовая база и реролл числовых свойств; Жертва Оро стоит ~0,1 дивы.',
      what: 'Divine Orb: меняет числовые значения свойств предмета; курс и обмен — на бирже.',
      trade: { kind: 'exchange' },
      db: 'Divine_Orb',
      copy: 'Divine Orb'
    },
    {
      id: 'exalted-orb',
      cat: 'trials',
      ru: 'Сфера возвышения',
      en: 'Exalted Orb',
      when: 'Добавляет редкому предмету новое случайное свойство; запас на апгрейды экипировки.',
      what: 'Exalted Orb: усиливает редкий предмет новым свойством; курс и обмен — на бирже.',
      trade: { kind: 'exchange' },
      db: 'Exalted_Orb',
      copy: 'Exalted Orb'
    },
    {
      id: 'gemcutters-prism',
      cat: 'trials',
      ru: 'Призма камнереза',
      en: "Gemcutter's Prism",
      when: 'Качество камней умений — пригодится для основных навыков билда.',
      what: "Gemcutter's Prism: повышает качество камня умения; обмен — на бирже.",
      trade: { kind: 'exchange' },
      db: 'Gemcutters_Prism',
      copy: "Gemcutter's Prism"
    },
    {
      id: 'glassblowers-bauble',
      cat: 'trials',
      ru: 'Стекольная масса',
      en: "Glassblower's Bauble",
      when: 'Качество фляги: подними до 20% на фляге жизни 60+ перед финалом кампании.',
      what: "Glassblower's Bauble: повышает качество флакона; обмен — на бирже.",
      trade: { kind: 'exchange' },
      db: 'Glassblowers_Bauble',
      copy: "Glassblower's Bauble"
    },
    {
      id: 'armourers-scrap',
      cat: 'trials',
      ru: 'Деталь доспеха',
      en: "Armourer's Scrap",
      when: 'Качество брони: подними до 20% на теле, шлеме, перчатках и сапогах.',
      what: "Armourer's Scrap: повышает качество доспехов; обмен — на бирже.",
      trade: { kind: 'exchange' },
      db: 'Armourers_Scrap',
      copy: "Armourer's Scrap"
    },
    {
      id: 'blacksmiths-whetstone',
      cat: 'trials',
      ru: 'Точильный камень',
      en: "Blacksmith's Whetstone",
      when: 'Качество оружия: точи двуруч до +10–20% — каждый процент ≈ +1% физ. урона.',
      what: "Blacksmith's Whetstone: повышает качество боевого оружия; обмен — на бирже.",
      trade: { kind: 'exchange' },
      db: 'Blacksmiths_Whetstone',
      copy: "Blacksmith's Whetstone"
    },

    /* ---------- Что заменить первым (63 ур., слабый шмот) ---------- */
    {
      id: 'upgrade-boots',
      cat: 'upgrade',
      ru: 'Редкие сапоги',
      en: '',
      enNote: 'EN-имя не нужно — поиск по фильтрам',
      when: '63 ур., заменить первым: вместо Seven-League Step нужны жизнь, резисты и скорость передвижения 25–30%.',
      what: 'Life ≥ 80, Movement Speed ≥ 25%, Cold Res ≥ 25%',
      filter: true,
      trade: { kind: 'search' },
      tradeLabel: 'Открыть торговлю',
      db: null,
      copy: null
    },
    {
      id: 'upgrade-helmet',
      cat: 'upgrade',
      ru: 'Редкий шлем',
      en: '',
      enNote: 'EN-имя не нужно — поиск по фильтрам',
      when: '63 ур., заменить первым: вместо Goldrim — жизнь, резисты и броня или уклонение.',
      what: 'Life ≥ 70, Fire/Cold/Lightning Res ≥ 25%, Armour (или Evasion)',
      filter: true,
      trade: { kind: 'search' },
      tradeLabel: 'Открыть торговлю',
      db: null,
      copy: null
    },
    {
      id: 'upgrade-body',
      cat: 'upgrade',
      ru: 'Тело с жизнью (нагрудник ваал)',
      en: 'Vaal Cuirass',
      when: '63 ур., заменить первым: на твоём теле 801 брони, но нет жизни и качество 0 — нужен редкий Vaal Cuirass с жизнью и резистами.',
      what: 'Life ≥ 80 / Fire, Cold, Lightning Res / Armour %; качество +20% Деталью доспеха; база 37 ур., 60 Силы.',
      trade: { kind: 'type', value: 'Vaal Cuirass' },
      tradeLabel: 'Открыть торговлю',
      db: 'Vaal_Cuirass',
      copy: 'Vaal Cuirass'
    },
    {
      id: 'upgrade-ring',
      cat: 'upgrade',
      ru: 'Редкое кольцо',
      en: '',
      enNote: 'EN-имя не нужно — поиск по фильтрам',
      when: '63 ур., заменить первым: вместо Bramble Coil (+23% к урону хаоса для нас пустые) — жизнь, резисты и добавленный урон.',
      what: 'Life ≥ 60, Fire/Lightning Res, Added Physical/Fire',
      filter: true,
      trade: { kind: 'search' },
      tradeLabel: 'Открыть торговлю',
      db: null,
      copy: null
    },
    {
      id: 'upgrade-jewel',
      cat: 'upgrade',
      ru: 'Самоцвет «Рубин»',
      en: 'Ruby',
      when: '63 ур., заменить первым: вместо Armageddon Ornament (крит-урон и поджог для нас почти пустые) — огонь, жизнь, скорость атаки или лич.',
      what: 'Добавленный урон огнём / + к максимуму жизни / скорость атаки / похищение жизни; тип Ruby.',
      trade: { kind: 'type', value: 'Ruby' },
      tradeLabel: 'Открыть торговлю',
      db: 'Ruby',
      copy: 'Ruby'
    }
  ];

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.il-panel{position:relative;overflow:hidden}',
    '.il-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent);pointer-events:none}',
    '.il-panel .sec-head{margin-bottom:10px}',
    '.il-panel .sec-head .meta{white-space:normal}',
    '.il-panel [hidden]{display:none !important}',

    /* details */
    '.il-details{border-top:1px solid var(--line);margin-top:2px}',
    '.il-details > summary{display:flex;align-items:center;gap:10px;padding:11px 2px 6px;cursor:pointer;list-style:none;outline:none;border-radius:2px;font:400 15.5px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em}',
    '.il-details > summary::-webkit-details-marker{display:none}',
    '.il-details > summary::marker{content:""}',
    '.il-details > summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.il-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.il-details > summary::after{content:"";flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.il-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.il-details > summary:hover{color:#f0c987}',
    '.il-details > summary:hover::after{border-color:var(--ember)}',
    '.il-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.il-sum{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}',
    '.il-body{padding:12px 0 2px}',

    /* controls */
    '.il-controls{display:flex;flex-direction:column;gap:9px;margin:0 0 10px}',
    '.il-search-wrap{display:flex;flex-direction:column;gap:4px;min-width:0;max-width:620px}',
    '.il-search-label{font:600 11px/1.25 var(--f-body);letter-spacing:.055em;text-transform:uppercase;color:var(--brass)}',
    '.il-search-box{position:relative;display:flex;align-items:center;min-width:0}',
    '.il-search{width:100%;height:36px;min-width:0;margin:0;padding:6px 36px 6px 11px;border:1px solid var(--line-2);border-radius:2px;background:#100c09;color:var(--ink);font:500 14px/1.3 var(--f-body);caret-color:var(--ember);appearance:none;-webkit-appearance:none;outline:none}',
    '.il-search::-webkit-search-cancel-button,.il-search::-webkit-search-decoration{-webkit-appearance:none;display:none}',
    '.il-search::placeholder{color:var(--mute);opacity:.75}',
    '.il-search:hover{border-color:#5c4937}',
    '.il-search:focus{border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.16)}',
    '.il-search:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.il-clear{position:absolute;right:5px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;margin:0;padding:0;border:1px solid transparent;border-radius:2px;background:none;color:var(--mute);font:400 20px/1 var(--f-body);cursor:pointer}',
    '.il-clear:hover{color:var(--ember);border-color:var(--line-2);background:rgba(255,138,61,.07)}',
    '.il-clear:focus-visible{outline:2px solid var(--ember);outline-offset:1px}',

    /* filter chips */
    '.il-chips{display:flex;flex-wrap:wrap;gap:6px}',
    '.il-filter{position:relative;padding:7px 12px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);cursor:pointer;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.il-filter:hover{border-color:var(--line-2);color:var(--ink)}',
    '.il-filter[aria-pressed="true"]{border-color:rgba(255,138,61,.55);background:linear-gradient(180deg,rgba(255,138,61,.14),rgba(255,138,61,.03) 70%,#17110e);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(255,138,61,.08)}',
    '.il-filter[aria-pressed="true"]::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:2px;background:var(--ember)}',
    '.il-filter:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',

    /* status */
    '.il-status-row{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px 14px;margin:0 0 9px}',
    '.il-status{margin:0;font-size:12.5px;line-height:1.4;color:var(--ink-dim);font-variant-numeric:tabular-nums}',
    '.il-hint{margin:0;font-size:12px;line-height:1.4;color:var(--mute)}',

    /* cards */
    '.il-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}',
    '.il-card{position:relative;display:flex;flex-direction:column;gap:7px;min-width:0;padding:12px 13px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);transition:border-color .15s ease,background-color .15s ease}',
    '.il-card:hover{border-color:#4a3a2b}',
    '.il-card[data-cat="unique"]{box-shadow:inset 0 2px 0 rgba(255,138,61,.55)}',
    '.il-card[data-cat="upgrade"]{border-left:2px solid rgba(192,71,58,.72)}',
    '.il-card-top{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}',
    '.il-cat{display:inline-block;max-width:100%;padding:2px 7px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--brass);font:600 10.5px/1.5 var(--f-body);letter-spacing:.035em;text-transform:uppercase;overflow-wrap:anywhere}',
    '.il-cat[data-cat="weapon"]{color:var(--brass);border-color:rgba(217,178,106,.42)}',
    '.il-cat[data-cat="unique"]{color:#ffb680;border-color:rgba(255,138,61,.5);background:rgba(255,138,61,.08)}',
    '.il-cat[data-cat="charms"]{color:#b9d79b;border-color:rgba(143,191,106,.4);background:rgba(143,191,106,.06)}',
    '.il-cat[data-cat="trials"]{color:#d8c4a6;border-color:var(--line-2);background:#17110d}',
    '.il-cat[data-cat="upgrade"]{color:#f0b3a5;border-color:rgba(192,71,58,.55);background:rgba(192,71,58,.09)}',
    '.il-name{margin:0;font:400 17px/1.24 var(--f-display);letter-spacing:.005em;color:var(--ink);overflow-wrap:anywhere}',
    '.il-en{margin:-2px 0 0;font:500 12px/1.35 var(--f-body);letter-spacing:.01em;color:var(--mute);overflow-wrap:anywhere}',
    '.il-line{margin:0;font-size:13px;line-height:1.46;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.il-what{color:var(--ink)}',
    '.il-k{display:inline-block;margin-right:5px;font:600 10.5px/1.35 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass)}',
    '.il-what .il-k{color:var(--ember)}',
    '.il-filtertext{display:block;margin-top:4px;padding:5px 8px;border:1px solid var(--line);border-left:2px solid var(--brass);border-radius:2px;background:#120e0b;color:var(--ink);font-size:12.5px;line-height:1.45;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',

    /* actions */
    '.il-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:auto;padding-top:5px}',
    '.il-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:30px;margin:0;padding:6px 10px;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);text-align:center;text-decoration:none;white-space:nowrap;cursor:pointer;appearance:none;-webkit-appearance:none;transition:border-color .15s ease,color .15s ease,background-color .15s ease,box-shadow .2s ease}',
    '.il-btn:hover{border-color:var(--line-2);color:var(--ink)}',
    '.il-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.il-btn--trade{border-color:rgba(255,138,61,.55);background:linear-gradient(180deg,rgba(255,138,61,.16),rgba(255,138,61,.045));color:#ffd2b0}',
    '.il-btn--trade:hover{border-color:var(--ember);background:rgba(255,138,61,.22);color:#fff3e6;box-shadow:0 0 18px -8px rgba(255,138,61,.6)}',
    '.il-btn--db{border-color:rgba(217,178,106,.36);background:#17120e;color:var(--brass)}',
    '.il-btn--db:hover{border-color:var(--brass);background:#1b1510;color:#f3d9a4}',
    '.il-btn--copy{border-color:var(--line);background:none;color:var(--mute)}',
    '.il-btn--copy:hover{border-color:var(--line-2);background:none;color:var(--ink)}',
    '.il-btn--copy.is-copied{border-color:rgba(143,191,106,.55);background:rgba(143,191,106,.09);color:#cfe6b5}',
    '.il-btn--copy.is-copy-fail{border-color:rgba(192,71,58,.55);background:rgba(192,71,58,.08);color:#f0b3a5}',
    '.il-arr{font-size:12px;line-height:1;transform:translateY(-1px)}',

    /* empty + footnote */
    '.il-empty{margin:0;padding:14px 13px;border:1px dashed var(--line-2);border-radius:3px;background:rgba(255,255,255,.015);color:var(--mute);font-size:13.5px;line-height:1.45}',
    '.il-footnote{margin:12px 0 0;padding-top:9px;border-top:1px solid var(--line);font-size:12px;line-height:1.45;color:var(--mute)}',
    '.il-footnote b{color:var(--ink-dim);font-weight:600}',
    '.il-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}',

    /* hover polish + responsive */
    '@media (hover:hover) and (pointer:fine){.il-card:hover{background:linear-gradient(180deg,#1c1511,#16110e)}}',
    '@media (max-width:900px){.il-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:760px){',
    '  .il-grid{grid-template-columns:minmax(0,1fr)}',
    '  .il-details > summary{font-size:14.5px;padding-top:10px}',
    '}',
    '@media (max-width:560px){',
    '  .il-panel .sec-head .meta{margin-left:0;flex-basis:100%}',
    '  .il-filter{padding:7px 10px;font-size:12px}',
    '  .il-card{padding:11px 11px 12px}',
    '  .il-card[data-cat="upgrade"]{padding-left:10px}',
    '  .il-name{font-size:16.5px}',
    '}',
    '@media (max-width:420px){',
    '  .il-details > summary{font-size:14px;gap:8px}',
    '  .il-actions{gap:5px}',
    '  .il-btn{flex:1 1 auto;min-height:29px;padding:6px 8px;font-size:12px}',
    '}'
  ].join('\n');

  /* ======================= УТИЛИТЫ ======================= */
  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/['’]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function plural(n, one, few, many) {
    n = Math.abs(Math.round(n)) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  function buildTradeUrl(card) {
    var t = card.trade;
    if (!t) return '';
    if (t.kind === 'exchange') return TRADE_EXCHANGE;
    if (t.kind === 'search') return TRADE_BASE;
    if (t.kind === 'name' && t.value) {
      return TRADE_BASE + '?q=' + encodeURIComponent(JSON.stringify({ query: { name: t.value } }));
    }
    if (t.kind === 'type' && t.value) {
      return TRADE_BASE + '?q=' + encodeURIComponent(JSON.stringify({ query: { type: t.value } }));
    }
    return '';
  }

  function buildDbUrl(card) {
    return card.db ? DB_BASE + card.db : '';
  }

  function cardHay(card) {
    return norm([card.ru || '', card.en || '', (card.aliases || []).join(' ')].join(' '));
  }

  function matchesQuery(card, q) {
    if (!q) return true;
    var hay = cardHay(card);
    var tokens = q.split(' ');
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i] && hay.indexOf(tokens[i]) < 0) return false;
    }
    return true;
  }

  /* ======================= БУФЕР ОБМЕНА ======================= */
  function fallbackCopy(text) {
    var ta = null;
    try {
      ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.setAttribute('aria-hidden', 'true');
      ta.setAttribute('tabindex', '-1');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;font-size:12pt;';
      (doc.body || doc.documentElement).appendChild(ta);
      try { ta.focus({ preventScroll: true }); } catch (e0) {
        try { ta.focus(); } catch (e1) {}
      }
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e2) {}
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch (e3) { ok = false; }
      return !!ok;
    } catch (e) {
      return false;
    } finally {
      try { if (ta && ta.parentNode) ta.parentNode.removeChild(ta); } catch (e4) {}
    }
  }

  function copyWithFallback(text, done) {
    var finished = false;
    function finish(ok) {
      if (finished) return;
      finished = true;
      if (done) done(!!ok);
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        var p = navigator.clipboard.writeText(text);
        if (p && typeof p.then === 'function') {
          p.then(function () { finish(true); }, function () { finish(fallbackCopy(text)); });
          return;
        }
      }
    } catch (e) {}
    finish(fallbackCopy(text));
  }

  /* ======================= СОСТОЯНИЕ И DOM ======================= */
  var activeCat = 'all';
  var panel = null;
  var detailsEl = null;
  var listEl = null;
  var emptyEl = null;
  var statusEl = null;
  var searchInput = null;
  var clearBtn = null;
  var liveEl = null;
  var filterBtns = [];
  var cardEls = [];

  function syncChips() {
    for (var i = 0; i < filterBtns.length; i++) {
      var b = filterBtns[i];
      var on = b.getAttribute('data-il-cat') === activeCat;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function countIn(cat, q) {
    var n = 0;
    for (var i = 0; i < CARDS.length; i++) {
      var c = CARDS[i];
      if ((cat === 'all' || c.cat === cat) && matchesQuery(c, q)) n++;
    }
    return n;
  }

  function applyFilter(allowWiden) {
    var q = norm(searchInput ? searchInput.value : '');

    /* При вводе запроса: если в выбранной категории пусто, а в «Все» есть совпадения — расширяем до «Все».
       Явный клик по чипу категории не перебиваем: там пользователь сам выбрал фильтр. */
    if (allowWiden && q && activeCat !== 'all' && countIn(activeCat, q) === 0 && countIn('all', q) > 0) {
      activeCat = 'all';
      syncChips();
    }

    var shown = 0;
    for (var i = 0; i < CARDS.length; i++) {
      var card = CARDS[i];
      var on = (activeCat === 'all' || card.cat === activeCat) && matchesQuery(card, q);
      cardEls[i].hidden = !on;
      if (on) shown++;
    }

    if (statusEl) statusEl.textContent = 'Показано ' + shown + ' из ' + CARDS.length;
    if (emptyEl) emptyEl.hidden = shown > 0;
    if (clearBtn) clearBtn.hidden = !(searchInput && searchInput.value);
  }

  function setCategory(cat) {
    var ok = false;
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === cat) ok = true;
    activeCat = ok ? cat : 'all';
    syncChips();
    applyFilter(false);
  }

  function resetCopyBtn(btn) {
    if (btn._ilCopyTimer) { clearTimeout(btn._ilCopyTimer); btn._ilCopyTimer = 0; }
    btn.classList.remove('is-copied', 'is-copy-fail');
    btn.textContent = '⧉ Копировать';
  }

  function attachCopy(btn, text) {
    btn.addEventListener('click', function () {
      if (btn._ilCopyTimer) { clearTimeout(btn._ilCopyTimer); btn._ilCopyTimer = 0; }
      btn.classList.remove('is-copy-fail');
      btn.classList.add('is-copied');
      btn.textContent = 'Скопировано';
      if (liveEl) liveEl.textContent = 'Скопировано: ' + text;

      copyWithFallback(text, function (ok) {
        if (!ok && btn._ilCopyTimer) {
          /* В нефокусированном/headless-окне буфер недоступен — не пугаем пользователя сменой подписи. */
          var focused = false;
          try { focused = doc.hasFocus ? doc.hasFocus() : true; } catch (e) { focused = false; }
          if (focused) {
            btn.classList.remove('is-copied');
            btn.classList.add('is-copy-fail');
            btn.textContent = 'Не удалось';
          }
        }
      });

      btn._ilCopyTimer = setTimeout(function () {
        btn._ilCopyTimer = 0;
        if (liveEl) liveEl.textContent = '';
        resetCopyBtn(btn);
      }, COPY_RESET_MS);
    });
  }

  function makeExternalLink(href, label, ariaLabel, title, extraCls) {
    var a = el('a', 'il-btn ' + extraCls);
    a.setAttribute('href', href);
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
    a.setAttribute('aria-label', ariaLabel);
    if (title) a.title = title;
    a.appendChild(doc.createTextNode(label));
    a.appendChild(doc.createTextNode(' '));
    var arrow = el('span', 'il-arr', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    a.appendChild(arrow);
    return a;
  }

  function makeCard(card) {
    var art = el('article', 'il-card');
    art.setAttribute('data-cat', card.cat);
    art.setAttribute('data-il-id', card.id);

    var top = el('div', 'il-card-top');
    var chip = el('span', 'il-cat', CAT_LABEL[card.cat] || '');
    chip.setAttribute('data-cat', card.cat);
    top.appendChild(chip);
    art.appendChild(top);

    art.appendChild(el('h3', 'il-name', card.ru));
    art.appendChild(el('p', 'il-en', card.en || card.enNote || ''));

    var when = el('p', 'il-line il-when');
    when.appendChild(el('span', 'il-k', 'Когда/зачем'));
    when.appendChild(el('span', 'il-t', card.when));
    art.appendChild(when);

    var what = el('p', 'il-line il-what');
    what.appendChild(el('span', 'il-k', 'Что искать'));
    if (card.filter) what.appendChild(el('span', 'il-filtertext', card.what));
    else what.appendChild(el('span', 'il-t', card.what));
    art.appendChild(what);

    var actions = el('div', 'il-actions');
    var tradeUrl = buildTradeUrl(card);
    if (tradeUrl) {
      var tradeTitle = card.trade && card.trade.kind === 'exchange'
        ? 'Обмен валюты на официальной бирже PoE 2 (лига Conquerors of Wraeclast)'
        : 'Поиск на официальной торговле PoE 2 (лига Conquerors of Wraeclast)';
      actions.appendChild(makeExternalLink(
        tradeUrl,
        card.tradeLabel || 'Торговля',
        (card.tradeLabel || 'Торговля') + ': ' + card.ru + ' (откроется в новой вкладке)',
        tradeTitle,
        'il-btn--trade'
      ));
    }

    var dbUrl = buildDbUrl(card);
    if (dbUrl) {
      actions.appendChild(makeExternalLink(
        dbUrl,
        'База',
        'База знаний poe2db: ' + card.ru + ' (откроется в новой вкладке)',
        'Открыть страницу на poe2db.tw (рус.)',
        'il-btn--db'
      ));
    }

    if (card.copy) {
      var copyBtn = el('button', 'il-btn il-btn--copy', '⧉ Копировать');
      copyBtn.type = 'button';
      copyBtn.setAttribute('data-il-copy', card.copy);
      copyBtn.setAttribute('aria-label', 'Скопировать EN-название: ' + card.copy);
      copyBtn.title = 'Скопировать EN-название для поиска на торговле: ' + card.copy;
      attachCopy(copyBtn, card.copy);
      actions.appendChild(copyBtn);
    }

    art.appendChild(actions);
    return art;
  }

  function buildPanel() {
    panel = el('section', 'slot-panel il-panel');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', 'il-title');

    var head = el('div', 'sec-head');
    var h2 = el('h2', null, 'Нужные предметы — где купить');
    h2.id = 'il-title';
    head.appendChild(h2);
    head.appendChild(el('span', 'meta', 'ссылки на торговлю и базу знаний'));
    panel.appendChild(head);

    detailsEl = el('details', 'il-details');
    detailsEl.id = 'il-details';
    var summary = el('summary');
    summary.appendChild(el('span', 'il-sum',
      'Нужные предметы — ссылки на торговлю · ' + CARDS.length + ' ' +
      plural(CARDS.length, 'позиция', 'позиции', 'позиций')
    ));
    detailsEl.appendChild(summary);

    var body = el('div', 'il-body');

    /* поиск + чипы */
    var controls = el('div', 'il-controls');
    var searchWrap = el('div', 'il-search-wrap');
    var searchLabel = el('label', 'il-search-label', 'Поиск по названию');
    searchLabel.setAttribute('for', 'il-search');
    searchWrap.appendChild(searchLabel);
    var searchBox = el('div', 'il-search-box');
    searchInput = el('input', 'il-search');
    searchInput.type = 'search';
    searchInput.id = 'il-search';
    searchInput.placeholder = 'Например: Оро, оберег, жизнь…';
    searchInput.autocomplete = 'off';
    searchInput.spellcheck = false;
    searchInput.setAttribute('enterkeyhint', 'search');
    searchInput.setAttribute('aria-controls', 'il-list');
    searchBox.appendChild(searchInput);
    clearBtn = el('button', 'il-clear', '×');
    clearBtn.type = 'button';
    clearBtn.hidden = true;
    clearBtn.setAttribute('aria-label', 'Очистить поиск');
    clearBtn.title = 'Очистить поиск';
    searchBox.appendChild(clearBtn);
    searchWrap.appendChild(searchBox);
    controls.appendChild(searchWrap);

    var chips = el('div', 'il-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Категории предметов');
    filterBtns = [];
    for (var ci = 0; ci < CATS.length; ci++) {
      var cat = CATS[ci];
      var chipBtn = el('button', 'il-filter', cat.label);
      chipBtn.type = 'button';
      chipBtn.setAttribute('data-il-cat', cat.id);
      chipBtn.setAttribute('aria-pressed', cat.id === activeCat ? 'true' : 'false');
      var cnt = countIn(cat.id, '');
      chipBtn.title = 'Показать: ' + cnt + ' ' + plural(cnt, 'позиция', 'позиции', 'позиций');
      (function (id) {
        chipBtn.addEventListener('click', function () { setCategory(id); });
      })(cat.id);
      filterBtns.push(chipBtn);
      chips.appendChild(chipBtn);
    }
    controls.appendChild(chips);
    body.appendChild(controls);

    /* строка статуса */
    var statusRow = el('div', 'il-status-row');
    statusEl = el('p', 'il-status', 'Показано ' + CARDS.length + ' из ' + CARDS.length);
    statusEl.id = 'il-status';
    statusEl.setAttribute('aria-live', 'polite');
    statusRow.appendChild(statusEl);
    statusRow.appendChild(el('span', 'il-hint', 'EN-имя — для поиска на торговле; «Копировать» кладёт его в буфер'));
    body.appendChild(statusRow);

    /* сетка карточек */
    listEl = el('div', 'il-grid');
    listEl.id = 'il-list';
    listEl.setAttribute('aria-label', 'Список нужных предметов');
    cardEls = [];
    for (var i = 0; i < CARDS.length; i++) {
      var cardEl = makeCard(CARDS[i]);
      cardEls.push(cardEl);
      listEl.appendChild(cardEl);
    }
    body.appendChild(listEl);

    emptyEl = el('p', 'il-empty', 'Ничего не найдено. Измени запрос или выбери категорию «Все».');
    emptyEl.id = 'il-empty';
    emptyEl.hidden = true;
    body.appendChild(emptyEl);

    /* сноска */
    var foot = el('p', 'il-footnote');
    foot.appendChild(el('b', null, 'Торговля'));
    foot.appendChild(doc.createTextNode(' открывается в лиге Conquerors of Wraeclast, '));
    foot.appendChild(el('b', null, '«База»'));
    foot.appendChild(doc.createTextNode(' ведёт на poe2db.tw (рус.). Для редких апгрейдов без одного имени — кнопка «Открыть торговлю» и фильтры текстом.'));
    body.appendChild(foot);

    var live = el('div', 'il-sr');
    live.id = 'il-live';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    liveEl = live;
    body.appendChild(live);

    detailsEl.appendChild(body);
    panel.appendChild(detailsEl);

    /* обработчики поиска */
    searchInput.addEventListener('input', function () { applyFilter(true); });
    searchInput.addEventListener('search', function () { applyFilter(true); });
    searchInput.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && searchInput.value) {
        e.preventDefault();
        e.stopPropagation();
        searchInput.value = '';
        applyFilter(false);
      }
    });
    clearBtn.addEventListener('click', function () {
      searchInput.value = '';
      applyFilter(false);
      try { searchInput.focus(); } catch (e) {}
    });

    return panel;
  }

  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function init() {
    var slot = doc.getElementById('slot-footer');
    if (!slot || doc.getElementById(PANEL_ID)) return;
    injectStyle();
    buildPanel();
    slot.appendChild(panel);
    applyFilter(false);
    window.BuildItemLinks = {
      panel: panel,
      count: CARDS.length,
      setCategory: setCategory
    };
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
