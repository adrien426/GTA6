// Test v15 : stations-service ÉNERGIA et essence (consommation, réserve, panne sèche, pompe, bidon, dépannage).
// Usage : node probe_v15.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v15a', PORT = +(process.argv[3] || 8851), MODE = process.argv[4] || 'all';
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

  R.boot = await page.evaluate(() => ({ places: __fwEco.places.length, stations: __fwEco.test.stations(), icons: (__kitB.ar.icons || []).filter(i => i.label === '⛽').map(i => i.name), drive: !!(window.__fwDrive && __fwDrive.info) }));
  log('boot', JSON.stringify(R.boot));
  check('three stations, four pumps each', R.boot.stations.length === 3 && R.boot.stations.every(s => s.pumps.length === 4 && s.spots >= 10), R.boot.stations);
  check('stations on the map', R.boot.icons.length === 3, R.boot.icons);

  if (MODE === 'func' || MODE === 'all') {
    let gid = null;
    try {
      const vs = await page.evaluate(() => __fwEco.test.vehicles());
      const gar = vs.find(v => /^garage:/.test(v.id));
      gid = gar && gar.id;
      const f0 = gid && await page.evaluate(id => __fwEco.test.fuelOf(id), gid);
      check('garage car has fuel', !!gid && f0 > 1, { gid, f0 });
      // monter dedans, la jauge sous le compteur
      await tp(gar.at[0] + 1.8, gar.at[1]); await W(2500);
      await page.evaluate(([x, z]) => { const g = __game.player, S = __kitB.S; g.cc.setPosition(new S(x + 1.8, 1.2, z)); }, gar.at); await frames(3);
      await page.evaluate(() => __press('KeyF')); await W(1500);
      await page.waitForFunction(() => { const e = document.getElementById('eco-fuel'); return e && !e.hidden; }, null, { timeout: 12000, polling: 250 }).catch(() => null);
      const in1 = await page.evaluate(() => ({ inCar: !!__kitDbg.car, fuel: __fwEco.test.fuel(), hud: (() => { const e = document.getElementById('eco-fuel'); return e ? { shown: !e.hidden, txt: e.textContent } : null; })() }));
      check('fuel gauge in car', in1.inCar && in1.hud && in1.hud.shown && /L|VIDE/.test(in1.hud.txt), in1);
      // sur la grande route : pied au plancher (temps du jeu accéléré), la jauge baisse
      await page.evaluate(id => { const v = eval(id); v.teleport(-60, -3, -Math.PI / 2); }, car(gid)); await W(1500);
      const a0 = await page.evaluate(() => { __fwEco.test.fast(40); return __fwEco.test.fuel(); });
      await page.evaluate(() => { window.__kwMax = 0; window.__kwT = setInterval(() => { const i = __fwDrive.info(); if (i && i.kw > __kwMax) __kwMax = i.kw; }, 50); __hold('KeyW', true); });
      await W(3500);
      const a1 = await page.evaluate(() => { __hold('KeyW', false); clearInterval(__kwT); const r = { fuel: __fwEco.test.fuel(), kwMax: __kwMax, kmh: __fwDrive.info().kmh }; __fwEco.test.fast(1); return r; });
      check('engine burns fuel', a1.kwMax > 5 && a1.fuel.l < a0.l - 0.2, { before: a0.l, after: a1.fuel.l, kwMax: a1.kwMax, kmh: a1.kmh });
      // la réserve : un avertissement et le GPS vers la station la plus proche
      await page.evaluate(() => { const f = __fwEco.test.fuel(); __fwEco.test.fuel(f.cap * 0.1); }); await W(1500);
      const res = await page.evaluate(() => ({ toast: (__game.map.toast || {}).textContent, wp: window.__fwMap && __fwMap.waypoint, low: document.getElementById('eco-fuel').classList.contains('low') }));
      check('reserve warning + GPS', /Réserve/.test(res.toast || '') && !!res.wp && res.low, res);
      // panne sèche : arrêté, à fond, on n'avance pas
      await page.evaluate(id => { const v = eval(id); v.teleport(-80, -3, -Math.PI / 2); }, car(gid)); await W(1500);
      await page.evaluate(() => __fwEco.test.fuel(0)); await W(800);
      await page.evaluate(() => __hold('KeyW', true)); await W(3000);
      const dry = await page.evaluate(() => { const r = { fuel: __fwEco.test.fuel(), info: __fwDrive.info(), toast: (__game.map.toast || {}).textContent, hud: document.getElementById('eco-fuel').textContent }; __hold('KeyW', false); return r; });
      check('dry tank: engine dead', dry.fuel.dry && dry.info.dry && dry.info.kmh < 4 && /VIDE/.test(dry.hud), { fuel: dry.fuel, kmh: dry.info.kmh, hud: dry.hud, toast: dry.toast });
      check('dry tank toast', /Panne sèche/.test(dry.toast || ''), dry.toast);
      // le dépannage depuis tes véhicules (touche K) : 10 L apportés
      const resc = await page.evaluate(id => {
        __fwEco.test.set(0, 50000);
        const p = __fwEco.test.owned(id); const i = p ? p.items.findIndex(t => /Dépannage/.test(t)) : -1; const a = __fwEco.state;
        if (i >= 0) __fwEco.test.click(i);
        const b = __fwEco.state; __fwEco.test.close();
        return { i, items: p && p.items, paid: a.bank - b.bank, fuel: __fwEco.test.fuel() };
      }, gid);
      const want = resc.fuel ? Math.round(10 * (resc.fuel.type === 'sp95' ? 1.89 : resc.fuel.type === 'sp98' ? 1.99 : 1.79) + 35) : -1;
      check('roadside rescue 10 L', resc.i >= 0 && Math.abs(resc.fuel.l - 10.02) < 0.05 && !resc.fuel.dry && resc.paid === want, { i: resc.i, paid: resc.paid, want, l: resc.fuel && resc.fuel.l });
      await page.evaluate(() => __press('KeyF')); await W(1500);
      // la pompe : la voiture garée le long de la pompe 1 de la station Avenue Nord
      const pa = await page.evaluate(() => __fwEco.test.pumpAt('station-nord', 1));
      await tp(pa[0] + 3, pa[1] - 3); await W(2500);
      await page.evaluate(([id, x, z]) => { const v = eval(id); v.teleport(x + 2.4, z, 0); }, [car(gid), pa[0], pa[1]]); await W(1500);
      await page.evaluate(() => __fwEco.test.tp('station-nord', 'pump1a')); await W(800);
      const spot = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
      const pump = await page.evaluate(() => { __fwEco.test.set(0, 50000); const st = __fwEco.test.pump('station-nord', 1); return { st, fuel: __fwEco.test.fuel(), bank: __fwEco.state.bank }; });
      check('pump panel', /Pompe 1/.test(spot || '') && pump.st && /Pompe 1/.test(pump.st.title) && /Faire le plein/.test(pump.st.items[0]), { spot, st: pump.st });
      const price = pump.fuel ? Math.round((pump.fuel.cap - pump.fuel.l) * (pump.fuel.type === 'sp95' ? 1.89 : pump.fuel.type === 'sp98' ? 1.99 : 1.79)) : -1;
      await page.evaluate(() => { __fwEco.test.fast(10); __fwEco.test.click(0); });
      await W(400);
      const mid = await page.evaluate(() => ({ filling: __fwEco.test.filling(), bar: (() => { const b = document.getElementById('eco-bar'); return b && !b.hidden ? b.textContent : null; })() }));
      await page.waitForFunction(() => !__fwEco.test.filling(), null, { timeout: 90000, polling: 250 }).catch(() => null);
      await W(300);
      const full = await page.evaluate(() => { const r = { fuel: __fwEco.test.fuel(), bank: __fwEco.state.bank, filling: __fwEco.test.filling(), toast: (__game.map.toast || {}).textContent }; __fwEco.test.fast(1); return r; });
      check('fill up at the pump', full.fuel.l === full.fuel.cap && !full.filling && pump.bank - full.bank === price, { mid, paid: pump.bank - full.bank, price, fuel: full.fuel, toast: full.toast });
      const saved = await page.evaluate(id => __fwEco.test.savedFuel()[id], gid);
      check('owned car fuel saved', saved === full.fuel.cap, { saved });
      // une pompe sans voiture à côté
      const empty = await page.evaluate(() => { const st = __fwEco.test.pump('station-nord', 4); __fwEco.test.close(); return st; });
      check('pump without car', empty && empty.items.some(t => /Bidon/.test(t)) && empty.items.some(t => /Compris/.test(t)), empty);
      // la boutique : un bidon d'essence
      await page.evaluate(() => __fwEco.test.tp('station-nord', 'till')); await W(800);
      const tillSpot = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
      const shop = await page.evaluate(() => {
        __fwEco.test.setCan(''); __fwEco.test.set(1000, 50000);
        const p = __fwEco.test.go('station-nord', 'till'); const i = p.items.findIndex(t => /Bidon de 10 L · essence/.test(t)); const a = __fwEco.state;
        __fwEco.test.click(i); const b = __fwEco.state; __fwEco.test.close();
        return { title: p.title, items: p.items, i, paid: a.cash - b.cash, can: __fwEco.test.can() };
      });
      check('station shop + jerrycan', /caisse/.test(tillSpot || '') && shop.items.some(t => /Café/.test(t)) && shop.items.some(t => /Braquer/.test(t)) && shop.can === 'essence' && shop.paid === 28, { tillSpot, i: shop.i, paid: shop.paid, can: shop.can, n: shop.items.length });
      // verser le bidon : F près de la voiture vide (on ne monte pas dedans)
      await page.evaluate(() => __fwEco.test.fuel(0)); await W(300);
      const cp = await page.evaluate(id => { const v = eval(id); return [v.position.x, v.position.z]; }, car(gid));
      await tp(cp[0] - 1.6, cp[1] + 0.8); await W(1500);
      const canLabel = await page.evaluate(() => { const g = __game.player; return __fwEco.test.canSpot(g.position.x, g.position.z); });
      await page.evaluate(() => __press('KeyF')); await W(1500);
      const poured = await page.evaluate(() => ({ fuel: __fwEco.test.fuel(), can: __fwEco.test.can(), inCar: !!__kitDbg.car, toast: (__game.map.toast || {}).textContent }));
      check('pour jerrycan', !!canLabel && Math.abs(poured.fuel.l - 10) < 0.01 && !poured.fuel.dry && poured.can === '' && !poured.inCar, { canLabel, ...poured });
      // le mauvais carburant est refusé
      await page.evaluate(() => { __fwEco.test.setCan('gazole'); __fwEco.test.fuel(0); }); await W(400);
      await page.evaluate(() => __press('KeyF')); await W(1500);
      const wrong = await page.evaluate(() => ({ fuel: __fwEco.test.fuel(), can: __fwEco.test.can(), inCar: !!__kitDbg.car, toast: (__game.map.toast || {}).textContent }));
      check('wrong fuel refused', wrong.fuel.l === 0 && wrong.can === 'gazole' && !wrong.inCar && /Mauvais carburant/.test(wrong.toast || ''), wrong);
      await page.evaluate(() => { __fwEco.test.setCan(''); __fwEco.test.fuel(30); });
      // tes véhicules : le niveau d'essence dans la liste
      const gar2 = await page.evaluate(() => { const p = __fwEco.test.garage(); __fwEco.test.close(); return p; });
      check('garage list shows fuel', gar2 && gar2.items.some(t => /⛽ \d+ %/.test(t)), gar2 && gar2.items);
    } catch (e) { check('fuel', false, String(e).slice(0, 400)); }
  }

  if (MODE === 'views' || MODE === 'all') {
    const V = [
      ['st_nord_ext', [-12, 172], [4, 2.6, 166], [-22, 3, 192]],
      ['st_nord_lane', [-19.5, 175], [-19.5, 1.7, 175.5], [-19.5, 1.5, 200]],
      ['st_pump', [-14, 186.7], [-13.6, 1.75, 186.7], [-16.75, 1.5, 186.7]],
      ['st_totem', [-5, 162], [0, 2.0, 160], [-10.6, 3.5, 172.6]],
      ['st_shop', [-34.5, 186], [-33.8, 1.7, 185], [-37.5, 1.1, 193]],
      ['st_ouest_ext', [-175, -6], [-168, 2.6, 4], [-187, 3, -22]],
      ['st_sud_ext', [92, -150], [102, 2.6, -140], [86, 3, -166]],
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
      await page.evaluate(() => __fwOmega.test.setClock(22)); await tp(-12, 172); await W(3500);
      await view(4, 2.6, 166, -22, 3, 192); await W(1500); await shot('st_night'); await back();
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
