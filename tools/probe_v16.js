// Test v16 : Atelier CHROME (peinture, moteur, freins, pneus, boîte, réparation, remise d'origine, sauvegarde).
// Usage : node probe_v16.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v16a', PORT = +(process.argv[3] || 8862), MODE = process.argv[4] || 'all';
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
  await page.waitForFunction(() => window.__fwEco && __fwEco.places.length > 20, null, { timeout: 200000, polling: 1000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  const W = ms => page.waitForTimeout(ms);
  const frames = n => page.evaluate(n => new Promise(r => { let k = 0; const sc = __kitB.scene; const o = sc.onAfterRenderObservable.add(() => { if (++k >= n) { sc.onAfterRenderObservable.remove(o); r(); } }); }), n);
  const tp = (x, z, y) => page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y == null ? 1.2 : y, z)); g.cc.setVelocity(S.Zero()); }, [x, z, y]);
  const toastTxt = () => page.evaluate(() => { const t = __game.map && __game.map.toast; return t && !t.hidden ? t.textContent : ''; });
  const shot = name => page.screenshot({ path: OUT + name + '.png' });
  const view = (px, py, pz, tx, ty, tz) => page.evaluate(([px, py, pz, tx, ty, tz]) => {
    const sc = __game.scene;
    if (!window.__mc) window.__mc = sc.activeCamera;
    if (!window.__vc) window.__vc = window.__mc.clone('vc');
    const c = window.__vc; c.mode = 0; c.minZ = 0.1; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0);
    c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c;
  }, [px, py, pz, tx, ty, tz]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const car = id => `__kitDbg.vehicles.find(v => v._fwId === ${JSON.stringify(id)})`;

  R.boot = await page.evaluate(() => ({ at: __fwEco.test.atelier(), icons: (__kitB.ar.icons || []).filter(i => i.label === '🔧').map(i => i.name), drive: !!(window.__fwDrive && __fwDrive.tune) }));
  log('boot', JSON.stringify(R.boot));
  check('atelier built (bays + desk)', !!R.boot.at && R.boot.at.bays.length === 2 && R.boot.at.spots.some(s => s[0] === 'desk'), R.boot.at);
  check('atelier on the map', R.boot.icons.length === 1 && R.boot.drive, R.boot.icons);
  const AT = R.boot.at;
  // les deux accès (route -> portes) : aucun obstacle physique (muret, distributeur, lampadaire...)
  const lanes = await page.evaluate(bays => {
    const pe = __game.scene.getPhysicsEngine && __game.scene.getPhysicsEngine(), S = __kitB.S, out = [];
    if (!pe || !pe.raycast) return { err: 'no physics raycast' };
    for (const [[x0], [x1]] of bays) for (let x = x0 + 0.9; x <= x1 - 0.9 + 1e-6; x += 0.9) for (const y of [0.45, 1.0]) {
      const r = pe.raycast(new S(x, y, -146), new S(x, y, -126.6));
      if (r && r.hasHit) out.push([+x.toFixed(1), y, +r.hitPointWorld.z.toFixed(2)]);
    }
    // témoin : le même rayon, devant le pilier entre les deux portes, doit toucher la façade (z = -126), sinon le test ne voit rien
    const c = pe.raycast(new S(96, 0.45, -146), new S(96, 0.45, -125.4));
    return { hits: out, ctrl: c && c.hasHit ? +c.hitPointWorld.z.toFixed(2) : null };
  }, AT ? AT.bays : []).catch(e => ({ err: String(e).slice(0, 200) }));
  check('both driveways clear (road to doors)', lanes && !lanes.err && lanes.hits.length === 0 && lanes.ctrl != null && Math.abs(lanes.ctrl + 126) < 0.6, lanes);
  const desk = AT && AT.spots.find(s => s[0] === 'desk');
  const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-6);
  const hexArr = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const settle = async () => { await W(250); await page.evaluate(() => __fwEco.test.close()); };
  const kOf = p => Math.min(5, Math.max(0.5, p / 50000)), tprice = (p, base) => Math.max(50, Math.round(base * kOf(p) / 50) * 50);

  if (MODE === 'func' || MODE === 'all') {
    let gid = null, mid = null;
    try {
      await page.evaluate(() => __fwEco.test.set(0, 1000000));
      // à pied au comptoir, sans véhicule à toi dans l'atelier : le chef d'atelier explique
      await tp(desk[1], desk[2]); await W(2500);
      const ds = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
      await page.evaluate(() => __press('KeyF')); await W(800);
      const p0 = await page.evaluate(() => ({ st: __fwEco.state.panel, note: (document.querySelector('#eco-panel .note') || {}).textContent || '' }));
      check('desk spot + empty workshop note', /Atelier CHROME/.test(ds || '') && p0.st && /Atelier CHROME/.test(p0.st.title) && /Amène un de tes véhicules/.test(p0.note), { ds, p0 });
      await page.evaluate(() => __fwEco.test.close());
      // la voiture du garage du jeu, dans la baie du pont élévateur ; on monte : arrêté, le menu de l'atelier s'ouvre
      const vs = await page.evaluate(() => __fwEco.test.vehicles());
      const gar = vs.find(v => /^garage:/.test(v.id)); gid = gar && gar.id;
      const bay1 = AT.inside;
      await page.evaluate(([id, x, z]) => { const v = eval(id); v.teleport(x, z, 0); }, [car(gid), bay1[0], bay1[1]]); await W(1500);
      await tp(bay1[0] - 2.2, bay1[1]); await W(1500);
      await page.evaluate(([x, z]) => { const g = __game.player, S = __kitB.S; g.cc.setPosition(new S(x - 1.9, 1.2, z)); }, bay1); await frames(3);
      await page.evaluate(() => __press('KeyF'));
      await page.waitForFunction(() => { const p = __fwEco.state.panel; return p && /Atelier CHROME/.test(p.title); }, null, { timeout: 15000, polling: 250 }).catch(() => null);
      const auto = await page.evaluate(() => ({ inCar: !!__kitDbg.car, st: __fwEco.state.panel }));
      check('drive in + stop: workshop menu opens', auto.inCar && auto.st && /Atelier CHROME · /.test(auto.st.title) && ['Peinture', 'Moteur', 'Freins', 'Pneus', 'Boîte'].every(w => auto.st.items.some(t => t.indexOf(w) >= 0)), auto);
      await page.evaluate(() => __fwEco.test.close());
      // la préparation : moteur niveau 2, freins sport, pneus semi-slicks, boîte rapide
      const gp = gar.price;
      const buyPart = (k, i) => page.evaluate(([id, k, i]) => { const st = __fwEco.test.tunePart(id, k); const a = __fwEco.state; __fwEco.test.click(i); const b = __fwEco.state; __fwEco.test.close(); return { st, paid: a.bank + a.cash - b.bank - b.cash }; }, [gid, k, i]);
      const e2 = await buyPart('e', 1); await settle(); const b1 = await buyPart('b', 0); await settle(); const t2 = await buyPart('t', 1); await settle(); const g1 = await buyPart('g', 0); await settle();
      await W(600);
      const tuned = await page.evaluate(id => ({ t: __fwEco.test.tuneOf(id), info: __fwDrive.info() }), gid);
      const want = [tprice(gp, 5000), tprice(gp, 1200), tprice(gp, 2200), tprice(gp, 2500)];
      check('engine/brakes/tyres/gearbox bought at the right price', e2.paid === want[0] && b1.paid === want[1] && t2.paid === want[2] && g1.paid === want[3], { paid: [e2.paid, b1.paid, t2.paid, g1.paid], want, items: e2.st && e2.st.items });
      const tu = tuned.info && tuned.info.tune;
      check('drive physics use the tuning', !!tuned.t && tuned.t.e === 2 && tuned.t.b === 1 && tuned.t.t === 2 && tuned.t.g === 1 && tu && near(tu.tk, 1.2, 1e-9) && near(tu.bk, 1.15, 1e-9) && near(tu.gk, 1.1, 1e-9) && near(tu.sk, 0.6, 1e-9), tuned);
      // la peinture (matériau « paint ») : rouge course
      const col0 = await page.evaluate(id => __fwEco.test.paintInfo(id), gid);
      const pr = await page.evaluate(id => { const st = __fwEco.test.tunePaint(id); const i = st.items.findIndex(t => /^\d*Rouge course/.test(t)); const a = __fwEco.state; __fwEco.test.click(i); const b = __fwEco.state; __fwEco.test.close(); return { i, n: st.items.length, paid: a.bank + a.cash - b.bank - b.cash }; }, gid);
      await settle();
      const col1 = await page.evaluate(id => __fwEco.test.paintInfo(id), gid);
      const rc = hexArr('#c1121f'), got = col1 && col1.col ? hexArr(col1.col) : [0, 0, 0];
      check('repaint (kit paint material) red', col0 && col0.kind === 'mat' && pr.paid === tprice(gp, 900) && col1.now === '#c1121f' && got.every((c, k) => Math.abs(c - rc[k]) <= 3), { col0, pr, col1 });
      // la sauvegarde
      await W(1800);
      const sv = await page.evaluate(id => (__fwEco.test.tuneSaved() || {})[id], gid);
      check('tuning saved', sv && sv.c === '#c1121f' && sv.e === 2 && sv.b === 1 && sv.t === 2 && sv.g === 1, sv);
      // la Muscle car (modèle GLB à palette) : achetée, garée dans la cabine, repeinte en bleu électrique
      await page.evaluate(() => __press('KeyF')); await W(1500);
      const mus = vs.find(v => /^showroom:muscle:/.test(v.id)); mid = mus && mus.id;
      const bm = await page.evaluate(name => { const p = __fwEco.test.dealer('showroom'); const i = p.items.findIndex(t => t.indexOf(name) >= 0 && t.indexOf('à toi') < 0); __fwEco.test.click(i); __fwEco.test.close(); return __fwEco.test.cars(); }, mus.name);
      await settle();
      const bay2 = AT.bays[1], bx = (bay2[0][0] + bay2[1][0]) / 2;
      await page.evaluate(([id, x, z]) => { const v = eval(id); v.teleport(x, z, 0); }, [car(mid), bx, bay1[1] + 2]); await W(1200);
      const pm = await page.evaluate(id => { const st = __fwEco.test.tunePaint(id); const i = st.items.findIndex(t => /^\d*Bleu électrique/.test(t)); const a = __fwEco.state; __fwEco.test.click(i); const b = __fwEco.state; __fwEco.test.close(); return { i, paid: a.bank + a.cash - b.bank - b.cash }; }, mid);
      await settle();
      await page.waitForFunction(id => { const r = __fwEco.test.paintInfo(id); return r && r.own; }, mid, { timeout: 20000, polling: 300 }).catch(() => null);
      const pi = await page.evaluate(id => __fwEco.test.paintInfo(id), mid);
      check('repaint (GLB palette) electric blue', bm.includes(mid) && pm.paid === tprice(mus.price, 900) && pi && pi.kind === 'pal' && pi.own && pi.n > 100 && JSON.stringify(pi.texel) === JSON.stringify(hexArr('#1d62d6')), { owned: bm.includes(mid), pm, pi });
      // les autres Muscle car gardent leur couleur (texture partagée intacte)
      const others = await page.evaluate(id => (__kitDbg.vehicles || []).filter(v => v._fwId !== id && ((v.chassis && v.chassis.name) || '') === 'car-muscle' && v.root).map(v => { const m = v.root.getChildMeshes(false).find(q => q.material && q.material.name === 'Color'); const t = m && (m.material.albedoTexture || m.material.diffuseTexture); return t ? t.getClassName() : 'none'; }), mid);
      check('other cars of the same model unchanged', others.length > 0 && others.every(c => c === 'Texture'), others);
      // un véhicule qui n'est pas à toi
      const kia = vs.find(v => /^showroom:kia:/.test(v.id));
      const nk = await page.evaluate(id => { const st = __fwEco.test.tuneOpen(id); const note = (document.querySelector('#eco-panel .note') || {}).textContent || ''; __fwEco.test.close(); return { st, note }; }, kia.id);
      check('not your vehicle: refused', /n’est pas à toi/.test(nk.note) && nk.st.items.length === 1, nk);
      // la réparation : une Sportive cabossée
      await page.evaluate(id => { const v = eval(id); v.damage = 0.4; }, car(gid));
      const rp = await page.evaluate(id => { const st = __fwEco.test.tuneOpen(id); const i = st.items.findIndex(t => /Réparation/.test(t)); const a = __fwEco.state; if (i >= 0) __fwEco.test.click(i); const b = __fwEco.state; __fwEco.test.close(); return { i, paid: a.bank + a.cash - b.bank - b.cash, dmg: __kitDbg.vehicles.find(v => v._fwId === id).damage }; }, gid);
      await settle();
      check('repair at the workshop', rp.i >= 0 && rp.paid === Math.round(150 + 0.4 * 2350) && rp.dmg < 0.02, rp);
      // les vues : la Sportive rouge sur le pont, la Muscle car bleue dans la cabine
      if (MODE === 'all') {
        await page.evaluate(() => __fwEco.test.close());
        await tp(desk[1], desk[2]); await W(2500);
        await view(bay1[0] + 2.6, 1.9, bay1[1] - 6.5, bay1[0], 0.8, bay1[1]); await W(1500); await shot('at_lift_red'); await back();
        await view(bx - 2.2, 2.0, bay1[1] - 5.5, bx, 0.8, bay1[1] + 2); await W(1500); await shot('at_booth_blue'); await back();
      }
      // revendre la Muscle car : la préparation part avec elle, elle reprend sa couleur
      const sold = await page.evaluate(id => { const st = __fwEco.test.owned(id); const i = st ? st.items.findIndex(t => /revendre/.test(t)) : -1; if (i >= 0) __fwEco.test.click(i); __fwEco.test.close(); return i; }, mid);
      await settle(); await W(600);
      const ps = await page.evaluate(id => ({ t: __fwEco.test.tuneOf(id), pi: __fwEco.test.paintInfo(id) }), mid);
      check('sold: tuning removed, original colour back', sold >= 0 && !ps.t && ps.pi && !ps.pi.own && ps.pi.shared && ps.pi.now === '' && ps.pi.texel && ps.pi.texel.every((c, k) => Math.abs(c - [111, 162, 113][k]) <= 6), { sold, ...ps });
      // tout remettre d'origine (la Sportive)
      const rs = await page.evaluate(id => { const st = __fwEco.test.tuneOpen(id); const i = st.items.findIndex(t => /remettre d’origine/.test(t)); if (i >= 0) __fwEco.test.click(i); __fwEco.test.close(); return { i, t: __fwEco.test.tuneOf(id), pi: __fwEco.test.paintInfo(id), info: __fwDrive.info(eval('__kitDbg.vehicles.find(v => v._fwId === ' + JSON.stringify(id) + ')')) }; }, gid);
      await settle();
      const c0 = col0 && col0.col ? hexArr(col0.col) : [0, 0, 0], c2 = rs.pi && rs.pi.col ? hexArr(rs.pi.col) : [255, 255, 255];
      check('reset to stock', rs.i >= 0 && !rs.t && rs.pi.now === '' && c2.every((c, k) => Math.abs(c - c0[k]) <= 2) && (!rs.info || (near(rs.info.tune.tk, 1) && near(rs.info.tune.sk, 1))), rs);
    } catch (e) { check('atelier', false, String(e).slice(0, 400)); }
    await page.evaluate(() => __fwEco.test.close()).catch(() => null);
  }

  if (MODE === 'views' || MODE === 'all') {
    const V = [
      ['at_ext', [93, -138], [86, 2.4, -147], [97, 3.4, -122]],
      ['at_front', [96, -136], [96, 1.8, -137.5], [96, 2.6, -120]],
      ['at_inside', [100.5, -127.5], [93.8, 2.2, -125.4], [88, 1.0, -112]],
      ['at_board', [92.4, -112.5], [93.2, 1.8, -116.4], [97.2, 2.1, -116.4]],
      ['at_desk', [89, -121], [92.6, 1.8, -125.3], [95.9, 1.4, -123.4]],
    ];
    for (const [name, at, cam, tgt] of V) {
      try {
        await tp(at[0], at[1]); await W(3500);
        await view(...cam, ...tgt); await W(1500);
        await shot(name);
        await back();
      } catch (e) { log('view', name, String(e).slice(0, 200)); }
    }
    try {
      await page.evaluate(() => __fwOmega.test.setClock(22)); await tp(93, -138); await W(3500);
      await view(86, 2.4, -147, 97, 3.4, -122); await W(1500); await shot('at_night'); await back();
      await page.evaluate(() => __fwOmega.test.setClock(13));
    } catch (e) { log('view night', String(e).slice(0, 200)); }
  }
  check('sign atlas not full', !cons.some(c => /atlas des enseignes plein/.test(c)), cons.filter(c => /atlas/.test(c)));
  R.errs = errs; R.cons = cons.slice(0, 40);
  R.end = await page.evaluate(() => __fwEco.state).catch(() => null);
  fs.writeFileSync(OUT + 'result.json', JSON.stringify(R, null, 1));
  log('pageerrors', errs.length, 'console errors/warnings', cons.length);
  for (const c of cons.slice(0, 12)) log('  ', c);
  log('FAILS', R.fails.length);
  for (const f of R.fails) log('  -', f.slice(0, 300));
  await browser.close(); srv.close();
})().catch(e => { console.error('PROBE CRASH', e); process.exit(1); });
