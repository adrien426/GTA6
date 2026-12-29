'use strict';
// Quinze autres stades : leurs ciels, leurs réglages, leurs plantes et leurs décors. Tout est dessiné ici, sans image
// extérieure. Le terrain, les cages et la physique sont les mêmes partout : seul le monde autour change.
Object.assign(MOODS, {
  automne: { name: 'Soir d’automne', sun: [-0.45, 0.26, 0.86], zen: [0.1, 0.2, 0.42], hor: [1.25, 0.72, 0.34], anti: [0.55, 0.45, 0.52], glow: [2.8, 1.4, 0.45], cl: [1.6, 1.1, 0.7], cd: [0.35, 0.24, 0.24], cover: 0.5, stars: 0, fog: 0xcfa27a, key: 0xffd29a, keyI: 2.8, sky: 0xb8b0c8, gnd: 0x6a4a28, hemi: 0.45, env: 0.9, flood: 0.6, exp: 0.68, leaf: 1, rock: [0.24, 0.14, 0.1], wood: [0.2, 0.07, 0.015], snow: [5000, 6000] },
  printemps: { name: 'Matin de printemps', sun: [-0.5, 0.45, 0.74], zen: [0.16, 0.34, 0.72], hor: [1, 0.8, 0.86], anti: [0.7, 0.74, 0.96], glow: [1.8, 1.3, 1.1], cl: [1.55, 1.36, 1.42], cd: [0.62, 0.55, 0.7], cover: 0.55, stars: 0, fog: 0xe6c4d2, key: 0xffeedc, keyI: 2.6, sky: 0xd0d8ff, gnd: 0x7a7050, hemi: 0.48, env: 0.9, flood: 0.3, exp: 0.58, leaf: 1.1, rock: [0.28, 0.26, 0.32], wood: [0.1, 0.07, 0.08], snow: [430, 560] },
  tropiques: { name: 'Tropiques', sun: [-0.35, 0.7, 0.62], zen: [0.04, 0.24, 0.74], hor: [0.58, 0.88, 1.05], anti: [0.36, 0.72, 1], glow: [1.8, 1.6, 1.1], cl: [1.65, 1.68, 1.7], cd: [0.62, 0.72, 0.86], cover: 0.55, stars: 0, fog: 0x9fd8e6, near: 320, far: 1800, key: 0xfff2d8, keyI: 3.1, sky: 0xbfe6ff, gnd: 0xb8a272, hemi: 0.5, env: 0.95, flood: 0.2, exp: 0.56, leaf: 1.1, rock: [0.1, 0.16, 0.07], wood: [0.02, 0.06, 0.02], snow: [5000, 6000] },
  braise: { name: 'Ciel de braise', sun: [0.3, 0.2, 0.93], zen: [0.018, 0.006, 0.008], hor: [0.55, 0.14, 0.04], anti: [0.14, 0.045, 0.035], glow: [1.5, 0.5, 0.14], cl: [0.36, 0.12, 0.06], cd: [0.05, 0.026, 0.026], cover: 0.3, stars: 0, fog: 0x3a1610, near: 200, far: 1800, key: 0xffa267, keyI: 1.9, sky: 0x6a4048, gnd: 0x40180c, hemi: 0.45, env: 0.8, flood: 1.45, exp: 0.88, leaf: 0.35, rock: [0.045, 0.032, 0.03], wood: [0.02, 0.012, 0.01], snow: [5000, 6000] },
  sousbois: { name: 'Nuit de sous-bois', sun: [-0.3, 0.45, 0.84], zen: [0.004, 0.006, 0.03], hor: [0.05, 0.035, 0.13], anti: [0.022, 0.028, 0.085], glow: [0.24, 0.16, 0.42], cl: [0.08, 0.05, 0.16], cd: [0.01, 0.01, 0.035], cover: 0.52, stars: 0.9, fog: 0x171036, near: 100, far: 950, key: 0xcdc6ff, keyI: 1.9, sky: 0x5a5298, gnd: 0x1c2436, hemi: 0.5, env: 0.8, flood: 1.45, exp: 0.9, leaf: 0.25, rock: [0.05, 0.035, 0.09], wood: [0.015, 0.02, 0.045], snow: [5000, 6000] },
  boreale: { name: 'Nuit polaire', sun: [0.5, 0.25, 0.83], zen: [0.004, 0.012, 0.032], hor: [0.03, 0.09, 0.14], anti: [0.02, 0.05, 0.1], glow: [0.18, 0.24, 0.34], cl: [0.05, 0.08, 0.13], cd: [0.008, 0.018, 0.036], cover: 0.62, stars: 1, aurora: 1, fog: 0x132a3c, near: 200, far: 1500, key: 0xd6e8ff, keyI: 2, sky: 0x4a7aa0, gnd: 0x405870, hemi: 0.5, env: 0.9, flood: 1.4, exp: 0.86, leaf: 0.35, rock: [0.12, 0.16, 0.22], wood: [0.03, 0.06, 0.09], snow: [20, 140] },
  ville: { name: 'Nuit en ville', sun: [0.2, 0.5, 0.84], zen: [0.012, 0.01, 0.04], hor: [0.26, 0.11, 0.3], anti: [0.1, 0.055, 0.19], glow: [0.4, 0.22, 0.5], cl: [0.2, 0.1, 0.25], cd: [0.03, 0.02, 0.06], cover: 0.5, stars: 0.3, mtn: 'ville', fog: 0x2a1840, near: 240, far: 1500, key: 0xfff0ff, keyI: 2.6, sky: 0x8070b0, gnd: 0x262030, hemi: 0.45, env: 0.85, flood: 1.7, exp: 0.86, leaf: 0.4 },
  espace: { name: 'Espace', sun: [0.55, 0.35, 0.76], zen: [0.001, 0.001, 0.004], hor: [0.004, 0.006, 0.016], anti: [0.002, 0.003, 0.01], glow: [0.5, 0.45, 0.4], cl: [0, 0, 0], cd: [0, 0, 0], cover: 1.5, stars: 2.2, planet: 1, mtn: false, fog: 0x05060c, near: 500, far: 2600, key: 0xfff6ea, keyI: 2.8, sky: 0x5a6a9a, gnd: 0x20242c, hemi: 0.4, env: 0.8, flood: 1.5, exp: 0.88, leaf: 0.3 },
  abysses: { name: 'Sous la mer', sun: [-0.2, 0.85, 0.49], zen: [0.07, 0.36, 0.46], hor: [0.012, 0.13, 0.2], anti: [0.008, 0.1, 0.17], glow: [0.4, 0.9, 0.95], cl: [0, 0, 0], cd: [0, 0, 0], cover: 1.5, stars: 0, water: 1, fog: 0x0a4a5c, near: 60, far: 700, key: 0xbff4ff, keyI: 2.2, sky: 0x6ad0e0, gnd: 0x2a5a58, hemi: 0.62, env: 0.9, flood: 1, exp: 0.8, leaf: 0.8, rock: [0.015, 0.06, 0.08], wood: [0.008, 0.05, 0.045], snow: [5000, 6000] },
  canyon: { name: 'Couchant du canyon', sun: [-0.6, 0.3, 0.74], zen: [0.07, 0.17, 0.48], hor: [1.25, 0.6, 0.34], anti: [0.66, 0.46, 0.56], glow: [2.6, 1.15, 0.45], cl: [1.6, 1, 0.72], cd: [0.46, 0.26, 0.28], cover: 0.6, stars: 0, mesa: true, fog: 0xd08a62, near: 300, far: 1800, key: 0xffcf9a, keyI: 2.9, sky: 0xb9b4da, gnd: 0x8a4a2c, hemi: 0.42, env: 0.85, flood: 0.5, exp: 0.6, leaf: 1, rock: [0.42, 0.13, 0.06], wood: [0.3, 0.1, 0.05], snow: [5000, 6000] },
  savane: { name: 'Soleil de savane', sun: [0.38, 0.2, 0.9], zen: [0.08, 0.14, 0.36], hor: [1.4, 0.62, 0.2], anti: [0.5, 0.34, 0.42], glow: [3, 1.35, 0.35], cl: [1.6, 0.85, 0.4], cd: [0.34, 0.18, 0.2], cover: 0.56, stars: 0.1, fog: 0xd09050, near: 260, far: 1500, key: 0xffc070, keyI: 2.8, sky: 0xb49ab8, gnd: 0x705020, hemi: 0.42, env: 0.85, flood: 0.8, exp: 0.66, leaf: 0.9, rock: [0.22, 0.14, 0.1], wood: [0.16, 0.1, 0.02], snow: [5000, 6000] },
  brume: { name: 'Brume du matin', sun: [-0.4, 0.4, 0.82], zen: [0.2, 0.34, 0.5], hor: [0.78, 0.86, 0.82], anti: [0.62, 0.74, 0.74], glow: [1.4, 1.3, 1], cl: [1.2, 1.25, 1.22], cd: [0.56, 0.64, 0.66], cover: 0.35, stars: 0, fog: 0xbcd2c6, near: 120, far: 900, key: 0xf4fbe8, keyI: 2.2, sky: 0xd6eee4, gnd: 0x4a6040, hemi: 0.55, env: 0.95, flood: 0.45, exp: 0.6, leaf: 1, rock: [0.14, 0.2, 0.2], wood: [0.04, 0.09, 0.06], snow: [5000, 6000] },
  foire: { name: 'Crépuscule de fête', sun: [-0.3, 0.12, 0.95], zen: [0.02, 0.03, 0.12], hor: [0.6, 0.2, 0.3], anti: [0.1, 0.09, 0.24], glow: [1.6, 0.6, 0.35], cl: [0.5, 0.22, 0.3], cd: [0.07, 0.05, 0.12], cover: 0.5, stars: 0.7, fog: 0x3a2448, near: 260, far: 1600, key: 0xffd8e0, keyI: 2.5, sky: 0x7a68a8, gnd: 0x2c2434, hemi: 0.46, env: 0.85, flood: 1.5, exp: 0.84, leaf: 0.45, rock: [0.06, 0.04, 0.1], wood: [0.025, 0.02, 0.04], snow: [5000, 6000] },
  aube: { name: 'Aube rose', sun: [0.45, 0.14, 0.88], zen: [0.1, 0.2, 0.48], hor: [1.15, 0.66, 0.56], anti: [0.5, 0.52, 0.78], glow: [2.4, 1.2, 0.8], cl: [1.7, 1, 0.9], cd: [0.4, 0.3, 0.46], cover: 0.52, stars: 0.05, fog: 0xc9a0b0, near: 260, far: 1600, key: 0xffd0b0, keyI: 2.7, sky: 0xaab4e0, gnd: 0x506048, hemi: 0.46, env: 0.9, flood: 0.7, exp: 0.7, leaf: 0.9, rock: [0.2, 0.18, 0.24], wood: [0.03, 0.05, 0.04], snow: [360, 500] }
});

