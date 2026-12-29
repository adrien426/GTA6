'use strict';
// Le reste du garage : quatorze voitures originales de plus, sur les mêmes six gabarits de collision.
// Chacune a sa fiche (la silhouette, comme dans cars.js) et ses détails, avec les mêmes outils.
const V2 = list => list.map(p => new THREE.Vector2(...p));
// les petites pièces rapportées sont peintes unies (matière « solid ») : sinon elles recopient un morceau du dessin
const paintBox = (K, x, y, z, w, h, d, rx, ry, rz) => K.geo('solid', new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
// une dérive découpée dans un profil (longueur, hauteur), épaisseur donnée, posée à l'abscisse x
const finGeo = (pts, depth, bevel = 0.012) => new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
const addFin = (K, key, pts, x, depth, bevel) => K.geo(key === 'paint' ? 'solid' : key, finGeo(pts, depth, bevel), x + depth / 2, 0, 0, 0, -Math.PI / 2);
// phare rond cerclé de chrome
const roundLamp = (K, p, r) => { K.geo('metal', new THREE.TorusGeometry(r * 1.12, r * 0.22, 8, 20), p[0], p[1], p[2]); K.geo('led', new THREE.CircleGeometry(r, 18), p[0], p[1], p[2] - 0.004); };

Object.assign(SPECS, {
  cicindele: {
    L: 3.4, zf: 1.06, zr: -1.04, wr: 0.43, sill: 0.19, tuck: 0.08, flare: 0.07, rs: 0.15, dish: 0.55, rn: 0.34, rr: 0.1, bowF: 0.2, bowR: 0.04,
    hw: [[-1, 0.93], [-0.62, 0.99], [-0.1, 0.9], [0.3, 0.9], [0.62, 0.97], [1, 0.8]],
    yd: [[-1, 0.92], [-0.5, 0.95], [0.1, 0.9], [0.5, 0.82], [0.85, 0.7], [1, 0.6]],
    yt: [[-1, 0.95], [-0.62, 1.0], [-0.15, 0.9], [0.25, 0.86], [0.6, 0.94], [0.85, 0.78], [1, 0.62]],
    cab: { z0: -1.64, z1: 0.72, yr: [[-1.64, 0.95], [-1.56, 1.16], [-1.34, 1.42], [-0.9, 1.5], [-0.3, 1.5], [0.02, 1.43], [0.72, 0.9]], bw: [[-1.64, 0.72], [-1.0, 0.8], [-0.3, 0.82], [0.2, 0.8], [0.72, 0.68]], tw: 0.6, crown: 0.06, h: 0.48, zW: 0.02, zB: -1.36, zC: -1.22, zP: -0.42, zQ: 0.2, bow: 0.14 },
    door: [-0.44, 0.4], hood: 0.56, roofAt: { top: [0, 1.52, -0.6], back: [0, 1.51, -1.5] }
  },
  taon: {
    L: 3.5, zf: 1.15, zr: -1.08, wr: 0.5, wrf: 0.45, ww: 0.4, wwf: 0.34, trackF: 0.9, trackR: 0.93, sill: 0.42, tuck: 0.03, flare: 0, rs: 0.1, dish: 0.5, rn: 0.24, rr: 0.1, bowF: 0.14, bowR: 0.02,
    hw: [[-1, 0.44], [-0.6, 0.52], [0, 0.62], [0.45, 0.6], [1, 0.4]],
    yd: [[-1, 0.66], [-0.4, 0.66], [0.25, 0.82], [0.65, 0.76], [1, 0.58]],
    yt: [[-1, 0.7], [-0.4, 0.78], [0.25, 0.86], [0.65, 0.8], [1, 0.6]],
    cab: { open: true, z0: -0.72, z1: 0.5, yr: [[-0.72, 1.14], [-0.3, 1.24], [0.1, 1.2], [0.5, 0.86]], bw: [[-0.72, 0.5], [0.1, 0.52], [0.5, 0.46]], tw: 0.4, crown: 0.05, h: 0.4, zW: 9, zB: -9, zC: -9, zP: -9, zQ: 9, bow: 0 },
    door: [-0.4, 0.4], hood: 0.5, flap: false, frameX: 0.24, roofAt: { top: [0, 1.5, -0.2], back: [0, 1.3, -0.9] }
  },
  bupreste: {
    L: 3.7, zf: 1.36, zr: -0.98, wr: 0.54, wrf: 0.36, ww: 0.46, wwf: 0.24, trackF: 0.84, sill: 0.26, tuck: 0.08, flare: 0.04, rs: 0.14, dish: 0.6, rn: 0.14, rr: 0.2, bowF: 0.06, bowR: 0.1,
    hw: [[-1, 0.8], [-0.55, 0.96], [-0.15, 0.72], [0.15, 0.46], [0.6, 0.4], [1, 0.36]],
    yd: [[-1, 0.82], [-0.55, 0.92], [-0.1, 0.84], [0.5, 0.8], [1, 0.72]],
    yt: [[-1, 0.86], [-0.55, 1.2], [-0.15, 0.86], [0.2, 0.8], [1, 0.74]],
    cab: { z0: -1.42, z1: -0.14, yr: [[-1.42, 0.9], [-1.3, 1.24], [-1.0, 1.38], [-0.55, 1.38], [-0.45, 1.35], [-0.14, 0.92]], bw: [[-1.42, 0.52], [-0.8, 0.62], [-0.14, 0.52]], tw: 0.42, crown: 0.05, h: 0.34, zW: -0.46, zB: -1.2, zC: -1.1, zP: -9, zQ: 9, bow: 0.06, solidRear: true },
    door: [-0.9, 0.06], hood: 0.62, flap: false, frameX: 0.2
  },
  gendarme: {
    L: 3.56, zf: 1.12, zr: -1.08, wr: 0.44, sill: 0.2, tuck: 0.07, flare: 0.045, rs: 0.14, dish: 0.5, rn: 0.24, rr: 0.14, bowF: 0.16, bowR: 0.08,
    hw: [[-1, 0.9], [-0.62, 0.96], [-0.1, 0.92], [0.3, 0.92], [0.62, 0.96], [1, 0.85]],
    yd: [[-1, 0.94], [-0.6, 0.98], [0, 0.93], [0.45, 0.86], [0.85, 0.78], [1, 0.7]],
    yt: [[-1, 0.97], [-0.62, 1.02], [-0.15, 0.92], [0.3, 0.9], [0.62, 0.95], [0.85, 0.84], [1, 0.72]],
    cab: { z0: -1.22, z1: 0.72, yr: [[-1.22, 0.96], [-0.96, 1.34], [-0.62, 1.45], [-0.05, 1.45], [0.1, 1.4], [0.72, 0.92]], bw: [[-1.22, 0.72], [-0.6, 0.8], [0.1, 0.8], [0.72, 0.7]], tw: 0.6, crown: 0.05, h: 0.45, zW: 0.05, zB: -0.82, zC: -0.88, zP: -0.3, zQ: 0.3, bow: 0.1 },
    door: [-0.4, 0.46], hood: 0.6, roofAt: { top: [0, 1.6, -0.34], back: [0, 1.42, -0.96] }
  },
  machaon: {
    L: 4.0, zf: 1.26, zr: -1.18, wr: 0.48, wrf: 0.42, ww: 0.42, wwf: 0.34, sill: 0.2, tuck: 0.07, flare: 0.05, rs: 0.12, dish: 0.5, rn: 0.14, rr: 0.12, bowF: 0.08, bowR: 0.06,
    hw: [[-1, 0.94], [-0.62, 1.02], [-0.15, 0.93], [0.3, 0.92], [0.62, 0.96], [1, 0.9]],
    yd: [[-1, 0.92], [-0.6, 0.98], [-0.2, 0.93], [0.3, 0.9], [0.65, 0.87], [1, 0.8]],
    yt: [[-1, 0.95], [-0.6, 1.11], [-0.15, 0.92], [0.3, 0.88], [0.62, 0.93], [1, 0.81]],
    cab: { z0: -1.45, z1: 0.32, yr: [[-1.45, 0.98], [-1.15, 1.2], [-0.75, 1.36], [-0.2, 1.37], [-0.1, 1.35], [0.32, 0.92]], bw: [[-1.45, 0.62], [-0.8, 0.75], [-0.2, 0.75], [0.32, 0.66]], tw: 0.55, crown: 0.06, h: 0.4, zW: -0.18, zB: -1.0, zC: -0.96, zP: -0.62, zQ: 0.0, bow: 0.1 },
    door: [-0.6, 0.22], hood: 0.34, flap: -1.45
  },
  sphinx: {
    L: 4.05, zf: 1.28, zr: -1.2, wr: 0.45, sill: 0.18, tuck: 0.08, flare: 0.06, rs: 0.2, dish: 0.72, rn: 0.5, rr: 0.18, bowF: 0.34, bowR: 0.1,
    hw: [[-1, 0.88], [-0.62, 1.0], [-0.15, 0.9], [0.3, 0.92], [0.62, 0.99], [1, 0.75]],
    yd: [[-1, 0.9], [-0.65, 0.92], [-0.2, 0.82], [0.25, 0.74], [0.65, 0.62], [1, 0.44]],
    yt: [[-1, 0.92], [-0.62, 1.01], [-0.2, 0.82], [0.2, 0.78], [0.62, 0.96], [0.85, 0.74], [1, 0.48]],
    cab: { z0: -1.75, z1: 0.55, yr: [[-1.75, 0.9], [-1.3, 1.08], [-0.8, 1.2], [-0.3, 1.24], [0.0, 1.19], [0.55, 0.78]], bw: [[-1.75, 0.45], [-1.0, 0.66], [-0.2, 0.72], [0.55, 0.6]], tw: 0.48, crown: 0.08, h: 0.36, zW: -0.02, zB: -0.86, zC: -0.8, zP: -0.4, zQ: 0.2, bow: 0.2 },
    door: [-0.5, 0.4], hood: 0.5
  },
  monarque: {
    L: 4.1, zf: 1.28, zr: -1.22, wr: 0.45, wall: true, sill: 0.22, tuck: 0.12, flare: 0.03, rs: 0.24, dish: 0.6, rn: 0.45, rr: 0.2, bowF: 0.2, bowR: 0.14,
    hw: [[-1, 0.9], [-0.6, 0.97], [0, 0.95], [0.5, 0.95], [1, 0.86]],
    yd: [[-1, 0.82], [-0.6, 0.9], [-0.2, 0.9], [0.3, 0.9], [0.7, 0.86], [1, 0.74]],
    yt: [[-1, 0.92], [-0.8, 1.04], [-0.55, 0.98], [0, 0.94], [0.5, 0.96], [0.75, 0.96], [1, 0.78]],
    cab: { z0: -1.05, z1: 0.62, yr: [[-1.05, 0.92], [-0.86, 1.34], [-0.4, 1.44], [0, 1.42], [0.12, 1.38], [0.62, 0.92]], bw: [[-1.05, 0.66], [-0.4, 0.76], [0.1, 0.76], [0.62, 0.68]], tw: 0.56, crown: 0.09, h: 0.45, zW: 0.06, zB: -0.62, zC: -0.7, zP: -0.2, zQ: 0.2, bow: 0.14 },
    door: [-0.4, 0.45], hood: 0.6, flap: -1.45
  },
  aeschne: {
    L: 4.1, zf: 1.32, zr: -1.2, wr: 0.45, wrf: 0.4, ww: 0.46, wwf: 0.32, trackF: 0.9, trackR: 0.92, sill: 0.16, tuck: 0.03, flare: 0, rs: 0.12, dish: 0.55, rn: 0.5, rr: 0.2, bowF: 0.06, bowR: 0.03,
    hw: [[-1, 0.3], [-0.6, 0.5], [-0.3, 0.64], [0.0, 0.6], [0.22, 0.34], [0.65, 0.2], [1, 0.12]],
    yd: [[-1, 0.54], [-0.6, 0.72], [-0.3, 0.8], [0, 0.66], [0.3, 0.6], [0.7, 0.46], [1, 0.32]],
    yt: [[-1, 0.5], [-0.6, 0.62], [-0.3, 0.6], [0, 0.58], [0.3, 0.52], [1, 0.3]],
    cab: { open: true, z0: -0.34, z1: 0.5, yr: [[-0.34, 0.96], [0, 0.98], [0.5, 0.66]], bw: [[-0.34, 0.26], [0, 0.28], [0.5, 0.18]], tw: 0.2, crown: 0.04, h: 0.3, zW: 9, zB: -9, zC: -9, zP: -9, zQ: 9, bow: 0 },
    door: [-0.2, 0.3], hood: 0.4, flap: false, frameX: 0.1, splitW: 0.2, roofAt: { top: [0, 1.09, -0.52], back: [0, 0.96, -0.85] }
  },
  agrion: {
    L: 4.3, zf: 1.74, zr: -1.12, wr: 0.6, wrf: 0.3, ww: 0.52, wwf: 0.16, trackF: 0.6, trackR: 0.86, sill: 0.22, tuck: 0.04, flare: 0, rs: 0.1, dish: 0.5, rn: 0.4, rr: 0.2, bowF: 0.04, bowR: 0.04,
    hw: [[-1, 0.42], [-0.7, 0.52], [-0.35, 0.44], [0, 0.32], [0.5, 0.2], [1, 0.12]],
    yd: [[-1, 0.7], [-0.6, 0.78], [-0.2, 0.66], [0.2, 0.52], [1, 0.36]],
    yt: [[-1, 0.7], [-0.6, 0.78], [-0.2, 0.64], [0.2, 0.5], [1, 0.34]],
    cab: { z0: -1.52, z1: -0.56, yr: [[-1.52, 0.8], [-1.26, 1.16], [-0.96, 1.2], [-0.56, 0.72]], bw: [[-1.52, 0.24], [-1.0, 0.34], [-0.56, 0.22]], tw: 0.24, crown: 0.08, h: 0.35, zW: 9, zB: -1.22, zC: -1.22, zP: -0.9, zQ: 9, bow: 0.06, bubble: true, solidRear: true },
    door: [-1.3, -0.7], hood: 0.3, flap: false, frameX: 0.1, splitW: 0.24, roofAt: { top: [0, 1.21, -1.02], back: [0, 1.32, -1.4] }
  },
  sirex: {
    L: 3.9, zf: 1.22, zr: -1.16, wr: 0.45, sill: 0.22, tuck: 0.06, flare: 0.07, rs: 0.13, dish: 0.5, rn: 0.22, rr: 0.12, bowF: 0.15, bowR: 0.06,
    hw: [[-1, 0.9], [-0.62, 0.99], [-0.1, 0.9], [0.3, 0.9], [0.62, 0.99], [1, 0.85]],
    yd: [[-1, 0.98], [-0.7, 1.0], [-0.4, 0.98], [0.2, 0.92], [0.6, 0.84], [1, 0.66]],
    yt: [[-1, 0.99], [-0.62, 1.04], [-0.15, 0.92], [0.2, 0.9], [0.62, 0.97], [1, 0.68]],
    cab: { z0: -1.2, z1: 0.76, yr: [[-1.2, 1.0], [-0.95, 1.33], [-0.55, 1.43], [-0.05, 1.43], [0.15, 1.37], [0.76, 0.92]], bw: [[-1.2, 0.68], [-0.6, 0.78], [0.1, 0.8], [0.76, 0.7]], tw: 0.58, crown: 0.06, h: 0.44, zW: 0.06, zB: -0.82, zC: -0.86, zP: -0.3, zQ: 0.26, bow: 0.1 },
    door: [-0.42, 0.44], hood: 0.6
  },
  nepe: {
    L: 4.0, zf: 1.26, zr: -1.16, wr: 0.42, wrf: 0.4, sill: 0.15, tuck: 0.04, flare: 0.05, rs: 0.08, dish: 0.2, rn: 0.08, rr: 0.08, bowF: 0.05, bowR: 0.02,
    hw: [[-1, 0.98], [-0.6, 1.02], [-0.1, 0.98], [0.3, 0.96], [0.62, 0.98], [1, 0.86]],
    yd: [[-1, 0.82], [-0.5, 0.82], [0, 0.7], [0.5, 0.52], [0.85, 0.38], [1, 0.3]],
    yt: [[-1, 0.84], [-0.6, 0.9], [-0.1, 0.74], [0.3, 0.66], [0.62, 0.87], [0.85, 0.52], [1, 0.32]],
    cab: { z0: -0.92, z1: 0.92, yr: [[-0.92, 0.82], [-0.66, 1.08], [-0.36, 1.11], [-0.1, 1.11], [0.92, 0.52]], bw: [[-0.92, 0.66], [-0.2, 0.72], [0.92, 0.56]], tw: 0.52, crown: 0.02, h: 0.34, zW: -0.12, zB: -0.62, zC: -0.56, zP: -9, zQ: 9, bow: 0.04 },
    door: [-0.4, 0.44], hood: 0.56, flap: -1.45
  },
  perceoreille: {
    L: 3.95, zf: 1.22, zr: -1.2, wr: 0.43, sill: 0.14, tuck: 0.07, flare: 0.08, rs: 0.18, dish: 0.8, rn: 0.42, rr: 0.2, bowF: 0.3, bowR: 0.12,
    hw: [[-1, 0.92], [-0.6, 1.06], [-0.15, 0.88], [0.2, 0.9], [0.62, 1.05], [1, 0.82]],
    yd: [[-1, 0.68], [-0.6, 0.72], [-0.1, 0.66], [0.3, 0.55], [0.65, 0.44], [1, 0.3]],
    yt: [[-1, 0.72], [-0.6, 0.9], [-0.2, 0.7], [0.15, 0.62], [0.62, 0.86], [0.85, 0.6], [1, 0.34]],
    cab: { z0: -1.16, z1: 0.95, yr: [[-1.16, 0.7], [-0.6, 1.0], [-0.15, 1.07], [0.2, 1.03], [0.95, 0.5]], bw: [[-1.16, 0.3], [-0.5, 0.55], [0.1, 0.57], [0.95, 0.38]], tw: 0.36, crown: 0.1, h: 0.36, zW: 9, zB: -0.52, zC: -0.52, zP: -0.1, zQ: 9, bow: 0.16, bubble: true, solidRear: true },
    door: [-0.35, 0.45], hood: 0.55, flap: -1.45
  },
  bousier: {
    L: 3.6, zf: 1.12, zr: -1.1, wr: 0.46, sill: 0.28, tuck: 0.04, flare: 0.03, rs: 0.1, dish: 0.4, rn: 0.18, rr: 0.06, bowF: 0.1, bowR: 0.02,
    hw: [[-1, 0.95], [-0.6, 0.98], [0, 0.96], [0.6, 0.98], [1, 0.92]],
    yd: [[-1, 1.02], [0, 1.02], [0.6, 1.0], [1, 0.86]],
    yt: [[-1, 1.05], [-0.6, 1.08], [0, 1.03], [0.62, 1.07], [1, 0.88]],
    cab: { z0: -1.76, z1: 1.58, yr: [[-1.76, 1.05], [-1.72, 1.62], [-1.52, 1.77], [0.6, 1.78], [1.02, 1.66], [1.58, 0.98]], bw: [[-1.76, 0.86], [-1.0, 0.9], [1.0, 0.88], [1.58, 0.76]], tw: 0.76, crown: 0.04, h: 0.66, zW: 0.98, zB: -1.62, zC: 0.24, zP: 0.66, zQ: 0.9, bow: 0.05, solidRear: true },
    door: [-0.5, 0.3], hood: 1.04, flap: false, roofAt: { top: [0, 1.84, 0.5], back: [0, 1.82, -1.5] }
  },
  goliath: {
    L: 3.6, zf: 1.15, zr: -1.12, wr: 0.6, ww: 0.56, trackF: 1.02, trackR: 1.02, sill: 0.64, tuck: 0.02, flare: 0, rs: 0.1, dish: 0.45, rn: 0.14, rr: 0.1, bowF: 0.08, bowR: 0.02,
    hw: [[-1, 0.72], [0, 0.73], [0.6, 0.74], [1, 0.68]],
    yd: [[-1, 1.14], [0, 1.14], [0.5, 1.12], [1, 0.98]],
    yt: [[-1, 1.18], [-0.6, 1.22], [0.6, 1.2], [1, 1.02]],
    cab: { z0: -0.52, z1: 0.76, yr: [[-0.52, 1.16], [-0.44, 1.56], [-0.22, 1.64], [0.16, 1.62], [0.76, 1.14]], bw: [[-0.52, 0.64], [0.1, 0.66], [0.76, 0.56]], tw: 0.52, crown: 0.04, h: 0.44, zW: 0.18, zB: -0.38, zC: -0.32, zP: -9, zQ: 9, bow: 0.08 },
    door: [-0.36, 0.52], hood: 0.64, flap: -1.45, splitW: 0.6
  }
});

Object.assign(DETAILS, {
  // yeux effilés, bouche en nid d'abeille, hayon droit à becquet de toit
  cicindele({ K, H, patch, fp, blade, wing, nozzle, mirrorPod }) {
    patch('tailglass', 1.24, 1.56, 0.45, 0.62, { round: 0.1, slant: -0.12, nu: 12 });
    patch('led', 1.3, 1.54, 0.49, 0.505, { off: 0.016, slant: -0.05, nv: 1 }); patch('led', 1.36, 1.52, 0.562, 0.576, { off: 0.016, slant: -0.03, nv: 1 });
    fp('mesh', 0, 0.56, 0.25, 0.46, { round: 0.06, ru: 5, rv: 2, skew1: 0.1 }); fp('dark', 0.66, 0.78, 0.25, 0.38, { skew: -0.02 });
    fp('accent', 0, 0.62, 0.47, 0.495, { off: 0.018, nv: 1 });
    blade('carbon', 0.76, 0.2, 0.26, 0.03, 0.05);
    fp('tailglass', 0.5, 0.86, 0.68, 0.84, { back: 1, round: 0.05 }); fp('tail', 0.54, 0.84, 0.75, 0.775, { back: 1, off: 0.018, nv: 1 });
    K.sym(m => K.box('tail', m * 0.56, 0.72, -H - 0.015, 0.025, 0.09, 0.02));
    fp('dark', 0, 0.7, 0.22, 0.5, { back: 1, round: 0.05 }); for (let i = -2; i <= 2; i++) K.box('carbon', i * 0.2, 0.26, -H + 0.02, 0.016, 0.14, 0.24);
    K.sym(m => nozzle(m * 0.12, 0.42, 0.09));
    wing('paint', 0.66, 1.49, -1.5, 0.34, 0.035, -0.1); K.sym(m => K.box('dark', m * 0.66, 1.45, -1.5, 0.022, 0.1, 0.3));
    patch('accent', -0.56, 0.56, 0.86, 0.9, { off: 0.016, nu: 16, nv: 1 });
    patch('dark', -0.6, -0.44, 0.58, 0.74, { slant: 0.1, off: 0.012, nu: 3 });
    mirrorPod(0.44, 1.0, 1.0);
  },
  // arceaux, moteur à plat à l'air libre, garde-boue et ressorts
  taon({ K, H, c, fp, nozzle, rod, fender }) {
    K.sym(m => {
      K.tube('metal', [[m * 0.54, 0.8, 0.62], [m * 0.52, 1.3, 0.22], [m * 0.48, 1.45, -0.18], [m * 0.52, 1.4, -0.62], [m * 0.5, 0.74, -1.22]], 0.04, 8, 36);
      rod('metal', [m * 0.5, 1.43, -0.5], [m * 0.52, 0.76, -0.64], 0.034);
      rod('metal', [m * 0.5, 1.4, -0.2], [m * 0.57, 0.82, 0.3], 0.028);
    });
    for (const [z, y] of [[0.22, 1.36], [-0.45, 1.47]]) rod('metal', [-0.5, y, z], [0.5, y, z], 0.032);
    for (const x of [-0.27, -0.09, 0.09, 0.27]) { K.geo('dark', new THREE.CylinderGeometry(0.066, 0.058, 0.07, 10), x, 1.43, 0.24, Math.PI / 2); K.geo('led', new THREE.CircleGeometry(0.05, 10), x, 1.43, 0.278); }
    K.box('frame', 0, 0.82, -1.3, 0.48, 0.28, 0.42); K.box('dark', 0, 1.0, -1.3, 0.3, 0.1, 0.3);
    K.sym(m => { for (let i = 0; i < 4; i++) K.box('metal', m * 0.34, 0.74 + i * 0.045, -1.3, 0.2, 0.022, 0.3); K.tube('metal', [[m * 0.2, 0.98, -1.2], [m * 0.38, 0.9, -1.42], [m * 0.2, 0.68, -1.68]], 0.04, 8, 14); });
    K.geo('accent', new THREE.CylinderGeometry(0.1, 0.13, 0.12, 12), 0, 1.11, -1.3);
    K.sym(m => nozzle(m * 0.2, 0.66, 0.085, 0.18));
    K.tube('metal', [[-0.42, 0.52, H - 0.06], [-0.36, 0.62, H + 0.1], [0.36, 0.62, H + 0.1], [0.42, 0.52, H - 0.06]], 0.036, 8, 24);
    K.sym(m => { const p = c.front(m * 0.22, 0.68, 0.05); K.geo('metal', new THREE.CylinderGeometry(0.11, 0.09, 0.1, 14), p[0], p[1], p[2] - 0.02, Math.PI / 2); K.geo('led', new THREE.CircleGeometry(0.085, 14), p[0], p[1], p[2] + 0.033); });
    fender('paint', c.zf, c.trackF, c.wrf, c.wrf + 0.09, 0.4, 0.55, 2.45);
    fender('paint', c.zr, c.trackR, c.wr, c.wr + 0.09, 0.46, 0.5, 2.4);
    K.sym(m => { for (const [zw, r, x] of [[c.zf, c.wrf, c.trackF], [c.zr, c.wr, c.trackR]]) { rod('accent', [m * (x - 0.32), r + 0.46, zw], [m * (x - 0.22), r - 0.02, zw], 0.05); rod('metal', [m * 0.3, r + 0.47, zw], [m * (x - 0.3), r + 0.46, zw], 0.026); } });
    fp('dark', 0, 0.3, 0.52, 0.62, { round: 0.03 });
    K.sym(m => K.box('tail', m * 0.36, 0.7, -H - 0.01, 0.1, 0.05, 0.02));
  },
  // bloc chromé à compresseur sur le capot, huit tubes, calandre à barreaux et phares sur tiges
  bupreste({ K, H, c, patch, fp, nozzle, rod }) {
    K.box('frame', 0, 0.86, 0.44, 0.44, 0.24, 0.9);
    K.box('metal', 0, 1.04, 0.4, 0.34, 0.16, 0.62);
    K.geo('metal', new THREE.CylinderGeometry(0.13, 0.15, 0.2, 14), 0, 1.22, 0.34);
    K.box('accent', 0, 1.36, 0.36, 0.36, 0.1, 0.3, -0.12); K.box('dark', 0, 1.36, 0.52, 0.28, 0.07, 0.02, -0.12);
    K.sym(m => {
      for (let i = 0; i < 4; i++) { const z = 0.74 - i * 0.2; K.tube('metal', [[m * 0.2, 0.98, z], [m * 0.46, 0.9, z - 0.04], [m * 0.56, 0.54, z - 0.16], [m * 0.56, 0.42, -0.36]], 0.038, 8, 18); }
      rod('metal', [m * 0.56, 0.42, -0.3], [m * 0.57, 0.4, -0.46], 0.055, 10);
    });
    K.box('metal', 0, 0.56, H - 0.02, 0.54, 0.52, 0.06); for (let i = -4; i <= 4; i++) K.box('dark', i * 0.056, 0.55, H + 0.015, 0.022, 0.42, 0.02);
    K.sym(m => { rod('metal', [m * 0.22, 0.6, H - 0.3], [m * 0.52, 0.74, H - 0.18], 0.022); K.geo('metal', new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m * 0.54, 0.78, H - 0.16, -Math.PI / 2); K.geo('led', new THREE.CircleGeometry(0.105, 16), m * 0.54, 0.78, H - 0.158); });
    rod('metal', [-c.trackF, c.wrf, c.zf], [c.trackF, c.wrf, c.zf], 0.04);
    for (let i = 0; i < 3; i++) patch('accent', -0.95 + i * 0.08, -0.1 - i * 0.12, 0.56 + i * 0.09, 0.585 + i * 0.09, { off: 0.018, slant: 0.14, nu: 16, nv: 1 });
    fp('dark', 0, 0.56, 0.34, 0.62, { back: 1, round: 0.06 }); K.sym(m => K.geo('tail', new THREE.CircleGeometry(0.075, 14), ...c.rear(m * 0.62, 0.8, 0.025), 0, Math.PI));
    K.sym(m => nozzle(m * 0.34, 0.46, 0.1));
  },
  // rampe de gyrophares bleus, pare-buffle, bandes sombres et points noirs de la punaise gendarme
  gendarme({ K, H, c, patch, decal, fp, blade, nozzle, mirrorPod, rod }) {
    K.box('dark', 0, 1.5, -0.34, 1.06, 0.06, 0.28);
    K.sym(m => { K.box('blue', m * 0.31, 1.57, -0.34, 0.36, 0.09, 0.22); K.box('led', m * 0.07, 1.565, -0.34, 0.09, 0.07, 0.18); K.box('dark', m * 0.52, 1.56, -0.34, 0.03, 0.1, 0.24); });
    K.tube('metal', [[-0.62, 0.3, H + 0.02], [-0.57, 0.62, H + 0.1], [0.57, 0.62, H + 0.1], [0.62, 0.3, H + 0.02]], 0.036, 8, 24); K.sym(m => rod('metal', [m * 0.22, 0.3, H + 0.08], [m * 0.22, 0.62, H + 0.1], 0.032));
    fp('mesh', 0, 0.42, 0.46, 0.63, { ru: 4, rv: 1.4 }); fp('tailglass', 0.48, 0.84, 0.52, 0.66, { round: 0.04 }); fp('led', 0.52, 0.8, 0.585, 0.605, { off: 0.018, nv: 1 });
    fp('dark', 0, 0.82, 0.23, 0.4, { round: 0.04 });
    patch('dark', -0.78, 0.6, 0.9, 0.995, { off: 0.012, nu: 20, nv: 2, round: 0.03 });
    patch('accent', -0.8, 0.62, 0.872, 0.894, { off: 0.018, nu: 24, nv: 1 });
    K.sym(m => { decal('dark', new THREE.CircleGeometry(0.13, 20), -0.62, m * 0.45, 0.02); decal('dark', new THREE.CircleGeometry(0.09, 20), -0.3, m * 0.44, 0.02); decal('dark', new THREE.CircleGeometry(0.11, 20), 1.34, m * 0.2, 0.02); });
    fp('tailglass', 0.5, 0.86, 0.66, 0.8, { back: 1, round: 0.04 }); fp('tail', 0.54, 0.84, 0.72, 0.745, { back: 1, off: 0.018, nv: 1 });
    fp('dark', 0, 0.84, 0.24, 0.52, { back: 1, round: 0.05 }); blade('carbon', 0.7, 0.2, 0.24, 0.03, 0.05, true);
    K.sym(m => nozzle(m * 0.5, 0.38, 0.1));
    blade('carbon', 0.62, 0.98, 0.14, 0.03, 0.04, true);
    mirrorPod(0.5, 1.02, 0.98);
  },
  // grosse prise d'air, bandes de course, calandre creuse à quatre phares, bec de canard
  machaon({ K, H, c, patch, fp, blade, nozzle, mirrorPod, rod }) {
    paintBox(K, 0, 0.98, 0.9, 0.52, 0.13, 0.74, -0.05); K.box('dark', 0, 1.0, 1.275, 0.44, 0.075, 0.02);
    patch('accent', 0.4, 1.9, 0.09, 0.2, { off: 0.014, nu: 24, nv: 2 }); patch('accent', -1.9, -1.52, 0.09, 0.2, { off: 0.014, nu: 8, nv: 2 });
    fp('dark', 0, 0.88, 0.46, 0.7, { round: 0.02 });
    K.sym(m => { for (const x of [0.54, 0.74]) roundLamp(K, c.front(m * x, 0.58, 0.045), 0.062); });
    fp('mesh', 0, 0.4, 0.49, 0.67, { off: 0.02, ru: 4, rv: 1.6 });
    K.tube('metal', [-0.86, -0.5, 0, 0.5, 0.86].map(x => c.front(x, 0.38, 0.04)), 0.045, 8, 24);
    fp('dark', 0, 0.8, 0.2, 0.33, { round: 0.02 });
    K.sym(m => { rod('metal', [m * 0.94, 0.23, 0.72], [m * 0.94, 0.23, -0.62], 0.065, 12); rod('dark', [m * 0.94, 0.23, -0.62], [m * 0.94, 0.23, -0.65], 0.048, 12); });
    blade('paint', 0.84, 0.97, 0.16, 0.05, 0.09, true);
    fp('tailglass', 0, 0.86, 0.6, 0.78, { back: 1, round: 0.02 }); K.sym(m => { for (let i = 0; i < 3; i++) K.box('tail', m * (0.42 + i * 0.15), 0.69, -H - 0.016, 0.075, 0.13, 0.02); });
    fp('dark', 0, 0.66, 0.24, 0.44, { back: 1, round: 0.04 });
    K.sym(m => nozzle(m * 0.44, 0.34, 0.1));
    patch('dark', -0.7, -0.52, 0.55, 0.78, { slant: 0.16, off: 0.012, nu: 3 });
    mirrorPod(0.16, 0.98, 1.0);
  },
  // yeux en lame sur les ailes, longue bouche basse, ouïes obliques, jonc de flanc
  sphinx({ K, H, patch, fp, blade, nozzle, mirrorPod }) {
    patch('tailglass', 1.34, 1.84, 0.47, 0.6, { round: 0.1, slant: -0.18, nu: 14 }); patch('led', 1.44, 1.8, 0.515, 0.532, { off: 0.016, slant: -0.1, nv: 1 });
    fp('mesh', 0, 0.56, 0.2, 0.37, { round: 0.07, ru: 5, rv: 1.4 }); blade('carbon', 0.82, 0.16, 0.36, 0.028, 0.08);
    for (let i = 0; i < 3; i++) patch('dark', 0.5 + i * 0.1, 0.555 + i * 0.1, 0.56, 0.76, { slant: -0.16, off: 0.012, nu: 2, nv: 4 });
    patch('accent', -1.7, 1.3, 0.448, 0.47, { off: 0.016, nu: 40, nv: 1 });
    patch('dark', 0.68, 1.2, 0.16, 0.2, { off: 0.012, nu: 8, nv: 1, slant: -0.05 });
    fp('tailglass', 0, 0.82, 0.66, 0.8, { back: 1, round: 0.06 }); fp('tail', 0, 0.8, 0.725, 0.75, { back: 1, off: 0.018, nv: 1 });
    fp('dark', 0, 0.76, 0.22, 0.54, { back: 1, round: 0.08 }); for (let i = -2; i <= 2; i++) K.box('carbon', i * 0.25, 0.25, -H + 0.04, 0.016, 0.13, 0.3);
    K.sym(m => nozzle(m * 0.17, 0.42, 0.1));
    blade('carbon', 0.7, 0.9, 0.18, 0.02, 0.05, true);
    mirrorPod(0.34, 0.95, 0.92);
  },
  // ailerons de queue à feux fusées, chromes partout, flancs blancs
  monarque({ K, H, c, patch, fp, nozzle, mirrorPod }) {
    K.sym(m => {
      addFin(K, 'paint', [[-0.76, 0.96], [-1.35, 1.1], [-H - 0.02, 1.4], [-H + 0.04, 0.86]], m * 0.8, 0.04, 0.018);
      K.geo('metal', new THREE.CylinderGeometry(0.075, 0.1, 0.22, 14), m * 0.8, 0.96, -H - 0.04, Math.PI / 2); K.geo('tail', new THREE.SphereGeometry(0.064, 12, 8), m * 0.8, 0.96, -H - 0.15);
    });
    K.tube('metal', [-0.9, -0.55, 0, 0.55, 0.9].map(x => c.front(x, 0.42, 0.06)), 0.058, 8, 24);
    K.tube('metal', [-0.9, -0.55, 0, 0.55, 0.9].map(x => c.rear(x, 0.42, 0.06)), 0.058, 8, 24);
    fp('dark', 0, 0.5, 0.5, 0.72, { round: 0.08 }); for (let i = 0; i < 4; i++) K.tube('metal', [-0.48, -0.24, 0, 0.24, 0.48].map(x => c.front(x, 0.53 + i * 0.055, 0.025)), 0.012, 6, 16);
    K.sym(m => roundLamp(K, c.front(m * 0.67, 0.66, 0.05), 0.085));
    patch('metal', -1.6, 1.5, 0.66, 0.695, { off: 0.016, nu: 40, nv: 1 });
    K.geo('metal', new THREE.ConeGeometry(0.035, 0.2, 8), 0, 0.93, H - 0.24, Math.PI / 2);
    fp('dark', 0, 0.62, 0.52, 0.68, { back: 1, round: 0.03 });
    K.sym(m => nozzle(m * 0.45, 0.31, 0.08));
    mirrorPod(0.42, 1.0, 1.0);
  },
  // formule : ailerons, pontons, halo, prise d'air, bras de suspension à découvert
  aeschne({ K, H, c, patch, wing, nozzle, rod }) {
    wing('carbon', 1.08, 0.2, H - 0.06, 0.34, 0.03, 0.12); wing('accent', 1.08, 0.3, H - 0.24, 0.16, 0.02, 0.35);
    K.sym(m => { paintBox(K, m * 1.09, 0.27, H - 0.12, 0.022, 0.2, 0.46); rod('carbon', [m * 0.08, 0.3, H - 0.22], [m * 0.2, 0.2, H - 0.06], 0.022); });
    wing('carbon', 0.72, 1.12, -H + 0.12, 0.34, 0.035, -0.18); wing('paint', 0.72, 1.25, -H + 0.02, 0.16, 0.02, -0.45);
    K.sym(m => { paintBox(K, m * 0.73, 1.11, -H + 0.1, 0.022, 0.42, 0.44); rod('carbon', [m * 0.2, 0.56, -H + 0.28], [m * 0.22, 1.1, -H + 0.12], 0.03); });
    K.tube('dark', [[-0.24, 0.78, -0.26], [-0.27, 1.07, 0.04], [0, 1.11, 0.34], [0.27, 1.07, 0.04], [0.24, 0.78, -0.26]], 0.034, 8, 32); rod('dark', [0, 1.1, 0.34], [0, 0.7, 0.5], 0.028);
    paintBox(K, 0, 0.98, -0.52, 0.22, 0.22, 0.34); K.box('dark', 0, 1.0, -0.345, 0.15, 0.13, 0.02);
    addFin(K, 'paint', [[-0.62, 0.86], [-0.72, 1.1], [-1.55, 0.74], [-1.6, 0.56], [-0.62, 0.7]], 0, 0.03, 0);
    patch('mesh', -0.04, 0.1, 0.55, 0.86, { off: 0.016, nu: 3, nv: 4 });
    patch('accent', -1.2, 1.5, 0.02, 0.1, { off: 0.014, nu: 30, nv: 1 });
    K.sym(m => { for (const [zw, r, x] of [[c.zf, c.wrf, c.trackF], [c.zr, c.wr, c.trackR]]) { const hw = c.body(zw, 1, true).hw; for (const dz of [-0.24, 0.24]) { rod('carbon', [m * hw * 0.8, r + 0.14, zw + dz], [m * (x - 0.18), r + 0.08, zw], 0.022); rod('carbon', [m * hw * 0.8, 0.24, zw + dz], [m * (x - 0.18), r - 0.1, zw], 0.022); } } });
    K.box('tail', 0, 0.42, -H - 0.03, 0.1, 0.07, 0.02);
    nozzle(0, 0.38, 0.13, 0.24);
  },
  // dragster : moteur à compresseur, huit tubes relevés, arceau, grand aileron et parachute
  agrion({ K, H, c, patch, wing, nozzle, rod }) {
    K.box('frame', 0, 0.66, -0.14, 0.36, 0.3, 0.6);
    K.sym(m => { K.box('metal', m * 0.17, 0.85, -0.14, 0.14, 0.16, 0.56, 0, 0, -m * 0.35); for (let i = 0; i < 4; i++) { const z = 0.08 - i * 0.14; K.tube('metal', [[m * 0.22, 0.85, z], [m * 0.46, 0.84, z - 0.05], [m * 0.6, 1.05, z - 0.22]], 0.042, 8, 12); } });
    K.box('metal', 0, 1.01, -0.14, 0.24, 0.16, 0.46); K.geo('accent', new THREE.CylinderGeometry(0.1, 0.12, 0.14, 12), 0, 1.16, -0.04); K.box('accent', 0, 1.27, 0.0, 0.24, 0.09, 0.22, -0.3);
    K.sym(m => rod('metal', [m * 0.3, 0.72, -1.46], [m * 0.17, 1.32, -1.38], 0.032)); rod('metal', [-0.18, 1.32, -1.38], [0.18, 1.32, -1.38], 0.032);
    wing('paint', 0.66, 1.42, -H + 0.04, 0.46, 0.045, -0.22); K.sym(m => { K.box('accent', m * 0.67, 1.42, -H + 0.04, 0.022, 0.28, 0.5); rod('metal', [m * 0.22, 0.74, -1.66], [m * 0.3, 1.4, -H + 0.08], 0.032); });
    wing('carbon', 0.5, 0.27, H - 0.12, 0.2, 0.02, 0.14);
    rod('metal', [-c.trackF, c.wrf, c.zf], [c.trackF, c.wrf, c.zf], 0.024);
    K.sym(m => { rod('metal', [m * 0.2, 0.34, H - 0.5], [m * 0.24, 0.3, -1.1], 0.03); rod('metal', [m * 0.3, c.wr, c.zr], [m * (c.trackR - 0.24), c.wr, c.zr], 0.055); });
    K.box('accent', 0, 0.76, -H - 0.06, 0.3, 0.2, 0.18); nozzle(0, 0.46, 0.14);
    patch('accent', -1.9, 1.9, 0.02, 0.14, { off: 0.014, nu: 40, nv: 1 });
    K.sym(m => { K.box('tail', m * 0.26, 0.62, -H - 0.02, 0.05, 0.14, 0.02); const p = c.front(m * 0.07, 0.36, 0.03); K.geo('led', new THREE.CircleGeometry(0.038, 10), p[0], p[1], p[2]); });
  },
  // quatre projecteurs de rallye, écopes, grand aileron, bavettes et gros pot
  sirex({ K, H, c, patch, fp, blade, wing, nozzle, mirrorPod }) {
    fp('tailglass', 0.38, 0.86, 0.56, 0.7, { round: 0.05, skew: 0.04 }); fp('led', 0.44, 0.82, 0.62, 0.64, { off: 0.018, nv: 1 });
    fp('mesh', 0, 0.34, 0.52, 0.66, { round: 0.04, ru: 3 }); fp('dark', 0, 0.86, 0.24, 0.49, { round: 0.06 });
    K.sym(m => { for (const x of [0.2, 0.46]) { const p = c.front(m * x, 0.37, 0.05); K.geo('dark', new THREE.CylinderGeometry(0.105, 0.09, 0.08, 14), p[0], p[1], p[2] - 0.02, Math.PI / 2); K.geo('led', new THREE.CircleGeometry(0.08, 14), p[0], p[1], p[2] + 0.022); } });
    blade('carbon', 0.84, 0.2, 0.3, 0.03, 0.07);
    patch('dark', 0.9, 1.22, 0.2, 0.34, { off: 0.012, round: 0.04, slant: -0.05 });
    paintBox(K, 0, 1.46, -0.08, 0.36, 0.08, 0.36); K.box('dark', 0, 1.465, 0.105, 0.3, 0.05, 0.02);
    wing('paint', 0.84, 1.36, -H + 0.2, 0.34, 0.035, -0.16);
    K.sym(m => { paintBox(K, m * 0.85, 1.33, -H + 0.2, 0.022, 0.2, 0.42); K.box('dark', m * 0.56, 1.17, -H + 0.24, 0.035, 0.34, 0.12, 0.2); });
    patch('accent', -1.3, 1.1, 0.6, 0.645, { off: 0.016, nu: 30, nv: 1 }); patch('accent', -1.1, 0.7, 0.69, 0.71, { off: 0.016, nu: 20, nv: 1 });
    K.sym(m => { K.box('accent', m * 0.86, 0.3, c.zr - c.Ra - 0.02, 0.24, 0.3, 0.02, 0.12); K.box('accent', m * 0.86, 0.3, c.zf - c.RaF - 0.02, 0.24, 0.3, 0.02, 0.12); });
    fp('tailglass', 0.48, 0.88, 0.7, 0.88, { back: 1, round: 0.05 }); fp('tail', 0.52, 0.84, 0.78, 0.8, { back: 1, off: 0.018, nv: 1 });
    fp('dark', 0, 0.8, 0.24, 0.54, { back: 1, round: 0.05 }); nozzle(0.42, 0.38, 0.13, 0.24);
    mirrorPod(0.5, 1.0, 1.0);
  },
  // coin anguleux : phares dans le nez, persiennes, prises en entonnoir, poupe à lattes
  nepe({ K, H, c, patch, fp, blade, wing, mirrorPod }) {
    // phares escamotables, relevés sur le nez
    K.sym(m => { const p = c.body(1.6, m * 0.33); paintBox(K, p[0], p[1] + 0.045, p[2], 0.3, 0.09, 0.2, 0.42); K.box('dark', p[0], p[1] + 0.03, p[2] + 0.105, 0.27, 0.07, 0.02, 0.42); K.box('led', p[0], p[1] + 0.04, p[2] + 0.118, 0.2, 0.032, 0.012, 0.42); });
    fp('dark', 0, 0.82, 0.18, 0.25, { round: 0.01 }); blade('carbon', 0.88, 0.16, 0.2, 0.02, 0.06);
    patch('dark', -0.95, -0.36, 0.52, 0.74, { slant: 0.6, off: 0.012, nu: 8, nv: 4 }); patch('mesh', -0.86, -0.52, 0.56, 0.68, { slant: 0.45, off: 0.018, nu: 6, nv: 3 });
    for (let i = 0; i < 5; i++) patch('dark', -1.66 + i * 0.13, -1.595 + i * 0.13, 0.02, 0.36, { off: 0.012, nu: 2, nv: 6 });
    patch('accent', -1.9, 1.9, 0.466, 0.496, { off: 0.016, nu: 40, nv: 1 });
    wing('carbon', 0.98, 1.08, -H + 0.2, 0.36, 0.03, -0.1); K.sym(m => { paintBox(K, m * 0.99, 1.07, -H + 0.2, 0.022, 0.16, 0.42); K.box('carbon', m * 0.62, 0.95, -H + 0.24, 0.03, 0.26, 0.16, 0.3); });
    fp('dark', 0, 0.92, 0.3, 0.72, { back: 1, round: 0.01 }); for (let i = 0; i < 4; i++) fp('tail', 0, 0.9, 0.46 + i * 0.07, 0.485 + i * 0.07, { back: 1, off: 0.018, nv: 1 });
    K.sym(m => { for (const x of [0.18, 0.4]) K.box('metal', m * x, 0.25, -H - 0.05, 0.14, 0.09, 0.1); });
    mirrorPod(0.4, 0.98, 0.84);
  },
  // yeux en Y, deux pinces de perce-oreille à la poupe, capot moteur ajouré
  perceoreille({ K, H, patch, fp, blade, nozzle, mirrorPod }) {
    patch('tailglass', 1.24, 1.7, 0.45, 0.64, { round: 0.12, slant: -0.18, nu: 14 }); patch('led', 1.32, 1.66, 0.5, 0.516, { off: 0.016, slant: -0.1, nv: 1 }); patch('led', 1.36, 1.5, 0.52, 0.6, { off: 0.016, slant: 0.08, nu: 3, nv: 1 });
    fp('mesh', 0, 0.6, 0.19, 0.34, { round: 0.06, ru: 6 }); fp('dark', 0.68, 0.84, 0.19, 0.36, { skew: -0.04 }); blade('carbon', 0.98, 0.14, 0.4, 0.028, 0.1);
    K.sym(m => {
      const C = new THREE.CatmullRomCurve3([[0.46, 0.68, -1.72], [0.76, 0.8, -1.98], [0.62, 0.86, -2.18], [0.2, 0.86, -2.14]].map(([x, y, z]) => new V3(m * x, y, z))), mid = C.getPoint(0.5);
      K.grid(i => i > 12 ? 'accent' : 'carbon', 18, 8, (i, j) => { const t = i / 18, p = C.getPoint(t), d = C.getTangent(t), u = new V3(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u), a = j / 8 * Math.PI * 2, r = lerp(0.095, 0.016, t * t); p.addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r); return [p.x, p.y, p.z]; }, p => [p[0] - mid.x, p[1] - mid.y, p[2] - mid.z]);
    });
    for (let i = 0; i < 4; i++) patch('dark', -1.62 + i * 0.12, -1.565 + i * 0.12, 0.1, 0.36, { off: 0.012, nu: 2, nv: 5 });
    patch('dark', -0.8, -0.2, 0.56, 0.86, { slant: 0.3, round: 0.1, off: 0.012 });
    patch('accent', -1.0, 0.9, 0.87, 0.9, { off: 0.016, nu: 24, nv: 1 });
    fp('dark', 0, 0.9, 0.24, 0.56, { back: 1, round: 0.06 }); fp('tail', 0, 0.86, 0.6, 0.625, { back: 1, off: 0.018, nv: 1 });
    for (let i = -3; i <= 3; i++) K.box('carbon', i * 0.22, 0.2, -H + 0.04, 0.016, 0.14, 0.34);
    K.sym(m => nozzle(m * 0.14, 0.44, 0.1));
    mirrorPod(0.52, 0.85, 0.8);
  },
  // fourgon : vitres arrière, galerie avec store et planche, roue de secours au hayon
  bousier({ K, H, c, patch, fp, nozzle, rod, cabPatch, mirrorPod }) {
    cabPatch('tailglass', -1.4, -0.66, 0.66, 0.86); cabPatch('tailglass', -0.52, 0.1, 0.66, 0.86);
    cabPatch('accent', -1.6, 1.2, 0.905, 0.93, 0.016);
    K.sym(m => { roundLamp(K, c.front(m * 0.66, 0.72, 0.05), 0.09); K.box('glow', ...c.front(m * 0.66, 0.9, 0.04), 0.16, 0.05, 0.02); });
    fp('dark', -0.42, 0.42, 0.6, 0.86, { round: 0.1, one: true }); for (let i = 0; i < 3; i++) fp('metal', -0.36, 0.36, 0.65 + i * 0.07, 0.668 + i * 0.07, { off: 0.02, nv: 1, one: true });
    K.tube('metal', [-0.92, -0.5, 0, 0.5, 0.92].map(x => c.front(x, 0.44, 0.07)), 0.062, 8, 24);
    K.tube('metal', [-0.92, -0.5, 0, 0.5, 0.92].map(x => c.rear(x, 0.44, 0.07)), 0.062, 8, 24);
    K.sym(m => { rod('metal', [m * 0.62, 1.86, 0.55], [m * 0.62, 1.86, -1.4], 0.026); for (const z of [0.4, -0.45, -1.25]) rod('metal', [m * 0.62, 1.73, z], [m * 0.62, 1.86, z], 0.022); });
    for (const z of [0.4, -0.45, -1.25]) rod('metal', [-0.62, 1.86, z], [0.62, 1.86, z], 0.022);
    rod('accent', [-0.46, 1.93, 0.45], [-0.46, 1.93, -1.25], 0.085, 12);
    const board = new THREE.SphereGeometry(1, 20, 8); board.scale(0.2, 0.035, 0.85); K.geo('white', board, 0.2, 1.91, -0.42);
    K.box('accent', 0.2, 1.945, -0.42, 0.06, 0.01, 1.3);
    c.spare = [0, 1.02, -H - 0.11]; c.spareRot = [0, Math.PI / 2, 0];
    K.sym(m => K.box('tail', m * 0.86, 0.9, -H - 0.012, 0.08, 0.24, 0.02));
    K.sym(m => nozzle(m * 0.55, 0.34, 0.09));
    patch('dark', -1.7, 1.7, 0.6, 0.64, { off: 0.014, nu: 30, nv: 1 });
    mirrorPod(1.22, 1.04, 1.22);
  },
  // camion géant : ailes en arc, châssis et ressorts apparents, arceau à projecteurs, cheminées
  goliath({ K, H, c, patch, fp, nozzle, fender, rod, mirrorPod }) {
    fender('paint', c.zf, c.trackF, c.wr, c.wr + 0.11, 0.62, 0.45, 2.7); fender('paint', c.zr, c.trackR, c.wr, c.wr + 0.11, 0.62, 0.45, 2.7);
    K.sym(m => { rod('frame', [m * 0.36, 0.56, c.zf + 0.2], [m * 0.36, 0.56, c.zr - 0.2], 0.065); for (const zw of [c.zf, c.zr]) for (const dz of [-0.14, 0.14]) rod('accent', [m * 0.46, 1.0, zw + dz], [m * 0.68, c.wr, zw], 0.058); });
    for (const zw of [c.zf, c.zr]) rod('metal', [-0.78, c.wr, zw], [0.78, c.wr, zw], 0.075);
    fp('dark', 0, 0.42, 0.76, 1.02, { round: 0.03 }); for (let i = 0; i < 3; i++) fp('metal', 0, 0.38, 0.8 + i * 0.07, 0.822 + i * 0.07, { off: 0.02, nv: 1 });
    fp('tailglass', 0.46, 0.66, 0.84, 1.0, { round: 0.02 }); fp('led', 0.49, 0.63, 0.9, 0.95, { off: 0.018, nv: 1 });
    K.tube('metal', [[-0.6, 0.62, H - 0.02], [-0.56, 0.72, H + 0.12], [0.56, 0.72, H + 0.12], [0.6, 0.62, H - 0.02]], 0.058, 8, 24);
    K.sym(m => rod('metal', [m * 0.6, 1.14, -0.68], [m * 0.52, 1.68, -0.6], 0.048)); rod('metal', [-0.54, 1.68, -0.6], [0.54, 1.68, -0.6], 0.048);
    for (const x of [-0.36, -0.12, 0.12, 0.36]) { K.geo('dark', new THREE.CylinderGeometry(0.092, 0.078, 0.09, 12), x, 1.78, -0.6, Math.PI / 2); K.geo('led', new THREE.CircleGeometry(0.068, 12), x, 1.78, -0.55); }
    K.sym(m => { rod('metal', [m * 0.58, 1.08, -0.78], [m * 0.58, 1.76, -0.84], 0.058, 10); rod('dark', [m * 0.58, 1.76, -0.84], [m * 0.58, 1.79, -0.842], 0.042, 10); });
    patch('dark', -1.72, -0.68, 0.02, 0.4, { off: 0.012, nv: 4 });
    fp('dark', 0, 0.6, 0.8, 1.04, { back: 1, round: 0.02 }); K.sym(m => K.box('tail', m * 0.6, 0.98, -H - 0.015, 0.08, 0.2, 0.02));
    K.sym(m => nozzle(m * 0.34, 0.82, 0.12));
    patch('accent', -1.6, 1.6, 0.66, 0.7, { off: 0.016, nu: 30, nv: 1 });
    mirrorPod(0.52, 0.86, 1.22);
  }
});

