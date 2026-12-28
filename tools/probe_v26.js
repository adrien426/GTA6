// Test v26 : le Dôme Scarabolide 🪲 — Scarabolide en vrai dans la ville, avec la physique du jeu d'origine.
// Le stade se construit (le dessin colle à la physique), la billetterie ouvre le menu, la place se paie, le match se
// joue (les bots, la voiture du joueur, le saut, le but, le coup d'envoi), la victoire rapporte, on ressort sur le
// parvis ; l'entraînement libre et la pause ; la façade arrête les piétons ; les passants ne vont pas dans le stade ;
// on n'entre pas recherché par la police ; sur téléphone, le joystick et les boutons conduisent la voiture.
// Usage : node probe_v26.js <round> <port> [traffic=off] [phone=off]
const fs = require('fs');
const { chromium, devices } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v26a', PORT = +(process.argv[3] || 8960);
const TRAFFIC = !process.argv.includes('traffic=off'), PHONE = !process.argv.includes('phone=off');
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
  if (PHONE) { try { await runPhone(browser); } catch (e) { log('PHONE CRASH', String(e && e.stack || e).slice(0, 800)); R.fails.push('phone crash ' + String(e).slice(0, 200)); } }
  log('pageerrors', errs.length, 'console errors/warnings', cons.length);
  for (const c of cons.slice(0, 12)) log('  ', c);
  for (const e of errs.slice(0, 6)) log('  ', e);
  log('FAILS', R.fails.length);
  for (const f of R.fails) log(' - ' + f);
  fs.writeFileSync(OUT + 'result.json', JSON.stringify({ fails: R.fails, errs, cons }, null, 1));
  await browser.close(); srv.close();
  process.exit(0);
})();

function listen(page) {
  page.on('pageerror', e => { errs.push(String(e).slice(0, 400)); log('[pageerror]', String(e).slice(0, 400)); });
  page.on('console', m => {
    const t = m.text();
    if (/scarab/i.test(t)) log('[console]', m.type(), t.slice(0, 300));
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(m.type() + ': ' + t.slice(0, 300));
  });
}
async function boot(page, qs) {
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low' + qs);
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwLife && window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
}

