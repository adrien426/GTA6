// Test v22 : les bus de la ville 🚌 — la ligne 1 PALM BUS (Aéroport ↔ Néo Cité), 12 arrêts avec abribus,
// deux bus qui roulent dans la circulation (feux, carrefours, voitures garées), monter (ticket ou pass journée),
// demander l'arrêt, descendre, le terminus, la caméra, le bandeau, le téléphone (Plans › Arrêts de bus),
// le voyage en étant assis.
// Usage : node probe_v22.js <round> <port> [func|traffic|mobile|views|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v22a', PORT = +(process.argv[3] || 8898), MODE = process.argv[4] || 'all';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = { fails: [] };
const BENIGN = /receiveShadows|__root__|Asset ?Container|common root|GPU stall|ReadPixels|WebGL: INVALID|Unable to load from cache|deprecated/i;
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) R.fails.push(name + ' ' + JSON.stringify(info)); };
const errs = [], cons = [];

async function boot(browser, opts, tag, qs) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', e => { errs.push(tag + ' ' + String(e).slice(0, 400)); log('[pageerror]', tag, String(e).slice(0, 400)); });
  page.on('console', m => {
    const t = m.text();
    if (/fusion (eco|phone)/i.test(t)) log('[console]', tag, m.type(), t.slice(0, 300));
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(tag + ' ' + m.type() + ': ' + t.slice(0, 300));
  });
  // une partie neuve : argent, téléphone et photos remis à zéro au premier chargement (pas au rechargement)
  await page.addInitScript(() => { window.open = () => null; try { if (!sessionStorage.getItem('phoneInit')) { for (const k of ['fw-eco', 'fw-phone', 'fw-phone-photos']) localStorage.removeItem(k); sessionStorage.setItem('phoneInit', '1'); } } catch (e) {} });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?' + (qs || 'quality=low&traffic=off'));
  await start(page);
  return { ctx, page };
}
async function start(page) {
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwEco && __fwEco.places.length > 20 && window.__fwPhone && __fwPhone.state.btn, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  // chaque message affiché (pour vérifier ce que le joueur lit)
  await page.evaluate(() => { const M = __game.map, o = M.showToast.bind(M); window.__toasts = []; M.showToast = s => { window.__toasts.push(String(s)); return o(s); }; });
  // la ligne de bus prête
  await page.waitForFunction(() => __fwEco.test.bus().ok, null, { timeout: 180000, polling: 1000 });
}

