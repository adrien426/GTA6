'use strict';
// Garage : traînées de nitro, accessoires de toit et explosions de but, à débloquer en montant de niveau.
// Tout est dessiné ici, avec les particules et les formes propres au jeu : miel, givre, fleurs et alvéoles.

const TRAILS = {
  flamme: { name: 'Flamme', lv: 1 }, miel: { name: 'Miel', lv: 2 }, givre: { name: 'Givre', lv: 4 },
  pre: { name: 'Pré fleuri', lv: 6 }, comete: { name: 'Comète', lv: 9 }, prisme: { name: 'Prisme', lv: 12 }
};
const TOPPERS = {
  aucun: { name: 'Aucun', lv: 1 }, antennes: { name: 'Antennes', lv: 2 }, fanion: { name: 'Fanion', lv: 3 }, marguerite: { name: 'Marguerite', lv: 5 },
  helice: { name: 'Hélice', lv: 7 }, aureole: { name: 'Auréole', lv: 10 }, couronne: { name: 'Couronne', lv: 15 }
};
const BOOMS = {
  eclats: { name: 'Éclats', lv: 1 }, pollen: { name: 'Pollen', lv: 3 }, essaim: { name: 'Essaim', lv: 5 },
  onde: { name: 'Ondes', lv: 8 }, artifice: { name: 'Artifice', lv: 11 }
};
const UNLOCKS = [['trail', 'traînée', TRAILS], ['topper', 'accessoire', TOPPERS], ['boom', 'explosion', BOOMS]];

