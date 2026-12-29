'use strict';
// Bilan du match : relevées dix fois par seconde pendant le jeu (chez l'hôte comme chez l'invité, d'après ce
// que chacun voit), montrées à la fin avec deux cartes de chaleur vues de dessus.
const BILAN = {
  GX: 26, GZ: 34, cars: [], ball: null, last: null, acc: 0,
  reset(cars) {
    const N = this.GX * this.GZ;
    this.cars = cars.map(c => ({ c, time: 0, dist: 0, speed: 0, top: 0, used: 0, got: 0, boost: null, air: 0, sonic: 0, touches: 0, at: -9, heat: new Float32Array(N) }));
    this.ball = { top: 0, heat: new Float32Array(N), poss: [0, 0], side: [0, 0] }; this.last = null; this.acc = 0;
  },
  cell(x, z) { return clamp(Math.floor((z + AR.L) / (2 * AR.L) * this.GZ), 0, this.GZ - 1) * this.GX + clamp(Math.floor((x + AR.W) / (2 * AR.W) * this.GX), 0, this.GX - 1); },
  touch(c) { const r = this.cars.find(o => o.c === c); if (!r || G.phase !== 'play') return; if (this.last !== c || G.t - r.at > 0.5) r.touches++; r.at = G.t; this.last = c; },
  sample(dt) {
    const live = G.phase === 'play' && !G.drill && !G.viewing && !!this.ball;
    if (!live) { for (const r of this.cars) r.boost = null; return; }
    if ((this.acc += dt) < 0.1) return;
    const h = this.acc; this.acc = 0;
    for (const r of this.cars) {
      const c = r.c;
      if (c.dead > 0) { r.boost = null; continue; }
      const v = c.v.length(), d = r.boost == null ? 0 : c.boost - r.boost;
      r.time += h; r.dist += v * h * 0.32; r.speed += v * h * 1.152; r.top = Math.max(r.top, v * 1.152);
      if (d < 0 && d > -60) r.used -= d; else if (d > 0) r.got += d; // les remises à l'engagement ne comptent pas
      r.boost = c.boost; if (!c.grounded) r.air += h; if (c.sonic) r.sonic += h; r.heat[this.cell(c.p.x, c.p.z)] += h;
    }
    if (AR.pit) return;
    const b = this.ball; b.top = Math.max(b.top, ball.v.length() * 1.152); b.heat[this.cell(ball.p.x, ball.p.z)] += h;
    if (this.last) b.poss[this.last.team] += h;
    b.side[ball.p.z > 0 ? 0 : 1] += h; // l'équipe 0 attaque vers +z : le ballon y est dans le camp adverse
  },
  // la carte vue de dessus, son propre but en bas
  map(data, team) {
    const { GX, GZ } = this, W = 132, H = Math.round(W * (AR.L + AR.GD) / AR.W), c = el('canvas', 'heat'), g = c.getContext('2d'), k = window.devicePixelRatio > 1 ? 2 : 1;
    c.width = W * k; c.height = H * k; c.style.width = W + 'px'; c.style.height = H + 'px'; g.scale(k, k);
    const m = W / (2 * AR.W), flip = team === 1, X = x => W / 2 - (flip ? -x : x) * m, Y = z => H / 2 - (flip ? -z : z) * m;
    const shape = () => { const a = AR.K - AR.L, b = AR.K - AR.W; g.beginPath(); for (const [x, z] of [[a, AR.L], [AR.W, b], [AR.W, -b], [a, -AR.L], [-a, -AR.L], [-AR.W, -b], [-AR.W, b], [-a, AR.L]]) g.lineTo(X(x), Y(z)); g.closePath(); };
    g.fillStyle = '#132a1c'; shape(); g.fill();
    // les cases de chaleur, adoucies puis agrandies
    const soft = new Float32Array(data.length); let max = 0;
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { let s = 0, n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a >= 0 && a < GX && b >= 0 && b < GZ) { const w = x || y ? (x && y ? 1 : 2) : 4; s += data[b * GX + a] * w; n += w; } } soft[j * GX + i] = s / n; max = Math.max(max, s / n); }
    const small = el('canvas'); small.width = GX; small.height = GZ; const sg = small.getContext('2d'), im = sg.createImageData(GX, GZ);
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const v = max ? Math.sqrt(soft[j * GX + i] / max) : 0, o = ((flip ? j : GZ - 1 - j) * GX + (flip ? i : GX - 1 - i)) * 4;
      im.data[o] = 255; im.data[o + 1] = Math.round(225 - 180 * Math.max(0, v - 0.35) / 0.65); im.data[o + 2] = 30; im.data[o + 3] = Math.round(235 * Math.min(1, v * 1.15));
    }
    sg.putImageData(im, 0, 0);
    g.save(); shape(); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(small, X(flip ? -AR.W : AR.W), Y(flip ? -AR.L : AR.L), 2 * AR.W * m, 2 * AR.L * m); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; shape(); g.stroke(); g.beginPath(); g.moveTo(X(-AR.W), Y(0)); g.lineTo(X(AR.W), Y(0)); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 28 * m, 0, Math.PI * 2); g.stroke();
    for (const s of [1, -1]) {
      g.strokeStyle = TEAMS[s > 0 ? 1 : 0].css; g.lineWidth = 2;
      if (AR.hoop) { g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(X(HEX[k % 6][0] * AR.hoop.r), Y(s * AR.hoop.z + HEX[k % 6][1] * AR.hoop.r)); g.stroke(); }
      else g.strokeRect(Math.min(X(-AR.GW), X(AR.GW)), Math.min(Y(s * AR.L), Y(s * (AR.L + AR.GD))), 2 * AR.GW * m, AR.GD * m);
    }
    return c;
  },
  // le volet « Statistiques du match » de l'écran de fin
  render(box) {
    if (!this.ball || !this.cars.length || G.drill) return;
    const d = el('details', 'mstats'), sum = el('summary', '', 'Statistiques du match'); d.append(sum);
    const you = this.cars.find(r => isYou(r.c)) || this.cars[0], team = you.c.team;
    if (!AR.pit) {
      const share = (a, b) => a + b > 0 ? Math.round(a / (a + b) * 100) : 50, sumSt = (t, k) => this.cars.reduce((s, r) => s + (r.c.team === t ? r.c.st[k] : 0), 0);
      const rows = [['Possession', share(...this.ball.poss), 100 - share(...this.ball.poss), '%'], ['Présence dans le camp adverse', share(...this.ball.side), 100 - share(...this.ball.side), '%'], ['Tirs', sumSt(0, 'tir'), sumSt(1, 'tir'), ''], ['Arrêts', sumSt(0, 'arret'), sumSt(1, 'arret'), ''], ['Démolitions', sumSt(0, 'demo'), sumSt(1, 'demo'), ''], ['Touches de balle', this.teamTouches(0), this.teamTouches(1), '']];
      const bars = el('div', 'vsbars');
      for (const [name, a, b, u] of rows) {
        const row = el('div', 'vsbar'), line = el('p'), bar = el('i');
        line.append(el('b', '', a + u), el('span', '', name), el('b', '', b + u));
        bar.style.setProperty('--f', (a + b > 0 ? a / (a + b) : 0.5) * 100 + '%'); row.append(line, bar); bars.append(row);
      }
      d.append(bars, el('p', 'note', `Ballon le plus rapide : ${Math.round(this.ball.top)} km/h.`));
    }
    const t = el('table', 'many'), head = el('thead'), hr = el('tr'), body = el('tbody');
    for (const h of ['Joueur', 'km/h moy.', 'max', 'Boost', 'Air %', 'Super. %', 'Mètres']) hr.append(el('th', '', h));
    head.append(hr);
    for (const r of [...this.cars].sort((a, b) => a.c.team - b.c.team)) {
      const tr = el('tr', isYou(r.c) ? 'me' : ''), name = el('td'), dot = el('i'), s = Math.max(r.time, 0.1);
      dot.style.background = r.c.solo?.css || TEAMS[r.c.team].css; name.append(dot, document.createTextNode(isYou(r.c) ? 'Toi' : r.c.name)); tr.append(name);
      for (const v of [r.speed / s, r.top, r.used, r.air / s * 100, r.sonic / s * 100, r.dist]) tr.append(el('td', '', String(Math.round(v))));
      body.append(tr);
    }
    t.append(head, body); const wrap = el('div', 'twrap'); wrap.append(t); d.append(wrap);
    const maps = el('div', 'heats');
    const fig = (title, canvas) => { const f = el('figure'); f.append(canvas, el('figcaption', '', title)); return f; };
    maps.append(fig('Tes déplacements', this.map(you.heat, team)));
    if (!AR.pit) maps.append(fig('Le ballon', this.map(this.ball.heat, team)));
    d.append(maps); box.append(d);
  },
  teamTouches(t) { return this.cars.reduce((s, r) => s + (r.c.team === t ? r.touches : 0), 0); }
};
