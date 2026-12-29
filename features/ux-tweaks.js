/* ux-tweaks.js — мелкие удобства: крупный шрифт, «свернуть этапы», «наверх», заметки.
   Подключается после app.js. Использует только window.BuildApp (v1) и слоты #slot-tools / #slot-aside / #slot-layer. */
(function(){
  'use strict';

  var B = window.BuildApp;
  if (!B) return;

  var BIG_KEY = 'poe2-duelist-bigtext';

  /* ---------- styles ---------- */
  var CSS = [
    /* крупный шрифт: все размеры в px, поэтому масштабируем body через zoom */
    'html.big-text body{zoom:1.15}',

    /* панель управления в #slot-tools */
    '.ux-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 16px;font-size:13px;line-height:1.2}',
    '.ux-label{color:var(--mute);font-size:13px}',
    '.ux-btn{font:500 13px/1 var(--f-body);color:var(--ink);background:#1b1511;border:1px solid var(--line-2);border-radius:2px;padding:8px 12px;cursor:pointer;transition:border-color .15s ease,color .15s ease,background-color .15s ease}',
    '.ux-btn:hover{border-color:var(--ember);color:var(--ember)}',
    '.ux-btn:active{background:#221810}',
    '.ux-btn:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.ux-btn[aria-pressed="true"]{border-color:var(--ember);color:var(--ember);background:#221810}',

    /* заметки в #slot-aside */
    '.ux-notes .sec-head{margin-bottom:8px}',
    '.ux-notes-hint{margin:0 0 10px;color:var(--mute);font-size:12.5px;line-height:1.45}',
    '.ux-notes-input{display:block;width:100%;min-height:132px;resize:vertical;background:#110d0a;border:1px solid var(--line-2);border-radius:2px;color:var(--ink);font:400 14px/1.5 var(--f-body);padding:10px 12px;caret-color:var(--ember)}',
    '.ux-notes-input::placeholder{color:var(--mute);opacity:.8}',
    '.ux-notes-input:focus{outline:2px solid var(--ember);outline-offset:1px;border-color:var(--ember)}',
    '.ux-notes-status{min-height:18px;margin-top:6px;font:500 12.5px/18px var(--f-body);color:var(--ok);text-align:right;opacity:0;transition:opacity .2s ease}',
    '.ux-notes-status.show{opacity:1}',

    /* тост в #slot-layer */
    '#slot-layer > .ux-toast{pointer-events:none;position:absolute;left:50%;bottom:22px;transform:translateX(-50%);max-width:calc(100vw - 32px);background:#1b1511;border:1px solid var(--line-2);border-left:3px solid var(--ember);border-radius:2px;color:var(--ink);padding:10px 14px;font:500 13px/1.3 var(--f-body);box-shadow:0 8px 24px rgba(0,0,0,.45);opacity:0;transition:opacity .2s ease}',
    '#slot-layer > .ux-toast.show{opacity:1}'
  ].join('\n');

  (function injectStyles(){
    if (document.getElementById('ux-tweaks-style')) return;
    var st = document.createElement('style');
    st.id = 'ux-tweaks-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  })();

  function readBig(){
    try { return localStorage.getItem(BIG_KEY) === '1'; } catch (e) { return false; }
  }
  function writeBig(on){
    try { localStorage.setItem(BIG_KEY, on ? '1' : '0'); } catch (e) {}
  }

  var layer = document.getElementById('slot-layer');

  /* ---------- toast ---------- */
  var toastEl = null, toastTimer = null, toastRemoveTimer = null;
  function toast(msg){
    if (!layer) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'ux-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
    }
    clearTimeout(toastTimer);
    clearTimeout(toastRemoveTimer);
    toastEl.textContent = msg;
    if (toastEl.parentNode !== layer) layer.appendChild(toastEl);
    void toastEl.offsetWidth; /* перезапуск анимации появления */
    toastEl.classList.add('show');
    toastTimer = setTimeout(function(){
      toastEl.classList.remove('show');
      toastRemoveTimer = setTimeout(function(){
        if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
      }, 220);
    }, 2000);
  }

  /* ---------- 1. панель управления в #slot-tools ---------- */
  var toolsSlot = document.getElementById('slot-tools');
  var fontBtn = null;

  if (toolsSlot) {
    var bar = document.createElement('div');
    bar.className = 'slot-panel ux-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Вид и переходы');
    bar.innerHTML =
      '<span class="ux-label">Вид:</span>' +
      '<button type="button" class="ux-btn" id="ux-font" aria-pressed="false">Шрифт: обычный</button>' +
      '<button type="button" class="ux-btn" id="ux-collapse">Свернуть этапы</button>' +
      '<button type="button" class="ux-btn" id="ux-top">Наверх</button>';
    toolsSlot.appendChild(bar);

    fontBtn = bar.querySelector('#ux-font');
    var collapseBtn = bar.querySelector('#ux-collapse');
    var topBtn = bar.querySelector('#ux-top');

    function applyBig(on, persist){
      on = !!on;
      document.documentElement.classList.toggle('big-text', on);
      if (fontBtn) {
        fontBtn.textContent = on ? 'Шрифт: крупный' : 'Шрифт: обычный';
        fontBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (persist) writeBig(on);
    }

    applyBig(readBig(), false);

    fontBtn.addEventListener('click', function(){
      applyBig(!document.documentElement.classList.contains('big-text'), true);
    });

    collapseBtn.addEventListener('click', function(){
      var stages = B.getData().STAGES || [];
      var anyOpen = stages.some(function(s){ return B.isOpen(s.id); });
      if (!anyOpen) { toast('Этапы уже свёрнуты'); return; }
      B.closeAllStages();
      var now = document.getElementById('now');
      if (now && now.scrollIntoView) now.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    topBtn.addEventListener('click', function(){
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      catch (e) { window.scrollTo(0, 0); }
    });
  }

  /* ---------- 2. панель «Заметки» в #slot-aside ---------- */
  var asideSlot = document.getElementById('slot-aside');

  if (asideSlot) {
    var panel = document.createElement('section');
    panel.className = 'slot-panel ux-notes';
    panel.setAttribute('aria-labelledby', 'ux-notes-title');
    panel.innerHTML =
      '<div class="sec-head"><h2 id="ux-notes-title">Заметки</h2></div>' +
      '<p class="ux-notes-hint">Свой ник, что купить, что проверить. Сохраняется вместе с прогрессом.</p>' +
      '<textarea id="ux-notes" class="ux-notes-input" rows="6" spellcheck="false" aria-labelledby="ux-notes-title" placeholder="Например: ник в игре, сколько дивов на Жертву Оро, что бесит…"></textarea>' +
      '<div class="ux-notes-status" aria-live="polite"></div>';
    asideSlot.appendChild(panel);

    var ta = panel.querySelector('#ux-notes');
    var status = panel.querySelector('.ux-notes-status');
    var saveTimer = null, statusTimer = null, dirty = false;

    function notesFromState(){
      var n = B.getState().notes;
      return typeof n === 'string' ? n : '';
    }

    ta.value = notesFromState();

    function showSaved(){
      status.textContent = 'Сохранено';
      status.classList.add('show');
      clearTimeout(statusTimer);
      statusTimer = setTimeout(function(){ status.classList.remove('show'); }, 1200);
    }

    function flush(){
      clearTimeout(saveTimer);
      saveTimer = null;
      if (!dirty) return;
      dirty = false;
      var val = ta.value;
      B.setNotes(val);
      if (notesFromState() === val) showSaved();
    }

    ta.addEventListener('input', function(){
      dirty = true;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flush, 400);
    });

    /* ушёл из поля — сохраняем сразу, не дожидаясь debounce */
    ta.addEventListener('blur', function(){
      if (dirty) flush();
    });

    B.on('render', function(){
      if (dirty || saveTimer) return;               /* ещё не сохранённый набор не трогаем */
      if (document.activeElement === ta) return;    /* человек печатает — не прыгаем курсором */
      var actual = notesFromState();
      if (ta.value !== actual) ta.value = actual;
    });
  }
})();
