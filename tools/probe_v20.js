// Test v20 : ton appartement 🏠 (Résidence Les Palmiers) : louer, acheter, la porte, le lit, le frigo, le coffre, le dressing, la télé, la douche, l’ordinateur, la place de parking, le loyer, la revente.
// Usage : node probe_v20.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v20a', PORT = +(process.argv[3] || 8895), MODE = process.argv[4] || 'all';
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
  // ---- l'appartement : le panneau ouvert, cliquer une ligne par son texte, les coordonnées du loft
  const panel = () => page.evaluate(() => __fwEco.state.panel);
  const pick = async re => {
    await until(src => { const p = __fwEco.state.panel, r = new RegExp(src); return !!p && p.items.some(t => r.test(t)); }, re.source, 8000);
    const i = await page.evaluate(src => { const p = __fwEco.state.panel, r = new RegExp(src); return p ? p.items.findIndex(t => r.test(t)) : -1; }, re.source);
    if (i < 0) return false;
    await page.evaluate(i => __fwEco.test.click(i), i); await W(200);
    return true;
  };
  const go = key => page.evaluate(k => __fwEco.test.go('residence', k), key);
  const close = () => page.evaluate(() => __fwEco.test.close());
  const amountOpen = () => until(() => { const p = __fwEco.state.panel; return !!p && p.amount; }, null, 8000);
  const amount = async v => { await amountOpen(); await page.evaluate(v => __fwEco.test.amount(v), v); await until(() => { const p = __fwEco.state.panel; return !!p && !p.amount && /coffre/.test(p.title); }, null, 8000); };
  const home = () => page.evaluate(() => __fwEco.test.home());
  const eco = () => page.evaluate(() => __fwEco.state);
  const hp = () => page.evaluate(() => Math.round(__game.player.health));
  const setHp = v => page.evaluate(v => { __game.player.health = v; __game.player.bleed = 0; }, v);
  const clock = () => page.evaluate(() => __fwOmega.state.clock);
  const toastSeen = (re, ms) => until(src => { const r = new RegExp(src); return window.__toasts.some(t => r.test(t)); }, re.source, ms || 12000);
  const LW = (u, w) => page.evaluate(([u, w]) => __fwEco.test.homeLocal(u, w), [u, w]);
  // la caméra de prise de vue (on la pose où on veut), puis on revient à celle du joueur
  const view = (p, t) => page.evaluate(([px, py, pz, tx, ty, tz]) => { const sc = __game.scene; if (!window.__mc) window.__mc = sc.activeCamera; if (!window.__vc) window.__vc = window.__mc.clone('vc'); const c = window.__vc; c.mode = 0; c.minZ = 0.05; c.maxZ = 3000; c.fov = 0.95; c.upVector = new __kitB.S(0, 1, 0); c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c; }, [p[0], p[1], p[2], t[0], t[1], t[2]]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });
  // vue en coordonnées du loft : (u le long de la façade, w vers l'intérieur, y la hauteur)
  const lview = async (u, w, y, tu, tw, ty) => { const a = await LW(u, w), b = await LW(tu, tw); await view([a[0], y, a[1]], [b[0], ty, b[1]]); };
  return { W, until, st, text, toasts, money, tp, tap, openApp, shot, panel, pick, go, close, amountOpen, amount, home, eco, hp, setHp, clock, toastSeen, LW, view, back, lview };
}

