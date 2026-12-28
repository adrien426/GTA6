// Test v24 : les missions de Marco 🎯 (les 9 ; le mode v24 : contre la montre, la filature, import-export, le fourgon)
// (d'après le test v23) — le cercle jaune devant l'Atelier CHROME, le panneau, les 5 missions
// (le colis, la course, le voleur, le gang du port, le gros coup), le chrono, le GPS, les échecs (temps, mort,
// arrestation, abandon), les rejouer (la moitié de la récompense), l'appli Missions du téléphone, les pilotes
// de la course qui suivent leur tracé, l'écran sur téléphone.
// Usage : node probe_v24.js <round> <port> [func|race|mobile|views|v24|all] [traffic=on]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v23a', PORT = +(process.argv[3] || 8930), MODE = process.argv[4] || 'all';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = { fails: [] };
const BENIGN = /receiveShadows|__root__|Asset ?Container|common root|GPU stall|ReadPixels|WebGL: INVALID|Unable to load from cache|deprecated/i;
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) R.fails.push(name + ' ' + JSON.stringify(info)); };
const errs = [], cons = [];
const PK = -140.25;

async function boot(browser, opts, tag, qs) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', e => { errs.push(tag + ' ' + String(e).slice(0, 400)); log('[pageerror]', tag, String(e).slice(0, 400)); });
  page.on('console', m => {
    const t = m.text();
    if (/fusion (missions|eco|phone)/i.test(t)) log('[console]', tag, m.type(), t.slice(0, 300));
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(tag + ' ' + m.type() + ': ' + t.slice(0, 300));
  });
  // une partie neuve : argent, téléphone, missions remis à zéro au premier chargement
  await page.addInitScript(() => { window.open = () => null; try { if (!sessionStorage.getItem('misInit')) { for (const k of ['fw-eco', 'fw-phone', 'fw-phone-photos', 'fw-missions']) localStorage.removeItem(k); sessionStorage.setItem('misInit', '1'); } } catch (e) {} });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?' + (qs || 'quality=low&traffic=off'));
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwEco && __fwEco.places.length > 20 && window.__fwPhone && __fwPhone.state.btn && window.__fwMis, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  // chaque message affiché (pour vérifier ce que le joueur lit)
  await page.evaluate(() => { const M = __game.map, o = M.showToast.bind(M); window.__toasts = []; M.showToast = s => { window.__toasts.push(String(s)); return o(s); }; });
  return { ctx, page };
}

function helpers(page) {
  const W = ms => page.waitForTimeout(ms);
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 200 }).then(() => true).catch(() => false);
  const tp = (x, z, y) => page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y == null ? 1.2 : y, z)); g.cc.setVelocity(S.Zero()); }, [x, z, y]);
  const shot = (name, opts) => page.screenshot(Object.assign({ path: OUT + name + '.png' }, opts || {}));
  const panel = () => page.evaluate(() => __fwEco.state.panel);
  const pick = async re => {
    await until(src => { const p = __fwEco.state.panel, r = new RegExp(src); return !!p && p.items.some(t => r.test(t)); }, re.source, 8000);
    const i = await page.evaluate(src => { const p = __fwEco.state.panel, r = new RegExp(src); return p ? p.items.findIndex(t => r.test(t)) : -1; }, re.source);
    if (i < 0) return false;
    await page.evaluate(i => __fwEco.test.click(i), i); await W(300);
    return true;
  };
  const close = () => page.evaluate(() => __fwEco.test.close());
  const cash = () => page.evaluate(() => __fwEco.state.cash);
  const toastSeen = (re, ms) => until(src => { const r = new RegExp(src); return window.__toasts.some(t => r.test(t)); }, re.source, ms || 12000);
  const toasts = () => page.evaluate(() => window.__toasts.slice(-5));
  const clearToasts = () => page.evaluate(() => { window.__toasts.length = 0; });
  const st = () => page.evaluate(() => __fwMis.test.state());
  const active = () => page.evaluate(() => __fwMis.active);
  const big = () => page.evaluate(() => __fwMis.test.big());
  const hud = () => page.evaluate(() => __fwMis.test.ui());
  const wp = () => page.evaluate(() => { const w = __fwMap.waypoint; return w ? [Math.round(w.x * 10) / 10, Math.round(w.z * 10) / 10] : null; });
  const inCar = () => page.evaluate(() => !!__kitDbg.car);
  const view = (p, t) => page.evaluate(([px, py, pz, tx, ty, tz]) => { const sc = __game.scene; if (!window.__mc) window.__mc = sc.activeCamera; if (!window.__vc) window.__vc = window.__mc.clone('vc'); const c = window.__vc; c.mode = 0; c.minZ = 0.05; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0); c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c; }, [p[0], p[1], p[2], t[0], t[1], t[2]]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  // monter dans un véhicule (F à côté de la portière gauche)
  const enter = async (x, z, yaw) => {
    const sx = x - Math.cos(yaw) * 2.1, sz = z + Math.sin(yaw) * 2.1;
    await tp(sx, sz); await W(900);
    await page.evaluate(() => __press('KeyF'));
    return until(() => !!__kitDbg.car, null, 6000);
  };
  const leaveCar = async () => { await page.evaluate(() => __press('KeyF')); return until(() => !__kitDbg.car, null, 6000); };
  const carTo = (x, z, yaw) => page.evaluate(([x, z, yaw]) => { const c = __kitDbg.car; c.teleport(x, z, yaw); }, [x, z, yaw]);
  // la voiture de la mission (posée devant l'atelier)
  const misCar = () => page.evaluate(() => { const r = __fwMis.test.R(), c = r && r.car; return c ? { x: c.position.x, z: c.position.z, yaw: c.yaw, name: c.name || c.key, d: c.damage } : null; });
  const waitStep = (s, ms) => until(s => { const q = __fwMis.test.state(); return q && q.step === s; }, s, ms || 30000);
  const waitOver = ms => until(() => !__fwMis.active, null, ms || 30000);
  const layout = () => page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null; };
    const pb = window.__fwPhone && __fwPhone.test.root().querySelector('.btn'), pr = pb && pb.getBoundingClientRect();
    return { mis: r('#mis-hud'), big: r('#mis-big b'), needs: r('#eco-needs'), map: r('#minimap-wrap'), health: r('#status .health'), weapon: r('#weapon'), money: r('#eco-money'), keys: r('#eco-keys'), touch: r('#touch-controls, #touch, .touch-ui'), hint: r('#hint'), phone: pr && pr.width ? [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) : null, vw: innerWidth, vh: innerHeight };
  });
  const ov = (a, b) => !!a && !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  return { W, until, tp, shot, panel, pick, close, cash, toastSeen, toasts, clearToasts, st, active, big, hud, wp, inCar, view, back, enter, leaveCar, carTo, misCar, waitStep, waitOver, layout, ov };
}

(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [k, f] of [['func', func], ['race', race], ['mobile', mobile], ['views', views], ['v24', v24]]) {
    if (MODE !== k && MODE !== 'all') continue;
    try { await f(browser); } catch (e) { log('PROBE CRASH', k, String(e && e.stack || e).slice(0, 600)); R.fails.push('crash ' + k + ' ' + String(e).slice(0, 200)); }
  }
  log('pageerrors', errs.length, 'console errors/warnings', cons.length);
  for (const c of cons.slice(0, 12)) log('  ', c);
  log('FAILS', R.fails.length);
  for (const f of R.fails) log(' - ' + f);
  fs.writeFileSync(OUT + 'result.json', JSON.stringify({ fails: R.fails, errs, cons }, null, 1));
  await browser.close(); srv.close();
  process.exit(0);
})();

