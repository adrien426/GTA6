/* Base Omega : dans le même monde, au sud de l'île des Jeux (on y va à pied depuis le pont de l'île).
   - Le stand de tir Omega : un abri, six couloirs, des cibles réelles à 10, 15, 25, 50 et 100 m (papier à zones,
     silhouette, plaques d'acier qui tombent, mannequin, gong, silhouette d'acier). Les balles du jeu les touchent :
     trous dans le papier, « ding » sur l'acier, score par couloir sur les écrans des tables, record gardé.
   - La base militaire : QG, caserne, tours de garde, camions, héliport, drapeau, grillage, murs anti-souffle.
   - La zone de guerre : la bataille Omega en vrais personnages 3D (ton escouade contre les soldats ennemis),
     niveau après niveau comme dans Guerre Omega (N-1 alliés contre N ennemis, en commençant à 2 contre 3), niveau gardé.
   - Le temps qui passe : cycle jour/nuit continu (24 h de jeu = 48 minutes), soleil qui se lève à l'est et se couche
     à l'ouest, crépuscule, nuit, météo (soleil, nuages, pluie), horloge à l'écran. Touche N et menu pause : changer l'heure.
   Les deux jeux d'origine (Stand de tir Omega, Guerre Omega) restent entiers : leurs repères sont devant la base. */
