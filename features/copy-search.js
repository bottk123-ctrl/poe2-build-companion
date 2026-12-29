/* features/copy-search.js — поиск по активному билду + копирование названий по клику.
   Плагин для BuildApp v2: индекс перестраивается при смене активного билда. */
(function(){
  'use strict';

  var app = window.BuildApp;
  var slotTools = document.getElementById('slot-tools');
  var layer = document.getElementById('slot-layer');
  if (!app || !slotTools || !layer) return;

  var COPY_TITLE = 'Нажми, чтобы скопировать';
  var MAX_RESULTS = 10;
  var KIND_RANK = { skill: 0, task: 1, stage: 2, tree: 3 };
  var BOUNDARY = /[\s,.;:!?()«»"'\/\\—–\-+]/;

  /* ---------------- styles ---------------- */
  function injectStyle(){
    if (document.getElementById('cs-style')) return;
    var css = [
      '.cs-panel{display:flex;align-items:center;gap:12px;padding:13px 18px;flex:none}',
      '.cs-ico{flex:none;width:18px;height:18px;color:var(--ember);opacity:.92}',
      '.cs-label{flex:none;font:400 13px/1 var(--f-display);letter-spacing:.07em;text-transform:uppercase;color:var(--brass)}',
      '.cs-field{position:relative;flex:1 1 auto;min-width:0;display:flex;align-items:center}',
      '.cs-input{width:100%;appearance:none;-webkit-appearance:none;background:#120e0b;border:1px solid var(--line-2);border-radius:2px;',
      '  color:var(--ink);font:400 14.5px/1.3 var(--f-body);padding:9px 38px 9px 12px;outline:none;margin:0;',
      '  transition:border-color .15s ease,box-shadow .15s ease}',
      '.cs-input::placeholder{color:var(--mute);opacity:1}',
      '.cs-input:focus{border-color:var(--ember);box-shadow:0 0 0 1px rgba(255,138,61,.25),0 0 18px rgba(255,138,61,.12)}',
      '.cs-input::-webkit-search-cancel-button,.cs-input::-webkit-search-decoration{-webkit-appearance:none;display:none}',
      '.cs-clear{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:26px;height:26px;padding:0;',
      '  display:none;align-items:center;justify-content:center;background:none;border:0;border-radius:2px;',
      '  color:var(--mute);font:400 20px/1 var(--f-body);cursor:pointer}',
      '.cs-clear.on{display:flex}',
      '.cs-clear:hover{color:var(--ember);background:rgba(255,138,61,.08)}',
      '.cs-clear:focus-visible{outline:2px solid var(--ember);outline-offset:1px}',
      '@media (max-width:560px){.cs-panel{padding:11px 12px;gap:9px}.cs-label{display:none}}',
      /* dropdown */
      '.cs-drop{position:fixed;z-index:70;display:none;flex-direction:column;padding:5px;',
      '  background:#1e1611;border:1px solid var(--line-2);border-radius:4px;',
      '  box-shadow:0 18px 44px rgba(0,0,0,.62),0 0 0 1px rgba(0,0,0,.45),0 0 28px rgba(255,138,61,.08);',
      '  max-height:340px;overflow-y:auto;overscroll-behavior:contain;pointer-events:auto}',
      '.cs-drop.open{display:flex}',
      '.cs-res{display:flex;align-items:flex-start;gap:10px;width:100%;text-align:left;flex:none;',
      '  background:none;border:0;border-radius:3px;padding:8px 9px;color:var(--ink);',
      '  font:400 14px/1.4 var(--f-body);cursor:pointer}',
      '.cs-res:hover,.cs-res.on{background:rgba(255,138,61,.11)}',
      '.cs-res.on{box-shadow:inset 2px 0 0 var(--ember)}',
      '.cs-res:focus-visible{outline:1px solid var(--ember);outline-offset:-1px}',
      '.cs-badge{flex:none;min-width:64px;text-align:center;padding:3px 7px;margin-top:1px;white-space:nowrap;',
      '  font:400 11.5px/1.3 var(--f-display);letter-spacing:.02em;color:var(--brass);',
      '  border:1px solid var(--line-2);background:#17110d;border-radius:2px}',
      '.cs-badge.cs-badge-tree{color:var(--ember);border-color:rgba(255,138,61,.45);background:rgba(255,138,61,.07)}',
      '.cs-res.on .cs-badge{border-color:var(--ember);color:var(--ember)}',
      '.cs-res-body{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;gap:2px}',
      '.cs-res-title{color:var(--ink);font-weight:500;overflow-wrap:anywhere}',
      '.cs-res-title .cs-dim{color:var(--mute);font-weight:400}',
      '.cs-res-meta{color:var(--mute);font-size:12.5px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cs-res mark{background:rgba(255,138,61,.24);color:#ffd9b8;padding:0 2px;border-radius:2px;box-shadow:0 0 0 1px rgba(255,138,61,.35)}',
      '.cs-empty{padding:12px 12px;color:var(--mute);font-size:13.5px;text-align:center}',
      /* flash target */
      '@keyframes csFlash{',
      '  0%{box-shadow:inset 0 0 0 999px rgba(255,138,61,.26),0 0 0 1px var(--ember),0 0 22px rgba(255,138,61,.32)}',
      '  35%{box-shadow:inset 0 0 0 999px rgba(255,138,61,.14),0 0 0 1px var(--ember),0 0 14px rgba(255,138,61,.2)}',
      '  100%{box-shadow:inset 0 0 0 999px rgba(255,138,61,0),0 0 0 1px rgba(255,138,61,0),0 0 0 rgba(255,138,61,0)}',
      '}',
      '.cs-flash{animation:csFlash 1.5s ease-out both;border-radius:3px}',
      '#road .stage,#tree .tree-task{scroll-margin-top:16px}',
      '@media (prefers-reduced-motion:reduce){.cs-flash{animation:none;box-shadow:inset 0 0 0 999px rgba(255,138,61,.16),0 0 0 1px var(--ember)}}',
      /* copyables */
      '#now .skill-name,#road .skill-name,#slot-top .skill-name,#now .tag,#road .tag{cursor:copy}',
      '#now .skill-name,#road .skill-name,#slot-top .skill-name{transition:color .12s ease}',
      '#now .skill-name:hover,#road .skill-name:hover,#slot-top .skill-name:hover{color:var(--ember)}',
      '#now .tag,#road .tag{transition:border-color .12s ease,color .12s ease}',
      '#now .tag:hover,#road .tag:hover{border-color:var(--ember);color:#ffd9b8}',
      /* toast */
      '.cs-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,14px);z-index:80;',
      '  display:flex;align-items:center;gap:8px;max-width:min(92vw,540px);',
      '  background:#1e1611;border:1px solid var(--ember);border-radius:3px;padding:9px 16px;',
      '  color:var(--ink);font:500 13.5px/1.3 var(--f-body);white-space:nowrap;overflow:hidden;',
      '  box-shadow:0 12px 34px rgba(0,0,0,.55),0 0 22px rgba(255,138,61,.22);',
      '  opacity:0;pointer-events:none !important;transition:opacity .18s ease,transform .18s ease}',
      '.cs-toast.on{opacity:1;transform:translate(-50%,0)}',
      '.cs-toast::before{content:"";flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg);box-shadow:0 0 10px rgba(255,138,61,.7)}',
      '.cs-toast b{color:var(--ember);font-weight:600;overflow:hidden;text-overflow:ellipsis}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'cs-style';
    st.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- helpers ---------------- */
  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function stripHtml(s){
    return String(s == null ? '' : s)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ').trim();
  }
  function afterPaint(fn){
    if (window.requestAnimationFrame) window.requestAnimationFrame(function(){ fn(); });
    else setTimeout(fn, 0);
  }
  var reduceMotion = false;
  try {
    reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {}

  /* ---------------- index ---------------- */
  var entries = [];
  var order = 0;
  var indexReady = false;
  var indexedBuild = null;
  function clean(v){ return stripHtml(v); }
  function activeBuildKey(){
    if (typeof app.getActiveBuild === 'function') {
      try { return app.getActiveBuild(); } catch (e) {}
    }
    var d = app.getData() || {};
    return 'id:' + (d.id || '');
  }
  function ensureIndex(){
    var key = activeBuildKey();
    if (!indexReady || indexedBuild !== key) {
      buildIndex();
      return true;
    }
    return false;
  }
  function buildIndex(){
    entries = [];
    order = 0;
    indexedBuild = activeBuildKey();
    indexReady = true;
    var data = app.getData() || {};
    var stages = data.STAGES || [], tree = data.TREE || [];
    stages.forEach(function(st){
      var title = clean(st.title), act = clean(st.act);
      var range = st.from + '–' + st.to + ' ур.';
      var stageCtx = title + (act ? ' · ' + act : '');
      var fields = [
        { role: 'title', text: title, w: 3 },
        { role: 'act', text: act, w: 2, label: 'Акт' },
        { role: 'lead', text: clean(st.lead), w: 1, label: 'Описание' },
        { role: 'weapon', text: clean(st.weapon), w: 1, label: 'Оружие' }
      ];
      (st.notes || []).forEach(function(n){
        fields.push({ role: 'note', text: clean(n), w: 1, label: 'Подсказка' });
      });
      entries.push({
        kind: 'stage', order: order++, stageId: st.id, badge: range, badgeCls: '',
        title: title, act: act, fields: fields
      });
      (st.skills || []).forEach(function(sk){
        var name = clean(sk.name), ru = clean(sk.ru), role = clean(sk.role);
        var sf = [{ role: 'name', text: name, w: 3 }];
        if (ru) sf.push({ role: 'ru', text: ru, w: 2 });
        if (role) sf.push({ role: 'role', text: role, w: 2 });
        (sk.sup || []).forEach(function(t){
          var tt = clean(t);
          if (tt) sf.push({ role: 'sup', text: tt, w: 1, label: 'Поддержка' });
        });
        entries.push({
          kind: 'skill', order: order++, stageId: st.id, badge: range, badgeCls: '',
          name: name, ru: ru, role: role, ctx: stageCtx, fields: sf
        });
      });
      (st.tasks || []).forEach(function(tk){
        var text = clean(tk.text);
        entries.push({
          kind: 'task', order: order++, stageId: st.id, taskId: tk.id, badge: range, badgeCls: '',
          text: text, ctx: stageCtx, fields: [{ role: 'task', text: text, w: 3 }]
        });
      });
    });
    tree.forEach(function(n){
      var name = clean(n.name), when = clean(n.when);
      entries.push({
        kind: 'tree', order: order++, badge: 'Дерево', badgeCls: 'cs-badge-tree',
        name: name, when: when,
        fields: [{ role: 'name', text: name, w: 3 }, { role: 'when', text: when, w: 2 }]
      });
    });
  }

  function snippet(text, q){
    var low = text.toLowerCase();
    var idx = low.indexOf(q);
    if (idx < 0) return text;
    var start = Math.max(0, idx - 26);
    var end = Math.min(text.length, idx + q.length + 44);
    if (start > 0) {
      var sp = text.indexOf(' ', start);
      if (sp >= 0 && sp < idx) start = sp + 1;
    }
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }

  function hlText(text, q){
    var low = text.toLowerCase();
    var idx = low.indexOf(q);
    if (idx < 0) return esc(text);
    return esc(text.slice(0, idx)) + '<mark>' + esc(text.slice(idx, idx + q.length)) + '</mark>' + esc(text.slice(idx + q.length));
  }

  function matchEntry(e, q){
    var best = null;
    for (var i = 0; i < e.fields.length; i++) {
      var f = e.fields[i];
      var text = f.text;
      if (!text) continue;
      var low = text.toLowerCase();
      var idx = low.indexOf(q);
      if (idx < 0) continue;
      var sc = f.w * 100;
      if (low === q) sc += 60;
      else if (idx === 0) sc += 40;
      else if (idx > 0 && BOUNDARY.test(low.charAt(idx - 1))) sc += 25;
      sc -= Math.min(idx, 80) * 0.25;
      if (!best || sc > best.score) {
        var longField = f.role === 'lead' || f.role === 'weapon' || f.role === 'note';
        best = {
          score: sc, role: f.role, label: f.label || '',
          text: text, snippet: longField ? snippet(text, q) : text
        };
      }
    }
    return best;
  }

  function searchAll(q){
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var m = matchEntry(entries[i], q);
      if (m) out.push({ e: entries[i], m: m });
    }
    out.sort(function(a, b){
      if (b.m.score !== a.m.score) return b.m.score - a.m.score;
      var k = KIND_RANK[a.e.kind] - KIND_RANK[b.e.kind];
      if (k) return k;
      return a.e.order - b.e.order;
    });
    return out.slice(0, MAX_RESULTS);
  }

  function resultHtml(r, i, q){
    var e = r.e, m = r.m, role = m ? m.role : '';
    var badge = '<span class="cs-badge' + (e.badgeCls ? ' ' + e.badgeCls : '') + '">' + esc(e.badge) + '</span>';
    var title = '', meta = '';
    if (e.kind === 'stage') {
      title = hlText(e.title, q);
      if (role === 'act') meta = hlText(e.act, q);
      else {
        meta = esc(e.act);
        if (m && role !== 'title') meta += ' · ' + esc(m.label) + ': ' + hlText(m.snippet, q);
      }
    } else if (e.kind === 'skill') {
      title = hlText(e.name, q);
      if (e.ru) title += ' <span class="cs-dim">· ' + hlText(e.ru, q) + '</span>';
      if (role === 'sup') meta = esc(m.label) + ': ' + hlText(m.text, q) + ' · ' + esc(e.ctx);
      else meta = (e.role ? hlText(e.role, q) + ' · ' : '') + esc(e.ctx);
    } else if (e.kind === 'task') {
      title = hlText(e.text, q);
      meta = 'Задача · ' + esc(e.ctx);
    } else {
      title = hlText(e.name, q);
      meta = 'Дерево пассивок · ' + hlText(e.when, q);
    }
    return '<button type="button" class="cs-res" role="option" id="cs-opt-' + i + '" data-i="' + i + '" aria-selected="false">' +
      badge +
      '<span class="cs-res-body"><span class="cs-res-title">' + title + '</span>' +
      (meta ? '<span class="cs-res-meta">' + meta + '</span>' : '') +
      '</span></button>';
  }

  /* ---------------- UI: search panel ---------------- */
  injectStyle();
  buildIndex();

  var panel = document.createElement('div');
  panel.className = 'slot-panel cs-panel';
  panel.setAttribute('role', 'search');
  panel.innerHTML =
    '<svg class="cs-ico" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">' +
      '<circle cx="8.6" cy="8.6" r="5.4" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
      '<path d="M12.8 12.8 L17.2 17.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>' +
    '<label class="cs-label" for="cs-q">Поиск</label>' +
    '<div class="cs-field">' +
      '<input class="cs-input" id="cs-q" type="search" placeholder="Навык, предмет, задача… ( / )" ' +
        'autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" ' +
        'role="combobox" aria-expanded="false" aria-controls="cs-drop" aria-autocomplete="list" aria-label="Поиск по билду">' +
      '<button type="button" class="cs-clear" aria-label="Очистить поиск" title="Очистить (Esc)">×</button>' +
    '</div>';
  slotTools.appendChild(panel);

  var input = panel.querySelector('.cs-input');
  var clearBtn = panel.querySelector('.cs-clear');

  var drop = document.createElement('div');
  drop.className = 'cs-drop';
  drop.id = 'cs-drop';
  drop.setAttribute('role', 'listbox');
  drop.setAttribute('aria-label', 'Результаты поиска');
  layer.appendChild(drop);

  var results = [];
  var active = -1;
  var dropVisible = false;
  var searchTimer = 0;

  function updateClear(){
    clearBtn.classList.toggle('on', !!input.value);
  }

  function positionDrop(){
    if (!dropVisible) return;
    var docEl = document.documentElement;
    var r = panel.getBoundingClientRect();
    var vw = (docEl && docEl.clientWidth) || window.innerWidth || 1024;
    var vh = (docEl && docEl.clientHeight) || window.innerHeight || 768;
    var w = Math.max(r.width, 320);
    w = Math.min(w, Math.max(200, vw - 16));
    var left = Math.round(r.left);
    if (left + w > vw - 8) left = Math.round(vw - 8 - w);
    if (left < 8) left = 8;
    drop.style.left = left + 'px';
    drop.style.width = Math.round(w) + 'px';
    var below = Math.round(r.bottom + 6);
    var spaceBelow = vh - below - 10;
    var spaceAbove = Math.round(r.top - 16);
    if (spaceBelow < 200 && spaceAbove > spaceBelow) {
      // мало места снизу — раскрываем вверх от поля
      drop.style.top = 'auto';
      drop.style.bottom = Math.round(vh - r.top + 6) + 'px';
      drop.style.maxHeight = Math.max(120, Math.min(340, spaceAbove)) + 'px';
    } else {
      drop.style.bottom = 'auto';
      drop.style.top = below + 'px';
      drop.style.maxHeight = Math.max(120, Math.min(340, spaceBelow)) + 'px';
    }
  }

  function setActive(i, scroll){
    var n = results.length;
    if (!n) { active = -1; return; }
    active = ((i % n) + n) % n;
    var btns = drop.querySelectorAll('.cs-res');
    for (var k = 0; k < btns.length; k++) {
      var on = k === active;
      btns[k].classList.toggle('on', on);
      btns[k].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    input.setAttribute('aria-activedescendant', 'cs-opt-' + active);
    if (scroll && btns[active]) {
      var b = btns[active];
      if (b.offsetTop < drop.scrollTop) drop.scrollTop = b.offsetTop - 4;
      else if (b.offsetTop + b.offsetHeight > drop.scrollTop + drop.clientHeight) {
        drop.scrollTop = b.offsetTop + b.offsetHeight - drop.clientHeight + 4;
      }
    }
  }

  function openDrop(){
    if (!dropVisible) {
      dropVisible = true;
      drop.classList.add('open');
      input.setAttribute('aria-expanded', 'true');
    }
    positionDrop();
  }

  function closeDrop(){
    if (!dropVisible) return;
    dropVisible = false;
    drop.classList.remove('open');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function doSearch(){
    ensureIndex();
    var q = input.value.replace(/\s+/g, ' ').trim().toLowerCase();
    updateClear();
    if (!q) {
      results = []; active = -1;
      closeDrop();
      return;
    }
    results = searchAll(q);
    active = results.length ? 0 : -1;
    var html = '';
    if (!results.length) html = '<div class="cs-empty">Ничего не найдено</div>';
    else for (var i = 0; i < results.length; i++) html += resultHtml(results[i], i, q);
    drop.innerHTML = html; // все данные экранированы в resultHtml/esc
    drop.scrollTop = 0;
    openDrop();
    if (results.length) setActive(0, false);
  }

  function scheduleSearch(){
    updateClear();
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(function(){ searchTimer = 0; doSearch(); }, 80);
  }

  function clearSearch(){
    if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; }
    input.value = '';
    results = []; active = -1;
    updateClear();
    closeDrop();
  }

  function focusSearch(){
    try { input.focus({ preventScroll: false }); } catch (e) { try { input.focus(); } catch (e2) {} }
    if (input.value && input.select) { try { input.select(); } catch (e3) {} }
  }

  /* ---------------- reveal & flash ---------------- */
  var lastFlash = null, lastFlashTimer = 0;
  function flash(el){
    if (!el) return;
    if (lastFlash && lastFlash !== el) {
      lastFlash.classList.remove('cs-flash');
      if (lastFlash._csFlashT) { clearTimeout(lastFlash._csFlashT); lastFlash._csFlashT = 0; }
    }
    if (el._csFlashT) { clearTimeout(el._csFlashT); el._csFlashT = 0; }
    el.classList.remove('cs-flash');
    void el.offsetWidth; // перезапуск анимации
    el.classList.add('cs-flash');
    lastFlash = el;
    el._csFlashT = setTimeout(function(){
      el.classList.remove('cs-flash');
      el._csFlashT = 0;
      if (lastFlash === el) lastFlash = null;
    }, 1550);
  }

  function scrollToEl(el, block){
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: block || 'start' });
    } catch (e) {
      try { el.scrollIntoView(); } catch (e2) {}
    }
  }

  function revealStage(e){
    var road = document.getElementById('road');
    if (!road) return false;
    var art = null;
    var arts = road.querySelectorAll('.stage[data-stage]');
    for (var i = 0; i < arts.length; i++) {
      if (arts[i].getAttribute('data-stage') === e.stageId) { art = arts[i]; break; }
    }
    if (!art) return false;
    scrollToEl(art, 'start');
    var target = null;
    if (e.kind === 'task') {
      var cbs = art.querySelectorAll('input[data-task]');
      for (var j = 0; j < cbs.length; j++) {
        if (cbs[j].getAttribute('data-task') === e.taskId) {
          target = (cbs[j].closest ? cbs[j].closest('.task') : null) || cbs[j].parentNode;
          break;
        }
      }
    } else if (e.kind === 'skill') {
      var names = art.querySelectorAll('.skill-name');
      for (var k = 0; k < names.length; k++) {
        if (names[k].textContent.trim() === e.name) {
          target = (names[k].closest ? names[k].closest('.skill') : null) || names[k];
          break;
        }
      }
    }
    flash(target || art);
    return true;
  }

  function revealTree(e){
    var tree = document.getElementById('tree');
    if (!tree) return false;
    var labels = tree.querySelectorAll('label.tree-task');
    var target = null;
    for (var i = 0; i < labels.length; i++) {
      var b = labels[i].querySelector('b');
      if (b && b.textContent.trim() === e.name) { target = labels[i]; break; }
    }
    if (!target) return false;
    scrollToEl(target, 'center');
    flash(target);
    return true;
  }

  function selectResult(i){
    var r = results[i];
    if (!r) return;
    var e = r.e;
    closeDrop();
    if (e.kind === 'tree') {
      // DOM дороги/дерева уже готов; rAF — подстраховка на случай отложенного рендера
      if (!revealTree(e)) afterPaint(function(){ revealTree(e); });
      return;
    }
    if (!e.stageId) return;
    try { app.openStage(e.stageId); } catch (err) {}
    // openStage() синхронный и уже перерисовал #road — ищем элемент сразу,
    // а если его вдруг нет, повторяем после кадра.
    if (!revealStage(e)) afterPaint(function(){ revealStage(e); });
  }

  /* ---------------- search events ---------------- */
  input.addEventListener('input', scheduleSearch);

  input.addEventListener('focus', function(){
    updateClear();
    if (input.value.trim()) {
      if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; }
      doSearch();
    }
  });

  input.addEventListener('keydown', function(e){
    if (e.isComposing || e.keyCode === 229) return;
    var key = e.key;
    if (key === 'ArrowDown') {
      if (!dropVisible) {
        if (input.value.trim()) {
          if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; }
          doSearch();
        }
      } else if (results.length) {
        setActive(active + 1, true);
      }
      e.preventDefault();
    } else if (key === 'ArrowUp') {
      if (dropVisible && results.length) {
        setActive(active - 1, true);
        e.preventDefault();
      }
    } else if (key === 'Enter') {
      if (dropVisible && results.length) {
        e.preventDefault();
        selectResult(active >= 0 ? active : 0);
      }
    } else if (key === 'Escape' || key === 'Esc') {
      if (dropVisible) {
        e.preventDefault();
        e.stopPropagation();
        closeDrop();
      } else if (input.value) {
        e.preventDefault();
        e.stopPropagation();
        clearSearch();
      } else {
        input.blur();
      }
    }
  });

  clearBtn.addEventListener('click', function(){
    clearSearch();
    input.focus();
  });

  drop.addEventListener('mousedown', function(e){
    // не забирать фокус у поля, чтобы можно было продолжать печатать
    if (e.target && e.target.closest && e.target.closest('.cs-res')) e.preventDefault();
  });
  drop.addEventListener('click', function(e){
    var btn = e.target && e.target.closest ? e.target.closest('.cs-res') : null;
    if (!btn) return;
    var i = +btn.getAttribute('data-i');
    selectResult(i);
  });
  drop.addEventListener('mouseover', function(e){
    var btn = e.target && e.target.closest ? e.target.closest('.cs-res') : null;
    if (!btn || !drop.contains(btn)) return;
    var i = +btn.getAttribute('data-i');
    if (i !== active) setActive(i, false);
  });

  // клик вне панели/дропдауна — закрыть
  document.addEventListener('mousedown', function(e){
    if (!dropVisible) return;
    var t = e.target;
    if (panel.contains(t) || drop.contains(t)) return;
    closeDrop();
  }, true);

  window.addEventListener('resize', positionDrop);
  window.addEventListener('scroll', function(){ if (dropVisible) positionDrop(); }, true);

  /* ---------------- global hotkeys ---------------- */
  function isEditable(el){
    if (!el) return false;
    if (el.isContentEditable) return true;
    var tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }
  document.addEventListener('keydown', function(e){
    if (e.defaultPrevented || e.isComposing) return;
    var key = e.key || '';
    var target = e.target;
    var editable = isEditable(target) || isEditable(document.activeElement);
    if (key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !editable) {
      e.preventDefault();
      focusSearch();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (key === 'k' || key === 'K') && !editable) {
      e.preventDefault();
      focusSearch();
    }
  });

  /* ---------------- copy on click ---------------- */
  function isCopyTarget(el){
    if (!el || !el.closest) return false;
    if (el.closest('#slot-top')) return el.classList.contains('skill-name');
    return !!(el.closest('#now') || el.closest('#road'));
  }

  function fallbackCopy(text){
    var ta = null;
    try {
      ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.setAttribute('aria-hidden', 'true');
      ta.setAttribute('tabindex', '-1');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;font-size:12pt;';
      document.body.appendChild(ta);
      try { ta.focus({ preventScroll: true }); } catch (e0) { try { ta.focus(); } catch (e1) {} }
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e2) {}
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e3) { ok = false; }
      return ok;
    } catch (e) {
      return false;
    } finally {
      try { if (ta && ta.parentNode) ta.parentNode.removeChild(ta); } catch (e4) {}
    }
  }

  function copyText(text){
    var used = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        used = true;
        var p = navigator.clipboard.writeText(text);
        if (p && typeof p.then === 'function') {
          p.then(null, function(){ fallbackCopy(text); });
        } else if (!p) {
          used = false;
        }
      }
    } catch (e) {
      used = false;
    }
    if (!used) fallbackCopy(text);
  }

  var toastEl = null, toastTimer = 0;
  function ensureToast(){
    if (toastEl && toastEl.parentNode) return toastEl;
    toastEl = document.createElement('div');
    toastEl.className = 'cs-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    var lab = document.createElement('span');
    lab.textContent = 'Скопировано: ';
    var name = document.createElement('b');
    toastEl.appendChild(lab);
    toastEl.appendChild(name);
    layer.appendChild(toastEl);
    return toastEl;
  }
  function showToast(text){
    var t = ensureToast();
    var name = t.querySelector('b');
    if (name) name.textContent = text;
    t.classList.remove('on');
    void t.offsetWidth;
    t.classList.add('on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){
      toastTimer = 0;
      t.classList.remove('on');
    }, 1400);
  }

  document.addEventListener('click', function(e){
    if (e.defaultPrevented) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest('.skill-name, .tag');
    if (!el || !isCopyTarget(el)) return;
    var sel = '';
    try { sel = window.getSelection ? String(window.getSelection()) : ''; } catch (err) {}
    if (sel && sel.trim()) return; // пользователь выделяет текст — не мешаем
    var text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    copyText(text);
    showToast(text);
  });

  /* ---------------- title-подсказки для копируемых ---------------- */
  function markCopyable(root){
    if (!root) return;
    var nodes = root.querySelectorAll('.skill-name, .tag');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.getAttribute('title') !== COPY_TITLE) n.setAttribute('title', COPY_TITLE);
    }
  }
  function markAll(){
    markCopyable(document.getElementById('now'));
    markCopyable(document.getElementById('road'));
    var top = document.getElementById('slot-top');
    if (top) {
      var names = top.querySelectorAll('.skill-name');
      for (var i = 0; i < names.length; i++) {
        if (names[i].getAttribute('title') !== COPY_TITLE) names[i].setAttribute('title', COPY_TITLE);
      }
    }
  }

  document.addEventListener('mouseover', function(e){
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest('.skill-name, .tag');
    if (!el || !isCopyTarget(el)) return;
    if (el.getAttribute('title') !== COPY_TITLE) el.setAttribute('title', COPY_TITLE);
  });

  app.on('render', function(){
    var wasOpen = dropVisible;
    if (ensureIndex()) {
      // активный билд сменился — старые результаты больше не валидны
      if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; }
      results = []; active = -1;
      if (wasOpen && input.value.trim()) doSearch();
      else closeDrop();
    }
    afterPaint(function(){
      markAll();
      if (dropVisible) positionDrop();
    });
  });

  markAll();
  setTimeout(markAll, 0);
})();
