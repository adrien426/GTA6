'use strict';
// Ce que les modes spéciaux montrent à l'écran : glace, rempart, champs et essaim, sol d'alvéoles, halo du ballon
// chercheur, icônes des pouvoirs. Aucune règle ici : on ne fait que lire l'état.

// ---------- icônes des pouvoirs (trait sur fond transparent, 24 × 24) ----------
const ICONS = {
  aimant: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4Z"/><path d="M6 8h4M14 8h4"/>',
  givre: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.5 12 6l3-2.5M9 20.5 12 18l3 2.5M2.8 11l3.4-1.2L5.6 6M21.2 13l-3.4 1.2.6 3.8M2.8 13l3.4 1.2L5.6 18M21.2 11l-3.4-1.2.6-3.8"/>',
  miel: '<path d="M12 3c4 5.5 6.5 8.7 6.5 12a6.5 6.5 0 0 1-13 0C5.500 11.7 8 8.500 12 3Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  gelee: '<path d="M3 8l4.500 4L12 4l4.500 8L21 8l-2 11H5Z"/><path d="M6 22h12"/>',
  essaim: '<circle cx="8" cy="9" r="2.6"/><circle cx="16.5" cy="7" r="2.2"/><circle cx="13" cy="16" r="3"/><path d="M5 5.500 7 7M11 5.500 9 7M14.500 3.500 16 5M19.500 3.500 17.500 5M9.500 12.500 11.500 14M17 12.500 14.500 14"/>',
  criquet: '<path d="M3 20 9 9l5 4 7-9"/><path d="M15 4h6v6"/><path d="M9 9 6 21"/>',
  rempart: '<path d="M7 3 11 5.500v5L7 13l-4-2.500v-5ZM17 3l4 2.500v5L17 13l-4-2.500v-5ZM12 11.500l4 2.500v5L12 21.500 8 19v-5Z"/>',
  charge: '<path d="M3 17l6-5-6-5M10 17l6-5-6-5M20 5v14"/>',
  dard: '<path d="M4 20 18 6M20 4l-8 1 7 7ZM6 13l-3 7 7-3"/>',
  rafale: '<path d="M2 8h11a3 3 0 1 0-3-3M2 12h16a3 3 0 1 1-3 3M2 16h9a2.500 2.500 0 1 1-2.500 2.500"/>',
  mandibules: '<path d="M9 4C4 6 3 12 6 17l3 3c-1-4-2-7 0-10M15 4c5 2 6 8 3 13l-3 3c1-4 2-7 0-10M9 10l3 3 3-3"/>',
  corne: '<path d="M4 20c1-6 5-10 10-10l6-7-1 9c-2 5-6 8-10 8ZM14 10l-3-5"/>',
  echange: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
  trompe: '<path d="M4 3v7a8 8 0 0 0 8 8c3 0 5-2 5-4.500S15 10 13 10s-3 1.500-3 3M18 3l3 3-3 3"/>',
  tourbillon: '<path d="M3 4h18M5 8h14M8 12h11M9 16h7M11 20h3"/>'
};
// les coups portés à distance (pince, trompe) : un trait qui file de la voiture au ballon, le temps d'un instant
const BEAMS = [];
const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ''}</svg>`;

// Construit le décor propre au mode ; tout est rangé sous `root`, et libéré avec le stade
function buildModeView(root, mode) {
  if (mode === 'ejection') return plateView(root);
  if (mode === 'aiguillon') return stingView(root);
  // les effets des pouvoirs restent invisibles tant qu'aucun n'est lancé : ils accompagnent tous les autres jeux à ballon
  const own = mode === 'alveoles' ? tileView(root) : mode === 'chercheur' ? seekView(root) : null, power = powerView(root);
  return own ? { update(...args) { own.update(...args); power.update(...args); }, face(c) { own.face?.(c); } } : power;
}
const hexRing = (a, b) => new THREE.RingGeometry(a, b, 6);
const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// ---------- pouvoirs ----------
function powerView(root) {
  const add = o => { o.visible = false; root.add(o); return o; };
  // glace : un prisme à six pans autour du ballon, arêtes comprises
  const ice = add(new THREE.Group()), iceG = new THREE.CylinderGeometry(1.34, 1.34, 2.5, 6);
  ice.add(new THREE.Mesh(iceG, new THREE.MeshPhysicalMaterial({ color: lin(0xbfeeff), roughness: 0.08, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.42, depthWrite: false })));
  ice.add(new THREE.LineSegments(new THREE.EdgesGeometry(iceG), new THREE.LineBasicMaterial({ color: lin(0xe8fbff, 2), transparent: true, opacity: 0.9 })));
  // remparts de cire : des alvéoles empilées devant chaque cage
  const walls = [0, 1].map(t => {
    const g = add(new THREE.Group()), r = 3.4, hex = new THREE.CylinderGeometry(r * 0.96, r * 0.96, 1.1, 6); hex.rotateX(Math.PI / 2);
    const wax = new THREE.MeshStandardMaterial({ color: lin(0xf2b63a), roughness: 0.34, metalness: 0.15, emissive: lin(TEAMS[t].glow, 0.18), transparent: true, opacity: 0.84 }), cells = [];
    for (let i = -7; i <= 7; i++) for (let j = 0; j < 8; j++) { const x = i * r * 1.5, y = j * r * Math.sqrt(3) + (i & 1 ? r * Math.sqrt(3) / 2 : 0) + 1.5; if (Math.abs(x) <= STADE.GW + 5 && y <= STADE.GH + 5) cells.push([x, y]); }
    const m = new THREE.InstancedMesh(hex, wax, cells.length), o = new THREE.Object3D();
    cells.forEach(([x, y], k) => { o.position.set(x, y, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
    m.castShadow = true; m.frustumCulled = false; g.add(m);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(2 * STADE.GW + 12, 0.5), glowMat(lin(TEAMS[t].glow, 2))); edge.position.set(0, STADE.GH + 6.5, 0); g.add(edge);
    g.position.z = (t ? 1 : -1) * (STADE.L - WALL_IN); return g;
  });
  // champs autour des voitures : anneaux d'aimant, halo de miel et de gelée
  const rings = Array.from({ length: 8 }, () => { const g = add(new THREE.Group()), m = glowMat(new THREE.Color()); for (let k = 0; k < 3; k++) { const e = new THREE.Mesh(hexRing(0.9, 1), m); e.rotation.x = -Math.PI / 2; g.add(e); } g.userData.m = m; return g; });
  const tmp = new V3(), up = new V3(0, 1, 0);
  const beams = [0, 1].map(() => add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 1, 8, 1, true), glowMat(new THREE.Color()))));
  BEAMS.length = 0;
  return {
    update(dt, t, cars, ball, ballM, fx, cam, live) {
      if (!live) { ice.visible = false; walls.forEach(g => { g.visible = false; }); rings.forEach(g => { g.visible = false; }); beams.forEach(g => { g.visible = false; }); BEAMS.length = 0; return; }
      for (let n = BEAMS.length; n--;) if ((BEAMS[n].life -= dt) <= 0) BEAMS.splice(n, 1);
      beams.forEach((g, n) => {
        const b = BEAMS[n], c = b && cars[b.k]; g.visible = !!c && c.mesh.visible; if (!g.visible) return;
        tmp.copy(ballM.position).sub(c.mesh.position); const len = tmp.length();
        g.position.copy(c.mesh.position).addScaledVector(tmp, 0.5); g.scale.set(1, len, 1); g.quaternion.setFromUnitVectors(up, tmp.multiplyScalar(1 / (len || 1)));
        g.material.color.set(POWERS[b.kind].color).multiplyScalar(0.9); g.material.opacity = Math.min(1, b.life * 4);
      });
      ice.visible = MX.freeze > 0 && ballM.visible;
      if (ice.visible) { ice.position.copy(ballM.position); ice.scale.setScalar(ball.r * Math.min(1, (3 - MX.freeze) * 6 + 0.3)); ice.rotation.y = t * 0.6; }
      walls.forEach((g, k) => { const left = MX.walls[k]; g.visible = left > 0; if (g.visible) { const grow = Math.min(1, (5 - left) * 5 + 0.15), fade = Math.min(1, left * 2); g.scale.y = grow * (0.2 + 0.8 * fade); } });
      rings.forEach((g, k) => {
        const c = cars[k], id = c && c.fxt > 0 ? POWERS[c.fx]?.id : null, on = !!id && c.mesh.visible;
        g.visible = on; if (!on) return;
        g.position.copy(c.mesh.position); g.userData.m.color.set(POWERS[c.fx].color).multiplyScalar(id === 'gelee' ? 0.9 : 0.6);
        if (id === 'tourbillon') {
          // un entonnoir d'anneaux qui tourne, et ce qu'il arrache au sol
          g.children.forEach((e, n) => { e.scale.setScalar(2.6 + n * 2.4 + Math.sin(t * 7 + n * 2) * 0.4); e.position.y = 0.3 + n * 2.1; e.material.opacity = 0.34; e.rotation.z = t * (6 - n); });
          for (let n = Math.random() < dt * 60 ? 2 : 1; n--;) { const a = t * 6 + Math.random() * 6.28, r = 2 + Math.random() * 9, p = c.mesh.position; fx.emit(p.x + Math.cos(a) * r, p.y + Math.random() * 7, p.z + Math.sin(a) * r, -Math.sin(a) * 22, 5 + Math.random() * 6, Math.cos(a) * 22, WIND, 0.45, 0.5, 0.1, 0.7, 0, -1); }
          return;
        }
        g.children.forEach((e, n) => {
          const f = (t * (id === 'aimant' ? 1.4 : 0.7) + n / 3) % 1, r = id === 'aimant' ? lerp(9, 2.6, f) : 2.6 + Math.sin(t * 6 + n * 2) * 0.25;
          e.scale.setScalar(r); e.position.y = id === 'aimant' ? 0.3 : -0.3 + n * 0.45 * (id === 'gelee' ? 1.4 : 1); e.material.opacity = 1; e.rotation.z = t * (n % 2 ? -1 : 1) * 1.5;
        });
      });
      for (const c of cars) {
        if (!c.mesh.visible) continue;
        const p = c.mesh.position;
        if (c.swarm > 0) for (let n = Math.random() < dt * 90 ? 2 : 1; n--;) { const a = Math.random() * 6.28, r = 1.6 + Math.random() * 1.8; fx.emit(p.x + Math.cos(a) * r, p.y + rnd(1.4), p.z + Math.sin(a) * r, -Math.sin(a) * 9, rnd(5), Math.cos(a) * 9, n ? AMBER : DARK, 0.16 + Math.random() * 0.14, 0.34, 0.24, 1, n ? 0 : 1); }
        if (c.fxt > 0 && POWERS[c.fx]?.id === 'gelee' && Math.random() < dt * 40) fx.emit(p.x + rnd(1.6), p.y + rnd(0.8), p.z + rnd(1.6), rnd(2), 3 + Math.random() * 4, rnd(2), GOLD, 0.5, 0.28, 0.06, 1, 0, -2);
      }
      const k = MX.carrier;
      if (k >= 0 && cars[k] && Math.random() < dt * 30) { tmp.copy(ballM.position); fx.emit(tmp.x + rnd(ball.r), tmp.y - ball.r * 0.6, tmp.z + rnd(ball.r), rnd(1), -2 - Math.random() * 4, rnd(1), HONEY, 0.45, 0.42, 0.1, 0.9, 1, 14); }
    }
  };
}
const WIND = new THREE.Color(0.75, 0.9, 1.25), GOLD = new THREE.Color(2.4, 1.7, 0.35), HONEY = new THREE.Color(1.0, 0.56, 0.05), DARK = new THREE.Color(0.06, 0.045, 0.01);

// ---------- sol d'alvéoles ----------
function tileView(root) {
  const { R, list, n } = TILES, o = new THREE.Object3D(), col = new THREE.Color();
  const waxT = canvasTex(256, 256, g => {
    g.fillStyle = '#c9c4b6'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(70,52,20,.28)'; g.lineWidth = 3; const s = 17;
    for (let i = -1; i < 11; i++) for (let j = -1; j < 10; j++) { hexPath(g, i * s * 1.5, j * s * 1.732 + (i & 1 ? s * 0.866 : 0), s - 1); g.stroke(); }
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#efe6cf'; g.lineWidth = 7; hexPath(g, 128, 128, 120); g.stroke();
  }, false);
  const prism = new THREE.CylinderGeometry(R * 0.985, R * 0.985, 1.4, 6, 1, false, Math.PI / 6); prism.translate(0, -0.7, 0);
  const side = new THREE.MeshStandardMaterial({ color: lin(0x6b5530), roughness: 0.6, metalness: 0.2 }), top = new THREE.MeshStandardMaterial({ map: waxT, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.35 });
  const tiles = new THREE.InstancedMesh(prism, [side, top, side], n); tiles.receiveShadow = true; tiles.frustumCulled = false; root.add(tiles);
  // fêlures, dessinées une fois et posées sur les alvéoles abîmées
  const crackT = canvasTex(256, 256, g => {
    let s = 41; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      let x = 128, y = 128, a = k / 7 * 6.283 + rn() * 0.5; const path = [[x, y]];
      for (let i = 0; i < 6; i++) { a += (rn() - 0.5) * 1.1; x += Math.cos(a) * 18; y += Math.sin(a) * 18; path.push([x, y]); }
      for (const [w, c] of [[9, 'rgba(40,20,4,.85)'], [3, 'rgba(255,214,120,.95)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); path.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); }
    }
  }, false);
  const crackG = new THREE.PlaneGeometry(R * 1.7, R * 1.7); crackG.rotateX(-Math.PI / 2);
  const cracks = new THREE.InstancedMesh(crackG, new THREE.MeshBasicMaterial({ map: crackT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); cracks.frustumCulled = false; root.add(cracks);
  // le vide sous le sol, et les parois des trous ouverts
  const pitT = canvasTex(256, 256, g => {
    g.fillStyle = '#05070c'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,170,50,.2)'; g.lineWidth = 2; const s = 26;
    for (let i = -1; i < 8; i++) for (let j = -1; j < 7; j++) { hexPath(g, i * s * 1.5, j * s * 1.732 + (i & 1 ? s * 0.866 : 0), s - 2); g.stroke(); }
  }, true);
  pitT.repeat.set(5, 6);
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(2 * STADE.W + 40, 2 * STADE.L + 40), new THREE.MeshBasicMaterial({ map: pitT, fog: false })); pit.rotation.x = -Math.PI / 2; pit.position.y = -18; root.add(pit);
  const shaftT = canvasTex(4, 128, g => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.35, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); });
  const shaftG = new THREE.CylinderGeometry(R * 0.96, R * 0.72, 12, 6, 1, true, Math.PI / 6); shaftG.translate(0, -6.6, 0);
  const shafts = new THREE.InstancedMesh(shaftG, new THREE.MeshBasicMaterial({ map: shaftT, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false }), n); shafts.frustumCulled = false; root.add(shafts);
  const rimG = hexRing(R * 0.88, R * 0.985); rimG.rotateX(-Math.PI / 2); rimG.translate(0, 0.02, 0);
  const rims = new THREE.InstancedMesh(rimG, glowMat(new THREE.Color(1, 1, 1)), n); rims.frustumCulled = false; root.add(rims);
  // anneau de charge autour du ballon
  const charge = new THREE.Mesh(hexRing(1.22, 1.36), glowMat(new THREE.Color(1, 1, 1))); root.add(charge);
  const WAX = [lin(0xd8707c), lin(0xe3b34a)], CRACKED = [lin(0x9c2f43), lin(0xb87a0c)], FIXED = lin(0x6e747c), OPEN = [lin(TEAMS[0].glow, 1.6), lin(TEAMS[1].glow, 1.6)];
  let seen = -1; const prev = new Uint8Array(n);
  const place = (mesh, k, show, y = 0) => { const t = list[k]; o.position.set(t.x, y, t.z); o.scale.setScalar(show ? 1 : 0.0001); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix); };
  const paint = () => {
    list.forEach((t, k) => {
      const s = TILES.state[k], half = t.half > 0 ? 1 : 0;
      place(tiles, k, s < 2); tiles.setColorAt(k, t.fixed ? FIXED : s ? CRACKED[half] : WAX[half]);
      place(cracks, k, s === 1, 0.03); place(shafts, k, s === 2); place(rims, k, s === 2);
      col.copy(OPEN[half]); shafts.setColorAt(k, col); rims.setColorAt(k, col);
    });
    for (const m of [tiles, cracks, shafts, rims]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  };
  return {
    face(c) { charge.quaternion.copy(c.quaternion); charge.rotation.z += charge.userData.spin || 0; },
    update(dt, t, cars, ball, ballM, fx, cam) {
      if (seen !== TILES.version) {
        // des éclats de cire là où une alvéole vient de céder
        list.forEach((e, k) => { const s = TILES.state[k]; if (s > prev[k]) { tmpV.set(e.x, 0.6, e.z); fx.burst(tmpV, s === 2 ? 46 : 18, s === 2 ? 24 : 11, s === 2 ? OPEN[e.half > 0 ? 1 : 0] : AMBER, 0.8, 0.7, 0.08, 22); } prev[k] = s; });
        seen = TILES.version; paint();
      }
      const ring = chargeRing(), on = MX.side >= 0 && ballM.visible;
      charge.visible = on;
      if (on) { charge.position.copy(ballM.position); charge.quaternion.copy(cam.quaternion); charge.userData.spin = t * (1 + ring); charge.scale.setScalar(ball.r * (1 + Math.sin(t * (6 + ring * 4)) * 0.04)); charge.material.color.set(ring === 2 ? 0xff2a2a : ring === 1 ? 0xffa31a : 0xffffff).multiplyScalar(0.35 + ring * 0.3); charge.rotation.z += charge.userData.spin; }
      pitT.offset.y = t * 0.004;
    }
  };
}
const tmpV = new V3();

// ---------- ballon chercheur ----------
function seekView(root) {
  const g = new THREE.Group(), m = glowMat(new THREE.Color()), a = new THREE.Mesh(hexRing(1.28, 1.46), m), b = new THREE.Mesh(hexRing(1.75, 1.84), m), head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 6), m);
  g.add(a, b); root.add(g, head);
  const c = new THREE.Color(), to = new V3(), up = new V3(0, 1, 0);
  return {
    face(c) { g.quaternion.copy(c.quaternion); },
    update(dt, t, cars, ball, ballM, fx, cam, live) {
      const on = live && !!MX.seek && !MX.off && ballM.visible; g.visible = head.visible = on; if (!on) return;
      // la couleur est celle de l'équipe qui attaque ; la pointe montre le but visé
      c.copy(lin(TEAMS[MX.seek > 0 ? 0 : 1].glow, 1.3)); m.color.copy(c);
      const fast = clamp(TUNE.seekSoft ? (MX.speed - 34) / 62 : (MX.speed - SEEK.start) / (SEEK.top - SEEK.start), 0, 1); // 0 à la première touche, 1 à fond
      g.position.copy(ballM.position); g.quaternion.copy(cam.quaternion); g.scale.setScalar(ball.r); a.rotation.z = t * (2 + fast * 6); b.rotation.z = -t * (1.5 + fast * 4);
      to.set(0, TUNE.seekSoft ? 4 : SEEK.y, MX.seek * STADE.L).sub(ballM.position).normalize();
      head.position.copy(ballM.position).addScaledVector(to, ball.r * 2.6); head.quaternion.setFromUnitVectors(up, to); head.scale.setScalar(ball.r / 2.9);
      if (Math.random() < dt * (30 + fast * 80)) fx.emit(ballM.position.x + rnd(1.4), ballM.position.y + rnd(1.4), ballM.position.z + rnd(1.4), -ball.v.x * 0.12, -ball.v.y * 0.12, -ball.v.z * 0.12, c, 0.35 + fast * 0.25, 1.1 + fast, 0.1, 0.9);
    }
  };
}

// ---------- éjection : le rayon de cire et le lac de miel ----------
function plateView(root) {
  const { R, n, list } = PLATE, o = new THREE.Object3D(), col = new THREE.Color();
  const hexPts = (g, r) => { g.beginPath(); for (let k = 0; k < 6; k++) g[k ? 'lineTo' : 'moveTo'](128 + Math.cos(k * Math.PI / 3) * r, 128 + Math.sin(k * Math.PI / 3) * r); g.closePath(); };
  const waxT = canvasTex(256, 256, g => {
    const r = g.createRadialGradient(128, 128, 8, 128, 128, 128); r.addColorStop(0, '#ffffff'); r.addColorStop(1, '#b7a585');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,250,232,.95)'; g.lineWidth = 10; hexPts(g, 120); g.stroke();
    g.strokeStyle = 'rgba(92,58,12,.32)'; g.lineWidth = 4; hexPts(g, 102); g.stroke(); hexPts(g, 52); g.stroke();
  }, false);
  // prismes à pointe vers ±z, comme la grille de la plateforme
  const prism = new THREE.CylinderGeometry(R * 0.975, R * 0.86, 3.4, 6); prism.translate(0, -1.7, 0);
  const side = new THREE.MeshStandardMaterial({ color: lin(0xa06a1c), roughness: 0.45, metalness: 0.25, emissive: lin(0x8a4a05, 0.22) }), top = new THREE.MeshStandardMaterial({ map: waxT, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.4 });
  const tiles = new THREE.InstancedMesh(prism, [side, top, side], n); tiles.receiveShadow = true; tiles.frustumCulled = false; root.add(tiles);
  const crackT = canvasTex(256, 256, g => {
    let s = 57; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      let x = 128, y = 128, a = k / 6 * 6.283 + rn() * 0.6; const path = [[x, y]];
      for (let i = 0; i < 5; i++) { a += (rn() - 0.5) * 1.1; x += Math.cos(a) * 20; y += Math.sin(a) * 20; path.push([x, y]); }
      for (const [wd, c] of [[10, 'rgba(38,16,0,.9)'], [3, 'rgba(255,224,140,.95)']]) { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); path.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); }
    }
  }, false);
  const crackG = new THREE.PlaneGeometry(R * 1.65, R * 1.65); crackG.rotateX(-Math.PI / 2);
  const cracks = new THREE.InstancedMesh(crackG, new THREE.MeshBasicMaterial({ map: crackT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); cracks.frustumCulled = false; root.add(cracks);
  // le lac de miel, au fond du stade
  const honeyT = canvasTex(512, 512, g => {
    g.fillStyle = '#c67a06'; g.fillRect(0, 0, 512, 512);
    let s = 9; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 260; k++) {
      const x = rn() * 512, y = rn() * 512, r = 10 + rn() * 46, light = rn() < 0.55;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { const q = g.createRadialGradient(x + dx, y + dy, 1, x + dx, y + dy, r); q.addColorStop(0, light ? 'rgba(255,200,70,.5)' : 'rgba(120,60,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); }
    }
  }, true);
  honeyT.repeat.set(1 / 90, 1 / 90);
  const { W, L, K } = AR, e = 5, c = K - L + e, d = K - W + e;
  const pool = new THREE.ShapeGeometry(new THREE.Shape([[W + e, d], [c, L + e], [-c, L + e], [-W - e, d], [-W - e, -d], [-c, -L - e], [c, -L - e], [W + e, -d]].map(p => new THREE.Vector2(...p))));
  pool.rotateX(-Math.PI / 2);
  const honey = new THREE.Mesh(pool, new THREE.MeshStandardMaterial({ map: honeyT, roughness: 0.14, metalness: 0.35, emissive: lin(0x7a3d00, 0.4) })); honey.position.y = -30.2; root.add(honey);
  // couleurs : cire neuve (trois nuances), cire usée, cire qui va céder
  const FRESH = [lin(0xf2b634), lin(0xe6a526), lin(0xfbc64c)], WORN = lin(0xd0561c), BROKEN = lin(0xb7222c), FLASH = lin(0xfff1c8);
  const prev = new Int8Array(n).fill(-1), fall = new Float32Array(n), rise = new Float32Array(n);
  const tilt = list.map((_, k) => new V3(Math.sin(k * 7.3), 0, Math.cos(k * 4.1)).normalize()), tmp = new V3();
  return {
    update(dt, t, cars, ball, ballM, fx) {
      list.forEach((tile, k) => {
        const st = PLATE.state[k], wear = PLATE.wear[k];
        if (st === 2 && prev[k] >= 0 && prev[k] < 2) { fall[k] = 1e-4; fx.burst(tmp.set(tile.x, 0.4, tile.z), 26, 12, AMBER, 0.7, 0.6, 0.08, 24); }
        if (st < 2 && prev[k] === 2) { rise[k] = 1; fall[k] = 0; }
        prev[k] = st;
        let y = 0, spin = 0, show = st < 2;
        if (st === 2 && fall[k] > 0) {
          fall[k] += dt; y = -22 * fall[k] * fall[k]; spin = fall[k] * 1.6; show = y > -30;
          if (!show) { fall[k] = 0; fx.burst(tmp.set(tile.x, -29, tile.z), 16, 14, AMBER, 0.8, 0.8, 0.1, 26); }
        }
        if (rise[k] > 0) { rise[k] = Math.max(0, rise[k] - dt * (1.6 + (k % 7) * 0.12)); y = -14 * rise[k] * rise[k]; }
        const shake = st === 1 ? Math.sin(t * 47 + k) * 0.12 : 0;
        o.position.set(tile.x + shake, y, tile.z); o.quaternion.setFromAxisAngle(tilt[k], spin); o.scale.setScalar(show ? 1 : 0.0001); o.updateMatrix(); tiles.setMatrixAt(k, o.matrix);
        if (st === 1) col.copy(BROKEN).lerp(FLASH, Math.max(0, Math.sin(t * 11 + k)) * 0.45); else col.copy(FRESH[(k * 7) % 3]).lerp(WORN, Math.min(1, wear * 1.15));
        tiles.setColorAt(k, col);
        const cracked = show && st < 2 && (st === 1 || wear > 0.45);
        o.position.y = y + 0.04; o.quaternion.identity(); o.rotation.y = k * 1.7; o.scale.setScalar(cracked ? st === 1 ? 1 : 0.6 : 0.0001); o.updateMatrix(); cracks.setMatrixAt(k, o.matrix);
      });
      tiles.instanceMatrix.needsUpdate = cracks.instanceMatrix.needsUpdate = true; if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
      // traînée de charge
      for (const car of cars) if (car.chgT > 0 && car.mesh?.visible) {
        const p = car.mesh.position;
        for (let k = 0; k < 3; k++) fx.emit(p.x - car.f.x * 2 + rnd(2), p.y + 0.4 + rnd(1), p.z - car.f.z * 2 + rnd(2), -car.v.x * 0.15, rnd(2), -car.v.z * 0.15, car.hue, 0.3, 1.5, 0.1, 0.85);
      }
      honeyT.offset.set(Math.sin(t * 0.05) * 0.2, t * 0.012);
    }
  };
}

// ---------- aiguillon : qui porte le ballon, et le temps qu'il lui reste ----------
function stingView(root) {
  const colors = [lin(TEAMS[0].glow, 1.5), lin(TEAMS[1].glow, 1.5)], gold = lin('#ffc53d', 1.3), m = glowMat(new THREE.Color()), halo = new THREE.Mesh(hexRing(2.7, 3.05), m), ring = new THREE.Mesh(hexRing(1.2, 1.26), m);
  root.add(halo, ring);
  const up = new V3(), flat = new Q4().setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2);
  return {
    face(c) { ring.quaternion.copy(c.quaternion); if (MX.carrier < 0) ring.rotateZ(ring.userData.spin || 0); },
    update(dt, t, cars, ball, ballM, fx, cam, live) {
      const c = cars[MX.carrier], on = live && !!c && ballM.visible, ready = live && !c && MX.arm <= 0 && ballM.visible; halo.visible = on; ring.visible = on || ready;
      if (ready) { // ballon libre et aiguillons sortis : un hexagone tourne autour de lui
        m.color.copy(gold); m.opacity = 0.55; ring.position.copy(ballM.position); ring.quaternion.copy(cam.quaternion); ring.userData.spin = t * 1.6; ring.rotateZ(t * 1.6); ring.scale.setScalar(ball.r * 1.22);
      }
      if (!on) return;
      m.color.copy(colors[c.team]);
      // un hexagone de lumière sous la voiture qui porte, un autre autour du ballon qui se resserre avec le temps
      up.set(0, 1, 0).applyQuaternion(c.mesh.quaternion); halo.position.copy(c.mesh.position).addScaledVector(up, -0.4); halo.quaternion.copy(c.mesh.quaternion).multiply(flat);
      ring.position.copy(ballM.position); ring.quaternion.copy(cam.quaternion); ring.scale.setScalar(ball.r * (1 + 0.45 * clamp(MX.carry / STING_HOLD, 0, 1)));
      m.opacity = MX.carry < 2.5 && Math.sin(t * 18) < 0 ? 0.2 : 0.7;
      if (Math.random() < dt * 34) fx.emit(ballM.position.x + rnd(2), ballM.position.y + rnd(2), ballM.position.z + rnd(2), 0, rnd(2), 0, m.color, 0.35, 0.9, 0.1, 0.8);
    }
  };
}
