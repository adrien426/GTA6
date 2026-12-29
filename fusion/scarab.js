/* Le Dôme Scarabolide (fusion/scarab.js) : Scarabolide en vrai, dans la ville.
   Sur l'île du Dôme, au nord de l'île des Jeux (un pont part de l'allée est-ouest), un stade aux mesures de Scarabolide :
   un terrain de 256 × 320 m, 64 m sous le toit de verre, des buts de 56 × 20 m, les 34 fleurs à nectar (le boost),
   des tribunes pleines de supporters, la façade, le parvis, le parking. Au cercle jaune de la billetterie, devant les
   portes : un match à 1, 2 ou 3 contre des bots (facile, normal, expert, champion), avec une mise et un gain en dollars,
   ou l'entraînement libre (gratuit). La borne « Scarabolide », à côté, ouvre le jeu complet (tous ses modes).
   La physique est celle du jeu d'origine, chargée telle quelle (scarabolide/physics.js et bots.js) : le ballon, les
   voitures qui collent aux murs, les sauts, les pirouettes, le boost, les démolitions, et les bots malins.
   Clavier : ZQSD / WASD ou flèches (rouler ; en l'air : piquer, cabrer, tourner), Espace (sauter ; deux fois : pirouette),
   Maj (boost), C (glisser ; en l'air : tonneau avec la direction), A et E (Q et E en QWERTY : tonneau), B (caméra ballon),
   Échap (pause). Manette (A saut, B boost, X glisse, Y caméra, LB/RB tonneau, gâchettes : gaz et frein) et écran tactile. */
