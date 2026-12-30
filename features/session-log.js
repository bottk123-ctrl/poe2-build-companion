/* features/session-log.js — панель «Сессия из лога» + подсказка о боссе при входе в зону.
 *
 * Панель живёт в #slot-aside (appendChild, .slot-panel sl-panel): не перерисовывается
 * приложением. Данные — GET /api/session (server.py → auto_level.session_stats):
 * минуты в игре сегодня/за хвост лога, топ зон, последние события (вход в зону,
 * левел-ап, смерть). Опрос раз в 30 с и при focus/visibilitychange.
 *
 * Подсказка о боссе: параллельно опрашиваем GET /api/auto раз в ~11 с (как
 * zone-guide). При СМЕНЕ зоны (первый ответ — только запоминаем зону) ищем
 * совпадение с ENCOUNTERS текущего билда (BuildApp.getData().STAGES[].ENCOUNTERS):
 * название зоны входит в имя босса/опасности или наоборот (регистр и ё→е не важны,
 * плюс совпадение значимого слова зоны с именем босса без скобок). Нашли — тост
 * в #slot-layer на 4.5 с с кнопкой «×»: «Похоже, тут босс: {имя} · {этап}»,
 * первое предложение тактики и напоминание про чек-лист «Перед боссом».
 * Один тост на зону, не чаще раза в 30 с. Нет /api/auto — молча ничего.
 *
 * URL: http — относительный (/api/session, /api/auto), file:// — 127.0.0.1:8765
 * (как zone-guide). Ошибки сети в консоль не пишутся. Стили внутри, префикс sl-.
 * Подключается после app.js; BuildApp.on('build') перечитывает ENCOUNTERS.
 */
