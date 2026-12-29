// débogage : qu'y a-t-il à tel endroit de l'écran, vu depuis une vue posée dans un lieu (u, hauteur, w)
const { chromium } = require('playwright');
const serve = require('./serve');
const [OUT, PORT, ID, E, T, ...PTS] = process.argv.slice(2);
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
  const res = await page.evaluate(([id, e, t, pts]) => {
    const p = __fwEco.places.find(q => q.id === id), [x0, z0, x1, z1] = p.r;
    const o = { w: [x0, z1, 0, -1, 1, 0], e: [x1, z0, 0, 1, -1, 0], s: [x0, z0, 1, 0, 0, 1], n: [x1, z1, -1, 0, 0, -1] }[p.door];
    const L = (u, w) => [o[0] + u * o[2] + w * o[4], o[1] + u * o[3] + w * o[5]];
    const sc = __game.scene, a = L(e[0], e[2]), b = L(t[0], t[2]);
    const c = sc.activeCamera.clone('vc'); c.position.set(a[0], 0.15 + e[1], a[1]); c.setTarget(new __kitB.S(b[0], 0.15 + t[1], b[1])); c.fov = 1.0; sc.activeCamera = c;
    sc.render();
    const out = [];
    for (const [sx, sy] of pts) {
      const r = sc.pick(sx * sc.getEngine().getRenderWidth() / innerWidth, sy * sc.getEngine().getRenderHeight() / innerHeight, m => m.isEnabled() && m.isVisible && m.visibility > 0);
      if (!r || !r.hit) { out.push([sx, sy, null]); continue; }
      const m = r.pickedMesh, q = r.pickedPoint, bb = m.getBoundingInfo().boundingBox;
      // en coordonnées du lieu
      const du = (q.x - o[0]) * o[2] + (q.z - o[1]) * o[3], dw = (q.x - o[0]) * o[4] + (q.z - o[1]) * o[5];
      out.push([sx, sy, m.name, m.material && m.material.name, [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)], 'u,w=' + du.toFixed(2) + ',' + dw.toFixed(2), m.isPickable]);
    }
    return out;
  }, [ID, JSON.parse(E), JSON.parse(T), JSON.parse(PTS.join(' '))]);
  for (const r of res) console.log(JSON.stringify(r));
  // les maillages transparents ou vitrés qui touchent le lieu
  const tr = await page.evaluate(id => {
    const p = __fwEco.places.find(q => q.id === id), [x0, z0, x1, z1] = p.r, out = [];
    for (const m of __game.scene.meshes) {
      if (!m.isEnabled() || !m.isVisible || !m.getTotalVertices || !m.getTotalVertices()) continue;
      const mt = m.material; if (!mt) continue;
      const tra = (mt.alpha != null && mt.alpha < 1) || /glass|vitre|verre|alpha/i.test(mt.name) || (mt.needAlphaBlending && mt.needAlphaBlending());
      if (!tra) continue;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox, a = bb.minimumWorld, c = bb.maximumWorld;
      if (c.x < x0 - 3 || a.x > x1 + 3 || c.z < z0 - 6 || a.z > z1 + 6) continue;
      out.push([m.name, mt.name, mt.alpha, [+a.x.toFixed(1), +a.y.toFixed(1), +a.z.toFixed(1)], [+c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1)], m.getTotalVertices()]);
    }
    return out;
  }, ID);
  for (const r of tr) console.log('TR', JSON.stringify(r));
  await page.screenshot({ path: OUT + '/pick.png' });
  const info = await page.evaluate(() => {
    const sc = __game.scene, gl = sc.getMeshByName('ec_ext_ec_glass'), m = gl.material;
    const groups = {}; for (const x of sc.meshes) if (/^ec_in_boulangerie|^ec_ext_ec_inWarm|^ec_ext_ec_glass/.test(x.name)) groups[x.name] = [x.renderingGroupId, x.alphaIndex, x.material && x.material.alpha, x.material && x.material.disableDepthWrite, x.material && x.material.depthFunction, x.material && x.material.forceDepthWrite, x.material && x.material.transparencyMode];
    gl.isVisible = false;
    const sky = sc.meshes.filter(x => /sky|cloud/i.test(x.name)).map(x => { const m = x.material || {}; return [x.name, x.renderingGroupId, x.infiniteDistance, x.scaling.asArray(), x.position.asArray().map(v => +v.toFixed(1)), x.alphaIndex, m.disableDepthWrite, m.depthFunction, m.alpha, m.needAlphaBlending ? m.needAlphaBlending() : null, x.isEnabled(), x.visibility]; });
    sky.push(['cam', sc.activeCamera.minZ, sc.activeCamera.maxZ, sc.activeCamera.name]);
    const skym = sc.getMeshByName('sky');
    sky.push(['skyT', skym.getWorldMatrix().getTranslation().asArray().map(v => +v.toFixed(1)), 'camP', sc.activeCamera.globalPosition.asArray().map(v => +v.toFixed(1)), 'cams', sc.cameras.map(c => c.name + '@' + c.position.asArray().map(v => v.toFixed(0)).join(',')), 'rtts', sc.customRenderTargets.length, (sc.getEngine().getCaps ? 0 : 0)]);
    sky.push(['lights', sc.lights.map(l => l.name + ':' + (l.getShadowGenerator && l.getShadowGenerator() ? 'shadow' : '-'))]);
    for (const x of sc.meshes) if (/^sky$/i.test(x.name)) x.isVisible = false;
    sc.clearColor = new (Object.getPrototypeOf(sc.clearColor).constructor)(1, 0, 1, 1);
    sc.render();
    groups.sky = sky;
    return groups;
  });
  console.log('GROUPS', JSON.stringify(info));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/pick_noglass.png' });
  await page.evaluate(() => { const m = __game.scene.getMeshByName('ec_ext_ec_inWarm'); m.material.backFaceCulling = false; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/pick_nocull.png' });
  await browser.close(); srv.close(); process.exit(0);
})();
