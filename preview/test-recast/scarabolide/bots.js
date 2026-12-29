'use strict';
// Adversaires et coéquipiers : temps d'arrivée, frappe orientée, repli, rotation des rôles, vol.
// speed : allure ; err : imprécision au but en mètres ; lag : temps de réaction ; skill : qualité de l'approche ; plan : sens du jeu ; doze : inattention.
// bold : audace. Le Champion compte arriver plus tôt, tourne sans s'écarter, renonce moins vite, frappe plus droit, soutient
// de plus loin et ramasse des fleurs au retour. Chaque valeur vient de duels en série contre l'Expert (bots contre bots).
const LEVELS = {
  facile: { name: 'Facile', elo: 400, speed: 0.6, err: 38, lag: 0.3, boost: 0.08, jump: 0.05, aerial: 0, skill: 0.1, plan: 0, doze: 0.45, bold: 0 },
  normal: { name: 'Normal', elo: 800, speed: 0.8, err: 17, lag: 0.16, boost: 0.25, jump: 0.3, aerial: 0, skill: 0.45, plan: 0.3, doze: 0.16, bold: 0 },
  expert: { name: 'Expert', elo: 1250, speed: 1, err: 2.5, lag: 0, boost: 1, jump: 1, aerial: 1, skill: 1, plan: 1, doze: 0, bold: 0 },
  champion: { name: 'Champion', elo: 1650, speed: 1, err: 2.5, lag: 0, boost: 1, jump: 1, aerial: 1, skill: 1, plan: 1, doze: 0, bold: 1 }
};
const _bg = new V3(), _bt = new V3(), _bh = new V3(), _bl = new V3(), _bm = new V3(), _bs = new V3();
// basket : le tir en saut est essayé « à blanc » sur une copie ; le bot ne saute que s'il mène au panier
const DRY = { car: null, ball: new Ball() };
function lobScores(car, ball, twice) {
  const c = (DRY.car || (DRY.car = new Car(car.team, car.type))).copy(car), b = DRY.ball.copy(ball), own = Math.sign(homeZ(car));
  c.in = noInput(); c.in.thr = 1;
  for (let t = 0; t < 3; t += 1 / 120) {
    c.in.jump = t < 0.2 || twice && t >= 0.22 && t < 0.27;
    c.step(1 / 120, false); b.step(1 / 120); hitBall(c, b);
    const s = scoredSide(b); if (s) return s !== own;
    if (t > 0.8 && b.v.y < 0 && b.p.y < AR.hoop.y - 4) return false;
  }
  return false;
}
function tryLob(car, ball, L, b, dt) {
  if (b.lob >= 0) { // geste en cours : on le mène au bout
    const i = car.in; b.lob += dt; i.thr = 1; i.sx = i.sy = i.roll = 0; i.boost = i.slide = false; i.jump = b.lob < 0.2 || b.twice && b.lob >= 0.22 && b.lob < 0.27;
    if (b.lob > 0.45) b.lob = -1;
    return true;
  }
  if ((b.look -= dt) > 0 || !car.grounded || car.n.y < 0.9 || ball.p.y > 9) return false;
  b.look = 1 / 30 + L.lag * 0.6;
  const dx = ball.p.x - car.p.x, dz = ball.p.z - car.p.z, d = Math.hypot(dx, dz);
  if (d > 16 || dx * car.f.x + dz * car.f.z < d * 0.8 || Math.hypot(ball.p.x, -Math.sign(homeZ(car)) * AR.hoop.z - ball.p.z) > 90) return false;
  for (const twice of [true, false]) if (lobScores(car, ball, twice)) { b.lob = 0; b.twice = twice; return tryLob(car, ball, L, b, dt); }
  return false;
}
const homeZ = car => car.team ? AR.L : -AR.L;
const CRUISE = U(1410); // vitesse de pointe sans boost
// vitesse la plus haute à laquelle les roues tiennent une courbure donnée (1/m)
const BEND_SPEED = [[0.028, 72], [0.035, 55], [0.044, 47], [0.075, 31], [0.127, 16], [0.22, 8]];

// Temps pour atteindre un point : virage, accélération puis vitesse de pointe.
function eta(car, q, ball, speed, fast, bold = 0) {
  const dx = q.x - car.p.x, dz = q.z - car.p.z, dist = Math.hypot(dx, dz) || 1e-3, d = Math.max(0, dist - ball.r - 2.3);
  const a = Math.acos(clamp((dx * car.f.x + dz * car.f.z) / dist, -1, 1)), v0 = Math.max(0, (car.v.x * dx + car.v.z * dz) / dist);
  const vm = Math.max(v0, (fast ? 66 : CRUISE) * speed), acc = fast ? 48 : 26, da = (vm * vm - v0 * v0) / (2 * acc);
  const run = d < da ? (Math.sqrt(v0 * v0 + 2 * acc * d) - v0) / acc : (vm - v0) / acc + (d - da) / vm;
  return run * (1 - 0.28 * bold) + Math.max(0, a - 0.25) * (0.45 - 0.27 * bold) + (car.grounded ? 0 : 0.5);
}
// Direction du contact pour que le ballon, compte tenu de sa vitesse, parte vers (x, z).
function strike(k, x, z, out) {
  const q = PRED.pts[k], a = PRED.pts[Math.max(k - 1, 0)], b = PRED.pts[Math.min(k + 1, PRED.n - 1)], w = 1 / (PRED.dt * (Math.min(k + 1, PRED.n - 1) - Math.max(k - 1, 0)));
  return out.set(x - q.x, 0, z - q.z).normalize().multiplyScalar(80).add(_bs.set((a.x - b.x) * w, 0, (a.z - b.z) * w)).normalize();
}

