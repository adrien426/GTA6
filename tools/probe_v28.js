// Test v28 : des gens partout dans les lieux, comme dans la vraie vie, une brasserie et une boulangerie.
// - des clients attablés dans les cafés (dedans et en terrasse), dans les rayons des épiceries, au guichet des banques,
//   au comptoir des pharmacies, assis dans la salle d'attente des hôpitaux, à la réception et au salon de l'hôtel ;
// - la Brasserie La Belle Époque : le maître d'hôtel te place, le serveur apporte le plat, on mange assis, l'heure avance ;
// - la Boulangerie Le Fournil : la file devant la vitrine, le mur à pain, le four, les prix.
// Usage : node probe_v28.js <round> <port> [phone=off] [only=phone]
const fs = require('fs');
const { chromium, devices } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v28a', PORT = +(process.argv[3] || 9010);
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
  if (!process.argv.includes('only=phone')) try { await run(browser); } catch (e) { log('PROBE CRASH', String(e && e.stack || e).slice(0, 800)); R.fails.push('crash ' + String(e).slice(0, 200)); }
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
    if ((m.type() === 'error' || m.type() === 'warning') && !BENIGN.test(t)) { cons.push(m.type() + ': ' + t.slice(0, 300)); log('[console]', m.type(), t.slice(0, 300)); }
  });
}
async function boot(page, qs) {
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low' + qs);
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwLife && window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => { __fwOmega.test.setClock(12.5); __fwOmega.test.forceWk(0); });
}
function helpers(page) {
  const W = ms => page.waitForTimeout(ms);
  const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 300 }).then(() => true).catch(() => false);
  const shot = name => page.screenshot({ path: OUT + name + '.png' });
  const place = id => page.evaluate(id => __fwEco.places.find(p => p.id === id), id);
  // une vue posée en coordonnées locales du lieu [u, hauteur, w] (u le long de la façade, w vers le fond)
  const viewL = (id, e, t) => page.evaluate(([id, e, t]) => {
    const p = __fwEco.places.find(q => q.id === id), [x0, z0, x1, z1] = p.r;
    const o = { w: [x0, z1, 0, -1, 1, 0], e: [x1, z0, 0, 1, -1, 0], s: [x0, z0, 1, 0, 0, 1], n: [x1, z1, -1, 0, 0, -1] }[p.door];
    const L = (u, w) => [o[0] + u * o[2] + w * o[4], o[1] + u * o[3] + w * o[5]];
    const sc = __game.scene, a = L(e[0], e[2]), b = L(t[0], t[2]);
    if (!window.__mc) window.__mc = sc.activeCamera;
    if (!window.__vc) window.__vc = window.__mc.clone('vc');
    const c = window.__vc; c.position.set(a[0], 0.15 + e[1], a[1]); c.setTarget(new __kitB.S(b[0], 0.15 + t[1], b[1])); c.fov = 1.0; sc.activeCamera = c;
  }, [id, e, t]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  const tp = (id, key) => page.evaluate(([id, key]) => __fwEco.test.tp(id, key), [id, key]);
  const tpXZ = (x, z) => page.evaluate(([x, z]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, 1.4, z)); g.cc.setVelocity(S.Zero()); }, [x, z]);
  const pop = id => page.evaluate(id => (__fwLife.pops.find(p => p.id === id) || {}), id);
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const panel = () => page.evaluate(() => { const p = document.getElementById('eco-panel'); return p && !p.hidden ? p.innerText.slice(0, 1500).replace(/\s+/g, ' ') : null; });
  const spotAt = () => page.evaluate(() => { const p = __game.player.position, s = __fw.at(p.x, p.z); return s && s.label; });
  return { W, until, shot, place, viewL, back, tp, tpXZ, pop, money, panel, spotAt };
}

