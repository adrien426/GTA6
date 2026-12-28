'use strict';
// Voitures originales générées par le code : carrosserie en sections, vitrages, jantes, feux.
// Repère de dessin : y = 0 au sol, avant = +z. Le groupe est ensuite recentré sur la boîte de collision.
const lin = (hex, k = 1) => new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(k);
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const TEAMS = [{ name: 'Grenat', c: 0xae0618, glow: 0xff2347, css: '#e0193f' }, { name: 'Citrine', c: 0xf2b705, glow: 0xffc21a, css: '#ffc21a' }];
// chacun pour soi (éjection) : une couleur par voiture, dans l'ordre des places
const SOLO = [
  { c: 0xae0618, glow: 0xff2347, css: '#ff3a5c' }, { c: 0xf2b705, glow: 0xffc21a, css: '#ffc21a' }, { c: 0x1763c9, glow: 0x3aa0ff, css: '#4ea2ff' }, { c: 0x12935f, glow: 0x2fe6a4, css: '#2fdc9c' },
  { c: 0x6a2ec0, glow: 0xa66bff, css: '#a97bff' }, { c: 0xd9570c, glow: 0xff7a1e, css: '#ff8a3c' }, { c: 0xc21e6b, glow: 0xff4fa3, css: '#ff62ac' }, { c: 0xd8d2c0, glow: 0xfff3d6, css: '#f1ead6' }
];

// Interpolation cubique monotone d'une liste [[x, y], …]
function curve(k) {
  const n = k.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => {
    if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
// Catmull-Rom centripète simplifiée sur des points 2D
function spline(P, t) {
  const n = P.length - 1, i = Math.min(Math.floor(t), n - 1), f = t - i, a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, n)];
  const g = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f);
  return [g(0), g(1)];
}

// Regroupe la géométrie par matière pour limiter les appels de dessin
class Kit {
  constructor() { this.bag = {}; }
  push(key, pos, nor, uv, idx) {
    const b = this.bag[key] || (this.bag[key] = { p: [], n: [], u: [], i: [] }), o = b.p.length / 3, map = new Map();
    for (const v of idx) {
      if (!map.has(v)) { map.set(v, o + map.size); b.p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); b.n.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); b.u.push(uv[v * 2], uv[v * 2 + 1]); }
      b.i.push(map.get(v));
    }
  }
  // surface paramétrée ; `out(p)` donne la direction extérieure pour orienter les faces
  grid(key, nu, nv, fn, out) {
    const pos = [], uv = [], cells = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = fn(i, j); pos.push(q[0], q[1], q[2]); uv.push(q[3] || 0, q[4] || 0); }
    const nor = new Float64Array(pos.length), m = nv + 1, A = new V3(), B = new V3(), C = new V3();
    let sign = 0;
    const tri = (a, b, c) => {
      A.fromArray(pos, a * 3); B.fromArray(pos, b * 3).sub(A); C.fromArray(pos, c * 3).sub(A); B.cross(C);
      for (const v of [a, b, c]) { nor[v * 3] += B.x; nor[v * 3 + 1] += B.y; nor[v * 3 + 2] += B.z; }
      const o = out([A.x, A.y, A.z]); sign += B.x * o[0] + B.y * o[1] + B.z * o[2];
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * m + j; tri(a, a + 1, a + m); tri(a + 1, a + m + 1, a + m); cells.push([i, j, a]); }
    const f = sign < 0 ? -1 : 1;
    for (let v = 0; v < nor.length; v += 3) { const l = Math.hypot(nor[v], nor[v + 1], nor[v + 2]) || 1; nor[v] *= f / l; nor[v + 1] *= f / l; nor[v + 2] *= f / l; }
    const by = {};
    for (const [i, j, a] of cells) { const k = typeof key === 'function' ? key(i, j) : key; if (!k) continue; (by[k] || (by[k] = [])).push(...(f > 0 ? [a, a + 1, a + m, a + 1, a + m + 1, a + m] : [a, a + m, a + 1, a + 1, a + m, a + m + 1])); }
    for (const k in by) this.push(k, pos, nor, uv, by[k]);
  }
  geo(key, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new V3(x, y, z), new Q4().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1));
    g = g.clone().applyMatrix4(m); const n = g.attributes.position.count;
    this.push(key, g.attributes.position.array, g.attributes.normal.array, g.attributes.uv ? g.attributes.uv.array : new Float32Array(n * 2), g.index ? g.index.array : [...Array(n).keys()]);
  }
  box(key, x, y, z, w, h, d, rx, ry, rz) { this.geo(key, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  sym(fn) { fn(1); fn(-1); }
  tube(key, pts, r, seg = 6, n = pts.length * 2) { this.geo(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), n, r, seg)); }
  // regroupe plusieurs matières simples en une seule : couleur, métal et rugosité passent dans les sommets
  fuse(key, tones) {
    const o = { p: [], n: [], u: [], i: [], c: [], m: [] };
    for (const k in tones) { const b = this.bag[k], [c, m, r] = tones[k]; if (!b) continue; const s = o.p.length / 3, n = b.p.length / 3; for (let q = 0; q < b.p.length; q++) { o.p.push(b.p[q]); o.n.push(b.n[q]); } for (let q = 0; q < n; q++) { o.u.push(0, 0); o.c.push(c.r, c.g, c.b); o.m.push(m, r); } for (const v of b.i) o.i.push(v + s); }
    const K = new Kit(); for (const k in this.bag) if (!tones[k]) K.bag[k] = this.bag[k]; if (o.i.length) K.bag[key] = o; return K;
  }
  build(mats, shadow = true) {
    const G = new THREE.Group();
    for (const k in this.bag) {
      const b = this.bag[k], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i);
      if (b.c) { g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('mr', new THREE.Float32BufferAttribute(b.m, 2)); }
      const m = new THREE.Mesh(g, mats[k]); m.name = k; m.castShadow = shadow && /^(paint|glass|trim)$/.test(k); G.add(m);
    }
    return G;
  }
}

// ---------- fiches ----------
// t = position le long de la voiture, de -1 (arrière) à 1 (avant). z = mètres de jeu.
const SPECS = {
  cetoine: {
    L: 3.46, zf: 1.08, zr: -1.06, wr: 0.43, sill: 0.2, tuck: 0.1, flare: 0.05, rs: 0.17, dish: 0.6, rn: 0.3, rr: 0.16, bowF: 0.24, bowR: 0.1,
    hw: [[-1, 0.9], [-0.62, 0.97], [-0.1, 0.89], [0.3, 0.895], [0.62, 0.96], [1, 0.82]],
    yd: [[-1, 0.88], [-0.8, 0.93], [-0.5, 0.94], [0.1, 0.9], [0.5, 0.85], [0.82, 0.76], [1, 0.63]],
    yt: [[-1, 0.9], [-0.62, 0.975], [-0.15, 0.85], [0.2, 0.84], [0.6, 0.94], [0.85, 0.81], [1, 0.65]],
    cab: { z0: -1.6, z1: 0.84, yr: [[-1.6, 0.9], [-1.42, 1.08], [-1.0, 1.25], [-0.45, 1.365], [-0.08, 1.38], [0.2, 1.32], [0.84, 0.82]], bw: [[-1.6, 0.6], [-1.1, 0.74], [-0.4, 0.8], [0.2, 0.81], [0.84, 0.7]], tw: 0.56, crown: 0.07, h: 0.46, zW: 0.12, zB: -0.74, zC: -0.82, zP: -0.36, zQ: 0.36, bow: 0.18, spine: 0.13 },
    door: [-0.4, 0.48], hood: 0.62
  },
  carabe: {
    L: 4.02, zf: 1.24, zr: -1.2, wr: 0.43, sill: 0.17, tuck: 0.05, flare: 0.015, rs: 0.17, dish: 0.9, rn: 0.42, rr: 0.16, bowF: 0.26, bowR: 0.06,
    hw: [[-1, 0.98], [-0.6, 1.0], [-0.15, 0.93], [0.2, 0.95], [0.62, 1.0], [1, 0.9]],
    yd: [[-1, 0.66], [-0.6, 0.72], [-0.1, 0.64], [0.25, 0.55], [0.6, 0.47], [0.85, 0.41], [1, 0.34]],
    yt: [[-1, 0.78], [-0.6, 0.95], [-0.25, 0.7], [0.15, 0.62], [0.4, 0.78], [0.62, 0.945], [0.82, 0.78], [1, 0.44]],
    cab: { z0: -1.75, z1: 1.02, yr: [[-1.75, 0.68], [-1.1, 0.88], [-0.55, 1.07], [-0.12, 1.14], [0.12, 1.12], [0.36, 1.02], [1.02, 0.46]], bw: [[-1.75, 0.2], [-0.9, 0.42], [-0.2, 0.58], [0.3, 0.58], [1.02, 0.42]], tw: 0.4, crown: 0.09, h: 0.55, zW: 0.12, zB: -0.42, zC: -0.42, zP: -9, zQ: 9, bow: 0.22, solidRear: true },
    door: [-0.45, 0.42], hood: 0.5
  },
  frelon: {
    L: 3.66, zf: 1.1, zr: -1.12, wr: 0.42, sill: 0.19, tuck: 0.16, flare: 0.07, rs: 0.22, dish: 0.8, rn: 0.5, rr: 0.34, bowF: 0.42, bowR: 0.12,
    hw: [[-1, 0.84], [-0.6, 0.94], [-0.12, 0.8], [0.25, 0.82], [0.6, 0.92], [1, 0.62]],
    yd: [[-1, 0.72], [-0.6, 0.84], [-0.15, 0.8], [0.3, 0.76], [0.65, 0.66], [1, 0.46]],
    yt: [[-1, 0.74], [-0.6, 0.96], [-0.15, 0.74], [0.2, 0.72], [0.6, 0.915], [0.85, 0.72], [1, 0.48]],
    cab: { z0: -0.98, z1: 0.78, yr: [[-0.98, 0.78], [-0.6, 1.04], [-0.22, 1.2], [0.06, 1.2], [0.34, 1.08], [0.78, 0.68]], bw: [[-0.98, 0.26], [-0.4, 0.5], [0.1, 0.52], [0.78, 0.3]], tw: 0.34, crown: 0.1, h: 0.42, zW: 9, zB: -0.5, zC: -0.5, zP: -0.12, zQ: 9, bow: 0.12, bubble: true, solidRear: true },
    door: [-0.3, 0.45], hood: 0.5
  },
  mante: {
    L: 3.86, zf: 1.22, zr: -1.14, wr: 0.44, sill: 0.19, tuck: 0.09, flare: 0.03, rs: 0.12, dish: 0.45, rn: 0.2, rr: 0.18, bowF: 0.17, bowR: 0.1,
    hw: [[-1, 0.88], [-0.6, 0.955], [-0.1, 0.905], [0.3, 0.9], [0.62, 0.95], [1, 0.88]],
    yd: [[-1, 0.9], [-0.6, 0.93], [0, 0.88], [0.4, 0.84], [0.8, 0.77], [1, 0.68]],
    yt: [[-1, 0.92], [-0.6, 0.965], [-0.1, 0.85], [0.3, 0.84], [0.62, 0.925], [0.88, 0.8], [1, 0.7]],
    cab: { z0: -1.86, z1: 0.62, yr: [[-1.86, 0.88], [-1.62, 1.12], [-1.2, 1.235], [-0.5, 1.3], [-0.12, 1.29], [0.1, 1.22], [0.62, 0.82]], bw: [[-1.86, 0.7], [-1.2, 0.78], [-0.3, 0.8], [0.62, 0.72]], tw: 0.6, crown: 0.05, h: 0.42, zW: 0.0, zB: -1.5, zC: -1.36, zP: -0.52, zQ: 0.2, bow: 0.12 },
    door: [-0.56, 0.36], hood: 0.35, flap: 1.3
  },
  lucane: {
    L: 3.56, zf: 1.1, zr: -1.08, wr: 0.49, sill: 0.3, tuck: 0.04, flare: 0.07, rs: 0.11, dish: 0.5, rn: 0.2, rr: 0.12, bowF: 0.14, bowR: 0.03,
    hw: [[-1, 0.96], [-0.6, 1.0], [-0.1, 0.94], [0.3, 0.94], [0.62, 1.0], [1, 0.93]],
    yd: [[-1, 1.02], [-0.3, 1.02], [0.2, 1.02], [0.5, 1.0], [0.85, 0.93], [1, 0.84]],
    yt: [[-1, 1.05], [-0.6, 1.07], [-0.1, 1.0], [0.3, 1.0], [0.62, 1.06], [0.88, 0.96], [1, 0.85]],
    cab: { z0: -0.36, z1: 0.92, yr: [[-0.36, 1.0], [-0.3, 1.42], [-0.16, 1.49], [0.12, 1.5], [0.4, 1.46], [0.92, 0.97]], bw: [[-0.36, 0.8], [0.2, 0.83], [0.92, 0.78]], tw: 0.68, crown: 0.05, h: 0.46, zW: 0.38, zB: -0.27, zC: -0.2, zP: -9, zQ: 0.52, bow: 0.1 },
    door: [-0.24, 0.62], hood: 0.72, flap: 1.18, arch: 0.045
  },
  dytique: {
    L: 3.9, zf: 1.2, zr: -1.18, wr: 0.42, sill: 0.15, tuck: 0.05, flare: 0.09, rs: 0.2, dish: 0.75, rn: 0.45, rr: 0.2, bowF: 0.32, bowR: 0.08,
    hw: [[-1, 0.98], [-0.6, 1.07], [-0.15, 0.93], [0.2, 0.95], [0.62, 1.06], [1, 0.86]],
    yd: [[-1, 0.7], [-0.6, 0.7], [-0.1, 0.61], [0.3, 0.54], [0.65, 0.46], [1, 0.32]],
    yt: [[-1, 0.72], [-0.6, 0.86], [-0.2, 0.65], [0.15, 0.59], [0.6, 0.83], [0.85, 0.64], [1, 0.36]],
    cab: { z0: -1.2, z1: 0.9, yr: [[-1.2, 0.68], [-0.7, 0.9], [-0.25, 1.0], [0.08, 0.98], [0.42, 0.85], [0.9, 0.49]], bw: [[-1.2, 0.34], [-0.6, 0.57], [0.0, 0.61], [0.9, 0.4]], tw: 0.38, crown: 0.08, h: 0.36, zW: 9, zB: -0.55, zC: -0.55, zP: -0.15, zQ: 9, bow: 0.16, bubble: true, solidRear: true },
    door: [-0.35, 0.45], hood: 0.55, flap: -0.82
  },
  capricorne: {
    L: 3.42, zf: 1.06, zr: -1.06, wr: 0.45, sill: 0.24, tuck: 0.04, flare: 0.08, rs: 0.1, dish: 0.4, rn: 0.16, rr: 0.09, bowF: 0.08, bowR: 0.02,
    hw: [[-1, 0.93], [-0.62, 0.98], [-0.1, 0.94], [0.3, 0.94], [0.62, 0.98], [1, 0.9]],
    yd: [[-1, 0.96], [-0.5, 0.97], [0.1, 0.96], [0.5, 0.92], [0.85, 0.87], [1, 0.79]],
    yt: [[-1, 0.98], [-0.62, 1.02], [-0.2, 0.95], [0.2, 0.94], [0.6, 1.01], [0.85, 0.93], [1, 0.83]],
    cab: { z0: -1.68, z1: 0.76, yr: [[-1.68, 1.02], [-1.63, 1.3], [-1.52, 1.45], [-1.2, 1.49], [-0.5, 1.5], [-0.05, 1.48], [0.16, 1.41], [0.76, 0.94]], bw: [[-1.68, 0.83], [-1.0, 0.86], [0.2, 0.86], [0.76, 0.76]], tw: 0.71, crown: 0.035, h: 0.5, zW: 0.14, zB: -1.5, zC: -1.24, zP: -0.46, zQ: 0.18, bow: 0.06 },
    door: [-0.44, 0.34], hood: 0.62, roofAt: { top: [0, 1.52, -0.55], back: [0, 1.595, -1.52] }
  }
};

