// débogage : le ciel (la boîte « sky » du kit) qui passe devant un mur, vu depuis une vue posée dans un lieu
const { chromium } = require('playwright');
const serve = require('./serve');
const [OUT, PORT, ID, E, T] = process.argv.slice(2);
(async () => {
  const srv = await serve(__dirname + '/../game', +PORT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html?quality=low&traffic=off');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForFunction(() => window.__fwLife && window.__fwEco && __fwEco.places.length > 20, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(id => { __fwOmega.test.setClock(12.5); const p = __fwEco.places.find(q => q.id === id); __fwEco.test.tp(id, p.spots[0].key); }, ID);
  await page.waitForTimeout(8000);
  const info = await page.evaluate(([id, e, t]) => {
    const p = __fwEco.places.find(q => q.id === id), [x0, z0, x1, z1] = p.r;
    const o = { w: [x0, z1, 0, -1, 1, 0], e: [x1, z0, 0, 1, -1, 0], s: [x0, z0, 1, 0, 0, 1], n: [x1, z1, -1, 0, 0, -1] }[p.door];
    const L = (u, w) => [o[0] + u * o[2] + w * o[4], o[1] + u * o[3] + w * o[5]];
    const sc = __game.scene, a = L(e[0], e[2]), b = L(t[0], t[2]);
    const c = sc.activeCamera.clone('vc'); c.position.set(a[0], 0.15 + e[1], a[1]); c.setTarget(new __kitB.S(b[0], 0.15 + t[1], b[1])); c.fov = 1.0; sc.activeCamera = c;
    window.__vc = c;
    const sky = sc.getMeshByName('sky'), m = sky.material, eng = sc.getEngine(), gl = eng._gl;
    const log = [];
    sky.onBeforeRenderObservable.add(() => {
      if (log.length < 6) { const tr = sky.getWorldMatrix().getTranslation(), cp = sc.activeCamera.globalPosition; log.push([sc.activeCamera.name, +(tr.x - cp.x).toFixed(2), +(tr.y - cp.y).toFixed(2), +(tr.z - cp.z).toFixed(2), sc.activeCameras ? sc.activeCameras.map(q => q.name) : null, eng.getDepthFunction ? eng.getDepthFunction() : '?']); }
    });
    window.__skyLog = log;
    const wall = sc.getMeshByName('ec_ext_ec_inWarm');
    return {
      cls: m.getClassName(), logz: [m.useLogarithmicDepth, wall.material.useLogarithmicDepth, wall.material.getClassName()],
      dw: [m.disableDepthWrite, m.depthFunction, m.backFaceCulling, m.alpha, m.sideOrientation], bits: gl ? gl.getParameter(gl.DEPTH_BITS) : '?',
      rev: [eng.useReverseDepthBuffer, eng.isNDCHalfZRange], cam: [c.getClassName(), c.minZ, c.maxZ, c.mode, c.fovMode],
      ext: sky.getBoundingInfo().boundingBox.extendSize.asArray(), verts: sky.getTotalVertices(), order: sc.meshes.indexOf(sky) + '/' + sc.meshes.length,
    };
  }, [ID, JSON.parse(E), JSON.parse(T)]);
  console.log('INFO', JSON.stringify(info));
  const shot = async (name, fn) => {
    if (fn) await page.evaluate(fn);
    await page.evaluate(() => __game.scene.render());
    await page.waitForTimeout(2500);
    await page.screenshot({ path: OUT + '/sky_' + name + '.png' });
  };
  await shot('a_base');
  if (process.env.ONLY_BASE) {
    // dehors, devant le lieu, vers la rue et l'horizon
    await page.evaluate(([id]) => {
      const p = __fwEco.places.find(q => q.id === id), [x0, z0, x1, z1] = p.r, sc = __game.scene, c = window.__vc;
      c.position.set((x0 + x1) / 2 + 8, 1.8, z1 + 7); c.setTarget(new __kitB.S((x0 + x1) / 2 - 30, 6, z1 + 2));
    }, [ID]);
    await shot('f_out');
    await browser.close(); srv.close(); process.exit(0);
  }
  console.log('LOG', JSON.stringify(await page.evaluate(() => window.__skyLog)));
  await shot('b_cull', () => { __game.scene.getMeshByName('sky').material.backFaceCulling = true; });
  await shot('c_small', () => { const s = __game.scene.getMeshByName('sky'); s.material.backFaceCulling = false; s.scaling.setAll(0.5); });
  await shot('d_far', () => { const s = __game.scene.getMeshByName('sky'); s.scaling.setAll(1); window.__vc.maxZ = 6000; });
  await shot('e_first', () => {
    const sc = __game.scene, s = sc.getMeshByName('sky'); window.__vc.maxZ = 1500;
    s.material.disableDepthWrite = true;
    sc.setRenderingOrder(0, (a, b) => (b.getMesh() === s) - (a.getMesh() === s));
  });
  await browser.close(); srv.close(); process.exit(0);
})();