/* ------------------------------------------------------------------ le déroulé des missions --- */
async function func(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'func');
  const H = helpers(page);
  const { W, until, tp, panel, pick, cash, toastSeen, toasts, clearToasts, st, active, big, hud, wp, inCar, enter, leaveCar, carTo, misCar, waitStep, waitOver } = H;

  // --- au démarrage : Marco, son cercle, son M sur la carte
  const b0 = await page.evaluate(() => ({ list: __fwMis.list, marks: __fwMis.test.marks(), icon: (__kitB.ar.icons || []).filter(i => /Marco/.test(i.name)).map(i => [i.label, i.x, i.z]), active: __fwMis.active }));
  check('9 missions, only the first one open', b0.list.length === 9 && b0.list.filter(m => m.open).length === 1 && b0.list[0].id === 'colis' && !b0.active, b0.list.map(m => m.id + (m.open ? '+' : '-')));
  check('the yellow circle in front of the workshop', b0.marks === 1, b0.marks);
  check('the yellow M of Marco on the map', b0.icon.length === 1 && b0.icon[0][0] === 'M', b0.icon);
  await tp(96, -131.8); await W(1500);
  const marco = await until(() => { const p = __fwLife.pops.find(q => q.id === 'mis-marco'); return p && p.state === 'on' && p.n > 0; }, null, 60000);
  const mp = await page.evaluate(() => __fwLife.pops.find(q => q.id === 'mis-marco'));
  check('Marco stands in front of his workshop', marco && mp.people.length === 1 && Math.hypot(mp.people[0].at[0] - 98.6, mp.people[0].at[2] + 129.6) < 1.5, mp);
  // --- le cercle : F, le panneau de Marco
  const sp = await page.evaluate(() => { const s = __fw.at(96, -130.4); return s ? s.label : null; });
  check('in the circle: « F : Marco : les missions »', sp === '🎯 Marco : les missions', sp);
  await tp(96, -130.3); await W(1200);
  await page.evaluate(() => __press('KeyF')); await W(800);
  let p = await panel();
  check('F: Marco’s panel, the first mission open, the others locked', !!p && /Marco/.test(p.title) && p.items.length === 9 && /^\d?🎯 1\. Le colis/.test(p.items[0]) && p.items.slice(1).every(t => /^\d?🔒/.test(t)), p && { title: p.title, items: p.items });
  await pick(/Le colis/);
  await until(() => { const p = __fwEco.state.panel; return !!p && /Le colis/.test(p.title); }, null, 10000);
  p = await panel();
  check('the mission brief, with « C’est parti »', !!p && /Le colis/.test(p.title) && p.items.some(t => /C’est parti/.test(t)), p && { title: p.title, sub: p.sub, items: p.items });
  await clearToasts();
  const c0 = await cash();
  await pick(/C’est parti/);
  const started = await until(() => { const a = __fwMis.active; const s = __fwMis.test.state(); return a && a.id === 'colis' && s && !s.loading; }, null, 30000);
  let s = await st(), bg = await big(), h = await hud();
  check('mission 1 starts: big title, objective, 3:00 timer', started && /LE COLIS/i.test(bg.text) && /on/.test(bg.cls) && !h.hidden && /Monte dans la Muscle/.test(h.text) && /⏱ [23]:/.test(h.text), { s, bg, h });
  check('Marco’s circle and M hidden during the mission', await page.evaluate(() => !(__kitB.ar.icons || []).some(i => /Marco/.test(i.name)) && !!(__kitB.ar.icons || []).find(i => i.name === 'Objectif')), null);
  let car = await misCar();
  check('Marco’s Muscle is parked at the kerb, facing west', !!car && Math.hypot(car.x - 106, car.z + 137.6) < 1 && Math.abs(car.yaw + Math.PI / 2) < 0.2, car);
  check('no GPS for a target this close (the game would say « Tu es arrivé ! »)', (await wp()) === null, await wp());
  // --- monter, aller au fret
  const inn = await enter(car.x, car.z, car.yaw);
  const s1 = await waitStep(1, 15000);
  s = await st();
  const w1 = await wp();
  check('in the Muscle: « Va chercher le colis au fret de l’aéroport », GPS set', inn && s1 && /fret de l’aéroport/.test(s.obj) && !!w1 && Math.hypot(w1[0] + 205, w1[1] - 271.7) < 1, { s, w1 });
  const fret = await page.evaluate(() => { const r = __fwMis.test.R(), m = r.pick, b = __game.scene.getMeshByName('fwMisBox'); return { on: m.root.isEnabled(), at: [m.root.position.x, m.root.position.y, m.root.position.z], box: b ? [b.position.x, b.position.y, b.position.z].map(v => Math.round(v * 100) / 100) : null }; });
  check('the pickup circle and the parcel at the airport freight', fret.on && !!fret.box, fret);
  await carTo(-205, 271.7, -Math.PI / 2); await W(300);
  const s2 = await waitStep(2, 15000);
  check('in the circle: the parcel is loaded', s2 && await toastSeen(/Colis chargé/, 5000) && !(await page.evaluate(() => !!__game.scene.getMeshByName('fwMisBox'))), await toasts());
  s = await st();
  check('the parcel gauge: 100 %', /📦 100 %/.test(s.extra), s);
  // un choc : le colis s'abîme
  await page.evaluate(() => { const c = __kitDbg.car; c.damage = Math.min(1, (c.damage || 0) + 0.15); });
  await W(600);
  s = await st();
  check('a crash damages the parcel (75 %)', /📦 7[45] %/.test(s.extra), s.extra);
  await carTo(96, -137.6, -Math.PI / 2); await W(300);
  const ok1 = await waitOver(15000);
  bg = await big();
  const c1 = await cash();
  check('back at the workshop: MISSION RÉUSSIE, 500 $ + bonus', ok1 && /MISSION RÉUSSIE/i.test(bg.text) && c1 - c0 >= 500 + 100 && c1 - c0 <= 500 + 150, { bg, paid: c1 - c0 });
  const sv = await page.evaluate(() => ({ save: __fwMis.test.save(), list: __fwMis.list.map(m => m.id + (m.open ? '+' : '-')), marks: __fwMis.test.marks(), icon: (__kitB.ar.icons || []).some(i => /Marco/.test(i.name)), wp: __fwMap.waypoint }));
  check('saved, mission 2 unlocked, the circle and M back', sv.save.done.colis === 1 && sv.list[1] === 'sprint+' && sv.marks === 1 && sv.icon && !sv.wp, sv);
  const msg = await until(() => __fwPhone.test.msgs().some(m => m.from === 'marco' && /Sprint|course/i.test(m.text) && m.at), null, 20000);
  check('Marco texts about the next mission (with « Y aller »)', msg, await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'marco').map(m => m.text.slice(0, 80))));
  // la voiture prêtée s'en va quand on s'éloigne
  await leaveCar();
  const ret0 = await page.evaluate(() => __fwMis.test.ret());
  await tp(96, -10); await W(2500);
  const ret1 = await page.evaluate(() => ({ ret: __fwMis.test.ret(), n: __kitDbg.vehicles.filter(v => v._fwMis).length }));
  check('the lent car is taken back once you are far', ret0 >= 1 && ret1.ret === 0 && ret1.n === 0, { ret0, ret1 });

  // --- les échecs : le chrono, la mort, l'arrestation, l'abandon ; la police avant de commencer
  await tp(96, -131.8); await W(800);
  await page.evaluate(() => __fwEco.test.wanted(2)); await W(400);
  await clearToasts();
  const refused = await page.evaluate(() => __fwMis.test.start('colis'));
  check('wanted by the police: no mission (« Sème d’abord la police »)', refused === false && await toastSeen(/Sème d’abord la police/, 4000), await toasts());
  await page.evaluate(() => __fwEco.test.clearWanted()); await W(1500);
  await page.evaluate(() => __fwMis.test.start('colis')); await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 20000);
  await page.evaluate(() => { __fwMis.test.R().left = 0.4; });
  await waitOver(10000);
  bg = await big();
  check('time is up: MISSION ÉCHOUÉE « Trop tard »', /MISSION ÉCHOUÉE/i.test(bg.text) && /Trop tard/.test(bg.text) && /fail/.test(bg.cls), bg);
  check('the retry hint', await toastSeen(/Pour réessayer/, 12000), await toasts());
  await page.evaluate(() => __fwMis.test.start('colis')); await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 20000);
  await page.evaluate(() => __fwEco.arrested());
  await waitOver(10000);
  bg = await big();
  check('arrested: MISSION ÉCHOUÉE « Arrêté par la police »', /Arrêté par la police/.test(bg.text), bg);
  await W(1500);
  await tp(96, -131.8); await W(800);
  await page.evaluate(() => __fwMis.test.start('colis')); await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 20000);
  await page.evaluate(() => { const g = __game.player; g.hit(500, new __kitB.S(0, 0, 1), 'bullet'); });
  const dead = await waitOver(15000);
  bg = await big();
  check('dead: MISSION ÉCHOUÉE « Tu es mort »', dead && /Tu es mort/.test(bg.text), bg);
  await until(() => __game.player.alive, null, 60000); await W(2000);

  // --- l'appli Missions du téléphone
  await page.evaluate(() => __fwPhone.open('missions')); await W(600);
  let ph = await page.evaluate(() => __fwPhone.test.text());
  check('phone app: « Aller voir Marco », the list, tap to start', /Aller voir Marco/.test(ph) && /1\. Le colis/.test(ph) && /2\. Sprint de Palm Key/.test(ph) && /touche pour commencer/.test(ph) && /🔒/.test(ph), ph.slice(0, 400));
  await page.evaluate(() => __fwPhone.test.click('[data-mis="gps"]')); await W(500);
  check('« Aller voir Marco »: GPS to the workshop', JSON.stringify(await wp()) === JSON.stringify([96, -130.2]), await wp());
  await page.evaluate(() => __fwPhone.open('missions')); await W(500);
  const nm0 = await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'marco').length);
  await page.evaluate(() => __fwPhone.test.click('[data-mis="go:colis"]'));
  const go = await until(() => __fwMis.active && __fwMis.active.id === 'colis' && !__fwMis.test.state().loading, null, 20000);
  const brief = await until(n => __fwPhone.test.msgs().filter(m => m.from === 'marco').length > n, nm0, 10000);
  check('tap a mission in the app: it starts, Marco texts the details', go && brief && !(await page.evaluate(() => __fwPhone.isOpen)), await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'marco').slice(-1)[0].text.slice(0, 90)));
  await page.evaluate(() => __fwPhone.open('missions')); await W(600);
  ph = await page.evaluate(() => __fwPhone.test.text());
  check('during a mission: the objective and « Abandonner »', /Le colis/.test(ph) && /Monte dans la Muscle/.test(ph) && /Abandonner la mission/.test(ph) && !/touche pour commencer/.test(ph), ph.slice(0, 300));
  await page.evaluate(() => __fwPhone.test.click('[data-mis="quit"]'));
  await waitOver(8000);
  bg = await big();
  check('« Abandonner »: MISSION ÉCHOUÉE « Mission abandonnée »', /Mission abandonnée/.test(bg.text) && !(await page.evaluate(() => __fwPhone.isOpen)), bg);
  // pendant une mission : pas de livraison, pas de sommeil
  await page.evaluate(() => __fwMis.test.start('colis')); await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 20000);
  await clearToasts();
  const busy = await page.evaluate(() => { try { return __fwEco.test.go('poste', 'deliv') || 'go'; } catch (e) { return 'err ' + e.message; } });
  await W(500);
  log('  (job while on a mission)', JSON.stringify(busy), JSON.stringify(await toasts()));
  await page.evaluate(() => __fwMis.abandon()); await waitOver(8000); await W(500);

  // --- 2. la course (avec la Sport de Marco), les points de passage à la suite
  await tp(96, -131.8); await W(800);
  const c2 = await cash();
  await page.evaluate(() => __fwMis.test.start('sprint'));
  const rl = await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 60000);
  const grid = await page.evaluate(() => __fwMis.test.pilots());
  const gridOk = grid.length === 3 && [[368, -140.25], [368, -146.75], [378, -140.25]].every(([x, z], i) => Math.hypot(grid[i].at[0] - x, grid[i].at[1] - z) < 1.5);
  check('race: three drivers on the grid, past the Palm Key bridge', rl && gridOk, grid);
  car = await misCar();
  await enter(car.x, car.z, car.yaw);
  s = await st();
  const wg = await wp();
  check('race: « Va sur la grille de départ », GPS to the grid', /grille de départ/.test(s.obj) && !!wg && Math.hypot(wg[0] - 378, wg[1] + 146.75) < 1, { s, wg });
  await carTo(378, -146.75, -Math.PI / 2); await W(300);
  const counts = new Set();
  for (let i = 0; i < 160; i++) { const b = await big(); if (b && /on/.test(b.cls)) counts.add(b.text.trim()); const q = await st(); if (q && q.step === 2) break; await W(150); }
  for (let i = 0; i < 6; i++) { const b = await big(); if (b && /on/.test(b.cls)) counts.add(b.text.trim()); await W(150); }
  check('race: 3, 2, 1, Partez !', ['3', '2', '1'].every(n => counts.has(n)) && [...counts].some(t => /PARTEZ/i.test(t)), [...counts]);
  // les pilotes démarrent
  await until(() => __fwMis.test.pilots().every(p => p.v > 3), null, 60000);
  const pl = await page.evaluate(() => __fwMis.test.pilots());
  check('race: the drivers take off', pl.every(p => p.v > 3 && !p.done), pl);
  const cps = await page.evaluate(() => __fwMis.test.R().cps.map(c => [c.x, c.z, c.k]));
  const tr = await page.evaluate(() => { const t = __fwMis.test.R().tr; return { H: Array.from(t.H), N: t.N }; });
  for (let i = 0; i < cps.length; i++) {
    const [x, z, k] = cps[i];
    await carTo(x, z, tr.H[Math.min(k, tr.N - 1)]);
    await until(i => { const q = __fwMis.test.state(); return !q || q.cp > i; }, i, 8000);
  }
  const won = await waitOver(10000);
  bg = await big();
  const c3 = await cash();
  check('race: all the checkpoints in order, 1st place, 1 500 $', won && /MISSION RÉUSSIE/i.test(bg.text) && /Vainqueur/.test(bg.text) && c3 - c2 === 1500, { bg, paid: c3 - c2, cps: cps.length });
  const best = await page.evaluate(() => __fwMis.test.save().best.sprint);
  check('race: best time saved', best > 0, best);
  // les pilotes s'arrêtent (frein à main), la Sport et eux s'en vont quand on est loin
  await leaveCar(); await tp(-150, 0); await W(3000);
  check('race: the drivers’ cars leave once you are far', (await page.evaluate(() => __kitDbg.vehicles.filter(v => v._fwMis).length)) === 0, await page.evaluate(() => __fwMis.test.ret()));

  // --- 3. le voleur : il part, on le percute, il s'enfuit, on ramène la Ferrari
  await tp(96, -131.8); await W(800);
  const c4 = await cash();
  await page.evaluate(() => __fwMis.test.start('voleur'));
  await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 60000);
  check('thief: « La Ferrari du client ! Il démarre ! »', await toastSeen(/Il démarre/, 5000), await toasts());
  car = await misCar();
  await enter(car.x, car.z, car.yaw);
  const f0 = (await page.evaluate(() => __fwMis.test.pilots()))[0];
  await until(() => { const p = __fwMis.test.pilots()[0]; return p && p.v > 4; }, null, 60000);
  await W(4000);
  const f1 = (await page.evaluate(() => __fwMis.test.pilots()))[0];
  s = await st();
  check('thief: the Ferrari drives off along its route', !!f1 && f1.k > f0.k && f1.v > 4 && /Rattrape la Ferrari/.test(s.obj) && /Ferrari : 100 %/.test(s.extra), { f0, f1, s });
  // (on le rattrape : les chocs abîment la Ferrari)
  await page.evaluate(() => { const r = __fwMis.test.R(); r.f.damage = Math.min(1, r.dmg0 + 0.3); });
  await W(600);
  s = await st();
  check('thief: rammed, the Ferrari gauge drops', /Ferrari : 4\d %/.test(s.extra), s.extra);
  await page.evaluate(() => { const r = __fwMis.test.R(); r.f.damage = Math.min(1, r.dmg0 + 0.55); });
  const jumped = await waitStep(1, 10000);
  check('thief: he jumps out and runs away', jumped && await toastSeen(/saute de la Ferrari/, 4000), await toasts());
  await leaveCar();
  const fp = await page.evaluate(() => { const f = __fwMis.test.R().f; return { x: f.position.x, z: f.position.z, yaw: f.yaw, v: f.speed }; });
  await until(() => Math.abs(__fwMis.test.R().f.speed || 0) < 0.5, null, 20000);
  const fq = await page.evaluate(() => { const f = __fwMis.test.R().f; return { x: f.position.x, z: f.position.z, yaw: f.yaw, v: f.speed }; });
  await enter(fq.x, fq.z, fq.yaw);
  const s3 = await waitStep(2, 10000);
  s = await st();
  check('thief: in the Ferrari, « Ramène la Ferrari à l’atelier »', s3 && /Ramène la Ferrari/.test(s.obj) && (await page.evaluate(() => __kitDbg.car === __fwMis.test.R().f)), { fp, fq, s });
  await carTo(96, -137.6, -Math.PI / 2); await W(300);
  const ok3 = await waitOver(15000);
  bg = await big();
  const c5 = await cash();
  check('thief: Ferrari returned, MISSION RÉUSSIE, 1 200 $', ok3 && /Ferrari rendue/.test(bg.text) && c5 - c4 === 1200, { bg, paid: c5 - c4 });
  await leaveCar(); await W(500);

  // --- 4. le gang du port
  await tp(96, -131.8); await W(800);
  const c6 = await cash();
  await page.evaluate(() => __fwMis.test.start('gang'));
  const gl = await until(() => { const r = __fwMis.test.R(); return r && r.gang && r.gang.length === 5 && !__fwMis.test.state().loading; }, null, 120000);
  const arm = await page.evaluate(() => { const g = __game.player; return { vest: g.armour ? g.armour.vest || 0 : 0, guns: [...g.owned].filter(id => !/fists|bat|knife|katana/.test(id)), hand: g.weapon && g.weapon.id }; });
  check('gang: Marco gives a vest (and a pistol if you have no gun)', gl && arm.vest > 0 && arm.guns.length > 0, arm);
  await tp(60, 4); await W(4000);
  const gs = await page.evaluate(() => __fwMis.test.R().gang.map(n => ({ at: [n.feet.x, n.feet.y, n.feet.z].map(v => Math.round(v * 10) / 10), st: n.state, hp: n.health, alive: n.alive, gun: !!n.gun })));
  check('gang: five armed men on the docks, standing on the ground', gs.length === 5 && gs.every(n => n.alive && n.gun && n.at[1] > -0.5 && n.at[1] < 2.5), gs);
  s = await st();
  check('gang: « Va au port », 0 / 5', /Va au port/.test(s.obj) && /💀 0 \/ 5/.test(s.extra), s);
  await clearToasts();
  await tp(100, -2); await W(3000);
  const alert = await until(() => __fwMis.test.R().gang.filter(n => n.state === 'fight').length >= 3, null, 30000);
  check('gang: they spot you and fight', alert && await toastSeen(/repéré/, 3000), await page.evaluate(() => __fwMis.test.R().gang.map(n => n.state)));
  await page.evaluate(() => { const g = __game.player; g.health = g.maxHealth || 100; });
  await page.evaluate(() => { for (const n of __fwMis.test.R().gang) n.hit(500, new __kitB.S(0, 0, 1), 'bullet'); });
  const s4 = await waitStep(1, 30000);
  s = await st();
  const w4 = await page.evaluate(() => __fwEco.state.wanted);
  check('gang: all down, the police comes (« Sème la police »)', s4 && /Sème la police/.test(s.obj) && w4 >= 2, { s, w4 });
  await page.evaluate(() => __fwEco.test.clearWanted());
  const ok4 = await waitOver(60000);
  bg = await big();
  const c7 = await cash();
  check('gang: police lost, MISSION RÉUSSIE, 2 000 $', ok4 && /MISSION RÉUSSIE/i.test(bg.text) && c7 - c6 === 2000, { bg, paid: c7 - c6 });
  await W(1500);
  const gq = await page.evaluate(() => (__fwMis.test.R() ? 'still' : 'over'));
  log('  (gang over)', gq);

  // --- 5. le gros coup : le vrai coffre (perçage, sac), semer la police, revenir voir Marco
  await tp(96, -131.8); await W(800);
  const c8 = await cash();
  await page.evaluate(() => __fwMis.test.start('casse'));
  await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 20000);
  s = await st();
  check('heist: « Va au Crédit Palm Key et perce le coffre »', /Crédit Palm Key/.test(s.obj), s);
  // le perçage par le comptoir de la banque (comme un joueur)
  const vault = await page.evaluate(() => { const b = __fwEco.places.find(q => q.id === 'banque-palmkey'); const s = b && b.spots && b.spots.find(q => q.key === 'vault'); return s && s.at ? { x: s.at[0], z: s.at[1] } : null; });
  log('  (vault spot)', JSON.stringify(vault));
  let drilled = false;
  if (vault) {
    await tp(vault.x, vault.z); await W(1500);
    await page.evaluate(() => { const g = __game.player; const i = [...g.owned].indexOf('pistol'); try { g.giveWeapon('pistol'); } catch (e) {} });
    await page.evaluate(() => __fwEco.test.go('banque-palmkey', 'vault')); await W(500);
    const pv = await panel();
    log('  (vault panel)', JSON.stringify(pv && pv.items));
    if (pv && pv.items.some(t => /Percer le coffre/.test(t))) {
      await pick(/Percer le coffre/);
      drilled = await until(() => { const h = __fwEco.state.heists.find(q => q.id === 'banque-palmkey'); return h && h.phase === 'open'; }, null, 240000);
    }
  }
  check('heist: the vault is drilled open (alarm, police)', drilled, await page.evaluate(() => ({ h: __fwEco.state.heists.find(q => q.id === 'banque-palmkey'), w: __fwEco.state.wanted, job: __fwEco.state.job })));
  // le sac : 60 000 $
  await page.evaluate(() => __fwEco.test.bag(60000)); await W(300);
  const s5 = await waitStep(1, 10000);
  s = await st();
  check('heist: 60 000 $ in the bag → « Sème la police »', s5 && /Sème la police|Éloigne-toi/.test(s.obj) && /60 000/.test(s.extra.replace(/ | /g, ' ')), s);
  // on s'éloigne : la police semée, le butin est à toi
  const away = await page.evaluate(() => { const C = [[0, 60], [-150, 0], [-100, -60], [60, 200], [-60, 120]], P = __fwEco.places; const near = (x, z) => P.some(b => b.r && x > b.r[0] - 14 && x < b.r[2] + 14 && z > b.r[1] - 14 && z < b.r[3] + 14); return C.find(c => !near(c[0], c[1])) || C[0]; });
  await page.evaluate(() => __fwEco.test.clearWanted());
  await tp(away[0], away[1]); await W(1500);
  const s6 = await waitStep(2, 20000);
  s = await st();
  check('heist: police lost, the loot is yours → « Retourne voir Marco »', s6 && /Retourne voir Marco/.test(s.obj), { s, bag: await page.evaluate(() => __fwEco.state.bag) });
  await tp(96, -130.2); await W(300);
  const ok5 = await waitOver(15000);
  bg = await big();
  const c9 = await cash();
  check('heist: back at Marco’s, MISSION RÉUSSIE, 5 000 $ (and the 60 000 $ loot)', ok5 && /Butin à l’abri/.test(bg.text) && c9 - c8 >= 5000 + 60000 - 1 && c9 - c8 <= 5000 + 60000 + 1, { bg, paid: c9 - c8 });
  const all = await page.evaluate(() => __fwMis.list.map(m => m.done));
  check('the first five missions done', all.slice(0, 5).every(n => n >= 1), all);
  // --- rejouer : la moitié de la récompense
  const c10 = await cash();
  await page.evaluate(() => __fwMis.test.start('casse')); await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 20000);
  await page.evaluate(() => __fwEco.test.bag(55000)); await waitStep(1, 10000);
  await tp(away[0], away[1]); await waitStep(2, 20000);
  await tp(96, -130.2); await waitOver(15000);
  const c11 = await cash();
  check('replay: half the reward (2 500 $)', c11 - c10 === 2500 + 55000, c11 - c10);
  await tp(96, -130.3); await W(1200);
  await page.evaluate(() => __press('KeyF'));
  await until(() => !!__fwEco.state.panel, null, 8000);
  p = await panel();
  check('Marco’s panel: 5 / 9, the first five ✅, « Contre la montre » open', !!p && /5 \/ 9/.test(p.sub) && p.items.slice(0, 5).every(t => /^\d?✅/.test(t)) && /^\d?🎯 6\. Contre la montre/.test(p.items[5]), p && { sub: p.sub, items: p.items });
  await page.evaluate(() => __fwEco.test.close());
  await page.close();
}

