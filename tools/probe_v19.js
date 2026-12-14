// Test v19 : le téléphone 📱 (touche O) : Plans, Taxi, Dépannage, Messages, Banque, Échos, Photo, Galerie, Météo, Papiers.
// Usage : node probe_v19.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v19a', PORT = +(process.argv[3] || 8895), MODE = process.argv[4] || 'all';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = { fails: [] };
const BENIGN = /receiveShadows|__root__|Asset ?Container|common root|GPU stall|ReadPixels|WebGL: INVALID|Unable to load from cache|deprecated/i;
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) R.fails.push(name + ' ' + JSON.stringify(info)); };
const errs = [], cons = [];

async function boot(browser, opts, tag) {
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
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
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
}

(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // (chaque partie a sa propre page : si l'une plante, l'autre tourne quand même)
  for (const [k, f] of [['func', func], ['views', views]]) {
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
  const st = () => page.evaluate(() => __fwPhone.state);
  const text = () => page.evaluate(() => __fwPhone.test.text());
  const toasts = () => page.evaluate(() => window.__toasts.splice(0));
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const tp = (x, z, y) => page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y == null ? 1.2 : y, z)); g.cc.setVelocity(S.Zero()); }, [x, z, y]);
  // un vrai clic de souris sur un élément du téléphone (dans son « shadow root »)
  // (on attend la fin de l'animation d'ouverture : sous le moteur logiciel du test, elle dure plusieurs images,
  // et le téléphone remonte de 40 px entre la mesure et le clic ; on vérifie aussi ce qu'il y a sous le doigt)
  const tap = async sel => {
    for (let k = 0; k < 4; k++) {
      const box = await page.evaluate(async s => {
        const root = __fwPhone.test.root(), el = root.querySelector(s); if (!el) return null;
        for (const a of root.querySelectorAll('.ph, .flash')) for (const an of a.getAnimations()) { try { await an.finished; } catch (e) {} }
        el.scrollIntoView({ block: 'center' });
        await new Promise(r => requestAnimationFrame(() => r()));
        const r = el.getBoundingClientRect(); if (!r.width) return null;
        const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = root.elementFromPoint(x, y);
        return { x, y, ok: !!hit && (hit === el || el.contains(hit)), hit: hit ? hit.className || hit.tagName : null };
      }, sel);
      if (!box) return false;
      if (!box.ok) { log('  tap: under the finger', sel, '→', box.hit, '(retry)'); await W(500); continue; }
      await page.mouse.click(box.x, box.y);
      return true;
    }
    return false;
  };
  const openApp = async k => { await page.evaluate(k => { __fwPhone.open(); __fwPhone.test.openApp(k); }, k); await W(250); };
  const shot = (name, opts) => page.screenshot(Object.assign({ path: OUT + name + '.png' }, opts || {}));
  return { W, until, st, text, toasts, money, tp, tap, openApp, shot };
}

