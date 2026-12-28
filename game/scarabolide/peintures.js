'use strict';
// La peinture : couleurs d'équipe au choix, couleurs secondaires, finitions et dessins. Tout est créé pour Scarabolide.
// Les dessins sont tracés sur la texture de la carrosserie : x va de l'arrière (0) à l'avant (1024) ; dans side(), y va
// du milieu du capot (0) au bas de caisse (256), l'arête d'aile vers 128, et les deux flancs sont en miroir.

// couleur principale : chaque équipe garde sa famille (rouges et roses d'un côté, jaunes et oranges de l'autre)
const PAINTS = [
  { grenat: { name: 'Grenat', c: '#ae0618' }, cerise: { name: 'Cerise', c: '#e3172f' }, carmin: { name: 'Carmin', c: '#7c0820' }, bordeaux: { name: 'Bordeaux', c: '#4d0815' }, rubis: { name: 'Rubis', c: '#d4104a' }, corail: { name: 'Corail', c: '#f2556a' }, framboise: { name: 'Framboise', c: '#c21e6b' }, rose: { name: 'Rose', c: '#ee5fa0' }, magenta: { name: 'Magenta', c: '#a80f8a' }, prune: { name: 'Prune', c: '#5e1048' } },
  { citrine: { name: 'Citrine', c: '#f2b705' }, soleil: { name: 'Soleil', c: '#ffd426' }, paille: { name: 'Paille', c: '#f0d77a' }, citron: { name: 'Citron', c: '#d8df16' }, or: { name: 'Or', c: '#c99a1a' }, miel: { name: 'Miel', c: '#de8c00' }, ambre: { name: 'Ambre', c: '#f57a06' }, tangerine: { name: 'Tangerine', c: '#f57200' }, cuivre: { name: 'Cuivre', c: '#b86b1e' }, bronze: { name: 'Bronze', c: '#8f6a1c' } }
];
// la couleur choisie par un joueur pour l'équipe où il se trouve
const paintOf = (look, team) => { const set = PAINTS[team] || PAINTS[0], k = look?.[team ? 'paintB' : 'paintA']; return parseInt((set[k] || Object.values(set)[0]).c.slice(1), 16); };

Object.assign(ACCENTS, {
  blanc: { name: 'Blanc', c: '#f4f6f8' }, argent: { name: 'Argent', c: '#aab2bd' }, gris: { name: 'Gris', c: '#6b717c' }, anthracite: { name: 'Anthracite', c: '#30343c' }, rouge: { name: 'Rouge', c: '#e5262f' }, rose: { name: 'Rose', c: '#ff5fa8' }, orange: { name: 'Orange', c: '#ff7a12' }, jaune: { name: 'Jaune', c: '#ffd416' }, anis: { name: 'Anis', c: '#b9ee1f' }, vert: { name: 'Vert', c: '#21b04b' }, sapin: { name: 'Sapin', c: '#0f5b3a' }, turquoise: { name: 'Turquoise', c: '#10c4c4' }, ciel: { name: 'Ciel', c: '#6cc6ff' }, cobalt: { name: 'Cobalt', c: '#0a3fa8' }, marine: { name: 'Marine', c: '#0e1e52' }, lilas: { name: 'Lilas', c: '#c3a2ff' }, cacao: { name: 'Cacao', c: '#5a3520' }, sable: { name: 'Sable', c: '#d9c08f' }
});

