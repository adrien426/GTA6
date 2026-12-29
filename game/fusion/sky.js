// Fusion — le ciel comme dans la vie réelle : de vrais nuages qui avancent avec le vent (quelques cumulus quand il fait
// beau, un ciel chargé quand le temps se couvre, gris sombre sous la pluie), dorés au coucher du soleil, gris-bleu la
// nuit ; un ciel bleu nuit avec la lueur de la ville à l'horizon, des étoiles et la lune. Le ciel du jeu reste dessous.
(function () {
  'use strict';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const R = 470;                 // rayon des dômes (à l'intérieur de la boîte du ciel du jeu, 600 m)
  const H = 1500, L = 4200;      // nuages à 1 500 m d'altitude ; un motif tous les 4,2 km
  const N = PHONE ? 256 : 512;   // taille de la texture des nuages
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  let B = null, scene = null, built = false;
  let clouds = null, cloudTex = null, cloudMat = null, stars = null, starMat = null, moon = null, moonMat = null, glow = null, glowMat = null;
  let field = null, cover = -1, wantCover = 0.3, windU = 0, windV = 0, lastT = 0;
  const state = { cover: 0, alpha: 0, stars: 0, moon: 0, glow: 0, color: [1, 1, 1] };

  // champ de bruit « nuageux », qui se répète sans couture (bruit de valeur sur 6 octaves)
  function makeField(n) {
    const f = new Float32Array(n * n);
    let seed = 1337;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let amp = 1, tot = 0;
    for (let o = 0, g = 4; o < 6; o++, g *= 2, amp *= 0.5) {
      const lat = new Float32Array(g * g); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      const s = g / n;
      for (let y = 0; y < n; y++) {
        const fy = y * s, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % g) * g, r1 = ((y0 + 1) % g) * g;
        for (let x = 0; x < n; x++) {
          const fx = x * s, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), c0 = x0 % g, c1 = (x0 + 1) % g;
          const a = lat[r0 + c0] + (lat[r0 + c1] - lat[r0 + c0]) * sx, b = lat[r1 + c0] + (lat[r1 + c1] - lat[r1 + c0]) * sx;
          f[y * n + x] += (a + (b - a) * sy) * amp;
        }
      }
      tot += amp;
    }
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < f.length; i++) { f[i] /= tot; if (f[i] < mn) mn = f[i]; if (f[i] > mx) mx = f[i]; }
    for (let i = 0; i < f.length; i++) f[i] = (f[i] - mn) / (mx - mn);
    return f;
  }
  // couverture 0 (deux ou trois cumulus) … 1 (ciel couvert) : on redessine la texture
  function paintClouds(c) {
    const ctx = cloudTex.getContext(), img = ctx.createImageData(N, N), d = img.data;
    const t0 = lerp(0.64, 0.22, c) - 0.22 * smooth(0.75, 1, c), t1 = t0 + lerp(0.2, 0.34, c);
    const floor = 0.93 * smooth(0.82, 1, c);                     // sous la pluie : plus un coin de ciel bleu
    for (let i = 0; i < field.length; i++) {
      const v = field[i], a = Math.max(smooth(t0, t1, v), floor);
      const core = smooth(t0 + 0.08, t1 + 0.28, v);               // le cœur épais d'un nuage, vu de dessous, est plus sombre
      const sh = 255 * (1 - lerp(0.30, 0.42, c) * core);
      d[i * 4] = sh; d[i * 4 + 1] = sh; d[i * 4 + 2] = Math.min(255, sh * 1.02 + 2); d[i * 4 + 3] = 255 * a;
    }
    ctx.putImageData(img, 0, 0);
    cloudTex.update(false);
    cover = c; state.cover = Math.round(c * 100) / 100;
  }
  // un dôme : des anneaux du bas (sous l'horizon) jusqu'au zénith
  const ELEV = [-2, 0.5, 2, 3.5, 5, 6.5, 8, 10, 12, 14.5, 17, 20, 24, 29, 35, 42, 50, 60, 72, 84, 90];
  function dome(name, seg, uvOf, alphaOf, colorOf) {
    const pos = [], uv = [], col = [], idx = [];
    for (let k = 0; k < ELEV.length; k++) {
      const e = ELEV[k] * Math.PI / 180;
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * Math.PI * 2, dx = Math.cos(e) * Math.sin(a), dy = Math.sin(e), dz = Math.cos(e) * Math.cos(a);
        pos.push(dx * R, dy * R, dz * R);
        const t = uvOf(dx, dy, dz, j / seg, ELEV[k]); uv.push(t[0], t[1]);
        const cc = colorOf ? colorOf(ELEV[k]) : [1, 1, 1]; col.push(cc[0], cc[1], cc[2], alphaOf(ELEV[k]));
      }
    }
    const w = seg + 1;
    for (let k = 0; k < ELEV.length - 1; k++) for (let j = 0; j < seg; j++) {
      const a = k * w + j, b = a + 1, c = a + w, d2 = c + 1;
      idx.push(a, c, b, b, c, d2);
    }
    const m = new B.Re(name, scene);
    m.setVerticesData('position', new Float32Array(pos));
    m.setVerticesData('uv', new Float32Array(uv));
    m.setVerticesData('color', new Float32Array(col));
    m.setIndices(idx);
    m.hasVertexAlpha = true; m.useVertexColors = true;
    m.infiniteDistance = true; m.isPickable = false; m.applyFog = false;
    m.doNotSyncBoundingInfo = true; m.alwaysSelectAsActiveMesh = true;
    m.receiveShadows = false;
    return m;
  }
  function build() {
    B = window.__kitB; scene = B.scene;
    // la boîte du ciel du kit (dessinée en premier) n'écrit pas la profondeur : tout le reste passe devant elle.
    // (vue de l'intérieur, un de ses grands triangles peut recevoir une profondeur fausse sur certains GPU, et alors
    //  un pan de ciel bleu s'affichait par-dessus les murs d'une boutique)
    { const sb = scene.getMeshByName('sky'); if (sb && sb.material) sb.material.disableDepthWrite = true; }
    field = makeField(N);
    // les nuages
    cloudTex = new B.zo('fwCloudsT', { width: N, height: N }, scene, true);
    cloudTex.wrapU = cloudTex.wrapV = 1;                    // répétition
    cloudTex.hasAlpha = true; cloudTex.anisotropicFilteringLevel = 4;
    const S = H / L;
    clouds = dome('fwClouds', 64, (dx, dy, dz) => { const y = Math.max(dy, 0.035); return [dx / y * S, dz / y * S]; }, e => smooth(1.5, 16, e));
    cloudMat = new B.ms('fwCloudsM', scene);
    cloudMat.diffuseTexture = cloudTex; cloudMat.useAlphaFromDiffuseTexture = true;
    cloudMat.disableLighting = true; cloudMat.backFaceCulling = false; cloudMat.specularColor = new B.Ie(0, 0, 0);
    // sans éclairage, la couleur d'un matériau standard vient de sa couleur « émissive » (multipliée par la texture)
    cloudMat.emissiveColor = new B.Ie(1, 1, 1); cloudMat.diffuseColor = new B.Ie(0, 0, 0);
    cloudMat.fogEnabled = false; cloudMat.disableDepthWrite = true;
    cloudMat.alpha = 0.999;                                 // passe transparente (après le ciel opaque)
    clouds.material = cloudMat; clouds.alphaIndex = 2;
    paintClouds(0.3);
    // la nuit au-dessus d'une ville : bleu nuit au zénith, une lueur gris-orangé à l'horizon (les lumières de la ville)
    glow = dome('fwGlow', 32, () => [0, 0], e => 1 - smooth(60, 90, e) * 0.15, e => {
      const k = smooth(-2, 38, e);
      return [lerp(0.155, 0.018, k), lerp(0.135, 0.028, k), lerp(0.13, 0.068, k)];
    });
    glow.scaling.setAll(0.99);
    glowMat = new B.ms('fwGlowM', scene);
    glowMat.disableLighting = true; glowMat.emissiveColor = new B.Ie(1, 1, 1); glowMat.diffuseColor = new B.Ie(0, 0, 0); glowMat.specularColor = new B.Ie(0, 0, 0);
    glowMat.fogEnabled = false; glowMat.disableDepthWrite = true; glowMat.backFaceCulling = false; glowMat.alpha = 0;
    glow.material = glowMat; glow.alphaIndex = -1; glow.setEnabled(false);
    // les étoiles
    const st = new B.zo('fwStarsT', { width: 1024, height: 512 }, scene, true), c = st.getContext();
    c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512);
    let seed = 99; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < (PHONE ? 900 : 1600); i++) {
      const x = rnd() * 1024, y = rnd() * 512, b = Math.pow(rnd(), 3), r = 0.5 + b * 1.3;
      const tint = rnd(); c.fillStyle = `rgba(${200 + 55 * tint | 0},${215 + 30 * tint | 0},255,${0.35 + 0.65 * b})`;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    st.update(false); st.wrapU = 1; st.wrapV = 1;
    stars = dome('fwStars', 48, (dx, dy, dz, u, e) => [u * 3, e / 90 * 1.5], e => smooth(1, 14, e));
    starMat = new B.ms('fwStarsM', scene);
    starMat.emissiveTexture = st; starMat.disableLighting = true; starMat.diffuseColor = new B.Ie(0, 0, 0); starMat.specularColor = new B.Ie(0, 0, 0);
    starMat.opacityTexture = st; st.getAlphaFromRGB = true;
    starMat.fogEnabled = false; starMat.disableDepthWrite = true; starMat.backFaceCulling = false; starMat.alpha = 0;
    stars.material = starMat; stars.alphaIndex = 0; stars.setEnabled(false);
    // la lune (au même endroit que la lumière de la nuit : 32° de haut, à l'ouest-nord-ouest)
    const mt = new B.zo('fwMoonT', { width: 256, height: 256 }, scene, true), m = mt.getContext();
    const g = m.createRadialGradient(128, 128, 30, 128, 128, 128);
    g.addColorStop(0, 'rgba(235,240,255,0.55)'); g.addColorStop(0.35, 'rgba(200,215,255,0.16)'); g.addColorStop(1, 'rgba(180,200,255,0)');
    m.fillStyle = g; m.fillRect(0, 0, 256, 256);
    const g2 = m.createRadialGradient(118, 118, 4, 128, 128, 40);
    g2.addColorStop(0, '#fbfbf4'); g2.addColorStop(1, '#d9dccf');
    m.fillStyle = g2; m.beginPath(); m.arc(128, 128, 40, 0, Math.PI * 2); m.fill();
    m.fillStyle = 'rgba(120,125,130,0.22)';
    for (const [x, y, r] of [[112, 116, 11], [140, 124, 8], [124, 146, 9], [146, 146, 5], [108, 138, 5], [134, 104, 6]]) { m.beginPath(); m.arc(x, y, r, 0, Math.PI * 2); m.fill(); }
    mt.update(false); mt.hasAlpha = true;
    moon = B.yi.CreatePlane('fwMoon', { size: 56 }, scene);
    const me = 32 * Math.PI / 180, ma = 300 * Math.PI / 180;
    moon.position.set(Math.cos(me) * Math.sin(ma) * (R - 10), Math.sin(me) * (R - 10), Math.cos(me) * Math.cos(ma) * (R - 10));
    moon.billboardMode = 7; moon.infiniteDistance = true; moon.isPickable = false; moon.applyFog = false;
    moonMat = new B.ms('fwMoonM', scene);
    moonMat.emissiveTexture = mt; moonMat.opacityTexture = mt; mt.hasAlpha = true;
    moonMat.disableLighting = true; moonMat.diffuseColor = new B.Ie(0, 0, 0); moonMat.specularColor = new B.Ie(0, 0, 0);
    moonMat.fogEnabled = false; moonMat.disableDepthWrite = true; moonMat.alpha = 0;
    moon.material = moonMat; moon.alphaIndex = 1; moon.setEnabled(false);
    // le vent pousse les nuages ; ils glissent aussi quand tu te déplaces (ils sont loin au-dessus de toi)
    scene.onBeforeRenderObservable.add(frame);
    built = true;
    if (lastSky) sky(lastSky.p, lastSky.wk, lastSky.nightK, lastSky.sunElev);
  }
  function frame() {
    const now = performance.now(), dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0; lastT = now;
    const cam = scene.activeCamera; if (!cam) return;
    const wind = 9 + 14 * cover;                            // m/s à 1 500 m
    windU += dt * wind * 0.8 / L; windV += dt * wind * 0.6 / L;
    const p = cam.globalPosition || cam.position;
    cloudTex.uOffset = windU + p.x / L; cloudTex.vOffset = windV + p.z / L;
    // la couverture suit la météo, par petites touches (une texture redessinée de temps en temps)
    if (Math.abs(wantCover - cover) > 0.04 && now - (frame.paintT || 0) > 1500) { frame.paintT = now; paintClouds(cover + Math.sign(wantCover - cover) * Math.min(0.08, Math.abs(wantCover - cover))); }
  }
  let lastSky = null;
  // appelé par omega.js à chaque mise à jour du ciel (heure, météo)
  function sky(p, wk, nightK, sunElev) {
    lastSky = { p, wk, nightK, sunElev };
    state.wk = wk;                                          // (la pluie mouille les routes : fusion/fx.js)
    if (!built) return;
    // couverture : quelques nuages par beau temps, couvert quand ça se gâte, plafond bas sous la pluie
    wantCover = clamp01(0.3 + 0.55 * wk + (wk > 0.8 ? 0.15 * (wk - 0.8) / 0.2 : 0));
    // la hauteur du SOLEIL (la lumière du jeu, elle, devient la lune la nuit)
    const e = sunElev != null ? sunElev : (p.elev != null ? p.elev : 30), sun = p.sun || [1, 1, 1];
    const day = smooth(-4, 18, e);                          // 0 la nuit, 1 en plein jour
    const gold = smooth(-6, 4, e) * (1 - smooth(6, 24, e)); // lever, coucher
    // couleur : blanc le jour, doré/rosé au soleil couchant, gris-bleu la nuit (la lune et la ville les éclairent à peine)
    let r = lerp(0.15, 1.0, day), g = lerp(0.16, 1.0, day), b = lerp(0.21, 1.02, day);
    r = lerp(r, sun[0] * 1.15, gold * 0.75); g = lerp(g, sun[1] * 1.0, gold * 0.75); b = lerp(b, sun[2] * 0.95, gold * 0.75);
    const grey = lerp(1, 0.58, clamp01(wk));                // temps couvert : nuages gris
    r *= grey; g *= grey; b *= grey * 1.02;
    cloudMat.emissiveColor.set(r, g, b);
    state.color = [r, g, b].map(v => Math.round(v * 100) / 100);
    cloudMat.alpha = state.alpha = lerp(0.92, 0.98, wk) * lerp(0.75, 1, day);
    // le ciel de nuit de la ville (sous la pluie aussi : les nuages bas renvoient la lumière des rues)
    const gv = clamp01((nightK - 0.15) / 0.6);
    glowMat.alpha = state.glow = gv;
    if (glow.isEnabled() !== (gv > 0.01)) glow.setEnabled(gv > 0.01);
    // étoiles et lune : la nuit, cachées par un ciel couvert
    const sv = clamp01((nightK - 0.55) / 0.45) * (1 - clamp01(wk * 1.4));
    starMat.alpha = state.stars = sv * 0.9;
    if (stars.isEnabled() !== (sv > 0.01)) stars.setEnabled(sv > 0.01);
    const mv = clamp01((nightK - 0.35) / 0.4) * (1 - clamp01(wk * 1.1));
    moonMat.alpha = state.moon = mv;
    if (moon.isEnabled() !== (mv > 0.01)) moon.setEnabled(mv > 0.01);
  }
  const wait = setInterval(() => {
    if (window.__kitB && window.__kitB.scene && window.__game && window.__game.scene) { clearInterval(wait); try { build(); } catch (e) { console.warn('fusion: ciel', e); } }
  }, 500);
  window.__fwSky = { sky, get state() { return Object.assign({ built }, state); }, test: { paint: paintClouds } };
})();