(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // (chaque partie a sa propre page : si l'une plante, les autres tournent quand même)
  for (const [k, f] of [['func', func], ['traffic', traffic], ['mobile', mobile], ['views', views]]) {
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

function helpers(page) {
  const W = ms => page.waitForTimeout(ms);
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 200 }).then(() => true).catch(() => false);
  const tp = (x, z, y) => page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y == null ? 1.2 : y, z)); g.cc.setVelocity(S.Zero()); }, [x, z, y]);
  const shot = (name, opts) => page.screenshot(Object.assign({ path: OUT + name + '.png' }, opts || {}));
  const panel = () => page.evaluate(() => __fwEco.state.panel);
  const note = () => page.evaluate(() => { const n = document.querySelector('#eco-panel .note'); return n && !document.getElementById('eco-panel').hidden ? n.textContent : ''; });
  const pick = async re => {
    await until(src => { const p = __fwEco.state.panel, r = new RegExp(src); return !!p && p.items.some(t => r.test(t)); }, re.source, 8000);
    const i = await page.evaluate(src => { const p = __fwEco.state.panel, r = new RegExp(src); return p ? p.items.findIndex(t => r.test(t)) : -1; }, re.source);
    if (i < 0) return false;
    await page.evaluate(i => __fwEco.test.click(i), i); await W(200);
    return true;
  };
  const close = () => page.evaluate(() => __fwEco.test.close());
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const toastSeen = (re, ms) => until(src => { const r = new RegExp(src); return window.__toasts.some(t => r.test(t)); }, re.source, ms || 12000);
  const toasts = () => page.evaluate(() => window.__toasts.slice(-4));
  const clearToasts = () => page.evaluate(() => { window.__toasts.length = 0; });
  const bus = () => page.evaluate(() => __fwEco.test.bus());
  const stops = () => page.evaluate(() => __fwEco.test.busStops());
  const busSet = (i, s, next, v) => page.evaluate(([i, s, n, v]) => __fwEco.test.busSet(i, s, n, v), [i, s, next, v || 0]);
  const riding = () => page.evaluate(() => __fwEco.busRiding);
  const banner = () => page.evaluate(() => { const e = document.getElementById('eco-bus'); return e && !e.hidden ? { txt: e.textContent.replace(/\s+/g, ' ').trim(), req: !e.querySelector('i').hidden } : null; });
  const ppos = () => page.evaluate(() => { const p = __game.player.position; return [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100]; });
  // un bus qui arrive à l'arrêt k (posé 30 m avant) : on attend qu'il ait ouvert ses portes
  const arrive = async (i, k, before) => {
    const st = (await stops())[k];
    await busSet(i, st.sA - (before == null ? 30 : before), k, 5);
    return until(([i, k]) => { const b = __fwEco.test.bus().buses[i]; return b.phase === 'stop' && b.doors > 0.6 && b.next === __fwEco.test.busStops()[k].id; }, [i, k], 120000);
  };
  // la caméra de prise de vue (on la pose où on veut), puis on revient à celle du joueur
  const view = (p, t) => page.evaluate(([px, py, pz, tx, ty, tz]) => { const sc = __game.scene; if (!window.__mc) window.__mc = sc.activeCamera; if (!window.__vc) window.__vc = window.__mc.clone('vc'); const c = window.__vc; c.mode = 0; c.minZ = 0.05; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0); c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c; }, [p[0], p[1], p[2], t[0], t[1], t[2]]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const layout = () => page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null; };
    const pb = window.__fwPhone && __fwPhone.test.root().querySelector('.btn'), pr = pb && pb.getBoundingClientRect();
    return { bus: r('#eco-bus'), needs: r('#eco-needs'), map: r('#minimap-wrap'), health: r('#status .health'), weapon: r('#weapon'), money: r('#eco-money'), keys: r('#eco-keys'), phone: pr && pr.width ? [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) : null, vw: innerWidth, vh: innerHeight };
  });
  const ov = (a, b) => !!a && !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  return { W, until, tp, shot, panel, note, pick, close, money, toastSeen, toasts, clearToasts, bus, stops, busSet, riding, banner, ppos, arrive, view, back, layout, ov };
}
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1.2 : tol);

