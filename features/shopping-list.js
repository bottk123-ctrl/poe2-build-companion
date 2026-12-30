/* features/shopping-list.js — панель «Копилка и план покупок» для трекера PoE 2.
 *
 * Монтируется в #slot-footer (appendChild) как .slot-panel.
 * У каждого билда свой список целей в localStorage (poe2-shopping-v1):
 *   { "<buildId>": { items: [{ id, title, note, price, cur, saved, done }] } }
 * При первом открытии билда список собирается из BuildApp.getData().STAGES[*].SHOP.
 * cur: 'div' — Божественные сферы (дивы), 'ex' — Сферы возвышения (экзальты).
 * Стили встроены, сетевых запросов нет. Подключается после app.js.
 */
(function () {
  'use strict';

  var doc = document;
  var STORAGE_KEY = 'poe2-shopping-v1';
  var STYLE_ID = 'shopping-list-styles';
  var PANEL_ID = 'shopping-panel';
  var TITLE_ID = 'shopping-title';
  var SAVE_DELAY = 200;
  var NOTE_MAX = 140;
  var RESET_CONFIRM = 'Вернуть стандартный список покупок? Введённые цены и накопления сбросятся.';
  var EMPTY_TEXT = 'Список пуст — добавь цель ниже или нажми „Сбросить к списку из билда“';

  if (doc.getElementById(PANEL_ID) || doc.getElementById(STYLE_ID)) return;

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.shop-panel{position:relative;overflow:hidden}',
    '.shop-panel::before{content:"";position:absolute;top:0;left:0;width:130px;height:2px;background:linear-gradient(90deg,var(--ember),transparent);pointer-events:none}',
    '.shop-panel .sec-head{margin-bottom:10px}',
    '.shop-panel .sec-head .meta{white-space:normal}',

    /* сводка */
    '.shop-summary{margin:0 0 12px;padding:11px 13px 12px;border:1px solid var(--line);border-left:2px solid var(--ember);border-radius:3px;background:linear-gradient(180deg,rgba(255,138,61,.075),rgba(255,138,61,.015) 70%,#15100d)}',
    '.shop-sum-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;margin-bottom:8px}',
    '.shop-counts{margin:0;font-size:14.5px;line-height:1.35;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}',
    '.shop-reset.reset{margin-top:0;padding:5px 9px;font-size:12px;line-height:1.3;color:var(--ink-dim);border:1px solid var(--line-2);background:none;white-space:normal;text-align:left}',
    '.shop-reset.reset:hover{color:#f0b3a5;border-color:#6b3a2c}',
    '.shop-meter{height:7px;margin:0 0 10px}',
    '.shop-meter.ok > i{background:linear-gradient(90deg,#5f8a45,var(--ok))}',
    '.shop-totals{display:flex;flex-wrap:wrap;gap:4px 18px;margin:0}',
    '.shop-total{min-width:0;font-size:13px;line-height:1.45;color:var(--ink-dim);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}',
    '.shop-total-k{color:var(--mute)}',
    '.shop-total-v{color:var(--ink);font-weight:600}',
    '.shop-total--left .shop-total-v{color:var(--brass)}',

    /* список целей */
    '.shop-list{border:1px solid var(--line);border-radius:3px;background:#15100d;overflow:hidden}',
    '.shop-list:empty{display:none}',
    '.shop-item{display:grid;grid-template-columns:17px minmax(0,1fr) 26px;gap:8px 10px;align-items:start;padding:10px 11px;border-top:1px solid var(--line);transition:background-color .15s ease}',
    '.shop-item:first-child{border-top:0}',
    '.shop-item:hover{background:rgba(255,255,255,.022)}',
    '.shop-item.is-done{background:rgba(143,191,106,.035)}',
    '.shop-item.is-done:hover{background:rgba(143,191,106,.055)}',
    '.shop-main{display:grid;grid-template-columns:minmax(0,1fr) 156px 92px 78px;gap:10px;align-items:start;min-width:0}',
    '.shop-info{min-width:0}',
    '.shop-title{font-weight:600;font-size:14.5px;line-height:1.38;color:var(--ink);overflow-wrap:anywhere}',
    '.shop-note{margin-top:2px;color:var(--mute);font-size:13px;line-height:1.42;overflow-wrap:anywhere}',
    '.shop-item.is-done .shop-title{color:var(--mute);text-decoration:line-through;text-decoration-color:rgba(190,150,110,.5)}',
    '.shop-item.is-done .shop-note{opacity:.68}',
    '.shop-item.is-done .shop-price,.shop-item.is-done .shop-saved,.shop-item.is-done .shop-prog{opacity:.78}',
    '.shop-item.is-done:focus-within .shop-price,.shop-item.is-done:focus-within .shop-saved,.shop-item.is-done:focus-within .shop-prog{opacity:1}',

    /* чекбокс «куплено» */
    '.shop-check{position:relative;display:block;width:17px;height:17px;margin:2px 0 0;cursor:pointer}',
    '.shop-check input{position:absolute;top:0;left:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;z-index:1}',
    '.shop-check .box{display:block;width:17px;height:17px;border:1.5px solid #5b4a39;background:#110d0a;position:relative;transition:border-color .18s ease,background-color .18s ease,box-shadow .2s ease}',
    '.shop-check:hover .box{border-color:#8a6a45;box-shadow:0 0 12px -4px rgba(255,138,61,.4)}',
    '.shop-check input:checked + .box{background:var(--ember);border-color:var(--ember);box-shadow:0 0 14px -2px rgba(255,138,61,.55)}',
    '.shop-check input:checked + .box::after{content:"";position:absolute;left:4px;top:0;width:6px;height:11px;border:solid #14100d;border-width:0 2.5px 2.5px 0;transform:rotate(40deg)}',
    '.shop-check input:focus-visible + .box{outline:2px solid var(--ember);outline-offset:2px}',

    /* поля цели */
    '.shop-field{display:flex;flex-direction:column;min-width:0}',
    '.shop-field-label{display:block;margin:0 0 4px;font-size:11px;line-height:1.25;color:var(--mute);letter-spacing:.02em;white-space:nowrap}',
    '.shop-input,.shop-select{width:100%;height:31px;min-width:0;padding:4px 8px;border:1px solid var(--line-2);border-radius:2px;background:#100c09;color:var(--ink);font:500 13px/1.2 var(--f-body);font-variant-numeric:tabular-nums;caret-color:var(--ember);outline:none}',
    '.shop-input{appearance:textfield;-moz-appearance:textfield}',
    '.shop-input::-webkit-outer-spin-button,.shop-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.shop-input::placeholder{color:var(--mute);opacity:.65}',
    '.shop-input:hover,.shop-select:hover{border-color:#5c4937}',
    '.shop-input:focus,.shop-select:focus{border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.16);outline:none}',
    '.shop-select{appearance:none;-webkit-appearance:none;padding-right:21px;cursor:pointer;text-overflow:ellipsis;background-image:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%229%22 height=%226%22 viewBox=%220 0 9 6%22%3E%3Cpath d=%22M1 1l3.5 3.5L8 1%22 fill=%22none%22 stroke=%22%23b9aa96%22 stroke-width=%221.5%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 6px center}',
    '.shop-select option{background:#17110d;color:var(--ink)}',
    '.shop-price-box{display:flex;align-items:center;gap:5px;min-width:0}',
    '.shop-price-box .shop-input{flex:0 0 54px;width:54px}',
    '.shop-price-box .shop-select{flex:1 1 0;width:auto;min-width:0;max-width:112px}',
    '.shop-prog .meter{margin:12px 0 0;height:6px}',
    '.shop-prog .meter.ok > i{background:linear-gradient(90deg,#5f8a45,var(--ok))}',
    '.shop-del{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;margin:16px 0 0;padding:0;border:1px solid transparent;border-radius:2px;background:none;color:var(--mute);font:400 19px/1 var(--f-body);cursor:pointer;transition:color .15s ease,border-color .15s ease,background-color .15s ease}',
    '.shop-del:hover{color:#f0b3a5;border-color:#6b3a2c;background:rgba(192,71,58,.08)}',

    /* пустое состояние */
    '.shop-empty{margin:0 0 12px;padding:12px 13px;border:1px dashed var(--line-2);border-radius:3px;background:rgba(255,255,255,.015);color:var(--mute);font-size:13.5px;line-height:1.45}',

    /* форма добавления */
    '.shop-add{margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}',
    '.shop-add-head{margin:0 0 8px;font-size:12.5px}',
    '.shop-add-row{display:grid;grid-template-columns:minmax(0,1fr) 104px 122px auto;gap:8px;align-items:end}',
    '.shop-add-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
    '.shop-add-field > span{font-size:11.5px;line-height:1.25;color:var(--ink-dim);letter-spacing:.015em}',
    '.shop-add-field .shop-input,.shop-add-field .shop-select{height:34px}',
    '.shop-add-name .shop-input{padding-left:10px;padding-right:10px}',
    '.shop-add-btn{height:34px;padding:0 16px;border:1px solid var(--ember);border-radius:2px;background:linear-gradient(180deg,rgba(255,138,61,.2),rgba(255,138,61,.08));color:#ffd6b5;font:600 13px/1 var(--f-body);cursor:pointer;white-space:nowrap;transition:background-color .15s ease,color .15s ease,box-shadow .2s ease,transform .15s ease}',
    '.shop-add-btn:hover{background:rgba(255,138,61,.26);color:#fff3e6;box-shadow:0 0 20px -8px rgba(255,138,61,.55)}',
    '.shop-add-btn:active{transform:translateY(1px)}',
    '.shop-add-msg{margin:7px 0 0;font-size:12.5px;line-height:1.4;color:#e7a38f}',

    /* адаптив */
    '@media (hover:hover) and (pointer:fine){.shop-reset.reset{transition:border-color .2s ease,color .2s ease,background-color .2s ease,box-shadow .25s ease}}',
    '@media (max-width:900px){.shop-panel.slot-panel{padding:18px 16px}}',
    '@media (max-width:760px){',
    '  .shop-item{padding:10px;gap:8px 9px}',
    '  .shop-main{grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:8px 10px}',
    '  .shop-info{grid-column:1 / -1}',
    '  .shop-price{grid-column:1}',
    '  .shop-saved{grid-column:2}',
    '  .shop-prog{grid-column:1 / -1;flex-direction:row;align-items:center;gap:8px}',
    '  .shop-prog .shop-field-label{margin:0;flex:none}',
    '  .shop-prog .meter{flex:1 1 auto;margin:0;height:5px}',
    '  .shop-price-box .shop-input{flex-basis:50px;width:50px}',
    '  .shop-select{font-size:12.5px;padding-left:6px;padding-right:17px;background-position:right 4px center}',
    '  .shop-del{margin-top:0;align-self:start}',
    '}',
    '@media (max-width:620px){',
    '  .shop-add-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}',
    '  .shop-add-name{grid-column:1 / -1}',
    '}',
    '@media (max-width:380px){',
    '  .shop-main{grid-template-columns:minmax(0,1fr)}',
    '  .shop-info,.shop-price,.shop-saved,.shop-prog{grid-column:1 / -1}',
    '  .shop-add-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}',
    '  .shop-add-btn{grid-column:1 / -1;width:100%}',
    '}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  var SHELL_HTML = [
    '<div class="sec-head"><h2 id="' + TITLE_ID + '">Копилка и план покупок</h2><span class="meta">цели и накопления</span></div>',
    '<div class="shop-summary">',
      '<div class="shop-sum-top">',
        '<p class="shop-counts" id="shop-counts" aria-live="polite">Целей: 0 · куплено: 0</p>',
        '<button type="button" class="reset shop-reset" id="shop-reset" data-shop-act="reset">Сбросить к списку из билда</button>',
      '</div>',
      '<div class="meter shop-meter" id="shop-meter" role="progressbar" aria-label="Прогресс покупок" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><i id="shop-meter-bar" style="width:0%"></i></div>',
      '<div class="shop-totals">',
        '<div class="shop-total"><span class="shop-total-k">Нужно:</span> <span class="shop-total-v" id="shop-need">0 див · 0 экз</span></div>',
        '<div class="shop-total"><span class="shop-total-k">Накоплено:</span> <span class="shop-total-v" id="shop-saved">0 див · 0 экз</span></div>',
        '<div class="shop-total shop-total--left"><span class="shop-total-k">Осталось:</span> <span class="shop-total-v" id="shop-left">0 див · 0 экз</span></div>',
      '</div>',
    '</div>',
    '<div class="shop-list" id="shop-list" aria-label="Список целей"></div>',
    '<p class="shop-empty" id="shop-empty" hidden>' + EMPTY_TEXT + '</p>',
    '<form class="shop-add" id="shop-add-form" novalidate>',
      '<h3 class="kicker shop-add-head">Добавить цель</h3>',
      '<div class="shop-add-row">',
        '<label class="shop-add-field shop-add-name" for="shop-add-title"><span>Название</span><input class="shop-input" type="text" id="shop-add-title" maxlength="120" autocomplete="off" placeholder="Например, Жертва Оро"></label>',
        '<label class="shop-add-field shop-add-price" for="shop-add-price"><span>Цена</span><input class="shop-input" type="number" id="shop-add-price" min="0" step="0.1" inputmode="decimal" autocomplete="off" placeholder="0"></label>',
        '<label class="shop-add-field shop-add-cur" for="shop-add-cur"><span>Валюта</span><select class="shop-select" id="shop-add-cur"><option value="div">дивы</option><option value="ex">экзальты</option></select></label>',
        '<button type="submit" class="shop-add-btn" id="shop-add-btn">Добавить</button>',
      '</div>',
      '<p class="shop-add-msg" id="shop-add-msg" role="alert" hidden></p>',
    '</form>'
  ].join('');

  /* ======================= ДАННЫЕ ======================= */
  var store = {};
  var activeId = '';
  var rendered = false;
  var saveTimer = null;
  var idSeq = 0;
  var panel = null;
  var listEl = null;
  var emptyEl = null;
  var countsEl = null;
  var meterEl = null;
  var meterBar = null;
  var needEl = null;
  var savedEl = null;
  var leftEl = null;
  var resetBtn = null;
  var formEl = null;
  var addTitle = null;
  var addPrice = null;
  var addCur = null;
  var addMsg = null;

  function has(obj, key){ return Object.prototype.hasOwnProperty.call(obj, key); }

  function round3(n){
    var v = Math.round((+n + Number.EPSILON) * 1000) / 1000;
    return isFinite(v) && v >= 0 ? v : 0;
  }

  function parseAmount(v){
    if (typeof v === 'number') return isFinite(v) && v > 0 ? round3(v) : 0;
    if (v == null) return 0;
    var s = String(v).trim().replace(/\s+/g, '').replace(',', '.');
    if (!s) return 0;
    var n = parseFloat(s);
    return isFinite(n) && n > 0 ? round3(n) : 0;
  }

  /* Аккуратные суммы: 0.1, 1.5, 12 (без хвостов плавающей точки). */
  function fmt(n){
    var v = round3(n);
    return String(v);
  }

  function truncateNote(text){
    var s = text == null ? '' : String(text).trim();
    if (s.length <= NOTE_MAX) return s;
    return s.slice(0, NOTE_MAX - 1).replace(/\s+$/, '') + '…';
  }

  function normalizeItems(rawList){
    var out = [];
    if (!Array.isArray(rawList)) return out;
    var seen = {};
    rawList.forEach(function (raw) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
      var title = raw.title == null ? '' : String(raw.title).trim();
      if (!title) return;
      var id = raw.id == null ? '' : String(raw.id).trim();
      if (!id || has(seen, id)) {
        do {
          idSeq++;
          id = 'item-' + idSeq.toString(36);
        } while (has(seen, id));
      }
      seen[id] = true;
      out.push({
        id: id,
        title: title,
        note: raw.note == null ? '' : String(raw.note),
        price: parseAmount(raw.price),
        cur: raw.cur === 'ex' ? 'ex' : 'div',
        saved: parseAmount(raw.saved),
        done: raw.done === true
      });
    });
    return out;
  }

  function loadStore(){
    var out = {};
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
      Object.keys(raw).forEach(function (id) {
        var entry = raw[id];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
        if (!Array.isArray(entry.items)) return;
        out[id] = { items: normalizeItems(entry.items) };
      });
    } catch (e) {
      return {};
    }
    return out;
  }

  function persist(){
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  function saveNow(){
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    persist();
  }

  function scheduleSave(){
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      persist();
    }, SAVE_DELAY);
  }

  function flushSave(){
    if (saveTimer) saveNow();
  }

  /* Стартовый список целей из SHOP билда. */
  function generateItems(build){
    var out = [];
    var stages = build && Array.isArray(build.STAGES) ? build.STAGES : [];
    stages.forEach(function (stage) {
      if (!stage || !Array.isArray(stage.SHOP)) return;
      var stageId = stage.id != null && stage.id !== '' ? String(stage.id) : 'stage';
      stage.SHOP.forEach(function (entry, i) {
        if (!entry || typeof entry !== 'object') return;
        var item = entry.item == null ? '' : String(entry.item).trim();
        if (!item) return;
        var text = entry.text == null ? '' : String(entry.text);
        out.push({
          id: 'shop-' + stageId + '-' + i,
          title: item,
          note: truncateNote(text),
          price: 0,
          cur: 'div',
          saved: 0,
          done: false
        });
      });
    });
    /* страховка от совпадения id, если в билде повторяются id этапов */
    var seen = {};
    out.forEach(function (it) {
      if (!has(seen, it.id)) { seen[it.id] = true; return; }
      var base = it.id, n = 2;
      while (has(seen, base + '-' + n)) n++;
      it.id = base + '-' + n;
      seen[it.id] = true;
    });
    return out;
  }

  function activeBuild(){
    var app = window.BuildApp;
    if (!app) return null;
    var b = null;
    try {
      if (typeof app.getActiveBuild === 'function') b = app.getActiveBuild();
    } catch (e) { b = null; }
    if (!b && typeof app.getData === 'function') {
      try {
        var d = app.getData();
        if (d && d.id && Array.isArray(d.STAGES)) b = d;
      } catch (e2) { b = null; }
    }
    return b;
  }

  function currentItems(){
    if (!activeId || !has(store, activeId)) return [];
    return store[activeId].items;
  }

  function findItem(id){
    var items = currentItems();
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }

  function newId(items){
    var id;
    do {
      idSeq++;
      id = 'custom-' + Date.now().toString(36) + '-' + idSeq.toString(36);
    } while (items.some(function (it) { return it.id === id; }));
    return id;
  }

  /* ======================= ОТРИСОВКА ======================= */
  function curLabel(cur){ return cur === 'ex' ? 'экз' : 'див'; }

  function goalPercent(item){
    if (item.done) return 100;
    if (!(item.price > 0)) return 0;
    var pct = Math.round(item.saved / item.price * 100);
    return Math.max(0, Math.min(100, pct));
  }

  function makeOption(value, text, current){
    var o = doc.createElement('option');
    o.value = value;
    o.textContent = text;
    if (value === current) o.selected = true;
    return o;
  }

  function buildRow(item){
    var row = doc.createElement('div');
    row.className = 'shop-item' + (item.done ? ' is-done' : '');
    row.setAttribute('data-shop-id', item.id);

    var check = doc.createElement('label');
    check.className = 'shop-check';
    check.title = 'Куплено';
    var cb = doc.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!item.done;
    cb.setAttribute('data-shop-field', 'done');
    cb.setAttribute('aria-label', 'Куплено: ' + item.title);
    var box = doc.createElement('span');
    box.className = 'box';
    box.setAttribute('aria-hidden', 'true');
    check.appendChild(cb);
    check.appendChild(box);

    var main = doc.createElement('div');
    main.className = 'shop-main';

    var info = doc.createElement('div');
    info.className = 'shop-info';
    var title = doc.createElement('div');
    title.className = 'shop-title';
    title.textContent = item.title;
    info.appendChild(title);
    if (item.note) {
      var note = doc.createElement('div');
      note.className = 'shop-note';
      note.textContent = item.note;
      info.appendChild(note);
    }
    main.appendChild(info);

    /* цена + валюта */
    var priceField = doc.createElement('div');
    priceField.className = 'shop-field shop-price';
    var priceLabel = doc.createElement('span');
    priceLabel.className = 'shop-field-label';
    priceLabel.textContent = 'Цена';
    priceField.appendChild(priceLabel);
    var priceBox = doc.createElement('div');
    priceBox.className = 'shop-price-box';
    var priceInput = doc.createElement('input');
    priceInput.type = 'number';
    priceInput.className = 'shop-input';
    priceInput.min = '0';
    priceInput.step = '0.1';
    priceInput.inputMode = 'decimal';
    priceInput.autocomplete = 'off';
    priceInput.value = fmt(item.price);
    priceInput.setAttribute('data-shop-field', 'price');
    priceInput.setAttribute('aria-label', 'Цена: ' + item.title);
    var curSelect = doc.createElement('select');
    curSelect.className = 'shop-select';
    curSelect.setAttribute('data-shop-field', 'cur');
    curSelect.setAttribute('aria-label', 'Валюта: ' + item.title);
    curSelect.title = 'Валюта';
    curSelect.appendChild(makeOption('div', 'дивы', item.cur));
    curSelect.appendChild(makeOption('ex', 'экзальты', item.cur));
    curSelect.value = item.cur === 'ex' ? 'ex' : 'div';
    priceBox.appendChild(priceInput);
    priceBox.appendChild(curSelect);
    priceField.appendChild(priceBox);
    main.appendChild(priceField);

    /* накоплено */
    var savedField = doc.createElement('div');
    savedField.className = 'shop-field shop-saved';
    var savedLabel = doc.createElement('span');
    savedLabel.className = 'shop-field-label';
    savedLabel.textContent = 'Накоплено';
    savedField.appendChild(savedLabel);
    var savedInput = doc.createElement('input');
    savedInput.type = 'number';
    savedInput.className = 'shop-input';
    savedInput.min = '0';
    savedInput.step = '0.01';
    savedInput.inputMode = 'decimal';
    savedInput.autocomplete = 'off';
    savedInput.value = fmt(item.saved);
    savedInput.setAttribute('data-shop-field', 'saved');
    savedInput.setAttribute('aria-label', 'Накоплено: ' + item.title);
    savedField.appendChild(savedInput);
    main.appendChild(savedField);

    /* мини-прогресс цели */
    var progField = doc.createElement('div');
    progField.className = 'shop-field shop-prog';
    var progLabel = doc.createElement('span');
    progLabel.className = 'shop-field-label';
    progLabel.textContent = 'Прогресс';
    progField.appendChild(progLabel);
    var meter = doc.createElement('div');
    meter.className = 'meter shop-item-meter';
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-label', 'Прогресс цели: ' + item.title);
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    var bar = doc.createElement('i');
    meter.appendChild(bar);
    progField.appendChild(meter);
    main.appendChild(progField);

    var del = doc.createElement('button');
    del.type = 'button';
    del.className = 'shop-del';
    del.setAttribute('data-shop-act', 'del');
    del.setAttribute('aria-label', 'Удалить цель: ' + item.title);
    del.title = 'Удалить';
    del.textContent = '×';

    row.appendChild(check);
    row.appendChild(main);
    row.appendChild(del);
    syncRow(row, item);
    return row;
  }

  function syncRow(row, item){
    if (!row) return;
    row.classList.toggle('is-done', !!item.done);

    var cb = row.querySelector('[data-shop-field="done"]');
    if (cb) cb.checked = !!item.done;

    var curSel = row.querySelector('[data-shop-field="cur"]');
    if (curSel) curSel.value = item.cur === 'ex' ? 'ex' : 'div';

    var priceInput = row.querySelector('[data-shop-field="price"]');
    if (priceInput && priceInput !== doc.activeElement) priceInput.value = fmt(item.price);

    var savedInput = row.querySelector('[data-shop-field="saved"]');
    if (savedInput && savedInput !== doc.activeElement) savedInput.value = fmt(item.saved);

    var pct = goalPercent(item);
    var meter = row.querySelector('.shop-item-meter');
    if (meter) {
      var bar = meter.firstChild;
      if (bar) bar.style.width = pct + '%';
      meter.classList.toggle('ok', pct >= 100);
      meter.setAttribute('aria-valuenow', String(pct));
      meter.setAttribute('aria-valuetext', item.done
        ? 'Куплено'
        : 'Накоплено ' + fmt(item.saved) + ' из ' + fmt(item.price) + ' ' + curLabel(item.cur));
      meter.title = item.done
        ? 'Куплено'
        : fmt(item.saved) + ' / ' + fmt(item.price) + ' ' + curLabel(item.cur);
    }
  }

  function updateSummary(){
    var items = currentItems();
    var total = items.length, bought = 0;
    var need = { div: 0, ex: 0 };
    var saved = { div: 0, ex: 0 };
    var left = { div: 0, ex: 0 };
    items.forEach(function (item) {
      if (item.done) { bought++; return; }
      var c = item.cur === 'ex' ? 'ex' : 'div';
      need[c] += item.price;
      saved[c] += item.saved;
    });
    need.div = round3(need.div); need.ex = round3(need.ex);
    saved.div = round3(saved.div); saved.ex = round3(saved.ex);
    left.div = round3(Math.max(0, need.div - saved.div));
    left.ex = round3(Math.max(0, need.ex - saved.ex));

    countsEl.textContent = 'Целей: ' + total + ' · куплено: ' + bought;
    needEl.textContent = fmt(need.div) + ' див · ' + fmt(need.ex) + ' экз';
    savedEl.textContent = fmt(saved.div) + ' див · ' + fmt(saved.ex) + ' экз';
    leftEl.textContent = fmt(left.div) + ' див · ' + fmt(left.ex) + ' экз';

    var complete = total > 0 && bought === total;
    var pct = total ? (bought / total * 100) : 0;
    if (meterBar) meterBar.style.width = (complete ? 100 : Math.round(pct * 100) / 100) + '%';
    if (meterEl) {
      meterEl.classList.toggle('ok', complete);
      meterEl.setAttribute('aria-valuemax', String(total));
      meterEl.setAttribute('aria-valuenow', String(bought));
      meterEl.setAttribute('aria-valuetext', total
        ? 'Куплено ' + bought + ' из ' + total
        : 'Список пуст');
    }
  }

  function renderList(){
    if (!listEl) return;
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    var items = currentItems();
    items.forEach(function (item) { listEl.appendChild(buildRow(item)); });
    if (emptyEl) emptyEl.hidden = items.length > 0;
    updateSummary();
  }

  function renderAll(){
    renderList();
    hideAddMsg();
  }

  /* ======================= ДЕЙСТВИЯ ======================= */
  function hideAddMsg(){
    if (!addMsg) return;
    addMsg.hidden = true;
    addMsg.textContent = '';
  }

  function showAddMsg(text){
    if (!addMsg) return;
    addMsg.textContent = text;
    addMsg.hidden = false;
  }

  function addGoal(){
    var title = addTitle ? addTitle.value.trim() : '';
    if (!title) {
      showAddMsg('Впиши название цели.');
      if (addTitle) addTitle.focus();
      return;
    }
    var items = currentItems();
    var item = {
      id: newId(items),
      title: title,
      note: '',
      price: parseAmount(addPrice ? addPrice.value : 0),
      cur: addCur && addCur.value === 'ex' ? 'ex' : 'div',
      saved: 0,
      done: false
    };
    items.push(item);
    addTitle.value = '';
    if (addPrice) addPrice.value = '';
    if (addCur) addCur.value = 'div';
    hideAddMsg();
    renderList();
    scheduleSave();
    if (addTitle) addTitle.focus();
  }

  function deleteGoal(id){
    var items = currentItems();
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        items.splice(i, 1);
        renderList();
        scheduleSave();
        return;
      }
    }
  }

  function resetToBuild(){
    var ok = false;
    try { ok = window.confirm(RESET_CONFIRM); } catch (e) { ok = false; }
    if (!ok) return;
    var build = activeBuild();
    if (!build || !activeId) return;
    store[activeId] = { items: generateItems(build) };
    renderAll();
    saveNow();
  }

  function onListInput(e){
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var field = t.getAttribute('data-shop-field');
    if (field !== 'price' && field !== 'saved') return;
    var row = t.closest ? t.closest('.shop-item') : null;
    if (!row) return;
    var item = findItem(row.getAttribute('data-shop-id'));
    if (!item) return;
    item[field] = parseAmount(t.value);
    syncRow(row, item);
    updateSummary();
    scheduleSave();
  }

  function onListChange(e){
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var field = t.getAttribute('data-shop-field');
    if (field !== 'done' && field !== 'cur') return;
    var row = t.closest ? t.closest('.shop-item') : null;
    if (!row) return;
    var item = findItem(row.getAttribute('data-shop-id'));
    if (!item) return;
    if (field === 'done') item.done = !!t.checked;
    else item.cur = t.value === 'ex' ? 'ex' : 'div';
    syncRow(row, item);
    updateSummary();
    scheduleSave();
  }

  function onListFocusOut(e){
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var field = t.getAttribute('data-shop-field');
    if (field !== 'price' && field !== 'saved') return;
    var row = t.closest ? t.closest('.shop-item') : null;
    if (!row) return;
    var item = findItem(row.getAttribute('data-shop-id'));
    if (!item) return;
    t.value = fmt(item[field]);
  }

  /* ======================= СИНХРОНИЗАЦИЯ С БИЛДОМ ======================= */
  function sync(){
    var build = activeBuild();
    if (!build) return;
    var id = build.id != null ? String(build.id) : '';
    if (!id || (rendered && id === activeId)) return;

    flushSave(); /* не теряем отложенные правки прошлого билда */
    activeId = id;
    if (!has(store, id)) {
      store[id] = { items: generateItems(build) };
      saveNow(); /* стартовый список фиксируем сразу */
    }
    rendered = true;
    renderAll();
  }

  /* ======================= МОНТАЖ ======================= */
  function injectStyle(){
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function mount(slot){
    panel = doc.createElement('section');
    panel.className = 'slot-panel shop-panel';
    panel.id = PANEL_ID;
    panel.setAttribute('aria-labelledby', TITLE_ID);
    panel.innerHTML = SHELL_HTML;

    listEl = panel.querySelector('#shop-list');
    emptyEl = panel.querySelector('#shop-empty');
    countsEl = panel.querySelector('#shop-counts');
    meterEl = panel.querySelector('#shop-meter');
    meterBar = panel.querySelector('#shop-meter-bar');
    needEl = panel.querySelector('#shop-need');
    savedEl = panel.querySelector('#shop-saved');
    leftEl = panel.querySelector('#shop-left');
    resetBtn = panel.querySelector('#shop-reset');
    formEl = panel.querySelector('#shop-add-form');
    addTitle = panel.querySelector('#shop-add-title');
    addPrice = panel.querySelector('#shop-add-price');
    addCur = panel.querySelector('#shop-add-cur');
    addMsg = panel.querySelector('#shop-add-msg');

    listEl.addEventListener('input', onListInput);
    listEl.addEventListener('change', onListChange);
    listEl.addEventListener('focusout', onListFocusOut);
    listEl.addEventListener('click', function (e) {
      var t = e.target;
      var btn = t && t.closest ? t.closest('[data-shop-act="del"]') : null;
      if (!btn) return;
      var row = btn.closest('.shop-item');
      if (row) deleteGoal(row.getAttribute('data-shop-id'));
    });
    resetBtn.addEventListener('click', resetToBuild);
    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      addGoal();
    });
    if (addTitle) addTitle.addEventListener('input', hideAddMsg);

    slot.appendChild(panel);
  }

  function init(){
    var slot = doc.getElementById('slot-footer');
    var app = window.BuildApp;
    if (!slot || !app) return;
    injectStyle();
    mount(slot);
    store = loadStore();
    if (typeof app.on === 'function') {
      app.on('render', sync);
      app.on('build', sync);
    }
    sync();
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) flushSave();
    });
    window.BuildShoppingList = { panel: panel, refresh: sync };
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
