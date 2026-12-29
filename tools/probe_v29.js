// Test v29 : la salle d'arcade Néon Arcade, sur la grande route de l'ouest (côté sud, entre la pharmacie et la station).
// - une borne pour chaque jeu du monde (Scarabolide en borne Deluxe à deux sièges) : 1 jeton, le jeu d'origine s'ouvre ;
// - nos 9 jeux d'arcade (hockey sur table, pince à peluches, basket, course, tir spatial, casse-briques, tape-taupe,
//   frappe-fort, piste à boules) : chacun tourne 3 minutes avec des touches au hasard, sans erreur, et finit par donner
//   des tickets ;
// - le changeur de jetons, le comptoir des lots (tickets -> cadeaux), le snack, le photomaton, des joueurs aux machines.
// Usage : node probe_v29.js <round> <port> [phone=off] [only=phone]
const fs = require('fs');
const { chromium, devices } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'v29a', PORT = +(process.argv[3] || 9020);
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
    if (/fusion arcade :/.test(t)) log('[arcade]', t.slice(0, 200));
  });
}
async function boot(page, qs) {
  await page.addInitScript(() => { window.open = () => null; try { localStorage.removeItem('fw-arcade'); } catch (e) {} });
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
  const ar = () => page.evaluate(() => __fwArcade.test.state());
  return { W, until, shot, place, viewL, back, tp, tpXZ, pop, money, panel, spotAt, ar };
}

// chaque jeu tourne tout seul (touches et doigt au hasard) sur un canevas à part : pas d'erreur, une fin, des tickets
async function gamesSolo(page) {
  return page.evaluate(() => {
    const AG = window.__fwArcadeGames, out = [];
    const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'PadA', 'PadB', 'PadLeft', 'PadRight', 'KeyA', 'KeyD', 'Digit1', 'Digit5', 'Digit9'];
    let seed = 1; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // (les jeux annoncent la fin après une courte pause : setTimeout suit ici le temps du jeu, pas l'horloge)
    const realST = window.setTimeout; let vt = 0; const Q = [];
    window.setTimeout = (fn, ms) => { Q.push({ at: vt + (ms || 0) / 1000, fn }); return 0; };
    try {
    for (const g of AG.list) {
      Q.length = 0; vt = 0;
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 480; const c = cv.getContext('2d');
      const keys = new Set(), hits = new Set(), ptr = { x: 320, y: 240, down: false, hit: false, up: false, on: false };
      let over = null, err = null, steps = 0, frame = null;
      const api = { W: 640, H: 480, touch: false, plays: 0, best: 0, key: k => keys.has(k), hit: k => hits.has(k), get ptr() { return ptr; }, snd: () => {}, over: (s, t, lot, line) => { if (!over) over = { s, t, lot: lot || null, line: line || '', at: +(steps / 60).toFixed(1) }; } };
      let inst = null;
      try { inst = g.make(api); } catch (e) { err = 'make: ' + e; }
      const t0 = performance.now();
      while (inst && !over && !err && steps < 60 * 200) {
        hits.clear(); ptr.hit = false; ptr.up = false;
        if (steps % 9 === 0) { const k = KEYS[(R() * KEYS.length) | 0]; if (keys.has(k)) keys.delete(k); else { keys.add(k); hits.add(k); } }
        if (steps % 23 === 0) { if (ptr.down) { ptr.down = false; ptr.up = true; } else if (R() < 0.6) { ptr.x = R() * 640; ptr.y = 120 + R() * 340; ptr.down = true; ptr.hit = true; ptr.on = true; } }
        if (ptr.down && steps % 3 === 0) { ptr.x += (R() - 0.5) * 60; ptr.y -= R() * 30; }
        try { inst.step(1 / 60); if (steps % 20 === 0) inst.draw(c); } catch (e) { err = 'step: ' + (e && e.stack || e).toString().slice(0, 300); }
        steps++; vt = steps / 60;
        for (let i = 0; i < Q.length; i++) if (Q[i].at <= vt) { const f = Q.splice(i--, 1)[0].fn; try { f(); } catch (e) { err = 'timeout: ' + e; } }
        if (steps === 60 * 6) frame = cv.toDataURL('image/png');
        if (performance.now() - t0 > 20000) { err = err || 'trop lent'; break; }
      }
      try { if (inst) inst.draw(c); } catch (e) { err = err || 'draw: ' + e; }
      out.push({ id: g.id, name: g.name, cost: g.cost, over, err, secs: +(steps / 60).toFixed(1), frame, end: cv.toDataURL('image/png') });
    }
    } finally { window.setTimeout = realST; }
    return out;
  });
}

