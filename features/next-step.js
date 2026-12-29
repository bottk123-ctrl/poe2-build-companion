/* features/next-step.js — карточка «Следующий шаг» + шкалы по порогам активного билда (BuildApp.getData().MILESTONES) */
(function(){
  'use strict';

  var STYLE_ID = 'ns-style';
  var CARD_ID = 'ns-card';

  var CSS = [
    '.ns-card{position:relative;min-width:0;color:var(--ink);padding:22px 24px 20px;',
    '  border:1px solid var(--line);border-left:3px solid var(--ember);border-radius:4px;',
    '  background:radial-gradient(560px 200px at 0% 0%,rgba(255,138,61,.10),transparent 72%),linear-gradient(180deg,var(--panel-hi),#161110 90%)}',
    '.ns-card:focus{outline:none}',
    '.ns-card:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ns-card--complete{border-left-color:var(--ok);',
    '  background:radial-gradient(560px 200px at 0% 0%,rgba(143,191,106,.10),transparent 72%),linear-gradient(180deg,var(--panel-hi),#161110 90%)}',
    '.ns-main{display:flex;align-items:center;justify-content:space-between;gap:24px}',
    '.ns-text{flex:1 1 auto;min-width:0}',
    '.ns-label{display:flex;align-items:center;gap:8px;margin:0 0 10px;font:600 13px/1.3 var(--f-body);color:var(--brass);letter-spacing:.01em}',
    '.ns-label::before{content:"";width:6px;height:6px;background:var(--ember);transform:rotate(45deg);flex:none}',
    '.ns-task{margin:0;font:400 clamp(21px,2.1vw,25px)/1.25 var(--f-display);color:var(--ink);overflow-wrap:anywhere;text-wrap:balance}',
    '.ns-ctx{margin:10px 0 0;color:var(--mute);font-size:13px;line-height:1.45}',
    '.ns-done{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 22px;',
    '  border:1px solid var(--ember);border-radius:2px;background:var(--ember);color:#1a0f08;',
    '  font:400 16px/1.1 var(--f-display);letter-spacing:.01em;white-space:nowrap;cursor:pointer;',
    '  box-shadow:0 6px 18px rgba(255,138,61,.18);transition:background .15s ease,box-shadow .15s ease,transform .08s ease}',
    '.ns-done:hover{background:#ffa05c;box-shadow:0 6px 22px rgba(255,138,61,.3)}',
    '.ns-done:active{transform:translateY(1px)}',
    '.ns-done:focus-visible{outline:2px solid var(--ember);outline-offset:3px}',
    '.ns-done[hidden]{display:none}',
    '.ns-done-mark{font-size:.95em;line-height:1}',
    '.ns-scales{margin-top:20px;padding-top:16px;border-top:1px solid var(--line);display:grid;',
    '  grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:14px 28px}',
    '.ns-scales[hidden]{display:none}',
    '.ns-scale{min-width:0}',
    '.ns-scale-head{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;margin-bottom:7px}',
    '.ns-scale-title{font-size:13.5px;font-weight:600;color:var(--ink-dim);line-height:1.35}',
    '.ns-scale.is-passed .ns-scale-title,.ns-scale.is-complete .ns-scale-title{color:var(--ink)}',
    '.ns-badge{display:inline-flex;align-items:center;padding:2px 7px;border:1px solid var(--line-2);border-radius:2px;',
    '  background:#17110d;color:var(--brass);font:500 11.5px/1.35 var(--f-body);white-space:nowrap}',
    '.ns-badge[hidden]{display:none}',
    '.ns-badge--ok{color:var(--ok);border-color:rgba(143,191,106,.45);background:rgba(143,191,106,.08)}',
    '.ns-badge--ready{color:#ffd2b0;border-color:var(--ember);background:rgba(255,138,61,.14)}',
    '.ns-scale-nums{margin-left:auto;display:inline-flex;align-items:baseline;gap:6px;font-size:12.5px;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.ns-pct{color:var(--ink-dim);font-weight:600}',
    '.ns-scale.is-complete .ns-pct{color:var(--ok)}',
    '.ns-meter{position:relative;height:6px;background:#241c16;overflow:hidden}',
    '.ns-meter > i{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,var(--ember-deep),var(--ember));transition:width .25s ease}',
    '.ns-scale.is-complete .ns-meter > i{box-shadow:0 0 12px rgba(255,138,61,.45)}',
    '@media (max-width:700px){',
    '  .ns-card{padding:18px 16px}',
    '  .ns-main{flex-direction:column;align-items:stretch;gap:16px}',
    '  .ns-task{font-size:21px}',
    '  .ns-done{width:100%}',
    '  .ns-scales{grid-template-columns:1fr;gap:14px}',
    '}'
  ].join('\n');

  var mounted = false;
  var curTask = null;
  var refs = null;

  function el(tag, cls, text){
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function setText(node, text){
    if (node.textContent !== text) node.textContent = text;
  }

  function injectStyle(){
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function buildScale(def){
    var row = el('div', 'ns-scale');
    row.setAttribute('data-ns-scale', def.key);

    var head = el('div', 'ns-scale-head');
    var title = el('span', 'ns-scale-title', def.title);
    var badge = el('span', 'ns-badge');
    badge.hidden = true;
    var ready = el('span', 'ns-badge ns-badge--ready', def.ready || '');
    ready.hidden = true;

    var nums = el('span', 'ns-scale-nums');
    var count = el('span', 'ns-count', '0 / 0');
    var sep = el('span', 'ns-sep', '·');
    sep.setAttribute('aria-hidden', 'true');
    var pct = el('span', 'ns-pct', '0%');
    nums.appendChild(count);
    nums.appendChild(sep);
    nums.appendChild(pct);

    head.appendChild(title);
    head.appendChild(badge);
    head.appendChild(ready);
    head.appendChild(nums);

    var meter = el('div', 'ns-meter');
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    meter.setAttribute('aria-valuenow', '0');
    meter.setAttribute('aria-label', def.aria);
    var fill = el('i');
    meter.appendChild(fill);

    row.appendChild(head);
    row.appendChild(meter);

    return { uid: def.uid, def: def, row: row, title: title, badge: badge, ready: ready, count: count, pct: pct, meter: meter, fill: fill };
  }

  /* Приводим MILESTONES из getData() к безопасному виду; uid уникален даже при повторе key. */
  function normalizeMilestones(data){
    var raw = data && Array.isArray(data.MILESTONES) ? data.MILESTONES : [];
    var out = [], seen = {};
    for (var i = 0; i < raw.length; i++){
      var m = raw[i];
      if (!m || typeof m !== 'object') continue;
      var th = Math.round(+m.threshold);
      if (!isFinite(th) || th < 1 || th > 100) continue;
      var key = (typeof m.key === 'string' && m.key) ? m.key : 'ms-' + (i + 1);
      var n = (seen[key] || 0) + 1;
      seen[key] = n;
      var title = (typeof m.title === 'string' && m.title) ? m.title : 'до ' + th + ' ур.';
      var aria = (typeof m.aria === 'string' && m.aria) ? m.aria : 'Прогресс: ' + title;
      out.push({
        uid: n === 1 ? key : key + '#' + n,
        key: key,
        threshold: th,
        title: title,
        aria: aria,
        ready: typeof m.ready === 'string' ? m.ready : ''
      });
    }
    return out;
  }

  /* Синхронизация строк шкал с набором порогов активного билда:
     лишние строки удаляем, новые создаём, существующие обновляем на месте (по key),
     порядок приводим к порядку MILESTONES. Пустой набор — блок скрыт. */
  function syncScales(defs){
    if (!refs) return;
    var container = refs.scalesEl;
    var map = refs.scales;
    var wanted = {};
    for (var i = 0; i < defs.length; i++) wanted[defs[i].uid] = true;

    Object.keys(map).forEach(function(uid){
      if (!wanted[uid]) {
        var old = map[uid];
        if (old.row.parentNode) old.row.parentNode.removeChild(old.row);
        delete map[uid];
      }
    });

    if (!defs.length) {
      container.hidden = true;
      return;
    }
    container.hidden = false;

    for (var j = 0; j < defs.length; j++){
      var def = defs[j];
      var sc = map[def.uid];
      if (!sc){
        sc = buildScale(def);
        map[def.uid] = sc;
      } else if (sc.def.threshold !== def.threshold || sc.def.title !== def.title || sc.def.aria !== def.aria || sc.def.ready !== def.ready || sc.def.key !== def.key){
        sc.def = def;
        setText(sc.title, def.title);
        sc.meter.setAttribute('aria-label', def.aria);
        setText(sc.ready, def.ready);
      }
      var at = container.children[j] || null;
      if (at !== sc.row) container.insertBefore(sc.row, at);
    }
  }

  function build(){
    injectStyle();

    var card = el('section', 'ns-card');
    card.id = CARD_ID;
    card.setAttribute('aria-labelledby', 'ns-label');
    card.setAttribute('tabindex', '-1');

    var main = el('div', 'ns-main');
    var text = el('div', 'ns-text');
    text.setAttribute('aria-live', 'polite');

    var label = el('p', 'ns-label', 'Следующий шаг');
    label.id = 'ns-label';
    var task = el('p', 'ns-task', '');
    var ctx = el('p', 'ns-ctx', '');
    text.appendChild(label);
    text.appendChild(task);
    text.appendChild(ctx);

    var btn = el('button', 'ns-done');
    btn.type = 'button';
    var mark = el('span', 'ns-done-mark', '✓');
    mark.setAttribute('aria-hidden', 'true');
    btn.appendChild(mark);
    btn.appendChild(el('span', '', 'Сделал'));
    btn.addEventListener('click', onDone);

    main.appendChild(text);
    main.appendChild(btn);

    var scales = el('div', 'ns-scales');
    scales.hidden = true;
    var scaleRefs = {};

    card.appendChild(main);
    card.appendChild(scales);

    refs = { card: card, task: task, ctx: ctx, btn: btn, scalesEl: scales, scales: scaleRefs };
    return card;
  }

  function updateScale(sc, stages, doneMap, level){
    var total = 0, count = 0;
    for (var i = 0; i < stages.length; i++){
      var s = stages[i];
      if (!s || !(+s.from < sc.def.threshold)) continue;
      var tasks = s.tasks || [];
      for (var j = 0; j < tasks.length; j++){
        total++;
        if (doneMap[tasks[j].id]) count++;
      }
    }

    var complete = total > 0 && count === total;
    var pct = complete ? 100 : (total ? Math.min(99, Math.round(count / total * 100)) : 0);
    var passed = level >= sc.def.threshold;

    setText(sc.count, count + ' / ' + total);
    setText(sc.pct, pct + '%');
    sc.fill.style.width = pct + '%';
    sc.meter.setAttribute('aria-valuenow', String(pct));
    sc.meter.setAttribute('aria-valuetext', count + ' из ' + total + ', ' + pct + '%');
    sc.row.classList.toggle('is-complete', complete);
    sc.row.classList.toggle('is-passed', passed);

    var badgeText = '', badgeKind = '';
    if (complete) { badgeText = 'готово'; badgeKind = ' ns-badge--ok'; }
    else if (passed) { badgeText = 'порог пройден'; }
    if (badgeText){
      setText(sc.badge, badgeText);
      sc.badge.className = 'ns-badge' + badgeKind;
      sc.badge.hidden = false;
    } else {
      sc.badge.hidden = true;
    }

    var ready = !!sc.def.ready && complete && passed;
    if (sc.ready.textContent !== sc.def.ready) sc.ready.textContent = sc.def.ready;
    sc.ready.hidden = !ready;
  }

  function refresh(){
    var app = window.BuildApp;
    if (!app || !mounted || !refs) return;

    var data = app.getData() || {};
    var stages = data.STAGES || [];
    var state = app.getState() || {};
    var doneMap = state.done || {};
    var level = +state.level || 1;
    var nt = typeof app.nextTask === 'function' ? app.nextTask() : null;

    var btn = refs.btn;
    var hadFocus = document.activeElement === btn;

    syncScales(normalizeMilestones(data));

    if (nt && nt.task && nt.stage){
      var st = nt.stage;
      var tasks = st.tasks || [];
      var stDone = 0;
      for (var i = 0; i < tasks.length; i++) if (doneMap[tasks[i].id]) stDone++;

      curTask = nt.task;
      refs.card.classList.remove('ns-card--complete');
      setText(refs.task, nt.task.text);
      setText(refs.ctx, st.act + ' · ' + st.from + '–' + st.to + ' ур. · ' + st.title + ' · в этапе ' + stDone + '/' + tasks.length);
      btn.hidden = false;
      btn.disabled = false;
      btn.setAttribute('data-task-id', nt.task.id);
    } else {
      curTask = null;
      refs.card.classList.add('ns-card--complete');
      setText(refs.task, 'Всё отмечено — билд собран');
      var debts = 0;
      for (var si = 0; si < stages.length; si++){
        var stTasks = stages[si].tasks || [];
        for (var ti = 0; ti < stTasks.length; ti++) if (!doneMap[stTasks[ti].id]) debts++;
      }
      setText(refs.ctx, debts
        ? 'На текущем и следующих этапах всё отмечено. Долги с прошлых этапов — в блоке «Сейчас».'
        : 'Все задачи этапов отмечены. Дальше — дерево пассивок и подготовка к свапу.');
      btn.hidden = true;
      btn.disabled = true;
      btn.removeAttribute('data-task-id');
    }

    for (var k in refs.scales){
      if (Object.prototype.hasOwnProperty.call(refs.scales, k)) updateScale(refs.scales[k], stages, doneMap, level);
    }

    if (hadFocus){
      if (curTask) btn.focus({ preventScroll: true });
      else refs.card.focus({ preventScroll: true });
    }

    refs.card.setAttribute('data-next-task', curTask ? curTask.id : '');
  }

  function onDone(){
    if (!curTask) return;
    var app = window.BuildApp;
    if (!app || typeof app.toggleTask !== 'function') return;
    app.toggleTask(curTask.id);
  }

  function init(){
    if (mounted) return;
    var app = window.BuildApp;
    var slot = document.getElementById('slot-top');
    if (!app || !slot || typeof app.getData !== 'function' || typeof app.nextTask !== 'function') return;
    if (document.getElementById(CARD_ID)) { mounted = true; return; }

    var card = build();
    slot.appendChild(card);
    mounted = true;

    if (typeof app.on === 'function') app.on('render', refresh);
    refresh();

    window.BuildNextStep = { refresh: refresh, el: card };
  }

  if (document.getElementById('slot-top')) init();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