class Shape {
  constructor(id) {
    const c = Object.assign(this, SPECS[id]); this.id = id; this.H = c.L / 2; this.Ra = c.wr * 1.13; this.wrf = c.wrf || c.wr; this.RaF = this.wrf * 1.13;
    for (const k of ['hw', 'yd', 'yt']) this[k] = curve(SPECS[id][k]);
    const b = SPECS[id].cab; this.cab = { ...b, yr: curve(b.yr), bw: curve(b.bw) };
  }
  // les deux essieux : position, rayon de la roue, rayon de l'arche, et voie imposée si les roues sortent de la coque
  axles() { return [[this.zf, this.wrf, this.RaF, this.trackF], [this.zr, this.wr, this.Ra, this.trackR]]; }
  // largeur d'une roue et distance de son centre à l'axe de la voiture
  wheelW(front) { return (front ? this.wwf : null) || this.ww || 0.34; }
  wheelX(front) { return (front ? this.trackF : this.trackR) || this.body(front ? this.zf : this.zr, 1, true).hw - 0.165 - (this.wheelW(front) - 0.34) / 2; }
  // point de carrosserie : s = 0 au centre du capot, ±0,5 arête d'aile, ±1 bas de caisse
  body(z, s, raw) {
    const c = this, H = c.H, t = z / H, a = Math.abs(s);
    let hw = c.hw(t), yd = c.yd(t), yt = c.yt(t), yb = c.sill, am = 0;
    for (const [zw, r, Ra, open] of c.axles()) { if (open) continue; const d = Math.abs(z - zw); if (d <= Ra + 1e-5) yb = Math.max(yb, r + Math.sqrt(Math.max(0, Ra * Ra - d * d))); am = Math.max(am, 1 - smooth(1, 1.45, d / Ra)); }
    hw += c.flare * am;
    const e = Math.max(clamp((z - H + c.rn) / c.rn, 0, 1), clamp((-z - H + c.rr) / c.rr, 0, 1)), q = 1 - Math.sqrt(1 - (e * 0.94) ** 2), cy = (yt + c.sill) / 2;
    hw *= 1 - q * 0.13; yd = lerp(yd, cy, q * 0.42); yt = lerp(yt, cy, q * 0.42); yb = lerp(yb, cy, q * 0.22);
    const rs = c.rs, xt = hw - rs, tk = c.tuck * (1 - am), ym = Math.max(lerp(c.sill, yt, 0.52), yb + (yt - yb) * 0.45);
    const P = [[0, yd], [xt * 0.55, lerp(yt, yd, c.dish)], [xt, yt], [hw - rs * 0.2, Math.max(yt - rs * 0.55, lerp(yb, yt, 0.72))], [hw, ym], [hw - tk * 0.55, yb + (ym - yb) * 0.3], [hw - tk, yb]];
    const p = spline(P, a <= 0.5 ? a * 4 : 2 + (a - 0.5) * 8), r = Math.min(1, p[0] / hw) ** 2;
    const zz = z - c.bowF * r * smooth(0.84, 1, t) + c.bowR * r * smooth(0.84, 1, -t);
    if (raw) return { hw, xt };
    return [s < 0 ? -p[0] : p[0], p[1], zz, z / c.L + 0.5, 0.5 + s / 2];
  }
  front(x, y, off = 0) { const e = this.body(this.H, 1, true).hw; return [x, y, this.H - this.bowF * Math.min(1.1, Math.abs(x) / e) ** 2 + off]; }
  rear(x, y, off = 0) { const e = this.body(-this.H, 1, true).hw; return [x, y, -this.H + this.bowR * Math.min(1.1, Math.abs(x) / e) ** 2 - off]; }
  roof(z, s) {
    const c = this.cab, a = Math.abs(s), yr = c.yr(z), bw = c.bw(z), y0 = Math.min(this.yd(z / this.H), this.yt(z / this.H)) - 0.07, k = smooth(0, 1, (yr - y0) / c.h);
    const tw = lerp(bw * 0.96, c.tw, k), cr = c.crown;
    const P = c.bubble ? [[0, yr], [tw * 0.6, yr - cr * 0.3], [tw, yr - cr], [lerp(bw, tw, 0.35), lerp(y0, yr, 0.6)], [bw, y0]] : [[0, yr], [tw * 0.6, yr - cr * 0.28], [tw, yr - cr], [lerp(bw, tw, 0.5) + 0.015, lerp(y0, yr, 0.52)], [bw, y0]];
    const p = spline(P, a * 4), r = (p[0] / bw) ** 2, xt = this.body(z, 0.5, true).xt;
    return [s < 0 ? -p[0] : p[0], p[1], z - c.bow * r * smooth(c.z1 - 0.75, c.z1, z) + c.bow * r * smooth(c.z0 + 0.6, c.z0, z), z / this.L + 0.5, 0.5 + Math.sign(s) * clamp(p[0] / xt, 0, 1) * 0.25];
  }
}
const uniq = (a, gap) => { a.sort((x, y) => x - y); return a.filter((v, i) => !i || v - a[i - 1] > gap); };
const S_BODY = [0, 0.08, 0.16, 0.25, 0.34, 0.42, 0.47, 0.5, 0.53, 0.57, 0.62, 0.68, 0.75, 0.82, 0.89, 0.95, 1], S_ROOF = [0, 0.1, 0.2, 0.3, 0.38, 0.44, 0.5, 0.56, 0.6, 0.7, 0.8, 0.9, 1];
const mirror = a => [...a.slice(1).map(v => -v).reverse(), ...a];