async function run(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, TRAFFIC ? '' : '&traffic=off');

  const W = ms => page.waitForTimeout(ms);
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 250 }).then(() => true).catch(() => false);
  const tp = (x, z) => page.evaluate(([x, z]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, 1.2, z)); g.cc.setVelocity(S.Zero()); }, [x, z]);
  const view = (p, t) => page.evaluate(([px, py, pz, tx, ty, tz]) => { const sc = __game.scene; if (!window.__mc) window.__mc = sc.activeCamera; if (!window.__vc) window.__vc = window.__mc.clone('vc'); const c = window.__vc; c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c; }, [...p, ...t]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const shot = name => page.screenshot({ path: OUT + name + '.png' });
  const st = () => page.evaluate(() => __fwScarab.test.state());
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const panel = () => page.evaluate(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden ? p.innerText.slice(0, 3000) : null; });

  // --- le stade
  const ready = await until(() => { const s = window.__fwScarab && __fwScarab.test.state(); return s && s.arena; }, null, 90000);
  const S0 = await st();
  log('  state', JSON.stringify(S0));
  check('the Dôme loads the original Scarabolide physics and builds the stadium (34 nectar flowers, a full crowd)', ready && S0.eng && S0.arena && S0.arena.n > 300 && S0.arena.pads === 34 && S0.arena.seats > 1000, S0.arena);
  const fit = await page.evaluate(() => __fwScarab.test.fit());
  const worst = fit ? Math.max(...fit.floor, ...fit.wall, ...fit.ceil) : 99;
  check('the floor, walls and glass roof drawn are where the physics has them (within 5 cm)', worst < 0.05, { worst, fit });

  // --- le parvis, la façade, la billetterie
  await tp(770, 540); await W(5000);
  await view([770, 42, 395], [770, 20, 700]); await W(2500); await shot('01_dome');
  await view([700, 3, 520], [780, 6, 565]); await W(1500); await shot('02_plaza');
  await view([770, 30, 640], [770, 5, 800]); await W(1500); await shot('03_inside');
  await back();
  const spot = await page.evaluate(() => { const s = __fw.at(770, 560); return s && s.label; });
  check('the yellow circle of the billetterie is an F spot', /Dôme Scarabolide/.test(spot || ''), spot);
  // la façade arrête quelqu'un à pied (on marche droit vers les portes)
  await tp(760, 563.5); await W(800);
  await page.evaluate(() => { const D = __kitDbg; if (D && D.cam) D.cam.yaw = 0; });
  await page.keyboard.down('KeyW');
  await until(() => __game.player.position.z > 568, null, 40000);
  await W(4000);
  await page.keyboard.up('KeyW');
  const pz = await page.evaluate(() => { const p = __game.player.position; return [p.x, p.z].map(v => +v.toFixed(2)); });
  check('the façade stops someone on foot (no walking into the stadium)', pz[1] < 569.6 && pz[1] > 567, { at: pz });
  // personne de la ville dans le stade (sur deux minutes de jeu, au fil du test)
  const inside = () => page.evaluate(() => (__fwLife.peopleAt ? __fwLife.peopleAt() : []).filter(([x, z]) => __fwScarab.noWalk(x, z)).length);
  let peopleIn = await inside();

  // --- le menu, la place, le match
  await tp(770, 559.6); await W(1500);
  const m0 = await money();
  await page.keyboard.press('KeyF');
  const menuOk = await until(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden && /Dôme Scarabolide/.test(p.innerText); }, null, 8000);
  const ptxt = await panel();
  check('F at the billetterie opens the Dôme menu (1, 2 or 3 a side, level, car, time, ball, free training)', menuOk && /1 contre 1/.test(ptxt) && /Entraînement libre/.test(ptxt), ptxt && ptxt.slice(0, 200));
  await shot('04_menu');
  await page.keyboard.press('Digit2');
  const started = await until(() => { const s = __fwScarab.test.state(); return s.match && s.match.seated; }, null, 60000);
  const m1 = await money();
  let S1 = await st();
  check('the 2-a-side match starts: the ticket is paid and you sit in your car on the pitch', started && m0 - m1 === 50 && S1.match.n === 2 && S1.match.cars.length === 4, { paid: m0 - m1, n: S1.match && S1.match.n, cars: S1.match && S1.match.cars.length });
  const hud = await page.evaluate(() => ({ hud: !document.getElementById('sc-hud').hidden, mini: getComputedStyle(document.getElementById('minimap-wrap')).display, driving: __game.player.driving, body: __game.player.model.body.isEnabled() }));
  check('match HUD on, city minimap hidden, the player sits in the car (hidden body)', hud.hud && hud.mini === 'none' && hud.driving && !hud.body, hud);
  const play = await until(() => __fwScarab.test.state().match.phase === 'play', null, 90000);
  check('the 3-2-1 countdown ends and the match is on', play);
  await W(1000);
  await shot('05_kickoff');
  // les bots jouent : ils roulent, touchent le ballon, le chrono part après la première touche
  const bots0 = (await st()).match.cars.map(c => c.p);
  await until(() => { const m = __fwScarab.test.state().match; return m.cars.some(c => c.touche > 0); }, null, 60000);
  await W(3000);
  S1 = await st();
  const moved = S1.match.cars.slice(1).map((c, i) => Math.hypot(c.p[0] - bots0[i + 1][0], c.p[2] - bots0[i + 1][2]));
  check('the bots drive and hit the ball; the clock runs after the first touch', moved.every(d => d > 5) && S1.match.cars.some(c => c.touche > 0) && S1.match.clock < 300 && !S1.match.kick, { moved: moved.map(d => Math.round(d)), clock: S1.match.clock, touches: S1.match.cars.map(c => c.touche) });
  // ta voiture : gaz et boost, puis un saut
  const p0 = (await st()).match.me;
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
  await until(() => __fwScarab.test.state().match.me.v > 25, null, 30000);
  const p1 = (await st()).match.me;
  await shot('06_drive');
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
  check('your car accelerates with the throttle and boost (and uses boost)', p1.v > 25 && Math.hypot(p1.p[0] - p0.p[0], p1.p[2] - p0.p[2]) > 10 && p1.boost < p0.boost + 1, { v: p1.v, boost: [p0.boost, p1.boost] });
  await until(() => __fwScarab.test.state().match.me.grounded, null, 20000);
  await page.keyboard.down('Space'); await W(150);
  const jumped = await until(() => { const m = __fwScarab.test.state().match.me; return !m.grounded && m.p[1] > 1.2; }, null, 8000);
  await page.keyboard.up('Space');
  check('Space makes your car jump', jumped);
  // le but : le ballon dans la cage de Citrine
  const sc0 = (await st()).match.score.slice();
  await page.evaluate(() => __fwScarab.test.goal(0));
  const goal = await until(s0 => { const m = __fwScarab.test.state().match; return m.phase === 'goal' && m.score[0] === s0 + 1; }, sc0[0], 20000);
  const banner = await page.evaluate(() => { const b = document.querySelector('#sc-hud .big'); return b.classList.contains('on') ? b.innerText : null; });
  await shot('07_goal');
  check('a goal for Grenat counts, the BUT ! banner names the scorer and the speed', goal && /BUT/.test(banner || '') && /km\/h/.test(banner || ''), banner);
  const kick = await until(() => { const m = __fwScarab.test.state().match; return (m.phase === 'count' || m.phase === 'play') && Math.hypot(m.ball.p[0], m.ball.p[2]) < 1 && m.kick; }, null, 60000);
  check('after the goal, a new kickoff from the centre', kick);
  peopleIn += await inside();
  // la fin : on mène 3-1, le temps est écoulé, le ballon au sol → victoire, le gain est versé
  await until(() => __fwScarab.test.state().match.phase === 'play', null, 60000);
  await page.evaluate(() => { __fwScarab.test.score(3, 1); __fwScarab.test.clock(0.2); });
  const mBefore = await money();
  const ended = await until(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden && /Victoire/.test(p.innerText); }, null, 60000);
  const mAfter = await money();
  const etxt = await panel();
  await shot('08_end');
  check('time up: the match ends, Victoire 3 – 1, and the prize (150 $) is paid', ended && mAfter - mBefore === 150 && /3 – 1/.test(etxt || ''), { prize: mAfter - mBefore, txt: etxt && etxt.slice(0, 160) });
  await page.keyboard.press('Escape');
  const out = await until(() => !__fwScarab.busy && !__game.player.driving, null, 15000);
  await W(1500);
  const after = await page.evaluate(() => { const p = __game.player.position; return { p: [p.x, p.y, p.z].map(v => +v.toFixed(1)), body: __game.player.model.body.isEnabled(), hud: document.getElementById('sc-hud').hidden, cls: document.body.classList.contains('sc-on'), cars: __game.scene.meshes.filter(m => /^sc_car|sc_ball$/.test(m.name)).length }; });
  check('closing the result: you stand on the plaza again, the HUD of the city is back', out && Math.hypot(after.p[0] - 770, after.p[2] - 552) < 3 && after.body && after.hud && !after.cls, after);
  await shot('09_back');

  // --- l'entraînement libre, la pause
  await tp(770, 559.6); await W(1200);
  await page.keyboard.press('KeyF');
  await until(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden && /Dôme Scarabolide/.test(p.innerText); }, null, 8000);
  const m2 = await money();
  await page.keyboard.press('Digit8');
  const free = await until(() => { const s = __fwScarab.test.state(); return s.match && s.match.free && s.match.seated; }, null, 60000);
  const fr = await st();
  check('free training: free of charge, just you and the ball', free && (await money()) === m2 && fr.match.cars.length === 1, { cars: fr.match && fr.match.cars.length });
  await until(() => __fwScarab.test.state().match.phase === 'play', null, 60000);
  await page.keyboard.down('KeyW');
  await until(() => __fwScarab.test.state().match.me.v > 8, null, 30000);
  await page.keyboard.press('Escape');
  await page.keyboard.up('KeyW');
  const pz2 = await until(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden && /Pause/.test(p.innerText); }, null, 8000);
  const t1 = (await st()).match.me.p;
  await W(1500);
  const t2 = (await st()).match.me.p;
  check('Échap pauses the game (nothing moves under the pause menu)', pz2 && t1.join() === t2.join() && t1[2] > -119, { t1, t2 });
  await shot('10_pause');
  await page.keyboard.press('Digit3');
  const left = await until(() => !__fwScarab.busy && !__game.player.driving, null, 15000);
  check('quitting the training from the pause menu', left);

  // --- recherché par la police : la sécurité ne laisse pas entrer
  await W(1000);
  await page.evaluate(() => __fwEco.setWanted(2));
  await W(800);
  await tp(770, 559.6); await W(800);
  const tw = await page.evaluate(() => { __fwScarab.test.quit(); const o = __fwEco.panel.isOpen; return o; });
  await page.keyboard.press('KeyF'); await W(1500);
  const blocked = await page.evaluate(() => ({ panel: __fwEco.panel.isOpen && /Dôme/.test(document.getElementById('eco-panel').innerText), busy: __fwScarab.busy }));
  check('a wanted player is turned away at the billetterie', !tw && !blocked.panel && !blocked.busy, blocked);
  await page.evaluate(() => { __fwEco.test.clearWanted(); if (__fwEco.panel.isOpen) __fwEco.panel.close(); });
  peopleIn += await inside();
  check('nobody from the city crowd walks inside the stadium', peopleIn === 0, { peopleIn });
  await ctx.close();
}

