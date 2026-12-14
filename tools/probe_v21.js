// Test v21 : la vie de tous les jours — la faim 🍔 et la forme ⚡ (elles baissent avec les heures de jeu ; manger,
// boire un café, dormir), les distributeurs automatiques de la rue (boissons, snacks, café ; le paquet coincé),
// les jauges à l'écran (ordinateur et téléphone), le ventre vide, les paupières qui tombent, la sauvegarde.
// Usage : node probe_v21.js <round> <port> [views|func|mobile|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v21a', PORT = +(process.argv[3] || 8897), MODE = process.argv[4] || 'all';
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
  // (chaque partie a sa propre page : si l'une plante, les autres tournent quand même)
  for (const [k, f] of [['func', func], ['mobile', mobile], ['views', views]]) {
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
  // cliquer une ligne du panneau par son texte (on attend qu'elle soit là : sous le moteur logiciel du test, tout est lent)
  const pick = async re => {
    await until(src => { const p = __fwEco.state.panel, r = new RegExp(src); return !!p && p.items.some(t => r.test(t)); }, re.source, 8000);
    const i = await page.evaluate(src => { const p = __fwEco.state.panel, r = new RegExp(src); return p ? p.items.findIndex(t => r.test(t)) : -1; }, re.source);
    if (i < 0) return false;
    await page.evaluate(i => __fwEco.test.click(i), i); await W(200);
    return true;
  };
  const go = (id, key) => page.evaluate(([i, k]) => __fwEco.test.go(i, k), [id, key]);
  const close = () => page.evaluate(() => __fwEco.test.close());
  const eco = () => page.evaluate(() => __fwEco.state);
  const money = () => page.evaluate(() => { const s = __fwEco.state; return s.cash + s.bank; });
  const hp = () => page.evaluate(() => Math.round(__game.player.health * 10) / 10);
  const setHp = v => page.evaluate(v => { __game.player.health = v; __game.player.bleed = 0; }, v);
  const clock = () => page.evaluate(() => __fwOmega.state.clock);
  const setClock = h => page.evaluate(h => __fwOmega.test.setClock(h), h);
  const needs = () => page.evaluate(() => __fwEco.test.needs());
  const setNeeds = (f, e) => page.evaluate(([f, e]) => __fwEco.test.setNeeds(f, e), [f, e]);
  const toastSeen = (re, ms) => until(src => { const r = new RegExp(src); return window.__toasts.some(t => r.test(t)); }, re.source, ms || 12000);
  const clearToasts = () => page.evaluate(() => { window.__toasts.length = 0; });
  // la caméra de prise de vue (on la pose où on veut), puis on revient à celle du joueur
  const view = (p, t) => page.evaluate(([px, py, pz, tx, ty, tz]) => { const sc = __game.scene; if (!window.__mc) window.__mc = sc.activeCamera; if (!window.__vc) window.__vc = window.__mc.clone('vc'); const c = window.__vc; c.mode = 0; c.minZ = 0.05; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0); c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c; }, [p[0], p[1], p[2], t[0], t[1], t[2]]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  // les rectangles des éléments du HUD (pour vérifier que rien ne se chevauche)
  const layout = () => page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null; };
    return { needs: r('#eco-needs'), map: r('#minimap-wrap'), health: r('#status .health'), weapon: r('#weapon'), money: r('#eco-money'), keys: r('#eco-keys'), phone: r('#fw-phone-btn') || null, vw: innerWidth, vh: innerHeight };
  });
  const ov = (a, b) => !!a && !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  return { W, until, tp, shot, panel, note, pick, go, close, eco, money, hp, setHp, clock, setClock, needs, setNeeds, toastSeen, clearToasts, view, back, layout, ov };
}