/* ------------------------------------------------------------------ les pilotes de la course --- */
async function race(browser) {
  const traffic = /traffic=on/.test(process.argv.slice(5).join(' '));
  const { page } = await boot(browser, { viewport: { width: 960, height: 600 } }, 'race', traffic ? 'quality=low' : 'quality=low&traffic=off');
  const { W, until, tp, st, enter, carTo, misCar, waitOver, big } = helpers(page);
  await page.evaluate(() => __fwMis.test.unlockAll());
  await tp(96, -131.8); await W(800);
  await page.evaluate(() => __fwMis.test.start('sprint'));
  await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 60000);
  const car = await misCar();
  await enter(car.x, car.z, car.yaw);
  await carTo(378, -146.75, -Math.PI / 2);
  await until(() => __fwMis.test.state() && __fwMis.test.state().step === 2, null, 120000);
  // on reste sur la grille : les pilotes font toute la course
  const t0 = await page.evaluate(() => __fwTraffic ? __fwTraffic.clock : 0);
  const T = await page.evaluate(() => { const t = __fwMis.test.R().tr; return { X: Array.from(t.X), Z: Array.from(t.Z), N: t.N, len: t.len }; });
  // l'enregistreur (dans la page, à chaque image) : quand un pilote s'écarte de plus de 4 m de son tracé, on garde
  // ses dernières secondes et ce qui l'entourait, pour comprendre ce qui l'a fait sortir
  await page.evaluate(() => {
    const R0 = __fwMis.test.R(), tr = R0.tr, H = R0.ai.map(() => []);
    window.__exc = R0.ai.map(() => null);
    // la tenue de route : hors de la bande « sa voie ↔ la voie d'en face » (de -1,6 m à droite à 3,8 + 1,6 m à gauche),
    // les tête-à-queue (la voiture de travers à plus de 60° de la route, en roulant), les chocs (les dégâts)
    window.__ctl = R0.ai.map(() => ({ exc: 0, excAt: null, spins: 0, spinAt: null, spinning: false, dmg: 0, hits: [] }));
    const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
    const near = c => {
      const out = [];
      for (const v of __kitDbg.vehicles) { if (v === c || !v.position) continue; const d = Math.hypot(v.position.x - c.position.x, v.position.z - c.position.z); if (d < 35) out.push({ d: r1(d), x: r1(v.position.x), z: r1(v.position.z), kmh: Math.round((v.speed || 0) * 3.6), yaw: r2(v.yaw || 0), tr: !!v._fwTraffic, pl: v === __kitDbg.car, mis: !!v._fwMis, key: (v._fw && v._fw.key) || v.name, parked: !!(v._fwC && v._fwC.parked) }); }
      const bus = ((window.__fwTraffic && __fwTraffic.extra) || []).filter(o => Math.hypot(o[0] - c.position.x, o[1] - c.position.z) < 35).map(o => [r1(o[0]), r1(o[1]), o[4] ? r1(o[4].vx || 0) : 0, o[4] ? r1(o[4].vz || 0) : 0]);
      return { out, bus };
    };
    const tick = () => {
      const R = __fwMis.test.R(); if (R !== R0) { clearInterval(window.__excTimer); return; }
      const t = window.__fwTraffic ? __fwTraffic.clock : 0;
      R.ai.forEach((p, i) => {
        const c = p.car; if (!c || p.done || p.hold) return;
        let bd = 1e9; for (let k = Math.max(0, p.k - 4); k < Math.min(tr.N, p.k + 5); k++) bd = Math.min(bd, Math.hypot(tr.X[k] - c.position.x, tr.Z[k] - c.position.z));
        const a = c.ai || {}, b = p.blk;
        const rec = { t: r2(t), x: r1(c.position.x), z: r1(c.position.z), v: r1(c.speed || 0), yaw: r2(c.yaw), h: r2(tr.H[p.k]), k: p.k, lat: r1(bd), off: r1(p.off), offT: p.offT, nud: r2(p.nud || 0), vt: r1(p.vt || 0), blk: b ? [r1(b.fe), r1(b.vq), r1(b.far)] : null, thr: r2(a.throttle || 0), st: r2(a.steer || 0), hb: !!a.handbrake, rev: r1(p.rev || 0), stk: r1(p.stuck || 0), pass: r1(p.passing || 0), dmg: r2(c.damage || 0) };
        const h = H[i]; h.push(rec); if (h.length > 80) h.shift();
        if (h.length % 10 === 0) rec.near = near(c);
        const C = window.__ctl[i], tx = Math.sin(tr.H[p.k]), tz = Math.cos(tr.H[p.k]);
        const l = -(c.position.x - tr.X[p.k]) * tz + (c.position.z - tr.Z[p.k]) * tx, ex = Math.max(0, -l - 1.6, l - 5.4);
        rec.l = r1(l);
        if (ex > C.exc) { C.exc = ex; C.excAt = { t: r2(t), at: [rec.x, rec.z], l: r1(l), v: rec.v, off: rec.off }; }
        let dy = c.yaw - tr.H[p.k]; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        const sp = Math.abs(dy) > 1.05 && Math.abs(c.speed || 0) > 2 && !p.rev;
        if (sp && !C.spinning) { C.spins++; if (!C.spinAt) C.spinAt = { t: r2(t), at: [rec.x, rec.z], dy: r2(dy), v: rec.v }; }
        C.spinning = sp;
        // un choc (les dégâts montent) : ce qui s'est passé juste avant, et qui était autour
        const dm = r2(c.damage || 0);
        if (dm > C.dmg + 0.03 && C.hits.length < 4) C.hits.push({ t: r2(t), at: [rec.x, rec.z], from: C.dmg, to: dm, hist: h.slice(-14).map(q => [q.t, q.x, q.z, q.v, q.yaw, q.off, q.offT, q.blk, q.vt, q.thr, q.st]), now: near(c) });
        C.dmg = dm;
        const stopO = Math.abs(c.speed || 0) < 0.5 && l > 2.5 && t - (window.__t0 || 0) > 12;   // arrêté sur la voie d'en face (pas sur la grille)
        if (!window.__exc[i] && (ex > 1.5 || sp || stopO || (Math.abs(p.off) < 0.3 && bd > 4))) window.__exc[i] = { name: p.name, t: r2(t), why: ex > 1.5 ? 'exc' : sp ? 'spin' : stopO ? 'stop-other-lane' : 'lat', hist: h.slice(-60), now: near(c) };
      });
    };
    window.__t0 = window.__fwTraffic ? __fwTraffic.clock : 0;
    // les chocs, d'après le moteur physique : contre quoi (le nom de l'objet), où, et la force
    window.__bumps = R0.ai.map(() => []);
    R0.ai.forEach((p, i) => {
      const b = p.car && p.car.body; if (!b || !b.getCollisionObservable) return;
      try {
        b.setCollisionCallbackEnabled(true);
        b.getCollisionObservable().add(e => {
          const L = window.__bumps[i]; if (L.length >= 30) return;
          const imp = e.impulse || 0; if (imp < 800) return;
          const o = e.collidedAgainst, tn = o && o.transformNode, pt = e.point;
          L.push({ t: r2(window.__fwTraffic ? __fwTraffic.clock : 0), other: tn ? tn.name : '?', mt: o && o.getMotionType ? o.getMotionType() : null, imp: Math.round(imp), at: pt ? [r1(pt.x), r1(pt.y), r1(pt.z)] : null, v: r1(p.car.speed || 0) });
        });
      } catch (e) { window.__bumpErr = String(e); }
    });
    window.__excTimer = setInterval(tick, 80);
  });
  const S = { lat: [0, 0, 0], latAt: [null, null, null], latOv: [0, 0, 0], vmax: [0, 0, 0], tp: [0, 0, 0], tpAt: [], stall: [0, 0, 0], sameT: [0, 0, 0], samples: 0, last: null, prevK: [0, 0, 0], prevAt: null };
  const wall = Date.now();
  let clk = t0;
  while (Date.now() - wall < 900000) {
    const P = await page.evaluate(() => __fwMis.test.pilots());
    const c1 = await page.evaluate(() => __fwTraffic ? __fwTraffic.clock : 0), gdt = c1 - clk; clk = c1;   // le temps du jeu (pas celui de l'horloge murale)
    S.samples++;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      // l'écart au tracé (hors dépassement ; plus mesuré une fois la ligne passée : il freine tout droit après l'arrivée)
      let bd = 1e9; for (let k = Math.max(0, p.k - 4); k < Math.min(T.N, p.k + 5); k++) bd = Math.min(bd, Math.hypot(T.X[k] - p.at[0], T.Z[k] - p.at[1]));
      if (!p.done) {
        if (Math.abs(p.off) < 0.3 && Math.abs(p.v) > 3) { if (bd > S.lat[i]) { S.lat[i] = bd; S.latAt[i] = { k: p.k, at: p.at, v: p.v, hops: p.hops, gt: +(clk - t0).toFixed(1) }; } }
        else S.latOv[i] = Math.max(S.latOv[i], bd);
      }
      S.vmax[i] = Math.max(S.vmax[i], p.v);
      // un saut de plus de 40 m sans « hop » (le pilote remis plus loin quand personne ne regarde) : une téléportation visible
      if (S.prevAt && Math.hypot(S.prevAt[i][0] - p.at[0], S.prevAt[i][1] - p.at[1]) > 40) S.tpAt.push({ name: p.name, from: S.prevAt[i], to: p.at, k: p.k, hop: p.hops > (S.prevHops ? S.prevHops[i] : 0), gt: +(clk - t0).toFixed(1) });
      if (S.prevAt && Math.hypot(S.prevAt[i][0] - p.at[0], S.prevAt[i][1] - p.at[1]) > 40 && !(p.hops > (S.prevHops ? S.prevHops[i] : 0))) S.tp[i]++;
      const was = S.sameT[i];
      if (!p.done && p.k === S.prevK[i]) { S.stall[i]++; S.sameT[i] += gdt; } else S.sameT[i] = 0;
      S.prevK[i] = p.k;
      // coincé depuis 12 s (de jeu) : ce qui l'entoure (pour comprendre), une fois
      if (was < 12 && S.sameT[i] >= 12) {
        const around = await page.evaluate(i => {
          const p = __fwMis.test.R().ai[i], c = p.car, D = __kitDbg, T = __fwTraffic, out = [];
          for (const v of D.vehicles) { if (v === c || !v.position) continue; const d = Math.hypot(v.position.x - c.position.x, v.position.z - c.position.z); if (d > 30) continue; out.push({ d: +d.toFixed(1), key: v._fw && v._fw.key || v.name, traffic: !!v._fwTraffic, mis: !!v._fwMis, player: v === D.car, parked: !!(v._fwC && v._fwC.parked), why: v._fwC && v._fwC.why, kmh: Math.round((v.speed || 0) * 3.6), wrecked: !!v.wrecked, at: [+v.position.x.toFixed(1), +v.position.z.toFixed(1)] }); }
          const bus = (T && T.extra || []).filter(o => Math.hypot(o[0] - c.position.x, o[1] - c.position.z) < 30).map(o => [+o[0].toFixed(1), +o[1].toFixed(1)]);
          return { name: p.name, k: p.k, off: p.off, offT: p.offT, waitB: p.waitB, hops: p.hops, ai: c.ai, at: [c.position.x, c.position.z], around: out, bus };
        }, i);
        log('  (stall)', JSON.stringify(around));
        try { await page.evaluate(i => { const c = __fwMis.test.R().ai[i].car; window.__stallCam = [c.position.x - Math.sin(c.yaw) * 16, c.position.y + 7, c.position.z - Math.cos(c.yaw) * 16, c.position.x, c.position.y, c.position.z]; }, i);
          const v = await page.evaluate(() => window.__stallCam); const H = helpers(page); await H.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]); await W(1500); await H.shot('stall_' + p.name + '_' + S.samples); await H.back(); } catch (e) { log('stall shot', String(e).slice(0, 200)); }
      }
    }
    S.prevAt = P.map(p => p.at); S.prevHops = P.map(p => p.hops || 0);
    S.last = P;
    if (P.every(p => p.done)) break;
    await W(1500);
  }
  const t1 = await page.evaluate(() => __fwTraffic ? __fwTraffic.clock : 0);
  log('  (race pilots)', JSON.stringify({ traffic, ...S, prevAt: undefined, prevHops: undefined, gameT: Math.round(t1 - t0), len: T.len, hops: S.last.map(p => p.hops) }));
  const EXC = await page.evaluate(() => window.__exc || []);
  for (const e of EXC) if (e) { log('  (excursion) ' + e.name + ' ' + e.why + ' t=' + e.t + ' now=' + JSON.stringify(e.now)); for (const h of e.hist) log('    ' + JSON.stringify(h)); }
  const CTL = await page.evaluate(() => (window.__ctl || []).map(c => ({ exc: Math.round(c.exc * 10) / 10, excAt: c.excAt, spins: c.spins, spinAt: c.spinAt, dmg: c.dmg, hits: c.hits })));
  log('  (control)', JSON.stringify(CTL.map(c => ({ ...c, hits: c.hits.length }))));
  CTL.forEach((c, i) => c.hits.forEach(hh => log('  (hit) ' + ['Rico', 'Jade', 'Vlad'][i] + ' ' + JSON.stringify(hh))));
  const BUMPS = await page.evaluate(() => ({ b: window.__bumps || [], err: window.__bumpErr || null }));
  BUMPS.b.forEach((L, i) => log('  (bumps) ' + ['Rico', 'Jade', 'Vlad'][i] + ' ' + JSON.stringify(L)));
  if (BUMPS.err) log('  (bumps err) ' + BUMPS.err);
  check('race: the three drivers finish the course' + (traffic ? ' (with traffic)' : ''), S.last.every(p => p.done), S.last);
  check('race: they stay on their line (max ' + S.lat.map(v => v.toFixed(1)).join('/') + ' m)', S.lat.every(v => v < (traffic ? 5 : 3.5)), S.lat);
  check('race: they stay on the road (beyond their lanes: ' + CTL.map(c => c.exc.toFixed(1)).join('/') + ' m)', CTL.every(c => c.exc < (traffic ? 2.5 : 1.5)), CTL.map(c => c.excAt));
  check('race: no spin (' + CTL.map(c => c.spins).join('/') + ')', CTL.every(c => c.spins === 0), CTL.map(c => c.spinAt));
  check('race: no crash (damage ' + CTL.map(c => c.dmg).join('/') + ')', CTL.every(c => c.dmg < (traffic ? 0.35 : 0.2)), CTL.map(c => c.dmg));
  check('race: no teleport back onto the road', S.tp.every(n => n === 0), S.tp);
  check('race: real speeds (max km/h ' + S.vmax.map(v => Math.round(v * 3.6)).join('/') + ')', S.vmax.every(v => v > 25), S.vmax);
  // le dernier : la course est perdue quand tout le monde a fini
  const lost = await waitOver(240000);
  const bg = await big();
  check('race: last place → MISSION ÉCHOUÉE', lost && /MISSION ÉCHOUÉE/i.test(bg.text), bg);
  // le voleur, suivi de près (la voiture du joueur posée derrière lui) : il va au bout de sa route
  await W(1500);
  if (await page.evaluate(() => !!__kitDbg.car)) { await page.evaluate(() => __press('KeyF')); await until(() => !__kitDbg.car, null, 8000); await W(800); }   // on descend de la voiture de course
  await tp(96, -131.8); await W(800);
  await page.evaluate(() => __fwMis.test.start('voleur'));
  await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 60000);
  const mc = await misCar();
  await enter(mc.x, mc.z, mc.yaw);
  const V = { lat: 0, vmax: 0, tp: 0, prev: null, k: 0 };
  const T2 = await page.evaluate(() => { const t = __fwMis.test.R().tr; return { X: Array.from(t.X), Z: Array.from(t.Z), H: Array.from(t.H), N: t.N }; });
  const w2 = Date.now();
  let end = null;
  while (Date.now() - w2 < 700000) {
    const q = await page.evaluate(() => ({ p: __fwMis.test.pilots()[0], s: __fwMis.test.state(), b: __fwMis.test.big() }));
    if (!q.s) { end = q.b; break; }
    const p = q.p; if (!p) break;
    let bd = 1e9; for (let k = Math.max(0, p.k - 4); k < Math.min(T2.N, p.k + 5); k++) bd = Math.min(bd, Math.hypot(T2.X[k] - p.at[0], T2.Z[k] - p.at[1]));
    if (Math.abs(p.off) < 0.3 && !p.done) V.lat = Math.max(V.lat, bd);
    V.vmax = Math.max(V.vmax, p.v);
    if (V.prev && Math.hypot(V.prev[0] - p.at[0], V.prev[1] - p.at[1]) > 40) V.tp++;
    V.prev = p.at; V.k = p.k;
    // le joueur 25 m derrière lui, sur son tracé
    // (pas avant qu'il ait fait 25 m : on ne pose pas la voiture sur la sienne)
    const kb = p.k - 12;
    if (kb >= 1) await page.evaluate(([x, z, h]) => { const c = __kitDbg.car; if (c) c.teleport(x, z, h); }, [T2.X[kb], T2.Z[kb], T2.H[kb]]);
    await W(1500);
  }
  log('  (thief)', JSON.stringify({ ...V, end }));
  check('thief: he drives his whole route (junction, bridge) and gets away', !!end && /pont de Port Ardent/.test(end.text) && V.tp === 0, { end, V });
  check('thief: he stays on his line (max ' + V.lat.toFixed(1) + ' m)', V.lat < (traffic ? 5 : 3.5), V.lat);
  await page.close();
}