(function () {
  'use strict';

  var app = window.BuildApp;
  var PANEL_ID = 'sl-panel';
  var STYLE_ID = 'sl-style';
  var REMOTE_BASE = 'http://127.0.0.1:8765';
  var SESSION_POLL_MS = 30000;
  var AUTO_POLL_MS = 11000;
  var TIMEOUT_MS = 4000;
  var TOAST_MS = 4500;
  var TOAST_FADE_MS = 220;
  var TOAST_COOLDOWN_MS = 30000;
  var FEED_LIMIT = 15;
  var ZONE_LIMIT = 5;
  var STUB_MAIN = 'Лог игры недоступен — запусти через Запуск.bat.';
  var BOSS_HINT = 'Перед боссом — чек-лист „Перед боссом“';

  /* Общие слова-географии: по ним не ищем босса, чтобы не ловить ложные тосты. */
  var STOP_WORDS = {
    'остров': 1, 'замок': 1, 'храм': 1, 'город': 1, 'башня': 1, 'пещера': 1,
    'долина': 1, 'деревня': 1, 'лагерь': 1, 'болото': 1, 'врата': 1, 'ворота': 1,
    'берег': 1, 'река': 1, 'залы': 1, 'земли': 1, 'угодья': 1, 'тропа': 1,
    'проход': 1, 'площадь': 1, 'сады': 1, 'развалины': 1, 'руины': 1,
    'испытание': 1, 'территория': 1, 'топи': 1, 'лес': 1, 'поле': 1, 'сквер': 1,
    'убежище': 1, 'шахта': 1, 'каменоломня': 1, 'грот': 1, 'шпили': 1, 'крипта': 1,
    'усадьба': 1, 'особняк': 1, 'водохранилища': 1
  };

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    '.sl-panel .sec-head{margin-bottom:10px}',
    '.sl-panel [hidden]{display:none !important}',
    '.sl-panel .sl-now{margin:0}',
    '.sl-panel .sl-today-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px}',
    '.sl-panel .sl-today{display:inline-flex;align-items:baseline;flex-wrap:wrap;gap:2px 6px;margin:0;padding:7px 12px 7px 11px;',
    '  border:1px solid rgba(255,138,61,.42);border-left:3px solid var(--ember);border-radius:2px;',
    '  background:linear-gradient(90deg,rgba(255,138,61,.11),rgba(255,138,61,.02) 75%,transparent);',
    '  font:500 13px/1.35 var(--f-body);color:var(--ink-dim)}',
    '.sl-panel .sl-today-v{font:400 17px/1.2 var(--f-display);color:var(--ember);letter-spacing:.01em;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.sl-panel .sl-refresh{margin-left:auto;flex:none;padding:7px 12px;border:1px solid var(--line-2);border-radius:2px;background:#17110d;',
    '  color:var(--ink-dim);font:500 12.5px/1.2 var(--f-body);cursor:pointer;transition:border-color .15s ease,color .15s ease,background .15s ease}',
    '.sl-panel .sl-refresh:hover{border-color:var(--ember);color:var(--ink);background:rgba(255,138,61,.06)}',
    '.sl-panel .sl-refresh:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.sl-panel .sl-sub{margin:7px 0 0;color:var(--mute);font-size:12.5px;line-height:1.4;overflow-wrap:anywhere}',
    '.sl-panel .sl-last{margin:7px 0 0;color:var(--ink-dim);font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.sl-panel .sl-last b{color:var(--ink);font-weight:600}',
    '.sl-panel .sl-offline{margin:2px 0 0;padding:9px 12px;border-left:2px solid var(--brass);background:rgba(217,178,106,.06);',
    '  color:var(--ink-dim);font-size:13px;line-height:1.5}',
    '.sl-panel .sl-offline-main{margin:0}',
    '.sl-panel .sl-offline-main b{color:var(--ink);font-weight:600}',
    '.sl-panel .sl-why{margin:4px 0 0;color:var(--mute);font-size:12px;line-height:1.4;overflow-wrap:anywhere;',
    '  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}',
    '.sl-panel .kicker{margin:16px 0 7px}',
    '.sl-panel .kicker .cnt{color:var(--mute);font-weight:500;font-size:12px}',
    '.sl-panel .sl-zones{display:flex;flex-direction:column;gap:8px}',
    '.sl-panel .sl-zrow{min-width:0}',
    '.sl-panel .sl-zline{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 7px;min-width:0}',
    '.sl-panel .sl-zname{min-width:0;color:var(--ink);font-size:13.5px;font-weight:500;line-height:1.35;overflow-wrap:anywhere}',
    '.sl-panel .sl-zact{flex:none;font-size:11px;line-height:1.55;color:var(--brass);border:1px solid var(--line-2);background:#1d1611;padding:0 6px;border-radius:2px;white-space:nowrap}',
    '.sl-panel .sl-zmin{margin-left:auto;flex:none;color:var(--brass);font-size:12.5px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.sl-panel .sl-zbar{height:4px;margin-top:4px;border-radius:2px;background:#241b15;overflow:hidden}',
    '.sl-panel .sl-zbar i{display:block;height:100%;border-radius:2px;background:linear-gradient(90deg,var(--ember-deep),var(--ember));box-shadow:0 0 8px rgba(255,138,61,.25)}',
    '.sl-panel .sl-feed{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}',
    '.sl-panel .sl-ev{display:grid;grid-template-columns:40px 14px minmax(0,1fr);align-items:baseline;gap:6px;padding:6px 0;border-top:1px solid var(--line);font-size:13.5px;line-height:1.4}',
    '.sl-panel .sl-ev:first-child{border-top:0;padding-top:2px}',
    '.sl-panel .sl-time{font-size:12px;line-height:1.4;color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.sl-panel .sl-ic{text-align:center;font-size:11px;line-height:1.55}',
    '.sl-panel .sl-txt{min-width:0;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.sl-panel .sl-ev--zone .sl-ic{color:var(--ember)}',
    '.sl-panel .sl-ev--zone .sl-txt{color:var(--ink-dim)}',
    '.sl-panel .sl-ev--level .sl-ic{color:var(--brass)}',
    '.sl-panel .sl-ev--level .sl-txt{color:var(--ink)}',
    '.sl-panel .sl-ev--death .sl-ic{color:var(--blood)}',
    '.sl-panel .sl-ev--death .sl-txt{color:#e7a38f}',
    '.sl-panel .sl-ev--other .sl-ic{color:var(--mute)}',
    '.sl-panel .sl-empty{margin:0;padding:2px 0;color:var(--mute);font-size:13px;line-height:1.45}',

    /* тост о боссе в #slot-layer */
    '#slot-layer > .sl-toast{position:fixed;left:50%;top:18px;transform:translate(-50%,-10px);z-index:92;box-sizing:border-box;',
    '  width:min(92vw,480px);padding:11px 38px 11px 15px;border:1px solid var(--ember);border-left:4px solid var(--ember);border-radius:3px;',
    '  background:linear-gradient(180deg,#221811,#17110d);color:var(--ink);font:400 13px/1.45 var(--f-body);text-align:left;',
    '  box-shadow:0 14px 38px rgba(0,0,0,.6),0 0 24px rgba(255,138,61,.18);opacity:0;pointer-events:none;',
    '  transition:opacity .22s ease,transform .22s ease}',
    '#slot-layer > .sl-toast.show{opacity:1;transform:translate(-50%,0);pointer-events:auto}',
    '.sl-toast-x{position:absolute;top:5px;right:7px;width:26px;height:26px;padding:0;border:0;border-radius:2px;background:transparent;',
    '  color:var(--mute);font:400 19px/1 var(--f-body);cursor:pointer}',
    '.sl-toast-x:hover{color:var(--ink);background:rgba(255,255,255,.05)}',
    '.sl-toast-x:focus-visible{outline:2px solid var(--ember);outline-offset:1px}',
    '.sl-toast-head{margin:0;font-size:13.5px;line-height:1.42;color:var(--ink-dim);overflow-wrap:anywhere}',
    '.sl-toast-head b{color:var(--ink);font-weight:600}',
    '.sl-toast-stage{color:var(--brass)}',
    '.sl-toast-text{margin:4px 0 0;color:var(--ink-dim);font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.sl-toast-hint{margin:5px 0 0;color:var(--brass);font-size:12px;line-height:1.4}',
    '@media (max-width:900px){.sl-panel.slot-panel{padding:18px 16px}#slot-layer > .sl-toast{top:10px;width:calc(100vw - 20px)}}'
  ].join('\n');

  /* ======================= РАЗМЕТКА ======================= */
  var PANEL_HTML =
    '<section class="slot-panel sl-panel" id="' + PANEL_ID + '" aria-label="Сессия из лога">' +
      '<div class="sec-head"><h2>Сессия из лога</h2><span class="meta">сколько играл и где</span></div>' +
      '<div class="sl-now">' +
        '<div class="sl-today-row">' +
          '<p class="sl-today"><span class="sl-today-k">Сегодня в игре:</span> <b class="sl-today-v" id="sl-today-v">—</b></p>' +
          '<button type="button" class="sl-refresh" id="sl-refresh">Обновить</button>' +
        '</div>' +
        '<p class="sl-sub" id="sl-sub" hidden></p>' +
        '<p class="sl-last" id="sl-last">Последняя зона: пока не видно</p>' +
      '</div>' +
      '<div class="sl-offline" id="sl-offline" hidden>' +
        '<p class="sl-offline-main">' + STUB_MAIN + '</p>' +
        '<p class="sl-why" id="sl-why" hidden></p>' +
      '</div>' +
      '<div class="sl-body" id="sl-body" hidden>' +
        '<h3 class="kicker">Топ зон по времени <span class="cnt" id="sl-zones-note"></span></h3>' +
        '<div class="sl-zones" id="sl-zones"></div>' +
        '<h3 class="kicker">Последние события <span class="cnt" id="sl-feed-note"></span></h3>' +
        '<ol class="sl-feed" id="sl-feed"></ol>' +
      '</div>' +
    '</section>';

  /* ======================= СОСТОЯНИЕ ======================= */
  var started = false;
  var panel = null;
  var layer = null;
  var todayValEl = null;
  var subEl = null;
  var lastEl = null;
  var offlineEl = null;
  var whyEl = null;
  var bodyEl = null;
  var zonesEl = null;
  var zonesNoteEl = null;
  var feedEl = null;
  var feedNoteEl = null;
  var refreshBtn = null;

  var sessionUrl = REMOTE_BASE + '/api/session';
  var autoUrl = REMOTE_BASE + '/api/auto';

  var session = { status: 'loading', data: null, error: '' };
  var auto = { zone: '', act: '', level: null };
  var prevAutoZone = null;          /* null — ещё не было ни одного зоны от /api/auto */
  var encounters = [];
  var lastToastZone = '';
  var lastToastAt = 0;
  var toastTimer = null;
  var sessionBusy = false;
  var autoBusy = false;

  /* ======================= УТИЛИТЫ ======================= */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function clearNode(el) {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  }

  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  function fmtMin(min) {
    var n = Math.max(0, Math.round(num(min)));
    if (n < 60) return n + ' мин';
    var h = Math.floor(n / 60), m = n % 60;
    return m ? (h + ' ч ' + m + ' мин') : (h + ' ч');
  }

  function fmtZoneMin(z) {
    var mins = num(z && z.minutes);
    var secs = num(z && z.seconds);
    if (mins <= 0 && secs > 0) return '<1 мин';
    return fmtMin(mins);
  }

  function timeOf(ev) {
    if (ev && typeof ev.time === 'string' && /^\d{1,2}:\d{2}/.test(ev.time)) {
      return ev.time.slice(0, 5);
    }
    if (ev && typeof ev.ts === 'number' && isFinite(ev.ts)) {
      var d = new Date(ev.ts * 1000);
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    return '';
  }

  function normText(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-z0-9а-я]+/g, ' ')
      .replace(/^\s+|\s+$/g, '');
  }

  function firstSentence(text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    if (!t) return '';
    var m = /^(.+?[.!?])(?:\s|$)/.exec(t);
    var s = m ? m[1] : t;
    if (s.length > 140) {
      s = s.slice(0, 137);
      s = s.replace(/\s+\S*$/, '');
      s = s.replace(/[\s.,;:!?\-–—]+$/, '') + '…';
    }
    return s;
  }

  function apiUrl(path) {
    try {
      if (app && typeof app.isSync === 'function' && app.isSync()) return path;
    } catch (e) {}
    return REMOTE_BASE + path;
  }

  function getJson(url, timeoutMs, done) {
    if (typeof fetch !== 'function') { done('http'); return; }
    var ctrl = null, timer = null, finished = false;
    try {
      if (typeof AbortController !== 'undefined') ctrl = new AbortController();
    } catch (e) { ctrl = null; }

    function finish(err, data) {
      if (finished) return;
      finished = true;
      if (timer) { clearTimeout(timer); timer = null; }
      done(err, data);
    }

    timer = setTimeout(function () {
      if (finished) return;
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      finish('timeout');
    }, timeoutMs);

    var opts = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (ctrl) opts.signal = ctrl.signal;
    var p;
    try {
      p = fetch(url, opts);
    } catch (e) {
      finish('net');
      return;
    }
    Promise.resolve(p).then(function (res) {
      if (!res || !res.ok) throw new Error('http');
      return res.json();
    }).then(function (j) {
      finish(null, j);
    }).catch(function () {
      finish('net');
    });
  }

  /* ======================= ПАНЕЛЬ: ОТРИСОВКА ======================= */
  function buildZoneRow(z, maxSec) {
    var row = document.createElement('div');
    row.className = 'sl-zrow';

    var line = document.createElement('div');
    line.className = 'sl-zline';

    var name = document.createElement('span');
    name.className = 'sl-zname';
    name.textContent = z && z.zone ? String(z.zone) : '—';
    line.appendChild(name);

    if (z && z.act) {
      var act = document.createElement('span');
      act.className = 'sl-zact';
      act.textContent = String(z.act);
      line.appendChild(act);
    }

    var min = document.createElement('span');
    min.className = 'sl-zmin';
    min.textContent = fmtZoneMin(z);
    line.appendChild(min);

    var bar = document.createElement('div');
    bar.className = 'sl-zbar';
    bar.setAttribute('aria-hidden', 'true');
    var fill = document.createElement('i');
    var secs = num(z && z.seconds);
    if (secs <= 0) secs = num(z && z.minutes) * 60;
    var pct = maxSec > 0 ? Math.round(secs / maxSec * 100) : 0;
    if (pct > 0 && pct < 4) pct = 4;
    fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    bar.appendChild(fill);

    row.appendChild(line);
    row.appendChild(bar);
    return row;
  }

  function renderZones(zones) {
    clearNode(zonesEl);
    var list = Array.isArray(zones) ? zones.slice(0, ZONE_LIMIT) : [];
    if (!list.length) {
      var p = document.createElement('p');
      p.className = 'sl-empty';
      p.textContent = 'Пока нет данных о зонах.';
      zonesEl.appendChild(p);
      return;
    }
    var maxSec = 0;
    list.forEach(function (z) {
      var s = num(z && z.seconds);
      if (s <= 0) s = num(z && z.minutes) * 60;
      if (s > maxSec) maxSec = s;
    });
    list.forEach(function (z) { zonesEl.appendChild(buildZoneRow(z, maxSec)); });
  }

  var FEED_ICON = { zone: '◆', level: '▲', death: '✕', other: '•' };

  function renderFeed(events) {
    clearNode(feedEl);
    var list = Array.isArray(events) ? events.slice(0, FEED_LIMIT) : [];
    if (!list.length) {
      var li = document.createElement('li');
      li.className = 'sl-empty';
      li.textContent = 'Пока нет событий — зайди в игру.';
      feedEl.appendChild(li);
      return;
    }
    list.forEach(function (ev) {
      var kind = (ev && typeof ev.kind === 'string' && FEED_ICON[ev.kind]) ? ev.kind : 'other';
      var item = document.createElement('li');
      item.className = 'sl-ev sl-ev--' + kind;

      var time = document.createElement('span');
      time.className = 'sl-time';
      time.textContent = timeOf(ev) || '—';

      var ic = document.createElement('span');
      ic.className = 'sl-ic';
      ic.setAttribute('aria-hidden', 'true');
      ic.textContent = FEED_ICON[kind];

      var txt = document.createElement('span');
      txt.className = 'sl-txt';
      txt.textContent = ev && ev.text != null ? String(ev.text) : '';

      item.appendChild(time);
      item.appendChild(ic);
      item.appendChild(txt);
      feedEl.appendChild(item);
    });
  }

  function currentZoneInfo() {
    if (auto.zone) return { zone: auto.zone, act: auto.act || '' };
    if (session.status === 'ok' && session.data && session.data.zone) {
      return {
        zone: String(session.data.zone),
        act: session.data.act ? String(session.data.act) : ''
      };
    }
    return null;
  }

  function setLastZone(info) {
    if (!lastEl) return;
    clearNode(lastEl);
    if (!info || !info.zone) {
      lastEl.appendChild(document.createTextNode('Последняя зона: пока не видно'));
      return;
    }
    lastEl.appendChild(document.createTextNode('Последняя зона: '));
    var b = document.createElement('b');
    b.textContent = (info.act ? info.act + ' · ' : '') + info.zone;
    lastEl.appendChild(b);
  }

  function updateLastZone() {
    setLastZone(currentZoneInfo());
  }

  function renderSession() {
    if (!panel) return;
    if (session.status === 'loading') {
      todayValEl.textContent = '…';
      subEl.hidden = true;
      offlineEl.hidden = true;
      bodyEl.hidden = true;
      setLastZone(currentZoneInfo());
      return;
    }
    if (session.status !== 'ok' || !session.data) {
      todayValEl.textContent = '—';
      subEl.hidden = true;
      offlineEl.hidden = false;
      bodyEl.hidden = true;
      var why = session.status === 'offline'
        ? 'Сервер на 127.0.0.1:8765 не отвечает.'
        : (session.error || '');
      whyEl.hidden = !why;
      whyEl.textContent = why;
      setLastZone(currentZoneInfo());
      return;
    }
    var d = session.data;
    todayValEl.textContent = fmtMin(d.today_minutes);
    var total = num(d.total_minutes);
    if (total > 0) {
      subEl.hidden = false;
      subEl.textContent = 'Всего в логе: ' + fmtMin(total) + (d.character ? ' · персонаж ' + d.character : '');
    } else {
      subEl.hidden = true;
    }
    offlineEl.hidden = true;
    bodyEl.hidden = false;
    setLastZone(currentZoneInfo());

    var zToday = Array.isArray(d.zones_today) ? d.zones_today : [];
    var zTop = Array.isArray(d.top_zones) ? d.top_zones : [];
    var useToday = zToday.length > 0;
    var zones = useToday ? zToday : zTop;
    zonesNoteEl.textContent = zones.length ? (useToday ? 'сегодня' : 'за всё время') : '';
    renderZones(zones);

    var events = Array.isArray(d.last_events) ? d.last_events : [];
    feedNoteEl.textContent = events.length ? 'новые сверху' : '';
    renderFeed(events);
  }

  /* ======================= ОПРОС /api/session ======================= */
  function pollSession() {
    if (sessionBusy) return;
    sessionBusy = true;
    getJson(sessionUrl, TIMEOUT_MS, function (err, j) {
      sessionBusy = false;
      if (err) {
        session = { status: 'offline', data: null, error: '' };
      } else if (j && j.ok === true) {
        session = { status: 'ok', data: j, error: '' };
      } else {
        session = { status: 'empty', data: null, error: (j && j.error) ? String(j.error) : '' };
      }
      renderSession();
    });
  }

  /* ======================= ПОДСКАЗКА О БОССЕ ======================= */
  function rebuildEncounters() {
    encounters = [];
    try {
      var data = (app && typeof app.getData === 'function') ? app.getData() : null;
      var stages = (data && Array.isArray(data.STAGES)) ? data.STAGES : [];
      stages.forEach(function (st, si) {
        if (!st) return;
        var list = Array.isArray(st.ENCOUNTERS) ? st.ENCOUNTERS : [];
        var stageLabel = [];
        if (st.act) stageLabel.push(String(st.act));
        if (st.title) stageLabel.push(String(st.title));
        var label = stageLabel.join(' · ') || ('Этап ' + (si + 1));
        list.forEach(function (enc) {
          if (!enc) return;
          var name = enc.name != null ? String(enc.name).trim() : '';
          if (!name) return;
          var text = enc.text != null ? String(enc.text).trim() : '';
          var paren = name.indexOf('(');
          var title = paren >= 0 ? name.slice(0, paren) : name;
          encounters.push({
            name: name,
            norm: normText(name),
            titleNorm: normText(title),
            text: text,
            stage: label,
            from: typeof st.from === 'number' ? st.from : null,
            to: typeof st.to === 'number' ? st.to : null
          });
        });
      });
    } catch (e) {
      encounters = [];
    }
  }

  function padded(s) { return ' ' + s + ' '; }

  function encounterMatches(enc, zoneNorm) {
    if (!enc || !enc.norm || !zoneNorm) return false;
    var zp = padded(zoneNorm);
    var ep = padded(enc.norm);
    if (zoneNorm.length >= 3 && ep.indexOf(zp) >= 0) return true;
    if (enc.norm.length >= 3 && zp.indexOf(ep) >= 0) return true;
    /* значимое слово зоны в имени босса без скобок: «Огамское поместье» ↔ «…поместье…» */
    if (enc.titleNorm && enc.titleNorm.length >= 3) {
      var tw = padded(enc.titleNorm);
      var zw = zoneNorm.split(' ');
      for (var i = 0; i < zw.length; i++) {
        var w = zw[i];
        if (w.length < 5 || STOP_WORDS[w]) continue;
        if (tw.indexOf(' ' + w + ' ') >= 0) return true;
      }
    }
    return false;
  }

  function findEncounter(zone) {
    var zn = normText(zone);
    if (!zn || !encounters.length) return null;
    var matches = [];
    for (var i = 0; i < encounters.length; i++) {
      if (encounterMatches(encounters[i], zn)) matches.push(encounters[i]);
    }
    if (!matches.length) return null;
    var lvl = null;
    try {
      if (app && typeof app.getLevel === 'function') {
        var v = app.getLevel();
        if (typeof v === 'number' && isFinite(v)) lvl = v;
      }
    } catch (e) { lvl = null; }
    if (lvl != null) {
      for (var j = 0; j < matches.length; j++) {
        var m = matches[j];
        if (m.from != null && m.to != null && lvl >= m.from && lvl <= m.to) return m;
      }
    }
    return matches[0];
  }

  function removeToast() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (!layer) return;
    var old = layer.querySelectorAll('.sl-toast');
    for (var i = 0; i < old.length; i++) {
      if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    }
  }

  function showBossToast(enc, zone) {
    if (!layer) return;
    removeToast();
    var toast = document.createElement('div');
    toast.className = 'sl-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.setAttribute('data-zone', zone || '');

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'sl-toast-x';
    close.setAttribute('aria-label', 'Закрыть подсказку');
    close.textContent = '×';
    close.addEventListener('click', function () { removeToast(); });
    toast.appendChild(close);

    var head = document.createElement('p');
    head.className = 'sl-toast-head';
    head.appendChild(document.createTextNode('Похоже, тут босс: '));
    var nm = document.createElement('b');
    nm.textContent = enc.name;
    head.appendChild(nm);
    if (enc.stage) {
      head.appendChild(document.createTextNode(' · '));
      var st = document.createElement('span');
      st.className = 'sl-toast-stage';
      st.textContent = enc.stage;
      head.appendChild(st);
    }
    toast.appendChild(head);

    var sent = firstSentence(enc.text);
    if (sent) {
      var p = document.createElement('p');
      p.className = 'sl-toast-text';
      p.textContent = sent;
      toast.appendChild(p);
    }
    var hint = document.createElement('p');
    hint.className = 'sl-toast-hint';
    hint.textContent = BOSS_HINT;
    toast.appendChild(hint);

    layer.appendChild(toast);
    void toast.offsetWidth;
    toast.classList.add('show');
    toastTimer = setTimeout(function () {
      toastTimer = null;
      toast.classList.remove('show');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, TOAST_FADE_MS);
    }, TOAST_MS);
  }

  function maybeBossToast(zone) {
    var key = normText(zone);
    if (!key) return;
    if (key === lastToastZone) return;
    var now = Date.now();
    if (lastToastAt && (now - lastToastAt) < TOAST_COOLDOWN_MS) return;
    var enc = findEncounter(zone);
    if (!enc) return;
    lastToastZone = key;
    lastToastAt = now;
    showBossToast(enc, zone);
  }

  /* ======================= ОПРОС /api/auto ======================= */
  function pollAuto() {
    if (autoBusy) return;
    autoBusy = true;
    getJson(autoUrl, TIMEOUT_MS, function (err, j) {
      autoBusy = false;
      if (err || !j || j.ok !== true) return;  /* нет /api/auto — молча пропускаем */
      var zone = j.zone != null ? String(j.zone).trim() : '';
      auto = {
        zone: zone,
        act: j.act ? String(j.act) : '',
        level: (typeof j.level === 'number' && isFinite(j.level)) ? j.level : null
      };
      if (zone) {
        if (prevAutoZone !== null && zone !== prevAutoZone) {
          maybeBossToast(zone);
        }
        prevAutoZone = zone;
      }
      updateLastZone();
    });
  }

  /* ======================= ЖИЗНЕННЫЙ ЦИКЛ ======================= */
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function onBuild() {
    rebuildEncounters();
    updateLastZone();
  }

  function onRefreshClick() {
    pollSession();
  }

  function onFocus() {
    pollSession();
    pollAuto();
  }

  function onVisibility() {
    if (!document.hidden) onFocus();
  }

  function start() {
    if (started) return true;
    app = app || window.BuildApp;
    var slot = document.getElementById('slot-aside');
    if (!app || typeof app.getData !== 'function' || !slot) return false;
    if (document.getElementById(PANEL_ID)) { started = true; return true; }
    started = true;

    injectStyle();
    layer = document.getElementById('slot-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'slot-layer';
      document.body.appendChild(layer);
    }

    var holder = document.createElement('div');
    holder.innerHTML = PANEL_HTML;
    panel = holder.firstChild;

    todayValEl = panel.querySelector('#sl-today-v');
    subEl = panel.querySelector('#sl-sub');
    lastEl = panel.querySelector('#sl-last');
    offlineEl = panel.querySelector('#sl-offline');
    whyEl = panel.querySelector('#sl-why');
    bodyEl = panel.querySelector('#sl-body');
    zonesEl = panel.querySelector('#sl-zones');
    zonesNoteEl = panel.querySelector('#sl-zones-note');
    feedEl = panel.querySelector('#sl-feed');
    feedNoteEl = panel.querySelector('#sl-feed-note');
    refreshBtn = panel.querySelector('#sl-refresh');

    if (refreshBtn) refreshBtn.addEventListener('click', onRefreshClick);

    slot.appendChild(panel);

    sessionUrl = apiUrl('/api/session');
    autoUrl = apiUrl('/api/auto');

    rebuildEncounters();
    if (typeof app.on === 'function') app.on('build', onBuild);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    renderSession();
    pollSession();
    pollAuto();
    setInterval(pollSession, SESSION_POLL_MS);
    setInterval(pollAuto, AUTO_POLL_MS);

    window.BuildSessionLog = {
      panel: panel,
      pollSession: pollSession,
      pollAuto: pollAuto,
      refresh: pollSession,
      rebuildEncounters: rebuildEncounters
    };
    return true;
  }

  if (!start()) {
    var tries = 0;
    var boot = function () {
      if (start()) return;
      if (++tries < 40) setTimeout(boot, 50);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
