// débogage : la caméra après le repas à la brasserie
const { chromium } = require('playwright');
const serve = require('./serve');
const OUT = process.argv[2], PORT = +(process.argv[3] || 9011);
(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwLife && window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => { __fwOmega.test.setClock(12.5); __fwOmega.test.forceWk(0); __fwEco.test.tp('brasserie', 'desk'); });
  await page.waitForTimeout(8000);
  const st = () => page.evaluate(() => {
    const g = __game.player, kc = __kitDbg.cam, c = kc.cam, r = v => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)];
    return { p: r(g.position), drv: !!g.driving, cam: r(c.position), tgt: c.getTarget ? r(c.getTarget()) : null, yaw: kc.yaw && +kc.yaw.toFixed(2), pitch: kc.pitch, dist: kc.dist, keys: Object.keys(kc).filter(k => typeof kc[k] !== 'function').slice(0, 30), fov: c.fov };
  });
  console.log('before', JSON.stringify(await st()));
  await page.evaluate(() => { __fwEco.test.go('brasserie', 'desk'); __fwEco.test.click(5); });
  await page.waitForFunction(() => { const m = __fwEco.test.meal(); return m && m.served; }, null, { timeout: 30000, polling: 300 });
  console.log('meal', JSON.stringify(await st()));
  await page.screenshot({ path: OUT + '/m0.png' });
  await page.evaluate(() => __fwEco.mealEnd('key'));
  for (let i = 1; i <= 5; i++) { await page.waitForTimeout(1500); console.log('after' + i, JSON.stringify(await st())); await page.screenshot({ path: OUT + '/m' + i + '.png' }); }
  await browser.close(); srv.close(); process.exit(0);
})();
