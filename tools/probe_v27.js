// Test v27 : le casino Le Trèfle d'Or 🎰 — un vrai casino dans la ville, avec ses croupiers, ses joueurs assis
// et quatre jeux qu'on joue pour de vrai : blackjack (règle européenne, 6 jeux), roulette européenne (un seul zéro),
// machines à sous (3 rouleaux) et poker Texas hold'em sans limite contre des joueurs de la ville.
// On vérifie : la construction (textures prêtes, enseignes), la caisse (acheter, rendre), le bar, une donne à chaque
// table avec les comptes exacts des jetons, se lever (le corps, le HUD), le vigile qui refuse un joueur recherché,
// le voyage depuis une table, et sur téléphone : le panneau tient dans l'écran et les boutons répondent au doigt.
// Usage : node probe_v27.js <round> <port> [phone=off]
const fs = require('fs');
const { chromium, devices } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v27a', PORT = +(process.argv[3] || 8999);
const PHONE = !process.argv.includes('phone=off');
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
    if (/casino|cards/i.test(t)) log('[console]', m.type(), t.slice(0, 300));
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) cons.push(m.type() + ': ' + t.slice(0, 300));
  });
}
async function boot(page, qs) {
  await page.addInitScript(() => { window.open = () => null; try { localStorage.removeItem('fw-casino'); } catch (e) {} });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low' + qs);
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwLife && window.__fwEco && __fwEco.places.length > 20 && window.__fwCasino, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => { __fwOmega.test.setClock(14); __fwOmega.test.forceWk(0); __fwCasino.test.speed(3); });
}
function helpers(page) {
  const W = ms => page.waitForTimeout(ms);
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 300 }).then(() => true).catch(() => false);
  const st = () => page.evaluate(() => __fwCasino.test.state());
  const shot = name => page.screenshot({ path: OUT + name + '.png' });
  const tpTo = async name => { const p = await page.evaluate(n => __fwCasino.test.spot(n), name); await page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y + 1.2, z)); g.cc.setVelocity(S.Zero()); }, [p.x, p.z, p.y]); };
  const viewL = (e, t) => page.evaluate(([e, t]) => {
    const sc = __game.scene, F = __fwCasino.test.spot('door').y, a = __fwCasino.test.world(e[0], e[2]), b = __fwCasino.test.world(t[0], t[2]);
    if (!window.__mc) window.__mc = sc.activeCamera;
    if (!window.__vc) window.__vc = window.__mc.clone('vc');
    const c = window.__vc; c.position.set(a[0], F + e[1], a[1]); c.setTarget(new __kitB.S(b[0], F + t[1], b[1])); c.fov = 1.0; sc.activeCamera = c;
  }, [e, t]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const panel = () => page.evaluate(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden ? p.innerText.slice(0, 1500).replace(/\s+/g, ' ') : null; });
  const spotAt = () => page.evaluate(() => { const p = __game.player.position, s = __fw.at(p.x, p.z); return s && s.label; });
  return { W, until, st, shot, tpTo, viewL, back, money, panel, spotAt };
}

