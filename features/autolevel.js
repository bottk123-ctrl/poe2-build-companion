/* features/autolevel.js — панель «Автоуровень» для трекера «Дуэлянт — журнал прокачки».
 *
 * v2: панель сама опрашивает локальный сервер /api/auto (server.py → auto_level.detect):
 *   - лог игры Client.txt даёт акт, зону и (после левел-апа) уровень с именем персонажа;
 *   - профиль pathofexile.com даёт уровень, если профиль открыт (и задан ник).
 * Автоматически подставляет уровень из игры (только вверх), показывает тосты
 * о новом уровне и смене этапа. Панель живёт в #slot-aside, тосты — в #slot-layer.
 */
(function () {
  'use strict';

  var app = window.BuildApp;
  var slot = document.getElementById('slot-aside');
  if (!slot || !app) return;
  if (document.getElementById('al-panel')) return; // защита от двойной загрузки

  var LS_KEY = 'poe2-duelist-autolevel-v1';
  var LS_AUTO = 'poe2-duelist-autolevel-auto';
  var REMOTE_BASE = 'http://127.0.0.1:8765';
  var FETCH_TIMEOUT_MS = 4000;
  var POLL_MS = 10000;
  var WAKE_MIN_GAP_MS = 1500;
  var TOAST_MS = 2000;
  var TOAST_FADE_MS = 220;
  var MAX_LEVEL = 100;

  var PANEL_HTML =
    '<section class="slot-panel al-panel" id="al-panel" aria-label="Автоуровень">' +
      '<div class="sec-head"><h2>Автоуровень</h2><span class="meta">PoE 2 · 1.0</span></div>' +
      '<p class="al-note">Сам читает лог игры (акт, зона и уровень после левел-апа) и профиль pathofexile.com, если задан ник. Обновляется раз в 10 секунд.</p>' +
      '<div class="al-hint" id="al-offline" hidden>Автоуровень работает, когда страница открыта через <b>Запуск.bat</b> (локальный сервер на порту 8765). ' +
        '<a href="' + REMOTE_BASE + '/" target="_blank" rel="noopener">Открыть через сервер</a></div>' +
      '<div class="al-field">' +
        '<label class="al-label" for="al-account">Ник на pathofexile.com (необязательно)</label>' +
        '<input type="text" id="al-account" class="al-input" placeholder="твой ник на pathofexile.com" autocomplete="off" ' +
          'autocapitalize="off" spellcheck="false" maxlength="64">' +
      '</div>' +
      '<label class="al-check" for="al-auto">' +
        '<input type="checkbox" id="al-auto" class="al-cb" checked>' +
        '<span class="al-cb-box" aria-hidden="true"></span>' +
        '<span>Подставлять уровень из игры автоматически</span>' +
      '</label>' +
      '<div class="al-row">' +
        '<button type="button" class="al-btn al-primary" id="al-detect">Определить</button>' +
      '</div>' +
      '<div class="al-status" id="al-status" role="status" aria-live="polite"></div>' +
    '</section>';

  var CSS =
    '.al-panel .al-note{margin:0 0 12px;color:var(--mute);font-size:12.5px;line-height:1.45}' +
    '.al-panel .al-hint{margin:0 0 12px;padding:8px 10px;border-left:2px solid var(--brass);background:rgba(217,178,106,.06);' +
      'color:var(--ink-dim);font-size:12.5px;line-height:1.5}' +
    '.al-panel .al-hint[hidden]{display:none}' +
    '.al-panel .al-hint b{color:var(--ink);font-weight:600}' +
    '.al-panel .al-hint a{color:var(--brass);text-decoration:underline;text-decoration-color:var(--line-2);text-underline-offset:2px}' +
    '.al-panel .al-hint a:hover{color:var(--ember)}' +
    '.al-panel .al-field{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}' +
    '.al-panel .al-label{font-size:12.5px;color:var(--ink-dim)}' +
    '.al-panel .al-input{display:block;width:100%;background:#110d0a;border:1px solid var(--line-2);color:var(--ink);' +
      'font:500 14px/1.3 var(--f-body);padding:8px 10px;border-radius:2px;outline:none}' +
    '.al-panel .al-input::placeholder{color:var(--mute)}' +
    '.al-panel .al-input:focus-visible{border-color:var(--ember);outline:2px solid rgba(255,138,61,.35);outline-offset:1px}' +
    '.al-panel .al-check{position:relative;display:flex;align-items:flex-start;gap:9px;margin:0 0 12px;cursor:pointer;' +
      'font-size:13px;line-height:1.35;color:var(--ink-dim);-webkit-user-select:none;user-select:none}' +
    '.al-panel .al-check:hover{color:var(--ink)}' +
    '.al-panel .al-cb{position:absolute;opacity:0;width:1px;height:1px;margin:0}' +
    '.al-panel .al-cb-box{flex:none;width:16px;height:16px;margin-top:1px;border:1.5px solid #5b4a39;background:#110d0a;position:relative}' +
    '.al-panel .al-cb:checked + .al-cb-box{background:var(--ember);border-color:var(--ember)}' +
    '.al-panel .al-cb:checked + .al-cb-box::after{content:"";position:absolute;left:4px;top:0;width:5px;height:10px;' +
      'border:solid #14100d;border-width:0 2.5px 2.5px 0;transform:rotate(40deg)}' +
    '.al-panel .al-cb:focus-visible + .al-cb-box{outline:2px solid var(--ember);outline-offset:2px}' +
    '.al-panel .al-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '.al-panel .al-btn{font:500 13px/1 var(--f-body);color:var(--ink-dim);background:#1b1511;border:1px solid var(--line-2);' +
      'padding:9px 12px;cursor:pointer;border-radius:2px}' +
    '.al-panel .al-btn:hover{border-color:var(--ember);color:var(--ember)}' +
    '.al-panel .al-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}' +
    '.al-panel .al-btn[disabled]{opacity:.55;cursor:default}' +
    '.al-panel .al-btn[disabled]:hover{border-color:var(--line-2);color:var(--ink-dim)}' +
    '.al-panel .al-btn.al-primary{color:#1a0f08;background:var(--ember);border-color:var(--ember);font-weight:600}' +
    '.al-panel .al-btn.al-primary:hover{color:#1a0f08;background:#ff9a57;border-color:#ff9a57}' +
    '.al-panel .al-btn.al-primary[disabled]:hover{background:var(--ember);border-color:var(--ember);color:#1a0f08}' +
    '.al-panel .al-status{margin-top:12px;font-size:13.5px;line-height:1.5;color:var(--ink-dim)}' +
    '.al-panel .al-status:empty{display:none}' +
    '.al-panel .al-line{margin-top:5px}' +
    '.al-panel .al-line:first-child{margin-top:0}' +
    '.al-panel .al-line b{color:var(--ink);font-weight:600}' +
    '.al-panel .al-now{color:var(--ink-dim)}' +
    '.al-panel .al-src{color:var(--mute);font-size:12.5px}' +
    '.al-panel .al-strong{color:var(--ink);font-weight:600}' +
    '.al-panel .al-dim{color:var(--mute);font-size:12.5px}' +
    '.al-panel .al-good{color:var(--ok)}' +
    '.al-panel .al-bad{color:#f0b3a5}' +
    '.al-panel .al-status .al-actions{margin-top:10px}' +
    '#slot-layer > .al-toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,10px);z-index:80;' +
      'max-width:calc(100vw - 32px);pointer-events:none;text-align:center;' +
      'background:#1b1511;border:1px solid var(--ember);border-left:4px solid var(--ember);border-radius:3px;' +
      'color:var(--ink);padding:10px 16px;font:600 13.5px/1.35 var(--f-body);' +
      'box-shadow:0 10px 28px rgba(0,0,0,.55),0 0 18px rgba(255,138,61,.18);' +
      'opacity:0;transition:opacity .2s ease,transform .2s ease}' +
    '#slot-layer > .al-toast.show{opacity:1;transform:translate(-50%,0)}';

  /* ---------- утилиты ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function lsGet() {
    try { return localStorage.getItem(LS_KEY) || ''; } catch (e) { return ''; }
  }
  function lsSet(v) {
    try { localStorage.setItem(LS_KEY, String(v == null ? '' : v)); } catch (e) {}
  }
  function autoEnabled() {
    try { return localStorage.getItem(LS_AUTO) !== '0'; } catch (e) { return true; }
  }
  function setAutoEnabled(on) {
    try { localStorage.setItem(LS_AUTO, on ? '1' : '0'); } catch (e) {}
  }

  function injectStyle() {
    if (document.getElementById('al-style')) return;
    var st = document.createElement('style');
    st.id = 'al-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- сборка панели ---------- */
  injectStyle();
  var holder = document.createElement('div');
  holder.innerHTML = PANEL_HTML;
  var panel = holder.firstChild;
  slot.appendChild(panel);

  var input = document.getElementById('al-account');
  var cbAuto = document.getElementById('al-auto');
  var btnDetect = document.getElementById('al-detect');
  var statusEl = document.getElementById('al-status');
  var offlineEl = document.getElementById('al-offline');
  var layer = document.getElementById('slot-layer');

  var offline = !app.isSync();
  var inFlight = false;
  var manualBusy = false;
  var pendingManual = false;
  var pendingPoll = false;
  var lastStart = 0;
  var lastNickUsed = '';
  var lastData = null;
  var lastStatusHtml = null;
  var prevLevel = null;
  var prevStageId = null;

  input.value = lsGet();
  cbAuto.checked = autoEnabled();
  if (offline) offlineEl.hidden = false;

  /* ---------- тосты в #slot-layer ---------- */
  var toastQueue = [];
  var toastBusy = false;

  function toast(msg) {
    if (!layer || !msg) return;
    if (toastQueue.length >= 3) toastQueue.shift();
    toastQueue.push(String(msg));
    if (!toastBusy) nextToast();
  }

  function nextToast() {
    if (!toastQueue.length) { toastBusy = false; return; }
    toastBusy = true;
    var msg = toastQueue.shift();
    var el = document.createElement('div');
    el.className = 'al-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.textContent = msg;
    layer.appendChild(el);
    void el.offsetWidth;
    el.classList.add('show');
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        nextToast();
      }, TOAST_FADE_MS);
    }, TOAST_MS);
  }

  /* ---------- уровень из игры ---------- */
  function levelOf(j) {
    return (j && typeof j.level === 'number' && isFinite(j.level)) ? Math.round(j.level) : null;
  }

  function applyLevelFromGame(level) {
    if (!autoEnabled()) return false;
    var lvl = Math.round(+level);
    if (!isFinite(lvl)) return false;
    lvl = Math.min(MAX_LEVEL, Math.max(1, lvl));
    var cur = app.getLevel();
    if (lvl <= cur) return false; /* не понижаем и не дёргаем, если уровень уже не ниже */
    toast('Уровень из игры: ' + cur + ' → ' + lvl);
    app.setLevel(lvl);            /* 'render' → тост о новом этапе */
    return true;
  }

  function applyResult(j) {
    lastData = j;
    if (j && j.ok === true) applyLevelFromGame(levelOf(j));
    renderResult(j);
  }

  /* ---------- отрисовка статуса / ответа /api/auto ---------- */
  function showStatus(html) {
    if (html === lastStatusHtml) return;
    lastStatusHtml = html;
    statusEl.innerHTML = html;
  }

  function setManualBusy(b) {
    manualBusy = !!b;
    btnDetect.disabled = !!b;
    btnDetect.textContent = b ? 'Смотрю…' : 'Определить';
  }

  function sourceLabel(src) {
    if (src === 'log+api') return 'лог + профиль';
    if (src === 'log') return 'лог';
    if (src === 'api') return 'профиль';
    return '—';
  }

  function actRange(act) {
    try {
      var stages = ((app.getData() || {}).STAGES || []).filter(function (s) { return s && s.act === act; });
      if (!stages.length) return null;
      var from = Infinity, to = -Infinity;
      stages.forEach(function (s) {
        if (typeof s.from === 'number' && s.from < from) from = s.from;
        if (typeof s.to === 'number' && s.to > to) to = s.to;
      });
      return isFinite(from) && isFinite(to) ? { from: from, to: to } : null;
    } catch (e) { return null; }
  }

  function zoneHint(zone) {
    if (/^(убежище|пристанище|скрытое убежище|hideout)/i.test(zone)) {
      return 'Похоже, ты в убежище — по нему акт не определить. Зайди в зону кампании и нажми «Определить» ещё раз.';
    }
    return 'Этой зоны нет в таблице кампании 1.0 — акт не определить.';
  }

  function renderResult(j) {
    var h = '';

    if (!j || j.ok !== true) {
      var msg = (j && j.error) ? String(j.error) : 'Не удалось определить уровень и зону.';
      h += '<div class="al-line al-bad">' + esc(msg) + '</div>';
      if (j && j.api_error && msg.indexOf(String(j.api_error)) === -1) {
        h += '<div class="al-line al-dim">Профиль: ' + esc(j.api_error) + '</div>';
      }
      showStatus(h);
      return;
    }

    var level = levelOf(j);
    var zone = j.zone ? String(j.zone) : '';
    var act = j.act ? String(j.act) : '';
    var ch = j.character ? String(j.character) : '';
    var acct = (j.account != null && j.account !== '') ? String(j.account) : (lastNickUsed || '');
    var who = '';
    if (acct && ch && acct.toLowerCase() !== ch.toLowerCase()) who = acct + '/' + ch;
    else who = ch || acct || '';

    var parts = [];
    if (who) parts.push('<b>' + esc(who) + '</b>');
    if (level !== null) parts.push('<b>' + level + ' ур.</b>');
    else parts.push('уровень подхватится после следующего левел-апа');
    if (act) parts.push('<b>' + esc(act) + '</b>');
    if (zone) parts.push(esc(zone));

    h += '<div class="al-line al-now">Сейчас в игре: ' + parts.join(' · ') +
      ' <span class="al-src">(источник: ' + esc(sourceLabel(j.source)) + ')</span></div>';

    if (!act && zone) h += '<div class="al-line al-dim">' + esc(zoneHint(zone)) + '</div>';
    if (j.api_error) h += '<div class="al-line al-dim">Профиль: ' + esc(j.api_error) + '</div>';

    var cur = app.getLevel();
    if (level !== null) {
      if (cur === level) {
        h += '<div class="al-line al-good">Уровень уже стоит: ' + level + '</div>';
      } else if (cur > level) {
        h += '<div class="al-line">В игре ' + level + ' ур. — в журнале уже ' + cur + ' ур., не понижаю.</div>';
        h += '<div class="al-row al-actions"><button type="button" class="al-btn" data-al-set="' + level + '">' +
          'Поставить уровень ' + level + '</button>' +
          '<span class="al-line al-dim">Сейчас в журнале: ' + cur + ' ур.</span></div>';
      } else {
        h += '<div class="al-row al-actions"><button type="button" class="al-btn al-primary" data-al-set="' + level + '">' +
          'Поставить уровень ' + level + '</button>' +
          '<span class="al-line al-dim">Сейчас в журнале: ' + cur + ' ур.' +
          (autoEnabled() ? '' : ' · автоподстановка выключена') + '</span></div>';
      }
    } else {
      var rng = actRange(act);
      if (rng && rng.to > rng.from) {
        h += '<div class="al-line al-dim">По гайду ' + esc(act) + ' — это примерно ' + rng.from + '–' + rng.to + ' ур.</div>';
      }
    }

    showStatus(h);
  }

  /* ---------- запрос к серверу ---------- */
  function requestAuto(url) {
    return new Promise(function (resolve, reject) {
      var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        var err = new Error('timeout');
        err.name = 'AbortError';
        reject(err);
      }, FETCH_TIMEOUT_MS);

      var opts = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
      if (ctrl) opts.signal = ctrl.signal;

      fetch(url, opts).then(function (r) {
        return r.text().then(function (t) { return { r: r, t: t }; });
      }).then(function (res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(res);
      }, function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function buildUrl(nick) {
    var base = offline ? REMOTE_BASE : '';
    return base + '/api/auto' + (nick ? '?account=' + encodeURIComponent(nick) : '');
  }

  function setReachable(yes) {
    if (!offline) return;
    offlineEl.hidden = !!yes;
  }

  function failHtml(err, manual) {
    var name = (err && err.name) || '';
    var msg = (err && err.message) ? String(err.message) : String(err);
    if (err && err.isHttp) {
      return '<div class="al-line al-bad">' + esc(msg) + '</div>';
    }
    if (manual) {
      if (name === 'AbortError' || /timeout/i.test(msg)) {
        return '<div class="al-line al-bad">Сервер не ответил за ' + Math.round(FETCH_TIMEOUT_MS / 1000) +
          ' с. Проверь, что запущен Запуск.bat (локальный сервер на порту 8765), и попробуй ещё раз.</div>';
      }
      return '<div class="al-line al-bad">' + (offline
        ? 'Локальный сервер на порту 8765 не отвечает. Запусти Запуск.bat и открой страницу через сервер — тогда автоуровень заработает.'
        : 'Сервер не отвечает. Проверь, что запущен Запуск.bat (локальный сервер на порту 8765).') + '</div>';
    }
    /* тихий автоопрос: уже показанный статус не трогаем */
    if (lastData) return null;
    return '<div class="al-line al-dim">' + (offline
      ? 'Локальный сервер на порту 8765 пока не отвечает — проверю ещё раз через несколько секунд.'
      : 'Сервер пока не отвечает — проверю ещё раз через несколько секунд.') + '</div>';
  }

  function poll(manual, minGap) {
    if (inFlight) return;
    if (!manual && minGap && (Date.now() - lastStart) < minGap) return;

    var nick = String(input.value || '').trim();
    var url = buildUrl(nick);
    inFlight = true;
    lastStart = Date.now();
    lastNickUsed = nick;
    if (manual) setManualBusy(true);

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      inFlight = false;
      if (manual) setManualBusy(false);
      if (pendingManual) { pendingManual = false; pendingPoll = false; detectManual(); }
      else if (pendingPoll) { pendingPoll = false; poll(false, 0); }
    }

    requestAuto(url).then(function (res) {
      if (!res.r.ok) {
        var extra = '';
        try {
          var ej = JSON.parse(res.t);
          if (ej && (ej.error || ej.message)) extra = ' — ' + (ej.error || ej.message);
        } catch (e) {}
        var errHttp = new Error('Сервер ответил HTTP ' + res.r.status + extra + '.');
        errHttp.isHttp = true;
        throw errHttp;
      }
      var j;
      try {
        j = JSON.parse(res.t);
      } catch (e2) {
        var errJson = new Error('Сервер вернул не JSON. Похоже, /api/auto ещё не подключён в server.py — перезапусти Запуск.bat.');
        errJson.isHttp = true;
        throw errJson;
      }
      setReachable(true);
      try { applyResult(j); } finally { finish(); }
    }).catch(function (err) {
      var done = finished;
      finish();
      if (done) return; /* ошибка уже после успешного разбора (например, внутри applyResult) */
      setReachable(!!(err && err.isHttp));
      var html = failHtml(err, manual);
      if (html !== null) showStatus(html);
    });
  }

  function detectManual() {
    if (inFlight) {
      if (!manualBusy) pendingManual = true;
      return;
    }
    var nick = String(input.value || '').trim();
    lsSet(nick);
    showStatus('<div class="al-line al-dim">Смотрю лог игры и профиль…</div>');
    poll(true, 0);
  }

  /* ---------- реакция на смену уровня / этапа ---------- */
  function onRender() {
    var st = app.currentStage();
    var sid = st ? st.id : null;
    if (prevStageId === null) { prevStageId = sid; prevLevel = app.getLevel(); return; }
    if (sid && sid !== prevStageId && st) {
      toast('Новый этап: ' + st.act + ' · ' + st.title);
    }
    prevStageId = sid;
    prevLevel = app.getLevel();
    if (lastData) renderResult(lastData); /* обновить кнопку «Поставить уровень» под новый уровень */
  }

  /* ---------- события ---------- */
  btnDetect.addEventListener('click', detectManual);

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      detectManual();
    }
  });
  input.addEventListener('change', function () {
    var v = String(input.value || '').trim();
    lsSet(v);
    if (v === lastNickUsed) return;
    if (inFlight) { pendingPoll = true; return; }
    poll(false, 0);
  });

  cbAuto.addEventListener('change', function () {
    var on = !!cbAuto.checked;
    setAutoEnabled(on);
    if (on && lastData && lastData.ok === true) applyLevelFromGame(levelOf(lastData));
    if (lastData) renderResult(lastData);
  });

  statusEl.addEventListener('click', function (e) {
    var b = (e.target && e.target.closest) ? e.target.closest('[data-al-set]') : null;
    if (!b) return;
    var lvl = parseInt(b.getAttribute('data-al-set'), 10);
    if (!isFinite(lvl)) return;
    app.setLevel(lvl);
    if (lastData) renderResult(lastData); // кнопка сменится на «Уровень уже стоит»
  });

  window.addEventListener('focus', function () { poll(false, WAKE_MIN_GAP_MS); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) poll(false, WAKE_MIN_GAP_MS);
  });

  /* ---------- старт ---------- */
  var st0 = app.currentStage();
  prevStageId = st0 ? st0.id : null;
  prevLevel = app.getLevel();
  app.on('render', onRender);

  poll(false, 0);
  setInterval(function () {
    if (document.hidden) return;
    poll(false, 0);
  }, POLL_MS);
})();
