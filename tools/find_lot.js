// Outil : cherche des terrains libres le long des rues (pour poser un nouveau bâtiment).
// Pour chaque rectangle candidat [x0, z0, x1, z1], liste ce qui s'y trouve déjà (maillages, véhicules garés, lieux).
// Usage : node find_lot.js <port> 'x0,z0,x1,z1' ['x0,z0,x1,z1' …]
const { chromium } = require('playwright');
const serve = require('./serve');
const PORT = +(process.argv[2] || 8930);
const RECTS = process.argv.slice(3).map(s => s.split(',').map(Number));
(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.waitForTimeout(5000);
  for (const r of RECTS) {
    // on y va pour que les morceaux de ville du coin soient chargés
    await page.evaluate(([x, z]) => { const S = __kitB.S, g = __game.player; g.cc.setPosition(new S(x, 30, z)); g.cc.setVelocity(S.Zero()); }, [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]);
    await page.waitForTimeout(6000);
    const out = await page.evaluate(r => {
      const [x0, z0, x1, z1] = r, hits = [];
      for (const m of __game.scene.meshes) {
        if (!m.isEnabled() || !m.getTotalVertices || m.getTotalVertices() === 0) continue;
        m.computeWorldMatrix(true);
        const bb = m.getBoundingInfo().boundingBox, a = bb.minimumWorld, b = bb.maximumWorld;
        if (b.x <= x0 || a.x >= x1 || b.z <= z0 || a.z >= z1) continue;
        if (b.y < 0.5 || a.y > 12) continue;
        const area = (b.x - a.x) * (b.z - a.z);
        if (area > 30000) continue;                                     // le sol, la mer
        hits.push(m.name + ' [' + [a.x, a.z, b.x, b.z].map(v => Math.round(v)).join(',') + '] y' + Math.round(a.y * 10) / 10 + '..' + Math.round(b.y * 10) / 10);
      }
      const places = __fwEco.places.filter(p => !(p.r[2] <= x0 || p.r[0] >= x1 || p.r[3] <= z0 || p.r[1] >= z1)).map(p => p.id);
      return { n: hits.length, hits: hits.slice(0, 40), places };
    }, r);
    console.log('RECT', r.join(','), JSON.stringify(out));
    await page.screenshot({ path: __dirname + '/../qa/lot_' + r.join('_') + '.png' });
  }
  await browser.close(); srv.close(); process.exit(0);
})().catch(e => { console.log('CRASH', String(e)); process.exit(1); });