// plantes : `trees` peut en mélanger plusieurs ; tw et th donnent la demi-largeur et la hauteur d'une silhouette
// giants : [combien, de, à] plantes géantes juste derrière les deux cages
Object.assign(STADES, {
  prairie: { name: 'La Grande Prairie', note: 'Des fleurs géantes et du pollen : on joue à hauteur d’insecte.', sky: null, ground: [0.07, 0.17, 0.028], rough: 1, tufts: true, line: 0xfdf6d8, dust: [0.24, 0.3, 0.08], shell: 0x3a6b1c, trees: ['marguerite', 'coquelicot', 'tulipe', 'herbes'], count: 1100, tw: 6, th: 17, giants: [30, 2.2, 3.8], chalets: false, lake: null, weather: 'pollen', envg: [0.06, 0.13, 0.03], land: [0x5f8f34, 0x33581f, 0x9a9a44], dunes: 0 },
  verger: { name: 'Le Verger roux', note: 'Arbres d’automne et feuilles qui tombent dans la lumière du soir.', sky: 'automne', ground: [0.105, 0.115, 0.022], rough: 1, tufts: true, line: 0xfff2dc, dust: [0.4, 0.24, 0.06], shell: 0x7a3410, trees: ['erable', 'bouleau', 'erable'], count: 3200, tw: 5, th: 15, giants: [16, 2.6, 3.6], chalets: true, lake: 0x1c1a24, lakeR: 0.08, weather: 'feuilles', envg: [0.14, 0.08, 0.02], land: [0x9a6a28, 0x5c3a18, 0xa88a34], dunes: 0 },
  cerisaie: { name: 'La Cerisaie', note: 'Cerisiers en fleurs et pluie de pétales au petit matin.', sky: 'printemps', ground: [0.07, 0.15, 0.04], rough: 1, tufts: true, line: 0xfff4fa, dust: [0.5, 0.3, 0.36], shell: 0x8a2a55, trees: ['cerisier', 'cerisier', 'sapin'], count: 2600, tw: 5.5, th: 13.6, giants: [20, 2.8, 4], chalets: true, lake: 0x2a3444, lakeR: 0.05, weather: 'petales', envg: [0.12, 0.1, 0.08], land: [0x6c8a46, 0x3c5a2c, 0xc7909e], dunes: 0 },
  lagune: { name: 'La Lagune', note: 'Une île dans un lagon turquoise, sous les palmiers.', sky: 'tropiques', ground: [0.045, 0.17, 0.06], rough: 1, tufts: true, line: 0xffffff, dust: [0.5, 0.42, 0.22], shell: 0x0c6a70, trees: ['palmier'], count: 700, tw: 7, th: 17, giants: [24, 2.4, 3.4], chalets: false, lake: 0x0a9096, lakeR: 0.08, sea: true, weather: null, envg: [0.12, 0.16, 0.1], land: [0xd9bd7c, 0x4c7a30, 0xe8d49a], dunes: 0, decor: ['voiliers'] },
  volcan: { name: 'Le Cratère', note: 'Roche noire, rivières de lave et cendres chaudes.', sky: 'braise', ground: [0.045, 0.034, 0.033], rough: 0.5, tufts: false, line: 0xffe6bc, lineW: 1.15, dust: [0.16, 0.1, 0.08], shell: 0x2a100a, trees: null, count: 0, chalets: false, lake: 0xff5a10, lava: true, weather: 'cendres', envg: [0.12, 0.04, 0.02], land: [0x241c1a, 0x120d0c, 0x3a241c], dunes: 0, surf: 'cendre', birds: false, rocks: { n: 420, cols: [0x1c1513, 0x2a1e1a, 0x140f0e], bands: 2, r: [250, 620], h: [8, 46], w: [0.2, 0.55] }, decor: ['volcan', 'rochers'] },
  champignons: { name: 'La Champignonnière', note: 'Des champignons géants qui brillent dans la nuit.', sky: 'sousbois', ground: [0.02, 0.075, 0.055], rough: 1, tufts: true, line: 0xb8a8ff, dust: [0.1, 0.14, 0.2], shell: 0x33205c, trees: ['champBleu', 'champRose', 'champVert'], count: 900, tw: 6, th: 13, glow: 1.6, giants: [26, 3.4, 5], chalets: false, lake: 0x120c2c, lakeR: 0.03, weather: 'spores', envg: [0.04, 0.04, 0.09], land: [0x1c2c30, 0x101828, 0x2e2448], dunes: 0, birds: false },
  aurore: { name: 'Aurore boréale', note: 'La banquise sous les rideaux de lumière du pôle.', sky: 'boreale', ground: [0.1, 0.17, 0.3], rough: 0.2, tufts: false, line: 0x0a6a5e, lineW: 1.3, dust: [0.7, 0.85, 1], shell: 0x0f4a68, trees: ['cristal', 'givre'], count: 900, tw: 4.5, th: 13, glow: 1.3, glowKinds: ['cristal'], giants: [20, 3, 4.6], chalets: false, lake: 0x0a1c2c, lakeR: 0.02, weather: null, envg: [0.1, 0.18, 0.26], land: [0xbfd6e8, 0x7f9cc0, 0xe0eef8], dunes: 0, surf: 'neige', birds: false },
  metropole: { name: 'Nectar City', note: 'Tours illuminées et néons : un match en plein centre-ville.', sky: 'ville', ground: [0.03, 0.085, 0.045], rough: 1, tufts: true, line: 0x7ff6ff, dust: [0.15, 0.18, 0.2], shell: 0x241848, trees: null, count: 0, chalets: false, lake: null, weather: null, envg: [0.08, 0.05, 0.12], land: [0x1a1c28, 0x10121c, 0x2a2438], dunes: 0, hills: 0, birds: false, decor: ['ville'] },
  orbite: { name: 'Station Orbitale', note: 'Un pont de métal sous les étoiles, face à une planète géante.', sky: 'espace', ground: [0.016, 0.022, 0.036], rough: 0.15, tufts: false, line: 0x4be8ff, dust: [0.2, 0.22, 0.3], shell: 0x303a50, trees: null, count: 0, chalets: false, lake: null, weather: null, envg: [0.04, 0.05, 0.08], land: [0x20242c, 0x14171e, 0x30343e], dunes: 0, surf: 'metal', noLand: true, birds: false, decor: ['station', 'asteroides'] },
  recif: { name: 'Le Récif', note: 'Un match au fond de l’eau, parmi les coraux, les poissons et les bulles.', sky: 'abysses', ground: [0.2, 0.21, 0.13], rough: 0.4, tufts: false, line: 0x062a38, lineW: 1.35, dust: [0.35, 0.5, 0.5], shell: 0x0a5a6e, trees: ['corail', 'algue', 'corailRose'], count: 1500, tw: 4.5, th: 11, giants: [28, 3, 5], chalets: false, lake: null, weather: 'bulles', envg: [0.05, 0.2, 0.2], land: [0x3a7a72, 0x1f5058, 0x8a9a78], dunes: 0.4, surf: 'fond', birds: false, decor: ['poissons'] },
  canyon: { name: 'Le Canyon Rouge', note: 'Falaises de grès et colonnes de pierre au soleil couchant.', sky: 'canyon', ground: [0.28, 0.12, 0.045], rough: 0.5, tufts: false, line: 0xfff0d8, dust: [0.55, 0.28, 0.14], shell: 0x8a2c14, trees: ['cactus'], count: 160, chalets: false, lake: null, weather: null, envg: [0.28, 0.13, 0.07], land: [0xb4603a, 0x8a3a22, 0xd08a58], dunes: 0.4, surf: 'sable', rocks: { n: 150, cols: [0xb04a22, 0xd07a3c, 0x8a2f18, 0xe29a58], bands: 9, r: [260, 620], h: [22, 90], w: [0.18, 0.5] }, decor: ['rochers'] },
  savane: { name: 'La Savane', note: 'Herbes dorées, acacias et grand soleil orange.', sky: 'savane', ground: [0.2, 0.155, 0.025], rough: 1, tufts: true, line: 0xfff6e0, dust: [0.5, 0.36, 0.12], shell: 0x6e4a10, trees: ['acacia'], count: 420, tw: 9, th: 12, giants: [14, 2.8, 4], chalets: false, lake: 0x2c2418, lakeR: 0.06, weather: 'pollen', envg: [0.22, 0.14, 0.04], land: [0xc09a44, 0x8a6a2c, 0xd8b860], dunes: 0 },
  bambous: { name: 'La Bambouseraie', note: 'Des bambous immenses et des lanternes dans la brume.', sky: 'brume', ground: [0.045, 0.14, 0.04], rough: 1, tufts: true, line: 0xeef8e8, dust: [0.2, 0.3, 0.12], shell: 0x8a2218, trees: ['bambou'], count: 3400, tw: 3.6, th: 20, giants: [30, 2.2, 3.2], chalets: false, lake: 0x2a4a44, lakeR: 0.04, weather: null, envg: [0.07, 0.12, 0.06], land: [0x4f7a38, 0x2c4c24, 0x8a9a54], dunes: 0, decor: ['lanternes'] },
  foire: { name: 'La Fête Foraine', note: 'Grande roue, guirlandes et lampions au crépuscule.', sky: 'foire', ground: [0.045, 0.12, 0.03], rough: 1, tufts: true, line: 0xffe9f6, dust: [0.2, 0.22, 0.1], shell: 0x5a1e78, trees: ['sapin'], count: 900, chalets: false, lake: 0x1a1230, lakeR: 0.04, weather: null, envg: [0.07, 0.07, 0.06], land: [0x3c5230, 0x1c2a24, 0x5a4a52], dunes: 0, birds: false, decor: ['foire'] },
  montgolfieres: { name: 'Le Val des Ballons', note: 'Des montgolfières dans le ciel rose du matin.', sky: 'aube', ground: [0.06, 0.14, 0.035], rough: 1, tufts: true, line: 0xfff6f0, dust: [0.24, 0.28, 0.1], shell: 0x1a5a7a, trees: ['sapin', 'bouleau'], count: 1800, tw: 4, th: 13.6, chalets: true, lake: 0x243044, lakeR: 0.06, weather: null, envg: [0.09, 0.12, 0.05], land: [0x5a7a40, 0x304a28, 0x9a8a50], dunes: 0, decor: ['montgolfieres'] }
});