async function func(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'pc');
  const { W, until, tp, panel, note, pick, go, close, money, hp, setHp, clock, setClock, needs, setNeeds, toastSeen, clearToasts, layout, ov } = helpers(page);
  await page.evaluate(() => __fwEco.test.set(2000, 500000));
  const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1.2 : tol);

  // ---- au départ : rassasié à 80 %, en forme à 85 % ; les deux jauges à droite de la mini-carte, sans rien cacher
  let n = await needs();
  check('needs start at 80 / 85', near(n.food, 80, 1.5) && near(n.energy, 85, 1.5), n);
  check('needs gauges shown and up to date', !!n.hud && n.hud.on && n.hud.f === Math.round(n.food) && n.hud.e === Math.round(n.energy), n.hud);
  const lay = await layout();
  check('gauges do not overlap the minimap, the health bar or the weapon line', !!lay.needs && !ov(lay.needs, lay.map) && !ov(lay.needs, lay.health) && !ov(lay.needs, lay.weapon) && lay.needs[2] < lay.vw / 2, lay);

  // ---- le temps passe : quatre demi-heures de jeu (−5 🍔 et −5,5 ⚡ par heure)
  const n0 = await needs(), c0 = await clock();
  for (let k = 1; k <= 4; k++) { await setClock(c0 + k * 0.5); await W(500); }
  n = await needs();
  check('two game hours: food −10, energy −11', near(n0.food - n.food, 10) && near(n0.energy - n.energy, 11), { n0, n });
  // un saut d'horloge (menu Jour / Soir / Nuit, touche N) n'est pas du temps vécu
  const n1 = n; await setClock(c0 + 8); await W(600); n = await needs();
  check('a clock jump (menu) is not counted', near(n.food, n1.food, 0.6) && near(n.energy, n1.energy, 0.6), { n1, n });
  await setClock(13); await W(500);

  // ---- au café : un expresso (⚡ +18) et un sandwich club (🍔 +40) ; le menu dit ce que chaque chose apporte
  await setNeeds(40, 40); await W(300);
  let p = await go('cafe-avenue', 'counter');
  check('café menu shows what each item gives', !!p && p.items.some(t => /Expresso.*⚡ \+18/.test(t)) && p.items.some(t => /Sandwich club.*🍔 \+40/.test(t)), p && p.items.slice(0, 8));
  check('café panel shows the gauges', /Rassasié : 40 %.*Forme : 40 %/.test(await note()), await note());
  let m0 = await money();
  await pick(/^1?Expresso/); await W(300);
  n = await needs();
  check('expresso: energy +18, food unchanged, 3 $', near(n.energy, 58, 1) && near(n.food, 40, 1) && near(m0 - await money(), 3, 0.5), n);
  await pick(/Sandwich club/); await W(300);
  n = await needs();
  check('sandwich club: food +40', near(n.food, 80, 1), n);
  check('gauge follows', !!n.hud && n.hud.f === Math.round(n.food) && n.hud.e === Math.round(n.energy), n.hud);
  await close();

  // ---- le diner : son propre menu (burgers, pancakes, café à volonté)
  await setNeeds(30, null);
  p = await go('diner-sud', 'counter');
  check('the diner has its own menu', !!p && p.items.some(t => /Burger frites.*🍔 \+55/.test(t)) && p.items.some(t => /Pancakes/.test(t)) && p.items.some(t => /Café filtre/.test(t)), p && p.items.slice(0, 8));
  await pick(/Burger frites/); await W(300);
  n = await needs();
  check('burger and fries: food +55', near(n.food, 85, 1), n);
  check('diner toast', await toastSeen(/^🍔 Burger frites : −12 \$/), await page.evaluate(() => window.__toasts.slice(-3)));
  await close();

  // ---- l'épicerie : la boisson énergisante (⚡ +30) ; la boutique de la station (hot-dog 🍔 +35)
  await setNeeds(20, 20);
  p = await go('epicerie-avenue', 'till');
  check('the grocery sells energy drinks', !!p && p.items.some(t => /Boisson énergisante.*⚡ \+30/.test(t)), p && p.items.slice(0, 10));
  await pick(/Boisson énergisante/); await W(300);
  n = await needs();
  check('energy drink: energy +30', near(n.energy, 50, 1), n);
  await close();
  p = await go('station-nord', 'till');
  await pick(/Hot-dog/); await W(300);
  n = await needs();
  check('station hot-dog: food +35', near(n.food, 55, 1), n);
  await close();

  // ---- les distributeurs : là où il faut, une étiquette, on ne passe pas à travers
  const vends = await page.evaluate(() => __fwEco.test.vends());
  check('nine vending machines (drinks, snacks, coffee)', vends.length === 9 && ['drink', 'snack', 'coffee'].every(t => vends.some(v => v.type === t)), vends.map(v => v.id + ':' + v.type));
  const lbl = await page.evaluate(v => __fwEco.test.spotAt(v.spot[0], v.spot[1]), vends[0]);
  check('vending machine label in front of it', lbl === '🥤 Distributeur de boissons fraîches', lbl);
  // marcher droit dessus : la machine arrête le joueur (pas de passage à travers)
  {
    const v = vends[5];                                            // la machine à café de la station de taxis (face à l'est)
    await tp(v.spot[0] + v.n[0] * 0.4, v.spot[1] + v.n[1] * 0.4); await W(800);
    const yaw = Math.atan2(-v.n[0], -v.n[1]);
    await page.evaluate(y => { __game.cam.yaw = y; window.__wk = setInterval(() => { __game.cam.yaw = y; }, 30); __hold('KeyW', true); }, yaw);
    await W(4500);
    await page.evaluate(() => { __hold('KeyW', false); clearInterval(window.__wk); });
    await W(300);
    const pos = await page.evaluate(() => [__game.player.position.x, __game.player.position.z]);
    // distance au plan de la vitrine (côté rue : positive)
    const front = (pos[0] - v.at[0]) * v.n[0] + (pos[1] - v.at[1]) * v.n[1] - 0.39;
    check('walking into a vending machine: it blocks the player', front > 0.15 && front < 1.4, { pos, front: Math.round(front * 100) / 100 });
  }
  // la machine à boissons : une boisson énergisante (⚡ +30, 3 $)
  await setNeeds(50, 40);
  p = await page.evaluate(() => __fwEco.test.vend(0));
  check('drink machine menu', !!p && /Boissons fraîches/.test(p.title) && p.items.some(t => /Eau minérale.*1 \$/.test(t)) && p.items.some(t => /Boisson énergisante.*⚡ \+30.*3 \$/.test(t)), p);
  m0 = await money(); await clearToasts();
  await pick(/Boisson énergisante/); await W(300);
  n = await needs();
  check('vending: energy drink gives +30 and costs 3 $', near(n.energy, 70, 1) && near(m0 - await money(), 3, 0.5), { n, paid: m0 - await money() });
  check('vending toast (with the price, for the bank)', await toastSeen(/^🥤 Boisson énergisante : −3 \$ · \+4 santé · ⚡ \+30/), await page.evaluate(() => window.__toasts.slice(-3)));
  await close();
  // la machine à café
  const cof = vends.findIndex(v => v.type === 'coffee');
  p = await page.evaluate(i => __fwEco.test.vend(i), cof);
  check('coffee machine menu', !!p && /Café chaud/.test(p.title) && p.items.some(t => /Expresso.*⚡ \+15/.test(t)) && p.items.some(t => /Chocolat chaud/.test(t)), p);
  await pick(/Café long/); await W(300);
  n = await needs();
  check('coffee machine: long coffee energy +16', near(n.energy, 86, 1), n);
  await close();
  // la machine à snacks : le paquet reste coincé ; il faut secouer la machine (au plus trois fois)
  const sn = vends.findIndex(v => v.type === 'snack');
  await page.evaluate(() => __fwEco.test.vendStuck(1));
  await setNeeds(30, null);
  m0 = await money();
  await page.evaluate(i => __fwEco.test.vend(i), sn);
  await pick(/Chips/); await W(400);
  check('stuck: paid, but nothing eaten', near((await needs()).food, 30, 1) && near(m0 - await money(), 2, 0.5), await needs());
  check('stuck: toast', await toastSeen(/^😤 Chips : le paquet reste coincé/), await page.evaluate(() => window.__toasts.slice(-3)));
  const reopened = await until(() => { const p = __fwEco.state.panel; return !!p && /Secouer la machine/.test(p.items[0] || ''); }, null, 8000);
  check('stuck: the machine offers to shake it', reopened, await panel());
  // un message pendant que le panneau est ouvert : il s'affiche à côté du panneau (pas dessous) et reste dans l'écran
  {
    await page.evaluate(() => __game.map.showToast('🧪 Un message pendant que le panneau est ouvert, assez long pour voir où il se place'));
    await W(300);
    const tb = await page.evaluate(() => {
      const t = document.getElementById('toast'), b = document.querySelector('#eco-panel .box');
      if (!t || t.hidden || !b) return null;
      const r = t.getBoundingClientRect(), q = b.getBoundingClientRect();
      const pb = window.__fwPhone && __fwPhone.test.root().querySelector('.btn'), pr = pb && pb.getBoundingClientRect();
      return { toast: [r.left, r.top, r.right, r.bottom].map(Math.round), box: [q.left, q.top, q.right, q.bottom].map(Math.round), phone: pr ? [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) : null, open: document.body.classList.contains('eco-open'), vw: innerWidth };
    });
    const hit = (a, b) => !!a && !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    check('PC: a message shows beside the open panel, not under it (nor under the phone button)', !!tb && tb.open && tb.toast[0] >= tb.box[2] && tb.toast[2] <= tb.vw && !hit(tb.toast, tb.phone), tb);
  }
  await page.evaluate(() => __fwEco.test.vendStuck(0));
  let shakes = 0;
  for (let k = 0; k < 4; k++) {
    const pp = await panel();
    if (!pp || !/Secouer/.test(pp.items[0] || '')) break;
    await page.evaluate(() => __fwEco.test.click(0)); shakes++;
    await W(900);
    await until(() => !!__fwEco.state.panel, null, 5000);
  }
  await W(600);
  n = await needs();
  check('shaking frees the chips (at most 3 shakes): food +12', shakes >= 1 && shakes <= 3 && near(n.food, 42, 1), { shakes, n });
  check('chips fell: toast', await toastSeen(/^🍫 Chips : enfin tombé/), await page.evaluate(() => window.__toasts.slice(-4)));
  check('no more stuck item', (await page.evaluate(i => __fwEco.test.vends()[i].stuck, sn)) === null);
  await close();
  check('panel closed: messages back in the middle', !(await page.evaluate(() => document.body.classList.contains('eco-open'))));
  // ---- le téléphone : Plans › Boissons, snacks (les 9 machines, avec l'endroit)
  {
    const pv = await page.evaluate(() => window.__fwPhone ? __fwPhone.test.places('vend', 12) : null);
    check('phone Plans: the 9 vending machines, named with their place', !!pv && pv.length === 9 && pv.every(q => / · /.test(q.name) && !/^\p{Extended_Pictographic}/u.test(q.name)) && pv.some(q => /Station de taxis/.test(q.name)) && pv.some(q => /Hôpital Central/.test(q.name)), pv && pv.map(q => q.name));
    await page.evaluate(() => { __fwPhone.open(); __fwPhone.test.openApp('plans'); }); await W(500);
    const chip = await page.evaluate(() => { const b = __fwPhone.test.root().querySelector('[data-cat="vend"]'); if (!b) return null; b.click(); return b.textContent; });
    await W(500);
    const rows = await page.evaluate(() => [...__fwPhone.test.root().querySelectorAll('[data-gps]')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).slice(0, 3));
    check('phone Plans: a « Boissons, snacks » chip that lists the machines', !!chip && /Boissons, snacks/.test(chip) && rows.length >= 3 && /[🥤🍫☕]/u.test(rows[0]), { chip, rows });
    const taxiChip = await page.evaluate(() => { __fwPhone.test.openApp('taxi'); return new Promise(r => setTimeout(() => { const R = __fwPhone.test.root(); r({ chips: R.querySelectorAll('[data-tcat]').length, vend: !!R.querySelector('[data-tcat="vend"]') }); }, 300)); });
    check('phone Taxi: no vending machine destination', taxiChip.chips > 5 && !taxiChip.vend, taxiChip);
    const where = await page.evaluate(() => __fwPhone.test.whereAmI ? __fwPhone.test.whereAmI() : null);
    check('phone: « where am I » never names a vending machine', where == null || !/Boissons fraîches|Snacks et boissons|Café chaud/.test(where), where);
    await page.evaluate(() => __fwPhone.close()); await W(300);
  }

  // ---- les messages : faim, fatigue
  await clearToasts();
  await setNeeds(22, 60); await W(500);
  check('hungry toast at 25 %', await toastSeen(/^🍔 Tu as faim/), await page.evaluate(() => window.__toasts.slice(-3)));
  check('hungry gauge turns red', await page.evaluate(() => document.querySelector('#eco-needs .f').classList.contains('low')));
  await setNeeds(60, 22); await W(500);
  check('tired toast at 25 %', await toastSeen(/^⚡ Tu es fatigué/), await page.evaluate(() => window.__toasts.slice(-3)));

  // ---- le ventre vide : la santé baisse doucement jusqu'à 40 et ne remonte plus ; elle revient après avoir mangé
  await setHp(100); await setNeeds(0, 60);
  await page.evaluate(() => __fwEco.test.fast(8));
  check('starving toast', await toastSeen(/^🍔 Le ventre vide/, 15000), await page.evaluate(() => window.__toasts.slice(-3)));
  await until(() => __game.player.health < 90, null, 40000);
  const hs = await hp(), cap = (await needs()).cap;
  // (le jeu redonne de la santé à chaque image ; selon l'ordre des mises à jour, on peut la lire juste avant le plafond)
  check('starving: health goes down (capped)', hs < 92 && hs <= cap + 2.5 && cap >= 40, { hs, cap });
  await page.evaluate(() => { __game.player.health = 100; });
  await W(800);
  check('starving: healing does not go above the cap', (await hp()) <= (await needs()).cap + 2.5, { hp: await hp(), cap: (await needs()).cap });
  await setNeeds(50, null);
  await until(() => __fwEco.test.needs().cap > 99, null, 30000);
  await setHp(100); await W(800);
  check('after eating, health can go back up to 100', (await hp()) > 99, await hp());
  await page.evaluate(() => __fwEco.test.fast(1));

  // ---- à bout de forces : les paupières tombent un instant (sans flou), de temps en temps
  await clearToasts();
  await setNeeds(70, 0); await W(400);
  check('sleepy toast', await toastSeen(/^😴 Tu tombes de sommeil/, 12000), await page.evaluate(() => window.__toasts.slice(-3)));
  const b0 = (await needs()).blinks;
  await page.evaluate(() => __fwEco.test.blinkSoon());
  const blinked = await until(b0 => __fwEco.test.needs().blinks > b0, b0, 10000);
  check('micro-sleep: the eyelids close', blinked, await needs());
  const eyesCss = await page.evaluate(() => { const e = document.getElementById('eco-eyes'); if (!e) return null; const cs = getComputedStyle(e); return { filter: cs.filter, backdrop: cs.backdropFilter || cs.webkitBackdropFilter || 'none', pe: cs.pointerEvents }; });
  check('eyelids: no blur, no click blocking', !!eyesCss && eyesCss.filter === 'none' && (eyesCss.backdrop === 'none' || !eyesCss.backdrop) && eyesCss.pe === 'none', eyesCss);
  await setNeeds(70, 60);

  // ---- dormir : à l'hôtel (la forme revient à 100 %, on a deux fois moins faim en dormant)
  await setClock(22); await W(500);
  await setNeeds(60, 15);
  p = await go('hotel', 'desk');
  check('hotel room says ⚡ 100 %', !!p && p.items.some(t => /Chambre pour la nuit.*⚡ 100 %/.test(t)), p && p.items.slice(0, 3));
  await pick(/Chambre pour la nuit/);
  await until(() => !__fwEco.test.sleeping(), null, 20000); await W(500);
  n = await needs();
  check('a night at the hotel: energy 100, food −22.5 (9 h asleep)', near(n.energy, 100, 1) && near(n.food, 60 - 22.5, 1.5), n);
  check('woke up at 7:00', near(await clock(), 7, 0.2), await clock());

  // ---- chez soi : la sieste (⚡ +35), la douche (⚡ +8), le frigo (🍔 +50)
  await page.evaluate(() => __fwEco.test.setHome({ st: 'own', since: 0, fridge: 3 }));
  await setNeeds(40, 30);
  await go('residence', 'bed');
  await pick(/Faire une sieste/);
  await until(() => !__fwEco.test.sleeping(), null, 20000); await W(500);
  n = await needs();
  check('a nap: energy +35, food −5 (2 h asleep)', near(n.energy, 65, 1.2) && near(n.food, 35, 1.2), n);
  await go('residence', 'shower');
  await until(() => !__fwEco.test.sleeping(), null, 20000); await W(500);
  const n2 = await needs();
  check('a shower: energy +8 (−1,4 for the quarter hour)', near(n2.energy, n.energy + 8 - 1.4, 1.2), { before: n, after: n2 });
  await go('residence', 'fridge');
  await pick(/Manger un repas/); await W(400);
  n = await needs();
  check('a meal from the fridge: food +50', near(n.food, n2.food + 50, 1.2), { n2, n });
  await close();

  // ---- la sauvegarde : relu au rechargement
  await setNeeds(33, 44); await W(1800);
  const saved = await page.evaluate(() => __fwEco.test.savedNeeds());
  check('needs are saved', !!saved && near(saved.food, 33, 1) && near(saved.energy, 44, 1), saved);
  await page.reload();
  await start(page);
  n = await needs();
  check('needs restored after reload', near(n.food, 33, 1.5) && near(n.energy, 44, 1.5), n);
  check('gauges after reload', !!n.hud && n.hud.on && n.hud.f === Math.round(n.food), n.hud);
  // le téléphone peut lire les jauges
  const pub = await page.evaluate(() => __fwEco.needs);
  check('public needs getter', !!pub && near(pub.food, 33, 1.5) && near(pub.energy, 44, 1.5), pub);
  await page.close();
}

