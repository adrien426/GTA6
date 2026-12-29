'use strict';
// Modes spéciaux de Scarabolide : Pouvoirs, Alvéoles, Ballon chercheur et Aiguillon (l'Éjection est dans eject.js).
// Toute la logique qui touche à la physique est ici. Elle tourne à l'identique chez l'hôte et chez les invités, qui la
// rejouent pour prédire ; seul le hasard (quel pouvoir tombe) est décidé par l'hôte et voyage dans les photos.

// ---------- les treize pouvoirs ----------
const POWERS = [null,
  { id: 'aimant', name: 'Aimant', note: 'Attire le ballon vers ta voiture pendant 4 secondes', color: '#5ab4ff' },
  { id: 'givre', name: 'Givre', note: 'Fige le ballon en plein vol ; une frappe brise la glace', color: '#a8e8ff' },
  { id: 'miel', name: 'Miel', note: 'Le ballon se colle à ta voiture ; saute pour le lancer', color: '#ffad14' },
  { id: 'gelee', name: 'Gelée royale', note: 'Nitro illimité et frappes bien plus fortes pendant 6 secondes', color: '#ffe566' },
  { id: 'essaim', name: 'Essaim', note: 'Des abeilles freinent l’adversaire le plus proche et lui coupent le nitro', color: '#d99a1e' },
  { id: 'criquet', name: 'Bond de criquet', note: 'Un saut immense droit sur le ballon, pirouette rendue', color: '#86df4a' },
  { id: 'rempart', name: 'Rempart de cire', note: 'Un mur d’alvéoles ferme ta cage pendant 5 secondes', color: '#f2c14e' },
  { id: 'rafale', name: 'Rafale', note: 'Un coup de vent projette le ballon vers le but adverse', color: '#d7f0ff' },
  { id: 'mandibules', name: 'Coup de mandibules', note: 'Une pince frappe le ballon à distance, droit devant toi', color: '#ff7a59' },
  { id: 'corne', name: 'Coup de corne', note: 'Envoie valser l’adversaire le plus proche', color: '#c58bff' },
  { id: 'echange', name: 'Échange', note: 'Tu prends la place de l’adversaire le mieux placé, et lui la tienne', color: '#ff74d4' },
  { id: 'trompe', name: 'Trompe de papillon', note: 'Aspire le ballon et le ramène vers toi', color: '#6fffd2' },
  { id: 'tourbillon', name: 'Tourbillon', note: 'Pendant 5 secondes, un tourbillon emporte le ballon et les adversaires', color: '#b9d7ff' }
];
const PW = Object.fromEntries(POWERS.map((p, k) => [p?.id, k]).slice(1));
const POWER_FIRST = 6; // secondes avant le premier pouvoir ; puis TUNE.every après chaque usage
const POWER_TIME = { aimant: 4, miel: 8, gelee: 6, tourbillon: 5 }; // effets qui durent sur la voiture
const WHIRL = 20; // rayon du tourbillon
const WALL_IN = 9; // le rempart se dresse à cette distance devant la ligne de but

// état partagé du mode en cours, remis à zéro à chaque engagement
const MX = { freeze: 0, fv: new V3(), carrier: -1, carry: 0, rel: new V3(), walls: [0, 0], seek: 0, speed: 0, bump: 0, off: false, charge: 0, side: -1, arm: 0, touched: false, thrown: -1, ev: [] };
const _mball = new Ball(), _ma = new V3(), _mb = new V3(), _mc = new V3(), _md = new V3(), _mq = new Q4(), _mm = new THREE.Matrix4();

// les pouvoirs : leur mode, ou la variante « avec pouvoirs » des autres jeux à ballon
// l'Aiguillon et l'Essai : le ballon se porte
const carrying = () => AR.mode === 'aiguillon' || AR.mode === 'essai';
const powered = () => !AR.pit && !carrying() && (AR.mode === 'pouvoirs' || !!TUNE.powers);