// ---------- les plantes, peintes sur une toile de 256 de large ----------
const semis = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const ovale = (g, x, y, rx, ry, a, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const courbe = (g, x0, y0, cx, cy, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); };
const petale = (g, x, y, a, len, wd, c) => ovale(g, x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2, len / 2, wd / 2, a, c);
// des branches qui se divisent
function ramure(g, x, y, a, len, w, n, rn, c) { const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len; courbe(g, x, y, (x + x2) / 2 + (rn() - 0.5) * 14, (y + y2) / 2, x2, y2, w, c); if (n > 0) for (let k = 0; k < 2; k++) ramure(g, x2, y2, a + (k ? -1 : 1) * (0.3 + rn() * 0.45), len * (0.68 + rn() * 0.12), w * 0.6, n - 1, rn, c); }
// un feuillage : beaucoup de petites feuilles dans une ellipse
function feuillage(g, x, y, rx, ry, n, cols, r, rn) { for (let k = 0; k < n; k++) { const a = rn() * 6.283, d = Math.sqrt(rn()); ovale(g, x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, r * (0.7 + rn() * 0.7), r * (0.45 + rn() * 0.4), rn() * 3, cols[rn() * cols.length | 0]); } }

function champignon(g, W, H, rn, [c1, c2, c3]) {
  g.fillStyle = '#ddd4ee'; g.beginPath(); g.moveTo(W / 2 - 28, H); g.quadraticCurveTo(W / 2 - 8, H * 0.7, W / 2 - 22, H * 0.42); g.lineTo(W / 2 + 22, H * 0.42); g.quadraticCurveTo(W / 2 + 14, H * 0.7, W / 2 + 32, H); g.fill();
  ovale(g, W / 2, H * 0.44, 114, H * 0.055, 0, c3); for (let k = -13; k <= 13; k++) courbe(g, W / 2, H * 0.4, W / 2 + k * 5, H * 0.44, W / 2 + k * 8.4, H * 0.465, 1.6, 'rgba(24,10,48,.55)');
  for (const [dx, dy, rx, ry, c] of [[0, 0.43, 124, 0.3, c1], [-22, 0.37, 84, 0.2, c2]]) { g.fillStyle = c; g.beginPath(); g.ellipse(W / 2 + dx, H * dy, rx, H * ry, 0, Math.PI, 0); g.fill(); }
  for (let k = 0; k < 30; k++) { const a = Math.PI + rn() * Math.PI, d = Math.sqrt(rn()) * 0.86; ovale(g, W / 2 + Math.cos(a) * d * 118, H * 0.415 + Math.sin(a) * d * H * 0.28, 4 + rn() * 9, 3 + rn() * 6, 0, '#fff6ff'); }
  g.fillStyle = '#d2c9e4'; g.fillRect(W / 2 + 56, H * 0.82, 13, H * 0.18); g.fillStyle = c1; g.beginPath(); g.ellipse(W / 2 + 62, H * 0.83, 36, H * 0.09, 0, Math.PI, 0); g.fill();
}
function branchesDeCorail(g, W, H, rn, c) {
  const br = (x, y, a, len, w, n) => { const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len, mx = (x + x2) / 2 + (rn() - 0.5) * 22, my = (y + y2) / 2; courbe(g, x, y, mx, my, x2, y2, w, c[0]); courbe(g, x - w * 0.18, y, mx - w * 0.18, my, x2 - w * 0.18, y2, w * 0.3, c[1]); if (n > 0) for (let k = 0; k < 2 + (rn() < 0.35); k++) br(x2, y2, a + (rn() - 0.5) * 1.5, len * (0.68 + rn() * 0.14), w * 0.68, n - 1); else ovale(g, x2, y2, w * 0.8, w * 0.8, 0, c[1]); };
  br(W / 2, H, 1.57, H * 0.24, 30, 3); br(W / 2 - 30, H, 2.2, H * 0.2, 22, 2); br(W / 2 + 32, H, 0.95, H * 0.2, 22, 2);
}

