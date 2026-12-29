'use strict';
// But, chalet et pelouse construits par le code. Repère du but : ligne à z = 0, fond vers +z ; du chalet : sol à y = 0.
{
  const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  // réunit [géométrie, couleur] en une seule géométrie colorée par sommet
  const merge = parts => {
    const P = [], N = [], C = [], c = new THREE.Color();
    for (const [g, hex = 0xffffff] of parts) { const q = g.index ? g.toNonIndexed() : g; c.set(hex).convertSRGBToLinear(); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let k = q.attributes.position.count; k--;) C.push(c.r, c.g, c.b); }
    const r = new THREE.BufferGeometry(), set = (n, a, s) => r.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); set('position', P, 3); set('normal', N, 3); set('color', C, 3); set('uv', new Float32Array(P.length / 3 * 2), 2); return r;
  };
  const bar = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 14, 1); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()))); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
  const box = (w, h, l, x, y, z, rz = 0) => new THREE.BoxGeometry(w, h, l).rotateZ(rz).translate(x, y, z);

  // ---------- but : montants, arceaux arrière, rails au sol ----------
  const X = AR.GW + 0.55, H = AR.GH + 0.45, Z = AR.GD - 0.2, frame = [bar(V(-X, H, 0), V(X, H, 0), 0.45), bar(V(-X, H, Z), V(X, H, Z), 0.2), bar(V(-X, 0.16, Z), V(X, 0.16, Z), 0.2)];
  for (const x of [-X, X]) frame.push(bar(V(x, 0, 0), V(x, H, 0), 0.55), new THREE.SphereGeometry(0.55, 14, 8).translate(x, H, 0), bar(V(x, H, 0), V(x, H, Z), 0.2), bar(V(x, 0, Z), V(x, H, Z), 0.2), bar(V(x, 0.16, 0), V(x, 0.16, Z), 0.2));
  ASSETS.cage = merge(frame.map(g => [g]));
  // filet : mailles souples, légèrement creusées par leur poids ; assez de segments pour qu'il plie bien sous un choc.
  // su : segments des cordes qui suivent u, sv : de celles qui suivent v
  const cords = [], sheet = (nu, nv, su, sv, at) => {
    const cord = (n, f) => { const L = []; for (let k = 0; k <= n; k++) L.push(at(...f(k / n))); cords.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), n, 0.06, 3)]); };
    for (let i = 0; i <= nu; i++) cord(sv, t => [i / nu, t]); for (let j = 0; j <= nv; j++) cord(su, t => [t, j / nv]);
  }, sag = (u, v) => Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
  sheet(40, 14, 24, 10, (u, v) => V((u * 2 - 1) * X, v * H, Z - 0.05 + 0.2 * sag(u, v)));
  sheet(40, 18, 24, 9, (u, v) => V((u * 2 - 1) * X, H - 0.9 * sag(u, v), v * Z));
  for (const s of [-1, 1]) sheet(18, 14, 12, 10, (u, v) => V(s * (X + 0.7 * sag(u, v)), v * H, u * Z));
  ASSETS.filet = merge(cords); ASSETS.netBox = [X, H, Z]; // largeur, hauteur et profondeur du filet, avant mise à l'échelle

  // ---------- chalet : soubassement de pierre, étage de rondins, toit à deux pans, balcon ----------
  const stone = 0xb3a78f, wood = 0x7a4e2c, dark = 0x55351f, roof = 0x5c3426, W = 3.6, L = 4.2, eave = 4.0, top = 6.05, slope = Math.atan2(top - eave, W), panes = [];
  const gable = new THREE.Shape([[-W, 1.9], [W, 1.9], [W, eave], [0, top], [-W, eave]].map(p => new THREE.Vector2(...p)));
  const house = [[box(2 * W + 0.2, 2, 2 * L + 0.2, 0, 1, 0), stone], [new THREE.ExtrudeGeometry(gable, { depth: 2 * L, bevelEnabled: false }).translate(0, 0, -L), wood], [box(0.75, 2, 0.75, 1.5, 5.6, -2.2), stone], [box(1.15, 1.95, 0.12, -1.7, 1, L + 0.12), dark]];
  for (const s of [-1, 1]) {
    const len = Math.hypot(W, top - eave) + 0.95; house.push([box(len, 0.2, 2 * L + 1.7, s * Math.cos(slope) * (len / 2 - 0.05), top + 0.12 - Math.sin(slope) * (len / 2 - 0.05), 0.15, -s * slope), roof]);
    for (let y = 2.15; y < eave; y += 0.34) house.push([box(0.12, 0.22, 2 * L + 0.3, s * (W + 0.02), y, 0), y * 10 % 2 < 1 ? wood : 0x6d4526]);
    for (const z of [-2.7, 0, 2.7]) { panes.push([box(0.08, 0.95, 1.05, s * (W + 0.1), 3, z)], [box(0.08, 0.8, 0.9, s * (W + 0.12), 1.1, z)]); house.push([box(0.1, 1.2, 1.3, s * (W + 0.05), 3, z), dark]); }
    house.push([box(0.12, 1.9, 0.12, s * (W - 0.1), 0.95, L + 1.35), dark]);
  }
  house.push([box(2 * W + 0.3, 0.14, 1.5, 0, 1.98, L + 0.75), dark], [box(2 * W + 0.3, 0.09, 0.09, 0, 2.95, L + 1.45), dark]); for (let x = -W; x <= W + 0.01; x += 0.4) house.push([box(0.07, 0.95, 0.07, x, 2.5, L + 1.45), wood]);
  for (const x of [-2, 0, 2]) panes.push([box(1, 1.15, 0.08, x, 3.05, L + 0.05)]); panes.push([box(0.9, 0.75, 0.08, 0, 4.75, L + 0.05)], [box(1.6, 1, 0.08, 1.5, 1.15, L + 0.14)]);
  ASSETS.chalet = merge(house); ASSETS.vitres = merge(panes);

  // ---------- pelouse : brins courts, raccordables dans les deux sens ----------
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; g.fillStyle = 'rgb(46,82,40)'; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 9000; k++) {
    const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.28, l = 5 + Math.random() * 9, v = Math.random() * 22 - 11; g.strokeStyle = `rgba(${46 + v | 0},${82 + v * 1.4 | 0},${40 + v * 0.7 | 0},.35)`; g.lineWidth = 1 + Math.random() * 1.6;
    for (const ox of [0, -512]) for (const oy of [0, -512]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
  ASSETS.turf = c.toDataURL('image/png');
  ASSETS.credit = 'But, pelouse et chalets du lac : construits par le code, pour Scarabolide.';
}