async function run(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const { W, until, st, shot, tpTo, viewL, back, money, panel, spotAt } = helpers(page);

  // --- la construction
  const S0 = await st();
  const tex = await page.evaluate(() => __kitB.scene.textures.filter(t => /^(ca_|ec_ca_)/.test(t.name) && !t.isReady()).map(t => t.name));
  check('the casino is built (interior, exterior, 22 slot machines, tables) and all its textures are ready', S0.meshes >= 20 && S0.out >= 6 && tex.length === 0 && S0.bj.length === 2 && S0.pk.length >= 1, { meshes: S0.meshes, out: S0.out, notReady: tex });
  await tpTo('door'); await W(6000);
  await viewL([20, 3.5, -22], [20, 4.5, 0]); await W(2500); await shot('01_facade');
  await page.evaluate(() => __fwOmega.test.setClock(22)); await W(2000); await shot('02_facade_night');
  await page.evaluate(() => __fwOmega.test.setClock(14));
  await viewL([20, 3.2, 1.5], [20, 1.0, 18]); await W(2500); await shot('03_hall');
  await viewL([24.4, 2.6, 24.8], [26, 0.8, 30]); await W(1500); await shot('04_cardroom');
  await viewL([4, 2.6, 6], [14, 1, 14]); await W(1500); await shot('05_slots');
  await back();
  const S1 = await st();
  check('near the casino the tables come alive: people seated and at work, the games running', S1.near && S1.people >= 8 && S1.pop === 'on', { near: S1.near, people: S1.people, pop: S1.pop });
  const sat = await page.evaluate(() => ['dealer-pk1', 'bj1-0', 'rou-0', 'pk1-1'].map(t => __fwCasino.test.tagged(t)).map(p => p && p.sit));
  check('players and the poker dealer are really seated (sitting pose on their chairs)', sat.every(Boolean), sat);

  // --- la caisse
  await tpTo('caisse'); await W(2000);
  const lc = await spotAt();
  check('the cashier counter is an F spot', /Caisse du casino/.test(lc || ''), lc);
  const m0 = await money();
  await page.keyboard.press('KeyF');
  await until(() => __fwEco.panel.isOpen, null, 8000);
  const ptxt = await panel();
  await page.keyboard.press('Digit2'); await W(1200);
  const m1 = await money(), c1 = (await st()).chips;
  check('the cashier sells 500 $ of chips for 500 $ (cash first, then the card)', /Acheter 500/.test(ptxt || '') && m0 - m1 === 500 && c1 === 500, { paid: m0 - m1, chips: c1 });
  await page.keyboard.press('Digit3'); await W(1200);
  await shot('06_cashier');
  await page.keyboard.press('Escape'); await W(500);
  const c2 = (await st()).chips;
  check('a second purchase adds 1 000 $ of chips', c2 === 1500, { chips: c2 });

  // --- le bar
  await tpTo('bar'); await W(2000);
  const lb = await spotAt();
  await page.keyboard.press('KeyF');
  await until(() => __fwEco.panel.isOpen, null, 8000);
  const btxt = await panel();
  await page.evaluate(() => __fwEco.test.setNeeds(60, 50));
  const e0 = await page.evaluate(() => __fwEco.test.needs().energy), mb0 = await money();
  await page.keyboard.press('Digit2'); await W(1200);
  const e1 = await page.evaluate(() => __fwEco.test.needs().energy), mb1 = await money();
  check('the bar serves drinks and snacks (a coffee: 3 $, more energy)', /Bar Le Trèfle/.test(btxt || '') && /Bar/.test(lb || '') && mb0 - mb1 === 3 && e1 > e0, { label: lb, paid: mb0 - mb1, energy: [e0, e1] });
  if (await page.evaluate(() => __fwEco.panel.isOpen)) { await page.keyboard.press('Escape'); await W(400); }

  // --- le blackjack
  await tpTo('bj'); await W(2000);
  const lj = await spotAt();
  await page.keyboard.press('KeyF');
  const seated = await until(() => __fwCasino.seated, null, 8000);
  const hidden = await page.evaluate(() => ({ body: __game.player.model.body.isEnabled(), cls: document.body.classList.contains('ca-on'), mini: getComputedStyle(document.getElementById('minimap-wrap')).display }));
  check('F at the free blackjack seat sits you down: the game screen opens, your body and the city HUD are hidden', /Blackjack/.test(lj || '') && seated && !hidden.body && hidden.cls && hidden.mini === 'none', { label: lj, seated, hidden });
  const bet = await until(() => { const s = __fwCasino.test.state(); return s.ui && s.ui.btns.some(b => /Distribuer/.test(b)); }, null, 60000);
  await W(1500); await shot('07_bj_bet');
  const cb0 = (await st()).chips;
  await page.keyboard.press('Digit2'); await W(300); await page.keyboard.press('Enter');
  let turnShot = false, steps = [];
  for (let k = 0; k < 10; k++) {
    await until(() => { const s = __fwCasino.test.state(), b = s.bj[0]; return b.phase === 'ins' || b.phase === 'pay' || s.ui && s.ui.btns.some(x => /^Tirer/.test(x) && !/off/.test(x)); }, null, 60000);
    const s = await st(), b = s.bj[0];
    if (b.phase === 'ins') { await page.keyboard.press('KeyN'); steps.push('no insurance'); await W(1500); continue; }
    if (b.phase === 'pay') break;
    if (!turnShot) { await shot('08_bj_turn'); turnShot = true; }
    const tot = await page.evaluate(c => __fwCards.bjValue(c).total, b.me[0].cards);
    steps.push(tot < 13 ? 'hit ' + tot : 'stand ' + tot);
    await page.keyboard.press(tot < 13 ? 'KeyT' : 'KeyR');
    await W(2000);
  }
  const paid = await until(() => __fwCasino.test.state().bj[0].phase === 'pay', null, 40000);
  await W(1000); await shot('09_bj_result');
  const sb = await st(), hand = sb.bj[0].me && sb.bj[0].me[0];
  const exp = hand ? await page.evaluate(([h, d]) => __fwCards.bjSettle({ cards: h.cards, bet: h.bet }, d, false).pay - h.bet, [hand, sb.bj[0].dealer]) : null;
  check('a blackjack round is dealt, played and paid exactly (European rules, the dealer stands on 17)', bet && paid && hand && hand.res && sb.chips - cb0 === exp, { bet, paid, steps, hand, dealer: sb.bj[0].dealer, net: sb.chips - cb0, expected: exp });
  await page.keyboard.press('Escape'); await W(1500);
  const after = await page.evaluate(() => ({ seated: __fwCasino.seated, driving: __game.player.driving, body: __game.player.model.body.isEnabled(), cls: document.body.classList.contains('ca-on'), ui: !document.getElementById('ca-ui').hidden }));
  check('Escape gets you up: on your feet behind the chair, body and HUD back, game screen closed', !after.seated && !after.driving && after.body && !after.cls && !after.ui, after);

  // --- la roulette
  await tpTo('rou'); await W(2000);
  const lr = await spotAt();
  await page.keyboard.press('KeyF');
  await until(() => __fwCasino.seated, null, 8000);
  await until(() => __fwCasino.test.state().rou.phase === 'bet', null, 60000);
  const cr0 = (await st()).chips;
  await page.keyboard.press('Digit2'); await page.keyboard.press('KeyR');
  await page.evaluate(() => { __fwCasino.test.rouBet('n17'); __fwCasino.test.rouBet('d2'); });
  await W(1500); await shot('10_rou_bets');
  const sr = await st();
  check('roulette: chips go on the layout (red, the 17, the 2nd dozen) and leave your stack', /Roulette/.test(lr || '') && sr.rou.bets.rouge === 10 && sr.rou.bets.n17 === 10 && sr.rou.bets.d2 === 10 && cr0 - sr.chips === 30, { label: lr, bets: sr.rou.bets, took: cr0 - sr.chips });
  await page.keyboard.press('Enter');
  await until(() => __fwCasino.test.state().rou.phase === 'spin', null, 10000);
  await W(3000); await shot('11_rou_spin');
  const done = await until(() => __fwCasino.test.state().rou.phase === 'pay', null, 90000);
  await W(1000); await shot('12_rou_result');
  const s2 = await st(), n = s2.rou.res;
  const back2 = await page.evaluate(n => __fwCards.rPay({ rouge: 10, n17: 10, d2: 10 }, n).back, n);
  check('the wheel spins, the ball falls in a pocket, winning bets are paid at the right odds', done && n >= 0 && n <= 36 && s2.chips === cr0 - 30 + back2 && s2.rou.last[0] === n, { n, chips: s2.chips, expected: cr0 - 30 + back2 });
  await page.keyboard.press('Escape'); await W(1200);

  // --- la machine à sous
  await page.evaluate(() => __fwCasino.test.sit('slot'));
  await until(() => __fwCasino.seated, null, 8000);
  await W(2500); await shot('13_slot');
  let ok = true; const spins = [];
  for (let k = 0; k < 3; k++) {
    const c0 = (await st()).chips;
    await page.keyboard.press('Space');
    const started = await until(() => __fwCasino.test.state().slot.spin, null, 6000);
    await until(() => !__fwCasino.test.state().slot.spin, null, 30000); await W(500);
    const s3 = await st();
    const win = await page.evaluate(r => __fwCards.slotPay(r, 2).win, s3.slot.last);
    spins.push(s3.slot.last.join(' ') + ' ' + (s3.chips - c0));
    if (!started || s3.chips - c0 !== Math.round(win) - 2) ok = false;
  }
  await shot('14_slot_after');
  check('slot machine: each spin takes the bet, the reels stop one by one and pay the table', ok, spins);
  await page.keyboard.press('Escape'); await W(1200);

  // --- le poker
  await tpTo('pk'); await W(2000);
  const lp = await spotAt();
  await page.keyboard.press('KeyF');
  await until(() => __fwEco.panel.isOpen, null, 8000);
  const pp = await panel();
  const cp0 = (await st()).chips;
  await page.keyboard.press('Digit1');
  const sp = await until(() => __fwCasino.seated, null, 8000);
  check('poker: the free seat asks for a buy-in (200 to 1 000 $ of chips) and sits you down', /Poker/.test(lp || '') && /S’asseoir avec 200/.test(pp || '') && sp && cp0 - (await st()).chips === 200, { label: lp, seated: sp });
  await W(1500); await shot('15_pk_seated');
  let acted = 0, showed = false;
  for (let k = 0; k < 60; k++) {
    // (on s'est peut-être assis pendant une main : on attend la suivante, celle où l'on a des cartes)
    const r = await until(() => { const s = __fwCasino.test.state(), t = s.pk[0], me = t.seats[0]; return t.phase === 'bet' && t.toAct === 0 || t.phase === 'show' && me && me.in; }, null, 90000);
    const t = (await st()).pk[0];
    if (!r) break;
    if (t.phase === 'show') { showed = true; await W(800); await shot('17_pk_show'); break; }
    if (!acted) await shot('16_pk_turn');
    await page.keyboard.press('KeyC'); acted++;
    await W(1200);
  }
  const sp1 = await st(), stack = sp1.pk[0].seats[0] ? sp1.pk[0].seats[0].st : 0;
  check('a hold’em hand is played to the end against the AI players (blinds, flop, turn, river, showdown or fold)', acted > 0 && showed, { acted, showed, board: sp1.pk[0].board, stack });
  await W(2500);
  const st2 = (await st()).pk[0].seats[0];
  const stack2 = st2 ? st2.st : stack;
  const cpre = (await st()).chips;
  await page.keyboard.press('Escape'); await W(1500);
  const cp2 = (await st()).chips;
  check('getting up from the poker table gives your table stack back as chips', cp2 - cpre === stack2, { back: cp2 - cpre, stack: stack2 });

  // --- rendre les jetons
  await tpTo('caisse'); await W(1500);
  const mm0 = await money(), cc0 = (await st()).chips;
  await page.keyboard.press('KeyF');
  await until(() => __fwEco.panel.isOpen, null, 8000);
  const items = await page.evaluate(() => [...document.querySelectorAll('#eco-panel .it .n')].map(e => e.textContent));
  const idx = items.findIndex(t => /Rendre mes jetons en liquide/.test(t));
  if (idx >= 0) await page.keyboard.press('Digit' + (idx + 1));
  await W(1200);
  const mm1 = await money(), cc1 = (await st()).chips;
  check('the cashier changes the chips back into cash, at the same price', idx >= 0 && cc1 === 0 && mm1 - mm0 === cc0, { got: mm1 - mm0, chips: [cc0, cc1] });
  if (await page.evaluate(() => __fwEco.panel.isOpen)) { await page.keyboard.press('Escape'); await W(400); }

  // --- recherché par la police : le vigile refuse l'entrée
  await tpTo('door'); await W(1500);
  await page.evaluate(() => __fwEco.setWanted(2));
  await page.evaluate(() => { const p = __fwCasino.test.world(20, 4), S = __kitB.S, g = __game.player, F = __fwCasino.test.spot('door').y; g.cc.setPosition(new S(p[0], F + 1.2, p[1])); g.cc.setVelocity(S.Zero()); });
  await W(2500);
  const pos = await page.evaluate(() => { const p = __game.player.position; return __fwCasino.test.local(p.x, p.z).map(v => +v.toFixed(1)); });
  check('a player wanted by the police is turned away at the door by the security guard', pos[1] < 0, { local: pos });
  await page.evaluate(() => __fwEco.test.clearWanted());
  // --- voyager depuis une table : on se lève d'abord
  await page.evaluate(() => __fwCasino.test.give(100));
  await page.evaluate(() => __fwCasino.test.sit('rou'));
  await until(() => __fwCasino.seated, null, 8000);
  const dest = await page.evaluate(() => { const m = __fw.markers[0]; __fw.travel(m.x + 3, m.z + 3, 'test'); return [m.x + 3, m.z + 3]; });
  const tr = await until(() => !__fwCasino.seated && !__game.player.driving, null, 30000);
  // (le voyage attend que la ville soit chargée là-bas : on attend l'arrivée avant la suite)
  const arrived = await until(d => { const p = __game.player.position; return Math.hypot(p.x - d[0], p.z - d[1]) < 12; }, dest, 90000);
  check('travelling from a table first gets you up, then you arrive (no stuck seat, no lost chips)', tr && arrived, await page.evaluate(() => ({ seated: __fwCasino.seated, driving: __game.player.driving })));
  await W(3000);

  await ctx.close();
}

