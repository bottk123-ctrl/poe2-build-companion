/* features/troubleshooter.js — панель «Я застрял»: офлайн-диагност (3 вопроса → 1–3 действия).
 *
 * Монтируется в #slot-tools (appendChild) как .slot-panel. Стили встроены.
 * Опирается на BuildApp v2 (getLevel / currentStage / nextTask / getState / getData / toggleTask / on('render')).
 * Кнопки-переходы ищут панели по тексту <h2> в #slot-tools, #slot-footer, #slot-aside, #now, #ns-card, #tree, #road
 * (и #ch-card для «Шпаргалки»); если цели нет — кнопка не показывается (для «Моих статов» — переход к «Полезному»).
 */
(function () {
  'use strict';

  var PANEL_ID = 'ts-panel';
  var STYLE_ID = 'ts-style';
  if (typeof document === 'undefined' || document.getElementById(PANEL_ID)) return;

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.ts-panel .sec-head{margin-bottom:8px}',
    '.ts-details{border-top:1px solid var(--line)}',
    '.ts-summary{display:flex;align-items:center;gap:12px;padding:12px 2px 4px;cursor:pointer;list-style:none;outline:none;border-radius:2px}',
    '.ts-summary::-webkit-details-marker{display:none}',
    '.ts-summary::marker{content:""}',
    '.ts-sum-mark{flex:none;width:7px;height:7px;background:var(--line-2);transform:rotate(45deg);transition:background .15s ease,box-shadow .15s ease}',
    '.ts-details[open] .ts-sum-mark{background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.45)}',
    '.ts-sum-text{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;min-width:0}',
    '.ts-sum-title{font:400 16px/1.25 var(--f-display);color:var(--brass);letter-spacing:.01em;overflow-wrap:anywhere}',
    '.ts-summary:hover .ts-sum-title{color:#f0c987}',
    '.ts-sum-hint{font:400 12.5px/1.3 var(--f-body);color:var(--mute)}',
    '.ts-sum-chev{flex:none;margin-left:auto;width:8px;height:8px;margin-right:5px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg) translateY(-2px);transition:transform .18s ease,border-color .15s ease}',
    '.ts-details[open] .ts-sum-chev{transform:rotate(-135deg) translateY(-1px);border-color:var(--ember)}',
    '.ts-summary:hover .ts-sum-chev{border-color:var(--ember)}',
    '.ts-summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ts-body{padding:10px 0 2px}',
    '.ts-step,.ts-result{min-width:0}',
    '.ts-kicker{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:600 12px/1.3 var(--f-body);color:var(--brass);letter-spacing:.02em}',
    '.ts-kicker::before{content:"";flex:none;width:5px;height:5px;background:var(--ember);transform:rotate(45deg)}',
    '.ts-q{margin:0 0 12px;font:400 18px/1.3 var(--f-display);color:var(--ink);outline:none}',
    '.ts-q:focus,.ts-result-title:focus{outline:none}',
    '.ts-chips{display:flex;flex-wrap:wrap;gap:8px}',
    '.ts-chips--main{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}',
    '.ts-chip{display:inline-flex;align-items:center;gap:9px;min-width:0;padding:9px 13px;border:1px solid var(--line-2);border-radius:3px;background:#17110d;color:var(--ink-dim);font:500 13.5px/1.3 var(--f-body);text-align:left;cursor:pointer;transition:border-color .15s ease,color .15s ease,background .15s ease,transform .08s ease}',
    '.ts-chip:hover{border-color:var(--ember);color:var(--ink);background:#1d1511}',
    '.ts-chip:active{transform:translateY(1px)}',
    '.ts-chip:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ts-chip--lg{padding:12px 14px;min-height:50px;font-size:14.5px}',
    '.ts-chip--lg .ts-chip-text{font-weight:600;color:var(--ink);overflow-wrap:anywhere}',
    '.ts-chip--lg:hover .ts-chip-text{color:#ffd2b0}',
    '.ts-chip-mark{flex:none;width:6px;height:6px;background:var(--ember);transform:rotate(45deg);opacity:.8}',
    '.ts-chip--skip{border-style:dashed;color:var(--mute);background:transparent}',
    '.ts-chip--skip:hover{color:var(--ink-dim);border-color:var(--brass)}',
    '.ts-back{margin-top:12px;padding:4px 2px;border:0;background:none;color:var(--mute);font:500 12.5px/1.4 var(--f-body);cursor:pointer;border-radius:2px}',
    '.ts-back:hover{color:var(--ember)}',
    '.ts-back:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ts-result-title{margin:0 0 8px;font:400 21px/1.2 var(--f-display);color:var(--ink);outline:none}',
    '.ts-ctx{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}',
    '.ts-tag{display:inline-block;max-width:100%;padding:2px 7px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:500 11.5px/1.45 var(--f-body);overflow-wrap:anywhere}',
    '.ts-tag--branch{color:#ffd2b0;border-color:rgba(255,138,61,.5);background:rgba(255,138,61,.1)}',
    '.ts-actions{list-style:none;margin:0 0 14px;padding:0;counter-reset:ts-act;display:flex;flex-direction:column;gap:10px}',
    '.ts-act{position:relative;display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 12px;padding:10px 12px 10px 40px;border:1px solid var(--line);border-left:2px solid var(--ember-deep);border-radius:3px;background:#14100c}',
    '.ts-act::before{counter-increment:ts-act;content:counter(ts-act);position:absolute;left:11px;top:10px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;border:1px solid var(--line-2);border-radius:2px;background:#1b140f;color:var(--brass);font:600 11.5px/1 var(--f-body);font-variant-numeric:tabular-nums}',
    '.ts-act-body{flex:1 1 220px;min-width:0}',
    '.ts-act-line{margin:0;color:var(--ink-dim);font:400 14px/1.5 var(--f-body);overflow-wrap:anywhere}',
    '.ts-act-lead{color:var(--ink);font-weight:600}',
    '.ts-act-note{margin:5px 0 0;color:var(--mute);font:400 12.5px/1.45 var(--f-body);overflow-wrap:anywhere}',
    '.ts-act-toggle{flex:none;align-self:center;padding:7px 11px;border:1px solid var(--ember);border-radius:2px;background:var(--ember);color:#1a0f08;font:600 12.5px/1.1 var(--f-body);cursor:pointer;white-space:nowrap;transition:background .15s ease}',
    '.ts-act-toggle:hover{background:#ffa05c}',
    '.ts-act-toggle:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ts-nav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}',
    '.ts-btn{display:inline-flex;align-items:center;gap:6px;padding:9px 12px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;color:var(--ink-dim);font:500 13px/1.25 var(--f-body);text-align:left;cursor:pointer;transition:border-color .15s ease,color .15s ease,background .15s ease}',
    '.ts-btn::before{content:"→";color:var(--ember);font-size:12px;line-height:1}',
    '.ts-btn--mark::before{content:none}',
    '.ts-btn:hover{border-color:var(--ember);color:var(--ink);background:#1d1511}',
    '.ts-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ts-btn--primary{border-color:var(--ember);background:rgba(255,138,61,.12);color:#ffd2b0}',
    '.ts-btn--primary:hover{background:rgba(255,138,61,.2);color:#fff1e6}',
    '.ts-btn--mark.ts-btn--primary{background:var(--ember);border-color:var(--ember);color:#1a0f08}',
    '.ts-btn--mark.ts-btn--primary:hover{background:#ffa05c;color:#1a0f08}',
    '.ts-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding-top:10px;border-top:1px solid var(--line)}',
    '.ts-panel .ts-restart{margin:0;padding:7px 11px;border:1px solid var(--line-2);border-radius:2px;background:none;color:var(--ink-dim);font:500 12.5px/1 var(--f-body);cursor:pointer}',
    '.ts-panel .ts-restart:hover{color:#f0b3a5;border-color:#6b3a2c}',
    '.ts-panel .ts-restart:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '@media (max-width:900px){.ts-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:560px){',
    '  .ts-q{font-size:17px}',
    '  .ts-chips--main{grid-template-columns:1fr}',
    '  .ts-nav{flex-direction:column;align-items:stretch}',
    '  .ts-btn{width:100%}',
    '  .ts-act{padding:10px 10px 10px 38px}',
    '  .ts-act-toggle{width:100%;text-align:center}',
    '  .ts-sum-title{font-size:15px}',
    '}',
    '@media (prefers-reduced-motion:reduce){.ts-panel *,.ts-panel *::before,.ts-panel *::after{transition:none !important}}'
  ].join('\n');

  /* ======================= ДЕРЕВО ВОПРОСОВ ======================= */
  var BRANCHES = {
    death: {
      label: 'Умираю',
      question: 'От чего чаще умираешь?',
      subs: [
        { id: 'mobs', label: 'От обычных мобов / толпы' },
        { id: 'boss', label: 'От босса' },
        { id: 'elements', label: 'От стихий (огонь/холод/молния)' },
        { id: 'chaos', label: 'От хаоса/яда' },
        { id: 'trial', label: 'В Испытании Сехем / Хаоса' }
      ]
    },
    damage: {
      label: 'Мало урона',
      question: 'Где не хватает урона?',
      subs: [
        { id: 'mobs', label: 'Обычные мобы долго умирают' },
        { id: 'boss', label: 'Босс не умирает' },
        { id: 'resource', label: 'Не хватает маны/ресурса' },
        { id: 'skills', label: 'Сомневаюсь в навыках/поддержках' }
      ]
    },
    mana: {
      label: 'Нет маны',
      question: 'Что с маной?',
      subs: [
        { id: 'cyclone', label: 'Вихрь съедает всю ману' },
        { id: 'all', label: 'Мало маны на всё' },
        { id: 'after54', label: 'После 54 / Адского шага' }
      ]
    },
    next: {
      label: 'Не знаю, что делать дальше',
      question: 'Что именно непонятно?',
      subs: [
        { id: 'story', label: 'Не понимаю, куда идти по сюжету' },
        { id: 'step', label: 'Не знаю, какой следующий шаг в билде' },
        { id: 'buy', label: 'Не знаю, что купить/крафтить' }
      ]
    }
  };

  var BRANCH_ORDER = ['death', 'damage', 'mana', 'next'];

  /* ======================= СОСТОЯНИЕ ======================= */
  var mounted = false;
  var refs = null;
  var flowState = { step: 1, branch: null, sub: null };
  var inToggle = false;
  var refreshedInToggle = false;
  var wantFocusResult = false;

  /* ======================= УТИЛИТЫ ======================= */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function focusEl(node) {
    if (!node || typeof node.focus !== 'function') return;
    try { node.focus({ preventScroll: true }); } catch (e) { try { node.focus(); } catch (e2) {} }
  }

  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  /* Штраф к стихийным резистам по уровню: 16→−10, 33→−20, 45→−30, 54→−40, 60→−50, 65→−60. */
  function penaltyFor(level) {
    if (level >= 65) return 60;
    if (level >= 60) return 50;
    if (level >= 54) return 40;
    if (level >= 45) return 30;
    if (level >= 33) return 20;
    if (level >= 16) return 10;
    return 0;
  }

  function penaltyText(mag) {
    return '−' + mag + '%';
  }

  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  /* ======================= КОНТЕКСТ (состояние трекера) ======================= */
  function getCtx() {
    var app = window.BuildApp;
    if (!app) return null;
    var data = (typeof app.getData === 'function' ? app.getData() : null) || {};
    var stages = Array.isArray(data.STAGES) ? data.STAGES : [];
    var stage = null;
    try { stage = (typeof app.currentStage === 'function') ? app.currentStage() : null; } catch (e) { stage = null; }
    if (!stage) stage = stages[0] || null;
    var level = Math.round(+(typeof app.getLevel === 'function' ? app.getLevel() : 1)) || 1;
    var state = {};
    try { state = (typeof app.getState === 'function' ? app.getState() : {}) || {}; } catch (e2) { state = {}; }
    var done = state.done || {};
    var stageIdx = stage ? stages.indexOf(stage) : -1;
    var debts = 0;
    for (var i = 0; i < stageIdx; i++) {
      var tasks = (stages[i] && stages[i].tasks) || [];
      for (var j = 0; j < tasks.length; j++) if (!done[tasks[j].id]) debts++;
    }
    var nt = null;
    try { nt = (typeof app.nextTask === 'function') ? app.nextTask() : null; } catch (e3) { nt = null; }
    return {
      app: app,
      data: data,
      stages: stages,
      stage: stage,
      stageIdx: stageIdx,
      level: level,
      done: done,
      debts: debts,
      nt: nt,
      penalty: penaltyFor(level)
    };
  }

  /* ======================= ПОИСК ПАНЕЛЕЙ И ПЕРЕХОДЫ ======================= */
  var PANEL_SELECTOR = '#slot-tools > *, #slot-footer > *, #slot-aside > *, #now, #ns-card, #tree, #road';

  function isVisibleNode(node) {
    if (!node || !node.isConnected) return false;
    if (node.hidden) return false;
    if (node.closest && node.closest('[hidden]')) return false;
    return true;
  }

  function findPanelByH2(re) {
    var nodes;
    try { nodes = document.querySelectorAll(PANEL_SELECTOR); } catch (e) { return null; }
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (refs && node === refs.panel) continue;
      if (!isVisibleNode(node)) continue;
      var heads;
      if (node.tagName === 'H2') heads = [node];
      else if (node.querySelectorAll) heads = node.querySelectorAll('h2');
      else heads = [];
      for (var j = 0; j < heads.length; j++) {
        var txt = (heads[j].textContent || '').trim();
        if (txt && re.test(txt)) return node;
      }
    }
    return null;
  }

  function byIdVisible(id) {
    var node = document.getElementById(id);
    return node && isVisibleNode(node) ? node : null;
  }

  var find = {
    stats: function () { return findPanelByH2(/Мои статы/i); },
    tips: function () { return findPanelByH2(/Полезное/i); },
    boss: function () { return findPanelByH2(/Перед боссом/i); },
    cheatsheet: function () { var c = document.getElementById('ch-card'); return c && isVisibleNode(c) ? c : null; },
    now: function () { return byIdVisible('now'); },
    ns: function () { return byIdVisible('ns-card'); },
    road: function () { return byIdVisible('road') || findPanelByH2(/Вся дорога/i); },
    zone: function () { return findPanelByH2(/Где ты сейчас/i); },
    savings: function () { return findPanelByH2(/Копилк/i); },
    craft: function () { return findPanelByH2(/Помощник в крафте/i); },
    tree: function () { return findPanelByH2(/Дерево пассивок/i); }
  };

  function scrollToPanel(panel) {
    if (!panel) return;
    try {
      /* раскрыть закрытые details-обёртки над панелью */
      var p = panel;
      while (p) {
        if (p.tagName === 'DETAILS' && !p.open) p.open = true;
        p = p.parentElement;
      }
      /* если внутри панели всё свёрнуто — раскрыть её details */
      var ds = panel.querySelectorAll ? Array.prototype.slice.call(panel.querySelectorAll('details')) : [];
      if (ds.length) {
        var anyOpen = false;
        for (var i = 0; i < ds.length; i++) if (ds[i].open) anyOpen = true;
        if (!anyOpen) {
          for (var j = 0; j < ds.length; j++) ds[j].open = true;
        }
      }
      if (panel.scrollIntoView) {
        panel.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    } catch (e) {}
  }

  /* ======================= ХЕЛПЕРЫ ДАННЫХ БИЛДА ======================= */
  function statFor(stage, re) {
    var arr = (stage && stage.STATS) || [];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && (re.test(arr[i].text || '') || re.test(arr[i].when || ''))) return arr[i];
    }
    return null;
  }

  function statLine(s) {
    return s ? ((s.when ? s.when + ' — ' : '') + (s.text || '')) : '';
  }

  function gearFor(stage, re) {
    var arr = (stage && stage.GEAR) || [];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && re.test(arr[i].slot || '')) return arr[i].text || '';
    }
    return '';
  }

  function mistakeFor(stage, re) {
    var arr = (stage && stage.MISTAKES) || [];
    for (var i = 0; i < arr.length; i++) {
      if (typeof arr[i] === 'string' && re.test(arr[i])) return arr[i];
    }
    return '';
  }

  function skillsLine(stage) {
    var arr = (stage && stage.skills) || [], out = [];
    for (var i = 0; i < arr.length && out.length < 3; i++) {
      var sk = arr[i];
      if (sk && sk.name && sk.sup && sk.sup.length) out.push(sk.name + ' — ' + sk.sup.join(', '));
    }
    return out.join('; ');
  }

  function shopNames(stage) {
    var arr = (stage && stage.SHOP) || [], out = [];
    for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].item) out.push(arr[i].item);
    return out;
  }

  function findTaskByRe(stages, re) {
    for (var i = 0; i < stages.length; i++) {
      var tasks = (stages[i] && stages[i].tasks) || [];
      for (var j = 0; j < tasks.length; j++) {
        if (re.test(tasks[j].text || '')) return { task: tasks[j], stage: stages[i] };
      }
    }
    return null;
  }

  function nextMilestone(data, level) {
    var ms = (data && data.MILESTONES) || [], best = null, bestTh = 0;
    for (var i = 0; i < ms.length; i++) {
      var th = Math.round(+(ms[i] && ms[i].threshold));
      if (!isFinite(th) || th <= level) continue;
      if (!best || th < bestTh) { best = ms[i]; bestTh = th; }
    }
    return best;
  }

  /* ======================= КОНСТРУКТОРЫ РЕЗУЛЬТАТА ======================= */
  function act(text, opts) {
    opts = opts || {};
    var a = { text: text || '' };
    if (opts.lead) a.lead = opts.lead;
    if (opts.note) a.note = opts.note;
    if (opts.toggleId) {
      a.toggleId = opts.toggleId;
      a.toggleLabel = opts.toggleLabel || '✓ Отметить';
    }
    return a;
  }

  function nav(label, finder, opts) {
    opts = opts || {};
    return { label: label, finder: finder, primary: !!opts.primary };
  }

  function statsNav(primary) {
    if (find.stats()) return nav('К «Моим статам»', find.stats, { primary: !!primary });
    if (find.tips()) return nav('К «Полезному»', find.tips, { primary: !!primary });
    return null;
  }

  function resistAction(ctx) {
    if (ctx.penalty > 0) {
      return act('Проверь резисты: на твоём уровне (' + ctx.level + ') штраф ' + penaltyText(ctx.penalty) +
        '. Огонь, холод и молния должны быть 75% (кап)' +
        (ctx.level >= 54 ? ', огонь — 80%+.' : '; огонь с 54 ур. — лучше 80%+.'));
    }
    return act('Проверь резисты: на твоём уровне (' + ctx.level + ') штрафа к стихиям ещё нет, но огонь, холод и молния всё равно должны быть 75% (кап).');
  }

  function lifeStatAction(ctx) {
    var s = statFor(ctx.stage, /жизн/i);
    if (s) return act('Жизнь по ориентиру этапа: ' + statLine(s) + '.');
    return act('Жизнь: если умираешь от двух ударов — надень вещь с «+ к максимуму жизни»; к 54 ур. ориентир 1500+.');
  }

  function resistStatAction(ctx) {
    var s = statFor(ctx.stage, /резист|стихи|огонь|холод|молния|штраф/i);
    if (s) return act('Ориентир этапа: ' + statLine(s) + '.');
    return act('Добери резисты шмотом и рунами: кольца, амулет, пояс, перчатки, сапоги, шлем; руны сопротивлений — в гнёзда брони.');
  }

  function movementAction(ctx) {
    if (ctx.level >= 54) {
      return act('После свапа двигайся: «Адский шаг» и уклонение вместо стояния в толпе; флягу жизни пей заранее, качество — Стекольной массой.');
    }
    if (ctx.level >= 22) {
      return act('«Вихрь» — крутись и двигайся: зашёл в пачку, сдвинулся, вышел; не стой в толпе. Флягу жизни пей заранее, качество — Стекольной массой.');
    }
    return act('Не стой в толпе: бей из стойки и уходи кувырком из-под ударов; флягу жизни пей заранее, качество — Стекольной массой.');
  }

  function motionAction(ctx) {
    var mt = findTaskByRe(ctx.stages, /Вечное движение/i);
    var mtDone = !!(mt && ctx.done[mt.task.id]);
    if (ctx.level < 23) {
      return act('До 23 ур. обязательно возьми «Вечное движение»: пассивка у дерева (21 очко, сразу с «Вихрем») на 25% эффективнее тратит ману канальными навыками — без неё «Вихрь» высасывает ману за пару секунд.');
    }
    if (mt && !mtDone) {
      return act('Отметь задачу про «Вечное движение»: пассивка у дерева (21 очко, сразу с «Вихрем») на 25% эффективнее тратит ману канальными навыками — без неё «Вихрь» высасывает ману за пару секунд.',
        { lead: 'На ' + ctx.level + ' ур. «Вечное движение» обязательно. ', toggleId: mt.task.id });
    }
    if (!mt) {
      return act('Проверь «Вечное движение» (в билде Дуэлянта — 21 очко, сразу с «Вихрем»): пассивка на 25% эффективнее тратит ману канальными навыками.');
    }
    return act('«Вечное движение» отмечено — проверь, что пассивка действительно взята в дереве (21 очко, сразу с «Вихрем»): она на 25% эффективнее тратит ману канальными навыками.');
  }

  function manaActions(ctx) {
    var out = [];
    out.push(motionAction(ctx));
    out.push(act('Не спамь лишние навыки: каждый «Заряженный разрез» и крик тоже стоят маны; в пачке хватает «Вихря», «Проводящий клинок» — по делу.'));
    if (ctx.level >= 54) {
      out.push(act('После свапа на «Жертву Оро» мана не нужна: бери «Магию крови» (≈47 очков в дереве) с надёжным личем жизни.'));
    } else {
      out.push(act('Фляга маны своего уровня и «+ к максимуму маны» на амулете и кольцах; пей заранее, а не на пустой полоске.'));
    }
    return out.slice(0, 3);
  }

  function deathResult(sub, ctx) {
    var actions = [], buttons = [];
    if (sub === 'elements') {
      actions.push(resistAction(ctx));
      actions.push(resistStatAction(ctx));
      if (ctx.level >= 54) {
        actions.push(act('Огонь-рез 75%+ (лучше 80%+) и лич жизни — без них «Жертва Оро» и «Адский шаг» сжигают тебя быстрее, чем бьют враги.'));
      } else {
        actions.push(act('Руны сопротивлений — в гнёзда брони; от поджога, шока и заморозки помогают Охлаждающий, Заземляющий и Тающий обереги.'));
      }
      var b = statsNav(true);
      if (b) buttons.push(b);
    } else if (sub === 'mobs') {
      actions.push(lifeStatAction(ctx));
      var armor = gearFor(ctx.stage, /брон|уклон/i);
      actions.push(armor
        ? act(armor, { lead: 'Броня и уклонение: ' })
        : act('Броня/уклонение: жизнь и резисты на броне, скорость передвижения на обуви; фляга жизни своего уровня.'));
      actions.push(movementAction(ctx));
      var b2 = statsNav(false);
      if (b2) buttons.push(b2);
    } else if (sub === 'boss') {
      actions.push(act('Перед боссом пройди чек-лист «Перед боссом» и перечитай «Боссы и опасности» этапа в «Сейчас».'));
      actions.push(act('Тяжёлые удары босса не принимай в лицо — уходи кувырком в сторону; флягу пей заранее' +
        (ctx.penalty > 0 ? '; держи резисты под его стихию (на ' + ctx.level + ' ур. штраф ' + penaltyText(ctx.penalty) + ').' : '.')));
      var mb = mistakeFor(ctx.stage, /босс|Отдающиеся|фляг|Жертв/i);
      if (mb) actions.push(act(mb, { lead: 'Частая ошибка этапа: ' }));
      if (find.ns()) buttons.push(nav('К следующему шагу', find.ns, { primary: true }));
      if (find.boss()) buttons.push(nav('К «Перед боссом»', find.boss));
      else if (find.now()) buttons.push(nav('К «Сейчас»', find.now));
    } else if (sub === 'chaos') {
      actions.push(act('Хаос не режется общим штрафом по уровню — собирай хаос-рез отдельно: кольца, амулет, пояс, руны.'));
      actions.push(act('Против яда держи Оберег противоядия; против поджога, шока и кровотечения — Охлаждающий, Заземляющий и Рубцующий обереги.'));
      var sc = statFor(ctx.stage, /хаос|яд/i);
      if (sc) actions.push(act(statLine(sc) + '.', { lead: 'Ориентир этапа: ' }));
      else actions.push(act('Хаос часто приходит вместе с физикой (как у Хозяина в Туманах) — подними и жизнь, и хаос-рез, а не только урон.'));
      if (find.tips()) buttons.push(nav('К «Полезному»', find.tips, { primary: true }));
    } else if (sub === 'trial') {
      actions.push(act('Сехем: следи за «Честью» — удары и ловушки её снижают, на нуле забег провален даже с полным здоровьем; уклоняйся и бери реликвии на сопротивление Чести (до 75% капа) и максимум Чести.'));
      actions.push(act('Хаос: выбирай меньшие штрафы (проклятия), держи хаос-рез и не стой на месте в узкой арене — там решают уклонения, а не скорость клира.'));
      actions.push(act('Очки восхождения: Бария Балбалы (1 этаж, 22 ур.) и Испытания Хаоса; дальше — Бария 60+ (3 этажа), 4 этажа — на 75+, 5–6 очков — Ультиматум.'));
      if (find.tips()) buttons.push(nav('К «Полезному»', find.tips, { primary: true }));
      if (find.now()) buttons.push(nav('К «Сейчас»', find.now));
    } else {
      actions.push(resistAction(ctx));
      actions.push(lifeStatAction(ctx));
      actions.push(movementAction(ctx));
      var b3 = statsNav(true);
      if (b3) buttons.push(b3);
    }
    return { actions: actions, buttons: buttons };
  }

  function damageResult(sub, ctx) {
    var actions = [], buttons = [];
    var weapon = gearFor(ctx.stage, /оруж/i);
    if (sub === 'mobs') {
      actions.push(act('Главный источник урона — оружие: сверь свой меч с блоком «Экипировка» этапа; проверь связки поддержек в «Сейчас».',
        { note: weapon ? 'Оружие этапа: ' + weapon : '' }));
      var sk = skillsLine(ctx.stage);
      actions.push(act('Связки поддержек: у каждого рабочего навыка должны стоять камни поддержки' + (sk ? '.' : ' — проверь блок «Навыки» в «Сейчас».'),
        { note: sk ? 'Навыки этапа: ' + sk : '' }));
      var mm = mistakeFor(ctx.stage, /Жестокост|Brutality|связк|поддержк|лишние навыки/i);
      actions.push(mm
        ? act(mm, { lead: 'Частая ошибка этапа: ' })
        : act('Не распыляйся: 2–3 рабочие кнопки с поддержками лучше пяти без поддержек — лишние навыки только едят ману.'));
      if (find.now()) buttons.push(nav('К «Сейчас»', find.now, { primary: true }));
      if (find.cheatsheet()) buttons.push(nav('К «Шпаргалке»', find.cheatsheet));
    } else if (sub === 'boss') {
      if (ctx.level >= 54) {
        actions.push(act('Клич преисподней → Отдающиеся удары → Адский шаг.', { lead: 'На боссе (после 54): ' }));
      } else if (ctx.level >= 41) {
        actions.push(act('Проводящий клинок → Кровавый угар → Отдающиеся удары → Разрубатель миров.', { lead: 'На боссе (до 54): ' }));
      } else {
        var rot = (ctx.data && ctx.data.ROTATIONS && ctx.stage) ? ctx.data.ROTATIONS[ctx.stage.id] : null;
        var bossRot = rot && rot.boss ? String(rot.boss) : 'Проводящий клинок → Кровавый угар → Отдающиеся удары → Разрубатель миров';
        actions.push(act(bossRot + '.', {
          lead: 'Ротация на боссе этапа: ',
          note: 'С 41 ур. — Проводящий клинок → Кровавый угар → Отдающиеся удары → Разрубатель миров; после 54 — Клич преисподней → Отдающиеся удары → Адский шаг.'
        }));
      }
      var mbBoss = mistakeFor(ctx.stage, /Отдающиеся|Адский шаг|босс/i);
      actions.push(act('Проверь «Шпаргалку»: блоки «Босс» и «Не делай» для твоего этапа; на боссе не трать «Отдающиеся удары» на мобов.',
        { note: mbBoss ? 'Частая ошибка этапа: ' + mbBoss : '' }));
      var prepLeft = [];
      if (ctx.level >= 54) {
        var prep = (ctx.data && ctx.data.PREP) || [];
        for (var i = 0; i < prep.length; i++) {
          if (prep[i] && prep[i].id && !ctx.done[prep[i].id]) prepLeft.push(prep[i].label || prep[i].id);
        }
      }
      if (prepLeft.length) {
        actions.push(act('Подготовка к свапу ещё не закрыта: ' + prepLeft.join(', ') + '. Добери до серьёзных боссов.'));
      } else if (weapon) {
        actions.push(act(weapon, { lead: 'Оружие под основную кнопку: ' }));
      } else {
        actions.push(act('Убедись, что оружие под основную кнопку свежее (блок «Экипировка» в «Сейчас»).'));
      }
      if (find.cheatsheet()) buttons.push(nav('К «Шпаргалке»', find.cheatsheet, { primary: true }));
      if (find.ns()) buttons.push(nav('К следующему шагу', find.ns));
    } else if (sub === 'resource') {
      actions = manaActions(ctx);
      var cs = find.cheatsheet();
      if (cs) buttons.push(nav('К «Шпаргалке»', find.cheatsheet));
      else if (find.now()) buttons.push(nav('К «Сейчас»', find.now, { primary: true }));
      var sm = statsNav(false);
      if (sm) buttons.push(sm);
    } else if (sub === 'skills') {
      var skl = skillsLine(ctx.stage);
      actions.push(act('Проверь связки поддержек в «Сейчас» и «Шпаргалке»: в каждом рабочем навыке должны стоять камни поддержки.',
        { note: skl ? 'Навыки этапа: ' + skl : '' }));
      actions.push(act('Не распыляйся: 2–3 рабочие кнопки с поддержками лучше пяти без поддержек — лишние навыки только едят ману и дух.'));
      var mm2 = mistakeFor(ctx.stage, /Жестокост|Brutality|связк|поддержк|навык|Власт\w* молний/i);
      actions.push(mm2
        ? act(mm2, { lead: 'Частая ошибка этапа: ' })
        : act('Пассивки урона: «Разорение» → «Неотвратимость» на старте, «Боевой транс» — сразу после «Вечного движения» (см. «Дерево пассивок»).'));
      if (find.now()) buttons.push(nav('К «Сейчас»', find.now, { primary: true }));
      if (find.cheatsheet()) buttons.push(nav('К «Шпаргалке»', find.cheatsheet));
      if (find.tree()) buttons.push(nav('К «Дереву пассивок»', find.tree));
    } else {
      actions.push(act('Главный источник урона — оружие: сверь меч с блоком «Экипировка» этапа.',
        { note: weapon ? 'Оружие этапа: ' + weapon : '' }));
      actions.push(act('Проверь связки поддержек и ротацию в «Сейчас» и «Шпаргалке»; 2–3 рабочие кнопки лучше пяти без поддержек.'));
      actions.push(act('Пассивки урона: «Разорение» → «Неотвратимость» на старте, «Боевой транс» сразу после «Вечного движения».'));
      if (find.now()) buttons.push(nav('К «Сейчас»', find.now, { primary: true }));
      if (find.cheatsheet()) buttons.push(nav('К «Шпаргалке»', find.cheatsheet));
      if (find.tree()) buttons.push(nav('К «Дереву пассивок»', find.tree));
    }
    return { actions: actions, buttons: buttons };
  }

  function manaResult(sub, ctx) {
    var actions = [], buttons = [];
    if (sub === 'after54') {
      actions.push(act('После свапа на «Жертву Оро» мана не нужна: бери «Магию крови» (≈47 очков в дереве) — она тратит жизнь вместо маны.'));
      var lich = findTaskByRe(ctx.stages, /Лич жизни/i);
      var lichDone = !!(lich && ctx.done[lich.task.id]);
      if (lich && !lichDone) {
        actions.push(act('Лич жизни ещё не отмечен: добудь «Артефакты ваал» и кольца/перчатки с похищением жизни — без надёжного лича «Магия крови» быстро тебя убьёт.'));
      } else if (lich && lichDone) {
        actions.push(act('Лич жизни отмечен — держи его надёжным: «Артефакты ваал» и кольца/перчатки с похищением жизни.'));
      } else {
        actions.push(act('Лич жизни — обязателен: «Артефакты ваал» и кольца/перчатки с похищением жизни, иначе «Магия крови» быстро тебя убьёт.'));
      }
      actions.push(act('Проверь огонь-рез 75%+ (лучше 80%+) и жизнь 1500+: «Адский шаг» и «Магия крови» тратят здоровье; не жми Адский шаг на 3 зарядах при низком огонь-резе.'));
      var sa = statsNav(true);
      if (sa) buttons.push(sa);
    } else if (sub === 'all') {
      actions.push(act('Считай ману под 2–3 рабочие кнопки: каждый лишний навык и крик ест ману — остальные камни в запас.'));
      actions.push(motionAction(ctx));
      actions.push(act('Добери ману: «+ к максимуму маны» и восстановление маны на амулете, кольцах, поясе; фляга маны своего уровня.'));
      var sb = statsNav(false);
      if (sb) buttons.push(sb);
    } else {
      actions = manaActions(ctx);
      var sc = statsNav(false);
      if (sc) buttons.push(sc);
    }
    return { actions: actions, buttons: buttons };
  }

  function nextResult(sub, ctx) {
    var actions = [], buttons = [];
    var t = ctx.nt && ctx.nt.task ? ctx.nt.task : null;
    var nstage = ctx.nt && ctx.nt.stage ? ctx.nt.stage : null;
    var debtText = ctx.debts > 0
      ? 'Не отмечено раньше: ' + ctx.debts + ' ' + plural(ctx.debts, 'задача', 'задачи', 'задач') + ' — раскрой «Не отмечено раньше» в «Сейчас» и закрой долги (или отметь их в «Дороге»).'
      : '';
    var stepNote = nstage
      ? 'Этап: ' + (nstage.act ? nstage.act + ' · ' : '') + nstage.title + ' · ' + nstage.from + '–' + nstage.to + ' ур.'
      : '';

    if (sub === 'story') {
      var st = ctx.stage;
      var stageLabel = st ? ((st.act ? st.act + ' · ' : '') + st.title) : 'этап не найден';
      actions.push(act('Смотри «Где ты сейчас» и «Вся дорога»: твой этап — ' + stageLabel + (st ? ' (' + st.from + '–' + st.to + ' ур.).' : '.')));
      actions.push(debtText
        ? act(debtText)
        : act('Долгов с прошлых этапов нет — иди по задачам этапа в «Сейчас» и «Дороге».'));
      if (find.zone()) buttons.push(nav('К «Где ты сейчас»', find.zone, { primary: true }));
      if (find.road()) buttons.push(nav('К «Всей дороге»', find.road, { primary: !find.zone() }));
      if (ctx.debts > 0 && find.now()) buttons.push(nav('К «Сейчас»', find.now));
    } else if (sub === 'step') {
      if (t) {
        actions.push(act(t.text, { lead: 'Следующий шаг: ', note: stepNote }));
        if (debtText) actions.push(act(debtText));
        var ms = nextMilestone(ctx.data, ctx.level);
        if (ms && actions.length < 3) {
          var th = Math.round(+ms.threshold);
          actions.push(act('Ближайшая веха: ' + (ms.title || ('до ' + th + ' ур.')) + ' — осталось ' + (th - ctx.level) + ' ур.'));
        }
        buttons.push({ label: '✓ Отметить', toggleId: t.id, primary: true });
        if (find.ns()) buttons.push(nav('К шагу', find.ns));
      } else {
        actions.push(act('Всё отмечено — билд собран.'));
        actions.push(debtText
          ? act(debtText)
          : act('Все задачи этапов отмечены. Дальше — дерево пассивок и подготовка к свапу.'));
        if (find.ns()) buttons.push(nav('К шагу', find.ns, { primary: true }));
        if (ctx.debts > 0 && find.now()) buttons.push(nav('К «Сейчас»', find.now));
      }
    } else if (sub === 'buy') {
      actions.push(act('Открой «Что купить» в «Сейчас» и «Копилку и план покупок»; крафт — «Помощник в крафте».'));
      var names = shopNames(ctx.stage);
      if (names.length) actions.push(act('Что нужно на этапе: ' + names.join('; ') + '.'));
      var cm = mistakeFor(ctx.stage, /крафт|Сферой хаоса|Божественной/i);
      actions.push(cm
        ? act(cm, { lead: 'Частая ошибка этапа: ' })
        : act('Крафть в кампании — только оружие; валюту на броню не трать (подробнее — в «Помощнике в крафте»).'));
      if (find.now()) buttons.push(nav('К «Сейчас»', find.now));
      if (find.savings()) buttons.push(nav('К «Копилке и плану покупок»', find.savings));
      if (find.craft()) buttons.push(nav('К «Помощнику в крафте»', find.craft));
      if (buttons.length) buttons[0].primary = true;
    } else {
      if (t) actions.push(act(t.text, { lead: 'Следующий шаг: ', note: stepNote }));
      else actions.push(act('Всё отмечено — билд собран.'));
      if (debtText) actions.push(act(debtText));
      if (actions.length < 3) {
        actions.push(act('Куда идти по сюжету — «Где ты сейчас»; что купить — «Что купить» в «Сейчас» и «Копилка и план покупок»; крафт — «Помощник в крафте».'));
      }
      if (t) buttons.push({ label: '✓ Отметить', toggleId: t.id, primary: true });
      if (find.ns()) buttons.push(nav('К шагу', find.ns, { primary: !t }));
      if (find.zone()) buttons.push(nav('К «Где ты сейчас»', find.zone));
    }
    return { actions: actions, buttons: buttons };
  }

  function buildResultFor(branch, sub, ctx) {
    if (branch === 'death') return deathResult(sub, ctx);
    if (branch === 'damage') return damageResult(sub, ctx);
    if (branch === 'mana') return manaResult(sub, ctx);
    if (branch === 'next') return nextResult(sub, ctx);
    return { actions: [], buttons: [] };
  }

  function subLabel(branch, sub) {
    if (!sub) return '';
    var arr = (BRANCHES[branch] && BRANCHES[branch].subs) || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === sub) return arr[i].label;
    return '';
  }

  /* ======================= ОТРИСОВКА ======================= */
  function buildStep1() {
    var wrap = el('div', 'ts-step');
    wrap.appendChild(el('p', 'ts-kicker', 'Шаг 1 из 3 · что мешает'));
    var q = el('p', 'ts-q', 'Что у тебя сейчас?');
    q.setAttribute('tabindex', '-1');
    wrap.appendChild(q);
    var chips = el('div', 'ts-chips ts-chips--main');
    for (var i = 0; i < BRANCH_ORDER.length; i++) {
      (function (key) {
        var def = BRANCHES[key];
        var b = el('button', 'ts-chip ts-chip--lg');
        b.type = 'button';
        b.setAttribute('data-ts-branch', key);
        var mark = el('span', 'ts-chip-mark');
        mark.setAttribute('aria-hidden', 'true');
        b.appendChild(mark);
        b.appendChild(el('span', 'ts-chip-text', def.label));
        b.addEventListener('click', function () {
          flowState.branch = key;
          flowState.sub = null;
          flowState.step = 2;
          renderFlow('q');
        });
        chips.appendChild(b);
      })(BRANCH_ORDER[i]);
    }
    wrap.appendChild(chips);
    return wrap;
  }

  function buildStep2() {
    var def = BRANCHES[flowState.branch] || BRANCHES.death;
    var wrap = el('div', 'ts-step');
    wrap.appendChild(el('p', 'ts-kicker', 'Шаг 2 из 3 · ' + def.label));
    var q = el('p', 'ts-q', def.question);
    q.setAttribute('tabindex', '-1');
    wrap.appendChild(q);
    var chips = el('div', 'ts-chips ts-chips--sub');
    for (var i = 0; i < def.subs.length; i++) {
      (function (sub) {
        var b = el('button', 'ts-chip');
        b.type = 'button';
        b.setAttribute('data-ts-sub', sub.id);
        b.appendChild(el('span', 'ts-chip-text', sub.label));
        b.addEventListener('click', function () {
          flowState.sub = sub.id;
          flowState.step = 'result';
          renderFlow('result');
        });
        chips.appendChild(b);
      })(def.subs[i]);
    }
    var skip = el('button', 'ts-chip ts-chip--skip', 'Не знаю / пропустить');
    skip.type = 'button';
    skip.setAttribute('data-ts-sub', 'skip');
    skip.addEventListener('click', function () {
      flowState.sub = null;
      flowState.step = 'result';
      renderFlow('result');
    });
    chips.appendChild(skip);
    wrap.appendChild(chips);
    var back = el('button', 'ts-back', '← Назад');
    back.type = 'button';
    back.addEventListener('click', function () {
      flowState.step = 1;
      flowState.branch = null;
      flowState.sub = null;
      renderFlow('q');
    });
    wrap.appendChild(back);
    return wrap;
  }

  function buildResultNode() {
    var ctx = getCtx();
    var wrap = el('div', 'ts-result');
    if (!ctx) {
      wrap.appendChild(el('p', 'ts-q', 'Нет данных трекера'));
      return wrap;
    }
    var def = BRANCHES[flowState.branch] || { label: '' };
    var subName = subLabel(flowState.branch, flowState.sub);
    var res = buildResultFor(flowState.branch, flowState.sub, ctx);
    var actions = (res.actions || []).filter(function (a) { return a && (a.text || a.lead); }).slice(0, 3);
    if (!actions.length) actions.push(act('Открой блок «Сейчас»: там задачи и подсказки твоего этапа.'));

    wrap.appendChild(el('p', 'ts-kicker', 'Шаг 3 из 3 · план готов'));
    var title = el('h3', 'ts-result-title', 'Что делать');
    title.setAttribute('tabindex', '-1');
    wrap.appendChild(title);

    var ctxLine = el('p', 'ts-ctx');
    ctxLine.appendChild(el('span', 'ts-tag ts-tag--branch', def.label + (subName ? ' · ' + subName : ' · без уточнения')));
    ctxLine.appendChild(el('span', 'ts-tag', ctx.level + ' ур.'));
    if (ctx.stage) ctxLine.appendChild(el('span', 'ts-tag', (ctx.stage.act ? ctx.stage.act + ' · ' : '') + ctx.stage.title));
    wrap.appendChild(ctxLine);

    var list = el('ol', 'ts-actions');
    actions.forEach(function (a) {
      var li = el('li', 'ts-act');
      var body = el('div', 'ts-act-body');
      var line = el('p', 'ts-act-line');
      if (a.lead) line.appendChild(el('b', 'ts-act-lead', a.lead));
      line.appendChild(document.createTextNode(a.text || ''));
      body.appendChild(line);
      if (a.note) body.appendChild(el('p', 'ts-act-note', a.note));
      li.appendChild(body);
      if (a.toggleId) {
        var tb = el('button', 'ts-act-toggle', a.toggleLabel || '✓ Отметить');
        tb.type = 'button';
        tb.setAttribute('data-ts-toggle', a.toggleId);
        tb.addEventListener('click', function () { onToggleClick(a.toggleId); });
        li.appendChild(tb);
      }
      list.appendChild(li);
    });
    wrap.appendChild(list);

    /* кнопки-переходы: только если цель реально есть в DOM */
    var btns = [];
    (res.buttons || []).forEach(function (b) {
      if (!b) return;
      if (b.toggleId) { btns.push(b); return; }
      if (typeof b.finder === 'function' && b.finder()) btns.push(b);
    });
    if (btns.length) {
      var navBox = el('div', 'ts-nav');
      navBox.setAttribute('role', 'group');
      navBox.setAttribute('aria-label', 'Перейти к разделу');
      btns.forEach(function (b) {
        var nb = el('button', 'ts-btn' +
          (b.primary ? ' ts-btn--primary' : '') +
          (b.toggleId ? ' ts-btn--mark' : ''));
        nb.type = 'button';
        nb.textContent = b.label;
        if (b.toggleId) {
          nb.setAttribute('data-ts-toggle', b.toggleId);
          nb.addEventListener('click', function () { onToggleClick(b.toggleId); });
        } else {
          nb.setAttribute('data-ts-go', '1');
          nb.addEventListener('click', function () {
            var target = null;
            try { target = b.finder(); } catch (e) { target = null; }
            scrollToPanel(target);
          });
        }
        navBox.appendChild(nb);
      });
      wrap.appendChild(navBox);
    }

    var foot = el('div', 'ts-foot');
    var restart = el('button', 'ts-restart', 'Начать заново');
    restart.type = 'button';
    restart.addEventListener('click', function () {
      flowState.step = 1;
      flowState.branch = null;
      flowState.sub = null;
      renderFlow('q');
    });
    foot.appendChild(restart);
    wrap.appendChild(foot);

    return wrap;
  }

  function renderResult() {
    if (!refs || flowState.step !== 'result') return;
    clear(refs.flow);
    refs.flow.appendChild(buildResultNode());
    if (wantFocusResult) {
      wantFocusResult = false;
      focusEl(refs.flow.querySelector('.ts-result-title'));
    }
  }

  function renderFlow(focusKind) {
    if (!refs) return;
    clear(refs.flow);
    if (flowState.step === 1) refs.flow.appendChild(buildStep1());
    else if (flowState.step === 2) refs.flow.appendChild(buildStep2());
    else refs.flow.appendChild(buildResultNode());
    if (focusKind === 'q') focusEl(refs.flow.querySelector('.ts-q'));
    else if (focusKind === 'result') {
      wantFocusResult = false;
      focusEl(refs.flow.querySelector('.ts-result-title'));
    }
  }

  /* ======================= СОБЫТИЯ ======================= */
  function onToggleClick(taskId) {
    var app = window.BuildApp;
    if (!app || typeof app.toggleTask !== 'function' || !taskId) return;
    inToggle = true;
    refreshedInToggle = false;
    wantFocusResult = true;
    try {
      app.toggleTask(taskId);
    } finally {
      inToggle = false;
    }
    if (!refreshedInToggle && flowState.step === 'result') {
      renderResult();
    }
  }

  function onAppRender() {
    if (!mounted || !refs) return;
    if (flowState.step !== 'result') return;
    if (inToggle) refreshedInToggle = true;
    renderResult();
  }

  /* ======================= МОНТАЖ ======================= */
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function build() {
    var panel = el('section', 'slot-panel ts-panel');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', 'ts-title');

    var head = el('div', 'sec-head');
    var h2 = el('h2', '', 'Я застрял');
    h2.id = 'ts-title';
    head.appendChild(h2);
    head.appendChild(el('span', 'meta', 'что делать дальше'));
    panel.appendChild(head);

    var details = el('details', 'ts-details');
    var summary = el('summary', 'ts-summary');
    var mark = el('span', 'ts-sum-mark');
    mark.setAttribute('aria-hidden', 'true');
    summary.appendChild(mark);
    var sumText = el('span', 'ts-sum-text');
    sumText.appendChild(el('span', 'ts-sum-title', 'Разобрать, где застрял'));
    sumText.appendChild(el('span', 'ts-sum-hint', '3 вопроса — и план'));
    summary.appendChild(sumText);
    var chev = el('span', 'ts-sum-chev');
    chev.setAttribute('aria-hidden', 'true');
    summary.appendChild(chev);
    details.appendChild(summary);

    var body = el('div', 'ts-body');
    var flow = el('div', 'ts-flow');
    flow.setAttribute('aria-live', 'polite');
    body.appendChild(flow);
    details.appendChild(body);
    panel.appendChild(details);

    refs = { panel: panel, details: details, flow: flow };
    return panel;
  }

  function init() {
    if (mounted) return;
    var app = window.BuildApp;
    var slot = document.getElementById('slot-tools');
    if (!app || !slot) return;
    if (typeof app.getData !== 'function' || typeof app.getLevel !== 'function' ||
        typeof app.currentStage !== 'function' || typeof app.getState !== 'function') return;
    if (document.getElementById(PANEL_ID)) { mounted = true; return; }

    injectStyle();
    var panel = build();
    slot.appendChild(panel);
    mounted = true;

    if (typeof app.on === 'function') app.on('render', onAppRender);
    renderFlow();

    window.BuildTroubleshooter = {
      el: panel,
      refresh: function () { if (flowState.step === 'result') renderResult(); },
      reset: function () {
        flowState.step = 1; flowState.branch = null; flowState.sub = null;
        if (refs) renderFlow();
      }
    };
  }

  if (document.getElementById('slot-tools')) init();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
