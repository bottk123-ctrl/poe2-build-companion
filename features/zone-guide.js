/* features/zone-guide.js — панель «Где ты сейчас» для трекера «Дуэлянт — журнал прокачки».
 *
 * Спрашивает /api/auto (server.py → auto_level.detect): акт и зону из лога игры.
 * Показывает «Акт N · зона X», уровни зон акта, следующий акт и чек-лист вех
 * текущего акта. Пункты, совпадающие с задачами трекера (data.js), — настоящие
 * чекбоксы: статус берётся из BuildApp.getState().done, клик → BuildApp.toggleTask(id).
 * Справочные пункты (бонусы без задачи в трекере) — строки с ромбиком.
 *
 * Панель живёт в #slot-aside первым ребёнком и приложением не перерисовывается.
 */
(function () {
  'use strict';

  var app = window.BuildApp;
  var slot = document.getElementById('slot-aside');
  if (!app || !slot) return;
  if (document.getElementById('zg-panel')) return; // защита от двойной загрузки

  var PANEL_ID = 'zg-panel';
  var STYLE_ID = 'zg-style';
  var LIST_ID = 'zg-list';
  var REMOTE_BASE = 'http://127.0.0.1:8765';
  var POLL_MS = 10000;
  var TIMEOUT_MS = 4000;
  var ENDGAME = 'После кампании';

  /* ---------- вехи по актам (PoE 2 1.0) ----------
   * id  — задача из data.js (data.js: t22 King in the Mists, t24 Candlemass,
   *       t43 Сехметы, t44/t45 очки восхождения, t53 Ignagduk, t56 Хаос,
   *       t57 Vaal Artefacts, t63 огонь-рез, t71 Oro's, t81 очки 5–6,
   *       t86 Акт 6, t87 резисты, t82–t85 эндгейм).
   * info/gain — справочная строка: бонус есть в игре, но задачи в трекере нет.
   */
  var ACTS = {
    'Акт 1': {
      n: 1, region: 'Огам', range: '1–15',
      next: { label: 'Акт 2 — Вастири', range: '16–31 ур.' },
      items: [
        { info: 'Бейра из Гнилой стаи (Клирфелл)', gain: '+10% к сопротивлению холоду' },
        { info: 'Колокольщик (Охотничьи угодья)', gain: '+2 очка набора оружия' },
        { id: 't22' },
        { info: 'Лютня Уны (Фермерские земли Огама)', gain: '+2 очка набора оружия' },
        { id: 't24' }
      ]
    },
    'Акт 2': {
      n: 2, region: 'Вастири', range: '16–31',
      next: { label: 'Акт 3 — Утцааль', range: '33–45 ур.' },
      items: [
        { info: 'Царица угнетателей Кабала (Кет)', gain: '+2 очка набора оружия' },
        { id: 't43' },
        { id: 't44' },
        { id: 't45' },
        { info: 'Долина Титанов — «Старинные обеты» (реликвии клана Кабалы + клана Солнца)', gain: '+1 слот оберега и +30% заряды или длительность (можно менять)' },
        { info: 'Сёстры Гарухан (Шпили Дешара)', gain: '+10% к сопротивлению молнии' }
      ]
    },
    'Акт 3': {
      n: 3, region: 'Утцааль', range: '33–45',
      next: { label: 'Акт 4 — Кингсмарш', range: '46–53 ур.' },
      items: [
        { info: 'Могучий Седой кулак (Развалины в джунглях)', gain: '+2 очка набора оружия' },
        { id: 't56' },
        { id: 't57' },
        { info: 'Чёрнозев, реликт (Машинариум Джиквани) — «Ядро пламени»', gain: '+10% к сопротивлению огню' },
        { id: 't53' },
        { info: 'Жертвенное сердце (Аггорат)', gain: '+2 очка набора оружия' }
      ]
    },
    'Акт 4': {
      n: 4, region: 'Кингсмарш', range: '46–53',
      next: { label: 'Акт 5 — Ориат', range: '54–60 ур.' },
      items: [
        { info: 'Тёмные туманы — Омнифобия, Воплощение страха (Конец странствия)', gain: '+2 очка набора оружия' },
        { info: 'Племенное лекарство — Великая белая туша (Остров Вакапану)', gain: 'Урок Каома: +30% к броне, уклонению и энергетическому щиту, или Урок Ракиаты: +15% брони к стихиям + отклонение урона (12% от уклонения)' },
        { info: 'Богиня правосудия (Заброшенная тюрьма)', gain: '+30% к восстановлению жизни или маны от фляг (можно менять)' },
        { info: 'Тихий зал (Глаз Хинекоры)', gain: '+5% к максимуму маны' },
        { info: 'Залы мёртвых: 3 испытания — 3 татуировки (+5 к характеристике или +5% к сопротивлению); Белый Яма и Испытание предков — +2 очка набора оружия' },
        { id: 't63', prefix: 'К свапу на 54:' }
      ]
    },
    'Акт 5': {
      n: 5, region: 'Ориат', range: '54–60',
      next: { label: 'Акт 6 — Уцелевшее', range: '61–64 ур.' },
      items: [
        { info: 'Водохранилища — «Возобновление снабжения» (Загадочный флакон)', gain: '+5% к максимуму жизни' },
        { info: 'Великая арена — «Дорогая Вероника» (Тракс, Циклоп Тератны)', gain: '+2 очка набора оружия (Книга специализации)' },
        { info: 'Заражённая крипта — «Заражённые» (Череп с кристальной корой)', gain: '+40 духа' },
        { info: 'Притон удовольствий — Армандо, хозяин балагана (Книга специализации)', gain: '+2 очка набора оружия' },
        { id: 't71', prefix: 'Свап по трекеру:' }
      ]
    },
    'Акт 6': {
      n: 6, region: 'Уцелевшее', range: '61–64',
      next: { label: 'Атлас — эндгейм', range: '65+ ур.' },
      items: [
        { id: 't86' },
        { info: 'Сон Орианы — Ориана, разбитая (Книга специализации)', gain: '+2 очка набора оружия' },
        { info: 'Средоточие кошмара — Зверь, затем поговорить с Дориани в Убежище в зиккурате', gain: '+2 очка набора оружия (последняя книга)' },
        { id: 't81' },
        { id: 't87' },
        { info: 'В Акте 6 нет наград на дух и резисты — приходи с закрытыми 75%' }
      ]
    },
    'После кампании': {
      n: 0, region: 'Атлас', range: '65+',
      next: { label: 'Атлас — эндгейм-цели ниже', range: '' },
      items: [
        { id: 't82' },
        { id: 't83' },
        { id: 't84' },
        { id: 't85' }
      ]
    }
  };

  /* ---------- стили ---------- */
  var CSS = [
    '.zg-panel .zg-now{position:relative;margin:0;padding:12px 14px 11px 15px;border:1px solid var(--line);border-left:3px solid var(--ember);border-radius:3px;',
    '  background:radial-gradient(300px 120px at 0% 0%,rgba(255,138,61,.10),transparent 72%),#15100d}',
    '.zg-panel .zg-where{display:flex;flex-wrap:wrap;align-items:baseline;margin:0;font:400 clamp(20px,1.9vw,23px)/1.22 var(--f-display);',
    '  color:var(--ink);overflow-wrap:anywhere}',
    '.zg-panel .zg-act{color:var(--brass)}',
    '.zg-panel .zg-sep{color:var(--mute);margin:0 8px;font-size:.8em}',
    '.zg-panel .zg-zone{color:var(--ink)}',
    '.zg-panel .zg-wait{color:var(--mute);font:500 13.5px/1.4 var(--f-body)}',
    '.zg-panel .zg-sub{margin:7px 0 0;color:var(--mute);font-size:12.5px;line-height:1.4}',
    '.zg-panel .zg-next{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 6px;margin:9px 0 0;padding-top:8px;',
    '  border-top:1px solid var(--line);color:var(--ink-dim);font-size:13px;line-height:1.4}',
    '.zg-panel .zg-next b{color:var(--ink);font-weight:600}',
    '.zg-panel .zg-next-range{color:var(--brass);font-size:12.5px;white-space:nowrap}',
    '.zg-panel .zg-offline{padding:9px 12px;border-left:2px solid var(--brass);background:rgba(217,178,106,.06);',
    '  color:var(--ink-dim);font-size:13px;line-height:1.5}',
    '.zg-panel .zg-offline b{color:var(--ink);font-weight:600}',
    '.zg-panel .zg-why{display:block;margin-top:3px;color:var(--mute);font-size:12px;line-height:1.4}',
    '.zg-panel [hidden]{display:none !important}',
    '.zg-panel .kicker{margin:16px 0 6px}',
    '.zg-panel .zg-stage-note{margin:-1px 0 6px;color:var(--mute);font-size:12.5px;line-height:1.4}',
    '.zg-panel .zg-list{gap:1px}',
    '.zg-panel .task.zg-task{font-size:14.5px;padding:6px 8px}',
    '.zg-panel .zg-pre{color:var(--brass);font-weight:500}',
    '.zg-panel .task.done .zg-pre{color:var(--mute)}',
    '.zg-panel .zg-info{display:flex;align-items:flex-start;gap:11px;padding:6px 8px;margin:0 -8px;',
    '  font-size:14px;line-height:1.42;color:var(--ink-dim)}',
    '.zg-panel .zg-dot{flex:none;width:7px;height:7px;margin:7px 5px 0 5px;border:1.5px solid var(--brass);',
    '  transform:rotate(45deg);background:transparent}',
    '.zg-panel .zg-info .txt{min-width:0;overflow-wrap:anywhere}',
    '.zg-panel .zg-gain{color:var(--brass)}',
    '@media (max-width:900px){.zg-panel.slot-panel{padding:18px 16px}}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- разметка панели ---------- */
  var PANEL_HTML =
    '<section class="slot-panel zg-panel" id="' + PANEL_ID + '" aria-label="Где ты сейчас">' +
      '<div class="sec-head"><h2>Где ты сейчас</h2><span class="meta" id="zg-meta"></span></div>' +
      '<div class="zg-now" id="zg-now" aria-live="polite">' +
        '<p class="zg-where" id="zg-where"><span class="zg-wait">Смотрю лог игры…</span></p>' +
        '<p class="zg-sub" id="zg-sub" hidden></p>' +
        '<p class="zg-next" id="zg-next" hidden></p>' +
      '</div>' +
      '<div class="zg-offline" id="zg-offline" hidden>' +
        '<span>Запусти через <b>Запуск.bat</b> — покажу, где ты сейчас.</span>' +
        '<span class="zg-why" id="zg-why"></span>' +
      '</div>' +
      '<h3 class="kicker" id="zg-kicker" hidden><span id="zg-kicker-text"></span><span class="cnt" id="zg-count"></span></h3>' +
      '<p class="zg-stage-note" id="zg-stage-note" hidden></p>' +
      '<div class="tasks zg-list" id="' + LIST_ID + '"></div>' +
    '</section>';

  injectStyle();

  var holder = document.createElement('div');
  holder.innerHTML = PANEL_HTML;
  var panel = holder.firstChild;
  slot.insertBefore(panel, slot.firstChild); // первым ребёнком — над «Автоуровень»

  var metaEl = document.getElementById('zg-meta');
  var nowEl = document.getElementById('zg-now');
  var whereEl = document.getElementById('zg-where');
  var subEl = document.getElementById('zg-sub');
  var nextEl = document.getElementById('zg-next');
  var offEl = document.getElementById('zg-offline');
  var whyEl = document.getElementById('zg-why');
  var kickerEl = document.getElementById('zg-kicker');
  var kickerTextEl = document.getElementById('zg-kicker-text');
  var countEl = document.getElementById('zg-count');
  var noteEl = document.getElementById('zg-stage-note');
  var listEl = document.getElementById(LIST_ID);

  /* ---------- тексты задач трекера (по id из data.js) ---------- */
  var taskText = {};
  try {
    var stages = (app.getData() || {}).STAGES || [];
    stages.forEach(function (s) {
      (s.tasks || []).forEach(function (t) {
        if (t && t.id) taskText[t.id] = String(t.text == null ? '' : t.text);
      });
    });
  } catch (e) {}

  var API_URL = (function () {
    try { return app.isSync() ? '/api/auto' : REMOTE_BASE + '/api/auto'; }
    catch (e) { return REMOTE_BASE + '/api/auto'; }
  })();

  /* ---------- состояние опроса ---------- */
  var snap = { status: 'loading', act: null, zone: '', level: null, source: '', error: null };
  var renderedKey = '';

  function normAct(a) {
    if (a == null) return null;
    var s = String(a).trim();
    if (Object.prototype.hasOwnProperty.call(ACTS, s)) return s;
    var m = /^(?:акт|act)\s*([1-6])$/i.exec(s);
    if (m) return 'Акт ' + m[1];
    return null;
  }

  function sourceLabel(src) {
    if (src === 'log+api') return 'лог + профиль';
    if (src === 'log') return 'лог игры';
    if (src === 'api') return 'профиль PoE';
    return 'PoE 2 · 1.0';
  }

  function whyFromError(err) {
    var t = err ? String(err) : '';
    if (!t) return 'Пока не вижу, где ты.';
    if (/не найден/i.test(t)) return 'Лог игры не найден — проверь путь в auto_config.json.';
    if (/не нашлось/i.test(t)) return 'В логе игры пока нет входа в зону — зайди в игру.';
    if (/403|401|закрыт/i.test(t)) return 'Профиль pathofexile.com закрыт, а лога игры пока нет.';
    return 'Пока не вижу, где ты.';
  }

  function currentStageSafe() {
    try { return typeof app.currentStage === 'function' ? app.currentStage() : null; }
    catch (e) { return null; }
  }

  /* ---------- модель отображения ---------- */
  function computeView() {
    var s = snap;
    var v = { offline: false, meta: '', where: [], sub: '', next: null, why: '', kicker: '', note: '', items: [] };

    if (s.status === 'loading') {
      v.meta = 'поиск…';
      v.where = [{ text: 'Смотрю лог игры…', cls: 'zg-wait' }];
      return v;
    }

    var st = currentStageSafe();
    function fallback() {
      if (!st) return;
      v.items = (st.tasks || []).map(function (t) { return { id: t.id }; });
      v.note = st.act + ' · ' + st.title + ' · ' + st.from + '–' + st.to + ' ур.';
      v.kicker = 'Текущий этап';
    }

    if (s.status === 'ok') {
      var actKey = s.act && Object.prototype.hasOwnProperty.call(ACTS, s.act) ? s.act : null;
      var zone = s.zone || '';
      if (actKey) {
        var def = ACTS[actKey];
        v.meta = sourceLabel(s.source);
        v.where.push({ text: actKey, cls: 'zg-act' });
        if (zone) {
          v.where.push({ text: '·', cls: 'zg-sep' });
          v.where.push({ text: zone, cls: 'zg-zone' });
        }
        if (actKey === ENDGAME) {
          v.sub = def.region + ' · уровни зон: ' + def.range;
          v.kicker = 'Цели Атласа';
        } else {
          v.sub = def.region + ' · уровни зон акта: ' + def.range;
          v.kicker = 'Вехи акта ' + def.n;
        }
        v.next = def.next;
        v.items = def.items;
        return v;
      }
      // ok, но акт не распознан: показываем зону (или уровень) и вехи по журналу
      if (zone || typeof s.level === 'number') {
        v.meta = sourceLabel(s.source);
        if (zone) {
          v.where.push({ text: zone, cls: 'zg-zone' });
          v.sub = 'Акт не распознан — вехи ниже по журналу';
        } else {
          v.where.push({ text: 'Уровень ' + s.level, cls: 'zg-act' });
          v.sub = 'Зону пока не видно — вехи ниже по журналу';
        }
        v.kicker = 'Текущий этап';
        fallback();
        return v;
      }
    }

    // сервер недоступен / ok:false / пустой ответ
    v.offline = true;
    v.meta = s.status === 'offline' ? 'нет связи' : 'нет данных';
    v.why = s.status === 'offline' ? 'Сервер на 127.0.0.1:8765 не отвечает.' : whyFromError(s.error);
    v.kicker = 'Текущий этап';
    fallback();
    return v;
  }

  function viewKey() {
    var s = snap;
    if (s.status === 'loading') return 'loading';
    var st = currentStageSafe();
    return [s.status, s.act || '', s.zone || '', s.level == null ? '' : s.level, s.source || '', st ? st.id : ''].join('|');
  }

  /* ---------- отрисовка ---------- */
  function buildItem(it) {
    if (it.id) {
      var label = document.createElement('label');
      label.className = 'task zg-task';
      label.setAttribute('data-zg-id', it.id);
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.setAttribute('data-zg-task', it.id);
      var box = document.createElement('span');
      box.className = 'box';
      box.setAttribute('aria-hidden', 'true');
      var txt = document.createElement('span');
      txt.className = 'txt';
      if (it.prefix) {
        var pre = document.createElement('span');
        pre.className = 'zg-pre';
        pre.textContent = it.prefix + ' ';
        txt.appendChild(pre);
      }
      txt.appendChild(document.createTextNode(taskText[it.id] || it.text || it.id));
      label.appendChild(cb);
      label.appendChild(box);
      label.appendChild(txt);
      return label;
    }
    var row = document.createElement('div');
    row.className = 'zg-info';
    var dot = document.createElement('span');
    dot.className = 'zg-dot';
    dot.setAttribute('aria-hidden', 'true');
    var t = document.createElement('span');
    t.className = 'txt';
    var src = document.createElement('span');
    src.textContent = it.info || '';
    t.appendChild(src);
    if (it.gain) {
      var gain = document.createElement('span');
      gain.className = 'zg-gain';
      gain.textContent = ' → ' + it.gain;
      t.appendChild(gain);
    }
    row.appendChild(dot);
    row.appendChild(t);
    return row;
  }

  function render() {
    var v = computeView();

    metaEl.textContent = v.meta || '';
    nowEl.hidden = !!v.offline;
    offEl.hidden = !v.offline;

    if (v.offline) {
      whyEl.textContent = v.why || '';
    } else {
      while (whereEl.firstChild) whereEl.removeChild(whereEl.firstChild);
      v.where.forEach(function (part) {
        var sp = document.createElement('span');
        sp.className = part.cls || '';
        sp.textContent = part.text;
        whereEl.appendChild(sp);
      });
      subEl.hidden = !v.sub;
      subEl.textContent = v.sub || '';
      while (nextEl.firstChild) nextEl.removeChild(nextEl.firstChild);
      nextEl.hidden = !v.next;
      if (v.next) {
        nextEl.appendChild(document.createTextNode('Дальше: '));
        var b = document.createElement('b');
        b.textContent = v.next.label;
        nextEl.appendChild(b);
        if (v.next.range) {
          var r = document.createElement('span');
          r.className = 'zg-next-range';
          r.textContent = v.next.range;
          nextEl.appendChild(r);
        }
      }
    }

    kickerEl.hidden = !v.kicker;
    kickerTextEl.textContent = v.kicker || '';
    noteEl.hidden = !v.note;
    noteEl.textContent = v.note || '';
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    (v.items || []).forEach(function (it) { listEl.appendChild(buildItem(it)); });

    refreshChecks();
  }

  function refreshChecks() {
    var st = app.getState() || {};
    var doneMap = st.done || {};
    var labels = listEl.querySelectorAll('[data-zg-id]');
    var total = labels.length, done = 0;
    for (var i = 0; i < labels.length; i++) {
      var id = labels[i].getAttribute('data-zg-id');
      var isDone = !!doneMap[id];
      if (isDone) done++;
      labels[i].classList.toggle('done', isDone);
      var cb = labels[i].querySelector('input[data-zg-task]');
      if (cb && cb.checked !== isDone) cb.checked = isDone;
    }
    countEl.textContent = total ? (done + ' / ' + total) : '';
  }

  /* ---------- реакция на состояние приложения ---------- */
  function onAppRender() {
    if (viewKey() !== renderedKey) { render(); renderedKey = viewKey(); return; }
    refreshChecks();
  }

  // клик по чекбоксу: data-zg-task (не data-task!), чтобы app.js не переключил задачу второй раз
  listEl.addEventListener('change', function (e) {
    var cb = e.target;
    if (!cb || !cb.getAttribute) return;
    var id = cb.getAttribute('data-zg-task');
    if (!id) return;
    if (app && typeof app.toggleTask === 'function') app.toggleTask(id);
    refreshChecks();
  });

  /* ---------- опрос /api/auto ---------- */
  var polling = false;

  function applyAuto(j) {
    snap = {
      status: 'ok',
      act: normAct(j && j.act),
      zone: (j && j.zone != null) ? String(j.zone).trim() : '',
      level: (j && typeof j.level === 'number' && isFinite(j.level)) ? Math.round(j.level) : null,
      source: (j && j.source) || '',
      error: null
    };
    syncView();
  }

  function applyProblem(status, error) {
    snap = { status: status, act: null, zone: '', level: null, source: '', error: error || null };
    syncView();
  }

  function syncView() {
    var key = viewKey();
    if (key !== renderedKey) { render(); renderedKey = key; }
  }

  function poll() {
    if (polling) return;
    if (typeof fetch !== 'function') { applyProblem('offline', null); return; }
    polling = true;

    var ctrl = null, timer = null, finished = false;
    try {
      if (typeof AbortController !== 'undefined') {
        ctrl = new AbortController();
      }
    } catch (e) { ctrl = null; }

    function finish() {
      if (timer) { clearTimeout(timer); timer = null; }
      polling = false;
    }

    timer = setTimeout(function () {
      if (finished) return;
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      finished = true;
      finish();
      applyProblem('offline', null);
    }, TIMEOUT_MS);

    var opts = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (ctrl) opts.signal = ctrl.signal;

    var p;
    try {
      p = fetch(API_URL, opts);
    } catch (e) {
      if (!finished) {
        finished = true;
        finish();
        applyProblem('offline', null);
      }
      return;
    }

    Promise.resolve(p).then(function (res) {
      if (!res || !res.ok) throw new Error('http');
      return res.json();
    }).then(function (j) {
      if (finished) return;
      finished = true;
      finish();
      if (j && j.ok === true) applyAuto(j);
      else applyProblem('empty', j && j.error ? j.error : null);
    }).catch(function () {
      if (finished) return;
      finished = true;
      finish();
      applyProblem('offline', null);
    });
  }

  /* ---------- инициализация ---------- */
  if (typeof app.on === 'function') {
    app.on('render', onAppRender);
    app.on('change', onAppRender);
  }
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });

  render();
  renderedKey = viewKey();
  poll();
  setInterval(poll, POLL_MS);

  window.BuildZoneGuide = { poll: poll, refresh: onAppRender, panel: panel };
})();
