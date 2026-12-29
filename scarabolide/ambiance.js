'use strict';
// L'ambiance autour du terrain : drapeaux dans les tribunes, photographes derrière les cages, caméra sur câbles
// au-dessus de la verrière, confettis et feu d'artifice aux buts, battements de mains du public.

// petits volumes assemblés en une seule géométrie à couleurs par sommet
function mergeColored(parts) {
  const P = [], N = [], C = [];
  for (const [g, x, y, z, hex] of parts) {
    const n = g.toNonIndexed(), c = lin(hex); n.translate(x, y, z); P.push(...n.attributes.position.array); N.push(...n.attributes.normal.array);
    for (let i = 0; i < n.attributes.position.count; i++) C.push(c.r, c.g, c.b); g.dispose(); n.dispose();
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return out;
}

// des drapeaux aux couleurs des deux camps, tenus dans les gradins bas : hampe fixe, étoffe qui ondule
function makeFlags(w, seats) {
  const pos = [], uv = [], part = [], idx = [];
  const quad = (x0, x1, y0, y1, nx, ny, p) => {
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(lerp(x0, x1, i / nx), lerp(y0, y1, j / ny), 0); uv.push(i / nx, j / ny); part.push(p); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  };
  quad(-0.11, 0.11, 0, 7.6, 1, 1, 0); quad(0.08, 5.4, 4.4, 7.55, 18, 6, 1);
  const low = seats.filter(s => s[1] < 9).slice(0, 56), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => +(k % 3 === 2)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  const ip = new Float32Array(low.length * 4), ic = new Float32Array(low.length * 3), ph = new Float32Array(low.length);
  low.forEach((s, k) => { ip.set([s[0], s[1], s[2], s[3]], k * 4); const c = lin(TEAMS[s[4] + (Math.random() - 0.5) * 40 > 0 ? 1 : 0].c, 0.9); ic.set([c.r, c.g, c.b], k * 3); ph[k] = Math.random(); });
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 4)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 3)); g.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 1)); g.instanceCount = low.length;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { t: w.crowdU.t, hype: w.crowdU.hype });
    s.vertexShader = 'attribute vec4 ip;attribute vec3 ic;attribute float ph,part;uniform float t,hype;varying vec3 vC;varying vec3 vQ;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'float ca=cos(ip.w),sa=sin(ip.w);vec3 objectNormal=normalize(vec3(sa,.35,ca));')
      .replace('#include <begin_vertex>', `float u=part*uv.x,lean=sin(t*(1.1+ph)+ph*17.)*(.05+.14*hype);
      float wave=sin(u*5.2-t*(5.5+hype*5.)+ph*31.)*.66*u+sin(u*10.3-t*8.7+ph*11.)*.16*u;
      vec3 transformed=ip.xyz+vec3(ca,0.,-sa)*(position.x+position.y*lean)+vec3(0.,position.y+hype*1.2-u*u*.7*(1.-hype*.6),0.)+vec3(sa,0.,ca)*wave;
      vC=mix(vec3(.45),ic,part);vQ=vec3(uv,part);`);
    // l'emblème : un hexagone clair au milieu de l'étoffe, deux liserés en haut et en bas
    s.fragmentShader = 'varying vec3 vC;varying vec3 vQ;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 h=abs((vQ.xy-vec2(.5))*vec2(1.6,1.));float hex=max(h.x*.866+h.y*.5,h.y),mark=step(.5,vQ.z)*max(step(hex,.31)-step(hex,.2),step(.42,abs(vQ.y-.5)));diffuseColor.rgb*=mix(vC,vec3(.86),mark);').replace(/gl_FrontFacing/g, 'true');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

