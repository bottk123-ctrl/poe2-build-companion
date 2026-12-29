(function(){
  'use strict';

  var APP_ID = 'poe2-duelist-companion';
  var APP_VERSION = 1;
  var SAVE_NAME = 'duelist-progress.json';
  var ERR_NOT_SAVE = 'Не получилось: файл не похож на сохранение (нужен JSON, который выдаёт кнопка „Сохранить в файл“)';
  var ERR_LEVEL = 'Не получилось: уровень в файле должен быть числом.';
  var ERR_READ = 'Не получилось: не удалось прочитать файл.';

  var app = window.BuildApp;
  var host = document.getElementById('slot-aside');
  if (!app || !host || document.getElementById('ei-panel')) return;

  /* ---------- parsing / validation ---------- */
  function parseProgress(text){
    var badFile = { ok: false, error: ERR_NOT_SAVE };
    if (typeof text !== 'string') return badFile;

    var source = text.replace(/^\uFEFF/, '');
    if (!source.trim()) return badFile;

    var raw;
    try { raw = JSON.parse(source); } catch (e) { return badFile; }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return badFile;

    var hasLevel = Object.prototype.hasOwnProperty.call(raw, 'level');
    var hasDone = Object.prototype.hasOwnProperty.call(raw, 'done');
    if (!hasLevel && !hasDone) return badFile;

    var level = 1;
    if (hasLevel) {
      var lv = raw.level;
      var num = NaN;
      if (typeof lv === 'number') {
        num = lv;
      } else if (typeof lv === 'string' && lv.trim() !== '') {
        num = Number(lv.trim().replace(',', '.'));
      }
      if (!isFinite(num)) return { ok: false, error: ERR_LEVEL };
      level = Math.min(100, Math.max(1, Math.round(num)));
    }

    var done = {};
    if (hasDone) {
      var d = raw.done;
      if (!d || typeof d !== 'object' || Array.isArray(d)) return badFile;
      Object.keys(d).forEach(function(k){
        if (d[k]) {
          Object.defineProperty(done, k, { value: true, enumerable: true, writable: true, configurable: true });
        }
      });
    }

    return {
      ok: true,
      level: level,
      done: done,
      notes: typeof raw.notes === 'string' ? raw.notes : ''
    };
  }

  /* ---------- styles ---------- */
  var css = [
    '.ei-panel .sec-head{margin-bottom:8px}',
    '.ei-desc{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.5}',
    '.ei-summary{margin:0 0 14px;padding:8px 10px;border:1px solid var(--line);border-left:2px solid var(--brass);border-radius:2px;background:#16110e;color:var(--ink);font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums}',
    '.ei-actions{display:flex;flex-wrap:wrap;gap:8px}',
    '.ei-btn{flex:1 1 128px;display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:10px 14px;border-radius:2px;cursor:pointer;font:600 13px/1.2 var(--f-body);letter-spacing:.01em;text-align:center;white-space:nowrap;transition:background-color .15s ease,border-color .15s ease,color .15s ease,box-shadow .15s ease,transform .1s ease}',
    '.ei-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ei-btn:active{transform:translateY(1px)}',
    '.ei-btn-primary{border:1px solid var(--ember);background:linear-gradient(180deg,#ff9a55,var(--ember));color:#1a0f08;box-shadow:0 6px 18px -10px rgba(255,138,61,.8)}',
    '.ei-btn-primary:hover{border-color:#ffb074;background:linear-gradient(180deg,#ffb074,#ff9850)}',
    '.ei-btn-primary:active{border-color:var(--ember-deep);background:var(--ember-deep)}',
    '.ei-btn-secondary{border:1px solid var(--line-2);background:none;color:var(--ink-dim)}',
    '.ei-btn-secondary:hover{border-color:var(--ember);background:rgba(255,138,61,.07);color:var(--ink)}',
    '.ei-btn-secondary:active{border-color:var(--ember);color:var(--ember)}',
    '.ei-file{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;opacity:0;pointer-events:none}',
    '.ei-status{margin:12px 0 0;color:var(--ink-dim);font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.ei-status:empty{display:none}',
    '.ei-status.is-ok{color:var(--ok)}',
    '.ei-status.is-error{padding-left:9px;border-left:2px solid var(--blood);color:#e7a38f}',
    '.ei-status.is-info{color:var(--ink-dim)}',
    '@media (max-width:900px){.ei-panel{padding:18px 16px}}'
  ].join('\n');

  var style = document.createElement('style');
  style.id = 'ei-style';
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- panel ---------- */
  host.insertAdjacentHTML('beforeend',
    '<section class="slot-panel ei-panel" id="ei-panel" aria-labelledby="ei-title">' +
      '<div class="sec-head"><h2 id="ei-title">Бэкап прогресса</h2></div>' +
      '<p class="ei-desc">Прогресс живёт в браузере. Сохрани файл, чтобы не потерять при чистке истории или перенести на другой компьютер.</p>' +
      '<p class="ei-summary" id="ei-summary">Сейчас: уровень 1 · 0 галочек</p>' +
      '<div class="ei-actions">' +
        '<button type="button" class="ei-btn ei-btn-primary" id="ei-save">Сохранить в файл</button>' +
        '<button type="button" class="ei-btn ei-btn-secondary" id="ei-load">Загрузить из файла</button>' +
      '</div>' +
      '<input type="file" class="ei-file" id="ei-file" accept=".json,application/json" tabindex="-1" aria-hidden="true">' +
      '<p class="ei-status" id="ei-status" role="status" aria-live="polite"></p>' +
    '</section>'
  );

  var saveBtn = document.getElementById('ei-save');
  var loadBtn = document.getElementById('ei-load');
  var fileInput = document.getElementById('ei-file');
  var summaryEl = document.getElementById('ei-summary');
  var statusEl = document.getElementById('ei-status');

  function countDone(state){
    if (!state || !state.done || typeof state.done !== 'object') return 0;
    var n = 0;
    Object.keys(state.done).forEach(function(k){ if (state.done[k]) n++; });
    return n;
  }

  function setStatus(message, kind){
    statusEl.textContent = message || '';
    statusEl.className = 'ei-status' + (kind ? ' is-' + kind : '');
  }

  function updateSummary(){
    var st = app.getState();
    summaryEl.textContent = 'Сейчас: уровень ' + st.level + ' · ' + countDone(st) + ' галочек';
  }

  /* ---------- save ---------- */
  function saveToFile(){
    var st = app.getState();
    var payload = {
      app: APP_ID,
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      level: st.level,
      done: st.done || {},
      notes: typeof st.notes === 'string' ? st.notes : ''
    };
    var url = null;
    var a = null;
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      url = URL.createObjectURL(blob);
      a = document.createElement('a');
      a.href = url;
      a.download = SAVE_NAME;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setStatus('Файл сохранён: ' + SAVE_NAME, 'ok');
    } catch (e) {
      setStatus('Не получилось сохранить файл.', 'error');
    } finally {
      if (a && a.parentNode) a.parentNode.removeChild(a);
      if (url) setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
    }
  }

  /* ---------- load ---------- */
  function applyLoadedText(text){
    var res = parseProgress(text);
    if (!res.ok) {
      setStatus(res.error, 'error');
      return false;
    }

    var cur = app.getState();
    if (cur.level > 1 || countDone(cur) > 0) {
      var question = 'Заменить текущий прогресс загруженным? (уровень ' + res.level + ', ' + Object.keys(res.done).length + ' галочек)';
      if (!window.confirm(question)) {
        setStatus('Загрузка отменена — текущий прогресс не изменён.', 'info');
        return false;
      }
    }

    app.setState({ level: res.level, done: res.done, notes: res.notes });
    var after = app.getState();
    updateSummary();
    setStatus('Загружено: уровень ' + after.level + ', ' + countDone(after) + ' галочек', 'ok');
    return true;
  }

  function onFileChange(){
    var file = fileInput.files && fileInput.files[0];
    if (!file) {
      fileInput.value = '';
      return;
    }

    setStatus('Читаю файл…', 'info');
    var reader = new FileReader();
    reader.onload = function(){
      try {
        applyLoadedText(String(reader.result == null ? '' : reader.result));
      } finally {
        fileInput.value = '';
      }
    };
    reader.onerror = function(){
      fileInput.value = '';
      setStatus(ERR_READ, 'error');
    };
    reader.onabort = function(){
      fileInput.value = '';
      setStatus('Загрузка файла отменена.', 'info');
    };
    try {
      reader.readAsText(file);
    } catch (e) {
      fileInput.value = '';
      setStatus(ERR_READ, 'error');
    }
  }

  saveBtn.addEventListener('click', saveToFile);
  loadBtn.addEventListener('click', function(){
    fileInput.value = '';
    fileInput.click();
  });
  fileInput.addEventListener('change', onFileChange);

  app.on('render', updateSummary);
  updateSummary();

  /* тестовый хук для проверки парсера в headless-браузере */
  window.__eiParse = parseProgress;
})();
