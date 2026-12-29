'use strict';
// Les bannières de joueur : de petites images dessinées par le code pour Scarabolide, montrées à côté du nom du buteur,
// à la présentation d'avant-match et au Garage. Le bord gauche reste calme pour que le nom s'y lise.

const { BANNERS, bannerURL } = (() => {
  const W = 384, H = 96, TAU = Math.PI * 2;
  // un hasard rejouable : la même bannière est dessinée pareil partout
  const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grad = (g, stops, x1 = 0, y1 = 0, x2 = W, y2 = 0) => { const l = g.createLinearGradient(x1, y1, x2, y2); stops.forEach((c, k) => l.addColorStop(k / (stops.length - 1), c)); return l; };
  const fill = (g, style) => { g.fillStyle = style; g.fillRect(0, 0, W, H); };
  const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const hexa = (g, x, y, r) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; g[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); };
  // une fleur à `n` pétales
  const flower = (g, x, y, r, n, petal, heart) => { for (let k = 0; k < n; k++) { const a = k * TAU / n; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = petal; g.beginPath(); g.ellipse(r * 0.62, 0, r * 0.55, r * 0.3, 0, 0, TAU); g.fill(); g.restore(); } disc(g, x, y, r * 0.3, heart); };

  const DRAW = {
    alveoles(g, rnd) {
      fill(g, grad(g, ['#2a1603', '#8a5200', '#e59f0c']));
      g.lineWidth = 2;
      for (let col = 0; col < 18; col++) for (let row = -1; row < 4; row++) {
        const x = 90 + col * 21, y = row * 24.2 + (col & 1 ? 12 : 0) + 10; hexa(g, x, y, 13);
        if (rnd() < 0.16) { g.fillStyle = 'rgba(255,208,70,' + (0.25 + rnd() * 0.5) + ')'; g.fill(); }
        g.strokeStyle = 'rgba(255,214,90,' + clamp((x - 90) / 260, 0.05, 0.8) + ')'; g.stroke();
      }
    },
    nuit(g, rnd) {
      fill(g, grad(g, ['#050a1c', '#111f4d', '#27407e']));
      for (let k = 0; k < 90; k++) disc(g, rnd() * W, rnd() * H, rnd() < 0.08 ? 2 : 0.9, 'rgba(255,255,255,' + (0.35 + rnd() * 0.65) + ')');
      disc(g, 322, 36, 22, '#f7eec2'); disc(g, 312, 30, 20, '#1b2d63');
    },
    flammes(g, rnd) {
      fill(g, grad(g, ['#140402', '#3a0a04', '#7a1505']));
      for (const [c, k, top] of [['#d63a06', 26, 70], ['#ff8a00', 20, 52], ['#ffd21f', 14, 34]]) for (let i = 0; i < k; i++) {
        const x = 70 + i * (320 / k) + rnd() * 12, h = top * (0.45 + rnd() * 0.55) * clamp((x - 40) / 220, 0.25, 1), w = 9 + rnd() * 10;
        g.fillStyle = c; g.beginPath(); g.moveTo(x - w, H); g.quadraticCurveTo(x - w * 0.4, H - h * 0.55, x + rnd() * 8 - 4, H - h); g.quadraticCurveTo(x + w * 0.9, H - h * 0.45, x + w, H); g.fill();
      }
    },
    prairie(g, rnd) {
      fill(g, grad(g, ['#2f6fb8', '#7cc0ea', '#cfeafc'], 0, 0, W, H));
      for (let k = 0; k < 260; k++) {
        const x = rnd() * W, h = (10 + rnd() * 30) * clamp(x / 180, 0.35, 1);
        g.strokeStyle = ['#2f7d1f', '#47a02c', '#6cc23a'][k % 3]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + rnd() * 6 - 3, H - h * 0.6, x + rnd() * 16 - 8, H - h); g.stroke();
      }
      for (const [x, y, r] of [[214, 56, 11], [262, 70, 9], [308, 46, 13], [356, 66, 10]]) flower(g, x, y, r, 10, '#ffffff', '#ffc400');
    },
    eclairs(g, rnd) {
      fill(g, grad(g, ['#0b0620', '#2a1260', '#4a1f9c']));
      for (let b = 0; b < 4; b++) {
        let x = 170 + b * 60 + rnd() * 20, y = 0; const pts = [[x, y]];
        while (y < H) { y += 14 + rnd() * 14; x += rnd() * 30 - 17; pts.push([x, Math.min(y, H)]); }
        for (const [w, c] of [[9, 'rgba(150,110,255,.35)'], [3, '#d9c8ff'], [1, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); pts.forEach(([px, py], k) => k ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
      }
    },
    vagues(g) {
      fill(g, grad(g, ['#04263f', '#075985', '#0aa6c9']));
      for (let k = 0; k < 7; k++) {
        g.fillStyle = 'rgba(' + [120 + k * 18, 220, 240].join() + ',' + (0.1 + k * 0.035) + ')';
        g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, 30 + k * 10 + Math.sin(x / (26 + k * 3) + k * 1.7) * (4 + (x / W) * 9)); g.lineTo(W, H); g.fill();
      }
    },
    damier(g) {
      fill(g, '#111216');
      for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) if ((i + j) & 1) { const x = 168 + i * 16 + j * 4, y = j * 16; poly(g, [[x, y], [x + 16, y], [x + 20, y + 16], [x + 4, y + 16]], 'rgba(244,246,248,' + clamp(0.15 + i / 12, 0, 1) + ')'); }
      poly(g, [[140, 0], [166, 0], [190, H], [164, H]], '#e5262f'); poly(g, [[118, 0], [130, 0], [154, H], [142, H]], '#e5262f');
    },
    libellule(g, rnd) {
      fill(g, grad(g, ['#032b2b', '#0a5a55', '#14a08c']));
      for (const [x, y, rx, ry, a] of [[292, 34, 86, 20, -0.22], [300, 68, 74, 16, 0.24]]) {
        g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(200,255,245,.18)'; g.strokeStyle = 'rgba(220,255,250,.8)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); g.stroke();
        g.lineWidth = 0.8; g.beginPath(); g.moveTo(-rx, 0); g.lineTo(rx, 0); for (let k = -rx + 8; k < rx; k += 9) { const h = ry * Math.sqrt(1 - (k / rx) ** 2); g.moveTo(k, 0); g.lineTo(k + 7, -h * (0.7 + rnd() * 0.3)); g.moveTo(k, 0); g.lineTo(k + 7, h * (0.7 + rnd() * 0.3)); } g.stroke(); g.restore();
      }
      disc(g, 206, 52, 9, '#e8fff9');
    },
    coccinelle(g) {
      fill(g, grad(g, ['#4d0309', '#b90f19', '#ef2b2f']));
      g.fillStyle = '#15060a'; g.fillRect(150, 45, W, 6);
      for (const [x, y, r] of [[196, 22, 11], [240, 70, 14], [290, 20, 15], [334, 74, 12], [368, 26, 10]]) disc(g, x, y, r, '#15060a');
    },
    abeille(g) {
      fill(g, grad(g, ['#f2a900', '#ffc816', '#ffe066']));
      for (let x = 170; x < W + 60; x += 56) poly(g, [[x, 0], [x + 28, 0], [x - 14, H], [x - 42, H]], '#1c1608');
    },
    toile(g) {
      fill(g, grad(g, ['#120a1e', '#2a1546', '#4b2a78']));
      const cx = 306, cy = 46; g.strokeStyle = 'rgba(235,230,255,.55)'; g.lineWidth = 1;
      const rays = 12; for (let k = 0; k < rays; k++) { const a = k * TAU / rays + 0.1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 130, cy + Math.sin(a) * 130); g.stroke(); }
      for (let r = 10; r < 110; r += 13) { g.beginPath(); for (let k = 0; k <= rays; k++) { const a = k * TAU / rays + 0.1, m = (k - 0.5) * TAU / rays + 0.1; k ? g.quadraticCurveTo(cx + Math.cos(m) * r * 0.82, cy + Math.sin(m) * r * 0.82, cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); }
      disc(g, 340, 68, 7, '#0c0712');
    },
    montagnes(g) {
      fill(g, grad(g, ['#2b1c52', '#b4466b', '#ff9b4a', '#ffd27a'], 0, 0, 0, H));
      disc(g, 292, 56, 22, '#fff1bd');
      poly(g, [[0, H], [0, 74], [70, 50], [130, 72], [196, 30], [254, 68], [316, 40], [384, 78], [384, H]], '#4a2654');
      poly(g, [[0, H], [0, 88], [96, 66], [176, 86], [244, 58], [330, 88], [384, 70], [384, H]], '#1d1030');
    },
    galaxie(g, rnd) {
      fill(g, '#06040f');
      for (let k = 0; k < 900; k++) {
        const t = rnd(), arm = (k & 1) * Math.PI, a = arm + t * 6.4, r = t * 110 + rnd() * 9, x = 276 + Math.cos(a) * r * 1.25, y = 48 + Math.sin(a) * r * 0.42;
        disc(g, x, y, rnd() * 1.4 + 0.3, ['#ffffff', '#b9a3ff', '#7fd4ff', '#ff9ad5'][k % 4]);
      }
      const glow = g.createRadialGradient(276, 48, 2, 276, 48, 36); glow.addColorStop(0, 'rgba(255,240,210,1)'); glow.addColorStop(1, 'rgba(255,200,160,0)'); disc(g, 276, 48, 36, glow);
    },
    circuit(g, rnd) {
      fill(g, grad(g, ['#031a12', '#06402b', '#0b6b44']));
      g.strokeStyle = 'rgba(90,255,170,.75)'; g.lineWidth = 2;
      for (let k = 0; k < 16; k++) {
        let x = 130 + rnd() * 150, y = 8 + Math.round(rnd() * 10) * 8; g.beginPath(); g.moveTo(x, y);
        const d = rnd() < 0.5 ? -1 : 1; x += 30 + rnd() * 50; g.lineTo(x, y); x += 16; y += 16 * d; g.lineTo(x, y); x += 30 + rnd() * 60; g.lineTo(x, y); g.stroke(); disc(g, x, y, 3.5, '#d8ffe9');
      }
    },
    artifice(g, rnd) {
      fill(g, grad(g, ['#0a0d22', '#17153f', '#261a52']));
      for (const [x, y, r, c] of [[214, 40, 30, '#ffd54a'], [292, 30, 24, '#5fe3ff'], [340, 62, 34, '#ff6fae']]) {
        g.strokeStyle = c; g.lineWidth = 2;
        for (let k = 0; k < 18; k++) { const a = k * TAU / 18 + rnd() * 0.15, r0 = r * 0.35, r1 = r * (0.8 + rnd() * 0.3); g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); disc(g, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 1.8, '#fff'); }
      }
    },
    bambou(g, rnd) {
      fill(g, grad(g, ['#0e2a12', '#2f5d22', '#8db84a']));
      for (let x = 190; x < W; x += 30) {
        const w = 9 + rnd() * 6, lean = rnd() * 10 - 5; g.strokeStyle = '#c4dc62'; g.lineWidth = w; g.beginPath(); g.moveTo(x, H); g.lineTo(x + lean, 0); g.stroke();
        g.strokeStyle = '#5b7d22'; g.lineWidth = 2; for (let y = 12 + rnd() * 16; y < H; y += 28) { g.beginPath(); g.moveTo(x + lean * (1 - y / H) - w / 2, y); g.lineTo(x + lean * (1 - y / H) + w / 2, y); g.stroke(); }
        g.fillStyle = '#7fbf3a'; for (let k = 0; k < 2; k++) { g.save(); g.translate(x + lean * 0.5, 20 + rnd() * 50); g.rotate(rnd() * 2 - 1); g.beginPath(); g.ellipse(14, 0, 15, 3.5, 0, 0, TAU); g.fill(); g.restore(); }
      }
    },
    cerisier(g, rnd) {
      fill(g, grad(g, ['#7c3a5e', '#d877a1', '#f7c3d8']));
      g.strokeStyle = '#3a1a1c'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(W, 18); g.quadraticCurveTo(300, 40, 190, 76); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(300, 38); g.quadraticCurveTo(262, 18, 228, 20); g.stroke();
      for (let k = 0; k < 22; k++) { const t = rnd(), x = 190 + t * 190 + rnd() * 24 - 12, y = 76 - t * 58 + rnd() * 26 - 13; flower(g, x, y, 6 + rnd() * 5, 5, '#fff0f6', '#e8457f'); }
    },
    pixels(g, rnd) {
      fill(g, '#171a2e');
      for (let x = 144; x < W; x += 12) for (let y = 0; y < H; y += 12) if (rnd() < (x - 144) / 300 + 0.08) { g.fillStyle = ['#ff4d6d', '#ffd23f', '#3ddcff', '#8cff66', '#b58bff'][rnd() * 5 | 0]; g.fillRect(x + 1, y + 1, 10, 10); }
    }
  };

  const NAMES = { alveoles: 'Alvéoles', nuit: 'Nuit étoilée', flammes: 'Flammes', prairie: 'Prairie', eclairs: 'Éclairs', vagues: 'Vagues', damier: 'Damier', libellule: 'Libellule', coccinelle: 'Coccinelle', abeille: 'Abeille', toile: 'Toile', montagnes: 'Montagnes', galaxie: 'Galaxie', circuit: 'Circuit', artifice: 'Feu d’artifice', bambou: 'Bambous', cerisier: 'Cerisier', pixels: 'Pixels' };
  const cache = {};
  const table = Object.fromEntries(Object.entries(NAMES).map(([id, name], k) => [id, { name, seed: 7 + k * 977 }]));
  // l'image d'une bannière (dessinée à la première demande)
  const url = id => {
    if (!Object.hasOwn(table, id)) id = 'alveoles';
    if (!cache[id]) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); DRAW[id](g, rand(table[id].seed)); cache[id] = c.toDataURL('image/jpeg', 0.86); }
    return cache[id];
  };
  return { BANNERS: table, bannerURL: url };
})();
// l'image de fond d'un nom : la bannière, assombrie du côté du texte
const bannerStyle = (el, id, dim = 0.82) => { el.classList.add('ban'); el.style.backgroundImage = `linear-gradient(90deg, rgb(8 12 20 / ${dim}) 0 34%, rgb(8 12 20 / ${dim * 0.25}) 70%, rgb(8 12 20 / 0.05)), url(${bannerURL(id)})`; };