(function () {
  'use strict';
  if (window.__fwOmega) return;

  const PHONE = matchMedia('(pointer: coarse)').matches;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} },
  };
  const game = () => window.__game || null;
  const kit = () => window.__kitNPC || null;
  function toast(s) { const g = game(); if (g && g.map && g.map.showToast) g.map.showToast(s); }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
  const DEG = Math.PI / 180;

  let B = null, scene = null, V = null, built = false, linked = false;

  /* ------------------------------------------------ plan de la base ------------------------------ */
  const BASE = [634, 42, 1037, 97];          // toute la base (les passants de l'île restent dehors)
  const RANGE = [636, 43, 772, 96];          // le stand de tir
  const WAR = [830, 43, 1037, 96];           // la zone de guerre
  const FIRE_X = 652.6;                      // la ligne de tir (bord des tables, côté cibles)
  const LANES = [52.5, 59.5, 66.5, 73.5, 80.5, 87.5];
  const LANE_D = [10, 15, 25, 25, 50, 100];
  const RACK = [641.9, 50.5];                // le râtelier d'armes, au fond de l'abri
  const WAR_SPOT = [824, 70];                // le départ de la bataille, devant la porte de la zone de guerre
  const ALLY_Z = [70, 60.2, 79.9, 53.6, 86.4], ENEMY_Z = [69.9, 63.1, 76.6, 56.6, 83.1, 50, 89.5];
  const inR = (r, x, z, m = 0) => x >= r[0] - m && x <= r[2] + m && z >= r[1] - m && z <= r[3] + m;

  /* ------------------------------------------------ matériaux et aides ---------------------------- */
  const mats = {};
  const groups = [];                         // le décor, fusionné par matériau à la fin
  const anims = [];                          // petites animations (plaques, gong, drapeaux…)
  let MT = null;

  function pbr(name, hex, rough, metal) { return B.hi('om_' + name, hex, rough == null ? 0.85 : rough, metal || 0, 1); }
  function glow(name, hex, alpha) {
    if (mats[name]) return mats[name];
    const m = new B.ms('om_' + name, scene);
    m.emissiveColor = B.Ie.FromHexString(hex); m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true;
    if (alpha != null) { m.alpha = alpha; m.backFaceCulling = false; }
    return (mats[name] = m);
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function texMat(name, w, h, draw, opt) {
    if (mats[name]) return mats[name];
    opt = opt || {};
    const t = new B.zo('om_' + name + 'T', { width: w, height: h }, scene, true), c = t.getContext();
    if (opt.alpha) c.clearRect(0, 0, w, h);
    draw(c, w, h); t.update();
    if (opt.alpha) t.hasAlpha = true;
    const m = new B.ms('om_' + name, scene);
    if (opt.emissive) { m.emissiveTexture = t; m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true; }
    else { m.diffuseTexture = t; m.specularColor = new B.Ie(0.04, 0.04, 0.04); }
    if (opt.alpha || opt.both) m.backFaceCulling = false;
    m.omTex = t;
    return (mats[name] = m);
  }
  function noiseMat(name, base, spots, size) {             // terre, gravier : une couleur avec des grains
    return texMat(name, size || 256, size || 256, (c, W, H) => {
      c.fillStyle = base; c.fillRect(0, 0, W, H);
      let s = 1234567;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < W * H / 22; i++) {
        c.fillStyle = spots[Math.floor(rnd() * spots.length)];
        const r = 0.6 + rnd() * 2.2; c.globalAlpha = 0.35 + rnd() * 0.5;
        c.fillRect(rnd() * W, rnd() * H, r, r);
      }
      c.globalAlpha = 1;
    });
  }
  // une boîte solide (collision + ombre), coins x0,y0,z0 → x1,y1,z1
  function solid(name, x0, y0, z0, x1, y1, z1, m, opt) {
    opt = opt || {};
    const col = B.Xt('om_' + name + 'C', x0, y0, z0, x1, y1, z1, m, { physics: true, shadow: false, friction: opt.friction });
    col.isVisible = false;                                     // la collision seule ; le visuel est fusionné avec le décor
    if (!opt.hidden) deco(name, x0, y0, z0, x1, y1, z1, m, Object.assign({}, opt, { noShadow: opt.shadow === false || opt.noShadow }));
    return col;
  }
  function addDeco(mesh, shadow) {
    let g = groups.find(q => q.mat === mesh.material && q.shadow === shadow);
    if (!g) groups.push(g = { mat: mesh.material, shadow, list: [] });
    g.list.push(mesh);
    return mesh;
  }
  // du décor sans collision (fusionné ensuite, pour peu d'appels de dessin)
  function deco(name, x0, y0, z0, x1, y1, z1, m, opt) {
    return addDeco(B.Xt('om_' + name, x0, y0, z0, x1, y1, z1, m, Object.assign({}, opt || {}, { physics: false, shadow: false })), !(opt && opt.noShadow));
  }
  function decoC(name, cx, cy, cz, sx, sy, sz, m, opt) {
    return addDeco(B.Wm('om_' + name, new V(sx, sy, sz), new V(cx, cy, cz), m, Object.assign({}, opt || {}, { physics: false, shadow: false })), !(opt && opt.noShadow));
  }
  function cyl(name, cx, cy, cz, h, d, m, opt) {
    opt = opt || {};
    const c = B.yi.CreateCylinder('om_' + name, { height: h, diameterTop: opt.top == null ? d : opt.top, diameterBottom: d, tessellation: opt.tess || 10 }, scene);
    c.position.set(cx, cy, cz);
    c.rotation.set(opt.rotX || 0, opt.rotY || 0, opt.rotZ || 0);
    c.material = m; c.receiveShadows = true; c.isPickable = false;
    if (opt.parent) { c.parent = opt.parent; if (opt.shadow !== false && B.shadow) B.shadow.addShadowCaster(c, false); return c; }
    if (opt.physics) new B.ha(c, B.Fa.CYLINDER, { mass: 0, friction: 0.8 }, scene);
    c.freezeWorldMatrix();
    if (opt.physics) { if (opt.shadow !== false && B.shadow) B.shadow.addShadowCaster(c, false); return c; }
    return addDeco(c, opt.shadow !== false);
  }
  function part(name, parent, cx, cy, cz, sx, sy, sz, m) {      // une pièce mobile (accrochée à un pivot)
    const b = B.yi.CreateBox('om_' + name, { width: sx, height: sy, depth: sz }, scene);
    b.parent = parent; b.position.set(cx, cy, cz); b.material = m; b.receiveShadows = true; b.isPickable = false;
    if (B.shadow) B.shadow.addShadowCaster(b, false);
    return b;
  }
  function pivot(name, x, y, z) { const p = new B.Li('om_' + name, scene); p.position.set(x, y, z); return p; }
  function decal(name, x, z, r, m, y) {                         // tache au sol (boue, cratère, héliport)
    const d = B.yi.CreateDisc('om_' + name, { radius: r, tessellation: 24 }, scene);
    d.rotation.x = Math.PI / 2; d.position.set(x, y || 0.012, z); d.material = m; d.receiveShadows = true; d.isPickable = false;
    d.freezeWorldMatrix();
    return addDeco(d, false);
  }
  // panneau plat tourné vers : 'w' (se lit depuis l'ouest), 'e', 's' (depuis le sud), 'n'
  const FACE = { s: 0, w: Math.PI / 2, n: Math.PI, e: -Math.PI / 2 };
  function plate(name, w, h, x, y, z, face, m, live) {
    const p = B.yi.CreatePlane('om_' + name, { width: w, height: h }, scene);
    p.position.set(x, y, z); p.rotation.y = FACE[face]; p.material = m; p.isPickable = false; p.receiveShadows = true;
    if (!live) p.freezeWorldMatrix();
    return p;
  }
  function board(name, lines, w, h, bg, fg, opt) {             // un panneau écrit (texture)
    opt = opt || {};
    const W = 1024, H = Math.round(1024 * h / w);
    return texMat(name, W, H, (c) => {
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      if (opt.frame) { c.strokeStyle = opt.frame; c.lineWidth = Math.max(8, H * 0.05); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H - c.lineWidth); }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      const n = lines.length;
      lines.forEach((t, i) => {
        let size = Math.round(H / (n + 0.6) * (i === 0 ? 0.78 : 0.5));
        do { c.font = (i === 0 ? 900 : 700) + ' ' + size + 'px system-ui, sans-serif'; size -= 4; } while (c.measureText(t).width > W * 0.9 && size > 14);
        c.fillText(t, W / 2, H * (i + 0.8) / (n + 0.6));
      });
    }, { emissive: opt.lit ? false : true });
  }
  // prisme (talus de terre, glissière en béton) : profil convexe [u, y] extrudé le long de x (u = z) ou de z (u = x)
  function prism(name, prof, axis, a0, a1, m, opt) {
    opt = opt || {};
    const P = [], N = [], U = [], I = [], tile = opt.tile || 4, n = prof.length;
    const pt = (a, u, y) => (axis === 'x' ? [a, y, u] : [u, y, a]);
    let cu = 0, cy = 0; prof.forEach(p => { cu += p[0]; cy += p[1]; }); cu /= n; cy /= n;
    const C = pt((a0 + a1) / 2, cu, cy);
    function face(vs) {
      const a = vs[0], b = vs[1], c = vs[2];
      let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      let fx = 0, fy = 0, fz = 0; vs.forEach(v => { fx += v[0]; fy += v[1]; fz += v[2]; });
      fx /= vs.length; fy /= vs.length; fz /= vs.length;
      if (nx * (fx - C[0]) + ny * (fy - C[1]) + nz * (fz - C[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const base = P.length / 3;
      for (const v of vs) {
        P.push(v[0], v[1], v[2]); N.push(nx, ny, nz);
        if (Math.abs(nx) > 0.5) U.push(v[2] / tile, v[1] / tile); else if (Math.abs(ny) > 0.5) U.push(v[0] / tile, v[2] / tile); else U.push(v[0] / tile, v[1] / tile);
      }
      for (let k = 1; k < vs.length - 1; k++) I.push(base, base + k, base + k + 1);
    }
    face(prof.map(p => pt(a0, p[0], p[1])));
    face(prof.map(p => pt(a1, p[0], p[1])));
    for (let k = 0; k < n; k++) {
      const p = prof[k], q = prof[(k + 1) % n];
      face([pt(a0, p[0], p[1]), pt(a1, p[0], p[1]), pt(a1, q[0], q[1]), pt(a0, q[0], q[1])]);
    }
    const mesh = new B.Re('om_' + name, scene);
    mesh.setVerticesData('position', P); mesh.setVerticesData('normal', N); mesh.setVerticesData('uv', U); mesh.setIndices(I);
    mesh.material = m; mesh.receiveShadows = true; mesh.isPickable = false;
    if (opt.shadow !== false && B.shadow) B.shadow.addShadowCaster(mesh, false);
    if (opt.physics !== false) new B.ha(mesh, B.Fa.MESH, { mass: 0, friction: 0.9, restitution: 0.05 }, scene);
    mesh.freezeWorldMatrix();
    return mesh;
  }
  function mergeDeco() {
    for (const g of groups) {
      let mesh = g.list[0];
      if (g.list.length > 1) { try { mesh = B.Re.MergeMeshes(g.list, true, true); } catch (e) { mesh = null; } }
      if (!mesh) continue;
      mesh.receiveShadows = true; mesh.isPickable = false;
      if (g.shadow && B.shadow) B.shadow.addShadowCaster(mesh, false);
      mesh.freezeWorldMatrix();
    }
    groups.length = 0;
  }

  function materials() {
    const sandbag = texMat('sandbag', 512, 512, (c, W, H) => {
      c.fillStyle = '#6f6044'; c.fillRect(0, 0, W, H);
      const rows = 4, bh = H / rows, bw = W / 2;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * bw / 2;
        for (let k = -1; k < 3; k++) {
          const x = k * bw + off, y = r * bh, g = c.createLinearGradient(0, y, 0, y + bh);
          g.addColorStop(0, '#d2bf93'); g.addColorStop(0.5, '#bba679'); g.addColorStop(1, '#8a7652');
          c.fillStyle = g; rr(c, x + 5, y + 5, bw - 10, bh - 10, 26); c.fill();
          c.strokeStyle = 'rgba(80,62,38,.35)'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(x + 18, y + bh * 0.52); c.lineTo(x + bw - 18, y + bh * 0.52); c.stroke();
        }
      }
    });
    const fence = texMat('fence', 256, 256, (c, W) => {
      c.strokeStyle = 'rgba(176,182,188,1)'; c.lineWidth = 3;
      for (let k = -W; k <= 2 * W; k += 24) {
        c.beginPath(); c.moveTo(k, 0); c.lineTo(k + W, W); c.stroke();
        c.beginPath(); c.moveTo(k, W); c.lineTo(k + W, 0); c.stroke();
      }
    }, { alpha: true });
    const corr = (name, base, dark) => texMat(name, 256, 256, (c, W, H) => {   // tôle ondulée des conteneurs
      c.fillStyle = base; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 16) { c.fillStyle = dark; c.fillRect(x, 0, 6, H); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x + 8, 0, 3, H); }
      c.fillStyle = 'rgba(60,30,10,.18)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 10, 2 + Math.random() * 18);
    });
    const stripes = texMat('stripes', 256, 64, (c, W, H) => {
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f2f2f2' : '#c62828'; c.fillRect(i * W / 8, 0, W / 8, H); }
    });
    MT = {
      conc: B.Gx('om_conc', 'conc.jpg', { rough: 0.92 }),
      asph: B.Gx('asphalt', 'asphalt.jpg', { rough: 0.85 }),
      earth: pbr('earth', '#6c5a3e', 1),
      earthTop: pbr('earthTop', '#5f6b3a', 1),
      gravel: noiseMat('gravel', '#8b857a', ['#6f6a60', '#a39d90', '#5c574f', '#b7b0a2']),
      dirt: noiseMat('dirt', '#7a6748', ['#5e4f36', '#8d7856', '#4d4130', '#9a8662']),
      crater: pbr('crater', '#3b3225', 1), rim: pbr('rim', '#5d4c34', 1), mud: pbr('mud', '#544430', 1),
      wood: pbr('wood', '#8a6a45', 0.9), woodDark: pbr('woodD', '#5e452b', 0.9), card: pbr('card', '#a98d60', 1),
      steel: pbr('steel', '#62676d', 0.45, 0.85), steelDark: pbr('steelD', '#3a3d41', 0.5, 0.8),
      steelPaint: pbr('steelP', '#d8d3c4', 0.55, 0.25), rust: pbr('rust', '#6d4128', 0.9, 0.3),
      roof: pbr('roof', '#6f747a', 0.6, 0.5), roofDark: pbr('roofD', '#3f4a3a', 0.7, 0.3),
      olive: pbr('olive', '#55603d', 0.8), oliveDark: pbr('oliveD', '#3c452e', 0.85), canvas: pbr('canvas', '#6b6a4a', 1),
      charred: pbr('charred', '#2b2d29', 0.95), black: pbr('black', '#141414', 0.8), tire: pbr('tire', '#1b1b1b', 0.95),
      glass: pbr('glass', '#1d2a33', 0.12, 0.3), white: pbr('white', '#e7e6e0', 0.7), red: pbr('red', '#a92a22', 0.7),
      plastic: pbr('plastic', '#c9a47a', 0.55), hq: pbr('hqWall', '#9a9b90', 0.9), green: pbr('crate', '#4a5a34', 0.9),
      lamp: glow('lamp', '#fff1c4'), winLit: glow('winLit', '#e9c97e'), hole: glow('hole', '#0b0b0b'), line: glow('line', '#efefe8'),
      pad: glow('pad', '#ffd54a', 0.55),
      sand: sandbag, fence, stripes,
      contOlive: corr('contO', '#56613f', '#465033'), contRed: corr('contR', '#8a3b2b', '#6e2e22'),
      contBlue: corr('contB', '#2f5677', '#244561'), contGrey: corr('contG', '#7c8086', '#63676c'),
    };
    MT.earth.backFaceCulling = false; MT.earthTop.backFaceCulling = false; MT.conc.backFaceCulling = false;
  }

  /* ------------------------------------------------ le stand de tir ------------------------------ */
  const R = { shots: 0, hits: 0, pts: 0, last: '', best: Math.max(0, parseInt(store.get('fw-omega-best', '0'), 10) || 0), shotAt: 0, lane: [0, 0, 0, 0, 0, 0], laneHits: [0, 0, 0, 0, 0, 0], rackI: 0, dirty: true };
  const TARGETS = [];          // cibles touchées par les balles du jeu (rayon → distance, impact → points)
  const monitors = [];
  let holes = null, holeI = 0, rangeLight = null;

  function ding(freq, vol) {   // un « ding » d'acier, court (pas de bruit de fond)
    try {
      if (store.get('kit-sound', 'on') === 'off') return;
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const ctx = ding.ctx || (ding.ctx = new A());
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 2.76;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g); o2.connect(g); g.connect(ctx.destination);
      o.start(t); o2.start(t); o.stop(t + 0.72); o2.stop(t + 0.72);
    } catch (e) {}
  }
  function rayBox(o, d, min, max) {           // rayon / boîte alignée : distance ou -1
    let t0 = 0, t1 = 1e9;
    for (const k of ['x', 'y', 'z']) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < min[k] || o[k] > max[k]) return -1; continue; }
      let a = (min[k] - o[k]) / d[k], b = (max[k] - o[k]) / d[k];
      if (a > b) { const s = a; a = b; b = s; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1;
    }
    return t0;
  }
  function raySphere(o, d, c, r) {
    const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, b = ox * d.x + oy * d.y + oz * d.z, q = ox * ox + oy * oy + oz * oz - r * r, h = b * b - q;
    if (h < 0) return -1;
    const t = -b - Math.sqrt(h);
    return t >= 0 ? t : -1;
  }
  // cible plate tournée vers le tireur (vers l'ouest) : plan x = def.x, centre (cy, cz), demi-hauteur hh, demi-largeur hw
  function flatTarget(def) {
    const t = {
      def, fx: def.fx || 'spark',
      ray(o, d, max) {
        if (def.off && def.off()) return -1;
        if (d.x <= 1e-5 || o.x >= def.x) return -1;
        const k = (def.x - o.x) / d.x; if (k < 0 || k > max) return -1;
        const dy = o.y + d.y * k - def.cy, dz = o.z + d.z * k - def.cz;
        if (Math.abs(dy) > def.hh || Math.abs(dz) > def.hw) return -1;
        return def.zone(dy, dz) ? k : -1;
      },
      hit(p, d, dmg, who) { const res = def.zone(p.y - def.cy, p.z - def.cz); if (res) onTargetHit(def, res, p, who); },
    };
    TARGETS.push(t); return t;
  }
  function onTargetHit(def, res, p, who) {
    if (def.react) def.react(res, p);
    if (!(who && who.isPlayer)) return;
    R.hits++; R.pts += res.pts; R.lane[def.lane] += res.pts; R.laneHits[def.lane]++;
    R.last = (res.pts ? '+' + res.pts : '0') + ' · ' + res.part + ' (' + def.name + ', ' + LANE_D[def.lane] + ' m)';
    if (res.bonus) { R.pts += res.bonus; R.lane[def.lane] += res.bonus; toast('🎯 ' + res.bonusText + ' : +' + res.bonus); }
    if (R.pts > R.best) { R.best = R.pts; store.set('fw-omega-best', R.best); }
    R.dirty = true; drawMonitor(def.lane);
  }
  function addHole(x, y, z) {
    if (!holes) return;
    const h = holes[holeI++ % holes.length];
    h.position.set(x, y, z); h.setEnabled(true);
  }
  function drawMonitor(i) {
    const m = monitors[i]; if (!m) return;
    const t = m.omTex, c = t.getContext(), W = 256, H = 168;
    c.fillStyle = '#071a10'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#3ddc84'; c.font = '800 24px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText('COULOIR ' + (i + 1) + ' · ' + LANE_D[i] + ' m', 12, 10);
    c.fillStyle = '#e8fff0'; c.font = '900 46px system-ui, sans-serif'; c.fillText(String(R.lane[i]), 12, 46);
    c.font = '700 20px system-ui, sans-serif'; c.fillStyle = '#a6d8b8';
    c.fillText('points · ' + R.laneHits[i] + ' touche' + (R.laneHits[i] > 1 ? 's' : ''), 12, 104);
    c.fillText(['Papier à zones', 'Silhouette', 'Plaques d’acier', 'Mannequin', 'Gong', 'Acier longue distance'][i], 12, 132);
    t.update();
  }
  function resetRange() {
    R.shots = 0; R.hits = 0; R.pts = 0; R.last = ''; R.lane.fill(0); R.laneHits.fill(0); R.dirty = true;
    if (holes) holes.forEach(h => h.setEnabled(false));
    for (let i = 0; i < 6; i++) drawMonitor(i);
  }

  function buildRange() {
    const X = FIRE_X;
    // sol : gravier entre les talus, dalle de béton sous l'abri
    deco('rangeGravel', 653.2, 0.003, 47.6, 756, 0.011, 91.4, MT.gravel, { noShadow: true, tile: 6 });
    solid('shedSlab', 640, 0, 47, 654.3, 0.06, 93, MT.conc, { tile: 4, shadow: false });
    // talus de terre : deux côtés en pente et la butte de tir au fond (les balles s'y arrêtent)
    prism('bermS', [[43.0, 0], [48.2, 0], [46.6, 2.7], [44.6, 2.7]], 'x', 654.2, 771, MT.earth);
    prism('bermN', [[90.8, 0], [96.0, 0], [94.2, 2.7], [92.4, 2.7]], 'x', 654.2, 771, MT.earth);
    prism('backstop', [[754.5, 0], [771.5, 0], [771.5, 7.6], [763.0, 7.6]], 'z', 43.0, 96.0, MT.earth);
    deco('backstopTop', 763.0, 7.6, 43.0, 771.5, 7.75, 96.0, MT.earthTop);
    // l'abri du pas de tir : poteaux, toit, retombée, demi-mur du fond avec l'entrée, lampes
    for (const z of [47.3, 56.4, 65.5, 74.5, 83.6, 92.7]) {
      solid('postW' + z, 640.05, 0.06, z - 0.12, 640.29, 3.32, z + 0.12, MT.steel);
      solid('postE' + z, 653.95, 0.06, z - 0.12, 654.19, 3.32, z + 0.12, MT.steel);
    }
    solid('shedRoof', 639.6, 3.32, 46.6, 655.3, 3.5, 93.4, MT.roof);
    deco('shedFascia', 655.0, 2.95, 46.6, 655.3, 3.32, 93.4, MT.steelDark);
    solid('shedWallS', 639.7, 0.06, 47, 640.0, 1.15, 62, MT.conc, { tile: 3 });
    solid('shedWallN', 639.7, 0.06, 72, 640.0, 1.15, 93, MT.conc, { tile: 3 });
    for (const x of [643.5, 648.0, 652.0]) deco('shedLight' + x, x - 0.12, 3.24, 47.5, x + 0.12, 3.31, 92.5, MT.lamp, { noShadow: true });
    plate('rangeSign', 4.6, 1.3, 639.6, 2.3, 67, 'w', board('rangeSign', ['STAND DE TIR OMEGA', 'Couloirs 1 à 6 · cibles de 10 à 100 m'], 4.6, 1.3, '#17351f', '#e9f7ec', { frame: '#e0b43a' }));
    plate('rangeRules', 2.2, 1.4, 640.05, 2.25, 82, 'e', board('rangeRules', ['CONSIGNES', 'Arme vers les cibles', 'Doigt hors de la détente', 'Personne devant la ligne'], 2.2, 1.4, '#f1efe6', '#1c1c1c', { frame: '#c62828', lit: true }));
    // ligne de tir peinte, tables, séparations, numéros, écrans
    deco('fireLine', X + 0.04, 0.061, 47.2, X + 0.2, 0.066, 92.8, MT.line, { noShadow: true });
    LANES.forEach((zc, i) => {
      solid('table' + i, 651.4, 0.06, zc - 1.7, 652.6, 0.94, zc + 1.7, MT.wood);
      deco('tableTop' + i, 651.35, 0.94, zc - 1.75, 652.65, 0.99, zc + 1.75, MT.woodDark);
      if (i < LANES.length - 1) solid('baffle' + i, 650.9, 0.06, zc + 3.45, 653.3, 2.1, zc + 3.55, MT.woodDark);
      plate('laneNo' + i, 0.7, 0.5, 655.0, 2.62, zc, 'w', board('lane' + i, [String(i + 1)], 0.7, 0.5, '#1d4a2a', '#ffffff', { frame: '#e0b43a' }));
      deco('monStand' + i, 651.45, 0.99, zc + 1.12, 651.6, 1.1, zc + 1.28, MT.black);
      const mon = texMat('mon' + i, 256, 168, (c, W, H) => { c.fillStyle = '#071a10'; c.fillRect(0, 0, W, H); }, { emissive: true });
      monitors[i] = mon; drawMonitor(i);
      plate('monitor' + i, 0.44, 0.29, 651.5, 1.26, zc + 1.2, 'w', mon);
    });
    // panneaux de distance, des deux côtés
    for (const d of [10, 15, 25, 50, 100]) {
      const bm = board('dist' + d, [d + ' m'], 0.8, 0.42, '#f2f0e8', '#1b1b1b', { lit: true });
      for (const z of [48.75, 90.25]) {
        deco('distPost' + d + z, X + d - 0.04, 0, z - 0.04, X + d + 0.04, 1.05, z + 0.04, MT.woodDark);
        plate('dist' + d + z, 0.8, 0.42, X + d - 0.05, 1.25, z, 'w', bm);
      }
    }
    // drapeau rouge (tir en cours) et projecteur sur le talus nord
    cyl('flagPoleR', 642, 4, 94.6, 8, 0.08, MT.steel);
    const fr = plate('flagRed', 1.2, 0.8, 642.65, 7.45, 94.6, 's', glow('flagRedM', '#c62828'), true);
    fr.material.backFaceCulling = false;
    anims.push(t => { fr.rotation.y = Math.sin(t * 2.1) * 0.22; });
    cyl('floodPole', 704, 6.6, 93.2, 8, 0.2, MT.steel, { top: 0.14 });
    deco('floodHead', 703.2, 10.3, 92.3, 704.8, 10.9, 92.7, MT.lamp, { noShadow: true });

    // râtelier d'armes (les vraies armes du jeu y sont posées dès que le jeu est prêt)
    deco('rackL', 640.0, 0.06, 48.55, 640.55, 1.75, 48.7, MT.woodDark);
    deco('rackR', 640.0, 0.06, 52.3, 640.55, 1.75, 52.45, MT.woodDark);
    deco('rackShelf', 640.0, 0.5, 48.55, 640.6, 0.56, 52.45, MT.wood);
    deco('rackTop', 640.0, 1.6, 48.55, 640.25, 1.66, 52.45, MT.wood);
    plate('rackSign', 1.6, 0.4, 640.05, 2.05, 50.5, 'e', board('rackSign', ['RÂTELIER'], 1.6, 0.4, '#1d4a2a', '#ffffff'));

    // les trous des balles dans le papier
    const hm = B.yi.CreateDisc('om_hole', { radius: 0.0095, tessellation: 8 }, scene);
    hm.material = MT.hole; hm.rotation.y = Math.PI / 2; hm.isPickable = false; hm.setEnabled(false);
    holes = [];
    for (let i = 0; i < 80; i++) { const h = hm.createInstance('om_h' + i); h.isPickable = false; h.setEnabled(false); holes.push(h); }

    // --- couloir 1 : cible papier à zones, 10 m
    const paper = (i, w, h, cy, mat, zone, name) => {
      const zc = LANES[i], x = X + LANE_D[i];
      deco('pBack' + i, x + 0.004, cy - h / 2 - 0.04, zc - w / 2 - 0.04, x + 0.024, cy + h / 2 + 0.04, zc + w / 2 + 0.04, MT.card);
      for (const s of [-1, 1]) deco('pPost' + i + s, x + 0.024, 0, zc + s * (w / 2 + 0.04) - 0.03, x + 0.08, cy + h / 2 + 0.05, zc + s * (w / 2 + 0.04) + 0.03, MT.wood);
      deco('pBar' + i, x + 0.024, cy - h / 2 - 0.08, zc - w / 2 - 0.07, x + 0.08, cy - h / 2 - 0.04, zc + w / 2 + 0.07, MT.wood);
      plate('paper' + i, w, h, x, cy, zc, 'w', mat);
      flatTarget({
        name, lane: i, x: x - 0.002, cy, cz: zc, hw: w / 2 + 0.04, hh: h / 2 + 0.04, fx: 'drip', zone,
        react(res, p) { addHole(x - 0.006, p.y, p.z); },
      });
    };
    const rings = texMat('rings', 512, 512, (c, W, H) => {
      c.fillStyle = '#f3f0e4'; c.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2, R0 = W * 0.47;
      for (let k = 1; k <= 10; k++) {
        const r = (11 - k) / 10 * R0;
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = k >= 7 ? '#161616' : '#f3f0e4'; c.fill();
        c.lineWidth = 2; c.strokeStyle = k >= 7 ? '#f3f0e4' : '#161616'; c.stroke();
      }
      c.font = '700 21px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let k = 1; k <= 8; k++) {
        const r = (10.5 - k) / 10 * R0; c.fillStyle = k >= 7 ? '#f3f0e4' : '#161616';
        c.fillText(String(k), cx + r, cy); c.fillText(String(k), cx - r, cy); c.fillText(String(k), cx, cy - r); c.fillText(String(k), cx, cy + r);
      }
      c.fillStyle = '#c62828'; c.beginPath(); c.arc(cx, cy, R0 * 0.045, 0, Math.PI * 2); c.fill();
    });
    paper(0, 0.6, 0.6, 1.36, rings, (dy, dz) => {
      const r = Math.hypot(dy, dz), R0 = 0.6 * 0.47;
      if (r <= R0) { const k = Math.max(1, 10 - Math.floor(r / (R0 / 10))); return { pts: k, part: 'zone ' + k }; }
      return { pts: 0, part: 'carton' };
    }, 'cible à zones');

    // --- couloir 2 : silhouette papier, 15 m
    const SW = 0.55, SH = 0.85;
    const sil = texMat('sil', 384, 594, (c, W, H) => {
      const kx = W / SW, ky = H / SH, X0 = W / 2, Y0 = H / 2;
      const px = dz => X0 + dz * kx, py = dy => Y0 - dy * ky;
      c.fillStyle = '#d6c296'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#3d3d3d';
      c.beginPath(); c.arc(px(0), py(0.30), 0.095 * kx, 0, Math.PI * 2); c.fill();
      c.beginPath();
      c.moveTo(px(-0.24), py(-0.42)); c.lineTo(px(-0.24), py(0.16)); c.quadraticCurveTo(px(-0.22), py(0.22), px(-0.06), py(0.23));
      c.lineTo(px(0.06), py(0.23)); c.quadraticCurveTo(px(0.22), py(0.22), px(0.24), py(0.16)); c.lineTo(px(0.24), py(-0.42)); c.closePath(); c.fill();
      c.strokeStyle = '#d6c296'; c.lineWidth = 3;
      c.strokeRect(px(-0.16), py(0.20), 0.32 * kx, 0.50 * ky);
      c.strokeRect(px(-0.075), py(0.17), 0.15 * kx, 0.27 * ky);
      c.beginPath(); c.arc(px(0), py(0.30), 0.05 * kx, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#d6c296'; c.font = '800 26px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('A', px(0), py(0.03)); c.fillText('C', px(-0.12), py(-0.22)); c.fillText('D', px(-0.2), py(-0.38));
    });
    paper(1, SW, SH, 1.32, sil, (dy, dz) => {
      if (Math.hypot(dy - 0.30, dz) <= 0.095) return Math.hypot(dy - 0.30, dz) <= 0.05 ? { pts: 10, part: 'tête (A)' } : { pts: 6, part: 'tête' };
      if (Math.abs(dz) <= 0.075 && dy >= -0.10 && dy <= 0.17) return { pts: 8, part: 'centre (A)' };
      if (Math.abs(dz) <= 0.16 && dy >= -0.30 && dy <= 0.20) return { pts: 5, part: 'torse (C)' };
      if (Math.abs(dz) <= 0.24 && dy >= -0.42 && dy <= 0.23) return { pts: 2, part: 'bord (D)' };
      return { pts: 0, part: 'carton' };
    }, 'silhouette');

    // --- couloir 3 : cinq plaques d'acier qui tombent, 25 m
    {
      const zc = LANES[2], x = X + 25;
      deco('popRail', x + 0.02, 0.72, zc - 1.1, x + 0.22, 0.8, zc + 1.1, MT.steelDark);
      for (const s of [-1, 1]) deco('popLeg' + s, x + 0.06, 0, zc + s * 1.0 - 0.05, x + 0.16, 0.72, zc + s * 1.0 + 0.05, MT.steelDark);
      const plates = [];
      for (let k = 0; k < 5; k++) {
        const zk = zc + (k - 2) * 0.44, pv = pivot('pop' + k, x + 0.04, 0.8, zk);
        part('popStem' + k, pv, 0, 0.075, 0, 0.02, 0.15, 0.03, MT.steelPaint);
        cyl('popDisc' + k, 0, 0.26, 0, 0.012, 0.22, MT.steelPaint, { rotZ: Math.PI / 2, tess: 20, parent: pv });
        const pl = { pv, up: true, a: 0, k };
        plates.push(pl);
        flatTarget({
          name: 'plaque ' + (k + 1), lane: 2, x: x + 0.032, cy: 1.06, cz: zk, hw: 0.11, hh: 0.11, off: () => !pl.up,
          zone: (dy, dz) => (pl.up && Math.hypot(dy, dz) <= 0.11 ? { pts: 5, part: 'plaque ' + (k + 1) } : null),
          react(res) {
            if (!pl.up) return;
            pl.up = false; ding(1350 + k * 110, 0.1);
            if (plates.every(q => !q.up)) { res.bonus = 10; res.bonusText = 'Les cinq plaques'; plates.resetT = 2.6; }
          },
        });
      }
      anims.push((t, dt) => {
        for (const pl of plates) {
          const goal = pl.up ? 0 : -1.42;
          pl.a += (goal - pl.a) * Math.min(1, dt * (pl.up ? 6 : 16));
          pl.pv.rotation.z = pl.a;
        }
        if (plates.resetT > 0) { plates.resetT -= dt; if (plates.resetT <= 0) plates.forEach(q => { q.up = true; }); }
      });
    }

    // --- couloir 4 : mannequin, 25 m (tête, torse, bassin, bras, jambes)
    {
      const zc = LANES[3], x = X + 25, pv = pivot('manq', x + 0.12, 0, zc), M = MT.plastic;
      part('mqBase', pv, 0, 0.02, 0, 0.5, 0.04, 0.5, MT.black);
      for (const s of [-1, 1]) {
        part('mqLeg' + s, pv, 0, 0.45, s * 0.1, 0.14, 0.82, 0.14, M);
        part('mqArm' + s, pv, 0, 1.29, s * 0.275, 0.11, 0.6, 0.11, M);
      }
      part('mqPelvis', pv, 0, 0.95, 0, 0.22, 0.2, 0.36, M);
      part('mqTorso', pv, 0, 1.33, 0, 0.24, 0.56, 0.42, M);
      cyl('mqNeck', 0, 1.65, 0, 0.09, 0.09, M, { parent: pv });
      const head = B.yi.CreateSphere('om_mqHead', { diameter: 0.22, segments: 12 }, scene);
      head.parent = pv; head.position.set(0, 1.79, 0); head.material = M; head.isPickable = false; head.receiveShadows = true;
      if (B.shadow) B.shadow.addShadowCaster(head, false);
      const bx = x + 0.12;
      const P = [
        { part: 'tête', pts: 10, sphere: { x: bx, y: 1.79, z: zc }, r: 0.11 },
        { part: 'torse', pts: 7, min: { x: bx - 0.12, y: 1.05, z: zc - 0.21 }, max: { x: bx + 0.12, y: 1.61, z: zc + 0.21 } },
        { part: 'bassin', pts: 5, min: { x: bx - 0.11, y: 0.85, z: zc - 0.18 }, max: { x: bx + 0.11, y: 1.05, z: zc + 0.18 } },
        { part: 'bras', pts: 3, min: { x: bx - 0.055, y: 0.99, z: zc - 0.33 }, max: { x: bx + 0.055, y: 1.59, z: zc - 0.22 } },
        { part: 'bras', pts: 3, min: { x: bx - 0.055, y: 0.99, z: zc + 0.22 }, max: { x: bx + 0.055, y: 1.59, z: zc + 0.33 } },
        { part: 'jambe', pts: 3, min: { x: bx - 0.07, y: 0.04, z: zc - 0.17 }, max: { x: bx + 0.07, y: 0.86, z: zc - 0.03 } },
        { part: 'jambe', pts: 3, min: { x: bx - 0.07, y: 0.04, z: zc + 0.03 }, max: { x: bx + 0.07, y: 0.86, z: zc + 0.17 } },
      ];
      const sw = { a: 0, v: 0 };
      let lastPart = null;
      const t = {
        fx: 'spark',
        ray(o, d, max) {
          let best = -1; lastPart = null;
          for (const q of P) {
            const k = q.sphere ? raySphere(o, d, q.sphere, q.r) : rayBox(o, d, q.min, q.max);
            if (k >= 0 && k <= max && (best < 0 || k < best)) { best = k; lastPart = q; }
          }
          return best;
        },
        hit(p, d, dmg, who) {
          let q = lastPart, bd = 1e9;
          if (!q) for (const c of P) { const cc = c.sphere || { x: (c.min.x + c.max.x) / 2, y: (c.min.y + c.max.y) / 2, z: (c.min.z + c.max.z) / 2 }; const dd = Math.hypot(p.y - cc.y, p.z - cc.z); if (dd < bd) { bd = dd; q = c; } }
          sw.v -= 1.1 + dmg * 0.02;
          onTargetHit({ name: 'mannequin', lane: 3 }, { pts: q.pts, part: q.part }, p, who);
        },
      };
      TARGETS.push(t);
      anims.push((tt, dt) => { sw.v += (-sw.a * 60 - sw.v * 5) * dt; sw.a += sw.v * dt; pv.rotation.z = sw.a; });
    }

    // --- couloirs 5 et 6 : gong à 50 m, silhouette d'acier à 100 m (suspendus, ils se balancent)
    const hanging = (i, top, build, zone, name, freq) => {
      const zc = LANES[i], x = X + LANE_D[i];
      for (const s of [-1, 1]) deco('hPost' + i + s, x + 0.05, 0, zc + s * 0.65 - 0.04, x + 0.13, top + 0.08, zc + s * 0.65 + 0.04, MT.steelDark);
      deco('hBar' + i, x + 0.04, top, zc - 0.7, x + 0.14, top + 0.08, zc + 0.7, MT.steelDark);
      const pv = pivot('hang' + i, x + 0.09, top, zc), sw = { a: 0, v: 0 };
      build(pv);
      anims.push((t, dt) => { sw.v += (-sw.a * 14 - sw.v * 0.9) * dt; sw.a += sw.v * dt; pv.rotation.z = sw.a; });
      flatTarget({ name, lane: i, x: x + 0.075, cy: zone.cy, cz: zc, hw: zone.hw, hh: zone.hh, zone: zone.f, react() { sw.v += 1.6; ding(freq, 0.14); } });
    };
    hanging(4, 2.12, pv => {
      for (const s of [-1, 1]) part('gChain' + s, pv, 0, -0.2, s * 0.12, 0.015, 0.4, 0.015, MT.steelDark);
      cyl('gong', 0, -0.72, 0, 0.022, 0.6, MT.steelPaint, { rotZ: Math.PI / 2, tess: 28, parent: pv });
    }, { cy: 1.40, hw: 0.3, hh: 0.3, f: (dy, dz) => (Math.hypot(dy, dz) <= 0.3 ? { pts: 10, part: 'gong' } : null) }, 'gong', 640);
    hanging(5, 2.42, pv => {
      for (const s of [-1, 1]) part('sChain' + s, pv, 0, -0.22, s * 0.1, 0.015, 0.44, 0.015, MT.steelDark);
      part('sNeck', pv, 0, -0.74, 0, 0.015, 0.08, 0.08, MT.steelPaint);
      part('sBody', pv, 0, -1.07, 0, 0.015, 0.62, 0.42, MT.steelPaint);
      cyl('sHead', 0, -0.65, 0, 0.015, 0.22, MT.steelPaint, { rotZ: Math.PI / 2, tess: 20, parent: pv });
    }, {
      cy: 1.5, hw: 0.21, hh: 0.46, f: (dy, dz) => {
        if (Math.hypot(dy - 0.27, dz) <= 0.11) return { pts: 20, part: 'tête' };
        if (Math.abs(dz) <= 0.21 && dy >= -0.46 && dy <= 0.16) return { pts: 15, part: 'silhouette' };
        return null;
      },
    }, 'acier à 100 m', 820);
  }

  // le jeu est prêt : cibles branchées sur les balles, vraies armes au râtelier, projecteur
  function link() {
    const K = kit(), g = game();
    if (linked || !K || !g || !g.player) return;
    linked = true;
    for (const t of TARGETS) K.DG.push(t);
    window.__fwShot = (s, c, who, u, pellet) => {
      if (!who || !who.isPlayer || !inR(RANGE, s.x, s.z, 3)) return;
      const now = performance.now();
      if (now - R.shotAt < 8) return;                    // les plombs d'une même cartouche comptent pour un tir
      R.shotAt = now; R.shots++; R.dirty = true;
    };
    window.__fwAim = (o, d, q) => {                     // la visée se pose sur les cibles du stand (pas de parallaxe)
      if (!inR(RANGE, o.x, o.z, 6)) return q.point;
      let best = q.dist;
      for (const t of TARGETS) { const k = t.ray(o, d, best); if (k >= 0 && k < best) best = k; }
      return best < q.dist ? o.add(d.scale(best)) : q.point;
    };
    // les armes du râtelier
    const W = window.__weapons || [];
    ['glock', 'rifle', 'm16', 'sniper', 'shotgun'].forEach((id, k) => {
      const def = W.find(w => w.id === id); if (!def || !def.model) return;
      K.O0(K.scene, K.shadow, def).then(gun => {
        const h = gun.holder; h.setEnabled(true);
        if (id === 'glock') { h.position.set(640.32, 0.6, 49.0); h.rotation.set(0, Math.PI / 2, Math.PI / 2); }
        else { h.position.set(640.36, 1.02, 49.55 + (k - 1) * 0.72); h.rotation.set(-Math.PI / 2 + 0.16, Math.PI / 2, 0); }
      }).catch(() => {});
    });
    // un projecteur pour tirer la nuit (il n'éclaire que la base)
    try {
      const PL = scene.lights.map(l => l.constructor).find(c => { try { return c.prototype.getClassName.call({}) === 'PointLight'; } catch (e) { return false; } });
      if (PL) {
        rangeLight = new PL('om_flood', new V(704, 10.2, 91.5), scene);
        rangeLight.diffuse = new B.Ie(1, 0.95, 0.85); rangeLight.specular = new B.Ie(0.2, 0.2, 0.2);
        rangeLight.falloffType = 1; rangeLight.range = 110; rangeLight.intensity = 0;
        rangeLight.includedOnlyMeshes = scene.meshes.filter(m => m.name.startsWith('om_'));
        rangeLight.setEnabled(false);
      }
    } catch (e) { rangeLight = null; }
    if (!rain) makeRain();
  }
  function takeWeapon() {
    const g = game(); if (!g || !g.player) return;
    const ids = ['glock', 'rifle', 'm16', 'sniper', 'shotgun'], W = window.__weapons || [];
    const id = ids[R.rackI++ % ids.length], def = W.find(w => w.id === id);
    // l'arme est prêtée par l'armée (fusion/eco.js) : elle est rendue en sortant de la base
    if (window.__fwEco) { try { window.__fwEco.loan(id); } catch (e) {} }
    try { g.player.giveWeapon(id); } catch (e) { return; }
    resetRange();
    toast('🔫 ' + (def ? def.name : id) + (window.__fwEco ? ' prêté par l’armée' : '') + ' : vise les cibles, le score repart de zéro (F encore : arme suivante)');
  }

  /* ------------------------------------------------ la base militaire ---------------------------- */
  function tower(name, x, z) {
    const h = 6.2;
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) solid(name + 'Leg' + dx + dz, x + dx - 0.11, 0, z + dz - 0.11, x + dx + 0.11, h, z + dz + 0.11, MT.woodDark);
    for (const s of [-1, 1]) {
      decoC(name + 'BrX' + s, x + s * 1.3, h / 2, z, 0.08, 0.08, 3.6, MT.wood, { rotX: 1.1 });
      decoC(name + 'BrZ' + s, x, h / 2, z + s * 1.3, 3.6, 0.08, 0.08, MT.wood, { rotZ: 1.1 });
    }
    solid(name + 'Deck', x - 1.6, h, z - 1.6, x + 1.6, h + 0.2, z + 1.6, MT.wood);
    deco(name + 'RS', x - 1.6, h + 0.2, z - 1.6, x + 1.6, h + 1.15, z - 1.52, MT.wood);
    deco(name + 'RN', x - 1.6, h + 0.2, z + 1.52, x + 1.6, h + 1.15, z + 1.6, MT.wood);
    deco(name + 'RW', x - 1.6, h + 0.2, z - 1.6, x - 1.52, h + 1.15, z + 1.6, MT.wood);
    deco(name + 'RE', x + 1.52, h + 0.2, z - 1.6, x + 1.6, h + 1.15, z + 1.6, MT.wood);
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) deco(name + 'RP' + dx + dz, x + dx - 0.05, h + 1.15, z + dz - 0.05, x + dx + 0.05, h + 2.4, z + dz + 0.05, MT.wood);
    deco(name + 'Roof', x - 1.95, h + 2.4, z - 1.95, x + 1.95, h + 2.6, z + 1.95, MT.roofDark);
    deco(name + 'Lamp', x - 0.25, h + 2.1, z - 1.75, x + 0.25, h + 2.35, z - 1.5, MT.lamp, { noShadow: true });
    // échelle
    for (const s of [-1, 1]) deco(name + 'Lad' + s, x + 1.62, 0, z + s * 0.28 - 0.03, x + 1.68, h + 0.2, z + s * 0.28 + 0.03, MT.wood);
    for (let y = 0.3; y < h; y += 0.35) deco(name + 'Rung' + y.toFixed(2), x + 1.62, y, z - 0.28, x + 1.68, y + 0.04, z + 0.28, MT.wood);
  }
  function truck(name, x, z, burned) {
    const m = burned ? MT.charred : MT.olive;
    solid(name + 'Chassis', x - 3.4, 0.5, z - 1.15, x + 3.4, 1.4, z + 1.15, m);
    deco(name + 'Cab', x + 1.6, 1.4, z - 1.1, x + 3.4, 3.0, z + 1.1, m);
    deco(name + 'Glass', x + 3.4, 2.1, z - 0.95, x + 3.44, 2.8, z + 0.95, burned ? MT.black : MT.glass);
    deco(name + 'Bumper', x + 3.4, 0.6, z - 1.2, x + 3.6, 0.9, z + 1.2, MT.steelDark);
    deco(name + 'Bed', x - 3.4, 1.4, z - 1.15, x + 1.5, 1.95, z + 1.15, m);
    if (!burned) deco(name + 'Canvas', x - 3.3, 1.95, z - 1.12, x + 1.4, 3.3, z + 1.12, MT.canvas);
    for (const dx of [-2.4, -1.25, 2.4]) for (const s of [-1, 1]) cyl(name + 'W' + dx + s, x + dx, 0.55, z + s * 1.05, 0.4, 1.1, MT.tire, { rotX: Math.PI / 2, tess: 14 });
  }
  function container(name, x0, z0, along, y0, mat) {     // conteneur de 20 pieds (6,06 x 2,44 x 2,59 m)
    const L = 6.06, Wd = 2.44, H = 2.59, x1 = along === 'x' ? x0 + L : x0 + Wd, z1 = along === 'x' ? z0 + Wd : z0 + L;
    solid(name, x0, y0, z0, x1, y0 + H, z1, mat, { tile: 2.6 });
    deco(name + 'Rim', x0 - 0.02, y0 + H - 0.08, z0 - 0.02, x1 + 0.02, y0 + H, z1 + 0.02, MT.steelDark);
  }
  function sandbags(name, x0, z0, x1, z1, h) { return solid(name, x0, 0, z0, x1, h || 1.1, z1, MT.sand, { tile: 1.2 }); }
  function lampPost(name, x, z, dx, dz) {
    cyl(name + 'Pole', x, 3.6, z, 7.2, 0.16, MT.steel, { top: 0.1, physics: true });
    decoC(name + 'Arm', x + dx * 0.6, 7.05, z + dz * 0.6, Math.abs(dx) * 1.2 + 0.08, 0.08, Math.abs(dz) * 1.2 + 0.08, MT.steel);
    decoC(name + 'Head', x + dx * 1.2, 6.95, z + dz * 1.2, 0.5, 0.14, 0.32, MT.lamp, { noShadow: true });
  }
  function fence(name, axis, c, a0, a1) {                  // grillage 2,4 m, poteaux, barbelés
    const h = 2.4;
    if (axis === 'x') solid(name, a0, 0, c - 0.02, a1, h, c + 0.02, MT.fence, { tile: 1.6, shadow: false });
    else solid(name, c - 0.02, 0, a0, c + 0.02, h, a1, MT.fence, { tile: 1.6, shadow: false });
    const n = Math.max(1, Math.round((a1 - a0) / 3));
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n;
      if (axis === 'x') cyl(name + 'P' + i, a, (h + 0.45) / 2, c, h + 0.45, 0.07, MT.steel, { tess: 6 });
      else cyl(name + 'P' + i, c, (h + 0.45) / 2, a, h + 0.45, 0.07, MT.steel, { tess: 6 });
    }
    for (const y of [h + 0.12, h + 0.27, h + 0.42]) {
      if (axis === 'x') deco(name + 'W' + y, a0, y - 0.008, c - 0.008, a1, y + 0.008, c + 0.008, MT.steelDark, { noShadow: true });
      else deco(name + 'W' + y, c - 0.008, y - 0.008, a0, c + 0.008, y + 0.008, a1, MT.steelDark, { noShadow: true });
    }
  }
  function flag(name, x, z, mat) {
    cyl(name + 'Pole', x, 5, z, 10, 0.14, MT.steel, { top: 0.08 });
    const f = plate(name, 2.4, 1.5, x + 1.25, 9.1, z, 's', mat, true);
    f.material.backFaceCulling = false;
    anims.push(t => { f.rotation.y = Math.sin(t * 1.7 + x) * 0.25; });
  }
  function buildBase() {
    // sol de la base (asphalte) et du QG
    deco('hqGround', 772.5, 0.004, 43.2, 829.6, 0.012, 95.9, MT.asph, { tile: 8, noShadow: true });
    // QG : deux étages, fenêtres (certaines s'allument la nuit), porte, auvent, enseigne, antenne
    solid('hq', 778, 0, 76, 800, 6.6, 92, MT.conc, { tile: 4 });
    deco('hqCap', 777.8, 6.6, 75.8, 800.2, 6.95, 92.2, MT.conc);
    let w = 0;
    for (let x = 779.5; x < 799; x += 3) {
      const door = x > 787 && x < 790.6;
      if (!door) deco('hqWinA' + x, x, 1.25, 75.93, x + 1.8, 2.35, 76.0, (w++ % 3 === 1) ? MT.winLit : MT.glass, { noShadow: true });
      deco('hqWinB' + x, x, 4.15, 75.93, x + 1.8, 5.25, 76.0, (w++ % 2 === 0) ? MT.winLit : MT.glass, { noShadow: true });
    }
    deco('hqDoor', 788.0, 0, 75.92, 790.4, 2.4, 76.0, MT.black, { noShadow: true });
    deco('hqCanopy', 787.3, 2.55, 74.4, 791.1, 2.7, 76.0, MT.steelDark);
    plate('hqSign', 7, 0.95, 789.2, 3.25, 75.9, 's', board('hqSign', ['BASE OMEGA · QG'], 7, 0.95, '#14301c', '#e9f7ec', { frame: '#e0b43a' }));
    cyl('hqAntenna', 797, 8.95, 90, 4, 0.12, MT.steel, { top: 0.04 });
    cyl('hqDish', 782, 7.5, 89.5, 0.14, 1.5, MT.white, { rotX: -0.9, tess: 20 });
    // caserne
    solid('barracks', 805, 0, 80, 828, 3.5, 92, MT.olive);
    deco('barracksRoof', 804.6, 3.5, 79.6, 828.4, 3.78, 92.4, MT.roofDark);
    for (let x = 806.5; x < 827; x += 3) if (x < 814.5 || x > 817.5) deco('bWin' + x, x, 1.3, 79.93, x + 1.4, 2.2, 80.0, (Math.round(x) % 2) ? MT.winLit : MT.glass, { noShadow: true });
    deco('bDoor', 815.2, 0, 79.92, 816.8, 2.2, 80.0, MT.black, { noShadow: true });
    // drapeau Omega, héliport, camions, caisses, glissières en béton, lampadaires, tour de garde
    flag('flagOmega', 806, 68, texMat('flagOmega', 512, 320, (c, W, H) => {
      c.fillStyle = '#1f5a2c'; c.fillRect(0, 0, W, H); c.fillStyle = '#e0b43a'; c.fillRect(0, H * 0.44, W, H * 0.12);
      c.fillStyle = '#f3f3ee'; c.font = '900 190px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Ω', W / 2, H / 2 + 8);
    }, { both: true }));
    decal('heliPad', 814, 54, 5.2, texMat('heli', 512, 512, (c, W) => {
      c.fillStyle = '#3a3d40'; c.fillRect(0, 0, W, W);
      c.strokeStyle = '#f0f0ea'; c.lineWidth = 14; c.beginPath(); c.arc(W / 2, W / 2, W * 0.4, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#f0f0ea'; c.font = '900 260px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', W / 2, W / 2 + 10);
    }), 0.016);
    truck('truckA', 783, 51, false);
    truck('truckB', 783, 58.5, false);
    for (const [x, z, n] of [[798, 47, 3], [801, 47, 2], [844, 47.6, 3], [1003, 92.4, 2]]) for (let k = 0; k < n; k++) solid('crate' + x + z + k, x, k * 0.55, z, x + 1.0, k * 0.55 + 0.55, z + 0.6, MT.green);
    for (const z of [57.5, 60.7, 63.9]) prism('jersey' + z, [[793.7, 0], [794.3, 0], [794.12, 0.3], [794.08, 0.85], [793.92, 0.85], [793.88, 0.3]], 'z', z, z + 3.0, MT.conc, { tile: 3 });
    lampPost('lpA', 775, 66, 1, 0); lampPost('lpB', 802, 72.5, 0, -1); lampPost('lpC', 827.5, 60, -1, 0);
    tower('towerHQ', 776.6, 46.8);
    // portail nord : guérite, barrière levée, portique « BASE OMEGA »
    solid('booth', 794.3, 0, 92.6, 796.7, 2.6, 95.0, MT.olive);
    deco('boothRoof', 794.0, 2.6, 92.3, 797.0, 2.8, 95.3, MT.roofDark);
    deco('boothWin', 796.7, 1.2, 93.0, 796.75, 2.1, 94.6, MT.glass, { noShadow: true });
    decoC('barrier', 798.6, 4.3, 95.5, 0.13, 7.4, 0.13, MT.stripes);
    for (const x of [797.6, 828.4]) solid('gatePost' + x, x - 0.2, 0, 96.0, x + 0.2, 6.4, 96.4, MT.steelDark);
    deco('gateBeam', 797.4, 5.0, 96.05, 828.6, 6.2, 96.35, MT.steelDark);
    plate('gateSignN', 12, 1.0, 813, 5.6, 96.42, 'n', board('gateSign', ['BASE OMEGA'], 12, 1.0, '#14301c', '#e9f7ec', { frame: '#e0b43a' }));
    plate('gateSignS', 12, 1.0, 813, 5.6, 95.98, 's', board('gateSign', ['BASE OMEGA'], 12, 1.0, '#14301c', '#e9f7ec', { frame: '#e0b43a' }));
    // grillage tout autour (entrées : l'abri du stand côté ouest et nord-ouest, le portail nord)
    fence('fenceS', 'x', 42.6, 634, 1037.2);
    fence('fenceE', 'z', 1037.2, 42.6, 96.4);
    fence('fenceN1', 'x', 96.4, 654.2, 797.4);
    fence('fenceN2', 'x', 96.4, 828.6, 1037.2);
    fence('fenceW1', 'z', 634, 42.6, 61);
    fence('fenceW2', 'z', 634, 73, 84);
  }

  /* ------------------------------------------------ la zone de guerre ---------------------------- */
  function buildWar() {
    deco('warDirt', 831.2, 0.003, 43.2, 1036.8, 0.01, 95.9, MT.dirt, { noShadow: true, tile: 7 });
    // murs anti-souffle entre la base et la zone (porte de 12 m au milieu)
    for (const [z0, z1] of [[43.2, 64], [76, 96.0]]) {
      solid('tWall' + z0, 829.95, 0, z0, 831.25, 3.4, z1, MT.conc, { hidden: true });
      for (let z = z0; z < z1 - 0.2; z += 1.6) {
        const zz = Math.min(z + 1.5, z1);
        deco('tBase' + z.toFixed(1), 829.95, 0, z, 831.25, 0.55, zz, MT.conc, { tile: 3 });
        deco('tStem' + z.toFixed(1), 830.4, 0.55, z, 830.8, 3.4, zz, MT.conc, { tile: 3 });
      }
    }
    // sacs de sable : escouade (ouest), milieu, ennemis (est) — par petits tronçons, on passe entre
    for (const [z0, z1] of [[49, 51.8], [55.5, 58.3], [62, 64.8], [75.2, 78], [81.7, 84.5], [88.2, 91]]) sandbags('sbA' + z0, 855.6, z0, 856.4, z1);
    for (const [x, z0, z1] of [[884, 52, 54.6], [889, 85, 87.6], [906, 60, 62.6], [911, 77, 79.6], [946, 60.5, 63.1], [951, 80, 82.6]]) sandbags('sbM' + x, x, z0, x + 0.8, z1, 1.0);
    for (const [z0, z1] of [[52, 54.8], [58.5, 61.3], [65, 67.8], [72, 74.8], [78.5, 81.3], [85, 87.8]]) sandbags('sbE' + z0, 969.6, z0, 970.4, z1);
    // char détruit
    {
      const x = 931, z = 49.2;
      solid('tankHull', x - 3.6, 0.5, z - 1.6, x + 3.6, 1.9, z + 1.6, MT.charred);
      for (const s of [-1, 1]) {
        solid('tankTrack' + s, x - 4.0, 0, z + s * 1.95 - 0.38, x + 4.0, 1.0, z + s * 1.95 + 0.38, MT.tire);
        for (let k = -3; k <= 3; k++) cyl('tankWheel' + s + k, x + k * 1.1, 0.48, z + s * 2.36, 0.12, 0.8, MT.steelDark, { rotX: Math.PI / 2, tess: 12 });
      }
      decoC('tankTurret', x - 0.8, 2.35, z, 3.0, 0.9, 2.4, MT.charred, { rotY: 0.5 });
      const dx = Math.cos(0.5), dz = -Math.sin(0.5);
      cyl('tankGun', x - 0.8 + dx * 3.5, 2.25, z + dz * 3.5, 4.4, 0.18, MT.charred, { rotZ: -Math.PI / 2 + 0.08, rotY: 0.5, tess: 10 });
      decal('tankBurn', x, z, 6, MT.crater, 0.013);
    }
    truck('truckBurned', 905, 91, true);
    container('contS', 893, 43.6, 'x', 0, MT.contOlive);
    container('contN', 962, 93.2, 'x', 0, MT.contRed);
    container('contStack1', 1000, 43.6, 'x', 0, MT.contBlue);
    container('contStack2', 1000.2, 43.7, 'x', 2.59, MT.contGrey);
    container('contE', 1012, 91.9, 'x', 0, MT.contOlive);
    // murs en ruine
    const ruin = (n, x0, z0, x1, z1, hs) => {
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = along ? x1 - x0 : z1 - z0, k = hs.length;
      solid(n + 'Col', x0, 0, z0, x1, Math.min(...hs), z1, MT.conc, { hidden: true });
      hs.forEach((h, i) => {
        const a = (along ? x0 : z0) + L * i / k, b = (along ? x0 : z0) + L * (i + 1) / k;
        if (along) deco(n + i, a, 0, z0, b, h, z1, MT.conc, { tile: 3 }); else deco(n + i, x0, 0, a, x1, h, b, MT.conc, { tile: 3 });
      });
    };
    ruin('ruinA', 877, 92.2, 883, 92.6, [2.4, 1.6, 2.1, 0.9, 1.8]);
    ruin('ruinB', 940, 45.5, 946, 45.9, [1.2, 2.0, 1.5, 2.2]);
    ruin('ruinC', 1020, 58, 1020.4, 64, [2.6, 1.9, 2.3, 1.1]);
    // hérissons antichars (on les contourne)
    for (const [x, z] of [[920, 66], [922, 75], [958, 67.5], [960, 76.5]]) {
      decoC('hh1' + x, x, 0.62, z, 1.9, 0.14, 0.14, MT.rust, { rotZ: 0.62 });
      decoC('hh2' + x, x, 0.62, z, 0.14, 0.14, 1.9, MT.rust, { rotX: 0.62 });
      decoC('hh3' + x, x, 0.62, z, 0.14, 1.9, 0.14, MT.rust, { rotY: 0.785, rotZ: -0.55 });
      cyl('hhCol' + x, x, 0.6, z, 1.2, 1.1, MT.rust, { physics: true, shadow: false }).isVisible = false;
    }
    // barbelés en rouleaux
    const wireM = MT.steelDark, torus = B.yi.CreateTorus('om_wire', { diameter: 0.85, thickness: 0.03, tessellation: 12 }, scene);
    torus.material = wireM; torus.rotation.z = Math.PI / 2; torus.isPickable = false; torus.setEnabled(false);
    for (const [x, z0, z1] of [[862, 46, 54], [862, 86, 94], [963, 46, 54], [963, 86, 94]]) {
      for (let z = z0; z <= z1; z += 0.5) {
        const t = torus.clone('om_wire' + x + z); t.setEnabled(true); t.position.set(x, 0.42, z); t.rotation.set(0, Math.PI / 2, Math.PI / 2 + (z % 1 ? 0.15 : -0.15));
        t.freezeWorldMatrix(); addDeco(t, false);
      }
    }
    torus.dispose();
    // cratères et boue
    for (const [x, z, r] of [[900, 70, 2.6], [925, 62, 2.0], [938, 80, 3.0], [960, 56, 2.2], [877, 72, 1.8], [996, 70, 2.4], [1010, 80, 1.9]]) {
      decal('rim' + x, x, z, r * 1.35, MT.rim, 0.012); decal('crater' + x, x, z, r, MT.crater, 0.015);
    }
    for (const [x, z, r] of [[870, 60, 5], [915, 84, 6], [950, 70, 7], [985, 82, 5], [1000, 58, 4]]) decal('mud' + x, x, z, r, MT.mud, 0.008);
    tower('towerE1', 1032.6, 47.6);
    tower('towerE2', 1032.6, 91.4);
    flag('flagEnemy', 1026, 70, texMat('flagEnemy', 512, 320, (c, W, H) => {
      c.fillStyle = '#5c1111'; c.fillRect(0, 0, W, H); c.fillStyle = '#d9d9d9'; c.fillRect(W * 0.12, 0, W * 0.1, H); c.fillRect(0, H * 0.7, W, H * 0.08);
    }, { both: true }));
    lampPost('lpW1', 836.5, 46.6, 1, 0); lampPost('lpW2', 836.5, 93.4, 1, 0);
    plate('warSign', 3.2, 1.0, 829.9, 3.9, 70, 'w', board('warSign', ['ZONE DE GUERRE', 'Tirs réels · casque obligatoire'], 3.2, 1.0, '#5c1111', '#ffffff', { frame: '#ffffff' }));
    deco('warSignBar', 829.7, 3.35, 64.1, 830.1, 3.45, 75.9, MT.steelDark);
  }

  // repères au sol des deux endroits où F agit (râtelier, départ de la bataille)
  const pads = [];
  function buildPads() {
    for (const [x, z, y] of [[RACK[0], RACK[1], 0.075], [WAR_SPOT[0], WAR_SPOT[1], 0.025]]) {
      const d = B.yi.CreateDisc('om_pad' + x, { radius: 0.95, tessellation: 32 }, scene);
      d.rotation.x = Math.PI / 2; d.position.set(x, y, z); d.material = MT.pad; d.isPickable = false;
      pads.push(d);
    }
    anims.push(t => { MT.pad.alpha = 0.35 + 0.25 * Math.sin(t * 3.2); });
  }

  /* ------------------------------------------------ la bataille Omega ---------------------------- */
  const WARS = {
    state: 'idle', level: Math.max(1, parseInt(store.get('fw-omega-level', '1'), 10) || 1),
    allies: [], enemies: [], pool: { ally: [], enemy: [] }, t: 0, ai: 0, endT: 0, away: 0, result: '', loadTok: 0,
  };
  const MAXA = PHONE ? 3 : 5, MAXE = PHONE ? 4 : 7;
  const SOLDIER = { ally: 'models/characters/police_swat.glb', enemy: 'models/characters/pnj_soldat.glb' };
  async function soldier(side) {
    const K = kit(), g = game();
    const n = await K.wm.create(K.scene, K.shadow, SOLDIER[side], 'cop', side === 'ally' ? 846 : 986, 70);
    n.sport = true; n.omega = side; n.maxHealth = 100; n.health = 100;
    const def = (window.__weapons || []).find(w => w.id === (side === 'ally' ? 'm16' : 'rifle'));
    if (def) {
      try { const gun = await K.O0(K.scene, K.shadow, def); if (n.gun && n.gun.holder) n.gun.holder.dispose(); n.gun = gun; }
      catch (e) { console.warn('omega: fusil', e); }
    }
    g.npcs.push(n); K.CT.push(n);
    n.offDuty();
    return n;
  }
  const up = n => n.alive && n.state !== 'off' && !n.downed;
  async function startBattle() {
    if (WARS.state === 'loading' || WARS.state === 'on') { toast('⚔️ La bataille est déjà en cours'); return; }
    const K = kit(), g = game();
    if (!K || !g || !g.player) { toast('La base se prépare… réessaie dans un instant'); return; }
    cleanupBattle();
    const L = WARS.level, nE = Math.min(MAXE, L + 2), nA = Math.min(MAXA, L + 1), tok = ++WARS.loadTok;
    WARS.state = 'loading';
    toast('⚔️ Bataille Omega, niveau ' + L + ' : les soldats arrivent…');
    try {
      while (WARS.pool.ally.length < nA) WARS.pool.ally.push(await soldier('ally'));
      while (WARS.pool.enemy.length < nE) WARS.pool.enemy.push(await soldier('enemy'));
    } catch (e) {
      console.warn('omega: soldats', e);
      if (tok === WARS.loadTok) { WARS.state = 'idle'; toast('Les soldats ne sont pas arrivés, réessaie'); }
      return;
    }
    if (tok !== WARS.loadTok || WARS.state !== 'loading') return;
    WARS.allies = WARS.pool.ally.slice(0, nA); WARS.enemies = WARS.pool.enemy.slice(0, nE);
    WARS.allies.forEach((n, i) => { n.engage = 20 + Math.random() * 14; n.onDuty(new V(843 + (i % 2) * 2.5, 0, ALLY_Z[i % ALLY_Z.length]), null); });
    WARS.enemies.forEach((n, i) => { n.engage = 18 + Math.random() * 16; n.onDuty(new V(985 + (i % 3) * 2.5, 0, ENEMY_Z[i % ENEMY_Z.length]), null); });
    const P = g.player;
    try { if (window.__fwEco) window.__fwEco.loan('m16'); P.giveWeapon('m16'); P.giveArmour('vest'); P.giveArmour('helmet'); } catch (e) {}
    WARS.state = 'on'; WARS.t = 0; WARS.ai = 0; WARS.away = 0; R.dirty = true;
    toast('⚔️ Niveau ' + L + ' : ' + (nA ? nA + ' allié' + (nA > 1 ? 's' : '') + ' avec toi' : 'toi seul') + ' contre ' + nE + ' ennemi' + (nE > 1 ? 's' : '') + ' · M16, gilet et casque fournis');
  }
  function order(n, foes) {
    let best = null, bd = 1e9;
    for (const f of foes) { const d = Math.hypot(f.feet.x - n.feet.x, f.feet.z - n.feet.z); if (d < bd) { bd = d; best = f; } }
    if (!best) { if (n.state === 'fight' || n.state === 'flee') { n.state = 'wander'; n.stateT = 0; n.enemy = null; } return; }
    if (bd < 80) { if (n.state !== 'fight' || n.enemy !== best) n.fight(best); return; }
    // trop loin pour tirer : on avance au pas de course vers l'ennemi le plus proche
    const dx = best.feet.x - n.feet.x, dz = best.feet.z - n.feet.z, l = Math.hypot(dx, dz) || 1;
    let ux = dx / l, uz = dz / l;
    // bloqué contre des sacs de sable, un char ou un conteneur ? on le contourne par le côté
    const m = n.omWalk || (n.omWalk = { x: n.feet.x, z: n.feet.z, stuck: 0, side: 1, sideT: 0 });
    const moved = Math.hypot(n.feet.x - m.x, n.feet.z - m.z);
    m.x = n.feet.x; m.z = n.feet.z;
    if (m.sideT > 0) m.sideT -= 0.4;
    else if (n.state === 'flee' && moved < 0.35) { if (++m.stuck >= 2) { m.stuck = 0; m.side = Math.random() < 0.5 ? -1 : 1; m.sideT = 1.6; } }
    else m.stuck = 0;
    if (m.sideT > 0) { const sx = -uz * m.side, sz = ux * m.side, k = Math.hypot(sx * 0.9 + ux * 0.15, sz * 0.9 + uz * 0.15) || 1; ux = (sx * 0.9 + ux * 0.15) / k; uz = (sz * 0.9 + uz * 0.15) / k; }
    n.state = 'flee'; n.stateT = 0; n.threat.set(n.feet.x - ux * 10, n.feet.y, n.feet.z - uz * 10);
  }
  function battleTick(dt) {
    const g = game(), P = g && g.player; if (!P) return;
    WARS.t += dt; WARS.ai -= dt;
    const A = WARS.allies.filter(up), E = WARS.enemies.filter(up);
    if (!E.length) return endBattle(true);
    if (!P.alive) return endBattle(false);
    if (WARS.ai <= 0) {
      WARS.ai = 0.4;
      const pIn = inR(WAR, P.feet.x, P.feet.z, 40);
      for (const n of A) order(n, E);
      for (const n of E) order(n, pIn ? A.concat([P]) : A);
    }
    WARS.away = inR(BASE, P.feet.x, P.feet.z, 140) ? 0 : WARS.away + dt;
    if (WARS.away > 15) endBattle(false, true);
  }
  function endBattle(won, away) {
    if (WARS.state !== 'on') return;
    WARS.state = 'end'; WARS.endT = 9; WARS.result = won ? 'won' : away ? 'away' : 'lost'; R.dirty = true;
    if (won) {
      WARS.level++; store.set('fw-omega-level', WARS.level);
      // la solde de l'armée (fusion/eco.js) : 1 500 $ par niveau réussi
      const E = window.__fwEco, pay = E ? 1500 * (WARS.level - 1) : 0;
      if (pay) { try { E.earn(pay); } catch (e) {} }
      toast('🏆 Victoire ! Niveau ' + (WARS.level - 1) + ' réussi' + (pay ? ' · solde : +' + E.money(pay) : '') + ' · le niveau ' + WARS.level + ' t’attend au repère de la base');
    }
    else if (away) toast('🏳️ Bataille abandonnée : tu as quitté la zone de guerre');
    else toast('💀 Défaite au niveau ' + WARS.level + ' · reviens au repère de la base pour retenter');
    for (const n of WARS.allies.concat(WARS.enemies)) if (up(n)) { n.state = 'wander'; n.stateT = 0; n.enemy = null; n.home.copyFrom(n.feet); }
  }
  function cleanupBattle() {
    for (const n of WARS.pool.ally.concat(WARS.pool.enemy)) { try { if (n.state !== 'off') n.offDuty(); } catch (e) {} }
    WARS.allies = []; WARS.enemies = [];
  }

  /* ------------------------------------------------ le temps : jour, nuit, météo ----------------- */
  const DAY_S = 48 * 60;                                   // 24 h de jeu = 48 minutes réelles
  const K_DAY = { sun: [1, 0.96, 0.9], sunI: 3.2, fill: 0.35, fog: [0.72, 0.8, 0.9], fogD: 0.0022, env: 0.8, lum: 1, turb: 6, ray: 1.6, exp: 1.05 };
  const K_GOLD = { sun: [1, 0.72, 0.45], sunI: 2.6, fill: 0.22, fog: [0.83, 0.66, 0.52], fogD: 0.0019, env: 0.55, lum: 0.6, turb: 8, ray: 2.6, exp: 1.15 };
  const K_DUSK = { sun: [0.95, 0.52, 0.4], sunI: 1.2, fill: 0.15, fog: [0.5, 0.4, 0.45], fogD: 0.002, env: 0.38, lum: 0.45, turb: 6, ray: 2.0, exp: 1.2 };
  const K_NIGHT = { sun: [0.55, 0.65, 0.95], sunI: 0.35, fill: 0.08, fog: [0.07, 0.09, 0.14], fogD: 0.0022, env: 0.18, lum: 0.08, turb: 2, ray: 0.3, exp: 1.25 };
  const WEATHER_K = { clear: 0, clouds: 0.5, rain: 1 };
  const WEATHER_NAME = { auto: 'Auto', clear: 'Soleil', clouds: 'Nuages', rain: 'Pluie' };
  let clock = parseFloat(store.get('fw-clock', ''));
  if (!(clock >= 0 && clock < 24)) clock = [11, 19.5, 23][Math.max(0, Math.min(2, parseInt(store.get('kit-tod', '0'), 10) || 0))];
  let timeRun = store.get('fw-time-run', 'on') !== 'off';
  let weatherMode = store.get('fw-weather', 'auto');
  if (!(weatherMode in WEATHER_NAME)) weatherMode = 'auto';
  let weatherAuto = 'clear', weatherNext = 360 + Math.random() * 480, wk = weatherMode === 'auto' ? 0 : WEATHER_K[weatherMode];
  let skyT = 0, skyErr = 0, saveT = 0, nightK = 0, lastSky = null;
  const weatherNow = () => (weatherMode === 'auto' ? weatherAuto : weatherMode);

  function sunAt(h) {                                      // lever 6 h à l'est, midi solaire 13 h au sud, coucher 20 h à l'ouest
    const f = (h - 6) / 14;
    return { elev: 62 * Math.sin(Math.PI * f), az: 100 + 160 * f };
  }
  function mix(a, b, t) {
    const o = {};
    for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t);
    return o;
  }
  function skyAt(h, w) {
    const s = sunAt(h), e = s.elev;
    let p;
    if (e >= 22) p = mix(K_DAY, K_DAY, 0);
    else if (e >= 6) p = mix(K_GOLD, K_DAY, (e - 6) / 16);
    else if (e >= -2) p = mix(K_DUSK, K_GOLD, (e + 2) / 8);
    else if (e >= -12) p = mix(K_NIGHT, K_DUSK, (e + 12) / 10);
    else p = mix(K_NIGHT, K_NIGHT, 0);
    // la lumière : le soleil (jamais plus bas que 5°), puis la lune (haute, à l'ouest-nord-ouest) au cœur de la nuit
    const se = Math.max(5, e) * DEG, sa = s.az * DEG, me = 32 * DEG, ma = 300 * DEG;
    const sd = [Math.cos(se) * Math.sin(sa), Math.sin(se), Math.cos(se) * Math.cos(sa)];
    const md = [Math.cos(me) * Math.sin(ma), Math.sin(me), Math.cos(me) * Math.cos(ma)];
    const m = clamp01((-e - 2) / 8);
    const d = sd.map((v, i) => lerp(v, md[i], m)), dl = Math.hypot(d[0], d[1], d[2]) || 1;
    p.elev = Math.asin(d[1] / dl) / DEG; p.az = Math.atan2(d[0], d[2]) / DEG;
    // le ciel reste bleu tant que le soleil est levé (comme en vrai), puis s'assombrit pendant le crépuscule
    p.skyY = e >= 0 ? Math.sin(e * DEG) : lerp(0, -0.35, clamp01(-e / 12));
    if (e > -6) p.skyY = Math.max(p.skyY, 0.18 * clamp01((e + 6) / 6));   // (la nuit noire, elle, ne change pas)
    p.night = e < -6;
    // le temps qu'il fait
    if (w > 0) {
      p.sunI *= 1 - 0.72 * w; p.fill *= 1 + 0.3 * w;
      const gr = (p.fog[0] + p.fog[1] + p.fog[2]) / 3 * 0.9;
      p.fog = p.fog.map((v, i) => lerp(v, gr * [0.94, 0.98, 1.05][i], 0.8 * w));
      p.fogD *= 1 + 1.3 * w; p.env *= 1 - 0.3 * w; p.lum *= 1 - 0.5 * w; p.turb += 11 * w; p.ray *= 1 - 0.4 * w; p.exp += 0.06 * w;
    }
    return p;
  }
  function period(h) { return h >= 7 && h < 18.5 ? 0 : (h >= 18.5 && h < 21) || (h >= 5.5 && h < 7) ? 1 : 2; }
  function syncPeriod() {
    const T = window.__kitTod;
    if (!T || !T.Ov || !T.Ov._set) return;
    const k = period(clock);
    if (T.Ov.index !== k) T.Ov._set(k);                  // réverbères de Londres, boutons « Heure » ; le ciel suit l'horloge
  }
  function applySky(force) {
    if (!window.__kitSky) return;
    const now = performance.now();
    if (!force && now - skyT < 250) return;
    skyT = now;
    const p = skyAt(clock, wk);
    lastSky = p;
    try { window.__kitSky(p); } catch (e) { if (skyErr++ < 3) console.warn('omega: ciel', e); }
    const e = sunAt(clock).elev;
    nightK = clamp01((2 - e) / 10);
    // les nuages, les étoiles et la lune (fusion/sky.js) suivent l'heure et la météo
    if (window.__fwSky) try { window.__fwSky.sky(p, wk, nightK, e); } catch (err) { if (skyErr++ < 3) console.warn('omega: nuages', err); }
    if (MT) {
      const k = Math.max(nightK, wk * 0.5);
      MT.lamp.emissiveColor.set(lerp(0.42, 1, k), lerp(0.40, 0.94, k), lerp(0.36, 0.77, k));
      MT.winLit.emissiveColor.set(lerp(0.11, 0.91, nightK), lerp(0.16, 0.79, nightK), lerp(0.2, 0.49, nightK));
    }
    if (rangeLight) { const on = nightK > 0.3; if (rangeLight.isEnabled() !== on) rangeLight.setEnabled(on); rangeLight.intensity = 900 * nightK; }
    // la pluie n'est pas éclairée : on l'assombrit la nuit pour qu'elle ne brille pas dans le noir
    if (rain) { const l = lerp(1, 0.32, nightK); rain.color1.set(0.74 * l, 0.79 * l, 0.86 * l, 0.55); rain.color2.set(0.68 * l, 0.74 * l, 0.82 * l, 0.42); }
  }
  function setClock(h, quiet) {
    clock = ((h % 24) + 24) % 24;
    applySky(true); syncPeriod(); saveClock();
    if (!quiet) toast('Heure : ' + fmt(clock) + ' (' + ['jour', 'soir', 'nuit'][period(clock)] + ')');
  }
  function saveClock() { store.set('fw-clock', clock.toFixed(3)); }
  const fmt = h => { const m = Math.floor(h * 60 + 1e-6) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  // le moteur demande : N (heure suivante), boutons Jour / Soir / Nuit du menu pause, et son ciel quand il change d'heure
  window.__fwTodApply = () => { applySky(true); return true; };
  window.__fwTodSet = s => { setClock([12.5, 19.5, 23.5][((s % 3) + 3) % 3], true); return true; };
  window.__fwTodKey = () => {
    const keys = [7.5, 12.5, 19.5, 23.5];
    const next = keys.find(k => k > clock + 0.05) || keys[0];
    setClock(next);
  };

  // la pluie : des gouttes autour de la caméra
  let rain = null, rainFast = 0;
  function makeRain() {
    try {
      const K = kit(); const sys = K && K.Vs && K.Vs.systems && Object.values(K.Vs.systems).find(s => s && s.emitter);
      if (!sys) return;
      const PS = sys.constructor, C4 = scene.clearColor.constructor;
      const ps = new PS('om_rain', PHONE ? 1500 : 4000, scene);
      const t = new B.zo('om_rainT', { width: 16, height: 64 }, scene, false), c = t.getContext();
      c.clearRect(0, 0, 16, 64);
      const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(4, 0, 8, 64); t.update(); t.hasAlpha = true;
      ps.particleTexture = t;
      ps.emitter = new V(0, 0, 0);
      ps.minEmitBox = new V(-24, 9, -24); ps.maxEmitBox = new V(24, 15, 24);
      ps.direction1 = new V(-0.08, -1, -0.03); ps.direction2 = new V(0.02, -1, 0.03);
      ps.minEmitPower = 17; ps.maxEmitPower = 21; ps.minLifeTime = 0.75; ps.maxLifeTime = 1.05;
      ps.minSize = 0.05; ps.maxSize = 0.07; ps.minScaleX = 1; ps.maxScaleX = 1; ps.minScaleY = 9; ps.maxScaleY = 14;
      ps.color1 = new C4(0.74, 0.79, 0.86, 0.55); ps.color2 = new C4(0.68, 0.74, 0.82, 0.42); ps.colorDead = new C4(0.7, 0.75, 0.8, 0);
      ps.billboardMode = PS.BILLBOARDMODE_Y != null ? PS.BILLBOARDMODE_Y : 2; ps.isBillboardBased = true;
      ps.blendMode = PS.BLENDMODE_STANDARD != null ? PS.BLENDMODE_STANDARD : 2;
      ps.emitRate = 0; ps.updateSpeed = 0.016;
      ps.start();
      rain = ps;
    } catch (e) { console.warn('omega: pluie', e); rain = null; }
  }
  function weatherTick(dt) {
    if (weatherMode === 'auto') {
      weatherNext -= dt;
      if (weatherNext <= 0) {
        const r = Math.random(), was = weatherAuto;
        weatherAuto = r < 0.55 ? 'clear' : r < 0.83 ? 'clouds' : 'rain';
        weatherNext = 420 + Math.random() * 540;
        if (weatherAuto !== was) toast('Météo : ' + WEATHER_NAME[weatherAuto].toLowerCase());
      }
    }
    const goal = WEATHER_K[weatherNow()];
    wk += Math.sign(goal - wk) * Math.min(Math.abs(goal - wk), dt * 0.025);
    if (rain) {
      const cam = scene.activeCamera, under = document.getElementById('underwater');
      const k = clamp01((wk - 0.72) / 0.28) * (under && !under.hidden ? 0 : 1);
      rain.emitRate = k * (PHONE ? 1200 : 3400);
      if (cam) rain.emitter.copyFrom(cam.globalPosition || cam.position);
      // le moteur avance d'un pas fixe par image : on règle le pas des gouttes sur le temps réel,
      // sinon la pluie tomberait au ralenti sur un téléphone à 20 images/s
      const eng = scene.getEngine(), rdt = eng && eng.getDeltaTime ? eng.getDeltaTime() / 1000 : 0.016;
      rain.updateSpeed = rainFast || Math.min(0.05, Math.max(0.006, rdt || 0.016));
    }
  }
  function setWeather(m) {
    weatherMode = m; store.set('fw-weather', m);
    if (m === 'auto') { weatherAuto = 'clear'; weatherNext = 300 + Math.random() * 400; }
    refreshRows(); applySky(true);
  }

  /* ------------------------------------------------ l'écran : horloge, panneau, menu pause ------- */
  let clockEl = null, panelEl = null, panelKey = '', panelT = 0, clockKey = '';
  function mkHud() {
    const st = document.createElement('style');
    st.textContent =
      '#om-clock{position:absolute;right:158px;top:14px;padding:6px 11px;border-radius:10px;background:#000a;color:#fff;font:700 15px system-ui,sans-serif;letter-spacing:.3px;text-shadow:0 1px 2px #000;pointer-events:none;white-space:nowrap}' +
      '#om-panel{position:absolute;right:12px;top:60px;max-width:min(320px,62vw);padding:9px 12px;border-radius:12px;background:#000b;color:#fff;font:600 13px/1.4 system-ui,sans-serif;pointer-events:none}' +
      '#om-panel b{color:#8ef0a1}#om-panel .t{font-weight:800;font-size:14px;margin-bottom:2px}#om-panel[hidden]{display:none}' +
      '@media (max-width:640px){#om-clock{right:auto;left:50%;transform:translateX(-50%);top:58px;font-size:13px;padding:5px 9px}#om-panel{top:92px;font-size:12px}}';
    document.head.appendChild(st);
    clockEl = document.createElement('div'); clockEl.id = 'om-clock'; clockEl.setAttribute('aria-label', 'Heure du jeu');
    panelEl = document.createElement('div'); panelEl.id = 'om-panel'; panelEl.hidden = true;
    const hud = document.getElementById('hud');
    (hud || document.body).append(clockEl, panelEl);
  }
  function drawClock() {
    if (!clockEl) return;
    const e = sunAt(clock).elev, w = weatherNow();
    const icon = w === 'rain' && wk > 0.7 ? '🌧️' : w !== 'clear' && wk > 0.3 ? '☁️' : e > 4 ? '☀️' : e > -6 ? '🌇' : '🌙';
    const s = icon + ' ' + fmt(clock);
    if (s !== clockKey) { clockKey = s; clockEl.textContent = s; }
  }
  function panel(pos) {
    let html = '';
    const n = arr => arr.filter(up).length;
    if (WARS.state === 'loading') html = '<div class="t">⚔️ Bataille Omega · niveau ' + WARS.level + '</div>Les soldats arrivent…';
    else if (WARS.state === 'on') {
      const s = Math.floor(WARS.t);
      html = '<div class="t">⚔️ Bataille Omega · niveau ' + WARS.level + '</div>🟢 Alliés <b>' + n(WARS.allies) + '/' + WARS.allies.length + '</b> · 🔴 Ennemis <b>' + n(WARS.enemies) + '/' + WARS.enemies.length + '</b> · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    } else if (WARS.state === 'end') html = '<div class="t">⚔️ Bataille Omega</div>' + (WARS.result === 'won' ? '🏆 Victoire · prochain niveau : <b>' + WARS.level + '</b>' : WARS.result === 'away' ? '🏳️ Abandonnée' : '💀 Défaite au niveau <b>' + WARS.level + '</b>');
    else if (pos && inR(RANGE, pos.x, pos.z, 4)) {
      const acc = R.shots ? Math.min(100, Math.round(R.hits / R.shots * 100)) : 0;
      html = '<div class="t">🎯 Stand de tir Omega</div>Score <b>' + R.pts + '</b> · Record <b>' + R.best + '</b><br>Tirs ' + R.shots + ' · Touchés ' + R.hits + (R.shots ? ' · Précision ' + acc + ' %' : '') + (R.last ? '<br>Dernier : ' + R.last : '<br>Armes au râtelier, au fond de l’abri (F)');
    }
    if (html !== panelKey) { panelKey = html; panelEl.innerHTML = html; panelEl.hidden = !html; }
  }
  // menu pause : le temps qui passe et la météo, sous la ligne « Heure » du jeu
  function hookPause() {
    const tod = document.querySelector('#pause [data-tod]'), row = tod && tod.closest('.row');
    if (!row || document.querySelector('#pause [data-omw]')) return;
    const r1 = document.createElement('div'); r1.className = 'row';
    r1.innerHTML = '<span>Le temps passe</span><div class="seg"><button data-omt="on">Oui</button><button data-omt="off">Non</button></div>';
    const r2 = document.createElement('div'); r2.className = 'row';
    r2.innerHTML = '<span>Météo</span><div class="seg">' + Object.keys(WEATHER_NAME).map(k => '<button data-omw="' + k + '">' + WEATHER_NAME[k] + '</button>').join('') + '</div>';
    row.after(r1); r1.after(r2);
    r1.addEventListener('click', e => { const b = e.target.closest('[data-omt]'); if (!b) return; timeRun = b.dataset.omt === 'on'; store.set('fw-time-run', timeRun ? 'on' : 'off'); refreshRows(); });
    r2.addEventListener('click', e => { const b = e.target.closest('[data-omw]'); if (b) setWeather(b.dataset.omw); });
    refreshRows();
  }
  function refreshRows() {
    document.querySelectorAll('#pause [data-omt]').forEach(b => b.classList.toggle('on', (b.dataset.omt === 'on') === timeRun));
    document.querySelectorAll('#pause [data-omw]').forEach(b => b.classList.toggle('on', b.dataset.omw === weatherMode));
  }

  /* ------------------------------------------------ branchement --------------------------------- */
  const rackSpot = { label: '🔫 Râtelier du stand de tir : prendre une arme', go: takeWeapon };
  const warSpot = {
    get label() { return WARS.state === 'on' || WARS.state === 'loading' ? '⚔️ Bataille Omega en cours' : '⚔️ Bataille Omega : lancer le niveau ' + WARS.level; },
    go: startBattle,
  };
  let animT = 0;
  window.__fwOmega = {
    init(k) {
      B = k; scene = k.scene; V = k.S;
      const step = (name, f) => { try { f(); } catch (e) { console.warn('omega: ' + name, e); } };
      step('matériaux', materials);
      if (!MT) return;
      step('stand', buildRange);
      step('base', buildBase);
      step('guerre', buildWar);
      step('repères', buildPads);
      step('fusion', mergeDeco);
      step('écran', mkHud);
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookPause); else hookPause();
      built = true;
      applySky(true);
    },
    update(pos, hud, dt, trip) {
      if (!built) return;
      dt = dt > 0 && dt < 0.5 ? dt : 1 / 60;
      const pauseEl = document.getElementById('pause'), paused = !!(pauseEl && !pauseEl.hidden);
      if (paused) { hookPause(); return; }
      if (timeRun) { clock += dt * 24 / DAY_S; if (clock >= 24) clock -= 24; }
      if (!linked) link();
      weatherTick(dt);
      applySky(false);
      const now = performance.now();
      if (now - saveT > 10000) { saveT = now; saveClock(); syncPeriod(); }
      else if (Math.floor(now / 1000) % 2 === 0) syncPeriod();
      drawClock();
      if (trip) return;
      animT += dt;
      for (const a of anims) a(animT, dt);
      if (WARS.state === 'on') battleTick(dt);
      else if (WARS.state === 'end') { WARS.endT -= dt; if (WARS.endT <= 0) { cleanupBattle(); WARS.state = 'idle'; } }
      if (now - panelT > 150) { panelT = now; panel(pos); }
      if (hud && !hud.hint && pos) {
        if (inR(RANGE, pos.x, pos.z) && pos.x < 655 && R.shots === 0 && Math.hypot(pos.x - RACK[0], pos.z - RACK[1]) > 2.5) hud.hint = 'Stand de tir : prends une arme au râtelier (repère jaune au fond de l’abri)';
        else if (WARS.state === 'idle' && Math.hypot(pos.x - WAR_SPOT[0], pos.z - WAR_SPOT[1]) < 14 && Math.hypot(pos.x - WAR_SPOT[0], pos.z - WAR_SPOT[1]) > 2.7) hud.hint = 'Zone de guerre : monte sur le repère jaune pour lancer la bataille';
      }
    },
    spotAt(x, z) {
      if (!built) return null;
      if (Math.hypot(x - RACK[0], z - RACK[1]) < 1.6) return rackSpot;
      if (Math.hypot(x - WAR_SPOT[0], z - WAR_SPOT[1]) < 1.8) return warSpot;
      return null;
    },
    isSpot: l => /^(🔫 Râtelier du stand|⚔️ Bataille Omega)/.test(String(l || '')),
    noWalk: (x, z) => inR(BASE, x, z, 3),
    drawMap(c) {
      c.fillStyle = '#5a5340'; c.fillRect(BASE[0], BASE[1], BASE[2] - BASE[0], BASE[3] - BASE[1]);
      c.fillStyle = '#857c68'; c.fillRect(653, 47.6, 103, 43.8);
      c.fillStyle = '#6c5a3e'; c.fillRect(754.5, 43, 17, 53); c.fillRect(654, 43, 117, 5); c.fillRect(654, 91, 117, 5);
      c.fillStyle = '#a7a9ab'; c.fillRect(639.6, 46.6, 15.7, 46.8);
      c.fillStyle = '#45494e'; c.fillRect(772.5, 43.2, 57, 52.7);
      c.fillStyle = '#bfc1bd'; c.fillRect(778, 76, 22, 16); c.fillStyle = '#6d7a52'; c.fillRect(805, 80, 23, 12);
      c.fillStyle = '#76643f'; c.fillRect(831.2, 43.2, 205.6, 52.7);
      c.fillStyle = '#c2c5c9'; c.fillRect(829.95, 43.2, 1.3, 20.8); c.fillRect(829.95, 76, 1.3, 20);
    },
    get period() { return period(clock); },
    get nightK() { return nightK; },            // 0 en plein jour, 1 en pleine nuit (les fenêtres des immeubles s'allument)      // 0 jour, 1 soir ou aube, 2 nuit (la foule de la ville en tient compte)
    get weather() { return weatherNow(); },
    // pour le téléphone (fusion/phone.js) : l'heure exacte, le prochain changement de temps (en secondes), la hauteur du soleil
    get clock() { return clock; },
    get weatherNext() { return weatherMode === 'auto' ? Math.max(0, weatherNext) : null; },
    sunElev: h => sunAt(h).elev,
    get state() {
      return {
        clock: Math.round(clock * 100) / 100, time: fmt(clock), timeRun, weather: weatherNow(), weatherMode, wk: Math.round(wk * 100) / 100,
        period: period(clock), sky: lastSky ? { elev: Math.round(lastSky.elev), az: Math.round(lastSky.az), sunI: Math.round(lastSky.sunI * 100) / 100, skyY: Math.round(lastSky.skyY * 100) / 100 } : null,
        range: { shots: R.shots, hits: R.hits, pts: R.pts, best: R.best, last: R.last, lanes: R.lane.slice() },
        war: { state: WARS.state, level: WARS.level, allies: WARS.allies.filter(up).length + '/' + WARS.allies.length, enemies: WARS.enemies.filter(up).length + '/' + WARS.enemies.length, t: Math.round(WARS.t), result: WARS.result, pool: WARS.pool.ally.length + '+' + WARS.pool.enemy.length },
        linked, targets: TARGETS.length, rain: !!rain, rainRate: rain ? Math.round(rain.emitRate) : 0, light: !!rangeLight,
      };
    },
    // l'hôtel : on dort jusqu'à l'heure donnée (sans annonce) ; renvoie l'heure affichée
    sleepTo(h) { setClock(h, true); return fmt(clock); },
    // pour les essais automatiques
    test: {
      fire(lane, dy, dz) {
        const g = game(), i = lane, zc = LANES[i], x = FIRE_X + LANE_D[i];
        const cy = [1.36, 1.32, 1.06, 1.33, 1.40, 1.35][i];
        const o = new V(FIRE_X - 1.4, 1.55, zc + (dz || 0)), tgt = new V(x + 0.3, cy + (dy || 0), zc + (dz || 0));
        if (i === 2) tgt.z = zc + (dz || 0);
        g.fireBullet(o, tgt, 0, 300, 25, g.player);
        return { pts: R.pts, hits: R.hits, last: R.last };
      },
      startBattle, endBattle, setClock: h => setClock(h, true), setWeather, resetRange,
      forceWk(v) { wk = v; applySky(true); weatherTick(0); },
      rainFast(v) { rainFast = +v || 0; },
      setLevel(n) { WARS.level = Math.max(1, n | 0); store.set('fw-omega-level', WARS.level); },
      aim(lane) { const zc = LANES[lane], o = new V(FIRE_X - 1.2, 1.6, zc), d = new V(LANE_D[lane] + 1.2, [1.36, 1.32, 1.06, 1.33, 1.40, 1.35][lane] - 1.6, 0).normalize(); const p = window.__fwAim ? window.__fwAim(o, d, { point: o.add(d.scale(200)), dist: 200 }) : null; return p ? [p.x, p.y, p.z].map(v => Math.round(v * 100) / 100) : null; },
      killEnemies() {
        const g = game(); let k = 0;
        for (const n of WARS.enemies) if (up(n)) { const f = n.feet, o = new V(f.x - 2.2, f.y + 1.4, f.z); g.fireBullet(o, new V(f.x, f.y + 1.25, f.z), 0, 10, 500, g.player); k++; }
        return k;
      },
      get targets() { return TARGETS; },
    },
  };
})();