// ---------- niveaux ----------
const XP_STEP = 300, levelOf = xp => 1 + Math.floor(Math.max(0, xp) / XP_STEP);
const myLevel = () => levelOf(PROF.xp);
// un joueur qui revient ne repart pas de zéro : ses matchs déjà joués comptent
function initXp() { if (!Number.isFinite(PROF.xp)) PROF.xp = Math.min(4000, (PROF.m | 0) * 150 + (PROF.w | 0) * 60); }
const matchXp = (c, win) => Math.round(Math.min(600, 100 + (win ? 60 : 0) + c.st.but * 30 + c.st.passe * 20 + c.st.arret * 20 + c.st.tir * 8 + c.st.touche * 2 + (c.mvp ? 40 : 0)));
// ajoute l'expérience d'un match et dit ce qu'elle débloque
const gainXp = (c, win, prize = 0) => addXp(matchXp(c, win) + prize);
function addXp(n) {
  const before = myLevel(); PROF.xp += n;
  const level = myLevel();
  const got = UNLOCKS.flatMap(([, kind, table]) => Object.values(table).filter(i => i.lv > before && i.lv <= level).map(i => `${kind} ${i.name}`));
  return `+${n} XP, niveau ${level}${got.length ? `. Débloqué : ${got.join(', ')}.` : level > before ? ' !' : '.'}`;
}
// ---------- défis du jour ----------
// Trois objectifs tirés chaque jour, les mêmes toute la journée. Ils avancent avec les matchs qui comptent au palmarès,
// et chacun rapporte une prime d'expérience la première fois qu'il est atteint.
const DEFI_XP = 150;
const DEFIS = {
  buts: ['Marquer 3 buts', 3, m => m.but], passes: ['Faire 2 passes décisives', 2, m => m.passe], arrets: ['Réussir 3 arrêts', 3, m => m.arret],
  tirs: ['Cadrer 5 tirs', 5, m => m.tir], victoires: ['Gagner 2 matchs', 2, m => +m.win], matchs: ['Jouer 3 matchs', 3, () => 1],
  demos: ['Démolir 2 adversaires', 2, m => m.demo], touches: ['Toucher 30 fois le ballon', 30, m => m.touche], aerien: ['Marquer un but aérien', 1, m => m.aerien],
  autre: ['Jouer à un autre jeu que le football', 1, m => +(m.mode !== 'foot')], mvp: ['Finir meilleur joueur d’un match', 1, m => +m.mvp]
};
const jour = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
// les trois défis d'un jour : un tirage qui ne dépend que de la date
function defisDuJour(day = jour()) {
  let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = Object.keys(DEFIS), out = [];
  while (out.length < 3) { h = Math.imul(h ^ h >>> 13, 1540483477) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
  return out;
}
function defisEtat() { const day = jour(), d = store.get('defis', {}); return d.day === day ? d : { day, n: {} }; }
// à la fin d'un match : avance les défis et rend ceux qui viennent d'être réussis
function defisApply(m) {
  const d = defisEtat(), done = [];
  for (const id of defisDuJour(d.day)) {
    const [name, goal, get] = DEFIS[id], before = d.n[id] | 0; if (before >= goal) continue;
    d.n[id] = Math.min(goal, before + (get(m) | 0)); if (d.n[id] >= goal) done.push(name);
  }
  store.set('defis', d); return done;
}
const defisFaits = () => { const d = defisEtat(); return defisDuJour(d.day).filter(id => (d.n[id] | 0) >= DEFIS[id][1]).length; };
const defisHtml = () => { const d = defisEtat(); return `<h3>Défis du jour</h3><div class="defis">${defisDuJour(d.day).map(id => { const [name, goal] = DEFIS[id], n = Math.min(goal, d.n[id] | 0); return `<p class="${n >= goal ? 'ok' : ''}"><span>${name}</span><em>${n >= goal ? 'Réussi' : `${n}/${goal}`} · ${DEFI_XP} XP</em></p><div class="bar"><i style="width:${n / goal * 100}%"></i></div>`; }).join('')}</div>`; };

// un choix encore verrouillé (ou inconnu) revient au premier de sa liste
function lockedOut(set) {
  for (const [key, , table] of UNLOCKS) if (!(set[key] in table) || table[set[key]].lv > myLevel()) set[key] = Object.keys(table)[0];
  if (!Object.hasOwn(GLOWS, set.glow) || GLOWS[set.glow].tier > bestEarned()) set.glow = 'aucune';
  if (set.title && !earned().some(e => `${e[1]}:${e[0]}` === set.title)) set.title = '';
}

// ---------- lueurs de saison ----------
// une lueur sous la voiture par rang, gagnée avec les récompenses du classé
const GLOWS = {
  aucune: { name: 'Aucune' }, bronze: { name: 'Bronze', tier: 0 }, argent: { name: 'Argent', tier: 1 }, or: { name: 'Or', tier: 2 }, platine: { name: 'Platine', tier: 3 },
  diamant: { name: 'Diamant', tier: 4 }, maitre: { name: 'Maître', tier: 5 }, grand: { name: 'Grand maître', tier: 6 }, legende: { name: 'Légende', tier: 7 }
};
let UNDER_TEX = null;
function underglow(key, box) {
  const g = GLOWS[key]; if (!g || g.tier === undefined) return null;
  UNDER_TEX = UNDER_TEX || canvasTex(128, 128, c => { const r = c.createRadialGradient(64, 64, 6, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.6, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
  const m = new THREE.Mesh(topGeo('under', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: UNDER_TEX, color: lin(TIERS[g.tier], 1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.scale.set(box.w * 2.2, 1, box.l * 1.45); m.renderOrder = 2; return m;
}

// ---------- accessoires de toit ----------
const TOP_CACHE = {};
const topGeo = (key, make) => TOP_CACHE[key] || (TOP_CACHE[key] = make());
function topMats() {
  if (TOP_CACHE.mats) return TOP_CACHE.mats;
  const S = o => new THREE.MeshStandardMaterial(o), glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  return TOP_CACHE.mats = {
    dark: S({ color: lin(0x17181b), roughness: 0.45, metalness: 0.5 }), gold: S({ color: lin(0xf6c24a), roughness: 0.22, metalness: 0.95, side: THREE.DoubleSide }),
    white: S({ color: lin(0xf2f1ec), roughness: 0.6 }), heart: S({ color: lin(0xf2b705), roughness: 0.5 }), amber: glow(2.2, 1.25, 0.2), halo: glow(3, 2.1, 0.5),
    team: TEAMS.map(t => S({ color: lin(t.c), roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide })), solo: {}
  };
}
// le point le plus haut du toit de chaque voiture, et l'arrière de son habitacle, lus sur la carrosserie elle-même
// position du toit par voiture ; certaines fiches la donnent (roofAt) : un becquet ou un arceau tromperaient la mesure
const ROOFS = {};
function roofOf(type, shape, hull) {
  if (shape.roofAt) return shape.roofAt;
  if (ROOFS[type]) return ROOFS[type];
  const k = shape.cab, top = [0, 0, (k.z0 + k.z1) / 2], back = [0, 0, k.z0 + 0.16];
  hull.traverse(m => {
    if (!m.isMesh) return;
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      if (Math.abs(x) > 0.24) continue;
      if (z >= k.z0 && z <= k.z1 && y > top[1]) { top[1] = y; top[2] = z; }
      if (z > k.z0 - 0.05 && z < k.z0 + 0.4 && y > back[1]) back[1] = y;
    }
  });
  return ROOFS[type] = { top, back };
}
function buildTopper(kind, team, type, shape, hull, paint = null) {
  if (!kind || kind === 'aucun' || !(kind in TOPPERS)) return null;
  const M = topMats(), g = new THREE.Group(), u = g.userData = { kind, a: team * 2 }, roof = roofOf(type, shape, hull);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // fanion et hélice prennent la couleur de la voiture
  const own = paint == null ? M.team[team] : M.solo[paint] || (M.solo[paint] = new THREE.MeshStandardMaterial({ color: lin(paint), roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide }));
  const stem = h => topGeo('stem' + h, () => new THREE.CylinderGeometry(0.022, 0.022, h, 6).translate(0, h / 2, 0));
  g.position.set(...(kind === 'fanion' ? roof.back : roof.top));
  if (kind === 'antennes') {
    // deux antennes d'insecte, terminées par une boule ambrée
    for (const s of [1, -1]) {
      add(topGeo('ant' + s, () => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V3(s * 0.1, -0.02, 0), new V3(s * 0.14, 0.44, 0.02), new V3(s * 0.36, 0.46, 0.24)), 12, 0.024, 6)), M.dark);
      add(topGeo('knob', () => new THREE.SphereGeometry(0.075, 12, 8)), M.amber, s * 0.36, 0.46, 0.24);
    }
  } else if (kind === 'fanion') {
    add(stem(0.72), M.dark);
    const flag = u.flag = new THREE.Group(); flag.position.y = 0.58; g.add(flag);
    add(topGeo('flag', () => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.14, 0, 0, -0.12, 0, 0, 0.01, -0.52], 3)); q.computeVertexNormals(); return q; }), own, 0, 0, 0, flag);
    add(topGeo('knob', () => new THREE.SphereGeometry(0.075, 12, 8)), M.gold, 0, 0.73, 0).scale.setScalar(0.6);
  } else if (kind === 'marguerite') {
    add(stem(0.2), M.dark);
    const head = u.head = new THREE.Group(); head.position.y = 0.22; head.rotation.x = 0.18; g.add(head);
    const petal = topGeo('petal', () => new THREE.SphereGeometry(1, 10, 6).scale(0.082, 0.022, 0.17));
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; add(petal, M.white, Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2, head).rotation.y = a; }
    add(topGeo('heart', () => new THREE.CylinderGeometry(0.11, 0.11, 0.07, 6)), M.heart, 0, 0.02, 0, head);
  } else if (kind === 'helice') {
    add(stem(0.26), M.dark);
    const spin = u.spin = new THREE.Group(); spin.position.y = 0.28; g.add(spin);
    const blade = topGeo('blade', () => new THREE.BoxGeometry(0.76, 0.018, 0.11));
    add(blade, own, 0, 0, 0, spin); add(blade, M.white, 0, 0.012, 0, spin).rotation.y = Math.PI / 2;
    add(topGeo('hub', () => new THREE.SphereGeometry(0.06, 10, 8)), M.gold, 0, 0.03, 0, spin);
  } else if (kind === 'aureole') {
    const ring = u.ring = add(topGeo('halo', () => new THREE.TorusGeometry(0.37, 0.05, 8, 6).rotateX(Math.PI / 2)), M.halo, 0, 0.4, 0);
    ring.rotation.y = Math.PI / 6;
  } else if (kind === 'couronne') {
    add(topGeo('band', () => new THREE.CylinderGeometry(0.27, 0.25, 0.14, 6, 1, true).translate(0, 0.07, 0)), M.gold);
    const spike = topGeo('spike', () => new THREE.ConeGeometry(0.07, 0.18, 4)), pearl = topGeo('pearl', () => new THREE.SphereGeometry(0.034, 8, 6));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = Math.sin(a) * 0.26, z = Math.cos(a) * 0.26; add(spike, M.gold, x, 0.22, z); add(pearl, M.amber, x, 0.33, z); }
  }
  return g;
}
function animTopper(g, s, dt, t) {
  const u = g.userData, v = Math.abs(s.vf);
  if (u.spin) { u.a += dt * (6 + v * 0.55); u.spin.rotation.y = u.a; }
  if (u.ring) { u.ring.rotation.y += dt * 1.4; u.ring.position.y = 0.4 + Math.sin(t * 2.6) * 0.045; }
  if (u.flag) { u.flag.rotation.y = Math.sin(t * (7 + v * 0.3) + u.a) * (0.35 - Math.min(0.25, v * 0.006)); u.flag.rotation.x = Math.min(0.1, v * 0.002); }
  if (u.head) u.head.rotation.z = Math.sin(t * 3.1) * 0.08;
  // le vent de la course couche un peu les tiges
  if (u.kind === 'antennes' || u.kind === 'marguerite') g.rotation.x = -clamp(s.vf * 0.0035, -0.16, 0.22) + Math.sin(t * 17) * 0.02 * Math.min(1, v / 25);
}

