// Test v25 : les passages piétons 🚸 — les passants traversent sur les bandes (au petit bonhomme vert au grand
// carrefour, ailleurs quand les voitures s'arrêtent pour eux), les voitures et les bus s'arrêtent avant les bandes,
// aucun véhicule ne passe sur quelqu'un qui traverse, et personne ne marche sur la chaussée en dehors des bandes.
// Usage : node probe_v25.js <round> <port> [traffic=off]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v25a', PORT = +(process.argv[3] || 8950), TRAFFIC = process.argv[4] !== 'traffic=off';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = { fails: [] };
const BENIGN = /receiveShadows|__root__|Asset ?Container|common root|GPU stall|ReadPixels|WebGL: INVALID|Unable to load from cache|deprecated/i;
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) R.fails.push(name + ' ' + JSON.stringify(info)); };
const errs = [], cons = [];

(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { await run(browser); } catch (e) { log('PROBE CRASH', String(e && e.stack || e).slice(0, 800)); R.fails.push('crash ' + String(e).slice(0, 200)); }
  log('pageerrors', errs.length, 'console errors/warnings', cons.length);
  for (const c of cons.slice(0, 12)) log('  ', c);
  for (const e of errs.slice(0, 6)) log('  ', e);
  log('FAILS', R.fails.length);
  for (const f of R.fails) log(' - ' + f);
  fs.writeFileSync(OUT + 'result.json', JSON.stringify({ fails: R.fails, errs, cons }, null, 1));
  await browser.close(); srv.close();
  process.exit(0);
})();

