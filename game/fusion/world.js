/* Monde Fusion : un seul monde ouvert.
   La ville du Square Mile Kit est au centre. Autour d'elle, dans la même carte et la même partie :
   Palmera à l'est (un pont passe par Palm Key), Néo Cité au sud (au bout de l'avenue), Port Ardent à l'ouest
   (un pont), l'île des Jeux au nord-est (grand stade FC 2027 / Foot Arena, stade Roblox FC27, Foot 4D, l'octogone
   de Fusion Fighters, le pavillon de l'Atlas, le parcours d'Hyperslice) et Londres au nord.
   Les mondes 3D des autres jeux sont chargés par morceaux selon la distance, avec leurs collisions.
   Chaque jeu d'origine se joue sur place : son repère lumineux, puis F / « Aller ».
   La ville appelle __fw.build() une fois construite, __fw.update() à chaque image et __fw.at() pour les repères.
   Couleurs : les vraies couleurs par défaut, comme dans la vie réelle (ciel bleu) ; « Tout en vert » (filtre sur toute la
   page) dans le menu pause. */
(function () {
  'use strict';
  if (window.__fw) return;

  const ROOT = new URL('../', document.currentScript.src).href;
  const GAMES = window.FUSION_WORLDS || [];
  const PLACES = window.FUSION_PLACES || [];
  const byId = id => GAMES.find(g => g.id === id) || null;

  /* ---------------------------------------------------------------- couleurs : vie réelle ou tout en vert --- */
  const COLORS_KEY = 'fusion-colors';           // 'real' (défaut) ou 'green'
  const css = document.createElement('style');
  css.textContent =
    'html.fw-green{filter:grayscale(1) sepia(1) hue-rotate(68deg) saturate(2.6) brightness(.97)}' +
    '#pause .fw-row{display:flex;align-items:center;justify-content:space-between;gap:10px}';
  (document.head || document.documentElement).appendChild(css);
  function greenOn() { try { return localStorage.getItem(COLORS_KEY) === 'green'; } catch (e) { return false; } }
  function setGreen(on) {
    document.documentElement.classList.toggle('fw-green', on);
    try { localStorage.setItem(COLORS_KEY, on ? 'green' : 'real'); } catch (e) {}
    document.querySelectorAll('[data-fwc]').forEach(b => b.classList.toggle('on', (b.dataset.fwc === 'green') === on));
  }
  setGreen(greenOn());

  /* ---------------------------------------------------------------- la carte ----------------- */
  const VH = 0.75;                                  // pixels par mètre de l'image de la carte (patch de la ville)
  const LEVEL = -0.4;                               // niveau de la mer de la ville
  const CITY = [-300, -300, 110, 300];              // x0, z0, x1, z1 : la ville, ses propres règles d'eau
  const LONDON = [-562, 294, 442, 1413];            // Londres (Square Mile)
  const SEA0 = [100, -450, 1000, 450];              // la mer d'origine de la ville
  const BOUNDS = [-1780, -1100, 2330, 1440];        // tout le monde
  const ISLAND = [470, 40, 1040, 410];              // île des Jeux
  const DOME = [580, 470, 960, 1030];               // île du Dôme (le Dôme Scarabolide, fusion/scarab.js), au nord de l'île des Jeux
  const SAND = 14;                                  // plage autour de l'île
  const ROBLOX = [920, 320];                        // centre du stade Roblox FC27
  const ATLAS = [775, 121];                         // centre du pavillon de l'Atlas
  const STATIC_PEOPLE = /^(ch\d+_|bodymat|hairmat)/i;   // matériaux des personnages (Mixamo, Palmera) : sans squelette, ils sont figés en T
  const BRIDGES = [                                 // ponts : axe x ou z, de a à b, au niveau c, largeur w
    { name: 'Pont de Palm Key', axis: 'x', a: 100, b: 440, c: -143.5, w: 14, openN: 107 },   // openN : pas de parapet nord avant x = 107 (entrée de l'Atelier CHROME, sur la terre ferme)
    { name: 'Pont de Port Ardent', axis: 'x', a: -662, b: -298, c: 0, w: 14 },
    { name: "Pont de l'île des Jeux", axis: 'z', a: -42, b: 46, c: 600, w: 12 },
    { name: 'Pont du Dôme', axis: 'z', a: 404, b: 476, c: 805, w: 14 },   // de l'île des Jeux à l'île du Dôme
  ];
  // les mondes 3D exportés : position dans la carte (le chargeur glTF retourne l'axe x : x monde = at.x - x)
  const PACKS = [
    { id: 'palmera-reel', name: 'Palmera', emoji: '🌴', at: [1517, 0, 0], ext: [-750, 1118, -440, 440], mask: true },
    { id: 'neo-cite', name: 'Néo Cité', emoji: '🌃', at: [0, 0, -671], ext: [-370, 370, -370, 370], mask: true },
    { id: 'port-ardent', name: 'Port Ardent', emoji: '⚓', at: [-1080, 0, -61], ext: [-661, 626, -446, 731], mask: true },
    { id: 'fc2027', name: 'Grand stade', at: [640, 0.03, 300], ext: [-137, 137, -95, 95], loose: [[640, 300]] },   // loose : le ballon d'origine, posé au point central
    { id: 'foot4d', name: 'Stade Foot 4D', at: [600, 0.03, 130], ext: [-45, 45, -34, 37] },
    { id: 'fusion-fighters', name: 'Octogone', at: [700, 0.03, 125], ext: [-7, 7, -7, 7] },
    { id: 'hyperslice', name: 'Parcours Hyperslice', at: [930, 0.03, 160], ext: [-50, 50, -50, 50] },
  ];
  const rectOf = (p, x0, x1, z0, z1) => [p.at[0] - x1, p.at[2] + z0, p.at[0] - x0, p.at[2] + z1];
  PACKS.forEach(p => { p.rect = rectOf(p, p.ext[0], p.ext[1], p.ext[2], p.ext[3]); });
  const inR = (r, x, z, m = 0) => x >= r[0] - m && x <= r[2] + m && z >= r[1] - m && z <= r[3] + m;
  const distR = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));

  // chargement des morceaux selon la distance (m) ; plus court sur téléphone (moins de mémoire)
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const LOAD = PHONE ? 320 : 430, VIS = PHONE ? 480 : 680, UNLOAD = PHONE ? 560 : 800;

  let B = null, scene = null, V = null;            // la ville (moteur), donnée par build()
  const markers = [];
  const masks = {};                                 // terre des mondes (pour l'eau)
  const mapImgs = {};
  let mapObj = null, mapDrawn = false;

  /* ---------------------------------------------------------------- l'eau -------------------- */
  function isLand(x, z) {
    if (inR(ISLAND, x, z, SAND) || inR(DOME, x, z, SAND)) return true;
    for (const id in masks) {
      const m = masks[id];
      if (!inR(m.rect, x, z)) continue;
      const u = Math.floor((x - m.rect[0]) / m.res), v = Math.floor((m.rect[3] - z) / m.res);
      if (u >= 0 && v >= 0 && u < m.w && v < m.h && m.data[v * m.w + u]) return true;
    }
    return false;
  }
  function landOf(id, x, z) {
    const m = masks[id];
    if (!m || !inR(m.rect, x, z)) return false;
    const u = Math.floor((x - m.rect[0]) / m.res), v = Math.floor((m.rect[3] - z) / m.res);
    return u >= 0 && v >= 0 && u < m.w && v < m.h && !!m.data[v * m.w + u];
  }
  function placeAt(x, z) {
    if (inR(ISLAND, x, z, SAND)) return '🎮 Île des Jeux';
    if (inR(DOME, x, z, SAND)) return '🪲 Île du Dôme';
    if (inR(CITY, x, z)) return '🏙️ La ville';
    if (inR(LONDON, x, z)) return '🏛️ Square Mile';
    for (const p of PACKS) if (p.mask && landOf(p.id, x, z)) return p.emoji + ' ' + p.name;
    return '';
  }
  function water(x, z) {
    if (inR(CITY, x, z) || inR(LONDON, x, z)) return undefined;   // règles de la ville (piscine, Tamise, côte)
    if (!inR(BOUNDS, x, z)) return undefined;
    return isLand(x, z) ? -Infinity : LEVEL;
  }

  function loadMask(p) {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(c.width * c.height);
      for (let i = 0; i < out.length; i++) out[i] = d[i * 4] > 127 ? 1 : 0;
      masks[p.id] = { rect: p.rect, w: c.width, h: c.height, res: (p.rect[2] - p.rect[0]) / c.width, data: out };
    };
    img.src = ROOT + 'fusion/w/' + p.id + '/mask.png';
  }

  /* ---------------------------------------------------------------- matériaux, aides ---------- */
  const mats = {};
  function color(name, hex, rough, alpha) { return B.hi('fw_' + name, hex, rough == null ? 0.8 : rough, 0, alpha == null ? 1 : alpha); }
  function glow(name, hex, alpha) {
    if (mats[name]) return mats[name];
    const m = new B.ms('fw_' + name, scene), c = B.Ie.FromHexString(hex);
    m.emissiveColor = c; m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true;
    if (alpha != null) { m.alpha = alpha; m.backFaceCulling = false; }
    return (mats[name] = m);
  }
  function box(name, x0, y0, z0, x1, y1, z1, mat, opt) { return B.Xt(name, x0, y0, z0, x1, y1, z1, mat, opt || {}); }
  function textTex(name, w, h, draw) {
    const t = new B.zo(name, { width: w, height: h }, scene, true), c = t.getContext();
    draw(c, w, h); t.update(); return t;
  }
  function fitText(c, text, maxW, size, weight) {
    let f = size;
    do { c.font = (weight || 800) + ' ' + f + 'px system-ui, sans-serif'; f -= 4; } while (c.measureText(text).width > maxW && f > 18);
  }
  function sign(name, text, w, h, x, y, z, bg, fg, billboard) {
    const p = B.yi.CreatePlane(name, { width: w, height: h, sideOrientation: 2 }, scene);
    p.position.set(x, y, z);
    if (billboard) p.billboardMode = 2;
    const m = new B.ms(name + 'Mat', scene);
    m.emissiveTexture = textTex(name + 'Tex', 1024, Math.round(1024 * h / w), (c, W, H) => {
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, H * 0.82, W, H * 0.18);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitText(c, text, W * 0.92, Math.round(H * 0.56)); c.fillText(text, W / 2, H * 0.45);
    });
    m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true; m.backFaceCulling = false;
    p.material = m; p.isPickable = false;
    return p;
  }
  function groundY(x, z, from) {
    const top = from == null ? 600 : from;      // jamais depuis la hauteur où le joueur attend pendant un voyage (900 m)
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    if (pe && pe.raycast) {
      const r = pe.raycast(new V(x, top, z), new V(x, -45, z));
      return r && r.hasHit ? r.hitPointWorld.y : null;
    }
    const r = scene.pickWithRay(new B.Hi(new V(x, top, z), new V(0, -1, 0), top + 80), m =>
      m.isEnabled() && !!m.physicsBody && !/^fw(Pad|Beam|Sign|Title|Fan|Net)/.test(m.name));
    return r && r.hit && r.pickedPoint ? r.pickedPoint.y : null;
  }

  /* ---------------------------------------------------------------- mer tout autour ----------- */
  function buildOcean() {
    const sea = scene.getMeshByName('sea'), under = scene.getMeshByName('waterUnder');
    const W = BOUNDS[0], S = BOUNDS[1], E = BOUNDS[2], N = BOUNDS[3];
    const bands = [
      [W, S, E, SEA0[1]], [W, SEA0[1], CITY[0], LONDON[1]], [CITY[0], SEA0[1], SEA0[0], CITY[1]],
      [SEA0[2], SEA0[1], E, SEA0[3]], [W, LONDON[1], LONDON[0], N], [LONDON[2], SEA0[3], E, N], [LONDON[0], LONDON[3], LONDON[2], N],
    ];
    bands.forEach((b, i) => {
      const w = b[2] - b[0], h = b[3] - b[1];
      if (w <= 0 || h <= 0) return;
      const sx = Math.max(1, Math.min(60, Math.round(w / 225))), sz = Math.max(1, Math.min(60, Math.round(h / 225)));
      if (sea) {
        const g = B.yi.CreateGround('fwSea' + i, { width: w, height: h, subdivisionsX: sx, subdivisionsY: sz }, scene);
        g.position.set((b[0] + b[2]) / 2, LEVEL, (b[1] + b[3]) / 2);
        const uv = g.getVerticesData('uv');
        if (uv) { for (let k = 0; k < uv.length; k += 2) { uv[k] *= w / 900; uv[k + 1] *= h / 900; } g.setVerticesData('uv', uv); }
        g.material = sea.material; g.isPickable = false; g.receiveShadows = sea.receiveShadows;
        g.freezeWorldMatrix();
      }
      if (under) {
        const u = B.yi.CreateGround('fwUnder' + i, { width: w, height: h }, scene);
        u.position.set((b[0] + b[2]) / 2, LEVEL - 0.02, (b[1] + b[3]) / 2);
        u.rotation.x = Math.PI; u.material = under.material; u.isPickable = false;
        u.freezeWorldMatrix();
      }
    });
    // un fond de mer, très bas, pour que rien ne tombe sans fin
    const bed = box('fwSeabed', W, -42, S, E, -40, N, color('seabed', '#2b3a33', 1), { shadow: false });
    bed.isVisible = false;
  }

  /* ---------------------------------------------------------------- ponts -------------------- */
  function buildBridges() {
    const deck = B.Gx('asphalt', 'asphalt.jpg', { rough: 0.85 }), wall = color('concrete', '#8f9499', 0.9);
    for (const br of BRIDGES) {
      const h = br.w / 2, a = Math.min(br.a, br.b), b = Math.max(br.a, br.b);
      if (br.axis === 'x') {
        box('fwBridge', a, -0.8, br.c - h, b, 0.04, br.c + h, deck, { tile: 8, shadow: false, friction: 0.9 });
        box('fwParapet', a, 0.04, br.c - h - 0.5, b, 1.05, br.c - h, wall, { shadow: false });
        box('fwParapet', Math.max(a, br.openN || a), 0.04, br.c + h, b, 1.05, br.c + h + 0.5, wall, { shadow: false });
        for (let x = a + 30; x < b - 10; x += 40) box('fwPillar', x - 1.2, -14, br.c - h + 1, x + 1.2, -0.8, br.c + h - 1, wall, { physics: false, shadow: false });
        B.ar.roads.push([a, br.c - h, b, br.c + h]);
        B.ar.lanes.push([a, br.c, b, br.c]);
      } else {
        box('fwBridge', br.c - h, -0.8, a, br.c + h, 0.04, b, deck, { tile: 8, shadow: false, friction: 0.9 });
        box('fwParapet', br.c - h - 0.5, 0.04, a, br.c - h, 1.05, b, wall, { shadow: false });
        box('fwParapet', br.c + h, 0.04, a, br.c + h + 0.5, 1.05, b, wall, { shadow: false });
        for (let z = a + 25; z < b - 10; z += 40) box('fwPillar', br.c - h + 1, -14, z - 1.2, br.c + h - 1, -0.8, z + 1.2, wall, { physics: false, shadow: false });
        B.ar.roads.push([br.c - h, a, br.c + h, b]);
        B.ar.lanes.push([br.c, a, br.c, b]);
      }
    }
    // l'avenue de la ville continue jusqu'à Néo Cité
    box('fwRoad', -7.5, 0, -378, 7.5, 0.02, -299, deck, { tile: 8, physics: false, shadow: false });
    // la ville s'arrête à z = -300 et Néo Cité commence à z = -301 : un quai bouche la fente sur toute la côte
    box('fwSeam', CITY[0], -0.8, -301.6, CITY[2], -0.02, -299.4, wall, { shadow: false, friction: 0.9 });
    B.ar.roads.push([-7.5, -378, 7.5, -299]);
    B.ar.lanes.push([0, -378, 0, -300]);
    // nouvelle rue : de l'avenue au pont de Palm Key (le pont n'était relié à rien), avec ses trottoirs
    const pave = B.Gx('pave', 'pave.jpg', { rough: 0.9 });
    box('fwRoad', 6, 0, -150.5, 100, 0.02, -136.5, deck, { tile: 8, physics: false, shadow: false });
    B.ar.roads.push([6, -150.5, 100, -136.5]);
    B.ar.lanes.push([0, -143.5, 100, -143.5]);
    // le trottoir nord va jusqu'au bout de l'Atelier CHROME (x = 107), là où reprend le parapet du pont
    for (const [z0, z1, x1] of [[-153.5, -150.5, 99], [-136.5, -133.5, 107]]) {
      box('fwSidewalk', 9, 0, z0, x1, 0.15, z1, pave, { tile: 2, shadow: false });
      B.ar.walks.push([9, z0, x1, z1]);
    }
    // la place du nord-ouest et sa petite rue : des voies pour la circulation (routes déjà dans la ville)
    B.ar.lanes.push([-250, 270, -46, 270], [-46, 270, 0, 270]);
  }

  /* ---------------------------------------------------------------- île des Jeux ------------- */
  function buildIsland() {
    const [x0, z0, x1, z1] = ISLAND;
    box('fwIslandSand', x0 - SAND, -3.2, z0 - SAND, x1 + SAND, -0.12, z1 + SAND, B.hi('sand', '#d9c59b', 0.95), { shadow: false, friction: 0.9 });
    box('fwIsland', x0, -3, z0, x1, 0, z1, B.Gx('grass', 'grass.jpg', { rough: 1 }), { tile: 6, shadow: false, friction: 0.9 });
    const road = B.Gx('asphalt', 'asphalt.jpg', { rough: 0.85 });
    const paths = [
      [594, z0 - SAND, 606, 200],          // du pont au grand stade
      [x0 + 10, 174, x1 - 10, 186],        // l'allée est-ouest
      [924, 186, 936, 246],                // vers le stade Roblox
      [924, 100, 936, 174], [694, 108, 706, 174], [769, 100, 781, 174],
      [798, 186, 812, z1 + SAND],          // vers le pont du Dôme (entre le grand stade et le stade Roblox)
    ];
    for (const r of paths) {
      box('fwPath', r[0], 0, r[1], r[2], 0.015, r[3], road, { tile: 8, physics: false, shadow: false });
      B.ar.roads.push(r);
    }
    B.ar.lanes.push([600, z0 - SAND, 600, 180], [x0 + 10, 180, x1 - 10, 180]);
    // la route du Dôme : de l'allée est-ouest, par le pont, jusqu'au parvis du Dôme (cul-de-sac : les voitures y font demi-tour)
    B.ar.lanes.push([805, 180, 805, 540]);
    // l'arche d'entrée, au-dessus du chemin qui vient du pont
    sign('fwTitle', 'ÎLE DES JEUX', 18, 3.4, 600, 8.6, 34, '#0b2e17', '#b9f6ca', false);
    const post = color('post', '#1b3b2a', 0.4);
    box('fwTitlePost', 589.6, 0, 33.4, 590.8, 10.4, 34.6, post, { shadow: false });
    box('fwTitlePost', 609.2, 0, 33.4, 610.4, 10.4, 34.6, post, { shadow: false });
    box('fwTitleBeam', 589.6, 10.4, 33.4, 610.4, 11, 34.6, post, { physics: false, shadow: false });
  }

  // l'île du Dôme : la plage et l'herbe ; le Dôme, son parvis, son parking et ses supporters sont dans fusion/scarab.js
  function buildDomeIsland() {
    const [x0, z0, x1, z1] = DOME;
    box('fwDomeSand', x0 - SAND, -3.2, z0 - SAND, x1 + SAND, -0.12, z1 + SAND, B.hi('sand', '#d9c59b', 0.95), { shadow: false, friction: 0.9 });
    box('fwDomeIsland', x0, -3, z0, x1, 0, z1, B.Gx('grass', 'grass.jpg', { rough: 1 }), { tile: 6, shadow: false, friction: 0.9 });
  }

  /* ---------------------------------------------------------------- stade Roblox FC27 -------- */
  // Reconstruit d'après Pitch.build() du jeu Roblox (en mètres : 1 m = 3 studs). Terrain 105 x 68 le long de x.
  function buildRoblox() {
    const L = 105, Wd = 68, cx = ROBLOX[0], cz = ROBLOX[1];
    const P = (px, py) => [cx + px - L / 2, cz + py - Wd / 2];
    // pelouse autour, puis les bandes tondues
    const g0 = P(-35, -35), g1 = P(L + 35, Wd + 35);
    box('fwRbxGround', g0[0], -0.5, g0[1], g1[0], 0.02, g1[1], color('rbxGrass', '#2e6e34', 0.95), { shadow: false, friction: 0.9 });
    const pw = (L + 8) / 18;
    for (let i = 0; i < 18; i++) {
      const a = P(-4 + i * pw, -4), b = P(-4 + (i + 1) * pw, Wd + 4);
      box('fwRbxStripe', a[0], 0.02, a[1], b[0], 0.035, b[1], color(i % 2 ? 'rbxStripeB' : 'rbxStripeA', i % 2 ? '#388a3a' : '#409640', 0.95), { physics: false, shadow: false });
    }
    // lignes blanches
    const segs = [];
    const line = (x1, y1, x2, y2) => segs.push([x1, y1, x2, y2]);
    const arc = (ccx, ccy, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n; line(ccx + Math.cos(t0) * r, ccy + Math.sin(t0) * r, ccx + Math.cos(t1) * r, ccy + Math.sin(t1) * r); } };
    line(0, 0, L, 0); line(0, Wd, L, Wd); line(0, 0, 0, Wd); line(L, 0, L, Wd); line(L / 2, 0, L / 2, Wd);
    arc(L / 2, Wd / 2, 9.15, 0, Math.PI * 2, 40);
    for (const gx of [0, L]) {
      const d = gx === 0 ? 1 : -1;
      line(gx, 13.84, gx + d * 16.5, 13.84); line(gx, 54.16, gx + d * 16.5, 54.16); line(gx + d * 16.5, 13.84, gx + d * 16.5, 54.16);
      line(gx, 24.84, gx + d * 5.5, 24.84); line(gx, 43.16, gx + d * 5.5, 43.16); line(gx + d * 5.5, 24.84, gx + d * 5.5, 43.16);
      const spot = gx + d * 11, a = Math.acos(5.5 / 9.15);
      arc(spot, Wd / 2, 0.25, 0, Math.PI * 2, 6);
      if (d > 0) arc(spot, Wd / 2, 9.15, -a, a, 12); else arc(spot, Wd / 2, 9.15, Math.PI - a, Math.PI + a, 12);
    }
    arc(0, 0, 1, 0, Math.PI / 2, 4); arc(L, 0, 1, Math.PI / 2, Math.PI, 4); arc(0, Wd, 1, -Math.PI / 2, 0, 4); arc(L, Wd, 1, Math.PI, Math.PI * 1.5, 4);
    arc(L / 2, Wd / 2, 0.25, 0, Math.PI * 2, 6);
    const parts = segs.map(([x1, y1, x2, y2]) => {
      const a = P(x1, y1), b = P(x2, y2), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m = B.yi.CreateBox('fwRbxLine', { width: 0.12, height: 0.02, depth: len + 0.12 }, scene);
      m.position.set((a[0] + b[0]) / 2, 0.045, (a[1] + b[1]) / 2);
      m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return m;
    });
    const lines = B.Re.MergeMeshes(parts, true, true);
    if (lines) { lines.name = 'fwRbxLines'; lines.material = color('rbxLine', '#f5f5f5', 0.8); lines.isPickable = false; lines.freezeWorldMatrix(); }
    // buts avec filets
    const white = color('rbxPost', '#fafafa', 0.4), net = color('rbxNet', '#ffffff', 0.9, 0.45);
    for (const gx of [0, L]) {
      const d = gx === 0 ? -1 : 1;
      for (const gy of [Wd / 2 - 3.66, Wd / 2 + 3.66]) {
        const p = B.yi.CreateCylinder('fwRbxPost', { height: 2.44, diameter: 0.24, tessellation: 12 }, scene);
        const q = P(gx, gy); p.position.set(q[0], 1.22, q[1]); p.material = white; p.isPickable = false;
        new B.ha(p, B.Fa.CYLINDER, { mass: 0 }, scene);
      }
      const bar = B.yi.CreateCylinder('fwRbxBar', { height: 7.32 + 0.24, diameter: 0.24, tessellation: 12 }, scene);
      const q = P(gx, Wd / 2); bar.position.set(q[0], 2.44, q[1]); bar.rotation.x = Math.PI / 2; bar.material = white; bar.isPickable = false;
      const nb = P(gx + d * 2.2, Wd / 2);
      const back = B.yi.CreateBox('fwNet', { width: 0.03, height: 2.44, depth: 7.32 }, scene); back.position.set(nb[0], 1.22, nb[1]); back.material = net;
      const roofC = P(gx + d * 1.1, Wd / 2);
      const roof = B.yi.CreateBox('fwNet', { width: 2.2, height: 0.03, depth: 7.32 }, scene); roof.position.set(roofC[0], 2.44, roofC[1]); roof.material = net;
      for (const s of [-1, 1]) { const sc = P(gx + d * 1.1, Wd / 2 + s * 3.66); const side = B.yi.CreateBox('fwNet', { width: 2.2, height: 2.44, depth: 0.03 }, scene); side.position.set(sc[0], 1.22, sc[1]); side.material = net; }
    }
    // tribunes : marches en béton et rangées de supporters
    const concrete = color('rbxConcrete', '#464a52', 0.95);
    const fanColors = ['#d7263d', '#2b6fd6', '#f5f5f5', '#1e1e1e', '#f2c230', '#3c3c46'];
    let seed = 27;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const fans = [];
    const stand = (px, py, len, fx, fz, rows) => {
      const c = P(px, py);
      for (let r = 0; r < rows; r++) {
        const top = 0.7 + r * 0.6, back = r * 0.8;
        const ox = c[0] - fx * back, oz = c[1] - fz * back;
        if (fz) box('fwRbxStep', ox - len / 2, 0, oz - 0.4, ox + len / 2, top, oz + 0.4, concrete, { shadow: false });
        else box('fwRbxStep', ox - 0.4, 0, oz - len / 2, ox + 0.4, top, oz + len / 2, concrete, { shadow: false });
        if (r % 2) continue;
        const n = Math.floor(len / 1.0667);
        for (let i = 0; i < n; i++) {
          if (rnd() >= 0.85) continue;
          const o = (i + 0.5) * 1.0667 - len / 2;
          fans.push([fz ? ox + o : ox, top + 0.4, fz ? oz : oz + o, fz ? 0 : Math.PI / 2, fanColors[Math.floor(rnd() * 6)]]);
        }
      }
    };
    stand(L / 2, -9, L + 20, 0, 1, 10); stand(L / 2, Wd + 9, L + 20, 0, -1, 10);
    stand(-9, Wd / 2, Wd + 6, 1, 0, 8); stand(L + 9, Wd / 2, Wd + 6, -1, 0, 8);
    const fan = B.yi.CreateBox('fwFan', { width: 0.47, height: 0.8, depth: 0.33 }, scene);
    const fm = new B.ms('fw_fan', scene); fm.diffuseColor = new B.Ie(1, 1, 1); fm.specularColor = B.Ie.Black(); fan.material = fm; fan.isPickable = false;
    const M = new Float32Array(fans.length * 16), C = new Float32Array(fans.length * 4);
    const Mx = fan.getWorldMatrix().constructor;
    fans.forEach((f, i) => {
      const m = Mx.RotationY(f[3]); m.setTranslationFromFloats(f[0], f[1], f[2]); m.copyToArray(M, i * 16);
      const col = B.Ie.FromHexString(f[4]); C.set([col.r, col.g, col.b, 1], i * 4);
    });
    fan.thinInstanceSetBuffer('matrix', M, 16, true);
    fan.thinInstanceSetBuffer('color', C, 4, true);
    // panneaux publicitaires
    const texts = ['FOOT ARENA', 'FC27', 'MATCH DU SOIR', 'LUXEMBOURG'], cols = ['#d7263d', '#2b6fd6', '#f2c230', '#141418'];
    const boardMats = texts.map((t, i) => {
      const m = new B.ms('fw_board' + i, scene);
      m.diffuseTexture = textTex('fwBoardTex' + i, 1024, 68, (c, W, H) => { c.fillStyle = cols[i]; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, t, W * 0.9, 54, 900); c.fillText(t, W / 2, H / 2 + 2); });
      m.emissiveColor = new B.Ie(0.35, 0.35, 0.35); m.specularColor = B.Ie.Black();
      return m;
    });
    let bi = 0;
    const board = (x1, y1, x2, y2) => {
      const a = P(x1, y1), b = P(x2, y2), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m = B.yi.CreateBox('fwRbxBoard', { width: len, height: 1, depth: 0.13 }, scene);
      m.position.set((a[0] + b[0]) / 2, 0.5, (a[1] + b[1]) / 2);
      m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      m.material = boardMats[bi % 4]; m.isPickable = false; bi++;
      new B.ha(m, B.Fa.BOX, { mass: 0 }, scene);
    };
    for (let x = 0; x <= L - 15; x += 15) { board(x, -3, x + 15, -3); board(x + 15, Wd + 3, x, Wd + 3); }
    for (const gx of [-3, L + 3]) { board(gx, 0, gx, Wd / 2 - 6); board(gx, Wd / 2 + 6, gx, Wd); }
    // projecteurs
    const metal = color('rbxMast', '#5a5e64', 0.5), lamp = glow('rbxLamp', '#fffceb');
    for (const c of [[-14, -14], [L + 14, -14], [-14, Wd + 14], [L + 14, Wd + 14]]) {
      const q = P(c[0], c[1]);
      box('fwRbxMast', q[0] - 0.34, 0, q[1] - 0.34, q[0] + 0.34, 30, q[1] + 0.34, metal, { shadow: false });
      const h = B.yi.CreateBox('fwRbxLamps', { width: 4.67, height: 2, depth: 0.67 }, scene);
      h.position.set(q[0], 30.7, q[1]); h.lookAt(new V(cx, 0, cz)); h.material = lamp; h.isPickable = false;
    }
    // zones de départ des deux équipes
    [['#d7263d', -12], ['#2b6fd6', 12]].forEach(([col, dx]) => {
      const q = P(L / 2 + dx, Wd + 6);
      box('fwRbxSpawn', q[0] - 2, 0.02, q[1] - 1, q[0] + 2, 0.36, q[1] + 1, color('rbxSpawn' + dx, col, 0.6, 0.6), { physics: false, shadow: false });
    });
    sign('fwSignRbx', 'STADE FC27 · ROBLOX', 26, 3.4, cx, 13, cz - 52, '#0b2e17', '#b9f6ca', false);
  }

  /* ---------------------------------------------------------------- pavillon de l'Atlas ------ */
  function buildAtlas() {
    const [cx, cz] = ATLAS, w = 40, d = 24, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const wall = color('atlasWall', '#eef1ec', 0.85), floor = color('atlasFloor', '#c9cfc6', 0.7), roof = color('atlasRoof', '#2f4a3a', 0.6);
    box('fwAtlasFloor', x0, 0, z0, x1, 0.12, z1, floor, { shadow: false });
    box('fwAtlasBack', x0, 0.12, z1 - 0.4, x1, 7, z1, wall);
    box('fwAtlasSide', x0, 0.12, z0, x0 + 0.4, 7, z1, wall);
    box('fwAtlasSide', x1 - 0.4, 0.12, z0, x1, 7, z1, wall);
    box('fwAtlasFront', x0, 0.12, z0, cx - 5, 7, z0 + 0.4, wall);
    box('fwAtlasFront', cx + 5, 0.12, z0, x1, 7, z0 + 0.4, wall);
    box('fwAtlasLintel', cx - 5, 4.2, z0, cx + 5, 7, z0 + 0.4, wall, { physics: false });
    box('fwAtlasRoof', x0 - 1, 7, z0 - 1, x1 + 1, 7.5, z1 + 1, roof, { shadow: false });
    sign('fwSignAtlas', 'ATLAS DU CORPS HUMAIN', 18, 2.2, cx, 8.9, z0 - 1.2, '#0b2e17', '#b9f6ca', false);
    // les 7 planches de l'atlas, sur les murs
    const layers = ['os', 'muscles', 'organes', 'ligaments', 'nerfs', 'vaisseaux', 'peau'];
    layers.forEach((id, i) => {
      const p = B.yi.CreatePlane('fwAtlasPlate', { width: 4.2, height: 5.6 }, scene);
      const m = new B.ms('fw_atlas_' + id, scene);
      const tex = new B.Ve(ROOT + 'fusion/atlas/' + id + '.webp', scene);
      m.diffuseTexture = tex; m.emissiveTexture = tex; m.emissiveColor = new B.Ie(0.55, 0.55, 0.55); m.specularColor = B.Ie.Black();
      p.material = m; p.isPickable = false;
      if (i < 5) { p.position.set(x0 + 4 + i * 8, 3.6, z1 - 0.45); }
      else { const s = i === 5 ? -1 : 1; p.position.set(s < 0 ? x0 + 0.45 : x1 - 0.45, 3.6, cz); p.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI / 2; }
    });
  }

  /* ---------------------------------------------------------------- repères des jeux --------- */
  let gbHooked = null;
  function buildMarkers() {
    for (const g of GAMES) {
      if (!g.spot || g.cityStadium || g.id === 'ville') continue;
      const [x, z] = g.spot, c = B.Ie.FromHexString(g.color || '#2e7d32');
      const pad = B.yi.CreateGround('fwPad', { width: 3.2, height: 3.2 }, scene);
      pad.position.set(x, 0.06, z);
      const pm = new B.ms('fw_pad_' + g.id, scene);
      pm.emissiveColor = c; pm.diffuseColor = B.Ie.Black(); pm.alpha = 0.75; pm.disableLighting = true;
      pad.material = pm; pad.isPickable = false;
      const beam = B.yi.CreateCylinder('fwBeam', { height: 5, diameterTop: 3, diameterBottom: 3, tessellation: 24, cap: B.Re.NO_CAP }, scene);
      beam.position.set(x, 2.56, z);
      const bm = new B.ms('fw_beam_' + g.id, scene);
      bm.emissiveColor = new B.Ie(c.r + (1 - c.r) * 0.5, c.g + (1 - c.g) * 0.5, c.b + (1 - c.b) * 0.5);
      bm.diffuseColor = B.Ie.Black(); bm.disableLighting = true; bm.alpha = 0.32; bm.alphaMode = 1; bm.backFaceCulling = false;
      beam.material = bm; beam.isPickable = false;
      const label = g.emoji + ' ' + g.name;
      const s = sign('fwSign', label, 6.2, 1.1, x, 5.8, z, g.color || '#2e7d32', '#ffffff', true);
      const mk = { id: g.id, game: g, x, z, y: 0, label, pad, beam, sign: s, mat: pm, url: g.url, href: g.href };
      markers.push(mk);
      B.ar.icons.push({ x, z, label: g.emoji, color: g.color || '#2e7d32', name: g.name });
    }
    for (const p of PACKS) if (p.emoji) B.ar.icons.push({ x: (p.rect[0] + p.rect[2]) / 2, z: p.rect[3] - 40, label: p.emoji, color: '#1b5e20', name: p.name });
    B.ar.icons.push({ x: 700, z: 60, label: '🎮', color: '#1b5e20', name: 'Île des Jeux' });
  }
  // pose un repère sur le sol (jamais au fond de la mer : on attend alors que le sol du quartier arrive) ;
  // déjà posé, il ne remonte que sur un plancher arrivé juste au-dessus (quai, terrasse)
  function placeMarker(m) {
    const y = groundY(m.x, m.z, m.placed ? m.y + 3 : 120);
    if (y == null || y < LEVEL - 1) return !!m.placed;
    if (m.placed && y <= m.y + 0.05) return true;
    m.y = y; m.pad.position.y = y + 0.06; m.beam.position.y = y + 2.56; m.sign.position.y = y + 5.8;
    return true;
  }

  /* ---------------------------------------------------------------- morceaux de monde -------- */
  const tiles = [];
  let queue = [], busy = false;
  async function loadManifests() {
    for (const p of PACKS) {
      try {
        const m = await (await fetch(ROOT + 'fusion/w/' + p.id + '/manifest.json')).json();
        p.node = new B.Li('fw_' + p.id, scene);
        p.node.position.set(p.at[0], p.at[1], p.at[2]);
        for (const t of m.tiles) {
          const ok = t.min && t.max && [t.min[0], t.max[0], t.min[2], t.max[2]].every(v => typeof v === 'number');
          const r = ok ? rectOf(p, t.min[0], t.max[0], t.min[2], t.max[2]) : p.rect;
          tiles.push({ pack: p, file: t.file, rect: r, state: 'out', bytes: t.bytes, meshes: [] });
        }
      } catch (e) { console.warn('fusion: manifest', p.id, e); }
    }
  }
  function schedule(x, z) {
    for (const t of tiles) {
      const d = distR(t.rect, x, z);
      t.d = d;
      if (t.state === 'out' && d < LOAD) { t.state = 'queued'; queue.push(t); }
      else if (t.state === 'in' && d > UNLOAD) unloadTile(t);
      else if (t.state === 'in') { const v = d < VIS; if (v !== t.visible) { t.visible = v; for (const m of t.meshes) m.setEnabled(v); } }
      else if (t.state === 'queued' && d > UNLOAD) { t.state = 'out'; queue = queue.filter(q => q !== t); }
    }
    queue.sort((a, b) => a.d - b.d);
    pump();
  }
  async function pump() {
    if (busy || !queue.length) return;
    busy = true;
    const t = queue.shift();
    try { await loadTile(t); } catch (e) { console.warn('fusion: tile', t.pack.id, t.file, e); t.state = 'out'; }
    busy = false;
    pump();
  }
  const ALBEDO_FIX = !/[?&]albedo=off/.test(location.search);
  function normAlbedo(mt) {
    if (!mt || mt._fwNorm || !mt.getClassName || mt.getClassName() !== 'PBRMaterial') return;
    mt._fwNorm = true;
    if (mt.albedoTexture || mt.unlit || !mt.albedoColor || mt.emissiveTexture || mt.fillMode) return;
    const e = mt.emissiveColor;
    if (e && e.r + e.g + e.b > 0.05) return;
    const c = mt.albedoColor, L = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const green = c.g > c.r * 1.15 && c.g > c.b * 1.1;
    const max = green ? 0.2 : 0.5;
    if (L > max) { const k = max / L; c.set(c.r * k, c.g * k, c.b * k); albedoN++; }
  }
  let albedoN = 0;
  // Les grands sols texturés trop clairs (le sable de Palmera sortait presque blanc au soleil) : on mesure la clarté
  // moyenne de la texture sur un petit niveau de mipmap, puis on la ramène à celle d'une vraie matière claire
  // (sable sec, béton clair : ~ 45 % en linéaire) sans toucher à la teinte. Les sols déjà assez sombres ne changent pas.
  const TEXL = new Map();
  function texLum(tex) {
    if (TEXL.has(tex)) return TEXL.get(tex);
    const p = (async () => {
      if (!tex.isReady()) await new Promise(r => { const o = tex.onLoadObservable; if (o) o.addOnce(() => r()); setTimeout(r, 8000); });
      const sz = tex.getSize(); let w = sz.width, h = sz.height, lvl = 0;
      if (!w || !h) return null;
      while (w > 32 && h > 32) { w >>= 1; h >>= 1; lvl++; }
      const px = await tex.readPixels(0, lvl);
      if (!px || !px.length) return null;
      const f = px instanceof Float32Array ? 1 : 1 / 255;
      let s = 0, n = 0;
      for (let i = 0; i + 2 < px.length; i += 16) { s += 0.2126 * Math.pow(px[i] * f, 2.2) + 0.7152 * Math.pow(px[i + 1] * f, 2.2) + 0.0722 * Math.pow(px[i + 2] * f, 2.2); n++; }
      return n ? s / n : null;
    })().catch(() => null);
    TEXL.set(tex, p);
    return p;
  }
  let groundTexN = 0;
  async function groundTexFix(m) {
    const mt = m.material;
    if (!mt || mt._fwTexL || !mt.albedoTexture || !mt.getClassName || mt.getClassName() !== 'PBRMaterial' || mt.unlit || mt.alpha < 1 || mt.emissiveTexture) return;
    if (m.thinInstanceCount > 0 || !m.getBoundingInfo) return;
    m.computeWorldMatrix(true);
    const e = m.getBoundingInfo().boundingBox.extendSizeWorld;
    if (Math.max(e.x, e.z) < 25 || e.y > 3) return;
    mt._fwTexL = true;
    const L = await texLum(mt.albedoTexture);
    if (L == null || L <= 0.45) return;
    const k = 0.45 / L, c = mt.albedoColor;
    c.set(c.r * k, c.g * k, c.b * k); groundTexN++;
  }
  async function loadTile(t) {
    t.state = 'loading';
    const T0 = performance.now();
    const base = ROOT + 'fusion/w/' + t.pack.id + '/';
    const json = await (await fetch(base + t.file)).json();
    const glb = B.AG(json);
    const cont = await B.sA(glb, scene, { pluginExtension: '.glb', name: t.pack.id + '/' + t.file, rootUrl: base });
    for (const m of cont.materials) if ((m.maxSimultaneousLights || 0) > 4) m.maxSimultaneousLights = 4;
    const root = cont.meshes[0];
    root.parent = t.pack.node;
    cont.addAllToScene();
    for (const m of scene.materials) if ((m.maxSimultaneousLights || 0) > 4) m.maxSimultaneousLights = 4;
    // des couleurs « jeu vidéo » trop claires pour un vrai soleil : une pelouse ou un mur en aplat presque blanc sortait
    // brûlé (blanc pur) en plein jour, surtout à Port Ardent. Chaque aplat est ramené à la clarté d'une vraie matière
    // (pelouse, feuillage ~ 20 %, mur clair ~ 50 %) en gardant exactement sa teinte. Ce qui a une vraie texture, ce qui
    // brille par lui-même (enseignes, néons) et ce qui est déjà assez sombre ne change pas.
    if (ALBEDO_FIX) for (const m of cont.materials) normAlbedo(m);
    if (ALBEDO_FIX) for (const m of cont.meshes) groundTexFix(m).catch(() => {});
    // les sols en aplat reçoivent le grain d'une vraie herbe / d'un vrai bitume / béton (fusion/fx.js)
    if (window.__fwFx && window.__fwFx.ground) for (const m of cont.materials) window.__fwFx.ground(m);
    // les lignes (le tesseract d'Hyperslice) n'ont pas de surface : éclairées comme un mur, elles sortaient noires,
    // « un trait noir dans le ciel ». On leur rend leur couleur d'origine, bleu clair et lumineuse, comme dans le jeu.
    for (const m of cont.materials) if (m.fillMode >= 3 && m.fillMode <= 6) { m.unlit = true; m.backFaceCulling = false; }
    // et ce tesseract flottait au-dessus de la Base Omega : on le remet au-dessus de son propre parcours, un peu plus haut
    if (t.pack.id === 'hyperslice') for (const m of cont.meshes) if (m.name === 'tess') { m.position.z += 110; m.position.y += 4; }
    // Palmera : les bannières accrochées aux lampadaires (rouges et vert d'eau, des centaines) étaient « sans éclairage » :
    // des aplats qui brillaient comme des néons, même en pleine nuit. Elles gardent leurs couleurs d'origine mais deviennent
    // du tissu : éclairées par le soleil, ombrées sur un côté, sombres la nuit — comme de vraies bannières.
    let fabric = 0;
    if (t.pack.id === 'palmera-reel') for (const m of cont.meshes) {
      const mt = m.material;
      if (!mt || !mt.unlit || mt.getClassName() !== 'PBRMaterial' || mt.albedoTexture || !(m.thinInstanceCount > 20) || m.getTotalVertices() > 24) continue;
      const c = mt.albedoColor;
      if (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 0.5) continue;
      mt.unlit = false; mt.metallic = 0; mt.roughness = 0.88;
      try { mt.sheen.isEnabled = true; mt.sheen.intensity = 0.25; mt.sheen.roughness = 0.6; } catch (e) { }
      fabric++;
    }
    t.fabric = fabric;
    t.cont = cont;
    t.meshes = cont.meshes.filter(m => m !== root);
    for (const m of t.meshes) {
      m.isPickable = false;
      if (!m.isAnInstance) m.receiveShadows = true;
      m.metadata = Object.assign({}, m.metadata, { fwRender: true });
      m.alwaysSelectAsActiveMesh = false;
    }
    root.computeWorldMatrix(true);
    // le décor d'un quartier ne bouge jamais : sa position est calculée une fois pour toutes au lieu de l'être à chaque image
    // (ce qui est animé dans le jeu d'origine, et tout ce qui y est accroché, continue de bouger normalement)
    const animated = new Set();
    for (const g of cont.animationGroups || []) for (const ta of g.targetedAnimations) if (ta.target) animated.add(ta.target);
    const moving = (n) => { for (let q = n; q; q = q.parent) if (animated.has(q)) return true; return false; };
    let frozen = 0;
    for (const m of t.meshes) if (!m.skeleton && !moving(m)) { m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; frozen++; }
    t.frozen = frozen;
    // figés en T : les habitants du jeu d'origine (Palmera), exportés avec le décor mais sans leur squelette, bras en croix.
    // Chacun est remplacé au même endroit par la même personne, animée (fusion/life.js, « standers ») ; les copies figées
    // sont seulement masquées (et ne font plus obstacle).
    let hiddenPeople = 0;
    for (const m of t.meshes) {
      if (m.skeleton || !m.material || !STATIC_PEOPLE.test(m.material.name || '')) continue;
      m.isVisible = false; m.metadata.fwHidden = true; hiddenPeople++;
    }
    t.hiddenPeople = hiddenPeople;
    const T1 = performance.now();
    t.colliders = [];
    await buildColliders(t);
    t.ms = Math.round(T1 - T0); t.colMs = Math.round(performance.now() - T1);
    t.state = 'in'; t.visible = true;
    for (const mk of markers) if (inR(t.rect, mk.x, mk.z, 2)) mk.placed = placeMarker(mk);
  }
  function unloadTile(t) {
    try {
      for (const c of t.colliders || []) { c.agg.dispose(); c.mesh.dispose(); }
      t.cont.removeAllFromScene(); t.cont.dispose();
    } catch (e) { console.warn('fusion: unload', e); }
    t.cont = null; t.meshes = []; t.colliders = []; t.state = 'out';
  }
  // collisions : la géométrie du morceau, déjà placée dans le monde, en formes « mesh » Havok d'au plus 60 000 sommets,
  // construites par petits paquets entre les images pour ne pas figer le jeu
  async function buildColliders(t) {
    const out = t.colliders;
    let last = performance.now();
    const breathe = async () => { if (performance.now() - last > 10) { await sleep(0); last = performance.now(); } };
    let pos = [], idx = [], nv = 0;
    const flush = () => {
      if (!idx.length) return;
      const mesh = new B.Re('fwCol', scene);
      mesh.setVerticesData('position', new Float32Array(pos));
      mesh.setIndices(idx.length > 65535 * 3 || nv > 65535 ? new Uint32Array(idx) : idx);
      mesh.isVisible = false; mesh.isPickable = false; mesh.metadata = { fwCol: true };
      mesh.freezeWorldMatrix();
      const agg = new B.ha(mesh, B.Fa.MESH, { mass: 0, friction: 0.8, restitution: 0.05 }, scene);
      out.push({ mesh, agg });
      pos = []; idx = []; nv = 0;
    };
    // top : si donné, on ne garde que les triangles qui commencent sous cette hauteur (tronc, poteau, pas le feuillage)
    const add = (vp, ind, m, top) => {
      const e = m.m, det = e[0] * (e[5] * e[10] - e[6] * e[9]) - e[1] * (e[4] * e[10] - e[6] * e[8]) + e[2] * (e[4] * e[9] - e[5] * e[8]);
      const base = nv;
      for (let i = 0; i < vp.length; i += 3) {
        const x = vp[i], y = vp[i + 1], z = vp[i + 2];
        pos.push(x * e[0] + y * e[4] + z * e[8] + e[12], x * e[1] + y * e[5] + z * e[9] + e[13], x * e[2] + y * e[6] + z * e[10] + e[14]);
      }
      nv += vp.length / 3;
      for (let i = 0; i < ind.length; i += 3) {
        const a = base + ind[i], b = base + ind[i + 1], c = base + ind[i + 2];
        if (top != null && Math.min(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]) > top) continue;
        if (det < 0) idx.push(a, c, b); else idx.push(a, b, c);
      }
      if (nv > 60000) flush();
    };
    for (const m of t.meshes) {
      if (!m.getTotalVertices || !m.getTotalVertices()) continue;
      const mat = m.material;
      // lignes et points (le tesseract d'Hyperslice) : pas de surface, donc pas de collision
      if (mat && (mat.fillMode || mat.alpha < 0.5 || mat.unlit && /line|glow|light/i.test(mat.name || ''))) continue;
      if (m.metadata && m.metadata.fwHidden) continue;
      const vp = m.getVerticesData('position'), ind = m.getIndices();
      if (!vp || !ind) continue;
      m.computeWorldMatrix(true);
      const n = m.thinInstanceCount || 0, tris = ind.length / 3;
      const ext = m.getBoundingInfo().boundingBox.extendSize, s = m.getWorldMatrix().m;
      const size = 2 * Math.max(ext.x * Math.hypot(s[0], s[1], s[2]), ext.y * Math.hypot(s[4], s[5], s[6]), ext.z * Math.hypot(s[8], s[9], s[10]));
      if (size < 15 && tris > 2000) continue;               // objet petit et très détaillé : on passe à travers
      if (t.pack.loose && size < 0.6) {                      // le ballon d'origine du jeu : gardé, visible, mais sans collision
        const c = m.getBoundingInfo().boundingBox.centerWorld;  // (un match le cache le temps de jouer avec le vrai ballon)
        if (t.pack.loose.some(q => Math.hypot(c.x - q[0], c.z - q[1]) < 0.5)) { m.metadata = Object.assign({}, m.metadata, { fwLoose: true }); continue; }
      }
      if (mat && mat.alpha < 1 && 2 * ext.y * Math.hypot(s[4], s[5], s[6]) < 0.15) continue;   // eau des fontaines, verrières à plat
      if (n > 0) {
        // objets répétés (lampadaires, arbres…) : chaque matrice est relative au maillage, qui porte la place
        // du monde dans le monde unique ; la taille d'un objet est celle de sa forme, pas de tout le semis
        let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < vp.length; i += 3) for (let k = 0; k < 3; k++) { const v = vp[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
        const W = m.getWorldMatrix(), list = m.thinInstanceGetWorldMatrices(), tmp = W.clone();
        if (!list.length) continue;
        list[0].multiplyToRef(W, tmp);
        const q = tmp.m, one = Math.max((hi[0] - lo[0]) * Math.hypot(q[0], q[1], q[2]), (hi[1] - lo[1]) * Math.hypot(q[4], q[5], q[6]), (hi[2] - lo[2]) * Math.hypot(q[8], q[9], q[10]));
        if (one < 2.5 || n > 3000 || n * tris > 300000) continue;
        for (const lm of list) { lm.multiplyToRef(W, tmp); add(vp, ind, tmp, tmp.m[13] + 2.6); await breathe(); }
      } else add(vp, ind, m.getWorldMatrix());
      await breathe();
      if (t.state !== 'loading') return out;               // déchargé entre-temps
    }
    flush();
    return out;
  }

  /* ---------------------------------------------------------------- dessin sur la carte ------ */
  function drawMap() {
    if (!mapObj || !mapObj.img) return;
    const c = mapObj.img.getContext('2d'), b = B.ar.bounds;
    c.save();
    // rectangles en coordonnées du monde (z vers le haut), comme la carte de la ville
    c.setTransform(VH, 0, 0, -VH, -b[0] * VH, b[3] * VH);
    c.fillStyle = '#a8976c'; c.fillRect(ISLAND[0] - SAND, ISLAND[1] - SAND, ISLAND[2] - ISLAND[0] + 2 * SAND, ISLAND[3] - ISLAND[1] + 2 * SAND);
    c.fillStyle = '#33402f'; c.fillRect(ISLAND[0], ISLAND[1], ISLAND[2] - ISLAND[0], ISLAND[3] - ISLAND[1]);
    c.fillStyle = '#a8976c'; c.fillRect(DOME[0] - SAND, DOME[1] - SAND, DOME[2] - DOME[0] + 2 * SAND, DOME[3] - DOME[1] + 2 * SAND);
    c.fillStyle = '#33402f'; c.fillRect(DOME[0], DOME[1], DOME[2] - DOME[0], DOME[3] - DOME[1]);
    c.fillStyle = '#8a8f96';
    for (const br of BRIDGES) {
      const a = Math.min(br.a, br.b), bb = Math.max(br.a, br.b);
      if (br.axis === 'x') c.fillRect(a, br.c - br.w / 2, bb - a, br.w); else c.fillRect(br.c - br.w / 2, a, br.w, bb - a);
    }
    c.fillRect(-7.5, -378, 15, 79);
    c.fillRect(594, ISLAND[1] - SAND, 12, 200 - ISLAND[1] + SAND); c.fillRect(ISLAND[0] + 10, 174, ISLAND[2] - ISLAND[0] - 20, 12);
    c.fillRect(798, 186, 14, ISLAND[3] + SAND - 186);
    if (window.__fwScarab && window.__fwScarab.drawMap) { try { window.__fwScarab.drawMap(c); } catch (e) {} }
    // stade Roblox et pavillon de l'Atlas
    c.fillStyle = '#2e6e34'; c.fillRect(ROBLOX[0] - 87.5, ROBLOX[1] - 69, 175, 138);
    c.fillStyle = '#409640'; c.fillRect(ROBLOX[0] - 56.5, ROBLOX[1] - 38, 113, 76);
    c.fillStyle = '#464a52'; c.fillRect(ROBLOX[0] - 62.5, ROBLOX[1] - 51, 125, 8); c.fillRect(ROBLOX[0] - 62.5, ROBLOX[1] + 43, 125, 8);
    c.fillStyle = '#1c2128'; c.fillRect(ATLAS[0] - 20, ATLAS[1] - 12, 40, 24);
    if (window.__fwOmega && window.__fwOmega.drawMap) { try { window.__fwOmega.drawMap(c); } catch (e) {} }
    // les vues du dessus des mondes, à l'endroit (image : droite = +x, haut = +z)
    c.setTransform(VH, 0, 0, VH, -b[0] * VH, b[3] * VH);
    for (const p of PACKS) {
      const img = mapImgs[p.id];
      if (img && img.complete && img.naturalWidth) c.drawImage(img, p.rect[0], -p.rect[3], p.rect[2] - p.rect[0], p.rect[3] - p.rect[1]);
    }
    c.restore();
  }
  function loadMapImages() {
    let left = PACKS.length;
    for (const p of PACKS) {
      const img = new Image();
      img.onload = img.onerror = () => { if (--left === 0) { mapDrawn = true; drawMap(); } };
      img.src = ROOT + 'fusion/w/' + p.id + '/map.webp';
      mapImgs[p.id] = img;
    }
  }

  /* ---------------------------------------------------------------- voyage rapide ------------ */
  let trip = null;
  // où se poser : le sol du point visé, sauf s'il est bien plus haut que tout autour (haut d'un arbre, d'un poteau) :
  // on se pose alors à côté, sur le sol
  function landAt(x, z) {
    const c = groundY(x, z);
    if (c == null) return [x, null, z];
    const ring = [];
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, rx = x + Math.sin(a) * 2, rz = z + Math.cos(a) * 2, y = groundY(rx, rz);
      if (y != null && y > -20) ring.push([rx, y, rz]);
    }
    if (ring.length < 4) return [x, c, z];
    const ys = ring.map(r => r[1]).sort((a, b) => a - b), med = ys[ys.length >> 1];
    if (c <= med + 2) return [x, c, z];
    ring.sort((a, b) => Math.abs(a[1] - med) - Math.abs(b[1] - med));
    return ring[0];
  }
  async function travel(x, z, label, then) {
    const G = window.__game;
    if (!G || trip) return;
    ui.close();
    if (G.miniGameOpen && G.miniGameOpen()) G.closeMiniGame();
    const EB = window.__fwEco;
    if (EB && EB.busRiding) { try { EB.busLeave(); } catch (e) {} await sleep(300); }
    // à table à la brasserie : on se lève d'abord
    if (EB && EB.mealOn) { try { EB.mealEnd('travel'); } catch (e) {} await sleep(300); }
    // en plein match au Dôme : on quitte le match (et la voiture du Dôme) avant de partir
    const SC = window.__fwScarab;
    if (SC && SC.busy) { try { SC.quit('travel'); } catch (e) {} await sleep(300); }
    // assis à une table du casino : on se lève (les jetons misés sont réglés) avant de partir
    const CA = window.__fwCasino;
    if (CA && CA.seated) { try { CA.leave('travel'); } catch (e) {} await sleep(300); }
    // devant une borne de la salle d'arcade : on la quitte
    const AR = window.__fwArcade;
    if (AR && AR.on) { try { AR.close('travel'); } catch (e) {} }
    if (G.driving) {
      try { G.exitCar(); } catch (e) {}
      await sleep(300);
      if (G.driving) { ui.toast('Descends du véhicule (F) pour voyager'); return; }
    }
    trip = { x, z, label };
    ui.overlay('Voyage vers ' + label + '…');
    schedule(x, z);
    const t0 = performance.now();
    while (performance.now() - t0 < 45000) {
      if (tiles.every(t => t.state === 'in' || distR(t.rect, x, z) > 2)) break;
      await sleep(250);
    }
    await sleep(150);
    let [lx, y, lz] = landAt(x, z);
    if (y == null || y < -20) { y = LEVEL + 0.3; lx = x; lz = z; }   // pas de sol : à la nage, à la surface
    const p = G.player;
    trip = null;
    p.cc.setPosition(new V(lx, y + 1.3, lz));
    p.cc.setVelocity(V.Zero());
    if (p.velocity) p.velocity.setAll(0);
    p.airTime = 0;
    ui.overlay(null);
    if (then) setTimeout(then, 400);
  }
  function goToGame(id, open) {
    const g = byId(id);
    if (!g || !g.spot) return;
    const m = markers.find(k => k.id === id);
    travel(g.spot[0], g.spot[1] - 4, g.name, open && m ? () => enter(m) : null);
  }
  function enter(m) {
    if (m.href) { try { window.open(m.href, '_blank', 'noopener'); } catch (e) {} return; }
    if (window.__kit) window.__kit.open(m.url);
  }

  /* ---------------------------------------------------------------- interface --------------- */
  const ui = (() => {
    const host = document.createElement('div');
    host.id = 'fusion-ui';
    host.setAttribute('style', 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000');
    const sh = host.attachShadow({ mode: 'open' });
    const globe = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9M12 3C9.4 5.6 8.1 8.6 8.1 12s1.3 6.4 3.9 9"/></svg>';
    sh.innerHTML = '<style>' +
      ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
      '.fab{position:fixed;right:108px;top:10px;width:40px;height:40px;border-radius:50%;border:0;background:#0b3a1fcc;color:#d9ffe3;display:grid;place-items:center;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
      '.fab:focus-visible{outline:2px solid #8ef0a1;outline-offset:2px}.fab[hidden]{display:none}' +
      '.veil{position:fixed;inset:0;background:rgba(2,10,6,.6);display:flex;align-items:center;justify-content:center;padding:16px}.veil[hidden]{display:none}' +
      '.sheet{width:min(560px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:#0d1f16;color:#effaf3;border-radius:18px;border:1px solid rgba(142,240,161,.18);box-shadow:0 18px 60px rgba(0,0,0,.55);padding:18px 18px 12px}' +
      '.top{display:flex;align-items:flex-start;gap:12px}h2{margin:0;font-size:24px;line-height:1.1;font-weight:800;flex:1;color:#8ef0a1}' +
      'h3{margin:16px 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#93b6a2}' +
      '.x{width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#fff;font-size:20px;cursor:pointer;flex:none}' +
      '.lead{margin:6px 0 4px;font-size:14px;line-height:1.45;color:#a3c4b0}' +
      '.list{display:grid;gap:6px;margin:0;padding:0;list-style:none}' +
      '.w{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:6px 10px 6px 6px;border-radius:12px;border:0;background:rgba(190,255,210,.04);color:inherit;text-align:left;cursor:pointer;font-size:15px}' +
      '.w:hover,.w:focus-visible{background:rgba(190,255,210,.1)}.w:focus-visible,.x:focus-visible,.seg button:focus-visible{outline:2px solid #8ef0a1;outline-offset:1px}' +
      '.ic{width:42px;height:42px;border-radius:10px;display:grid;place-items:center;font-size:22px;flex:none}' +
      '.nm{flex:1;min-width:0}.nm b{display:block;font-size:15px;line-height:1.2}.nm span{display:block;font-size:13px;line-height:1.3;color:#93b6a2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.tag{font-size:12px;color:#c6e3d0;background:rgba(190,255,210,.08);border-radius:999px;padding:3px 9px;white-space:nowrap;flex:none}' +
      '.row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;font-size:14px;color:#c6e3d0}' +
      '.seg{display:flex;border-radius:10px;overflow:hidden}.seg button{border:0;padding:9px 12px;font-weight:700;color:#fff;background:#ffffff1c;cursor:pointer;font-size:14px}.seg button.on{background:#3ddc84;color:#04200f}' +
      '.ov{position:fixed;inset:0;background:#04140b;color:#d9ffe3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-size:18px;font-weight:700}.ov[hidden]{display:none}' +
      '.spin{width:44px;height:44px;border-radius:50%;border:4px solid rgba(142,240,161,.25);border-top-color:#8ef0a1;animation:r 1s linear infinite}@keyframes r{to{transform:rotate(1turn)}}' +
      '.toast{position:fixed;left:50%;top:64px;transform:translateX(-50%);background:#0d1f16f0;color:#effaf3;padding:10px 16px;border-radius:12px;font-size:15px;font-weight:600;max-width:90vw}.toast[hidden]{display:none}' +
      '@media (max-width:420px){.tag{display:none}h2{font-size:21px}}@media (prefers-reduced-motion:reduce){.spin{animation-duration:3s}}' +
      '</style>' +
      '<button class="fab" type="button" aria-label="Voyager dans le monde (J)" title="Voyager dans le monde (J)" hidden>' + globe + '</button>' +
      '<div class="veil" hidden><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="fw-t">' +
      '<div class="top"><h2 id="fw-t">Voyager dans le monde</h2><button class="x" type="button" aria-label="Fermer">✕</button></div>' +
      '<p class="lead">Tous les jeux sont dans ce monde. Vas-y à pied, en voiture par les ponts, en bateau, en avion… ou touche un lieu pour y être tout de suite.</p>' +
      '<h3>Les jeux</h3><ul class="list" data-l="games"></ul><h3>Les lieux</h3><ul class="list" data-l="places"></ul>' +
      '<div class="row"><span>Couleurs</span><div class="seg"><button type="button" data-fwc="orig">Vie réelle</button><button type="button" data-fwc="green">Tout en vert</button></div></div>' +
      '</div></div><div class="ov" hidden><div class="spin"></div><div class="ovt"></div></div><div class="toast" hidden></div>';
    const fab = sh.querySelector('.fab'), veil = sh.querySelector('.veil'), ov = sh.querySelector('.ov'), toastEl = sh.querySelector('.toast');
    const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const dist = (x, z) => { const G = window.__game; if (!G || !G.player) return ''; const p = G.player.position; const d = Math.hypot(p.x - x, p.z - z); return d < 60 ? 'ici' : d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'; };
    function render() {
      sh.querySelector('[data-l=games]').innerHTML = GAMES.filter(g => g.spot && g.id !== 'ville').map(g =>
        '<li><button class="w" type="button" data-game="' + esc(g.id) + '"><span class="ic" style="background:' + esc(g.color) + '">' + esc(g.emoji) + '</span>' +
        '<span class="nm"><b>' + esc(g.name) + '</b><span>' + esc(g.sub || '') + '</span></span><span class="tag">' + esc(dist(g.spot[0], g.spot[1])) + '</span></button></li>').join('');
      sh.querySelector('[data-l=places]').innerHTML = PLACES.map(p =>
        '<li><button class="w" type="button" data-place="' + esc(p.id) + '"><span class="ic" style="background:#1b5e20">' + esc(p.emoji) + '</span>' +
        '<span class="nm"><b>' + esc(p.name) + '</b><span>' + esc(p.sub || '') + '</span></span><span class="tag">' + esc(dist(p.at[0], p.at[1])) + '</span></button></li>').join('');
      setGreen(document.documentElement.classList.contains('fw-green'));
    }
    function open() {
      render(); veil.hidden = false;
      try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
      const f = sh.querySelector('.w'); if (f) f.focus();
    }
    function close() { veil.hidden = true; }
    fab.addEventListener('click', open);
    sh.querySelector('.x').addEventListener('click', close);
    veil.addEventListener('click', e => {
      if (e.target === veil) { close(); return; }
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fwc) { setGreen(b.dataset.fwc === 'green'); return; }
      if (b.dataset.game) {
        const g = byId(b.dataset.game);
        if (g && g.cityStadium) { close(); travel(g.spot[0], g.spot[1], g.name); }
        else goToGame(b.dataset.game, false);
      }
      if (b.dataset.place) { const p = PLACES.find(q => q.id === b.dataset.place); if (p) travel(p.at[0], p.at[1], p.name); }
    });
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'touchmove', 'wheel', 'contextmenu', 'keydown', 'keyup'].forEach(t =>
      host.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    window.addEventListener('keydown', e => {
      if (!veil.hidden) {
        if (e.key === 'Escape' || e.code === 'KeyJ') { close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
        if (!(e.composedPath && e.composedPath().indexOf(host) >= 0)) e.stopImmediatePropagation();
        return;
      }
      if (e.code === 'KeyJ' && !e.repeat && !fab.hidden && !(window.__game && window.__game.miniGameOpen && window.__game.miniGameOpen())) {
        const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
        open(); e.preventDefault();
      }
    }, true);
    window.addEventListener('keyup', e => { if (!veil.hidden && !(e.composedPath && e.composedPath().indexOf(host) >= 0)) e.stopImmediatePropagation(); }, true);
    let tt = 0;
    const api = {
      open, close,
      overlay(text) { ov.hidden = !text; sh.querySelector('.ovt').textContent = text || ''; },
      toast(text) { toastEl.textContent = text; toastEl.hidden = false; clearTimeout(tt); tt = setTimeout(() => { toastEl.hidden = true; }, 3200); },
      sync() {
        const shown = id => { const el = document.getElementById(id); return !!el && !el.hidden; };
        fab.hidden = !shown('hud') || ['minigame', 'loading', 'bigmap', 'pause', 'help', 'charsel', 'dressing', 'wheel', 'bodyhelp'].some(shown);
      },
    };
    const attach = () => { (document.body || document.documentElement).appendChild(host); setInterval(api.sync, 400); };
    if (document.body) attach(); else document.addEventListener('DOMContentLoaded', attach);
    return api;
  })();

  // menu pause : « Voyager » et les couleurs
  function hookPause() {
    const pw = document.getElementById('p-worlds');
    if (pw && !pw.dataset.fw) {
      pw.dataset.fw = '1';
      pw.textContent = '🌍 Voyager : tous les jeux du monde';
      pw.addEventListener('click', () => { const r = document.getElementById('p-resume'); if (r) r.click(); ui.open(); });
    }
    const pause = document.getElementById('pause'), h3 = pause && pause.querySelector('h3');
    if (h3 && !pause.querySelector('[data-fwc]')) {
      const row = document.createElement('div');
      row.className = 'row fw-row';
      row.innerHTML = '<span>Couleurs</span><div class="seg"><button data-fwc="orig">Vie réelle</button><button data-fwc="green">Tout en vert</button></div>';
      h3.after(row);
      row.addEventListener('click', e => { const b = e.target.closest('[data-fwc]'); if (b) setGreen(b.dataset.fwc === 'green'); });
      setGreen(document.documentElement.classList.contains('fw-green'));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookPause); else hookPause();

  // messages des jeux ouverts dans la fenêtre de jeu (bouton globe de chaque jeu)
  window.addEventListener('message', e => {
    const d = e.data, mf = document.getElementById('minigame-frame');
    if (!d || typeof d !== 'object' || !d.fusion || !mf || e.source !== mf.contentWindow) return;
    if (d.fusion === 'home') { if (window.__kit && window.__kit.isOpen()) window.__kit.close(); }
    else if (d.fusion === 'go') {
      if (window.__kit && window.__kit.isOpen()) window.__kit.close();
      const g = byId(d.id);
      if (g && g.id === 'ville') travel(g.spot[0], g.spot[1], g.name);
      else if (g && g.cityStadium) travel(g.spot[0], g.spot[1], g.name);
      else if (g) goToGame(g.id, true);
    }
  });

  /* ---------------------------------------------------------------- branchement à la ville --- */
  let lastSched = 0, gbDone = null, welcome = '', lifeErr = 0, omegaErr = 0, ecoErr = 0, misErr = 0, scErr = 0, caErr = 0, arErr = 0;
  window.__fwWater = water;
  window.__fw = {
    async build(kit) {
      B = kit; scene = kit.scene; V = kit.S;
      const b = B.ar.bounds;
      b[0] = Math.min(b[0], BOUNDS[0]); b[1] = Math.min(b[1], BOUNDS[1]); b[2] = Math.max(b[2], BOUNDS[2]); b[3] = Math.max(b[3], BOUNDS[3]);
      const step = (name, f) => { try { f(); } catch (e) { console.warn('fusion: ' + name, e); } };
      step('ocean', buildOcean);
      step('bridges', buildBridges);
      step('island', buildIsland);
      step('dome-island', buildDomeIsland);
      step('roblox', buildRoblox);
      step('atlas', buildAtlas);
      // Base Omega : stand de tir, base militaire, zone de guerre, et le temps qui passe (jour, nuit, météo)
      if (window.__fwOmega) step('omega', () => window.__fwOmega.init(B));
      // l'argent : banques, cafés, épiceries, armureries, hôpitaux (fusion/eco.js)
      if (window.__fwEco) step('eco', () => window.__fwEco.init(B));
      // les missions de Marco (fusion/missions.js) : le cercle jaune devant l'Atelier CHROME
      if (window.__fwMis) step('missions', () => window.__fwMis.init(B));
      // le Dôme Scarabolide (fusion/scarab.js) : la vraie physique de Scarabolide, des matchs contre des bots
      if (window.__fwScarab) step('scarab', () => window.__fwScarab.init(B));
      step('markers', buildMarkers);
      PACKS.filter(p => p.mask).forEach(loadMask);
      loadMapImages();
      await loadManifests();
      // les habitants des jeux (passants, chiens, joueurs de foot, combattants)
      if (window.__fwLife) step('life', () => window.__fwLife.init(B, { tiles: () => tiles, LEVEL }));
      // sur l'île des Jeux, le sol est déjà là ; dans les autres mondes, le repère se pose quand son morceau arrive
      for (const m of markers) if (inR(ISLAND, m.x, m.z, SAND) || !PACKS.some(p => p.mask && inR(p.rect, m.x, m.z))) m.placed = placeMarker(m);
    },
    mapReady(q) { mapObj = q; if (mapDrawn) drawMap(); },
    update(dt, pos, hud) {
      if (!B) return;
      const G = window.__game;
      if (trip && G && G.player) {
        G.player.cc.setPosition(new V(trip.x, 900, trip.z));
        G.player.cc.setVelocity(V.Zero());
        if (G.player.velocity) G.player.velocity.setAll(0);
      }
      const x = trip ? trip.x : pos.x, z = trip ? trip.z : pos.z, now = performance.now();
      if (now - lastSched > 400) {
        lastSched = now; schedule(x, z);
        // un repère encore en attente de son sol : on réessaie quand on est dans le coin
        for (const m of markers) if (!m.placed && Math.hypot(x - m.x, z - m.z) < 300) m.placed = placeMarker(m);
      }
      // repères : pulsation, et cacher les faisceaux du calcul d'ombrage ambiant
      const gb = scene.geometryBufferRenderer || scene._geometryBufferRenderer;
      if (gb && gbDone !== gb) {
        const rt = gb.getGBuffer();
        rt.onBeforeBindObservable.add(() => { for (const m of markers) m.beam.isVisible = false; });
        rt.onAfterUnbindObservable.add(() => { for (const m of markers) m.beam.isVisible = true; });
        gbDone = gb;
      }
      const k = 0.55 + 0.25 * Math.sin(now / 300);
      let near = null, nd = 1e9;
      for (const m of markers) {
        const d = Math.hypot(pos.x - m.x, pos.z - m.z);
        const vis = d < 700; if (m.pad.isEnabled() !== vis) { m.pad.setEnabled(vis); m.beam.setEnabled(vis); m.sign.setEnabled(vis); }
        if (vis) m.mat.alpha = k;
        if (d < nd) { nd = d; near = m; }
      }
      if (hud && !hud.hint && near && nd < 24) hud.hint = near.label + ' : monte sur le repère lumineux pour jouer';
      if (window.__fwLife && !trip) {
        try { window.__fwLife.update(pos, hud, dt); } catch (e) { if (lifeErr++ < 5) console.warn('fusion: life', e); }
      }
      if (window.__fwOmega) {
        try { window.__fwOmega.update(pos, hud, dt, !!trip); } catch (e) { if (omegaErr++ < 5) console.warn('fusion: omega', e); }
      }
      if (window.__fwEco && !trip) {
        try { window.__fwEco.update(pos, hud, dt); } catch (e) { if (ecoErr++ < 5) console.warn('fusion: eco', e); }
      }
      if (window.__fwMis && !trip) {
        try { window.__fwMis.update(pos, hud, dt); } catch (e) { if (misErr++ < 5) console.warn('fusion: missions', e); }
      }
      if (window.__fwScarab && !trip) {
        try { window.__fwScarab.update(pos, hud, dt); } catch (e) { if (scErr++ < 5) console.warn('fusion: scarab', e); }
      }
      // le casino (fusion/casino.js) : les tables tournent quand on est là, la caméra quand on est assis
      if (window.__fwCasino && !trip) {
        try { window.__fwCasino.update(pos, hud, dt); } catch (e) { if (caErr++ < 5) console.warn('fusion: casino', e); }
      }
      // la salle d'arcade (fusion/arcade.js) : les écrans des bornes bougent quand on est là
      if (window.__fwArcade && !trip) {
        try { window.__fwArcade.update(pos, hud, dt); } catch (e) { if (arErr++ < 5) console.warn('fusion: arcade', e); }
      }
      // bienvenue en arrivant dans un autre monde (une fois par changement de lieu)
      const where = placeAt(x, z);
      if (where && where !== welcome && !trip) {
        welcome = where;
        const q = G && G.map;
        if (q && q.showToast) q.showToast('Bienvenue : ' + where); else ui.toast('Bienvenue : ' + where);
      }
    },
    // repères des jeux, puis les endroits où l'on joue sans quitter le monde (rond central d'un terrain, octogone)
    at(x, z) {
      // assis dans un bus : F sert au bus (demander l'arrêt, descendre), pas aux repères qu'on longe
      const EB = window.__fwEco;
      if (EB && EB.busRiding) return EB.spotAt ? EB.spotAt(x, z) : null;
      // en plein match au Dôme : pas de repère (F ne sert à rien d'autre)
      const SC = window.__fwScarab;
      if (SC && SC.busy) return null;
      // assis à une table du casino : les touches servent au jeu
      if (window.__fwCasino && window.__fwCasino.seated) return null;
      // devant l'écran d'une borne d'arcade : les touches sont à la borne
      if (window.__fwArcade && window.__fwArcade.on) return null;
      // à table à la brasserie : F fait se lever
      if (EB && EB.mealOn) return null;
      for (const m of markers) if (Math.abs(x - m.x) < 1.7 && Math.abs(z - m.z) < 1.7) return m;
      const MI = window.__fwMis, mi = MI && MI.spotAt ? MI.spotAt(x, z) : null;
      if (mi) return mi;
      const sc = SC && SC.spotAt ? SC.spotAt(x, z) : null;
      if (sc) return sc;
      const E = window.__fwEco, es = E && E.spotAt ? E.spotAt(x, z) : null;
      if (es) return es;
      const O = window.__fwOmega, os = O && O.spotAt ? O.spotAt(x, z) : null;
      if (os) return os;
      const L = window.__fwLife;
      return L && L.spotAt ? L.spotAt(x, z) : null;
    },
    isLabel(l) { return !!l && (markers.some(m => m.label === l) || !!(window.__fwLife && window.__fwLife.isSpot && window.__fwLife.isSpot(l)) || !!(window.__fwOmega && window.__fwOmega.isSpot && window.__fwOmega.isSpot(l)) || !!(window.__fwEco && window.__fwEco.isSpot && window.__fwEco.isSpot(l)) || !!(window.__fwMis && window.__fwMis.isSpot && window.__fwMis.isSpot(l)) || !!(window.__fwScarab && window.__fwScarab.isSpot && window.__fwScarab.isSpot(l))); },
    enter(m) { if (m && typeof m.go === 'function') return m.go(); return enter(m); },
    travel, goToGame, setGreen,
    get tiles() { return tiles; }, get markers() { return markers; },
  };
})();