// --- sur téléphone : le joystick et les boutons
async function runPhone(browser) {
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 250 }).then(() => true).catch(() => false);
  await until(() => { const s = window.__fwScarab && __fwScarab.test.state(); return s && s.arena; }, null, 90000);
  await page.evaluate(() => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(770, 1.2, 559.6)); g.cc.setVelocity(S.Zero()); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => __fwScarab.test.start(1));
  await until(() => { const s = __fwScarab.test.state(); return s.match && s.match.phase === 'play'; }, null, 90000);
  const ui = await page.evaluate(() => ({ touch: !document.getElementById('sc-touch').hidden, kitTouch: getComputedStyle(document.getElementById('touch')).display }));
  check('phone: the joystick and the Saut / Boost / Glisse buttons replace the city controls', ui.touch && ui.kitTouch === 'none', ui);
  const joy = await page.evaluate(() => { const r = document.querySelector('#sc-touch .joy').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  const v0 = await page.evaluate(() => __fwScarab.test.state().match.me.p);
  await page.mouse.move(joy[0], joy[1]); await page.mouse.down(); await page.mouse.move(joy[0] + 6, joy[1] - 60, { steps: 4 });
  const boost = await page.evaluate(() => { const r = document.querySelector('#sc-touch .boost').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.evaluate(() => __fwScarab.test.press('boost', true));
  await until(() => __fwScarab.test.state().match.me.v > 15, null, 30000);
  await page.screenshot({ path: OUT + '11_phone.png' });
  const v1 = await page.evaluate(() => __fwScarab.test.state().match.me);
  await page.mouse.up(); await page.evaluate(() => __fwScarab.test.press('boost', false));
  check('phone: pushing the joystick drives the car (it goes forward on its own)', v1.v > 15 && Math.hypot(v1.p[0] - v0[0], v1.p[2] - v0[2]) > 5, { v: v1.v, boostBtn: boost });
  await page.evaluate(() => __fwScarab.test.quit());
  await ctx.close();
}