// les photographes en chasuble derrière chaque cage : les uns un genou à terre, les autres debout sur monopode.
// Ils suivent le ballon de l'objectif et mitraillent les buts.
function photoGeometry(vest, standing) {
  const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 9, 7).scale(sx, sy, sz), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), H = Math.PI / 2;
  const up = new V3(0, 1, 0), limb = (a, b, r0, r1 = r0) => { // un membre, de a (rayon r0) à b (rayon r1)
    const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new Q4().setFromUnitVectors(up, d.normalize()))); A.add(B).multiplyScalar(0.5); return g.translate(A.x, A.y, A.z);
  };
  const skin = 0xc48a64, jeans = 0x2c3b55, boot = 0x171411, shirt = 0x2b3039, hair = 0x2b1b10, cam_ = 0x101216, white = 0xd6d9df, band = 0xf2f6fa;
  const parts = [], at = (g, hex, x = 0, y = 0, z = 0) => parts.push([g, x, y, z, hex]);
  const hip = standing ? 0.98 : 0.62, sh = hip + 0.56, head = sh + 0.33, eye = head - 0.04;
  if (standing) for (const s of [-1, 1]) {
    at(limb([s * 0.13, hip, 0], [s * 0.17, 0.54, s > 0 ? 0.07 : 0.02], 0.12, 0.09), jeans); at(limb([s * 0.17, 0.54, s > 0 ? 0.07 : 0.02], [s * 0.2, 0.11, s > 0 ? 0.08 : 0], 0.09, 0.07), jeans);
    at(box(0.14, 0.12, 0.3), boot, s * 0.2, 0.06, s > 0 ? 0.14 : 0.06);
  } else {
    // jambe droite pliée devant, genou gauche posé au sol
    at(limb([0.13, hip, -0.02], [0.2, 0.6, 0.42], 0.12, 0.095), jeans); at(limb([0.2, 0.6, 0.42], [0.21, 0.13, 0.46], 0.09, 0.07), jeans); at(box(0.14, 0.12, 0.3), boot, 0.21, 0.06, 0.53);
    at(limb([-0.13, hip - 0.02, -0.04], [-0.2, 0.11, 0.12], 0.12, 0.095), jeans); at(limb([-0.2, 0.11, 0.12], [-0.23, 0.11, -0.4], 0.09, 0.07), jeans); at(box(0.13, 0.13, 0.28), boot, -0.23, 0.11, -0.5);
  }
  at(ball(0.19, 1.15, 0.75, 0.85), jeans, 0, hip, -0.02);
  // torse, chasuble et sa bande réfléchissante
  at(limb([0, hip + 0.04, -0.03], [0, sh, 0.01], 0.19, 0.23), vest); at(ball(0.24, 1.3, 0.6, 0.85), vest, 0, sh, 0.01); at(new THREE.CylinderGeometry(0.228, 0.222, 0.07, 10), band, 0, hip + 0.27, -0.016);
  // bras : la main droite sur le déclencheur, la gauche sous l'objectif
  for (const [s, e, h] of [[1, [0.37, sh - 0.27, 0.19], [0.17, eye - 0.1, 0.33]], [-1, [-0.27, sh - 0.26, 0.31], [0.05, eye - 0.14, 0.55]]]) {
    at(limb([s * 0.28, sh - 0.02, 0.02], e, 0.085, 0.07), vest); at(limb(e, h, 0.07, 0.055), shirt); at(ball(0.065), skin, h[0], h[1], h[2]);
  }
  at(new THREE.CylinderGeometry(0.075, 0.085, 0.13, 10), skin, 0, sh + 0.17, 0.03); at(ball(0.15, 0.94, 1.08, 1), skin, 0, head, 0.04);
  at(new THREE.SphereGeometry(0.158, 10, 5, 0, Math.PI * 2, 0, H * 1.05), hair, 0, head + 0.025, 0.02); at(box(0.18, 0.025, 0.14), shirt, 0, head + 0.09, 0.18);
  for (const s of [-1, 1]) at(ball(0.033, 0.6, 1, 0.8), skin, s * 0.145, head, 0.03);
  // boîtier, prisme, téléobjectif clair et son pare-soleil
  at(box(0.27, 0.18, 0.13), cam_, 0.07, eye, 0.24); at(box(0.1, 0.07, 0.1), cam_, 0.07, eye + 0.11, 0.23); at(box(0.06, 0.04, 0.05), cam_, 0.17, eye + 0.11, 0.24);
  at(new THREE.CylinderGeometry(0.075, 0.072, 0.3, 10).rotateX(H), white, 0.07, eye - 0.01, 0.45); at(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 10).rotateX(H), cam_, 0.07, eye - 0.01, 0.37);
  at(new THREE.CylinderGeometry(0.108, 0.094, 0.15, 10, 1, true).rotateX(H), cam_, 0.07, eye - 0.01, 0.66); at(new THREE.CircleGeometry(0.085, 10), 0x22344f, 0.07, eye - 0.01, 0.69);
  if (standing) { at(limb([0.07, 0.03, 0.47], [0.07, eye - 0.08, 0.45], 0.018), cam_); at(box(0.42, 0.26, 0.24), shirt, -0.56, 0.13, -0.14); at(box(0.3, 0.03, 0.04), cam_, -0.56, 0.28, -0.14); }
  return { geo: mergeColored(parts), eye };
}
function makePhotographers() {
  const spots = [];
  for (const s of [1, -1]) for (let k = 0; k < 8; k++) {
    const side = k % 2 ? 1 : -1, x = side * (AR.GW + 5 + (k >> 1) * 4.2 + Math.random() * 1.6), z = s * (AR.L + 3.4 + Math.random() * 3.2), base = Math.atan2(-x * 0.35, -s * 20);
    spots.push({ x, z, s, base, yaw: base + (Math.random() - 0.5) * 0.3, kind: k % 4 === 3 || k % 8 === 4 ? 1 : 0, size: 1.1 + Math.random() * 0.1 });
  }
  const kinds = [photoGeometry(0xe2b41c, false), photoGeometry(0xe0651d, true)], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const meshes = kinds.map((g, k) => { const m = new THREE.InstancedMesh(g.geo, mat, spots.filter(p => p.kind === k).length); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; });
  const n = [0, 0], m4 = new THREE.Matrix4(), q = new Q4(), v = new V3(), size = new V3(), axis = new V3(0, 1, 0);
  for (const p of spots) p.i = n[p.kind]++;
  const place = p => { meshes[p.kind].setMatrixAt(p.i, m4.compose(v.set(p.x, -0.02, p.z), q.setFromAxisAngle(axis, p.yaw), size.setScalar(p.size))); meshes[p.kind].instanceMatrix.needsUpdate = true; };
  spots.forEach(place);
  const flash = new THREE.SpriteMaterial({ map: canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(235,242,255,.85)'); r.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const sprites = spots.map(() => { const o = new THREE.Sprite(flash); o.scale.setScalar(1.9); o.visible = false; return o; });
  // chacun tourne son objectif vers le ballon, sans jamais tourner le dos au terrain
  const follow = (ball, dt) => spots.forEach((p, k) => {
    let d = Math.atan2(ball.x - p.x, ball.z - p.z) - p.base; d = clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.95, 0.95);
    const e = p.base + d - p.yaw; if (Math.abs(e) > 0.01) { p.yaw += e * (1 - Math.exp(-2.5 * dt)); place(p); }
    sprites[k].position.set(p.x + Math.sin(p.yaw) * 0.85 * p.size, kinds[p.kind].eye * p.size, p.z + Math.cos(p.yaw) * 0.85 * p.size);
  });
  return { meshes, sprites, spots, follow };
}

// la caméra suspendue à quatre câbles tendus entre quatre mâts, qui suit le ballon au-dessus de la verrière
function makeCableCam() {
  // tout ce qui est fixe est fondu en quelques maillages : le décor ne doit presque rien coûter au téléphone
  const G = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.58 }), H = Math.PI / 2, grey = 0xb9c2d0, dark = 0x454d5c;
  // un plateau tenu par les quatre câbles, et dessous la boule stabilisée qui porte l'objectif
  const head = new THREE.Group(); head.name = 'cable-cam';
  head.add(new THREE.Mesh(mergeColored([[new THREE.BoxGeometry(1.8, 0.22, 1.8), 0, 0.45, 0, grey], [new THREE.CylinderGeometry(0.12, 0.12, 0.8, 8), 0, 0, 0, dark], [new THREE.SphereGeometry(0.64, 18, 14), 0, -0.78, 0.1, dark],
    [new THREE.CylinderGeometry(0.3, 0.37, 0.55, 16).rotateX(H), 0, -0.78, 0.66, grey], [new THREE.TorusGeometry(0.31, 0.06, 8, 18), 0, -0.78, 0.96, grey],
    ...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [new THREE.CylinderGeometry(0.16, 0.16, 0.22, 10), x * 0.78, 0.62, z * 0.78, grey])]), metal)); // les poulies
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.25, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1, 1.8) })); eye.position.set(0, -0.78, 0.95);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.1, 0.1) })); led.position.set(0.7, 0.66, 0.7); head.add(eye, led);
  const anchors = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => new V3(x * (AR.W + 8), AR.H + 26, z * (AR.L + 8)));
  const cables = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.11, 1), new THREE.MeshBasicMaterial({ color: lin(0x20242c), transparent: true, opacity: 0.85 }), anchors.length); cables.frustumCulled = false; cables.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // les mâts, coiffés d'une nacelle
  const masts = [];
  for (const a of anchors) masts.push([new THREE.CylinderGeometry(0.45, 1.1, a.y, 10), a.x, a.y / 2, a.z, 0x5c6370], [new THREE.BoxGeometry(3, 1.2, 3), a.x, a.y, a.z, 0x5c6370]);
  head.position.set(0, AR.H + 8, 0); G.add(head, cables, new THREE.Mesh(mergeColored(masts), metal));
  // chaque câble va d'un coin du plateau au sommet de son mât
  const m4 = new THREE.Matrix4(), q = new Q4(), from = new V3(), span = new V3(), mid = new V3(), size = new V3();
  const stretch = () => {
    anchors.forEach((a, k) => {
      from.copy(head.position); from.y += 0.62; const len = span.copy(a).sub(from).length(); mid.copy(from).addScaledVector(span, 0.5);
      cables.setMatrixAt(k, m4.compose(mid, q.setFromUnitVectors(FWD, span.multiplyScalar(1 / len)), size.set(1, 1, len)));
    });
    cables.instanceMatrix.needsUpdate = true;
  };
  stretch();
  return { group: G, head, led, anchors, cables, stretch };
}

