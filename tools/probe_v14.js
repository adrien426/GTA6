// Test v14 : pharmacies, hôtel, concession / marina / aéroclub / héliport (vol, achat, livraison, assurance, revente).
// Usage : node probe_v14.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v14a', PORT = +(process.argv[3] || 8841), MODE = process.argv[4] || 'all';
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
  const st = () => page.evaluate(() => __fwEco.state);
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

  R.boot = await page.evaluate(() => ({ places: __fwEco.places.length, state: __fwEco.state, vehicles: __fwEco.test.vehicles(), keysBtn: !!document.getElementById('eco-keys'), curbApi: !!(window.__fwTraffic && __fwTraffic.curbSpot), sleepTo: !!(window.__fwOmega && __fwOmega.sleepTo) }));
  log('boot places', R.boot.places, 'vehicles', R.boot.vehicles.length, 'cars', R.boot.state.cars, 'keys', R.boot.keysBtn, 'curb', R.boot.curbApi, 'sleepTo', R.boot.sleepTo);
  fs.writeFileSync(OUT + 'vehicles.json', JSON.stringify(R.boot.vehicles, null, 1));
  const byLot = {}; for (const v of R.boot.vehicles) { const k = v.lot || 'garage'; byLot[k] = (byLot[k] || 0) + 1; }
  log('by lot', JSON.stringify(byLot));
  check('vehicles scanned', R.boot.vehicles.length >= 20, byLot);
  check('garage car owned at start', R.boot.state.cars >= 1, R.boot.state.cars);
  check('api present', R.boot.keysBtn && R.boot.curbApi && R.boot.sleepTo);

  if (MODE === 'func' || MODE === 'all') {
    // ---------------- pharmacie
    try {
      await tp(-14, 157); await W(2500);
      await page.evaluate(() => __fwEco.test.tp('pharmacie-avenue', 'counter'));
      await W(800);
      const spot = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
      const r = await page.evaluate(() => {
        const g = __game.player; g.health = 50; g.bleed = 1;
        __fwEco.test.set(1000, 20000);
        const p = __fwEco.test.go('pharmacie-avenue', 'counter');
        const a = __fwEco.state;
        __fwEco.test.click(0);              // paracétamol
        const h1 = g.health;
        __fwEco.test.click(2);              // pansements
        const b = __fwEco.state, bl = g.bleed;
        __fwEco.test.close();
        return { title: p && p.title, n: p && p.items.length, first: p && p.items[0], paid: a.cash - b.cash, h1: Math.round(h1), bleed: bl };
      });
      check('pharmacy panel', r.n >= 9 && /Paracétamol/.test(r.first), { spot, title: r.title, n: r.n });
      check('pharmacy heals', r.h1 === 65 && r.paid === 13 && !(r.bleed > 0), r);
    } catch (e) { check('pharmacy', false, String(e)); }
    // ---------------- hôtel
    try {
      await tp(-272, -2); await W(3000);
      await page.evaluate(() => __fwEco.test.tp('hotel', 'desk'));
      await W(800);
      const spot = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
      // refus avec la police aux trousses
      const ref = await page.evaluate(() => {
        __fwEco.test.wanted(1);
        const p = __fwEco.test.go('hotel', 'desk'); const a = __fwEco.state;
        __fwEco.test.click(0); const b = __fwEco.state;
        __fwEco.test.close(); __fwEco.test.clearWanted();
        return { items: p && p.items.slice(0, 2), paid: a.cash - b.cash, sleeping: __fwEco.test.sleeping() };
      });
      check('hotel refuses when wanted', ref.paid === 0 && !ref.sleeping, ref);
      await W(1500);
      const r0 = await page.evaluate(() => {
        __fwOmega.test.setClock(22);
        const g = __game.player; g.health = 30;
        __fwEco.test.set(1000, 20000);
        const p = __fwEco.test.go('hotel', 'desk'); const a = __fwEco.state;
        __fwEco.test.click(0);
        return { title: p && p.title, items: p && p.items, cashA: a.cash, before: __fwOmega.state.time, wanted: a.wanted };
      });
      await W(600);
      await shot('hotel_sleep');
      await W(3200);
      const r1 = await page.evaluate(() => ({ time: __fwOmega.state.time, health: Math.round(__game.player.health), cash: __fwEco.state.cash, sleeping: __fwEco.test.sleeping(), panel: __fwEco.state.panel, toast: (__game.map.toast || {}).textContent }));
      check('hotel room', /^07:0/.test(r1.time) && r1.health === 70 && r0.cashA - r1.cash === 139 && !r1.sleeping && !r1.panel, { before: r0.before, wanted: r0.wanted, ...r1, paid: r0.cashA - r1.cash, n: r0.items && r0.items.length });
      await page.evaluate(() => __fwOmega.test.setClock(13));
    } catch (e) { check('hotel', false, String(e)); }
    // ---------------- concession : prix affiché, achat, vol, police
    try {
      const vs = await page.evaluate(() => __fwEco.test.vehicles());
      const kia = vs.find(v => /^showroom:kia:/.test(v.id));
      const other = vs.find(v => v.lot === 'showroom' && /^(showroom:(hatch|taxi|oldcar|classic):)/.test(v.id));
      check('showroom has kia + other', !!kia && !!other, { kia: kia && kia.id, other: other && other.id });
      // prix quand on s'approche à pied
      await tp(other.at[0] + 2.6, other.at[1]); await W(2500);
      const hint = await toastTxt();
      check('price toast near car', /🏷️/.test(hint), hint);
      // achat de la Kia
      await page.evaluate(() => __fwEco.test.set(0, 1000000));
      const buy = await page.evaluate(id => {
        const p = __fwEco.test.dealer('showroom');
        const v = __fwEco.test.vehicles().find(q => q.id === id);
        const i = p.items.findIndex(t => t.indexOf(v.name) >= 0 && t.indexOf('à toi') < 0);
        const a = __fwEco.state; __fwEco.test.click(i); const b = __fwEco.state;
        return { n: p.items.length, i, first: p.items[0], paid: a.bank - b.bank, cars: __fwEco.test.cars() };
      }, kia.id);
      await W(400);
      const after = await page.evaluate(() => __fwEco.state.panel);
      await page.evaluate(() => __fwEco.test.close());
      check('buy kia', buy.paid === 17900 && buy.cars.includes(kia.id), { ...buy, reopened: after && after.title });
      // monter dans sa Kia : pas d'étoile
      await tp(kia.at[0] + 1.7, kia.at[1]); await frames(3);
      await page.evaluate(() => __press('KeyF')); await W(1500);
      const in1 = await page.evaluate(id => { const D = __kitDbg; return { inCar: !!D.car, id: D.car && D.car._fwId, wanted: __fwEco.state.wanted }; }, kia.id);
      check('enter own kia, no police', in1.id === kia.id && !in1.wanted, in1);
      if (in1.inCar) { await page.evaluate(() => __press('KeyF')); await W(1500); }
      // voler l'autre voiture
      await tp(other.at[0] + 1.7, other.at[1]); await frames(3);
      await page.evaluate(() => __press('KeyF')); await W(1500);
      const in2 = await page.evaluate(() => { const D = __kitDbg; return { inCar: !!D.car, id: D.car && D.car._fwId, wanted: __fwEco.state.wanted, toast: (__game.map.toast || {}).textContent }; });
      check('steal showroom car -> wanted', in2.id === other.id && in2.wanted >= 2, in2);
      if (in2.inCar) { await page.evaluate(() => __press('KeyF')); await W(1500); }
      await page.evaluate(() => __fwEco.test.clearWanted()); await W(500);
      // véhicule de police
      const gov = await page.evaluate(() => { const v = __kitDbg.vehicles.find(q => q.chassis && /^car-(police|volvo)$/.test(q.chassis.name) && !q.wrecked); return v ? { at: [v.position.x, v.position.z], name: v.chassis.name, gov: v._fwGov } : null; });
      if (gov) {
        await tp(gov.at[0] + 1.8, gov.at[1]); await W(2500);
        await page.evaluate(([x, z]) => { const g = __game.player, S = __kitB.S; g.cc.setPosition(new S(x + 1.8, 1.2, z)); }, gov.at); await frames(3);
        await page.evaluate(() => __press('KeyF')); await W(1500);
        const in3 = await page.evaluate(() => { const D = __kitDbg; return { inCar: !!D.car, name: D.car && D.car.chassis.name, wanted: __fwEco.state.wanted }; });
        check('steal police car -> wanted', in3.inCar && in3.wanted >= 2, { gov, ...in3 });
        if (in3.inCar) { await page.evaluate(() => __press('KeyF')); await W(1500); }
        await page.evaluate(() => __fwEco.test.clearWanted()); await W(500);
      } else check('police car found', false, null);
      // ---------------- livraison près de moi
      await tp(9, 40); await W(3000);
      const curb = await page.evaluate(() => __fwEco.test.curb());
      const del = await page.evaluate(id => {
        const p = __fwEco.test.owned(id); const a = __fwEco.state;
        __fwEco.test.click(0); const b = __fwEco.state;
        return { items: p && p.items, paid: a.cash + a.bank - b.cash - b.bank };
      }, kia.id);
      await W(1500);
      const kpos = await page.evaluate(id => { const v = __fwEco.test.vehicles().find(q => q.id === id); const g = __game.player; return { at: v.at, d: Math.round(Math.hypot(v.at[0] - g.position.x, v.at[1] - g.position.z) * 10) / 10 }; }, kia.id);
      check('deliver kia to curb', del.paid === 150 && curb && Math.hypot(kpos.at[0] - curb[0], kpos.at[1] - curb[1]) < 2.5, { curb, ...kpos, paid: del.paid, items: del.items });
      await view(9, 2.2, 40, kpos.at[0], 0.8, kpos.at[1]); await W(800); await shot('deliver'); await back();
      // ---------------- assurance après destruction
      await page.evaluate(id => __fwEco.test.wreck(id), kia.id);
      await W(2500);
      const ins = await page.evaluate(id => {
        const p = __fwEco.test.owned(id); const a = __fwEco.state;
        __fwEco.test.click(0); const b = __fwEco.state;
        return { items: p && p.items, paid: a.cash + a.bank - b.cash - b.bank, nveh: __kitDbg.vehicles.length };
      }, kia.id);
      await W(5000);
      const ins2 = await page.evaluate(id => { const v = __fwEco.test.vehicles().find(q => q.id === id); return { v, nveh: __kitDbg.vehicles.length, cars: __fwEco.test.cars() }; }, kia.id);
      check('insurance new car', ins.paid === 900 && ins2.v && !ins2.v.wrecked && ins2.nveh === ins.nveh + 1 && ins2.cars.includes(kia.id), { items: ins.items && ins.items[0], paid: ins.paid, ...ins2 });
      // monter dans la neuve : pas de police
      if (ins2.v) {
        await tp(ins2.v.at[0] + 1.8, ins2.v.at[1]); await frames(3);
        await page.evaluate(([x, z]) => { const g = __game.player, S = __kitB.S; g.cc.setPosition(new S(x + 1.8, 1.2, z)); }, ins2.v.at); await frames(3);
        await page.evaluate(() => __press('KeyF')); await W(1500);
        const in4 = await page.evaluate(() => { const D = __kitDbg; return { inCar: !!D.car, id: D.car && D.car._fwId, wanted: __fwEco.state.wanted }; });
        check('enter insured car, no police', in4.id === kia.id && !in4.wanted, in4);
        if (in4.inCar) { await page.evaluate(() => __press('KeyF')); await W(1500); }
      }
      // ---------------- revente
      const sell = await page.evaluate(id => {
        const p = __fwEco.test.owned(id); const i = p.items.findIndex(t => /revendre/.test(t)); const a = __fwEco.state;
        __fwEco.test.click(i); const b = __fwEco.state;
        return { i, got: b.bank - a.bank, cars: __fwEco.test.cars() };
      }, kia.id);
      await W(1500);
      const home = await page.evaluate(id => { const v = __fwEco.test.vehicles().find(q => q.id === id); return v && v.at; }, kia.id);
      check('sell kia', sell.got === 9000 && !sell.cars.includes(kia.id) && home && Math.hypot(home[0] - kia.at[0], home[1] - kia.at[1]) < 1.5, { ...sell, home, orig: kia.at });
    } catch (e) { check('dealer', false, String(e).slice(0, 300)); }
    // ---------------- marina : achat d'un jet-ski et remorquage
    try {
      await tp(104, -14); await W(2500);
      const m = await page.evaluate(() => {
        __fwEco.test.set(0, 1000000);
        const p = __fwEco.test.dealer('marina'); const a = __fwEco.state;
        __fwEco.test.click(0); const b = __fwEco.state;
        __fwEco.test.close();
        return { n: p && p.items.length, first: p && p.items[0], paid: a.bank - b.bank, cars: __fwEco.test.cars() };
      });
      const boat = m.cars.find(id => /^marina:/.test(id));
      check('buy boat', !!boat && m.paid >= 13500, m);
      if (boat) {
        const r = await page.evaluate(id => {
          const p = __fwEco.test.owned(id); const a = __fwEco.state;
          __fwEco.test.click(0); const b = __fwEco.state;
          return { items: p && p.items, paid: a.bank - b.bank };
        }, boat);
        check('boat tow home', r.paid === 250, r);
      }
      for (const lot of ['aeroclub', 'heliport']) {
        const p = await page.evaluate(id => { const p = __fwEco.test.dealer(id); __fwEco.test.close(); return p; }, lot);
        check('dealer ' + lot, p && p.items.length >= 2, p && p.items);
      }
    } catch (e) { check('marina', false, String(e).slice(0, 300)); }
    // ---------------- touche K et bouton 🔑
    try {
      await W(1200);
      const btn = await page.evaluate(() => { const b = document.getElementById('eco-keys'); return b && !b.hidden; });
      await page.keyboard.press('KeyK'); await W(400);
      const k = await page.evaluate(() => __fwEco.state.panel);
      check('key K opens garage', btn && k && /Mes véhicules/.test(k.title), { btn, k });
      await page.evaluate(() => __fwEco.test.close());
    } catch (e) { check('keys', false, String(e)); }
  }

  if (MODE === 'views' || MODE === 'all') {
    const V = [
      ['pharma_av_ext', [-13, 157], [6, 3.2, 151], [-12, 3.5, 158]],
      ['pharma_av_in', [-14, 157], [-13.2, 1.7, 152.5], [-25.5, 1.3, 158]],
      ['pharma_w_ext', [-230, -6], [-238, 3.4, 6], [-229, 3.5, -12]],
      ['hotel_ext', [-262, 4], [-257, 2.4, 9.5], [-272, 11, -12]],
      ['hotel_lobby', [-272, -14], [-274, 1.7, -13.2], [-259.5, 1.4, -22]],
      ['showroom_desk', [55, 21.5], [55.5, 2.1, 17.5], [47.5, 1.2, 21.5]],
      ['showroom_tags', [62, 21.5], [62, 2.3, 21.5], [78, 0.9, 21.5]],
      ['marina_kiosk', [102.5, -22], [97.5, 2.4, -24.5], [102.5, 1.6, -17]],
      ['aero_kiosk', [-252, 218], [-246, 2.6, 222], [-252.5, 1.6, 211.8]],
      ['heli_kiosk', [34, -39], [34.6, 2.0, -38.2], [29.3, 1.6, -43.5]],
    ];
    for (const [name, at, cam, tgt] of V) {
      try {
        await tp(at[0], at[1]); await W(3500);
        await view(...cam, ...tgt); await W(1500);
        await shot(name);
        await back();
      } catch (e) { log('view', name, String(e).slice(0, 200)); }
    }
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
