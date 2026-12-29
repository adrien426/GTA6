// Fusion — FPS. Rien n'est retiré du jeu : on évite seulement de calculer ce que personne ne peut voir.
//  • au-delà de ~150 m, l'animation d'un personnage passe à 5 images par seconde (il mesure quelques pixels : invisible) ;
//  • au-delà de ~230 m, ou nettement hors du champ de la caméra, un personnage n'est pas dessiné ni recalculé ;
//  • qualité « Auto » (par défaut) : le jeu mesure lui-même ses images par seconde et règle l'occlusion ambiante,
//    l'anticrénelage, le flou lumineux, les ombres puis la définition pour rester fluide, et remonte dès qu'il y a de la marge.
//    « Haute » garde tout au maximum en permanence, « Basse » reste le mode léger d'origine.
//  • netteté d'abord : l'image n'est plus jamais calculée en plus petit que l'écran puis agrandie (avant, les niveaux légers
//    la calculaient à 70-85 % de la taille de l'écran : c'est ce qui rendait le jeu flou, surtout sur téléphone). Sur les
//    écrans très fins (téléphones, Mac), elle est calculée plus finement que l'écran, dans la limite d'un nombre de pixels
//    raisonnable ; un léger filtre de netteté et le filtrage des textures vues de biais (routes, trottoirs, façades au loin)
//    rendent les détails précis.
(function () {
  'use strict';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
  // la qualité « Haute » enregistrée avant l'arrivée du mode Auto passe une fois en Auto (le joueur peut toujours la remettre)
  const MIGR = LS.get('fw-perf-migr', '');
  if (MIGR !== '13' && MIGR !== '18') { if (LS.get('kit-quality', '') === 'high') LS.set('kit-quality', 'auto'); }
  // v18 : nouvelle échelle de qualité (la définition ne descend plus sous la taille de l'écran) : on oublie l'ancien niveau
  if (MIGR !== '18') { LS.set('fw-perf-level', ''); LS.set('fw-perf-migr', '18'); }
  const Q = (() => { try { return new URLSearchParams(location.search).get('quality') || LS.get('kit-quality', 'auto'); } catch (e) { return 'auto'; } })();
  const AUTO = Q !== 'low' && Q !== 'high';
  const OFF = (() => { try { return new URLSearchParams(location.search).get('perf') === 'off'; } catch (e) { return false; } })();   // pour comparer

  const ANIM_FAR = 150, ANIM_NEAR = 130;      // m : au-delà, une animation en boucle avance par petits pas ; en deçà, normalement
  const SKIN_HIDE = 230;                      // m : au-delà, un personnage animé n'est plus dessiné
  // dpr : pixels calculés par pixel d'écran visés (sans dépasser ceux de l'écran) ; mp : plafond en millions de pixels ;
  // la définition ne descend jamais sous 1 pixel calculé par pixel d'écran. sharp : filtre de netteté ; aniso : textures de biais.
  const LEVELS = [
    //  nom             définition  plafond  occlusion  MSAA  FXAA  flou lumineux  cascades  ombres jusqu'à  1 image sur  netteté  biais
    { name: 'très haute', dpr: 2, mp: 4.2, ssao: 16, msaa: 4, fxaa: false, bloom: true, cascades: 3, shadowZ: 160, every: 1, shadows: true, sharp: 0.18, aniso: 16 },
    { name: 'haute', dpr: 1.75, mp: 3.2, ssao: 8, msaa: 2, fxaa: true, bloom: true, cascades: 3, shadowZ: 160, every: 1, shadows: true, sharp: 0.22, aniso: 8 },
    { name: 'moyenne', dpr: 1.5, mp: 2.4, ssao: 0, msaa: 1, fxaa: true, bloom: true, cascades: 2, shadowZ: 130, every: 1, shadows: true, sharp: 0.28, aniso: 8 },
    { name: 'basse', dpr: 1.3, mp: 1.8, ssao: 0, msaa: 1, fxaa: true, bloom: false, cascades: 2, shadowZ: 110, every: 2, shadows: true, sharp: 0.32, aniso: 4 },
    { name: 'économie', dpr: 1.1, mp: 1.4, ssao: 0, msaa: 1, fxaa: true, bloom: false, cascades: 2, shadowZ: 90, every: 2, shadows: false, sharp: 0.36, aniso: 4 },
  ];
  const TOP = LEVELS.length - 1;
  const DOWN_FPS = PHONE ? 27 : 40, UP_FPS = PHONE ? 50 : 57;

  let B = null, scene = null, engine = null, ready = false;
  let level = -1, levelAt = 0, trial = null, hold = false;
  const blockedUntil = new Array(LEVELS.length).fill(0);
  const fpsHist = [];
  const META = new WeakMap();
  const st = { paused: 0, resumed: 0, changes: [] };

  // ---------- 1) animations des personnages lointains ----------
  // Au-delà de 150 m, l'animation en boucle d'un personnage n'est plus jouée à chaque image mais 5 fois par seconde
  // (à cette distance il mesure quelques pixels : on ne voit pas la différence, il continue de marcher, courir, nager) ;
  // au-delà de 230 m, quand il n'est plus dessiné, elle s'arrête complètement. Elle reprend normalement dès qu'on s'approche.
  function anchorOf(g) {
    for (const ta of g.targetedAnimations) {
      let t = ta.target;
      if (!t) continue;
      if (t._linkedTransformNode) t = t._linkedTransformNode;
      if (typeof t.getAbsolutePosition === 'function' && typeof t.computeWorldMatrix === 'function') return t;
    }
    return null;
  }
  function animLOD(cp, dt) {
    const groups = scene.animationGroups;
    let paused = 0, stepped = 0;
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      let m = META.get(g);
      if (!m) { m = { node: anchorOf(g), paused: false, frame: 0 }; META.set(g, m); }
      if (!m.node || (m.node.isDisposed && m.node.isDisposed())) continue;
      if (playerNodes.has(m.node)) { if (m.paused) { g.restart(); m.paused = false; } continue; }
      if (m.paused) {
        if (!g.isStarted) { m.paused = false; continue; }          // le jeu l'a arrêtée entre-temps : on ne la relance pas
        if (g.isPlaying) { m.paused = false; continue; }           // le jeu l'a relancée lui-même
      } else if (!g.isPlaying || !g.loopAnimation) continue;       // seules les boucles (marche, attente, nage…) sont concernées
      const p = m.node.getAbsolutePosition();
      const d = Math.hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z);
      if (!m.paused && d > ANIM_FAR) {
        const ta = g.targetedAnimations[0], ra = ta && ta.animation && ta.animation.runtimeAnimations && ta.animation.runtimeAnimations[0];
        m.frame = ra ? ra.currentFrame : g.from;
        m.fps = (ta && ta.animation && ta.animation.framePerSecond) || 60;
        g.pause(); m.paused = true; st.paused++;
      } else if (m.paused && d < ANIM_NEAR) { g.restart(); m.paused = false; st.resumed++; }
      if (m.paused) {
        paused++;
        const len = g.to - g.from;
        if (d < SKIN_HIDE && len > 0 && (g.weight == null || g.weight < 0 || g.weight === 1)) {     // encore visible : elle avance par petits pas
          m.frame += dt * m.fps * (g.speedRatio || 1);
          if (m.frame > g.to) m.frame = g.from + ((m.frame - g.from) % len);
          try { g.goToFrame(m.frame); stepped++; } catch (e) { }
        }
      }
    }
    st.pausedNow = paused; st.steppedNow = stepped;
  }
  // ---------- 2) personnages qu'on ne peut pas voir ----------
  // Trop loin (plus de 230 m), ou franchement hors du champ de la caméra (derrière toi) : le personnage n'est pas dessiné
  // et son squelette n'est pas recalculé. Le test « hors champ » demande que DEUX repères (son bassin et sa boîte englobante)
  // soient tous deux hors de l'image, avec une bonne marge pour son ombre. Toi, tu es toujours dessiné.
  let skinned = [], inMain = false, playerSet = new Set(), cullOn = true, farOn = true;
  // toi : ton modèle (__game.player.model…) et la main de la vue à la première personne ne sont jamais touchés
  let playerNodes = new Set();
  function collect(v, out, depth) {
    if (!v || typeof v !== 'object' || depth > 3) return;
    if (typeof v.getChildMeshes === 'function' && typeof v.getDescendants === 'function') { out.add(v); for (const c of v.getDescendants(false)) out.add(c); return; }
    if (Array.isArray(v)) { for (let i = 0; i < Math.min(v.length, 60); i++) collect(v[i], out, depth + 1); return; }
    const proto = Object.getPrototypeOf(v);
    if (proto === Object.prototype || proto === null) for (const k of Object.keys(v)) collect(v[k], out, depth + 1);
  }
  function playerMeshes() {
    const out = new Set(), pl = window.__game && window.__game.player;
    if (!pl) return out;
    collect(pl.model, out, 0);
    for (const k of Object.keys(pl)) { const v = pl[k]; if (v && typeof v === 'object' && typeof v.getDescendants === 'function') collect(v, out, 0); }
    playerNodes = out;
    return out;
  }
  function boneAnchor(m) {
    const sk = m.skeleton; if (!sk || !sk.bones || !sk.bones.length) return null;
    const b = sk.bones[0];
    const n = b._linkedTransformNode || (b.getTransformNode && b.getTransformNode());
    return n && typeof n.getAbsolutePosition === 'function' ? n : null;
  }
  function skinScan(cp) {
    playerSet = playerMeshes();
    const list = [], ms = scene.meshes;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (!m.skeleton || m.isAnInstance) continue;
      if (playerSet.has(m)) { m._fwFar = false; m._fwOut = false; continue; }
      if (!m._fwAnchor || (m._fwAnchor.isDisposed && m._fwAnchor.isDisposed())) m._fwAnchor = boneAnchor(m) || m;
      const p = m._fwAnchor.getAbsolutePosition();
      m._fwFar = farOn && Math.hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z) > SKIN_HIDE;
      list.push(m);
    }
    skinned = list; st.skinned = list.length; st.far = list.filter(m => m._fwFar).length;
  }
  function sphereOut(planes, c, r) { for (let i = 0; i < planes.length; i++) if (planes[i].dotCoordinate(c) < -r) return true; return false; }
  function frameCull() {
    const planes = scene.frustumPlanes || scene._frustumPlanes;
    if (!planes || !planes.length) return;
    let out = 0;
    const cam = scene.activeCamera, cp = cam && (cam.globalPosition || cam.position);
    for (let i = 0; i < skinned.length; i++) {
      const m = skinned[i];
      if (m._fwFar || m.isDisposed()) { m._fwOut = false; continue; }
      const bs = m.getBoundingInfo().boundingSphere;
      const a = m._fwAnchor.getAbsolutePosition();
      // marge large (un bras qui dépasse au bord de l'écran ne doit jamais disparaître), plus large au loin
      const d = cp ? Math.hypot(a.x - cp.x, a.y - cp.y, a.z - cp.z) : 0;
      const r = Math.max(4, bs.radiusWorld * 2, d * 0.05);
      m._fwOut = cullOn && sphereOut(planes, a, r) && sphereOut(planes, bs.centerWorld, r);
      if (m._fwOut) out++;
    }
    st.outNow = out;
  }
  // ---------- 2 bis) les détails trop petits pour être vus ----------
  // Un objet du décor qui ne couvrirait que 1 à 3 pixels à l'écran (une vis de roue à 200 m, un barreau au bout de la ville)
  // n'est pas dessiné ce tour-ci ; il réapparaît dès qu'il redevient visible (avec une petite marge pour ne pas clignoter).
  // Les personnages, les objets répétés et tout ce qui est gros ne sont jamais concernés.
  const SIZE_PX = [1.6, 1.8, 2.2, 2.8, 3.4];   // rayon apparent minimal, en pixels, selon le niveau de qualité
  let sizeOn = true, sizeK2 = 0, sizeCam = null, sizeCulled = 0;
  function sizePrep() {
    const cam = scene.activeCamera; sizeCam = cam; sizeCulled = 0;
    if (!cam || cam.mode === 1) { sizeK2 = 0; return; }          // caméra orthographique : rien à faire
    const px = SIZE_PX[Math.max(0, level)] || 2;
    const k = engine.getRenderHeight() / 2 / Math.tan((cam.fov || 0.8) / 2) / px;
    sizeK2 = k * k;
  }
  function tiny(m, cam) {
    if (!sizeOn || !sizeK2 || cam !== sizeCam || m.skeleton || m.isAnInstance || m.alwaysSelectAsActiveMesh || m.thinInstanceCount > 0 || (m.instances && m.instances.length)) return false;
    let s = m._fwS;
    if (!s || !m.isWorldMatrixFrozen) {
      const bs = m.getBoundingInfo().boundingSphere, c = bs.centerWorld;
      s = m._fwS = { x: c.x, y: c.y, z: c.z, r: bs.radiusWorld };
    }
    if (s.r > 8 || playerSet.has(m)) return false;
    const cp = cam.globalPosition, dx = s.x - cp.x, dy = s.y - cp.y, dz = s.z - cp.z;
    const lim = m._fwTiny ? 0.69 : 1;                               // hystérésis : déjà caché → réapparaît seulement 20 % plus près
    const t = s.r * s.r * sizeK2 * lim < dx * dx + dy * dy + dz * dz;
    m._fwTiny = t; if (t) sizeCulled++;
    return t;
  }
  function installSelector() {
    const prev = scene.customLODSelector || null;
    scene.customLODSelector = (m, cam) => {
      if (m._fwFar) return null;
      if (inMain && m._fwOut) return null;
      if (inMain && tiny(m, cam)) return null;
      return prev ? prev(m, cam) : m.getLOD(cam);
    };
    scene.onBeforeActiveMeshesEvaluationObservable.add(() => { inMain = true; try { sizePrep(); frameCull(); } catch (e) { } });
    scene.onAfterActiveMeshesEvaluationObservable.add(() => { inMain = false; st.tinyNow = sizeCulled; });
  }
  // ---------- 4) les ombres : chaque cascade ne dessine que ce qui peut y projeter une ombre ----------
  // Les ombres du soleil sont calculées en 3 « cascades » (près, moyen, loin). Le moteur y dessinait les quelque 4 600 objets
  // qui font de l'ombre, chacun dans CHAQUE cascade, même ceux à des centaines de mètres hors de la zone couverte :
  // ~14 000 dessins par image rien que pour les ombres. Une cascade est une projection droite, le long des rayons du
  // soleil : un objet hors de ses quatre côtés ne peut rien y projeter. Chaque cascade ne reçoit donc que les objets qui la
  // touchent, et assez gros pour y laisser au moins un point d'ombre. Les ombres à l'écran sont les mêmes.
  let shadowOn = true, shadowMap = null;
  const shLists = [[], [], [], []], shStat = [0, 0, 0, 0];
  function installShadowCull() {
    const sg = B && B.shadow;
    if (!sg || !sg.getShadowMap || !sg.getCascadeTransformMatrix) return false;
    const map = sg.getShadowMap();
    if (!map) return false;
    if (map === shadowMap) return true;
    if (map.getCustomRenderList) return true;                      // quelqu'un d'autre s'en occupe déjà
    shadowMap = map;
    map.getCustomRenderList = (layer, list, len) => {
      if (!shadowOn || layer > 3) return null;
      const M = sg.getCascadeTransformMatrix(layer);
      if (!M) return null;
      const m = M.m;
      // les 4 côtés de la cascade (gauche, droite, bas, haut), tirés de sa matrice vue × projection
      const P = [m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12], m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12],
        m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13], m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]];
      for (let k = 0; k < 16; k += 4) { const l = Math.hypot(P[k], P[k + 1], P[k + 2]) || 1; P[k] /= l; P[k + 1] /= l; P[k + 2] /= l; P[k + 3] /= l; }
      const width = 2 / (Math.hypot(m[0], m[4], m[8]) || 1), size = (map.getSize && map.getSize().width) || 2048;
      const minR = 1.2 * width / size, margin = 1 + width * 0.03;     // au moins ~1 point d'ombre ; marge si la caméra bouge
      const out = shLists[layer]; out.length = 0;
      for (let i = 0; i < len; i++) {
        const mesh = list[i];
        if (!mesh) continue;
        if (mesh.thinInstanceCount > 0 || mesh.isAnInstance || (mesh.instances && mesh.instances.length)) { out.push(mesh); continue; }
        const bs = mesh.getBoundingInfo().boundingSphere;
        let c = bs.centerWorld, r = bs.radiusWorld;
        if (mesh.skeleton) {                                       // un personnage : sa boîte ne suit pas toujours l'animation,
          const an = mesh._fwAnchor;                               // on prend son bassin (os racine) avec une large marge (4 m) ;
          if (!an || an === mesh || (an.isDisposed && an.isDisposed())) { out.push(mesh); continue; }   // sans os repérable : gardé
          c = an.getAbsolutePosition(); r = Math.max(r, 4);
        } else if (r < minR) continue;
        const rr = r + margin;
        if (P[0] * c.x + P[1] * c.y + P[2] * c.z + P[3] < -rr || P[4] * c.x + P[5] * c.y + P[6] * c.z + P[7] < -rr ||
          P[8] * c.x + P[9] * c.y + P[10] * c.z + P[11] < -rr || P[12] * c.x + P[13] * c.y + P[14] * c.z + P[15] < -rr) continue;
        out.push(mesh);
      }
      shStat[layer] = out.length;
      return out;
    };
    return true;
  }

  // ---------- 3) qualité automatique ----------
  const pipe = (name) => { const ppm = scene.postProcessRenderPipelineManager; return ppm && ppm.supportedPipelines ? ppm.supportedPipelines.find(p => p._name === name) || null : null; };
  function camsOf(p) { return (p && (p._cameras || p.cameras)) ? (p._cameras || p.cameras).slice() : []; }
  let ssaoCams = null, ssaoOn = true;
  // pixels calculés par pixel d'écran : ceux visés par le niveau (pas plus que l'écran n'en a), réduits si l'image dépasse
  // le plafond de millions de pixels, mais jamais moins d'un par pixel d'écran (sinon l'image est agrandie, donc floue)
  function scaleOf(L) {
    const dev = devicePixelRatio || 1, cv = engine.getRenderingCanvas && engine.getRenderingCanvas();
    const w = (cv && cv.clientWidth) || innerWidth || 1, h = (cv && cv.clientHeight) || innerHeight || 1;
    let s = Math.min(dev, L.dpr);
    if (w * h * s * s > L.mp * 1e6) s = Math.sqrt(L.mp * 1e6 / (w * h));
    return Math.max(s, Math.min(dev, 1));
  }
  function setScale(L) {
    const want = 1 / scaleOf(L);
    if (Math.abs(engine.getHardwareScalingLevel() - want) > 1e-3) engine.setHardwareScalingLevel(want);
  }
  // textures vues de biais (le sol, les routes, les façades au loin) : filtrage anisotrope ; s'applique aussi aux textures
  // chargées plus tard (quartiers, véhicules achetés…)
  let anisoNow = 0;
  function anisoOne(t, v) {
    if (!t || t.isRenderTarget || t.isCube || t.is3D || t.is2DArray) return;
    if (t.anisotropicFilteringLevel !== v) t.anisotropicFilteringLevel = v;
  }
  function setAniso(n) {
    const caps = engine.getCaps ? engine.getCaps() : {};
    const v = Math.max(1, Math.min(n, caps.maxAnisotropy || 1, PHONE ? 8 : 16));
    if (v === anisoNow) return;
    anisoNow = v;
    for (const t of scene.textures) anisoOne(t, v);
  }
  function apply(n) {
    n = Math.max(0, Math.min(TOP, n));
    if (n === level) return;
    const L = LEVELS[n];
    try { setScale(L); } catch (e) { }
    try { setAniso(L.aniso); } catch (e) { }
    const ssao = pipe('ssao'), dp = pipe('pipeline');
    try {
      if (ssao) {
        if (!ssaoCams) ssaoCams = camsOf(ssao);
        const want = L.ssao > 0;
        if (want && ssao.samples !== L.ssao) ssao.samples = L.ssao;
        if (want !== ssaoOn && ssaoCams.length) {
          if (want) scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline('ssao', ssaoCams);
          else scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline('ssao', ssaoCams);
          ssaoOn = want;
        }
      }
    } catch (e) { }
    try {
      if (dp) {
        if (dp.samples !== L.msaa) dp.samples = L.msaa;
        if (dp.bloomEnabled !== L.bloom) dp.bloomEnabled = L.bloom;
        if (dp.fxaaEnabled !== L.fxaa) dp.fxaaEnabled = L.fxaa;          // avec 4 échantillons, le FXAA ne ferait qu'adoucir l'image
        if (dp.sharpen) { dp.sharpen.edgeAmount = L.sharp; dp.sharpen.colorAmount = 1; }
        if (dp.sharpenEnabled !== L.sharp > 0) dp.sharpenEnabled = L.sharp > 0;
      }
    } catch (e) { }
    const sg = B && B.shadow;
    try {
      if (sg) {
        const light = sg.getLight && sg.getLight();
        if (sg.numCascades !== L.cascades) sg.numCascades = L.cascades;
        if (sg.shadowMaxZ !== L.shadowZ) sg.shadowMaxZ = L.shadowZ;
        const map = sg.getShadowMap && sg.getShadowMap();
        if (map) map.refreshRate = L.every;
        if (light && light.shadowEnabled !== L.shadows) light.shadowEnabled = L.shadows;
      }
    } catch (e) { }
    st.changes.push({ t: Math.round(performance.now() / 1000), from: level, to: n });
    if (st.changes.length > 30) st.changes.shift();
    level = n; levelAt = performance.now(); fpsHist.length = 0;
  }
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  function playing() {
    if (document.hidden) return false;
    const cs = document.getElementById('charsel'), pz = document.getElementById('pause'), ld = document.getElementById('loading');
    if (cs && !cs.hidden) return false;
    if (pz && !pz.hidden) return false;
    if (ld && !ld.hidden && getComputedStyle(ld).display !== 'none') return false;
    return true;
  }
  function govern() {
    if (!AUTO || hold || !playing()) { fpsHist.length = 0; return; }
    const now = performance.now();
    if (now - levelAt < 3500) return;                          // laisser l'image se stabiliser après un changement
    fpsHist.push(engine.getFps());
    if (fpsHist.length > 30) fpsHist.shift();
    const last4 = fpsHist.slice(-4), m4 = median(last4);
    if (trial && now - trial.at < 9000 && fpsHist.length >= 3 && median(fpsHist.slice(-3)) < DOWN_FPS + 4) {
      blockedUntil[trial.to] = now + 300000;                   // ce niveau est trop lourd ici : on n'y retourne pas avant 5 min
      const back = trial.from; trial = null; apply(back); save(); return;
    }
    if (trial && now - trial.at >= 9000) trial = null;
    if (last4.length >= 4 && m4 < DOWN_FPS && level < TOP) { blockedUntil[level] = now + 120000; apply(level + 1); save(); return; }
    if (fpsHist.length >= 20 && median(fpsHist.slice(-20)) >= UP_FPS && level > 0 && now > blockedUntil[level - 1]) {
      trial = { from: level, to: level - 1, at: now };
      apply(level - 1);
    }
  }
  function save() { LS.set('fw-perf-level', String(level)); }

  function start() {
    B = window.__kitB; scene = B.scene; engine = scene.getEngine(); ready = true;
    if (AUTO) {
      const saved = parseInt(LS.get('fw-perf-level', ''), 10);
      apply(Number.isFinite(saved) ? Math.max(0, Math.min(TOP, saved)) : (PHONE ? 2 : 1));
      levelAt = performance.now() + 4000;                      // le départ (chargement des quartiers) n'est pas représentatif
    } else if (Q === 'high') apply(0);                          // « Haute » : tout au maximum, net, sans réglage automatique
    if (level >= 0) {
      // les textures chargées plus tard (quartiers, véhicules…) reçoivent le même filtrage ; la définition suit la taille de l'écran
      scene.onNewTextureAddedObservable.add(t => { if (anisoNow > 1) setTimeout(() => { try { anisoOne(t, anisoNow); } catch (e) { } }, 0); });
      // tout de suite, dans le même événement que le moteur : l'image suivante a déjà la bonne définition
      addEventListener('resize', () => { try { if (level >= 0) setScale(LEVELS[level]); } catch (e) { } });
    }
    installSelector();
    if (!/[?&]shcull=off/.test(location.search)) { installShadowCull(); setInterval(() => { try { installShadowCull(); } catch (e) { } }, 3000); }
    if (/[?&]sizecull=off/.test(location.search)) sizeOn = false;
    let k = 0, last = performance.now();
    setInterval(() => {
      if (!ready || !scene.activeCamera) return;
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
      const cp = scene.activeCamera.globalPosition;
      if (k++ % 2 === 0) try { skinScan(cp); } catch (e) { }
      try { animLOD(cp, dt); } catch (e) { }
    }, 200);
    setInterval(() => { try { govern(); } catch (e) { } }, 1000);
  }
  const wait = setInterval(() => {
    if (window.__kitB && window.__kitB.scene && window.__game && window.__game.scene) { clearInterval(wait); if (!OFF) start(); }
  }, 500);

  window.__fwPerf = {
    get auto() { return AUTO; },
    get level() { return level; },
    label() { return AUTO && level >= 0 ? LEVELS[level].name : ''; },
    stats() { const dp = scene && pipe('pipeline'); return Object.assign({ quality: Q, auto: AUTO, level, levelName: level >= 0 ? LEVELS[level].name : '', fps: engine ? +engine.getFps().toFixed(1) : 0, scaling: engine ? engine.getHardwareScalingLevel() : 0, pxPerCss: engine ? +(1 / engine.getHardwareScalingLevel()).toFixed(3) : 0, render: engine ? [engine.getRenderWidth(), engine.getRenderHeight()] : null, aniso: anisoNow, sharpen: dp ? !!dp.sharpenEnabled && +dp.sharpen.edgeAmount.toFixed(2) : null, fxaa: dp ? !!dp.fxaaEnabled : null, msaa: dp ? dp.samples : null, hist: fpsHist.slice(-6).map(Math.round), shadowLists: shStat.slice(), shadowCull: !!shadowMap && shadowOn, sizeCull: sizeOn }, st); },
    test: { meta: g => META.get(g), setLevel(n) { trial = null; apply(n); }, set hold(v) { hold = !!v; }, govern, scan: () => skinScan(scene.activeCamera.globalPosition), get skinned() { return skinned; }, get playerSet() { return playerSet; }, get playerNodes() { return playerNodes; }, set cull(v) { cullOn = !!v; }, set far(v) { farOn = !!v; skinScan(scene.activeCamera.globalPosition); }, set shadowCull(v) { shadowOn = !!v; }, set sizeCull(v) { sizeOn = !!v; } },
  };
})();
