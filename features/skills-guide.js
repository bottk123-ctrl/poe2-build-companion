/* features/skills-guide.js — панель «Гайд: умения и поддержки» для трекера
 * «Дуэлянт — журнал прокачки» (Path of Exile 2, 1.0, русский клиент).
 *
 * Что это: полный справочник по умениям билда «Дуэлянт — Жертва Оро» и камням
 * поддержки к ним. Монтируется в #slot-tools (appendChild) как .slot-panel.
 * Внутри — свёрнутый <details class="sg-details"> с 4 вкладками:
 *   1) «Умения» — карточки-аккордеоны: что делает, как применять, поддержки
 *      из билда с эффектами и пометками, чем заменить, набор оружия, когда взять;
 *   2) «Поддержки» — справочник всех уникальных поддержек из builds/duelist-oro.js
 *      (sup[] по всем этапам), поиск-фильтр, бюджетные замены;
 *   3) «Связки по этапам» — 1–22, 23–40, 41–53, 54+: навыки и поддержки, что
 *      апать первым, набор оружия;
 *   4) «Правила» — 7 коротких правил связок и прокачки камней.
 *
 * Источник фактов: features/gems-guide.js («Сборка камней», сверено с poe2db.tw/ru),
 * builds/duelist-oro.js (skills, sup, when, priority, how, ROTATIONS). Цифры не
 * выдуманы: где точной цифры нет — написано словами. Тексты не противоречат
 * «Сборке камней».
 *
 * Стили встроены (id skills-guide-style, префикс sg-), внешних зависимостей и
 * сетевых запросов нет. Контент статичный, от BuildApp не зависит — при смене
 * билда панель остаётся на месте. Весь DOM строится через createElement и
 * textContent, без innerHTML. Подключается после app.js.
 */
