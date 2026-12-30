/* features/trainer.js — панель «Тренер: мини-уроки» для трекера «Дуэлянт — журнал прокачки».
 *
 * 10 коротких уроков для новичка по нашему билду (PoE 2, 1.0, русский клиент):
 * текст → вопрос «Проверь себя» → действие «Сделай в игре» с галочкой.
 * Урок пройден, когда дан верный ответ И отмечено «Сделал(а)».
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel; стили встроены, префикс trn-.
 * Использует window.BuildApp (v2): getData() для id билда и on('build') для смены билда.
 * Хранение: localStorage «poe2-trainer-v1» =
 *   { "<buildId>": { lessons: { "<id>": { done, answered, chosen, action } } } }
 * Сетевых запросов нет. Подключается после app.js.
 *
 * Факты сверены с features/tips.js, features/glossary.js и builds/duelist-oro.js
 * (штрафы резистов 16/33/45/54/60/65 → −10…−60, кап 75%; дух 100 = 30+30+40;
 *  очки восхождения 1–8; очки наборов оружия до 24; ротации и поддержки билда).
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'trn-panel';
  var STYLE_ID = 'trn-styles';
  var KEY = 'poe2-trainer-v1';
  var DEFAULT_BUILD = 'default';

  if (doc.getElementById(PANEL_ID)) return; // защита от двойной загрузки

  /* ======================= УРОКИ ======================= */
  var LESSONS = [
    {
      id: 'stance',
      title: 'Стойка: зачем Окровавленный клинок',
      text: [
        '«Окровавленный клинок» — не удар, а подготовка: держишь его, и Дуэлянт входит в стойку «Оружие наизготовку». Сам по себе он почти не бьёт.',
        'В стойке «Заряженный разрез» превращается во вращающийся удар с электрическими снарядами — сильнее и по площади. На 1–21 уровне весь бой — цикл: <b>«Окровавленный клинок» → «Заряженный разрез»</b>, пока стойка не кончится.',
        'Крики, например «Устрашение», стойку не тратят: перед боссом можно сначала крикнуть, а потом войти в стойку. А вот остальные удары стойку расходуют.',
        'Позже, когда появится «Вихрь» (22–23 ур.), стойку берут перед толпой или боссом, чтобы «Вихрь» бил сильнее. Но основной кнопкой всё равно остаётся сам «Вихрь».'
      ],
      quiz: {
        q: 'Ты вошёл в стойку «Окровавленным клинком». Что делать дальше?',
        options: [
          'Снова жать «Окровавленный клинок», пока не кончится мана',
          'Бить «Заряженным разрезом» — в стойке он сильнее и бьёт по площади',
          'Сначала крикнуть «Устрашение» — крик снимает стойку'
        ],
        correct: 1,
        ok: 'В стойке «Заряженный разрез» превращается во вращающийся удар с молниями — на нём и держится урон ранних уровней.',
        no: 'Стойка нужна для следующего удара: сразу бей «Заряженным разрезом», а крики стойку не тратят.'
      },
      action: 'В игре войди в стойку «Окровавленным клинком» и сразу ударь «Заряженным разрезом» по пачке врагов.'
    },
    {
      id: 'resists',
      title: 'Резисты и штрафы по уровням',
      text: [
        'Игра сама режет огонь, холод и молнию по мере роста уровня: с 16 ур. — −10%, с 33 — −20%, с 45 — −30%, с 54 — −40%, с 60 — −50%, с 65 — −60%. Хаоса штраф не касается.',
        'Кап сопротивлений — 75%. После каждого скачка добивай стихии шмотом, рунами и узлами обратно до 75%, иначе штраф просто съест запас.',
        'В листе персонажа в игре видны уже итоговые резисты — вместе со штрафом. А в поле «Мои статы» этого трекера вводи сырые значения с предметов, без вычета штрафа.',
        '«Жертва Оро» жжёт тебя огнём, поэтому к 54 уровню держи огонь-рез 75%+, а лучше 80%+.'
      ],
      quiz: {
        q: 'В листе персонажа на 54 уровне огонь-рез 35%. Сколько не хватает до капа 75%?',
        options: ['10%', '35%', '40%'],
        correct: 2,
        ok: '75 − 35 = 40%: в листе персонажа резисты уже итоговые, так что добираешь просто разницу до капа.',
        no: 'В листе персонажа резисты итоговые: до капа 75% не хватает 40%, а не 10 или 35.'
      },
      action: 'Открой в игре лист персонажа и проверь огонь, холод и молнию: добей те, что ниже 75%.'
    },
    {
      id: 'leech',
      title: 'Лич (похищение жизни)',
      text: [
        'Лич — это возврат здоровья за нанесённый урон: часть урона возвращается тебе жизнью. В нашем билде он работает от огня благодаря «Артефактам ваал» — это выбор в «Традициях боя».',
        'Зачем он «Жертве Оро»: каждый «Адский шаг» жжёт тебя огнём — 400 урона за каждый заряд «Жертвенного пламени» (всего до 3). Огонь по врагам возвращает здоровье, и самоподжог перестаёт быть смертельным.',
        'Где брать: сначала «Артефакты ваал» в восхождении, потом кольца и перчатки с похищением жизни. Без надёжного лича «Магия крови» и «Адский шаг» будут жечь тебя без возврата.'
      ],
      quiz: {
        q: 'Почему для «Жертвы Оро» так важен лич от огня?',
        options: [
          'Потому что «Адский шаг» жжёт тебя огнём, а лич возвращает здоровье за огненный урон',
          'Потому что лич увеличивает урон по боссам',
          'Потому что без лича не получится взять «Артефакты ваал»'
        ],
        correct: 0,
        ok: 'Самоподжог от «Адского шага» окупается, только если огненный урон по врагам лечит тебя.',
        no: 'Лич не добавляет урона и не открывает восхождение: он лечит тебя за огненный урон — этим и гасится самоподжог «Адского шага».'
      },
      action: 'Посмотри в дереве восхождения, где берутся «Артефакты ваал» (ветка «Традиции боя»), и проверь на кольцах и перчатках строку про похищение жизни.'
    },
    {
      id: 'spirit',
      title: 'Дух и ауры',
      text: [
        'Дух — отдельный ресурс, за который включаются постоянные навыки: ауры и усиления вроде «Вестника пепла». Пока навык включён, дух занят — на удары он не тратится.',
        'За кампанию дают ровно 100 духа: Фрейторн (Акт 1) — +30, Игнагдук (Акт 3) — +30, Ориат (Акт 5) — +40.',
        'В билде дух уходит на «Вестник пепла» (30), «Берсерка» (30) и «Знамя войны». «Вестник пепла» чистит пачки, «Знамя войны» сильнее по одной цели, «Берсерк» усиливает свирепость.',
        'Если духа не хватает — сними лишнее усиление и оставь то, что реально добавляет урон.'
      ],
      quiz: {
        q: 'Сколько всего духа дают три источника за кампанию?',
        options: ['60', '90', '100'],
        correct: 2,
        ok: '30 + 30 + 40 = 100 духа: Фрейторн, Игнагдук и Ориат вместе.',
        no: 'Сложи: Фрейторн +30, Игнагдук +30, Ориат +40 — выходит 100 духа.'
      },
      action: 'Открой в игре панель навыков и посмотри, какие усиления включены и сколько духа они занимают; выключи лишнее, если духа не хватает.'
    },
    {
      id: 'flasks',
      title: 'Фляги и обереги',
      text: [
        'В билде две фляги — жизни и маны. Пей заранее, а не на последнем проценте: жизнь из фляги восстанавливается не мгновенно. Качество фляги поднимают Стекольной массой.',
        'Обереги вставляются в слоты пояса: чем больше слотов, тем больше оберегов доступно в бою.',
        'Оберег — расходник с зарядом: он срабатывает сам, тратит заряд и перезаряжается у колодца и на контрольных точках. Тающий спасает от заморозки, Серебряный — от замедления, Каменный — от оглушения.',
        '«Избранник Нгамаху» — рубиновый оберег нашего билда: когда по тебе попадают огнём, он даёт свирепость. «Адский шаг» жжёт тебя огнём, так что оберег срабатывает от твоего же удара.'
      ],
      quiz: {
        q: 'Какой оберег поставить от заморозки?',
        options: ['Тающий', 'Серебряный', 'Каменный'],
        correct: 0,
        ok: 'Тающий оберег снимает заморозку; Серебряный — от замедления, Каменный — от оглушения.',
        no: 'Серебряный оберегает от замедления, Каменный — от оглушения, а от заморозки нужен Тающий.'
      },
      action: 'Загляни в пояс в игре: проверь, что фляги твоего уровня, а в слотах пояса стоят нужные обереги.'
    },
    {
      id: 'item',
      title: 'Как читать предмет',
      text: [
        'Оружие. Главная цифра — физический урон в секунду: <b>(мин. + макс.) / 2 × скорость атаки</b>. Ещё смотри «% физического урона», добавленный физический урон и скорость атаки.',
        'Пример: меч 10–16 при 1.5 атаки в секунду даёт (10 + 16) / 2 × 1.5 = 19.5 урона в секунду. Меч 14–22 при 1.4 — уже 25.2, он сильнее, хотя и «медленнее».',
        'Броня: сначала жизнь и резисты, потом броня или уклонение. Обувь: скорость передвижения (25–30% ощущаются сразу), жизнь, резисты.',
        'Не смотри на моды, бесполезные для билда. Например, добавленный огонь или холод на мече под «Заряженный разрез» с «Властью молний» не поможет — этот урон пропадёт впустую.'
      ],
      quiz: {
        q: 'Меч 1: 10–16 урона, 1.5 атаки в секунду. Меч 2: 14–22 урона, 1.4 атаки в секунду. Какой сильнее?',
        options: ['Меч 1', 'Меч 2', 'Они одинаковые'],
        correct: 1,
        ok: 'Меч 1: (10 + 16) / 2 × 1.5 = 19.5, меч 2: (14 + 22) / 2 × 1.4 = 25.2 урона в секунду — бери меч 2.',
        no: 'Посчитай по формуле: меч 1 даёт 19.5 урона в секунду, меч 2 — 25.2. Значит, меч 2 сильнее.'
      },
      action: 'Сравни свой меч в игре с любым выпавшим: посчитай урон в секунду по формуле (мин. + макс.) / 2 × скорость атаки.'
    },
    {
      id: 'supports',
      title: 'Поддержки и связки',
      text: [
        'Камень поддержки вставляется в сокет навыка и меняет его работу: добавляет урон, скорость, площадь. Связка — это сам навык вместе со своими поддержками.',
        'Примеры из билда: «Вихрь» + «Разрастание», «Свирепость», «Быстрые атаки»; «Заряженный разрез» + «Быстрые атаки», «Власть молний»; «Проводящий клинок» + «Быстрые атаки», «Свирепость».',
        '«Жестокость» на «Вихрь» не ставь: она режет стихийный урон вдвое. А с «Властью молний» не бери на меч добавленный огонь или холод — этот урон пропадёт.'
      ],
      quiz: {
        q: 'Почему не стоит ставить «Жестокость» в «Вихрь»?',
        options: [
          'Она режет стихийный урон вдвое',
          'Она резервирует весь дух',
          'Она работает только с двуручным мечом'
        ],
        correct: 0,
        ok: '«Жестокость» режет стихийный урон вдвое, поэтому на «Вихрь» её не берут.',
        no: '«Жестокость» не про дух и не про оружие: она режет стихийный урон вдвое, поэтому на «Вихрь» её не ставят.'
      },
      action: 'Открой в игре окно навыка «Вихрь» и проверь поддержки: «Разрастание», «Свирепость», «Быстрые атаки» на месте, «Жестокости» нет.'
    },
    {
      id: 'ascendancy',
      title: 'Восхождение: как работают очки',
      text: [
        'Очки восхождения дают только за испытания — по 2 очка за каждое, всего 8. Первые 2 — Бариа Балабалы, 1 этаж (Акт 2). 3–4 — Испытания Хаоса (Акт 3) или Бария на 2 этажа. 5–6 — Бария 60+ на 3 этажа или Ультиматум 65+ (10 раундов). 7–8 — Бария 75+ на 4 этажа.',
        'У «Мастера оружия» ветки расходятся от старта, и в каждую нужен свой проходной узел. Manifold Master стоит 2 очка (мелкий узел + сам узел) и открывает третий набор оружия.',
        'Formative Years — тоже 2 очка (левый проходной + узел): из трёх приёмов берём «Песок дюн». Дальше по плану: «Традиции боя» → «Артефакты ваал», а с 60+ Defensive Styles → «Изобилие».',
        'Сброс пассивок восхождения стоит золота, поэтому ошибиться не страшно. Но уровнями очки восхождения не дают — только испытания.'
      ],
      quiz: {
        q: 'Сколько очков восхождения нужно, чтобы взять Manifold Master?',
        options: ['1', '2', '4'],
        correct: 1,
        ok: 'Сначала проходной мелкий узел (1 очко), затем сам Manifold Master (2-е очко) — итого 2.',
        no: 'Manifold Master не берётся в один клик: мелкий узел перед ним плюс сам узел — это 2 очка.'
      },
      action: 'Открой в игре экран восхождения и посмотри, сколько очков у тебя есть и в какую ветку ты идёшь — к Manifold Master или Formative Years.'
    },
    {
      id: 'weapon-sets',
      title: 'Наборы оружия и очки наборов',
      text: [
        'В билде три набора оружия. 1-й — мечи под «Вихрь». 2-й — двуруч под «Разрубатель миров» и «Жертву Оро». 3-й — молот с «Наскоком», он открывается после Manifold Master.',
        'Навыки сами берут нужный набор: жмёшь «Вихрь» — в руках меч из 1-го набора, жмёшь «Адский шаг» — «Жертва Оро» из 2-го. Переключение набора вручную ищи в управлении или на панели навыков.',
        'Очки наборов оружия — отдельные: их дают квесты кампании (до 24, по 2 за награду), и в счётчик обычных пассивок они не входят.',
        'Трать их по назначению: 1-й набор — урон мечом под «Вихрь», 2-й — двуруч под «Разрубатель миров» и «Жертву Оро», 3-й — под «Наскок».'
      ],
      quiz: {
        q: 'Чем очки наборов оружия отличаются от обычных пассивок?',
        options: [
          'Они отдельные: даются за квесты кампании и тратятся в своём наборе',
          'Это те же очки, просто их можно потратить дважды',
          'Они даются за каждый новый уровень персонажа'
        ],
        correct: 0,
        ok: 'Очки наборов приходят за квесты кампании (до 24) и не входят в обычные очки пассивок.',
        no: 'Очки наборов оружия отдельные: их дают квесты (до 24), а не уровни, и тратятся они только на свой набор.'
      },
      action: 'Открой в игре панель навыков и проверь привязку: «Вихрь» — в 1-м наборе, «Жертва Оро» и «Разрубатель миров» — во 2-м.'
    },
    {
      id: 'infernal',
      title: 'Адский шаг и огонь-рез',
      text: [
        '«Адский шаг» — удар-телепорт: прыгаешь к врагам и сразу бьёшь. Каждое использование даёт заряд «Жертвенного пламени» (до 3), и за каждый заряд ты получаешь 400 урона огнём.',
        'Поэтому фундамент билда — огонь-рез 75%+, лучше 80%+, и лич: огонь по врагам возвращает тебе здоровье.',
        'Когда жать: пачки — «Клич преисподней» → «Адский шаг»; босс — «Проводящий клинок» → «Клич преисподней» → «Отдающиеся удары» → «Адский шаг». На 3 зарядах «Жертва Оро» даёт заряд ярости.',
        'Стало больно — не крути урон, а проверь огонь-рез и лич. И не забудь «Избранник Нгамаху»: он даёт свирепость от твоего же огня.'
      ],
      quiz: {
        q: 'Что проверить первым делом, если после «Адского шага» стало больно?',
        options: ['Огонь-рез и лич', 'Скорость атаки на мече', 'Запас маны'],
        correct: 0,
        ok: '«Адский шаг» жжёт тебя твоим же огнём — спасают огонь-рез 75–80%+ и лич.',
        no: 'Дело не в мане и не в скорости атаки: «Адский шаг» жжёт тебя огнём, поэтому сначала проверяют огонь-рез и лич.'
      },
      action: 'На 54+ уровне в игре проверь огонь-рез (75%+, лучше 80%+) и лич, затем попробуй связку «Клич преисподней» → «Адский шаг» на пачке врагов.'
    }
  ];

  var TOTAL = LESSONS.length;
  var byId = {};
  LESSONS.forEach(function (L) { byId[L.id] = L; });

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.trn-panel .sec-head{margin-bottom:8px}',
    '.trn-panel .trn-lead{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:80ch}',

    /* внешний details */
    '.trn-panel .trn-details > summary{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;padding:11px 13px;border:1px solid var(--line-2);border-radius:3px;background:#15100d;cursor:pointer;list-style:none;outline:none;transition:border-color .15s ease,background-color .15s ease}',
    '.trn-panel .trn-details > summary::-webkit-details-marker{display:none}',
    '.trn-panel .trn-details > summary::marker{content:""}',
    '.trn-panel .trn-details > summary:hover{border-color:var(--ember);background:#1a130e}',
    '.trn-panel .trn-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.trn-panel .trn-sum-txt{order:1;flex:1 1 180px;min-width:0;font:400 15px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.trn-panel .trn-details[open] .trn-sum-txt{color:#f0c987}',
    '.trn-panel .trn-chip{order:2;flex:none;display:inline-flex;align-items:center;padding:1px 8px;border:1px solid var(--line-2);border-radius:2px;background:#1d1611;color:var(--brass);font:500 12px/1.5 var(--f-body);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.trn-panel .trn-chip.is-full{border-color:#5f8a45;color:var(--ok);background:rgba(143,191,106,.08)}',
    '.trn-panel .trn-details > summary::after{content:"";order:3;flex:none;width:8px;height:8px;margin-left:2px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.trn-panel .trn-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.trn-panel .trn-details > summary:hover::after{border-color:var(--ember)}',
    '.trn-panel .trn-bar{order:4;flex:1 1 100%;display:block;height:6px;background:#241c16;overflow:hidden;border-radius:1px}',
    '.trn-panel .trn-bar > i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--ember-deep),var(--ember));transition:width .25s ease}',
    '.trn-panel .trn-bar.is-full > i{background:linear-gradient(90deg,#5f8a45,var(--ok))}',

    /* список уроков */
    '.trn-panel .trn-list{margin-top:10px}',
    '.trn-panel .trn-lesson{border-top:1px solid var(--line)}',
    '.trn-panel .trn-lesson:last-child{border-bottom:1px solid var(--line)}',
    '.trn-panel .trn-lesson > summary{position:relative;display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 8px;padding:10px 34px 10px 4px;cursor:pointer;list-style:none;outline:none;border-radius:2px}',
    '.trn-panel .trn-lesson > summary::-webkit-details-marker{display:none}',
    '.trn-panel .trn-lesson > summary::marker{content:""}',
    '.trn-panel .trn-lesson > summary:hover{background:rgba(255,255,255,.028)}',
    '.trn-panel .trn-lesson > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.trn-panel .trn-num{flex:none;min-width:22px;font:400 12.5px/1.6 var(--f-display);color:var(--mute);font-variant-numeric:tabular-nums}',
    '.trn-panel .trn-mark{flex:none;width:16px;text-align:center;font:600 13px/1.45 var(--f-body);color:var(--mute)}',
    '.trn-panel .trn-l-title{flex:1 1 180px;min-width:0;font:400 15px/1.35 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.trn-panel .trn-l-prog{flex:none;font:600 11px/1.65 var(--f-body);letter-spacing:.04em;text-transform:uppercase;color:var(--ember);white-space:nowrap}',
    '.trn-panel .trn-l-prog:empty{display:none}',
    '.trn-panel .trn-lesson > summary:hover .trn-l-title{color:#f0c987}',
    '.trn-panel .trn-lesson[open] .trn-l-title{color:#f0c987}',
    '.trn-panel .trn-lesson.is-done .trn-mark{color:var(--ok)}',
    '.trn-panel .trn-lesson.is-done .trn-num{color:var(--ok)}',
    '.trn-panel .trn-lesson.is-done .trn-l-title{color:var(--ink-dim)}',
    '.trn-panel .trn-lesson[open].is-done .trn-l-title{color:#f0c987}',
    '.trn-panel .trn-lesson > summary::after{content:"";position:absolute;right:12px;top:50%;width:7px;height:7px;margin-top:-5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg);transition:transform .18s ease,border-color .15s ease}',
    '.trn-panel .trn-lesson > summary:hover::after{border-color:var(--ember)}',
    '.trn-panel .trn-lesson[open] > summary::after{transform:rotate(-135deg);margin-top:-1px;border-color:var(--ember)}',

    /* тело урока */
    '.trn-panel .trn-body{padding:2px 4px 16px 34px}',
    '.trn-panel .trn-text{display:flex;flex-direction:column;gap:8px;max-width:82ch}',
    '.trn-panel .trn-text p{margin:0;color:var(--ink-dim);font-size:14.5px;line-height:1.55}',
    '.trn-panel .trn-text b{color:var(--ink);font-weight:600}',
    '.trn-panel .trn-block{margin-top:14px;padding:11px 13px 12px;border:1px solid var(--line);border-left:3px solid var(--line-2);border-radius:3px;background:#15100d;max-width:82ch}',
    '.trn-panel .trn-quiz{border-left-color:var(--ember)}',
    '.trn-panel .trn-do{border-left-color:var(--brass)}',
    '.trn-panel .trn-block > .kicker{margin:0 0 7px}',

    /* вопрос и варианты */
    '.trn-panel .trn-q{margin:0 0 8px;color:var(--ink);font-size:14.5px;line-height:1.5;font-weight:500}',
    '.trn-panel .trn-opts{display:flex;flex-direction:column;gap:6px}',
    '.trn-panel .trn-opt{display:flex;align-items:flex-start;gap:9px;width:100%;margin:0;padding:8px 11px;border:1px solid var(--line-2);border-radius:2px;background:#1a130f;color:var(--ink);font:500 14px/1.4 var(--f-body);text-align:left;cursor:pointer;outline:none;transition:border-color .15s ease,background-color .15s ease,color .15s ease}',
    '.trn-panel .trn-opt::before{content:"";flex:none;width:6px;height:6px;margin-top:.45em;background:var(--line-2);transform:rotate(45deg);transition:background-color .15s ease}',
    '.trn-panel .trn-opt:hover{border-color:var(--ember);background:#1f1611}',
    '.trn-panel .trn-opt:hover::before{background:var(--ember)}',
    '.trn-panel .trn-opt:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.trn-panel .trn-opt.is-wrong{border-color:var(--blood);background:rgba(192,71,58,.13);color:#f3c1b6}',
    '.trn-panel .trn-opt.is-wrong::before{background:var(--blood);border-radius:50%;transform:none}',
    '.trn-panel .trn-opt.is-correct{border-color:#5f8a45;background:rgba(143,191,106,.1);color:var(--ink)}',
    '.trn-panel .trn-opt.is-correct::before{background:var(--ok);border-radius:50%;transform:none}',
    '.trn-panel .trn-fb{margin:8px 0 0;font-size:13.5px;line-height:1.45}',
    '.trn-panel .trn-fb[hidden]{display:none}',
    '.trn-panel .trn-fb.is-ok{color:var(--ok)}',
    '.trn-panel .trn-fb.is-no{color:#f0b3a5}',
    '.trn-panel .trn-fb b{color:inherit;font-weight:600}',

    /* «сделай в игре» */
    '.trn-panel .trn-action{margin:0 0 8px;color:var(--ink-dim);font-size:14.5px;line-height:1.5}',
    '.trn-panel .trn-check{position:relative;display:inline-flex;align-items:flex-start;gap:9px;margin:0 0 0 -8px;padding:5px 8px;border-radius:3px;cursor:pointer;color:var(--ink);font-size:14.5px;line-height:1.42;-webkit-user-select:none;user-select:none}',
    '.trn-panel .trn-check:hover{background:rgba(255,255,255,.028)}',
    '.trn-panel .trn-check input{position:absolute;opacity:0;width:1px;height:1px;margin:0}',
    '.trn-panel .trn-box{flex:none;width:17px;height:17px;margin-top:1px;border:1.5px solid #5b4a39;background:#110d0a;position:relative}',
    '.trn-panel .trn-check input:checked + .trn-box{background:var(--ember);border-color:var(--ember)}',
    '.trn-panel .trn-check input:checked + .trn-box::after{content:"";position:absolute;left:4px;top:0;width:6px;height:11px;border:solid #14100d;border-width:0 2.5px 2.5px 0;transform:rotate(40deg)}',
    '.trn-panel .trn-check input:focus-visible + .trn-box{outline:2px solid var(--ember);outline-offset:2px}',
    '.trn-panel .trn-check.is-on .trn-check-txt{color:var(--ink-dim)}',

    '.trn-panel .trn-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',

    '@media (max-width:900px){.trn-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:560px){',
    '  .trn-panel .trn-body{padding-left:4px}',
    '  .trn-panel .trn-block{padding:10px 10px 11px}',
    '  .trn-panel .trn-opt{padding:8px 10px;font-size:13.5px}',
    '  .trn-panel .trn-details > summary{padding:10px 11px}',
    '  .trn-panel .trn-l-title{font-size:14.5px}',
    '}'
  ].join('\n');

  /* ======================= ХРАНИЛИЩЕ ======================= */
  function isPlainObj(o) {
    return !!o && typeof o === 'object' && !Array.isArray(o);
  }

  function loadStore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return {};
      var o = JSON.parse(raw);
      return isPlainObj(o) ? o : {};
    } catch (e) {
      return {};
    }
  }

  var store = loadStore();

  function saveStore() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }

  function buildId() {
    try {
      var B = window.BuildApp;
      if (B && typeof B.getData === 'function') {
        var d = B.getData();
        if (d && typeof d.id === 'string' && d.id) return d.id;
      }
    } catch (e) {}
    return DEFAULT_BUILD;
  }

  function rawBucket() {
    var b = store[buildId()];
    if (!isPlainObj(b)) return null;
    var ls = b.lessons;
    return isPlainObj(ls) ? ls : null;
  }

  function ensureBucket() {
    var bid = buildId();
    var b = store[bid];
    if (!isPlainObj(b)) { b = {}; store[bid] = b; }
    if (!isPlainObj(b.lessons)) b.lessons = {};
    return b.lessons;
  }

  /* Приводим запись урока к понятному виду; битые поля игнорируем. */
  function normLesson(raw, L) {
    var out = { done: false, answered: false, chosen: -1, action: false };
    if (!isPlainObj(raw)) return out;
    var c = raw.chosen;
    if (typeof c === 'number' && isFinite(c)) {
      c = Math.floor(c);
      if (c >= 0 && c < L.quiz.options.length) out.chosen = c;
    }
    out.answered = out.chosen === L.quiz.correct;
    out.action = raw.action === true;
    out.done = out.answered && out.action;
    return out;
  }

  function getLessonState(L) {
    var ls = rawBucket();
    return normLesson(ls ? ls[L.id] : null, L);
  }

  function setLessonState(L, patch) {
    var cur = getLessonState(L);
    var chosen = (patch && typeof patch.chosen === 'number') ? patch.chosen : cur.chosen;
    var action = (patch && typeof patch.action === 'boolean') ? patch.action : cur.action;
    if (typeof chosen !== 'number' || chosen < 0 || chosen >= L.quiz.options.length) chosen = -1;
    var answered = chosen === L.quiz.correct;
    var rec = { done: answered && action, answered: answered, chosen: chosen, action: action };
    ensureBucket()[L.id] = rec;
    saveStore();
    return rec;
  }

  /* ======================= РАЗМЕТКА ======================= */
  function lessonsHtml() {
    return LESSONS.map(function (L, idx) {
      var num = idx + 1;
      var n = num < 10 ? '0' + num : String(num);
      var opts = L.quiz.options.map(function (o, i) {
        return '<button type="button" class="trn-opt" data-lesson="' + L.id + '" data-opt="' + i + '">' + o + '</button>';
      }).join('');
      var paras = L.text.map(function (p) { return '<p>' + p + '</p>'; }).join('');
      return '<details class="trn-lesson" id="trn-lesson-' + L.id + '" data-lesson="' + L.id + '">' +
        '<summary class="trn-l-sum">' +
          '<span class="trn-num" aria-hidden="true">' + n + '</span>' +
          '<span class="trn-mark" data-mark aria-hidden="true">○</span>' +
          '<span class="trn-l-title">' + L.title + '</span>' +
          '<span class="trn-l-prog" aria-hidden="true"></span>' +
          '<span class="trn-sr" data-sr>не начат</span>' +
        '</summary>' +
        '<div class="trn-body">' +
          '<div class="trn-text">' + paras + '</div>' +
          '<div class="trn-block trn-quiz">' +
            '<h3 class="kicker">Проверь себя</h3>' +
            '<p class="trn-q">' + L.quiz.q + '</p>' +
            '<div class="trn-opts" role="group" aria-label="Варианты ответа">' + opts + '</div>' +
            '<p class="trn-fb" data-fb role="status" aria-live="polite" hidden></p>' +
          '</div>' +
          '<div class="trn-block trn-do">' +
            '<h3 class="kicker">Сделай в игре</h3>' +
            '<p class="trn-action">' + L.action + '</p>' +
            '<label class="trn-check"><input type="checkbox" class="trn-cb" data-lesson="' + L.id + '"><span class="trn-box" aria-hidden="true"></span><span class="trn-check-txt">Сделал(а)</span></label>' +
          '</div>' +
        '</div>' +
      '</details>';
    }).join('');
  }

  function panelHtml() {
    return '<section class="slot-panel trn-panel" id="' + PANEL_ID + '" aria-labelledby="trn-title">' +
      '<div class="sec-head"><h2 id="trn-title">Тренер: мини-уроки</h2><span class="meta" id="trn-meta">Пройдено 0 из ' + TOTAL + '</span></div>' +
      '<p class="trn-lead">Десять коротких уроков по нашему билду: прочитал, проверил себя, сделал в игре — урок засчитан. Прогресс хранится отдельно для каждого билда.</p>' +
      '<details class="trn-details" id="trn-details">' +
        '<summary class="trn-sum">' +
          '<span class="trn-sum-txt">Тренер · 10 коротких уроков</span>' +
          '<span class="trn-chip" id="trn-chip">0 / ' + TOTAL + '</span>' +
          '<span class="trn-bar" id="trn-bar" role="progressbar" aria-label="Пройдено уроков" aria-valuemin="0" aria-valuemax="' + TOTAL + '" aria-valuenow="0"><i id="trn-bar-fill"></i></span>' +
        '</summary>' +
        '<div class="trn-list" id="trn-list">' + lessonsHtml() + '</div>' +
      '</details>' +
    '</section>';
  }

  /* ======================= МОНТАЖ И ОТРИСОВКА ======================= */
  var metaEl = null, chipEl = null, barEl = null, fillEl = null, listEl = null;
  var els = {};

  function collect() {
    els = {};
    var nodes = listEl.querySelectorAll('.trn-lesson');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var id = el.getAttribute('data-lesson');
      els[id] = {
        root: el,
        mark: el.querySelector('[data-mark]'),
        prog: el.querySelector('.trn-l-prog'),
        sr: el.querySelector('[data-sr]'),
        fb: el.querySelector('[data-fb]'),
        cb: el.querySelector('.trn-cb'),
        opts: Array.prototype.slice.call(el.querySelectorAll('.trn-opt'))
      };
    }
  }

  function applyLesson(L, st) {
    var e = els[L.id];
    if (!e) return;
    var done = st.done;
    var inProgress = !done && (st.answered || st.action);

    e.root.classList.toggle('is-done', done);
    e.root.classList.toggle('is-progress', inProgress);

    if (e.mark) e.mark.textContent = done ? '✓' : '○';
    if (e.prog) e.prog.textContent = inProgress ? 'в процессе' : '';
    if (e.sr) e.sr.textContent = done ? 'пройден' : (inProgress ? 'в процессе' : 'не начат');

    for (var i = 0; i < e.opts.length; i++) {
      var chosen = st.chosen === i;
      var isWrong = chosen && i !== L.quiz.correct;
      var isCorrect = st.chosen >= 0 && i === L.quiz.correct;
      e.opts[i].classList.toggle('is-wrong', !!isWrong);
      e.opts[i].classList.toggle('is-correct', !!isCorrect);
      e.opts[i].setAttribute('aria-pressed', chosen ? 'true' : 'false');
    }

    if (e.fb) {
      if (st.chosen < 0) {
        e.fb.hidden = true;
        e.fb.className = 'trn-fb';
        e.fb.textContent = '';
      } else if (st.chosen === L.quiz.correct) {
        e.fb.hidden = false;
        e.fb.className = 'trn-fb is-ok';
        e.fb.innerHTML = '<b>Верно!</b> ' + L.quiz.ok;
      } else {
        e.fb.hidden = false;
        e.fb.className = 'trn-fb is-no';
        e.fb.innerHTML = '<b>Не совсем:</b> ' + L.quiz.no;
      }
    }

    if (e.cb) {
      e.cb.checked = !!st.action;
      var lab = e.cb.parentNode;
      if (lab && lab.classList) lab.classList.toggle('is-on', !!st.action);
    }
  }

  function syncProgress() {
    var done = 0;
    for (var i = 0; i < LESSONS.length; i++) {
      if (getLessonState(LESSONS[i]).done) done++;
    }
    var pct = TOTAL ? Math.round(done / TOTAL * 100) : 0;
    if (metaEl) metaEl.textContent = 'Пройдено ' + done + ' из ' + TOTAL;
    if (chipEl) {
      chipEl.textContent = done + ' / ' + TOTAL;
      chipEl.classList.toggle('is-full', done === TOTAL);
    }
    if (barEl) {
      barEl.classList.toggle('is-full', done === TOTAL);
      barEl.setAttribute('aria-valuenow', String(done));
      barEl.setAttribute('aria-valuetext', 'Пройдено ' + done + ' из ' + TOTAL);
    }
    if (fillEl) fillEl.style.width = pct + '%';
  }

  function syncAll() {
    for (var i = 0; i < LESSONS.length; i++) {
      applyLesson(LESSONS[i], getLessonState(LESSONS[i]));
    }
    syncProgress();
  }

  /* ======================= СОБЫТИЯ ======================= */
  function onListClick(e) {
    var btn = e.target && e.target.closest ? e.target.closest('.trn-opt') : null;
    if (!btn || !listEl.contains(btn)) return;
    var L = byId[btn.getAttribute('data-lesson')];
    if (!L) return;
    var idx = +btn.getAttribute('data-opt');
    if (!(idx >= 0 && idx < L.quiz.options.length && Math.floor(idx) === idx)) return;
    setLessonState(L, { chosen: idx });
    applyLesson(L, getLessonState(L));
    syncProgress();
  }

  function onListChange(e) {
    var cb = e.target;
    if (!cb || !cb.classList || !cb.classList.contains('trn-cb')) return;
    var L = byId[cb.getAttribute('data-lesson')];
    if (!L) return;
    setLessonState(L, { action: !!cb.checked });
    applyLesson(L, getLessonState(L));
    syncProgress();
  }

  function onBuildChange() {
    syncAll();
  }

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
    var holder = doc.createElement('div');
    holder.innerHTML = panelHtml();
    var panel = holder.firstChild;
    slot.appendChild(panel);

    metaEl = doc.getElementById('trn-meta');
    chipEl = doc.getElementById('trn-chip');
    barEl = doc.getElementById('trn-bar');
    fillEl = doc.getElementById('trn-bar-fill');
    listEl = doc.getElementById('trn-list');

    collect();
    listEl.addEventListener('click', onListClick);
    listEl.addEventListener('change', onListChange);
    syncAll();

    window.BuildTrainer = { panel: panel };
  }

  function init() {
    injectStyle();
    mount();
    var B = window.BuildApp;
    if (B && typeof B.on === 'function') B.on('build', onBuildChange);
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
