/* features/cheatsheet.js — карточка «Шпаргалка»: ротация на пачки и босса по текущему этапу.
   Читает window.BUILD_ROTATIONS[stage.id] и API window.BuildApp (v1). Стили и разметка — с префиксом ch-. */
(function(){
  'use strict';

  var STYLE_ID = 'ch-style';
  var CARD_ID = 'ch-card';

  var CSS = [
    '.ch-card{position:relative;min-width:0;padding:18px 24px 20px;color:var(--ink);',
    '  border:1px solid var(--line);border-radius:4px;',
    '  background:linear-gradient(180deg,var(--panel-hi),#161110 90%);',
    '  font-family:var(--f-body)}',
    '.ch-card[hidden]{display:none}',
    '.ch-head{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:3px 18px;margin-bottom:13px}',
    '.ch-title{margin:0;font:400 19px/1.2 var(--f-display);letter-spacing:.01em;color:var(--ink)}',
    '.ch-meta{margin:0;color:var(--ink-dim);font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums}',

    /* главный блок — босс */
    '.ch-boss{position:relative;padding:12px 18px 14px;border:1px solid rgba(255,138,61,.24);',
    '  border-left:3px solid var(--ember);border-radius:3px;',
    '  background:radial-gradient(420px 120px at 0% 0%,rgba(255,138,61,.14),transparent 72%),',
    '    linear-gradient(90deg,rgba(255,138,61,.075),rgba(255,138,61,.015) 62%,rgba(255,138,61,0)),#17110d}',
    '.ch-boss[hidden]{display:none}',
    '.ch-label{display:flex;align-items:center;gap:8px;margin:0 0 6px;font:600 13px/1.3 var(--f-body);',
    '  letter-spacing:.01em;color:var(--ink-dim)}',
    '.ch-label::before{content:"";flex:none;width:5px;height:5px;background:var(--line-2);transform:rotate(45deg)}',
    '.ch-boss .ch-label{color:#ffbd8f}',
    '.ch-boss .ch-label::before{width:7px;height:7px;background:var(--ember);box-shadow:0 0 10px rgba(255,138,61,.55)}',
    '.ch-boss-line{margin:0;font:400 clamp(18px,1.55vw,20px)/1.38 var(--f-display);color:var(--ink);',
    '  overflow-wrap:break-word;text-wrap:pretty}',

    /* пачки и «не делай» — рядом на широком экране */
    '.ch-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 24px;margin-top:15px;',
    '  padding-top:14px;border-top:1px solid var(--line)}',
    '.ch-cols[hidden]{display:none}',
    '.ch-cols--single{grid-template-columns:minmax(0,1fr)}',
    '.ch-packs,.ch-dont{min-width:0}',
    '.ch-packs[hidden],.ch-dont[hidden]{display:none}',
    '.ch-packs .ch-label::before{background:var(--brass)}',
    '.ch-packs-line{margin:0;font:400 17px/1.42 var(--f-display);color:var(--ink);overflow-wrap:break-word}',
    '.ch-dont{padding-left:24px;border-left:1px solid var(--line)}',
    '.ch-dont .ch-label{color:#e7a38f}',
    '.ch-dont .ch-label::before{background:var(--blood)}',
    '.ch-cols--single .ch-dont{padding-left:0;border-left:0}',
    '.ch-dont-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}',
    '.ch-dont-list li{position:relative;padding-left:15px;color:var(--ink-dim);font-size:14px;line-height:1.48;overflow-wrap:break-word}',
    '.ch-dont-list li::before{content:"";position:absolute;left:1px;top:.58em;width:5px;height:5px;',
    '  background:var(--blood);transform:rotate(45deg)}',

    '@media (max-width:700px){',
    '  .ch-card{padding:16px 16px 18px}',
    '  .ch-head{margin-bottom:12px}',
    '  .ch-boss{padding:11px 14px 13px}',
    '  .ch-boss-line{font-size:18px}',
    '  .ch-cols{grid-template-columns:minmax(0,1fr);gap:14px;margin-top:14px;padding-top:13px}',
    '  .ch-packs-line{font-size:16px}',
    '  .ch-dont{padding-left:0;padding-top:13px;border-left:0;border-top:1px solid var(--line)}',
    '  .ch-cols--single .ch-dont{padding-top:0;border-top:0}',
    '}'
  ].join('\n');

  var mounted = false;
  var refs = null;
  var lastDontKey = null;

  function el(tag, cls, text){
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function setText(node, text){
    if (node.textContent !== text) node.textContent = text;
  }

  function injectStyle(){
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function cleanText(value){
    return typeof value === 'string' ? value.trim() : '';
  }

  function cleanList(value){
    var out = [];
    if (Array.isArray(value)){
      for (var i = 0; i < value.length; i++){
        var item = cleanText(value[i]);
        if (item) out.push(item);
      }
    } else {
      var single = cleanText(value);
      if (single) out.push(single);
    }
    return out;
  }

  function build(){
    injectStyle();

    var card = el('section', 'ch-card');
    card.id = CARD_ID;
    card.hidden = true;
    card.setAttribute('aria-labelledby', 'ch-title');

    var head = el('header', 'ch-head');
    var title = el('h2', 'ch-title', 'Шпаргалка');
    title.id = 'ch-title';
    var meta = el('p', 'ch-meta', '');
    head.appendChild(title);
    head.appendChild(meta);

    var boss = el('div', 'ch-boss');
    boss.setAttribute('data-ch-block', 'boss');
    var bossLabel = el('h3', 'ch-label', 'Босс');
    var bossLine = el('p', 'ch-boss-line', '');
    boss.appendChild(bossLabel);
    boss.appendChild(bossLine);

    var cols = el('div', 'ch-cols');

    var packs = el('div', 'ch-packs');
    packs.setAttribute('data-ch-block', 'packs');
    var packsLabel = el('h3', 'ch-label', 'Пачки');
    var packsLine = el('p', 'ch-packs-line', '');
    packs.appendChild(packsLabel);
    packs.appendChild(packsLine);

    var dont = el('div', 'ch-dont');
    dont.setAttribute('data-ch-block', 'dont');
    var dontLabel = el('h3', 'ch-label', 'Не делай');
    var dontList = el('ul', 'ch-dont-list', '');
    dont.appendChild(dontLabel);
    dont.appendChild(dontList);

    cols.appendChild(packs);
    cols.appendChild(dont);

    var body = el('div', 'ch-body');
    body.appendChild(boss);
    body.appendChild(cols);

    card.appendChild(head);
    card.appendChild(body);

    refs = {
      card: card,
      meta: meta,
      boss: boss,
      bossLine: bossLine,
      cols: cols,
      packs: packs,
      packsLine: packsLine,
      dont: dont,
      dontList: dontList
    };
    return card;
  }

  function clearList(list){
    while (list.firstChild) list.removeChild(list.firstChild);
  }

  function hideCard(){
    if (!refs) return;
    refs.card.hidden = true;
    refs.card.removeAttribute('data-stage');
    setText(refs.meta, '');
    setText(refs.bossLine, '');
    setText(refs.packsLine, '');
    refs.boss.hidden = true;
    refs.packs.hidden = true;
    refs.dont.hidden = true;
    refs.cols.hidden = true;
    refs.cols.classList.remove('ch-cols--single');
    clearList(refs.dontList);
    lastDontKey = '';
  }

  function refresh(){
    var app = window.BuildApp;
    if (!mounted || !refs || !app || typeof app.currentStage !== 'function') return;

    var stage = app.currentStage();
    var rotations = window.BUILD_ROTATIONS;
    var stageId = stage && stage.id != null ? String(stage.id) : '';
    var rot = null;

    if (stageId && rotations && typeof rotations === 'object' && !Array.isArray(rotations)){
      rot = rotations[stageId];
    }
    if (!rot || typeof rot !== 'object' || Array.isArray(rot)){
      hideCard();
      return;
    }

    var packsText = cleanText(rot.packs);
    var bossText = cleanText(rot.boss);
    var dontItems = cleanList(rot.dont);

    if (!packsText && !bossText && !dontItems.length){
      hideCard();
      return;
    }

    var metaParts = [];
    if (cleanText(stage.act)) metaParts.push(cleanText(stage.act));
    if (stage.from != null && stage.to != null) metaParts.push(stage.from + '–' + stage.to + ' ур.');
    if (cleanText(stage.title)) metaParts.push(cleanText(stage.title));
    setText(refs.meta, metaParts.join(' · '));

    setText(refs.bossLine, bossText);
    refs.boss.hidden = !bossText;

    setText(refs.packsLine, packsText);
    refs.packs.hidden = !packsText;

    var dontKey = dontItems.join('\n');
    if (dontKey !== lastDontKey){
      clearList(refs.dontList);
      for (var i = 0; i < dontItems.length; i++){
        refs.dontList.appendChild(el('li', '', dontItems[i]));
      }
      lastDontKey = dontKey;
    }
    refs.dont.hidden = !dontItems.length;

    refs.cols.hidden = !packsText && !dontItems.length;
    refs.cols.classList.toggle('ch-cols--single', !(packsText && dontItems.length));

    refs.card.setAttribute('data-stage', stageId);
    refs.card.hidden = false;
  }

  function init(){
    if (mounted) return;
    var app = window.BuildApp;
    var slot = document.getElementById('slot-top');
    if (!app || !slot || typeof app.getData !== 'function' || typeof app.currentStage !== 'function') return;
    if (document.getElementById(CARD_ID)) { mounted = true; return; }

    var card = build();
    slot.appendChild(card);
    mounted = true;

    if (typeof app.on === 'function') app.on('render', refresh);
    refresh();

    window.BuildCheatsheet = { refresh: refresh, el: card };
  }

  /* Ждём DOMContentLoaded, чтобы карточка встала в #slot-top после «Следующего шага»,
     даже если этот скрипт подключён раньше next-step.js. */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
