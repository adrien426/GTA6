'use strict';
// Manette tactile, clavier et vraie manette : tout aboutit au même état PAD.
const PAD = { x: 0, y: 0, lx: 0, ly: 0, cross: 0, circle: 0, square: 0, tri: 0, l1: 0, r1: 0, l2: 0, r2: 0, r3: 0, l3: 0, opt: 0, share: 0, up: 0, down: 0, left: 0, right: 0 };
const PADSRC = { touch: { ...PAD }, keys: { ...PAD }, gp: { ...PAD } };
// boutons réassignables : action → [nom, bouton d'origine, petit texte sur le bouton tactile]
const ACTIONS = { jump: ['Saut', 'cross', 'saut'], boost: ['Boost', 'circle', 'boost'], slide: ['Glisse', 'square', 'glisse'], cam: ['Caméra ballon', 'tri', 'caméra'], rollL: ['Tonneau à gauche', 'l1', 'tonneau'], rollR: ['Tonneau à droite', 'r1', 'tonneau'], gas: ['Accélérer', 'r2', 'gaz'], brake: ['Freiner et reculer', 'l2', 'frein'], rear: ['Regarder derrière', 'r3', 'arrière'], item: ['Pouvoir', 'l3', 'pouvoir'] };
const BUTTONS = { cross: '✕ Croix', circle: '○ Rond', square: '□ Carré', tri: '△ Triangle', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', r3: 'R3 (stick droit)', l3: 'L3 (stick gauche)' };
const DEFBIND = Object.fromEntries(Object.entries(ACTIONS).map(([a, v]) => [a, v[1]]));
// chaque bouton a une action et une seule ; sinon on reprend la disposition d'origine
function cleanBind(b) {
  const out = {}, used = new Set();
  for (const a in ACTIONS) { const k = b?.[a]; if (Object.hasOwn(BUTTONS, k) && !used.has(k)) { out[a] = k; used.add(k); } }
  // une action ajoutée depuis (le pouvoir) prend son bouton d'origine, ou le premier libre : les réglages du joueur restent
  for (const a in ACTIONS) if (!out[a] && b?.[a] === undefined) { const k = used.has(DEFBIND[a]) ? Object.keys(BUTTONS).find(q => !used.has(q)) : DEFBIND[a]; if (k) { out[a] = k; used.add(k); } }
  return used.size === Object.keys(ACTIONS).length ? out : { ...DEFBIND };
}
// à la manette et au tactile, chaque action lit le bouton choisi ; le clavier garde ses touches, le tutoriel aussi
function remap(src) {
  const b = window.SET?.bind; if (!b || (typeof G !== 'undefined' && G.tuto)) return src;
  const out = { ...src }; for (const a in ACTIONS) out[ACTIONS[a][1]] = src[b[a]]; return out;
}
let device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
const setDevice = d => { if (d !== device) { device = d; document.body.dataset.device = d; } };
document.body.dataset.device = device;

{
  const $i = id => document.getElementById(id);
  const pad = $i('pad'), base = $i('stick'), knob = $i('knob'), rbase = $i('rstick'), rknob = $i('rknob'), dpad = $i('dpad');
  const btns = [...pad.querySelectorAll('[data-b]')], T = PADSRC.touch, ptr = new Map(); let boxes = [], cross = null;
  const mid = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hw: r.width / 2, hh: r.height / 2 }; };
  const measure = () => {
    boxes = btns.filter(e => e.getClientRects().length).map(e => ({ e, k: e.dataset.b, ...mid(e), round: e.classList.contains('face'), dp: e.classList.contains('dp'), slim: e.classList.contains('sh'), tight: e.classList.contains('pw') }));
    cross = dpad.getClientRects().length ? mid(dpad) : null;
  };
  // croix directionnelle : une seule direction à la fois, celle de la branche sous le doigt
  const way = (x, y) => {
    if (!cross) return '';
    const dx = x - cross.x, dy = y - cross.y, far = Math.max(Math.abs(dx), Math.abs(dy)), off = Math.min(Math.abs(dx), Math.abs(dy)), arm = cross.hw / 3;
    if (far > cross.hw + 10 || far < arm * 0.5 || off > arm + 6) return '';
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  };
  const inside = (b, x, y) => b.dp ? way(x, y) === b.k
    : b.round ? Math.hypot(x - b.x, y - b.y) < b.hw * (b.tight ? 1.12 : 1.46) // les zones se chevauchent : un pouce entre rond et croix presse les deux ; celle du pouvoir reste serrée
      : Math.abs(x - b.x) < b.hw + 8 && Math.abs(y - b.y) < b.hh + (b.slim ? 2 : 8);
  const update = () => {
    const now = {}; // L1 et R1 peuvent exister en double (en haut et près du pouce) : l'un ou l'autre suffit
    for (const b of boxes) { let on = false; for (const p of ptr.values()) if (!p.stick && !p.look && inside(b, p.x, p.y)) on = true; b.e.classList.toggle('on', on); now[b.k] = now[b.k] || on; }
    for (const k in now) if (T[k] !== +now[k]) { T[k] = +now[k]; if (now[k] && window.SET?.vib && navigator.vibrate) navigator.vibrate(8); }
  };
  // pousse le champignon d'un stick et rend la direction, entre -1 et 1
  const push = (p, el, R, travel) => { let dx = p.x - p.ox, dy = p.y - p.oy; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; } el.style.transform = `translate(${dx * travel / R}px,${dy * travel / R}px)`; return [dx / R, -dy / R]; };
  const stick = p => {
    const R = base.offsetWidth * 0.42, dx = p.x - p.ox, dy = p.y - p.oy, m = Math.hypot(dx, dy);
    if (m > R) { p.ox += dx * (1 - R / m); p.oy += dy * (1 - R / m); } // le centre suit le pouce qui déborde
    [T.x, T.y] = push(p, knob, R, R);
  };
  const look = p => { [T.lx, T.ly] = push(p, rknob, p.R, rbase.offsetWidth * 0.3); };
  // stick droit posé sans bouger : R3, le regard arrière
  const unhold = p => { clearTimeout(p.timer); if (T.r3) { T.r3 = 0; rknob.classList.remove('on'); } };
  pad.addEventListener('pointerdown', e => {
    e.preventDefault(); if (e.pointerType === 'touch') setDevice('touch'); measure();
    const p = { x: e.clientX, y: e.clientY }; pad.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, p);
    if (!boxes.some(b => inside(b, p.x, p.y))) {
      const r = pad.getBoundingClientRect(), busy = k => [...ptr.values()].some(q => q !== p && q[k]);
      const on = (el, k) => { const c = mid(el); return el.getClientRects().length && Math.hypot(p.x - c.x, p.y - c.y) < c.hw * k; };
      if (on(rbase, 1.3) && !busy('look')) {
        p.look = true; p.ox = p.x; p.oy = p.y; p.R = rbase.offsetWidth * 0.42;
        p.timer = setTimeout(() => { if (ptr.get(e.pointerId) === p) { T.r3 = 1; rknob.classList.add('on'); } }, 230);
      } else if ((on(base, 1.5) || p.x < r.left + r.width * 0.45) && !busy('stick')) {
        const c = mid(base), near = on(base, 1.5); p.stick = true; p.ox = near ? c.x : p.x; p.oy = near ? c.y : p.y; stick(p);
      } else if (!busy('look')) { p.look = true; p.ox = p.x; p.oy = p.y; p.R = 110; } // glisser ailleurs : regarder autour
    }
    update();
  });
  pad.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (p.stick) stick(p); else if (p.look) { if (Math.hypot(p.x - p.ox, p.y - p.oy) > 9) unhold(p); if (!T.r3) look(p); } else update();
  });
  const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.stick) { T.x = T.y = 0; knob.style.transform = ''; } if (p.look) { unhold(p); T.lx = T.ly = 0; rknob.style.transform = ''; } update(); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (e.cancelable && e.target.closest('#pad,canvas')) e.preventDefault(); }, { passive: false });
  // un menu s'ouvre : plus aucun doigt ne compte
  window.padReset = () => { for (const p of ptr.values()) unhold(p); ptr.clear(); for (const k in T) T[k] = 0; knob.style.transform = rknob.style.transform = ''; btns.forEach(e => e.classList.remove('on')); };
}