async function run(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => { errs.push(String(e).slice(0, 400)); log('[pageerror]', String(e).slice(0, 400)); });
  page.on('console', m => {
    const t = m.text();
    if (/fusion (traffic|eco: bus)/i.test(t)) log('[console]', m.type(), t.slice(0, 300));
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(m.type() + ': ' + t.slice(0, 300));
  });
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low' + (TRAFFIC ? '' : '&traffic=off'));
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwTraffic && __fwTraffic.ready && window.__fwLife && window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });

  const W = ms => page.waitForTimeout(ms);
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 250 }).then(() => true).catch(() => false);
  const tp = (x, z) => page.evaluate(([x, z]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, 1.2, z)); g.cc.setVelocity(S.Zero()); }, [x, z]);
  const view = (p, t) => page.evaluate(([px, py, pz, tx, ty, tz]) => { const sc = __game.scene; if (!window.__mc) window.__mc = sc.activeCamera; if (!window.__vc) window.__vc = window.__mc.clone('vc'); const c = window.__vc; c.mode = 0; c.minZ = 0.05; c.maxZ = 3000; c.fov = 0.9; c.upVector = new __kitB.S(0, 1, 0); c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c; }, [p[0], p[1], p[2], t[0], t[1], t[2]]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const shot = name => page.screenshot({ path: OUT + name + '.png' });

  // --- les passages, les feux pour piétons, les bus
  const T0 = await page.evaluate(() => ({ st: Object.assign({}, __fwTraffic.stats), list: __fwTraffic.xingList, bus: __fwEco.test.bus ? __fwEco.test.bus().gates : null }));
  const sigX = T0.list.filter(x => x.sig);
  log('  crossings', T0.list.length, 'signalised', sigX.length, 'nodes', [...new Set(T0.list.map(x => x.node))].length);
  check('crossings: one on each arm of every junction', T0.st.xings === T0.list.length && T0.list.length >= 8, { xings: T0.st.xings, err: T0.st.err });
  check('pedestrian lights: a red man and a green man at both ends of each crossing of the lights', sigX.length > 0 && T0.st.pedLights === sigX.length * 4, { pedLights: T0.st.pedLights, sigX: sigX.length });
  const busX = T0.bus ? T0.bus.filter(g => g === 'xing').length : 0;
  check('the bus line knows the crossings on its way', busX >= 4, { busX, gates: T0.bus && T0.bus.length });

  // le feu pour piétons et celui des voitures, relevés pendant tout le test : vert pour les piétons → rouge pour les voitures
  await page.evaluate(() => {
    const T = __fwTraffic, L = T.xingList.filter(x => x.sig);
    window.__pl = { n: 0, walk: 0, stop: 0, bad: 0, ex: null };
    setInterval(() => {
      for (const x of L) {
        const ped = T.pedLight(x.id), car = T.phase(x.node, x.grp);
        __pl.n++; if (ped === 'walk') __pl.walk++; else __pl.stop++;
        if (ped === 'walk' && car !== 'R') { __pl.bad++; __pl.ex = { id: x.id, ped, car }; }
      }
    }, 300);
    // un véhicule qui roule (plus de 1,5 m/s) sur quelqu'un qui traverse : il ne doit jamais y en avoir
    window.__xc = { n: 0, ex: [], samples: 0, crossing: 0 };
    setInterval(() => {
      const now = __fwLife.xing.now.filter(q => q.ph === 'cross' && q.st !== 'fall');
      __xc.samples++; __xc.crossing += now.length;
      for (const q of now) {
        for (const v of __kitDbg.vehicles) {
          const sp = Math.abs(v.speed || 0); if (sp < 1.5 || !v.size) continue;
          const dx = q.at[0] - v.position.x, dz = q.at[1] - v.position.z, y = v.yaw || 0;
          const fw = dx * Math.sin(y) + dz * Math.cos(y), lat = dx * Math.cos(y) - dz * Math.sin(y);
          if (Math.abs(fw) < v.size[2] / 2 + .5 && Math.abs(lat) < v.size[0] / 2 + .4) { __xc.n++; if (__xc.ex.length < 5) __xc.ex.push({ who: v._fwTraffic ? 'traffic' : (v === __kitDbg.car ? 'player' : 'kit'), kmh: Math.round(sp * 3.6), ped: q.at, car: [Math.round(v.position.x * 10) / 10, Math.round(v.position.z * 10) / 10], why: v._fwC ? v._fwC.why : null }); }
        }
        for (const o of __fwTraffic.extra) {
          const tg = o[4] || {}, sp = Math.hypot(tg.vx || 0, tg.vz || 0); if (sp < 1.5) continue;
          const ux = tg.vx / sp, uz = tg.vz / sp, dx = q.at[0] - o[0], dz = q.at[1] - o[1];
          const fw = dx * ux + dz * uz, lat = dx * uz - dz * ux;
          if (Math.abs(fw) < o[2] + .5 && Math.abs(lat) < o[3] + .4) { __xc.n++; if (__xc.ex.length < 5) __xc.ex.push({ who: 'bus', kmh: Math.round(sp * 3.6), ped: q.at, bus: [Math.round(o[0]), Math.round(o[1])] }); }
        }
      }
    }, 100);
  });

  // --- 1. au grand carrefour : il attend le petit bonhomme vert, traverse sur les bandes, continue de l'autre côté
  const X1 = sigX[0];
  const geo = id => page.evaluate(id => __fwTraffic.xings(0, 0, 1e7).find(q => q.id === id), id);
  const G1 = await geo(X1.id);
  // le joueur sur le trottoir, à 9 m du passage (le long de la route, loin du carrefour), du côté +a
  const off = G1.hw + 3;
  await tp(G1.x + G1.dx * 9 + G1.ax * off, G1.z + G1.dz * 9 + G1.az * off);
  const crowdOk = await until(() => __fwLife.crowd.active >= 3, null, 120000);
  check('the crowd is out around the Grand Carrefour', crowdOk, await page.evaluate(() => __fwLife.crowd));
  let c1 = null;
  for (const side of [1, -1]) { c1 = await page.evaluate(([id, side]) => __fwLife.test.cross(id, side), [X1.id, side]); if (c1 && typeof c1 === 'object') break; }
  check('a walker goes to the kerb of the crossing at the lights', !!c1 && typeof c1 === 'object', c1);
  if (c1 && typeof c1 === 'object') {
    const i1 = c1.i;
    const w = await page.evaluate(i => __fwLife.test.walker(i), i1);
    check('at the kerb, on the pavement, waiting', w && w.st === 'curb' && !w.road, w);
    const started = await until(i => { const q = __fwLife.test.walker(i); return q && q.ph === 'cross'; }, i1, 600000);
    const at = await page.evaluate(([i, id, node, grp]) => ({ w: __fwLife.test.walker(i), ped: __fwTraffic.pedLight(id), car: __fwTraffic.phase(node, grp) }), [i1, X1.id, X1.node, X1.grp]);
    check('he crosses on the green man, the cars have the red', started && at.ped === 'walk' && at.car === 'R', at);
    // une image : le passant sur les bandes, vu du trottoir
    if (started) {
      await W(2500);
      const q = (await page.evaluate(i => __fwLife.test.walker(i), i1)).at;
      await view([G1.x + G1.dx * 14 + G1.ax * (G1.hw + 2), 1.7, G1.z + G1.dz * 14 + G1.az * (G1.hw + 2)], [q[0], 1.2, q[2]]); await W(1500);
      await shot('crossing-lights'); await back();
    }
    let onBand = true;
    const t0 = Date.now();
    while (Date.now() - t0 < 300000) {
      const q = await page.evaluate(i => __fwLife.test.walker(i), i1), rc = await page.evaluate(() => __fwLife.onRoadCount());
      if (rc.xbad > 0) onBand = false;
      if (!q || q.ph !== 'cross') break;
      await W(1000);
    }
    const end = await page.evaluate(i => ({ w: __fwLife.test.walker(i), x: __fwLife.xing }), i1);
    check('he stayed on the zebra while crossing', onBand, end.w);
    check('across: back on the pavement, walking on', end.w && end.w.ph === null && !end.w.road && end.x.done >= 1, { w: end.w, done: end.x.done });
  }

  // --- 2. sans feux, sur l'avenue : il attend que les voitures s'arrêtent pour lui (ou soient loin), puis traverse
  const X2 = T0.list.filter(x => !x.sig).map(x => Object.assign({ d: Math.hypot(x.at[0], x.at[1] + 143) }, x)).sort((a, b) => a.d - b.d).find(x => x.d < 30) || T0.list.find(x => !x.sig);
  const G2 = await geo(X2.id);
  log('  avenue crossing', X2.id, X2.at, 'hw', G2.hw);
  await tp(G2.x + G2.dx * 9 + G2.ax * (G2.hw + 3), G2.z + G2.dz * 9 + G2.az * (G2.hw + 3));
  await W(4000);
  const s0 = await page.evaluate(() => Object.assign({}, __fwTraffic.stats));
  let c2 = null;
  for (const side of [1, -1]) { c2 = await page.evaluate(([id, side]) => __fwLife.test.cross(id, side), [X2.id, side]); if (c2 && typeof c2 === 'object') break; }
  check('a walker goes to the kerb of a crossing without lights', !!c2 && typeof c2 === 'object', c2);
  if (c2 && typeof c2 === 'object') {
    const i2 = c2.i;
    const started = await until(i => { const q = __fwLife.test.walker(i); return q && q.ph === 'cross'; }, i2, 400000);
    const w0 = await page.evaluate(i => __fwLife.test.walker(i), i2);
    check('the cars let him cross (he does not wait forever)', started, w0);
    const t0 = Date.now();
    while (Date.now() - t0 < 300000) { const q = await page.evaluate(i => __fwLife.test.walker(i), i2); if (!q || q.ph !== 'cross') break; await W(1000); }
    const end = await page.evaluate(i => __fwLife.test.walker(i), i2);
    check('across the avenue, back on the pavement', end && end.ph === null && !end.road, end);
  }

  // --- 3. la vie de la rue, quelques minutes près du grand carrefour : des gens traversent d'eux-mêmes
  await tp(G1.x + G1.dx * 9 + G1.ax * off, G1.z + G1.dz * 9 + G1.az * off);
  const amb = { on: 0, xbad: 0, n: 0, samples: 0, at: [] };
  const longPed = {};                     // une voiture arrêtée pour des piétons depuis longtemps (blocage ?)
  let worstPed = 0;
  const t3 = Date.now();
  while (Date.now() - t3 < (TRAFFIC ? 420000 : 300000)) {
    const r = await page.evaluate(() => ({ rc: __fwLife.onRoadCount(), cars: __fwTraffic.cars.map(c => ({ k: c.key, at: c.at, why: c.why, kmh: c.kmh })), clock: __fwTraffic.clock }));
    amb.samples++; amb.n += r.rc.n; amb.on += r.rc.on; amb.xbad += r.rc.xbad; if (r.rc.on && amb.at.length < 6) amb.at.push(r.rc.at);
    for (const c of r.cars) {
      const key = c.k + '@' + Math.round(c.at[0] / 4) + ',' + Math.round(c.at[1] / 4);
      if (c.why === 'ped' && c.kmh < 2) { longPed[key] = longPed[key] || r.clock; worstPed = Math.max(worstPed, r.clock - longPed[key]); }
      else delete longPed[key];
    }
    await W(3000);
  }
  const X3 = await page.evaluate(() => __fwLife.xing), S3 = await page.evaluate(() => Object.assign({}, __fwTraffic.stats));
  log('  street life', JSON.stringify({ x: Object.assign({}, X3, { now: X3.now.length }), amb: { samples: amb.samples, n: amb.n, on: amb.on, xbad: amb.xbad }, pedStops: S3.pedStops, pedYields: S3.pedYields, worstPed: +worstPed.toFixed(1) }));
  check('nobody walks on the roadway outside a zebra', amb.on === 0 && amb.xbad === 0, amb);
  check('people cross by themselves at the crossings', X3.starts >= 3 && X3.done >= 2, X3);
  check('few give up waiting', X3.gaveUp <= Math.max(1, X3.starts / 4), X3);
  if (TRAFFIC) {
    check('the cars stop or give way for people at the crossings', S3.pedStops + S3.pedYields > s0.pedStops + s0.pedYields || S3.pedStops + S3.pedYields > 0, { pedStops: S3.pedStops, pedYields: S3.pedYields });
    check('no car stays stuck in front of a crossing (no deadlock)', worstPed < 30, { worstPed });
  }
  const PL = await page.evaluate(() => window.__pl), XC = await page.evaluate(() => window.__xc);
  check('green man only while the cars have the red', PL.bad === 0 && PL.walk > 0 && PL.stop > 0, PL);
  check('no vehicle ever drives over someone on a crossing', XC.n === 0 && XC.crossing > 0, XC);

  // une image : les feux pour piétons du grand carrefour, vus du trottoir d'en face
  const A = [G1.x + G1.ax * (G1.hw + 0.9), G1.z + G1.az * (G1.hw + 0.9)], Bp = [G1.x - G1.ax * (G1.hw + 0.9), G1.z - G1.az * (G1.hw + 0.9)];
  await view([A[0] + G1.dx * 1.5, 1.65, A[1] + G1.dz * 1.5], [Bp[0] + G1.dx * 2.7, 2.1, Bp[1] + G1.dz * 2.7]); await W(1500);
  await shot('ped-lights'); await back();
  await view([G1.x + G1.dx * 30 + G1.ax * 2, 5, G1.z + G1.dz * 30 + G1.az * 2], [G1.x - G1.dx * 6, 0, G1.z - G1.dz * 6]); await W(1500);
  await shot('carrefour'); await back();
}
