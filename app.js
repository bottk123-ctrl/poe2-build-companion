(function(){
  'use strict';

  /* ---------- storage keys & endpoints ---------- */
  var KEY = 'poe2-duelist-companion-v1';          /* активный прогресс (включая buildId) */
  var CUSTOM_KEY = 'poe2-custom-builds-v1';       /* подключённые пользователем билды */
  var PROGRESS_KEY = 'poe2-build-progress-v1';    /* прогресс неактивных билдов */
  var SYNC = location.protocol === 'http:' || location.protocol === 'https:';
  var API_STATE = '/api/state';
  var API_CUSTOM = '/api/custom-builds';
  var SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/i;

  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function(v){ return Math.min(100, Math.max(1, v)); };
  var isObj = function(o){ return !!o && typeof o === 'object' && !Array.isArray(o); };
  var clone = function(o){ return JSON.parse(JSON.stringify(o)); };

  /* ---------- escaping (XSS) ---------- */
  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  /* Полное экранирование: для атрибутов (data-*, href) и любого текста без разметки. */
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch){ return ESC_MAP[ch]; });
  }
  /* Текст билда для innerHTML: экранируем всё, затем возвращаем только простые теги
     без атрибутов (<b>, <i>, <em>, <strong>, <br>) — они исторически встречаются в заметках.
     Любой другой тег/атрибут остаётся текстом. */
  function sanitize(s){
    var out = esc(s);
    out = out.replace(/&lt;(\/?)(b|i|em|strong)&gt;/gi, '<$1$2>');
    out = out.replace(/&lt;br\s*\/?&gt;/gi, '<br>');
    return out;
  }
  /* URL для href: только http/https, кавычки и прочее экранируются. */
  function safeUrl(url){
    var u = String(url == null ? '' : url).trim();
    return /^https?:\/\//i.test(u) ? esc(u) : '';
  }
  /* Значение для селектора в кавычках: input[data-task="..."] */
  function cssAttr(s){
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  /* Мягкая нормализация новых полей этапа: пустые и битые элементы пропускаем. */
  function normPairs(list, keyField, textField){
    var out = [];
    if (!Array.isArray(list)) return out;
    list.forEach(function(item){
      if (!isObj(item)) return;
      var a = typeof item[keyField] === 'string' ? item[keyField].trim() : '';
      var b = typeof item[textField] === 'string' ? item[textField].trim() : '';
      if (!a || !b) return;
      var o = {};
      o[keyField] = a;
      o[textField] = b;
      out.push(o);
    });
    return out;
  }
  function normStrings(list){
    var out = [];
    if (!Array.isArray(list)) return out;
    list.forEach(function(x){
      if (typeof x !== 'string') return;
      var s = x.trim();
      if (s) out.push(s);
    });
    return out;
  }
  /* Фарм в эндгейме: [{title, tag, text, needs}], title и text обязательны. */
  function normFarming(list){
    var out = [];
    if (!Array.isArray(list)) return out;
    list.forEach(function(item){
      if (!isObj(item)) return;
      var title = typeof item.title === 'string' ? item.title.trim() : '';
      var text = typeof item.text === 'string' ? item.text.trim() : '';
      if (!title || !text) return;
      out.push({
        title: title,
        tag: typeof item.tag === 'string' ? item.tag.trim() : '',
        text: text,
        needs: typeof item.needs === 'string' ? item.needs.trim() : ''
      });
    });
    if (out.length > 12) out = out.slice(0, 12);
    return out;
  }

  /* ---------- events ---------- */
  var listeners = {};
  function on(evt, fn){ (listeners[evt] = listeners[evt] || []).push(fn); }
  function off(evt, fn){ var a = listeners[evt]; if (!a) return; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
  function emit(evt, payload){
    (listeners[evt] || []).slice().forEach(function(fn){
      try { fn(payload); } catch (e) { if (window.console) console.error(e); }
    });
  }

  /* ---------- builds: validation / normalization ---------- */
  function slugify(text){
    var map = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
    var s = String(text || '').toLowerCase().split('').map(function(ch){ return map[ch] != null ? map[ch] : ch; }).join('');
    s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
    return s;
  }

  /* Возвращает {ok:true, build} или {ok:false, error:"понятный текст"} */
  function normalizeBuild(raw){
    if (!isObj(raw)) return { ok: false, error: 'это не объект билда' };
    var title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (!title) return { ok: false, error: 'нет названия билда (title)' };
    if (!Array.isArray(raw.STAGES) || !raw.STAGES.length) return { ok: false, error: 'нет этапов (STAGES) — нужен хотя бы один этап с задачами' };

    var usedIds = {};
    function uniqId(id, fallback){
      var base = (typeof id === 'string' && id.trim()) ? id.trim() : fallback;
      var out = base, n = 2;
      while (usedIds[out]) { out = base + '-' + n; n++; }
      usedIds[out] = true;
      return out;
    }

    var stages = [];
    for (var i = 0; i < raw.STAGES.length; i++) {
      var s = raw.STAGES[i];
      if (!isObj(s)) return { ok: false, error: 'этап №' + (i + 1) + ' — не объект' };
      var from = Math.round(+s.from), to = Math.round(+s.to);
      if (!isFinite(from) || !isFinite(to)) return { ok: false, error: 'этап «' + (s.title || i + 1) + '»: from/to должны быть числами' };
      from = clamp(from); to = clamp(to);
      if (to < from) { var tmp = from; from = to; to = tmp; }
      var tasks = [];
      var rawTasks = Array.isArray(s.tasks) ? s.tasks : [];
      if (!rawTasks.length) return { ok: false, error: 'этап «' + (s.title || i + 1) + '»: нет задач (tasks)' };
      for (var j = 0; j < rawTasks.length; j++) {
        var t = rawTasks[j];
        if (!isObj(t)) return { ok: false, error: 'этап «' + (s.title || i + 1) + '», задача №' + (j + 1) + ' — не объект' };
        var text = typeof t.text === 'string' ? t.text.trim() : '';
        if (!text) return { ok: false, error: 'этап «' + (s.title || i + 1) + '», задача №' + (j + 1) + ': пустой текст' };
        tasks.push({ id: uniqId(t.id, 'task-' + (i + 1) + '-' + (j + 1)), text: text });
      }
      var skills = [];
      if (Array.isArray(s.skills)) {
        s.skills.forEach(function(sk){
          if (!isObj(sk) || typeof sk.name !== 'string' || !sk.name.trim()) return;
          var skWhen = typeof sk.when === 'string' ? sk.when.trim() : '';
          var skPrio = typeof sk.priority === 'string' ? sk.priority.trim() : '';
          var skPrioLow = skPrio.toLowerCase();
          if (skPrioLow === 'обязательно') skPrio = 'обязательно';
          else if (skPrioLow === 'по желанию') skPrio = 'по желанию';
          var skHow = typeof sk.how === 'string' ? sk.how.trim() : '';
          skills.push({
            name: sk.name.trim(),
            ru: typeof sk.ru === 'string' ? sk.ru : '',
            role: typeof sk.role === 'string' ? sk.role : '',
            when: skWhen,
            priority: skPrio,
            how: skHow,
            sup: Array.isArray(sk.sup) ? sk.sup.filter(function(x){ return typeof x === 'string'; }) : []
          });
        });
      }
      stages.push({
        id: uniqId(s.id, 'stage-' + (i + 1)),
        from: from, to: to,
        act: typeof s.act === 'string' ? s.act : '',
        title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : 'Этап ' + (i + 1),
        lead: typeof s.lead === 'string' ? s.lead : '',
        skills: skills,
        weapon: typeof s.weapon === 'string' ? s.weapon : '',
        notes: Array.isArray(s.notes) ? s.notes.filter(function(x){ return typeof x === 'string'; }) : [],
        GEAR: normPairs(s.GEAR, 'slot', 'text'),
        STATS: normPairs(s.STATS, 'when', 'text'),
        SHOP: normPairs(s.SHOP, 'item', 'text'),
        ENCOUNTERS: normPairs(s.ENCOUNTERS, 'name', 'text'),
        MISTAKES: normStrings(s.MISTAKES),
        tasks: tasks
      });
    }
    stages.sort(function(a, b){ return a.from - b.from; });

    var tree = [];
    if (Array.isArray(raw.TREE)) {
      raw.TREE.forEach(function(n, i){
        if (!isObj(n) || typeof n.name !== 'string' || !n.name.trim()) return;
        var level = '';
        if (typeof n.level === 'number' && isFinite(n.level) && n.level > 0) level = Math.round(n.level);
        else if (typeof n.level === 'string' && n.level.trim()) level = n.level.trim().slice(0, 24);
        var points = '';
        if (typeof n.points === 'number' && isFinite(n.points) && n.points >= 0) points = Math.round(n.points);
        else if (typeof n.points === 'string' && /^\s*\d+\s*$/.test(n.points)) points = Math.round(+n.points);
        tree.push({
          id: uniqId(n.id, 'tree-' + (i + 1)),
          name: n.name.trim(),
          when: typeof n.when === 'string' ? n.when : '',
          level: level,
          points: points,
          note: typeof n.note === 'string' ? n.note.trim().slice(0, 300) : ''
        });
      });
    }
    var treeAvoid = [];
    if (Array.isArray(raw.TREE_AVOID)) {
      raw.TREE_AVOID.forEach(function(x){
        if (typeof x !== 'string') return;
        var s = x.trim();
        if (s) treeAvoid.push(s.slice(0, 300));
      });
      if (treeAvoid.length > 30) treeAvoid = treeAvoid.slice(0, 30);
    }
    var treePlan = [];
    if (Array.isArray(raw.TREE_PLAN)) {
      raw.TREE_PLAN.forEach(function(step){
        if (!isObj(step)) return;
        var title = typeof step.title === 'string' ? step.title.trim() : '';
        var text = typeof step.text === 'string' ? step.text.trim() : '';
        if (!title && !text) return;
        treePlan.push({ when: typeof step.when === 'string' ? step.when.trim() : '', title: title, text: text });
      });
    }
    var links = [];
    if (Array.isArray(raw.LINKS)) {
      raw.LINKS.forEach(function(l){
        if (!isObj(l)) return;
        var url = typeof l.url === 'string' ? l.url.trim() : '';
        if (!/^https?:\/\//i.test(url)) return;
        links.push({ title: typeof l.title === 'string' && l.title.trim() ? l.title.trim() : url, url: url });
      });
    }
    var prep = [];
    if (Array.isArray(raw.PREP)) {
      raw.PREP.forEach(function(p, i){
        if (!isObj(p) || typeof p.label !== 'string' || !p.label.trim()) return;
        prep.push({ id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : 'prep-' + (i + 1), label: p.label.trim() });
      });
    }
    var rotations = {};
    if (isObj(raw.ROTATIONS)) {
      Object.keys(raw.ROTATIONS).forEach(function(k){
        var r = raw.ROTATIONS[k];
        if (!isObj(r)) return;
        rotations[k] = {
          packs: typeof r.packs === 'string' ? r.packs : '',
          boss: typeof r.boss === 'string' ? r.boss : '',
          dont: Array.isArray(r.dont) ? r.dont.filter(function(x){ return typeof x === 'string'; }) : []
        };
      });
    }
    var milestones = [];
    if (Array.isArray(raw.MILESTONES)) {
      raw.MILESTONES.forEach(function(m, i){
        if (!isObj(m)) return;
        var th = Math.round(+m.threshold);
        if (!isFinite(th) || th < 1 || th > 100) return;
        milestones.push({
          key: typeof m.key === 'string' && m.key ? m.key : 'ms-' + (i + 1),
          threshold: th,
          title: typeof m.title === 'string' && m.title ? m.title : 'до ' + th + ' ур.',
          aria: typeof m.aria === 'string' && m.aria ? m.aria : 'Прогресс до ' + th + ' уровня',
          ready: typeof m.ready === 'string' ? m.ready : ''
        });
      });
      milestones.sort(function(a, b){ return a.threshold - b.threshold; });
    }
    var farming = normFarming(raw.FARMING);

    var id = typeof raw.id === 'string' && SLUG_RE.test(raw.id.trim()) ? raw.id.trim().toLowerCase() : '';
    if (!id) id = slugify(title) || ('build-' + Date.now().toString(36));

    return {
      ok: true,
      build: {
        id: id,
        title: title,
        short: typeof raw.short === 'string' && raw.short.trim() ? raw.short.trim() : title,
        subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
        character: typeof raw.character === 'string' ? raw.character : '',
        STAGES: stages, TREE: tree, TREE_PLAN: treePlan, TREE_AVOID: treeAvoid, LINKS: links, PREP: prep, ROTATIONS: rotations, MILESTONES: milestones, FARMING: farming
      }
    };
  }

  /* ---------- build registry ---------- */
  var BUILTINS = [];
  (window.BUILTIN_BUILDS || []).forEach(function(raw){
    var r = normalizeBuild(raw);
    if (r.ok) BUILTINS.push(r.build);
  });
  if (!BUILTINS.length) BUILTINS.push(normalizeBuild({ id: 'empty', title: 'Пустой билд', STAGES: [{ from: 1, to: 100, title: 'Этап', tasks: [{ id: 't1', text: 'Добавь свой билд' }] }] }).build);

  var customBuilds = loadCustom();
  function loadCustom(){
    try {
      var arr = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]');
      if (Array.isArray(arr)) {
        var out = [];
        arr.forEach(function(raw){ var r = normalizeBuild(raw); if (r.ok) out.push(r.build); });
        return out;
      }
    } catch (e) {}
    return [];
  }
  function persistCustom(){ try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(customBuilds)); } catch (e) {} }
  function allBuilds(){ return BUILTINS.concat(customBuilds); }
  function findBuild(id){
    if (!id) return null;
    var a = allBuilds();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  function isBuiltin(id){
    for (var i = 0; i < BUILTINS.length; i++) if (BUILTINS[i].id === id) return true;
    return false;
  }

  /* ---------- active build ---------- */
  var active = null;
  var STAGES = [], TREE = [], TREE_PLAN = [], TREE_AVOID = [], LINKS = [], PREP = [], MILESTONES = [], ROTATIONS = {}, FARMING = [];
  function applyActive(build){
    active = build;
    var d = build;
    STAGES = d.STAGES || []; TREE = d.TREE || []; TREE_PLAN = d.TREE_PLAN || []; TREE_AVOID = d.TREE_AVOID || []; LINKS = d.LINKS || [];
    PREP = d.PREP || [];
    MILESTONES = d.MILESTONES || []; ROTATIONS = d.ROTATIONS || {}; FARMING = d.FARMING || [];
    window.BUILD_DATA = {
      STAGES: STAGES, TREE: TREE, TREE_PLAN: TREE_PLAN, TREE_AVOID: TREE_AVOID, LINKS: LINKS, PREP: PREP, MILESTONES: MILESTONES, ROTATIONS: ROTATIONS, FARMING: FARMING,
      id: d.id, title: d.title, short: d.short, subtitle: d.subtitle, character: d.character
    };
    window.BUILD_ROTATIONS = ROTATIONS;
    document.title = (d.short || d.title || 'Билд') + ' — журнал прокачки · PoE 2';
    var h1 = document.getElementById('brand-title'); if (h1) h1.textContent = d.short || d.title || '';
    var sub = document.getElementById('brand-sub'); if (sub) sub.textContent = d.subtitle || '';
  }

  /* ---------- state ---------- */
  var state = { buildId: '', level: 1, done: {}, notes: '' };
  var open = new Set();
  var lastLocalChange = 0;
  var postTimer = null;
  var progressMap = loadProgressMap();

  function loadProgressMap(){
    try { var m = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}'); if (isObj(m)) return m; } catch (e) {}
    return {};
  }
  function persistProgress(){ try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressMap)); } catch (e) {} }

  function normalize(s){
    if (!s || typeof s !== 'object') return null;
    var level = Math.round(+s.level); if (!isFinite(level)) level = 1;
    var done = {};
    if (s.done && typeof s.done === 'object') {
      Object.keys(s.done).forEach(function(k){ if (s.done[k]) done[k] = true; });
    }
    var buildId = (typeof s.buildId === 'string' && SLUG_RE.test(s.buildId)) ? s.buildId : '';
    return { buildId: buildId, level: clamp(level), done: done, notes: typeof s.notes === 'string' ? s.notes : '' };
  }
  function load(){
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var st = normalize(JSON.parse(raw)); if (st) return st; }
    } catch (e) {}
    return { buildId: '', level: 1, done: {}, notes: '' };
  }
  function snapshotState(){ return { level: state.level, done: Object.assign({}, state.done), notes: state.notes }; }

  function save(){
    lastLocalChange = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    if (SYNC) {
      clearTimeout(postTimer);
      postTimer = setTimeout(function(){
        fetch(API_STATE, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state)
        }).catch(function(){});
      }, 80);
    }
  }

  var pendingWanted = null; /* если из сервера пришёл buildId, которого ещё нет локально */

  function adopt(nextState){
    if (!nextState.buildId) nextState.buildId = state.buildId;
    if (JSON.stringify(nextState) === JSON.stringify(state)) return false;
    if (nextState.buildId !== state.buildId) {
      var b = findBuild(nextState.buildId);
      if (!b) { fetchCustomBuilds(function(){ pollSync(true); }); return false; }
      progressMap[state.buildId] = snapshotState();
      persistProgress();
      open.clear();
      applyActive(b);
      state = nextState;
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
      renderAll();
      emit('build', b);
      return true;
    }
    state = nextState;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    renderAll();
    return true;
  }
  function pollSync(force){
    if (!SYNC) return;
    if (!force && Date.now() - lastLocalChange < 1500) return;
    fetch(API_STATE, { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
      if (!force && Date.now() - lastLocalChange < 1500) return;
      var st = normalize(j);
      if (st) adopt(st);
    }).catch(function(){});
  }

  /* ---------- custom builds on server (sync mode) ---------- */
  function fetchCustomBuilds(cb){
    if (!SYNC) { if (cb) cb(false); return; }
    fetch(API_CUSTOM, { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(list){
      var changed = false;
      if (Array.isArray(list)) {
        list.forEach(function(raw){
          var r = normalizeBuild(raw);
          if (!r.ok) return;
          if (findBuild(r.build.id)) return;
          customBuilds.push(r.build);
          changed = true;
        });
        if (changed) persistCustom();
      }
      if (pendingWanted && findBuild(pendingWanted.id)) {
        var b = findBuild(pendingWanted.id);
        state = normalize({ buildId: b.id, level: pendingWanted.snap.level, done: pendingWanted.snap.done, notes: pendingWanted.snap.notes });
        pendingWanted = null;
        open.clear();
        applyActive(b);
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
        renderAll();
        emit('build', b);
        changed = true;
      }
      if (cb) cb(changed);
    }).catch(function(){ if (cb) cb(false); });
  }
  function postCustom(b){
    if (!SYNC) return;
    fetch(API_CUSTOM, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).catch(function(){});
  }
  function deleteCustomRemote(id){
    if (!SYNC) return;
    fetch(API_CUSTOM + '?id=' + encodeURIComponent(id), { method: 'DELETE' }).catch(function(){});
  }

  /* ---------- build public operations ---------- */
  function uniqueBuildId(base){
    var id = base, n = 2;
    while (findBuild(id)) { id = base + '-' + n; n++; }
    return id;
  }
  function addBuild(raw){
    var r = normalizeBuild(raw);
    if (!r.ok) return r;
    var b = r.build;
    if (findBuild(b.id)) b.id = uniqueBuildId(b.id);
    customBuilds.push(b);
    persistCustom();
    postCustom(b);
    return { ok: true, build: b };
  }
  function removeBuild(id){
    if (!id || isBuiltin(id)) return false;
    var idx = -1;
    for (var i = 0; i < customBuilds.length; i++) if (customBuilds[i].id === id) idx = i;
    if (idx < 0) return false;
    customBuilds.splice(idx, 1);
    persistCustom();
    delete progressMap[id];
    persistProgress();
    deleteCustomRemote(id);
    if (state.buildId === id) {
      var b = BUILTINS[0];
      state = { buildId: b.id, level: 1, done: {}, notes: '' };
      open.clear();
      applyActive(b);
      save();
      renderAll();
      emit('build', b);
    }
    return true;
  }
  function switchBuild(id){
    var b = findBuild(id);
    if (!b) return false;
    if (b.id === state.buildId) return true;
    progressMap[state.buildId] = snapshotState();
    persistProgress();
    var snap = progressMap[b.id];
    if (!isObj(snap)) snap = { level: 1, done: {}, notes: '' };
    state = normalize({ buildId: b.id, level: snap.level, done: snap.done, notes: snap.notes });
    open.clear();
    applyActive(b);
    save();
    renderAll();
    emit('build', b);
    return true;
  }
  function exportBuild(id){
    var b = findBuild(id || state.buildId);
    if (!b) return null;
    return {
      format: 'poe2-build-tracker', version: 1,
      id: b.id, title: b.title, short: b.short, subtitle: b.subtitle, character: b.character,
      STAGES: b.STAGES, TREE: b.TREE, TREE_PLAN: b.TREE_PLAN || [], TREE_AVOID: b.TREE_AVOID || [], LINKS: b.LINKS || [],
      PREP: b.PREP, ROTATIONS: b.ROTATIONS, MILESTONES: b.MILESTONES, FARMING: b.FARMING || []
    };
  }

  /* ---------- stage helpers ---------- */
  function stageOf(lvl){
    for (var i = 0; i < STAGES.length; i++) { var s = STAGES[i]; if (lvl >= s.from && lvl <= s.to) return s; }
    var last = STAGES[0];
    for (var j = 0; j < STAGES.length; j++) if (STAGES[j].from <= lvl) last = STAGES[j];
    return last || STAGES[STAGES.length - 1];
  }
  function idxOf(st){ return STAGES.indexOf(st); }
  function cur(){ return stageOf(state.level); }

  function nextTask(){
    var st = cur();
    var ci = idxOf(st);
    for (var i = ci; i < STAGES.length; i++) {
      var s = STAGES[i];
      for (var j = 0; j < s.tasks.length; j++) {
        if (!state.done[s.tasks[j].id]) return { stageId: s.id, stage: s, task: s.tasks[j] };
      }
    }
    return null;
  }

  /* ---------- render helpers ---------- */
  function taskHtml(t, ctx, tag){
    var done = !!state.done[t.id];
    return '<label class="task' + (done ? ' done' : '') + '">' +
      '<input type="checkbox" data-task="' + esc(t.id) + '" data-ctx="' + esc(ctx) + '"' + (done ? ' checked' : '') + '>' +
      '<span class="box" aria-hidden="true"></span>' +
      '<span class="txt">' + sanitize(t.text) + (tag ? '<span class="task-tag">' + sanitize(tag) + '</span>' : '') + '</span>' +
      '</label>';
  }

  function skillHtml(s){
    var chips = '';
    if (s.when) chips += '<span class="sk-when">' + sanitize(s.when) + '</span>';
    if (s.priority) {
      var pl = String(s.priority).toLowerCase();
      var pcls = pl === 'обязательно' ? ' sk-prio--must' : (pl === 'по желанию' ? ' sk-prio--opt' : '');
      chips += '<span class="sk-prio' + pcls + '">' + sanitize(s.priority) + '</span>';
    }
    return '<li class="skill"><div class="skill-head"><span class="skill-name">' + sanitize(s.name) + '</span>' +
      (s.ru ? '<span class="skill-ru">' + sanitize(s.ru) + '</span>' : '') + chips + '</div>' +
      '<div class="skill-role">' + sanitize(s.role) + '</div>' +
      (s.how ? '<div class="skill-how"><span class="skill-how-k">Как:</span> ' + sanitize(s.how) + '</div>' : '') +
      (s.sup && s.sup.length ? '<div class="tags">' + s.sup.map(function(t){ return '<span class="tag">' + sanitize(t) + '</span>'; }).join('') + '</div>' : '') +
      '</li>';
  }

  function stageBody(st, ctx){
    var h = '';
    if (st.skills && st.skills.length) h += '<h3 class="kicker">Навыки</h3><ul class="skills">' + st.skills.map(skillHtml).join('') + '</ul>';
    if (st.weapon) h += '<h3 class="kicker">Оружие</h3><p class="weapon-line">' + sanitize(st.weapon) + '</p>';
    if (st.notes && st.notes.length) h += '<h3 class="kicker">Подсказки</h3><ul class="note-list">' + st.notes.map(function(n){ return '<li>' + sanitize(n) + '</li>'; }).join('') + '</ul>';
    if (st.GEAR && st.GEAR.length) {
      h += '<h3 class="kicker">Экипировка</h3><ul class="det-list det-gear">' +
        st.GEAR.map(function(g){
          return '<li class="det-row"><span class="det-key">' + sanitize(g.slot) + '</span><span class="det-text">' + sanitize(g.text) + '</span></li>';
        }).join('') + '</ul>';
    }
    if (st.STATS && st.STATS.length) {
      h += '<h3 class="kicker">Цели по статам</h3><ul class="det-list det-stats">' +
        st.STATS.map(function(x){
          return '<li class="det-row"><span class="det-when">' + sanitize(x.when) + '</span><span class="det-text">' + sanitize(x.text) + '</span></li>';
        }).join('') + '</ul>';
    }
    if (st.SHOP && st.SHOP.length) {
      h += '<h3 class="kicker">Что купить</h3><ul class="det-list det-shop">' +
        st.SHOP.map(function(x){
          return '<li class="det-item"><b class="det-name">' + sanitize(x.item) + '</b><span class="det-text">' + sanitize(x.text) + '</span></li>';
        }).join('') + '</ul>';
    }
    if (st.ENCOUNTERS && st.ENCOUNTERS.length) {
      h += '<h3 class="kicker">Боссы и опасности</h3><ul class="det-list det-encounters">' +
        st.ENCOUNTERS.map(function(x){
          return '<li class="det-item"><b class="det-name">' + sanitize(x.name) + '</b><span class="det-text">' + sanitize(x.text) + '</span></li>';
        }).join('') + '</ul>';
    }
    if (st.MISTAKES && st.MISTAKES.length) {
      h += '<h3 class="kicker">Частые ошибки</h3><ul class="det-mistakes">' +
        st.MISTAKES.map(function(x){ return '<li>' + sanitize(x) + '</li>'; }).join('') + '</ul>';
    }
    var done = st.tasks.filter(function(t){ return !!state.done[t.id]; }).length;
    h += '<h3 class="kicker">Сделать <span class="cnt">' + done + ' / ' + st.tasks.length + '</span></h3>' +
      '<div class="tasks">' + st.tasks.map(function(t){ return taskHtml(t, ctx); }).join('') + '</div>';
    return h;
  }

  function renderHero(){
    var st = cur();
    $('#lvl-num').textContent = state.level;
    $('#lvl-stage').textContent = (st.act ? st.act + ' · ' : '') + st.title;
    var r = $('#lvl');
    if (+r.value !== state.level) r.value = state.level;
    r.style.setProperty('--p', ((state.level - 1) / 99).toFixed(4));
    $$('.flag').forEach(function(f){ f.classList.toggle('passed', state.level >= +f.getAttribute('data-lvl')); });
    $$('.jump').forEach(function(b){ b.classList.toggle('on', +b.getAttribute('data-jump') === state.level); });
  }

  function renderNow(){
    var st = cur(), ci = idxOf(st);
    var h = '<div class="sec-head"><h2>Сейчас · ' + sanitize(st.title) + '</h2><span class="meta">' + (st.act ? sanitize(st.act) + ' · ' : '') + st.from + '–' + st.to + ' ур.</span></div>';
    h += '<p class="lead">' + sanitize(st.lead || '') + '</p>';
    h += stageBody(st, 'now');

    var debts = [];
    for (var i = 0; i < ci; i++) {
      var s = STAGES[i];
      s.tasks.forEach(function(t){
        if (!state.done[t.id]) debts.push({ t: t, tag: s.from + '–' + s.to + ' ур.' });
      });
    }
    if (debts.length) {
      h += '<div class="debts"><h3>Не отмечено раньше · ' + debts.length + '</h3><div class="tasks">' +
        debts.slice(0, 8).map(function(d){ return taskHtml(d.t, 'debt', d.tag); }).join('') +
        (debts.length > 8 ? '<p class="more">и ещё ' + (debts.length - 8) + ' — раскрой нужный этап в «Дороге» ниже</p>' : '') +
        '</div></div>';
    } else {
      h += '<p class="clean-debts">Долгов нет — всё с прошлых этапов отмечено.</p>';
    }
    $('#now').innerHTML = h;
  }

  function plural(n, one, few, many){
    n = Math.abs(n) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }
  function pointsLabel(n){ return n + ' ' + plural(n, 'очко', 'очка', 'очков'); }
  function levelChip(level){
    if (level === '' || level == null) return '';
    var s = String(level).trim();
    if (!s) return '';
    if (/^\d/.test(s)) return 'к ' + sanitize(s) + ' ур.';
    return sanitize(s);
  }

  function renderSide(){
    var treePanel = $('#tree'), swapPanel = $('#swap');
    var hasTree = TREE.length || TREE_PLAN.length || TREE_AVOID.length || LINKS.length;
    if (treePanel) treePanel.hidden = !hasTree;
    if (swapPanel) swapPanel.hidden = !PREP.length;

    if (hasTree) {
      var th = '<div class="sec-head"><h2>Дерево пассивок</h2><span class="meta">' + (TREE_PLAN.length ? 'маршрут по уровням' : 'ориентир') + '</span></div>';
      th += '<div class="tp-points"><p class="tp-points-main">Сейчас у тебя ≈<b>' + pointsLabel(Math.max(0, state.level - 1)) + '</b> пассивок <span class="tp-points-lvl">(' + state.level + ' ур.)</span></p>' +
        '<p class="tp-points-note">1 очко за уровень; квесты кампании дают ещё +2 за квест (до +24) — их можно тратить в основном дереве или в наборах оружия. Поэтому счётчик приблизительный.</p></div>';
      if (TREE_PLAN.length) {
        th += '<ol class="tree-plan">' + TREE_PLAN.map(function(p){
          return '<li>' + (p.when ? '<span class="tp-when">' + sanitize(p.when) + '</span>' : '') +
            (p.title ? '<b class="tp-title">' + sanitize(p.title) + '</b>' : '') +
            (p.text ? '<p class="tp-text">' + sanitize(p.text) + '</p>' : '') + '</li>';
        }).join('') + '</ol>';
      }
      if (TREE.length) {
        var nextId = '';
        for (var ti = 0; ti < TREE.length; ti++) { if (!state.done[TREE[ti].id]) { nextId = TREE[ti].id; break; } }
        th += '<h3 class="kicker">Ключевые узлы по порядку</h3><ol class="tree">';
        TREE.forEach(function(n){
          var done = !!state.done[n.id];
          var isNext = !done && n.id === nextId;
          var chip = levelChip(n.level);
          var meta = '';
          if (n.when) meta += '<span class="when">' + sanitize(n.when) + '</span>';
          if (n.note) meta += '<span class="tree-note">' + sanitize(n.note) + '</span>';
          if (n.points !== '' && n.points != null) meta += '<span class="tree-pts">≈' + pointsLabel(+n.points) + ' по маршруту</span>';
          th += '<li><label class="task tree-task' + (done ? ' done' : '') + (isNext ? ' next' : '') + '"' + (isNext ? ' data-next="1"' : '') + '>' +
            '<input type="checkbox" data-task="' + esc(n.id) + '" data-ctx="tree"' + (done ? ' checked' : '') + '>' +
            '<span class="box" aria-hidden="true"></span>' +
            '<span class="txt">' +
              '<span class="tree-line">' + (chip ? '<span class="tree-lvl">' + chip + '</span>' : '') + '<b>' + sanitize(n.name) + '</b>' +
                (isNext ? '<span class="tree-next">следующий</span>' : '') + '</span>' +
              meta +
            '</span>' +
            '</label></li>';
        });
        th += '</ol>';
      }
      if (TREE_AVOID.length) {
        th += '<div class="tree-avoid"><h3 class="kicker">Не бери</h3><ul class="tree-avoid-list">' +
          TREE_AVOID.map(function(a){ return '<li>' + sanitize(a) + '</li>'; }).join('') + '</ul></div>';
      }
      if (TREE.length || TREE_PLAN.length || TREE_AVOID.length) th += '<p class="side-note">Ориентиры по уровням и очкам — из гайдов (ronarray, ConquestCapped, pathofexile2guide, Ulfhednar) и дерева пассивок 1.0: очки «по маршруту» — минимальная ветка от старта Дуэлянта. Сброс пассивок стоит золота, ошибиться не страшно.</p>';
      if (LINKS.length) {
        th += '<div class="tree-links"><span class="tree-links-title">Полное дерево в планировщике</span>' +
          LINKS.map(function(l){
            var href = safeUrl(l.url);
            if (!href) return '';
            return '<a href="' + href + '" target="_blank" rel="noopener">' + sanitize(l.title) + '</a>';
          }).join('') + '</div>';
      }
      treePanel.innerHTML = th;
    } else if (treePanel) {
      treePanel.innerHTML = '';
    }

    if (PREP.length) {
      var donePrep = PREP.filter(function(p){ return !!state.done[p.id]; });
      var missing = PREP.filter(function(p){ return !state.done[p.id]; });
      var pct = Math.round(donePrep.length / PREP.length * 100);
      var ready = missing.length === 0;
      var status;
      if (ready) status = 'Всё готово по чек-листу.';
      else status = 'Подготовка: закрой, чего не хватает.';
      var sh = '<div class="sec-head"><h2>Подготовка</h2><span class="meta">' + donePrep.length + ' / ' + PREP.length + '</span></div>' +
        '<div class="meter' + (ready ? ' ok' : '') + '"><i style="width:' + pct + '%"></i></div>' +
        '<p class="swap-status">' + status + '</p>';
      if (missing.length) sh += '<ul class="missing">' + missing.map(function(m){ return '<li>' + sanitize(m.label) + '</li>'; }).join('') + '</ul>';
      swapPanel.innerHTML = sh;
    } else if (swapPanel) {
      swapPanel.innerHTML = '';
    }

    var all = STAGES.reduce(function(acc, s){ return acc.concat(s.tasks); }, []).concat(TREE);
    var total = all.length;
    var done = all.filter(function(t){ return !!state.done[t.id]; }).length;
    var p = total ? Math.round(done / total * 100) : 0;
    var ph = '<div class="sec-head"><h2>Пройдено</h2><span class="meta">' + done + ' из ' + total + ' пунктов</span></div>' +
      '<div class="pct-line"><span class="pct">' + p + '%</span></div>' +
      '<div class="meter' + (p === 100 ? ' ok' : '') + '"><i style="width:' + p + '%"></i></div>' +
      '<p class="swap-status">Весь путь: ' + total + ' галочек по этому билду.</p>' +
      '<button type="button" class="reset" id="reset">Начать заново</button>';
    $('#progress').innerHTML = ph;
  }

  function renderRoad(){
    var st = cur();
    var h = '<div class="sec-head"><h2>Вся дорога</h2><span class="meta">' + STAGES.length + ' этапов · нажми на этап, чтобы раскрыть</span></div>';
    STAGES.forEach(function(s){
      var isCur = st && s.id === st.id, isOpen = open.has(s.id);
      var done = s.tasks.filter(function(t){ return !!state.done[t.id]; }).length;
      h += '<article class="stage' + (isCur ? ' cur' : '') + (isOpen ? ' open' : '') + '" data-stage="' + esc(s.id) + '">' +
        '<button type="button" class="stage-head" data-toggle="' + esc(s.id) + '" aria-expanded="' + isOpen + '">' +
          '<span class="range">' + s.from + '–' + s.to + ' ур.</span>' +
          '<span class="stage-title"><b>' + sanitize(s.title) + '</b><small>' + sanitize(s.act || '') + (isCur ? (s.act ? ' · сейчас' : 'сейчас') : '') + '</small></span>' +
          '<span class="stage-count">' + done + ' / ' + s.tasks.length + '</span>' +
          '<span class="chev" aria-hidden="true"></span>' +
        '</button>' +
        '<div class="stage-body">' + stageBody(s, 'road') + '</div>' +
      '</article>';
    });
    $('#road').innerHTML = h;
  }

  /* ---------- mutations ---------- */
  function renderAll(){ renderHero(); renderNow(); renderSide(); renderRoad(); emit('render'); }

  function setLevel(v){
    v = clamp(+v || 1);
    if (v === state.level) return;
    state.level = v;
    save();
    renderAll();
  }
  function toggleTask(id){
    if (!id) return;
    if (state.done[id]) delete state.done[id]; else state.done[id] = true;
    save();
    renderAll();
  }
  function setState(next){
    var st = normalize(Object.assign({}, state, next || {}, { buildId: state.buildId }));
    if (!st) return false;
    state = st;
    save();
    renderAll();
    emit('change', state);
    return true;
  }
  function setNotes(text){
    text = String(text == null ? '' : text);
    if (text === state.notes) return;
    state.notes = text;
    save();
    emit('change', state);
  }
  function openStage(id){
    if (!STAGES.some(function(s){ return s.id === id; })) return;
    open.add(id);
    renderRoad();
    emit('render');
  }
  function closeAllStages(){
    if (!open.size) return;
    open.clear();
    renderRoad();
    emit('render');
  }

  /* ---------- DOM events ---------- */
  $('#lvl').addEventListener('input', function(e){ setLevel(+e.target.value); });

  document.addEventListener('click', function(e){
    var step = e.target.closest ? e.target.closest('[data-step]') : null;
    if (step) { setLevel(state.level + (+step.getAttribute('data-step'))); return; }
    var jump = e.target.closest ? e.target.closest('[data-jump]') : null;
    if (jump) { setLevel(+jump.getAttribute('data-jump')); return; }
    var tog = e.target.closest ? e.target.closest('[data-toggle]') : null;
    if (tog) {
      var id = tog.getAttribute('data-toggle');
      var art = tog.closest('.stage');
      var isOpen = open.has(id);
      if (isOpen) open.delete(id); else open.add(id);
      art.classList.toggle('open', !isOpen);
      tog.setAttribute('aria-expanded', String(!isOpen));
      return;
    }
    if (e.target.id === 'reset') {
      if (window.confirm('Начать заново? Уровень и все галочки этого билда сбросятся.')) {
        state = { buildId: state.buildId, level: 1, done: {}, notes: state.notes };
        open = new Set();
        save();
        renderAll();
      }
    }
  });

  document.addEventListener('change', function(e){
    var cb = e.target.closest ? e.target.closest('input[data-task]') : null;
    if (!cb) return;
    var id = cb.getAttribute('data-task');
    var ctx = cb.getAttribute('data-ctx');
    toggleTask(id);
    requestAnimationFrame(function(){
      var el = document.querySelector('input[data-task="' + cssAttr(id) + '"][data-ctx="' + cssAttr(ctx) + '"]') ||
               document.querySelector('input[data-task="' + cssAttr(id) + '"]');
      if (el) el.focus({ preventScroll: true });
    });
  });

  window.addEventListener('focus', pollSync);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) pollSync(); });

  /* ---------- public API ---------- */
  window.BuildApp = {
    version: 2,
    /* данные активного билда */
    getData: function(){ return { STAGES: STAGES, TREE: TREE, TREE_PLAN: TREE_PLAN, TREE_AVOID: TREE_AVOID, LINKS: LINKS, PREP: PREP, MILESTONES: MILESTONES, ROTATIONS: ROTATIONS, FARMING: FARMING, id: active.id, title: active.title, short: active.short, subtitle: active.subtitle, character: active.character }; },
    getRotations: function(){ return ROTATIONS; },
    /* состояние активного билда */
    getState: function(){ return { level: state.level, done: Object.assign({}, state.done), notes: state.notes }; },
    getLevel: function(){ return state.level; },
    currentStage: cur,
    nextTask: nextTask,
    isOpen: function(id){ return open.has(id); },
    isSync: function(){ return SYNC; },
    setLevel: setLevel,
    toggleTask: toggleTask,
    setState: setState,
    setNotes: setNotes,
    openStage: openStage,
    closeAllStages: closeAllStages,
    /* билды */
    getBuilds: function(){
      return allBuilds().map(function(b){ return { id: b.id, title: b.title, short: b.short, subtitle: b.subtitle, character: b.character, builtin: isBuiltin(b.id), active: b.id === state.buildId, stages: (b.STAGES || []).length, tasks: (b.STAGES || []).reduce(function(a, s){ return a + (s.tasks ? s.tasks.length : 0); }, 0) }; });
    },
    getActiveBuild: function(){ return active; },
    switchBuild: switchBuild,
    addBuild: addBuild,
    removeBuild: removeBuild,
    exportBuild: exportBuild,
    validateBuild: normalizeBuild,
    escapeHtml: esc,
    sanitizeHtml: sanitize,
    on: on,
    off: off
  };

  /* ---------- init ---------- */
  var stored = load();
  var wantedId = stored.buildId;
  var b0 = findBuild(wantedId);
  var snapBak = snapshotStateFrom(stored);
  if (!b0) {
    b0 = BUILTINS[0];
    if (wantedId) pendingWanted = { id: wantedId, snap: snapBak }; /* возможно, билд придёт с сервера */
  }
  state = { buildId: b0.id, level: stored.level, done: stored.done, notes: stored.notes };
  applyActive(b0);

  function snapshotStateFrom(s){ return { level: s.level, done: Object.assign({}, s.done), notes: s.notes }; }

  try {
    var m = /[?&]lv=(\d+)/.exec(location.search);
    if (m && !localStorage.getItem(KEY)) {
      state.level = clamp(+m[1]);
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }
  } catch (e) {}

  renderAll();
  if (SYNC) {
    fetchCustomBuilds(function(){ pollSync(true); });
    pollSync(true);
    setInterval(pollSync, 2500);
  }
})();