const PLANTES = {
  marguerite(g, W, H, rn) {
    const cx = W / 2 + 8, cy = H * 0.26;
    courbe(g, W / 2, H, W / 2 - 18, H * 0.62, cx, cy, 14, '#2f6a18'); courbe(g, W / 2, H, W / 2 - 20, H * 0.62, cx - 2, cy, 5, '#62a234');
    petale(g, W / 2 - 5, H * 0.74, -2.5, 100, 32, '#3d7f20'); petale(g, W / 2 - 4, H * 0.6, -0.55, 92, 28, '#4c9028');
    for (let k = 0; k < 24; k++) petale(g, cx, cy, k / 24 * 6.283, 108 + rn() * 8, 27, k % 2 ? '#fffdf4' : '#e8e2d0');
    ovale(g, cx, cy, 40, 37, 0, '#e08f06'); ovale(g, cx, cy - 4, 34, 29, 0, '#f8bd10'); for (let k = 0; k < 90; k++) { const a = rn() * 6.283, d = Math.sqrt(rn()) * 32; ovale(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 2.6, 2.6, 0, rn() < 0.5 ? '#c07204' : '#ffd84a'); }
  },
  coquelicot(g, W, H, rn) {
    const cx = W / 2 - 6, cy = H * 0.24;
    courbe(g, W / 2, H, W / 2 + 34, H * 0.6, cx, cy + 20, 10, '#3a6e1c'); for (let k = 0; k < 6; k++) petale(g, W / 2 + rn() * 12, H * (0.66 + k * 0.05), k % 2 ? -0.4 - rn() : -2.7 + rn(), 62, 15, '#47802a');
    for (const [dx, dy, rx, ry, c] of [[-46, -6, 64, 52, '#c2180f'], [46, -2, 64, 50, '#d4200e'], [0, -34, 74, 48, '#ec3616'], [0, 22, 72, 42, '#f4481a']]) ovale(g, cx + dx, cy + dy, rx, ry, 0, c);
    for (let k = 0; k < 36; k++) { const a = 3.14 + rn() * 3.14; courbe(g, cx, cy + 12, cx + Math.cos(a) * 34, cy + Math.sin(a) * 24, cx + Math.cos(a) * 66, cy + 10 + Math.sin(a) * 48, 1.3, 'rgba(120,8,8,.5)'); }
    ovale(g, cx, cy + 12, 24, 18, 0, '#1a1016'); for (let k = 0; k < 60; k++) { const a = rn() * 6.283, d = 18 + rn() * 16; ovale(g, cx + Math.cos(a) * d, cy + 12 + Math.sin(a) * d * 0.7, 2.6, 2.6, 0, '#2c1a2a'); }
  },
  tulipe(g, W, H) {
    const cx = W / 2, cy = H * 0.27;
    courbe(g, W / 2, H, W / 2 + 10, H * 0.6, cx, cy + 46, 15, '#37761f');
    for (const s of [-1, 1]) { g.fillStyle = s < 0 ? '#3f8526' : '#4e9832'; g.beginPath(); g.moveTo(W / 2 - 8 * s, H); g.quadraticCurveTo(W / 2 + s * 98, H * 0.74, W / 2 + s * 74, H * 0.42); g.quadraticCurveTo(W / 2 + s * 44, H * 0.72, W / 2 + 10 * s, H); g.fill(); }
    ovale(g, cx - 36, cy - 4, 34, 66, -0.2, '#a8105e'); ovale(g, cx + 36, cy - 4, 34, 66, 0.2, '#a8105e'); ovale(g, cx, cy + 4, 44, 72, 0, '#e0307e'); ovale(g, cx - 10, cy - 8, 15, 48, -0.1, '#ff74b0'); ovale(g, cx, cy + 52, 48, 24, 0, '#d22872');
  },
  herbes(g, W, H, rn) {
    for (let k = 0; k < 46; k++) { const x = W / 2 + (rn() - 0.5) * 92, h = H * (0.35 + rn() * 0.62), d = (rn() - 0.5) * 180, v = rn(); courbe(g, x, H, x + d * 0.15, H - h * 0.7, x + d * 0.5, H - h, 5 + rn() * 7, `rgb(${50 + v * 66 | 0},${108 + v * 86 | 0},${22 + v * 24 | 0})`); if (k % 7 === 0) for (let j = 0; j < 10; j++) ovale(g, x + d * 0.5 + (rn() - 0.5) * 9, H - h + j * 8, 4.5, 8, 0.2, '#d2c062'); }
  },
  erable(g, W, H, rn) {
    const bois = '#4a2c1a', cols = ['#b4281a', '#d8501a', '#ee7c1c', '#f6a022', '#94200f'];
    courbe(g, W / 2, H, W / 2 - 8, H * 0.76, W / 2, H * 0.52, 22, bois); for (const a of [2.15, 1.05, 1.6]) ramure(g, W / 2, H * 0.6, a, H * 0.14, 11, 2, rn, bois);
    feuillage(g, W / 2, H * 0.3, 112, H * 0.25, 1100, cols, 9, rn); feuillage(g, W / 2 - 54, H * 0.46, 54, H * 0.1, 220, cols, 8, rn); feuillage(g, W / 2 + 56, H * 0.43, 54, H * 0.1, 220, cols, 8, rn);
  },
  bouleau(g, W, H, rn) {
    courbe(g, W / 2, H, W / 2 + 6, H * 0.6, W / 2, H * 0.2, 16, '#ece8de');
    for (let k = 0; k < 28; k++) { g.fillStyle = '#2c2a26'; g.fillRect(W / 2 - 7 + rn() * 8, H * 0.26 + rn() * H * 0.72, 4 + rn() * 7, 2 + rn() * 3); }
    ramure(g, W / 2, H * 0.55, 2.2, H * 0.1, 6, 1, rn, '#c4beb0'); ramure(g, W / 2, H * 0.46, 0.95, H * 0.1, 6, 1, rn, '#c4beb0');
    feuillage(g, W / 2, H * 0.28, 74, H * 0.25, 660, ['#f0bc1c', '#e09e14', '#f8d444', '#c48a14'], 8, rn);
  },
  cerisier(g, W, H, rn) {
    const bois = '#3a2226', cols = ['#ffd6e6', '#ffb8d4', '#ff9ac2', '#ffeaf3', '#f07fae'];
    courbe(g, W / 2 + 6, H, W / 2 - 28, H * 0.78, W / 2, H * 0.56, 26, bois); for (const a of [2.35, 0.85, 1.65]) ramure(g, W / 2, H * 0.6, a, H * 0.16, 12, 2, rn, bois);
    for (const [x, y, rx, ry, n] of [[128, 0.3, 102, 0.17, 700], [62, 0.45, 56, 0.09, 240], [196, 0.42, 56, 0.09, 260], [120, 0.17, 68, 0.11, 260]]) feuillage(g, x, H * y, rx, H * ry, n, cols, 7.5, rn);
  },
  palmier(g, W, H, rn) {
    const tx = W / 2 + 22, ty = H * 0.27;
    courbe(g, W / 2 - 10, H, W / 2 - 34, H * 0.6, tx, ty, 22, '#72502a');
    for (let k = 1; k < 16; k++) { const t = k / 16, u = 1 - t, x = u * u * (W / 2 - 10) + 2 * u * t * (W / 2 - 34) + t * t * tx, y = u * u * H + 2 * u * t * H * 0.6 + t * t * ty; courbe(g, x - 11, y + 2, x, y + 7, x + 11, y, 3, '#4c3016'); }
    for (const [a, L] of [[-3.05, 118], [-2.55, 120], [-2, 92], [-1.5, 70], [-0.95, 86], [-0.45, 92], [0.05, 86], [3.6, 100], [0.6, 72]]) {
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.7 + 34, mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.8 - 30;
      courbe(g, tx, ty, mx, my, ex, ey, 6, '#2f7a2a');
      for (let j = 1; j < 17; j++) { const t = j / 17, u = 1 - t, x = u * u * tx + 2 * u * t * mx + t * t * ex, y = u * u * ty + 2 * u * t * my + t * t * ey, l = 34 * (1 - Math.abs(t - 0.45)); for (const s of [-1, 1]) courbe(g, x, y, x + Math.cos(a) * 6 + s * 4, y + l * 0.5, x + Math.cos(a) * 14 + s * 10, y + l, 5, s < 0 ? '#44a03a' : '#2c7628'); }
    }
    for (const [dx, dy] of [[-12, 10], [9, 14], [-2, 23]]) ovale(g, tx + dx, ty + dy, 12, 13, 0, '#6a4a18');
  },
  champBleu(g, W, H, rn) { champignon(g, W, H, rn, ['#1fa8d8', '#63e6ff', '#0e5c86']); },
  champRose(g, W, H, rn) { champignon(g, W, H, rn, ['#d8268c', '#ff72c0', '#7c1054']); },
  champVert(g, W, H, rn) { champignon(g, W, H, rn, ['#2cbc6c', '#8cffb0', '#136440']); },
  cristal(g, W, H) {
    const prisme = (x, h, w, a) => { g.save(); g.translate(x, H); g.rotate(a); const d = g.createLinearGradient(-w, 0, w, 0); d.addColorStop(0, '#4aa8e0'); d.addColorStop(0.45, '#e6faff'); d.addColorStop(0.55, '#96dcff'); d.addColorStop(1, '#2c6cb4'); g.fillStyle = d; g.beginPath(); g.moveTo(-w, 4); g.lineTo(-w, -h + w * 1.5); g.lineTo(0, -h); g.lineTo(w, -h + w * 1.5); g.lineTo(w, 4); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(0, -h); g.lineTo(0, 4); g.stroke(); g.restore(); };
    prisme(W / 2 - 58, H * 0.5, 22, -0.42); prisme(W / 2 + 60, H * 0.56, 24, 0.38); prisme(W / 2 - 24, H * 0.76, 27, -0.14); prisme(W / 2 + 28, H * 0.66, 23, 0.16); prisme(W / 2, H * 0.97, 32, 0.02); prisme(W / 2 + 82, H * 0.28, 14, 0.7); prisme(W / 2 - 84, H * 0.24, 13, -0.75);
  },
  corail(g, W, H, rn) { branchesDeCorail(g, W, H, rn, ['#f2522a', '#ffa070']); },
  corailRose(g, W, H, rn) { branchesDeCorail(g, W, H, rn, ['#c8328e', '#ff92d0']); },
  algue(g, W, H, rn) {
    for (let k = 0; k < 9; k++) { const x = 40 + rn() * 176, h = H * (0.5 + rn() * 0.48), ph = rn() * 6; g.strokeStyle = `hsl(${105 + rn() * 70},60%,${22 + rn() * 24}%)`; g.lineWidth = 9 + rn() * 11; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24, px = x + Math.sin(t * 7 + ph) * 20 * t, py = H - t * h; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
  },
  acacia(g, W, H, rn) {
    const bois = '#4a3018', cols = ['#5c7a1c', '#788e24', '#47661a', '#929e30'];
    courbe(g, W / 2, H, W / 2 - 6, H * 0.72, W / 2 - 4, H * 0.52, 16, bois);
    for (const [x, y] of [[-72, 0.3], [-20, 0.22], [42, 0.28], [84, 0.38]]) courbe(g, W / 2 - 4, H * 0.56, W / 2 + x * 0.3, H * 0.42, W / 2 + x, H * y, 7, bois);
    for (const [x, y, rx, ry, n] of [[-62, 0.27, 64, 0.13, 300], [-6, 0.18, 88, 0.14, 440], [56, 0.26, 68, 0.13, 300], [78, 0.4, 42, 0.08, 130]]) feuillage(g, W / 2 + x, H * y, rx, H * ry, n, cols, 5.5, rn);
  },
  bambou(g, W, H, rn) {
    for (let k = 0; k < 6; k++) {
      const x = 34 + k * 37 + rn() * 14, h = H * (0.68 + rn() * 0.3), lean = (rn() - 0.5) * 28, w = 11 + rn() * 8;
      courbe(g, x, H, x, H - h * 0.5, x + lean, H - h, w, ['#6c9a2c', '#8cb434', '#54822a'][k % 3]); courbe(g, x - w * 0.2, H, x - w * 0.2, H - h * 0.5, x + lean - w * 0.2, H - h, w * 0.26, '#bcd870');
      for (let y = H - 34; y > H - h; y -= 46 + rn() * 14) { const t = (H - y) / h, px = x + lean * t * t; g.fillStyle = '#3a581a'; g.fillRect(px - w / 2 - 1, y, w + 2, 3.5); if (t > 0.3) for (let j = 0; j < 3; j++) petale(g, px, y, (rn() < 0.5 ? -2.7 : -0.9) + rn() * 0.5, 34 + rn() * 28, 8, rn() < 0.5 ? '#78aa30' : '#5a8a28'); }
    }
  }
};

// ---------- les décors en volume ----------
const DU = new THREE.Object3D();
function pose(mesh, k, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) { DU.position.set(x, y, z); DU.rotation.set(0, ry, 0); DU.scale.set(sx, sy, sz); DU.updateMatrix(); mesh.setMatrixAt(k, DU.matrix); }
// un point autour du stade, hors de son emprise
function autour(rn, r0, r1) { for (;;) { const a = rn() * 6.283, r = r0 + (r1 - r0) * rn(), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 236 || Math.abs(z) > 268) return [x, z]; } }
function instances(stage, geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; stage.add(m); return m; }
const feux = (...c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });

