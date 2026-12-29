'use strict';
// Caméra, réglée comme celle du genre.
//  - caméra ballon : dans l'axe voiture → ballon ; pour un ballon haut elle descend sous la voiture et regarde en l'air ;
//  - caméra voiture : au sol elle suit le nez et bascule avec les parois ; en l'air elle suit la trajectoire, jamais les tonneaux ni les flips ;
//  - la voiture reste toujours au-dessus de la jauge de boost.

const UP = new V3(0, 1, 0), INTRO = 3.5; // durée de la présentation d'avant-match, pendant le survol du stade
// cap et inclinaison sont tenus à part : le cap (`flat`) reste dans le plan de la « verticale » de la caméra (`up`)
const CAM = { up: new V3(0, 1, 0), flat: new V3(0, 0, 1), pitch: 0, mix: 1, lug: 0, swing: { x: 0, y: 0 } };
const look = new V3(), cp = new V3(), cf = new V3(), cbf = new V3(), cdir = new V3();
const setFov = f => { if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); } };

// décompose une direction : écrit son cap dans `out` (ou garde `keep` si elle est presque verticale) et renvoie [inclinaison, part horizontale]
function headOf(d, up, keep, out) {
  const v = d.dot(up); out.copy(d).addScaledVector(up, -v); const h = out.length();
  if (h > 0.02) out.divideScalar(h); else out.copy(keep);
  return [Math.atan2(v, h), h / (Math.hypot(h, v) || 1)];
}
const goalAim = new V3();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); // toujours par le plus court
// angle signé de a vers b autour de up
const turnTo = (a, b, up) => Math.atan2(_g.crossVectors(a, b).dot(up), a.dot(b));

// direction voulue : on fond la caméra voiture dans la caméra ballon selon CAM.mix
function chase(dt, c, focus) {
  const bc = (AR.pit || SET.ballcam) && !!focus, snap = camSnap, P = c.mesh.position; // la voiture telle qu'on la voit
  CAM.mix = snap ? +bc : clamp(CAM.mix + (bc ? 1 : -1) * dt * 3.5 * SET.trans, 0, 1);

  // verticale : la normale de la paroi en caméra voiture, sinon la verticale du stade
  const upT = !bc && c.grounded && c.n.y < 0.9 ? c.n : UP;
  _h.copy(CAM.up); if (snap) CAM.up.copy(upT); else CAM.up.lerp(upT, 1 - Math.exp(-7 * dt)).normalize();
  CAM.flat.applyQuaternion(_q.setFromUnitVectors(_h, CAM.up)); CAM.flat.addScaledVector(CAM.up, -CAM.flat.dot(CAM.up)).normalize();
  const up = CAM.up;

  // caméra voiture : le nez au sol, la trajectoire en l'air
  if (c.grounded) cdir.set(0, 0, 1).applyQuaternion(c.mesh.quaternion); // l'avant tel qu'on le voit
  else {
    const hs = Math.hypot(c.v.x, c.v.z), tilt = clamp(Math.atan2(c.v.y, Math.max(hs, 22)), -0.65, 0.9);
    if (hs > 6) cdir.set(c.v.x / hs, 0, c.v.z / hs); else { cdir.copy(CAM.flat); cdir.y = 0; cdir.normalize(); }
    cdir.multiplyScalar(Math.cos(tilt)).addScaledVector(UP, Math.sin(tilt));
  }
  let [pitch] = headOf(cdir, up, CAM.flat, cf); pitch = clamp(pitch, -0.7, 0.95);
  let yaw = turnTo(CAM.flat, cf, up), near = 1, rise = 0;

  // caméra ballon
  if (CAM.mix > 0 && focus) {
    cdir.copy(focus).sub(P); const n = cdir.length(); if (n < 6) cdir.addScaledVector(look.copy(CAM.flat), 6 - n);
    const [bp, h] = headOf(cdir, up, CAM.flat, cbf), m = smooth(0, 1, CAM.mix), by = turnTo(CAM.flat, cbf, up);
    yaw = wrap(yaw + wrap(by - yaw) * m); pitch = lerp(pitch, clamp(bp, -1.1, 1.3), m); near = lerp(1, h, m); rise = clamp((bp - 0.5) / 0.6, 0, 1) * m;
  }

  // on rejoint la direction voulue : presque sans retard en caméra ballon, plus souplement en l'air en caméra voiture
  const rate = lerp(c.grounded ? 12 : 5, 18, CAM.mix), k = snap ? 1 : 1 - Math.exp(-rate * dt);
  // le cap tourne à 7 rad/s au plus, et doucement quand le ballon est à la verticale ; la caméra, au bout de son bras, suit sans jamais traverser la voiture
  const most = snap ? 9 : (near < 0.45 ? 1.2 + 14 * near * near : 7) * dt, tip = snap ? 9 : 5 * dt;
  CAM.flat.applyAxisAngle(up, clamp(yaw * k, -most, most)); CAM.pitch += clamp((pitch - CAM.pitch) * k, -tip, tip);
  return rise;
}

