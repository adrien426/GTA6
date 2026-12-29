'use strict';
// Physique : arène décrite par une fonction de distance, ballon, véhicules.
// Repère : y vers le haut, l'équipe 0 attaque vers +z. Avant du véhicule = +Z local, droite = -X local.
// Unités : mètres et secondes. Dimensions et constantes viennent des mesures publiées par la communauté
// pour le jeu de référence du genre (RocketSim, wiki RLBot), à raison de 32 unités d'origine par mètre.
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const U = v => v / 32;
// interpolation linéaire par morceaux : [[entrée, sortie], …]
const lut = (P, x) => { for (let i = 1; i < P.length; i++) if (x < P[i][0]) return lerp(P[i - 1][1], P[i][1], clamp((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), 0, 1)); return P[P.length - 1][1]; };

// demi-largeur, demi-longueur, plafond, pans coupés (|x| + |z| ≤ K), arrondis, buts, paniers.
// Football et hockey partagent la même enceinte ; le basket a la sienne, plus petite, avec deux paniers
// hexagonaux « en alvéole » adossés aux murs du fond (rayon, hauteur du cercle, centre à ±z).
const STADE = { W: 128, L: 160, H: 64, K: 252, R: 8, RT: 8, GW: 27.9, GH: 20.1, GD: 27.5, hoop: null, tiles: false, zone: 0 };
const ARENAS = {
  foot: STADE,
  hockey: STADE,
  pouvoirs: STADE,
  chercheur: STADE,
  aiguillon: STADE,
  alveoles: { ...STADE, GW: 0, GH: 0, GD: 0, tiles: true }, // pas de cage : le but est dans le sol
  essai: { ...STADE, GW: 0, GH: 0, GD: 0, zone: 30 }, // pas de cage : un en-but devant chaque mur du fond
  // l'éjection : ni parois ni buts, le sol n'existe que là où la plateforme tient encore (pit)
  ejection: { W: 80, L: 80, H: 48, K: 130, R: 8, RT: 8, GW: 0, GH: 0, GD: 0, hoop: null, tiles: false, zone: 0, pit: true },
  // cotes du vrai jeu (2 966,7 × 3 581 × 1 820 unités) ; le panier : rayon 716 unités, au ras du mur du fond
  basket: { W: 92.7, L: 111.9, H: 56.9, K: 175, R: 8, RT: 8, GW: 0, GH: 0, GD: 0, hoop: { r: 22.4, y: 11.4, z: 92, tube: 0.9 }, tiles: false, zone: 0 }
};
// le Labo : des formes d'essai, dans la même enceinte — colonnes rondes, bosses au sol, ou bords en grande cuvette
const FORMES = {
  standard: { name: 'Standard' },
  colonnes: { name: 'Colonnes', note: 'Quatre colonnes du sol au plafond : on rebondit dessus, et on y grimpe.', cols: [[-52, -62], [52, -62], [-52, 62], [52, 62]].map(([x, z]) => ({ x, z, r: 7 })) },
  bosses: { name: 'Bosses', note: 'Huit dômes de terre qui dévient le ballon et font sauter les voitures.', domes: [[-30, -84], [30, -84], [-30, 84], [30, 84], [-86, -40], [86, -40], [-86, 40], [86, 40]].map(([x, z]) => ({ x, z, R: 26, h: 5 })) },
  cuvette: { name: 'Cuvette', note: 'De grands arrondis et des coins coupés : le terrain tourne comme un bol.', R: 18, RT: 18, K: 234 }
};
const FORM_MODES = ['foot', 'pouvoirs', 'chercheur', 'aiguillon', 'essai', 'hockey']; // les autres jeux ont leur propre terrain
const AR = { mode: 'foot', pit: false, forme: 'standard', cols: null, domes: null, ...STADE };
const HEX = [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
const TUNE = {
  g: U(650), max: U(2300), sonic: U(2200), keep: U(2100), brake: U(3500), coast: U(525),
  boostGround: U(2975 / 3), boostAir: U(3175 / 3), burn: 100 / 3, airThr: U(200 / 3),
  jump: U(875 / 3), hold: U(4375 / 3), holdT: 0.2, dodge: U(500), flipT: 0.65, dodgeWindow: 1.25, dz: 0.5,
  ghost: false, powers: false, // variantes : ballon fantôme, pouvoirs dans les autres jeux
  seekSoft: false, // ballon chercheur plus lent que dans le vrai jeu (option de match)
  ballR: U(92.75), ballMax: U(6000), drag: 0.03, bounce: 0.6,
  mass: 30, lift: 0.35, pop: 0, popV: 0, boost: 'normal', demo: 'normal', speed: 1, resp: 3, every: 10, type: 'auto' // options de match
};
const BASE = { ...TUNE }; // les variantes modifient TUNE puis reviennent à ces valeurs
// accélération des roues, courbure de braquage, angles normal et de dérapage, force des touches, bousculades (unités d'origine)
const DRIVE = [[0, 1600], [1400, 160], [1410, 0]];
const TURN = [[0, 0.0069], [500, 0.00398], [1000, 0.00235], [1500, 0.001375], [1750, 0.0011], [2300, 0.00088]];
const STEER = [[0, 0.53356], [500, 0.3193], [1000, 0.18203], [1500, 0.1057], [1750, 0.08507], [3000, 0.03454]];
const SLIDE = [[0, 0.39235], [2500, 0.1261]];
const HIT = [[0, 0.65], [500, 0.65], [2300, 0.55], [4600, 0.3]];
const BUMP = [[0, 1], [1400, 1100], [2200, 1530]], BUMPAIR = [[0, 1], [1400, 1390], [2200, 1945]], BUMPUP = [[0, 0], [1400, 278], [2200, 417]];

const filletR = (ax, az) => AR.GW && az > AR.L - AR.R - 6 ? AR.R * clamp((ax - AR.GW) / AR.R, 0, 1) : AR.R;
const corner = (a, b, r) => a < r && b < r ? r - Math.hypot(r - a, r - b) : Math.min(a, b);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// les modes spéciaux branchent ici ce qu'ils ajoutent : un sol percé, et des forces sur le ballon (aussi prises en compte par la prévision)
const HOOKS = { open: null, ballForce: null };

// Distance signée à la paroi la plus proche (positive à l'intérieur).
function arenaDist(x, y, z) {
  // sur la plateforme : un sol plat là où il reste une alvéole (et pas sous elle), un plafond, rien d'autre
  if (AR.pit) return y > -1.5 && PLATE.solidAt(x, z) ? Math.min(y, AR.H - y) : Math.min(50, AR.H - y);
  const ax = Math.abs(x), az = Math.abs(z);
  const dw = smin(Math.min(AR.W - ax, AR.L - az), (AR.K - ax - az) * Math.SQRT1_2, 4);
  let wall = dw;
  if (AR.GW && az > AR.L - 16) {
    const db = Math.min(AR.GW - ax, AR.GH - y);
    if (db > 0) wall = dw > 0 ? Math.hypot(dw, db) : Math.min(db, AR.L + AR.GD - az);
    else if (dw < 0) wall = Math.max(dw, db);
  }
  let low = corner(wall, y, filletR(ax, az));
  const high = y > AR.H / 2;
  if (high) low = Math.min(low, corner(wall, AR.H - y, AR.RT));
  if (AR.cols) for (const c of AR.cols) { const d = Math.hypot(x - c.x, z - c.z) - c.r; if (d < 24) low = Math.min(low, corner(d, high ? AR.H - y : y, 4)); else low = Math.min(low, d); }
  if (AR.domes) for (const m of AR.domes) low = smin(low, Math.hypot(x - m.x, y - m.h + m.R, z - m.z) - m.R, 2);
  return low;
}
function arenaNormal(p, out) {
  if (AR.pit) return out.set(0, p.y > AR.H / 2 ? -1 : 1, 0); // les bords d'un trou ne poussent pas de côté
  const e = 0.02;
  return out.set(
    arenaDist(p.x + e, p.y, p.z) - arenaDist(p.x - e, p.y, p.z),
    arenaDist(p.x, p.y + e, p.z) - arenaDist(p.x, p.y - e, p.z),
    arenaDist(p.x, p.y, p.z + e) - arenaDist(p.x, p.y, p.z - e)).normalize();
}

const _n = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _g = new V3(), _h = new V3(), _i = new V3(), _q = new Q4(), _q2 = new Q4();

class Ball {
  constructor() { this.p = new V3(0, TUNE.ballR, 0); this.v = new V3(); this.w = new V3(); this.q = new Q4(); this.r = this.hh = TUNE.ballR; this.disc = false; this.floor = false; this.impact = 0; this.sunk = false; this.pp = new V3(); this.pq = new Q4(); /* état au pas précédent, pour l'affichage */ }
  copy(b) { this.p.copy(b.p); this.v.copy(b.v); this.w.copy(b.w); this.r = b.r; this.hh = b.hh; this.disc = b.disc; this.sunk = b.sunk; return this; }
  // ballon rond, ou palet de rayon r et de demi-hauteur hh
  shape(r, hh = r) { this.r = r; this.hh = hh; this.disc = hh !== r; }
  // distance du centre à la surface face à une normale : sphère, ou cylindre toujours à plat
  reach(n) { return this.disc ? this.r * Math.hypot(n.x, n.z) + this.hh * Math.abs(n.y) : this.r; }
  step(dt) {
    const { p, v, w, r } = this;
    v.y -= TUNE.g * dt;
    v.multiplyScalar(1 - TUNE.drag * dt);
    if (v.lengthSq() > TUNE.ballMax * TUNE.ballMax) v.setLength(TUNE.ballMax);
    p.addScaledVector(v, dt);
    this.floor = false; this.impact = 0;
    // renvoyé hors du trou par une voiture (ou repassé sur le sol plein avant d'être passé dessous) : le sol le porte de nouveau
    if (this.sunk && p.y > 0 && (p.y >= r || !HOOKS.open?.(p.x, p.z))) this.sunk = false;
    // au-dessus d'une alvéole ouverte, le sol ne retient plus le ballon : il tombe dans le trou
    if (!this.sunk && HOOKS.open && p.y < r && v.y <= 0 && HOOKS.open(p.x, p.z)) this.sunk = true;
    if (this.sunk) {
      v.x *= 1 - 4 * dt; v.z *= 1 - 4 * dt;
      // tombé dans un trou : le sol ne le retient plus, mais les murs toujours (sinon il sortait du terrain par le côté)
      const d = arenaDist(p.x, AR.H / 2, p.z);
      if (d < r) { const n = arenaNormal(_e.set(p.x, AR.H / 2, p.z), _n), vn = v.x * n.x + v.z * n.z; p.x += n.x * (r - d); p.z += n.z * (r - d); if (vn < 0) { v.x -= vn * n.x; v.z -= vn * n.z; } }
    }
    else { const d = arenaDist(p.x, p.y, p.z); if (d < r) { if (this.disc) this.glide(d, dt); else this.rebound(d); } }
    if (AR.hoop) this.hoopHit();
    const wl = w.length();
    if (wl > 0.001) {
      if (wl > 6) w.multiplyScalar(6 / wl);
      this.q.premultiply(_q.setFromAxisAngle(_a.copy(w).normalize(), Math.min(wl, 6) * dt)).normalize();
    }
  }
  rebound(d) {
    const { p, v, w, r } = this, n = arenaNormal(p, _n);
    p.addScaledVector(n, r - d);
    this.floor = n.y > 0.8;
    const vn = v.dot(n);
    if (vn >= 0) return;
    this.impact = -vn;
    const hard = vn < -1.2;
    // vitesse du point de contact le long de la paroi : glissement plus rotation
    const slip = _a.copy(v).addScaledVector(n, -vn).add(_b.crossVectors(n, w).multiplyScalar(r)), s = slip.length();
    v.addScaledVector(n, -(1 + (hard ? TUNE.bounce : 0)) * vn);
    if (s > 1e-4) {
      const j = hard ? 0.285 * Math.min(s, -2 * vn) : Math.min(s * 2 / 7, -0.35 * vn);
      slip.multiplyScalar(-j / s); v.add(slip); w.addScaledVector(_b.crossVectors(slip, n), 2.5 / r);
    }
  }
  // palet : rebondit peu sur la glace, franchement sur les bandes, et glisse au lieu de rouler
  glide(d, dt) {
    const { p, v, w } = this, n = arenaNormal(p, _n), reach = this.reach(n);
    if (d >= reach) return;
    p.addScaledVector(n, reach - d);
    this.floor = n.y > 0.8;
    const vn = v.dot(n);
    if (vn < 0) { this.impact = -vn; v.addScaledVector(n, -(1 + (vn < -1.2 ? lerp(0.7, 0.25, Math.abs(n.y)) : 0)) * vn); }
    if (this.floor) {
      const s = Math.hypot(v.x, v.z), k = s > 1e-4 ? Math.max(0, s - 1.6 * dt) / s : 0;
      v.x *= k; v.z *= k; if (Math.abs(v.y) < 1.5) v.y = 0;
    }
    w.x = w.z = 0;
  }
  // panier : six pans de filet du sol jusqu'au cercle ; l'arête haute de ces pans est le cercle
  hoopHit() {
    const h = AR.hoop, { p, v, r } = this, lx = p.x, lz = p.z - (p.z > 0 ? h.z : -h.z), reach = r + h.tube;
    if (p.y > h.y + reach || lx * lx + lz * lz > (h.r + reach) * (h.r + reach)) return;
    let best = 1e9, qx = 0, qz = 0;
    for (let k = 0; k < 6; k++) {
      const [a, b] = HEX[k], [c, e] = HEX[(k + 1) % 6], ax = a * h.r, az = b * h.r, ex = c * h.r - ax, ez = e * h.r - az;
      const t = clamp(((lx - ax) * ex + (lz - az) * ez) / (ex * ex + ez * ez), 0, 1), x = ax + ex * t, z = az + ez * t, d2 = (lx - x) * (lx - x) + (lz - z) * (lz - z);
      if (d2 < best) { best = d2; qx = x; qz = z; }
    }
    const qy = clamp(p.y, 0, h.y), n = _a.set(lx - qx, p.y - qy, lz - qz), d = n.length();
    if (d >= reach) return;
    if (d < 1e-3) n.set(qx, 0, qz).normalize(); else n.multiplyScalar(1 / d);
    p.addScaledVector(n, reach - d);
    const vn = v.dot(n);
    if (vn >= 0) return;
    const rim = qy >= h.y;
    this.impact = Math.max(this.impact, -vn);
    v.addScaledVector(n, -(1 + (rim ? 0.55 : 0.2)) * vn);
  }
}
// but ou panier dans lequel le ballon vient d'entrer : signe de z, sinon 0
function scoredSide(b, depth = 1) {
  const h = AR.hoop, { x, y, z } = b.p;
  if (AR.tiles) return b.sunk && y < -b.r * depth ? Math.sign(z) || 1 : 0; // tombé dans le trou de ce côté
  if (!h) return Math.abs(z) > AR.L + b.r * depth ? Math.sign(z) : 0;
  const lz = Math.abs(Math.abs(z) - h.z), k = Math.sqrt(3);
  return y < U(270) && lz < h.r * k / 2 - 0.2 && k * Math.abs(x) + lz < k * h.r - 0.4 ? Math.sign(z) : 0; // comme le vrai jeu : sous 270 unités, dans le cercle
}

// Mêmes performances pour toutes ; seule la boîte de collision change : longueur, largeur, hauteur,
// puis décalage de son centre vers l'avant et le haut par rapport au centre de gravité.
// Six gabarits de collision : toutes les voitures d'un même gabarit touchent le ballon pareil.
// box : longueur, largeur, hauteur, puis décalage avant et vers le haut du centre (unités d'origine).
const GABARITS = {
  equilibre: { name: 'Équilibré', note: 'le passe-partout', box: [118.01, 84.2, 36.16, 13.88, 20.75] },
  allonge: { name: 'Allongé', note: 'long et plat, tirs puissants', box: [127.93, 83.28, 31.3, 9, 15.75] },
  fusele: { name: 'Fuselé', note: 'long et fin, fait pour le duel', box: [131.49, 80.52, 30.3, 12.5, 11.75] },
  hybride: { name: 'Hybride', note: 'entre l’équilibré et l’allongé', box: [127.02, 82.19, 34.16, 13.88, 20.75] },
  plat: { name: 'Extra-plat', note: 'le plus bas, frappes tendues', box: [128.82, 84.67, 29.39, 9.01, 12.09] },
  haut: { name: 'Haut', note: 'le plus haut, fort au but et dans les airs', box: [120.72, 76.71, 41.66, 11.37, 21.5] }
};
// vis : largeur, hauteur et longueur du modèle dessiné, pour le mettre à l'échelle de sa boîte
const chassis = (name, note, vis, gab) => { const [l, w, h, ox, oy] = GABARITS[gab].box.map(U); return { name, note, vis, gab, l, w, h, ox, oy }; };
const CHASSIS = {
  cetoine: chassis('Cétoine', 'Coupé compact. Idéal pour débuter.', [2.04, 1.06, 3.46], 'equilibre'),
  capricorne: chassis('Capricorne', 'Compacte de rallye au toit carré.', [2.12, 1.12, 3.42], 'equilibre'),
  cicindele: chassis('Cicindèle', 'Petite sportive à hayon, vive.', [2.12, 1.1, 3.4], 'equilibre'),
  taon: chassis('Taon', 'Buggy à arceaux, moteur à l’air libre.', [2.26, 1.45, 3.5], 'equilibre'),
  bupreste: chassis('Bupreste', 'Hot rod : moteur chromé et toit surbaissé.', [2.0, 1.36, 3.7], 'equilibre'),
  gendarme: chassis('Gendarme', 'Intercepteur à gyrophares et pare-buffle.', [2.01, 1.3, 3.56], 'equilibre'),
  carabe: chassis('Carabe', 'Prototype d’endurance, long et plat.', [2.02, 0.86, 4.02], 'allonge'),
  machaon: chassis('Machaon', 'Coupé musclé à long capot et prise d’air.', [2.14, 1.15, 4.0], 'allonge'),
  sphinx: chassis('Sphinx', 'Grand tourisme effilé à poupe coupée net.', [2.12, 1.1, 4.05], 'allonge'),
  monarque: chassis('Monarque', 'Berline des années 50, ailerons et chromes.', [2.0, 1.3, 4.1], 'allonge'),
  frelon: chassis('Frelon', 'Monoplace à bulle, longue, fine et basse.', [1.98, 0.92, 3.66], 'fusele'),
  aeschne: chassis('Æschne', 'Formule à roues découvertes et deux ailerons.', [2.3, 0.95, 4.1], 'fusele'),
  agrion: chassis('Agrion', 'Dragster : nez fin et énormes roues arrière.', [2.24, 1.05, 4.3], 'fusele'),
  mante: chassis('Mante', 'Grand break de sport, bon pour dribbler.', [1.98, 0.98, 3.86], 'hybride'),
  sirex: chassis('Sirex', 'Berline de rallye à grand aileron.', [2.12, 1.15, 3.9], 'hybride'),
  dytique: chassis('Dytique', 'Prototype ultra plat et large.', [2.14, 0.86, 3.9], 'plat'),
  nepe: chassis('Nèpe', 'Coin anguleux des années 70.', [2.14, 0.9, 4.0], 'plat'),
  perceoreille: chassis('Perce-oreille', 'Hypersportive à deux pinces à la poupe.', [2.28, 0.9, 3.95], 'plat'),
  lucane: chassis('Lucane', 'Pick-up de raid. Solide au but.', [2.1, 1.1, 3.56], 'haut'),
  bousier: chassis('Bousier', 'Fourgon de voyage, haut et carré.', [2.02, 1.6, 3.6], 'haut'),
  goliath: chassis('Goliath', 'Camion à roues géantes.', [2.56, 1.6, 3.6], 'haut')
};
const REST = U(17); // hauteur du centre de gravité, roues au sol
const noInput = () => ({ thr: 0, sx: 0, sy: 0, roll: 0, jump: false, boost: false, slide: false, use: false });

class Car {
  constructor(team, type) {
    this.team = team; this.type = type; this.box = CHASSIS[type];
    this.p = new V3(); this.v = new V3(); this.w = new V3(); this.q = new Q4();
    this.pp = new V3(); this.pq = new Q4();
    this.f = new V3(); this.u = new V3(); this.x = new V3(); this.n = new V3(0, 1, 0);
    this.in = noInput(); this.boost = 33; this.st = { but: 0, passe: 0, arret: 0, tir: 0, demo: 0, touche: 0, pts: 0, aerien: 0 };
    this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    this.p.set(x, REST, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0);
    this.q.setFromAxisAngle(_a.set(0, 1, 0), yaw); this.n.set(0, 1, 0);
    this.grounded = true; this.canDodge = this.jumped = this.holding = this.touching = false;
    this.air = 0; this.rate = 1; this.jt = this.dt = this.spun = 9; this.jend = this.ps = this.bt = this.bumpT = this.fastT = this.push = this.ry = this.rz = 0; this.freed = false;
    this.prevJump = this.prevBoost = false; this.stuck = this.low = this.righting = 0; this.dead = this.skid = this.chg = this.chgT = 0; this.lastHit = 9; this.boosting = this.fast = false; this.steer = this.dx = this.dy = 0; this.ev = [];
    this.axes(); this.pp.copy(this.p); this.pq.copy(this.q);
  }
  // copie d'un état, pour essayer un geste sans toucher au match
  copy(o) { const { p, v, w, q, f, u, x, n, pp, pq, in: i, ev, ...rest } = o; Object.assign(this, rest); this.p.copy(p); this.v.copy(v); this.w.copy(w); this.q.copy(q); this.f.copy(f); this.u.copy(u); this.x.copy(x); this.n.copy(n); this.in = { ...i }; this.ev = []; return this; }
  axes() { this.f.set(0, 0, 1).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q); this.x.set(1, 0, 0).applyQuaternion(this.q); }
  spin(axis, ang) { this.q.premultiply(_q.setFromAxisAngle(axis, ang)).normalize(); }
  center(out) { return out.copy(this.p).addScaledVector(this.f, this.box.ox).addScaledVector(this.u, this.box.oy); }
  get sonic() { return this.fast; }

  step(dt, freeBoost) {
    if (this.dead > 0) return;
    const i = this.in, T = TUNE, v = this.v, p = this.p;
    this.jt += dt; this.dt += dt; this.lastHit += dt; this.bumpT -= dt; this.push -= dt;
    this.axes();
    const press = i.jump && !this.prevJump; this.prevJump = i.jump;
    const d = arenaDist(p.x, p.y, p.z), n = arenaNormal(p, this.n), was = this.grounded;
    this.grounded = d < REST + (was ? 0.35 : 0.12) && this.u.dot(n) > 0.72 && this.jt > 0.12 && this.dt > 0.14;
    if (this.grounded && !was) { this.w.set(0, 0, 0); this.dt = this.spun = 9; this.ev.push('land'); }
    // le boost dure au moins 0,1 s par appui
    this.bt = i.boost && !this.prevBoost ? 0.1 : this.bt - dt; this.prevBoost = i.boost;
    this.boosting = (i.boost || this.bt > 0) && (freeBoost || this.boost > 0);
    if (this.boosting && !freeBoost) this.boost = Math.max(0, this.boost - T.burn * dt);
    v.y -= T.g * dt;
    if (this.grounded) this.drive(dt, d, n, press); else this.fly(dt, press, n, d);
    if (v.lengthSq() > T.max * T.max) v.setLength(T.max);
    // supersonique : acquis à 2200, gardé 1 s tant qu'on reste au-dessus de 2100
    const s = v.length(); this.fastT = s >= T.sonic ? 1 : this.fastT - dt; this.fast = s >= T.sonic || (this.fast && s >= T.keep && this.fastT > 0);
    p.addScaledVector(v, dt);
    this.axes();
    this.collideArena(dt);
  }
  drive(dt, d, n, press) {
    const i = this.in, T = TUNE, v = this.v;
    this.air = 0; this.canDodge = true; this.jumped = this.holding = false; this.stuck = this.low = this.righting = 0;
    // la caisse suit la surface
    const ax = _a.crossVectors(this.u, n), sn = ax.length();
    if (sn > 1e-5) this.spin(ax.multiplyScalar(1 / sn), Math.asin(Math.min(1, sn)) * (1 - Math.exp(-24 * dt)));
    this.axes();
    const vn = v.dot(n);
    if (d < REST) this.p.addScaledVector(n, (REST - d) * 0.35);
    // repère de conduite, dans le plan de la surface
    const ft = _c.copy(this.f).addScaledVector(n, -this.f.dot(n)).normalize(), rt = _d.crossVectors(n, ft);
    let vf = v.dot(ft), vr = v.dot(rt), keep = vn;
    if (d < REST && vn < 0) { // la surface dévie la vitesse sans la freiner
      const s = v.length(), t = Math.hypot(vf, vr); if (t > 0.1 && -vn < 0.35 * s) { vf *= s / t; vr *= s / t; } keep = 0;
    }
    const thr = this.boosting ? 1 : i.thr, sp = Math.abs(vf);
    if (Math.abs(thr) < 0.05) vf -= Math.sign(vf) * Math.min(sp, T.coast * dt);
    else if (thr * vf < -0.5) vf -= Math.sign(vf) * Math.min(sp, T.brake * dt);
    else vf += thr * U(lut(DRIVE, sp * 32)) * dt;
    if (this.boosting) vf += T.boostGround * dt;
    // braquage : la courbure diminue avec la vitesse ; le dérapage autorise un angle bien plus grand
    this.steer += (i.sx - this.steer) * (1 - Math.exp(-16 * dt));
    this.ps = clamp(this.ps + (i.slide ? 5 : -2) * dt, 0, 1);
    const uu = Math.abs(vf) * 32, wide = Math.max(1, lut(SLIDE, uu) / lut(STEER, uu));
    this.spin(n, -clamp(this.steer * vf * lut(TURN, uu) * 32 * lerp(1, wide, this.ps), -5.5, 5.5) * dt);
    this.axes();
    const ft2 = _e.copy(this.f).addScaledVector(n, -this.f.dot(n)).normalize(), rt2 = _g.crossVectors(n, ft2);
    // adhérence : la vitesse suit la caisse ; en dérapage elle garde sa direction et ne se réaligne que lentement
    // (juste après un choc d'éjection, la voiture glisse de côté au lieu de s'accrocher)
    const vg = _h.copy(ft2).multiplyScalar(vf).addScaledVector(rt2, vr * Math.exp(-(this.skid > 0 ? 2.5 : 14) * dt));
    if (this.ps > 0) {
      const vs = _i.copy(ft).multiplyScalar(vf).addScaledVector(rt, vr); vs.addScaledVector(rt2, -vs.dot(rt2) * (1 - Math.exp(-1.4 * dt)));
      vg.lerp(vs, this.ps);
    }
    v.copy(vg).addScaledVector(n, keep);
    // la surface retient la voiture, davantage sur les parois tant qu'elle roule ; au plafond la gravité l'emporte
    const rolling = Math.abs(thr) > 0.05 || Math.abs(vf) > 0.8;
    v.addScaledVector(n, -T.g * (0.5 + (rolling ? 1 - Math.abs(n.y) : 0)) * dt);
    if (press) { v.addScaledVector(this.u, T.jump); this.jt = 0; this.jumped = this.holding = true; this.grounded = false; this.ev.push('jump'); }
  }
  // pirouette : élan à l'horizontale dans la direction du stick, puis un tour complet de la caisse
  flip(fw, sd) {
    const T = TUNE, v = this.v;
    if (Math.abs(fw) < 0.1) fw = 0; if (Math.abs(sd) < 0.1) sd = 0;
    const m = Math.hypot(fw, sd) || 1; fw /= m; sd /= m;
    const h = _a.set(this.f.x, 0, this.f.z); if (h.lengthSq() < 0.05) h.set(-this.u.x, 0, -this.u.z).multiplyScalar(Math.sign(this.f.y) || 1); h.normalize();
    // plus forte de côté et surtout vers l'arrière quand on roule vite
    const along = v.x * h.x + v.z * h.z, k = Math.min(1, Math.abs(along) / T.max), back = Math.abs(along) < U(100) ? fw < 0 : (fw >= 0) !== (along >= 0);
    v.addScaledVector(h, fw * T.dodge * (back ? (1 + 1.5 * k) * 16 / 15 : 1));
    v.x += -h.z * sd * T.dodge * (1 + 0.9 * k); v.z += h.x * sd * T.dodge * (1 + 0.9 * k);
    this.dt = this.spun = 0; this.rate = 1; this.dx = sd; this.dy = fw; this.touching = false; this.ax = this.x.x; this.ay = this.x.y; this.az = this.x.z; this.freed = false; // axe du salto, dans le repère du stade
    this.ev.push('dodge'); // une pirouette qui part ballon collé frappe à nouveau : c'est le flick
  }
  fly(dt, press, n, d) {
    const i = this.in, T = TUNE, v = this.v;
    this.air += dt; this.low = d < 2.2 && !(this.boosting && v.lengthSq() > 36) ? this.low + dt : 0; // durée passée au ras du sol sans y poser les roues
    this.ps = Math.max(0, this.ps - 2 * dt);
    // premier saut : tenir le bouton prolonge la poussée, 0,2 s au plus ; le second reste possible 1,25 s après
    if (this.holding) { if (this.jt < T.holdT && (i.jump || this.jt < 0.025)) v.addScaledVector(this.u, T.hold * dt); else { this.holding = false; this.jend = this.jt; } }
    if (this.jumped && !this.holding && this.jt - this.jend > T.dodgeWindow) this.canDodge = false;
    if (press && this.canDodge && this.stuck <= 0.05) {
      this.canDodge = this.holding = false;
      if (Math.abs(i.sx) + Math.abs(i.sy) + Math.abs(i.roll) >= (this.dz ?? T.dz)) this.flip(i.sy, i.sx + i.roll); // en ligne, chacun garde sa zone morte
      else { v.addScaledVector(this.u, T.jump); this.ev.push('jump'); }
    }
    // contrôle aérien : tangage, lacet et roulis ont chacun leur couple et leur amortissement
    const roll = i.roll || (i.slide ? i.sx : 0), yaw = i.slide ? 0 : i.sx, pitch = this.dt < 0.95 ? 0 : i.sy;
    // tirer le stick à l'opposé d'une pirouette avant ou arrière l'annule
    const brake = this.spun < 2 * Math.PI ? clamp(-i.sy * Math.sign(this.dy) * 1.4, 0, 1) : 0;
    let wx = this.w.dot(this.x), wy = this.w.dot(this.u), wz = this.w.dot(this.f), turn = 0;
    // pendant une pirouette la caisse n'obéit plus au stick, sauf quand on l'annule : le tonneau répond alors tout de suite
    if (this.dt >= T.flipT || brake > 0.05) {
      wx += (pitch * 12.46 - wx * 2.88 * (1 - Math.abs(pitch))) * dt;
      wy += (-yaw * 9.11 - wy * 1.92 * (1 - Math.abs(yaw))) * dt;
      wz += (roll * 38.34 - wz * 4.79) * dt;
    }
    if (this.spun < 2 * Math.PI) {
      this.spun += 5.5 * dt; const end = this.spun >= 2 * Math.PI;
      // annulée, la rotation s'éteint sur un demi-tour environ (demi-tour salto)
      // relâcher le stick relance le salto, tant que dure l'élan de la pirouette.
      // En diagonale (« speed flip »), l'annulation arrête net l'avant-arrière et le tonneau va au bout : la voiture reste à plat.
      const diag = this.dy && Math.abs(this.dx) > 0.35;
      this.rate = brake > 0.05 ? this.rate * Math.exp(-(diag ? 12 : 2.1) * brake * dt) : this.dt < T.flipT ? Math.min(1, this.rate + 8 * dt) : this.rate;
      if (brake > 0.05) this.freed = true;
      // une fois annulé, ce qui reste du salto garde son plan dans le stade et la caisse obéit de nouveau : le tonneau
      // tourne autour du nez, sans dévier le demi-tour ; le salto passe avant lui dans la limite de rotation
      if (this.dy && this.freed) {
        wx = 0; turn = end ? 0 : this.dy * 5.5 * this.rate;
        wy = this.ry + (-yaw * 9.11 - this.ry * 1.92 * (1 - Math.abs(yaw))) * dt; wz = this.rz + (roll * 38.34 - this.rz * 4.79) * dt;
        const room = Math.sqrt(Math.max(0, 30.25 - turn * turn)), m = Math.hypot(wy, wz); if (m > room) { wy *= room / m; wz *= room / m; }
      } else if (this.dy) wx = end ? 0 : this.dy * 5.5 * this.rate;
      if (this.dx) wz = end ? 0 : diag && this.freed ? Math.sign(this.dx) * 5.5 : this.dx * 5.5;
      // pendant la pirouette la voiture reste à peu près à sa hauteur
      if (this.dt > 0.15 && this.dt < T.flipT && (v.y < 0 || this.dt < 0.21)) v.y *= Math.pow(0.65, dt * 120);
    }
    this.w.set(0, 0, 0).addScaledVector(this.x, wx).addScaledVector(this.u, wy).addScaledVector(this.f, wz);
    if (turn) this.w.addScaledVector(_e.set(this.ax, this.ay, this.az), turn);
    this.ry = wy; this.rz = wz;
    if (this.w.lengthSq() > 30.25) { const k = 5.5 / this.w.length(); this.ry *= k; this.rz *= k; this.w.multiplyScalar(k); }
    v.addScaledVector(this.f, (i.thr * T.airThr + (this.boosting ? T.boostAir : 0)) * dt);
    const wl = this.w.length();
    if (wl > 1e-4) this.spin(_a.copy(this.w).multiplyScalar(1 / wl), wl * dt);
    // sur le toit, le flanc ou coincé : comme dans le vrai jeu, la voiture ne se relève pas toute seule. Saut : elle se
    // retourne d'un bond ; gaz ou frein contre le sol : elle roule jusqu'à ses roues.
    if (press && this.stuck > 0.05) this.righting = 0.8;
    this.righting = Math.max(0, this.righting - dt);
    if (this.righting > 0 || (Math.abs(i.thr) > 0.1 && (this.stuck > 0.2 || this.low > 1))) {
      // en travers d'un arrondi trop court (à côté des poteaux), viser le sol ne suffit pas : se remettre à plat et s'écarter du mur
      const wedged = this.low > 1.5, up = wedged ? _d.set(0, 1, 0) : n, ax = _a.crossVectors(this.u, up);
      if (ax.lengthSq() < 0.01) ax.copy(this.f);
      this.w.set(0, 0, 0); this.spun = 9;
      this.spin(ax.normalize(), 5 * dt);
      if (wedged) { v.x += n.x * 22 * dt; v.z += n.z * 22 * dt; }
      if (this.u.dot(up) <= 0.72) { if (d < 1.9) v.addScaledVector(up, (T.g + 14) * dt); } else if (!wedged) v.addScaledVector(n, -14 * dt);
    }
  }
  collideArena(dt) {
    const { w, h, l, ox, oy } = this.box; let hit = false;
    const c = this.center(_g);
    if (arenaDist(c.x, c.y, c.z) > 2.8) { this.stuck = 0; return; }
    for (let k = 0; k < 8; k++) {
      const r = _b.copy(this.x).multiplyScalar(k & 1 ? w / 2 : -w / 2).addScaledVector(this.u, oy + (k & 2 ? h / 2 : -h / 2)).addScaledVector(this.f, ox + (k & 4 ? l / 2 : -l / 2));
      const pt = _c.copy(this.p).add(r), d = arenaDist(pt.x, pt.y, pt.z);
      if (d >= 0) continue;
      const n = arenaNormal(pt, _n); hit = true;
      this.p.addScaledVector(n, -d * 0.6);
      const vc = _d.crossVectors(this.w, r).add(this.v), vn = vc.dot(n);
      if (vn >= 0) continue;
      const rn = _e.crossVectors(r, n), I = 1.5, j = -(vn < -4 ? 1.3 : 1) * vn / (1 + rn.lengthSq() / I);
      this.v.addScaledVector(n, j * 0.8);
      if (!this.grounded) this.w.addScaledVector(rn, j / I * 0.6);
      this.v.addScaledVector(vc.addScaledVector(n, -vn), -0.012);
    }
    if (hit && !this.grounded) this.stuck += dt; else if (!hit) this.stuck = Math.max(0, this.stuck - dt * 2);
  }
}

