/* Le casino « Le Trèfle d'Or » (fusion/casino.js) : une vraie salle de jeux dans la ville, au sud de la grande route de
   l'ouest, à côté de la Résidence Les Palmiers.
   - dehors : la marquise lumineuse, le tapis rouge, les cordons, le voiturier, l'enseigne « CASINO » et l'enseigne en drapeau ;
   - dedans : le contrôle à l'entrée (les personnes recherchées par la police sont refusées), la caisse (on y change son
     argent en jetons et ses jetons en argent), le bar, 22 machines à sous, deux tables de blackjack, une roulette
     européenne avec son tableau des derniers numéros, et la salle de cartes : deux tables de poker (Texas hold'em) ;
   - des croupiers, une caissière, un barman, un vigile, un voiturier, des joueurs assis aux tables et aux machines ;
   - on s'assoit pour de vrai (F) : la caméra passe au-dessus de la table, les cartes, les jetons, la bille et les rouleaux
     bougent en 3D, et un panneau en bas de l'écran donne les mains, les mises et les boutons (clavier, souris, tactile).
   Les règles des jeux sont dans fusion/cards.js ; les murs, les enseignes et les collisions viennent des outils de
   construction de fusion/eco.js (comme les banques et l'hôtel). L'argent est celui du jeu : on achète des jetons à la
   caisse (liquide ou carte), on les reprend en liquide ou par virement. Les sons sont courts (jamais de souffle continu). */