// souris : glisser sur l'image pour regarder autour, ou tourner la voiture dans les menus
{
  const c = document.getElementById('view'); let m = null;
  c.addEventListener('pointerdown', e => { if (e.target.id === 'c') m = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY }; });
  addEventListener('pointermove', e => { if (!m) return; window.onDrag?.(e.clientX - m.px, e.clientY - m.py); m.px = e.clientX; m.py = e.clientY; if (e.pointerType === 'mouse') { PADSRC.keys.lx = clamp((e.clientX - m.x) / 200, -1, 1); PADSRC.keys.ly = clamp((m.y - e.clientY) / 200, -1, 1); } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { m = null; PADSRC.keys.lx = PADSRC.keys.ly = 0; });
}

const KEYMAP = { Space: 'cross', ShiftLeft: 'circle', ShiftRight: 'circle', ControlLeft: 'square', KeyC: 'tri', KeyQ: 'l1', KeyE: 'r1', KeyV: 'r3', KeyF: 'l3', Tab: 'share', Digit1: 'up', Digit2: 'left', Digit3: 'right', Digit4: 'down' };
const held = new Set();
const keyState = () => {
  const K = PADSRC.keys, h = c => held.has(c); for (const k in K) if (k !== 'lx' && k !== 'ly') K[k] = 0;
  for (const c in KEYMAP) if (h(c)) K[KEYMAP[c]] = 1;
  K.r2 = +(h('KeyW') || h('ArrowUp')); K.l2 = +(h('KeyS') || h('ArrowDown'));
  K.x = (h('KeyD') || h('ArrowRight')) - (h('KeyA') || h('ArrowLeft')); K.y = K.r2 - K.l2;
};
addEventListener('keydown', e => {
  // Échap dans un menu vaut « Retour » (en pause, on reprend)
  if (e.code === 'Escape' && document.body.dataset.ui) { if (!e.repeat) { const b = document.querySelector('.screen:not([hidden]) [data-back]'); if (b) b.click(); else window.onOptions?.(); } return; }
  if (e.target.matches?.('input,select') || document.body.dataset.ui) return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) window.onOptions?.(); return; }
  setDevice('keys'); held.add(e.code); keyState();
});
addEventListener('keyup', e => { held.delete(e.code); keyState(); });
addEventListener('blur', () => { held.clear(); keyState(); });

