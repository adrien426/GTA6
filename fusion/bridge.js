/* Monde Fusion : le bouton globe de chaque jeu.
   Chaque jeu se joue sur place, dans le monde (il s'ouvre depuis son repère lumineux). Le globe permet de
   revenir dans le monde, là où on était, ou d'aller directement à un autre jeu du monde.
   Il ne modifie pas le jeu : il vit dans son propre Shadow DOM, au-dessus de tout.
   Page ouverte seule (hors du monde) : le globe mène au Monde Fusion, et les couleurs suivent le réglage du monde
   (vraies couleurs par défaut, « Tout en vert » si on l'a choisi dans le menu pause). */
(function () {
  if (window.__fusionBridge) return;
  window.__fusionBridge = true;

  var me = document.currentScript;
  var ROOT = new URL('../', me.src);
  var WORLD = me.dataset.world || '';
  var W = window.FUSION_WORLDS || [];
  var fe = null;
  try { fe = window.frameElement; } catch (e) {}
  var inWorld = !!(fe && fe.id === 'minigame-frame');

  function byId(id) { for (var i = 0; i < W.length; i++) if (W[i].id === id) return W[i]; return null; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  /* hors du monde : mêmes couleurs que dans le monde (dans le monde, le filtre de la page du monde s'applique déjà) */
  if (!inWorld) {
    var green = false;
    try { green = localStorage.getItem('fusion-colors') === 'green'; } catch (e) {}
    if (green) {
      var st = document.createElement('style');
      st.textContent = 'html{filter:grayscale(1) sepia(1) hue-rotate(68deg) saturate(2.6) brightness(.97)}';
      (document.head || document.documentElement).appendChild(st);
    }
  }

  function backToWorld() {
    if (inWorld) parent.postMessage({ fusion: 'home', from: WORLD }, '*');
    else location.href = new URL('index.html', ROOT).href;
  }
  function go(id) {
    var w = byId(id);
    if (!w) return;
    if (inWorld) { parent.postMessage({ fusion: 'go', id: id, from: WORLD }, '*'); return; }
    if (id === 'ville') { location.href = new URL('index.html', ROOT).href; return; }
    if (w.url) location.href = new URL(w.url, ROOT).href;
  }

  var host = document.createElement('div');
  host.id = 'fusion-ui';
  host.setAttribute('style', 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000');
  var sh = host.attachShadow({ mode: 'open' });
  var globe = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9M12 3C9.4 5.6 8.1 8.6 8.1 12s1.3 6.4 3.9 9"/></svg>';
  sh.innerHTML =
    '<style>' +
    ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.fab{position:fixed;left:calc(8px + env(safe-area-inset-left,0px));top:42%;width:44px;height:44px;border-radius:50%;border:1px solid rgba(142,240,161,.5);background:rgba(4,26,14,.72);color:#d9ffe3;display:grid;place-items:center;cursor:pointer;padding:0;opacity:.85;transition:opacity .15s,transform .15s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
    '.fab:hover,.fab:focus-visible{opacity:1;transform:scale(1.06)}.fab:focus-visible{outline:2px solid #8ef0a1;outline-offset:2px}' +
    '.veil{position:fixed;inset:0;background:rgba(2,10,6,.6);display:flex;align-items:center;justify-content:center;padding:16px}.veil[hidden]{display:none}' +
    '.sheet{width:min(560px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:#0d1f16;color:#effaf3;border-radius:18px;border:1px solid rgba(142,240,161,.18);box-shadow:0 18px 60px rgba(0,0,0,.55);padding:18px 18px 12px}' +
    '.top{display:flex;align-items:flex-start;gap:12px}h2{margin:0;font-size:24px;line-height:1.1;font-weight:800;flex:1;color:#8ef0a1}' +
    '.x{width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#fff;font-size:20px;cursor:pointer;flex:none}' +
    '.lead{margin:6px 0 14px;font-size:14px;line-height:1.45;color:#a3c4b0}' +
    '.act{display:block;width:100%;min-height:48px;margin-bottom:14px;border-radius:12px;border:0;font-size:16px;font-weight:800;cursor:pointer;background:#3ddc84;color:#04200f}' +
    '.list{display:grid;gap:6px;margin:0;padding:0;list-style:none}' +
    '.w{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:6px 10px 6px 6px;border-radius:12px;border:0;background:rgba(190,255,210,.04);color:inherit;text-align:left;cursor:pointer;text-decoration:none;font-size:15px}' +
    '.w:hover,.w:focus-visible{background:rgba(190,255,210,.1)}.w:focus-visible,.act:focus-visible,.x:focus-visible{outline:2px solid #8ef0a1;outline-offset:1px}' +
    '.w[aria-current]{cursor:default;background:rgba(61,220,132,.12)}' +
    '.ic{width:42px;height:42px;border-radius:10px;display:grid;place-items:center;font-size:22px;flex:none}' +
    '.nm{flex:1;min-width:0}.nm b{display:block;font-size:15px;line-height:1.2}.nm span{display:block;font-size:13px;line-height:1.3;color:#93b6a2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.tag{font-size:12px;color:#c6e3d0;background:rgba(190,255,210,.08);border-radius:999px;padding:3px 9px;white-space:nowrap;flex:none}.here{background:#3ddc84;color:#04200f}' +
    '@media (max-width:420px){.tag:not(.here){display:none}h2{font-size:21px}}@media (prefers-reduced-motion:reduce){.fab{transition:none}}' +
    '</style>' +
    '<button class="fab" type="button" aria-label="Monde Fusion" title="Monde Fusion">' + globe + '</button>' +
    '<div class="veil" hidden><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="fz-t">' +
    '<div class="top"><h2 id="fz-t">Monde Fusion</h2><button class="x" type="button" aria-label="Fermer">✕</button></div>' +
    '<p class="lead"></p><button class="act" type="button" data-do="world"></button><ul class="list"></ul></div></div>';

  var fab = sh.querySelector('.fab'), veil = sh.querySelector('.veil');
  if (me.dataset.fab) fab.setAttribute('style', me.dataset.fab);

  function render() {
    var cur = byId(WORLD);
    sh.querySelector('.lead').textContent = inWorld
      ? 'Tu joues à ' + (cur ? cur.name : 'ce jeu') + ' dans le monde (' + (cur && cur.sub ? cur.sub : 'à sa place sur la carte') + '). Reviens dans le monde là où tu étais, ou va directement à un autre jeu.'
      : 'Ce jeu fait partie du Monde Fusion : un seul monde où tous les jeux sont réunis, chacun à sa place.';
    sh.querySelector('.act').textContent = inWorld ? 'Retour dans le monde' : 'Ouvrir le Monde Fusion';
    sh.querySelector('.list').innerHTML = W.map(function (w) {
      var icon = '<span class="ic" style="background:' + esc(w.color) + '">' + esc(w.emoji) + '</span>';
      var nm = '<span class="nm"><b>' + esc(w.name) + '</b><span>' + esc(w.sub || w.kind) + '</span></span>';
      if (w.id === WORLD) return '<li><div class="w" aria-current="true">' + icon + nm + '<span class="tag here">Tu es ici</span></div></li>';
      if (w.external) return '<li><a class="w" href="' + esc(w.href) + '" target="_blank" rel="noopener">' + icon + nm + '<span class="tag">' + esc(w.kind) + ' ↗</span></a></li>';
      return '<li><button class="w" type="button" data-go="' + esc(w.id) + '">' + icon + nm + '<span class="tag">' + esc(w.kind) + '</span></button></li>';
    }).join('');
  }
  function open() {
    render();
    veil.hidden = false;
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
    sh.querySelector('.act').focus();
  }
  function close() { veil.hidden = true; }

  fab.addEventListener('click', open);
  sh.querySelector('.x').addEventListener('click', close);
  veil.addEventListener('click', function (e) {
    if (e.target === veil) { close(); return; }
    var b = e.target.closest ? e.target.closest('[data-go],[data-do]') : null;
    if (!b) return;
    close();
    if (b.getAttribute('data-do') === 'world') backToWorld();
    else go(b.getAttribute('data-go'));
  });
  /* le jeu ne reçoit pas les clics et touches destinés au panneau */
  ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'touchmove', 'wheel', 'contextmenu', 'keydown', 'keyup'].forEach(function (t) {
    host.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
  });
  window.addEventListener('keydown', function (e) {
    if (veil.hidden) return;
    if (e.key === 'Escape') { close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (!(e.composedPath && e.composedPath().indexOf(host) >= 0)) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('keyup', function (e) {
    if (!veil.hidden && !(e.composedPath && e.composedPath().indexOf(host) >= 0)) e.stopImmediatePropagation();
  }, true);

  (document.documentElement || document.body).appendChild(host);
})();
