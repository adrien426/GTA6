// fusion/drive.js — conduite réaliste : moteur (courbe de couple), boîte automatique, aérodynamique,
// pneus (courbe à pic puis glisse), freins, motos (inclinaison réelle, wheelie, chute, éjection),
// dégâts « soft-body » (froissage selon l'énergie, roues faussées, phares et vitres cassés),
// traces de pneus et fumée. Remplace xl.prototype.step du kit ; ?drive=off pour revenir à l'ancien.
(() => {
  'use strict';
  const QS = new URLSearchParams(location.search);
  if (QS.get('drive') === 'off') return;

  const RHO = 1.225, G = 9.81, ETA = 0.86;
  // Fiches réalistes (masse avec conducteur, puissance kW, couple Nm, régimes, vitesse max km/h,
  // rapports, transmission, appui aéro, suspension). La vitesse max sort de l'équilibre
  // puissance / traînée : on calcule le SCx pour qu'elle tombe juste.
  const R = {
    kia:      { kg: 1080, kw: 62,  nm: 122, idle: 850, peak: 6000, red: 6500,  top: 170, gears: [3.55, 1.95, 1.30, 1.00, 0.80], drive: 'fwd', shift: .32, cl: .08, sag: .11, damp: .4, mu: 0.95, wd: 0.38, esc: 1 },
    nsx:      { kg: 1800, kw: 427, nm: 646, idle: 900, peak: 7500, red: 7600,  top: 307, gears: [3.84, 2.53, 1.83, 1.43, 1.17, .98, .84, .72, .60], drive: 'awd', shift: .08, cl: .5, sag: .065, damp: .52, roll: .52, mu: 1.15, wd: 0.58, esc: 1 },
    h2r:      { kg: 300,  kw: 240, nm: 165, idle: 1300, peak: 14000, red: 14500, top: 400, gears: [3.19, 2.53, 2.05, 1.73, 1.52, 1.36], drive: 'rwd', shift: .05, cl: 0, sag: .07, damp: .5, wheelie: .95, lean: 1.0, mu: 1.2, esc: 1 },
    ferrari:  { kg: 1600, kw: 530, nm: 770, idle: 1000, peak: 8000, red: 8100,  top: 340, gears: [3.08, 2.19, 1.63, 1.29, 1.03, .84, .63], drive: 'rwd', shift: .07, cl: .6, sag: .06, damp: .55, roll: .52, mu: 1.2, wd: 0.59, esc: 1 },
    concept:  { kg: 1600, kw: 600, nm: 800, idle: 1000, peak: 8000, red: 8500,  top: 350, gears: [3.2, 2.2, 1.65, 1.3, 1.05, .86, .7], drive: 'awd', shift: .06, cl: .65, sag: .06, damp: .55, roll: .52, mu: 1.2, wd: 0.58, esc: 1 },
    bicycle:  { kg: 95,   kw: .5,  nm: 70,  idle: 40, peak: 95, red: 120,      top: 43,  gears: [2.6, 2.0, 1.6, 1.3, 1.05, .88], drive: 'rwd', shift: .15, cl: 0, sag: .05, damp: .45, human: 1, wheelie: .7, lean: .8, mu: 1.0, esc: 1 },
    wolverine:{ kg: 9200, kw: 300, nm: 1650, idle: 650, peak: 2200, red: 2500, top: 100, gears: [6.0, 3.6, 2.2, 1.45, 1.0], drive: 'awd', shift: .45, cl: 0, sag: .13, damp: .45, roll: .62, mu: 0.85, wd: 0.5, esc: 1 },
    bmx:      { kg: 80,   kw: .42, nm: 60,  idle: 40, peak: 90, red: 115,      top: 35,  gears: [1.0], drive: 'rwd', shift: .1, cl: 0, sag: .05, damp: .45, human: 1, wheelie: .6, lean: .8, mu: 0.95, esc: 1 },
    scooter:  { kg: 95,   kw: .5,  nm: 18,  idle: 0, peak: 700, red: 900,      top: 30,  gears: [1.0], drive: 'rwd', shift: .05, cl: 0, sag: .04, damp: .45, electric: 1, limit: 30, lean: .45, mu: 0.9, esc: 1 },
    volvo:    { kg: 1980, kw: 235, nm: 400, idle: 750, peak: 5700, red: 6200,  top: 240, gears: [5.25, 3.03, 1.95, 1.46, 1.22, 1.0, .81, .67], drive: 'awd', shift: .2, cl: .1, sag: .1, damp: .45, mu: 1.0, wd: 0.42, esc: 1 },
    taxi:     { kg: 1850, kw: 167, nm: 373, idle: 650, peak: 4750, red: 5200,  top: 190, gears: [2.84, 1.55, 1.0, .70], drive: 'rwd', shift: .35, cl: .05, sag: .12, damp: .36, roll: .55, mu: 0.95, wd: 0.45, esc: 1 },
    police:   { kg: 1880, kw: 186, nm: 400, idle: 650, peak: 4750, red: 5300,  top: 215, gears: [2.84, 1.55, 1.0, .70], drive: 'rwd', shift: .3, cl: .08, sag: .1, damp: .42, mu: 1.0, wd: 0.46, esc: 1 },
    oldcar:   { kg: 1580, kw: 110, nm: 260, idle: 700, peak: 5000, red: 5600,  top: 185, gears: [3.6, 2.1, 1.4, 1.0, .82], drive: 'rwd', shift: .35, cl: .05, sag: .12, damp: .36, roll: .55, mu: 0.92, wd: 0.47 },
    hatch:    { kg: 1330, kw: 110, nm: 250, idle: 800, peak: 6000, red: 6500,  top: 216, gears: [3.77, 2.09, 1.32, .98, .77, .64], drive: 'fwd', shift: .25, cl: .1, sag: .1, damp: .45, mu: 0.97, wd: 0.38, esc: 1 },
    classic:  { kg: 1560, kw: 120, nm: 290, idle: 700, peak: 4800, red: 5400,  top: 190, gears: [2.78, 1.93, 1.36, 1.0], drive: 'rwd', shift: .4, cl: 0, sag: .13, damp: .34, roll: .55, mu: 0.9, wd: 0.47 },
    muscle:   { kg: 1800, kw: 362, nm: 644, idle: 700, peak: 6100, red: 6400,  top: 280, gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, .84, .67], drive: 'rwd', shift: .18, cl: .2, sag: .09, damp: .45, mu: 1.05, wd: 0.47, esc: 1 },
    sport:    { kg: 1600, kw: 470, nm: 600, idle: 1000, peak: 8000, red: 8500, top: 325, gears: [3.1, 2.2, 1.65, 1.3, 1.05, .86, .7], drive: 'awd', shift: .07, cl: .6, sag: .06, damp: .55, roll: .52, mu: 1.2, wd: 0.58, esc: 1 },
    van:      { kg: 2150, kw: 96,  nm: 385, idle: 750, peak: 3500, red: 4500,  top: 160, gears: [5.44, 2.84, 1.72, 1.22, 1.0, .82], drive: 'rwd', shift: .35, cl: 0, sag: .13, damp: .38, roll: .62, mu: 0.9, wd: 0.5, esc: 1 },
    pickup:   { kg: 2350, kw: 298, nm: 555, idle: 650, peak: 6000, red: 6300,  top: 180, gears: [4.7, 2.99, 2.15, 1.77, 1.52, 1.28, 1.0, .85, .69, .64], drive: 'awd', shift: .25, cl: 0, sag: .13, damp: .4, roll: .62, limit: 180, mu: 0.9, wd: 0.43, esc: 1 },
    military: { kg: 5200, kw: 140, nm: 520, idle: 650, peak: 3400, red: 3600,  top: 113, gears: [2.48, 1.48, 1.0, .75], drive: 'awd', shift: .45, cl: 0, sag: .14, damp: .45, roll: .65, mu: 0.85, wd: 0.5, esc: 1 },
    monster:  { kg: 4500, kw: 1100, nm: 2200, idle: 900, peak: 6500, red: 7000, top: 110, gears: [2.5, 1.5, 1.0], drive: 'awd', shift: .3, cl: 0, sag: .22, damp: .35, roll: .68, mu: 0.9, wd: 0.5 },
    sonic:    { kg: 190,  kw: 11.8, nm: 13.5, idle: 1400, peak: 9000, red: 10500, top: 140, gears: [2.83, 1.88, 1.42, 1.13, .96, .84], drive: 'rwd', shift: .08, cl: 0, sag: .08, damp: .45, lean: .8, mu: 1.05, esc: 1 },
    jawa:     { kg: 255,  kw: 20,  nm: 28,  idle: 1100, peak: 6800, red: 7200, top: 130, gears: [2.53, 1.71, 1.3, 1.08, .95, .87], drive: 'rwd', shift: .1, cl: 0, sag: .09, damp: .42, lean: .72, mu: 1.0, esc: 1 },
    vespa:    { kg: 235,  kw: 17.5, nm: 26, idle: 1500, peak: 7750, red: 8500, top: 125, gears: [1.0], drive: 'rwd', shift: .05, cl: 0, sag: .08, damp: .42, cvt: 1, lean: .68, mu: 1.0, esc: 1 },
    spy:      { kg: 280,  kw: 152, nm: 113, idle: 1200, peak: 13500, red: 14600, top: 299, gears: [2.65, 2.09, 1.79, 1.58, 1.43, 1.32], drive: 'rwd', shift: .05, cl: 0, sag: .07, damp: .5, limit: 299, wheelie: .95, lean: 1.0, mu: 1.2, esc: 1 },
  };
  const KEYS = Object.keys(R);

  let K = null;                    // internes du kit (via __kitV / __kitB)
  const all = new Set();           // véhicules vus
  const stats = { patched: false, vehicles: 0, ejections: 0, skids: 0, maxKmh: 0, err: null };
  const tmp = {};

  // ---------- préparation d'un véhicule ----------
  function keyOf(car) {
    if (car._fwKey !== undefined) return car._fwKey;
    let key = null;
    for (const k of KEYS) if (K.specs[k] === car.def) { key = k; break; }
    if (!key) { const n = (car.chassis && car.chassis.name || '').replace(/^car-/, ''); if (R[n]) key = n; }
    return (car._fwKey = key);
  }
  function setup(car) {
    const key = keyOf(car), d = car.def, spec = R[key];
    const S = K.S;
    const s = { key, spec };
    car._fw = s;
    if (!spec) return s;
    const kg = spec.kg, top = spec.top / 3.6;
    const crr = spec.human ? .005 : spec.electric ? .008 : d.bike ? .011 : key === 'monster' || key === 'military' || key === 'wolverine' ? .022 : .012;
    const P = spec.kw * 1000 * ETA;
    let cda = (P - crr * kg * G * top) / (.5 * RHO * top * top * top);
    cda = Math.max(spec.human ? .3 : d.bike ? .25 : .45, Math.min(d.bike ? .9 : 3.5, cda));
    s.cda = cda; s.crr = crr; s.kg = kg; s.cl = spec.cl;
    // démultiplication finale : la vitesse max tombe vers le régime de puissance max sur le dernier rapport
    const rw = d.wheelRadius, lastG = spec.gears[spec.gears.length - 1];
    const rpmTop = spec.peak * (spec.limit ? 1.02 : 1.06);
    s.final = (rpmTop * Math.PI / 30) * rw / (top * lastG);
    s.revRatio = spec.gears[0] * 1.05;               // marche arrière
    s.gear = 1; s.rpm = spec.idle; s.shiftT = 0; s.clutch = 1;
    s.sag = spec.sag; s.rest = K.HS.rest - K.HS.sag + spec.sag; s.damp = spec.damp;
    s.roll = spec.roll || (d.bike ? .6 : .5);
    s.wheelieA = (spec.wheelie || .85) * G;           // accélération max avant que l'avant ne se lève
    s.pitch = 0; s.pitchV = 0; s.leanR = 0; s.lastV = 0; s.acc = 0;
    s.engine = 1; s.misfire = 0; s.headBroken = false; s.tailBroken = false;
    s.tq = spec.nm; s.pw = spec.kw * 1000;
    applyTune(car, s);
    s.skidLast = [null, null, null, null]; s.smokeT = [0, 0, 0, 0];
    // masse réelle (chaque corps physique a été créé avec l'ancienne) ; inertie « par unité de masse » comme le kit
    d.mass = kg;
    try {
      const [E, I, y] = d.size, B = I * .7;
      s.com = new S(0, .42, -((spec.wd || .5) - .5) * 2 * d.wheelZ);
      car.body.setMassProperties({ mass: kg, centerOfMass: s.com, inertia: new S((B * B + y * y) / 12, (E * E + y * y) / 12, (E * E + B * B) / 12), inertiaOrientation: K.Ce.Identity() });
    } catch (e) { stats.err = 'mass ' + e; }
    // la vitesse max affichée / utilisée par le son et l'IA suit la fiche réelle
    d.topSpeedKmh = spec.limit || spec.top;
    if (spec.limit) s.limit = spec.limit / 3.6;
    for (const w of car.wheels) { if (w.toe === undefined) w.toe = 0; }
    stats.vehicles++;
    return s;
  }

  // la préparation de l'atelier (fusion/eco.js) : car._fwTune = { e: moteur 0-3, b: freins 0-2, t: pneus 0-2, g: boîte rapide 0-1 }
  // moteur +10 % de puissance et de couple par niveau, freins +15 %, pneus +5 % d'adhérence, boîte : passages 40 % plus courts
  function applyTune(car, s) {
    s = s || car._fw; if (!s || !s.spec) return;
    const t = car._fwTune || {}, sp = s.spec;
    s.tk = 1 + .1 * (t.e || 0);
    s.pw = sp.kw * 1000 * s.tk; s.tq = sp.nm * s.tk;
    s.bk = 1 + .15 * (t.b || 0);
    s.gk = 1 + .05 * (t.t || 0);
    s.sk = t.g ? .6 : 1;
  }

  // couple moteur (Nm) au régime donné : limité par le couple max en bas, par la puissance en haut
  function torqueAt(s, rpm) {
    const sp = s.spec;
    if (sp.electric) return sp.nm * Math.min(1, (sp.peak * 1.2) / Math.max(1, rpm));
    const r = Math.max(sp.idle * .8, rpm);
    const low = sp.nm * (s.tk || 1) * (.55 + .45 * Math.min(1, r / (sp.peak * .65)));
    const pow = s.pw / (r * Math.PI / 30);
    let t = Math.min(low, pow);
    if (rpm > sp.red) t *= Math.max(0, 1 - (rpm - sp.red) / 250);   // rupteur
    return t;
  }
  const pacejka = x => { const ax = Math.abs(x); return Math.sign(x) * Math.sin(1.4 * Math.atan(2.077 * ax)); };

  // ---------- traces de pneus ----------
  const SK = { mesh: null, n: 1600, i: 0, pos: null, dirty: false, smoke: null, queue: [] };
  function skidInit(scene) {
    if (SK.mesh || !K.B.Re) return;
    const Mesh = K.B.Re, n = SK.n;
    const m = new Mesh('fwSkid', scene);
    SK.pos = new Float32Array(n * 12).fill(0);
    for (let i = 1; i < n * 12; i += 3) SK.pos[i] = -1000;
    const nor = new Float32Array(n * 12); for (let i = 1; i < n * 12; i += 3) nor[i] = 1;
    const idx = new Uint32Array(n * 6);
    for (let q = 0; q < n; q++) { const v = q * 4, o = q * 6; idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2; idx[o + 3] = v; idx[o + 4] = v + 2; idx[o + 5] = v + 3; }
    m.setVerticesData('position', SK.pos, true);
    m.setVerticesData('normal', nor, false);
    m.setIndices(idx);
    const mat = new K.B.ms('fwSkidMat', scene);
    mat.diffuseColor = new K.B.Ie(.02, .02, .02); mat.specularColor = new K.B.Ie(0, 0, 0);
    mat.alpha = .62; mat.backFaceCulling = false; mat.zOffset = -3; mat.disableLighting = true; mat.emissiveColor = new K.B.Ie(.015, .015, .015);
    m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.receiveShadows = false;
    m.metadata = { fwRender: false };
    SK.mesh = m;
    // fumée de pneus : un système de particules dont chaque particule part d'un point de la file
    try {
      const dust = K.Vs.systems && K.Vs.systems.dust;
      if (dust) {
        const PS = dust.constructor, ps = new PS('fwTyreSmoke', 260, scene);
        ps.particleTexture = dust.particleTexture;
        ps.emitter = new K.S(0, -1000, 0);
        const C4 = dust.color1.constructor;
        ps.color1 = new C4(.86, .86, .86, .34); ps.color2 = new C4(.74, .74, .76, .26); ps.colorDead = new C4(.8, .8, .8, 0);
        ps.minSize = .5; ps.maxSize = 1.3; ps.minLifeTime = .9; ps.maxLifeTime = 2.1;
        ps.minEmitPower = .2; ps.maxEmitPower = .7; ps.emitRate = 0;
        ps.direction1 = new K.S(-.6, .5, -.6); ps.direction2 = new K.S(.6, 1.1, .6); ps.gravity = new K.S(0, .35, 0);
        ps.addSizeGradient && (ps.addSizeGradient(0, .5), ps.addSizeGradient(1, 2.6));
        ps.blendMode = PS.BLENDMODE_STANDARD;
        ps.startPositionFunction = (wm, pos) => { const p = SK.queue.shift(); if (p) pos.copyFromFloats(p.x, p.y, p.z); else pos.copyFromFloats(0, -1000, 0); };
        ps.start();
        SK.smoke = ps;
      }
    } catch (e) { stats.err = 'smoke ' + e; }
  }
  function skidAdd(a, b, nx, ny, nz, w) {
    // quad de a vers b, largeur w, posé sur le sol (normale n)
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
    if (L < .05) return;
    const px = -dz / L * w / 2, pz = dx / L * w / 2, o = SK.i * 12, P = SK.pos, h = .025;
    P[o] = a.x + px; P[o + 1] = a.y + h; P[o + 2] = a.z + pz;
    P[o + 3] = a.x - px; P[o + 4] = a.y + h; P[o + 5] = a.z - pz;
    P[o + 6] = b.x - px; P[o + 7] = b.y + h; P[o + 8] = b.z - pz;
    P[o + 9] = b.x + px; P[o + 10] = b.y + h; P[o + 11] = b.z + pz;
    SK.i = (SK.i + 1) % SK.n; SK.dirty = true; stats.skids++;
  }
  function skidFlush() { if (SK.dirty && SK.mesh) { SK.mesh.updateVerticesData('position', SK.pos, false, false); SK.dirty = false; } }

  // ---------- pas physique (remplace xl.prototype.step) ----------
  function makeStep(orig) {
    return function step(dt, t, phys) {
      let s = this._fw;
      if (!s) s = setup(this);
      all.add(this);
      if (!s.spec || dt <= 0) return orig.call(this, dt, t, phys);
      const S = K.S, r = this.def, H = K.HS, sp = s.spec;
      const a = this.chassis.computeWorldMatrix(true);
      const up = S.TransformNormal(UP, a).normalize(), fwd = S.TransformNormal(FWD, a).normalize(), right = S.TransformNormal(RIGHT, a).normalize();
      this.body.getLinearVelocityToRef(this.v); this.body.getAngularVelocityToRef(this.w);
      const com = S.TransformCoordinates(s.com || COM, a), vel = this.v, vF = S.Dot(vel, fwd);
      this.speed = vF;
      const kmh = Math.abs(vF) * 3.6; if (this === playerCar() && kmh > stats.maxKmh) stats.maxKmh = kmh;
      let thr = this.wrecked ? 0 : (t && t.throttle) || 0;
      // réservoir vide (fusion/eco.js) : le moteur ne tire plus, mais on freine toujours
      if (this._fwDry && !(thr < 0 && vF > .8) && !(thr > 0 && vF < -.8)) thr = 0;
      let steerT = ((t && t.steer) || 0) * H.maxSteer / (1 + Math.abs(vF) / (r.bike ? 13 : 16));
      // à haute vitesse, on ne braque pas plus que ce que les pneus peuvent tenir (sauf frein à main : dérapage voulu)
      const va = Math.abs(vF);
      if (va > 5 && !(t && t.handbrake)) {
        const lim = Math.max(.02, Math.atan(2 * r.wheelZ * (sp.mu || 1) * (s.gk || 1) * G * (r.bike ? 1.05 : 1.5) / (va * va)));
        steerT = Math.max(-lim, Math.min(lim, steerT));
      }
      this.steer += Math.sign(steerT - this.steer) * Math.min(Math.abs(steerT - this.steer), dt * H.steerSpeed);
      const kSpring = s.kg * G / 4 / s.sag, cDamp = 2 * s.damp * Math.sqrt(kSpring * s.kg / 4);
      this.boosting = !r.noNitro && !!(t && t.boost) && thr > 0 && this.nitro > .02;
      this.nitro = Math.max(0, Math.min(1, this.nitro + (this.boosting ? -.25 : K.IC.refill) * dt));
      this.detectImpact(a, up);
      const braking = (thr < 0 && vF > .8) || (thr > 0 && vF < -.8);
      this.braking = braking || !!(t && t.handbrake);

      // --- boîte de vitesses / régime ---
      const nG = sp.gears.length;
      let ratio;
      if (!t) { s.gear = 1; }
      else if (thr < 0 && vF < .8) s.gear = -1;
      else if (s.gear < 1 && (thr > 0 || vF > 1)) s.gear = 1;
      if (s.shiftT > 0) s.shiftT -= dt;
      const wheelRpm = Math.abs(vF) / r.wheelRadius * 30 / Math.PI;
      if (s.gear >= 1 && !sp.cvt && nG > 1 && s.shiftT <= 0) {
        const rpmIn = g => wheelRpm * sp.gears[g - 1] * s.final;
        const upAt = sp.red * (thr > .9 ? .97 : .55 + .4 * Math.max(0, thr));
        if (s.gear < nG && rpmIn(s.gear) > upAt) { s.gear++; s.shiftT = sp.shift * (s.sk || 1); }
        else if (s.gear > 1 && (rpmIn(s.gear) < sp.red * .38 || (thr > .9 && rpmIn(s.gear - 1) < sp.red * .78 && rpmIn(s.gear) < sp.peak * .7)) && rpmIn(s.gear - 1) < sp.red * .9) { s.gear--; s.shiftT = sp.shift * .7 * (s.sk || 1); }
      }
      if (s.gear === -1) ratio = s.revRatio * s.final;
      else if (sp.cvt) {                                   // variateur : le régime reste vers le couple max
        const target = thr > .05 ? sp.peak * (.7 + .3 * thr) : sp.idle * 1.3;
        const rMin = s.final * sp.gears[0], rMax = rMin * 3.2;
        ratio = Math.max(rMin, Math.min(rMax, target / Math.max(1, wheelRpm)));
      } else ratio = sp.gears[Math.max(0, s.gear - 1)] * s.final;
      let rpm = wheelRpm * ratio;
      const launch = sp.idle + (sp.peak * .45 - sp.idle) * Math.max(0, Math.abs(thr));
      if (rpm < launch && (s.gear === 1 || s.gear === -1 || sp.cvt)) rpm = Math.max(rpm, t && thr !== 0 ? launch : sp.idle);  // embrayage qui patine
      rpm = Math.max(sp.idle, rpm);
      s.rpm += (rpm - s.rpm) * Math.min(1, dt * 12);
      // couple aux roues
      let driveF = 0;
      const health = s.engine * (1 - .35 * this.damage);
      if (s.misfire > 0) s.misfire -= dt;
      else if (s.engine < .55 && thr > .3 && Math.random() < dt * 2.5 * (1 - s.engine)) s.misfire = .12 + Math.random() * .2;
      s.pwOut = 0;                                          // puissance fournie (W) : la consommation d'essence en dépend
      if (t && thr !== 0 && !braking && s.shiftT <= 0 && s.misfire <= 0) {
        let tq = torqueAt(s, s.rpm) * Math.abs(thr) * health * (this.boosting ? K.IC.force : 1);
        if (sp.human) tq = sp.nm * Math.abs(thr) * Math.min(1, (sp.kw * 1000 * 1.0) / Math.max(1, sp.nm * Math.max(10, s.rpm) * Math.PI / 30));
        else if (!sp.electric) s.pwOut = tq * s.rpm * Math.PI / 30;
        driveF = Math.sign(thr) * tq * ratio * ETA / r.wheelRadius;
        // masses tournantes (volant moteur, roues) : sur les petits rapports, une partie du couple sert à les lancer
        if (!sp.human) driveF /= 1.04 + .0008 * ratio * ratio;
        if (s.gear === -1 && Math.abs(vF) > 9) driveF = 0;                     // marche arrière limitée
        if (s.limit && vF > s.limit && !this.boosting) driveF = Math.min(driveF, 0);  // limiteur
      } else if (t && thr === 0 && s.gear >= 1 && Math.abs(vF) > 1) {
        // frein moteur
        driveF = -Math.sign(vF) * (sp.nm * (.06 + .14 * Math.min(1, s.rpm / sp.red))) * ratio / r.wheelRadius * (sp.human || sp.electric ? .1 : 1);
      }
      // moto / vélo : la roue avant se lève au-delà d'une certaine accélération
      if (r.bike && driveF > 0) driveF = Math.min(driveF, s.kg * s.wheelieA * 1.05);
      s.driveF = driveF;

      // --- suspension + pneus ---
      const contacts = tmp.c || (tmp.c = [{ point: new S(), normal: new S(), load: 0 }, { point: new S(), normal: new S(), load: 0 }, { point: new S(), normal: new S(), load: 0 }, { point: new S(), normal: new S(), load: 0 }]);
      const nW = this.wheels.length;
      for (let i = 0; i < nW; i++) {
        const w = this.wheels[i], c = contacts[i];
        const R0 = S.TransformCoordinates(w.attach, a), rad = r.wheelRadius * (w.flat ? .62 : 1), len = s.rest + rad;
        if (w.lost) { w.compression = 0; w.susp = s.rest; w.grounded = false; c.point.copyFrom(R0); c.normal.copyFrom(up); c.load = 0; continue; }
        phys.raycastToRef(R0, R0.subtract(up.scale(len)), this.ray, { ignoreBody: this.body, collideWith: K.mo });
        if (this.ray.hasHit) {
          const dist = S.Distance(R0, this.ray.hitPointWorld);
          w.compression = len - dist; w.susp = dist - rad; w.grounded = true;
          c.point.copyFrom(this.ray.hitPointWorld); c.normal.copyFrom(this.ray.hitNormalWorld);
        } else { w.compression = 0; w.susp = s.rest; w.grounded = false; c.point.copyFrom(R0); c.normal.copyFrom(up); }
        c.load = 0;
      }
      const drivenFront = sp.drive === 'fwd' ? 1 : sp.drive === 'awd' ? .4 : 0;
      const nDrivenF = this.wheels.filter(w => w.front && w.grounded).length, nDrivenR = this.wheels.filter(w => !w.front && w.grounded).length;
      // route mouillée (pluie, fusion/fx.js) : environ 30 % d'adhérence en moins
      const wetK = 1 - .32 * ((window.__fwFx && __fwFx.wet) || 0);
      const Fz0 = s.kg * G / 4, brakeTotal = s.kg * G * (r.bike ? 1.05 : 1.15) * (s.bk || 1);
      let skidding = false;
      const isPlayer = this === playerCar();
      for (let i = 0; i < nW; i++) {
        const w = this.wheels[i], c = contacts[i];
        if (!w.grounded) { w.spin += (driveF !== 0 ? Math.sign(driveF) * 30 : 0) * dt; continue; }
        const arm = c.point.subtract(com), pv = vel.add(S.Cross(this.w, arm));
        let load = kSpring * w.compression - cDamp * S.Dot(pv, up);
        const other = this.wheels[i ^ 1];
        load += (w.compression - other.compression) * kSpring * (r.bike ? .7 : K.HS.antiRoll);
        load = Math.max(0, load); c.load = load;
        let heading = fwd;
        const ang = (w.front ? this.steer : 0) + (w.toe || 0);
        if (ang) heading = fwd.applyRotationQuaternion(K.Ce.RotationAxis(up, ang));
        heading = heading.subtract(c.normal.scale(S.Dot(heading, c.normal))).normalize();
        const side = S.Cross(c.normal, heading).normalize();
        const vLong = S.Dot(pv, heading), vLat = S.Dot(pv, side);
        const rear = !w.front, hb = !!(t && t.handbrake) && rear;
        const loadK = Math.max(.82, Math.min(1.1, 1 - .09 * (load / Fz0 - 1)));      // sensibilité à la charge
        let mu = (sp.mu || r.grip * .75) * (s.gk || 1) * wetK * loadK * (hb ? .35 : 1) * (w.flat ? .5 : 1) * (w.bent ? .88 : 1);
        if (r.bike && w.front && s.pitch > .05) mu *= .2;                             // roue avant en l'air
        let Fmax = mu * load;
        // voiture : report de charge longitudinal (accélération → arrière, freinage → avant) que le point
        // d'application relevé des forces de pneu ne transmet qu'en partie à la caisse
        if (!r.bike && load > 0) {
          const dF = s.kg * s.acc * (r.size[1] * .4) / (2 * r.wheelZ) * s.roll / 2;
          Fmax = mu * Math.max(load * .3, load + (rear ? dF : -dF));
        }
        // moto qui accélère : le poids passe sur la roue arrière (jusqu'au wheelie)
        if (r.bike && rear && driveF > 0) {
          const fl = contacts[0].load + contacts[1].load, tr = Math.min(fl, s.kg * Math.max(0, s.acc) * .62 / (2 * r.wheelZ));
          Fmax = mu * (load + Math.max(tr, s.kg * G * .25) / 2);
        }
        const slip = Math.atan2(vLat, Math.max(Math.abs(vLong), 3));
        let Fy = -pacejka(slip / H.peakSlip) * Fmax;
        const quarter = s.kg / 4;
        let Fx = -vLong * (w.flat ? 260 : 0) - Math.sign(vLong) * Math.min(Math.abs(vLong) * 40, s.crr * load);   // résistance au roulement
        if (!t && Math.abs(vF) > 1.5) Fx = -vLong * 60;
        else if (!t) Fx = -vLong * quarter * .9 / dt;
        else if (hb) Fx = -Math.sign(vLong) * Fmax;
        else if (braking) Fx = -Math.sign(vLong) * brakeTotal * Math.abs(thr) * (w.front ? (r.bike ? .7 : .62) : (r.bike ? .3 : .38)) / 2;
        else if (driveF !== 0) {
          const share = w.front ? drivenFront : 1 - drivenFront;
          const n = w.front ? nDrivenF : nDrivenR;
          if (share > 0 && n > 0) Fx += driveF * share / n;
        }
        if (Math.abs(Fx) > Math.abs(vLong * quarter / dt) && (braking || hb || !t)) Fx = -vLong * quarter / dt;
        // ABS (voitures et motos modernes) : la roue ne se bloque pas au freinage, on garde la direction
        if (braking && !hb && sp.esc && Math.abs(vLong) > 1) {
          const cap = Math.sqrt(Math.max(0, Fmax * Fmax * .92 - Fy * Fy));
          if (Math.abs(Fx) > cap) Fx = Math.sign(Fx) * cap;
        }
        const demand = Math.hypot(Fy, Fx);
        let sat = false;
        if (demand > Fmax && demand > 0) { Fy *= Fmax / demand; Fx *= Fmax / demand; sat = demand > Fmax * 1.15; }
        this.body.applyImpulse(up.scale(load * dt), c.point);
        const at = c.point.add(up.scale(S.Dot(com.subtract(c.point), up) * s.roll));
        this.body.applyImpulse(side.scale(Fy * dt).add(heading.scale(Fx * dt)), at);
        // roue : glisse visible si la demande dépasse l'adhérence
        const spinning = sat && driveF !== 0 && !braking && Math.abs(vLong) < 25 && ((w.front && drivenFront > 0) || (!w.front && drivenFront < 1));
        w.spin += (spinning ? (vLong + Math.sign(driveF) * 8) : vLong) / r.wheelRadius * dt;
        // traces + fumée
        const sliding = Math.abs(slip) > H.peakSlip * 1.6 && Math.abs(vLong) + Math.abs(vLat) > 4;
        const locked = (hb || (braking && sat)) && Math.abs(vLong) > 3;
        const sk = (sliding || locked || spinning) && !r.bike || ((sliding && Math.abs(vLat) > 3) && r.bike);
        if (sk && SK.mesh) {
          skidding = true;
          const p = c.point, last = s.skidLast[i];
          if (last && S.Distance(last, p) < 3) { if (S.Distance(last, p) > .25) { skidAdd(last, p, c.normal.x, c.normal.y, c.normal.z, r.bike ? .12 : .2); last.copyFrom(p); } }
          else s.skidLast[i] = p.clone();
          if (SK.smoke && (s.smokeT[i] -= dt) <= 0 && SK.queue.length < 120) {
            const inten = Math.min(1, (Math.abs(vLat) + (spinning ? 10 : 0) + (locked ? Math.abs(vLong) * .5 : 0)) / 18);
            s.smokeT[i] = .05 / Math.max(.2, inten);
            SK.queue.push({ x: p.x, y: p.y + .15, z: p.z }); SK.smoke.manualEmitCount = Math.max(SK.smoke.manualEmitCount || 0, 0) + 1;
          }
        } else s.skidLast[i] = null;
      }
      s.skidding = skidding;
      if (this.wheels.some(w => w.lost)) scrape(this, dt);
      // ESP (voitures modernes) : si la voiture tourne sur elle-même plus que le volant ne le demande, on la recale
      // (sauf frein à main tiré : dérapage voulu)
      if (sp.esc && t && !t.handbrake && Math.abs(vF) > 6 && this.wheels.some(w => w.grounded)) {
        const wb = 2 * r.wheelZ, want = vF * Math.tan(this.steer) / wb, yaw = S.Dot(this.w, up);
        const lim = Math.abs(want) * 1.15 + .12;
        if (Math.abs(yaw) > lim) {
          const ex = (Math.abs(yaw) - lim) * Math.sign(yaw), k = Math.min(1, dt * 6);
          this.w.subtractInPlace(up.scale(ex * k)); this.body.setAngularVelocity(this.w);
          s.escT = .3;
        }
      }
      if (s.escT > 0) s.escT -= dt;
      // aérodynamique : traînée 1/2·rho·SCx·v², appui, résistance au roulement déjà par roue
      const v2 = vel.lengthSquared(), vl = Math.sqrt(v2);
      if (vl > .1) this.body.applyImpulse(vel.scale(-.5 * RHO * s.cda * vl * dt), com);
      if (this.wheels.some(w => w.grounded)) this.body.applyImpulse(up.scale(-s.cl * v2 * dt), com);
      const depth = K.ca.level - this.chassis.position.y;
      this.body.setLinearDamping(depth > .3 ? 1.5 : 0);   // la traînée est calculée ci-dessus (l'amortissement de Havok freinait à haute vitesse)
      // accélération longitudinale lissée (wheelie, voyants)
      const acc = (vF - s.lastV) / dt; s.lastV = vF; s.acc += (acc - s.acc) * Math.min(1, dt * 6);
      if (r.bike) this.bikeStep(dt, fwd, right);
      for (const w of this.wheels) {
        w.pivot.position.y = w.attach.y - w.susp;
        w.pivot.rotation.y = (w.front ? -this.steer : 0) - (w.toe || 0);
        w.pivot.rotation.z = w.bent ? (w.toe || 0) * 1.6 : 0;
        w.spinNode.rotation.x = w.spin;
      }
      if (this.tail) { const b = s.tailBroken ? 0 : 1; this.tail.emissiveColor.set((this.braking ? 2.5 : .5) * b, .02 * b, .02 * b); }
      if (this.smoke) { const [, sy, sz] = r.size; S.TransformCoordinatesFromFloatsToRef(0, sy * .75, sz * .3, a, this.smokeAt); this.smoke.emitter.copyFrom(this.smokeAt); }
      this.blocker && this.blocker.setTargetTransform(this.chassis.position, this.chassis.rotationQuaternion);
      if (isPlayer) hud(this, s);
    };
  }

  // ---------- moto : inclinaison physique, wheelie, chute ----------
  function makeBikeStep() {
    return function bikeStep(dt, fwd, right) {
      const S = K.S, s = this._fw || {};
      const w = this.body.getAngularVelocity();
      const roll = Math.asin(Math.max(-1, Math.min(1, S.Dot(right, UP))));
      const rollRate = S.Dot(w, fwd), pitchRate = S.Dot(w, right);
      const rider = this === playerCar();
      const fallen = s.fallen && performance.now() < s.fallen && !rider;
      if (!fallen) {
        w.addInPlace(fwd.scale((-roll * 10 - rollRate) * Math.min(1, dt * 12)));
        w.addInPlace(right.scale(-pitchRate * Math.min(1, dt * 3)));
        this.body.setAngularVelocity(w);
      }
      // inclinaison réelle : tan(angle) = accélération latérale / g
      const yawRate = S.Dot(w, UP), v = this.speed;
      const latA = v * yawRate;
      const maxLean = (s.spec && s.spec.lean) || .8;
      let target = -Math.atan(latA / G);
      if (Math.abs(v) < 6) target += (-this.steer * Math.min(1, Math.abs(v) / 6) * .6 - target) * (1 - Math.abs(v) / 6);
      target = Math.max(-maxLean, Math.min(maxLean, target));
      this.lean_ += (target - this.lean_) * Math.min(1, dt * 6);
      this.lean.rotation.z = this.lean_;
      // wheelie : quand l'accélération atteint la limite de basculement
      if (s.spec) {
        const want = s.driveF > 0 && s.acc > s.wheelieA * .9 && this.wheels[2].grounded ? Math.min(.45, (s.acc / s.wheelieA - .9) * 2.4 + .08) : 0;
        const k = want > s.pitch ? 3.5 : 5;
        s.pitch += (want - s.pitch) * Math.min(1, dt * k);
        if (s.pitch < .002) s.pitch = 0;
        if (!s.pivotSet) { try { this.lean.setPivotPoint(new S(0, 0, -this.def.wheelZ)); } catch (e) { } s.pivotSet = true; }
        this.lean.rotation.x = -s.pitch;
        // chute (lowside) : freinage fort en pleine inclinaison
        if (rider && Math.abs(this.lean_) > .7 && this.braking && Math.abs(v) > 12 && !(s.fallen && performance.now() < s.fallen)) crashBike(this, s, Math.abs(v) * .6, 'lowside');
      }
      const { f: c, r: u } = this.bikeWheels;
      c && (c.rotation.x = this.wheels[0].spin, c.rotation.y = -this.steer);
      u && (u.rotation.x = this.wheels[2].spin);
      this.crank && (this.crank.rotation.x = this.wheels[2].spin * .45);
    };
  }
  function crashBike(car, s, dv, why, pre) {
    s.fallen = performance.now() + 6000;
    const S = K.S, a = car.chassis.computeWorldMatrix(true), fwd = S.TransformNormal(FWD, a);
    // la moto bascule sur le côté
    const side = car.lean_ >= 0 ? 1 : -1;
    try { const w = car.body.getAngularVelocity(); w.addInPlace(fwd.scale(side * 3.2)); car.body.setAngularVelocity(w); } catch (e) { }
    if (car === playerCar()) eject(car, dv, why, pre);
  }
  // le pilote est éjecté : on sort du véhicule (même code que F en roulant) avec l'élan d'avant le choc
  let pendingThrow = null;
  function eject(car, dv, why, pre) {
    if (pendingThrow || typeof window.__press !== 'function') return;
    const v = pre ? pre.clone() : car.body.getLinearVelocity().clone();
    pendingThrow = { v, t: performance.now(), car, dv, why };
    window.__press('KeyF');
    stats.ejections++;
  }
  function afterFrame() {
    if (pendingThrow && !playerCar()) {
      const g = window.__kitDbg && __kitDbg.g, p = pendingThrow; pendingThrow = null;
      if (g && g.alive && g.push) {
        const v = p.v, sp = Math.hypot(v.x, v.z);
        try {
          g.push(new K.S(v.x * .55, Math.max(2.5, Math.min(6, sp * .18)), v.z * .55));
          g.startAction && g.startAction('RunToRolling', { speed: 1.2, dur: 1.2, lockMove: true });
          if (p.dv > 9) g.crashHurt && g.crashHurt(Math.min(60, (p.dv - 9) * 3));
        } catch (e) { }
      }
    } else if (pendingThrow && performance.now() - pendingThrow.t > 1500) pendingThrow = null;
    skidFlush();
    try { debrisTick(); } catch (e) { }
    try { beams(); } catch (e) { stats.err = 'beams ' + e; }
    // compte-tours seulement dans une voiture / moto
    if (hudEl) { const c = playerCar(), on = !!(c && c._fw && c._fw.spec); if (hudEl.hidden === on) hudEl.hidden = !on; }
    // la fumée suit la lumière ambiante (pas de fumée blanche lumineuse la nuit)
    if (SK.smoke && ++smokeTick % 30 === 0) {
      const sc = K.B.scene, k = Math.max(.12, Math.min(1, (sc.environmentIntensity || .8) * 1.15));
      SK.smoke.color1.set(.86 * k, .86 * k, .86 * k, .34); SK.smoke.color2.set(.74 * k, .74 * k, .76 * k, .26); SK.smoke.colorDead.set(.8 * k, .8 * k, .8 * k, 0);
    }
  }
  let smokeTick = 0;

  // ---------- dégâts ----------
  // impact complet (remplace celui du kit) : le kit enfonçait la tôle vers l'EXTÉRIEUR (direction du
  // changement de vitesse) ; ici la tôle rentre vers l'intérieur, de plus en plus profond avec l'énergie.
  function makeImpact(orig) {
    return function impact(dir, dv, wm) {
      const s = this._fw;
      if (!s || !s.spec) return orig.apply(this, arguments);
      const S = K.S, m = wm || this.chassis.computeWorldMatrix(true);
      try {
        this.onCrash && this.onCrash(dv);
        this.damage = Math.min(1, this.damage + (dv - 3) * (this.def.bike ? .03 : .02));
        const inv = m.clone().invert(), ld = S.TransformNormal(dir, inv); ld.y = 0;
        const [sx, sy, sz] = this.def.size;
        const cx = Math.min(sx / 2 / Math.max(.001, Math.abs(ld.x)), sz / 2 / Math.max(.001, Math.abs(ld.z)));
        const lp = new S(ld.x * cx, sy * .45, ld.z * cx);              // point d'impact (repère du véhicule)
        const wp = S.TransformCoordinates(lp, m);
        K.Qs.crash && K.Qs.crash(Math.min(1, dv / 20));
        K.Vs.burst && K.Vs.burst(wp, 'spark');
        const pre = this.v.add(dir.scale(dv));                          // vitesse juste avant le choc
        if (this.def.bike) {
          if (dv > 7.5 && this === playerCar()) crashBike(this, s, dv, 'impact', pre);
          else if (dv > 11) crashBike(this, s, dv, 'impact', pre);
        } else {
          // froissage : profondeur et étendue selon la violence du choc (≈ 20 cm à 36 km/h, 60 cm à 108 km/h)
          this.dent(wp, dir.negate(), Math.min(.62, dv * .02), .5 + Math.min(1.0, dv * .035));
          // roues faussées près du choc → la voiture tire d'un côté
          for (const w of this.wheels) {
            const dx = w.attach.x - lp.x, dz = w.attach.z - lp.z;
            if (dv > 6 && dx * dx + dz * dz < 1) {
              w.toe = Math.max(-.09, Math.min(.09, (w.toe || 0) + (Math.random() < .5 ? -1 : 1) * Math.min(.05, dv * .0035)));
              w.bent = true;
            }
          }
          // choc très violent près d'une roue : elle casse et part (le coin de la voiture tombe et frotte)
          for (const w of this.wheels) {
            const dx = w.attach.x - lp.x, dz = w.attach.z - lp.z;
            if (dv > 19 && dx * dx + dz * dz < 1.2 && !w.lost && Math.random() < Math.min(.7, .25 + (dv - 19) * .06)) loseWheel(this, w, pre);
          }
          if (dv > 12) detachParts(this, wp, dv, pre);
          if (lp.z > sz * .2 && dv > 10) s.engine = Math.max(.25, s.engine - (dv - 10) * .025);   // moteur touché
          if (lp.z > sz * .3 && dv > 8 && !s.headBroken) { s.headBroken = true; lights(this, 'HEAD', false); }
          if (lp.z < -sz * .3 && dv > 8) s.tailBroken = true;
          if (dv > 13) glass(this, wp, dv);
        }
        if (dv > 8) spawnDebris(this, wp, dir, dv, dv > 13 && !this.def.bike, pre);
        this.damage > .4 && !this.smoke && this.startSmoke();
        this.smoke && this.updateSmoke();
      } catch (e) { stats.err = 'impact ' + e; }
    };
  }
  function lights(car, name, on) {
    for (const m of car.root.getChildMeshes(false)) {
      const mt = m.material; if (!mt) continue;
      if ((mt.name || '').toUpperCase() === name) {
        if (!mt._fwE) mt._fwE = mt.emissiveColor.clone();
        if (on) mt.emissiveColor.copyFrom(mt._fwE); else mt.emissiveColor.set(.02, .02, .02);
      }
    }
  }
  function glass(car, wp, dv) {
    for (const m of car.root.getChildMeshes(false)) {
      const mt = m.material; if (!mt || !/glass/i.test(mt.name || '')) continue;
      const d = K.S.Distance(m.getBoundingInfo().boundingSphere.centerWorld, wp);
      if (d > 2.2 + dv * .05) continue;
      const e = car.brokenGlass.get(m) || { n: 0, mat: mt };
      e.n += dv > 20 ? 3 : 1; car.brokenGlass.set(m, e);
      if (e.n >= 3) m.setEnabled(false);
      else if (mt.name === 'carGlass') { const c = mt.clone('crackedGlass'); c.albedoColor = new K.B.Ie(.55, .6, .62); c.alpha = .75; c.roughness = .6; m.material = c; }
    }
  }
  function makeRepair(orig) {
    return function repair() {
      const r = orig.apply(this, arguments);
      const s = this._fw;
      if (s) { s.engine = 1; s.misfire = 0; if (s.headBroken) lights(this, 'HEAD', true); s.headBroken = s.tailBroken = false; s.fallen = 0; }
      for (const w of this.wheels) {
        w.toe = 0; w.bent = false;
        if (w.lost) { w.lost = false; try { (w.pivot || w.spinNode).setEnabled(true); } catch (e) { } if (w.loose) { killDeb(w.loose); w.loose = null; } }
      }
      if (s && s.parts) for (const p of s.parts) if (p.lost) restorePart(p);
      return r;
    };
  }


  // ---------- débris, pièces arrachées, roue perdue (comme BeamNG) ----------
  const DEB = { list: [], max: 40, mats: new Map(), n: 0, parts: 0, wheels: 0, tick: 0 };
  function debMat(key, r, g, b, alpha) {
    let m = DEB.mats.get(key); if (m) return m;
    m = new K.B.ms('fwDebMat_' + key, K.B.scene);
    m.diffuseColor = new K.B.Ie(r, g, b); m.specularColor = new K.B.Ie(.22, .22, .22);
    if (alpha < 1) m.alpha = alpha;
    DEB.mats.set(key, m); return m;
  }
  const PAINT_FALLBACK = { taxi: [.95, .72, .08], police: [.92, .93, .95], van: [.85, .85, .86], hatch: [.62, .1, .1], muscle: [.15, .2, .55], sport: [.9, .5, .05], pickup: [.3, .32, .35], military: [.33, .38, .25], oldcar: [.55, .5, .4], classic: [.5, .08, .1] };
  function paintOf(car) {
    const s = car._fw; if (s && s.paint) return s.paint;
    let col = null;
    for (const m of car.root.getChildMeshes(false)) {
      const mt = m.material; if (!mt) continue;
      if (/^(paint|car_base_color)$/i.test(mt.name || '')) {
        const c = mt.albedoColor || mt.diffuseColor;
        if (c && !(mt.albedoTexture || mt.diffuseTexture)) { col = [c.r, c.g, c.b]; break; }
      }
    }
    col = col || PAINT_FALLBACK[s && s.key] || [.55, .56, .58];
    if (s) s.paint = col;
    return col;
  }
  function killDeb(o) { try { o.agg && o.agg.dispose(); } catch (e) { } try { o.m.dispose(false, false); } catch (e) { } }
  function trackDeb(o) { DEB.list.push(o); while (DEB.list.length > DEB.max) { const x = DEB.list.shift(); if (x.owner) x.owner.loose = null; killDeb(x); } }
  // éclats de carrosserie, de plastique et de verre, de vrais petits objets physiques qui restent sur la route
  function spawnDebris(car, wp, dir, dv, glassToo, pre) {
    const B = K.B; if (!B.ha || !B.Fa || !B.yi) return;
    const n = Math.min(7, Math.floor((dv - 6) / 2));
    if (n <= 0) return;
    const sc = B.scene, S = K.S, pc = paintOf(car), v0 = pre || car.body.getLinearVelocity();
    const kp = 'p' + pc.map(x => Math.round(x * 20)).join('_');
    for (let i = 0; i < n; i++) {
      const r = Math.random(), kind = i < 2 ? 'paint' : r < .45 ? 'paint' : r < .8 ? 'plastic' : 'glass';
      if (kind === 'glass' && !glassToo) continue;
      const sx = .1 + Math.random() * .32, sy = .03 + Math.random() * .035, sz = .08 + Math.random() * .26;
      const m = B.yi.CreateBox('fwDebris', { width: sx, height: sy, depth: sz }, sc);
      m.material = kind === 'paint' ? debMat(kp, pc[0], pc[1], pc[2], 1) : kind === 'plastic' ? debMat('plastic', .06, .06, .065, 1) : debMat('glass', .75, .85, .9, .55);
      m.position.set(wp.x + (Math.random() - .5) * .8, wp.y + .25 + Math.random() * .35, wp.z + (Math.random() - .5) * .8);
      m.rotationQuaternion = K.Ce.FromEulerAngles(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      m.receiveShadows = true; m.isPickable = false;
      let agg;
      try { agg = new B.ha(m, B.Fa.BOX, { mass: .3 + sx * sz * 10, friction: .75, restitution: .12 }, sc); } catch (e) { m.dispose(); continue; }
      const back = -(.5 + Math.random() * 2.5), upv = 1 + Math.random() * 3;
      agg.body.setLinearVelocity(new S(v0.x * .5 + dir.x * back + (Math.random() - .5) * 3, upv, v0.z * .5 + dir.z * back + (Math.random() - .5) * 3));
      agg.body.setAngularVelocity(new S((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14));
      trackDeb({ m, agg, t: performance.now(), life: 45000 });
      DEB.n++;
    }
  }
  // la roue casse : la vraie roue disparaît, une roue libre roule ou rebondit plus loin
  let tyreMat = null;
  function loseWheel(car, w, pre) {
    if (w.lost || car.def.bike) return;
    const B = K.B, S = K.S, sc = B.scene, node = w.pivot || w.spinNode;
    if (!node || !B.yi || !B.ha) return;
    const rad = car.def.wheelRadius || .32, at = node.getAbsolutePosition().clone();
    w.lost = true; DEB.wheels++;
    try { node.setEnabled(false); } catch (e) { }
    try {
      tyreMat = tyreMat || debMat('tyre', .045, .045, .05, 1);
      const m = B.yi.CreateCylinder('fwLostWheel', { diameter: rad * 2, height: .24, tessellation: 20 }, sc);
      m.material = tyreMat; m.receiveShadows = true; m.isPickable = false;
      m.position.copyFrom(at);
      const q = car.chassis.rotationQuaternion || K.Ce.Identity();
      m.rotationQuaternion = q.multiply(K.Ce.RotationAxis(new S(0, 0, 1), Math.PI / 2));
      try { B.shadow && B.shadow.addShadowCaster(m, false); } catch (e) { }
      const agg = new B.ha(m, B.Fa.CYLINDER, { mass: 18, friction: .9, restitution: .25 }, sc);
      const a = car.chassis.computeWorldMatrix(true), right = S.TransformNormal(RIGHT, a), side = w.left ? -1 : 1, v0 = pre || car.body.getLinearVelocity();
      agg.body.setLinearVelocity(new S(v0.x * .8 + right.x * side * 2.5, 1.5 + Math.random(), v0.z * .8 + right.z * side * 2.5));
      const spin = Math.hypot(v0.x, v0.z) / rad;
      agg.body.setAngularVelocity(right.scale(spin * (Math.random() < .5 ? 1 : -1)));
      const o = { m, agg, t: performance.now(), life: 60000, owner: w };
      w.loose = o; trackDeb(o);
    } catch (e) { stats.err = 'wheel ' + e; }
  }
  // portes, capot, coffre (taxi, police) : arrachés dans un gros choc
  const PART_RE = /door|hood|trunk|bonnet|bumper/i;
  function partsOf(car) {
    const s = car._fw;
    if (!s.parts) {
      s.parts = [];
      const seen = new Set();
      for (const n of car.root.getChildTransformNodes(false)) {
        if (!PART_RE.test(n.name) || seen.has(n)) continue;
        const ms = n.getChildMeshes(false); if (!ms.length) continue;
        s.parts.push({ n, lost: false }); seen.add(n);
      }
      for (const m of car.root.getChildMeshes(false)) {
        if (!PART_RE.test(m.name)) continue;
        let p = m.parent, inside = false; while (p) { if (seen.has(p)) { inside = true; break; } p = p.parent; }
        if (!inside) { s.parts.push({ n: m, lost: false }); seen.add(m); }
      }
    }
    return s.parts;
  }
  function detachParts(car, wp, dv, pre) {
    const B = K.B, S = K.S; if (!B.ha || !B.Fa) return;
    for (const p of partsOf(car)) {
      if (p.lost) continue;
      const n = p.n, bb = n.getHierarchyBoundingVectors(true), c = bb.min.add(bb.max).scale(.5);
      if (S.Distance(c, wp) > 1.5 || Math.random() > Math.min(.85, (dv - 12) * .09)) continue;
      p.parent = n.parent; p.pos = n.position.clone(); p.rq = n.rotationQuaternion ? n.rotationQuaternion.clone() : null; p.rot = n.rotation.clone(); p.scl = n.scaling.clone();
      try {
        n.setParent(null);
        const ext = bb.max.subtract(bb.min);
        const box = B.yi.CreateBox('fwPartBox', { width: Math.max(.1, ext.x), height: Math.max(.06, ext.y), depth: Math.max(.1, ext.z) }, B.scene);
        box.position.copyFrom(c); box.isVisible = false; box.isPickable = false;
        n.setParent(box);
        const agg = new B.ha(box, B.Fa.BOX, { mass: 14, friction: .7, restitution: .1 }, B.scene);
        const v0 = pre || car.body.getLinearVelocity();
        agg.body.setLinearVelocity(new S(v0.x * .55 + (Math.random() - .5) * 3, 1.5 + Math.random() * 2.5, v0.z * .55 + (Math.random() - .5) * 3));
        agg.body.setAngularVelocity(new S((Math.random() - .5) * 6, (Math.random() - .5) * 6, (Math.random() - .5) * 6));
        p.box = box; p.agg = agg; p.lost = true; DEB.parts++;
      } catch (e) { stats.err = 'part ' + e; try { n.setParent(p.parent); } catch (e2) { } }
    }
  }
  function restorePart(p) {
    const n = p.n;
    try {
      n.setParent(null);
      try { p.agg && p.agg.dispose(); } catch (e) { }
      try { p.box && p.box.dispose(false, false); } catch (e) { }
      n.parent = p.parent; n.position.copyFrom(p.pos); n.scaling.copyFrom(p.scl);
      if (p.rq) n.rotationQuaternion = p.rq.clone(); else { n.rotationQuaternion = null; n.rotation.copyFrom(p.rot); }
    } catch (e) { }
    p.lost = false; p.agg = p.box = null;
  }
  // étincelles quand la caisse frotte le sol sur un coin sans roue
  function scrape(car, dt) {
    const s = car._fw; if (!s || Math.abs(car.speed) < 3) return;
    if ((s.sparkT = (s.sparkT || 0) - dt) > 0) return;
    s.sparkT = .07;
    const a = car.chassis.computeWorldMatrix(true);
    for (const w of car.wheels) if (w.lost) { const p = K.S.TransformCoordinates(w.attach, a); p.y = Math.max(.05, p.y - .25); K.Vs.burst && K.Vs.burst(p, 'spark'); }
  }
  function debrisTick() {
    if (++DEB.tick % 60) return;
    const now = performance.now(), g = window.__kitDbg && __kitDbg.g, pl = playerCar() || g;
    for (let i = DEB.list.length - 1; i >= 0; i--) {
      const o = DEB.list[i];
      const far = pl && o.m && !o.m.isDisposed() && Math.hypot(o.m.position.x - pl.position.x, o.m.position.z - pl.position.z) > 220;
      if (now - o.t > o.life || far || (o.m && o.m.position.y < -20)) { DEB.list.splice(i, 1); if (o.owner) o.owner.loose = null; killDeb(o); }
    }
  }

  // ---------- phares la nuit : la lumière des phares sur la route ----------
  let beamMat = null, nightK = 0;
  function beamMaterial() {
    if (beamMat) return beamMat;
    const B = K.B, sc = B.scene, W = 64, H = 128;
    const tex = new B.zo('fwBeamTex', { width: W, height: H }, sc, false);
    const ctx = tex.getContext(), img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = 1 - y / (H - 1), u = (x / (W - 1)) * 2 - 1;        // v : 0 au pare-chocs → 1 au loin
      const half = .3 + .7 * v, lat = Math.max(0, 1 - Math.pow(Math.abs(u) / half, 2.2));
      const lon = Math.pow(1 - v, 1.4) * Math.min(1, v / .06);
      const lobes = .75 + .25 * Math.cos((Math.abs(u) / half - .45) * 5) * (1 - v);
      const a = Math.max(0, Math.min(1, lat * lon * lobes * 1.25));
      const o = (y * W + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0); tex.hasAlpha = true; tex.update(false);
    const m = new B.ms('fwBeamMat', sc);
    m.diffuseColor = new B.Ie(0, 0, 0); m.specularColor = new B.Ie(0, 0, 0); m.emissiveColor = new B.Ie(1, .92, .76);
    m.opacityTexture = tex; m.alphaMode = 1; m.disableLighting = true; m.backFaceCulling = false; m.zOffset = -4; m.alpha = 0;
    m.disableDepthWrite = true;
    return (beamMat = m);
  }
  function beamFor(car) {
    if (car._fwBeam !== undefined) return car._fwBeam;
    const d = car.def;
    if (d.bike && d.noNitro) return (car._fwBeam = null);           // vélos, trottinette : pas de phare
    const B = K.B, len = d.bike ? 16 : 22, wid = d.bike ? 6 : 9;
    const m = B.yi.CreateGround('fwBeam', { width: wid, height: len }, B.scene);
    m.material = beamMaterial(); m.parent = car.chassis; m.position.set(0, .07, d.size[2] / 2 + len / 2 - .3);
    m.isPickable = false; m.receiveShadows = false; m.setEnabled(false); m.metadata = { fwRender: false };
    return (car._fwBeam = m);
  }
  let beamTick = 0;
  function beams() {
    if (++beamTick % 20 === 0) {
      const env = K.B.scene.environmentIntensity; nightK = Math.max(0, Math.min(1, (.5 - (env == null ? .8 : env)) / .28));
      if (beamMat) beamMat.alpha = .5 * nightK;
    }
    const pc = playerCar();
    for (const car of all) {
      const on = nightK > .04 && !car.wrecked && (car === pc || !!car.ai) && !(car._fw && car._fw.headBroken);
      if (!on && car._fwBeam == null) continue;
      const b = beamFor(car); if (!b) continue;
      if (b.isEnabled() !== on) b.setEnabled(on);
    }
  }

  // ---------- HUD : rapport + compte-tours ----------
  let hudEl = null, hudBar = null, hudTxt = null, hudShown = false;
  function hud(car, s) {
    if (!hudEl) {
      const sp = document.getElementById('speed'); if (!sp) return;
      hudEl = document.createElement('div'); hudEl.id = 'fw-rev';
      hudEl.innerHTML = '<span class="g"></span><div class="bar"><i></i></div>';
      sp.appendChild(hudEl);
      hudTxt = hudEl.querySelector('.g'); hudBar = hudEl.querySelector('i');
      const st = document.createElement('style');
      st.textContent = '#fw-rev{display:flex;align-items:center;gap:6px;margin-top:3px;font-size:11px;font-weight:700;letter-spacing:.04em}#fw-rev .g{min-width:44px}#fw-rev .bar{width:84px;height:5px;border-radius:3px;background:#fff3;overflow:hidden}#fw-rev i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7fd8ff,#fff 70%,#ff5a4a)}#fw-rev.hot i{background:#ff5a4a}';
      document.head.appendChild(st);
    }
    const sp = s.spec, frac = Math.max(0, Math.min(1, (s.rpm - sp.idle) / (sp.red - sp.idle)));
    const gear = s.gear === -1 ? 'R' : sp.cvt || sp.electric || sp.gears.length === 1 ? 'D' : String(s.gear);
    const txt = gear + (sp.human ? '' : ' · ' + (Math.round(s.rpm / 100) / 10).toFixed(1) + 'k');
    if (hudTxt.textContent !== txt) hudTxt.textContent = txt;
    hudBar.style.width = (frac * 100).toFixed(0) + '%';
    hudEl.classList.toggle('hot', frac > .93);
    hudShown = true;
  }

  // ---------- son moteur au régime ----------
  function wrapSound() {
    const Qs = K.Qs; if (!Qs || !Qs.engine || Qs.engine._fw) return;
    const orig = Qs.engine;
    const w = function (on, e, kind) {
      const car = playerCar();
      if (on && car && car._fwDry && (kind === 'car' || kind === 'bike')) return orig.call(this, false, 0, kind);   // panne sèche : moteur coupé
      if (on && car && car._fw && car._fw.spec && (kind === 'car' || kind === 'bike')) {
        const s = car._fw, sp = s.spec;
        if (sp.human) e = Math.min(1, Math.abs(car.speed) / 12) * .25;
        else e = Math.max(0, Math.min(1.05, (s.rpm - sp.idle) / (sp.red - sp.idle))) * (s.misfire > 0 ? .3 : 1);
      }
      return orig.call(this, on, e, kind);
    };
    w._fw = true; Qs.engine = w;
  }

  function playerCar() { const d = window.__kitDbg; return d ? d.car : null; }
  let UP, FWD, RIGHT, COM;
  function install() {
    const V = window.__kitV, B = window.__kitB;
    if (!V || !B || !B.scene) return false;
    let xl, specs, HS, IC;
    try { xl = V.xl; specs = V.specs; HS = V.HS; IC = V.IC; } catch (e) { return false; }
    // vérifie qu'on a bien les bons objets (noms minifiés)
    const ok = typeof xl === 'function' && xl.prototype.bikeStep && xl.prototype.detectImpact && specs && specs.kia && specs.kia.wheelRadius && HS && HS.peakSlip && IC && IC.refill !== undefined && V.Ce && V.Ce.RotationAxis && V.mo && V.ca;
    if (!ok) { stats.err = 'kit internals mismatch'; console.warn('fusion drive: internes du kit introuvables, conduite d\'origine gardée'); return true; }
    K = { xl, specs, HS, IC, Qs: V.Qs, Vs: V.Vs, Ce: V.Ce, mo: V.mo, ca: V.ca, S: B.S, B };
    UP = new B.S(0, 1, 0); FWD = new B.S(0, 0, 1); RIGHT = new B.S(1, 0, 0); COM = new B.S(0, .42, 0);
    const P = xl.prototype;
    P._fwOrigStep = P.step; P.step = makeStep(P.step);
    P._fwOrigBike = P.bikeStep; P.bikeStep = makeBikeStep();
    P._fwOrigImpact = P.impact; P.impact = makeImpact(P.impact);
    P._fwOrigRepair = P.repair; P.repair = makeRepair(P.repair);
    // vitesses max réelles (affichage, son, IA) dès maintenant
    for (const k of KEYS) if (specs[k]) specs[k].topSpeedKmh = R[k].limit || R[k].top;
    wrapSound();
    skidInit(B.scene);
    B.scene.onAfterRenderObservable.add(afterFrame);
    stats.patched = true;
    return true;
  }
  const iv = setInterval(() => { try { if (install()) clearInterval(iv); } catch (e) { stats.err = String(e); clearInterval(iv); console.warn('fusion drive', e); } }, 250);

  window.__fwDrive = {
    R, stats, get vehicles() { return [...all]; }, get debris() { return { live: DEB.list.length, made: DEB.n, parts: DEB.parts, wheels: DEB.wheels }; },
    info(car) { car = car || playerCar(); const s = car && car._fw; if (!s || !s.spec) return null; return { key: s.key, gear: s.gear, rpm: Math.round(s.rpm), kw: Math.round((s.pwOut || 0) / 100) / 10, dry: !!car._fwDry, tune: { tk: s.tk || 1, bk: s.bk || 1, gk: s.gk || 1, sk: s.sk || 1 }, kmh: Math.round(Math.abs(car.speed) * 3.6), cda: +s.cda.toFixed(3), final: +s.final.toFixed(2), engine: +s.engine.toFixed(2), damage: +car.damage.toFixed(2), pitch: +s.pitch.toFixed(3), lean: +(car.lean_ || 0).toFixed(3), acc: +s.acc.toFixed(2), skidding: !!s.skidding, toe: car.wheels.map(w => +(w.toe || 0).toFixed(3)) }; },
    torqueAt: (key, rpm) => torqueAt({ spec: R[key], pw: R[key].kw * 1000 }, rpm),
    // préparation de l'atelier : appliquée tout de suite si le véhicule roule déjà, sinon à sa mise en route
    tune(car, t) { if (!car) return null; car._fwTune = t ? Object.assign({}, t) : null; applyTune(car); const s = car._fw; return s && s.spec ? { tk: s.tk, bk: s.bk, gk: s.gk, sk: s.sk, kw: Math.round(s.pw / 100) / 10 } : null; },
  };
})();
