// Fusion — la navigation des passants avec Recast / Detour (recast-navigation-js, licence MIT, dans lib/recast/).
//  • un « navmesh » (la carte des endroits où l'on peut marcher) est construit par carrés de 16 m autour du joueur, un peu
//    à chaque image, en sondant le sol et les murs du monde physique ; les chaussées n'en font pas partie ;
//  • les passants suivent un vrai chemin qui contourne les murs, et s'évitent entre eux (Detour Crowd).
// ?nav=old remet l'ancien système (lignes droites) ; si Recast ne se charge pas, l'ancien système continue tout seul.
(function () {
  'use strict';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const MODE = (() => { try { return new URLSearchParams(location.search).get('nav') === 'old' ? 'old' : 'recast'; } catch (e) { return 'recast'; } })();
  const ROOT = new URL('../lib/recast/', document.currentScript.src).href;
  const CS = 0.25, CH = 0.1, CELLS = 64, T = CS * CELLS;      // un carré : 16 m (petit : le construire ne se voit pas)
  const G = 0.64, PAD = 2, N = Math.round(T / G) + 1 + 2 * PAD; // la grille de sondage, avec une marge autour du carré
  const REACH = PHONE ? 84 : 120, KEEP = REACH + 40;
  const BUDGET = PHONE ? 0.8 : 1.6;                           // ms de sondage par image
  const MAX_AGENTS = 48, AGENT_FAR = PHONE ? 60 : 110;
  const STALE = 90000;                                        // un carré est sondé de nouveau au bout de 90 s (voitures garées…)

  let L = null, env = null, mesh = null, query = null, crowd = null, ctx = null, rc = null, failed = false, starting = false, errs = 0;
  let job = null, nextScan = 0;
  const tiles = new Map();                                    // "tx,tz" -> { tx, tz, ref, t, ok }
  const st = { tiles: 0, built: 0, buildMs: 0, buildMax: 0, tickMs: 0, tickMax: 0, ticks: 0, agents: 0, paths: 0, noPath: 0 };
  const key = (tx, tz) => tx + ',' + tz;
  const HALF = { x: 0.8, y: 1.2, z: 0.8 };

  async function start() {
    if (starting) return; starting = true;
    try {
      L = await import(ROOT + 'recast.mjs');
      await L.init(ROOT + 'recast.wasm');
      const cfg = { cs: CS, ch: CH, walkableSlopeAngle: 40, walkableHeight: 18, walkableClimb: 3, walkableRadius: 2, maxEdgeLen: 48, maxSimplificationError: 1.1,
        minRegionArea: 12, mergeRegionArea: 20, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1, borderSize: 5, tileSize: CELLS };
      rc = L.buildTiledNavMeshRcConfig({ recastConfig: cfg, navMeshBounds: [[0, -3, 0], [T, 4, T]] }).config;
      mesh = new L.NavMesh();
      if (!mesh.initTiled(L.NavMeshParams.create({ orig: { x: 0, y: 0, z: 0 }, tileWidth: T, tileHeight: T, maxTiles: 512, maxPolys: 1024 }))) throw new Error('initTiled');
      query = new L.NavMeshQuery(mesh, { maxNodes: 2048 });
      crowd = new L.Crowd(mesh, { maxAgents: MAX_AGENTS, maxAgentRadius: 0.6 });
      ctx = new L.RecastBuildContext();
    } catch (e) { failed = true; console.warn('fusion: recast indisponible, ancien système', e); }
  }

  /* ---- sonder un carré, puis en faire un morceau de navmesh ---- */
  function newJob(tx, tz) { return { tx, tz, i: 0, w: 0, ys: new Float32Array(N * N).fill(NaN) }; }
  function probe(j, until) {
    const x0 = j.tx * T - PAD * G, z0 = j.tz * T - PAD * G;
    while (j.i < N * N) {
      const x = x0 + (j.i % N) * G, z = z0 + Math.floor(j.i / N) * G;
      if (!env.noWalk(x, z)) { const y = env.ground(x, z); if (env.okY(y)) j.ys[j.i] = y; }
      j.i++;
      if ((j.i & 15) === 0 && performance.now() > until) return false;
    }
    // les obstacles minces (murets, poteaux, grilles) : un rayon à hauteur de hanche entre deux points voisins
    while (j.w < N * N) {
      const c = j.w % N, r = Math.floor(j.w / N), y = j.ys[j.w], x = x0 + c * G, z = z0 + r * G;
      if (y === y) for (const q of [c < N - 1 ? j.w + 1 : -1, r < N - 1 ? j.w + N : -1]) {
        if (q < 0) continue;
        const y2 = j.ys[q]; if (y2 !== y2) continue;
        if (!env.clear(x, z, x0 + (q % N) * G, z0 + Math.floor(q / N) * G, Math.max(y, y2))) { j.ys[j.w] = NaN; break; }
      }
      j.w++;
      if ((j.w & 15) === 0 && performance.now() > until) return false;
    }
    return true;
  }
  function buildTile(j) {
    const t0 = performance.now(), x0 = j.tx * T - PAD * G, z0 = j.tz * T - PAD * G, pos = [], idx = [];
    const vid = new Int32Array(N * N).fill(-1);
    const v = k => { if (vid[k] < 0) { vid[k] = pos.length / 3; pos.push(x0 + (k % N) * G, j.ys[k], z0 + Math.floor(k / N) * G); } return vid[k]; };
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
      const a = r * N + c, b = a + 1, d = a + N, e = d + 1, ys = j.ys;
      const mn = Math.min(ys[a], ys[b], ys[d], ys[e]), mx = Math.max(ys[a], ys[b], ys[d], ys[e]);
      if (!(mx - mn <= 0.32)) continue;                       // (un trou, ou une marche trop haute)
      idx.push(v(a), v(d), v(e), v(a), v(e), v(b));
    }
    let data = null;
    if (idx.length) {
      const va = new L.VerticesArray(), ta = new L.TrianglesArray(), ch = new L.RecastChunkyTriMesh();
      va.copy(pos); ta.copy(idx);
      if (ch.init(va, ta, idx.length / 3, 256)) {
        const res = L.generateTileNavMeshData(va, ta, rc, ch, { x: j.tx, y: j.tz, bmin: [j.tx * T, -3, j.tz * T], bmax: [(j.tx + 1) * T, 4, (j.tz + 1) * T] }, { buildBvTree: true }, false, ctx);
        if (res.success && res.data) data = res.data;
      }
      ch.destroy(); va.destroy(); ta.destroy();
    }
    dropTile(j.tx, j.tz);
    let ref = 0;
    if (data) { const r = mesh.addTile(data, L.Detour.DT_TILE_FREE_DATA, 0); if (L.statusFailed(r.status)) data.destroy(); else ref = r.tileRef; }
    tiles.set(key(j.tx, j.tz), { tx: j.tx, tz: j.tz, ref, t: performance.now() });
    const ms = performance.now() - t0; st.built++; st.buildMs += ms; st.buildMax = Math.max(st.buildMax, ms); st.tiles = tiles.size;
  }
  function dropTile(tx, tz) { const o = tiles.get(key(tx, tz)); if (o) { if (o.ref) mesh.removeTile(o.ref); tiles.delete(key(tx, tz)); } }
  function pick(pos, now) {
    const px = Math.floor(pos.x / T), pz = Math.floor(pos.z / T), n = Math.ceil(REACH / T);
    let best = null, bd = 1e9;
    for (let dx = -n; dx <= n; dx++) for (let dz = -n; dz <= n; dz++) {
      const tx = px + dx, tz = pz + dz, cx = (tx + 0.5) * T, cz = (tz + 0.5) * T;
      let d = Math.hypot(cx - pos.x, cz - pos.z); if (d > REACH) continue;
      const o = tiles.get(key(tx, tz));
      if (o) { if (now - o.t < STALE) continue; d += 1000; }  // d'abord ce qui manque
      if (d < bd && env.areaLoaded(cx, cz, T / 2 + 2)) { bd = d; best = [tx, tz]; }
    }
    return best;
  }

  /* ---- chemins ---- */
  const near = (x, y, z) => { const r = query.findNearestPoly({ x, y, z }, { halfExtents: HALF }); return r.success && r.nearestRef ? r.nearestPoint : null; };
  // chemin complet de a à b, découpé en morceaux de 2 m au plus (les coins restent des points du chemin), ou null
  function path(a, b) {
    if (!query) return null;
    const s = near(a[0], a[1], a[2]), e = near(b[0], b[1], b[2]); if (!s || !e) return null;
    const r = query.computePath(s, e, { halfExtents: HALF, maxPathPolys: 256, maxStraightPathPoints: 128 });
    if (!r.success || !r.path || r.path.length < 2) return null;
    const last = r.path[r.path.length - 1]; if (Math.hypot(last.x - e.x, last.z - e.z) > 0.6) return null;
    const pts = [[a[0], a[1], a[2]]]; let len = 0;
    for (const q of r.path) {
      const p = pts[pts.length - 1], d = Math.hypot(q.x - p[0], q.z - p[2]); if (d < 0.15) continue;
      const n = Math.ceil(d / 2); len += d;
      for (let k = 1; k <= n; k++) {
        const x = p[0] + (q.x - p[0]) * k / n, z = p[2] + (q.z - p[2]) * k / n, g = env.ground(x, z), yl = p[1] + (q.y - p[1]) * k / n;
        pts.push([x, env.okY(g) && Math.abs(g - yl) < 0.5 ? g : yl, z]);
      }
    }
    if (pts.length < 2) return null;
    pts.nav = true; pts.len = len; return pts;
  }
  // une promenade depuis a : un but à 15-45 m, plutôt devant soi (h : direction, ou null), qu'on peut vraiment atteindre
  function wander(a, h, bad) {
    if (!query) return null;
    for (let t = 0; t < 7; t++) {
      const side = Math.random() < 0.5 ? 1 : -1;
      const an = h == null ? Math.random() * Math.PI * 2 : h + side * (t < 4 ? Math.random() * 1.4 : Math.random() * 2.4);
      const d = (15 + Math.random() * 30) * (t < 4 ? 1 : 0.55), x = a[0] + Math.sin(an) * d, z = a[2] + Math.cos(an) * d;
      const r = query.findNearestPoly({ x, y: a[1], z }, { halfExtents: { x: 5, y: 1.5, z: 5 } });
      if (!r.success || !r.nearestRef) continue;
      const q = r.nearestPoint; if (Math.hypot(q.x - a[0], q.z - a[2]) < 8) continue;
      const p = path(a, [q.x, q.y, q.z]);
      if (!p || p.len < 8 || p.len > 170 || (bad && p.some(bad))) continue;
      st.paths++; return p;
    }
    st.noPath++; return null;
  }

  /* ---- la foule : les passants s'évitent ---- */
  function release(p) { if (p.ag) { try { crowd.removeAgent(p.ag); } catch (e) {} p.ag = null; } }
  const at = (P, s) => { const n = P.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(s))), f = Math.max(0, Math.min(1, s - i)), a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  // le point du chemin à dist mètres devant s
  function ahead(P, s, dir, dist) {
    const n = P.length - 1; let c = at(P, s), i = dir > 0 ? Math.floor(s) + 1 : Math.ceil(s) - 1, left = dist;
    while (i >= 0 && i <= n) { const q = P[i], d = Math.hypot(q[0] - c[0], q[2] - c[2]); if (d >= left) { const f = left / d; return [c[0] + (q[0] - c[0]) * f, c[1], c[2] + (q[2] - c[2]) * f]; } left -= d; c = q; i += dir; }
    return c;
  }
  function drive(people, dt, pos) {
    let n = 0;
    for (const p of people) {
      const h = p.holder.position, on = p.path && !p.parked && !p.fixed && !p.benched && p.kind === 'human' && p.state !== 'flee' && p.state !== 'fall' && !(p.xg && p.xg.ph === 'cross') && Math.hypot(h.x - pos.x, h.z - pos.z) < AGENT_FAR;
      if (!on) { release(p); continue; }
      if (!p.ag) {
        if (crowd.getActiveAgentCount() >= MAX_AGENTS) continue;
        const q = near(h.x, h.y, h.z); if (!q || Math.hypot(q.x - h.x, q.z - h.z) > 0.5) continue;
        p.ag = crowd.addAgent(q, { radius: 0.32, height: 1.8, maxAcceleration: 8, maxSpeed: 2, collisionQueryRange: 3.5, pathOptimizationRange: 8, separationWeight: 1.2, updateFlags: 1 | 2 | 4, obstacleAvoidanceType: 2 });
        if (p.ag && p.ag.agentIndex < 0) p.ag = null;
        if (!p.ag) continue;
      }
      n++;
      if (p.state === 'walk') {
        const t = ahead(p.path, p.s, p.dir, 1.6), dx = t[0] - h.x, dz = t[2] - h.z, d = Math.hypot(dx, dz) || 1, v = p.speed;
        p.ag.maxSpeed = v * 1.15;
        p.ag.requestMoveVelocity({ x: dx / d * v, y: 0, z: dz / d * v });
      } else { p.ag.maxSpeed = 0.01; p.ag.requestMoveVelocity({ x: 0, y: 0, z: 0 }); }
    }
    st.agents = n;
    if (n && dt > 0) crowd.update(dt);
  }
  // où l'évitement a mené ce passant, et où il en est de son chemin (s)
  function follow(p) {
    if (!p.ag) return null;
    const q = p.ag.position(), P = p.path, n = P.length - 1, i0 = Math.max(0, Math.min(n - 1, Math.floor(p.s)));
    let bs = p.s, bd = 1e9;
    for (let k = 0; k < 4; k++) {
      const i = i0 + k * p.dir; if (i < 0 || i > n - 1) break;
      const a = P[i], b = P[i + 1], ex = b[0] - a[0], ez = b[2] - a[2], l2 = ex * ex + ez * ez || 1e-6;
      const f = Math.max(0, Math.min(1, ((q.x - a[0]) * ex + (q.z - a[2]) * ez) / l2)), d = Math.hypot(a[0] + ex * f - q.x, a[2] + ez * f - q.z);
      if (d < bd - 0.05) { bd = d; bs = i + f; }
    }
    const s = p.dir > 0 ? Math.max(p.s, bs) : Math.min(p.s, bs), e = p.dir > 0 ? P[n] : P[0];
    const arrived = Math.hypot(q.x - e[0], q.z - e[2]) < 0.5 && (p.dir > 0 ? s > n - 1.01 : s < 1.01);
    return { x: q.x, z: q.z, s: arrived ? (p.dir > 0 ? n : 0) : s, off: bd };
  }

  window.__fwNav = {
    mode: MODE,
    get on() { return MODE === 'recast' && !!crowd && !failed; },
    // le carré sous ce point est prêt
    has(x, z) { const o = tiles.get(key(Math.floor(x / T), Math.floor(z / T))); return !!(o && o.ref); },
    path, wander, release, follow, at,
    // à chaque pas du jeu : e = { ground, okY, noWalk, clear, areaLoaded }
    tick(e, pos, people, dt) {
      if (MODE !== 'recast' || failed) return;
      env = e;
      if (!crowd) { start(); return; }
      const t0 = performance.now();
      try {
        drive(people, dt, pos);
        const t1 = performance.now();
        if (!job && t0 > nextScan) { const b = pick(pos, t0); if (b) job = newJob(b[0], b[1]); else nextScan = t0 + 700; }
        if (job && probe(job, t1 + BUDGET)) { if (performance.now() - t1 < BUDGET * 0.5) { buildTile(job); job = null; } }
        if (tiles.size > 480 || (st.ticks & 255) === 0) for (const o of [...tiles.values()]) if (Math.hypot((o.tx + 0.5) * T - pos.x, (o.tz + 0.5) * T - pos.z) > KEEP) dropTile(o.tx, o.tz);
      } catch (x) { job = null; if (errs++ < 3) console.warn('fusion: recast', x); if (errs > 20) { failed = true; for (const p of people) p.ag = null; } }
      const ms = performance.now() - t0; st.ticks++; st.tickMs += ms; st.tickMax = Math.max(st.tickMax, ms);
    },
    get stats() { return Object.assign({ mode: MODE, on: this.on, failed, errs, missing: env && L ? !!job : null }, st, { tickAvg: st.ticks ? Math.round(st.tickMs / st.ticks * 1000) / 1000 : 0, buildAvg: st.built ? Math.round(st.buildMs / st.built * 100) / 100 : 0 }); },
    resetStats() { st.tickMs = st.tickMax = st.ticks = st.built = st.buildMs = st.buildMax = 0; },
  };
})();
