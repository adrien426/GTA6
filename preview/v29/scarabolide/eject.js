'use strict';
// Mode « Éjection » : chacun pour soi sur un grand rayon de cire qui flotte au-dessus d'un lac de miel.
// Les alvéoles s'usent sous les roues puis tombent, le bord s'effrite au fil de la manche, et l'on se pousse dans le vide.
// La charge, les bousculades et le sol tournent à l'identique chez l'hôte et chez les invités, qui les rejouent pour
// prédire ; l'usure, les chutes et les manches sont décidées par l'hôte et voyagent dans les photos.

const CHARGE_KICK = 18, CHARGE_WAIT = 3.5, CHARGE_LAST = 0.45; // élan, attente et durée d'une charge
const WEAR_GRACE = 2.5, FALL_DELAY = 0.9, FIRST_RING = 14, RING_EVERY = 9, RING_WARN = 2.4; // secondes
const OUT_Y = -16; // en dessous, la voiture est dans le miel

// ---------- la plateforme ----------
// Hexagones à pointe vers ±z, rangés par anneaux autour du centre. état : 0 solide, 1 fêlée, 2 tombée.
const PLATE = (() => {
  const R = 7.5, W = Math.sqrt(3) * R, N = 5, S = 2 * N + 1, list = [], index = new Int16Array(S * S).fill(-1);
  for (let r = -N; r <= N; r++) for (let q = -N; q <= N; q++) {
    const ring = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; if (ring > N) continue;
    index[(r + N) * S + q + N] = list.length;
    list.push({ x: W * (q + r / 2), z: 1.5 * R * r, ring });
  }
  const n = list.length;
  return {
    R, W, N, n, list, rings: N, version: 0,
    state: new Uint8Array(n), wear: new Float32Array(n), timer: new Float32Array(n),
    reset(rings = N) { this.rings = rings; this.wear.fill(0); this.timer.fill(0); list.forEach((t, k) => { this.state[k] = t.ring > rings ? 2 : 0; }); this.version++; },
    // l'alvéole qui contient ce point, sinon -1 (arrondi en coordonnées hexagonales)
    at(x, z) {
      const r = z / (1.5 * R), q = x / W - r / 2, c = Math.round(-q - r); let a = Math.round(q), b = Math.round(r);
      const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r);
      if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c;
      return Math.abs(a) > N || Math.abs(b) > N ? -1 : index[(b + N) * S + a + N];
    },
    solidAt(x, z) { const i = this.at(x, z); return i >= 0 && this.state[i] < 2; },
    crack(k, delay) { if (this.state[k] !== 0) return false; this.state[k] = 1; this.timer[k] = delay; this.version++; return true; }
  };
})();

// ---------- la manche ----------
const EJ = { t: 0, ring: PLATE.N, hole: 0, settle: 0, done: false, round: 0, target: 3, pts: [] };
function ejectReset(cars) {
  const rings = cars.length && cars.length <= 4 ? 4 : PLATE.N; // moins de joueurs, plateau plus petit
  PLATE.reset(rings); EJ.t = 0; EJ.ring = rings; EJ.hole = 6; EJ.settle = 0; EJ.done = false;
  for (const c of cars) { c.out = false; c.chgT = c.skid = 0; c.chg = 2; c.hitBy = null; c.hitT = 0; c.wasG = true; } // pas de charge avant deux secondes
}
// départs répartis en cercle, nez vers le centre : [x, z, cap]
const ejectSpot = (k, n) => { const a = k / n * Math.PI * 2 + 0.3, r = (PLATE.rings - 1.4) * PLATE.W; return [Math.sin(a) * r, Math.cos(a) * r, a + Math.PI]; };

// ---------- la charge et les bousculades ----------
const _ej = new V3(), _ej2 = new V3();
// à chaque pas, avant que les voitures bougent (remplace les pouvoirs des autres modes)
function ejectPre(cars, dt) {
  cars.forEach((c, k) => {
    const press = c.in.use && !c.prevUse; c.prevUse = !!c.in.use;
    c.chg = Math.max(0, c.chg - dt); c.chgT = Math.max(0, c.chgT - dt); c.skid = Math.max(0, c.skid - dt);
    if (c.dead > 0 || !press || c.chg > 0) return;
    c.axes(); const f = _ej.copy(c.f); if (c.grounded) f.addScaledVector(c.n, -f.dot(c.n)).normalize();
    c.v.addScaledVector(f, CHARGE_KICK); c.chg = CHARGE_WAIT; c.chgT = CHARGE_LAST;
    MX.ev.push(['charge', k]);
  });
}
// contact entre deux voitures (d : de b vers a ; va, vb : leurs vitesses l'une vers l'autre). Personne n'est pulvérisé :
// chacun est projeté selon la vitesse de l'autre, bien plus fort si l'autre chargeait — de face, les deux reculent.
// La voiture projetée glisse un instant sans adhérence : c'est ce qui permet de la sortir par le côté.
function ejectBump(a, b, d, va, vb, vn) {
  a.v.addScaledVector(d, vn * 0.5); b.v.addScaledVector(d, -vn * 0.5);
  if (a.bumpT > 0 || b.bumpT > 0) return;
  const hit = (by, to, speed, sign) => {
    const hard = by.chgT > 0; if (speed < 6 && !hard) return false;
    const power = clamp(speed, 0, 50) * (hard ? 0.42 : 0.24) + (hard ? 8 : 0), push = _ej2.copy(d).multiplyScalar(sign).setY(0).normalize();
    to.v.addScaledVector(push, power); to.v.y = Math.max(to.v.y, 2 + power * 0.16);
    to.jt = 0; to.grounded = to.holding = false; to.skid = 0.45; to.hitBy = by; to.hitT = 4;
    return true;
  };
  const ab = hit(a, b, va, -1), ba = hit(b, a, vb, 1); // les deux, avant de rendre la main
  if (!ab && !ba) return;
  a.bumpT = b.bumpT = 0.3;
  a.ev.push(ab ? 'bump' : 'bumped'); b.ev.push(ba ? 'bump' : 'bumped');
}