async function func(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'pc');
  const { W, until, tp, panel, note, pick, close, money, toastSeen, toasts, clearToasts, bus, stops, busSet, riding, banner, ppos, arrive } = helpers(page);
  await page.evaluate(() => __fwEco.test.set(2000, 500000));

  // ---- la ligne : 2 bus, 12 arrêts (6 dans chaque sens, 2 terminus), les abribus sur la carte
  let B = await bus();
  const S = await stops();
  check('bus line ready: 2 buses on a 1.76 km loop, lights and junctions known', B.ok && B.buses.length === 2 && near(B.L, 1764, 5) && B.gates.filter(g => /^sig/.test(g)).length === 2 && B.gates.filter(g => /^resv/.test(g)).length === 4, { L: B.L, gates: B.gates, err: B.err });
  check('12 stops, the two termini (Aéroport, Néo Cité)', S.length === 12 && S.filter(s => s.term).map(s => s.id).join() === 'aeroport,neocite' && S.every(s => s.place && s.spot), S.map(s => s.id));
  const pl = await page.evaluate(() => __fwEco.places.filter(p => p.kind === 'bus').map(p => p.name));
  check('each stop is a place « Arrêt X → direction »', pl.length === 12 && pl.every(n => /^Arrêt .+ → (Néo Cité|Aéroport)$/.test(n)), pl);
  const icons = await page.evaluate(() => (__kitB.ar.icons || []).filter(i => /Arrêt de bus/.test(i.name)).map(i => i.name));
  check('7 bus stop icons on the map', icons.length === 7, icons);
  check('the buses show their direction', B.buses.every(b => /Néo Cité|Aéroport/.test(b.sign)), B.buses.map(b => b.sign));
  // ils roulent
  const s0 = B.buses.map(b => b.s);
  await W(8000);
  B = await bus();
  check('both buses move along the line', B.buses.every((b, i) => b.s !== s0[i] || b.phase !== 'drive'), { s0, s1: B.buses.map(b => b.s), v: B.buses.map(b => b.v), why: B.buses.map(b => b.why) });

  // ---- l'arrêt : les prochains passages, le ticket, le pass journée, le plan de la ligne
  let p = await page.evaluate(() => __fwEco.test.busOpen(2));
  check('stop panel: next bus, following bus, ticket, day pass', !!p && /Arrêt Banque Centrale/.test(p.title) && p.items.some(t => /Prochain bus|Le bus est là/.test(t)) && p.items.some(t => /Bus suivant/.test(t)) && p.items.some(t => /Ticket à l’unité/.test(t)) && p.items.some(t => /Pass journée/.test(t)), p && { title: p.title, items: p.items });
  check('stop panel: the line, this stop highlighted', /Ligne 1 : Aéroport · Hôpital Central · ● BANQUE CENTRALE · Grand Carrefour/.test(await note()), await note());
  await close();

  // ---- monter avec un ticket : le bus s'arrête à l'arrêt, ouvre ses portes ; F à la porte avant
  const st1 = S[1];                                        // Hôpital Central, vers Néo Cité
  await tp(st1.spot[0], st1.spot[1]); await W(1500);
  const ok1 = await arrive(0, 1);
  B = await bus();
  check('the bus stops at the stop and opens its doors', ok1, B.buses[0]);
  check('it pulls in along the kerb (lane 1.9 m → stop 4.5 m)', near(B.buses[0].x, -4.5, 0.45) && near(Math.abs(B.buses[0].yaw), Math.PI, 0.08), { x: B.buses[0].x, z: B.buses[0].z, yaw: B.buses[0].yaw });
  const doors = await page.evaluate(() => __fwEco.test.busDoors(0));
  await tp(doors[0][0], doors[0][1]); await W(1200);
  const lbl = await page.evaluate(([x, z]) => __fwEco.test.spotAt(x, z), doors[0]);
  check('at the front door: « Monter · direction Néo Cité · ticket 2 $ »', /^🚌 Monter · direction Néo Cité · ticket 2/.test(lbl || ''), lbl);
  let m0 = await money(); await clearToasts();
  await page.evaluate(() => __press('KeyF'));
  const on1 = await until(() => __fwEco.busRiding, null, 8000);
  check('F at the door: you get on the bus', on1);
  check('ticket: 2 $', near(m0 - await money(), 2, 0.3), m0 - await money());
  check('ticket toast', await toastSeen(/^🎫 Ticket composté \(−2 \$\) · direction Néo Cité/), await toasts());
  check('seated: no car, the player rides', await page.evaluate(() => __game.player.driving && !__kitDbg.car));
  let bn = await banner();
  check('the ride banner: → NÉO CITÉ, the stop', !!bn && /→ NÉO CITÉ/.test(bn.txt) && /Hôpital Central/.test(bn.txt) && !bn.req, bn);
  // le bus repart (le chauffeur a attendu qu'on soit assis)
  const left1 = await until(() => __fwEco.test.bus().buses[0].phase === 'drive', null, 240000);
  check('the bus leaves with you on board', left1 && await riding(), (await bus()).buses[0]);
  let rl = await page.evaluate(() => __fwEco.test.busLabel());
  check('riding: F = « Demander l’arrêt (Banque Centrale) »', rl === '🔔 Demander l’arrêt (Banque Centrale)', rl);
  const wl = await page.evaluate(() => { const p = __game.player.position, s = __fw.at(p.x, p.z); return s && s.label; });
  check('the action hint (world) is the bus one', wl === rl, wl);
  bn = await banner();
  check('banner: « Prochain arrêt : Banque Centrale »', !!bn && /Prochain arrêt : Banque Centrale/.test(bn.txt), bn);
  // la caméra suit le bus (derrière, un peu au-dessus) : elle se cale derrière quand il roule
  await until(() => __fwEco.test.bus().buses[0].v > 3, null, 40000); await W(3000);
  const cam = await page.evaluate(() => { const c = __game.scene.activeCamera.position, b = __fwEco.test.bus().buses[0]; return { d: Math.round(Math.hypot(c.x - b.x, c.z - b.z) * 10) / 10, dy: Math.round((c.y - (b.gy || 0)) * 10) / 10, behind: Math.round(((c.x - b.x) * Math.sin(b.yaw) + (c.z - b.z) * Math.cos(b.yaw)) * 10) / 10 }; });
  check('the camera follows the bus from behind', cam.d > 6 && cam.d < 26 && cam.dy > 2 && cam.behind < -3, cam);
  // demander l'arrêt
  await clearToasts();
  await page.evaluate(() => __press('KeyF'));
  const rq = await until(() => { const r = __fwEco.test.bus().ride; return !!r && r.req; }, null, 6000);
  check('F: stop requested (ding, toast)', rq && await toastSeen(/^🔔 Arrêt demandé : Banque Centrale/), await toasts());
  bn = await banner();
  check('banner: « Arrêt demandé »', !!bn && bn.req, bn);
  rl = await page.evaluate(() => __fwEco.test.busLabel());
  check('F label after the request', rl === '🔔 Arrêt demandé : Banque Centrale', rl);
  // (le moteur du test est lent : on rapproche le bus de l'arrêt demandé)
  await busSet(0, S[2].sA - 40, 2, 8);
  await clearToasts();
  const off1 = await until(() => !__fwEco.busRiding, null, 240000);
  check('at the requested stop: the doors open and you get off', off1, (await bus()).buses[0]);
  B = await bus();
  const pp = await ppos(), dr = await page.evaluate(() => __fwEco.test.busDoors(0));
  check('you stand on the pavement by the middle door', !(await page.evaluate(() => __game.player.driving)) && Math.hypot(pp[0] - dr[1][0], pp[2] - dr[1][1]) < 1.6 && pp[1] > -1 && pp[1] < 2.5 && pp[0] < -5.6, { pp, door: dr[1] });
  check('toast: « Banque Centrale · merci d’avoir pris le bus »', await toastSeen(/^🚏 Banque Centrale · merci d’avoir pris le bus/), await toasts());
  check('banner gone, one ride counted', !(await banner()) && B.n === 1 && B.spent === 2, { n: B.n, spent: B.spent });
  await W(2500);
  const fall = await ppos();
  check('you stay on the ground (no fall through the map)', fall[1] > -1 && Math.abs(fall[0] - pp[0]) < 1.5, fall);

  // ---- le pass journée (5 $) : les trajets du jour sont gratuits
  p = await page.evaluate(() => __fwEco.test.busOpen(2));
  m0 = await money();
  await pick(/Pass journée/); await W(500);
  check('day pass: 5 $', near(m0 - await money(), 5, 0.3), m0 - await money());
  p = await panel();
  check('the stop now says the pass is valid today', !!p && p.items.some(t => /Pass journée : valable aujourd’hui ✓/.test(t)), p && p.items);
  check('pass toast', await toastSeen(/^🎟️ Pass journée acheté/), await toasts());
  await close();

  // ---- dans l'autre sens (vers l'aéroport), avec le pass ; voyager (carte, téléphone) en étant assis : on descend d'abord
  const st9 = S[9];                                        // Grand Carrefour, vers l'Aéroport
  await tp(st9.spot[0], st9.spot[1]); await W(1500);
  const ok2 = await arrive(1, 9);
  check('the other bus stops at Grand Carrefour (towards the airport)', ok2 && near((await bus()).buses[1].x, 4.5, 0.45), (await bus()).buses[1]);
  const d2 = await page.evaluate(() => __fwEco.test.busDoors(1));
  await tp(d2[0][0], d2[0][1]); await W(1200);
  const lbl2 = await page.evaluate(([x, z]) => __fwEco.test.spotAt(x, z), d2[0]);
  check('door label: « direction Aéroport · pass journée ✓ »', lbl2 === '🚌 Monter · direction Aéroport · pass journée ✓', lbl2);
  m0 = await money(); await clearToasts();
  await page.evaluate(() => __press('KeyF'));
  const on2 = await until(() => __fwEco.busRiding, null, 8000);
  check('with the pass: on board for free', on2 && near(m0 - await money(), 0, 0.01) && await toastSeen(/^🎫 Pass journée validé/), { paid: m0 - await money(), t: await toasts() });
  await page.evaluate(() => __fw.travel(0, 60, 'Test'));
  const tr = await until(() => !__fwEco.busRiding && !__game.player.driving && Math.hypot(__game.player.position.x, __game.player.position.z - 60) < 6, null, 60000);
  check('travelling while seated: you get off, then travel', tr, { pos: await ppos(), riding: await riding() });

  // ---- le terminus : tout le monde descend (sans rien demander)
  const st5 = S[5];                                        // Stade, vers Néo Cité
  await tp(st5.spot[0], st5.spot[1]); await W(1500);
  const ok3 = await arrive(0, 5);
  const d3 = await page.evaluate(() => __fwEco.test.busDoors(0));
  await tp(d3[0][0], d3[0][1]); await W(1000);
  await page.evaluate(() => __press('KeyF'));
  const on3 = ok3 && await until(() => __fwEco.busRiding, null, 8000);
  check('on board at Stade (towards Néo Cité)', on3);
  await until(() => __fwEco.test.bus().buses[0].phase === 'drive', null, 240000);
  await busSet(0, S[6].sA - 45, 6, 8);
  await clearToasts();
  const off3 = await until(() => !__fwEco.busRiding, null, 240000);
  check('terminus Néo Cité: everyone gets off (one message)', off3 && await toastSeen(/^🚏 Terminus · Néo Cité : tout le monde descend · merci/) && (await toasts()).filter(t => /^🚏/.test(t)).length === 1, await toasts());
  const pt = await ppos();
  check('off at the terminus platform', Math.hypot(pt[0] - S[6].spot[0], pt[2] - S[6].spot[1]) < 9 && pt[1] > -1 && pt[1] < 2.5, { pt, spot: S[6].spot });
  // le bus repart ensuite vers l'aéroport (girouette)
  const turned = await until(() => /Aéroport/.test(__fwEco.test.bus().buses[0].sign), null, 120000);
  check('at the terminus the sign turns to « Aéroport »', turned, (await bus()).buses[0].sign);

  // ---- le téléphone : Plans › Arrêts de bus ; pas d'arrêt dans les destinations taxi, ni dans « où suis-je »
  const pv = await page.evaluate(() => __fwPhone.test.places('bus', 20));
  check('phone: the 12 stops are listed', pv.length === 12 && pv.every(q => /^Arrêt /.test(q.name)), pv.map(q => q.name).slice(0, 4));
  await page.evaluate(() => { __fwPhone.open(); __fwPhone.test.openApp('plans'); }); await W(500);
  const chip = await page.evaluate(() => { const b = __fwPhone.test.root().querySelector('[data-cat="bus"]'); if (!b) return null; b.click(); return b.textContent; });
  await W(500);
  const rows = await page.evaluate(() => [...__fwPhone.test.root().querySelectorAll('[data-gps]')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).slice(0, 3));
  check('phone Plans: an « Arrêts de bus » chip', !!chip && /Arrêts de bus/.test(chip) && rows.length >= 3 && /Arrêt/.test(rows[0]), { chip, rows });
  const tx = await page.evaluate(() => { __fwPhone.test.openApp('taxi'); return new Promise(r => setTimeout(() => { const R = __fwPhone.test.root(); r({ chips: R.querySelectorAll('[data-tcat]').length, bus: !!R.querySelector('[data-tcat="bus"]') }); }, 300)); });
  check('phone Taxi: no bus stop destination chip', tx.chips > 5 && !tx.bus, tx);
  await tp(S[2].spot[0], S[2].spot[1]); await W(800);
  const where = await page.evaluate(() => __fwPhone.test.whereAmI());
  check('phone « where am I » at a stop names the place, not the stop', !!where && !/^Arrêt|→/.test(where), where);
  await page.evaluate(() => __fwPhone.close()); await W(300);

  // ---- la sauvegarde : le nombre de trajets et le pass
  await W(2000);
  await page.reload();
  await start(page);
  B = await bus();
  check('saved: rides and pass kept after reload', B.n === 3 && B.pass === B.day && B.spent === 7, { n: B.n, pass: B.pass, day: B.day, spent: B.spent });
  await page.close();
}