// ---------- traînées de nitro ----------
// flamme des tuyères (bord puis cœur, trois teintes chacun), lueur de la voiture et tache au sol
const TRAIL_LOOK = {
  flamme: { glow: [1.9, 0.85, 0.2] },
  miel: { glow: [2.1, 1.3, 0.12], halo: '255,196,50', floor: 0xffb81f, outer: [[2.8, 2, 0.4], [2.3, 1.2, 0.04], [0.9, 0.4, 0.01]], core: [[3.2, 2.9, 1.5], [3, 2.1, 0.5], [2.1, 1.05, 0.05]] },
  givre: { glow: [0.35, 1.1, 2.3], halo: '150,210,255', floor: 0x66bfff, outer: [[1.8, 2.5, 2.9], [0.35, 1.25, 2.6], [0.08, 0.3, 1.2]], core: [[2.7, 3.1, 3.3], [1.6, 2.6, 3.3], [0.5, 1.2, 2.7]] },
  pre: { glow: [0.55, 1.9, 0.3], halo: '165,255,95', floor: 0x74d62c, outer: [[1.9, 2.7, 0.8], [0.45, 1.7, 0.08], [0.05, 0.55, 0.02]], core: [[2.7, 3.1, 1.7], [1.6, 2.8, 0.6], [0.5, 1.6, 0.12]] },
  comete: { glow: [1.7, 1.1, 2.8], halo: '200,165,255', floor: 0xa678ff, outer: [[3, 2.8, 3.5], [1.4, 0.7, 3.1], [0.35, 0.1, 1.3]], core: [[3.5, 3.5, 3.7], [2.6, 2.2, 3.5], [1.2, 0.8, 2.7]] },
  prisme: { glow: [1.6, 1.6, 1.8], halo: '255,255,255', floor: 0xffffff, rainbow: true }
};
const TC = {
  honey: new THREE.Color(1.6, 0.86, 0.05), drop: new THREE.Color(2.5, 1.85, 0.5), frost: new THREE.Color(0.55, 1.2, 2.3), flake: new THREE.Color(2.2, 2.6, 3), mist: new THREE.Color(0.62, 0.78, 0.95),
  leaf: new THREE.Color(0.2, 0.85, 0.04), bud: new THREE.Color(0.85, 1.5, 0.2), petal: new THREE.Color(2.2, 2.05, 1.8), comet: new THREE.Color(1.3, 0.75, 2.9), star: new THREE.Color(3.2, 3.1, 3.5), hue: new THREE.Color()
};
const hueColor = (h, k = 1.9) => TC.hue.setHSL((h % 1 + 1) % 1, 1, 0.55).multiplyScalar(k);
let GLOW_WHITE = null;
// une texture blanche pour la tache au sol, qu'on teinte à la couleur de la traînée
const glowWhite = () => GLOW_WHITE || (GLOW_WHITE = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
function tintFlare(flare, kind) {
  const L = TRAIL_LOOK[kind] || TRAIL_LOOK.flamme, m = flare.material;
  if (flare.userData.kind === kind) return;
  flare.userData.kind = kind;
  if (L.floor !== undefined) { m.map = glowWhite(); m.color.setHex(L.floor); } else { m.map = glowT; m.color.setHex(0xffffff); }
}
// les particules laissées derrière la voiture : p sa position, f son avant, back la distance de la tuyère au centre
function trailFx(kind, s, dt, p, f, back, drift = 0) { // drift : vent qui emporte les particules quand la voiture est à l'arrêt
  const n = Math.max(1, Math.round(dt * 150)), v = s.vf * 0.4 - 8, along = () => 1 + Math.random() * s.vf * dt;
  const puff = (o, jit, spread, col, life, s0, s1, a, k = 0, gr = 0, dr = 1, keep = 1) => fx.emit(
    p.x - f.x * (back + o) + rnd(jit), p.y - f.y * (back + o) + rnd(jit * 0.8), p.z - f.z * (back + o) + rnd(jit),
    f.x * (v * keep - drift) + rnd(spread), f.y * -8 * keep + rnd(spread), f.z * (v * keep - drift) + rnd(spread), col, life, s0, s1, a, k, gr, dr);
  switch (kind) {
    case 'miel':
      for (let i = n; i--;) puff(along(), 0.14, 1.2, TC.honey, 0.14 + Math.random() * 0.18, 0.62, 0.26, 0.34, 0.12);
      if (Math.random() < dt * 40) puff(1.3 + Math.random(), 0.45, 2.5, TC.drop, 0.55 + Math.random() * 0.45, 0.32, 0.16, 1, 0.1, 17, 1.4, 0.55); // gouttes qui retombent
      return;
    case 'givre':
      for (let i = n; i--;) puff(along(), 0.14, 1.4, TC.frost, 0.12 + Math.random() * 0.14, 0.6, 0.2, 0.24);
      if (Math.random() < dt * 46) puff(1.2 + Math.random() * 1.5, 0.5, 4, TC.flake, 0.4 + Math.random() * 0.5, 0.22, 0.05, 1, 0, 2, 2.4, 0.4); // cristaux
      if (Math.random() < dt * 24) puff(2.4, 0.4, 1, TC.mist, 0.8, 0.5, 2.2, 0.16, 1, -0.4, 1.6, 0.3); // buée
      return;
    case 'pre':
      for (let i = Math.ceil(n * 0.55); i--;) puff(along(), 0.16, 1.4, TC.bud, 0.1 + Math.random() * 0.12, 0.55, 0.18, 0.2);
      if (Math.random() < dt * 48) puff(1 + Math.random(), 0.4, 5, Math.random() < 0.5 ? TC.leaf : TC.bud, 0.7 + Math.random() * 0.6, 0.3, 0.2, 1, 0.28, 7, 1.8, 0.35); // feuilles
      if (Math.random() < dt * 12) puff(1.6, 0.4, 3, TC.petal, 0.9, 0.34, 0.24, 1, 0.1, 4, 1.6, 0.3); // pétales
      return;
    case 'comete':
      for (let i = n; i--;) puff(along(), 0.1, 0.5, TC.comet, 0.4 + Math.random() * 0.3, 0.72, 0.04, 0.15, 0, 0, 1, 0); // longue queue qui reste sur place
      for (let i = Math.ceil(n * 0.3); i--;) puff(along(), 0.07, 0.4, TC.star, 0.1 + Math.random() * 0.1, 0.44, 0.1, 0.18);
      if (Math.random() < dt * 30) puff(1.4 + Math.random() * 2, 0.7, 2, TC.star, 0.5 + Math.random() * 0.5, 0.18, 0.04, 1, 0, 1, 2, 0.1); // poussières d'étoiles
      return;
    case 'prisme':
      for (let i = 0; i < n; i++) { const o = along(); puff(o, 0.13, 1, hueColor(clockT * 0.8 + i * 0.012), 0.28 + Math.random() * 0.14, 0.62, 0.22, 0.3, 0, 0, 1, 0.25); }
      if (Math.random() < dt * 34) puff(1.5 + Math.random() * 2, 0.6, 3, hueColor(Math.random(), 2.6), 0.45, 0.2, 0.05, 1, 0, 6, 1.5, 0.3);
      return;
    default: // flamme : panache ambre, étincelles et fumée
      for (let i = n; i--;) puff(along(), 0.15, 1.5, AMBER, 0.09 + Math.random() * 0.12, 0.62, 0.2, 0.17);
      if (Math.random() < dt * 38) fx.emit(p.x - f.x * back, p.y - f.y * back, p.z - f.z * back, f.x * (s.vf - 16) + rnd(4), f.y * -16 + rnd(3), f.z * (s.vf - 16) + rnd(4), SPARK, 0.22 + Math.random() * 0.3, 0.16, 0.05, 1, 0, 14);
      if (Math.random() < dt * 30) fx.emit(p.x - f.x * (back + 1.6), p.y - f.y * (back + 1.6), p.z - f.z * (back + 1.6), rnd(1), 0.5 + Math.random(), rnd(1), SMOKE, 0.75, 0.5, 1.9, 0.13, 1, -0.6, 1.5);
  }
}

// ---------- explosions de but ----------
const SHOWS = [], RINGS_FX = [], SWARMS = []; // effets programmés, ondes hexagonales et essaims en cours
const later = (t, f) => SHOWS.push({ t, f });
const BC = {
  pollen: new THREE.Color(2.4, 1.55, 0.12), pollenDim: new THREE.Color(0.9, 0.68, 0.16), bee: new THREE.Color(3, 1.9, 0.08), beeDark: new THREE.Color(2.2, 0.72, 0.02),
  gold: new THREE.Color(3, 2.1, 0.45), white: new THREE.Color(2.6, 2.6, 2.8), silver: new THREE.Color(1.1, 1.15, 1.35), cyan: new THREE.Color(0.3, 2, 2.6), rose: new THREE.Color(2.8, 0.5, 1.4)
};
const _show = new V3();
let RING_GEO = null;
// une onde à six côtés qui grandit et s'éteint ; debout (face au terrain) ou à plat sur le sol
function waveRing(p, color, size, life, upright, delay = 0) {
  later(delay, () => {
    let r = RINGS_FX.find(x => x.t >= x.life);
    if (!r) {
      if (RINGS_FX.length >= 12) return;
      RING_GEO = RING_GEO || new THREE.RingGeometry(0.88, 1, 6, 1);
      r = { m: new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), t: 0, life: 1 };
      r.m.frustumCulled = false; r.m.renderOrder = 9; scene.add(r.m); RINGS_FX.push(r);
    }
    r.t = 0; r.life = life; r.size = size; r.m.material.color.copy(color); r.m.position.copy(p); r.m.rotation.set(upright ? 0 : -Math.PI / 2, 0, 0); if (!upright) r.m.position.y = 0.5; r.m.visible = true; r.m.scale.setScalar(0.1);
  });
}
function swarmStep(dt) {
  for (let k = SWARMS.length - 1; k >= 0; k--) {
    const S = SWARMS[k]; S.t += dt; if (S.t > 2.4) { SWARMS.splice(k, 1); continue; }
    const grow = (1 - Math.exp(-2.4 * S.t)) * S.w, fade = Math.min(1, (2.4 - S.t) / 0.6);
    for (const b of S.bees) {
      const a = b.a + S.t * b.s, r = (b.r * 14 + Math.sin(S.t * 9 + b.h * 7) * 0.9) * grow;
      fx.emit(S.at.x + Math.cos(a) * r, Math.max(0.3, S.at.y + (b.y * 7 + S.t * 4 * b.h) * grow + Math.sin(S.t * 13 + b.a) * 0.7), S.at.z + Math.sin(a) * r * 0.8 - S.side * S.t * 6 * b.h * S.w,
        0, 0, 0, b.h < 0.3 ? BC.beeDark : BC.bee, 0.085, (1.05 + b.h * 0.75) * Math.max(0.5, S.w), 0.55, fade);
    }
  }
}
function showsStep(dt) {
  swarmStep(dt);
  for (let k = SHOWS.length - 1; k >= 0; k--) { const e = SHOWS[k]; if ((e.t -= dt) <= 0) { SHOWS.splice(k, 1); e.f(); } }
  for (const r of RINGS_FX) {
    if (r.t >= r.life) continue;
    r.t += dt; const q = r.t / r.life;
    r.m.scale.setScalar(0.1 + r.size * (1 - Math.exp(-3.2 * q))); r.m.material.opacity = Math.max(0, 1 - q * q); r.m.visible = q < 1;
  }
}
function showsClear() { SHOWS.length = 0; SWARMS.length = 0; for (const r of RINGS_FX) { r.t = r.life; r.m.visible = false; } }
// p : où le ballon a disparu ; team : le camp qui marque ; side : le côté du but (les éclats repartent vers le terrain) ; w : ampleur
function goalShow(kind, p, team, side, w = 1) {
  const at = p.clone(), sound = w >= 1;
  switch (kind) {
    case 'pollen':
      boom.fire(at, GLOWL[team], 0.7 * w, side);
      fx.burst(at, 260, 34 * w, BC.pollen, 2.3, 0.85, 0.3, 4);
      fx.smoke(at, 40, 13 * w, BC.pollenDim, 2.6, 5 * w, 0.32);
      for (let k = 0; k < 34; k++) later(0.25 + k * 0.05, () => fx.burst(_show.set(at.x + rnd(16 * w), Math.max(1, at.y + 3 + rnd(7 * w)), at.z - side * 5 * w + rnd(9 * w)), 6, 3.5, BC.pollen, 1.7, 0.5, 0.1, 4));
      if (sound) SND.puff(1.6, 900, 0.45, 200);
      return;
    case 'essaim':
      boom.fire(at, GLOWL[team], 0.6 * w, side);
      SWARMS.push({ at, t: 0, side, w, bees: Array.from({ length: 110 }, () => ({ a: Math.random() * 6.283, y: rnd(), r: 0.25 + Math.random() * 0.85, s: (2 + Math.random() * 3.5) * (Math.random() < 0.5 ? -1 : 1), h: Math.random() })) });
      if (sound) for (let k = 0; k < 14; k++) later(k * 0.11, () => SND.tone(150 + Math.random() * 90, 0.16, 'sawtooth', 0.07, 190 + Math.random() * 90));
      return;
    case 'onde':
      boom.fire(at, GLOWL[team], 1.15 * w, side);
      for (let k = 0; k < 4; k++) { waveRing(at, GLOW[team], (22 + k * 9) * w, 1.05, true, k * 0.17); waveRing(at, k % 2 ? BC.white : GLOW[team], (34 + k * 13) * w, 1.2, false, k * 0.17 + 0.08); if (sound && k) later(k * 0.17, () => SND.tone(120 - k * 15, 0.3, 'sine', 0.3, 40)); }
      fx.burst(at, 150, 85 * w, GLOW[team], 0.7, 0.55, 0.1, 2);
      return;
    case 'artifice': {
      boom.fire(at, GLOWL[team], 0.6 * w, side);
      const cols = [GLOW[team], BC.gold, BC.silver, BC.cyan, BC.rose];
      for (let k = 0; k < 9; k++) later(0.08 + k * 0.19, () => {
        const q = _show.set(at.x + rnd(28 * w), at.y + (7 + Math.random() * 19) * w, at.z - side * (5 + Math.random() * 18) * w), col = cols[(k + team) % cols.length];
        fx.burst(q, 78, 34 * w, col, 1.15 + Math.random() * 0.45, 1.2 * Math.max(0.6, w), 0.12, 8);
        fx.burst(q, 14, 13 * w, BC.white, 0.65, 0.7, 0.05, 4);
        if (sound) SND.puff(0.28, 3200, 0.3, 500);
      });
      return;
    }
    default:
      boom.fire(at, GLOWL[team], 1.7 * w, side); fx.burst(at, 150, 55 * w, GLOW[team], 1.2, 0.95, 0.08, 14); fx.burst(at, 100, 32 * w, AMBER, 1, 0.85, 0.08, 18); fx.smoke(at, 30, 16 * w, SMOKE, 1.8, 6 * w, 0.45);
  }
}
