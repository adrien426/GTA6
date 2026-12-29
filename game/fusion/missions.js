/* Les missions de Marco (fusion/missions.js) : de vraies missions, comme dans un GTA.
   Marco tient l'Atelier CHROME, à Palm Key. Devant la porte de l'atelier, un cercle jaune (le M jaune sur la carte) :
   on s'y arrête à pied, F (ou le bouton d'action), et Marco propose une mission. Pendant la mission : l'objectif en bas
   de l'écran, le chrono, le GPS ; à la fin, MISSION RÉUSSIE (la récompense) ou MISSION ÉCHOUÉE (pourquoi), et l'on
   peut recommencer tout de suite. Chaque mission réussie débloque la suivante :
     1. Le colis               un colis fragile à chercher au fret de l'aéroport, à rapporter avant la fin du chrono
     2. Sprint de Palm Key     une course de rue contre trois pilotes, du pont de Palm Key jusqu'à l'aéroport
     3. Le voleur              la Ferrari d'un client est volée : la rattraper, la percuter jusqu'à ce qu'il la lâche
     4. Règlement de comptes   le gang du port (cinq hommes armés), puis semer la police
     5. Le gros coup           percer le coffre du Crédit Palm Key, remplir le sac, semer la police, revenir voir Marco
   La deuxième série s'ouvre après « Le colis » (chacune débloque la suivante) :
     6. Contre la montre       le superbike de Marco, de l'atelier au port de Port Ardent : l'or, l'argent ou le bronze
     7. La filature            suivre Tony depuis l'aéroport sans se faire repérer (ni trop près, ni trop loin)
     8. Import-export          voler la Concept garée devant le Grand Hôtel (l'alarme : la police), la livrer intacte
     9. Le fourgon             arrêter le fourgon de la banque avant qu'il arrive, prendre les sacs, semer la police
   Une mission réussie se rejoue (la moitié de la récompense ; le record de la course est gardé). Le téléphone a
   l'appli Missions (la liste, l'objectif en cours, abandonner) et Marco t'écrit quand il a du travail. */