// couleur des jantes : « assorties » suit la couleur secondaire (sombres avec du noir, argent sinon)
const RIM_PAINTS = {
  auto: { name: 'Assorties', c: '#c9ccd2' }, argent: { name: 'Argent', c: '#dfe3ea' }, noir: { name: 'Noires', c: '#1b1c20' }, anthracite: { name: 'Anthracite', c: '#454a54' }, blanc: { name: 'Blanches', c: '#f2f3f5' }, or: { name: 'Or', c: '#e0ab22' }, bronze: { name: 'Bronze', c: '#9a6a30' }, rouge: { name: 'Rouges', c: '#d3182a' }, bleu: { name: 'Bleues', c: '#1f63d8' }, vert: { name: 'Vertes', c: '#18a04e' }, violet: { name: 'Violettes', c: '#7c3cf0' }, rose: { name: 'Roses', c: '#ff5aa6' }, secondaire: { name: 'Secondaire', c: '#8a94a6' }
};
const rimTone = (key, accent) => {
  const p = RIM_PAINTS[key];
  if (!p || key === 'auto') return [lin(accent === 'noir' ? 0x2a2b30 : 0xc9ccd2), 0.95, 0.26];
  if (key === 'secondaire') return [lin(ACCENTS[accent].c), 0.8, 0.3];
  return [lin(p.c), key === 'blanc' ? 0.35 : 0.9, key === 'noir' ? 0.32 : 0.26];
};

// la jante et ses grandes faces plates (« satin ») : la même teinte, mais moins miroir pour les faces
const rimTones = (key, accent) => { const rim = rimTone(key, accent); return { rim, satin: [rim[0], Math.min(rim[1], 0.55), 0.45] }; };

// finitions : métal, rugosité, vernis et rugosité du vernis
Object.assign(FINISH, { chrome: 'Chrome', satine: 'Satinée', nacre: 'Nacrée', paillettes: 'Pailletée' });
const FINISH_PBR = { vernis: [0.0, 0.42, 1, 0.04], metal: [0.72, 0.36, 1, 0.05], mat: [0.25, 0.55, 0.12, 0.5], chrome: [1, 0.09, 1, 0.02], satine: [0.5, 0.44, 0.3, 0.32], nacre: [0.38, 0.24, 1, 0.03], paillettes: [0.6, 0.34, 1, 0.03] };
const FINISH_FX = {
  // la nacre change de teinte sur les bords, là où le regard rase la carrosserie
  nacre: s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.5);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.gbr*1.25+vec3(.09,.07,.17),clamp(f*.9+.06,0.,1.));}'); },
  // les paillettes s'allument une à une quand l'angle de vue change
  paillettes: s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec2 q=floor(vUv*vec2(700.,350.));float h=fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);vec3 V=normalize(vViewPosition);float tw=fract(h*91.7+dot(V.xy,vec2(9.,13.))+V.z*7.);totalEmissiveRadiance+=step(.9,h)*smoothstep(.62,1.,tw)*(diffuseColor.rgb*1.4+vec3(.22));}'); }
};