async function func(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'pc');
  const { W, until, st, text, toasts, money, tp, tap, openApp, shot } = helpers(page);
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

  // ---- le bouton et le premier lancement
  let s = await st();
  const host = await page.evaluate(() => { const h = document.getElementById('fw-phone-host'), b = __fwPhone.test.root().querySelector('.btn'), r = b.getBoundingClientRect(); return { inDom: !!h, z: getComputedStyle(h).zIndex, btn: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], top: (() => { const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && e.id; })() }; });
  check('the 📱 button is on screen, on top, while playing', s.btn && host.inDom && host.btn[2] >= 40 && host.top === 'fw-phone-host', host);
  check('first time: a welcome from the bank and a message from Léa (2 unread)', s.msgs >= 2 && s.unread >= 2, s);
  const badge = await page.evaluate(() => { const b = __fwPhone.test.root().querySelector('.btn b'); return { hidden: b.hidden, t: b.textContent }; });
  check('unread badge on the button', !badge.hidden && +badge.t >= 2, badge);

  // ---- ouvrir et fermer : clic, touche O, Échap (sans ouvrir la pause)
  await tap('.btn'); await W(300);
  s = await st();
  const apps = await page.evaluate(() => [...__fwPhone.test.root().querySelectorAll('.app span:not(.ic)')].map(e => e.textContent));
  check('click on 📱: the phone opens on the home screen with 10 apps', s.open && s.app === 'home' && apps.length === 10, { open: s.open, app: s.app, apps });
  await shot('pc_home');
  await page.keyboard.press('KeyO'); await W(300);
  const c1 = (await st()).open;
  await page.keyboard.press('KeyO'); await W(300);
  const o2 = (await st()).open;
  await page.keyboard.press('Escape'); await W(400);
  const after = await page.evaluate(() => ({ open: __fwPhone.state.open, pause: !document.getElementById('pause').hidden }));
  check('O closes and reopens; Escape puts it away without opening the pause menu', c1 === false && o2 === true && !after.open && !after.pause, { c1, o2, after });

  // ---- Plans : les stations les plus proches, l'itinéraire GPS
  await tp(3, -60); await W(600);
  await openApp('plans');
  const near = await page.evaluate(() => __fwPhone.test.places('fuel', 3));
  const plansTxt = await text();
  check('Plans: nearest gas stations listed with distance and walking time', near.length >= 1 && plansTxt.includes(near[0].name) && /min à pied/.test(plansTxt), { near, t: plansTxt.slice(0, 200) });
  await toasts();
  await tap('[data-gps="0"]'); await W(400);
  const wp = await page.evaluate(() => __fwMap.waypoint && { x: __fwMap.waypoint.x, z: __fwMap.waypoint.z });
  const tg = await toasts();
  check('tapping a place draws the GPS route and puts the phone away', wp && Math.hypot(wp.x - near[0].x, wp.z - near[0].z) < 0.6 && !(await st()).open && tg.some(t => /📍 Itinéraire/.test(t)), { wp, near: near[0], tg });
  await openApp('plans'); await tap('[data-cat="world"]'); await W(200);
  const nw = await page.evaluate(() => __fwPhone.test.root().querySelectorAll('[data-gps]').length);
  check('Plans: every district and game of the world is listed', nw >= 10, nw);
  await page.evaluate(() => __fwPhone.close());

  // ---- Banque : les mouvements d'argent, avec leur raison
  const ops0 = (await st()).ops;
  await page.evaluate(() => __fwEco.earn(250, 'Prime de test'));
  await until(n => __fwPhone.test.ops().length > n && /Prime de test/.test(__fwPhone.test.ops().slice(-1)[0].what), ops0, 8000);
  await page.evaluate(() => __fwEco.pay(40, 'un test'));
  await until(n => __fwPhone.test.ops().length > n + 1, ops0, 8000);
  const ops = await page.evaluate(() => __fwPhone.test.ops().slice(-2));
  check('Bank: +250 $ with its reason, then a −40 $ payment', ops.length === 2 && ops[0].amt === 250 && /Prime de test/.test(ops[0].what) && ops[1].amt === -40, ops);
  await openApp('banque');
  const bt = await text(), es = await page.evaluate(() => __fwEco.state);
  const fmt = n => Math.round(n).toLocaleString('fr-FR') + ' $';
  check('Bank app: cash, account and the last operations', bt.includes(fmt(es.cash)) && bt.includes(fmt(es.bank)) && /Prime de test/.test(bt), { cash: es.cash, bank: es.bank, t: bt.slice(0, 220) });
  await page.evaluate(() => __fwPhone.close());

  // ---- Messages : l'avis de contravention d'un vrai flash radar, et du feu rouge
  const n0 = (await st()).msgs;
  await page.evaluate(() => __fwEco.test.radarTest(0, 78));
  const gotFine = await until(n => __fwPhone.test.msgs().some(m => m.from === 'amendes' && /Vitesse mesurée 78 km\/h/.test(m.text)), n0, 10000);
  const fine = await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'amendes').map(m => m.text));
  const pm = await page.evaluate(() => __fwEco.test.permis());
  await until(() => __fwPhone.test.ops().some(o => o.amt === -135), null, 8000);
  const fop = await page.evaluate(() => __fwPhone.test.ops().filter(o => o.amt === -135).map(o => o.what));
  check('Bank: the fine is listed with its reason (the flash)', fop.length === 1 && /Flashé à 78 km\/h/.test(fop[0]), fop);
  check('radar flash: the fine notice arrives in Messages (speed, limit, fine, points left)', gotFine && fine.some(t => /limite 50 km\/h/.test(t) && /Amende forfaitaire : 135 \$ \(déjà prélevée\)/.test(t) && new RegExp('il te reste ' + pm.pts + ' points').test(t)), { fine, pts: pm.pts });
  await page.evaluate(() => __fwEco.test.redTest());
  const gotRed = await until(() => __fwPhone.test.msgs().some(m => m.from === 'amendes' && /feu rouge/.test(m.text)), null, 10000);
  const red = await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'amendes' && /feu rouge/.test(m.text)).map(m => m.text));
  check('red light: its notice too, with the points really taken', gotRed && red.some(t => /Points retirés : \d/.test(t)), red);
  await openApp('messages');
  const mt = await text();
  check('Messages: the threads, unread dot on the fine', /Agence des amendes/.test(mt) && /Léa/.test(mt), mt.slice(0, 200));
  await tap('[data-th="amendes"]'); await W(250);
  const th = await text();
  check('opening the thread shows the notices and marks them read', /Avis de contravention/.test(th) && (await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'amendes' && !m.read).length)) === 0, th.slice(0, 160));
  await shot('pc_thread_amendes');
  await page.evaluate(() => __fwPhone.close());

  // ---- un copain propose une sortie : « Y aller » trace l'itinéraire
  const fm = await page.evaluate(() => { const m = __fwPhone.test.friendNow(true); return { id: m.id, from: m.from, at: m.at, place: m.place, text: m.text }; });
  await openApp('messages'); await tap('[data-th="' + fm.from + '"]'); await W(250);
  const hasBtns = await page.evaluate(id => !!__fwPhone.test.root().querySelector('[data-wp="' + id + '"]') && !!__fwPhone.test.root().querySelector('[data-tx="' + id + '"]'), fm.id);
  await tap('[data-wp="' + fm.id + '"]'); await W(300);
  const wp2 = await page.evaluate(() => __fwMap.waypoint && { x: __fwMap.waypoint.x, z: __fwMap.waypoint.z });
  check('a friend proposes an outing, “📍 Y aller” sets the GPS to the meeting point', fm.at && hasBtns && wp2 && Math.hypot(wp2.x - fm.at[0], wp2.z - fm.at[1]) < 0.6, { fm, wp2, hasBtns });

  // ---- Échos : le fil de la ville, « j'aime »
  for (let i = 0; i < 3; i++) await page.evaluate(() => __fwPhone.test.ambientNow());
  await openApp('echos');
  const posts = await page.evaluate(() => __fwPhone.test.posts());
  const pid = posts[posts.length - 1].id, l0 = posts[posts.length - 1].likes;
  await tap('[data-like="' + pid + '"]'); await W(200);
  const l1 = await page.evaluate(id => __fwPhone.test.posts().find(p => p.id === id).likes, pid);
  const badU = await page.evaluate(() => __fwPhone.test.posts().filter(p => !/^@/.test(p.u) || p.u.length < 3 || !p.av || p.av.length < 1).map(p => [p.u, p.av]));
  check('Échos: every post has a real account name and avatar', badU.length === 0, badU);
  check('Échos: the city feed, with “j’aime”', posts.length >= 5 && l1 === l0 + 1, { n: posts.length, l0, l1 });
  await page.evaluate(() => __fwPhone.close());

  // ---- Météo et Papiers
  await openApp('meteo');
  const wt = await text();
  check('Weather: temperature, next hours, sunrise 06:00 and sunset 20:00', /\d+°/.test(wt) && /Lever du soleil 06:00/.test(wt) && /coucher 20:00/.test(wt), wt.replace(/\s+/g, ' ').slice(0, 260));
  await page.evaluate(() => __fwOmega.test.setWeather('rain')); await W(700);
  await page.evaluate(() => __fwPhone.test.render());
  const wr = await text();
  check('Weather follows the sky (rain)', /Pluie/.test(wr), wr.replace(/\s+/g, ' ').slice(0, 120));
  await page.evaluate(() => { __fwOmega.test.setWeather('auto'); __fwOmega.test.forceWk(0); });
  await openApp('papiers');
  const pt = await text(), pm2 = await page.evaluate(() => __fwEco.test.permis());
  check('Papers: the licence with its points, registration cards, police', new RegExp(pm2.pts + ' points').test(pt) && /Cartes grises/.test(pt) && /pas recherché/.test(pt), pt.replace(/\s+/g, ' ').slice(0, 220));
  await page.evaluate(() => __fwPhone.close());

  // ---- Dépannage : panne d'essence, puis réparation sur place, dans la citadine
  const inKia = await enterKey('kia', [-3.2, -60]);
  check('in a car for the breakdown service', inKia, inKia);
  await page.evaluate(() => __fwEco.test.fuel(3));
  const ai = await page.evaluate(() => __fwPhone.test.assistInfo());
  check('breakdown: the phone sees the car, its fuel and the price (10 L + 35 $)', ai && ai.fuel === 3 && ai.fuelL === Math.min(10, ai.cap - 3) && ai.fuelCost === Math.round(ai.fuelL * ai.fuelPrice + 35), ai);
  await openApp('depannage');
  const m1 = await money(); await toasts();
  await tap('[data-as="fuel"]'); await W(300);
  const job = (await st()).assist;
  await page.evaluate(() => __fwPhone.test.finishAssist());
  await until(() => !__fwPhone.state.assist, null, 5000); await W(300);
  const fl = await page.evaluate(() => __fwEco.test.fuel()), m2 = await money();
  check('“Panne d’essence”: the tow truck comes, puts 10 L in, and it is paid', job && job.kind === 'fuel' && fl.l > 12.5 && m1 - m2 === ai.fuelCost && (await page.evaluate(() => __fwPhone.test.msgs().some(m => m.from === 'depannage' && /C’est fait/.test(m.text)))), { job, fl: fl.l, paid: m1 - m2, cost: ai.fuelCost });
  await page.evaluate(() => { __kitDbg.car.damage = 0.4; });
  const ai2 = await page.evaluate(() => __fwPhone.test.assistInfo());
  const m3 = await money();
  const okR = await page.evaluate(() => __fwPhone.test.assistCall('repair'));
  await page.evaluate(() => __fwPhone.test.finishAssist());
  await until(() => !__fwPhone.state.assist, null, 5000); await W(300);
  const d2 = await page.evaluate(() => __kitDbg.car.damage), m4 = await money();
  check('“Réparation sur place”: repaired where it stands, a bit dearer than the garage', okR && ai2.dmg === 0.4 && ai2.repairCost === Math.round(Math.round(150 + 0.4 * 2350) * 1.25 + 35) && d2 === 0 && m3 - m4 === ai2.repairCost, { okR, cost: ai2.repairCost, d2, paid: m3 - m4 });
  // parti trop loin : le dépanneur ne te trouve pas, rien n'est payé
  await page.evaluate(() => __fwEco.test.fuel(4));
  await page.evaluate(() => __fwPhone.test.assistCall('fuel'));
  await leaveCar(); await W(300);
  await tp(-3, -160); await W(500);
  const m5 = await money(); await toasts();
  await page.evaluate(() => __fwPhone.test.finishAssist());
  await until(() => !__fwPhone.state.assist, null, 5000); await W(400);
  const tw = await toasts(), m6 = await money();
  check('walked away from the car: the tow truck can’t find you, nothing paid', m5 === m6 && tw.some(t => /ne t’a pas trouvé/.test(t)), { paid: m5 - m6, tw });

  // ---- Taxi : refusé en voiture, recherché, sans argent ; puis une vraie course
  await page.evaluate(() => __fwPhone.close());
  const inKia2 = await enterKey('kia', [-3.2, -60]);
  await toasts();
  const r1 = await page.evaluate(() => __fwPhone.test.ride({ name: 'Test', x: 200, z: 0 }));
  const t1 = await toasts();
  await leaveCar(); await W(300);
  await page.evaluate(() => __fwEco.test.wanted(1)); await W(300);
  const r2 = await page.evaluate(() => __fwPhone.test.ride({ name: 'Test', x: 200, z: 0 }));
  const t2 = await toasts();
  await page.evaluate(() => { __fwEco.test.clearWanted(); __fwEco.test.wanted(0); }); await W(300);
  const bank = await page.evaluate(() => __fwEco.state);
  await page.evaluate(() => __fwEco.test.set(0, 0));
  const r3 = await page.evaluate(() => __fwPhone.test.ride({ name: 'Test', x: 200, z: 0 }));
  const t3 = await toasts();
  await page.evaluate(([c, b]) => __fwEco.test.set(c, b), [bank.cash, bank.bank]);
  check('taxi refused: in a car, wanted by the police, not enough money', inKia2 && r1 === false && r2 === false && r3 === false && t1.some(t => /déjà dans un véhicule/.test(t)) && t2.some(t => /recherché/.test(t)) && t3.some(t => /Pas assez d’argent/.test(t)), { t1, t2, t3 });
  // la vraie course : vers un lieu à 250-700 m, par le repère GPS
  await tp(3, -60); await W(800);
  const dest = await page.evaluate(() => {
    const p = __game.player.position;
    for (const k of ['hospital', 'hotel', 'pharmacy', 'cafe', 'grocery', 'bank', 'fuel']) for (const q of __fwPhone.test.places(k, 20)) if (q.d > 250 && q.d < 700) return Object.assign(q, { from: [p.x, p.z] });
    return null;
  });
  await page.evaluate(d => __fwMap.setWaypoint({ x: d.x, z: d.z }), dest);
  await openApp('taxi');
  const exp = await page.evaluate(d => { const m = __fwPhone.test.routeLen(d.from[0], d.from[1], d.x, d.z); return { m: Math.round(m), price: __fwPhone.test.fare(m, false) }; }, dest);
  const tt = await text();
  check('Taxi app: the GPS destination with its metered price', /Ton repère GPS/.test(tt) && tt.includes(fmt(exp.price)) && /1,75 \$/.test(tt), { exp, t: tt.replace(/\s+/g, ' ').slice(0, 200) });
  await shot('pc_taxi');
  const mA = await money(), cA = await page.evaluate(() => __fwOmega.clock); await toasts();
  await tap('[data-ride="0"]'); await W(600);
  const veil = await page.evaluate(() => !__fwPhone.test.root().querySelector('.veil').hidden);
  await shot('pc_taxi_ride');
  const rode = await until(() => __fwPhone.state.rides >= 1, null, 180000);
  await W(500);
  const sR = await st(), pos = await page.evaluate(() => { const p = __game.player.position; return [p.x, p.z]; }), mB = await money(), cB = await page.evaluate(() => __fwOmega.clock), tr = await toasts();
  const dh = ((cB - cA) + 24) % 24;
  check('taxi ride: driven there, paid at the meter price, time passes', rode && veil && Math.hypot(pos[0] - dest.x, pos[1] - dest.z) < 60 && mA - mB === Math.round(exp.price) && dh >= sR.lastRide.min / 60 - 0.02 && dh < sR.lastRide.min / 60 + 1.5 && tr.some(t => /🚕 Arrivé/.test(t)),
    { rode, veil, dest: [dest.x, dest.z, dest.name], pos, paid: mA - mB, price: exp.price, dh, last: sR.lastRide, tr });
  await page.evaluate(() => __fwOmega.test.setClock(23));
  await openApp('taxi');
  const tn = await text();
  check('night fare after 20:00 (2,30 $ per km)', /tarif de nuit/.test(tn) && /2,30 \$/.test(tn), tn.replace(/\s+/g, ' ').slice(0, 160));
  await page.evaluate(() => { __fwPhone.close(); __fwOmega.test.setClock(13); });

  // ---- Photo : l'écran de jeu disparaît, on prend la photo, la Galerie, la publication sur Échos
  // (le téléphone se rouvre sur la dernière appli, comme un vrai : on revient à l'écran d'accueil)
  await page.evaluate(() => { __fwPhone.open('home'); }); await W(200);
  const tp1 = await tap('[data-app="photo"]'); await W(500);
  const pmode = await page.evaluate(() => ({ on: document.body.classList.contains('fw-photo'), hud: getComputedStyle(document.getElementById('hud')).visibility, btn: !__fwPhone.test.root().querySelector('.btn').hidden, open: __fwPhone.state.open }));
  check('photo mode: the game HUD disappears, only the picture and the shutter', tp1 && pmode.on && pmode.hud === 'hidden' && !pmode.btn && !pmode.open, Object.assign({ tp1 }, pmode));
  await shot('pc_photo_mode');
  await page.keyboard.press('Enter');
  const took = await until(() => __fwPhone.state.photos >= 1, null, 20000);
  const ph = await page.evaluate(() => __fwPhone.test.photos());
  // la photo n'est pas vide : des pixels variés (ciel, rue, immeubles)
  const pix = await page.evaluate(() => new Promise(res => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = 96; c.height = 54; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 96, 54); const d = x.getImageData(0, 0, 96, 54).data; let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; s2 += v * v; n++; } const m = s / n; res({ w: im.width, h: im.height, mean: Math.round(m), sd: Math.round(Math.sqrt(s2 / n - m * m)) }); };
    im.onerror = () => res(null);
    im.src = __fwPhone.test.photoImg(__fwPhone.test.photos()[0].id);
  }));
  check('Enter takes the photo, saved in the Gallery (a real picture, not blank)', took && ph.length === 1 && ph[0].where && pix && pix.w >= 300 && pix.mean > 30 && pix.sd > 12, { ph, pix });
  await page.keyboard.press('Escape'); await W(400);
  const pout = await page.evaluate(() => ({ on: document.body.classList.contains('fw-photo'), pause: !document.getElementById('pause').hidden }));
  check('Escape leaves photo mode (no pause menu)', !pout.on && !pout.pause, pout);
  await openApp('galerie');
  await tap('[data-ph="' + ph[0].id + '"]'); await W(250);
  await tap('[data-a="pub"]'); await W(300);
  const pub = await page.evaluate(() => { const p = __fwPhone.test.posts().filter(q => q.mine); return p.map(q => ({ likes: q.likes, img: !!q.img, text: q.text })); });
  await shot('pc_galerie');
  await W(9000);
  const pub2 = await page.evaluate(() => __fwPhone.test.posts().filter(q => q.mine).map(q => q.likes));
  check('publish the photo on Échos: the “j’aime” come in', pub.length === 1 && pub[0].img && pub2[0] > pub[0].likes, { pub, pub2 });
  await openApp('echos'); await shot('pc_echos');
  await page.evaluate(() => __fwPhone.close());

  // ---- tout est gardé : on recharge la page
  const keep = await st();
  await page.reload();
  await start(page);
  const back = await st();
  check('after reloading: messages, posts, operations and photos are kept', back.msgs === keep.msgs && back.posts === keep.posts && back.photos === 1 && back.ops >= keep.ops, { keep: [keep.msgs, keep.posts, keep.ops, keep.photos], back: [back.msgs, back.posts, back.ops, back.photos] });
}