// ---------- ce que décide l'hôte, à chaque pas de jeu ----------
// usure sous les roues, bord qui s'effrite, trous au hasard, chutes. Rend les voitures tombées et,
// quand la manche est jouée, le vainqueur (-1 : personne).
function ejectStep(cars, dt) {
  EJ.t += dt;
  const hold = 1 + cars.length * 0.15; // secondes de roulage qu'une alvéole supporte
  for (const c of cars) {
    if (c.dead > 0) continue;
    if (c.hitT > 0) c.hitT -= dt;
    const i = c.grounded && EJ.t > WEAR_GRACE ? PLATE.at(c.p.x, c.p.z) : -1;
    if (i >= 0 && PLATE.state[i] === 0) {
      const before = PLATE.wear[i] * 4 | 0;
      // à l'arrêt on l'abîme deux fois plus vite ; une réception brutale compte aussi
      PLATE.wear[i] += dt * (Math.hypot(c.v.x, c.v.z) < 6 ? 2 : 1) / hold + (c.wasG ? 0 : 0.2);
      if (PLATE.wear[i] >= 1) { PLATE.wear[i] = 1; PLATE.crack(i, FALL_DELAY); MX.ev.push(['crack', i]); }
      else if ((PLATE.wear[i] * 4 | 0) !== before) PLATE.version++;
    }
    c.wasG = c.grounded;
  }
  if (EJ.ring >= 0 && EJ.t > FIRST_RING + (PLATE.rings - EJ.ring) * RING_EVERY) {
    PLATE.list.forEach((t, k) => { if (t.ring === EJ.ring) PLATE.crack(k, RING_WARN + Math.random() * 0.5); });
    MX.ev.push(['ring', EJ.ring]); EJ.ring--;
  }
  if (EJ.t > EJ.hole) {
    EJ.hole += 2.6;
    const inner = []; for (let k = 0; k < PLATE.n; k++) if (PLATE.state[k] === 0 && PLATE.list[k].ring < EJ.ring) inner.push(k);
    if (inner.length > 6) PLATE.crack(inner[Math.random() * inner.length | 0], 1.8);
  }
  for (let k = 0; k < PLATE.n; k++) if (PLATE.state[k] === 1 && (PLATE.timer[k] -= dt) <= 0) { PLATE.state[k] = 2; PLATE.version++; MX.ev.push(['drop', k]); }
  const fallen = [];
  cars.forEach((c, k) => { if (c.dead > 0 || c.p.y > OUT_Y) return; c.dead = 1e6; c.out = true; fallen.push(k); });
  // il n'en reste qu'un : on attend un court instant, il peut encore tomber
  let winner;
  const alive = cars.filter(c => !c.out);
  if (!EJ.done && cars.length > 1 && alive.length <= 1) {
    EJ.settle += dt;
    if (!alive.length || EJ.settle > 0.9) { EJ.done = true; winner = alive.length ? cars.indexOf(alive[0]) : -1; }
  }
  return { fallen, winner };
}

// ---------- photos réseau ----------
const ejectBytes = n => PLATE.n + 3 + n * 2; // un octet par alvéole : état et quart d'usure
function ejectWrite(d, o, cars) {
  for (let k = 0; k < PLATE.n; k++) d.setUint8(o++, PLATE.state[k] | Math.min(3, PLATE.wear[k] * 4 | 0) << 2);
  d.setUint16(o, Math.min(65535, Math.round(EJ.t * 100))); o += 2; d.setUint8(o++, EJ.round & 255);
  cars.forEach((c, k) => { d.setUint8(o++, EJ.pts[k] | 0); d.setUint8(o++, c.out ? 1 : 0); });
  return o;
}
function ejectRead(d, o, cars) {
  let changed = false;
  for (let k = 0; k < PLATE.n; k++) {
    const v = d.getUint8(o++), s = v & 3, w = v >> 2 & 3;
    if (PLATE.state[k] !== s || Math.min(3, PLATE.wear[k] * 4 | 0) !== w) { PLATE.state[k] = s; PLATE.wear[k] = w / 4; changed = true; }
  }
  if (changed) PLATE.version++;
  EJ.t = d.getUint16(o) / 100; o += 2; EJ.round = d.getUint8(o++);
  cars.forEach((c, k) => { EJ.pts[k] = d.getUint8(o++); c.out = !!d.getUint8(o++); });
  return o;
}