// ---------- le sol d'alvéoles ----------
// Deux moitiés symétriques d'hexagones à côtés plats. Une alvéole touchée se fêle, puis s'ouvre ; le ballon tombe dedans.
// La bande centrale et le bord, contre les parois, ne cassent jamais.
const TILES = (() => {
  const R = 14, H = Math.sqrt(3) * R, list = [], index = new Map();
  const key = (half, col, row) => (half > 0 ? 100000 : 0) + (col + 50) * 100 + row + 10;
  // pavage sans trou ni recouvrement : les colonnes impaires ont une alvéole à cheval sur le milieu (rang -1), commune aux deux camps
  for (const half of [1, -1]) for (let col = -7; col <= 7; col++) for (let row = col & 1 && half > 0 ? -1 : 0; row < 9; row++) {
    const x = col * 1.5 * R, z = H / 2 + row * H + (col & 1 ? H / 2 : 0);
    if (Math.abs(x) > STADE.W + R * 0.6 || z > STADE.L + H / 2 - 1 || Math.abs(x) + z > STADE.K + R * 0.9) continue;
    const fixed = row < 0 || Math.abs(x) > STADE.W - 10 || z > STADE.L - 9 || Math.abs(x) + z > STADE.K - 14;
    index.set(key(half, col, row), list.length);
    list.push({ x, z: half * z, half, q: col, r: row - (col - (col & 1)) / 2, fixed });
  }
  return {
    R, H, list, n: list.length, state: new Uint8Array(list.length), version: 0,
    reset() { this.state.fill(0); this.version++; },
    // l'alvéole qui contient ce point : la plus proche parmi les voisines possibles, sinon -1 (dehors)
    at(x, z) {
      const half = z < 0 ? -1 : 1, az = Math.abs(z), c0 = Math.round(x / (1.5 * R)); let best = -1, bd = R * R * 1.05;
      for (let col = c0 - 1; col <= c0 + 1; col++) {
        const r0 = Math.round((az - H / 2 - (col & 1 ? H / 2 : 0)) / H);
        for (let row = r0 - 1; row <= r0 + 1; row++) {
          const i = index.get(key(row < 0 ? 1 : half, col, row)); if (i === undefined) continue;
          const t = list[i], d = (x - t.x) ** 2 + (z - t.z) ** 2; if (d < bd) { bd = d; best = i; }
        }
      }
      return best;
    },
    openAt(x, z) { const i = this.at(x, z); return i >= 0 && this.state[i] === 2; },
    // abîme l'alvéole visée et ses voisines jusqu'à `ring` rangs ; rend le nombre d'alvéoles atteintes
    damage(x, z, ring) {
      const i = this.at(x, z); if (i < 0) return 0; const t = list[i]; let n = 0;
      for (let k = 0; k < list.length; k++) {
        const o = list[k]; if (o.half !== t.half || o.fixed || this.state[k] > 1) continue;
        if ((Math.abs(o.q - t.q) + Math.abs(o.r - t.r) + Math.abs(o.q + o.r - t.q - t.r)) / 2 <= ring) { this.state[k]++; n++; }
      }
      if (n) this.version++;
      return n;
    }
  };
})();

// ---------- cycle d'un engagement ----------
function modeReset(cars) {
  MX.freeze = MX.carry = MX.speed = MX.charge = MX.bump = MX.seek = 0; MX.off = false; MX.carrier = MX.side = -1; MX.walls[0] = MX.walls[1] = 0; MX.arm = AR.mode === 'essai' ? 0 : STING_ARM; MX.touched = false; MX.thrown = -1;
  for (const c of cars) { c.pw = 0; c.pwt = POWER_FIRST; c.fx = c.fxt = c.swarm = c.stk = 0; c.prevUse = false; }
  TILES.reset();
  if (AR.pit) ejectReset(cars);
}
// hôte et jeu en solo seulement : le hasard ne doit tomber qu'une fois
function modeGrant(cars, dt) {
  if (!powered()) return;
  cars.forEach((c, k) => {
    if (c.pw || c.fxt > 0 || c.dead > 0 || (c.pwt -= dt) > 0) return;
    let p; do p = 1 + (Math.random() * (POWERS.length - 1) | 0); while (p === c.last || !AR.GW && p === PW.rempart); // sans cage, pas de rempart
    c.pw = c.last = p; c.pwt = 0; MX.ev.push(['got', k, p]);
  });
}