async function views(browser) {
  // téléphone en portrait : le bouton 📱 et le téléphone au milieu de l'écran
  const { page } = await boot(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'mobile');
  const { W, st, tap, openApp, shot } = helpers(page);
  // ce que le bouton 📱 pourrait cacher : les boutons tactiles, l'argent, l'heure, la clé, les boutons du haut (globe…)
  const overlaps = () => page.evaluate(() => {
    const b = __fwPhone.test.root().querySelector('.btn').getBoundingClientRect(), hits = [];
    const inter = (r, q) => !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom);
    const fu = document.getElementById('fusion-ui'), more = fu && fu.shadowRoot ? [...fu.shadowRoot.querySelectorAll('button')] : [];
    for (const el of [...document.querySelectorAll('#touch [data-key], #touch button, #eco-money, #om-clock, #eco-keys, #hud button, #hud canvas, #hud .btn, body > button'), ...more]) {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (!r.width || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      if (inter(b, r)) hits.push((el.id || el.dataset.key || String(el.className) || el.tagName) + ' ' + [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]);
    }
    return { btn: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], hits };
  });
  await page.evaluate(() => { __fwPhone.test.friendNow(true); __fwEco.test.radarTest(0, 78); __fwPhone.test.ambientNow(); __fwPhone.test.ambientNow(); });
  await W(2500);
  const lay = await overlaps();
  check('mobile: the 📱 button covers no other control', lay.hits.length === 0, lay);
  await shot('m_btn');
  await tap('.btn'); await W(400);
  const fr = await page.evaluate(() => { const r = __fwPhone.test.root().querySelector('.ph').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)]; });
  check('mobile: the phone opens in the middle and fits the screen', (await st()).open && fr[0] >= 0 && fr[1] >= 0 && fr[2] <= 390 && fr[3] <= 844, fr);
  await shot('m_home');
  for (const k of ['messages', 'plans', 'taxi', 'banque', 'echos', 'meteo', 'papiers']) { await openApp(k); await shot('m_' + k); }
  await openApp('messages'); await tap('[data-th="amendes"]'); await W(250); await shot('m_thread');
  await page.evaluate(() => { __fwPhone.close(); __fwPhone.open('home'); }); await W(200);
  await tap('[data-app="photo"]'); await W(500); await shot('m_photo');
  await tap('.pm .shoot');
  await page.waitForFunction(() => __fwPhone.state.photos >= 1, null, { timeout: 20000, polling: 200 }).catch(() => {});
  await W(400); await shot('m_photo_taken');
  await tap('.pm .x'); await W(300);
  await openApp('galerie'); await shot('m_galerie');
  // téléphone tourné (paysage) : le bouton ne cache ni l'heure, ni l'argent, ni les boutons du jeu
  await page.evaluate(() => __fwPhone.close());
  await page.setViewportSize({ width: 844, height: 390 }); await W(1500);
  const land = await overlaps();
  check('mobile, sideways: the 📱 button covers no other control', land.hits.length === 0 && land.btn[1] + land.btn[3] <= 390, land);
  await shot('m_land_btn');
  await page.evaluate(() => __fwPhone.open('home')); await W(400); await shot('m_land_home');
  const lf = await page.evaluate(() => {
    const R = __fwPhone.test.root(), ph = R.querySelector('.ph').getBoundingClientRect(), bd = R.querySelector('.body').getBoundingClientRect();
    const apps = [...R.querySelectorAll('.app')].map(a => a.getBoundingClientRect());
    return { ph: [Math.round(ph.x), Math.round(ph.y), Math.round(ph.right), Math.round(ph.bottom)], apps: apps.length, allVisible: apps.every(r => r.bottom <= bd.bottom + 1 && r.top >= bd.top - 1) };
  });
  check('mobile, sideways: the phone fits and all 10 apps show without scrolling', lf.ph[0] >= 0 && lf.ph[1] >= 0 && lf.ph[2] <= 844 && lf.ph[3] <= 390 && lf.apps === 10 && lf.allVisible, lf);
  await page.evaluate(() => __fwPhone.close());
  await page.setViewportSize({ width: 390, height: 844 }); await W(1500);
  // le menu pause range le téléphone et cache son bouton
  await page.evaluate(() => __fwPhone.open('home')); await W(200);
  await page.keyboard.press('KeyP'); await W(1200);
  const pz = await page.evaluate(() => ({ pause: !document.getElementById('pause').hidden, open: __fwPhone.state.open, btn: __fwPhone.state.btn }));
  check('pause menu: the phone is put away and its button hidden', pz.pause && !pz.open && !pz.btn, pz);
}