async function run(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const { W, until, shot, place, viewL, back, tp, tpXZ, pop, money, panel, spotAt } = helpers(page);

  // --- les nouveaux lieux sont là, sur la carte et dans le téléphone
  const br = await place('brasserie'), bo = await place('boulangerie');
  check('the brasserie and the bakery are on the map with their F spots', br && bo && br.spots.length && bo.spots.length, { br: br && br.spots.map(s => s.key), bo: bo && bo.spots.map(s => s.key) });
  const g = await page.evaluate(() => ['cafe-pont', 'epicerie-ouest', 'banque-ouest', 'pharmacie-ouest', 'clinique-ouest', 'hotel', 'armurerie-ouest', 'brasserie', 'boulangerie', 'hopital', 'cafe-avenue'].map(id => [id, __fwEco.test.guests(id)]));
  check('every kind of place has customers (cafés, grocery, bank, pharmacy, clinic, hotel, gun shop, brasserie, bakery)', g.every(([id, n]) => n > 0), g);

  // --- la brasserie : la façade, la salle, les gens
  await tp('brasserie', 'desk'); await W(9000);
  await until(() => (__fwLife.pops.find(p => p.id === 'eco-brasserie') || {}).state === 'on', null, 60000);
  await W(4000);
  const pb = await pop('eco-brasserie');
  check('the brasserie comes alive: maître d’hôtel, waiter, barman, cook and diners at their tables', pb.state === 'on' && pb.n >= 7, pb);
  await viewL('brasserie', [11, 3.2, -11], [11, 3.2, 4]); await W(2500); await shot('01_brasserie_facade');
  await viewL('brasserie', [19.5, 2.6, 1.5], [8, 0.9, 11]); await W(2500); await shot('02_brasserie_salle');
  await viewL('brasserie', [3.5, 2.2, 13.8], [12, 1.0, 4]); await W(1500); await shot('03_brasserie_fond');
  await back();
  // --- commander et manger assis
  await tp('brasserie', 'desk'); await W(1500);
  const lb = await spotAt();
  const m0 = await money(), n0 = await page.evaluate(() => __fwEco.test.needs()), c0 = await page.evaluate(() => __fwOmega.state.clock);
  await page.evaluate(() => __fwEco.test.setNeeds(30, 60));
  await page.keyboard.press('KeyF');
  await until(() => __fwEco.panel.isOpen, null, 8000);
  const pt = await panel();
  await page.keyboard.press('Digit2'); await W(1500);
  const seated = await until(() => __fwEco.mealOn && __game.player.driving, null, 8000);
  const m1 = await money();
  check('the brasserie: F at the maître d’hôtel opens the menu, a dish is paid and you are seated at a table', /Brasserie/.test(lb || '') && /Steak frites/.test(pt || '') && seated && m0 - m1 === 19, { label: lb, seated, paid: m0 - m1 });
  const served = await until(() => { const m = __fwEco.test.meal(); return m && m.served && m.plate === 3; }, null, 30000);
  const ui = await page.evaluate(() => { const e = document.getElementById('ec-meal'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : null; });
  await shot('04_brasserie_repas');
  check('the waiter brings the plate (plate, food, glass) and the meal bar shows', served && /À table/.test(ui || ''), { served, ui });
  const done = await until(() => !__fwEco.mealOn, null, 90000);
  await W(1500);
  const n1 = await page.evaluate(() => __fwEco.test.needs()), c1 = await page.evaluate(() => __fwOmega.state.clock);
  const after = await page.evaluate(() => ({ driving: __game.player.driving, cls: document.body.classList.contains('ec-meal'), plates: __game.scene.meshes.filter(m => /^ec_(plate|food|glass)$/.test(m.name)).length }));
  const dc = ((c1 - c0) + 24) % 24;
  check('the meal ends by itself: food up, about 45 minutes later, you stand up, the plate is cleared', done && n1.food > 30 + 50 && dc > 0.6 && dc < 1.2 && !after.driving && !after.cls && after.plates === 0, { food: [30, n1.food], hours: Math.round(dc * 100) / 100, after });
  await shot('05_brasserie_debout');
  // se lever avant la fin (Échap) : on revient au pupitre du maître d'hôtel
  const pauseOpen = () => page.evaluate(() => !document.getElementById('pause').hidden);
  await tp('brasserie', 'desk'); await W(2000);
  await page.keyboard.press('KeyF'); await until(() => __fwEco.panel.isOpen, null, 8000);
  await page.keyboard.press('Digit7');
  const sat2 = await until(() => __fwEco.mealOn, null, 8000); await W(1500);
  await page.keyboard.press('Escape');
  const up = await until(() => !__fwEco.mealOn && !__game.player.driving, null, 8000);
  await W(2500);
  const camUp = await page.evaluate(() => { const g = __game.player.position, c = __kitDbg.cam.cam.position, r = __fwEco.places.find(p => p.id === 'brasserie').r; return { p: [+g.x.toFixed(1), +g.z.toFixed(1)], cam: [+c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1)], inside: c.x > r[0] && c.x < r[2] && c.z > r[1] && c.z < r[3] - 3.4 }; });
  await shot('05b_brasserie_leve');
  const pz1 = await pauseOpen();
  check('Escape gets you up from the table before the end (no pause menu), the camera stays in the dining room', sat2 && up && !pz1 && camUp.inside, { sat2, up, pause: pz1, camUp });
  // recherché : pas de table
  await tp('brasserie', 'desk'); await W(2000);
  await page.evaluate(() => __fwEco.setWanted(1)); await W(500);
  await page.keyboard.press('KeyF'); await until(() => __fwEco.panel.isOpen, null, 8000);
  const offTxt = await panel();
  await page.keyboard.press('Digit1'); await W(800);
  const refused = await page.evaluate(() => !__fwEco.mealOn);
  check('a wanted player is not served (the maître d’hôtel refuses)', refused && /police/.test(offTxt || ''), { refused });
  if (await page.evaluate(() => __fwEco.panel.isOpen)) await page.keyboard.press('Escape');
  await W(800);
  const pz2 = await pauseOpen();
  check('Escape closes the shop panel without opening the pause menu', !pz2 && !(await page.evaluate(() => __fwEco.panel.isOpen)), { pause: pz2 });
  await page.evaluate(() => __fwEco.test.clearWanted()); await W(800);

  // --- la boulangerie
  await tp('boulangerie', 'counter'); await W(9000);
  await until(() => (__fwLife.pops.find(p => p.id === 'eco-boulangerie') || {}).state === 'on', null, 60000);
  await W(4000);
  const pbo = await pop('eco-boulangerie');
  await viewL('boulangerie', [7, 3.0, -12], [7, 3.0, 4]); await W(2500); await shot('06_boulangerie_facade');
  await viewL('boulangerie', [2.0, 2.3, 1.2], [8.5, 1.0, 9]); await W(2500); await shot('07_boulangerie_dedans');
  await back();
  await tp('boulangerie', 'counter'); await W(1200);
  const lbo = await spotAt();
  const mb0 = await money();
  await page.keyboard.press('KeyF'); await until(() => __fwEco.panel.isOpen, null, 8000);
  const pbt = await panel();
  await page.keyboard.press('Digit2'); await W(1000);
  const mb1 = await money();
  check('the bakery: the queue at the counter, the baker at the oven, a croissant for 2 $', pbo.state === 'on' && pbo.n >= 5 && /Boulangerie/.test(lbo || '') && /Croissant/.test(pbt || '') && mb0 - mb1 === 2, { pop: pbo, label: lbo, paid: mb0 - mb1 });
  if (await page.evaluate(() => __fwEco.panel.isOpen)) await page.keyboard.press('Escape');

  // --- des clients partout : le Café du Pont, l'épicerie, la banque, la clinique, l'hôtel
  const tours = [
    ['cafe-pont', 'counter', [12.5, 2.5, 0.8], [5, 0.9, 5]],
    ['epicerie-ouest', 'till', [1.0, 2.2, 3.0], [8, 1.0, 7]],
    ['banque-ouest', 'teller', [22, 2.4, 1.5], [10, 1.2, 6]],
    ['clinique-ouest', 'desk', [18, 2.3, 1.0], [4, 0.8, 4.5]],
    ['hotel', 'desk', [22, 2.4, 4.5], [31, 0.7, 9.8]],
  ];
  let k = 8;
  for (const [id, key, e, t] of tours) {
    await tp(id, key); await W(6000);
    await until(id => (__fwLife.pops.find(p => p.id === 'eco-' + id) || {}).state === 'on', id, 60000);
    await W(3500);
    const pp = await pop('eco-' + id), ng = await page.evaluate(id => __fwEco.test.guests(id), id);
    check('customers inside: ' + id, pp.state === 'on' && pp.n >= 2 + Math.min(ng, 1), { pop: pp, guests: ng });
    await viewL(id, e, t); await W(2500); await shot(String(k++).padStart(2, '0') + '_' + id);
    await back();
  }
  // les clients ne se montrent que de près : de loin, on ne voit plus que le personnel de l'hôtel
  const inHotel = () => page.evaluate(() => { const r = __fwEco.places.find(p => p.id === 'hotel').r; let n = 0; __fwLife.eachPerson((x, y, z) => { if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) n++; }); return n; });
  const nNear = await inHotel(), staffN = (await pop('eco-hotel')).n - await page.evaluate(() => __fwEco.test.guests('hotel'));
  await tpXZ(-200, 4); await W(5000);
  const nFar = await inHotel();
  check('indoor customers are hidden from far away (only the staff stay drawn)', nNear > staffN - 1 && nFar <= staffN, { near: nNear, far: nFar, staff: staffN });
  await ctx.close();
}