(() => {
  'use strict';
  const ROOT = new URL('../', document.currentScript.src).href;
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const LOWQ = (() => { try { return (new URLSearchParams(location.search).get('quality') || localStorage.getItem('kit-quality') || 'high') === 'low'; } catch (e) { return false; } })();
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const game = () => window.__game, dbg = () => window.__kitDbg, eco = () => window.__fwEco;
  const player = () => { const g = game(); return g && g.player; };
  const toast = s => { const g = game(); if (g && g.map && g.map.showToast) g.map.showToast(s); };
  const money = n => { const E = eco(); return E && E.money ? E.money(n) : Math.round(n) + ' $'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const pick = a => a[Math.random() * a.length | 0];
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');

  /* ------------------------------------------------ la sauvegarde ------------------------------ */
  const KEY = 'fw-scarab';
  let SV = {};
  try { SV = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { SV = {}; }
  SV = Object.assign({ lvl: 'normal', min: 5, ride: 0, ball: 0, played: 0, won: 0, goals: 0, earned: 0 }, SV);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };

  /* ------------------------------------------------ la physique de Scarabolide ----------------- */
  // un petit THREE de calcul : juste ce dont la physique a besoin (mêmes formules que three.js r128)
  function makeThree() {
    class Vector3 {
      constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
      set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
      setX(x) { this.x = x; return this; } setY(y) { this.y = y; return this; } setZ(z) { this.z = z; return this; }
      setScalar(s) { this.x = this.y = this.z = s; return this; }
      clone() { return new Vector3(this.x, this.y, this.z); }
      copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
      add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
      addVectors(a, b) { this.x = a.x + b.x; this.y = a.y + b.y; this.z = a.z + b.z; return this; }
      sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
      subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
      addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
      multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
      divideScalar(s) { return this.multiplyScalar(1 / s); }
      negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
      dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
      lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
      length() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); }
      normalize() { return this.divideScalar(this.length() || 1); }
      setLength(l) { return this.normalize().multiplyScalar(l); }
      lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
      lerpVectors(a, b, t) { this.x = a.x + (b.x - a.x) * t; this.y = a.y + (b.y - a.y) * t; this.z = a.z + (b.z - a.z) * t; return this; }
      cross(v) { return this.crossVectors(this, v); }
      crossVectors(a, b) { const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z; this.x = ay * bz - az * by; this.y = az * bx - ax * bz; this.z = ax * by - ay * bx; return this; }
      distanceToSquared(v) { const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z; return dx * dx + dy * dy + dz * dz; }
      distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); }
      applyQuaternion(q) {
        const x = this.x, y = this.y, z = this.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
        const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
        this.x = ix * qw + iw * -qx + iy * -qz - iz * -qy; this.y = iy * qw + iw * -qy + iz * -qx - ix * -qz; this.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
        return this;
      }
      fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; this.z = a[o + 2]; return this; }
      toArray(a = [], o = 0) { a[o] = this.x; a[o + 1] = this.y; a[o + 2] = this.z; return a; }
    }
    class Quaternion {
      constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
      set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
      clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
      copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
      identity() { return this.set(0, 0, 0, 1); }
      setFromAxisAngle(a, ang) { const s = Math.sin(ang / 2); this.x = a.x * s; this.y = a.y * s; this.z = a.z * s; this.w = Math.cos(ang / 2); return this; }
      multiplyQuaternions(a, b) {
        const ax = a.x, ay = a.y, az = a.z, aw = a.w, bx = b.x, by = b.y, bz = b.z, bw = b.w;
        this.x = ax * bw + aw * bx + ay * bz - az * by; this.y = ay * bw + aw * by + az * bx - ax * bz;
        this.z = az * bw + aw * bz + ax * by - ay * bx; this.w = aw * bw - ax * bx - ay * by - az * bz; return this;
      }
      multiply(q) { return this.multiplyQuaternions(this, q); }
      premultiply(q) { return this.multiplyQuaternions(q, this); }
      length() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w); }
      normalize() { let l = this.length(); if (l === 0) return this.identity(); l = 1 / l; this.x *= l; this.y *= l; this.z *= l; this.w *= l; return this; }
      invert() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
      slerp(qb, t) {
        if (t === 0) return this; if (t === 1) return this.copy(qb);
        const x = this.x, y = this.y, z = this.z, w = this.w; let c = w * qb.w + x * qb.x + y * qb.y + z * qb.z;
        if (c < 0) { this.w = -qb.w; this.x = -qb.x; this.y = -qb.y; this.z = -qb.z; c = -c; } else this.copy(qb);
        if (c >= 1) { this.w = w; this.x = x; this.y = y; this.z = z; return this; }
        const s2 = 1 - c * c;
        if (s2 <= Number.EPSILON) { const s = 1 - t; this.w = s * w + t * this.w; this.x = s * x + t * this.x; this.y = s * y + t * this.y; this.z = s * z + t * this.z; return this.normalize(); }
        const s = Math.sqrt(s2), h = Math.atan2(s, c), ra = Math.sin((1 - t) * h) / s, rb = Math.sin(t * h) / s;
        this.w = w * ra + this.w * rb; this.x = x * ra + this.x * rb; this.y = y * ra + this.y * rb; this.z = z * ra + this.z * rb; return this;
      }
    }
    return { Vector3, Quaternion };
  }
  const T3 = makeThree();
  // physics.js et bots.js du jeu d'origine, dans une portée à part (les modes spéciaux sont éteints : du foot, rien d'autre)
  let ENG = null, engP = null, engErr = null;
  function engine() {
    if (ENG) return Promise.resolve(ENG);
    if (engP) return engP;
    engP = Promise.all(['physics.js', 'bots.js'].map(f => fetch(ROOT + 'scarabolide/' + f).then(r => { if (!r.ok) throw new Error(f + ' : ' + r.status); return r.text(); })))
      .then(([ph, bo]) => {
        const stubs = 'const carrying = () => false, POWERS = [], MX = { off: false }, PLATE = { solidAt: () => true }, ejectBump = () => {};\n';
        ENG = new Function('THREE', stubs + ph + '\n;\n' + bo + '\n;return { Ball, Car, hitBall, hitCars, predict, PADS, AR, TUNE, botThink, noInput, scoredSide, CHASSIS, arenaDist, REST };')(makeThree());
        engErr = null;
        return ENG;
      });
    engP.catch(e => { engErr = String(e && e.message || e); engP = null; });
    return engP;
  }

  /* ------------------------------------------------ le lieu ------------------------------------ */
  // le rond central dans la ville. Repère de Scarabolide : y vers le haut, Grenat attaque vers +z (le nord) ;
  // x de la ville = CX - x de Scarabolide (son repère est « à main droite », celui de la ville « à main gauche »)
  const CX = 770, CZ = 765, Y0 = 0.05;
  const AW = 128, AL = 160, AK = 252, RING = 36, FH = 32;      // le terrain (comme physics.js) ; des vitres à la façade ; hauteur de la façade
  const BILLET = { x: 770, z: 560, r: 1.7 };                    // le cercle jaune, devant les portes
  const OUT = { x: 770, z: 552 };                               // où l'on ressort après le match
  const TEAM = [
    { name: 'Grenat', css: '#e0193f', c: [0.86, 0.08, 0.2], dark: '#7a0718' },
    { name: 'Citrine', css: '#ffc21a', c: [1, 0.74, 0.06], dark: '#8a6400' },
  ];
  const LEVELS = [['facile', 'Facile', 20], ['normal', 'Normal', 50], ['expert', 'Expert', 100], ['champion', 'Champion', 200]];
  const TIMES = [5, 3, 2];
  const NAMES = ['Lucas', 'Inès', 'Hugo', 'Léa', 'Nathan', 'Camille', 'Yanis', 'Manon', 'Sacha', 'Jade', 'Malik', 'Chloé', 'Noah', 'Lina', 'Enzo', 'Zoé', 'Rayan', 'Louise'];
  // les voitures : le gabarit de Scarabolide (la boîte qui touche le ballon) et le modèle de la ville que l'on voit
  const RIDES = [
    { ch: 'cetoine', key: 'nsx', name: 'Sportive', desc: 'gabarit équilibré, le passe-partout' },
    { ch: 'machaon', key: 'ferrari', name: 'Coupé italien', desc: 'gabarit allongé, tirs puissants' },
    { ch: 'mante', key: 'volvo', name: 'Break', desc: 'gabarit hybride, bon pour dribbler' },
    { ch: 'lucane', key: 'kia', name: 'Petit SUV', desc: 'gabarit haut, fort au but et en l’air' },
    { ch: 'monarque', key: 'oldcar', name: 'Ancienne', desc: 'gabarit allongé, années 50' },
    { ch: 'gendarme', key: 'police', name: 'Police', desc: 'gabarit équilibré, gyrophares' },
  ];
  const BALLS = ['Ruche', 'Classique'];

  let B = null, scene = null, V = null, QB = null;
  let ARENA = null;          // le stade (intérieur, extérieur, foule, fleurs, écrans)
  let M = null;              // le match en cours
  let busy = null;           // null, 'load' (chargement), 'match'
  let MARK = null;

  /* ------------------------------------------------ aides de construction ---------------------- */
  const MATS = {};
  function std(name, o) {
    if (MATS[name]) return MATS[name];
    const m = new B.ms('sc_' + name, scene);
    m.diffuseColor = o.d ? new B.Ie(o.d[0], o.d[1], o.d[2]) : new B.Ie(1, 1, 1);
    m.specularColor = o.s ? new B.Ie(o.s[0], o.s[1], o.s[2]) : new B.Ie(0.05, 0.05, 0.05);
    if (o.sp) m.specularPower = o.sp;
    if (o.e) m.emissiveColor = new B.Ie(o.e[0], o.e[1], o.e[2]);
    if (o.tex) m.diffuseTexture = o.tex;
    if (o.etex) m.emissiveTexture = o.etex;
    if (o.alpha != null) m.alpha = o.alpha;
    if (o.unlit) { m.disableLighting = true; m.emissiveColor = m.emissiveColor || new B.Ie(1, 1, 1); }
    m.backFaceCulling = !o.two;
    return (MATS[name] = m);
  }
  function canvasTex(name, w, h, draw, o) {
    const t = new B.zo('sc_' + name, { width: w, height: h }, scene, true), c = t.getContext();
    draw(c, w, h); t.update(); if (o && o.alpha) t.hasAlpha = true;
    t.anisotropicFilteringLevel = 4;
    return t;
  }
  function mesh(name, pos, nrm, uv, idx, mat, parent) {
    const m = new B.Re('sc_' + name, scene);
    m.setVerticesData('position', pos, false);
    m.setVerticesData('normal', nrm, false);
    if (uv) m.setVerticesData('uv', uv, false);
    m.setIndices(idx);
    m.material = mat; m.isPickable = false; m.receiveShadows = false;
    if (parent) m.parent = parent;
    m.alwaysSelectAsActiveMesh = false;
    return m;
  }
  // une bande : des colonnes de points (même nombre dans chacune), reliées l'une à la suivante
  function strip(name, cols, mat, parent, keep) {
    const pos = [], nrm = [], uv = [], idx = [], n = cols.length, m = cols[0].length;
    for (const col of cols) for (const q of col) { pos.push(q[0], q[1], q[2]); nrm.push(q[3], q[4], q[5]); uv.push(q[6], q[7]); }
    for (let i = 0; i < n - 1; i++) {
      if (keep && !keep(i)) continue;
      for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = (i + 1) * m + j; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    }
    return mesh(name, pos, nrm, uv, idx, mat, parent);
  }
  // un éventail (sol, plafond) : le centre puis l'anneau
  function fan(name, ring, y, ny, uvOf, mat, parent) {
    const pos = [CX, y, CZ], nrm = [0, ny, 0], uv = uvOf(CX, CZ), idx = [];
    for (const [X, Z] of ring) { pos.push(X, y, Z); nrm.push(0, ny, 0); uv.push(...uvOf(X, Z)); }
    for (let i = 1; i < ring.length; i++) idx.push(0, i, i + 1);
    idx.push(0, ring.length, 1);
    return mesh(name, pos, nrm, uv, idx, mat, parent);
  }
  function quad(name, a, b, c, d, nrmv, mat, parent, uvs) {
    const pos = [...a, ...b, ...c, ...d], nrm = [...nrmv, ...nrmv, ...nrmv, ...nrmv];
    return mesh(name, pos, nrm, uvs || [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3], mat, parent);
  }
  const freeze = m => { try { m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; } catch (e) {} return m; };

  /* ------------------------------------------------ les textures ------------------------------- */
  function hexPath(c, x, y, r) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; c[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); }
  function ballTex(kind, glow) {
    return canvasTex('ball' + kind + (glow ? 'G' : ''), 1024, 512, (c, w, h) => {
      if (kind === 0) {   // la ruche : graphite et alvéoles ambrées
        c.fillStyle = glow ? '#000' : '#2b2723'; c.fillRect(0, 0, w, h);
        c.strokeStyle = glow ? '#b87400' : '#ffb300'; c.lineWidth = 9;
        const r = 40, dx = r * Math.sqrt(3), dy = r * 1.5;
        for (let row = -1; row * dy < h + r; row++) for (let col = -1; col * dx < w + r; col++) { hexPath(c, col * dx + (row & 1 ? dx / 2 : 0), row * dy, r - 3); c.stroke(); }
        if (!glow) { c.fillStyle = 'rgba(255,190,40,.14)'; c.fillRect(0, h * 0.47, w, h * 0.06); }
      } else {            // le classique : blanc à pentagones sombres
        c.fillStyle = glow ? '#000' : '#f4f4f0'; c.fillRect(0, 0, w, h);
        c.fillStyle = glow ? '#000' : '#1d1f24';
        for (let row = 0; row < 5; row++) for (let col = 0; col < 8; col++) { hexPath(c, (col + (row & 1) * 0.5) * w / 8, (row + 0.5) * h / 5, 34); c.fill(); }
        c.strokeStyle = glow ? '#0a2a4a' : '#c8ccd2'; c.lineWidth = 3;
        for (let row = 0; row < 5; row++) for (let col = 0; col < 8; col++) { hexPath(c, (col + (row & 1) * 0.5 + 0.5) * w / 8, (row + 0.5) * h / 5, 58); c.stroke(); }
      }
    });
  }
  let BALLMAT = [];
  function ballMat(k) {
    if (BALLMAT[k]) return BALLMAT[k];
    const m = new B.ms('sc_ballMat' + k, scene);
    m.diffuseTexture = ballTex(k, false); m.emissiveTexture = ballTex(k, true);
    m.specularColor = new B.Ie(0.35, 0.35, 0.35); m.specularPower = 48;
    return (BALLMAT[k] = m);
  }

  /* ------------------------------------------------ le parvis, la façade (sans la physique) ---- */
  function box(n, x0, y0, z0, x1, y1, z1, m, o) { return B.Xt(n, x0, y0, z0, x1, y1, z1, m, Object.assign({ shadow: false }, o || {})); }
  function signTex(name, w, h, text, bg, fg, font, sub) {
    return canvasTex(name, w, h, (c) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font;
      c.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
      if (sub) { c.font = 'bold ' + Math.round(h * 0.16) + 'px system-ui,sans-serif'; c.globalAlpha = 0.85; c.fillText(sub, w / 2, h * 0.8); c.globalAlpha = 1; }
    });
  }
  function plane(name, w, h, x, y, z, ry, mat, parent) {
    const p = B.yi.CreatePlane('sc_' + name, { width: w, height: h }, scene);
    p.position.set(x, y, z); p.rotation.y = ry || 0; p.material = mat; p.isPickable = false;
    if (parent) p.parent = parent;
    return freeze(p);
  }
  function buildPlaza() {
    const pave = B.Gx('pave', 'pave.jpg', { rough: 0.9 }), road = B.Gx('asphalt', 'asphalt.jpg', { rough: 0.85 });
    // la route, du pont au parvis ; le parking (des places tracées)
    box('scRoad', 798, 0, 456, 812, 0.016, 540, road, { tile: 8, physics: false });
    box('scPark', 812, 0, 478, 905, 0.016, 552, road, { tile: 8, physics: false });
    B.ar.roads.push([798, 456, 812, 540], [812, 478, 905, 552]);
    const white = B.hi('scLine', '#e9e9e4', 0.8);
    for (let x = 815; x <= 903; x += 2.75) for (const [z0, z1] of [[479.5, 485], [545, 550.5]]) box('scBay', x - 0.06, 0.016, z0, x + 0.06, 0.024, z1, white, { physics: false });
    // le parvis
    box('scPlaza', 690, 0, 476, 798, 0.02, 569, pave, { tile: 2, physics: false });
    box('scPlaza', 812, 0, 552, 860, 0.02, 569, pave, { tile: 2, physics: false });
    box('scPlaza', 798, 0, 540, 812, 0.02, 569, pave, { tile: 2, physics: false });
    // les portes vitrées (allumées), la marquise et ses piliers
    const door = std('door', { d: [0.55, 0.7, 0.82], e: [0.32, 0.42, 0.5], s: [0.9, 0.9, 0.9], sp: 64 });
    box('scDoors', 748, 0, 568.5, 792, 6.2, 569.2, door, { physics: false });
    const steel = B.hi('scSteel', '#d9dde2', 0.35, 0.6);
    box('scCanopy', 742, 6.6, 559, 798, 7.2, 569.2, steel, { physics: false });
    for (const x of [744, 796]) box('scPillar', x - 0.4, 0, 559.6, x + 0.4, 6.6, 560.4, steel);
    // l'enseigne au-dessus de l'entrée, et celle du nord
    const signM = std('sign', { tex: signTex('sign', 2048, 256, 'DÔME SCARABOLIDE', '#120a0d', '#ffc21a', '900 150px system-ui,sans-serif'), unlit: true });
    signM.emissiveTexture = signM.diffuseTexture;
    plane('sign', 84, 10.5, CX, 20, CZ - AL - RING - 0.7, 0, signM);
    plane('signN', 84, 10.5, CX, 20, CZ + AL + RING + 0.7, Math.PI, signM);
    // la billetterie (le guichet est à côté du cercle jaune)
    const kiosk = B.hi('scKiosk', '#7a0718', 0.6);
    box('scKiosk', 781, 0, 556, 789, 3.1, 562, kiosk);
    box('scKioskRoof', 780.4, 3.1, 555.4, 789.6, 3.4, 562.6, steel, { physics: false });
    const kM = std('kioskSign', { tex: signTex('kioskSign', 512, 128, 'BILLETTERIE', '#ffc21a', '#2b1a00', '900 72px system-ui,sans-serif'), unlit: true });
    kM.emissiveTexture = kM.diffuseTexture;
    plane('kioskSign', 7.6, 1.9, 785, 2.2, 555.9, 0, kM);
    // le ballon géant sur son socle, au milieu du parvis
    box('scPedestal', 766.4, 0, 512.4, 773.6, 2.4, 519.6, B.hi('scPedestal', '#3b3f46', 0.7));
    const big = B.yi.CreateSphere('sc_statue', { diameter: 5.8, segments: 32 }, scene);
    big.position.set(770, 2.4 + 2.9, 516); big.material = ballMat(0); big.isPickable = false; freeze(big);
    const plM = std('plaque', { tex: signTex('plaque', 512, 128, 'SCARABOLIDE', '#2b2723', '#ffb300', '900 70px system-ui,sans-serif', 'le foot en voitures · depuis toujours'), unlit: true });
    plM.emissiveTexture = plM.diffuseTexture;
    plane('plaque', 6.2, 1.55, 770, 1.25, 512.3, 0, plM);
    // les drapeaux des deux équipes
    const pole = B.hi('scPole', '#c9ced6', 0.4, 0.5);
    for (let i = 0; i < 10; i++) {
      const x = 700 + i * 10.5, t = TEAM[i & 1];
      box('scPole', x - 0.09, 0, 489.91, x + 0.09, 9, 490.09, pole);
      const fl = std('flag' + (i & 1), { d: t.c, e: t.c.map(v => v * 0.25), two: true });
      plane('flag', 2.6, 1.6, x + 1.4, 8, 490, 0, fl);
    }
    // des bancs
    const wood = B.hi('scWood', '#6d4c33', 0.8);
    for (const x of [712, 732, 808, 828]) box('scBench', x - 1.2, 0.42, 530, x + 1.2, 0.5, 530.6, wood);
  }
  // les murs du bâtiment pour la physique de la ville (on ne traverse pas la façade)
  function buildColliders() {
    const a = AW + RING, l = AL + RING, k = AK + RING * Math.SQRT2, zc = k - a, xc = k - l, hh = FH, th = 1.2;
    const inv = std('inv', { d: [0, 0, 0] });
    const wall = (x, z, w, d, ry) => { const m = B.Wm('scWall', new V(w, hh, d), new V(x, hh / 2, z), inv, { rotY: ry || 0, shadow: false }); m.isVisible = false; return m; };
    wall(CX - a, CZ, th, 2 * zc + 2, 0); wall(CX + a, CZ, th, 2 * zc + 2, 0);
    wall(CX, CZ - l, 2 * xc + 2, th, 0); wall(CX, CZ + l, 2 * xc + 2, th, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      // le pan coupé va de (a, zc) à (xc, l) dans le repère de Scarabolide ; dans la ville, x est retourné
      const x0 = CX - a * sx, z0 = CZ + zc * sz, x1 = CX - xc * sx, z1 = CZ + l * sz;
      wall((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) + 2, th, Math.atan2(-(z1 - z0), x1 - x0));
    }
  }

  /* ------------------------------------------------ le stade ----------------------------------- */
  function buildArena() {
    const S = ENG, A = S.AR;
    const { W, L, H, K, R, RT, GW, GH, GD } = A;
    const inner = new B.Li('scArena', scene), shell = new B.Li('scShell', scene);
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
    const dw = (x, z) => { const ax = Math.abs(x), az = Math.abs(z); return smin(Math.min(W - ax, L - az), (K - ax - az) * Math.SQRT1_2, 4); };
    const rayAt = (th, w) => { const sx = Math.sin(th), sz = Math.cos(th); let lo = 0, hi = 470; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (dw(m * sx, m * sz) > w) lo = m; else hi = m; } const r = (lo + hi) / 2; return [r * sx, r * sz]; };
    const Wx = x => CX - x, Wz = z => CZ + z;
    // le tour du terrain, un point tous les 3 m (et deux points sur chaque poteau : le mur et la bouche du but)
    const N0 = 2880, P0 = [], C0 = [0];
    for (let i = 0; i <= N0; i++) P0.push(rayAt(i / N0 * 2 * Math.PI, 0));
    for (let i = 1; i <= N0; i++) C0.push(C0[i - 1] + Math.hypot(P0[i][0] - P0[i - 1][0], P0[i][1] - P0[i - 1][1]));
    const per = C0[N0], nS = Math.round(per / 3);
    const thAt = s => { let lo = 0, hi = N0; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C0[m] < s) lo = m; else hi = m; } const t = (s - C0[lo]) / Math.max(1e-9, C0[hi] - C0[lo]); return (lo + t) / N0 * 2 * Math.PI; };
    const tp = Math.atan2(GW, L), posts = [[tp, true], [Math.PI - tp, false], [Math.PI + tp, true], [2 * Math.PI - tp, false]];
    let list = [];
    for (let i = 0; i < nS; i++) { const th = thAt(i * per / nS); if (posts.every(([p]) => Math.abs(wrap(th - p)) > 0.01)) list.push({ th, k: 0 }); }
    for (const [p, mouthFirst] of posts) { list.push({ th: p, k: 1, mouth: mouthFirst }); list.push({ th: p + 1e-7, k: 2, mouth: !mouthFirst, at: p }); }
    list.sort((a, b) => a.th - b.th);
    const SM = list.map(o => {
      const th = o.at != null ? o.at : o.th, [x, z] = rayAt(th, 0);
      const mouth = o.k ? o.mouth : Math.abs(x) < GW && Math.abs(z) > L - 0.5;
      const r = mouth ? 0 : Math.abs(z) > L - R - 6 && Math.abs(x) < GW + R ? R * clamp((Math.abs(x) - GW) / R, 0, 1) : R;
      return { th, x, z, mouth, r };
    });
    const n = SM.length;
    let arc = 0;
    SM.forEach((s, i) => { if (i) arc += Math.hypot(s.x - SM[i - 1].x, s.z - SM[i - 1].z); s.arc = arc; });
    const perim = arc + Math.hypot(SM[0].x - SM[n - 1].x, SM[0].z - SM[n - 1].z);
    // la normale vers l'extérieur (repère de Scarabolide), d'après les voisins distincts
    SM.forEach((s, i) => {
      let a = (i - 1 + n) % n, b = (i + 1) % n;
      while (Math.hypot(SM[a].x - s.x, SM[a].z - s.z) < 0.05) a = (a - 1 + n) % n;
      while (Math.hypot(SM[b].x - s.x, SM[b].z - s.z) < 0.05) b = (b + 1) % n;
      const tx = SM[b].x - SM[a].x, tz = SM[b].z - SM[a].z, l = Math.hypot(tx, tz) || 1;
      s.nx = -tz / l; s.nz = tx / l;
      if (s.nx * s.x + s.nz * s.z < 0) { s.nx = -s.nx; s.nz = -s.nz; }
    });
    const loop = f => { const out = SM.map((s, i) => f(s, i, s.arc)); out.push(f(SM[0], 0, perim)); return out; };   // (le premier point, répété : la texture ne saute pas)
    // le point du mur à la distance w du bord (le long du même rayon), à la hauteur y, et sa normale (vers le terrain)
    const pt = (s, w, y, nw, ny, u, v) => { const [x, z] = w ? rayAt(s.th, w) : [s.x, s.z]; const l = Math.hypot(nw, ny) || 1; return [Wx(x), Y0 + y, Wz(z), s.nx * nw / l, ny / l, -s.nz * nw / l, u, v]; };

    /* ---- les matériaux ---- */
    const floorTex = canvasTex('floor', 1024, 1280, (c, w, h) => {
      const X = x => (W - x) / (2 * W) * w, Z = z => (1 - (z + L) / (2 * L)) * h, m = w / (2 * W);
      c.fillStyle = '#2f6a34'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) if (i & 1) { c.fillStyle = 'rgba(255,255,255,.055)'; c.fillRect(0, i * h / 24, w, h / 24); }
      // les deux moitiés, légèrement teintées (Citrine défend le nord, Grenat le sud)
      let g = c.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, 'rgba(255,194,26,.13)'); g.addColorStop(1, 'rgba(255,194,26,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h * 0.5);
      g = c.createLinearGradient(0, h * 0.5, 0, h); g.addColorStop(0, 'rgba(224,25,63,0)'); g.addColorStop(1, 'rgba(224,25,63,.13)'); c.fillStyle = g; c.fillRect(0, h * 0.5, w, h * 0.5);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.9 * m;
      // le bord (là où commence l'arrondi), la ligne médiane, le rond central, les surfaces devant les buts
      c.beginPath(); SM.forEach((s, i) => { const [x, z] = s.r ? rayAt(s.th, s.r) : [s.x, s.z]; c[i ? 'lineTo' : 'moveTo'](X(x), Z(z)); }); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(X(W - R), Z(0)); c.lineTo(X(-W + R), Z(0)); c.stroke();
      c.beginPath(); c.arc(X(0), Z(0), 30 * m, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(X(0), Z(0), 1.6 * m, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
      for (const sg of [-1, 1]) {
        c.strokeRect(X(GW + 26), Z(sg > 0 ? L : -L + 48), (2 * GW + 52) * m, 48 * m);
        c.strokeStyle = sg > 0 ? 'rgba(255,194,26,.95)' : 'rgba(224,25,63,.95)'; c.lineWidth = 1.6 * m;
        c.beginPath(); c.moveTo(X(GW), Z(sg * L)); c.lineTo(X(-GW), Z(sg * L)); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.9 * m;
      }
      // le nom, dans le rond central (lisible depuis le sud)
      c.fillStyle = 'rgba(255,255,255,.22)'; c.font = '900 ' + Math.round(9 * m) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('SCARABOLIDE', X(0), Z(-14));
    });
    const floorM = std('floor', { tex: floorTex, s: [0.04, 0.04, 0.04], two: true });
    const boardTex = canvasTex('boards', 1024, 256, (c, w, h) => {
      const Y = y => (1 - y / 10) * h;
      c.fillStyle = '#285a2d'; c.fillRect(0, Y(2.6), w, h - Y(2.6));
      c.fillStyle = '#0d1420'; c.fillRect(0, 0, w, Y(2.6));
      c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(0, Y(2.6) - 3, w, 6);
      const ads = [['DÔME SCARABOLIDE', '#ffc21a', '#3a0a12'], ['BANQUE CENTRALE', '#e8eef6', '#16365c'], ['ATELIER CHROME', '#d8dde4', '#2a2d33'], ['CRÉDIT PALM KEY', '#fff1c4', '#0f4a3a']];
      ads.forEach(([t, fg, bg], i) => {
        const x0 = i * w / 4 + 6, x1 = (i + 1) * w / 4 - 6;
        c.fillStyle = bg; c.fillRect(x0, Y(9.4), x1 - x0, Y(3.2) - Y(9.4));
        c.fillStyle = fg; c.font = '900 34px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(t, (x0 + x1) / 2, (Y(9.4) + Y(3.2)) / 2, x1 - x0 - 12);
      });
    });
    boardTex.wrapU = 1;
    const boardM = std('boards', { tex: boardTex, two: true });
    const glassTex = canvasTex('glass', 256, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(200,225,240,.11)'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(235,240,245,.75)';
      c.fillRect(0, 0, 4, h); c.fillRect(w / 2 - 1, 0, 2, h);
      for (const y of [26, 42, 56]) c.fillRect(0, (1 - (y - 10) / (H - 10)) * h - 2, w, 4);
    }, { alpha: true });
    const glassM = std('glass', { tex: glassTex, s: [0.7, 0.75, 0.8], sp: 96, two: true });
    glassM.useAlphaFromDiffuseTexture = true;
    const ceilTex = canvasTex('ceil', 512, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(200,225,240,.08)'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(230,236,242,.7)'; c.lineWidth = 3;
      const r = 64, dx = r * Math.sqrt(3), dy = r * 1.5;
      for (let row = -1; row * dy < h + r; row++) for (let col = -1; col * dx < w + r; col++) { hexPath(c, col * dx + (row & 1 ? dx / 2 : 0), row * dy, r); c.stroke(); }
    }, { alpha: true });
    const ceilM = std('ceil', { tex: ceilTex, s: [0.6, 0.65, 0.7], sp: 96, two: true });
    ceilM.useAlphaFromDiffuseTexture = true;
    const netTex = canvasTex('net', 256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(245,245,245,.8)'; c.lineWidth = 3;
      for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); }
    }, { alpha: true });
    const netM = std('net', { tex: netTex, two: true });
    netM.useAlphaFromDiffuseTexture = true;
    const goalFloorM = std('goalFloor', { d: [0.15, 0.3, 0.17], two: true });
    const frameM = TEAM.map((t, i) => std('frame' + i, { d: t.c, e: t.c.map(v => v * 0.55) }));
    const concM = std('conc', { tex: new B.Ve(ROOT + 'textures/conc.jpg', scene), two: true, d: [0.78, 0.78, 0.76] });
    const standTex = canvasTex('stands', 256, 64, (c, w, h) => {
      c.fillStyle = '#3a3e45'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2a2d33'; c.fillRect(0, h * 0.72, w, h * 0.28);
      for (let i = 0; i < 6; i++) { c.fillStyle = '#5a1a26'; c.fillRect(i * w / 6 + 5, h * 0.18, w / 6 - 10, h * 0.42); }
    });
    const standM = std('stands', { tex: standTex, two: true });
    const facadeTex = canvasTex('facade', 256, 1024, (c, w, h) => {
      c.fillStyle = '#c9cdd3'; c.fillRect(0, 0, w, h);
      for (let f = 0; f < 7; f++) { const y = h - (f + 1) * h / 8; c.fillStyle = '#26313d'; c.fillRect(10, y + 18, w - 20, 52); c.fillStyle = '#9aa3ad'; c.fillRect(0, y + 74, w, 4); }
      c.fillStyle = '#7a0718'; c.fillRect(0, 0, w, h / 8 - 20); c.fillStyle = '#ffc21a'; c.fillRect(0, h / 8 - 28, w, 10);
      c.fillStyle = '#aab0b8'; c.fillRect(0, 0, 6, h);
    });
    const facadeM = std('facade', { tex: facadeTex, two: true, s: [0.15, 0.15, 0.15] });
    const roofTex = canvasTex('roof', 256, 256, (c, w, h) => {
      c.fillStyle = '#eef0f2'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d3d7dc'; for (let i = 0; i < 4; i++) c.fillRect(i * w / 4, 0, 5, h);
      c.fillStyle = '#e2e5e8'; c.fillRect(0, h / 2, w, 3);
    });
    const roofM = std('roof', { tex: roofTex, two: true, s: [0.2, 0.2, 0.2] });
    const crowdM = std('crowd', { d: [1, 1, 1], s: [0.02, 0.02, 0.02] });

    /* ---- le sol et l'arrondi, les murs vitrés, le plafond ---- */
    const NF = 6, NC = 6;
    const boards = loop((s, i, a) => {
      const out = [];
      for (let k = 0; k <= NF; k++) { const f = k / NF * Math.PI / 2, w = s.r * (1 - Math.sin(f)), y = s.r * (1 - Math.cos(f)); out.push(s.mouth ? pt(s, 0, GH, 1, 0, -a / 64, GH / 10) : pt(s, w, y, s.r ? s.r - w : 1, s.r ? s.r - y : 0, -a / 64, y / 10)); }
      out.push(s.mouth ? pt(s, 0, GH, 1, 0, -a / 64, GH / 10) : pt(s, 0, 10, 1, 0, -a / 64, 1));
      return out;
    });
    const boardsMesh = strip('boards', boards, boardM, inner);
    const glassRows = [10, 18, 26, 34, 42, 50, H - RT];
    const glass = loop((s, i, a) => {
      const out = [];
      for (const y of glassRows) { const yy = s.mouth ? Math.max(y, GH) : y; out.push(pt(s, 0, yy, 1, 0, a / 32, (yy - 10) / (H - 10))); }
      for (let k = 1; k <= NC; k++) { const f = k / NC * Math.PI / 2, w = RT * (1 - Math.cos(f)), y = H - RT + RT * Math.sin(f); out.push(pt(s, w, y, RT - w, (H - RT) - y, a / 32, (y - 10) / (H - 10))); }
      return out;
    });
    const glassMesh = strip('glass', glass, glassM, inner);
    const floorRing = SM.map(s => { const [x, z] = s.r ? rayAt(s.th, s.r) : [s.x, s.z]; return [Wx(x), Wz(z)]; });
    const floorMesh = fan('floor', floorRing, Y0, 1, (X, Z) => [(X - (CX - W)) / (2 * W), (Z - (CZ - L)) / (2 * L)], floorM, inner);
    floorMesh.receiveShadows = true;
    const ceilRing = SM.map(s => { const [x, z] = rayAt(s.th, RT); return [Wx(x), Wz(z)]; });
    const ceilMesh = fan('ceil', ceilRing, Y0 + H, -1, (X, Z) => [X / 40, Z / 40], ceilM, shell);

    /* ---- les buts : le filet, le sol, les poteaux et la barre (aux couleurs de l'équipe qui défend) ---- */
    const trans = [glassMesh, ceilMesh];
    for (const sg of [1, -1]) {
      const team = sg > 0 ? 1 : 0, P = (x, y, z) => [Wx(x), Y0 + y, Wz(sg * z)];
      const g0 = L, g1 = L + GD;
      trans.push(quad('goalBack', P(-GW, 0, g1), P(GW, 0, g1), P(GW, GH, g1), P(-GW, GH, g1), [0, 0, -sg], netM, inner, [0, 0, 7, 0, 7, 2.5, 0, 2.5]));
      trans.push(quad('goalSide', P(GW, 0, g0), P(GW, 0, g1), P(GW, GH, g1), P(GW, GH, g0), [1, 0, 0], netM, inner, [0, 0, 3.4, 0, 3.4, 2.5, 0, 2.5]));
      trans.push(quad('goalSide', P(-GW, 0, g0), P(-GW, 0, g1), P(-GW, GH, g1), P(-GW, GH, g0), [-1, 0, 0], netM, inner, [0, 0, 3.4, 0, 3.4, 2.5, 0, 2.5]));
      trans.push(quad('goalRoof', P(-GW, GH, g0), P(GW, GH, g0), P(GW, GH, g1), P(-GW, GH, g1), [0, -1, 0], netM, inner, [0, 0, 7, 0, 7, 3.4, 0, 3.4]));
      quad('goalFloor', P(-GW, 0.01, g0), P(GW, 0.01, g0), P(GW, 0.01, g1), P(-GW, 0.01, g1), [0, 1, 0], goalFloorM, inner);
      const bar = (x0, y0, z0, x1, y1, z1) => {
        const a = P(x0, y0, z0), b = P(x1, y1, z1), len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const c = B.yi.CreateCylinder('sc_post', { diameter: 0.9, height: len, tessellation: 12 }, scene);
        c.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        if (Math.abs(b[1] - a[1]) < 0.01) { if (Math.abs(b[0] - a[0]) > 0.01) c.rotation.z = Math.PI / 2; else c.rotation.x = Math.PI / 2; }
        c.material = frameM[team]; c.parent = inner; c.isPickable = false; freeze(c);
      };
      bar(GW, 0, g0, GW, GH, g0); bar(-GW, 0, g0, -GW, GH, g0); bar(-GW, GH, g0, GW, GH, g0);
      bar(GW, GH, g0, GW, GH, g1); bar(-GW, GH, g0, -GW, GH, g1); bar(-GW, GH, g1, GW, GH, g1);
    }

    /* ---- la coursive, les tribunes, la foule ---- */
    const out = (s, d, y, nw, ny, u, v) => { const x = s.x + s.nx * d, z = s.z + s.nz * d, l = Math.hypot(nw, ny) || 1; return [Wx(x), Y0 + y, Wz(z), s.nx * nw / l, ny / l, -s.nz * nw / l, u, v]; };
    const conc = loop(s => [out(s, 0, 0.02, 0, 1, Wx(s.x) / 8, Wz(s.z) / 8), out(s, RING, 0.02, 0, 1, Wx(s.x + s.nx * RING) / 8, Wz(s.z + s.nz * RING) / 8)]);
    strip('concourse', conc, concM, inner);
    const ROWS = []; ROWS.push([3, 0]); for (let k = 0; k <= 20; k++) ROWS.push([3 + 1.5 * k, 2.5 + 1.375 * k]);
    let arcO = 0;
    const standCols = loop((s, i) => {
      if (i) { const p = SM[i - 1]; arcO += Math.hypot((s.x + s.nx * 3) - (p.x + p.nx * 3), (s.z + s.nz * 3) - (p.z + p.nz * 3)); }
      return ROWS.map(([d, y], j) => out(s, d, y, j ? 0.55 : 1, j ? 0.83 : 0, arcO / 6, j ? j - 1 : -1.6));
    });
    const behindGoal = i => { const a = SM[i], b = SM[(i + 1) % n], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; return Math.abs(x) < GW + 3 && Math.abs(z) > L - 1; };
    strip('stands', standCols, standM, inner, i => !behindGoal(i));
    // la foule : un supporter de forme simple (tronc, tête), des milliers d'exemplaires d'un seul maillage
    const torso = B.yi.CreateBox('sc_fanT', { width: 0.5, height: 0.62, depth: 0.3 }, scene); torso.position.y = 0.66;
    const head = B.yi.CreateSphere('sc_fanH', { diameter: 0.27, segments: 3 }, scene); head.position.y = 1.12;
    const legs = B.yi.CreateBox('sc_fanL', { width: 0.44, height: 0.22, depth: 0.5 }, scene); legs.position.set(0, 0.36, 0.18);
    const fanMesh = B.Re.MergeMeshes([torso, head, legs], true, true);
    fanMesh.name = 'sc_crowd'; fanMesh.material = crowdM; fanMesh.isPickable = false; fanMesh.parent = inner;
    const prob = PHONE ? 0.2 : LOWQ ? 0.32 : 0.5, seats = [];
    let seed = 1234567; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const shirts = [[0.86, 0.08, 0.2], [1, 0.74, 0.06], [0.95, 0.95, 0.95], [0.12, 0.14, 0.18], [0.2, 0.35, 0.75], [0.55, 0.1, 0.15], [0.9, 0.6, 0.1], [0.35, 0.36, 0.4]];
    for (let i = 0; i < n; i++) {
      if (behindGoal(i)) continue;
      const a = SM[i], b = SM[(i + 1) % n];
      if (Math.hypot(a.x - b.x, a.z - b.z) < 0.5) continue;
      for (let j = 1; j < ROWS.length - 1; j++) {
        const [d, y] = ROWS[j];
        for (const t of [1 / 6, 0.5, 5 / 6]) {
          if (rnd() > prob) continue;
          const x = lerp(a.x + a.nx * (d + 0.55), b.x + b.nx * (d + 0.55), t), z = lerp(a.z + a.nz * (d + 0.55), b.z + b.nz * (d + 0.55), t);
          const nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t);
          // vers le terrain : la direction de la ville (nx, -nz) donne l'angle
          const yaw = Math.atan2(nx, -nz), sh = shirts[rnd() * shirts.length | 0], sc = 0.92 + rnd() * 0.16;
          seats.push({ X: Wx(x), Y: Y0 + y, Z: Wz(z), yaw, sc, c: sh, ph: rnd() * Math.PI * 2, side: z > 0 ? 1 : 0 });
        }
      }
    }
    const mtx = new Float32Array(seats.length * 16), col = new Float32Array(seats.length * 4);
    seats.forEach((p, k) => {
      const c = Math.cos(p.yaw) * p.sc, s = Math.sin(p.yaw) * p.sc, o = k * 16;
      mtx.set([c, 0, -s, 0, 0, p.sc, 0, 0, s, 0, c, 0, p.X, p.Y, p.Z, 1], o);
      col.set([p.c[0], p.c[1], p.c[2], 1], k * 4);
    });
    fanMesh.thinInstanceSetBuffer('matrix', mtx, 16, false);
    fanMesh.thinInstanceSetBuffer('color', col, 4, true);
    fanMesh.alwaysSelectAsActiveMesh = true;

    /* ---- la façade, le toit ---- */
    const facade = loop((s, i, a) => [out(s, RING, 0, -1, 0, (a + RING * 0.6) / 8, 0), out(s, RING, FH, -1, 0, (a + RING * 0.6) / 8, 1)]);
    strip('facade', facade, facadeM, shell);
    const roofRows = [0, 0.2, 0.45, 0.7, 0.88, 1];
    const roof = loop((s, i, a) => roofRows.map(t => { const d = RING - t * (RING + RT), y = FH + (H + 0.5 - FH) * t + 5 * Math.sin(Math.PI * t); return out(s, d, y, -0.7, 1, a / 20, t * 4); }));
    strip('roof', roof, roofM, shell);
    // les écrans au-dessus des buts (le score, le temps)
    const screenTex = new B.zo('sc_screen', { width: 1024, height: 288 }, scene, true);
    const screenM = std('screen', { tex: screenTex, unlit: true }); screenM.emissiveTexture = screenTex;
    plane('screenN', 46, 13, CX, Y0 + 40, CZ + L + 24, 0, screenM, inner);
    plane('screenS', 46, 13, CX, Y0 + 40, CZ - L - 24, Math.PI, screenM, inner);

    /* ---- les fleurs à nectar (le boost) ---- */
    const padM = std('pad', { d: [0.35, 0.25, 0.05], e: [0.9, 0.55, 0.05] });
    const orbM = std('orb', { d: [1, 0.75, 0.2], e: [1, 0.68, 0.12], alpha: 0.9 });
    const discS = B.yi.CreateCylinder('sc_padS', { diameter: 3.6, height: 0.08, tessellation: 24 }, scene);
    const discB = B.yi.CreateCylinder('sc_padB', { diameter: 5.6, height: 0.08, tessellation: 32 }, scene);
    const orbS = B.yi.CreateSphere('sc_orbS', { diameter: 0.9, segments: 10 }, scene);
    const orbB = B.yi.CreateSphere('sc_orbB', { diameter: 2.2, segments: 14 }, scene);
    for (const m of [discS, discB]) { m.material = padM; m.parent = inner; m.isPickable = false; m.setEnabled(false); }
    for (const m of [orbS, orbB]) { m.material = orbM; m.parent = inner; m.isPickable = false; m.setEnabled(false); }
    const pads = S.PADS.map((p, i) => {
      const d = (p.big ? discB : discS).createInstance('sc_pad' + i), o = (p.big ? orbB : orbS).createInstance('sc_orb' + i);
      d.parent = o.parent = inner; d.position.set(Wx(p.x), Y0 + 0.05, Wz(p.z)); o.position.set(Wx(p.x), Y0 + (p.big ? 1.9 : 0.75), Wz(p.z));
      d.isPickable = o.isPickable = false;
      return { p, d, o, y: o.position.y };
    });
    // tout ce qui ne bouge plus
    inner.getChildMeshes(false).forEach(m => { if (m !== fanMesh) freeze(m); });
    shell.getChildMeshes(false).forEach(freeze);
    return { inner, shell, pads, trans: trans.concat([netM]), fan: fanMesh, seats, mtx, screenTex, mats: { floorM, boardM, standM, facadeM, crowdM }, perim, n, SM, rayAt, ok: true };
  }

  /* ------------------------------------------------ l'écran du stade ---------------------------- */
  let screenKey = '';
  function drawScreen(force) {
    if (!ARENA || !ARENA.screenTex) return;
    const sc = M ? M.score : [0, 0], k = M ? sc[0] + ':' + sc[1] + ':' + (M.free ? 'L' : M.over ? 'P' + Math.floor(M.clock) : Math.ceil(M.clock)) + (M.phase === 'goal' ? 'G' : '') : 'idle';
    if (k === screenKey && !force) return;
    screenKey = k;
    const c = ARENA.screenTex.getContext(), w = 1024, h = 288;
    c.fillStyle = '#05070b'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!M) {
      c.fillStyle = '#ffc21a'; c.font = '900 92px system-ui,sans-serif'; c.fillText('DÔME SCARABOLIDE', w / 2, h * 0.4);
      c.fillStyle = '#e8edf3'; c.font = '700 40px system-ui,sans-serif'; c.fillText('Prochain match : à la billetterie', w / 2, h * 0.78);
    } else if (M.phase === 'goal') {
      c.fillStyle = TEAM[M.lastGoal].css; c.font = '900 170px system-ui,sans-serif'; c.fillText('BUT !', w / 2, h * 0.5);
    } else {
      c.fillStyle = TEAM[0].css; c.fillRect(0, 0, w * 0.36, h); c.fillStyle = TEAM[1].css; c.fillRect(w * 0.64, 0, w * 0.36, h);
      c.fillStyle = '#fff'; c.font = '900 150px system-ui,sans-serif'; c.fillText(String(sc[0]), w * 0.18, h * 0.55);
      c.fillStyle = '#2b2000'; c.fillText(String(sc[1]), w * 0.82, h * 0.55);
      c.fillStyle = '#fff'; c.font = '900 96px system-ui,sans-serif';
      c.fillText(M.free ? 'LIBRE' : M.over ? '+' + mmss(M.clock) : mmss(M.clock), w / 2, h * 0.5);
    }
    ARENA.screenTex.update();
  }

  /* ------------------------------------------------ le cercle jaune ----------------------------- */
  function mark(x, z, r) {
    const mk = (n, a) => { const m = new B.ms('sc_mark' + n, scene); m.diffuseColor = new B.Ie(1, 0.78, 0.1); m.emissiveColor = new B.Ie(1, 0.78, 0.1); m.specularColor = new B.Ie(0, 0, 0); m.disableLighting = true; m.alpha = a; m.backFaceCulling = false; return m; };
    const root = new B.Li('sc_markRoot', scene);
    const disc = B.yi.CreateCylinder('sc_markDisc', { diameter: r * 2, height: 0.1, tessellation: 36 }, scene);
    const beam = B.yi.CreateCylinder('sc_markBeam', { diameterTop: r * 1.7, diameterBottom: r * 2, height: 2.4, tessellation: 30, cap: 0 }, scene);
    disc.material = mk('D', 0.6); beam.material = mk('B', 0.16);
    disc.parent = beam.parent = root; disc.position.y = 0.07; beam.position.y = 1.22;
    for (const q of [disc, beam]) q.isPickable = false;
    root.position.set(x, 0.02, z);
    return { root, disc, beam, show(v) { if (root.isEnabled() !== !!v) root.setEnabled(!!v); } };
  }
  // (comme les repères des jeux : ni le cercle ni le verre dans le calcul de l'ombrage ambiant)
  let gbDone = null;
  function gbHook() {
    const gb = scene.geometryBufferRenderer || scene._geometryBufferRenderer;
    if (!gb || gbDone === gb) return;
    const rt = gb.getGBuffer && gb.getGBuffer(); if (!rt) return;
    const hide = v => {
      if (MARK) MARK.disc.isVisible = MARK.beam.isVisible = v;
      if (ARENA && ARENA.trans) for (const m of ARENA.trans) if (m && m.getClassName && m.getClassName() === 'Mesh') m.isVisible = v;
      for (const f of FX) f.m.isVisible = v;
    };
    rt.onBeforeBindObservable.add(() => hide(false));
    rt.onAfterUnbindObservable.add(() => hide(true));
    gbDone = gb;
  }

  /* ------------------------------------------------ les sons (courts, jamais en continu) -------- */
  let AC = null, OUTG = null, NOISE = null;
  function ac() {
    try { if (localStorage.getItem('kit-sound') === 'off') return null; } catch (e) {}
    try {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); OUTG = AC.createGain(); OUTG.gain.value = 0.55; OUTG.connect(AC.destination); }
      if (AC.state === 'suspended') AC.resume();
      return AC;
    } catch (e) { return null; }
  }
  function tone(f, d, type, v, to, at) {
    const A = ac(); if (!A || !(v > 0.0005)) return;
    try {
      const t0 = A.currentTime + (at || 0), o = A.createOscillator(), g = A.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(OUTG); o.start(t0); o.stop(t0 + d + 0.03);
    } catch (e) {}
  }
  function puff(d, freq, v, to, at) {
    const A = ac(); if (!A || !(v > 0.0005)) return;
    try {
      if (!NOISE) { NOISE = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const ch = NOISE.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
      const t0 = A.currentTime + (at || 0), s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
      s.buffer = NOISE; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + d); f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      s.connect(f); f.connect(g); g.connect(OUTG); s.start(t0, Math.random()); s.stop(t0 + d + 0.05);
    } catch (e) {}
  }
  // plus faible quand c'est loin de ta voiture
  const near = (x, y, z) => { if (!M || !M.me) return 1; const p = M.me.p; return clamp(1 - Math.hypot(x - p.x, y - p.y, z - p.z) / 180, 0.08, 1); };

  /* ------------------------------------------------ les effets ------------------------------ */
  const FX = [];
  function boom(p, color, size, life) {
    const m = B.yi.CreateSphere('sc_boom', { diameter: 2, segments: 12 }, scene), mat = new B.ms('sc_boomM', scene);
    mat.emissiveColor = new B.Ie(color[0], color[1], color[2]); mat.diffuseColor = new B.Ie(0, 0, 0); mat.specularColor = new B.Ie(0, 0, 0);
    mat.disableLighting = true; mat.alpha = 0.85; mat.backFaceCulling = false;
    m.material = mat; m.isPickable = false; m.position.set(CX - p.x, Y0 + p.y, CZ + p.z);
    FX.push({ m, mat, t: 0, life, size });
  }
  function fxTick(dt) {
    for (let i = FX.length - 1; i >= 0; i--) {
      const f = FX[i]; f.t += dt; const k = f.t / f.life;
      if (k >= 1) { try { f.m.dispose(); f.mat.dispose(); } catch (e) {} FX.splice(i, 1); continue; }
      f.m.scaling.setAll(1 + (f.size - 1) * Math.sqrt(k)); f.mat.alpha = 0.85 * (1 - k) * (1 - k);
    }
  }

  /* ------------------------------------------------ les voitures (ce qu'on voit) ----------------- */
  const MODELS = {};
  function model(key) {
    if (!MODELS[key]) MODELS[key] = (async () => {
      const url = 'kj/vehicles_' + key + '.json', json = await (await fetch(ROOT + url)).json();
      return B.sA(B.AG(json), scene, { pluginExtension: '.glb', name: url, rootUrl: ROOT + 'kj/' });
    })();
    MODELS[key].catch(() => { delete MODELS[key]; });
    return MODELS[key];
  }
  let PAINT = null, GLASS = null, HEADM = null, TAILM = null, FLAME = null, GLOW = null;
  function carMats() {
    if (PAINT) return;
    PAINT = TEAM.map((t, i) => { const m = new B.un('sc_paint' + i, scene); m.albedoColor = new B.Ie(t.c[0], t.c[1], t.c[2]).toLinearSpace(); m.metallic = 0.55; m.roughness = 0.3; m.clearCoat.isEnabled = true; m.clearCoat.roughness = 0.06; m.backFaceCulling = false; return m; });
    GLASS = new B.un('sc_carGlass', scene); GLASS.albedoColor = new B.Ie(0.02, 0.03, 0.04); GLASS.metallic = 0.2; GLASS.roughness = 0.05; GLASS.backFaceCulling = false;
    HEADM = new B.un('sc_head', scene); HEADM.albedoColor = B.Ie.White(); HEADM.emissiveColor = new B.Ie(1, 0.95, 0.85);
    TAILM = new B.un('sc_tail', scene); TAILM.albedoColor = new B.Ie(0.4, 0, 0); TAILM.emissiveColor = new B.Ie(0.6, 0.02, 0.02);
    FLAME = new B.ms('sc_flame', scene); FLAME.emissiveColor = new B.Ie(1, 0.62, 0.15); FLAME.diffuseColor = new B.Ie(0, 0, 0); FLAME.specularColor = new B.Ie(0, 0, 0); FLAME.disableLighting = true; FLAME.alpha = 0.85; FLAME.backFaceCulling = false;
    GLOW = TEAM.map((t, i) => { const m = new B.ms('sc_glow' + i, scene); m.emissiveColor = new B.Ie(t.c[0], t.c[1], t.c[2]); m.diffuseColor = new B.Ie(0, 0, 0); m.specularColor = new B.Ie(0, 0, 0); m.disableLighting = true; m.alpha = 0.55; m.backFaceCulling = false; return m; });
  }
  async function carVis(c, ride) {
    carMats();
    const root = new B.Li('sc_car', scene); root.rotationQuaternion = new QB(0, 0, 0, 1);
    const spec = window.__kitV && __kitV.specs && __kitV.specs[ride.key], box = c.box;
    const cont = await model(ride.key);
    const inst = cont.instantiateModelsToScene(nm => 'sc_' + nm, false, { doNotInstantiate: true });
    const u = inst.rootNodes[0];
    const holder = new B.Li('sc_carModel', scene); holder.parent = root;
    const size = spec ? spec.size : [1.9, 1.2, 4.4], s = box.l / size[2] * 1.03, sx = Math.min(s * 1.28, box.w / size[0]);
    holder.scaling.set(sx, s, s); holder.position.set(0, -ENG.REST, box.ox);
    u.parent = holder;
    u.getChildMeshes(false).forEach(m => {
      m.isPickable = false; m.hasVertexAlpha = false;
      const nm = (m.material && m.material.name || '').toUpperCase();
      if (nm === 'PAINT') m.material = PAINT[c.team];
      else if (nm === 'GLASS') m.material = GLASS;
      else if (nm === 'HEAD') m.material = HEADM;
      else if (nm === 'TAIL') m.material = TAILM;
      else if (m.material) { m.material.backFaceCulling = false; if (m.material.alpha < 1) m.material.alpha = 1; }
    });
    // les roues (comme les voitures de la ville : une roue, copiée quatre fois)
    const wheels = [], wheel = u.getDescendants(false).find(q => q.name === 'sc_wheel');
    if (spec) for (const wz of [spec.wheelZ, -spec.wheelZ]) for (const wx of [spec.wheelX, -spec.wheelX]) {
      const piv = new B.Li('sc_wheelPivot', scene); piv.parent = u; piv.position.set(wx, spec.wheelY, wz);
      const spin = new B.Li('sc_wheelSpin', scene); spin.parent = piv;
      if (wheel) { const flip = new B.Li('sc_wheelFlip', scene); flip.parent = spin; if (wx < 0) flip.rotation.y = Math.PI; const g = wheels.length === 3 ? wheel : wheel.clone('sc_wheel', flip); g.parent = flip; g.position.setAll(0); }
      wheels.push({ piv, spin, front: wz > 0 });
    }
    // la flamme du boost, et un liseré aux couleurs de l'équipe sous la voiture
    const fl = B.yi.CreateCylinder('sc_flame', { diameterTop: 0, diameterBottom: 0.75, height: 2.2, tessellation: 10 }, scene);
    fl.material = FLAME; fl.parent = root; fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.05, box.ox - box.l / 2 - 1.0); fl.isPickable = false; fl.setEnabled(false);
    const gl = B.yi.CreateBox('sc_glow', { width: box.w * 0.82, height: 0.04, depth: box.l * 0.86 }, scene);
    gl.material = GLOW[c.team]; gl.parent = root; gl.position.set(0, -ENG.REST + 0.06, box.ox); gl.isPickable = false;
    return { root, u, wheels, fl, gl, r: (spec ? spec.wheelRadius : 0.33) * s, ride };
  }
  function disposeVis(v) { try { v.root.dispose(false, false); } catch (e) {} }

  /* ------------------------------------------------ l'interface du match ------------------------ */
  const CSS = `
#sc-hud{position:fixed;inset:0;pointer-events:none;z-index:60;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff}
#sc-hud[hidden],#sc-touch[hidden]{display:none}
#sc-hud .top{position:absolute;top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);display:flex;align-items:stretch;border-radius:10px;overflow:hidden;box-shadow:0 4px 18px rgba(0,0,0,.45);font-weight:800}
#sc-hud .top .t0{background:#e0193f;padding:0 10px;font-size:12px;letter-spacing:.08em;display:flex;align-items:center}
#sc-hud .top .t1{background:#ffc21a;color:#2b2000;padding:0 10px;font-size:12px;letter-spacing:.08em;display:flex;align-items:center}
#sc-hud .top b{background:rgba(8,11,18,.86);min-width:36px;text-align:center;font-size:22px;line-height:34px}
#sc-hud .top .clk{background:rgba(8,11,18,.94);padding:0 12px;font-size:20px;line-height:34px;font-variant-numeric:tabular-nums;min-width:66px;text-align:center}
#sc-hud .big{position:absolute;top:26%;left:0;right:0;text-align:center;font-size:clamp(44px,10vw,104px);font-weight:900;text-shadow:0 6px 30px rgba(0,0,0,.7);opacity:0;transition:opacity .18s;letter-spacing:.02em}
#sc-hud .big.on{opacity:1}
#sc-hud .big small{display:block;font-size:.26em;font-weight:700;margin-top:6px;letter-spacing:0}
#sc-hud .feed{position:absolute;top:calc(56px + env(safe-area-inset-top,0px));right:12px;text-align:right;font-size:14px;font-weight:700}
#sc-hud .feed div{background:rgba(8,11,18,.72);padding:4px 10px;border-radius:8px;margin-bottom:4px;display:inline-block;clear:both;float:right}
#sc-hud .boost{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));width:108px;height:108px}
#sc-hud .boost svg{width:100%;height:100%;transform:rotate(-90deg)}
#sc-hud .boost circle{fill:none;stroke-width:10}
#sc-hud .boost .bg{stroke:rgba(8,11,18,.68)}
#sc-hud .boost .fg{stroke:#ffb300;stroke-linecap:round;stroke-dasharray:264;stroke-dashoffset:264}
#sc-hud .boost b{position:absolute;inset:0;display:grid;place-items:center;font-size:32px;font-weight:900;text-shadow:0 2px 8px rgba(0,0,0,.6)}
#sc-hud .boost small{position:absolute;left:0;right:0;bottom:-16px;text-align:center;font-size:11px;font-weight:700;opacity:.8}
#sc-hud .kmh{position:absolute;right:calc(134px + env(safe-area-inset-right,0px));bottom:calc(26px + env(safe-area-inset-bottom,0px));font-size:22px;font-weight:900;text-shadow:0 2px 8px rgba(0,0,0,.7)}
#sc-hud .kmh small{font-size:12px;font-weight:700;opacity:.85}
#sc-hud .help{position:absolute;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));max-width:min(560px,62vw);font-size:13px;line-height:1.5;background:rgba(8,11,18,.74);padding:10px 12px;border-radius:10px;transition:opacity .8s}
#sc-hud .help.off{opacity:0}
#sc-hud .btns{position:absolute;top:calc(8px + env(safe-area-inset-top,0px));right:12px;display:flex;gap:8px;pointer-events:auto}
#sc-hud .btns button{width:44px;height:44px;border-radius:50%;border:0;background:rgba(8,11,18,.74);color:#fff;font-size:19px;cursor:pointer}
#sc-hud .btns button.on{background:#ffb300;color:#241800}
body.sc-on #touch,body.sc-on #hint,body.sc-on #crosshair,body.sc-on #weapon,body.sc-on #speed,body.sc-on #status,body.sc-on #stats,body.sc-on #state-bar,body.sc-on #sight,body.sc-on #injuries,body.sc-on #bodyme,body.sc-on #minimap-wrap,body.sc-on #btn-help,body.sc-on #btn-pause,body.sc-on #eco-needs,body.sc-on #eco-keys,body.sc-on #eco-fuel,body.sc-on #eco-limit,body.sc-on #eco-bus,body.sc-on #stars{display:none!important}
#sc-touch{position:fixed;inset:0;z-index:61;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none}
#sc-touch .joy{position:absolute;left:calc(22px + env(safe-area-inset-left,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:156px;height:156px;border-radius:50%;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.28);pointer-events:auto;touch-action:none}
#sc-touch .joy i{position:absolute;left:50%;top:50%;width:66px;height:66px;margin:-33px 0 0 -33px;border-radius:50%;background:rgba(255,255,255,.38)}
#sc-touch .b{position:absolute;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(8,11,18,.55);color:#fff;font:900 13px system-ui,sans-serif;pointer-events:auto;touch-action:none;display:grid;place-items:center}
#sc-touch .b.on{background:rgba(255,255,255,.35)}
#sc-touch .jump{right:calc(120px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:92px;height:92px}
#sc-touch .boost{right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(112px + env(safe-area-inset-bottom,0px));width:92px;height:92px;background:rgba(255,179,0,.42)}
#sc-touch .slide{right:calc(132px + env(safe-area-inset-right,0px));bottom:calc(130px + env(safe-area-inset-bottom,0px));width:66px;height:66px}
body.sc-phone #sc-hud .boost{right:auto;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom,0px));width:84px;height:84px}
body.sc-phone #sc-hud .kmh{right:auto;left:calc(50% + 52px);bottom:calc(30px + env(safe-area-inset-bottom,0px))}
body.sc-phone #sc-hud .help{display:none}
`;
  const UI = {};
  function ui() {
    if (UI.hud) return UI;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const hud = document.createElement('div'); hud.id = 'sc-hud'; hud.hidden = true;
    hud.innerHTML = '<div class="top"><span class="t0">GRENAT</span><b class="s0">0</b><span class="clk">5:00</span><b class="s1">0</b><span class="t1">CITRINE</span></div>' +
      '<div class="big"></div><div class="feed"></div>' +
      '<div class="kmh"></div>' +
      '<div class="boost"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="fg" cx="50" cy="50" r="42"/></svg><b>33</b><small>BOOST</small></div>' +
      '<div class="help"></div>' +
      '<div class="btns"><button type="button" class="cam" aria-label="Caméra ballon">🎥</button><button type="button" class="pz" aria-label="Pause">⏸</button></div>';
    document.body.appendChild(hud);
    hud.querySelector('.cam').addEventListener('click', e => { e.stopPropagation(); toggleCam(); });
    hud.querySelector('.pz').addEventListener('click', e => { e.stopPropagation(); pause(); });
    for (const b of hud.querySelectorAll('.btns button')) b.addEventListener('pointerdown', e => e.stopPropagation());
    const tc = document.createElement('div'); tc.id = 'sc-touch'; tc.hidden = true;
    tc.innerHTML = '<div class="joy"><i></i></div><div class="b jump">SAUT</div><div class="b boost">BOOST</div><div class="b slide">GLISSE</div>';
    document.body.appendChild(tc);
    const joy = tc.querySelector('.joy'), knob = joy.querySelector('i');
    let jid = null;
    const jset = e => {
      const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
      let x = (e.clientX - cx) / R, y = (cy - e.clientY) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      TOUCH.x = x; TOUCH.y = y; TOUCH.m = Math.min(1, m);
      knob.style.transform = 'translate(' + (x * R * 0.6) + 'px,' + (-y * R * 0.6) + 'px)';
    };
    joy.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); jid = e.pointerId; try { joy.setPointerCapture(jid); } catch (er) {} jset(e); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === jid) { e.preventDefault(); jset(e); } });
    const jend = e => { if (e.pointerId !== jid) return; jid = null; TOUCH.x = TOUCH.y = TOUCH.m = 0; knob.style.transform = ''; };
    joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);
    for (const k of ['jump', 'boost', 'slide']) {
      const b = tc.querySelector('.' + k), on = v => { TOUCH[k] = v; b.classList.toggle('on', v); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (er) {} on(true); });
      b.addEventListener('pointerup', () => on(false)); b.addEventListener('pointercancel', () => on(false));
    }
    Object.assign(UI, { hud, tc, big: hud.querySelector('.big'), feed: hud.querySelector('.feed'), clk: hud.querySelector('.clk'), s0: hud.querySelector('.s0'), s1: hud.querySelector('.s1'),
      bfg: hud.querySelector('.boost .fg'), bnum: hud.querySelector('.boost b'), help: hud.querySelector('.help'), kmh: hud.querySelector('.kmh'), cam: hud.querySelector('.cam'), bigT: 0 });
    return UI;
  }
  const TOUCH = { x: 0, y: 0, m: 0, jump: false, boost: false, slide: false };
  function big(html, t) { const U = ui(); U.big.innerHTML = html; U.big.classList.add('on'); U.bigT = t || 2; }
  function feed(s) {
    const U = ui(), d = document.createElement('div'); d.textContent = s; U.feed.appendChild(d);
    while (U.feed.children.length > 4) U.feed.firstChild.remove();
    setTimeout(() => { try { d.remove(); } catch (e) {} }, 4200);
  }
  function hudOn(v) {
    const U = ui();
    U.hud.hidden = !v; U.tc.hidden = !(v && PHONE);
    document.body.classList.toggle('sc-on', !!v); document.body.classList.toggle('sc-phone', !!v && PHONE);
    if (!v) { U.big.classList.remove('on'); U.feed.textContent = ''; }
  }

  /* ------------------------------------------------ le clavier, la manette, l'écran tactile ------ */
  const KEYS = new Set();
  const SWALLOW = /^(Key[A-Z]|Digit\d|Arrow|Space|Shift|Control|Alt|Enter|Tab|Backquote|Minus|Equal|Bracket|Semicolon|Quote|Backslash|Comma|Period|Slash|Numpad)/;
  function keysOn() {
    window.addEventListener('keydown', e => {
      if (!M || !M.seated) return;
      const E = eco(), PH = window.__fwPhone; if ((E && E.panel && E.panel.isOpen) || (PH && PH.isOpen)) return;           // le panneau (pause, fin du match) a la main
      if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pause(); return; }   // (le panneau qui s'ouvre ne doit pas voir cette même touche)
      if ((e.code === 'KeyB' || e.code === 'KeyV') && !e.repeat) toggleCam();
      if (SWALLOW.test(e.code)) { KEYS.add(e.code); e.preventDefault(); e.stopPropagation(); }
    }, true);
    window.addEventListener('keyup', e => { KEYS.delete(e.code); }, true);    // (le relâché passe aussi au jeu : rien ne reste enfoncé)
    window.addEventListener('blur', () => KEYS.clear());
  }
  const GP = { cam: false, start: false };
  function readPad() {
    const h = c => KEYS.has(c) ? 1 : 0;
    let x = Math.max(h('KeyD'), h('ArrowRight')) - Math.max(h('KeyA'), h('ArrowLeft'));
    let y = Math.max(h('KeyW'), h('ArrowUp')) - Math.max(h('KeyS'), h('ArrowDown'));
    let thr = y, jump = !!(h('Space')), boost = !!(h('ShiftLeft') || h('ShiftRight')), slide = !!(h('KeyC') || h('KeyX')), roll = h('KeyE') - h('KeyQ');
    let rx = 0, ry = 0;
    try {
      const gps = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const g of gps) {
        if (!g || !g.connected) continue;
        const ax = g.axes, bt = i => g.buttons[i] ? g.buttons[i].value : 0, dz = v => Math.abs(v || 0) < 0.12 ? 0 : v;
        if (Math.abs(dz(ax[0])) > Math.abs(x)) x = dz(ax[0]);
        if (Math.abs(dz(-ax[1])) > Math.abs(y)) y = dz(-ax[1]);
        const rt = bt(7), lt = bt(6); if (rt > 0.05 || lt > 0.05) thr = rt - lt;
        jump = jump || bt(0) > 0.5; boost = boost || bt(1) > 0.5; slide = slide || bt(2) > 0.5; roll += (bt(5) > 0.5) - (bt(4) > 0.5);
        rx = dz(ax[2]); ry = dz(ax[3]);
        const cam = bt(3) > 0.5, st = bt(9) > 0.5;
        if (cam && !GP.cam) toggleCam(); if (st && !GP.start) pause();
        GP.cam = cam; GP.start = st;
        break;
      }
    } catch (e) {}
    if (TOUCH.m > 0.12) { x = TOUCH.x; y = TOUCH.y; thr = TOUCH.y < -0.6 ? -1 : 1; }
    jump = jump || TOUCH.jump; boost = boost || TOUCH.boost; slide = slide || TOUCH.slide;
    return { x, y, thr, jump, boost, slide, roll: clamp(roll, -1, 1), rx, ry };
  }
  // comme humanInput de Scarabolide : zone morte, puis sensibilité
  function humanIn(c, P) {
    const i = c.in, m = Math.hypot(P.x, P.y), k = m > 0.08 ? (m - 0.08) / (1 - 0.08) / m : 0, s = 1.2;
    i.sx = clamp(P.x * k * s, -1, 1); i.sy = clamp(P.y * k * s, -1, 1); if (Math.abs(i.sx) < 0.04) i.sx = 0;
    i.thr = clamp(P.thr, -1, 1); i.jump = P.jump; i.boost = P.boost; i.slide = P.slide; i.roll = P.roll; i.use = false;
  }

  /* ------------------------------------------------ la caméra (comme celle de Scarabolide) ------ */
  const CAM = { flat: new T3.Vector3(0, 0, 1), pitch: 0, mix: 1, fov: 1, snap: true, ball: true, swing: { x: 0, y: 0 } };
  const _a = new T3.Vector3(), _b = new T3.Vector3(), _c = new T3.Vector3(), _d = new T3.Vector3(), _e = new T3.Vector3(), _q = new T3.Quaternion();
  const UP = new T3.Vector3(0, 1, 0);
  function headOf(d, keep, out) { const v = d.y; out.copy(d); out.y = 0; const h = out.length(); if (h > 0.02) out.divideScalar(h); else out.copy(keep); return [Math.atan2(v, h), h / (Math.hypot(h, v) || 1)]; }
  const turnTo = (a, b) => Math.atan2(a.z * b.x - a.x * b.z, a.dot(b));   // (angle signé autour de la verticale, de a vers b)
  function rotY(v, ang) { const c = Math.cos(ang), s = Math.sin(ang), x = v.x, z = v.z; v.x = x * c + z * s; v.z = -x * s + z * c; return v; }
  function camera(dt, c, P, focus) {
    const snap = CAM.snap, bc = CAM.ball && !!focus;
    CAM.mix = snap ? +bc : clamp(CAM.mix + (bc ? 1 : -1) * dt * 3.5 * 1.2, 0, 1);
    const cdir = _a, cf = _b, cbf = _c;
    if (c.grounded) cdir.set(0, 0, 1).applyQuaternion(M.vq);
    else {
      const hs = Math.hypot(c.v.x, c.v.z), tilt = clamp(Math.atan2(c.v.y, Math.max(hs, 22)), -0.65, 0.9);
      if (hs > 6) cdir.set(c.v.x / hs, 0, c.v.z / hs); else { cdir.copy(CAM.flat); cdir.y = 0; cdir.normalize(); }
      cdir.multiplyScalar(Math.cos(tilt)).addScaledVector(UP, Math.sin(tilt));
    }
    let [pitch] = headOf(cdir, CAM.flat, cf); pitch = clamp(pitch, -0.7, 0.95);
    let yaw = turnTo(CAM.flat, cf), nr = 1, rise = 0;
    if (CAM.mix > 0 && focus) {
      cdir.copy(focus).sub(P); const nn = cdir.length(); if (nn < 6) cdir.addScaledVector(CAM.flat, 6 - nn);
      const [bp, h] = headOf(cdir, CAM.flat, cbf), m = CAM.mix * CAM.mix * (3 - 2 * CAM.mix), by = turnTo(CAM.flat, cbf);
      yaw = wrap(yaw + wrap(by - yaw) * m); pitch = lerp(pitch, clamp(bp, -1.1, 1.3), m); nr = lerp(1, h, m); rise = clamp((bp - 0.5) / 0.6, 0, 1) * m;
    }
    const rate = lerp(c.grounded ? 12 : 5, 18, CAM.mix), k = snap ? 1 : 1 - Math.exp(-rate * dt);
    const most = snap ? 9 : (nr < 0.45 ? 1.2 + 14 * nr * nr : 7) * dt, tip = snap ? 9 : 5 * dt;
    rotY(CAM.flat, clamp(yaw * k, -most, most)); CAM.flat.y = 0; CAM.flat.normalize();
    CAM.pitch += clamp((pitch - CAM.pitch) * k, -tip, tip);
    // le stick droit de la manette : regarder autour
    const sw = CAM.swing, kk = 1 - Math.exp(-2.8 * 5 * dt); sw.x += ((M.pad ? M.pad.rx : 0) - sw.x) * kk; sw.y += ((M.pad ? -M.pad.ry : 0) - sw.y) * kk;
    const turned = Math.abs(sw.x) + Math.abs(sw.y) > 0.02, pp = clamp(CAM.pitch + sw.y * 0.7, -1.3, 1.35);
    const fl = _d.copy(CAM.flat); if (turned) rotY(fl, -sw.x * Math.PI);
    const dir = _e.copy(fl).multiplyScalar(Math.cos(pp)).addScaledVector(UP, Math.sin(pp));
    const eng = B.scene.getEngine(), aspect = eng.getRenderWidth() / Math.max(1, eng.getRenderHeight()), tall = aspect < 1;
    const H = 110 / 32 * (tall ? 1.15 : 1), D = 270 / 32 * (tall ? 1.15 : 1) * (1 + 0.55 * 0.22 * clamp(c.v.length() / 72, 0, 1) + 0.3 * rise);
    const want = new T3.Vector3().copy(P).addScaledVector(UP, H).addScaledVector(dir, -D);
    if (want.y < 0.55) { const drop = P.y + H - 0.55, f2 = Math.sqrt(Math.max(D * D - drop * drop, D * D * 0.45)); want.set(P.x - fl.x * f2, 0.55, P.z - fl.z * f2); }
    const A = ENG.AR, edge = Math.min(A.W - Math.abs(want.x), A.L - Math.abs(want.z), (A.K - Math.abs(want.x) - Math.abs(want.z)) * Math.SQRT1_2);
    want.y = clamp(want.y, edge < A.R + 0.5 ? 1.1 : 0.55, A.H - 0.6);
    // le cadrage : la voiture sous le centre, le ballon au-dessus (champ vertical tiré du réglage horizontal de 110°)
    const fv = 2 * Math.atan(Math.tan(110 * Math.PI / 360) / Math.max(16 / 9, aspect * 0.9)) * 180 / Math.PI, base = tall ? Math.min(92, fv * 1.12) : fv;
    const th = f => Math.tan(f * Math.PI / 360);
    const elev = Q => { const vx = Q.x - want.x, vy = Q.y - want.y, vz = Q.z - want.z, x = vx * fl.x + vz * fl.z, l2 = vx * vx + vy * vy + vz * vz; return Math.atan2(vy, Math.max(x, 0.35 * Math.sqrt(Math.max(0, l2 - vy * vy)) + 0.1)); };
    const carE = elev({ x: P.x, y: P.y + 0.25, z: P.z }), ballE = focus ? elev(focus) : 0;
    const LOW = 0.36, FLOOR = 0.58, TOP = 0.62;
    let w2 = (bc && !turned ? lerp(pp, ballE, CAM.mix) : pp) - 4 * Math.PI / 180, f = base;
    if (bc && !turned) while (f < base + 12 && Math.atan(FLOOR * th(f)) + Math.atan(TOP * th(f)) < ballE - carE) f += 1;
    const t = th(f);
    if (!turned) {
      w2 = Math.min(w2, carE + Math.atan(LOW * t)); w2 = Math.max(w2, carE - Math.atan(0.5 * t));
      if (bc) { if (w2 < ballE - Math.atan(TOP * t)) w2 = Math.min(ballE - Math.atan(TOP * t), carE + Math.atan(FLOOR * t)); else if (w2 > ballE + Math.atan(TOP * t)) w2 = Math.max(ballE + Math.atan(TOP * t), carE - Math.atan(0.5 * t)); }
    }
    w2 = clamp(w2, -1.45, 1.45);
    const lx = want.x + fl.x * Math.cos(w2) * 10, ly = want.y + Math.sin(w2) * 10, lz = want.z + fl.z * Math.cos(w2) * 10;
    const sp = c.v.length(), fovDeg = f + clamp((sp - 45) / 25, 0, 1) * 2 + (c.boosting ? 2 : 0);
    CAM.fov = snap ? fovDeg : lerp(CAM.fov, fovDeg, 1 - Math.exp(-6 * dt));
    CAM.snap = false;
    // dans la ville
    const D2 = dbg(), kc = D2 && D2.cam, cam = (kc && kc.cam) || scene.activeCamera;
    if (!cam) return;
    cam.position.set(CX - want.x, Y0 + want.y, CZ + want.z);
    cam.setTarget(new V(CX - lx, Y0 + ly, CZ + lz));
    cam.fov = CAM.fov * Math.PI / 180;
    if (kc) kc.yaw = Math.atan2(-(lx - want.x), lz - want.z);
  }
  function toggleCam() {
    CAM.ball = !CAM.ball; SV.ballcam = CAM.ball ? 1 : 0; save();
    const U = ui(); U.cam.classList.toggle('on', CAM.ball);
    if (M && M.seated) feed(CAM.ball ? '🎥 Caméra ballon' : '🎥 Caméra voiture');
  }
  let camHooked = false;
  function camPatch() {
    const D = dbg(), cam = D && D.cam;
    if (!cam || camHooked || typeof cam.update !== 'function') return;
    const orig = cam.update;
    cam.update = function (dt, target, opts, aimW, head) {
      if (M && M.seated) return;          // pendant le match, la caméra du Dôme
      return orig.call(this, dt, target, opts, aimW, head);
    };
    camHooked = true;
  }

  /* ------------------------------------------------ le match ------------------------------------ */
  const STEP = 1 / 120;
  const SPOTS = [[-64, -80], [64, -80], [-8, -120], [8, -120], [0, -144]];
  function busyOther() {
    const g = player(), D = dbg(), E = eco(), MI = window.__fwMis;
    if (!g || !g.alive) return 'Pas maintenant';
    if (D && D.car) return 'Gare ta voiture et viens à pied';
    if (E && E.busRiding) return 'Descends d’abord du bus';
    if (MI && MI.active) return 'Termine d’abord ta mission (' + MI.active.title + ')';
    const P = game() && game().police, w = (P && P.wanted) || (window.__kitNPC && __kitNPC.Dm && __kitNPC.Dm.wanted) || 0;
    if (w > 0) return 'La sécurité du Dôme ne laisse pas entrer les personnes recherchées par la police';
    return null;
  }
  function openMenu() {
    const E = eco();
    if (!E || !E.panel) { start(2); return; }
    const why = busyOther(); if (why) { toast('🪲 ' + why); return; }
    const lv = LEVELS.find(l => l[0] === SV.lvl) || LEVELS[1], fee = lv[2], prize = fee * 3, ride = RIDES[SV.ride % RIDES.length];
    const bil = SV.played ? 'Ton bilan : ' + plural(SV.played, 'match') + ', ' + plural(SV.won, 'victoire') + ', ' + plural(SV.goals, 'but') + '.' : 'Premier match ? Le boost se ramasse sur les fleurs à nectar (les disques ambrés).';
    const items = [1, 2, 3].map(n => ({ name: n + ' contre ' + n, desc: n === 1 ? 'toi contre un bot' : 'toi et ' + plural(n - 1, 'bot') + ', contre ' + n + ' bots', price: fee, act: () => { start(n); return 'close'; } }));
    items.push(
      { name: 'Bots : ' + lv[1] + ' ▸', desc: 'facile, normal, expert, champion (la mise et le gain suivent)', priceText: '', act: () => { const i = LEVELS.indexOf(lv); SV.lvl = LEVELS[(i + 1) % LEVELS.length][0]; save(); openMenu(); return true; } },
      { name: 'Ta voiture : ' + ride.name + ' ▸', desc: ride.desc, priceText: '', act: () => { SV.ride = (SV.ride + 1) % RIDES.length; save(); openMenu(); return true; } },
      { name: 'Durée : ' + SV.min + ' min ▸', desc: 'à 0:00, le match finit quand le ballon touche le sol ; égalité : prolongation', priceText: '', act: () => { SV.min = TIMES[(TIMES.indexOf(SV.min) + 1) % TIMES.length] || 5; save(); openMenu(); return true; } },
      { name: 'Ballon : ' + BALLS[SV.ball % BALLS.length] + ' ▸', desc: 'la ruche de Scarabolide, ou un ballon classique', priceText: '', act: () => { SV.ball = (SV.ball + 1) % BALLS.length; save(); openMenu(); return true; } },
      { name: 'Entraînement libre', desc: 'toi et le ballon, sans bots ni chrono', priceText: 'gratuit', act: () => { start(0); return 'close'; } },
    );
    E.panel.open({ title: '🪲 Dôme Scarabolide', sub: 'Billetterie · la vraie physique de Scarabolide', color: '#ae0618',
      note: 'Mise ' + money(fee) + ' · victoire ' + money(prize) + ' · ' + SV.min + ' min. ' + bil, items });
  }
  async function start(n, opt) {
    opt = opt || {};
    if (busy) return false;
    const why = busyOther(); if (why && !opt.force) { toast('🪲 ' + why); return false; }
    const E = eco(), lv = LEVELS.find(l => l[0] === (opt.level || SV.lvl)) || LEVELS[1], fee = n ? lv[2] : 0;
    if (fee && E && E.pay && !E.pay(fee, 'la place au Dôme Scarabolide')) return false;
    busy = 'load';
    toast(n ? '🎟️ Place payée (' + money(fee) + ') · on prépare le terrain…' : '🪲 Entraînement libre · on prépare le terrain…');
    let S;
    try {
      S = await engine();
      if (!ARENA || !ARENA.ok) ARENA = buildArena();
      const keys = new Set([RIDES[SV.ride % RIDES.length].key]);
      const rides = [];
      for (let t = 0; t < 2; t++) for (let k = 0; k < (n || (t ? 0 : 1)); k++) { const r = t === 0 && k === 0 ? RIDES[SV.ride % RIDES.length] : pick(RIDES); rides.push([t, r]); keys.add(r.key); }
      await Promise.all([...keys].map(model));
      // les voitures de la physique, puis ce qu'on en voit
      const names = NAMES.slice().sort(() => Math.random() - 0.5);
      const cars = [];
      for (const [t, r] of rides) {
        const c = new S.Car(t, r.ch); c.name = cars.length ? names.pop() : 'Toi'; c.human = !cars.length; c.ride = r;
        c.st = Object.assign(c.st || {}, { but: 0, passe: 0, demo: 0, touche: 0 });
        cars.push(c);
      }
      for (const c of cars) c.vis = await carVis(c, c.ride);
      const ball = new S.Ball();
      const bm = B.yi.CreateSphere('sc_ball', { diameter: ball.r * 2, segments: 28 }, scene); bm.material = ballMat(SV.ball % BALLS.length); bm.isPickable = false;
      bm.rotationQuaternion = new QB(0, 0, 0, 1);
      const sh = B.yi.CreateDisc('sc_ballShadow', { radius: ball.r * 0.95, tessellation: 28 }, scene); sh.rotation.x = Math.PI / 2; sh.isPickable = false;
      sh.material = std('shadow', { d: [0, 0, 0], alpha: 0.32, s: [0, 0, 0] });
      M = { n, free: !n, level: lv[0], fee, prize: fee * 3, cars, me: cars[0], ball, bm, sh, score: [0, 0], clock: (opt.min || SV.min) * 60, over: null, kick: true, phase: 'count', cd: 3.2, t: 0, acc: 0, predT: 0,
        touches: [], stepN: 0, bpp: new T3.Vector3(), bpq: new T3.Quaternion(), vq: new T3.Quaternion(), vp: new T3.Vector3(), seated: false, lastGoal: 0, goalT: 0, helpT: 12, lastTouchMe: -9, stats: { touches: 0 } };
    } catch (e) {
      console.warn('fusion scarab: départ', e);
      busy = null; M = null;
      if (fee && E && E.earn) E.earn(fee);
      toast('🪲 Le Dôme n’a pas pu ouvrir (' + (engErr || (e && e.message) || e) + ') · ta place est remboursée');
      return false;
    }
    // on s'assoit dans sa voiture du Dôme (déjà sur sa place d'engagement)
    kickoff(); render(1, 0);
    const g = player();
    try {
      camPatch();
      g.enterCar(M.me.vis.root, new V(0, 0, 0), 'SeatedIdle');
      if (g.model && g.model.body) g.model.body.setEnabled(false);
      M.seated = true;
    } catch (e) { console.warn('fusion scarab: s’asseoir', e); }
    M.fov0 = (() => { const D = dbg(); return D && D.cam && D.cam.cam ? D.cam.cam.fov : null; })();
    CAM.ball = SV.ballcam == null ? true : !!SV.ballcam; CAM.snap = true;
    busy = 'match';
    try { if (E && E.jobsStop) E.jobsStop(); } catch (e) {}
    hudOn(true); ui().cam.classList.toggle('on', CAM.ball);
    const U = ui();
    U.help.classList.remove('off');
    U.help.innerHTML = '<b>Scarabolide, en vrai</b> · Z/W ou ↑ : gaz · S ou ↓ : frein et marche arrière · Q/A, D : tourner<br>Espace : sauter (deux fois : pirouette) · Maj : boost · C : glisser (en l’air : tonneau) · A et E (Q et E en QWERTY) : tonneau<br>B : caméra ballon · Échap : pause · ' + (M.free ? 'entraînement libre' : 'match de ' + Math.round(M.clock / 60) + ' min, bots ' + lv[1].toLowerCase());
    drawScreen(true);
    return true;
  }
  function kickoff() {
    const S = ENG, b = M.ball;
    b.p.set(0, b.hh, 0); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.q.identity();
    const order = SPOTS.map((_, i) => i).sort(() => Math.random() - 0.5);
    for (const c of M.cars) {
      const k = M.cars.filter(q => q.team === c.team).indexOf(c), [x, z] = M.free ? [0, -120] : SPOTS[order[k]], f = c.team ? -1 : 1;
      c.reset(x * f, z * f, Math.abs(x) > 24 ? Math.atan2(-Math.sign(x * f), -Math.sign(z * f)) : c.team ? Math.PI : 0);
      c.boost = 33; c.ai = null; c.dead = 0; c.vis.root.setEnabled(true);
    }
    for (const p of S.PADS) p.t = 0;
    M.kick = true; M.phase = 'count'; M.cd = M.free ? 1.2 : 3.2; M.cdShown = 0;
    S.predict(b);
    M.bm.setEnabled(true);
    CAM.snap = true;
  }
  function respawn(c) {
    const s = c.team ? 1 : -1;
    c.reset(pick([-84, -72, 72, 84]), s * 144, s > 0 ? Math.PI : 0); c.boost = 33; c.vis.root.setEnabled(true);
    if (c === M.me) CAM.snap = true;
  }
  function demolish(v, by) {
    v.dead = ENG.TUNE.resp || 3; v.vis.root.setEnabled(false);
    if (by.team !== v.team) by.st.demo++;
    boom(v.p, [1, 0.5, 0.1], 7, 0.5);
    const k = near(v.p.x, v.p.y, v.p.z);
    puff(0.7, 1800, 0.32 * k, 80); tone(110, 0.5, 'sine', 0.32 * k, 30);
    feed('💥 ' + by.name + ' pulvérise ' + v.name);
  }
  function touch(c, s) {
    M.kick = false;
    c.st.touche++;
    M.touches.push({ c, t: M.t }); if (M.touches.length > 12) M.touches.shift();
    const k = near(M.ball.p.x, M.ball.p.y, M.ball.p.z), v = clamp(s / 70, 0.04, 0.45) * k;
    puff(0.13, 650, v); tone(130, 0.11, 'sine', v * 0.8, 70);
  }
  function goal(z) {
    const team = z > 0 ? 0 : 1;
    M.score[team]++; M.lastGoal = team;
    const mine = M.touches.filter(t => t.c.team === team), last = mine[mine.length - 1], prev = last && [...mine].reverse().find(t => t.c !== last.c && last.t - t.t < 6);
    if (last) { last.c.st.but++; if (prev) prev.c.st.passe++; }
    const kmh = Math.round(M.ball.v.length() * 3.6);
    // le souffle du but repousse les voitures (comme dans Scarabolide)
    for (const c of M.cars) { const d = _a.copy(c.p).sub(M.ball.p), n = d.length(); if (n < 70 && c.dead <= 0) { c.v.addScaledVector(d.setY(d.y + 10).normalize(), (70 - n) * 0.75); c.jt = 0; c.grounded = false; } }
    boom(M.ball.p, TEAM[team].c, 46, 0.9); boom(M.ball.p, [1, 1, 1], 14, 0.35);
    M.bm.setEnabled(false); M.sh.setEnabled(false);
    M.phase = 'goal'; M.goalT = 3.2;
    const who = last ? (last.c === M.me ? 'Toi' : last.c.name) : '';
    const own = last && last.c.team !== team;
    big('BUT !<small>' + esc((who ? (own ? who + ' (contre son camp)' : who) : TEAM[team].name) + ' · ' + kmh + ' km/h' + (prev && !own ? ' · passe de ' + (prev.c === M.me ? 'toi' : prev.c.name) : '')) + '</small>', 3);
    UIcolor(team);
    tone(233, 1.1, 'sawtooth', 0.08); tone(294, 1.1, 'sawtooth', 0.06); tone(349, 1.1, 'sawtooth', 0.05);
    puff(1.6, 1100, 0.2, 700, 0.05); puff(1.2, 2300, 0.09, 1500, 0.2);
    M.cheer = 4;
    if (last && last.c === M.me && !own) SV.goals++;
    drawScreen(true);
  }
  function UIcolor(team) { const U = ui(); U.big.style.color = team == null ? '' : TEAM[team].css; }
  function overtime() {
    M.over = 'extra'; M.clock = 0; kickoff();
    big('PROLONGATION<small>le prochain but gagne</small>', 2.6); UIcolor(null);
    tone(520, 0.3, 'square', 0.1); tone(390, 0.4, 'square', 0.1, null, 0.3);
  }
  function endMatch() {
    M.phase = 'end'; M.endT = 2.6;
    const won = M.score[0] > M.score[1];
    if (!M.free) { SV.played++; if (won) SV.won++; if (won && M.prize) SV.earned += M.prize; save(); }
    big((won ? 'VICTOIRE' : 'DÉFAITE') + '<small>' + TEAM[0].name + ' ' + M.score[0] + ' – ' + M.score[1] + ' ' + TEAM[1].name + '</small>', 3);
    UIcolor(won ? 0 : 1);
    for (const [a, d] of [[0, 0.25], [0.3, 0.25], [0.6, 0.8]]) tone(2100, d, 'sine', 0.12, null, a);
    if (won) { M.cheer = 5; puff(2.2, 1000, 0.22, 650, 0.6); }
    const E = eco();
    if (won && M.prize && E) { if (E.earn) E.earn(M.prize, 'Victoire au Dôme Scarabolide'); }
  }
  function endPanel() {
    const E = eco(), won = M.score[0] > M.score[1];
    const rows = M.cars.slice().sort((a, b) => a.team - b.team || b.st.but - a.st.but).map(c => (c.team ? '🟡 ' : '🔴 ') + c.name + ' : ' + plural(c.st.but, 'but') + (c.st.passe ? ', ' + plural(c.st.passe, 'passe') : '') + (c.st.demo ? ', ' + plural(c.st.demo, 'démolition') : '')).join(' · ');
    M.endPanel = true;
    if (!E || !E.panel) { setTimeout(() => quit('fin'), 3000); return; }
    E.panel.open({ title: (won ? '🏆 Victoire ' : '😤 Défaite ') + M.score[0] + ' – ' + M.score[1], sub: 'Dôme Scarabolide · bots ' + M.level, color: won ? '#e0193f' : '#37474f',
      note: (won && M.prize ? 'Gain : +' + money(M.prize) + '. ' : M.fee ? 'La mise (' + money(M.fee) + ') est perdue. ' : '') + rows,
      items: [
        { name: 'Rejouer', desc: 'le même match (' + M.n + ' contre ' + M.n + ', ' + money(M.fee) + ')', priceText: '', act: () => { const n = M.n; quit('fin'); setTimeout(() => start(n), 400); return 'close'; } },
        { name: 'Sortir du Dôme', desc: 'retour sur le parvis', priceText: '', act: () => { quit('fin'); return 'close'; } },
      ] });
  }
  function pause() {
    const E = eco(); if (!E || !E.panel || !M) return;
    E.panel.open({ title: '⏸ Pause', sub: 'Dôme Scarabolide · ' + TEAM[0].name + ' ' + M.score[0] + ' – ' + M.score[1] + ' ' + TEAM[1].name, color: '#ae0618', items: [
      { name: 'Reprendre', priceText: '', act: () => 'close' },
      { name: 'Caméra ballon : ' + (CAM.ball ? 'oui' : 'non'), desc: 'la caméra suit le ballon (B ou 🎥)', priceText: '', act: () => { toggleCam(); pause(); return true; } },
      { name: M.free ? 'Quitter l’entraînement' : 'Abandonner le match', desc: M.fee ? 'la mise (' + money(M.fee) + ') est perdue' : 'retour sur le parvis', priceText: '', act: () => { quit('abandon'); return 'close'; } },
    ] });
  }
  // fin : on se relève sur le parvis, la caméra revient à la ville
  function quit(why) {
    if (!M) { busy = null; return; }
    const m = M; M = null; busy = null;
    const g = player();
    try { if (g && g.model && g.model.body) g.model.body.setEnabled(true); } catch (e) {}
    try { if (g && g.driving) g.exitCar(new V(OUT.x, 0.05, OUT.z), Math.PI); } catch (e) { console.warn('fusion scarab: sortir', e); }
    try { const D = dbg(); if (D && D.cam && D.cam.cam && m.fov0) D.cam.cam.fov = m.fov0; } catch (e) {}
    for (const c of m.cars) disposeVis(c.vis);
    try { m.bm.dispose(); m.sh.dispose(); } catch (e) {}
    KEYS.clear();
    hudOn(false);
    if (ARENA && ARENA.fan) { ARENA.fan.thinInstanceSetBuffer('matrix', ARENA.mtx, 16, false); }
    drawScreen(true);
    if (why === 'abandon' && m.fee) toast('🏳️ Match abandonné · la mise est perdue');
    else if (why === 'travel') toast('🪲 Tu quittes le Dôme');
  }

  /* ------------------------------------------------ la boucle -------------------------------- */
  function tick(dt) {
    const S = ENG, live = M.phase === 'play', b = M.ball;
    for (const c of M.cars) { c.pp.copy(c.p); c.pq.copy(c.q); }
    M.bpp.copy(b.p); M.bpq.copy(b.q);
    M.t += dt;
    M.predT -= dt; if (M.predT <= 0) { if (live) S.predict(b); M.predT = 0.08; }
    for (const c of M.cars) {
      if (c.dead > 0) { c.dead -= dt; if (c.dead <= 0) respawn(c); continue; }
      if (!live) c.in = S.noInput();
      else if (c === M.me) humanIn(c, M.pad);
      else S.botThink(c, M.cars, b, M.level, dt, M.kick);
    }
    for (const c of M.cars) {
      if (c.dead > 0) continue;
      const wasBoost = c.boosting;
      c.step(dt, false);
      if (c === M.me) {
        for (const e of c.ev) {
          if (e === 'jump') tone(180, 0.14, 'triangle', 0.16, 420);
          else if (e === 'dodge') puff(0.28, 2400, 0.12, 300);
          else if (e === 'land') tone(110, 0.08, 'sine', 0.16, 60);
          else if (e === 'bump' || e === 'bumped') puff(0.2, 900, 0.16);
          else if (e === 'reset') feed('🌀 Pirouette rechargée');
        }
        if (c.boosting && !wasBoost) puff(0.32, 1500, 0.07, 3000);
      }
      c.ev.length = 0;
      if (live) for (const p of S.PADS) if (p.t <= 0 && c.boost < 100 && c.p.y < 3 && (p.x - c.p.x) ** 2 + (p.z - c.p.z) ** 2 < (p.big ? 42 : 20)) {
        p.t = p.big ? 10 : 4; c.boost = Math.min(100, c.boost + (p.big ? 100 : 12));
        if (c === M.me) tone(p.big ? 520 : 760, 0.16, 'sine', 0.14, p.big ? 1300 : 1100);
      }
    }
    for (const p of S.PADS) if (p.t > 0) p.t -= dt;
    for (let a = 0; a < M.cars.length; a++) for (let k = a + 1; k < M.cars.length; k++) {
      const v = S.hitCars(M.cars[a], M.cars[k]);
      if (v && live && v.dead <= 0) demolish(v, v === M.cars[a] ? M.cars[k] : M.cars[a]);
    }
    if (!live) return;
    b.step(dt);
    if (b.impact > 8) { const k = near(b.p.x, b.p.y, b.p.z); puff(0.1, 480, clamp(b.impact / 90, 0.02, 0.22) * k); }
    const odd = (++M.stepN) & 1;
    for (let j = 0; j < M.cars.length; j++) { const c = M.cars[odd ? M.cars.length - 1 - j : j]; const s = S.hitBall(c, b); if (s > 0) touch(c, s); }
    if (S.scoredSide(b)) return goal(b.p.z);
    if (M.free) return;
    if (M.over) { if (!M.kick) M.clock += dt; return; }
    if (!M.kick) { const o = Math.ceil(M.clock); M.clock = Math.max(0, M.clock - dt); if (M.clock < 10 && Math.ceil(M.clock) !== o) tone(660, 0.08, 'square', 0.08); }
    if (M.clock <= 0 && b.floor) { if (M.score[0] === M.score[1]) overtime(); else endMatch(); }
  }
  // ce qu'on voit, entre deux pas de la physique
  function pose(o, pp, pq, a, node, vp, vq) {
    const far = pp.distanceToSquared(o.p) > 6;
    vp.copy(far ? o.p : pp); if (!far) vp.lerp(o.p, a);
    vq.copy(far ? o.q : pq); if (!far) vq.slerp(o.q, a);
    node.position.set(CX - vp.x, Y0 + vp.y, CZ + vp.z);
    node.rotationQuaternion.set(vq.x, -vq.y, -vq.z, vq.w);
  }
  const _vp = new T3.Vector3(), _vq = new T3.Quaternion();
  function render(a, dt) {
    for (const c of M.cars) {
      if (c.dead > 0) continue;
      const v = c.vis;
      pose(c, c.pp, c.pq, a, v.root, c === M.me ? M.vp : _vp, c === M.me ? M.vq : _vq);
      const fwd = c.v.x * c.f.x + c.v.y * c.f.y + c.v.z * c.f.z;
      for (const w of v.wheels) { w.spin.rotation.x += fwd / Math.max(0.15, v.r) * dt; w.piv.rotation.y = w.front && c.grounded ? -c.in.sx * 0.42 : 0; }
      const on = !!c.boosting; if (v.fl.isEnabled() !== on) v.fl.setEnabled(on);
      if (on) { const k = 0.85 + Math.random() * 0.3; v.fl.scaling.set(k, k * (1 + Math.random() * 0.25), k); }
    }
    const b = M.ball;
    pose(b, M.bpp, M.bpq, a, M.bm, _vp, _vq);
    // l'ombre du ballon, au sol sous lui
    const hy = _vp.y - b.r;
    if (M.bm.isEnabled() && hy > 0.15 && hy < 60) { M.sh.setEnabled(true); M.sh.position.set(CX - _vp.x, Y0 + 0.06, CZ + _vp.z); const k = clamp(1 - hy / 70, 0.3, 1); M.sh.scaling.setAll(k); M.sh.material.alpha = 0.32 * k; }
    else M.sh.setEnabled(false);
  }
  function hudTick(dt) {
    const U = ui(), me = M.me;
    U.s0.textContent = M.score[0]; U.s1.textContent = M.score[1];
    U.clk.textContent = M.free ? 'LIBRE' : M.over ? '+' + mmss(M.clock) : mmss(M.clock);
    const bst = Math.round(me.boost); U.bnum.textContent = bst; U.bfg.style.strokeDashoffset = String(264 * (1 - bst / 100));
    U.kmh.innerHTML = Math.round(me.v.length() * 3.6) + ' <small>km/h</small>';
    if (U.bigT > 0 && (U.bigT -= dt) <= 0) U.big.classList.remove('on');
    if (M.helpT > 0 && (M.helpT -= dt) <= 0) U.help.classList.add('off');
    drawScreen();
  }
  function crowdTick(dt) {
    if (!ARENA || !ARENA.fan || !(M.cheer > 0)) return;
    M.cheer -= dt;
    const S2 = ARENA.seats, m = ARENA.mtx, buf = ARENA.cheerBuf || (ARENA.cheerBuf = new Float32Array(m.length)), t = performance.now() / 1000;
    buf.set(m);
    if (M.cheer > 0) for (let k = 0; k < S2.length; k++) { const j = Math.max(0, Math.sin(t * 11 + S2[k].ph)) * 0.42; buf[k * 16 + 13] += j; }
    ARENA.fan.thinInstanceSetBuffer('matrix', M.cheer > 0 ? buf : m, 16, false);
  }
  function padsTick() {
    if (!ARENA || !ARENA.pads) return;
    const t = performance.now() / 1000;
    for (const P of ARENA.pads) { const on = P.p.t <= 0; if (P.o.isEnabled() !== on) P.o.setEnabled(on); if (on) P.o.position.y = P.y + Math.sin(t * 2.2 + P.p.x) * 0.15; }
  }
  let nightT = 0;
  function nightTick(dt) {
    if (!ARENA || !ARENA.mats || (nightT -= dt) > 0) return;
    nightT = 2;
    const O = window.__fwOmega, k = O && typeof O.nightK === 'number' ? O.nightK : 0, m = ARENA.mats;
    // les projecteurs du Dôme s'allument la nuit
    m.floorM.emissiveColor = new B.Ie(0.16 * k, 0.3 * k, 0.17 * k);
    m.boardM.emissiveColor = new B.Ie(0.3 * k, 0.3 * k, 0.32 * k);
    m.standM.emissiveColor = new B.Ie(0.14 * k, 0.14 * k, 0.16 * k);
    m.crowdM.emissiveColor = new B.Ie(0.22 * k, 0.22 * k, 0.22 * k);
    m.facadeM.emissiveColor = new B.Ie(0.12 * k, 0.12 * k, 0.14 * k);
  }
  function frame() {
    if (!B) return;
    let dt = 0;
    try { dt = Math.min(0.1, scene.getEngine().getDeltaTime() / 1000); } catch (e) { dt = 1 / 60; }
    if (FX.length) fxTick(dt);
    if (!M) return;
    try {
      const E = eco(), PH = window.__fwPhone, paused = !!(E && E.panel && E.panel.isOpen) || !!(PH && PH.isOpen);
      M.pad = readPad();
      if (M.phase === 'end') {
        if (!M.endPanel && (M.endT -= dt) <= 0) endPanel();
        else if (M.endPanel && !paused) { quit('fin'); return; }
      }
      if (!paused && M.phase !== 'end') {
        if (M.phase === 'count') {
          M.cd -= dt;
          const n = Math.ceil(M.cd);
          if (n !== M.cdShown && n > 0 && n <= 3 && !M.free) { M.cdShown = n; big(String(n), 0.9); UIcolor(null); tone(660, 0.12, 'square', 0.1); }
          if (M.cd <= 0) { M.phase = 'play'; if (!M.free) { big('GO !', 0.8); tone(990, 0.35, 'square', 0.12); } }
        }
        if (M.phase === 'goal' && (M.goalT -= dt) <= 0) {
          if (M.free) kickoff();
          else if (M.over || M.clock <= 0) { if (M.score[0] === M.score[1]) overtime(); else endMatch(); }
          else kickoff();
        }
        M.acc += dt;
        let n = 0;
        while (M.acc >= STEP && n++ < 14 && M) { tick(STEP); M.acc -= STEP; }
        if (!M) return;
        if (M.acc > STEP) M.acc = 0;
      }
      render(clamp(M.acc / STEP, 0, 1), dt);
      if (M.seated) camera(dt, M.me, M.vp, M.bm.isEnabled() ? _bp() : null);
      hudTick(dt); padsTick(); crowdTick(dt);
    } catch (e) {
      if ((M && (M.err = (M.err || 0) + 1)) < 4) console.warn('fusion scarab', e);
    }
  }
  const _bpv = new T3.Vector3();
  function _bp() { const b = M.ball; return _bpv.copy(M.bpp).lerp(b.p, clamp(M.acc / STEP, 0, 1)); }

  /* ------------------------------------------------ la carte, les habitants -------------------- */
  function drawMap(c) {
    const poly = d => { const a = AW + d, l = AL + d, k = AK + d * Math.SQRT2; return [[a, k - a], [k - l, l], [-(k - l), l], [-a, k - a], [-a, -(k - a)], [-(k - l), -l], [k - l, -l], [a, -(k - a)]]; };
    const path = pts => { c.beginPath(); pts.forEach(([x, z], i) => { c[i ? 'lineTo' : 'moveTo'](CX - x, CZ + z); }); c.closePath(); };
    c.fillStyle = '#b9b2a3'; c.fillRect(690, 476, 108, 93); c.fillRect(798, 540, 62, 29);
    c.fillStyle = '#8a8f96'; c.fillRect(798, 456, 14, 84); c.fillRect(812, 478, 93, 74);
    c.fillStyle = '#d9dde2'; path(poly(RING)); c.fill();
    c.fillStyle = '#3f8f45'; path(poly(0)); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(CX - AW, CZ); c.lineTo(CX + AW, CZ); c.stroke();
    c.beginPath(); c.arc(CX, CZ, 30, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#ffc21a'; c.fillRect(CX - 28, CZ + AL, 56, 27); c.fillStyle = '#e0193f'; c.fillRect(CX - 28, CZ - AL - 27, 56, 27);
  }
  const KIT = n => 'kj/characters_' + n + '.json', PAL = n => 'fusion/life/' + n + '.json';
  const POPS = [{ id: 'dome-parvis', c: [768, 526], r: 30, act: 260,
    walkers: PHONE ? [KIT('adam'), PAL('pnj_pull'), KIT('pnj_femme')] : [KIT('adam'), KIT('james'), KIT('pnj_femme'), PAL('pnj_pull'), PAL('pnj_blond'), KIT('lucia')],
    standers: [
      { url: KIT('pnj_agent'), x: 785, z: 554.6, h: 1.78, look: [776, 548] },
      { url: PAL('pnj_pilote'), x: 760.5, z: 548, h: 1.8, look: [770, 569] },
      { url: KIT('pnj_femme'), x: 777, z: 541, h: 1.72, look: [770, 569] },
      { url: PAL('pnj_blond'), x: 764, z: 512, h: 1.76, look: [770, 516] },
    ] }];

  /* ------------------------------------------------ le branchement ----------------------------- */
  function init(kit) {
    B = kit; scene = kit.scene; V = kit.S; QB = window.__kitV && __kitV.Ce;
    try { buildPlaza(); } catch (e) { console.warn('fusion scarab: parvis', e); }
    try { buildColliders(); } catch (e) { console.warn('fusion scarab: murs', e); }
    try { MARK = mark(BILLET.x, BILLET.z, BILLET.r); } catch (e) { console.warn('fusion scarab: cercle', e); }
    try { if (B.ar && Array.isArray(B.ar.icons)) B.ar.icons.push({ x: BILLET.x, z: BILLET.z, label: '🪲', color: '#ffc21a', name: 'Dôme Scarabolide' }); } catch (e) {}
    try { const L = window.__fwLife; if (L && L.addPops) L.addPops(POPS); } catch (e) {}
    engine().then(() => { try { if (!ARENA) { ARENA = buildArena(); drawScreen(true); } } catch (e) { console.warn('fusion scarab: stade', e); ARENA = { err: String(e && e.message || e) }; } })
      .catch(e => console.warn('fusion scarab: moteur', e));
    keysOn();
    scene.onBeforeRenderObservable.add(frame);
  }
  function update(pos, hud) {
    if (!B || !pos) return;
    gbHook();
    const d = Math.hypot(pos.x - CX, pos.z - CZ);
    if (ARENA && ARENA.inner) {
      const on = !!M || d < 950; if (ARENA.inner.isEnabled() !== on) ARENA.inner.setEnabled(on);
      // la foule : seulement quand on peut la voir (dedans, devant les portes, ou d'en haut à travers le toit de verre)
      const cam = scene.activeCamera, high = cam && cam.position.y > 70 && d < 700, fans = !!M || d < 250 || high;
      if (ARENA.fan.isEnabled() !== fans) ARENA.fan.setEnabled(fans);
    }
    if (MARK) MARK.show(!M && d < 900);
    if (!M && !busy && hud && !hud.hint && Math.hypot(pos.x - BILLET.x, pos.z - BILLET.z) < 10 && !(dbg() && dbg().car)) hud.hint = '🪲 Dôme Scarabolide : avance dans le cercle jaune pour jouer un match';
    nightTick(0.25);
  }
  function spotAt(x, z) {
    if (M || busy || !B) return null;
    if (Math.hypot(x - BILLET.x, z - BILLET.z) > BILLET.r) return null;
    return SPOT;
  }
  const SPOT = { label: '🪲 Dôme Scarabolide : jouer un match', x: BILLET.x, z: BILLET.z, r: BILLET.r, go: () => openMenu() };

  // dans le bâtiment (façade comprise, à 1 m près) : les passants de la ville n'y vont pas
  function noWalk(x, z) {
    const ax = Math.abs(CX - x), az = Math.abs(z - CZ);
    return ax < AW + RING + 1 && az < AL + RING + 1 && ax + az < AK + RING * Math.SQRT2 + 1.5;
  }

  window.__fwScarab = {
    init, update, spotAt, drawMap, quit, noWalk,
    isSpot: l => l === SPOT.label,
    get busy() { return !!busy; },
    get active() { return M ? { n: M.n, score: M.score.slice(), phase: M.phase } : null; },
    test: {
      state() {
        const r = { eng: !!ENG, engErr, arena: ARENA ? (ARENA.ok ? { n: ARENA.n, perim: Math.round(ARENA.perim), seats: ARENA.seats.length, pads: ARENA.pads.length } : { err: ARENA.err }) : null, busy, models: Object.keys(MODELS) };
        if (M) {
          const me = M.me, b = M.ball;
          r.match = { n: M.n, free: M.free, phase: M.phase, score: M.score.slice(), clock: +M.clock.toFixed(2), over: M.over, kick: M.kick, seated: M.seated, err: M.err || 0,
            me: { p: [me.p.x, me.p.y, me.p.z].map(v => +v.toFixed(2)), v: +me.v.length().toFixed(2), boost: Math.round(me.boost), grounded: !!me.grounded, dead: +(me.dead || 0).toFixed(2), but: me.st.but, touche: me.st.touche },
            ball: { p: [b.p.x, b.p.y, b.p.z].map(v => +v.toFixed(2)), v: +b.v.length().toFixed(2) },
            cars: M.cars.map(c => ({ name: c.name, team: c.team, p: [c.p.x, c.p.y, c.p.z].map(v => +v.toFixed(1)), dead: c.dead > 0, but: c.st.but, touche: c.st.touche, demo: c.st.demo })) };
        }
        return r;
      },
      start: (n, o) => start(n, Object.assign({ force: true }, o || {})),
      quit: () => quit('test'),
      // place le ballon devant un but (team : l'équipe qui marque) pour vérifier les buts
      goal(team) { if (!M) return false; const z = team ? -1 : 1, A = ENG.AR; M.ball.p.set(0, M.ball.hh + 1, z * (A.L - 2)); M.ball.v.set(0, 0, z * 40); M.kick = false; return true; },
      clock(s) { if (!M) return false; M.clock = s; M.kick = false; return true; },
      score(a, b) { if (!M) return false; M.score = [a, b]; return true; },
      play() { if (!M) return false; M.phase = 'play'; M.cd = 0; return true; },
      // ce que la physique pense des maillages : un point du sol, du mur, du plafond (proche de 0 : le dessin colle à la physique)
      fit() {
        if (!ENG || !ARENA || !ARENA.ok) return null;
        const S = ENG, A = S.AR, out = { floor: [], wall: [], ceil: [] };
        for (const th of [0.3, 1.0, 1.6, 2.4, 3.3, 4.4, 5.6]) {
          const [x, z] = ARENA.rayAt(th, 0), [fx, fz] = ARENA.rayAt(th, A.R + 0.5);
          out.floor.push(+S.arenaDist(fx, 0.001, fz).toFixed(3)); out.wall.push(+S.arenaDist(x, 30, z).toFixed(3));
          const [cx, cz] = ARENA.rayAt(th, A.RT + 0.5); out.ceil.push(+S.arenaDist(cx, A.H - 0.001, cz).toFixed(3));
        }
        return out;
      },
      press: (k, v) => { TOUCH[k] = !!v; },
      stick: (x, y) => { TOUCH.x = x; TOUCH.y = y; TOUCH.m = Math.min(1, Math.hypot(x, y)); },
      endPanelOpen: () => !!(M && M.endPanel),
    },
  };
})();
