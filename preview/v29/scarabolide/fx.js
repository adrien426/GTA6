'use strict';
// Effets : particules, traînées, traces de pneus, explosion de but, halo lumineux et flou de vitesse.
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const DYN = THREE.DynamicDrawUsage;
const FIRE = [new THREE.Color(1, 0.86, 0.46), new THREE.Color(1, 0.5, 0.1), new THREE.Color(0.8, 0.2, 0.03)], SOOT = new THREE.Color(0.09, 0.08, 0.08);

// Un seul nuage de points pour tout : k = 0 additif (étincelle), k = 1 opaque (fumée, terre).
class Parts {
  constructor(scene, n = 1100) {
    this.n = n; this.i = 0; this.live = 0; this.d = Array.from({ length: n }, () => ({ t: 0, l: 1 }));
    const g = this.g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(DYN); g.setAttribute(k, a); return a; };
    this.pos = A('position', 3); this.col = A('col', 4); this.siz = A('siz', 3);
    const puff = canvasTex(128, 64, c => {
      let r = c.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(0.25, '#aaa'); r.addColorStop(1, '#000'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); c.fillStyle = '#000'; c.fillRect(64, 0, 64, 64); c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 26; k++) { const a = Math.random() * 6.28, q = Math.random() * 15, x = 96 + Math.cos(a) * q, y = 32 + Math.sin(a) * q, s = 7 + Math.random() * 8; r = c.createRadialGradient(x, y, 0, x, y, s); r.addColorStop(0, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); }
    }, false, true);
    this.u = { map: { value: puff }, h: { value: 400 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 col;attribute vec3 siz;uniform float h;varying vec4 c;varying vec2 k;void main(){c=col;k=siz.yz;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(siz.x*h*projectionMatrix[1][1]/max(.1,-p.z),h*.6);}',
      fragmentShader: 'uniform sampler2D map;varying vec4 c;varying vec2 k;void main(){vec2 u=gl_PointCoord-.5;float s=sin(k.y),q=cos(k.y);u=vec2(u.x*q-u.y*s,u.x*s+u.y*q);if(max(abs(u.x),abs(u.y))>.5)discard;float a=texture2D(map,vec2((u.x+.5)*.5+(k.x>.3?.5:0.),u.y+.5)).r*c.a;gl_FragColor=vec4(c.rgb*a,a*k.x);}'
    });
    this.m = new THREE.Points(g, m); this.m.frustumCulled = false; this.m.renderOrder = 8; scene.add(this.m);
  }
  // o : vie, tailles début et fin, opacité, gravité, frein, k
  emit(x, y, z, vx, vy, vz, c, l = 0.5, s0 = 0.3, s1 = 0.05, a = 1, k = 0, gr = 0, dr = 1) {
    const e = this.d[this.i = (this.i + 1) % this.n]; e.x = x; e.y = y; e.z = z; e.vx = vx; e.vy = vy; e.vz = vz; e.r = c.r; e.g = c.g; e.b = c.b; e.t = e.l = l; e.s0 = s0; e.s1 = s1; e.a = a; e.k = k; e.gr = gr; e.dr = dr; e.w = Math.random() * 6.28;
  }
  burst(p, n, sp, c, l, s0 = 0.35, s1 = 0.04, gr = 12, k = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = rnd(), q = Math.sqrt(1 - u * u), v = sp * (0.35 + Math.random() * 0.65); this.emit(p.x, p.y, p.z, Math.cos(a) * q * v, u * v, Math.sin(a) * q * v, c, l * (0.6 + Math.random() * 0.6), s0, s1, 1, k, gr, 1.2); } }
  smoke(p, n, sp, c, l, s = 1.6, a = 0.5) { for (let i = 0; i < n; i++) this.emit(p.x + rnd(0.6), p.y + rnd(0.5), p.z + rnd(0.6), rnd(sp), Math.random() * sp * 0.8, rnd(sp), c, l * (0.7 + Math.random() * 0.6), s * 0.5, s * (1.4 + Math.random()), a, 1, -0.8, 2.2); }
  step(dt) {
    const P = this.pos.array, C = this.col.array, S = this.siz.array; let n = 0;
    for (const e of this.d) {
      if (e.t <= 0) continue; e.t -= dt; if (e.t <= 0) continue;
      const q = Math.exp(-e.dr * dt); e.vx *= q; e.vz *= q; e.vy = e.vy * q - e.gr * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; if (e.y < 0.05) { e.y = 0.05; e.vy *= -0.4; }
      const f = 1 - e.t / e.l, a = e.a * (e.k > 0.3 ? Math.min(1, f * 8) * (1 - f) : 1 - f * f);
      P[n * 3] = e.x; P[n * 3 + 1] = e.y; P[n * 3 + 2] = e.z; C[n * 4] = e.r; C[n * 4 + 1] = e.g; C[n * 4 + 2] = e.b; C[n * 4 + 3] = a; S[n * 3] = e.s0 + (e.s1 - e.s0) * f; S[n * 3 + 1] = e.k; S[n * 3 + 2] = e.w; n++;
    }
    this.g.setDrawRange(0, n); this.pos.needsUpdate = this.col.needsUpdate = this.siz.needsUpdate = true;
  }
  // boule de feu : des bouffées orange à cœur clair qui gonflent, puis une colonne de fumée noire qui monte
  fireball(p, s = 1) {
    for (let i = 0, n = 22 * s | 0; i < n; i++) { const a = Math.random() * 6.283, v = (3 + Math.random() * 9) * s; this.emit(p.x + rnd(0.7 * s), p.y + rnd(0.5 * s), p.z + rnd(0.7 * s), Math.cos(a) * v, Math.random() * v * 0.85, Math.sin(a) * v, FIRE[1 + i % 2], 0.32 + Math.random() * 0.45, 0.9 * s, 3.9 * s, 0.55, 0.42, -3, 3.6); if (!(i % 4)) this.emit(p.x, p.y + 0.3, p.z, Math.cos(a) * v * 0.4, v * 0.3, Math.sin(a) * v * 0.4, FIRE[0], 0.18 + Math.random() * 0.14, 1.4 * s, 2.6 * s, 0.7, 0, 0, 3); }
    for (let i = 0, n = 16 * s | 0; i < n; i++) this.emit(p.x + rnd(1.1 * s), p.y + rnd(0.6), p.z + rnd(1.1 * s), rnd(3), 2.2 + Math.random() * 4.2, rnd(3), SOOT, 1.7 + Math.random() * 1.5, 1.5 * s, 6.4 * s, 0.85, 1, -1.8, 1.3);
  }
  clear() { for (const e of this.d) e.t = 0; }
}