/* ------------------------------------------------------------------ sur téléphone ------------- */
async function mobile(browser) {
  const { page } = await boot(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'mobile');
  const { W, until, tp, shot, layout, ov, enter, misCar } = helpers(page);
  await tp(96, -131.8); await W(1500);
  // l'aide des poings parle des boutons de l'écran (pas des touches du clavier)
  const hint = await page.evaluate(() => { const e = document.getElementById('weapon'); return e ? e.textContent : null; });
  check('mobile: the fists hint names the on-screen buttons', !!hint && /Coup : frapper, Pied : coup de pied/.test(hint) && !/clic/.test(hint), hint);
  await page.evaluate(() => __fwMis.test.start('colis'));
  await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 30000);
  await W(800);
  let lay = await layout();
  await shot('m_mission_titre');
  check('mobile portrait: the big title fits the screen', !!lay.big && lay.big[0] >= 0 && lay.big[2] <= lay.vw, lay.big);
  await W(4500);
  const car = await misCar();
  await enter(car.x, car.z, car.yaw); await W(1500);
  lay = await layout();
  check('mobile portrait: the mission box overlaps nothing', !!lay.mis && lay.mis[0] >= 0 && lay.mis[2] <= lay.vw && !ov(lay.mis, lay.map) && !ov(lay.mis, lay.health) && !ov(lay.mis, lay.money) && !ov(lay.mis, lay.phone) && !ov(lay.mis, lay.needs) && !ov(lay.mis, lay.weapon), lay);
  await shot('m_mission_portrait');
  await page.setViewportSize({ width: 844, height: 390 }); await W(1500);
  lay = await layout();
  check('mobile landscape: the mission box overlaps nothing', !!lay.mis && lay.mis[2] <= lay.vw && lay.mis[3] <= lay.vh && !ov(lay.mis, lay.map) && !ov(lay.mis, lay.health) && !ov(lay.mis, lay.money) && !ov(lay.mis, lay.phone) && !ov(lay.mis, lay.needs), lay);
  await shot('m_mission_paysage');
  await page.evaluate(() => __fwMis.abandon()); await W(1200);
  await shot('m_mission_echec');
  await page.close();
}