function botThink(car, cars, ball, level, dt, kickoff) {
  const L = typeof level === 'string' ? LEVELS[level] : level;
  if (AR.pit) ejectBot(car, cars, L, dt);
  else { botDrive(car, cars, ball, L, dt, kickoff); if (car.grounded && !car.in.jump) spare(car, cars); botPower(car, cars, ball, L, dt); }
  if (car.stuck > 0.2 && Math.abs(car.in.thr) < 0.1) car.in.thr = 1; // retombé sur le toit ou le flanc : il accélère pour se relever
}
// pouvoirs : le bot laisse passer un instant après l'avoir reçu, puis guette la bonne occasion
function botPower(car, cars, ball, L, dt) {
  const i = car.in, b = car.ai; i.use = false;
  if (!b) return;
  if (carrying()) { i.use = !!b.shoot && !car.prevUse; b.shoot = false; return; }
  if (!car.pw || car.dead > 0) { b.pwd = 0.4 + Math.random() * 1.4 + L.lag * 4; b.held = 0; return; }
  b.held = (b.held || 0) + dt;
  if ((b.pwd -= dt) > 0 || car.prevUse) return; // prevUse : relâcher avant de rappuyer
  const side = Math.sign(homeZ(car)), d = car.p.distanceTo(ball.p), ahead = _bs.copy(ball.p).sub(car.p).dot(car.f) > 0, danger = PRED.goal === side, theirs = (car.p.z - ball.p.z) * side > 0; // ballon entre moi et leur but
  switch (POWERS[car.pw].id) {
    case 'aimant': i.use = d < 34 && d > 6 && (theirs || danger); break;
    case 'givre': i.use = d < 85 && danger && PRED.at < 2.2; break;
    case 'miel': i.use = d < 14 && ahead && theirs; break;
    case 'gelee': i.use = d < 28 && ahead; break;
    case 'essaim': i.use = cars.some(o => o.team !== car.team && o.dead <= 0 && o.p.distanceTo(car.p) < 55 && o.p.distanceTo(ball.p) < d + 8); break;
    case 'criquet': i.use = d > 14 && d < 65 && ball.p.y > 6 && theirs; break;
    case 'rempart': i.use = danger && PRED.at > 0.3 && PRED.at < 3; break;
    case 'rafale': i.use = d < 75 && (danger || Math.abs(ball.p.z + side * AR.L) < 100 && theirs); break;
    case 'mandibules': i.use = d < 38 && (danger || theirs && ahead); break;
    case 'corne': i.use = cars.some(o => o.team !== car.team && o.dead <= 0 && o.p.distanceTo(car.p) < 36 && o.p.distanceTo(ball.p) < d + 6); break;
    case 'echange': i.use = cars.some(o => o.team !== car.team && o.dead <= 0 && o.p.distanceTo(ball.p) < d - 28); break;
    case 'trompe': i.use = d > 18 && d < 70 && !theirs && (danger || Math.abs(ball.p.z - side * AR.L) < 110); break; // je suis derrière : il revient vers moi, loin de ma cage
    case 'tourbillon': i.use = d < 16 || cars.some(o => o.team !== car.team && o.dead <= 0 && o.p.distanceTo(car.p) < 12 && d < 30); break;
  }
  if (b.held > 15) i.use = true; // à force d'attendre, il finit par s'en servir
  if (i.use) b.pwd = 0.8; // raté : il retentera un peu plus tard
}
// un bot ne fonce pas dans un coéquipier joueur : si leurs trajectoires vont se croiser, c'est lui qui s'écarte.
// Entre bots, seul le soutien cède le passage à un coéquipier mieux placé, et l'anticipe un peu plus tôt
// (mesuré en duel : un à deux cinquièmes de chocs en moins, sans perte de force).
function spare(car, cars) {
  const i = car.in;
  for (const o of cars) {
    const bot = !o.human && o.pid == null;
    if (o === car || o.team !== car.team || o.dead > 0 || bot && !(car.ai?.role > 0 && o.ai?.role < car.ai.role) || Math.abs(o.p.y - car.p.y) > 3) continue;
    const dx = o.p.x - car.p.x, dz = o.p.z - car.p.z, vx = o.v.x - car.v.x, vz = o.v.z - car.v.z;
    const t = clamp(-(dx * vx + dz * vz) / (vx * vx + vz * vz + 1e-6), 0, bot ? 1.1 : 0.7), rx = dx + vx * t, rz = dz + vz * t; // au plus près
    if (rx * rx + rz * rz > (bot ? 32 : 26)) continue;
    i.sx = clamp(i.sx + (rx * car.x.x + rz * car.x.z > 0 ? 1 : -1), -1, 1); i.boost = false; if (car.v.dot(car.f) > 12 && t > 0.2) i.thr = 0;
    return;
  }
}
function botDrive(car, cars, ball, L, dt, kickoff) {
  const i = car.in, b = car.ai || (car.ai = { t: 0, seq: 0, ex: 0, wait: 0, nap: 0, late: 0, tgt: new V3(), kx: (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 1.8), kd: Math.random() * 0.16, lob: -1, look: 0, dash: 0 });
  if (AR.hoop && tryLob(car, ball, L, b, dt)) return;
  if (b.dash > 0) return dashFlip(car, b, dt);
  if (car.grounded && !(b.air > 0) && b.wait > 0) { b.wait -= dt; i.jump = false; return; } // temps de réaction : la dernière commande continue
  b.wait = L.lag;
  i.jump = i.boost = i.slide = false; i.roll = 0; i.sy = 0; i.sx = 0; i.thr = 1;
  const step = b.step = Math.max(dt, L.lag); // temps écoulé depuis la décision précédente
  // engagement resté sans touche : un coéquipier humain qui n’y va pas ne doit pas bloquer la partie, au bout de 5 s le bot y va
  b.ko = kickoff ? (b.ko || 0) + step : 0;
  b.t -= step;
  if (b.t <= 0) { b.t = 0.6 + Math.random() * 0.6; b.ex = (Math.random() - 0.5) * 2 * L.err; b.go = Math.random() < L.boost; b.hop = Math.random() < L.jump; b.tt = 0.26 + Math.random() * 0.14; if (Math.random() < L.doze) b.nap = 0.5 + Math.random(); }
  if (b.air > 0) { b.air -= dt; return flyTo(car, b, ball, dt); }
  if (!car.grounded) { if (b.save >= 0) return saveJump(car, b, ball, dt); if (b.seq > 0) return jumpSeq(car, b, ball, dt); level_(car); if (car.air > 2.5 && car.stuck > 0.05) i.jump = !car.prevJump; return; } // resté en équilibre sur le nez : un saut le remet d'aplomb
  b.seq = 0; b.save = -1;
  if (b.nap > 0 && !kickoff && !(AR.mode === 'chercheur' && MX.seek === Math.sign(homeZ(car)))) { b.nap -= step; i.thr = car.v.length() < 15 ? 0.6 : 0; return; } // le ballon chercheur fonce sur sa cage : pas de rêverie

  b.role = 0; b.crowd = false; // Chercheur et Aiguillon gardent leurs propres placements
  if (AR.mode === 'chercheur' && seekDrive(car, cars, ball, L, b)) return;
  if (carrying() && stingDrive(car, cars, ball, L, b)) return;
  const hz = homeZ(car), side = Math.sign(hz), near = PRED.pts[8], danger = PRED.goal === side, B = L.bold || 0;
  // rôle : le premier à pouvoir jouer le ballon attaque, le suivant soutient, le dernier couvre
  const time = c => eta(c, near, ball, 1, c.boost > 15, B) + ((c.p.z - near.z) * side < 0 ? 0.7 : 0) + (c.dead > 0 ? 9 : 0);
  const mine = time(car); let role = 0, foe = 9;
  for (const c of cars) if (c.team !== car.team) foe = Math.min(foe, eta(c, near, ball, 1, c.boost > 15, B) + (c.dead > 0 ? 9 : 0)); else if (c !== car) { const t = time(c); if (t < mine || (t === mine && cars.indexOf(c) < cars.indexOf(car))) role++; }

  if (b.ko > 5) role = 0;
  b.role = role; b.crowd = cars.some(o => o !== car && o.team === car.team && o.dead <= 0 && o.p.distanceToSquared(car.p) < 170);
  if (role > 0 && !danger) {
    if (car.boost < 45) { const pad = nearPad(car, side, ball); if (pad) return go(car, _bg.set(pad.x, 0, pad.z), L, b, false); }
    if (role === 1) _bg.set(clamp(ball.p.x * 0.5, -70, 70), 0, clamp(ball.p.z + side * (60 + 25 * B), -AR.L + 20, AR.L - 20));
    else if (AR.tiles) _bg.set(clamp(ball.p.x * 0.5, -60, 60), 0, side * AR.L * 0.45); // aux alvéoles, pas de cage : le dernier veille au milieu de son camp
    else if ((ball.p.z - hz) * -side < 90) _bg.set((ball.p.x > 0 ? -1 : 1) * 16, 0, hz - side * 5); // dernier homme : au second poteau, hors du chemin
    else _bg.set(clamp(ball.p.x * 0.25, -24, 24), 0, lerp(ball.p.z, hz, 0.72));
    const far = car.p.distanceTo(_bg);
    if (B && car.boost < 80 && far > 30) { const pad = padOnWay(car, _bg); if (pad) _bg.set(pad.x, 0, pad.z); }
    go(car, _bg, L, b, far > 70 && b.go);
    if (far < 18) i.thr = 0;
    return;
  }

  const fast = car.boost > 14 && (b.go || (L.plan > 0 && (danger || kickoff))), last = danger ? Math.max(2, Math.floor(PRED.at / PRED.dt)) : PRED.n - 1;
  const goalZ = AR.hoop ? -Math.sign(hz) * AR.hoop.z : AR.tiles ? -side * 90 : -hz; // au basket, on vise le panier ; sur les alvéoles, le sol d'en face
  const gx = AR.tiles ? clamp(b.ex * 3, -70, 70) : clamp(b.ex, -AR.GW - 10, AR.GW + 10), guard = danger || (near.z - hz) * -side < 48;
  const goalward = (k, out) => { const q = PRED.pts[k]; return guard ? strike(k, q.x + (q.x > 0 ? 70 : -70), q.z - side * 65, out) : strike(k, gx, goalZ, out); };
  if (!kickoff && !danger && L.plan) {
    // l'adversaire sera là bien avant : se replacer entre le ballon et le but plutôt que de se jeter
    const back = (car.p.z - near.z) * side, late = mine - foe;
    if (late > (0.45 + 0.7 * B) / L.plan - (back < 0 ? 0.35 : 0)) {
      _bg.set(near.x * 0.45, 0, lerp(near.z, hz, back < 0 ? 0.75 : 0.55)); const far = Math.hypot(_bg.x - car.p.x, _bg.z - car.p.z);
      if (car.boost < 40 && Math.abs(near.z - hz) > 130) { const pad = nearPad(car, side, ball); if (pad) return go(car, _bg.set(pad.x, 0, pad.z), L, b, false); }
      if (far < 26 && back > 0) { _bg.copy(near); go(car, _bg, L, b, false); i.thr = car.v.length() > 17 ? 0 : 0.5; return; }
      return go(car, _bg, L, b, far > 65 && b.go);
    }
    if (car.boost < 20 && foe - mine > 1.1) { const pad = nearPad(car, side, ball); if (pad && Math.hypot(pad.x - car.p.x, pad.z - car.p.z) < 45) return go(car, _bg.set(pad.x, 0, pad.z), L, b, false); }
  }

  // premier point de rendez-vous tenable, en comptant le détour pour bien se placer derrière le ballon
  const jumpBall = kickoff && AR.hoop; // entre-deux du basket : on va chercher le ballon à sa retombée, pas avant
  let k = -1;
  for (let n = 1; n <= last; n += 2) {
    const q = PRED.pts[n], t = n * PRED.dt;
    if (q.y > ball.r + (jumpBall ? 2 : 5)) {
      if (!L.aerial || q.y > 45 || car.boost < 40 || t < 0.6 || t > 2.6 || car.n.y < 0.95) continue;
      _bh.copy(q).sub(car.p).addScaledVector(car.v, -t); _bh.y += 0.5 * TUNE.g * t * t - (TUNE.jump + TUNE.hold * TUNE.holdT) * t;
      const need = _bh.multiplyScalar(2 / (t * t)).length(); _bt.copy(q).sub(car.p).setY(0).normalize();
      if (need < 32 && _bt.dot(car.f) > 0.9 && (q.z - car.p.z) * side < 0 && _bt.dot(strike(n, 0, goalZ, _bm)) > 0.5) {
        // viser nettement en arrière du ballon, dans l'axe de la frappe : c'est ce qui l'envoie au but au lieu de le dévier
        b.air = t + 0.15; b.left = t; (b.aim || (b.aim = new V3())).copy(_bm); b.tgt.copy(q).addScaledVector(_bm, -ball.r * 1.6); b.tgt.y -= 0.5; b.hold = 0; b.dj = false; return flyTo(car, b, ball, dt);
      }
      continue;
    }
    const line = _bt.set(q.x - car.p.x, 0, q.z - car.p.z).normalize().dot(goalward(n, _bm));
    if (eta(car, q, ball, L.speed, fast, B) + (kickoff || danger ? 0 : (1 - line) * (0.55 - 0.33 * B) * L.plan) <= t) { k = n; break; }
  }
  const lost = k < 0; if (lost) k = last;
  const q = _bt.copy(PRED.pts[k]), T = k * PRED.dt, aim = goalward(k, _bh), to = _bm.set(q.x - car.p.x, 0, q.z - car.p.z), dist = to.length(); to.normalize();
  const line = to.dot(aim), wrong = (car.p.z - q.z) * side < 1.5;
  if (kickoff) _bg.set(q.x + b.kx, 0, q.z);
  else if (danger && lost) _bg.set(q.x, 0, hz - side * 4);
  else {
    // viser un point de l'axe de frappe en arrière du ballon : la trajectoire se couche sur cet axe avant le contact
    _bg.copy(q).addScaledVector(aim, -clamp((dist - 9) * (0.55 - 0.27 * B), 1.5, 65 - 27 * B) * L.skill * clamp(2.4 - b.late, 0, 1)).setY(0);
    b.late = dist < 60 && line < 0.9 ? b.late + step : 0; // patience : au bout d'un moment, frapper quand même
    if (wrong && line < 0.3) _bg.set(q.x + (car.p.x > q.x ? 1 : -1) * 18, 0, q.z + side * 27); // du mauvais côté : contourner, ne jamais pousser vers son but
  }
  if (kickoff && (b.kd -= step) > 0) { i.thr = 0; return; } // à l'engagement, chacun a son départ et son angle d'attaque
  _bg.x = clamp(_bg.x, -AR.W + 8, AR.W - 8); if (!danger) _bg.z = clamp(_bg.z, -AR.L + 3, AR.L - 3);
  go(car, _bg, L, b, fast && (line > 0.5 || danger || kickoff || dist > 70));
  // en avance : ralentir pour frapper au bon moment
  if (!kickoff && !danger && line > 0.7 && T > 0.4 && car.v.length() * T > (dist - ball.r) * 1.25) { i.thr = 0; i.boost = false; }
  if (jumpBall && T > 0.3 && car.v.length() > 22 && car.v.length() * T > dist * 1.08) { i.thr = car.v.length() * T > dist * 1.35 ? -0.5 : 0; i.boost = false; } // en avance sur l'entre-deux : lever le pied
  // à portée de panier : arriver à allure mesurée, et garder le saut pour le tir
  const shoot = AR.hoop && Math.hypot(ball.p.x, -side * AR.hoop.z - ball.p.z) < 75;
  if (shoot && !danger && close2(car, ball, 30) && car.v.length() > 30) { i.thr = 0; i.boost = false; }
  // saut puis pirouette au bon moment
  const now = _bt.copy(ball.p).sub(car.p), close = now.length(), rel = _bm.copy(ball.v).sub(car.v), rate = Math.max(1, -rel.dot(now) / close), ttc = (close - ball.r - 2.4) / rate, miss = Math.abs(now.x * rel.z - now.z * rel.x) / (Math.hypot(rel.x, rel.z) || 1);
  if (!shoot && (b.hop || kickoff && L.plan > 0) && miss < 3.2 && ttc < b.tt && now.setY(0).normalize().dot(car.f) > 0.8 && (line > 0.6 || danger || kickoff) && car.v.length() > (jumpBall ? 12 : 17) && car.n.y > 0.9 && ball.p.y < 10) { b.seq = 0.001; i.jump = true; b.wait = 0; }
}
// un point juste derrière : reculer droit dessus est bien plus court que faire demi-tour
function backTo(car, g) {
  const dx = g.x - car.p.x, dz = g.z - car.p.z, x = -(dx * car.x.x + dz * car.x.z), y = dx * car.f.x + dz * car.f.z, far = Math.hypot(dx, dz);
  if (!car.grounded || far > 45 || y > -0.75 * far || car.v.dot(car.f) > 16) return false;
  car.in.thr = -1; car.in.sx = clamp(Math.atan2(x, -y) * 3, -1, 1); car.in.boost = false; return true;
}
// se poster en un point sans le dépasser : en marche arrière s'il est derrière, et en freinant à l'approche
function park(car, g, L, b) {
  const far = Math.hypot(g.x - car.p.x, g.z - car.p.z);
  if (backTo(car, g)) return far;
  go(car, g, L, b, far > 45);
  if (far < 30 && car.v.dot(car.f) > 6 + far * 1.6) { car.in.thr = -1; car.in.boost = false; }
  return far;
}
// ballon chercheur : inutile de lui courir après, il revient tout seul. On monte la garde et on le cueille au sol dès qu'on peut ;
// sinon le coéquipier le mieux placé va l'attendre sur son passage devant la cage et saute à sa rencontre.
const SAVE_Z = 14; // mètres devant la ligne de but
// temps pour s'élever de h mètres : un saut bouton tenu, plus un second au décollage quand il faut monter haut (15 m au plus)
const riseTime = h => h <= 2.3 ? (Math.sqrt(83 + 50.6 * h) - 9.1) / 25.3 : h <= 6.5 ? 0.2 + (14.2 - Math.sqrt(Math.max(0, 201.6 - 40.6 * (h - 2.33)))) / 20.3 : 0.22 + (23.3 - Math.sqrt(Math.max(0, 542.9 - 40.6 * (h - 2.33)))) / 20.3;
function seekDrive(car, cars, ball, L, b) {
  const hz = homeZ(car), side = Math.sign(hz), mates = cars.filter(c => c.team === car.team && c.dead <= 0), place = mates.indexOf(car);
  // à l'engagement, seul le plus proche va au ballon
  if (!MX.seek) return !(b.ko > 5) && car !== mates.reduce((a, c) => c.p.distanceToSquared(ball.p) < a.p.distanceToSquared(ball.p) ? c : a) && guardGoal(car, ball, L, b, mates.length, place);
  if (MX.seek !== side) return guardGoal(car, ball, L, b, mates.length, place);
  for (let n = 1; n < PRED.n; n += 2) {
    const q = PRED.pts[n], t = n * PRED.dt;
    if (q.y > ball.r + 5 || (q.z - hz) * -side < 2 || eta(car, q, ball, L.speed, car.boost > 5) > t + 0.12) continue;
    go(car, _bg.set(q.x, 0, q.z), L, b, true);
    if (Math.hypot(q.x - car.p.x, q.z - car.p.z) < 5) car.in.thr = 0; // déjà placé : attendre
    if (t < 0.32 && q.y > ball.r + 1.4 && car.grounded && close2(car, ball, 26) && Math.random() < 0.3 + L.jump * 0.7) { car.in.jump = true; b.seq = 0.001; b.wait = 0; }
    return true;
  }
  // trop haut pour le prendre au sol : le point où il passe devant la cage, confié au plus proche
  let k = 0; for (let n = 1; n < PRED.n; n++) if ((PRED.pts[n].z - hz) * -side < SAVE_Z) { k = n; break; }
  const s = PRED.pts[k], t = k * PRED.dt, near = c => (c.p.x - s.x) ** 2 + (c.p.z - s.z) ** 2;
  if (!k || car !== mates.reduce((a, c) => near(c) < near(a) ? c : a)) return guardGoal(car, ball, L, b, mates.length, place);
  const gx = clamp(s.x, -AR.GW + 2, AR.GW - 2), far = Math.hypot(gx - car.p.x, s.z - car.p.z), need = s.y - ball.r * 0.6 - car.p.y; // viser le ballon par en dessous, en mordant franchement dessus
  if (far < 3.5) car.in.thr = car.v.length() > 8 ? -1 : 0; else park(car, _bg.set(gx, 0, s.z), L, b);
  if (!car.grounded || need < 0.3) return true;
  // haut et il reste de l'énergie : les meilleurs décollent pour de bon
  if (L.aerial && need > 6.5 && car.boost > 25 && t > 0.45 && t < 2.2 && car.n.y > 0.95 && _bt.set(s.x - car.p.x, 0, s.z - car.p.z).normalize().dot(car.f) > 0.6) {
    b.air = t + 0.15; b.left = t; (b.aim || (b.aim = new V3())).set(0, 0, -side); b.tgt.copy(s); b.tgt.z -= side * ball.r; b.hold = 0; b.dj = false; car.in.jump = true; return true;
  }
  if (far < ball.r + 4 && need < 15 && t <= riseTime(need) + L.lag + 0.03 && Math.random() < 0.4 + L.jump * 0.6) { car.in.jump = true; b.save = 0; b.dj = need <= 6.5; b.wait = 0; }
  return true;
}
// saut d'arrêt : tout droit, bouton tenu, puis un second saut si le ballon passe encore au-dessus
function saveJump(car, b, ball, dt) {
  const i = car.in; b.save += dt;
  level_(car);
  i.jump = b.save < 0.2;
  if (!b.dj && b.save > 0.21) { i.jump = true; i.sx = i.sy = i.roll = 0; b.dj = true; }
}
// en éventail devant la cage, tournés vers le jeu
function guardGoal(car, ball, L, b, count, place) {
  const hz = homeZ(car), side = Math.sign(hz), spread = count > 1 ? place / (count - 1) - 0.5 : 0;
  _bg.set(clamp(ball.p.x * 0.15, -8, 8) + spread * 18, 0, hz - side * (13 + (place % 2) * 9)); // il vise le milieu de la cage
  const far = Math.hypot(_bg.x - car.p.x, _bg.z - car.p.z);
  if (far > 7) park(car, _bg, L, b);
  // sur place : petits mouvements pour se tourner vers le ballon
  else { const to = _bt.copy(ball.p).sub(car.p).setY(0).normalize(), a = Math.atan2(-to.dot(car.x), to.dot(car.f)); car.in.thr = Math.abs(a) > 0.5 ? 0.35 : 0; car.in.sx = clamp(a * 2, -1, 1); }
  return true;
}
const close2 = (car, ball, d) => (ball.p.x - car.p.x) ** 2 + (ball.p.z - car.p.z) ** 2 < d * d;
function jumpSeq(car, b, ball, dt) {
  const i = car.in; b.seq += dt;
  i.jump = b.seq < 0.18 && ball.p.y > ball.r + 1.5;
  const d = _bt.copy(ball.p).sub(car.p), x = -d.dot(car.x), y = d.dot(car.f), m = Math.hypot(x, y) || 1;
  if (b.seq > 0.22 && b.seq < 0.8) { i.sx = x / m; i.sy = y / m; if (d.length() < ball.r + 6 || b.seq > 0.55) { i.jump = true; b.seq = 0.85; } }
  if (b.seq > 1.5) b.seq = 0;
}
function steerAir(car, dir, up) {
  const i = car.in, e = _bl.crossVectors(car.f, dir);
  if (car.f.dot(dir) < 0 && e.lengthSq() < 0.05) e.copy(car.x);
  if (up) e.addScaledVector(_bm.crossVectors(car.u, up), 0.6);
  e.multiplyScalar(4).addScaledVector(car.w, -0.75);
  i.sy = clamp(e.dot(car.x), -1, 1); i.sx = clamp(-e.dot(car.u), -1, 1); i.roll = clamp(e.dot(car.f), -1, 1);
}
function level_(car) {
  _bg.copy(car.v).setY(0); if (_bg.lengthSq() < 9) _bg.copy(car.f).setY(0);
  if (_bg.lengthSq() < 0.01) _bg.set(0, 0, 1);
  steerAir(car, _bg.normalize(), car.p.y > 10 ? _bh.set(0, 1, 0) : car.n);
}
function flyTo(car, b, ball, dt) {
  const i = car.in; b.hold += dt; b.left -= dt;
  const t = Math.max(b.left, 0.12);
  _bg.copy(b.tgt).sub(car.p).addScaledVector(car.v, -t); _bg.y += 0.5 * TUNE.g * t * t;
  _bg.multiplyScalar(2 / (t * t));
  const need = _bg.length();
  i.jump = b.hold < 0.2;
  _bg.normalize();
  // juste avant le contact, le nez se tourne vers le ballon, dans l'axe de la frappe
  if (b.left < 0.35 && car.p.distanceTo(ball.p) < ball.r + 9) { _bs.copy(ball.p).sub(car.p).normalize().add(b.aim).normalize(); _bg.lerp(_bs, 0.7).normalize(); }
  steerAir(car, _bg, null);
  i.boost = b.hold > 0.05 && need > 8 && car.f.dot(_bg) > 0.75;
  // second saut au décollage pour monter vite ; manettes au neutre à cet instant, sinon ce serait une pirouette
  if (!b.dj && b.hold >= 0.215 && b.hold < 0.3 && car.canDodge && need > 14 && car.u.y > 0.3) { i.jump = true; i.sx = i.sy = i.roll = 0; b.dj = true; }
  if (car.grounded && b.hold > 0.4) b.air = 0;
}
function nearPad(car, side, ball) {
  let best = null, bd = 100;
  for (const p of PADS) {
    if (p.t > 0 || (p.z - ball.p.z) * side < -12) continue;
    const d = Math.hypot(p.x - car.p.x, p.z - car.p.z) * (p.big ? 0.6 : 1.3);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
// une petite ou grande fleur disponible presque sur le trajet vers g
function padOnWay(car, g) {
  const dx = g.x - car.p.x, dz = g.z - car.p.z, far = Math.hypot(dx, dz) || 1; let best = null, bd = 1e9;
  for (const p of PADS) {
    if (p.t > 0) continue;
    const px = p.x - car.p.x, pz = p.z - car.p.z, d = Math.hypot(px, pz);
    if (d > far || d < 4 || d >= bd || Math.abs(px * dz - pz * dx) / far > 9 || (px * dx + pz * dz) / (d * far) < 0.9) continue;
    bd = d; best = p;
  }
  return best;
}
function go(car, g, L, b, rush) {
  const i = car.in, d = _bl.copy(g).sub(car.p);
  // depuis une cage : ressortir par l'ouverture
  if (Math.abs(car.p.z) > AR.L - 2 && Math.abs(g.z) < AR.L - 5) d.set(clamp(car.p.x, -18, 18) - car.p.x, 0, -Math.sign(car.p.z) * 30);
  // une colonne du Labo barre la route : passer à côté, du côté où l'on est déjà le plus
  if (AR.cols) for (const c of AR.cols) {
    const len2 = d.x * d.x + d.z * d.z, t = ((c.x - car.p.x) * d.x + (c.z - car.p.z) * d.z) / (len2 || 1); if (t <= 0 || t >= 1) continue;
    let px = car.p.x + d.x * t - c.x, pz = car.p.z + d.z * t - c.z, off = Math.hypot(px, pz); if (off > c.r + 4) continue;
    if (off < 0.5) { px = -d.z; pz = d.x; off = Math.sqrt(len2); }
    d.set(c.x + px / off * (c.r + 9) - car.p.x, 0, c.z + pz / off * (c.r + 9) - car.p.z); break;
  }
  if (car.n.y < 0.7) d.y = -40; // redescendre du mur
  const x = -d.dot(car.x), y = d.dot(car.f), a = Math.atan2(x, y), dist = Math.hypot(x, y), vf = car.v.dot(car.f);
  b.stall = car.v.length() < 3.5 ? (b.stall || 0) + b.step : 0;
  if (b.stall > 0.5 && car.grounded && car.n.y < 0.5) { i.jump = true; i.thr = 0; b.stall = 0; return; } // nez au sol contre une paroi (coin d'une cage) : un saut le décolle
  if (b.stall > 1) { b.rev = 0.8; b.stall = 0; } // puis il retente vers l'avant : reculer sans fin ne dégage pas toujours
  if (b.rev > 0) { b.rev -= b.step; i.thr = -1; i.sx = -Math.sign(a); return; }
  i.sx = clamp(a * 3.2, -1, 1);
  // les moins forts plafonnent leur allure
  i.thr = L.speed >= 1 || vf < CRUISE * L.speed ? 1 : 0;
  // courbure demandée par le virage : glisser si les roues n'y suffisent pas, et ne pas dépasser la vitesse qu'elle autorise
  let bend = 2 * Math.sin(Math.min(Math.abs(a), Math.PI / 2)) / Math.max(dist, 6);
  i.slide = vf > 14 && Math.abs(a) > 1 && bend > lut(TURN, vf * 32) * 32; if (i.slide) bend /= 1.6;
  const top = bend < 0.028 ? 99 : lut(BEND_SPEED, bend);
  if (vf > top + 12) i.thr = -1; else if (vf > top + 2) i.thr = 0; else if (vf > top - 6) rush = false;
  if (Math.abs(a) > 2.3 && dist < 26) { i.thr = -1; i.sx = -Math.sign(a) * 0.8; }
  i.boost = rush && Math.abs(a) < 0.22 && dist > 18 && vf < U(2200) && car.boost > 0;
  // loin, bien en face et sans nitro à dépenser : une pirouette avant relance la voiture
  if (L.skill > 0.4 && !b.crowd && car.grounded && car.n.y > 0.95 && Math.abs(a) < 0.1 && i.thr > 0 && !i.slide && vf > 28 && vf < 56 && dist > (vf + 16) * 1.35 && (!i.boost || car.boost < 20 || L.skill >= 1 && dist > 95) && Math.random() < b.step * L.skill * 2.5) b.dash = 0.001;
}
// saut bref, nouveau saut stick en avant, et on attend de se reposer sans toucher au stick (ce qui annulerait la pirouette)
function dashFlip(car, b, dt) {
  const i = car.in, t = b.dash += dt; i.thr = 1; i.sx = i.roll = 0; i.boost = i.slide = false;
  i.jump = t < 0.05 || t > 0.1 && t < 0.17; i.sy = t > 0.08 && t < 0.2 ? 1 : 0;
  if (t > 0.4 && car.grounded || t > 2.2) b.dash = 0;
}

// ---------- aiguillon et essai : porter au but, escorter le porteur, ou le lui arracher ----------
function stingDrive(car, cars, ball, L, b) {
  const c = cars[MX.carrier]; if (!c) return false;
  const side = Math.sign(homeZ(car)); // +1 ou -1 : le côté de ma cage
  const gw = AR.GW || AR.W * 0.6; // à l'essai, tout le mur du fond compte
  if (c === car) {
    if (AR.zone) return essaiRun(car, cars, ball, L, b, side);
    go(car, _bg.set(clamp(car.p.x * 0.35, -gw * 0.5, gw * 0.5), 0, -side * (AR.L + 6)), L, b, true);
    // la cage à portée et dans l'axe : on lance ; plutôt que de le voir s'échapper, on le lance aussi
    const dz = -side * AR.L - car.p.z, t = dz / (car.f.z || 1e-3);
    if (car.f.z * -side > 0.8 && Math.abs(dz) < 24 + 24 * L.plan && Math.abs(car.p.x + car.f.x * t) < AR.GW * 0.85 && Math.random() < 0.08 + L.plan * 0.3) b.shoot = true;
    if (MX.carry < 0.7 && car.f.z * -side > 0.2 && L.skill > 0.3) b.shoot = true;
    return true;
  }
  if (c.team === car.team) {
    // en escorte : un peu devant, sur le côté, entre le porteur et la cage visée
    go(car, _bg.set(clamp(c.p.x + (car.p.x < c.p.x ? -16 : 16), -AR.W + 12, AR.W - 12), 0, clamp(c.p.z - side * 32, -AR.L + 15, AR.L - 15)), L, b, b.go);
    return true;
  }
  // à plusieurs, le dernier reste entre le porteur et la cage, tant que celui-ci n'est pas trop près
  const own = side * AR.L, mates = cars.filter(o => o.team === car.team && o.dead <= 0), last = mates.reduce((a, o) => Math.abs(own - o.p.z) < Math.abs(own - a.p.z) ? o : a, car);
  const deep = AR.zone ? AR.L - AR.zone - 10 : AR.L - 8; // à l'Essai, le dernier attend devant son en-but, pas dedans
  if (mates.length > 1 && last === car && L.plan && Math.abs(own - c.p.z) > (AR.zone ? 95 : 60)) { go(car, _bg.set(clamp(c.p.x * (AR.zone ? 0.8 : 0.4), -gw, gw), 0, clamp(lerp(c.p.z, own, 0.65), -deep, deep)), L, b, false); if (car.p.distanceTo(_bg) < 14) car.in.thr = 0; return true; }
  // dépassé : lui courir après ne sert à rien, on revient se placer entre lui et la cage
  if (L.plan && Math.abs(own - car.p.z) > Math.abs(own - c.p.z) + 8 && car.p.distanceTo(c.p) > 16) { go(car, _bg.set(clamp(c.p.x * (AR.zone ? 0.8 : 0.5), -gw, gw), 0, lerp(c.p.z, own, 0.6)), L, b, true); return true; }
  // viser là où il sera : le premier instant où, à pleine allure, on peut l'y rejoindre (les moins forts anticipent moins)
  const dx = c.p.x - car.p.x, dz = c.p.z - car.p.z, A = c.v.x * c.v.x + c.v.z * c.v.z - 66 * 66, B2 = dx * c.v.x + dz * c.v.z;
  const t = Math.min(1.6, A < -1 ? (-B2 - Math.sqrt(B2 * B2 - A * (dx * dx + dz * dz))) / A : 1.6) * (0.4 + 0.6 * L.plan);
  go(car, _bg.set(clamp(c.p.x + c.v.x * t, -AR.W + 6, AR.W - 6), 0, clamp(c.p.z + c.v.z * t, -AR.L + 4, AR.L - 4)), L, b, true);
  // à portée et bien en face : une pirouette avant allonge le bras pour le plaquer
  const reach = Math.hypot(_bg.x - car.p.x, _bg.z - car.p.z);
  if (L.skill > 0.3 && car.grounded && car.n.y > 0.95 && reach > 5 && reach < 17 && car.v.dot(car.f) > 24 && _bt.set(_bg.x - car.p.x, 0, _bg.z - car.p.z).normalize().dot(car.f) > 0.95) b.dash = 1e-3;
  return true;
}

// porteur à l'essai : filer vers l'en-but, contourner l'adversaire qui barre la route, passer au loin quand on va être pris
function essaiRun(car, cars, ball, L, b, side) {
  const goal = -side * (AR.L - AR.zone * 0.4); let near = null, nd = 1e9;
  for (const o of cars) { if (o.team === car.team || o.dead > 0) continue; const ahead = (o.p.z - car.p.z) * -side, d = o.p.distanceTo(car.p); if (ahead > -4 && d < nd) { nd = d; near = o; } }
  let x = car.p.x * 0.9;
  if (near && nd < 34 && L.plan) x = near.p.x > car.p.x ? near.p.x - 24 : near.p.x + 24;
  go(car, _bg.set(clamp(x, -AR.W + 14, AR.W - 14), 0, goal), L, b, true);
  const left = (goal - car.p.z) * -side; // distance qui reste jusqu'à l'en-but
  if (car.f.z * -side > 0.6 && left > 6 && left < 62 && (near && nd < 18 && L.skill > 0.3 || MX.carry < 0.8) && Math.random() < 0.3) b.shoot = true;
  return true;
}

// ---------- éjection : rester sur la plateforme d'abord, pousser ensuite ----------
// temps (s) avant de rouler dans un trou en virant vers le cap `yaw` à la vitesse v ; 9 si la route tient
function holeAhead(car, from, yaw, v) {
  let x = car.p.x, z = car.p.z, h = from; const rate = v * lut(TURN, v * 32) * 32;
  for (let n = 1; n <= 12; n++) {
    h += clamp(wrap(yaw - h), -rate * 0.1, rate * 0.1); x += Math.sin(h) * v * 0.1; z += Math.cos(h) * v * 0.1;
    const i = PLATE.at(x, z); if (i < 0 || PLATE.state[i] === 2 || PLATE.state[i] === 1 && PLATE.timer[i] < n * 0.1 + 0.1) return n * 0.1;
  }
  return 9;
}
// part du vide tout autour d'un point : 0 au milieu, 1 au bord
const edgy = p => { let n = 0; for (let k = 0; k < 8; k++) if (!PLATE.solidAt(p.x + Math.sin(k * 0.785) * 13, p.z + Math.cos(k * 0.785) * 13)) n++; return Math.min(1, n / 4); };
function ejectBot(car, cars, L, dt) {
  const i = car.in, b = car.ai || (car.ai = { wait: 0, sx: 0, thr: 1, slide: false, stall: 0, rev: 0, hop: 0 });
  i.jump = i.boost = i.slide = i.use = false; i.roll = i.sy = i.sx = 0; i.thr = 1;
  if (car.dead > 0) return;
  if (!car.grounded) return ejectRecover(car, b, L, dt);
  b.hop = 0;
  if ((b.wait -= dt) > 0) { i.sx = b.sx; i.thr = b.thr; i.slide = b.slide; return; }
  const step = b.wait = 0.03 + L.lag * 0.7;
  const v = Math.hypot(car.v.x, car.v.z), yaw = Math.atan2(car.f.x, car.f.z);
  // lancé vers le vide (un choc, un dérapage) : d'abord s'arrêter, nez contre l'élan
  if (v > 5 && [0.2, 0.45, 0.7].some((t, k) => (k === 0 || L.skill > 0.3) && !PLATE.solidAt(car.p.x + car.v.x * t, car.p.z + car.v.z * t))) {
    const along = (car.f.x * car.v.x + car.f.z * car.v.z) / v, back = wrap(Math.atan2(-car.v.x, -car.v.z) - yaw);
    b.thr = along > 0.6 ? -1 : 1; b.sx = along > 0.6 ? 0 : clamp(-back * 3, -1, 1); b.slide = false;
    if (along < 0 && Math.abs(back) < 0.6 && !(car.chg > 0) && Math.random() < L.plan) i.use = true; // la charge sert aussi à se rattraper
    i.sx = b.sx; i.thr = b.thr; return;
  }
  // le rival le plus facile à atteindre, de préférence près du vide
  let t = null, best = 1e9;
  for (const o of cars) { if (o === car || o.dead > 0 || o.p.y < -1) continue; const s = Math.hypot(o.p.x - car.p.x, o.p.z - car.p.z) - edgy(o.p) * 22 * L.plan; if (s < best) { best = s; t = o; } }
  const tx = t ? t.p.x + t.v.x * 0.35 : 0, tz = t ? t.p.z + t.v.z * 0.35 : 0;
  // trop près du bord soi-même : revenir d'abord vers le milieu
  const want = edgy(car.p) > 0.45 && L.plan ? Math.atan2(-car.p.x, -car.p.z) : Math.atan2(tx - car.p.x, tz - car.p.z);
  const speed = clamp(v, 14, 34); let head = want, safe = -1;
  for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6, Math.PI]) {
    const s = holeAhead(car, yaw, want + off, speed); if (s > safe) { safe = s; head = want + off; if (s >= 9) break; }
  }
  const turn = wrap(head - yaw);
  b.sx = clamp(-turn * 3, -1, 1);
  b.thr = safe < 0.5 && v > 9 ? -1 : safe < 9 && v > 17 || v > 32 * L.speed ? 0 : 1;
  b.slide = Math.abs(turn) > 1.7 && v > 14;
  // contre une autre voiture, immobile : reculer un instant
  b.stall = v < 3 ? b.stall + step : 0; if (b.stall > 0.6) { b.rev = 0.6; b.stall = 0; }
  if (b.rev > 0) { b.rev -= step; b.thr = -1; b.sx = -b.sx; }
  // un petit trou avec du solide derrière : sauter par-dessus
  if (safe < 0.4 && v > 18 && !PLATE.solidAt(car.p.x + car.f.x * 7, car.p.z + car.f.z * 7) && PLATE.solidAt(car.p.x + car.f.x * v * 0.75, car.p.z + car.f.z * v * 0.75) && Math.random() < L.jump) i.jump = true;
  // charger : un rival droit devant, et de quoi s'arrêter après
  if (t && !(car.chg > 0)) {
    const d = Math.hypot(t.p.x - car.p.x, t.p.z - car.p.z), a = Math.abs(wrap(Math.atan2(t.p.x - car.p.x, t.p.z - car.p.z) - yaw));
    if (d > 3 && d < 17 && a < 0.35 && holeAhead(car, yaw, yaw, v + CHARGE_KICK) > 0.9 && Math.random() < 0.12 + L.plan * 0.6) i.use = true;
  }
  i.sx = b.sx; i.thr = b.thr; i.slide = b.slide;
}
// en l'air : si le plateau est dessous, se remettre à plat ; sinon viser l'alvéole la plus proche, saut et nitro
function ejectRecover(car, b, L, dt) {
  const i = car.in;
  if (car.p.y > -0.5 && PLATE.solidAt(car.p.x + car.v.x * 0.35, car.p.z + car.v.z * 0.35)) return level_(car);
  if (L.jump < 0.1) return; // les bots faciles ne savent pas revenir
  let best = -1, bd = 1e9;
  for (let k = 0; k < PLATE.n; k++) {
    if (PLATE.state[k] > 1) continue;
    const e = PLATE.list[k], d = (e.x - car.p.x - car.v.x * 0.4) ** 2 + (e.z - car.p.z - car.v.z * 0.4) ** 2 + PLATE.state[k] * 400;
    if (d < bd) { bd = d; best = k; }
  }
  if (best < 0) return;
  const e = PLATE.list[best], to = _bh.set(e.x - car.p.x, Math.max(3, 6 - car.p.y), e.z - car.p.z).normalize();
  steerAir(car, to, null);
  i.boost = car.boost > 0 && car.f.dot(to) > 0.6;
  b.hop += dt;
  if (car.canDodge && car.v.y < -3 && b.hop > 0.08 + L.lag) { i.sx = i.sy = i.roll = 0; i.jump = true; }
}