// ---------- pouvoirs ----------
const attacked = team => team ? -AR.L : AR.L; // la ligne de but que cette équipe attaque
// `keep` : le ballon vient d'être frappé, sa nouvelle vitesse reste
// quand la voiture peut-elle rejoindre le ballon ? Une copie avance toute seule, rebonds compris, et s'arrête au rendez-vous.
function meet(ball, from, speed) {
  const still = MX.freeze > 0, held = MX.carrier >= 0; let t = 0;
  _mball.copy(ball);
  for (let n = 1; n <= 90; n++) {
    t = n / 60;
    if (held) _mball.p.addScaledVector(ball.v, 1 / 60); else if (!still) _mball.step(1 / 60);
    if (_mball.p.distanceTo(from) <= speed * t) break;
  }
  return t;
}
function release(cars, ball, fling, keep) {
  const k = MX.carrier; if (k < 0) return;
  MX.carrier = -1; MX.carry = 0;
  const c = cars[k]; if (!c) return;
  if (!keep) ball.v.copy(c.v); if (fling) ball.v.addScaledVector(c.u, 16).addScaledVector(c.f, 9);
  c.fx = c.fxt = 0; MX.ev.push(['release', k]);
}
// le ballon collé garde sa place sur la voiture, remonté sur le dessus
function stick(cars, k, ball, hold = 5) {
  const c = cars[k], { w, h, l, ox, oy } = c.box;
  MX.carrier = k; MX.carry = hold; MX.thrown = -1;
  MX.rel.copy(ball.p).sub(c.p).applyQuaternion(_mq.copy(c.q).invert());
  MX.rel.x = clamp(MX.rel.x, -w / 2, w / 2); MX.rel.z = clamp(MX.rel.z, ox - l / 2, ox + l / 2); MX.rel.y = Math.max(MX.rel.y, oy + h / 2 + ball.r - 0.3);
  MX.ev.push(['stick', k]);
}
// faux quand le pouvoir ne peut pas servir maintenant : on le garde
function usePower(cars, k, ball) {
  const c = cars[k], kind = c.pw, d = c.p.distanceTo(ball.p);
  switch (POWERS[kind].id) {
    case 'aimant': case 'miel': case 'gelee': case 'tourbillon':
      c.fx = kind; c.fxt = POWER_TIME[POWERS[kind].id]; return true;
    case 'givre':
      if (d > 90 || MX.freeze > 0 || ball.sunk) return false;
      release(cars, ball); MX.freeze = 3; MX.fv.copy(ball.v); ball.v.set(0, 0, 0); ball.w.set(0, 0, 0); return true;
    case 'essaim': {
      let best = -1, bd = 60;
      cars.forEach((o, n) => { if (o.team !== c.team && o.dead <= 0) { const q = o.p.distanceTo(c.p); if (q < bd) { bd = q; best = n; } } });
      if (best < 0) return false;
      cars[best].swarm = 4; MX.ev.push(['swarm', best]); return true;
    }
    case 'criquet': {
      if (d > 70 || d < 4 || ball.sunk) return false;
      // on vise l'endroit où le ballon sera : la voiture part à la vitesse qui l'y mène, chute comprise
      const t = meet(ball, c.p, 55), v0 = _ma.copy(_mball.p).sub(c.p).divideScalar(t);
      v0.y += 0.5 * TUNE.g * t; if (v0.length() > 75) v0.setLength(75);
      // la voiture se tourne dans le sens du bond, pirouette rendue comme après un saut
      const to = _md.copy(v0).normalize(), side = _mb.set(0, 1, 0).cross(to); if (side.lengthSq() < 1e-4) side.copy(c.x); side.normalize();
      c.q.setFromRotationMatrix(_mm.makeBasis(side, _mc.crossVectors(to, side), to)); c.axes();
      c.v.copy(v0); c.w.set(0, 0, 0);
      c.grounded = c.holding = false; c.jumped = c.canDodge = true; c.jt = c.jend = 0; c.dt = c.spun = 9; return true;
    }
    case 'rempart':
      MX.walls[c.team] = 5; return true;
    case 'rafale': {
      if (d > 80 || ball.sunk) return false;
      release(cars, ball); MX.freeze = 0;
      const to = _ma.set(clamp(ball.p.x * 0.3, -AR.GW * 0.6, AR.GW * 0.6), AR.GH * 0.4, attacked(c.team)).sub(ball.p).normalize();
      ball.v.addScaledVector(to, 55); ball.v.y += 10; return true;
    }
    case 'mandibules': {
      if (d > 42 || ball.sunk) return false;
      release(cars, ball); MX.freeze = 0;
      // la pince part de la voiture : le ballon s'en va dans le prolongement, un peu relevé
      const to = _ma.copy(ball.p).sub(c.p); to.y = Math.max(to.y, d * 0.3); to.normalize();
      ball.v.multiplyScalar(0.25).addScaledVector(to, 66); MX.ev.push(['punch', k, kind]); return true;
    }
    case 'corne': {
      let best = -1, bd = 40;
      cars.forEach((o, n) => { if (o.team !== c.team && o.dead <= 0) { const q = o.p.distanceTo(c.p); if (q < bd) { bd = q; best = n; } } });
      if (best < 0) return false;
      const o = cars[best], away = _ma.copy(o.p).sub(c.p).setY(0); if (away.lengthSq() < 1e-4) away.copy(c.f).setY(0); away.normalize();
      o.v.addScaledVector(away, 34); o.v.y = Math.max(o.v.y, 0) + 24; o.w.set(away.z * 5, 0, -away.x * 5);
      o.grounded = o.holding = false; o.jt = o.jend = 0; o.p.y += 0.4;
      MX.ev.push(['corne', best]); return true;
    }
    case 'echange': {
      // l'adversaire le plus près du ballon : c'est sa place qu'il est intéressant de prendre
      let best = -1, bd = Infinity;
      cars.forEach((o, n) => { if (o.team !== c.team && o.dead <= 0) { const q = o.p.distanceTo(ball.p); if (q < bd) { bd = q; best = n; } } });
      if (best < 0) return false;
      swapCars(c, cars[best]); MX.ev.push(['swap', k, best]); return true;
    }
    case 'trompe': {
      if (d > 75 || d < 6 || ball.sunk) return false;
      release(cars, ball); MX.freeze = 0;
      // le ballon est lancé pour retomber sur la voiture, chute comprise
      const t = clamp(d / 55, 0.35, 1.4), to = _ma.copy(c.p); to.y += 2.5;
      ball.v.copy(to).sub(ball.p).divideScalar(t); ball.v.y += 0.5 * TUNE.g * t; MX.ev.push(['punch', k, kind]); return true;
    }
  }
  return false;
}
// les deux voitures changent de place, avec leur élan et leur attitude
const SWAPPED = ['grounded', 'canDodge', 'jumped', 'holding', 'touching', 'air', 'jt', 'dt', 'spun', 'jend', 'ps', 'fastT', 'fast', 'stuck', 'low', 'righting', 'skid', 'rate', 'freed', 'ax', 'ay', 'az', 'dx', 'dy', 'steer'];
function swapCars(a, b) {
  for (const k of ['p', 'v', 'w', 'n']) { _mb.copy(a[k]); a[k].copy(b[k]); b[k].copy(_mb); }
  _mq.copy(a.q); a.q.copy(b.q); b.q.copy(_mq);
  for (const k of SWAPPED) { const t = a[k]; a[k] = b[k]; b[k] = t; }
  for (const c of [a, b]) { c.axes(); c.pp.copy(c.p); c.pq.copy(c.q); } // pas de traînée entre les deux places
}
// pris dans le tourbillon de la voiture `c` : on tourne autour d'elle, aspiré et soulevé
function whirl(c, p, v, dt, lift) {
  const dx = p.x - c.p.x, dz = p.z - c.p.z, d = Math.hypot(dx, dz), dy = p.y - c.p.y;
  if (d > WHIRL || dy > 22 || dy < -4) return false;
  const k = (1 - d / WHIRL) * dt, ux = d > 0.5 ? dx / d : 1, uz = d > 0.5 ? dz / d : 0;
  v.x += (-uz * 105 - ux * 55) * k; v.z += (ux * 105 - uz * 55) * k;
  v.y += (lift + (dy < 10 ? TUNE.g : 0)) * k;
  return true;
}
// à chaque pas, avant que les voitures bougent : usage des pouvoirs et effets qui pèsent sur elles
function modePre(cars, ball, dt) {
  if (AR.pit) return ejectPre(cars, dt);
  if (carrying()) return stingPre(cars, ball, dt);
  if (!powered()) return;
  cars.forEach((c, k) => {
    const press = c.in.use && !c.prevUse; c.prevUse = !!c.in.use;
    if (c.dead > 0) { c.fxt = c.swarm = 0; if (MX.carrier === k) release(cars, ball); return; }
    if (press && c.pw) { const kind = c.pw; if (usePower(cars, k, ball)) { c.pw = 0; c.pwt = TUNE.every; MX.ev.push(['use', k, kind]); } else MX.ev.push(['nope', k]); }
    if (c.fxt > 0) {
      c.fxt -= dt; if (c.fx === PW.gelee) c.boost = 100;
      if (c.fxt <= 0) { if (MX.carrier === k) release(cars, ball); c.fx = c.fxt = 0; }
    }
    // l'essaim : plus de nitro, des gaz bridés et de la traînée
    if (c.swarm > 0) { c.swarm = Math.max(0, c.swarm - dt); c.in.boost = false; c.in.thr = clamp(c.in.thr, -0.55, 0.55); c.v.x *= 1 - 0.8 * dt; c.v.z *= 1 - 0.8 * dt; }
    // le tourbillon emporte les adversaires proches ; au cœur ils quittent le sol
    if (c.fx === PW.tourbillon && c.fxt > 0) for (const o of cars) if (o.team !== c.team && o.dead <= 0 && whirl(c, o.p, o.v, dt, 26) && o.p.distanceToSquared(c.p) < 130) { o.grounded = false; o.jt = 0; }
  });
  // le porteur de miel lance le ballon en sautant
  const c = cars[MX.carrier]; if (c && c.in.jump && !c.prevJump) release(cars, ball, true);
  MX.walls[0] = Math.max(0, MX.walls[0] - dt); MX.walls[1] = Math.max(0, MX.walls[1] - dt);
}
function magnet(c, ball, dt) {
  const to = _ma.copy(c.p).sub(ball.p); to.y += 2.2; const d = to.length(); if (d > 45 || d < 1e-3) return;
  ball.v.addScaledVector(to, 130 * dt / d);
  ball.v.lerp(c.v, 1 - Math.exp(-1.6 * dt)); // entraîné avec la voiture plutôt que de tourner autour
}
// le rempart ne retient le ballon que du côté du terrain
function walls(ball) {
  for (const t of [0, 1]) {
    if (MX.walls[t] <= 0) continue;
    const s = t ? 1 : -1, r = ball.r, deep = ball.p.z * s, at = AR.L - WALL_IN;
    if (Math.abs(ball.p.x) > AR.GW + 5 || ball.p.y > AR.GH + 6 || deep + r <= at || deep - r >= at + 1.5) continue;
    ball.p.z = s * (at - r);
    if (ball.v.z * s > 0) { ball.impact = Math.max(ball.impact, ball.v.z * s); ball.v.z *= -0.75; ball.v.x *= 0.92; ball.v.y *= 0.92; MX.ev.push(['wall', t]); }
  }
}

