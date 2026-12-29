/* features/tips.js — панель «Полезное» для трекера «Дуэлянт — журнал прокачки».
 *
 * Справочник для новичка в Path of Exile 2 (1.0): что чинить, если умираешь,
 * мало урона или нет маны; штрафы к резистам по актам; дух и очки восхождения
 * за кампанию; как читать предмет; частые ошибки; ссылки.
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel. Стили встроены,
 * внешних зависимостей и BuildApp нет. Подключается после app.js.
 *
 * Факты (проверено 2026-12-29):
 *  - штраф к стихийным резистам по уровню (данные игры, poe2db.tw/ru/Waystones,
 *    вкладка «Level Resist Penalty»): 1 → 0, 16 → −10, 33 → −20, 45 → −30,
 *    54 → −40, 60 → −50, 65 → −60; Maxroll (Defence Guide): каждый акт −10%,
 *    кап 75% по умолчанию, максимум сопротивлений поднимают до 90%;
 *  - дух: +30 (Фрейторн, Акт 1), +30 (Болото Азак, Акт 3), +40 (Заражённая
 *    крипта, Акт 5) = 100 (Maxroll, pathofexile2guide, loyd.gg);
 *  - очки восхождения: 8 = Сехем 2 + Хаос 2 + 60+ 2 + 75+ 2 (Maxroll, pathofexile2guide);
 *  - очки набора оружия: 24 (12 наград по 2) за боссов и квесты актов 1–6;
 *  - уровни зон: poe2db (Акт 1–6), loyd.gg (маршрут), Атлас 65+;
 *  - официальные RU-названия: «Атлас», «Путевые камни» (Waystones), «Обереги»,
 *    «Тающий / Серебряный / Каменный оберег» и т.д. — poe2db.tw/ru.
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'tips-panel';
  var STYLE_ID = 'tips-styles';

  if (doc.getElementById(PANEL_ID)) return; // защита от двойной загрузки

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.tips-panel .sec-head{margin-bottom:6px}',
    '.tips-panel .tips-lead{margin:0 0 10px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:78ch}',
    '.tips-panel .tips-item{border-top:1px solid var(--line)}',
    '.tips-panel .tips-item:first-of-type{border-top:0}',
    '.tips-panel .tips-item > summary{display:flex;align-items:center;gap:10px;padding:11px 2px;cursor:pointer;list-style:none;outline:none;border-radius:2px;font:400 15.5px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em}',
    '.tips-panel .tips-item > summary::-webkit-details-marker{display:none}',
    '.tips-panel .tips-item > summary::marker{content:""}',
    '.tips-panel .tips-item > summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.tips-panel .tips-item[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.tips-panel .tips-item > summary::after{content:"";flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.tips-panel .tips-item[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.tips-panel .tips-item > summary:hover{color:#f0c987}',
    '.tips-panel .tips-item > summary:hover::after{border-color:var(--ember)}',
    '.tips-panel .tips-item > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.tips-panel .tips-sum{min-width:0;overflow-wrap:anywhere}',
    '.tips-panel .tips-body{padding:0 0 16px 16px}',
    '.tips-panel .tips-text{margin:0 0 10px;color:var(--ink-dim);font-size:14.5px;line-height:1.55;max-width:78ch}',
    '.tips-panel .tips-text b,.tips-panel .note-list b,.tips-panel .tips-callout b,.tips-panel .tips-src b{color:var(--ink);font-weight:600}',
    '.tips-panel .note-list{margin:0 0 10px}',
    '.tips-panel .tips-callout{margin:12px 0 10px;padding:10px 13px;border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:3px;background:rgba(255,138,61,.06);color:var(--ink-dim);font-size:14px;line-height:1.5;max-width:78ch}',
    '.tips-panel .tips-src{margin:8px 0 10px;color:var(--mute);font-size:12.5px;line-height:1.45;max-width:78ch}',
    '.tips-panel .tips-scroll{margin:0 0 10px;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:3px;background:#14100c}',
    '.tips-panel .tips-scroll:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.tips-panel .tips-table{width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.42;color:var(--ink-dim)}',
    '.tips-panel .tips-table th,.tips-panel .tips-table td{padding:7px 11px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}',
    '.tips-panel .tips-table thead th{border-top:0;font:600 11.5px/1.35 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass);background:#1a130f}',
    '.tips-panel .tips-table tbody th{font-weight:600;color:var(--ink)}',
    '.tips-panel .tips-table-asc tbody th{white-space:nowrap}',
    '.tips-panel .tips-table tbody tr:first-child th,.tips-panel .tips-table tbody tr:first-child td{border-top:0}',
    '.tips-panel .tips-table .tips-pen{white-space:nowrap;color:#e7a38f;font-weight:600;font-variant-numeric:tabular-nums}',
    '.tips-panel .tips-table .tips-from{color:var(--mute);font-weight:400;font-size:12.5px}',
    '.tips-panel .tips-table .tips-gain{white-space:nowrap;color:var(--ok);font-weight:600}',
    '.tips-panel .tips-table tr.tips-total th,.tips-panel .tips-table tr.tips-total td{border-top:1px solid var(--line-2);background:rgba(217,178,106,.07);color:var(--ink);font-weight:600}',
    '.tips-panel .tips-table tr.tips-total td{color:var(--brass)}',
    '.tips-panel .tips-links{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
    '.tips-panel .tips-links li{position:relative;padding-left:16px;font-size:14px;line-height:1.42;color:var(--ink-dim)}',
    '.tips-panel .tips-links li::before{content:"";position:absolute;left:2px;top:.55em;width:4px;height:4px;background:var(--ember);transform:rotate(45deg)}',
    '.tips-panel .tips-links a{display:flex;flex-direction:column;gap:1px;border-radius:2px;color:var(--ink);text-decoration:none}',
    '.tips-panel .tips-links .tips-link-title{text-decoration:underline;text-decoration-color:var(--line-2);text-underline-offset:2px}',
    '.tips-panel .tips-links a:hover .tips-link-title{color:var(--ember);text-decoration-color:var(--ember)}',
    '.tips-panel .tips-links a:hover .tips-url{color:var(--ink-dim)}',
    '.tips-panel .tips-links a:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.tips-panel .tips-url{color:var(--mute);font-size:12.5px;line-height:1.35;overflow-wrap:anywhere}',
    '.tips-panel .tips-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
    '@media (max-width:900px){.tips-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:560px){',
    '  .tips-panel .tips-body{padding-left:8px}',
    '  .tips-panel .tips-item > summary{font-size:15px;padding:11px 2px}',
    '  .tips-panel .tips-table{font-size:13px}',
    '  .tips-panel .tips-table th,.tips-panel .tips-table td{padding:6px 8px}',
    '  .tips-panel .tips-table thead th{letter-spacing:.03em}',
    '}',
    '.tips-panel .tips-body > :last-child{margin-bottom:0}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  var HTML = [
    '<section class="slot-panel tips-panel" id="' + PANEL_ID + '" aria-labelledby="tips-title">',
      '<div class="sec-head"><h2 id="tips-title">Полезное</h2><span class="meta">для новичка</span></div>',
      '<p class="tips-lead">Короткие ответы на «почему умираю / не хватает урона / кончилась мана» и шпаргалка по кампании Path of Exile 2 1.0.</p>',

      /* 1. Если умираешь */
      '<details class="tips-item" id="tips-death" open>',
        '<summary><span class="tips-sum">Если умираешь</span></summary>',
        '<div class="tips-body">',
          '<ul class="note-list">',
            '<li><b>Резисты — первым делом.</b> Огонь, холод и молния — 75% (кап). Если в листе персонажа они ниже 75%, чини сначала их, а не урон.</li>',
            '<li><b>Жизнь на шмоте.</b> «+ к максимуму жизни» на броне, поясе, кольцах и амулете; к 54 уровню — 1500+ жизни.</li>',
            '<li><b>Обереги против своей беды.</b> Тающий — от заморозки, Серебряный — от замедления, Каменный — от оглушения; Охлаждающий, Заземляющий, Рубцующий и Оберег противоядия — от поджога, шока, кровотечения и яда. Оберег с рубином, сапфиром или топазом на 4 сек даёт +25% к сопротивлению стихии.</li>',
            '<li><b>Не стой в толпе.</b> «Вихрь» — крутись и двигайся: зашёл в пачку, сдвинулся, вышел. Тяжёлые удары боссов не принимай в лицо — уходи из-под них.</li>',
            '<li><b>Фляга и восстановление.</b> Жизнь из фляги идёт не мгновенно — пей заранее, а не на последнем проценте. Заряды дают убийства, обереги перезаряжаются у колодца и на контрольных точках.</li>',
            '<li><b>Стало больно на «Жертве Оро»?</b> Проверь огонь-рез (75%+, лучше 80%+) и лич жизни, а не урон.</li>',
          '</ul>',
        '</div>',
      '</details>',

      /* 2. Если мало урона */
      '<details class="tips-item" id="tips-damage">',
        '<summary><span class="tips-sum">Если мало урона</span></summary>',
        '<div class="tips-body">',
          '<ul class="note-list">',
            '<li><b>Оружие — главный источник урона.</b> Меняй меч каждые ~5 уровней: старая база режет урон сильнее, чем любая пассивка. Смотри физический урон и скорость атаки.</li>',
            '<li><b>Проверь связки поддержек.</b> В каждом навыке должны стоять камни поддержки (у «Вихря» — «Разрастание I», «Свирепость I», «Быстрые атаки I»). «Жестокость» на «Вихрь» не бери — она режет стихийный урон вдвое.</li>',
            '<li><b>Используй комбо этапа.</b> «Проводящий клинок» под босса или толпу → «Вихрь» в шоковой земле (враги получают на 20% больше урона). На 41+ — «Кровавый угар» → «Отдающиеся удары» → «Разрубатель миров». После свапа — «Клич преисподней» → «Адский шаг».</li>',
            '<li><b>Не распыляйся.</b> Две-три рабочие кнопки лучше пяти без поддержек: лишние навыки только едят ману и дух.</li>',
            '<li><b>Возьми пассивки урона.</b> «Разорение» → «Неотвратимость» на старте, «Боевой транс» сразу после «Вечного движения» — по гайдам это большая часть урона.</li>',
            '<li><b>Очки набора оружия — по назначению.</b> 1-й набор — меч под «Вихрь», 2-й — двуруч под «Разрубатель миров» и «Жертву Оро», 3-й (после восхождения «Мастер оружия») — молот с «Наскоком».</li>',
          '</ul>',
        '</div>',
      '</details>',

      /* 3. Если нет маны */
      '<details class="tips-item" id="tips-mana">',
        '<summary><span class="tips-sum">Если нет маны</span></summary>',
        '<div class="tips-body">',
          '<ul class="note-list">',
            '<li><b>«Вечное движение» — к 23 уровню.</b> Пассивка на 25% эффективнее тратит ману канальными навыками, а «Вихрь» как раз канальный. Без неё «Вихрь» высасывает ману за пару секунд — бери пассивку сразу вместе с навыком.</li>',
            '<li><b>Не жми лишние кнопки.</b> Каждый «Заряженный разрез» и крик тоже стоят маны. В пачке хватает «Вихря», «Проводящий клинок» кидай по делу — под босса или плотную толпу.</li>',
            '<li><b>Фляга маны.</b> Держи флягу маны подходящего уровня и пей заранее, а не когда полоска уже пустая.</li>',
            '<li><b>Мана на шмоте и в дереве.</b> «+ к максимуму маны» и восстановление маны на кольцах, амулете и поясе заметно облегчают затяжные бои.</li>',
            '<li><b>«Магия крови» — только в конце кампании.</b> Она заменяет ману здоровьем, поэтому брать её стоит, когда уже работает надёжный лич жизни.</li>',
          '</ul>',
        '</div>',
      '</details>',

      /* 4. Резисты и штрафы по актам */
      '<details class="tips-item" id="tips-res">',
        '<summary><span class="tips-sum">Резисты и штрафы по актам</span></summary>',
        '<div class="tips-body">',
          '<p class="tips-text">Игра сама режет огонь, холод и молнию по мере роста уровня — ступенями. Хаос штраф не задевает: сопротивление хаосу собирается отдельно.</p>',
          '<div class="tips-scroll" role="region" aria-label="Таблица штрафов к сопротивлениям по актам" tabindex="0">',
            '<table class="tips-table">',
              '<caption class="tips-sr">Штрафы к сопротивлениям огню, холоду и молнии по актам кампании</caption>',
              '<thead><tr><th scope="col">Этап</th><th scope="col">Уровни зон</th><th scope="col">Штраф к стихиям</th></tr></thead>',
              '<tbody>',
                '<tr><th scope="row">Акт 1</th><td>1–15</td><td>0%</td></tr>',
                '<tr><th scope="row">Акт 2</th><td>16–31</td><td class="tips-pen">−10% <span class="tips-from">с 16 ур.</span></td></tr>',
                '<tr><th scope="row">Акт 3</th><td>33–45</td><td class="tips-pen">−20% <span class="tips-from">с 33 ур.</span> → −30% <span class="tips-from">с 45 ур.</span></td></tr>',
                '<tr><th scope="row">Акт 4</th><td>46–53</td><td class="tips-pen">−30%</td></tr>',
                '<tr><th scope="row">Акт 5</th><td>54–60</td><td class="tips-pen">−40% <span class="tips-from">с 54 ур.</span> → −50% <span class="tips-from">с 60 ур.</span></td></tr>',
                '<tr><th scope="row">Акт 6</th><td>61–64</td><td class="tips-pen">−50%</td></tr>',
                '<tr><th scope="row">Атлас</th><td>65+</td><td class="tips-pen">−60% <span class="tips-from">с 65 ур.</span></td></tr>',
              '</tbody>',
            '</table>',
          '</div>',
          '<p class="tips-callout"><b>Кап — 75%.</b> После штрафа добивай огонь, холод и молнию шмотом и рунами обратно до 75%. Сам кап можно поднять шмотом и деревом (по гайдам — до 90%).</p>',
          '<ul class="note-list">',
            '<li>Пороги по уровню (данные игры, poe2db): 16 → −10%, 33 → −20%, 45 → −30%, 54 → −40%, 60 → −50%, 65 → −60%. Maxroll описывает то же короче: каждый пройденный акт — −10%.</li>',
            '<li>В боковых зонах Акта 2 встречается 32 уровень — штраф там ещё −10%.</li>',
            '<li><b>Где брать резисты:</b> кольца, амулет, пояс, перчатки, сапоги, шлем, руны в броне, узлы дерева. Из наград: +10% холода — Бейра (Акт 1), +10% молнии — Сёстры Гарухан (Акт 2), +10% огня — Чёрнозев (Акт 3), +5% татуировки — Залы мёртвых (Акт 4).</li>',
          '</ul>',
          '<p class="tips-src">Источники: poe2db.tw/ru (раздел «Путевые камни», таблица штрафов по уровню из данных игры), Maxroll (гайд по защите).</p>',
        '</div>',
      '</details>',

      /* 5. Дух и очки восхождения за кампанию */
      '<details class="tips-item" id="tips-spirit">',
        '<summary><span class="tips-sum">Дух и очки восхождения за кампанию</span></summary>',
        '<div class="tips-body">',
          '<p class="tips-text"><b>Дух: 100 за кампанию</b> — три черепа с боссов. В Актах 2, 4 и 6 духа нет.</p>',
          '<div class="tips-scroll" role="region" aria-label="Таблица источников духа за кампанию" tabindex="0">',
            '<table class="tips-table">',
              '<caption class="tips-sr">Источники духа за кампанию</caption>',
              '<thead><tr><th scope="col">Где</th><th scope="col">Награда</th></tr></thead>',
              '<tbody>',
                '<tr><th scope="row">Акт 1 · Фрейторн (11 ур.)</th><td>Хозяин в Туманах — <span class="tips-gain">+30 духа</span></td></tr>',
                '<tr><th scope="row">Акт 3 · Болото Азак (40 ур.)</th><td>Игнагдук — <span class="tips-gain">+30 духа</span></td></tr>',
                '<tr><th scope="row">Акт 5 · Заражённая крипта (58 ур.)</th><td>квест «Заражённые», Череп с кристальной корой — <span class="tips-gain">+40 духа</span></td></tr>',
                '<tr class="tips-total"><th scope="row">Итого</th><td>100 духа</td></tr>',
              '</tbody>',
            '</table>',
          '</div>',

          '<p class="tips-text"><b>Очки восхождения: 8</b> — четыре испытания по 2 очка.</p>',
          '<div class="tips-scroll" role="region" aria-label="Таблица очков восхождения" tabindex="0">',
            '<table class="tips-table tips-table-asc">',
              '<caption class="tips-sr">Очки восхождения за кампанию и эндгейм</caption>',
              '<thead><tr><th scope="col">Когда</th><th scope="col">Испытание</th><th scope="col">Очки</th></tr></thead>',
              '<tbody>',
                '<tr><th scope="row">Акт 2</th><td>Испытание Сехем: Бария Балбалы, 3 этажа</td><td class="tips-gain">2</td></tr>',
                '<tr><th scope="row">Акт 3</th><td>Испытания Хаоса: 4 испытания, ключ с Шйклусиана</td><td class="tips-gain">2</td></tr>',
                '<tr><th scope="row">60+ ур.</th><td>Бария Джинна 60+ (3 этажа) или Ультиматум (10 испытаний)</td><td class="tips-gain">2</td></tr>',
                '<tr><th scope="row">75+ ур.</th><td>Бария Джинна 75+ (4 этажа) или Ультиматум 75+ и 3 фрагмента</td><td class="tips-gain">2</td></tr>',
                '<tr class="tips-total"><th scope="row">Итого</th><td>4 испытания</td><td>8</td></tr>',
              '</tbody>',
            '</table>',
          '</div>',
          '<p class="tips-src">Ультиматум на 5–6 очков: гайды расходятся (ключ 65+ или 75+) — надёжнее Бария Джинна 60+ на 3 этажа.</p>',
          '<ul class="note-list">',
            '<li><b>Очки набора оружия — 24</b> (12 наград по 2) с боссов и квестов актов 1–6: Колокольщик и Лютня Уны (Акт 1), Кабала и Дешар (Акт 2), Могучий Седой кулак и Жертвенное сердце (Акт 3), Конец странствия и Залы мёртвых (Акт 4), Великая арена и Притон удовольствий (Акт 5), Сон Орианы и разговор с Дориани после финала (Акт 6; последние 2 очка есть не во всех списках).</li>',
            '<li><b>После Акта 6</b> (65 ур.) начинается Атлас: карты открываются Путевыми камнями, а в картах встречаются Башни Предтеч.</li>',
          '</ul>',
          '<p class="tips-src">Источники: Maxroll (награды кампании, испытания восхождения), pathofexile2guide.com (дух, очки восхождения, награды), loyd.gg (маршрут по актам), poe2db.tw/ru.</p>',
        '</div>',
      '</details>',

      /* 6. Как читать предмет */
      '<details class="tips-item" id="tips-gear">',
        '<summary><span class="tips-sum">Как читать предмет</span></summary>',
        '<div class="tips-body">',
          '<ul class="note-list">',
            '<li><b>Оружие.</b> Главная цифра — физический урон в секунду: (мин. + макс.) / 2 × скорость атаки, числа бери из подсказки предмета. Ещё смотри скорость атаки и добавленный урон.</li>',
            '<li><b>Нательная броня.</b> Сначала жизнь и резисты, потом броня, уклонение или энергощит — что даёт твоя база.</li>',
            '<li><b>Обувь.</b> Скорость передвижения (25–30% ощущаются сразу), жизнь, резисты.</li>',
            '<li><b>Перчатки.</b> Скорость атаки, лич (похищение жизни), резисты, добавленный урон.</li>',
            '<li><b>Кольца и амулет.</b> Недостающие резисты, «+ к максимуму жизни», лич, добавленный урон; на амулете — ещё дух и атрибуты.</li>',
            '<li><b>Пояс.</b> Жизнь, резисты и слоты под обереги: пояс даёт +1–2 слота (в игре 1.0 их бывает до 6).</li>',
            '<li><b>Руны и обереги.</b> В сокеты оружия и брони ставь руны (резисты, урон), в пояс — обереги. Пустой сокет — потерянные проценты.</li>',
          '</ul>',
        '</div>',
      '</details>',

      /* 7. Частые ошибки новичка */
      '<details class="tips-item" id="tips-mistakes">',
        '<summary><span class="tips-sum">Частые ошибки новичка</span></summary>',
        '<div class="tips-body">',
          '<ul class="note-list">',
            '<li><b>Не менять меч.</b> Урон в Path of Exile 2 идёт от оружия: свежий меч каждые ~5 уровней важнее любой брони.</li>',
            '<li><b>Тратить валюту на броню в кампании.</b> «Сферы Алхимии» и прочие сферы — только на оружие: двуруч 16+ уровня, меч под «Вихрь», двуруч под «Разрубатель миров».</li>',
            '<li><b>Брать пять навыков.</b> Хватает двух-трёх рабочих кнопок; остальные камни — в запас.</li>',
            '<li><b>Жать «Отдающиеся удары» на мобов.</b> Долгая перезарядка и трата всех зарядов ярости — только на боссов и редких врагов.</li>',
            '<li><b>«Магия крови» рано.</b> Она тратит жизнь вместо маны — бери к концу кампании (~13 очков от «Выпивохи»), когда уже работает лич жизни.</li>',
            '<li><b>Не проверять резисты после акта.</b> Штрафы растут ступенями (16, 33, 45, 54, 60, 65 ур.) — заглядывай в лист персонажа после каждого акта.</li>',
            '<li><b>Не читать свойства предмета.</b> Цвет — не главное: смотри физический урон оружия, жизнь и резисты брони, скорость передвижения обуви.</li>',
            '<li><b>Тащить всё в инвентаре.</b> Лишнее продавай за золото (оно нужно на сброс пассивок) или разбирай на верстаке — получишь материалы.</li>',
          '</ul>',
        '</div>',
      '</details>',

      /* 8. Куда дальше */
      '<details class="tips-item" id="tips-links">',
        '<summary><span class="tips-sum">Куда дальше</span></summary>',
        '<div class="tips-body">',
          '<p class="tips-text">Если хочется копнуть глубже — проверенные места:</p>',
          '<ul class="tips-links">',
            '<li><a href="https://www.pathofexile.com/trade2" target="_blank" rel="noopener noreferrer"><span class="tips-link-title">Официальная торговля Path of Exile 2</span><span class="tips-url">pathofexile.com/trade2</span></a></li>',
            '<li><a href="https://pathofexile2.com/" target="_blank" rel="noopener noreferrer"><span class="tips-link-title">Официальный сайт Path of Exile 2</span><span class="tips-url">pathofexile2.com</span></a></li>',
            '<li><a href="https://poe2db.tw/ru/" target="_blank" rel="noopener noreferrer"><span class="tips-link-title">PoE2DB на русском: база предметов, навыков и зон</span><span class="tips-url">poe2db.tw/ru</span></a></li>',
            '<li><a href="https://mobalytics.gg/poe-2/builds/ulfhednar-duelist-league-starter" target="_blank" rel="noopener noreferrer"><span class="tips-link-title">Гайд Ulfhednar: Дуэлянт с «Жертвой Оро»</span><span class="tips-url">mobalytics.gg/poe-2/builds/ulfhednar-duelist-league-starter</span></a></li>',
            '<li><a href="https://pathofexile2guide.com/duelist-leveling-build/" target="_blank" rel="noopener noreferrer"><span class="tips-link-title">Разбор прокачки Дуэлянта 1.0</span><span class="tips-url">pathofexile2guide.com/duelist-leveling-build</span></a></li>',
          '</ul>',
        '</div>',
      '</details>',
    '</section>'
  ].join('');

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
    holder.innerHTML = HTML;
    var panel = holder.firstChild;
    slot.appendChild(panel);
    window.BuildTips = { panel: panel };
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