/* ------------------------------------------------------------------ les images ---------------- */
async function views(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'views');
  const { W, until, tp, shot, view, back, enter, carTo, misCar, pick } = helpers(page);
  // Marco et son cercle jaune, devant l'atelier
  await tp(96, -131.8); await W(1500);
  await until(() => { const p = __fwLife.pops.find(q => q.id === 'mis-marco'); return p && p.state === 'on' && p.n > 0; }, null, 60000);
  await tp(92, -138); await W(2500);
  await view([90.5, 2.1, -141.5], [97, 0.9, -130.5]); await W(2500); await shot('v_marco');
  await back(); await tp(96, -130.3); await W(1500);
  await page.evaluate(() => __press('KeyF')); await W(1200); await shot('v_panneau');
  await pick(/Le colis/); await W(800); await shot('v_brief');
  await pick(/C’est parti/); await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 30000);
  await W(700); await shot('v_debut');
  // en route : l'objectif, le chrono, le GPS
  const car = await misCar();
  await enter(car.x, car.z, car.yaw); await W(5000);
  await shot('v_objectif');
  // le fret de l'aéroport : le cercle et le colis
  await carTo(-192, 270, -Math.PI / 2); await W(3000);
  await view([-190, 3.2, 262], [-205, 0.6, 272]); await W(2500); await shot('v_fret');
  await back();
  await carTo(-205, 271.7, -Math.PI / 2); await W(2500);
  await carTo(96, -137.6, -Math.PI / 2);
  await until(() => !__fwMis.active, null, 20000); await W(600);
  await shot('v_reussie');
  // la course : la grille, le départ (on descend d'abord de la Muscle)
  await page.evaluate(() => { if (__kitDbg.car) __press('KeyF'); }); await until(() => !__kitDbg.car, null, 6000); await W(800);
  await page.evaluate(() => __fwMis.test.start('sprint'));
  await until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 60000);
  const sc = await misCar();
  await enter(sc.x, sc.z, sc.yaw);
  await carTo(378, -146.75, -Math.PI / 2); await W(500);
  await until(() => { const b = __fwMis.test.big(); return b && /on/.test(b.cls) && /^\s*2/.test(b.text); }, null, 60000);
  await shot('v_course_depart');
  await view([392, 3.5, -152], [366, 0.8, -142]); await W(1500); await shot('v_grille');
  await back();
  await until(() => __fwMis.test.state() && __fwMis.test.state().step === 2, null, 60000);
  await until(() => __fwMis.test.pilots().every(p => p.s > 150), null, 400000);
  const P = await page.evaluate(() => __fwMis.test.pilots());
  const lead = P.reduce((a, b) => (b.s > a.s ? b : a));
  // devant le premier, en regardant les pilotes arriver (la course va vers l'ouest)
  await view([lead.at[0] - 24, 2.6, lead.at[1] + 5.5], [lead.at[0] + 4, 0.9, lead.at[1] - 1]); await W(1200); await shot('v_course');
  await back();
  await page.evaluate(() => __fwMis.abandon()); await W(1500);
  // le gang du port
  await page.evaluate(() => __fwMis.test.unlockAll());
  await page.evaluate(() => { if (__kitDbg.car) __press('KeyF'); }); await W(1500);
  await page.evaluate(() => __fwMis.test.start('gang'));
  await until(() => { const r = __fwMis.test.R(); return r && r.gang && r.gang.length === 5 && !__fwMis.test.state().loading; }, null, 120000);
  await tp(60, 4); await W(5000);
  await view([111.5, 3.2, -3], [105.5, 0.9, -22]); await W(2500); await shot('v_gang');
  await back();
  await page.evaluate(() => __fwMis.abandon()); await W(5000);
  // l'appli Missions du téléphone
  await page.evaluate(() => __fwPhone.open('missions')); await W(1200); await shot('v_appli');
  await page.close();
}