// ---------- ballon chercheur ----------
// Après la première touche, le ballon file vers le but adverse de l'équipe qui l'a touché, comme dans le vrai jeu :
// 93 m/s d'emblée, 2,7 m/s de plus à chaque reprise par l'autre camp (une fois par seconde au plus), jusqu'à 144.
// L'option « vitesse douce » garde un ballon bien plus lent, à hauteur de capot.
const SEEK = { start: U(2900), step: U(85), top: U(4600), y: U(320), yaw: 1.45, pitch: 0.78, blend: 0.3, tilt: 7000 * Math.PI / 32768, wall: U(300), kick: [U(1000), U(92.75), U(2220), U(650), U(65)] };
function seek(ball, dt) {
  if (!MX.seek || MX.off || ball.sunk) return;
  if (TUNE.seekSoft) return seekSoft(ball, dt);
  const v = ball.v, sp = v.length(); if (sp < 1e-3) return;
  // le cap et la pente tournent vers le milieu de la cage, d'autant plus vite que le ballon va vite
  const x = -ball.p.x, y = SEEK.y - ball.p.y, z = MX.seek * AR.L - ball.p.z, k = sp / SEEK.top * dt;
  let yaw = Math.atan2(v.x, v.z), turn = Math.atan2(x, z) - yaw; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; yaw += turn * k * SEEK.yaw;
  let pitch = Math.asin(clamp(v.y / sp, -1, 1)); pitch = clamp(pitch + (Math.atan2(y, Math.hypot(x, z)) - pitch) * k * SEEK.pitch, -SEEK.tilt, SEEK.tilt);
  const s = sp + (MX.speed - sp) * (1 - Math.pow(1 - SEEK.blend, dt * 120)), c = Math.cos(pitch);
  v.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c).multiplyScalar(s);
}
function seekSoft(ball, dt) {
  // il vole bas, à hauteur de capot : on peut toujours se mettre en travers
  const to = _ma.set(clamp(ball.p.x * 0.45, -AR.GW * 0.55, AR.GW * 0.55), 4, MX.seek * (AR.L + 8)).sub(ball.p).normalize();
  const sp = ball.v.length(), dir = sp > 1e-3 ? _mb.copy(ball.v).multiplyScalar(1 / sp) : _mb.copy(to);
  // il infléchit sa course d'au plus 2,4 radians par seconde
  const ang = Math.acos(clamp(dir.dot(to), -1, 1));
  if (ang > 1e-4) { const axis = _mc.crossVectors(dir, to); if (axis.lengthSq() < 1e-9) axis.set(0, 1, 0); dir.applyAxisAngle(axis.normalize(), Math.min(ang, 2.4 * dt)); }
  ball.v.copy(dir).multiplyScalar(lerp(sp, MX.speed, 1 - Math.exp(-2.2 * dt)));
  ball.v.y += TUNE.g * dt; // un ballon qui se dirige ne tombe pas
}
// manqué : contre le mur du fond visé, il repart vers l'autre camp, relancé vers le haut et la cage d'en face
function seekBounce(ball) {
  if (!MX.seek || !(Math.abs(ball.p.x) > AR.GW || ball.p.y > AR.GH) || !(ball.p.z * MX.seek > AR.L - (TUNE.seekSoft ? ball.r + 1 : SEEK.wall))) return;
  if (!TUNE.seekSoft && !(ball.impact > 0 && Math.abs(ball.p.z) > AR.L - ball.r - 0.5)) return; // le vrai jeu attend le choc contre le mur
  MX.seek = -MX.seek; MX.ev.push(['turn']);
  if (TUNE.seekSoft) return;
  const to = _ma.set(0, SEEK.y, MX.seek * AR.L).sub(ball.p).normalize().multiplyScalar(0.7); to.y += 0.3;
  ball.v.addScaledVector(to, ball.v.length() / 3);
}
// engagement du vrai jeu : le ballon part d'un côté, lancé en l'air ; le côté change à chaque engagement
const seekSide = () => (G.score[0] + G.score[1]) % 2 ? 1 : -1;
function seekPlace(ball) { const [x, y, z] = SEEK.kick; ball.p.set(-x, Math.max(y, ball.r), seekSide() * z); }
function seekToss(ball) { ball.v.set(0, SEEK.kick[3], seekSide() * SEEK.kick[4]); }

