/* features/farming.js — панель «Фарм в эндгейме» для трекера «Дуэлянт — журнал прокачки».
 *
 * Показывает способы фарма активного билда из BuildApp.getData().FARMING
 * (верхнее поле билда: массив [{title, tag, text, needs}]).
 * Монтируется в #slot-footer (appendChild) как .slot-panel после «Полезное»
 * и перед «Словарь новичка». Если FARMING пуст — панель скрыта.
 * Стили встроены, внешних зависимостей нет. Подключается после app.js.
 */
(function () {
  'use strict';

  var doc = document;
  var App = window.BuildApp;
  var PANEL_ID = 'farming-panel';
  var STYLE_ID = 'farming-styles';
  var MAX_ITEMS = 12;

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.fm-panel .sec-head{margin-bottom:6px}',
    '.fm-panel .fm-lead{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.5;max-width:78ch}',
    '.fm-panel .fm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch}',
    '.fm-panel .fm-card{position:relative;min-width:0;padding:15px 16px 15px 18px;border:1px solid var(--line);border-radius:4px;background:linear-gradient(180deg,#1a1410 0%,#17120e 100%);box-shadow:inset 0 1px 0 rgba(255,228,196,.03);overflow-wrap:anywhere;transition:border-color .2s ease,box-shadow .25s ease}',
    '.fm-panel .fm-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;border-radius:4px 0 0 4px;background:linear-gradient(180deg,var(--ember) 0%,rgba(217,98,31,.45) 55%,rgba(217,98,31,.12) 100%)}',
    '.fm-panel .fm-card:only-child{grid-column:1 / -1}',
    '.fm-panel .fm-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}',
    '.fm-panel .fm-title{margin:0;font:400 16.5px/1.25 var(--f-display);letter-spacing:.01em;color:var(--ink);min-width:0}',
    '.fm-panel .fm-tag{display:inline-block;max-width:100%;padding:1px 7px;border:1px solid rgba(217,178,106,.55);border-radius:2px;background:rgba(217,178,106,.09);color:var(--brass);font:500 11.5px/1.65 var(--f-body);white-space:normal}',
    '.fm-panel .fm-text{margin:8px 0 0;color:var(--ink-dim);font-size:14px;line-height:1.5}',
    '.fm-panel .fm-needs{margin:10px 0 0;padding-top:9px;border-top:1px dashed var(--line);color:var(--mute);font-size:13px;line-height:1.45}',
    '.fm-panel .fm-needs b{color:var(--ink-dim);font-weight:600}',
    '@media (hover:hover) and (pointer:fine){.fm-panel .fm-card:hover{border-color:var(--line-2);box-shadow:inset 0 1px 0 rgba(255,228,196,.03),0 10px 24px -18px rgba(255,138,61,.45)}}',
    '@media (max-width:900px){.fm-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:760px){.fm-panel .fm-grid{grid-template-columns:1fr}}'
  ].join('\n');

  function injectStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  /* ======================= РАЗМЕТКА ======================= */
  var panel = null;
  var grid = null;
  var lastSig = null;

  function buildShell() {
    panel = doc.createElement('section');
    panel.className = 'slot-panel fm-panel';
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', 'farming-title');
    panel.hidden = true;

    var head = doc.createElement('div');
    head.className = 'sec-head';
    var h2 = doc.createElement('h2');
    h2.id = 'farming-title';
    h2.textContent = 'Фарм в эндгейме';
    var meta = doc.createElement('span');
    meta.className = 'meta';
    meta.textContent = 'способы под этот билд';
    head.appendChild(h2);
    head.appendChild(meta);

    var lead = doc.createElement('p');
    lead.className = 'fm-lead';
    lead.textContent = 'Актуальные способы фарма в 1.0 — выбирай под свой темп и бюджет.';

    grid = doc.createElement('div');
    grid.className = 'fm-grid';

    panel.appendChild(head);
    panel.appendChild(lead);
    panel.appendChild(grid);
    return panel;
  }

  function cleanList(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    raw.forEach(function (item) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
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
    if (out.length > MAX_ITEMS) out = out.slice(0, MAX_ITEMS);
    return out;
  }

  function makeCard(item, index) {
    var card = doc.createElement('article');
    card.className = 'fm-card';

    var head = doc.createElement('div');
    head.className = 'fm-head';

    var title = doc.createElement('h3');
    title.className = 'fm-title';
    title.id = 'fm-card-title-' + index;
    title.textContent = item.title;
    card.setAttribute('aria-labelledby', title.id);
    head.appendChild(title);

    if (item.tag) {
      var tag = doc.createElement('span');
      tag.className = 'fm-tag';
      tag.textContent = item.tag;
      head.appendChild(tag);
    }
    card.appendChild(head);

    var text = doc.createElement('p');
    text.className = 'fm-text';
    text.textContent = item.text;
    card.appendChild(text);

    if (item.needs) {
      var needs = doc.createElement('p');
      needs.className = 'fm-needs';
      var label = doc.createElement('b');
      label.textContent = 'Что нужно:';
      needs.appendChild(label);
      needs.appendChild(doc.createTextNode(' ' + item.needs));
      card.appendChild(needs);
    }
    return card;
  }

  function readFarming() {
    if (!App || typeof App.getData !== 'function') return [];
    var data = null;
    try { data = App.getData(); } catch (e) { data = null; }
    if (!data) return [];
    return cleanList(data.FARMING);
  }

  function apply() {
    if (!panel || !grid) return;
    var list = readFarming();
    var sig = JSON.stringify(list);
    if (sig === lastSig) {
      panel.hidden = !list.length;
      return;
    }
    lastSig = sig;

    while (grid.firstChild) grid.removeChild(grid.firstChild);

    if (!list.length) {
      panel.hidden = true;
      return;
    }
    list.forEach(function (item, i) {
      grid.appendChild(makeCard(item, i));
    });
    panel.hidden = false;
  }

  function mount() {
    if (doc.getElementById(PANEL_ID)) return;
    var slot = doc.getElementById('slot-footer');
    if (!slot) return;
    slot.appendChild(buildShell());
    window.BuildFarming = { panel: panel, refresh: apply };
  }

  function init() {
    injectStyle();
    mount();
    if (!panel) return;
    if (App && typeof App.on === 'function') {
      App.on('render', apply);
      App.on('build', apply);
    }
    apply();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