function camera(dt) {
  if (G.viewing) return viewCamera(dt);
  // match regardé : les caméras du revoir, sauf pendant la présentation et le ralenti
  if (G.watch && (G.phase === 'play' || G.phase === 'goal' || G.phase === 'count' && !(G.intro > 0))) {
    if (cam.view?.enabled) cam.clearViewOffset();
    if (AR.pit && VIEW.cam === 'voiture' && G.cars[VIEW.who]?.dead > 0) watchWho();
    return viewCamera(dt);
  }
  const tall = cam.aspect < 1;
  cam.up.set(0, 1, 0);
  if (G.phase === 'menu' || G.phase === 'end') {
    const s = camSnap ? 1 : 1 - Math.exp(-7 * dt), w = $('view').clientWidth, h = $('view').clientHeight; OFF.x += (OFF.tx - OFF.x) * s; OFF.y += (OFF.ty - OFF.y) * s;
    if (HERO.idle > 0) HERO.idle -= dt; else if (!calm) HERO.yaw += dt * 0.09;
    const end = G.phase === 'end', a = end ? Math.sin(clockT * 0.3) * 0.2 : HERO.yaw, n = end ? G.win.length : 1, fov = tall ? 46 : 36;
    // podium : on recule juste assez pour que les voitures tiennent dans la place laissée libre par le panneau
    const room = 2 * Math.tan(fov * Math.PI / 360) * Math.max(120, w + 2 * OFF.tx), R = n > 1 ? clamp((n > 2 ? 9.4 : 7.4) * h / room, 11.5, 30) : tall ? 14.5 : end ? clamp(5.6 * h / room, 10.8, 18) : 10.8, y = n > 1 ? R * 0.17 : 2.3;
    cam.position.set(Math.sin(a) * R, y, Math.cos(a) * R); cam.lookAt(0, end ? 1.2 : 0.95, 0); cam.setViewOffset(w, h, OFF.x, OFF.y, w, h); setFov(fov); camSnap = false; return;
  }
  if (cam.view?.enabled) cam.clearViewOffset();
  if (G.phase === 'replay') {
    const b = ballM.position, s = G.rside, m = G.scorer?.mesh; setFov(tall ? 70 : 52);
    if (G.rcam === 1 && m) { const d = _a.copy(b).sub(m.position).setY(0).normalize(); cp.copy(m.position).addScaledVector(d, -10); cp.y += 3.4; if (camSnap) cam.position.copy(cp); else cam.position.lerp(cp, 1 - Math.exp(-6 * dt)); }
    else if (G.rcam === 2) { if (AR.hoop) cam.position.set(Math.sign(G.rx) * 34, 27, s * (AR.L - 56)); else cam.position.set(Math.sign(G.rx) * 11, 13, s * (AR.L + 21)); } else cam.position.set(G.rx, 17, s * (AR.L - 75)).lerp(b, 0.22);
    look.lerp(b, camSnap ? 1 : 1 - Math.exp(-8 * dt)); cam.lookAt(look); shake(dt); camSnap = false; return;
  }

  // éjection : la « caméra ballon » vise le rival le plus proche, et l'on suit un autre joueur après sa chute
  // aiguillon : porteur, on regarde la cage à atteindre plutôt que le ballon posé sur soi
  const c = watched(), P = c.mesh.position, lug = AR.mode === 'aiguillon' && G.cars[MX.carrier] === c, aim = lug ? goalAim.set(0, 8, c.team ? -AR.L : AR.L) : ballM.position;
  CAM.lug = camSnap ? +lug : CAM.lug + (lug - CAM.lug) * (1 - Math.exp(-4 * dt)); // le ballon sur le toit : la caméra prend de la hauteur pour voir par-dessus
  const focus = AR.pit ? G.rivalCam ? rivalPos(c) : null : ballM.visible ? aim : G.drill === 'voltige' ? gates[G.n]?.position : null;
  const rise = chase(dt, c, focus), up = CAM.up;

  // stick droit : tourne autour de la voiture ; R3 : regarde derrière
  const swing = CAM.swing, sw = 1 - Math.exp(-2.8 * SET.swivel * dt), inv = SET.invSwivel ? -1 : 1;
  swing.x += ((PAD.r3 > 0.5 ? 1 : PAD.lx) - swing.x) * sw; swing.y += (PAD.ly * inv - swing.y) * sw;
  const turned = Math.abs(swing.x) + Math.abs(swing.y) > 0.02, pitch = clamp(CAM.pitch + swing.y * 0.7, -1.3, 1.35);
  cf.copy(CAM.flat); if (turned) cf.applyAxisAngle(up, -swing.x * Math.PI);
  const dir = cdir.copy(cf).multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));

  // place voulue : derrière un pivot au-dessus de la voiture ; la vitesse l'éloigne un peu (selon la raideur), un ballon haut aussi
  const H = SET.height / 32 * (tall ? 1.15 : 1) + 5 * CAM.lug, D = SET.dist / 32 * (tall ? 1.15 : 1) * (1 + (1 - SET.stiff) * 0.22 * clamp(c.v.length() / 72, 0, 1) + 0.3 * rise + 0.6 * CAM.lug);
  const want = cp.copy(P).addScaledVector(up, H).addScaledVector(dir, -D);
  if (up.y > 0.99 && want.y < 0.55) { // le sol arrête la plongée : on garde le recul à l'horizontale
    const drop = P.y + H - 0.55, flat = Math.sqrt(Math.max(D * D - drop * drop, D * D * 0.45)); want.set(P.x - cf.x * flat, 0.55, P.z - cf.z * flat);
  }
  // les parois vitrées se laissent traverser, comme dans le genre ; seuls le sol et le toit arrêtent la caméra
  const edge = Math.min(AR.W - Math.abs(want.x), AR.L - Math.abs(want.z), (AR.K - Math.abs(want.x) - Math.abs(want.z)) * Math.SQRT1_2);
  want.y = clamp(want.y, AR.pit ? P.y < -0.5 ? 6 : 0.55 : edge < AR.R + 0.5 ? 1.1 : 0.55, AR.H - 0.6); // voiture qui tombe : on la regarde d'en haut
  cam.position.copy(want);

  // champ vertical : celui du réglage, exprimé comme dans le genre (horizontal sur un écran 16:9), un peu resserré sur un téléphone très large
  const fv = 2 * Math.atan(Math.tan(SET.fov * Math.PI / 360) / Math.max(16 / 9, cam.aspect * 0.9)) * 180 / Math.PI, base = tall ? Math.min(92, fv * 1.12) : fv;
  const bc = (AR.pit || SET.ballcam) && !!focus, A = SET.angle * Math.PI / 180, th = f => Math.tan(f * Math.PI / 360);
  // cadrage : hauteurs de la voiture et du ballon vues depuis la caméra, puis inclinaison du regard
  const elev = P => { const v = _a.copy(P).sub(cam.position), y = v.dot(up), x = v.dot(cf); return Math.atan2(y, Math.max(x, 0.35 * Math.sqrt(Math.max(0, v.lengthSq() - y * y)) + 0.1)); };
  const car = elev(_b.copy(P).addScaledVector(up, 0.25)), ballE = focus ? elev(focus) : 0;
  const LOW = 0.36, FLOOR = 0.58, TOP = 0.62; // parts de la demi-hauteur d'écran : la voiture sous le centre, le ballon au-dessus
  let want2 = (bc && !turned ? lerp(pitch, ballE, CAM.mix) : pitch) + A, f = base;
  if (bc && !turned) { while (f < base + 12 && Math.atan(FLOOR * th(f)) + Math.atan(TOP * th(f)) < ballE - car) f += 1; }
  const t = th(f);
  if (!turned) {
    want2 = Math.min(want2, car + Math.atan(LOW * t));                 // voiture au-dessus de la jauge
    want2 = Math.max(want2, car - Math.atan(0.5 * t));                 // et jamais collée en haut
    if (bc) {
      if (want2 < ballE - Math.atan(TOP * t)) want2 = Math.min(ballE - Math.atan(TOP * t), car + Math.atan(FLOOR * t)); // ballon haut : on lève les yeux
      else if (want2 > ballE + Math.atan(TOP * t)) want2 = Math.max(ballE + Math.atan(TOP * t), car - Math.atan(0.5 * t)); // ballon sous la voiture
    }
  }
  want2 = clamp(want2, -1.45, 1.45);
  look.copy(cf).multiplyScalar(Math.cos(want2)).addScaledVector(up, Math.sin(want2)).multiplyScalar(10).add(cam.position);
  // survol d'ouverture, depuis le côté de ton équipe
  if (G.phase === 'count' && G.intro > 0 && !calm) { const s = 1 - G.intro / INTRO, e = s * s * (3 - 2 * s), m = c.team ? -1 : 1; cp.copy(cam.position); cam.position.lerpVectors(_a.set(AR.W * 0.82 * m, 46, 34 * m), cp, e); look.lerp(AR.pit ? _a.set(0, 0, 0) : _a.set(-20 * m, 10, -95 * m), 1 - Math.min(1, e * 1.25)); }
  cam.up.copy(up); cam.lookAt(look);
  const v = clamp((c.v.length() - 45) / 25, 0, 1); setFov(lerp(cam.fov, f + (calm ? 0 : v * 2 + (c.boosting ? 2 : 0)), camSnap ? 1 : 1 - Math.exp(-6 * dt))); shake(dt); camSnap = false;
}
function shake(dt) { if (!calm && SET.shake && G.shake > 0.01) { cam.position.x += rnd(G.shake * 0.4); cam.position.y += rnd(G.shake * 0.4); } G.shake *= Math.exp(-6 * dt); }