// ---------- alvéoles ----------
// un choc au sol abîme le camp d'en face, une fois par touche ; plus le ballon est chargé, plus la zone est large
const CHARGE = [60, 160];
const chargeRing = () => MX.charge < CHARGE[0] ? 0 : MX.charge < CHARGE[1] ? 1 : 2;
function tileImpact(ball) {
  if (ball.sunk || !ball.floor || ball.impact < 6 || MX.side < 0 || (ball.p.z < 0 ? -1 : 1) !== (MX.side ? -1 : 1)) return;
  const ring = chargeRing();
  if (TILES.damage(ball.p.x, ball.p.z, ring)) { MX.ev.push(['break', ring]); MX.side = -1; MX.charge = 0; }
}

// ---------- l'aiguillon ----------
// Les aiguillons sortent un instant après la première touche : le ballon se plante alors sur la première voiture qui le
// touche. Le porteur file au but avec lui ou le lance (L3 / F), un peu moins vite que les autres ; un choc adverse le lui
// arrache, et au bout de sept secondes il s'échappe tout seul.
const STING_HOLD = 7, STING_WAIT = 0.9, STING_GRIP = 0.5, STING_ARM = 1.6, STING_SPEED = 58; // secondes, et vitesse du porteur
const ESSAI_HOLD = 12; // à l'Essai on a le temps de traverser le terrain, et le ballon se prend dès la première touche
const holdTime = () => AR.mode === 'essai' ? ESSAI_HOLD : STING_HOLD;
const carrySpeed = () => AR.mode === 'essai' ? 50 : STING_SPEED; // à l'Essai, les défenseurs doivent pouvoir rattraper le porteur
// essai marqué : le ballon porté dans l'en-but adverse, ou qui touche son sol après un lancer de l'équipe qui l'attaque
// (un ballon arraché ou échappé ne compte pas) ; rend le signe de z
function essaiSide(cars, ball) {
  const c = cars[MX.carrier], z = c ? c.p.z : ball.p.z, side = Math.sign(z);
  if (Math.abs(z) < AR.L - AR.zone) return 0;
  const team = side > 0 ? 0 : 1; // l'équipe 0 attaque vers +z
  if (c) return c.dead <= 0 && c.team === team ? side : 0;
  return ball.p.y < ball.r + 0.6 && MX.thrown === team ? side : 0;
}
function stingPre(cars, ball, dt) {
  if (MX.touched && MX.arm > 0 && (MX.arm -= dt) <= 0) MX.ev.push(['arm']);
  cars.forEach((c, k) => {
    const press = c.in.use && !c.prevUse; c.prevUse = !!c.in.use; c.stk = Math.max(0, c.stk - dt);
    if (MX.carrier !== k) return;
    const sp = c.v.length(), top = carrySpeed(); if (sp > top) c.v.multiplyScalar(Math.max(top / sp, 1 - dt * 4));
    if (!(press || c.dead > 0)) return;
    release(cars, ball); c.stk = STING_WAIT;
    if (c.dead <= 0) { ball.v.addScaledVector(c.f, 18); ball.v.y += 9; MX.thrown = c.team; MX.ev.push(['shot', k]); }
  });
}
function stingBall(cars, ball, dt) {
  const k = MX.carrier, c = cars[k];
  if (c) {
    MX.carry -= dt;
    // un adversaire touche la voiture ou le ballon : il s'arrache (sauf dans l'instant qui suit la prise)
    const at = c.center(_ma), thief = MX.carry < holdTime() - STING_GRIP && cars.find(o => o.team !== c.team && o.dead <= 0 && (o.center(_mb).distanceToSquared(at) < 15 || _mb.distanceToSquared(ball.p) < (ball.r + 1.6) ** 2));
    if (!thief && MX.carry > 0 && c.dead <= 0) {
      ball.p.copy(MX.rel).applyQuaternion(c.q).add(c.p); ball.v.copy(c.v); ball.w.set(0, 0, 0); ball.floor = false; ball.impact = 0;
      const d = arenaDist(ball.p.x, ball.p.y, ball.p.z); if (d < ball.r) ball.p.addScaledVector(arenaNormal(ball.p, _n), ball.r - d);
      return;
    }
    release(cars, ball); c.stk = STING_WAIT; ball.v.y += 14;
    if (thief) ball.v.addScaledVector(_mc.copy(ball.p).sub(thief.p).setY(0).normalize(), 9);
    MX.ev.push([thief ? 'steal' : 'slip', k]);
  }
  ball.step(dt);
}