const DECORS = {
  // colonnes et falaises : des troncs de cône bosselés, rayés comme des couches de roche
  rochers({ stage, terr, T, S, rn }) {
    const R = T.rocks, g = new THREE.CylinderGeometry(0.72, 1, 1, 11, 10); g.translate(0, 0.5, 0);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), cols = R.cols.map(c => lin(c));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.2 * Math.sin(a * 3 + y * 9) + 0.12 * Math.sin(a * 5 - y * 17);
      p.setXYZ(i, x * k, y, z * k);
      const c = cols[Math.floor(y * R.bands + 0.35 * Math.sin(a * 2) + cols.length) % cols.length]; col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = instances(stage, g, S({ vertexColors: true, roughness: 1, flatShading: true }), R.n);
    for (let k = 0; k < R.n; k++) { const [x, z] = autour(rn, ...R.r), h = R.h[0] + (R.h[1] - R.h[0]) * Math.pow(rn(), 1.7), wd = h * (R.w[0] + (R.w[1] - R.w[0]) * rn()); pose(m, k, x, terr(x, z) - 2, z, rn() * 6, wd, h, wd); }
  },
  // un volcan au loin, ses coulées et son panache
  volcan({ stage, w, rn }) {
    const X = -90, Z = 640, tex = canvasTex(1024, 256, g => {
      g.fillStyle = '#241512'; g.fillRect(0, 0, 1024, 256); for (let k = 0; k < 4000; k++) ovale(g, rn() * 1024, rn() * 256, 2 + rn() * 7, 1 + rn() * 4, rn() * 3, rn() < 0.5 ? '#160b09' : '#38211a');
      for (let k = 0; k < 16; k++) { let x = rn() * 1024, y = 0; const pts = [[x, y]], len = 70 + rn() * 200; while (y < len) { y += 8 + rn() * 12; x += (rn() - 0.5) * 18; pts.push([x, y]); } for (const [wd, c] of [[13, 'rgba(190,40,0,.55)'], [6, '#ff6a10'], [2, '#ffd060']]) { g.strokeStyle = c; g.lineWidth = wd; g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); } }
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(44, 260, 170, 48, 1, true), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) })); cone.position.set(X, 74, Z); stage.add(cone);
    const cratere = new THREE.Mesh(new THREE.CircleGeometry(43, 32), feux(5, 1.3, 0.16)); cratere.rotation.x = -Math.PI / 2; cratere.position.set(X, 156, Z); stage.add(cratere);
    const bouffee = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(132,92,84,.95)'); r.addColorStop(1, 'rgba(60,40,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    const fumee = []; for (let k = 0; k < 14; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bouffee, transparent: true, depthWrite: false })); stage.add(s); fumee.push(s); }
    w.anim.push(t => fumee.forEach((s, k) => { const f = (t * 0.028 + k / 14) % 1; s.position.set(X + f * 170 + Math.sin(k * 7 + t * 0.2) * 10, 170 + f * 240, Z - f * 40); s.scale.setScalar(70 + f * 200); s.material.opacity = Math.min(1, f * 6) * (1 - f) * 0.8; }));
  },
  // les tours d'une grande ville : des fenêtres allumées au hasard, calculées à partir de la position
  ville({ stage, w, rn }) {
    const boite = new THREE.BoxGeometry(1, 1, 1); boite.translate(0, 0.5, 0);
    const mur = new THREE.MeshBasicMaterial();
    mur.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vW,vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vN=normal;');
      s.fragmentShader = 'varying vec3 vW,vN;\n' + s.fragmentShader.replace('#include <tonemapping_fragment>', `
        if(abs(vN.y)<.5){vec2 q=vec2((abs(vN.x)>.5?vW.z:vW.x)/3.4,vW.y/4.4),c=floor(q),f=fract(q);
          float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453),win=step(.2,f.x)*step(f.x,.8)*step(.28,f.y)*step(f.y,.78);
          gl_FragColor.rgb+=win*(h>.74?vec3(1.7,1.2,.6):h>.62?vec3(.55,1.15,1.9):h>.58?vec3(1.9,.45,1.35):vec3(.012,.016,.035));}
        #include <tonemapping_fragment>`);
    };
    const N = 230, tours = instances(stage, boite, mur, N), teintes = [0x14162a, 0x1c1834, 0x101c2e, 0x241a30].map(c => lin(c)), sommets = [];
    for (let k = 0; k < N; k++) {
      const [x, z] = autour(rn, 270, 640), r = Math.hypot(x, z), h = 22 + rn() * rn() * 150 * smooth(250, 520, r), lx = 14 + rn() * 18, lz = 14 + rn() * 18;
      pose(tours, k, x, -4, z, 0, lx, h, lz); tours.setColorAt(k, teintes[k % teintes.length]);
      if (rn() < 0.3) sommets.push([x, h - 5.5, z, lx, lz]);
    }
    const neon = instances(stage, boite, new THREE.MeshBasicMaterial(), Math.max(1, sommets.length)), cols = [[2.8, 0.35, 1.7], [0.3, 2, 2.8], [2.8, 1.6, 0.3], [1.2, 0.6, 3]].map(c => new THREE.Color(...c));
    neon.count = sommets.length; sommets.forEach(([x, y, z, lx, lz], k) => { pose(neon, k, x, y, z, 0, lx + 0.8, 1.6, lz + 0.8); neon.setColorAt(k, cols[k % cols.length]); });
    // balises rouges clignotantes sur les plus hautes
    const hautes = sommets.filter(s => s[1] > 80), balise = feux(5, 0.2, 0.2), pts = instances(stage, new THREE.SphereGeometry(1.4, 8, 6), balise, Math.max(1, hautes.length));
    pts.count = hautes.length; hautes.forEach(([x, y, z], k) => pose(pts, k, x, y + 10, z));
    w.anim.push(t => { pts.visible = t % 1.6 < 0.9; });
  },
  // le pont métallique d'une station, ses modules et ses mâts
  station({ stage, S, w, rn }) {
    const tole = canvasTex(512, 512, g => {
      g.fillStyle = '#2a3040'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 70; k++) { g.fillStyle = `rgb(${34 + rn() * 30 | 0},${40 + rn() * 32 | 0},${56 + rn() * 36 | 0})`; g.fillRect(rn() * 512 | 0, rn() * 512 | 0, 30 + rn() * 110 | 0, 24 + rn() * 90 | 0); }
      g.strokeStyle = '#121622'; g.lineWidth = 3; for (let i = 0; i <= 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
      for (let k = 0; k < 36; k++) { g.fillStyle = k % 5 ? '#4be8ff' : '#ffb03a'; g.fillRect(rn() * 500 | 0, rn() * 500 | 0, 12, 3); }
    }, true);
    tole.repeat.set(11, 11);
    const pont = new THREE.Mesh(new THREE.CircleGeometry(350, 72), S({ map: tole, roughness: 0.5, metalness: 0.55 })); pont.rotation.x = -Math.PI / 2; pont.position.y = -2.4; stage.add(pont);
    const acier = S({ color: lin(0x8a93aa), roughness: 0.4, metalness: 0.7 });
    for (const [r, y, tube, c] of [[350, -2.4, 2.4, [0.2, 1.7, 2.6]], [306, -1.6, 0.6, [2.6, 1.2, 0.2]]]) { const a = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 160), feux(...c)); a.rotation.x = Math.PI / 2; a.position.y = y; stage.add(a); }
    const jupe = new THREE.Mesh(new THREE.CylinderGeometry(348, 240, 40, 72, 1, true), acier); jupe.position.y = -23; stage.add(jupe);
    const modules = instances(stage, new THREE.CylinderGeometry(1, 1, 1, 14), acier, 20), boules = instances(stage, new THREE.SphereGeometry(1, 16, 10), acier, 20), mats = instances(stage, new THREE.CylinderGeometry(0.6, 1.2, 1, 8), acier, 20), balises = instances(stage, new THREE.SphereGeometry(2, 10, 8), new THREE.MeshBasicMaterial(), 20);
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * 6.283 + 0.12, x = Math.cos(a) * 326, z = Math.sin(a) * 326, h = 14 + rn() * 34, wd = 7 + rn() * 9;
      pose(modules, k, x, h / 2 - 2.4, z, 0, wd, h, wd); pose(boules, k, x, h - 2.4, z, 0, wd);
      const mx = Math.cos(a + 0.16) * 300, mz = Math.sin(a + 0.16) * 300, mh = 30 + rn() * 50; pose(mats, k, mx, mh / 2 - 2.4, mz, 0, 1, mh, 1); pose(balises, k, mx, mh - 1, mz);
      balises.setColorAt(k, new THREE.Color(...(k % 2 ? [4, 0.4, 0.3] : [0.4, 3, 1.2])));
    }
    w.anim.push(t => { balises.visible = t % 2 < 1.4; });
  },
  asteroides({ stage, S, w, rn }) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.35 * Math.sin(x * 7 + y * 3) * Math.cos(z * 5 - x * 2); p.setXYZ(i, x * k, y * k, z * k); }
    g.computeVertexNormals();
    const champ = new THREE.Group(); stage.add(champ);
    const m = instances(champ, g, S({ color: lin(0x6a625c), roughness: 1, flatShading: true }), 90);
    for (let k = 0; k < 90; k++) { const a = rn() * 6.283, r = 460 + rn() * 340, s = 3 + rn() * rn() * 24; DU.position.set(Math.cos(a) * r, 10 + rn() * 190, Math.sin(a) * r); DU.rotation.set(rn() * 6, rn() * 6, rn() * 6); DU.scale.set(s, s * (0.6 + rn() * 0.5), s); DU.updateMatrix(); m.setMatrixAt(k, DU.matrix); }
    w.anim.push(t => { champ.rotation.y = t * 0.006; });
  },
  // des voiliers sur le lagon
  voiliers({ stage, S, w, rn }) {
    const coque = new THREE.CylinderGeometry(1, 0.6, 1, 12); coque.scale(8, 2.4, 2.8); const mat = new THREE.CylinderGeometry(0.25, 0.25, 20, 6); mat.translate(0, 10, 0);
    const voile = new THREE.Shape(); voile.moveTo(0.4, 3); voile.lineTo(9, 3); voile.lineTo(0.4, 20); const foc = new THREE.Shape(); foc.moveTo(-0.4, 3); foc.lineTo(-7, 3); foc.lineTo(-0.4, 16);
    const toile = S({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), bois = S({ color: lin(0x6a3a1c), roughness: 0.8 }), blanc = S({ color: lin(0xf2eee4), roughness: 0.5 });
    const n = 9, parts = [instances(stage, coque, blanc, n), instances(stage, mat, bois, n), instances(stage, new THREE.ShapeGeometry(voile), toile, n), instances(stage, new THREE.ShapeGeometry(foc), toile, n)];
    const places = []; for (let k = 0; k < n; k++) { const a = (k < 6 ? (k % 2 ? 1 : -1) * Math.PI / 2 + (rn() - 0.5) * 1.3 : rn() * 6.283), r = 330 + rn() * 260; places.push([Math.cos(a) * r, Math.sin(a) * r, rn() * 6.283, 0.9 + rn() * 0.7]); const c = lin([0xf2ead8, 0xff6a3a, 0x3ac8d8, 0xf2ead8, 0xffc23a][k % 5]); parts[2].setColorAt(k, c); parts[3].setColorAt(k, c); }
    w.anim.push(t => { places.forEach(([x, z, r, s], k) => { const y = -3.4 + Math.sin(t * 0.8 + k) * 0.35; for (const m of parts) pose(m, k, x, y, z, r, s); }); for (const m of parts) m.instanceMatrix.needsUpdate = true; });
  },
  // des bancs de poissons qui tournent autour du stade
  poissons({ stage, w, rn }) {
    const corps = new THREE.SphereGeometry(1, 10, 8); corps.scale(1.9, 0.8, 0.42);
    const queue = new THREE.Shape(); queue.moveTo(-1.5, 0); queue.lineTo(-2.9, 0.85); queue.lineTo(-2.5, 0); queue.lineTo(-2.9, -0.85);
    const peau = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), N = 210;
    const a = instances(stage, corps, peau, N), b = instances(stage, new THREE.ShapeGeometry(queue), peau, N);
    const bancs = Array.from({ length: 7 }, (_, i) => ({ r: 215 + rn() * 165, y: 22 + rn() * 56, ph: rn() * 6.283, v: (i % 2 ? -1 : 1) * (0.035 + rn() * 0.035) }));
    const teintes = [0xffb02a, 0x4ad8ff, 0xff5a8a, 0xd8f04a, 0xc08aff, 0xffffff, 0xff7a2a].map(c => lin(c, 1.5));
    const F = Array.from({ length: N }, (_, k) => ({ b: bancs[k % 7], d: (rn() - 0.5) * 34, h: (rn() - 0.5) * 13, q: (rn() - 0.5) * 0.24, s: 1.5 + rn() * 1.7 }));
    F.forEach((f, k) => { a.setColorAt(k, teintes[k % 7]); b.setColorAt(k, teintes[k % 7]); });
    w.anim.push(t => {
      F.forEach((f, k) => { const g = f.b, an = g.ph + t * g.v + f.q, r = g.r + f.d, x = Math.cos(an) * r, z = Math.sin(an) * r, y = g.y + f.h + Math.sin(t * 1.3 + k) * 0.6, cap = Math.atan2(-Math.cos(an) * Math.sign(g.v), -Math.sin(an) * Math.sign(g.v)) + Math.sin(t * 7 + k) * 0.12; pose(a, k, x, y, z, cap, f.s); pose(b, k, x, y, z, cap + Math.sin(t * 9 + k) * 0.1, f.s); });
      a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
    });
  },
  // des lanternes rouges tout autour de la pelouse voisine
  lanternes({ stage, terr, S }) {
    const bois = S({ color: lin(0x3a1c10), roughness: 0.9 }), pied = new THREE.CylinderGeometry(0.45, 0.6, 1, 8), lampe = new THREE.SphereGeometry(2.1, 12, 10); lampe.scale(1, 1.25, 1);
    const toit = new THREE.ConeGeometry(2.6, 1.6, 10), n = 72, a = instances(stage, pied, bois, n), b = instances(stage, lampe, feux(3.4, 0.55, 0.12), n), c = instances(stage, toit, bois, n);
    for (let k = 0; k < n; k++) { const an = k / n * 6.283, x = Math.cos(an) * 250, z = Math.sin(an) * 292, y = Math.max(terr(x, z), -2.5), h = 14 + (k % 3) * 3; pose(a, k, x, y + h / 2, z, 0, 1, h, 1); pose(b, k, x, y + h + 2.2, z); pose(c, k, x, y + h + 5.6, z); }
  },
  // la fête : grande roue, guirlandes, chapiteaux et ballons qui s'envolent
  foire({ stage, terr, S, w, rn }) {
    const R = 66, C = new V3(-74, 80, 348), roue = new THREE.Group(); roue.position.copy(C); stage.add(roue);
    const acier = S({ color: lin(0xc8d0e8), roughness: 0.4, metalness: 0.5 }), teintes = [[3, 0.5, 1.1], [0.5, 2.2, 3], [3, 2, 0.45]].map(c => new THREE.Color(...c));
    for (const dz of [-4, 4]) { for (const [r, t] of [[R, 1], [R * 0.62, 0.6]]) { const a = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 80), acier); a.position.z = dz; roue.add(a); } for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(R * 2, 0.6, 0.6), acier); b.rotation.z = k / 8 * Math.PI; b.position.z = dz; roue.add(b); } }
    const nA = 192, amp = instances(roue, new THREE.SphereGeometry(1.25, 8, 6), new THREE.MeshBasicMaterial(), nA);
    for (let k = 0; k < nA; k++) { const front = k % 2 ? 1 : -1, a = (k >> 1) / 96 * 6.283, rayon = (k >> 1) % 3 ? R : R * 0.62; pose(amp, k, Math.cos(a) * rayon, Math.sin(a) * rayon, front * 5); amp.setColorAt(k, teintes[(k >> 3) % 3]); }
    const nac = instances(stage, new THREE.BoxGeometry(8, 6, 6), S({ color: 0xffffff, roughness: 0.5, emissive: new THREE.Color(0.12, 0.06, 0.1) }), 16);
    for (let k = 0; k < 16; k++) nac.setColorAt(k, lin([0xe8404a, 0xf6b020, 0x2ab0d8, 0x8a4ad8][k % 4]));
    for (const s of [-1, 1]) for (const dz of [-7, 7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, Math.hypot(34, C.y + 4), 8), acier); p.position.set(C.x + s * 17, (C.y - 4) / 2, C.z + dz); p.rotation.z = s * Math.atan2(34, C.y + 4); stage.add(p); }
    // guirlandes d'ampoules tendues de poteau en poteau
    const P = 44, B = 15, poteau = instances(stage, new THREE.CylinderGeometry(0.4, 0.5, 1, 6), acier, P), guir = instances(stage, new THREE.SphereGeometry(0.8, 6, 5), new THREE.MeshBasicMaterial(), P * B);
    const at = k => { const a = k / P * 6.283; return [Math.cos(a) * 246, Math.sin(a) * 288]; };
    for (let k = 0; k < P; k++) {
      const [x0, z0] = at(k), [x1, z1] = at(k + 1); pose(poteau, k, x0, 9, z0, 0, 1, 24, 1);
      for (let j = 0; j < B; j++) { const t = (j + 0.5) / B, i = k * B + j; pose(guir, i, x0 + (x1 - x0) * t, 21 - Math.sin(t * Math.PI) * 6, z0 + (z1 - z0) * t); guir.setColorAt(i, teintes[i % 3]); }
    }
    // chapiteaux rayés
    const rayures = canvasTex(256, 64, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f4ead8' : '#c8283c'; g.fillRect(i * 16, 0, 16, 64); } }), bache = S({ map: rayures, roughness: 0.8, emissive: new THREE.Color(0.16, 0.07, 0.05) });
    const murs = instances(stage, new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), bache, 14), toits = instances(stage, new THREE.ConeGeometry(1.12, 1, 16, 1, true), bache, 14);
    for (let k = 0; k < 14; k++) { const [x, z] = autour(rn, 280, 420), y = Math.max(terr(x, z), -2.5), s = 11 + rn() * 9; pose(murs, k, x, y + s * 0.3, z, 0, s, s * 0.6, s); pose(toits, k, x, y + s * 0.6 + s * 0.4, z, 0, s, s * 0.8, s); }
    // des ballons qui montent
    const n = 90, bal = instances(stage, new THREE.SphereGeometry(2.2, 12, 10), new THREE.MeshLambertMaterial({ emissive: new THREE.Color(0.08, 0.04, 0.07) }), n), places = [];
    for (let k = 0; k < n; k++) { const [x, z] = autour(rn, 250, 430); places.push([x, z, rn(), 0.7 + rn() * 0.7]); bal.setColorAt(k, lin([0xff3a5a, 0xffc22a, 0x2ac8ff, 0x7aff5a, 0xd05aff][k % 5])); }
    const du = new THREE.Object3D();
    w.anim.push(t => {
      roue.rotation.z = t * 0.07;
      for (let k = 0; k < 16; k++) { const a = t * 0.07 + k / 16 * 6.283; pose(nac, k, C.x + Math.cos(a) * R, C.y + Math.sin(a) * R - 4.5, C.z); }
      nac.instanceMatrix.needsUpdate = true;
      places.forEach(([x, z, ph, v], k) => { const f = (ph + t * 0.018 * v) % 1; du.position.set(x + Math.sin(t * 0.5 + k) * 4 + f * 40, f * 150, z); du.scale.set(v, v * 1.25, v); du.updateMatrix(); bal.setMatrixAt(k, du.matrix); }); bal.instanceMatrix.needsUpdate = true;
    });
  },
  // des montgolfières rayées qui flottent dans le ciel
  montgolfieres({ stage, S, w, rn }) {
    const profil = [[0.14, -1], [0.3, -0.9], [0.58, -0.62], [0.86, -0.2], [1, 0.22], [0.95, 0.58], [0.72, 0.87], [0.4, 1.02], [0.01, 1.08]].map(p => new THREE.Vector2(...p));
    // chaque fuseau a sa couleur : les faces ne partagent plus leurs sommets, mais gardent les normales lisses du tour
    const g = new THREE.LatheGeometry(profil, 24).toNonIndexed();
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, v = (Math.floor((Math.atan2(z, x) / 6.283 + 0.5) * 12) % 2) ? 1 : 0.28, band = Math.abs(y - 0.2) < 0.13 ? 1.6 : 1; for (let j = 0; j < 3; j++) col.set([v * band, v * band, v * band], (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const n = 18, envel = instances(stage, g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: new THREE.Color(0.14, 0.08, 0.1) }), n);
    const panier = instances(stage, new THREE.BoxGeometry(0.3, 0.24, 0.3), S({ color: lin(0x7a4a20), roughness: 0.9 }), n), flamme = instances(stage, new THREE.SphereGeometry(0.08, 8, 6), feux(5, 2.4, 0.5), n);
    const places = []; for (let k = 0; k < n; k++) { const enface = k < 8, a = enface ? (k % 2 ? 1 : -1) * Math.PI / 2 + (rn() - 0.5) * 1.1 : rn() * 6.283, r = 300 + rn() * 300; places.push([Math.cos(a) * r, 55 + rn() * 130, Math.sin(a) * r, 13 + rn() * 14]); envel.setColorAt(k, lin([0xe8303c, 0xf6a81c, 0x1c9ad0, 0x6a3ac0, 0x2aa850, 0xe84a9a][k % 6], 1.8)); }
    w.anim.push(t => {
      places.forEach(([x, y, z, s], k) => { const yy = y + Math.sin(t * 0.22 + k * 1.7) * 4, xx = x + Math.sin(t * 0.05 + k) * 12; pose(envel, k, xx, yy, z, k + t * 0.02, s); pose(panier, k, xx, yy - s * 1.45, z, 0, s); pose(flamme, k, xx, yy - s * 1.12, z, 0, s); });
      envel.instanceMatrix.needsUpdate = panier.instanceMatrix.needsUpdate = flamme.instanceMatrix.needsUpdate = true;
    });
  }
};
