/* Monde Fusion : la vie dans le monde.
   Les personnages et les animaux de tous les jeux habitent leur quartier du monde :
   - Palmera : ses passants (blond, pilote, sweat) et ceux de la ville, avec ses deux chiens (husky, shiba) ;
   - Néo Cité : son habitant et des gens de la ville ;
   - Port Ardent et l'île des Jeux : des passants ;
   - les terrains de foot (FC 2027 / Foot Arena, Foot 4D, stade Roblox FC27) : les joueurs des jeux de foot,
     X Bot contre l'équipe du personnage 38, gardiens compris ;
   - l'octogone de Fusion Fighters : deux combattants.
   Les passants marchent sur le sol du monde (chemins trouvés avec les collisions), s'arrêtent quand on vient
   près d'eux et tombent si une voiture les touche, puis se relèvent. Ils traversent la rue aux passages piétons :
   au petit bonhomme vert au grand carrefour, ailleurs quand les voitures s'arrêtent pour eux. Tout est créé seulement près du joueur
   et retiré quand il s'éloigne. Animations : celles des jeux (clips de Palmera / Néo Cité, mouvements des jeux de
   foot, animations des chiens). */
(function () {
  'use strict';
  if (window.__fwLife) return;
  const ROOT = new URL('../', document.currentScript.src).href;
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const FC = 'fusion/fc/';
  const FCM = {   // modèles et mouvements des jeux de foot
    xbot: FC + 'mdl-xbot-a342976f3e.js', ch38: FC + 'mdl-ch38-461e0c6fdb.js',
    idle: FC + 'mdl-idle-847164dcee.js', jog: FC + 'mdl-jog-04bd855f11.js', gkIdle: FC + 'mdl-gkIdle-71ea226117.js',
    win: FC + 'mdl-win-d47cf06071.js',
    // pour les matchs : courir, tirer, passer, remise en jeu, et le gardien (plongeons, arrêt, relance)
    run: FC + 'mdl-run-48761334c8.js', kick: FC + 'mdl-kick-a5de2c5abe.js', pass: FC + 'mdl-pass-06e8bdc0cb.js',
    throwIn: FC + 'mdl-throwIn-2484aa0b57.js', diveL: FC + 'mdl-diveL-f127c719c6.js', diveR: FC + 'mdl-diveR-46e6894e10.js',
    catch: FC + 'mdl-catch-0c021f451c.js', throw: FC + 'mdl-throw-5ee8a256b8.js',
  };
  const KIT = n => 'kj/characters_' + n + '.json';
  const PAL = n => 'fusion/life/' + n + '.json';
  const NEO = 'neo-cite/assets/human.json';
  const CLIPS = 'neo-cite/assets/anims.json';      // les mêmes clips servent à Palmera et à Néo Cité
  const CLIPS27 = 'fc27/anims/clips.json';         // FC27 : danse, applaudissements, victoire, tête, penalty, plongeons…
  const BALLS = 'fc27/balls.json';                 // les cinq ballons de FC27

  // les quartiers et leurs habitants ; c : centre, r : rayon des promenades, act : distance d'apparition
  const half = a => PHONE ? a.slice(0, Math.ceil(a.length / 2)) : a;
  const POPS = [
    { id: 'palmera', c: [1110, -128], r: 125, act: 230, walkers: half([PAL('pnj_blond'), PAL('pnj_pilote'), PAL('pnj_pull'), KIT('adam'), KIT('james'), KIT('pnj_femme'), KIT('pnj_agent'), PAL('pnj_pull')]), dogs: [PAL('dog_husky'), PAL('dog_shibainu')] },
    { id: 'neo', c: [0, -445], r: 105, act: 210, ball: 'brazu', walkers: half([NEO, NEO, NEO, KIT('lucia'), KIT('pnj_soldat'), KIT('police_swat')]), dogs: [] },
    { id: 'port', c: [-760, 0], r: 105, act: 210, walkers: half([KIT('pnj_soldat'), KIT('pnj_agent'), KIT('james'), KIT('pnj_femme'), KIT('adam')]), dogs: [PAL('dog_husky')] },
    { id: 'ile', c: [700, 140], r: 110, act: 200, ball: 'euro', walkers: half([KIT('lucia'), PAL('pnj_blond'), PAL('pnj_pilote'), NEO]), dogs: [PAL('dog_shibainu')] },
    { id: 'fc2027', c: [640, 300], act: 190, ball: 'etoiles', team: { size: PHONE ? 6 : 11, half: 50, width: 31 } },
    { id: 'foot4d', c: [600, 131], act: 150, ball: 'classique', team: { size: PHONE ? 3 : 5, half: 20, width: 11 } },
    { id: 'roblox', c: [920, 320], act: 170, ball: 'jabu', team: { size: PHONE ? 4 : 7, half: 46, width: 28 } },
    { id: 'octogone', c: [700, 125], act: 130, fighters: [KIT('ninja'), KIT('james')] },
    // à l'arrivée de Palmera Réel : James, le héros du jeu d'origine, attend là (son modèle exporté avec le décor était figé en T)
    { id: 'palmera-arrivee', c: [1517, 0], act: 170, r: 10, standers: [{ url: KIT('james'), x: 1519.4, z: 0.9, look: [1517, -1.5] }] },
    { id: 'palmera-boutique', c: [1274.2, -62.2], act: 170, r: 10, standers: [{ url: KIT('pnj_femme'), x: 1274.2, z: -62.2, h: 1.72, look: 'open' }] },
    // les habitants de Palmera qui étaient figés en T dans le décor : chacun à sa place, la même personne, animée
    { id: 'palmera-gens-1', c: [1227, -26.4], act: 150, r: 26, standers: [{ url: PAL('pnj_pilote'), x: 1238.8, z: -44.64, h: 1.80, look: 'open' }, { url: PAL('pnj_pilote'), x: 1219.2, z: -15.55, h: 1.80, look: 'open' }, { url: PAL('pnj_pilote'), x: 1219.19, z: -29.91, h: 1.80, look: 'open' }, { url: PAL('pnj_pilote'), x: 1238.8, z: -23.59, h: 1.80, look: 'open' }, { url: KIT('adam'), x: 1219.18, z: -18.45, h: 1.71, look: 'open' }] },
    { id: 'palmera-gens-2', c: [1291.2, -53.2], act: 150, r: 8, standers: [{ url: PAL('pnj_pilote'), x: 1291.2, z: -53.24, h: 1.80, look: 'open' }] },
    { id: 'palmera-gens-3', c: [1208.8, 79.6], act: 150, r: 57, standers: [{ url: PAL('pnj_pull'), x: 1219.2, z: 89.24, h: 1.76, look: 'open' }, { url: PAL('pnj_pilote'), x: 1219.2, z: 117.52, h: 1.80, look: 'open' }, { url: KIT('pnj_femme'), x: 1214.38, z: 62.18, h: 1.76, look: 'open' }, { url: PAL('pnj_blond'), x: 1203.79, z: 62.22, h: 1.75, look: 'open' }, { url: PAL('pnj_blond'), x: 1183.55, z: 62.19, h: 1.75, look: 'open' }, { url: PAL('pnj_pull'), x: 1219.19, z: 49.87, h: 1.76, look: 'open' }, { url: PAL('pnj_pull'), x: 1191.5, z: 62.21, h: 1.76, look: 'open' }, { url: PAL('pnj_pull'), x: 1219.19, z: 131.36, h: 1.76, look: 'open' }] },
    { id: 'palmera-gens-4', c: [1178.8, 0], act: 150, r: 17, standers: [{ url: PAL('pnj_pull'), x: 1171.57, z: -9.79, h: 1.76, look: 'open' }, { url: KIT('pnj_femme'), x: 1186.03, z: 9.79, h: 1.76, look: 'open' }] },
    { id: 'palmera-gens-5', c: [1282.5, 6.8], act: 150, r: 27, standers: [{ url: PAL('pnj_pull'), x: 1282.88, z: 9.81, h: 1.76, look: 'open' }, { url: KIT('adam'), x: 1291.18, z: 17.31, h: 1.71, look: 'open' }, { url: KIT('pnj_femme'), x: 1288.2, z: 9.8, h: 1.76, look: 'open' }, { url: KIT('pnj_femme'), x: 1267.83, z: -9.79, h: 1.76, look: 'open' }] },
    { id: 'palmera-gens-6', c: [1186, 133.4], act: 150, r: 24, standers: [{ url: PAL('pnj_blond'), x: 1194.83, z: 134.22, h: 1.75, look: 'open' }, { url: KIT('pnj_femme'), x: 1196.28, z: 134.21, h: 1.76, look: 'open' }, { url: KIT('pnj_femme'), x: 1166.81, z: 131.68, h: 1.76, look: 'open' }] },
    { id: 'palmera-gens-7', c: [1291.2, 105.2], act: 150, r: 15, standers: [{ url: PAL('pnj_blond'), x: 1291.22, z: 116.18, h: 1.75, look: 'open' }, { url: PAL('pnj_pilote'), x: 1291.2, z: 94.31, h: 1.80, look: 'open' }] },
    { id: 'palmera-gens-8', c: [1219.2, 21.4], act: 150, r: 8, standers: [{ url: PAL('pnj_pilote'), x: 1219.19, z: 21.44, h: 1.80, look: 'open' }] },
  ];

  let B = null, scene = null, V = null, W = null;    // W : aides du monde (tuiles, niveau de la mer)
  const models = {};
  let clipsP = null, clips = null;
  let uid = 0, last = 0, lastPos = null, speed = 0, frame = 0, carHits = 0;    // carHits : passants renversés en voiture
  const norm = n => String(n || '').replace(/^fwL\d+_/, '').replace(/^.*?mixamorig\d*:?/i, '');
  const rand = (() => { let s = 4242; return () => (s = s * 16807 % 2147483647) / 2147483647; })();

  /* ------------------------------------------------------------ chargement des modèles --- */
  function load(url) {
    if (!models[url]) models[url] = (async () => {
      if (url.indexOf(FC) === 0) {
        const txt = await (await fetch(ROOT + url)).text();
        const m = txt.match(/s\.text="([A-Za-z0-9+/=]+)"/);
        if (!m) throw new Error('modèle introuvable ' + url);
        const raw = atob(m[1]), bin = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
        return B.sA(bin, scene, { pluginExtension: '.glb', name: url });
      }
      const json = await (await fetch(ROOT + url)).json();
      return B.sA(B.AG(json), scene, { pluginExtension: '.glb', name: url, rootUrl: ROOT + url.replace(/[^/]*$/, '') });
    })();
    return models[url];
  }
  const sets = {};
  function loadSet(url) {
    if (!sets[url]) sets[url] = fetch(ROOT + url).then(r => r.json()).then(d => {
      const out = {};
      for (const name in d) {
        const c = d[name];
        if (!c || !c.tracks) continue;
        const tracks = [];
        for (const t of c.tracks) {
          const dot = t.name.lastIndexOf('.'), bone = norm(t.name.slice(0, dot)), prop = t.name.slice(dot + 1);
          if (prop === 'quaternion') tracks.push({ bone, q: true, times: Float32Array.from(t.times), values: Float32Array.from(t.values) });
          else if (prop === 'position' && bone === 'Hips') tracks.push({ bone, q: false, times: Float32Array.from(t.times), values: Float32Array.from(t.values) });
        }
        out[name] = { duration: c.duration, tracks };
      }
      return out;
    });
    return sets[url];
  }
  function loadClips() {
    if (!clipsP) clipsP = loadSet(CLIPS).then(c => (clips = c));
    return clipsP;
  }
  // assis (tables de jeu, machines à sous, salons) : la pose assise du kit (« SeatedIdle », celle du joueur au volant),
  // recopiée au format des clips de la vie ; les hanches ramenées à l'échelle des clips de Néo Cité (0,991 debout)
  let seatClip = null;
  function sitClip() {
    if (seatClip || !scene) return seatClip;
    const gs = scene.animationGroups, g = gs.find(a => a.name === 'SeatedIdle' && a.targetedAnimations.length > 20);
    if (!g) return null;
    const idle = gs.find(a => a.name === 'Idle' && a.targetedAnimations.length > 20);
    const hp = idle && idle.targetedAnimations.find(t => norm(t.target && t.target.name) === 'Hips' && t.animation.targetProperty === 'position');
    const rest = hp && hp.animation.getKeys().length ? hp.animation.getKeys()[0].value.y || 0.9727 : 0.9727;
    const tracks = []; let dur = 0;
    for (const ta of g.targetedAnimations) {
      const an = ta.animation, keys = an.getKeys(), fps = an.framePerSecond || 60, bone = norm(ta.target && ta.target.name), prop = an.targetProperty;
      if (!keys.length || !(prop === 'rotationQuaternion' || (prop === 'position' && bone === 'Hips'))) continue;
      const q = prop === 'rotationQuaternion', times = new Float32Array(keys.length), values = new Float32Array(keys.length * (q ? 4 : 3));
      keys.forEach((k, i) => { times[i] = k.frame / fps; const v = k.value; if (q) values.set([v.x, v.y, v.z, v.w], i * 4); else values.set([v.x, v.y * 0.991 / rest, v.z], i * 3); });
      tracks.push({ bone, q, times, values }); dur = Math.max(dur, times[keys.length - 1]);
    }
    return (seatClip = { duration: dur || 1, tracks, loop: true });
  }
  function sitDown(p) {
    const c = sitClip(); if (!c) return false;
    p.clip = c; p.t = rand() * c.duration; p.sitting = true; p.anim = 'sit';
    return true;
  }
  function standUp(p) {
    if (!p.sitting) return;
    p.sitting = false; p.clip = null; p.anim = null;
    const hips = p.nodes.get('Hips'); if (hips && p.hipsY) hips.position.y = p.hipsY;
  }

  /* ------------------------------------------------------------ une personne ------------- */
  function spawn(cont, height) {
    const id = ++uid;
    const ent = cont.instantiateModelsToScene(n => 'fwL' + id + '_' + n, false, { doNotInstantiate: true });
    const holder = new B.Li('fwLife' + id, scene), inner = new B.Li('fwLifeIn' + id, scene);
    inner.parent = holder;
    for (const r of ent.rootNodes) r.parent = inner;
    for (const g of ent.animationGroups) g.stop();
    inner.computeWorldMatrix(true);
    const bb = inner.getHierarchyBoundingVectors(true), h = bb.max.y - bb.min.y;
    const s = h > 0.05 && h < 1000 ? height / h : 1;
    inner.scaling.setAll(s);
    inner.position.y = -bb.min.y * s;
    const nodes = new Map();
    for (const n of inner.getDescendants(false)) { const k = norm(n.name); if (k && !nodes.has(k)) nodes.set(k, n); }
    const meshes = inner.getChildMeshes(false);
    for (const m of meshes) {
      m.isPickable = false; m.receiveShadows = false;
      if (m.material && m.material.maxSimultaneousLights > 4) m.material.maxSimultaneousLights = 4;
      try { if (B.shadow && B.shadow.addShadowCaster && !PHONE) B.shadow.addShadowCaster(m, false); } catch (e) {}
    }
    const hips = nodes.get('Hips');
    return { id, holder, inner, nodes, meshes, groups: ent.animationGroups, skeletons: ent.skeletons, hipsY: hips ? hips.position.y : 0, anim: null, t: 0 };
  }
  function dispose(p) {
    if (!p) return;
    try {
      if (p.play) p.play.stop();
      for (const g of p.own || []) g.dispose();
      for (const g of p.groups) g.dispose();
      for (const m of p.meshes) { try { if (B.shadow && B.shadow.removeShadowCaster) B.shadow.removeShadowCaster(m, false); } catch (e) {} }
      p.holder.dispose(false, false);          // matériaux et textures partagés avec le modèle chargé : on les garde
      for (const s of p.skeletons) s.dispose();
    } catch (e) { console.warn('fusion: life dispose', e); }
  }

  // clips de Palmera / Néo Cité, appliqués os par os (rotations, et la hauteur des hanches)
  function pose(p, clip, t) {
    for (const tr of clip.tracks) {
      const node = p.nodes.get(tr.bone);
      if (!node) continue;
      const T = tr.times, n = T.length;
      let i;
      if (t <= T[0]) i = 0; else if (t >= T[n - 1]) i = n - 1;
      else { let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; } i = lo; }
      const j = i + 1 < n ? i + 1 : i, f = j > i ? (t - T[i]) / (T[j] - T[i]) : 0, v = tr.values;
      if (tr.q) {
        const q = node.rotationQuaternion;
        if (!q) continue;
        const a = i * 4, b = j * 4;
        let bx = v[b], by = v[b + 1], bz = v[b + 2], bw = v[b + 3];
        if (v[a] * bx + v[a + 1] * by + v[a + 2] * bz + v[a + 3] * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
        const x = v[a] + (bx - v[a]) * f, y = v[a + 1] + (by - v[a + 1]) * f, z = v[a + 2] + (bz - v[a + 2]) * f, w = v[a + 3] + (bw - v[a + 3]) * f;
        const l = Math.hypot(x, y, z, w) || 1;
        q.set(x / l, y / l, z / l, w / l);
      } else if (p.hipsY) {
        const y = v[i * 3 + 1] + (v[j * 3 + 1] - v[i * 3 + 1]) * f;
        node.position.y = p.hipsY * y / 0.991;
      }
    }
  }
  // mouvements des jeux de foot et des chiens : groupes d'animation Babylon, recopiés sur cette personne
  function retarget(src, p, name) {
    const G = src.constructor, g = new G('fwL' + p.id + '_' + name, scene);
    for (const ta of src.targetedAnimations) {
      if (ta.animation.targetProperty !== 'rotationQuaternion') continue;
      const tgt = p.nodes.get(norm(ta.target && ta.target.name));
      if (tgt) g.addTargetedAnimation(ta.animation, tgt);
    }
    (p.own = p.own || []).push(g);
    return g;
  }
  function playGroup(p, g, loop, speedRatio) {
    if (p.play === g) return;
    if (p.play) p.play.stop();
    p.play = g;
    if (g) g.start(loop !== false, speedRatio || 1, g.from, g.to);
  }
  function setAnim(p, name) {
    if (p.anim === name) return;
    p.anim = name; p.t = p.kind === 'human' && (name === 'idle' || name === 'walk') ? rand() * 2 : 0;
    if (p.kind === 'dog') {
      const nm = { walk: 'Walk', sit: 'Eating', run: 'Gallop', hit: 'Idle_HitReact1' }[name] || 'Idle';
      const g = p.groups.find(x => new RegExp('_' + nm + '$').test(x.name)) || null;
      playGroup(p, g, name !== 'hit', name === 'walk' ? 1.1 : 1);
    } else if (p.kind === 'fc') playGroup(p, p.fc[name] || p.fc.idle, true, name === 'jog' ? 1.05 : 1);
  }

  /* ------------------------------------------------------------ le sol et les chemins ---- */
  function ground(x, z) {
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    if (!pe || !pe.raycast) return null;
    const r = pe.raycast(new V(x, 60, z), new V(x, -45, z));
    return r && r.hasHit ? r.hitPointWorld.y : null;
  }
  function clear(ax, az, bx, bz, y) {
    const pe = scene.getPhysicsEngine();
    for (const h of [0.45, 1.3]) { const r = pe.raycast(new V(ax, y + h, az), new V(bx, y + h, bz)); if (r && r.hasHit) return false; }
    return true;
  }
  // le côté le plus dégagé autour d'un point (une personne qui attend regarde la rue, pas le mur)
  function openSide(x, y, z) {
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine(), N = 16, d = [];
    if (!pe || !pe.raycast) return 0;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, r = pe.raycast(new V(x, y + 1.3, z), new V(x + Math.sin(a) * 25, y + 1.3, z + Math.cos(a) * 25));
      d.push(r && r.hasHit ? Math.hypot(r.hitPointWorld.x - x, r.hitPointWorld.z - z) : 25);
    }
    let best = 0, bv = -1;
    for (let i = 0; i < N; i++) { const v = d[i] * 2 + d[(i + 1) % N] + d[(i + N - 1) % N]; if (v > bv) { bv = v; best = i; } }
    return best / N * Math.PI * 2;
  }
  const okY = y => y != null && y > W.LEVEL + 0.12 && y < 1.8;
  // la Base Omega (stand de tir, zone de guerre) est interdite aux passants ; et comme dans la vraie vie, on ne se
  // promène pas sur la chaussée (au milieu d'une rue, sur un pont) : les passants marchent sur les trottoirs, les places,
  // les parcs, les plages (ils ne traversent qu'en fuyant un danger)
  let ROADS = null, roadsN = -1;
  function onRoad(x, z) {
    const rs = B && B.ar && B.ar.roads; if (!rs || !rs.length) return false;
    if (rs.length !== roadsN) { roadsN = rs.length; ROADS = rs.map(r => [Math.min(r[0], r[2]) + 0.3, Math.min(r[1], r[3]) + 0.3, Math.max(r[0], r[2]) - 0.3, Math.max(r[1], r[3]) - 0.3]); }
    for (const r of ROADS) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return true;
    return false;
  }
  const noWalk = (x, z) => !!(window.__fwOmega && window.__fwOmega.noWalk && window.__fwOmega.noWalk(x, z)) || !!(window.__fwScarab && window.__fwScarab.noWalk && window.__fwScarab.noWalk(x, z)) || onRoad(x, z);
  // la navigation Recast (fusion/nav.js), quand le quartier autour de ce point est prêt ; sinon les lignes droites d'avant
  const navAt = (x, z) => { const N = window.__fwNav; return N && N.on && N.has(x, z) ? N : null; };
  const navEnv = { ground, okY: y => okY(y), clear: (ax, az, bx, bz, y) => clear(ax, az, bx, bz, y), noWalk: (x, z) => noWalk(x, z) || busyAt(x, z), areaLoaded: (x, z, r) => areaLoaded(x, z, r) };
  function makePath(cx, cz, r) {
    if (navAt(cx, cz)) for (let t = 0; t < 8; t++) {
      const x = cx + (rand() * 2 - 1) * r, z = cz + (rand() * 2 - 1) * r, y = ground(x, z), N = navAt(x, z);
      if (!N || !okY(y) || noWalk(x, z)) continue;
      const w = N.wander([x, y, z], null, null);
      if (w) return w;
    }
    for (let tries = 0; tries < 40; tries++) {
      const x = cx + (rand() * 2 - 1) * r, z = cz + (rand() * 2 - 1) * r, y0 = ground(x, z);
      if (!okY(y0) || noWalk(x, z)) continue;
      const ang = rand() * Math.PI * 2, dx = Math.sin(ang), dz = Math.cos(ang), pts = [[x, y0, z]];
      for (let s = 1; s <= 22; s++) {
        const nx = x + dx * 2 * s, nz = z + dz * 2 * s, ny = ground(nx, nz), lp = pts[pts.length - 1];
        if (!okY(ny) || noWalk(nx, nz) || Math.abs(ny - lp[1]) > 0.32 || !clear(lp[0], lp[2], nx, nz, Math.max(ny, lp[1]))) break;
        pts.push([nx, ny, nz]);
      }
      if (pts.length >= 7) return pts;
    }
    return null;
  }
  function areaLoaded(cx, cz, r) {
    const ts = W.tiles();
    return ts.filter(t => t.rect[0] < cx + r && t.rect[2] > cx - r && t.rect[1] < cz + r && t.rect[3] > cz - r).every(t => t.state === 'in');
  }

  /* ------------------------------------------------------------ la foule, partout -------- */
  // Comme dans la vraie vie : du monde partout où l'on va (rues, trottoirs, places, parcs, plages, l'île), pas seulement
  // dans les quartiers des jeux. La foule suit le joueur : un passant resté loin derrière revient marcher plus loin,
  // hors de sa vue ; au bout d'une rue, il tourne au coin ou continue tout droit. Moins de monde la nuit et sous la pluie.
  const LOWQ = (() => { try { return (new URLSearchParams(location.search).get('quality') || localStorage.getItem('kit-quality') || 'high') === 'low'; } catch (e) { return false; } })();
  const CROWD_MODELS = [KIT('james'), PAL('pnj_blond'), KIT('pnj_femme'), KIT('pnj_agent'), PAL('pnj_pull'), PAL('pnj_pilote'), KIT('adam')];
  const CROWD_MAX = PHONE ? 10 : LOWQ ? 18 : 28;
  const CROWD_FAR = PHONE ? 120 : 165;                   // plus loin : il revient ailleurs
  const BUSY = [[640, 300, 57, 39], [600, 131, 32, 28], [920, 320, 57, 39], [700, 125, 10, 10]];   // terrains de foot, octogone
  const busyAt = (x, z) => BUSY.some(b => Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[3]);
  const CROWD = { id: 'foule', c: [0, 0], act: 1e12, state: 'on', people: [], next: 0, loading: false, ci: 0, fail: 0 };
  function crowdWanted() {
    let k = 1;
    try {
      const O = window.__fwOmega, per = O && O.period, w = O && O.weather;
      if (per === 2) k *= 0.45; else if (per === 1) k *= 0.8;
      if (w === 'rain') k *= 0.6;
    } catch (e) {}
    return Math.max(3, Math.round(CROWD_MAX * k));
  }
  // un chemin pour un passant : entre 26 et 130 m du joueur, jamais juste devant ses yeux
  function crowdPath(pos, fx, fz) {
    for (let t = 0; t < 6; t++) {
      const a = rand() * Math.PI * 2, r = 26 + rand() * (PHONE ? 70 : 104), sx = Math.sin(a), sz = Math.cos(a);
      if (sx * fx + sz * fz > 0.45 && r < 80) continue;
      const x = pos.x + sx * r, z = pos.z + sz * r;
      if (noWalk(x, z) || busyAt(x, z) || !areaLoaded(x, z, 12)) continue;
      const path = makePath(x, z, 4);
      if (path && !path.some(q => busyAt(q[0], q[2]) || noWalk(q[0], q[2]))) return path;
    }
    return null;
  }
  function crowdPlace(p, path) {
    p.xg = null; if (p.speed0) { p.speed = p.speed0; p.speed0 = 0; }
    if (p.ag) window.__fwNav.release(p);
    p.ox = p.oz = 0; p.stuckT = 0;
    p.path = path; p.s = rand() * (path.length - 1); p.dir = rand() < 0.5 ? 1 : -1;
    p.state = 'walk'; p.timer = 0; p.parked = false; p.anim = null; setAnim(p, 'walk');
    p.holder.setEnabled(true); placeNow(p);
  }
  async function crowdAdd(path) {
    CROWD.loading = true;
    try {
      const url = CROWD_MODELS[CROWD.ci++ % CROWD_MODELS.length];
      await loadClips();
      const p = spawn(await load(url), 1.66 + rand() * 0.2);
      p.kind = 'human'; p.roam = true; p.speed = 1.1 + rand() * 0.4;
      crowdPlace(p, path);
      CROWD.people.push(p);
    } catch (e) { if (CROWD.fail++ < 3) console.warn('fusion: foule', e); }
    CROWD.loading = false;
  }
  function park(p) { p.parked = true; p.holder.setEnabled(false); if (p.play) p.play.pause(); }
  function crowdTick(now, pos) {
    if (now < CROWD.next || CROWD.fail > 6) return;
    CROWD.next = now + 300;
    const cam = scene.activeCamera, f = cam ? cam.getForwardRay(1).direction : new V(0, 0, 1), fl = Math.hypot(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl;
    const want = crowdWanted();
    const seen = p => { const dx = p.holder.position.x - pos.x, dz = p.holder.position.z - pos.z, d = Math.hypot(dx, dz) || 1; return d < 30 || (d < 110 && (dx * fx + dz * fz) / d > 0.35); };
    let active = 0;
    for (const p of CROWD.people) {
      if (p.parked) continue;
      if (Math.hypot(p.holder.position.x - pos.x, p.holder.position.z - pos.z) > CROWD_FAR) { park(p); continue; }
      active++;
    }
    if (active > want) {                       // la nuit tombe, il pleut : ceux qu'on ne voit pas rentrent chez eux
      for (const p of CROWD.people) { if (active <= want) break; if (!p.parked && !seen(p)) { park(p); active--; } }
      return;
    }
    // il manque du monde : un ou plusieurs de plus (plus vite quand on arrive quelque part)
    for (let n = active < want / 2 ? 3 : 1; n > 0 && active < want; n--) {
      const path = crowdPath(pos, fx, fz);
      if (!path) return;
      const free = CROWD.people.find(p => p.parked);
      if (free) { crowdPlace(free, path); active++; }
      else if (CROWD.people.length < CROWD_MAX && !CROWD.loading) { crowdAdd(path); return; }
      else return;
    }
  }
  // au bout de sa rue, le passant de la foule continue : tout droit, à gauche, à droite… sinon il fait demi-tour
  function contPath(end, h0) {
    const N = navAt(end[0], end[2]), w = N && N.wander(end, h0, null);
    if (w) return w;
    const side = rand() < 0.5 ? 1 : -1;
    const turns = rand() < 0.4 ? [1.57 * side, -1.57 * side, 0, 0.6 * side, -0.6 * side] : [0, 0.5 * side, 1.57 * side, -1.57 * side, -0.5 * side];
    for (const t of turns) {
      const a = h0 + t, dx = Math.sin(a), dz = Math.cos(a), pts = [end.slice()];
      for (let k = 1; k <= 18; k++) {
        const lp = pts[pts.length - 1], nx = end[0] + dx * 2 * k, nz = end[2] + dz * 2 * k, ny = ground(nx, nz);
        if (!okY(ny) || noWalk(nx, nz) || busyAt(nx, nz) || Math.abs(ny - lp[1]) > 0.32 || !clear(lp[0], lp[2], nx, nz, Math.max(ny, lp[1]))) break;
        pts.push([nx, ny, nz]);
      }
      if (pts.length >= 5) return pts;
    }
    return null;
  }
  function turnPath(p) {
    const P = p.path, L = P.length - 1, end = p.dir > 0 ? P[L] : P[0], prev = p.dir > 0 ? P[L - 1] : P[1];
    const pts = contPath(end, Math.atan2(end[0] - prev[0], end[2] - prev[2]));
    if (pts) { p.path = pts; p.s = 0.02; p.dir = 1; return true; }
    return false;
  }

  // les passages piétons (fusion/traffic.js) : au bout de sa rue, près d'un passage, le passant va au bord du trottoir,
  // attend son tour (le petit bonhomme vert au grand carrefour ; ailleurs, que les voitures s'arrêtent pour lui ou
  // soient encore loin), traverse sur les bandes, un peu plus vite, puis continue sa promenade de l'autre côté
  const XING_WAIT = 40;                                  // au bout de 40 s, il renonce (une voiture garée sur les bandes…)
  const xStats = { plans: 0, starts: 0, done: 0, back: 0, gaveUp: 0, maxWait: 0 };
  // du point a ([x, y, z]) jusqu'à (bx, bz) sur le trottoir : des points tous les 2 m environ, ou null si l'on ne passe pas
  function sideLine(a, bx, bz) {
    const s = straightLine(a, bx, bz), N = s ? null : navAt(bx, bz);
    if (s || !N) return s;
    const y = ground(bx, bz), w = okY(y) && N.path(a, [bx, y, bz]);          // un obstacle entre les deux : on le contourne
    if (!w || w.len > 45) return null;
    const e = w[w.length - 1];
    if (Math.hypot(e[0] - bx, e[2] - bz) > 0.05) w.push([bx, y, bz]);
    return w;
  }
  function straightLine(a, bx, bz) {
    const L = Math.hypot(bx - a[0], bz - a[2]), n = Math.max(1, Math.round(L / 2)), pts = [a.slice()];
    for (let k = 1; k <= n; k++) {
      const f = k / n, x = a[0] + (bx - a[0]) * f, z = a[2] + (bz - a[2]) * f, y = ground(x, z), lp = pts[pts.length - 1];
      if (!okY(y) || noWalk(x, z) || busyAt(x, z) || Math.abs(y - lp[1]) > 0.32 || !clear(lp[0], lp[2], x, z, Math.max(y, lp[1]))) return null;
      pts.push([x, y, z]);
    }
    return pts;
  }
  // la traversée elle-même, sur la chaussée (le sol sous les pieds ; pas le toit d'une voiture)
  function roadLine(a, b) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 2)), pts = [a.slice()];
    for (let k = 1; k <= n; k++) {
      const f = k / n, x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f, yl = a[1] + (b[1] - a[1]) * f, y = ground(x, z);
      pts.push([x, y != null && Math.abs(y - yl) < 0.4 ? y : yl, z]);
    }
    return pts;
  }
  // le plan d'une traversée du passage X par le côté side (+1 / -1) ; from : d'où il part (sinon il est déjà au bord)
  function crossPlan(X, side, from) {
    const off = X.hw + 0.9;
    const ax = X.x + X.ax * off * side, az = X.z + X.az * off * side, bx = X.x - X.ax * off * side, bz = X.z - X.az * off * side;
    const ya = ground(ax, az), yb = ground(bx, bz);
    if (!okY(ya) || !okY(yb) || noWalk(ax, az) || noWalk(bx, bz) || busyAt(ax, az) || busyAt(bx, bz)) return null;
    const cont = contPath([bx, yb, bz], Math.atan2(-X.ax * side, -X.az * side));      // de l'autre côté, il faut pouvoir repartir
    if (!cont) return null;
    const go = from ? sideLine(from, ax, az) : [[ax, ya, az], [ax + X.ax * side * 0.01, ya, az + X.az * side * 0.01]];
    if (!go) return null;
    return { go, xg: { id: X.id, A: [ax, ya, az], B: [bx, yb, bz], ph: 'go', w: 0, sig: X.sig, hw: X.hw, x: X.x, z: X.z, dx: X.dx, dz: X.dz, half: X.half, cont } };
  }
  function planCross(p) {
    const T = window.__fwTraffic; if (!T || !T.ready || !T.xings) return false;
    const P = p.path, end = p.dir > 0 ? P[P.length - 1] : P[0], now = performance.now();
    const list = T.xings(end[0], end[2], navAt(end[0], end[2]) ? 42 : 18).sort((a, b) => Math.hypot(a.x - end[0], a.z - end[2]) - Math.hypot(b.x - end[0], b.z - end[2]));
    let tries = 0;
    for (const X of list) {
      if (p.xLast === X.id && now - p.xLastT < 60000) continue;             // il vient de traverser là
      if (tries++ >= 2) break;
      const l0 = (end[0] - X.x) * X.ax + (end[2] - X.z) * X.az;
      if (Math.abs(l0) < X.hw) continue;                                      // (déjà au milieu de la route ?)
      const pl = crossPlan(X, l0 >= 0 ? 1 : -1, end);
      if (!pl) continue;
      p.path = pl.go; p.s = 0; p.dir = 1; p.xg = pl.xg;
      xStats.plans++;
      return true;
    }
    return false;
  }
  // au bout du chemin d'une traversée : arrivé au bord (il attend), ou de l'autre côté (il continue), ou revenu au départ
  function xingArrive(p) {
    const X = p.xg;
    if ((X.ph === 'go' || X.ph === 'curb') && p.s > 0) { X.ph = 'curb'; X.w = 0; p.state = 'curb'; setAnim(p, 'idle'); return; }
    p.xLast = X.id; p.xLastT = performance.now(); p.xg = null;
    if (p.speed0) { p.speed = p.speed0; p.speed0 = 0; }
    if (X.ph === 'cross' && p.s > 0) { xStats.done++; p.path = X.cont; p.s = 0.02; p.dir = 1; return; }
    xStats.back++;                                                            // (il a fait demi-tour en fuyant)
    if (!turnPath(p)) { p.dir = 1; p.state = 'wait'; p.timer = 1.5; setAnim(p, 'idle'); }
  }

  /* ------------------------------------------------------------ quartiers ---------------- */
  async function activate(P) {
    P.state = 'loading';
    const tok = P.tok = (P.tok || 0) + 1, live = () => P.tok === tok && P.state === 'loading';   // un seul chargement à la fois
    try {
      const people = [];
      if (P.walkers || P.fighters || P.standers) await loadClips();
      if (P.fighters) P.c27 = await loadSet(CLIPS27).catch(() => null);
      // passants et chiens
      for (const url of (P.walkers || []).concat(P.dogs || [])) {
        if (!live()) break;
        const dog = (P.dogs || []).indexOf(url) >= 0 && (P.walkers || []).indexOf(url) < 0;
        const path = makePath(P.c[0], P.c[1], P.r);
        if (!path) continue;
        const p = spawn(await load(url), dog ? 0.62 : 1.72 + rand() * 0.12);
        p.kind = dog ? 'dog' : 'human'; p.path = path; p.s = rand() * (path.length - 1); p.dir = rand() < 0.5 ? 1 : -1;
        p.speed = dog ? 1.1 : 1.25 + rand() * 0.25; p.state = 'walk'; p.timer = 0;
        setAnim(p, 'walk');
        people.push(p);
      }
      // des personnes qui attendent à un endroit précis (elles regardent vers « look »)
      for (const st of (P.standers || [])) {
        if (!live()) break;
        const p = spawn(await load(st.url), st.h || 1.78), y = ground(st.x, st.z);
        p.kind = 'human'; p.fixed = [st.x, st.y != null ? st.y : y != null && y > -1 && y < 4 ? y : 0, st.z];
        p.face = Array.isArray(st.look) ? Math.atan2(st.look[0] - st.x, st.look[1] - st.z) : st.look === 'open' ? openSide(st.x, p.fixed[1], st.z) : (st.face || 0);
        p.state = 'stand'; p.stander = true; setAnim(p, 'idle');
        if (st.sit) sitDown(p);
        if (st.tag) p.tag = st.tag;
        if (st.near) p.near = st.near;                 // (les clients dans les magasins : visibles de près seulement)
        people.push(p);
      }
      // combattants de l'octogone
      for (let i = 0; i < (P.fighters || []).length && live(); i++) {
        const p = spawn(await load(P.fighters[i]), 1.8);
        const x = P.c[0] + (i ? 1.6 : -1.6), z = P.c[1], y = ground(x, z);
        p.kind = 'human'; p.fixed = [x, okY(y) || (y != null && y < 3 && y > -0.5) ? y : 0, z]; p.face = i ? -Math.PI / 2 : Math.PI / 2;
        p.state = 'fight'; p.timer = 1 + i * 1.3; setAnim(p, 'idle');
        people.push(p);
      }
      // équipes de foot
      if (P.team) {
        const anim = {};
        for (const k of ['idle', 'jog', 'gkIdle', 'win']) { try { anim[k] = (await load(FCM[k])).animationGroups[0]; } catch (e) { console.warn('fusion: life anim', k, e); } }
        const c27 = await loadSet(CLIPS27).catch(e => { console.warn('fusion: clips FC27', e); return null; });
        const T = P.team, [cx, cz] = P.c;
        const lines = [[-0.92, [0]], [-0.62, [-0.75, -0.25, 0.25, 0.75]], [-0.3, [-0.75, -0.25, 0.25, 0.75]], [-0.1, [-0.3, 0.3]]];
        for (const side of [-1, 1]) {
          const model = await load(side < 0 ? FCM.xbot : FCM.ch38);
          let n = 0;
          for (const [lx, zs] of lines) for (const lz of zs) {
            if (n++ >= T.size || !live()) continue;
            const x = cx + side * lx * T.half * -1, z = cz + lz * T.width, y = ground(x, z);
            const p = spawn(model, 1.8);
            p.kind = 'fc'; p.fc = {};
            for (const k in anim) if (anim[k]) p.fc[k] = retarget(anim[k], p, k);
            p.fixed = [x, y != null && y > -1 && y < 4 ? y : 0.05, z];
            p.face = side < 0 ? Math.PI / 2 : -Math.PI / 2;      // les deux équipes se font face
            const gk = lx < -0.8;
            p.home = p.fixed.slice(); p.gk = gk; p.side = side; p.face0 = p.face;
            p.state = gk ? 'gk' : rand() < 0.45 ? 'jogwait' : 'stand'; p.timer = gk ? 4 + rand() * 8 : rand() * 4; p.c27 = c27;
            setAnim(p, gk ? 'gkIdle' : 'idle');
            people.push(p);
          }
        }
      }
      let ball = null;
      if (P.ball && live()) { try { ball = await spawnBall(P); } catch (e) { console.warn('fusion: ballon', P.id, e); } }
      if (!live()) { people.forEach(dispose); disposeBall(ball); return; }
      people.forEach(placeNow);
      P.people = people; P.ballObj = ball; P.state = 'on';
    } catch (e) {
      console.warn('fusion: life', P.id, e);
      if (P.tok === tok) { P.state = 'off'; P.retry = performance.now() + 20000; }   // on réessaiera un peu plus tard
    }
  }
  // un mouvement de FC27, joué os par os, puis retour aux mouvements du jeu de foot
  function party(p, name) {
    const c = p.c27 && p.c27[name];
    if (!c) return;
    playGroup(p, null);
    p.anim = name; p.clip = c; p.t = 0; p.state = 'party'; p.timer = c.duration;
  }
  // le ballon de FC27 au milieu : on peut le pousser, le frapper, rouler dessus
  async function spawnBall(P) {
    const cont = await load(BALLS);
    const gy = ground(P.c[0], P.c[1]);
    if (gy == null || gy < W.LEVEL || gy > 4) return null;
    const id = ++uid;
    const ent = cont.instantiateModelsToScene(n => 'fwL' + id + '_' + n, false, { doNotInstantiate: true });
    let pick = null;
    for (const r of ent.rootNodes) for (const n of [r].concat(r.getDescendants(false))) if (!pick && norm(n.name) === P.ball) pick = n;
    if (!pick) { ent.rootNodes.forEach(r => r.dispose(false, false)); return null; }
    pick.computeWorldMatrix(true);
    const bb = pick.getHierarchyBoundingVectors(true), rad = Math.max(0.05, (bb.max.y - bb.min.y) / 2);
    const body = B.yi.CreateSphere('fwBall' + id, { diameter: 2 * rad, segments: 8 }, scene);
    body.isVisible = false; body.isPickable = false;
    body.position.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2);
    body.computeWorldMatrix(true);
    pick.setParent(body);
    for (const r of ent.rootNodes) r.dispose(false, false);       // les autres ballons
    const home = [P.c[0] + 0.01, gy + rad + 0.03, P.c[1]];
    body.position.set(home[0], home[1], home[2]);
    const meshes = pick.getChildMeshes(false);
    for (const m of meshes) { m.isPickable = false; try { if (B.shadow && B.shadow.addShadowCaster && !PHONE) B.shadow.addShadowCaster(m, false); } catch (e) {} }
    const agg = new B.ha(body, B.Fa.SPHERE, { mass: 0.43, restitution: 0.55, friction: 0.7 }, scene);
    try { agg.body.setLinearDamping(0.45); agg.body.setAngularDamping(0.6); } catch (e) {}
    return { body, agg, meshes, home, rad };
  }
  function disposeBall(b) {
    if (!b) return;
    try {
      for (const m of b.meshes) { try { if (B.shadow && B.shadow.removeShadowCaster) B.shadow.removeShadowCaster(m, false); } catch (e) {} }
      b.agg.dispose(); b.body.dispose(false, false);
    } catch (e) { console.warn('fusion: ballon', e); }
  }
  function placeNow(p) {
    if (p.fixed) { p.holder.position.set(p.fixed[0], p.fixed[1], p.fixed[2]); p.holder.rotation.y = p.face || 0; return; }
    const P = p.path, L = P.length - 1, i = Math.min(L - 1, Math.floor(p.s)), f = p.s - i, a = P[i], b = P[i + 1];
    p.holder.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
    p.holder.rotation.y = Math.atan2((b[0] - a[0]) * p.dir, (b[2] - a[2]) * p.dir);
  }
  function deactivate(P) {
    if (M && M.P === P) finishMatch('');
    P.busy = false;
    const was = P.state;
    if (window.__fwNav) for (const p of P.people || []) window.__fwNav.release(p);
    P.state = 'off'; P.tok = (P.tok || 0) + 1;
    if (was === 'on') { (P.people || []).forEach(dispose); P.people = []; disposeBall(P.ballObj); P.ballObj = null; }
  }

  /* ------------------------------------------------------------ chaque image ------------- */
  // un client de taxi à côté de la voiture n'est pas renversé : seulement s'il est sous la carrosserie (plus une petite marge)
  function underCar(x, z, pos) {
    const c = window.__kitDbg && window.__kitDbg.car;
    if (!c || !c.size || !c.position) return Math.hypot(pos.x - x, pos.z - z) < 2.4;
    const yaw = c.yaw || 0, dx = x - c.position.x, dz = z - c.position.z;
    const fw = dx * Math.sin(yaw) + dz * Math.cos(yaw), lat = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    return Math.abs(lat) < c.size[0] / 2 + 0.35 && Math.abs(fw) < c.size[2] / 2 + 0.35;
  }
  // longueur du morceau de chemin sous ses pieds (2 m pour les lignes droites, moins près des coins d'un chemin Recast)
  function segLen(p) {
    const P = p.path; if (!P.nav) return 2;
    const n = P.length - 1, i = Math.max(0, Math.min(n - 1, p.dir > 0 ? Math.floor(p.s) : Math.ceil(p.s) - 1));
    return Math.max(0.1, Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][2] - P[i][2]));
  }
  // un pas avec Recast : la foule (Detour Crowd) a déjà déplacé ce passant en évitant les autres
  function navStep(p, fo, dt) {
    const N = window.__fwNav, c = N.at(p.path, fo.s);
    p.s = fo.s; p.ox = fo.x - c[0]; p.oz = fo.z - c[2];
    // bloqué (un attroupement, une voiture garée depuis) : au bout de 4 s il choisit un autre chemin
    if (!p.sk || Math.hypot(fo.x - p.sk[0], fo.z - p.sk[1]) > 0.6) { p.sk = [fo.x, fo.z]; p.stuckT = 0; return; }
    p.stuckT = (p.stuckT || 0) + dt;
    if (p.stuckT < 4) return;
    p.stuckT = 0; p.sk = null; navStat.replans++;
    const y = p.holder.position.y, w = !p.xg && p.roam && N.wander([fo.x, y, fo.z], null, null);
    if (w) { p.path = w; p.s = 0; p.dir = 1; p.ox = p.oz = 0; }
    else if (!p.xg) p.dir = -p.dir;
    else { N.release(p); p.ox = p.oz = 0; }
  }
  const navStat = { replans: 0 };
  const angle = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
  function step(p, dt, pos) {
    const h = p.holder;
    // une voiture fonce sur une personne qui attend : elle est renversée comme un passant
    if (p.stander && p.fixed && window.__game && window.__game.driving && speed > 3.5 && (p.client ? underCar(p.fixed[0], p.fixed[2], pos) : Math.hypot(pos.x - p.fixed[0], pos.z - p.fixed[2]) < 2.4) && unfix(p)) { hit(p, pos); carHits++; runOver(p); }
    if (p.fixed) {
      h.position.set(p.fixed[0], p.fixed[1], p.fixed[2]);
      if (p.state === 'goto') {                        // un client de taxi : marche jusqu'à la portière (ou du taxi au trottoir)
        const g = p.goal, dx = g[0] - p.fixed[0], dz = g[2] - p.fixed[2], d = Math.hypot(dx, dz);
        if (d > 0.12) {
          const k = Math.min(1, (p.gs || 1.35) * dt / d);
          p.fixed[0] += dx * k; p.fixed[2] += dz * k; p.fixed[1] += (g[1] - p.fixed[1]) * k;
          h.position.set(p.fixed[0], p.fixed[1], p.fixed[2]);
          h.rotation.y = angle(h.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8));
          setAnim(p, 'walk');
          return;
        }
        p.state = 'stand'; p.arrived = true; p.face = p.goalFace != null ? p.goalFace : h.rotation.y; setAnim(p, 'idle');
      }
      if (p.state === 'back') {                        // après un match : retour à sa place d'échauffement
        const dx = p.home[0] - p.fixed[0], dz = p.home[2] - p.fixed[2], d = Math.hypot(dx, dz);
        if (d > 0.25) { const k = Math.min(1, 3.4 * dt / d); p.fixed[0] += dx * k; p.fixed[2] += dz * k; h.rotation.y = angle(h.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8)); setAnim(p, 'jog'); return; }
        p.fixed = p.home.slice(); p.state = p.gk ? 'gk' : 'jogwait'; p.timer = 2 + rand() * 4; setAnim(p, p.gk ? 'gkIdle' : 'idle');
      }
      if (p.state === 'fight') {
        p.timer -= dt;
        if (p.anim === 'kick' && p.t > clips.kick.duration) setAnim(p, 'idle');
        if (p.timer <= 0) { setAnim(p, 'kick'); p.timer = 2.2 + rand() * 2.5; }
      } else if (p.state === 'party') {
        p.timer -= dt;
        if (p.timer <= 0) { endClip(p); p.state = p.gk ? 'gk' : 'jogwait'; p.timer = p.gk ? 6 + rand() * 8 : 1 + rand() * 3; setAnim(p, p.gk ? 'gkIdle' : 'idle'); }
      } else if (p.kind === 'fc' && p.gk) {
        p.timer -= dt;                                   // le gardien s'entraîne : arrêts, plongeons
        if (p.timer <= 0 && p.c27) party(p, rand() < 0.5 ? 'gkCatch' : 'gkSide');
      } else if (p.kind === 'fc' && !p.gk) {
        // petits trottinements d'échauffement autour de sa place, puis retour
        p.timer -= dt;
        if (p.state === 'jogwait' && p.timer <= 0) { p.state = 'jog'; p.target = [p.home[0] + (rand() * 2 - 1) * 6, p.home[2] + (rand() * 2 - 1) * 4]; setAnim(p, 'jog'); }
        if (p.state === 'jog') {
          const dx = p.target[0] - p.fixed[0], dz = p.target[1] - p.fixed[2], d = Math.hypot(dx, dz);
          if (d < 0.2) {
            p.state = 'jogwait'; p.timer = 2 + rand() * 5; p.target = null;
            const r = rand();
            if (r < 0.1) setAnim(p, 'win');
            else if (r < 0.3 && p.c27) party(p, ['dance', 'clap', 'victory', 'spin', 'header2', 'penalty', 'defeat'][Math.floor(rand() * 7)]);
            else setAnim(p, 'idle');
          }
          else { const k = Math.min(1, 3.1 * dt / d); p.fixed[0] += dx * k; p.fixed[2] += dz * k; h.rotation.y = angle(h.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8)); return; }
        }
        if (p.state === 'jogwait' && p.anim === 'idle' && Math.hypot(p.fixed[0] - p.home[0], p.fixed[2] - p.home[2]) > 2 && p.timer < 1) { p.target = [p.home[0], p.home[2]]; p.state = 'jog'; setAnim(p, 'jog'); }
      }
      h.rotation.y = angle(h.rotation.y, p.face, Math.min(1, dt * 4));
      return;
    }
    // passants et chiens : le long de leur chemin
    let P = p.path, L = P.length - 1;
    const d = Math.hypot(pos.x - h.position.x, pos.z - h.position.z), near = d < 1.4;
    const G = window.__game, TR = window.__fwTraffic;
    if (p.xg && p.xg.ph === 'cross' && TR) TR.xingFlag(p.xg.id, 'on');      // sur les bandes (même tombé) : les voitures attendent
    // un client qui vient de descendre du taxi marche à côté de la portière : renversé seulement sous la carrosserie
    if (p.state !== 'fall' && p.state !== 'yelp' && G && G.driving && (p.leaving ? underCar(h.position.x, h.position.z, pos) : d < 2.4) && speed > 3.5) { hit(p, pos); carHits++; runOver(p); }
    if (p.state === 'fall') {
      p.timer -= dt;
      if (p.timer <= 0 && p.anim === 'fallen') { setAnim(p, 'getUp'); p.timer = clips.getUp.duration; }
      else if (p.timer <= 0) flee(p, pos, 4 + rand() * 2);          // relevé, il s'en va en courant
    } else if (p.state === 'yelp') {
      p.timer -= dt;
      if (p.timer <= 0) flee(p, pos, 4 + rand() * 2);
    } else if (p.state === 'flee') {
      p.timer -= dt;
      p.s += p.dir * p.run * dt / segLen(p);
      if (p.s >= L || p.s <= 0) { p.s = Math.max(0, Math.min(L, p.s)); p.dir = -p.dir; }
      if (p.timer <= 0) { p.state = 'walk'; setAnim(p, 'walk'); }
    } else if (p.state === 'walk') {
      if (near) { p.state = 'wait'; p.timer = 2.5; setAnim(p, 'idle'); }
      else {
        const fo = p.ag ? window.__fwNav.follow(p) : null;
        if (fo) navStep(p, fo, dt);
        else p.s += p.dir * p.speed * dt / segLen(p);
        if (p.s >= L || p.s <= 0) {
          p.s = Math.max(0, Math.min(L, p.s));
          if (p.xg) { xingArrive(p); P = p.path; L = P.length - 1; }
          else if (p.roam && rand() < 0.9 && ((rand() < 0.6 && planCross(p)) || turnPath(p))) { P = p.path; L = P.length - 1; }      // il traverse, ou continue dans une autre rue
          else { p.dir = -p.dir; p.state = 'wait'; p.timer = 1.5 + rand() * 3.5; setAnim(p, p.kind === 'dog' && rand() < 0.4 ? 'sit' : 'idle'); }
        }
      }
    } else if (p.state === 'wait') {
      p.timer -= dt;
      if (p.timer <= 0 && !near) { p.state = 'walk'; setAnim(p, 'walk'); }
    } else if (p.state === 'curb') {
      // au bord du trottoir, face à la rue : il attend son tour
      const X = p.xg;
      if (!X) { p.state = 'walk'; setAnim(p, 'walk'); }
      else {
        X.w += dt;
        if (TR) TR.xingFlag(X.id, 'want');
        const secs = 2 * (X.hw + 0.9) / Math.max(1.4, p.speed) + 1;
        if (!near && TR && X.w > 0.8 && TR.xingOK(X.id, secs)) {
          xStats.starts++; xStats.maxWait = Math.max(xStats.maxWait, Math.round(X.w * 10) / 10);
          X.ph = 'cross'; TR.xingFlag(X.id, 'on');
          p.path = roadLine(X.A, X.B); P = p.path; L = P.length - 1; p.s = 0; p.dir = 1;
          p.speed0 = p.speed; p.speed = Math.max(p.speed, 1.4);
          p.state = 'walk'; setAnim(p, 'walk');
        } else if (X.w > XING_WAIT) {
          xStats.gaveUp++; p.xLast = X.id; p.xLastT = performance.now(); p.xg = null;
          if (turnPath(p)) { P = p.path; L = P.length - 1; }
          else p.dir = -p.dir;
          p.state = 'walk'; setAnim(p, 'walk');
        }
      }
    }
    const i = Math.min(L - 1, Math.floor(p.s)), f = p.s - i, a = P[i], b = P[i + 1];
    if (p.ox || p.oz) {                                  // écarté de son chemin pour éviter quelqu'un : il y revient en marchant
      if (!p.ag && (p.state === 'walk' || p.state === 'flee')) { const k = Math.exp(-1.5 * dt); p.ox *= k; p.oz *= k; if (Math.abs(p.ox) + Math.abs(p.oz) < 0.01) p.ox = p.oz = 0; }
    }
    const hx = h.position.x, hz = h.position.z;
    h.position.set(a[0] + (b[0] - a[0]) * f + (p.ox || 0), a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + (p.oz || 0));
    const mx = h.position.x - hx, mz = h.position.z - hz, moved = p.ag && p.state === 'walk' && dt > 0 && Math.hypot(mx, mz) > 0.25 * dt;
    const calm = p.state === 'walk' || p.state === 'wait' || p.state === 'curb';
    const head = near && calm ? Math.atan2(pos.x - h.position.x, pos.z - h.position.z) : p.state === 'curb' && p.xg ? Math.atan2(p.xg.B[0] - p.xg.A[0], p.xg.B[2] - p.xg.A[2]) : moved ? Math.atan2(mx, mz) : Math.atan2((b[0] - a[0]) * p.dir, (b[2] - a[2]) * p.dir);
    if (p.state !== 'fall' && p.state !== 'yelp') h.rotation.y = angle(h.rotation.y, head, Math.min(1, dt * (p.state === 'flee' ? 10 : 6)));
  }
  // touché (voiture, poing, pied) : la personne tombe puis se relève, le chien sursaute ; ensuite ils s'enfuient
  // une personne qui attendait et qu'on dérange (coup, voiture, coup de feu) quitte sa place : elle devient une passante
  // comme les autres (elle tombe, se relève, s'enfuit, puis reprend sa marche dans les rues)
  function unfix(p) {
    if (!p.stander || !p.fixed) return !!p.path;
    if (p.sitting) standUp(p);
    const x = p.fixed[0], z = p.fixed[2], y0 = p.fixed[1];
    for (let tries = 0; tries < 12; tries++) {
      const a = rand() * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), pts = [[x, y0, z]];
      for (let k = 1; k <= 16; k++) {
        const lp = pts[pts.length - 1], nx = x + dx * 2 * k, nz = z + dz * 2 * k, ny = ground(nx, nz);
        if (!okY(ny) || noWalk(nx, nz) || Math.abs(ny - lp[1]) > 0.32 || !clear(lp[0], lp[2], nx, nz, Math.max(ny, lp[1]))) break;
        pts.push([nx, ny, nz]);
      }
      if (pts.length >= 4) { p.path = pts; p.s = 0; p.dir = 1; p.speed = 1.25 + rand() * 0.25; p.roam = true; p.fixed = null; p.stander = false; return true; }
    }
    return false;
  }
  // renverser quelqu'un en voiture, c'est un délit : la police arrive (une étoile), comme dans la vraie vie
  let runT = -1e9;
  function runOver(p) {
    if (p.kind !== 'human' || !window.__fwEco || !__fwEco.setWanted) return;
    const now = performance.now();
    if (now - runT > 4000) { runT = now; toast('🚨 Tu as renversé un passant : la police arrive'); }
    try { __fwEco.setWanted(1); } catch (e) {}
  }
  function hit(p, pos) {
    if (p.kind === 'human') { p.state = 'fall'; p.timer = 1.3 + 1.2; setAnim(p, 'fallen'); }
    else { p.state = 'yelp'; p.timer = 0.7; setAnim(p, 'hit'); }
  }
  // s'enfuir le long de son chemin, dans le sens qui éloigne du joueur
  function flee(p, pos, secs) {
    const P = p.path, L = P.length - 1;
    const at = s => { const i = Math.max(0, Math.min(L - 1, Math.floor(s))), f = Math.max(0, Math.min(1, s - i)); return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][2] + (P[i + 1][2] - P[i][2]) * f]; };
    const fw = at(p.s + 1), bw = at(p.s - 1);
    p.dir = Math.hypot(fw[0] - pos.x, fw[1] - pos.z) >= Math.hypot(bw[0] - pos.x, bw[1] - pos.z) ? 1 : -1;
    p.state = 'flee'; p.timer = secs; p.run = p.kind === 'dog' ? 4.4 : 3.4;
    setAnim(p, 'run');
  }
  // ce que fait le joueur : un coup (poing, pied, arme de mêlée) ou un coup de feu
  let lastAct = null, lastSwing = -1, lastMag = null, lastW = null, hitAt = 0, shotAt = 0, hitKind = 'pass';
  function watchPlayer(now) {
    const pl = window.__game && window.__game.player;
    if (!pl || (window.__game && window.__game.driving)) { lastAct = null; return null; }
    const act = pl.action || null;
    if (act && act !== lastAct && /jab|cross|kick|knee|fistfight|punch/i.test(String(act.name || ''))) { hitAt = now + 260; hitKind = /kick/i.test(String(act.name)) ? 'shot' : 'pass'; }
    lastAct = act;
    if (typeof pl.swingT === 'number') { if (pl.swingT >= 0 && (lastSwing < 0 || pl.swingT < lastSwing)) { hitAt = now + 200; hitKind = 'pass'; } lastSwing = pl.swingT; }
    const am = pl.ammo && pl.ammo[pl.weaponIndex];
    if (am && typeof am.mag === 'number') { if (lastW === pl.weaponIndex && lastMag != null && am.mag < lastMag) shotAt = now; lastMag = am.mag; lastW = pl.weaponIndex; }
    return pl;
  }
  function react(now, pos) {
    const pl = watchPlayer(now);
    if (!pl) return;
    const walkers = [], standers = [];
    for (const P of POPS) if (P.state === 'on') for (const p of P.people) { if (p.path && !p.parked) walkers.push(p); else if (p.stander && p.fixed) standers.push(p); }
    if (hitAt && now >= hitAt) {
      hitAt = 0;
      const yaw = typeof pl.yaw === 'number' ? pl.yaw : 0, fx = pl.forward ? pl.forward.x : Math.sin(yaw), fz = pl.forward ? pl.forward.z : Math.cos(yaw);
      if (M) humanKick(hitKind, pl, pos);              // pendant un match : tir ou passe
      for (const P of POPS) {
        const b = P.state === 'on' && P.ballObj;
        if (!b || (M && M.P === P)) continue;
        const dx = b.body.position.x - pos.x, dz = b.body.position.z - pos.z, d = Math.hypot(dx, dz);
        if (d < 1.9 && (d < 0.4 || (dx * fx + dz * fz) / d > 0)) { try { b.agg.body.applyImpulse(new V(fx * 3.2, 1.1, fz * 3.2), b.body.position); } catch (e) {} }
      }
      for (const p of standers) {
        const dx = p.holder.position.x - pos.x, dz = p.holder.position.z - pos.z, d = Math.hypot(dx, dz);
        if (d < 2.1 && (d < 0.5 || (dx * fx + dz * fz) / d > 0.2) && unfix(p)) walkers.push(p);
      }
      for (const p of walkers) {
        const dx = p.holder.position.x - pos.x, dz = p.holder.position.z - pos.z, d = Math.hypot(dx, dz);
        if (d < 2.1 && (d < 0.5 || (dx * fx + dz * fz) / d > 0.2) && p.state !== 'fall' && p.state !== 'yelp') hit(p, pos);
      }
    }
    if (shotAt) {
      shotAt = 0;
      for (const p of standers) if (Math.hypot(p.holder.position.x - pos.x, p.holder.position.z - pos.z) < 45 && unfix(p)) walkers.push(p);
      for (const p of walkers) {
        const d = Math.hypot(p.holder.position.x - pos.x, p.holder.position.z - pos.z);
        if (d < 45 && p.state !== 'fall' && p.state !== 'yelp') flee(p, pos, 6 + rand() * 3);
      }
    }
  }
  function animate(p, dt) {
    if (p.kind === 'fc') { if (p.clip) { p.t += dt; pose(p, p.clip, Math.min(p.t, p.clip.duration)); } return; }
    if (p.kind !== 'human') return;
    if (p.clip) { p.t += dt; pose(p, p.clip, p.clip.loop ? p.t % p.clip.duration : Math.min(p.t, p.clip.duration)); return; }
    if (!clips) return;
    const c = clips[p.anim] || clips.idle;
    if (!c) return;
    p.t += dt;
    const loop = p.anim === 'idle' || p.anim === 'walk' || p.anim === 'run' || p.anim === 'idleN';
    pose(p, c, loop ? p.t % c.duration : Math.min(p.t, c.duration));
  }

  /* ------------------------------------------------------------ les matchs de foot ------- */
  // Dans le rond central d'un terrain, F lance un vrai match : toi avec les X Bot contre l'équipe du personnage 38.
  // C (coup de pied) : tirer vers le but ; clic (coup de poing) : passer ; courir avec le ballon : dribbler.
  // Buts, touches, corners, six mètres, gardiens qui plongent, chrono, tableau des scores, fin de match.
  const PITCH = {
    fc2027: { name: 'FC 2027', cx: 640, cz: 300, hl: 52.5, hw: 34, gw: 3.66, shoot: 25, mins: 3 },
    foot4d: { name: 'Foot 4D', cx: 600, cz: 130, hl: 28, hw: 23.5, gw: 3.6, shoot: 16, mins: 2, ko: [600, 126.5] },   // la statue du jeu est sur le point central
    roblox: { name: 'stade Roblox FC27', cx: 920, cz: 320, hl: 52.5, hw: 34, gw: 3.66, shoot: 25, mins: 3 },
  };
  // places des joueurs de champ : [profondeur vers son but (0 = ligne médiane, 1 = son but), largeur (-1 à 1)] ;
  // la dernière place est la plus en avant (c'est la tienne chez les X Bot)
  const FORMS = {
    10: [[.62, -.75], [.62, -.25], [.62, .25], [.62, .75], [.34, -.75], [.34, -.25], [.34, .25], [.34, .75], [.1, -.3], [.1, .3]],
    6: [[.6, -.6], [.6, 0], [.6, .6], [.32, -.4], [.32, .4], [.1, 0]],
    5: [[.58, -.45], [.58, .45], [.32, -.5], [.32, .5], [.1, 0]],
    4: [[.6, 0], [.34, -.55], [.34, .55], [.1, 0]],
    3: [[.55, 0], [.18, -.5], [.18, .5]],
    2: [[.5, -.3], [.14, .3]],
    1: [[.3, 0]],
  };
  const KO = F => F.ko || [F.cx, F.cz];            // point d'engagement
  const form = n => FORMS[n] || Array.from({ length: n }, (_, i) => [0.62 - 0.52 * i / Math.max(1, n - 1), i % 2 ? 0.4 : -0.4]);
  const NAME = s => s < 0 ? 'X Bot (toi)' : 'Équipe 38';
  const MENUS = ['minigame', 'loading', 'bigmap', 'pause', 'help', 'charsel', 'dressing', 'wheel', 'bodyhelp'];
  const shownEl = id => { const el = document.getElementById(id); return !!el && !el.hidden; };
  const SHOT = 25, RUN = 5.6, CHASE = 6.1, KEEP = 5.4;     // vitesses (m/s)
  const TS = [0, 0.25, 0.5, 0.8, 1.2, 1.7, 2.3, 3];
  const pick = a => a[Math.floor(rand() * a.length)];
  let M = null;                                             // le match en cours (un seul à la fois)

  function sound(name, vol) {
    try { if (localStorage.getItem('kit-sound') === 'off') return; } catch (e) {}
    try { const a = new Audio(ROOT + 'fc27/sounds/' + name + '.mp3'); a.volume = vol || 0.5; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  }
  const toast = t => { const q = window.__game && window.__game.map; if (t && q && q.showToast) q.showToast(t); };
  const say = (t, secs) => { if (M) { M.msg = t; M.msgT = M.time + (secs || 2.5); } };
  const log = t => { if (M) { M.log.push(Math.round(M.time * 10) / 10 + ' ' + t); if (M.log.length > 60) M.log.shift(); } };

  // tableau des scores, en haut au milieu (sous les étoiles de recherche quand elles sont là)
  let sb = null;
  function board(on) {
    if (!sb && on) {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:6;pointer-events:none';
      const sh = host.attachShadow({ mode: 'open' });
      sh.innerHTML = '<style>' +
        '.b{font:700 15px system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#effaf3;background:#0d1f16e8;border:1px solid #3c7a57;border-radius:10px;padding:6px 14px;white-space:nowrap;box-shadow:0 4px 14px #0007;display:flex;align-items:center;gap:10px}' +
        '.s{font-size:19px;font-variant-numeric:tabular-nums}.c{opacity:.85;font-variant-numeric:tabular-nums;border-left:1px solid #3c7a57;padding-left:10px}' +
        '.m{font:600 13px system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#effaf3;background:#0d1f16d9;border-radius:8px;padding:3px 10px;margin:6px auto 0;width:max-content;max-width:90vw;white-space:normal;text-align:center}.m:empty{display:none}' +
        '@media (max-width:560px){.b{font-size:12px;gap:7px;padding:5px 10px}.s{font-size:15px}.c{padding-left:7px}.m{font-size:12px}}</style>' +
        '<div class="b"><span class="a"></span><span class="s"></span><span class="h"></span><span class="c"></span></div><div class="m"></div>';
      (document.body || document.documentElement).appendChild(host);
      sb = { host, a: sh.querySelector('.a'), s: sh.querySelector('.s'), h: sh.querySelector('.h'), c: sh.querySelector('.c'), m: sh.querySelector('.m'), txt: '' };
      sb.a.textContent = NAME(-1); sb.h.textContent = NAME(1);
    }
    if (sb) { sb.host.hidden = !on; sb.txt = ''; }
  }
  function drawBoard() {
    if (!sb || !M) return;
    const hide = !shownEl('hud') || MENUS.some(shownEl);
    if (sb.host.hidden !== hide) sb.host.hidden = hide;
    const top = shownEl('stars') ? '56px' : '10px';
    if (sb.host.style.top !== top) sb.host.style.top = top;
    const t = Math.max(0, Math.ceil(M.left)), clock = M.phase === 'load' ? '…' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    const score = M.score[-1] + ' – ' + M.score[1], msg = M.msgT > M.time ? M.msg : '';
    const txt = score + '|' + clock + '|' + msg;
    if (txt === sb.txt) return;
    sb.txt = txt; sb.s.textContent = score; sb.c.textContent = clock; sb.m.textContent = msg;
  }

  // le ballon
  const bvel = { x: 0, y: 0, z: 0 };
  function ballVel(b) {
    const v = b.vtmp || (b.vtmp = new V(0, 0, 0));
    try { b.agg.body.getLinearVelocityToRef(v); bvel.x = v.x; bvel.y = v.y; bvel.z = v.z; } catch (e) { bvel.x = bvel.y = bvel.z = 0; }
    return bvel;
  }
  function ballSetV(b, x, y, z) {
    const r = b.rad || 0.11;
    try { b.agg.body.setLinearVelocity(new V(x, y, z)); b.agg.body.setAngularVelocity(new V(z / r, 0, -x / r)); } catch (e) {}
  }
  function ballTo(b, x, y, z) {               // poser le ballon (remise en jeu, mains du gardien)
    b.body.position.set(x, y, z);
    try { b.agg.body.disablePreStep = false; b.agg.body.setLinearVelocity(V.Zero()); b.agg.body.setAngularVelocity(V.Zero()); } catch (e) {}
    b.pre = 3;
    if (M) M.prev = [x, y, z];
  }
  function matchBall(b) { try { b.agg.body.setLinearDamping(M.lin); b.agg.body.setAngularDamping(M.ang); } catch (e) {} }
  const ballAt = (t, bx, bz, vx, vz) => { const k = M.damp, f = (1 - Math.exp(-k * t)) / k; return [bx + vx * f, bz + vz * f]; };
  function reach(px, pz, spd, bx, bz, vx, vz) {   // temps pour rejoindre le ballon qui roule
    for (const t of TS) { const q = ballAt(t, bx, bz, vx, vz); if (Math.hypot(q[0] - px, q[1] - pz) <= 0.7 + spd * t) return t; }
    const q = ballAt(3, bx, bz, vx, vz); return 3 + Math.hypot(q[0] - px, q[1] - pz) / spd;
  }
  function meet(px, pz, spd, bx, bz, vx, vz) {   // l'endroit où on le rejoint
    for (const t of TS) { const q = ballAt(t, bx, bz, vx, vz); if (Math.hypot(q[0] - px, q[1] - pz) <= 0.7 + spd * t) return q; }
    return ballAt(3, bx, bz, vx, vz);
  }
  // les adversaires de l'équipe s (toi compris quand s = 1)
  function opps(s, fn) {
    for (const q of M.team[-s]) if (!q.benched) fn(q.fixed[0], q.fixed[2]);
    if (s > 0 && M.hp) fn(M.hp[0], M.hp[1]);
  }
  function oppNear(s, x, z) { let o = null; opps(s, (ox, oz) => { const d = Math.hypot(ox - x, oz - z); if (!o || d < o.d) o = { x: ox, z: oz, d }; }); return o; }
  const oppDist = (s, x, z) => { const o = oppNear(s, x, z); return o ? o.d : 99; };
  function laneFree(s, ax, az, bx, bz) {         // la ligne de passe est-elle libre ?
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    let m = 99;
    opps(s, (ox, oz) => { const t = Math.max(0, Math.min(1, ((ox - ax) * dx + (oz - az) * dz) / l2)); m = Math.min(m, Math.hypot(ax + dx * t - ox, az + dz * t - oz)); });
    return m;
  }
  function bestMate(p, s, any, bx, bz) {
    const F = M.F, cands = [];
    for (const q of M.team[s]) if (q !== p && !q.benched && !q.gk) cands.push({ q, x: q.fixed[0], z: q.fixed[2] });
    if (s < 0 && M.hp) cands.push({ q: 'human', x: M.hp[0], z: M.hp[1], vx: M.hvx, vz: M.hvz });
    let best = null, bs = -1e9;
    for (const c of cands) {
      const dx = c.x - bx, dz = c.z - bz, d = Math.hypot(dx, dz);
      if (d < 4 || d > Math.max(30, F.hl * 0.7) || Math.abs(c.z - F.cz) > F.hw || Math.abs(c.x - F.cx) > F.hl) continue;
      const adv = -s * dx;
      if (!any && adv < -8) continue;
      const sc = adv * 0.3 + Math.min(8, oppDist(s, c.x, c.z)) * 0.9 + Math.min(4, laneFree(s, bx, bz, c.x, c.z)) * 1.5 - d * 0.04 + (c.q === 'human' ? 3 : 0) + rand();
      if (sc > bs) { bs = sc; best = c; }
    }
    return best && (any || bs > 5) ? best : null;
  }
  function passVel(bx, bz, c, vy) {
    let tx = c.x, tz = c.z;
    if (c.vx) { tx += c.vx * 0.6; tz += c.vz * 0.6; }             // devant toi, là où tu cours
    const dx = tx - bx, dz = tz - bz, d = Math.hypot(dx, dz) || 1, sp = Math.min(22, Math.max(8.5, M.damp * d * (vy > 2 ? 0.7 : 1) + 7));
    return [dx / d * sp, vy, dz / d * sp];
  }
  function lob(bx, bz, tx, tz, vy) {
    const dx = tx - bx, dz = tz - bz, d = Math.hypot(dx, dz) || 1, sp = Math.min(24, Math.max(9, M.damp * d * 0.7 + 7));
    return [dx / d * sp, vy || 6.5, dz / d * sp];
  }
  function aim(s, bx, bz) {                      // un tir : un point entre les poteaux
    const F = M.F, gx = F.cx - s * (F.hl + 1), gz = F.cz + (rand() * 2 - 1) * (F.gw - 0.6);
    const dx = gx - bx, dz = gz - bz, d = Math.hypot(dx, dz) || 1, sp = 19 + rand() * 6;
    return [dx / d * sp, 1 + rand() * 3 * Math.min(1, d / 16), dz / d * sp];
  }

  // les joueurs
  function endClip(p) {
    if (!p.clip) return;
    p.clip = null;
    const hips = p.nodes.get('Hips');
    if (hips && p.hipsY) hips.position.y = p.hipsY;
  }
  function once(p, name) {                       // un mouvement joué une fois (frappe, passe, plongeon…)
    const g = p.fc && p.fc[name];
    if (!g) return 0;
    endClip(p);
    if (p.play) p.play.stop();
    p.play = g; p.anim = name;
    g.start(false, 1, g.from, g.to);
    const ta = g.targetedAnimations[0], fps = (ta && ta.animation.framePerSecond) || 60;
    return (g.to - g.from) / fps;
  }
  function celebrate(p, name) {
    const c = p.c27 && p.c27[name];
    if (!c) { setAnim(p, name === 'defeat' ? 'idle' : 'win'); return; }
    playGroup(p, null);
    p.anim = name; p.clip = c; p.t = 0;
  }
  function setPos(p, x, z) { p.fixed[0] = x; p.fixed[2] = z; p.holder.position.set(x, p.fixed[1], z); }
  function home(p, s) {                          // sa place à l'engagement (hors du rond central pour l'équipe qui n'engage pas)
    const F = M.F;
    if (p.gk) return [F.cx + s * (F.hl - 1), F.cz];
    const [fx, fz] = p.m.slot, z = F.cz + fz * F.hw * 0.72, [kx, kz] = KO(F);
    let x = F.cx + s * Math.max(fx * F.hl, 1);
    if (s !== M.next && Math.hypot(x - kx, z - kz) < 9.5) x = kx + s * Math.sqrt(Math.max(1, 9.5 * 9.5 - (z - kz) * (z - kz)));
    return [x, z];
  }
  function spot(p, s, bx, bz) {                  // sa place pendant le jeu : le bloc suit le ballon
    const F = M.F, [fx, fz] = p.m.slot;
    let x = F.cx + s * fx * F.hl + (bx - F.cx) * 0.5;
    const z = F.cz + fz * F.hw * 0.72 + (bz - F.cz) * 0.3;
    if (fx > 0.45 && s * (x - bx) < 3) x = bx + s * 3;          // les défenseurs restent entre le ballon et leur but
    return [Math.max(F.cx - F.hl + 2, Math.min(F.cx + F.hl - 2, x)), Math.max(F.cz - F.hw + 1.5, Math.min(F.cz + F.hw - 1.5, z))];
  }
  function moveTo(p, tx, tz, spd, dt) {
    const f = p.fixed, dx = tx - f[0], dz = tz - f[2], d = Math.hypot(dx, dz);
    if (d < 0.05 || spd <= 0) { p.m.v = 0; return d; }
    const k = Math.min(d, spd * dt);
    f[0] += dx / d * k; f[2] += dz / d * k;
    p.m.v = k / Math.max(dt, 1e-3);
    if (p.m.lock <= M.time) p.m.yaw = Math.atan2(dx, dz);
    return d - k;
  }
  function moveAnim(p, bx, bz) {
    if (p.m.lock > M.time || p.clip) return;
    const v = p.m.v || 0;
    if (v < 0.4) p.m.yaw = Math.atan2(bx - p.fixed[0], bz - p.fixed[2]);    // à l'arrêt : il regarde le ballon
    setAnim(p, v > 4 ? 'run' : v > 0.4 ? 'jog' : p.gk ? 'gkIdle' : 'idle');
  }

  // une frappe : le mouvement d'abord, le ballon part au moment où le pied le touche
  function kick(p, kind, v, mate) {
    const dur = once(p, kind === 'shot' ? 'kick' : kind === 'throw' ? 'throwIn' : kind === 'gkthrow' ? 'throw' : 'pass');
    p.m.lock = M.time + Math.min(Math.max(dur, 0.4), 1.0);
    p.m.kick = { at: M.time + (kind === 'throw' || kind === 'gkthrow' ? 0.42 : 0.15), v, kind };
    p.m.cool = M.time + 0.8;
    p.m.yaw = Math.atan2(v[0], v[2]);
    if (mate && mate.q !== 'human') M.recv = { q: mate.q, until: M.time + 3.2 };
  }
  function strike(p, b, bx, bz) {
    const k = p.m.kick; p.m.kick = null;
    if (M.held && M.held !== p) return;
    if (Math.hypot(bx - p.fixed[0], bz - p.fixed[2]) > 2.3) return;           // le ballon est déjà parti
    if (M.held === p) { M.held = null; b.pre = 0; try { b.agg.body.disablePreStep = true; } catch (e) {} }
    ballSetV(b, k.v[0], k.v[1], k.v[2]);
    touched(p.side, p, 0.3);
    log((p.gk ? 'gardien ' : '') + (k.kind === 'shot' ? 'tir' : k.kind === 'throw' ? 'touche jouée' : k.kind === 'gkthrow' ? 'relance' : 'passe') + ' ' + NAME(p.side) + ' ' + Math.round(Math.hypot(k.v[0], k.v[2])) + ' m/s');
    if (k.kind === 'shot') M.shots[p.side]++;
  }
  function touched(s, who, lock) {
    if (M.forcePass && M.forcePass !== who) M.forcePass = null;
    M.touchN++; M.lastTouch = s; M.owner = { side: s, who, t: M.time }; M.lockT[-s] = M.time + lock;
    if (M.restart && !M.restart.done && M.restart.side === s) { M.restart.done = true; if (M.phase === 'restart') M.phase = 'play'; }
  }
  function decide(p, s, b, bx, bz, rs) {
    const F = M.F, gx = F.cx - s * F.hl, dg = Math.hypot(gx - bx, F.cz - bz);
    const forced = M.forcePass === p; M.forcePass = null;
    if (rs && rs.kind === 'corner') return kick(p, 'pass', lob(bx, bz, F.cx - s * (F.hl - 8 - rand() * 4), F.cz + (rand() * 2 - 1) * 6, 6.5));
    if (rs) {
      const mate = bestMate(p, s, true, bx, bz);
      return kick(p, rs.kind === 'throw' ? 'throw' : 'pass', mate ? passVel(bx, bz, mate, rs.kind === 'throw' ? 3.2 : 0.6) : lob(bx, bz, bx - s * 15, F.cz), mate);
    }
    if (!forced && dg < F.shoot && Math.abs(bz - F.cz) < F.hw * 0.6 && (dg < F.shoot * 0.6 || rand() < 0.45)) return kick(p, 'shot', aim(s, bx, bz));
    const press = oppDist(s, p.fixed[0], p.fixed[2]);
    const mate = bestMate(p, s, forced, bx, bz);
    if (mate && (forced || press < 3.2 || rand() < 0.2)) return kick(p, 'pass', passVel(bx, bz, mate, Math.hypot(mate.x - bx, mate.z - bz) > 26 ? 5 : 0.5), mate);
    // dribble : un petit coup devant soi, vers le but, en évitant l'adversaire le plus proche
    let dx = -s, dz = (F.cz - bz) / F.hw * 0.35;
    const o = oppNear(s, bx, bz);
    if (o && o.d < 6 && (o.x - bx) * dx > -1) dz += (o.z > bz ? -1 : 1) * 0.9;
    if (Math.abs(bz - F.cz) > F.hw - 4) dz = F.cz > bz ? 0.6 : -0.6;
    const l = Math.hypot(dx, dz), sp = 4.8 + rand() * 1.2;
    ballSetV(b, dx / l * sp, 0.2, dz / l * sp);
    p.m.cool = M.time + 0.4; p.m.yaw = Math.atan2(dx, dz);
    touched(s, p, 0.45);
  }
  function touch(p, s, b, bx, bz, vx, vz) {
    const o = M.owner;
    // tacle : l'adversaire a le ballon dans les pieds ; ça ne marche pas à tous les coups
    if (o && o.side !== s && M.time - o.t < 0.7 && rand() > (o.who === 'human' ? 0.4 : 0.5)) { p.m.cool = M.time + 0.9; return; }
    const rs = M.restart && !M.restart.done && M.restart.side === s ? M.restart : null;
    if (M.recv && M.recv.q === p) M.recv = null;
    if (Math.hypot(vx, vz) > 2.5) ballSetV(b, vx * 0.3, 0, vz * 0.3);  // il amortit un ballon rapide
    touched(s, p, 0.45);
    decide(p, s, b, bx, bz, rs);
  }

  function outfield(p, s, dt, b, bx, by, bz, vx, vz) {
    const F = M.F, m = p.m;
    if (m.kick && M.time >= m.kick.at) strike(p, b, bx, bz);
    let tx, tz, spd;
    if (M.chase[s] === p) {
      const q = meet(p.fixed[0], p.fixed[2], CHASE, bx, bz, vx, vz);
      tx = q[0] + s * 0.35; tz = q[1]; spd = CHASE;               // par derrière, pour repartir vers l'avant
      if (Math.hypot(bx - p.fixed[0], bz - p.fixed[2]) < 0.95 && by < M.gy + 1.1 && m.cool <= M.time && !m.kick && M.time >= (M.lockT[s] || 0) && !M.held) touch(p, s, b, bx, bz, vx, vz);
    } else {
      [tx, tz] = spot(p, s, bx, bz);
      const d = Math.hypot(tx - p.fixed[0], tz - p.fixed[2]);
      spd = d > 6 ? RUN : d > 1.5 ? 3.2 : 1.6;
      if (M.restart && !M.restart.done && M.restart.side !== s) {          // remise en jeu adverse : à 5 m
        const ax = tx - bx, az = tz - bz, ad = Math.hypot(ax, az) || 1;
        if (ad < 5) { tx = bx + ax / ad * 5; tz = bz + az / ad * 5; }
      }
    }
    if (m.kick) spd = 0;                                            // pendant la frappe, il reste sur place
    moveTo(p, Math.max(F.cx - F.hl - 1, Math.min(F.cx + F.hl + 1, tx)), Math.max(F.cz - F.hw - 1, Math.min(F.cz + F.hw + 1, tz)), spd, dt);
  }
  function segDist(px, py, pz, a, bx, by, bz) {  // distance d'un point au trajet du ballon pendant cette image
    const dx = bx - a[0], dy = by - a[1], dz = bz - a[2], l2 = dx * dx + dy * dy + dz * dz;
    const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / l2)) : 0;
    return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py, a[2] + dz * t - pz);
  }
  function grab(p, s, b, save) {
    log((save ? 'arrêt' : 'ballon pris') + ' gardien ' + NAME(s));
    M.held = p; M.holdUntil = M.time + 1.4; p.m.dive = null; p.m.kick = null;
    touched(s, p, 0.6);
    if (!save) { once(p, 'catch'); p.m.lock = M.time + 0.8; }
    ballTo(b, p.fixed[0] - s * 0.5, M.gy + 1.0, p.fixed[2]);
    if (save) say('🧤 Arrêt du gardien ' + (s < 0 ? 'des X Bot' : 'de l’Équipe 38') + ' !', 2.2);
  }
  function release(p, s, b) {                    // le gardien relance : à la main vers un partenaire, sinon au pied
    const F = M.F, bx = b.body.position.x, bz = b.body.position.z, mate = bestMate(p, s, true, bx, bz);
    if (mate && Math.hypot(mate.x - bx, mate.z - bz) < 30) kick(p, 'gkthrow', passVel(bx, bz, mate, 2.2), mate);
    else kick(p, 'shot', lob(bx, bz, F.cx - s * F.hl * 0.1, F.cz + (rand() * 2 - 1) * F.hw * 0.5, 7));
  }
  function keeper(p, s, dt, b, bx, by, bz, vx, vz, prev) {
    const F = M.F, m = p.m, lineX = F.cx + s * (F.hl - 0.8);
    const live = M.phase === 'play' || M.phase === 'restart';
    if (m.kick && M.time >= m.kick.at) strike(p, b, bx, bz);
    if (M.held === p) {
      ballTo(b, p.fixed[0] - s * 0.5, M.gy + 1.0, p.fixed[2]);
      if (M.time >= M.holdUntil && !m.kick && live) release(p, s, b);
      if (M.time > M.holdUntil + 4) { M.held = null; b.pre = 0; try { b.agg.body.disablePreStep = true; } catch (e) {} ballSetV(b, -s * 9, 4, 0); m.kick = null; log('relance forcée'); }
      m.v = 0; m.yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      return;
    }
    if (m.dive) {                                                   // plongeon
      const dz = m.dive.z - p.fixed[2];
      p.fixed[2] += Math.sign(dz) * Math.min(Math.abs(dz), 7.5 * dt);
      if (m.dive.save && live && !M.held && segDist(p.fixed[0], M.gy + 0.9, p.fixed[2], prev, bx, by, bz) < 1.45) grab(p, s, b, true);
      if (m.dive && M.time >= m.dive.end) m.dive = null;      // (il a pu attraper le ballon juste avant)
      m.v = 0;
      return;
    }
    if (live && !M.held) {
      // un tir vers son but : il décide une fois s'il l'arrête, puis plonge du bon côté
      if (s * vx > 4.5 && m.seen !== M.touchN) {
        const tl = (lineX - bx) / vx;
        if (tl > 0 && tl < 2.6) {
          const zc = bz + vz * tl * 0.9;
          if (Math.abs(zc - F.cz) < F.gw + 0.7) {
            m.seen = M.touchN;
            const dz = zc - p.fixed[2], spd = Math.hypot(vx, vz);
            const chance = Math.max(0.12, Math.min(0.9, 1.08 - Math.abs(dz) / 4.4 - Math.max(0, spd - 13) / 24));
            const save = rand() < chance;
            once(p, Math.abs(dz) < 0.8 ? 'catch' : (dz > 0) === (s < 0) ? 'diveL' : 'diveR');
            m.lock = M.time + 1.1;
            m.dive = { z: save ? zc : p.fixed[2] + Math.sign(dz || 1) * Math.min(Math.abs(dz) * 0.5, 1.2), save, end: M.time + Math.min(1.2, tl + 0.5) };
            return;
          }
        }
      }
      // ballon lent dans sa surface : il sort le prendre s'il y arrive avant les attaquants
      const inBox = s * (bx - F.cx) > F.hl - M.box[0] && Math.abs(bz - F.cz) < M.box[1];
      const own = M.lastTouch === s && !(M.owner && M.time - M.owner.t > 3);
      if (inBox && !own && m.cool <= M.time && Math.hypot(vx, vz) < 7 && by < M.gy + 2.2 && (!M.restart || M.restart.done)) {
        const mine = reach(p.fixed[0], p.fixed[2], KEEP, bx, bz, vx, vz);
        let theirs = 9;
        for (const q of M.team[-s]) if (!q.benched) theirs = Math.min(theirs, reach(q.fixed[0], q.fixed[2], CHASE, bx, bz, vx, vz));
        if (s > 0 && M.hp) theirs = Math.min(theirs, reach(M.hp[0], M.hp[1], 6.5, bx, bz, vx, vz));
        if (mine < theirs + 0.6) {
          const q = meet(p.fixed[0], p.fixed[2], KEEP, bx, bz, vx, vz);
          moveTo(p, q[0], q[1], KEEP, dt);
          if (Math.hypot(bx - p.fixed[0], bz - p.fixed[2]) < 1.1 && M.time >= (M.lockT[s] || 0)) grab(p, s, b, false);
          return;
        }
      }
    }
    // placement : sur sa ligne, du côté du ballon, un peu sorti quand le ballon approche
    const tz = F.cz + Math.max(-(F.gw - 0.5), Math.min(F.gw - 0.5, (bz - F.cz) * 0.3));
    const tx = lineX - s * (s * (bx - F.cx) > F.hl - 25 ? 1.2 : 0.4);
    moveTo(p, tx, tz, 3.5, dt);
  }

  function unstick(b, bx, bz) {                  // une place libre (sol de la pelouse) à 2,5 ou 4 m
    const F = M.F, pe = scene.getPhysicsEngine();
    for (const r of [2.5, 4, 6]) for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + (bx > F.cx ? Math.PI : 0), x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r;
      if (Math.abs(x - F.cx) > F.hl - 1 || Math.abs(z - F.cz) > F.hw - 1) continue;
      const h = pe.raycast(new V(x, M.gy + 4, z), new V(x, M.gy - 2, z));
      if (h && h.hasHit && Math.abs(h.hitPointWorld.y - M.gy) < 0.12) { ballTo(b, x, M.gy + (b.rad || 0.11) + 0.05, z); say('Balle à terre', 1.8); log('balle à terre'); return; }
    }
  }
  // engagement, remises en jeu, buts, fin
  function placeHuman(x, z) {
    const G = window.__game, pl = G && G.player;
    if (!pl || !pl.cc) return;
    pl.cc.setPosition(new V(x, M.gy + 0.9 + 0.1, z));
    pl.cc.setVelocity(V.Zero());
    pl.yaw = Math.PI / 2; if (G.cam) G.cam.yaw = Math.PI / 2;     // face au but adverse
    M.hp = [x, z]; M.hvx = M.hvz = 0; M.skipHp = 2;
  }
  function kickoff(side) {
    const F = M.F, b = M.P.ballObj;
    M.next = side;
    log('engagement ' + NAME(side));
    M.phase = 'kickoff'; M.t = 0; M.held = null; M.restart = null; M.recv = null; M.lockT = { '-1': 0, '1': 0 }; M.lastTouch = side; M.owner = null;
    const [kx, kz] = KO(F);
    if (b) ballTo(b, kx, M.gy + b.rad + 0.03, kz);
    for (const s of [-1, 1]) for (const p of M.team[s]) {
      if (p.benched) continue;
      const [x, z] = home(p, s);
      setPos(p, x, z); endClip(p);
      p.m.kick = null; p.m.dive = null; p.m.lock = 0; p.m.cool = 0; p.m.v = 0; p.m.yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      p.holder.rotation.y = p.m.yaw;
      setAnim(p, p.gk ? 'gkIdle' : 'idle');
    }
    // celui qui engage se met au ballon ; il fera la première passe
    const outs = M.team[side].filter(p => !p.gk && !p.benched);
    const k = outs.sort((a, c) => a.m.slot[0] - c.m.slot[0] || Math.abs(a.m.slot[1]) - Math.abs(c.m.slot[1]))[0] || null;
    if (k) setPos(k, kx + side * 0.9, kz + 0.4);
    M.kicker = k;
    placeHuman(side < 0 ? kx - 2.5 : kx - 10, side < 0 ? kz - 2.5 : kz);
  }
  function outOfPlay(kind, side, x, z) {         // side : l'équipe qui remet le ballon en jeu
    log(kind + ' pour ' + NAME(side));
    M.phase = 'out'; M.t = 0; M.recv = null;
    M.restart = { kind, side, x, z, done: false };
    say({ throw: 'Touche', corner: 'Corner', goal: 'Six mètres' }[kind] + (side < 0 ? ' pour toi et les X Bot' : ' pour l’Équipe 38'), 2.6);
    sound('whistle', 0.25);
  }
  function setRestart(b) {
    const F = M.F, rs = M.restart;
    if (rs.kind === 'goal') {                    // six mètres : le gardien prend le ballon et relance
      const gk = M.team[rs.side].find(p => p.gk && !p.benched);
      if (gk) {
        M.restart = null; M.phase = 'play';
        setPos(gk, F.cx + rs.side * (F.hl - 2), F.cz + (rs.z > F.cz ? 1.5 : -1.5));
        grab(gk, rs.side, b, false); M.holdUntil = M.time + 1.6;
        return;
      }
    }
    ballTo(b, rs.x, M.gy + b.rad + 0.03, rs.z);
    M.phase = 'restart'; M.t = 0;
  }
  function goal(s) {                             // s : l'équipe qui marque
    log('BUT ' + NAME(s));
    M.score[s]++; M.phase = 'goal'; M.t = 0; M.next = -s; M.held = null; M.restart = null; M.recv = null;
    sound('roar', 0.55); sound('whistle', 0.4);
    const sc = M.score[-1] + ' – ' + M.score[1];
    toast(s < 0 ? '⚽ BUT ! ' + sc : '⚽ But de l’Équipe 38… ' + sc);
    say(s < 0 ? '⚽ BUT pour toi et les X Bot !' : '⚽ But de l’Équipe 38', 3.5);
    for (const p of M.team[s]) if (!p.benched) celebrate(p, pick(['victory', 'dance', 'clap', 'spin']));
    for (const p of M.team[-s]) if (!p.benched && rand() < 0.6) celebrate(p, 'defeat');
  }
  function endMatch() {
    M.phase = 'end'; M.t = 0; M.restart = null; M.held = null; M.left = 0;
    const b = M.P.ballObj;
    if (b) { b.pre = 0; try { b.agg.body.disablePreStep = true; } catch (e) {} }
    sound('whistle', 0.55); setTimeout(() => sound('whistle', 0.55), 500);
    const a = M.score[-1], c = M.score[1];
    // une prime de match (fusion/eco.js) : la victoire paie, le nul un peu
    const E = window.__fwEco, prize = E ? (a > c ? 2000 + 250 * a : a === c ? 500 : 0) : 0;
    if (prize) { try { E.earn(prize); } catch (e) {} }
    const txt = (a > c ? '🏆 Victoire ! ' + a + ' – ' + c : a < c ? 'Défaite ' + a + ' – ' + c + '… Revanche ?' : 'Match nul ' + a + ' – ' + c) + (prize ? ' · prime : +' + E.money(prize) : '');
    toast(txt); say(txt + ' · fin du match', 8);
    if (a > c) sound('roar', 0.5);
    for (const s of [-1, 1]) for (const p of M.team[s]) {
      if (p.benched) continue;
      celebrate(p, a === c ? 'clap' : M.score[s] > M.score[-s] ? pick(['victory', 'dance', 'clap', 'spin']) : 'defeat');
    }
  }
  function finishMatch(msg) {
    if (!M) return;
    const P = M.P, b = P.ballObj, gy = M.gy;
    M = null;
    board(false);
    for (const p of P.people || []) {
      if (p.kind !== 'fc') continue;
      endClip(p); p.m = null; p.face = p.face0;
      if (p.benched) {
        p.benched = false; p.fixed = p.home.slice(); placeNow(p);
        p.state = p.gk ? 'gk' : 'jogwait'; p.timer = 1 + rand() * 2; p.anim = null; setAnim(p, p.gk ? 'gkIdle' : 'idle');
      } else { p.state = 'back'; p.anim = null; p.fixed[1] = gy; setAnim(p, 'jog'); }
    }
    if (b) { b.pre = 0; try { b.agg.body.disablePreStep = true; b.agg.body.setLinearDamping(0.45); b.agg.body.setAngularDamping(0.6); } catch (e) {} }
    looseBalls(P, false);
    toast(msg);
  }
  // le ballon d'origine du stade (posé au point central, sans collision) : caché pendant le match, remis ensuite
  const hidden = [];
  function looseBalls(P, hide) {
    if (hide) {
      const F = PITCH[P.id];
      for (const m of scene.meshes) {
        if (!m.metadata || !m.metadata.fwLoose || !m.isEnabled() || m.isDisposed()) continue;
        const c = m.getBoundingInfo().boundingBox.centerWorld;
        if (Math.abs(c.x - F.cx) < F.hl && Math.abs(c.z - F.cz) < F.hw) { m.setEnabled(false); hidden.push(m); }
      }
    } else {
      while (hidden.length) {
        const m = hidden.pop();
        if (m.isDisposed()) continue;
        const sib = m.parent && m.parent.getChildMeshes(true).find(q => q !== m && !q.isDisposed());
        m.setEnabled(sib ? sib.isEnabled() : true);         // comme le reste du stade (caché s'il est loin)
      }
    }
  }

  async function startMatch(P) {
    const F = PITCH[P.id], G = window.__game, pl = G && G.player;
    if (M || !F || P.state !== 'on' || !P.ballObj || !pl || pl.alive === false || (G && G.driving)) return;
    const ys = P.people.filter(p => p.kind === 'fc').map(p => p.fixed[1]).sort((a, c) => a - c);
    if (!ys.length) return;
    M = { P, F, phase: 'load', time: 0, t: 0, left: F.mins * 60, score: { '-1': 0, '1': 0 }, shots: { '-1': 0, '1': 0 }, gy: ys[ys.length >> 1],
      team: { '-1': [], '1': [] }, chase: { '-1': null, '1': null }, lockT: { '-1': 0, '1': 0 }, touchN: 0, msg: '', msgT: 0,
      damp: 0.26, lin: 0.2, ang: 0.35, log: [], next: -1, box: [Math.min(16.5, F.hl * 0.3), Math.min(20, F.hw * 0.6)], awayT: 0, hvx: 0, hvz: 0 };
    const me = M;
    board(true); say('⚽ Les joueurs se préparent…', 30); drawBoard();
    try {
      const anim = {};
      for (const k of ['run', 'kick', 'pass', 'throwIn', 'diveL', 'diveR', 'catch', 'throw']) {
        try { anim[k] = (await load(FCM[k])).animationGroups[0]; } catch (e) { console.warn('fusion: match anim', k, e); }
      }
      if (M !== me || P.state !== 'on' || !P.ballObj) { if (M === me) finishMatch(''); return; }
      for (const p of P.people) {
        if (p.kind !== 'fc') continue;
        for (const k in anim) if (anim[k] && !p.fc[k] && (p.gk || !/^(diveL|diveR|catch|throw)$/.test(k))) p.fc[k] = retarget(anim[k], p, k);
      }
    } catch (e) { console.warn('fusion: match', e); if (M === me) finishMatch('⚽ Le match n’a pas pu commencer'); return; }
    for (const p of P.people) if (p.kind === 'fc') { M.team[p.side].push(p); endClip(p); p.state = 'match'; p.target = null; p.fixed[1] = M.gy; }
    // tu remplaces l'attaquant le plus avancé des X Bot ; il regarde le match depuis le banc
    const xs = M.team[-1].filter(p => !p.gk), bench = xs[xs.length - 1];
    if (bench) { bench.benched = true; bench.holder.setEnabled(false); if (bench.play) bench.play.stop(); bench.play = null; bench.anim = null; }
    for (const s of [-1, 1]) {
      const outs = M.team[s].filter(p => !p.gk && !p.benched), f = form(outs.length + (s < 0 && bench ? 1 : 0));
      outs.forEach((p, i) => { p.m = { slot: f[i], cool: 0, lock: 0, v: 0, yaw: 0 }; });
      for (const p of M.team[s]) if (p.gk || p.benched) p.m = { slot: [1, 0], cool: 0, lock: 0, v: 0, yaw: 0 };
    }
    matchBall(P.ballObj); M.ball = P.ballObj;
    looseBalls(P, true);
    if (pl.selectWeapon) { try { pl.selectWeapon(0); } catch (e) {} }
    kickoff(-1);
    sound('whistle', 0.5);
    toast(PHONE ? '⚽ Match ! Pied : tirer · Tir : passer · cours avec le ballon pour dribbler' : '⚽ Match ! C : tirer · clic : passer · cours avec le ballon pour dribbler');
    say('Tu joues avec les X Bot (vers les x croissants) · ' + F.mins + ' min', 4);
  }

  function matchUpdate(dt, pos, hud) {
    const P = M.P, F = M.F, G = window.__game, pl = G && G.player;
    drawBoard();
    if (M.phase === 'load') return;
    M.time += dt; M.t += dt;
    // fin du match si tu pars : voiture, autre jeu, KO, ou loin du terrain
    if (G && G.driving) return finishMatch('⚽ Match arrêté : tu es monté dans un véhicule');
    if (!pl || pl.alive === false) return finishMatch('⚽ Match arrêté');
    if (G.miniGameOpen && G.miniGameOpen()) return finishMatch('');
    const away = Math.abs(pos.x - F.cx) > F.hl + 20 || Math.abs(pos.z - F.cz) > F.hw + 20;
    M.awayT = away ? M.awayT + dt : 0;
    if (M.awayT > 5) return finishMatch(M.phase === 'end' ? '' : '⚽ Match arrêté : tu as quitté le terrain');
    const b = P.ballObj;
    if (!b) { M.noBall = (M.noBall || 0) + dt; if (M.noBall > 8) finishMatch('⚽ Match arrêté'); return; }
    M.noBall = 0;
    if (M.ball !== b) { M.ball = b; matchBall(b); M.prev = null; }
    if (b.pre && --b.pre === 0 && !M.held) { try { b.agg.body.disablePreStep = true; } catch (e) {} }
    const bp = b.body.position, bx = bp.x, by = bp.y, bz = bp.z, v = ballVel(b), vx = v.x, vz = v.z;
    const prev = M.prev || [bx, by, bz];
    M.prev = [bx, by, bz];
    const TR = window.__fwTrace; if (TR && TR.length < 800) TR.push([+M.time.toFixed(2), M.phase, M.held ? 1 : 0, +prev[0].toFixed(2), +bx.toFixed(2), +by.toFixed(2), +bz.toFixed(2), b.pre || 0, +vx.toFixed(1), +dt.toFixed(3)]);
    // toi : position et vitesse
    if (M.skipHp > 0) { M.skipHp--; M.hp = [pos.x, pos.z]; }
    else {
      const k = Math.min(1, dt * 8), ld = Math.max(dt, 1e-3);
      if (M.hp) { M.hvx += ((pos.x - M.hp[0]) / ld - M.hvx) * k; M.hvz += ((pos.z - M.hp[1]) / ld - M.hvz) * k; }
      M.hp = [pos.x, pos.z];
    }
    if (hud && !hud.hint && (M.phase === 'play' || M.phase === 'restart')) hud.hint = PHONE ? '⚽ Pied : tirer · Tir : passer · cours avec le ballon' : '⚽ C : tirer · clic : passer · cours avec le ballon';
    const ph = M.phase;
    if (ph === 'play' || ph === 'restart' || ph === 'out') {
      M.left -= dt;
      if (M.left <= 0) return endMatch();
    }
    if (ph === 'kickoff' && M.t > 2.2) { M.phase = 'play'; M.t = 0; M.forcePass = M.kicker; sound('whistle', 0.35); }
    else if (ph === 'goal' && M.t > 3.6) { M.phase = 'reset'; M.t = 0; for (const s of [-1, 1]) for (const p of M.team[s]) endClip(p); }
    else if (ph === 'out' && M.t > 1.3) { setRestart(b); return; }      // le ballon vient d'être posé : on reprend à l'image suivante
    else if (ph === 'restart' && M.t > 7 && M.restart) { M.restart.done = true; M.phase = 'play'; }
    else if (ph === 'end' && M.t > 8) return finishMatch('');

    if (M.phase === 'reset') {
      let all = true;
      for (const s of [-1, 1]) for (const p of M.team[s]) {
        if (p.benched) continue;
        const [x, z] = home(p, s);
        if (moveTo(p, x, z, 7, dt) > 0.4) all = false;
        moveAnim(p, bx, bz);
      }
      if (all || M.t > 3.5) kickoff(M.next);
    } else if (M.phase === 'play' || M.phase === 'restart' || M.phase === 'out') {
      const live = M.phase !== 'out';
      // qui va au ballon dans chaque équipe : celui qui l'atteint le plus vite
      for (const s of [-1, 1]) {
        let best = null, bt = 1e9;
        if (live && !M.held && !(M.restart && !M.restart.done && M.restart.side !== s)) {
          for (const p of M.team[s]) {
            if (p.gk || p.benched || p.m.cool > M.time + 0.15) continue;
            let t = reach(p.fixed[0], p.fixed[2], CHASE, bx, bz, vx, vz);
            if (p === M.chase[s]) t -= 0.35;
            if (M.recv && M.recv.q === p && M.recv.until > M.time) t -= 2;
            if (t < bt) { bt = t; best = p; }
          }
          const fp = M.forcePass;
          if (fp && fp.side === s && !fp.benched && fp.m.cool <= M.time) best = fp;       // l'engagement
          else if (s < 0 && best && M.hp) {                  // ton équipe te laisse le ballon quand tu es dessus
            const mine = reach(M.hp[0], M.hp[1], 6, bx, bz, vx, vz);
            if (Math.hypot(bx - M.hp[0], bz - M.hp[1]) < 4 && mine <= bt + 0.4) best = null;
            else if (M.owner && M.owner.who === 'human' && M.time - M.owner.t < 0.8) best = null;
          }
        }
        M.chase[s] = best;
      }
      for (const s of [-1, 1]) for (const p of M.team[s]) {
        if (p.benched) continue;
        if (p.gk) keeper(p, s, dt, b, bx, by, bz, vx, vz, prev); else outfield(p, s, dt, b, bx, by, bz, vx, vz);
      }
      // les joueurs ne se marchent pas dessus
      const all = M.team[-1].concat(M.team[1]);
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const p = all[i], q = all[j];
        if (p.benched || q.benched) continue;
        const dx = q.fixed[0] - p.fixed[0], dz = q.fixed[2] - p.fixed[2], d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 0.85) {
          const push = (0.85 - d) / 2, ux = dx / d * push, uz = dz / d * push;
          const pc = M.chase[p.side] === p || p.gk, qc = M.chase[q.side] === q || q.gk;
          if (!pc) { p.fixed[0] -= ux * (qc ? 2 : 1); p.fixed[2] -= uz * (qc ? 2 : 1); }
          if (!qc) { q.fixed[0] += ux * (pc ? 2 : 1); q.fixed[2] += uz * (pc ? 2 : 1); }
        }
      }
      for (const s of [-1, 1]) for (const p of M.team[s]) if (!p.benched) moveAnim(p, bx, bz);
      // toi avec le ballon : il reste devant tes pieds quand tu cours
      if (live && !M.held && (M.phase === 'play' || (M.restart && M.restart.side < 0)) && M.hp) {
        const d = Math.hypot(bx - M.hp[0], bz - M.hp[1]);
        if (d < 1.2 && by < M.gy + 1.3 && M.time >= (M.lockT[-1] || 0) && M.time >= (M.hkT || 0)) {
          const o = M.owner, mine = o && o.who === 'human' && M.time - o.t < 0.3;
          if (mine) { o.t = M.time; M.lastTouch = -1; } else touched(-1, 'human', 0.45);
          // ta course voulue (le ballon te bloquerait sinon) : il part devant toi à ta vitesse
          const want = pl && (pl.desired || pl.velocity), ix = want ? want.x : M.hvx, iz = want ? want.z : M.hvz, sp = Math.hypot(ix, iz);
          if (sp > 1) {
            const ux = ix / sp, uz = iz / sp, ahead = ((bx - M.hp[0]) * ux + (bz - M.hp[1]) * uz) / (d || 1);
            if (ahead > 0.2 || d < 0.6) {
              const tx = M.hp[0] + ux * 0.95, tz = M.hp[1] + uz * 0.95;
              ballSetV(b, ix * 1.08 + (tx - bx) * 4, Math.min(v.y, 0.5), iz * 1.08 + (tz - bz) * 4);
            }
          }
        }
      }
      // ballon coincé en hauteur (sur un but, un décor) : on le repose sur le terrain
      const slow = Math.hypot(vx, vz) < 0.3 && Math.abs(v.y) < 0.3;
      M.stuckT = live && !M.held && slow && by > M.gy + 0.9 ? (M.stuckT || 0) + dt : 0;
      if (M.stuckT > 2.5) { M.stuckT = 0; ballTo(b, Math.max(F.cx - F.hl + 3, Math.min(F.cx + F.hl - 3, bx)), M.gy + b.rad + 0.3, Math.max(F.cz - F.hw + 3, Math.min(F.cz + F.hw - 3, bz))); say('Balle à terre', 1.8); log('balle à terre (en hauteur)'); return; }
      if (!M.stk || Math.hypot(bx - M.stk.x, bz - M.stk.z) > 1.5 || !live || M.held) M.stk = { x: bx, z: bz, t: M.time, n: M.touchN };
      else if (M.time - M.stk.t > 4 && M.touchN - M.stk.n >= 4) { unstick(b, bx, bz); M.stk = null; return; }
      // but, sortie de but, touche
      if (live && !M.held) {
        const r = b.rad || 0.11, th = r + 0.05;                      // le ballon entier a passé la ligne
        for (const s of [-1, 1]) {                                   // s : l'équipe qui défend ce but
          const lx = F.cx + s * F.hl;
          if (s * (prev[0] - lx) <= th && s * (bx - lx) > th) {      // le passage d'une image à l'autre, même à petite vitesse
            const f = Math.max(0, Math.min(1, (lx + s * th - prev[0]) / ((bx - prev[0]) || 1e-6))), zc = prev[2] + (bz - prev[2]) * f, yc = prev[1] + (by - prev[1]) * f;
            log('ligne de but ' + NAME(s) + ' z ' + (zc - F.cz).toFixed(2) + ' h ' + (yc - M.gy).toFixed(2) + ' (' + prev.map(q => q.toFixed(1)) + ' → ' + [bx, by, bz].map(q => q.toFixed(1)) + ')');
            if (Math.abs(zc - F.cz) < F.gw && yc < M.gy + 2.44 + r) goal(-s);
            else if (M.lastTouch === s) outOfPlay('corner', -s, F.cx + s * (F.hl - 0.6), F.cz + (zc > F.cz ? 1 : -1) * (F.hw - 0.6));
            else outOfPlay('goal', s, F.cx + s * (F.hl - 5.5), zc);
            break;
          }
        }
        if (M.phase === 'play' || M.phase === 'restart') {
          if (Math.abs(bz - F.cz) > F.hw + r + 0.05) outOfPlay('throw', -(M.lastTouch || 1), Math.max(F.cx - F.hl + 1, Math.min(F.cx + F.hl - 1, bx)), F.cz + (bz > F.cz ? 1 : -1) * (F.hw - 0.4));
          else if (Math.abs(bx - F.cx) > F.hl + 3) outOfPlay('goal', bx > F.cx ? 1 : -1, F.cx + (bx > F.cx ? 1 : -1) * (F.hl - 5.5), F.cz);   // passé à côté sans croiser la ligne (ballon posé dehors)
        }
      }
    } else if (M.phase === 'kickoff' || M.phase === 'goal' || M.phase === 'end') {
      for (const s of [-1, 1]) for (const p of M.team[s]) { if (p.benched) continue; p.m.v = 0; if (!p.clip) moveAnim(p, bx, bz); }
      if (M.phase === 'kickoff' && b && !b.pre) { const [kx, kz] = KO(F); if (Math.hypot(bx - kx, bz - kz) > 0.4) ballTo(b, kx, M.gy + b.rad + 0.03, kz); }
    }
    // placer et tourner chaque joueur
    for (const s of [-1, 1]) for (const p of M.team[s]) {
      if (p.benched) continue;
      const h = p.holder;
      h.position.set(p.fixed[0], p.fixed[1], p.fixed[2]);
      h.rotation.y = angle(h.rotation.y, p.m.yaw, Math.min(1, dt * 10));
    }
  }

  // le joueur frappe (C) ou fait une passe (clic) pendant le match
  function humanKick(kind, pl, pos) {
    if (!M || M.held || !M.P.ballObj) return false;
    if (!(M.phase === 'play' || (M.phase === 'restart' && M.restart && M.restart.side < 0))) return false;
    const F = M.F, b = M.P.ballObj, bx = b.body.position.x, bz = b.body.position.z;
    const yaw = typeof pl.yaw === 'number' ? pl.yaw : 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const dx = bx - pos.x, dz = bz - pos.z, d = Math.hypot(dx, dz);
    if (d > 2.2 || b.body.position.y > M.gy + 1.6 || (d > 0.7 && (dx * fx + dz * fz) / d < 0)) return false;
    let v;
    if (kind === 'shot') {
      const gx = F.cx + F.hl + 1, gdx = gx - bx, gdz = F.cz - bz, gd = Math.hypot(gdx, gdz) || 1;
      if ((gdx * fx + gdz * fz) / gd > 0.5) {                      // tourné vers le but : on vise entre les poteaux
        let tz = fx > 0.05 ? bz + fz / fx * (gx - bx) : F.cz;
        tz = Math.max(F.cz - F.gw + 0.55, Math.min(F.cz + F.gw - 0.55, tz));
        const ax = gx - bx, az = tz - bz, ad = Math.hypot(ax, az) || 1;
        v = [ax / ad * SHOT, 2.4, az / ad * SHOT];
      } else v = [fx * SHOT, 2.4, fz * SHOT];
      M.shots[-1]++;
    } else {
      let best = null, bs = -1e9;
      for (const q of M.team[-1]) {
        if (q.benched || q.gk) continue;
        const qx = q.fixed[0] - bx, qz = q.fixed[2] - bz, qd = Math.hypot(qx, qz);
        if (qd < 3 || qd > 50) continue;
        const c = (qx * fx + qz * fz) / qd;
        if (c < 0.76) continue;                                      // dans la direction où tu regardes
        const sc = c * 12 - qd * 0.1;
        if (sc > bs) { bs = sc; best = { q, x: q.fixed[0], z: q.fixed[2] }; }
      }
      if (best) { v = passVel(bx, bz, best, Math.hypot(best.x - bx, best.z - bz) > 26 ? 4.5 : 0.5); M.recv = { q: best.q, until: M.time + 3.2 }; }
      else v = [fx * 12, 0.8, fz * 12];
    }
    ballSetV(b, v[0], v[1], v[2]);
    touched(-1, 'human', 0.3);
    M.owner.t = M.time - 1; M.hkT = M.time + 0.45;
    return true;
  }

  /* ------------------------------------------------------------ l'octogone ---------------- */
  // F au milieu de l'octogone de Fusion Fighters : le vrai combat du jeu (le ninja) vient se battre ici.
  const OCT = { x: 700, z: 125 };
  let fightSpot = null;
  function startFight() {
    const K = window.__kitFight, G = window.__game;
    if (!K || K.state !== 'none' || !G || !G.player || G.player.alive === false || G.driving || M) return;
    const P = POPS.find(q => q.id === 'octogone'), f = P && P.state === 'on' && P.people[0];
    let top = f ? f.fixed[1] : ground(OCT.x, OCT.z);
    if (top == null || top < -1 || top > 6) top = 0;
    fightSpot = { x: OCT.x, z: OCT.z, top, pad: { x: OCT.x - 1.5, z: OCT.z - 8 }, padY: top, msg: '🥊 Combat dans l’octogone ! Mets le ninja KO' };
    K.start(fightSpot);
  }
  function octoUpdate(P) {
    const K = window.__kitFight;
    const busy = !!(K && fightSpot && K.state !== 'none' && K.spot === fightSpot);
    const ninja = P.people[0], ref = P.people[1];
    if (busy && !P.busy) {
      P.busy = true;
      if (ninja) ninja.benched = true;                               // le vrai ninja du jeu prend sa place
      if (ref) {                                                     // l'autre combattant devient l'arbitre, dans un coin
        ref.saved = { fixed: ref.fixed.slice(), face: ref.face };
        ref.fixed = [OCT.x - 3.9, ref.fixed[1], OCT.z + 3.6];
        ref.face = Math.atan2(OCT.x - ref.fixed[0], OCT.z - ref.fixed[2]);
        ref.state = 'watch'; setAnim(ref, 'idle'); placeNow(ref);
      }
    }
    if (busy && K.state === 'end' && ref && ref.state === 'watch' && P.c27 && P.c27.clap) { ref.state = 'cheer'; ref.clip = P.c27.clap; ref.t = 0; ref.anim = 'clap'; }
    if (!busy && P.busy) {
      P.busy = false;
      if (ninja) ninja.benched = false;
      if (ref && ref.saved) {
        endClip(ref); ref.fixed = ref.saved.fixed; ref.face = ref.saved.face; ref.saved = null;
        ref.state = 'fight'; ref.timer = 1.5; ref.anim = null; setAnim(ref, 'idle'); placeNow(ref);
      }
    }
  }

  // les endroits où F lance un jeu dans le monde
  function spotAt(x, z) {
    if (M) return null;
    for (const P of POPS) {
      const F = PITCH[P.id];
      if (!F || P.state !== 'on' || !P.ballObj) continue;
      if (Math.hypot(x - F.cx, z - F.cz) < 4) return P.spot || (P.spot = { label: '⚽ Jouer le match (' + F.name + ')', go: () => startMatch(P) });
    }
    const K = window.__kitFight;
    if (K && K.state === 'none' && Math.hypot(x - OCT.x, z - OCT.z) < 4.5) return OCT.spot || (OCT.spot = { label: '🥊 Combat dans l’octogone', go: startFight });
    return null;
  }
  const isSpot = l => /^(⚽ Jouer le match|🥊 Combat dans l’octogone)/.test(String(l || ''));

  /* ------------------------------------------------------------ les clients des taxis ---- */
  // Pour le métier de taxi (fusion/eco.js) : une personne attend au bord du trottoir en regardant la rue, marche
  // jusqu'à la portière arrière quand le taxi s'arrête, monte (on ne la voit plus), descend à l'arrivée, puis s'en va
  // à pied dans les rues comme un passant. Si on la renverse ou la frappe, elle s'enfuit comme les autres.
  const CLIENTS = { id: 'clients', c: [0, 0], act: 1e12, state: 'on', people: [] };
  let clientSeq = 0;
  const clientOf = id => (id ? CLIENTS.people.find(p => p.client === id) : null) || null;
  const groundY = (x, z, fb) => { const y = ground(x, z); return y != null && y > W.LEVEL - 0.2 && y < 1.2 ? y : fb; };
  // pas le pilote de course en combinaison et casque : on ne hèle pas un taxi casque sur la tête
  const CLIENT_MODELS = CROWD_MODELS.filter(u => !/pnj_pilote/.test(u));
  async function clientSpawn(x, z, face) {
    await loadClips();
    const url = CLIENT_MODELS[Math.floor(rand() * CLIENT_MODELS.length)];
    const p = spawn(await load(url), 1.64 + rand() * 0.2);
    p.kind = 'human'; p.stander = true; p.fixed = [x, groundY(x, z, 0.15), z]; p.face = face || 0;
    p.state = 'stand'; p.client = ++clientSeq; setAnim(p, 'idle');
    placeNow(p);
    CLIENTS.people.push(p);
    return p.client;
  }
  function clientDrop(p) {
    const i = CLIENTS.people.indexOf(p);
    if (i >= 0) CLIENTS.people.splice(i, 1);
    dispose(p);
  }
  const clientApi = {
    spawn: clientSpawn,
    // marcher jusqu'à (x, z), puis se tourner vers face (radians) si on le donne
    walkTo(id, x, z, face, speed) {
      const p = clientOf(id); if (!p || !p.fixed) return false;
      p.goal = [x, groundY(x, z, p.fixed[1]), z]; p.goalFace = face == null ? null : face; p.gs = speed || 1.35;
      p.state = 'goto'; p.arrived = false; p.benched = false;
      return true;
    },
    stop(id) { const p = clientOf(id); if (!p || !p.fixed) return false; p.state = 'stand'; p.arrived = false; setAnim(p, 'idle'); return true; },
    face(id, a) { const p = clientOf(id); if (!p || !p.fixed) return false; p.face = a; return true; },
    hide(id) { const p = clientOf(id); if (!p) return false; p.benched = true; p.state = 'stand'; return true; },
    show(id, x, z, face) {
      const p = clientOf(id); if (!p) return false;
      p.benched = false; p.path = null; p.stander = true; p.fixed = [x, groundY(x, z, 0.15), z]; p.face = face || 0;
      p.state = 'stand'; p.arrived = false; p.anim = null; setAnim(p, 'idle'); placeNow(p);
      return true;
    },
    // il s'en va à pied (puis disparaît une fois loin ou au bout d'un moment)
    leave(id) {
      const p = clientOf(id); if (!p) return false;
      p.client = 0; p.benched = false; p.leaving = performance.now();
      if (p.fixed && unfix(p)) { p.state = 'walk'; setAnim(p, 'walk'); }
      return true;
    },
    remove(id) { const p = clientOf(id); if (!p) return false; clientDrop(p); return true; },
    state(id) {
      const p = clientOf(id); if (!p) return null;
      const q = p.holder.position;
      return { state: p.state, anim: p.anim, hidden: !!p.benched, fixed: !!p.fixed, arrived: !!p.arrived, at: [q.x, q.y, q.z].map(v => Math.round(v * 100) / 100), face: Math.round(p.holder.rotation.y * 100) / 100 };
    },
    get count() { return CLIENTS.people.length; },
  };
  function clientsTick(now, pos) {
    for (const p of CLIENTS.people.slice()) {
      if (!p.leaving) continue;
      const d = Math.hypot(p.holder.position.x - pos.x, p.holder.position.z - pos.z);
      if (d > 90 || now - p.leaving > 60000) clientDrop(p);
    }
  }

  window.__fwLife = {
    init(kit, world) { B = kit; scene = kit.scene; V = kit.S; W = world; last = performance.now(); if (POPS.indexOf(CROWD) < 0) POPS.push(CROWD); if (POPS.indexOf(CLIENTS) < 0) POPS.push(CLIENTS); },
    update(pos, hud, sdt) {
      if (!B || !pos) return;
      // le pas fixe du jeu (1/60 s, jusqu'à 4 pas par image) : les habitants, les joueurs et le ballon vont au même rythme
      const now = performance.now(), dt = sdt > 0 && sdt <= 0.1 ? sdt : Math.min(0.1, (now - last) / 1000);
      last = now; frame++;
      // plus de 150 m/s d'une image à l'autre : une téléportation (livraison, réapparition), pas une vitesse
      if (lastPos && dt > 0) { const v = Math.hypot(pos.x - lastPos[0], pos.z - lastPos[1]) / dt; speed = v > 150 ? 0 : speed * 0.7 + 0.3 * v; }
      lastPos = [pos.x, pos.z];
      react(now, pos);
      try { crowdTick(now, pos); } catch (e) { if (CROWD.fail++ < 3) console.warn('fusion: foule', e); }
      clientsTick(now, pos);
      if (window.__fwNav) { const all = []; for (const P of POPS) if (P.people) for (const p of P.people) if (p.path || p.ag) all.push(p); window.__fwNav.tick(navEnv, pos, all, dt); }
      for (const P of POPS) {
        const d = Math.hypot(pos.x - P.c[0], pos.z - P.c[1]);
        if (P.state === 'on' || P.state === 'loading') { if (d > P.act + 120) deactivate(P); }
        else if (d < P.act && frame % 30 === 0 && !(P.retry > now) && areaLoaded(P.c[0], P.c[1], (P.r || 60) + 20)) activate(P);
        if (P.state !== 'on') continue;
        const inMatch = !!(M && M.P === P);
        if (inMatch) matchUpdate(dt, pos, hud);
        if (P.id === 'octogone') octoUpdate(P);
        const bo = P.ballObj;
        if (bo && !bo.again && bo.body.position.y < W.LEVEL - 2) {
          bo.again = true;
          setTimeout(() => {
            if (P.ballObj !== bo || P.state !== 'on') return;
            disposeBall(bo); P.ballObj = null;
            spawnBall(P).then(b => { if (P.state === 'on' && !P.ballObj) P.ballObj = b; else disposeBall(b); }).catch(() => {});
          }, 4000);
        }
        for (const p of P.people) {
          const pd = Math.hypot(pos.x - p.holder.position.x, pos.z - p.holder.position.z);
          const vis = !p.benched && !p.parked && pd < (p.near || (PHONE ? 140 : 220));
          if (p.holder.isEnabled() !== vis) { p.holder.setEnabled(vis); if (p.play) { if (vis) p.play.play(true); else p.play.pause(); } }
          if (!vis) continue;
          if (!(inMatch && p.kind === 'fc')) step(p, dt, pos);
          if (pd < (PHONE ? 70 : 120) || frame % 4 === 0) animate(p, pd < 120 ? dt : dt * 4);
        }
      }
    },
    // chaque habitant visible (pour les ombres de contact de fusion/fx.js) : cb(x, y, z, chien ?)
    eachPerson(cb) {
      for (const P of POPS) {
        if (P.state !== 'on') continue;
        for (const p of P.people || []) {
          if (p.parked || p.benched || p.state === 'fall' || !p.holder.isEnabled()) continue;
          const q = p.holder.position; cb(q.x, q.y, q.z, p.kind === 'dog');
        }
      }
    },
    get pops() { return POPS.map(P => ({ id: P.id, state: P.state || 'off', n: (P.people || []).length, ball: P.ballObj ? [P.ballObj.body.position.x, P.ballObj.body.position.y, P.ballObj.body.position.z].map(v => Math.round(v * 100) / 100) : null, people: (P.people || []).filter(p => !p.parked).map(p => ({ kind: p.kind, anim: p.anim, state: p.state, at: [p.holder.position.x, p.holder.position.y, p.holder.position.z].map(v => Math.round(v * 10) / 10) })) })); },
    spotAt, isSpot,
    // d'autres modules ajoutent leurs habitants (le personnel des banques, cafés, épiceries, armureries, hôpitaux)
    addPops(list) { let n = 0; for (const P of list || []) if (P && P.id && P.c && !POPS.some(q => q.id === P.id)) { POPS.push(P); n++; } return n; },
    get crowd() { return { max: CROWD_MAX, want: crowdWanted(), n: CROWD.people.length, active: CROWD.people.filter(p => !p.parked).length, fail: CROWD.fail }; },
    // (pour les essais) les passants qui marchent, et ceux qui sont sur la chaussée
    // (ceux qui traversent sur un passage piéton sont comptés à part : xs ; hors des bandes : xbad)
    onRoadCount() {
      let n = 0, on = 0, xs = 0, xbad = 0; const at = [];
      for (const P of POPS) {
        if (P.state !== 'on') continue;
        for (const p of P.people || []) {
          if (p.parked || p.benched || !p.path || p.state !== 'walk') continue;
          n++; const q = p.holder.position;
          if (p.xg && p.xg.ph === 'cross') { xs++; const X = p.xg; if (Math.abs((q.x - X.x) * X.dx + (q.z - X.z) * X.dz) > X.half + 0.3) xbad++; continue; }
          if (onRoad(q.x, q.z)) { on++; if (at.length < 8) at.push([Math.round(q.x), Math.round(q.z), P.id]); }
        }
      }
      return { n, on, at, xs, xbad };
    },
    // les traversées : combien de passants ont prévu, commencé, fini, renoncé ; qui attend ou traverse en ce moment
    get xing() {
      const now = [];
      for (const p of CROWD.people) if (!p.parked && p.xg) now.push({ id: p.xg.id, ph: p.xg.ph, st: p.state, w: Math.round(p.xg.w * 10) / 10, at: [Math.round(p.holder.position.x * 10) / 10, Math.round(p.holder.position.z * 10) / 10] });
      return Object.assign({}, xStats, { now });
    },
    client: clientApi,
    // (pour les essais, tools/probe_recast.js) chaque passant de la foule : place exacte, état, sur un passage piéton ou non
    walkers() {
      return CROWD.people.map((p, i) => ({ i, on: !p.parked, x: p.holder.position.x, y: p.holder.position.y, z: p.holder.position.z, st: p.state, xg: p.xg ? p.xg.ph : null, ag: !!p.ag, nav: !!(p.path && p.path.nav), dir: p.dir }));
    },
    get navStat() { return navStat; },
    // des paires de passants face à face sur le même trottoir : [i, j] de chaque paire
    faceOff() {
      const L = CROWD.people.filter(p => !p.parked), out = [];
      for (let k = 0; k + 1 < L.length; k += 2) {
        const a = L[k], b = L[k + 1], h = a.holder.position, N = navAt(h.x, h.z), path = a.path && a.path.length > 6 && !a.xg ? a.path : null;
        if (!path || (window.__fwNav && window.__fwNav.on && !N)) continue;
        crowdPlace(a, path); a.s = 0; a.dir = 1; placeNow(a);
        crowdPlace(b, path); b.s = path.length - 1; b.dir = -1; placeNow(b);
        out.push([CROWD.people.indexOf(a), CROWD.people.indexOf(b)]);
      }
      return out;
    },
    // (pour les essais) où sont les gens en ce moment (passants des quartiers et foule)
    peopleAt() {
      const out = [];
      for (const P of POPS.concat([CROWD])) { if (P.state !== 'on') continue; for (const p of P.people || []) if (!p.parked && p.holder) out.push([Math.round(p.holder.position.x * 10) / 10, Math.round(p.holder.position.z * 10) / 10]); }
      return out;
    },
    get carHits() { return carHits; },
    get match() { return M ? { id: M.P.id, phase: M.phase, score: [M.score[-1], M.score[1]], left: Math.round(M.left * 10) / 10, touches: M.touchN, shots: [M.shots[-1], M.shots[1]], held: !!M.held, restart: M.restart ? M.restart.kind + ':' + M.restart.side : null, last: M.lastTouch, msg: M.msgT > M.time ? M.msg : '', time: Math.round(M.time * 10) / 10, log: M.log.slice(-25) } : null; },
    // pour les essais automatiques : comme si le joueur frappait ou tirait
    test: {
      startMatch(id) { const P = POPS.find(q => q.id === id); return P ? startMatch(P) : null; },
      ballState(id) { const P = POPS.find(q => q.id === id), b = P && P.ballObj; if (!b) return null; const v = ballVel(b), r = x => Math.round(x * 1000) / 1000; return { p: [b.body.position.x, b.body.position.y, b.body.position.z].map(r), v: [v.x, v.y, v.z].map(r), pre: b.pre || 0, rad: b.rad }; },
      warmBall(id, vx, vy, vz, lin, ang) { const P = POPS.find(q => q.id === id), b = P && P.ballObj; if (!b) return false; try { if (lin != null) b.agg.body.setLinearDamping(lin); if (ang != null) b.agg.body.setAngularDamping(ang); } catch (e) {} ballSetV(b, vx, vy, vz); return true; },
      endSoon(s) { if (M) M.left = s || 1; },
      loose() { return scene.meshes.filter(m => m.metadata && m.metadata.fwLoose && !m.isDisposed()).map(m => { const c = m.getBoundingInfo().boundingBox.centerWorld; return { at: [c.x, c.y, c.z].map(v => Math.round(v * 100) / 100), on: m.isEnabled() }; }); },
      ball(x, y, z, vx, vy, vz) { const b = M && M.P.ballObj; if (!b) return false; ballTo(b, x, y, z); if (vx || vy || vz) ballSetV(b, vx || 0, vy || 0, vz || 0); return true; },
      kick(kind) { const G = window.__game, pl = G && G.player; return !!(M && pl && lastPos && humanKick(kind || 'shot', pl, { x: lastPos[0], z: lastPos[1] })); },
      players() { return M ? [-1, 1].map(s => M.team[s].map(p => ({ gk: !!p.gk, bench: !!p.benched, at: [Math.round(p.fixed[0] * 10) / 10, Math.round(p.fixed[2] * 10) / 10], anim: p.anim, chase: M.chase[s] === p }))) : null; },
      gy() { return M ? M.gy : null; },
      damp(lin, ang, k) { if (!M) return; M.lin = lin; M.ang = ang; if (k) M.damp = k; if (M.P.ballObj) matchBall(M.P.ballObj); },
      octo() { const P = POPS.find(q => q.id === 'octogone'); return P ? { state: P.state, busy: !!P.busy, people: (P.people || []).map(p => ({ state: p.state, anim: p.anim, bench: !!p.benched, on: p.holder.isEnabled(), at: [Math.round(p.fixed[0] * 10) / 10, Math.round(p.fixed[2] * 10) / 10] })) } : null; },
      punch() { hitAt = performance.now(); }, shot() { shotAt = performance.now(); },
      party(id, name) { const P = POPS.find(q => q.id === id); let n = 0; for (const p of (P && P.people) || []) if (p.kind === 'fc' && p.c27) { party(p, name || (p.gk ? 'gkCatch' : 'dance')); n++; } return n; },
      // un passant de la foule va tout de suite au bord du passage id (côté side), pour attendre et traverser
      cross(id, side) {
        const T = window.__fwTraffic, X = T && T.xings ? T.xings(0, 0, 1e7).find(q => q.id === id) : null;
        if (!X) return 'no xing';
        const p = CROWD.people.find(q => !q.parked && !q.xg && q.state === 'walk') || CROWD.people.find(q => !q.parked && !q.xg);
        if (!p) return 'no walker';
        const pl = crossPlan(X, side || 1, null);
        if (!pl) return 'no plan';
        p.path = pl.go; p.s = 1; p.dir = 1; p.xg = pl.xg; p.xg.ph = 'curb'; p.state = 'curb'; setAnim(p, 'idle'); placeNow(p);
        return { at: pl.xg.A.map(v => Math.round(v * 10) / 10), to: pl.xg.B.map(v => Math.round(v * 10) / 10), i: CROWD.people.indexOf(p) };
      },
      walker(i) { const p = CROWD.people[i]; if (!p) return null; const q = p.holder.position; return { st: p.state, ph: p.xg ? p.xg.ph : null, w: p.xg ? Math.round(p.xg.w * 10) / 10 : null, at: [q.x, q.y, q.z].map(v => Math.round(v * 100) / 100), parked: !!p.parked, road: onRoad(q.x, q.z) }; },
      broken() { let n = 0; for (const P of POPS) for (const p of P.people || []) for (const m of p.meshes) if (m.material && scene.materials.indexOf(m.material) < 0) n++; return n; },
    },
  };
})();