const gpPrev = {};
// l'état d'une vraie manette, écrit dans P (tout à zéro sans manette)
const gpRead = (g, P) => {
  for (const k in P) P[k] = 0; if (!g) return P;
  const b = n => g.buttons[n]?.value || +(g.buttons[n]?.pressed || 0), dz = v => Math.abs(v) < 0.14 ? 0 : v;
  P.x = dz(g.axes[0] || 0); P.y = -dz(g.axes[1] || 0);
  P.lx = dz(g.axes[2] || 0); P.ly = -dz(g.axes[3] || 0);
  ['cross', 'circle', 'square', 'tri', 'l1', 'r1', 'l2', 'r2', 'share', 'opt'].forEach((k, n) => P[k] = b(n)); P.r3 = b(11); P.l3 = b(10); ['up', 'down', 'left', 'right'].forEach((k, n) => P[k] = b(12 + n));
  return P;
};
const gamepads = () => { try { return [...navigator.getGamepads()].filter(p => p && p.connected); } catch { return []; /* manette non autorisée ici */ } };
// ---------- menus à la manette, comme sur console ----------
// La croix (ou le stick) suit la disposition à l'écran ; gauche et droite règlent un curseur ou une liste ; maintenir
// répète ; L1 et R1 changent d'onglet.
const menuItems = () => [...document.querySelectorAll('.screen:not([hidden]) :is(button,input,select,summary)')].filter(e => e.offsetParent && !e.disabled);
// le choix à présenter d'abord : le gros bouton, sinon le premier qui n'est pas « Retour » (la pastille cochée d'un groupe)
const menuMain = L => L.find(e => e.classList.contains('go')) || L.find(e => !e.hasAttribute('data-back') && (e.type !== 'radio' || e.checked)) || L[0];
function menuBox(e) {
  // une pastille se voit par son étiquette ; la barre collée en bas vient après tout le contenu qu'elle recouvre
  const r = (e.type === 'radio' || e.type === 'checkbox' ? e.closest('label') || e : e).getBoundingClientRect(), p = e.closest('.foot')?.closest('.panel');
  const y = p ? p.scrollHeight - p.clientHeight - p.scrollTop : 0;
  return { left: r.left, right: r.right, top: r.top + y, bottom: r.bottom + y, x: (r.left + r.right) / 2 };
}
function menuNext(L, el, dx, dy) {
  const a = menuBox(el), others = L.filter(e => e !== el).map(e => [e, menuBox(e)]);
  let best;
  if (dx) best = others.filter(([, b]) => b.top < a.bottom - 2 && b.bottom > a.top + 2 && (b.x - a.x) * dx > 2).sort((p, q) => (p[1].x - q[1].x) * dx)[0];
  else {
    // la ligne la plus proche dans ce sens, puis sur elle le choix le mieux aligné
    const gap = b => dy > 0 ? b.top - a.bottom : a.top - b.bottom, ahead = others.filter(([, b]) => gap(b) > -4), near = Math.min(...ahead.map(([, b]) => gap(b)));
    best = ahead.filter(([, b]) => gap(b) < near + 12).sort((p, q) => Math.abs(p[1].x - a.x) - Math.abs(q[1].x - a.x))[0];
  }
  // rien de ce côté : le suivant dans l'ordre, pour pouvoir tout atteindre
  return best ? best[0] : L[(L.indexOf(el) + (dx || dy) + L.length) % L.length];
}
function menuAdjust(el, d) {
  if (el.tagName === 'SELECT') { const i = el.selectedIndex + d; if (i < 0 || i >= el.options.length) return; el.selectedIndex = i; }
  else { const v = el.value, n = Math.max(1, Math.round((el.max - el.min) / (el.step || 1) / 50)); d > 0 ? el.stepUp(n) : el.stepDown(n); if (el.value === v) return; }
  for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true }));
}
function menuPad(M, hit) {
  const dir = M.up ? [0, -1] : M.down ? [0, 1] : M.left ? [-1, 0] : M.right ? [1, 0]
    : Math.abs(M.x) > 0.5 && Math.abs(M.x) > Math.abs(M.y) ? [Math.sign(M.x), 0] : Math.abs(M.y) > 0.5 ? [0, -Math.sign(M.y)] : null;
  const key = dir ? String(dir) : '', now = performance.now(), L = menuItems(), el = document.activeElement;
  if (key !== gpPrev.dir || key && now > gpPrev.rep) {
    gpPrev.rep = now + (key !== gpPrev.dir ? 400 : 110); gpPrev.dir = key;
    if (dir && L.length) {
      if (!L.includes(el)) menuMain(L).focus();
      else if (dir[0] && (el.type === 'range' || el.tagName === 'SELECT')) menuAdjust(el, dir[0]);
      else menuNext(L, el, ...dir).focus();
    }
  }
  if (hit('cross')) { if (L.includes(el)) el.click(); else menuMain(L)?.focus(); }
  if (hit('circle')) document.querySelector('.screen:not([hidden]) [data-back]')?.click();
  const tab = hit('r1') - hit('l1'), T = tab ? L.filter(e => e.name === 'gtab') : [];
  if (T.length) { const r = T[(T.findIndex(e => e.checked) + tab + T.length) % T.length]; r.click(); r.focus(); }
}
function pollPads() {
  const all = gamepads(), M = { ...PAD }, ui = !!document.body.dataset.ui;
  // les menus et Options obéissent à toutes les manettes ; la voiture, à celle de son joueur
  for (const k in M) M[k] = 0;
  for (const g of all) {
    const one = gpRead(g, { ...PAD }); for (const k in M) if (Math.abs(one[k]) > Math.abs(M[k])) M[k] = one[k];
    if (ui && (one.cross || one.circle || one.opt)) DUO.menuPad = g.index; // celle qui lance le match sera au joueur 1
  }
  const hit = k => M[k] > 0.5 && !(gpPrev[k] > 0.5);
  if (hit('opt')) window.onOptions?.();
  const P = gpRead(duoPad1(all), PADSRC.gp);
  if (Object.values(ui ? M : P).some(v => Math.abs(v) > 0.3)) setDevice('gp');
  if (ui && gpPrev.ui) menuPad(M, hit);
  gpPrev.ui = ui; Object.assign(gpPrev, M);
  duoPoll(all);
  const S = [remap(PADSRC.touch), PADSRC.keys, remap(PADSRC.gp)];
  for (const k in PAD) { let v = 0; for (const s of S) if (Math.abs(s[k]) > Math.abs(v)) v = s[k]; PAD[k] = ui ? 0 : v; }
}