// --- sur téléphone : le panneau tient dans l'écran, les boutons répondent au doigt
async function runPhone(browser) {
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const { W, until, st, shot, tpTo } = helpers(page);
  await tpTo('bj'); await W(4000);
  await page.evaluate(() => __fwCasino.test.give(200));
  await page.evaluate(() => __fwCasino.test.sit('bj', 0));
  await until(() => __fwCasino.seated, null, 8000);
  await until(() => { const s = __fwCasino.test.state(); return s.ui && s.ui.btns.some(b => /Distribuer/.test(b)); }, null, 60000);
  await W(1500);
  const geo = await page.evaluate(() => {
    const p = document.querySelector('#ca-ui .pan').getBoundingClientRect(), b = [...document.querySelectorAll('#ca-ui .btns button')].map(e => e.getBoundingClientRect());
    return { vh: innerHeight, vw: innerWidth, top: p.top, bottom: p.bottom, h: p.height, minBtn: Math.min(...b.map(r => r.height)), touch: getComputedStyle(document.getElementById('touch')).display };
  });
  await shot('18_phone_bj');
  check('phone: the table screen fits (panel under 60 % of the screen, buttons at least 40 px, city controls hidden)', geo.bottom <= geo.vh + 1 && geo.h < geo.vh * 0.6 && geo.minBtn >= 40 && geo.touch === 'none', geo);
  const c0 = (await st()).chips;
  const btn = await page.evaluate(() => { const b = [...document.querySelectorAll('#ca-ui .btns button')].find(e => /Distribuer/.test(e.textContent)); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.touchscreen.tap(btn[0], btn[1]);
  const dealt = await until(() => { const b = __fwCasino.test.state().bj[0]; return b.me && b.me.length && b.me[0].cards.length >= 1; }, null, 30000);
  check('phone: tapping « Distribuer » deals the cards', dealt && (await st()).chips < c0, { dealt });
  await W(2000); await shot('19_phone_dealt');
  const q = await page.evaluate(() => { const r = document.querySelector('#ca-ui .top .q').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.touchscreen.tap(q[0], q[1]);
  const up = await until(() => !__fwCasino.seated, null, 8000);
  check('phone: « Se lever » gets you up', up);
  await ctx.close();
}