/* ------------------------------------------------------------------ v24 : les quatre nouvelles missions --- */
async function v24(browser) {
  const traffic = /traffic=on/.test(process.argv.slice(5).join(' '));
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'v24', traffic ? 'quality=low' : 'quality=low&traffic=off');
  const H = helpers(page);
  const { W, until, tp, panel, pick, cash, toastSeen, toasts, clearToasts, st, big, enter, leaveCar, carTo, misCar, waitStep, waitOver } = H;
  const C = await page.evaluate(() => __fwMis.test.C);
  const pilot = () => page.evaluate(() => __fwMis.test.pilots()[0]);
  const startM = async id => {
    await tp(96, -131.8); await W(800); await clearToasts();
    await page.evaluate(id => __fwMis.test.start(id), id);
    return until(() => __fwMis.test.state() && !__fwMis.test.state().loading, null, 180000);
  };
  const out = async () => { if (await page.evaluate(() => !!__kitDbg.car)) { await leaveCar(); await W(500); } };
  // ONLY=fourgon : seulement le fourgon (le reste de la deuxième série est sauté)
  const ONLY = process.env.ONLY || '';
  let ok, s, car, c0, c1, bg;
  if (!ONLY) {

    // --- la liste : 9 missions ; la deuxième série s'ouvre après « Le colis »
    let L = await page.evaluate(() => __fwMis.list.map(m => m.id + (m.open ? '+' : '-')));
    check('v24: 9 missions, only « Le colis » open at first', L.length === 9 && L.filter(x => x.endsWith('+')).length === 1 && L[0] === 'colis+', L);
    await page.evaluate(() => __fwMis.test.setDone('colis', 1));
    L = await page.evaluate(() => __fwMis.list.map(m => m.id + (m.open ? '+' : '-')));
    check('v24: after « Le colis »: the race and « Contre la montre » open, the rest locked', L[1] === 'sprint+' && L[5] === 'chrono+' && L[2] === 'voleur-' && L[6] === 'filature-' && L[7] === 'import-' && L[8] === 'fourgon-', L);
    await tp(96, -130.3); await W(1200);
    await page.evaluate(() => __press('KeyF')); await W(800);
    let p = await panel();
    check('v24: Marco’s panel lists 9 missions, « La filature » locked behind « Contre la montre »', !!p && p.items.length === 9 && /🎯 6\. Contre la montre/.test(p.items[5]) && /🔒 7\. La filature/.test(p.items[6]), p && p.items);
    await page.evaluate(() => __fwEco.test.close()); await W(400);

    // --- 6. contre la montre : le parcours d'un pilote, pour les médailles (sans circulation)
    if (!traffic) {
      for (const key of ['h2r', 'sport']) {
        await tp(60, -128); await W(500);
        const g = await page.evaluate(([k, pts]) => __fwMis.test.ghost(k, pts, { max: 240 }), [key, C.CHRONO.pts]);
        log('  (ghost ' + key + ')', JSON.stringify(g));
        check('chrono: a pilot rides the whole course on the ' + key + ' (time ' + g.t + ' s, medals ' + [C.CHRONO.or, C.CHRONO.argent, C.CHRONO.bronze].join('/') + ')', g.done && !g.wrecked && g.hops === 0, g);
      }
    }
    let ok = await startM('chrono');
    let s = await st(), car = await misCar();
    check('chrono: the superbike at the kerb, « Monte sur le superbike »', ok && !!car && /superbike/.test(s.obj), { s, car });
    let c0 = await cash();
    await enter(car.x, car.z, car.yaw);
    check('chrono: on the bike: « Va sur la ligne de départ »', await until(() => /ligne de départ/.test(__fwMis.test.state().obj), null, 8000), await st());
    await carTo(C.CHRONO.pts[0][0], C.CHRONO.pts[0][1], -Math.PI / 2); await W(300);
    ok = await waitStep(2, 60000);                                         // (3 s de jeu : ici, plus de 20 s)
    check('chrono: on the line: 3, 2, 1, go', ok, await st());
    const cps = await page.evaluate(() => __fwMis.test.R().cps.map(c => [c.x, c.z]));
    // par chaque point, dans l'ordre : on attend que le jeu l'ait compté avant d'aller au suivant (une image peut durer
    // plus d'une demi-seconde ici, quand un quartier se charge)
    const viaCps = async (list, i0) => {
      for (let i = 0; i < list.length; i++) {
        await carTo(list[i][0], list[i][1], -Math.PI / 2);
        await until(n => { const R = __fwMis.test.R(); return !R || R.over || R.cp > n; }, i0 + i, 10000);
      }
    };
    await viaCps(cps, 0);
    ok = await waitOver(120000);
    let bg = await big(), c1 = await cash();
    const best = await page.evaluate(() => __fwMis.test.save().best.chrono);
    check('chrono: every point in time: MISSION RÉUSSIE 🥇 Or, 1 000 $, record saved', ok && /🥇 Or/.test(bg.text) && c1 - c0 === 1000 && best > 0, { bg, paid: c1 - c0, best, n: cps.length });
    await out();
    // rejouer : l'argent (la moitié de 500 $), puis trop lent (échec)
    for (const [t, want] of [[C.CHRONO.or + 2, 'argent'], [C.CHRONO.bronze + 4, 'lent']]) {
      await startM('chrono');
      car = await misCar(); c0 = await cash();
      await enter(car.x, car.z, car.yaw);
      await carTo(C.CHRONO.pts[0][0], C.CHRONO.pts[0][1], -Math.PI / 2); await W(300);
      await waitStep(2, 60000);
      await viaCps(cps.slice(0, -1), 0);
      await page.evaluate(t => { __fwMis.test.R().t = t; }, t);
      const lc = cps[cps.length - 1]; await carTo(lc[0], lc[1], -Math.PI / 2);
      ok = await waitOver(120000); bg = await big(); c1 = await cash();
      if (want === 'argent') check('chrono replay: 🥈 Argent, half the reward (250 $)', ok && /🥈 Argent/.test(bg.text) && c1 - c0 === 250, { bg, paid: c1 - c0 });
      else check('chrono: too slow: MISSION ÉCHOUÉE « Trop lent »', ok && /MISSION ÉCHOUÉE/i.test(bg.text) && /Trop lent/.test(bg.text), bg);
      await W(1200); await out();
    }

    // --- 7. la filature : aller à l'aéroport, le suivre de loin, l'observer
    await page.evaluate(() => __fwMis.test.setDone('chrono', 1));
    ok = await startM('filature');
    car = await misCar(); c0 = await cash();
    let t0 = await pilot();
    s = await st();
    check('filature: Marco’s Compacte, Tony’s car parked at the airport, « Monte dans la Compacte »', ok && !!car && !!t0 && Math.hypot(t0.at[0] - C.TONY.spots[0][0], t0.at[1] - C.TONY.spots[0][1]) < 30 && /Compacte/.test(s.obj), { s, t0, car });
    await enter(car.x, car.z, car.yaw);
    check('filature: « Va à l’aéroport »', await until(() => /aéroport/.test(__fwMis.test.state().obj), null, 8000), await st());
    await carTo(t0.at[0] - 62, 268.3, Math.PI / 2); await W(500);
    ok = await waitStep(1, 30000);
    check('filature: close enough: Tony drives off (« suis-le »)', ok && await toastSeen(/Tony démarre/, 5000), await toasts());
    const T3 = await page.evaluate(() => { const t = __fwMis.test.R().tr; return { X: Array.from(t.X), Z: Array.from(t.Z), H: Array.from(t.H), N: t.N }; });
    let maxS = 0, w0 = Date.now(), lat = 0, last = null;
    while (Date.now() - w0 < 600000) {
      const q = await page.evaluate(() => ({ p: __fwMis.test.pilots()[0], s: __fwMis.test.state() }));
      if (!q.s || q.s.step === 2) { last = q; break; }
      const sm = /👁️ (\d+) %/.exec(q.s.extra || ''); if (sm) maxS = Math.max(maxS, +sm[1]);
      const pp = q.p; let bd = 1e9; for (let k = Math.max(0, pp.k - 4); k < Math.min(T3.N, pp.k + 5); k++) bd = Math.min(bd, Math.hypot(T3.X[k] - pp.at[0], T3.Z[k] - pp.at[1]));
      if (Math.abs(pp.off) < 0.3 && !pp.done) lat = Math.max(lat, bd);
      const kb = pp.k - 20;                                               // 40 m derrière lui, sur son tracé
      if (kb >= 1) await page.evaluate(([x, z, h]) => { const c = __kitDbg.car; if (c) c.teleport(x, z, h); }, [T3.X[kb], T3.Z[kb], T3.H[kb]]);
      await W(1500);
      last = q;
    }
    s = await st();
    check('filature: 40 m behind him all the way: not spotted, he parks at the Diner du Sud', !!s && s.step === 2 && maxS < 60, { s, maxS, last: last && last.p });
    check('filature: Tony stays on his line (max ' + lat.toFixed(1) + ' m)', lat < (traffic ? 5 : 3.5), lat);
    ok = await waitOver(120000); bg = await big(); c1 = await cash();
    // (+1 800 $ ; une amende de 135 $ peut s'y retrancher : la voiture déplacée d'un coup derrière Tony grille parfois un feu)
    check('filature: watched from afar: MISSION RÉUSSIE, 1 800 $', ok && /Tony retrouve Vlad/.test(bg.text) && /\+1 800 \$/.test(bg.text) && (c1 - c0 === 1800 || c1 - c0 === 1800 - 135), { bg, paid: c1 - c0 });
    await W(1200); await out();
    // trop près : il te repère
    await startM('filature');
    car = await misCar(); await enter(car.x, car.z, car.yaw);
    t0 = await pilot();
    await carTo(t0.at[0] - 62, 268.3, Math.PI / 2); await W(500);
    await waitStep(1, 30000);
    for (const w1 = Date.now(); Date.now() - w1 < 240000;) {              // (jusqu'à ce qu'il te repère)
      const q = await page.evaluate(() => ({ p: __fwMis.test.pilots()[0], s: __fwMis.test.state() }));
      if (!q.s || !q.p) break;
      const kb = Math.max(0, q.p.k - 4);                                   // collé à son pare-chocs
      if (q.p.k >= 6) await page.evaluate(([x, z, h]) => { const c = __kitDbg.car; if (c) c.teleport(x, z, h); }, [T3.X[kb], T3.Z[kb], T3.H[kb]]);
      await W(700);
    }
    ok = await waitOver(120000); bg = await big();
    check('filature: glued to his bumper: MISSION ÉCHOUÉE « Tony t’a repéré »', ok && /repéré/.test(bg.text), bg);
    await W(1200); await out();

    // --- 8. import-export : la Concept devant l'hôtel, l'alarme, semer la police, la livrer
    await page.evaluate(() => __fwMis.test.setDone('filature', 1));
    ok = await startM('import');
    car = await misCar(); c0 = await cash();
    s = await st();
    check('import: the Concept parked in front of the Grand Hôtel', ok && !!car && Math.hypot(car.x - C.HOTEL.spots[0][0], car.z - C.HOTEL.spots[0][1]) < 25 && /Grand Hôtel/.test(s.obj), { s, car });
    await enter(car.x, car.z, car.yaw);
    ok = await waitStep(1, 30000);
    const w8 = await page.evaluate(() => __fwEco.state.wanted);
    check('import: in the Concept: the alarm, the police (2 stars), « Sème la police »', ok && w8 >= 2 && await toastSeen(/alarme/, 4000) && /Sème la police/.test((await st()).obj), { w8, s: await st() });
    await page.evaluate(() => __fwEco.test.clearWanted());
    ok = await waitStep(2, 30000);
    check('import: police lost: « Livre la Concept »', ok && /Livre la Concept/.test((await st()).obj), await st());
    await page.evaluate(() => { const r = __fwMis.test.R(); r.car.damage = Math.min(1, (r.d0 || 0) + 0.35); });
    await W(600);
    s = await st();
    check('import: a crash: the car is worth less (50 %)', /🏎️ 50 %/.test(s.extra), s.extra);
    await carTo(96, -137.6, -Math.PI / 2); await W(300);
    ok = await waitOver(120000); bg = await big(); c1 = await cash();
    check('import: delivered: MISSION RÉUSSIE, 2 100 $ (70 % of 3 000 $)', ok && /Concept livrée à 50 %/.test(bg.text) && c1 - c0 === 2100, { bg, paid: c1 - c0 });
    await W(1200); await out();

  }

  // --- 9. le fourgon : il roule, on le percute, les sacs, la police
  await page.evaluate(() => __fwMis.test.setDone('import', 1));
  ok = await startM('fourgon');
  car = await misCar(); c0 = await cash();
  const b0 = await page.evaluate(() => __fwEco.state.bag);
  check('fourgon: « Le fourgon a quitté Port Ardent »', ok && await toastSeen(/fourgon a quitté Port Ardent/, 5000), await toasts());
  await enter(car.x, car.z, car.yaw);
  const v0 = await pilot();
  ok = await until(() => { const p = __fwMis.test.pilots()[0]; return p && p.v > 4; }, null, 60000);
  // (sur ce serveur de test, le jeu tourne au ralenti : on attend qu'il ait fait quelques mètres)
  ok = ok && await until(k0 => { const p = __fwMis.test.pilots()[0]; return p && p.k > k0 + 3; }, v0.k, 120000);
  const v1 = await pilot();
  check('fourgon: the van drives along its route', ok && v1.k > v0.k + 3, { v0, v1 });
  check('fourgon: far from the van (it left Port Ardent), the mission goes on', (await st()) && (await st()).id === 'fourgon', await st());
  // on le rattrape : la Muscle juste derrière lui, sur son tracé, puis on le percute
  await page.evaluate(() => { const r = __fwMis.test.R(), t = r.tr, k = Math.max(0, r.p.k - 9), c = __kitDbg.car; if (c) c.teleport(t.X[k], t.Z[k], t.H[k]); });
  await W(800);
  await page.evaluate(() => { const r = __fwMis.test.R(); r.f.damage = Math.min(1, r.dmg0 + 0.55); });
  ok = await waitStep(1, 30000);
  check('fourgon: rammed hard: the guards run away', ok && await toastSeen(/convoyeurs/, 4000), await toasts());
  await leaveCar();
  await until(() => Math.abs(__fwMis.test.R().f.speed || 0) < 0.5, null, 20000);
  const bag = await page.evaluate(() => { const m = __fwMis.test.R().bagM; return m ? [m.x, m.z] : null; });
  if (bag) { await tp(bag[0], bag[1]); await W(800); }
  ok = await waitStep(2, 30000);
  const st9 = await page.evaluate(() => ({ bag: __fwEco.state.bag, w: __fwEco.state.wanted }));
  check('fourgon: the bags: 25 000 $ in the bag, 3 stars', ok && st9.bag - b0 === C.VAN.loot && st9.w >= 3, { st9, bag });
  await page.evaluate(() => __fwEco.test.clearWanted());
  ok = await waitOver(120000); bg = await big();
  await W(2500);
  c1 = await cash();
  const b1 = await page.evaluate(() => __fwEco.state.bag);
  check('fourgon: police lost: MISSION RÉUSSIE, 2 500 $ (and the 25 000 $ loot)', ok && /fourgon est à toi/.test(bg.text) && (c1 - c0) + (b1 - b0) === 2500 + C.VAN.loot, { bg, paid: c1 - c0, bag: b1 - b0 });
  await W(1200);
  // il arrive à la banque : échec
  await startM('fourgon');
  await until(() => { const p = __fwMis.test.pilots()[0]; return p && p.v > 3; }, null, 60000);
  await page.evaluate(() => { const r = __fwMis.test.R(), t = r.tr, k = t.N - 8; r.f.teleport(t.X[k], t.Z[k], t.H[k]); r.p.k = k; });
  ok = await waitOver(120000); bg = await big();
  check('fourgon: it reaches the bank: MISSION ÉCHOUÉE', ok && /arrivé à la banque/.test(bg.text), bg);
  const all = await page.evaluate(() => __fwMis.list.filter(m => m.done).map(m => m.id));
  log('  (done)', JSON.stringify(all));
  await page.close();
}