// feux : r demi-écart et hauteur à l'arrière ; f (z, tour de section) ou front (x, y) pour les phares
Object.assign(LAMP_AT, {
  cicindele: { r: [0.68, 0.76], f: [1.44, 0.54] }, taon: { r: [0.36, 0.7], front: [0.22, 0.68] }, bupreste: { r: [0.62, 0.8], front: [0.54, 0.78] },
  gendarme: { r: [0.69, 0.73], front: [0.66, 0.59] }, machaon: { r: [0.57, 0.69], front: [0.64, 0.58] }, sphinx: { r: [0.6, 0.74], f: [1.62, 0.535] },
  monarque: { r: [0.8, 0.96], front: [0.67, 0.66] }, aeschne: { r: [0.2, 0.42], f: [1.72, 0.45] }, agrion: { r: [0.26, 0.62], front: [0.07, 0.36] },
  sirex: { r: [0.68, 0.79], front: [0.62, 0.63] }, nepe: { r: [0.62, 0.55], f: [1.67, 0.32] }, perceoreille: { r: [0.62, 0.61], f: [1.5, 0.52] },
  bousier: { r: [0.86, 0.9], front: [0.66, 0.72] }, goliath: { r: [0.6, 0.98], front: [0.56, 0.92] }
});
// tuyères des flammes de nitro : [x, y, rayon]
Object.assign(JETS, {
  cicindele: [[0.12, 0.42, 0.095], [-0.12, 0.42, 0.095]], taon: [[0.2, 0.66, 0.095], [-0.2, 0.66, 0.095]], bupreste: [[0.34, 0.46, 0.11], [-0.34, 0.46, 0.11]],
  gendarme: [[0.5, 0.38, 0.105], [-0.5, 0.38, 0.105]], machaon: [[0.44, 0.34, 0.11], [-0.44, 0.34, 0.11]], sphinx: [[0.17, 0.42, 0.11], [-0.17, 0.42, 0.11]],
  monarque: [[0.45, 0.31, 0.095], [-0.45, 0.31, 0.095]], aeschne: [[0, 0.38, 0.15]], agrion: [[0, 0.46, 0.17]],
  sirex: [[0.42, 0.38, 0.14]], nepe: [[0.29, 0.25, 0.12], [-0.29, 0.25, 0.12]], perceoreille: [[0.14, 0.44, 0.11], [-0.14, 0.44, 0.11]],
  bousier: [[0.55, 0.34, 0.1], [-0.55, 0.34, 0.1]], goliath: [[0.34, 0.82, 0.13], [-0.34, 0.82, 0.13]]
});