// Contact voiture-ballon : choc (masses 180 et 30, sans rebond, friction 2) puis l'impulsion propre au genre.
// Renvoie la force de la touche, ou 0.
function hitBall(car, ball) {
  if (car.dead > 0) return 0;
  const { w, h, l } = car.box, c = car.center(_g), rel = _a.copy(ball.p).sub(c);
  if (rel.lengthSq() > (2.5 + ball.r) * (2.5 + ball.r)) { car.touching = false; return 0; }
  const lx = rel.dot(car.x), ly = rel.dot(car.u), lz = rel.dot(car.f);
  const cp = _b.copy(car.x).multiplyScalar(clamp(lx, -w / 2, w / 2)).addScaledVector(car.u, clamp(ly, -h / 2, h / 2)).addScaledVector(car.f, clamp(lz, -l / 2, l / 2));
  const n = _n.copy(rel).sub(cp), d = n.length();
  if (d >= ball.r) { car.touching = false; return 0; }
  if (d < 1e-3) n.copy(rel).normalize(); else n.multiplyScalar(1 / d);
  const reach = ball.reach(n);
  if (d >= reach) { car.touching = false; return 0; }
  const speed = _c.copy(ball.v).sub(car.v).length(); // vitesse relative avant le choc
  ball.p.addScaledVector(n, (reach - d) * 0.86); car.p.addScaledVector(n, (d - reach) * 0.14);
  // les quatre roues sur le ballon : pirouette rendue, sans limite de temps
  if (!car.grounded && n.dot(car.u) < -0.85 && (car.jumped || !car.canDodge)) { car.canDodge = true; car.jumped = car.holding = false; car.ev.push('reset'); }
  const r = cp.add(c).sub(car.p); // bras de levier depuis le centre de gravité
  const vr = _d.crossVectors(car.w, r).add(car.v).negate().add(ball.v).addScaledVector(_e.crossVectors(ball.w, n), -ball.r), vn = vr.dot(n);
  let force = 0;
  if (vn < 0) {
    const m = TUNE.mass, jn = -vn / (1 / m + 1 / 180);
    ball.v.addScaledVector(n, jn / m); car.v.addScaledVector(n, -jn / 180);
    const t = vr.addScaledVector(n, -vn), ts = t.length();
    if (ts > 1e-3) {
      const jt = Math.min(2 * jn, ts / (3.5 / m + 1 / 180)); // 3,5 = translation + rotation d'une boule pleine
      t.multiplyScalar(-jt / ts); ball.v.addScaledVector(t, 1 / m); car.v.addScaledVector(t, -1 / 180);
      ball.w.addScaledVector(_e.crossVectors(n, t), -2.5 / (m * ball.r));
    }
    force = -vn;
  }
  // poussée propre au genre, du centre de la voiture vers le ballon, aplatie et un peu rabattue vers l'avant :
  // au premier instant du contact, puis tous les deux pas tant qu'il dure (c'est elle qui donne sa force au flick)
  if (!car.touching || car.push <= 0 && speed > 3) {
    car.push = 0.012;
    const k = _e.copy(ball.p).sub(car.p); k.y *= TUNE.lift; k.normalize(); k.addScaledVector(car.f, -0.35 * k.dot(car.f)).normalize();
    // au basket, une frappe en plein saut lève franchement le ballon : de quoi tenter le panier
    const lift = !car.touching && !car.grounded && car.v.y > 2 ? TUNE.pop : 0;
    if (lift) { k.y += lift; k.normalize(); ball.v.y += TUNE.popV; }
    const s = Math.min(speed, U(4600));
    ball.v.addScaledVector(k, s * lut(HIT, s * 32) * Math.sqrt(30 / TUNE.mass));
    if (!car.touching) force = Math.max(force, speed);
  }
  car.touching = true;
  if (ball.disc) ball.w.x = ball.w.z = 0;
  if (force > 3) car.lastHit = 0;
  return force;
}

