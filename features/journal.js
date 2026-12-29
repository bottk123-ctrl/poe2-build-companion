/* features/journal.js — панель «Журнал» в #slot-aside: локальная история галочек и уровня.
   Журнал отдельный для каждого билда. Структура в localStorage (poe2-duelist-journal-v2):
   { [buildId]: { last: {level, done}, events: [...] } }.
   Старый ключ poe2-duelist-journal-v1 при первом запуске переносится в запись активного билда.
   Подключается после app.js; использует только window.BuildApp (v2) и слот #slot-aside. */
(function(){
  'use strict';

  var STORAGE_KEY = 'poe2-duelist-journal-v2';
  var LEGACY_KEY = 'poe2-duelist-journal-v1';
  var STYLE_ID = 'jr-style';
  var PANEL_ID = 'jr-panel';
  var CLEAR_ID = 'jr-clear';
  var MAX_EVENTS = 300;
  var BULK_LIMIT = 15;
  var LIST_LIMIT = 5;
  var TEXT_LIMIT = 70;
  var CHART_DAYS = 7;
  var CHART_H = 36;
  var WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  var CLEAR_QUESTION = 'Очистить журнал? Прогресс и галочки не тронутся.';
  var EMPTY_LIST = 'Пока пусто — отмечай шаги, и здесь появится история.';
  var ICONS = { done: '✓', undone: '↺', level: '▲', bulk: '⇄' };
  var TYPES = { done: 1, undone: 1, level: 1, bulk: 1 };

  var CSS = [
    '.jr-panel{position:relative}',
    '.jr-today{margin:0 0 12px}',
    '.jr-sum{margin:0;font-size:14px;line-height:1.5;color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
    '.jr-sum + .jr-sum{margin-top:2px}',
    '.jr-sum-lvl{color:var(--brass);font-weight:500}',
    '.jr-sum-empty{color:var(--mute)}',
    '.jr-chart{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;margin:0 0 10px;padding:10px 0 0;border-top:1px solid var(--line)}',
    '.jr-col{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;cursor:default}',
    '.jr-track{display:flex;align-items:flex-end;justify-content:center;width:100%;height:36px}',
    '.jr-bar{display:block;width:min(100%,18px);height:1px;background:linear-gradient(180deg,var(--ember),var(--ember-deep));border-radius:1px 1px 0 0;opacity:.72}',
    '.jr-col.is-today .jr-bar{opacity:1;box-shadow:0 0 10px rgba(255,138,61,.35)}',
    '.jr-col.is-zero .jr-bar{width:100%;background:var(--line-2);opacity:.85;box-shadow:none}',
    '.jr-day{font-size:11.5px;line-height:1.2;color:var(--mute)}',
    '.jr-col.is-today .jr-day{color:var(--ember);font-weight:600}',
    '.jr-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}',
    '.jr-ev{display:grid;grid-template-columns:1em auto minmax(0,1fr);align-items:baseline;gap:8px;padding:8px 0;border-top:1px solid var(--line);font-size:13.5px;line-height:1.42}',
    '.jr-ev:first-child{border-top:0}',
    '.jr-ev:last-child{padding-bottom:2px}',
    '.jr-ic{text-align:center;font-size:12.5px;line-height:1.35}',
    '.jr-ev--done .jr-ic{color:var(--ember)}',
    '.jr-ev--undone .jr-ic{color:var(--mute)}',
    '.jr-ev--level .jr-ic,.jr-ev--bulk .jr-ic{color:var(--brass)}',
    '.jr-time{font-size:12px;line-height:1.4;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.jr-txt{min-width:0;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.jr-ev--done .jr-txt{color:var(--ink)}',
    '.jr-ev--undone .jr-txt{color:var(--mute)}',
    '.jr-ev--level .jr-txt{color:var(--brass)}',
    '.jr-empty{margin:0;padding:2px 0 0;color:var(--mute);font-size:13.5px;line-height:1.45}',
    '.jr-clear{margin-top:12px;padding:7px 11px;font-size:12.5px}',
    '@media (max-width:900px){.jr-chart{gap:4px}}'
  ].join('\n');

  var store = {};                                  /* { buildId: { last, events } } */
  var activeId = '';
  var journal = { last: null, events: [] };        /* ссылка на запись активного билда в store */
  var textCache = null;
  var panel = null;

  /* ---------- helpers ---------- */
  function pad(n){ return n < 10 ? '0' + n : '' + n; }

  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function truncate(s, n){
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    if (s.length <= n) return s;
    return s.slice(0, n - 1).replace(/[\s.,;:—–-]+$/, '') + '…';
  }

  function plural(n){
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return 'пунктов';
    if (b > 1 && b < 5) return 'пункта';
    if (b === 1) return 'пункт';
    return 'пунктов';
  }

  function dayStart(d){
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  /* ---------- storage ---------- */
  function readRaw(){
    try { return window.localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  function readLegacyRaw(){
    try { return window.localStorage.getItem(LEGACY_KEY); } catch (e) { return null; }
  }
  function writeStore(){
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  function sanitizeSnap(s){
    if (!s || typeof s !== 'object') return null;
    var level = Math.round(+s.level);
    if (!isFinite(level)) level = 1;
    var done = {};
    if (s.done && typeof s.done === 'object') {
      Object.keys(s.done).forEach(function(k){ if (s.done[k]) done[k] = true; });
    }
    return { level: level, done: done };
  }

  function sanitizeEvent(e){
    if (!e || typeof e !== 'object' || !TYPES[e.type]) return null;
    var ts = +e.ts;
    if (!isFinite(ts)) ts = Date.now();
    var out = { ts: ts, type: e.type };
    if (e.id != null) out.id = String(e.id);
    if (e.text != null) out.text = String(e.text);
    if (e.from != null && isFinite(+e.from)) out.from = Math.round(+e.from);
    if (e.to != null && isFinite(+e.to)) out.to = Math.round(+e.to);
    return out;
  }

  function sanitizeEvents(list){
    if (!Array.isArray(list)) return [];
    var events = list.map(sanitizeEvent).filter(Boolean);
    if (events.length > MAX_EVENTS) events = events.slice(events.length - MAX_EVENTS);
    return events;
  }

  function sanitizeRecord(rec){
    var last = null, events = [];
    if (rec && typeof rec === 'object') {
      events = sanitizeEvents(rec.events);
      last = sanitizeSnap(rec.last);
    }
    return { last: last, events: events };
  }

  function loadStore(){
    var out = {};
    var raw = readRaw();
    if (raw) {
      try {
        var j = JSON.parse(raw);
        if (j && typeof j === 'object' && !Array.isArray(j)) {
          Object.keys(j).forEach(function(id){
            if (!id) return;
            out[id] = sanitizeRecord(j[id]);
          });
        }
      } catch (e) {}
    }
    return out;
  }

  /* Старый общий журнал v1: { v:1, last, events } — забираем только события. */
  function loadLegacy(){
    var raw = readLegacyRaw();
    if (!raw) return null;
    try {
      var j = JSON.parse(raw);
      if (!j || typeof j !== 'object') return null;
      var events = sanitizeEvents(j.events);
      return events.length ? { events: events } : null;
    } catch (e) { return null; }
  }
  function dropLegacy(){
    try { window.localStorage.removeItem(LEGACY_KEY); } catch (e) {}
  }

  /* ---------- active build ---------- */
  function getActiveId(){
    var app = window.BuildApp;
    if (!app) return '';
    if (typeof app.getActiveBuild === 'function') {
      try {
        var b = app.getActiveBuild();
        if (b && b.id) return String(b.id);
      } catch (e) {}
    }
    if (typeof app.getData === 'function') {
      try {
        var d = app.getData();
        if (d && d.id) return String(d.id);
      } catch (e) {}
    }
    return '';
  }

  /* ---------- state / tasks ---------- */
  function snapOfState(){
    var app = window.BuildApp;
    var st = app && app.getState ? app.getState() : null;
    return sanitizeSnap(st) || { level: 1, done: {} };
  }
  function cloneSnap(s){
    return { level: s.level, done: Object.assign({}, s.done) };
  }

  function textOf(id){
    if (!textCache) {
      textCache = {};
      var app = window.BuildApp;
      var data = (app && app.getData ? app.getData() : window.BUILD_DATA) || {};
      (data.STAGES || []).forEach(function(st){
        (st.tasks || []).forEach(function(t){ if (t && t.id) textCache[t.id] = t.text || t.id; });
      });
      (data.TREE || []).forEach(function(n){ if (n && n.id) textCache[n.id] = n.name || n.id; });
    }
    return textCache[id] != null ? textCache[id] : id;
  }

  /* ---------- diff → events ---------- */
  function buildEvents(prev, cur){
    var from = prev.level, to = cur.level;
    var added = [], removed = [];
    Object.keys(cur.done).forEach(function(id){ if (!prev.done[id]) added.push(id); });
    Object.keys(prev.done).forEach(function(id){ if (!cur.done[id]) removed.push(id); });
    var changed = added.length + removed.length;
    var ts = Date.now();
    var fresh = [];
    if (changed > BULK_LIMIT) {
      var text = 'Загружено/изменено ' + changed + ' ' + plural(changed) + ', уровень ' +
        (from === to ? to : from + ' → ' + to);
      var bulk = { ts: ts, type: 'bulk', text: text };
      if (from !== to) { bulk.from = from; bulk.to = to; }
      fresh.push(bulk);
    } else {
      added.forEach(function(id){ fresh.push({ ts: ts, type: 'done', id: id, text: textOf(id) }); });
      removed.forEach(function(id){ fresh.push({ ts: ts, type: 'undone', id: id, text: textOf(id) }); });
      if (from !== to) fresh.push({ ts: ts, type: 'level', from: from, to: to });
    }
    return fresh;
  }

  /* Переключение на запись другого билда. Если записи нет — создаём с текущим снимком
     (событий не пишем; при первом же diff prev === cur, поэтому тоже пусто). */
  function activate(id){
    activeId = id;
    textCache = null;
    if (!store[id]) {
      store[id] = { last: cloneSnap(snapOfState()), events: [] };
      writeStore();
    }
    journal = store[id];
  }

  function onRender(){
    var id = getActiveId() || 'default';
    if (id !== activeId || !journal || journal !== store[id]) activate(id);
    var cur = snapOfState();
    var prev = journal.last;
    if (!prev) {
      journal.last = cloneSnap(cur);
      writeStore();
    } else {
      var fresh = buildEvents(prev, cur);
      if (fresh.length) {
        journal.events = journal.events.concat(fresh);
        if (journal.events.length > MAX_EVENTS) journal.events = journal.events.slice(journal.events.length - MAX_EVENTS);
        journal.last = cloneSnap(cur);
        writeStore();
      } else {
        journal.last = cloneSnap(cur);
      }
    }
    renderPanel();
  }

  function onBuild(){
    var id = getActiveId() || 'default';
    if (id !== activeId || !journal || journal !== store[id]) activate(id);
    renderPanel();
  }

  /* ---------- panel ---------- */
  function buildToday(events, now){
    var start = dayStart(now);
    var end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    var doneN = 0, undoneN = 0, chain = [], other = null;
    events.forEach(function(ev){
      if (ev.ts < start || ev.ts >= end) return;
      if (ev.type === 'done') doneN++;
      else if (ev.type === 'undone') undoneN++;
      else if (ev.type === 'level') {
        if (!chain.length) chain.push(ev.from);
        chain.push(ev.to);
      } else if (ev.type === 'bulk') {
        if (ev.from != null && ev.to != null) {
          if (!chain.length) chain.push(ev.from);
          chain.push(ev.to);
        }
        other = ev;
      }
    });
    var lines = [];
    if (doneN + undoneN > 0) {
      var line = 'Сегодня: +' + doneN + ' ' + plural(doneN);
      if (undoneN > 0) line += ' / −' + undoneN;
      lines.push({ cls: 'jr-sum', text: line });
    }
    if (chain.length) lines.push({ cls: 'jr-sum jr-sum-lvl', text: 'уровень ' + chain.join(' → ') });
    if (!lines.length) {
      if (other) lines.push({ cls: 'jr-sum jr-sum-empty', text: 'Сегодня: ' + (other.text || 'изменения из журнала') });
      else lines.push({ cls: 'jr-sum jr-sum-empty', text: 'Сегодня пока пусто' });
    }
    return lines;
  }

  function buildChart(events, now){
    var y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    var days = [];
    var maxDone = 0;
    for (var i = CHART_DAYS - 1; i >= 0; i--) {
      var day = new Date(y, m, d - i);
      var s = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
      var e = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
      var dn = 0, un = 0;
      for (var k = 0; k < events.length; k++) {
        var ev = events[k];
        if (ev.ts >= s && ev.ts < e) {
          if (ev.type === 'done') dn++;
          else if (ev.type === 'undone') un++;
        }
      }
      if (dn > maxDone) maxDone = dn;
      days.push({
        date: day,
        key: pad(day.getDate()) + '.' + pad(day.getMonth() + 1),
        done: dn, undone: un, today: i === 0
      });
    }
    var max = Math.max(maxDone, 1);
    var html = '<div class="jr-chart" role="group" aria-label="Отмеченные пункты за последние 7 дней">';
    days.forEach(function(day){
      var wd = WEEKDAYS[day.date.getDay()];
      var h = day.done > 0 ? Math.max(4, Math.round(CHART_H * day.done / max)) : 1;
      var label = day.key + ' (' + wd + ')' + (day.today ? ', сегодня' : '') + ': +' + day.done +
        (day.undone ? ' / −' + day.undone : '');
      var cls = 'jr-col' + (day.today ? ' is-today' : '') + (day.done > 0 ? '' : ' is-zero');
      html += '<div class="' + cls + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
        '<div class="jr-track"><i class="jr-bar" style="height:' + h + 'px"></i></div>' +
        '<span class="jr-day">' + wd + '</span></div>';
    });
    html += '</div>';
    return html;
  }

  function eventText(ev){
    if (ev.type === 'level') return 'Уровень ' + ev.from + ' → ' + ev.to;
    if (ev.type === 'bulk') return ev.text || 'Массовое изменение';
    var name = ev.text || ev.id || 'задача';
    if (ev.type === 'undone') return 'Снята галочка: ' + name;
    return name;
  }

  function fmtTime(ts, now){
    var d = new Date(ts);
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    var start = dayStart(now);
    var end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    if (ts >= start && ts < end) return hm;
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + ' ' + hm;
  }

  function buildList(events, now){
    var recent = events.slice(-LIST_LIMIT).reverse();
    if (!recent.length) return '<p class="jr-empty">' + EMPTY_LIST + '</p>';
    var html = '<ol class="jr-list">';
    recent.forEach(function(ev){
      var full = eventText(ev);
      var shown = truncate(full, TEXT_LIMIT);
      html += '<li class="jr-ev jr-ev--' + ev.type + '" title="' + esc(full) + '">' +
        '<span class="jr-ic" aria-hidden="true">' + (ICONS[ev.type] || '•') + '</span>' +
        '<span class="jr-time">' + esc(fmtTime(ev.ts, now)) + '</span>' +
        '<span class="jr-txt">' + esc(shown) + '</span>' +
        '</li>';
    });
    html += '</ol>';
    return html;
  }

  function renderPanel(){
    if (!panel) return;
    var now = new Date();
    var events = journal.events || [];
    var todayHtml = buildToday(events, now).map(function(l){
      return '<p class="' + l.cls + '">' + esc(l.text) + '</p>';
    }).join('');
    panel.innerHTML =
      '<div class="sec-head"><h2>Журнал</h2><span class="meta">локально</span></div>' +
      '<div class="jr-today">' + todayHtml + '</div>' +
      buildChart(events, now) +
      buildList(events, now) +
      '<button type="button" class="reset jr-clear" id="' + CLEAR_ID + '">Очистить журнал</button>';
  }

  function clearJournal(){
    var ok = false;
    try { ok = window.confirm(CLEAR_QUESTION); } catch (e) { ok = false; }
    if (!ok) return;
    if (!journal) return;
    journal.events = [];
    journal.last = snapOfState();
    writeStore();
    renderPanel();
  }

  function injectStyle(){
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function mount(){
    if (panel && panel.parentNode) return true;
    var slot = document.getElementById('slot-aside');
    if (!slot) return false;
    injectStyle();
    panel = document.createElement('section');
    panel.className = 'slot-panel jr-panel';
    panel.id = PANEL_ID;
    panel.setAttribute('aria-label', 'Журнал прогресса');
    panel.addEventListener('click', function(e){
      var t = e.target;
      var btn = t && t.closest ? t.closest('#' + CLEAR_ID) : null;
      if (btn && panel.contains(btn)) clearJournal();
    });
    slot.appendChild(panel);
    return true;
  }

  /* ---------- start ---------- */
  var started = false;
  function start(){
    if (started) return true;
    var app = window.BuildApp;
    if (!app || typeof app.on !== 'function' || typeof app.getState !== 'function') return false;
    if (!document.getElementById('slot-aside')) return false;
    started = true;
    store = loadStore();
    activeId = getActiveId() || 'default';
    textCache = null;
    if (!store[activeId]) {
      /* записи для активного билда ещё нет: при наличии старого журнала v1 переносим его события */
      var legacy = loadLegacy();
      store[activeId] = {
        last: snapOfState(), /* первый снимок — текущее состояние, без записи событий */
        events: legacy ? legacy.events : []
      };
      if (legacy) dropLegacy();
      writeStore();
    } else {
      /* первый снимок — текущее состояние, без записи событий */
      store[activeId].last = snapOfState();
      writeStore();
    }
    journal = store[activeId];
    mount();
    app.on('render', onRender);
    app.on('build', onBuild);
    renderPanel();
    return true;
  }

  if (!start()) {
    var tries = 0;
    var boot = function(){
      if (start()) return;
      if (++tries < 40) setTimeout(boot, 50);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