// vibrations : le moteur du téléphone au tactile, ceux de la manette branchée sinon ; à deux, la manette du joueur concerné
function rumble(ms, strong = 0.6, car) {
  if (!window.SET?.vib) return;
  try {
    const buzz = g => g?.vibrationActuator?.playEffect('dual-rumble', { duration: Math.max(90, ms), strongMagnitude: strong, weakMagnitude: strong * 0.7 })?.catch(() => {});
    if (DUO.on) { for (const k of [0, 1]) if (car?.duoK == null || car.duoK === k) buzz(gamepads().find(g => g.index === DUO.pads[k])); }
    else if (device === 'touch') navigator.vibrate?.(ms);
    else if (device === 'gp') buzz(gamepads()[0]);
  } catch { /* vibrations refusées ici */ }
}

// Sons synthétisés
// caractère de chaque moteur : hauteur, harmoniques, filtre et battement des cylindres
const ENGINES = {
  cetoine: { k: 1, o2: 0.502, o3: 1.497, lp: 0, beat: 0.251, thump: 1, wave: 'sawtooth' },
  carabe: { k: 0.9, o2: 0.501, o3: 1.253, lp: 170, beat: 0.334, thump: 0.8, wave: 'sawtooth' },
  frelon: { k: 1.2, o2: 0.5, o3: 2.004, lp: 260, beat: 0.25, thump: 0.6, wave: 'sawtooth' },
  mante: { k: 1.03, o2: 0.5015, o3: 1.335, lp: -40, beat: 0.25, thump: 0.9, wave: 'sawtooth' },
  lucane: { k: 0.7, o2: 0.497, o3: 1.49, lp: -60, beat: 0.5, thump: 1.7, wave: 'square' },
  dytique: { k: 1.1, o2: 0.503, o3: 1.502, lp: 90, beat: 0.167, thump: 1.3, wave: 'sawtooth' },
  capricorne: { k: 0.95, o2: 0.4985, o3: 1.752, lp: 30, beat: 0.2, thump: 1.2, wave: 'sawtooth' },
  cicindele: { k: 1.12, o2: 0.5018, o3: 1.498, lp: 120, beat: 0.251, thump: 0.8, wave: 'sawtooth' },
  taon: { k: 0.92, o2: 0.493, o3: 1.25, lp: 180, beat: 0.33, thump: 1.5, wave: 'square' },
  bupreste: { k: 0.74, o2: 0.4975, o3: 1.502, lp: -80, beat: 0.5, thump: 2, wave: 'sawtooth' },
  gendarme: { k: 0.98, o2: 0.501, o3: 1.497, lp: 60, beat: 0.251, thump: 1.1, wave: 'sawtooth' },
  machaon: { k: 0.78, o2: 0.4985, o3: 1.498, lp: -30, beat: 0.5, thump: 1.8, wave: 'sawtooth' },
  sphinx: { k: 1.06, o2: 0.5008, o3: 2.0, lp: 60, beat: 0.167, thump: 1, wave: 'sawtooth' },
  monarque: { k: 0.72, o2: 0.499, o3: 1.333, lp: -110, beat: 0.251, thump: 1.4, wave: 'square' },
  aeschne: { k: 1.45, o2: 0.5, o3: 2.0, lp: 420, beat: 0.125, thump: 0.5, wave: 'sawtooth' },
  agrion: { k: 0.82, o2: 0.494, o3: 1.253, lp: 140, beat: 0.5, thump: 2.2, wave: 'square' },
  sirex: { k: 1.08, o2: 0.4992, o3: 1.253, lp: 150, beat: 0.333, thump: 1.6, wave: 'sawtooth' },
  nepe: { k: 1.16, o2: 0.5025, o3: 1.5, lp: 100, beat: 0.2, thump: 1.1, wave: 'sawtooth' },
  perceoreille: { k: 1.22, o2: 0.5012, o3: 1.749, lp: 200, beat: 0.143, thump: 1.2, wave: 'sawtooth' },
  bousier: { k: 0.86, o2: 0.5, o3: 1.253, lp: -120, beat: 0.5, thump: 1.2, wave: 'square' },
  goliath: { k: 0.66, o2: 0.497, o3: 1.495, lp: -90, beat: 0.5, thump: 2.2, wave: 'square' }
};
// fréquence et force du roulement, force des craquements, selon la surface
const ROLL = { herbe: [380, 0.05, 0], neige: [1200, 0.025, 0.2], sable: [2600, 0.05, 0.07], eau: [2000, 0.08, 0], glace: [5200, 0.03, 0], bois: [250, 0.08, 0], cire: [460, 0.04, 0] };
const SND = {
  ctx: null, on: true,
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const A = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), out = this.out = A.createGain(), limit = A.createDynamicsCompressor();
      limit.threshold.value = -10; limit.knee.value = 8; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.2; // plusieurs bruits à la fois : pas de saturation
      this.volume(); out.connect(limit).connect(A.destination);
      const nb = this.noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = nb.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
      // écho du stade : un bruit qui s'éteint en moins de deux secondes et quelques renvois des tribunes ; chocs, clameurs et annonces y passent
      const ir = A.createBuffer(2, A.sampleRate * 1.8 | 0, A.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const e = ir.getChannelData(ch); let low = 0;
        for (let k = 0; k < e.length; k++) { const t = k / A.sampleRate; low += (Math.random() * 2 - 1 - low) * 0.4; e[k] = low * Math.exp(-3.4 * t) * Math.min(1, t / 0.02); }
        for (const [at, k] of [[0.047, 0.6], [0.093 + ch * 0.012, 0.45], [0.158 - ch * 0.014, 0.3], [0.265 + ch * 0.02, 0.2]]) e[at * A.sampleRate | 0] += k;
      }
      const verb = A.createConvolver(), wet = A.createGain(); verb.buffer = ir; wet.gain.value = 0.42; this.send = A.createGain(); this.send.connect(verb).connect(wet).connect(out);
      // une boucle de bruit filtré, muette tant qu'on ne monte pas son volume
      const loop = (type, f, q, to = out, buf = nb) => { const s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(to); s.start(0, Math.random() * buf.duration); return { g, fl }; };
      // la houle : des volumes qui montent et descendent lentement, chacun à son rythme
      const swell = (rates, depth) => { const s = A.createGain(); for (const r of rates) { const o = A.createOscillator(), k = A.createGain(); o.frequency.value = r; k.gain.value = depth / rates.length; o.connect(k).connect(s.gain); o.start(); } s.connect(out); return s; };
      // la foule : le souffle du milieu, un fond grave qui gronde et des voix plus hautes
      this.crowd = loop('bandpass', 700, 0.6, swell([0.11, 0.29], 0.5)); this.murmur = loop('lowpass', 420, 0.7, swell([0.07, 0.17], 0.7)); this.voices = loop('bandpass', 1650, 2.2, swell([0.53, 0.83, 1.31], 0.9));
      // applaudissements : des centaines de claquements brefs, en boucle
      const cl = A.createBuffer(2, A.sampleRate * 2, A.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const e = cl.getChannelData(ch); for (let n = 0; n < 320; n++) { const at = Math.random() * e.length | 0, len = A.sampleRate * (0.004 + Math.random() * 0.006) | 0, v = 0.3 + Math.random() * 0.7; for (let k = 0; k < len; k++) e[(at + k) % e.length] += (Math.random() * 2 - 1) * v * Math.exp(-4 * k / len); } }
      this.claps = loop('bandpass', 1900, 0.7, out, cl); this.claps.g.connect(this.send);
      this.jet = loop('bandpass', 1500, 0.8); this.roar = loop('lowpass', 230, 1.1); this.wind = loop('highpass', 900, 0.5);
      // pneus qui glissent : un raclement, et un crissement aigu sur le parquet
      this.skid = loop('bandpass', 800, 1.2); this.squeal = loop('bandpass', 1700, 14);
      // le nitro d'un rival tout proche, du côté où il passe
      const side = A.createStereoPanner ? A.createStereoPanner() : null; if (side) side.connect(out); this.rival = loop('bandpass', 950, 0.9, side || out); this.rival.side = side;
      // la pluie : un crépitement aigu et un fond d'averse
      this.rain = loop('highpass', 2600, 0.4); this.downpour = loop('lowpass', 800, 0.6);
      // roulement : le bruit des pneus selon le sol, et des craquements de grains pour la neige et le sable
      const gb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), ge = gb.getChannelData(0);
      for (let n = 0; n < 1400; n++) { const at = Math.random() * ge.length | 0, len = A.sampleRate * (0.0008 + Math.random() * 0.0025) | 0, v = Math.random() ** 2; for (let k = 0; k < len; k++) ge[(at + k) % ge.length] += (Math.random() * 2 - 1) * v * (1 - k / len); }
      this.roll = loop('bandpass', 500, 0.7); this.grain = loop('highpass', 700, 0.5, out, gb);
      // moteur : trois oscillateurs passés dans une saturation douce, pour les harmoniques d'un vrai moteur
      const o = A.createOscillator(), o2 = A.createOscillator(), o3 = A.createOscillator(), drive = A.createGain(), shape = A.createWaveShaper(), lp = A.createBiquadFilter(), g = A.createGain();
      const curve = new Float32Array(1024); for (let k = 0; k < 1024; k++) curve[k] = Math.tanh(2.4 * (k / 511.5 - 1)) / Math.tanh(2.4); shape.curve = curve;
      o.type = 'sawtooth'; o2.type = 'square'; o3.type = 'triangle'; drive.gain.value = 0.45; lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0;
      for (const q of [o, o2, o3]) { q.connect(drive); q.start(); }
      drive.connect(shape).connect(lp).connect(g).connect(out);
      // un petit haut-parleur de téléphone ne rend rien sous 300 Hz : le même moteur joue aussi ses harmoniques 6 à 20, pour l'y entendre
      const re = new Float32Array(21), im = new Float32Array(21); for (let n = 6; n <= 20; n++) { const a = (n % 2 ? 1 : 0.55) / Math.sqrt(n), ph = n * n * 0.21; re[n] = a * Math.cos(ph); im[n] = a * Math.sin(ph); } // phases étalées : plus de volume sans pointes
      const buzz = A.createPeriodicWave(re, im), voice = (to, k) => { const h = A.createOscillator(), hp = A.createBiquadFilter(), top = A.createBiquadFilter(), v = A.createGain(); h.setPeriodicWave(buzz); h.frequency.value = 50; hp.type = 'highpass'; hp.frequency.value = 350; top.type = 'lowpass'; top.frequency.value = 2400; v.gain.value = k; h.connect(hp).connect(top).connect(v).connect(to); h.start(); return h; };
      const o4 = voice(g, 0.9);
      // battement des cylindres : le volume du moteur palpite avec le régime
      const beat = A.createOscillator(), depth = A.createGain(); beat.type = 'square'; beat.frequency.value = 20; depth.gain.value = 0; beat.connect(depth).connect(g.gain); beat.start(); this.eng = { o, o2, o3, o4, lp, g, beat, depth };
      // la voiture la plus proche : un moteur plus simple, placé de son côté
      const n1 = A.createOscillator(), n2 = A.createOscillator(), nlp = A.createBiquadFilter(), ng = A.createGain(), npan = A.createStereoPanner ? A.createStereoPanner() : null; n1.type = 'sawtooth'; n2.type = 'square'; nlp.type = 'lowpass'; nlp.frequency.value = 500; ng.gain.value = 0; n1.connect(nlp); n2.connect(nlp); nlp.connect(ng); const n3 = voice(ng, 0.55); if (npan) ng.connect(npan).connect(out); else ng.connect(out); n1.start(); n2.start(); this.other = { n1, n2, n3, lp: nlp, g: ng, pan: npan };
    } catch { this.ctx = null; }
  },
  volume() { if (this.out) this.out.gain.value = 0.55 * (window.SET?.vol ?? 100) / 100; }, // le compresseur remonte le niveau de lui-même et empêche toute saturation
  frame(car, live, hype, rival, rain, near) {
    if (!this.ctx) return; const t = this.ctx.currentTime, s = (p, v) => p.setTargetAtTime(v, t, 0.06), on = this.on && live, motor = (window.SET?.volCar ?? 100) / 100, stands = (window.SET?.volCrowd ?? 100) / 100;
    // moteur à quatre rapports : le régime monte, retombe au passage ; il force quand on accélère
    const sp = car ? car.v.length() / 72 : 0, gear = Math.min(3, Math.floor(sp * 4.2)), rpm = clamp(sp * 4.2 - gear, 0, 1), load = car && (Math.abs(car.in.thr) > 0.1 || car.boosting) ? 1 : 0.35, E = ENGINES[car?.type] || ENGINES.cetoine, f = (44 + rpm * (58 + gear * 6) + gear * 13 + load * 6) * E.k;
    if (this.eng.o.type !== E.wave) this.eng.o.type = E.wave;
    s(this.eng.o.frequency, f); s(this.eng.o2.frequency, f * E.o2); s(this.eng.o3.frequency, f * E.o3); s(this.eng.o4.frequency, f); s(this.eng.lp.frequency, 230 + rpm * 620 + gear * 100 + load * 420 + E.lp); s(this.eng.beat.frequency, f * E.beat);
    s(this.eng.g.gain, on ? (0.058 + load * 0.04) * motor : 0); s(this.eng.depth.gain, on ? (0.017 + load * 0.008) * E.thump * motor : 0);
    if (near) { const N = ENGINES[near.type] || ENGINES.cetoine, q = Math.min(1, near.speed / 72), g2 = Math.min(3, Math.floor(q * 4.2)), r2 = clamp(q * 4.2 - g2, 0, 1), f2 = (44 + r2 * (58 + g2 * 6) + g2 * 13) * N.k * near.doppler; s(this.other.n1.frequency, f2); s(this.other.n2.frequency, f2 * N.o2); s(this.other.n3.frequency, f2); s(this.other.lp.frequency, 260 + r2 * 500 + g2 * 120 + N.lp); if (this.other.pan) s(this.other.pan.pan, near.pan); }
    s(this.other.g.gain, on && near ? near.v * 0.06 * motor : 0);
    // lever de pied à haut régime : l'échappement crépite
    if (on && this.load === 1 && load < 1 && sp > 0.55) for (let k = 0; k < 3; k++) this.tone(120 + Math.random() * 60, 0.05, 'square', 0.07 * motor, 45, 0.03 + k * 0.06 + Math.random() * 0.02);
    this.load = load;
    // roulement selon la surface : bruissement de l'herbe, neige qui craque, sable qui siffle, eau, glace, parquet
    const R = ROLL[G.surf] || ROLL.herbe, v = on && car?.grounded && !AR.pit ? clamp(car.v.length() / 46, 0, 1) : 0;
    s(this.roll.fl.frequency, R[0] * (0.8 + v * 0.4)); s(this.roll.g.gain, v * v * R[1] * motor); s(this.grain.g.gain, v * R[2] * motor);
    // pneus : un raclement sur la pelouse, un crissement sur le parquet, un chuintement sur la glace
    const slide = on && car?.grounded ? clamp(((car.slip || 0) - 6) / 26, 0, 1) : 0, wood = !!AR.hoop, ice = AR.mode === 'hockey';
    s(this.skid.fl.frequency, ice ? 3600 : wood ? 1200 : 620 + slide * 320); s(this.skid.g.gain, slide * (ice ? 0.09 : wood ? 0.05 : 0.17) * motor);
    s(this.squeal.fl.frequency, 1600 + slide * 500); s(this.squeal.g.gain, slide * (wood ? 0.16 : ice ? 0 : 0.02) * motor);
    // nitro : souffle aigu, grondement et claquement à l'allumage
    const burn = on && !!car?.boosting; if (burn && !this.was) this.puff(0.26, 3400, 0.32, 260); this.was = burn;
    // vent qui monte avec la vitesse ; coup sourd au passage en supersonique
    const sonic = on && !!car?.sonic; if (sonic && !this.fastWas) this.puff(0.55, 1500, 0.22, 90); this.fastWas = sonic;
    s(this.wind.g.gain, on ? (clamp(sp * 2.4 - 1.4, 0, 1) ** 2 * 0.06 + (sonic ? 0.035 : 0)) * motor : 0); s(this.wind.fl.frequency, 500 + sp * 1100);
    s(this.jet.fl.frequency, 1300 + sp * 900); s(this.jet.g.gain, burn ? 0.13 * motor : 0); s(this.roar.g.gain, burn ? 0.34 * motor : 0);
    s(this.rival.g.gain, on && rival ? rival.v * 0.2 * motor : 0); if (rival && this.rival.side) s(this.rival.side.pan, rival.pan);
    s(this.rain.g.gain, on && rain ? 0.03 : 0); s(this.downpour.g.gain, on && rain ? 0.06 : 0);
    s(this.crowd.g.gain, on ? (0.03 + hype * 0.2) * stands : 0); s(this.murmur.g.gain, on ? (0.06 + hype * 0.08) * stands : 0); s(this.voices.g.gain, on ? (0.008 + hype * hype * 0.07) * stands : 0);
  },
  // vers la sortie, avec l'écho du stade, et du bon côté pour ce qui vient d'une direction
  place(node, pan) { if (pan && this.ctx.createStereoPanner) { const up = this.ctx.createGain(), p = this.ctx.createStereoPanner(); up.gain.value = 1.41; p.pan.value = pan; node.connect(up).connect(p); node = p; } node.connect(this.out); node.connect(this.send); }, // placé à droite ou à gauche, un bruit garde sa force
  tone(f, d = 0.15, type = 'sine', vol = 0.3, to = f, at = 0, pan = 0) { if (!this.ctx || !this.on) return; const A = this.ctx, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); this.place(g, pan); o.start(t); o.stop(t + d); },
  // ballon frappé : un coup grave, un claquement de cuir
  hit(s, pan = 0) { const v = clamp(s / 40, 0.05, 1); this.tone(190, 0.2, 'sine', v * 0.8, 55, 0, pan); this.tone(460, 0.07, 'triangle', v * 0.4, 230, 0, pan); this.tone(900, 0.05, 'triangle', v * 0.25, 300, 0, pan); this.puff(0.045, 3800, v * 0.4, 900, pan); },
  // rebond du ballon : sourd sur l'herbe, sec et sonore contre la verrière ; near baisse avec l'éloignement
  bounce(v, floor, near, pan = 0) { const k = clamp(v / 45, 0.08, 1) * near; if (floor) { this.tone(125, 0.17, 'sine', 0.6 * k, 46, 0, pan); this.tone(380, 0.06, 'triangle', 0.24 * k, 190, 0, pan); this.puff(0.08, 900, 0.22 * k, 200, pan); } else { this.tone(330, 0.24, 'triangle', 0.26 * k, 140, 0, pan); this.tone(1150, 0.1, 'sine', 0.08 * k, 640, 0, pan); this.puff(0.16, 3400, 0.34 * k, 500, pan); } },
  // le tonnerre : un grondement qui roule, précédé d'un claquement sec quand l'éclair est proche
  thunder(near = 0.5) {
    if (!this.ctx || !this.on) return; const A = this.ctx, t = A.currentTime, s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(), v = 0.3 + near * 0.5;
    s.buffer = this.noise; s.loop = true; l.type = 'lowpass'; l.frequency.setValueAtTime(130 + near * 220, t); l.frequency.exponentialRampToValueAtTime(55, t + 3.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.07);
    for (const [at, k] of [[0.36, 0.4], [0.7, 0.85], [1.25, 0.3], [1.85, 0.55], [2.65, 0.18]]) g.gain.linearRampToValueAtTime(v * k, t + at * (1 + Math.random() * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.9); s.connect(l).connect(g); this.place(g, Math.random() * 1.2 - 0.6); s.start(t); s.stop(t + 4);
    if (near > 0.6) this.puff(0.4, 5200, 0.5 * near, 500);
  },
  // le poteau ou la barre : un tintement métallique
  post(near = 1, pan = 0) { this.tone(1180, 0.7, 'triangle', 0.26 * near, 1150, 0, pan); this.tone(1770, 0.4, 'sine', 0.12 * near, 1730, 0, pan); this.tone(430, 0.3, 'square', 0.07 * near, 390, 0, pan); this.puff(0.05, 6000, 0.3 * near, 1800, pan); },
  // le filet qu'on frappe : un froissement de cordes et un son mat
  net(amp, near = 1, pan = 0) { const k = clamp(amp / 2.6, 0.2, 1) * near; this.puff(0.32, 2600, 0.2 * k, 300, pan); this.tone(96, 0.22, 'sine', 0.22 * k, 48, 0, pan); },
  // choc entre deux voitures
  crunch(near, pan = 0) { this.tone(95, 0.2, 'square', 0.13 * near, 42, 0, pan); this.tone(520, 0.07, 'sawtooth', 0.08 * near, 160, 0, pan); this.puff(0.22, 2200, 0.42 * near, 150, pan); },
  // souffle : bruit filtré, pour les explosions et les pirouettes
  puff(d = 0.5, f = 900, vol = 0.4, to = 80, pan = 0) { if (!this.ctx || !this.on) return; const A = this.ctx, t = A.currentTime, s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.noise; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(l).connect(g); this.place(g, pan); s.start(t, Math.random()); s.stop(t + d); },
  // la foule retient son souffle : « oooh » qui monte puis retombe
  ooh(v = 0.8) { v *= (window.SET?.volCrowd ?? 100) / 100; if (!this.ctx || !this.on || !v) return; const A = this.ctx, t = A.currentTime; if (t < (this.oohAt || 0)) return; this.oohAt = t + 1.6; for (const [f, q, k] of [[330, 5, 0.5], [640, 6, 0.3]]) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * 0.8, t); b.frequency.linearRampToValueAtTime(f * 1.18, t + 0.45); b.frequency.linearRampToValueAtTime(f * 0.82, t + 1.5); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * k, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.55); s.connect(b).connect(g); this.place(g); s.start(t); s.stop(t + 1.6); } },
  // les tribunes explosent : clameur qui monte et retombe, applaudissements et quelques sifflets
  // le public frappe dans ses mains avec la grosse caisse : un rythme à seize temps, joué deux fois (D : caisse, c : mains)
  chant(pan = 0) {
    const v = (window.SET?.volCrowd ?? 100) / 100; if (!this.ctx || !this.on || !v) return;
    const A = this.ctx, t0 = A.currentTime + 0.05, beat = 'D..cD.c.D.ccD.c.';
    const clap = t => { for (let i = 0; i < 3; i++) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), at = t + Math.random() * 0.028; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 1300; f.Q.value = 1.3; g.gain.setValueAtTime(0.001, at); g.gain.linearRampToValueAtTime(0.1 * v, at + 0.004); g.gain.exponentialRampToValueAtTime(0.001, at + 0.085); s.connect(f).connect(g); this.place(g, pan); s.start(at, Math.random()); s.stop(at + 0.1); } };
    const drum = t => { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.2); g.gain.setValueAtTime(0.2 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); this.place(g, pan); o.start(t); o.stop(t + 0.27); };
    for (let k = 0; k < 32; k++) { const c = beat[k % 16], t = t0 + k * 0.17; if (c === 'D') drum(t); if (c !== '.') clap(t); }
  },
  cheer(v = 1) {
    v *= (window.SET?.volCrowd ?? 100) / 100; if (!this.ctx || !this.on || !v) return; const A = this.ctx, t = A.currentTime;
    for (const [f, q, k, late] of [[520, 1.1, 0.5, 0], [1100, 1.6, 0.28, 0.08]]) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * 0.7, t); b.frequency.linearRampToValueAtTime(f * 1.15, t + 0.5); b.frequency.linearRampToValueAtTime(f * 0.85, t + 4); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * k, t + 0.28 + late); g.gain.linearRampToValueAtTime(v * k * 0.6, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.6); s.connect(b).connect(g); this.place(g); s.start(t, Math.random()); s.stop(t + 4.7); }
    const c = this.claps.g.gain; c.cancelScheduledValues(t); c.setValueAtTime(0.0001, t); c.linearRampToValueAtTime(v * 0.5, t + 0.9); c.exponentialRampToValueAtTime(0.0001, t + 5.2);
    for (let k = 0; k < 4; k++) { const f = 2300 + Math.random() * 900; this.tone(f, 0.22 + Math.random() * 0.2, 'sine', 0.025 * v, f * 1.12, 0.35 + Math.random() * 2.2, Math.random() * 1.4 - 0.7); }
  },
  // corne de stade puis arpège
  goal() { this.puff(1.6, 2600, 0.9, 60); this.tone(80, 1.3, 'sine', 0.9, 26); for (const f of [146.8, 220, 293.7]) for (const d of [0, 1.5]) this.tone(f + d, 1.5, 'sawtooth', 0.09, f + d, 0.12); [0, 4, 7, 12, 16].forEach((n, k) => this.tone(587 * 2 ** (n / 12), 0.6, 'triangle', 0.16, 587 * 2 ** (n / 12), 0.35 + k * 0.09)); this.cheer(); },
  // fin du match : deux coups de corne et les tribunes
  final() { for (const at of [0, 0.75]) for (const f of [196, 247, 294, 392]) this.tone(f, at ? 1.4 : 0.55, 'sawtooth', 0.06, f * 0.995, at); this.cheer(0.8); },
  // prolongation : trois notes qui montent, et la foule retient son souffle
  extra() { [523, 659, 784].forEach((f, k) => this.tone(f, 0.45, 'triangle', 0.22, f, k * 0.14)); this.ooh(0.8); }
};
