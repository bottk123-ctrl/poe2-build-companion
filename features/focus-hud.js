/* features/focus-hud.js — «удобства» одним плагином (vanilla JS, BuildApp v2):
   A) меню разделов в начале #slot-tools (якоря + scrollspy);
   B) липкая полоса «Сейчас» внизу, когда #ns-card ушла выше экрана;
   C) режим «Компактно» (кнопка в .ux-bar, класс body.compact-mode, localStorage);
   D) режим «В игре» — полноэкранный фокус-HUD (кнопка в .ux-bar + клавиша F).
   Стили внутри этого файла (#focus-hud-style). Слоты: #slot-tools, .ux-bar, #slot-layer, body. */
(function(){
  'use strict';

  var B = window.BuildApp;
  if (!B) return;

  var STYLE_ID = 'focus-hud-style';
  var COMPACT_KEY = 'poe2-compact-mode-v1';

  /* ============================================================
     СТИЛИ
     ============================================================ */
  var CSS = [
    /* ----- A. меню разделов ----- */
    '.slot-panel.fh-menu{display:flex;flex-wrap:wrap;align-items:center;gap:6px 7px;padding:9px 14px;font-size:13px;line-height:1.2}',
    '.fh-menu-label{color:var(--mute);font-size:12.5px;margin-right:2px;white-space:nowrap}',
    '.fh-chip{font:500 12.5px/1 var(--f-body);color:var(--ink-dim);background:#1b1511;border:1px solid var(--line-2);border-radius:2px;padding:7px 10px;cursor:pointer;white-space:nowrap;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.fh-chip:hover{border-color:var(--ember);color:var(--ember)}',
    '.fh-chip:active{background:#221810}',
    '.fh-chip.is-active{border-color:var(--ember);color:#1a0f08;background:linear-gradient(180deg,#ffa05c,var(--ember));font-weight:600;box-shadow:0 0 18px -8px rgba(255,138,61,.65)}',
    '.fh-chip.is-active:hover{color:#1a0f08}',
    '@media (max-width:700px){',
    '  .slot-panel.fh-menu{padding:8px 10px;gap:5px 6px}',
    '  .fh-chip{padding:7px 9px;font-size:12px}',
    '}',
    '#ns-card,#ch-card,#now,.tv-panel,#tree,#craft-helper,#tips-panel,#farming-panel,#glossary,#jr-panel{scroll-margin-top:18px}',

    /* ----- B. липкая полоса «Сейчас» ----- */
    '.fh-sticky{position:fixed;left:14px;right:14px;bottom:14px;margin:0 auto;max-width:720px;z-index:55;display:flex;align-items:center;gap:10px;padding:9px 11px 9px 15px;',
    '  background:linear-gradient(180deg,#1e1611,#16110e 92%);border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:4px;',
    '  color:var(--ink);box-shadow:0 16px 40px rgba(0,0,0,.62),0 0 26px -12px rgba(255,138,61,.35);pointer-events:auto}',
    '.fh-sticky-text{flex:1 1 auto;min-width:0}',
    '.fh-sticky-meta{margin:0 0 3px;font:600 11.5px/1.25 var(--f-body);color:var(--brass);letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.fh-sticky-task{margin:0;font:600 14.5px/1.32 var(--f-body);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.fh-sticky-actions{flex:none;display:flex;align-items:center;gap:7px}',
    '.fh-sticky-check{width:38px;height:38px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--ember);border-radius:2px;background:rgba(255,138,61,.14);color:var(--ember);font:400 19px/1 var(--f-body);cursor:pointer;transition:background-color .15s ease,color .15s ease}',
    '.fh-sticky-check:hover{background:var(--ember);color:#1a0f08}',
    '.fh-sticky-up{font:500 12.5px/1 var(--f-body);color:var(--ink);background:#1b1511;border:1px solid var(--line-2);border-radius:2px;padding:10px 11px;cursor:pointer;white-space:nowrap;transition:border-color .15s ease,color .15s ease}',
    '.fh-sticky-up:hover{border-color:var(--ember);color:var(--ember)}',
    '@media (max-width:560px){',
    '  .fh-sticky{left:8px;right:8px;bottom:8px;padding:8px 8px 8px 11px;gap:8px}',
    '  .fh-sticky-task{font-size:13.5px}',
    '  .fh-sticky-up{padding:9px 8px;font-size:12px}',
    '  .fh-sticky-check{width:36px;height:36px}',
    '}',

    /* ----- C. режим «Компактно» ----- */
    'body.compact-mode .side,',
    'body.compact-mode #slot-footer,',
    'body.compact-mode #slot-aside,',
    'body.compact-mode #bg3d,',
    'body.compact-mode .sigil3d{display:none !important}',
    'body.compact-mode .grid{grid-template-columns:minmax(0,1fr) !important}',
    'body.compact-mode .is-tilt{transform:none !important;box-shadow:0 22px 46px -30px rgba(0,0,0,.9) !important}',
    'body.compact-mode #ns-card::after,',
    'body.compact-mode #ch-card::after,',
    'body.compact-mode .slot-panel::after,',
    'body.compact-mode .panel::after,',
    'body.compact-mode .console::before{opacity:0 !important}',
    'body.compact-mode .console,',
    'body.compact-mode #ns-card,',
    'body.compact-mode #ch-card,',
    'body.compact-mode .slot-panel,',
    'body.compact-mode .panel{transition:none !important;box-shadow:none !important}',

    /* ----- D. режим «В игре» (фокус-HUD) ----- */
    '.fh-hud{position:fixed;inset:0;z-index:75;display:flex;align-items:flex-start;justify-content:center;padding:24px;overflow-y:auto;overscroll-behavior:contain;',
    '  pointer-events:auto;color:var(--ink);',
    '  background:radial-gradient(900px 520px at 50% 0%,rgba(255,138,61,.11),transparent 62%),radial-gradient(760px 480px at 100% 100%,rgba(192,71,58,.09),transparent 60%),rgba(10,8,7,.94)}',
    '.fh-hud-box{margin:auto;width:100%;max-width:820px;min-width:0;padding:24px 28px 20px;',
    '  border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:4px;',
    '  background:radial-gradient(560px 220px at 0% 0%,rgba(255,138,61,.10),transparent 72%),linear-gradient(180deg,#1e1611,#15100d 92%);',
    '  box-shadow:0 34px 90px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,228,196,.05)}',
    '.fh-hud-box:focus{outline:none}',
    '.fh-hud-top{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:14px}',
    '.fh-hud-meta{margin:0;font:600 13px/1.4 var(--f-body);color:var(--brass);letter-spacing:.02em}',
    '.fh-hud-x{flex:none;width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--line-2);border-radius:2px;background:#1b1511;color:var(--ink-dim);font:400 20px/1 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease}',
    '.fh-hud-x:hover{border-color:var(--ember);color:var(--ember)}',
    '.fh-hud-kicker{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:600 12.5px/1.3 var(--f-body);color:var(--brass);letter-spacing:.03em;text-transform:uppercase}',
    '.fh-hud-kicker::before{content:"";width:6px;height:6px;background:var(--ember);transform:rotate(45deg);flex:none}',
    '.fh-hud-task{margin:0;font:400 clamp(24px,3vw,36px)/1.22 var(--f-display);color:var(--ink);overflow-wrap:anywhere;text-wrap:balance}',
    '.fh-hud-actions{margin-top:20px;display:flex;flex-wrap:wrap;gap:10px}',
    '.fh-hud-done{display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:14px 28px;border:1px solid var(--ember);border-radius:2px;background:var(--ember);color:#1a0f08;font:400 18px/1.1 var(--f-display);letter-spacing:.01em;white-space:nowrap;cursor:pointer;box-shadow:0 8px 24px rgba(255,138,61,.22);transition:background-color .15s ease,box-shadow .15s ease,transform .08s ease}',
    '.fh-hud-done:hover{background:#ffa05c;box-shadow:0 8px 28px rgba(255,138,61,.34)}',
    '.fh-hud-done:active{transform:translateY(1px)}',
    '.fh-hud-nextwrap{margin-top:18px}',
    '.fh-hud-nexttitle{margin:0 0 5px;font:600 12px/1.3 var(--f-body);color:var(--mute);letter-spacing:.03em;text-transform:uppercase}',
    '.fh-hud-next{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}',
    '.fh-hud-next li{position:relative;padding-left:14px;font:400 13.5px/1.45 var(--f-body);color:var(--ink-dim);overflow-wrap:anywhere}',
    '.fh-hud-next li::before{content:"";position:absolute;left:2px;top:.62em;width:5px;height:5px;background:var(--line-2);transform:rotate(45deg)}',
    '.fh-hud-progress{margin-top:20px;padding-top:15px;border-top:1px solid var(--line)}',
    '.fh-hud-stagerow{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:7px}',
    '.fh-hud-stagetext{font:600 12.5px/1.3 var(--f-body);color:var(--brass);letter-spacing:.03em;text-transform:uppercase}',
    '.fh-hud-stagepct{font:600 12.5px/1.3 var(--f-body);color:var(--ink-dim);font-variant-numeric:tabular-nums}',
    '.fh-meter{position:relative;height:6px;background:#241c16;overflow:hidden}',
    '.fh-meter > i{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,var(--ember-deep),var(--ember));transition:width .25s ease}',
    '.fh-hud-scales{margin-top:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px 26px}',
    '.fh-scale{min-width:0}',
    '.fh-scale-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:6px}',
    '.fh-scale-title{font:600 13.5px/1.35 var(--f-body);color:var(--ink-dim)}',
    '.fh-scale.is-passed .fh-scale-title{color:var(--ink)}',
    '.fh-scale-nums{flex:none;font:500 12.5px/1.3 var(--f-body);color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.fh-scale.is-complete .fh-scale-nums{color:var(--ok)}',
    '.fh-hud-hint{margin:20px 0 0;text-align:center;font:400 12.5px/1.4 var(--f-body);color:var(--mute)}',
    '@media (max-width:700px){',
    '  .fh-hud{padding:12px}',
    '  .fh-hud-box{padding:18px 15px 16px}',
    '  .fh-hud-task{font-size:24px}',
    '  .fh-hud-done{width:100%;padding:14px 18px}',
    '  .fh-hud-scales{grid-template-columns:1fr;gap:11px}',
    '}',
    '@media (prefers-reduced-motion:no-preference){',
    '  .fh-hud{animation:fh-fade .16s ease-out}',
    '  .fh-sticky{animation:fh-rise .18s ease-out}',
    '}',
    '@keyframes fh-fade{from{opacity:0}to{opacity:1}}',
    '@keyframes fh-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}'
  ].join('\n');

  function injectStyles(){
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ============================================================
     УТИЛИТЫ
     ============================================================ */
  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function setText(n, text){ if (n && n.textContent !== text) n.textContent = text; }
  function norm(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function lsGet(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
  function reducedMotion(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function scrollToEl(target){
    if (!target || typeof target.scrollIntoView !== 'function') return;
    var behavior = reducedMotion() ? 'auto' : 'smooth';
    try { target.scrollIntoView({ behavior: behavior, block: 'start', inline: 'nearest' }); }
    catch (e) { try { target.scrollIntoView(true); } catch (e2) {} }
  }
  function isShown(node){
    if (!node || node.hidden) return false;
    if (node.getClientRects && node.getClientRects().length === 0) return false;
    return true;
  }

  /* ============================================================
     A. МЕНЮ РАЗДЕЛОВ + SCROLLSPY
     ============================================================ */
  var SECTIONS = [
    { key: 'step',     label: 'Шаг',        ids: ['ns-card'] },
    { key: 'cheat',    label: 'Шпаргалка',  ids: ['ch-card'] },
    { key: 'now',      label: 'Сейчас',     ids: ['now'] },
    { key: 'gems',     label: 'Камни',      ids: ['skills-guide'], titles: ['Гайд: умения и поддержки'], open: true },
    { key: 'items',    label: 'Предметы',   ids: ['item-links'], titles: ['Нужные предметы — где купить'], open: true },
    { key: 'tree',     label: 'Дерево',     sels: ['.tv-panel', '#tree'] },
    { key: 'craft',    label: 'Крафт',      ids: ['craft-helper'], titles: ['Помощник в крафте'] },
    { key: 'tips',     label: 'Полезное',   ids: ['tips-panel'],   titles: ['Полезное'] },
    { key: 'farm',     label: 'Фарм',       ids: ['farming-panel'], titles: ['Фарм в эндгейме', 'Фарм'] },
    { key: 'glossary', label: 'Словарь',    ids: ['glossary'],     titles: ['Словарь новичка'] },
    { key: 'journal',  label: 'Журнал',     ids: ['jr-panel'],     titles: ['Журнал'] }
  ];

  function findByHeading(titles){
    var roots = document.querySelectorAll('#slot-footer > *, #slot-aside > *, #slot-tools > *');
    for (var i = 0; i < roots.length; i++){
      var root = roots[i];
      if (!root || !root.querySelector) continue;
      if (root.classList && root.classList.contains('fh-menu')) continue;
      var h = root.querySelector('h2');
      if (!h) continue;
      var t = norm(h.textContent);
      for (var j = 0; j < titles.length; j++){
        if (t === titles[j]) return root;
      }
    }
    return null;
  }

  function findTarget(def){
    var i, node;
    if (def.ids){
      for (i = 0; i < def.ids.length; i++){
        node = document.getElementById(def.ids[i]);
        if (node) return node;
      }
    }
    if (def.sels){
      for (i = 0; i < def.sels.length; i++){
        try { node = document.querySelector(def.sels[i]); } catch (e) { node = null; }
        if (node) return node;
      }
    }
    if (def.titles) return findByHeading(def.titles);
    return null;
  }

  var menuEl = null;
  var chipByKey = {};
  var activeKey = null;

  function buildMenu(){
    var tools = document.getElementById('slot-tools');
    if (!tools || document.getElementById('fh-menu')) { menuEl = document.getElementById('fh-menu'); return; }
    menuEl = el('nav', 'slot-panel fh-menu');
    menuEl.id = 'fh-menu';
    menuEl.setAttribute('aria-label', 'Разделы страницы');
    var lab = el('span', 'fh-menu-label', 'Разделы:');
    lab.setAttribute('aria-hidden', 'true');
    menuEl.appendChild(lab);
    for (var i = 0; i < SECTIONS.length; i++){
      (function(def){
        var chip = el('button', 'fh-chip', def.label);
        chip.type = 'button';
        chip.setAttribute('data-fh-section', def.key);
        chip.hidden = true;
        chip.addEventListener('click', function(){ goToSection(def); });
        chipByKey[def.key] = chip;
        menuEl.appendChild(chip);
      })(SECTIONS[i]);
    }
    tools.insertBefore(menuEl, tools.firstChild);
  }

  function setActive(key){
    if (key === activeKey) return;
    activeKey = key;
    for (var k in chipByKey){
      if (!Object.prototype.hasOwnProperty.call(chipByKey, k)) continue;
      var c = chipByKey[k];
      var on = k === key;
      c.classList.toggle('is-active', on);
      if (on) c.setAttribute('aria-current', 'true');
      else c.removeAttribute('aria-current');
    }
  }

  /* Пин активного раздела после клика по чипу: пока цель наверху и пользователь
     сам не прокрутил страницу — не даём scrollspy перебить подсветку. */
  var pinnedKey = null;
  var lockTarget = null;
  var lockUntil = 0;
  var lastSpyY = 0;
  var spyRaf = 0;

  function spyOffset(){
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    return Math.min(180, Math.max(64, Math.round(vh * 0.16)));
  }

  function goToSection(def){
    var target = findTarget(def);
    if (!isShown(target)) { scheduleSpy(); return; }
    pinnedKey = def.key;
    lockTarget = target;
    lockUntil = Date.now() + 2500;
    setActive(def.key);
    if (def.open && target.querySelector){
      var d = target.querySelector('details');
      if (d && !d.open) d.open = true;
    }
    scrollToEl(target);
  }

  var hasRaf = (typeof window.requestAnimationFrame === 'function');
  function scheduleSpy(){
    if (spyRaf) return;
    if (hasRaf){
      spyRaf = 1;
      spyRaf = window.requestAnimationFrame(runSpy);
    } else {
      spyRaf = setTimeout(runSpy, 16);
    }
  }

  function collectVisibleTargets(){
    var items = [];
    for (var i = 0; i < SECTIONS.length; i++){
      var def = SECTIONS[i];
      var target = findTarget(def);
      var shown = isShown(target);
      var chip = chipByKey[def.key];
      if (chip && chip.hidden === shown) chip.hidden = !shown;
      if (!shown) continue;
      var r = target.getBoundingClientRect();
      items.push({ key: def.key, idx: i, top: r.top, bottom: r.bottom, el: target });
    }
    return items;
  }

  function runSpy(){
    spyRaf = 0;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    var now = Date.now();

    if (lockTarget){
      var lr = lockTarget.getBoundingClientRect ? lockTarget.getBoundingClientRect() : null;
      if (lr && lr.bottom > 0 && lr.top <= spyOffset() + 60){
        /* цель доехала — снимаем блокировку, пин остаётся до ручной прокрутки */
        lockTarget = null;
        lastSpyY = y;
        scheduleSpy();
        return;
      }
      if (now < lockUntil){ lastSpyY = y; return; }
      lockTarget = null;
    }

    if (pinnedKey && Math.abs(y - lastSpyY) > 2) pinnedKey = null;
    lastSpyY = y;

    var items = collectVisibleTargets();

    if (pinnedKey){
      var pin = null;
      for (var p = 0; p < items.length; p++) if (items[p].key === pinnedKey) { pin = items[p]; break; }
      if (pin && pin.top <= spyOffset() + 40 && pin.bottom > 0){ setActive(pinnedKey); return; }
      pinnedKey = null;
    }

    if (!items.length) return;

    var visible = [];
    for (var v = 0; v < items.length; v++){
      if (items[v].bottom > 0 && items[v].top < vh) visible.push(items[v]);
    }
    if (!visible.length) return; /* в промежутке между разделами — не дёргаем подсветку */

    var passed = [];
    for (var q = 0; q < visible.length; q++){
      if (visible[q].top <= spyOffset()) passed.push(visible[q]);
    }
    if (!passed.length){
      var first = visible[0];
      for (var f = 1; f < visible.length; f++) if (visible[f].top < first.top) first = visible[f];
      setActive(first.key);
      return;
    }
    var best = passed[0];
    for (var b = 1; b < passed.length; b++){
      var it = passed[b];
      if (it.top > best.top + 12) best = it;
      else if (Math.abs(it.top - best.top) <= 12 && it.idx < best.idx) best = it;
    }
    setActive(best.key);
  }

  /* ============================================================
     B. ЛИПКАЯ ПОЛОСА «СЕЙЧАС» + КОНТЕНТ
     ============================================================ */
  var stickyEl = null, stickyMeta = null, stickyTask = null, stickyCheck = null;
  var stickyShown = false;
  var cardEl = null, cardIO = null;

  function buildSticky(){
    if (stickyEl) return;
    stickyEl = el('div', 'fh-sticky');
    stickyEl.id = 'fh-sticky';
    stickyEl.hidden = true;
    stickyEl.setAttribute('role', 'region');
    stickyEl.setAttribute('aria-label', 'Текущий шаг');

    var text = el('div', 'fh-sticky-text');
    stickyMeta = el('p', 'fh-sticky-meta', '');
    stickyMeta.id = 'fh-sticky-meta';
    stickyTask = el('p', 'fh-sticky-task', '');
    stickyTask.id = 'fh-sticky-task';
    text.appendChild(stickyMeta);
    text.appendChild(stickyTask);

    var actions = el('div', 'fh-sticky-actions');
    stickyCheck = el('button', 'fh-sticky-check', '✓');
    stickyCheck.type = 'button';
    stickyCheck.id = 'fh-sticky-check';
    stickyCheck.setAttribute('aria-label', 'Отметить следующий шаг');
    stickyCheck.title = 'Отметить следующий шаг';
    stickyCheck.addEventListener('click', completeNext);

    var up = el('button', 'fh-sticky-up', '↑ К шагу');
    up.type = 'button';
    up.id = 'fh-sticky-up';
    up.addEventListener('click', function(){
      var card = document.getElementById('ns-card');
      if (!card) return;
      pinnedKey = 'step';
      lockTarget = card;
      lockUntil = Date.now() + 2500;
      setActive('step');
      scrollToEl(card);
    });

    actions.appendChild(stickyCheck);
    actions.appendChild(up);
    stickyEl.appendChild(text);
    stickyEl.appendChild(actions);
    document.body.appendChild(stickyEl);
  }

  function isModalOpen(){
    var bds = document.querySelectorAll('.bm-backdrop');
    for (var i = 0; i < bds.length; i++){
      if (!bds[i].hidden && bds[i].getClientRects().length > 0) return true;
    }
    return false;
  }

  function cardIsAbove(){
    var card = document.getElementById('ns-card');
    if (!card || !isShown(card)) return false;
    var r = card.getBoundingClientRect();
    if (r.height <= 0) return false;
    return r.bottom <= 0;
  }

  function updateSticky(){
    if (!stickyEl) return;
    var show = !hudOpen && !isModalOpen() && cardIsAbove();
    if (show === stickyShown && stickyEl.hidden === !show) return;
    stickyShown = show;
    stickyEl.hidden = !show;
    /* примечание: при показе анимация перезапускается, т.к. узел снова display:flex */
  }

  function initCardObserver(){
    cardEl = document.getElementById('ns-card');
    if (cardIO){ cardIO.disconnect(); cardIO = null; }
    if (!cardEl || typeof IntersectionObserver !== 'function') return;
    cardIO = new IntersectionObserver(function(){ updateSticky(); }, { threshold: 0 });
    cardIO.observe(cardEl);
  }

  /* ============================================================
     D. РЕЖИМ «В ИГРЕ» (ФОКУС-HUD)
     ============================================================ */
  var hudEl = null, hudBox = null, hudMeta = null, hudTask = null, hudDone = null;
  var hudNextWrap = null, hudNext = null, hudStageText = null, hudStagePct = null, hudStageMeter = null;
  var hudScales = null;
  var hudOpen = false;
  var lastFocus = null;
  var prevHtmlOverflow = '';

  function buildHud(){
    if (hudEl) return;
    var layer = document.getElementById('slot-layer') || document.body;
    hudEl = el('div', 'fh-hud');
    hudEl.id = 'fh-hud';
    hudEl.hidden = true;
    hudEl.setAttribute('role', 'dialog');
    hudEl.setAttribute('aria-modal', 'true');
    hudEl.setAttribute('aria-label', 'Режим «В игре»');
    hudEl.tabIndex = -1;

    hudBox = el('div', 'fh-hud-box');

    var top = el('div', 'fh-hud-top');
    hudMeta = el('p', 'fh-hud-meta', '');
    hudMeta.id = 'fh-hud-meta';
    var xBtn = el('button', 'fh-hud-x', '×');
    xBtn.type = 'button';
    xBtn.setAttribute('aria-label', 'Закрыть режим «В игре»');
    xBtn.addEventListener('click', closeHud);
    top.appendChild(hudMeta);
    top.appendChild(xBtn);

    var kicker = el('p', 'fh-hud-kicker', 'Следующий шаг');

    hudTask = el('p', 'fh-hud-task', '');
    hudTask.id = 'fh-hud-task';

    var actions = el('div', 'fh-hud-actions');
    hudDone = el('button', 'fh-hud-done');
    hudDone.type = 'button';
    hudDone.id = 'fh-hud-done';
    var mark = el('span', '', '✓');
    mark.setAttribute('aria-hidden', 'true');
    hudDone.appendChild(mark);
    hudDone.appendChild(el('span', '', 'Сделал'));
    hudDone.addEventListener('click', completeNext);
    actions.appendChild(hudDone);

    hudNextWrap = el('div', 'fh-hud-nextwrap');
    hudNextWrap.id = 'fh-hud-nextwrap';
    hudNextWrap.hidden = true;
    var nextTitle = el('p', 'fh-hud-nexttitle', 'Дальше в этапе');
    hudNext = el('ul', 'fh-hud-next');
    hudNext.id = 'fh-hud-next';
    hudNextWrap.appendChild(nextTitle);
    hudNextWrap.appendChild(hudNext);

    var prog = el('div', 'fh-hud-progress');
    var stageRow = el('div', 'fh-hud-stagerow');
    hudStageText = el('span', 'fh-hud-stagetext', 'в этапе: 0 / 0');
    hudStageText.id = 'fh-hud-stagetext';
    hudStagePct = el('span', 'fh-hud-stagepct', '0%');
    hudStagePct.id = 'fh-hud-stagepct';
    stageRow.appendChild(hudStageText);
    stageRow.appendChild(hudStagePct);
    hudStageMeter = el('div', 'fh-meter');
    hudStageMeter.setAttribute('role', 'progressbar');
    hudStageMeter.setAttribute('aria-valuemin', '0');
    hudStageMeter.setAttribute('aria-valuemax', '100');
    hudStageMeter.setAttribute('aria-valuenow', '0');
    hudStageMeter.setAttribute('aria-label', 'Прогресс текущего этапа');
    var stageFill = el('i');
    hudStageMeter.appendChild(stageFill);
    hudStageMeter.__fill = stageFill;
    prog.appendChild(stageRow);
    prog.appendChild(hudStageMeter);

    hudScales = el('div', 'fh-hud-scales');
    hudScales.id = 'fh-hud-scales';

    var hint = el('p', 'fh-hud-hint', 'F или Esc — закрыть');
    hint.id = 'fh-hud-hint';

    hudBox.appendChild(top);
    hudBox.appendChild(kicker);
    hudBox.appendChild(hudTask);
    hudBox.appendChild(actions);
    hudBox.appendChild(hudNextWrap);
    hudBox.appendChild(prog);
    hudBox.appendChild(hudScales);
    hudBox.appendChild(hint);

    hudEl.appendChild(hudBox);
    hudEl.addEventListener('click', function(e){ if (e.target === hudEl) closeHud(); });
    layer.appendChild(hudEl);
  }

  function openHud(){
    if (hudOpen || !hudEl) return;
    hudOpen = true;
    refreshContent();
    hudEl.hidden = false;
    prevHtmlOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    updateHudButton();
    updateSticky();
    lastFocus = document.activeElement;
    try {
      if (hudDone && !hudDone.hidden) hudDone.focus({ preventScroll: true });
      else hudBox.focus({ preventScroll: true });
    } catch (e) {}
  }

  function closeHud(){
    if (!hudOpen) return;
    hudOpen = false;
    if (hudEl) hudEl.hidden = true;
    document.documentElement.style.overflow = prevHtmlOverflow || '';
    prevHtmlOverflow = '';
    updateHudButton();
    updateSticky();
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function'){
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocus = null;
  }

  function toggleHud(){
    if (hudOpen) closeHud(); else openHud();
  }

  function completeNext(){
    var nt = null;
    if (typeof B.nextTask === 'function'){ try { nt = B.nextTask(); } catch (e) {} }
    if (!nt || !nt.task || typeof B.toggleTask !== 'function') return;
    B.toggleTask(nt.task.id);
  }

  /* ============================================================
     ДАННЫЕ: СЛЕДУЮЩИЙ ШАГ, ЭТАП, ШКАЛЫ
     ============================================================ */
  function normalizeMilestones(raw){
    if (!Array.isArray(raw)) return [];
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
      out.push({ uid: n === 1 ? key : key + '#' + n, threshold: th, title: title });
    }
    return out;
  }

  function stageStats(stage, doneMap){
    var tasks = (stage && stage.tasks) || [];
    var total = tasks.length, done = 0;
    for (var i = 0; i < total; i++){
      if (tasks[i] && doneMap[tasks[i].id]) done++;
    }
    return { done: done, total: total };
  }

  function computeScale(def, stages, doneMap){
    var total = 0, count = 0;
    for (var i = 0; i < stages.length; i++){
      var s = stages[i];
      if (!s || !(+s.from < def.threshold)) continue;
      var tasks = s.tasks || [];
      for (var j = 0; j < tasks.length; j++){
        total++;
        if (tasks[j] && doneMap[tasks[j].id]) count++;
      }
    }
    var complete = total > 0 && count === total;
    var pct = complete ? 100 : (total ? Math.min(99, Math.round(count / total * 100)) : 0);
    return { count: count, total: total, pct: pct, complete: complete };
  }

  function renderHudScales(raw, stages, doneMap, level){
    if (!hudScales) return;
    var defs = normalizeMilestones(raw);
    hudScales.innerHTML = '';
    if (!defs.length){ hudScales.hidden = true; return; }
    hudScales.hidden = false;
    for (var i = 0; i < defs.length; i++){
      var def = defs[i];
      var sc = computeScale(def, stages, doneMap);
      var passed = level >= def.threshold;
      var row = el('div', 'fh-scale' + (passed ? ' is-passed' : '') + (sc.complete ? ' is-complete' : ''));
      row.setAttribute('data-fh-scale', def.uid);
      var head = el('div', 'fh-scale-head');
      head.appendChild(el('span', 'fh-scale-title', def.title));
      head.appendChild(el('span', 'fh-scale-nums', sc.count + ' / ' + sc.total + ' · ' + sc.pct + '%'));
      var meter = el('div', 'fh-meter');
      meter.setAttribute('role', 'progressbar');
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '100');
      meter.setAttribute('aria-valuenow', String(sc.pct));
      meter.setAttribute('aria-label', 'Прогресс: ' + def.title);
      var fill = el('i');
      fill.style.width = sc.pct + '%';
      meter.appendChild(fill);
      row.appendChild(head);
      row.appendChild(meter);
      hudScales.appendChild(row);
    }
  }

  function getModel(){
    var data = {}, state = {};
    try { data = (typeof B.getData === 'function' ? B.getData() : null) || {}; } catch (e) { data = {}; }
    try { state = (typeof B.getState === 'function' ? B.getState() : null) || {}; } catch (e) { state = {}; }
    var stages = Array.isArray(data.STAGES) ? data.STAGES : [];
    var doneMap = (state.done && typeof state.done === 'object') ? state.done : {};
    var level = +state.level || 1;

    var cur = null;
    if (typeof B.currentStage === 'function'){ try { cur = B.currentStage(); } catch (e) { cur = null; } }
    if (!cur && stages.length){
      for (var i = 0; i < stages.length; i++){
        var s = stages[i];
        if (level >= s.from && level <= s.to){ cur = s; break; }
      }
      if (!cur){
        cur = stages[0];
        for (var j = 0; j < stages.length; j++) if (stages[j].from <= level) cur = stages[j];
      }
    }

    var nt = null;
    if (typeof B.nextTask === 'function'){ try { nt = B.nextTask(); } catch (e) { nt = null; } }
    return { data: data, stages: stages, doneMap: doneMap, level: level, cur: cur, nt: nt };
  }

  function refreshContent(){
    var m = getModel();
    var hasTask = !!(m.nt && m.nt.task);
    var taskText = hasTask ? String(m.nt.task.text) : 'Всё отмечено — билд собран';
    var act = m.cur && m.cur.act ? String(m.cur.act) : '';
    var stageTitle = m.cur && m.cur.title ? String(m.cur.title) : '';

    /* --- липкая полоса --- */
    setText(stickyMeta, 'Ур. ' + m.level + (act ? ' · ' + act : ''));
    setText(stickyTask, taskText);
    if (stickyCheck){
      stickyCheck.hidden = !hasTask;
      stickyCheck.disabled = !hasTask;
      stickyCheck.title = hasTask ? 'Отметить следующий шаг' : 'Все шаги отмечены';
    }

    /* --- HUD --- */
    var hudMetaParts = ['Ур. ' + m.level];
    if (act) hudMetaParts.push(act);
    if (stageTitle) hudMetaParts.push(stageTitle);
    setText(hudMeta, hudMetaParts.join(' · '));
    setText(hudTask, taskText);
    if (hudDone){
      hudDone.hidden = !hasTask;
      hudDone.disabled = !hasTask;
    }

    /* следующие неотмеченные задачи этапа (без чекбоксов) */
    if (hudNext && hudNextWrap){
      var listStage = (m.nt && m.nt.stage) ? m.nt.stage : m.cur;
      var listTasks = (listStage && listStage.tasks) || [];
      var nextItems = [];
      for (var i = 0; i < listTasks.length && nextItems.length < 3; i++){
        var t = listTasks[i];
        if (!t) continue;
        if (m.doneMap[t.id]) continue;
        if (hasTask && t.id === m.nt.task.id) continue;
        nextItems.push(String(t.text));
      }
      hudNext.innerHTML = '';
      for (var k = 0; k < nextItems.length; k++){
        hudNext.appendChild(el('li', '', nextItems[k]));
      }
      hudNextWrap.hidden = nextItems.length === 0;
    }

    /* полоса «в этапе: done/total» */
    var st = m.cur || (m.nt && m.nt.stage) || null;
    var stats = stageStats(st, m.doneMap);
    var stagePct = stats.total ? Math.round(stats.done / stats.total * 100) : 0;
    setText(hudStageText, 'в этапе: ' + stats.done + '/' + stats.total);
    setText(hudStagePct, stagePct + '%');
    if (hudStageMeter){
      hudStageMeter.setAttribute('aria-valuenow', String(stagePct));
      hudStageMeter.setAttribute('aria-valuetext', stats.done + ' из ' + stats.total + ', ' + stagePct + '%');
      if (hudStageMeter.__fill) hudStageMeter.__fill.style.width = stagePct + '%';
    }

    /* шкалы по MILESTONES */
    renderHudScales(m.data.MILESTONES, m.stages, m.doneMap, m.level);
  }

  /* ============================================================
     C. РЕЖИМ «КОМПАКТНО» + КНОПКИ В .ux-bar
     ============================================================ */
  var compactBtn = null, gameBtn = null;
  var uxWatchMO = null, uxWatchTimer = null;
  var modalMOs = [];

  function updateCompactButton(){
    var on = document.body.classList.contains('compact-mode');
    var b = document.getElementById('fh-compact-btn');
    if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function updateHudButton(){
    var b = document.getElementById('fh-game-btn');
    if (b) b.setAttribute('aria-pressed', hudOpen ? 'true' : 'false');
  }

  function applyCompact(on, persist){
    on = !!on;
    document.body.classList.toggle('compact-mode', on);
    if (persist) lsSet(COMPACT_KEY, on ? '1' : '0');
    updateCompactButton();
    /* сбрасываем пин и пересчитываем видимые разделы/полосу */
    pinnedKey = null;
    lockTarget = null;
    collectVisibleTargets();
    scheduleSpy();
    updateSticky();
  }

  function ensureUxButtons(){
    var bar = document.querySelector('#slot-tools .ux-bar') || document.querySelector('.ux-bar');
    if (!bar) return false;
    var cBtn = document.getElementById('fh-compact-btn');
    if (!cBtn){
      cBtn = el('button', 'ux-btn', 'Компактно');
      cBtn.type = 'button';
      cBtn.id = 'fh-compact-btn';
      cBtn.title = 'Скрыть боковые панели, подвал и 3D-фон';
      cBtn.setAttribute('aria-pressed', document.body.classList.contains('compact-mode') ? 'true' : 'false');
      cBtn.addEventListener('click', function(){
        applyCompact(!document.body.classList.contains('compact-mode'), true);
      });
      bar.appendChild(cBtn);
    }
    compactBtn = cBtn;

    var gBtn = document.getElementById('fh-game-btn');
    if (!gBtn){
      gBtn = el('button', 'ux-btn', 'В игре (F)');
      gBtn.type = 'button';
      gBtn.id = 'fh-game-btn';
      gBtn.title = 'Полноэкранная подсказка: следующий шаг (клавиша F)';
      gBtn.setAttribute('aria-pressed', hudOpen ? 'true' : 'false');
      gBtn.addEventListener('click', function(){ toggleHud(); });
      bar.appendChild(gBtn);
    }
    gameBtn = gBtn;
    return true;
  }

  function watchUxBar(){
    if (ensureUxButtons()) return;
    var tools = document.getElementById('slot-tools');
    if (tools && typeof MutationObserver === 'function'){
      try {
        uxWatchMO = new MutationObserver(function(){
          if (ensureUxButtons() && uxWatchMO){ uxWatchMO.disconnect(); uxWatchMO = null; }
        });
        uxWatchMO.observe(tools, { childList: true, subtree: true });
      } catch (e) {}
    }
    var tries = 0;
    uxWatchTimer = setInterval(function(){
      tries++;
      if (ensureUxButtons() || tries > 40){
        clearInterval(uxWatchTimer);
        uxWatchTimer = null;
        if (uxWatchMO){ uxWatchMO.disconnect(); uxWatchMO = null; }
      }
    }, 150);
  }

  function watchModals(){
    if (typeof MutationObserver !== 'function') return;
    var bds = document.querySelectorAll('.bm-backdrop');
    for (var i = 0; i < bds.length; i++){
      var bd = bds[i];
      if (bd.__fhWatched) continue;
      bd.__fhWatched = true;
      try {
        var mo = new MutationObserver(function(){ updateSticky(); });
        mo.observe(bd, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
        modalMOs.push(mo);
      } catch (e) {}
    }
  }

  /* ============================================================
     СОБЫТИЯ
     ============================================================ */
  function isEditableTarget(t){
    if (!t || t === document || t === window) return false;
    var tag = (t.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (t.isContentEditable) return true;
    if (t.closest && t.closest('[contenteditable=""],[contenteditable="true"]')) return true;
    return false;
  }

  var scrollRaf = 0;
  function onScroll(){
    if (scrollRaf) return;
    scrollRaf = window.requestAnimationFrame(function(){
      scrollRaf = 0;
      updateSticky();
      scheduleSpy();
    });
  }

  function releasePin(){
    pinnedKey = null;
    lockTarget = null;
  }

  function wireGlobal(){
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function(){
      updateSticky();
      scheduleSpy();
    });

    /* пользователь сам начал крутить — снимаем пин/блокировку после клика по чипу */
    window.addEventListener('wheel', releasePin, { passive: true });
    window.addEventListener('touchstart', releasePin, { passive: true });
    document.addEventListener('pointerdown', function(e){
      var t = e.target;
      if (t && t.closest && t.closest('.fh-chip')) return;
      releasePin();
    }, true);
    document.addEventListener('keydown', function(e){
      var k = e.key || '';
      if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'PageDown' || k === 'PageUp' || k === 'Home' || k === 'End' || k === ' ' || k === 'Spacebar'){
        if (!isEditableTarget(e.target)) releasePin();
      }
    }, true);

    document.addEventListener('keydown', function(e){
      if (e.defaultPrevented) return;
      var key = e.key || '';
      if (key === 'Escape' || key === 'Esc'){
        if (hudOpen && !isModalOpen()) closeHud();
        return;
      }
      if (key === 'f' || key === 'F' || e.code === 'KeyF'){
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (isEditableTarget(e.target)) return;
        if (isModalOpen()) return;
        if (e.repeat) return;
        e.preventDefault();
        toggleHud();
      }
    });

    document.addEventListener('click', function(){
      /* после кликов по любым кнопкам (шрифт, свернуть этапы и т.п.) пересчитать раскладку */
      window.setTimeout(function(){ updateSticky(); scheduleSpy(); }, 30);
    }, true);
  }

  function onRender(){
    watchModals();
    if (document.getElementById('ns-card') !== cardEl) initCardObserver();
    refreshContent();
    updateSticky();
    scheduleSpy();
  }
  function onBuild(){
    refreshContent();
    updateSticky();
    scheduleSpy();
  }

  /* ============================================================
     ИНИЦИАЛИЗАЦИЯ
     ============================================================ */
  var mounted = false;
  function init(){
    if (mounted) return;
    if (!document.body) return;
    mounted = true;

    injectStyles();
    buildMenu();
    buildSticky();
    buildHud();
    ensureUxButtons();
    watchUxBar();
    wireGlobal();

    /* сохранённый компактный режим — до первого расчёта */
    if (lsGet(COMPACT_KEY) === '1') document.body.classList.add('compact-mode');
    updateCompactButton();
    updateHudButton();

    watchModals();
    refreshContent();
    initCardObserver();

    if (typeof B.on === 'function'){
      B.on('render', onRender);
      B.on('build', onBuild);
    }

    updateSticky();
    runSpy();
    scheduleSpy();

    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function'){
      document.fonts.ready.then(function(){ updateSticky(); scheduleSpy(); });
    }

    /* отладочный/сервисный API для тестов и других плагинов */
    window.BuildFocusHud = {
      refresh: function(){ refreshContent(); updateSticky(); runSpy(); },
      openHud: openHud,
      closeHud: closeHud,
      toggleHud: toggleHud,
      isHudOpen: function(){ return hudOpen; },
      setCompact: function(on){ applyCompact(!!on, true); },
      isCompact: function(){ return document.body.classList.contains('compact-mode'); },
      goTo: function(key){
        for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].key === key) { goToSection(SECTIONS[i]); return true; }
        return false;
      },
      sections: SECTIONS.map(function(s){ return { key: s.key, label: s.label }; })
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