// avec la circulation : les bus passent les feux et les carrefours sans rester bloqués
async function traffic(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'traffic', 'quality=low');
  const { W, bus } = helpers(page);
  const t0 = Date.now(), seen = [{}, {}], prog = [0, 0], maxBlk = [0, 0];
  let prev = (await bus()).buses.map(b => b.s), L = (await bus()).L, samples = 0;
  const c0 = await page.evaluate(() => __fwTraffic.clock);
  while (Date.now() - t0 < 300000) {
    await W(5000);
    const B = await bus(); samples++;
    B.buses.forEach((b, i) => {
      seen[i][b.why + '/' + b.phase] = (seen[i][b.why + '/' + b.phase] || 0) + 1;
      const d = ((b.s - prev[i]) % L + L) % L; prog[i] += d < L / 2 ? d : 0; prev[i] = b.s;
      maxBlk[i] = Math.max(maxBlk[i], b.blkT);
    });
  }
  const T = await page.evaluate(() => ({ cars: __fwTraffic.cars.length, ready: __fwTraffic.ready, clock: __fwTraffic.clock }));
  const game = T.clock - c0;
  // (le temps de jeu écoulé : sous le moteur logiciel du test, il passe bien moins vite que le vrai)
  check('traffic on: both buses keep moving (no long block)', prog.every(p => p > Math.min(60, game * 1.5)) && maxBlk.every(m => m < 40), { prog: prog.map(Math.round), game: Math.round(game), maxBlk, seen, T, samples });
  await page.close();
}

