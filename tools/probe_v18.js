// Test v18 : radars automatiques, radar de feu rouge, permis à points, auto-école.
// Usage : node probe_v18.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v18a', PORT = +(process.argv[3] || 8891), MODE = process.argv[4] || 'all';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = { fails: [] };
const BENIGN = /receiveShadows|__root__|Asset ?Container|common root|GPU stall|ReadPixels|WebGL: INVALID|Unable to load from cache|deprecated/i;
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) R.fails.push(name + ' ' + JSON.stringify(info)); };
(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], cons = [];
  page.on('pageerror', e => { errs.push(String(e).slice(0, 400)); log('[pageerror]', String(e).slice(0, 400)); });
  page.on('console', m => {
    const t = m.text();
    if (/fusion eco/i.test(t)) log('[console]', m.type(), t.slice(0, 300));
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(m.type() + ': ' + t.slice(0, 300));
  });
  await page.addInitScript(() => { window.open = () => null; try { if (!sessionStorage.getItem('ecoInit')) { localStorage.removeItem('fw-eco'); sessionStorage.setItem('ecoInit', '1'); } } catch (e) {} });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwEco && __fwEco.places.length > 20 && window.__fwTraffic && __fwTraffic.graph, null, { timeout: 200000, polling: 1000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  // chaque message affiché (pour vérifier ce que le joueur lit)
  await page.evaluate(() => { const M = __game.map, o = M.showToast.bind(M); window.__toasts = []; M.showToast = s => { window.__toasts.push(String(s)); return o(s); }; });
  const W = ms => page.waitForTimeout(ms);
  const tp = (x, z, y) => page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y == null ? 1.2 : y, z)); g.cc.setVelocity(S.Zero()); }, [x, z, y]);
  const shot = name => page.screenshot({ path: OUT + name + '.png' });
  const view = (px, py, pz, tx, ty, tz) => page.evaluate(([px, py, pz, tx, ty, tz]) => {
    const sc = __game.scene;
    if (!window.__mc) window.__mc = sc.activeCamera;
    if (!window.__vc) window.__vc = window.__mc.clone('vc');
    const c = window.__vc; c.mode = 0; c.minZ = 0.1; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0);
    c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c;
  }, [px, py, pz, tx, ty, tz]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const toasts = () => page.evaluate(() => window.__toasts.splice(0));
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 200 }).then(() => true).catch(() => false);
  const PM = () => page.evaluate(() => __fwEco.test.permis());
  const LOG = () => page.evaluate(() => __fwEco.test.radarLog());
  // monter dans un véhicule de la ville (F à côté de la portière)
  const enterKey = async (key, near) => {
    const v = await page.evaluate(([key, near]) => {
      let best = null, bd = 1e9;
      for (const v of __kitDbg.vehicles) {
        if (!v._fw || v._fw.key !== key || v.wrecked) continue;
        const d = Math.hypot(v.position.x - near[0], v.position.z - near[1]);
        if (d < bd) { bd = d; best = v; }
      }
      return best ? [best.position.x, best.position.z, best.yaw || 0] : null;
    }, [key, near]);
    if (!v) return false;
    await tp(v[0] - Math.cos(v[2]) * 2.1, v[1] + Math.sin(v[2]) * 2.1); await W(900);
    await page.evaluate(() => __press('KeyF'));
    return until(() => !!__kitDbg.car, null, 6000);
  };
  const leaveCar = async () => { await page.evaluate(() => __press('KeyF')); return until(() => !__kitDbg.car, null, 6000); };
  const carTo = (x, z, yaw) => page.evaluate(([x, z, yaw]) => { __kitDbg.car.teleport(x, z, yaw); }, [x, z, yaw]);
  // lancé : la voiture du joueur placée sur la route, déjà à la vitesse v (m/s) dans le sens yaw
  const launch = (x, z, yaw, v) => page.evaluate(([x, z, yaw, v]) => {
    const c = __kitDbg.car; if (!c || !c.teleport) return false;
    c.teleport(x, z, yaw);
    setTimeout(() => { try { c.body.setLinearVelocity(new __kitB.S(Math.sin(yaw) * v, 0, Math.cos(yaw) * v)); } catch (e) {} }, 60);
    return true;
  }, [x, z, yaw, v]);

  if (MODE === 'func' || MODE === 'all') {
    try {
      // ---- les radars dans la ville
      const rs = await page.evaluate(() => __fwEco.test.radars());
      const icons = await page.evaluate(() => __kitB.ar.icons.filter(i => i.label === '📸').map(i => i.name));
      check('4 speed cameras and a red-light camera, on the map', rs.length === 4 && icons.length === 5 && icons.includes('Radar de feu rouge'), { rs: rs.map(r => r.id + ':' + r.lim), icons });
      const lims = await page.evaluate(() => __fwEco.test.radars().map(r => { const ms = r.ax === 'z' ? __fwTraffic.limitAt(r.c, r.at[1]) : __fwTraffic.limitAt(r.at[0], r.c); return [r.lim, ms == null ? null : Math.round(ms * 3.6 / 10) * 10]; }));
      check('each camera enforces the limit of its road (50 in town, 80 on the bridges)', lims.every(([a, b]) => a === b), lims);
      const meshes = await page.evaluate(() => __game.scene.meshes.filter(m => /radarFlash|redFlash|radarBody|radarGlass/.test(m.name)).map(m => m.name));
      check('camera meshes built (body, glass, flash units)', meshes.filter(n => /radarFlash/.test(n)).length === 4 && meshes.some(n => /redFlash/.test(n)) && meshes.some(n => /radarBody/.test(n)), meshes);
      const solid = await page.evaluate(() => { const r = __fwEco.test.radars()[0]; const S = __kitB.S, Ray = __game.scene.activeCamera.getForwardRay(1).constructor; const h = __game.scene.pickWithRay(new Ray(new S(r.at[0] - 2, 1.5, r.at[1]), new S(1, 0, 0), 4), m => /_col$/.test(m.name)); return !!(h && h.hit); });
      check('the camera pole is solid', solid, solid);
      let pm = await PM();
      check('the driving licence starts with 12 points', pm.pts === 12 && !pm.inval && pm.n === 0, pm);

      // ---- un vrai passage : la citadine lancée à ~75 km/h vers le nord, devant le radar de l'avenue (sud)
      const inKia = await enterKey('kia', [-3.2, -60]);
      check('driving a car', inKia, inKia);
      const m0 = await money(); await toasts();
      await launch(3, -150, 0, 21);
      const hudOk = await until(() => { const h = __fwEco.test.limitHud(); return h.shown && h.lim === 50 && h.cam; }, null, 15000);
      const hud = await page.evaluate(() => __fwEco.test.limitHud());
      check('dashboard: limit 50 shown, camera ahead announced', hudOk, hud);
      await page.evaluate(() => __hold('KeyW', true));
      const flashed = await until(() => __fwEco.test.radarLog().length > 0, null, 30000);
      await page.evaluate(() => __hold('KeyW', false));
      let lg = await LOG(), t1 = await toasts(), m1 = await money(); pm = await PM();
      const e1 = lg[0] || {};
      check('driving past the camera too fast: flashed, fine and points (French scale)', flashed && e1.radar === 'avenue-sud' && e1.kmh >= 56 && e1.fine === (e1.kept - 50 < 20 ? 135 : e1.kept - 50 < 50 ? 135 : 1500) && e1.lost >= 1 && pm.pts === 12 - e1.lost && m0 - m1 === e1.fine,
        { e1, paid: m0 - m1, pts: pm.pts, t1 });
      check('the driver reads the speed, the limit, the fine and the points', t1.some(s => /📸 Flashé à \d+ km\/h \(limite 50, vitesse retenue \d+\) · amende 135 \$ · −\d point/.test(s)), t1);
      // le même radar ne flashe pas deux fois de suite pour un même passage
      await W(1500);
      lg = await LOG();
      check('one flash per pass', lg.length === 1, lg.length);

      // ---- sous la limite (36 km/h) : pas de flash, dans l'autre sens
      await page.evaluate(() => __fwEco.test.setPermis({ today: 0 }));
      // lancée à 12 m de la ligne du radar (z = −110) : la physique tourne au ralenti sous le moteur logiciel du test
      await launch(-3, -98, Math.PI, 10);
      const past = await until(() => __kitDbg.car && __kitDbg.car.position.z < -114, null, 60000);
      lg = await LOG();
      check('under the limit (36 km/h): not flashed', past && lg.length === 1, { past, n: lg.length });

      // ---- le pont de Palm Key : limite 80, flashé à 90 km/h → 68 $ et 1 point
      await launch(236, -146, Math.PI / 2, 25);
      const hb = await until(() => { const h = __fwEco.test.limitHud(); return h.shown && h.lim === 80; }, null, 15000);
      check('dashboard on the bridge: limit 80', hb, await page.evaluate(() => __fwEco.test.limitHud()));
      await page.evaluate(() => __hold('KeyW', true));
      const fb = await until(() => __fwEco.test.radarLog().length > 1, null, 30000);
      await page.evaluate(() => __hold('KeyW', false));
      lg = await LOG(); const e2 = lg[1] || {};
      check('bridge camera (80 km/h): small excess costs 68 $ and 1 point', fb && e2.radar === 'pont-palmkey' && e2.lim === 80 && (e2.kept - 80 >= 20 || (e2.fine === 68 && e2.lost === 1)), e2);

      // ---- le feu rouge du grand carrefour : on attend le rouge du sens nord-sud, puis on passe
      await carTo(3, -60, 0); await W(400);
      // le début du rouge (pas sa fin) : d'abord le vert, puis le rouge
      await until(() => { const s = __fwTraffic.signal(); return s && s.ns !== 'R'; }, null, 240000);
      const red = await until(() => { const s = __fwTraffic.signal(); return s && s.ns === 'R'; }, null, 240000);
      const n0 = (await LOG()).length; await toasts();
      if (red) await launch(3, -34, 0, 15);
      const fr = red && await until(n => __fwEco.test.radarLog().length > n, n0, 30000);
      lg = await LOG(); const e3 = lg[lg.length - 1] || {}; const t3 = await toasts();
      check('running the red light at the big crossroads: 135 $ and 4 points', red && fr && e3.kind === 'red' && e3.fine === 135 && e3.lost === Math.min(4, e3.pts + e3.lost), { red, e3, t3 });

      // ---- le vélo n'a pas de plaque : jamais flashé
      await carTo(4.5, 40, 0); await W(600);
      await leaveCar();
      const onBike = await enterKey('bicycle', [-8.4, 40]);
      const nb = (await LOG()).length;
      // lancé à 6 m de la ligne du radar (z = −110) : la physique tourne au ralenti sous le moteur logiciel du test
      const bl = onBike && await launch(3, -116, 0, 12);
      const bpast = bl && await until(() => __kitDbg.car && __kitDbg.car.position.z > -104, null, 60000);
      check('a bicycle is never flashed', onBike && bpast && (await LOG()).length === nb, { onBike, bl, bpast });
      if (onBike) await leaveCar();

      // ---- les points jusqu'à zéro : permis invalidé, puis la police
      await page.evaluate(() => __fwEco.test.setPermis({ pts: 3, inval: false, today: 0 }));
      await toasts();
      const z1 = await page.evaluate(() => __fwEco.test.radarTest(0, 90));
      await until(() => window.__toasts.some(s => /Permis invalidé/.test(s)), null, 12000);
      const t4 = await toasts(); pm = await PM();
      check('losing the last points: licence cancelled', z1 && z1.lost === 3 && pm.pts === 0 && pm.inval && t4.some(s => /Permis invalidé/.test(s)), { z1, pm, t4 });
      const z2 = await page.evaluate(() => __fwEco.test.radarTest(0, 70));
      await until(() => window.__toasts.some(s => /permis invalidé : la police/.test(s)), null, 12000);
      const t5 = await toasts(), wz = await page.evaluate(() => __fwEco.state.wanted);
      check('flashed without a valid licence: the police is after you', z2 && z2.stars >= 1 && wz >= 1 && t5.some(s => /permis invalidé : la police/.test(s)), { z2, wz, t5 });
      await page.evaluate(() => __fwEco.test.clearWanted());
      const big = await page.evaluate(() => { __fwEco.test.setPermis({ pts: 12, inval: false }); return __fwEco.test.radarTest(1, 110); });
      await until(() => window.__toasts.some(s => /Grand excès de vitesse/.test(s)), null, 12000);
      const wb = await page.evaluate(() => __fwEco.state.wanted), t6 = await toasts();
      check('50 km/h over the limit: 1 500 $, 6 points and the police', big && big.fine === 1500 && big.lost === 6 && big.stars === 1 && wb >= 1 && t6.some(s => /Grand excès de vitesse/.test(s)), { big, wb, t6 });
      await page.evaluate(() => __fwEco.test.clearWanted());

      // ---- l'auto-école : repasser le permis, puis un stage de points
      await page.evaluate(() => { __fwEco.test.setPermis({ pts: 0, inval: true }); __fwEco.test.set(5000, 25000); });
      const sch = await page.evaluate(() => __fwEco.places.find(p => p.id === 'auto-ecole'));
      check('the driving school is on the map, on the avenue', !!sch && sch.spots.length === 1 && (await page.evaluate(() => __kitB.ar.icons.some(i => i.name === 'Auto-école de l’Avenue'))), sch && { r: sch.r, spots: sch.spots });
      if (sch) {
        const sp = sch.spots[0];
        await tp(sp.at[0], sp.at[1]); await W(900);
        const lab = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
        await page.evaluate(() => __press('KeyF'));
        const opened = await until(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden; }, null, 6000);
        let p0 = await page.evaluate(() => __fwEco.test.school());
        check('F at the front desk opens the driving school', opened && /Auto-école/.test(lab || '') && /Auto-école/.test(p0.title) && /Repasser le permis/.test(p0.items[0]), { lab, title: p0.title, items: p0.items });
        await page.evaluate(() => __fwOmega.test.setClock(9));
        const mA = await money(); await toasts();
        await page.evaluate(() => __fwEco.test.click(0));
        await until(() => !__fwEco.test.sleeping(), null, 20000); await W(400);
        pm = await PM(); const mB = await money(), t7 = await toasts();
        check('retake the licence: 1 200 $, probationary licence with 6 points', pm.pts === 6 && pm.prob && !pm.inval && mA - mB === 1200 && t7.some(s => /Nouveau permis \(probatoire\) : 6 points/.test(s)), { pm, paid: mA - mB, t7 });
        await page.evaluate(() => { __fwEco.test.setPermis({ pts: 5 }); __fwOmega.test.setClock(9); });
        p0 = await page.evaluate(() => __fwEco.test.school());
        const mC = await money();
        await page.evaluate(() => __fwEco.test.click(0));
        await until(() => !__fwEco.test.sleeping(), null, 20000); await W(400);
        pm = await PM(); const mD = await money(), t8 = await toasts();
        check('points course: 250 $, +4 points', /Stage de récupération/.test(p0.items[0]) && pm.pts === 9 && mC - mD === 250 && pm.stage === pm.day && t8.some(s => /Stage terminé : 9 points/.test(s)), { first: p0.items[0], pm, paid: mC - mD, t8 });
        const p1 = await page.evaluate(() => __fwEco.test.school());
        check('one course per day', /Un stage par jour/.test(p1.items[0]), p1.items[0]);
        await page.evaluate(() => __fwEco.test.close());
      }

      // ---- les jours : un point de plus après une journée sans infraction (l'horloge passe minuit)
      await page.evaluate(() => __fwEco.test.setPermis({ pts: 9, today: 0, inval: false }));
      await page.evaluate(() => __fwOmega.test.setClock(23.9)); await W(3500);
      await page.evaluate(() => __fwOmega.test.setClock(0.2));
      const day = await until(() => __fwEco.test.permis().pts === 10, null, 20000);
      check('midnight after a day without offence: +1 point', day, await PM());
      await page.evaluate(() => __fwEco.test.setPermis({ today: 1 }));
      const nd = await page.evaluate(() => __fwEco.test.newDay());
      check('a day with an offence gives no point back', nd.pts === 10 && nd.today === 0, nd);
      await page.evaluate(() => __fwOmega.test.setClock(13));

      // ---- le menu K affiche le permis ; la sauvegarde le garde
      const k = await page.evaluate(() => { const p = __fwEco.test.garage(); __fwEco.test.close(); return p; });
      check('K menu shows the licence points', k && k.items.some(s => /🪪 Ton permis : 10 points sur 12/.test(s)), k && k.items.slice(-1));
      await W(1600);
      const sv = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('fw-eco')).permis; } catch (e) { return null; } });
      check('licence saved', sv && sv.pts === 10 && sv.n >= 5, sv);
    } catch (e) { check('radars', false, String(e).slice(0, 400)); }
    await page.evaluate(() => { __hold('KeyW', false); __fwEco.test.close(); }).catch(() => null);
  }

  if (MODE === 'views' || MODE === 'all') {
    if (await page.evaluate(() => !!__kitDbg.car)) await leaveCar();
    await page.evaluate(() => __fwOmega.test.setClock(13));
    const V = [
      ['rd_avenue', [-2, -96], [-2, 2.4, -94], [6.5, 3.2, -110]],
      ['rd_close', [4, -104], [3.6, 4.5, -106.6], [6.5, 4.3, -110]],
      ['rd_sign', [-3, -36], [-2.6, 1.9, -37.5], [-6.45, 2.1, -45]],
      ['rd_bridge', [258, -146], [256, 2.8, -144], [270, 3.6, -150.75]],
      ['rd_red', [-3, 26], [-3.2, 3.2, 24], [-6.7, 3.6, 11.8]],
      ['school_front', [-2, -108], [2.5, 3.2, -99], [-14, 2.8, -108]],
      ['school_in', [-13, -108], [-12.7, 1.8, -105.6], [-22, 1.4, -109.5]],
      ['school_desk', [-13, -110], [-12.6, 1.7, -110.5], [-15.6, 1.3, -104.8]],
    ];
    for (const [name, at, cam, tgt] of V) {
      try {
        await tp(at[0], at[1]); await W(2500);
        await view(...cam, ...tgt); await W(2500);
        await shot(name); log('view', name);
      } catch (e) { log('view fail', name, String(e).slice(0, 200)); }
    }
    // la nuit : le flash du radar de l'avenue
    try {
      await page.evaluate(() => __fwOmega.test.setClock(23)); await tp(-2, -96); await W(2500);
      await view(-2, 2.4, -94, 6.5, 3.2, -110); await page.evaluate(() => __fwEco.test.flashHold(0, true)); await W(2500);
      await shot('rd_night_flash'); log('view rd_night_flash');
      await page.evaluate(() => __fwEco.test.flashHold(0, false));
    } catch (e) { log('view fail night', String(e).slice(0, 200)); }
    await back();
    // le compteur dans la voiture : la limite et l'appareil photo
    try {
      await page.evaluate(() => __fwOmega.test.setClock(13));
      if (await enterKey('kia', [-3.2, -60])) {
        await carTo(3, -150, 0); await W(1500);
        await until(() => { const h = __fwEco.test.limitHud(); return h.shown && h.cam; }, null, 15000);
        await shot('hud_limit'); log('view hud_limit');
      }
    } catch (e) { log('view fail hud', String(e).slice(0, 200)); }
  }

  log('pageerrors', errs.length, 'console errors/warnings', cons.length);
  for (const c of cons.slice(0, 8)) log('  -', c);
  log('FAILS', R.fails.length);
  for (const f of R.fails) log('  - ' + f.slice(0, 300));
  fs.writeFileSync(OUT + 'result.json', JSON.stringify({ fails: R.fails, errs, cons }, null, 1));
  await browser.close(); srv.close && srv.close(); process.exit(0);
})().catch(e => { console.log('PROBE CRASH', e); process.exit(1); });