async function run(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const { W, until, shot, place, viewL, back, tp, tpXZ, pop, money, panel, spotAt, ar } = helpers(page);

  // --- la salle est sur la carte, avec toutes les bornes
  const pa = await place('arcade');
  const mach = await page.evaluate(() => __fwArcade.test.machines());
  const worlds = await page.evaluate(() => (window.FUSION_WORLDS || []).filter(g => g.url && !g.external).map(g => 'w-' + g.id));
  const ours = await page.evaluate(() => __fwArcadeGames.list.map(g => g.id));
  const have = new Set(mach.map(m => m.game));
  check('Néon Arcade is on the map, with a cabinet for every game of the world and for each of our 9 arcade games', pa && pa.spots.length > 20 && worlds.every(id => have.has(id)) && ours.length === 9 && ours.every(id => have.has(id)),
    { spots: pa && pa.spots.length, machines: mach.length, missing: worlds.concat(ours).filter(id => !have.has(id)) });
  check('Scarabolide has its own Deluxe cabinet (two seats)', mach.some(m => m.type === 'deluxe' && m.game === 'w-scarabolide' && m.spot), mach.filter(m => m.type === 'deluxe'));

  // --- les 9 jeux tournent tout seuls, sans erreur, et se terminent
  const solo = await gamesSolo(page);
  for (const r of solo) {
    if (r.frame) fs.writeFileSync(OUT + 'g_' + r.id + '.png', Buffer.from(r.frame.split(',')[1], 'base64'));
    if (r.end) fs.writeFileSync(OUT + 'g_' + r.id + '_fin.png', Buffer.from(r.end.split(',')[1], 'base64'));
    const endless = r.id === 'orbite' || r.id === 'briques' || r.id === 'rallye' || r.id === 'hockey';     // (ils peuvent durer plus de 200 s si l'on survit)
    check('game ' + r.id + ' (' + r.name + ') runs ' + r.secs + ' s with random keys, no error' + (endless ? '' : ', and ends with tickets'), !r.err && (endless || (r.over && r.over.t >= 0)), { err: r.err, over: r.over, secs: r.secs });
  }

  // --- dedans : le monde de la salle s'allume quand on arrive
  await tp('arcade', 'ar-change'); await W(9000);
  await until(() => __fwArcade.test.state().near, null, 30000);
  await until(() => (__fwLife.pops.find(p => p.id === 'arcade') || {}).state === 'on', null, 90000);
  await W(5000);
  const st = await ar(), pp = await pop('arcade');
  check('inside: the hall is drawn, the cabinet screens are live, players stand at the machines', st.near && st.meshes > 30 && st.scr >= 18 && pp.state === 'on' && pp.n >= 7, { st, pop: pp });
  const views = [
    ['01_arcade_entree', [8, 2.3, 1.0], [8, 1.2, 14]],
    ['02_arcade_bornes', [7.0, 1.9, 4.6], [0.8, 1.3, 11.5]],
    ['03_arcade_scarabolide', [8, 1.9, 10.0], [8, 1.5, 15.4]],
    ['04_arcade_hockey', [3.6, 2.3, 5.4], [6.4, 0.8, 8.6]],
    ['05_arcade_pinces', [3.6, 1.8, 4.6], [3.6, 1.3, 1.2]],
    ['06_arcade_fond', [8, 2.4, 18.5], [3.8, 1.2, 27.5]],
    ['07_arcade_lots', [8.0, 2.0, 6.2], [13.5, 1.3, 2.4]],
    ['08_arcade_droite', [9.6, 2.1, 8.4], [15, 1.2, 14.2]],
    ['09_arcade_snack', [9.6, 2.0, 18.0], [14.6, 1.3, 22.6]],
  ];
  for (const [n, e, t] of views) { await viewL('arcade', e, t); await W(2600); await shot(n); }
  await viewL('arcade', [8, 3.0, -15], [8, 3.6, 4]); await W(2500); await shot('10_arcade_facade');
  await page.evaluate(() => __fwOmega.test.setClock(22.2)); await W(3500); await shot('11_arcade_facade_nuit');
  await viewL('arcade', [-9, 2.6, 6], [0, 2.4, 11.5]); await W(2500); await shot('12_arcade_fresque');
  await page.evaluate(() => __fwOmega.test.setClock(12.5));
  await back();

  // --- le changeur : 10 jetons pour 10 $
  await tp('arcade', 'ar-change'); await W(1500);
  const lc = await spotAt(), m0 = await money();
  await page.keyboard.press('KeyF'); await until(() => __fwEco.panel.isOpen, null, 8000);
  const pc = await panel();
  await page.keyboard.press('Digit1'); await W(1200);
  const m1 = await money(), s1 = await ar();
  check('the token changer: F opens it, 10 tokens for 10 $', /Changeur/.test(lc || '') && /10 jetons/.test(pc || '') && m0 - m1 === 10 && s1.tokens === 10, { label: lc, paid: m0 - m1, tokens: s1.tokens });

  // --- une borne d'un jeu du monde : Scarabolide Deluxe (1 jeton, le jeu d'origine s'ouvre)
  const dl = mach.find(m => m.type === 'deluxe');
  await tp('arcade', dl.spot); await W(1500);
  const ld = await spotAt();
  await page.keyboard.press('KeyF');
  const kitOn = await until(() => window.__kit && __kit.isOpen() && /scarabolide/i.test(document.getElementById('minigame-frame').src), null, 10000);
  const s2 = await ar();
  check('the Scarabolide Deluxe cabinet: 1 token, the real Scarabolide opens', /Scarabolide/.test(ld || '') && kitOn && s2.tokens === 9, { label: ld, kitOn, tokens: s2.tokens });
  await W(4000); await shot('13_borne_scarabolide');
  await page.evaluate(() => __kit.close()); await W(1500);

  // --- une borne d'un de nos jeux : le hockey sur table (l'écran de la borne, jouer, la fin, les tickets)
  const hk = mach.find(m => m.game === 'hockey' && !m.npc);
  await tp('arcade', hk.spot); await W(1500);
  const lh = await spotAt();
  await page.keyboard.press('KeyF');
  const opened = await until(() => __fwArcade.test.state().state === 'attract', null, 8000);
  await W(800); await shot('14_hockey_accueil');
  await page.keyboard.press('Enter');
  const playing = await until(() => __fwArcade.test.state().state === 'play', null, 8000);
  const s3 = await ar();
  await page.keyboard.down('ArrowRight'); await W(2500); await page.keyboard.up('ArrowRight'); await W(2500);
  await shot('15_hockey_partie');
  await page.evaluate(() => __fwArcade.test.over(5, 8)); await W(1200);
  const s4 = await ar();
  await shot('16_hockey_fin');
  check('the air-hockey table: F opens the cabinet screen, Enter plays (1 token), the end gives tickets', /Palet Turbo/.test(lh || '') && opened && playing && s3.tokens === 8 && s4.state === 'over' && s4.tickets === 8, { label: lh, opened, playing, tokens: s3.tokens, tickets: s4.tickets });
  // Échap : on quitte la borne, sans le menu pause
  await page.keyboard.press('Escape'); await W(1200);
  const s5 = await ar(), pz = await page.evaluate(() => !document.getElementById('pause').hidden);
  check('Escape leaves the cabinet (no pause menu), the city controls come back', !s5.on && !pz && !(await page.evaluate(() => document.body.classList.contains('ar-on'))), { on: s5.on, pause: pz });

  // --- les autres bornes s'ouvrent toutes (l'écran d'accueil de chaque jeu)
  const opens = [];
  for (const id of ours) {
    await page.evaluate(id => __fwArcade.test.open(id), id); await W(600);
    const s = await ar(); opens.push([id, s.on && s.state === 'attract' && (s.att || '').length > 20]);
    if (id === 'pince' || id === 'rallye' || id === 'basket') { await page.evaluate(() => __fwArcade.test.start()); await W(3500); await shot('17_borne_' + id); }
    await page.evaluate(() => __fwArcade.close()); await W(300);
  }
  check('every one of our arcade games opens on its cabinet screen', opens.every(o => o[1]), opens);

  // --- le comptoir des lots : des tickets contre une peluche
  await page.evaluate(() => __fwArcade.test.give(0, 100));
  await tp('arcade', 'ar-lots'); await W(1500);
  const ll = await spotAt();
  await page.keyboard.press('KeyF'); await until(() => __fwEco.panel.isOpen, null, 8000);
  const pl = await panel();
  await shot('18_lots_panneau');
  await page.keyboard.press('Digit5'); await W(1200);
  const s6 = await ar();
  check('the prize counter: 80 tickets for a small plush, the plush is yours', /lots/i.test(ll || '') && /Petite peluche/.test(pl || '') && s6.tickets === 108 - 80 && s6.prizes['Petite peluche'] === 1, { label: ll, tickets: s6.tickets, prizes: s6.prizes });
  if (await page.evaluate(() => __fwEco.panel.isOpen)) await page.keyboard.press('Escape');

  // --- le snack : un hot-dog
  await page.evaluate(() => __fwEco.test.setNeeds(30, 60));
  await tp('arcade', 'ar-snack'); await W(1500);
  const ls = await spotAt(), ms0 = await money();
  await page.keyboard.press('KeyF'); await until(() => __fwEco.panel.isOpen, null, 8000);
  await page.keyboard.press('Digit4'); await W(1200);
  const ms1 = await money(), nd = await page.evaluate(() => __fwEco.test.needs());
  check('the snack: a hot-dog for 5 $, hunger goes down', /Snack/.test(ls || '') && ms0 - ms1 === 5 && nd.food > 30 + 15, { label: ls, paid: ms0 - ms1, food: nd.food });
  if (await page.evaluate(() => __fwEco.panel.isOpen)) await page.keyboard.press('Escape');

  // --- le photomaton
  await tp('arcade', 'ar-photo'); await W(1500);
  const lp = await spotAt(), mp0 = await money();
  await page.keyboard.press('KeyF'); await W(9000);
  const mp1 = await money(), s7 = await ar();
  check('the photo booth: 5 $, four flashes, a strip of 4 photos', /Photomaton/.test(lp || '') && mp0 - mp1 === 5 && s7.prizes['Bande de 4 photos'] === 1, { label: lp, paid: mp0 - mp1, prizes: s7.prizes });

  // --- de loin, la salle se cache (machines et joueurs), la façade et l'enseigne restent
  await tpXZ(-130, 4); await W(6000);
  const far = await ar();
  const ppl = await page.evaluate(() => (__fwArcade.test.people() || []).filter(p => !p.benched || p.on).length);
  check('far away the hall hides its machines and players (the facade stays)', !far.near && ppl === 0 && far.out > 5, { near: far.near, shown: ppl, out: far.out });
  await ctx.close();
}