(function () {
  'use strict';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const LOWQ = (() => { try { return (new URLSearchParams(location.search).get('quality') || localStorage.getItem('kit-quality') || 'high') === 'low'; } catch (e) { return false; } })();
  const KIT = n => 'kj/characters_' + n + '.json', PAL = n => 'fusion/life/' + n + '.json';
  const C = () => window.__fwCards;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const fmt = n => { n = Math.round(n); return (n < 0 ? '−' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' $'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let B = null, scene = null, V = null, K = null, PB = null;    // le kit, la scène, Vector3, les outils d'eco, le casino (lieu)

  /* ------------------------------------------------ ce qu'on garde (jetons, statistiques) ------- */
  const SKEY = 'fw-casino';
  const SV = (() => {
    const d = { chips: 0, bought: 0, cashed: 0, hands: 0, won: 0, lost: 0, best: 0, bjBet: 25, rouChip: 10, slotBet: 2, pkBuy: 500, visits: 0, tips: 0, lastNums: [] };
    try { const s = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (s && typeof s === 'object') Object.assign(d, s); } catch (e) {}
    if (!(d.chips >= 0)) d.chips = 0;
    return d;
  })();
  let saveT = 0;
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(SV)); } catch (e) {} }
  // les jetons bougent (mises, gains, caisse) ; le bilan (gagné, perdu, meilleur coup) se compte à part, coup par coup
  function chipsAdd(v) { v = Math.round(v); if (!(v > 0)) return; SV.chips = Math.max(0, Math.round(SV.chips + v)); save(); uiChips(); }
  function chipsTake(v) { v = Math.round(v); if (!(v > 0) || SV.chips < v) return false; SV.chips -= v; save(); uiChips(); return true; }
  function stat(net) { net = Math.round(net); SV.hands++; if (net > 0) SV.won += net; else SV.lost -= net; if (net > SV.best) SV.best = net; save(); }

  /* ------------------------------------------------ les sons (courts) ---------------------------- */
  let AC = null, OUTG = null, NOISE = null;
  function ac() {
    try { if (localStorage.getItem('kit-sound') === 'off') return null; } catch (e) {}
    try {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); OUTG = AC.createGain(); OUTG.gain.value = 0.5; OUTG.connect(AC.destination); }
      if (AC.state === 'suspended') AC.resume();
      return AC;
    } catch (e) { return null; }
  }
  function tone(f, d, type, v, to, at) {
    const A = ac(); if (!A || !(v > 0.0005)) return;
    try {
      const t0 = A.currentTime + (at || 0), o = A.createOscillator(), g = A.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(OUTG); o.start(t0); o.stop(t0 + d + 0.03);
    } catch (e) {}
  }
  function tick(d, freq, v, at) {
    const A = ac(); if (!A || !(v > 0.0005)) return;
    try {
      if (!NOISE) { NOISE = A.createBuffer(1, A.sampleRate, A.sampleRate); const ch = NOISE.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
      const t0 = A.currentTime + (at || 0), s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
      s.buffer = NOISE; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      s.connect(f); f.connect(g); g.connect(OUTG); s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.02);
    } catch (e) {}
  }
  const SND = {
    card: () => tick(0.05, 2600, 0.16),
    flip: () => { tick(0.035, 3400, 0.14); tick(0.03, 2200, 0.1, 0.03); },
    chip: () => { tick(0.03, 5200, 0.18); tick(0.025, 4300, 0.13, 0.045); },
    chips: () => { for (let i = 0; i < 4; i++) tick(0.03, 4200 + i * 400, 0.12, i * 0.05); },
    win: () => { [660, 830, 990, 1320].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, 0, i * 0.09)); },
    big: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.11, 0, i * 0.08)); },
    lose: () => tone(220, 0.22, 'sine', 0.08, 160),
    push: () => tone(440, 0.12, 'sine', 0.06),
    click: () => tone(1200, 0.04, 'square', 0.03),
    no: () => tone(180, 0.18, 'square', 0.05, 140),
    ball: v => tick(0.02, 3000 + Math.random() * 1500, 0.05 * (v || 1)),
    reel: () => tone(300, 0.06, 'square', 0.04, 200),
    bell: () => { tone(1568, 0.3, 'sine', 0.08); tone(2093, 0.3, 'sine', 0.05, 0, 0.04); },
  };

  /* ------------------------------------------------ le plan (coordonnées locales u, w) ----------- */
  // u : le long de la façade (0 à 40 m, de gauche à droite quand on entre) ; w : vers le fond (0 à 34 m)
  const LAY = {
    U: 40, D: 34, H0: 6.4, du0: 17.8, du1: 22.2, doorH: 3.6,
    lobby: 6.5,                                                // le hall (marbre) jusqu'à w = 6,5, ensuite la moquette
    cage: { u0: 31, u1: 39.7, w0: 0.3, w1: 7.0 },              // la caisse
    bar: { u0: 0.3, u1: 3.75, w0: 1.0, w1: 7.4, cu: 3.0 },     // le bar (comptoir de u = 3 à 3,75)
    room: { u0: 20, w0: 23.5, door: [26.4, 29.0] },            // la salle de cartes (au fond à droite)
    bj: [
      { id: 'bj1', name: 'Blackjack · table 1', u: 13.5, w: 12.4, npc: [0, 3], dealer: KIT('pnj_agent') },
      { id: 'bj2', name: 'Blackjack · table 2', u: 26.5, w: 12.4, npc: [1, 4], dealer: KIT('james') },
    ],
    // la roulette : la roue à gauche (u = 19,25), le tableau des mises à droite ; les joueurs côté entrée (w = 16,95)
    rou: { id: 'rou', u0: 18.6, u1: 22.4, w0: 17.5, w1: 18.9, wu: 19.25, ww: 18.2, lu0: 19.75, lu1: 22.35, pu: 21.0 },
    pk: [
      { id: 'pk1', name: 'Poker · table 1', u: 24.4, w: 28.9, play: true },
      { id: 'pk2', name: 'Poker · table 2', u: 34.6, w: 28.9 },
    ],
  };
  const BJ_R = 1.1, BJ_TOP = 0.78, BJ_SEAT = 1.6;       // blackjack : rayon du demi-cercle, hauteur du tapis, rayon des chaises
  const PK_A = 1.42, PK_B = 0.74, PK_TOP = 0.78, PK_SEAT = 0.62;   // poker : demi-axes de l'ovale, hauteur, écart des chaises
  const PK_ANG = [0, 1, 2, 3, -3, -2, -1].map(k => k * Math.PI * 2 / 7);   // 0 : en face du croupier (le joueur à la table 1)
  // les machines à sous : contre le mur de gauche (face +u) et l'îlot du milieu (dos à dos)
  const SLOTS = [];
  const SLOT_THEMES = [
    { name: 'Trèfle 7', a: '#0b6b3a', b: '#ffd54f' }, { name: 'Fruits d’Or', a: '#b71c1c', b: '#ffeb3b' },
    { name: 'Diamant Bleu', a: '#0d47a1', b: '#80d8ff' }, { name: 'Cerise Royale', a: '#880e4f', b: '#ff80ab' },
    { name: 'Super Bar', a: '#212121', b: '#ff9100' }, { name: 'Cloche d’Argent', a: '#4a148c', b: '#e1bee7' },
  ];
  for (let i = 0; i < 12; i++) SLOTS.push({ u: 0.68, w: 9.2 + i * 0.82, face: 1 });
  for (let i = 0; i < 5; i++) SLOTS.push({ u: 5.55, w: 10.6 + i * 0.82, face: -1 });
  for (let i = 0; i < 5; i++) SLOTS.push({ u: 6.45, w: 10.6 + i * 0.82, face: 1 });
  SLOTS.forEach((s, i) => { s.i = i; s.theme = SLOT_THEMES[i % SLOT_THEMES.length]; s.su = s.u + s.face * 0.95; });

  /* ------------------------------------------------ repère local -> monde ------------------------- */
  const Lw = (u, w) => [PB.ox + u * PB.ux + w * PB.wx, PB.oz + u * PB.uz + w * PB.wz];
  const Dw = (du, dw) => [du * PB.ux + dw * PB.wx, du * PB.uz + dw * PB.wz];
  const yawOf = (du, dw) => { const d = Dw(du, dw); return Math.atan2(d[0], d[1]); };
  const Wv = (u, y, w) => { const p = Lw(u, w); return new V(p[0], y, p[1]); };
  function toLocal(x, z) {                    // le monde -> (u, w)
    const dx = x - PB.ox, dz = z - PB.oz;
    return [dx * PB.ux + dz * PB.uz, dx * PB.wx + dz * PB.wz];
  }
  const inside = (x, z, m) => { if (!PB) return false; const q = toLocal(x, z); m = m || 0; return q[0] > -m && q[0] < LAY.U + m && q[1] > -m && q[1] < LAY.D + m; };

  /* ------------------------------------------------ géométrie à nous (UV libres), tout fusionné -- */
  // en coordonnées locales [u, y, w] ; un maillage par matériau à la fin ; caché quand on est loin
  const G = { acc: new Map(), meshes: [] };
  function gAcc(m) { let a = G.acc.get(m); if (!a) G.acc.set(m, a = { m, P: [], N: [], U: [], I: [] }); return a; }
  function gVert(a, q, n, uv) {
    const p = Lw(q[0], q[2]), d = Dw(n[0], n[2]);
    a.P.push(p[0], q[1], p[1]); a.N.push(d[0], n[1], d[1]); a.U.push(uv[0], uv[1]);
    return a.P.length / 3 - 1;
  }
  // un triangle ou un quadrilatère (points [u, y, w]) dont la face visible regarde vers n (on remet l'ordre au besoin)
  function gPoly(m, pts, uvs, n) {
    const a = gAcc(m), k = pts.length;
    const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], e2 = [pts[k - 1][0] - pts[0][0], pts[k - 1][1] - pts[0][1], pts[k - 1][2] - pts[0][2]];
    // la normale géométrique (même convention que les quadrilatères d'eco) : e2 x e1
    const cr = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
    const flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
    const ids = pts.map((p, i) => gVert(a, p, n, uvs[i]));
    for (let i = 1; i + 1 < k; i++) { if (flip) a.I.push(ids[0], ids[i + 1], ids[i]); else a.I.push(ids[0], ids[i], ids[i + 1]); }
  }
  // une boîte tournée (centre cu, cw ; demi-tailles hu (à droite), hw (vers l'avant) ; angle a ; de y0 à y1)
  function gBox(m, cu, cw, a, hu, hw, y0, y1, o) {
    o = o || {};
    const f = [Math.sin(a), Math.cos(a)], r = [Math.cos(a), -Math.sin(a)];
    const P = (sx, sz, y) => [cu + sx * hu * r[0] + sz * hw * f[0], y, cw + sx * hu * r[1] + sz * hw * f[1]];
    const t = o.t || 1, sk = o.skip || '';
    const uvq = (w, h) => o.uv || [[0, 0], [w / t, 0], [w / t, h / t], [0, h / t]];
    const side = (sx0, sz0, sx1, sz1, n, len) => gPoly(m, [P(sx0, sz0, y0), P(sx1, sz1, y0), P(sx1, sz1, y1), P(sx0, sz0, y1)], uvq(len, y1 - y0), n);
    if (sk.indexOf('f') < 0) side(-1, 1, 1, 1, [f[0], 0, f[1]], hu * 2);
    if (sk.indexOf('k') < 0) side(1, -1, -1, -1, [-f[0], 0, -f[1]], hu * 2);
    if (sk.indexOf('r') < 0) side(1, 1, 1, -1, [r[0], 0, r[1]], hw * 2);
    if (sk.indexOf('l') < 0) side(-1, -1, -1, 1, [-r[0], 0, -r[1]], hw * 2);
    if (sk.indexOf('t') < 0) gPoly(m, [P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1)], o.uvTop || uvq(hu * 2, hw * 2), [0, 1, 0]);
    if (sk.indexOf('b') < 0) gPoly(m, [P(-1, 1, y0), P(1, 1, y0), P(1, -1, y0), P(-1, -1, y0)], uvq(hu * 2, hw * 2), [0, -1, 0]);
    if (o.col) { const ex = Math.abs(r[0]) * hu + Math.abs(f[0]) * hw, ez = Math.abs(r[1]) * hu + Math.abs(f[1]) * hw; K.lcol(PB, cu - ex, y0, cw - ez, cu + ex, y1, cw + ez); }
  }
  // un cylindre (ou un cône) vertical, avec son dessus
  function gCyl(m, cu, cw, y0, y1, r0, r1, seg, o) {
    o = o || {};
    seg = seg || 16; if (r1 == null) r1 = r0;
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
  // un plan horizontal en éventail (contour convexe autour de (cu, cw)), avec des UV données par uvf(du, dw)
  function gFan(m, cu, cw, y, outline, uvf, down) {
    const c = [cu, y, cw], uc = uvf(0, 0);
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i], q = outline[(i + 1) % outline.length];
      gPoly(m, [c, [cu + p[0], y, cw + p[1]], [cu + q[0], y, cw + q[1]]], [uc, uvf(p[0], p[1]), uvf(q[0], q[1])], [0, down ? -1 : 1, 0]);
    }
  }
  // un plan vertical tourné vers (nu, nw), centre (cu, y, cw), largeur w, hauteur h, rectangle de texture uv [u0, v0, u1, v1]
  function gPlane(m, cu, y, cw, nu, nw, w, h, uv) {
    const r = [-nw, nu], hw = w / 2, hh = h / 2;     // la droite vue de face (comme les plans d'eco)
    const p = (sr, su) => [cu + r[0] * sr * hw, y + su * hh, cw + r[1] * sr * hw];
    uv = uv || [0, 0, 1, 1];
    gPoly(m, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], [nu, 0, nw]);
  }
  // à la fin : un maillage par matériau ; ceux du dedans sont cachés quand on est loin (G.meshes), ceux du dehors restent (G.out)
  function gFinish(tag) {
    const sun = scene.getLightByName ? scene.getLightByName('sun') : null;
    G.out = G.out || [];
    for (const a of G.acc.values()) {
      if (!a.I.length) continue;
      const mesh = new B.Re('ca_' + tag + '_' + a.m.name, scene);
      mesh.setVerticesData('position', a.P); mesh.setVerticesData('normal', a.N); mesh.setVerticesData('uv', a.U);
      mesh.setIndices(a.P.length / 3 > 65000 ? Uint32Array.from(a.I) : a.I);
      mesh.material = a.m; mesh.isPickable = false; mesh.receiveShadows = !!a.m.caOut;
      if (sun && !a.m.caOut) sun.excludedMeshes.push(mesh);
      mesh.freezeWorldMatrix(); mesh.doNotSyncBoundingInfo = true;
      (a.m.caOut ? G.out : G.meshes).push(mesh);
    }
    G.acc.clear();
  }

  /* ------------------------------------------------ textures et matériaux ------------------------ */
  const M = {};
  function std(name, o) {                               // un matériau simple (éclairé), légèrement lumineux à l'intérieur
    if (M[name]) return M[name];
    const m = new B.un('ca_' + name, scene);
    if (o.tex) m.albedoTexture = o.tex;
    m.albedoColor = o.color ? B.Ie.FromHexString(o.color).toLinearSpace() : new B.Ie(1, 1, 1);
    m.roughness = o.rough == null ? 0.8 : o.rough; m.metallic = o.metal || 0;
    const e = o.emi == null ? 0.08 : o.emi;
    if (o.tex && e > 0) { m.emissiveTexture = o.tex; m.emissiveColor = new B.Ie(e, e, e); }
    else if (e > 0) { const c = o.color ? B.Ie.FromHexString(o.color) : new B.Ie(1, 1, 1); m.emissiveColor = c.scale(e); }
    if (o.both) m.backFaceCulling = false;
    if (o.alpha != null) { m.alpha = o.alpha; m.transparencyMode = 2; m.backFaceCulling = false; }
    if (o.out) m.caOut = true;
    return (M[name] = m);
  }
  function glow(name, o) {                              // une lumière (néon, écran, ampoules) : sans éclairage
    if (M[name]) return M[name];
    const m = new B.ms('ca_' + name, scene);
    if (o.tex) { m.emissiveTexture = o.tex; if (o.alphaTex) { m.opacityTexture = o.tex; } }
    // (la texture s'ajoute à la couleur émise : avec une texture, la couleur reste noire, sinon tout serait blanc)
    m.emissiveColor = o.tex ? B.Ie.Black() : o.color ? B.Ie.FromHexString(o.color) : new B.Ie(1, 1, 1);
    m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true;
    if (o.both) m.backFaceCulling = false;
    if (o.out) m.caOut = true;
    return (M[name] = m);
  }
  const tex = (name, w, h, draw) => K.canvasTex('ca_' + name, w, h, draw);
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function feltBase(c, W, H, col) {
    c.fillStyle = col; c.fillRect(0, 0, W, H);
    K.speckle(c, W, H, [B.Ie.FromHexString(col).scale(0.85).toHexString(), B.Ie.FromHexString(col).scale(1.12).toHexString()], Math.round(W * H / 90), 1, 2, 0.25);
  }
  // un trèfle à quatre feuilles (le logo)
  function clover(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.fillStyle = col;
    for (let k = 0; k < 4; k++) {
      c.save(); c.rotate(k * Math.PI / 2 + Math.PI / 4);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-s * 0.55, -s * 0.35, -s * 0.5, -s * 1.0, 0, -s * 0.72); c.bezierCurveTo(s * 0.5, -s * 1.0, s * 0.55, -s * 0.35, 0, 0); c.fill();
      c.restore();
    }
    c.fillRect(-s * 0.05, 0, s * 0.1, s * 0.8);
    c.restore();
  }
  function textures() {
    // le tapis de blackjack (vu de dessus, demi-disque : le bord droit en haut de l'image, l'arc en bas)
    M.bjFelt = std('bjFelt', { tex: tex('bjFelt', 1024, 512, (c, W, H) => {
      feltBase(c, W, H, '#0f5d34');
      c.strokeStyle = '#e8d9a0'; c.fillStyle = '#e8d9a0'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 4; c.beginPath(); c.arc(W / 2, 0, H * 0.93, 0.08 * Math.PI, 0.92 * Math.PI); c.stroke();
      c.font = '700 30px Georgia, serif'; c.fillText('LE BLACKJACK PAIE 3 POUR 2', W / 2, H * 0.47);
      c.font = '600 21px Georgia, serif'; c.fillText('La banque tire à 16 et reste à 17 · assurance payée 2 pour 1', W / 2, H * 0.57);
      clover(c, W / 2, H * 0.22, 40, '#d4b85a');
      c.font = '700 24px Georgia, serif'; c.fillText('LE TRÈFLE D’OR', W / 2, H * 0.36);
      // les 5 cercles de mise
      for (let k = 0; k < 5; k++) {
        const a = Math.PI / 2 + (k - 2) * Math.PI / 6, x = W / 2 + Math.cos(a) * H * 0.74, y = Math.sin(a) * H * 0.74;
        c.lineWidth = 3; c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); c.stroke();
      }
    }), rough: 0.95, emi: 0.1 });
    // la roulette : le tapis avec le tableau des mises (0 à 36, chances simples, douzaines, colonnes)
    M.rouFelt = std('rouFelt', { tex: tex('rouFelt', 1024, 512, (c, W, H) => {
      feltBase(c, W, H, '#0f5d34');
      const R = C().REDS, x0 = 90, y0 = 60, cw = 62, ch = 82;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#efe6c8';
      // le zéro
      c.fillStyle = '#1b8a4c'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 - 50, y0 + ch * 1.5); c.lineTo(x0, y0 + ch * 3); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '800 30px Georgia, serif'; c.fillText('0', x0 - 20, y0 + ch * 1.5);
      for (let col = 0; col < 12; col++) for (let row = 0; row < 3; row++) {
        const n = col * 3 + (3 - row), x = x0 + col * cw, y = y0 + row * ch;
        c.fillStyle = R.has(n) ? '#b3171f' : '#161616'; c.fillRect(x + 6, y + 10, cw - 12, ch - 20);
        c.strokeRect(x, y, cw, ch);
        c.fillStyle = '#fff'; c.font = '800 26px Georgia, serif'; c.fillText(String(n), x + cw / 2, y + ch / 2);
      }
      for (let row = 0; row < 3; row++) { const x = x0 + 12 * cw, y = y0 + row * ch; c.strokeRect(x, y, 70, ch); c.fillStyle = '#efe6c8'; c.font = '700 17px Georgia, serif'; c.fillText('2 pour 1', x + 35, y + ch / 2); }
      const y1 = y0 + 3 * ch;
      ['1re 12', '2e 12', '3e 12'].forEach((t, k) => { c.strokeRect(x0 + k * 4 * cw, y1, 4 * cw, 56); c.fillStyle = '#efe6c8'; c.font = '700 24px Georgia, serif'; c.fillText(t, x0 + k * 4 * cw + 2 * cw, y1 + 28); });
      ['1-18', 'PAIR', '◆', '◆', 'IMPAIR', '19-36'].forEach((t, k) => {
        const x = x0 + k * 2 * cw, y = y1 + 56; c.strokeRect(x, y, 2 * cw, 56);
        if (t === '◆') { c.fillStyle = k === 2 ? '#b3171f' : '#161616'; c.beginPath(); c.moveTo(x + cw, y + 10); c.lineTo(x + cw + 34, y + 28); c.lineTo(x + cw, y + 46); c.lineTo(x + cw - 34, y + 28); c.closePath(); c.fill(); }
        else { c.fillStyle = '#efe6c8'; c.font = '700 22px Georgia, serif'; c.fillText(t, x + cw, y + 28); }
      });
      c.fillStyle = '#d4b85a'; c.font = '700 26px Georgia, serif'; c.fillText('ROULETTE EUROPÉENNE · UN SEUL ZÉRO', W / 2, 30);
    }), rough: 0.95, emi: 0.1 });
    // le cylindre de la roulette (vu de dessus) : 37 cases numérotées dans l'ordre de la vraie roue
    M.wheel = std('wheel', { tex: tex('wheel', 512, 512, (c, W, H) => {
      const cx = W / 2, cy = H / 2, WH = C().WHEEL, R = C().REDS;
      c.fillStyle = '#5a3418'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 37; i++) {
        const a0 = (i - 0.5) / 37 * Math.PI * 2 - Math.PI / 2, a1 = (i + 0.5) / 37 * Math.PI * 2 - Math.PI / 2, n = WH[i];
        c.fillStyle = n === 0 ? '#1b8a4c' : R.has(n) ? '#b3171f' : '#151515';
        c.beginPath(); c.arc(cx, cy, 250, a0, a1); c.arc(cx, cy, 168, a1, a0, true); c.closePath(); c.fill();
        c.strokeStyle = '#d9c27a'; c.lineWidth = 2; c.stroke();
        const am = (a0 + a1) / 2;
        c.save(); c.translate(cx + Math.cos(am) * 222, cy + Math.sin(am) * 222); c.rotate(am + Math.PI / 2);
        c.fillStyle = '#fff'; c.font = '800 22px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 0, 0); c.restore();
        // les cases (où tombe la bille)
        c.fillStyle = '#c9c9c9'; c.globalAlpha = 0.35; c.beginPath(); c.arc(cx, cy, 196, a0 + 0.01, a1 - 0.01); c.arc(cx, cy, 170, a1 - 0.01, a0 + 0.01, true); c.closePath(); c.fill(); c.globalAlpha = 1;
      }
      const g = c.createRadialGradient(cx, cy, 10, cx, cy, 168); g.addColorStop(0, '#8a5a2b'); g.addColorStop(1, '#4b2a12');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 166, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#d9c27a'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, 166, 0, Math.PI * 2); c.stroke();
    }), rough: 0.4, emi: 0.12 });
    // le tapis de poker (ovale, avec le logo)
    M.pkFelt = std('pkFelt', { tex: tex('pkFelt', 1024, 512, (c, W, H) => {
      feltBase(c, W, H, '#14532d');
      c.strokeStyle = '#e8d9a0'; c.lineWidth = 3; c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.36, H * 0.32, 0, 0, Math.PI * 2); c.stroke();
      clover(c, W / 2, H / 2 - 18, 34, '#d4b85a');
      c.fillStyle = '#e8d9a0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 26px Georgia, serif';
      c.fillText('LE TRÈFLE D’OR · TEXAS HOLD’EM', W / 2, H / 2 + 40);
    }), rough: 0.95, emi: 0.1 });
    // la moquette du casino : motifs (rouge, or, bleu nuit)
    M.carpet = std('carpet', { tex: tex('carpet', 512, 512, (c, W, H) => {
      c.fillStyle = '#5c0f1c'; c.fillRect(0, 0, W, H);
      K.speckle(c, W, H, ['#4a0b16', '#6d1424', '#561021'], 5000, 1, 2, 0.4);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = i * 128 + 64, y = j * 128 + 64;
        c.strokeStyle = '#c9a24a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 38, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#18234a'; c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); c.fill();
        clover(c, x, y + 2, 18, '#d4b04e');
        c.fillStyle = '#c9a24a'; for (const [dx, dy] of [[64, 0], [0, 64], [64, 64]]) { c.beginPath(); c.moveTo(x + dx, y + dy - 10); c.lineTo(x + dx + 10, y + dy); c.lineTo(x + dx, y + dy + 10); c.lineTo(x + dx - 10, y + dy); c.closePath(); c.fill(); }
      }
    }), rough: 0.97, emi: 0.06 });
    // les murs : boiseries sombres, tentures bordeaux et filets dorés
    M.wall = std('wall', { tex: tex('wall', 512, 512, (c, W, H) => {
      c.fillStyle = '#3b1016'; c.fillRect(0, 0, W, H);
      K.speckle(c, W, H, ['#330d12', '#46141b'], 3000, 1, 2, 0.35);
      for (let x = 0; x < W; x += 128) { c.fillStyle = '#25110b'; c.fillRect(x, 0, 14, H); c.fillStyle = '#c9a24a'; c.fillRect(x + 14, 0, 3, H); }
      c.fillStyle = '#25110b'; c.fillRect(0, H - 120, W, 120); c.fillStyle = '#c9a24a'; c.fillRect(0, H - 122, W, 4);
    }), rough: 0.8, emi: 0.07 });
    // le plafond : caissons sombres
    M.ceil = std('ceil', { tex: tex('ceil', 256, 256, (c, W, H) => {
      c.fillStyle = '#1d1416'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#8a6d2c'; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
      c.fillStyle = '#2a1c1f'; c.fillRect(24, 24, W - 48, H - 48);
    }), rough: 0.9, emi: 0.08, both: true });
    M.velvet = std('velvet', { color: '#7d0f1d', rough: 0.9, emi: 0.06 });
    M.leatherRed = std('leatherRed', { color: '#5a1018', rough: 0.55, emi: 0.05 });
    M.rail = std('rail', { color: '#2a1810', rough: 0.45, emi: 0.05 });
    M.wood = std('wood', { tex: K.woodTex('ca_woodT', '#5b3420'), rough: 0.45, emi: 0.06 });
    M.gold = std('gold', { color: '#d4a93a', rough: 0.25, metal: 1, emi: 0.12 });
    M.brass = std('brass', { color: '#b8913a', rough: 0.3, metal: 1, emi: 0.08 });
    M.black = std('black', { color: '#141416', rough: 0.4, emi: 0.03 });
    M.cabinet = std('cabinet', { color: '#26272b', rough: 0.35, metal: 0.4, emi: 0.05 });
    M.chrome = std('chrome', { color: '#9ea4ab', rough: 0.32, metal: 1, emi: 0.02 });
    M.marbleW = std('marbleW', { tex: K.canvasTex('ca_marbleWT', 512, 512, (c, W, H) => { c.fillStyle = '#ece8e1'; c.fillRect(0, 0, W, H); K.speckle(c, W, H, ['#ddd6cb', '#f7f4ef'], 3000, 2, 6, 0.25); }), rough: 0.3, emi: 0.08 });
    M.glassBar = std('glassBar', { color: '#9ec3d6', rough: 0.14, metal: 0.1, alpha: 0.22 });
    M.glassBar.environmentIntensity = 0.3;              // (un reflet du ciel et du soleil sur une vitre, à l'intérieur : une tache blanche)
    M.lamp = glow('lamp', { color: '#fff3d6' });
    M.lampWarm = glow('lampWarm', { color: '#ffcf7a' });
    M.bulbs = glow('bulbs', { tex: tex('bulbs', 256, 64, (c, W, H) => {
      c.fillStyle = '#3a2a08'; c.fillRect(0, 0, W, H);
      for (let x = 16; x < W; x += 32) { const g = c.createRadialGradient(x, H / 2, 2, x, H / 2, 13); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.5, '#ffd24a'); g.addColorStop(1, 'rgba(58,42,8,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, H / 2, 14, 0, Math.PI * 2); c.fill(); }
    }), out: true });
    M.bottles = std('bottles', { tex: tex('bottles', 512, 256, (c, W, H) => {
      c.fillStyle = '#1a1210'; c.fillRect(0, 0, W, H);
      for (let row = 0; row < 3; row++) {
        const y = 30 + row * 80; c.fillStyle = '#c9a24a'; c.fillRect(0, y + 62, W, 4);
        for (let x = 6; x < W - 10; x += 22) {
          const h = 40 + Math.random() * 18, col = ['#2e7d32', '#6d4c41', '#c62828', '#f9a825', '#90caf9', '#eeeeee', '#4e342e'][Math.floor(Math.random() * 7)];
          c.fillStyle = col; c.fillRect(x, y + 62 - h, 14, h); c.fillRect(x + 5, y + 62 - h - 12, 4, 12);
          c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 2, y + 62 - h + 4, 3, h - 8);
        }
      }
    }), rough: 0.3, emi: 0.35 });
    // les jetons : une texture par valeur (dessus et tranche)
    M.chip = {};
    for (const [v, col, edge] of CHIP_COLORS) M.chip[v] = std('chip' + v, { tex: tex('chip' + v, 128, 128, (c, W, H) => {
      c.fillStyle = col; c.fillRect(0, 0, W, H);
      c.fillStyle = edge; for (let k = 0; k < 8; k++) c.fillRect(k * 16 + 4, 0, 7, H * 0.25);
      c.beginPath(); c.arc(W / 2, H * 0.62, H * 0.3, 0, Math.PI * 2); c.fillStyle = edge; c.fill();
      c.fillStyle = col; c.font = '800 26px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(v), W / 2, H * 0.63);
    }), rough: 0.5, emi: 0.12 });
    // le dos des cartes et les 52 cartes : une seule texture (13 colonnes x 5 rangées)
    M.cards = cardAtlas();
  }
  const CHIP_COLORS = [[5, '#c62828', '#fff'], [25, '#2e7d32', '#fff'], [100, '#1c1c1c', '#f5f5f5'], [500, '#6a1b9a', '#ffe082'], [1000, '#f9a825', '#3e2723']];
  const CW = 156, CH = 204;
  function cardAtlas() {
    const t = new B.zo('ca_cardsT', { width: 2048, height: 1024 }, scene, true), c = t.getContext();
    c.fillStyle = '#000'; c.fillRect(0, 0, 2048, 1024);
    const SU = C().SUITS, RK = C().RANKS;
    for (let n = 0; n <= 52; n++) {
      const x = (n % 13) * CW + 4, y = Math.floor(n / 13) * CH + 4, w = CW - 8, h = CH - 8;
      if (n === 52) {                                   // le dos : rouge, croisillons, le trèfle doré
        c.fillStyle = '#fff'; rr(c, x, y, w, h, 12); c.fill();
        c.fillStyle = '#9b1020'; rr(c, x + 8, y + 8, w - 16, h - 16, 8); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
        for (let k = -h; k < w; k += 14) { c.beginPath(); c.moveTo(x + 8 + k, y + 8); c.lineTo(x + 8 + k + h, y + h - 8); c.stroke(); c.beginPath(); c.moveTo(x + 8 + k + h, y + 8); c.lineTo(x + 8 + k, y + h - 8); c.stroke(); }
        clover(c, x + w / 2, y + h / 2, 30, '#e0bd52');
        continue;
      }
      const r = n % 13, s = Math.floor(n / 13), red = s === 1 || s === 2, col = red ? '#c8102e' : '#111';
      c.fillStyle = '#fbfbf7'; rr(c, x, y, w, h, 12); c.fill();
      c.strokeStyle = '#bbb'; c.lineWidth = 2; rr(c, x, y, w, h, 12); c.stroke();
      c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 44px Georgia, serif'; c.fillText(RK[r], x + 30, y + 32);
      c.font = '700 38px "Segoe UI Symbol", "DejaVu Sans", sans-serif'; c.fillText(SU[s], x + 30, y + 72);
      if (r >= 9 && r <= 11) {                         // valet, dame, roi : un cadre et la lettre
        c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(x + 46, y + 30, w - 76, h - 60);
        c.font = '800 70px Georgia, serif'; c.fillText(RK[r], x + w / 2 + 14, y + h / 2 - 8);
        c.font = '700 40px "Segoe UI Symbol", "DejaVu Sans", sans-serif'; c.fillText(SU[s], x + w / 2 + 14, y + h / 2 + 46);
      } else {
        c.font = '700 ' + (r === 12 ? 96 : 78) + 'px "Segoe UI Symbol", "DejaVu Sans", sans-serif'; c.fillText(SU[s], x + w / 2 + 12, y + h / 2 + 10);
      }
      c.save(); c.translate(x + w - 30, y + h - 32); c.rotate(Math.PI); c.font = '800 44px Georgia, serif'; c.fillText(RK[r], 0, 0); c.restore();
    }
    t.update(); t.anisotropicFilteringLevel = 8;
    const m = new B.un('ca_cards', scene);
    m.albedoTexture = t; m.emissiveTexture = t; m.emissiveColor = new B.Ie(0.32, 0.32, 0.32);
    m.roughness = 0.55; m.metallic = 0; m.backFaceCulling = true;
    return m;
  }
  // le rectangle de texture d'une carte (52 = le dos)
  const cardUV = n => { const col = n % 13, row = Math.floor(n / 13); return [(col * CW + 4) / 2048, 1 - (row * CH + CH - 4) / 1024, (col * CW + CW - 4) / 2048, 1 - (row * CH + 4) / 1024]; };


  /* ------------------------------------------------ les enseignes du casino : une texture à nous ---- */
  // (on ne prend pas de place dans celle des enseignes de la ville) ; dehors, une copie du matériau, toujours visible
  const CPAGES = [];
  function cpage() {
    const W = 2048, H = 1024, t = new B.zo('ca_signs' + CPAGES.length + 'T', { width: W, height: H }, scene, true), c = t.getContext();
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
  // (pas de clone : un clone de matériau copie aussi sa texture, et la copie d'une texture dessinée reste vide,
  //  jamais « prête » — la scène attendrait sans fin) ; un matériau neuf sur la même texture
  const OUT = m => { if (!m.caOutM) { const c = glow(m.name.replace(/^ca_/, '') + '_out', { tex: m.emissiveTexture, out: true }); m.caOutM = c; } return m.caOutM; };

  /* ------------------------------------------------ les symboles des machines à sous ------------- */
  function drawSym(c, sym, x, y, s) {
    c.save(); c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (sym === '7') { c.fillStyle = '#d50000'; c.strokeStyle = '#ffd54f'; c.lineWidth = s * 0.05; c.font = '900 ' + Math.round(s * 0.95) + 'px Georgia, serif'; c.strokeText('7', 0, s * 0.04); c.fillText('7', 0, s * 0.04); }
    else if (sym === 'bar') { c.fillStyle = '#111'; rr(c, -s * 0.46, -s * 0.2, s * 0.92, s * 0.4, s * 0.06); c.fill(); c.fillStyle = '#ffd54f'; c.font = '900 ' + Math.round(s * 0.3) + 'px system-ui, sans-serif'; c.fillText('BAR', 0, s * 0.02); }
    else if (sym === 'cerise') {
      c.strokeStyle = '#2e7d32'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(-s * 0.18, s * 0.1); c.quadraticCurveTo(-s * 0.05, -s * 0.35, s * 0.12, -s * 0.38); c.moveTo(s * 0.2, s * 0.14); c.quadraticCurveTo(s * 0.15, -s * 0.2, s * 0.12, -s * 0.38); c.stroke();
      c.fillStyle = '#d50000'; for (const [dx, dy] of [[-0.2, 0.2], [0.2, 0.24]]) { c.beginPath(); c.arc(dx * s, dy * s, s * 0.17, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(-s * 0.25, s * 0.14, s * 0.04, 0, Math.PI * 2); c.fill();
    } else if (sym === 'cloche') {
      c.fillStyle = '#ffc107'; c.beginPath(); c.moveTo(-s * 0.34, s * 0.25); c.quadraticCurveTo(-s * 0.3, -s * 0.35, 0, -s * 0.36); c.quadraticCurveTo(s * 0.3, -s * 0.35, s * 0.34, s * 0.25); c.closePath(); c.fill();
      c.fillStyle = '#ff8f00'; c.fillRect(-s * 0.38, s * 0.22, s * 0.76, s * 0.08); c.beginPath(); c.arc(0, s * 0.34, s * 0.07, 0, Math.PI * 2); c.fill();
    } else if (sym === 'citron') {
      c.fillStyle = '#fdd835'; c.beginPath(); c.ellipse(0, 0, s * 0.36, s * 0.26, -0.3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f9a825'; c.beginPath(); c.ellipse(s * 0.3, -s * 0.12, s * 0.07, s * 0.05, -0.3, 0, Math.PI * 2); c.fill();
    } else if (sym === 'trefle') clover(c, 0, -s * 0.06, s * 0.36, '#2e7d32');
    c.restore();
  }
  // l'écran d'une machine (au repos : trois symboles, le nom du jeu, « 1 à 20 $ »)
  function slotScreen(c, w, h, th, syms) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.a); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = th.b; c.textAlign = 'center'; c.textBaseline = 'middle'; K.fit(c, th.name.toUpperCase(), w * 0.9, Math.round(h * 0.13), 900, 'Georgia, serif'); c.fillText(th.name.toUpperCase(), w / 2, h * 0.1);
    const rw = w * 0.27, rh = h * 0.5, y0 = h * 0.22;
    for (let k = 0; k < 3; k++) {
      const x = w * 0.07 + k * (rw + w * 0.03);
      c.fillStyle = '#fafafa'; rr(c, x, y0, rw, rh, 8); c.fill();
      drawSym(c, syms[k], x + rw / 2, y0 + rh / 2, rw * 0.95);
    }
    c.strokeStyle = '#ff1744'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.04, y0 + rh / 2); c.lineTo(w * 0.96, y0 + rh / 2); c.stroke();
    c.fillStyle = th.b; K.fit(c, 'MISE 1 À 20 $ · CRÉDITS = JETONS', w * 0.9, Math.round(h * 0.08), 700); c.fillText('MISE 1 À 20 $ · CRÉDITS = JETONS', w / 2, h * 0.86);
  }

  /* ------------------------------------------------ le mobilier ----------------------------------- */
  function chair(cu, cw, a, m, high) {
    const F = PB.F, f = [Math.sin(a), Math.cos(a)], sh = high ? 0.62 : 0.44;
    gCyl(M.black, cu, cw, F, F + 0.025, 0.2, 0.19, 12);
    gCyl(M.chrome, cu, cw, F + 0.03, F + sh, 0.03, 0.03, 8, { top: false });
    gBox(m || M.leatherRed, cu, cw, a, 0.23, 0.23, F + sh, F + sh + 0.08, { t: 0.5 });
    if (!high) gBox(m || M.leatherRed, cu - f[0] * 0.21, cw - f[1] * 0.21, a, 0.22, 0.035, F + sh + 0.08, F + 1.0, { t: 0.5 });
    else gBox(M.chrome, cu, cw, a, 0.2, 0.02, F + 0.26, F + 0.29);          // le repose-pieds
  }
  const faceTo = (u, w, tu, tw) => Math.atan2(tu - u, tw - w);
  // le blackjack : un demi-disque (bord droit côté croupier, à +w), la bordure capitonnée, le sabot, les jetons de la banque
  function bjTable(T) {
    const F = PB.F, R = BJ_R, top = F + BJ_TOP, tu = T.u, tw = T.w, N = 24;
    gCyl(M.black, tu, tw - 0.45, F, F + 0.05, 0.36, 0.36, 16);
    gCyl(M.black, tu, tw - 0.45, F + 0.05, top - 0.08, 0.1, 0.1, 10, { top: false });
    const arc = []; for (let i = 0; i <= N; i++) { const t = -Math.PI / 2 + Math.PI * i / N; arc.push([R * Math.sin(t), -R * Math.cos(t)]); }
    gFan(M.bjFelt, tu, tw, top, arc, (du, dw) => [0.5 + du / (2 * R), 1 + dw / R]);
    gFan(M.wood, tu, tw, top - 0.1, arc, () => [0.5, 0.5], true);
    for (let i = 0; i < N; i++) {                         // la bordure capitonnée et la ceinture en bois
      const t0 = -Math.PI / 2 + Math.PI * i / N, t1 = t0 + Math.PI / N, tm = (t0 + t1) / 2, len = (R + 0.08) * Math.PI / N + 0.012;
      const cu = tu + (R + 0.07) * Math.sin(tm), cw = tw - (R + 0.07) * Math.cos(tm), a = Math.atan2(Math.cos(tm), Math.sin(tm)) - Math.PI / 2;
      gBox(M.rail, cu, cw, a, len / 2, 0.085, top - 0.03, top + 0.07, { t: 0.4 });
      gBox(M.wood, tu + (R + 0.01) * Math.sin(tm), tw - (R + 0.01) * Math.cos(tm), a, (R + 0.01) * Math.PI / N / 2 + 0.01, 0.02, top - 0.12, top - 0.03, { t: 0.4 });
    }
    gBox(M.wood, tu, tw + 0.03, 0, R + 0.16, 0.03, top - 0.12, top + 0.03, { t: 0.5 });
    // la banque (les jetons du croupier), le sabot, la défausse, la plaque des mises
    gBox(M.black, tu, tw - 0.13, 0, 0.42, 0.09, top, top + 0.025);
    CHIP_COLORS.forEach((cc, k) => { for (let j = 0; j < 2; j++) gCyl(M.chip[cc[0]], tu - 0.36 + (k * 2 + j) * 0.08, tw - 0.13, top + 0.025, top + 0.06 + 0.012 * ((k + j) % 3), 0.026, 0.026, 10); });
    gBox(M.black, tu + 0.74, tw - 0.2, 0.35, 0.085, 0.17, top, top + 0.11);
    gBox(M.cards, tu + 0.74, tw - 0.2, 0.35, 0.06, 0.12, top + 0.11, top + 0.112, { uvTop: [[cardUV(52)[0], cardUV(52)[1]], [cardUV(52)[2], cardUV(52)[1]], [cardUV(52)[2], cardUV(52)[3]], [cardUV(52)[0], cardUV(52)[3]]], skip: 'fklrb' });
    gBox(M.black, tu - 0.76, tw - 0.18, -0.35, 0.06, 0.09, top, top + 0.09);
    const lim = catlas(256, 128, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4b85a'; c.lineWidth = 5; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#ffe08a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 34px Georgia, serif'; c.fillText('BLACKJACK', w / 2, h * 0.34); c.font = '700 28px system-ui, sans-serif'; c.fillText('Mise 10 $ – 500 $', w / 2, h * 0.72); });
    gPlane(csgn(lim), tu - 0.5, top + 0.08, tw - 0.06, 0, -1, 0.22, 0.11, lim);
    K.lcol(PB, tu - R - 0.12, F, tw - R - 0.12, tu + R + 0.12, top + 0.07, tw + 0.06);
    for (let k = 0; k < 5; k++) { const s = bjSeat(T, k); chair(s.u, s.w, faceTo(s.u, s.w, tu, tw - 0.35)); }
  }
  function bjSeat(T, k) { const t = (2 - k) * Math.PI / 6; return { u: T.u + BJ_SEAT * Math.sin(t), w: T.w - BJ_SEAT * Math.cos(t), bu: T.u + 0.81 * Math.sin(t), bw: T.w - 0.81 * Math.cos(t), a: t }; }
  // le poker : un ovale, la bordure capitonnée, la lampe au-dessus
  function pkPos(T, i, off) { const f = PK_ANG[i]; return { u: T.u + (PK_A + off) * Math.sin(f), w: T.w + (PK_B + off) * Math.cos(f) }; }
  function pkTable(T) {
    const F = PB.F, top = F + PK_TOP, N = 36, out = [];
    for (let i = 0; i < N; i++) { const f = i / N * Math.PI * 2; out.push([PK_A * Math.sin(f), PK_B * Math.cos(f)]); }
    gFan(M.pkFelt, T.u, T.w, top, out, (du, dw) => [0.5 - du / (2 * PK_A), 0.5 - dw / (2 * PK_B)]);
    gFan(M.wood, T.u, T.w, top - 0.1, out, () => [0.5, 0.5], true);
    for (let i = 0; i < N; i++) {
      const f0 = i / N * Math.PI * 2, f1 = (i + 1) / N * Math.PI * 2;
      const p0 = [(PK_A + 0.08) * Math.sin(f0), (PK_B + 0.08) * Math.cos(f0)], p1 = [(PK_A + 0.08) * Math.sin(f1), (PK_B + 0.08) * Math.cos(f1)];
      const cu = T.u + (p0[0] + p1[0]) / 2, cw = T.w + (p0[1] + p1[1]) / 2, a = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) - Math.PI / 2, len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.012;
      gBox(M.rail, cu, cw, a, len / 2, 0.09, top - 0.03, top + 0.075, { t: 0.4 });
      gBox(M.wood, T.u + (p0[0] + p1[0]) / 2 * 0.95, T.w + (p0[1] + p1[1]) / 2 * 0.95, a, len / 2, 0.02, top - 0.12, top - 0.03, { t: 0.4 });
    }
    for (const s of [-1, 1]) { gCyl(M.black, T.u + s * 0.75, T.w, F, F + 0.04, 0.3, 0.3, 14); gCyl(M.black, T.u + s * 0.75, T.w, F + 0.04, top - 0.1, 0.09, 0.09, 10, { top: false }); }
    K.lcol(PB, T.u - PK_A - 0.17, F, T.w - PK_B - 0.17, T.u + PK_A + 0.17, top + 0.075, T.w + PK_B + 0.17);
    for (let i = 0; i < 7; i++) { const p = pkPos(T, i, PK_SEAT); chair(p.u, p.w, faceTo(p.u, p.w, T.u, T.w)); }
    // le croupier (assis, côté entrée de la salle)
    const d = { u: T.u, w: T.w - PK_B - PK_SEAT };
    chair(d.u, d.w, 0);
    // la lampe
    gBox(M.black, T.u, T.w, 0, 1.05, 0.36, F + 2.3, F + 2.5, { t: 1 });
    gPoly(M.lamp, [[T.u - 1.0, F + 2.29, T.w - 0.32], [T.u + 1.0, F + 2.29, T.w - 0.32], [T.u + 1.0, F + 2.29, T.w + 0.32], [T.u - 1.0, F + 2.29, T.w + 0.32]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, -1, 0]);
    for (const s of [-1, 1]) gBox(M.brass, T.u + s * 0.8, T.w, 0, 0.012, 0.012, F + 2.5, LAY.H0 - 0.15);
    // la plaque de la table
    const lim = catlas(320, 128, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4b85a'; c.lineWidth = 5; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#ffe08a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 30px Georgia, serif'; c.fillText('NO LIMIT HOLD’EM', w / 2, h * 0.34); c.font = '700 26px system-ui, sans-serif'; c.fillText('Blinds 5 / 10 $ · cave 200 – 1 000 $', w / 2, h * 0.72); });
    gPlane(csgn(lim), T.u, top + 0.09, T.w - PK_B - 0.02, 0, -1, 0.3, 0.12, lim);
  }
  // une machine à sous
  function slotMachine(s, scr, topper) {
    const F = PB.F, f = s.face, a = f > 0 ? Math.PI / 2 : -Math.PI / 2;
    gBox(M.cabinet, s.u, s.w, a, 0.33, 0.32, F, F + 0.95, { t: 1 });
    gBox(M.cabinet, s.u - f * 0.05, s.w, a, 0.33, 0.27, F + 0.95, F + 1.86, { t: 1 });
    gBox(M.chrome, s.u + f * 0.3, s.w, a, 0.31, 0.05, F + 0.95, F + 0.99);
    gBox(M.gold, s.u - f * 0.05, s.w, a, 0.34, 0.28, F + 1.86, F + 1.9);
    gPlane(csgn(scr), s.u + f * 0.225, F + 1.4, s.w, f, 0, 0.52, 0.48, scr);
    gPlane(csgn(topper), s.u + f * 0.11, F + 2.06, s.w, f, 0, 0.62, 0.3, topper);
    gBox(M.cabinet, s.u - f * 0.07, s.w, a, 0.32, 0.17, F + 1.9, F + 2.22);
    for (let k = 0; k < 3; k++) gBox(k === 2 ? M.lampWarm : M.lamp, s.u + f * 0.33, s.w - 0.18 + k * 0.18, a, 0.05, 0.03, F + 0.99, F + 1.02);
    chair(s.su, s.w, f > 0 ? -Math.PI / 2 : Math.PI / 2, M.leatherRed, true);
    K.lcol(PB, s.u - 0.33, F, s.w - 0.34, s.u + 0.33, F + 1.95, s.w + 0.34);
  }
  // un disque lumineux tourné vers le bas (spots du plafond, dessous de la marquise)
  function disc(m, cu, cw, y, r, seg) {
    const out = []; seg = seg || 10;
    for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; out.push([Math.sin(a) * r, Math.cos(a) * r]); }
    gFan(m, cu, cw, y, out, (du, dw) => [0.5 + du / (2 * r), 0.5 + dw / (2 * r)], true);
  }
  // un lustre (anneau doré, pampilles lumineuses)
  function chandelier(cu, cw, r) {
    const yT = LAY.H0 - 0.15, y = yT - 1.5;
    gCyl(M.gold, cu, cw, y + 0.3, yT, 0.02, 0.02, 6, { top: false });
    gCyl(M.gold, cu, cw, y + 0.05, y + 0.12, r, r, 24);
    gCyl(M.gold, cu, cw, y - 0.25, y + 0.3, 0.06, 0.16, 12);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; gCyl(M.lamp, cu + Math.sin(a) * r, cw + Math.cos(a) * r, y - 0.18, y + 0.05, 0.015, 0.035, 6); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; gCyl(M.lampWarm, cu + Math.sin(a) * r * 0.55, cw + Math.cos(a) * r * 0.55, y - 0.3, y - 0.02, 0.012, 0.03, 6); }
    gCyl(M.lamp, cu, cw, y - 0.45, y - 0.2, 0.01, 0.07, 10);
  }
  function column(cu, cw) {
    const F = PB.F;
    gBox(M.gold, cu, cw, 0, 0.38, 0.38, F, F + 0.18);
    gCyl(M.marbleW, cu, cw, F + 0.18, LAY.H0 - 0.7, 0.3, 0.3, 20, { top: false });
    gBox(M.gold, cu, cw, 0, 0.4, 0.4, LAY.H0 - 0.7, LAY.H0 - 0.5);
    gCyl(M.gold, cu, cw, F + 1.2, F + 1.24, 0.31, 0.31, 20, { top: false });
    K.lcol(PB, cu - 0.38, F, cw - 0.38, cu + 0.38, LAY.H0, cw + 0.38);
  }
  // un poteau à cordon (laiton) ; et la corde rouge entre deux poteaux
  function post(cu, cw, m) { const F = PB.F; gCyl(m || M.brass, cu, cw, F, F + 0.03, 0.15, 0.15, 12); gCyl(m || M.brass, cu, cw, F + 0.03, F + 0.95, 0.025, 0.025, 8, { top: false }); gCyl(m || M.brass, cu, cw, F + 0.95, F + 1.0, 0.045, 0.03, 8); }
  function rope(u0, w0, u1, w1, m) {
    const F = PB.F, n = 6;
    for (let i = 0; i < n; i++) {
      const k0 = i / n, k1 = (i + 1) / n, s0 = 4 * k0 * (1 - k0), s1 = 4 * k1 * (1 - k1);
      const a = [u0 + (u1 - u0) * k0, F + 0.9 - 0.16 * s0, w0 + (w1 - w0) * k0], b = [u0 + (u1 - u0) * k1, F + 0.9 - 0.16 * s1, w0 + (w1 - w0) * k1];
      const dx = b[0] - a[0], dz = b[2] - a[2], an = Math.atan2(dx, dz);
      const hn = [Math.cos(an) * 0.018, -Math.sin(an) * 0.018];
      for (const [sgn, n2] of [[1, [Math.cos(an), 0, -Math.sin(an)]], [-1, [-Math.cos(an), 0, Math.sin(an)]]]) {
        gPoly(m || M.velvet, [[a[0] + hn[0] * sgn, a[1] - 0.02, a[2] + hn[1] * sgn], [b[0] + hn[0] * sgn, b[1] - 0.02, b[2] + hn[1] * sgn], [b[0] + hn[0] * sgn, b[1] + 0.02, b[2] + hn[1] * sgn], [a[0] + hn[0] * sgn, a[1] + 0.02, a[2] + hn[1] * sgn]], [[0, 0], [1, 0], [1, 1], [0, 1]], n2);
      }
      gPoly(m || M.velvet, [[a[0] - hn[0], a[1] + 0.02, a[2] - hn[1]], [b[0] - hn[0], b[1] + 0.02, b[2] - hn[1]], [b[0] + hn[0], b[1] + 0.02, b[2] + hn[1]], [a[0] + hn[0], a[1] + 0.02, a[2] + hn[1]]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 0]);
      gPoly(m || M.velvet, [[a[0] - hn[0], a[1] - 0.02, a[2] - hn[1]], [b[0] - hn[0], b[1] - 0.02, b[2] - hn[1]], [b[0] + hn[0], b[1] - 0.02, b[2] + hn[1]], [a[0] + hn[0], a[1] - 0.02, a[2] + hn[1]]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, -1, 0]);
    }
  }

  /* ------------------------------------------------ la construction (appelée par eco) ------------- */
  function build(b, k) {
    K = k; PB = b; B = k.kit || window.__kitB; scene = B.scene; V = B.S;
    const F = b.F, U = LAY.U, D = LAY.D, H0 = LAY.H0;
    b.du0 = LAY.du0; b.du1 = LAY.du1; b.H0 = H0;
    textures();
    // la coque d'eco : sol de marbre, murs, porte vitrée, étages (façade sombre), toit
    K.shell(b, { floor: K.MAT.marble, floorT: 3, int: M.wall, doorH: LAY.doorH, windows: [{ a: 12.6, b: 16.9, bottom: 0.55, top: 3.4 }, { a: 23.1, b: 27.4, bottom: 0.55, top: 3.4 }] });
    K.lampsOut(b);
    outside(b);
    interior(b);
    catlasDone();
    gFinish('casino');
    people(b);
    spots(b);
    dyn.init();
    console.log('fusion casino : ' + G.meshes.length + ' + ' + G.out.length + ' maillages, ' + SLOTS.length + ' machines, ' + b.spots.length + ' endroits');
  }

  /* --- dehors --- */
  function outside(b) {
    const F = b.F, P = b.P;
    const goldO = std('goldOut', { color: '#d4a93a', rough: 0.25, metal: 1, emi: 0.1, out: true });
    const blackO = std('blackOut', { color: '#121214', rough: 0.35, metal: 0.3, emi: 0.02, out: true });
    const redO = std('redCarpet', { tex: tex('redCarpet', 128, 512, (c, W, H) => { c.fillStyle = '#9b0f1e'; c.fillRect(0, 0, W, H); K.speckle(c, W, H, ['#860c19', '#ad1424'], 900, 1, 2, 0.4); c.fillStyle = '#d4a93a'; c.fillRect(6, 0, 6, H); c.fillRect(W - 12, 0, 6, H); }), rough: 0.95, emi: 0.04, out: true });
    const brassO = std('brassOut', { color: '#b8913a', rough: 0.3, metal: 1, emi: 0.06, out: true });
    const velvetO = std('velvetOut', { color: '#8d1020', rough: 0.9, emi: 0.05, out: true });
    const leafO = std('leafOut', { color: '#2f5f2a', rough: 0.85, emi: 0.03, out: true });
    const potO = std('potOut', { color: '#1d1d1f', rough: 0.5, emi: 0.02, out: true });
    const lampO = glow('lampOut', { color: '#fff1cf', out: true });
    // le tapis rouge, du trottoir à la porte, et ses cordons
    gBox(redO, 20, -P / 2 - 0.05, 0, 1.7, P / 2 - 0.05, 0, F + 0.014, { t: 1, skip: 'b', uvTop: [[0, 0], [1, 0], [1, P / 3], [0, P / 3]] });
    for (const u of [17.9, 22.1]) {
      for (let w = -1.2; w > -P + 0.4; w -= 1.6) post(u, w, brassO);
      for (let w = -1.2; w - 1.6 > -P + 0.4; w -= 1.6) rope(u, w, u, w - 1.6, velvetO);
    }
    // la marquise : dalle, bandeau doré à ampoules, dessous lumineux, deux colonnes
    const m0 = 13.2, m1 = 26.8, d = -P + 0.6, yb = 4.25, yt = 4.6;
    gBox(blackO, 20, d / 2, 0, (m1 - m0) / 2, -d / 2, yb, yt, { t: 2 });
    gBox(goldO, 20, d - 0.05, 0, (m1 - m0) / 2 + 0.05, 0.06, yb - 0.3, yt + 0.1, { t: 1 });
    gPlane(M.bulbs, 20, 4.05, d - 0.12, 0, -1, m1 - m0, 0.16, [0, 0, (m1 - m0) / 0.7, 1]);
    for (let u = m0 + 0.8; u < m1 - 0.5; u += 1.35) for (let w = d + 0.7; w < -0.4; w += 1.3) disc(lampO, u, w, yb - 0.01, 0.09, 8);
    for (const u of [m0 + 0.45, m1 - 0.45]) { gCyl(goldO, u, d + 0.4, F, F + 0.08, 0.28, 0.28, 16); gCyl(goldO, u, d + 0.4, F + 0.08, yb, 0.16, 0.16, 16, { top: false }); K.lcol(b, u - 0.2, F, d + 0.2, u + 0.2, yb, d + 0.6); }
    // le nom sur le bandeau de la marquise (des deux côtés)
    const name = catlas(768, 96, (c, w, h) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd56b'; c.textAlign = 'center'; c.textBaseline = 'middle'; K.fit(c, 'LE TRÈFLE D’OR · CASINO · OUVERT 24 H / 24', w * 0.94, 48, 800, 'Georgia, serif'); c.fillText('LE TRÈFLE D’OR · CASINO · OUVERT 24 H / 24', w / 2, h * 0.55); });
    gPlane(OUT(csgn(name)), 20, 4.4, d - 0.12, 0, -1, (m1 - m0) - 0.6, 0.36, name);
    // la grande enseigne « CASINO » sur la façade (au-dessus de la marquise), et le trèfle
    const big = catlas(1024, 256, (c, w, h) => {
      c.fillStyle = '#060607'; c.fillRect(0, 0, w, h);
      for (let x = 13; x < w; x += 26) for (const y of [10, h - 10]) { c.fillStyle = '#ffe9a6'; c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill(); }
      for (let y = 36; y < h - 26; y += 26) for (const x of [10, w - 10]) { c.fillStyle = '#ffe9a6'; c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill(); }
      const g = c.createLinearGradient(0, h * 0.15, 0, h * 0.75); g.addColorStop(0, '#fff3c0'); g.addColorStop(0.5, '#ffc93a'); g.addColorStop(1, '#c98a12');
      c.fillStyle = g; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + Math.round(h * 0.58) + 'px Georgia, serif'; c.fillText('CASINO', w / 2 + w * 0.07, h * 0.5);
      clover(c, w * 0.13, h * 0.48, h * 0.3, '#2fbf5a');
    });
    gPlane(OUT(csgn(big)), 20, 9.0, -0.1, 0, -1, 13.6, 3.4, big);
    gBox(blackO, 20, -0.04, 0, 7.0, 0.04, 7.2, 10.8, { skip: 'k' });
    // l'enseigne en drapeau (à gauche, perpendiculaire à la façade), lisible des deux sens de la route
    const blade = catlas(160, 800, (c, w, h) => {
      c.fillStyle = '#060607'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffd56b'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#ffd56b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + Math.round(w * 0.66) + 'px Georgia, serif';
      'CASINO'.split('').forEach((ch, i) => c.fillText(ch, w / 2, h * 0.11 + i * h * 0.149));
    });
    for (const sgnU of [-1, 1]) gPlane(OUT(csgn(blade)), 1.4 + sgnU * 0.06, 8.4, -1.0, sgnU, 0, 1.5, 7.2, blade);
    gBox(blackO, 1.4, -1.0, 0, 0.05, 0.78, 4.75, 12.05);
    // le voiturier : son pupitre au bord du trottoir
    gBox(blackO, 27.4, -P + 1.0, 0, 0.3, 0.22, F, F + 1.1, { col: true });
    const vlt = catlas(256, 96, (c, w, h) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd56b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 40px Georgia, serif'; c.fillText('VOITURIER', w / 2, h / 2); });
    gPlane(OUT(csgn(vlt)), 27.4, F + 0.82, -P + 0.77, 0, -1, 0.56, 0.21, vlt);
    // des jardinières (buis taillés en boule) de part et d'autre de l'entrée
    for (const u of [10.4, 29.6]) for (const w of [-1.3, -4.4]) {
      gBox(potO, u, w, 0, 0.45, 0.45, F, F + 0.7, { col: true, t: 1 });
      gCyl(leafO, u, w, F + 0.7, F + 1.05, 0.4, 0.42, 10);
      gCyl(leafO, u, w, F + 1.05, F + 1.35, 0.42, 0.25, 10);
    }
    // les règles et les horaires sur le mur, à droite de la porte
    const rules = catlas(420, 300, (c, w, h) => {
      c.fillStyle = '#0d0d0e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4b85a'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#ffe08a'; c.textAlign = 'center'; c.font = '800 30px Georgia, serif'; c.fillText('CASINO LE TRÈFLE D’OR', w / 2, 46);
      c.fillStyle = '#f0e6c8'; c.font = '600 21px system-ui, sans-serif';
      ['Ouvert tous les jours, 24 h / 24', 'Réservé aux plus de 18 ans', 'Pièce d’identité obligatoire', 'Tenue correcte exigée', 'Les armes sont interdites'].forEach((t, i) => c.fillText(t, w / 2, 98 + i * 36));
    });
    gPlane(OUT(csgn(rules)), 28.3, F + 1.65, -0.11, 0, -1, 0.84, 0.6, rules);
  }

  /* --- dedans --- */
  function interior(b) {
    const F = b.F, U = LAY.U, D = LAY.D, H0 = LAY.H0, IU0 = 0.3, IU1 = U - 0.3, IW1 = D - 0.3, CY = H0 - 0.15;
    // la moquette (salle de jeux, salle de cartes, salon) ; le hall reste en marbre
    gBox(M.carpet, U / 2, (LAY.lobby + IW1) / 2, 0, (IU1 - IU0) / 2, (IW1 - LAY.lobby) / 2, F, F + 0.012, { t: 2.6, skip: 'b' });
    gBox(M.gold, U / 2, LAY.lobby, 0, (IU1 - IU0) / 2, 0.03, F, F + 0.016, { skip: 'b' });
    // le plafond à caissons, des spots
    gPoly(M.ceil, [[IU0, CY, 0.3], [IU1, CY, 0.3], [IU1, CY, IW1], [IU0, CY, IW1]], [[0, 0], [(IU1 - IU0) / 2.5, 0], [(IU1 - IU0) / 2.5, (IW1 - 0.3) / 2.5], [0, (IW1 - 0.3) / 2.5]], [0, -1, 0]);
    for (let u = 2.5; u < U - 1; u += 5) for (let w = 2.5; w < D - 1; w += 5) disc(M.lamp, u, w, CY - 0.01, 0.12, 10);
    chandelier(13.5, 12.0, 0.9); chandelier(26.5, 12.0, 0.9); chandelier(20.4, 18.2, 1.05); chandelier(20, 3.2, 0.8);
    // les colonnes
    for (const [u, w] of [[9.6, 8.4], [30.4, 8.4], [9.6, 21.6], [30.4, 21.6]]) column(u, w);
    // ---- le contrôle à l'entrée : pupitre du vigile, cordons
    gBox(M.wood, 25.0, 2.3, 0, 0.8, 0.32, F, F + 1.08, { col: true, t: 1 });
    gBox(M.marbleW, 25.0, 2.3, 0, 0.84, 0.36, F + 1.08, F + 1.12, { t: 1 });
    for (const u of [17.6, 22.4]) { for (let w = 1.0; w <= 5.2; w += 1.4) post(u, w); for (let w = 1.0; w + 1.4 <= 5.3; w += 1.4) rope(u, w, u, w + 1.4); }
    // la plaque « Jouer comporte des risques » (le vrai message des casinos français) et l'interdiction aux mineurs
    const risk = catlas(520, 300, (c, w, h) => {
      c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, w, h); c.strokeStyle = '#333'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#111'; c.textAlign = 'center'; c.font = '900 34px system-ui, sans-serif'; c.fillText('JOUER COMPORTE', w / 2, 54); c.fillText('DES RISQUES', w / 2, 94);
      c.font = '600 22px system-ui, sans-serif'; c.fillText('endettement, isolement, dépendance.', w / 2, 140);
      c.fillText('Pour être aidé, appelez le', w / 2, 184); c.font = '900 34px system-ui, sans-serif'; c.fillText('09 74 75 13 13', w / 2, 228);
      c.font = '600 18px system-ui, sans-serif'; c.fillText('(appel non surtaxé)', w / 2, 266);
    });
    gPlane(csgn(risk), 10.4, F + 1.75, 0.31, 0, 1, 0.9, 0.52, risk);
    const minors = catlas(300, 300, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c62828'; c.lineWidth = 22; c.beginPath(); c.arc(w / 2, h / 2, 120, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 110px system-ui, sans-serif'; c.fillText('-18', w / 2, h / 2 + 6); });
    gPlane(csgn(minors), 11.65, F + 1.75, 0.31, 0, 1, 0.4, 0.4, minors);
    // ---- la caisse : comptoir, vitres, grille, mur du fond, panneau
    const cg = LAY.cage;
    gBox(M.wood, cg.u0 + 0.35, (0.8 + 6.6) / 2, 0, 0.35, 2.9, F, F + 1.08, { col: true, t: 1 });
    gBox(M.marbleW, cg.u0 + 0.35, (0.8 + 6.6) / 2, 0, 0.42, 2.92, F + 1.08, F + 1.13, { t: 1 });
    for (let w = 0.9; w < 6.5; w += 1.4) gBox(M.glassBar, cg.u0 + 0.36, w + 0.65, 0, 0.012, 0.62, F + 1.38, F + 2.55);
    for (let w = 0.8; w <= 6.61; w += 0.18) gBox(M.brass, cg.u0 + 0.36, w, 0, 0.012, 0.012, F + 2.55, F + 3.1);
    gBox(M.brass, cg.u0 + 0.36, 3.7, 0, 0.02, 2.92, F + 3.1, F + 3.16);
    K.lcol(b, cg.u0, F + 1.1, 0.8, cg.u0 + 0.7, F + 3.2, 6.6);
    gBox(M.wall, (cg.u0 + cg.u1) / 2 + 0.05, cg.w1, 0, (cg.u1 - cg.u0) / 2 + 0.05, 0.12, F, CY, { col: true, t: 2.4 });
    gBox(M.wood, cg.u0 + 0.35, 0.55, 0, 0.35, 0.25, F, F + 3.16, { col: true });
    gBox(M.wood, cg.u0 + 0.35, 6.85, 0, 0.35, 0.15, F, F + 3.16, { col: true });
    const cash = catlas(700, 150, (c, w, h) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4b85a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#ffd56b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 64px Georgia, serif'; c.fillText('CAISSE · CHANGE', w / 2, h * 0.42); c.font = '600 26px system-ui, sans-serif'; c.fillText('Jetons · paiement des gains · liquide ou carte', w / 2, h * 0.78); });
    gPlane(csgn(cash), cg.u0 + 0.3, F + 3.65, 3.7, -1, 0, 3.0, 0.64, cash);
    // derrière le comptoir : les casiers à jetons
    gBox(M.wood, cg.u1 - 0.3, 3.7, 0, 0.3, 2.4, F, F + 1.9, { col: true, t: 1 });
    CHIP_COLORS.forEach((cc, k) => { for (let j = 0; j < 9; j++) gCyl(M.chip[cc[0]], cg.u1 - 0.62, 1.6 + j * 0.45, F + 0.9 + k * 0.18, F + 0.98 + k * 0.18, 0.045, 0.045, 10); });
    // ---- le bar : étagères lumineuses, comptoir, repose-pieds, tabourets, enseigne
    const br = LAY.bar;
    gBox(M.wood, 0.55, (br.w0 + br.w1) / 2, 0, 0.25, (br.w1 - br.w0) / 2, F, F + 1.0, { col: true, t: 1 });
    gPlane(M.bottles, 0.71, F + 2.0, (br.w0 + br.w1) / 2, 1, 0, br.w1 - br.w0, 1.6, [0, 0, 2, 1]);
    gBox(M.wood, br.cu + 0.37, (br.w0 + br.w1) / 2, 0, 0.37, (br.w1 - br.w0) / 2, F, F + 1.06, { col: true, t: 1 });
    gBox(M.marbleW, br.cu + 0.37, (br.w0 + br.w1) / 2, 0, 0.44, (br.w1 - br.w0) / 2 + 0.06, F + 1.06, F + 1.11, { t: 1 });
    gBox(M.brass, br.cu + 0.86, (br.w0 + br.w1) / 2, 0, 0.02, (br.w1 - br.w0) / 2, F + 0.18, F + 0.22);
    for (const w of [1.9, 3.0, 5.4, 6.5]) chair(br.cu + 1.25, w, -Math.PI / 2, M.leatherRed, true);
    const barS = catlas(512, 160, (c, w, h) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, w, h); c.shadowColor = '#ff4fa3'; c.shadowBlur = 18; c.fillStyle = '#ff7cc0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 92px Georgia, serif'; c.fillText('Bar', w * 0.36, h / 2); c.shadowColor = '#4fe3ff'; c.fillStyle = '#9ff0ff'; c.font = '700 40px Georgia, serif'; c.fillText('Le Trèfle', w * 0.72, h / 2); });
    gPlane(csgn(barS), 0.33, F + 3.4, (br.w0 + br.w1) / 2, 1, 0, 2.6, 0.8, barS);
    // ---- les tables
    LAY.bj.forEach(bjTable);
    rouTable();
    LAY.pk.forEach(pkTable);
    // ---- la salle de cartes : la cloison vitrée (avec l'ouverture), le mur du salon, l'enseigne
    const rm = LAY.room, w0 = rm.w0;
    for (const [a0, a1] of [[rm.u0, rm.door[0]], [rm.door[1], IU1]]) {
      gBox(M.glassBar, (a0 + a1) / 2, w0, 0, (a1 - a0) / 2, 0.02, F + 0.9, CY);
      gBox(M.wood, (a0 + a1) / 2, w0, 0, (a1 - a0) / 2, 0.08, F, F + 0.9, { col: true, t: 1 });
      for (let u = a0; u <= a1 + 0.01; u += Math.max(0.5, (a1 - a0) / Math.max(1, Math.round((a1 - a0) / 2.2)))) gBox(M.gold, u, w0, 0, 0.035, 0.05, F + 0.9, CY);
      K.lcol(b, a0, F, w0 - 0.1, a1, CY, w0 + 0.1);
    }
    gBox(M.gold, (rm.door[0] + rm.door[1]) / 2, w0, 0, (rm.door[1] - rm.door[0]) / 2 + 0.05, 0.06, F + 2.9, F + 3.0);
    gBox(M.glassBar, (rm.door[0] + rm.door[1]) / 2, w0, 0, (rm.door[1] - rm.door[0]) / 2, 0.02, F + 3.0, CY);
    gBox(M.wall, rm.u0, (w0 + IW1) / 2, 0, 0.1, (IW1 - w0) / 2, F, CY, { col: true, t: 2.4 });
    const room = catlas(900, 150, (c, w, h) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4b85a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#ffd56b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 70px Georgia, serif'; c.fillText('♠ SALLE DE CARTES ♥', w / 2, h * 0.42); c.font = '600 28px system-ui, sans-serif'; c.fillText('Poker · Texas hold’em no limit · cash game', w / 2, h * 0.8); });
    gPlane(csgn(room), (rm.door[0] + rm.door[1]) / 2, F + 3.55, w0 - 0.05, 0, -1, 3.6, 0.6, room);
    // le tableau des tables de poker, au mur du fond
    const board = catlas(600, 400, (c, w, h) => {
      c.fillStyle = '#101418'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd56b'; c.textAlign = 'left'; c.font = '800 34px system-ui, sans-serif'; c.fillText('TABLES EN COURS', 30, 50);
      c.font = '600 26px monospace'; c.fillStyle = '#e8f0f8';
      [['Table 1', 'NLHE 5/10', 'place libre'], ['Table 2', 'NLHE 25/50', 'privée'], ['Liste d’attente', '', '0']].forEach((r, i) => { c.fillText(r[0], 30, 120 + i * 70); c.fillText(r[1], 270, 120 + i * 70); c.fillText(r[2], 500, 120 + i * 70); });
      c.fillStyle = '#7fe08a'; c.font = '600 22px system-ui, sans-serif'; c.fillText('Tournoi du dimanche : 14 h · cave 100 $', 30, 360);
    });
    gPlane(csgn(board), 29.5, F + 2.4, IW1 - 0.02, 0, -1, 1.8, 1.2, board);
    // ---- les machines à sous (6 thèmes), l'enseigne suspendue
    const scrs = SLOT_THEMES.map((th, i) => catlas(256, 232, (c, w, h) => slotScreen(c, w, h, th, [['7', '7', '7'], ['cerise', 'citron', 'cerise'], ['bar', 'bar', 'trefle'], ['cloche', 'cerise', 'cloche'], ['bar', '7', 'bar'], ['trefle', 'cloche', 'citron']][i])));
    const tops = SLOT_THEMES.map(th => catlas(256, 124, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, th.a); g.addColorStop(0.5, th.b); g.addColorStop(1, th.a); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 4; c.textAlign = 'center'; c.textBaseline = 'middle'; K.fit(c, th.name, w * 0.9, 54, 900, 'Georgia, serif'); c.strokeText(th.name, w / 2, h / 2); c.fillText(th.name, w / 2, h / 2); }));
    SLOTS.forEach(s => { const k = SLOT_THEMES.indexOf(s.theme); s.scr = scrs[k]; slotMachine(s, scrs[k], tops[k]); });
    const slS = catlas(800, 140, (c, w, h) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff3d7f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 76px Georgia, serif'; c.fillText('MACHINES À SOUS', w / 2, h / 2 + 4); });
    for (const n of [1, -1]) gPlane(csgn(slS), 3.6, F + 3.4, 14.4 + n * 0.03, 0, n, 4.4, 0.77, slS);
    gBox(M.black, 3.6, 14.4, 0, 2.25, 0.02, F + 2.98, F + 3.82);
    for (const u of [1.6, 5.6]) gBox(M.brass, u, 14.4, 0, 0.01, 0.01, F + 3.82, CY);
    // ---- le salon (au fond à gauche) : canapés, plantes, télé, distributeur, toilettes
    K.sofaPair(b, 5.5, 28.6); K.sofaPair(b, 13.0, 28.6);
    for (const [u, w] of [[1.0, 24.4], [18.9, 24.4], [1.0, 33.0], [12.4, 33.0], [18.9, 33.0]]) K.plant(b, u, w);
    const tv = catlas(480, 270, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2e7d32'); g.addColorStop(1, '#1b5e20'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(20, 30, w - 40, h - 60); c.beginPath(); c.moveTo(w / 2, 30); c.lineTo(w / 2, h - 30); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 34, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 0, w, 26); c.fillStyle = '#fff'; c.font = '700 18px system-ui, sans-serif'; c.fillText('FC Néo Cité 2 – 1 Port Ardent · 78e', 12, 19);
    });
    gBox(M.black, 9.3, IW1 - 0.05, 0, 1.25, 0.05, F + 1.5, F + 2.9);
    gPlane(csgn(tv), 9.3, F + 2.2, IW1 - 0.105, 0, -1, 2.36, 1.3, tv);
    K.atm(b, 0.6, 21.0, 'r', 'Distributeur de billets (casino)');
    const wc = catlas(300, 120, (c, w, h) => { c.fillStyle = '#20262c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 40px system-ui, sans-serif'; c.fillText('Toilettes', w / 2, h / 2); });
    for (const u of [2.4, 16.4]) { gBox(M.wood, u, IW1 - 0.03, 0, 0.5, 0.04, F, F + 2.2); gPlane(csgn(wc), u, F + 2.45, IW1 - 0.08, 0, -1, 0.75, 0.3, wc); gBox(M.brass, u + 0.35, IW1 - 0.09, 0, 0.02, 0.03, F + 1.0, F + 1.08); }
    // le panneau « Privé » (la porte du personnel, derrière la caisse)
    const prv = catlas(240, 90, (c, w, h) => { c.fillStyle = '#3e2723'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe08a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 40px Georgia, serif'; c.fillText('PRIVÉ', w / 2, h / 2); });
    gBox(M.wood, 35.5, cg.w1 + 0.15, 0, 0.5, 0.04, F, F + 2.2);
    gPlane(csgn(prv), 35.5, F + 2.4, cg.w1 + 0.2, 0, 1, 0.6, 0.22, prv);
  }
  // la roulette : la table, le tableau, la roue (le cylindre tourne : voir dyn), le marqueur des derniers numéros
  function rouTable() {
    const F = PB.F, R = LAY.rou, top = F + 0.78;
    gBox(M.wood, (R.u0 + R.u1) / 2, (R.w0 + R.w1) / 2, 0, (R.u1 - R.u0) / 2, (R.w1 - R.w0) / 2, F, top - 0.01, { t: 1 });
    gPoly(M.rouFelt, [[R.lu0, top, R.w0 + 0.05], [R.lu1, top, R.w0 + 0.05], [R.lu1, top, R.w1 - 0.05], [R.lu0, top, R.w1 - 0.05]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 0]);
    gPoly(M.rail, [[R.u0, top - 0.005, R.w0], [R.lu0, top - 0.005, R.w0], [R.lu0, top - 0.005, R.w1], [R.u0, top - 0.005, R.w1]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 0]);
    for (const [cu, cw, hu, hw] of [[(R.u0 + R.u1) / 2, R.w0 - 0.04, (R.u1 - R.u0) / 2 + 0.08, 0.08], [(R.u0 + R.u1) / 2, R.w1 + 0.04, (R.u1 - R.u0) / 2 + 0.08, 0.08], [R.u1 + 0.04, (R.w0 + R.w1) / 2, 0.08, (R.w1 - R.w0) / 2], [R.u0 - 0.04, (R.w0 + R.w1) / 2, 0.08, (R.w1 - R.w0) / 2]]) gBox(M.rail, cu, cw, 0, hu, hw, top - 0.03, top + 0.06, { t: 0.4 });
    // la cuvette de la roue
    gCyl(M.wood, R.wu, R.ww, top - 0.01, top + 0.1, 0.52, 0.5, 32);
    gCyl(M.brass, R.wu, R.ww, top + 0.1, top + 0.128, 0.5, 0.505, 32, { top: false });
    K.lcol(PB, R.u0 - 0.12, F, R.w0 - 0.12, R.u1 + 0.12, top + 0.12, R.w1 + 0.12);
    // le marqueur (écran des derniers numéros), sur son pied
    gCyl(M.black, R.u1 + 0.35, R.w0 + 0.2, F, F + 0.03, 0.2, 0.2, 12);
    gCyl(M.chrome, R.u1 + 0.35, R.w0 + 0.2, F + 0.03, F + 1.5, 0.025, 0.025, 8, { top: false });
    gBox(M.black, R.u1 + 0.35, R.w0 + 0.22, 0, 0.2, 0.04, F + 1.48, F + 2.12);
    // quatre tabourets côté joueurs
    for (const u of [19.85, 20.6, 21.35, 22.1]) chair(u, R.w0 - 0.55, 0, M.leatherRed, true);
  }

  /* ------------------------------------------------ les gens : le personnel et les clients ------- */
  // (fusion/life.js) : des personnes debout (croupiers, caissière, barman, vigile, voiturier) et assises (joueurs)
  const FEW = PHONE || LOWQ;
  const GUESTS = [KIT('adam'), PAL('pnj_blond'), PAL('pnj_pull'), KIT('james'), KIT('pnj_femme'), KIT('lucia'), KIT('pnj_agent')];   // (pas le pilote en combinaison et casque)
  const NAMES = ['Marco', 'Sofia', 'Karim', 'Léa', 'Hugo', 'Nadia', 'Tom', 'Inès', 'Yanis', 'Chloé', 'Bastien', 'Amina', 'Victor', 'Zoé', 'Malik', 'Jade', 'Paul', 'Lina', 'Théo', 'Sarah', 'Enzo', 'Maya'];
  const ROU_STOOLS = [19.85, 20.6, 21.35, 22.1];          // les tabourets de la roulette (le joueur : le 3e)
  const ROU_ME = 2;
  // qui est assis où (les places des clients ne sont pas proposées au joueur)
  LAY.bj[0].npc = FEW ? [0] : [0, 3];
  LAY.bj[1].npc = FEW ? [] : [1, 4];
  const ROU_NPC = FEW ? [0] : [0, 3];
  const PK_AI = FEW ? [1, 3, 5] : [1, 2, 3, 5, 6];       // les adversaires de la table 1 (le joueur : la place 0)
  const PK2_NPC = FEW ? [] : [0, 2, 4, 6];
  const SLOT_NPC = FEW ? [4, 13] : [1, 4, 8, 13, 19];
  SLOT_NPC.forEach(i => { SLOTS[i].npc = true; });
  const POP = { main: null };
  function people(b) {
    const L0 = window.__fwLife; if (!L0 || !L0.addPops) return;
    const F = b.F, list = [];
    let gi = 0;
    const guest = () => GUESTS[(gi++) % GUESTS.length];
    const at = (url, u, w, lu, lw, o) => {
      const p = Lw(u, w), q = Lw(lu, lw);
      list.push(Object.assign({ url, x: p[0], z: p[1], y: F, h: 1.7 + Math.random() * 0.14, look: [q[0], q[1]] }, o || {}));
    };
    // le personnel
    LAY.bj.forEach((T, i) => { if (!FEW || !i) at(T.dealer, T.u, T.w + 0.5, T.u, T.w - 1, { h: 1.78, tag: 'dealer-' + T.id }); });
    const R = LAY.rou;
    at(KIT('pnj_femme'), R.wu + 0.3, R.w1 + 0.45, R.wu + 0.6, R.w0 - 1, { h: 1.76, tag: 'croupier' });
    LAY.pk.forEach((T, i) => { if (!FEW || !i) at(i ? KIT('james') : KIT('lucia'), T.u, T.w - PK_B - PK_SEAT, T.u, T.w, { sit: true, h: 1.72, tag: 'dealer-' + T.id }); });
    at(KIT('pnj_femme'), 32.4, 3.7, 29, 3.7, { h: 1.68, tag: 'caissiere' });
    if (!FEW) at(PAL('pnj_pull'), 1.75, 4.3, 5, 4.3, { h: 1.8, tag: 'barman' });
    at(KIT('pnj_agent'), 25.0, 3.3, 20, 0.4, { h: 1.86, tag: 'vigile' });
    if (!FEW) at(PAL('pnj_pilote'), 27.6, -P0(b) + 1.6, 27.6, -P0(b) - 4, { h: 1.78, tag: 'voiturier' });
    // les joueurs assis : blackjack, roulette, poker, machines, bar, salon
    LAY.bj.forEach(T => T.npc.forEach(k => { const s = bjSeat(T, k); at(guest(), s.u, s.w, T.u, T.w - 0.35, { sit: true, tag: T.id + '-' + k }); }));
    ROU_NPC.forEach(i => at(guest(), ROU_STOOLS[i], R.w0 - 0.55, ROU_STOOLS[i], R.w1, { sit: true, y: F + 0.17, tag: 'rou-' + i }));
    PK_AI.forEach(i => { const p = pkPos(LAY.pk[0], i, PK_SEAT); at(guest(), p.u, p.w, LAY.pk[0].u, LAY.pk[0].w, { sit: true, tag: 'pk1-' + i }); });
    PK2_NPC.forEach(i => { const p = pkPos(LAY.pk[1], i, PK_SEAT); at(guest(), p.u, p.w, LAY.pk[1].u, LAY.pk[1].w, { sit: true, tag: 'pk2-' + i }); });
    SLOT_NPC.forEach(i => { const s = SLOTS[i]; at(guest(), s.su, s.w, s.u, s.w, { sit: true, y: F + 0.17, tag: 'slot-' + i }); });
    if (!FEW) {
      for (const w of [1.9, 6.5]) at(guest(), LAY.bar.cu + 1.25, w, LAY.bar.cu, w, { sit: true, y: F + 0.17, tag: 'bar' });
      at(guest(), 5.5, 28.6 - 1.32, 5.5, 30, { sit: true, y: F - 0.02, tag: 'salon' });
      at(guest(), 13.0, 28.6 + 1.32, 13.0, 27, { sit: true, y: F - 0.02, tag: 'salon' });
    }
    const c = Lw(LAY.U / 2, LAY.D / 2);
    POP.main = { id: 'casino', c, act: 75, r: 20, standers: list };
    L0.addPops([POP.main]);
  }
  const P0 = b => b.P;
  // les personnes d'un groupe, par étiquette (pour les tests et pour faire réagir les adversaires)
  function personTagged(tag) { const P = POP.main; return P && P.people ? P.people.find(p => p.tag === tag) : null; }
  // dehors (loin de la porte), on ne dessine pas les gens du dedans
  function peopleVis(on) {
    const P = POP.main; if (!P || !P.people) return;
    for (const p of P.people) {
      const want = !on && p.tag !== 'voiturier';
      if (!!p.benched !== want) { p.benched = want; if (want && p.holder) p.holder.setEnabled(false); }
    }
  }

  /* ------------------------------------------------ les endroits (F) ------------------------------ */
  function spots(b) {
    K.spot(b, 'ca-caisse', 30.0, 3.7, '🎰 Caisse du casino : acheter ou rendre des jetons', () => cashier(), 1.5);
    K.spot(b, 'ca-bar', 4.55, 4.0, '🍹 Bar du casino : boissons et en-cas', () => barMenu(), 1.2);
    K.spot(b, 'ca-vigile', 23.6, 3.3, '🛡️ Vigile : le règlement du casino', () => rulesInfo(), 1.0);
    LAY.bj.forEach(T => { const s = bjSeat(T, 2); K.spot(b, 'ca-' + T.id, s.u, s.w - 0.25, '🃏 ' + T.name + ' : s’asseoir (mise 10 à 500 $)', () => sit('bj', T), 0.95); });
    K.spot(b, 'ca-rou', ROU_STOOLS[ROU_ME], LAY.rou.w0 - 0.8, '🎡 Roulette européenne : s’asseoir (jetons de 5 à 500 $)', () => sit('rou'), 0.9);
    const T = LAY.pk[0], p = pkPos(T, 0, PK_SEAT + 0.25);
    K.spot(b, 'ca-pk1', p.u, p.w, '♠️ Poker · table 1 : s’asseoir (Texas hold’em, blinds 5/10 $)', () => sit('pk', T), 0.95);
    const T2 = LAY.pk[1], p2 = pkPos(T2, 1, PK_SEAT + 0.3);
    K.spot(b, 'ca-pk2', p2.u, p2.w, '♠️ Poker · table 2 : partie privée', () => K.toast('♠️ Table 2 : partie privée (blinds 25/50 $), complète ce soir · la table 1 a une place libre'), 0.9);
    for (const s of SLOTS) if (!s.npc) K.spot(b, 'ca-slot' + s.i, s.su + s.face * 0.2, s.w, '🎰 Machine « ' + s.theme.name + ' » : jouer (2 à 20 $)', () => sit('slot', s), 0.42);
  }

  /* ------------------------------------------------ ce qui bouge en 3D ------------------------------ */
  // des maillages simples, faits à la main (cartes, jetons, roue), en coordonnées du monde
  function rawMesh(name, P, N, U, I, mat, upd) {
    const m = new B.Re(name, scene);
    m.setVerticesData('position', P, false); m.setVerticesData('normal', N, false); m.setVerticesData('uv', U, !!upd);
    m.setIndices(I); m.material = mat; m.isPickable = false;
    return m;
  }
  const CARD_W = 0.074, CARD_H = 0.104;        // un peu plus grandes que les vraies (63 × 88 mm), pour qu'on les lise
  const dyn = {
    cards: [], chipM: {}, chipList: [], chipDirty: true, tw: [], on: false,
    init() {
      try { this.chipMeshes(); } catch (e) { console.warn('fusion casino : jetons', e); }
      try { this.wheel(); } catch (e) { console.warn('fusion casino : roue', e); }
      try { this.marquee(); } catch (e) { console.warn('fusion casino : marqueur', e); }
      try { this.button(); } catch (e) { console.warn('fusion casino : bouton', e); }
    },
    // une carte : deux faces (la valeur dessus, le dos dessous) ; on la retourne en la faisant rouler sur son grand axe
    card(n, up) {
      let c = this.cards.find(k => !k.used);
      if (!c) {
        const w = CARD_W / 2, h = CARD_H / 2, e = 0.0004;
        const P = [-w, e, -h, w, e, -h, w, e, h, -w, e, h, -w, -e, -h, w, -e, -h, w, -e, h, -w, -e, h];
        const N = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0];
        const m = rawMesh('ca_card' + this.cards.length, P, N, new Array(16).fill(0), [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], M.cards, true);
        m.rotationQuaternion = null;
        c = { m, used: false };
        this.cards.push(c);
      }
      c.used = true; c.n = n; c.up = !!up; c.flip = up ? 0 : 1;
      const f = cardUV(n), b = cardUV(52);
      // la face (vue de dessus, le haut de la carte vers +z local) ; le dos (vu de dessous)
      c.m.updateVerticesData('uv', [f[0], f[1], f[2], f[1], f[2], f[3], f[0], f[3], b[2], b[1], b[0], b[1], b[0], b[3], b[2], b[3]]);
      c.m.setEnabled(true);
      return c;
    },
    // pose une carte (coordonnées locales u, w), tournée vers (fu, fw) ; t : durée du glissé depuis (from)
    place(c, u, w, y, fu, fw, from, t, delay) {
      const p = Lw(u, w), yaw = yawOf(fu, fw);
      c.to = [p[0], y, p[1]]; c.yaw = yaw;
      if (from && t) {
        const q = Lw(from[0], from[1]);
        c.from = [q[0], from[2], q[1]]; c.t = -(delay || 0); c.dur = t;
        c.m.position.set(c.from[0], c.from[1], c.from[2]);
        c.m.setEnabled(!(delay > 0));
      } else { c.from = null; c.m.position.set(c.to[0], c.to[1], c.to[2]); }
      c.m.rotation.set(0, yaw, c.flip * Math.PI);
      return c;
    },
    turn(c, up, t) { c.up = !!up; c.flipFrom = c.flip; c.flipTo = up ? 0 : 1; c.ft = 0; c.fdur = t || 0.35; },
    free(c) { if (!c) return; c.used = false; c.from = null; c.ft = null; c.m.setEnabled(false); },
    freeAll(list) { for (const c of list || []) this.free(c); },
    tick(dt) {
      for (const c of this.cards) {
        if (!c.used) continue;
        if (c.from) {
          c.t += dt;
          if (c.t < 0) continue;
          if (!c.m.isEnabled() && this.on) c.m.setEnabled(true);
          const k = smooth(c.t / c.dur), hop = Math.sin(Math.min(1, c.t / c.dur) * Math.PI) * 0.06;
          c.m.position.set(lerp(c.from[0], c.to[0], k), lerp(c.from[1], c.to[1], k) + hop, lerp(c.from[2], c.to[2], k));
          if (c.t >= c.dur) { c.from = null; c.m.position.set(c.to[0], c.to[1], c.to[2]); SND.card(); }
        }
        if (c.ft != null) {
          c.ft += dt;
          const k = smooth(c.ft / c.fdur);
          c.flip = lerp(c.flipFrom, c.flipTo, k);
          c.m.rotation.z = c.flip * Math.PI;
          c.m.position.y = (c.to ? c.to[1] : c.m.position.y) + Math.sin(k * Math.PI) * 0.045;
          if (c.ft >= c.fdur) { c.ft = null; c.flip = c.flipTo; c.m.rotation.z = c.flip * Math.PI; if (c.to) c.m.position.y = c.to[1]; SND.flip(); }
        }
      }
      if (this.chipDirty) this.chipsBuild();
      this.wheelTick(dt);
    },

    /* --- les jetons : un maillage par valeur, des milliers d'exemplaires (une seule image) --- */
    chipMeshes() {
      const seg = 20, r = 0.02, h = 0.0034, P = [], N = [], U = [], I = [];
      const v = (x, y, z, nx, ny, nz, s, t) => { P.push(x, y, z); N.push(nx, ny, nz); U.push(s, t); return P.length / 3 - 1; };
      // la tranche (les rayures du haut de la texture), le dessus et le dessous (le rond du milieu)
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1);
        const u0 = (i % 5) / 5, u1 = ((i % 5) + 1) / 5;
        const A = v(s0 * r, 0, c0 * r, s0, 0, c0, u0, 0.76), Bv = v(s1 * r, 0, c1 * r, s1, 0, c1, u1, 0.76), Cv = v(s1 * r, h, c1 * r, s1, 0, c1, u1, 0.99), D = v(s0 * r, h, c0 * r, s0, 0, c0, u0, 0.99);
        I.push(A, Cv, Bv, A, D, Cv);
        const ct = v(0, h, 0, 0, 1, 0, 0.5, 0.38), t0 = v(s0 * r, h, c0 * r, 0, 1, 0, 0.5 + s0 * 0.36, 0.38 + c0 * 0.36), t1 = v(s1 * r, h, c1 * r, 0, 1, 0, 0.5 + s1 * 0.36, 0.38 + c1 * 0.36);
        I.push(ct, t1, t0);
        const cb = v(0, 0, 0, 0, -1, 0, 0.5, 0.38), b0 = v(s0 * r, 0, c0 * r, 0, -1, 0, 0.5 + s0 * 0.36, 0.38 + c0 * 0.36), b1 = v(s1 * r, 0, c1 * r, 0, -1, 0, 0.5 + s1 * 0.36, 0.38 + c1 * 0.36);
        I.push(cb, b0, b1);
      }
      // (l'ordre des triangles : on vérifie avec la règle des quadrilatères d'eco, voir gPoly ; ici, vu de dehors)
      for (const [val] of CHIP_COLORS) {
        const m = rawMesh('ca_chips' + val, P, N, U, I, M.chip[val]);
        m.alwaysSelectAsActiveMesh = true; m.setEnabled(false);
        this.chipM[val] = { m, n: 0 };
      }
    },
    // la liste des piles : [{ u, w, v (valeur totale), small (petites coupures) }], refaite par les jeux
    chips(list) { this.chipList = list; this.chipDirty = true; },
    chipsBuild() {
      this.chipDirty = false;
      const by = {}; for (const [v] of CHIP_COLORS) by[v] = [];
      const F = PB.F;
      for (const s of this.chipList) {
        let left = Math.round(s.v), n = 0, k = 0;
        const den = s.small ? [100, 25, 5] : [1000, 500, 100, 25, 5];
        const piles = [];
        for (const d of den) { let c = Math.floor(left / d); left -= c * d; while (c > 0) { const take = Math.min(c, 18); piles.push([d, take]); c -= take; } }
        // les piles côte à côte (en rangée le long de « side »), les plus grosses valeurs en premier
        const side = s.side || [1, 0];
        for (const [d, c] of piles) {
          const ou = (k - (piles.length - 1) / 2) * 0.043 * side[0], ow = (k - (piles.length - 1) / 2) * 0.043 * side[1];
          const p = Lw(s.u + ou, s.w + ow);
          for (let j = 0; j < c; j++) by[d].push(p[0] + (Math.random() - 0.5) * 0.002, (s.y || F + 0.7805) + j * 0.0034, p[1] + (Math.random() - 0.5) * 0.002, Math.random() * 6.283);
          k++; n += c;
        }
      }
      for (const [v] of CHIP_COLORS) {
        const C = this.chipM[v]; if (!C) continue;
        const a = by[v], cnt = a.length / 4;
        if (!cnt) { C.m.setEnabled(false); C.n = 0; continue; }
        const buf = new Float32Array(cnt * 16);
        for (let i = 0; i < cnt; i++) {
          const x = a[i * 4], y = a[i * 4 + 1], z = a[i * 4 + 2], r = a[i * 4 + 3], cs = Math.cos(r), sn = Math.sin(r), o = i * 16;
          buf[o] = cs; buf[o + 2] = -sn; buf[o + 5] = 1; buf[o + 8] = sn; buf[o + 10] = cs; buf[o + 12] = x; buf[o + 13] = y; buf[o + 14] = z; buf[o + 15] = 1;
        }
        C.m.thinInstanceSetBuffer('matrix', buf, 16, false);
        C.m.setEnabled(this.on); C.n = cnt;
      }
    },
    show(on) {
      this.on = on;
      for (const v in this.chipM) { const C = this.chipM[v]; C.m.setEnabled(on && C.n > 0); }
      for (const c of this.cards) if (c.used) c.m.setEnabled(on && !(c.from && c.t < 0));
      if (this.rotor) this.rotor.setEnabled(on);
      if (this.ball) this.ball.setEnabled(on && this.ballOn);
      if (this.btnM) this.btnM.setEnabled(on && this.btnOn);
      if (this.mq) this.mq.setEnabled(on);
    },

    /* --- la roue de la roulette : le cylindre tourne, la bille tourne en sens inverse puis tombe --- */
    wheel() {
      const R = LAY.rou, F = PB.F, top = F + 0.78 + 0.108, seg = 37 * 2, r = 0.47, P = [], N = [], U = [], I = [];
      const v = (x, y, z, ny, s, t) => { P.push(x, y, z); N.push(0, ny, 0); U.push(s, t); return P.length / 3 - 1; };
      // le plateau (texture des cases : la case i au local α = 2πi/37), un peu creusé, et le cône central
      const c0 = v(0, 0.035, 0, 1, 0.5, 0.5);
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
        const p0 = v(Math.sin(a0) * r, 0, Math.cos(a0) * r, 1, 0.5 + 0.5 * Math.sin(a0) * 250 / 256, 0.5 + 0.5 * Math.cos(a0) * 250 / 256);
        const p1 = v(Math.sin(a1) * r, 0, Math.cos(a1) * r, 1, 0.5 + 0.5 * Math.sin(a1) * 250 / 256, 0.5 + 0.5 * Math.cos(a1) * 250 / 256);
        I.push(c0, p1, p0);
      }
      const node = new B.Li('ca_rotor', scene), c = Lw(R.wu, R.ww);
      node.position.set(c[0], top, c[1]);
      const m = rawMesh('ca_rotorM', P, N, U, I, M.wheel);
      m.parent = node;
      // la tourelle dorée au centre
      const tur = B.yi.CreateCylinder('ca_turret', { height: 0.09, diameterTop: 0.02, diameterBottom: 0.12, tessellation: 12 }, scene);
      tur.material = M.gold; tur.parent = node; tur.position.y = 0.075; tur.isPickable = false;
      for (let k = 0; k < 4; k++) { const arm = B.yi.CreateBox('ca_turretArm' + k, { width: 0.012, height: 0.012, depth: 0.16 }, scene); arm.material = M.gold; arm.parent = node; arm.position.y = 0.115; arm.rotation.y = k * Math.PI / 4; arm.isPickable = false; }
      const ball = B.yi.CreateSphere('ca_ball', { diameter: 0.03, segments: 10 }, scene);
      ball.material = std('ball', { color: '#ffffff', rough: 0.2, emi: 0.6 }); ball.isPickable = false;
      this.rotor = node; this.rotorM = m; this.ball = ball; this.ballOn = false;
      this.spin = { th: Math.random() * 6.283, w: 0.6, state: 'idle' };
      node.rotation.y = this.spin.th;
      node.setEnabled(false); ball.setEnabled(false);
    },
    // le tirage : n (le numéro gagnant) ; T (durée) ; la bille se pose sur sa case à la fin
    wheelSpin(n, T, done) {
      const S = this.spin, i = C().WHEEL.indexOf(n), alpha = i / 37 * Math.PI * 2;
      Object.assign(S, { state: 'spin', t: 0, T, n, alpha, done, w0: 2.6 + Math.random() * 0.6, b0: Math.random() * 6.283, bw0: -(11 + Math.random() * 2), tick: 0 });
      S.th0 = S.th; this.ballOn = true; this.ball.setEnabled(this.on);
    },
    wheelTick(dt) {
      const S = this.spin; if (!S || !this.rotor) return;
      const R = LAY.rou, c = Lw(R.wu, R.ww), top = this.rotor.position.y;
      if (S.state === 'idle' || S.state === 'rest') {
        S.th += S.w * dt; S.w = lerp(S.w, 0.35, dt * 0.2);
        this.rotor.rotation.y = S.th;
        if (S.state === 'rest' && this.ballOn) { const a = S.th + S.alpha, rr = 0.335; this.ball.position.set(c[0] + Math.sin(a) * rr, top + 0.022, c[1] + Math.cos(a) * rr); }
        return;
      }
      S.t += dt;
      const T = S.T, t = Math.min(S.t, T), k = t / T;
      // le cylindre ralentit ; la bille, lancée dans l'autre sens, ralentit plus vite, puis tombe dans les cases
      S.w = S.w0 * (1 - 0.55 * k); S.th = S.th0 + S.w0 * (t - 0.55 * t * t / (2 * T));
      this.rotor.rotation.y = S.th;
      const T1 = 0.55 * T, T2 = 0.85 * T;
      const free = tt => S.b0 + S.bw0 * (tt - tt * tt / (2 * T1 * 1.35));
      let a, rr, hy = 0;
      let by = 0.004;
      if (t < T1) { a = free(t); rr = 0.485; }
      else {
        const s = smooth((t - T1) / (T2 - T1));
        const target = S.th + S.alpha, fa = free(t);
        // la case visée, déroulée près de la bille (pour ne pas faire de saut)
        const tg = target + Math.round((fa - target) / (Math.PI * 2)) * Math.PI * 2;
        a = lerp(fa, tg, s); rr = lerp(0.485, 0.335, s); by = lerp(0.004, 0.022, s);
        hy = Math.abs(Math.sin((t - T1) * 17)) * 0.014 * (1 - s);
        S.tick -= dt; if (S.tick <= 0 && s < 0.98) { SND.ball(1 - s * 0.7); S.tick = 0.07 + s * 0.2; }
      }
      this.ball.position.set(c[0] + Math.sin(a) * rr, top + by + hy, c[1] + Math.cos(a) * rr);
      if (S.t >= T) { S.state = 'rest'; S.w = Math.max(0.3, S.w); const d = S.done; S.done = null; if (d) d(S.n); }
    },

    /* --- le marqueur : les derniers numéros sortis (rouges à gauche, noirs à droite, le zéro au milieu) --- */
    marquee() {
      const R = LAY.rou, F = PB.F;
      const t = new B.zo('ca_marqueeT', { width: 256, height: 384 }, scene, true);
      const m = new B.ms('ca_marquee', scene); m.emissiveTexture = t; m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true; m.emissiveColor = B.Ie.Black();
      const P = [], N = [], U = [], I = [], cu = R.u1 + 0.35, cw = R.w0 + 0.22 - 0.045, y0 = F + 1.52, y1 = F + 2.08, hw = 0.18;
      // tourné vers les joueurs (−w)
      const q = [[cu - hw, y0, cw], [cu + hw, y0, cw], [cu + hw, y1, cw], [cu - hw, y1, cw]].map(p => { const w = Lw(p[0], p[2]); return [w[0], p[1], w[1]]; });
      const n = Dw(0, -1);
      q.forEach((p, i) => { P.push(p[0], p[1], p[2]); N.push(n[0], 0, n[1]); U.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); });
      // (même règle que gPoly : normale e2 × e1 comparée à la face voulue)
      const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
      const cr = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
      if (cr[0] * n[0] + cr[2] * n[1] < 0) I.push(0, 2, 1, 0, 3, 2); else I.push(0, 1, 2, 0, 2, 3);
      this.mq = rawMesh('ca_marqueeM', P, N, U, I, m); this.mqT = t; this.mq.setEnabled(false);
      this.marqueeDraw();
    },
    marqueeDraw() {
      const t = this.mqT; if (!t) return;
      const c = t.getContext(), W = 256, H = 384, nums = (SV.lastNums || []).slice(0, 12);
      c.fillStyle = '#050608'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffd56b'; c.font = '800 22px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ROULETTE', W / 2, 20);
      c.fillStyle = '#9aa'; c.font = '600 14px system-ui, sans-serif'; c.fillText('Mise 5 à 500 $ · un seul zéro', W / 2, 42);
      nums.forEach((n, i) => {
        const y = 72 + i * 25.5, col = C().rColor(n), x = col === 'rouge' ? 62 : col === 'noir' ? 194 : 128;
        c.fillStyle = col === 'rouge' ? '#ff2d3d' : col === 'noir' ? '#f2f2f2' : '#2fd36b';
        c.font = (i ? '700 21px' : '900 25px') + ' Georgia, serif'; c.fillText(String(n), x, y);
        if (!i) { c.strokeStyle = '#ffd56b'; c.lineWidth = 2; c.strokeRect(x - 26, y - 13, 52, 26); }
      });
      if (!nums.length) { c.fillStyle = '#ccc'; c.font = '600 16px system-ui, sans-serif'; c.fillText('Faites vos jeux', W / 2, 190); }
      t.update();
    },

    /* --- le bouton du donneur (poker) --- */
    button() {
      const t = new B.zo('ca_btnT', { width: 64, height: 64 }, scene, true), c = t.getContext();
      c.fillStyle = '#f5f5f0'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#111'; c.font = '900 40px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('D', 32, 35); t.update();
      const m = std('dealerBtn', { tex: t, rough: 0.5, emi: 0.25 });
      const b = B.yi.CreateCylinder('ca_dealerBtn', { height: 0.008, diameter: 0.055, tessellation: 18 }, scene);
      b.material = m; b.isPickable = false; b.setEnabled(false);
      this.btnM = b; this.btnOn = false;
    },
    buttonAt(u, w) {
      if (!this.btnM) return;
      if (u == null) { this.btnOn = false; this.btnM.setEnabled(false); return; }
      const p = Lw(u, w); this.btnM.position.set(p[0], PB.F + PK_TOP + 0.004, p[1]);
      this.btnOn = true; this.btnM.setEnabled(this.on);
    },

    /* --- l'écran de la machine à sous où l'on joue (au-dessus de l'écran fixe) --- */
    slotScreen(s) {
      if (!this.slT) {
        this.slT = new B.zo('ca_slotT', { width: 256, height: 232 }, scene, true);
        const m = new B.ms('ca_slotScr', scene); m.emissiveTexture = this.slT; m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true; m.emissiveColor = B.Ie.Black();
        this.slMat = m;
      }
      if (this.slM) { this.slM.dispose(); this.slM = null; }
      if (!s) return;
      const F = PB.F, f = s.face, cu = s.u + f * 0.229, cw = s.w, hw = 0.26, y0 = F + 1.16, y1 = F + 1.64;
      const r = [0, f];            // la droite vue de face (r = [−nw, nu] avec n = (f, 0))
      const q = [[cu - r[0] * hw, y0, cw - r[1] * hw], [cu + r[0] * hw, y0, cw + r[1] * hw], [cu + r[0] * hw, y1, cw + r[1] * hw], [cu - r[0] * hw, y1, cw - r[1] * hw]].map(p => { const w = Lw(p[0], p[2]); return [w[0], p[1], w[1]]; });
      const n = Dw(f, 0), P = [], N = [], U = [];
      q.forEach((p, i) => { P.push(p[0], p[1], p[2]); N.push(n[0], 0, n[1]); U.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); });
      const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
      const cr = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
      this.slM = rawMesh('ca_slotScrM', P, N, U, cr[0] * n[0] + cr[2] * n[1] < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], this.slMat);
    },
  };

  /* ------------------------------------------------ le temps des jeux ------------------------------- */
  // une file d'étapes (donner une carte, attendre, payer) : chaque étape attend son délai après la précédente
  let SPEED = 1;                                   // (les essais accélèrent tout)
  class Queue {
    constructor() { this.q = []; this.t = 0; }
    add(t, fn) { this.q.push([t, fn]); return this; }
    clear() { this.q.length = 0; this.t = 0; }
    get busy() { return this.q.length > 0; }
    tick(dt) {
      this.t += dt * SPEED;
      while (this.q.length && this.t >= this.q[0][0]) { this.t -= this.q[0][0]; const f = this.q.shift()[1]; try { f(); } catch (e) { console.warn('fusion casino : étape', e); } }
      if (!this.q.length) this.t = 0;
    }
  }
  const rnd = () => Math.random(), pick = a => a[(Math.random() * a.length) | 0];
  let nameI = (Math.random() * NAMES.length) | 0;
  const newName = () => NAMES[(nameI++) % NAMES.length];
  // une carte en texte (pour le panneau) : rouge pour cœur et carreau
  const cardHtml = n => n == null ? '<span class="cd bk"></span>' : '<span class="cd' + (C().red(n) ? ' r' : '') + '">' + C().label(n) + '</span>';
  const cardsHtml = (a, hide) => a.map((n, i) => cardHtml(hide && hide(i) ? null : n)).join('');
  const F_ = () => PB.F;

  /* ------------------------------------------------ le blackjack ------------------------------------- */
  // règle européenne (celle des casinos français) : six jeux, la banque prend sa 2e carte après les joueurs,
  // tire jusqu'à 16 et reste à 17 ; blackjack payé 3 pour 2, assurance 2 pour 1 ; doubler sur deux cartes, séparer une paire
  const BJ_BETS = [10, 25, 50, 100, 250, 500];
  class BJTable {
    constructor(T) {
      this.T = T; this.q = new Queue(); this.phase = 'idle'; this.wait = 2 + rnd() * 4; this.me = null; this.round = 0;
      this.ai = T.npc.map(k => ({ k, name: newName(), hands: [] }));
      this.dealer = { cards: [], c3: [] }; this.newShoe(true);
    }
    newShoe(quiet) { this.shoe = C().deck(6); this.cut = 70 + ((rnd() * 20) | 0); if (!quiet && this.me) feedMsg('🃏 Le croupier mélange un sabot neuf (six jeux de 52 cartes)'); }
    draw() { if (!this.shoe.length) this.newShoe(); return this.shoe.pop(); }
    get up() { return this.dealer.cards[0]; }
    // ---- où vont les cartes
    seatGeo(k) { const s = bjSeat(this.T, k), t = s.a; return { t, f: [-Math.sin(t), Math.cos(t)], r: [Math.cos(t), Math.sin(t)], cu: this.T.u + 0.56 * Math.sin(t), cw: this.T.w - 0.56 * Math.cos(t), bu: s.bu, bw: s.bw }; }
    cardPos(k, h, i, nh) {
      const g = this.seatGeo(k), ho = nh > 1 ? (h - (nh - 1) / 2) * 0.19 : 0;
      return { u: g.cu + g.r[0] * (ho + i * 0.024) + g.f[0] * i * 0.03, w: g.cw + g.r[1] * (ho + i * 0.024) + g.f[1] * i * 0.03, f: g.f, y: F_() + BJ_TOP + 0.001 + i * 0.0007 };
    }
    shoeAt() { return [this.T.u + 0.74, this.T.w - 0.2, F_() + BJ_TOP + 0.12]; }
    give(hand, k, hi, nh, up, d) {
      const n = this.draw(); hand.cards.push(n);
      const i = hand.cards.length - 1, p = this.cardPos(k, hi, i, nh), c = dyn.card(n, up !== false);
      dyn.place(c, p.u, p.w, p.y, p.f[0], p.f[1], this.shoeAt(), 0.3, d || 0);
      hand.c3.push(c);
      return n;
    }
    giveDealer() {
      const n = this.draw(); this.dealer.cards.push(n);
      const i = this.dealer.cards.length - 1, c = dyn.card(n, true);
      dyn.place(c, this.T.u - 0.13 + i * 0.088, this.T.w - 0.25, F_() + BJ_TOP + 0.001 + i * 0.0007, 0, 1, this.shoeAt(), 0.3);
      this.dealer.c3.push(c);
    }
    // re-pose les cartes d'une place (après une séparation)
    relay(k, hands) { hands.forEach((h, hi) => h.c3.forEach((c, i) => { const p = this.cardPos(k, hi, i, hands.length); dyn.place(c, p.u, p.w, p.y, p.f[0], p.f[1], null); })); }
    // ---- le joueur
    sitMe() {
      this.me = { k: 2, bet: BJ_BETS.indexOf(SV.bjBet) >= 0 ? SV.bjBet : 25, hands: [], ins: 0, left: false };
      if (this.phase === 'idle') this.phase = 'bet';
      feedMsg(this.phase === 'bet' ? '🃏 Choisis ta mise, puis « Distribuer »' : '🃏 Une donne est en cours : tu joueras à la suivante');
      chipsDirty();
    }
    leaveMe() {
      const m = this.me; if (!m) return;
      if (this.phase === 'ins') this.insurance(false);
      if (m.hands.length && this.phase !== 'bet' && this.phase !== 'idle') { m.left = true; for (const h of m.hands) h.done = true; if (this.phase === 'play' && this.turnIsMe()) this.nextTurn(); }
      else this.me = null;
      if (this.phase === 'bet') { this.phase = 'idle'; this.wait = 2; }
    }
    turnIsMe() { const o = this.order && this.order[this.turn]; return !!(o && o.me); }
    // ---- une donne
    start() {
      if (this.phase !== 'bet' && this.phase !== 'idle') return false;
      const m = this.me && !this.me.left ? this.me : null;
      if (m) {
        if (SV.chips < m.bet) { SND.no(); bigMsg('Pas assez de jetons', 'passe à la caisse (à droite de l’entrée)'); return false; }
        chipsTake(m.bet); SV.bjBet = m.bet; save();
        m.hands = [{ cards: [], c3: [], bet: m.bet, done: false }]; m.ins = 0; m.split = false; m.cur = 0;
        SND.chips();
      }
      if (!m && !this.ai.length) return false;
      this.round++;
      if (this.shoe.length < this.cut) this.newShoe();
      for (const a of this.ai) a.hands = [{ cards: [], c3: [], bet: pick([10, 20, 20, 50, 50, 100]), done: false }];
      this.dealer = { cards: [], c3: [] };
      this.order = [];
      for (const a of this.ai) this.order.push({ k: a.k, who: a });
      if (m) this.order.push({ k: m.k, who: m, me: true });
      this.order.sort((a, b) => a.k - b.k);
      this.phase = 'deal'; this.turn = -1;
      // une carte à chacun (de la droite du croupier vers sa gauche… vue des joueurs : de droite à gauche), la banque, puis la 2e
      for (let r = 0; r < 2; r++) {
        for (const o of this.order) this.q.add(r || o !== this.order[0] ? 0.34 : 0.25, () => this.give(o.who.hands[0], o.k, 0, 1, true));
        if (!r) this.q.add(0.34, () => this.giveDealer());
      }
      this.q.add(0.45, () => this.afterDeal());
      chipsDirty(); this.ui();
      return true;
    }
    afterDeal() {
      const m = this.me;
      if (m && !m.left && C().rank(this.up) === 12 && SV.chips >= Math.ceil(m.bet / 2) && !C().bjBlackjack(m.hands[0].cards)) { this.phase = 'ins'; this.ui(); return; }
      this.phase = 'play'; this.nextTurn();
    }
    insurance(yes) {
      if (this.phase !== 'ins') return;
      const m = this.me;
      if (yes && m) { const v = Math.floor(m.bet / 2); if (chipsTake(v)) { m.ins = v; SND.chip(); } }
      this.phase = 'play'; chipsDirty(); this.nextTurn();
    }
    nextTurn() {
      this.turn++;
      if (this.turn >= this.order.length) { this.dealerPlay(); return; }
      const o = this.order[this.turn];
      if (o.me) {
        const m = o.who; if (m.left) { this.nextTurn(); return; }
        m.cur = 0;
        const h = m.hands[0];
        if (C().bjValue(h.cards).total === 21) { h.done = true; this.q.add(0.5, () => this.nextTurn()); this.ui(); return; }
        this.phase = 'play'; SND.bell(); this.ui();
        return;
      }
      this.q.add(0.7, () => this.aiStep(o));
      this.ui();
    }
    aiStep(o) {
      const h = o.who.hands[0], v = C().bjValue(h.cards).total;
      if (v >= 21) { this.q.add(0.3, () => this.nextTurn()); return; }
      const d = C().bjBasic(h.cards, this.up);
      if (d === 'double' && h.cards.length === 2) { h.bet *= 2; chipsDirty(); this.give(h, o.k, 0, 1, true); this.q.add(0.6, () => this.nextTurn()); return; }
      if (d === 'hit') { this.give(h, o.k, 0, 1, true); this.q.add(0.75, () => this.aiStep(o)); this.ui(); return; }
      this.q.add(0.35, () => this.nextTurn());
    }
    // ---- les choix du joueur
    can(what) {
      const m = this.me; if (!m || this.phase !== 'play' || !this.turnIsMe() || this.q.busy) return false;
      const h = m.hands[m.cur]; if (!h || h.done) return false;
      if (what === 'double') return h.cards.length === 2 && SV.chips >= h.bet;
      if (what === 'split') return m.hands.length === 1 && h.cards.length === 2 && C().bjCard(h.cards[0]) === C().bjCard(h.cards[1]) && SV.chips >= h.bet;
      return true;
    }
    hit() {
      if (!this.can('hit')) return;
      const m = this.me, h = m.hands[m.cur];
      this.give(h, m.k, m.cur, m.hands.length, true);
      const v = C().bjValue(h.cards).total;
      this.q.add(0.35, () => { if (v > 21) { bigMsg('Sauté !', C().bjValue(h.cards).total + ' : la main est perdue', 1.4); SND.lose(); this.handDone(); } else if (v === 21) this.handDone(); else this.ui(); });
      this.ui();
    }
    stand() { if (this.can('stand')) this.handDone(); }
    double() {
      if (!this.can('double')) return;
      const m = this.me, h = m.hands[m.cur];
      chipsTake(h.bet); h.bet *= 2; h.dbl = true; SND.chips(); chipsDirty();
      this.give(h, m.k, m.cur, m.hands.length, true);
      this.q.add(0.45, () => { if (C().bjValue(h.cards).total > 21) { bigMsg('Sauté !', 'la mise doublée est perdue', 1.4); SND.lose(); } this.handDone(); });
      this.ui();
    }
    split() {
      if (!this.can('split')) return;
      const m = this.me, h = m.hands[0];
      chipsTake(h.bet); SND.chips();
      const h2 = { cards: [h.cards.pop()], c3: [h.c3.pop()], bet: h.bet, done: false };
      m.hands.push(h2); m.split = true;
      this.relay(m.k, m.hands); chipsDirty();
      const aces = C().rank(h.cards[0]) === 12;
      this.q.add(0.3, () => this.give(h, m.k, 0, 2, true));
      if (aces) {
        this.q.add(0.35, () => this.give(h2, m.k, 1, 2, true));
        this.q.add(0.4, () => { h.done = h2.done = true; m.cur = 1; this.nextTurn(); });
        feedMsg('🃏 Deux as séparés : une seule carte sur chacun');
      } else this.q.add(0.3, () => { if (C().bjValue(h.cards).total === 21) this.handDone(); else this.ui(); });
      this.ui();
    }
    handDone() {
      const m = this.me; if (!m) return;
      m.hands[m.cur].done = true;
      if (m.cur + 1 < m.hands.length) {
        m.cur++;
        const h = m.hands[m.cur];
        this.q.add(0.3, () => { this.give(h, m.k, m.cur, m.hands.length, true); });
        this.q.add(0.4, () => { if (C().bjValue(h.cards).total === 21) this.handDone(); else this.ui(); });
        this.ui();
        return;
      }
      this.nextTurn();
    }
    // ---- la banque
    dealerPlay() {
      this.phase = 'dealer'; this.ui();
      const live = this.order.some(o => o.who.hands.some(h => C().bjValue(h.cards).total <= 21)) || (this.me && this.me.ins);
      this.q.add(0.5, () => { this.giveDealer(); this.ui(); });
      const more = () => {
        if (live && C().bjDealerHits(this.dealer.cards) && !C().bjBlackjack(this.dealer.cards)) { this.giveDealer(); this.ui(); this.q.add(0.7, more); }
        else this.q.add(0.5, () => this.settle());
      };
      this.q.add(0.7, more);
    }
    settle() {
      this.phase = 'pay';
      const D = this.dealer.cards, dbj = C().bjBlackjack(D);
      const m = this.me;
      let msg = null;
      for (const a of this.ai) for (const h of a.hands) { const r = C().bjSettle(h, D, false); h.res = r.res; h.pay = r.pay; }
      if (m && m.hands.length) {
        let pay = 0, stake = 0; const res = [];
        for (const h of m.hands) { const r = C().bjSettle(h, D, m.split); h.res = r.res; h.pay = r.pay; pay += r.pay; stake += h.bet; res.push(r.res); }
        if (m.ins) { stake += m.ins; if (dbj) { pay += m.ins * 3; feedMsg('🛡️ Assurance payée 2 pour 1 : +' + fmt(m.ins * 2)); } else feedMsg('🛡️ Pas de blackjack pour la banque : l’assurance est perdue'); }
        if (pay > 0) chipsAdd(pay);
        const net = pay - stake; stat(net);
        const t = res.indexOf('bj') >= 0 ? 'Blackjack !' : net > 0 ? 'Gagné' : net === 0 ? 'Égalité' : 'Perdu';
        msg = [t, (net > 0 ? '+' : net < 0 ? '−' : '') + fmt(Math.abs(net)).replace('−', '') + (dbj ? ' · la banque a un blackjack' : ' · la banque fait ' + bjTotalTxt(D))];
        if (net > 0) (res.indexOf('bj') >= 0 || net >= 200 ? SND.big : SND.win)(); else if (net < 0) SND.lose(); else SND.push();
        if (m.left) this.me = null;
      }
      if (msg && SEAT && SEAT.game === this) bigMsg(msg[0], msg[1], 2.4);
      chipsDirty(); this.ui();
      this.q.add(2.6, () => this.collect());
    }
    collect() {
      const all = [].concat(this.dealer.c3, ...this.ai.map(a => [].concat(...a.hands.map(h => h.c3))), ...(this.me ? this.me.hands.map(h => h.c3) : []));
      // les cartes partent à la défausse (à gauche du croupier)
      const dp = [this.T.u - 0.76, this.T.w - 0.18];
      all.forEach((c, i) => { if (!c) return; dyn.turn(c, false, 0.2); dyn.place(c, dp[0], dp[1], F_() + BJ_TOP + 0.09, 0, 1, [c.to ? toLocal(c.to[0], c.to[2])[0] : dp[0], c.to ? toLocal(c.to[0], c.to[2])[1] : dp[1], F_() + BJ_TOP + 0.01], 0.32, i * 0.04); });
      this.q.add(0.9, () => {
        dyn.freeAll(all);
        for (const a of this.ai) a.hands = [];
        if (this.me) this.me.hands = [];
        this.dealer = { cards: [], c3: [] };
        this.phase = this.me ? 'bet' : 'idle'; this.wait = 3 + rnd() * 5;
        chipsDirty(); this.ui();
      });
    }
    tick(dt) {
      this.q.tick(dt);
      if (this.phase === 'idle' && !this.q.busy && this.ai.length && (this.wait -= dt * SPEED) <= 0) this.start();
    }
    // ---- les jetons sur le tapis
    chips(out) {
      const F = F_();
      // la banque (devant le croupier) est faite en dur ; ici les mises de chaque place
      for (const o of [].concat(this.ai, this.me && this.me.hands.length ? [this.me] : [])) {
        o.hands.forEach((h, hi) => {
          const g = this.seatGeo(o.k), off = o.hands.length > 1 ? (hi - 0.5) * 0.19 : 0;
          const u = g.bu + g.r[0] * off, w = g.bw + g.r[1] * off;
          if (h.res === 'lose' || h.res === 'bust') return;
          out.push({ u, w, v: h.res ? h.pay : h.bet, side: g.r });
        });
        if (o.ins) { const g = this.seatGeo(o.k); out.push({ u: g.bu + g.f[0] * 0.2, w: g.bw + g.f[1] * 0.2, v: o.ins, side: g.r }); }
      }
    }
    // ---- le panneau
    ui() { if (SEAT && SEAT.game === this) renderBJ(this); }
  }
  const bjTotalTxt = cards => { const v = C().bjValue(cards); return v.total > 21 ? 'sauté (' + v.total + ')' : (v.soft && v.total < 21 ? (v.total - 10) + '/' : '') + v.total; };
  function renderBJ(G) {
    const m = G.me, D = G.dealer.cards;
    let h = '<div class="row"><span class="lb">Banque</span>' + (D.length ? cardsHtml(D) + ' <b>' + bjTotalTxt(D) + '</b>' : '<i>en attente</i>') + '</div>';
    if (m && m.hands.length) m.hands.forEach((hd, i) => {
      const cur = G.phase === 'play' && G.turnIsMe() && m.cur === i && !hd.done;
      h += '<div class="row' + (cur ? ' cur' : '') + '"><span class="lb">' + (m.hands.length > 1 ? 'Main ' + (i + 1) : 'Toi') + '</span>' + cardsHtml(hd.cards) + ' <b>' + bjTotalTxt(hd.cards) + '</b> <small>mise ' + fmt(hd.bet) + (hd.dbl ? ' (doublée)' : '') + (hd.res ? ' · ' + ({ bj: 'blackjack', win: 'gagnée', push: 'égalité', lose: 'perdue', bust: 'sautée' }[hd.res]) : '') + '</small></div>';
    });
    const oth = G.ai.filter(a => a.hands.length && a.hands[0].cards.length).map(a => esc(a.name) + ' ' + bjTotalTxt(a.hands[0].cards)).join(' · ');
    if (oth) h += '<div class="row dim"><span class="lb">Table</span>' + oth + '</div>';
    const btn = [];
    if (G.phase === 'bet' || (G.phase === 'idle' && m)) {
      BJ_BETS.forEach((v, i) => btn.push({ label: fmt(v), key: String(i + 1), code: 'Digit' + (i + 1), cls: m && m.bet === v ? 'sel' : '', off: SV.chips < v, act: () => { m.bet = v; SV.bjBet = v; save(); SND.chip(); renderBJ(G); } }));
      btn.push({ label: 'Distribuer · ' + fmt(m ? m.bet : 0), key: 'Entrée', code: ['Enter', 'Space', 'NumpadEnter'], cls: 'main', off: !m || SV.chips < m.bet, act: () => G.start() });
    } else if (G.phase === 'ins') {
      btn.push({ label: 'Assurance (' + fmt(Math.floor(m.bet / 2)) + ')', key: 'A', code: 'KeyA', act: () => G.insurance(true) });
      btn.push({ label: 'Pas d’assurance', key: 'N', code: ['KeyN', 'Enter', 'Space'], cls: 'main', act: () => G.insurance(false) });
    } else if (G.phase === 'play' && G.turnIsMe()) {
      btn.push({ label: 'Tirer', key: 'T', code: ['KeyT', 'KeyH'], cls: 'main', off: !G.can('hit'), act: () => G.hit() });
      btn.push({ label: 'Rester', key: 'R', code: ['KeyR', 'Space', 'Enter'], off: !G.can('stand'), act: () => G.stand() });
      btn.push({ label: 'Doubler', key: 'D', code: 'KeyD', off: !G.can('double'), act: () => G.double() });
      btn.push({ label: 'Séparer', key: 'S', code: 'KeyS', off: !G.can('split'), act: () => G.split() });
    }
    const st = G.phase === 'bet' ? (m && m.hands.length ? '' : 'Faites vos jeux : choisis ta mise') : G.phase === 'deal' ? 'Le croupier distribue…' : G.phase === 'ins' ? 'La banque montre un as : veux-tu t’assurer contre son blackjack ?' : G.phase === 'play' ? (G.turnIsMe() ? 'À toi : tirer, rester, doubler ou séparer' : 'Les autres joueurs parlent…') : G.phase === 'dealer' ? 'La banque tire (jusqu’à 16, reste à 17)' : G.phase === 'pay' ? 'Paiement des mises' : 'En attente de la prochaine donne';
    ui.set(G.T.name, 'Règle européenne · 6 jeux · blackjack payé 3 pour 2', st, h, btn);
  }

  /* ------------------------------------------------ la roulette européenne ------------------------- */
  const ROU_CHIPS = [5, 10, 25, 100, 500];
  const ROU_MAX_IN = 100, ROU_MAX_OUT = 500;
  const ROU = {
    q: new Queue(), phase: 'bet', timer: 30, bets: {}, last: null, npc: [], res: null, me: false,
    sitMe() { this.me = true; this.bets = {}; this.chip = ROU_CHIPS.indexOf(SV.rouChip) >= 0 ? SV.rouChip : 10; if (this.phase === 'bet') this.timer = Math.max(this.timer, 25); this.ui(); },
    leaveMe() {
      // les mises posées avant le lancer sont rendues ; pendant le tirage, elles restent en jeu (payées à la fin)
      if (this.phase === 'bet') { const s = this.sum(); if (s) { chipsAdd(s); feedMsg('🎡 Tes mises te sont rendues (' + fmt(s) + ')'); } this.bets = {}; }
      this.me = false; chipsDirty();
    },
    sum() { let s = 0; for (const k in this.bets) s += this.bets[k]; return s; },
    place(key) {
      if (!this.me) return;
      if (this.phase !== 'bet') { SND.no(); bigMsg('Rien ne va plus', 'attends le prochain tour', 1.2); return; }
      const v = this.chip, inside = /^n/.test(key), max = inside ? ROU_MAX_IN : ROU_MAX_OUT, cur = this.bets[key] || 0;
      if (cur + v > max) { SND.no(); feedMsg('🎡 Plafond de cette mise : ' + fmt(max)); return; }
      if (!chipsTake(v)) { SND.no(); bigMsg('Pas assez de jetons', 'passe à la caisse', 1.6); return; }
      this.bets[key] = cur + v; SND.chip(); chipsDirty(); this.ui();
    },
    clear() { if (this.phase !== 'bet') return; const s = this.sum(); if (s) chipsAdd(s); this.bets = {}; SND.chips(); chipsDirty(); this.ui(); },
    repeat() {
      if (this.phase !== 'bet' || !this.last) return;
      let s = 0; for (const k in this.last) s += this.last[k];
      if (SV.chips < s) { SND.no(); bigMsg('Pas assez de jetons', 'il faut ' + fmt(s), 1.4); return; }
      for (const k in this.last) { chipsTake(this.last[k]); this.bets[k] = (this.bets[k] || 0) + this.last[k]; }
      SND.chips(); chipsDirty(); this.ui();
    },
    double() {
      if (this.phase !== 'bet') return;
      const s = this.sum(); if (!s) return;
      if (SV.chips < s) { SND.no(); return; }
      for (const k in this.bets) { const add = Math.min(this.bets[k], (/^n/.test(k) ? ROU_MAX_IN : ROU_MAX_OUT) - this.bets[k]); if (add > 0 && chipsTake(add)) this.bets[k] += add; }
      SND.chips(); chipsDirty(); this.ui();
    },
    npcBets() {
      this.npc = ROU_NPC.map(i => {
        const b = {}, n = 1 + ((rnd() * 3) | 0);
        for (let j = 0; j < n; j++) { const k = rnd() < 0.55 ? pick(['rouge', 'noir', 'pair', 'impair', 'manque', 'passe', 'd1', 'd2', 'd3', 'c1', 'c2', 'c3']) : 'n' + ((rnd() * 37) | 0); b[k] = (b[k] || 0) + pick([5, 10, 10, 25, 25, 50]); }
        return { i, b };
      });
      chipsDirty();
    },
    spin() {
      if (this.phase !== 'bet') return;
      this.phase = 'spin'; this.res = null;
      if (this.me && this.sum()) this.last = Object.assign({}, this.bets);
      const n = C().rSpin(), T = (FEW ? 6 : 7.5) / SPEED;
      dyn.wheelSpin(n, T, k => this.result(k));
      if (this.me) { bigMsg('Rien ne va plus', 'la bille est lancée', 1.6); }
      this.ui();
    },
    result(n) {
      this.phase = 'pay'; this.res = n;
      SV.lastNums = [n].concat(SV.lastNums || []).slice(0, 12); save();
      dyn.marqueeDraw();
      const col = C().rColor(n), desc = n === 0 ? 'zéro' : col + ', ' + (n % 2 ? 'impair' : 'pair') + ', ' + (n <= 18 ? 'manque' : 'passe');
      const s = this.sum(), r = C().rPay(this.bets, n);
      if (s) {
        // (des mises restées sur le tapis après qu'on s'est levé sont payées quand même)
        if (r.back) chipsAdd(r.back);
        stat(r.back - s);
        this.won = r.wins;
        if (!this.me) K.toast('🎡 Roulette : le ' + n + ' · ' + (r.back ? 'tu récupères ' + fmt(r.back) : 'tes mises sont perdues'));
      }
      if (this.me) {
        if (s) { if (r.back > s) { SND.win(); bigMsg(n + ' ' + col, 'Gagné +' + fmt(r.back - s).replace('−', ''), 2.6); } else if (r.back) { SND.push(); bigMsg(n + ' ' + col, 'Tu récupères ' + fmt(r.back), 2.4); } else { SND.lose(); bigMsg(n + ' ' + col, 'Perdu −' + fmt(s), 2.4); } }
        else bigMsg(n + ' ' + col, desc, 2.2);
      }
      feedMsg('🎡 ' + n + ' · ' + desc);
      chipsDirty(); this.ui();
      this.q.add(3.2, () => {
        this.bets = {}; this.won = null; this.npcBets();
        this.phase = 'bet'; this.timer = this.me ? 30 : 14 + rnd() * 10; this.res = null;
        chipsDirty(); this.ui();
        if (this.me) feedMsg('🎡 Faites vos jeux');
      });
    },
    tick(dt) {
      this.q.tick(dt);
      if (this.phase === 'bet') {
        const t0 = this.timer; this.timer -= dt * SPEED;
        if (this.me && t0 > 5 && this.timer <= 5) feedMsg('🎡 Le croupier va lancer la bille (5 s)');
        if (this.timer <= 0) this.spin();
        else if (this.me && Math.floor(t0) !== Math.floor(this.timer)) { const el = ui.el && ui.el.querySelector('.rt'); if (el) el.textContent = Math.ceil(this.timer) + ' s'; }
      }
    },
    // où se trouve chaque mise sur le tapis (le dessin de la texture du tapis, ramené en u, w)
    spot(key) {
      const R = LAY.rou, x0 = 90, y0 = 60, cw = 62, ch = 82, y1 = y0 + 3 * ch;
      let px, py;
      if (/^n\d+$/.test(key)) { const n = +key.slice(1); if (n === 0) { px = x0 - 20; py = y0 + 1.5 * ch; } else { const col = Math.floor((n - 1) / 3), row = 3 - (n - col * 3); px = x0 + col * cw + cw / 2; py = y0 + row * ch + ch / 2; } }
      else if (/^c[123]$/.test(key)) { const c = +key[1]; px = x0 + 12 * cw + 35; py = y0 + (3 - c) * ch + ch / 2; }
      else if (/^d[123]$/.test(key)) { px = x0 + (+key[1] - 1) * 4 * cw + 2 * cw; py = y1 + 28; }
      else { const k = ['manque', 'pair', 'rouge', 'noir', 'impair', 'passe'].indexOf(key); px = x0 + k * 2 * cw + cw; py = y1 + 84; }
      return [R.lu0 + px / 1024 * (R.lu1 - R.lu0), R.w0 + 0.05 + (1 - py / 512) * (R.w1 - R.w0 - 0.1)];
    },
    chips(out) {
      const F = F_(), y = F + 0.7805;
      const put = (b, dx) => { for (const k in b) { const p = this.spot(k); out.push({ u: p[0] + dx, w: p[1], v: b[k], small: true, y }); } };
      if (this.phase !== 'pay' || this.res == null) { if (this.me) put(this.bets, 0); this.npc.forEach((o, j) => put(o.b, (j + 1) * 0.012)); }
      else {
        // après le tirage : seules les mises gagnantes restent (avec leurs gains)
        const keep = (b, dx) => { for (const k in b) { const r = C().rBet(k); if (r && r.nums.indexOf(this.res) >= 0) { const p = this.spot(k); out.push({ u: p[0] + dx, w: p[1], v: b[k] * (r.pays + 1), small: true, y }); } } };
        if (this.me) keep(this.bets, 0); this.npc.forEach((o, j) => keep(o.b, (j + 1) * 0.012));
      }
    },
    ui() { if (SEAT && SEAT.game === this) renderRou(); },
  };
  function renderRou() {
    const G = ROU, R = C().REDS;
    const cell = (k, txt, cls) => { const v = G.bets[k] || 0, w = G.won && G.won.indexOf(k) >= 0; return '<button type="button" class="rc ' + (cls || '') + (w ? ' won' : '') + '" data-k="' + k + '">' + txt + (v ? '<i>' + v + '</i>' : '') + '</button>'; };
    let g = '<div class="rb"><div class="r0">' + cell('n0', '0', 'z') + '</div><div class="rn">';
    for (let row = 0; row < 3; row++) for (let col = 0; col < 12; col++) { const n = col * 3 + (3 - row); g += cell('n' + n, String(n), R.has(n) ? 'red' : 'blk'); }
    g += '</div><div class="rcol">' + cell('c3', '2:1') + cell('c2', '2:1') + cell('c1', '2:1') + '</div>';
    g += '<div class="rdz">' + cell('d1', '1re 12') + cell('d2', '2e 12') + cell('d3', '3e 12') + '</div>';
    g += '<div class="rev">' + cell('manque', '1-18') + cell('pair', 'Pair') + cell('rouge', '◆', 'red') + cell('noir', '◆', 'blk') + cell('impair', 'Impair') + cell('passe', '19-36') + '</div></div>';
    const hist = (SV.lastNums || []).slice(0, 10).map(n => '<span class="hn ' + (n === 0 ? 'z' : R.has(n) ? 'red' : 'blk') + '">' + n + '</span>').join('');
    // le tableau des mises seulement pendant les mises : pendant le tirage, on regarde la roue
    const h = '<div class="row"><span class="lb">Sortis</span>' + (hist || '<i>aucun</i>') + '</div>' + (G.phase === 'bet' ? g : '') +
      '<div class="row dim">Tes mises : <b>' + fmt(G.sum()) + '</b>' + (G.phase === 'bet' ? ' · plein ×35 · douzaine, colonne ×2 · chances simples ×1 (le zéro : les chances simples perdent)' : '') + '</div>';
    const btn = [];
    if (G.phase === 'bet') ROU_CHIPS.forEach((v, i) => btn.push({ label: 'Jeton ' + v, key: String(i + 1), code: 'Digit' + (i + 1), cls: 'chip c' + v + (G.chip === v ? ' sel' : ''), act: () => { G.chip = v; SV.rouChip = v; save(); SND.click(); renderRou(); } }));
    if (G.phase === 'bet') {
      btn.push({ label: 'Rouge', key: 'R', code: 'KeyR', act: () => G.place('rouge') });
      btn.push({ label: 'Noir', key: 'N', code: 'KeyN', act: () => G.place('noir') });
      btn.push({ label: 'Rejouer', key: 'J', code: 'KeyJ', off: !G.last, act: () => G.repeat() });
      btn.push({ label: 'Doubler', key: 'D', code: 'KeyD', off: !G.sum(), act: () => G.double() });
      btn.push({ label: 'Effacer', key: 'E', code: ['KeyE', 'Backspace', 'Delete'], off: !G.sum(), act: () => G.clear() });
      btn.push({ label: 'Lancer la bille', key: 'Entrée', code: ['Enter', 'Space', 'NumpadEnter'], cls: 'main', act: () => G.spin() });
    }
    const st = G.phase === 'bet' ? 'Faites vos jeux · lancement dans <b class="rt">' + Math.ceil(G.timer) + ' s</b>' : G.phase === 'spin' ? 'Rien ne va plus : la bille tourne…' : G.res != null ? 'Le ' + G.res + ' ' + C().rColor(G.res) : '';
    ui.set('Roulette européenne', 'Un seul zéro · jetons de 5 à 500 $ · plein jusqu’à 100 $', st, h, btn);
    ui.el.querySelectorAll('.rc').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); G.place(b.dataset.k); }));
  }

  /* ------------------------------------------------ les machines à sous ----------------------------- */
  const SLOT_BETS = [2, 4, 10, 20];
  const SLOTG = {
    s: null, bet: 2, spin: null, auto: false, last: ['trefle', '7', 'cerise'], wait: 0,
    sitMe(s) { this.s = s; this.bet = SLOT_BETS.indexOf(SV.slotBet) >= 0 ? SV.slotBet : 2; dyn.slotScreen(s); this.draw(0); this.ui(); },
    leaveMe() {
      // (un tour lancé est réglé même si l'on se lève avant l'arrêt des rouleaux)
      const S = this.spin;
      if (S) { const p = C().slotPay(S.r, this.bet), win = Math.round(p.win); if (win) chipsAdd(win); stat(win - this.bet); this.last = S.r; if (win) K.toast('🎰 Les rouleaux s’arrêtent : +' + fmt(win)); }
      this.s = null; this.auto = false; this.spin = null; dyn.slotScreen(null);
    },
    go() {
      if (!this.s || this.spin) return;
      if (!chipsTake(this.bet)) { this.auto = false; SND.no(); bigMsg('Plus de crédits', 'achète des jetons à la caisse', 1.6); this.ui(); return; }
      SV.slotBet = this.bet; save();
      const r = C().slotSpin();
      this.spin = { r, t: 0, stops: [0.75, 1.05, 1.35].map(x => x / SPEED), off: [rnd() * 6, rnd() * 6, rnd() * 6], tick: 0 };
      SND.click(); this.ui();
    },
    tick(dt) {
      if (!this.s) return;
      const S = this.spin;
      if (!S) { if (this.auto && (this.wait -= dt) <= 0) this.go(); return; }
      S.t += dt; S.tick -= dt;
      if (S.tick <= 0 && S.t < S.stops[2]) { SND.reel(); S.tick = 0.09; }
      this.draw(S.t);
      if (S.t >= S.stops[2]) {
        this.spin = null; this.last = S.r;
        const p = C().slotPay(S.r, this.bet), win = Math.round(p.win);
        if (win) chipsAdd(win);
        stat(win - this.bet);
        if (p.mult >= 60) { SND.big(); bigMsg('JACKPOT !', '+' + fmt(win), 3); } else if (win) { SND.win(); bigMsg('Gagné', '+' + fmt(win) + ' (× ' + String(p.mult).replace('.', ',') + ')', 1.6); }
        this.wait = win ? 1.6 : 0.7;
        this.draw(99); this.ui();
      }
    },
    // l'écran : les trois rouleaux qui défilent (dans le jeu en 3D et dans le panneau)
    draw(t) {
      const S = this.spin, th = this.s ? this.s.theme : SLOT_THEMES[0];
      const sym = (k, o) => C().SLOT[((Math.floor(o) % 6) + 6) % 6];
      const paint = (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.a); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = th.b; c.textAlign = 'center'; c.textBaseline = 'middle'; K.fit(c, th.name.toUpperCase(), w * 0.9, Math.round(h * 0.13), 900, 'Georgia, serif'); c.fillText(th.name.toUpperCase(), w / 2, h * 0.1);
        const rw = w * 0.27, rh = h * 0.5, y0 = h * 0.22;
        for (let k = 0; k < 3; k++) {
          const x = w * 0.07 + k * (rw + w * 0.03);
          c.save(); c.fillStyle = '#fafafa'; rr(c, x, y0, rw, rh, 8); c.fill(); c.clip();
          if (S && t < S.stops[k]) {
            const pos = S.off[k] + t * 14, f = pos - Math.floor(pos);
            drawSym(c, sym(k, pos), x + rw / 2, y0 + rh / 2 + f * rh, rw * 0.9);
            drawSym(c, sym(k, pos + 1), x + rw / 2, y0 + rh / 2 + (f - 1) * rh, rw * 0.9);
          } else drawSym(c, (S ? S.r : this.last)[k], x + rw / 2, y0 + rh / 2, rw * 0.95);
          c.restore();
        }
        c.strokeStyle = '#ff1744'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.04, y0 + rh / 2); c.lineTo(w * 0.96, y0 + rh / 2); c.stroke();
        c.fillStyle = th.b; K.fit(c, 'MISE ' + this.bet + ' $ · CRÉDITS ' + SV.chips, w * 0.9, Math.round(h * 0.08), 800); c.fillText('MISE ' + this.bet + ' $ · CRÉDITS ' + SV.chips, w / 2, h * 0.86);
      };
      if (dyn.slT) { paint(dyn.slT.getContext(), 256, 232); dyn.slT.update(); }
      const cv = ui.el && ui.el.querySelector('canvas.sl');
      if (cv) paint(cv.getContext('2d'), cv.width, cv.height);
    },
    ui() { if (SEAT && SEAT.game === this) renderSlot(); },
  };
  function renderSlot() {
    const G = SLOTG;
    const pays = Object.keys(C().SLOT_PAY).sort((a, b) => C().SLOT_PAY[b] - C().SLOT_PAY[a]).map(k => '<span class="py">' + ({ 7: '7 7 7', trefle: '🍀 ×3', bar: 'BAR ×3', cloche: '🔔 ×3', citron: '🍋 ×3', cerise: '🍒 ×3' }[k]) + ' = ' + C().SLOT_PAY[k] + ' × la mise</span>').join('') + '<span class="py">🍒🍒 = 1,5 × la mise</span>';
    const h = '<div class="slw"><canvas class="sl" width="256" height="232"></canvas><div class="pys">' + pays + '<small>Retour moyen aux joueurs : 93 % (le casino garde le reste, comme dans la vraie vie)</small></div></div>';
    const btn = SLOT_BETS.map((v, i) => ({ label: 'Mise ' + v + ' $', key: String(i + 1), code: 'Digit' + (i + 1), cls: G.bet === v ? 'sel' : '', act: () => { G.bet = v; SV.slotBet = v; save(); SND.click(); G.draw(99); renderSlot(); } }));
    btn.push({ label: G.auto ? 'Arrêter l’auto' : 'Auto', key: 'A', code: 'KeyA', act: () => { G.auto = !G.auto; G.wait = 0.2; renderSlot(); } });
    btn.push({ label: 'Lancer', key: 'Espace', code: ['Space', 'Enter', 'NumpadEnter'], cls: 'main', off: !!G.spin, act: () => G.go() });
    ui.set('Machine « ' + (G.s ? G.s.theme.name : '') + ' »', '3 rouleaux · une ligne · mise 2 à 20 $ par tour', G.spin ? 'Les rouleaux tournent…' : 'Choisis ta mise et lance les rouleaux', h, btn);
    G.draw(G.spin ? G.spin.t : 99);
  }

  /* ------------------------------------------------ le poker (Texas hold'em sans limite) -------------- */
  class PKTable {
    constructor(T, o) {
      this.T = T; this.o = o; this.q = new Queue(); this.seats = [null, null, null, null, null, null, null];
      o.ai.forEach(ch => { this.seats[ch] = this.newAI(ch); });
      this.btn = o.ai[0]; this.board = []; this.c3b = []; this.phase = 'idle'; this.wait = 1 + rnd() * 3; this.hand = 0; this.msg = ''; this.toAct = -1;
      this.curBet = 0; this.minRaise = o.bb; this.street = 0;
    }
    newAI(ch) { return { ch, ai: true, name: newName(), stack: this.o.stack(), style: { tight: 0.2 + rnd() * 0.6, aggr: 0.15 + rnd() * 0.65 }, hole: [], c3: [], folded: false, allin: false, bet: 0, contrib: 0, acted: false, last: '', inHand: false }; }
    next(i, ok) { for (let k = 1; k <= 7; k++) { const j = (i + k) % 7, s = this.seats[j]; if (s && ok(s)) return j; } return -1; }
    get alive() { return this.seats.filter(s => s && s.inHand && !s.folded); }
    get pot() { return this.seats.reduce((a, s) => a + (s ? s.contrib : 0), 0); }
    seatAt(ch, off) { return pkPos(this.T, ch, off); }
    // ---- le joueur
    sitMe(buy) {
      if (this.seats[0] && !this.seats[0].left) return false;
      if (!chipsTake(buy)) return false;
      this.seats[0] = { ch: 0, ai: false, name: 'Toi', stack: buy, hole: [], c3: [], folded: false, allin: false, bet: 0, contrib: 0, acted: false, last: '', inHand: false, buy };
      feedMsg(this.phase === 'idle' ? '♠️ Tu t’assois avec ' + fmt(buy) + ' de jetons' : '♠️ Tu t’assois avec ' + fmt(buy) + ' : tu joueras à la prochaine main');
      chipsDirty(); this.ui();
      return true;
    }
    get me() { const s = this.seats[0]; return s && !s.ai && !s.left ? s : null; }
    leaveMe() {
      const s = this.me; if (!s) return;
      if (s.inHand && !s.folded && this.phase !== 'show') {
        s.folded = true; s.last = 'se couche'; this.muck(s);
        if (this.phase === 'bet') { if (this.toAct === 0) this.advance(); else if (this.alive.length === 1) this.winByFold(this.alive[0]); }
      }
      const back = s.stack; s.stack = 0; s.left = true;
      if (back > 0) chipsAdd(back);
      const net = back - (s.buy || 0); stat(net);
      feedMsg('♠️ Tu quittes la table avec ' + fmt(back) + (net ? ' (' + (net > 0 ? '+' : '−') + fmt(Math.abs(net)).replace('−', '') + ')' : ''));
      if (!s.inHand) this.seats[0] = null;
      chipsDirty();
    }
    rebuy(v) { const s = this.me; if (!s || s.inHand && !s.folded && this.phase !== 'idle' && this.phase !== 'show') return; if (!chipsTake(v)) { SND.no(); return; } s.stack += v; s.buy = (s.buy || 0) + v; SND.chips(); chipsDirty(); this.ui(); }
    // ---- une main
    startHand() {
      // les joueurs à sec s'en vont, d'autres prennent leur place
      for (let i = 0; i < 7; i++) { const s = this.seats[i]; if (s && s.ai && s.stack < this.o.bb) { const n = this.newAI(i); this.seats[i] = n; if (this.me) feedMsg('♠️ ' + s.name + ' n’a plus de jetons et quitte la table · ' + n.name + ' s’assoit (' + fmt(n.stack) + ')'); } if (s && s.left) this.seats[i] = null; }
      const live = this.seats.filter(s => s && s.stack > 0 && !s.left);
      if (live.length < 2) { this.phase = 'idle'; this.wait = 3; return; }
      this.hand++;
      for (const s of this.seats) if (s) Object.assign(s, { hole: [], c3: [], folded: false, allin: false, bet: 0, contrib: 0, acted: false, last: '', inHand: s.stack > 0 && !s.left, shown: false, win: 0 });
      this.btn = this.next(this.btn, s => s.inHand);
      const n = live.length;
      const sb = n === 2 ? this.btn : this.next(this.btn, s => s.inHand), bb = this.next(sb, s => s.inHand);
      this.post(sb, this.o.sb, 'petite blinde'); this.post(bb, this.o.bb, 'grosse blinde');
      this.curBet = this.o.bb; this.minRaise = this.o.bb; this.street = 0; this.board = []; this.c3b = []; this.msg = ''; this.bb = bb;
      this.deck = C().deck(1);
      this.phase = 'deal';
      dyn.buttonAt(...this.btnSpot());
      let first = true;
      for (let r = 0; r < 2; r++) { let j = sb; do { const s = this.seats[j]; this.q.add(first ? 0.4 : 0.16, () => this.dealHole(s)); first = false; j = this.next(j, s => s.inHand); } while (j !== sb && j >= 0); }
      this.q.add(0.45, () => { this.phase = 'bet'; this.toAct = this.next(bb, s => s.inHand && !s.folded && !s.allin); if (this.toAct < 0) { this.endStreet(); return; } this.prompt(); });
      chipsDirty(); this.ui();
    }
    btnSpot() { const p = this.seatAt(this.btn, -0.26), q = this.seatAt((this.btn + 1) % 7, -0.26); return [p.u + (q.u - p.u) * 0.28, p.w + (q.w - p.w) * 0.28]; }
    post(i, amt, why) { const s = this.seats[i]; const a = Math.min(amt, s.stack); this.put(s, a); s.last = why + ' ' + fmt(a); }
    put(s, a) { a = Math.max(0, Math.min(a, s.stack)); s.stack -= a; s.bet += a; s.contrib += a; if (s.stack === 0) s.allin = true; chipsDirty(); }
    dealHole(s) {
      const n = this.deck.pop(); s.hole.push(n);
      const i = s.hole.length - 1, p = this.seatAt(s.ch, -0.3), t = [this.T.u - p.u, this.T.w - p.w], l = Math.hypot(t[0], t[1]) || 1, f = [t[0] / l, t[1] / l], r = [f[1], -f[0]];
      const c = dyn.card(n, !s.ai && !s.left);
      dyn.place(c, p.u + r[0] * (i - 0.5) * 0.05, p.w + r[1] * (i - 0.5) * 0.05, F_() + PK_TOP + 0.001 + i * 0.0007, f[0], f[1], [this.T.u, this.T.w - PK_B + 0.12, F_() + PK_TOP + 0.05], 0.28);
      s.c3.push(c);
    }
    dealBoard(k) {
      const n = this.deck.pop(); this.board.push(n);
      const i = this.board.length - 1, c = dyn.card(n, true);
      dyn.place(c, this.T.u + (i - 2) * 0.088, this.T.w + 0.03, F_() + PK_TOP + 0.001, 0, -1, [this.T.u, this.T.w - PK_B + 0.12, F_() + PK_TOP + 0.05], 0.3, k * 0.12);
      this.c3b.push(c);
    }
    muck(s) { s.c3.forEach(c => { dyn.place(c, this.T.u + 0.3, this.T.w - PK_B + 0.2, F_() + PK_TOP + 0.002, 0, 1, [toLocal(c.to[0], c.to[2])[0], toLocal(c.to[0], c.to[2])[1], F_() + PK_TOP + 0.01], 0.3); if (c.up) dyn.turn(c, false, 0.2); }); }
    prompt() {
      if (this.phase !== 'bet') return;
      const s = this.seats[this.toAct];
      if (!s) { this.endStreet(); return; }
      if (s.ai) this.q.add(0.55 + rnd() * 1.0, () => this.aiAct(s));
      else { SND.bell(); this.ui(); }
    }
    toCall(s) { return Math.max(0, this.curBet - s.bet); }
    aiAct(s) {
      if (this.phase !== 'bet' || this.seats[this.toAct] !== s) return;
      const nOpp = Math.max(1, Math.min(4, this.alive.length - 1));
      const eq = C().equity(s.hole, this.board, nOpp, FEW ? 80 : 150);
      const toCall = this.toCall(s);
      const d = C().aiDecide({ eq, toCall, pot: this.pot, stack: s.stack, minRaise: this.minRaise, style: s.style, street: this.street, nOpp });
      if (d.act === 'fold') this.act(s, toCall > 0 ? 'fold' : 'check');
      else if (d.act === 'check' || d.act === 'call') this.act(s, toCall > 0 ? 'call' : 'check');
      else if (d.act === 'allin') this.act(s, 'raise', s.bet + s.stack);
      else this.act(s, 'raise', Math.max(this.curBet + this.minRaise, Math.round((s.bet + d.amount) / 5) * 5));
    }
    act(s, kind, to) {
      if (this.phase !== 'bet' || this.seats[this.toAct] !== s) return;
      const toCall = this.toCall(s);
      if (kind === 'fold') { s.folded = true; s.last = 'se couche'; this.muck(s); SND.flip(); }
      else if (kind === 'check') { s.last = 'parole'; SND.click(); }
      else if (kind === 'call') { this.put(s, toCall); s.last = s.allin ? 'tapis (' + fmt(s.bet) + ')' : 'suit ' + fmt(s.bet); SND.chip(); }
      else {
        to = Math.min(Math.round(to), s.bet + s.stack);
        const by = to - this.curBet;
        this.put(s, to - s.bet);
        if (to > this.curBet) {
          if (by >= this.minRaise) this.minRaise = by;
          this.curBet = to;
          for (const o of this.seats) if (o && o !== s && o.inHand && !o.folded && !o.allin) o.acted = false;
        }
        s.last = s.allin ? 'tapis (' + fmt(s.bet) + ')' : (toCall === 0 && this.street > 0 ? 'mise ' : 'relance à ') + fmt(s.bet);
        SND.chips();
      }
      s.acted = true;
      if (this.me && s !== this.me) this.msg = s.name + ' ' + s.last;
      this.ui();
      this.advance();
    }
    advance() {
      const alive = this.alive;
      if (alive.length === 1) { this.winByFold(alive[0]); return; }
      const can = alive.filter(s => !s.allin);
      const done = can.every(s => s.bet === this.curBet && (s.acted || can.length === 1));
      if (done) { this.q.add(0.5, () => this.endStreet()); this.phase = 'wait'; this.ui(); return; }
      this.toAct = this.next(this.toAct, s => s.inHand && !s.folded && !s.allin);
      this.prompt();
    }
    endStreet() {
      for (const s of this.seats) if (s) { s.bet = 0; s.acted = false; }
      this.curBet = 0; this.minRaise = this.o.bb; chipsDirty();
      if (this.street >= 3) { this.showdown(); return; }
      this.street++;
      this.deck.pop();                                  // la carte brûlée
      const n = this.street === 1 ? 3 : 1;
      for (let k = 0; k < n; k++) this.dealBoard(k);
      this.phase = 'deal';
      if (this.me && this.me.inHand) this.msg = ['', 'Le flop', 'Le turn', 'La rivière'][this.street];
      this.ui();
      this.q.add(0.5 + n * 0.12, () => {
        const can = this.alive.filter(s => !s.allin);
        if (can.length <= 1) { this.phase = 'wait'; this.q.add(0.9, () => this.endStreet()); return; }
        this.phase = 'bet'; this.toAct = this.next(this.btn, s => s.inHand && !s.folded && !s.allin); this.prompt(); this.ui();
      });
    }
    showdown() {
      this.phase = 'show';
      const folded = this.seats.map(s => !s || !s.inHand || s.folded), contrib = this.seats.map(s => s ? s.contrib : 0);
      const ev = this.seats.map((s, i) => folded[i] ? null : C().evalHand(s.hole.concat(this.board)));
      const win = C().award(contrib, folded, ev.map(e => e ? e.v : -1));
      this.seats.forEach((s, i) => { if (!s || folded[i]) return; s.shown = true; s.c3.forEach(c => { if (!c.up) dyn.turn(c, true, 0.35); }); });
      let best = null;
      win.forEach((w, i) => { if (w > 0) { const s = this.seats[i]; s.stack += w; s.win = w; if (!best || w > best.w) best = { s, w, e: ev[i] }; } });
      const names = win.map((w, i) => w > 0 ? this.seats[i].name + ' (' + C().handName(ev[i]) + ', +' + fmt(w) + ')' : null).filter(Boolean);
      this.msg = 'Abattage : ' + names.join(' · ');
      const me = this.seats[0];
      if (me && !me.ai && me.inHand) {
        if (me.win > 0) { SND.win(); bigMsg('Tu remportes le pot', '+' + fmt(me.win) + ' · ' + C().handName(ev[0]), 2.6); }
        else if (!me.folded) { SND.lose(); bigMsg(best ? best.s.name + ' gagne' : 'Perdu', best ? C().handName(best.e) : '', 2.2); }
      }
      chipsDirty(); this.ui();
      this.q.add(4.2, () => this.cleanup());
    }
    winByFold(s) {
      this.phase = 'show';
      const pot = this.pot; s.stack += pot; s.win = pot;
      for (const o of this.seats) if (o) o.bet = 0;
      this.msg = s.name + ' remporte ' + fmt(pot) + ' (les autres se sont couchés)';
      if (s === this.seats[0] && !s.ai) { SND.win(); bigMsg('Tu remportes le pot', '+' + fmt(pot), 2); }
      chipsDirty(); this.ui();
      this.q.add(2.4, () => this.cleanup());
    }
    cleanup() {
      for (const s of this.seats) if (s) { dyn.freeAll(s.c3); s.c3 = []; s.hole = []; s.contrib = 0; s.bet = 0; s.inHand = false; s.win = 0; }
      dyn.freeAll(this.c3b); this.c3b = []; this.board = [];
      if (this.seats[0] && this.seats[0].left) this.seats[0] = null;
      this.phase = 'idle'; this.wait = 1.6; this.toAct = -1;
      const me = this.me;
      if (me && me.stack <= 0) { this.msg = 'Tu n’as plus de jetons à cette table : recave ou lève-toi'; SND.lose(); }
      chipsDirty(); this.ui();
    }
    tick(dt) {
      this.q.tick(dt);
      if (this.phase === 'idle' && !this.q.busy) {
        const me = this.me;
        if (me && me.stack <= 0) return;                   // (le joueur à sec : on attend qu'il recave ou se lève)
        if ((this.wait -= dt * SPEED) <= 0) this.startHand();
      }
    }
    chips(out) {
      const F = F_();
      for (const s of this.seats) {
        if (!s) continue;
        const p = this.seatAt(s.ch, -0.12), b = this.seatAt(s.ch, -0.42), t = [this.T.u - p.u, this.T.w - p.w], l = Math.hypot(t[0], t[1]) || 1, side = [t[1] / l, -t[0] / l];
        if (s.stack > 0) out.push({ u: p.u, w: p.w, v: s.stack, small: true, side });
        if (s.bet > 0) out.push({ u: b.u, w: b.w, v: s.bet, small: true, side });
      }
      const inPot = this.seats.reduce((a, s) => a + (s ? s.contrib - s.bet : 0), 0);
      if (inPot > 0 && this.phase !== 'show') out.push({ u: this.T.u - 0.2, w: this.T.w - 0.28, v: inPot, small: true, side: [1, 0] });
    }
    ui() { if (SEAT && SEAT.game === this) renderPK(this); }
  }
  function renderPK(G) {
    const me = G.me, R5 = n => Math.round(n / 5) * 5;
    let h = '<div class="row"><span class="lb">Tapis</span>' + (G.board.length ? cardsHtml(G.board) : '<i>pas encore de cartes</i>') + ' <b>Pot ' + fmt(G.pot) + '</b></div>';
    if (me) {
      const e = me.hole.length === 2 && G.board.length >= 3 ? C().handName(C().evalHand(me.hole.concat(G.board))) : '';
      h += '<div class="row' + (G.phase === 'bet' && G.toAct === 0 ? ' cur' : '') + '"><span class="lb">Toi</span>' + (me.hole.length ? cardsHtml(me.hole) : '<i>prochaine main</i>') + ' <b>' + fmt(me.stack) + '</b>' + (e ? ' <small>' + e + '</small>' : '') + (me.folded && me.inHand ? ' <small>(couché)</small>' : '') + '</div>';
    }
    h += '<div class="pks">' + G.seats.map((s, i) => !s || i === 0 ? '' : '<span class="pk' + (s.folded || !s.inHand ? ' out' : '') + (G.toAct === i && G.phase === 'bet' ? ' cur' : '') + (G.btn === i ? ' btn' : '') + '"><b>' + esc(s.name) + '</b> ' + fmt(s.stack) + (s.shown ? '<span class="cds">' + cardsHtml(s.hole) + '</span>' : '') + (s.last ? '<small>' + esc(s.last) + '</small>' : '') + '</span>').join('') + '</div>';
    if (G.msg) h += '<div class="row dim">' + esc(G.msg) + '</div>';
    const btn = [];
    if (me && me.inHand && !me.folded && G.phase === 'bet' && G.toAct === 0) {
      const tc = G.toCall(me), pot = G.pot, max = me.bet + me.stack;
      const minTo = Math.min(max, G.curBet + G.minRaise);
      const half = Math.min(max, Math.max(minTo, R5(G.curBet + (pot + tc) / 2))), full = Math.min(max, Math.max(minTo, R5(G.curBet + pot + tc)));
      if (tc > 0) btn.push({ label: 'Se coucher', key: 'X', code: 'KeyX', act: () => G.act(me, 'fold') });
      btn.push({ label: tc > 0 ? (tc >= me.stack ? 'Suivre à tapis ' + fmt(me.stack) : 'Suivre ' + fmt(tc)) : 'Parole', key: 'C', code: ['KeyC', 'Space', 'Enter'], cls: 'main', act: () => G.act(me, tc > 0 ? 'call' : 'check') });
      if (max > G.curBet) {
        const w = G.curBet > 0 ? 'Relancer à ' : 'Miser ';
        if (minTo < max) btn.push({ label: w + fmt(minTo), key: '1', code: 'Digit1', act: () => G.act(me, 'raise', minTo) });
        if (half > minTo && half < max) btn.push({ label: '½ pot · ' + fmt(half), key: '2', code: 'Digit2', act: () => G.act(me, 'raise', half) });
        if (full > half && full < max) btn.push({ label: 'Pot · ' + fmt(full), key: '3', code: 'Digit3', act: () => G.act(me, 'raise', full) });
        btn.push({ label: 'Tapis · ' + fmt(max), key: '4', code: 'Digit4', cls: 'red', act: () => G.act(me, 'raise', max) });
      }
    } else if (me && (G.phase === 'idle' || !me.inHand || me.folded) && me.stack < G.o.bb * 40) {
      for (const v of [200, 500]) btn.push({ label: 'Recaver ' + fmt(v), key: v === 200 ? 'R' : 'T', code: v === 200 ? 'KeyR' : 'KeyT', off: SV.chips < v || (me.inHand && !me.folded && G.phase !== 'idle'), act: () => G.rebuy(v) });
    }
    const st = !me ? '' : me.stack <= 0 && G.phase === 'idle' ? 'Plus de jetons à la table : recave ou lève-toi' : G.phase === 'bet' ? (G.toAct === 0 && me.inHand && !me.folded ? 'À toi de parler' + (G.toCall(me) ? ' : ' + fmt(G.toCall(me)) + ' pour suivre' : '') : (G.seats[G.toAct] ? G.seats[G.toAct].name + ' réfléchit…' : '')) : G.phase === 'show' ? 'Fin de la main' : G.phase === 'deal' ? 'Le croupier distribue…' : 'Prochaine main…';
    ui.set(G.T.name + ' · No limit hold’em', 'Blinds ' + G.o.sb + '/' + G.o.bb + ' $ · main n° ' + G.hand, st, h, btn);
  }
  const PK_BUYS = [200, 500, 1000];

  /* ------------------------------------------------ les tables (créées à la construction) --------- */
  let BJT = [], PKT = [];
  function tables() {
    BJT = LAY.bj.map(T => new BJTable(T));
    PKT = [new PKTable(LAY.pk[0], { sb: 5, bb: 10, ai: PK_AI, stack: () => 300 + Math.round(rnd() * 140) * 5 })];
    if (PK2_NPC.length) PKT.push(new PKTable(LAY.pk[1], { sb: 25, bb: 50, ai: PK2_NPC, stack: () => 2000 + Math.round(rnd() * 600) * 5 }));
  }
  let chipsT = 0, chipsWant = true;
  function chipsDirty() { chipsWant = true; }
  function chipsRefresh() {
    chipsWant = false;
    const out = [];
    for (const G of BJT) G.chips(out);
    ROU.chips(out);
    for (const G of PKT) G.chips(out);
    // la table 2 de poker : une partie privée (si personne n'y est assis, un peu de jetons quand même)
    dyn.chips(out);
  }

  /* ------------------------------------------------ l'écran du joueur assis --------------------- */
  const CSS = `
#ca-ui{position:fixed;inset:0;pointer-events:none;z-index:70;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff5dc}
#ca-ui[hidden]{display:none}
#ca-ui .top{position:absolute;top:calc(8px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));right:calc(10px + env(safe-area-inset-right,0px));display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#ca-ui .top span{background:rgba(14,9,5,.82);border:1px solid rgba(212,184,90,.45);border-radius:999px;padding:6px 12px;font-weight:800;font-size:15px;white-space:nowrap}
#ca-ui .top .sp{flex:1;background:none;border:0;padding:0}
#ca-ui .top button{pointer-events:auto;border:1px solid rgba(212,184,90,.6);background:#3a0d14;color:#ffe9b0;border-radius:999px;padding:8px 14px;font:800 14px system-ui,sans-serif;cursor:pointer;min-height:40px}
#ca-ui .msg{position:absolute;left:0;right:0;top:22%;text-align:center;font:900 clamp(34px,7vw,72px) Georgia,serif;color:#ffd56b;text-shadow:0 4px 22px rgba(0,0,0,.85),0 0 2px #000;opacity:0;transition:opacity .2s;pointer-events:none}
#ca-ui .msg.on{opacity:1}
#ca-ui .msg small{display:block;font:800 clamp(16px,2.6vw,24px) system-ui,sans-serif;color:#fff;margin-top:6px}
#ca-ui .feed{position:absolute;top:calc(58px + env(safe-area-inset-top,0px));right:12px;display:flex;flex-direction:column;align-items:flex-end;gap:4px;max-width:min(420px,70vw)}
#ca-ui .feed div{background:rgba(14,9,5,.8);border-radius:8px;padding:5px 10px;font-size:13px;font-weight:700}
#ca-ui .pan{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom,0px));width:min(780px,calc(100vw - 16px));max-height:58vh;overflow:auto;pointer-events:auto;background:rgba(16,10,7,.9);border:1px solid rgba(212,184,90,.5);border-radius:16px;padding:10px 12px 12px;box-shadow:0 12px 40px rgba(0,0,0,.5)}
#ca-ui .hd{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
#ca-ui .hd b{font:800 17px Georgia,serif;color:#ffd56b}
#ca-ui .hd small{font-size:12px;color:#d9c79c}
#ca-ui .st{margin:4px 0 6px;font-size:14px;font-weight:700;color:#fff}
#ca-ui .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0;font-size:14px}
#ca-ui .row.cur{background:rgba(255,213,107,.12);border-radius:8px;padding:2px 6px}
#ca-ui .row.dim{color:#d9c79c;font-size:12.5px}
#ca-ui .row b{font-size:15px}
#ca-ui .lb{min-width:62px;font-size:12px;color:#d9c79c;text-transform:uppercase;letter-spacing:.04em}
#ca-ui .cd{display:inline-block;min-width:34px;padding:3px 5px;border-radius:6px;background:#fbfbf7;color:#111;font:800 18px Georgia,serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.5)}
#ca-ui .cd.r{color:#c8102e}
#ca-ui .cd.bk{background:repeating-linear-gradient(45deg,#9b1020 0 4px,#b52033 4px 8px);height:28px;vertical-align:middle}
#ca-ui .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#ca-ui .btns button{flex:1 1 auto;min-width:86px;min-height:44px;border-radius:10px;border:1px solid rgba(212,184,90,.45);background:#2a1d12;color:#ffe9b0;font:800 14px system-ui,sans-serif;cursor:pointer;padding:6px 10px;touch-action:manipulation}
#ca-ui .btns button.main{background:#c79b2e;color:#1b1206;border-color:#ffd56b}
#ca-ui .btns button.red{background:#7a1020;color:#fff}
#ca-ui .btns button.sel{outline:2px solid #ffd56b;background:#4a3417}
#ca-ui .btns button[aria-disabled=true]{opacity:.38;cursor:default}
#ca-ui .btns button kbd{display:inline-block;margin-left:6px;font:700 11px system-ui;opacity:.7;border:1px solid currentColor;border-radius:4px;padding:0 4px}
body.ca-phone #ca-ui .btns button kbd{display:none}
#ca-ui .btns button.chip{min-width:64px;border-radius:999px}
#ca-ui .btns button.c5{background:#8e1d1d}#ca-ui .btns button.c10{background:#1d4f8e}#ca-ui .btns button.c25{background:#1f6b35}#ca-ui .btns button.c100{background:#222}#ca-ui .btns button.c500{background:#5b1f7a}
#ca-ui .rb{display:grid;grid-template-columns:34px repeat(12,1fr) 40px;grid-template-rows:repeat(3,30px) 28px 28px;gap:2px;margin:6px 0}
#ca-ui .rb .r0{grid-row:1/4;grid-column:1;display:flex}#ca-ui .rb .r0 .rc{flex:1}
#ca-ui .rb .rn{grid-row:1/4;grid-column:2/14;display:grid;grid-template-columns:repeat(12,1fr);grid-template-rows:repeat(3,30px);gap:2px}
#ca-ui .rb .rcol{grid-row:1/4;grid-column:14;display:grid;grid-template-rows:repeat(3,30px);gap:2px}
#ca-ui .rb .rdz{grid-row:4;grid-column:2/14;display:grid;grid-template-columns:repeat(3,1fr);gap:2px}
#ca-ui .rb .rev{grid-row:5;grid-column:2/14;display:grid;grid-template-columns:repeat(6,1fr);gap:2px}
#ca-ui .rc{position:relative;border:1px solid rgba(239,230,200,.5);background:#0f5d34;color:#fff;font:800 13px Georgia,serif;border-radius:4px;cursor:pointer;padding:0;min-height:26px;touch-action:manipulation}
#ca-ui .rc.red{background:#a8141c}#ca-ui .rc.blk{background:#151515}#ca-ui .rc.z{background:#1b8a4c}
#ca-ui .rc.won{outline:3px solid #ffd56b;z-index:1}
#ca-ui .rc i{position:absolute;right:-4px;top:-6px;background:#ffd56b;color:#1b1206;border-radius:999px;font:900 10px system-ui;padding:1px 4px;font-style:normal}
#ca-ui .hn{display:inline-block;min-width:26px;text-align:center;border-radius:5px;font:800 13px Georgia,serif;padding:2px 3px}
#ca-ui .hn.red{background:#a8141c}#ca-ui .hn.blk{background:#151515;border:1px solid #444}#ca-ui .hn.z{background:#1b8a4c}
#ca-ui .pks{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}
#ca-ui .pk{background:rgba(255,255,255,.06);border-radius:8px;padding:3px 7px;font-size:12.5px;display:flex;flex-direction:column;gap:1px}
#ca-ui .pk.out{opacity:.45}#ca-ui .pk.cur{outline:2px solid #ffd56b}#ca-ui .pk.btn b::after{content:" Ⓓ";color:#ffd56b}
#ca-ui .pk small{color:#d9c79c;font-size:11.5px}
#ca-ui .pk .cd{font-size:13px;min-width:24px;padding:1px 3px}
#ca-ui .pk .cds{display:flex;gap:3px}
#ca-ui .slw{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
#ca-ui canvas.sl{width:200px;height:181px;border-radius:10px;border:2px solid #d4b85a}
#ca-ui .pys{display:flex;flex-direction:column;gap:2px;font-size:12.5px;flex:1;min-width:180px}
#ca-ui .pys small{color:#d9c79c;margin-top:4px}
#ca-ui .help{font-size:11.5px;color:#cbb88a;margin-top:6px}
body.ca-phone #ca-ui .help{display:none}
body.ca-phone #ca-ui .pan{max-height:52vh;padding:8px 8px 10px}
body.ca-phone #ca-ui .rb{grid-template-rows:repeat(3,26px) 26px 26px}
body.ca-phone #ca-ui .rb .rn,body.ca-phone #ca-ui .rb .rcol{grid-template-rows:repeat(3,26px)}
body.ca-on #touch,body.ca-on #hint,body.ca-on #crosshair,body.ca-on #weapon,body.ca-on #speed,body.ca-on #status,body.ca-on #stats,body.ca-on #state-bar,body.ca-on #sight,body.ca-on #injuries,body.ca-on #bodyme,body.ca-on #minimap-wrap,body.ca-on #btn-help,body.ca-on #btn-pause,body.ca-on #eco-needs,body.ca-on #eco-keys,body.ca-on #eco-fuel,body.ca-on #eco-limit,body.ca-on #eco-bus,body.ca-on #stars,body.ca-on #fusion-ui{display:none!important}
`;
  const ui = {
    el: null, msgT: 0,
    make() {
      if (this.el) return this.el;
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      const el = document.createElement('div'); el.id = 'ca-ui'; el.hidden = true;
      el.innerHTML = '<div class="top"><span class="ch">🪙 0 $</span><span class="cs">💵 0 $</span><span class="sp"></span><button type="button" class="q">Se lever <kbd>Échap</kbd></button></div>' +
        '<div class="msg"></div><div class="feed"></div>' +
        '<div class="pan" role="region" aria-label="Table de jeu"><div class="hd"><b></b><small></small></div><div class="st" aria-live="polite"></div><div class="bd"></div><div class="btns"></div><div class="help">Clavier : les touches entre crochets · ← → : regarder autour · Échap ou F : se lever</div></div>';
      document.body.appendChild(el);
      el.querySelector('.q').addEventListener('click', e => { e.stopPropagation(); leave('button'); });
      for (const k of ['pointerdown', 'pointerup', 'click', 'touchstart', 'wheel']) el.querySelector('.pan').addEventListener(k, e => e.stopPropagation());
      el.querySelector('.top button').addEventListener('pointerdown', e => e.stopPropagation());
      this.el = el; this.btns = [];
      return el;
    },
    show(on) {
      this.make();
      this.el.hidden = !on;
      document.body.classList.toggle('ca-on', !!on); document.body.classList.toggle('ca-phone', !!on && PHONE);
      if (!on) { this.el.querySelector('.feed').textContent = ''; this.el.querySelector('.msg').classList.remove('on'); }
      uiChips();
    },
    // titre, sous-titre, état, contenu (HTML déjà échappé), boutons [{ label, key, code, act, off, cls }]
    set(title, sub, state, body, btns) {
      const el = this.make();
      el.querySelector('.hd b').textContent = title; el.querySelector('.hd small').textContent = sub || '';
      el.querySelector('.st').innerHTML = state || '';
      el.querySelector('.bd').innerHTML = body || '';
      const box = el.querySelector('.btns'); box.innerHTML = '';
      this.btns = btns || [];
      for (const b of this.btns) {
        const e = document.createElement('button'); e.type = 'button'; e.className = b.cls || '';
        e.textContent = b.label;
        if (b.key) { const k = document.createElement('kbd'); k.textContent = b.key; e.appendChild(k); }
        if (b.off) e.setAttribute('aria-disabled', 'true');
        e.addEventListener('click', ev => { ev.stopPropagation(); if (b.off) { SND.no(); return; } b.act(); });
        box.appendChild(e);
      }
      uiChips();
    },
    key(code) {
      for (const b of this.btns) {
        const cs = Array.isArray(b.code) ? b.code : [b.code];
        if (cs.indexOf(code) >= 0) { if (b.off) { SND.no(); return true; } b.act(); return true; }
      }
      return false;
    },
  };
  function uiChips() {
    if (!ui.el) return;
    const S = K && K.S;
    ui.el.querySelector('.ch').textContent = '🪙 Jetons : ' + fmt(SV.chips);
    ui.el.querySelector('.cs').textContent = '💵 ' + fmt(S ? S.cash : 0);
  }
  function bigMsg(t, sub, sec) {
    if (!ui.el || ui.el.hidden) { K.toast((t || '') + (sub ? ' · ' + sub : '')); return; }
    const m = ui.el.querySelector('.msg');
    m.innerHTML = esc(t) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    m.classList.add('on'); ui.msgT = sec || 2;
  }
  function feedMsg(s) {
    if (!ui.el || ui.el.hidden) return;
    const f = ui.el.querySelector('.feed'), d = document.createElement('div'); d.textContent = s; f.appendChild(d);
    while (f.children.length > 4) f.firstChild.remove();
    setTimeout(() => { try { d.remove(); } catch (e) {} }, 5200);
  }

  /* ------------------------------------------------ s'asseoir, se lever --------------------------- */
  let SEAT = null, SN = null;
  const game = () => window.__game, player = () => { const g = game(); return g && g.player; };
  function busyWhy() {
    const g = player(), D = window.__kitDbg, E = window.__fwEco, MI = window.__fwMis, SC = window.__fwScarab;
    if (!g || !g.alive) return 'Pas maintenant';
    if (g.driving || (D && D.car)) return 'Descends d’abord de ton véhicule';
    if (E && E.busRiding) return 'Descends d’abord du bus';
    if (SC && SC.busy) return 'Tu es au Dôme Scarabolide';
    if (MI && MI.active) return 'Termine d’abord ta mission (' + MI.active.title + ')';
    if (K.wanted() > 0) return 'Le vigile t’a repéré : pas de jeu tant que la police te recherche';
    return null;
  }
  // où s'asseoir, et ce que voit la caméra (coordonnées locales u, y, w) : à hauteur des yeux, comme assis à la table
  // (le corps du joueur est caché le temps du jeu : on voit ses cartes, pas l'arrière de sa tête)
  function seatFor(kind, arg) {
    const F = PB.F;
    if (kind === 'bj') {
      const s = bjSeat(arg, 2), d = [-Math.sin(s.a), Math.cos(s.a)];
      return { u: s.u, w: s.w, fu: arg.u - s.u, fw: arg.w - 0.35 - s.w, y: F, eye: [s.u + d[0] * 0.2, F + 1.36, s.w + d[1] * 0.2], at: [arg.u - d[0] * 0.32, F + BJ_TOP, arg.w - d[1] * 0.32] };
    }
    if (kind === 'rou') { const R = LAY.rou, u = ROU_STOOLS[ROU_ME], w = R.w0 - 0.55; return { u, w, fu: 0, fw: 1, y: F + 0.17, eye: [20.6, F + 2.55, R.w0 - 0.5], at: [20.6, F + 0.78, (R.w0 + R.w1) / 2 + 0.1] }; }
    if (kind === 'pk') { const T = arg, p = pkPos(T, 0, PK_SEAT); return { u: p.u, w: p.w, fu: T.u - p.u, fw: T.w - p.w, y: F, eye: [p.u, F + 1.42, p.w + 0.05], at: [T.u, F + PK_TOP + 0.22, T.w - 0.1] }; }
    if (kind === 'slot') { const s = arg; return { u: s.su, w: s.w, fu: -s.face, fw: 0, y: F + 0.17, eye: [s.u + s.face * 1.35, F + 1.42, s.w], at: [s.u + s.face * 0.229, F + 1.4, s.w] }; }
    return null;
  }
  const bodyOn = on => { try { const g = player(); if (g && g.model && g.model.body) g.model.body.setEnabled(on); } catch (e) {} };
  function sit(kind, arg) {
    if (SEAT) return;
    const why = busyWhy(); if (why) { K.toast('🎰 ' + why); K.sound('no'); return; }
    // le poker : on choisit sa cave d'abord
    if (kind === 'pk' && !arg._buy) {
      const T = arg, G = PKT.find(g => g.T === T);
      if (!G) return;
      if (SV.chips < PK_BUYS[0]) { K.toast('♠️ Il faut au moins ' + fmt(PK_BUYS[0]) + ' de jetons pour s’asseoir (caisse, à droite de l’entrée)'); K.sound('no'); return; }
      K.panel.open({ title: '♠️ ' + T.name, sub: 'Texas hold’em sans limite · blinds 5/10 $', color: '#14532d',
        note: 'Tu as ' + fmt(SV.chips) + ' en jetons. Choisis ta cave : tes jetons restent à toi, tu les reprends en te levant.',
        items: PK_BUYS.map(v => ({ name: 'S’asseoir avec ' + fmt(v), desc: v === 500 ? 'conseillé : 50 grosses blindes' : v === 200 ? 'la cave minimum' : 'la cave maximum', priceText: fmt(v) + ' de jetons', off: SV.chips < v ? 'Pas assez de jetons : passe à la caisse' : false, act: () => { setTimeout(() => sitNow('pk', T, v), 60); return 'close'; } })) });
      return;
    }
    if (kind === 'rou' || kind === 'bj' || kind === 'slot') {
      if (SV.chips <= 0) { K.toast('🪙 Tu n’as pas de jetons : la caisse est à droite de l’entrée (achat en liquide ou par carte)'); K.sound('no'); }
    }
    sitNow(kind, arg);
  }
  function sitNow(kind, arg, buy) {
    if (SEAT) return;
    const why = busyWhy(); if (why) { K.toast('🎰 ' + why); return; }
    const g = player(); if (!g) return;
    let G = null;
    if (kind === 'bj') G = BJT.find(t => t.T === arg);
    else if (kind === 'rou') G = ROU;
    else if (kind === 'pk') { G = PKT.find(t => t.T === arg); if (!G || !G.sitMe(buy)) { K.toast('♠️ Impossible de s’asseoir (jetons ?)'); return; } }
    else if (kind === 'slot') G = SLOTG;
    if (!G) return;
    const S = seatFor(kind, arg);
    if (!SN) SN = new B.Li('ca_seatNode', scene);
    const p = Lw(S.u, S.w);
    SN.position.set(p[0], S.y, p[1]); SN.rotation.set(0, yawOf(S.fu, S.fw), 0);
    camPatch();
    const D = window.__kitDbg, kc = D && D.cam, cam = (kc && kc.cam) || scene.activeCamera;
    try { g.enterCar(SN, new V(0, 0, 0), 'SeatedIdle'); } catch (e) { console.warn('fusion casino : s’asseoir', e); if (kind === 'pk') G.leaveMe(); return; }
    let ft = null; try { const t = cam && cam.getTarget ? cam.getTarget() : null; if (t) ft = [t.x, t.y, t.z]; } catch (e) {}
    SEAT = { kind, arg, game: G, S, fov0: cam ? cam.fov : null, yaw: 0, t0: performance.now(), from: cam ? [cam.position.x, cam.position.y, cam.position.z] : null, fromT: ft };
    bodyOn(false);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    ui.show(true);
    if (kind === 'bj') G.sitMe();
    else if (kind === 'rou') G.sitMe();
    else if (kind === 'slot') G.sitMe(arg);
    G.ui();
    SV.visits++; save();
    chipsDirty();
  }
  function leave(why) {
    const s = SEAT; if (!s) return;
    SEAT = null;
    try { s.game.leaveMe(); } catch (e) { console.warn('fusion casino : se lever', e); }
    ui.show(false);
    bodyOn(true);
    const g = player();
    // on se relève derrière sa chaise
    const S = s.S, l = Math.hypot(S.fu, S.fw) || 1, bu = S.u - S.fu / l * 0.7, bw = S.w - S.fw / l * 0.7, p = Lw(bu, bw);
    try { if (g && g.driving) g.exitCar(new V(p[0], PB.F, p[1]), yawOf(S.fu, S.fw)); } catch (e) { console.warn('fusion casino : se lever', e); }
    const D = window.__kitDbg, kc = D && D.cam, cam = (kc && kc.cam) || scene.activeCamera;
    try { if (cam && s.fov0) cam.fov = s.fov0; if (kc) kc.yaw = yawOf(S.fu, S.fw); } catch (e) {}
    chipsDirty();
    if (why === 'travel') K.toast('🎰 Tu quittes le casino');
  }
  let camHooked = false;
  function camPatch() {
    const D = window.__kitDbg, kc = D && D.cam;
    if (!kc || camHooked || typeof kc.update !== 'function') return;
    const orig = kc.update;
    kc.update = function () { if (SEAT) return; return orig.apply(this, arguments); };
    camHooked = true;
  }
  // la caméra au-dessus de la table (on peut regarder un peu à gauche et à droite)
  function camDrive(dt) {
    const D = window.__kitDbg, kc = D && D.cam, cam = (kc && kc.cam) || scene.activeCamera;
    if (!cam || !SEAT) return;
    const S = SEAT.S, eng = scene.getEngine(), asp = eng.getRenderWidth() / Math.max(1, eng.getRenderHeight());
    // l'œil tourne autour de la cible quand on regarde à gauche ou à droite
    const ey = S.eye, at = S.at, du = ey[0] - at[0], dw = ey[2] - at[2], a = SEAT.yaw, cu = Math.cos(a), sa = Math.sin(a);
    const eu = at[0] + du * cu - dw * sa, ew = at[2] + du * sa + dw * cu;
    const tall = asp < 1, back = tall ? 1.35 : 1;
    const E = Lw(at[0] + (eu - at[0]) * back, at[2] + (ew - at[2]) * back), A = Lw(at[0], at[2]);
    const ey2 = at[1] + (ey[1] - at[1]) * back;
    // le panneau du bas cache une partie de l'écran : on vise un peu plus bas pour garder la table au-dessus
    const pan = ui.el && ui.el.querySelector('.pan'), frac = pan ? Math.min(0.6, pan.offsetHeight / Math.max(1, innerHeight)) : 0.3;
    const fovV = tall ? Math.min(1.45, 2 * Math.atan(Math.tan(0.62) / asp)) : 0.9;
    const dist = Math.hypot(E[0] - A[0], ey2 - at[1], E[1] - A[1]);
    const drop = dist * Math.tan(fovV / 2) * frac * 0.9;
    const want = [E[0], ey2, E[1]], look = [A[0], at[1] - drop, A[1]];
    const k = SEAT.from ? smooth((performance.now() - SEAT.t0) / 750) : 1;
    const fp = SEAT.from || want;
    cam.position.set(lerp(fp[0], want[0], k), lerp(fp[1], want[1], k), lerp(fp[2], want[2], k));
    const ft = SEAT.fromT || look;
    cam.setTarget(new V(lerp(ft[0], look[0], k), lerp(ft[1], look[1], k), lerp(ft[2], look[2], k)));
    cam.fov = SEAT.fov0 ? lerp(SEAT.fov0, fovV, k) : fovV;
  }

  /* ------------------------------------------------ le clavier, la souris, l'écran tactile -------- */
  const PASS = /^(KeyM|KeyO|KeyP|Tab|F\d+|MetaLeft|MetaRight|AltLeft|AltRight|ControlLeft|ControlRight)$/;
  let LOOK = 0;
  function keysOn() {
    window.addEventListener('keydown', e => {
      if (!SEAT) return;
      const E = window.__fwEco, PH = window.__fwPhone;
      if ((E && E.panel && E.panel.isOpen) || (PH && PH.isOpen)) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (PASS.test(e.code)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat && e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
      if (e.code === 'Escape' || e.code === 'KeyF') { leave('key'); return; }
      if (e.code === 'ArrowLeft' || e.code === 'KeyQ') { LOOK = -1; return; }
      if (e.code === 'ArrowRight') { LOOK = 1; return; }
      ui.key(e.code === 'NumpadEnter' ? 'Enter' : /^Numpad\d$/.test(e.code) ? 'Digit' + e.code.slice(6) : e.code);
    }, true);
    window.addEventListener('keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyQ') LOOK = 0; }, true);
    // la souris et le doigt : sur le décor, glisser fait regarder autour ; le jeu ne voit rien (pas de tir, pas de capture)
    let drag = null;
    const onCanvas = e => { if (!SEAT || !e.target) return false; const cv = scene.getEngine().getRenderingCanvas(); return e.target === cv; };
    window.addEventListener('pointerdown', e => { if (!onCanvas(e)) return; e.stopImmediatePropagation(); drag = { x: e.clientX, y0: SEAT.yaw }; }, true);
    window.addEventListener('pointermove', e => { if (!drag || !SEAT) return; SEAT.yaw = clamp(drag.y0 - (e.clientX - drag.x) * 0.004, -0.7, 0.7); if (onCanvas(e)) e.stopImmediatePropagation(); }, true);
    window.addEventListener('pointerup', e => { if (drag) { drag = null; if (onCanvas(e)) e.stopImmediatePropagation(); } }, true);
    for (const k of ['click', 'mousedown', 'mouseup', 'contextmenu', 'touchstart', 'touchmove', 'wheel']) window.addEventListener(k, e => { if (onCanvas(e)) { e.stopImmediatePropagation(); if (k === 'click' || k === 'contextmenu') e.preventDefault(); } }, { capture: true, passive: false });
  }

  /* ------------------------------------------------ la caisse, le bar, le vigile --------------------- */
  function cashier() {
    const S = K.S, tot = S.cash + S.bank;
    const buy = v => () => { if (!K.pay(v, 'des jetons')) return true; SV.chips += v; SV.bought += v; save(); SND.chips(); K.toast('🪙 +' + fmt(v) + ' de jetons (il t’en reste ' + fmt(SV.chips) + ')'); cashier(); return true; };
    const items = [100, 500, 1000, 5000].map(v => ({ name: 'Acheter ' + fmt(v) + ' de jetons', desc: v === 100 ? 'pour les machines à sous et la roulette' : v === 500 ? 'une cave de poker' : v === 1000 ? 'pour les tables de blackjack' : 'grand joueur', price: v, off: tot < v, act: buy(v) }));
    items.push({ name: 'Montant au choix…', desc: 'achète exactement ce que tu veux', priceText: '', off: tot < 5, act: () => { K.panel.open({ title: '🪙 Caisse · jetons', sub: 'Le liquide d’abord, puis la carte', color: '#b8860b', amount: { label: 'Jetons à acheter', max: tot, value: Math.min(tot, 200), presets: [20, 50, 200, 2000], ok: 'Acheter', onOk: v => { if (K.pay(v, 'des jetons')) { SV.chips += v; SV.bought += v; save(); SND.chips(); K.toast('🪙 +' + fmt(v) + ' de jetons'); } return false; } } }); return true; } });
    if (SV.chips > 0) {
      items.push({ name: 'Rendre mes jetons en liquide', desc: 'la caissière compte ' + fmt(SV.chips) + ' en billets', priceText: '+' + fmt(SV.chips), act: () => { const v = SV.chips; SV.chips = 0; SV.cashed += v; save(); K.earn(v, false); K.toast('💵 +' + fmt(v) + ' en liquide · merci de ta visite'); cashier(); return true; } });
      items.push({ name: 'Virement sur mon compte', desc: 'les gains vont à la banque (plus sûr que le liquide)', priceText: '+' + fmt(SV.chips), act: () => { const v = SV.chips; SV.chips = 0; SV.cashed += v; save(); K.earn(v, true); K.toast('🏦 +' + fmt(v) + ' virés sur ton compte'); cashier(); return true; } });
    }
    const bil = SV.bought || SV.cashed ? 'Depuis ta première visite : ' + fmt(SV.bought) + ' de jetons achetés, ' + fmt(SV.cashed) + ' repris. Coups gagnants : ' + fmt(SV.won) + ' · perdants : ' + fmt(SV.lost) + '.' : 'Les jetons servent à toutes les tables et aux machines. On les rachète au même prix.';
    K.panel.open({ title: '🪙 Caisse du casino', sub: 'Tes jetons : ' + fmt(SV.chips), color: '#b8860b', note: bil, items, stay: true });
  }
  function barMenu() {
    const it = (name, desc, price, f, e) => ({ name, desc, price, act: () => { if (price && !K.pay(price, name.toLowerCase())) return true; K.feed(f, e); SND.click(); K.toast('🍹 ' + name + (price ? ' (−' + fmt(price) + ')' : ' · offert par la maison')); return 'close'; } });
    K.panel.open({ title: '🍹 Bar Le Trèfle', sub: 'Boissons et en-cas · servis au comptoir', color: '#7a1f3d', note: 'Les cacahuètes sont offertes. Les boissons sans alcool seulement : on joue mieux les idées claires.', items: [
      it('Cacahuètes', 'une coupelle, offerte', 0, 3, 0),
      it('Café serré', 'pour rester éveillé à la table', 3, 0, 12),
      it('Jus d’orange pressé', 'des oranges pressées devant toi', 5, 5, 5),
      it('Soda bien frais', 'avec des glaçons et une rondelle de citron', 4, 2, 6),
      it('Cocktail « Trèfle d’Or »', 'sans alcool : menthe, citron vert, gingembre', 9, 4, 6),
      it('Club sandwich et frites', 'poulet, bacon, tomate, salade', 14, 38, 4),
      it('Planche mixte', 'fromages, charcuterie, pain', 18, 45, 2),
    ] });
  }
  function rulesInfo() {
    K.panel.open({ title: '🛡️ Le règlement du casino', sub: 'Le vigile t’explique', color: '#263238',
      note: 'Entrée réservée aux plus de 18 ans · les personnes recherchées par la police sont refusées · pas d’armes en salle. Jouer comporte des risques (endettement, isolement, dépendance) : pour être aidé, le 09 74 75 13 13 (appel non surtaxé).',
      items: [
        { name: 'Blackjack', desc: 'approche-toi de la place libre au milieu de la table et appuie sur F', priceText: '' },
        { name: 'Roulette', desc: 'le tabouret libre devant le tableau, F ; les jetons se posent en cliquant sur les cases', priceText: '' },
        { name: 'Poker', desc: 'dans la salle de cartes au fond à droite, la place libre face au croupier', priceText: '' },
        { name: 'Machines à sous', desc: 'à gauche ; une machine libre, F, puis Espace pour lancer', priceText: '' },
        { name: 'Tes statistiques', desc: SV.hands + ' coups joués · gagné ' + fmt(SV.won) + ' · perdu ' + fmt(SV.lost) + ' · meilleur coup ' + fmt(SV.best), priceText: '' },
      ] });
  }

  /* ------------------------------------------------ chaque image -------------------------------- */
  let near = false, wasIn = false, refuseT = 0, built = false, fails = 0;
  function update(pos, hud, dt) {
    if (!built || !pos) return;
    dt = dt > 0 && dt < 0.25 ? dt : 0.016;
    const q = toLocal(pos.x, pos.z), din = inside(pos.x, pos.z, 0.5);
    const close = din || (q[1] > -PB.P - 6 && q[1] < 4 && q[0] > -6 && q[0] < LAY.U + 6) || Math.hypot(pos.x - Lw(LAY.U / 2, LAY.D / 2)[0], pos.z - Lw(LAY.U / 2, LAY.D / 2)[1]) < 32;
    if (close !== near) {
      near = close;
      for (const m of G.meshes) m.setEnabled(close);
      dyn.show(close); peopleVis(close);
    }
    // le contrôle à l'entrée : un joueur recherché par la police est reconduit dehors
    const g = player();
    if (din && !wasIn && g && !g.driving && K.wanted() > 0 && performance.now() > refuseT) {
      refuseT = performance.now() + 4000;
      const p = Lw(LAY.U / 2 + 1.5, -2.6);
      try { g.cc.setPosition(new V(p[0], PB.F + 1.3, p[1])); g.cc.setVelocity(V.Zero()); } catch (e) {}
      K.toast('🛡️ Le vigile te barre la route : « Pas de ça ici. Revenez quand la police ne vous cherchera plus. »'); K.sound('no');
    }
    wasIn = din;
    if (!near && !SEAT) return;
    // les jeux tournent quand on est là
    for (const T of BJT) T.tick(dt);
    ROU.tick(dt);
    for (const T of PKT) T.tick(dt);
    SLOTG.tick(dt);
    dyn.tick(dt);
    if (chipsWant && (chipsT -= dt) <= 0) { chipsT = 0.08; chipsRefresh(); }
    if (SEAT) {
      if (!g || !g.alive || !g.driving) { const s = SEAT; SEAT = null; try { s.game.leaveMe(); } catch (e) {} ui.show(false); bodyOn(true); return; }
      if (LOOK) SEAT.yaw = clamp(SEAT.yaw + LOOK * dt * 1.2, -0.7, 0.7);
      camDrive(dt);
      if (ui.msgT > 0 && (ui.msgT -= dt) <= 0) ui.el.querySelector('.msg').classList.remove('on');
      if (hud) hud.hint = '';
    }
  }

  /* ------------------------------------------------ la construction et ce qu'on montre au reste ---- */
  const build0 = build;
  window.__fwCasino = {
    build(b, k) {
      try {
        build0(b, k); tables(); ROU.npcBets(); keysOn(); ui.make(); built = true;
        dyn.show(false); for (const m of G.meshes) m.setEnabled(false); near = false;
      } catch (e) { console.warn('fusion casino : construction', e); }
    },
    update(pos, hud, dt) { try { update(pos, hud, dt); } catch (e) { if (fails++ < 5) console.warn('fusion casino', e); } },
    get seated() { return !!SEAT; },
    get seat() { return SEAT ? { kind: SEAT.kind, title: SEAT.game.T ? SEAT.game.T.name : SEAT.kind } : null; },
    leave,
    get chips() { return SV.chips; },
    // pour les essais (tools/probe_v27.js)
    test: {
      speed(v) { SPEED = v || 1; return SPEED; },
      give(v) { SV.chips += v; save(); uiChips(); return SV.chips; },
      sit(kind, i, buy) {
        if (kind === 'bj') return sitNow('bj', LAY.bj[i || 0]);
        if (kind === 'rou') return sitNow('rou');
        if (kind === 'pk') return sitNow('pk', LAY.pk[0], buy || 500);
        if (kind === 'slot') return sitNow('slot', SLOTS.find(s => !s.npc && (i == null || s.i === i)) || SLOTS.find(s => !s.npc));
      },
      key: code => (SEAT ? ui.key(code) : false),
      state() {
        const s = SEAT && SEAT.game;
        return {
          seated: SEAT ? SEAT.kind : null, chips: SV.chips, near, meshes: G.meshes.length, out: G.out.length,
          cards: dyn.cards.filter(c => c.used).length, chipN: Object.values(dyn.chipM).reduce((a, C2) => a + C2.n, 0),
          bj: BJT.map(t => ({ phase: t.phase, round: t.round, me: t.me ? t.me.hands.map(h => ({ cards: h.cards.slice(), bet: h.bet, res: h.res })) : null, dealer: t.dealer.cards.slice(), ai: t.ai.length })),
          rou: { phase: ROU.phase, res: ROU.res, bets: Object.assign({}, ROU.bets), last: (SV.lastNums || []).slice(0, 5), timer: Math.round(ROU.timer) },
          pk: PKT.map(t => ({ phase: t.phase, hand: t.hand, street: t.street, board: t.board.slice(), toAct: t.toAct, pot: t.pot, seats: t.seats.map(x => x ? { n: x.name, st: x.stack, f: x.folded, last: x.last, ai: x.ai, in: !!x.inHand, bet: x.bet } : null) })),
          slot: { bet: SLOTG.bet, spin: !!SLOTG.spin, last: SLOTG.last.slice() },
          ui: ui.el && !ui.el.hidden ? { title: ui.el.querySelector('.hd b').textContent, state: ui.el.querySelector('.st').textContent, btns: ui.btns.map(b => b.label + (b.off ? ' (off)' : '')) } : null,
          people: POP.main && POP.main.people ? POP.main.people.length : 0, pop: POP.main ? POP.main.state || 'off' : 'none',
        };
      },
      rouBet(k) { return ROU.place(k); },
      spot: name => { const T = { bj: () => bjSeat(LAY.bj[0], 2), rou: () => ({ u: ROU_STOOLS[ROU_ME], w: LAY.rou.w0 - 0.8 }), pk: () => pkPos(LAY.pk[0], 0, PK_SEAT + 0.25), caisse: () => ({ u: 30, w: 3.7 }), bar: () => ({ u: 4.55, w: 4 }), door: () => ({ u: 20, w: -2 }), slot: () => { const s = SLOTS.find(x => !x.npc); return { u: s.su, w: s.w }; } }[name]; if (!T) return null; const p = T(), w = Lw(p.u, p.w); return { x: w[0], z: w[1], y: PB.F }; },
      local: (x, z) => toLocal(x, z),
      world: (u, w) => Lw(u, w),
      tagged: t => { const p = personTagged(t); return p ? { x: p.holder.position.x, y: p.holder.position.y, z: p.holder.position.z, sit: !!p.sitting } : null; },
    },
  };
})();