async function func(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'pc');
  const { W, until, text, toasts, tp, tap, openApp, shot, panel, pick, go, close, amountOpen, amount, home, eco, hp, setHp, clock, toastSeen, LW, lview, back } = helpers(page);
  await page.evaluate(() => __fwEco.test.set(2000, 500000));
  // le repère du loft (pour savoir si le joueur est dehors ou dedans)
  const fr = await page.evaluate(() => { const t = __fwEco.test, o = t.homeLocal(0, 0), a = t.homeLocal(1, 0), c = t.homeLocal(0, 1); return { o, eu: [a[0] - o[0], a[1] - o[1]], ew: [c[0] - o[0], c[1] - o[1]] }; });
  const where = () => page.evaluate(fr => { const p = __game.player.position, dx = p.x - fr.o[0], dz = p.z - fr.o[1]; return [Math.round((dx * fr.eu[0] + dz * fr.eu[1]) * 100) / 100, Math.round((dx * fr.ew[0] + dz * fr.ew[1]) * 100) / 100]; }, fr);
  const inYaw = Math.atan2(fr.ew[0], fr.ew[1]);
  // marcher vers la porte (touche Z/W tenue, caméra tournée vers l'entrée)
  const walkIn = async ms => {
    const a = await LW(5.65, -1.7);
    await tp(a[0], a[1]); await W(800);
    await page.evaluate(y => { window.__dmax = 0; __game.cam.yaw = y; window.__wk = setInterval(() => { __game.cam.yaw = y; const d = __fwEco.test.home().door; if (d && d.open > __dmax) __dmax = d.open; }, 30); __hold('KeyW', true); }, inYaw);
    const ok = await until(fr => { const p = __game.player.position, dx = p.x - fr.o[0], dz = p.z - fr.o[1]; return dx * fr.ew[0] + dz * fr.ew[1] > 1.6; }, fr, ms);
    await page.evaluate(() => { __hold('KeyW', false); clearInterval(window.__wk); });
    await W(300);
    return { ok, at: await where(), door: (await home()).door, max: await page.evaluate(() => window.__dmax) };
  };

  // ---- le loft existe, à louer, sa porte est fermée
  const pl = await page.evaluate(() => __fwEco.places.find(p => p.id === 'residence'));
  const keys = pl ? pl.spots.map(s => s.key).sort() : [];
  check('the Résidence Les Palmiers is in the city with its 9 places to use', pl && pl.kind === 'home' && ['agence', 'bed', 'fridge', 'parking', 'pc', 'safe', 'shower', 'tv', 'wardrobe'].every(k => keys.includes(k)), { name: pl && pl.name, keys });
  let h = await home();
  check('at the start the loft is free: door shut and solid, “À LOUER” banner up', h.st === '' && h.door && h.door.open === 0 && h.door.col && h.banner === true, h);
  const ban = await page.evaluate(fr => { const m = __game.scene.getMeshByName('ec_homeBannerM'); if (!m) return null; m.computeWorldMatrix(true); const d = m.getDirection(new __kitB.S(0, 0, -1)); return { dot: Math.round((d.x * fr.ew[0] + d.z * fr.ew[1]) * 100) / 100, y: Math.round(m.position.y * 100) / 100 }; }, fr);
  check('the banner faces the street', ban && ban.dot < -0.9, ban);

  // ---- pas chez toi : la porte reste fermée, on ne passe pas
  const w0 = await walkIn(7000);
  check('not your loft: walking into the door does not get you in', !w0.ok && w0.at[1] < 0.4 && w0.max === 0 && w0.door.col, w0);

  // ---- l'interphone : louer, acheter, visiter
  await toasts();
  let p = await go('agence');
  check('intercom: rent, buy or visit', p && p.items.some(t => /Louer le loft/.test(t) && /330/.test(t)) && p.items.some(t => /Acheter le loft/.test(t) && /385/.test(t)) && p.items.some(t => /Visiter/.test(t)), p);
  await shot('f_intercom');
  await close();
  const no = await go('bed');
  const tNo = await toastSeen(/Ce loft n’est pas à toi/, 4000);
  check('the bed, fridge, safe… refuse you while the loft is not yours', !no && tNo, no);

  // ---- la visite : la porte s'ouvre devant toi
  await go('agence'); await pick(/Visiter/);
  h = await home();
  const wv = await walkIn(25000);
  check('visit: the door opens and you can walk in', h.visit && wv.ok && wv.max >= 0.95, { visit: h.visit, wv });

  // ---- louer : 330 $ (110 $ + 220 $ de dépôt), la banderole disparaît, le téléphone le sait
  let e0 = await eco();
  await toasts();
  await go('agence'); await pick(/Louer le loft/);
  let e1 = await eco(); h = await home();
  const tRent = await toastSeen(/🔑 Bail signé/, 4000);
  check('renting costs 330 $ (first rent + 220 $ deposit)', (e0.cash + e0.bank) - (e1.cash + e1.bank) === 330 && h.st === 'rent' && h.dep === 220 && h.fridge === 3 && tRent, { paid: (e0.cash + e0.bank) - (e1.cash + e1.bank), h });
  check('the “À LOUER” banner comes down once it is rented', h.banner === false, h.banner);
  const gotMsg = await until(() => __fwPhone.test.msgs().some(m => m.from === 'residence' && /bail est signé/.test(m.text)), null, 8000);
  check('phone: a message from the residence (lease signed)', gotMsg, await page.evaluate(() => __fwPhone.test.msgs().filter(m => m.from === 'residence').map(m => m.text.slice(0, 80))));
  await openApp('papiers');
  const pap = await text();
  check('phone, Papiers: the lease is there (tenant, rent, safe, fridge)', /Logement/.test(pap) && /Locataire/.test(pap) && /110/.test(pap), pap.slice(0, 400));
  await shot('f_papiers');
  await openApp('plans'); await tap('[data-cat="home"]'); await W(250);
  const plt = await text();
  check('phone, Plans: a “Logement” category with the residence', /Résidence Les Palmiers/.test(plt), plt.slice(0, 200));
  await page.evaluate(() => __fwPhone.close());

  // ---- chez toi : la porte s'ouvre toute seule
  await tp(-110, -4);
  await until(() => { const d = __fwEco.test.home().door; return d && d.open === 0; }, null, 20000);
  h = await home();
  const shut = h.door.open === 0 && h.door.col;
  const w1 = await walkIn(25000);
  check('your loft: the door was shut while you were away, and opens in front of you', shut && w1.ok && w1.max >= 0.95, { shut, w1 });
  await lview(5.65, 4.5, 1.7, 5.65, -3, 1.3); await W(1500); await shot('f_door_from_inside'); await back();

  // ---- le lit : dormir jusqu'à 7 h, la santé au maximum, le loyer est prélevé à minuit
  // (le jeu relève l'heure chaque seconde : on lui laisse le temps de voir qu'il est 22 h)
  await page.evaluate(() => __fwOmega.test.setClock(22)); await W(6000);
  await setHp(40); await toasts();
  e0 = await eco();
  p = await go('bed');
  check('the bed: sleep until 7 or nap (free at home)', p && p.items.some(t => /Dormir jusqu’à 7 h/.test(t) && /gratuit/.test(t)) && p.items.some(t => /sieste/.test(t)), p);
  await pick(/Dormir jusqu’à 7 h/);
  const slept = await toastSeen(/Bien dormi chez toi/, 15000);
  const c1 = await clock(), hp1 = await hp();
  check('slept at home: 7 o’clock, full health', slept && c1 >= 6.9 && c1 < 8 && hp1 >= 99, { c1, hp1 });
  const rentT = await toastSeen(/🏠 Loyer du jour prélevé : −110/, 15000);
  e1 = await eco();
  check('midnight: the 110 $ rent is taken from the account', rentT && (e0.cash + e0.bank) - (e1.cash + e1.bank) === 110, { rentT, paid: (e0.cash + e0.bank) - (e1.cash + e1.bank) });
  const rentMsg = await until(() => __fwPhone.test.msgs().some(m => m.from === 'residence' && /Loyer du jour prélevé/.test(m.text)), null, 6000);
  const rentOp = await page.evaluate(() => __fwPhone.test.ops().filter(o => o.amt === -110).map(o => o.what));
  check('phone: the rent is in Messages and in the bank with its reason', rentMsg && rentOp.some(w => /loyer/i.test(w)), rentOp);

  // ---- le frigo, les courses
  await setHp(50);
  p = await go('fridge');
  check('the fridge: 3 meals to start with', p && /Ton frigo/.test(p.title) && p.items.some(t => /Manger un repas/.test(t) && /il en restera 2/.test(t)), p);
  await pick(/Manger un repas/); await W(300);
  h = await home(); const hp2 = await hp();
  check('eating a meal: +25 health, one meal less', h.fridge === 2 && hp2 >= 74 && hp2 <= 82, { fridge: h.fridge, hp2 });
  await close();
  e0 = await eco();
  const gro = await page.evaluate(() => {
    const g = __fwEco.places.find(q => q.id === 'epicerie-ouest');
    for (const s of g.spots) { const p = __fwEco.test.go(g.id, s.key); if (p && p.items.some(t => /Courses pour ton frigo/.test(t))) return { key: s.key, items: p.items.slice(0, 3) }; __fwEco.test.close(); }
    return null;
  });
  check('the grocery store sells “groceries for your fridge” to residents', !!gro, gro);
  if (gro) await pick(/Courses pour ton frigo/);
  h = await home(); e1 = await eco();
  check('groceries: 6 meals in the fridge for 46 $', h.fridge === 8 && (e0.cash + e0.bank) - (e1.cash + e1.bank) === 46, { fridge: h.fridge, paid: (e0.cash + e0.bank) - (e1.cash + e1.bank) });
  await close();

  // ---- l'ordinateur : courses livrées, banque, permis
  e0 = await eco();
  p = await go('pc');
  check('the computer: online groceries, home, bank, licence', p && ['Commander des courses', 'Ton logement', 'Ta banque', 'Ton permis'].every(k => p.items.some(t => t.includes(k))), p);
  await pick(/Commander des courses/);
  h = await home(); e1 = await eco();
  check('online groceries: delivered to the fridge (max 12 meals) for 52 $', h.fridge === 12 && (e0.cash + e0.bank) - (e1.cash + e1.bank) === 52, { fridge: h.fridge, paid: (e0.cash + e0.bank) - (e1.cash + e1.bank) });
  await close();

  // ---- le coffre-fort : déposer, reprendre, cacher le butin
  e0 = await eco();
  await go('safe'); await pick(/Déposer du liquide/);
  const am = await amountOpen();
  await amount(1000);
  h = await home(); e1 = await eco();
  check('safe: put 1 000 $ of cash away', am && h.safe === 1000 && e0.cash - e1.cash === 1000, { am, safe: h.safe, cash: [e0.cash, e1.cash] });
  await pick(/Prendre du liquide/);
  await amount(400);
  h = await home(); const e2 = await eco();
  check('safe: take 400 $ back', h.safe === 600 && e2.cash - e1.cash === 400, { safe: h.safe });
  await close();
  await page.evaluate(() => __fwEco.test.bag(5000));
  p = await go('safe');
  check('safe: with a loot bag, “hide the loot” comes first', p && /Cacher le butin/.test(p.items[0]), p && p.items[0]);
  await pick(/Cacher le butin/);
  h = await home(); const e3 = await eco();
  check('the loot is in the safe, the bag is empty', h.safe === 5600 && e3.bag === 0, { safe: h.safe, bag: e3.bag });
  await go('safe'); await shot('f_safe'); await close();

  // ---- le dressing, la télé, la douche
  await go('wardrobe'); await pick(/Changer de tenue/);
  const dress = await until(() => __game.menus.dressingOpen && !document.getElementById('dressing').hidden, null, 5000);
  check('the wardrobe opens the dressing room', dress, dress);
  await shot('f_dressing');
  await page.evaluate(() => __game.menus.closeDressing()); await W(300);
  p = await go('tv');
  const c2 = await clock();
  check('the TV: city news (Ville-Info), a film, the match', p && p.items.some(t => /Regarder un film/.test(t)) && p.items.some(t => /Regarder le match/.test(t)) && p.items.length >= 3, p);
  await shot('f_tv');
  await pick(/Regarder un film/);
  await toastSeen(/Bon film/, 12000);
  const c3 = await clock();
  const dh = (c3 - c2 + 24) % 24;
  check('watching a film: two hours pass', dh > 1.8 && dh < 2.4, { c2, c3, dh });
  await setHp(60);
  await go('shower');
  const sh = await toastSeen(/Une bonne douche chaude/, 12000);
  check('the shower: +5 health', sh && (await hp()) >= 64, await hp());

  // ---- la place de parking : acheter une voiture et la garer devant chez soi
  // (la Citadine ; après un achat, la concession se rouvre d'elle-même un instant plus tard : on attend, puis on la ferme)
  const car = await page.evaluate(() => {
    const v = __fwEco.test.vehicles().find(q => q.id === 'showroom:kia:0'); if (!v) return null;
    const p = __fwEco.test.dealer('showroom'); const i = p.items.findIndex(t => t.indexOf(v.name) >= 0 && t.indexOf('à toi') < 0);
    __fwEco.test.click(i); __fwEco.test.close();
    return { id: v.id, name: v.name, price: v.price, mine: __fwEco.test.cars().includes(v.id) };
  });
  await until(() => { const p = __fwEco.state.panel; return !!p && /Concession/.test(p.title); }, null, 5000);
  await close(); await W(300);
  check('bought a car at the dealership', car && car.mine, car);
  p = await go('parking');
  check('the parking spot lists your car', car && p && /place de parking/.test(p.title) && p.items.some(t => t.includes(car.name)), p);
  await toasts();
  if (car) await pick(new RegExp(car.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const pk = await toastSeen(/🅿️ .* sur ta place n°1/, 5000);
  await W(2500);
  const bay = await page.evaluate(id => { const b = __fwEco.test.bays()[0], v = __kitDbg.vehicles.find(q => q._fwId === id); if (!v) return null; const dy = Math.atan2(Math.sin(v.yaw - b.yaw), Math.cos(v.yaw - b.yaw)); return { d: Math.round(Math.hypot(v.position.x - b.x, v.position.z - b.z) * 100) / 100, yaw: Math.round(dy * 100) / 100, y: Math.round(v.position.y * 100) / 100 }; }, car && car.id);
  check('your car is parked in your bay, nose in, and stays there', pk && bay && bay.d < 0.6 && Math.abs(bay.yaw) < 0.2, Object.assign({ pk }, bay));
  await lview(-11.5, -5.5, 3.2, -3.6, 3.4, 0.4); await W(2500); await shot('f_parked'); await back();

  // ---- trois loyers impayés : le bail est résilié, le coffre rendu
  await page.evaluate(() => __fwEco.test.set(0, 0)); await toasts();
  await page.evaluate(() => __fwEco.test.newDay());
  const u1 = await toastSeen(/Loyer impayé \(1 sur 3\)/, 6000);
  await page.evaluate(() => { __fwEco.test.newDay(); __fwEco.test.newDay(); });
  const ev = await toastSeen(/Bail résilié pour loyers impayés/, 6000);
  h = await home(); const e4 = await eco();
  check('3 unpaid rents: the lease ends, the safe comes back to you', u1 && ev && h.st === '' && h.safe === 0 && e4.cash === 5600 && h.banner === true, { u1, ev, st: h.st, cash: e4.cash });
  const evMsg = await until(() => __fwPhone.test.msgs().some(m => m.from === 'residence' && /trois loyers impayés/.test(m.text)), null, 6000);
  check('phone: the eviction letter', evMsg, evMsg);

  // ---- acheter : plus de loyer ; tout est gardé ; revendre
  await page.evaluate(() => __fwEco.test.set(0, 500000)); await toasts();
  await go('agence'); await pick(/Acheter le loft/);
  h = await home(); let e5 = await eco();
  check('buying the loft: 385 000 $, you are the owner', h.st === 'own' && e5.bank === 115000 && await toastSeen(/Félicitations, tu es propriétaire/, 4000), { st: h.st, bank: e5.bank });
  await page.evaluate(() => __fwEco.test.newDay()); await W(2500);
  e5 = await eco();
  check('owner: no rent at midnight', e5.bank === 115000 && !(await page.evaluate(() => window.__toasts.some(t => /Loyer/.test(t)))), e5.bank);
  await page.evaluate(() => __fwEco.test.setHome({ safe: 1234, fridge: 5 }));
  await W(4000);
  await page.reload();
  await start(page);
  h = await home();
  check('after reloading: still the owner, safe and fridge kept, banner down', h.st === 'own' && h.safe === 1234 && h.fridge === 5 && h.banner === false, h);
  e5 = await eco();
  await go('agence'); await pick(/Revendre le loft/);
  await until(() => { const p = __fwEco.state.panel; return !!p && /Revendre le loft \?/.test(p.title); }, null, 8000);
  p = await panel();
  check('selling asks to confirm', p && /Revendre le loft \?/.test(p.title) && p.items.some(t => /Oui, revendre/.test(t)), p);
  await pick(/Oui, revendre/);
  h = await home(); const e6 = await eco();
  check('sold back: +346 500 $ on the account, the safe in your pocket, “À LOUER” again', h.st === '' && e6.bank - e5.bank === 346500 && e6.cash - e5.cash === 1234 && h.banner === true, { st: h.st, bank: e6.bank - e5.bank, cash: e6.cash - e5.cash });
  // recherché par la police : l'agence ne signe rien
  await page.evaluate(() => __fwEco.test.wanted(1)); await W(300);
  p = await go('agence');
  check('wanted by the police: the agency signs nothing', p && p.items.some(t => /Louer le loft/.test(t) && /La police te recherche/.test(t)), p);
  await close();
  await page.evaluate(() => __fwEco.test.clearWanted());
}

async function views(browser) {
  const { page } = await boot(browser, { viewport: { width: 1280, height: 720 } }, 'views');
  const { W, tp, shot, LW, lview, back } = helpers(page);
  // le joueur attend sur le trottoir d'en face (les pièces du loft restent chargées)
  const a = await LW(-8, -7); await tp(a[0], a[1]); await W(6000);
  // de jour : la façade, l'entrée, la banderole, le parking, les balcons
  await lview(9, -21, 1.8, 9, 0, 7.2); await W(2500); await shot('v_front');
  await lview(2.6, -6.2, 1.7, 5.65, 0, 1.7); await W(2000); await shot('v_door');
  await lview(3, -7.5, 3.6, 3, -1.36, 5.1); await W(2000); await shot('v_banner');
  await lview(-11.5, -5.5, 3.2, -3.6, 3.4, 0.4); await W(2000); await shot('v_parking');
  await lview(-13, -3.2, 7, 10, 0, 7.5); await W(2000); await shot('v_balconies');
  // dedans : le salon, la cuisine, la chambre, le bureau et le coffre, la salle de bains, l'entrée
  await lview(12.6, 0.9, 1.7, 2, 4.6, 0.9); await W(2500); await shot('v_living');
  await lview(5.2, 1.6, 1.7, 13.6, 4.6, 0.9); await W(2000); await shot('v_kitchen');
  await lview(7.6, 7.2, 1.8, 2.4, 10.6, 0.8); await W(2000); await shot('v_bedroom');
  await lview(10.2, 7.0, 1.7, 8.2, 11.2, 0.8); await W(2000); await shot('v_office');
  await lview(13.85, 8.9, 1.85, 10.6, 11.4, 0.7); await W(2000); await shot('v_bath');
  await lview(8, 9.5, 1.7, 5.65, -1, 1.3); await W(2000); await shot('v_entry');
  // la nuit
  await page.evaluate(() => __fwOmega.test.setClock(22)); await W(5000);
  await lview(9, -21, 1.8, 9, 0, 7.2); await W(2500); await shot('v_night_front');
  await lview(2.6, -6.2, 1.7, 5.65, 0, 1.7); await W(2000); await shot('v_night_door');
  await lview(12.6, 0.9, 1.7, 2, 4.6, 0.9); await W(2000); await shot('v_night_living');
  await back();
}