async function mobile(browser) {
  const { page } = await boot(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'mobile');
  const { W, layout, ov, needs, shot } = helpers(page);
  await W(1500);
  let lay = await layout(), n = await needs();
  check('mobile: gauges shown', !!n.hud && n.hud.on, n.hud);
  check('mobile: gauges next to the health bar, nothing overlaps', !!lay.needs && !ov(lay.needs, lay.map) && !ov(lay.needs, lay.health) && !ov(lay.needs, lay.weapon) && !ov(lay.needs, lay.keys) && lay.needs[2] <= lay.vw, lay);
  await shot('m_hud_portrait');
  await page.setViewportSize({ width: 844, height: 390 }); await W(1500);
  lay = await layout();
  check('mobile landscape: nothing overlaps', !!lay.needs && !ov(lay.needs, lay.map) && !ov(lay.needs, lay.health) && !ov(lay.needs, lay.weapon) && lay.needs[2] <= lay.vw, lay);
  await shot('m_hud_landscape');
  await page.close();
}

async function views(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'views');
  const { W, tp, shot, view, back, setNeeds, setClock, until } = helpers(page);
  const vends = await page.evaluate(() => __fwEco.test.vends());
  const look = async (i, dist, side, h, name) => {
    const v = vends[i], [x, z] = v.at, [nx, nz] = v.n;
    await tp(v.spot[0] + nx * 2.5, v.spot[1] + nz * 2.5); await W(2500);
    await view([x + nx * dist + nz * side, h, z + nz * dist - nx * side], [x, 1.0, z]);
    await W(2500); await shot(name);
  };
  await look(0, 3.0, 1.0, 1.55, 'v_hopital_pair');
  await look(0, 10, 5, 3.4, 'v_hopital_far');
  await look(2, 3.2, -0.9, 1.6, 'v_clinique_cafe');
  await look(5, 6, 3, 2.6, 'v_taxis_cafe');
  await look(8, 6.5, 3.5, 2.4, 'v_heliport_socle');
  await look(7, 4, 1.5, 1.8, 'v_aeroclub_snacks');
  await back();
  // le panneau d'une machine, les jauges basses (en rouge)
  await setNeeds(18, 22); await W(800);
  const v = vends[0];
  await tp(v.spot[0], v.spot[1]); await W(1500);
  await page.evaluate(() => __fwEco.test.vend(0)); await W(1200);
  await shot('v_panel_boissons');
  await page.evaluate(() => __fwEco.test.close()); await W(500);
  await shot('v_jauges_basses', { clip: { x: 0, y: 440, width: 520, height: 280 } });
  // les paupières qui tombent (au milieu du clignement)
  await setNeeds(60, 0); await W(600);
  await page.evaluate(() => { __fwEco.test.blinkSoon(); });
  await until(() => { const e = document.getElementById('eco-eyes'); return !!e && e.classList.contains('on'); }, null, 10000);
  await W(250);
  await shot('v_paupieres');
  await setNeeds(80, 85);
  // la nuit : les vitrines éclairées
  await setClock(22.5); await W(1500);
  await look(0, 3.4, 1.6, 1.55, 'v_nuit');
  await back();
  await page.close();
}