// ---------- dessous de caisse : on le voit à chaque aérien, pirouette et passage sur un mur ----------
function underbody(K, c) {
  const H = c.H, y = c.sill, up = new V3(0, 1, 0), fwd = new V3(0, 0, 1);
  const turned = (g, from, to) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new Q4().setFromUnitVectors(from, to)));
  const rod = (key, a, b, r, seg = 7) => { const A = new V3(...a), d = new V3(...b).sub(A), len = d.length(), m = A.addScaledVector(d.normalize(), len / 2); K.geo(key, turned(new THREE.CylinderGeometry(r, r, len, seg), up, d), m.x, m.y, m.z); };
  // longerons, traverses et plaques de protection
  const fx = c.frameX || 0.27;
  for (const s of [1, -1]) rod('frame', [s * fx, y - 0.025, -H + 0.3], [s * fx, y - 0.025, H - 0.42], 0.034, 6);
  for (const z of [c.zr + 0.27, 0, c.zf - 0.27]) K.box('frame', 0, y - 0.018, z, fx * 2 + 0.06, 0.035, 0.08);
  for (const [z, l] of [[0.34, 0.5], [-0.34, 0.5]]) { K.box('plate', 0, y - 0.006, z, 0.44, 0.012, l); for (let k = -1; k <= 1; k++) K.box('dark', 0, y - 0.014, z + k * 0.12, 0.3, 0.006, 0.035); }
  K.geo('accent', new THREE.RingGeometry(0.07, 0.115, 6), 0, y - 0.038, 0, Math.PI / 2);
  K.geo('metal', new THREE.CircleGeometry(0.052, 6), 0, y - 0.037, 0, Math.PI / 2);
  // transmission : arbre central et ponts
  rod('metal', [0, y - 0.04, c.zr], [0, y - 0.04, c.zf], 0.028);
  for (const front of [true, false]) {
    const zw = front ? c.zf : c.zr, r = front ? c.wrf : c.wr, xw = c.wheelX(front); // axe de la roue
    K.geo('frame', new THREE.SphereGeometry(0.085, 8, 6), 0, y - 0.005, zw);
    for (const s of [1, -1]) {
      rod('metal', [s * 0.06, y, zw], [s * (xw - 0.12), r, zw], 0.027);
      for (const dz of [-0.17, 0.17]) rod('frame', [s * fx, y - 0.02, zw + dz], [s * (xw - 0.15), y + 0.05, zw], 0.02, 6);
    }
    // ressorts couchés sous le plancher, à la couleur d'accent, avec leur basculeur
    const za = zw - Math.sign(zw) * 0.15;
    for (const s of [1, -1]) {
      const a = new V3(s * 0.45, y - 0.045, za), b = new V3(s * 0.09, y - 0.045, za), ax = b.clone().sub(a), len = ax.length(); ax.normalize();
      const u = new V3().crossVectors(ax, fwd).normalize(), v = new V3().crossVectors(ax, u), pts = [];
      for (let k = 0; k <= 40; k++) { const t = 0.14 + 0.72 * k / 40, ang = k / 8 * Math.PI * 2; pts.push(a.clone().addScaledVector(ax, t * len).addScaledVector(u, Math.cos(ang) * 0.042).addScaledVector(v, Math.sin(ang) * 0.042).toArray()); }
      K.tube('accent', pts, 0.012, 4, 52); rod('metal', a.toArray(), b.toArray(), 0.018, 6);
      K.geo('frame', new THREE.SphereGeometry(0.04, 8, 6), a.x, a.y, a.z); rod('frame', a.toArray(), [s * (xw - 0.15), y + 0.02, zw], 0.018, 6);
    }
  }
  // échappements, silencieux et diffuseur arrière
  for (const s of [1, -1]) { rod('metal', [s * 0.15, y - 0.045, -0.3], [s * 0.15, y - 0.045, -H + 0.02], 0.042, 9); rod('dark', [s * 0.15, y - 0.045, -H + 0.025], [s * 0.15, y - 0.045, -H + 0.005], 0.03, 9); }
  K.box('frame', 0, y - 0.04, -0.5, 0.36, 0.07, 0.3);
  for (const x of [-0.4, -0.02, 0.02, 0.4]) K.box('carbon', x, y - 0.035, -H + 0.2, 0.018, 0.07, 0.34);
  K.box('carbon', 0, y - 0.012, H - 0.34, c.splitW || 0.9, 0.016, 0.24);
}
function buildBody(id) {
  const c = new Shape(id), K = new Kit(), H = c.H, up = p => [p[0] * 0.8, p[1] - 0.45, 0];
  // coque
  let Z = []; for (let i = 0; i <= 30; i++) Z.push(lerp(-H, H, i / 30));
  for (const [zw, , Ra, open] of c.axles()) { if (open) continue; Z = Z.filter(z => Math.abs(Math.abs(z - zw) - Ra) > 0.03); for (let i = 0; i <= 14; i++) Z.push(zw - Ra * Math.cos(i / 14 * Math.PI)); Z.push(zw - Ra - 0.006, zw + Ra + 0.006); }
  for (let i = 1; i < 8; i++) { const a = Math.sin(i / 8 * Math.PI / 2); Z.push(H - c.rn + c.rn * a, -H + c.rr - c.rr * a); }
  Z = uniq(Z, 0.004);
  const S = mirror(S_BODY);
  K.grid((i, j) => { const z = (Z[i] + Z[i + 1]) / 2, k = c.cab; return z > k.z0 + 0.08 && z < k.z1 - 0.08 && Math.abs(c.body(z, (S[j] + S[j + 1]) / 2)[0]) < k.bw(z) - 0.08 ? 'dark' : 'paint'; }, Z.length - 1, S.length - 1, (i, j) => c.body(Z[i], S[j]), up);
  // dessous et passages de roue
  for (const s of [1, -1]) K.grid('dark', Z.length - 1, 3, (i, j) => { const e = c.body(Z[i], s); return [[e[0], e[1], e[2]], [e[0] * 0.56, e[1], e[2]], [e[0] * 0.56, c.sill, Z[i]], [0, c.sill, Z[i]]][j]; }, () => [0, -1, 0]);
  underbody(K, c);
  // faces avant et arrière
  for (const [zz, f] of [[H, 1], [-H, -1]]) K.grid('paint', S_BODY.length - 1, 12, (i, j) => { const e = c.body(zz, S_BODY[i]), x = e[0] * (j / 6 - 1); return [...(f > 0 ? c.front(x, e[1]) : c.rear(x, e[1])), f > 0 ? 0.985 : 0.015, 0.5]; }, () => [0, 0, f]);
  // habitacle
  const b = c.cab; let R = []; for (let i = 0; i <= 26; i++) R.push(lerp(b.z0, b.z1, i / 26));
  for (const v of [b.zW, b.zB, b.zC, b.zP - 0.04, b.zP + 0.04, b.zQ]) if (v > b.z0 && v < b.z1) { R = R.filter(z => Math.abs(z - v) > 0.035); R.push(v); }
  R = uniq(R, 0.004); const T = mirror(S_ROOF);
  if (!b.open) K.grid((i, j) => {
    const z = (R[i] + R[i + 1]) / 2, a = Math.abs(T[j] + T[j + 1]) / 2;
    if (b.bubble) return z < b.zB ? 'paint' : Math.abs(z - b.zP) < 0.04 ? 'dark' : a > 0.9 ? 'dark' : 'glass';
    if (b.spine && z < b.zB && a < b.spine) return 'paint';
    if (a > 0.44 && a < 0.6) return 'paint';
    if (a <= 0.44) return z > b.zW ? 'glass' : z < b.zB ? (b.solidRear ? 'paint' : 'glass') : b.pano ? 'glass' : 'paint';
    return z < b.zC ? 'paint' : Math.abs(z - b.zP) < 0.04 ? 'dark' : 'glass';
  }, R.length - 1, T.length - 1, (i, j) => c.roof(R[i], T[j]), p => [p[0], p[1] - 0.6, 0]);
  // intérieur vu à travers les vitres : sièges, planche de bord, volant et pilote casqué
  {
    const zd = clamp(b.z1 - 0.92, b.z0 + 0.25, b.z1 - 0.5), yf = c.yd(zd / H) - 0.04, head = b.yr(zd) - 0.17, solo = b.bubble || b.bw(zd) < 0.45, sx = solo ? 0 : Math.min(0.3, b.bw(zd) * 0.45), rise = Math.max(0.14, head - yf);
    for (const x of solo ? [0] : [sx, -sx]) { K.box('dark', x, yf + 0.06, zd + 0.06, 0.3, 0.12, 0.34); K.box('carbon', x, yf + rise * 0.48, zd - 0.19, 0.3, rise * 0.95, 0.08, -0.16); }
    K.box('accent', sx, yf + rise * 0.42, zd - 0.07, 0.27, rise * 0.62, 0.15, -0.08);
    K.geo('accent', new THREE.SphereGeometry(0.112, 16, 12), sx, head, zd - 0.05);
    K.geo('tailglass', new THREE.SphereGeometry(0.116, 16, 8, Math.PI / 2 - 0.95, 1.9, 1.22, 0.62), sx, head, zd - 0.05);
    K.box('dark', 0, yf + 0.01, b.z1 - 0.46, b.bw(b.z1 - 0.46) * 1.05, 0.08, 0.2, -0.2);
    K.geo('rubber', new THREE.TorusGeometry(0.085, 0.017, 8, 20), sx, yf + 0.17, Math.min(zd + 0.3, b.z1 - 0.42), -0.4);
    if (!b.bubble && !b.open) for (const [s0, s1] of [[-0.62, -0.16], [0.02, 0.48]]) { const a = c.roof(b.z1 - 0.06, s0), d = c.roof(b.z1 - 0.2, s1); K.tube('dark', [[a[0], a[1] + 0.012, a[2]], [d[0], d[1] + 0.016, d[2]]], 0.009, 5, 8); }
  }

  // --- outils de détail, plaqués sur la carrosserie ---
  const normal = (fn, z, s) => { const e = 0.004, A = new V3(...fn(z + e, s).slice(0, 3)).sub(new V3(...fn(z - e, s).slice(0, 3))), B = new V3(...fn(z, s + e).slice(0, 3)).sub(new V3(...fn(z, s - e).slice(0, 3))); return A.cross(B).normalize(); };
  const B = (z, s) => c.body(z, s);
  // pastille conforme à la surface ; coins arrondis et inclinaison réglables
  const patch = (key, z0, z1, s0, s1, o = {}) => K.sym(m => {
    const nu = o.nu || 10, nv = o.nv || 5;
    K.grid(key, nu, nv, (i, j) => {
      const v = j / nv, r = (o.round || 0) * (1 - Math.sqrt(1 - Math.min(1, Math.abs(2 * v - 1)) ** 2.4)), zz = lerp(z0 + r, z1 - r, i / nu) + (o.slant || 0) * (v - 0.5), ss = lerp(s0, s1, v) + (o.rise || 0) * (i / nu - 0.5);
      const p = B(zz, ss * m), n = normal(B, zz, ss * m), k = (n.y * (p[1] - 0.45) + n.x * p[0] * 0.8 < 0 ? -1 : 1) * (o.off || 0.008);
      return [p[0] + n.x * k, p[1] + n.y * k, p[2] + n.z * k, i / nu, v];
    }, up);
    });
  const decal = (key, g, z, s, off) => { const n = normal(B, z, s), p = B(z, s); if (n.y * (p[1] - 0.45) + n.x * p[0] * 0.8 < 0) n.negate(); const e = new THREE.Euler().setFromQuaternion(new Q4().setFromUnitVectors(new V3(0, 0, 1), n)); K.geo(key, g, p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off, e.x, e.y, e.z); };
  const fp = (key, x0, x1, y0, y1, o = {}) => (o.one ? f => f(1) : K.sym.bind(K))(m => {
    const nu = o.nu || 12, nv = o.nv || 4, f = o.back ? -1 : 1;
    K.grid(key, nu, nv, (i, j) => { const v = j / nv, r = (o.round || 0) * (1 - Math.sqrt(1 - Math.min(1, Math.abs(2 * v - 1)) ** 2.4)), x = lerp(x0 + r + (o.skew || 0) * v, x1 - r + (o.skew1 || 0) * v, i / nu) * m, y = lerp(y0, y1, v) + (o.lift || 0) * (i / nu); return [...(f > 0 ? c.front(x, y, o.off || 0.01) : c.rear(x, y, o.off || 0.01)), i / nu * (o.ru || 1), v * (o.rv || 1)]; }, () => [0, 0, f]);
  });
  // lame horizontale suivant l'arrondi du pare-chocs
  // les pièces rapportées peintes sont unies : sinon elles recopient un morceau du dessin
  const flat = k => k === 'paint' ? 'solid' : k;
  const blade = (key, w, y, depth, th, out, back) => { key = flat(key); for (const q of [0, 1, 2]) K.grid(key, 16, 1, (i, j) => { const x = lerp(-w, w, i / 16), e = back ? c.rear(x, y, out) : c.front(x, y, out), s = back ? 1 : -1; return q === 0 ? [x, y + th / 2, e[2] + s * depth * j] : q === 1 ? [x, y - th / 2, e[2] + s * depth * j] : [x, y + th * (j - 0.5), e[2]]; }, () => q === 0 ? [0, 1, 0] : q === 1 ? [0, -1, 0] : [0, 0, back ? -1 : 1]); };
  const wing = (key, w, y, z, ch, th, ang) => { key = flat(key); const A = [[0.5, 0], [0.3, 0.75], [0, 1], [-0.3, 0.6], [-0.5, 0.05], [-0.3, 0.1], [0, 0.15], [0.3, -0.05], [0.5, 0]]; K.grid(key, 8, 8, (i, j) => { const a = A[j], zz = a[0] * ch, yy = a[1] * th, x = lerp(-w, w, i / 8), dip = 0; return [x, y + dip + yy * Math.cos(ang) - zz * Math.sin(ang), z + zz * Math.cos(ang) + yy * Math.sin(ang)]; }, p => [0, p[1] - y - th * 0.4, p[2] - z]); };
  const nozzle = (x, y, r, len = 0.22) => { const pr = [[r * 0.72, 0], [r * 0.95, -len * 0.4], [r, -len], [r * 0.88, -len], [r * 0.7, -len * 0.3], [0.001, -len * 0.25]].map(p => new THREE.Vector2(p[0], p[1])); K.geo('metal', new THREE.LatheGeometry(pr, 18), x, y, -H - 0.02, Math.PI / 2); K.geo('glow', new THREE.CircleGeometry(r * 0.68, 18), x, y, -H - len * 0.32, 0, Math.PI); };
  const mirrorPod = (z, x, y) => K.sym(m => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.1, 0.055, 0.075); K.geo('solid', g, m * x, y, z); K.box('dark', m * (x - 0.09), y - 0.035, z, 0.14, 0.02, 0.035, 0, 0, m * 0.3); K.geo('glass', new THREE.CircleGeometry(0.05, 12), m * x, y, z - 0.076, 0, Math.PI); });
  // joncs de passage de roue et bas de caisse
  for (const [zw, , Ra, open] of c.axles()) if (!open) K.sym(m => { const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, p = c.body(zw - Ra * Math.cos(a) * 0.999, m); pts.push([p[0] + m * 0.004, p[1], p[2]]); } K.tube(c.clad || 'dark', pts, c.arch || 0.018, 6, 30); });
  K.sym(m => { const za = c.zr + c.Ra + 0.03, zb = c.zf - c.RaF - 0.03; K.grid('carbon', 10, 3, (i, j) => { const z = lerp(za, zb, i / 10), e = c.body(z, m); return [[e[0] - m * 0.1, c.sill + 0.03, z], [e[0] + m * 0.045, c.sill + 0.02, z], [e[0] + m * 0.055, c.sill - 0.03, z], [e[0] - m * 0.1, c.sill - 0.05, z]][j]; }, p => [m, 0, 0]); });

  // tige droite, garde-boue en arc au-dessus d'une roue découverte, et vitre ou jonc posé sur le flanc de l'habitacle
  const rod = (key, a, e, r, seg = 7) => { const A = new V3(...a), d = new V3(...e).sub(A), len = d.length(); const g = new THREE.CylinderGeometry(r, r, len, seg); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new Q4().setFromUnitVectors(new V3(0, 1, 0), d.normalize()))); const m = A.addScaledVector(d, len / 2); K.geo(key, g, m.x, m.y, m.z); };
  const fender = (key, zw, x, yc, R, w, a0, a1) => K.sym(m => { key = flat(key); for (const [rr, f] of [[R + 0.06, 1], [R, -1]]) K.grid(key, 16, 2, (i, j) => { const a = lerp(a0, a1, i / 16); return [m * (x - w / 2 + w * j / 2), yc + rr * Math.sin(a), zw + rr * Math.cos(a)]; }, p => [0, f * (p[1] - yc), f * (p[2] - zw)]); for (const side of [1, -1]) K.grid(side > 0 ? key : 'dark', 16, 1, (i, j) => { const a = lerp(a0, a1, i / 16), rr = R + 0.06 * j; return [m * (x + side * w / 2), yc + rr * Math.sin(a), zw + rr * Math.cos(a)]; }, () => [m * side, 0, 0]); });
  const cabPatch = (key, z0, z1, s0, s1, off = 0.012) => K.sym(m => K.grid(key, 10, 4, (i, j) => { const R_ = (a, t) => c.roof(a, t), z = lerp(z0, z1, i / 10), t = lerp(s0, s1, j / 4) * m, p = c.roof(z, t), n = normal(R_, z, t), k = (n.x * p[0] + n.y * (p[1] - 0.9) < 0 ? -1 : 1) * off; return [p[0] + n.x * k, p[1] + n.y * k, p[2] + n.z * k, i / 10, j / 4]; }, p => [p[0], p[1] - 0.9, 0]));
  DETAILS[id]({ c, K, H, B, decal, patch, fp, blade, wing, nozzle, mirrorPod, rod, fender, cabPatch });
  if (!b.bubble && !b.open) patch('metal', c.door[0] + 0.07, c.door[0] + 0.21, 0.575, 0.603, { off: 0.018, nu: 3, nv: 1 });
  return { kit: K, shape: c, normal };
}

