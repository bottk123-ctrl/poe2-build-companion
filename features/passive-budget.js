/* features/passive-budget.js — «Бюджет пассивок»: панель в .side перед #tree.
 *
 * Считает по активному билду (BuildApp v2):
 *  - Доступно = (уровень − 1) + квестовые очки (поле «+ за квесты», 0–30;
 *    хранится в localStorage 'poe2-passive-quests-v1');
 *  - Вложено по маршруту = points последнего отмеченного узла TREE; если
 *    опциональный узел (как в tree-visual: /опцион/i в level, when с «если»,
 *    /опционально/i в note) не отмечен, а узлы после него отмечены — вычитается
 *    его стоимость (points узла − points предыдущего узла);
 *  - Свободно = Доступно − Вложено (минус — красным);
 *  - Следующий узел = первый неотмеченный по порядку TREE; «можно брать» —
 *    если Доступно ≥ его points, иначе «нужно ещё N очков → откроется на
 *    ~(points − quests + 1) ур.».
 * Если у TREE нет числовых points (кастомный билд) — панель скрывается.
 *
 * Панель вставляется в .side ПЕРЕД #tree; приложение её не перерисовывает.
 * Стили — в <style id="pb-style">. Подключается после app.js:
 * <script src="features/passive-budget.js"></script>.
 */
