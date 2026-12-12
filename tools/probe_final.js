// Tour complet v13 : chaque lieu du monde (voyage), une capture, les erreurs, les personnages figés (doit rester à 0),
// l'état du mode Auto, des ombres de contact et des habitants. Qualité par défaut (Auto), comme un joueur.
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'final1', QS = process.argv[3] || '';
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
(async () => {
  const srv = await serve(__dirname + '/../game', 8809);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  page.on('pageerror', e => { errs.push('pageerror ' + String(e).slice(0, 300)); log('[pageerror]', String(e).slice(0, 300)); });
  page.on('console', m => { const t = m.text(), ty = m.type(); if (ty === 'error' || ty === 'warning') { errs.push(ty + ' ' + t.slice(0, 300)); log('[console]', ty, t.slice(0, 300)); } else if (/^(fusion|omega)/i.test(t)) log('[info]', t.slice(0, 200)); });
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('http://127.0.0.1:8809/index.html' + QS);
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForTimeout(6000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  const places = await page.evaluate(() => {
    const L = [];
    for (const p of window.FUSION_PLACES || []) if (p.at) L.push({ id: 'place-' + p.id, name: p.name, at: p.at });
    for (const g of window.FUSION_WORLDS || []) if (g.spot && !L.some(q => Math.hypot(q.at[0] - g.spot[0], q.at[1] - g.spot[1]) < 30)) L.push({ id: 'world-' + g.id, name: g.name, at: g.spot });
    return L;
  });
  log('places', places.length, JSON.stringify(places.map(p => p.id)));
  const status = () => {
    const sc = __game.scene, CH = /^(ch\d+_|bodymat|hairmat)/i, p = __game.player.position;
    const frozen = sc.meshes.filter(m => !m.skeleton && m.material && CH.test(m.material.name || '') && m.isVisible && m.isEnabled() && m.metadata && m.metadata.fwRender).length;
    const st = window.__fwPerf ? __fwPerf.stats() : {};
    return { pos: [p.x, p.y, p.z].map(Math.round), frozen, level: st.levelName, active: sc.getActiveMeshes().length, skel: sc._activeSkeletons ? sc._activeSkeletons.length : -1,
      blobs: window.__fwFx ? __fwFx.blobs : null, popsOn: __fwLife.pops.filter(P => P.state === 'on').map(P => P.id + ':' + P.n).join(' '), fps: (document.getElementById('stats') || {}).textContent };
  };
  const res = [];
  for (const pl of places) {
    if (!pl.at) continue;
    await page.evaluate(([x, z, n]) => { window.__tripDone = false; window.__fw.travel(x, z, n, () => { window.__tripDone = true; }); }, [pl.at[0], pl.at[1], pl.name]);
    const ok = await page.waitForFunction(() => window.__tripDone, null, { timeout: 180000, polling: 500 }).then(() => true).catch(() => false);
    await page.waitForTimeout(12000);
    const st = await page.evaluate(status).catch(e => ({ error: String(e).slice(0, 200) }));
    await page.screenshot({ path: OUT + pl.id + '.jpg', quality: 70 }).catch(() => {});
    log(pl.id, ok ? '' : 'TRIP-TIMEOUT', JSON.stringify(st).slice(0, 600));
    res.push({ id: pl.id, ok, st });
  }
  fs.writeFileSync(OUT + 'result.json', JSON.stringify({ res, errs }, null, 1));
  log('done errs=' + errs.length, 'frozenMax=' + Math.max(0, ...res.map(r => (r.st && r.st.frozen) || 0)));
  await browser.close(); srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
