// Les passants, avant / après Recast : le même essai avec ?nav=old (lignes droites) et ?nav=recast (navmesh + foule).
//   node tools/probe_recast.js [secondes de jeu par lieu] [port]
// Le temps du jeu est avancé à la main (1/60 s par pas), donc la vitesse de la machine ne change pas les mesures.
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const SECS = +process.argv[2] || 60, PORT = +process.argv[3] || 8899;
const OUT = __dirname + '/../qa/recast/';
fs.mkdirSync(OUT, { recursive: true });
const PLACES = [['ville', 11, -23], ['palmera', 1125, -100], ['neo-cite', 0, -345], ['port-ardent', -690, 0]];

// un navigateur neuf par lieu : le monde entier ne tient pas dans la mémoire d'une petite machine
async function run(mode, place) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  page.on('console', m => { if (/fusion: (recast|foule)/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?quality=low&nav=${mode}`);
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForTimeout(6000);
  await page.evaluate(() => { __fwOmega.test.setClock(13); __fwOmega.test.forceWk(0); });
  const res = {};
  for (const [id, x, z] of [place]) {
    await page.evaluate(([x, z, id]) => { window.__tripDone = false; window.__fw.travel(x, z, id, () => { window.__tripDone = true; }); }, [x, z, id]);
    await page.waitForFunction(() => window.__tripDone, null, { timeout: 180000, polling: 500 }).catch(() => {});
    await page.waitForTimeout(8000);
    // préparation : la foule arrive et le navmesh se construit (mêmes 40 s de jeu pour les deux modes)
    const step = (secs, measure) => page.evaluate(async ([secs, measure]) => {
      const L = __fwLife, sc = __game.scene, pe = sc.getPhysicsEngine(), V = __kitB.S, q = __game.player.position, pos = { x: q.x, y: q.y, z: q.z };
      const M = window.__m || (window.__m = {});
      if (measure === 'start') Object.assign(M, { samples: 0, overlap: 0, touch: 0, wall: 0, moves: 0, idle: 0, uturn: 0, dist: 0, ms: 0, worst: 0, frames: 0, last: {}, cells: new Set(), navN: 0 });
      const t0 = performance.now();
      for (let f = 0; f < secs * 60; f++) {
        const a = performance.now(); L.update(pos, null, 1 / 60); const d = performance.now() - a;
        if (measure) { M.ms += d; M.frames++; if (d > M.worst) M.worst = d; }
        if (measure && f % 12 === 0) {
          const W = L.walkers().filter(w => w.on);
          for (const w of W) {
            M.samples++; if (w.nav) M.navN++;
            const l = M.last[w.i];
            if (w.st !== 'walk' && w.st !== 'curb' && !w.xg) M.idle++;
            if (l) {
              const mv = Math.hypot(w.x - l.x, w.z - l.z);
              if (mv < 1.5) {
                M.dist += mv;
                if (mv > 0.05) { M.moves++; const r = pe.raycast(new V(l.x, w.y + 0.9, l.z), new V(w.x, w.y + 0.9, w.z)); if (r && r.hasHit) M.wall++; }
                if (l.dir !== w.dir && l.st === 'walk' && !w.xg && !l.xg && w.st === 'wait') M.uturn++;
              }
            }
            M.last[w.i] = w; M.cells.add(Math.round(w.x / 4) + ',' + Math.round(w.z / 4));
          }
          for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const e = Math.hypot(W[i].x - W[j].x, W[i].z - W[j].z); if (e < 0.35) M.overlap++; if (e < 0.55) M.touch++; }
        }
      }
      return performance.now() - t0;
    }, [secs, measure]);
    for (let k = 0; k < 20; k++) { await step(2, null); await page.waitForTimeout(350); }
    await page.evaluate(() => { window.__b = window.__fwNav ? { built: __fwNav.stats.built, avg: __fwNav.stats.buildAvg, max: Math.round(__fwNav.stats.buildMax * 10) / 10 } : null; window.__x0 = __fwLife.xing.done; if (window.__fwNav) __fwNav.resetStats(); });
    for (let k = 0; k < SECS / 2; k++) { await step(2, k ? 'go' : 'start'); await page.waitForTimeout(100); }
    res[id] = await page.evaluate(() => { const M = window.__m, W = __fwLife.walkers().filter(w => w.on);
      return { people: W.length, onNavPct: Math.round(100 * M.navN / (M.samples || 1)), overlap: M.overlap, touch: M.touch, wall: M.wall, uturn: M.uturn, idlePct: Math.round(1000 * M.idle / (M.samples || 1)) / 10, metres: Math.round(M.dist), places4m: M.cells.size,
        onRoad: __fwLife.onRoadCount().on, msAvg: Math.round(M.ms / M.frames * 1000) / 1000, msWorst: Math.round(M.worst * 10) / 10, crossed: __fwLife.xing.done - window.__x0, build: window.__b, replans: __fwLife.navStat.replans, nav: window.__fwNav ? __fwNav.stats : null }; });
    // face à face : deux passants sur le même trottoir, en sens inverse. Se croisent-ils, ou passent-ils l'un à travers l'autre ?
    const duel = { pairs: 0, met: 0, through: 0, closest: [] };
    for (let round = 0; round < 6; round++) {
      const d = await page.evaluate(() => {
        const L = __fwLife, q = __game.player.position, pos = { x: q.x, y: q.y, z: q.z }, P = L.faceOff(), min = P.map(() => 1e9);
        for (let f = 0; f < 60 * 32; f++) {
          L.update(pos, null, 1 / 60);
          const W = L.walkers(); P.forEach(([i, j], k) => { const e = Math.hypot(W[i].x - W[j].x, W[i].z - W[j].z); if (e < min[k]) min[k] = e; });
        }
        return min;
      });
      duel.pairs += d.length; for (const m of d) if (m < 2) { duel.met++; if (m < 0.35) duel.through++; duel.closest.push(Math.round(m * 100) / 100); }
      await page.waitForTimeout(400);
    }
    duel.closest.sort((a, b) => a - b); duel.median = duel.closest[duel.closest.length >> 1]; delete duel.closest;
    res[id].duel = duel;
    await page.screenshot({ path: OUT + mode + '-' + id + '.jpg', quality: 75 }).catch(() => {});
    console.log(mode, id, JSON.stringify(res[id]));
  }
  if (errs.length) console.log(mode, 'errors', errs.slice(0, 8));
  await browser.close();
  return { res, errs };
}
(async () => {
  const srv = await serve(__dirname + '/../game', PORT);
  const out = {};
  for (const mode of (process.env.MODES || 'old,recast').split(',')) {
    out[mode] = {};
    for (const place of PLACES.filter(p => !process.env.ONLY || process.env.ONLY.split(',').includes(p[0]))) Object.assign(out[mode], (await run(mode, place)).res);
  }
  fs.writeFileSync(OUT + 'result.json', JSON.stringify(out, null, 1));
  srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