const DETAILS = {
  cetoine({ K, H, c, decal, patch, fp, blade, wing, nozzle, mirrorPod }) {
    // phares à trois alvéoles, plaqués sur l'aile
    patch('tailglass', 1.12, 1.56, 0.5, 0.63, { round: 0.12, slant: -0.1, nu: 14 });
    for (let k = 0; k < 3; k++) { const z = 1.23 + k * 0.105, q = 0.55 + k * 0.012, o = 0.047 - k * 0.006; K.sym(m => { decal('led', new THREE.RingGeometry(o * 0.62, o, 6), z, q * m, 0.018); decal('glow', new THREE.CircleGeometry(o * 0.3, 6), z, q * m, 0.018); }); }
    fp('mesh', 0.0, 0.5, 0.27, 0.43, { round: 0.07, ru: 5, rv: 1.6 }); fp('dark', 0.52, 0.66, 0.3, 0.44, { round: 0.04 });
    blade('carbon', 0.72, 0.2, 0.3, 0.03, 0.05);
    patch('mesh', -0.44, -0.14, 0.64, 0.78, { slant: 0.12, round: 0.06 });
    fp('tailglass', 0.1, 0.78, 0.62, 0.76, { back: 1, round: 0.06 }); K.sym(m => { for (let k = 0; k < 4; k++) { const p = c.rear(m * (0.24 + k * 0.145), 0.69, 0.02); K.geo('tail', new THREE.RingGeometry(0.032, 0.052, 6), p[0], p[1], p[2], 0, Math.PI); } });
    fp('dark', 0, 0.62, 0.24, 0.45, { back: 1, round: 0.05 }); blade('carbon', 0.66, 0.2, 0.34, 0.03, 0.05, true);
    K.sym(m => nozzle(m * 0.13, 0.36, 0.105)); for (const x of [-0.42, 0.42]) for (const d of [-0.07, 0.07]) K.box('carbon', x + d, 0.24, -H - 0.01, 0.014, 0.12, 0.2);
    wing('paint', 0.72, 0.93, -H + 0.03, 0.26, 0.03, -0.2);
    mirrorPod(0.42, 0.98, 0.95);
  },
  carabe({ K, H, c, patch, fp, blade, wing, nozzle, mirrorPod }) {
    patch('tailglass', 1.5, 1.86, 0.44, 0.66, { round: 0.1, slant: -0.1 }); for (const s of [0.49, 0.545, 0.6]) patch('led', 1.58, 1.8, s, s + 0.018, { off: 0.016, slant: -0.03, nv: 2 });
    fp('mesh', 0.0, 0.62, 0.23, 0.33, { round: 0.05, ru: 6 }); blade('carbon', 0.95, 0.16, 0.42, 0.03, 0.14);
    K.sym(m => { K.box('carbon', m * 0.94, 0.22, H - 0.24, 0.016, 0.12, 0.3); K.box('carbon', m * 0.84, 0.36, H - 0.1, 0.2, 0.014, 0.16, 0.25); });
    // entrée d'air de pavillon et dérive dorsale
    K.geo('solid', new THREE.CylinderGeometry(0.1, 0.15, 0.62, 16, 1, true), 0, 1.085, -0.44, Math.PI / 2 - 0.16); K.geo('dark', new THREE.CircleGeometry(0.1, 16), 0, 1.128, -0.14, -0.16);
    const f = new THREE.Shape([[-0.62, 1.1], [-1.25, 1.2], [-H + 0.16, 1.22], [-H + 0.08, 0.7], [-1.2, 0.8], [-0.6, 0.96]].map(p => new THREE.Vector2(...p)));
    K.geo('solid', new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), 0.015, 0, 0, 0, -Math.PI / 2);
    wing('carbon', 0.96, 1.16, -H + 0.12, 0.36, 0.045, -0.16); wing('accent', 0.96, 1.235, -H - 0.06, 0.13, 0.02, -0.5);
    K.sym(m => { K.box('solid', m * 0.965, 1.12, -H + 0.06, 0.018, 0.22, 0.42); K.box('dark', m * 0.42, 0.95, -H + 0.2, 0.025, 0.42, 0.13, 0.18); });
    // ouïes au-dessus des roues
    for (const zw of [c.zf, c.zr]) for (let i = 0; i < 4; i++) patch('dark', zw - 0.17 + i * 0.09, zw - 0.125 + i * 0.09, 0.36, 0.47, { off: 0.01, nu: 2, nv: 3 });
    patch('mesh', -0.62, -0.12, 0.6, 0.82, { slant: 0.2, round: 0.08 });
    fp('dark', 0, 0.86, 0.24, 0.6, { back: 1, round: 0.05 }); K.sym(m => { K.box('tail', m * 0.9, 0.64, -H - 0.012, 0.03, 0.26, 0.02); K.box('tail', m * 0.8, 0.755, -H - 0.012, 0.2, 0.025, 0.02); });
    for (let i = -4; i <= 4; i++) K.box('carbon', i * 0.18, 0.24, -H + 0.02, 0.015, 0.2, 0.32); nozzle(0, 0.46, 0.15, 0.24); K.sym(m => nozzle(m * 0.33, 0.44, 0.085));
    mirrorPod(0.5, 0.8, 0.86);
  },
  frelon({ K, H, c, patch, fp, blade, wing, nozzle }) {
    patch('dark', 1.24, 1.62, 0.5, 0.64, { round: 0.12, slant: -0.16 }); patch('led', 1.3, 1.6, 0.535, 0.553, { off: 0.016, slant: -0.02, nv: 2 }); patch('led', 1.36, 1.56, 0.59, 0.602, { off: 0.016, slant: -0.02, nv: 2 });
    // nez pointu entouré de deux prises d'air
    fp('mesh', 0.16, 0.48, 0.25, 0.4, { round: 0.06, ru: 3, rv: 1.5, skew: 0.04 }); blade('carbon', 0.66, 0.19, 0.32, 0.03, 0.07);
    // prises d'air latérales creusées derrière les portes
    patch('dark', -0.62, -0.16, 0.56, 0.86, { slant: 0.26, round: 0.1, off: 0.012 }); patch('accent', -0.6, -0.2, 0.555, 0.575, { off: 0.022, nv: 2 });
    // arceau et double dérive
    K.tube('metal', [[-0.4, 0.84, -0.6], [-0.37, 1.12, -0.52], [-0.2, 1.25, -0.46], [0.2, 1.25, -0.46], [0.37, 1.12, -0.52], [0.4, 0.84, -0.6]], 0.03, 8, 30);
    const f = new THREE.Shape([[-1.05, 0.88], [-1.62, 1.22], [-1.86, 1.24], [-1.72, 0.78]].map(p => new THREE.Vector2(...p)));
    K.sym(m => { K.geo('solid', new THREE.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), m * 0.6 + 0.0125, 0, 0, 0, -Math.PI / 2, 0); K.box('accent', m * 0.6, 1.235, -1.75, 0.05, 0.02, 0.24, 0.08); });
    wing('carbon', 0.58, 1.0, -1.7, 0.2, 0.03, -0.24);
    for (let i = 0; i < 5; i++) patch('dark', -1.42 + i * 0.09, -1.375 + i * 0.09, 0.02, 0.22, { off: 0.012, nu: 2, nv: 4 });
    fp('dark', 0, 0.62, 0.26, 0.52, { back: 1, round: 0.08 }); K.sym(m => { K.geo('tail', new THREE.TorusGeometry(0.085, 0.017, 8, 22), m * 0.62, 0.6, -H - 0.0, 0, 0); K.geo('dark', new THREE.CylinderGeometry(0.11, 0.12, 0.08, 20), m * 0.62, 0.6, -H + 0.035, Math.PI / 2); });
    nozzle(0, 0.4, 0.17, 0.28); blade('carbon', 0.6, 0.2, 0.3, 0.03, 0.04, true);
  },
  mante({ K, H, c, patch, fp, blade, wing, nozzle, mirrorPod }) {
    // bandeau lumineux et calandre fermée
    fp('tailglass', 0, 0.8, 0.565, 0.645, { round: 0.02 }); fp('led', 0.0, 0.78, 0.598, 0.614, { off: 0.018, nv: 1 }); patch('tailglass', 1.62, 1.88, 0.6, 0.7, { slant: 0.05 }); patch('led', 1.68, 1.87, 0.645, 0.66, { off: 0.016, nv: 1 });
    fp('mesh', 0, 0.66, 0.26, 0.4, { ru: 7, rv: 1.4, skew1: -0.08 }); fp('dark', 0.7, 0.79, 0.26, 0.5, { skew: 0.02 }); blade('carbon', 0.8, 0.2, 0.3, 0.03, 0.06);
    // bossage et ouïes de capot
    patch('dark', 0.86, 1.2, 0.2, 0.27, { slant: -0.1, off: 0.012 }); patch('dark', 0.44, 0.7, 0.62, 0.76, { slant: 0.14, off: 0.012 }); patch('metal', 0.42, 0.46, 0.6, 0.78, { slant: 0.14, off: 0.02, nu: 2 });
    K.sym(m => { K.box('metal', m * 0.925, 0.76, -0.4, 0.012, 0.022, 0.17); });
    fp('tailglass', 0, 0.8, 0.66, 0.76, { back: 1, round: 0.02 }); fp('tail', 0, 0.78, 0.7, 0.722, { back: 1, off: 0.018, nv: 1 }); K.sym(m => K.box('tail', m * 0.775, 0.64, -H + 0.06, 0.02, 0.13, 0.02));
    fp('dark', 0, 0.68, 0.24, 0.42, { back: 1, round: 0.03 }); K.sym(m => { nozzle(m * 0.5, 0.33, 0.085); nozzle(m * 0.3, 0.33, 0.085); }); blade('carbon', 0.72, 0.2, 0.3, 0.03, 0.05, true);
    wing('paint', 0.6, 1.17, -1.72, 0.3, 0.035, 0.1); mirrorPod(0.26, 0.97, 0.94);
    K.sym(m => K.tube('metal', [0.0, -0.3, -0.8, -1.2, -1.5].map(z => { const p = c.roof(z, m * 0.46); return [p[0], p[1] + 0.03, p[2]]; }), 0.014, 6, 20));
  },
  lucane({ K, H, c, patch, fp, blade, nozzle, mirrorPod }) {
    fp('dark', 0, 0.86, 0.42, 0.72, { round: 0.03 }); fp('mesh', 0, 0.44, 0.47, 0.68, { off: 0.02, ru: 5, rv: 2 });
    K.sym(m => { for (const x of [0.58, 0.74]) { const p = c.front(m * x, 0.59, 0.03); K.geo('led', new THREE.BoxGeometry(0.115, 0.05, 0.02), p[0], p[1] + 0.035, p[2], 0, m * 0.22); K.geo('glass', new THREE.BoxGeometry(0.13, 0.15, 0.03), p[0], p[1], p[2] - 0.012, 0, m * 0.22); } });
    // pare-buffle, plaque de protection et anneaux
    K.tube('metal', [[-0.62, 0.34, H + 0.0], [-0.58, 0.4, H + 0.12], [-0.4, 0.44, H + 0.16], [0.4, 0.44, H + 0.16], [0.58, 0.4, H + 0.12], [0.62, 0.34, H + 0.0]], 0.032, 8, 30);
    K.geo('metal', new THREE.BoxGeometry(1.0, 0.02, 0.42), 0, 0.33, H - 0.1, -0.5); K.sym(m => K.geo('accent', new THREE.TorusGeometry(0.045, 0.014, 8, 16), m * 0.34, 0.37, H + 0.1, 0, 0));
    // rampe de toit
    K.geo('dark', new THREE.BoxGeometry(1.1, 0.1, 0.09), 0, 1.545, 0.34); for (let i = -2; i <= 2; i++) K.geo('led', new THREE.CircleGeometry(0.036, 14), i * 0.2, 1.547, 0.388);
    K.geo('solid', new THREE.BoxGeometry(0.4, 0.09, 0.3), 0, 1.53, 0.02); K.box('dark', 0, 1.53, 0.172, 0.34, 0.06, 0.01);
    // benne : fond sombre, ridelles, arceau et roue de secours
    patch('dark', -1.62, -0.42, 0, 0.42, { off: 0.012, nv: 4 }); K.sym(m => K.tube('dark', [-1.68, -1.3, -0.8, -0.4].map(z => { const p = c.body(z, m * 0.47); return [p[0], p[1] + 0.03, p[2]]; }), 0.035, 8, 20));
    K.sym(m => { K.tube('metal', [[m * 0.72, 1.02, -0.5], [m * 0.68, 1.34, -0.48], [m * 0.5, 1.44, -0.47], [0, 1.45, -0.47]], 0.035, 8, 20); K.tube('metal', [[m * 0.62, 1.4, -0.48], [m * 0.68, 1.2, -1.0], [m * 0.72, 1.04, -1.5]], 0.03, 8, 14); });
    c.spare = [0, 1.14, -1.02];
    patch('dark', -1.72, 1.7, 0.86, 1, { off: 0.014, nu: 40, nv: 3 }); patch('metal', -0.02, 0.12, 0.6, 0.625, { off: 0.02, nu: 3, nv: 1 });
    K.sym(m => { K.box('tail', m * 0.85, 0.83, -H - 0.01, 0.07, 0.2, 0.03); K.box('dark', m * 0.85, 0.83, -H + 0.0, 0.1, 0.25, 0.03); }); fp('dark', 0, 0.8, 0.36, 0.58, { back: 1, round: 0.03 }); K.sym(m => nozzle(m * 0.3, 0.46, 0.12)); K.box('metal', 0, 0.34, -H - 0.04, 0.8, 0.05, 0.1);
    K.box('solid', 0, 0.79, -H - 0.012, 1.1, 0.3, 0.02); K.box('dark', 0, 0.89, -H - 0.025, 0.24, 0.035, 0.02);
    mirrorPod(0.56, 1.03, 1.12); K.sym(m => { K.box('rubber', m * 0.86, 0.34, c.zr - c.Ra - 0.02, 0.26, 0.26, 0.02, 0.1); });
  },
  dytique({ K, H, c, patch, fp, blade, wing, nozzle, mirrorPod }) {
    // yeux étirés sur les ailes avant, comme ceux d'un coléoptère d'eau
    patch('tailglass', 1.22, 1.72, 0.43, 0.63, { round: 0.14, slant: -0.14, nu: 14 });
    patch('led', 1.3, 1.68, 0.47, 0.49, { off: 0.016, slant: -0.05, nv: 2 }); patch('led', 1.36, 1.6, 0.545, 0.562, { off: 0.016, slant: -0.04, nv: 2 });
    // bouche très basse et large, lame avant et dérives de bout d'aile
    fp('mesh', 0.0, 0.7, 0.2, 0.3, { round: 0.04, ru: 7 }); blade('carbon', 1.0, 0.15, 0.44, 0.028, 0.12);
    K.sym(m => { K.box('carbon', m * 0.99, 0.24, H - 0.34, 0.018, 0.13, 0.42); K.box('accent', m * 0.99, 0.315, H - 0.34, 0.03, 0.016, 0.34); });
    // deux nervures d'élytres de l'habitacle à la poupe, ouïes en lames derrière les portes
    K.sym(m => K.tube('accent', [-0.7, -1.1, -1.45, -1.75].map(z => { const p = c.body(z, m * 0.12); return [p[0], p[1] + 0.018, p[2]]; }), 0.014, 6, 16));
    for (let i = 0; i < 3; i++) patch('dark', -0.74 + i * 0.16, -0.64 + i * 0.16, 0.58, 0.84, { slant: 0.2, off: 0.012, nu: 2, nv: 4 });
    // poupe : bandeau de feux continu, diffuseur, aileron bas et large
    fp('dark', 0, 0.9, 0.24, 0.52, { back: 1, round: 0.05 }); fp('tail', 0, 0.88, 0.555, 0.585, { back: 1, off: 0.018, nv: 1 });
    for (let i = -3; i <= 3; i++) K.box('carbon', i * 0.22, 0.2, -H + 0.04, 0.016, 0.14, 0.34);
    wing('carbon', 1.04, 0.94, -H + 0.16, 0.34, 0.035, -0.12);
    K.sym(m => { K.box('solid', m * 1.045, 0.88, -H + 0.16, 0.018, 0.2, 0.4); K.box('dark', m * 0.55, 0.82, -H + 0.2, 0.025, 0.24, 0.12, 0.15); });
    K.sym(m => nozzle(m * 0.36, 0.38, 0.105, 0.2));
    mirrorPod(0.5, 0.84, 0.78);
  },
  capricorne({ K, H, c, patch, fp, blade, wing, nozzle, mirrorPod }) {
    // calandre rectangulaire et phares carrés aux angles
    fp('dark', 0, 0.6, 0.48, 0.72, { round: 0.03 }); fp('mesh', 0, 0.55, 0.5, 0.7, { off: 0.018, ru: 6, rv: 1.6 });
    fp('tailglass', 0.64, 0.86, 0.54, 0.74, { round: 0.03 }); fp('led', 0.67, 0.83, 0.625, 0.655, { off: 0.018, nv: 1 });
    // rampe de quatre projecteurs de rallye, à six pans, devant le capot
    for (const x of [-0.42, -0.14, 0.14, 0.42]) { const p = c.front(x, 0.82, 0.06); K.geo('dark', new THREE.CylinderGeometry(0.105, 0.09, 0.09, 6), p[0], p[1], p[2], Math.PI / 2); K.geo('led', new THREE.CircleGeometry(0.07, 6), p[0], p[1], p[2] + 0.05); }
    K.box('dark', 0, 0.71, H - 0.04, 0.96, 0.025, 0.09);
    blade('carbon', 0.82, 0.27, 0.24, 0.035, 0.07);
    // prise d'air de capot, jonc de flanc et trappe
    patch('dark', 0.86, 1.22, 0.14, 0.3, { slant: -0.04, off: 0.012, round: 0.03 }); patch('accent', -0.86, 0.52, 0.665, 0.692, { off: 0.02, nu: 24, nv: 1 }); patch('metal', -0.98, -0.82, 0.57, 0.63, { off: 0.016, nu: 4, nv: 2, round: 0.06 });
    // hayon droit : feux verticaux, poignée, pare-chocs et double sortie
    K.sym(m => { K.box('dark', m * 0.73, 0.76, -H + 0.005, 0.16, 0.32, 0.03); K.box('tail', m * 0.73, 0.76, -H - 0.012, 0.09, 0.25, 0.02); });
    K.box('metal', 0, 0.72, -H - 0.015, 0.34, 0.03, 0.02); fp('dark', 0, 0.86, 0.3, 0.52, { back: 1, round: 0.04 }); blade('carbon', 0.72, 0.27, 0.18, 0.035, 0.05, true);
    K.sym(m => nozzle(m * 0.45, 0.4, 0.1, 0.2));
    // becquet de toit, barres et bavettes
    wing('paint', 0.78, 1.56, -1.5, 0.3, 0.03, -0.14); K.sym(m => { K.box('dark', m * 0.66, 1.52, -1.46, 0.03, 0.09, 0.2); K.tube('metal', [0.06, -0.4, -0.9, -1.3].map(z => { const p = c.roof(z, m * 0.4); return [p[0], p[1] + 0.035, p[2]]; }), 0.016, 6, 14); });
    mirrorPod(0.48, 1.04, 0.92);
    K.sym(m => K.box('rubber', m * 0.86, 0.3, c.zr - c.Ra - 0.03, 0.24, 0.3, 0.02, 0.12));
  }
};

