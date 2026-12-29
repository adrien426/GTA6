'use strict';
// Les jantes créées pour Scarabolide, en plus des trois de cars.js. Le pneu, le moyeu et le rebord sont communs : chaque
// modèle ne dessine que ce qui les relie. Repère de la roue : x = l'essieu (face visible vers +x), rayon r, largeur w.
// h : r, w, L(clé, profil [rayon, axe]), spoke(angle, largeur au moyeu, au bord, vrille, épaisseur), bar(a, b, rayon),
// plate(clé, forme, x, angle, épaisseur), box(clé, rayon, angle, x, taille).

const TOUR = n => Array.from({ length: n }, (_, i) => i / n * 6.2832);
const WHEELS = {
  trois: ['Tri-branche', h => { for (const a of TOUR(3)) { h.spoke(a, 0.08, 0.17, 0.25, 0.16); h.spoke(a + 0.19, 0.01, 0.02, 0.3, 0.1); } }],
  six: ['Six branches', h => { for (const a of TOUR(6)) h.spoke(a, 0.06, 0.085, 0, 0.18); }],
  etoile: ['Étoile', h => { for (const a of TOUR(5)) h.spoke(a, 0.19, 0.022, 0, 0.14); }],
  disque: ['Pleine', h => {
    h.L('satin', [[0.66, 0.45], [0.45, 0.43], [0.2, 0.4], [0.001, 0.36]]);
    for (const a of TOUR(10)) h.box('dark', 0.5, a, 0.44, [0.012, h.r * 0.07, h.r * 0.16]);
  }],
  fils: ['Fils', h => {
    for (const [a, i] of TOUR(20).map((a, i) => [a, i])) { const s = i % 2 ? 1 : -1; h.bar([0.12 + s * 0.14, 0.13, a], [0.41, 0.66, a + s * 0.62], 0.014); }
    h.L('rim', [[0.16, 0.2], [0.12, 0.42], [0.001, 0.44]]);
  }],
  double: ['Double cinq', h => { for (const a of TOUR(5)) for (const d of [-0.25, 0.25]) h.spoke(a + d, 0.028, 0.038, -d * 1.3, 0.16); }],
  croix: ['Croix', h => { for (const a of TOUR(4)) h.spoke(a + 0.785, 0.11, 0.13, 0, 0.17); h.L('metal', [[0.66, 0.46], [0.62, 0.45]]); }],
  alveole: ['Alvéole', h => {
    const s = new THREE.Shape(); s.absarc(0, 0, h.r * 0.65, 0, Math.PI * 2, false);
    const hex = (x, y, R) => { const p = new THREE.Path(); for (let k = 0; k <= 6; k++) { const a = -k * Math.PI / 3; p[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R, y + Math.sin(a) * R); } s.holes.push(p); };
    for (const a of TOUR(6)) { hex(Math.cos(a) * h.r * 0.39, Math.sin(a) * h.r * 0.39, h.r * 0.165); hex(Math.cos(a + 0.524) * h.r * 0.54, Math.sin(a + 0.524) * h.r * 0.54, h.r * 0.07); }
    h.plate('satin', s, 0.33, 0, 0.045);
  }],
  spirale: ['Spirale', h => { for (const a of TOUR(7)) h.spoke(a, 0.045, 0.07, 2.1, 0.15); }],
  engrenage: ['Engrenage', h => {
    for (const a of TOUR(6)) h.spoke(a, 0.07, 0.07, 0, 0.14);
    h.L('accent', [[0.5, 0.36], [0.5, 0.42], [0.44, 0.4]]);
    for (const a of TOUR(16)) h.box('accent', 0.545, a, 0.39, [0.04, 0.09, 0.08]);
  }],
  fleur: ['Fleur', h => {
    const s = new THREE.Shape(), r = h.r; s.moveTo(r * 0.1, 0); s.bezierCurveTo(r * 0.24, r * 0.25, r * 0.64, r * 0.3, r * 0.66, 0); s.bezierCurveTo(r * 0.64, -r * 0.3, r * 0.24, -r * 0.25, r * 0.1, 0);
    for (const a of TOUR(6)) h.plate('satin', s, 0.34, a, 0.04);
    h.L('accent', [[0.16, 0.38], [0.13, 0.46], [0.001, 0.47]]);
  }],
  lames: ['Lames', h => { for (const a of TOUR(5)) h.spoke(a, 0.15, 0.075, 1.2, 0.09); }],
  crampons: ['Tout-terrain', h => {
    for (const a of TOUR(5)) h.spoke(a, 0.1, 0.12, 0, 0.1);
    h.L('dark', [[0.74, 0.485], [0.645, 0.47]]);
    for (const a of TOUR(16)) h.box('metal', 0.69, a, 0.49, [0.025, 0.045, 0.045]);
    // des pavés sur la bande de roulement
    for (const [a, i] of TOUR(24).map((a, i) => [a, i])) h.box('rubber', 1.012, a, (i % 2 ? 1 : -1) * 0.13, [h.w * 0.62, h.r * 0.075, h.r * 0.16]);
  }],
  bombee: ['Bombée', h => { h.L('satin', [[0.665, 0.38], [0.64, 0.42], [0.52, 0.45], [0.36, 0.5], [0.18, 0.545], [0.001, 0.56]]); h.L('accent', [[0.1, 0.545], [0.09, 0.565], [0.001, 0.575]]); }],
  neon: ['Néon', h => {
    for (const a of TOUR(5)) for (const d of [-0.11, 0.11]) h.spoke(a + d, 0.03, 0.035, 0, 0.16);
    h.L('neon', [[0.635, 0.485], [0.58, 0.485]]); h.L('neon', [[0.19, 0.44], [0.14, 0.45]]);
  }],
  retro: ['Rétro', h => {
    h.L('white', [[0.665, 0.42], [0.52, 0.45], [0.32, 0.44]]);
    h.L('metal', [[0.32, 0.43], [0.27, 0.47], [0.16, 0.52], [0.001, 0.54]]);
    for (const a of TOUR(4)) h.box('dark', 0.48, a, 0.455, [0.012, 0.05, 0.2]);
  }],
  fourches: ['Fourches', h => {
    for (const a of TOUR(5)) { h.bar([0.32, 0.08, a], [0.37, 0.36, a], 0.05); for (const d of [-0.27, 0.27]) h.bar([0.37, 0.34, a], [0.43, 0.66, a + d], 0.032); }
  }],
  cerceaux: ['Cerceaux', h => {
    for (const [R, x] of [[0.52, 0.41], [0.32, 0.37]]) h.L('rim', [[R + 0.04, x], [R, x + 0.04], [R - 0.04, x]]);
    for (const a of TOUR(3)) h.spoke(a, 0.035, 0.035, 0, 0.14);
  }]
};
for (const [k, [name]] of Object.entries(WHEELS)) RIMS[k] = name;