// ---------- dessins ----------
const seeded = key => { let s = 7; for (const c of key) s = (s * 131 + c.charCodeAt(0)) % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const tint = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const star = (g, x, y, r, a = 0) => { poly(g, Array.from({ length: 10 }, (_, k) => { const t = a + k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.44 : r; return [x + Math.cos(t) * q, y + Math.sin(t) * q]; })); g.fill(); };
// une tache aux bords souples
const blot = (g, r, x, y, R) => { const P = Array.from({ length: 9 }, (_, k) => { const a = k / 9 * 6.2832, q = R * (0.6 + r() * 0.7); return [x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q * 0.8]; }); g.beginPath(); for (let k = 0; k <= 9; k++) { const a = P[k % 9], b = P[(k + 1) % 9], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; k ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo(m[0], m[1]); } g.fill(); };

// chaque entrée : [nom, dessin(g, { c, X, acc, base, side, r })]
const DECOS = {
  flammes: ['Flammes', (g, { side, acc }) => side(() => {
    const tongue = (y, len, h, bend) => { g.beginPath(); g.moveTo(1040, y - h); g.bezierCurveTo(920, y - h * 1.3, 1040 - len * 0.5, y - h * 0.1 + bend, 1040 - len, y + bend); g.bezierCurveTo(1040 - len * 0.6, y + h * 0.3 + bend * 0.5, 940, y + h, 1040, y + h); g.fill(); };
    g.fillStyle = acc; for (const [y, len, h, b] of [[40, 340, 22, -10], [96, 520, 30, 10], [152, 720, 36, -14], [206, 560, 28, 12], [244, 330, 18, -4]]) tongue(y, len, h, b);
    g.fillRect(968, 0, 72, 256);
    g.fillStyle = 'rgba(255,255,255,.55)'; for (const [y, len, h, b] of [[96, 300, 11, 6], [152, 430, 14, -8], [206, 320, 10, 7]]) tongue(y, len, h, b);
  })],
  damier: ['Damier', (g, { side, acc }) => side(() => {
    g.fillStyle = acc; const s = 32;
    for (let i = 0; i * s < 640; i++) for (let j = 0; j * s < 256; j++) if ((i + j) % 2 === 0) { const d = s * Math.sqrt(clamp(1.25 - i * s / 500, 0, 1)); if (d > 2) g.fillRect(i * s + (s - d) / 2, j * s + (s - d) / 2, d, d); }
  })],
  chevrons: ['Chevrons', (g, { side, acc }) => side(() => {
    for (const [x, w, a] of [[300, 46, 1], [420, 30, 0.8], [516, 16, 0.6]]) { g.globalAlpha = a; g.fillStyle = acc; poly(g, [[x, 0], [x + w, 0], [x - 80 + w, 132], [x + 40 + w, 256], [x + 40, 256], [x - 80, 132]]); g.fill(); }
    g.globalAlpha = 1;
  })],
  eclairs: ['Éclairs', (g, { side, acc }) => side(() => {
    const bolt = (pts, w, style) => { g.strokeStyle = style; g.lineWidth = w; g.lineJoin = 'miter'; g.miterLimit = 6; g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); };
    for (const pts of [[[1030, 150], [760, 196], [800, 168], [520, 214], [560, 186], [290, 232], [330, 208], [-10, 236]], [[900, 40], [700, 74], [734, 52], [520, 92], [548, 70], [300, 112]]]) { bolt(pts, 26, acc); bolt(pts, 7, 'rgba(255,255,255,.92)'); }
  })],
  vagues: ['Vagues', (g, { side, acc }) => side(() => {
    g.fillStyle = acc;
    for (const [y, a, ph, al] of [[132, 17, 0, 0.35], [168, 19, 2.1, 0.62], [204, 15, 4.2, 1]]) { g.globalAlpha = al; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + a * Math.sin(x / 68 + ph)); g.lineTo(1024, 256); g.fill(); }
    g.globalAlpha = 1;
  })],
  ecailles: ['Écailles', (g, { side, acc }) => side(() => {
    g.strokeStyle = acc; g.lineWidth = 6;
    for (let j = 0; j <= 12; j++) for (let i = 0; i < 28; i++) { const x = i * 32 + (j & 1 ? 16 : 0), y = j * 22, k = clamp(1.3 - x / 640, 0, 1); if (k <= 0) continue; g.globalAlpha = k; g.beginPath(); g.arc(x, y, 19, -Math.PI / 2, Math.PI / 2); g.stroke(); }
    g.globalAlpha = 1;
  })],
  tigre: ['Tigre', (g, { side, acc, r }) => side(() => {
    g.fillStyle = acc;
    for (let x = 140; x < 900; x += 64 + r() * 30) {
      const w = 13 + r() * 16, len = 100 + r() * 120, tilt = 30 + r() * 50;
      g.beginPath(); g.moveTo(x - w, 0); g.quadraticCurveTo(x - w * 0.2 - tilt * 0.2, len * 0.55, x - tilt, len); g.quadraticCurveTo(x + w * 0.4 - tilt * 0.2, len * 0.45, x + w, 0); g.fill();
      const x2 = x + 32, h = 70 + r() * 90; g.beginPath(); g.moveTo(x2 - w * 0.7, 258); g.quadraticCurveTo(x2 - 4, 256 - h * 0.6, x2 + tilt * 0.5, 256 - h); g.quadraticCurveTo(x2 + 12, 256 - h * 0.4, x2 + w * 0.7, 258); g.fill();
    }
  })],
  camouflage: ['Camouflage', (g, { side, acc, base, r }) => side(() => {
    const tones = [acc, tint(base, 0.5), tint(base, 1.3)];
    for (let k = 0; k < 84; k++) { g.fillStyle = tones[k % 3]; blot(g, r, r() * 1040 - 8, r() * 256, 18 + r() * 30); }
  })],
  trame: ['Trame', (g, { side, acc }) => side(() => {
    g.fillStyle = acc;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 13; j++) { const x = i * 24 + (j & 1 ? 12 : 0), y = j * 21, k = clamp(1.05 - x / 700, 0, 1); if (k > 0.03) disc(g, x, y, 14.5 * Math.sqrt(k)); }
  })],
  degrade: ['Dégradé', (g, { side, acc }) => side(() => {
    const q = g.createLinearGradient(60, 0, 820, 0), rgb = parseInt(acc.slice(1), 16), a = v => `rgba(${rgb >> 16},${rgb >> 8 & 255},${rgb & 255},${v})`;
    q.addColorStop(0, a(1)); q.addColorStop(0.45, a(0.72)); q.addColorStop(1, a(0)); g.fillStyle = q; g.fillRect(0, 0, 1024, 256);
  })],
  bicolore: ['Bicolore', (g, { X, side, acc }) => side(() => {
    g.fillStyle = acc; poly(g, [[0, 118], [X(0.1), 150], [1030, 168], [1030, 258], [0, 258]]); g.fill();
    g.strokeStyle = acc; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 100); g.lineTo(X(0.1), 132); g.lineTo(1030, 150); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 109); g.lineTo(X(0.1), 141); g.lineTo(1030, 159); g.stroke();
  })],
  etoiles: ['Étoiles', (g, { side, acc, r }) => side(() => {
    g.fillStyle = acc;
    for (const [x, y, R] of [[150, 70, 46], [250, 180, 34], [90, 200, 26], [360, 110, 24], [470, 204, 17], [520, 52, 15], [610, 150, 11], [720, 96, 8]]) star(g, x, y, R, r() - 0.5);
    for (let k = 0; k < 90; k++) { const x = r() * r() * 900, y = r() * 256; disc(g, x, y, 1.6 + r() * 3); }
  })],
  circuit: ['Circuit', (g, { side, acc, r }) => side(() => {
    g.strokeStyle = acc; g.fillStyle = acc; g.lineWidth = 4.5; g.lineJoin = 'round';
    for (let k = 0; k < 26; k++) {
      let x = r() * 120 - 40, y = 8 + k * 9.6; const pts = [[x, y]];
      for (let s = 0; s < 3; s++) { x += 50 + r() * 100; pts.push([x, y]); const d = (r() < 0.5 ? -1 : 1) * (10 + r() * 18); x += Math.abs(d); y = clamp(y + d, 4, 252); pts.push([x, y]); if (x > 700 + r() * 200) break; }
      g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); disc(g, x, y, 7.5);
    }
  })],
  facettes: ['Facettes', (g, { side, acc, base, r }) => side(() => {
    const nx = 14, ny = 5, P = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) P.push([i * 56 + (i && i < nx ? (r() - 0.5) * 40 : 0), j * 52 + (j && j < ny ? (r() - 0.5) * 36 : 0)]);
    const at = (i, j) => P[i * (ny + 1) + j];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const t of [[at(i, j), at(i + 1, j), at(i, j + 1)], [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]]) {
      const k = clamp(1 - (t[0][0] + t[1][0] + t[2][0]) / 3 / 720 + (r() - 0.5) * 0.6, 0, 1); if (k < 0.18) continue;
      g.fillStyle = k > 0.66 ? acc : k > 0.42 ? tint(acc, 0.66) : tint(base, 1.28); poly(g, t); g.fill();
    }
  })],
  eclaboussures: ['Éclaboussures', (g, { side, acc, r }) => side(() => {
    g.fillStyle = acc;
    for (const [x, y, R] of [[190, 90, 46], [130, 210, 34], [430, 196, 40], [520, 40, 24], [760, 190, 26], [330, 30, 20]]) {
      blot(g, r, x, y, R);
      for (let k = 0; k < 18; k++) { const a = r() * 6.28, d = R * (1.1 + r() * 1.3), s = 2 + r() * 8 * (1 - (d - R) / (R * 1.6)); disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, Math.max(1.5, s)); if (k % 6 === 0) { g.save(); g.lineWidth = s * 0.9; g.strokeStyle = acc; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.5); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8); g.stroke(); g.restore(); } }
    }
  })],
  abeille: ['Abeille', (g, { side, acc }) => side(() => {
    g.fillStyle = acc; g.fillRect(-10, 0, 40, 256);
    for (const x of [86, 236, 386]) { g.beginPath(); g.moveTo(x, -2); g.quadraticCurveTo(x + 66, 128, x, 258); g.lineTo(x + 80, 258); g.quadraticCurveTo(x + 146, 128, x + 80, -2); g.fill(); }
  })],
  coccinelle: ['Coccinelle', (g, { side, acc }) => side(() => {
    g.fillStyle = acc; g.fillRect(0, 0, 640, 7);
    for (const [x, y, R] of [[150, 68, 40], [378, 42, 28], [292, 172, 44], [118, 200, 25], [560, 98, 30], [520, 214, 22], [760, 44, 20]]) disc(g, x, y, R);
    g.beginPath(); g.ellipse(1010, 0, 110, 92, 0, 0, 7); g.fill();
  })],
  libellule: ['Libellule', (g, { side, acc }) => side(() => {
    const wing = (x0, y0, x1, y1, bulge) => {
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, up = [mx + nx * bulge, my + ny * bulge], dn = [mx - nx * bulge * 0.7, my - ny * bulge * 0.7];
      const path = () => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(up[0], up[1], x1, y1); g.quadraticCurveTo(dn[0], dn[1], x0, y0); };
      path(); g.fillStyle = acc; g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1; g.strokeStyle = acc; g.lineWidth = 6; g.stroke();
      g.save(); path(); g.clip(); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      for (let k = 1; k < 12; k++) { const t = k / 12, px = x0 + dx * t, py = y0 + dy * t; g.beginPath(); g.moveTo(px - dx * 0.07, py - dy * 0.07); g.lineTo(px + nx * bulge, py + ny * bulge); g.moveTo(px - dx * 0.07, py - dy * 0.07); g.lineTo(px - nx * bulge, py - ny * bulge); g.stroke(); }
      g.restore();
    };
    wing(860, 96, 90, 30, 96); wing(830, 164, 150, 224, -88);
  })],
  toile: ['Toile', (g, { side, acc }) => side(() => {
    g.strokeStyle = acc; g.lineWidth = 3.6; const cx = 930, cy = 210, A = Array.from({ length: 13 }, (_, k) => Math.PI * (0.72 + k * 0.078));
    for (const a of A) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 900, cy + Math.sin(a) * 900); g.stroke(); }
    for (let R = 60; R < 820; R += R < 300 ? 54 : 84) { g.beginPath(); A.forEach((a, k) => { const p = [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; if (!k) return g.moveTo(...p); const m = (a + A[k - 1]) / 2; g.quadraticCurveTo(cx + Math.cos(m) * R * 0.86, cy + Math.sin(m) * R * 0.86, ...p); }); g.stroke(); }
  })],
  griffes: ['Griffes', (g, { side, acc }) => side(() => {
    const claw = (x, y, len, w, tilt) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - len * 0.45, y + tilt * 0.3 - w, x - len, y + tilt); g.quadraticCurveTo(x - len * 0.4, y + tilt * 0.45 + w, x, y); g.fill(); };
    for (const [ox, oy, s] of [[640, 140, 1], [930, 18, 0.62]]) for (let k = 0; k < 4; k++) { const x = ox + k * 46 * s, y = oy + k * 9 * s; g.fillStyle = 'rgba(0,0,0,.4)'; claw(x + 4, y + 5, (330 - k * 18) * s, 17 * s, 96 * s); g.fillStyle = acc; claw(x, y, (330 - k * 18) * s, 15 * s, 96 * s); }
  })],
  pixels: ['Pixels', (g, { side, acc, base, r }) => side(() => {
    const s = 26;
    for (let i = 0; i < 30; i++) for (let j = 0; j < 10; j++) { const k = 1.15 - i * s / 560, v = r(); if (v > k) continue; g.fillStyle = v < k - 0.55 ? acc : v < k - 0.25 ? tint(acc, 0.7) : acc; const d = k > 0.6 ? s - 1.5 : s * 0.62; g.fillRect(i * s + (s - d) / 2, j * s + (s - d) / 2 - 2, d, d); }
    g.fillStyle = tint(base, 1.35); for (let n = 0; n < 24; n++) g.fillRect((r() * 16 | 0) * s + 5, (r() * 10 | 0) * s + 3, 10, 10);
  })],
  elytres: ['Élytres', (g, { side, acc }) => side(() => {
    g.fillStyle = acc; g.fillRect(0, 0, 690, 6); poly(g, [[690, 0], [752, 0], [690, 44]]); g.fill();
    g.strokeStyle = acc; g.lineWidth = 11; g.beginPath(); g.moveTo(690, 36); g.quadraticCurveTo(620, 172, 330, 188); g.quadraticCurveTo(90, 176, 0, 56); g.stroke();
    g.lineWidth = 3.4; for (const k of [0.28, 0.5, 0.72]) { g.beginPath(); g.moveTo(682, 36 * k + 4); g.quadraticCurveTo(620, 172 * k + 4, 330, 188 * k); g.quadraticCurveTo(100, 176 * k, 14, 56 * k); g.stroke(); }
    for (const [x, y] of [[180, 214], [300, 224], [420, 220]]) disc(g, x, y, 11);
  })],
  ondes: ['Ondes', (g, { side, acc }) => side(() => {
    g.strokeStyle = acc; let w = 30;
    for (let R = 120; R < 760; R += 66) { g.lineWidth = w; w = Math.max(4, w - 3); g.globalAlpha = clamp(1.25 - R / 900, 0, 1); g.beginPath(); g.arc(1040, 236, R, Math.PI * 0.9, Math.PI * 1.55); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = acc; disc(g, 1040, 236, 70);
  })],
  rayures: ['Rayures', (g, { side, acc }) => side(() => {
    g.fillStyle = acc; let w = 40;
    for (let x = 190; x < 560; x += w + 20) { poly(g, [[x, 258], [x + 150, -2], [x + 150 + w, -2], [x + w, 258]]); g.fill(); w = Math.max(9, w - 8); }
  })],
  marguerites: ['Marguerites', (g, { side, acc, r }) => side(() => {
    for (const [x, y, R] of [[140, 90, 46], [260, 196, 34], [86, 214, 24], [390, 66, 26], [470, 188, 20], [600, 110, 16], [210, 16, 20]]) {
      const a0 = r(); g.fillStyle = acc; for (let k = 0; k < 10; k++) { const a = a0 + k / 10 * 6.2832; g.beginPath(); g.ellipse(x + Math.cos(a) * R * 0.56, y + Math.sin(a) * R * 0.56, R * 0.48, R * 0.17, a, 0, 7); g.fill(); }
      g.fillStyle = '#ffc21a'; disc(g, x, y, R * 0.27);
    }
  })]
};
for (const [k, [name]] of Object.entries(DECOS)) LIVERY[k] = name;
