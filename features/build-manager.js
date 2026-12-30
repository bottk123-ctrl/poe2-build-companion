/* features/build-manager.js — панель текущего билда, модалка «Билды», импорт/экспорт и тосты.
   Подключается после builds/*.js и app.js. Использует window.BuildApp (v2)
   и слоты #slot-buildbar / #slot-layer; стили встроены в этот файл. */
(function(){
  'use strict';

  var STYLE_ID = 'bm-style';
  var TOAST_MS = 1900;
  var TOAST_FADE_MS = 220;
  var HINT_TEXT = 'Билд — это файл с этапами, навыками и задачами. Встроенный можно скачать, поправить под себя и подключить обратно — прогресс у каждого билда свой.';
  var MSG_EMPTY = 'Пусто: нужен файл билда — выбери файл или вставь текст.';
  var MSG_JSON = 'Не получилось разобрать файл: проверь кавычки, запятые и скобки.';
  var MSG_READ = 'Не получилось прочитать файл. Попробуй ещё раз.';
  var MSG_ADD = 'Билд добавлен в список, но переключиться на него не получилось.';
  var MSG_SWITCH = 'Не получилось выбрать билд.';
  var MSG_DELETE = 'Не получилось удалить билд.';
  var MSG_DOWNLOAD = 'Не получилось скачать файл.';

  /* Минимальный валидный билд: addBuild(шаблон) проходит без правок. */
  var TEMPLATE = {
    format: 'poe2-build-tracker',
    version: 1,
    id: 'my-build',
    title: 'Мой билд',
    short: 'Мой билд',
    subtitle: 'Шаблон: скачай, поправь под себя и подключи обратно',
    character: 'Персонаж',
    STAGES: [
      {
        id: 'start',
        from: 1,
        to: 30,
        act: 'Акт 1–2',
        title: 'Первые шаги',
        lead: 'Коротко опиши этап: чем играешь и на что смотреть.',
        skills: [
          { name: 'Основной навык', ru: 'Основной навык', role: 'главная кнопка по пачкам', when: 'с 1 ур.', priority: 'обязательно', how: 'Стойка → Основной навык по толпе.', sup: ['Поддержка I', 'Поддержка II'] },
          { name: 'Вспомогательный навык', ru: '', role: 'против боссов или по ситуации', priority: 'по желанию', sup: [] }
        ],
        weapon: 'Оружие по уровню — меняй каждые 5–10 уровней.',
        notes: [
          'Первая подсказка по этапу: что взять и на что не тратить валюту.',
          'Вторая подсказка: что проверить перед переходом дальше.'
        ],
        GEAR: [
          { slot: 'Оружие', text: 'Двуручный меч по уровню — меняй каждые 5–10 уровней.' },
          { slot: 'Броня', text: 'Свежая база с бронёй и здоровьем, без лишних покупок.' }
        ],
        STATS: [
          { when: 'к 10 ур.', text: 'Жизнь 250+, резисты 20–30%.' },
          { when: 'к 30 ур.', text: 'Жизнь 700+, огонь/холод/молния 50–75%.' }
        ],
        SHOP: [
          { item: 'Оружие 16+ ур.', text: 'Потратить Сферу Алхимии — хватит на несколько актов.' }
        ],
        ENCOUNTERS: [
          { name: 'Первый босс', text: 'Бей из стойки после замаха, берегись рывка.' }
        ],
        MISTAKES: [
          'Не тратить валюту на броню в кампании.',
          'Не забывать менять оружие каждые 5–10 уровней.'
        ],
        tasks: [
          { id: 'start-1', text: 'Выбрать класс и взять основной навык' },
          { id: 'start-2', text: 'Надеть оружие по уровню' }
        ]
      },
      {
        id: 'late',
        from: 31,
        to: 100,
        act: 'Акт 3+',
        title: 'Вторая половина',
        lead: 'Что меняется после 30 уровня.',
        skills: [
          { name: 'Навык для эндгейма', ru: '', role: 'основной урон', sup: ['Поддержка III'] }
        ],
        notes: ['Проверь резисты и запас здоровья, потом добивай урон.'],
        tasks: [
          { id: 'late-1', text: 'Собрать связку навыков на 31+' },
          { id: 'late-2', text: 'Добить резисты до 75%' }
        ]
      }
    ],
    TREE: [
      { id: 'tree-1', name: 'Первая ключевая пассивка', level: '10–15', points: 9, when: 'первые уровни', note: 'Зачем она нужна — коротко, в одну строку.' },
      { id: 'tree-2', name: 'Вторая ключевая пассивка', level: 30, points: 29, when: 'после 30 ур.' }
    ],
    TREE_PLAN: [
      { when: '1–20 ур. · ~15 очков', title: 'Старт: куда идём в дереве', text: 'Бери ноды на урон основного навыка и жизнь, по пути — скорость атаки и область.' },
      { when: '20+ ур. · ~29 очков', title: 'Ключевые пассивки', text: 'Сначала первая ключевая пассивка, затем вторая — как в списке TREE.' }
    ],
    TREE_AVOID: [
      'Чего не брать в дереве — например, ветки не под этот билд',
      'Узлы, которые вредят, пока нет нужного снаряжения или навыка'
    ],
    LINKS: [
      { title: 'Гайд с планировщиком дерева', url: 'https://example.com/build-guide' }
    ],
    ROTATIONS: {
      start: {
        packs: 'Основной навык по толпе.',
        boss: 'Вспомогательный навык → основной навык.',
        dont: ['Не трать валюту на броню в кампании.']
      }
    },
    MILESTONES: [
      { threshold: 30, title: 'до 30 ур.', aria: 'Прогресс до 30 уровня', ready: 'пора переходить на вторую половину' }
    ],
    FARMING: [
      { title: 'Атлас: быстрый клир', tag: 'для новичка', text: 'Старт эндгейма: Путевые камни, Башни Предтеч и карты с Могучими боссами. Быстрый клир пачек закрывает карты без задержек.', needs: 'Путевые камни 1 тира+, стихии 75%' },
      { title: 'Разлом', tag: 'для быстрого клира', text: 'Волны врагов — идеальная цель для быстрых ударов по площади; награды идут за скорость убийства.', needs: 'Плитка Разлома или Разлом на карте' }
    ]
  };

  var CSS = [
    /* ----- панель в #slot-buildbar ----- */
    '.bm-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;min-width:0;padding:11px 18px}',
    '.bm-bar-label{flex:none;color:var(--mute);font-size:13px;line-height:1.3}',
    '.bm-bar-title{min-width:0;color:var(--ink);font:400 16px/1.25 var(--f-display);overflow-wrap:anywhere}',
    '.bm-badge{flex:none;display:inline-flex;align-items:center;padding:2px 7px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--brass);font:500 11.5px/1.35 var(--f-body);white-space:nowrap}',
    '.bm-badge--custom{color:#ffd2b0;border-color:rgba(255,138,61,.5);background:rgba(255,138,61,.1)}',
    '.bm-bar-btn{margin-left:auto;flex:none}',
    '.bm-bar-btn::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg);box-shadow:0 0 8px rgba(255,138,61,.55)}',

    /* ----- кнопки ----- */
    '.bm-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;min-height:34px;padding:8px 12px;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);letter-spacing:.005em;text-align:center;white-space:nowrap;cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease,box-shadow .15s ease}',
    '.bm-btn:hover{border-color:var(--ember);color:var(--ember)}',
    '.bm-btn:active{background:#221810}',
    '.bm-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.bm-btn--primary{border-color:var(--ember);background:linear-gradient(180deg,#ff9a55,var(--ember));color:#1a0f08;font-weight:600;box-shadow:0 6px 18px -10px rgba(255,138,61,.8)}',
    '.bm-btn--primary:hover{border-color:#ffb074;background:linear-gradient(180deg,#ffb074,#ff9850);color:#1a0f08}',
    '.bm-btn--primary:active{border-color:var(--ember-deep);background:var(--ember-deep);color:#1a0f08}',
    '.bm-btn--accent{border-color:rgba(255,138,61,.65);background:rgba(255,138,61,.08);color:#ffd2b0}',
    '.bm-btn--accent:hover{border-color:var(--ember);background:rgba(255,138,61,.16);color:#fff1e4}',
    '.bm-btn--danger:hover{border-color:#6b3a2c;background:rgba(192,71,58,.08);color:#f0b3a5}',
    '.bm-btn--sm{min-height:32px;padding:6px 10px;font-size:12px}',

    /* ----- модальное окно ----- */
    'body.bm-modal-open{overflow:hidden}',
    '.bm-backdrop{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:24px;overflow:hidden;background:rgba(8,6,5,.72);pointer-events:auto}',
    '.bm-backdrop[hidden]{display:none}',
    '.bm-dialog{position:relative;box-sizing:border-box;width:min(640px,100%);min-width:0;max-height:86vh;max-height:min(86vh,86dvh);overflow:auto;overscroll-behavior:contain;padding:22px 24px 24px;border:1px solid var(--line-2);border-radius:6px;background:#1a1410;color:var(--ink);box-shadow:0 26px 70px rgba(0,0,0,.65),0 0 0 1px rgba(0,0,0,.35);outline:none}',
    '.bm-dialog:focus{outline:none}',
    '.bm-dialog::-webkit-scrollbar{width:10px}',
    '.bm-dialog::-webkit-scrollbar-track{background:#130f0c}',
    '.bm-dialog::-webkit-scrollbar-thumb{background:#3a2c21;border:2px solid #130f0c;border-radius:6px}',
    '.bm-backdrop.is-dragover .bm-dialog{outline:2px dashed var(--ember);outline-offset:-8px}',

    '.bm-head{display:flex;align-items:flex-start;gap:16px}',
    '.bm-head-text{flex:1 1 auto;min-width:0}',
    '.bm-title{margin:0;color:var(--ink);font:400 26px/1.15 var(--f-display)}',
    '.bm-hint{margin:8px 0 0;max-width:58ch;color:var(--ink-dim);font-size:13px;line-height:1.5}',
    '.bm-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:400 22px/1 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease}',
    '.bm-close:hover{border-color:var(--ember);color:var(--ember)}',
    '.bm-close:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',

    /* ----- список билдов ----- */
    '.bm-list{display:flex;flex-direction:column;gap:8px;margin-top:16px}',
    '.bm-build{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;min-width:0;padding:12px 14px;border:1px solid var(--line);border-radius:4px;background:#16110e}',
    '.bm-build.is-active{border-color:rgba(255,138,61,.55);border-left:3px solid var(--ember);padding-left:12px;background:linear-gradient(180deg,#1e1712,#18120f)}',
    '.bm-build-info{flex:1 1 220px;min-width:0}',
    '.bm-build-top{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px}',
    '.bm-build-title{margin:0;color:var(--ink);font:400 17px/1.25 var(--f-display);overflow-wrap:anywhere}',
    '.bm-build-sub{margin:4px 0 0;color:var(--mute);font-size:12.5px;line-height:1.4;overflow-wrap:anywhere}',
    '.bm-build-meta{margin:5px 0 0;color:var(--ink-dim);font-size:12.5px;line-height:1.4;font-variant-numeric:tabular-nums}',
    '.bm-build-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-left:auto}',
    '.bm-now{display:inline-flex;align-items:center;gap:7px;padding:0 4px;color:var(--ember);font:500 12.5px/1.2 var(--f-body);white-space:nowrap}',
    '.bm-now::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg);box-shadow:0 0 8px rgba(255,138,61,.6)}',
    '.bm-empty{margin:0;padding:12px 2px;color:var(--mute);font-size:13px}',

    /* ----- подключение своего билда ----- */
    '.bm-add{margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}',
    '.bm-subtitle{display:flex;align-items:center;gap:8px;margin:0 0 10px;color:var(--ink);font:400 17px/1.2 var(--f-display)}',
    '.bm-subtitle::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg)}',
    '.bm-add-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
    '.bm-file{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;opacity:0;pointer-events:none}',
    '.bm-paste[hidden]{display:none}',
    '.bm-paste{margin-top:10px;padding:10px;border:1px dashed var(--line-2);border-radius:3px;background:#140f0c}',
    '.bm-paste-label{display:block;margin:0 0 6px;color:var(--mute);font-size:12px;line-height:1.4}',
    '.bm-textarea{display:block;box-sizing:border-box;width:100%;min-height:152px;resize:vertical;padding:9px 11px;border:1px solid var(--line-2);border-radius:2px;background:#0f0b09;color:var(--ink);font:400 12.5px/1.45 ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace;caret-color:var(--ember);tab-size:2}',
    '.bm-textarea::placeholder{color:var(--mute);opacity:.75}',
    '.bm-textarea:focus{outline:2px solid var(--ember);outline-offset:1px;border-color:var(--ember)}',
    '.bm-paste-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin-top:8px}',
    '.bm-paste-hint{color:var(--mute);font-size:12px;line-height:1.4}',
    '.bm-msg[hidden]{display:none}',
    '.bm-msg{margin:10px 0 0;padding:8px 10px;border:1px solid rgba(192,71,58,.5);border-left:3px solid var(--blood);border-radius:2px;background:rgba(192,71,58,.1);color:#e7a38f;font-size:13px;line-height:1.45;overflow-wrap:anywhere}',

    /* ----- шпаргалка ----- */
    '.bm-format{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}',
    '.bm-format > summary{display:flex;align-items:center;gap:8px;width:fit-content;color:var(--brass);font:500 13px/1.4 var(--f-body);cursor:pointer;list-style:none;user-select:none}',
    '.bm-format > summary::-webkit-details-marker{display:none}',
    '.bm-format > summary::before{content:"";flex:none;width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);transition:transform .15s ease}',
    '.bm-format[open] > summary::before{transform:rotate(45deg)}',
    '.bm-format > summary:hover{color:var(--ember)}',
    '.bm-format > summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.bm-fields{display:flex;flex-direction:column;gap:6px;margin:10px 0 0}',
    '.bm-field{display:grid;grid-template-columns:minmax(0,104px) minmax(0,1fr);gap:10px;align-items:baseline}',
    '.bm-fields dt{margin:0;color:var(--brass);font:400 12px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;overflow-wrap:anywhere}',
    '.bm-fields dd{margin:0;color:var(--ink-dim);font-size:12.5px;line-height:1.45}',
    '.bm-fields code{color:#ffd2b0;font:400 11.5px/1.4 ui-monospace,SFMono-Regular,Consolas,monospace}',

    /* ----- тост в #slot-layer ----- */
    '#slot-layer > .bm-toast{position:fixed;left:50%;bottom:26px;z-index:85;display:flex;align-items:center;gap:9px;box-sizing:border-box;max-width:min(92vw,560px);padding:10px 16px;border:1px solid var(--ember);border-radius:3px;background:#1e1611;color:var(--ink);font:600 13.5px/1.35 var(--f-body);text-align:left;box-shadow:0 12px 34px rgba(0,0,0,.55),0 0 22px rgba(255,138,61,.2);opacity:0;pointer-events:none;transform:translate(-50%,12px);transition:opacity .2s ease,transform .2s ease}',
    '#slot-layer > .bm-toast::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg);box-shadow:0 0 10px rgba(255,138,61,.7)}',
    '#slot-layer > .bm-toast.show{opacity:1;transform:translate(-50%,0)}',

    /* ----- адаптив ----- */
    '@media (max-width:640px){',
    '  .bm-bar{padding:10px 14px}',
    '  .bm-bar-btn{margin-left:0;width:100%}',
    '  .bm-backdrop{padding:12px}',
    '  .bm-dialog{padding:18px 16px 20px}',
    '  .bm-title{font-size:23px}',
    '  .bm-build-actions{margin-left:0;width:100%}',
    '  .bm-now{padding-left:0}',
    '}',
    '@media (max-width:420px){',
    '  .bm-field{grid-template-columns:1fr;gap:1px}',
    '  .bm-add-actions .bm-btn{flex:1 1 auto}',
    '}',
    '@media (prefers-reduced-motion:reduce){',
    '  #slot-layer > .bm-toast{transition:opacity .01s linear}',
    '}'
  ].join('\n');

  /* ---------- утилиты ---------- */
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function cloneTemplate(){
    return JSON.parse(JSON.stringify(TEMPLATE));
  }

  function plural(n, one, few, many){
    n = Math.abs(n) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }
  function stagesLabel(n){ return n + ' ' + plural(n, 'этап', 'этапа', 'этапов'); }
  function tasksLabel(n){ return n + ' ' + plural(n, 'задача', 'задачи', 'задач'); }

  function fieldRow(name, html){
    return '<div class="bm-field"><dt>' + name + '</dt><dd>' + html + '</dd></div>';
  }

  function injectStyle(){
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- разметка ---------- */
  var PANEL_HTML =
    '<section class="slot-panel bm-bar" id="bm-bar" aria-label="Текущий билд">' +
      '<span class="bm-bar-label">Билд:</span>' +
      '<span class="bm-bar-title" id="bm-bar-title"></span>' +
      '<span class="bm-badge bm-badge--builtin" id="bm-bar-badge"></span>' +
      '<button type="button" class="bm-btn bm-btn--accent bm-bar-btn" id="bm-open" aria-haspopup="dialog" aria-controls="bm-dialog" aria-expanded="false">Сменить / подключить билд</button>' +
    '</section>';

  var MODAL_HTML =
    '<div class="bm-backdrop" id="bm-backdrop" hidden>' +
      '<div class="bm-dialog" id="bm-dialog" role="dialog" aria-modal="true" aria-labelledby="bm-title" aria-describedby="bm-hint" tabindex="-1">' +
        '<div class="bm-head">' +
          '<div class="bm-head-text">' +
            '<h2 class="bm-title" id="bm-title">Билды</h2>' +
            '<p class="bm-hint" id="bm-hint">' + HINT_TEXT + '</p>' +
          '</div>' +
          '<button type="button" class="bm-close" id="bm-close" aria-label="Закрыть окно билдов">×</button>' +
        '</div>' +
        '<div class="bm-list" id="bm-list" role="list" aria-label="Список билдов"></div>' +
        '<section class="bm-add" aria-labelledby="bm-add-title">' +
          '<h3 class="bm-subtitle" id="bm-add-title">Подключить свой билд</h3>' +
          '<div class="bm-add-actions">' +
            '<button type="button" class="bm-btn bm-btn--primary" data-bm-action="pick-file">Подключить из файла</button>' +
            '<button type="button" class="bm-btn" id="bm-paste-toggle" data-bm-action="toggle-paste" aria-expanded="false" aria-controls="bm-paste">Вставить текст</button>' +
            '<button type="button" class="bm-btn" data-bm-action="download-template">Скачать шаблон</button>' +
            '<input type="file" class="bm-file" id="bm-file" accept=".json,application/json" tabindex="-1" aria-hidden="true">' +
          '</div>' +
          '<div class="bm-paste" id="bm-paste" hidden>' +
            '<label class="bm-paste-label" for="bm-json">Вставь текст билда в поле и нажми «Подключить»</label>' +
            '<textarea class="bm-textarea" id="bm-json" rows="8" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder=\'{"title": "Мой билд", "STAGES": [...]}\'></textarea>' +
            '<div class="bm-paste-actions">' +
              '<button type="button" class="bm-btn bm-btn--primary" data-bm-action="import-json">Подключить</button>' +
              '<span class="bm-paste-hint">Файл билда можно перетащить прямо в это окно.</span>' +
            '</div>' +
          '</div>' +
          '<p class="bm-msg" id="bm-msg" role="alert" aria-live="assertive" hidden></p>' +
          '<details class="bm-format">' +
            '<summary>Формат файла</summary>' +
            '<dl class="bm-fields">' +
              fieldRow('title', 'название билда — обязательно; рядом можно задать <code>short</code>, <code>subtitle</code>, <code>character</code>.') +
              fieldRow('STAGES', 'обязателен: массив этапов, у каждого <code>from</code> и <code>to</code> в уровнях 1–100, <code>title</code> и <code>tasks</code>; ещё внутри можно <code>act</code>, <code>lead</code>, <code>weapon</code>, <code>notes</code>, <code>skills</code>, <code>GEAR</code>, <code>STATS</code>, <code>SHOP</code>, <code>ENCOUNTERS</code>, <code>MISTAKES</code>.') +
              fieldRow('tasks', 'задачи этапа: <code>[{ id?, text }]</code>; <code>text</code> обязателен, <code>id</code> можно не указывать — сгенерируется.') +
              fieldRow('skills', 'навыки этапа: <code>[{ name, ru, role, when?, priority?, how?, sup: ["…"] }]</code>; <code>sup</code> — список камней поддержки, <code>when</code> — когда взять («с 22–23 ур.»), <code>priority</code> — «обязательно» или «по желанию», <code>how</code> — как применять / комбо.') +
              fieldRow('GEAR', 'экипировка этапа по слотам: <code>[{ slot, text }]</code>; <code>slot</code> — «Оружие», «Шлем», «Броня», «Перчатки», «Обувь», «Пояс», «Амулет», «Кольца», «Обереги» или «Фляги», <code>text</code> — что искать. Блок «Экипировка».') +
              fieldRow('STATS', 'цели по статам к уровню: <code>[{ when, text }]</code>; <code>when</code> — «к 23 ур.», <code>text</code> — «Жизнь 700+, резисты 50–75%…». Блок «Цели по статам».') +
              fieldRow('SHOP', 'что купить или достать к этапу: <code>[{ item, text }]</code>; <code>item</code> — название, <code>text</code> — зачем, где и сколько. Блок «Что купить».') +
              fieldRow('ENCOUNTERS', 'боссы и опасные моменты: <code>[{ name, text }]</code>; как бить и чего беречься. Блок «Боссы и опасности».') +
              fieldRow('MISTAKES', 'частые ошибки этапа: <code>["…", "…"]</code> — массив строк. Блок «Частые ошибки».') +
              fieldRow('TREE', 'ключевые узлы дерева по порядку: <code>[{ name, when?, level?, points?, note? }]</code>; <code>level</code> — целевой уровень (число или строка вроде <code>"10–15"</code>), <code>points</code> — сколько очков пассивок примерно по маршруту, <code>note</code> — короткая подсказка. Чек-лист в боковой панели, первый неотмеченный узел подсвечивается.') +
              fieldRow('TREE_PLAN', 'маршрут по дереву по уровням: <code>[{ when, title, text }]</code>; в <code>when</code> можно писать и уровни, и очки («16–23 ур. · ~21 очко»); показывается над списком узлов.') +
              fieldRow('TREE_AVOID', 'чего не брать в дереве: <code>["…", "…"]</code> — массив строк; показывается компактным блоком «Не бери» под списком узлов.') +
              fieldRow('LINKS', 'ссылки на планировщик/гайд: <code>[{ title, url }]</code>; только обычные веб-ссылки.') +
              fieldRow('PREP', 'чек-лист подготовки: <code>[{ id, label }]</code>; <code>id</code> — id готовой задачи из <code>STAGES</code> (как в билде Дуэлянта: берёшь готовую задачу), чтобы галочка шла в зачёт прогресса.') +
              fieldRow('ROTATIONS', 'ротации: <code>{ id этапа: { packs, boss, dont: ["…"] } }</code>.') +
              fieldRow('MILESTONES', 'вехи: <code>[{ threshold, title, ready? }]</code>; <code>threshold</code> — уровень от 1 до 100.') +
              fieldRow('FARMING', 'способы фарма в эндгейме под билд: <code>[{ title, tag, text, needs }]</code>; <code>tag</code> — короткая метка («для быстрого клира», «бюджетно»), <code>text</code> — почему подходит билду, <code>needs</code> — что нужно для старта. Панель «Фарм в эндгейме».') +
              fieldRow('id', 'латиница, цифры, дефис или подчёркивание; если нет или занят — сгенерируется новый.') +
            '</dl>' +
          '</details>' +
        '</section>' +
      '</div>' +
    '</div>';

  /* ---------- инициализация ---------- */
  var app = window.BuildApp;
  if (!app) return;

  var inited = false;
  var isOpen = false;
  var lastFocus = null;
  var dragDepth = 0;
  var downOnBackdrop = null;
  var readSeq = 0;

  var barEl, barTitleEl, barBadgeEl, openBtn;
  var layer, overlayRoot, backdrop, dialog, listEl, closeBtn, fileInput, pasteToggle, pasteEl, jsonInput, msgEl, toastEl, toastTimer, toastRemoveTimer;

  function init(){
    if (inited) return;
    var slot = document.getElementById('slot-buildbar');
    if (!slot || document.getElementById('bm-bar')) { inited = true; return; }
    inited = true;

    injectStyle();

    layer = document.getElementById('slot-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'slot-layer';
      (document.body || document.documentElement).appendChild(layer);
    }
    overlayRoot = layer;

    /* панель */
    var barWrap = document.createElement('div');
    barWrap.innerHTML = PANEL_HTML;
    barEl = barWrap.firstChild;
    slot.appendChild(barEl);
    barTitleEl = document.getElementById('bm-bar-title');
    barBadgeEl = document.getElementById('bm-bar-badge');
    openBtn = document.getElementById('bm-open');

    /* модалка (внутри #slot-layer, чтобы тосты были поверх неё) */
    var modalWrap = document.createElement('div');
    modalWrap.innerHTML = MODAL_HTML;
    backdrop = modalWrap.firstChild;
    overlayRoot.appendChild(backdrop);
    dialog = document.getElementById('bm-dialog');
    listEl = document.getElementById('bm-list');
    closeBtn = document.getElementById('bm-close');
    fileInput = document.getElementById('bm-file');
    pasteToggle = document.getElementById('bm-paste-toggle');
    pasteEl = document.getElementById('bm-paste');
    jsonInput = document.getElementById('bm-json');
    msgEl = document.getElementById('bm-msg');

    bindEvents();
    wrapApi();
    refreshBar();

    app.on('build', onBuildChanged);
    app.on('render', refreshBar);

    /* небольшой публичный хук для тестов и отладки */
    window.BuildManager = {
      open: openModal,
      close: closeModal,
      refresh: refreshBar,
      template: cloneTemplate
    };
  }

  /* ---------- данные ---------- */
  function buildMeta(id){
    var list = app.getBuilds ? (app.getBuilds() || []) : [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function refreshBar(){
    if (!barEl) return;
    var active = app.getActiveBuild ? app.getActiveBuild() : null;
    if (!active) return;
    var title = active.title || 'Без названия';
    if (barTitleEl.textContent !== title) barTitleEl.textContent = title;
    var meta = buildMeta(active.id);
    var builtin = meta ? !!meta.builtin : false;
    var label = builtin ? 'встроенный' : 'свой';
    if (barBadgeEl.textContent !== label) barBadgeEl.textContent = label;
    barBadgeEl.className = 'bm-badge ' + (builtin ? 'bm-badge--builtin' : 'bm-badge--custom');
    barEl.setAttribute('aria-label', 'Текущий билд: ' + title);
  }

  function renderList(){
    if (!listEl) return;
    var activeInList = isOpen && listEl.contains(document.activeElement);
    var builds = app.getBuilds ? (app.getBuilds() || []) : [];
    if (!builds.length) {
      listEl.innerHTML = '<p class="bm-empty">Билдов пока нет — подключи свой из файла или шаблона.</p>';
      return;
    }
    var html = '';
    for (var i = 0; i < builds.length; i++) {
      var b = builds[i];
      var active = !!b.active;
      var id = esc(b.id);
      var kindCls = b.builtin ? 'bm-badge--builtin' : 'bm-badge--custom';
      var kindText = b.builtin ? 'встроенный' : 'подключён';
      var nStages = Math.max(0, +b.stages || 0);
      var nTasks = Math.max(0, +b.tasks || 0);
      html += '<article class="bm-build' + (active ? ' is-active' : '') + '" role="listitem" data-build-id="' + id + '"' + (active ? ' aria-current="true"' : '') + '>' +
        '<div class="bm-build-info">' +
          '<div class="bm-build-top">' +
            '<h3 class="bm-build-title">' + esc(b.title) + '</h3>' +
            '<span class="bm-badge ' + kindCls + '">' + kindText + '</span>' +
          '</div>' +
          (b.subtitle ? '<p class="bm-build-sub">' + esc(b.subtitle) + '</p>' : '') +
          '<p class="bm-build-meta">' + esc(stagesLabel(nStages)) + ' · ' + esc(tasksLabel(nTasks)) + '</p>' +
        '</div>' +
        '<div class="bm-build-actions">' +
          (active
            ? '<span class="bm-now">сейчас</span>'
            : '<button type="button" class="bm-btn bm-btn--primary bm-btn--sm" data-bm-action="select" data-id="' + id + '">Выбрать</button>') +
          '<button type="button" class="bm-btn bm-btn--sm" data-bm-action="download" data-id="' + id + '">Скачать в файл</button>' +
          (!b.builtin ? '<button type="button" class="bm-btn bm-btn--sm bm-btn--danger" data-bm-action="remove" data-id="' + id + '">Удалить</button>' : '') +
        '</div>' +
      '</article>';
    }
    listEl.innerHTML = html;
    /* если перерисовка выбила фокус из списка — возвращаем его в окно */
    if (activeInList && !dialog.contains(document.activeElement)) {
      try { dialog.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  /* ---------- тосты ---------- */
  function toast(msg){
    if (!layer || !msg) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'bm-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      toastEl.setAttribute('aria-atomic', 'true');
    }
    clearTimeout(toastTimer);
    clearTimeout(toastRemoveTimer);
    toastEl.textContent = String(msg);
    if (toastEl.parentNode !== layer) layer.appendChild(toastEl);
    void toastEl.offsetWidth;
    toastEl.classList.add('show');
    toastTimer = setTimeout(function(){
      if (!toastEl) return;
      toastEl.classList.remove('show');
      toastRemoveTimer = setTimeout(function(){
        if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
      }, TOAST_FADE_MS);
    }, TOAST_MS);
  }

  /* ---------- модалка: открытие / закрытие / фокус ---------- */
  function clearMessage(){
    if (!msgEl) return;
    msgEl.textContent = '';
    msgEl.hidden = true;
  }

  function setMessage(text){
    if (!msgEl) return;
    msgEl.textContent = String(text || '');
    msgEl.hidden = !text;
    if (text && msgEl.scrollIntoView) {
      try { msgEl.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
  }

  function openModal(){
    if (!backdrop || isOpen) return;
    isOpen = true;
    downOnBackdrop = null;
    dragDepth = 0;
    lastFocus = document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : openBtn;
    clearMessage();
    renderList();
    backdrop.hidden = false;
    document.body.classList.add('bm-modal-open');
    if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
    try { dialog.focus({ preventScroll: true }); } catch (e) { try { dialog.focus(); } catch (e2) {} }
  }

  function closeModal(){
    if (!backdrop || !isOpen) return;
    isOpen = false;
    readSeq++; /* отменяем незавершённое чтение файла */
    dragDepth = 0;
    downOnBackdrop = null;
    backdrop.classList.remove('is-dragover');
    backdrop.hidden = true;
    document.body.classList.remove('bm-modal-open');
    if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
    var target = lastFocus;
    lastFocus = null;
    if (target && target !== document.body && document.documentElement.contains(target) && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) {} }
    }
  }

  function focusableInDialog(){
    var nodes = dialog.querySelectorAll('button, [href], input:not([type="file"]), textarea, select, summary, [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.disabled || n.hidden) continue;
      if (n.getClientRects().length === 0) continue;
      out.push(n);
    }
    return out;
  }

  function onKeydown(e){
    if (!isOpen) return;
    var key = e.key;
    if (key === 'Escape' || key === 'Esc' || e.keyCode === 27) {
      e.preventDefault();
      e.stopPropagation();
      closeModal();
      return;
    }
    if (key === 'Tab' || e.keyCode === 9) {
      var items = focusableInDialog();
      if (!items.length) {
        e.preventDefault();
        try { dialog.focus({ preventScroll: true }); } catch (err) {}
        return;
      }
      var first = items[0];
      var last = items[items.length - 1];
      var cur = document.activeElement;
      if (e.shiftKey) {
        if (cur === first || cur === dialog || !dialog.contains(cur)) {
          e.preventDefault();
          last.focus();
        }
      } else if (cur === last || cur === dialog || !dialog.contains(cur)) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  /* ---------- скачивание ---------- */
  function downloadJson(obj, filename){
    if (!obj) return false;
    var url = null;
    var a = null;
    try {
      var blob = new Blob([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
      url = URL.createObjectURL(blob);
      a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      return true;
    } catch (e) {
      return false;
    } finally {
      if (a && a.parentNode) a.parentNode.removeChild(a);
      if (url) {
        (function(u){
          setTimeout(function(){ try { URL.revokeObjectURL(u); } catch (e) {} }, 1000);
        })(url);
      }
    }
  }

  function buildFileName(id){
    return String(id || 'build').replace(/[^a-z0-9._-]+/gi, '-') + '.build.json';
  }

  function downloadBuild(id){
    var data = app.exportBuild(id);
    if (!data) { toast(MSG_DOWNLOAD); return; }
    if (!downloadJson(data, buildFileName(data.id || id))) toast(MSG_DOWNLOAD);
  }

  function downloadTemplate(){
    if (!downloadJson(cloneTemplate(), 'build-template.json')) toast(MSG_DOWNLOAD);
  }

  /* ---------- выбор / удаление ---------- */
  function chooseBuild(id){
    if (!id) return;
    if (!app.switchBuild(id)) { toast(MSG_SWITCH); return; }
    var b = app.getActiveBuild ? app.getActiveBuild() : null;
    var title = b && b.title ? b.title : id;
    closeModal();
    toast('Билд подключён: ' + title);
  }

  function removeBuildById(id){
    var meta = buildMeta(id);
    if (!meta || meta.builtin) return;
    if (!window.confirm('Удалить билд «' + meta.title + '»? Его прогресс тоже удалится.')) return;
    if (!app.removeBuild(id)) { toast(MSG_DELETE); return; }
    renderList();
    toast('Билд удалён: ' + meta.title);
  }

  /* ---------- импорт ---------- */
  function resetImportUi(){
    if (fileInput) fileInput.value = '';
    if (jsonInput) jsonInput.value = '';
    setPasteOpen(false);
    clearMessage();
  }

  function setPasteOpen(open){
    if (!pasteEl || !pasteToggle) return;
    pasteEl.hidden = !open;
    pasteToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function togglePaste(){
    if (!pasteEl || !pasteToggle) return;
    var next = pasteEl.hidden;
    setPasteOpen(next);
    clearMessage();
    if (next) {
      try { jsonInput.focus(); } catch (e) {}
    }
  }

  function importText(text){
    clearMessage();
    var src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    if (!src.trim()) {
      setMessage(MSG_EMPTY);
      return false;
    }

    var raw;
    try {
      raw = JSON.parse(src);
    } catch (e) {
      setMessage(MSG_JSON);
      return false;
    }

    var pre = app.validateBuild(raw);
    if (!pre || !pre.ok) {
      var err = (pre && pre.error) ? pre.error : 'неизвестная ошибка';
      setMessage('Не получилось подключить: ' + err + (/[.!?…]$/.test(err) ? '' : '.'));
      return false;
    }

    var res = app.addBuild(raw);
    if (!res || !res.ok) {
      var err2 = (res && res.error) ? res.error : 'неизвестная ошибка';
      setMessage('Не получилось подключить: ' + err2 + (/[.!?…]$/.test(err2) ? '' : '.'));
      return false;
    }

    var renamed = !!(pre.build && res.build && res.build.id !== pre.build.id);
    var switched = app.switchBuild(res.build.id);
    if (!switched) {
      renderList();
      setMessage(MSG_ADD);
      return false;
    }

    resetImportUi();
    closeModal();
    toast('Билд подключён: ' + res.build.title + (renamed ? ' (новый код билда: ' + res.build.id + ')' : ''));
    return true;
  }

  function readBuildFile(file){
    if (!file) return;
    clearMessage();
    var seq = ++readSeq;
    var reader;
    try {
      reader = new FileReader();
    } catch (e) {
      setMessage(MSG_READ);
      return;
    }
    reader.onload = function(){
      if (seq !== readSeq || !isOpen) return;
      importText(String(reader.result == null ? '' : reader.result));
    };
    reader.onerror = function(){
      if (seq !== readSeq || !isOpen) return;
      setMessage(MSG_READ);
    };
    reader.onabort = function(){};
    try {
      reader.readAsText(file, 'utf-8');
    } catch (e) {
      if (seq === readSeq && isOpen) setMessage(MSG_READ);
    }
  }

  /* ---------- drag & drop файла в окно ---------- */
  function hasFiles(e){
    var dt = e.dataTransfer;
    if (!dt) return false;
    var types = dt.types;
    if (!types) return false;
    for (var i = 0; i < types.length; i++) if (types[i] === 'Files') return true;
    return false;
  }

  /* ---------- события ---------- */
  function onBuildChanged(){
    refreshBar();
    if (isOpen) renderList();
  }

  /* BuildApp.addBuild/removeBuild не шлют событий, поэтому если их зовут
     снаружи при открытой модалке — сами обновляем список. */
  var apiWrapped = false;
  function wrapApi(){
    if (apiWrapped) return;
    apiWrapped = true;
    var origAdd = app.addBuild;
    var origRemove = app.removeBuild;
    if (typeof origAdd === 'function') {
      app.addBuild = function(raw){
        var res = origAdd.apply(app, arguments);
        if (isOpen) renderList();
        return res;
      };
    }
    if (typeof origRemove === 'function') {
      app.removeBuild = function(id){
        var res = origRemove.apply(app, arguments);
        if (isOpen) renderList();
        return res;
      };
    }
  }

  function onDialogClick(e){
    var target = e.target && e.target.closest ? e.target.closest('[data-bm-action]') : null;
    if (!target || !dialog.contains(target)) return;
    var action = target.getAttribute('data-bm-action');
    var id = target.getAttribute('data-id');
    if (action === 'select') chooseBuild(id);
    else if (action === 'download') downloadBuild(id);
    else if (action === 'remove') removeBuildById(id);
    else if (action === 'pick-file') {
      fileInput.value = '';
      fileInput.click();
    }
    else if (action === 'toggle-paste') togglePaste();
    else if (action === 'import-json') importText(jsonInput.value);
    else if (action === 'download-template') downloadTemplate();
  }

  function bindEvents(){
    openBtn.addEventListener('click', openModal);
    closeBtn.addEventListener('click', closeModal);
    dialog.addEventListener('click', onDialogClick);

    backdrop.addEventListener('mousedown', function(e){
      downOnBackdrop = e.target === backdrop;
    });
    backdrop.addEventListener('click', function(e){
      if (e.target !== backdrop) return;
      if (downOnBackdrop === false) { downOnBackdrop = null; return; }
      downOnBackdrop = null;
      closeModal();
    });

    fileInput.addEventListener('change', function(){
      var f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (f) readBuildFile(f);
    });

    backdrop.addEventListener('dragenter', function(e){
      if (!isOpen || !hasFiles(e)) return;
      e.preventDefault();
      dragDepth++;
      backdrop.classList.add('is-dragover');
    });
    backdrop.addEventListener('dragover', function(e){
      if (!isOpen || !hasFiles(e)) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'copy'; } catch (err) {}
    });
    backdrop.addEventListener('dragleave', function(e){
      if (!backdrop.classList.contains('is-dragover')) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) backdrop.classList.remove('is-dragover');
    });
    backdrop.addEventListener('drop', function(e){
      e.preventDefault();
      dragDepth = 0;
      backdrop.classList.remove('is-dragover');
      if (!isOpen || !hasFiles(e)) return;
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) readBuildFile(f);
    });

    document.addEventListener('keydown', onKeydown, true);
  }

  if (document.getElementById('slot-buildbar')) init();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
