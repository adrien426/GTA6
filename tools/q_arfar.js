// débogage : les joueurs de la salle d'arcade restent-ils cachés quand on s'éloigne ?
const { chromium } = require('playwright');
const serve = require('./serve');
const PORT = +(process.argv[2] || 9021);
(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwLife && window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => __fwEco.test.tp('arcade', 'ar-change'));
  await page.waitForFunction(() => (__fwLife.pops.find(p => p.id === 'arcade') || {}).state === 'on', null, { timeout: 120000, polling: 1000 });
  await page.waitForTimeout(3000);
  const info = () => page.evaluate(() => { const P = __fwLife._pops ? null : null; const st = __fwArcade.test.state(); const pp = __fwArcade.test.people ? __fwArcade.test.people() : null; return { near: st.near, pp }; });
  console.log('inside', JSON.stringify(await info()));
  await page.evaluate(() => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(-130, 1.4, 4)); g.cc.setVelocity(S.Zero()); });
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(3000); console.log('far', i, JSON.stringify(await info())); }
  await browser.close(); srv.close(); process.exit(0);
})();