// ---------- jantes ----------
const RIMS = { cinq: '5 branches', turbine: 'Turbine', multi: 'Multibranche' };
function buildWheel(style, r, w, wall) {
  const K = new Kit(), rot = g => { g.rotateZ(-Math.PI / 2); return g; }, L = (key, pts, n = 28) => K.geo(key, rot(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0] * r, p[1] * w)), n)));
  L('rubber', [[0.68, -0.4], [0.72, -0.5], [0.9, -0.5], [0.965, -0.44], [0.99, -0.34], [1, -0.25], [0.962, -0.22], [0.962, -0.17], [1, -0.14], [1, -0.04], [0.962, -0.02], [0.962, 0.02], [1, 0.04], [1, 0.14], [0.962, 0.17], [0.962, 0.22], [1, 0.25], [0.99, 0.34], [0.965, 0.44], [0.9, 0.5], [0.72, 0.5], [0.68, 0.4]], 40);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 + 0.31; K.geo('metal', rot(new THREE.CylinderGeometry(r * 0.032, r * 0.032, 0.03, 6)), w * 0.42, Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); }
  if (wall) L('white', [[0.855, 0.506], [0.745, 0.506]]);
  L('rim', [[0.7, 0.44], [0.685, 0.47], [0.66, 0.44], [0.63, 0.3], [0.62, -0.3], [0.68, -0.42]]);
  L('metal', [[0.001, -0.02], [0.52, -0.02], [0.52, 0.04], [0.001, 0.04]], 24); L('rim', [[0.001, 0.4], [0.09, 0.4], [0.13, 0.34], [0.15, 0.1], [0.001, 0.1]], 14); L('accent', [[0.001, 0.42], [0.055, 0.42], [0.06, 0.39]], 10);
  const spoke = (a, wi, wo, tw, th) => {
    const P = [], f = (rad, wd, x, dx) => { for (const [s, d] of [[-1, 0], [1, 0], [1, dx], [-1, dx]]) { const t = a + (rad - 0.1) * tw, c = Math.cos(t), q = Math.sin(t), yy = rad * r, zz = s * wd * r; P.push([(x - d) * w, yy * c - zz * q, yy * q + zz * c]); } };
    f(0.1, wi, 0.3, th); f(0.38, (wi + wo) / 2 * 0.9, 0.36, th); f(0.67, wo, 0.43, th);
    K.grid('rim', 2, 4, (i, j) => P[i * 4 + j % 4], p => [0.2, 0, 0]);
  };
  if (style === 'cinq') for (let i = 0; i < 5; i++) for (const d of [-0.15, 0.15]) spoke(i / 5 * 6.2832 + d, 0.05, 0.055, 0, 0.16);
  if (style === 'turbine') for (let i = 0; i < 11; i++) spoke(i / 11 * 6.2832, 0.03, 0.12, 0.75, 0.08);
  if (style === 'multi') for (let i = 0; i < 9; i++) spoke(i / 9 * 6.2832, 0.045, 0.04, 0, 0.18);
  // les autres modèles (roues.js) : points donnés par [position sur l'essieu, rayon, angle]
  const at = ([x, rad, a]) => new V3(x * w, rad * r * Math.cos(a), rad * r * Math.sin(a));
  const bar = (p, q, rad, key = 'rim') => { const A = at(p), d = at(q).sub(A), len = d.length(), geo = new THREE.CylinderGeometry(rad * r, rad * r, len, 6); geo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new Q4().setFromUnitVectors(new V3(0, 1, 0), d.normalize()))); const m = A.addScaledVector(d, len / 2); K.geo(key, geo, m.x, m.y, m.z); };
  const plate = (key, shape, x, a, t) => { const geo = new THREE.ExtrudeGeometry(shape, { depth: t * w, bevelEnabled: true, bevelThickness: 0.012, bevelSize: r * 0.012, bevelSegments: 1, curveSegments: 10 }); geo.rotateY(Math.PI / 2); geo.applyMatrix4(new THREE.Matrix4().makeRotationX(a)); geo.translate(x * w, 0, 0); K.geo(key, geo); };
  const box = (key, rad, a, x, [sx, sy, sz]) => { const geo = new THREE.BoxGeometry(sx, sy, sz); geo.applyMatrix4(new THREE.Matrix4().makeRotationX(a)); const p = at([x, rad, a]); K.geo(key, geo, p.x, p.y, p.z); };
  WHEELS[style]?.[1]({ r, w, L, spoke, bar, plate, box });
  return K;
}

