/* Monde Fusion : les jeux de la salle d'arcade (Néon Arcade, sur la grande route de l'ouest).
   Des jeux originaux, dessinés au canevas 2D (640 × 480), jouables au clavier, à la souris et au doigt.
   Chaque jeu : { id, name, emoji, color, cost (jetons), how, pad, make(api) -> { step(dt), draw(c) } }
   api : W, H ; key(code) : touche tenue ; hit(code) : touche qui vient d'être enfoncée ;
         ptr : { x, y, down, hit, up, on (la souris ou le doigt bouge sur l'écran), vx, vy } ;
         snd(kind, a) : un petit son court ; over(score, tickets, lot) : la partie est finie ;
         touch : écran tactile ; best : meilleur score de la machine. */
(() => {
  'use strict';
  const W = 640, H = 480, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const GAMES = [];

  /* --- petits outils de dessin --- */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function txt(c, s, x, y, size, col, align, weight, font) {
    c.font = (weight || 800) + ' ' + size + 'px ' + (font || 'system-ui, sans-serif');
    c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillStyle = col || '#fff'; c.fillText(s, x, y);
  }
  // un texte « néon » : un contour sombre et deux passes décalées (pas de flou)
  function neon(c, s, x, y, size, col, align) {
    c.font = '900 ' + size + 'px system-ui, sans-serif'; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.lineWidth = Math.max(3, size / 7); c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(s, x, y);
    c.globalAlpha = 0.35; c.fillStyle = col; c.fillText(s, x + 1.5, y + 1.5); c.globalAlpha = 1;
    c.fillStyle = col; c.fillText(s, x, y);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(s, x, y - size * 0.04);
  }
  // un afficheur de chiffres à LED
  function led(c, s, x, y, size, col, align) {
    c.font = '700 ' + size + 'px ui-monospace, "Courier New", monospace'; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,.06)'; c.fillText(String(s).replace(/[0-9]/g, '8'), x, y);
    c.fillStyle = col; c.fillText(s, x, y);
  }
  const U = { rr, txt, neon, led, clamp, lerp, rnd, pick, W, H, TAU };

  /* ============================================================ 1. Palet Turbo : hockey sur coussin d'air */
  GAMES.push({
    id: 'hockey', name: 'Palet Turbo', emoji: '🏒', color: '#00e5ff', cost: 1, kind: 'Hockey sur table',
    how: 'Hockey sur coussin d’air contre la machine. Bouge ton maillet rouge à la souris, au doigt ou aux flèches ; frappe le palet vers le but de droite. Le premier à 7 gagne.',
    pad: ['up', 'down', 'left', 'right'],
    make(api) {
      const T = { x0: 36, y0: 64, x1: 604, y1: 456 }, mid = (T.x0 + T.x1) / 2, cy = (T.y0 + T.y1) / 2;
      const GM = [cy - 66, cy + 66], PR = 15, MR = 27;
      const me = { x: T.x0 + 80, y: cy, vx: 0, vy: 0 }, ai = { x: T.x1 - 80, y: cy, vx: 0, vy: 0, tx: T.x1 - 80, ty: cy, think: 0, off: 0 };
      const pk = { x: mid - 90, y: cy, vx: 0, vy: 0 };
      let sMe = 0, sAi = 0, pause = 1.4, flash = null, flashT = 0, t = 0, done = false, still = 0;
      const lvl = 1 + Math.min(4, (api.plays || 0) * 0.15);
      function serve(to) { pk.vx = pk.vy = 0; pk.x = to === 'me' ? mid - 90 : mid + 90; pk.y = cy; pause = 1.2; still = 0; }
      function hit(m) {
        const dx = pk.x - m.x, dy = pk.y - m.y, d = Math.hypot(dx, dy);
        if (d >= PR + MR || d < 0.0001) return;
        const nx = dx / d, ny = dy / d;
        pk.x = m.x + nx * (PR + MR + 0.3); pk.y = m.y + ny * (PR + MR + 0.3);
        const rvx = pk.vx - m.vx, rvy = pk.vy - m.vy, vn = rvx * nx + rvy * ny;
        if (vn < 0) { pk.vx -= 1.85 * vn * nx; pk.vy -= 1.85 * vn * ny; }
        const sp = Math.hypot(pk.vx, pk.vy), MAX = 1450;
        if (sp > MAX) { pk.vx *= MAX / sp; pk.vy *= MAX / sp; }
        if (-vn > 60) api.snd('hit', clamp(-vn / 1100, 0.15, 1));
      }
      function moveMallet(m, tx, ty, vmax, dt, x0, x1) {
        tx = clamp(tx, x0 + MR, x1 - MR); ty = clamp(ty, T.y0 + MR, T.y1 - MR);
        let dx = tx - m.x, dy = ty - m.y; const d = Math.hypot(dx, dy), s = vmax * dt;
        if (d > s) { dx *= s / d; dy *= s / d; }
        m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
      }
      return {
        step(dt) {
          t += dt;
          if (flashT > 0) flashT -= dt;
          // mon maillet : la souris / le doigt, ou les flèches
          let tx = me.x, ty = me.y;
          if (api.ptr.on) { tx = api.ptr.x; ty = api.ptr.y; }
          const kx = (api.key('ArrowRight') || api.key('KeyD') ? 1 : 0) - (api.key('ArrowLeft') || api.key('KeyA') || api.key('KeyQ') ? 1 : 0);
          const ky = (api.key('ArrowDown') || api.key('KeyS') ? 1 : 0) - (api.key('ArrowUp') || api.key('KeyW') || api.key('KeyZ') ? 1 : 0);
          if (kx || ky) { tx = me.x + kx * 40; ty = me.y + ky * 40; }
          moveMallet(me, tx, ty, kx || ky ? 620 : 2400, dt, T.x0, mid);
          // la machine : défend devant son but, attaque quand le palet est de son côté
          ai.think -= dt;
          if (ai.think <= 0) {
            ai.think = rnd(0.07, 0.16) / lvl;
            if (pk.x > mid - 10 && !(pk.vx < -260 && pk.x < mid + 120)) {
              const gx = T.x0, gy = cy + ai.off, dx = pk.x - gx, dy = pk.y - gy, d = Math.hypot(dx, dy) || 1;
              ai.tx = pk.x + dx / d * (MR + PR - 12); ai.ty = pk.y + dy / d * (MR + PR - 12);
              if (ai.x < pk.x - 6) { ai.tx = pk.x + MR + PR + 10; ai.ty = pk.y + (ai.y < pk.y ? -MR * 1.6 : MR * 1.6); }
              if (Math.random() < 0.04) ai.off = rnd(-50, 50);
            } else {
              const tt = pk.vx > 50 ? (T.x1 - 70 - pk.x) / pk.vx : 0.15;
              ai.tx = T.x1 - 66; ai.ty = clamp(pk.y + pk.vy * clamp(tt, 0, 0.5) * 0.7, GM[0] - 24, GM[1] + 24);
            }
          }
          moveMallet(ai, ai.tx, ai.ty, (330 + 70 * lvl), dt, mid, T.x1);
          if (pause > 0) { pause -= dt; return; }
          if (done) return;
          // le palet : coussin d'air (peu de frottement), rebonds sur les bandes, quatre sous-pas
          const n = 4, h = dt / n;
          for (let i = 0; i < n; i++) {
            pk.x += pk.vx * h; pk.y += pk.vy * h;
            if (pk.y < T.y0 + PR) { pk.y = T.y0 + PR; pk.vy = Math.abs(pk.vy) * 0.9; if (Math.abs(pk.vy) > 80) api.snd('wall', 0.4); }
            if (pk.y > T.y1 - PR) { pk.y = T.y1 - PR; pk.vy = -Math.abs(pk.vy) * 0.9; if (Math.abs(pk.vy) > 80) api.snd('wall', 0.4); }
            const inMouth = pk.y > GM[0] + 4 && pk.y < GM[1] - 4;
            if (pk.x < T.x0 + PR && !inMouth) { pk.x = T.x0 + PR; pk.vx = Math.abs(pk.vx) * 0.9; api.snd('wall', 0.4); }
            if (pk.x > T.x1 - PR && !inMouth) { pk.x = T.x1 - PR; pk.vx = -Math.abs(pk.vx) * 0.9; api.snd('wall', 0.4); }
            // les poteaux du but
            for (const gx of [T.x0, T.x1]) for (const gy of GM) {
              const dx = pk.x - gx, dy = pk.y - gy, d = Math.hypot(dx, dy);
              if (d < PR && d > 0.001) { const nx = dx / d, ny = dy / d, vn = pk.vx * nx + pk.vy * ny; pk.x = gx + nx * PR; pk.y = gy + ny * PR; if (vn < 0) { pk.vx -= 1.8 * vn * nx; pk.vy -= 1.8 * vn * ny; } }
            }
            hit(me); hit(ai);
            if (pk.x < T.x0 - PR) { sAi++; flash = 'BUT pour la machine'; flashT = 1.4; api.snd('goal', 0); serve('me'); break; }
            if (pk.x > T.x1 + PR) { sMe++; flash = 'BUT !'; flashT = 1.4; api.snd('goal', 1); serve('ai'); break; }
          }
          const f = Math.pow(0.86, dt); pk.vx *= f; pk.vy *= f;
          // un palet arrêté trop longtemps : on le relance au milieu
          if (Math.hypot(pk.vx, pk.vy) < 25) { still += dt; if (still > 5) serve(pk.x < mid ? 'me' : 'ai'); } else still = 0;
          if (sMe >= 7 || sAi >= 7) { done = true; const win = sMe >= 7; api.snd(win ? 'win' : 'lose'); setTimeout(() => api.over(sMe * 100 - sAi * 20 + (win ? 500 : 0), win ? 25 : sMe * 3, null, win ? 'Victoire ' + sMe + ' – ' + sAi : 'Défaite ' + sMe + ' – ' + sAi), 900); }
        },
        draw(c) {
          c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H);
          // le cadre et la table
          rr(c, T.x0 - 16, T.y0 - 16, T.x1 - T.x0 + 32, T.y1 - T.y0 + 32, 22); c.fillStyle = '#1b2735'; c.fill();
          rr(c, T.x0 - 6, T.y0 - 6, T.x1 - T.x0 + 12, T.y1 - T.y0 + 12, 16); c.fillStyle = '#e7f3fb'; c.fill();
          c.fillStyle = '#d5e9f6'; c.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
          c.fillStyle = 'rgba(30,60,90,.16)';
          for (let x = T.x0 + 12; x < T.x1; x += 22) for (let y = T.y0 + 11; y < T.y1; y += 22) c.fillRect(x, y, 2, 2);
          c.strokeStyle = '#e53935'; c.lineWidth = 4; c.beginPath(); c.moveTo(mid, T.y0); c.lineTo(mid, T.y1); c.stroke();
          c.beginPath(); c.arc(mid, cy, 52, 0, TAU); c.stroke();
          c.strokeStyle = '#1e88e5'; c.lineWidth = 3;
          for (const [x, s] of [[T.x0, 1], [T.x1, -1]]) { c.beginPath(); c.arc(x, cy, 80, -Math.PI / 2 * s, Math.PI / 2 * s, s < 0); c.stroke(); }
          // les buts
          c.fillStyle = '#10161d'; c.fillRect(T.x0 - 10, GM[0], 10, GM[1] - GM[0]); c.fillRect(T.x1, GM[0], 10, GM[1] - GM[0]);
          // le palet et les maillets
          const sh = (x, y, r) => { c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x + 4, y + 5, r, r * 0.92, 0, 0, TAU); c.fill(); };
          sh(pk.x, pk.y, PR); c.fillStyle = '#111'; c.beginPath(); c.arc(pk.x, pk.y, PR, 0, TAU); c.fill();
          c.strokeStyle = '#ffeb3b'; c.lineWidth = 2; c.beginPath(); c.arc(pk.x, pk.y, PR - 4, 0, TAU); c.stroke();
          for (const [m, col] of [[me, '#e53935'], [ai, '#fdd835']]) {
            sh(m.x, m.y, MR); c.fillStyle = col; c.beginPath(); c.arc(m.x, m.y, MR, 0, TAU); c.fill();
            c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.arc(m.x, m.y, MR - 8, 0, TAU); c.fill();
            c.fillStyle = col; c.beginPath(); c.arc(m.x - 2, m.y - 3, 11, 0, TAU); c.fill();
            c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(m.x - 5, m.y - 7, 4, 0, TAU); c.fill();
          }
          // le score
          led(c, String(sMe), mid - 60, 30, 34, '#ff5252'); led(c, String(sAi), mid + 60, 30, 34, '#ffd740');
          txt(c, 'TOI', mid - 120, 30, 14, '#ff8a80'); txt(c, 'MACHINE', mid + 135, 30, 14, '#ffe57f');
          txt(c, 'premier à 7', mid, 30, 12, '#8fb3c9', 'center', 600);
          if (flashT > 0 && flash) neon(c, flash, mid, cy, 46, flash === 'BUT !' ? '#69f0ae' : '#ff8a80');
          else if (pause > 0 && t < 2) neon(c, 'À TOI !', mid, cy, 40, '#80d8ff');
        },
      };
    },
  });

  /* ============================================================ 2. La Pince d'Or : la machine à peluches */
  const PLUSH = [
    { n: 'ours', name: 'Ours brun', col: '#a1683a', ear: 'round' }, { n: 'lapin', name: 'Lapin blanc', col: '#f4f1ec', ear: 'long' },
    { n: 'chat', name: 'Chat roux', col: '#f39c3d', ear: 'tri' }, { n: 'dino', name: 'Dino vert', col: '#5cb85c', ear: 'spike' },
    { n: 'pieuvre', name: 'Pieuvre violette', col: '#a55bc8', ear: 'none' }, { n: 'panda', name: 'Panda', col: '#fafafa', ear: 'panda' },
    { n: 'grenouille', name: 'Grenouille', col: '#7cc242', ear: 'eyes' }, { n: 'licorne', name: 'Licorne', col: '#f9c6dc', ear: 'horn' },
  ];
  function drawPlush(c, p, x, y, r, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    const k = p.col;
    const ear = (ex, ey, er, col) => { c.fillStyle = col || k; c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.fill(); };
    if (p.ear === 'round') { ear(-r * 0.62, -r * 0.7, r * 0.32); ear(r * 0.62, -r * 0.7, r * 0.32); ear(-r * 0.62, -r * 0.7, r * 0.16, '#6d4323'); ear(r * 0.62, -r * 0.7, r * 0.16, '#6d4323'); }
    if (p.ear === 'panda') { ear(-r * 0.62, -r * 0.7, r * 0.3, '#222'); ear(r * 0.62, -r * 0.7, r * 0.3, '#222'); }
    if (p.ear === 'long') for (const s of [-1, 1]) { c.fillStyle = k; c.beginPath(); c.ellipse(s * r * 0.35, -r * 1.05, r * 0.2, r * 0.55, s * 0.15, 0, TAU); c.fill(); c.fillStyle = '#f7b6c8'; c.beginPath(); c.ellipse(s * r * 0.35, -r * 1.02, r * 0.09, r * 0.38, s * 0.15, 0, TAU); c.fill(); }
    if (p.ear === 'tri') for (const s of [-1, 1]) { c.fillStyle = k; c.beginPath(); c.moveTo(s * r * 0.25, -r * 0.8); c.lineTo(s * r * 0.85, -r * 1.05); c.lineTo(s * r * 0.8, -r * 0.35); c.fill(); }
    if (p.ear === 'spike') for (let i = -1; i <= 1; i++) { c.fillStyle = '#3e8e41'; c.beginPath(); c.moveTo(i * r * 0.35 - r * 0.15, -r * 0.88); c.lineTo(i * r * 0.35, -r * 1.2); c.lineTo(i * r * 0.35 + r * 0.15, -r * 0.88); c.fill(); }
    if (p.ear === 'horn') { c.fillStyle = '#ffd54f'; c.beginPath(); c.moveTo(-r * 0.14, -r * 0.85); c.lineTo(0, -r * 1.45); c.lineTo(r * 0.14, -r * 0.85); c.fill(); }
    if (p.ear === 'eyes') for (const s of [-1, 1]) { ear(s * r * 0.45, -r * 0.78, r * 0.3); ear(s * r * 0.45, -r * 0.8, r * 0.17, '#fff'); ear(s * r * 0.45, -r * 0.8, r * 0.08, '#111'); }
    c.fillStyle = k; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    if (p.n === 'pieuvre') for (let i = 0; i < 5; i++) { const a = Math.PI * (0.15 + i * 0.175); c.beginPath(); c.ellipse(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.85, r * 0.16, r * 0.3, a - Math.PI / 2, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(-r * 0.3, -r * 0.35, r * 0.4, 0, TAU); c.fill();
    if (p.ear === 'panda') { ear(-r * 0.34, -r * 0.1, r * 0.22, '#222'); ear(r * 0.34, -r * 0.1, r * 0.22, '#222'); }
    if (p.ear !== 'eyes') { ear(-r * 0.32, -r * 0.12, r * 0.1, '#fff'); ear(r * 0.32, -r * 0.12, r * 0.1, '#fff'); ear(-r * 0.32, -r * 0.1, r * 0.06, '#111'); ear(r * 0.32, -r * 0.1, r * 0.06, '#111'); }
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(0, r * 0.25, r * 0.36, r * 0.24, 0, 0, TAU); c.fill();
    c.fillStyle = '#3a1f12'; c.beginPath(); c.ellipse(0, r * 0.15, r * 0.1, r * 0.07, 0, 0, TAU); c.fill();
    c.strokeStyle = '#3a1f12'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, r * 0.2, r * 0.14, 0.2, Math.PI - 0.2); c.stroke();
    c.restore();
  }
  GAMES.push({
    id: 'pince', name: 'La Pince d’Or', emoji: '🧸', color: '#ff4fa3', cost: 2, kind: 'Machine à pince',
    how: 'Amène la pince au-dessus d’une peluche (← →, ou les boutons), puis descends (Espace, Entrée ou ⬇). Si elle tient bon jusqu’au trou de gauche, la peluche est à toi. 25 secondes pour viser.',
    pad: ['left', 'right', 'a'],
    make(api) {
      const X0 = 40, X1 = 600, TOP = 64, FLOOR = 438, HOLE = 156, CY = 92;
      const toys = [];
      for (let row = 0; row < 3; row++) for (let x = HOLE + 40 + (row % 2) * 24; x < X1 - 22; x += 50) {
        if (row === 2 && Math.random() < 0.45) continue;
        toys.push({ p: pick(PLUSH), x: x + rnd(-5, 5), y: FLOOR - 25 - row * 38 + rnd(-3, 3), r: rnd(22, 26), rot: rnd(-0.5, 0.5), vy: 0, fall: false, held: false, won: false });
      }
      const cl = { x: 330, y: CY, open: 1, ph: 'move', time: 25, carry: null, align: 0, slipAt: 0, msg: '' };
      let msgT = 0, ended = false;
      const say = (s, d) => { cl.msg = s; msgT = d || 1.6; };
      function settle(t, dt) {
        t.vy += 1300 * dt; t.y += t.vy * dt;
        let land = FLOOR - t.r;
        for (const o of toys) { if (o === t || o.won || o.held) continue; const dx = o.x - t.x; if (Math.abs(dx) < (o.r + t.r) * 0.85 && o.y > t.y) { const top = o.y - Math.sqrt(Math.max(0, (o.r + t.r) * (o.r + t.r) * 0.72 - dx * dx)); land = Math.min(land, top); } }
        if (t.x < HOLE - 8 && t.x > X0) land = 9999;            // dans le trou
        if (t.y >= land) { t.y = land; t.vy = 0; t.fall = false; api.snd('bonk', 0.3); }
        if (t.y > H + 40) { t.fall = false; t.won = true; }
      }
      return {
        step(dt) {
          if (msgT > 0) msgT -= dt;
          for (const t of toys) if (t.fall) settle(t, dt);
          if (ended) return;
          const goDown = api.hit('Space') || api.hit('Enter') || api.hit('ArrowDown') || api.hit('KeyS') || api.hit('PadA') || (api.ptr.hit && api.ptr.y > 0 && api.touch === false && false);
          if (cl.ph === 'move') {
            cl.time -= dt;
            const k = (api.key('ArrowRight') || api.key('KeyD') || api.key('PadRight') ? 1 : 0) - (api.key('ArrowLeft') || api.key('KeyA') || api.key('KeyQ') || api.key('PadLeft') ? 1 : 0);
            cl.x = clamp(cl.x + k * 170 * dt, X0 + 40, X1 - 30);
            if (k && Math.random() < dt * 6) api.snd('tick', 0.15);
            if (goDown || cl.time <= 0) { cl.ph = 'down'; api.snd('claw', 0.5); }
          } else if (cl.ph === 'down') {
            cl.y += 150 * dt;
            const tip = cl.y + 46;
            let touch = tip >= FLOOR - 6;
            for (const t of toys) if (!t.won && !t.fall && Math.abs(t.x - cl.x) < t.r * 0.9 && tip >= t.y - t.r + 6) touch = true;
            if (touch) { cl.ph = 'close'; cl.t = 0.7; }
          } else if (cl.ph === 'close') {
            cl.t -= dt; cl.open = clamp(cl.t / 0.7, 0, 1);
            if (cl.t <= 0) {
              // la peluche sous la pince : bien centrée, elle tient ; la pince n'est jamais très forte (comme les vraies)
              let best = null, bd = 99;
              for (const t of toys) { if (t.won || t.fall) continue; const d = Math.abs(t.x - cl.x); if (d < t.r * 1.15 && Math.abs((cl.y + 46) - (t.y - t.r)) < t.r * 1.3 && d < bd) { bd = d; best = t; } }
              if (best) { cl.align = 1 - bd / (best.r * 1.15); if (Math.random() < 0.3 + 0.62 * cl.align) { cl.carry = best; best.held = true; cl.slipAt = Math.random() < 0.2 + (1 - cl.align) * 0.35 ? rnd(CY + 40, best.y - 30) : -1; } }
              if (!cl.carry) say(best ? 'Raté… la pince a glissé' : 'Rien sous la pince');
              cl.ph = 'up'; api.snd(cl.carry ? 'grab' : 'claw', 0.4);
            }
          } else if (cl.ph === 'up') {
            cl.y -= 120 * dt;
            if (cl.carry) { cl.carry.x = cl.x; cl.carry.y = cl.y + 46 + cl.carry.r * 0.7; if (cl.slipAt > 0 && cl.y < cl.slipAt) { cl.carry.held = false; cl.carry.fall = true; cl.carry.vy = 0; cl.carry = null; say('Oh non ! Elle a glissé…'); api.snd('lose', 0.3); } }
            if (cl.y <= CY) { cl.y = CY; cl.ph = 'home'; }
          } else if (cl.ph === 'home') {
            const tx = (X0 + HOLE) / 2; cl.x += clamp(tx - cl.x, -150 * dt, 150 * dt);
            if (cl.carry) { cl.carry.x = cl.x; cl.carry.y = cl.y + 46 + cl.carry.r * 0.7; }
            if (Math.abs(cl.x - tx) < 1) { cl.ph = 'drop'; cl.t = 0.6; }
          } else if (cl.ph === 'drop') {
            cl.t -= dt; cl.open = clamp(1 - cl.t / 0.6, 0, 1);
            if (cl.carry && cl.open > 0.4) { const t = cl.carry; t.held = false; t.fall = true; t.vy = 0; cl.carry = null; t.prize = true; }
            if (cl.t <= -1.2) {
              ended = true;
              const won = toys.find(t => t.prize);
              if (won) { api.snd('win'); say('GAGNÉ : ' + won.p.name + ' !', 3); setTimeout(() => api.over(1, 0, 'Peluche ' + won.p.name.toLowerCase(), 'Tu as gagné : ' + won.p.name), 1400); }
              else { api.snd('lose', 0.5); setTimeout(() => api.over(0, 0, null, cl.msg || 'Pas cette fois'), 900); }
            }
          }
        },
        draw(c) {
          const g = c.createLinearGradient(0, TOP, 0, FLOOR); g.addColorStop(0, '#3b0a2d'); g.addColorStop(1, '#7a1653');
          c.fillStyle = '#12020d'; c.fillRect(0, 0, W, H);
          c.fillStyle = g; c.fillRect(X0, TOP, X1 - X0, FLOOR - TOP + 30);
          // le néon du haut, le rail
          c.fillStyle = '#ff4fa3'; c.fillRect(X0, TOP - 10, X1 - X0, 6); c.fillStyle = '#ffd1e8'; c.fillRect(X0, TOP - 9, X1 - X0, 2);
          c.fillStyle = '#c7c7cf'; c.fillRect(X0 + 10, CY - 26, X1 - X0 - 20, 6);
          // le trou (la sortie) à gauche
          c.fillStyle = '#1a0612'; c.fillRect(X0, FLOOR - 120, HOLE - X0, 160);
          c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(HOLE - 8, FLOOR - 130, 8, 170);
          txt(c, 'SORTIE', (X0 + HOLE) / 2, FLOOR - 100, 15, '#ffd1e8');
          txt(c, '⬇', (X0 + HOLE) / 2, FLOOR - 74, 22, '#ff4fa3');
          // les peluches
          for (const t of toys) if (!t.won && !t.held) drawPlush(c, t.p, t.x, t.y, t.r, t.rot);
          // la pince : le câble, le moyeu, trois doigts
          c.strokeStyle = '#d8d8e0'; c.lineWidth = 2; c.beginPath(); c.moveTo(cl.x, CY - 22); c.lineTo(cl.x, cl.y); c.stroke();
          c.fillStyle = '#9ea3ad'; c.fillRect(cl.x - 18, CY - 30, 36, 12);
          rr(c, cl.x - 13, cl.y, 26, 18, 6); c.fillStyle = '#c9ced8'; c.fill();
          const sp = 0.25 + cl.open * 0.55;
          c.strokeStyle = '#e8e8ee'; c.lineWidth = 5; c.lineCap = 'round';
          for (const s of [-1, 0, 1]) {
            const a = Math.PI / 2 + s * sp, x1 = cl.x + Math.cos(a) * 26 * (s ? 1 : 0.2), y1 = cl.y + 18 + Math.sin(a) * 26;
            c.beginPath(); c.moveTo(cl.x + s * 6, cl.y + 16); c.lineTo(x1, y1); c.lineTo(x1 - s * 8 * (1 - cl.open * 0.6), y1 + 12); c.stroke();
          }
          c.lineCap = 'butt';
          if (cl.carry) drawPlush(c, cl.carry.p, cl.carry.x, cl.carry.y, cl.carry.r, cl.carry.rot * 0.4);
          // la vitre : deux reflets
          c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.moveTo(X0 + 60, TOP); c.lineTo(X0 + 130, TOP); c.lineTo(X0 + 30, FLOOR); c.lineTo(X0 - 40, FLOOR); c.fill();
          c.beginPath(); c.moveTo(X1 - 140, TOP); c.lineTo(X1 - 110, TOP); c.lineTo(X1 - 210, FLOOR); c.lineTo(X1 - 240, FLOOR); c.fill();
          // le cadre, le temps
          c.strokeStyle = '#ffb300'; c.lineWidth = 6; c.strokeRect(X0 - 3, TOP - 13, X1 - X0 + 6, FLOOR - TOP + 45);
          rr(c, W / 2 - 70, 8, 140, 36, 8); c.fillStyle = '#000'; c.fill();
          led(c, cl.ph === 'move' ? String(Math.ceil(cl.time)).padStart(2, '0') : '--', W / 2, 27, 28, '#ff4fa3');
          if (cl.ph === 'move') txt(c, api.touch ? '◀ ▶ pour viser · A pour descendre' : '← → pour viser · Espace pour descendre', W / 2, H - 14, 15, '#ffd1e8', 'center', 700);
          if (msgT > 0 && cl.msg) neon(c, cl.msg, W / 2, 210, 30, /GAGNÉ/.test(cl.msg) ? '#ffe082' : '#ffd1e8');
        },
      };
    },
  });

  /* ============================================================ 3. Panier Express : le basket des salles d'arcade */
  GAMES.push({
    id: 'basket', name: 'Panier Express', emoji: '🏀', color: '#ff9100', cost: 1, kind: 'Basket',
    how: 'Mets un maximum de paniers en 45 secondes. Souris ou doigt : glisse vers le panier et lâche (plus tu glisses vite, plus tu lances fort). Clavier : Espace quand la jauge est au bon niveau. 3 points dans les 10 dernières secondes.',
    pad: ['a'],
    make(api) {
      const G = 1150, R = 17, START = { x: 150, y: 392 };
      const RIM = { a: 448, b: 520, y: 196 }, BOARD = { x: 538, y0: 86, y1: 214 };
      const balls = [];
      let time = 45, score = 0, made = 0, shots = 0, cool = 0, gauge = 0, gdir = 1, held = false, ended = false, flashT = 0, flash = '';
      const drag = [];
      function shoot(vx, vy) {
        if (cool > 0 || ended) return;
        balls.push({ x: START.x, y: START.y, vx, vy, scored: false, bounces: 0, spin: 0, a: 0, life: 6 });
        cool = 0.45; shots++; api.snd('throw', 0.5);
      }
      function circlePt(b, px, py, rest) {
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), rr2 = R + 3;
        if (d >= rr2 || d < 0.001) return;
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = px + nx * rr2; b.y = py + ny * rr2;
        if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; api.snd('rim', clamp(-vn / 700, 0.15, 0.8)); }
      }
      return {
        step(dt) {
          if (flashT > 0) flashT -= dt;
          if (cool > 0) cool -= dt;
          if (!ended) { time -= dt; if (time <= 0) { time = 0; ended = true; api.snd('buzz'); setTimeout(() => api.over(score, Math.floor(score / 3), null, made + ' paniers sur ' + shots + ' tirs'), 1300); } }
          // la jauge (clavier)
          gauge += gdir * dt * 1.25; if (gauge > 1) { gauge = 1; gdir = -1; } if (gauge < 0) { gauge = 0; gdir = 1; }
          if (api.hit('Space') || api.hit('Enter') || api.hit('PadA')) { const v = 640 + gauge * 430, a = 58 * Math.PI / 180; shoot(Math.cos(a) * v, -Math.sin(a) * v); }
          // la souris / le doigt : on suit le geste, on lance au lâcher
          if (api.ptr.down) { if (!held) { held = true; drag.length = 0; } drag.push([api.ptr.x, api.ptr.y, performance.now()]); if (drag.length > 12) drag.shift(); }
          else if (held) {
            held = false;
            if (drag.length >= 2) {
              const now = performance.now(); let i = 0; while (i < drag.length - 2 && now - drag[i][2] > 140) i++;
              const a = drag[i], b = drag[drag.length - 1], ddt = Math.max(0.03, (b[2] - a[2]) / 1000);
              let vx = (b[0] - a[0]) / ddt * 0.85, vy = (b[1] - a[1]) / ddt * 0.85;
              const s = Math.hypot(vx, vy); if (s > 1250) { vx *= 1250 / s; vy *= 1250 / s; }
              if (s > 200 && vy < -100) shoot(Math.max(120, vx), vy);
            }
          }
          for (const b of balls) {
            const n = 3, h = dt / n;
            for (let i = 0; i < n; i++) {
              const py = b.y;
              b.vy += G * h; b.x += b.vx * h; b.y += b.vy * h; b.a += b.vx * h / R;
              circlePt(b, RIM.a, RIM.y, 0.5); circlePt(b, RIM.b, RIM.y, 0.5);
              if (b.x + R > BOARD.x && b.y > BOARD.y0 && b.y < BOARD.y1 && b.vx > 0) { b.x = BOARD.x - R; b.vx = -b.vx * 0.62; api.snd('board', 0.4); }
              if (!b.scored && py < RIM.y && b.y >= RIM.y && b.x > RIM.a + 5 && b.x < RIM.b - 5 && b.vy > 0) {
                b.scored = true; const pts = time <= 10 ? 3 : 2; score += pts; made++; flash = '+' + pts; flashT = 0.8; api.snd('swish', 1);
              }
              if (b.y > 452 - R) { b.y = 452 - R; b.vy = -Math.abs(b.vy) * 0.45; b.vx *= 0.8; b.bounces++; if (b.bounces < 3) api.snd('bounce', 0.3); }
              if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.5; }
              if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * 0.5; }
            }
            b.life -= dt;
          }
          for (let i = balls.length - 1; i >= 0; i--) if (balls[i].life <= 0 || (balls[i].bounces >= 3 && Math.abs(balls[i].vy) < 60)) balls.splice(i, 1);
        },
        draw(c) {
          // la cage : le fond, le filet sur les côtés, la rampe de bois
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120a2a'); g.addColorStop(1, '#2b1455');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1;
          for (let x = -H; x < W; x += 22) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + H, H); c.stroke(); c.beginPath(); c.moveTo(x + H, 0); c.lineTo(x, H); c.stroke(); }
          const wood = c.createLinearGradient(0, 452, 0, H); wood.addColorStop(0, '#c98d4b'); wood.addColorStop(1, '#8a5a2b');
          c.fillStyle = wood; c.fillRect(0, 452, W, H - 452);
          c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < W; x += 64) c.fillRect(x, 452, 2, H - 452);
          // le tableau d'affichage
          rr(c, 150, 10, 340, 58, 10); c.fillStyle = '#050505'; c.fill(); c.strokeStyle = '#ff9100'; c.lineWidth = 3; c.stroke();
          txt(c, 'SCORE', 205, 24, 12, '#ffb74d'); led(c, String(score).padStart(3, '0'), 205, 48, 30, '#ff5252');
          txt(c, 'TEMPS', 435, 24, 12, '#ffb74d'); led(c, String(Math.ceil(time)).padStart(2, '0'), 435, 48, 30, time <= 10 ? '#ffeb3b' : '#69f0ae');
          if (time <= 10 && !ended && (time * 2 | 0) % 2) neon(c, '3 PTS', W / 2, 40, 24, '#ffeb3b');
          // le panneau, le cercle, le filet
          c.fillStyle = '#f4f7fb'; c.fillRect(BOARD.x, BOARD.y0, 14, BOARD.y1 - BOARD.y0);
          c.fillStyle = '#ccd3dd'; c.fillRect(BOARD.x + 14, BOARD.y0, 50, 8); c.fillRect(BOARD.x + 50, BOARD.y0, 8, H);
          c.strokeStyle = '#e53935'; c.lineWidth = 3; c.strokeRect(BOARD.x + 2, 150, 10, 40);
          c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5;
          for (let i = 0; i <= 6; i++) { const x0 = RIM.a + (RIM.b - RIM.a) * i / 6, x1 = RIM.a + 14 + (RIM.b - RIM.a - 28) * i / 6; c.beginPath(); c.moveTo(x0, RIM.y); c.lineTo(x1, RIM.y + 52); c.stroke(); }
          for (let j = 1; j <= 3; j++) { const y = RIM.y + j * 16, k = j / 3.4; c.beginPath(); c.moveTo(RIM.a + 14 * k, y); c.lineTo(RIM.b - 14 * k, y); c.stroke(); }
          c.strokeStyle = '#ff6d00'; c.lineWidth = 5; c.beginPath(); c.moveTo(RIM.a, RIM.y); c.lineTo(RIM.b, RIM.y); c.stroke();
          c.beginPath(); c.moveTo(RIM.b, RIM.y); c.lineTo(BOARD.x, RIM.y); c.stroke();
          // les ballons
          const ball = (x, y, a) => {
            c.save(); c.translate(x, y); c.rotate(a);
            c.fillStyle = '#ef6c00'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
            c.strokeStyle = '#3e2723'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-R, 0); c.lineTo(R, 0); c.moveTo(0, -R); c.lineTo(0, R); c.stroke();
            c.beginPath(); c.arc(-R * 1.25, 0, R * 0.85, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(R * 1.25, 0, R * 0.85, Math.PI - 0.9, Math.PI + 0.9); c.stroke();
            c.restore(); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(x - 5, y - 6, 5, 0, TAU); c.fill();
          };
          if (!ended && cool <= 0) ball(START.x, START.y, 0);
          for (const b of balls) ball(b.x, b.y, b.a);
          // la jauge, le geste
          if (!ended) {
            rr(c, 40, 300, 22, 140, 6); c.fillStyle = '#111'; c.fill();
            c.fillStyle = gauge > 0.38 && gauge < 0.62 ? '#69f0ae' : '#ffb74d'; c.fillRect(44, 436 - gauge * 132, 14, gauge * 132);
            c.fillStyle = 'rgba(105,240,174,.35)'; c.fillRect(40, 436 - 0.62 * 132, 22, 0.24 * 132);
          }
          if (held && drag.length > 1) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(drag[0][0], drag[0][1]); for (const p of drag) c.lineTo(p[0], p[1]); c.stroke(); }
          if (flashT > 0) neon(c, flash, RIM.a + 30, RIM.y - 50 - (0.8 - flashT) * 40, 38, '#69f0ae');
          if (ended) neon(c, 'TERMINÉ · ' + score + ' pts', W / 2, 250, 40, '#ffb74d');
        },
      };
    },
  });

  /* ============================================================ 4. Néon Rallye : la course de nuit (route en pseudo-3D) */
  GAMES.push({
    id: 'rallye', name: 'Néon Rallye', emoji: '🏁', color: '#d500f9', cost: 1, kind: 'Course',
    how: 'Une course de nuit sur l’autoroute de la côte : ← → pour tourner (ou les boutons), la voiture accélère toute seule, ↓ pour freiner. Chaque point de passage rajoute du temps. Évite les voitures !',
    pad: ['left', 'right', 'b'],
    make(api) {
      const SEG = 200, RW = 2000, CAMH = 1000, DEPTH = 1 / Math.tan(50 * Math.PI / 180), DRAW = 140;
      const MAXS = SEG * 60, ACC = MAXS / 5, BRK = -MAXS, DEC = -MAXS / 5, OFF = -MAXS / 2, OFFMAX = MAXS / 4, CENTRI = 0.3;
      const segs = [];
      const lastY = () => (segs.length ? segs[segs.length - 1].p2.y : 0);
      function addSeg(curve, y) { const n = segs.length; segs.push({ i: n, p1: { x: 0, y: lastY(), z: n * SEG }, p2: { x: 0, y, z: (n + 1) * SEG }, curve, cars: [], deco: null }); }
      const ease = (a, b, k) => a + (b - a) * ((-Math.cos(k * Math.PI) / 2) + 0.5);
      function road(enter, hold, leave, curve, hill) {
        const y0 = lastY(), y1 = y0 + (hill || 0) * SEG, tot = enter + hold + leave;
        for (let n = 0; n < enter; n++) addSeg(ease(0, curve, n / enter), ease(y0, y1, n / tot));
        for (let n = 0; n < hold; n++) addSeg(curve, ease(y0, y1, (enter + n) / tot));
        for (let n = 0; n < leave; n++) addSeg(ease(curve, 0, n / leave), ease(y0, y1, (enter + hold + n) / tot));
      }
      road(20, 40, 20, 0, 0); road(25, 40, 25, 3, 20); road(25, 25, 25, -2, -10); road(15, 40, 15, 0, 30); road(30, 40, 30, -4, -25);
      road(20, 20, 20, 2, 0); road(20, 20, 20, -2, 15); road(30, 50, 30, 5, -20); road(20, 60, 20, 0, 10); road(25, 30, 25, -3, -10);
      road(20, 30, 20, 4, 25); road(25, 50, 25, -1, -15); road(20, 40, 20, 0, 0);
      const N = segs.length, LEN = N * SEG;
      for (let i = 0; i < N; i++) if (i % 6 === 0) segs[i].deco = { side: i % 12 ? 1 : -1, k: i % 18 === 0 ? 'panneau' : 'lampe' };
      const CPS = [Math.round(N * 0.33), Math.round(N * 0.66), N - 2];
      const CARCOL = ['#ff1744', '#2979ff', '#ffea00', '#00e676', '#ff9100', '#e0e0e0', '#7c4dff'];
      const cars = [];
      for (let i = 0; i < 18; i++) { const z = (60 + i * (N - 60) / 18 + rnd(0, 8)) * SEG; cars.push({ z, x: pick([-0.66, 0, 0.66]) + rnd(-0.1, 0.1), sp: MAXS * rnd(0.25, 0.55), col: pick(CARCOL) }); }
      const P = { z: 0, x: 0, sp: 0 };
      let time = 50, dist = 0, lap = 1, cp = 0, ended = false, flashT = 0, flash = '', crashT = 0, steerVis = 0, skyX = 0;
      const segOf = z => segs[Math.floor(z / SEG) % N];
      function project(p, cx, cy, cz, w) {
        const dz = p.z - cz; p.sc = DEPTH / Math.max(1, dz);
        p.X = Math.round(W / 2 + p.sc * (p.x - cx) * W / 2); p.Y = Math.round(H / 2 - p.sc * (p.y - cy) * H / 2); p.Wd = Math.round(p.sc * w * W / 2);
      }
      return {
        step(dt) {
          if (flashT > 0) flashT -= dt;
          if (crashT > 0) crashT -= dt;
          if (ended) { P.sp = Math.max(0, P.sp + DEC * 2 * dt); }
          else {
            time -= dt;
            if (time <= 0) { time = 0; ended = true; api.snd('buzz'); setTimeout(() => api.over(Math.round(dist), Math.floor(dist / 400), null, (dist / 1000).toFixed(2) + ' km parcourus'), 1500); }
          }
          const ps = P.sp / MAXS, dx = dt * 2 * ps;
          const left = api.key('ArrowLeft') || api.key('KeyA') || api.key('KeyQ') || api.key('PadLeft');
          const right = api.key('ArrowRight') || api.key('KeyD') || api.key('PadRight');
          const brake = api.key('ArrowDown') || api.key('KeyS') || api.key('PadB') || api.key('Space');
          if (!ended) { if (left) P.x -= dx; if (right) P.x += dx; }
          steerVis = lerp(steerVis, (right ? 1 : 0) - (left ? 1 : 0), Math.min(1, dt * 8));
          const sg = segOf(P.z + SEG * 0.5);
          P.x -= dx * ps * sg.curve * CENTRI;
          skyX -= sg.curve * ps * dt * 40;
          if (!ended) P.sp += (brake ? BRK : ACC) * dt; 
          if ((P.x < -1 || P.x > 1) && P.sp > OFFMAX) P.sp += OFF * dt;
          P.x = clamp(P.x, -2.2, 2.2); P.sp = clamp(P.sp, 0, MAXS);
          // les autres voitures
          for (const c of cars) { c.z = (c.z + c.sp * dt) % LEN; }
          const pz = P.z + SEG * 2.2;
          for (const c of cars) {
            let dz = c.z - pz; if (dz < -LEN / 2) dz += LEN; if (dz > LEN / 2) dz -= LEN;
            if (dz > -SEG * 0.4 && dz < SEG * 0.6 && Math.abs(c.x - P.x) < 0.42 && P.sp > c.sp) { P.sp = c.sp * 0.6; P.x += (P.x < c.x ? -0.12 : 0.12); crashT = 0.5; api.snd('crash', 0.7); }
          }
          const before = P.z;
          P.z += P.sp * dt; dist += P.sp * dt / SEG * 5;
          if (P.z >= LEN) { P.z -= LEN; lap++; }
          const si = Math.floor(P.z / SEG);
          if (!ended && cp < CPS.length && si >= CPS[cp] && Math.floor(before / SEG) < CPS[cp]) { time += 25; flash = 'POINT DE PASSAGE · +25 s'; flashT = 2; api.snd('ding', 1); cp++; }
          if (cp >= CPS.length && si < 10) cp = 0;
          if (P.sp > MAXS * 0.15 && Math.random() < dt * 2) api.snd('engine', ps);
        },
        draw(c) {
          // le ciel de nuit, la ville au loin, la lune
          const g = c.createLinearGradient(0, 0, 0, H / 2 + 40); g.addColorStop(0, '#0b0221'); g.addColorStop(0.7, '#3d0a5c'); g.addColorStop(1, '#ff3d8b');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 40; i++) c.fillRect((i * 97 + skyX * 0.2) % W + (skyX * 0.2 < 0 ? W : 0) - (skyX * 0.2 < 0 ? W : 0), (i * 53) % 150, 1.5, 1.5);
          c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(((W * 0.75 + skyX * 0.3) % W + W) % W, 70, 26, 0, TAU); c.fill();
          c.fillStyle = '#16052a';
          for (let i = 0; i < 24; i++) { const bw = 20 + (i * 37) % 30, bh = 30 + (i * 71) % 70, x = ((i * 41 + skyX) % (W + 60) + W + 60) % (W + 60) - 30; c.fillRect(x, H / 2 + 30 - bh, bw, bh); }
          c.fillStyle = 'rgba(255,214,0,.6)';
          for (let i = 0; i < 24; i++) { const bw = 20 + (i * 37) % 30, bh = 30 + (i * 71) % 70, x = ((i * 41 + skyX) % (W + 60) + W + 60) % (W + 60) - 30; for (let y = H / 2 + 34 - bh; y < H / 2 + 24; y += 9) for (let xx = x + 4; xx < x + bw - 3; xx += 7) if (((xx * 7 + y * 3) | 0) % 5 === 0) c.fillRect(xx, y, 2, 3); }
          // la route
          const base = segOf(P.z), bi = base.i, pct = (P.z % SEG) / SEG;
          const camY = CAMH + lerp(base.p1.y, base.p2.y, pct);
          let x = 0, ddx = -(base.curve * pct), maxY = H;
          const vis = [];
          for (let n = 0; n < DRAW; n++) {
            const s = segs[(bi + n) % N], loop = (bi + n) >= N ? LEN : 0;
            const p1 = { x: 0, y: s.p1.y, z: s.p1.z + loop }, p2 = { x: 0, y: s.p2.y, z: s.p2.z + loop };
            project(p1, P.x * RW - x, camY, P.z, RW); project(p2, P.x * RW - x - ddx, camY, P.z, RW);
            x += ddx; ddx += s.curve;
            s.clip = maxY; s.P1 = p1; s.P2 = p2;
            if (p1.sc <= 0 || p2.Y >= maxY || p2.Y >= p1.Y) { vis.push(s); continue; }
            const odd = ((bi + n) >> 1) % 2;
            c.fillStyle = odd ? '#0d0620' : '#120830'; c.fillRect(0, p2.Y, W, p1.Y - p2.Y);
            const quad = (x1, y1, w1, x2, y2, w2, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x1 - w1, y1); c.lineTo(x2 - w2, y2); c.lineTo(x2 + w2, y2); c.lineTo(x1 + w1, y1); c.fill(); };
            const r1 = p1.Wd / 7, r2 = p2.Wd / 7;
            quad(p1.X, p1.Y, p1.Wd + r1, p2.X, p2.Y, p2.Wd + r2, odd ? '#00e5ff' : '#d500f9');
            quad(p1.X, p1.Y, p1.Wd, p2.X, p2.Y, p2.Wd, odd ? '#26233a' : '#2b2842');
            if (odd) { const l1 = p1.Wd / 36, l2 = p2.Wd / 36; for (const k of [-1 / 3, 1 / 3]) quad(p1.X + p1.Wd * k * 2, p1.Y, l1, p2.X + p2.Wd * k * 2, p2.Y, l2, '#f5f5f5'); }
            maxY = p2.Y; vis.push(s);
          }
          // les décors et les voitures, du plus loin au plus près
          for (let n = vis.length - 1; n > 0; n--) {
            const s = vis[n]; if (!s.P1 || s.P1.sc <= 0) continue;
            const sc = s.P1.sc, X = s.P1.X, Y = s.P1.Y, k = sc * W / 2;
            if (s.deco) {
              const dx = X + s.deco.side * (s.P1.Wd * 1.35), hgt = 1400 * k / 1, wdt = 60 * k;
              if (Y - hgt < s.clip) {
                c.save(); c.beginPath(); c.rect(0, 0, W, s.clip); c.clip();
                if (s.deco.k === 'lampe') { c.fillStyle = '#4a4560'; c.fillRect(dx - wdt / 2, Y - hgt, wdt, hgt); c.fillStyle = '#fff59d'; c.fillRect(dx - wdt * 3 - (s.deco.side > 0 ? wdt * 2 : -wdt * 2), Y - hgt, wdt * 6, wdt * 1.6); }
                else { c.fillStyle = '#4a4560'; c.fillRect(dx - wdt / 2, Y - hgt * 0.7, wdt, hgt * 0.7); c.fillStyle = '#00c853'; c.fillRect(dx - wdt * 8, Y - hgt * 1.05, wdt * 16, hgt * 0.4); c.fillStyle = '#fff'; c.font = '700 ' + Math.max(4, wdt * 3.2) + 'px system-ui'; c.textAlign = 'center'; c.fillText('PALMERA', dx, Y - hgt * 0.85); }
                c.restore();
              }
            }
            for (const car of cars) {
              const ci = Math.floor(car.z / SEG); if (ci !== s.i) continue;
              const cw = 640 * k, ch = 380 * k, cx = X + car.x * s.P1.Wd;
              if (Y - ch > s.clip) continue;
              c.save(); c.beginPath(); c.rect(0, 0, W, s.clip); c.clip();
              c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(cx - cw * 0.55, Y - ch * 0.12, cw * 1.1, ch * 0.16);
              c.fillStyle = car.col; c.fillRect(cx - cw / 2, Y - ch, cw, ch * 0.75);
              c.fillStyle = '#111'; c.fillRect(cx - cw * 0.38, Y - ch * 0.98, cw * 0.76, ch * 0.32);
              c.fillStyle = '#ff1744'; c.fillRect(cx - cw * 0.46, Y - ch * 0.5, cw * 0.18, ch * 0.12); c.fillRect(cx + cw * 0.28, Y - ch * 0.5, cw * 0.18, ch * 0.12);
              c.fillStyle = '#000'; c.fillRect(cx - cw * 0.46, Y - ch * 0.25, cw * 0.18, ch * 0.25); c.fillRect(cx + cw * 0.28, Y - ch * 0.25, cw * 0.18, ch * 0.25);
              c.restore();
            }
          }
          // ma voiture (vue de derrière), qui penche dans les virages
          const bx = W / 2 + steerVis * 6 + (crashT > 0 ? Math.sin(crashT * 60) * 4 : 0), by = H - 22, bounce = P.sp > 0 ? Math.sin(performance.now() / 60) * P.sp / MAXS : 0;
          c.save(); c.translate(bx, by - bounce); c.rotate(steerVis * 0.04);
          c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(0, 6, 92, 14, 0, 0, TAU); c.fill();
          c.fillStyle = '#111'; c.fillRect(-84, -26, 30, 30); c.fillRect(54, -26, 30, 30);
          c.fillStyle = '#00b8d4'; c.beginPath(); c.moveTo(-86, -10); c.lineTo(-80, -52); c.lineTo(80, -52); c.lineTo(86, -10); c.closePath(); c.fill();
          c.fillStyle = '#006064'; c.beginPath(); c.moveTo(-60, -52); c.lineTo(-46, -86); c.lineTo(46, -86); c.lineTo(60, -52); c.closePath(); c.fill();
          c.fillStyle = '#80deea'; c.beginPath(); c.moveTo(-52, -55); c.lineTo(-41, -81); c.lineTo(41, -81); c.lineTo(52, -55); c.closePath(); c.fill();
          c.fillStyle = '#ff1744'; c.fillRect(-80, -40, 36, 10); c.fillRect(44, -40, 36, 10);
          c.fillStyle = '#ffeb3b'; c.fillRect(-18, -30, 36, 12); c.fillStyle = '#111'; c.font = '700 9px system-ui'; c.textAlign = 'center'; c.fillText('FUSION', 0, -21);
          c.restore();
          // le tableau de bord
          rr(c, 10, 10, 190, 56, 10); c.fillStyle = 'rgba(0,0,0,.6)'; c.fill();
          txt(c, 'TEMPS', 50, 24, 11, '#ea80fc'); led(c, String(Math.ceil(time)).padStart(2, '0'), 50, 47, 28, time < 10 ? '#ff5252' : '#69f0ae');
          txt(c, 'km/h', 150, 24, 11, '#ea80fc'); led(c, String(Math.round(P.sp / MAXS * 280)).padStart(3, '0'), 145, 47, 28, '#80d8ff');
          rr(c, W - 200, 10, 190, 56, 10); c.fillStyle = 'rgba(0,0,0,.6)'; c.fill();
          txt(c, 'DISTANCE', W - 105, 24, 11, '#ea80fc'); led(c, (dist / 1000).toFixed(2) + ' km', W - 105, 47, 24, '#ffd740');
          if (flashT > 0) neon(c, flash, W / 2, 120, 26, '#69f0ae');
          if (ended) neon(c, 'FIN DE COURSE', W / 2, 160, 44, '#ff4081');
          if (crashT > 0) neon(c, 'BOUM !', W / 2, 200, 30, '#ff5252');
        },
      };
    },
  });

  /* ============================================================ 5. Orbite Zéro : le tir spatial */
  GAMES.push({
    id: 'orbite', name: 'Orbite Zéro', emoji: '🚀', color: '#76ff03', cost: 1, kind: 'Tir spatial',
    how: 'Ton vaisseau tire tout seul. Flèches (ou ZQSD), souris ou doigt pour te déplacer ; ramasse les bonus (double tir, bouclier). Un gros vaisseau garde chaque cinquième vague. 3 vies.',
    pad: ['up', 'down', 'left', 'right'],
    make(api) {
      const S = { x: 90, y: H / 2, r: 13, inv: 2, lives: 3, pow: 1, shield: 0, fire: 0 };
      const shots = [], foes = [], bolts = [], items = [], bits = [];
      const stars = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(20, 160) }));
      let wave = 0, score = 0, ended = false, waveT = 1.5, flashT = 0, flash = '', t = 0;
      function boom(x, y, col, n) { for (let i = 0; i < (n || 14); i++) { const a = rnd(0, TAU), s = rnd(60, 260); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.3, 0.7), col }); } }
      function nextWave() {
        wave++; flash = wave % 5 === 0 ? 'VAGUE ' + wave + ' · LE GARDIEN !' : 'VAGUE ' + wave; flashT = 1.6;
        if (wave % 5 === 0) { foes.push({ k: 'boss', x: W + 80, y: H / 2, r: 46, hp: 40 + wave * 6, hp0: 40 + wave * 6, t: 0, cd: 1.5, pts: 2000 }); return; }
        const n = 6 + Math.min(10, wave * 2);
        for (let i = 0; i < n; i++) {
          const k = i % 4 === 3 && wave > 1 ? 'tourelle' : i % 3 === 2 && wave > 2 ? 'plongeur' : 'drone';
          foes.push({ k, x: W + 30 + i * 46, y: k === 'tourelle' ? rnd(60, H - 60) : H / 2 + Math.sin(i * 0.8) * 120, y0: rnd(90, H - 90), r: k === 'tourelle' ? 16 : 13, hp: k === 'tourelle' ? 4 : k === 'plongeur' ? 2 : 1, t: i * 0.3, cd: rnd(1, 2.5), pts: k === 'tourelle' ? 150 : k === 'plongeur' ? 120 : 80, ph: rnd(0, TAU) });
        }
      }
      function hurt() {
        if (S.inv > 0) return;
        if (S.shield > 0) { S.shield = 0; S.inv = 1; api.snd('wall', 0.6); return; }
        S.lives--; S.pow = 1; S.inv = 2.2; boom(S.x, S.y, '#80d8ff', 24); api.snd('boom', 1);
        if (S.lives <= 0) { ended = true; setTimeout(() => api.over(score, Math.floor(score / 400), null, 'Vague ' + wave + ' atteinte'), 1400); }
      }
      return {
        step(dt) {
          t += dt; if (flashT > 0) flashT -= dt;
          for (const s of stars) { s.x -= s.s * dt; if (s.x < 0) { s.x = W; s.y = rnd(0, H); } }
          for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
          for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0) bits.splice(i, 1);
          if (ended) return;
          // le vaisseau
          const kx = (api.key('ArrowRight') || api.key('KeyD') ? 1 : 0) - (api.key('ArrowLeft') || api.key('KeyA') || api.key('KeyQ') ? 1 : 0);
          const ky = (api.key('ArrowDown') || api.key('KeyS') ? 1 : 0) - (api.key('ArrowUp') || api.key('KeyW') || api.key('KeyZ') ? 1 : 0);
          if (kx || ky) { const l = Math.hypot(kx, ky); S.x += kx / l * 300 * dt; S.y += ky / l * 300 * dt; }
          else if (api.ptr.on && (api.ptr.down || !api.touch)) { const tx = api.ptr.x + (api.touch ? 50 : 0), ty = api.ptr.y; S.x += clamp(tx - S.x, -380 * dt, 380 * dt); S.y += clamp(ty - S.y, -380 * dt, 380 * dt); }
          S.x = clamp(S.x, 20, W * 0.6); S.y = clamp(S.y, 20, H - 20);
          if (S.inv > 0) S.inv -= dt;
          S.fire -= dt;
          if (S.fire <= 0) {
            S.fire = 0.14; api.snd('shoot', 0.12);
            shots.push({ x: S.x + 16, y: S.y, vx: 760, vy: 0 });
            if (S.pow >= 2) { shots.push({ x: S.x + 10, y: S.y - 8, vx: 740, vy: -90 }); shots.push({ x: S.x + 10, y: S.y + 8, vx: 740, vy: 90 }); }
          }
          for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; }
          for (let i = shots.length - 1; i >= 0; i--) if (shots[i].x > W + 20 || shots[i].y < -20 || shots[i].y > H + 20) shots.splice(i, 1);
          // les ennemis
          if (!foes.length) { waveT -= dt; if (waveT <= 0) { nextWave(); waveT = 1.8; } }
          for (const f of foes) {
            f.t += dt;
            if (f.k === 'drone') { f.x -= (120 + wave * 8) * dt; f.y = f.y0 + Math.sin(f.t * 2 + f.ph) * 90; }
            else if (f.k === 'plongeur') { f.x -= (150 + wave * 6) * dt; if (f.x < W - 120) f.y += clamp(S.y - f.y, -160 * dt, 160 * dt); }
            else if (f.k === 'tourelle') { if (f.x > W - 90) f.x -= 140 * dt; else f.x -= 22 * dt; }
            else if (f.k === 'boss') { if (f.x > W - 110) f.x -= 60 * dt; f.y = H / 2 + Math.sin(f.t * 0.9) * 150; }
            f.cd -= dt;
            if (f.cd <= 0 && f.x < W - 10 && f.k !== 'drone') {
              if (f.k === 'boss') { for (let i = -3; i <= 3; i++) { const a = Math.PI + i * 0.2; bolts.push({ x: f.x - 30, y: f.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230 }); } f.cd = 1.3; }
              else { const dx = S.x - f.x, dy = S.y - f.y, d = Math.hypot(dx, dy) || 1; bolts.push({ x: f.x, y: f.y, vx: dx / d * (200 + wave * 6), vy: dy / d * (200 + wave * 6) }); f.cd = rnd(1.6, 2.8) - Math.min(0.8, wave * 0.05); }
            }
            if (Math.hypot(f.x - S.x, f.y - S.y) < f.r + S.r - 3) { hurt(); if (f.k !== 'boss') f.hp = 0; }
          }
          for (const s of shots) for (const f of foes) if (f.hp > 0 && Math.hypot(s.x - f.x, s.y - f.y) < f.r + 4) { f.hp--; s.x = W + 99; if (f.hp > 0) api.snd('tick', 0.2); }
          for (let i = foes.length - 1; i >= 0; i--) {
            const f = foes[i];
            if (f.hp <= 0) { score += f.pts; boom(f.x, f.y, f.k === 'boss' ? '#ffd740' : '#b2ff59', f.k === 'boss' ? 60 : 16); api.snd('boom', f.k === 'boss' ? 1 : 0.4); if (Math.random() < (f.k === 'boss' ? 1 : 0.08)) items.push({ x: f.x, y: f.y, k: Math.random() < 0.6 ? 'double' : 'bouclier' }); foes.splice(i, 1); }
            else if (f.x < -60) foes.splice(i, 1);
          }
          for (const b of bolts) { b.x += b.vx * dt; b.y += b.vy * dt; if (Math.hypot(b.x - S.x, b.y - S.y) < S.r - 2) { b.x = -99; hurt(); } }
          for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) bolts.splice(i, 1); }
          for (const it of items) { it.x -= 70 * dt; if (Math.hypot(it.x - S.x, it.y - S.y) < 24) { it.x = -99; if (it.k === 'double') S.pow = 2; else S.shield = 1; score += 100; api.snd('coin', 0.6); } }
          for (let i = items.length - 1; i >= 0; i--) if (items[i].x < -30) items.splice(i, 1);
        },
        draw(c) {
          c.fillStyle = '#02030c'; c.fillRect(0, 0, W, H);
          for (const s of stars) { c.fillStyle = s.s > 110 ? '#fff' : 'rgba(255,255,255,.5)'; c.fillRect(s.x, s.y, s.s > 110 ? 2 : 1, s.s > 110 ? 2 : 1); }
          const pg = c.createRadialGradient(520, 400, 10, 520, 400, 140); pg.addColorStop(0, '#2e7d32'); pg.addColorStop(1, '#0a1f0c');
          c.fillStyle = pg; c.beginPath(); c.arc(560 - (t * 3) % 900, 430, 130, 0, TAU); c.fill();
          for (const it of items) { c.fillStyle = it.k === 'double' ? '#ffea00' : '#40c4ff'; c.beginPath(); c.arc(it.x, it.y, 11, 0, TAU); c.fill(); txt(c, it.k === 'double' ? '2' : 'B', it.x, it.y + 1, 13, '#000'); }
          for (const s of shots) { c.fillStyle = '#b2ff59'; c.fillRect(s.x - 8, s.y - 2, 16, 4); }
          for (const b of bolts) { c.fillStyle = '#ff4081'; c.beginPath(); c.arc(b.x, b.y, 5, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, 2, 0, TAU); c.fill(); }
          for (const f of foes) {
            c.save(); c.translate(f.x, f.y);
            if (f.k === 'boss') {
              c.fillStyle = '#4a148c'; c.beginPath(); c.moveTo(-50, 0); c.lineTo(-10, -46); c.lineTo(46, -30); c.lineTo(46, 30); c.lineTo(-10, 46); c.closePath(); c.fill();
              c.fillStyle = '#ea80fc'; c.beginPath(); c.arc(-6, 0, 16, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-10, -3, 5, 0, TAU); c.fill();
              c.restore(); c.fillStyle = '#222'; c.fillRect(f.x - 50, f.y - 62, 100, 7); c.fillStyle = '#ff1744'; c.fillRect(f.x - 50, f.y - 62, 100 * f.hp / f.hp0, 7); continue;
            }
            const col = f.k === 'tourelle' ? '#ff9100' : f.k === 'plongeur' ? '#ff1744' : '#00e5ff';
            c.fillStyle = col; c.beginPath();
            if (f.k === 'drone') { c.moveTo(-14, 0); c.lineTo(4, -12); c.lineTo(14, 0); c.lineTo(4, 12); }
            else if (f.k === 'plongeur') { c.moveTo(-16, 0); c.lineTo(10, -11); c.lineTo(4, 0); c.lineTo(10, 11); }
            else { c.rect(-14, -14, 28, 28); }
            c.closePath(); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(-2, 0, 4, 0, TAU); c.fill();
            c.restore();
          }
          if (!ended && !(S.inv > 0 && (t * 12 | 0) % 2)) {
            c.save(); c.translate(S.x, S.y);
            c.fillStyle = '#ff6d00'; c.beginPath(); c.moveTo(-14, -5); c.lineTo(-24 - Math.random() * 8, 0); c.lineTo(-14, 5); c.fill();
            c.fillStyle = '#eceff1'; c.beginPath(); c.moveTo(18, 0); c.lineTo(-12, -13); c.lineTo(-6, 0); c.lineTo(-12, 13); c.closePath(); c.fill();
            c.fillStyle = '#40c4ff'; c.beginPath(); c.ellipse(4, 0, 6, 3.5, 0, 0, TAU); c.fill();
            if (S.shield > 0) { c.strokeStyle = 'rgba(64,196,255,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke(); }
            c.restore();
          }
          for (const b of bits) { c.globalAlpha = clamp(b.life * 2, 0, 1); c.fillStyle = b.col; c.fillRect(b.x - 2, b.y - 2, 4, 4); } c.globalAlpha = 1;
          led(c, String(score).padStart(7, '0'), 90, 22, 22, '#b2ff59'); txt(c, 'VAGUE ' + wave, W / 2, 22, 15, '#80d8ff');
          for (let i = 0; i < S.lives; i++) { c.fillStyle = '#eceff1'; c.beginPath(); c.moveTo(W - 30 - i * 26 + 9, 22); c.lineTo(W - 30 - i * 26 - 7, 14); c.lineTo(W - 30 - i * 26 - 7, 30); c.fill(); }
          if (flashT > 0) neon(c, flash, W / 2, H / 2 - 40, 34, '#b2ff59');
          if (ended) neon(c, 'PARTIE TERMINÉE', W / 2, H / 2, 42, '#ff4081');
        },
      };
    },
  });

  /* ============================================================ 6. Brique Folle : le casse-briques */
  GAMES.push({
    id: 'briques', name: 'Brique Folle', emoji: '🧱', color: '#ffea00', cost: 1, kind: 'Casse-briques',
    how: 'Renvoie la balle avec ta raquette (souris, doigt ou ← →) et casse toutes les briques. Espace ou un clic pour lancer. Attrape les bonus qui tombent : raquette large, trois balles, balle lente. 3 vies.',
    pad: ['left', 'right', 'a'],
    make(api) {
      const PADY = 444, BR = 7;
      const P = { x: W / 2, w: 96, wide: 0 };
      let balls = [], bricks = [], drops = [], lives = 3, score = 0, level = 0, ended = false, flashT = 0, flash = '', slow = 0;
      const LAYOUTS = [
        r => r < 6,
        (r, k) => r < 7 && (k + r) % 2 === 0,
        (r, k) => r < 8 && Math.abs(k - 6.5) + r * 0.6 < 7.5,
        (r, k) => r < 7 && k !== 6 && k !== 7,
      ];
      const COLS = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#00b0ff', '#d500f9', '#f50057', '#76ff03'];
      function build() {
        bricks = []; const f = LAYOUTS[level % LAYOUTS.length];
        for (let r = 0; r < 8; r++) for (let k = 0; k < 14; k++) if (f(r, k)) bricks.push({ x: 26 + k * 42, y: 70 + r * 20, w: 40, h: 18, hp: r === 0 && level > 0 ? 2 : 1, col: COLS[r % COLS.length] });
        flash = 'NIVEAU ' + (level + 1); flashT = 1.5; serve();
      }
      function serve() { balls = [{ x: P.x, y: PADY - BR - 1, vx: 0, vy: 0, stuck: true }]; }
      function speed() { return (330 + level * 30) * (slow > 0 ? 0.7 : 1); }
      build();
      return {
        step(dt) {
          if (flashT > 0) flashT -= dt; if (slow > 0) slow -= dt; if (P.wide > 0) P.wide -= dt;
          if (ended) return;
          const w = P.wide > 0 ? 150 : 96; P.w = lerp(P.w, w, Math.min(1, dt * 6));
          const k = (api.key('ArrowRight') || api.key('KeyD') || api.key('PadRight') ? 1 : 0) - (api.key('ArrowLeft') || api.key('KeyA') || api.key('KeyQ') || api.key('PadLeft') ? 1 : 0);
          if (k) P.x += k * 520 * dt; else if (api.ptr.on) P.x = lerp(P.x, api.ptr.x, Math.min(1, dt * 18));
          P.x = clamp(P.x, P.w / 2 + 6, W - P.w / 2 - 6);
          const launch = api.hit('Space') || api.hit('Enter') || api.hit('PadA') || api.ptr.hit || api.hit('ArrowUp');
          for (const b of balls) {
            if (b.stuck) { b.x = P.x; b.y = PADY - BR - 1; if (launch) { b.stuck = false; const a = -Math.PI / 2 + rnd(-0.35, 0.35); b.vx = Math.cos(a) * speed(); b.vy = Math.sin(a) * speed(); api.snd('hit', 0.4); } continue; }
            const n = 3, h = dt / n;
            for (let i = 0; i < n; i++) {
              b.x += b.vx * h; b.y += b.vy * h;
              if (b.x < BR + 4) { b.x = BR + 4; b.vx = Math.abs(b.vx); api.snd('wall', 0.2); }
              if (b.x > W - BR - 4) { b.x = W - BR - 4; b.vx = -Math.abs(b.vx); api.snd('wall', 0.2); }
              if (b.y < 52 + BR) { b.y = 52 + BR; b.vy = Math.abs(b.vy); api.snd('wall', 0.2); }
              if (b.vy > 0 && b.y + BR > PADY && b.y + BR < PADY + 14 && Math.abs(b.x - P.x) < P.w / 2 + BR) {
                const o = clamp((b.x - P.x) / (P.w / 2), -1, 1), a = -Math.PI / 2 + o * 1.05, s = speed();
                b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; b.y = PADY - BR; api.snd('hit', 0.5);
              }
              for (const br of bricks) {
                if (br.hp <= 0) continue;
                const nx = clamp(b.x, br.x, br.x + br.w), ny = clamp(b.y, br.y, br.y + br.h), dx = b.x - nx, dy = b.y - ny;
                if (dx * dx + dy * dy > BR * BR) continue;
                if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx); else b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy);
                br.hp--; api.snd(br.hp > 0 ? 'wall' : 'pop', 0.5);
                if (br.hp <= 0) { score += 50 + level * 10; if (Math.random() < 0.12) drops.push({ x: br.x + br.w / 2, y: br.y, k: pick(['large', 'triple', 'lente']) }); }
                break;
              }
            }
          }
          balls = balls.filter(b => b.y < H + 20);
          if (!balls.length) { lives--; api.snd('lose', 0.5); if (lives <= 0) { ended = true; setTimeout(() => api.over(score, Math.floor(score / 250), null, 'Niveau ' + (level + 1) + ' atteint'), 1200); return; } serve(); }
          for (const d of drops) {
            d.y += 150 * dt;
            if (d.y > PADY - 6 && d.y < PADY + 14 && Math.abs(d.x - P.x) < P.w / 2 + 10) {
              d.y = H + 99; api.snd('coin', 0.6);
              if (d.k === 'large') P.wide = 14; else if (d.k === 'lente') slow = 10;
              else { const src = balls.find(b => !b.stuck) || balls[0]; if (src) for (const a of [-0.5, 0.5]) balls.push({ x: src.x, y: src.y, vx: Math.cos(-Math.PI / 2 + a) * speed(), vy: Math.sin(-Math.PI / 2 + a) * speed(), stuck: false }); }
            }
          }
          drops = drops.filter(d => d.y < H + 20);
          if (bricks.every(b => b.hp <= 0)) { level++; score += 500; api.snd('win', 0.6); build(); }
        },
        draw(c) {
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d0b1e'); g.addColorStop(1, '#1d1340');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.strokeStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < W; x += 32) { c.beginPath(); c.moveTo(x, 50); c.lineTo(x, H); c.stroke(); }
          c.fillStyle = '#b0bec5'; c.fillRect(0, 48, W, 4); c.fillRect(0, 48, 4, H); c.fillRect(W - 4, 48, 4, H);
          for (const b of bricks) {
            if (b.hp <= 0) continue;
            c.fillStyle = b.hp > 1 ? '#cfd8dc' : b.col; c.fillRect(b.x, b.y, b.w, b.h);
            c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(b.x, b.y, b.w, 4); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(b.x, b.y + b.h - 4, b.w, 4);
          }
          for (const d of drops) { rr(c, d.x - 18, d.y - 8, 36, 16, 8); c.fillStyle = d.k === 'large' ? '#00e676' : d.k === 'triple' ? '#ff4081' : '#40c4ff'; c.fill(); txt(c, d.k === 'large' ? 'L' : d.k === 'triple' ? '3' : 'S', d.x, d.y + 1, 11, '#000'); }
          rr(c, P.x - P.w / 2, PADY, P.w, 12, 6); c.fillStyle = '#eceff1'; c.fill(); c.fillStyle = '#ff1744'; c.fillRect(P.x - P.w / 2 + 6, PADY + 4, 10, 4); c.fillRect(P.x + P.w / 2 - 16, PADY + 4, 10, 4);
          for (const b of balls) { c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, BR, 0, TAU); c.fill(); }
          led(c, String(score).padStart(6, '0'), 80, 24, 22, '#ffea00'); txt(c, 'NIVEAU ' + (level + 1), W / 2, 24, 15, '#80d8ff');
          for (let i = 0; i < lives; i++) { rr(c, W - 40 - i * 34, 18, 28, 8, 4); c.fillStyle = '#eceff1'; c.fill(); }
          if (balls.some(b => b.stuck) && !ended) txt(c, api.touch ? 'Touche l’écran pour lancer' : 'Espace ou clic pour lancer', W / 2, 400, 16, '#b0bec5', 'center', 700);
          if (flashT > 0) neon(c, flash, W / 2, 300, 38, '#ffea00');
          if (ended) neon(c, 'PARTIE TERMINÉE', W / 2, 300, 40, '#ff4081');
        },
      };
    },
  });

  /* ============================================================ 7. Tape-Taupe : les taupes qui sortent des trous */
  GAMES.push({
    id: 'taupe', name: 'Tape-Taupe', emoji: '🔨', color: '#8bc34a', cost: 1, kind: 'Adresse',
    how: 'Tape les taupes dès qu’elles sortent : clic, doigt, ou les touches 1 à 9 (comme le pavé numérique). La dorée vaut 3 points ; ne tape pas celle au casque (−2). 30 secondes.',
    pad: [],
    make(api) {
      const holes = [];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) holes.push({ x: 160 + k * 160, y: 170 + r * 108, up: 0, t: 0, life: 0, kind: 'taupe', hit: 0, state: 'down' });
      const KEYS = ['Digit7', 'Digit8', 'Digit9', 'Digit4', 'Digit5', 'Digit6', 'Digit1', 'Digit2', 'Digit3'];
      const NUMS = ['Numpad7', 'Numpad8', 'Numpad9', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad1', 'Numpad2', 'Numpad3'];
      let time = 30, score = 0, hits = 0, spawnT = 0.5, ended = false, ham = { x: W / 2, y: H / 2, t: 0 }, pops = [];
      function whack(i) {
        const h = holes[i]; ham.x = h.x + 30; ham.y = h.y - 40; ham.t = 0.18;
        if (h.state === 'up' || h.state === 'rise') {
          h.state = 'hit'; h.t = 0.35;
          const pts = h.kind === 'or' ? 3 : h.kind === 'casque' ? -2 : 1;
          score = Math.max(0, score + pts); if (pts > 0) hits++;
          pops.push({ x: h.x, y: h.y - 60, s: (pts > 0 ? '+' : '') + pts, t: 0.8, col: pts > 0 ? '#ffeb3b' : '#ff5252' });
          api.snd(pts > 0 ? 'bonk' : 'buzz', 0.8);
        } else api.snd('tick', 0.3);
      }
      return {
        step(dt) {
          if (ham.t > 0) ham.t -= dt;
          for (const p of pops) { p.t -= dt; p.y -= 40 * dt; } pops = pops.filter(p => p.t > 0);
          if (ended) return;
          time -= dt; if (time <= 0) { time = 0; ended = true; api.snd('buzz'); setTimeout(() => api.over(score, score, null, hits + ' taupes tapées'), 1100); return; }
          const pace = 1 + (30 - time) / 22;
          spawnT -= dt * pace;
          if (spawnT <= 0) {
            spawnT = rnd(0.35, 0.8);
            const free = holes.filter(h => h.state === 'down'); if (free.length) { const h = pick(free); h.state = 'rise'; h.t = 0; h.life = rnd(0.7, 1.25) / Math.sqrt(pace); const r = Math.random(); h.kind = r < 0.12 ? 'or' : r < 0.24 ? 'casque' : 'taupe'; }
          }
          for (const h of holes) {
            if (h.state === 'rise') { h.up = Math.min(1, h.up + dt * 7); if (h.up >= 1) { h.state = 'up'; h.t = h.life; } }
            else if (h.state === 'up') { h.t -= dt; if (h.t <= 0) h.state = 'sink'; }
            else if (h.state === 'sink' || h.state === 'hit') { if (h.state === 'hit') { h.t -= dt; if (h.t > 0) continue; } h.up = Math.max(0, h.up - dt * 6); if (h.up <= 0) h.state = 'down'; }
          }
          for (let i = 0; i < 9; i++) if (api.hit(KEYS[i]) || api.hit(NUMS[i])) whack(i);
          if (api.ptr.hit) { let best = -1, bd = 70; holes.forEach((h, i) => { const d = Math.hypot(api.ptr.x - h.x, api.ptr.y - (h.y - 20)); if (d < bd) { bd = d; best = i; } }); if (best >= 0) whack(best); }
          if (api.ptr.on && !api.touch) { ham.x = api.ptr.x + 30; ham.y = api.ptr.y - 30; }
        },
        draw(c) {
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3e2723'); g.addColorStop(1, '#1b0f0b');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          rr(c, 60, 92, W - 120, H - 112, 24); c.fillStyle = '#7cb342'; c.fill();
          c.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 60; i++) c.fillRect(70 + (i * 73) % (W - 140), 100 + (i * 41) % (H - 130), 3, 6);
          holes.forEach((h, i) => {
            c.fillStyle = '#2d1b12'; c.beginPath(); c.ellipse(h.x, h.y, 56, 20, 0, 0, TAU); c.fill();
            c.save(); c.beginPath(); c.rect(h.x - 60, h.y - 120, 120, 120); c.clip();
            if (h.up > 0) {
              const y = h.y + 46 - h.up * 82, hitt = h.state === 'hit';
              c.fillStyle = h.kind === 'or' ? '#ffca28' : '#8d6e63'; c.beginPath(); c.ellipse(h.x, y + 20, 34, 44, 0, 0, TAU); c.fill();
              c.fillStyle = h.kind === 'or' ? '#fff3c4' : '#d7ccc8'; c.beginPath(); c.ellipse(h.x, y + 34, 20, 22, 0, 0, TAU); c.fill();
              if (h.kind === 'casque') { c.fillStyle = '#fdd835'; c.beginPath(); c.arc(h.x, y + 4, 34, Math.PI, 0); c.fill(); c.fillRect(h.x - 40, y + 2, 80, 6); }
              c.fillStyle = '#111';
              if (hitt) { c.font = '900 16px system-ui'; c.textAlign = 'center'; c.fillText('x  x', h.x, y + 14); }
              else { c.beginPath(); c.arc(h.x - 11, y + 10, 4, 0, TAU); c.arc(h.x + 11, y + 10, 4, 0, TAU); c.fill(); }
              c.fillStyle = '#f06292'; c.beginPath(); c.ellipse(h.x, y + 22, 7, 5, 0, 0, TAU); c.fill();
              c.fillStyle = '#fff'; c.fillRect(h.x - 5, y + 28, 4, 6); c.fillRect(h.x + 1, y + 28, 4, 6);
              if (hitt) { c.fillStyle = '#ffeb3b'; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + h.t * 9; c.beginPath(); c.arc(h.x + Math.cos(a) * 30, y - 8 + Math.sin(a) * 8, 3, 0, TAU); c.fill(); } }
            }
            c.restore();
            c.fillStyle = '#5d4037'; c.beginPath(); c.ellipse(h.x, h.y + 4, 58, 14, 0, 0, Math.PI); c.fill();
            if (!api.touch) txt(c, String([7, 8, 9, 4, 5, 6, 1, 2, 3][i]), h.x + 58, h.y + 14, 13, 'rgba(255,255,255,.45)');
          });
          for (const p of pops) neon(c, p.s, p.x, p.y, 28, p.col);
          // le maillet
          c.save(); c.translate(ham.x, ham.y); c.rotate(ham.t > 0 ? -0.9 : -0.2);
          c.fillStyle = '#795548'; c.fillRect(-4, 0, 8, 64); c.fillStyle = '#e53935'; rr(c, -26, -18, 52, 26, 8); c.fill(); c.fillStyle = '#ffcdd2'; c.fillRect(-26, -12, 6, 14); c.fillRect(20, -12, 6, 14);
          c.restore();
          rr(c, 150, 12, 340, 62, 12); c.fillStyle = '#000'; c.fill(); c.strokeStyle = '#8bc34a'; c.lineWidth = 3; c.stroke();
          txt(c, 'POINTS', 230, 28, 12, '#c5e1a5'); led(c, String(score).padStart(3, '0'), 230, 54, 28, '#ffeb3b');
          txt(c, 'TEMPS', 410, 28, 12, '#c5e1a5'); led(c, String(Math.ceil(time)).padStart(2, '0'), 410, 54, 28, time < 6 ? '#ff5252' : '#69f0ae');
          if (ended) neon(c, 'TERMINÉ · ' + score + ' pts', W / 2, H / 2, 40, '#ffeb3b');
        },
      };
    },
  });

  /* ============================================================ 8. Frappe-Fort : la machine à coup de poing */
  GAMES.push({
    id: 'frappe', name: 'Frappe-Fort', emoji: '🥊', color: '#ff1744', cost: 1, kind: 'Force',
    how: 'L’aiguille balaie la jauge : frappe (Espace, clic ou doigt) quand elle est dans la zone rouge. Trois coups, la machine additionne. Plus tu es précis, plus tu cognes fort.',
    pad: ['a'],
    make(api) {
      let tryN = 0, needle = 0, dir = 1, speed = 1.1, phase = 'aim', t = 0, shown = 0, last = 0, total = 0, ended = false, pad = 0;
      const ZONE = [0.72, 0.86], results = [];
      return {
        step(dt) {
          t += dt; pad = Math.max(0, pad - dt * 2.2);
          if (ended) return;
          if (phase === 'aim') {
            needle += dir * speed * dt; if (needle > 1) { needle = 1; dir = -1; } if (needle < 0) { needle = 0; dir = 1; }
            if (api.hit('Space') || api.hit('Enter') || api.hit('PadA') || api.ptr.hit) {
              const mid = (ZONE[0] + ZONE[1]) / 2, acc = Math.max(0, 1 - Math.abs(needle - mid) / 0.5);
              const inZ = needle >= ZONE[0] && needle <= ZONE[1];
              last = Math.round(120 + acc * acc * 700 + (inZ ? 130 + Math.random() * 49 : Math.random() * 40));
              phase = 'hit'; t = 0; shown = 0; pad = 1; api.snd('punch', 1);
            }
          } else if (phase === 'hit') {
            shown = Math.min(last, shown + dt * Math.max(400, last * 1.6));
            if (Math.random() < dt * 30 && shown < last) api.snd('tick', 0.12);
            if (shown >= last && t > 1.0) {
              results.push(last); total += last; tryN++; api.snd(last > 850 ? 'win' : 'ding', 0.7);
              if (tryN >= 3) { ended = true; setTimeout(() => api.over(total, Math.floor(total / 120), null, 'Meilleur coup : ' + Math.max(...results) + ' kg'), 1500); }
              else { phase = 'aim'; speed += 0.45; needle = 0; dir = 1; }
            }
          }
        },
        draw(c) {
          const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1a0006'); g.addColorStop(1, '#3d000f');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          // la machine : la colonne, l'écran, le coussin qui bascule
          rr(c, 210, 40, 220, 420, 18); c.fillStyle = '#212121'; c.fill(); c.strokeStyle = '#ff1744'; c.lineWidth = 4; c.stroke();
          rr(c, 235, 60, 170, 70, 10); c.fillStyle = '#000'; c.fill();
          led(c, String(Math.round(phase === 'hit' ? shown : last)).padStart(3, '0'), 320, 96, 50, '#ff1744');
          txt(c, 'kg', 395, 116, 14, '#ff8a80');
          c.save(); c.translate(320, 250); c.rotate(-pad * 1.2);
          c.fillStyle = '#b71c1c'; c.beginPath(); c.ellipse(0, -60, 46, 60, 0, 0, TAU); c.fill();
          c.fillStyle = '#e53935'; c.beginPath(); c.ellipse(-8, -70, 30, 40, 0, 0, TAU); c.fill();
          c.fillStyle = '#9e9e9e'; c.fillRect(-6, -6, 12, 30);
          c.restore();
          // le gant
          const gx = 120 + (phase === 'hit' ? Math.min(1, t * 8) * 150 : 0), gy = 200;
          c.fillStyle = '#d50000'; c.beginPath(); c.ellipse(gx, gy, 46, 38, 0, 0, TAU); c.fill(); c.fillStyle = '#ff5252'; c.beginPath(); c.ellipse(gx + 10, gy - 10, 26, 18, 0, 0, TAU); c.fill();
          c.fillStyle = '#fafafa'; c.fillRect(gx - 70, gy - 22, 28, 44);
          // la jauge
          rr(c, 470, 70, 46, 360, 12); c.fillStyle = '#111'; c.fill();
          c.fillStyle = '#ff1744'; c.fillRect(476, 70 + 354 * (1 - ZONE[1]) + 3, 34, 354 * (ZONE[1] - ZONE[0]));
          for (let i = 0; i <= 10; i++) { c.fillStyle = '#555'; c.fillRect(476, 76 + i * 34.8, 10, 2); }
          const ny = 76 + 348 * (1 - needle);
          c.fillStyle = '#ffeb3b'; c.beginPath(); c.moveTo(450, ny - 9); c.lineTo(472, ny); c.lineTo(450, ny + 9); c.fill(); c.fillRect(472, ny - 2, 46, 4);
          // les coups
          for (let i = 0; i < 3; i++) { rr(c, 40, 300 + i * 52, 140, 42, 8); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(); txt(c, 'Coup ' + (i + 1), 80, 321 + i * 52, 14, '#ff8a80'); led(c, results[i] != null ? String(results[i]) : '---', 145, 321 + i * 52, 20, '#fff'); }
          txt(c, 'TOTAL', 110, 40, 14, '#ff8a80'); led(c, String(total).padStart(4, '0'), 110, 70, 34, '#ffd740');
          if (phase === 'aim' && !ended) txt(c, api.touch ? 'Touche l’écran pour frapper !' : 'Espace ou clic pour frapper !', W / 2, H - 14, 16, '#ffcdd2', 'center', 700);
          if (ended) neon(c, 'TOTAL ' + total + ' kg', W / 2, 220, 42, '#ffd740');
          else if (phase === 'hit' && shown >= last && last > 850) neon(c, 'CHAMPION !', W / 2, 180, 38, '#ffd740');
        },
      };
    },
  });

  /* ============================================================ 9. Roule-Boule : la piste à boules et ses anneaux */
  GAMES.push({
    id: 'boule', name: 'Roule-Boule', emoji: '🎳', color: '#2979ff', cost: 1, kind: 'Piste à boules',
    how: 'Neuf boules à lancer dans les anneaux (10 à 50 points, 100 dans les petits trous des coins). Vise avec ← → ou la souris, puis tiens Espace (ou le doigt) et lâche : plus tu tiens, plus la boule monte haut.',
    pad: ['left', 'right', 'a'],
    make(api) {
      const LANE = { xb0: 210, xb1: 430, yb: 470, xt0: 250, xt1: 390, yt: 140 };
      const RINGS = [{ s: 50, x: 320, y: 196, r: 18 }, { s: 40, x: 320, y: 214, r: 32 }, { s: 30, x: 320, y: 232, r: 48 }, { s: 20, x: 320, y: 252, r: 64 }, { s: 10, x: 320, y: 274, r: 82 }];
      const CORNERS = [{ s: 100, x: 262, y: 170, r: 11 }, { s: 100, x: 378, y: 170, r: 11 }];
      let balls = 9, score = 0, aim = 0, adir = 1, power = 0, charging = false, roll = null, ended = false, msg = '', msgT = 0;
      return {
        step(dt) {
          if (msgT > 0) msgT -= dt;
          if (ended) return;
          if (!roll) {
            const k = (api.key('ArrowRight') || api.key('KeyD') || api.key('PadRight') ? 1 : 0) - (api.key('ArrowLeft') || api.key('KeyA') || api.key('KeyQ') || api.key('PadLeft') ? 1 : 0);
            if (k) aim = clamp(aim + k * dt * 1.1, -1, 1);
            else if (api.ptr.on && !api.touch) aim = clamp((api.ptr.x - 320) / 110, -1, 1);
            const hold = api.key('Space') || api.key('Enter') || api.key('PadA') || api.ptr.down;
            if (hold) { charging = true; power = Math.min(1.15, power + dt * 0.75); }
            else if (charging) {
              charging = false;
              const p = power + rnd(-0.05, 0.05), a = aim + rnd(-0.08, 0.08);
              roll = { t: 0, p, a, x: 320 + a * 90, y: 460, landed: false };
              power = 0; api.snd('throw', 0.6);
            }
          } else {
            roll.t += dt;
            const dur = 0.9;
            if (!roll.landed) {
              const k = Math.min(1, roll.t / dur), top = 430 - roll.p * 300;
              roll.y = 460 + (top - 460) * k; roll.x = 320 + roll.a * (90 - 50 * k);
              if (k >= 1) {
                roll.landed = true;
                let pts = 0;
                for (const h of CORNERS) if (Math.hypot(roll.x - h.x, roll.y - h.y) < h.r + 6) pts = 100;
                if (!pts) for (const r of RINGS) if (Math.hypot(roll.x - r.x, (roll.y - r.y) * 1.2) < r.r) { pts = r.s; break; }
                if (!pts && roll.y < 300) pts = 10;
                score += pts; msg = pts ? '+' + pts : 'Dans la gouttière…'; msgT = 1.1; api.snd(pts >= 50 ? 'win' : pts ? 'ding' : 'bonk', pts >= 50 ? 0.7 : 0.4);
                balls--; roll.end = roll.t + 0.9;
              }
            } else if (roll.t > roll.end) {
              roll = null;
              if (balls <= 0) { ended = true; setTimeout(() => api.over(score, Math.floor(score / 10), null, score + ' points en 9 boules'), 1000); }
            }
          }
        },
        draw(c) {
          c.fillStyle = '#07112a'; c.fillRect(0, 0, W, H);
          // la piste en perspective, la cage au fond
          c.fillStyle = '#6d4c41'; c.beginPath(); c.moveTo(LANE.xb0 - 30, LANE.yb); c.lineTo(LANE.xt0 - 20, LANE.yt); c.lineTo(LANE.xt1 + 20, LANE.yt); c.lineTo(LANE.xb1 + 30, LANE.yb); c.fill();
          const wood = c.createLinearGradient(0, LANE.yt, 0, LANE.yb); wood.addColorStop(0, '#d7a86e'); wood.addColorStop(1, '#f0c891');
          c.fillStyle = wood; c.beginPath(); c.moveTo(LANE.xb0, LANE.yb); c.lineTo(LANE.xt0, LANE.yt + 160); c.lineTo(LANE.xt1, LANE.yt + 160); c.lineTo(LANE.xb1, LANE.yb); c.fill();
          c.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 1; i < 8; i++) { const k = i / 8; c.fillRect(LANE.xb0 + (LANE.xb1 - LANE.xb0) * k - 1, LANE.yt + 160, 2, LANE.yb - LANE.yt - 160); }
          c.fillStyle = '#8d6e63'; c.beginPath(); c.moveTo(LANE.xt0, LANE.yt + 160); c.lineTo(LANE.xt0 + 10, LANE.yt + 140); c.lineTo(LANE.xt1 - 10, LANE.yt + 140); c.lineTo(LANE.xt1, LANE.yt + 160); c.fill();
          rr(c, LANE.xt0 - 6, LANE.yt - 10, LANE.xt1 - LANE.xt0 + 12, 170, 14); c.fillStyle = '#263238'; c.fill();
          for (let i = RINGS.length - 1; i >= 0; i--) { const r = RINGS[i]; c.fillStyle = i % 2 ? '#37474f' : '#455a64'; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.82, 0, 0, TAU); c.fill(); c.strokeStyle = '#2979ff'; c.lineWidth = 2; c.stroke(); }
          for (const r of RINGS) txt(c, String(r.s), r.x, r.y + r.r * 0.82 - 8, 11, '#bbdefb');
          for (const h of CORNERS) { c.fillStyle = '#000'; c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.fill(); c.strokeStyle = '#ffd740'; c.lineWidth = 2; c.stroke(); txt(c, '100', h.x, h.y - 18, 11, '#ffd740'); }
          // la flèche de visée, la jauge
          if (!roll && !ended) {
            const ax = 320 + aim * 90; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ax, 452); c.lineTo(320 + aim * 40, 330); c.stroke();
            c.fillStyle = '#e3f2fd'; c.beginPath(); c.arc(ax, 452, 13, 0, TAU); c.fill(); c.fillStyle = '#90caf9'; c.beginPath(); c.arc(ax - 4, 447, 4, 0, TAU); c.fill();
            rr(c, 470, 300, 26, 160, 8); c.fillStyle = '#111'; c.fill(); c.fillStyle = power > 1 ? '#ff5252' : '#40c4ff'; c.fillRect(474, 456 - Math.min(1.15, power) / 1.15 * 152, 18, Math.min(1.15, power) / 1.15 * 152);
            txt(c, 'force', 483, 290, 12, '#90caf9');
          }
          if (roll) { const sc = roll.landed ? 0.6 : 1 - Math.min(1, roll.t / 0.9) * 0.45; c.fillStyle = '#e3f2fd'; c.beginPath(); c.arc(roll.x, roll.y, 13 * sc, 0, TAU); c.fill(); }
          rr(c, 30, 30, 150, 80, 12); c.fillStyle = '#000'; c.fill(); c.strokeStyle = '#2979ff'; c.lineWidth = 3; c.stroke();
          txt(c, 'SCORE', 105, 48, 12, '#90caf9'); led(c, String(score).padStart(3, '0'), 105, 80, 34, '#ffd740');
          rr(c, W - 180, 30, 150, 80, 12); c.fillStyle = '#000'; c.fill(); c.stroke();
          txt(c, 'BOULES', W - 105, 48, 12, '#90caf9'); led(c, String(balls), W - 105, 80, 34, '#69f0ae');
          if (msgT > 0) neon(c, msg, W / 2, 110, 32, '#ffd740');
          if (ended) neon(c, 'TERMINÉ · ' + score, W / 2, 110, 38, '#ffd740');
        },
      };
    },
  });

  window.__fwArcadeGames = { W, H, list: GAMES, byId: id => GAMES.find(g => g.id === id), U, drawPlush, PLUSH };
})();