(function () {
  'use strict';

  var doc = document;
  var PANEL_ID = 'skills-guide';
  var STYLE_ID = 'skills-guide-style';

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.sg-panel{position:relative;overflow:hidden}',
    '.sg-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent)}',
    '.sg-panel .sec-head{margin-bottom:4px}',
    '.sg-panel .sec-head .meta{white-space:normal}',
    '.sg-panel [hidden]{display:none!important}',

    /* внешний details / summary */
    '.sg-details{border-top:1px solid var(--line);margin-top:2px}',
    '.sg-details > summary{display:flex;align-items:center;flex-wrap:wrap;gap:2px 8px;padding:11px 2px 10px 0;cursor:pointer;list-style:none;outline:none;border-radius:2px;color:var(--ink);user-select:none}',
    '.sg-details > summary::-webkit-details-marker{display:none}',
    '.sg-details > summary::marker{content:""}',
    '.sg-details > summary::before{content:"";flex:none;width:6px;height:6px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.sg-details[open] > summary::before{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.sg-details > summary::after{content:"";flex:none;width:8px;height:8px;margin:0 5px 0 auto;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.sg-details[open] > summary::after{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.sg-details > summary:hover .sg-sum-title{color:#f0c987}',
    '.sg-details > summary:hover::after{border-color:var(--ember)}',
    '.sg-details > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.sg-sum-title{flex:0 1 auto;min-width:0;font:400 16px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:break-word}',
    '.sg-sum-dot{flex:none;color:var(--mute);font-size:12.5px;line-height:1.4}',
    '.sg-sum-sub{flex:0 1 auto;min-width:0;color:var(--mute);font-size:12.5px;line-height:1.4}',

    /* тело */
    '.sg-body{padding:2px 0 4px;min-width:0}',
    '.sg-lead{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:88ch}',

    /* вкладки-чипы */
    '.sg-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:0 0 14px}',
    '.sg-tab{display:inline-flex;align-items:baseline;gap:6px;min-width:0;padding:7px 12px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:500 13px/1.25 var(--f-body);cursor:pointer;font-family:inherit;text-align:left;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.sg-tab:hover{border-color:var(--ember);color:var(--ink)}',
    '.sg-tab[aria-selected="true"]{border-color:rgba(255,138,61,.65);color:var(--ember);background:linear-gradient(180deg,rgba(255,138,61,.15),rgba(255,138,61,.03));box-shadow:inset 0 0 0 1px rgba(255,138,61,.08)}',
    '.sg-tab:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.sg-tab-n{flex:none;font:600 11px/1.4 var(--f-body);color:var(--mute);letter-spacing:.02em;font-variant-numeric:tabular-nums}',
    '.sg-tab[aria-selected="true"] .sg-tab-n{color:var(--brass)}',
    '.sg-tabpanel{min-width:0}',
    '.sg-tab-lead{margin:0 0 10px;color:var(--mute);font-size:12.5px;line-height:1.45;max-width:88ch}',

    /* карточки умений (аккордеоны) */
    '.sg-cards{display:flex;flex-direction:column;gap:7px}',
    '.sg-card{min-width:0;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410 0%,#17120e 100%);overflow-wrap:anywhere}',
    '.sg-card[open]{border-color:var(--line-2)}',
    '.sg-card > summary{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 9px;padding:9px 12px;cursor:pointer;list-style:none;outline:none;border-radius:3px}',
    '.sg-card > summary::-webkit-details-marker{display:none}',
    '.sg-card > summary::marker{content:""}',
    '.sg-card > summary::before{content:"";flex:none;align-self:center;width:6px;height:6px;border-right:1.5px solid var(--mute);border-bottom:1.5px solid var(--mute);transform:rotate(-45deg);transition:transform .16s ease,border-color .15s ease}',
    '.sg-card[open] > summary::before{transform:rotate(45deg);border-color:var(--ember)}',
    '.sg-card > summary:hover .sg-card-name{color:#f0c987}',
    '.sg-card > summary:hover::before{border-color:var(--ember)}',
    '.sg-card > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.sg-card-name{min-width:0;font:400 15.5px/1.3 var(--f-display);color:var(--ink);letter-spacing:.01em}',
    '.sg-card-tag{flex:none;white-space:normal;font-size:11.5px;padding:0 6px}',
    '.sg-card-when{margin-left:auto;color:var(--mute);font-size:12px;line-height:1.4;white-space:nowrap}',
    '.sg-card-body{display:flex;flex-direction:column;gap:5px;padding:1px 12px 12px 26px;min-width:0}',
    '.sg-sec-title{margin:5px 0 0;font:600 10.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--brass)}',
    '.sg-text{margin:0;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:90ch}',
    '.sg-sup-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}',
    '.sg-sup-list li{position:relative;padding-left:12px;color:var(--ink-dim);font-size:13px;line-height:1.45;min-width:0}',
    '.sg-sup-list li::before{content:"";position:absolute;left:1px;top:.58em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.sg-sup-list b{color:var(--ink);font-weight:600}',
    '.sg-mark{display:inline-block;margin:0 5px 0 3px;padding:0 5px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--mute);font:600 10px/1.6 var(--f-body);letter-spacing:.02em;white-space:nowrap;vertical-align:1px}',
    '.sg-mark--must{color:var(--ok);border-color:rgba(143,191,106,.45);background:rgba(143,191,106,.08)}',
    '.sg-mark--opt{color:var(--brass);border-color:rgba(217,178,106,.4);background:rgba(217,178,106,.06)}',
    '.sg-mark--choice{color:#ffd2b0;border-color:rgba(255,138,61,.45);background:rgba(255,138,61,.08)}',
    '.sg-none{margin:0;color:var(--mute);font-size:13px;line-height:1.42}',

    /* факты в карточках */
    '.sg-facts{display:flex;flex-direction:column;gap:6px;margin:5px 0 0;padding-top:8px;border-top:1px solid var(--line)}',
    '.sg-fact{margin:0;min-width:0}',
    '.sg-fact dt{font:600 10.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--mute);margin-bottom:1px}',
    '.sg-fact dd{margin:0;color:var(--ink-dim);font-size:13px;line-height:1.45}',

    /* вкладка «Поддержки» */
    '.sg-sup-tools{display:flex;flex-wrap:wrap;align-items:center;gap:7px 12px;margin:0 0 12px}',
    '.sg-search{flex:1 1 240px;min-width:0;max-width:380px;padding:8px 11px;border:1px solid var(--line-2);border-radius:2px;background:#14100c;color:var(--ink);font:400 13.5px/1.3 var(--f-body);caret-color:var(--ember)}',
    '.sg-search::placeholder{color:var(--mute);opacity:.85}',
    '.sg-search:hover{border-color:#5c4937}',
    '.sg-search:focus-visible{outline:2px solid var(--ember);outline-offset:1px;border-color:var(--ember)}',
    '.sg-count{color:var(--mute);font-size:12.5px;line-height:1.35}',
    '.sg-sup-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-items:start}',
    '.sg-sup-card{position:relative;min-width:0;padding:11px 12px 11px 15px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410 0%,#17120e 100%);overflow-wrap:anywhere}',
    '.sg-sup-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;border-radius:3px 0 0 3px;background:linear-gradient(180deg,var(--brass) 0%,rgba(217,178,106,.3) 55%,rgba(217,178,106,.08) 100%)}',
    '.sg-sup-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 8px}',
    '.sg-sup-name{margin:0;font:400 15px/1.25 var(--f-display);letter-spacing:.01em;color:var(--ink);min-width:0}',
    '.sg-sup-tag{flex:none;white-space:normal;font-size:11px;padding:0 6px}',
    '.sg-sup-facts{display:flex;flex-direction:column;gap:6px;margin:7px 0 0;padding-top:7px;border-top:1px dashed var(--line)}',
    '.sg-sup-facts .sg-fact dd{font-size:12.5px}',
    '.sg-sup-facts .sg-sup-what{font-size:13px;color:var(--ink-dim)}',
    '.sg-empty{margin:0 0 12px;padding:10px 12px;border:1px dashed var(--line-2);border-radius:3px;color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.sg-subs{margin-top:16px;padding-top:10px;border-top:1px solid var(--line)}',
    '.sg-subs .kicker{margin:0 0 6px}',
    '.sg-subs-note{margin:0 0 8px;color:var(--mute);font-size:12.5px;line-height:1.45;max-width:88ch}',
    '.sg-subs-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}',
    '.sg-subs-list li{position:relative;padding-left:12px;color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.sg-subs-list li::before{content:"";position:absolute;left:1px;top:.58em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.sg-subs-list b{color:var(--ink);font-weight:600}',

    /* таймлайн */
    '.sg-timeline{display:flex;flex-direction:column;gap:10px}',
    '.sg-stage{position:relative;min-width:0;padding:12px 14px 12px 17px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#1a1410 0%,#17120e 100%);overflow-wrap:anywhere}',
    '.sg-stage::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;border-radius:3px 0 0 3px;background:linear-gradient(180deg,var(--ember) 0%,rgba(217,98,31,.45) 55%,rgba(217,98,31,.12) 100%)}',
    '.sg-stage-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}',
    '.sg-stage-range{flex:none;padding:1px 8px;border:1px solid rgba(255,138,61,.5);border-radius:2px;background:rgba(255,138,61,.1);color:var(--ember);font:400 13px/1.55 var(--f-display);letter-spacing:.02em;white-space:nowrap}',
    '.sg-stage-title{margin:0;font:400 16px/1.25 var(--f-display);color:var(--ink);letter-spacing:.01em;min-width:0}',
    '.sg-stage-sub{margin:3px 0 0;color:var(--mute);font-size:12px;line-height:1.4}',
    '.sg-stage-note{margin:7px 0 0;color:var(--ink-dim);font-size:13px;line-height:1.48;max-width:90ch}',
    '.sg-stage-block{margin-top:9px;padding-top:8px;border-top:1px dashed var(--line)}',
    '.sg-stage-label{margin:0 0 4px;font:600 10.5px/1.3 var(--f-body);letter-spacing:.07em;text-transform:uppercase;color:var(--brass)}',
    '.sg-stage-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}',
    '.sg-stage-list li{position:relative;padding-left:12px;color:var(--ink-dim);font-size:13px;line-height:1.45}',
    '.sg-stage-list li::before{content:"";position:absolute;left:1px;top:.58em;width:4px;height:4px;background:var(--line-2);transform:rotate(45deg)}',
    '.sg-stage-list b{color:var(--ink);font-weight:600}',

    /* правила */
    '.sg-rules{list-style:none;margin:0;padding:0;counter-reset:sg-rule;display:flex;flex-direction:column;gap:8px}',
    '.sg-rules li{counter-increment:sg-rule;position:relative;padding:9px 12px 9px 40px;border:1px solid var(--line);border-radius:3px;background:#16110e;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:92ch;overflow-wrap:anywhere}',
    '.sg-rules li::before{content:counter(sg-rule);position:absolute;left:11px;top:10px;width:19px;height:19px;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,138,61,.45);border-radius:2px;background:#1b140f;color:#ffd2b0;font:400 11px/1 var(--f-display)}',

    /* источники */
    '.sg-src{margin:14px 0 0;padding-top:10px;border-top:1px solid var(--line);color:var(--mute);font-size:12px;line-height:1.45;max-width:92ch}',

    /* адаптив */
    '@media (max-width:900px){.sg-panel.slot-panel{padding:18px 16px}.sg-sup-grid{grid-template-columns:1fr}}',
    '@media (max-width:560px){',
    '  .sg-sum-title{font-size:14.5px}',
    '  .sg-sum-dot{display:none}',
    '  .sg-tab{padding:7px 10px;font-size:12.5px}',
    '  .sg-card > summary{padding:9px 10px}',
    '  .sg-card-name{font-size:14.5px}',
    '  .sg-card-when{margin-left:0;white-space:normal}',
    '  .sg-card-body{padding:1px 10px 11px 12px}',
    '  .sg-stage{padding:11px 11px 11px 14px}',
    '  .sg-stage-title{font-size:15px}',
    '  .sg-sup-card{padding:10px 10px 10px 13px}',
    '  .sg-rules li{padding:8px 10px 8px 37px;font-size:13px}',
    '}',
    '@media (prefers-reduced-motion:reduce){.sg-details > summary::before,.sg-details > summary::after,.sg-card > summary::before{transition:none}}'
  ].join('\n');

  /* ======================= ДАННЫЕ: ПОДДЕРЖКИ ======================= */
  /* effect — 1 строка для списка в карточке умения; what — 1–2 строки в справочнике;
   * skills — к каким навыкам (из билда); notes — предупреждения и замены.
   * Все формулировки и цифры — из features/gems-guide.js и builds/duelist-oro.js. */
  var SUPPORTS = [
    {
      name: 'Свирепость I',
      tag: 'поддержка 1 ур.',
      effect: '3 свирепости за каждое попадание в ближнем бою.',
      what: 'Даёт 3 свирепости за каждое попадание в ближнем бою. Свирепость поглощает Кровавый угар, превращая её в заряды ярости; на 54+ её эффект усиливает Берсерк.',
      skills: 'Окровавленный клинок, Вихрь, Проводящий клинок.',
      notes: 'Нет Свирепости I → Вампиризм (для Окровавленного клинка) или Стихийное оружие I (для Проводящего клинка). С 54 ур. свирепость также даёт Свирепый клич и оберег Избранник Нгамаху.'
    },
    {
      name: 'Быстрые атаки I',
      tag: 'поддержка 1 ур.',
      effect: '+15% к скорости атаки.',
      what: '+15% к скорости атаки — базовая поддержка атак ближнего боя на старте и для Проводящего клинка.',
      skills: 'Окровавленный клинок, Заряженный разрез, Вихрь (на 22–30 ур.), Проводящий клинок; Удар мечом (опция).',
      notes: 'На Вихре с 31 ур. её сменяют Зов предков I и Бой вплотную I. Нет Быстрых атак I → Стихийное оружие I (для Заряженного разреза и Проводящего клинка) или свободный слот.'
    },
    {
      name: 'Власть молний',
      tag: 'поддержка 1 ур.',
      effect: '25% урона добавляется молнией, но огонь и холод на 50% слабее.',
      what: '25% урона добавляется молнией, но огонь и холод на 50% слабее. Главная поддержка Заряженного разреза до Вихря.',
      skills: 'Заряженный разрез (до Вихря).',
      notes: 'С Властью молний не бери на меч добавленный огонь или холод — этот урон пропадёт впустую. Нет Власти молний → Стихийное оружие I (+20% стихийного урона атаками).'
    },
    {
      name: 'Неутомимость',
      tag: 'поддержка 1 ур.',
      effect: 'Усиленные криком атаки с 25% шансом не расходуют счётчик улучшенных атак.',
      what: 'Усиленные криком атаки с 25% шансом не расходуют счётчик улучшенных атак — продлевает усиления Устрашения и Клича преисподней.',
      skills: 'Устрашение, Клич преисподней.',
      notes: 'Для Устрашения — единственная поддержка. Для Отдающихся ударов может быть заменой Возвышенным зарядам (25% шанс не учесть усиленную атаку).'
    },
    {
      name: 'Разрастание I',
      tag: 'поддержка 1 ур.',
      effect: '+10% урона за каждую секунду поддержания, максимум +40%.',
      what: '+10% урона за каждую секунду поддержания, максимум +40%. Работает на канальных и поддерживаемых навыках — Вихре и Разрубателе миров.',
      skills: 'Вихрь, Разрубатель миров.',
      notes: 'Нет Разрастания I → Вампиризм (на Вихрь) или Средоточие (на Разрубатель миров). Если попадётся Разрастание II — ставь старшую версию.'
    },
    {
      name: 'Зов предков I',
      tag: 'поддержка 4 ур. · предмет 45 ур.',
      effect: 'Раз в 5 сек подпитка предков: обычные удары зовут двух духов-эхо, остальные умения бьют на 30% сильнее в области +25%.',
      what: 'Раз в 5 сек подпитка предков: обычные удары зовут двух духов-эхо, остальные умения бьют на 30% сильнее в области +25%.',
      skills: 'Вихрь (с 31 ур.), Разрубатель миров.',
      notes: 'На 54+ его сменяет Зов предков II (раз в 3 сек) на Адском шаге. Нет Зова предков I → Вампиризм.'
    },
    {
      name: 'Бой вплотную I',
      tag: 'поддержка 3 ур. · предмет 33 ур.',
      effect: '+20% урона от атак по врагам в радиусе 1 м; к 3.5 м бонус падает до нуля.',
      what: '+20% урона от атак по врагам в радиусе 1 м; к 3.5 м бонус падает до нуля. Награда за бой в упор — для Вихря с 31 ур.',
      skills: 'Вихрь (с 31 ур.).',
      notes: 'На 54+ улучшается до Боя вплотную II (+30%) на Адском шаге. Нет Боя вплотную I → Вампиризм или свободный слот.'
    },
    {
      name: 'Разбивающее парирование',
      tag: 'поддержка 1 ур.',
      effect: 'Парирование также разрушает броню врага (тем сильнее, чем выше уровень камня).',
      what: 'Парирование также разрушает броню врага (тем сильнее, чем выше уровень камня).',
      skills: 'Парирование (опция, с баклером или тарджетом во 2-м наборе).',
      notes: 'Имеет смысл только вместе с Парированием; без баклера или тарджета связка не работает.'
    },
    {
      name: 'Устойчивость I',
      tag: 'поддержка 1 ур.',
      effect: '+50% к порогу оглушения, пока держишь навык.',
      what: '+50% к порогу оглушения, пока держишь навык — защитная поддержка Парирования.',
      skills: 'Парирование (опция).',
      notes: 'Для Парирования: пока держишь блок, оглушить сложнее.'
    },
    {
      name: 'Тяжёлый замах',
      tag: 'поддержка 4 ур. · предмет 45 ур.',
      effect: '+35% физического урона в ближнем бою, но −10% скорости атаки.',
      what: '+35% физического урона в ближнем бою, но −10% скорости атаки. Только под физический урон — Разрубатель миров.',
      skills: 'Разрубатель миров.',
      notes: 'Нет Тяжёлого замаха → Средоточие.'
    },
    {
      name: 'Жестокость',
      tag: 'поддержка 1 ур.',
      effect: '+25% урона как дополнительный физический, но на 50% меньше стихийного урона.',
      what: '+25% урона как дополнительный физический, но на 50% меньше стихийного урона. В билде — только на физический Разрубатель миров до 54 ур.',
      skills: 'Разрубатель миров (в билде — Жестокость / Власть хаоса, на выбор в 4-м слоте).',
      notes: 'Нельзя на Вихрь: режет стихийный урон вдвое. В билде — только на физический Разрубатель миров до 54 ур. Нет Жестокости → Власть хаоса или Средоточие.'
    },
    {
      name: 'Власть хаоса',
      tag: 'поддержка 3 ур. · предмет 33 ур.',
      effect: '+20% урона как дополнительный хаос, расходует больше маны.',
      what: '+20% урона как дополнительный хаос, расходует больше маны. Альтернатива Жестокости в 4-м слоте Разрубателя миров.',
      skills: 'Разрубатель миров (в билде — Жестокость / Власть хаоса, альтернатива в 4-м слоте).',
      notes: 'Ставь, если нет Жестокости; следи за маной — расход выше.'
    },
    {
      name: 'Зов предков II',
      tag: 'поддержка 5 ур. · предмет 55 ур.',
      effect: 'Подпитка предков раз в 3 сек (у I — раз в 5 сек): духи-эхо для обычных ударов, остальным умениям +30% урона и +25% области.',
      what: 'Подпитка предков раз в 3 сек (у I — раз в 5 сек): духи-эхо для обычных ударов, остальным умениям +30% урона и +25% области. Старшая версия Зова предков I для Адского шага.',
      skills: 'Адский шаг.',
      notes: 'Нет Зова предков II → Зов предков I (раз в 5 сек).'
    },
    {
      name: 'Бой вплотную II',
      tag: 'поддержка 5 ур. · предмет 55 ур.',
      effect: '+30% урона от атак по врагам в радиусе 1 м; к 3.5 м бонус падает до нуля.',
      what: '+30% урона от атак по врагам в радиусе 1 м; к 3.5 м бонус падает до нуля. Старшая версия Боя вплотную I для Адского шага.',
      skills: 'Адский шаг.',
      notes: 'Нет Боя вплотную II → Бой вплотную I (+20%).'
    },
    {
      name: 'Стихийное оружие II',
      tag: 'поддержка 2 ур. · предмет 16 ур.',
      effect: '+25% стихийного урона атаками.',
      what: '+25% стихийного урона атаками. Под огненный Адский шаг; старшая версия Стихийного оружия I (+20%).',
      skills: 'Адский шаг (огненный урон).',
      notes: 'Нет Стихийного оружия II → Стихийное оружие I (+20%). На старте Стихийное оружие I — замена Власти молний или Быстрых атак I.'
    },
    {
      name: 'Поток Ракиаты',
      tag: 'династический · 65 ур.',
      effect: 'Удары считают сопротивление стихиям врага противоположным (низкий резист работает как высокий).',
      what: 'Удары считают сопротивление стихиям врага противоположным (низкий резист работает как высокий). Династический камень для Адского шага.',
      skills: 'Адский шаг (с 65 ур.).',
      notes: 'Династический камень поддержки: нужен 65 ур., не из неогранённых; падает с Маноки, избранного (босс карты, эндгейм) или торговля. До 65 ур. → Власть огня (+25% урона как дополнительный огонь; холод и молния на 50% слабее — для огненного Адского шага не минус) или Стихийное оружие I.'
    },
    {
      name: 'Возвышенные заряды',
      tag: 'поддержка 2 ур. · предмет 16 ур.',
      effect: 'Преимущества поглощаемых зарядов с 25% шансом удваиваются.',
      what: 'Преимущества поглощаемых зарядов с 25% шансом удваиваются — усиливает Отдающиеся удары.',
      skills: 'Отдающиеся удары.',
      notes: 'Для Отдающихся ударов: перед боссом нужны заряды ярости (Кровавый угар, Жертва Оро). Нет Возвышенных зарядов → Неутомимость или один Постоянный заряд.'
    },
    {
      name: 'Постоянный заряд',
      tag: 'поддержка 1 ур.',
      effect: '25% шанс не потратить заряды при поглощении, но эффект считается полученным.',
      what: '25% шанс не потратить заряды при поглощении, но эффект считается полученным — шанс сохранить заряды ярости для Отдающихся ударов.',
      skills: 'Отдающиеся удары.',
      notes: 'Работает в паре с Возвышенными зарядами: иногда заряды ярости остаются после удара.'
    },
    {
      name: 'Отдающийся крик',
      tag: 'поддержка 4 ур. · предмет 45 ур.',
      effect: 'Крик звучит эхом ещё 2 раза (задержка 1.3 сек, область +100% за отражение), но эффект слабее: −40% урона, враги считаются на 50% меньшего уровня угрозы; нужен забег 10 м.',
      what: 'Крик звучит эхом ещё 2 раза (задержка 1.3 сек, область +100% за отражение), но эффект слабее: −40% урона, враги считаются на 50% меньшего уровня угрозы; нужен забег 10 м.',
      skills: 'Клич преисподней.',
      notes: 'Нет Отдающегося крика → свободный слот.'
    },
    {
      name: 'Свирепый клич',
      tag: 'поддержка 2 ур. · предмет 16 ур.',
      effect: 'Даёт 4 свирепости за каждые 5 уровней угрозы врагов в радиусе.',
      what: 'Даёт 4 свирепости за каждые 5 уровней угрозы врагов в радиусе — источник свирепости для Кровавого угара и Отдающихся ударов.',
      skills: 'Клич преисподней.',
      notes: 'Нет Свирепого клича → свирепость с ударов (Свирепость I) и с Избранника Нгамаху.'
    },
    {
      name: 'Эффективность II',
      tag: 'поддержка 4 ур. · предмет 45 ур.',
      effect: 'Умение тратит на 40% меньше маны; нельзя ставить на умения, удерживающие дух.',
      what: 'Умение тратит на 40% меньше маны; нельзя ставить на умения, удерживающие дух. Для Клича преисподней, чтобы хватало маны.',
      skills: 'Клич преисподней.',
      notes: 'Нельзя ставить на ауры и усиления на духе (Вестник пепла, Берсерк, Знамя войны). Нет Эффективности II → Эффективность I (слабее) или следи за маной.'
    }
  ];

  var SUP_MAP = {};
  SUPPORTS.forEach(function (s) { SUP_MAP[s.name] = s; });

  /* Бюджетные замены из «Сборки камней» — не входят в счёт 21 поддержки билда. */
  var SUBS = [
    { name: 'Вампиризм', text: 'Раз в 6 сек: +30% физ. урона и похищение 30% физ. урона в здоровье. Замена Свирепости I (Окровавленный клинок), Зова предков I, Боя вплотную I и Разрастания I (Вихрь), Зова предков I (Разрубатель миров).' },
    { name: 'Средоточие', text: '+30% урона по области, но область на 50% меньше. Поддержка Удара мечом; замена Жестокости, Тяжёлого замаха и Разрастания I на Разрубателе миров.' },
    { name: 'Стихийное оружие I', text: '+20% стихийного урона атаками. Замена Власти молний и Быстрых атак I на старте, Свирепости I и Быстрых атак I на Проводящем клинке, Стихийного оружия II на Адском шаге.' },
    { name: 'Власть огня', text: '+25% урона как дополнительный огонь, холод и молния на 50% слабее — для огненного Адского шага не минус. Замена Потока Ракиаты до 65 ур.' },
    { name: 'Эффективность I', text: 'Бюджетная замена Эффективности II — слабее; если нет и её, следи за маной (для Клича преисподней).' },
    { name: 'Разрастание II, Свирепость II, Быстрые атаки II', text: 'Старшие версии поддержек: если попадутся, ставь их вместо I (Вихрь, Разрубатель миров, старт).' }
  ];

  /* ======================= ДАННЫЕ: УМЕНИЯ ======================= */
  /* sups: name — ключ в SUP_MAP; label/effect/tone — для комбинированной строки
   * «Жестокость / Власть хаоса». tone: must (обязательно), opt (опционально),
   * choice (на выбор). */
  var SKILLS = [
    {
      name: 'Окровавленный клинок',
      tag: 'стойка',
      when: 'с 1 ур. (до 22–23 ур.)',
      priority: 'обязательно',
      what: 'Держишь кнопку — входишь в «Оружие наизготовку»; удар из стойки бьёт сильнее. Основа цикла до Вихря: стойка → Заряженный разрез.',
      how: 'Держи, чтобы войти в стойку, затем бей Заряженным разрезом; обновляй стойку, когда она кончилась. На 22+ — по желанию: войди в стойку перед толпой и крути Вихрь. На боссе с 6 ур. — после Устрашения.',
      sups: [
        { name: 'Свирепость I', mark: 'обязательно', tone: 'must' },
        { name: 'Быстрые атаки I', mark: 'обязательно', tone: 'must' }
      ],
      replace: 'Нет Свирепости I → Вампиризм (раз в 6 сек: +30% физ. урона и похищение 30% физ. урона в здоровье); нет Быстрых атак I → свободный слот, не критично.',
      set: 'Набор 1 — меч; на старте подходит и двуручный, и одноручный.'
    },
    {
      name: 'Заряженный разрез',
      tag: 'основной урон',
      when: 'с 1 ур., основной удар до Вихря',
      priority: 'обязательно',
      what: 'Секущий удар с шоком; из стойки — вращение с цепными молниями. Главный урон до 22–23 ур.',
      how: 'Основной удар из стойки по толпе и боссу. Перед боссом с 6 ур.: Устрашение → Окровавленный клинок → Заряженный разрез. Не бери на меч добавленный огонь или холод — с Властью молний он пропадёт впустую.',
      sups: [
        { name: 'Быстрые атаки I', mark: 'обязательно', tone: 'must' },
        { name: 'Власть молний', mark: 'обязательно', tone: 'must' }
      ],
      replace: 'Нет Власти молний → Стихийное оружие I (+20% стихийного урона атаками); нет Быстрых атак I → Стихийное оружие I (если Власть молний уже стоит) или свободный слот.',
      set: 'Набор 1 — меч.'
    },
    {
      name: 'Наступление',
      tag: 'движение',
      when: 'с первых уровней, по желанию',
      priority: 'по желанию',
      what: 'Рывок-выпад к врагу, копит оглушение; можно прервать другое умение.',
      how: 'Рывок к врагу или из-под удара; ману береги для Заряженного разреза. Можно не брать — опция для мобильности.',
      sups: [],
      noSup: 'Поддержек нет — ману береги для основного удара.',
      replace: 'Можно не брать — опция для мобильности.',
      set: 'Без привязки к набору — рывок работает с оружием в руках.'
    },
    {
      name: 'Удар мечом',
      tag: 'основной урон · опция',
      when: 'до 20 ур., опция для боссов',
      priority: 'опция',
      what: 'Удар мечом с ударной волной из стойки; нужен одноручный меч. По заметкам билда иногда убивает босса быстрее Заряженного разреза.',
      how: 'Попробуй на толстом боссе до 20 ур. вместо Заряженного разреза (связка: Окровавленный клинок → Удар мечом). Если не пользуешься — камни на него не трать.',
      sups: [
        { name: 'Средоточие', mark: 'опция', tone: 'opt', effect: '+30% урона по области, но область на 50% меньше.' },
        { name: 'Быстрые атаки I', mark: 'опция', tone: 'opt' }
      ],
      replace: 'Необязателен — бей Заряженным разрезом из стойки.',
      set: 'Набор 1 — только одноручный меч.'
    },
    {
      name: 'Знамя войны',
      tag: 'аура · дух',
      when: '6–13 ур. (или как первый камень духа), 30 духа',
      priority: 'опция',
      what: 'Первый камень духа на выбор: атаки копят славу, на 100 славы ставишь знамя (+25% урона от атак, +25% скорости атаки, +50% меткости на 10 сек). Сильнее по одной цели.',
      how: 'Бери вместо Вестника пепла, если нужен урон по одной цели (боссам); новичку проще Вестник пепла. Камень духа 4 ур. (предмет 11 ур.), нужен 10 ур. и 21 Сила.',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Нет Знамени войны → бери Вестник пепла (тоже 30 духа); на 54+ в билде — Вестник пепла.',
      set: 'Без привязки к набору — камень духа.'
    },
    {
      name: 'Устрашение',
      tag: 'крик',
      when: 'с 6 ур., на боссах',
      priority: 'по желанию',
      what: 'Крик перед ударом: пугает врагов и усиливает следующие атаки ближнего боя — они вызывают ударную волну.',
      how: 'Перед связкой на боссе: Устрашение → Окровавленный клинок → Заряженный разрез; с 31 ур. — между фазами вместе с Кровавым угаром. На мобов не трать.',
      sups: [
        { name: 'Неутомимость', mark: 'опционально', tone: 'opt' }
      ],
      replace: 'Нет Устрашения → пропусти, на боссах хватит стойки и Заряженного разреза; нет Неутомимости → свободный слот.',
      set: 'Без привязки к набору — крик работает с любым оружием.'
    },
    {
      name: 'Вихрь',
      tag: 'зачистка',
      when: 'с 22–23 ур.',
      priority: 'обязательно',
      what: 'Главная кнопка зачистки: держишь — крутишься, режешь всё вокруг и двигаешься. Канальный навык, тратит ману каждую секунду.',
      how: 'Держи кнопку в толпе и двигайся по кругу; следи за маной и не стой в телеграфах. Без пассивки «Вечное движение» мана кончится за пару секунд — бери её сразу вместе с навыком (к 23 ур.). На боссе: Проводящий клинок под босса → Вихрь; с 41 ур. на боссах переключайся на Разрубатель миров.',
      sups: [
        { name: 'Разрастание I', mark: 'обязательно', tone: 'must' },
        { name: 'Свирепость I', mark: 'обязательно', tone: 'must' },
        { name: 'Быстрые атаки I', mark: 'обязательно · 22–30 ур.', tone: 'must' },
        { name: 'Зов предков I', mark: 'с 31 ур.', tone: 'must' },
        { name: 'Бой вплотную I', mark: 'с 31 ур.', tone: 'must' }
      ],
      replace: 'Нет Зова предков I → Вампиризм; нет Боя вплотную I → Вампиризм или свободный слот; нет Разрастания I → Вампиризм. Жестокость на Вихрь не ставь!',
      set: 'Набор 1 — меч под Вихрь (два одноручных или один двуручный).'
    },
    {
      name: 'Проводящий клинок',
      tag: 'усиление · шок-земля',
      when: 'с 31 ур.',
      priority: 'обязательно',
      what: 'Кидаешь под босса или толпу: кольцо молнии оставляет заряженную землю на 4 сек — враги в ней получают на 20% больше урона (шок).',
      how: 'Кидай под босса или плотную толпу → в шок-земле Вихрь бьёт на 20% сильнее; на одиночных мобов не трать. На 54+ остаётся в связке на боссах: Проводящий клинок → Клич преисподней → Отдающиеся удары → Адский шаг.',
      sups: [
        { name: 'Быстрые атаки I', mark: 'обязательно', tone: 'must' },
        { name: 'Свирепость I', mark: 'обязательно', tone: 'must' }
      ],
      replace: 'Нет Быстрых атак I → Стихийное оружие I (+20% стихийного урона атаками); нет Свирепости I → Стихийное оружие I.',
      set: 'Набор 1 — меч.'
    },
    {
      name: 'Парирование',
      tag: 'защита/опция',
      when: 'с 31 ур., по желанию',
      priority: 'по желанию',
      what: 'С баклером или тарджетом: ловишь следующий удар, блокируешь и отвечаешь подсечкой; враг получает больше урона от атак.',
      how: 'Баклер во 2-м наборе: держи блок и лови удар босса, затем отвечай Окровавленным клинком. Опция, если не хватает урона по боссам.',
      sups: [
        { name: 'Разбивающее парирование', mark: 'опционально', tone: 'opt' },
        { name: 'Устойчивость I', mark: 'опционально', tone: 'opt' }
      ],
      replace: 'Можно не брать — опция, если не хватает урона по боссам.',
      set: 'Набор 2 — баклер или тарджет (до 41 ур., пока там нет Разрубателя миров).'
    },
    {
      name: 'Кровавый угар',
      tag: 'усиление · заряды ярости',
      when: 'с ~40 ур.',
      priority: 'обязательно',
      what: 'Поглощает всю свирепость и даёт заряды ярости (5% шанс за каждую единицу свирепости); тратит здоровье, перезарядка ~9 сек.',
      how: 'Перед боссом или между фазами: набери свирепость ударами, затем Кровавый угар — он даст заряды ярости для Отдающихся ударов. На мобов не трать.',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Необязателен, пока нет Отдающихся ударов; но без него не набрать заряды ярости для босс-комбо.',
      set: 'Без привязки к набору — работает с любым оружием.'
    },
    {
      name: 'Разрубатель миров',
      tag: 'основной урон · боссы',
      when: 'с 41 ур.',
      priority: 'обязательно',
      what: 'Тяжёлый удар по площади с зарядкой: до 3 стадий, каждая +150% урона; только двуручный меч.',
      how: 'Тяжёлый удар с зарядкой: чем дольше держишь, тем сильнее; только с двуручем, во 2-м наборе. Босс: Кровавый угар → Отдающиеся удары → Разрубатель миров; на мобах чисти Вихрём в 1-м наборе.',
      sups: [
        { name: 'Разрастание I', mark: 'обязательно', tone: 'must' },
        { name: 'Зов предков I', mark: 'обязательно', tone: 'must' },
        { name: 'Тяжёлый замах', mark: 'обязательно', tone: 'must' },
        {
          label: 'Жестокость / Власть хаоса',
          mark: 'на выбор · 4-й слот',
          tone: 'choice',
          effect: 'Жестокость — +25% урона как дополнительный физический, но на 50% меньше стихийного; Власть хаоса — +20% урона как дополнительный хаос, расходует больше маны.'
        }
      ],
      replace: 'Нет Жестокости → Власть хаоса или Средоточие (+30% урона по области, −50% области); нет Зова предков I → Вампиризм; нет Тяжёлого замаха → Средоточие; нет Разрастания I → Средоточие.',
      set: 'Набор 2 — двуручный меч (лучшая белая база — Эспадон 45 ур.).'
    },
    {
      name: 'Кровавый угар + Отдающиеся удары',
      tag: 'босс-комбо',
      when: 'с 41 ур.',
      priority: 'обязательно',
      what: 'Босс-комбо: Кровавый угар (заряды ярости) → Отдающиеся удары (тратит все заряды, копии-образы повторяют следующий удар) → Разрубатель миров. Только на боссов и редких!',
      how: 'На боссе: Кровавый угар → Отдающиеся удары → Разрубатель миров. На 54+ последним ударом становится Адский шаг: Проводящий клинок → Клич преисподней → Отдающиеся удары → Адский шаг. На мобов не трать — долгий кулдаун.',
      sups: [],
      noSup: 'На 41–53 ур. поддержек нет; на 54+ к Отдающимся ударам добавляются Возвышенные заряды и Постоянный заряд.',
      replace: 'Пока нет Отдающихся ударов — бей босса Разрубателем миров под Кровавым угаром.',
      set: 'Отдающиеся удары — набор 1 (меч); Кровавый угар — без привязки к набору.'
    },
    {
      name: 'Адский шаг',
      tag: 'основной урон · зачистка',
      when: 'с 54 ур., сразу после свапа',
      priority: 'обязательно',
      what: 'Удар-телепорт к врагу (огонь, 0 маны). Каждый шаг даёт заряд Жертвенного пламени: +15% урона и +3 удара за заряд, но 400 огня по тебе за каждый заряд. Даёт «Жертва Оро» — отдельного камня нет.',
      how: 'Главная кнопка: Клич преисподней → Адский шаг по пачкам; на боссе — после Отдающихся ударов. Следи за зарядами Жертвенного пламени (до 3) и огонь-резом: не жми на полном пламени при низком огонь-резе.',
      sups: [
        { name: 'Зов предков II', mark: 'обязательно', tone: 'must' },
        { name: 'Бой вплотную II', mark: 'обязательно', tone: 'must' },
        { name: 'Стихийное оружие II', mark: 'обязательно', tone: 'must' },
        { name: 'Поток Ракиаты', mark: 'с 65 ур.', tone: 'choice' }
      ],
      replace: 'Поток Ракиаты до 65 ур. (или если нет) → Власть огня (+25% урона как дополнительный огонь, холод и молния на 50% слабее — для огненного Адского шага не минус); нет Стихийного оружия II → Стихийное оружие I (+20%); нет Боя вплотную II → Бой вплотную I (+20%); нет Зова предков II → Зов предков I (раз в 5 сек).',
      set: 'Набор 2 — Жертва Оро (уникальный двуручный меч, 54 ур.).'
    },
    {
      name: 'Отдающиеся удары',
      tag: 'босс-комбо',
      when: 'с 54 ур.',
      priority: 'обязательно',
      what: 'Тратит все заряды ярости и усиливает следующий удар: остаточные образы повторяют его (1 + по 1 за каждый заряд). Только боссы и редкие — не на мобов!',
      how: 'Только на боссах и редких: жми перед Адским шагом, чтобы копии повторили удар; тратит все заряды ярости. Следи, чтобы перед боссом были заряды (Кровавый угар, Жертва Оро).',
      sups: [
        { name: 'Возвышенные заряды', mark: 'обязательно', tone: 'must' },
        { name: 'Постоянный заряд', mark: 'обязательно', tone: 'must' }
      ],
      replace: 'Нет Возвышенных зарядов → Неутомимость (25% шанс не учесть усиленную атаку) или оставь один Постоянный заряд.',
      set: 'Набор 1 — меч (с Проводящим клинком и Песчаным взрывом).'
    },
    {
      name: 'Клич преисподней',
      tag: 'крик',
      when: 'с 54 ур.',
      priority: 'обязательно',
      what: 'Усиливает следующие атаки ближнего боя огнём (32–49% урона от атаки) и дестабилизирует врагов; убитые под кликом взрываются и поджигают соседей. Жми перед Адским шагом.',
      how: 'Перед Адским шагом: усиливает следующие атаки огнём и даёт свирепость; убитые под ним враги взрываются и поджигают соседей. Пачки: Клич преисподней → Адский шаг; босс: Проводящий клинок → Клич преисподней → Отдающиеся удары → Адский шаг.',
      sups: [
        { name: 'Неутомимость', mark: 'обязательно', tone: 'must' },
        { name: 'Отдающийся крик', mark: 'обязательно', tone: 'must' },
        { name: 'Свирепый клич', mark: 'обязательно', tone: 'must' },
        { name: 'Эффективность II', mark: 'обязательно', tone: 'must' }
      ],
      replace: 'Нет Отдающегося крика → свободный слот; нет Эффективности II → Эффективность I (слабее) или следи за маной; нет Свирепого клича → свирепость с ударов (Свирепость I) и с Избранника Нгамаху.',
      set: 'Без привязки к набору — крик работает с любым оружием.'
    },
    {
      name: 'Вестник пепла',
      tag: 'аура',
      when: 'с 54 ур. (30 духа); первый камень духа — с 6–13 ур.',
      priority: 'обязательно',
      what: 'Постоянная аура: враги, получившие достаточно избыточного урона от твоих атак, взрываются и поджигают соседей (если избыточный урон ≥ 20% их максимума здоровья; радиус взрыва 1.2 м).',
      how: 'Держи включённым: при добивании враги взрываются огнём и поджигают соседей — хорошо чистит пачки вместе с Адским шагом. На старте (6–13 ур.) можно взять первым камнем духа вместо Знамени войны — новичку проще Вестник пепла.',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Нет Вестника пепла → бери Знамя войны (тоже 30 духа) или наоборот; на 54+ Вестник пепла снова в связке. Если не хватает духа — сначала Вестник пепла (30), Берсерк (30) вторым.',
      set: 'Без привязки к набору — аура на дух.'
    },
    {
      name: 'Берсерк',
      tag: 'усиление · 30 духа',
      when: 'с 54 ур., при 30 духа (камень 14 ур., включается с 58 ур.)',
      priority: 'обязательно',
      what: 'Постоянное усиление: эффект свирепости +53–59%, но пока свирепость не тратится, теряешь 0.1% здоровья в секунду за каждую единицу свирепости.',
      how: 'Включи на 30 духа: усиливает эффект свирепости; пока свирепость не тратится, понемногу ест здоровье — следи за личем.',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Нет духа или камня — не включай; сначала огонь-рез 75%+ и лич жизни.',
      set: 'Без привязки к набору — усиление на дух.'
    },
    {
      name: 'Клич предков',
      tag: 'усиление · по готовности',
      when: 'с 54 ур., по готовности',
      priority: 'по желанию',
      what: 'За 100 славы (копится, когда поджигаешь врагов): на 8 сек — воплощение Каома; шаги вызывают Вулканический шаг, удары подпитываются предками, удары ближнего боя вызывают Извержение вулкана.',
      how: 'Жми за 100 славы (её дают подожжённые враги): на 8 сек удары сильнее, а при движении под тобой взрывается земля. По готовности.',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Необязателен — просто не ставь, если не хватает места или внимания.',
      set: 'Без привязки к набору.'
    },
    {
      name: 'Песчаный взрыв',
      tag: 'усиление · по готовности',
      when: 'с 54 ур., по готовности',
      priority: 'по желанию',
      what: 'За 100 славы (копится от попаданий атаками): песчаный диск на 10 сек вокруг тебя, бьёт врагов каждые 0.15 сек; повторное использование продлевает диск.',
      how: 'Жми на 100 славы (копится от ударов): песчаный диск несколько секунд режет врагов вокруг. По готовности.',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Необязателен — просто не ставь.',
      set: 'Набор 1 — меч (в билде — вместе с Проводящим клинком и Отдающимися ударами).'
    },
    {
      name: 'Наскок',
      tag: 'движение',
      when: 'с 54 ур., 3-й набор оружия',
      priority: 'по желанию',
      what: 'Прыжок с молотом (булавой) в указанное место: урон по площади и отбрасывание; для мобильности.',
      how: 'Прыжок с молотом через врагов и препятствия; 3-й набор открывает Manifold Master (восхождение «Мастер оружия»).',
      sups: [],
      noSup: 'Поддержек нет.',
      replace: 'Нет молота или 3-го набора — не ставь; мобильность даёт Адский шаг.',
      set: 'Набор 3 — молот (одноручная или двуручная булава).'
    }
  ];

  /* ======================= ДАННЫЕ: СВЯЗКИ ПО ЭТАПАМ ======================= */
  var STAGES = [
    {
      range: '1–22 ур.',
      title: 'Старт: стойка и Заряженный разрез',
      sub: 'Акты 1–2 · этапы «Первые шаги», «Стойка и первые вехи», «До Вихря рукой подать»',
      note: 'Двуручный меч и две кнопки: стойка → удар. Камни умений 1–3 ур. падают уже в Акте 1, поддержки 1 ур. дают за квесты Акта 1–2.',
      skills: [
        { b: 'Окровавленный клинок', t: ' — Свирепость I, Быстрые атаки I (с 1 ур., стойка).' },
        { b: 'Заряженный разрез', t: ' — Быстрые атаки I, Власть молний (с 1 ур., основной удар).' },
        { b: 'Устрашение', t: ' — Неутомимость (с 6 ур., на боссах, по желанию).' },
        { b: 'Наступление', t: ' — без поддержек (с первых уровней, по желанию).' },
        { b: 'Вестник пепла или Знамя войны', t: ' — без поддержек (первый камень духа, 30 духа; после Хозяина в Туманах).' },
        { b: 'Удар мечом', t: ' — Средоточие, Быстрые атаки I (опция для боссов до 20 ур., нужен одноручный меч).' }
      ],
      upgrade: [
        'Уровень — в первую очередь у Заряженного разреза; качество не трать.',
        'Призму камнереза на старте не трать — прибереги для Вихря и Разрубателя миров.',
        'Первый дух: набери 30 духа (Хозяин в Туманах во Фрейторне даёт +30) и включи Вестник пепла (или Знамя войны).',
        'Поддержки 1 ур. — дроп и награды за квесты Акта 1–2.'
      ],
      set: [
        'Набор 1 — меч: на старте двуручный (любой самый сильный из выпавших).',
        'Одноручный меч в 1-м наборе нужен только для Удара мечом.'
      ]
    },
    {
      range: '23–40 ур.',
      title: 'Вихрь и Проводящий клинок',
      sub: 'Акты 2–3 · этапы «Вихрь и первое восхождение», «Проводящий клинок и Испытания Хаоса»',
      note: 'С 22–23 ур. главная кнопка — Вихрь. Без пассивки «Вечное движение» он съест всю ману — бери её сразу вместе с навыком. С 31 ур. добавляется шок-земля под боссов.',
      skills: [
        { b: 'Вихрь', t: ' — Разрастание I, Свирепость I, Быстрые атаки I; с 31 ур. вместо Быстрых атак I — Зов предков I и Бой вплотную I.' },
        { b: 'Проводящий клинок', t: ' — Быстрые атаки I, Свирепость I (с 31 ур.).' },
        { b: 'Кровавый угар', t: ' — без поддержек (с ~40 ур., перед боссом).' },
        { b: 'Парирование', t: ' — Разбивающее парирование, Устойчивость I (с 31 ур., по желанию, баклер во 2-м наборе).' },
        { b: 'Окровавленный клинок', t: ' — Свирепость I, Быстрые атаки I (по желанию, войти в стойку).' }
      ],
      upgrade: [
        'Приоритет №1 — Вихрь: уровень и качество (Призма камнереза).',
        'Из поддержек первыми ставь старшие версии, если попадутся: Разрастание II, Свирепость II, Быстрые атаки II.',
        'Проводящий клинок — после Вихря и Разрубателя миров; качество даёт +скорость перезарядки и +область.',
        'Кровавый угар — не в приоритете: важнее вовремя набрать свирепость перед боссом.'
      ],
      set: [
        'Набор 1 — меч под Вихрь: на 23 ур. с физ-уроном и скоростью атаки; на 31 ур. — Изогнутый клинок, на 33 — Расцвеченный длинный меч.',
        'Набор 2 — до 41 ур. сюда можно поставить баклер с Парированием (опция).'
      ]
    },
    {
      range: '41–53 ур.',
      title: 'Разрубатель миров и подготовка свапа',
      sub: 'Акт 3 → 4 · этап «Разрубатель миров и подготовка свапа»',
      note: 'На боссах — Разрубатель миров во 2-м наборе, на мобах — Вихрь в 1-м. Параллельно копишь на свап: 62 Силы / 44 Ловкости, огонь-рез 75%+ (лучше 80%), жизнь 1500+, лич жизни.',
      skills: [
        { b: 'Вихрь', t: ' — Разрастание I, Свирепость I, Зов предков I, Бой вплотную I (зачистка, набор 1).' },
        { b: 'Разрубатель миров', t: ' — Разрастание I, Зов предков I, Тяжёлый замах, Жестокость / Власть хаоса (на выбор; набор 2, двуруч).' },
        { b: 'Кровавый угар + Отдающиеся удары', t: ' — без поддержек на 41–53 ур.; на 54+ к Отдающимся ударам добавляются Возвышенные заряды и Постоянный заряд.' },
        { b: 'Устрашение', t: ' — Неутомимость (по желанию, между фазами).' }
      ],
      upgrade: [
        'Приоритет №2 после Вихря — Разрубатель миров: уровень и качество; из поддержек первыми — Тяжёлый замах и Разрастание I.',
        'Кровавый угар и Отдающиеся удары — не в приоритете; главное — не жечь их на мобах.',
        'Перед свапом на 54 ур. проверь 62 Силы / 44 Ловкости, огонь-рез 75%+ и лич жизни.'
      ],
      set: [
        'Набор 1 — меч под Вихрь.',
        'Набор 2 — двуруч 41–46 ур. с высоким физ-уроном под Разрубатель миров (лучшая белая база — Эспадон 45 ур.).'
      ]
    },
    {
      range: '54+ ур.',
      title: 'Жертва Оро, Адский шаг и дух',
      sub: 'Акт 5, Акт 6 и Атлас · этапы «Жертва Оро — ты фликер», «Финал кампании», «Эндгейм-цели»',
      note: 'После свапа на Жертву Оро главная кнопка — Адский шаг. Уровень Адского шага задаёт меч, отдельного камня нет. Проводящий клинок остаётся в связке на боссах.',
      skills: [
        { b: 'Адский шаг', t: ' — Зов предков II, Бой вплотную II, Стихийное оружие II, Поток Ракиаты (с 65 ур.); набор 2, Жертва Оро.' },
        { b: 'Отдающиеся удары', t: ' — Возвышенные заряды, Постоянный заряд (только боссы и редкие).' },
        { b: 'Клич преисподней', t: ' — Неутомимость, Отдающийся крик, Свирепый клич, Эффективность II.' },
        { b: 'Проводящий клинок', t: ' — Быстрые атаки I, Свирепость I (остаётся на 54+).' },
        { b: 'Вестник пепла', t: ' — без поддержек (аура, 30 духа).' },
        { b: 'Берсерк', t: ' — без поддержек (усиление, 30 духа; камень 14 ур., включается с 58 ур.).' },
        { b: 'Клич предков, Песчаный взрыв', t: ' — без поддержек (по готовности, 100 славы).' },
        { b: 'Наскок', t: ' — без поддержек (3-й набор, молот; открывает Manifold Master).' }
      ],
      upgrade: [
        'Уровень Адского шага задаёт меч (камень не нужен). Из поддержек первыми — Стихийное оружие II и Бой вплотную II, затем Зов предков II; Поток Ракиаты — как только будет 65 ур. (падает с Маноки, избранного).',
        'Отдающиеся удары — после Адского шага; следи за зарядами ярости (Кровавый угар, Жертва Оро).',
        'Клич преисподней — первыми Эффективность II и Отдающийся крик; качество — на Клич преисподней, если осталась Призма камнереза.',
        'Призма камнереза: сначала на Вихрь, потом на Разрубатель миров и Клич преисподней; на Адский шаг не тратится.',
        'Дух: 60 хватает на Вестник пепла и Берсерка; после Заражённой крипты (+40 духа) станет 100 — с запасом.'
      ],
      set: [
        'Набор 1 — меч под Вихрь (Проводящий клинок, Отдающиеся удары, Песчаный взрыв).',
        'Набор 2 — Жертва Оро (Адский шаг).',
        'Набор 3 — молот (Наскок), открывает Manifold Master.'
      ]
    }
  ];

  /* ======================= ДАННЫЕ: ПРАВИЛА ======================= */
  var RULES = [
    'Поддержка — под тип урона и теги: Жестокость и Тяжёлый замах — физике, Стихийное оружие — стихии (Адский шаг), Разрастание I — каналу и поддержанию (Вихрь, Разрубатель миров), Свирепость и Быстрые атаки — ближнему бою. Два камня одной категории на навык не поставить.',
    'Жестокость — не на Вихрь: она режет стихийный урон на 50% (вдвое). В билде её ставят только на физический Разрубатель миров до 54 ур.',
    'Власть молний + добавленный огонь или холод на мече = впустую: Власть молний сама режет огонь и холод на 50%.',
    'Апай первым основной навык и ключевые поддержки: старт — Заряженный разрез, 22–23 ур. — Вихрь (уровень и качество), 41 ур. — Разрубатель миров. Призма камнереза — сначала на Вихрь, потом на Разрубатель миров и Клич преисподней; на Адский шаг не тратится.',
    'Не распыляй камни на лишние навыки: на 1–5 ур. хватает Окровавленного клинка и Заряженного разреза. Устрашение, Наступление, Парирование, Удар мечом, Клич предков, Песчаный взрыв, Наскок — опции.',
    'Ауры и усиления на духе (Вестник пепла, Берсерк, Знамя войны) включаются один раз и требуют дух: 30 духа — одна, 60 — Вестник пепла + Берсерк. Эффективность II нельзя ставить на умения, удерживающие дух.',
    'Отдающиеся удары и Кровавый угар — только на боссов и редких. Поток Ракиаты — с 65 ур. (падает с Маноки); до этого на Адский шаг — Власть огня или Стихийное оружие I. На полном Жертвенном пламени при низком огонь-резе Адский шаг не жми.'
  ];

  var TABS = [
    { id: 'skills', label: 'Умения', count: SKILLS.length, aria: 'Умения — ' + SKILLS.length + ' карточек' },
    { id: 'supports', label: 'Поддержки', count: SUPPORTS.length, aria: 'Поддержки — ' + SUPPORTS.length + ' камень' },
    { id: 'stages', label: 'Связки по этапам', count: STAGES.length, aria: 'Связки по этапам — ' + STAGES.length + ' отрезка' },
    { id: 'rules', label: 'Правила', count: RULES.length, aria: 'Правила — ' + RULES.length + ' правил' }
  ];

  /* ======================= ВСПОМОГАТЕЛЬНОЕ ======================= */
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  function addFact(dl, label, text, ddCls) {
    var wrap = el('div', 'sg-fact');
    wrap.appendChild(el('dt', null, label));
    var dd = el('dd', ddCls || null, text);
    wrap.appendChild(dd);
    dl.appendChild(wrap);
    return dd;
  }

  /* ======================= СБОРКА: УМЕНИЯ ======================= */
  function buildSkillCard(sk) {
    var card = el('details', 'sg-card');
    card.setAttribute('data-sg-skill', sk.name);

    var sum = doc.createElement('summary');
    sum.appendChild(el('span', 'sg-card-name', sk.name));
    sum.appendChild(el('span', 'tag sg-card-tag', sk.tag));
    sum.appendChild(el('span', 'sg-card-when', sk.when));
    card.appendChild(sum);

    var body = el('div', 'sg-card-body');

    body.appendChild(el('div', 'sg-sec-title', 'Что делает'));
    body.appendChild(el('p', 'sg-text', sk.what));

    body.appendChild(el('div', 'sg-sec-title', 'Как применять'));
    body.appendChild(el('p', 'sg-text', sk.how));

    body.appendChild(el('div', 'sg-sec-title', 'Поддержки'));
    if (sk.sups && sk.sups.length) {
      var ul = el('ul', 'sg-sup-list');
      sk.sups.forEach(function (s) {
        var li = doc.createElement('li');
        li.appendChild(el('b', null, s.label || s.name));
        var tone = s.tone || 'must';
        li.appendChild(el('span', 'sg-mark sg-mark--' + tone, s.mark || 'обязательно'));
        var eff = s.effect || (SUP_MAP[s.name] ? SUP_MAP[s.name].effect : '');
        li.appendChild(doc.createTextNode('— ' + eff));
        ul.appendChild(li);
      });
      body.appendChild(ul);
    } else {
      body.appendChild(el('p', 'sg-none', sk.noSup || 'Поддержек нет.'));
    }

    var dl = el('dl', 'sg-facts');
    if (sk.replace) addFact(dl, 'Чем заменить', sk.replace);
    addFact(dl, 'Набор оружия', sk.set);
    addFact(dl, 'Когда взять', sk.when + ' · ' + sk.priority);
    body.appendChild(dl);

    card.appendChild(body);
    return card;
  }

  function buildSkillsPanel() {
    var panel = el('div', 'sg-tabpanel');
    panel.id = 'sg-panel-skills';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'sg-tab-skills');
    panel.setAttribute('data-sg-panel', 'skills');

    panel.appendChild(el('p', 'sg-tab-lead',
      SKILLS.length + ' ' + plural(SKILLS.length, 'карточка', 'карточки', 'карточек') +
      ': что делает умение, как применять, поддержки из билда, чем заменить и в каком наборе оружия. Нажми на карточку, чтобы раскрыть.'));

    var cards = el('div', 'sg-cards');
    SKILLS.forEach(function (sk) { cards.appendChild(buildSkillCard(sk)); });
    panel.appendChild(cards);
    return panel;
  }

  /* ======================= СБОРКА: ПОДДЕРЖКИ ======================= */
  function buildSupportCard(s) {
    var card = el('article', 'sg-sup-card');
    card.setAttribute('data-sg-sup', s.name);
    card.setAttribute('data-sg-sup-item', 'card');

    var head = el('div', 'sg-sup-head');
    head.appendChild(el('h4', 'sg-sup-name', s.name));
    if (s.tag) head.appendChild(el('span', 'tag sg-sup-tag', s.tag));
    card.appendChild(head);

    var dl = el('dl', 'sg-sup-facts');
    addFact(dl, 'Что делает', s.what, 'sg-sup-what');
    addFact(dl, 'К каким навыкам', s.skills);
    addFact(dl, 'Заметки', s.notes);
    card.appendChild(dl);
    return card;
  }

  function buildSupportsPanel() {
    var panel = el('div', 'sg-tabpanel');
    panel.id = 'sg-panel-supports';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'sg-tab-supports');
    panel.setAttribute('data-sg-panel', 'supports');
    panel.hidden = true;

    panel.appendChild(el('p', 'sg-tab-lead',
      SUPPORTS.length + ' ' + plural(SUPPORTS.length, 'камень', 'камня', 'камней') +
      ' поддержки из билда: что делает, к каким навыкам ставится и что важно помнить. Поиск ищет по названию, эффекту, навыкам и заметкам.'));

    var tools = el('div', 'sg-sup-tools');
    var input = doc.createElement('input');
    input.type = 'search';
    input.className = 'sg-search';
    input.id = 'sg-sup-search';
    input.placeholder = 'Поиск: Жестокость, духи, 65 ур.…';
    input.setAttribute('aria-label', 'Поиск по поддержкам');
    input.autocomplete = 'off';
    input.spellcheck = false;
    tools.appendChild(input);

    var count = el('span', 'sg-count');
    count.id = 'sg-sup-count';
    count.setAttribute('aria-live', 'polite');
    tools.appendChild(count);
    panel.appendChild(tools);

    var empty = el('p', 'sg-empty', 'Ничего не найдено — попробуй другое название или эффект.');
    empty.id = 'sg-sup-empty';
    empty.hidden = true;
    panel.appendChild(empty);

    var grid = el('div', 'sg-sup-grid');
    grid.id = 'sg-sup-grid';
    SUPPORTS.forEach(function (s) { grid.appendChild(buildSupportCard(s)); });
    panel.appendChild(grid);

    var subs = el('div', 'sg-subs');
    subs.id = 'sg-subs';
    subs.appendChild(el('h3', 'kicker', 'Бюджетные замены'));
    subs.appendChild(el('p', 'sg-subs-note',
      'Если нужного камня нет — временные замены из «Сборки камней». Они не входят в счёт ' + SUPPORTS.length + ' ' +
      plural(SUPPORTS.length, 'поддержки', 'поддержек', 'поддержек') + ' билда.'));
    var subsList = el('ul', 'sg-subs-list');
    subsList.id = 'sg-subs-list';
    SUBS.forEach(function (x) {
      var li = doc.createElement('li');
      li.setAttribute('data-sg-sup-item', 'sub');
      li.appendChild(el('b', null, x.name));
      li.appendChild(doc.createTextNode(' — ' + x.text));
      subsList.appendChild(li);
    });
    subs.appendChild(subsList);
    panel.appendChild(subs);

    return { panel: panel, input: input, count: count, empty: empty, grid: grid, subs: subs };
  }

  /* ======================= СБОРКА: ЭТАПЫ ======================= */
  function buildStageBlock(label, rows, withBold) {
    var block = el('div', 'sg-stage-block');
    block.appendChild(el('div', 'sg-stage-label', label));
    var ul = el('ul', 'sg-stage-list');
    rows.forEach(function (r) {
      var li = doc.createElement('li');
      if (withBold && typeof r === 'object') {
        li.appendChild(el('b', null, r.b));
        li.appendChild(doc.createTextNode(r.t));
      } else {
        li.textContent = typeof r === 'string' ? r : r.t;
      }
      ul.appendChild(li);
    });
    block.appendChild(ul);
    return block;
  }

  function buildStagesPanel() {
    var panel = el('div', 'sg-tabpanel');
    panel.id = 'sg-panel-stages';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'sg-tab-stages');
    panel.setAttribute('data-sg-panel', 'stages');
    panel.hidden = true;

    panel.appendChild(el('p', 'sg-tab-lead',
      'Что собрано к каждому отрезку уровней, что апать первым и какой набор оружия. Сверено с фазами «Сборки камней» и этапами билда.'));

    var tl = el('div', 'sg-timeline');
    STAGES.forEach(function (st) {
      var card = el('article', 'sg-stage');
      var head = el('div', 'sg-stage-head');
      head.appendChild(el('span', 'sg-stage-range', st.range));
      head.appendChild(el('h3', 'sg-stage-title', st.title));
      card.appendChild(head);
      if (st.sub) card.appendChild(el('p', 'sg-stage-sub', st.sub));
      if (st.note) card.appendChild(el('p', 'sg-stage-note', st.note));
      card.appendChild(buildStageBlock('Навыки и поддержки', st.skills, true));
      card.appendChild(buildStageBlock('Что апать первым', st.upgrade, false));
      card.appendChild(buildStageBlock('Набор оружия', st.set, false));
      tl.appendChild(card);
    });
    panel.appendChild(tl);
    return panel;
  }

  /* ======================= СБОРКА: ПРАВИЛА ======================= */
  function buildRulesPanel() {
    var panel = el('div', 'sg-tabpanel');
    panel.id = 'sg-panel-rules';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'sg-tab-rules');
    panel.setAttribute('data-sg-panel', 'rules');
    panel.hidden = true;

    panel.appendChild(el('p', 'sg-tab-lead', 'Коротко о том, как сочетать камни и не тратить ресурсы впустую.'));
    var ol = el('ol', 'sg-rules');
    RULES.forEach(function (r) { ol.appendChild(el('li', null, r)); });
    panel.appendChild(ol);
    return panel;
  }

  /* ======================= СБОРКА: ПАНЕЛЬ ======================= */
  function buildPanel() {
    var panel = el('section', 'slot-panel sg-panel');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', 'sg-title');

    var head = el('div', 'sec-head');
    var h2 = el('h2', null, 'Гайд: умения и поддержки');
    h2.id = 'sg-title';
    head.appendChild(h2);
    head.appendChild(el('span', 'meta', 'все навыки и поддержки'));
    panel.appendChild(head);

    var details = el('details', 'sg-details');
    details.id = 'sg-details';

    var summary = doc.createElement('summary');
    summary.appendChild(el('span', 'sg-sum-title', 'Гайд: умения и поддержки'));
    summary.appendChild(doc.createTextNode(' '));
    var sumDot = el('span', 'sg-sum-dot', '·');
    sumDot.setAttribute('aria-hidden', 'true');
    summary.appendChild(sumDot);
    summary.appendChild(doc.createTextNode(' '));
    summary.appendChild(el('span', 'sg-sum-sub',
      SKILLS.length + ' ' + plural(SKILLS.length, 'умение', 'умения', 'умений') + ' · ' +
      SUPPORTS.length + ' ' + plural(SUPPORTS.length, 'поддержка', 'поддержки', 'поддержек')));
    details.appendChild(summary);

    var body = el('div', 'sg-body');
    body.appendChild(el('p', 'sg-lead',
      'Все умения билда «Дуэлянт — Жертва Оро» и опции из «Сборки камней» (' + SKILLS.length + ' ' +
      plural(SKILLS.length, 'карточка', 'карточки', 'карточек') + ') и ' + SUPPORTS.length + ' ' +
      plural(SUPPORTS.length, 'камень', 'камня', 'камней') + ' поддержки к ним: что делает, как применять, чем заменить и в каком наборе оружия. Факты — из «Сборки камней» (сверено с базой камней PoE 2) и билда.'));

    /* вкладки */
    var tablist = el('div', 'sg-tabs');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Разделы гайда');
    var tabBtns = [];
    TABS.forEach(function (t, i) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'sg-tab';
      b.id = 'sg-tab-' + t.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'sg-panel-' + t.id);
      b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      b.setAttribute('aria-label', t.aria);
      b.setAttribute('data-sg-tab', t.id);
      b.tabIndex = i === 0 ? 0 : -1;
      b.appendChild(el('span', 'sg-tab-name', t.label));
      b.appendChild(doc.createTextNode(' '));
      var num = el('span', 'sg-tab-n', String(t.count));
      num.setAttribute('aria-hidden', 'true');
      b.appendChild(num);
      tablist.appendChild(b);
      tabBtns.push(b);
    });
    body.appendChild(tablist);

    /* панели вкладок */
    var skillsPanel = buildSkillsPanel();
    var supBuilt = buildSupportsPanel();
    var stagesPanel = buildStagesPanel();
    var rulesPanel = buildRulesPanel();
    body.appendChild(skillsPanel);
    body.appendChild(supBuilt.panel);
    body.appendChild(stagesPanel);
    body.appendChild(rulesPanel);

    body.appendChild(el('p', 'sg-src',
      'Факты: гайд «Сборка камней» этого трекера (сверен с базой камней по PoE 2 1.0) и билд «Дуэлянт — Жертва Оро» (этапы, ротации, умения и поддержки). Где точной цифры нет — написано словами.'));

    details.appendChild(body);
    panel.appendChild(details);

    return {
      panel: panel,
      details: details,
      tablist: tablist,
      tabBtns: tabBtns,
      panels: [skillsPanel, supBuilt.panel, stagesPanel, rulesPanel],
      supInput: supBuilt.input,
      supCount: supBuilt.count,
      supEmpty: supBuilt.empty,
      supGrid: supBuilt.grid,
      subs: supBuilt.subs
    };
  }

  /* ======================= ЛОГИКА ======================= */
  var refs = null;
  var activeTab = 'skills';
  var supItems = null;

  function selectTab(name, focusTab) {
    if (!refs) return;
    var ok = false;
    for (var i = 0; i < TABS.length; i++) { if (TABS[i].id === name) { ok = true; break; } }
    if (!ok) name = 'skills';
    activeTab = name;
    for (var j = 0; j < refs.tabBtns.length; j++) {
      var b = refs.tabBtns[j];
      var on = b.getAttribute('data-sg-tab') === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on && focusTab) { try { b.focus(); } catch (e) {} }
    }
    for (var k = 0; k < refs.panels.length; k++) {
      var p = refs.panels[k];
      p.hidden = p.getAttribute('data-sg-panel') !== name;
    }
  }

  function norm(s) {
    return String(s).toLowerCase().replace(/ё/g, 'е');
  }

  function applyFilter() {
    if (!refs) return;
    var raw = refs.supInput.value || '';
    var q = norm(raw).replace(/^\s+|\s+$/g, '');
    var tokens = q ? q.split(/\s+/).filter(function (t) { return !!t; }) : [];
    var filtering = tokens.length > 0;
    var total = SUPPORTS.length;
    var shownCards = 0, shownSubs = 0;

    for (var i = 0; i < supItems.length; i++) {
      var item = supItems[i];
      var ok = true;
      if (filtering) {
        var hay = item.hay;
        if (hay == null) hay = item.hay = norm(item.el.textContent);
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { ok = false; break; }
        }
      }
      item.el.hidden = !ok;
      if (ok) {
        if (item.kind === 'card') shownCards++;
        else shownSubs++;
      }
    }

    refs.supGrid.hidden = filtering && shownCards === 0;
    refs.subs.hidden = filtering && shownSubs === 0;
    refs.supEmpty.hidden = !(filtering && shownCards === 0 && shownSubs === 0);

    if (!filtering) {
      refs.supCount.textContent = total + ' ' + plural(total, 'поддержка', 'поддержки', 'поддержек') + ' из билда · замены — ниже';
    } else {
      var txt = 'Найдено: ' + shownCards + ' из ' + total;
      if (shownSubs > 0) txt += ' · замен: ' + shownSubs;
      refs.supCount.textContent = txt;
    }
  }

  /* ======================= МОНТАЖ ======================= */
  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function init() {
    if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;
    var slot = doc.getElementById('slot-tools');
    if (!slot) return;

    injectStyle();
    refs = buildPanel();
    slot.appendChild(refs.panel);

    supItems = [];
    var nodes = refs.panel.querySelectorAll('[data-sg-sup-item]');
    for (var i = 0; i < nodes.length; i++) {
      supItems.push({ el: nodes[i], kind: nodes[i].getAttribute('data-sg-sup-item'), hay: null });
    }

    /* вкладки: клики */
    refs.tabBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        selectTab(b.getAttribute('data-sg-tab'), false);
      });
    });

    /* вкладки: клавиатура (стрелки, Home, End) */
    refs.tablist.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k !== 'ArrowRight' && k !== 'ArrowDown' && k !== 'ArrowLeft' && k !== 'ArrowUp' && k !== 'Home' && k !== 'End') return;
      e.preventDefault();
      var idx = 0;
      for (var j = 0; j < TABS.length; j++) { if (TABS[j].id === activeTab) { idx = j; break; } }
      var next;
      if (k === 'Home') next = TABS[0].id;
      else if (k === 'End') next = TABS[TABS.length - 1].id;
      else if (k === 'ArrowRight' || k === 'ArrowDown') next = TABS[(idx + 1) % TABS.length].id;
      else next = TABS[(idx - 1 + TABS.length) % TABS.length].id;
      selectTab(next, true);
    });

    /* фильтр поддержек */
    refs.supInput.addEventListener('input', applyFilter);
    refs.supInput.addEventListener('search', applyFilter);
    refs.supInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && refs.supInput.value) {
        e.preventDefault();
        refs.supInput.value = '';
        applyFilter();
      }
    });

    applyFilter();
    selectTab('skills', false);

    window.SkillsGuide = {
      panel: refs.panel,
      details: refs.details,
      data: { skills: SKILLS, supports: SUPPORTS, stages: STAGES, rules: RULES, substitutes: SUBS },
      selectTab: selectTab,
      applyFilter: applyFilter
    };
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