// ---------- matières ----------
const FINISH = { vernis: 'Vernie', metal: 'Métallisée', mat: 'Mate' };
const ACCENTS = { ivoire: { name: 'Ivoire', c: '#fbf3e4' }, noir: { name: 'Noir', c: '#15131a' }, bleu: { name: 'Bleu', c: '#1f6feb' }, menthe: { name: 'Menthe', c: '#2fd6a3' }, violet: { name: 'Violet', c: '#8a4dff' } };
const LIVERY = { uni: 'Unie', bandes: 'Bandes', alveoles: 'Alvéoles', course: 'Course', lame: 'Lame' };
function canvasTex(w, h, draw, repeat, linear) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (!linear) t.encoding = THREE.sRGBEncoding;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const hexPath = (g, x, y, r, rot = 0) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = rot + k * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
function paintTex(c, color, livery, accent, big) {
  const W = big ? 2048 : 1024, Hh = W / 2, acc = ACCENTS[accent].c, base = '#' + new THREE.Color(color).getHexString();
  return canvasTex(W, Hh, g => {
    g.scale(W / 1024, W / 1024); g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
    // u : arrière → avant ; v : bas gauche → axe → bas droit. Les deux flancs sont dessinés en miroir.
    const X = z => (z / c.L + 0.5) * 1024, side = fn => { for (const m of [1, -1]) { g.save(); g.translate(0, 256); g.scale(1, m); fn(m); g.restore(); } };
    if (livery === 'bandes') { g.fillStyle = acc; for (const y of [215, 263]) g.fillRect(0, y, 1024, 34); side(() => { g.fillRect(X(c.zr + c.Ra), 228, X(c.zf - c.Ra) - X(c.zr + c.Ra), 12); }); }
    if (livery === 'alveoles') side(() => { g.fillStyle = acc; for (let i = 0; i < 34; i++) for (let j = 0; j < 14; j++) { const x = i * 24, y = j * 20.8 + (i & 1 ? 10.4 : 0), k = clamp(1.15 - x / 640 - Math.random() * 0.12, 0, 1); if (k > 0.05 && y < 250) { hexPath(g, x, y, 13.2 * k); g.fill(); } } });
    if (livery === 'course') side(m => {
      g.fillStyle = acc; g.beginPath(); g.moveTo(0, 256); g.lineTo(X(-0.1), 256); g.lineTo(X(0.55), 128); g.lineTo(X(0.4), 118); g.lineTo(0, 150); g.fill();
      const x = X((c.door[0] + c.door[1]) / 2 + 0.14), y = 186; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 44, 36, 0, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#111'; g.stroke();
      // les deux flancs lisent la texture dans des sens opposés : on compense pour garder un numéro lisible
      g.save(); g.translate(x, y); g.rotate(Math.PI); g.scale(-m, -1); g.fillStyle = '#111'; g.font = '900 52px "Barlow Condensed","Arial Narrow",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('07', 0, 3); g.restore();
    });
    if (livery === 'lame') side(() => { g.fillStyle = acc; g.beginPath(); g.moveTo(1024, 60); g.lineTo(X(0.5), 132); g.lineTo(X(-0.6), 150); g.lineTo(0, 108); g.lineTo(0, 134); g.lineTo(X(-0.6), 182); g.lineTo(X(0.55), 160); g.lineTo(1024, 96); g.fill(); g.globalAlpha = 0.45; g.beginPath(); g.moveTo(0, 150); g.lineTo(X(-0.7), 196); g.lineTo(X(0.4), 176); g.lineTo(X(-0.7), 212); g.lineTo(0, 176); g.fill(); g.globalAlpha = 1; });
    const deco = DECOS[livery]; if (deco) deco[1](g, { c, X, acc, base, side, r: seeded(livery) });
    // jeux de carrosserie, ombrage des bas de caisse
    side(() => {
      const sh = g.createLinearGradient(0, 190, 0, 256); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = sh; g.fillRect(0, 190, 1024, 66);
      const line = pts => { for (const [w, s, d] of [[5, 'rgba(0,0,0,.24)', 0], [2.2, 'rgba(0,0,0,.92)', 0], [1.1, 'rgba(255,255,255,.4)', 2.2]]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); pts.forEach(p => g.lineTo(p[0] + d, p[1] + d)); g.stroke(); } };
      const [a, b] = c.door.map(X); line([[a + 14, 128], [a, 176], [a + 10, 236], [b - 26, 240], [b, 220], [b + 6, 128]]);
      const h = X(c.hood); line([[h, 0], [h + 8, 92], [X(c.H) - 70, 108], [X(c.H) - 20, 96]]); line([[X(-c.H) + 24, 92], [X(c.zr - 0.1), 108], [X(c.zr + 0.45), 104], [X(c.zr + 0.5), 0]]);
      line([[X(c.H) - 74, 256], [X(c.H) - 82, 150]]); line([[X(-c.H) + 66, 256], [X(-c.H) + 74, 150]]);
    });
  });
}
const SHARED = {};
function sharedMats() {
  if (SHARED.glass) return SHARED;
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const mesh = canvasTex(128, 128, (g) => { g.fillStyle = '#050506'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#50545c'; g.lineWidth = 5; const s = 128 / 4; for (let i = -1; i < 6; i++) for (let j = -1; j < 7; j++) { hexPath(g, i * s * 1.5 / 1.5, j * s * 0.98 + (i & 1 ? s * 0.49 : 0), s * 0.56); g.stroke(); } }, true);
  const trim = S({ vertexColors: true, roughness: 1, metalness: 1 });
  trim.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 mr;varying vec2 vMR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR=mr;'); s.fragmentShader = 'varying vec2 vMR;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMR.x;'); };
  return Object.assign(SHARED, {
    glass: new THREE.MeshPhysicalMaterial({ color: lin(0x0d141c), metalness: 0, roughness: 0.03, reflectivity: 0.9, envMapIntensity: 2.2, transparent: true, opacity: 0.56 }),
    trim, mesh: S({ map: mesh, roughness: 0.45, metalness: 0.5 }), lights: new THREE.MeshBasicMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 0.25) })
  });
}
const TONES = { tailglass: [lin(0x0b0c10), 0.3, 0.08], dark: [lin(0x17181b), 0.1, 0.62], rubber: [lin(0x141416), 0, 0.92], carbon: [lin(0x131418), 0.4, 0.3], metal: [lin(0xb9bdc4), 1, 0.28], frame: [lin(0x8d95a3), 0.75, 0.4], plate: [lin(0x3c414c), 0.55, 0.46], white: [lin(0xf2efe6), 0, 0.7] };
const LAMPS = { led: [new THREE.Color(5, 5.2, 5.6), 0, 1], tail: [new THREE.Color(2.6, 0.015, 0.02), 0, 1], blue: [new THREE.Color(0.08, 0.5, 4.4), 0, 1] };
const caliperGeo = r => { const s = new THREE.Shape(); s.absarc(0, 0, r * 0.54, -0.42, 0.42, false); s.absarc(0, 0, r * 0.36, 0.42, -0.42, true); const g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -0.03); g.rotateY(Math.PI / 2); return g; };
const BODY_CACHE = {}, WHEEL_CACHE = {}, HULLS = {};
// Les coques (une par carrosserie, jante et couleur) sont gardées en nombre limité : au-delà, les moins récemment
// utilisées libèrent leur mémoire graphique. Elles se reconstruisent si on les redemande.
let hullTick = 0;
function trimHulls(keep = 14) {
  const keys = Object.keys(HULLS); if (keys.length <= keep) return;
  for (const k of keys.sort((a, b) => HULLS[a].used - HULLS[b].used).slice(0, keys.length - keep)) {
    for (const o of [HULLS[k].hull, ...HULLS[k].wheels, ...HULLS[k].cals]) o.traverse(m => m.geometry?.dispose());
    delete HULLS[k];
  }
}
// tuyères des flammes de nitro : [x, y, rayon] pour chaque voiture
const JETS = { cetoine: [[0.13, 0.36, 0.1], [-0.13, 0.36, 0.1]], carabe: [[0, 0.46, 0.15], [0.33, 0.44, 0.08], [-0.33, 0.44, 0.08]], frelon: [[0, 0.4, 0.17]], mante: [[0.4, 0.33, 0.12], [-0.4, 0.33, 0.12]], lucane: [[0.3, 0.46, 0.12], [-0.3, 0.46, 0.12]], dytique: [[0.36, 0.38, 0.11], [-0.36, 0.38, 0.11]], capricorne: [[0.45, 0.4, 0.11], [-0.45, 0.4, 0.11]] };
// ---------- feux : halos de stop et de recul ; la nuit, veilleuses, phares et leur tache au sol ----------
const LIGHT = { night: false, geo: {}, tex: {} };
const LAMP_AT = { // r : demi-écart et hauteur des feux arrière ; f : position (z) et tour de section (s) des phares sur la coque, ou front : sur la face avant
  cetoine: { r: [0.46, 0.69], f: [1.33, 0.55] }, carabe: { r: [0.85, 0.69], f: [1.69, 0.545] }, frelon: { r: [0.62, 0.6], f: [1.45, 0.565] },
  mante: { r: [0.6, 0.71], f: [1.775, 0.65] }, lucane: { r: [0.85, 0.83], front: [0.66, 0.6] }, dytique: { r: [0.66, 0.57], f: [1.48, 0.515] },
  capricorne: { r: [0.73, 0.76], front: [0.76, 0.64] }
};
const lampTex = () => LIGHT.tex.dot || (LIGHT.tex.dot = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
// le faisceau au sol : plus fort devant le pare-chocs, fondu sur les côtés et au loin
const beamTex = () => LIGHT.tex.beam || (LIGHT.tex.beam = canvasTex(64, 128, g => { const im = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const t = 1 - y / 127, side = Math.abs(x / 63 - 0.5) * 2, spread = 0.42 + 0.58 * t, a = Math.max(0, 1 - (side / spread) ** 2) * Math.pow(1 - t, 1.5) * Math.min(1, t * 9), o = (y * 64 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255 * a; } g.putImageData(im, 0, 0); }));
// petits rectangles lumineux posés sur la carrosserie : [centre, normale] de chacun
function lampQuads(list, w, h) {
  const pos = [], uv = [], idx = [], up = new V3(0, 1, 0);
  list.forEach(([p, n], k) => {
    const x = new V3().crossVectors(up, n).normalize(), y = new V3().crossVectors(n, x);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = p.clone().addScaledVector(x, i * w / 2).addScaledVector(y, j * h / 2); pos.push(v.x, v.y, v.z); uv.push((i + 1) / 2, (j + 1) / 2); }
    const o = k * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function lampGeo(type, B) {
  if (LIGHT.geo[type]) return LIGHT.geo[type];
  const c = B.shape, at = LAMP_AT[type], back = new V3(0, 0, -1), ahead = new V3(0, 0, 1), rear = (x, y) => [new V3(...c.rear(x, y, 0.06)), back];
  const head = [1, -1].map(m => {
    if (at.front) return [new V3(...c.front(m * at.front[0], at.front[1], 0.07)), ahead];
    const [z, s] = at.f, n = B.normal((a, b) => c.body(a, b), z, s * m); if (n.y < 0) n.negate();
    return [new V3(...c.body(z, s * m).slice(0, 3)).addScaledVector(n, 0.03), n];
  });
  ahead.set(0, 0, 0.08); const [x, y] = at.r, z0 = c.H - 0.15, z1 = c.H + 8.5, beam = new THREE.BufferGeometry();
  beam.setAttribute('position', new THREE.Float32BufferAttribute([-2.3, 0.06, z1, 2.3, 0.06, z1, 2.3, 0.06, z0, -2.3, 0.06, z0], 3)); beam.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); beam.setIndex([0, 2, 1, 0, 3, 2]);
  return LIGHT.geo[type] = { tail: lampQuads([rear(x, y), rear(-x, y)], 0.62, 0.36), rev: lampQuads([rear(x * 0.55, y - 0.17), rear(-x * 0.55, y - 0.17)], 0.3, 0.18), head: head.map(([p, n]) => p.clone().addScaledVector(n, 0.14).add(ahead)), beam };
}
const LAMP_LOOK = { tail: [2.4, 0.015, 0.03, 1], rev: [1.5, 1.55, 1.7, 0.9], head: [1.5, 1.42, 1.2, 0.9], beam: [1, 0.93, 0.72, 0.055] };
function addLamps(type, B, body, G) {
  const geo = lampGeo(type, B), out = { mats: [] };
  for (const k in LAMP_LOOK) {
    const [r, g, b, a] = LAMP_LOOK[k], look = { map: k === 'beam' ? beamTex() : lampTex(), color: new THREE.Color(r, g, b), opacity: a, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending };
    // les phares : un halo qui fait face à la caméra ; le reste est posé sur la carrosserie ou au sol
    const m = k === 'head' ? new THREE.SpriteMaterial(look) : new THREE.MeshBasicMaterial({ ...look, polygonOffset: true, polygonOffsetFactor: -2 });
    const o = out[k] = k === 'head' ? new THREE.Group() : new THREE.Mesh(geo[k], m); out.mats.push(m); o.visible = false; o.renderOrder = 3; (k === 'beam' ? G : body).add(o);
    if (k === 'head') for (const p of geo.head) { const sp = new THREE.Sprite(m); sp.position.copy(p); sp.scale.setScalar(0.8); o.add(sp); }
  }
  return out;
}
function carMesh(type, team, look = {}) {
  const { livery = 'uni', accent = 'ivoire', rim = 'cinq', finish = 'vernis', big = false, trail = 'flamme', topper = 'aucun', paint = null, glow = 'aucune', rimPaint = 'auto' } = look;
  const own = paint ?? paintOf(look, team);
  const M = { ...sharedMats() }, B = BODY_CACHE[type] || (BODY_CACHE[type] = buildBody(type)), c = B.shape, G = new THREE.Group(), body = new THREE.Group(), acc = lin(ACCENTS[accent].c);
  const f = FINISH_PBR[finish] || FINISH_PBR.metal, pbr = { metalness: f[0], roughness: f[1], clearcoat: f[2], clearcoatRoughness: f[3], envMapIntensity: finish === 'chrome' ? 1.5 : 1.15 };
  M.paint = new THREE.MeshPhysicalMaterial({ map: paintTex(c, own, livery, accent, big), ...pbr });
  if (FINISH_FX[finish]) M.paint.onBeforeCompile = FINISH_FX[finish];
  // les petites pièces rapportées (dérives, écopes…) : la même peinture, unie
  M.solid = new THREE.MeshPhysicalMaterial({ color: lin(own), ...pbr });
  M.glow = SHARED.glow.clone();
  const T = { ...TONES, accent: [acc, 0.3, 0.35], ...rimTones(rimPaint, accent) }, E = { ...LAMPS, neon: [acc.clone().multiplyScalar(3.2).addScalar(0.15), 0, 1] }, key = [type, rim, accent, rimPaint].join();
  // coque et roue : géométrie partagée entre les voitures identiques
  let P = HULLS[key];
  if (!P) {
    const K = new Kit(); for (const k in B.kit.bag) { const b = B.kit.bag[k]; K.bag[k] = { p: b.p.slice(), n: b.n.slice(), u: b.u.slice(), i: b.i.slice() }; }
    const axle = [true, false].map(front => { const r = front ? c.wrf : c.wr, w = c.wheelW(front), wk = [rim, r, w, !!c.wall].join(); return { r, W: WHEEL_CACHE[wk] || (WHEEL_CACHE[wk] = buildWheel(rim, r, w, c.wall)), cal: caliperGeo(r) }; });
    for (const s of [1, -1]) K.geo('accent', axle[1].cal, s * c.wheelX(false), c.wr, c.zr);
    if (c.spare) { const e = new THREE.Euler(...(c.spareRot || [0, 0, Math.PI / 2])), W = axle[1].W; for (const k in W.bag) { const b = W.bag[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setIndex(b.i); g.scale(0.94, 0.94, 0.94); K.geo(k, g, ...c.spare, e.x, e.y, e.z); } }
    P = HULLS[key] = { hull: K.fuse('trim', T).fuse('lights', E).build(M), wheels: axle.map(a => { const g = a.W.fuse('trim', T).fuse('lights', E).build(M); return g.children.length > 1 ? g : g.children[0]; }), cals: axle.map(a => { const k = new Kit(); k.geo('accent', a.cal); return k.fuse('trim', T).build(M, false).children[0]; }) };
  }
  P.used = ++hullTick; trimHulls();
  // en match, seules la peinture et les pièces de la coque portent une ombre (les roues et les vitres comptent sur l'ombre
  // douce sous la voiture) : cinq dessins de moins par voiture. La voiture du menu, vue de près, garde tout.
  const hull = P.hull.clone(); hull.children.forEach(m => { m.material = M[m.name]; if (!big && m.name === 'glass') m.castShadow = false; }); body.add(hull);
  const wheels = [];
  for (const front of [true, false]) for (const s of [1, -1]) {
    const z = front ? c.zf : c.zr, rad = front ? c.wrf : c.wr, a = front ? 0 : 1;
    const p = new THREE.Group(), flip = new THREE.Group(), r = P.wheels[a].clone(), x = c.wheelX(front); if (!big) r.traverse(o => { o.castShadow = false; }); p.position.set(s * x, rad, z); if (s < 0) flip.rotation.y = Math.PI;
    flip.add(r); p.add(flip); if (front) { const k = P.cals[0].clone(); k.rotation.x = Math.PI; p.add(k); } G.add(p); wheels.push({ p, r, s, front, y: rad, rad });
  }
  // volets actifs : deux panneaux qui s'ouvrent comme des élytres quand la voiture vole
  const flaps = []; const z1 = c.flap ?? c.zr + 0.12, z0 = z1 - 0.42;
  B.flaps = B.flaps || (c.flap === false ? [] : [1, -1]).map(s => { const K = new Kit(), piv = c.body(z1, s * 0.36); K.grid('paint', 6, 4, (i, j) => { const z = lerp(z0, z1, i / 6), q = s * lerp(0.27, 0.46, j / 4), p = c.body(z, q), n = B.normal((a, b) => c.body(a, b), z, q), k = n.y < 0 ? -0.014 : 0.014; return [p[0] + n.x * k - piv[0], p[1] + n.y * k - piv[1], p[2] + n.z * k - piv[2], p[3], p[4]]; }, () => [0, 1, 0]); const g = K.build(M, false); g.position.set(piv[0], piv[1], piv[2]); return { g, s }; });
  for (const e of B.flaps) { const g = e.g.clone(); g.children.forEach(m => { m.material = M[m.name]; }); body.add(g); flaps.push({ g, s: e.s }); }
  // la carrosserie dessinée est mise à l'échelle de son gabarit de collision, les roues sous le centre de gravité
  G.add(body); const box = CHASSIS[type], sz = box.l / box.vis[2]; const root = new THREE.Group(); G.scale.set(box.w / box.vis[0] * 0.95, sz, sz); G.position.set(0, -REST, box.ox); root.add(G);
  // flammes
  const jets = [];
  for (const [x, y, r] of JETS[type]) {
    const fire = FLAME.of(trail), j = { r, x, o: new THREE.Mesh(FLAME.geo(), fire.o), c: new THREE.Mesh(FLAME.geo(), fire.c), h: new THREE.Sprite(fire.h) };
    for (const [m, w] of [[j.o, 1.25], [j.c, 0.62]]) { m.position.set(x, y, -c.H - 0.12); m.scale.set(r * w, r * w, r * 12); }
    j.h.position.set(x, y, -c.H - 0.2); body.add(j.o, j.c, j.h); j.o.visible = j.c.visible = j.h.visible = false; jets.push(j);
  }
  const lamps = addLamps(type, B, body, G);
  const top = buildTopper(topper, team, type, c, hull, paint ?? (own === TEAMS[team].c ? null : own)); if (top) body.add(top);
  const under = underglow(glow, box); if (under) { under.position.set(0, 0.06 - REST, box.ox); root.add(under); }
  root.userData = { wheels, flaps, jets, body, top, trail, glow: M.glow, open: 0, roll: 0, pitch: 0, lean: 0, vf: 0, lift: 0, sy: 0, sv: 0, vn: 0, air: false, lamps, brake: 0, own: [M.paint, M.solid, M.glow, ...lamps.mats, ...(under ? [under.material] : [])], tex: M.paint.map };
  return root;
}
// flammes de nitro : panache ambre, cœur blanc bleuté à « diamants de choc » et halo à la tuyère
const FLAME = {
  g: null, o: null, c: null, s: null, t: { value: 0 },
  geo() { if (!this.g) { const g = this.g = new THREE.CylinderGeometry(0.12, 1, 1, 14, 10, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5); } return this.g; },
  make(body) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: this.t },
      vertexShader: 'uniform float t;varying float k;varying float f;void main(){vec3 p=position;k=-p.z;float w=sin(k*18.-t*70.)*.1+sin(k*41.-t*113.)*.06;p.xy*=1.+w*k+.35*sin(k*3.14);vec4 mv=modelViewMatrix*vec4(p,1.);vec3 n=normalize(normalMatrix*vec3(p.xy,0.));f=abs(dot(n,normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float t;varying float k;varying float f;void main(){' + body + '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'
    });
  },
  outer() { return this.o || (this.o = this.make('vec3 c=mix(vec3(2.6,1.7,.6),vec3(2.5,.75,.05),smoothstep(0.,.3,k));c=mix(c,vec3(1.1,.1,.02),smoothstep(.35,1.,k));float a=pow(1.-k,1.7)*(.12+.88*f*f)*(.74+.26*sin(k*27.-t*64.));gl_FragColor=vec4(c*a,1.);')); },
  core() { return this.c || (this.c = this.make('vec3 c=mix(vec3(1.1,2.1,4.2),vec3(3.4,3.,2.),smoothstep(.03,.4,k));c=mix(c,vec3(2.8,1.2,.2),smoothstep(.5,1.,k));float d=pow(abs(sin(k*16.-.7+sin(t*50.)*.22)),12.)*(1.-k);float a=pow(1.-k,.9)*(.35+.65*f);gl_FragColor=vec4(c*a+vec3(1.6,1.8,2.4)*d*f,1.);')); },
  // les flammes d'une traînée : mêmes formes, autres teintes (le prisme fait tourner les couleurs)
  sets: {},
  of(id) {
    const L = TRAIL_LOOK[id];
    if (!L || !L.outer && !L.rainbow) return { o: this.outer(), c: this.core(), h: this.halo() };
    if (this.sets[id]) return this.sets[id];
    const v = a => `vec3(${a.map(n => n.toFixed(3)).join()})`, hue = 'vec3 c=1.9*(.5+.5*cos(6.2832*(k*.9-t*1.2+vec3(0.,.33,.67))));';
    const three = ([a, b, d], e0, e1) => L.rainbow ? hue : `vec3 c=mix(${v(a)},${v(b)},smoothstep(${e0},${e1},k));c=mix(c,${v(d)},smoothstep(.45,1.,k));`;
    const o = this.make(three(L.outer || [], '0.', '.3') + 'float a=pow(1.-k,1.7)*(.12+.88*f*f)*(.74+.26*sin(k*27.-t*64.));gl_FragColor=vec4(c*a,1.);');
    const c = this.make(three(L.core || [], '.03', '.4') + 'float d=pow(abs(sin(k*16.-.7+sin(t*50.)*.22)),12.)*(1.-k);float a=pow(1.-k,.9)*(.35+.65*f);gl_FragColor=vec4(c*a+vec3(1.6,1.8,2.4)*d*f,1.);');
    const h = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.22, `rgba(${L.halo},.62)`); r.addColorStop(0.6, `rgba(${L.halo},.14)`); r.addColorStop(1, `rgba(${L.halo},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) });
    return this.sets[id] = { o, c, h };
  },
  halo() {
    return this.s || (this.s = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,244,225,1)'); r.addColorStop(0.22, 'rgba(255,170,60,.62)'); r.addColorStop(0.6, 'rgba(255,90,10,.14)'); r.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) }));
  }
};
// une voiture construite juste pour sa photo ne doit pas rester en mémoire (ni chasser celles qui servent)
function forgetCar(type, hulls, body) {
  for (const k in HULLS) if (!hulls.has(k)) { for (const o of [HULLS[k].hull, ...HULLS[k].wheels, ...HULLS[k].cals]) o.traverse(m => m.geometry?.dispose()); delete HULLS[k]; }
  if (!body && BODY_CACHE[type]) { for (const e of BODY_CACHE[type].flaps) e.g.traverse(m => m.geometry?.dispose()); delete BODY_CACHE[type]; }
}
function freeCar(g) { for (const m of g.userData.own) m.dispose(); g.userData.tex.dispose(); }
function animCar(g, s, dt, t) {
  const u = g.userData, k = 1 - Math.exp(-9 * dt); FLAME.t.value = t;
  u.open += ((s.air ? 1 : s.boost ? 0.4 : 0) - u.open) * k;
  for (const { g: f, s: m } of u.flaps) f.rotation.set(u.open * 0.62, 0, -m * u.open * 0.22);
  // transfert de masse : la caisse pique au freinage, se cabre à l'accélération, penche en virage
  const acc = dt > 0 ? clamp((s.vf - u.vf) / Math.max(dt, 1 / 120), -50, 50) : 0; u.vf = s.vf;
  // feux : stop quand la voiture freine franchement, recul en marche arrière, et la nuit veilleuses et phares
  u.brake = !s.air && Math.abs(s.vf) > 1.5 && acc * Math.sign(s.vf) < -30 ? 1 : Math.max(0, u.brake - dt * 6);
  const tail = Math.max(u.brake, LIGHT.night ? 0.34 : 0), P_ = u.lamps;
  P_.tail.visible = tail > 0.02; P_.tail.material.opacity = tail; P_.rev.visible = !s.air && s.vf < -2.5; P_.head.visible = LIGHT.night; P_.beam.visible = LIGHT.night && !s.air;
  u.pitch += ((s.air ? 0 : -acc * 0.0016) - u.pitch) * k; u.lean += ((s.air ? 0 : s.steer * clamp(s.vf / 30, -1, 1) * 0.075) - u.lean) * k;
  u.body.rotation.set(u.pitch, 0, u.lean); u.lift += ((s.air ? 0.05 : 0) - u.lift) * k;
  // suspension : à la réception la caisse s'écrase, puis revient en rebondissant une fois
  if (u.air && !s.air) u.sv -= clamp(-u.vn * 0.17, 0.7, 3.6);
  u.air = s.air; u.vn = s.vn ?? -8; const h_ = Math.min(dt, 1 / 30); u.sv += (-u.sy * 240 - u.sv * 14) * h_; u.sy += u.sv * h_; u.body.position.y = u.lift + u.sy;
  u.roll += s.vf * dt / 0.44;
  for (const w of u.wheels) { w.r.rotation.x = w.s * u.roll * 0.44 / w.rad; if (w.front) w.p.rotation.y = -s.steer * 0.42; w.p.position.y += ((s.air ? w.y - 0.07 : w.y) - w.p.position.y) * k; }
  // allumage : un éclat bref au moment où le nitro part
  u.kick = s.boost && !u.was ? 1 : (u.kick || 0) * Math.exp(-11 * dt); u.was = !!s.boost;
  for (const j of u.jets) {
    j.o.visible = j.c.visible = j.h.visible = !!s.boost; if (!s.boost) continue;
    const fast = s.vf > 30 ? 4 : 0;
    j.o.scale.z = j.r * (17 + Math.sin(t * 60 + j.x * 9) * 2 + fast); j.c.scale.z = j.r * (6.4 + Math.sin(t * 83 + j.x * 5) * 0.8 + fast * 0.3);
    j.h.scale.setScalar(j.r * (6.2 + Math.sin(t * 47 + j.x * 3) * 0.7) * (1 + u.kick * 0.9));
  }
  const h = s.boost ? 3 : 0.5, L = TRAIL_LOOK[u.trail] || TRAIL_LOOK.flamme; if (L.rainbow) { const c = hueColor(t * 0.8, 1.7); u.glow.color.setRGB(c.r * h, c.g * h, c.b * h); } else u.glow.color.setRGB(L.glow[0] * h, L.glow[1] * h, L.glow[2] * h);
  if (u.top) animTopper(u.top, s, dt, t);
}