// Contact entre véhicules : bousculade, ou pulvérisation à vitesse supersonique. Renvoie la voiture détruite.
function hitCars(a, b) {
  if (a.dead > 0 || b.dead > 0) return null;
  const ca = a.center(_g), cb = b.center(_h);
  if (ca.distanceToSquared(cb) > 30) return null;
  const sa = (a.box.l - a.box.w) / 2, sb = (b.box.l - b.box.w) / 2, r = (a.box.w + b.box.w) / 2 * 0.95;
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const d = _a.copy(ca).addScaledVector(a.f, s * sa).sub(cb).addScaledVector(b.f, -t * sb), len = d.length();
    if (len >= r || len < 1e-3) continue;
    d.multiplyScalar(1 / len);
    a.p.addScaledVector(d, (r - len) * 0.3); b.p.addScaledVector(d, (len - r) * 0.3);
    const va = -a.v.dot(d), vb = b.v.dot(d), vn = va + vb;
    if (vn <= 0) continue;
    if (AR.pit) { ejectBump(a, b, d, va, vb, vn); continue; }
    const hitA = va >= vb && a.f.dot(d) < -0.6, hitB = vb > va && b.f.dot(d) > 0.6;
    const kills = c => TUNE.demo === 'contact' || (TUNE.demo === 'normal' || TUNE.demo === 'amis') && c.sonic;
    if (a.team !== b.team || TUNE.demo === 'amis') { if (hitA && kills(a)) return b; if (hitB && kills(b)) return a; }
    a.v.addScaledVector(d, vn * 0.5); b.v.addScaledVector(d, -vn * 0.5);
    if ((hitA || hitB) && vn > 3) bump(hitA ? a : b, hitA ? b : a, hitA ? va : vb);
  }
  return null;
}
function bump(by, to, speed) {
  if (by.bumpT > 0) return; by.bumpT = 0.25; by.ev.push('bump'); to.ev.push('bumped');
  const uu = speed * 32;
  to.v.addScaledVector(_b.copy(by.v).normalize(), U(lut(to.grounded ? BUMP : BUMPAIR, uu)) * 0.6);
  to.v.y += U(lut(BUMPUP, uu)); to.jt = 0; to.grounded = false; to.holding = false;
}

