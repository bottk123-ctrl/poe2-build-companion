/* features/craft-helper.js — «Помощник в крафте»: панель в #slot-footer.
   Планы под билд с галочками (localStorage: poe2-craft-v1), шпаргалка по валюте
   с поиском и калькулятор физ. урона в секунду оружия. Стили встроены, внешних зависимостей нет. */
(function(){
  'use strict';

  var STORAGE_KEY = 'poe2-craft-v1';
  var STYLE_ID = 'craft-helper-style';
  var PANEL_ID = 'craft-helper';

  if (document.getElementById(PANEL_ID) || document.getElementById(STYLE_ID)) return;

  /* ======================= ДАННЫЕ ПЛАНОВ ======================= */
  var PLANS = [
    {
      id: 'weapon',
      no: '01',
      tabTitle: 'Меч под «Разрубатель миров»',
      tabSub: '41–53 ур. · база, качество, руны',
      title: 'Двуручный меч под «Разрубатель миров» (41–53 ур.)',
      badge: 'Крафт',
      facts: [
        {
          label: 'Лучшая обычная белая база в диапазоне 41–46 ур.',
          value: '<b>Эспадон</b> (45 ур.): 46–96 физ. урона, 1.2 атак/с — около <b>85.2 физ. урона в секунду</b> без модов.'
        },
        {
          label: 'Где брать',
          value: 'Дроп в зонах 45+ ур. или покупка на рынке. Ищи белые и синие базы; подойдёт и другой двуруч 41–46 ур. с высоким физ. уроном.'
        }
      ],
      steps: [
        'Найти базу: <b>белый или синий Эспадон</b> (45 ур.). Подойдёт и другой двуручный меч 41–46 ур. с высоким физ. уроном.',
        'Поднять качество <b>Точильным камнем</b> до +20%: каждый 1% даёт около +1% физ. урона оружия. Обычные камни выше 20% не поднимают.',
        'Вставить руны в гнёзда: <b>Руна железа</b> (+16% физ. урона), <b>Руна пустыни / ледника / шторма</b> (добавленный стихийный урон), <b>Руна тела</b> (6% физ. урона похищается в здоровье) или <b>Руна закалки</b> (6–9 добавленного физ. урона). Нет гнезда — добавь <b>Сферой астромантии</b>.',
        'Если база белая — применить <b>Сферу превращения</b>. Если уже синяя с нужным модом — переходи к проверке модов.',
        'Проверить первый мод: <b>% физ. урона, добавленный физ. урон, скорость атаки или +уровни навыков меча</b>. Выпал мусор — отложи базу, валюту не трать.',
        '<b>Сфера усиления</b> (если у синей базы пока один мод): нужен второй полезный мод. Если один из двух модов мусорный — не продолжай.',
        '<b>Сфера царей</b>: предмет станет редким, к двум модам добавится третий. Вместо неё можно взять <b>Сущность разрушения</b> — она гарантирует добавленный физ. урон (13–20 / 23–34 на двуручном оружии).',
        'Если есть лишняя <b>Сфера возвышения</b> и все 3 мода полезны — добавь 4-й и остановись. Дальше в кампании валюту не трать.'
      ],
      callouts: [
        {
          kind: 'stop',
          title: 'Стоп-условия',
          items: [
            'После Сферы превращения выпал не физ-мод, не скорость атаки и не +уровни — база не наша.',
            'После Сферы усиления полезен только один мод из двух — Сферу царей не трать.',
            'Три мода полезные — можно регалить и остановиться на 3–4 модах.',
            'Кончились дешёвые валюты — стоп; переходить на хаос или божественную в кампании не нужно.'
          ]
        },
        {
          kind: 'danger',
          title: 'Не делай',
          items: [
            '<b>Сфера ваал</b> на единственный меч: может испортить моды, а дальше крафтить нельзя.',
            '<b>Сфера хаоса</b> и <b>Божественная сфера</b> в кампании: дорого, а хаос ещё и бьёт случайно.',
            '<b>Сфера отмены</b> на промежуточной вещи: может снять хороший мод.',
            'Руны «на всякий случай»: из гнезда руна не вынимается, её можно только заменить — старая пропадёт.'
          ]
        }
      ],
      notes: [
        '<b>Почему такой порядок:</b> сначала дешёвые ставки (превращение, усиление), потом дорогие (царей, возвышения). Если база не задалась на дешёвом шаге, ты почти ничего не потерял.'
      ]
    },
    {
      id: 'rings',
      no: '02',
      tabTitle: 'Кольца и перчатки',
      tabSub: 'к 54 ур. · лич, резисты, физ. урон',
      title: 'Кольца и перчатки: похищение жизни и резисты (к 54 ур.)',
      badge: 'Крафт или покупка',
      facts: [
        {
          label: 'Что ищем',
          value: '<b>Огонь-рез</b> в первую очередь, холод и молния, <b>похищение жизни</b>, добавленный физ. урон, жизнь; на перчатках ещё атрибуты под требования.'
        },
        {
          label: 'Базы и уровень предмета',
          value: 'Кольцо с рубином, сапфиром или топазом даёт +20–30% к своему резисту, Радужное кольцо — +7–10% ко всем трём. По гайдам уровень предмета 48+ открывает огонь-рез +26–30%, 54+ — жизнь +120–139 на кольце.'
        }
      ],
      steps: [
        'Подобрать базу: кольцо с готовым сопротивлением (Кольцо с рубином, сапфиром или топазом; Радужное кольцо) или перчатки под билд. Чем выше уровень предмета, тем лучше тиры.',
        '<b>Сфера превращения</b> → нужен полезный мод: огонь / холод / молния-рез, жизнь, добавленный физ. урон или похищение жизни. Нет такого — бери новую базу.',
        '<b>Сфера усиления</b> → нужны два полезных мода. Если второй мусорный — не продолжай.',
        '<b>Сфера царей</b> → редкий предмет с тремя модами.',
        'Или вместо Сферы царей — <b>эссенция</b>: Сущность изоляции / таяния / заземления даёт +21–25% к огню / холоду / молнии, Сущность тела — +80–99 жизни на кольце, Сущность гибели — +8–11% к хаосу. Она тоже делает предмет редким.',
        'Если 3 мода уже полезны и есть лишняя <b>Сфера возвышения</b> — добавь ещё один. Обычно в кампании хватает 1–2 таких сфер на кольцо.',
        'Стоп: моды не сложились — не регаль дальше; возьми новую базу или купи готовое кольцо / перчатки.'
      ],
      callouts: [
        {
          kind: 'buy',
          title: 'Дешевле купить',
          items: [
            'Готовые кольца и перчатки с 2–3 нужными модами часто дешевле, чем сумма валют на несколько попыток.',
            'Перед крафтом проверь цену похожего предмета на рынке. В кампании 2–3 полезных мода — уже хорошая вещь.'
          ]
        },
        {
          kind: 'tip',
          title: 'Эссенции вместо регала',
          items: [
            'Эссенция превращает волшебный предмет в редкий и гарантирует один мод — без лотереи Сферы царей.',
            'Для кольца под резисты это надёжнее: нужный резист точно появится. Смотри только, чтобы первые два мода уже были полезными.'
          ]
        }
      ],
      notes: [
        '<b>Про лич:</b> похищение жизни ищи на кольцах и перчатках; под «Жертву Оро» отдельно нужны «Артефакты ваал» (лич от огня) — см. вкладку «Жертва Оро».'
      ]
    },
    {
      id: 'gear',
      no: '03',
      tabTitle: 'Обувь, броня, шлем',
      tabSub: 'резисты и жизнь · без лишнего крафта',
      title: 'Обувь, броня, шлем: резисты и жизнь',
      badge: 'Лучше купить или найти',
      facts: [
        {
          label: 'Что ищем',
          value: 'Жизнь, огонь / холод / молния-рез; на сапогах обязательно <b>скорость передвижения 30%+</b>; на броне и шлеме — защита под билд.'
        },
        {
          label: 'Цена вопроса',
          value: 'Простые рарки под кампанию по гайдам часто стоят <b>1–2 Сферы возвышения</b> (ориентир до 5). Полный крафт с нуля почти всегда дороже.'
        }
      ],
      steps: [
        'Проверить резисты и жизнь: к концу Акта 3 огонь, холод и молния — 75%; к 54 ур. жизнь — 1500+ (цель билда).',
        'Найти или купить рарки с жизнью и резистами; на сапогах — скорость передвижения 30%+. Не крафть броню с нуля в кампании.',
        'Поставить <b>Деталь доспеха</b> на вещи, которые носишь долго: 1% качества ≈ +1% брони, уклонения или энергетического щита (обычно до 20%).',
        'Вставить руны сопротивлений в доспехи: <b>Руна пустыни</b> (+14% огонь), <b>Руна ледника</b> (+14% холод), <b>Руна шторма</b> (+14% молния). Малая даёт +10%, Большая +18%, Безупречная +22%.',
        'Свободные гнёзда занять <b>Руной тела</b> (+60 жизни на обычной; малая +30, большая +75, безупречная +90) или <b>Руной железа</b> (+16% брони / уклонения / ЭЩ). Нет гнезда — добавь Сферой астромантии.',
        'Если точечно не хватает резиста или жизни на хорошей базе — можно применить Сущность изоляции / таяния / заземления / тела вместо Сферы царей. Но обычно проще заменить одну вещь.'
      ],
      callouts: [
        {
          kind: 'stop',
          title: 'Почему не крафтить броню в кампании',
          items: [
            'Сферы уходят пачками, а нормальная замена падает или стоит дешевле материалов.',
            'Крафт с нуля оставь для оружия и ключевых слотов, когда нет достойной замены.',
            'Резисты важнее «красивых» модов: сначала 75% огонь / холод / молния, потом всё остальное.'
          ]
        },
        {
          kind: 'tip',
          title: 'Руны сопротивлений — это дёшево',
          items: [
            'Три одинаковые руны можно соединить в руну следующего уровня на верстаке перековки.',
            'Не прячь малые руны в сундук: три малые = обычная, обычная сильнее.'
          ]
        }
      ],
      notes: [
        '<b>Качество доспехов</b> усиливает защиту прямо на предмете и ничего не делает с резистами или жизнью от других вещей. Ставь его только на то, что точно носишь хотя бы несколько уровней.'
      ]
    },
    {
      id: 'oro',
      no: '04',
      tabTitle: 'Жертва Оро',
      tabSub: 'покупка, не крафт · 54 ур.',
      title: '«Жертва Оро»: покупается, не крафтится',
      badge: 'Только покупка или дроп',
      facts: [
        {
          label: 'Урон от огня',
          value: '<b>234–268</b> / <b>332–410</b><small>лучше ближе к верху диапазона</small>'
        },
        {
          label: 'Скорость атаки',
          value: '<b>+14–22%</b><small>в подсказке: 1.43–1.53 атак в секунду</small>'
        },
        {
          label: 'Требования',
          value: '<b>54 ур. · 62 Силы · 44 Ловкости</b><small>проверь до свапа</small>'
        },
        {
          label: 'Цена',
          value: '<b>~0,1 Божественной сферы</b><small>ориентир по нашим данным; рынок меняется</small>'
        }
      ],
      steps: [
        'Купить <b>Жертву Оро</b> заранее, к 54 ур.: ориентир цены — около 0,1 Божественной сферы, точную смотри на рынке. Подойдёт любой ролл.',
        'Сверить ролл: урон от огня <b>234–268 / 332–410</b> и скорость атаки <b>+14–22%</b>; лучшие значения — ближе к 332–410 и 22%.',
        'Проверить требования: <b>54 уровень, 62 Силы и 44 Ловкости</b> — добрать вещами или пассивками до свапа.',
        'Подготовить обвес: огонь-рез 75%+ (лучше 80%), жизнь 1500+, похищение жизни (Артефакты ваал + кольца / перчатки с личем), обереги.',
        'Купить или найти обереги: <b>Избранник Нгамаху</b>, серебряный и растапливающий. Они, как и Жертва Оро, не крафтятся.'
      ],
      callouts: [
        {
          kind: 'danger',
          title: 'Не крафтится',
          items: [
            '<b>Жертва Оро</b> — уникальный меч (Сумеречный длинный меч): сферы крафта на неё не работают. Только купить или найти.',
            '<b>Обереги</b> (Избранник Нгамаху и другие) тоже не крафтятся: их покупают или находят.',
            'Не трать на неё валюту крафта и не носи лишние сферы «на удачу» — уник не станет лучше от Сферы царей или возвышения.'
          ]
        },
        {
          kind: 'tip',
          title: 'Что даёт меч',
          items: [
            'Даёт навык «Адский шаг» 13 уровня и всегда поджигает врагов с полным здоровьем.',
            'Удары этим оружием не наносят физический урон — весь урон идёт от огня. Поэтому под него и собирают огонь-рез и лич от огня.'
          ]
        }
      ],
      notes: [
        '<b>Цена ~0,1 Божественной сферы</b> — ориентир из наших материалов, а не гарантия. Перед покупкой сверь актуальные цены на рынке.'
      ]
    }
  ];

  /* ======================= ВАЛЮТА ======================= */
  var CURRENCIES = [
    {
      name: 'Сфера превращения',
      effect: 'Обычный предмет → волшебный с 1 случайным свойством.',
      advice: 'Старт крафта меча, кольца или базы под эссенцию. Не трать на мусорную базу.',
      search: 'orb of transmutation трансмут трансм'
    },
    {
      name: 'Сфера усиления',
      effect: 'Добавляет волшебному предмету ещё 1 свойство (всего до 2).',
      advice: 'Только если первый мод уже хороший; иначе бери новую базу.',
      search: 'orb of augmentation аугмент'
    },
    {
      name: 'Сфера царей',
      effect: 'Волшебный → редкий: сохраняет 2 мода и добавляет 3-й случайный.',
      advice: 'Когда оба мода волшебного нужны билду. В гайдах её зовут «регал».',
      search: 'regal orb регал'
    },
    {
      name: 'Сфера возвышения',
      effect: 'Добавляет редкому предмету 1 случайное свойство (всего до 6).',
      advice: 'На оружие и ключевые слоты, когда 3 мода уже хороши. В кампании — только излишки; в гайдах — «экзальт».',
      search: 'exalted orb экзальт exalt'
    },
    {
      name: 'Сфера алхимии',
      effect: 'Обычный или волшебный предмет → редкий с 4 случайными свойствами.',
      advice: 'Быстрая грубая проба базы, когда не жалко испортить волшебный предмет. Для точного крафта хуже Сферы царей.',
      search: 'orb of alchemy алхимия'
    },
    {
      name: 'Сфера отмены',
      effect: 'Удаляет 1 случайное свойство; редкость предмета не меняет.',
      advice: 'Попытка убрать плохой мод на почти готовой вещи, но может снять хороший. В кампании не нужна.',
      search: 'orb of annulment аннул annul'
    },
    {
      name: 'Сфера хаоса',
      effect: 'Удаляет 1 случайное свойство и добавляет вместо него новое.',
      advice: 'Правка готового редкого предмета, обычно с предзнаменованием. В кампании не трать: легко потерять нужный мод.',
      search: 'chaos orb хаос'
    },
    {
      name: 'Божественная сфера',
      effect: 'Меняет только числа свойств в их диапазонах; набор модов не трогает.',
      advice: 'Когда все моды уже нужные, но цифры низкие. В кампании не трать.',
      search: 'divine orb дивайн божественка'
    },
    {
      name: 'Сфера ваал',
      effect: 'Непредсказуемо меняет предмет и оскверняет его: дальше крафтить нельзя.',
      advice: 'Финальная ставка на том, что не жалко: может добавить гнездо или зачарование, а может испортить моды. Не на единственный меч.',
      search: 'vaal orb ваал осквернение'
    },
    {
      name: 'Точильный камень',
      effect: 'Повышает качество боевого оружия: 1% качества ≈ +1% физ. урона оружия.',
      advice: 'Сразу на новый меч; обычные камни поднимают качество до 20%. Для жезлов и посохов — Резец чародея.',
      search: 'blacksmith whetstone качество оружия заточка'
    },
    {
      name: 'Деталь доспеха',
      effect: 'Повышает качество доспехов: 1% ≈ +1% брони, уклонения или энергетического щита.',
      advice: 'На броню, шлем, перчатки и сапоги, которые носишь долго. Обычно до 20%.',
      search: 'armourer scrap качество брони доспехи'
    },
    {
      name: 'Стекольная масса',
      effect: 'Повышает качество флакона.',
      advice: 'Только на основной флакон; обереги этим не улучшить.',
      search: 'glassblower bauble качество флакона'
    },
    {
      name: 'Сфера астромантии',
      effect: 'Добавляет гнездо для руны или ядра душ на оружие, жезл, посох или доспехи.',
      advice: 'Если на нужной вещи нет гнезда под руну. На осквернённый предмет уже не добавить.',
      search: 'artificer orb гнездо сокет астромантия'
    },
    {
      name: 'Сущность (эссенция)',
      effect: 'Волшебный → редкий с гарантированным свойством; Совершенная — заменяет случайное свойство на редком.',
      advice: 'Когда нужен конкретный резист, жизнь или физ. урон. Дороже Сферы царей, зато без лотереи.',
      search: 'essence эссенция сущность малая большая совершенная'
    },
    {
      name: 'Предзнаменование',
      effect: 'Валюта-переключатель: меняет следующее применение сферы (только префикс или суффикс, +2 свойства и т. п.).',
      advice: 'Для дорогого крафта в эндгейме; новичку в кампании не нужно. Активируй прямо перед нужной сферой: эффект сработает при следующем подходящем применении, не обязательно на нужном предмете.',
      search: 'omen омен предзнаменование'
    },
    {
      name: 'Руна / Ядро душ',
      effect: 'Вставляются в гнёзда: руны дают физ. урон, стихийный урон, резисты или похищение жизни; ядра душ — особые эффекты.',
      advice: 'Руны — сразу: резисты в доспехи, урон в оружие. Ядра — на вещи, что носишь долго. Просто вынуть руну нельзя: только заменить, старая пропадёт.',
      search: 'rune soul core руна ядро душ сокет гнездо'
    }
  ];

  /* ======================= СТИЛИ ======================= */
  var css = [
    '.craft-panel{position:relative;overflow:hidden}',
    '.craft-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent)}',
    '.craft-panel .sec-head{margin-bottom:8px}',
    '.craft-panel .sec-head .meta{white-space:normal}',
    '.craft-lead{margin:0 0 16px;color:var(--ink-dim);font-size:14.5px;line-height:1.55;max-width:82ch}',
    '.craft-lead b{color:var(--ink);font-weight:600}',
    '.craft-sec-head{margin-top:2px}',

    /* tabs */
    '.craft-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 16px}',
    '.craft-tab{position:relative;display:flex;align-items:flex-start;gap:9px;min-width:0;padding:11px 12px 12px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);color:var(--ink-dim);text-align:left;cursor:pointer;font-family:inherit;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.craft-tab:hover{border-color:var(--line-2);color:var(--ink)}',
    '.craft-tab[aria-selected="true"]{border-color:rgba(255,138,61,.55);background:linear-gradient(180deg,rgba(255,138,61,.13),rgba(255,138,61,.025) 70%,#17110e);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(255,138,61,.08)}',
    '.craft-tab[aria-selected="true"]::after{content:"";position:absolute;left:12px;right:12px;bottom:-1px;height:2px;background:var(--ember)}',
    '.craft-tab:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.craft-tab-no{flex:none;font:400 12px/1.6 var(--f-display);color:var(--ember);opacity:.85;letter-spacing:.03em}',
    '.craft-tab-body{display:flex;flex-direction:column;gap:2px;min-width:0}',
    '.craft-tab-body b{font:600 13.5px/1.3 var(--f-body);color:inherit}',
    '.craft-tab-body small{font-size:11.5px;line-height:1.38;color:var(--mute)}',
    '.craft-tab[aria-selected="true"] small{color:var(--ink-dim)}',

    /* plan */
    '.craft-tabpanel{outline:none}',
    '.craft-tabpanel:focus-visible{outline:2px solid var(--ember);outline-offset:4px}',
    '.craft-plan-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px 14px;flex-wrap:wrap;margin:0 0 11px}',
    '.craft-plan-head h3{margin:0;font:400 18px/1.28 var(--f-display);color:var(--ink);letter-spacing:.005em}',
    '.craft-badge{flex:none;font:600 11.5px/1.4 var(--f-body);letter-spacing:.025em;color:var(--brass);border:1px solid var(--line-2);background:#17110d;padding:3px 8px;border-radius:2px;white-space:nowrap}',
    '.craft-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin:0 0 14px}',
    '.craft-fact{padding:9px 12px 10px;border:1px solid var(--line);border-left:2px solid var(--brass);border-radius:2px;background:#16110e;min-width:0}',
    '.craft-fact-label{display:block;font-size:11.5px;line-height:1.35;color:var(--mute);letter-spacing:.02em;margin-bottom:2px}',
    '.craft-fact-val{font-size:13.5px;line-height:1.48;color:var(--ink-dim)}',
    '.craft-fact-val b{color:var(--ink);font-weight:600}',
    '.craft-fact-val small{display:block;margin-top:2px;color:var(--mute);font-size:12px;line-height:1.4}',
    '.craft-kicker{margin:15px 0 6px}',
    '.craft-steps{gap:0;border-top:1px solid var(--line)}',
    '.craft-step{margin:0;padding:9px 8px 9px 4px;border-bottom:1px solid var(--line);border-radius:2px;align-items:flex-start;gap:8px}',
    '.craft-step:hover{background:rgba(255,255,255,.03)}',
    '.craft-step .box{margin-top:2px}',
    '.craft-step-no{flex:none;width:17px;margin-top:1px;text-align:right;font:400 12.5px/1.6 var(--f-display);color:var(--mute);font-variant-numeric:tabular-nums}',
    '.craft-step.done .craft-step-no{color:var(--brass);opacity:.65}',
    '.craft-step .txt{flex:1;min-width:0;font-size:14.5px;line-height:1.5}',
    '.craft-step .txt b{font-weight:600;color:var(--ink)}',
    '.craft-step.done .txt b{color:inherit}',
    '.craft-step .craft-step-no{text-decoration:none}',

    /* callouts & notes */
    '.craft-callouts{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-top:14px}',
    '.craft-callout{padding:11px 13px 12px 14px;border:1px solid var(--line);border-left:3px solid var(--brass);border-radius:2px;background:#16110e;min-width:0}',
    '.craft-callout--danger{border-left-color:var(--blood);background:linear-gradient(180deg,rgba(192,71,58,.09),rgba(192,71,58,.025))}',
    '.craft-callout--tip{border-left-color:var(--ember);background:linear-gradient(180deg,rgba(255,138,61,.08),rgba(255,138,61,.018))}',
    '.craft-callout--buy{border-left-color:var(--ok);background:linear-gradient(180deg,rgba(143,191,106,.075),rgba(143,191,106,.015))}',
    '.craft-callout-title{margin:0 0 6px;font:600 12.5px/1.3 var(--f-body);letter-spacing:.04em;text-transform:uppercase;color:var(--brass);display:flex;align-items:center;gap:7px}',
    '.craft-callout-title::before{content:"";flex:none;width:5px;height:5px;background:currentColor;transform:rotate(45deg)}',
    '.craft-callout--danger .craft-callout-title{color:#e7a38f}',
    '.craft-callout--tip .craft-callout-title{color:#ffbd8f}',
    '.craft-callout--buy .craft-callout-title{color:var(--ok)}',
    '.craft-callout ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}',
    '.craft-callout li{position:relative;padding-left:12px;font-size:13.5px;line-height:1.46;color:var(--ink-dim)}',
    '.craft-callout li::before{content:"";position:absolute;left:1px;top:.64em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.craft-callout li b{color:var(--ink);font-weight:600}',
    '.craft-note{position:relative;margin:12px 0 0;padding:9px 12px 9px 13px;border-left:2px solid var(--line-2);background:rgba(255,255,255,.022);color:var(--ink-dim);font-size:13px;line-height:1.5;border-radius:0 2px 2px 0}',
    '.craft-note b{color:var(--ink);font-weight:600}',

    /* sections */
    '.craft-section{margin-top:24px;padding-top:19px;border-top:1px solid var(--line)}',
    '.craft-section > .sec-head h2{font-size:18px}',
    '.craft-section-lead{margin:0 0 11px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:82ch}',

    /* currency filter & table */
    '.craft-filter-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin:0 0 10px}',
    '.craft-filter{flex:1 1 240px;max-width:420px;min-width:0;padding:9px 12px;background:#120e0b;border:1px solid var(--line-2);border-radius:2px;color:var(--ink);font:500 14px/1.3 var(--f-body);outline:none;caret-color:var(--ember)}',
    '.craft-filter::placeholder{color:var(--mute);opacity:.9}',
    '.craft-filter:focus{border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.16)}',
    '.craft-filter-count{margin-left:auto;font-size:12.5px;color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.craft-table-wrap{border:1px solid var(--line);border-radius:3px;overflow:hidden;background:#15100d}',
    '.craft-table{width:100%;border-collapse:collapse;table-layout:fixed}',
    '.craft-table th{padding:9px 12px;text-align:left;font:600 11.5px/1.35 var(--f-body);letter-spacing:.045em;text-transform:uppercase;color:var(--brass);background:#1a1410;border-bottom:1px solid var(--line-2)}',
    '.craft-table th:nth-child(1){width:24%}',
    '.craft-table th:nth-child(2){width:35%}',
    '.craft-table th:nth-child(3){width:41%}',
    '.craft-table td{padding:10px 12px;vertical-align:top;border-top:1px solid var(--line);font-size:13.5px;line-height:1.48;color:var(--ink-dim)}',
    '.craft-table tbody tr:first-child td{border-top:0}',
    '.craft-table tbody tr:hover td{background:rgba(255,255,255,.022)}',
    '.craft-cur-name{display:block;font:600 14px/1.38 var(--f-body);color:var(--ink);letter-spacing:.005em}',
    '.craft-cur-name::before{content:"";display:inline-block;width:5px;height:5px;margin-right:7px;background:var(--ember);transform:rotate(45deg) translateY(-1px);vertical-align:1px}',
    '.craft-empty{margin:0;padding:12px 13px;border:1px dashed var(--line-2);border-radius:2px;color:var(--mute);font-size:13.5px;line-height:1.45}',
    '.craft-footnotes{margin:12px 0 0;display:flex;flex-direction:column;gap:5px}',
    '.craft-footnotes p{position:relative;margin:0;padding-left:14px;font-size:12.5px;line-height:1.52;color:var(--mute)}',
    '.craft-footnotes p::before{content:"";position:absolute;left:2px;top:.66em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.craft-footnotes b{color:var(--ink-dim);font-weight:600}',

    /* calculator */
    '.craft-calc{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(250px,.85fr);gap:12px;align-items:stretch}',
    '.craft-calc-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-content:start;padding:13px 14px;border:1px solid var(--line);border-radius:3px;background:#15100d}',
    '.craft-field{display:flex;flex-direction:column;gap:5px;min-width:0}',
    '.craft-field label{font-size:12px;line-height:1.3;color:var(--ink-dim);font-weight:500}',
    '.craft-field input{width:100%;padding:9px 10px;border:1px solid var(--line-2);border-radius:2px;background:#100c09;color:var(--ink);font:500 15px/1.3 var(--f-body);font-variant-numeric:tabular-nums;caret-color:var(--ember);appearance:textfield;-moz-appearance:textfield}',
    '.craft-field input::-webkit-outer-spin-button,.craft-field input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.craft-field input::placeholder{color:var(--mute);opacity:.65}',
    '.craft-field input:hover{border-color:#5c4937}',
    '.craft-field input:focus{outline:none;border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.18)}',
    '.craft-calc-msg{grid-column:1/-1;margin:0;font-size:12.5px;line-height:1.45;color:var(--mute)}',
    '.craft-calc-msg:empty{display:none}',
    '.craft-calc-msg.is-warn{color:#e7a38f}',
    '.craft-result{position:relative;display:flex;flex-direction:column;justify-content:center;padding:13px 16px 14px;border:1px solid rgba(255,138,61,.35);border-radius:3px;background:radial-gradient(120% 130% at 100% 0%,rgba(255,138,61,.16),transparent 55%),linear-gradient(180deg,#1c1511,#15100d);min-width:0}',
    '.craft-result-label{margin:0 0 4px;font:600 11.5px/1.3 var(--f-body);letter-spacing:.055em;text-transform:uppercase;color:var(--brass)}',
    '.craft-result-line{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;margin:0}',
    '.craft-result-value{font:400 clamp(34px,4.2vw,46px)/1 var(--f-display);color:var(--ink);font-variant-numeric:tabular-nums;text-shadow:0 0 24px rgba(255,138,61,.28);overflow-wrap:anywhere}',
    '.craft-result-unit{font-size:13.5px;color:var(--ink-dim)}',
    '.craft-result-formula{margin:7px 0 0;font-size:12px;line-height:1.4;color:var(--mute);font-variant-numeric:tabular-nums}',
    '.craft-calc-caption{margin:12px 0 0;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:82ch}',
    '.craft-calc-caption b{color:var(--ink);font-weight:600}',

    /* sources */
    '.craft-sources{margin:20px 0 0;padding-top:12px;border-top:1px solid var(--line);font-size:12px;line-height:1.55;color:var(--mute)}',
    '.craft-sources a{color:var(--ink-dim);text-decoration:underline;text-decoration-color:var(--line-2);text-underline-offset:2px}',
    '.craft-sources a:hover{color:var(--ember)}',
    '.craft-sources a:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',

    /* visually hidden caption */
    '.craft-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}',

    /* responsive */
    '@media (max-width:900px){.craft-panel.slot-panel{padding:18px 16px}.craft-calc{grid-template-columns:1fr}}',
    '@media (max-width:760px){.craft-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}.craft-table-wrap{border:0;background:none;overflow:visible}.craft-table{display:block;table-layout:auto}.craft-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}.craft-table tbody{display:flex;flex-direction:column;gap:8px}.craft-table tr{display:block;padding:10px 12px;border:1px solid var(--line);border-radius:3px;background:#16110e}.craft-table td{display:block;padding:3px 0;border:0;background:none!important}.craft-table td::before{content:attr(data-label);display:block;margin-bottom:1px;font:600 10.5px/1.4 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass);opacity:.85}.craft-table td:first-child{padding-top:0}.craft-table td:first-child::before{display:none}.craft-table td:last-child{padding-bottom:0}}',
    '@media (max-width:600px){.craft-calc-fields{grid-template-columns:1fr}.craft-filter-count{margin-left:0;width:100%}}',
    '@media (max-width:480px){.craft-tabs{grid-template-columns:1fr}.craft-fact{padding:8px 10px 9px}.craft-plan-head h3{font-size:17px}.craft-step{padding:9px 4px 9px 2px}}'
  ].join('\n');

  /* ======================= СОСТОЯНИЕ ======================= */
  function loadState(){
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch (e) { return {}; }
  }
  function saveState(obj){
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  var state = loadState();

  /* ======================= РАЗМЕТКА ======================= */
  function esc(s){
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderFacts(plan){
    return '<div class="craft-facts">' + plan.facts.map(function(f){
      return '<div class="craft-fact"><span class="craft-fact-label">' + esc(f.label) + '</span>' +
        '<div class="craft-fact-val">' + f.value + '</div></div>';
    }).join('') + '</div>';
  }

  function renderSteps(plan){
    return '<h4 class="kicker craft-kicker">Шаги <span class="cnt" data-craft-count="' + plan.id + '">0 / ' + plan.steps.length + '</span></h4>' +
      '<div class="tasks craft-steps">' + plan.steps.map(function(text, i){
        var key = plan.id + '-' + (i + 1);
        return '<label class="task craft-step" for="craft-step-' + key + '">' +
          '<input type="checkbox" id="craft-step-' + key + '" data-craft-step="' + key + '">' +
          '<span class="box" aria-hidden="true"></span>' +
          '<span class="craft-step-no" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span class="txt">' + text + '</span>' +
        '</label>';
      }).join('') + '</div>';
  }

  function renderCallouts(plan){
    if (!plan.callouts || !plan.callouts.length) return '';
    var kindClass = { stop: '', danger: ' craft-callout--danger', tip: ' craft-callout--tip', buy: ' craft-callout--buy' };
    return '<div class="craft-callouts">' + plan.callouts.map(function(c){
      return '<div class="craft-callout' + (kindClass[c.kind] || '') + '">' +
        '<h4 class="craft-callout-title">' + esc(c.title) + '</h4>' +
        '<ul>' + c.items.map(function(it){ return '<li>' + it + '</li>'; }).join('') + '</ul>' +
      '</div>';
    }).join('') + '</div>';
  }

  function renderNotes(plan){
    if (!plan.notes || !plan.notes.length) return '';
    return plan.notes.map(function(n){ return '<p class="craft-note">' + n + '</p>'; }).join('');
  }

  function renderTabs(){
    return '<div class="craft-tabs" role="tablist" aria-label="Планы крафта под билд">' + PLANS.map(function(p, i){
      return '<button type="button" class="craft-tab" role="tab" id="craft-tab-' + p.id + '" aria-controls="craft-panel-' + p.id + '"' +
        ' aria-selected="' + (i === 0 ? 'true' : 'false') + '" tabindex="' + (i === 0 ? '0' : '-1') + '" data-craft-tab="' + p.id + '">' +
        '<span class="craft-tab-no" aria-hidden="true">' + p.no + '</span>' +
        '<span class="craft-tab-body"><b>' + esc(p.tabTitle) + '</b><small>' + esc(p.tabSub) + '</small></span>' +
      '</button>';
    }).join('') + '</div>';
  }

  function renderPanels(){
    return PLANS.map(function(p, i){
      return '<div class="craft-tabpanel" role="tabpanel" id="craft-panel-' + p.id + '" aria-labelledby="craft-tab-' + p.id + '" tabindex="0"' + (i === 0 ? '' : ' hidden') + '>' +
        '<div class="craft-plan-head"><h3>' + esc(p.title) + '</h3><span class="craft-badge">' + esc(p.badge) + '</span></div>' +
        renderFacts(p) + renderSteps(p) + renderCallouts(p) + renderNotes(p) +
      '</div>';
    }).join('');
  }

  function renderCurrencyTable(){
    return CURRENCIES.map(function(c){
      var hay = (c.name + ' ' + c.effect + ' ' + c.advice + ' ' + c.search).toLowerCase();
      return '<tr data-craft-currency data-search="' + esc(hay) + '">' +
        '<td data-label="Валюта"><span class="craft-cur-name">' + esc(c.name) + '</span></td>' +
        '<td data-label="Что делает" class="craft-cur-effect">' + esc(c.effect) + '</td>' +
        '<td data-label="Когда использовать / когда не надо" class="craft-cur-advice">' + esc(c.advice) + '</td>' +
      '</tr>';
    }).join('');
  }

  function panelHtml(){
    return '' +
      '<section class="slot-panel craft-panel" id="' + PANEL_ID + '" aria-labelledby="craft-title">' +
        '<div class="sec-head"><h2 id="craft-title">Помощник в крафте</h2><span class="meta">PoE 2 · 1.0 · кампания</span></div>' +
        '<p class="craft-lead"><b>Крафт в PoE 2 — это ставки валютой на предмет.</b> В кампании трать валюту только на оружие и ключевые слоты под билд; ниже — готовые планы и шпаргалка.</p>' +

        '<div class="sec-head craft-sec-head"><h2>Под билд</h2><span class="meta">4 плана · галочки сохраняются в этом браузере</span></div>' +
        renderTabs() +
        renderPanels() +

        '<section class="craft-section" aria-labelledby="craft-currency-title">' +
          '<div class="sec-head"><h2 id="craft-currency-title">Валюта — что делает</h2><span class="meta">' + CURRENCIES.length + ' позиций · шпаргалка для кампании</span></div>' +
          '<p class="craft-section-lead">Коротко о главном: что делает валюта и когда её брать новичку. Всё, что не про кампанию, помечено прямо в совете.</p>' +
          '<div class="craft-filter-row">' +
            '<input type="search" class="craft-filter" id="craft-currency-filter" placeholder="Поиск: хаос, качество, руна, резист…" aria-label="Поиск по валюте крафта" autocomplete="off" spellcheck="false">' +
            '<span class="craft-filter-count" id="craft-currency-count" aria-live="polite">' + CURRENCIES.length + ' из ' + CURRENCIES.length + '</span>' +
          '</div>' +
          '<div class="craft-table-wrap" id="craft-currency-wrap">' +
            '<table class="craft-table" aria-label="Валюта крафта: что делает и когда использовать">' +
              '<caption class="craft-sr">Валюта крафта PoE 2: что делает и когда использовать</caption>' +
              '<thead><tr><th scope="col">Валюта</th><th scope="col">Что делает</th><th scope="col">Когда использовать / когда не надо</th></tr></thead>' +
              '<tbody id="craft-currency-body">' + renderCurrencyTable() + '</tbody>' +
            '</table>' +
          '</div>' +
          '<p class="craft-empty" id="craft-currency-empty" hidden>Ничего не нашлось. Попробуй «хаос», «руна» или «качество».</p>' +
          '<div class="craft-footnotes">' +
            '<p><b>Где брать расходники:</b> ненужные вещи с качеством и гнёздами разбирай на верстаке для разборки (открывается в Акте 1). Качество даёт соответствующие камни, детали или стекольную массу, гнёзда — осколки астромантии (10 осколков = Сфера астромантии).</p>' +
            '<p><b>Ещё в 1.0:</b> осквернение костями из Бездны (скрытый мод с выбором из трёх вариантов), расплавы для смены типа резиста, перековка трёх одинаковых предметов в один и рекомбинация двух предметов одного класса (перенос модов с шансом). Для кампании это не обязательно.</p>' +
          '</div>' +
        '</section>' +

        '<section class="craft-section" aria-labelledby="craft-calc-title">' +
          '<div class="sec-head"><h2 id="craft-calc-title">Калькулятор оружия</h2><span class="meta">физ. урона в секунду</span></div>' +
          '<div class="craft-calc">' +
            '<div class="craft-calc-fields">' +
              '<div class="craft-field"><label for="craft-min">Мин. урон</label><input type="number" id="craft-min" inputmode="decimal" min="0" step="0.01" placeholder="46" autocomplete="off"></div>' +
              '<div class="craft-field"><label for="craft-max">Макс. урон</label><input type="number" id="craft-max" inputmode="decimal" min="0" step="0.01" placeholder="96" autocomplete="off"></div>' +
              '<div class="craft-field"><label for="craft-aps">Атак в секунду</label><input type="number" id="craft-aps" inputmode="decimal" min="0" step="0.01" placeholder="1.2" autocomplete="off"></div>' +
              '<p class="craft-calc-msg" id="craft-calc-msg" aria-live="polite">Введи три числа — результат появится сразу.</p>' +
            '</div>' +
            '<div class="craft-result" aria-live="polite">' +
              '<span class="craft-result-label">Физ. урон в секунду</span>' +
              '<p class="craft-result-line"><output class="craft-result-value" id="craft-dps-value" for="craft-min craft-max craft-aps">—</output><span class="craft-result-unit">урона в секунду</span></p>' +
              '<p class="craft-result-formula">(мин. урон + макс. урон) ÷ 2 × атак в секунду</p>' +
            '</div>' +
          '</div>' +
          '<p class="craft-calc-caption">Цифры бери из подсказки предмета: <b>«Физический урон»</b> и <b>«Атак в секунду»</b>. Сравнивай урон в секунду новой базы со старым мечом.</p>' +
          '<p class="craft-note"><b>Ориентир базы:</b> белый Эспадон (45 ур.) — 46–96 урона и 1.2 атак в секунду, это 85.2 физ. урона в секунду без модов (PoE2DB).</p>' +
        '</section>' +

        '<p class="craft-sources">Сверено с <a href="https://poe2db.tw/ru/Crafting" target="_blank" rel="noopener">PoE2DB</a>, <a href="https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2" target="_blank" rel="noopener">Maxroll</a> и <a href="https://raiddex.com/en/path-of-exile-2/guides/crafting-basics" target="_blank" rel="noopener">RaidDex</a> (1.0, декабрь 2026). Названия валют и предметов — по русской базе PoE2DB.</p>' +
      '</section>';
  }

  /* ======================= ИНИЦИАЛИЗАЦИЯ ======================= */
  function init(){
    var host = document.getElementById('slot-footer');
    if (!host || document.getElementById(PANEL_ID)) return;

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = css;
    document.head.appendChild(style);

    var holder = document.createElement('div');
    holder.innerHTML = panelHtml();
    var panel = holder.firstElementChild;
    host.appendChild(panel);

    var tabs = Array.prototype.slice.call(panel.querySelectorAll('[role="tab"]'));
    var tabpanels = Array.prototype.slice.call(panel.querySelectorAll('[role="tabpanel"]'));
    var stepInputs = Array.prototype.slice.call(panel.querySelectorAll('input[data-craft-step]'));

    /* ----- вкладки ----- */
    function selectTab(index, moveFocus){
      index = (index + tabs.length) % tabs.length;
      tabs.forEach(function(tab, i){
        var on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        if (tabpanels[i]) tabpanels[i].hidden = !on;
      });
      if (moveFocus && tabs[index]) tabs[index].focus();
    }
    tabs.forEach(function(tab, i){
      tab.addEventListener('click', function(){ selectTab(i, false); });
      tab.addEventListener('keydown', function(e){
        var k = e.key;
        if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); selectTab(i + 1, true); }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); selectTab(i - 1, true); }
        else if (k === 'Home') { e.preventDefault(); selectTab(0, true); }
        else if (k === 'End') { e.preventDefault(); selectTab(tabs.length - 1, true); }
      });
    });

    /* ----- галочки ----- */
    function updateCounts(){
      PLANS.forEach(function(p){
        var total = p.steps.length, done = 0;
        stepInputs.forEach(function(cb){
          var key = cb.getAttribute('data-craft-step') || '';
          if (key.indexOf(p.id + '-') === 0 && cb.checked) done++;
        });
        var el = panel.querySelector('[data-craft-count="' + p.id + '"]');
        if (el) el.textContent = done + ' / ' + total;
      });
    }

    function syncSteps(){
      stepInputs.forEach(function(cb){
        var key = cb.getAttribute('data-craft-step');
        var on = !!state[key];
        cb.checked = on;
        var label = cb.closest ? cb.closest('.task') : null;
        if (label) label.classList.toggle('done', on);
      });
      updateCounts();
    }

    panel.addEventListener('change', function(e){
      var cb = e.target;
      if (!cb || !cb.getAttribute || !cb.getAttribute('data-craft-step')) return;
      var key = cb.getAttribute('data-craft-step');
      if (cb.checked) state[key] = true; else delete state[key];
      saveState(state);
      var label = cb.closest ? cb.closest('.task') : null;
      if (label) label.classList.toggle('done', cb.checked);
      updateCounts();
    });

    /* ----- поиск по валюте ----- */
    var filterEl = panel.querySelector('#craft-currency-filter');
    var countEl = panel.querySelector('#craft-currency-count');
    var emptyEl = panel.querySelector('#craft-currency-empty');
    var wrapEl = panel.querySelector('#craft-currency-wrap');
    var rows = Array.prototype.slice.call(panel.querySelectorAll('tr[data-craft-currency]'));

    function norm(s){ return String(s || '').toLowerCase().replace(/ё/g, 'е'); }

    function applyFilter(){
      var q = norm(filterEl.value).trim();
      var tokens = q ? q.split(/\s+/) : [];
      var shown = 0;
      rows.forEach(function(row){
        var hay = norm(row.getAttribute('data-search'));
        var ok = tokens.every(function(t){ return hay.indexOf(t) !== -1; });
        row.hidden = !ok;
        if (ok) shown++;
      });
      countEl.textContent = shown + ' из ' + rows.length;
      if (emptyEl) emptyEl.hidden = shown !== 0;
      if (wrapEl) wrapEl.hidden = shown === 0;
    }
    filterEl.addEventListener('input', applyFilter);
    filterEl.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && filterEl.value) {
        filterEl.value = '';
        applyFilter();
      }
    });

    /* ----- калькулятор ----- */
    var minEl = panel.querySelector('#craft-min');
    var maxEl = panel.querySelector('#craft-max');
    var apsEl = panel.querySelector('#craft-aps');
    var outEl = panel.querySelector('#craft-dps-value');
    var msgEl = panel.querySelector('#craft-calc-msg');

    function parseNum(v){
      v = String(v == null ? '' : v).trim().replace(',', '.');
      if (!v) return NaN;
      var n = Number(v);
      return isFinite(n) && n >= 0 ? n : NaN;
    }
    function setMsg(text, warn){
      msgEl.textContent = text || '';
      msgEl.classList.toggle('is-warn', !!warn);
    }
    function recalc(){
      var mn = parseNum(minEl.value), mx = parseNum(maxEl.value), aps = parseNum(apsEl.value);
      if (isNaN(mn) || isNaN(mx) || isNaN(aps)) {
        outEl.textContent = '—';
        setMsg('Введи три числа — результат появится сразу.', false);
        return;
      }
      if (aps === 0) {
        outEl.textContent = '—';
        setMsg('Скорость атаки должна быть больше нуля.', true);
        return;
      }
      if (mn > mx) {
        outEl.textContent = '—';
        setMsg('Мин. урон больше макс. — проверь цифры.', true);
        return;
      }
      var dps = ((mn + mx) / 2) * aps;
      outEl.textContent = dps.toFixed(1);
      setMsg('', false);
    }
    [minEl, maxEl, apsEl].forEach(function(el){
      el.addEventListener('input', recalc);
      el.addEventListener('change', recalc);
    });

    /* ----- старт ----- */
    syncSteps();
    applyFilter();
    recalc();
    selectTab(0, false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
