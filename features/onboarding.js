/* features/onboarding.js — онбординг «Первые 5 минут» и кнопки «?» у заголовков панелей.
 *
 * Подключается после app.js, ux-tweaks.js и панелей (можно в конец списка скриптов).
 * Использует только window.BuildApp (v2), слоты #slot-tools / #slot-layer; стили встроены.
 * Ключи localStorage: poe2-onboarding-done-v1 (тур пройден/пропущен),
 * poe2-duelist-autolevel-auto (общий с features/autolevel.js).
 */
(function(){
  'use strict';

  var B = window.BuildApp;
  if (!B || typeof B.getLevel !== 'function') return;

  var DONE_KEY = 'poe2-onboarding-done-v1';
  var AUTO_KEY = 'poe2-duelist-autolevel-auto';
  var STYLE_ID = 'onb-style';
  var BACKDROP_ID = 'onb-backdrop';
  var DIALOG_ID = 'onb-dialog';
  var POP_ID = 'onb-pop';
  var TOUR_ID = 'onb-tour';
  var TOAST_TEXT = 'Подсказки всегда можно открыть кнопкой „?“ у заголовков панелей';

  /* ---------- словарь «?»: заголовок панели → что тут и когда сюда заходить ---------- */
  var DICT = {
    'Следующий шаг': 'Одна задача, которую стоит сделать прямо сейчас, и кнопка «Сделал» — она сразу ставит галочку. Заглядывай сюда после каждого уровня или когда не знаешь, чем заняться дальше.',
    'Шпаргалка': 'Короткая ротация для текущего этапа: что жать на пачках мобов, что на боссе и чего не делать. Открывай перед боем или когда начнёшь часто умирать.',
    'Сейчас': 'Твой текущий этап прокачки: навыки, экипировка, цели по статам и список задач с галочками. Сюда смотришь чаще всего — остальные панели только помогают.',
    'Дерево — схема': 'Наглядная схема пути по дереву пассивок с ключевыми узлами. Заглядывай перед тем, как тратить очки пассивок.',
    'Дерево пассивок': 'Маршрут по дереву: какие узлы брать по порядку, сколько очков у тебя примерно есть и чего избегать. Сверяйся, когда повышаешь уровень и получаешь новое очко.',
    'Подготовка': 'Чек-лист перед сменой этапа или сложным местом: что уже готово и чего не хватает. Заходи сюда перед боссом или когда собираешь новый набор навыков.',
    'Пройдено': 'Общий прогресс по билду: сколько галочек отмечено из всех задач и дерева. Сюда смотришь, чтобы понять, сколько осталось.',
    'Где ты сейчас': 'Показывает акт и зону, где ты находишься в игре. Полезно, если потерялся в кампании и не помнишь, куда идти дальше.',
    'Автоуровень': 'Подтягивает уровень и зону из лога игры, когда трекер открыт через Запуск.bat. Здесь же можно указать ник с pathofexile.com и включить или выключить автоподстановку уровня.',
    'Журнал': 'История твоих галочек, уровня и заметок по времени. Заглядывай, если хочется вспомнить, когда и что ты отмечал.',
    'Заметки': 'Личные записи: ник в игре, что купить, что проверить. Сохраняются вместе с прогрессом в этом браузере.',
    'Бэкап прогресса': 'Сохраняет галочки, уровень и заметки в файл и умеет загрузить их обратно. Пригодится при переходе на другой браузер или компьютер.',
    'Помощник в крафте': 'Простые планы крафта экипировки под билд и калькулятор урона оружия. Заходи, когда хочется улучшить снаряжение, но не знаешь, с чего начать и стоит ли тратить валюту.',
    'Полезное': 'Сборник коротких советов для новичка: что важно знать про игру и прокачку. Пробеги глазами, когда не понимаешь, почему в игре что-то идёт не так.',
    'Фарм в эндгейме': 'Способы фарма валюты и карт после кампании, которые подходят этому билду. Открывай, когда закончишь сюжет и захочется одеться к Жертве Оро.',
    'Словарь новичка': 'Термины Path of Exile 2 простыми словами: что такое резисты, урон, поддержки и остальное. Сюда заглядывай, если в тексте встретилось незнакомое слово.',
    'Вся дорога': 'Все этапы прокачки от первого до последнего уровня: нажми на этап, чтобы раскрыть его задачи, навыки и экипировку. Удобно заглянуть вперёд или вернуться к прошлому этапу.',
    'Мои статы': 'Твои текущие характеристики персонажа и сравнение с целями этапа. Заходи, когда не уверен, хватает ли здоровья и резистов.',
    'Перед боссом': 'Короткий чек-лист перед боссом: что проверить в экипировке, навыках и флягах. Открывай за минуту до важного боя.',
    'Копилка и план покупок': 'Сколько валюты накоплено и на что её тратить в первую очередь. Планируй покупки заранее, чтобы не потратить всё на ерунду.',
    'Дневник смертей': 'Записи о смертях: где и от кого ты погиб. Помогает заметить, что именно тебя убивает, и исправить это.',
    'Я застрял': 'Короткие ответы на частые проблемы: не хватает урона, умираешь, не знаешь, куда идти. Начни отсюда, если что-то не получается.',
    'Билды': 'Список билдов: можно переключиться на другой, подключить свой из файла или скачать шаблон. У каждого билда свой отдельный прогресс.',
    'Сборка камней': 'Какие навыки и поддержки собрать, что каждая поддержка делает, откуда взять камень и чем его заменить. Заглядывай, когда не хватает камня или непонятно, что с чем соединять.',
    'Если что-то пошло не так': 'Скорая помощь по узким ситуациям (не хватает Силы, дорогой меч, провалил испытание) и ответы на частые вопросы по билду. Открывай, когда застрял в конкретном месте.',
    'Три кошелька и развилка': 'Что покупать, если денег мало, и что стоит взять при достатке — для каждой ключевой точки билда. Плюс сравнение вариантов на 54 уровень: свапаться на Жертву Оро или пока остаться на Вихре.',
    'Как это сделать в игре': 'Пошаговые инструкции по интерфейсу игры: вставить поддержку, включить ауру, сменить набор оружия, сбросить пассивки, поднять качество, разобрать хлам, открыть испытание. Сюда — если совет есть, а как его сделать — непонятно.',
    'Тренер: мини-уроки': 'Короткие уроки для новичка по механикам билда: стойка, резисты, лич, дух, фляги, как читать предмет, поддержки, восхождение, наборы оружия, Адский шаг. Каждый урок — с вопросом и маленьким заданием.',
    'Дневник фарма': 'Записывай сессии фарма (способ, минуты, добыча) — панель посчитает доход в час по каждому способу и покажет, что выгоднее именно тебе. Плюс сравнение стратегий.',
    'Атлас и боссы': 'Отметки прогресса эндгейма: пройденные тиры Атласа, очки пассивок Атласа и убитые Верховные боссы. Открывай, когда начнёшь Атлас после Акта 6.',
    'Старое против нового': 'Сравнение двух предметов: оружия (урон в секунду и разница в %) или брони/кольца (жизнь, резисты, атрибуты). Покажет, стоит ли менять текущую вещь на новую.',
    'Бюджет пассивок': 'Сколько очков пассивок у тебя доступно, сколько уже вложено по маршруту и когда откроется следующий узел. Сверяйся перед тем, как тратить новые очки.',
    'Сессия из лога': 'Сколько ты играл сегодня и в каких зонах провёл больше времени — по логу игры. Плюс лента последних событий: входы в зоны, уровни, смерти.',
    'Значки и достижения': 'Печати этапов, пороги 23 и 54 уровня и локальные ачивки за прогресс. Просто приятный повод отметить, как далеко ты зашёл.',
    'Гайд: умения и поддержки': 'Полный справочник: что делает каждое умение, какие поддержки к нему ставить, что делает каждая поддержка и в каком порядке собирать связки. Сюда — когда непонятно, что с чем соединять.',
    'Нужные предметы — где купить': 'Список нужных вещей с готовыми ссылками: кнопка «Торговля» открывает поиск на официальном сайте торговли, «База» — страницу предмета на poe2db, «Копировать» копирует название. Плюс блок «Что заменить первым».'
  };
  var KEYS = Object.keys(DICT).sort(function(a, b){ return b.length - a.length; });

  /* ---------- styles ---------- */
  var CSS = [
    /* онбординг: backdrop + окно */
    'body.onb-modal-open{overflow:hidden}',
    '.onb-backdrop{position:fixed;inset:0;z-index:85;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:24px;overflow:hidden;background:rgba(8,6,5,.8);pointer-events:auto}',
    '.onb-backdrop[hidden]{display:none}',
    '.onb-dialog{position:relative;box-sizing:border-box;width:min(560px,100%);min-width:0;max-height:90vh;max-height:min(90vh,90dvh);overflow:auto;overscroll-behavior:contain;padding:24px;border:1px solid var(--line-2);border-radius:6px;background:#1a1410;color:var(--ink);box-shadow:0 26px 70px rgba(0,0,0,.65),0 0 0 1px rgba(0,0,0,.35),0 0 60px -20px rgba(255,138,61,.25);outline:none;font-family:var(--f-body)}',
    '.onb-dialog:focus{outline:none}',
    '.onb-dialog::-webkit-scrollbar{width:10px}',
    '.onb-dialog::-webkit-scrollbar-track{background:#130f0c}',
    '.onb-dialog::-webkit-scrollbar-thumb{background:#3a2c21;border:2px solid #130f0c;border-radius:6px}',

    '.onb-top{display:flex;align-items:center;gap:10px;margin:0 0 14px}',
    '.onb-eyebrow{display:inline-flex;align-items:center;gap:8px;min-width:0;color:var(--brass);font:500 11.5px/1.2 var(--f-body);letter-spacing:.09em;text-transform:uppercase}',
    '.onb-eyebrow::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg);box-shadow:0 0 8px rgba(255,138,61,.55)}',
    '.onb-steps{margin-left:auto;display:inline-flex;align-items:center;gap:8px}',
    '.onb-dots{display:inline-flex;align-items:center;gap:5px}',
    '.onb-dots i{display:block;width:6px;height:6px;transform:rotate(45deg);border:1px solid var(--line-2);background:transparent;transition:background-color .15s ease,border-color .15s ease}',
    '.onb-dots i.on{background:var(--ember);border-color:var(--ember)}',
    '.onb-count{color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.onb-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:400 21px/1 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease}',
    '.onb-close:hover{border-color:var(--ember);color:var(--ember)}',
    '.onb-close:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',

    '.onb-title{margin:0 0 10px;color:var(--ink);font:400 26px/1.15 var(--f-display);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.onb-desc{margin:0;color:var(--ink-dim);font-size:14.5px;line-height:1.58;max-width:52ch}',
    '.onb-points{list-style:none;margin:16px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}',
    '.onb-points li{position:relative;padding-left:18px;color:var(--ink-dim);font-size:13.5px;line-height:1.5}',
    '.onb-points li::before{content:"";position:absolute;left:2px;top:.55em;width:6px;height:6px;background:var(--ember);transform:rotate(45deg)}',
    '.onb-points b{color:var(--ink);font-weight:600}',
    '.onb-hint{margin:12px 0 0;color:var(--mute);font-size:12.5px;line-height:1.45}',

    /* шаг 2: уровень */
    '.onb-lvl-wrap{margin:16px 0 4px;padding:14px 16px 12px;border:1px solid var(--line);border-radius:3px;background:linear-gradient(180deg,#16110e,#130f0c)}',
    '.onb-lvl-line{display:flex;align-items:baseline;gap:10px;margin-bottom:12px}',
    '.onb-lvl{color:var(--ink);font:400 60px/.9 var(--f-display);font-variant-numeric:tabular-nums;text-shadow:0 0 30px rgba(255,138,61,.28)}',
    '.onb-lvl-unit{color:var(--mute);font-size:13.5px}',
    '.onb-range{width:100%}',
    '.onb-range:focus-visible{outline:2px solid var(--ember);outline-offset:4px}',
    '.onb-range-ends{display:flex;justify-content:space-between;margin-top:10px;color:var(--mute);font-size:11.5px;line-height:1;font-variant-numeric:tabular-nums}',

    /* шаг 3: чекбокс автоуровня */
    '.onb-check{position:relative;display:flex;align-items:flex-start;gap:10px;margin:16px 0 0;padding:11px 12px;border:1px solid var(--line);border-radius:3px;background:#15100d;color:var(--ink);font-size:14px;line-height:1.4;cursor:pointer;-webkit-user-select:none;user-select:none;transition:border-color .15s ease}',
    '.onb-check:hover{border-color:var(--line-2)}',
    '.onb-cb{position:absolute;opacity:0;width:1px;height:1px;margin:0}',
    '.onb-cb-box{flex:none;width:18px;height:18px;margin-top:1px;border:1.5px solid #5b4a39;background:#110d0a;position:relative}',
    '.onb-cb:checked + .onb-cb-box{background:var(--ember);border-color:var(--ember)}',
    '.onb-cb:checked + .onb-cb-box::after{content:"";position:absolute;left:5px;top:1px;width:5px;height:10px;border:solid #14100d;border-width:0 2.5px 2.5px 0;transform:rotate(40deg)}',
    '.onb-cb:focus-visible + .onb-cb-box{outline:2px solid var(--ember);outline-offset:2px}',

    /* кнопки подвала */
    '.onb-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:22px;padding-top:16px;border-top:1px solid var(--line)}',
    '.onb-foot-left{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
    '.onb-btn{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:36px;padding:9px 14px;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink-dim);font:500 13px/1.15 var(--f-body);cursor:pointer;white-space:nowrap;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.onb-btn:hover{border-color:var(--ember);color:var(--ember)}',
    '.onb-btn:active{background:#221810}',
    '.onb-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.onb-btn[hidden]{display:none}',
    '.onb-btn--ghost{background:none;border-color:transparent;color:var(--mute);padding-left:10px;padding-right:10px}',
    '.onb-btn--ghost:hover{background:rgba(255,255,255,.03);border-color:var(--line-2);color:var(--ink)}',
    '.onb-btn--primary{margin-left:auto;min-width:112px;border-color:var(--ember);background:linear-gradient(180deg,#ff9a55,var(--ember));color:#1a0f08;font-weight:600;box-shadow:0 6px 18px -10px rgba(255,138,61,.8)}',
    '.onb-btn--primary:hover{border-color:#ffb074;background:linear-gradient(180deg,#ffb074,#ff9850);color:#1a0f08}',
    '.onb-btn--primary:active{border-color:var(--ember-deep);background:var(--ember-deep);color:#1a0f08}',

    /* «?» у заголовков панелей */
    '.onb-help{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;margin:0 0 0 8px;padding:0;border:1px solid var(--line-2);border-radius:50%;background:rgba(23,17,13,.6);color:var(--mute);font:600 12px/1 var(--f-body);letter-spacing:0;vertical-align:middle;cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.onb-help:hover{border-color:var(--ember);color:var(--ember);background:rgba(255,138,61,.08)}',
    '.onb-help:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.onb-help[aria-expanded="true"]{border-color:var(--ember);color:var(--ember);background:rgba(255,138,61,.1)}',
    /* в .sec-head ряд flex с gap 10px — чуть подтягиваем кнопку к заголовку */
    '.sec-head > .onb-help{margin-left:-2px}',
    /* в «Шпаргалке» шапка .ch-head с justify-content:space-between — не даём кнопке уехать в центр */
    '.ch-head > .onb-help{margin-left:-12px;margin-right:auto}',
    /* «Следующий шаг» — <p class="ns-label"> с flex и gap 8px, кнопка внутри */
    '.ns-label > .onb-help{margin-left:0}',

    /* поповер «?» в #slot-layer */
    '.onb-pop{position:fixed;left:0;top:0;z-index:88;box-sizing:border-box;width:max-content;max-width:min(300px,calc(100vw - 20px));padding:12px 14px;border:1px solid var(--line-2);border-radius:4px;background:#1a1410;color:var(--ink);box-shadow:0 14px 34px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.3),0 0 26px -12px rgba(255,138,61,.35);pointer-events:auto}',
    '.onb-pop[hidden]{display:none}',
    '.onb-pop-title{margin:0 0 5px;color:var(--brass);font:400 14.5px/1.25 var(--f-display);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.onb-pop-text{margin:0;color:var(--ink-dim);font-size:13.5px;line-height:1.5;overflow-wrap:anywhere}',

    /* тост в #slot-layer */
    '#slot-layer > .onb-toast{position:fixed;left:50%;bottom:26px;z-index:95;box-sizing:border-box;max-width:min(92vw,560px);padding:10px 16px;border:1px solid var(--ember);border-left:4px solid var(--ember);border-radius:3px;background:#1e1611;color:var(--ink);font:600 13.5px/1.35 var(--f-body);text-align:center;box-shadow:0 12px 34px rgba(0,0,0,.55),0 0 22px rgba(255,138,61,.2);opacity:0;pointer-events:none;transform:translate(-50%,12px);transition:opacity .2s ease,transform .2s ease}',
    '#slot-layer > .onb-toast.show{opacity:1;transform:translate(-50%,0)}',

    /* адаптив */
    '@media (max-width:560px){',
    '  .onb-backdrop{padding:12px}',
    '  .onb-dialog{padding:18px 16px 16px}',
    '  .onb-title{font-size:22px}',
    '  .onb-desc{font-size:14px}',
    '  .onb-lvl{font-size:52px}',
    '  .onb-foot{margin-top:18px;padding-top:14px}',
    '  .onb-btn{padding:9px 12px}',
    '  .onb-btn--primary{flex:1 1 auto;margin-left:0}',
    '}',
    '@media (prefers-reduced-motion:reduce){',
    '  #slot-layer > .onb-toast,.onb-dots i,.onb-help,.onb-btn,.onb-close,.onb-cb-box{transition:none}',
    '}'
  ].join('\n');

  /* ---------- утилиты ---------- */
  function norm(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function clamp(v){
    v = Math.round(+v);
    if (!isFinite(v)) v = 1;
    return Math.min(100, Math.max(1, v));
  }
  function injectStyle(){
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  function readDone(){
    try { return localStorage.getItem(DONE_KEY) === '1'; } catch (e) { return false; }
  }
  function setDone(){
    try { localStorage.setItem(DONE_KEY, '1'); } catch (e) {}
  }
  function readAuto(){
    try { return localStorage.getItem(AUTO_KEY) !== '0'; } catch (e) { return true; }
  }
  function writeAuto(on){
    try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch (e) {}
  }
  /* Синхронизируем чекбокс панели «Автоуровень» без события change:
     панель сама читает localStorage, а уровень из игры в момент тура не дёргаем. */
  function syncAutoCheckbox(on){
    var cb = document.getElementById('al-auto');
    if (cb && cb.checked !== !!on) cb.checked = !!on;
  }

  /* ---------- состояние ---------- */
  var layer = null;
  var backdrop = null, dialog = null, bodyEl = null, countEl = null, stepsEl = null;
  var backBtn = null, skipBtn = null, nextBtn = null, closeBtn = null;
  var dots = [];
  var pop = null, popTitle = null, popText = null, popAnchor = null;
  var toastEl = null, toastTimer = null, toastRemoveTimer = null;
  var onbOpen = false, onbStep = 1, isTourMode = false;
  var onbLevel = 1, onbAuto = true;
  var lastFocus = null;
  var downOnBackdrop = null;
  var scanQueued = false;

  /* ---------- тост ---------- */
  function showToast(msg){
    if (!layer || !msg) return;
    if (!toastEl){
      toastEl = document.createElement('div');
      toastEl.className = 'onb-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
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
      }, 240);
    }, 3200);
  }

  /* ---------- разметка онбординга ---------- */
  var MODAL_HTML =
    '<div class="onb-dialog" id="' + DIALOG_ID + '" role="dialog" aria-modal="true" aria-labelledby="onb-title" aria-describedby="onb-desc" tabindex="-1">' +
      '<div class="onb-top">' +
        '<span class="onb-eyebrow">Первые 5 минут</span>' +
        '<span class="onb-steps" id="onb-steps" role="status" aria-live="polite">' +
          '<span class="onb-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
          '<span class="onb-count" id="onb-count">1/3</span>' +
        '</span>' +
        '<button type="button" class="onb-close" id="onb-close" aria-label="Закрыть обучение">×</button>' +
      '</div>' +
      '<div class="onb-body" id="onb-body"></div>' +
      '<div class="onb-foot">' +
        '<div class="onb-foot-left">' +
          '<button type="button" class="onb-btn" id="onb-back" hidden>Назад</button>' +
          '<button type="button" class="onb-btn onb-btn--ghost" id="onb-skip">Пропустить</button>' +
        '</div>' +
        '<button type="button" class="onb-btn onb-btn--primary" id="onb-next">Далее</button>' +
      '</div>' +
    '</div>';

  function step1Html(){
    var title = isTourMode ? 'Коротко о главном' : 'Добро пожаловать';
    var desc = isTourMode
      ? 'Трекер ведёт по плану прокачки билда «Дуэлянт — Жертва Оро»: этапы, задачи, дерево и подсказки в одном месте. Галочки сохраняются в этом браузере, а уровень можно ставить самому или доверить его логу игры.'
      : 'Это трекер прокачки билда «Дуэлянт — Жертва Оро»: весь путь разложен по шагам — что взять, что надеть и что сделать. Отмечай галочки по ходу игры, они сохраняются в этом браузере. Уровень можно ставить самому в шапке или доверить автоуровню — он подтянется из лога игры.';
    return '<h2 class="onb-title" id="onb-title">' + title + '</h2>' +
      '<p class="onb-desc" id="onb-desc">' + desc + '</p>' +
      '<ul class="onb-points">' +
        '<li><b>План по шагам.</b> Текущий этап и задачи всегда перед глазами.</li>' +
        '<li><b>Галочки сохраняются.</b> Прогресс остаётся в этом браузере.</li>' +
        '<li><b>Уровень — как удобно.</b> Вручную в шапке или автоматически из лога игры.</li>' +
      '</ul>';
  }

  function step2Html(){
    return '<h2 class="onb-title" id="onb-title">Какой у тебя уровень?</h2>' +
      '<p class="onb-desc" id="onb-desc">Поставь уровень персонажа — трекер покажет подходящий этап, задачи и ориентиры по дереву.</p>' +
      '<div class="onb-lvl-wrap">' +
        '<div class="onb-lvl-line"><span class="onb-lvl" id="onb-lvl-num" aria-hidden="true">' + onbLevel + '</span><span class="onb-lvl-unit">уровень</span></div>' +
        '<input type="range" id="onb-lvl-range" class="onb-range" min="1" max="100" step="1" value="' + onbLevel + '" aria-label="Уровень персонажа">' +
        '<div class="onb-range-ends" aria-hidden="true"><span>1</span><span>100</span></div>' +
      '</div>' +
      '<p class="onb-hint">Можно менять в любой момент в шапке.</p>';
  }

  function step3Html(){
    return '<h2 class="onb-title" id="onb-title">Автоуровень</h2>' +
      '<p class="onb-desc" id="onb-desc">Если открыть через Запуск.bat, трекер читает лог игры и сам ставит уровень и показывает зону. Хочешь — включи или выключи галочку в панели «Автоуровень» в любой момент.</p>' +
      '<label class="onb-check">' +
        '<input type="checkbox" id="onb-auto" class="onb-cb">' +
        '<span class="onb-cb-box" aria-hidden="true"></span>' +
        '<span class="onb-check-text">Подставлять уровень из игры автоматически</span>' +
      '</label>' +
      '<p class="onb-hint">Это та же галочка, что и в панели «Автоуровень» на странице.</p>';
  }

  function setAuto(on){
    onbAuto = !!on;
    writeAuto(onbAuto);
    syncAutoCheckbox(onbAuto);
  }

  function updateLvlUi(){
    if (!bodyEl) return;
    var num = bodyEl.querySelector('#onb-lvl-num');
    var range = bodyEl.querySelector('#onb-lvl-range');
    if (num) num.textContent = String(onbLevel);
    if (range){
      if (String(range.value) !== String(onbLevel)) range.value = String(onbLevel);
      range.style.setProperty('--p', ((onbLevel - 1) / 99).toFixed(4));
    }
  }

  function renderStep(){
    if (!bodyEl) return;
    var step = onbStep;
    if (countEl) countEl.textContent = step + '/3';
    if (stepsEl) stepsEl.setAttribute('aria-label', 'Шаг ' + step + ' из 3');
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i < step);
    if (backBtn) backBtn.hidden = (step === 1);
    if (nextBtn) nextBtn.textContent = (step === 3) ? 'Погнали' : 'Далее';

    if (step === 1){
      bodyEl.innerHTML = step1Html();
    } else if (step === 2){
      bodyEl.innerHTML = step2Html();
      var range = bodyEl.querySelector('#onb-lvl-range');
      if (range){
        updateLvlUi();
        range.addEventListener('input', function(){
          onbLevel = clamp(range.value);
          updateLvlUi();
        });
      }
    } else {
      bodyEl.innerHTML = step3Html();
      var cb = bodyEl.querySelector('#onb-auto');
      if (cb){
        cb.checked = !!onbAuto;
        cb.addEventListener('change', function(){ setAuto(!!cb.checked); });
      }
    }
    if (dialog) dialog.scrollTop = 0;
  }

  function refocusDialog(){
    if (!dialog) return;
    try { dialog.focus({ preventScroll: true }); } catch (e) { try { dialog.focus(); } catch (e2) {} }
  }

  /* ---------- онбординг: открытие / закрытие / шаги ---------- */
  function shouldAutoShow(){
    if (readDone()) return false;
    try {
      if (B.getLevel() !== 1) return false;
      var st = typeof B.getState === 'function' ? B.getState() : null;
      var done = st && st.done ? st.done : {};
      return Object.keys(done).length === 0;
    } catch (e) { return false; }
  }

  function openOnboarding(isTour){
    if (!backdrop || onbOpen) return;
    closePopover();
    isTourMode = !!isTour;
    onbStep = 1;
    onbLevel = clamp(B.getLevel());
    onbAuto = readAuto();
    lastFocus = (document.activeElement && typeof document.activeElement.focus === 'function') ? document.activeElement : null;
    onbOpen = true;
    downOnBackdrop = null;
    backdrop.hidden = false;
    document.body.classList.add('onb-modal-open');
    renderStep();
    refocusDialog();
  }

  function closeOnboarding(markDone){
    if (!onbOpen) return;
    onbOpen = false;
    if (markDone) setDone();
    downOnBackdrop = null;
    if (backdrop) backdrop.hidden = true;
    document.body.classList.remove('onb-modal-open');
    var target = lastFocus;
    lastFocus = null;
    if (target && target !== document.body && document.documentElement.contains(target) && typeof target.focus === 'function'){
      try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) {} }
    }
    showToast(TOAST_TEXT);
  }

  function onNext(){
    if (!onbOpen) return;
    if (onbStep === 1){
      onbStep = 2;
      renderStep();
      refocusDialog();
    } else if (onbStep === 2){
      try { B.setLevel(clamp(onbLevel)); } catch (e) {}
      onbStep = 3;
      renderStep();
      refocusDialog();
    } else {
      closeOnboarding(true);
    }
  }

  function onBack(){
    if (!onbOpen || onbStep <= 1) return;
    onbStep--;
    renderStep();
    refocusDialog();
  }

  function maybeFirstRun(){
    if (onbOpen) return;
    if (!shouldAutoShow()) return;
    openOnboarding(false);
  }

  function focusablesInDialog(){
    if (!dialog) return [];
    var nodes = dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < nodes.length; i++){
      var n = nodes[i];
      if (n.disabled || n.hidden) continue;
      if (n.getClientRects().length === 0) continue;
      out.push(n);
    }
    return out;
  }

  /* ---------- поповер «?» ---------- */
  function ensurePopover(){
    if (pop || !layer) return;
    pop = document.createElement('div');
    pop.className = 'onb-pop';
    pop.id = POP_ID;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'false');
    pop.setAttribute('aria-labelledby', 'onb-pop-title');
    pop.tabIndex = -1;
    pop.hidden = true;
    popTitle = document.createElement('div');
    popTitle.className = 'onb-pop-title';
    popTitle.id = 'onb-pop-title';
    popText = document.createElement('p');
    popText.className = 'onb-pop-text';
    pop.appendChild(popTitle);
    pop.appendChild(popText);
    pop.addEventListener('click', function(e){ e.stopPropagation(); });
    layer.appendChild(pop);
  }

  function positionPop(){
    if (!pop || pop.hidden) return;
    if (!popAnchor || !popAnchor.isConnected){ closePopover(); return; }
    var r = popAnchor.getBoundingClientRect();
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    var gap = 8, pad = 10;
    if (r.bottom < 0 || r.top > vh){ closePopover(); return; }
    var left = r.left + (r.width / 2) - (pw / 2);
    if (left + pw > vw - pad) left = vw - pad - pw;
    if (left < pad) left = pad;
    var top = r.bottom + gap;
    if (top + ph > vh - pad){
      var above = r.top - gap - ph;
      if (above >= pad) top = above;
      else top = Math.max(pad, vh - pad - ph);
    }
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function openPopover(btn, key){
    ensurePopover();
    if (!pop) return;
    if (popAnchor && popAnchor !== btn) popAnchor.setAttribute('aria-expanded', 'false');
    popAnchor = btn;
    popTitle.textContent = key;
    popText.textContent = DICT[key] || '';
    pop.hidden = false;
    pop.style.visibility = 'hidden';
    btn.setAttribute('aria-expanded', 'true');
    positionPop();
    if (pop) pop.style.visibility = '';
  }

  function closePopover(){
    if (pop){ pop.hidden = true; pop.style.visibility = ''; }
    if (popAnchor){ popAnchor.setAttribute('aria-expanded', 'false'); popAnchor = null; }
  }

  function togglePopover(btn, key){
    if (pop && !pop.hidden && popAnchor === btn){ closePopover(); return; }
    openPopover(btn, key);
  }

  /* ---------- «?» у заголовков панелей ---------- */
  var PANEL_SELECTORS = [
    '#slot-top > *',
    '#slot-tools > *',
    '#slot-aside > *',
    '#slot-footer > *',
    '#slot-buildbar > *',
    '.side > .panel',
    '.side > section',
    '#now',
    '#road'
  ];

  function collectPanels(){
    var out = [];
    for (var s = 0; s < PANEL_SELECTORS.length; s++){
      var list;
      try { list = document.querySelectorAll(PANEL_SELECTORS[s]); } catch (e) { continue; }
      for (var i = 0; i < list.length; i++){
        if (out.indexOf(list[i]) === -1) out.push(list[i]);
      }
    }
    return out;
  }

  /* Текст заголовка без наших кнопок «?» */
  function headingText(node){
    var clone = node.cloneNode(true);
    var btns = clone.querySelectorAll ? clone.querySelectorAll('.onb-help') : [];
    for (var i = btns.length - 1; i >= 0; i--){
      if (btns[i].parentNode) btns[i].parentNode.removeChild(btns[i]);
    }
    return norm(clone.textContent || '');
  }

  function lookupDesc(text){
    if (!text) return null;
    if (Object.prototype.hasOwnProperty.call(DICT, text)) return { key: text, text: DICT[text] };
    for (var i = 0; i < KEYS.length; i++){
      var k = KEYS[i];
      if (text.length > k.length && text.indexOf(k) === 0){
        var ch = text.charAt(k.length);
        if (ch === ' ' || ch === '·' || ch === '—' || ch === '–' || ch === '-' || ch === ':' || ch === '('){
          return { key: k, text: DICT[k] };
        }
      }
    }
    return null;
  }

  /* Первый h2 панели; если h2 нет (например, «Следующий шаг» — это <p class="ns-label">),
     ищем первый листовой элемент, текст которого точно совпадает с заголовком из словаря. */
  function findHeading(panel){
    var h2 = panel.querySelector('h2');
    if (h2) return h2;
    var nodes = panel.querySelectorAll('p,span,div,strong,b,header,h3');
    for (var i = 0; i < nodes.length; i++){
      var n = nodes[i];
      var kids = n.children;
      var leaf = true;
      for (var j = 0; j < kids.length; j++){
        if (!kids[j].classList || !kids[j].classList.contains('onb-help')){ leaf = false; break; }
      }
      if (!leaf) continue;
      var t = headingText(n);
      if (t && Object.prototype.hasOwnProperty.call(DICT, t)) return n;
    }
    return null;
  }

  function makeHelpButton(key){
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'onb-help';
    btn.setAttribute('data-onb-help', key);
    btn.setAttribute('aria-label', 'Что это за раздел: ' + key);
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', POP_ID);
    btn.textContent = '?';
    btn.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      togglePopover(btn, key);
    });
    return btn;
  }

  /* Кнопка уже стоит? Для h2 — сразу следующим соседом (чтобы textContent заголовка
     оставался чистым для других плагинов), для запасного варианта — внутри элемента. */
  function hasHelp(heading){
    if (heading.querySelector && heading.querySelector('[data-onb-help]')) return true;
    var sib = heading.nextElementSibling;
    return !!(sib && sib.classList && sib.classList.contains('onb-help'));
  }

  function placeHelp(heading, btn){
    if (heading.tagName === 'H2' && heading.parentNode){
      heading.parentNode.insertBefore(btn, heading.nextSibling);
    } else {
      heading.appendChild(btn);
    }
  }

  function scanPanels(){
    ensureTourButton();
    var panels = collectPanels();
    for (var i = 0; i < panels.length; i++){
      var panel = panels[i];
      if (!panel || panel.nodeType !== 1) continue;
      if (panel.classList && panel.classList.contains('onb-pop')) continue;
      var heading = findHeading(panel);
      if (!heading) continue;
      var hit = lookupDesc(headingText(heading));
      if (!hit) continue;
      if (hasHelp(heading)) continue;
      placeHelp(heading, makeHelpButton(hit.key));
    }
    if (pop && !pop.hidden && (!popAnchor || !popAnchor.isConnected)) closePopover();
  }

  function scheduleScan(){
    if (scanQueued) return;
    scanQueued = true;
    var raf = window.requestAnimationFrame || function(cb){ return setTimeout(cb, 16); };
    raf(function(){
      scanQueued = false;
      try { scanPanels(); } catch (e) {}
    });
  }

  /* ---------- кнопка «Тур» в .ux-bar ---------- */
  function ensureTourButton(){
    if (document.getElementById(TOUR_ID)) return true;
    var bar = document.querySelector('.ux-bar');
    if (!bar) return false;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = TOUR_ID;
    btn.className = 'ux-btn onb-tour-btn';
    btn.textContent = 'Тур';
    btn.title = 'Пройти обучение «Первые 5 минут» заново';
    btn.setAttribute('aria-label', 'Пройти обучение заново');
    btn.addEventListener('click', function(){ openOnboarding(true); });
    bar.appendChild(btn);
    return true;
  }

  /* ---------- события документа ---------- */
  function onDocKeydown(e){
    var key = e.key;
    if (onbOpen){
      if (key === 'Escape' || key === 'Esc' || e.keyCode === 27){
        e.preventDefault();
        e.stopPropagation();
        closeOnboarding(true);
        return;
      }
      if (key === 'Tab' || e.keyCode === 9){
        var items = focusablesInDialog();
        if (!items.length){
          e.preventDefault();
          refocusDialog();
          return;
        }
        var first = items[0], last = items[items.length - 1], cur = document.activeElement;
        if (e.shiftKey){
          if (cur === first || cur === dialog || !dialog.contains(cur)){ e.preventDefault(); last.focus(); }
        } else if (cur === last || cur === dialog || !dialog.contains(cur)){
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (pop && !pop.hidden && (key === 'Escape' || key === 'Esc' || e.keyCode === 27)){
      e.preventDefault();
      e.stopPropagation();
      var b = popAnchor;
      closePopover();
      if (b && b.isConnected && typeof b.focus === 'function'){
        try { b.focus({ preventScroll: true }); } catch (e2) {}
      }
    }
  }

  function onDocClick(e){
    if (!pop || pop.hidden) return;
    var t = e.target;
    if (t && t.closest && (t.closest('#' + POP_ID) || t.closest('.onb-help'))) return;
    closePopover();
  }

  /* ---------- сборка и запуск ---------- */
  function boot(){
    injectStyle();

    layer = document.getElementById('slot-layer');
    if (!layer){
      layer = document.createElement('div');
      layer.id = 'slot-layer';
      (document.body || document.documentElement).appendChild(layer);
    }

    var wrap = document.createElement('div');
    wrap.innerHTML = MODAL_HTML;
    dialog = wrap.firstChild;
    backdrop = document.createElement('div');
    backdrop.className = 'onb-backdrop';
    backdrop.id = BACKDROP_ID;
    backdrop.hidden = true;
    backdrop.appendChild(dialog);
    layer.appendChild(backdrop);

    bodyEl = dialog.querySelector('#onb-body');
    countEl = dialog.querySelector('#onb-count');
    stepsEl = dialog.querySelector('#onb-steps');
    backBtn = dialog.querySelector('#onb-back');
    skipBtn = dialog.querySelector('#onb-skip');
    nextBtn = dialog.querySelector('#onb-next');
    closeBtn = dialog.querySelector('#onb-close');
    dots = Array.prototype.slice.call(dialog.querySelectorAll('.onb-dots i'));

    nextBtn.addEventListener('click', onNext);
    backBtn.addEventListener('click', onBack);
    skipBtn.addEventListener('click', function(){ closeOnboarding(true); });
    closeBtn.addEventListener('click', function(){ closeOnboarding(true); });
    backdrop.addEventListener('mousedown', function(e){ downOnBackdrop = (e.target === backdrop); });
    backdrop.addEventListener('click', function(e){
      if (e.target !== backdrop) return;
      if (downOnBackdrop === false){ downOnBackdrop = null; return; }
      downOnBackdrop = null;
      closeOnboarding(true);
    });

    document.addEventListener('keydown', onDocKeydown, true);
    document.addEventListener('click', onDocClick, true);
    window.addEventListener('resize', function(){ if (pop && !pop.hidden) positionPop(); });
    window.addEventListener('scroll', function(){ if (pop && !pop.hidden) positionPop(); }, true);

    ensurePopover();
    ensureTourButton();

    if (typeof B.on === 'function'){
      B.on('render', scheduleScan);
      B.on('build', scheduleScan);
    }

    scheduleScan();
    var late = [60, 300, 900, 1800];
    for (var i = 0; i < late.length; i++){
      (function(ms){
        setTimeout(function(){ ensureTourButton(); scheduleScan(); }, ms);
      })(late[i]);
    }
    if (document.readyState !== 'complete'){
      window.addEventListener('load', function(){
        ensureTourButton();
        scheduleScan();
        setTimeout(scheduleScan, 120);
      });
    }

    /* ловим панели, которые плагины монтируют позже */
    var host = document.querySelector('.wrap') || document.body;
    if (host && typeof MutationObserver !== 'undefined'){
      try {
        var mo = new MutationObserver(function(){ scheduleScan(); });
        mo.observe(host, { childList: true, subtree: true });
      } catch (e) {}
    }

    /* онбординг при первом запуске */
    setTimeout(maybeFirstRun, 80);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
