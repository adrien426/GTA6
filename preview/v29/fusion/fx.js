// Fusion — l'ombre de contact sous les pieds des personnages (toi, les passants, les gens de la ville, les joueurs de foot).
// Avec les vraies ombres elle reste légère (le sombre juste sous les semelles) ; sans ombres (qualité basse, téléphone,
// mode économie), elle évite que les personnages aient l'air de flotter au-dessus du sol. Une seule forme dessinée en une
// fois pour tout le monde (instances), seulement près de la caméra.
(function () {
  'use strict';
  const MAX = 48, NEAR = 38;
  let B = null, scene = null, blob = null, mat = null, buf = null, fail = 0;
  const wait = setInterval(() => {
    if (window.__kitB && window.__kitB.scene && window.__game && window.__game.player) {
      clearInterval(wait);
      try { init(); } catch (e) { console.warn('fusion: ombres de contact', e); }
    }
  }, 500);
  function init() {
    B = window.__kitB; scene = B.scene;
    const t = new B.zo('fwBlobT', { width: 128, height: 128 }, scene, true), c = t.getContext();
    c.clearRect(0, 0, 128, 128);
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 63);
    g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.3, 'rgba(0,0,0,0.7)'); g.addColorStop(0.65, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    t.update(false); t.hasAlpha = true;
    mat = new B.ms('fwBlobM', scene);
    mat.diffuseTexture = t; mat.useAlphaFromDiffuseTexture = true;
    mat.disableLighting = true; mat.diffuseColor = new B.Ie(0, 0, 0); mat.emissiveColor = new B.Ie(0, 0, 0); mat.specularColor = new B.Ie(0, 0, 0);
    mat.disableDepthWrite = true; mat.zOffset = -4; mat.backFaceCulling = false; mat.alpha = 0.5;
    blob = B.yi.CreateGround('fwBlob', { width: 1, height: 1, subdivisions: 1 }, scene);
    blob.material = mat; blob.isPickable = false; blob.receiveShadows = false;
    blob.alwaysSelectAsActiveMesh = true; blob.doNotSyncBoundingInfo = true;
    buf = new Float32Array(16 * MAX);
    for (let i = 0; i < MAX; i++) { buf[i * 16 + 5] = 1; buf[i * 16 + 15] = 1; }
    blob.thinInstanceSetBuffer('matrix', buf, 16, false);
    blob.thinInstanceCount = 0; blob.isVisible = false;
    scene.onBeforeRenderObservable.add(() => { try { update(); } catch (e) { if (fail++ < 3) console.warn('fusion: ombres de contact', e); } });
  }
  let n = 0, cx = 0, cz = 0;
  function add(x, y, z, w) {
    if (n >= MAX) return;
    const dx = x - cx, dz = z - cz;
    if (dx * dx + dz * dz > NEAR * NEAR) return;
    const o = n * 16;
    buf[o] = w; buf[o + 10] = w;
    buf[o + 12] = x; buf[o + 13] = y + 0.03; buf[o + 14] = z;
    n++;
  }
  function groundBelow(x, y, z) {
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    if (!pe || !pe.raycast) return y;
    const r = pe.raycast(new B.S(x, y + 0.15, z), new B.S(x, y - 6, z));
    return r && r.hasHit ? r.hitPointWorld.y : null;
  }
  function update() {
    const cam = scene.activeCamera; if (!cam) return;
    const cp = cam.globalPosition || cam.position;
    cx = cp.x; cz = cp.z; n = 0;
    const G = window.__game, pl = G && G.player;
    // toi : l'ombre reste au sol quand tu sautes, et rétrécit avec la hauteur
    if (pl && pl.model && pl.model.body && !G.driving && !pl.swimming && pl.alive !== false && pl.model.body.isEnabled()) {
      const f = pl.model.body.getAbsolutePosition(), gy = groundBelow(f.x, f.y, f.z);
      if (gy != null) { const h = Math.max(0, f.y - gy); if (h < 4) add(f.x, gy, f.z, 0.95 * (1 - Math.min(0.55, h * 0.18))); }
    }
    // les habitants des quartiers, la foule, les joueurs, les combattants
    if (window.__fwLife && window.__fwLife.eachPerson) window.__fwLife.eachPerson((x, y, z, dog) => add(x, y, z, dog ? 0.6 : 0.9));
    // les gens de la ville (policiers, passants du jeu de base)
    const npcs = (G && G.npcs) || [];
    for (let i = 0; i < npcs.length && n < MAX; i++) {
      const p = npcs[i], b = p && p.model && p.model.body;
      if (!p.alive || !b || !b.isEnabled() || (p.model.meshes && p.model.meshes[0] && !p.model.meshes[0].isEnabled())) continue;
      const f = b.getAbsolutePosition(); add(f.x, f.y, f.z, 0.9);
    }
    blob.thinInstanceCount = n;
    blob.isVisible = n > 0;
    if (n) blob.thinInstanceBufferUpdated('matrix');
    // plus léger quand les vraies ombres sont allumées (elles dessinent déjà la silhouette au sol)
    const sh = B.shadow, light = sh && sh.getLight && sh.getLight();
    mat.alpha = light && light.shadowEnabled !== false ? 0.3 : 0.55;
  }
  // les matériaux des personnages : les vêtements en tissu mat (le coton ne brille pas comme du plastique), avec le léger
  // reflet doux du tissu sur les bords ; les cheveux un peu plus brillants. La peau et le reste ne changent pas.
  let tunedN = 0, lastMats = -1;
  function tuneMat(mt) {
    if (!mt || mt._fwTuned || !mt.getClassName || mt.getClassName() !== 'PBRMaterial') return;
    const nm = mt.name || '';
    if (!/^(ch\d+_|bodymat|hairmat)/i.test(nm)) return;
    mt._fwTuned = true;
    if (mt.metallicTexture || mt.reflectivityTexture || mt.microSurfaceTexture) return;   // le modèle a déjà ses réglages
    if (/hair/i.test(nm)) { mt.roughness = 0.5; tunedN++; }
    else if (/body1|outfit|cloth/i.test(nm)) {
      mt.metallic = 0; mt.roughness = Math.max(mt.roughness == null ? 0.7 : mt.roughness, 0.9);
      if (mt.sheen) { mt.sheen.isEnabled = true; mt.sheen.intensity = 0.2; mt.sheen.roughness = 0.6; if (mt.sheen.color) mt.sheen.color.set(1, 1, 1); }
      tunedN++;
    }
  }
  setInterval(() => {
    const sc = window.__kitB && window.__kitB.scene; if (!sc) return;
    const mats = sc.materials;
    if (mats.length === lastMats) return;
    lastMats = mats.length;
    // les modèles finissent de se charger (le chargeur règle leurs matériaux) : on passe juste après
    setTimeout(() => { try { for (const mt of sc.materials) tuneMat(mt); } catch (e) { if (fail++ < 3) console.warn('fusion: matériaux', e); } }, 600);
  }, 2000);
  // la pluie mouille la ville : les routes et les trottoirs deviennent plus sombres et brillants (le ciel s'y reflète),
  // puis ils sèchent doucement quand la pluie s'arrête (quelques minutes)
  const WET_RE = /asphalt|road|route|street|\brue\b|pave|pavé|sidewalk|trottoir|concrete|beton|béton|tarmac|parking/i;
  let wet = 0, wetT = 0, wetDone = -1, wetMats = [], wetN = -1;
  function collectWet(sc) {
    for (const mt of sc.materials) {
      if (!mt || mt._fwWet || !mt.getClassName || mt.getClassName() !== 'PBRMaterial' || !WET_RE.test(mt.name || '')) continue;
      if (mt.metallicTexture || mt.microSurfaceTexture || (mt.alpha != null && mt.alpha < 1)) continue;
      mt._fwWet = { r: mt.roughness == null ? 0.9 : mt.roughness, c: mt.albedoColor ? mt.albedoColor.clone() : null };
      wetMats.push(mt);
    }
    wetMats = wetMats.filter(mt => !mt.isDisposed || !mt._isDisposed);
  }
  setInterval(() => {
    const sc = scene; if (!sc) return;
    try {
      const st = window.__fwSky && window.__fwSky.state, wk = st && st.wk != null ? st.wk : 0;
      const rainK = Math.max(0, Math.min(1, (wk - 0.72) / 0.28));
      const now = performance.now(), dt = wetT ? Math.min(2, (now - wetT) / 1000) : 0; wetT = now;
      wet = rainK > 0.05 ? Math.min(1, wet + dt * rainK / 40) : Math.max(0, wet - dt / 180);
      if (sc.materials.length !== wetN) { wetN = sc.materials.length; collectWet(sc); for (const mt of wetMats) mt._fwWetAt = -1; }
      for (const mt of wetMats) {
        if (Math.abs((mt._fwWetAt == null ? -1 : mt._fwWetAt) - wet) < 0.02 && !(wet === 0 && mt._fwWetAt !== 0)) continue;
        const o = mt._fwWet, d = 1 - 0.3 * wet;
        mt.roughness = o.r + (Math.min(o.r, 0.3) - o.r) * wet;
        if (o.c && mt.albedoColor) mt.albedoColor.set(o.c.r * d, o.c.g * d, o.c.b * (d + 0.02 * wet));
        mt._fwWetAt = wet;
      }
      wetDone = wet;
    } catch (e) { if (fail++ < 3) console.warn('fusion: routes mouillées', e); }
  }, 500);
  // les sols en aplat des quartiers venus d'autres jeux (Port Ardent, Néo Cité, Palmera…) : une pelouse d'un seul vert pâle,
  // un bitume lisse comme du plastique. On garde exactement leur couleur, mais on y ajoute, au niveau du sol et vu d'en haut,
  // le grain d'une vraie herbe, d'un vrai bitume ou d'un vrai béton — projeté dans le monde, à deux échelles mêlées pour qu'on
  // ne voie pas de motif qui se répète. Les murs, les toits, les objets et tout ce qui a déjà sa texture ne changent pas.
  const GROUND_ON = !/[?&]ground=off/.test(location.search);
  const GTEX = { grass: { file: 'grass.jpg', avg: [0.398, 0.502, 0.268], scale: 0.42, amount: 0.8, chroma: 0.3 },
    asphalt: { file: 'asphalt.jpg', avg: [0.355, 0.351, 0.331], scale: 0.22, amount: 0.65, chroma: 0 },
    conc: { file: 'conc.jpg', avg: [0.468, 0.432, 0.358], scale: 0.3, amount: 0.5, chroma: 0.1 } };
  let GroundPlugin = null, groundN = 0, groundErr = 0;
  const gTex = {};
  function groundTex(kind) {
    if (gTex[kind]) return gTex[kind];
    const m = B.Gx('fwGround_' + kind, GTEX[kind].file, { rough: 1 });
    const t = m && m.albedoTexture;
    if (t) { t.wrapU = t.wrapV = 1; t.uScale = t.vScale = 1; t.anisotropicFilteringLevel = 8; }
    return (gTex[kind] = t || null);
  }
  function groundClass(sample) {
    if (GroundPlugin) return GroundPlugin;
    const MPB = sample && sample.sheen && Object.getPrototypeOf(sample.sheen.constructor);
    if (!MPB || !MPB.prototype || typeof MPB.prototype.getCustomCode !== 'function') return null;
    GroundPlugin = class extends MPB {
      constructor(mat, kind) {
        super(mat, 'FwGround', 250, { FWGROUND: false }, true, true);
        this._k = GTEX[kind]; this._t = groundTex(kind);
      }
      getClassName() { return 'FwGroundPlugin'; }
      prepareDefines(defines) { defines.FWGROUND = !!this._t; }
      isReadyForSubMesh() { return !this._t || this._t.isReady(); }
      getSamplers(samplers) { samplers.push('fwGroundTex'); }
      getUniforms() {
        return { ubo: [{ name: 'fwGround', size: 4, type: 'vec4' }, { name: 'fwGroundAvg', size: 3, type: 'vec3' }],
          fragment: 'uniform vec4 fwGround;\nuniform vec3 fwGroundAvg;' };
      }
      bindForSubMesh(ubo) {
        if (!this._t) return;
        const k = this._k;
        ubo.updateFloat4('fwGround', k.scale, k.amount, k.chroma, 0);
        ubo.updateFloat3('fwGroundAvg', k.avg[0], k.avg[1], k.avg[2]);
        ubo.setTexture('fwGroundTex', this._t);
      }
      getCustomCode(type) {
        if (type !== 'fragment') return null;
        return {
          CUSTOM_FRAGMENT_DEFINITIONS: '#ifdef FWGROUND\nuniform sampler2D fwGroundTex;\n#endif',
          CUSTOM_FRAGMENT_UPDATE_ALBEDO: `
#if defined(FWGROUND) && defined(NORMAL)
{
  float fwUp = smoothstep(0.6, 0.9, normalize(vNormalW).y) * (1.0 - smoothstep(1.2, 2.6, vPositionW.y));
  if (fwUp > 0.001) {
    vec2 fwUV = vPositionW.xz * fwGround.x;
    vec3 fwT = mix(texture2D(fwGroundTex, fwUV).rgb, texture2D(fwGroundTex, fwUV * 0.173 + vec2(0.37, 0.71)).rgb, 0.4) / max(fwGroundAvg, vec3(0.02));
    vec3 fwD = mix(vec3(dot(fwT, vec3(0.3333))), fwT, fwGround.z);
    surfaceAlbedo *= mix(vec3(1.0), clamp(fwD, vec3(0.4), vec3(1.7)), fwUp * fwGround.y);
  }
}
#endif
`,
        };
      }
    };
    return GroundPlugin;
  }
  // quelle matière pour un aplat ? (couleur d'origine du matériau, en valeurs linéaires)
  function groundKind(mt) {
    const c = mt.albedoColor; if (!c) return null;
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b), lum = (c.r + c.g + c.b) / 3;
    if (c.g > c.r * 1.15 && c.g > c.b * 1.1 && lum > 0.06) return 'grass';
    if (mx - mn < 0.06 && lum < 0.3 && lum > 0.02) return 'asphalt';
    if (mx - mn < 0.12 && lum >= 0.3 && lum < 0.95) return 'conc';
    return null;
  }
  function ground(mt) {
    if (!GROUND_ON || !mt || mt._fwGround !== undefined) return false;
    B = B || window.__kitB; scene = scene || (B && B.scene);
    if (!B || !B.Gx) return false;
    mt._fwGround = null;
    try {
      if (!mt.getClassName || mt.getClassName() !== 'PBRMaterial' || mt.albedoTexture || mt.unlit || mt.fillMode) return false;
      if ((mt.alpha != null && mt.alpha < 1) || mt.transparencyMode >= 2 || (mt.metallic != null && mt.metallic > 0.6)) return false;
      const kind = groundKind(mt); if (!kind) return false;
      const P = groundClass(mt); if (!P || !groundTex(kind)) return false;
      mt._fwGround = new P(mt, kind); groundN++;
      return true;
    } catch (e) { if (groundErr++ < 3) console.warn('fusion: sols', e); return false; }
  }
  window.__fwFx = { get blobs() { return n; }, get tuned() { return tunedN; }, get wet() { return Math.round(wet * 100) / 100; }, get wetMats() { return wetMats.map(m => m.name); },
    ground, get groundN() { return groundN; },
    test: { setWet(v) { wet = Math.max(0, Math.min(1, v)); }, groundKind } };
})();