// --- sur téléphone : manger assis, le bouton « Se lever »
async function runPhone(browser) {
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const { W, until, shot, tp } = helpers(page);
  await tp('brasserie', 'desk'); await W(8000);
  await page.evaluate(() => { __fwEco.test.go('brasserie', 'desk'); });
  await until(() => __fwEco.panel.isOpen, null, 8000);
  await page.evaluate(() => { __fwEco.test.mealDur(90000); __fwEco.test.click(5); });   // (un long repas : on a le temps de mesurer)
  const seated = await until(() => __fwEco.mealOn, null, 8000);
  await until(() => { const m = __fwEco.test.meal(); return m && m.served; }, null, 30000);
  await W(1500); await shot('20_phone_repas');
  const geo = await page.evaluate(() => { const e = document.getElementById('ec-meal'), r = e.getBoundingClientRect(), b = e.querySelector('button').getBoundingClientRect(); return { vw: innerWidth, vh: innerHeight, l: r.left, r: r.right, b: r.bottom, bh: b.height, touch: getComputedStyle(document.getElementById('touch')).display, bx: b.left + b.width / 2, by: b.top + b.height / 2 }; });
  check('phone: seated at the table, the bar fits the screen, the button is big enough, the city controls are hidden', seated && geo.l >= 0 && geo.r <= geo.vw && geo.b <= geo.vh && geo.bh >= 40 && geo.touch === 'none', geo);
  await page.touchscreen.tap(geo.bx, geo.by);
  const up = await until(() => !__fwEco.mealOn && !__game.player.driving, null, 8000);
  check('phone: « Se lever » gets you up', up);
  await ctx.close();
}