(() => {
  'use strict';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const game = () => window.__game, dbg = () => window.__kitDbg, eco = () => window.__fwEco;
  const player = () => { const g = game(); return g && g.player; };
  const toast = s => { const g = game(); if (g && g.map && g.map.showToast) g.map.showToast(s); };
  const later = (ms, s) => setTimeout(() => toast(s), ms);
  const money = n => { const E = eco(); return E && E.money ? E.money(n) : Math.round(n) + ' $'; };
  const sound = k => { const E = eco(); try { if (E && E.sound) E.sound(k); } catch (e) {} };
  // (avec l'endroit : le message a « Y aller » pour le GPS)
  const phoneMsg = (t, at) => { const P = window.__fwPhone; try { if (P && P.msg) P.msg('marco', t, at); } catch (e) {} };
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const chrono = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  /* ------------------------------------------------ la sauvegarde ------------------------------ */
  const KEY = 'fw-missions';
  let S = {};
  try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; }
  S = Object.assign({ done: {}, best: {}, hello: 0 }, S);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* ------------------------------------------------ les lieux ---------------------------------- */
  // le cercle de Marco, devant la porte de l'atelier ; la place au bord du trottoir pour la voiture prêtée
  const MARCO = { x: 96, z: -130.2, r: 1.6 }, MARCO_AT = [96, -130.2, 'Atelier CHROME · Marco'];
  const CURB = { x: 106, z: -137.6, yaw: -Math.PI / 2 };          // côté atelier, voiture tournée vers l'ouest
  const CURBS = [[106, -137.6], [114, -137.6], [122, -137.6], [99, -137.6]];   // (si la place est prise : un peu plus loin)
  const DROP = { x: 96, z: -137.6, r: 4.2 };                      // le retour devant l'atelier (en voiture)
  // les voies (le milieu de la voie de droite) : route de Palm Key vers l'ouest, avenue vers le nord,
  // route de l'aéroport vers l'ouest, grande route vers l'ouest (le pont de Port Ardent)
  const PK = -140.25, AV = 1.9, AIR = 271.7, EW = 1.9, EW2 = 2.6;
  const FRET = { x: -205, z: AIR, r: 4.5 };                       // le fret de l'aéroport (au bout de la route)

  /* ------------------------------------------------ les tracés des pilotes --------------------- */
  // Un tracé : les angles arrondis (une courbe dans le carrefour), un point tous les 2 m, la longueur cumulée,
  // et la vitesse possible en chaque point (la courbure, puis de quoi freiner avant les virages).
  const DS = 2, A_LAT = 7.5, A_BRK = 6.5;
  function track(pts, cut) {
    const P = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1];
      const l1 = Math.hypot(bx - ax, bz - az), l2 = Math.hypot(cx - bx, cz - bz);
      const ux = (bx - ax) / l1, uz = (bz - az) / l1, vx = (cx - bx) / l2, vz = (cz - bz) / l2;
      if (ux * vx + uz * vz > 0.995) { P.push(pts[i]); continue; }
      const t = Math.min(cut || 10, 0.45 * l1, 0.45 * l2);
      const sx = bx - ux * t, sz = bz - uz * t, ex = bx + vx * t, ez = bz + vz * t, n = Math.max(5, Math.ceil(2 * t / 1.2));
      for (let k = 0; k <= n; k++) { const q = k / n, a = (1 - q) * (1 - q), b = 2 * (1 - q) * q, c = q * q; P.push([a * sx + b * bx + c * ex, a * sz + b * bz + c * ez]); }
    }
    P.push(pts[pts.length - 1]);
    // un point tous les DS mètres
    const X = [], Z = [];
    let acc = 0, want = 0;
    for (let i = 1; i < P.length; i++) {
      const [x0, z0] = P[i - 1], [x1, z1] = P[i], L = Math.hypot(x1 - x0, z1 - z0);
      while (want <= acc + L) { const u = L > 0 ? (want - acc) / L : 0; X.push(x0 + (x1 - x0) * u); Z.push(z0 + (z1 - z0) * u); want += DS; }
      acc += L;
    }
    const N = X.length, H = new Float32Array(N), V = new Float32Array(N);
    for (let k = 0; k < N; k++) { const a = Math.min(k, N - 2), b = a + 1; H[k] = Math.atan2(X[b] - X[a], Z[b] - Z[a]); }
    for (let k = 0; k < N; k++) {
      const a = Math.max(0, k - 3), b = Math.min(N - 1, k + 3), kap = Math.abs(wrap(H[b] - H[a])) / Math.max(DS, (b - a) * DS);
      V[k] = Math.min(90, Math.sqrt(A_LAT / Math.max(kap, 1e-4)));
    }
    for (let k = N - 2; k >= 0; k--) V[k] = Math.min(V[k], Math.sqrt(V[k + 1] * V[k + 1] + 2 * A_BRK * DS));
    return { X, Z, H, V, N, len: (N - 1) * DS };
  }
  // le point le plus proche (on cherche autour du dernier connu)
  function nearestK(tr, x, z, k0, back, fwd) {
    let best = k0, bd = 1e18;
    for (let k = Math.max(0, k0 - back); k < Math.min(tr.N, k0 + fwd); k++) { const dx = tr.X[k] - x, dz = tr.Z[k] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = k; } }
    return best;
  }

  /* ------------------------------------------------ les pilotes -------------------------------- */
  // Un pilote suit son tracé : il vise un point devant lui (plus loin quand il va vite), freine avant les virages,
  // double par la voie d'en face quand elle est libre (sinon il reste derrière), recule quand il est coincé, et
  // revient sur la route quand personne ne le voit s'il s'est perdu.
  function pilotNew(car, tr, o) {
    o = o || {};
    const p = { car, tr, k: nearestK(tr, car.position.x, car.position.z, 0, 0, tr.N), off: o.off || 0, offT: o.off || 0, merge: o.merge || 0,
      vmax: o.vmax || 30, kv: 1, hold: true, done: false, stuck: 0, rev: 0, lost: 0, wide: o.wide || (() => true), passing: 0, s: 0 };
    if (car) PIL.set(car, p);
    return p;
  }
  // le pilote d'une voiture (s'il en a un) : les autres pilotes voient sur quelle voie il va
  const PIL = new WeakMap();
  function pilotOf(q) { const p = PIL.get(q); return p && p.car === q && !p.done ? p : null; }
  // les bus de la ville (ce ne sont pas des voitures du kit) : des points d'obstacle [x, z, demi-longueur, demi-largeur, {vx, vz}]
  const extraObs = () => { const T = window.__fwTraffic; return (T && T.extra) || []; };
  function laneClear(p, lat, f0, f1, me, oncoming, far, noMirror) {
    const D = dbg(), tr = p.tr, k = p.k, tx = Math.sin(tr.H[k]), tz = Math.cos(tr.H[k]), nx = -tz, nz = tx;
    const g = player(), ahead = far || 90, vme = (me && me.speed) || 0;
    const list = D.vehicles.slice(); if (g && !D.car && g.alive) list.push({ position: g.position, speed: 0, yaw: 0, _ped: true });
    for (const o of extraObs()) { const t = o[4] || {}; list.push({ position: { x: o[0], z: o[1] }, vx: t.vx || 0, vz: t.vz || 0 }); }
    for (const q of list) {
      const p2 = q.position; if (!p2 || q === me) continue;
      const rx = p2.x - tr.X[k], rz = p2.z - tr.Z[k], f = rx * tx + rz * tz, l = rx * nx + rz * nz;
      // un autre pilote sur le même tracé compte aussi sur la voie où il s'en va (il vient de décider de doubler, lui aussi)
      const qp = pilotOf(q), lq = qp && qp.tr === tr ? qp.offT : null;
      if (Math.abs(l - lat) > 2.6 && (lq == null || Math.abs(lq - lat) > 2.6)) continue;
      if (f > f0 && f < f1) return false;
      const vq = typeof q.vx === 'number' ? q.vx * tx + q.vz * tz : typeof q.yaw === 'number' ? (q.speed || 0) * (Math.sin(q.yaw) * tx + Math.cos(q.yaw) * tz) : 0;
      if (oncoming && f >= f1 && f < f1 + ahead && vq < -1) return false;   // quelqu'un qui vient en face
      // dans le rétroviseur : quelqu'un arrive derrière, sur cette voie, bien plus vite que lui (il y serait dans moins de 3 s)
      if (!noMirror && f <= f0 && f > -90 && vq > vme + 1 && -f < (vq - vme) * 3) return false;
    }
    return true;
  }
  // personne ne regarde : le pilote se retrouve un peu plus loin sur son tracé (devant une voiture arrêtée en pleine voie,
  // une épave, ou revenu sur la route s'il s'est perdu) ; jamais sous les yeux du joueur, jamais sur une place prise
  function hop(p, ahead) {
    const car = p.car, tr = p.tr, D = dbg(), pl = D.car || player(), T = window.__fwTraffic;
    const k2 = Math.min(tr.N - 3, p.k + Math.ceil((ahead + 12) / DS)), x = tr.X[k2], z = tr.Z[k2];
    if (k2 <= p.k) return false;
    if (pl) {
      const d = Math.min(Math.hypot(pl.position.x - car.position.x, pl.position.z - car.position.z), Math.hypot(pl.position.x - x, pl.position.z - z));
      if (d < 45) return false;
      if (d < 160 && T && T.seen && (T.seen(car.position.x, 1, car.position.z) || T.seen(x, 1, z))) return false;
    }
    for (const q of D.vehicles) if (q !== car && q.position && Math.hypot(q.position.x - x, q.position.z - z) < 6) return false;
    for (const o of extraObs()) if (Math.hypot(o[0] - x, o[1] - z) < 7.5) return false;
    try { if (car.repair && (car.damage || 0) > 0.5) car.repair(); car.teleport(x, z, tr.H[k2]); } catch (e) { return false; }
    p.k = k2; p.s = k2 * DS; p.off = p.offT = 0; p.nud = 0; p.passing = 0; p.stuck = 0; p.rev = 0; p.lost = 0; p.waitB = 0; p.progS = p.s; p.progT = 0; p.yaw0 = null; p.hops = (p.hops || 0) + 1;
    return true;
  }
  function pilotStep(p, dt) {
    const car = p.car, D = dbg();
    if (!car || car.wrecked || D.car === car) return;
    const ai = car.ai || (car.ai = { throttle: 0, steer: 0, handbrake: false, up: false, down: false });
    const pos = car.position, tr = p.tr;
    p.k = nearestK(tr, pos.x, pos.z, p.k, 6, 40);
    p.s = p.k * DS;
    if (p.hold || p.park) { ai.throttle = 0; ai.steer = 0; ai.handbrake = true; p.yaw0 = null; return; }
    if (p.done) {
      // la ligne passée : il freine (sans bloquer les roues), tout droit dans l'axe de la fin du tracé, puis serre le frein à main
      const v0 = car.speed || 0;
      ai.steer = clamp(wrap(tr.H[tr.N - 1] - car.yaw) * 1.6, -0.6, 0.6); ai.throttle = v0 > 0.8 ? -0.75 : 0; ai.handbrake = v0 <= 0.8; ai.up = false; ai.down = false;
      p.yaw0 = null; return;
    }
    const v = car.speed || 0, yaw = car.yaw, k = p.k;
    // la voie visée : les pilotes qui partent sur l'autre voie rejoignent la bonne en douceur
    // (dès qu'il n'a personne à côté de lui : celui qui arrive derrière freinera, comme sur une vraie grille de départ)
    const myL0 = car.size ? car.size[2] / 2 : 2.2;
    // (et tout de suite si quelqu'un arrive en face sur cette voie)
    if (p.merge > 0 && (p.s > p.merge || (p.blk && p.blk.vq < -1)) && p.offT === p.off && laneClear(p, 0, -(myL0 + 2), myL0 + 3, car, false, 0, true)) { p.merge = 0; p.offT = 0; }
    // les voitures devant
    const tx = Math.sin(tr.H[k]), tz = Math.cos(tr.H[k]), nx = -tz, nz = tx;
    let vt = Math.min(p.vmax * p.kv, tr.V[Math.min(tr.N - 1, k + 2 + Math.round(Math.abs(v) * 0.15))]);
    let block = null, bv = 1e9;
    const g = player();
    const list = D.vehicles; const ped = g && g.alive && !D.car ? g.position : null;
    // on regarde assez loin pour pouvoir s'arrêter (≈ v² / 2a), le long du tracé (dans les virages aussi)
    const look = 18 + v * v / 8, myW = car.size ? car.size[0] / 2 : 0.95, myL = car.size ? car.size[2] / 2 : 2.2;
    const kMax = Math.min(tr.N - 1, k + Math.ceil(look / DS) + 2), myA = (pos.x - tr.X[k]) * tx + (pos.z - tr.Z[k]) * tz;
    // où la voiture est vraiment, en travers : elle suit sa voie visée avec un temps de retard (quand le pilote s'écarte, et
    // surtout quand il change de voie pour doubler, à grande vitesse)
    const myOff = -(pos.x - tr.X[k]) * tz + (pos.z - tr.Z[k]) * tx, av0 = Math.abs(v), NUD = 0.7;
    // hw, hl : les demi-largeur et demi-longueur de l'obstacle, qy son cap : on prend la place qu'il occupe vraiment sur la
    // route (un monster truck garé le long du trottoir, une voiture de travers après un choc, déborde sur la voie)
    let nudge = 0;
    const test = (px, pz, vx, vz, hw, hl, qy) => {
      if (Math.abs(px - pos.x) > look + 8 || Math.abs(pz - pos.z) > look + 8) return;
      // son point le plus proche sur notre tracé (devant nous) : sa distance le long du tracé, son écart en travers
      let kq = k, bd = 1e18;
      for (let j = Math.max(0, k - 3); j <= kMax; j++) { const ex = px - tr.X[j], ez = pz - tr.Z[j], d2 = ex * ex + ez * ez; if (d2 < bd) { bd = d2; kq = j; } }
      const qx = Math.sin(tr.H[kq]), qz = Math.cos(tr.H[kq]), ax = px - tr.X[kq], az = pz - tr.Z[kq];
      const f = (kq - k) * DS + ax * qx + az * qz - myA, l = -ax * qz + az * qx, vq = vx * qx + vz * qz;
      const d = typeof qy === 'number' ? qy - tr.H[kq] : 0, c = Math.abs(Math.cos(d)), sn = Math.abs(Math.sin(d));
      const eW = hw * c + hl * sn, eL = hl * c + hw * sn;                // ce qu'il occupe en travers et en long
      if (f - eL < -myL * 0.5 || f - eL > look) return;                  // (à côté de nous, pas devant : freiner n'y changerait rien)
      const gapL = Math.abs(l - p.off) - myW - eW;                        // le jour entre lui et nous, en travers (sur notre voie)
      if (gapL >= 0.35 - NUD) {
        // il nous frôle (un monster truck garé le long du trottoir) : on s'écarte un peu dans notre voie, sans en changer
        if (gapL < 0.9 && f - eL < 25 + av0 * 1.5) { const need = Math.min(NUD, 0.9 - gapL) * (l < p.off ? 1 : -1); if (Math.abs(need) > Math.abs(nudge)) nudge = need; }
        // tant que la voiture n'est pas vraiment passée à côté de lui, on ne lui fonce pas dedans
        if (Math.abs(l - myOff) - myW - eW >= 0.15 || f - eL - myL > 3 + av0 * 0.7) return;
      }
      const fe = Math.max(0, f - eL - myL);                               // l'espace libre jusqu'à lui
      if (vq > v - 0.5 && fe > 3) return;                                 // il roule plus vite que nous : pas gênant
      // on garde celui qui oblige à rouler le moins vite (pas le plus proche : une voiture collée à côté de nous, à
      // notre vitesse, ne doit pas cacher le bus plus lent juste devant)
      const va = Math.max(0, vq) + Math.sqrt(9 * Math.max(0, fe - 2.5));
      if (va < bv) { bv = va; block = { fe, vq, far: f + eL }; }
    };
    // et là où il sera quand on y arrivera : une voiture qui traverse au carrefour, qui déboîte, qui coupe la route
    // (on la voit déjà sur notre chemin, comme un vrai conducteur qui anticipe)
    const ahead2 = (px, pz, vx, vz, hw, hl, qy) => {
      test(px, pz, vx, vz, hw, hl, qy);
      const sq = Math.hypot(vx, vz); if (sq < 2) return;
      const dq = Math.hypot(px - pos.x, pz - pos.z); if (dq > 70) return;
      const t = Math.min(2.5, dq / Math.max(av0, 4));
      test(px + vx * t, pz + vz * t, vx, vz, hw, hl, qy);
    };
    for (const q of list) {
      if (q === car || !q.position || q.position.y > pos.y + 4) continue;
      const sz = q.size, bike = q.def && q.def.bike, sp = q.speed || 0, hasY = typeof q.yaw === 'number';
      ahead2(q.position.x, q.position.z, hasY ? sp * Math.sin(q.yaw) : 0, hasY ? sp * Math.cos(q.yaw) : 0,
        bike ? 0.45 : sz ? Math.max(0.8, sz[0] / 2) + 0.15 : 0.95, sz ? Math.max(1, sz[2] / 2) : 2.2, q.yaw);
    }
    for (const o of extraObs()) { const t = o[4] || {}; ahead2(o[0], o[1], t.vx || 0, t.vz || 0, o[3] || 1.3, o[2] || 2, (t.vx || t.vz) ? Math.atan2(t.vx || 0, t.vz || 0) : null); }   // les bus
    if (ped) test(ped.x, ped.z, 0, 0, 0.5, 0.5, null);
    if (block) {
      // derrière quelqu'un d'arrêté (une voiture garée en pleine voie, une épave, un bus à son arrêt) : on attend, puis on le contourne
      p.waitB = Math.abs(block.vq) < 0.6 && Math.abs(v) < 2 ? (p.waitB || 0) + dt : 0;
      // doubler : la voie d'en face libre (et personne qui arrive en face), sur une route assez large ; une voiture arrêtée,
      // on la contourne doucement même là où la route est étroite
      const still = p.waitB > 1.5;
      // jamais juste avant un virage serré : celui de devant va freiner (et lui aussi), il n'aurait pas la place de passer
      let corner = false;
      // (ni dans un virage, même pris lentement : la route tourne de plus de 20° dans la distance qu'il faut pour doubler)
      if (!still && p.off <= 1) { const kE = Math.min(tr.N - 1, k + Math.ceil((40 + av0 * 3) / DS)); for (let j = k; j <= kE; j++) if (tr.V[j] < Math.min(av0, p.vmax) * 0.75 || Math.abs(wrap(tr.H[j] - tr.H[k])) > 0.35) { corner = true; break; } }
      if (!corner && p.offT === p.off && p.passing <= 0 && (still || p.wide(tr.X[k], tr.Z[k]))) {
        const alt = p.off > 1 ? 0 : still && !p.wide(tr.X[k], tr.Z[k]) ? 3.2 : 3.8;
        // (on ne part doubler que depuis sa voie : encore à cheval sur deux voies, il finit d'abord de rejoindre la sienne ;
        // revenir dans sa voie, lui, se fait toujours)
        if (alt === 0 || Math.abs(myOff - p.off) < 1.5) {
          // (arrêté sur la voie d'en face, derrière une voiture garée : il se rabat, même si quelqu'un attend derrière lui
          // dans sa voie — celui-là est arrêté aussi, il le laisse passer)
          // (il lui suffit alors de la place pour sa voiture : face à quelqu'un d'arrêté sur la voie d'en face, il reprend la sienne)
          const back = alt === 0 && still, f0 = back ? -(myL + 3) : -8, f1 = back ? myL + 4 : block.far + 25;
          if (laneClear(p, alt, f0, f1, car, true, still ? 50 : 90)) { p.offT = alt; p.passing = still ? 4 : 2.5; }
        }
      }
      // la vitesse qui permet encore de s'arrêter derrière lui (freinage doux, 4,5 m/s²), à 2,5 m — aussi pendant qu'il
      // change de file pour le doubler : tant qu'il est encore derrière lui (même en partie), il ne lui rentre pas dedans
      vt = Math.min(vt, Math.max(0, block.vq) + Math.sqrt(9 * Math.max(0, block.fe - 2.5)));
      if (p.waitB > 9 && hop(p, block.far)) return;                       // toujours coincé, et personne ne regarde
    } else {
      p.waitB = 0;
      if (p.off > 1 && p.passing <= 0 && !p.merge && laneClear(p, 0, -7, 22, car, false)) p.offT = 0;   // on se rabat
    }
    p.blk = block; p.vt = vt;                                             // (pour les essais)
    p.passing -= dt;
    p.off += clamp(p.offT - p.off, -dt * 2.2, dt * 2.2);
    p.nud = (p.nud || 0) + clamp(nudge - (p.nud || 0), -dt * 1.2, dt * 1.2);
    // il n'avance plus (coincé contre quelque chose qu'il ne voit pas) : quand personne ne regarde, il se retrouve plus loin
    if (p.s > (p.progS || 0) + 3) { p.progS = p.s; p.progT = 0; } else p.progT = (p.progT || 0) + dt;
    if (p.progT > 10) { if (hop(p, 8)) return; p.progT = 8; }            // (sinon on réessaie dans 2 s)
    // le point visé
    const L = 6 + Math.abs(v) * 0.55, kt = Math.min(tr.N - 1, k + Math.max(1, Math.round(L / DS)));
    const htx = Math.sin(tr.H[kt]), htz = Math.cos(tr.H[kt]), offE = p.off + p.nud;
    const gx = tr.X[kt] - htz * offE, gz = tr.Z[kt] + htx * offE, dgx = gx - pos.x, dgz = gz - pos.z;
    const ang = wrap(Math.atan2(dgx, dgz) - yaw), Ld = Math.max(3, Math.hypot(dgx, dgz));
    // le volant : l'angle des roues qui mène au point visé, d'après l'empattement de la voiture (« poursuite pure ») ;
    // et un amortisseur : si la voiture tourne plus (ou moins) vite qu'il ne faut, il corrige tout de suite (sinon, en
    // sortie de virage, elle zigzague de plus en plus et part en tête-à-queue). Le jeu braque moins à grande vitesse
    // (0,6 rad divisés par 1 + v/16) : on en tient compte.
    const av = Math.abs(v), wb = car.def && car.def.wheelZ ? 2 * car.def.wheelZ : 2.6, kap = 2 * Math.sin(ang) / Ld;
    const yr = p.yaw0 == null || dt <= 0 ? 0 : wrap(yaw - p.yaw0) / dt; p.yaw0 = yaw;
    const dl = Math.atan(wb * kap) + (av > 3 ? 0.6 * wb * (av * kap - yr) / av : 0);
    let steer = clamp(dl * (1 + av / 16) / 0.6, -1, 1);
    if (Math.abs(ang) > 1.1 && vt > 4) vt = 4;
    // la fin du tracé
    if (k >= tr.N - 2) { p.done = true; return; }
    // l'accélérateur et le frein
    const dv = vt - v;
    let thr = dv > 0 ? Math.min(1, dv * 0.5 + 0.15) : Math.max(-1, dv * 0.6), hb = false;
    if (v < 1 && thr < 0) { thr = 0; hb = vt < 0.3; }
    // il dose l'accélérateur comme un vrai pilote : pas plein gaz les roues braquées (en sortie de virage, l'arrière
    // décrocherait), et il lève le pied quand la voiture glisse de côté
    if (thr > 0) {
      thr = Math.min(thr, 1 - 0.7 * Math.min(1, Math.abs(steer)));
      const cv = car.v, slide = cv ? Math.abs(cv.x * Math.cos(yaw) - cv.z * Math.sin(yaw)) : 0;
      if (av > 6 && slide > 1.2 + 0.08 * av) thr = Math.min(thr, 0.1);
    }
    // coincé contre un mur, une voiture : marche arrière un instant, en braquant de l'autre côté
    // (et nez à nez avec quelqu'un, encore sur la mauvaise voie : il recule un peu pour avoir la place de la quitter)
    const face = block && block.fe < 2 && Math.abs(myOff - (p.off + (p.nud || 0))) > 1.5;
    if ((vt > 2.5 || face) && Math.abs(v) < 0.6 && p.rev <= 0) p.stuck += dt; else p.stuck = Math.max(0, p.stuck - dt * 0.5);
    if (p.stuck > 2.2) { p.stuck = 0; p.rev = 1.4; }
    if (p.rev > 0) { p.rev -= dt; thr = v > -3 ? -1 : 0; hb = false; steer = -steer; }   // (en marche arrière, doucement)
    ai.throttle = thr; ai.steer = steer; ai.handbrake = hb; ai.up = false; ai.down = false;
    // perdu loin du tracé (ou retourné) et personne ne regarde : on le remet sur la route
    const lat = Math.hypot(pos.x - tr.X[k], pos.z - tr.Z[k]);
    if (lat > 12 || (Math.abs(v) < 0.5 && vt > 3)) p.lost += dt; else p.lost = Math.max(0, p.lost - dt);
    if (p.lost > 7) { hop(p, 0); p.lost = 0; }
  }

  /* ------------------------------------------------ l'écran : objectif, chrono, grand titre ---- */
  const CSS = '#mis-hud{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);max-width:min(620px,92vw);padding:8px 18px 9px;border-radius:12px;background:#0b0f12de;color:#fff;font:700 15px/1.3 system-ui,sans-serif;text-align:center;pointer-events:none;z-index:4;box-shadow:0 4px 18px #0009;border-top:3px solid #ffc107}' +
    '#mis-hud[hidden]{display:none}#mis-hud b{display:block;color:#ffc107;font:900 11.5px system-ui,sans-serif;letter-spacing:1.6px;text-transform:uppercase;margin-bottom:2px}' +
    '#mis-hud span{display:block}#mis-hud small{display:block;margin-top:3px;font:800 14px ui-monospace,Menlo,Consolas,monospace;color:#ffe082}#mis-hud small:empty{display:none}#mis-hud small.late{color:#ff7043}' +
    '#mis-big{position:absolute;left:0;right:0;top:38%;text-align:center;pointer-events:none;z-index:6;opacity:0;transition:opacity .35s}#mis-big.on{opacity:1}' +
    '#mis-big b{display:block;font:900 46px/1.1 system-ui,sans-serif;letter-spacing:2px;color:#ffc107;text-shadow:0 3px 0 #000,0 0 28px #000d;text-transform:uppercase}#mis-big.fail b{color:#ef5350}#mis-big.count b{font-size:84px;color:#fff}' +
    '#mis-big small{display:block;margin-top:6px;font:800 21px/1.3 system-ui,sans-serif;color:#fff;text-shadow:0 2px 0 #000,0 0 14px #000;padding:0 16px}' +
    '@media (pointer:coarse) and (orientation:landscape){#mis-hud{bottom:6px;max-width:42vw;padding:6px 12px;font-size:12.5px}#mis-hud small{font-size:12px}}' +
    '@media (pointer:coarse) and (orientation:portrait){#mis-hud{top:200px;bottom:auto;max-width:94vw;font-size:13px}#mis-hud small{font-size:12.5px}#mis-big b{font-size:32px}#mis-big.count b{font-size:64px}#mis-big small{font-size:16px}}';
  const UI = { el: null, obj: '', sub: '', late: false, big: null, bigT: 0 };
  function uiMake() {
    if (UI.el) return true;
    const host = document.getElementById('hud') || document.body; if (!host) return false;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    UI.el = document.createElement('div'); UI.el.id = 'mis-hud'; UI.el.hidden = true;
    UI.el.innerHTML = '<b></b><span></span><small></small>';
    host.appendChild(UI.el);
    UI.big = document.createElement('div'); UI.big.id = 'mis-big'; UI.big.innerHTML = '<b></b><small></small>';
    host.appendChild(UI.big);
    return true;
  }
  function uiSet(title, obj, sub, late) {
    if (!uiMake()) return;
    if (title == null) { UI.el.hidden = true; return; }
    UI.el.hidden = false;
    const [t, o, s] = UI.el.children;
    if (t.textContent !== title) t.textContent = title;
    if (o.textContent !== obj) o.textContent = obj;
    if (s.textContent !== (sub || '')) s.textContent = sub || '';
    s.classList.toggle('late', !!late);
  }
  function big(title, sub, kind, sec) {
    if (!uiMake()) return;
    UI.big.className = (kind || '') + ' on';
    UI.big.children[0].textContent = title; UI.big.children[1].textContent = sub || '';
    UI.bigT = sec || 4;
  }

  /* ------------------------------------------------ les repères 3D (cercles jaunes) ------------ */
  let B = null, MAT = null;
  function mats() {
    if (MAT) return MAT;
    const sc = B.scene, mk = (n, r, g, b, a) => { const m = new B.ms('fwBeamMis' + n, sc); m.diffuseColor = new B.Ie(r, g, b); m.emissiveColor = new B.Ie(r, g, b); m.specularColor = new B.Ie(0, 0, 0); m.disableLighting = true; m.alpha = a; m.backFaceCulling = false; return m; };
    MAT = { y: mk('Y', 1, 0.78, 0.1, 0.6), yb: mk('YB', 1, 0.78, 0.1, 0.16), c: mk('C', 0.25, 0.75, 1, 0.55), cb: mk('CB', 0.25, 0.75, 1, 0.14), r: mk('R', 1, 0.3, 0.22, 0.6), rb: mk('RB', 1, 0.3, 0.22, 0.16) };
    return MAT;
  }
  function groundY(x, z) {
    try {
      const pe = B.scene.getPhysicsEngine && B.scene.getPhysicsEngine();
      const r = pe && pe.raycast ? pe.raycast(new B.S(x, 12, z), new B.S(x, -8, z)) : null;
      if (r && r.hasHit) return r.hitPointWorld.y;
    } catch (e) {}
    return 0;
  }
  const MARKS = new Set();
  function mark(x, z, r, color, h) {
    const m = mats(), sc = B.scene, root = new B.Li('fwBeamMisRoot', sc);
    const disc = B.yi.CreateCylinder('fwBeamMisDisc', { diameter: r * 2, height: 0.1, tessellation: 36 }, sc);
    const beam = B.yi.CreateCylinder('fwBeamMisBeam', { diameterTop: r * 1.7, diameterBottom: r * 2, height: h || 2.6, tessellation: 30, cap: 0 }, sc);
    disc.material = m[color || 'y']; beam.material = m[(color || 'y') + 'b'];
    disc.parent = beam.parent = root; disc.position.y = 0.07; beam.position.y = (h || 2.6) / 2 + 0.02;
    for (const q of [disc, beam]) { q.isPickable = false; q.receiveShadows = false; q.alwaysSelectAsActiveMesh = false; }
    const o = {
      root, disc, beam, x, z, r,
      at(x2, z2) { o.x = x2; o.z = z2; root.position.set(x2, groundY(x2, z2), z2); },
      show(v) { root.setEnabled(!!v); },
      dispose() { MARKS.delete(o); try { root.dispose(false, false); } catch (e) {} },
    };
    o.at(x, z);
    MARKS.add(o);
    return o;
  }
  // (comme les repères des jeux : pas dans le calcul de l'ombrage ambiant)
  let gbDone = null;
  function gbHook() {
    const sc = B.scene, gb = sc.geometryBufferRenderer || sc._geometryBufferRenderer;
    if (!gb || gbDone === gb) return;
    const rt = gb.getGBuffer && gb.getGBuffer(); if (!rt) return;
    rt.onBeforeBindObservable.add(() => { for (const m of MARKS) m.disc.isVisible = m.beam.isVisible = false; });
    rt.onAfterUnbindObservable.add(() => { for (const m of MARKS) m.disc.isVisible = m.beam.isVisible = true; });
    gbDone = gb;
  }
  function showMark(m, v) { if (!m) return; m.on = !!v; m.show(v); }

  /* ------------------------------------------------ la carte : le M de Marco, la cible ---------- */
  const ICON_M = { x: MARCO.x, z: MARCO.z, label: 'M', color: '#ffc107', name: 'Marco · missions' };
  const ICON_T = { x: 0, z: 0, label: '!', color: '#ffc107', name: 'Objectif' };
  function icons() { return B && B.ar && Array.isArray(B.ar.icons) ? B.ar.icons : null; }
  function iconSet(ic, on) { const L = icons(); if (!L) return; const i = L.indexOf(ic); if (on && i < 0) L.push(ic); else if (!on && i >= 0) L.splice(i, 1); }
  function target(x, z) { if (x == null) { iconSet(ICON_T, false); return; } ICON_T.x = x; ICON_T.z = z; iconSet(ICON_T, true); }
  let gpsAt = null, gpsT = 0;
  function gps(x, z) {
    const M = window.__fwMap;
    try {
      // (le GPS a été effacé ou changé entre-temps : ce n'est plus le nôtre)
      if (gpsAt && (!M || !M.waypoint || Math.hypot(M.waypoint.x - gpsAt.x, M.waypoint.z - gpsAt.z) > 0.5)) gpsAt = null;
      if (x == null) { if (gpsAt && M) M.setWaypoint(null); gpsAt = null; return; }
      const now = performance.now();
      if (gpsAt && (Math.hypot(gpsAt.x - x, gpsAt.z - z) < 6 || (now < gpsT && Math.hypot(gpsAt.x - x, gpsAt.z - z) < 40))) return;
      gpsAt = { x, z }; gpsT = now + 500; if (M) M.setWaypoint({ x, z });
    } catch (e) {}
  }

  /* ------------------------------------------------ les véhicules de mission ------------------- */
  // (les voitures prêtées, les pilotes : elles s'en vont quand tu n'es plus dedans et que tu es loin)
  const RET = [];
  async function spawnCar(r, key, x, z, yaw) {
    const K = window.__kitV, D = dbg();
    if (!K || !K.xl || !D) throw new Error('véhicules pas prêts');
    const car = await K.xl.create(B.scene, B.shadow, key, x, z, yaw);
    car.onCrash = dv => { if (D.car === car) { const a = D.cam; if (a) a.shake = Math.max(a.shake || 0, Math.min(1, dv / 15)); const g = player(); if (dv > 8 && g && g.crashHurt) g.crashHurt((dv - 8) * 4); } };
    car.onExplode = () => { const g = player(); if (D.car === car && window.__press) { window.__press('KeyF'); if (g && g.crashHurt) g.crashHurt(150); } };
    car._fwSeen = true; car._fwMis = true;
    D.vehicles.push(car);
    const E = eco(); try { if (E && E.fillUp) E.fillUp(car); } catch (e) {}
    if (R !== r || r.over) { retire(car); return null; }
    r.cars.push(car);
    return car;
  }
  // une place libre pour poser une voiture : la voiture d'une mission précédente qui y est encore s'en va, une voiture
  // de la circulation repart ailleurs (si tu ne la regardes pas) ; sinon la place est prise
  function clearSpot(x, z, rad) {
    const D = dbg(); if (!D) return true;
    for (const v of D.vehicles.slice()) {
      if (!v.position || Math.hypot(v.position.x - x, v.position.z - z) > (rad || 5)) continue;
      if (v === D.car) return false;
      const i = RET.indexOf(v);
      if (i >= 0) { RET.splice(i, 1); drop(v); continue; }
      const T = window.__fwTraffic;
      if (v._fwTraffic && T && T.recycleCar && T.recycleCar(v)) continue;
      return false;
    }
    const g = player();
    return !(g && !D.car && Math.hypot(g.position.x - x, g.position.z - z) < 2.6);
  }
  async function freeSpot(r, list, rad) {
    for (let t = 0; t < 6; t++) {
      for (const at of list) if (clearSpot(at[0], at[1], rad)) return at;
      await new Promise(res => setTimeout(res, 700));
      if (R !== r || r.over) return null;
    }
    return list[0];
  }
  function retire(car) { if (!car) return; car.ai = { throttle: 0, steer: 0, handbrake: true, up: false, down: false }; if (RET.indexOf(car) < 0) RET.push(car); }
  function drop(car) {
    const D = dbg(), i = D ? D.vehicles.indexOf(car) : -1; if (i >= 0) D.vehicles.splice(i, 1);
    try { car.ai = null; (car.chassis || car.root).dispose(); } catch (e) { console.warn('fusion missions: voiture', e); }
  }
  function retireTick(pos) {
    const D = dbg(); if (!D) return;
    for (let i = RET.length - 1; i >= 0; i--) {
      const c = RET[i];
      if (D.car === c || c.wrecked) { if (c.wrecked) RET.splice(i, 1); continue; }   // (l'épave reste, comme les autres)
      if (Math.hypot(c.position.x - pos.x, c.position.z - pos.z) < 90) continue;
      RET.splice(i, 1); drop(c);
    }
  }

  /* ------------------------------------------------ le gang du port ---------------------------- */
  const GANG = { pool: [], loading: false };
  async function gangster(model, gun) {
    const K = window.__kitNPC, g = game();
    const n = await K.wm.create(K.scene, K.shadow, 'models/characters/' + model + '.glb', 'cop', 106, -36);
    n.sport = true; n._fwMis = true;
    const def = (window.__weapons || []).find(w => w.id === gun);
    if (def) { try { const gn = await K.O0(K.scene, K.shadow, def); if (n.gun && n.gun.holder) n.gun.holder.dispose(); n.gun = gn; } catch (e) { console.warn('fusion missions: arme', e); } }
    g.npcs.push(n); K.CT.push(n);
    n.offDuty();
    return n;
  }
  const upN = n => n && n.alive && !n.downed && n.state !== 'off';

  /* ------------------------------------------------ la mission en cours ------------------------- */
  let R = null;
  const HIT = { arrested: false };
  // la circulation continue de rouler autour des pilotes, même loin du joueur (sinon, loin de lui, elle s'arrête sur place)
  try {
    const T = window.__fwTraffic;
    if (T && T.addFocus) T.addFocus(() => {
      if (!R || R.over) return null;
      const out = [];
      for (const p of (R.ai || []).concat(R.p ? [R.p] : [])) if (p && p.car && !p.done && !p.hold) out.push([p.car.position.x, p.car.position.z]);
      return out;
    });
  } catch (e) { console.warn('fusion missions: circulation', e); }
  function ctxCar() { const D = dbg(); return D && D.car; }
  function inMarker(x, z, m, slow) {
    const D = dbg(), c = D && D.car;
    const d = Math.hypot(x - m.x, z - m.z);
    if (d > m.r + (c ? 1.2 : 0.4)) return false;
    return !slow || !c || Math.abs(c.speed || 0) < slow;
  }

  // contre la montre : la ligne de départ devant l'atelier, la route de Palm Key vers l'ouest, l'avenue vers le nord,
  // la grande route vers l'ouest, le grand pont, l'arrivée au port de Port Ardent ; les temps des médailles (secondes)
  const CHRONO = { pts: [[78, PK], [AV, PK], [AV, EW], [-286, EW], [-300, EW2], [-640, EW2]], or: 38, argent: 46, bronze: 58 };
  // Tony (la filature) : sa berline devant le fret de l'aéroport (la voie vers l'est), puis l'avenue vers le sud et la
  // route de Palm Key vers l'est, jusqu'au Diner du Sud
  const TONY = { spots: [[-196, 268.3], [-186, 268.3], [-204, 268.3]], pts: [[-AV, 268.3], [-AV, -146.75], [52, -146.75]] };
  // la Concept, le long du trottoir devant le Grand Hôtel (côté sud de la grande route, tournée vers l'est)
  const HOTEL = { spots: [[-268, -4.8], [-278, -4.8], [-258, -4.8]] };
  // le fourgon : de Port Ardent, le grand pont, la grande route vers l'est, l'avenue vers le sud, la route de Palm Key
  // vers l'est, jusqu'au Crédit Palm Key ; ce qu'il transporte
  const VAN = { spots: [[-610, -EW2], [-596, -EW2], [-624, -EW2]], pts: [[-300, -EW2], [-286, -EW], [-AV, -EW], [-AV, -146.75], [44, -146.75]], loot: 25000 };

  const MIS = [
    /* ---------------------------------------------------------------- 1. le colis ---------- */
    {
      id: 'colis', title: 'Le colis', reward: 500, time: 180,
      pitch: 'Un colis fragile, au fret de l’aéroport, à rapporter ici en 3 minutes',
      brief: 'Marco : « Un client attend une pièce rare qui arrive par avion. Prends ma Muscle, devant l’atelier, va au fret de l’aéroport chercher le colis et rapporte-le ici. 3 minutes, pas une de plus. Et doucement dans les virages : c’est fragile ! »',
      async start(r) {
        const at = await freeSpot(r, CURBS); if (!at) return;
        r.car = await spawnCar(r, 'muscle', at[0], at[1], CURB.yaw);
        if (R !== r || r.over) return;
        r.pick = mark(FRET.x, FRET.z, FRET.r, 'y', 3); showMark(r.pick, false);
        r.drop = mark(DROP.x, DROP.z, DROP.r, 'y', 3); showMark(r.drop, false);
        r.box = boxMesh(FRET.x - 3.6, FRET.z + 2.6);
        r.step = 0;
      },
      tick(r, dt, pos) {
        const c = ctxCar(), dmgMax = 0.6;
        r.left -= dt;
        if (r.left <= 0) return fail(r.step < 2 ? 'Trop tard : le fret de l’aéroport a fermé' : 'Trop tard : le client est parti sans sa pièce');
        if (r.step === 0) {
          if (c) { r.step = 1; r.v = c; sound('cp'); }
          else { objective('Monte dans la Muscle de Marco, devant l’atelier', r.car); return; }
        }
        if (r.step === 1) {
          showMark(r.pick, true); objective('Va chercher le colis au fret de l’aéroport', r.pick);
          if (inMarker(pos.x, pos.z, r.pick, 4)) {
            if (!c) { hint('Il faut un véhicule pour charger le colis'); return; }
            r.step = 2; r.v = c; r.d0 = c.damage || 0; showMark(r.pick, false); if (r.box) { r.box.dispose(); r.box = null; }
            sound('cp'); toast('📦 Colis chargé · rapporte-le à l’atelier CHROME, sans casse !');
          }
          return;
        }
        if (r.step === 2) {
          const k = clamp(1 - Math.max(0, (r.v.damage || 0) - r.d0) / dmgMax, 0, 1);
          r.extra = '📦 ' + Math.round(k * 100) + ' %';
          if (k <= 0 || r.v.wrecked) return fail('Le colis est cassé');
          if (c && c !== r.v) { r.v = c; r.d0 = Math.max(0, (c.damage || 0) - (1 - k) * dmgMax); }       // (tu changes de voiture : le colis te suit)
          showMark(r.drop, true); objective('Rapporte le colis à l’atelier CHROME', r.drop);
          if (inMarker(pos.x, pos.z, r.drop, 4)) {
            const bonus = Math.round(k * 150);
            return pass(bonus > 0 ? 'Colis livré intact à ' + Math.round(k * 100) + ' % · bonus ' + money(bonus) : 'Colis livré', bonus);
          }
        }
      },
      cleanup(r) { if (r.box) r.box.dispose(); },
    },
    /* ---------------------------------------------------------------- 2. la course ---------- */
    {
      id: 'sprint', title: 'Sprint de Palm Key', reward: 1500, race: true,
      pitch: 'Course de rue contre trois pilotes : du pont de Palm Key jusqu’à l’aéroport',
      brief: 'Marco : « Des pilotes du coin se croient les plus rapides de Palm Key. Rejoins-les sur la grille, juste après le pont, et montre-leur. Arrivée sur la route de l’aéroport. Prends ma Sport si tu veux. Gagner rapporte 1 500 $, deuxième 600 $, troisième 250 $. »',
      async start(r) {
        r.tr = track([[384, PK], [AV, PK], [AV, AIR], [-178, AIR]], 11);
        const gr = [[368, PK, 0], [368, PK - 6.5, 6.5], [378, PK, 0]];                     // la grille (x, z, voie)
        r.slot = { x: 378, z: PK - 6.5 };
        const at = await freeSpot(r, CURBS); if (!at) return;
        r.car = await spawnCar(r, 'sport', at[0], at[1], CURB.yaw);
        if (R !== r || r.over) return;
        r.ai = [];
        const keys = ['ferrari', 'nsx', 'muscle'], names = ['Rico', 'Jade', 'Vlad'], vmax = [43, 41, 39];
        for (let i = 0; i < 3; i++) {
          const [x, z, off] = gr[i];
          if (!(await freeSpot(r, [[x, z]], 4.5))) return;
          const c = await spawnCar(r, keys[i], x, z, -Math.PI / 2); if (!c || R !== r || r.over) return;
          const p = pilotNew(c, r.tr, { off, merge: off ? 60 : 0, vmax: vmax[i], wide: (x2, z2) => !(z2 > 262 && x2 < 8 && x2 > -50) });
          p.name = names[i]; r.ai.push(p);
        }
        // les points de passage : tous les 110 m environ, l'arrivée au bout
        r.cps = [];
        const n = Math.round(r.tr.len / 110);
        for (let i = 1; i <= n; i++) { const k = Math.round((r.tr.N - 1) * i / n), x = r.tr.X[k], z = r.tr.Z[k]; r.cps.push({ k, x, z, r: 8 }); }
        r.cpM = mark(r.cps[0].x, r.cps[0].z, 7.5, 'c', 6); r.cpN = mark(r.cps[1].x, r.cps[1].z, 5, 'c', 3);
        showMark(r.cpM, false); showMark(r.cpN, false);
        r.gridM = mark(r.slot.x, r.slot.z, 2.4, 'y', 2.4);
        r.cp = 0; r.step = 0; r.race = 0; r.fin = [];
      },
      tick(r, dt, pos) {
        const c = ctxCar(), D = dbg();
        for (const p of r.ai) pilotStep(p, dt);
        if (r.step === 0) {                                                     // rejoindre la grille en voiture
          objective(c ? 'Va sur la grille de départ, juste après le pont de Palm Key' : 'Monte dans une voiture (la Sport de Marco t’attend devant l’atelier)', c ? r.gridM : r.car);
          if (c && Math.hypot(c.position.x - r.slot.x, c.position.z - r.slot.z) < 3 && Math.abs(c.speed || 0) < 2.5) {
            r.step = 1; r.cd = 3; r.v = c; showMark(r.gridM, false); sound('count'); big('3', '', 'count', 1.1);
            try { c.teleport(r.slot.x, r.slot.z, -Math.PI / 2); } catch (e) {}
          }
          return;
        }
        if (r.step === 1) {                                                     // 3, 2, 1… partez !
          objective('Prépare-toi…', null);
          const before = Math.ceil(r.cd); r.cd -= dt; const now = Math.ceil(r.cd);
          if (c === r.v && Math.hypot(c.position.x - r.slot.x, c.position.z - r.slot.z) > 1.2) { try { c.teleport(r.slot.x, r.slot.z, -Math.PI / 2); } catch (e) {} }
          if (now !== before && now > 0) { sound('count'); big(String(now), '', 'count', 1.1); }
          if (r.cd <= 0) {
            r.step = 2; r.t = 0; sound('go'); big('Partez !', '', 'count', 1.2);
            for (const p of r.ai) p.hold = false;
            showMark(r.cpM, true); showMark(r.cpN, true);
          }
          return;
        }
        // la course
        r.t += dt;
        const pc = c || player(); if (!pc) return;
        if (r.v && r.v.wrecked && (!c || c === r.v)) return fail('Ta voiture est détruite');
        const cp = r.cps[r.cp];
        if (Math.hypot(pos.x - cp.x, pos.z - cp.z) < cp.r + 1.5) {
          r.cp++; sound('cp');
          if (r.cp >= r.cps.length) return raceEnd(r);
          const a = r.cps[r.cp], b2 = r.cps[r.cp + 1];
          r.cpM.at(a.x, a.z); if (b2) { r.cpN.at(b2.x, b2.z); showMark(r.cpN, true); } else showMark(r.cpN, false);
        }
        // les pilotes qui finissent ; l'élastique (pas trop loin devant, pas trop loin derrière)
        const myK = r.cp === 0 ? 0 : r.cps[r.cp - 1].k, kme = Math.max(myK, Math.min(nearestK(r.tr, pos.x, pos.z, myK, 0, 80), r.cps[r.cp].k));
        for (const p of r.ai) {
          if (p.done && r.fin.indexOf(p) < 0) { r.fin.push(p); toast('🏁 ' + p.name + ' a passé la ligne'); }
          const gap = (p.k - kme) * DS;
          p.kv = gap > 120 ? 0.8 : gap > 60 ? 0.9 : gap < -120 ? 1.18 : gap < -50 ? 1.08 : 1;
        }
        const pos1 = 1 + r.ai.filter(p => r.fin.indexOf(p) >= 0 || p.k > kme).length;
        r.place = pos1;
        r.extra = 'Position ' + pos1 + ' / 4 · point ' + r.cp + ' / ' + r.cps.length + ' · ⏱ ' + chrono(r.t);
        objective(r.cp === r.cps.length - 1 ? 'Dernière ligne droite : l’arrivée !' : 'Passe par les points bleus', r.cpM);
        if (Math.hypot(pos.x - cp.x, pos.z - cp.z) > 420) return fail('Tu as quitté la course');
        if (r.fin.length >= 3 && r.t > 5) { r.lastT = (r.lastT || 0) + dt; if (r.lastT > 25) return fail('Tous les pilotes ont fini : tu es dernier'); }
      },
      cleanup(r) { for (const p of r.ai || []) { p.done = true; if (p.car) p.car.ai = { throttle: 0, steer: 0, handbrake: true, up: false, down: false }; } },
    },
    /* ---------------------------------------------------------------- 3. le voleur ---------- */
    {
      id: 'voleur', title: 'Le voleur', reward: 1200,
      pitch: 'Rattraper la Ferrari volée, la percuter jusqu’à ce qu’il la lâche, la ramener',
      brief: 'Marco : « On vient de me voler la Ferrari d’un client, là, devant l’atelier ! Il file vers le pont de Port Ardent. Prends la Muscle, rattrape-le et rentre-lui dedans jusqu’à ce qu’il lâche la voiture. Puis ramène-la ici… en un seul morceau ! »',
      async start(r) {
        const at = await freeSpot(r, CURBS); if (!at) return;
        r.car = await spawnCar(r, 'muscle', at[0], at[1], CURB.yaw);
        if (R !== r || r.over) return;
        const fat = await freeSpot(r, [[76, PK + 2.8], [68, PK + 2.8], [84, PK + 2.8]]); if (!fat) return;
        const fx = fat[0], fz = fat[1];
        r.f = await spawnCar(r, 'ferrari', fx, fz, -Math.PI / 2); if (!r.f || R !== r || r.over) return;
        r.tr = track([[fx, fz], [fx - 22, PK], [AV, PK], [AV, EW], [-286, EW], [-300, EW2], [-720, EW2]], 9);
        r.p = pilotNew(r.f, r.tr, { vmax: 26, wide: (x2, z2) => !(x2 < -390 && x2 > -570) });
        r.p.hold = true; r.t0 = 2.5; r.step = 0;
        r.dmg0 = r.f.damage || 0;
        toast('🚨 Hé ! La Ferrari du client ! Il démarre !');
      },
      tick(r, dt, pos) {
        const c = ctxCar(), f = r.f; if (!f) return;
        if (f.wrecked) return fail('La Ferrari est détruite');
        pilotStep(r.p, dt);
        if (r.step === 0) {
          if ((r.t0 -= dt) <= 0) r.p.hold = false;
          const d = Math.hypot(f.position.x - pos.x, f.position.z - pos.z);
          // l'élastique : il t'attend un peu si tu es loin, il fonce si tu es collé à lui
          r.p.vmax = d > 150 ? 15 : d > 90 ? 20 : d < 30 ? 31 : 26;
          const k = clamp(1 - Math.max(0, (f.damage || 0) - r.dmg0) / 0.5, 0, 1);
          r.extra = '🚗 Ferrari : ' + Math.round(k * 100) + ' % · ' + Math.round(d) + ' m';
          objective(c ? 'Rattrape la Ferrari et percute-la jusqu’à ce qu’il la lâche' : 'Monte dans la Muscle et poursuis la Ferrari', f);
          if (k <= 0 || (r.p.stuckLong = (Math.abs(f.speed || 0) < 0.6 && d < 14 && !r.p.hold ? (r.p.stuckLong || 0) + dt : 0)) > 6) {
            r.step = 1; r.p.done = true; r.p.park = true; f.ai = { throttle: 0, steer: 0, handbrake: true, up: false, down: false };
            sound('cp'); toast('🏃 Le voleur saute de la Ferrari et s’enfuit à pied !');
            return;
          }
          if (f.position.x < -600) return fail('Il a passé le pont de Port Ardent : il t’a échappé');
          if (d > 380) return fail('Tu l’as perdu de vue');
          return;
        }
        if (r.step === 1) {
          r.extra = '🚗 Ferrari : ' + Math.round(clamp(1 - (f.damage || 0), 0, 1) * 100) + ' %';
          if (c === f) { r.step = 2; f.ai = null; sound('cp'); }
          else { objective('Récupère la Ferrari', f); return; }
        }
        if (r.step === 2) {
          r.extra = '🚗 Ferrari : ' + Math.round(clamp(1 - (f.damage || 0), 0, 1) * 100) + ' %';
          if (!r.drop) r.drop = mark(DROP.x, DROP.z, DROP.r, 'y', 3);
          objective(c === f ? 'Ramène la Ferrari à l’atelier CHROME' : 'Remonte dans la Ferrari', c === f ? r.drop : f);
          if (c === f && inMarker(pos.x, pos.z, r.drop, 4)) return pass('Ferrari rendue à son propriétaire');
        }
      },
    },
    /* ---------------------------------------------------------------- 4. le gang du port ---- */
    {
      id: 'gang', title: 'Règlement de comptes', reward: 2000,
      pitch: 'Le gang du port : cinq hommes armés, puis semer la police',
      brief: 'Marco : « Les gars du port me rackettent. Ils traînent sur le quai de la marina, à côté des bateaux. Va leur faire passer l’envie. Ils sont cinq, et armés : je te donne un gilet pare-balles et un pistolet si tu n’as rien. Après, la police va débarquer : sème-la. »',
      async start(r) {
        const g = player(), W = window.__weapons || [];
        try {
          g.giveArmour('vest');
          if (!W.some(w => w.model && !w.melee && g.owned && g.owned.has(w.id) && w.id !== 'fists')) { g.giveWeapon('pistol'); toast('🔫 Marco te donne un pistolet'); }
        } catch (e) {}
        const SPOTS = GANG_AT;
        // (de vrais personnages du jeu : le chef en costume, un marin du port, deux gars du coin, un cagoulé)
        const look = [['pnj_agent', 'pistol'], ['navy', 'smg'], ['james', 'pistol'], ['ninja', 'shotgun'], ['adam', 'glock']];
        GANG.loading = true;
        try { while (GANG.pool.length < 5) GANG.pool.push(await gangster(look[GANG.pool.length][0], look[GANG.pool.length][1])); }
        finally { GANG.loading = false; }
        if (R !== r || r.over) return;
        r.gang = GANG.pool.slice(0, 5);
        // ils traînent sur le quai, sans bouger (jusqu'à ce qu'ils te repèrent)
        r.gang.forEach((n, i) => { n.maxHealth = 70; n.health = 70; n.onDuty(new B.S(SPOTS[i][0], 0, SPOTS[i][1]), null); n.engage = 30; n.state = 'wander'; n.goal = null; n.waitT = 1e9; n.stateT = 0; });
        r.npcs = r.gang.slice();
        r.step = 0; r.alert = false;
      },
      tick(r, dt, pos) {
        const g = player(); if (!r.gang) { objective('Le gang arrive…', null); return; }
        const alive = r.gang.filter(upN);
        if (r.step === 0) {
          const near = alive.reduce((m, n) => Math.min(m, Math.hypot(n.feet.x - pos.x, n.feet.z - pos.z)), 1e9);
          if (!r.alert && (near < 38 || alive.length < r.gang.length || r.gang.some(n => n.health < n.maxHealth))) { r.alert = true; toast('🔫 Ils t’ont repéré !'); }
          if (r.alert && (r.aiT = (r.aiT || 0) - dt) <= 0) {
            r.aiT = 0.4;
            for (const n of alive) if (n.state !== 'fight' || n.enemy !== g) n.fight(g);
          }
          r.extra = '💀 ' + (r.gang.length - alive.length) + ' / ' + r.gang.length;
          objective(r.alert ? 'Élimine le gang du port' : 'Va au port : le gang traîne sur le quai de la marina', alive[0] ? { x: alive[0].feet.x, z: alive[0].feet.z } : null);
          if (!alive.length) {
            r.step = 1; sound('cp');
            const E = eco(); try { E.setWanted ? E.setWanted(2) : null; } catch (e) {}
            toast('🚨 Les coups de feu ont alerté la police');
          } else if (near > 420) return fail('Tu as quitté le port');
          return;
        }
        const w = wantedNow();
        r.extra = w > 0 ? '★'.repeat(w) : '';
        objective('Sème la police', null);
        if (w === 0) { r.calm = (r.calm || 0) + dt; if (r.calm > 1.5) return pass('Le gang du port ne t’embêtera plus'); }
        else r.calm = 0;
      },
      cleanup(r) {
        for (const n of r.gang || []) { try { if (n.state !== 'off') n.offDuty(); } catch (e) {} }
      },
    },
    /* ---------------------------------------------------------------- 5. le gros coup ------- */
    {
      id: 'casse', title: 'Le gros coup', reward: 5000,
      pitch: 'Percer le coffre du Crédit Palm Key, remplir le sac, semer la police',
      brief: 'Marco : « Le Crédit Palm Key, juste à côté. Le coffre est plein. Entre, perce la porte de la salle forte (une arme à la main), remplis le sac — au moins 50 000 $ —, sème la police et reviens me voir. Le butin est pour toi, ma part c’est 5 000 $ de prime… que je te donne ! »',
      start(r) {
        const g = player(), W = window.__weapons || [];
        try { if (!W.some(w => w.model && !w.melee && g.owned && g.owned.has(w.id) && w.id !== 'fists')) { g.giveWeapon('pistol'); toast('🔫 Marco te donne un pistolet'); } } catch (e) {}
        r.step = 0; r.bag0 = bagNow();
      },
      tick(r, dt, pos) {
        const E = eco(), st = E && E.state, h = st && st.heists ? st.heists.find(q => q.id === 'banque-palmkey') : null, bag = bagNow(), w = wantedNow();
        if (r.step === 0) {
          r.extra = h && h.phase === 'drill' ? '🔥 Perçage…' : '';
          objective(h && (h.phase === 'open' || h.phase === 'fill') ? 'Entre dans la salle forte et remplis le sac' : 'Va au Crédit Palm Key et perce le coffre (une arme à la main)', BANK);
          if (bag - r.bag0 >= 50000) { r.step = 1; r.loot = bag - r.bag0; sound('cp'); }
          else if (bag - r.bag0 > 0 && h && h.phase === 'open' && !(st.job)) r.extra = '💰 ' + money(bag - r.bag0) + ' : il en faut au moins 50 000 $';
          return;
        }
        if (r.step === 1) {
          r.loot = Math.max(r.loot, bag - r.bag0);
          r.extra = (w > 0 ? '★'.repeat(w) + ' · ' : '') + '💰 ' + money(r.loot);
          objective(w > 0 ? 'Sème la police' : 'Éloigne-toi de la banque pour mettre le butin à l’abri', null);
          if (w === 0 && bag < r.bag0 + 1) { r.step = 2; sound('cp'); }
          return;
        }
        r.extra = '';
        showMark(r.mk || (r.mk = mark(MARCO.x, MARCO.z, MARCO.r, 'y', 2.4)), true);
        objective('Retourne voir Marco à l’atelier CHROME', r.mk);
        if (Math.hypot(pos.x - MARCO.x, pos.z - MARCO.z) < MARCO.r + 1.5) return pass('Butin à l’abri : ' + money(r.loot));
      },
    },
    /* ---------------------------------------------------------------- 6. contre la montre ---- */
    {
      id: 'chrono', title: 'Contre la montre', reward: 1000, need: 'colis', race: true,
      pitch: 'Le superbike de Marco : de l’atelier au port de Port Ardent, par tous les points, le plus vite possible',
      brief: 'Marco : « Mon superbike sort de l’atelier : 245 km/h, un monstre. Fais-moi un chrono : de l’atelier jusqu’au port de Port Ardent, par l’avenue et le grand pont, en passant par tous les points bleus. Moins de ' + mmss(CHRONO.or) + ', c’est l’or (1 000 $) ; moins de ' + mmss(CHRONO.argent) + ', l’argent (500 $) ; moins de ' + mmss(CHRONO.bronze) + ', le bronze (250 $). La circulation ne s’arrête pas pour toi : attention aux carrefours ! »',
      async start(r) {
        r.tr = track(CHRONO.pts, 11);
        r.slot = { x: CHRONO.pts[0][0], z: CHRONO.pts[0][1] };
        const at = await freeSpot(r, CURBS); if (!at) return;
        r.car = await spawnCar(r, 'h2r', at[0], at[1], CURB.yaw);
        if (R !== r || r.over) return;
        r.cps = [];
        const n = Math.round(r.tr.len / 110);
        for (let i = 1; i <= n; i++) { const k = Math.round((r.tr.N - 1) * i / n); r.cps.push({ k, x: r.tr.X[k], z: r.tr.Z[k], r: 8 }); }
        r.cpM = mark(r.cps[0].x, r.cps[0].z, 7.5, 'c', 6); r.cpN = mark(r.cps[1].x, r.cps[1].z, 5, 'c', 3);
        showMark(r.cpM, false); showMark(r.cpN, false);
        r.gridM = mark(r.slot.x, r.slot.z, 2.4, 'y', 2.4);
        r.cp = 0; r.step = 0;
      },
      tick(r, dt, pos) {
        const c = ctxCar();
        if (r.step === 0) {                                                     // la ligne de départ
          objective(c ? 'Va sur la ligne de départ, juste devant l’atelier' : 'Monte sur le superbike de Marco (ou dans ton véhicule)', c ? r.gridM : r.car);
          if (c && Math.hypot(c.position.x - r.slot.x, c.position.z - r.slot.z) < 3 && Math.abs(c.speed || 0) < 2.5) {
            r.step = 1; r.cd = 3; r.v = c; showMark(r.gridM, false); sound('count'); big('3', '', 'count', 1.1);
            try { c.teleport(r.slot.x, r.slot.z, -Math.PI / 2); } catch (e) {}
          }
          return;
        }
        if (r.step === 1) {                                                     // 3, 2, 1… partez !
          objective('Prépare-toi…', null);
          const before = Math.ceil(r.cd); r.cd -= dt; const now = Math.ceil(r.cd);
          if (c === r.v && Math.hypot(c.position.x - r.slot.x, c.position.z - r.slot.z) > 1.2) { try { c.teleport(r.slot.x, r.slot.z, -Math.PI / 2); } catch (e) {} }
          if (now !== before && now > 0) { sound('count'); big(String(now), '', 'count', 1.1); }
          if (r.cd <= 0) { r.step = 2; r.t = 0; sound('go'); big('Partez !', '', 'count', 1.2); showMark(r.cpM, true); showMark(r.cpN, true); }
          return;
        }
        r.t += dt;
        if (r.v && r.v.wrecked && (!c || c === r.v)) return fail('Ton véhicule est détruit');
        const cp = r.cps[r.cp];
        if (Math.hypot(pos.x - cp.x, pos.z - cp.z) < cp.r + 1.5) {
          r.cp++; sound('cp');
          if (r.cp >= r.cps.length) {
            const t = r.t, old = S.best.chrono, med = t <= CHRONO.or ? 0 : t <= CHRONO.argent ? 1 : t <= CHRONO.bronze ? 2 : 3;
            if (med < 3 && (!old || t < old)) { S.best.chrono = Math.round(t * 10) / 10; save(); }
            if (med === 3) return fail('Trop lent : ⏱ ' + chrono(t) + ' · le bronze, c’est moins de ' + mmss(CHRONO.bronze));
            r.pay = [1000, 500, 250][med];
            return pass(['🥇 Or', '🥈 Argent', '🥉 Bronze'][med] + ' · ⏱ ' + chrono(t) + (old && t < old ? ' · record !' : ''));
          }
          const a = r.cps[r.cp], b2 = r.cps[r.cp + 1];
          r.cpM.at(a.x, a.z); if (b2) { r.cpN.at(b2.x, b2.z); showMark(r.cpN, true); } else showMark(r.cpN, false);
        }
        const next = r.t < CHRONO.or ? '🥇 ' + mmss(CHRONO.or) : r.t < CHRONO.argent ? '🥈 ' + mmss(CHRONO.argent) : r.t < CHRONO.bronze ? '🥉 ' + mmss(CHRONO.bronze) : '';
        r.extra = 'point ' + r.cp + ' / ' + r.cps.length + ' · ⏱ ' + chrono(r.t) + (next ? ' · ' + next : '');
        objective(r.cp === r.cps.length - 1 ? 'Dernier point : l’arrivée, au port de Port Ardent !' : 'Passe par les points bleus', r.cpM);
        if (Math.hypot(pos.x - cp.x, pos.z - cp.z) > 420) return fail('Tu as quitté le parcours');
      },
    },
    /* ---------------------------------------------------------------- 7. la filature -------- */
    {
      id: 'filature', title: 'La filature', reward: 1800,
      pitch: 'Suivre Tony sans te faire repérer : ni trop près, ni trop loin',
      brief: 'Marco : « Tony me doit 20 000 $ et jure qu’il est fauché. Il vient d’atterrir : sa berline est garée devant le fret de l’aéroport. Prends ma Compacte (elle passe inaperçue), va l’attendre là-bas et suis-le. Pas trop près, sinon il te repère ; pas trop loin, sinon tu le perds. Je veux savoir qui il va voir. »',
      async start(r) {
        const at = await freeSpot(r, CURBS); if (!at) return;
        r.car = await spawnCar(r, 'hatch', at[0], at[1], CURB.yaw);
        if (R !== r || r.over) return;
        const tat = await freeSpot(r, TONY.spots, 4.5); if (!tat) return;
        r.f = await spawnCar(r, 'oldcar', tat[0], tat[1], Math.PI / 2); if (!r.f || R !== r || r.over) return;
        r.tr = track([[tat[0], tat[1]]].concat(TONY.pts), 9);
        r.p = pilotNew(r.f, r.tr, { vmax: 12, wide: (x2, z2) => !(z2 > 262 && x2 < 8 && x2 > -50) });
        r.p.hold = true; r.step = 0; r.susp = 0; r.lostT = 0; r.watch = 0; r.dmg0 = r.f.damage || 0;
      },
      tick(r, dt, pos) {
        const c = ctxCar(), f = r.f; if (!f) return;
        pilotStep(r.p, dt);
        if (f.wrecked) return fail('Tu as détruit la voiture de Tony : il ne dira plus rien');
        const d = Math.hypot(f.position.x - pos.x, f.position.z - pos.z);
        if (r.step === 0) {                                                     // aller l'attendre à l'aéroport
          objective(c ? 'Va à l’aéroport : la berline de Tony est garée devant le fret' : 'Monte dans la Compacte de Marco, devant l’atelier', c ? f : r.car);
          if (d < 70) {
            if (!c) { hint('Il te faut une voiture pour le suivre'); return; }
            r.step = 1; r.p.hold = false; sound('cp'); toast('🚗 Tony démarre : suis-le, sans te faire repérer !');
          }
          return;
        }
        // il te voit dans son rétroviseur : trop près, il se méfie ; un choc, il a compris
        if ((f.damage || 0) > r.dmg0 + 0.03) r.susp = 100;
        else if (d < 10) r.susp += 30 * dt;
        else if (d < 18) r.susp += 11 * dt;
        else if (d < 25) r.susp += 3.5 * dt;
        else r.susp = Math.max(0, r.susp - 5 * dt);
        if (r.susp >= 100) return fail('Tony t’a repéré : il a filé');
        if (d < 18) hint('👁️ Trop près : il va te repérer !');
        // trop loin : il disparaît dans la circulation
        if (d > 130) { r.lostT += dt; hint('Tu le perds de vue : rapproche-toi !'); } else r.lostT = 0;
        if (r.lostT > 10 || d > 260) return fail('Tu as perdu Tony de vue');
        r.extra = '👁️ ' + Math.round(r.susp) + ' % · ' + Math.round(d) + ' m';
        if (r.step === 1) {
          // (il ne roule pas trop vite quand tu es loin : il n'est pas pressé)
          r.p.vmax = d > 90 ? 9 : d > 60 ? 11 : 12.5;
          objective(c ? 'Suis Tony, de loin (plus de 25 m)' : 'Remonte vite en voiture : Tony s’en va !', f);
          if (r.p.done) { r.step = 2; sound('cp'); toast('🍔 Tony se gare devant le Diner du Sud…'); }
          return;
        }
        // il est arrivé : on l'observe de loin, quelques secondes
        if (d >= 18 && d <= 100) r.watch += dt;
        objective('Observe-le de loin, sans t’approcher (' + Math.max(0, Math.ceil(5 - r.watch)) + ' s)', f);
        if (r.watch >= 5) return pass('Tony retrouve Vlad, le pilote, au Diner du Sud : Marco sait où le trouver');
      },
    },
    /* ---------------------------------------------------------------- 8. import-export ------ */
    {
      id: 'import', title: 'Import-export', reward: 3000,
      pitch: 'Voler la Concept garée devant le Grand Hôtel, semer la police, la livrer intacte',
      brief: 'Marco : « Un collectionneur m’a commandé une Concept, la voiture la plus chère de la ville. Il y en a une garée devant le Grand Hôtel, à l’ouest. Elle a une alarme : dès que tu montes dedans, la police arrive. Sème-la, puis livre la voiture devant l’atelier. Chaque rayure se paie : abîmée, elle vaut moins ! »',
      async start(r) {
        const at = await freeSpot(r, HOTEL.spots, 4.5); if (!at) return;
        r.car = await spawnCar(r, 'concept', at[0], at[1], Math.PI / 2);
        if (R !== r || r.over) return;
        r.drop = mark(DROP.x, DROP.z, DROP.r, 'y', 3); showMark(r.drop, false);
        r.step = 0;
      },
      tick(r, dt, pos) {
        const c = ctxCar(), car = r.car, w = wantedNow();
        if (!car || car.wrecked) return fail('La Concept est détruite');
        if (r.step === 0) {
          objective('Va au Grand Hôtel : la Concept est garée devant', car);
          if (c === car) {
            r.step = 1; r.d0 = car.damage || 0; sound('alarm');
            const E = eco(); try { if (E && E.setWanted) E.setWanted(2); } catch (e) {}
            toast('🚨 L’alarme hurle : la police arrive !');
          }
          return;
        }
        const k = clamp(1 - Math.max(0, (car.damage || 0) - r.d0) / 0.7, 0, 1);
        r.extra = '🏎️ ' + Math.round(k * 100) + ' %' + (w > 0 ? ' · ' + '★'.repeat(w) : '');
        if (w > 0 && r.step === 2) { r.step = 1; showMark(r.drop, false); }
        if (r.step === 1) {
          objective(c === car ? 'Sème la police' : 'Remonte dans la Concept', c === car ? null : car);
          if (w === 0 && c === car) { r.step = 2; sound('cp'); toast('✅ Police semée : livre la Concept devant l’atelier'); }
          return;
        }
        showMark(r.drop, c === car);
        objective(c === car ? 'Livre la Concept devant l’atelier CHROME' : 'Remonte dans la Concept', c === car ? r.drop : car);
        if (c === car && inMarker(pos.x, pos.z, r.drop, 4)) {
          r.pay = Math.round(r.def.reward * (0.4 + 0.6 * k) / 10) * 10;
          return pass('Concept livrée à ' + Math.round(k * 100) + ' %');
        }
      },
    },
    /* ---------------------------------------------------------------- 9. le fourgon --------- */
    {
      id: 'fourgon', title: 'Le fourgon', reward: 2500,
      pitch: 'Arrêter le fourgon de la banque avant qu’il arrive, prendre les sacs, semer la police',
      brief: 'Marco : « Un fourgon de transport de fonds arrive de Port Ardent et va au Crédit Palm Key. Arrête-le avant la banque : rentre-lui dedans jusqu’à ce qu’il ne puisse plus rouler, ou coince-le. Les convoyeurs s’enfuiront : prends les sacs à l’arrière, puis sème la police. Le butin est pour toi, et je te donne 2 500 $ de prime. Prends ma Muscle ! »',
      async start(r) {
        const at = await freeSpot(r, CURBS); if (!at) return;
        r.car = await spawnCar(r, 'muscle', at[0], at[1], CURB.yaw);
        if (R !== r || r.over) return;
        const vat = await freeSpot(r, VAN.spots, 5); if (!vat) return;
        r.f = await spawnCar(r, 'van', vat[0], vat[1], Math.PI / 2); if (!r.f || R !== r || r.over) return;
        r.tr = track([[vat[0], vat[1]]].concat(VAN.pts), 9);
        r.p = pilotNew(r.f, r.tr, { vmax: 17, wide: (x2, z2) => !(x2 < -390 && x2 > -570) });
        r.p.hold = false; r.step = 0; r.dmg0 = r.f.damage || 0;
        toast('🚐 Le fourgon a quitté Port Ardent : intercepte-le !');
      },
      tick(r, dt, pos) {
        const c = ctxCar(), f = r.f; if (!f) return;
        pilotStep(r.p, dt);
        const d = Math.hypot(f.position.x - pos.x, f.position.z - pos.z);
        if (r.step === 0) {
          if (f.wrecked) return fail('Le fourgon a explosé : les billets ont brûlé');
          const k = clamp(1 - Math.max(0, (f.damage || 0) - r.dmg0) / 0.5, 0, 1);
          r.extra = '🚐 ' + Math.round(k * 100) + ' % · ' + Math.round(d) + ' m';
          objective(c ? 'Arrête le fourgon avant la banque : percute-le' : 'Monte dans la Muscle et intercepte le fourgon', f);
          if (k <= 0 || (r.stuckT = (Math.abs(f.speed || 0) < 0.6 && d < 14 ? (r.stuckT || 0) + dt : 0)) > 6) {
            r.step = 1; r.p.done = true; r.p.park = true; f.ai = { throttle: 0, steer: 0, handbrake: true, up: false, down: false };
            sound('cp'); toast('🏃 Les convoyeurs sautent du fourgon et s’enfuient !');
            return;
          }
          if (r.p.done) return fail('Le fourgon est arrivé à la banque');      // (il part de Port Ardent, loin : on a le temps)
          return;
        }
        const fw = [Math.sin(f.yaw), Math.cos(f.yaw)], back = (f.size ? f.size[2] / 2 : 2.6) + 1.3;
        const bx = f.position.x - fw[0] * back, bz = f.position.z - fw[1] * back;
        if (r.step === 1) {
          if (!r.bagM) r.bagM = mark(bx, bz, 1.2, 'y', 1.6); else r.bagM.at(bx, bz);
          r.extra = '';
          objective(c ? 'Descends et prends les sacs à l’arrière du fourgon' : 'Prends les sacs à l’arrière du fourgon', r.bagM);
          if (!c && Math.hypot(pos.x - bx, pos.z - bz) < 1.9) {
            r.loot = VAN.loot; r.step = 2; showMark(r.bagM, false);
            const E = eco(); try { if (E && E.bagAdd) E.bagAdd(r.loot, 'fourgon'); if (E && E.setWanted) E.setWanted(3); } catch (e) {}
            sound('alarm'); toast('💰 ' + money(r.loot) + ' dans ton sac ! La police arrive : sème-la');
          } else if (d > 300) return fail('Tu as abandonné le fourgon');
          return;
        }
        const w = wantedNow();
        r.extra = (w > 0 ? '★'.repeat(w) + ' · ' : '') + '💰 ' + money(r.loot);
        objective('Sème la police (le butin est dans ton sac)', null);
        if (w === 0) { r.calm = (r.calm || 0) + dt; if (r.calm > 1.5) return pass('Le butin du fourgon est à toi : ' + money(r.loot)); }
        else r.calm = 0;
      },
    },
  ];
  // le gang, sur le quai de la marina (la bande de terre entre les entrepôts et l'eau, x 100…112), autour du
  // ponton des bateaux (z −24…−20 : on n'y met personne, le ponton n'a pas de sol)
  const GANG_AT = [[105, -26.5], [110, -27.5], [107, -31], [109.5, -16.5], [106, -12.5]];
  const BANK = { x: 49, z: -134.5 };
  function wantedNow() { const E = eco(); try { return E && E.state ? E.state.wanted || 0 : 0; } catch (e) { return 0; } }
  function bagNow() { const E = eco(); try { return E && E.state ? E.state.bag || 0 : 0; } catch (e) { return 0; } }

  // le colis : une caisse en carton sur le quai du fret
  function boxMesh(x, z) {
    const sc = B.scene, m = new B.ms('fwMisBox', sc); m.diffuseColor = new B.Ie(0.62, 0.45, 0.26); m.specularColor = new B.Ie(0.05, 0.05, 0.05);
    const b = B.yi.CreateBox('fwMisBox', { width: 0.9, height: 0.65, depth: 0.7 }, sc); b.material = m;
    const tape = B.yi.CreateBox('fwMisTape', { width: 0.92, height: 0.66, depth: 0.12 }, sc); const tm = new B.ms('fwMisTape', sc); tm.diffuseColor = new B.Ie(0.85, 0.75, 0.45); tape.material = tm; tape.parent = b;
    b.position.set(x, groundY(x, z) + 0.33, z); b.isPickable = false; tape.isPickable = false;
    try { if (B.shadow && B.shadow.addShadowCaster) B.shadow.addShadowCaster(b); } catch (e) {}
    return { dispose() { try { b.dispose(false, true); } catch (e) {} } };
  }

  /* ------------------------------------------------ le déroulé ---------------------------------- */
  let lastObj = null;
  function objective(text, at) {
    if (!R) return;
    R.obj = text;
    const p = at && at.position ? at.position : at;
    if (p) {
      target(p.x, p.z);
      // tout près : le cercle et le repère suffisent (sinon le GPS dirait tout de suite « Tu es arrivé ! »)
      const D = dbg(), g = player(), me = D && D.car ? D.car.position : g && g.position;
      if (me && Math.hypot(me.x - p.x, me.z - p.z) < 35) gps(null); else gps(p.x, p.z);
    } else { gps(null); target(null); }
    if (text !== lastObj) { lastObj = text; sound('obj'); }
  }
  let hintT = 0;
  function hint(s) { const now = performance.now(); if (now > hintT) { hintT = now + 4000; toast(s); } }
  const idxOf = id => MIS.findIndex(m => m.id === id);
  // la mission qu'il faut avoir réussie avant (la précédente ; ou celle que la mission nomme : la deuxième série s'ouvre
  // après « Le colis »)
  const needOf = i => { const m = MIS[i]; if (!m || i === 0) return null; return MIS[m.need ? idxOf(m.need) : i - 1] || null; };
  const unlocked = i => { const n = needOf(i); return !n || (S.done[n.id] || 0) > 0; };
  const lockTxt = i => 'Termine d’abord « ' + needOf(i).title + ' »';

  async function begin(id) {
    const i = idxOf(id), def = MIS[i];
    if (!def || R) return false;
    const g = player(), E = eco();
    if (!g || !g.alive) return false;
    if (!unlocked(i)) { toast('🔒 ' + lockTxt(i)); return false; }
    if (E && E.busRiding) { toast('Descends d’abord du bus'); return false; }
    if (wantedNow() > 0) { toast('🚨 Sème d’abord la police'); return false; }
    if (E && E.state && E.state.job) { toast('Termine d’abord ce que tu fais'); return false; }
    try { if (E && E.jobsStop) E.jobsStop(); } catch (e) {}
    const r = { def, id, t: 0, left: def.time || 0, cars: [], npcs: [], marks: [], obj: '', extra: '', step: 0, over: false, loading: true };
    R = r; HIT.arrested = false; lastObj = null;
    iconSet(ICON_M, false); showMark(GIVER, false);
    sound('mstart'); big(def.title, 'Mission ' + (i + 1) + ' · ' + def.pitch, '', 3.5);
    uiSet(def.title, 'Préparation…', '');
    try { await def.start(r); }
    catch (e) { console.warn('fusion missions: ' + id, e); if (R === r) finish(false, 'La mission n’a pas pu démarrer, réessaie'); return false; }
    r.loading = false;
    return R === r;
  }
  function finish(ok, text, bonus) {
    const r = R; if (!r || r.over) return;
    r.over = true;
    try { r.def.cleanup && r.def.cleanup(r, ok); } catch (e) { console.warn('fusion missions: fin', e); }
    for (const m of [...MARKS]) if (m !== GIVER) m.dispose();
    for (const c of r.cars) if (c !== r.keep) retire(c);
    gps(null); target(null);
    R = null; uiSet(null);
    showMark(GIVER, true); iconSet(ICON_M, true);
    const E = eco();
    if (ok) {
      const first = !(S.done[r.id] > 0);
      let pay = (r.pay != null ? r.pay : r.def.reward);
      if (!first) pay = Math.round(pay / 2);
      pay += bonus || 0;
      S.done[r.id] = (S.done[r.id] || 0) + 1; save();
      try { if (E && E.earn && pay > 0) E.earn(pay); } catch (e) {}
      sound('mpass');
      big('Mission réussie', (text ? text + ' · ' : '') + '+' + money(pay), '', 5);
      const i = idxOf(r.id), nx = MIS.find((m, j) => j !== i && unlocked(j) && !(S.done[m.id] > 0));
      if (first) setTimeout(() => phoneMsg(nx ? 'Bien joué pour « ' + r.def.title + ' » ! J’ai autre chose pour toi : ' + nx.pitch.toLowerCase() + '. Passe à l’atelier 🔧 (ou lance-la depuis l’appli Missions)' : 'Tu as tout fait. Tu es le meilleur de Palm Key 🏆 Reviens quand tu veux, on rejoue !', nx ? MARCO_AT : null), 6000);
    } else {
      sound('mfail');
      big('Mission échouée', text || '', 'fail', 5);
      setTimeout(() => toast('🔁 Pour réessayer : retourne voir Marco (M jaune) ou ouvre l’appli Missions du téléphone'), 5200);
    }
  }
  const pass = (text, bonus) => finish(true, text, bonus);
  const fail = text => finish(false, text);
  function raceEnd(r) {
    const place = 1 + r.fin.length;
    const old = S.best.sprint;
    if (place <= 3 && (!old || r.t < old)) { S.best.sprint = Math.round(r.t * 10) / 10; save(); }
    if (place > 3) return fail('Arrivé 4e sur 4 · ⏱ ' + chrono(r.t));
    r.pay = [1500, 600, 250][place - 1];
    return pass((place === 1 ? '🥇 Vainqueur' : place === 2 ? '🥈 Deuxième' : '🥉 Troisième') + ' · ⏱ ' + chrono(r.t) + (old && r.t < old ? ' · record !' : ''));
  }
  function abandon() { if (R) fail('Mission abandonnée'); }

  /* ------------------------------------------------ Marco : le cercle jaune, le panneau --------- */
  let GIVER = null;
  function openMarco() {
    const E = eco(); if (!E || !E.panel) return;
    const items = MIS.map((m, i) => {
      const n = S.done[m.id] || 0, open = unlocked(i);
      return {
        name: (n ? '✅ ' : open ? '🎯 ' : '🔒 ') + (i + 1) + '. ' + m.title,
        desc: open ? m.pitch + (S.best[m.id] ? ' · record ' + chrono(S.best[m.id]) : '') : lockTxt(i),
        priceText: open ? money(n ? Math.round(m.reward / 2) : m.reward) : '',
        off: open ? null : lockTxt(i),
        act: () => { setTimeout(() => brief(m), 30); return 'close'; },
      };
    });
    const done = MIS.filter(m => S.done[m.id] > 0).length;
    E.panel.open({ title: '🎯 Marco · Atelier CHROME', sub: done + ' / ' + MIS.length + ' missions réussies', color: '#ff8f00', items, stay: true,
      note: done === MIS.length ? 'Marco : « Tu as tout fait ! Rejoue les missions quand tu veux (la moitié de la récompense). »' : 'Marco : « Salut ! J’ai toujours du boulot pour un bon pilote. Tu prends quoi ? »' });
  }
  function brief(m) {
    const E = eco(); if (!E || !E.panel) return;
    E.panel.open({ title: '🎯 ' + m.title, sub: 'Récompense : ' + money(S.done[m.id] ? Math.round(m.reward / 2) : m.reward) + (m.time ? ' · chrono ' + mmss(m.time) : ''), color: '#ff8f00', note: m.brief, stay: true,
      items: [{ name: '▶️ C’est parti', desc: 'La mission commence tout de suite', priceText: '', act: () => { setTimeout(() => begin(m.id), 30); return 'close'; } }, { name: 'Plus tard', priceText: '', act: () => 'close' }] });
  }

  /* ------------------------------------------------ chaque image ------------------------------- */
  let wasDead = false, helloT = 0;
  function update(pos, hud, dt) {
    if (!B || !pos) return;
    gbHook();
    const g = player(), now = performance.now();
    if (UI.bigT > 0 && (UI.bigT -= dt) <= 0 && UI.big) UI.big.className = UI.big.className.replace(' on', '');
    retireTick(pos);
    // Marco t'écrit (une fois), quand tu as un peu joué
    // (une partie neuve : où sont les missions)
    if (!S.tip && helloT > 12 && !R && !(window.__fwCasino && window.__fwCasino.seated)) { S.tip = 1; save(); toast('🎯 Des missions t’attendent : va voir Marco (le M jaune sur la carte) ou ouvre l’appli Missions du téléphone'); }
    if (!S.hello && (helloT += dt) > 45) { S.hello = 1; save(); phoneMsg('Salut, c’est Marco, de l’Atelier CHROME à Palm Key 🔧 J’ai du boulot pour un bon pilote, et ça paie. Passe me voir : le M jaune sur la carte.', MARCO_AT); }
    if (!R) {
      if (g && g.alive && hud && !hud.hint && Math.hypot(pos.x - MARCO.x, pos.z - MARCO.z) < 9 && !(dbg() && dbg().car)) hud.hint = '🎯 Marco a des missions pour toi : avance dans le cercle jaune';
      return;
    }
    if (R.loading) return;
    // la mort, l'arrestation
    if (g && !g.alive) { if (!wasDead) { wasDead = true; fail('Tu es mort'); } return; }
    wasDead = false;
    if (HIT.arrested) { HIT.arrested = false; return fail('Arrêté par la police'); }
    R.t += R.def.race ? 0 : dt;
    try { R.def.tick(R, dt, pos); } catch (e) { if ((R && (R.err = (R.err || 0) + 1)) < 4) console.warn('fusion missions: ' + (R && R.id), e); }
    if (!R) return;
    const late = R.def.time && R.left < 30;
    uiSet(R.def.title, R.obj, [R.def.time ? '⏱ ' + mmss(R.left) : '', R.extra].filter(Boolean).join(' · '), late);
  }
  function spotAt(x, z) {
    if (R || !B) return null;
    if (Math.hypot(x - MARCO.x, z - MARCO.z) > MARCO.r) return null;
    return SPOT;
  }
  const SPOT = { label: '🎯 Marco : les missions', x: MARCO.x, z: MARCO.z, r: MARCO.r, go: () => openMarco() };

  /* ------------------------------------------------ le téléphone : l'appli Missions ------------ */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function phoneHtml() {
    let h = '<div class="pad">';
    if (R) {
      h += '<div class="card" style="border-left:4px solid #ffc107;padding:10px 12px;margin-bottom:10px;background:#ffffff12;border-radius:10px"><b>🎯 ' + esc(R.def.title) + '</b><br><span>' + esc(R.obj || '') + '</span>' + (R.extra || R.def.time ? '<br><small>' + esc([R.def.time ? '⏱ ' + mmss(R.left) : '', R.extra].filter(Boolean).join(' · ')) + '</small>' : '') + '</div>';
      h += '<button type="button" class="row" data-mis="quit"><span class="e">🏳️</span><span class="t"><b>Abandonner la mission</b><small>Tu pourras la recommencer chez Marco</small></span><span class="r"></span></button>';
    } else h += '<button type="button" class="row" data-mis="gps"><span class="e">📍</span><span class="t"><b>Aller voir Marco</b><small>Atelier CHROME, Palm Key · le GPS montre la route</small></span><span class="r">M</span></button>';
    MIS.forEach((m, i) => {
      const n = S.done[m.id] || 0, open = unlocked(i), go = open && !R;
      h += (go ? '<button type="button" class="row" data-mis="go:' + m.id + '"' : '<div class="row" style="cursor:default;opacity:' + (open ? 1 : 0.55) + '"') + '><span class="e">' + (n ? '✅' : open ? '🎯' : '🔒') + '</span><span class="t"><b>' + (i + 1) + '. ' + esc(m.title) + '</b><small>' + esc(open ? m.pitch : lockTxt(i)) + (S.best[m.id] ? ' · record ' + chrono(S.best[m.id]) : '') + (go ? ' · ▶️ touche pour commencer' : '') + '</small></span><span class="r">' + (open ? esc(money(n ? Math.round(m.reward / 2) : m.reward)) : '') + '</span>' + (go ? '</button>' : '</div>');
    });
    return h + '</div>';
  }
  function phoneAct(a) {
    if (a === 'quit') { abandon(); return 'close'; }
    if (a === 'gps') { gps(MARCO.x, MARCO.z); gpsAt = null; toast('📍 GPS : Marco, à l’Atelier CHROME'); return 'close'; }
    if (a.slice(0, 3) === 'go:') {
      // Marco t'envoie les détails par message, et c'est parti
      const m = MIS.find(q => q.id === a.slice(3)); if (!m || R) return null;
      setTimeout(() => { begin(m.id).then(ok => { if (ok) phoneMsg(m.brief.replace(/^Marco : « /, '').replace(/ »$/, '')); }); }, 30);
      return 'close';
    }
    return null;
  }

  /* ------------------------------------------------ le branchement ----------------------------- */
  function init(kit) {
    B = kit;
    try {
      GIVER = mark(MARCO.x, MARCO.z, MARCO.r, 'y', 2.4);
      iconSet(ICON_M, true);
      // Marco, devant son atelier (un habitant immobile qui regarde la rue)
      const L = window.__fwLife;
      if (L && L.addPops) L.addPops([{ id: 'mis-marco', c: [MARCO.x, MARCO.z], act: 120, r: 4, standers: [{ url: 'kj/characters_pnj_agent.json', x: MARCO.x + 2.6, z: MARCO.z + 0.6, h: 1.8, look: [MARCO.x, MARCO.z - 8] }] }]);
      // arrêté par la police : la mission échoue (le jeu prévient fusion/eco.js, on écoute au passage)
      const E = eco();
      if (E && typeof E.arrested === 'function' && !E.arrested._fwMis) {
        const orig = E.arrested;
        E.arrested = function () { if (R) HIT.arrested = true; return orig.apply(this, arguments); };
        E.arrested._fwMis = true;
      }
    } catch (e) { console.warn('fusion missions', e); }
  }

  window.__fwMis = {
    init, update, spotAt, abandon, phoneHtml, phoneAct,
    isSpot: l => l === SPOT.label,
    get active() { return R ? { id: R.id, title: R.def.title } : null; },
    get list() { return MIS.map((m, i) => ({ id: m.id, title: m.title, reward: m.reward, done: S.done[m.id] || 0, open: unlocked(i) })); },
    // pour les essais automatiques
    test: {
      start: id => begin(id),
      end: ok => finish(!!ok, ok ? 'test' : 'test'),
      state: () => R ? { id: R.id, step: R.step, obj: R.obj, extra: R.extra, left: +(R.left || 0).toFixed(1), t: +(R.t || 0).toFixed(1), cars: R.cars.length, loading: !!R.loading, cp: R.cp, place: R.place } : null,
      save: () => JSON.parse(JSON.stringify(S)),
      reset() { S = { done: {}, best: {}, hello: 1 }; save(); },
      unlockAll() { for (const m of MIS) S.done[m.id] = S.done[m.id] || 1; save(); },
      setDone(id, n) { S.done[id] = n; save(); },
      C: { CHRONO, TONY, HOTEL, VAN },
      R: () => R,
      pilots: () => R && R.ai ? R.ai.map(p => ({ name: p.name, k: p.k, s: p.s, v: +(p.car.speed || 0).toFixed(1), off: +p.off.toFixed(2), done: p.done, hops: p.hops || 0, waitB: +(p.waitB || 0).toFixed(1), at: [+p.car.position.x.toFixed(1), +p.car.position.z.toFixed(1)] })) : R && R.p ? [{ k: R.p.k, s: R.p.s, v: +(R.p.car.speed || 0).toFixed(1), off: +R.p.off.toFixed(2), done: R.p.done, hops: R.p.hops || 0, at: [+R.p.car.position.x.toFixed(1), +R.p.car.position.z.toFixed(1)], dmg: +(R.p.car.damage || 0).toFixed(3) }] : [],
      ghost(key, pts, o) {
        o = o || {};
        return new Promise(async res => {
          const K = window.__kitV, D = dbg(), T = window.__fwTraffic, tr = track(pts, o.cut || 11);
          const car = await K.xl.create(B.scene, B.shadow, key, pts[0][0], pts[0][1], Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]));
          car._fwSeen = true; car._fwMis = true; D.vehicles.push(car);
          const E = eco(); try { if (E && E.fillUp) E.fillUp(car); } catch (e) {}
          const p = pilotNew(car, tr, { vmax: o.vmax || 60 }); p.hold = false; p.name = 'ghost';
          const clk = () => (T ? T.clock : performance.now() / 1000), t0 = clk();
          let last = t0, lat = 0;
          const ob = B.scene.onBeforeRenderObservable.add(() => {
            const now = clk(), dt = Math.min(0.1, Math.max(0, now - last)); last = now;
            if (dt > 0) pilotStep(p, dt);
            let bd = 1e9; for (let k = Math.max(0, p.k - 4); k < Math.min(tr.N, p.k + 5); k++) bd = Math.min(bd, Math.hypot(tr.X[k] - car.position.x, tr.Z[k] - car.position.z));
            if (Math.abs(p.off) < 0.3 && !p.done) lat = Math.max(lat, bd);
            const t = now - t0;
            if (p.done || t > (o.max || 300) || car.wrecked) {
              B.scene.onBeforeRenderObservable.remove(ob);
              res({ t: Math.round(t * 10) / 10, done: p.done, k: p.k, N: tr.N, len: tr.len, hops: p.hops || 0, lat: Math.round(lat * 10) / 10, wrecked: !!car.wrecked, at: [Math.round(car.position.x), Math.round(car.position.z)] });
              retire(car);
            }
          });
        });
      },
      track, marks: () => MARKS.size, ret: () => RET.length, spotAt, ui: () => UI.el ? { hidden: UI.el.hidden, text: UI.el.innerText } : null,
      big: () => UI.big ? { cls: UI.big.className, text: UI.big.innerText } : null,
    },
  };
})();