// ---------- à chaque pas ----------
// remplace ball.step : gel, ballon porté, aimant, course du ballon chercheur, rempart, sol qui casse
function modeBall(cars, ball, dt) {
  const mode = AR.mode, pw = powered();
  if (carrying()) return stingBall(cars, ball, dt);
  if (pw) {
    if (MX.freeze > 0) {
      MX.freeze -= dt; ball.v.set(0, 0, 0); ball.impact = 0; ball.floor = false;
      if (MX.freeze <= 0) { MX.freeze = 0; ball.v.copy(MX.fv).multiplyScalar(0.5); MX.ev.push(['thaw']); }
      return;
    }
    const c = cars[MX.carrier];
    if (c && c.dead <= 0 && (MX.carry -= dt) > 0) {
      ball.p.copy(MX.rel).applyQuaternion(c.q).add(c.p); ball.v.copy(c.v); ball.w.set(0, 0, 0); ball.floor = false; ball.impact = 0;
      const d = arenaDist(ball.p.x, ball.p.y, ball.p.z); if (d < ball.r) ball.p.addScaledVector(arenaNormal(ball.p, _n), ball.r - d);
      return;
    }
    if (MX.carrier >= 0) release(cars, ball);
    for (const o of cars) if (o.fxt > 0 && o.fx === PW.aimant) magnet(o, ball, dt); else if (o.fxt > 0 && o.fx === PW.tourbillon) whirl(o, ball.p, ball.v, dt, 30);
  }
  if (mode === 'chercheur') { MX.bump = Math.max(0, MX.bump - dt); seek(ball, dt); }
  ball.step(dt);
  if (pw) walls(ball);
  if (mode === 'chercheur') seekBounce(ball); else if (AR.tiles) tileImpact(ball);
}
// la voiture qui porte le ballon ne le heurte pas
const modeHits = k => carrying() ? MX.carrier < 0 : MX.carrier !== k; // porté (aiguillon, essai), personne ne le frappe
// après une touche (hitBall a rendu une force)
function modeTouch(cars, c, ball, force) {
  const k = cars.indexOf(c);
  if (powered()) {
    if (MX.freeze > 0) { MX.freeze = 0; MX.ev.push(['thaw']); }
    if (MX.carrier >= 0 && MX.carrier !== k) release(cars, ball, false, true);
    if (c.fx === PW.gelee && c.fxt > 0 && force > 3) ball.v.addScaledVector(_ma.copy(ball.p).sub(c.p).normalize(), Math.min(force, 80) * 0.55);
    if (c.fx === PW.miel && c.fxt > 0 && MX.carrier < 0) stick(cars, k, ball);
  }
  if (carrying()) {
    MX.touched = true;
    if (MX.arm <= 0 && MX.carrier < 0 && !(c.stk > 0)) stick(cars, k, ball, holdTime());
  } else if (AR.mode === 'chercheur') {
    const to = c.team ? -1 : 1;
    if (TUNE.seekSoft) { if (MX.bump <= 0) { MX.speed = Math.min(96, Math.max(MX.speed ? MX.speed + 3.5 : 34, Math.min(ball.v.length() * 0.6, 44))); MX.bump = 0.3; } }
    // le vrai jeu n'accélère que lorsque l'autre camp reprend le ballon, et au plus une fois par seconde
    else if (to !== MX.seek && (MX.bump <= 0 || !MX.seek)) { MX.speed = Math.min(SEEK.top, (MX.speed || SEEK.start) + SEEK.step); MX.bump = 1; }
    MX.seek = to;
  } else if (AR.tiles) { MX.side = c.team; MX.charge = Math.min(400, MX.charge + force); }
}
// prévision de trajectoire : sol percé, gel et ballon chercheur
HOOKS.open = (x, z) => AR.tiles && TILES.openAt(x, z);
HOOKS.ballForce = (b, dt, t) => {
  if (carrying() || powered() && MX.carrier >= 0) { if (MX.carrier >= 0) b.v.set(0, 0, 0); return; } // porté : il ne tombera pas tout seul
  if (powered() && MX.freeze > 0) { if (t < MX.freeze) return void b.v.set(0, 0, 0); if (t - dt < MX.freeze) b.v.copy(MX.fv).multiplyScalar(0.5); }
  if (AR.mode === 'chercheur') seek(b, dt);
};

