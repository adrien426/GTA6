// Test de l'économie : bâtiments (vues), achats, distributeur, café, hôpital, braquages, amende, mort → hôpital, prêt de l'armée.
// Usage : node probe_eco.js <round> <port> [views|func|all]
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'eco1', PORT = +(process.argv[3] || 8825), MODE = process.argv[4] || 'all';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const R = {};
(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], warns = [];
  page.on('pageerror', e => { errs.push(String(e).slice(0, 400)); log('[pageerror]', String(e).slice(0, 400)); });
  page.on('console', m => { const t = m.text(); if (/eco|fusion: (eco|life)/i.test(t) || m.type() === 'error') { warns.push(m.type() + ': ' + t.slice(0, 300)); if (/eco/i.test(t)) log('[console]', m.type(), t.slice(0, 300)); } });
  await page.addInitScript(() => { window.open = () => null; try { if (!sessionStorage.getItem('ecoInit')) { localStorage.removeItem('fw-eco'); sessionStorage.setItem('ecoInit', '1'); } } catch (e) {} });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForTimeout(4000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  R.boot = await page.evaluate(() => ({ dc: __game.scene.meshes.filter(m => /^ec_/.test(m.name) && m.isEnabled() && m.isVisible).length, eco: !!window.__fwEco, places: __fwEco.places.length, state: __fwEco.state, hud: (document.getElementById('eco-money') || {}).textContent || null, meshes: __game.scene.meshes.filter(m => /^ec_/.test(m.name)).length, police: !!__game.police }));
  log('boot', JSON.stringify(R.boot));
  const tp = (x, z, y) => page.evaluate(([x, z, y]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, y == null ? 1.2 : y, z)); g.cc.setVelocity(S.Zero()); }, [x, z, y]);
  const st = () => page.evaluate(() => __fwEco.state);
  const shot = async (name) => { await page.screenshot({ path: OUT + name + '.png' }); };
  // une caméra libre pour les vues
  const view = (px, py, pz, tx, ty, tz) => page.evaluate(([px, py, pz, tx, ty, tz]) => {
    const sc = __game.scene;
    if (!window.__mc) window.__mc = sc.activeCamera;
    if (!window.__vc) window.__vc = window.__mc.clone('vc');
    const c = window.__vc; c.mode = 0; c.minZ = 0.1; c.maxZ = 3000; c.fov = 0.9; c.upVector = new __kitB.S(0, 1, 0);
    c.position.set(px, py, pz); c.setTarget(new __kitB.S(tx, ty, tz)); sc.activeCamera = c;
  }, [px, py, pz, tx, ty, tz]);
  const back = () => page.evaluate(() => { if (window.__mc) __game.scene.activeCamera = window.__mc; });

  if (MODE === 'views' || MODE === 'all') {
    const P = await page.evaluate(() => __fwEco.places);
    fs.writeFileSync(OUT + 'places.json', JSON.stringify(P, null, 1));
    // vue de dessus des quartiers
    const AREAS = [[0, 70, 80, 240, 0, 150], [-60, 70, 0, 160, 0, 115], [-300, -10, -150, 60, -220, 0], [0, -180, 110, -100, 50, -143]];
    for (const [i, a] of AREAS.entries()) {
      const [x0, z0, x1, z1, px, pz] = a;
      await tp(px, pz, 1.2);
      await page.waitForTimeout(3500);
      await page.evaluate(([x0, z0, x1, z1]) => {
        const sc = __game.scene;
        if (!window.__mc) window.__mc = sc.activeCamera;
        if (!window.__oc) window.__oc = window.__mc.clone('oc');
        const c = window.__oc, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = Math.max(x1 - x0, z1 - z0) / 2;
        c.mode = 1; c.orthoLeft = -h * 16 / 9; c.orthoRight = h * 16 / 9; c.orthoTop = h; c.orthoBottom = -h;
        c.minZ = 1; c.maxZ = 3000; c.position.set(cx, 400, cz);
        for (const m of sc.meshes) if (/^(fwClouds|fwStars|fwMoon|fwGlow|sky|skyBox|hdrSkyBox|BackgroundSkybox)/i.test(m.name) || m.infiniteDistance) m.isVisible = false;
        c.upVector = new __kitB.S(0, 0, 1); c.setTarget(new __kitB.S(cx, 0, cz + 0.001)); sc.activeCamera = c; sc.fogEnabled = false;
      }, a);
      await page.waitForTimeout(2000);
      await shot('top' + i);
      await page.evaluate(() => { const sc = __game.scene; sc.fogEnabled = true; for (const m of sc.meshes) if (/^(fwClouds|fwStars|fwMoon|fwGlow|sky|skyBox|hdrSkyBox|BackgroundSkybox)/i.test(m.name) || m.infiniteDistance) m.isVisible = true; });
    }
    // façades vues de la rue, puis l'intérieur
    const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
    for (const b of P.filter(q => q.kind !== 'atm' && (!ONLY || ONLY.test(q.id)))) {
      const [x0, z0, x1, z1] = b.r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, side = b.door;
      const dirs = { w: [-1, 0], e: [1, 0], s: [0, -1], n: [0, 1] }, d = dirs[side];
      const fx = side === 'w' ? x0 : side === 'e' ? x1 : cx, fz = side === 's' ? z0 : side === 'n' ? z1 : cz;
      // le milieu de la rue devant la porte (avenue x = 0, grande route z = 0, rue de Palm Key z = −143,5)
      const road = side === 'w' || side === 'e' ? [0, cz] : z0 > 0 ? [cx, 0] : [cx, -143.5];
      const along = side === 'w' || side === 'e' ? [0, 1] : [1, 0], off = Math.max(x1 - x0, z1 - z0) * 0.45 + 6;
      await tp(road[0], road[1], 1.2);
      await page.waitForTimeout(2500);
      await view(road[0] - along[0] * off, 2.6, road[1] - along[1] * off, cx, 4.2, cz);
      await page.waitForTimeout(1200);
      await shot('ext_' + b.id);
      // intérieur : depuis l'entrée vers le fond
      const fy = b.id === 'banque-centrale' ? 0.75 : 0.15;
      await view(fx - d[0] * 1.0, fy + 1.65, fz - d[1] * 1.0, cx, fy + 1.4, cz);
      await page.waitForTimeout(900);
      await shot('int_' + b.id);
      log('view', b.id);
    }
    // la salle forte de la Banque Centrale
    await back();
  }

  if (MODE === 'func' || MODE === 'all') {
    await back();
    const T = {};
    await page.evaluate(() => __fwEco.test.fast(8));          // le jeu tourne au ralenti sans carte graphique : on accélère les minuteries de l'argent
    // 1. armes : achat à la roue de l'armurerie (prix déduit), munitions, déjà plein
    T.w0 = await st();
    T.buy = await page.evaluate(() => {
      const D = __game.menus, W = window.__weapons, g = __game.player, i = W.findIndex(w => w.id === 'smg');
      g.owned.delete('smg');
      D.openWheel(true);
      const card = document.querySelector('.w-card[data-w="' + i + '"] small');
      const label = card ? card.textContent : null;
      const c0 = __fwEco.state.cash + __fwEco.state.bank;
      D.pick(i);
      const c1 = __fwEco.state.cash + __fwEco.state.bank, has = g.owned.has('smg');
      D.pick(i);                                 // munitions pleines : rien à payer
      const c2 = __fwEco.state.cash + __fwEco.state.bank;
      const title = document.getElementById('w-title').textContent;
      D.closeWheel();
      return { label, paid: c0 - c1, has, again: c1 - c2, title };
    });
    log('buy', JSON.stringify(T.buy));
    // 2. pas assez d'argent : refusé
    T.poor = await page.evaluate(() => {
      const D = __game.menus, W = window.__weapons, g = __game.player, i = W.findIndex(w => w.id === 'minigun');
      g.owned.delete('minigun'); __fwEco.test.set(100, 100);
      D.openWheel(true); D.pick(i); const has = g.owned.has('minigun'), title = document.getElementById('w-title').textContent; D.closeWheel();
      __fwEco.test.set(5000, 25000);
      return { has, title, s: __fwEco.state.cash };
    });
    log('poor', JSON.stringify(T.poor));
    // 3. distributeur de rue : retrait de 1 000 $
    const atm = (await page.evaluate(() => __fwEco.places)).find(p => p.id === 'atm0');
    await tp(atm.spots[0].at[0], atm.spots[0].at[1], 1.2);
    await page.waitForTimeout(1500);
    T.atmSpot = await page.evaluate(([x, z]) => { const m = __fw.at(x, z); return m ? m.label : null; }, atm.spots[0].at);
    T.atm = await page.evaluate(async () => {
      const a = __fwEco.state;
      __fwEco.test.go('atm0', 'atm');
      const p0 = __fwEco.state.panel;
      __fwEco.test.click(0);
      await new Promise(r => setTimeout(r, 120));
      const p1 = __fwEco.state.panel;
      __fwEco.test.amount(1000);
      await new Promise(r => setTimeout(r, 120));
      const b = __fwEco.state; __fwEco.test.close();
      return { p0: p0 && p0.title, p1: p1 && p1.amount, cash: b.cash - a.cash, bank: b.bank - a.bank };
    });
    log('atm', JSON.stringify(T.atm), 'spot', T.atmSpot);
    await shot('f_atm');
    // 4. café : un cappuccino rend de la santé
    const cafe = (await page.evaluate(() => __fwEco.places)).find(p => p.id === 'cafe-avenue');
    await page.evaluate(() => __fwEco.test.tp('cafe-avenue', 'counter'));
    await page.waitForTimeout(2500);
    T.hint = await page.evaluate(() => { const els = [...document.querySelectorAll('#hud *')].filter(e => /F : /.test(e.textContent) && e.children.length === 0); return els.map(e => e.textContent).slice(0, 3); });
    T.cafe = await page.evaluate(() => {
      const g = __game.player; g.health = 50;
      const a = __fwEco.state; __fwEco.test.go('cafe-avenue', 'counter');
      const items = __fwEco.state.panel.items;
      __fwEco.test.click(1);
      const b = __fwEco.state, h = g.health; __fwEco.test.close();
      return { items: items.length, first: items[0], paid: a.cash - b.cash, health: Math.round(h) };
    });
    log('cafe', JSON.stringify(T.cafe), 'hint', JSON.stringify(T.hint));
    await page.evaluate(() => __fwEco.test.go('cafe-avenue', 'counter'));
    await page.waitForTimeout(500);
    await shot('f_cafe_panel');
    await page.evaluate(() => __fwEco.test.close());
    // 5. hôpital : soins complets
    await page.evaluate(() => __fwEco.test.tp('hopital', 'desk'));
    await page.waitForTimeout(2500);
    T.hosp = await page.evaluate(() => {
      const g = __game.player; g.health = 40;
      const a = __fwEco.state; __fwEco.test.go('hopital', 'desk');
      __fwEco.test.click(0);
      const b = __fwEco.state; __fwEco.test.close();
      return { paid: a.cash + a.bank - b.cash - b.bank, health: Math.round(g.health) };
    });
    log('hosp', JSON.stringify(T.hosp));
    await shot('f_hosp');
    // 6. braquage de la caisse d'une épicerie (arme en main)
    await page.evaluate(() => { const g = __game.player, W = window.__weapons; g.giveWeapon('pistol'); g.selectWeapon(W.findIndex(w => w.id === 'pistol')); });
    await page.evaluate(() => __fwEco.test.tp('epicerie-avenue', 'till'));
    await page.waitForTimeout(1500);
    T.rob0 = await page.evaluate(() => { __fwEco.test.go('epicerie-avenue', 'till'); const it = __fwEco.state.panel.items; const n = it.length; __fwEco.test.click(n - 1); return { last: it[n - 1], job: __fwEco.state.job, w: __fwEco.state.wanted }; });
    await page.waitForTimeout(7000);
    T.rob1 = await page.evaluate(() => __fwEco.state);
    log('rob', JSON.stringify(T.rob0), 'bag', T.rob1.bag, 'wanted', T.rob1.wanted, 'job', T.rob1.job);
    await shot('f_rob');
    // la police : on efface les étoiles, on s'éloigne → le butin devient du liquide
    await page.evaluate(() => __game.police.set(0));
    await tp(0, 60, 1.2);
    await page.waitForTimeout(2500);
    T.rob2 = await page.evaluate(() => __fwEco.state);
    log('rob2 cash', T.rob1.cash, '→', T.rob2.cash, 'bag', T.rob2.bag);
    // 7. braquage de la Banque Centrale : perçage, sac, étoiles
    await page.evaluate(() => __fwEco.test.tp('banque-centrale', 'vault'));
    await page.waitForTimeout(2500);
    await shot('f_vault_closed');
    T.h0 = await page.evaluate(() => { __fwEco.test.go('banque-centrale', 'vault'); const p = __fwEco.state.panel; __fwEco.test.click(0); return { p, s: __fwEco.state }; });
    log('heist start', JSON.stringify(T.h0.p), JSON.stringify(T.h0.s.heists));
    await page.waitForTimeout(13000);
    T.h1 = await page.evaluate(() => __fwEco.state);
    log('after drill', JSON.stringify(T.h1.heists), 'wanted', T.h1.wanted);
    await page.waitForTimeout(3000);
    await shot('f_vault_open');
    await page.evaluate(() => __fwEco.test.tp('banque-centrale', 'loot'));
    await page.waitForTimeout(1500);
    T.h2 = await page.evaluate(async () => {
      __fwEco.test.go('banque-centrale', 'loot');
      const p = __fwEco.state.panel;
      __fwEco.test.amount(4000000);
      return { p, s: __fwEco.state };
    });
    log('loot panel', JSON.stringify(T.h2.p), 'job', T.h2.s.job);
    await page.waitForTimeout(8000);
    T.h3 = await page.evaluate(() => __fwEco.state);
    log('bag', T.h3.bag, 'vault', T.h3.vault.centrale, 'wanted', T.h3.wanted, 'job', T.h3.job);
    await shot('f_loot');
    // 8. arrêté : amende et butin saisi
    T.arrest = await page.evaluate(async () => {
      const a = __fwEco.state; __game.police.set(3);
      await new Promise(r => setTimeout(r, 300));
      __game.police.arrest();
      await new Promise(r => setTimeout(r, 300));
      const b = __fwEco.state;
      return { paid: a.cash + a.bank - b.cash - b.bank, bagBefore: a.bag, bagAfter: b.bag, wanted: b.wanted };
    });
    log('arrest', JSON.stringify(T.arrest));
    await page.waitForTimeout(14000);
    // 9. mort → réveil à l'hôpital le plus proche, facture
    await tp(-200, 40, 1.2);
    await page.waitForTimeout(1500);
    T.d0 = await page.evaluate(() => { const a = __fwEco.state; __game.player.crashHurt(1000); return { a, alive: __game.player.alive }; });
    await page.waitForTimeout(42000);
    T.d1 = await page.evaluate(() => { const g = __game.player, p = g.position || g.cc.getPosition(); return { alive: g.alive, at: [Math.round(p.x), Math.round(p.z)], s: __fwEco.state }; });
    log('death', JSON.stringify({ alive0: T.d0.alive, alive: T.d1.alive, at: T.d1.at, paid: T.d0.a.cash + T.d0.a.bank - T.d1.s.cash - T.d1.s.bank }));
    // 10. prêt de l'armée rendu en quittant la base
    await tp(700, 60, 1.2);
    await page.waitForTimeout(2500);
    T.loan = await page.evaluate(() => { const g = __game.player; g.owned.delete('sniper2'); __fwEco.loan('sniper2'); g.giveWeapon('sniper2'); return { has: g.owned.has('sniper2'), loan: __fwEco.state.loan }; });
    await tp(0, 60, 1.2);
    await page.waitForTimeout(2500);
    T.loan2 = await page.evaluate(() => ({ has: __game.player.owned.has('sniper2'), loan: __fwEco.state.loan }));
    log('loan', JSON.stringify(T.loan), '→', JSON.stringify(T.loan2));
    // 11. garage
    T.repair = await page.evaluate(() => { const a = __fwEco.state; const ok = __fwEco.payRepair({ damage: 0.5 }); const b = __fwEco.state; return { ok, paid: a.cash + a.bank - b.cash - b.bank }; });
    log('repair', JSON.stringify(T.repair));
    T.end = await st();
    T.hud = await page.evaluate(() => (document.getElementById('eco-money') || {}).textContent || null);
    await shot('f_hud');
    R.func = T;
  }
  R.errs = errs; R.warns = warns.slice(0, 40);
  fs.writeFileSync(OUT + 'result.json', JSON.stringify(R, null, 1));
  log('done errs', errs.length, 'warns', warns.length);
  await browser.close(); srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
