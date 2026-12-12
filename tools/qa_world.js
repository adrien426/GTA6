// Tour de contrôle complet du monde unique : chaque repère de jeu (F ouvre le bon jeu, retour au monde),
// chaque lieu du voyage rapide (atterrissage au sol, stable), les ponts (trous, marches), et le sol de chaque
// monde (là où l'on voit un sol, y a-t-il une collision ?). Usage : node qa_world.js [round] [stage ...]
//   stages : markers places bridges ground drop   (défaut : tout)
const fs = require('fs');
const { chromium } = require('playwright');
const serve = require('./serve');
const ROUND = process.argv[2] || 'r1';
const STAGES = process.argv.slice(3);
const want = s => !STAGES.length || STAGES.includes(s);
const OUT = __dirname + '/../qa/' + ROUND + '/';
fs.mkdirSync(OUT, { recursive: true });
const res = { round: ROUND, markers: [], places: [], bridges: [], ground: [], drop: [], errors: null };
const save = () => fs.writeFileSync(OUT + 'result.json', JSON.stringify(res, null, 1));
const log = (...a) => console.log(...a);

(async () => {
  const srv = await serve(__dirname + '/../game', 8768);
  const errs = { shader: 0, page: [], fusion: [], other: 0 };
  const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.on('pageerror', e => { errs.page.push(String(e).slice(0, 300)); log('[pageerror]', String(e).slice(0, 300)); });
  page.on('console', m => {
    const t = m.text();
    if (/GL_MAX_VERTEX|Error compiling|Uniforms:|Offending/.test(t)) { errs.shader++; return; }
    if (/fusion/i.test(t)) { errs.fusion.push(t.slice(0, 300)); log('[fusion]', t.slice(0, 300)); return; }
    if (m.type() === 'error') errs.other++;
  });
  await page.addInitScript(() => { window.__opened = []; window.open = u => { window.__opened.push(String(u)); return null; }; });
  const shot = async name => { try { await page.screenshot({ path: OUT + name + '.jpg', quality: 55, timeout: 150000 }); } catch (e) { log('  shot failed', name); } };
  const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000) + 's';
  await page.goto('http://127.0.0.1:8768/index.html?quality=low');
  await page.waitForFunction(() => { const c = document.getElementById('charsel'); return c && !c.hidden; }, null, { timeout: 500000, polling: 1000 });
  await page.evaluate(() => document.getElementById('cs-ok').click());
  await page.waitForTimeout(4000);
  log('city ready', sec());

  const pos = () => page.evaluate(() => { const p = __game.player.position; return [p.x, p.y, p.z].map(v => Math.round(v * 100) / 100); });
  const travel = async (x, z, label) => {
    const t = Date.now();
    await page.evaluate(([x, z, l]) => { window.__tripDone = false; window.__fw.travel(x, z, l, () => { window.__tripDone = true; }); }, [x, z, label]);
    const ok = await page.waitForFunction(() => window.__tripDone, null, { timeout: 240000, polling: 500 }).then(() => true).catch(() => false);
    return { ok, s: Math.round((Date.now() - t) / 1000) };
  };
  const settle = async () => { await page.waitForTimeout(2500); const a = await pos(); await page.waitForTimeout(3000); const b = await pos(); return { a, b, stable: Math.abs(a[1] - b[1]) < 0.35 && Math.hypot(a[0] - b[0], a[2] - b[2]) < 1.5 }; };
  const teleport = (x, y, z) => page.evaluate(([x, y, z]) => { const p = __game.player; p.cc.setPosition(new __kitB.S(x, y, z)); p.cc.setVelocity(__kitB.S.Zero()); if (p.velocity) p.velocity.setAll(0); p.airTime = 0; }, [x, y, z]);
  const waitArea = (a, ms) => page.waitForFunction(a => __fw.tiles.filter(t => !(t.rect[2] < a[0] || t.rect[0] > a[2] || t.rect[3] < a[1] || t.rect[1] > a[3])).every(t => t.state === 'in'), a, { timeout: ms || 240000, polling: 1000 }).then(() => true).catch(() => false);

  /* ---------------- repères des jeux ---------------- */
  if (want('markers')) {
    const ms = await page.evaluate(() => __fw.markers.map(m => ({ id: m.id, x: m.x, z: m.z, label: m.label, url: m.url || '', href: m.href || '' })));
    for (const m of ms) {
      const tr = await travel(m.x, m.z - 4, m.label);
      const st = await settle();
      const mk = await page.evaluate(id => { const k = __fw.markers.find(q => q.id === id); return { placed: !!k.placed, y: +k.y.toFixed(2) }; }, m.id);
      await teleport(m.x, mk.y + 1.4, m.z);
      await page.waitForTimeout(2500);
      const hint = await page.evaluate(() => document.getElementById('hint').textContent);
      const before = await page.evaluate(() => window.__opened.length);
      await page.keyboard.press('KeyF');
      await page.waitForTimeout(3500);
      const after = await page.evaluate(() => ({ open: !document.getElementById('minigame').hidden, src: document.getElementById('minigame-frame').src, opened: window.__opened.slice(-1)[0] || '' }));
      const expect = m.href || m.url;
      const okGame = m.href ? after.opened === m.href : (after.open && after.src.endsWith(m.url));
      if (after.open) { await shot('game_' + m.id); await page.evaluate(() => window.__kit.close()); await page.waitForTimeout(1500); }
      const closed = await page.evaluate(() => document.getElementById('minigame').hidden);
      const r = { id: m.id, travel: tr, landed: st.b, stable: st.stable, marker: mk, hint, okGame, got: m.href ? after.opened : after.src, expect, closed, newWindow: (await page.evaluate(() => window.__opened.length)) - before };
      res.markers.push(r); save();
      log('marker', m.id, JSON.stringify({ t: tr.s, landed: st.b, stable: st.stable, placed: mk.placed, my: mk.y, hint, okGame, closed }));
      await teleport(m.x, mk.y + 1.4, m.z - 6); await page.waitForTimeout(1500);
      await shot('marker_' + m.id);
    }
  }

  /* ---------------- lieux du voyage rapide ---------------- */
  if (want('places')) {
    const ps = await page.evaluate(() => (window.FUSION_PLACES || []).map(p => ({ id: p.id, name: p.name, x: p.at[0], z: p.at[1] })));
    for (const p of ps) {
      const tr = await travel(p.x, p.z, p.name);
      const st = await settle();
      const where = await page.evaluate(() => { const p = __game.player.position; return { swim: !!(__game.player.swimming || __game.player.inWater), y: p.y }; });
      res.places.push({ id: p.id, travel: tr, landed: st.b, stable: st.stable, where }); save();
      log('place', p.id, JSON.stringify({ t: tr.s, landed: st.b, stable: st.stable }));
      await shot('place_' + p.id);
    }
  }

  /* ---------------- ponts : le sol tout le long, sans trou ni marche ---------------- */
  if (want('bridges')) {
    const lines = [
      { name: 'Palm Key (ville → Palmera)', from: [60, -143.5], to: [560, -143.5], go: [470, -143.5] },
      { name: 'Port Ardent (ville → ouest)', from: [-250, 0], to: [-760, 0], go: [-700, 0] },
      { name: 'Île des Jeux (Palm Key → île)', from: [600, -150], to: [600, 60], go: [600, 30] },
      { name: 'Avenue → Néo Cité', from: [0, -280], to: [0, -420], go: [0, -380] },
    ];
    for (const L of lines) {
      await travel(L.go[0], L.go[1], L.name);
      const a = [Math.min(L.from[0], L.to[0]) - 20, Math.min(L.from[1], L.to[1]) - 20, Math.max(L.from[0], L.to[0]) + 20, Math.max(L.from[1], L.to[1]) + 20];
      const loaded = await waitArea(a, 200000);
      const r = await page.evaluate(([f, t]) => {
        const S = __kitB.S, pe = __game.scene.getPhysicsEngine();
        const n = Math.ceil(Math.hypot(t[0] - f[0], t[1] - f[1]) / 3), pts = [];
        for (let i = 0; i <= n; i++) {
          const x = f[0] + (t[0] - f[0]) * i / n, z = f[1] + (t[1] - f[1]) * i / n;
          const h = pe.raycast(new S(x, 60, z), new S(x, -45, z));
          pts.push([+x.toFixed(1), +z.toFixed(1), h && h.hasHit ? +h.hitPointWorld.y.toFixed(2) : null]);
        }
        const gaps = pts.filter(p => p[2] == null || p[2] < -1.2);
        const steps = [];
        for (let i = 1; i < pts.length; i++) if (pts[i][2] != null && pts[i - 1][2] != null && Math.abs(pts[i][2] - pts[i - 1][2]) > 0.45) steps.push([pts[i - 1], pts[i]]);
        return { n: pts.length, gaps: gaps.slice(0, 30), nGaps: gaps.length, steps: steps.slice(0, 30), nSteps: steps.length, profile: pts.filter((p, i) => i % 5 === 0) };
      }, [L.from, L.to]);
      res.bridges.push(Object.assign({ name: L.name, loaded }, r)); save();
      log('bridge', L.name, 'loaded', loaded, 'gaps', r.nGaps, 'steps', r.nSteps, JSON.stringify(r.steps.slice(0, 3)));
    }
  }

  /* ---------------- sol de chaque monde : sol visible sans collision = trou ---------------- */
  const AREAS = [
    { id: 'palmera', c: [1110, -128], half: 150 },
    { id: 'palmkey', c: [560, -147], half: 70 },
    { id: 'ile', c: [700, 200], half: 210 },
    { id: 'neo', c: [0, -440], half: 140 },
    { id: 'port', c: [-760, 0], half: 140 },
  ];
  if (want('ground') || want('drop')) {
    for (const A of AREAS) {
      await travel(A.c[0], A.c[1], A.id);
      const a = [A.c[0] - A.half, A.c[1] - A.half, A.c[0] + A.half, A.c[1] + A.half];
      const loaded = await waitArea(a, 300000);
      const g = await page.evaluate(([cx, cz, half, step]) => {
        const S = __kitB.S, scene = __game.scene, pe = scene.getPhysicsEngine(), Ray = __kitB.Hi;
        const isRender = m => !!(m.metadata && m.metadata.fwRender) && m.isEnabled() && m.isVisible;
        const out = { n: 0, ground: 0, holes: [], byMesh: {}, water: 0, none: 0, landPts: [], phantoms: [], nPhantoms: 0 };
        // les objets répétés (instances) comptent aussi dans ce qu'on voit
        for (const m of scene.meshes) if (isRender(m) && m.thinInstanceCount) m.thinInstanceEnablePicking = true;
        for (let x = cx - half; x <= cx + half; x += step) for (let z = cz - half; z <= cz + half; z += step) {
          out.n++;
          const hits = scene.multiPickWithRay(new Ray(new S(x, 250, z), new S(0, -1, 0), 300), isRender) || [];
          const ys = hits.filter(h => h.hit && h.pickedPoint).map(h => ({ y: h.pickedPoint.y, m: h.pickedMesh })).filter(h => h.y > -1.2);
          if (!ys.length) {
            const ph0 = pe.raycast(new S(x, 250, z), new S(x, -45, z));
            if (ph0 && ph0.hasHit && ph0.hitPointWorld.y > -1.2) {
              out.ground++; out.landPts.push([x, z, ph0.hitPointWorld.y]);
              if (ph0.body && ph0.body.transformNode && ph0.body.transformNode.name === 'fwCol') { out.nPhantoms++; if (out.phantoms.length < 30) out.phantoms.push([x, z, +ph0.hitPointWorld.y.toFixed(2), null]); }
            } else out.none++;
            continue;
          }
          ys.sort((p, q) => p.y - q.y);
          const lo = ys[0];
          // collision fantôme : une collision des mondes plus haut que tout ce qu'on voit à cet endroit
          const top = pe.raycast(new S(x, 250, z), new S(x, -45, z));
          if (top && top.hasHit && top.body && top.body.transformNode && top.body.transformNode.name === 'fwCol') {
            const ty = top.hitPointWorld.y;
            if (!ys.some(h => Math.abs(h.y - ty) < 0.7) && ty > ys[ys.length - 1].y + 0.7) { out.nPhantoms++; if (out.phantoms.length < 30) out.phantoms.push([x, z, +ty.toFixed(2), +ys[ys.length - 1].y.toFixed(2)]); }
          }
          out.ground++;
          const ph = pe.raycast(new S(x, lo.y + 0.6, z), new S(x, lo.y - 1.4, z));
          if (!ph || !ph.hasHit) {
            const m = lo.m, mat = m.material;
            const k = (m.name || '?') + ' | ' + (mat && mat.name || '-');
            out.byMesh[k] = (out.byMesh[k] || 0) + 1;
            if (out.holes.length < 60) out.holes.push({ x, z, y: +lo.y.toFixed(2), mesh: m.name, mat: mat && mat.name, alpha: mat ? mat.alpha : null, tris: Math.round((m.getTotalIndices ? m.getTotalIndices() : 0) / 3), inst: m.thinInstanceCount || 0, isInst: !!m.isAnInstance });
          } else out.landPts.push([x, z, lo.y]);
        }
        out.nHoles = Object.values(out.byMesh).reduce((a, b) => a + b, 0);
        return out;
      }, [A.c[0], A.c[1], A.half, 7]);
      const land = g.landPts; delete g.landPts;
      res.ground.push(Object.assign({ id: A.id, loaded }, g)); save();
      log('ground', A.id, 'loaded', loaded, 'samples', g.n, 'ground', g.ground, 'holes', g.nHoles, JSON.stringify(Object.entries(g.byMesh).sort((p, q) => q[1] - p[1]).slice(0, 6)), 'phantoms', g.nPhantoms, JSON.stringify(g.phantoms.slice(0, 6)));
      if (want('drop') && land.length) {
        // 8 points au hasard sur le sol : le joueur y reste-t-il debout ?
        let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        for (let i = 0; i < 8; i++) {
          const p = land[Math.floor(rnd() * land.length)];
          await teleport(p[0], p[2] + 1.4, p[1]);
          await page.waitForTimeout(3500);
          const q = await pos();
          const ok = q[1] > p[2] - 1.2 && q[1] < p[2] + 6;
          res.drop.push({ area: A.id, at: p.map(v => +v.toFixed(2)), after: q, ok }); save();
          if (!ok) log('  drop FAIL', A.id, JSON.stringify(p), '->', JSON.stringify(q));
        }
        log('drop', A.id, res.drop.filter(d => d.area === A.id && d.ok).length + '/' + res.drop.filter(d => d.area === A.id).length);
      }
    }
  }

  res.errors = { shader: errs.shader, page: errs.page.slice(0, 10), fusion: errs.fusion.slice(0, 10), other: errs.other };
  save();
  log('errors', JSON.stringify(res.errors));
  log('total', sec());
  await browser.close(); srv.close();
})().catch(e => { console.error('QA FAILED', e); save(); process.exit(1); });