// Épave d'une voiture pulvérisée : ses roues et des morceaux de carrosserie volent, rebondissent puis disparaissent ;
// une trace noire reste un moment sur le sol.
class Wreck {
  constructor(scene) {
    this.scene = scene; this.bits = []; this.next = 0; this.box = new THREE.BoxGeometry(1, 1, 1); this.mats = {};
    const tex = canvasTex(128, 128, g => {
      const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(6,5,4,.9)'); r.addColorStop(0.5, 'rgba(12,9,7,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 46; k++) { const a = Math.random() * 6.283, q = 18 + Math.random() * 22, e = q + 8 + Math.random() * 20; g.strokeStyle = `rgba(8,6,4,${0.2 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 2.5; g.beginPath(); g.moveTo(64 + Math.cos(a) * q, 64 + Math.sin(a) * q); g.lineTo(64 + Math.cos(a) * e, 64 + Math.sin(a) * e); g.stroke(); }
    });
    this.marks = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 1; scene.add(m); return { m, t: 0 }; });
  }
  // `hex` : la peinture de la voiture, pour les morceaux de carrosserie
  wreck(car, hex) {
    const u = car.mesh.userData; if (!u.wheels) return;
    car.mesh.updateMatrixWorld(true);
    const out = new V3(), add = (o, r) => {
      out.copy(o.position).sub(car.p).setY(0); if (out.lengthSq() < 0.01) out.set(rnd(), 0, rnd()); out.normalize();
      const v = new V3().copy(car.v).multiplyScalar(0.4).addScaledVector(out, 5 + Math.random() * 11); v.y += 7 + Math.random() * 9;
      o.castShadow = true; this.scene.add(o); this.bits.push({ o, v, r, t: 0, s: o.scale.clone(), a: new V3(rnd(), rnd(), rnd()).normalize(), w: 6 + Math.random() * 12 });
    };
    for (const w of u.wheels) { const o = w.r.clone(); w.r.getWorldPosition(o.position); w.r.getWorldQuaternion(o.quaternion); w.r.getWorldScale(o.scale); add(o, 0.42); }
    const m = this.mats[hex] || (this.mats[hex] = new THREE.MeshStandardMaterial({ color: lin(hex), metalness: 0.55, roughness: 0.32 }));
    // capot, deux portières, aileron, pare-chocs
    for (const [sx, sy, sz, ox, oy, oz] of [[1.15, 0.07, 0.85, 0, 0.45, 0.85], [0.08, 0.5, 1.05, 0.78, 0.1, 0], [0.08, 0.5, 1.05, -0.78, 0.1, 0], [1.3, 0.08, 0.28, 0, 0.6, -1.2], [1.45, 0.26, 0.2, 0, -0.05, 1.45]]) {
      const o = new THREE.Mesh(this.box, m); o.scale.set(sx, sy, sz); o.position.set(ox, oy, oz).applyQuaternion(car.q).add(car.p); o.quaternion.copy(car.q); add(o, Math.max(0.08, sy / 2));
    }
    if (car.p.y < 2.2) { const k = this.marks[this.next = (this.next + 1) % this.marks.length], d = 5.5 + Math.random() * 2; k.t = 12; k.m.position.set(car.p.x, 0.028, car.p.z); k.m.rotation.z = Math.random() * 6.28; k.m.scale.set(d, d, 1); k.m.visible = true; }
  }
  step(dt) {
    for (let k = this.bits.length - 1; k >= 0; k--) {
      const b = this.bits[k], p = b.o.position; b.t += dt;
      b.v.y -= TUNE.g * dt; p.addScaledVector(b.v, dt);
      if (p.y < b.r) { p.y = b.r; if (b.v.y < 0) b.v.y *= -0.36; const f = Math.exp(-3 * dt); b.v.x *= f; b.v.z *= f; b.w *= f; }
      if (Math.abs(p.x) > AR.W - 1) { p.x = Math.sign(p.x) * (AR.W - 1); b.v.x *= -0.4; }
      const end = Math.abs(p.x) < AR.GW - 1 ? AR.L + AR.GD - 1 : AR.L - 1;
      if (Math.abs(p.z) > end) { p.z = Math.sign(p.z) * end; b.v.z *= -0.4; }
      b.o.rotateOnWorldAxis(b.a, b.w * dt);
      if (b.t > 2.7) b.o.scale.copy(b.s).multiplyScalar(Math.max(0.001, 1 - (b.t - 2.7) / 0.6));
      if (b.t > 3.3) { this.scene.remove(b.o); this.bits.splice(k, 1); }
    }
    for (const k of this.marks) if (k.t > 0) { k.t -= dt; k.m.material.opacity = Math.min(1, k.t / 4) * 0.85; k.m.visible = k.t > 0; }
  }
  clear() { for (const b of this.bits) this.scene.remove(b.o); this.bits.length = 0; for (const k of this.marks) { k.t = 0; k.m.visible = false; } }
}

// Rubans lumineux laissés par les roues à pleine vitesse et par le ballon frappé fort.
// Ceux de `face` se tournent vers la caméra et s'effacent quand on les regarde dans leur axe, où ils s'ouvriraient en éventail.
// Près de la caméra ils s'effacent (d'autant plus tôt qu'ils sont larges) pour ne pas couvrir l'écran.
class Ribbons {
  constructor(scene, n = 14, k = 26) {
    this.n = n; this.k = k; this.face = new Set(); this.pts = Array.from({ length: n }, () => Array.from({ length: k }, () => ({ p: new V3(0, -9, 0), s: new V3(), a: 0 })));
    const g = this.g = new THREE.BufferGeometry(), I = [], A = (name, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * k * 2 * s), s).setUsage(DYN); g.setAttribute(name, a); return a; };
    this.pos = A('position', 3); this.al = A('col', 4); this.tg = A('tg', 3); this.hw = A('hw', 2);
    for (let r = 0; r < n; r++) for (let i = 0; i < k - 1; i++) { const a = (r * k + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I);
    this.col = Array.from({ length: n }, () => new THREE.Color(1, 1, 1));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 col;attribute vec3 tg;attribute vec2 hw;varying vec4 c;void main(){c=col;vec4 v=modelViewMatrix*vec4(position,1.);if(hw.x!=0.){vec3 t=mat3(modelViewMatrix)*tg,d=cross(t,v.xyz);float l=length(d),n=length(t)*length(v.xyz);if(l>1e-5){v.xyz+=d/l*hw.x;c.a*=1.-smoothstep(.82,.99,sqrt(max(0.,1.-l*l/(n*n))));}}c.a*=smoothstep(hw.y*3.,hw.y*12.,-v.z);gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec4 c;void main(){gl_FragColor=vec4(c.rgb*c.a,1.);}' })); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m);
  }
  add(r, p, side, w, on, dt) {
    const L = this.pts[r], h = L[0], f = Math.exp(-3.2 * dt); for (const q of L) q.a *= f;
    if (L[1].p.distanceToSquared(p) > 0.36) { const e = L.pop(); e.a = 0; L.unshift(e); }
    L[0].p.copy(p); L[0].s.copy(side).multiplyScalar(w); L[0].a = on; if (L[1].p.distanceToSquared(p) > 60) for (let i = 1; i < L.length; i++) { L[i].p.copy(p); L[i].a = 0; }
  }
  flush() {
    const P = this.pos.array, A = this.al.array, T = this.tg.array, H = this.hw.array; let v = 0;
    for (let r = 0; r < this.n; r++) {
      const L = this.pts[r], c = this.col[r], face = this.face.has(r);
      for (let i = 0; i < this.k; i++) {
        const e = L[i], a = e.a * (1 - i / (this.k - 1)), w = e.s.length(), from = L[i ? i : 1].p, to = L[i ? i - 1 : 0].p;
        for (const side of [1, -1]) {
          const o = face ? 0 : side; P[v * 3] = e.p.x + e.s.x * o; P[v * 3 + 1] = e.p.y + e.s.y * o; P[v * 3 + 2] = e.p.z + e.s.z * o;
          A[v * 4] = c.r; A[v * 4 + 1] = c.g; A[v * 4 + 2] = c.b; A[v * 4 + 3] = a;
          T[v * 3] = to.x - from.x; T[v * 3 + 1] = to.y - from.y; T[v * 3 + 2] = to.z - from.z; H[v * 2] = face ? w * side : 0; H[v * 2 + 1] = w; v++;
        }
      }
    }
    this.pos.needsUpdate = this.al.needsUpdate = this.tg.needsUpdate = this.hw.needsUpdate = true;
  }
  clear() { for (const L of this.pts) for (const e of L) { e.a = 0; e.p.set(0, -9, 0); } }
}

// Traces au sol (gomme d'un dérapage, ou roues dans la neige et le sable), tampon circulaire, effacement progressif
// dans le shader. `o` : durée en secondes, longueur mini et maxi d'un segment (au carré), couleur et opacité (look).
class Skids {
  constructor(scene, n = 420, o = {}) {
    this.min = o.min ?? 0.12; this.max = o.max ?? 9; this.n = n; this.i = 0; this.last = {}; const g = this.g = new THREE.BufferGeometry(), I = []; this.pos = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(DYN); this.t = new THREE.BufferAttribute(new Float32Array(n * 8).fill(-99), 2).setUsage(DYN); g.setAttribute('position', this.pos); g.setAttribute('t', this.t);
    for (let k = 0; k < n; k++) I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2); g.setIndex(I); this.u = { now: { value: 0 }, col: { value: new V3(0.035, 0.045, 0.02) }, al: { value: 0.42 }, fade: { value: o.fade ?? 7 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec2 t;uniform float now,fade;varying float a;varying float e;void main(){a=clamp(1.-(now-t.x)/fade,0.,1.);e=t.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 col;uniform float al;varying float a;varying float e;void main(){gl_FragColor=vec4(col,a*al*smoothstep(1.,.55,abs(e)));}' })); this.m.frustumCulled = false; this.m.renderOrder = 1; scene.add(this.m);
  }
  mark(id, x, z, sx, sz, now) {
    const l = this.last[id]; if (l && now - l.now < 0.2) { const d = (x - l.x) ** 2 + (z - l.z) ** 2; if (d < this.min) { l.now = now; return; } if (d < this.max) { const k = this.i = (this.i + 1) % this.n, P = this.pos.array, T = this.t.array; P.set([l.x + l.sx, 0.022, l.z + l.sz, l.x - l.sx, 0.022, l.z - l.sz, x + sx, 0.022, z + sz, x - sx, 0.022, z - sz], k * 12); T.set([now, 1, now, -1, now, 1, now, -1], k * 8); this.pos.needsUpdate = this.t.needsUpdate = true; } }
    this.last[id] = { x, z, sx, sz, now };
  }
  clear() { this.t.array.fill(-99); this.t.needsUpdate = true; this.last = {}; }
}

// Explosion de but : éclats hexagonaux, onde de choc, boule de lumière.
class Boom {
  constructor(scene) {
    this.t = 9; const n = this.n = 110; const g = new THREE.CylinderGeometry(0.42, 0.42, 0.09, 6); this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.4, emissive: 0xffffff });
    this.sh = new THREE.InstancedMesh(g, this.mat, n); this.sh.frustumCulled = false; this.sh.visible = false; scene.add(this.sh); this.d = Array.from({ length: n }, () => ({ p: new V3(), v: new V3(), a: new V3(), w: 0, s: 1 }));
    const S = f => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, a: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec3 n,v;varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec3 n,v;varying vec2 u;uniform vec3 c;uniform float a;void main(){${f}}` });
    this.wave = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), S('float f=pow(1.-abs(dot(normalize(n),normalize(v))),4.5);gl_FragColor=vec4((c+f*.4)*f*a,1.);'));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 6, 1), S('float r=length(u-.5)*2.;gl_FragColor=vec4((c+.25)*a*smoothstep(.72,1.,r),1.);')); this.ring.rotation.x = -Math.PI / 2; this.core = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S('float r=length(u-.5)*2.;float g=pow(max(0.,1.-r),2.2);gl_FragColor=vec4((c+g)*g*a,1.);'));
    // colonne de lumière et seconde onde au sol, réservées aux buts
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1, 1, 28, 1, true), S('float k=1.-u.y;float f=pow(abs(dot(normalize(n),normalize(v))),1.5);gl_FragColor=vec4((c*1.2+k*k*k*.5)*k*f*a,1.);'));
    this.ring2 = new THREE.Mesh(this.ring.geometry, this.ring.material.clone()); this.ring2.rotation.x = -Math.PI / 2;
    this.all = [this.wave, this.ring, this.core, this.beam, this.ring2];
    for (const m of this.all) { m.visible = false; m.renderOrder = 9; m.frustumCulled = false; scene.add(m); } this.o = new THREE.Object3D();
  }
  fire(p, color, power = 1, side = 0) {
    this.t = 0; this.pw = power; this.mat.color.copy(color); this.mat.emissive.copy(color).multiplyScalar(0.8); for (const m of this.all) { m.position.copy(p); m.material.uniforms.c.value.copy(color); m.material.uniforms.a.value = 0; m.visible = power > 1 || (m !== this.beam && m !== this.ring2); } this.ring.position.y = 0.3; this.ring2.position.y = 0.45; this.sh.visible = true;
    for (const e of this.d) { e.p.copy(p).add(_a.set(rnd(1.4), rnd(1.4), rnd(1.4))); e.v.set(rnd(), rnd() * 0.8 + 0.45, rnd() - side * 0.7).normalize().multiplyScalar((10 + Math.random() * 30) * power); e.a.set(rnd(), rnd(), rnd()).normalize(); e.w = rnd(14); e.s = (0.35 + Math.random() * 1.1) * power; }
  }
  step(dt, cam) {
    if (this.t > 3) return; this.t += dt; const t = this.t, w = this.pw;
    this.d.forEach((e, k) => { e.v.y -= 16 * dt; e.v.multiplyScalar(1 - 0.7 * dt); e.p.addScaledVector(e.v, dt); if (e.p.y < 0.2) { e.p.y = 0.2; e.v.y *= -0.45; e.v.x *= 0.7; e.v.z *= 0.7; } this.o.position.copy(e.p); this.o.quaternion.setFromAxisAngle(e.a, e.w * t); this.o.scale.setScalar(e.s * clamp((2.6 - t) * 1.6, 0.0001, 1)); this.o.updateMatrix(); this.sh.setMatrixAt(k, this.o.matrix); }); this.sh.instanceMatrix.needsUpdate = true;
    this.wave.scale.setScalar(1 + 34 * w * (1 - Math.exp(-3.4 * t))); this.wave.material.uniforms.a.value = (w > 1 ? 1 : 0.45) * (cam.position.distanceTo(this.wave.position) < this.wave.scale.x ? 0.22 : 1) * Math.exp(-3.1 * t); this.ring.scale.setScalar(1 + 44 * w * (1 - Math.exp(-2.8 * t))); this.ring.material.uniforms.a.value = 0.9 * Math.exp(-3.4 * t); this.core.scale.setScalar((9 + 16 * t) * w); this.core.quaternion.copy(cam.quaternion); this.core.material.uniforms.a.value = 2.2 * Math.exp(-4.6 * t);
    const h = 46 * w * (1 - Math.exp(-7 * t)) + 0.1, r = (2 + 4 * (1 - Math.exp(-2 * t))) * w; this.beam.scale.set(r, h, r); this.beam.position.y = h / 2; this.beam.material.uniforms.a.value = 1.6 * Math.exp(-2 * t);
    const t2 = Math.max(0, t - 0.22); this.ring2.scale.setScalar(1 + 30 * w * (1 - Math.exp(-2.2 * t2))); this.ring2.material.uniforms.a.value = t2 ? 0.75 * Math.exp(-2.6 * t2) : 0;
    if (t > 2.7) { this.sh.visible = false; for (const m of this.all) m.visible = false; this.t = 9; }
  }
}