// --- sur téléphone : la borne, les boutons tactiles, quitter
async function runPhone(browser) {
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const page = await ctx.newPage();
  listen(page);
  await boot(page, '&traffic=off');
  const { W, until, shot, tp, ar } = helpers(page);
  await tp('arcade', 'ar-change'); await W(8000);
  await page.evaluate(() => __fwArcade.test.give(5, 0));
  await page.evaluate(() => __fwArcade.test.open('briques')); await W(1000);
  await page.evaluate(() => __fwArcade.test.start()); await W(1500);
  const geo = await page.evaluate(() => {
    const el = document.getElementById('ar-ui'), scr = el.querySelector('.scr').getBoundingClientRect(), pads = [...el.querySelectorAll('.pad:not([hidden]) button')].filter(b => b.style.visibility !== 'hidden').map(b => b.getBoundingClientRect());
    return { vw: innerWidth, vh: innerHeight, scr: [scr.left, scr.top, scr.right, scr.bottom].map(Math.round), pads: pads.length, padMin: Math.min(...pads.map(r => r.width)), padIn: pads.every(r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight), touch: getComputedStyle(document.getElementById('touch')).display };
  });
  // un doigt sur le bouton ▶ : la raquette part à droite
  const pad = await page.evaluate(() => { const b = document.querySelector('#ar-ui .pad button[data-k="right"]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await page.touchscreen.tap(pad[0], pad[1]);
  await W(2500); await shot('20_phone_borne');
  check('phone: the cabinet screen fits, the touch buttons show (big enough), the city controls are hidden', geo.scr[0] >= 0 && geo.scr[2] <= geo.vw && geo.scr[3] <= geo.vh && geo.pads >= 3 && geo.padMin >= 44 && geo.padIn && geo.touch === 'none', geo);
  const xb = await page.evaluate(() => { const b = document.querySelector('#ar-ui .top .x').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await page.touchscreen.tap(xb[0], xb[1]); await W(1000);
  const s = await ar();
  check('phone: « ✕ Quitter » closes the cabinet', !s.on, { on: s.on });
  await ctx.close();
}