async function mobile(browser) {
  const { page } = await boot(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'mobile');
  const { W, shot, tp, layout, ov, arrive, stops, banner } = helpers(page);
  const S = await stops();
  await tp(S[3].spot[0], S[3].spot[1]); await W(1500);
  const ok = await arrive(0, 3);
  await page.evaluate(() => __fwEco.test.busBoard(0)); await W(2500);
  const bn = await banner();
  check('mobile: on board, banner shown', ok && !!bn, bn);
  let lay = await layout();
  check('mobile portrait: the bus banner overlaps nothing', !!lay.bus && lay.bus[2] <= lay.vw && lay.bus[0] >= 0 && !ov(lay.bus, lay.map) && !ov(lay.bus, lay.health) && !ov(lay.bus, lay.money) && !ov(lay.bus, lay.phone) && !ov(lay.bus, lay.needs) && !ov(lay.bus, lay.weapon), lay);
  await shot('m_bus_portrait');
  await page.setViewportSize({ width: 844, height: 390 }); await W(1500);
  lay = await layout();
  check('mobile landscape: the bus banner overlaps nothing', !!lay.bus && lay.bus[2] <= lay.vw && !ov(lay.bus, lay.map) && !ov(lay.bus, lay.health) && !ov(lay.bus, lay.money) && !ov(lay.bus, lay.phone) && !ov(lay.bus, lay.needs), lay);
  await shot('m_bus_landscape');
  await page.close();
}

