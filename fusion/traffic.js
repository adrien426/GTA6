// fusion/traffic.js — la rue comme dans la vie réelle.
//  · marquages au sol : ligne médiane en pointillés (continue sur les ponts), lignes de stationnement,
//    passages piétons et lignes d'arrêt aux carrefours ;
//  · feux tricolores au grand carrefour (vert / orange / rouge, tout rouge entre deux phases) ;
//  · circulation : des voitures roulent à droite, à 50 km/h en ville et 80 sur les ponts, gardent leurs
//    distances, s'arrêtent au feu rouge et pour les passants, laissent passer en face avant de tourner
//    à gauche, contournent une voiture garée en double file ou une épave, klaxonnent si on bloque la route.
//  · passages piétons : les passants y traversent (au petit bonhomme vert au grand carrefour, ailleurs quand les
//    voitures les laissent passer) ; une voiture s'arrête avant les bandes pour quelqu'un qui traverse, et laisse
//    passer quelqu'un qui attend au bord quand elle peut s'arrêter en douceur, comme dans la vraie vie.
//    Ce sont de vrais véhicules du jeu : on peut les prendre (F), les abîmer, les faire exploser.
//  · les voitures du jeu posées au milieu de la chaussée sont garées le long du trottoir (aucune n'est retirée).
// ?traffic=off : pas de voitures (les marquages et les feux restent) ; ?traffic=N : en vouloir N.
(() => {
  'use strict';
  const QS = new URLSearchParams(location.search);
  const CARS_ON = QS.get('traffic') !== 'off';
  const WANT_Q = +QS.get('traffic') || 0;
  const KINDS = [['kia', 3], ['hatch', 3], ['taxi', 2], ['oldcar', 1.5], ['classic', 1], ['van', 2], ['pickup', 1.6], ['muscle', .8], ['sport', .35], ['nsx', .35], ['police', .4]];
  const CITY = 13.9, ROAD = 22.2;          // 50 km/h en ville, 80 km/h sur les ponts et les routes hors de la ville
  const inCity = (x, z) => x > -300 && x < 110 && z > -300 && z < 300;      // la ville (fusion/world.js : CITY)
  const STOP = 13;                         // centre d'une voiture arrêtée : 13 m avant le centre du carrefour
  const ZEB0 = 7.6, ZEB1 = 10.6, SLINE = 11.2;   // passage piéton et ligne d'arrêt (distance au centre)
  const XW = (ZEB0 + ZEB1) / 2, XH = (ZEB1 - ZEB0) / 2;   // milieu des bandes (distance au centre), demi-largeur des bandes
  const SIG = { G: 14, A: 3, AR: 2 };      // durées des feux (s)
  const SIG_T = 2 * (SIG.G + SIG.A + SIG.AR);
  const st = { nodes: 0, edges: 0, cars: 0, active: 0, spawned: 0, recycled: 0, taken: 0, want: 0, err: null, waits: 0, parked: 0, passes: 0, honks: 0, rescued: 0, marks: 0, lights: 0, reds: 0, xings: 0, pedLights: 0, pedStops: 0, pedYields: 0 };
  let B = null, K = null, D = null, scene = null, G = null, cars = [], creating = false, tick = 0, lastSpawn = 0, clock = 0;
  const resv = new Map();                  // carrefour sans feux → voiture qui le traverse
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  // ---------- réseau ----------
  function halfWidth(s, roads) {           // demi-largeur de la chaussée autour du segment
    const mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2;
    let hw = 0;
    for (const r of roads) {
      const x0 = Math.min(r[0], r[2]), x1 = Math.max(r[0], r[2]), z0 = Math.min(r[1], r[3]), z1 = Math.max(r[1], r[3]);
      if (mx < x0 - .5 || mx > x1 + .5 || mz < z0 - .5 || mz > z1 + .5) continue;
      const w = Math.abs(s.dx) > Math.abs(s.dz) ? (z1 - z0) / 2 : (x1 - x0) / 2;
      if (w > hw && w < 12) hw = w;
    }
    return hw || 6;
  }
  // voie de circulation : entre l'axe et la file de stationnement en ville, au milieu de la demi-chaussée sur les ponts
  const laneOf = hw => hw <= 6.3 ? Math.min(1.9, hw * .5) : Math.min(3.6, (hw - .5) / 2);
  const lineOf = hw => hw <= 6.3 ? Math.min(3.8, hw - .45) : hw - .45;   // ligne de stationnement / de rive
  function buildGraph(lanes, roads) {
    const segs = lanes.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, len: Math.hypot(x1 - x0, z1 - z0) })).filter(s => s.len >= 40);
    for (const s of segs) { s.dx = (s.x1 - s.x0) / s.len; s.dz = (s.z1 - s.z0) / s.len; s.pts = [[0, s.x0, s.z0], [s.len, s.x1, s.z1]]; s.hw = halfWidth(s, roads); }
    const proj = (s, x, z) => (x - s.x0) * s.dx + (z - s.z0) * s.dz;
    const links = [];
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const a = segs[i], b = segs[j];
      const den = a.dx * b.dz - a.dz * b.dx;
      if (Math.abs(den) > .2) {
        const wx = b.x0 - a.x0, wz = b.z0 - a.z0, ta = (wx * b.dz - wz * b.dx) / den, tb = (wx * a.dz - wz * a.dx) / den;
        if (ta > -6 && ta < a.len + 6 && tb > -6 && tb < b.len + 6) {
          const x = a.x0 + a.dx * ta, z = a.z0 + a.dz * ta;
          a.pts.push([Math.max(0, Math.min(a.len, ta)), x, z]); b.pts.push([Math.max(0, Math.min(b.len, tb)), x, z]);
          continue;
        }
      }
      // bout d'une route tout près d'une autre (pont qui arrive sur l'avenue…)
      for (const [s1, s2] of [[a, b], [b, a]]) for (const [ex, ez] of [[s1.x0, s1.z0], [s1.x1, s1.z1]]) {
        const t = proj(s2, ex, ez);
        if (t < -12 || t > s2.len + 12) continue;
        const tt = Math.max(0, Math.min(s2.len, t)), qx = s2.x0 + s2.dx * tt, qz = s2.z0 + s2.dz * tt;
        if (Math.hypot(qx - ex, qz - ez) < 12) { s2.pts.push([tt, qx, qz]); links.push([ex, ez, qx, qz]); }
      }
    }
    const nodes = [];
    const nodeAt = (x, z) => { for (const n of nodes) if (Math.hypot(n.x - x, n.z - z) < 5) return n; const n = { id: nodes.length, x, z, out: [] }; nodes.push(n); return n; };
    const edges = [];
    const edge = (a, b, fast, hw) => {
      if (a === b || a.out.some(e => e.b === b)) return;
      const len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 2) return;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const e = { id: edges.length, a, b, len, dx, dz, rx: dz, rz: -dx, speed: fast ? ROAD : CITY, hw, lane: laneOf(hw) };
      edges.push(e); a.out.push(e);
    };
    for (const s of segs) {
      s.pts.sort((p, q) => p[0] - q[0]);
      let prev = null;
      for (const [t, x, z] of s.pts) {
        const n = nodeAt(x, z);
        if (prev && prev !== n) { const fast = s.len > 250 && !inCity((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2); edge(prev, n, fast, s.hw); edge(n, prev, fast, s.hw); }
        prev = n;
      }
    }
    for (const [ax, az, bx, bz] of links) { const a = nodeAt(ax, az), b = nodeAt(bx, bz); edge(a, b, false, 6); edge(b, a, false, 6); }
    for (const e of edges) e.rev = e.b.out.find(r => r.b === e.a) || null;
    for (const n of nodes) { n.jct = n.out.length >= 3; n.sig = n.out.length >= 4; n.sigOff = (n.id * 7.3) % SIG_T; }
    st.nodes = nodes.length; st.edges = edges.length;
    return { nodes, edges, segs };
  }
  let graph = null;

  // ---------- passages piétons ----------
  // un passage par branche de carrefour (là où sont peintes les bandes) : au milieu des bandes, en travers de la route.
  // Les passants (fusion/life.js) disent qu'ils attendent au bord (wantT) ou qu'ils traversent (onT) ; les voitures le voient.
  const XINGS = [];
  function buildXings() {
    XINGS.length = 0;
    for (const n of graph.nodes) {
      if (!n.jct) continue;
      for (const o of n.out) {
        const X = { id: XINGS.length, n, o, x: n.x + o.dx * XW, z: n.z + o.dz * XW, dx: o.dx, dz: o.dz, ax: o.rx, az: o.rz, hw: o.hw, sig: !!n.sig, grp: grpOf(o), wantT: -1, onT: -1, busBy: null, busT: -1, used: 0 };
        XINGS.push(X);
        o.xA = X;                              // en quittant le carrefour par o : le passage juste après
        if (o.rev) o.rev.xB = X;               // en arrivant au carrefour par l'autre sens : le passage juste avant
      }
    }
    st.xings = XINGS.length;
  }
  // le petit bonhomme d'un passage à feux : vert quand les voitures de la route traversée ont le rouge
  // (1 s après le début du rouge, jusqu'à 7 s avant la fin) ; left : ce qui reste de rouge (s)
  function pedPhase(X) {
    const n = X.n, k = (clock + n.sigOff) % SIG_T, half = SIG_T / 2;
    const ph = X.grp === 0 ? k : (k + half) % SIG_T, r0 = SIG.G + SIG.A, left = SIG_T - ph;
    return { walk: ph >= r0 + 1 && left > 7, left: ph >= r0 ? left : 0 };
  }
  // peut-on s'engager maintenant (secs : le temps qu'il faut pour traverser) ? personne sur les bandes, et chaque
  // véhicule qui arrive s'arrête pour nous (il nous a vus) ou arrivera bien après que l'on soit passé
  function xingOK(X, secs) {
    if (X.sig) { const q = pedPhase(X); if (!q.walk || q.left < secs + 1) return false; }
    const ok = (px, pz, hl, vx, vz, yielding) => {
      const rx = px - X.x, rz = pz - X.z, s = rx * X.dx + rz * X.dz, l = rx * X.ax + rz * X.az;
      if (Math.abs(s) > 75 || (Math.abs(l) > X.hw + 3 && Math.abs(s) > 14)) return true;       // loin, ou sur une autre route
      const ds = Math.abs(s) - XH - hl;
      if (ds < -.6 && Math.abs(l) < X.hw + 1.2) return false;                                    // sur les bandes
      const vs = -(s < 0 ? -1 : 1) * (vx * X.dx + vz * X.dz);                                     // vitesse vers le passage
      if (vs < .5 || yielding) return true;
      return ds / vs > secs + 2;
    };
    // (aux feux, les voitures de la circulation et les bus obéissent : rouge pour eux, ou ils s'arrêtent devant quelqu'un
    // qui traverse ; on se méfie seulement du joueur et des pilotes des missions, et de qui est déjà sur les bandes)
    for (const v of D.vehicles) {
      if (!v || !v.position || !v.size) continue;
      const sp = v.speed || 0, y = v.yaw || 0, c = v._fwC, ai = !!(c && cars.includes(c) && !c.parked && D.car !== v);
      if (!ok(v.position.x, v.position.z, v.size[2] / 2, Math.sin(y) * sp, Math.cos(y) * sp, ai && (X.sig || c.yx === X))) return false;
    }
    for (const o of EXTRA) {
      const tg = o[4] || {};
      if (!ok(o[0], o[1], o[2], tg.vx || 0, tg.vz || 0, !!tg.isBus && (X.sig || !!(X.busBy && X.busBy.bus === tg.bus && X.busT > clock)))) return false;
    }
    return true;
  }
  // le petit bonhomme, dessiné : debout (rouge) ou qui marche (vert), en blanc sur fond noir (le matériau le colore)
  function pedTex(name, walk) {
    const t = new B.zo(name, { width: 64, height: 64 }, scene, true), c = t.getContext();
    c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.arc(walk ? 34 : 32, 11, 6, 0, Math.PI * 2); c.fill();
    if (walk) {
      c.lineWidth = 8; c.beginPath(); c.moveTo(33, 21); c.lineTo(30, 37); c.stroke();
      c.lineWidth = 6;
      c.beginPath(); c.moveTo(30, 36); c.lineTo(24, 46); c.lineTo(19, 58); c.stroke();
      c.beginPath(); c.moveTo(30, 36); c.lineTo(37, 46); c.lineTo(45, 56); c.stroke();
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(33, 22); c.lineTo(25, 30); c.lineTo(22, 38); c.stroke();
      c.beginPath(); c.moveTo(33, 22); c.lineTo(40, 29); c.lineTo(45, 35); c.stroke();
    } else {
      c.fillRect(25, 19, 14, 22);
      c.fillRect(26, 40, 5, 19); c.fillRect(33, 40, 5, 19);
      c.fillRect(19, 20, 5, 18); c.fillRect(40, 20, 5, 18);
    }
    t.update(); t.hasAlpha = false;
    return t;
  }
  const PED = { R: [[1, .12, .08], [.07, .012, .008]], G: [[.18, 1, .55], [.01, .06, .03]] };
  const pedMeshes = [];                    // { X0 : un passage du groupe, grp, col, mat, on }
  // aux carrefours à feux : un feu pour piétons à chaque bout de chaque passage, tourné vers l'autre bout
  // (au bord du trottoir, à la hauteur des feux des voitures ; du côté des feux des voitures, sur le même poteau)
  function buildPedLights() {
    const MB = B.yi, Mesh = B.Re;
    if (!MB || !Mesh || !Mesh.MergeMeshes || !B.zo) return;
    let texR = null, texG = null;
    const dark = scene.getMaterialByName('fwSigBody') || new B.ms('fwPedBody', scene);
    for (const n of graph.nodes) {
      if (!n.sig) continue;
      if (!texR) { texR = pedTex('fwPedStop', false); texG = pedTex('fwPedWalk', true); }
      const body = [], lamps = { 0: { R: [], G: [] }, 1: { R: [], G: [] } };
      for (const X of XINGS) {
        if (X.n !== n) continue;
        const o = X.o;
        for (const side of [-1, 1]) {
          const lat = side * (o.hw + .7), px = n.x + o.dx * (SLINE + .6) + o.rx * lat, pz = n.z + o.dz * (SLINE + .6) + o.rz * lat;
          const fx = -o.rx * side, fz = -o.rz * side;                  // vers l'autre bout du passage
          const yaw = Math.atan2(-fx, -fz);                            // (la face avant d'un plan regarde vers -z)
          if (side > 0) {                                              // (de l'autre côté, le poteau des feux des voitures)
            const pole = MB.CreateCylinder('fwPedPole', { height: 2.6, diameter: .11, tessellation: 8 }, scene);
            pole.position.set(px, 1.3, pz); body.push(pole);
          }
          const hx = px + fx * .16, hz = pz + fz * .16;
          const head = MB.CreateBox('fwPedHead', { width: .34, height: .7, depth: .2 }, scene);
          head.position.set(hx, 2.15, hz); head.rotation.y = yaw; body.push(head);
          [['R', 2.33], ['G', 1.97]].forEach(([col, y]) => {
            const d = MB.CreatePlane('fwPedLamp', { size: .26 }, scene);
            d.position.set(hx + fx * .105, y, hz + fz * .105); d.rotation.y = yaw;
            lamps[X.grp][col].push(d);
          });
        }
      }
      for (const m of body) m.material = dark;
      const bm = body.length ? Mesh.MergeMeshes(body, true, true) : null;
      if (bm) { bm.name = 'fwSignals'; bm.isPickable = false; bm.receiveShadows = true; try { B.shadow && B.shadow.addShadowCaster(bm, false); } catch (e) { } bm.freezeWorldMatrix(); }
      for (const grp of [0, 1]) for (const col of ['R', 'G']) {
        const list = lamps[grp][col]; if (!list.length) continue;
        const mat = new B.ms('fwPedLamp' + grp + col, scene);
        mat.diffuseTexture = col === 'R' ? texR : texG;
        mat.diffuseColor = new B.Ie(0, 0, 0); mat.specularColor = new B.Ie(0, 0, 0); mat.disableLighting = true; mat.backFaceCulling = false;
        mat.emissiveColor = new B.Ie(...PED[col][1]);
        for (const d of list) d.material = mat;
        const lm = list.length > 1 ? Mesh.MergeMeshes(list, true, true) : list[0];
        if (!lm) continue;
        lm.name = 'fwSigLamp'; lm.isPickable = false; lm.freezeWorldMatrix();
        pedMeshes.push({ X0: XINGS.find(X => X.n === n && X.grp === grp), col, mat, on: null });
        st.pedLights += list.length;
      }
    }
  }

  // virage dans le carrefour : une courbe (Bézier) de la voie d'arrivée à la voie de sortie, par le coin
  // formé par les deux voies — la voiture reste dans sa file au lieu de couper ou d'élargir
  const JR = 8, curves = new Map();
  function curveOf(e, n) {
    const key = e.id * 4096 + n.id; let k = curves.get(key); if (k) return k;
    const x0 = e.a.x + e.dx * (e.len - JR) + e.rx * e.lane, z0 = e.a.z + e.dz * (e.len - JR) + e.rz * e.lane;
    const x2 = n.a.x + n.dx * JR + n.rx * n.lane, z2 = n.a.z + n.dz * JR + n.rz * n.lane;
    const den = e.dx * n.dz - e.dz * n.dx;
    let x1, z1;
    if (Math.abs(den) < .2) { x1 = (x0 + x2) / 2; z1 = (z0 + z2) / 2; }
    else { const wx = x2 - x0, wz = z2 - z0, ta = (wx * n.dz - wz * n.dx) / den; x1 = x0 + e.dx * ta; z1 = z0 + e.dz * ta; }
    const len = Math.max(1, (Math.hypot(x1 - x0, z1 - z0) + Math.hypot(x2 - x1, z2 - z1) + Math.hypot(x2 - x0, z2 - z0)) / 2);
    k = { x0, z0, x1, z1, x2, z2, len }; curves.set(key, k); return k;
  }
  // point de la voie (à droite, décalée de off) à la distance u le long de e, puis sur la suivante
  function lanePoint(e, u, next, out, off) {
    if (next && next !== e.rev && u > e.len - JR && e.len > JR + 2) {
      const k = curveOf(e, next), s = u - (e.len - JR);
      if (s < k.len) { const t = s / k.len, a = 1 - t; out.x = a * a * k.x0 + 2 * a * t * k.x1 + t * t * k.x2; out.z = a * a * k.z0 + 2 * a * t * k.z1 + t * t * k.z2; return out; }
      const v = JR + (s - k.len);
      out.x = next.a.x + next.dx * v + next.rx * next.lane; out.z = next.a.z + next.dz * v + next.rz * next.lane; return out;
    }
    if (u > e.len && next) { const v = u - e.len; out.x = next.a.x + next.dx * v + next.rx * next.lane; out.z = next.a.z + next.dz * v + next.rz * next.lane; return out; }
    u = Math.max(0, Math.min(e.len, u));
    const l = e.lane + (off || 0);
    out.x = e.a.x + e.dx * u + e.rx * l; out.z = e.a.z + e.dz * u + e.rz * l; return out;
  }
  function pickNext(e) {
    const opts = e.b.out.filter(n => n.b !== e.a);
    if (!opts.length) return e.rev || e;
    let tot = 0; const w = opts.map(n => { const c = n.dx * e.dx + n.dz * e.dz; const x = c > .9 ? 3 : c > -.3 ? 1 : .2; tot += x; return x; });
    let r = Math.random() * tot;
    for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) return opts[i]; }
    return opts[opts.length - 1];
  }

  // ---------- feux tricolores ----------
  // groupe 0 : voies nord-sud, groupe 1 : voies est-ouest ; tout rouge 2 s entre les deux
  function sigPhase(n, grp) {
    const k = (clock + n.sigOff) % SIG_T, half = SIG_T / 2;
    const ph = grp === 0 ? k : (k + half) % SIG_T;
    return ph < SIG.G ? 'G' : ph < SIG.G + SIG.A ? 'A' : 'R';
  }
  const grpOf = e => Math.abs(e.dx) > Math.abs(e.dz) ? 1 : 0;
  const LAMP = {
    R: [[1, .1, .06], [.09, .015, .01]],
    A: [[1, .58, .02], [.09, .05, .005]],
    G: [[.12, 1, .5], [.01, .07, .035]],
  };
  const sigMeshes = [];                    // { n, grp, col, mat }
  function buildLights() {
    const MB = B.yi, Mesh = B.Re;
    if (!MB || !Mesh || !Mesh.MergeMeshes) return;
    const dark = new B.ms('fwSigBody', scene);
    dark.diffuseColor = new B.Ie(.09, .095, .1); dark.specularColor = new B.Ie(.12, .12, .12);
    for (const n of graph.nodes) {
      if (!n.sig) continue;
      const body = [], lamps = { 0: { R: [], A: [], G: [] }, 1: { R: [], A: [], G: [] } };
      for (const o of n.out) {
        // feu au bord droit de la voie qui arrive (sens -o), à hauteur de la ligne d'arrêt, tourné vers les voitures
        const px = n.x + o.dx * (SLINE + .6) - o.rx * (o.hw + .7), pz = n.z + o.dz * (SLINE + .6) - o.rz * (o.hw + .7);
        const yaw = Math.atan2(o.dx, o.dz), grp = grpOf(o);
        const pole = MB.CreateCylinder('fwSigPole', { height: 3.6, diameter: .13, tessellation: 10 }, scene);
        pole.position.set(px, 1.8, pz);
        const head = MB.CreateBox('fwSigHead', { width: .38, height: 1.02, depth: .26 }, scene);
        head.position.set(px, 3.15, pz); head.rotation.y = yaw;
        const visor = MB.CreateBox('fwSigBack', { width: .62, height: 1.25, depth: .03 }, scene);   // plaque de contraste
        visor.position.set(px - o.dx * .14, 3.15, pz - o.dz * .14); visor.rotation.y = yaw;
        body.push(pole, head, visor);
        [['R', 3.47], ['A', 3.15], ['G', 2.83]].forEach(([col, y]) => {
          const d = MB.CreateDisc('fwSigLamp', { radius: .115, tessellation: 14 }, scene);
          d.position.set(px + o.dx * .135, y, pz + o.dz * .135); d.rotation.y = yaw + Math.PI;
          lamps[grp][col].push(d);
        });
      }
      for (const m of body) m.material = dark;
      const bm = Mesh.MergeMeshes(body, true, true);
      if (bm) { bm.name = 'fwSignals'; bm.isPickable = false; bm.receiveShadows = true; try { B.shadow && B.shadow.addShadowCaster(bm, false); } catch (e) { } bm.freezeWorldMatrix(); }
      for (const grp of [0, 1]) for (const col of ['R', 'A', 'G']) {
        const list = lamps[grp][col]; if (!list.length) continue;
        const mat = new B.ms('fwSigLamp' + grp + col, scene);
        mat.diffuseColor = new B.Ie(0, 0, 0); mat.specularColor = new B.Ie(0, 0, 0); mat.disableLighting = true; mat.backFaceCulling = false;
        mat.emissiveColor = new B.Ie(...LAMP[col][1]);
        for (const d of list) d.material = mat;
        const lm = list.length > 1 ? Mesh.MergeMeshes(list, true, true) : list[0];
        if (!lm) continue;
        lm.name = 'fwSigLamp'; lm.isPickable = false; lm.freezeWorldMatrix();
        sigMeshes.push({ n, grp, col, mat, on: null });
        st.lights++;
      }
    }
    updateLights();
  }
  function updateLights() {
    for (const s of sigMeshes) {
      const on = sigPhase(s.n, s.grp) === s.col;
      if (on !== s.on) { s.on = on; s.mat.emissiveColor.set(...LAMP[s.col][on ? 0 : 1]); }
    }
    for (const s of pedMeshes) {
      if (!s.X0) continue;
      const walk = pedPhase(s.X0).walk, on = s.col === 'G' ? walk : !walk;
      if (on !== s.on) { s.on = on; s.mat.emissiveColor.set(...PED[s.col][on ? 0 : 1]); }
    }
  }

  // ---------- marquages au sol ----------
  let RayC = null;
  function roadY(x, z) {
    try {
      if (!RayC) { const cam = scene.activeCamera; RayC = cam && cam.getForwardRay ? cam.getForwardRay(1).constructor : null; }
      if (!RayC) return .03;
      const hit = scene.pickWithRay(new RayC(new B.S(x, 2.5, z), new B.S(0, -1, 0), 4), m => m.isEnabled() && m.isVisible && m.getTotalVertices() > 0 && !/^fw(Marks|Skid|Beam|Sig)/.test(m.name));
      if (hit && hit.hit && hit.pickedPoint && hit.pickedPoint.y < .3 && hit.pickedPoint.y > -.3) return hit.pickedPoint.y;
    } catch (e) { }
    return .03;
  }
  function buildMarks() {
    const pos = [], idx = [];
    const quad = (x0, z0, x1, z1, w, y) => {   // bande de largeur w de (x0,z0) à (x1,z1), posée à la hauteur y
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < .05) return;
      const nx = -dz / L * w / 2, nz = dx / L * w / 2, v = pos.length / 3;
      pos.push(x0 + nx, y, z0 + nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x0 - nx, y, z0 - nz);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    };
    const roads = B.ar.roads || [];
    const inRoad = (x, z) => { for (const r of roads) if (x > Math.min(r[0], r[2]) && x < Math.max(r[0], r[2]) && z > Math.min(r[1], r[3]) && z < Math.max(r[1], r[3])) return true; return false; };
    const jcts = graph.nodes.filter(n => n.jct);
    const kitEnd = ((B.ca && B.ca.coastX) || 110) - 4;
    for (const s of graph.segs) {
      const y = Math.max(roadY(s.x0 + s.dx * s.len * .3, s.z0 + s.dz * s.len * .3), roadY(s.x0 + s.dx * s.len * .7, s.z0 + s.dz * s.len * .7)) + .006;
      const rx = s.dz, rz = -s.dx;
      // zones de carrefour à laisser libres
      const holes = [];
      for (const n of jcts) {
        const ax = n.x - s.x0, az = n.z - s.z0, along = ax * s.dx + az * s.dz, lat = ax * rx + az * rz;
        if (Math.abs(lat) < 2 && along > -14 && along < s.len + 14) holes.push([along - SLINE - .5, along + SLINE + .5]);
      }
      const free = (a, b) => { for (const [h0, h1] of holes) if (b > h0 && a < h1) return false; return true; };
      const P = (u, l) => [s.x0 + s.dx * u + rx * l, s.z0 + s.dz * u + rz * l];
      // ligne médiane : pointillés 3 m / 6 m en ville, continue sur les ponts et la route de Néo Cité
      const solid = s.hw > 6.6;
      if (solid) {
        let a = null;
        for (let u = 0; u <= s.len; u += 1) {
          const ok = free(u, u + 1) && u + 1 <= s.len;
          if (ok && a === null) a = u;
          if ((!ok || u + 1 > s.len - 1) && a !== null) { const [x0, z0] = P(a, 0), [x1, z1] = P(Math.min(u + 1, s.len), 0); quad(x0, z0, x1, z1, .14, y); a = null; }
        }
      } else {
        // le centre-ville a déjà sa ligne médiane (celle du jeu) : on ne la double pas
        const kitLine = (x, z) => (Math.abs(z) < 1 && x > -300 && x < kitEnd) || (Math.abs(x) < 1 && z > -300 && z < 300);
        for (let u = 2; u + 3 <= s.len - 1; u += 9) if (free(u, u + 3)) { const [x0, z0] = P(u, 0), [x1, z1] = P(u + 3, 0); if (!kitLine((x0 + x1) / 2, (z0 + z1) / 2)) quad(x0, z0, x1, z1, .14, y); }
      }
      // lignes de rive / de stationnement, interrompues aux carrefours et devant les rues qui arrivent
      const lp = lineOf(s.hw);
      for (const side of [1, -1]) {
        let a = null;
        for (let u = 0; u <= s.len; u += 1) {
          const [ox, oz] = P(u + .5, side * (s.hw + 1.6));
          const ok = u + 1 <= s.len && free(u, u + 1) && !inRoad(ox, oz);
          if (ok && a === null) a = u;
          if ((!ok || u + 1 > s.len - 1) && a !== null) { if (u + 1 - a > 2) { const [x0, z0] = P(a, side * lp), [x1, z1] = P(Math.min(u + 1, s.len), side * lp); quad(x0, z0, x1, z1, .12, y); } a = null; }
        }
      }
    }
    // passages piétons et lignes d'arrêt
    for (const n of jcts) {
      const y = roadY(n.x + 3, n.z + 3) + .006;
      for (const o of n.out) {
        const w = o.hw - .6;
        for (let l = -w + .25; l <= w - .2; l += 1.05) {
          quad(n.x + o.dx * ZEB0 + o.rx * l, n.z + o.dz * ZEB0 + o.rz * l, n.x + o.dx * ZEB1 + o.rx * l, n.z + o.dz * ZEB1 + o.rz * l, .5, y);
        }
        // ligne d'arrêt sur la voie qui arrive (à droite de -o, donc du côté -r)
        const lp = lineOf(o.hw);
        quad(n.x + o.dx * SLINE - o.rx * .15, n.z + o.dz * SLINE - o.rz * .15, n.x + o.dx * SLINE - o.rx * lp, n.z + o.dz * SLINE - o.rz * lp, .4, y);
      }
    }
    if (!pos.length) return;
    const m = new B.Re('fwMarks', scene);
    const nor = new Float32Array(pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
    m.setVerticesData('position', new Float32Array(pos), false);
    m.setVerticesData('normal', nor, false);
    m.setIndices(new Uint32Array(idx));
    const mat = new B.ms('fwMarkMat', scene);
    mat.diffuseColor = new B.Ie(.82, .82, .8); mat.specularColor = new B.Ie(.05, .05, .05);
    mat.backFaceCulling = false; mat.zOffset = -4;
    m.material = mat; m.isPickable = false; m.receiveShadows = true;
    m.metadata = { fwRender: false };
    m.freezeWorldMatrix();
    st.marks = idx.length / 6;
  }

  // ---------- les voitures du jeu garées en pleine voie → le long du trottoir ----------
  function parkKitCars() {
    for (const v of D.vehicles) {
      if (!(v instanceof K.xl) || v._fwTraffic || v === D.car || v.wrecked || Math.abs(v.speed || 0) > .3) continue;
      const p = v.position;
      for (const s of graph.segs) {
        const ax = p.x - s.x0, az = p.z - s.z0, along = ax * s.dx + az * s.dz;
        if (along < 2 || along > s.len - 2) continue;
        const lat = ax * s.dz - az * s.dx;
        if (Math.abs(lat) > s.hw - .3) continue;
        const half = v.def && v.def.bike ? .45 : v.size[0] / 2, target = s.hw - half - .2;
        if (Math.abs(lat) >= target - .1) break;
        // trop près d'un carrefour : on la laisse (elle reste là où le jeu l'a mise)
        let nearJ = false;
        for (const n of graph.nodes) if (n.jct && Math.hypot(n.x - p.x, n.z - p.z) < SLINE + 4) nearJ = true;
        if (nearJ) break;
        const side = Math.abs(lat) > .3 ? Math.sign(lat) : (Math.sin(v.yaw) * s.dx + Math.cos(v.yaw) * s.dz >= 0 ? 1 : -1);
        const nx = s.x0 + s.dx * along + s.dz * side * target, nz = s.z0 + s.dz * along - s.dx * side * target;
        try { v.teleport(nx, nz, v.yaw); st.parked++; } catch (e) { }
        break;
      }
    }
  }

  // ---------- obstacles devant ----------
  const people = [];
  // d'autres véhicules qui ne sont pas des voitures du jeu (les bus de la ville, fusion/eco.js) :
  // chaque fournisseur rend des points [x, z, demi-longueur, demi-largeur, étiquette] ; l'étiquette
  // ressemble à une voiture (size, speed) et porte isBus / bus / why
  const obsFns = [];
  let EXTRA = [];
  // d'autres points où la circulation doit continuer de rouler (les pilotes d'une mission, loin du joueur)
  const focusFns = [];
  let FOC = [];
  function collectExtra() {
    const out = [];
    for (const f of obsFns) { try { const a = f(); if (a) for (const o of a) out.push(o); } catch (e) { } }
    EXTRA = out;
  }
  function collectPeople() {
    people.length = 0;
    try { window.__fwLife && __fwLife.eachPerson((x, y, z) => people.push(x, z)); } catch (e) { }
    const npcs = D.npcs; if (npcs) for (const n of npcs) { if (n.alive === false) continue; const p = n.position || (n.root && n.root.position); if (p) people.push(p.x, p.z); }
  }
  function gapAhead(c, hx, hz) {
    const car = c.car, p = car.position, half = car.size[2] / 2, myW = car.size[0] / 2;
    const grow = Math.abs(car.steer) > .15 ? 1.6 : 1;
    const av = c.avoid ? c.avoid.obj : null;
    let gap = 1e9, who = null, bx = 0, bz = 0, bw = 0;
    const consider = (qx, qz, qhalf, wide, tag) => {
      const rx = qx - p.x, rz = qz - p.z, f = rx * hx + rz * hz;
      if (f <= 0 || f > 50) return;
      const l = Math.abs(rx * hz - rz * hx);
      if (l < myW + wide + .35 + Math.min(.6, f * .02) * grow) { const gg = f - half - qhalf; if (gg < gap) { gap = gg; who = tag; bx = qx; bz = qz; bw = wide; } }
    };
    for (const v of D.vehicles) if (v !== car && v !== av) consider(v.position.x, v.position.z, v.size[2] / 2, v.size[0] / 2, v);
    for (const o of EXTRA) { const tg = o[4]; if (av && tg && av.bus && tg.bus === av.bus) continue; consider(o[0], o[1], o[2], o[3], tg); }
    const g = G; if (g && !D.car && av !== 'player') consider(g.position.x, g.position.z, .4, .35, 'player');
    for (let i = 0; i < people.length; i += 2) {
      const x = people[i], z = people[i + 1];
      if (av === 'person' && Math.abs(x - c.avoid.x) < 1.2 && Math.abs(z - c.avoid.z) < 1.2) continue;
      consider(x, z, .3, .3, 'person');
    }
    c.blk = who; c.bx = bx; c.bz = bz; c.bw = bw;
    return gap;
  }
  // l'obstacle attend-il lui aussi normalement (file au feu, au carrefour) ? alors on ne le double pas
  function legitWait(b) {
    if (b && typeof b === 'object' && b.isBus) return b.why !== 'stop' && b.why !== 'free';
    if (!b || typeof b !== 'object' || !b._fwTraffic) return false;
    const c2 = b._fwC;
    return !!(c2 && !c2.parked && c2.why && c2.why !== 'free' && (c2.blockedT || 0) < 20 && cars.includes(c2));
  }
  // contournement par la gauche (ou par la droite s'il y a la place) d'un obstacle immobile
  function tryAvoid(c, e, t) {
    const car = c.car, myW = car.size[0] / 2, myH = car.size[2] / 2, b = c.blk;
    const ax = c.bx - e.a.x, az = c.bz - e.a.z, along = ax * e.dx + az * e.dz;
    const lat = ax * e.rx + az * e.rz - e.lane;              // > 0 : côté trottoir de notre voie
    const bH = b && typeof b === 'object' ? b.size[2] / 2 : .4;
    const need = myW + c.bw + .5;
    let off = Math.min(0, lat - need);
    if (lat < -.2) { const r = lat + need; if (e.lane + r + myW < e.hw - .25) off = r; }
    if (off < -(2 * e.lane + 1.3)) return false;              // pas la place : on attend
    const end = along + bH + myH + 5;
    if (e.b.jct && end > e.len - STOP + 1) return false;      // pas de dépassement dans le carrefour
    // la bande qu'on va occuper doit être libre, et personne ne doit arriver en face
    const myLat = e.lane + off;
    for (const v of D.vehicles) {
      if (v === car || v === b) continue;
      const rx = v.position.x - e.a.x, rz = v.position.z - e.a.z, f = rx * e.dx + rz * e.dz - t, l = rx * e.rx + rz * e.rz;
      const vw = v.size[0] / 2;
      if (Math.abs(l - myLat) < myW + vw + .3 && f > -6 && f < end - t + 6) return false;
      if (myLat - myW < .3 && l < 0 && f > 0 && f < end - t + 70) {
        const vv = v.body && v.body.getLinearVelocity ? v.body.getLinearVelocity() : null;
        if (vv && vv.x * e.dx + vv.z * e.dz < -1) return false;   // voiture qui arrive en face
      }
    }
    for (const o of EXTRA) {
      const tg = o[4]; if (tg && b && tg.bus && tg.bus === b.bus) continue;
      const rx = o[0] - e.a.x, rz = o[1] - e.a.z, f = rx * e.dx + rz * e.dz - t, l = rx * e.rx + rz * e.rz;
      if (Math.abs(l - myLat) < myW + o[3] + .3 && f > -6 - o[2] && f < end - t + 6 + o[2]) return false;
      if (myLat - myW < .3 && l < 0 && f > 0 && f < end - t + 70 && tg && (tg.vx || 0) * e.dx + (tg.vz || 0) * e.dz < -1) return false;
    }
    c.avoid = { obj: b, x: c.bx, z: c.bz, e, until: end, rear: along - bH - myH };
    c.offT = off; st.passes++;
    return true;
  }
  // klaxon (synthétisé, court) quand le joueur bloque la route
  let actx = null;
  function honk(c) {
    if (clock - (c.honkT || -9) < 3.2) return;
    c.honkT = clock;
    try { if (localStorage.getItem('kit-sound') === 'off') return; } catch (e) { }
    const pl = D.car || G; if (!pl) return;
    const d = Math.hypot(pl.position.x - c.car.position.x, pl.position.z - c.car.position.z);
    if (d > 40) return;
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      actx = actx || new A(); if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime, g = actx.createGain(), f = actx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 1900; f.Q.value = .8;
      const vol = .085 * Math.max(.15, 1 - d / 40), dur = Math.random() < .5 ? .3 : .55, k = c.car.size[0] > 1.9 ? .78 : 1;
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + .015);
      g.gain.setValueAtTime(vol, t0 + dur); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur + .07);
      for (const fr of [415, 523]) { const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr * k; o.connect(f); o.start(t0); o.stop(t0 + dur + .09); }
      f.connect(g); g.connect(actx.destination);
      st.honks++;
    } catch (e) { }
  }
  // quelqu'un arrive en face sur le carrefour (pour tourner à gauche, on le laisse passer)
  function oncoming(n, e) {
    const straight = n.out.find(o => o.dx * e.dx + o.dz * e.dz > .9);
    const inc = straight && straight.rev; if (!inc) return false;
    for (const c2 of cars) {
      if (c2.parked || c2.e !== inc) continue;
      const sp = c2.car.speed;
      if (sp > 1.5 && inc.len - (c2.t || 0) < 38) return true;
    }
    const pc = D.car;
    if (pc) {
      const rx = pc.position.x - n.x, rz = pc.position.z - n.z, f = rx * e.dx + rz * e.dz, l = rx * e.rx + rz * e.rz;
      if (f > 0 && f < 45 && l < 0 && l > -8) return true;
    }
    return false;
  }

  // ---------- pilotage ----------
  const tp = { x: 0, z: 0 };
  function recycle(c, what) {
    const pl = D.car || G; if (!pl) return false;
    const sp = spawnSpot(pl.position.x, pl.position.z);
    if (!sp) return false;
    place(c, sp); st[what]++;
    return true;
  }
  function inView(p) {
    const cam = scene.activeCamera; if (!cam) return false;
    const f = cam.getDirection(new B.S(0, 0, 1)), dx = p.x - cam.position.x, dy = p.y - cam.position.y, dz = p.z - cam.position.z, d = Math.hypot(dx, dy, dz) || 1;
    const eng = scene.getEngine(), asp = eng.getRenderWidth() / Math.max(1, eng.getRenderHeight());
    const half = Math.min(1.45, Math.atan(Math.tan((cam.fov || .8) / 2) * Math.max(1, asp)) + .2);
    return (dx * f.x + dy * f.y + dz * f.z) / d > Math.cos(half);
  }
  // demi-tour en trois manœuvres au bout d'une route sans issue (marche avant braquée à gauche,
  // marche arrière braquée à droite, puis on repart dans l'autre sens)
  function uturn(c, e, dt) {
    const car = c.car, p = car.position, v = car.speed, yaw = car.yaw, ai = car.ai, u = c.ut;
    u.tm += dt; u.all = (u.all || 0) + dt;
    if (u.all > 30) {                                         // manœuvre impossible : on abandonne
      const pl = D.car || G;
      if (!(pl && Math.hypot(pl.position.x - p.x, pl.position.z - p.z) > 40 && recycle(c, 'rescued'))) { c.ut = null; c.e = e.rev; c.next = pickNext(e.rev); }
      return;
    }
    const dYaw = Math.atan2(Math.sin(yaw - u.y0), Math.cos(yaw - u.y0));
    const lat = (p.x - e.a.x) * e.rx + (p.z - e.a.z) * e.rz, along = (p.x - e.a.x) * e.dx + (p.z - e.a.z) * e.dz;
    const hl = car.size[2] / 2, hw = car.size[0] / 2, sweep = hl * Math.abs(Math.sin(dYaw)) + hw * Math.abs(Math.cos(dYaw));
    const lim = e.hw - sweep - .35;
    const hx = Math.sin(yaw), hz = Math.cos(yaw);
    const safe = u.ph === 2 ? gapAhead(c, -hx, -hz) > 1.2 : gapAhead(c, hx, hz) > 1.2;
    let thr = 0, steer = 0, hb = false;
    if (Math.abs(dYaw) > 2.5) {                               // on est retourné : on repart sur la voie d'en face
      c.ut = null; c.e = e.rev; c.next = pickNext(e.rev); c.avoid = null; c.off = c.offT = 0; c.gap = undefined; c.stuck = 0;
      return;
    }
    if (u.ph === 1) {                                         // avant, braqué à gauche
      steer = -1; thr = Math.abs(v) < 2 ? .32 : 0;
      if (lat < -lim || along > e.len + 1.5 || u.tm > 7) { u.ph = 2; u.tm = 0; }
    } else {                                                  // arrière, braqué à droite
      steer = 1; thr = v > -1.8 ? -.38 : 0;
      if (lat > lim || along < e.len - 28 || u.tm > 7) { u.ph = 1; u.tm = 0; }
    }
    if (!safe) { thr = 0; hb = true; }
    ai.throttle = thr; ai.steer = steer; ai.handbrake = hb;
    c.why = 'uturn'; c.vt = 2; c.t = along;
  }
  function drive(c, dt) {
    const car = c.car, p = car.position;
    let e = c.e;
    if (c.ut) { uturn(c, e, dt); return; }
    let t = (p.x - e.a.x) * e.dx + (p.z - e.a.z) * e.dz;
    // dans un virage, on passe sur la voie suivante dès qu'on en est plus près que de la sienne
    let sw = t > e.len - .5;
    if (!sw && t > e.len - JR && c.next !== e.rev) {
      const nx = c.next;
      const latE = Math.abs((p.x - e.a.x) * e.rx + (p.z - e.a.z) * e.rz - e.lane), latN = Math.abs((p.x - nx.a.x) * nx.rx + (p.z - nx.a.z) * nx.rz - nx.lane);
      if (latN < latE - .2 && (p.x - nx.a.x) * nx.dx + (p.z - nx.a.z) * nx.dz > -2) sw = true;
    }
    // route sans issue devant : si le joueur ne voit pas la voiture, elle repart ailleurs ; sinon demi-tour
    if (c.next === e.rev && e.b.out.length <= 1 && e.len - t < 24) {
      const pl = D.car || G, dpl = pl ? Math.hypot(pl.position.x - p.x, pl.position.z - p.z) : 1e9;
      if ((dpl > 80 || (dpl > 30 && !inView(p))) && recycle(c, 'recycled')) return;
      if (e.len - t < 9 && Math.abs(car.speed) < 1.2) { c.ut = { ph: 1, y0: car.yaw, tm: 0 }; st.uturns = (st.uturns || 0) + 1; uturn(c, e, dt); return; }
    }
    if (sw) {
      const r0 = resv.get(e.b); if (r0 && r0.c === c) c.leaving = e.b;
      if (c.next === e.rev && e.b.out.length <= 1) { c.ut = { ph: 1, y0: car.yaw, tm: 0 }; uturn(c, e, dt); return; }
      c.e = e = c.next; c.next = pickNext(e); c.avoid = null; c.offT = 0;
      t = (p.x - e.a.x) * e.dx + (p.z - e.a.z) * e.dz;
    }
    if (c.leaving && Math.hypot(p.x - c.leaving.x, p.z - c.leaving.z) > 11) { const r1 = resv.get(c.leaving); if (r1 && r1.c === c) resv.delete(c.leaving); c.leaving = null; }
    // fin du dépassement (obstacle dépassé, ou il s'est mis à rouler)
    if (c.avoid) {
      const o = c.avoid.obj;
      if (t > c.avoid.until || (o && typeof o === 'object' && Math.abs(o.speed || 0) > 1.5 && t < c.avoid.rear)) { c.avoid = null; c.offT = 0; }
    }
    c.off = (c.off || 0) + clamp((c.offT || 0) - (c.off || 0), -dt * 1.8, dt * 1.8);
    const v = car.speed, yaw = car.yaw, hx = Math.sin(yaw), hz = Math.cos(yaw);
    const L = 6 + Math.abs(v) * .55;
    const deadEnd = c.next === e.rev && e.b.out.length <= 1;
    lanePoint(e, t + L, deadEnd ? null : c.next, tp, deadEnd ? Math.min(.9, e.hw - e.lane - car.size[0] / 2 - .4) : c.off);
    let ang = Math.atan2(tp.x - p.x, tp.z - p.z) - yaw;
    ang = Math.atan2(Math.sin(ang), Math.cos(ang));
    const steer = Math.max(-1, Math.min(1, ang * 2.4));
    // vitesse voulue
    let vt = e.speed, why = 'free';
    const toEnd = e.len - t, turn = c.next.dx * e.dx + c.next.dz * e.dz, n = e.b;
    const STOPc = Math.max(STOP, SLINE + car.size[2] / 2 + .3);     // l'avant juste avant la ligne d'arrêt
    if (deadEnd) { const v2 = Math.sqrt(5 * Math.max(0, toEnd - 6)); if (v2 < vt) { vt = v2; why = 'deadend'; } }
    else if (turn < .8) { const v2 = 4.5 + Math.sqrt(5 * Math.max(0, toEnd - 8)); if (v2 < vt) { vt = v2; why = 'turn'; } }
    if (n.sig) {
      // feu : rouge → arrêt à la ligne ; orange → arrêt seulement si on peut s'arrêter sans piler
      const s = sigPhase(n, grpOf(e)), stopAt = toEnd - STOPc;
      if (s !== 'G' && stopAt > -1.5 && (s === 'R' || stopAt > v * v / 7)) {
        const v2 = Math.sqrt(6 * Math.max(0, stopAt)); if (v2 < vt) { vt = v2; why = 'red'; }
        if (Math.abs(v) < .3 && stopAt < 3) st.reds++;
      } else if (s === 'G' && c.next !== e.rev && (e.dx * c.next.dz - e.dz * c.next.dx) > .5 && toEnd < STOP + 4 && oncoming(n, e)) {
        const v2 = Math.sqrt(6 * Math.max(0, toEnd - STOP + 3)); if (v2 < vt) { vt = v2; why = 'yield'; }   // tourne à gauche : on laisse passer en face
      }
    } else if (c.next !== e.rev && n.jct && toEnd < STOP + 7) {
      // carrefour sans feux : un seul à la fois
      const r = resv.get(n);
      const valid = r && r.c !== c && (r.c.isBus ? clock - r.t < 14 : cars.includes(r.c) && !r.c.parked && (r.c.e.b === n || r.c.leaving === n) && clock - r.t < 9);
      if (!valid) resv.set(n, { c, t: r && r.c === c ? r.t : clock });
      else { const v2 = Math.sqrt(6 * Math.max(0, toEnd - STOPc)); if (v2 < vt) { vt = v2; why = 'junction'; } st.waits++; }
    }
    // passages piétons : quelqu'un traverse → on s'arrête avant les bandes ; quelqu'un attend au bord (sans feux) → on le
    // laisse passer si l'on peut encore s'arrêter en douceur (sinon on passe, et il attend la voiture suivante)
    {
      const hl = car.size[2] / 2 + .9;
      let yx = null, stopP = false;
      const chk = (X, d) => {
        if (!X || d > 48) return;
        const on = X.onT > clock, want = !X.sig && X.wantT > clock;
        if (!on && !want) return;
        if (d < (on ? -1.4 : -.6)) return;                     // déjà sur les bandes : on dégage
        if (!on && c.yx !== X && d < v * v / 5 + 1) return;
        if (!on) yx = X;
        const v2 = Math.sqrt(5 * Math.max(0, d)); if (v2 < vt) { vt = v2; why = 'ped'; stopP = true; }
      };
      chk(e.xA, XW - XH - t - hl);
      chk(e.xB, e.len - XW - XH - t - hl);
      if (c.next && c.next !== e.rev) chk(c.next.xA, e.len - t + XW - XH - hl);
      if (yx && c.yx !== yx) st.pedYields++;
      c.yx = yx;
      if (stopP && Math.abs(v) < .3 && !c.pedStop) { c.pedStop = true; st.pedStops++; } else if (!stopP) c.pedStop = false;
    }
    if (tick % 3 === 0 || c.gap === undefined) c.gap = gapAhead(c, hx, hz);
    // quelqu'un nous fait face sur notre voie (à contresens, ou qui manœuvre pour la quitter) : on s'arrête à bonne
    // distance, et on ne regagne pas le terrain qu'il nous laisse en reculant (il en a besoin pour reprendre sa voie).
    // (une voiture garée tête-bêche, immobile depuis un moment, redevient un obstacle ordinaire : on la contourne)
    const bk = c.blk, bo = bk && typeof bk === 'object' && c.gap < 45 ? bk : null;
    const face = !!bo && typeof bo.yaw === 'number' && Math.sin(bo.yaw) * hx + Math.cos(bo.yaw) * hz < -.3;
    if (face && c.faceQ === bo) c.faceStill = Math.abs(bo.speed || 0) < .3 ? (c.faceStill || 0) + dt : 0; else { c.faceQ = face ? bo : null; c.faceStill = 0; }
    const head = face && c.faceStill < 6;
    if (head && c.gap < 22 && Math.abs(v) < .5) c.headHold = bo;
    if (c.headHold && (c.headHold !== bo || !head || c.gap > 26)) c.headHold = null;
    if (c.gap < 45) {
      let v2 = c.headHold ? 0 : Math.sqrt(7 * Math.max(0, c.gap - (head ? 9 : 4.5)));
      if (bo && !face && bo.speed > 1) v2 = Math.min(v2, bo.speed + Math.max(0, c.gap - 6) * .45);
      if (v2 < vt) { vt = v2; why = 'gap'; }
    }
    if (c.avoid) {
      if (vt > 7) vt = 7;                                     // on double au pas
      const latNow = (p.x - e.a.x) * e.rx + (p.z - e.a.z) * e.rz, want = e.lane + (c.offT || 0);
      if (Math.abs(latNow - want) > .45) vt = Math.min(vt, 1.2 + Math.max(0, c.avoid.rear - t - 1) * .45);
    }
    if (Math.abs(ang) > 1.2 && vt > 3) { vt = 3; why = 'angle'; }
    c.why = why; c.vt = vt;
    // derrière un obstacle immobile : klaxon si c'est le joueur, puis on le contourne
    if (why === 'gap' && c.gap < 14 && c.blk) {
      const moved = Math.hypot(c.bx - (c.lbx || 0), c.bz - (c.lbz || 0)) > .6;
      if (c.blk !== c.lastB || moved) { c.lastB = c.blk; c.lbx = c.bx; c.lbz = c.bz; c.waitT = 0; }
      else c.waitT = (c.waitT || 0) + dt;
      const b = c.blk, isPl = b === 'player' || b === D.car;
      if (isPl && c.waitT > 1 && Math.abs(v) < 1) honk(c);
      const patience = b === 'person' ? 5 : isPl ? 4 : 1.5;
      if (!c.avoid && !c.headHold && c.waitT > patience && !legitWait(b)) tryAvoid(c, e, t);
    } else if (why !== 'gap') { c.waitT = 0; c.lastB = null; }
    let thr, hb = false;
    const dv = vt - v;
    thr = dv > 0 ? Math.min(1, dv * .4) : Math.max(-1, dv * .5);
    if (v < 1 && thr < 0) { thr = 0; hb = vt < .3; }
    // coincé (contre un mur, une voiture garée) : marche arrière un instant
    if (vt > 2 && Math.abs(v) < .4) c.stuck = (c.stuck || 0) + dt; else c.stuck = Math.max(0, (c.stuck || 0) - dt);
    if (c.stuck > 3 && c.stuck < 4.5) { thr = -1; hb = false; }
    else if (c.stuck >= 4.5) c.stuck = 0;
    // bloquée très longtemps et loin du joueur : elle repart ailleurs (hors de sa vue)
    if (Math.abs(v) < .5) c.blockedT = (c.blockedT || 0) + dt; else if (Math.abs(v) > 2) c.blockedT = 0;
    if (c.blockedT > (why === 'red' ? 90 : why === 'gap' ? 30 : 12)) {
      const pl = D.car || G;
      if (pl && Math.hypot(pl.position.x - p.x, pl.position.z - p.z) > 70 && recycle(c, 'rescued')) return;
      c.blockedT = 0;
    }
    const ai = car.ai || (car.ai = { throttle: 0, steer: 0, handbrake: false, up: false, down: false });
    ai.throttle = thr; ai.steer = c.stuck > 3 ? -steer : steer; ai.handbrake = hb;
    c.t = t;
  }

  // ---------- apparition ----------
  function wantCount() {
    if (WANT_Q) return WANT_Q;
    let lvl = 1;
    try { const s = window.__fwPerf && __fwPerf.stats(); if (s && s.level >= 0) lvl = s.level; } catch (e) { }
    const phone = matchMedia('(pointer: coarse)').matches;
    return Math.round([14, 12, 10, 7, 5][Math.min(4, lvl)] * (phone ? .6 : 1));
  }
  function spawnSpot(px, pz) {
    const cam = scene.activeCamera, cf = cam ? cam.getDirection(new B.S(0, 0, 1)) : null;
    for (let k = 0; k < 40; k++) {
      const e = graph.edges[Math.floor(Math.random() * graph.edges.length)];
      if (e.len < 25) continue;
      const u = 6 + Math.random() * (e.len - 12);
      if (e.b.jct && u > e.len - STOP - 6) continue;           // pas au milieu d'un carrefour
      if (e.a.jct && u < STOP + 2) continue;
      const q = lanePoint(e, u, null, { x: 0, z: 0 });
      const d = Math.hypot(q.x - px, q.z - pz);
      if (d < 90 || d > 240) continue;
      if (cf && d < 170 && ((q.x - px) * cf.x + (q.z - pz) * cf.z) / d > .35) continue;   // pas sous les yeux du joueur
      let free = true;
      for (const v of D.vehicles) if (Math.hypot(v.position.x - q.x, v.position.z - q.z) < 14) { free = false; break; }
      // ni juste sous le nez d'un pilote de mission (il arrive à 130 km/h : une voiture qui apparaît 15 m devant lui…)
      if (free) for (const f of FOC) if (Math.hypot(f[0] - q.x, f[1] - q.z) < 80) { free = false; break; }
      if (free) for (const o of EXTRA) if (Math.hypot(o[0] - q.x, o[1] - q.z) < 16) { free = false; break; }
      if (!free) continue;
      return { e, u, x: q.x, z: q.z, yaw: Math.atan2(e.dx, e.dz) };
    }
    return null;
  }
  function pickKind() {
    let tot = 0; for (const [, w] of KINDS) tot += w;
    let r = Math.random() * tot;
    for (const [k, w] of KINDS) { r -= w; if (r <= 0) return k; }
    return 'kia';
  }
  function place(c, sp) {
    for (const [n, r] of resv) if (r.c === c) resv.delete(n);
    c.e = sp.e; c.next = pickNext(sp.e); c.t = sp.u; c.stuck = 0; c.gap = undefined; c.leaving = null;
    c.avoid = null; c.off = c.offT = 0; c.waitT = 0; c.blockedT = 0; c.lastB = null; c.why = 'free'; c.ut = null; c.yx = null; c.pedStop = false;
    const car = c.car;
    try { car.repair && car.repair(); } catch (e) { }
    car.teleport(sp.x, sp.z, sp.yaw);
    const fwdV = new B.S(Math.sin(sp.yaw), 0, Math.cos(sp.yaw)).scale(c.e.speed * .7);
    car.body.setLinearVelocity(fwdV); car.prevV.copyFrom(fwdV);
  }
  async function create(sp) {
    creating = true;
    try {
      const key = pickKind();
      const car = await K.xl.create(scene, B.shadow, key, sp.x, sp.z, sp.yaw);
      car.ai = { throttle: 0, steer: 0, handbrake: false, up: false, down: false };
      car._fwTraffic = true;
      car.onCrash = dv => { if (D.car === car) { const a = D.cam; if (a) a.shake = Math.max(a.shake || 0, Math.min(1, dv / 15)); if (dv > 8 && G) G.crashHurt((dv - 8) * 4); } };
      car.onExplode = () => { if (D.car === car && window.__press) { __press('KeyF'); G && G.crashHurt(150); } };
      D.vehicles.push(car);
      const c = { car, key };
      car._fwC = c;
      cars.push(c); st.spawned++;
      place(c, sp);
    } catch (e) { st.err = 'create ' + (e && e.message || e); }
    creating = false;
  }
  function manage() {
    const pl = D.car || G; if (!pl) return;
    const px = pl.position.x, pz = pl.position.z;
    st.want = wantCount();
    const F = [];
    for (const f of focusFns) { try { const a = f(); if (a) for (const q of a) F.push(q); } catch (e) { } }
    FOC = F;
    // voitures prises par le joueur, détruites ou trop loin
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i], car = c.car;
      if (D.car === car) { cars.splice(i, 1); car.ai = null; st.taken++; continue; }   // le joueur l'a prise : elle est à lui
      if (car.wrecked) { cars.splice(i, 1); car.ai = null; continue; }                  // l'épave reste où elle est
      const d = Math.hypot(car.position.x - px, car.position.z - pz);
      if (d > 300 || car.position.y < -5 || (cars.length > st.want && d > 150)) {
        const sp = spawnSpot(px, pz);
        if (sp && cars.length <= st.want) { place(c, sp); st.recycled++; }
        else if (d > 300) {
          // loin de tout le monde, elle s'arrête là où elle est (pour économiser le calcul) ;
          // près d'un pilote, elle continue de rouler (sinon elle lui barrerait la route, arrêtée en pleine voie)
          let dF = 1e9; for (const q of F) dF = Math.min(dF, Math.hypot(car.position.x - q[0], car.position.z - q[1]));
          if (dF > 250 || car.position.y < -5) { car.ai = { throttle: 0, steer: 0, handbrake: true, up: false, down: false }; c.parked = true; }
          else c.parked = false;
        }
      } else c.parked = false;
    }
    const now = performance.now();
    if (!creating && cars.filter(c => !c.parked).length < st.want && now - lastSpawn > 900) {
      lastSpawn = now;
      const parked = cars.find(c => c.parked);
      const sp = spawnSpot(px, pz);
      if (sp) { if (parked) { place(parked, sp); parked.parked = false; st.recycled++; } else create(sp); }
    }
    st.cars = cars.length; st.active = cars.filter(c => !c.parked).length;
  }

  function install() {
    const kb = window.__kitB, kv = window.__kitV, kd = window.__kitDbg;
    if (!kb || !kb.scene || !kv || !kd || !kd.g) return false;
    let veh;
    try { veh = kd.vehicles; } catch (e) { return false; }
    if (!Array.isArray(veh) || !veh.length || !kb.ar || !kb.ar.lanes || !kb.ar.lanes.length) return false;
    if (CARS_ON && (!window.__fwDrive || !__fwDrive.stats.patched)) return false;    // on attend la nouvelle conduite
    B = kb; K = kv; D = kd; scene = kb.scene; G = kd.g;
    graph = buildGraph(kb.ar.lanes, kb.ar.roads || []);
    if (!graph.edges.length) { st.err = 'no lanes'; return true; }
    try { buildXings(); } catch (e) { st.err = 'xings ' + e; }
    try { buildMarks(); } catch (e) { st.err = 'marks ' + e; }
    try { buildLights(); } catch (e) { st.err = 'lights ' + e; }
    try { buildPedLights(); updateLights(); } catch (e) { st.err = 'pedlights ' + e; }
    // (même sans la circulation : les bus, les pilotes des missions et le voleur roulent sur ces voies)
    try { parkKitCars(); } catch (e) { st.err = 'park ' + e; }
    scene.onBeforeStepObservable.add(() => {
      tick++; clock += 1 / 60;
      if (tick % 10 === 0) updateLights();
      if (tick % 3 === 0) collectExtra();                 // (les bus roulent même sans circulation : les pilotes les voient)
      if (!CARS_ON) return;
      if (tick % 6 === 0) collectPeople();
      if (tick % 30 === 0) manage();
      for (const c of cars) if (!c.parked && D.car !== c.car && !c.car.wrecked) { try { drive(c, 1 / 60); } catch (e) { st.err = 'drive ' + e; } }
    }, undefined, true);
    return true;
  }
  // on démarre une fois le monde chargé (après le choix du personnage)
  const iv = setInterval(() => {
    try {
      const cs = document.getElementById('charsel');
      if (cs && !cs.hidden) return;
      if (install()) clearInterval(iv);
    } catch (e) { st.err = String(e); clearInterval(iv); console.warn('fusion traffic', e); }
  }, 1000);

  function blkInfo(c) {
    const b = c.blk; if (!b) return null;
    if (typeof b === 'string') return b;
    if (!b.position) return { kind: b.isBus ? 'bus' : 'obj', key: b.isBus ? 'bus' + b.bus : '?', kmh: Math.round((b.speed || 0) * 3.6) };   // un bus (point d'obstacle d'eco.js)
    return { kind: b._fwTraffic ? 'traffic' : (b === D.car ? 'playercar' : 'kit'), key: (b._fw && b._fw.key) || '?', at: [Math.round(b.position.x), Math.round(b.position.z)], kmh: Math.round((b.speed || 0) * 3.6), wrecked: !!b.wrecked };
  }
  window.__fwTraffic = {
    stats: st,
    // ---- pour les bus de la ville (fusion/eco.js) ----
    // un fournisseur de points d'obstacles : () => [[x, z, demi-longueur, demi-largeur, étiquette], ...]
    addObstacles(fn) { if (typeof fn === 'function') obsFns.push(fn); },
    // les obstacles de ces fournisseurs (les bus), relevés 20 fois par seconde : [[x, z, demi-longueur, demi-largeur, étiquette], ...]
    get extra() { return EXTRA; },
    // ---- pour les missions (fusion/missions.js) ----
    // des points [[x, z], ...] autour desquels la circulation continue de rouler, même loin du joueur
    addFocus(fn) { if (typeof fn === 'function') focusFns.push(fn); },
    // un point est-il dans le champ de la caméra ?
    seen(x, y, z) { try { return !!scene && inView({ x, y, z }); } catch (e) { return true; } },
    get ready() { return !!graph; },
    get clock() { return clock; },
    // ---- pour les passants (fusion/life.js) ----
    // les passages piétons à moins de r mètres d'un point (centre des bandes, sens de la route, sens de la traversée)
    xings(x, z, r) {
      const out = [];
      for (const X of XINGS) if (Math.hypot(X.x - x, X.z - z) < r) out.push({ id: X.id, x: X.x, z: X.z, dx: X.dx, dz: X.dz, ax: X.ax, az: X.az, hw: X.hw, half: XH, sig: X.sig });
      return out;
    },
    // un passant attend au bord ('want') ou traverse ('on') : les voitures le savent pendant 0,7 s (à redire)
    xingFlag(id, kind) { const X = XINGS[id]; if (!X) return; if (kind === 'on') { X.onT = clock + .7; X.used++; } else X.wantT = clock + .7; },
    xingOK(id, secs) { const X = XINGS[id]; return !!X && !!graph && xingOK(X, secs || 9); },
    // le feu pour piétons d'un passage : 'walk' (vert), 'stop' (rouge) ou null (pas de feu)
    pedLight(id) { const X = XINGS[id]; return X && X.sig ? (pedPhase(X).walk ? 'walk' : 'stop') : null; },
    // un bus (fusion/eco.js) à d mètres des bandes, à la vitesse v : doit-il s'arrêter ? (quelqu'un traverse, ou attend
    // au bord et le bus peut s'arrêter en douceur ; who : le bus, qui garde sa décision)
    xingStop(id, d, v, who) {
      const X = XINGS[id]; if (!X) return false;
      const on = X.onT > clock;
      if (d < (on ? -1.4 : -.6)) { if (X.busBy === who) X.busBy = null; return false; }   // déjà sur les bandes : il dégage
      if (on) return true;
      if (X.sig || !(X.wantT > clock)) { if (X.busBy === who) X.busBy = null; return false; }
      if (X.busBy === who || d > v * v / 4 + 1) { X.busBy = who; X.busT = clock + .4; return true; }
      return false;
    },
    get xingList() { return XINGS.map(X => ({ id: X.id, at: [Math.round(X.x * 10) / 10, Math.round(X.z * 10) / 10], node: X.n.id, hw: X.hw, sig: X.sig, grp: X.grp, used: X.used, want: X.wantT > clock, on: X.onT > clock })); },
    // le carrefour le plus proche d'un point (à moins de r mètres) : son numéro, ou -1
    nodeNear(x, z, r) {
      if (!graph) return -1;
      let best = -1, bd = r || 6;
      for (const n of graph.nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n.id; } }
      return best;
    },
    nodeInfo(i) { const n = graph && graph.nodes[i]; return n ? { x: n.x, z: n.z, out: n.out.length, sig: !!n.sig, jct: !!n.jct } : null; },
    // la couleur du feu d'un carrefour pour un axe (0 : nord-sud, 1 : est-ouest) : 'G', 'A', 'R' ou null (pas de feu)
    phase(i, grp) { const n = graph && graph.nodes[i]; return n && n.sig ? sigPhase(n, grp) : null; },
    // un carrefour sans feux, un seul à la fois : le bus le réserve (false : une voiture y est déjà engagée)
    reserve(i, owner) {
      const n = graph && graph.nodes[i]; if (!n || !owner) return true;
      const r = resv.get(n);
      const valid = r && r.c !== owner && (r.c.isBus ? clock - r.t < 14 : cars.includes(r.c) && !r.c.parked && (r.c.e.b === n || r.c.leaving === n) && clock - r.t < 9);
      if (valid) return false;
      resv.set(n, { c: owner, t: clock });                 // (le bus la tient tant qu'il la redemande)
      return true;
    },
    release(i, owner) { const n = graph && graph.nodes[i]; if (!n) return; const r = resv.get(n); if (r && r.c === owner) resv.delete(n); },
    // une voiture de la circulation qui bloque un bus depuis longtemps : elle repart ailleurs (hors de la vue du joueur)
    recycleCar(car) {
      const c = car && car._fwC; if (!c || !cars.includes(c) || D.car === car) return false;
      const pl = D.car || G; if (pl && Math.hypot(pl.position.x - car.position.x, pl.position.z - car.position.z) < 70 && inView(car.position)) return false;
      return recycle(c, 'rescued');
    },
    get graph() { return graph ? { nodes: graph.nodes.map(n => [Math.round(n.x), Math.round(n.z), n.out.length]), edges: graph.edges.length } : null; },
    get cars() { return cars.map(c => ({ key: c.key, at: [Math.round(c.car.position.x), Math.round(c.car.position.z)], kmh: Math.round(c.car.speed * 3.6), gap: c.gap === undefined ? null : Math.round(c.gap), parked: !!c.parked, stuck: +(c.stuck || 0).toFixed(1), edge: c.e && c.e.id, why: c.why, vt: c.vt && +c.vt.toFixed(1), avoid: !!c.avoid, blk: blkInfo(c) })); },
    signal(nid) { const n = graph && (nid != null ? graph.nodes[nid] : graph.nodes.find(q => q.sig)); return n && n.sig ? { at: [Math.round(n.x), Math.round(n.z)], ns: sigPhase(n, 0), ew: sigPhase(n, 1), clock: +clock.toFixed(1) } : null; },
    // une place libre le long d'un trottoir près d'un point (pour livrer une voiture) : [x, z, cap] ou null
    curbSpot(px, pz, half, dmin, dmax) {
      const c = curbStops(px, pz, half, dmin, dmax, 1)[0];
      return c ? [c.x, c.z, c.cap] : null;
    },
    // les arrêts possibles au bord du trottoir, du plus proche au plus loin (taxi : où s'arrêter, où le client attend)
    curbStops(px, pz, half, dmin, dmax, max) { return curbStops(px, pz, half, dmin, dmax, max || 6); },
    get segs() { return graph ? graph.segs.map(s => [s.x0, s.z0, s.x1, s.z1, s.hw].map(v => Math.round(v * 10) / 10)) : null; },
    // la vitesse permise sur la route où l'on est (m/s) : 50 km/h en ville, 80 sur les ponts et les grandes routes
    limitAt(x, z) {
      if (!graph) return null;
      let best = null, bd = 1e9;
      for (const e of graph.edges) {
        const ax = x - e.a.x, az = z - e.a.z, t = ax * e.dx + az * e.dz;
        if (t < -3 || t > e.len + 3) continue;
        const lat = Math.abs(ax * e.dz - az * e.dx);
        if (lat > e.hw + 2 || lat >= bd) continue;
        bd = lat; best = e;
      }
      return best ? best.speed : null;
    },
    // a-t-on franchi la ligne d'arrêt d'un feu rouge en allant de (x0, z0) à (x1, z1) ?
    ranRed(x0, z0, x1, z1) {
      if (!graph) return false;
      const mx = x1 - x0, mz = z1 - z0;
      if (Math.hypot(mx, mz) < 0.02) return false;
      const grp = Math.abs(mx) > Math.abs(mz) ? 1 : 0;
      for (const n of graph.nodes) {
        if (!n.sig) continue;
        const d0 = Math.hypot(x0 - n.x, z0 - n.z), d1 = Math.hypot(x1 - n.x, z1 - n.z);
        if (!(d0 > SLINE && d1 <= SLINE)) continue;
        if ((grp ? Math.abs(z1 - n.z) : Math.abs(x1 - n.x)) > 8) continue;      // pas sur la route qui arrive au feu
        if (sigPhase(n, grp) === 'R') { st.redRun = (st.redRun || 0) + 1; return true; }
      }
      return false;
    },
    // le réseau de routes d'un point (deux points du même réseau sont reliés par la route)
    compOf(x, z) { const n = nearNode(x, z); return n ? comps()[n.id] : -1; },
    // la longueur du trajet par les routes entre deux points (m), ou null s'ils ne sont pas reliés
    route(x0, z0, x1, z1) {
      const a = nearNode(x0, z0), b = nearNode(x1, z1);
      if (!a || !b) return null;
      const c = comps(); if (c[a.id] !== c[b.id]) return null;
      const dist = new Array(graph.nodes.length).fill(Infinity), done = new Array(graph.nodes.length).fill(false);
      dist[a.id] = 0;
      for (;;) {
        let u = -1;
        for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
        if (u < 0 || u === b.id) break;
        done[u] = true;
        for (const e of graph.nodes[u].out) if (dist[u] + e.len < dist[e.b.id]) dist[e.b.id] = dist[u] + e.len;
      }
      if (dist[b.id] === Infinity) return null;
      return dist[b.id] + Math.hypot(x0 - a.x, z0 - a.z) + Math.hypot(x1 - b.x, z1 - b.z);
    },
  };
  function nearNode(x, z) {
    if (!graph) return null;
    let best = null, bd = 1e9;
    for (const n of graph.nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  function comps() {
    if (graph.comp) return graph.comp;
    const c = graph.comp = new Array(graph.nodes.length).fill(-1);
    let k = 0;
    for (const n of graph.nodes) {
      if (c[n.id] >= 0) continue;
      const q = [n]; c[n.id] = k;
      while (q.length) { const m = q.pop(); for (const e of m.out) if (c[e.b.id] < 0) { c[e.b.id] = k; q.push(e.b); } }
      k++;
    }
    return c;
  }
  // x, z, cap : la voiture garée le long du trottoir, dans le sens de la circulation ;
  // wx, wz, face : quelqu'un qui attend sur le trottoir, juste à côté, tourné vers la rue
  function curbStops(px, pz, half, dmin, dmax, max) {
    if (!graph || !D) return [];
    half = half || 1; dmin = dmin || 6; dmax = dmax || 70;
    const out = [];
    for (const s of graph.segs) {
      if (s.len < 16) continue;
      const ax = px - s.x0, az = pz - s.z0, al = ax * s.dx + az * s.dz, lat = ax * s.dz - az * s.dx;
      const side = lat >= 0 ? 1 : -1, target = s.hw - half - .2;
      if (target < 1) continue;
      for (const off of [0, 7, -7, 14, -14, 21, -21, 28, -28]) {
        const a = al + off; if (a < 6 || a > s.len - 6) continue;
        const x = s.x0 + s.dx * a + s.dz * side * target, z = s.z0 + s.dz * a - s.dx * side * target;
        const d = Math.hypot(x - px, z - pz);
        if (d < dmin || d > dmax) continue;
        let bad = false;
        for (const n of graph.nodes) if (n.jct && Math.hypot(n.x - x, n.z - z) < SLINE + 4) { bad = true; break; }
        if (!bad) for (const v of D.vehicles) if (Math.hypot(v.position.x - x, v.position.z - z) < 5.5) { bad = true; break; }
        if (bad) continue;
        const r = v => Math.round(v * 100) / 100, wl = s.hw + 1.3;
        const wx = s.x0 + s.dx * a + s.dz * side * wl, wz = s.z0 + s.dz * a - s.dx * side * wl;
        out.push({ x: r(x), z: r(z), cap: side > 0 ? Math.atan2(s.dx, s.dz) : Math.atan2(-s.dx, -s.dz), wx: r(wx), wz: r(wz), face: Math.atan2(x - wx, z - wz), d });
      }
    }
    out.sort((p, q) => p.d - q.d);
    return out.slice(0, max);
  }
})();
