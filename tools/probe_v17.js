// Test v17 : le métier de taxi (station, taxis de la compagnie, central, client en 3D, compteur, note, paiement, VTC).
// Usage : node probe_v17.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v17a', PORT = +(process.argv[3] || 8890), MODE = process.argv[4] || 'all';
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
  const TX = () => page.evaluate(() => __fwEco.test.taxi());
  const toasts = () => page.evaluate(() => window.__toasts.splice(0));
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 200 }).then(() => true).catch(() => false);
  const inCar = () => page.evaluate(() => !!__kitDbg.car);
  // monter dans le véhicule le plus proche (F à côté de la portière)
  const enter = async (x, z, yaw) => {
    const sx = x - Math.cos(yaw) * 2.1, sz = z + Math.sin(yaw) * 2.1;      // côté gauche du véhicule
    await tp(sx, sz); await W(900);
    await page.evaluate(() => __press('KeyF'));
    return until(() => !!__kitDbg.car, null, 6000);
  };
  const leaveCar = async () => { await page.evaluate(() => __press('KeyF')); return until(() => !__kitDbg.car, null, 6000); };
  // le véhicule du joueur à un endroit précis, arrêté (comme s'il y avait roulé)
  const carTo = (x, z, yaw) => page.evaluate(([x, z, yaw]) => { const c = __kitDbg.car; c.teleport(x, z, yaw); }, [x, z, yaw]);
  // une course complète : prendre le client puis le déposer (toujours avec le véhicule actuel)
  const ride = async (tag, meter) => {
    const out = {};
    await page.evaluate(() => __fwEco.test.taxiNow());
    out.got = await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'wait' && t.ride.client; }, null, 25000);
    let t = await TX(); out.wait = t.ride;
    if (!out.got) return out;
    out.wp = await page.evaluate(() => { const w = __fwMap.waypoint; return w ? [Math.round(w.x * 10) / 10, Math.round(w.z * 10) / 10] : null; });
    const r = t.ride;
    // on arrive le long du trottoir, juste devant le client
    await carTo(r.pick[0], r.pick[1], r.pick[2]); await W(400);
    out.board = await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'board'; }, null, 8000);
    t = await TX(); out.boarding = t.ride && t.ride.client;
    // la portière côté trottoir s'ouvre pendant qu'il monte, puis se referme
    out.doorMax = 0;
    for (let k = 0; k < 120; k++) {
      const st = await page.evaluate(() => ({ t: __fwEco.test.taxi(), d: __fwEco.test.taxiDoors() }));
      if (st.d) for (const sd of ['-1', '1']) if (st.d[sd]) out.doorMax = Math.max(out.doorMax, st.d[sd].k);
      if (!st.t.ride || st.t.ride.phase === 'ride') break;
      await W(120);
    }
    out.aboard = await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'ride'; }, null, 15000);
    out.doorShut = await until(() => { const d = __fwEco.test.taxiDoors(); return d && [-1, 1].every(s => !d[s] || d[s].k === 0); }, null, 8000);
    t = await TX(); out.ride = t.ride;
    out.roof = await page.evaluate(() => __fwEco.test.taxiRoof());
    if (!out.aboard) return out;
    // le compteur : on roule par petits bonds (au plus 30 m entre deux images comptées)
    if (meter) {
      const f0 = t.ride.fare;
      const p0 = await page.evaluate(() => [__kitDbg.car.position.x, __kitDbg.car.position.z, __kitDbg.car.yaw]);
      for (let k = 0; k < 12; k++) {
        const s = k % 2 ? 0 : 8;
        await carTo(p0[0] + Math.sin(p0[2]) * s, p0[1] + Math.cos(p0[2]) * s, p0[2]); await W(160);
      }
      t = await TX(); out.meter = { odo: t.ride.odo, f0, f1: t.ride.fare, score: t.ride.score };
    }
    const m0 = await money();
    await carTo(r.drop[0], r.drop[1], r.drop[2]); await W(300);
    out.paid = await until(() => { const t = __fwEco.test.taxi(); return !t.ride && t.last; }, null, 8000);
    t = await TX(); out.last = t.last; out.shift = t.shift; out.saved = t.saved;
    out.gain = (await money()) - m0;
    await W(700);
    out.cl = await page.evaluate(() => __fwLife.client.count);
    return out;
  };

  // --- la station ---------------------------------------------------------------------------------
  R.boot = await page.evaluate(() => ({ st: __fwEco.places.find(p => p.id === 'taxi-station'), icon: (__kitB.ar.icons || []).filter(i => i.label === '🚕').map(i => [i.name, i.x, i.z]), atlasFull: false }));
  log('boot', JSON.stringify(R.boot));
  check('taxi rank built (call box)', !!R.boot.st && R.boot.st.spots.some(s => s.key === 'desk'), R.boot.st);
  check('taxi rank on the map', R.boot.icon.length === 1, R.boot.icon);
  const got2 = await until(() => __fwEco.test.taxi().fleet.length === 2, null, 30000);
  await W(2500);
  R.fleet = (await TX()).fleet;
  const atBay = R.fleet.every(c => Math.hypot(c.at[0] - c.bay[0], c.at[1] - c.bay[1]) < 1 && !c.wrecked && Math.abs(Math.abs(c.yaw) - Math.PI) < 0.1);
  check('two company taxis parked in the bays', got2 && atBay, R.fleet);
  const still = await page.evaluate(() => __kitDbg.vehicles.filter(v => v._fwCompany).map(v => ({ y: Math.round(v.position.y * 100) / 100, kmh: Math.round(Math.abs(v.speed || 0) * 36) / 10 })));
  check('company taxis resting on the road', still.length === 2 && still.every(s => s.y > -0.2 && s.y < 1.2 && s.kmh < 0.5), still);
  const roof0 = await page.evaluate(() => __fwEco.test.taxiRoof());
  check('roof sign lit while the taxi is free (dim in daylight)', roof0.length === 2 && roof0.every(r => r && r.on && r.emi > 0.2 && r.emi < 0.7), roof0);
  const lim = await page.evaluate(() => [__fwTraffic.limitAt(0, 30), __fwTraffic.limitAt(250, -143)].map(v => v && Math.round(v * 3.6)));
  check('speed limits known (city 50, bridge 80)', lim[0] === 50 && lim[1] === 80, lim);
  const spots = (await TX()).spots;
  check('destinations reachable by road from the rank', spots >= 8, spots);
  const picks = await page.evaluate(() => { const o = []; for (let i = 0; i < 6; i++) o.push(__fwEco.test.taxiPick(-4.8, 51)); return o; });
  check('the dispatcher finds rides (pickup + drop-off at the kerb, > 200 m by road)', picks.filter(Boolean).length >= 5 && picks.filter(Boolean).every(p => p.len >= 200), picks);
  // tous les arrêts : la voiture sur la chaussée, le client à côté, jamais sur une route
  const stops = await page.evaluate(() => {
    const roads = (__kitB.ar.roads || []).map(r => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]);
    const on = (x, z, m) => roads.some(r => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m);
    return __fwEco.test.taxiStops().map(s => s.none ? s : Object.assign(s, { carOnRoad: on(s.pick[0], s.pick[1], 0), clientOffRoad: !on(s.wait[0], s.wait[1], 0.3) }));
  });
  R.stops = stops;
  // (arrêts dessinés à la main, là où il n'y a pas de trottoir : le client peut attendre sur le tarmac)
  const bad = stops.filter(s => !s.none && !(s.carOnRoad && (s.clientOffRoad || s.hand)));
  check('every pickup/drop-off stop: car on the road, client off the road', stops.filter(s => !s.none).length >= 8 && bad.length === 0, { n: stops.length, none: stops.filter(s => s.none).map(s => s.name), bad });
  const air = stops.find(s => s.name === 'Aéroport');
  check('the airport is served: stop at the edge of the apron, near the control tower', air && !air.none && air.carOnRoad && air.clientOffRoad && Math.hypot(air.wait[0] + 182, air.wait[1] - 208.7) < 0.5, air);
  const club = stops.find(s => s.name === 'Aéroclub');
  check('the aeroclub is served: stop on the apron, in front of its door', club && !club.none && club.hand && Math.hypot(club.wait[0] + 252.5, club.wait[1] - 215.3) < 0.5, club);
  // un feu rouge franchi
  const red = await page.evaluate(() => {
    const T = __fwTraffic, s = T.signal(); if (!s) return null;
    const [x, z] = s.at, ns = T.ranRed(x + 3, z - 14, x + 3, z - 10.5), ew = T.ranRed(x - 14, z - 3, x - 10.5, z - 3);
    return { s, ns, ew };
  });
  check('running a red light is detected', red && red.ns === (red.s.ns === 'R') && red.ew === (red.s.ew === 'R'), red);

  if (MODE === 'func' || MODE === 'all') {
    try {
      await page.evaluate(() => __fwEco.test.set(200, 0));
      // la borne d'appel (à pied)
      const desk = R.boot.st.spots.find(s => s.key === 'desk').at;
      await tp(desk[0], desk[1]); await W(1800);
      const ds = await page.evaluate(() => { const g = __game.player; return __fwEco.test.spotAt(g.position.x, g.position.z); });
      await page.evaluate(() => __press('KeyF')); await W(700);
      const p0 = await page.evaluate(() => __fwEco.state.panel);
      check('call box: F opens the rank panel', /Station de taxis/.test(ds || '') && p0 && /Station de taxis/.test(p0.title) && /Prendre le service/.test(p0.items[0]), { ds, p0 });
      await page.evaluate(() => __fwEco.test.close()); await toasts();
      // monter dans le premier taxi de la file : le service commence
      const b0 = R.fleet[0];
      const ok = await enter(b0.at[0], b0.at[1], b0.yaw);
      await W(800);
      let t = await TX();
      const tt = await toasts();
      check('entering a company taxi starts the shift', ok && t.on && t.mode === 'company' && t.company && tt.some(s => /Tu prends le service/.test(s)), { ok, on: t.on, mode: t.mode, tt });
      // les portières arrière du taxi : trouvées des deux côtés, elles s'ouvrent vers l'extérieur et se referment à leur place
      const d0 = await page.evaluate(() => __fwEco.test.taxiDoors());
      await page.evaluate(() => __fwEco.test.taxiDoorSet(1, true));
      await until(() => __fwEco.test.taxiDoors()[1].k === 1, null, 8000);
      const d1 = await page.evaluate(() => __fwEco.test.taxiDoors());
      await page.evaluate(() => __fwEco.test.taxiDoorSet(1, false));
      await until(() => __fwEco.test.taxiDoors()[1].k === 0, null, 8000);
      const d2 = await page.evaluate(() => __fwEco.test.taxiDoors());
      check('taxi rear doors: found on both sides, open outwards, close back in place', d0 && d0[1] && d0[-1] && d0[1].lat > 0.3 && d0[-1].lat < -0.3 && d0[1].fwd < 0 && d1[1].k === 1 && d1[1].lat > d0[1].lat + 0.2 && d1[1].fwd > d0[1].fwd && d2[1].k === 0 && Math.abs(d2[1].lat - d0[1].lat) < 0.02 && Math.abs(d2[1].fwd - d0[1].fwd) < 0.02, { d0, d1, d2 });
      // une course : le client attend au trottoir, monte, le compteur tourne, il paie à l'arrivée
      const A = await ride('a', true);
      R.rideA = A;
      const w = A.wait;
      log('rideA', JSON.stringify(A).slice(0, 1500));
      check('dispatch: a 3D client waits on the pavement, GPS set', A.got && w.client && w.client.fixed && !w.client.hidden && Math.hypot(w.client.at[0] - w.wait[0], w.client.at[2] - w.wait[1]) < 0.4 && w.client.at[1] > -0.2 && w.client.at[1] < 0.4 && A.wp && Math.hypot(A.wp[0] - w.pick[0], A.wp[1] - w.pick[1]) < 1, { w, wp: A.wp });
      check('the rear door on the kerb side opens for him, then closes', A.doorMax > 0.5 && A.doorShut, { doorMax: A.doorMax, shut: A.doorShut });
      check('stopping next to the client: he walks to the rear door and gets in', A.board && A.boarding && A.boarding.state === 'goto' && A.aboard && A.ride.client && A.ride.client.hidden, { board: A.board, boarding: A.boarding, aboard: A.aboard, client: A.ride && A.ride.client });
      check('roof sign off with a client aboard, still on in the free taxi', A.roof && A.roof.some(r => r && r.on === false && r.emi === 0) && A.roof.some(r => r && r.on), A.roof);
      check('the meter runs with the distance driven', A.meter && A.meter.odo >= 80 && A.meter.odo <= 110 && A.meter.f1 - A.meter.f0 >= 45, A.meter);
      const L = A.last || {};
      const tipWant = L.stars >= 5 ? Math.round(L.fare * 0.2) : L.stars === 4 ? Math.round(L.fare * 0.1) : 0;
      check('drop-off: fare paid minus 30 % company share, tip for 5 stars', A.paid && L.com === Math.round(L.fare * 0.3) && L.tip === tipWant && A.gain === L.fare - L.com + L.tip && L.net === A.gain && A.saved.n === 1 && A.saved.earned === A.gain && A.shift.n === 1, { last: L, gain: A.gain, saved: A.saved, shift: A.shift });
      const cs = await page.evaluate(() => __fwLife.pops.find(p => p.id === 'clients'));
      check('the client gets out and walks away', A.cl === 1 && cs && cs.people.length === 1 && /walk|goto|stand|idle/.test(cs.people[0].state), { n: A.cl, cs });
      const tA = await toasts();
      check('player messages (dispatch, boarding, payment)', tA.some(s => /📞 Course : un client t’attend/.test(s)) && tA.some(s => /Le client monte/.test(s)) && tA.some(s => /Course terminée/.test(s)), tA);
      // les chocs font baisser la note
      await page.evaluate(() => __fwEco.test.taxiNow());
      await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'wait' && t.ride.client; }, null, 25000);
      t = await TX();
      await carTo(t.ride.pick[0], t.ride.pick[1], t.ride.pick[2]);
      await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'ride'; }, null, 20000);
      const s0 = (await TX()).ride.score;
      // (un choc toutes les 1,2 s au plus : un accident fait plusieurs chocs de suite)
      const cooled = () => until(() => { const r = __fwEco.test.taxi().ride; return r && r.bump === 0; }, null, 15000);
      await page.evaluate(() => __kitDbg.car.onCrash(8)); await W(300);
      await page.evaluate(() => __kitDbg.car.onCrash(9)); await W(300);
      const sDup = (await TX()).ride.score;
      await cooled();
      await page.evaluate(() => __kitDbg.car.onCrash(5)); await W(300);
      const s1 = (await TX()).ride.score;
      const tc = await toasts();
      check('crashes lower the rating (−1 and −0.5, one per accident)', s0 === 5 && sDup === 4 && s1 === 3.5 && tc.some(s => /Attention/.test(s)) && tc.some(s => /Aïe/.test(s)), { s0, sDup, s1, tc });
      // un gros choc : le client veut descendre et part sans payer
      await cooled();
      await page.evaluate(() => __kitDbg.car.onCrash(15)); await W(300);
      const m1 = await money();
      const gone = await until(() => !__fwEco.test.taxi().ride, null, 6000);
      const tg = await toasts();
      check('a violent crash: the client leaves without paying', gone && (await money()) === m1 && tg.some(s => /Vous êtes fou/.test(s)) && tg.some(s => /sans payer/.test(s)), { gone, tg });
      // trop lent : le client prend un autre taxi
      await page.evaluate(() => __fwEco.test.taxiDrop()); await toasts();
      await page.evaluate(() => __fwEco.test.taxiNow());
      await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'wait' && t.ride.client; }, null, 25000);
      await page.evaluate(() => __fwEco.test.taxiLimit(0.2));
      await until(() => !__fwEco.test.taxi().ride, null, 10000); await W(300);
      t = await TX();
      const tl = await toasts();
      check('too late: the client takes another taxi', !t.ride && tl.some(s => /Trop tard/.test(s)), { ride: t.ride, tl });
      // recherché par la police : pas de course
      await page.evaluate(() => __fwEco.test.taxiDrop()); await toasts();
      await page.evaluate(() => __fwEco.test.taxiNow());
      await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'wait' && t.ride.client; }, null, 25000);
      await page.evaluate(() => __fwEco.test.wanted(1));
      await until(() => !__fwEco.test.taxi().ride, null, 10000); await W(300);
      t = await TX();
      const tw = await toasts();
      check('wanted by the police: ride cancelled', !t.ride && tw.some(s => /police te recherche/.test(s)), { ride: t.ride, tw });
      await page.evaluate(() => { __fwEco.test.clearWanted(); __fwEco.test.taxiDrop(); }); await W(500);
      // descendre du taxi : service en pause ; s'éloigner : la compagnie récupère son taxi, il revient à la station
      const out = await leaveCar();
      await until(() => { const j = document.querySelector('#eco-money .job'); return j && !j.hidden && /pause/.test(j.textContent); }, null, 8000);
      const hp = await page.evaluate(() => { const j = document.querySelector('#eco-money .job'); return j && !j.hidden ? j.textContent : ''; });
      check('out of the taxi: the shift is paused', out && /Service en pause/.test(hp), { out, hp });
      // à plus de 150 m du taxi (et loin de la station, pour qu'il puisse y revenir sans que tu le voies)
      t = await TX();
      const pts = [].concat(...t.fleet.map(c => [c.at, c.bay]));
      const far = [[-4, 260], [-4, -150], [-4, -250], [-150, 4]].find(p => pts.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > 160)) || [-4, -250];
      await tp(far[0], far[1]);
      await until(() => !__fwEco.test.taxi().on, null, 10000); await W(300);
      t = await TX();
      const te = await toasts();
      check('walking away from the company taxi ends the shift', out && !t.on && te.some(s => /la compagnie récupère son taxi/.test(s)), { far, on: t.on, te });
      await until(() => __fwEco.test.taxi().fleet.every(c => Math.hypot(c.at[0] - c.bay[0], c.at[1] - c.bay[1]) < 1.5), null, 10000);
      t = await TX();
      check('the company taxi goes back to its bay', t.fleet.every(c => Math.hypot(c.at[0] - c.bay[0], c.at[1] - c.bay[1]) < 1.5), t.fleet);
      // l'essence d'un taxi de la compagnie est à sa charge : le plein à la pompe, le dépannage (touche K)
      try {
        const pa = await page.evaluate(() => __fwEco.test.pumpAt('station-nord', 1));
        const f0 = t.fleet[0];
        if (pa && await enter(f0.at[0], f0.at[1], f0.yaw)) {
          await carTo(pa[0] + 2.4, pa[1], 0); await W(1200);
          await page.evaluate(() => __fwEco.test.fuel(20));
          await leaveCar(); await W(600);
          await page.evaluate(() => __fwEco.test.tp('station-nord', 'pump1a')); await W(800); await toasts();
          const m0 = await money();
          const pst = await page.evaluate(() => __fwEco.test.pump('station-nord', 1));
          await page.evaluate(() => { __fwEco.test.fast(10); __fwEco.test.click(0); });
          await until(() => !__fwEco.test.filling(), null, 90000); await W(400);
          await page.evaluate(() => __fwEco.test.fast(1));
          const fl = await page.evaluate(() => __fwEco.test.fuel()), m1 = await money(), tq = await toasts();
          check('company taxi: the company pays the fuel at the pump', pst && /payé/.test(pst.items[0]) && m1 === m0 && fl && fl.l === fl.cap && tq.some(s => /payé par la compagnie/.test(s)), { items: pst && pst.items.slice(0, 2), paid: m0 - m1, fl, tq });
          // (à côté de la pompe, F ouvre la pompe : on ramène d'abord le taxi sur l'avenue, là où rien n'est garé)
          await page.evaluate(([x, z]) => { const v = __kitDbg.vehicles.find(q => q._fwCompany && Math.hypot(q.position.x - x, q.position.z - z) < 4); if (v) v.teleport(4.8, 100, 0); }, [pa[0] + 2.4, pa[1]]); await W(1200);
          if (await enter(4.8, 100, 0) && await page.evaluate(() => !!(__kitDbg.car && __kitDbg.car._fwCompany))) {
            await page.evaluate(() => __fwEco.test.fuel(3));
            const kg = await page.evaluate(() => __fwEco.test.garage());
            const i = kg ? kg.items.findIndex(s => /La compagnie t’apporte/.test(s)) : -1;
            if (i >= 0) await page.evaluate(i => __fwEco.test.click(i), i);
            await W(800);
            const fr = await page.evaluate(() => __fwEco.test.fuel()), m2 = await money(), tr = await toasts();
            check('company taxi out of fuel: K, the company brings 10 L for free', i === 1 && fr && Math.abs(fr.l - 13) < 0.3 && m2 === m1 && tr.some(s => /La compagnie t’a apporté/.test(s)), { i, items: kg && kg.items.slice(0, 2), l: fr && fr.l, paid: m1 - m2, tr });
            await page.evaluate(() => { __fwEco.test.close(); __fwEco.test.taxiEnd(); }); await leaveCar(); await toasts();
          } else check('company taxi out of fuel: K, the company brings 10 L for free', false, 'could not get back in');
        } else check('company taxi: the company pays the fuel at the pump', false, { pa, f0 });
      } catch (e) { check('company taxi fuel', false, String(e).slice(0, 300)); }
      // en VTC avec sa propre voiture (touche K) : pas avec la Sportive du garage (2 places), oui avec une citadine
      const vs = await page.evaluate(() => __fwEco.test.vehicles());
      const gar = vs.find(v => /^garage:/.test(v.id) && v.mine), kia = vs.find(v => /^showroom:kia:/.test(v.id));
      R.gar = gar;
      const put = (id, x, z) => page.evaluate(([id, x, z]) => { const v = __kitDbg.vehicles.find(q => q._fwId === id); v.teleport(x, z, Math.PI); }, [id, x, z]);
      await put(gar.id, -4.8, 20); await W(1200);
      await enter(-4.8, 20, Math.PI); await W(500);
      const k0 = await page.evaluate(() => __fwEco.test.garage());
      await page.evaluate(() => __fwEco.test.close());
      check('K menu: no VTC with a 2-seat sports car', gar && k0 && /^\d*📱 Courses VTC/.test(k0.items[0]) && /4 portes/.test(k0.items[0]), k0 && k0.items.slice(0, 1));
      await leaveCar(); await W(400);
      await page.evaluate(id => __fwEco.test.give(id), kia.id);
      await put(kia.id, -4.8, 8 + 20); await W(1200);
      await enter(-4.8, 28, Math.PI); await W(500);
      const k1 = await page.evaluate(() => __fwEco.test.garage());
      check('K menu offers VTC rides in your own 4-door car', k1 && /^\d*📱 Courses VTC avec/.test(k1.items[0]), k1 && k1.items.slice(0, 2));
      await page.evaluate(() => __fwEco.test.click(0)); await W(500);
      t = await TX();
      check('VTC shift started', t.on && t.mode === 'vtc' && !t.company, { on: t.on, mode: t.mode });
      const B = await ride('b', false);
      R.rideB = B;
      const LB = B.last || {};
      check('VTC ride paid minus 20 % platform share', B.paid && LB.com === Math.round(LB.fare * 0.2) && B.gain === LB.fare - LB.com + LB.tip, { last: LB, gain: B.gain });
      // finir le service (touche K)
      const k2 = await page.evaluate(() => __fwEco.test.garage());
      const fin = k2 && /^\d*🏁 Finir le service/.test(k2.items[0]);
      await page.evaluate(() => __fwEco.test.click(0)); await W(400);
      t = await TX();
      const tf = await toasts();
      check('K menu: finish the shift (summary)', fin && !t.on && tf.some(s => /Service terminé : 1 course/.test(s)), { items: k2 && k2.items.slice(0, 1), tf });
      // sauvegardé
      await W(1500);
      const sv = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('fw-eco')).taxi; } catch (e) { return null; } });
      check('taxi stats saved', sv && sv.n === 2 && sv.earned === A.gain + B.gain, sv);
      // les clients partis disparaissent une fois loin
      // loin (> 160 m) de l'endroit où le dernier client est descendu : le joueur y est encore
      await leaveCar();
      const here = await page.evaluate(() => { const p = __game.player.position; return [p.x, p.z]; });
      const away = [[-4, 300], [-4, -150], [-4, -250], [-150, 4], [80, -260]].find(p => Math.hypot(p[0] - here[0], p[1] - here[1]) > 160) || [-4, -250];
      await tp(away[0], away[1]);
      await until(() => __fwLife.client.count === 0, null, 8000);
      const cl = await page.evaluate(() => __fwLife.client.count);
      check('former clients are removed once far away', cl === 0, { cl, here: here.map(Math.round), away });
    } catch (e) { check('taxi', false, String(e).slice(0, 400)); }
    await page.evaluate(() => __fwEco.test.close()).catch(() => null);
  }

  if (MODE === 'views' || MODE === 'all') {
    await page.evaluate(() => { __fwEco.test.taxiEnd(); __fwEco.test.close(); }).catch(() => null);
    if (await inCar()) await leaveCar();
    const V = [
      ['tx_rank', [-7.5, 40], [-1.5, 3.2, 38], [-5.5, 0.8, 52]],
      ['tx_box', [-7.6, 49.3], [-6.2, 1.7, 47.6], [-8.62, 1.4, 49.3]],
      ['tx_sign', [-7.5, 42], [-5.9, 2.3, 41.2], [-8.55, 2.8, 44.4]],
      ['tx_paint', [-7.5, 52], [-2.6, 4.2, 51.4], [-4.8, 0, 51.4]],
      ['tx_airport', [-176, 206], [-166, 4.5, 222], [-186, 1.2, 207]],
    ];
    for (const [name, at, cam, tgt] of V) {
      try { await tp(at[0], at[1]); await W(3000); await view(...cam, ...tgt); await W(1400); await shot(name); await back(); } catch (e) { log('view', name, String(e).slice(0, 200)); }
    }
    // un client qui attend au bord du trottoir
    try {
      const b0 = (await TX()).fleet[0];
      if (await enter(b0.at[0], b0.at[1], b0.yaw)) {
        await page.evaluate(() => __fwEco.test.taxiNow());
        if (await until(() => { const t = __fwEco.test.taxi(); return t.ride && t.ride.phase === 'wait' && t.ride.client; }, null, 25000)) {
          const r = (await TX()).ride;
          const fx = Math.sin(r.pick[2]), fz = Math.cos(r.pick[2]);
          await carTo(r.pick[0] - fx * 12, r.pick[1] - fz * 12, r.pick[2]); await W(2500);
          await view(r.pick[0] - fx * 19 + (r.wait[0] - r.pick[0]) * 0.2, 2.6, r.pick[1] - fz * 19 + (r.wait[1] - r.pick[1]) * 0.2, r.wait[0], 1.2, r.wait[1]); await W(1500); await shot('tx_client_wait'); await back();
          await carTo(r.pick[0], r.pick[1], r.pick[2]);
          // la vue depuis le trottoir, un peu en arrière : la portière qui s'ouvre et le client qui monte
          const ox = (r.wait[0] - r.pick[0]) / 2.5, oz = (r.wait[1] - r.pick[1]) / 2.5;
          await view(r.pick[0] + ox * 3.2 - fx * 4.5, 1.7, r.pick[1] + oz * 3.2 - fz * 4.5, r.pick[0] + ox * 0.6 - fx * 0.6, 0.9, r.pick[1] + oz * 0.6 - fz * 0.6);
          await until(() => { const d = __fwEco.test.taxiDoors(); return d && [-1, 1].some(s => d[s] && d[s].k > 0.7); }, null, 15000);
          await shot('tx_client_board'); await back();
        }
        await page.evaluate(() => __fwEco.test.taxiEnd()); await leaveCar();
      }
    } catch (e) { log('view client', String(e).slice(0, 200)); }
    try {
      // loin de la station un moment : les taxis de la compagnie y reviennent (jamais sous tes yeux)
      await tp(-4, -150);
      await until(() => __fwEco.test.taxi().fleet.every(c => Math.hypot(c.at[0] - c.bay[0], c.at[1] - c.bay[1]) < 1.5), null, 10000);
      await page.evaluate(() => __fwOmega.test.setClock(22)); await tp(-7.5, 40); await W(3500);
      const rn = await page.evaluate(() => __fwEco.test.taxiRoof());
      check('at night the roof signs of the free taxis glow', rn.length === 2 && rn.every(r => r && r.on && r.emi > 0.8), rn);
      await view(-1.5, 3.2, 38, -5.5, 0.8, 52); await W(1500); await shot('tx_night'); await back();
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
