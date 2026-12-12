// Test réseau fragile : des fichiers du jeu qui n'arrivent pas (coupure, serveur occupé) ne doivent plus bloquer le chargement.
// Usage : node probe_net.js <round> <port>
//  A : coupures et erreurs 503 passagères -> le jeu se charge quand même (nouveaux essais)
//  B : un fichier qui n'arrive jamais pendant le premier chargement -> la page se recharge seule, puis le jeu se charge
//  C : un fichier qui n'arrive jamais -> après le rechargement automatique, le bouton « Recharger » s'affiche
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'net1', PORT = +(process.argv[3] || 8880);
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const fails = [];
const check = (name, ok, info) => { log((ok ? 'OK   ' : 'FAIL ') + name, info === undefined ? '' : JSON.stringify(info)); if (!ok) fails.push(name); };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function run(browser, name, rules) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });   // stockage de session neuf
  const page = await ctx.newPage();
  const hits = {}, errs = [], navs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  page.on('framenavigated', f => { if (f === page.mainFrame()) navs.push(f.url()); });
  await page.route('**/*', async route => {
    const u = route.request().url();
    for (const r of rules) {
      if (!u.includes(r.match)) continue;
      const n = hits[r.match] = (hits[r.match] || 0) + 1;
      if (n <= r.times) return r.status ? route.fulfill({ status: r.status, body: 'busy' }) : route.abort('connectionreset');
    }
    return route.continue();
  });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  let state = '';
  const t0 = Date.now();
  while (Date.now() - t0 < 600000) {
    state = await page.evaluate(() => {
      const cs = document.getElementById('charsel'); if (cs && !cs.hidden) return 'charsel';
      const b = document.querySelector('#loading .reload'); if (b) return 'button';
      const t = document.getElementById('load-text'); return 'loading ' + (t ? t.textContent.slice(0, 120) : '');
    }).catch(() => 'navigating');
    if (state === 'charsel' || state === 'button') break;
    await page.waitForTimeout(1500);
  }
  const net = await page.evaluate(() => window.__net ? Object.assign({}, window.__net) : null).catch(() => null);
  const reload = await page.evaluate(() => sessionStorage.getItem('fw-reload')).catch(() => null);
  await page.screenshot({ path: OUT + name + '.png' });
  await ctx.close();
  return { state, hits, net, reload: !!reload, navs: navs.length, errs };
}

(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ARGS });
  const A = await run(browser, 'A_transient', [
    { match: 'kj/vehicles_muscle.json', times: 2 },
    { match: 'kj/vehicles_kia.json', times: 1, status: 503 },
    { match: 'kj/characters_james.json', times: 1 },
  ]);
  log('A', JSON.stringify(A));
  check('A: game loads despite transient failures', A.state === 'charsel', A.state);
  check('A: failed files were asked again', A.net && A.net.retries >= 4 && A.net.fails === 0, A.net);
  check('A: no automatic reload needed', !A.reload && A.navs === 1, { reload: A.reload, navs: A.navs });
  const B = await run(browser, 'B_reload', [{ match: 'kj/vehicles_muscle.json', times: 4 }]);
  log('B', JSON.stringify(B));
  check('B: page reloads by itself after a failed load, then the game loads', B.state === 'charsel' && B.reload && B.navs >= 2, { state: B.state, reload: B.reload, navs: B.navs });
  const C = await run(browser, 'C_button', [{ match: 'kj/vehicles_muscle.json', times: 1000 }]);
  log('C', JSON.stringify(C));
  check('C: after one automatic reload, a Recharger button is shown', C.state === 'button' && C.navs === 2, { state: C.state, navs: C.navs });
  await browser.close(); srv.close();
  log(fails.length ? 'FAILS ' + fails.length + ' : ' + fails.join(' | ') : 'FAILS 0');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
