// Test netteté : l'image n'est plus jamais calculée plus petite que l'écran puis agrandie (c'est ce qui la rendait floue).
// Trois démarrages : un téléphone (écran 3x), un PC à écran fin en qualité « Haute », un PC ordinaire avec un ancien réglage.
// Usage : node probe_nettete.js <round> <port>
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'net-a', PORT = +(process.argv[3] || 8893);
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = { fails: [] };
const BENIGN = /receiveShadows|__root__|Asset ?Container|common root|GPU stall|ReadPixels|WebGL: INVALID|Unable to load from cache|deprecated/i;
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) R.fails.push(name + ' ' + JSON.stringify(info)); };
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);

(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [], cons = [];
  async function boot(ctxOpts, query, init) {
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    page.on('pageerror', e => { errs.push(String(e).slice(0, 400)); log('[pageerror]', String(e).slice(0, 400)); });
    page.on('console', m => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(m.type() + ': ' + t.slice(0, 300)); });
    await page.addInitScript(init || (() => { window.open = () => null; }));
    await page.goto('http://127.0.0.1:' + PORT + '/index.html' + query);
    await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
    await page.evaluate(() => document.getElementById('cs-ok').click());
    await page.waitForFunction(() => window.__fwEco && __fwEco.places.length > 20 && window.__fwPerf && __fwPerf.level >= 0, null, { timeout: 300000, polling: 1000 });
    await page.evaluate(() => { __fwPerf.test.hold = true; });                // le moteur logiciel du test est lent : on fige le niveau
    await page.waitForTimeout(4000);
    await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
    return { ctx, page };
  }
  const S = page => page.evaluate(() => __fwPerf.stats());
  const view = (page, px, py, pz, tx, ty, tz) => page.evaluate(([px, py, pz, tx, ty, tz]) => {
    const sc = __game.scene;
    if (!window.__mc) window.__mc = sc.activeCamera;
    if (!window.__vc) window.__vc = window.__mc.clone('vc');
    const c = window.__vc; c.mode = 0; c.minZ = 0.1; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0);
    c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c;
  }, [px, py, pz, tx, ty, tz]);
  // l'ancien réglage d'un téléphone (« basse » : 85 % de la taille de l'écran, sans filtre de netteté, brume d'avant)
  const oldLook = page => page.evaluate(() => {
    const e = __game.scene.getEngine(), dp = __game.scene.postProcessRenderPipelineManager.supportedPipelines.find(p => p._name === 'pipeline');
    e.setHardwareScalingLevel(1 / 0.85);
    if (dp) { dp.sharpenEnabled = false; dp.fxaaEnabled = true; }
    for (const t of __game.scene.textures) if (!t.isRenderTarget) t.anisotropicFilteringLevel = 4;
    if (!window.__ks0) { window.__ks0 = window.__kitSky; window.__kitSky = p => window.__ks0(Object.assign({}, p, { fogD: p.fogD * 32 / 22 })); }
    __fwOmega.test.setClock(13);
  });
  const newLook = (page, n) => page.evaluate(n => {
    if (window.__ks0) { window.__kitSky = window.__ks0; window.__ks0 = null; }
    __fwPerf.test.setLevel(n === 0 ? 1 : 0); __fwPerf.test.setLevel(n);       // repasse par un autre niveau pour tout réappliquer
    __fwOmega.test.setClock(13);
  }, n);

  try {
    // ===================== 1) un téléphone : écran 390 × 844, 3 pixels réels par pixel ======================
    {
      const { ctx, page } = await boot({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, '?traffic=off');
      let st = await S(page);
      const first = st.changes[0] || {};
      check('phone: detected, starts at the "moyenne" level', first.from === -1 && first.to === 2, { first, level: st.level, levelName: st.levelName });
      const rows = [];
      for (let n = 0; n <= 4; n++) {
        await page.evaluate(n => __fwPerf.test.setLevel(n), n);
        await page.waitForTimeout(600);
        st = await S(page);
        rows.push({ n, name: st.levelName, px: st.pxPerCss, render: st.render, sharpen: st.sharpen, fxaa: st.fxaa, msaa: st.msaa, aniso: st.aniso });
      }
      log('phone levels', JSON.stringify(rows));
      const want = [2, 1.75, 1.5, 1.3, 1.1];
      check('phone: every level computes the image at least as big as the screen (never upscaled)', rows.every(r => r.px >= 1 && r.render[0] >= 390 && r.render[1] >= 844), rows.map(r => [r.px, r.render]));
      check('phone: finer than the screen on a 3x display (2 → 1.1 pixels per screen pixel)', rows.every((r, i) => near(r.px, want[i], 0.02)), rows.map(r => r.px));
      check('phone: before, the light levels were 0.85 and 0.7 (blurry); now the lightest is 1.1', rows[3].px > 0.85 * 1.5 && rows[4].px > 0.7 * 1.5, [rows[3].px, rows[4].px]);
      check('sharpen filter on at every level, a bit stronger on the light levels', rows.every(r => r.sharpen > 0) && rows[4].sharpen > rows[0].sharpen, rows.map(r => r.sharpen));
      check('FXAA off with 4x MSAA (it only softened the picture), on otherwise', rows[0].fxaa === false && rows[0].msaa === 4 && rows.slice(1).every(r => r.fxaa === true), rows.map(r => [r.msaa, r.fxaa]));
      check('textures seen at an angle are filtered (anisotropic, 8 max on a phone)', rows[0].aniso === 8 && rows[2].aniso === 8 && rows[4].aniso === 4, rows.map(r => r.aniso));
      const tx = await page.evaluate(() => { const ts = __game.scene.textures.filter(t => !t.isRenderTarget && !t.isCube); return { n: ts.length, atLevel: ts.filter(t => t.anisotropicFilteringLevel === 4).length }; });
      check('the filtering is applied to the scene textures', tx.n > 20 && tx.atLevel >= tx.n * 0.9, tx);
      // une texture chargée plus tard reçoit le même filtrage
      await page.evaluate(() => __fwPerf.test.setLevel(2));
      const late = await page.evaluate(() => new Promise(res => {
        const T = __game.scene.textures.find(t => t.getClassName() === 'Texture');
        const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
        const t = new T.constructor(png, __game.scene);
        setTimeout(() => { res(t.anisotropicFilteringLevel); t.dispose(); }, 400);
      }));
      check('a texture loaded later gets the same filtering', late === 8, late);
      // l'heure ne passe plus sous l'argent (même coin de l'écran avant)
      const hud = await page.evaluate(() => { const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }; return { clock: r('om-clock'), money: r('eco-money') }; });
      const ov = hud.clock && hud.money && !(hud.clock[2] <= hud.money[0] || hud.money[2] <= hud.clock[0] || hud.clock[3] <= hud.money[1] || hud.money[3] <= hud.clock[1]);
      check('phone: the clock is no longer hidden under the money', !!hud.clock && !!hud.money && !ov, hud);
      // fond : la brume de la ville est plus légère (on voit plus loin), la pluie l'épaissit toujours
      const fog = await page.evaluate(() => ({ d: __game.scene.fogDensity, mode: __game.scene.fogMode }));
      check('the day haze is lighter (0.0022 instead of 0.0032)', fog.mode === 2 && fog.d > 0.0019 && fog.d < 0.0025, fog);
      // pivoter le téléphone : la définition suit
      await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(1500);
      st = await S(page);
      check('phone turned sideways: still sharp', near(st.pxPerCss, 1.5, 0.02) && st.render[0] >= 844, { px: st.pxPerCss, render: st.render });
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1500);

      // ---- avant / après, la même vue (avenue, auto-école, radar), en pixels réels du téléphone
      const VIEWS = [['avenue', 2.5, 1.7, -58, -9, 3.2, -104], ['far', 1, 26, 70, -4, 0, -240], ['shops', -3.5, 1.7, -96, -12, 3.6, -108]];
      for (const v of VIEWS) {
        await view(page, ...v.slice(1));
        await oldLook(page); await page.waitForTimeout(2500);
        await page.screenshot({ path: OUT + v[0] + '_before.png' });
        await newLook(page, 2); await page.waitForTimeout(2500);
        await page.screenshot({ path: OUT + v[0] + '_after.png' });
      }
      st = await S(page);
      log('phone after shots', JSON.stringify({ level: st.level, px: st.pxPerCss, render: st.render }));
      await ctx.close();
    }

    // ===================== 2) un PC à écran fin (2x), qualité « Haute » ======================
    {
      const { ctx, page } = await boot({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }, '?quality=high&traffic=off');
      let st = await S(page);
      check('"Haute": everything at the top, sharp (2 pixels per screen pixel, MSAA 4, no FXAA, sharpen, 16x filtering)', st.level === 0 && !st.auto && near(st.pxPerCss, 2) && st.msaa === 4 && st.fxaa === false && st.sharpen > 0 && st.aniso >= 8, st);
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForFunction(() => window.innerWidth === 1920, null, { timeout: 60000, polling: 300 }).catch(() => { });
      await page.waitForTimeout(800);
      st = await S(page);
      const mp = st.render[0] * st.render[1] / 1e6;
      check('big fine screen: the picture is capped near 4.2 million pixels (keeps the game fluid)', mp <= 4.3 && mp > 3.9 && st.pxPerCss > 1.3, { px: st.pxPerCss, render: st.render, mp: +mp.toFixed(2) });
      await ctx.close();
    }

    // ===================== 3) un PC ordinaire (1x) qui avait enregistré le niveau « économie » ======================
    {
      const { ctx, page } = await boot({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, '?traffic=off', () => {
        window.open = () => null;
        try { if (!sessionStorage.getItem('perfInit')) { localStorage.setItem('fw-perf-level', '4'); localStorage.setItem('fw-perf-migr', '13'); localStorage.removeItem('kit-quality'); sessionStorage.setItem('perfInit', '1'); } } catch (e) { }
      });
      let st = await S(page);
      const first = st.changes[0] || {};
      const migr = await page.evaluate(() => localStorage.getItem('fw-perf-migr'));
      check('old saved level is forgotten once: a PC starts again at "haute"', first.from === -1 && first.to === 1 && migr === '18', { first, migr });
      const px = [];
      for (let n = 0; n <= 4; n++) { await page.evaluate(n => __fwPerf.test.setLevel(n), n); await page.waitForTimeout(400); px.push((await S(page)).pxPerCss); }
      check('ordinary PC screen: every level draws exactly one pixel per screen pixel (before: 0.85 and 0.7)', px.every(v => near(v, 1)), px);
      await page.evaluate(() => __fwPerf.test.setLevel(4));
      await page.screenshot({ path: OUT + 'pc_eco.png' });
      await ctx.close();
    }
  } catch (e) { log('PROBE CRASH', String(e && e.stack || e).slice(0, 800)); R.fails.push('crash ' + String(e).slice(0, 200)); }

  log('pageerrors', errs.length, 'console errors/warnings', cons.length);
  cons.slice(0, 12).forEach(c => log(' -', c));
  log('FAILS', R.fails.length);
  R.fails.forEach(f => log(' -', f.slice(0, 300)));
  await browser.close(); srv.close && srv.close();
  process.exit(0);
})();