// ---------- photos réseau ----------
const modeBytes = n => AR.pit ? ejectBytes(n) : carrying() ? 12 : (powered() ? n * 8 + 27 : 0) + (AR.tiles ? Math.ceil(TILES.n / 4) + 3 : AR.mode === 'chercheur' ? 4 : 0);
function modeWrite(d, o, cars) {
  if (AR.pit) return ejectWrite(d, o, cars);
  const u8 = v => { d.setUint8(o, v); o += 1; }, i16 = v => { d.setInt16(o, clamp(Math.round(v) || 0, -32767, 32767)); o += 2; }, f32 = v => { d.setFloat32(o, v); o += 4; };
  if (powered()) {
    for (const c of cars) { u8(c.pw); u8(c.fx); i16(c.pwt * 100); i16(c.fxt * 1000); i16(c.swarm * 1000); }
    i16(MX.freeze * 1000); f32(MX.fv.x); f32(MX.fv.y); f32(MX.fv.z); u8(MX.carrier < 0 ? 255 : MX.carrier); i16(MX.carry * 1000);
    i16(MX.rel.x * 500); i16(MX.rel.y * 500); i16(MX.rel.z * 500); i16(MX.walls[0] * 1000); i16(MX.walls[1] * 1000);
  }
  if (carrying()) { u8(MX.carrier < 0 ? 255 : MX.carrier); i16(MX.carry * 1000); i16(MX.rel.x * 500); i16(MX.rel.y * 500); i16(MX.rel.z * 500); i16(MX.arm * 1000); u8(MX.touched ? 1 : 0); }
  else if (AR.tiles) {
    for (let k = 0; k < TILES.n; k += 4) { let v = 0; for (let j = 0; j < 4 && k + j < TILES.n; j++) v |= TILES.state[k + j] << j * 2; u8(v); }
    i16(MX.charge * 10); u8(MX.side + 1);
  } else if (AR.mode === 'chercheur') { u8(MX.seek + 1); i16(MX.speed * 100); u8(MX.off ? 1 : 0); }
  return o;
}
function modeRead(d, o, cars) {
  if (AR.pit) return ejectRead(d, o, cars);
  const u8 = () => d.getUint8(o++), i16 = () => { const v = d.getInt16(o); o += 2; return v; }, f32 = () => { const v = d.getFloat32(o); o += 4; return v; };
  if (powered()) {
    for (const c of cars) { c.pw = Math.min(u8(), POWERS.length - 1); c.fx = Math.min(u8(), POWERS.length - 1); c.pwt = i16() / 100; c.fxt = i16() / 1000; c.swarm = i16() / 1000; }
    MX.freeze = i16() / 1000; MX.fv.set(f32(), f32(), f32()); const k = u8(); MX.carrier = k < cars.length ? k : -1; MX.carry = i16() / 1000;
    MX.rel.set(i16() / 500, i16() / 500, i16() / 500); MX.walls[0] = i16() / 1000; MX.walls[1] = i16() / 1000;
  }
  if (carrying()) { const k = u8(); MX.carrier = k < cars.length ? k : -1; MX.carry = i16() / 1000; MX.rel.set(i16() / 500, i16() / 500, i16() / 500); MX.arm = i16() / 1000; MX.touched = !!u8(); }
  else if (AR.tiles) {
    let changed = false;
    for (let k = 0; k < TILES.n; k += 4) { const v = u8(); for (let j = 0; j < 4 && k + j < TILES.n; j++) { const s = v >> j * 2 & 3; if (TILES.state[k + j] !== s) { TILES.state[k + j] = s; changed = true; } } }
    if (changed) TILES.version++;
    MX.charge = i16() / 10; MX.side = u8() - 1;
  } else if (AR.mode === 'chercheur') { MX.seek = u8() - 1; MX.speed = i16() / 100; MX.off = !!u8(); }
  return o;
}
