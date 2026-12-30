/* features/gems-guide.js — панель «Сборка камней» для трекера «Дуэлянт — журнал прокачки».
 *
 * Что это: справочник по камням билда «Дуэлянт с Жертвой Оро» (Path of Exile 2, 1.0):
 *   - фазы прокачки: навык + поддержки с 1-строчным «что делает»;
 *   - «Откуда взять», «Что апать первым», «Чем заменить» (бюджетные замены);
 *   - где вообще берутся камни (награды за квесты 1.0, дроп, торговля);
 *   - наборы оружия и правила связок.
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel. Стили встроены (префикс gg-),
 * внешних зависимостей и BuildApp нет. Подключается после app.js.
 *
 * Проверено 2026-12-31 по poe2db.tw/ru:
 *   - RU-названия и описания навыков/поддержек (страницы камней, «Ключевые слова»:
 *     «Подпитка предками», «Подпитка вампирами»);
 *   - «От кого» у каждого камня: нужный уровень неогранённого камня умения/поддержки/духа;
 *   - «Quest Rewards» (1.0): награды за квесты неогранёнными камнями умений и поддержек;
 *   - «Жертва Оро» (Oros_Sacrifice): даёт «Адский шаг» 13 ур., 54 ур., 62 Силы / 44 Ловкости;
 *   - «Династические камни поддержки»: «Поток Ракиаты» — 65 ур., дроп с «Маноки, избранный»;
 *   - «Призма камнереза» повышает качество камня умения.
 * Гайды: pathofexile2guide.com/duelist-leveling-build (1.0, 14.12.2026),
 * poebuilds.cc/poe2/build/-4QIiKmtdzg (Perra Gaming, 1.0), список билда — builds/duelist-oro.js.
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'gems-guide';
  var STYLE_ID = 'gems-guide-styles';

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return; // защита от двойной загрузки

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.gg-panel .sec-head{margin-bottom:6px}',
    '.gg-panel [hidden]{display:none!important}',
    '.gg-panel .gg-details{margin-top:10px;border:1px solid var(--line);border-radius:4px;background:rgba(0,0,0,.14)}',
    '.gg-panel .gg-details > summary{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;padding:11px 14px;cursor:pointer;list-style:none;outline:none;border-radius:3px}',
    '.gg-panel .gg-details > summary::-webkit-details-marker{display:none}',
    '.gg-panel .gg-details > summary::marker{content:""}',
    '.gg-panel .gg-details > summary::before{content:"";flex:none;align-self:center;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.gg-panel .gg-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.gg-panel .gg-details > summary::after{content:"";flex:none;margin-left:auto;align-self:center;width:8px;height:8px;margin-right:4px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.gg-panel .gg-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.gg-panel .gg-details > summary:hover .gg-sum-main{color:#f0c987}',
    '.gg-panel .gg-details > summary:hover::after{border-color:var(--ember)}',
    '.gg-panel .gg-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.gg-sum-main{font:400 16px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em;min-width:0}',
    '.gg-sum-sub{color:var(--mute);font-size:12.5px;line-height:1.35}',
    '.gg-body{padding:2px 14px 14px;min-width:0}',
    '.gg-lead{margin:0 0 10px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:84ch}',
    '.gg-lead b{color:var(--ink);font-weight:600}',
    '.gg-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 12px}',
    '.gg-search{flex:1 1 240px;min-width:0;max-width:360px;padding:7px 10px;border:1px solid var(--line-2);border-radius:3px;background:#14100c;color:var(--ink);font:400 13.5px/1.3 var(--f-body)}',
    '.gg-search::placeholder{color:var(--mute)}',
    '.gg-search:focus-visible{outline:2px solid var(--ember);outline-offset:1px;border-color:var(--ember)}',
    '.gg-count{color:var(--mute);font-size:12.5px;line-height:1.35}',
    '.gg-kicker{margin:18px 0 8px}',
    '.gg-range{color:var(--mute);font-weight:500}',
    '.gg-phase:first-of-type .gg-kicker{margin-top:4px}',
    '.gg-phase-note{margin:0 0 9px;color:var(--mute);font-size:12.5px;line-height:1.45;max-width:84ch}',
    '.gg-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}',
    '.gg-card{position:relative;min-width:0;padding:12px 13px 12px 15px;border:1px solid var(--line);border-radius:4px;background:linear-gradient(180deg,#1a1410 0%,#17120e 100%);box-shadow:inset 0 1px 0 rgba(255,228,196,.03);overflow-wrap:anywhere}',
    '.gg-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;border-radius:4px 0 0 4px;background:linear-gradient(180deg,var(--ember) 0%,rgba(217,98,31,.45) 55%,rgba(217,98,31,.12) 100%)}',
    '.gg-card-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 9px}',
    '.gg-skill{margin:0;font:400 16px/1.25 var(--f-display);letter-spacing:.01em;color:var(--ink);min-width:0}',
    '.gg-tag{flex:none;white-space:normal}',
    '.gg-role{margin:5px 0 0;color:var(--ink-dim);font-size:13.5px;line-height:1.45}',
    '.gg-sups{margin-top:9px;padding-top:8px;border-top:1px dashed var(--line)}',
    '.gg-sups-title{font:600 10.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--brass);margin-bottom:4px}',
    '.gg-sup-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}',
    '.gg-sup-list li{position:relative;padding-left:12px;color:var(--ink-dim);font-size:13px;line-height:1.42}',
    '.gg-sup-list li::before{content:"";position:absolute;left:1px;top:.55em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.gg-sup-list b{color:var(--ink);font-weight:600}',
    '.gg-sup-none{margin:0;color:var(--mute);font-size:13px;line-height:1.4}',
    '.gg-facts{margin:9px 0 0;padding-top:8px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:6px}',
    '.gg-fact{margin:0}',
    '.gg-fact dt{font:600 10.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--mute);margin-bottom:1px}',
    '.gg-fact dd{margin:0;color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.gg-fact dd b{color:var(--ink);font-weight:600}',
    '.gg-budget{display:inline-block;margin-right:5px;padding:0 5px;border:1px solid rgba(143,191,106,.45);border-radius:2px;background:rgba(143,191,106,.08);color:var(--ok);font:600 10px/1.6 var(--f-body);letter-spacing:.03em;white-space:nowrap;vertical-align:1px}',
    '.gg-scroll{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:3px;background:#14100c}',
    '.gg-scroll:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.gg-table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.42;color:var(--ink-dim)}',
    '.gg-table th,.gg-table td{padding:7px 9px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}',
    '.gg-table thead th{border-top:0;font:600 11px/1.35 var(--f-body);letter-spacing:.05em;text-transform:uppercase;color:var(--brass);background:#1a130f}',
    '.gg-table tbody th{font-weight:600;color:var(--ink);white-space:nowrap}',
    '.gg-table tbody tr:first-child th,.gg-table tbody tr:first-child td{border-top:0}',
    '.gg-table .gg-table-note{display:block;margin-top:3px;color:var(--mute);font-size:12px;line-height:1.4}',
    '.gg-sets-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:stretch}',
    '.gg-set{min-width:0;padding:11px 13px;border:1px solid var(--line);border-radius:4px;background:linear-gradient(180deg,#1a1410 0%,#17120e 100%);overflow-wrap:anywhere}',
    '.gg-set-kicker{font:600 10.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--ember)}',
    '.gg-set-title{margin:2px 0 0;font:400 15.5px/1.25 var(--f-display);color:var(--ink)}',
    '.gg-set-text{margin:6px 0 0;color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.gg-set-note{margin:9px 0 0;color:var(--mute);font-size:12.5px;line-height:1.45}',
    '.gg-rules{list-style:none;margin:0;padding:0;counter-reset:gg-rule;display:flex;flex-direction:column;gap:7px}',
    '.gg-rules li{counter-increment:gg-rule;position:relative;padding-left:26px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:90ch}',
    '.gg-rules li::before{content:counter(gg-rule);position:absolute;left:0;top:.05em;width:18px;height:18px;display:flex;align-items:center;justify-content:center;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--brass);font:400 11px/1 var(--f-display)}',
    '.gg-rules b{color:var(--ink);font-weight:600}',
    '.gg-src{margin:16px 0 0;padding-top:10px;border-top:1px solid var(--line);color:var(--mute);font-size:12px;line-height:1.45;max-width:90ch}',
    '@media (hover:hover) and (pointer:fine){.gg-panel .gg-card:hover,.gg-panel .gg-set:hover{border-color:var(--line-2)}}',
    '@media (max-width:900px){',
    '  .gg-panel.slot-panel{padding:18px 16px}',
    '  .gg-cards{grid-template-columns:1fr}',
    '  .gg-sets-grid{grid-template-columns:1fr}',
    '}',
    '@media (max-width:560px){',
    '  .gg-body{padding:2px 10px 12px}',
    '  .gg-panel .gg-details > summary{padding:10px 11px}',
    '  .gg-sum-main{font-size:15px}',
    '  .gg-card{padding:11px 11px 11px 13px}',
    '  .gg-skill{font-size:15.5px}',
    '  .gg-table{font-size:12.5px}',
    '  .gg-table th,.gg-table td{padding:6px 7px}',
    '  .gg-table tbody th{white-space:normal}',
    '  .gg-rules li{font-size:13px;padding-left:24px}',
    '}',
    '@media (prefers-reduced-motion:reduce){',
    '  .gg-panel .gg-details > summary::before,.gg-panel .gg-details > summary::after{transition:none}',
    '}'
  ].join('\n');

  /* ======================= ДАННЫЕ ======================= */
  var DATA = {
    lead: 'Камни билда «Дуэлянт с Жертвой Оро» (1.0): что ставить в какую фазу, что делает каждая поддержка, откуда взять камень и чем заменить, если нужного нет. Уровни камней и награды — по данным poe2db.tw/ru.',

    sources: [
      {
        kind: 'Камень умения',
        where: 'Неогранённый камень умения нужного уровня (у навыков 1, 3, 7, 9, 11 или 13 ур. — см. карточки) → огранить в навык. Падает с врагов. Награды за квесты: «Дорога в Клирфелл» (Акт 1, 1 ур.), «След Порчи» (Акт 1, 5 ур.), «Плата за проезд» (Акт 2, 5 ур.), «След Порчи» (Акт 2, 7 ур.), «Сокровища Утцааля» (Акт 3, 11 ур.), побочные квесты Акта 4 (12 ур.), «Тёмные туманы» (Акт 4, 13 ур.), «Заражённые» (Акт 5, 14 ур.). Ещё — торговля.'
      },
      {
        kind: 'Камень поддержки',
        where: 'Неогранённый камень поддержки 1–5 ур. (предмет 1 / 16 / 33 / 45 / 55 ур.) → нужная поддержка. Падает с врагов. Награды за квесты в Актах 1–2: «Опасное место» и «Трещины в земле» (предмет 4 ур.), «Печаль среди могил» (8), «Безумный волк Огама» (15), «Город Семи вод» и «Кража слоновой кости» (20), «Каменная жемчужина» (21). Предмет 4–15 ур. — это поддержки 1 ур.; 20–21 ур. — уже можно 2 ур. После Акта 2 наградой поддержки не дают — только дроп и торговля.'
      },
      {
        kind: 'Камень духа',
        where: 'Неогранённый камень духа 4 ур. (Вестник пепла, Знамя войны) или 14 ур. (Берсерк) → постоянный навык. Падает с врагов или торговля; в таблице наград за квесты неогранённых камней духа нет. Дух дают боссы: +30 Хозяин в Туманах, +30 Игнагдук, +40 Череп с кристальной корой.'
      },
      {
        kind: 'Династический камень',
        where: 'Поток Ракиаты (нужен 65 ур.) — не из неогранённых камней: падает с Маноки, избранного (босс карты, эндгейм) или торговля.'
      },
      {
        kind: 'Качество',
        where: 'Призма камнереза повышает качество камня умения (падает или торговля). Сначала — на Вихрь, потом на Разрубатель миров и Клич преисподней; на Адский шаг не тратится — его даёт меч.'
      }
    ],

    phases: [
      {
        id: 'start',
        title: 'Старт',
        range: '1–22 ур.',
        note: 'Двуручный меч и две кнопки: стойка → удар. Камни умений 1–3 ур. падают уже в Акте 1, поддержки 1 ур. дают за квесты Акта 1–2.',
        cards: [
          {
            skill: 'Окровавленный клинок',
            tag: 'стойка · с 1 ур.',
            role: 'Держишь — входишь в «Оружие наизготовку»; удар из стойки бьёт сильнее. Основа цикла до Вихря.',
            sups: [
              { name: 'Свирепость I', text: 'даёт 3 свирепости за каждое попадание в ближнем бою.' },
              { name: 'Быстрые атаки I', text: '+15% к скорости атаки.' }
            ],
            from: 'Камень умения 1 ур. — награда «Дорога в Клирфелл» (Акт 1), дроп или торговля. Поддержки 1 ур. — дроп и награды за квесты Акта 1–2 (см. таблицу выше).',
            upgrade: 'Уровень — по мере выпадения свежих камней умения; Призму камнереза на старте не трать — прибереги для Вихря и Разрубателя.',
            replace: 'Нет Свирепости I → Вампиризм (раз в 6 сек: +30% физ. урона и похищение 30% физ. урона в здоровье); нет Быстрых атак I → свободный слот, не критично.',
            budget: true
          },
          {
            skill: 'Заряженный разрез',
            tag: 'основной удар · с 1 ур. до Вихря',
            role: 'Секущий удар с шоком; из стойки — вращение с цепными молниями. Главный урон до 22–23 ур.',
            sups: [
              { name: 'Быстрые атаки I', text: '+15% к скорости атаки.' },
              { name: 'Власть молний', text: '25% урона добавляется молнией, но огонь и холод на 50% слабее.' }
            ],
            from: 'Камень умения 1 ур. — награда «Дорога в Клирфелл» (Акт 1), дроп или торговля. Власть молний — камень поддержки 1 ур.',
            upgrade: 'Уровень — в первую очередь у Заряженного разреза; качество не трать (Призма камнереза нужнее Вихрю).',
            replace: 'Нет Власти молний → Стихийное оружие I (+20% стихийного урона атаками); нет Быстрых атак I → Стихийное оружие I (если Власть молний уже стоит) или свободный слот.',
            budget: true
          },
          {
            skill: 'Устрашение',
            tag: 'крик · с 6 ур., на боссах',
            role: 'Крик перед ударом: пугает врагов и усиливает следующие атаки ближнего боя — они вызывают ударную волну.',
            sups: [
              { name: 'Неутомимость', text: 'усиленные криком атаки с 25% шансом не расходуют счётчик улучшенных атак.' }
            ],
            from: 'Камень умения 3 ур. (предмет 7 ур.) — дроп или торговля; Неутомимость — камень поддержки 1 ур.',
            upgrade: 'По желанию: качать не обязательно, хватает 3 ур.',
            replace: 'Нет Устрашения → пропусти, на боссах хватит стойки и Заряженного разреза; нет Неутомимости → свободный слот.',
            budget: false
          },
          {
            skill: 'Наступление',
            tag: 'по желанию · с первых уровней',
            role: 'Рывок-выпад к врагу, копит оглушение; можно прервать другое умение.',
            sups: [],
            noSup: 'Поддержек нет — ману береги для основного удара.',
            from: 'Камень умения 1 ур. — дроп или торговля.',
            upgrade: 'Не в приоритете.',
            replace: 'Можно не брать — опция для мобильности.',
            budget: false
          },
          {
            skill: 'Вестник пепла / Знамя войны',
            tag: 'первый камень духа · 6–13 ур., 30 духа',
            role: 'Первый камень духа на выбор. Вестник пепла: добитые враги взрываются и поджигают соседей. Знамя войны: по одной цели сильнее — атаки копят славу, на 100 славы ставишь знамя (+25% урона от атак, +25% скорости атаки, +50% меткости на 10 сек). Новичку проще Вестник пепла.',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень духа 4 ур. (предмет 11 ур.) — дроп или торговля; нужен 10 ур. и 21 Сила.',
            upgrade: 'Не в приоритете; главное — набрать 30 духа (Хозяин в Туманах во Фрейторне даёт +30 духа).',
            replace: 'Нет Вестника пепла → бери Знамя войны (тоже 30 духа) или наоборот; на 54+ Вестник пепла снова в связке.',
            budget: false
          },
          {
            skill: 'Удар мечом',
            tag: 'опция для боссов до 20 ур.',
            role: 'Удар мечом с ударной волной из стойки; нужен одноручный меч. По заметкам билда иногда убивает босса быстрее Заряженного разреза.',
            sups: [
              { name: 'Средоточие', text: '+30% урона по области, но область на 50% меньше.' },
              { name: 'Быстрые атаки I', text: '+15% к скорости атаки.' }
            ],
            from: 'Камень умения 1 ур. — дроп или торговля; Средоточие — камень поддержки 1 ур.',
            upgrade: 'Только если реально пользуешься; иначе камни не трать.',
            replace: 'Необязателен — бей Заряженным разрезом из стойки.',
            budget: false
          }
        ]
      },
      {
        id: 'mid',
        title: 'Вихрь и Разрубатель',
        range: '22–53 ур.',
        note: 'С 22–23 ур. главная кнопка — Вихрь; Окровавленный клинок (Свирепость I, Быстрые атаки I) остаётся по желанию. С 41 ур. на боссах — Разрубатель миров во 2-м наборе.',
        cards: [
          {
            skill: 'Вихрь',
            tag: 'основной навык · с 22–23 ур.',
            role: 'Главная кнопка зачистки: держишь — крутишься, режешь всё вокруг и двигаешься. Канальный навык, тратит ману каждую секунду.',
            sups: [
              { name: 'Разрастание I', text: '+10% урона за каждую секунду поддержания, максимум +40%.' },
              { name: 'Свирепость I', text: '3 свирепости за попадание в ближнем бою.' },
              { name: 'Быстрые атаки I', text: '+15% к скорости атаки (на 22–30 ур.).' },
              { name: 'Зов предков I', text: 'раз в 5 сек подпитка предков: обычные удары зовут двух духов-эхо, остальные умения бьют на 30% сильнее в области +25% (с 31 ур.).' },
              { name: 'Бой вплотную I', text: '+20% урона от атак по врагам в радиусе 1 м; к 3.5 м бонус падает до нуля (с 31 ур.).' }
            ],
            from: 'Камень умения 7 ур. — награда «След Порчи» (Акт 2, 7 ур.) или дроп/торговля. Поддержки 1 ур. — дроп и квесты Акта 1–2; Зов предков I — камень поддержки 4 ур. (предмет 45 ур., дроп с 45+ зон или торговля); Бой вплотную I — 3 ур. (предмет 33 ур.).',
            upgrade: 'Приоритет №1 на уровень и качество (Призма камнереза). Из поддержек первыми ставь старшие версии, если попадутся: Разрастание II, Свирепость II, Быстрые атаки II.',
            replace: 'Нет Зова предков I → Вампиризм (раз в 6 сек: +30% физ. урона и похищение 30% физ. урона в здоровье); нет Боя вплотную I → Вампиризм или свободный слот; нет Разрастания I → Вампиризм. Жестокость на Вихрь не ставь!',
            budget: true
          },
          {
            skill: 'Проводящий клинок',
            tag: 'шок-земля · с 31 ур.',
            role: 'Кидаешь под босса или толпу: кольцо молнии оставляет заряженную землю на 4 сек — враги в ней получают на 20% больше урона (шок).',
            sups: [
              { name: 'Быстрые атаки I', text: '+15% к скорости атаки.' },
              { name: 'Свирепость I', text: '3 свирепости за попадание в ближнем бою.' }
            ],
            from: 'Камень умения 9 ур. (предмет 32 ур.) — дроп или торговля; в наградах за квесты 9 ур. нет.',
            upgrade: 'После Вихря и Разрубателя; качество даёт +скорость перезарядки и +область.',
            replace: 'Нет Быстрых атак I → Стихийное оружие I (+20% стихийного урона атаками); нет Свирепости I → Стихийное оружие I.',
            budget: true
          },
          {
            skill: 'Кровавый угар',
            tag: 'заряды ярости · с ~40 ур.',
            role: 'Поглощает всю свирепость и даёт заряды ярости (5% шанс за каждую единицу свирепости); тратит здоровье, перезарядка ~9 сек.',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень умения 7 ур. — награда «След Порчи» (Акт 2, 7 ур.) или дроп/торговля.',
            upgrade: 'Не в приоритете: важнее вовремя набрать свирепость перед боссом.',
            replace: 'Необязателен, пока нет Отдающихся ударов; но без него не набрать заряды ярости для босс-комбо.',
            budget: false
          },
          {
            skill: 'Разрубатель миров',
            tag: 'боссы · с 41 ур. · 2-й набор, двуруч',
            role: 'Тяжёлый удар по площади с зарядкой: до 3 стадий, каждая +150% урона; только двуручный меч.',
            sups: [
              { name: 'Разрастание I', text: '+10% урона за каждую секунду поддержания, максимум +40%.' },
              { name: 'Зов предков I', text: 'раз в 5 сек подпитка предков: духи-эхо для обычных ударов; остальным умениям +30% урона и +25% области.' },
              { name: 'Тяжёлый замах', text: '+35% физического урона в ближнем бою, но −10% скорости атаки.' },
              { name: 'Жестокость I', text: '+25% урона как дополнительный физический, но на 50% меньше стихийного урона.' },
              { name: 'Власть хаоса', text: 'альтернатива Жестокости в 4-м слоте: +20% урона как дополнительный хаос, расходует больше маны.' }
            ],
            from: 'Камень умения 11 ур. — награда «Сокровища Утцааля» (Акт 3, 11 ур.) или дроп/торговля. Поддержки: Разрастание I — 1 ур.; Зов предков I и Тяжёлый замах — 4 ур. (предмет 45 ур.); Жестокость I — 1 ур.; Власть хаоса — 3 ур. (предмет 33 ур.).',
            upgrade: 'Приоритет №2 после Вихря: уровень и качество — на Разрубатель; из поддержек первыми Тяжёлый замах и Разрастание I.',
            replace: 'Нет Жестокости → Власть хаоса или Средоточие (+30% урона по области, −50% области); нет Зова предков I → Вампиризм; нет Тяжёлого замаха → Средоточие; нет Разрастания I → Средоточие.',
            budget: true
          },
          {
            skill: 'Кровавый угар + Отдающиеся удары',
            tag: 'босс-комбо · с 41 ур.',
            role: 'Кровавый угар (заряды ярости) → Отдающиеся удары (тратит все заряды, копии-образы повторяют следующий удар) → Разрубатель миров. Только на боссов и редких!',
            sups: [],
            noSup: 'На 41–53 ур. поддержек нет; на 54+ к Отдающимся ударам добавляются Возвышенные заряды и Постоянный заряд.',
            from: 'Отдающиеся удары — камень умения 9 ур. (предмет 32 ур.), дроп/торговля; Кровавый угар — 7 ур.',
            upgrade: 'Не в приоритете; главное — не жечь на мобах.',
            replace: 'Пока нет Отдающихся ударов — бей босса Разрубателем миров под Кровавым угаром.',
            budget: false
          },
          {
            skill: 'Парирование',
            tag: 'по желанию · с 31 ур. · баклер во 2-м наборе',
            role: 'С баклером или тарджетом: ловишь следующий удар, блокируешь и отвечаешь подсечкой; враг получает больше урона от атак.',
            sups: [
              { name: 'Разбивающее парирование', text: 'парирование также разрушает броню врага (тем сильнее, чем выше уровень камня).' },
              { name: 'Устойчивость I', text: '+50% к порогу оглушения, пока держишь навык.' }
            ],
            from: 'Парирование — камень умения 1 ур.; Разбивающее парирование и Устойчивость I — камни поддержки 1 ур.; нужен баклер или тарджет.',
            upgrade: 'По желанию, не в приоритете.',
            replace: 'Можно не брать — опция, если не хватает урона по боссам.',
            budget: false
          }
        ]
      },
      {
        id: 'late',
        title: 'Жертва Оро и Адский шаг',
        range: '54+ ур.',
        note: 'После свапа на Жертву Оро главная кнопка — Адский шаг. Проводящий клинок (Быстрые атаки I, Свирепость I) остаётся в связке на боссах.',
        cards: [
          {
            skill: 'Адский шаг',
            tag: 'главная кнопка · 54+ ур. · 2-й набор, Жертва Оро',
            role: 'Удар-телепорт к врагу (огонь, 0 маны). Каждый шаг даёт заряд Жертвенного пламени: +15% урона и +3 удара за заряд, но 400 огня по тебе за каждый заряд. Даёт «Жертва Оро» — отдельного камня нет.',
            sups: [
              { name: 'Зов предков II', text: 'подпитка предков раз в 3 сек (у I — раз в 5 сек): духи-эхо для обычных ударов, остальным умениям +30% урона и +25% области.' },
              { name: 'Бой вплотную II', text: '+30% урона от атак по врагам в радиусе 1 м; к 3.5 м бонус падает до нуля.' },
              { name: 'Стихийное оружие II', text: '+25% стихийного урона атаками.' },
              { name: 'Поток Ракиаты', text: 'удары считают сопротивление стихиям врага противоположным (низкий резист работает как высокий); династический камень, требуется 65 ур.' }
            ],
            from: 'Жертва Оро — уникальный двуручный меч (54 ур., 62 Силы / 44 Ловкости; даёт Адский шаг 13 ур.; по гайду ~0,1 Божественной сферы на торговле). Поддержки: Зов предков II и Бой вплотную II — 5 ур. (предмет 55 ур.); Стихийное оружие II — 2 ур. (предмет 16 ур.); Поток Ракиаты — только с 65 ур., падает с Маноки, избранного (босс карты, эндгейм) или торговля.',
            upgrade: 'Уровень Адского шага задаёт меч (камень не нужен). Из поддержек первыми ставь Стихийное оружие II и Бой вплотную II, затем Зов предков II; Поток Ракиаты — как только будет 65 ур.',
            replace: 'Поток Ракиаты до 65 ур. (или если нет) → Власть огня (+25% урона как дополнительный огонь, холод и молния на 50% слабее — для огненного Адского шага не минус); нет Стихийного оружия II → Стихийное оружие I (+20%); нет Боя вплотную II → Бой вплотную I (+20%); нет Зова предков II → Зов предков I (раз в 5 сек).',
            budget: true
          },
          {
            skill: 'Отдающиеся удары',
            tag: 'боссы · с 54 ур.',
            role: 'Тратит все заряды ярости и усиливает следующий удар: остаточные образы повторяют его (1 + по 1 за каждый заряд). Только боссы и редкие — не на мобов!',
            sups: [
              { name: 'Возвышенные заряды', text: 'преимущества поглощаемых зарядов с 25% шансом удваиваются.' },
              { name: 'Постоянный заряд', text: '25% шанс не потратить заряды при поглощении, но эффект считается полученным.' }
            ],
            from: 'Камень умения 9 ур. (предмет 32 ур.) — дроп или торговля. Возвышенные заряды — камень поддержки 2 ур. (предмет 16 ур.); Постоянный заряд — 1 ур.',
            upgrade: 'После Адского шага; следи, чтобы перед боссом были заряды ярости (Кровавый угар, Жертва Оро).',
            replace: 'Нет Возвышенных зарядов → Неутомимость (25% шанс не учесть усиленную атаку) или оставь один Постоянный заряд.',
            budget: true
          },
          {
            skill: 'Клич преисподней',
            tag: 'крик · с 54 ур.',
            role: 'Усиливает следующие атаки ближнего боя огнём (32–49% урона от атаки) и дестабилизирует врагов; убитые под кликом взрываются и поджигают соседей. Жми перед Адским шагом.',
            sups: [
              { name: 'Неутомимость', text: 'усиленные кликом атаки с 25% шансом не расходуют счётчик улучшенных атак.' },
              { name: 'Отдающийся крик', text: 'клик звучит эхом ещё 2 раза (задержка 1.3 сек, область +100% за отражение), но эффект слабее: −40% урона, враги считаются на 50% меньшего уровня угрозы; нужен забег 10 м.' },
              { name: 'Свирепый клич', text: 'даёт 4 свирепости за каждые 5 уровней угрозы врагов в радиусе.' },
              { name: 'Эффективность II', text: 'умение тратит на 40% меньше маны; нельзя ставить на умения, удерживающие дух.' }
            ],
            from: 'Камень умения 3 ур. (предмет 7 ур.) — дроп или торговля. Неутомимость — 1 ур.; Свирепый клич — 2 ур. (предмет 16 ур.); Отдающийся крик и Эффективность II — 4 ур. (предмет 45 ур.).',
            upgrade: 'Первыми — Эффективность II (чтобы хватало маны) и Отдающийся крик; качество — на Клич преисподней, если осталась Призма камнереза.',
            replace: 'Нет Отдающегося крика → свободный слот; нет Эффективности II → Эффективность I (слабее) или следи за маной; нет Свирепого клича → свирепость с ударов (Свирепость I) и с Избранника Нгамаху.',
            budget: true
          },
          {
            skill: 'Вестник пепла',
            tag: 'аура · 30 духа · 54+ ур.',
            role: 'Постоянная аура: враги, получившие достаточно избыточного урона от твоих атак, взрываются и поджигают соседей (если избыточный урон ≥ 20% их максимума здоровья; радиус взрыва 1.2 м).',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень духа 4 ур. (предмет 11 ур.) — дроп или торговля; также даёт уникальный «Амулет горести» (навык 11 ур.).',
            upgrade: 'Уровень не в приоритете; главное — держать включённым.',
            replace: 'Если не хватает духа — сначала Вестник пепла (30), Берсерк (30) вторым; без Вестника пачки чистить тяжелее.',
            budget: false
          },
          {
            skill: 'Берсерк',
            tag: 'усиление · 30 духа · с 54 ур.',
            role: 'Постоянное усиление: эффект свирепости +53–59%, но пока свирепость не тратится, теряешь 0.1% здоровья в секунду за каждую единицу свирепости.',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень духа 14 ур. (предмет 59 ур.; включается с 58 ур.) — дроп или торговля.',
            upgrade: 'Не в приоритете; следи, чтобы хватало духа на Вестник пепла + Берсерк (60 духа).',
            replace: 'Нет духа или камня — не включай; сначала огонь-рез 75%+ и лич жизни.',
            budget: false
          },
          {
            skill: 'Клич предков',
            tag: 'по готовности · 100 славы · с 54 ур.',
            role: 'За 100 славы (копится, когда поджигаешь врагов): на 8 сек — воплощение Каома; шаги вызывают Вулканический шаг, удары подпитываются предками, удары ближнего боя вызывают Извержение вулкана.',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень умения 13 ур. — награда «Тёмные туманы» (Акт 4, 13 ур.) или дроп/торговля; нужен 52 ур.',
            upgrade: 'По желанию; не в приоритете.',
            replace: 'Необязателен — просто не ставь, если не хватает места или внимания.',
            budget: false
          },
          {
            skill: 'Песчаный взрыв',
            tag: 'по готовности · 100 славы · с 54 ур.',
            role: 'За 100 славы (копится от попаданий атаками): песчаный диск на 10 сек вокруг тебя, бьёт врагов каждые 0.15 сек; повторное использование продлевает диск.',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень умения 13 ур. — награда «Тёмные туманы» (Акт 4, 13 ур.) или дроп/торговля; нужен 52 ур.',
            upgrade: 'По желанию; не в приоритете.',
            replace: 'Необязателен — просто не ставь.',
            budget: false
          },
          {
            skill: 'Наскок',
            tag: '3-й набор · молот · с 54 ур.',
            role: 'Прыжок с молотом (булавой) в указанное место: урон по площади и отбрасывание; для мобильности.',
            sups: [],
            noSup: 'Поддержек нет.',
            from: 'Камень умения 7 ур. — награда «След Порчи» (Акт 2, 7 ур.) или дроп/торговля; нужен молот (одноручная или двуручная булава) и 3-й набор оружия (его открывает Manifold Master).',
            upgrade: 'Не в приоритете.',
            replace: 'Нет молота или 3-го набора — не ставь; мобильность даёт Адский шаг.',
            budget: false
          }
        ]
      }
    ],

    sets: [
      {
        kicker: 'Сет 1',
        title: 'Меч под Вихрь',
        text: 'Два одноручных меча или один двуручный — Вихрь работает и так, и так. Здесь же: Проводящий клинок, Отдающиеся удары, Песчаный взрыв; на старте — Окровавленный клинок, Заряженный разрез, Удар мечом (одноручный).'
      },
      {
        kicker: 'Сет 2',
        title: 'Двуруч под Разрубатель миров',
        text: 'Двуручный меч: с 41 ур. — Разрубатель миров; с 54 ур. — Жертва Оро (уникальный двуручный меч) и Адский шаг. До 41 ур. сюда можно поставить баклер с Парированием (опция).'
      },
      {
        kicker: 'Сет 3',
        title: 'Молот под Наскок',
        text: 'Одноручная или двуручная булава (молот). Открывается восхождением «Мастер оружия» → Manifold Master; в билде — с 54 ур. для Наскока.'
      }
    ],

    setsNote: 'Кличи, Кровавый угар, Вестник пепла и Берсерк к набору не привязаны — работают с любым оружием в руках.',

    rules: [
      'Жестокость — не на Вихрь. Она даёт +25% физ. урона, но режет стихийный урон на 50% (вдвое); в билде её ставят только на физический «Разрубатель миров» до 54 ур.',
      'С Властью молний не бери на меч добавленный огонь или холод: сама Власть молний даёт 25% урона молнией и режет огонь и холод на 50%, так что добавленный урон на мече пропадёт впустую.',
      'Поддержки — под тип урона и теги навыка: Жестокость и Тяжёлый замах — физическим ударам, Стихийное оружие — стихийным (Адский шаг), Разрастание I — канальным и поддерживаемым (Вихрь, Разрубатель миров), Свирепость и Быстрые атаки — атакам ближнего боя. Два камня одной категории на один навык не поставить.',
      'Отдающиеся удары и Кровавый угар — только на боссов и редких: «Отдающиеся» тратят все заряды ярости, а перезарядка долгая. На мобах бей Вихрём или Адским шагом.',
      'Поток Ракиаты — с 65 ур. (династический, падает с Маноки); до этого на Адский шаг ставь Власть огня или Стихийное оружие I. И не жми Адский шаг на полном Жертвенном пламени при низком огонь-резе: 400 огня за каждый заряд.'
    ],

    sourceNote: 'Источники: poe2db.tw/ru — описания камней и поддержек, награды за квесты 1.0, «Жертва Оро», династические поддержки, «Призма камнереза»; гайды: pathofexile2guide.com (прокачка Дуэлянта 1.0), poebuilds.cc (Perra Gaming, 1.0), Mobalytics (Ulfhednar — список билда). Где точной цифры не было — написано словами.'
  };

  /* ======================= DOM ======================= */
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function addFact(dl, label, text, budget) {
    var wrap = el('div', 'gg-fact');
    wrap.appendChild(el('dt', null, label));
    var dd = doc.createElement('dd');
    if (budget) dd.appendChild(el('span', 'gg-budget', 'бюджетная замена'));
    dd.appendChild(doc.createTextNode(text));
    wrap.appendChild(dd);
    dl.appendChild(wrap);
  }

  function buildCard(c) {
    var card = el('article', 'gg-card');

    var head = el('header', 'gg-card-head');
    head.appendChild(el('h4', 'gg-skill', c.skill));
    if (c.tag) head.appendChild(el('span', 'tag gg-tag', c.tag));
    card.appendChild(head);

    if (c.role) card.appendChild(el('p', 'gg-role', c.role));

    var sups = el('div', 'gg-sups');
    sups.appendChild(el('div', 'gg-sups-title', 'Поддержки'));
    if (c.sups && c.sups.length) {
      var ul = el('ul', 'gg-sup-list');
      c.sups.forEach(function (s) {
        var li = doc.createElement('li');
        li.appendChild(el('b', null, s.name));
        li.appendChild(doc.createTextNode(' — ' + s.text));
        ul.appendChild(li);
      });
      sups.appendChild(ul);
    } else {
      sups.appendChild(el('p', 'gg-sup-none', c.noSup || 'Поддержек нет.'));
    }
    card.appendChild(sups);

    var dl = el('dl', 'gg-facts');
    addFact(dl, 'Откуда взять', c.from);
    addFact(dl, 'Что апать первым', c.upgrade);
    addFact(dl, 'Чем заменить', c.replace, c.budget);
    card.appendChild(dl);

    return card;
  }

  function buildSources() {
    var wrap = el('div', 'gg-scroll');
    wrap.setAttribute('tabindex', '0');
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Где брать камни');
    var table = el('table', 'gg-table');
    var thead = doc.createElement('thead');
    var tr = doc.createElement('tr');
    var th1 = el('th', null, 'Вид камня'); th1.scope = 'col';
    var th2 = el('th', null, 'Где взять (1.0)'); th2.scope = 'col';
    tr.appendChild(th1); tr.appendChild(th2); thead.appendChild(tr); table.appendChild(thead);
    var tbody = doc.createElement('tbody');
    DATA.sources.forEach(function (row) {
      var r = doc.createElement('tr');
      var th = el('th', null, row.kind); th.scope = 'row';
      r.appendChild(th);
      r.appendChild(el('td', null, row.where));
      tbody.appendChild(r);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function buildPanel() {
    var panel = el('section', 'slot-panel gg-panel');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', 'gg-title');

    var head = el('div', 'sec-head');
    var h2 = el('h2', null, 'Сборка камней');
    h2.id = 'gg-title';
    head.appendChild(h2);
    head.appendChild(el('span', 'meta', 'какие камни, что делают, где взять'));
    panel.appendChild(head);

    var details = el('details', 'gg-details');
    var summary = doc.createElement('summary');
    summary.appendChild(el('span', 'gg-sum-main', 'Камни по фазам, наборам и правилам'));
    summary.appendChild(doc.createTextNode(' '));
    summary.appendChild(el('span', 'gg-sum-sub', 'навыки, поддержки, источники'));
    details.appendChild(summary);

    var body = el('div', 'gg-body');
    body.appendChild(el('p', 'gg-lead', DATA.lead));

    /* поиск */
    var tools = el('div', 'gg-tools');
    var input = doc.createElement('input');
    input.type = 'search';
    input.className = 'gg-search';
    input.id = 'gg-search';
    input.placeholder = 'Поиск: Вихрь, Разрастание, Адский шаг…';
    input.setAttribute('aria-label', 'Поиск по камням и поддержкам');
    input.autocomplete = 'off';
    var count = el('span', 'gg-count');
    count.setAttribute('aria-live', 'polite');
    tools.appendChild(input);
    tools.appendChild(count);
    body.appendChild(tools);

    /* где брать камни */
    var srcHead = el('h3', 'kicker gg-kicker', 'Где брать камни');
    body.appendChild(srcHead);
    body.appendChild(buildSources());

    /* фазы */
    var cardEntries = [];
    var phaseEntries = [];
    DATA.phases.forEach(function (ph) {
      var section = el('section', 'gg-phase');
      section.setAttribute('data-phase', ph.id);
      var h3 = el('h3', 'kicker gg-kicker');
      h3.appendChild(doc.createTextNode(ph.title + ' '));
      h3.appendChild(el('span', 'gg-range', ph.range));
      section.appendChild(h3);
      if (ph.note) section.appendChild(el('p', 'gg-phase-note', ph.note));

      var cards = el('div', 'gg-cards');
      var entries = [];
      ph.cards.forEach(function (c) {
        var card = buildCard(c);
        cards.appendChild(card);
        var entry = { el: card, skill: c.skill };
        entries.push(entry);
        cardEntries.push(entry);
      });
      section.appendChild(cards);
      body.appendChild(section);
      phaseEntries.push({ el: section, cards: entries });
    });

    /* наборы оружия */
    body.appendChild(el('h3', 'kicker gg-kicker', 'Наборы оружия'));
    var setsGrid = el('div', 'gg-sets-grid');
    DATA.sets.forEach(function (s) {
      var box = el('div', 'gg-set');
      box.appendChild(el('div', 'gg-set-kicker', s.kicker));
      box.appendChild(el('h4', 'gg-set-title', s.title));
      box.appendChild(el('p', 'gg-set-text', s.text));
      setsGrid.appendChild(box);
    });
    body.appendChild(setsGrid);
    body.appendChild(el('p', 'gg-set-note', DATA.setsNote));

    /* правила */
    body.appendChild(el('h3', 'kicker gg-kicker', 'Правила'));
    var ol = el('ol', 'gg-rules');
    DATA.rules.forEach(function (r) { ol.appendChild(el('li', null, r)); });
    body.appendChild(ol);

    body.appendChild(el('p', 'gg-src', DATA.sourceNote));

    details.appendChild(body);
    panel.appendChild(details);

    /* фильтр */
    function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е'); }
    function applyFilter() {
      var tokens = norm(input.value.trim()).split(/\s+/).filter(Boolean);
      var shown = 0, total = cardEntries.length;
      cardEntries.forEach(function (c) {
        var txt = norm(c.el.textContent);
        var ok = tokens.every(function (t) { return txt.indexOf(t) >= 0; });
        c.el.hidden = !ok;
        if (ok) shown++;
      });
      phaseEntries.forEach(function (p) {
        var vis = 0;
        p.cards.forEach(function (c) { if (!c.el.hidden) vis++; });
        p.el.hidden = (vis === 0);
      });
      if (!tokens.length) count.textContent = 'Карточек: ' + total + ' · фаз: ' + phaseEntries.length;
      else if (shown === 0) count.textContent = 'Ничего не найдено — попробуй другое название';
      else count.textContent = 'Найдено карточек: ' + shown + ' из ' + total;
    }
    input.addEventListener('input', applyFilter);
    input.addEventListener('search', applyFilter);
    applyFilter();

    return { panel: panel, details: details, input: input, applyFilter: applyFilter };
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
    var built = buildPanel();
    slot.appendChild(built.panel);
    window.GemsGuide = {
      panel: built.panel,
      details: built.details,
      input: built.input,
      data: DATA,
      applyFilter: built.applyFilter
    };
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