// Trajectoire à venir du ballon, partagée par les bots et les statistiques.
const PRED = { dt: 1 / 40, n: 160, pts: Array.from({ length: 160 }, () => new V3()), goal: 0, at: 0, b: new Ball() };
function predict(ball) {
  const b = PRED.b.copy(ball); PRED.goal = 0; PRED.at = 9;
  for (let i = 0; i < PRED.n; i++) {
    if (!PRED.goal) { if (HOOKS.ballForce) HOOKS.ballForce(b, PRED.dt, i * PRED.dt); b.step(PRED.dt); const s = scoredSide(b, 0.6); if (s) { PRED.goal = s; PRED.at = i * PRED.dt; } }
    PRED.pts[i].copy(b.p);
  }
}

// Fleurs à nectar : 6 grandes (plein de boost, 10 s) et des petites (+12, 4 s). Dispositions propres à Scarabolide.
const PADS = [];
function layPads() {
  PADS.length = 0;
  const add = (x, z, big) => PADS.push({ x, z, big, t: 0 });
  if (AR.tiles || AR.pit) return; // sur les alvéoles, pas de fleurs
  if (AR.mode === 'basket') {
    for (const s of [-1, 1]) { add(72, 72 * s, true); add(-72, 72 * s, true); add(77 * s, 0, true); }
    for (const s of [-1, 1]) { add(0, 27 * s); add(0, 60 * s); add(29 * s, 0); for (const t of [-1, 1]) { add(25 * s, 47 * t); add(52 * s, 31 * t); add(44 * s, 76 * t); } }
    return;
  }
  // dans la cuvette, les fleurs des coins restent sur le plat
  const cx = AR.R > 12 ? 90 : 98, cz = AR.R > 12 ? 114 : 124;
  for (const s of [-1, 1]) { add(cx, cz * s, true); add(-cx, cz * s, true); add(110 * s, 0, true); }
  for (const s of [-1, 1]) { add(0, 34 * s); add(0, 84 * s); add(0, 132 * s); add(32 * s, 0); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) { add(22 * s, 56 * t); add(64 * s, 38 * t); add(84 * s, 80 * t); add(44 * s, 114 * t); add(104 * s, 46 * t); }
}
layPads();
// changer de terrain : les dimensions et les plots sont lus à chaque usage, le décor est reconstruit à part
function setArena(mode, forme) {
  const m = ARENAS[mode] ? mode : 'foot', f = FORM_MODES.includes(m) && FORMES[forme] ? forme : 'standard', { name, note, ...shape } = FORMES[f];
  Object.assign(AR, { pit: false, cols: null, domes: null }, ARENAS[m], shape, { mode: m, forme: f }); layPads();
}
// hauteur du sol sous un point : les bosses et la courbe de la cuvette relèvent ce qui s'y pose (ombres, anneau du ballon)
const floorY = (x, z) => {
  let h = 0;
  if (AR.domes) for (const m of AR.domes) { const r2 = m.R * m.R - (x - m.x) ** 2 - (z - m.z) ** 2; if (r2 > 0) h = Math.max(h, Math.sqrt(r2) - (m.R - m.h)); }
  if (AR.R > 12) { const d = Math.max(0, Math.min(AR.W - Math.abs(x), AR.L - Math.abs(z), (AR.K - Math.abs(x) - Math.abs(z)) * Math.SQRT1_2)); if (d < AR.R) h = Math.max(h, AR.R - Math.sqrt(AR.R * AR.R - (AR.R - d) ** 2)); }
  return h;
};
