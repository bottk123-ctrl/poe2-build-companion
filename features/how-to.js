/* features/how-to.js — панель «Как это сделать в игре» для трекера «Дуэлянт — журнал прокачки».
 *
 * Инструкции «нажми → выбери» для новичка по интерфейсу Path of Exile 2 (1.0, русский клиент):
 * камни поддержки, ауры на дух, наборы оружия, сброс пассивок за золото, обереги в поясе,
 * качество, разборка и продажа хлама, испытания Сехем и Хаоса, лист персонажа, торговля.
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel. Стили встроены, внешних
 * зависимостей и BuildApp нет. Подключается после app.js.
 *
 * Названия и клавиши сверены (2026-12-31):
 *  - poe2db.tw/ru (1.0): «Точильный камень», «Деталь доспеха», «Стекольная масса»,
 *    «Сфера астромантии», «Малая / Большая / Совершенная сфера златокузнеца» (3 / 4 / 5 гнёзд
 *    в камне умений), «Вестник пепла» (30 духа), «Знамя войны» (30), «Берсерк» (30),
 *    «Тающий / Серебряный / Каменный оберег», «Избранник Нгамаху» (оберег с рубином),
 *    «Скрытный» (Hooded One), «Дориани», «Балбала Изменница», «Тропа Изменницы»,
 *    «Караван Ардура», «Испытание Сехем» (Акт 2, 22), «Шйклусиан, химера»,
 *    «Топи химеридов», «Храм Хаоса» (Акт 3, 38), «Начертанный Ультиматум», «Бария Джинна»;
 *  - Maxroll 1.0 (weapon-swap-mechanics, passive tree, skills, spirit, trade), Game8
 *    (persistent buffs: ПКМ по значку умения; weapon swap: X; respec: Скрытный / Дориани),
 *    pathofexile2guide.com (1.0: сброс восхождения, обереги 1–2 слота у пояса и до 6 всего,
 *    вход в испытания, торговля). Клавиши C и X — по умолчанию и меняются в настройках.
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'howto-panel';
  var STYLE_ID = 'howto-styles';

  if (doc.getElementById(PANEL_ID)) return; // защита от двойной загрузки

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.ht-panel{position:relative;overflow:hidden}',
    '.ht-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--brass),transparent)}',
    '.ht-panel .sec-head{margin-bottom:8px}',
    '.ht-panel .sec-head .meta{white-space:normal}',

    /* внешний аккордеон */
    '.ht-panel .ht-details{border-top:1px solid var(--line)}',
    '.ht-panel .ht-details > summary{display:flex;align-items:center;gap:10px;padding:13px 2px 11px;cursor:pointer;list-style:none;outline:none;border-radius:2px;font:400 16px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em}',
    '.ht-panel .ht-details > summary::-webkit-details-marker{display:none}',
    '.ht-panel .ht-details > summary::marker{content:""}',
    '.ht-panel .ht-details > summary::before{content:"";flex:none;width:7px;height:7px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.ht-panel .ht-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.ht-panel .ht-details > summary::after{content:"";flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.ht-panel .ht-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.ht-panel .ht-details > summary:hover{color:#f0c987}',
    '.ht-panel .ht-details > summary:hover::after{border-color:var(--ember)}',
    '.ht-panel .ht-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ht-panel .ht-details-sum{min-width:0;overflow-wrap:anywhere}',
    '.ht-panel .ht-details-body{padding:0 0 6px}',

    /* вводный текст и сноска */
    '.ht-panel .ht-lead{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.52;max-width:84ch}',
    '.ht-panel .ht-src{margin:12px 0 0;color:var(--mute);font-size:12.5px;line-height:1.48;max-width:84ch}',

    /* список инструкций */
    '.ht-panel .ht-list{display:flex;flex-direction:column;gap:8px}',
    '.ht-panel .ht-item{border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410,#15100d);transition:border-color .15s ease,background-color .15s ease}',
    '.ht-panel .ht-item:hover{border-color:#3f3126}',
    '.ht-panel .ht-item[open]{border-color:rgba(255,138,61,.42);background:linear-gradient(180deg,#1c1511,#15100d);box-shadow:inset 0 0 0 1px rgba(255,138,61,.06)}',
    '.ht-panel .ht-item > summary{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;list-style:none;outline:none;border-radius:2px;color:var(--ink);font:400 15px/1.32 var(--f-display);letter-spacing:.005em}',
    '.ht-panel .ht-item > summary::-webkit-details-marker{display:none}',
    '.ht-panel .ht-item > summary::marker{content:""}',
    '.ht-panel .ht-item > summary:hover{color:#f0c987}',
    '.ht-panel .ht-item > summary:focus-visible{outline:2px solid var(--ember);outline-offset:-2px}',
    '.ht-panel .ht-no{flex:none;width:24px;font:400 12px/1.6 var(--f-display);color:var(--ember);opacity:.88;letter-spacing:.03em;font-variant-numeric:tabular-nums}',
    '.ht-panel .ht-item[open] .ht-no{opacity:1}',
    '.ht-panel .ht-item-title{min-width:0;overflow-wrap:anywhere}',
    '.ht-panel .ht-item > summary::after{content:"";flex:none;margin-left:auto;width:7px;height:7px;margin-right:3px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.ht-panel .ht-item[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.ht-panel .ht-item > summary:hover::after{border-color:var(--ember)}',

    /* тело инструкции */
    '.ht-panel .ht-body{padding:2px 14px 14px 46px}',
    '.ht-panel .ht-steps{margin:0;padding:0;list-style:none;counter-reset:ht-step;display:flex;flex-direction:column;gap:7px}',
    '.ht-panel .ht-steps li{position:relative;padding-left:27px;counter-increment:ht-step;color:var(--ink-dim);font-size:14px;line-height:1.52;overflow-wrap:anywhere}',
    '.ht-panel .ht-steps li::before{content:counter(ht-step);position:absolute;left:0;top:1px;width:19px;height:19px;display:flex;align-items:center;justify-content:center;border:1px solid var(--line-2);border-radius:2px;background:#120e0b;color:var(--brass);font:400 11px/1 var(--f-display);font-variant-numeric:tabular-nums}',
    '.ht-panel .ht-steps li b{color:var(--ink);font-weight:600}',
    '.ht-panel .ht-why{position:relative;margin:11px 0 0;padding:8px 11px 8px 12px;border-left:2px solid var(--ember);border-radius:0 2px 2px 0;background:rgba(255,138,61,.06);color:var(--ink-dim);font-size:13.5px;line-height:1.48}',
    '.ht-panel .ht-why b{color:var(--brass);font-weight:600;letter-spacing:.01em}',
    '.ht-panel .ht-body > :last-child{margin-bottom:0}',

    /* адаптив */
    '@media (max-width:900px){.ht-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:560px){',
    '  .ht-panel .ht-details > summary{font-size:15px;padding:12px 2px 10px}',
    '  .ht-panel .ht-item > summary{font-size:14.5px;padding:10px 10px;gap:8px}',
    '  .ht-panel .ht-no{width:20px;font-size:11.5px}',
    '  .ht-panel .ht-body{padding:2px 10px 12px 10px}',
    '  .ht-panel .ht-steps li{font-size:13.5px;padding-left:25px}',
    '  .ht-panel .ht-why{font-size:13px}',
    '}'
  ].join('\n');

  /* ======================= ДАННЫЕ ======================= */
  var ITEMS = [
    {
      title: 'Вставить камень поддержки в связку',
      open: true,
      steps: [
        'В игре не нужно соединять сокеты, как в первой части: <b>камни поддержки вставляются прямо в ячейки камня навыка</b>.',
        'Возьми <b>«Неогранённый камень поддержки»</b>, нажми по нему правой кнопкой, выбери нужную поддержку (например, «Свирепость» или «Быстрые атаки») и подтверди.',
        'Открой панель навыков, выбери навык (например, «Вихрь») и нажми на <b>пустую ячейку поддержки</b> рядом с ним.',
        'Выбери подходящий камень: <b>поддержка должна подходить навыку по тегам</b> (атака, ближний бой, стихия и т. п.) — неподходящие камни игра в список не добавит.',
        'У навыка по умолчанию 2 ячейки; до 3, 4 и 5 их расширяют <b>«Малая», «Большая» и «Совершенная сфера златокузнеца</b>».'
      ],
      why: 'Поддержки дают навыку больше урона или меняют его поведение — без них даже хороший навык бьёт слабо.'
    },
    {
      title: 'Включить ауру или бафф на дух',
      steps: [
        'Возьми <b>«Неогранённый камень духа»</b> (уровень 4+), нажми правой кнопкой и выбери постоянный навык: «Вестник пепла» или «Знамя войны» (новичку проще «Вестник пепла»), позже — «Берсерк».',
        'Открой панель навыков и поставь камень в свободную ячейку умений.',
        'Нажми <b>правой кнопкой по квадратному значку умения</b> — он включится. Активный постоянный навык помечен вращающимся белым индикатором и резервирует дух: «Вестник пепла» — 30, «Знамя войны» — 30, «Берсерк» — 30.',
        'Если духа не хватает, проверь в листе персонажа, что сумма резерва не больше максимума духа. Кампания даёт <b>100 духа</b>: +30 в Акте 1, +30 в Акте 3, +40 в Акте 5; ещё дух бывает на амулете, броне и в дереве пассивок.',
        'Всё равно мало — выключи другой постоянный навык (правой кнопкой по его значку) или надень вещь с «+ к духу».'
      ],
      why: 'Ауры и баффы работают постоянно, не тратят ману и усиливают персонажа, но занимают дух.'
    },
    {
      title: 'Наборы оружия: привязать навык и переключить',
      steps: [
        'Открой инвентарь: над ячейками оружия есть переключатель наборов. Переключись на второй набор и надень в него второе оружие.',
        'Открой панель навыков, раскрой описание нужного умения и <b>отметь набор оружия (1 или 2)</b>, которым он должен бить: тогда персонаж сам возьмёт нужный набор при применении навыка.',
        'Переключить набор вручную можно <b>клавишей X</b> (по умолчанию; переназначается в настройках управления).',
        'Очки набора оружия (за кампанию их <b>24</b> — по 2 за боссов и квесты) тратятся отдельно: на дереве пассивок вверху справа выбери, к какому набору привязать следующие очки, и вкладывай их в узлы.',
        'Узлы за очки набора работают, только пока активен этот набор; обычные очки работают всегда. После восхождения «Мастер оружия» открывается третий набор.'
      ],
      why: 'Один персонаж эффективно носит меч под «Вихрь», двуруч под боссов и молот — без перекрафта всего дерева.'
    },
    {
      title: 'Сбросить пассивки за золото',
      steps: [
        'Накопи золото: оно падает с монстров и даётся за продажу вещей торговцам. Другим игрокам золото передать нельзя.',
        'В «Лагере Клирфелл» (Акт 1) поговори со <b>Скрытным</b> (он появляется по сюжету) и выбери возврат пассивных умений; после кампании сброс доступен у <b>Дориани</b> в убежище.',
        'На дереве отметь лишние узлы (или «вернуть все») и подтверди возврат: золото спишется, а очки вернутся в запас. Цена зависит от уровня персонажа и глубины узла.',
        'Сразу вложи освободившиеся очки в нужные узлы.',
        'Очки восхождения возвращаются отдельно: по гайдам 1.0 — за золото у Балбалы в конце «Испытания Сехем» или у Мастера испытаний в «Испытании Хаоса» (вернуть нужно все очки), после чего испытание того же уровня проходят заново.'
      ],
      why: 'Ошибка в дереве не рушит персонажа — её можно исправить за золото.'
    },
    {
      title: 'Надеть обереги в пояс',
      steps: [
        'Найди пояс с ячейками под обереги: у обычного пояса их <b>1–2</b> (в 1.0 всего можно иметь до 6 — за счёт пояса, квеста в «Долине Титанов» и других источников).',
        'Открой инвентарь и перетащи оберег в <b>ячейку оберегов на поясе</b>.',
        'Что выбрать: <b>Тающий оберег</b> срабатывает при заморозке, <b>Серебряный</b> — при замедлении, <b>Каменный</b> — при оглушении.',
        '<b>Избранник Нгамаху</b> (оберег с рубином) срабатывает, когда по тебе попадают огнём, и даёт свирепость до максимума; в связке с «Жертвой Оро» и «Адским шагом» заряжается от собственного поджога.',
        'Обереги тратят заряды и восстанавливают их за убийства, а полностью — на контрольных точках и телепортах.'
      ],
      why: 'Обереги сами срабатывают в опасный момент: закрывают заморозку, оглушение, замедление и нехватку свирепости.'
    },
    {
      title: 'Поднять качество фляги, оружия или брони',
      steps: [
        'Подбери валюту: <b>«Точильный камень»</b> — для боевого оружия, <b>«Деталь доспеха»</b> — для брони (шлем, нагрудник, перчатки, сапоги), <b>«Стекольная масса»</b> — для фляги.',
        'Нажми правой кнопкой по валюте и кликни по предмету в инвентаре (или перетащи валюту на предмет).',
        'Повторяй, пока качество не дойдёт до <b>+20%</b>: выше обычные камни его не поднимают.',
        'Каждый процент качества оружия даёт примерно +1% физического урона, брони — столько же к броне, уклонению или энергощиту; качество фляги усиливает её.',
        'Не трать на временный хлам: сначала основной меч, потом броня и фляга, которые носишь долго.'
      ],
      why: 'Самый дешёвый способ поднять урон и защиту без крафта.'
    },
    {
      title: 'Разобрать или продать хлам и получить валюту',
      steps: [
        'В каждом крупном городе (в том числе в «Лагере Клирфелл») есть <b>верстак для разборки</b>; он открывается в Акте 1 по ходу сюжета.',
        'Подойди к верстаку, выбери значок молота и кликни по ненужным вещам в инвентаре.',
        'Вещи с качеством дают валюту качества («Точильный камень», «Деталь доспеха», «Стекольная масса»), а вещи с гнёздами — <b>«Осколки астромантии»</b> (10 осколков = «Сфера астромантии»).',
        'Всё остальное, что не нужно (лишние белые и синие вещи), продавай торговцу в городе за <b>золото</b>.',
        'Золото не передаётся другим игрокам, но нужно тебе: на сброс пассивок, покупки у торговцев и комиссию валютной биржи.'
      ],
      why: 'Хлам превращается в валюту качества и золото, а не лежит мёртвым грузом в сумке.'
    },
    {
      title: 'Открыть Испытание Сехем и Испытание Хаоса',
      steps: [
        '<b>Испытание Сехем (Акт 2):</b> убей Балбалу Изменницу в «Тропе Изменницы» — с неё выпадет «Бария Джинна».',
        'Дойди до входа в «Испытание Сехем» (он привязан к «Каравану Ардура», 22 уровень) и используй «Барию Джинна».',
        'Перед забегом разложи реликвии на <b>алтаре реликвий</b> (в инвентаре они не работают) и подтверди вход: ключ тратится только после подтверждения.',
        '<b>Испытание Хаоса (Акт 3):</b> убей Шйклусиана в «Топях химеридов» — он даст «Начертанный Ультиматум».',
        'В «Храме Хаоса» (выход из тех же «Топей химеридов», 38 уровень) подойди к алтарю и активируй его с «Начертанным Ультиматумом» — начнётся забег из 4 испытаний.',
        'Дальше «Бария Джинна» и «Начертанный Ультиматум» падают с монстров: чем выше уровень ключа, тем больше этажей или раундов.'
      ],
      why: 'За первое прохождение каждого испытания дают по 2 очка восхождения — всего 8 за кампанию и эндгейм.'
    },
    {
      title: 'Посмотреть резисты и статы в листе персонажа',
      steps: [
        'Нажми <b>C</b> (по умолчанию) — откроется лист персонажа: жизнь, мана, дух, атрибуты, сопротивления и урон.',
        'Смотри сопротивления огню, холоду и молнии: в листе показаны <b>уже итоговые значения</b> — вместе со штрафом за уровень и бонусами от вещей и дерева.',
        'Сверяйся с капом <b>75%</b>: если резист ниже, добирай его вещами, рунами или узлами дерева. После каждого акта штраф растёт, поэтому проверяй снова.',
        'В этом трекере в панели «Мои статы» вводи <b>сырые резисты</b> со шмоток и дерева — без вычета штрафа уровня (в панели есть таблица штрафов по уровням).',
        'Если переназначал клавиши, лист персонажа открывается кнопкой внизу экрана.'
      ],
      why: 'Игра показывает итог, а трекер считает готовность по сырым цифрам — так видно, сколько реально не хватает до 75%.'
    },
    {
      title: 'Купить предмет на официальной торговле',
      steps: [
        'Зайди на официальный сайт торговли <b>pathofexile.com/trade2</b> и войди тем же аккаунтом, что в игре.',
        'Выбери лигу, введи название предмета или базы и добавь фильтры по нужным свойствам (например, жизнь и сопротивления).',
        'Отсортируй результаты по цене и открой подходящее предложение.',
        'Если у продавца включён мгновенный выкуп, нажми кнопку покупки — персонаж попадёт в убежище продавца, и предмет можно забрать сразу (продавец может быть офлайн). Иначе скопируй готовое сообщение-шёпот и отправь продавцу в чат игры.',
        'Дождись приглашения в группу, прими его, зайди в убежище продавца, дождись окна торговли и проверь предмет и цену перед подтверждением.',
        'Валюту, руны и другие стопки удобнее менять на валютной бирже в городе — комиссия там берётся золотом.'
      ],
      why: 'Нужный апгрейд можно купить сразу, а не ждать удачного дропа.'
    }
  ];

  /* ======================= РАЗМЕТКА ======================= */
  function renderItem(item, index) {
    var no = (index < 9 ? '0' : '') + (index + 1);
    var steps = item.steps.map(function (text) {
      return '<li>' + text + '</li>';
    }).join('');
    return '<details class="ht-item" data-ht-item="' + (index + 1) + '"' + (item.open ? ' open' : '') + '>' +
      '<summary><span class="ht-no" aria-hidden="true">' + no + '</span><span class="ht-item-title">' + item.title + '</span></summary>' +
      '<div class="ht-body">' +
        '<ol class="ht-steps">' + steps + '</ol>' +
        '<p class="ht-why"><b>Зачем:</b> ' + item.why + '</p>' +
      '</div>' +
    '</details>';
  }

  function panelHtml() {
    return '' +
      '<section class="slot-panel ht-panel" id="' + PANEL_ID + '" aria-labelledby="ht-title">' +
        '<div class="sec-head"><h2 id="ht-title">Как это сделать в игре</h2><span class="meta">10 шагов „нажми → выбери“</span></div>' +
        '<details class="ht-details" id="ht-details">' +
          '<summary><span class="ht-details-sum">Как это сделать в игре · инструкции по интерфейсу</span></summary>' +
          '<div class="ht-details-body">' +
            '<p class="ht-lead">Короткие инструкции для русского клиента игры 1.0: где нажать, что выбрать и почему это важно. Открывай нужный пункт, когда что-то не получается.</p>' +
            '<div class="ht-list">' + ITEMS.map(renderItem).join('') + '</div>' +
            '<p class="ht-src">Названия предметов и зон — по русской базе игры (1.0), порядок действий — по гайдам 1.0. Клавиши C и X — по умолчанию, их можно переназначить в настройках управления.</p>' +
          '</div>' +
        '</details>' +
      '</section>';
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
    var holder = doc.createElement('div');
    holder.innerHTML = panelHtml();
    var panel = holder.firstElementChild;
    slot.appendChild(panel);
    window.BuildHowTo = { panel: panel };
  }

  function init() {
    injectStyle();
    mount();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