async function views(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'views');
  const { W, tp, shot, view, back, stops, busSet, arrive, until, bus } = helpers(page);
  const S = await stops();
  // un bus à l'arrêt Hôpital Central (portes ouvertes), vu du trottoir
  const st = S[1];
  await tp(st.spot[0] - 1.5, st.spot[1] - 14); await W(2000);
  await arrive(0, 1, 20);
  let b = (await bus()).buses[0];
  await view([b.x - 6.5, 1.7, b.z - 13], [b.x - 0.5, 1.5, b.z - 2]); await W(2500); await shot('v_bus_arret');
  await view([b.x - 4.6, 1.6, b.z + 8], [b.x - 1.0, 1.5, b.z - 1]); await W(2000); await shot('v_bus_portes');
  // l'abribus : de face, puis de côté (le plan de la ligne au poteau)
  await view([st.spot[0] + 1.8, 1.65, st.spot[1] + 6.5], [st.spot[0] - 0.6, 1.4, st.spot[1] + 2.5]); await W(2000); await shot('v_abribus');
  // l'arrière du bus quand il repart (feux, clignotant)
  await until(() => __fwEco.test.bus().buses[0].phase !== 'stop', null, 240000);
  await W(1500);
  b = (await bus()).buses[0];
  await view([b.x + 1.5, 2.2, b.z + 16], [b.x, 1.4, b.z]); await W(1500); await shot('v_bus_arriere');
  // le terminus de Néo Cité (la boucle, le quai), d'en haut
  await tp(-20, -318); await W(3000);
  await busSet(1, S[6].sA - 8, 6, 2); await W(1000);
  await view([-40, 22, -300], [-18, 0, -326]); await W(3000); await shot('v_neocite');
  // sur l'avenue, un bus qui roule (de côté)
  await busSet(1, S[9].sA - 60, 9, 8);
  await tp(9, 30); await W(3000);
  b = (await bus()).buses[1];
  await view([b.x + 10, 2.2, b.z + 3], [b.x, 1.6, b.z]); await W(1500); await shot('v_bus_cote');
  // la nuit : l'abribus éclairé, la girouette et les phares
  await back();
  await page.evaluate(() => __fwOmega.test.setClock(22.4));
  await tp(st.spot[0] - 1.5, st.spot[1] - 14); await W(2500);
  await arrive(0, 1, 20);
  b = (await bus()).buses[0];
  await view([b.x - 7, 1.7, b.z - 15], [b.x - 1, 1.6, b.z - 1]); await W(3000); await shot('v_nuit');
  // à bord : la vue du joueur et le bandeau
  await back();
  await page.evaluate(() => __fwOmega.test.setClock(13));
  await page.evaluate(() => __fwEco.test.busBoard(0)); await W(1500);
  await until(() => __fwEco.test.bus().buses[0].phase === 'drive', null, 240000); await W(4000);
  await shot('v_a_bord');
  // le panneau de l'arrêt
  await page.evaluate(() => __fwEco.busLeave()); await W(1000);
  await page.evaluate(() => __fwEco.test.busOpen(9)); await W(1200);
  await shot('v_panneau_arret');
  await page.close();
}
