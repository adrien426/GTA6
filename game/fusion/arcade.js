/* Monde Fusion : la salle d'arcade Néon Arcade, sur la grande route de l'ouest (côté sud).
   Des bornes pour tous les jeux du monde (Scarabolide, FC 2027, Fusion Fighters… : la borne ouvre le jeu
   d'origine en plein écran), des jeux d'arcade à nous (fusion/arcade-games.js : hockey sur table, pince à
   peluches, basket, course, tir spatial, casse-briques, tape-taupe, frappe-fort, piste à boules),
   un changeur de jetons, un comptoir des lots (tickets -> cadeaux), des joueurs aux machines.
   Le bâtiment est construit par eco.js (lieu « arcade ») avec ses outils (kitTools). */
(() => {
  'use strict';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const LOWQ = (() => { try { return (new URLSearchParams(location.search).get('quality') || localStorage.getItem('kit-quality') || 'high') === 'low'; } catch (e) { return false; } })();
  const KIT = n => 'kj/characters_' + n + '.json', PAL = n => 'fusion/life/' + n + '.json';
  const AG = () => window.__fwArcadeGames;
  let B = null, scene = null, V = null, K = null, PB = null;

  /* ------------------------------------------------ ce qu'on garde : jetons, tickets, lots, records ---- */
  const SKEY = 'fw-arcade';
  const SV = (() => {
    let s = null; try { s = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) {}
    s = s && typeof s === 'object' ? s : {};
    return { tokens: s.tokens | 0, tickets: s.tickets | 0, prizes: s.prizes || {}, best: s.best || {}, plays: s.plays || {}, top: s.top || {} };
  })();
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(SV)); } catch (e) {} }
  const NAMES = ['MAX', 'LÉA', 'TOM', 'INÈS', 'HUGO', 'ZOÉ', 'YANIS', 'JADE', 'ENZO', 'LINA', 'NOÉ', 'MAYA', 'SAM', 'EVA', 'LÉO', 'NINA'];
  // les records de chaque machine : quelques habitués déjà inscrits, puis toi
  function topOf(id, base) {
    if (!SV.top[id]) {
      let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const L = [];
      for (let i = 0; i < 5; i++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; L.push({ n: NAMES[h % NAMES.length], s: Math.round(base * (1 - i * 0.17) * (0.85 + (h % 100) / 400)) }); }
      SV.top[id] = L;
    }
    return SV.top[id];
  }
  const TOPBASE = { hockey: 1100, pince: 1, basket: 54, rallye: 9000, orbite: 18000, briques: 6000, taupe: 42, frappe: 2400, boule: 330 };

  /* ------------------------------------------------ les sons : des bips courts (jamais de bruit continu) - */
  let AC = null, OUTG = null;
  function ac() {
    if (AC) return AC;
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); OUTG = AC.createGain(); OUTG.gain.value = 0.32; OUTG.connect(AC.destination); } catch (e) { AC = null; }
    return AC;
  }
  function tone(f, d, type, v, to, at) {
    const a = ac(); if (!a || window.__fwMute) return;
    if (a.state === 'suspended') { try { a.resume(); } catch (e) {} }
    const t0 = a.currentTime + (at || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v || 0.2), t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(OUTG); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function thud(d, v, f) {
    const a = ac(); if (!a || window.__fwMute) return;
    const n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(), flt = a.createBiquadFilter(), g = a.createGain();
    flt.type = 'lowpass'; flt.frequency.value = f || 900; g.gain.value = v || 0.3;
    s.buffer = buf; s.connect(flt); flt.connect(g); g.connect(OUTG); s.start();
  }
  const SND = {
    hit: a => tone(520 + a * 500, 0.06, 'square', 0.12 + a * 0.12), wall: a => tone(240, 0.05, 'square', 0.08 * (a || 1) + 0.04),
    goal: a => { if (a) { [660, 880, 1100].forEach((f, i) => tone(f, 0.14, 'square', 0.16, 0, i * 0.11)); } else { tone(300, 0.3, 'sawtooth', 0.14, 160); } },
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.15, 0, i * 0.12)),
    lose: a => tone(330, 0.45, 'triangle', 0.16 * (a || 1) + 0.04, 110),
    tick: a => tone(1400, 0.02, 'square', 0.05 + (a || 0) * 0.1), claw: () => tone(180, 0.25, 'sawtooth', 0.07, 260), grab: () => tone(260, 0.18, 'square', 0.1, 520),
    bonk: a => tone(200, 0.09, 'triangle', 0.15 + (a || 0) * 0.15, 110), buzz: () => tone(140, 0.5, 'sawtooth', 0.16),
    throw: () => tone(380, 0.12, 'triangle', 0.08, 700), rim: a => tone(900, 0.08, 'triangle', 0.08 + a * 0.12), board: () => thud(0.08, 0.25, 600),
    swish: () => { tone(1200, 0.1, 'sine', 0.12, 1800); tone(1600, 0.12, 'sine', 0.1, 2200, 0.06); }, bounce: a => thud(0.06, 0.2 * (a || 1) + 0.05, 400),
    crash: () => thud(0.22, 0.45, 1200), ding: () => { tone(1320, 0.12, 'sine', 0.14); tone(1760, 0.16, 'sine', 0.12, 0, 0.09); },
    engine: a => tone(70 + a * 90, 0.09, 'sawtooth', 0.025), shoot: () => tone(1500, 0.05, 'square', 0.035, 600),
    boom: a => thud(0.25 + (a || 0) * 0.3, 0.35, 700), coin: () => { tone(988, 0.07, 'square', 0.12); tone(1319, 0.14, 'square', 0.12, 0, 0.07); },
    pop: () => tone(760, 0.05, 'square', 0.1, 1200), punch: () => { thud(0.16, 0.6, 500); tone(90, 0.18, 'sine', 0.25, 50); },
    start: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.09, 'square', 0.12, 0, i * 0.07)),
    ticket: () => tone(2000, 0.03, 'square', 0.05),
  };
  const snd = (k, a) => { try { const f = SND[k]; if (f) f(a == null ? 0.5 : a); } catch (e) {} };

  /* ------------------------------------------------ les machines de la salle -------------------------- */
  // les jeux du monde (FUSION_WORLDS) : la borne ouvre le jeu d'origine ; les nôtres : l'écran de la borne
  function worldGames() {
    return (window.FUSION_WORLDS || []).filter(g => g.url && !g.external).map(g => ({ id: 'w-' + g.id, wid: g.id, name: g.name, emoji: g.emoji, color: g.color || '#2e7d32', url: g.url, cost: 1, kind: g.kind || 'Jeu', desc: g.desc || '' }));
  }
  const ours = () => (AG() ? AG().list : []);

  /* ------------------------------------------------ l'écran de la borne (nos jeux) -------------------- */
  const UI = { el: null, cv: null, ctx: null, att: null, pad: null, info: null, title: null, on: false, game: null, inst: null, state: 'off', raf: 0, last: 0,
    keys: new Set(), hits: new Set(), ptr: { x: 320, y: 240, down: false, hit: false, up: false, on: false, t: 0 }, scale: 1, result: null, mach: null };
  function css() {
    const st = document.createElement('style');
    st.textContent = [
      '#ar-ui{position:fixed;inset:0;z-index:70;background:#07020f;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f4eaff;touch-action:none;user-select:none;-webkit-user-select:none}',
      '#ar-ui[hidden]{display:none}',
      '#ar-ui .top{position:absolute;left:0;right:0;top:0;height:44px;display:flex;align-items:center;gap:10px;padding:0 10px;background:linear-gradient(#1b0b33,#0d0519);border-bottom:2px solid var(--c,#d500f9)}',
      '#ar-ui .top b{font-size:17px;font-weight:900;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--c,#ea80fc)}',
      '#ar-ui .top .info{margin-left:auto;font-size:14px;font-weight:700;white-space:nowrap;color:#e1d4ff}',
      '#ar-ui .top button{min-width:44px;height:36px;border-radius:10px;border:0;background:#2d1950;color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer;padding:0 12px}',
      '#ar-ui .mid{position:absolute;left:0;right:0;top:44px;bottom:0;display:flex;align-items:center;justify-content:center;gap:10px}',
      '#ar-ui .scr{position:relative;border-radius:10px;overflow:hidden;box-shadow:0 0 0 3px #000,0 0 0 6px var(--c,#d500f9),0 0 26px color-mix(in srgb,var(--c,#d500f9) 55%,transparent)}',
      '#ar-ui canvas{display:block;width:100%;height:100%;image-rendering:auto;cursor:crosshair}',
      '#ar-ui .att{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;background:rgba(6,2,14,.82)}',
      '#ar-ui .att[hidden]{display:none}',
      '#ar-ui .att h2{margin:0;font-size:clamp(22px,5vmin,40px);font-weight:900;color:var(--c,#ea80fc);text-shadow:0 2px 0 #000}',
      '#ar-ui .att p{margin:0;max-width:560px;font-size:clamp(12px,2.4vmin,16px);line-height:1.4;color:#d9ccf2}',
      '#ar-ui .att .big{font-size:clamp(24px,6vmin,46px);font-weight:900;color:#ffd740}',
      '#ar-ui .att .row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}',
      '#ar-ui .att button{min-height:46px;padding:0 18px;border-radius:12px;border:0;font:800 16px system-ui,sans-serif;cursor:pointer;background:var(--c,#d500f9);color:#0b0614}',
      '#ar-ui .att button.alt{background:#2d1950;color:#fff}',
      '#ar-ui .att button:disabled{opacity:.45;cursor:default}',
      '#ar-ui .att table{border-collapse:collapse;font:700 clamp(11px,2.2vmin,14px) ui-monospace,monospace;color:#ffe9a8}',
      '#ar-ui .att td{padding:1px 10px}#ar-ui .att tr.me td{color:#69f0ae}',
      '#ar-ui .pad{display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;flex:none}',
      '#ar-ui .pad[hidden]{display:none}',
      '#ar-ui .pad .g{display:grid;grid-template-columns:repeat(3,58px);grid-template-rows:repeat(3,58px);gap:4px}',
      '#ar-ui .pad button{width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;font:900 20px system-ui,sans-serif;touch-action:none}',
      '#ar-ui .pad button.on{background:var(--c,#d500f9);color:#000}',
      '#ar-ui .pad button.ab{width:72px;height:72px;font-size:22px}',
      'body.ar-on #touch,body.ar-on #hud,body.ar-on #crosshair,body.ar-on #hint,body.ar-on #eco-keys,body.ar-on #fusion-ui{display:none!important}',
    ].join('\n');
    document.head.appendChild(st);
  }
  function make() {
    if (UI.el) return;
    css();
    const el = document.createElement('div'); el.id = 'ar-ui'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Borne d’arcade');
    el.innerHTML = '<div class="top"><b></b><span class="info"></span><button type="button" class="x" aria-label="Quitter la borne">✕ Quitter</button></div>' +
      '<div class="mid"><div class="pad pl" hidden><div class="g"><span></span><button data-k="up" aria-label="Haut">▲</button><span></span><button data-k="left" aria-label="Gauche">◀</button><span></span><button data-k="right" aria-label="Droite">▶</button><span></span><button data-k="down" aria-label="Bas">▼</button><span></span></div></div>' +
      '<div class="scr"><canvas></canvas><div class="att"></div></div>' +
      '<div class="pad pr" hidden><button class="ab" data-k="a" aria-label="Bouton A">A</button><button class="ab" data-k="b" aria-label="Bouton B">B</button></div></div>';
    document.body.appendChild(el);
    UI.el = el; UI.cv = el.querySelector('canvas'); UI.ctx = UI.cv.getContext('2d'); UI.att = el.querySelector('.att');
    UI.title = el.querySelector('.top b'); UI.info = el.querySelector('.top .info'); UI.padL = el.querySelector('.pad.pl'); UI.padR = el.querySelector('.pad.pr');
    el.querySelector('.top .x').addEventListener('click', () => close('quit'));
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'touchmove', 'wheel', 'contextmenu']) el.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'contextmenu') e.preventDefault(); }, { passive: ev !== 'contextmenu' });
    // le doigt et la souris sur l'écran de la borne
    const toL = e => { const r = UI.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 640, (e.clientY - r.top) / r.height * 480]; };
    UI.cv.addEventListener('pointerdown', e => { const [x, y] = toL(e); Object.assign(UI.ptr, { x, y, down: true, hit: true, on: true, t: performance.now() }); try { UI.cv.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); });
    UI.cv.addEventListener('pointermove', e => { const [x, y] = toL(e); Object.assign(UI.ptr, { x, y, on: true, t: performance.now() }); });
    const up = () => { if (UI.ptr.down) { UI.ptr.down = false; UI.ptr.up = true; } if (PHONE) UI.ptr.on = false; };
    UI.cv.addEventListener('pointerup', up); UI.cv.addEventListener('pointercancel', up);
    UI.cv.addEventListener('pointerleave', () => { if (!UI.ptr.down && !PHONE) UI.ptr.on = false; });
    // les boutons tactiles : ils enfoncent les mêmes touches que le clavier
    const PADK = { left: ['ArrowLeft', 'PadLeft'], right: ['ArrowRight', 'PadRight'], up: ['ArrowUp', 'PadUp'], down: ['ArrowDown', 'PadDown'], a: ['Space', 'PadA'], b: ['PadB'] };
    for (const b of el.querySelectorAll('.pad button')) {
      const ks = PADK[b.dataset.k];
      const on = e => { e.preventDefault(); b.classList.add('on'); for (const k of ks) { if (!UI.keys.has(k)) UI.hits.add(k); UI.keys.add(k); } try { b.setPointerCapture(e.pointerId); } catch (er) {} };
      const off = () => { b.classList.remove('on'); for (const k of ks) UI.keys.delete(k); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    }
    // le clavier : tant que la borne est ouverte, il est à elle (Échap : quitter)
    const PASS = /^(F\d+|MetaLeft|MetaRight|AltLeft|AltRight|ControlLeft|ControlRight|Tab)$/;
    window.addEventListener('keydown', e => {
      if (!UI.on || PASS.test(e.code)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'Escape') { if (!e.repeat) close('quit'); return; }
      if (!UI.keys.has(e.code)) UI.hits.add(e.code);
      UI.keys.add(e.code);
      if (UI.state !== 'play' && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) { const b = UI.att.querySelector('button.go:not([disabled])'); if (b) b.click(); }
    }, true);
    window.addEventListener('keyup', e => { if (!UI.on) return; UI.keys.delete(e.code); e.stopImmediatePropagation(); }, true);
    window.addEventListener('blur', () => UI.keys.clear());
    window.addEventListener('resize', () => { if (UI.on) fit(); });
  }
  function fit() {
    const vw = innerWidth, vh = innerHeight - 44, padW = PHONE && UI.game && UI.game.pad && UI.game.pad.length ? 190 : 0;
    let h = Math.min(vh - 12, (vw - padW * 2 - 24) * 0.75), w = h / 0.75;
    h = Math.max(160, Math.floor(h)); w = Math.floor(w);
    const scr = UI.el.querySelector('.scr'); scr.style.width = w + 'px'; scr.style.height = h + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    UI.cv.width = Math.round(w * dpr); UI.cv.height = Math.round(h * dpr);
    UI.scale = UI.cv.width / 640;
  }
  function infoTxt() { UI.info.textContent = '🪙 ' + SV.tokens + ' jeton' + (SV.tokens > 1 ? 's' : '') + ' · 🎟️ ' + SV.tickets; }
  function padFor(g) {
    const show = PHONE && g && g.pad && g.pad.length;
    UI.padL.hidden = !show || !g.pad.some(k => /left|right|up|down/.test(k)); UI.padR.hidden = !show || !g.pad.some(k => /^[ab]$/.test(k));
    if (show) {
      for (const b of UI.el.querySelectorAll('.pad button')) b.style.visibility = g.pad.includes(b.dataset.k) ? 'visible' : 'hidden';
    }
  }
  // ouvrir la borne d'un de nos jeux (mach : la machine de la salle)
  function open(id, mach) {
    const g = AG() && AG().byId(id); if (!g) return false;
    make();
    UI.game = g; UI.mach = mach || null; UI.on = true; UI.el.hidden = false; UI.el.style.setProperty('--c', g.color);
    document.body.classList.add('ar-on');
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    UI.title.textContent = g.emoji + ' ' + g.name; infoTxt(); padFor(g); fit();
    UI.keys.clear(); UI.hits.clear();
    attract();
    if (!UI.raf) { UI.last = performance.now(); UI.raf = requestAnimationFrame(loop); }
    return true;
  }
  function close(why) {
    if (!UI.on) return;
    UI.on = false; UI.el.hidden = true; UI.state = 'off'; UI.inst = null; UI.keys.clear(); UI.hits.clear();
    document.body.classList.remove('ar-on');
    if (UI.raf) { cancelAnimationFrame(UI.raf); UI.raf = 0; }
    if (why === 'travel') return;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function topHtml(g) {
    const L = topOf(g.id, TOPBASE[g.id] || 1000).slice().sort((a, b) => b.s - a.s).slice(0, 5);
    if (!L.length || g.id === 'pince') return '';
    return '<table aria-label="Meilleurs scores">' + L.map((r, i) => '<tr' + (r.me ? ' class="me"' : '') + '><td>' + (i + 1) + '.</td><td>' + esc(r.n) + '</td><td style="text-align:right">' + r.s.toLocaleString('fr-FR') + '</td></tr>').join('') + '</table>';
  }
  // l'écran d'accueil de la machine : le nom, comment jouer, les records, « insère un jeton »
  function attract() {
    const g = UI.game; UI.state = 'attract'; UI.att.hidden = false;
    const can = SV.tokens >= g.cost;
    UI.att.innerHTML = '<h2>' + g.emoji + ' ' + esc(g.name) + '</h2><p>' + esc(g.how) + '</p>' + topHtml(g) +
      '<div class="row"><button type="button" class="go"' + (can ? '' : ' disabled') + '>▶ Jouer · ' + g.cost + ' jeton' + (g.cost > 1 ? 's' : '') + '</button>' +
      (can ? '' : '<button type="button" class="buy alt">🪙 Acheter 10 jetons · 10 $</button>') + '<button type="button" class="alt q">Quitter</button></div>' +
      '<p style="font-size:12px;opacity:.8">' + (can ? 'Entrée ou Espace pour jouer · Échap pour quitter' : 'Il te faut ' + g.cost + ' jeton' + (g.cost > 1 ? 's' : '') + ' : le changeur est près de l’entrée') + '</p>';
    UI.att.querySelector('.go').addEventListener('click', start);
    const by = UI.att.querySelector('.buy'); if (by) by.addEventListener('click', () => { if (buyTokens(10, 10)) attract(); });
    UI.att.querySelector('.q').addEventListener('click', () => close('quit'));
  }
  function start() {
    const g = UI.game; if (!g) return;
    if (SV.tokens < g.cost) { attract(); return; }
    SV.tokens -= g.cost; SV.plays[g.id] = (SV.plays[g.id] || 0) + 1; save(); infoTxt(); snd('coin', 0.6);
    UI.att.hidden = true; UI.state = 'play'; UI.result = null;
    UI.keys.clear(); UI.hits.clear(); Object.assign(UI.ptr, { down: false, hit: false, up: false });
    const api = {
      W: 640, H: 480, touch: PHONE, plays: SV.plays[g.id] - 1, best: SV.best[g.id] || 0,
      key: k => UI.keys.has(k), hit: k => UI.hits.has(k), get ptr() { return UI.ptr; },
      snd: (k, a) => snd(k, a),
      over: (score, tickets, lot, line) => { if (UI.state === 'play' && UI.game === g) gameOver(g, score, tickets, lot, line); },
    };
    try { UI.inst = g.make(api); } catch (e) { console.warn('fusion arcade : ' + g.id, e); UI.inst = null; attract(); return; }
    snd('start');
  }
  function gameOver(g, score, tickets, lot, line) {
    UI.state = 'over'; score = Math.max(0, Math.round(score || 0)); tickets = Math.max(0, Math.round(tickets || 0));
    const rec = score > (SV.best[g.id] || 0) && g.id !== 'pince';
    if (rec) SV.best[g.id] = score;
    SV.tickets += tickets;
    if (lot) SV.prizes[lot] = (SV.prizes[lot] || 0) + 1;
    // au tableau des records (5 places), avec un « TOI »
    if (g.id !== 'pince') { const L = topOf(g.id, TOPBASE[g.id] || 1000); L.push({ n: 'TOI', s: score, me: true }); L.sort((a, b) => b.s - a.s); L.length = Math.min(L.length, 5); }
    save(); infoTxt();
    UI.result = { id: g.id, score, tickets, lot, rec, line };
    for (let i = 0; i < Math.min(tickets, 12); i++) setTimeout(() => snd('ticket', 0.3), i * 70);
    overScreen(g);
  }
  // l'écran de fin (refait après l'achat de jetons, sans recompter les tickets)
  function overScreen(g) {
    const { score, tickets, lot, rec, line } = UI.result;
    UI.att.hidden = false;
    const can = SV.tokens >= g.cost;
    UI.att.innerHTML = '<h2>' + (lot ? '🎁 ' + esc(lot) : g.id === 'pince' ? 'Pas cette fois…' : 'Partie terminée') + '</h2>' +
      (line ? '<p>' + esc(line) + '</p>' : '') +
      (g.id !== 'pince' ? '<div class="big">' + score.toLocaleString('fr-FR') + ' pts' + (rec ? ' · record !' : '') + '</div>' : '') +
      '<p style="font-size:clamp(16px,3.4vmin,22px);font-weight:900;color:#ffd740">🎟️ +' + tickets + ' ticket' + (tickets > 1 ? 's' : '') + '</p>' + topHtml(g) +
      '<div class="row"><button type="button" class="go"' + (can ? '' : ' disabled') + '>↻ Rejouer · ' + g.cost + ' jeton' + (g.cost > 1 ? 's' : '') + '</button>' +
      (can ? '' : '<button type="button" class="buy alt">🪙 Acheter 10 jetons · 10 $</button>') + '<button type="button" class="alt q">Quitter</button></div>' +
      '<p style="font-size:12px;opacity:.8">Les tickets s’échangent contre des lots au comptoir, au fond de la salle</p>';
    UI.att.querySelector('.go').addEventListener('click', start);
    const by = UI.att.querySelector('.buy'); if (by) by.addEventListener('click', () => { if (buyTokens(10, 10)) overScreen(g); });
    UI.att.querySelector('.q').addEventListener('click', () => close('quit'));
  }
  function loop(now) {
    UI.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - UI.last) / 1000)); UI.last = now;
    const c = UI.ctx; if (!c) return;
    c.setTransform(UI.scale, 0, 0, UI.scale, 0, 0);
    if (UI.inst) {
      if (UI.state === 'play') { try { UI.inst.step(dt * (UI.speed || 1)); } catch (e) { console.warn('fusion arcade : step', e); } }
      try { UI.inst.draw(c); } catch (e) { console.warn('fusion arcade : draw', e); }
    } else { c.fillStyle = '#07020f'; c.fillRect(0, 0, 640, 480); }
    UI.hits.clear(); UI.ptr.hit = false; UI.ptr.up = false;
  }

  /* ------------------------------------------------ repère local -> monde ------------------------- */
  // u : le long de la façade (de gauche à droite quand on entre) ; w : vers le fond
  const Lw = (u, w) => [PB.ox + u * PB.ux + w * PB.wx, PB.oz + u * PB.uz + w * PB.wz];
  const Dw = (du, dw) => [du * PB.ux + dw * PB.wx, du * PB.uz + dw * PB.wz];
  function toLocal(x, z) { const dx = x - PB.ox, dz = z - PB.oz; return [dx * PB.ux + dz * PB.uz, dx * PB.wx + dz * PB.wz]; }
  const inside = (x, z, m) => { if (!PB) return false; const q = toLocal(x, z); m = m || 0; return q[0] > -m && q[0] < PB.U + m && q[1] > -m && q[1] < PB.D + m; };

  /* ------------------------------------------------ géométrie à nous, fusionnée par matériau --------- */
  const G = { acc: new Map(), meshes: [], out: [] };
  function gAcc(m) { let a = G.acc.get(m); if (!a) G.acc.set(m, a = { m, P: [], N: [], U: [], I: [] }); return a; }
  function gVert(a, q, n, uv) {
    const p = Lw(q[0], q[2]), d = Dw(n[0], n[2]);
    a.P.push(p[0], q[1], p[1]); a.N.push(d[0], n[1], d[1]); a.U.push(uv[0], uv[1]);
    return a.P.length / 3 - 1;
  }
  // un polygone convexe (points [u, y, w]) dont la face visible regarde vers n
  function gPoly(m, pts, uvs, n) {
    const a = gAcc(m), k = pts.length;
    const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], e2 = [pts[k - 1][0] - pts[0][0], pts[k - 1][1] - pts[0][1], pts[k - 1][2] - pts[0][2]];
    const cr = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
    const flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
    const ids = pts.map((p, i) => gVert(a, p, n, uvs[i]));
    for (let i = 1; i + 1 < k; i++) { if (flip) a.I.push(ids[0], ids[i + 1], ids[i]); else a.I.push(ids[0], ids[i], ids[i + 1]); }
  }
  // une boîte tournée : centre (cu, cw), demi-tailles hu (à droite) et hw (vers l'avant), angle a, de y0 à y1
  function gBox(m, cu, cw, a, hu, hw, y0, y1, o) {
    o = o || {};
    const f = [Math.sin(a), Math.cos(a)], r = [Math.cos(a), -Math.sin(a)];
    const P = (sx, sz, y) => [cu + sx * hu * r[0] + sz * hw * f[0], y, cw + sx * hu * r[1] + sz * hw * f[1]];
    const t = o.t || 1, sk = o.skip || '';
    const uvq = (w, h) => o.uv || [[0, 0], [w / t, 0], [w / t, h / t], [0, h / t]];
    const side = (sx0, sz0, sx1, sz1, n, len, uv) => gPoly(m, [P(sx0, sz0, y0), P(sx1, sz1, y0), P(sx1, sz1, y1), P(sx0, sz0, y1)], uv || uvq(len, y1 - y0), n);
    if (sk.indexOf('f') < 0) side(-1, 1, 1, 1, [f[0], 0, f[1]], hu * 2, o.uvFront);
    if (sk.indexOf('k') < 0) side(1, -1, -1, -1, [-f[0], 0, -f[1]], hu * 2);
    if (sk.indexOf('r') < 0) side(1, 1, 1, -1, [r[0], 0, r[1]], hw * 2, o.uvSide);
    if (sk.indexOf('l') < 0) side(-1, -1, -1, 1, [-r[0], 0, -r[1]], hw * 2, o.uvSide);
    if (sk.indexOf('t') < 0) gPoly(m, [P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1)], o.uvTop || uvq(hu * 2, hw * 2), [0, 1, 0]);
    if (sk.indexOf('b') < 0) gPoly(m, [P(-1, 1, y0), P(1, 1, y0), P(1, -1, y0), P(-1, -1, y0)], uvq(hu * 2, hw * 2), [0, -1, 0]);
    if (o.col) { const ex = Math.abs(r[0]) * hu + Math.abs(f[0]) * hw, ez = Math.abs(r[1]) * hu + Math.abs(f[1]) * hw; K.lcol(PB, cu - ex, y0, cw - ez, cu + ex, y1, cw + ez); }
  }
  // un cylindre (ou un cône) vertical, avec son dessus
  function gCyl(m, cu, cw, y0, y1, r0, r1, seg, o) {
    o = o || {}; seg = seg || 16; if (r1 == null) r1 = r0;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1), sm = Math.sin((a0 + a1) / 2), cm = Math.cos((a0 + a1) / 2);
      gPoly(m, [[cu + s0 * r0, y0, cw + c0 * r0], [cu + s1 * r0, y0, cw + c1 * r0], [cu + s1 * r1, y1, cw + c1 * r1], [cu + s0 * r1, y1, cw + c0 * r1]],
        [[i / seg, 0], [(i + 1) / seg, 0], [(i + 1) / seg, 1], [i / seg, 1]], [sm, (r0 - r1) / Math.max(0.01, y1 - y0) * 0.5, cm]);
      if (o.top !== false && r1 > 0.001) gPoly(m, [[cu, y1, cw], [cu + s0 * r1, y1, cw + c0 * r1], [cu + s1 * r1, y1, cw + c1 * r1]],
        [[0.5, 0.5], [0.5 + s0 * 0.5, 0.5 + c0 * 0.5], [0.5 + s1 * 0.5, 0.5 + c1 * 0.5]], [0, 1, 0]);
    }
    if (o.col) K.lcol(PB, cu - Math.max(r0, r1), y0, cw - Math.max(r0, r1), cu + Math.max(r0, r1), y1, cw + Math.max(r0, r1));
  }
  // un polygone avec une normale par sommet (surfaces lisses) ; fn : la normale de la face (pour l'ordre des sommets)
  function gPolyN(m, pts, uvs, ns, fn) {
    const a = gAcc(m), k = pts.length;
    const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], e2 = [pts[k - 1][0] - pts[0][0], pts[k - 1][1] - pts[0][1], pts[k - 1][2] - pts[0][2]];
    const cr = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
    const flip = cr[0] * fn[0] + cr[1] * fn[1] + cr[2] * fn[2] < 0;
    const ids = pts.map((p, i) => gVert(a, p, ns[i], uvs[i]));
    for (let i = 1; i + 1 < k; i++) { if (flip) a.I.push(ids[0], ids[i + 1], ids[i]); else a.I.push(ids[0], ids[i], ids[i + 1]); }
  }
  // une sphère lisse (peluches, balles, boutons) ; sy : l'aplatir ou l'allonger en hauteur, sx : en largeur
  function gSph(m, cu, y, cw, r, seg, sy, sx) {
    seg = seg || 8; sy = sy || 1; sx = sx || 1;
    const rows = Math.max(4, Math.round(seg * 0.6));
    const dir = (i, j) => { const th = j / rows * Math.PI, ph = i / seg * Math.PI * 2; return [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)]; };
    const nrm = v => { const n = [v[0] / sx, v[1] / sy, v[2] / sx], l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const q = [dir(i, j), dir(i + 1, j), dir(i + 1, j + 1), dir(i, j + 1)];
      const c = q.reduce((s, v) => [s[0] + v[0] / 4, s[1] + v[1] / 4, s[2] + v[2] / 4], [0, 0, 0]);
      const P = q.map(v => [cu + v[0] * r * sx, y + v[1] * r * sy, cw + v[2] * r * sx]), N = q.map(nrm);
      const uv = [[i / seg, j / rows], [(i + 1) / seg, j / rows], [(i + 1) / seg, (j + 1) / rows], [i / seg, (j + 1) / rows]];
      if (j === 0) gPolyN(m, [P[0], P[3], P[2]], [uv[0], uv[3], uv[2]], [N[0], N[3], N[2]], c);
      else if (j === rows - 1) gPolyN(m, [P[0], P[1], P[3]], [uv[0], uv[1], uv[3]], [N[0], N[1], N[3]], c);
      else gPolyN(m, P, uv, N, c);
    }
  }
  // un plan horizontal en éventail autour de (cu, cw)
  function gFan(m, cu, cw, y, outline, uvf, down) {
    const c = [cu, y, cw], uc = uvf(0, 0);
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i], q = outline[(i + 1) % outline.length];
      gPoly(m, [c, [cu + p[0], y, cw + p[1]], [cu + q[0], y, cw + q[1]]], [uc, uvf(p[0], p[1]), uvf(q[0], q[1])], [0, down ? -1 : 1, 0]);
    }
  }
  function disc(m, cu, cw, y, r, seg, up) {
    const out = []; seg = seg || 10;
    for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; out.push([Math.sin(a) * r, Math.cos(a) * r]); }
    gFan(m, cu, cw, y, out, (du, dw) => [0.5 + du / (2 * r), 0.5 + dw / (2 * r)], !up);
  }
  // un plan vertical tourné vers (nu, nw), centre (cu, y, cw), largeur w, hauteur h, rectangle de texture uv
  function gPlane(m, cu, y, cw, nu, nw, w, h, uv) {
    const r = [-nw, nu], hw = w / 2, hh = h / 2;
    const p = (sr, su) => [cu + r[0] * sr * hw, y + su * hh, cw + r[1] * sr * hw];
    uv = uv || [0, 0, 1, 1];
    gPoly(m, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], [nu, 0, nw]);
  }
  // un plan incliné (écran d'une borne, pupitre) : bas au point b0, haut au point b1 (chacun [u, y, w]), largeur w, face vers n
  function gTilt(m, b0, b1, nu, nw, w, uv, n) {
    const r = [-nw, nu], hw = w / 2; uv = uv || [0, 0, 1, 1];
    gPoly(m, [[b0[0] - r[0] * hw, b0[1], b0[2] - r[1] * hw], [b0[0] + r[0] * hw, b0[1], b0[2] + r[1] * hw], [b1[0] + r[0] * hw, b1[1], b1[2] + r[1] * hw], [b1[0] - r[0] * hw, b1[1], b1[2] - r[1] * hw]],
      [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], n);
  }
  function gFinish(tag) {
    const sun = scene.getLightByName ? scene.getLightByName('sun') : null;
    for (const a of G.acc.values()) {
      if (!a.I.length) continue;
      const mesh = new B.Re('ar_' + tag + '_' + a.m.name, scene);
      mesh.setVerticesData('position', a.P); mesh.setVerticesData('normal', a.N); mesh.setVerticesData('uv', a.U);
      mesh.setIndices(a.P.length / 3 > 65000 ? Uint32Array.from(a.I) : a.I);
      mesh.material = a.m; mesh.isPickable = false; mesh.receiveShadows = !!a.m.arOut;
      if (sun && !a.m.arOut) sun.excludedMeshes.push(mesh);
      mesh.freezeWorldMatrix(); mesh.doNotSyncBoundingInfo = true;
      (a.m.arOut ? G.out : G.meshes).push(mesh);
    }
    G.acc.clear();
  }

  /* ------------------------------------------------ matériaux ------------------------------------- */
  const M = {};
  function std(name, o) {
    if (M[name]) return M[name];
    const m = new B.un('ar_' + name, scene);
    if (o.tex) m.albedoTexture = o.tex;
    m.albedoColor = o.color ? B.Ie.FromHexString(o.color).toLinearSpace() : new B.Ie(1, 1, 1);
    m.roughness = o.rough == null ? 0.8 : o.rough; m.metallic = o.metal || 0;
    const e = o.emi == null ? 0.08 : o.emi;
    if (o.tex && e > 0) { m.emissiveTexture = o.tex; m.emissiveColor = new B.Ie(e, e, e); }
    else if (e > 0) { const c = o.color ? B.Ie.FromHexString(o.color) : new B.Ie(1, 1, 1); m.emissiveColor = c.scale(e); }
    if (o.both) m.backFaceCulling = false;
    if (o.alpha != null) { m.alpha = o.alpha; m.transparencyMode = 2; m.backFaceCulling = false; }
    if (o.out) m.arOut = true;
    return (M[name] = m);
  }
  function glow(name, o) {
    if (M[name]) return M[name];
    const m = new B.ms('ar_' + name, scene);
    if (o.tex) { m.emissiveTexture = o.tex; if (o.alphaTex) m.opacityTexture = o.tex; }
    m.emissiveColor = o.tex ? B.Ie.Black() : o.color ? B.Ie.FromHexString(o.color) : new B.Ie(1, 1, 1);
    m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true;
    if (o.both) m.backFaceCulling = false;
    if (o.out) m.arOut = true;
    return (M[name] = m);
  }
  const tex = (name, w, h, draw, opt) => K.canvasTex('ar_' + name, w, h, draw, opt);
  function rrp(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  /* ------------------------------------------------ les pages d'enseignes et d'écrans (textures à nous) */
  const CPAGES = [];
  function cpage() {
    const W = 2048, H = 1024, t = new B.zo('ar_signs' + CPAGES.length + 'T', { width: W, height: H }, scene, true), c = t.getContext();
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    t.anisotropicFilteringLevel = 8;
    const A = { W, H, x: 0, y: 0, row: 0, t, c, m: glow('signs' + CPAGES.length, { tex: t }), dirty: true };
    CPAGES.push(A); return A;
  }
  function catlas(w, h, draw) {
    const A = CPAGES.find(P => (P.x + w <= P.W ? P.y : P.y + P.row + 4) + h <= P.H) || cpage();
    if (A.x + w > A.W) { A.x = 0; A.y += A.row + 4; A.row = 0; }
    const x = A.x, y = A.y, c = A.c;
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, w, h); c.restore();
    A.x += w + 4; A.row = Math.max(A.row, h); A.dirty = true;
    const uv = [(x + 1) / A.W, 1 - (y + h - 1) / A.H, (x + w - 1) / A.W, 1 - (y + 1) / A.H];
    uv.mat = A.m;
    return uv;
  }
  const csgn = uv => uv.mat;
  function catlasDone() { for (const A of CPAGES) if (A.dirty) { A.t.update(); A.dirty = false; } }
  const OUT = m => { if (!m.arOutM) m.arOutM = glow(m.name.replace(/^ar_/, '') + '_out', { tex: m.emissiveTexture, out: true }); return m.arOutM; };

  /* ------------------------------------------------ le plan de la salle (u : 0 à 16 m, w : 0 à 30 m) ---- */
  // à gauche en entrant : les pinces derrière la vitrine, le changeur, puis le mur des jeux du monde ;
  // au milieu : deux tables de hockey, la borne Scarabolide Deluxe, des mange-debout ; au fond : les paniers de basket,
  // les pistes à boules, les toilettes et la sortie de secours ; à droite : le comptoir des lots, les bornes de tir et de
  // casse-briques, les deux sièges de course, le frappe-fort, le tape-taupe, le snack.
  const LAY = { H0: 5.0, du0: 6.6, du1: 9.4, doorH: 3.0 };
  const A_PU = Math.PI / 2, A_MU = -Math.PI / 2, A_PW = 0, A_MW = Math.PI;      // face vers +u, −u, +w, −w
  const MACH = [];
  function mach(type, game, u, w, a, o) { const m = Object.assign({ i: MACH.length, type, game, u, w, a }, o || {}); MACH.push(m); return m; }
  function layout() {
    MACH.length = 0;
    const worlds = worldGames().filter(g => g.wid !== 'scarabolide');
    // le mur des jeux du monde (à gauche), face à la salle
    worlds.forEach((g, i) => mach('upright', g.id, 0.78, 6.1 + i * 1.08, A_PU, { npc: (FEW ? [2, 9] : [2, 6, 10]).includes(i) }));
    // la borne Scarabolide Deluxe (deux sièges), au milieu
    mach('deluxe', 'w-scarabolide', 8.0, 15.4, A_PW + Math.PI, {});
    // les deux tables de hockey (la 2e : des habitués)
    mach('hockey', 'hockey', 6.35, 8.6, A_MW, {});
    mach('hockey', 'hockey', 9.65, 8.6, A_MW, { npc: true });
    // les trois pinces, derrière la vitrine de gauche
    [2.45, 3.6, 4.75].forEach((u, i) => mach('claw', 'pince', u, 1.25, A_PW, { npc: i === 2, plush: i }));
    // à droite : tir spatial, casse-briques (face à la salle), les sièges de course, le frappe-fort, le tape-taupe
    mach('upright', 'orbite', 15.22, 6.6, A_MU, {});
    mach('upright', 'orbite', 15.22, 7.68, A_MU, {});
    mach('upright', 'briques', 15.22, 8.76, A_MU, {});
    mach('upright', 'briques', 15.22, 9.84, A_MU, { npc: !FEW });
    mach('sitdown', 'rallye', 14.65, 11.55, A_MU, {});
    mach('sitdown', 'rallye', 14.65, 12.95, A_MU, { npc: !FEW });
    mach('boxer', 'frappe', 15.15, 14.75, A_MU, {});
    mach('mole', 'taupe', 15.08, 16.45, A_MU, {});
    // au fond : deux paniers de basket, trois pistes à boules (face à l'entrée)
    mach('basket', 'basket', 1.0, 28.33, A_MW, {});
    mach('basket', 'basket', 2.25, 28.33, A_MW, { npc: !FEW });
    [3.65, 4.75, 5.85].forEach((u, i) => mach('skee', 'boule', u, 27.88, A_MW, { npc: !FEW && i === 2 }));
  }
  // un point dans le repère d'une machine : z vers le joueur (le devant), x à la droite du joueur qui lui fait face
  const MF = (m, x, z) => { const f = [Math.sin(m.a), Math.cos(m.a)], r = [-Math.cos(m.a), Math.sin(m.a)]; return [m.u + x * r[0] + z * f[0], m.w + x * r[1] + z * f[1]]; };
  const MP = (m, x, y, z) => { const q = MF(m, x, z); return [q[0], y, q[1]]; };

  /* ------------------------------------------------ les couleurs et les textures --------------------- */
  const SIDES = ['#00b8d4', '#d500f9', '#ffab00', '#00c853', '#ff1744', '#2962ff', '#ff6d00', '#aeea00'];
  function textures() {
    const sp = K.speckle;
    // la moquette d'arcade : bleu nuit, des confettis de néon (triangles, vagues, anneaux, étoiles) qui se raccordent
    const carpet = tex('carpet', 512, 512, (c, W, H) => {
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, W, H);
      sp(c, W, H, ['#120d2e', '#08061a'], 2600, 1, 2, 0.6);
      let s = 11; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const cols = ['#00e5ff', '#ff2bd6', '#ffe600', '#39ff14', '#ff8a00', '#7c4dff'];
      for (let i = 0; i < 70; i++) {
        const x = R() * W, y = R() * H, col = cols[i % cols.length], k = i % 5, sz = 10 + R() * 16, rot = R() * 6.28;
        for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
          c.save(); c.translate(x + ox, y + oy); c.rotate(rot); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3.2;
          if (k === 0) { c.beginPath(); c.moveTo(0, -sz); c.lineTo(sz * 0.9, sz * 0.6); c.lineTo(-sz * 0.9, sz * 0.6); c.closePath(); c.stroke(); }
          else if (k === 1) { c.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) c.lineTo(-sz * 1.4 + t * sz * 2.8, Math.sin(t * 9) * sz * 0.35); c.stroke(); }
          else if (k === 2) { c.beginPath(); c.arc(0, 0, sz * 0.6, 0, 6.29); c.stroke(); }
          else if (k === 3) { c.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * 6.283, rr = j % 2 ? sz * 0.35 : sz * 0.8; c.lineTo(Math.sin(a) * rr, Math.cos(a) * rr); } c.closePath(); c.fill(); }
          else { c.fillRect(-sz * 0.12, -sz, sz * 0.24, sz * 2); c.fillRect(-sz, -sz * 0.12, sz * 2, sz * 0.24); }
          c.restore();
        }
      }
    });
    M.carpet = std('carpet', { tex: carpet, rough: 0.97, emi: 0.07 });
    // les murs : noir violacé, des panneaux verticaux
    const wall = tex('wall', 256, 256, (c, W, H) => {
      c.fillStyle = '#1a0f2b'; c.fillRect(0, 0, W, H); sp(c, W, H, ['#1f1333', '#150b24'], 900, 1, 2, 0.5);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, 3, H); c.fillRect(W / 2, 0, 3, H);
    });
    M.wall = std('wall', { tex: wall, rough: 0.9, emi: 0.05 });
    M.ceil = std('ceil', { tex: tex('ceil', 128, 128, (c, W, H) => { c.fillStyle = '#0c0b10'; c.fillRect(0, 0, W, H); sp(c, W, H, ['#121118', '#08070b'], 500, 1, 2, 0.6); c.fillStyle = '#050507'; c.fillRect(0, 0, W, 3); c.fillRect(0, 0, 3, H); }), rough: 1, emi: 0.0 });
    M.cab = std('cab', { color: '#141419', rough: 0.45, emi: 0.03 });
    M.cabSide = SIDES.map((col, k) => std('side' + k, { color: col, rough: 0.35, emi: 0.22 }));
    M.chrome = std('chrome', { color: '#c9ced6', rough: 0.22, metal: 1, emi: 0.06 });
    M.metal = std('metal', { color: '#7d838d', rough: 0.35, metal: 0.8, emi: 0.04 });
    M.black = std('black', { color: '#050507', rough: 0.5, emi: 0 });
    M.white = std('white', { color: '#f2f2f2', rough: 0.6, emi: 0.12 });
    M.wood = std('wood', { color: '#5d4037', rough: 0.6, emi: 0.06 });
    M.top = std('top', { color: '#1f1f26', rough: 0.25, metal: 0.2, emi: 0.05 });
    M.seat = std('seat', { color: '#1a1a1d', rough: 0.55, emi: 0.03 });
    M.red = std('red', { color: '#d50000', rough: 0.45, emi: 0.15 });
    M.blue = std('blue', { color: '#1e40ff', rough: 0.45, emi: 0.15 });
    M.yellow = std('yellow', { color: '#ffd600', rough: 0.45, emi: 0.18 });
    M.orange = std('orange', { color: '#ff6f00', rough: 0.7, emi: 0.12 });
    M.green = std('green', { color: '#2e7d32', rough: 0.8, emi: 0.1 });
    M.brownM = std('mole', { color: '#795548', rough: 0.9, emi: 0.1 });
    M.curtain = std('curtain', { color: '#b71c1c', rough: 1, emi: 0.08 });
    M.glass = std('glass', { color: '#cfe8ff', rough: 0.05, emi: 0.06, alpha: 0.16 });
    M.popcorn = std('popcorn', { color: '#ffe082', rough: 0.95, emi: 0.35 });
    M.plush = ['#8d6e63', '#f5f5f5', '#f48fb1', '#81c784', '#ffd54f', '#64b5f6', '#b39ddb', '#ef5350', '#ffb74d'].map((col, k) => std('plush' + k, { color: col, rough: 1, emi: 0.16 }));
    // les néons (sans éclairage)
    M.neon = { c: glow('neonC', { color: '#00e5ff' }), m: glow('neonM', { color: '#ff2bd6' }), y: glow('neonY', { color: '#ffe600' }), g: glow('neonG', { color: '#39ff14' }), o: glow('neonO', { color: '#ff8a00' }), w: glow('neonW', { color: '#fff4e0' }) };
    M.btn = [glow('btnR', { color: '#ff1744' }), glow('btnY', { color: '#ffea00' }), glow('btnB', { color: '#2979ff' }), glow('btnG', { color: '#00e676' })];
    M.lamp = glow('lamp', { color: '#fff7e6' });
    // le dessus des tables de hockey : blanc, lignes, cercles, trous d'air
    M.hockeyTop = std('hockeyTop', { tex: tex('hockeyTop', 256, 512, (c, W, H) => {
      c.fillStyle = '#f4f7fb'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#c5cdd8'; for (let y = 10; y < H; y += 16) for (let x = 10 + ((y / 16) % 2) * 8; x < W; x += 16) c.fillRect(x, y, 2, 2);
      c.strokeStyle = '#e53935'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
      c.strokeStyle = '#1e88e5'; c.lineWidth = 4; c.beginPath(); c.arc(W / 2, H / 2, 46, 0, 6.29); c.stroke();
      for (const y of [0, H]) { c.beginPath(); c.arc(W / 2, y, 64, 0, 6.29); c.stroke(); }
      c.strokeStyle = '#1e88e5'; c.beginPath(); c.moveTo(0, H * 0.25); c.lineTo(W, H * 0.25); c.moveTo(0, H * 0.75); c.lineTo(W, H * 0.75); c.stroke();
    }), rough: 0.15, emi: 0.32 });
    // la piste des boules : bois clair, puis la cible et ses anneaux
    M.lane = std('lane', { tex: tex('lane', 128, 512, (c, W, H) => { c.fillStyle = '#c69c6d'; c.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 16) { c.fillStyle = x % 32 ? '#b98f60' : '#cfa676'; c.fillRect(x, 0, 14, H); } sp(c, W, H, ['#a77c4f', '#d9b48a'], 300, 1, 2, 0.4); }), rough: 0.5, emi: 0.1 });
    M.target = std('target', { tex: tex('target', 256, 256, (c, W, H) => {
      c.fillStyle = '#0d47a1'; c.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.62;
      [[118, '#1565c0'], [92, '#ffd600'], [68, '#1565c0'], [46, '#ffd600'], [26, '#d50000']].forEach(([r, col]) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r, 0, 6.29); c.fill(); });
      c.fillStyle = '#000'; c.beginPath(); c.arc(cx, cy, 13, 0, 6.29); c.fill();
      for (const x of [30, W - 30]) { c.fillStyle = '#d50000'; c.beginPath(); c.arc(x, 32, 18, 0, 6.29); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(x, 32, 9, 0, 6.29); c.fill(); }
      c.fillStyle = '#fff'; c.font = '900 22px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('10', cx, cy + 104); c.fillText('20', cx, cy + 80); c.fillText('30', cx, cy + 57); c.fillText('40', cx, cy + 36); c.fillText('100', 30, 62); c.fillText('100', W - 30, 62);
    }), rough: 0.5, emi: 0.3 });
    // le tapis vert du tape-taupe (neuf trous)
    M.moleTop = std('moleTop', { tex: tex('moleTop', 256, 256, (c, W, H) => {
      c.fillStyle = '#43a047'; c.fillRect(0, 0, W, H); sp(c, W, H, ['#388e3c', '#4caf50', '#66bb6a'], 1400, 1, 3, 0.7);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = 46 + i * 82, y = 46 + j * 82; c.fillStyle = '#5d4037'; c.beginPath(); c.ellipse(x, y + 4, 34, 28, 0, 0, 6.29); c.fill(); c.fillStyle = '#1b0f0a'; c.beginPath(); c.ellipse(x, y, 25, 19, 0, 0, 6.29); c.fill(); }
    }), rough: 0.9, emi: 0.18 });
    // les filets (paniers de basket, pistes à boules) : un quadrillage transparent
    const net = tex('net', 128, 128, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(235,235,235,.9)'; c.lineWidth = 2; for (let x = 0; x <= W; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y <= H; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } }, { alpha: true });
    const nm = new B.un('ar_net', scene); nm.albedoTexture = net; nm.useAlphaFromAlbedoTexture = true; nm.transparencyMode = 1; nm.alphaCutOff = 0.4; nm.backFaceCulling = false;
    nm.roughness = 0.9; nm.metallic = 0; nm.emissiveColor = new B.Ie(0.12, 0.12, 0.12); M.net = nm;
    // le panneau du panier de basket
    M.board = std('board', { tex: tex('board', 256, 192, (c, W, H) => { c.fillStyle = '#fafafa'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ff6d00'; c.lineWidth = 10; c.strokeRect(6, 6, W - 12, H - 12); c.strokeRect(W / 2 - 46, H - 100, 92, 70); }), rough: 0.3, emi: 0.3 });
  }

  /* ------------------------------------------------ les écrans des bornes : une texture qui bouge -------- */
  // toutes les bornes partagent une texture de 1024 × 512 redessinée quelques fois par seconde quand on est là
  const SCR = { t: null, c: null, m: null, slots: [], x: 0, y: 0, row: 0, T: 0, acc: 0 };
  function scrInit() {
    SCR.t = new B.zo('ar_scrT', { width: 1024, height: 512 }, scene, true); SCR.c = SCR.t.getContext();
    SCR.c.fillStyle = '#000'; SCR.c.fillRect(0, 0, 1024, 512);
    SCR.m = glow('scr', { tex: SCR.t });
  }
  function scrSlot(w, h, draw) {
    if (SCR.x + w > 1024) { SCR.x = 0; SCR.y += SCR.row + 2; SCR.row = 0; }
    if (SCR.y + h > 512) { console.warn('fusion arcade : plus de place pour les écrans'); return null; }
    const s = { x: SCR.x, y: SCR.y, w, h, draw };
    SCR.slots.push(s); SCR.x += w + 2; SCR.row = Math.max(SCR.row, h);
    const uv = [(s.x + 1) / 1024, 1 - (s.y + h - 1) / 512, (s.x + w - 1) / 1024, 1 - (s.y + 1) / 512];
    uv.mat = SCR.m; return uv;
  }
  function scrDraw() {
    const c = SCR.c, t = SCR.T;
    for (const s of SCR.slots) { c.save(); c.translate(s.x, s.y); c.beginPath(); c.rect(0, 0, s.w, s.h); c.clip(); try { s.draw(c, s.w, s.h, t); } catch (e) {} c.restore(); }
    SCR.t.update();
  }
  // l'écran d'attente d'une borne (on voit le jeu tourner tout seul, puis « 1 JETON »)
  function attractFor(g) {
    const col = g.color || '#00e5ff', seed = g.id.length * 7;
    const title = (g.name || '').toUpperCase();
    return (c, w, h, t) => {
      const ph = Math.floor(t / 4 + seed) % 3;        // trois écrans en boucle : le jeu, le titre, les records
      c.fillStyle = '#05030c'; c.fillRect(0, 0, w, h);
      if (ph === 0) {
        demo(c, w, h, t, g, col);
      } else if (ph === 1) {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col); gr.addColorStop(1, '#05030c'); c.globalAlpha = 0.35; c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
        for (let i = 0; i < 18; i++) { const x = (i * 53 + t * 40 * (1 + (i % 3))) % w, y = (i * 37) % h; c.fillStyle = i % 2 ? '#fff' : col; c.fillRect(x, y, 2, 2); }
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        let fs = Math.round(h * 0.2); c.font = '900 ' + fs + 'px system-ui, sans-serif';
        while (c.measureText(title).width > w * 0.9 && fs > 8) { fs--; c.font = '900 ' + fs + 'px system-ui, sans-serif'; }
        c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(title, w / 2, h * 0.4); c.fillStyle = col; c.fillText(title, w / 2 + 1, h * 0.4 + 1); c.fillStyle = '#fff'; c.fillText(title, w / 2, h * 0.4);
        if (Math.floor(t * 2) % 2) { c.font = '800 ' + Math.round(h * 0.11) + 'px ui-monospace, monospace'; c.fillStyle = '#ffd740'; c.fillText(g.cost > 1 ? g.cost + ' JETONS' : '1 JETON', w / 2, h * 0.74); }
      } else {
        c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + Math.round(h * 0.12) + 'px system-ui, sans-serif'; c.fillText('MEILLEURS SCORES', w / 2, h * 0.14);
        const L = !g.url ? topOf(g.id, TOPBASE[g.id] || 1000).slice().sort((a, b) => b.s - a.s) : worldTop(g);
        c.font = '700 ' + Math.round(h * 0.1) + 'px ui-monospace, monospace';
        L.slice(0, 5).forEach((r, i) => { c.fillStyle = r.me ? '#69f0ae' : i ? '#e0e0e0' : '#ffd740'; c.textAlign = 'left'; c.fillText((i + 1) + ' ' + r.n, w * 0.1, h * (0.32 + i * 0.13)); c.textAlign = 'right'; c.fillText(String(r.s), w * 0.9, h * (0.32 + i * 0.13)); });
      }
      // un reflet de vitre et les lignes d'un vieux tube
      c.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    };
  }
  function worldTop(g) { let h = 3; for (const ch of g.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const L = []; for (let i = 0; i < 5; i++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; L.push({ n: NAMES[h % NAMES.length], s: (9 - i * 1.6) * 1000 + (h % 900) | 0 }); } return L; }
  // ce que montre chaque jeu quand personne n'y joue (des formes simples, pas de copie d'un vrai jeu)
  function demo(c, w, h, t, g, col) {
    const k = g.id, s = Math.sin, T = t;
    if (k === 'orbite') {
      for (let i = 0; i < 30; i++) { c.fillStyle = i % 3 ? '#9fa8da' : '#fff'; c.fillRect((w - (i * 41 + T * 60 * (1 + i % 3)) % w), (i * 29) % h, 2, 2); }
      const sy = h / 2 + s(T * 1.7) * h * 0.25; c.fillStyle = '#76ff03'; c.beginPath(); c.moveTo(w * 0.22, sy); c.lineTo(w * 0.1, sy - 9); c.lineTo(w * 0.1, sy + 9); c.closePath(); c.fill();
      for (let i = 0; i < 4; i++) { c.fillStyle = '#ff4081'; const ex = w - ((T * 50 + i * 60) % (w * 0.8)), ey = h * (0.2 + i * 0.2) + s(T * 3 + i) * 8; c.fillRect(ex - 6, ey - 5, 12, 10); }
      c.fillStyle = '#ffff00'; for (let i = 0; i < 3; i++) c.fillRect(w * 0.24 + ((T * 220 + i * 50) % (w * 0.7)), sy - 1, 8, 2);
    } else if (k === 'briques') {
      const cols = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#2979ff'];
      for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) if ((r * 9 + i + Math.floor(T)) % 7) { c.fillStyle = cols[r]; c.fillRect(6 + i * (w - 12) / 9, 10 + r * 9, (w - 12) / 9 - 2, 7); }
      const bx = w / 2 + s(T * 1.3) * w * 0.4, by = h * 0.55 + s(T * 2.1) * h * 0.25; c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 3.5, 0, 6.29); c.fill();
      c.fillStyle = '#ffea00'; c.fillRect(bx - 16, h - 10, 32, 5);
    } else if (k === 'rallye') {
      const hz = h * 0.42; const gr = c.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#12002a'); gr.addColorStop(1, '#6a1b9a'); c.fillStyle = gr; c.fillRect(0, 0, w, hz);
      c.fillStyle = '#ff6ec7'; c.beginPath(); c.arc(w / 2, hz, h * 0.16, Math.PI, 0); c.fill();
      c.fillStyle = '#140a22'; c.fillRect(0, hz, w, h - hz);
      const cx = w / 2 + s(T * 0.8) * w * 0.12;
      for (let i = 0; i < 12; i++) { const z = ((i + (T * 3) % 1) / 12), y = hz + (h - hz) * z * z, hw = w * 0.04 + w * 0.5 * z * z; c.fillStyle = i % 2 ? '#2a1640' : '#1d0f2f'; c.fillRect(cx - hw, y, hw * 2, (h - hz) / 10); c.fillStyle = i % 2 ? '#fff' : '#ff1744'; c.fillRect(cx - hw - 3, y, 3, (h - hz) / 12); c.fillRect(cx + hw, y, 3, (h - hz) / 12); }
      c.fillStyle = '#00e5ff'; c.fillRect(w / 2 - 12, h - 20, 24, 12); c.fillStyle = '#ff1744'; c.fillRect(w / 2 - 12, h - 10, 6, 3); c.fillRect(w / 2 + 6, h - 10, 6, 3);
    } else if (k === 'w-scarabolide') {
      c.fillStyle = '#1b5e20'; c.fillRect(0, h * 0.2, w, h * 0.8); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.strokeRect(6, h * 0.24, w - 12, h * 0.72); c.beginPath(); c.moveTo(w / 2, h * 0.24); c.lineTo(w / 2, h * 0.96); c.stroke(); c.beginPath(); c.arc(w / 2, h * 0.6, h * 0.14, 0, 6.29); c.stroke();
      c.fillStyle = '#0b0b18'; c.fillRect(0, 0, w, h * 0.2); c.fillStyle = '#ffd740'; c.font = '900 ' + Math.round(h * 0.12) + 'px ui-monospace, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText((Math.floor(T / 7) % 4) + ' – ' + (Math.floor(T / 11) % 3), w / 2, h * 0.1);
      const bx = w / 2 + s(T * 0.9) * w * 0.38, by = h * 0.6 + s(T * 1.7) * h * 0.25; c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, h * 0.06, 0, 6.29); c.fill();
      for (const [cc, ph] of [['#2979ff', 0], ['#ff6d00', 2]]) { const x = w / 2 + s(T * 0.9 + ph + 0.6) * w * 0.36, y = h * 0.6 + s(T * 1.3 + ph) * h * 0.25; c.save(); c.translate(x, y); c.rotate(T + ph); c.fillStyle = cc; c.fillRect(-h * 0.08, -h * 0.045, h * 0.16, h * 0.09); c.restore(); }
    } else {
      // les jeux du monde : un décor à la couleur du jeu, des formes qui bougent, le nom en bas
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b0b18'); gr.addColorStop(1, col); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.5; c.fillStyle = '#000'; for (let i = 0; i < 6; i++) { const bw = w * 0.12, bh = h * (0.2 + ((i * 7) % 5) * 0.08); c.fillRect(((i * w / 5 - T * 20) % (w + bw) + w + bw) % (w + bw) - bw, h - bh, bw, bh); } c.globalAlpha = 1;
      const x = w * 0.5 + s(T * 1.1 + seedOf(k)) * w * 0.32, y = h * 0.55 + Math.abs(s(T * 2.4)) * -h * 0.25;
      c.fillStyle = '#fff'; c.fillRect(x - 5, y - 12, 10, 14); c.fillStyle = '#ffd740'; c.fillRect(x - 5, y - 18, 10, 6);
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, h * 0.8, w, h * 0.2); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let fs = Math.round(h * 0.11); c.font = '800 ' + fs + 'px system-ui, sans-serif'; const tt = g.name; while (c.measureText(tt).width > w * 0.92 && fs > 7) { fs--; c.font = '800 ' + fs + 'px system-ui, sans-serif'; } c.fillText(tt, w / 2, h * 0.9);
    }
  }
  const seedOf = k => { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 997; return h / 100; };

  /* ------------------------------------------------ les machines, une par une ---------------------------- */
  const mbox = (m, mat, x, z, hx, hz, y0, y1, o) => { const q = MF(m, x, z); gBox(mat, q[0], q[1], m.a, hx, hz, y0, y1, o); };
  const mdir = (m, dx, dz) => { const f = [Math.sin(m.a), Math.cos(m.a)], r = [-Math.cos(m.a), Math.sin(m.a)]; return [dx * r[0] + dz * f[0], dx * r[1] + dz * f[1]]; };
  // un plan vertical dans le repère de la machine, tourné vers (dx, dz) (par défaut : vers le joueur)
  const mplane = (m, mat, x, y, z, w, h, uv, dx, dz) => { const q = MF(m, x, z), n = mdir(m, dx == null ? 0 : dx, dz == null ? 1 : dz); gPlane(mat, q[0], y, q[1], n[0], n[1], w, h, uv); };
  // un plan incliné (écran, pupitre) : de (yb, zb) en bas à (yt, zt) en haut, tourné vers l'avant et le haut
  function mtilt(m, mat, x, yb, zb, yt, zt, w, uv) {
    const dy = yt - yb, dz = zt - zb, l = Math.hypot(dy, dz) || 1, f = mdir(m, 0, 1);
    const n = [f[0] * dy / l, -dz / l, f[1] * dy / l];
    gTilt(mat, MP(m, x, yb, zb), MP(m, x, yt, zt), f[0], f[1], w, uv, n);
  }
  const mcyl = (m, mat, x, z, y0, y1, r0, r1, seg, o) => { const q = MF(m, x, z); gCyl(mat, q[0], q[1], y0, y1, r0, r1, seg, o); };
  const msph = (m, mat, x, y, z, r, seg, sy, sx) => { const q = MF(m, x, z); gSph(mat, q[0], y, q[1], r, seg, sy, sx); };
  const mcol = (m, x0, z0, x1, z1, y1) => { const a = MF(m, x0, z0), b2 = MF(m, x1, z1); K.lcol(PB, Math.min(a[0], b2[0]), PB.F, Math.min(a[1], b2[1]), Math.max(a[0], b2[0]), y1, Math.max(a[1], b2[1])); };
  // un anneau horizontal (panier) fait de petits segments
  function ring(m, mat, x, y, z, r, th, n) { n = n || 14; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI * 2, q = MF(m, x + Math.sin(t) * r, z + Math.cos(t) * r); gBox(mat, q[0], q[1], m.a + t, th, Math.PI * r / n + 0.004, y - th, y + th); } }
  // un volant (anneau vertical face au joueur) : des petits cubes sur un cercle
  function wheel(m, mat, x, y, z, r) { for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; mbox(m, mat, x + Math.sin(t) * r, z, 0.02, 0.02, y + Math.cos(t) * r - 0.02, y + Math.cos(t) * r + 0.02); } mbox(m, mat, x, z + 0.01, r, 0.015, y - 0.02, y + 0.02); mbox(m, M.metal, x, z - 0.08, 0.02, 0.08, y - 0.02, y + 0.02); }
  // une peluche (corps, tête, oreilles, museau) : k = l'espèce (couleur et oreilles)
  function plush(m, x, y, z, s, k, rot) {
    const mat = M.plush[k % M.plush.length], ears = k % 3;
    msph(m, mat, x, y + s * 0.55, z, s * 0.6, 8, 0.9);
    msph(m, mat, x, y + s * 1.3, z + s * 0.05, s * 0.45, 8);
    if (ears === 0) { msph(m, mat, x - s * 0.32, y + s * 1.68, z, s * 0.15, 6); msph(m, mat, x + s * 0.32, y + s * 1.68, z, s * 0.15, 6); }
    else if (ears === 1) { msph(m, mat, x - s * 0.17, y + s * 1.85, z, s * 0.11, 6, 2.6); msph(m, mat, x + s * 0.17, y + s * 1.85, z, s * 0.11, 6, 2.6); }
    else { msph(m, mat, x - s * 0.28, y + s * 1.62, z + s * 0.12, s * 0.13, 6); msph(m, mat, x + s * 0.28, y + s * 1.62, z + s * 0.12, s * 0.13, 6); }
    msph(m, M.black, x - s * 0.15, y + s * 1.36, z + s * 0.43, s * 0.06, 5); msph(m, M.black, x + s * 0.15, y + s * 1.36, z + s * 0.43, s * 0.06, 5);
    msph(m, M.white, x, y + s * 1.22, z + s * 0.42, s * 0.13, 6, 0.8);
  }
  function marquee(m, uv, x, y, z, w, h) { mplane(m, csgn(uv), x, y, z, w, h, uv); }
  function sideArt(m, k, hx, z0, z1, y0, y1) { for (const sx of [-1, 1]) mbox(m, M.cabSide[k % M.cabSide.length], sx * (hx + 0.02), (z0 + z1) / 2, 0.02, (z1 - z0) / 2, y0, y1); }
  function buttons(m, y, z, n, x0) { for (let i = 0; i < n; i++) mcyl(m, M.btn[i % M.btn.length], (x0 || 0.06) + i * 0.075, z, y, y + 0.018, 0.024, 0.024, 10); }
  function stick(m, x, y, z) { mcyl(m, M.black, x, z, y, y + 0.012, 0.05, 0.05, 10); mcyl(m, M.metal, x, z, y, y + 0.1, 0.009, 0.009, 6, { top: false }); msph(m, M.red, x, y + 0.115, z, 0.025, 8); }

  // une borne droite : meuble noir, flancs colorés, pupitre (manette, boutons), écran incliné, fronton lumineux
  function upright(m, g, k) {
    const F = PB.F;
    mbox(m, M.cab, 0, -0.06, 0.37, 0.39, F, F + 0.92);
    mbox(m, M.cab, 0, -0.17, 0.37, 0.28, F + 0.92, F + 1.78);
    mbox(m, M.cab, 0, -0.11, 0.37, 0.34, F + 1.78, F + 2.0);
    sideArt(m, k, 0.37, -0.45, 0.4, F, F + 1.98);
    // le pupitre et ses commandes
    mbox(m, M.cab, 0, 0.42, 0.37, 0.09, F + 0.82, F + 0.96);
    mtilt(m, M.top, 0, F + 0.96, 0.51, F + 1.0, 0.33, 0.74);
    stick(m, -0.16, F + 0.985, 0.43); buttons(m, F + 0.985, 0.42, 3, 0.04);
    mbox(m, M.chrome, 0, 0.515, 0.37, 0.008, F + 0.9, F + 0.97);
    // l'écran (il bouge), le cadre
    m.scr = scrSlot(124, 96, attractFor(g));
    mtilt(m, M.black, 0, F + 1.03, 0.14, F + 1.73, 0.0, 0.7);
    if (m.scr) mtilt(m, csgn(m.scr), 0, F + 1.08, 0.142, F + 1.66, 0.026, 0.6, m.scr);
    // la porte à jetons
    mplane(m, csgn(UV.coin), 0, F + 0.45, 0.335, 0.34, 0.4, UV.coin);
    // le fronton (titre éclairé)
    m.mq = catlas(384, 96, (c, w, h) => marqueeArt(c, w, h, g));
    marquee(m, m.mq, 0, F + 1.89, 0.231, 0.7, 0.19);
    mcol(m, -0.4, -0.46, 0.4, 0.52, F + 2.0);
  }
  // une borne de course assise : siège baquet, volant, pédalier, grand écran
  function sitdown(m, g, k) {
    const F = PB.F;
    mbox(m, M.cab, 0, -0.72, 0.6, 0.33, F, F + 1.9);
    sideArt(m, k, 0.6, -1.05, -0.39, F, F + 1.9);
    m.scr = scrSlot(150, 112, attractFor(g));
    mtilt(m, M.black, 0, F + 0.88, -0.36, F + 1.72, -0.42, 1.08);
    if (m.scr) mtilt(m, csgn(m.scr), 0, F + 0.95, -0.355, F + 1.66, -0.405, 0.94, m.scr);
    m.mq = catlas(448, 96, (c, w, h) => marqueeArt(c, w, h, g));
    mbox(m, M.cab, 0, -0.66, 0.6, 0.39, F + 1.9, F + 2.18);
    marquee(m, m.mq, 0, F + 2.04, -0.265, 1.12, 0.24);
    // le tableau de bord et le volant
    mbox(m, M.cab, 0, -0.2, 0.42, 0.16, F, F + 0.82);
    mtilt(m, M.top, 0, F + 0.82, -0.04, F + 0.9, -0.36, 0.84);
    wheel(m, M.black, 0, F + 0.98, -0.02, 0.17);
    mbox(m, M.metal, -0.08, -0.25, 0.05, 0.08, F + 0.04, F + 0.12); mbox(m, M.metal, 0.08, -0.25, 0.05, 0.08, F + 0.04, F + 0.12);
    // le siège baquet
    mbox(m, M.cab, 0, 0.55, 0.32, 0.3, F, F + 0.36);
    mbox(m, M.seat, 0, 0.53, 0.28, 0.27, F + 0.36, F + 0.46);
    mbox(m, M.seat, 0, 0.82, 0.28, 0.06, F + 0.4, F + 1.12);
    for (const sx of [-1, 1]) mbox(m, M.seat, sx * 0.3, 0.6, 0.04, 0.27, F + 0.36, F + 0.62);
    mbox(m, M.cabSide[k % M.cabSide.length], 0, 0.89, 0.29, 0.01, F + 0.42, F + 1.1);
    mcol(m, -0.62, -1.05, 0.62, 0.95, F + 2.1);
  }
  // Scarabolide Deluxe : deux sièges, un grand écran, le fronton à la couleur du jeu
  function deluxe(m, g) {
    const F = PB.F;
    mbox(m, M.cab, 0, -0.68, 1.45, 0.32, F, F + 2.4);
    sideArt(m, 3, 1.45, -1.0, -0.36, F, F + 2.4);
    m.scr = scrSlot(300, 140, attractFor(g));
    mtilt(m, M.black, 0, F + 0.9, -0.355, F + 2.2, -0.36, 2.7);
    if (m.scr) mtilt(m, csgn(m.scr), 0, F + 0.98, -0.35, F + 2.12, -0.355, 2.5, m.scr);
    mbox(m, M.cab, 0, -0.6, 1.5, 0.4, F + 2.4, F + 2.95);
    m.mq = catlas(1024, 200, (c, w, h) => marqueeArt(c, w, h, g, true));
    marquee(m, m.mq, 0, F + 2.675, -0.195, 2.9, 0.54);
    for (const sx of [-0.68, 0.68]) {
      mbox(m, M.cab, sx, 0.0, 0.4, 0.16, F, F + 0.82);
      mtilt(m, M.top, sx, F + 0.82, 0.16, F + 0.9, -0.16, 0.8);
      wheel(m, M.black, sx, F + 0.98, 0.18, 0.17);
      mbox(m, M.cab, sx, 0.95, 0.34, 0.3, F, F + 0.36);
      mbox(m, M.seat, sx, 0.93, 0.3, 0.27, F + 0.36, F + 0.46);
      mbox(m, M.seat, sx, 1.24, 0.3, 0.06, F + 0.4, F + 1.15);
      mbox(m, M.cabSide[3], sx, 1.31, 0.31, 0.01, F + 0.42, F + 1.12);
    }
    // une rampe de néon verte au sol, autour
    mbox(m, M.neon.g, 0, 1.6, 1.45, 0.015, F + 0.01, F + 0.03);
    mcol(m, -1.45, -1.0, 1.45, 1.55, F + 2.4);
  }
  // une table de hockey sur coussin d'air
  function hockey(m) {
    const F = PB.F, top = F + 0.8;
    mbox(m, M.cab, 0, 0, 0.58, 1.08, F + 0.12, top - 0.04);
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.9, 0.9]) mbox(m, M.metal, sx, sz, 0.05, 0.05, F, F + 0.14);
    sideArt(m, 0, 0.58, -1.08, 1.08, F + 0.3, top - 0.08);
    mbox(m, M.hockeyTop, 0, 0, 0.6, 1.12, top - 0.04, top, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], uvTop: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    // les bandes (avec la fente des buts au milieu des petits côtés)
    for (const sx of [-1, 1]) mbox(m, M.blue, sx * 0.635, 0, 0.035, 1.15, top - 0.04, top + 0.07);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) mbox(m, M.blue, sx * 0.41, sz * 1.13, 0.19, 0.035, top - 0.04, top + 0.07);
    for (const sz of [-1, 1]) mbox(m, M.black, 0, sz * 1.13, 0.22, 0.03, top - 0.1, top + 0.0);
    // les maillets et le palet
    mcyl(m, M.red, 0.12, 0.8, top, top + 0.04, 0.05, 0.05, 14); mcyl(m, M.red, 0.12, 0.8, top + 0.04, top + 0.09, 0.022, 0.022, 10);
    mcyl(m, M.yellow, -0.1, -0.75, top, top + 0.04, 0.05, 0.05, 14); mcyl(m, M.yellow, -0.1, -0.75, top + 0.04, top + 0.09, 0.022, 0.022, 10);
    mcyl(m, M.red, 0.05, 0.1, top, top + 0.012, 0.04, 0.04, 14);
    // le tableau des scores, au bout (côté des habitués)
    // (au-dessus des têtes : on voit le joueur d'en face)
    mbox(m, M.metal, -0.5, -1.2, 0.02, 0.02, top, top + 1.18); mbox(m, M.metal, 0.5, -1.2, 0.02, 0.02, top, top + 1.18);
    mbox(m, M.cab, 0, -1.2, 0.55, 0.05, top + 1.16, top + 1.4);
    mplane(m, csgn(UV.hscore), 0, top + 1.28, -1.145, 1.02, 0.2, UV.hscore);
    mplane(m, csgn(UV.hscore), 0, top + 1.28, -1.255, 1.02, 0.2, UV.hscore, 0, -1);
    mcol(m, -0.64, -1.18, 0.64, 1.16, F + 0.9);
  }
  // une machine à pince : socle, vitrine, peluches en tas, la pince, le fronton
  function claw(m, k) {
    const F = PB.F, y0 = F + 0.85, y1 = F + 1.95;
    mbox(m, M.cab, 0, 0, 0.48, 0.48, F, y0);
    sideArt(m, 1, 0.48, -0.48, 0.48, F + 0.05, y0 - 0.05);
    mbox(m, M.black, -0.28, 0.485, 0.14, 0.01, F + 0.22, F + 0.5);
    mbox(m, M.cab, 0, 0.56, 0.46, 0.08, F + 0.8, F + 0.92);
    stick(m, -0.18, F + 0.92, 0.56); buttons(m, F + 0.92, 0.56, 1, 0.12);
    // la vitrine (quatre vitres, quatre montants)
    for (const [dx, dz, w] of [[0, 1, 0.96], [0, -1, 0.96], [1, 0, 0.96], [-1, 0, 0.96]]) mplane(m, M.glass, dx * 0.475, (y0 + y1) / 2, dz * 0.475, w, y1 - y0, [0, 0, 1, 1], dx, dz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mbox(m, M.chrome, sx * 0.47, sz * 0.47, 0.018, 0.018, y0, y1);
    // le fond (miroir sombre), le trou des lots (vitre) et le tas de peluches
    mbox(m, M.top, 0, 0, 0.46, 0.46, y0 - 0.01, y0 + 0.01);
    mbox(m, M.glass, -0.3, 0.3, 0.13, 0.13, y0, y0 + 0.28);
    let n = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = -0.32 + i * 0.2 + ((i + j) % 2) * 0.05, z = -0.33 + j * 0.2;
      if (x < -0.15 && z > 0.15) continue;
      plush(m, x, y0 + (n % 3 === 0 ? 0.08 : 0), z, 0.085, k * 5 + n++);
    }
    // la pince : le chariot, la tige, trois griffes
    const cx = 0.08 + k * 0.05, cz = -0.04;
    mbox(m, M.metal, cx, cz, 0.06, 0.06, y1 - 0.1, y1 - 0.04);
    mcyl(m, M.chrome, cx, cz, y1 - 0.55, y1 - 0.1, 0.008, 0.008, 6, { top: false });
    mcyl(m, M.chrome, cx, cz, y1 - 0.62, y1 - 0.55, 0.04, 0.03, 10);
    for (let i = 0; i < 3; i++) { const t = i / 3 * Math.PI * 2; mbox(m, M.chrome, cx + Math.sin(t) * 0.05, cz + Math.cos(t) * 0.05, 0.008, 0.008, y1 - 0.74, y1 - 0.6); }
    // le toit et son fronton
    mbox(m, M.cab, 0, 0, 0.49, 0.49, y1, y1 + 0.3);
    marquee(m, UV.clawMq, 0, y1 + 0.15, 0.495, 0.94, 0.26);
    mbox(m, M.neon.m, 0, 0.49, 0.49, 0.01, y1 - 0.02, y1);
    mcol(m, -0.49, -0.49, 0.49, 0.64, y1 + 0.3);
  }
  // un panier de basket : la rampe, les flancs, les filets, le panneau, le cercle, l'afficheur
  function basket(m, k) {
    const F = PB.F, zf = 1.35, zb = -1.35;
    mbox(m, M.cab, 0, zf - 0.25, 0.55, 0.25, F, F + 0.9);
    mplane(m, csgn(UV.basketFront), 0, F + 0.5, zf + 0.002, 0.9, 0.6, UV.basketFront);
    mtilt(m, M.lane, 0, F + 0.9, zf - 0.5, F + 1.32, zb + 0.4, 1.06);
    for (const sx of [-1, 1]) { mbox(m, M.cabSide[(k + 2) % 8], sx * 0.55, 0, 0.03, 1.35, F, F + 1.3); mplane(m, M.net, sx * 0.55, F + 1.9, -0.05, 2.5, 1.2, [0, 0, 5, 2.4], -sx, 0); }
    mplane(m, M.net, 0, F + 1.9, zf - 0.02, 1.1, 1.2, [0, 0, 2.2, 2.4]);
    mbox(m, M.cab, 0, zb + 0.06, 0.55, 0.06, F, F + 2.7);
    mplane(m, M.board, 0, F + 2.25, zb + 0.13, 0.9, 0.62);
    ring(m, M.orange, 0, F + 2.0, zb + 0.32, 0.15, 0.01, 16);
    mcyl(m, M.net, 0, zb + 0.32, F + 1.75, F + 1.99, 0.1, 0.15, 12, { top: false });
    mbox(m, M.cab, 0, zb + 0.15, 0.55, 0.15, F + 2.7, F + 3.05);
    mplane(m, csgn(UV.basketLed), 0, F + 2.875, zb + 0.302, 1.0, 0.3, UV.basketLed);
    mbox(m, M.neon.o, 0, zf, 0.55, 0.01, F + 0.88, F + 0.9);
    for (let i = 0; i < 3; i++) msph(m, M.orange, -0.25 + i * 0.25, F + 1.0, zf - 0.38, 0.09, 10);
    mcol(m, -0.56, zb, 0.56, zf, F + 2.6);
  }
  // une piste à boules : la piste, la bosse, la cible inclinée, le filet, l'afficheur
  function skee(m, k) {
    const F = PB.F, zf = 1.8, zb = -1.8;
    mbox(m, M.cab, 0, zf - 0.2, 0.47, 0.2, F, F + 0.85);
    mtilt(m, M.lane, 0, F + 0.85, zf - 0.4, F + 1.02, zb + 1.3, 0.86);
    mbox(m, M.lane, 0, zb + 1.25, 0.43, 0.06, F + 1.0, F + 1.08);
    mtilt(m, M.target, 0, F + 1.02, zb + 1.15, F + 1.82, zb + 0.2, 0.9);
    for (const sx of [-1, 1]) { mbox(m, M.cabSide[(k + 5) % 8], sx * 0.47, 0, 0.03, 1.8, F, F + 1.15); mplane(m, M.net, sx * 0.47, F + 1.65, zb + 0.75, 1.5, 1.0, [0, 0, 3, 2], -sx, 0); }
    mbox(m, M.cab, 0, zb + 0.1, 0.47, 0.1, F, F + 2.3);
    mplane(m, csgn(UV.skeeLed), 0, F + 2.08, zb + 0.205, 0.84, 0.3, UV.skeeLed);
    for (let i = 0; i < 3; i++) msph(m, M.lane, -0.2 + i * 0.2, F + 0.9, zf - 0.28, 0.05, 8);
    mcol(m, -0.48, zb, 0.48, zf, F + 2.2);
  }
  // le frappe-fort : un grand meuble, la jauge, le coussin rouge sur son bras
  function boxer(m) {
    const F = PB.F;
    mbox(m, M.cab, 0, -0.27, 0.45, 0.28, F, F + 2.15);
    sideArt(m, 4, 0.45, -0.55, 0.0, F, F + 2.15);
    mplane(m, csgn(UV.boxDisp), 0, F + 1.62, 0.012, 0.8, 0.62, UV.boxDisp);
    mbox(m, M.metal, 0, 0.14, 0.05, 0.14, F + 1.1, F + 1.18);
    msph(m, M.red, 0, F + 1.15, 0.33, 0.15, 12, 1.05);
    mbox(m, M.cab, 0, -0.25, 0.47, 0.3, F + 2.15, F + 2.4);
    marquee(m, UV.boxMq, 0, F + 2.275, 0.055, 0.9, 0.22);
    mbox(m, M.chrome, 0, 0.3, 0.3, 0.15, F, F + 0.05);
    mcol(m, -0.46, -0.56, 0.46, 0.5, F + 2.2);
  }
  // le tape-taupe : la table et ses neuf trous, des taupes qui sortent, le maillet, le panneau
  function mole(m) {
    const F = PB.F, top = F + 0.85;
    mbox(m, M.cab, 0, 0, 0.55, 0.55, F, top - 0.01);
    sideArt(m, 3, 0.55, -0.55, 0.55, F + 0.05, top - 0.05);
    mbox(m, M.moleTop, 0, 0, 0.56, 0.56, top - 0.01, top + 0.01, { uvTop: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    for (const [i, j, hgt] of [[0, 0, 0.1], [2, 1, 0.06], [1, 2, 0.12]]) {
      const x = -0.37 + i * 0.37, z = -0.37 + j * 0.37;
      mcyl(m, M.brownM, x, z, top, top + hgt, 0.07, 0.065, 12);
      msph(m, M.brownM, x, top + hgt, z, 0.065, 8, 0.8);
      msph(m, M.white, x - 0.025, top + hgt + 0.02, z + 0.055, 0.014, 5); msph(m, M.white, x + 0.025, top + hgt + 0.02, z + 0.055, 0.014, 5);
    }
    mbox(m, M.yellow, 0.42, 0.45, 0.05, 0.05, top + 0.01, top + 0.09); mbox(m, M.wood, 0.42, 0.25, 0.015, 0.2, top + 0.03, top + 0.06);
    mbox(m, M.cab, 0, -0.6, 0.55, 0.06, top, top + 1.0);
    mplane(m, csgn(UV.moleDisp), 0, top + 0.55, -0.535, 1.0, 0.8, UV.moleDisp);
    mcol(m, -0.56, -0.66, 0.56, 0.56, F + 1.8);
  }

  /* ------------------------------------------------ les images : frontons, afficheurs, enseignes -------- */
  const UV = {};
  function marqueeArt(c, w, h, g, big) {
    const col = g.color || '#00e5ff';
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#05030c'); gr.addColorStop(0.5, '#160a2a'); gr.addColorStop(1, '#05030c');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = col; c.lineWidth = Math.max(3, h * 0.05); c.strokeRect(c.lineWidth, c.lineWidth, w - c.lineWidth * 2, h - c.lineWidth * 2);
    for (let x = h * 0.18; x < w; x += h * 0.3) { c.fillStyle = (Math.round(x / (h * 0.3)) % 2) ? col : '#fff'; c.beginPath(); c.arc(x, h * 0.1, h * 0.035, 0, 6.29); c.arc(x, h * 0.9, h * 0.035, 0, 6.29); c.fill(); }
    const name = (big ? g.name.toUpperCase() : g.name);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    let fs = Math.round(h * (big ? 0.5 : 0.46)); c.font = '900 ' + fs + 'px system-ui, sans-serif';
    while (c.measureText(name).width > w * 0.86 && fs > 10) { fs--; c.font = '900 ' + fs + 'px system-ui, sans-serif'; }
    c.lineWidth = Math.max(3, fs / 7); c.strokeStyle = '#000'; c.strokeText(name, w / 2, h * 0.53);
    c.fillStyle = col; c.fillText(name, w / 2 + 2, h * 0.53 + 2); c.fillStyle = '#fff'; c.fillText(name, w / 2, h * 0.53);
    if (big) { c.font = '800 ' + Math.round(h * 0.13) + 'px system-ui, sans-serif'; c.fillStyle = '#ffd740'; c.fillText('DEUX JOUEURS · LE FOOT EN VOITURE · DELUXE', w / 2, h * 0.84); }
  }
  function ledArt(c, w, h, txt, col, lab) {
    c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, w, h);
    c.font = '700 ' + Math.round(h * 0.62) + 'px ui-monospace, "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,.07)'; c.fillText(txt.replace(/[0-9]/g, '8'), w / 2, h * 0.56);
    c.fillStyle = col; c.fillText(txt, w / 2, h * 0.56);
    if (lab) { c.font = '800 ' + Math.round(h * 0.16) + 'px system-ui, sans-serif'; c.fillStyle = '#bbb'; c.fillText(lab, w / 2, h * 0.13); }
  }
  function images() {
    UV.coin = catlas(96, 112, (c, w, h) => {
      c.fillStyle = '#26262c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#555'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
      for (const y of [30, 70]) { c.fillStyle = '#ff1744'; c.fillRect(30, y - 14, 36, 24); c.fillStyle = '#111'; c.fillRect(44, y - 10, 8, 16); c.fillStyle = '#fff'; c.font = '700 9px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('1 JETON', w / 2, y + 22); }
    });
    UV.hscore = catlas(400, 80, (c, w, h) => { ledArt(c, w, h, '3  ·  5', '#ff3d00'); });
    UV.clawMq = catlas(384, 104, (c, w, h) => marqueeArt(c, w, h, { name: 'La Pince d’Or', color: '#ff4fa3' }));
    UV.basketFront = catlas(300, 200, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff9100'); gr.addColorStop(1, '#4a1a00'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 40px system-ui, sans-serif'; c.fillText('PANIER', w / 2, 60); c.fillText('EXPRESS', w / 2, 104);
      c.font = '700 20px system-ui, sans-serif'; c.fillStyle = '#ffe0b2'; c.fillText('45 secondes · 1 jeton', w / 2, 150);
      c.fillStyle = '#ff6d00'; c.beginPath(); c.arc(w - 46, h - 40, 24, 0, 6.29); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.arc(w - 46, h - 40, 24, 0, 6.29); c.moveTo(w - 70, h - 40); c.lineTo(w - 22, h - 40); c.moveTo(w - 46, h - 64); c.lineTo(w - 46, h - 16); c.stroke();
    });
    UV.basketLed = catlas(360, 108, (c, w, h) => ledArt(c, w, h, '042', '#ffab00', 'SCORE     TEMPS 38'));
    UV.skeeLed = catlas(320, 112, (c, w, h) => ledArt(c, w, h, '0240', '#00e5ff', 'ROULE-BOULE'));
    UV.boxDisp = catlas(260, 200, (c, w, h) => {
      c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) { c.fillStyle = i < 9 ? (i < 6 ? '#00e676' : i < 8 ? '#ffea00' : '#ff1744') : '#222'; c.fillRect(20 + i * 19, 130, 15, 40); }
      ledArt(c, w, 110, '782', '#ff1744', 'RECORD DU JOUR 961');
    });
    UV.boxMq = catlas(384, 96, (c, w, h) => marqueeArt(c, w, h, { name: 'Frappe-Fort', color: '#ff1744' }));
    UV.moleDisp = catlas(300, 240, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b5e20'); gr.addColorStop(1, '#0a2a0c'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 44px system-ui, sans-serif'; c.lineWidth = 6; c.strokeStyle = '#000'; c.strokeText('TAPE-TAUPE', w / 2, 46); c.fillText('TAPE-TAUPE', w / 2, 46);
      c.fillStyle = '#795548'; c.beginPath(); c.arc(w / 2, 150, 52, Math.PI, 0); c.fill(); c.fillRect(w / 2 - 52, 150, 104, 50);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2 - 18, 140, 10, 0, 6.29); c.arc(w / 2 + 18, 140, 10, 0, 6.29); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(w / 2 - 16, 142, 5, 0, 6.29); c.arc(w / 2 + 20, 142, 5, 0, 6.29); c.fill();
      c.fillStyle = '#f8bbd0'; c.beginPath(); c.arc(w / 2, 162, 9, 0, 6.29); c.fill();
    });
    UV.changer = catlas(220, 420, (c, w, h) => {
      c.fillStyle = '#263238'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd740'; c.fillRect(0, 0, w, 64); c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 34px system-ui, sans-serif'; c.fillText('JETONS', w / 2, 34);
      c.fillStyle = '#0a0a0a'; c.fillRect(20, 84, w - 40, 60); c.fillStyle = '#69f0ae'; c.font = '700 24px ui-monospace, monospace'; c.fillText('1 $ = 1', w / 2, 114);
      c.fillStyle = '#eceff1'; c.font = '700 17px system-ui, sans-serif';
      ['10 jetons · 10 $', '22 jetons · 20 $', '50 jetons · 40 $', '120 jetons · 90 $'].forEach((t, i) => c.fillText(t, w / 2, 176 + i * 28));
      c.fillStyle = '#111'; c.fillRect(60, 300, w - 120, 14); c.fillStyle = '#90a4ae'; c.font = '600 14px system-ui, sans-serif'; c.fillText('billets · carte', w / 2, 330);
      c.fillStyle = '#37474f'; c.fillRect(50, 352, w - 100, 50); c.fillStyle = '#111'; c.fillRect(64, 362, w - 128, 30);
    });
    UV.prizeSign = catlas(900, 170, (c, w, h) => neonSign(c, w, h, 'LOTS & CADEAUX', '#ffe600', '#ff2bd6'));
    UV.snackSign = catlas(640, 170, (c, w, h) => neonSign(c, w, h, 'SNACK', '#39ff14', '#00e5ff'));
    UV.zoneVideo = catlas(900, 150, (c, w, h) => neonSign(c, w, h, 'JEUX VIDÉO · TOUS LES MONDES', '#00e5ff', '#ff2bd6'));
    UV.zoneSport = catlas(900, 150, (c, w, h) => neonSign(c, w, h, 'SPORT & ADRESSE', '#ff8a00', '#ffe600'));
    UV.zoneRace = catlas(640, 150, (c, w, h) => neonSign(c, w, h, 'COURSES', '#d500f9', '#00e5ff'));
    UV.menu = catlas(520, 360, (c, w, h) => {
      c.fillStyle = '#101014'; c.fillRect(0, 0, w, h); c.strokeStyle = '#39ff14'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#39ff14'; c.font = '900 40px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('SNACK', w / 2, 56);
      c.font = '700 26px system-ui, sans-serif'; c.textAlign = 'left';
      SNACKS.forEach((s, i) => { c.fillStyle = '#fff'; c.fillText(s.name, 34, 108 + i * 46); c.fillStyle = '#ffd740'; c.textAlign = 'right'; c.fillText(s.price + ' $', w - 34, 108 + i * 46); c.textAlign = 'left'; });
    });
    UV.prices = catlas(560, 420, (c, w, h) => {
      c.fillStyle = '#0d0a1a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffe600'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#ffe600'; c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('ÉCHANGE TES TICKETS', w / 2, 52);
      c.font = '600 21px system-ui, sans-serif'; c.textAlign = 'left';
      PRIZES.slice(0, 9).forEach((p, i) => { c.fillStyle = '#fff'; c.fillText(p.name, 30, 96 + i * 35); c.fillStyle = '#ff80ab'; c.textAlign = 'right'; c.fillText(p.t + ' 🎟', w - 30, 96 + i * 35); c.textAlign = 'left'; });
    });
    UV.wc = catlas(300, 110, (c, w, h) => { c.fillStyle = '#20262c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 40px system-ui, sans-serif'; c.fillText('Toilettes', w / 2, h / 2); });
    UV.exit = catlas(320, 120, (c, w, h) => {
      c.fillStyle = '#00a651'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(18, 16, 64, 88); c.fillStyle = '#00a651'; c.fillRect(30, 26, 40, 78);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(112, 34, 10, 0, 6.29); c.fill(); c.lineWidth = 9; c.strokeStyle = '#fff'; c.lineCap = 'round';
      c.beginPath(); c.moveTo(110, 48); c.lineTo(100, 74); c.lineTo(82, 92); c.moveTo(100, 74); c.lineTo(116, 90); c.lineTo(108, 108); c.moveTo(108, 54); c.lineTo(126, 66); c.moveTo(106, 54); c.lineTo(90, 62); c.stroke();
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = '900 30px system-ui, sans-serif'; c.fillText('SORTIE', 150, h / 2 - 14); c.font = '700 20px system-ui, sans-serif'; c.fillText('de secours', 150, h / 2 + 18);
    });
    UV.photo = catlas(300, 120, (c, w, h) => neonSign(c, w, h, 'PHOTO', '#ffffff', '#ff2bd6'));
    UV.rules = catlas(420, 300, (c, w, h) => {
      c.fillStyle = '#0d0a1a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#00e5ff'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#00e5ff'; c.textAlign = 'center'; c.font = '800 30px system-ui, sans-serif'; c.fillText('NÉON ARCADE', w / 2, 46);
      c.fillStyle = '#e8e0ff'; c.font = '600 20px system-ui, sans-serif';
      ['Ouvert 7 jours sur 7, jour et nuit', '1 jeton = 1 $ au changeur', 'Les tickets → des cadeaux', 'Pas de nourriture sur les bornes', 'Les moins de 12 ans accompagnés'].forEach((t, i) => c.fillText(t, w / 2, 96 + i * 38));
    });
    UV.aboard = catlas(300, 420, (c, w, h) => {
      c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8d6e63'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12);
      c.textAlign = 'center'; c.fillStyle = '#ff80ab'; c.font = '700 38px "Comic Sans MS", system-ui, sans-serif'; c.fillText('Arcade', w / 2, 62);
      c.fillStyle = '#fff'; c.font = '600 24px "Comic Sans MS", system-ui, sans-serif';
      ['Jeux vidéo', 'Hockey · Basket', 'Pinces à peluches', 'Courses · Boules', '', '1 jeton = 1 $', '22 jetons = 20 $'].forEach((t, i) => c.fillText(t, w / 2, 116 + i * 40));
      c.fillStyle = '#ffd740'; c.fillText('Tickets = cadeaux !', w / 2, 392);
    });
  }
  function neonSign(c, w, h, txt, col, col2) {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    let fs = Math.round(h * 0.6); c.font = '900 ' + fs + 'px system-ui, sans-serif';
    while (c.measureText(txt).width > w * 0.92 && fs > 10) { fs--; c.font = '900 ' + fs + 'px system-ui, sans-serif'; }
    c.lineWidth = Math.max(4, fs / 6); c.strokeStyle = col2; c.globalAlpha = 0.55; c.strokeText(txt, w / 2, h / 2); c.globalAlpha = 1;
    c.lineWidth = Math.max(2, fs / 14); c.strokeStyle = col; c.strokeText(txt, w / 2, h / 2);
    c.fillStyle = '#fff'; c.globalAlpha = 0.9; c.fillText(txt, w / 2, h / 2); c.globalAlpha = 1;
  }

  /* ------------------------------------------------ les lots, le snack ------------------------------------ */
  const PRIZES = [
    { name: 'Sucette géante', t: 5, food: 2, desc: 'À la fraise (+2 faim)' },
    { name: 'Sachet de bonbons', t: 10, food: 3, desc: 'Acidulés (+3 faim)' },
    { name: 'Porte-clés néon', t: 30, desc: 'Il brille dans le noir' },
    { name: 'Bracelet lumineux', t: 50, desc: 'Trois couleurs' },
    { name: 'Petite peluche', t: 80, desc: 'Un ourson tout doux' },
    { name: 'Lunettes de star', t: 120, desc: 'Monture rose fluo' },
    { name: 'Casquette Néon Arcade', t: 200, desc: 'Brodée, réglable' },
    { name: 'Grosse peluche', t: 400, desc: 'Un lapin de 80 cm' },
    { name: 'Casque audio', t: 900, desc: 'Sans fil, réduction de bruit' },
    { name: 'Console de poche', t: 2000, desc: 'Avec trois jeux' },
    { name: 'Trottinette électrique', t: 5000, desc: 'Le gros lot de la salle' },
  ];
  const SNACKS = [
    { name: 'Soda bien frais', price: 3, food: 3, energy: 6 },
    { name: 'Pop-corn (grand)', price: 4, food: 9 },
    { name: 'Barbe à papa', price: 4, food: 6, energy: 3 },
    { name: 'Hot-dog', price: 5, food: 24 },
    { name: 'Granité à la cerise', price: 4, food: 3, energy: 8 },
  ];

  /* ------------------------------------------------ la construction (appelée par eco) -------------------- */
  let built = false, near = false, fails = 0, nPeople = -1;
  function build(b, k) {
    K = k; PB = b; B = k.kit || window.__kitB; scene = B.scene; V = B.S;
    const H0 = LAY.H0;
    b.du0 = LAY.du0; b.du1 = LAY.du1; b.H0 = H0;
    textures(); scrInit(); images(); layout();
    K.shell(b, { floor: M.carpet, floorT: 2.5, int: M.wall, doorH: LAY.doorH, windows: [{ a: 0.9, b: 5.4, bottom: 0.6, top: 3.6 }, { a: 10.6, b: 15.1, bottom: 0.6, top: 3.6 }] });
    K.lampsOut(b);
    outside(b);
    interior(b);
    for (const m of MACH) { const g = gameOf(m); if (!g) continue; m.g = g;
      if (m.type === 'upright') upright(m, g, sideOf(g)); else if (m.type === 'sitdown') sitdown(m, g, 1); else if (m.type === 'deluxe') deluxe(m, g);
      else if (m.type === 'hockey') hockey(m); else if (m.type === 'claw') claw(m, m.plush || 0); else if (m.type === 'basket') basket(m, m.i);
      else if (m.type === 'skee') skee(m, m.i); else if (m.type === 'boxer') boxer(m); else if (m.type === 'mole') mole(m); }
    catlasDone();
    scrDraw();
    gFinish('arcade');
    people(b);
    spots(b);
    console.log('fusion arcade : ' + G.meshes.length + ' + ' + G.out.length + ' maillages, ' + MACH.length + ' machines, ' + b.spots.length + ' endroits');
  }
  const gameOf = m => (m.game.startsWith('w-') ? worldGames().find(g => g.id === m.game) : AG() && AG().byId(m.game));
  const sideOf = g => { let h = 0; for (const ch of g.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % SIDES.length; };

  /* --- dehors : l'enseigne au néon, la marquise, l'enseigne en drapeau, le chevalet, la fresque du mur est --- */
  let BULBS = null;
  function outside(b) {
    const F = b.F, U = b.U, H0 = LAY.H0;
    const blackO = std('blackOut', { color: '#0c0b10', rough: 0.4, metal: 0.3, emi: 0.02, out: true });
    const chromeO = std('chromeOut', { color: '#c9ced6', rough: 0.25, metal: 1, emi: 0.05, out: true });
    const neonMO = glow('neonMOut', { color: '#ff2bd6', out: true }), lampO = glow('lampOut', { color: '#fff1cf', out: true });
    // la grande enseigne : « NÉON ARCADE » au-dessus de la porte, sur la façade de l'étage
    const big = catlas(1400, 300, (c, w, h) => {
      c.fillStyle = '#06030c'; c.fillRect(0, 0, w, h);
      for (let x = 14; x < w; x += 28) for (const y of [12, h - 12]) { c.fillStyle = (x / 28) % 2 < 1 ? '#ff2bd6' : '#00e5ff'; c.beginPath(); c.arc(x, y, 5, 0, 6.29); c.fill(); }
      neonSign(c, w * 0.78, h, 'NÉON ARCADE', '#00e5ff', '#ff2bd6');
      // une manette (pas un personnage de jeu connu) : un boîtier, la croix, deux boutons
      const jx = w * 0.88, jy = h / 2; c.lineWidth = 8; c.strokeStyle = '#ffe600'; rrp(c, jx - 90, jy - 52, 180, 104, 40); c.stroke();
      c.fillStyle = '#ffe600'; c.fillRect(jx - 62, jy - 8, 48, 16); c.fillRect(jx - 46, jy - 24, 16, 48);
      c.fillStyle = '#ff2bd6'; c.beginPath(); c.arc(jx + 30, jy + 6, 11, 0, 6.29); c.fill(); c.fillStyle = '#00e5ff'; c.beginPath(); c.arc(jx + 56, jy - 12, 11, 0, 6.29); c.fill();
    });
    gPlane(OUT(csgn(big)), U / 2, H0 + 1.2, -0.16, 0, -1, 10.3, 2.2, big);
    gBox(blackO, U / 2, -0.08, 0, 5.3, 0.06, H0 + 0.02, H0 + 2.35, { skip: 'k' });
    // la marquise au-dessus de la porte, ses ampoules qui courent, le dessous éclairé
    const m0 = 5.4, m1 = 10.6, d = -1.7, yb = 3.35, yt = 3.6;
    gBox(blackO, (m0 + m1) / 2, d / 2, 0, (m1 - m0) / 2, -d / 2, yb, yt, { t: 2 });
    const bulbT = tex('bulbs', 256, 32, (c, W, H) => { c.fillStyle = '#120818'; c.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ff2bd6' : '#ffe9a6'; c.beginPath(); c.arc(16 + i * 32, H / 2, 9, 0, 6.29); c.fill(); } });
    BULBS = bulbT; const bulbM = glow('bulbs', { tex: bulbT, out: true });
    gPlane(bulbM, (m0 + m1) / 2, (yb + yt) / 2, d - 0.005, 0, -1, m1 - m0, yt - yb, [0, 0, (m1 - m0) / 0.9, 1]);
    for (const [u, s2] of [[m0 - 0.005, -1], [m1 + 0.005, 1]]) gPlane(bulbM, u, (yb + yt) / 2, d / 2, s2, 0, -d, yt - yb, [0, 0, -d / 0.9, 1]);
    for (let u = m0 + 0.5; u < m1 - 0.3; u += 1.05) for (const w of [d + 0.45, -0.5]) disc(lampO, u, w, yb - 0.01, 0.08, 8);
    gBox(neonMO, (m0 + m1) / 2, d + 0.02, 0, (m1 - m0) / 2 + 0.02, 0.02, yb - 0.04, yb);
    // l'enseigne en drapeau, au coin est (lisible des deux sens de la route)
    const blade = catlas(232, 592, (c, w, h) => {
      c.fillStyle = '#06030c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff2bd6'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + Math.round(h * 0.135) + 'px system-ui, sans-serif';
      'ARCADE'.split('').forEach((ch, i) => { c.fillStyle = i % 2 ? '#ff2bd6' : '#00e5ff'; c.fillText(ch, w / 2, h * 0.1 + i * h * 0.16); });
    });
    for (const s2 of [-1, 1]) gPlane(OUT(csgn(blade)), 0.9 + s2 * 0.06, H0 - 0.1, -0.95, s2, 0, 1.45, 3.7, blade);
    gBox(blackO, 0.9, -0.95, 0, 0.05, 0.75, H0 - 1.95, H0 + 1.75);
    gBox(chromeO, 0.9, -0.3, 0, 0.03, 0.3, H0 + 1.0, H0 + 1.06);
    // le chevalet sur le trottoir
    const ab = UV.aboard;
    const au = U - 2.6, aw = -2.4;
    gTilt(OUT(csgn(ab)), [au, F, aw - 0.32], [au, F + 1.05, aw - 0.04], 0, -1, 0.62, ab, [0, 0.26, -0.97]);
    gTilt(OUT(csgn(ab)), [au, F, aw + 0.32], [au, F + 1.05, aw + 0.04], 0, 1, 0.62, ab, [0, 0.26, 0.97]);
    K.lcol(b, au - 0.33, F, aw - 0.34, au + 0.33, F + 1.05, aw + 0.34);
    // les règles et les horaires, à droite de la porte
    gPlane(OUT(csgn(UV.rules)), LAY.du0 - 0.65, F + 1.65, -0.11, 0, -1, 0.84, 0.6, UV.rules);
    // la fresque du mur est (côté station-service)
    const mural = catlas(1600, 346, drawMural);
    gPlane(OUT(csgn(mural)), -0.03, F + 2.35, 11.5, -1, 0, 19.0, 4.1, mural);
    // dans les vitrines : « PELUCHES À GAGNER » et « OUVERT »
    const peluches = catlas(700, 130, (c, w, h) => neonSign(c, w, h, 'PELUCHES À GAGNER', '#ff80ab', '#ff2bd6'));
    gPlane(OUT(csgn(peluches)), 3.25, F + 3.1, 0.42, 0, -1, 2.9, 0.54, peluches);
    const open = catlas(360, 140, (c, w, h) => neonSign(c, w, h, 'OUVERT', '#ff1744', '#ff9100'));
    gPlane(OUT(csgn(open)), 12.75, F + 3.05, 0.42, 0, -1, 1.5, 0.58, open);
    for (const u of [3.25, 12.75]) for (const s2 of [-1, 1]) gBox(chromeO, u + s2 * (u < 8 ? 1.2 : 0.6), 0.42, 0, 0.004, 0.004, F + 3.35, H0 - 0.15);
  }
  function drawMural(c, w, h) {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0638'); gr.addColorStop(0.6, '#5b1a7a'); gr.addColorStop(1, '#ff6ec7');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd1f0'; c.beginPath(); c.arc(w * 0.78, h * 0.62, h * 0.3, Math.PI, 0); c.fill();
    c.fillStyle = '#1a0638'; for (let y = h * 0.42; y < h * 0.62; y += 14) c.fillRect(w * 0.78 - h * 0.31, y, h * 0.62, 5);
    let s = 5; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 60; i++) { c.fillStyle = '#fff'; c.fillRect(R() * w, R() * h * 0.4, 2, 2); }
    c.fillStyle = '#0d0420'; let x = 0; while (x < w) { const bw = 40 + R() * 90, bh = h * (0.25 + R() * 0.4); c.fillRect(x, h - bh, bw, bh); for (let wy = h - bh + 10; wy < h - 8; wy += 18) for (let wx = x + 8; wx < x + bw - 10; wx += 16) if (R() < 0.45) { c.fillStyle = R() < 0.5 ? '#ffe600' : '#00e5ff'; c.fillRect(wx, wy, 6, 8); c.fillStyle = '#0d0420'; } x += bw + 4; }
    c.fillStyle = '#0d0420'; c.fillRect(0, h * 0.9, w, h * 0.1);
    c.strokeStyle = '#00e5ff'; c.lineWidth = 4; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(w * 0.5 + (i - 6) * 40, h * 0.9); c.lineTo(w * 0.5 + (i - 6) * 140, h); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 ' + Math.round(h * 0.3) + 'px system-ui, sans-serif';
    c.lineWidth = 14; c.strokeStyle = '#000'; c.strokeText('NÉON ARCADE', w * 0.34, h * 0.42);
    c.fillStyle = '#ff2bd6'; c.fillText('NÉON ARCADE', w * 0.34 + 6, h * 0.42 + 6); c.fillStyle = '#00e5ff'; c.fillText('NÉON ARCADE', w * 0.34, h * 0.42);
    c.font = '800 ' + Math.round(h * 0.085) + 'px system-ui, sans-serif'; c.fillStyle = '#fff'; c.fillText('JEUX VIDÉO · HOCKEY · BASKET · COURSES · PELUCHES · LOTS', w * 0.34, h * 0.66);
    // un ballon, une peluche et une manette peints
    const bx = w * 0.045, by = h * 0.82, br = h * 0.1;
    c.fillStyle = '#ff6d00'; c.beginPath(); c.arc(bx, by, br, 0, 6.29); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 5; c.beginPath(); c.arc(bx, by, br, 0, 6.29); c.moveTo(bx - br, by); c.lineTo(bx + br, by); c.moveTo(bx, by - br); c.lineTo(bx, by + br); c.stroke();
    const ox = w * 0.715;
    c.fillStyle = '#c69c6d'; c.beginPath(); c.arc(ox, h * 0.8, h * 0.1, 0, 6.29); c.fill(); c.beginPath(); c.arc(ox, h * 0.62, h * 0.075, 0, 6.29); c.fill();
    c.beginPath(); c.arc(ox - h * 0.06, h * 0.55, h * 0.03, 0, 6.29); c.fill(); c.beginPath(); c.arc(ox + h * 0.06, h * 0.55, h * 0.03, 0, 6.29); c.fill();
    c.fillStyle = '#000'; c.beginPath(); c.arc(ox - h * 0.025, h * 0.61, 5, 0, 6.29); c.fill(); c.beginPath(); c.arc(ox + h * 0.025, h * 0.61, 5, 0, 6.29); c.fill();
  }

  /* --- dedans : le plafond noir et ses néons, les enseignes, le comptoir des lots, le snack, le photomaton --- */
  function interior(b) {
    const F = b.F, U = b.U, D = b.D, CY = LAY.H0 - 0.12, IU0 = 0.3, IU1 = U - 0.3, IW1 = D - 0.3;
    // le plafond noir (il cache le plafond blanc d'eco), des spots, des lignes de néon
    gPoly(M.ceil, [[IU0, CY, 0.3], [IU1, CY, 0.3], [IU1, CY, IW1], [IU0, CY, IW1]], [[0, 0], [(IU1 - IU0) / 1.2, 0], [(IU1 - IU0) / 1.2, (IW1 - 0.3) / 1.2], [0, (IW1 - 0.3) / 1.2]], [0, -1, 0]);
    for (let u = 2.0; u < U - 1; u += 3.0) for (let w = 2.5; w < D - 1; w += 3.0) disc(M.lamp, u, w, CY - 0.01, 0.09, 8);
    for (const [u, m] of [[4.2, M.neon.c], [11.8, M.neon.m]]) gBox(m, u, D / 2, 0, 0.02, D / 2 - 1.0, CY - 0.05, CY - 0.02);
    for (const w of [6, 12, 18, 24]) gBox(M.neon.y, U / 2, w, 0, U / 2 - 1.0, 0.02, CY - 0.05, CY - 0.02);
    // les bandes de néon sur les murs
    gBox(M.neon.c, IU0 + 0.02, 12.8, 0, 0.015, 7.3, F + 2.78, F + 2.82);
    gBox(M.neon.m, IU1 - 0.02, 12.6, 0, 0.015, 7.0, F + 2.78, F + 2.82);
    gBox(M.neon.y, 11.1, IW1 - 0.02, 0, 4.3, 0.015, F + 3.28, F + 3.32);
    gBox(M.neon.g, IU0 + 0.02, 2.5, 0, 0.015, 2.0, F + 2.78, F + 2.82);
    // les enseignes des coins
    gPlane(csgn(UV.zoneVideo), IU0 + 0.03, F + 3.55, 12.6, 1, 0, 7.4, 1.23, UV.zoneVideo);
    gPlane(csgn(UV.zoneRace), IU1 - 0.03, F + 3.4, 12.25, -1, 0, 3.4, 0.8, UV.zoneRace);
    gPlane(csgn(UV.zoneSport), 3.6, F + 3.7, IW1 - 0.03, 0, -1, 6.4, 1.07, UV.zoneSport);
    gPlane(csgn(UV.prizeSign), 13.0, F + 4.15, 0.33, 0, 1, 4.2, 0.8, UV.prizeSign);
    gPlane(csgn(UV.snackSign), IU1 - 0.03, F + 3.45, 22.3, -1, 0, 2.8, 0.74, UV.snackSign);
    // ---- le comptoir des lots (à droite en entrant) : comptoir vitré, mur de peluches, tableau des prix
    gBox(M.cab, 11.5, 2.85, 0, 0.3, 2.05, F, F + 1.0, { col: true });
    gBox(M.cabSide[1], 11.2, 2.85, 0, 0.01, 2.05, F + 0.05, F + 0.95);
    gBox(M.top, 11.5, 2.85, 0, 0.34, 2.08, F + 1.0, F + 1.04);
    gBox(M.glass, 11.5, 2.85, 0, 0.3, 2.0, F + 1.04, F + 1.36);
    gBox(M.neon.m, 11.17, 2.85, 0, 0.01, 2.05, F + 0.98, F + 1.0);
    for (let i = 0; i < (FEW ? 6 : 10); i++) msphW(M.plush[i % M.plush.length], 11.5 + ((i % 2) - 0.5) * 0.25, F + 1.12, 1.15 + i * 0.37, 0.07);
    gBox(M.cab, 11.5, 4.95, 0, 0.3, 0.06, F, F + 1.0, { col: true });
    // le mur des lots : cinq étagères, des peluches et des boîtes
    gBox(M.wood, IU1 - 0.22, 2.9, 0, 0.22, 2.3, F, F + 0.05);
    const shelves = FEW ? [0.6, 1.3, 2.0] : [0.55, 1.05, 1.55, 2.05, 2.55];
    shelves.forEach((y, j) => {
      gBox(M.wood, IU1 - 0.22, 2.9, 0, 0.22, 2.3, F + y - 0.03, F + y);
      const n = 9;
      for (let i = 0; i < n; i++) {
        const w = 0.85 + i * 4.1 / (n - 1);
        if (j >= shelves.length - 1 && i % 3 === 1) { gBox(M.cabSide[(i + j) % 8], IU1 - 0.24, w, 0, 0.16, 0.18, F + y, F + y + 0.34); continue; }
        plushW(IU1 - 0.24, F + y, w, 0.1 + (j === 0 ? 0.04 : 0), i + j * 3);
      }
    });
    gBox(M.cab, IU1 - 0.02, 2.9, 0, 0.02, 2.4, F, F + 3.0);
    gPlane(csgn(UV.prices), IU1 - 0.05, F + 3.6, 2.9, -1, 0, 1.6, 1.2, UV.prices);
    // ---- les changeurs (mur de gauche, après les pinces) et un distributeur de billets
    for (const w of [3.05, 3.85]) {
      gBox(M.metal, IU0 + 0.25, w, 0, 0.25, 0.34, F, F + 1.78, { col: true });
      gPlane(csgn(UV.changer), IU0 + 0.505, F + 1.05, w, 1, 0, 0.6, 1.15, UV.changer);
      gBox(M.neon.y, IU0 + 0.25, w, 0, 0.26, 0.35, F + 1.78, F + 1.82);
    }
    K.atm(b, IU0 + 0.3, 4.85, 'r', 'Distributeur de billets (Néon Arcade)');
    // ---- le photomaton (mur de gauche, après les bornes)
    gBox(M.cab, IU0 + 0.72, 21.15, 0, 0.72, 0.75, F, F + 2.1, { col: true });
    gBox(M.curtain, IU0 + 1.45, 21.35, 0, 0.02, 0.5, F + 0.25, F + 1.95);
    gBox(M.cabSide[5], IU0 + 1.45, 20.6, 0, 0.02, 0.22, F, F + 2.1);
    gPlane(csgn(UV.photo), IU0 + 1.47, F + 2.35, 21.15, 1, 0, 1.3, 0.52, UV.photo);
    // ---- le snack (mur de droite, au milieu) : comptoir, machine à pop-corn, fontaine, frigo, menu
    gBox(M.cab, 14.2, 22.3, 0, 0.3, 2.1, F, F + 1.0, { col: true });
    gBox(M.cabSide[3], 13.89, 22.3, 0, 0.01, 2.1, F + 0.05, F + 0.95);
    gBox(M.top, 14.2, 22.3, 0, 0.34, 2.14, F + 1.0, F + 1.04);
    gBox(M.red, 14.2, 20.9, 0, 0.22, 0.22, F + 1.04, F + 1.2);
    gBox(M.glass, 14.2, 20.9, 0, 0.2, 0.2, F + 1.2, F + 1.62);
    gBox(M.popcorn, 14.2, 20.9, 0, 0.18, 0.18, F + 1.2, F + 1.36);
    gBox(M.red, 14.2, 20.9, 0, 0.22, 0.22, F + 1.62, F + 1.7);
    gBox(M.metal, 14.25, 23.7, 0, 0.18, 0.28, F + 1.04, F + 1.55);
    for (let i = 0; i < 3; i++) gCyl(M.btn[i], 14.05, 23.52 + i * 0.18, F + 1.3, F + 1.42, 0.05, 0.05, 8);
    gBox(M.white, IU1 - 0.3, 23.4, 0, 0.3, 0.45, F, F + 1.95, { col: true });
    gPlane(M.neon.w, IU1 - 0.605, F + 1.05, 23.4, -1, 0, 0.78, 1.6);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) gCyl(M.btn[(i + r) % 4], IU1 - 0.64, 23.1 + i * 0.12, F + 0.35 + r * 0.42, F + 0.6 + r * 0.42, 0.03, 0.03, 6);
    gPlane(csgn(UV.menu), IU1 - 0.03, F + 2.2, 21.3, -1, 0, 1.3, 0.9, UV.menu);
    // ---- deux mange-debout au milieu, avec leurs tabourets
    for (const [u, w] of [[6.6, 20.6], [9.4, 22.4]]) {
      gCyl(M.metal, u, w, F, F + 0.03, 0.3, 0.3, 14); gCyl(M.chrome, u, w, F + 0.03, F + 1.05, 0.035, 0.035, 8, { top: false }); gCyl(M.top, u, w, F + 1.05, F + 1.09, 0.38, 0.38, 18);
      gCyl(M.neon.c, u, w, F + 1.04, F + 1.05, 0.385, 0.385, 18, { top: false });
      for (const a of [0.5, 2.6, 4.3]) { const su = u + Math.sin(a) * 0.62, sw = w + Math.cos(a) * 0.62; gCyl(M.chrome, su, sw, F, F + 0.74, 0.025, 0.025, 6, { top: false }); gCyl(M.red, su, sw, F + 0.74, F + 0.8, 0.18, 0.18, 12); }
      K.lcol(b, u - 0.4, F, w - 0.4, u + 0.4, F + 1.1, w + 0.4);
    }
    // ---- au fond à droite : les toilettes et la sortie de secours
    for (const [u, uv] of [[10.0, UV.wc], [13.8, UV.exit]]) {
      gBox(M.metal, u, IW1 - 0.03, 0, 0.55, 0.03, F, F + 2.2);
      gBox(M.chrome, u, IW1 - 0.06, 0, 0.6, 0.02, F + 2.2, F + 2.26);
      gPlane(csgn(uv), u, F + 2.55, IW1 - 0.05, 0, -1, uv === UV.exit ? 0.9 : 0.75, uv === UV.exit ? 0.34 : 0.28, uv);
      gBox(M.chrome, u + 0.4, IW1 - 0.1, 0, 0.05, 0.03, F + 1.0, F + 1.06);
    }
    gBox(M.neon.g, 13.8, IW1 - 0.08, 0, 0.5, 0.01, F + 2.85, F + 2.88);
  }
  // une sphère ou une peluche posée en coordonnées de la salle (pas d'une machine)
  function msphW(mat, u, y, w, r) { gSph(mat, u, y, w, r, 8); }
  const ROOM = { u: 0, w: 0, a: A_MU };
  function plushW(u, y, w, s, k) { ROOM.u = u; ROOM.w = w; ROOM.a = A_MU; plush(ROOM, 0, y, 0, s, k); }

  /* ------------------------------------------------ les gens de la salle ---------------------------------- */
  const FEW = PHONE || LOWQ;
  const GUESTS = [KIT('adam'), PAL('pnj_blond'), PAL('pnj_pull'), KIT('james'), KIT('pnj_femme'), KIT('lucia'), KIT('pnj_agent')];
  const POP = { main: null };
  function people(b) {
    const L0 = window.__fwLife; if (!L0 || !L0.addPops) return;
    const F = b.F, list = []; let gi = 0;
    const guest = () => GUESTS[(gi++ * 3 + 1) % GUESTS.length];
    const at = (url, u, w, lu, lw, o) => { const p = Lw(u, w), q = Lw(lu, lw); list.push(Object.assign({ url, x: p[0], z: p[1], y: F, h: 1.66 + Math.random() * 0.16, look: [q[0], q[1]], near: 45 }, o || {})); };
    at(KIT('pnj_femme'), 13.0, 2.85, 10.0, 2.85, { h: 1.7, tag: 'lots' });
    at(PAL('pnj_pull'), 14.9, 21.6, 12.0, 21.6, { h: 1.78, tag: 'snack' });
    for (const m of MACH) {
      if (!m.npc) continue;
      const tag = 'joueur-' + m.type + '-' + m.i;
      if (m.type === 'hockey') { const a = MF(m, 0, 1.45), c = MF(m, 0, 0), z = MF(m, 0, -1.5); at(guest(), a[0], a[1], c[0], c[1], { tag }); at(guest(), z[0], z[1], c[0], c[1], { tag: tag + 'b' }); continue; }
      if (m.type === 'sitdown') { const s = MF(m, 0, 0.5), c = MF(m, 0, -1); at(guest(), s[0], s[1], c[0], c[1], { sit: true, tag }); continue; }
      const dz = { upright: 0.82, claw: 0.95, basket: 1.72, skee: 2.15 }[m.type] || 0.9;
      const s = MF(m, 0, dz), c = MF(m, 0, 0); at(guest(), s[0], s[1], c[0], c[1], { tag });
    }
    if (!FEW) {
      const dl = MACH.find(m => m.type === 'deluxe');
      if (dl) { const c = MF(dl, 0, -0.6); for (const x of [-0.55, 0.65]) { const s = MF(dl, x, 2.05); at(guest(), s[0], s[1], c[0], c[1], { tag: 'spectateur' }); } }
      at(guest(), 6.16, 21.08, 6.6, 20.6, { tag: 'mange-debout' }); at(guest(), 10.05, 22.41, 9.4, 22.4, { tag: 'mange-debout' });
    }
    const c = Lw(b.U / 2, b.D / 2);
    POP.main = { id: 'arcade', c, act: 70, r: 18, standers: list };
    L0.addPops([POP.main]);
  }
  function peopleVis(on) {
    const P = POP.main; if (!P || !P.people) return;
    for (const p of P.people) { const want = !on; if (!!p.benched !== want) { p.benched = want; if (want && p.holder) p.holder.setEnabled(false); } }
  }

  /* ------------------------------------------------ les endroits (F) ---------------------------------------- */
  const SPOTZ = { upright: [0.95, 0.5], sitdown: [1.25, 0.6], deluxe: [2.0, 1.0], hockey: [1.5, 0.75], claw: [1.0, 0.5], basket: [1.8, 0.55], skee: [2.25, 0.5], boxer: [0.95, 0.55], mole: [1.05, 0.55] };
  function spots(b) {
    for (const m of MACH) {
      if (m.npc || !m.g) continue;
      const z = SPOTZ[m.type], p = MF(m, 0, z[0]), g = m.g;
      const label = g.url ? '🕹️ Borne « ' + g.name + ' » : jouer (1 jeton)' : g.emoji + ' ' + g.name + ' (' + g.kind.toLowerCase() + ') : jouer (' + g.cost + ' jeton' + (g.cost > 1 ? 's' : '') + ')';
      m.spot = K.spot(b, 'ar-m' + m.i, p[0], p[1], label, () => use(m), z[1]);
    }
    K.spot(b, 'ar-change', 1.3, 3.45, '🪙 Changeur : acheter des jetons', () => changer(), 0.8);
    K.spot(b, 'ar-lots', 10.6, 2.85, '🎁 Comptoir des lots : échanger tes tickets', () => prizes(), 1.1);
    K.spot(b, 'ar-snack', 13.3, 22.3, '🍿 Snack : boissons, pop-corn, hot-dogs', () => snacks(), 1.0);
    K.spot(b, 'ar-photo', 2.25, 21.15, '📸 Photomaton : 4 photos pour 5 $', () => photo(), 0.7);
  }

  /* ------------------------------------------------ jouer, changer, échanger, manger ------------------------ */
  function busy() {
    const g = window.__game && __game.player;
    if (g && g.driving) { K.toast('Descends du véhicule pour jouer'); return true; }
    return false;
  }
  function use(m) {
    if (busy()) return;
    const g = m.g; if (!g) return;
    if (g.url) return playWorld(g);
    if (!AG()) { K.toast('La borne redémarre… reviens dans un instant'); return; }
    open(g.id, m);
  }
  // un jeu du monde : la borne ouvre le jeu d'origine en plein écran (Échap ou ✕ pour revenir)
  function playWorld(g) {
    const kit = window.__kit;
    if (!kit || !kit.open) { K.toast('Cette borne est en panne pour l’instant'); return; }
    if (SV.tokens < 1) { K.toast('🪙 Il te faut 1 jeton : le changeur est à l’entrée, à gauche'); K.sound('no'); changer(); return; }
    SV.tokens -= 1; SV.plays[g.id] = (SV.plays[g.id] || 0) + 1; save(); snd('coin', 0.6);
    K.toast('🕹️ ' + g.name + ' : bonne partie ! (il te reste ' + SV.tokens + ' jeton' + (SV.tokens > 1 ? 's' : '') + ')');
    setTimeout(() => { try { kit.open(g.url); } catch (e) { console.warn('fusion arcade : borne', e); } }, 180);
  }
  function buyTokens(n, price) {
    if (!K.pay(price, 'des jetons')) return false;
    SV.tokens += n; save(); snd('coin', 0.7);
    K.toast('🪙 +' + n + ' jetons · tu en as ' + SV.tokens);
    if (UI.on) infoTxt();
    return true;
  }
  const PACKS = [[10, 10, '1 $ le jeton'], [22, 20, '2 jetons offerts'], [50, 40, '10 jetons offerts'], [120, 90, '30 jetons offerts']];
  function changer() {
    K.panel.open({
      title: '🪙 Changeur de jetons', sub: 'Tu as ' + SV.tokens + ' jeton' + (SV.tokens > 1 ? 's' : '') + ' · ' + SV.tickets + ' ticket' + (SV.tickets > 1 ? 's' : ''), color: '#ffab00',
      note: 'Un jeton = une partie (la pince : deux). Les machines donnent des tickets, à échanger contre des cadeaux au comptoir des lots.',
      items: PACKS.map(([n, p, d]) => ({ name: n + ' jetons', desc: d, price: p, act: () => { buyTokens(n, p); return 'close'; } })),
    });
  }
  function prizesNote() {
    const own = Object.entries(SV.prizes).filter(([, n]) => n > 0).map(([k2, n]) => n + ' × ' + k2);
    return '🎟️ Tu as ' + SV.tickets + ' ticket' + (SV.tickets > 1 ? 's' : '') + '. ' + (own.length ? 'Tes lots : ' + own.join(', ') + '.' : 'Pas encore de lot : joue aux machines pour gagner des tickets !');
  }
  function prizes() {
    K.panel.open({
      title: '🎁 Comptoir des lots', sub: 'Néon Arcade · des tickets contre des cadeaux', color: '#d500f9', note: prizesNote(),
      items: PRIZES.map(p => ({ name: p.name, desc: p.desc, priceText: p.t + ' 🎟️', off: SV.tickets < p.t ? 'Il te manque ' + (p.t - SV.tickets) + ' tickets pour « ' + p.name + ' »' : false,
        act: () => {
          SV.tickets -= p.t; SV.prizes[p.name] = (SV.prizes[p.name] || 0) + 1; save(); snd('win');
          if (p.food) K.feed(p.food, 0);
          K.toast('🎁 ' + p.name + ' : il est à toi ! (il te reste ' + SV.tickets + ' tickets)');
          return 'close';
        } })),
    });
  }
  function snacks() {
    K.panel.open({
      title: '🍿 Snack de l’arcade', sub: 'Boissons, pop-corn, hot-dogs', color: '#2e7d32',
      items: SNACKS.map(s => ({ name: s.name, desc: (s.food ? '+' + s.food + ' faim' : '') + (s.energy ? ' · +' + s.energy + ' forme' : ''), price: s.price,
        act: () => { if (!K.pay(s.price, s.name)) return 'close'; K.feed(s.food || 0, s.energy || 0); K.toast('🍿 ' + s.name + ' : miam !'); return 'close'; } })),
    });
  }
  function photo() {
    if (busy()) return;
    if (!K.pay(5, 'le photomaton')) return;
    snd('ding');
    let n = 0;
    const flash = () => {
      const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:80;pointer-events:none;opacity:.9;transition:opacity .35s';
      document.body.appendChild(f); requestAnimationFrame(() => { f.style.opacity = '0'; }); setTimeout(() => f.remove(), 420); snd('pop');
      if (++n < 4) setTimeout(flash, 900);
      else { SV.prizes['Bande de 4 photos'] = (SV.prizes['Bande de 4 photos'] || 0) + 1; save(); K.toast('📸 Tes 4 photos sortent de la fente (rangées avec tes lots)'); }
    };
    K.toast('📸 Regarde l’objectif… 3, 2, 1');
    setTimeout(flash, 1200);
  }

  /* ------------------------------------------------ à chaque image -------------------------------------------- */
  let bulbT = 0;
  function update(pos, hud, dt) {
    if (!built || !pos) return;
    dt = dt > 0 && dt < 0.25 ? dt : 0.016;
    const q = toLocal(pos.x, pos.z), din = inside(pos.x, pos.z, 0.3);
    const ctr = Lw(PB.U / 2, PB.D / 2);
    const isNear = din || Math.hypot(pos.x - ctr[0], pos.z - ctr[1]) < 30;
    if (isNear !== near) { near = isNear; for (const m of G.meshes) m.setEnabled(isNear); peopleVis(isNear); }
    // (les joueurs de la salle arrivent après coup, au chargement : on les cache aussi tant qu'on est loin)
    const np = POP.main && POP.main.people ? POP.main.people.length : -1;
    if (np !== nPeople) { nPeople = np; peopleVis(near); }
    // les ampoules de la marquise courent (de près)
    if (BULBS && Math.hypot(pos.x - ctr[0], pos.z - ctr[1]) < 90 && (bulbT += dt) > 0.18) { bulbT = 0; BULBS.uOffset = (BULBS.uOffset + 0.125) % 1; }
    // les écrans des bornes bougent quand on est dedans ou devant la porte
    if (near && (din || q[1] > -6)) { SCR.acc += dt; SCR.T += dt; if (SCR.acc > (PHONE ? 0.5 : 0.3)) { SCR.acc = 0; scrDraw(); } }
    // parti loin (voyage, téléportation) avec la borne ouverte : on la ferme
    if (UI.on && !isNear) close('loin');
  }

  /* ------------------------------------------------ ce qu'on montre au reste du jeu ---------------------------- */
  window.__fwArcade = {
    build(b, k) {
      try { build(b, k); built = true; for (const m of G.meshes) m.setEnabled(false); near = false; peopleVis(false); }
      catch (e) { console.warn('fusion arcade : construction', e); }
    },
    update(pos, hud, dt) { try { update(pos, hud, dt); } catch (e) { if (fails++ < 5) console.warn('fusion arcade', e); } },
    get on() { return UI.on; },
    close: why => close(why || 'api'),
    get tokens() { return SV.tokens; }, get tickets() { return SV.tickets; },
    // pour les essais (tools/probe_v29.js)
    test: {
      give(n, t) { SV.tokens += n || 0; SV.tickets += t || 0; save(); if (UI.on) infoTxt(); return { tokens: SV.tokens, tickets: SV.tickets }; },
      reset() { SV.tokens = 0; SV.tickets = 0; SV.prizes = {}; SV.best = {}; SV.plays = {}; save(); },
      machines: () => MACH.map(m => ({ i: m.i, type: m.type, game: m.game, npc: !!m.npc, spot: m.spot ? m.spot.key : null, at: MF(m, 0, 0).map(v => +v.toFixed(2)) })),
      spot: i => { const m = MACH[i]; return m && m.spot ? { key: m.spot.key, x: m.spot.x, z: m.spot.z } : null; },
      use: i => use(MACH[i]),
      open: (id, i) => open(id, i == null ? null : MACH[i]),
      start: () => start(),
      state: () => ({ on: UI.on, state: UI.state, game: UI.game ? UI.game.id : null, result: UI.result, tokens: SV.tokens, tickets: SV.tickets, prizes: Object.assign({}, SV.prizes), near, meshes: G.meshes.length, out: G.out.length, scr: SCR.slots.length, att: UI.att && !UI.att.hidden ? UI.att.textContent.slice(0, 160) : null }),
      speed: v => { UI.speed = v || 1; return UI.speed; },
      people: () => (POP.main && POP.main.people ? POP.main.people.map(p => ({ tag: p.tag, benched: !!p.benched, on: !!(p.holder && p.holder.isEnabled()) })) : null),
      over: (s, t, lot) => { if (UI.state === 'play' && UI.game) gameOver(UI.game, s, t, lot, 'essai'); },
      key: (code, down) => { if (down === false) UI.keys.delete(code); else { if (!UI.keys.has(code)) UI.hits.add(code); UI.keys.add(code); } },
    },
  };
})();