// Halos des projecteurs, en un seul appel de dessin
function lampHalos(scene, W) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W.halos.flatMap(h => h.slice(0, 3)), 3));
  const u = { h: { value: 400 }, k: { value: 1 } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(24.*h*projectionMatrix[1][1]*.5/max(1.,-p.z),h*.5);}', fragmentShader: 'uniform float k;void main(){vec2 u=gl_PointCoord-.5;float r=length(u)*2.,a=pow(max(0.,1.-r),3.)*.55+max(0.,1.-r)*exp(-abs(u.y)*60.)*.22;gl_FragColor=vec4(vec3(1.,.95,.85)*a*k,1.);}' })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return u; // rangé dans le décor : libéré avec lui
}

// Finition d'image : copie de l'écran, halo sur deux échelles, flou radial, contraste, vignettage.
class Post {
  constructor(r) {
    this.r = r; this.speed = 0; this.flash = 0; this.fc = new THREE.Color(1, 1, 1); const o = { depthBuffer: false, stencilBuffer: false, format: THREE.RGBAFormat }; this.rt = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(4, 4, o));
    const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (un, f, x = {}) => new THREE.ShaderMaterial({ uniforms: un, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: V, fragmentShader: 'varying vec2 u;' + f, ...x }), U = v => ({ value: v }); this.at = new THREE.Vector2();
    this.bright = M({ t: U(null), px: U(new THREE.Vector2()) }, 'uniform sampler2D t;uniform vec2 px;vec3 b(vec2 o){vec3 c=texture2D(t,u+o*px).rgb;float l=max(dot(c,vec3(.32,.5,.18)),max(c.r,c.b)*.8);return c*smoothstep(.76,1.,l);}void main(){gl_FragColor=vec4((b(vec2(-1.,-1.))+b(vec2(1.,-1.))+b(vec2(-1.,1.))+b(vec2(1.,1.)))*.25,1.);}');
    this.blur = M({ t: U(null), d: U(new THREE.Vector2()) }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    this.fin = M({ t: U(null), a: U(null), b: U(null), s: U(0), f: U(new THREE.Vector4()) }, `uniform sampler2D t,a,b;uniform float s;uniform vec4 f;void main(){vec2 q=u-.5;float r=dot(q,q);vec3 c=texture2D(t,u).rgb;
      if(s>.01){vec2 d=q*s*smoothstep(.03,.3,r)*.1;c=(c*1.4+texture2D(t,u-d*.3).rgb+texture2D(t,u-d*.6).rgb+texture2D(t,u-d).rgb)/4.4;}
      vec3 g=texture2D(a,u).rgb*.38+texture2D(b,u).rgb*.62;c=1.-(1.-c)*(1.-min(g,1.));
      c=mix(c,c*c*(3.-2.*c),.22);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.1);c*=1.-r*.62;c+=f.rgb*f.a;gl_FragColor=vec4(c,1.);}`);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  size() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), w = this.w = s.x, h = this.h = s.y; if (this.tex) this.tex.dispose(); const t = this.tex = new THREE.DataTexture(null, w, h, THREE.RGBFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    [4, 4, 14, 14].forEach((k, i) => this.rt[i].setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)));
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  run() {
    const { rt, blur: B, fin: F } = this, r = this.r; r.copyFramebufferToTexture(this.at, this.tex); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const ac = r.autoClear; r.autoClear = false;
    this.bright.uniforms.t.value = this.tex; this.bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, rt[0]);
    for (const k of [0, 2]) { const w = rt[k].width, h = rt[k].height; B.uniforms.t.value = rt[0].texture; B.uniforms.d.value.set(1 / w, 0); this.pass(B, rt[k + 1]); B.uniforms.t.value = rt[k + 1].texture; B.uniforms.d.value.set(0, 1 / h); this.pass(B, rt[k]); if (k) { B.uniforms.t.value = rt[2].texture; B.uniforms.d.value.set(2.2 / w, 0); this.pass(B, rt[3]); B.uniforms.t.value = rt[3].texture; B.uniforms.d.value.set(0, 2.2 / h); this.pass(B, rt[2]); } }
    F.uniforms.t.value = this.tex; F.uniforms.a.value = rt[0].texture; F.uniforms.b.value = rt[2].texture; F.uniforms.s.value = this.speed; F.uniforms.f.value.set(this.fc.r, this.fc.g, this.fc.b, this.flash); this.pass(F, null); r.autoClear = ac; r.shadowMap.autoUpdate = sh;
  }
}