// des oiseaux qui tournent au-dessus du stade, les jours sans pluie
function makeBirds() {
  const N = 22, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let k = 0; k < seed.length; k++) seed[k] = Math.random();
  // un corps fuselé, une queue en éventail et deux ailes coudées à la pointe effilée ; plus on s'écarte du corps, plus l'aile bat
  const wing = k => [0.1 * k, 0.22, 0.85 * k, 0.36, 0.1 * k, -0.2, 0.85 * k, 0.36, 0.85 * k, -0.02, 0.1 * k, -0.2, 0.85 * k, 0.36, 1.75 * k, -0.22, 0.85 * k, -0.02];
  const flat = [0, 0.62, 0.12, 0.1, -0.12, 0.1, 0.12, 0.1, 0, -0.45, -0.12, 0.1, 0, -0.3, 0.22, -0.72, -0.22, -0.72, ...wing(1), ...wing(-1)];
  g.setAttribute('position', new THREE.Float32BufferAttribute(flat.flatMap((v, i) => i % 2 ? [v] : [v, 0]), 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const U = { t: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed;uniform float t;
void main(){float r=190.+seed.x*120.,w=(.045+seed.y*.02)*(seed.w<.5?1.:-1.),a=seed.z*.9+t*w+floor(seed.w*3.)*2.1;
vec3 o=vec3(cos(a)*r+(seed.y-.5)*22.,96.+seed.w*30.+sin(t*.4+seed.x*9.)*4.+floor(seed.w*3.)*9.,sin(a)*r+(seed.x-.5)*22.);
vec3 p=position;float flap=sin(t*(7.+seed.x*3.)+seed.y*20.)*step(.25,fract(t*.13+seed.z));p.y+=abs(p.x)*(flap*.55+.12);
vec2 d=vec2(-sin(a),cos(a))*sign(w);p=vec3(p.x*d.y+p.z*d.x,p.y,-p.x*d.x+p.z*d.y)*1.5;
gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.);}`,
    fragmentShader: 'void main(){gl_FragColor=vec4(.04,.045,.055,1.);}' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return { mesh, U };
}

// confettis : des milliers de papiers aux couleurs du buteur, qui tombent en tournoyant devant la cage
function makeConfetti() {
  const N = 900, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let k = 0; k < seed.length; k++) seed[k] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, -0.18, 0, 0.3, -0.18, 0, 0.3, 0.18, 0, -0.3, 0.18, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const U = { t: { value: 0 }, t0: { value: -99 }, side: { value: 1 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color(1, 0.95, 0.8) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed;uniform float t,t0,side;uniform vec3 c0,c1;varying vec3 vC;
void main(){float a=t-t0-seed.w*.7;if(a<0.||a>7.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 o=vec3((seed.x-.5)*${(2 * (AR.GW + 30)).toFixed(1)},${(AR.H * 0.3).toFixed(1)}+seed.y*18.,side*(${AR.L.toFixed(1)}-3.-seed.z*48.));
o.y=max(o.y-a*(4.4+seed.z*3.6),.07+seed.x*.05);o.x+=sin(a*2.7+seed.w*40.)*1.4;o.z+=cos(a*2.1+seed.x*40.)*1.2;
float r=a*(3.+seed.y*7.)+seed.x*6.28,k=o.y<.2?0.:1.,ch=cos(r*k),sh=sin(r*k),tl=cos(r*.7*k);vec3 p=position;p=vec3(p.x*ch,(p.x*sh*.6+p.y*tl)*k,p.y*sin(r*.7)*k+p.y*(1.-k));
p*=1.-smoothstep(6.,7.,a);vC=(seed.y<.55?c0:c1)*(.7+.6*abs(ch));gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.);}`,
    fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; return { mesh, U };
}

// feu d'artifice au-dessus des tribunes, derrière la cage : sept bouquets qui s'ouvrent l'un après l'autre
function makeFireworks() {
  const B = 7, P = 90, dir = new Float32Array(B * P * 3), id = new Float32Array(B * P), v = new V3();
  for (let b = 0; b < B; b++) for (let k = 0; k < P; k++) { const i = b * P + k; do v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01); v.normalize().multiplyScalar(0.55 + Math.random() * 0.5); dir.set([v.x, v.y, v.z], i * 3); id[i] = b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('burst', new THREE.BufferAttribute(id, 1));
  const U = { t: { value: 0 }, h: { value: 800 }, C: { value: Array.from({ length: B }, () => new V3()) }, T: { value: new Array(B).fill(-99) }, col: { value: Array.from({ length: B }, () => new THREE.Color()) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float burst;uniform float t,h;uniform vec3 C[${B}];uniform float T[${B}];uniform vec3 col[${B}];varying vec4 vC;
void main(){int i=int(burst+.5);float a=t-T[i];if(a<0.||a>2.4){gl_PointSize=0.;gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 p=C[i]+position*(1.-exp(-a*2.4))*17.;p.y-=a*a*2.6;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
float fade=1.-a/2.4,twinkle=step(1.3,a)*step(.5,fract(position.x*91.+t*9.));gl_PointSize=clamp(1.7*projectionMatrix[1][1]*h*.5/-mv.z,1.,24.);vC=vec4(col[i]*(1.6+2.4*exp(-a*6.)),fade*(1.-twinkle*.7));}`,
    fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC.rgb*vC.a*(1.-d*1.8),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.visible = false; return { points, U, B };
}

const FWD = new V3(0, 0, 1);
function makeShow(w, stage, seats, goals) {
  const root = new THREE.Group(); stage.add(root);
  root.add(makeFlags(w, seats));
  const press = goals ? makePhotographers() : null; if (press) root.add(...press.meshes, ...press.sprites);
  const cable = makeCableCam(); root.add(cable.group);
  const paper = makeConfetti(), sky = makeFireworks(), birds = makeBirds(); root.add(paper.mesh, sky.points, birds.mesh);
  let olaAt = 0, olaFrom = -99;
  const lit = press ? press.sprites.map(() => 0) : [], aim = new V3();
  let party = -99, partySide = 1, clap = 0, now = 0;
  return {
    // un but dans la cage du côté « side » : confettis et bouquets aux couleurs de l'équipe qui marque
    goal(side, team, t, calm) {
      if (calm) return;
      party = t; partySide = side; const c = lin(TEAMS[team].c);
      paper.U.t0.value = t; paper.U.side.value = side; paper.U.c0.value.copy(c);
      if (w.mood && w.mood.flood < 0.9) return; // en plein jour, le feu d'artifice ne se verrait pas
      for (let i = 0; i < sky.B; i++) {
        sky.U.T.value[i] = t + 0.2 + i * 0.33 + Math.random() * 0.15;
        sky.U.C.value[i].set((Math.random() - 0.5) * 150, 62 + Math.random() * 34, side * (AR.L + 46 + Math.random() * 40));
        sky.U.col.value[i].copy(i % 3 === 2 ? lin(0xffd98a) : c).multiplyScalar(i % 3 === 1 ? 1.5 : 1);
      }
    },
    view(h) { sky.U.h.value = h; },
    // ball : position du ballon ; live : le match se joue (le public peut taper dans ses mains)
    update(t, dt, ball, calm, live, hype) {
      now = t;
      paper.U.t.value = sky.U.t.value = t;
      paper.mesh.visible = t - party < 8.5 && t >= party; sky.points.visible = t - party < 6 && t >= party;
      // la caméra sur câbles suit le ballon avec un temps de retard
      aim.set(clamp(ball.x * 0.7, -AR.W + 18, AR.W - 18), AR.H + 8 + Math.sin(t * 0.4) * 1.2, clamp(ball.z * 0.75, -AR.L + 22, AR.L - 22));
      cable.head.position.lerp(aim, 1 - Math.exp(-1.3 * dt)); cable.head.rotation.y = Math.atan2(ball.x - cable.head.position.x, ball.z - cable.head.position.z); cable.led.visible = t % 1.2 < 0.6;
      cable.stretch();
      // les oiseaux ne sortent ni la nuit, ni sous la neige ou la pluie
      const m = w.mood; birds.U.t.value = t; birds.mesh.visible = !!m && m.stars < 0.5 && w.stade !== 'givre' && w.stade !== 'orage' && STADES[w.stade]?.birds !== false;
      // la « ola » : de temps en temps, quand le jeu se calme, le public se lève tour à tour
      if (live && !calm && t > olaAt && hype < 0.4) { if (olaAt) { olaFrom = t; SND.ooh(0.3); } olaAt = t + 45 + Math.random() * 45; }
      if (olaFrom > 0 && t - olaFrom > 11) olaFrom = -99;
      w.crowdU.ola.value = calm || olaFrom < 0 ? -99 : ((t - olaFrom) * 0.95 % (Math.PI * 2)) - Math.PI;
      if (press) press.follow(ball, dt);
      // flashs : de temps en temps quand le ballon approche d'une cage, en rafale après un but
      if (press) press.spots.forEach((p, k) => {
        if (lit[k] > t) return;
        const near = !calm && ball.z * p.s > AR.L - 60 ? 0.5 : 0.02, burst = !calm && p.s === partySide && t >= party && t - party < 2.8 ? 5 : 0;
        const on = !calm && Math.random() < (burst || near) * dt;
        press.sprites[k].visible = on; lit[k] = on ? t + 0.07 : 0;
      });
      // le public frappe dans ses mains quand le jeu se calme
      if (live && !calm && t > clap && hype < 0.45) { if (clap) SND.chant((Math.random() - 0.5) * 1.4); clap = t + 24 + Math.random() * 22; }
    }
  };
}