(function () {
  'use strict';

  var app = window.BuildApp;
  if (!app || typeof app.getData !== 'function' || typeof app.getState !== 'function') return;

  var PANEL_ID = 'pb-panel';
  var STYLE_ID = 'pb-style';
  var QUEST_KEY = 'poe2-passive-quests-v1';
  var QUEST_MAX = 30;

  if (document.getElementById(PANEL_ID) || document.getElementById(STYLE_ID)) return;
  var side = document.querySelector('.side');
  if (!side) return;

  /* ---------- стили ---------- */
  var CSS = [
    '.pb-panel .sec-head{margin-bottom:10px}',
    '.pb-panel .sec-head .meta{white-space:normal}',
    '.pb-rows{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:3px;background:#15100d;padding:10px 12px 11px}',

    '.pb-row{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 7px;margin:0;font-size:13.5px;line-height:1.5;color:var(--ink-dim);font-variant-numeric:tabular-nums}',
    '.pb-lbl{color:var(--ink-dim)}',
    '.pb-num{font:400 19px/1.15 var(--f-display);color:var(--ink);letter-spacing:.01em}',
    '.pb-unit{color:var(--mute);font-size:12.5px}',

    '.pb-row--avail{align-items:center;justify-content:space-between;gap:6px 10px}',
    '.pb-row--avail .pb-num{color:var(--ember)}',
    '.pb-quest{display:inline-flex;align-items:center;gap:6px;margin-left:auto}',
    '.pb-quest label{font-size:12.5px;color:var(--ink-dim);white-space:nowrap;cursor:pointer}',
    '.pb-quest input{width:58px;padding:4px 6px;border:1px solid var(--line-2);border-radius:2px;background:#100c09;color:var(--ink);font:600 14px/1.3 var(--f-body);text-align:center;font-variant-numeric:tabular-nums;caret-color:var(--ember);appearance:textfield;-moz-appearance:textfield}',
    '.pb-quest input::-webkit-outer-spin-button,.pb-quest input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.pb-quest input:hover{border-color:#5c4937}',
    '.pb-quest input:focus{outline:none;border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.18)}',
    '.pb-hint{margin:5px 0 9px;font-size:11.5px;line-height:1.42;color:var(--mute)}',

    '.pb-row--spent .pb-num{color:var(--brass)}',
    '.pb-approx{margin:2px 0 0;font-size:12px;line-height:1.42;color:var(--mute)}',
    '.pb-approx b{color:var(--ink-dim);font-weight:600}',
    '.pb-meter{margin:8px 0 9px}',
    '.pb-panel .pb-meter--over > i{background:linear-gradient(90deg,#8e3329,var(--blood))}',

    '.pb-row--free .pb-num{color:var(--ember)}',
    '.pb-row--free.pb-free--zero .pb-num{color:var(--ink-dim)}',
    '.pb-row--free.pb-free--neg .pb-num,.pb-row--free.pb-free--neg .pb-lbl{color:#e7a38f}',
    '.pb-short{flex-basis:100%;font-size:12.5px;line-height:1.42;color:#e7a38f}',

    '.pb-next{margin-top:10px;padding:10px 12px 11px;border:1px solid var(--line);border-left:3px solid var(--ember);border-radius:3px;background:radial-gradient(120% 110% at 100% 0%,rgba(255,138,61,.08),transparent 60%),#15100d}',
    '.pb-next.pb-next--done{border-left-color:var(--ok)}',
    '.pb-next-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 7px;margin:0;font-size:13.5px;line-height:1.45;color:var(--ink-dim)}',
    '.pb-next-name{font:400 16px/1.25 var(--f-display);color:#fff3e2;letter-spacing:.005em;overflow-wrap:anywhere}',
    '.pb-next-pts{color:var(--brass);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.pb-opt{display:inline-block;padding:0 6px;border:1px dashed #6b5947;border-radius:2px;background:#17110d;color:var(--ink-dim);font:600 10.5px/1.65 var(--f-body);letter-spacing:.03em;white-space:nowrap}',
    '.pb-next-status{margin:6px 0 0;font-size:13.5px;line-height:1.45;color:var(--ink-dim)}',
    '.pb-next-head[hidden] + .pb-next-status{margin-top:0}',
    '.pb-next-status.is-ok,.pb-next-status.is-done{color:#b9e28f}',
    '.pb-next-status.is-done{font-weight:600}',
    '.pb-next-status.is-wait{color:var(--brass)}',

    '.pb-foot{margin:9px 0 0;font-size:11.5px;line-height:1.42;color:var(--mute)}',

    '@media (max-width:900px){.pb-panel.panel{padding:18px 16px}}',
    '@media (max-width:420px){.pb-rows{padding:9px 10px 10px}.pb-next{padding:9px 10px 10px}.pb-quest{margin-left:0}}'
  ].join('\n');

  /* ---------- разметка ---------- */
  var HTML = '' +
    '<div class="sec-head"><h2>Бюджет пассивок</h2><span class="meta">очки и маршрут</span></div>' +
    '<div class="pb-rows">' +
      '<div class="pb-row pb-row--avail">' +
        '<div class="pb-row-main"><span class="pb-lbl">Доступно:</span> <b class="pb-num" id="pb-avail">0</b> <span class="pb-unit" id="pb-avail-unit">очков</span></div>' +
        '<div class="pb-quest"><label for="pb-quests">+ за квесты</label>' +
          '<input type="number" id="pb-quests" min="0" max="' + QUEST_MAX + '" step="1" inputmode="numeric" autocomplete="off" value="0"></div>' +
      '</div>' +
      '<p class="pb-hint" id="pb-quests-hint">квесты кампании дают доп. очки — впиши, сколько уже дали, если знаешь; иначе 0</p>' +
      '<div class="pb-row pb-row--spent"><span class="pb-lbl">Вложено по маршруту:</span> <b class="pb-num" id="pb-spent">0</b> <span class="pb-unit" id="pb-spent-unit">очков</span></div>' +
      '<p class="pb-approx" id="pb-approx" hidden></p>' +
      '<div class="meter pb-meter" id="pb-meter" role="progressbar" aria-label="Вложено очков по маршруту" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="pb-meter-fill"></i></div>' +
      '<div class="pb-row pb-row--free pb-free--zero" id="pb-free-row"><span class="pb-lbl">Свободно:</span> <b class="pb-num" id="pb-free">0</b> <span class="pb-unit" id="pb-free-unit">очков</span> <span class="pb-short" id="pb-short" hidden></span></div>' +
    '</div>' +
    '<div class="pb-next" id="pb-next">' +
      '<p class="pb-next-head" id="pb-next-head"><span class="pb-lbl">Следующий узел:</span> <b class="pb-next-name" id="pb-next-name"></b> <span class="pb-next-pts" id="pb-next-pts"></span> <span class="pb-opt" id="pb-next-opt" hidden>опционально</span></p>' +
      '<p class="pb-next-status" id="pb-next-status"></p>' +
    '</div>' +
    '<p class="pb-foot">Доступно = (уровень − 1) + квестовые · Свободно = Доступно − Вложено</p>';

  /* ---------- утилиты ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function plural(n, one, few, many) {
    n = Math.abs(Math.round(n)) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }
  function ptsWord(n) { return plural(n, 'очко', 'очка', 'очков'); }
  function minus(n) { return n < 0 ? '−' + Math.abs(n) : String(n); }

  function isOptional(n) {
    return /опцион/i.test(n.level) || /^если/i.test(n.when.trim()) || /опционально/i.test(n.note);
  }
  function numPoints(v) {
    if (typeof v === 'number' && isFinite(v) && v >= 0) return Math.round(v);
    if (typeof v === 'string' && /^\s*\d+\s*$/.test(v)) return Math.round(+v);
    return null;
  }

  function clampQuests(v) {
    v = Math.round(+v);
    if (!isFinite(v) || v < 0) return 0;
    if (v > QUEST_MAX) return QUEST_MAX;
    return v;
  }
  function loadQuests() {
    try {
      var raw = localStorage.getItem(QUEST_KEY);
      if (raw == null) return 0;
      var s = String(raw).trim().replace(/^"|"$/g, '').replace(',', '.');
      if (!s) return 0;
      var n = Number(s);
      return isFinite(n) ? clampQuests(n) : 0;
    } catch (e) { return 0; }
  }
  function saveQuests() {
    try { localStorage.setItem(QUEST_KEY, String(quests)); } catch (e) {}
  }
  function parseQuestInput(raw) {
    var s = String(raw == null ? '' : raw).trim().replace(',', '.');
    if (!s) return { n: 0, over: false };
    var v = Number(s);
    if (!isFinite(v)) return { n: 0, over: false };
    v = Math.round(v);
    if (v < 0) return { n: 0, over: false };
    if (v > QUEST_MAX) return { n: QUEST_MAX, over: true };
    return { n: v, over: false };
  }

  function readTree() {
    var data = app.getData() || {};
    var tree = Array.isArray(data.TREE) ? data.TREE : [];
    var out = [];
    for (var i = 0; i < tree.length; i++) {
      var raw = tree[i] || {};
      out.push({
        id: raw.id == null ? '' : String(raw.id),
        name: String(raw.name == null ? '' : raw.name),
        when: String(raw.when == null ? '' : raw.when),
        level: raw.level == null ? '' : String(raw.level),
        note: String(raw.note == null ? '' : raw.note),
        pts: numPoints(raw.points)
      });
    }
    return out;
  }
  function currentLevel() {
    var l = NaN;
    try {
      if (typeof app.getLevel === 'function') l = +app.getLevel();
      if (!isFinite(l) || l < 1) {
        var s = app.getState() || {};
        l = +s.level;
      }
    } catch (e) {}
    return (isFinite(l) && l >= 1) ? Math.round(l) : 1;
  }

  /* ---------- монтаж ---------- */
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  injectStyle();

  var panel = document.createElement('section');
  panel.className = 'panel pb-panel';
  panel.id = PANEL_ID;
  panel.setAttribute('aria-label', 'Бюджет пассивок');
  panel.innerHTML = HTML;

  var anchorTree = document.getElementById('tree');
  if (anchorTree && anchorTree.parentNode === side) side.insertBefore(panel, anchorTree);
  else side.appendChild(panel);

  var availEl = panel.querySelector('#pb-avail');
  var availUnitEl = panel.querySelector('#pb-avail-unit');
  var questInput = panel.querySelector('#pb-quests');
  var spentEl = panel.querySelector('#pb-spent');
  var spentUnitEl = panel.querySelector('#pb-spent-unit');
  var approxEl = panel.querySelector('#pb-approx');
  var meterEl = panel.querySelector('#pb-meter');
  var meterFill = panel.querySelector('#pb-meter-fill');
  var freeRow = panel.querySelector('#pb-free-row');
  var freeEl = panel.querySelector('#pb-free');
  var freeUnitEl = panel.querySelector('#pb-free-unit');
  var shortEl = panel.querySelector('#pb-short');
  var nextBox = panel.querySelector('#pb-next');
  var nextHead = panel.querySelector('#pb-next-head');
  var nextName = panel.querySelector('#pb-next-name');
  var nextPts = panel.querySelector('#pb-next-pts');
  var nextOpt = panel.querySelector('#pb-next-opt');
  var nextStatus = panel.querySelector('#pb-next-status');

  var quests = loadQuests();
  questInput.value = String(quests);

  /* ---------- расчёт ---------- */
  /* Вложено по маршруту: points последнего отмеченного узла; для каждого
     пропущенного опционального узла перед ним вычитаем его стоимость
     (points узла − points предыдущего узла с очками). */
  function calcSpent(nodes, done) {
    var lastIdx = -1, i;
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].pts != null && done[nodes[i].id]) lastIdx = i;
    }
    if (lastIdx < 0) return { spent: 0, lastPts: 0, cuts: [] };
    var cuts = [], deduct = 0;
    for (i = 0; i < lastIdx; i++) {
      var n = nodes[i];
      if (n.pts == null || done[n.id] || !isOptional(n)) continue;
      var prevPts = 0, k;
      for (k = i - 1; k >= 0; k--) {
        if (nodes[k].pts != null) { prevPts = nodes[k].pts; break; }
      }
      var cost = n.pts - prevPts;
      if (cost > 0) {
        deduct += cost;
        cuts.push({ name: n.name, pts: n.pts, prevPts: prevPts, cost: cost });
      }
    }
    return { spent: Math.max(0, nodes[lastIdx].pts - deduct), lastPts: nodes[lastIdx].pts, cuts: cuts };
  }

  function update() {
    var nodes = readTree();
    var hasPoints = false;
    for (var i = 0; i < nodes.length; i++) { if (nodes[i].pts != null) { hasPoints = true; break; } }
    if (!nodes.length || !hasPoints) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;

    var st = app.getState() || {};
    var done = st.done || {};
    var level = currentLevel();
    var lvlPts = Math.max(0, level - 1);
    var avail = lvlPts + quests;

    /* доступно */
    availEl.textContent = String(avail);
    availUnitEl.textContent = ptsWord(avail);

    /* вложено */
    var res = calcSpent(nodes, done);
    var spent = res.spent;
    spentEl.textContent = (res.cuts.length ? '≈' : '') + spent;
    spentUnitEl.textContent = ptsWord(spent);
    if (res.cuts.length) {
      var parts = '≈ ' + res.lastPts;
      for (var c = 0; c < res.cuts.length; c++) parts += ' − ' + res.cuts[c].cost;
      parts += ' = ' + spent;
      var why = res.cuts.map(function (x) {
        return 'не взят опциональный узел «' + esc(x.name) + '» (' + x.pts + ' − ' + x.prevPts + ')';
      }).join('; ');
      approxEl.hidden = false;
      approxEl.innerHTML = 'Вложено <b>' + parts + '</b>: ' + why + '.';
    } else {
      approxEl.hidden = true;
      approxEl.innerHTML = '';
    }

    /* свободно */
    var free = avail - spent;
    freeEl.textContent = minus(free);
    freeUnitEl.textContent = ptsWord(free);
    freeRow.classList.remove('pb-free--pos', 'pb-free--neg', 'pb-free--zero');
    freeRow.classList.add(free < 0 ? 'pb-free--neg' : (free > 0 ? 'pb-free--pos' : 'pb-free--zero'));
    if (free < 0) {
      var lack = -free;
      shortEl.hidden = false;
      /* «не хватает» требует родительного: 1 очка / 2 очков / 21 очка / 17 очков */
      var lackWord = (lack % 10 === 1 && lack % 100 !== 11) ? 'очка' : 'очков';
      shortEl.textContent = '· не хватает ' + lack + ' ' + lackWord + ' — проверь уровень/квестовые';
    } else {
      shortEl.hidden = true;
      shortEl.textContent = '';
    }

    /* полоса: доля маршрута от доступного */
    var pct = avail > 0 ? Math.round(spent / avail * 100) : (spent > 0 ? 100 : 0);
    pct = Math.max(0, Math.min(100, pct));
    meterFill.style.width = pct + '%';
    meterEl.classList.toggle('pb-meter--over', free < 0);
    meterEl.setAttribute('aria-valuenow', String(pct));
    meterEl.setAttribute('aria-valuetext', 'Вложено ' + spent + ' из ' + avail + ' ' + ptsWord(avail));

    /* следующий узел — первый неотмеченный по порядку TREE */
    var next = null;
    for (var j = 0; j < nodes.length; j++) {
      if (!done[nodes[j].id]) { next = nodes[j]; break; }
    }
    nextStatus.classList.remove('is-ok', 'is-wait', 'is-done');
    if (!next) {
      nextBox.classList.add('pb-next--done');
      nextHead.hidden = true;
      nextName.textContent = '';
      nextPts.textContent = '';
      nextOpt.hidden = true;
      nextStatus.textContent = 'Маршрут пройден';
      nextStatus.classList.add('is-done');
      return;
    }
    nextBox.classList.remove('pb-next--done');
    nextHead.hidden = false;
    nextName.textContent = next.name || 'Узел';
    nextPts.textContent = next.pts != null ? '— ≈' + next.pts + ' ' + ptsWord(next.pts) : '— очки не указаны';
    nextOpt.hidden = !isOptional(next);

    /* Хватает ли очков на узел: сравниваем Доступно с его points (это то же,
       что «Свободно ≥ points − Вложено»). Уровень из формулы points − quests + 1
       — ровно тот, на котором Доступно становится равно points. */
    if (next.pts == null) {
      nextStatus.textContent = 'Очки за маршрут до этого узла не указаны — сверься с деревом.';
    } else if (avail < next.pts) {
      var need = next.pts - avail;
      var openLvl = Math.max(1, next.pts - quests + 1);
      nextStatus.textContent = 'нужно ещё ' + need + ' ' + ptsWord(need) + ' → откроется на ~' + openLvl + ' ур.';
      nextStatus.classList.add('is-wait');
    } else {
      nextStatus.textContent = 'можно брать уже сейчас';
      nextStatus.classList.add('is-ok');
    }
  }

  /* ---------- интерактив и события ---------- */
  questInput.addEventListener('input', function () {
    var p = parseQuestInput(questInput.value);
    quests = p.n;
    if (p.over) questInput.value = String(QUEST_MAX);
    saveQuests();
    update();
  });
  questInput.addEventListener('change', function () {
    questInput.value = String(quests);
    update();
  });

  window.addEventListener('storage', function (e) {
    if (e.key !== QUEST_KEY && e.key !== null) return;
    var q = loadQuests();
    if (q === quests) return;
    quests = q;
    questInput.value = String(quests);
    update();
  });

  app.on('render', update);
  app.on('build', update);

  update();
})();
