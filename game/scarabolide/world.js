'use strict';
// Les stades : ciel, lumière, sol, verrière alvéolée, tribunes, paysage et temps qu'il fait. Tous ont le même terrain et
// les mêmes buts ; seul le monde autour change.
const MOODS = {
  couchant: { name: 'Couchant', sun: [-0.36, 0.16, 0.92], zen: [0.07, 0.15, 0.34], hor: [1.2, 0.56, 0.27], anti: [0.36, 0.34, 0.55], glow: [2.6, 1.05, 0.35], cl: [1.7, 0.86, 0.52], cd: [0.26, 0.2, 0.32], cover: 0.47, stars: 0.25, fog: 0xb98a80, key: 0xffc48a, keyI: 2.9, sky: 0x8fa0cc, gnd: 0x4a4a36, hemi: 0.4, env: 0.85, flood: 1, exp: 0.78, leaf: 0.8 },
  jour: { name: 'Plein jour', sun: [-0.5, 0.72, 0.48], zen: [0.09, 0.27, 0.72], hor: [0.62, 0.8, 1.0], anti: [0.5, 0.7, 0.98], glow: [1.6, 1.4, 1.0], cl: [1.5, 1.52, 1.55], cd: [0.55, 0.62, 0.74], cover: 0.5, stars: 0, fog: 0xa9c4dc, key: 0xfff1dc, keyI: 3.0, sky: 0xbfd7ff, gnd: 0x5f6b48, hemi: 0.45, env: 0.9, flood: 0.25, exp: 0.62, leaf: 1.1 },
  nuit: { name: 'Nuit', sun: [0.4, 0.42, 0.8], zen: [0.006, 0.012, 0.035], hor: [0.04, 0.06, 0.115], anti: [0.024, 0.038, 0.085], glow: [0.16, 0.19, 0.26], cl: [0.07, 0.085, 0.13], cd: [0.012, 0.016, 0.03], cover: 0.5, stars: 1, fog: 0x18213a, key: 0xfff3e2, keyI: 2.7, sky: 0x65708a, gnd: 0x2c332a, hemi: 0.42, env: 0.8, flood: 1.7, exp: 0.86, leaf: 0.35 },
  neige: { name: 'Temps de neige', sun: [-0.3, 0.42, 0.86], zen: [0.2, 0.27, 0.38], hor: [0.62, 0.68, 0.78], anti: [0.46, 0.52, 0.64], glow: [1.1, 1.05, 1.0], cl: [0.95, 0.98, 1.05], cd: [0.42, 0.46, 0.55], cover: 0.3, stars: 0, fog: 0xb9c6d6, near: 160, far: 1300, key: 0xe6eeff, keyI: 1.8, sky: 0xc9d6ee, gnd: 0x8793a8, hemi: 0.45, env: 0.9, flood: 0.6, exp: 0.56, leaf: 0.9, rock: [0.3, 0.33, 0.38], wood: [0.12, 0.17, 0.2], snow: [20, 140] },
  lucioles: { name: 'Nuit des lucioles', sun: [-0.32, 0.36, 0.86], zen: [0.004, 0.018, 0.022], hor: [0.03, 0.085, 0.07], anti: [0.016, 0.05, 0.05], glow: [0.24, 0.34, 0.24], cl: [0.05, 0.1, 0.085], cd: [0.008, 0.022, 0.02], cover: 0.55, stars: 0.8, fog: 0x10261e, near: 90, far: 900, key: 0xcfeede, keyI: 2.0, sky: 0x4a7a68, gnd: 0x1a2a1c, hemi: 0.45, env: 0.75, flood: 1.5, exp: 0.9, leaf: 0.3, rock: [0.08, 0.1, 0.09], wood: [0.02, 0.05, 0.025], snow: [5000, 6000] },
  dunes: { name: 'Soleil des dunes', sun: [-0.42, 0.5, 0.76], zen: [0.08, 0.2, 0.55], hor: [1.05, 0.72, 0.46], anti: [0.7, 0.62, 0.66], glow: [2.2, 1.45, 0.7], cl: [1.5, 1.25, 1.0], cd: [0.6, 0.45, 0.4], cover: 0.62, stars: 0, fog: 0xdcae80, near: 260, far: 1500, key: 0xffe2b0, keyI: 2.6, sky: 0xbfd2ff, gnd: 0x94683f, hemi: 0.42, env: 0.85, flood: 0.25, exp: 0.55, leaf: 1.1, rock: [0.42, 0.2, 0.1], wood: [0.5, 0.32, 0.16], snow: [5000, 6000] },
  orage: { name: 'Soir d’orage', sun: [0.35, 0.3, 0.89], zen: [0.022, 0.03, 0.048], hor: [0.13, 0.16, 0.22], anti: [0.085, 0.105, 0.155], glow: [0.2, 0.22, 0.28], cl: [0.2, 0.23, 0.3], cd: [0.035, 0.044, 0.068], cover: 0.16, stars: 0, fog: 0x2b3546, near: 120, far: 1100, key: 0xcbd8ee, keyI: 1.7, sky: 0x7886a4, gnd: 0x1c241e, hemi: 0.45, env: 0.95, flood: 1.55, exp: 0.86, leaf: 0.45, rock: [0.1, 0.11, 0.13], wood: [0.02, 0.036, 0.026], snow: [5000, 6000] }
};
// ce qui change d'un stade à l'autre ; `sky: null` laisse varier le ciel
const STADES = {
  ruche: { name: 'La Ruche', note: 'Les montagnes, le lac et les chalets.', sky: null, ground: [0.058, 0.135, 0.026], rough: 1, tufts: true, line: 0xf4f2ea, dust: [0.2, 0.25, 0.1], shell: 0x0f4b40, trees: 'sapin', count: 3600, chalets: true, lake: 0x10262e, lakeR: 0.09, weather: null, envg: [0.05, 0.1, 0.035], land: [0x4a6b34, 0x27401f, 0x7c7a45], dunes: 0 },
  givre: { name: 'Pic Givré', note: 'La neige tombe sur la pelouse gelée et les sapins blancs.', sky: 'neige', ground: [0.22, 0.3, 0.44], rough: 0.2, tufts: false, surf: 'neige', line: 0x08294f, lineW: 1.35, dust: [0.9, 0.95, 1], shell: 0x5b8fa8, trees: 'givre', count: 3000, chalets: true, lake: 0x8fb8c8, lakeR: 0.03, weather: 'neige', envg: [0.3, 0.36, 0.46], land: [0xdfe7ef, 0xaebccb, 0xeef2f6], dunes: 0 },
  marais: { name: 'Marais aux lucioles', note: 'La nuit, la brume et des milliers de lucioles.', sky: 'lucioles', ground: [0.028, 0.07, 0.034], rough: 1, tufts: true, line: 0xbfe8c8, dust: [0.1, 0.18, 0.07], shell: 0x1e3b22, trees: 'mort', count: 1900, chalets: false, lake: 0x0b2018, lakeR: 0.02, weather: 'lucioles', envg: [0.02, 0.06, 0.035], land: [0x263a22, 0x152418, 0x34422a], dunes: 0 },
  dunes: { name: 'Les Dunes', note: 'Sable brûlant, cactus et vent de sable.', sky: 'dunes', ground: [0.33, 0.19, 0.075], rough: 0.45, tufts: false, surf: 'sable', line: 0x3b1605, lineW: 1.3, dust: [0.6, 0.42, 0.22], shell: 0x8a3b22, trees: 'cactus', count: 420, chalets: false, lake: null, weather: 'sable', envg: [0.3, 0.19, 0.09], land: [0xc8955a, 0xa9703c, 0xd9ab6c], dunes: 1 },
  orage: { name: 'Soir d’orage', note: 'Pluie battante, pelouse luisante, éclairs et tonnerre.', sky: 'orage', ground: [0.045, 0.108, 0.03], rough: 1, tufts: true, line: 0xe8edf4, dust: [0.19, 0.23, 0.12], shell: 0x1b3244, trees: 'sapin', count: 3000, chalets: true, lake: 0x0d1a26, lakeR: 0.03, weather: 'pluie', envg: [0.045, 0.085, 0.06], land: [0x35532c, 0x1e3520, 0x5a5a38], dunes: 0, wet: 1, storm: true }
};
const SKY = `
uniform vec3 sun,zen,hor,anti,glow,cl,cd;uniform float cover,stars,aurora,water,planet;
float h3(vec3 p){p=fract(p*vec3(.1031,.1130,.1377));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=p*2.07+vec3(3.1,1.7,5.3);a*=.5;}return s;}
// sous la mer : un bleu qui s'éclaircit vers la surface, ses rides vues d'en dessous et des rayons qui descendent
vec3 merAt(vec3 d){
  float y=d.y,mu=max(dot(d,sun),0.);
  vec3 c=mix(anti,hor,smoothstep(-.7,.85,dot(normalize(d.xz+1e-4),normalize(sun.xz))));
  c=mix(c,zen,smoothstep(0.,.85,y))*(1.-.55*smoothstep(0.,-.12,y));
  if(y>.04){vec2 q=d.xz/(y+.1)*2.4;float r=abs(fbm(vec3(q+fbm(vec3(q,2.))*.9,.3))-.5);c+=glow*pow(max(0.,1.-r*8.),3.)*.4*smoothstep(.04,.45,y);}
  float a=atan(d.z-sun.z*.5,d.x-sun.x*.5),ray=pow(ns(vec3(a*11.,1.,0.)),5.)+.6*pow(ns(vec3(a*27.,7.,0.)),6.);
  return c+glow*(ray*.3*smoothstep(-.02,.3,y)*smoothstep(1.,.4,y)+pow(mu,30.)*.9);
}
// les rideaux de l'aurore : verts en bas, violets en haut, striés de rayons
vec3 auroreAt(vec3 d){
  float a=atan(d.z,d.x);vec2 r=vec2(cos(a),sin(a));
  float rais=.3+.7*pow(ns(vec3(r*42.,d.y*2.5)),2.),h=d.y-(.1+.34*fbm(vec3(r*2.6,1.7)));
  vec3 c=mix(vec3(.04,1.,.42),vec3(.5,.1,.95),smoothstep(0.,.2,h))*smoothstep(-.014,.014,h)*exp(-max(h,0.)*7.5)*smoothstep(.3,.62,fbm(vec3(r*1.4+5.,.4)))*2.2;
  float h2=d.y-(.3+.3*fbm(vec3(r.yx*3.,8.)));
  return (c+vec3(.06,.7,.62)*smoothstep(-.02,.03,h2)*exp(-max(h2,0.)*9.)*smoothstep(.35,.7,fbm(vec3(r*2.+11.,2.))))*rais*aurora;
}
// une géante bleue et ses anneaux, et des nébuleuses au loin
vec3 planeteAt(vec3 d,vec3 c){
  vec3 pd=normalize(vec3(-.3,.34,.9));float R=.19,cm=dot(d,pd);vec3 t=d-pd*cm;float r=length(t)/R;
  c+=vec3(.1,.025,.16)*pow(fbm(d*2.4),3.)*1.5+vec3(.008,.07,.12)*pow(fbm(d*3.6+7.),3.);
  vec3 q2=floor(d*520.);c+=vec3(.7,.8,1.)*step(.9962,h3(q2+7.))*.3;
  if(cm>0.&&r<1.){
    vec3 n=normalize(t/R-pd*sqrt(1.-r*r));float dif=smoothstep(-.18,.75,dot(n,normalize(sun+vec3(-.2,.3,-.6))));
    float bande=fbm(vec3(n.y*8.+fbm(n*2.6)*2.,n.x*.7,n.z*.7));
    vec3 k=mix(vec3(.05,.16,.5),vec3(.42,.62,.86),smoothstep(.36,.62,bande));k=mix(k,vec3(.9,.7,.5),smoothstep(.62,.74,bande));
    c=k*(.03+1.15*dif)+vec3(.2,.45,1.)*pow(r,7.)*.7*(.2+dif);
  }
  vec3 an=normalize(vec3(.22,.94,-.26));float bas=dot(d,an);
  if(abs(bas)>1e-4){float u=dot(pd,an)/bas;if(u>0.){float rr=length(d*u-pd)/R;
    if(rr>1.32&&rr<2.15&&(r>=1.||cm<=0.||u<cm)){float grain=.35+.65*ns(vec3(rr*38.,0.,0.)),fente=1.-smoothstep(.02,.0,abs(rr-1.72)-.035);
      c=mix(c,vec3(.55,.46,.4)*(.5+.6*grain),.82*grain*fente*smoothstep(1.32,1.4,rr)*smoothstep(2.15,2.02,rr));}}}
  return c;
}
vec3 skyAt(vec3 d){
  if(water>0.)return merAt(d);
  float y=max(d.y,0.),mu=max(dot(d,sun),0.);
  vec3 c=mix(mix(anti,hor,smoothstep(-.7,.85,dot(normalize(d.xz+1e-4),normalize(sun.xz)))),zen,1.-exp(-y*4.2));
  c+=glow*(pow(mu,5.)*.22+pow(mu,40.)*.45+pow(mu,400.)*1.2);
  if(stars>0.){vec3 q=floor(d*300.);float s=h3(q);c+=vec3(.9,.95,1.)*stars*step(.9982,s)*(s-.9982)*330.*max(planet,smoothstep(.06,.35,y));}
  if(planet>0.)c=planeteAt(d,c);
  c+=glow*smoothstep(.99935,.9997,mu)*14.;
  if(d.y>0.){
    vec2 q=d.xz/(d.y+.16);vec3 p=vec3(q*.95+vec2(4.2,1.3),.4);p.xy+=.35*vec2(fbm(p*1.6),fbm(p*1.6+9.));
    float n=fbm(p),n2=fbm(p+vec3(sun.xz*.16,0.)),a=smoothstep(cover,cover+.2,n)*smoothstep(.0,.16,d.y);
    vec3 k=mix(cd,cl,clamp((n-n2)*3.4+.42,0.,1.));k+=glow*pow(mu,14.)*.6*(1.-a*.6);
    c=mix(c,k,a*.93);
  }
  if(aurora>0.&&d.y>0.)c+=auroreAt(d);
  return c;
}`;
const skyU = {}; for (const k of ['sun', 'zen', 'hor', 'anti', 'glow', 'cl', 'cd']) skyU[k] = { value: new V3() }; for (const k of ['cover', 'stars', 'aurora', 'water', 'planet']) skyU[k] = { value: 0 };

// bruit de valeur sur table, identique à chaque partie
const RN = new Float32Array(65536); { let s = 9301; for (let k = 0; k < 65536; k++) RN[k] = (s = s * 16807 % 2147483647) / 2147483647; }
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = i & 255, b = i + 1 & 255, c = (j & 255) << 8, d = (j + 1 & 255) << 8; return (RN[a | c] * (1 - u) + RN[b | c] * u) * (1 - v) + (RN[a | d] * (1 - u) + RN[b | d] * u) * v; };
// Montagnes lointaines : relief calculé une fois, puis peint colonne par colonne du plus proche au plus loin.
const PAN = {
  w: 2048, h: 256, e0: -0.035, e1: 0.33, M: 260, H: null, D: null, tex: null, lake: [-0.28, 0.96],
  far(x, z, r) {
    const open = 1 - 0.62 * smooth(0.8, 0.99, (x * this.lake[0] + z * this.lake[1]) / r), env = 26 + (60 * smooth(430, 900, r) + 1130 * smooth(700, 3600, r)) * open;
    let a = 0.55, s = 0, w = 1, u = x / 1500 + 11.3, v = z / 1500 + 4.7;
    for (let o = 0; o < 7; o++) { let n = 1 - Math.abs(2 * vn(u, v) - 1); n *= n; s += n * a * w; w = 0.35 + 0.65 * n; u = u * 2.07 + 3.1; v = v * 2.07 + 1.7; a *= 0.5; }
    return env * s;
  },
  relief() {
    const { w, M } = this, H = this.H = new Float32Array(w * M), D = this.D = Array.from({ length: M }, (_, j) => 430 * Math.pow(17, j / (M - 1)));
    for (let i = 0; i < w; i++) { const a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); for (let j = 0; j < M; j++) H[i * M + j] = this.far(c * D[j], q * D[j], D[j]); }
  },
  tex2(px, w, h) { this.tex?.dispose(); const t = this.tex = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; },
  // les mesas : le même relief, taillé en plateaux et en falaises
  plateaux() { return this.P || (this.P = this.H.map(v => { const f = Math.floor(v / 170), r = v / 170 - f; return (f + smooth(0.74, 0.93, r)) * 170; })); },
  // l'horizon d'une grande ville : trois rangs d'immeubles aux fenêtres allumées
  ville(m) {
    const { w, h, e0, e1 } = this, px = new Uint8Array(w * h * 4), enc = v => Math.min(255, Math.sqrt(v / (1 + v)) * 255), ligne = e => Math.round((e - e0) / (e1 - e0) * h);
    let s = 4242; const rn = () => (s = s * 16807 % 2147483647) / 2147483647, feux = [[1.7, 1.15, 0.55], [0.5, 1.1, 1.9], [1.8, 0.4, 1.3]];
    for (const [bas, haut, teinte] of [[0.05, 0.19, 0.5], [0.03, 0.12, 0.3], [0.012, 0.07, 0.14]]) {
      const corps = [0, 1, 2].map(e => m.hor[e] * teinte * [0.34, 0.3, 0.42][e] + [0.004, 0.004, 0.011][e]);
      for (let i = 0; i < w;) {
        const wd = 8 + rn() * 26 | 0, sommet = ligne(bas + rn() * rn() * (haut - bas)), part = 0.05 + rn() * 0.16, graine = rn() * 1000 | 0;
        for (let x = 0; x < wd; x++) for (let y = 0; y < sommet; y++) {
          let c = corps; if (x > 0 && x < wd - 1 && x % 3 && y % 4 > 1) { const q = RN[((x / 3 | 0) + (y >> 2) * 37 + graine * 101) & 65535]; if (q < part) c = feux[q < part * 0.6 ? 0 : q < part * 0.85 ? 1 : 2]; }
          const o = (y * w + (i + x) % w) * 4; px[o] = enc(c[0]); px[o + 1] = enc(c[1]); px[o + 2] = enc(c[2]); px[o + 3] = 255;
        }
        i += wd + (rn() < 0.3 ? rn() * 7 | 0 : 0);
      }
    }
    return this.tex2(px, w, h);
  },
  paint(m) {
    if (m.mtn === false) return this.tex2(new Uint8Array(64), 4, 4);
    if (m.mtn === 'ville') return this.ville(m);
    if (!this.H) this.relief();
    const { w, h, M, D, e0, e1 } = this, H = m.mesa ? this.plateaux() : this.H, px = new Uint8Array(w * h * 4), S = new V3(...m.sun).normalize(), k = lin(m.key), sunI = m.stars > 0.9 ? 0.05 : 1.25 + 0.4 * m.leaf, enc = v => Math.sqrt(v / (1 + v)) * 255, col = [0, 0, 0], old = [0, 0, 0];
    const amb = m.zen.map((v, q) => (v * 1.1 + m.anti[q] * 0.42)), hs = Math.hypot(S.x, S.z), rk = m.rock || [0.2, 0.185, 0.18], wd = m.wood || [0.026, 0.046, 0.022], sn = m.snow || [380, 520];
    for (let i = 0; i < w; i++) {
      const a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), iL = (i + w - 1) % w * M, iR = (i + 1) % w * M, mu = smooth(-0.7, 0.85, (c * S.x + q * S.z) / hs), hz = m.hor.map((v, n) => lerp(m.anti[n], v, mu) * 0.92);
      let top = 0, first = true;
      for (let j = 1; j < M - 1; j++) {
        const d = D[j], y0 = H[i * M + j], row = (Math.atan2(y0 - 6, d) - e0) / (e1 - e0) * h; if (row <= top) continue;
        const gt = (H[iR + j] - H[iL + j]) / (4 * Math.PI / w * d), gr = (H[i * M + j + 1] - H[i * M + j - 1]) / (D[j + 1] - D[j - 1]), x = c * d, z = q * d;
        let nx = -(gr * c - gt * q), nz = -(gr * q + gt * c); const nl = 1 / Math.hypot(nx, 1, nz); nx *= nl; nz *= nl;
        const n1 = vn(x * 0.021, z * 0.021), n2 = vn(x * 0.006 + 9, y0 * 0.05), wood = 1 - smooth(170 + 160 * n1, 300 + 160 * n1, y0), snow = smooth(sn[0], sn[1], y0 + 170 * n1) * smooth(0.5, 0.68, nl + (y0 - 500) * 0.0004), g = 0.5 + 0.9 * vn(x * 0.09, z * 0.09);
        const dif = Math.max(0, nx * S.x + nl * S.y + nz * S.z) * sunI, haze = 1 - Math.exp(-d / (m.stars > 0.9 ? 9000 : 6200) - Math.max(0, 90 - y0) * 0.0035);
        for (let e = 0; e < 3; e++) {
          const rock = rk[e] * (0.65 + 0.75 * n2), tree = wd[e] * g * 1.35;
          const al = lerp(lerp(rock, tree, wood), [0.82, 0.86, 0.93][e], snow), l = al * ((e ? e > 1 ? k.b : k.g : k.r) * dif * 2.1 + amb[e] * (0.5 + 0.5 * nl)); col[e] = enc(lerp(l, hz[e], haze));
        }
        const r0 = Math.floor(top), r1 = Math.min(h - 1, Math.floor(row)); if (first) { old[0] = col[0]; old[1] = col[1]; old[2] = col[2]; first = false; }
        for (let r = r0; r <= r1; r++) { const t = r1 > r0 ? (r - r0 + 0.5) / (r1 - r0 + 1) : 1, o = (r * w + i) * 4, gr = 1 + (vn(i * 0.23 + r * 0.31, r * 0.37 - i * 0.11) + vn(i * 0.61, r * 0.83) - 1) * 0.17 * Math.exp(-d / 5200); for (let e = 0; e < 3; e++) px[o + e] = Math.min(255, lerp(old[e], col[e], t) * gr); px[o + 3] = r === r1 ? Math.max(px[o + 3], (row - r1) * 255) : 255; }
        top = row; old[0] = col[0]; old[1] = col[1]; old[2] = col[2];
      }
      for (let r = Math.floor(top) + 1; r < h; r++) { const o = (r * w + i) * 4; px[o] = old[0]; px[o + 1] = old[1]; px[o + 2] = old[2]; }
    }
    return this.tex2(px, w, h);
  }
};
const dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function unpack(a) {
  if (a.isBufferGeometry) return a;
  const q = new Uint16Array(dec(a.p).buffer), p = new Float32Array(q.length), g = new THREE.BufferGeometry();
  for (let i = 0; i < q.length; i++) p[i] = q[i] * a.s + a.o[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(a.n * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(dec(a.i).buffer), 1));
  if (a.c) { const c = dec(a.c), f = new Float32Array(c.length); const k = new THREE.Color(); for (let i = 0; i < c.length; i += 3) { k.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255).convertSRGBToLinear(); f[i] = k.r; f[i + 1] = k.g; f[i + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(f, 3)); }
  g.computeVertexNormals(); return g;
}

// contour de l'arène (pans coupés à 45°), parcouru en boucle, avec pour chaque point le décalage vers l'intérieur
function outline() {
  const { W, L, K, GW } = AR, pts = [], add = (x, z, nx, nz) => pts.push({ x, z, nx, nz });
  const cx = K - L, cz = K - W, q = Math.SQRT1_2, miter = (ax, az, bx, bz) => { const d = 1 + ax * bx + az * bz; return [(ax + bx) / d, (az + bz) / d]; };
  const half = GW ? [cx, 78, 64, 52, GW + 14, GW + 8, GW + 6, GW + 4, GW + 2, GW + 0.8, GW, 21, 14, 7] : [1, 0.78, 0.55, 0.32, 0.12].map(k => cx * k), xs = [...half, 0, ...[...half].reverse().map(v => -v)];
  for (const s of [1, -1]) {
    for (const x of xs) { const px = -s * x; add(px, s * L, ...(Math.abs(px) === cx ? miter(0, -s, -Math.sign(px) * q, -s * q) : [0, -s])); }
    for (let k = 1; k < 7; k++) add(s * lerp(cx, W, k / 7), s * lerp(L, cz, k / 7), -s * q, -s * q);
    for (let k = 0; k <= 20; k++) add(s * W, s * lerp(cz, -cz, k / 20), ...(k === 0 ? miter(-s, 0, -s * q, -s * q) : k === 20 ? miter(-s, 0, -s * q, s * q) : [-s, 0]));
    for (let k = 1; k < 7; k++) add(s * lerp(W, cx, k / 7), -s * lerp(cz, L, k / 7), -s * q, s * q);
  }
  // ordre continu : fond +z de gauche à droite, coin, côté, coin, puis fond -z…
  let d = 0; pts.forEach((p, k) => { const q = pts[(k + pts.length - 1) % pts.length]; if (k) d += Math.hypot(p.x - q.x, p.z - q.z); p.d = d; });
  return pts;
}
// le filet creusé par un choc : une bosse au point d'impact, des ondes qui s'éloignent, le tout qui s'amortit.
// Il reste tendu sur les barres du cadre.
const NET_WAVE = `
uniform float uNow;uniform vec3 uBox;uniform vec4 uHit[3],uImp[3];
vec3 netPush(vec3 q){
  float ax=abs(q.x);vec3 B=uBox;
  float e=min(min(min(length(vec2(ax-B.x,q.y-B.y)),length(vec2(ax-B.x,q.z))),min(length(vec2(ax-B.x,q.z-B.z)),length(vec2(q.y-B.y,q.z)))),min(min(length(vec2(q.y-B.y,q.z-B.z)),length(vec2(q.y-.16,q.z-B.z))),length(vec2(ax-B.x,q.y-.16))));
  float mk=smoothstep(.2,3.5,e);vec3 d=vec3(0.);
  for(int i=0;i<3;i++){
    float t=uNow-uHit[i].w,a=uImp[i].w;
    if(t<0.||t>2.4||a<=0.)continue;
    float r=distance(q,uHit[i].xyz);
    d+=uImp[i].xyz*(a*mk*(1.-exp(-t*34.))*exp(-t*2.7)*(exp(-r*r/40.)*cos(t*13.)+.32*exp(-r*r/300.)*cos(t*13.-r*.5)));
  }
  return d;
}
`;
// distance au bord d'une alvéole (pavage hexagonal de largeur 1), pour le sol de métal
const ALVEOLE = `
float alveole(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5,h=vec4(p-c.xy*s,p-(c.zw+.5)*s);vec2 q=abs(dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw);return .5-max(q.x,dot(q,s*.5));}
`;
// bruit doux pour les flaques (sans sinus : le jeu recalcule les mêmes pour les éclaboussures)
const PUDDLES = `
float h2(vec2 i){vec3 p=fract(vec3(i.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
float pudN(vec2 w){return vn2(w*.085)*.6+vn2(w*.23+7.)*.3+vn2(w*.71+3.)*.1;}
`;
const hash2 = (x, y) => { const f = v => v - Math.floor(v); let a = f(x * 0.1031), b = f(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); };
// profondeur de la flaque en ce point du terrain, de 0 (sec) à 1
const puddleAt = (x, z) => smooth(0.6, 0.72, vnoise(x * 0.085, z * 0.085) * 0.6 + vnoise(x * 0.23 + 7, z * 0.23 + 7) * 0.3 + vnoise(x * 0.71 + 3, z * 0.71 + 3) * 0.1);
const TURF = `
uniform vec3 cA,cB,gC;uniform float rg,str;
float wallD(vec2 w){vec2 q=abs(w);return min(min(${AR.W.toFixed(1)}-q.x,${AR.L.toFixed(1)}-q.y),(${AR.K.toFixed(1)}-q.x-q.y)*.70711);}
vec3 tint(vec2 w){
  vec2 v=normalize(cameraPosition.xz-w+.001);
  float a=smoothstep(-.1,.1,sin(w.y*.19635))*2.-1.,b=smoothstep(-.1,.1,sin(w.x*.19635+.8))*2.-1.;
  vec3 c=vec3(1.+str*(a*(.05-.17*v.y)-b*.08*v.x));
  float e=smoothstep(55.,6.,length(vec2(max(abs(w.x)-${(AR.GW - 2).toFixed(1)},0.),abs(w.y)-${AR.L.toFixed(1)})));
  c=mix(c,(w.y<0.?cA:cB)*3.,e*.3);
  return c*mix(.62,1.,smoothstep(-6.,12.,wallD(w)));
}
`;

// ce que l'eau renvoie dans la direction r depuis le point p : le ciel, l'ombre des gradins, les rampes et le ruban de
// projecteurs sous les deux toits (mêmes positions que dans la scène) et les cadres lumineux des cages
const MIRROR = () => `
vec3 mirrorAt(vec3 r,vec3 p){
  float az=atan(r.z,r.x)/6.2831853+.5,el=asin(clamp(r.y,0.,1.));
  vec3 c=texture2D(skyT,vec2(az,clamp((el+.12)/1.6908,.002,.998))).rgb;c*=c;c/=max(1.-c,vec3(.04));
  c=mix(vec3(.022,.026,.038),c,smoothstep(.1,.24,r.y));
  if(abs(r.x)>.04){float s=sign(r.x),t=(s*143.-p.x)/r.x,z=p.z+r.z*t,a=clamp(z/135.,-.9,.9);
    t=(s*(138.8+18.*a*a)-p.x)/r.x;z=p.z+r.z*t;a=z/135.;float y=r.y*t,n=floor(z/21.094+.5);
    float ramp=smoothstep(3.4,1.,abs(y-(58.8-12.*a*a)))*smoothstep(6.,3.5,abs(z-n*21.094))*step(abs(n),5.);
    float t2=(s*(152.+11.6*a*a)-p.x)/r.x,y2=r.y*t2,z2=p.z+r.z*t2,band=smoothstep(1.8,.3,abs(y2-(58.5-11.4*a*a)))*step(abs(z2),114.);
    c+=lampC*(ramp+band*.45);}
  if(${AR.GW > 0 ? 'abs(r.z)>.04' : 'false'}){float s=sign(r.z),t=(s*${AR.L.toFixed(1)}-p.z)/r.z,x=abs(p.x+r.x*t),y=r.y*t;
    c+=(s<0.?gA:gB)*step(x,${(AR.GW + 4.2).toFixed(1)})*step(y,${(AR.GH + 3.8).toFixed(1)})*(1.-step(x,${(AR.GW + 1.1).toFixed(1)})*step(y,${(AR.GH + 0.9).toFixed(1)}));}
  return c;
}
`;

function buildWorld(scene, renderer, stade) {
  const root = new THREE.Group(), id = Object.hasOwn(STADES, stade) ? stade : 'ruche', T = STADES[id]; scene.add(root);
  const O = outline(), N = O.length, D = THREE.DoubleSide, F32 = (a, n) => new THREE.Float32BufferAttribute(a, n), S = o => new THREE.MeshStandardMaterial(o);
  const w = { crowdU: { t: { value: 0 }, hype: { value: 0 }, flash: { value: 0 }, ola: { value: -99 } }, pads: [], halos: [], mats: [], mode: AR.mode, grass: !AR.hoop && AR.mode !== 'hockey' && !AR.tiles && !AR.pit, word: AR.hoop ? 'PANIER !' : AR.zone ? 'ESSAI !' : 'BUT !' };
  w.root = root; w.stade = id; w.tuftsOn = w.grass && T.tufts; w.anim = [];
  // éjection : le plateau flotte au-dessus de tout le stade, qu'on descend d'un étage ; ni parois ni pelouse
  const stage = AR.pit ? new THREE.Group() : root; if (AR.pit) { stage.position.y = -32; root.add(stage); }
  const walls = new THREE.Group(); walls.visible = !AR.pit; root.add(walls);
  const teamMix = (z, k = 1) => lin(z > 0 ? TEAMS[1].glow : TEAMS[0].glow, k);

  // ---------- ciel et éclairage ----------
  const domeMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: null }, mtn: { value: null }, bolt: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform sampler2D map,mtn;uniform float bolt;void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,-1.,1.)),az=atan(n.z,n.x)/6.2831853+.5;vec3 t=texture2D(map,vec2(az,clamp((el+.12)/1.6908,.002,.998))).rgb;t*=t;t/=max(1.-t,.04);t+=bolt*vec3(.42,.5,.78)*smoothstep(-.03,.4,n.y);float v=(el-(${PAN.e0}))/${(PAN.e1 - PAN.e0).toFixed(4)};vec4 m=texture2D(mtn,vec2(az,clamp(v,.002,.998)));m.rgb*=m.rgb;t=mix(t,m.rgb/max(1.-m.rgb,.04),m.a*step(v,1.));gl_FragColor=vec4(t,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), domeMat); dome.renderOrder = -10; dome.frustumCulled = false; root.add(dome);
  const skyRT = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const bakeS = new THREE.Scene(), bakeC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); bakeS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: skyU, depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;${SKY}void main(){float a=(u.x-.5)*6.2831853,e=u.y*1.6908-.12;vec3 c=skyAt(vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)));gl_FragColor=vec4(sqrt(c/(1.+c)),1.);}` })));
  // scène miniature capturée pour les reflets : ciel, pelouse, gradins sombres, projecteurs
  const envS = new THREE.Scene(); envS.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${SKY}void main(){vec3 n=normalize(d);vec3 c=min(skyAt(n),vec3(9.));gl_FragColor=vec4(c,1.);\n#include <encodings_fragment>\n}` })));
  const eG = new THREE.Mesh(new THREE.CircleGeometry(58, 24), new THREE.MeshBasicMaterial()); eG.rotation.x = -Math.PI / 2; eG.position.y = -2; envS.add(eG);
  const eL = new THREE.MeshBasicMaterial({ side: D }), eD = new THREE.MeshBasicMaterial({ side: D });
  for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(70, 9), eD); b.position.set(s * 26, 2, 0); b.rotation.y = -s * Math.PI / 2; envS.add(b); for (let k = -2; k <= 2; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.5), eL); l.position.set(s * 21, 12.5, k * 11); l.lookAt(0, 0, k * 6); envS.add(l); } }
  const pm = new THREE.PMREMGenerator(renderer);
  const hemi = new THREE.HemisphereLight(), sun = w.sun = new THREE.DirectionalLight(); root.add(hemi, sun, sun.target);
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 5, far: 260 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2;
  w.sunDir = new V3();

  // ---------- pelouse ----------
  const turf = new THREE.TextureLoader().load(ASSETS.turf); turf.wrapS = turf.wrapT = THREE.RepeatWrapping;
  const blades = canvasTex(512, 512, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 12000; k++) { const x = Math.random() * 512, y = Math.random() * 512, l = 6 + Math.random() * 13, a = Math.random() * 6.28, v = 20 + Math.pow(Math.random(), 1.3) * 235 | 0; g.strokeStyle = `rgba(${v},${v},${v},.75)`; g.lineWidth = 0.8 + Math.random() * 1.3; for (const ox of [0, -512]) for (const oy of [0, -512]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } }, true, true);
  const tU = { turf: { value: turf }, bl: { value: blades }, cA: { value: lin(TEAMS[0].c) }, cB: { value: lin(TEAMS[1].c) }, gC: { value: new V3(...T.ground) }, rg: { value: T.rough }, wet: { value: T.wet || 0 }, tm: { value: 0 },
    surf: { value: { neige: 1, sable: 2, metal: 3, fond: 4, cendre: 5 }[T.surf] || 0 }, str: { value: T.surf ? 0 : 1 }, skyT: { value: skyRT.texture }, lampC: { value: new THREE.Color() }, gA: { value: lin(TEAMS[0].glow, 2.6) }, gB: { value: lin(TEAMS[1].glow, 2.6) } };
  w.turfU = tU; w.wet = !!(T.wet && w.grass);
  const grassMat = S({ color: 0xffffff, roughness: T.surf === 'metal' ? 0.86 : 0.93, metalness: T.surf === 'metal' ? 0.5 : 0 });
  grassMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, tU);
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;uniform sampler2D turf,bl,skyT;uniform float wet,tm,surf;uniform vec3 lampC,gA,gB;\n' + TURF + PUDDLES + ALVEOLE + MIRROR() + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,mix(.66,.3,pud),wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(-bump.x,0.,-bump.y,0.)).xyz);')
      // l'eau a son propre reflet (plus bas) : sans cela, le reflet d'ambiance s'y ajoute et fait des taches claires
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance*=1.-.85*pud-.4*film*(1.-pud);')
      .replace('#include <tonemapping_fragment>', `
      // sur une pelouse trempée, l'eau renvoie le ciel, les projecteurs et les cages, surtout quand on la regarde de loin
      if(wet>0.){
        vec3 V=normalize(vW-cameraPosition),Nw=normalize(vec3(-bump.x,1.,-bump.y)),R=reflect(V,Nw);R.y=abs(R.y);
        float k=(.02+.98*pow(1.-clamp(dot(-V,Nw),0.,1.),5.))*min(1.,pud+film*.3);
        if(k>.003)gl_FragColor.rgb=mix(gl_FragColor.rgb,mirrorAt(R,vW),k);
      }
      #include <tonemapping_fragment>`).replace('#include <map_fragment>', `
      vec2 w=vW.xz;vec3 ta=(texture2D(turf,w*.05).rgb-vec3(.183,.323,.157)),tb=(texture2D(turf,w.yx*.017+.31).rgb-vec3(.183,.323,.157));
      float ba=texture2D(bl,w*.55).r,bb=texture2D(bl,w.yx*.13+.2).r,bc=texture2D(bl,w*.031).r,bd=texture2D(bl,w*1.9+.37).r;
      float cd=distance(cameraPosition,vW),nr=1.-smoothstep(7.,28.,cd);
      diffuseColor.rgb=gC*max(vec3(.04),1.+(ta+tb*1.4)*7.*rg)*mix(1.,.3+1.4*ba,rg)*mix(1.,.55+.9*bb,rg)*mix(1.,.6+.8*bc,.4+.6*rg)*mix(1.,.6+.8*bd,nr*rg)*tint(w);
      // usure d'un vrai terrain : la terre affleure devant les buts et au centre
      float wg=max(1.-length(vec2(max(abs(w.x)-${(AR.GW * 0.6).toFixed(1)},0.)/9.,(abs(w.y)-${(AR.L - 7).toFixed(1)})/9.)),.8-length(w)/11.);
      float wear=clamp(wg,0.,1.)*smoothstep(.34,.62,bb*.5+bc*.3+ba*.3)*step(.9,rg);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(2.3,1.35,.85),wear*.7);
      // vue de loin et en rasant, l'herbe renvoie plus de lumière
      float gz=1.-clamp((cameraPosition.y-vW.y)/max(cd,.001),0.,1.);diffuseColor.rgb*=1.+.14*gz*gz*gz*rg;
      float pud=0.,film=0.;vec2 bump=vec2(0.);
      if(surf>4.5){ // la cendre : du basalte fissuré où rougeoie la lave
        float c=vn2(w*.085)*.7+vn2(w*.3+4.)*.3,fente=(1.-smoothstep(.002,.012,abs(c-.5)))*mix(1.,.3,smoothstep(8.,48.,wallD(w)));
        diffuseColor.rgb*=1.+.6*(vn2(w*.5)-.5)+.6*(h2(floor(w*7.))-.5)*smoothstep(30.,8.,cd);
        totalEmissiveRadiance+=vec3(1.,.2,.015)*fente*(.34+.2*sin(tm*1.7+vn2(w*.05)*9.));
      }else if(surf>3.5){ // le fond marin : sable ridé, et les reflets de la surface qui dansent dessus
        float ph=dot(w,vec2(1.1,.5))+vn2(w*.2)*5.,fade=smoothstep(100.,20.,cd);
        diffuseColor.rgb*=1.+.12*sin(ph)*fade+.35*(vn2(w*.05)-.5)+.3*(h2(floor(w*9.))-.5)*smoothstep(30.,8.,cd);
        vec2 q=w*.2;float c1=abs(sin(q.x+1.6*sin(q.y*.9+tm*.55)+tm*.4)+sin(q.y*1.1-tm*.45+1.4*sin(q.x*1.3-tm*.3)));
        totalEmissiveRadiance+=vec3(.1,.38,.4)*pow(max(0.,1.-c1),4.)*.75;
        bump=vec2(.89,.4)*cos(ph)*.16*fade;
      }else if(surf>2.5){ // le métal : de grandes alvéoles aux joints lumineux
        float e=alveole(w*.11);
        diffuseColor.rgb*=(1.+.5*(vn2(w*.8)-.5)*smoothstep(50.,10.,cd)+.35*(vn2(w*.06)-.5))*mix(.3,1.,smoothstep(.02,.045,e));
        totalEmissiveRadiance+=vec3(.03,.34,.5)*(1.-smoothstep(.008,.022,e))*(.6+.4*sin(tm*1.6-length(w)*.09))*smoothstep(190.,25.,cd);
      }else if(surf>1.5){ // le sable : rides de vent, grain et grandes nappes plus claires
        vec2 wd=vec2(.86,.5);float ph=dot(w,wd)*1.7+vn2(w*.23)*5.+vn2(w*.61)*1.6,fade=smoothstep(130.,25.,cd);
        diffuseColor.rgb*=1.+(.15*sin(ph)+.06*sin(ph*3.1+vn2(w*1.7)*4.)*smoothstep(45.,12.,cd))*fade+.2*(vn2(w*.035)-.5)+.24*(h2(floor(w*11.))-.5)*smoothstep(30.,8.,cd);
        bump=wd*cos(ph)*.3*fade;
      }else if(surf>.5){ // la neige : congères douces, creux bleutés et paillettes
        float dr=vn2(w*.07)*.6+vn2(w*.21+3.)*.3+vn2(w*.8+9.)*.1;
        diffuseColor.rgb*=mix(vec3(.78,.85,.99),vec3(1.14,1.13,1.11),smoothstep(.3,.72,dr));
        diffuseColor.rgb*=1.+.16*(h2(floor(w*9.))-.5)*smoothstep(35.,8.,cd);
        bump=vec2(vn2((w+vec2(.35,0.))*.45)-vn2((w-vec2(.35,0.))*.45),vn2((w+vec2(0.,.35))*.45)-vn2((w-vec2(0.,.35))*.45))*.55*smoothstep(110.,30.,cd);
        // des cristaux qui s'allument quand on les regarde sous le bon angle
        vec3 V=normalize(cameraPosition-vW);float hh=h2(floor(w*13.));
        diffuseColor.rgb+=vec3(2.2)*step(.985,hh)*step(.55,fract(hh*91.7+dot(V.xz,vec2(9.,14.))*2.))*smoothstep(42.,10.,cd);
      }
      // sous l'orage : la pelouse fonce, l'eau s'amasse en flaques que le vent et la pluie font frémir
      if(wet>0.){
        float h0=pudN(w);pud=wet*smoothstep(.6,.72,h0);film=wet*smoothstep(.45,.66,h0);
        diffuseColor.rgb*=1.-.11*wet-.09*film-.13*pud;
        bump+=pud*.09*vec2(vn2(w*.6+tm*vec2(.7,.3))-.5,vn2(w*.6+5.-tm*vec2(.2,.6))-.5);
        if(pud>.05&&cd<55.){vec2 c=w*1.3,i=floor(c),f=fract(c)-.5;float h=h2(i),ph=fract(tm*1.7+h);vec2 q=f-(vec2(fract(h*13.),fract(h*71.))*.4-.2);float r=length(q),x=r-ph*.42;
          float ring=sin(x*42.)*smoothstep(.09,0.,abs(x))*(1.-ph)*(1.-cd/55.);bump+=pud*(q/max(r,.02))*ring*.24;diffuseColor.rgb+=vec3(.04,.05,.07)*abs(ring)*pud;}
      }`);
  };
  const flat = (shape, hole) => { const g = new THREE.ShapeGeometry(shape), p = g.attributes.position, n = g.attributes.normal, ix = g.index.array; for (let k = 0; k < p.count; k++) { p.setXYZ(k, p.getX(k), 0, p.getY(k)); n.setXYZ(k, 0, 1, 0); } for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } return g; };
  const field = new THREE.Shape(O.map(o => { const r = filletR(Math.abs(o.x), Math.abs(o.z)); return new THREE.Vector2(o.x + o.nx * r, o.z + o.nz * r); }));
  const floorM = w.grass ? grassMat : AR.tiles || AR.pit ? null : AR.hoop ? S({ map: woodTex(), roughness: 0.34, metalness: 0, envMapIntensity: 0.45 }) : S({ map: iceTex(), roughness: 0.2, metalness: 0.05, envMapIntensity: 0.55 });
  const skirtM = w.grass ? grassMat : S({ color: lin(AR.hoop ? 0x2a1c12 : AR.tiles ? 0x1c1710 : 0x16283c), roughness: 0.8 });
  // la glace et le parquet verni reflètent eux aussi les projecteurs et les cages, surtout de loin
  if (floorM && !w.grass) {
    const amount = AR.hoop ? '.5' : '1.';
    floorM.onBeforeCompile = s => {
      Object.assign(s.uniforms, tU);
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vW;uniform sampler2D skyT;uniform vec3 lampC,gA,gB;\n' + PUDDLES + MIRROR() + s.fragmentShader.replace('#include <tonemapping_fragment>', `
        vec3 V=normalize(vW-cameraPosition),Nw=normalize(vec3((vn2(vW.xz*.35)-.5)*.022,1.,(vn2(vW.xz*.35+9.)-.5)*.022)),R=reflect(V,Nw);R.y=abs(R.y);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mirrorAt(R,vW),(.02+.98*pow(1.-clamp(dot(-V,Nw),0.,1.),5.))*${amount});
        #include <tonemapping_fragment>`);
    };
  }
  // sur le sol d'alvéoles, ce sont les alvéoles elles-mêmes qui font le sol
  if (floorM) { const lawn = new THREE.Mesh(flat(field), floorM); lawn.receiveShadow = true; root.add(lawn); }
  // sous la courbe des parois et juste derrière : ce que l'on voit quand la caméra passe derrière
  const rim = new THREE.Shape(O.map(o => new THREE.Vector2(o.x - o.nx * 14, o.z - o.nz * 14))); rim.holes.push(field); const apron = new THREE.Mesh(flat(rim), skirtM); apron.position.y = -0.02; if (!AR.pit) root.add(apron);
  if (AR.GW) for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * AR.GW, AR.GD + 0.2), floorM); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, s * (AR.L + AR.GD / 2 + 0.1)); m.receiveShadow = true; root.add(m); }
  // lignes peintes, en géométrie pour rester nettes de près
  const LN = { p: [], i: [], c: [] }, ribbon = (pts, wd, closed, hex = w.grass ? T.line : 0xf4f2ea) => { const n = pts.length, o = LN.p.length / 3, col = lin(hex); wd *= w.grass && T.lineW || 1; for (let k = 0; k < n; k++) { LN.c.push(col.r, col.g, col.b, col.r, col.g, col.b); const a = pts[closed ? (k + n - 1) % n : Math.max(k - 1, 0)], b = pts[closed ? (k + 1) % n : Math.min(k + 1, n - 1)], c = pts[k]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l; const e = closed && n < 12 ? wd / 2 / Math.cos(Math.PI / n) : wd / 2; LN.p.push(c[0] - tz * e, 0.012, c[1] + tx * e, c[0] + tz * e, 0.012, c[1] - tx * e); } for (let k = 0; k < (closed ? n : n - 1); k++) { const a = o + k * 2, b = o + ((k + 1) % n) * 2; LN.i.push(a, b, a + 1, b, b + 1, a + 1); } };
  const hexa = (r, x = 0, z = 0, a0 = 0) => Array.from({ length: 6 }, (_, k) => [x + Math.cos(a0 + k * Math.PI / 3) * r, z + Math.sin(a0 + k * Math.PI / 3) * r]);
  // aplat de couleur sur le sol (zones devant les buts et sous les paniers)
  const zone = (pts, hex, opacity) => { const m = new THREE.Mesh(flat(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), S({ color: lin(hex), roughness: 0.4, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.y = 0.008; m.receiveShadow = true; root.add(m); };
  for (const m of AR.domes || []) { const r = Math.sqrt(m.R ** 2 - (m.R - m.h) ** 2) + 0.6; ribbon(Array.from({ length: 32 }, (_, k) => [m.x + Math.cos(k * Math.PI / 16) * r, m.z + Math.sin(k * Math.PI / 16) * r]), 0.6, true); }
  if (w.grass && AR.zone) {
    // l'Essai : une ligne blanche devant chaque mur, et l'en-but peint aux couleurs du camp qui le défend
    ribbon([[-AR.W + AR.R, 0], [-28, 0]], 0.7); ribbon([[28, 0], [AR.W - AR.R, 0]], 0.7); ribbon(hexa(28), 0.7, true); ribbon(hexa(2), 1.3, true);
    for (const s of [1, -1]) {
      const z0 = s * (AR.L - AR.zone), z1 = s * (AR.L - 0.4), x = AR.W - AR.R, col = TEAMS[s > 0 ? 1 : 0].c;
      zone([[-x, z0], [x, z0], [x, z1], [-x, z1]], col, 0.45); ribbon([[-x, z0], [x, z0]], 1.8, false, 0xffffff); ribbon([[-x, s * (AR.L - AR.zone - 40)], [x, s * (AR.L - AR.zone - 40)]], 0.5);
      const word = new THREE.Mesh(new THREE.PlaneGeometry(76, 19), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, g => { g.font = '800 118px "Barlow Condensed","Arial Narrow",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('ESSAI', 256, 68, 500); }), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      word.rotation.set(-Math.PI / 2, 0, s > 0 ? Math.PI : 0); word.position.set(0, 0.02, s * (AR.L - AR.zone / 2)); root.add(word);
    }
  } else if (w.grass) {
    ribbon([[-AR.W + AR.R, 0], [-28, 0]], 0.7); ribbon([[28, 0], [AR.W - AR.R, 0]], 0.7); ribbon([[-28, 0], [28, 0]], 0.7); ribbon(hexa(28), 0.7, true); ribbon(hexa(2), 1.3, true);
    for (const s of [1, -1]) { const z = v => s * (AR.L - v); ribbon([[-46, z(1)], [-46, z(20)], [-26, z(40)], [26, z(40)], [46, z(20)], [46, z(1)]], 0.7); ribbon([[-AR.GW, z(0)], [AR.GW, z(0)]], 0.9); ribbon(hexa(1.2, 0, z(27)), 0.8, true); ribbon([[-26, z(40)], [-14, z(49)], [14, z(49)], [26, z(40)]], 0.6); }
  } else if (AR.tiles || AR.pit) {
    // aucune ligne : le dessin du sol est celui des alvéoles
  } else if (!AR.hoop) {
    const red = 0xc4203a, blue = 0x1f4f9e;
    ribbon([[-AR.W + AR.R, 0], [AR.W - AR.R, 0]], 1.4, false, red); ribbon(hexa(26), 0.9, true, blue); ribbon(hexa(1.6), 1.6, true, red);
    for (const s of [1, -1]) {
      const z = v => s * (AR.L - v), crease = [[-32, z(0.4)], [-22, z(22)], [22, z(22)], [32, z(0.4)]];
      ribbon([[-AR.W + AR.R, s * 50], [AR.W - AR.R, s * 50]], 1.8, false, blue); ribbon([[-AR.GW, z(0)], [AR.GW, z(0)]], 1, false, red); ribbon(crease, 0.8, false, red); zone(crease, TEAMS[s > 0 ? 1 : 0].c, 0.22);
      for (const x of [-64, 64]) { ribbon(hexa(14, x, s * 100), 0.8, true, red); ribbon(hexa(1.4, x, s * 100), 1.4, true, red); }
    }
  } else {
    const h = AR.hoop;
    ribbon([[-AR.W + AR.R, 0], [AR.W - AR.R, 0]], 0.8); ribbon(hexa(22), 0.8, true); ribbon(hexa(1.4), 1.2, true);
    for (const s of [1, -1]) {
      const key = hexa(h.r + 1.6, 0, s * h.z).map(([x, z]) => [x, s * Math.min(s * z, AR.L - 0.4)]), far = h.r * 2.3;
      zone(key, TEAMS[s > 0 ? 1 : 0].c, 0.42); ribbon(key, 0.8, true);
      // grand arc à six pans devant le panier
      ribbon([[-far, s * (AR.L - 0.6)], [-far, s * h.z], [-far / 2, s * (h.z - far * 0.866)], [far / 2, s * (h.z - far * 0.866)], [far, s * h.z], [far, s * (AR.L - 0.6)]], 0.8);
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', F32(LN.p, 3)); lg.setAttribute('normal', F32(LN.p.map((_, k) => +(k % 3 === 1)), 3)); lg.setAttribute('color', F32(LN.c, 3)); lg.setIndex(LN.i);
  const lines = LN.p.length && new THREE.Mesh(lg, S({ vertexColors: true, roughness: w.wet ? 0.4 : 0.9, transparent: true, opacity: 0.86, side: D, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); if (lines) { lines.receiveShadow = true; root.add(lines); }

  // brins d'herbe en relief autour de la caméra : quatre brins fins par touffe, de hauteurs et d'inclinaisons différentes,
  // éclairés par la même matière que la pelouse (sinon ils paraissent sombres et font des piquants)
  const nT = 15000, tg = new THREE.InstancedBufferGeometry(), tp = [], tc = [], ST = 26;
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + (k * 7 % 5) * 0.21, c = Math.cos(a), q = Math.sin(a), o = 0.015 + (k * 3 % 5) * 0.012, h = 0.0105, far = o + 0.03 + (k % 3) * 0.015, side = (k % 2 ? 1 : -1) * 0.012, top = 0.68 + (k * 2 % 5) * 0.08;
    tp.push(o * q - h * c, 0, -o * c - h * q, o * q + h * c, 0, -o * c + h * q, far * q + side * c, top, -far * c + side * q); tc.push(0, 0, 1);
  }
  tg.setAttribute('position', F32(tp, 3)); tg.setAttribute('normal', F32(tp.map((_, k) => +(k % 3 === 1)), 3)); tg.setAttribute('shade', F32(tc, 1)); const off = new Float32Array(nT * 4); for (let k = 0; k < off.length; k++) off[k] = Math.random(); tg.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); tg.instanceCount = nT;
  const tuftU = w.tuftU = { focus: { value: new THREE.Vector2() }, time: { value: 0 }, ...tU }, tuftM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0, side: D });
  // empreintes (x, z, rayon, force) des voitures et du ballon près de la caméra : l'herbe s'y couche, puis se relève
  const PUSH = 24, stamps = [], stamped = new WeakMap(), ahead = new V3(); tuftU.push = { value: Array.from({ length: PUSH }, () => new THREE.Vector4()) }; tuftU.pushN = { value: 0 };
  tuftM.onBeforeCompile = s => {
    Object.assign(s.uniforms, tuftU);
    s.vertexShader = `${PUDDLES}attribute vec4 off;attribute float shade;uniform vec2 focus;uniform float time,wet;uniform vec4 push[${PUSH}];uniform int pushN;uniform sampler2D turf,bl;varying vec3 vT;\n${TURF}` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', `
      vec2 o0=off.xy*${ST}.,cc=o0+floor((focus-o0)/${ST}.+.5)*${ST}.;float dd=distance(cc,focus),wd=wallD(cc);
      float hh=(.055+off.z*.085)*(1.-smoothstep(${(ST * 0.26).toFixed(1)},${(ST * 0.49).toFixed(1)},dd))*step(${AR.R.toFixed(1)}+.2,wd+step(-1.,wd)*step(${(AR.L - AR.R - 6).toFixed(1)},abs(cc.y))*step(abs(cc.x),${AR.GW.toFixed(1)})*12.);
      hh*=1.-.94*wet*smoothstep(.6,.72,pudN(cc));
      float an=off.w*6.283;vec2 pq=position.xz*(1.+off.z)*(1.+dd*.06);pq=vec2(pq.x*cos(an)-pq.y*sin(an),pq.x*sin(an)+pq.y*cos(an));
      vec3 transformed=vec3(cc.x+pq.x,position.y*hh,cc.y+pq.y);transformed.x+=position.y*.025*sin(time*2.+cc.x*.7+cc.y*.4);
      // sous une roue ou le ballon : les pointes s'écartent, s'aplatissent et accrochent la lumière (la trace reste pâle un moment)
      float bend=0.;vec2 away=vec2(0.);for(int i=0;i<${PUSH};i++){if(i>=pushN)break;vec2 d=cc-push[i].xy;float l=length(d),b=push[i].w*(1.-smoothstep(push[i].z*.6,push[i].z,l));if(b>bend){bend=b;away=d/max(l,.05);}}
      transformed.xz+=away*position.y*hh*bend*1.1;transformed.y*=1.-.72*bend;
      // même teinte que la pelouse sous chaque brin : le bord de la zone en relief ne se voit plus
      vec3 ta=texture2D(turf,cc*.05).rgb-vec3(.183,.323,.157),tb=texture2D(turf,cc.yx*.017+.31).rgb-vec3(.183,.323,.157);
      float ground=(.55+.9*texture2D(bl,cc.yx*.13+.2).r)*(.6+.8*texture2D(bl,cc*.031).r);
      // pied sombre, pointe éclairée et un peu jaunie ; quelques touffes plus sèches
      vec3 blade=mix(vec3(.82,.84,.8),vec3(1.34,1.3,.9),max(shade,bend*.9))*mix(vec3(1.),vec3(1.22,1.07,.74),step(.9,fract(off.x*37.)));
      vT=gC*max(vec3(.25),1.+(ta*.45+tb*1.4)*7.)*ground*tint(cc)*mix(vec3(1.),blade,smoothstep(${(ST * 0.47).toFixed(1)},3.,dd))*(.9+.2*off.w);vT*=(1.+.7*bend)*mix(vec3(1.),vec3(1.12,1.08,.82),bend)*(1.-.22*wet);`);
    // les deux faces d'un brin sont éclairées comme le sol : la normale vers le haut n'est pas retournée
    s.fragmentShader = 'varying vec3 vT;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);geometryNormal=normal;').replace('#include <map_fragment>', 'diffuseColor.rgb*=vT;');
  };
  const tufts = w.tufts = new THREE.Mesh(tg, tuftM); tufts.frustumCulled = false; tufts.receiveShadow = true; tufts.visible = w.tuftsOn; root.add(tufts);
  // liste [clé, position, rayon] : les voitures (deux essieux) et le ballon au sol, puis leur trace récente qui s'efface
  w.bend = (now, list) => {
    const U = tuftU.push.value, f = tuftU.focus.value; let n = 0;
    const add = (x, z, r, s) => { if (n < PUSH) U[n++].set(x, z, r, s); };
    while (stamps.length && (now - stamps[0].t > 2.4 || stamps[0].t > now)) stamps.shift();
    if (tufts.visible) for (const [key, p, r] of list) {
      const car = !!key.box;
      if (p.y > (car ? 1.6 : r + 0.35) || Math.abs(p.x - f.x) > 15 || Math.abs(p.z - f.y) > 15) continue;
      if (car) { ahead.set(0, 0, 0.95).applyQuaternion(key.mesh.quaternion); add(p.x + ahead.x, p.z + ahead.z, 1.4, 1); add(p.x - ahead.x, p.z - ahead.z, 1.4, 1); } else add(p.x, p.z, r * 0.85, 1);
      const l = stamped.get(key);
      if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 1.4) { stamped.set(key, { x: p.x, z: p.z }); stamps.push({ x: p.x, z: p.z, r: car ? 1.3 : r * 0.7, t: now }); if (stamps.length > 48) stamps.shift(); }
    }
    for (let i = stamps.length - 1; i >= 0; i--) add(stamps[i].x, stamps[i].z, stamps[i].r, 1 - (now - stamps[i].t) / 2.4);
    tuftU.pushN.value = n;
  };

  // ---------- parois ----------
  const rows = []; for (let k = 0; k <= 9; k++) rows.push(['low', k / 9]);
  rows.push(['y', AR.GH || 20], ['y', 30], ['y', 43], ['y', AR.H - AR.RT]); for (let k = 1; k <= 6; k++) rows.push(['top', k / 6]);
  const LOW = 9, CURB = 3; // le bas de la courbe est opaque jusqu'à la rangée CURB
  const place = (o, r) => { const R = filletR(Math.abs(o.x), Math.abs(o.z)); let y, i = 0; if (r[0] === 'low') { const a = r[1] * Math.PI / 2; i = R * (1 - Math.sin(a)); y = R * (1 - Math.cos(a)); } else if (r[0] === 'y') y = r[1]; else { const a = r[1] * Math.PI / 2; i = AR.RT * (1 - Math.cos(a)); y = AR.H - AR.RT + AR.RT * Math.sin(a); } return [o.x + o.nx * i, y, o.z + o.nz * i]; };
  const inMouth = k => { const a = O[k % N], b = O[(k + 1) % N]; return AR.GW > 0 && Math.abs(a.x) <= AR.GW && Math.abs(b.x) <= AR.GW && Math.abs(a.z) === AR.L && a.z === b.z; };
  const sheet = (r0, r1) => {
    const pos = [], uv = [], nor = [], idx = [], m = r1 - r0 + 1; let len = O[N - 1].d + Math.hypot(O[0].x - O[N - 1].x, O[0].z - O[N - 1].z);
    for (let k = 0; k <= N; k++) { const o = O[k % N], u = (k === N ? len : o.d) / len * Math.round(len / 6.4); let v = 0, prev = null; for (let r = 0; r <= r1; r++) { const q = place(o, rows[r]); if (prev) v += Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]); prev = q; if (r < r0) continue; const e = arenaNormal(_a.set(q[0] + o.nx * 0.3, q[1] + 0.05, q[2] + o.nz * 0.3), _c); pos.push(...q); uv.push(u, v / 11.08); nor.push(e.x, e.y, e.z); } }
    for (let k = 0; k < N; k++) for (let r = 0; r < m - 1; r++) { if (inMouth(k) && r0 + r < LOW + 1) continue; const i = k * m + r; idx.push(i, i + 1, i + m, i + 1, i + m + 1, i + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(pos, 3)); g.setAttribute('uv', F32(uv, 2)); g.setAttribute('normal', F32(nor, 3)); g.setIndex(idx); return g;
  };
  const hexTex = canvasTex(192, 332, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 192, 332); g.strokeStyle = '#fff'; g.lineWidth = 5; const s = 192 / Math.sqrt(3); for (const [x, y] of [[0, 0], [192, 0], [96, 166], [0, 332], [192, 332]]) { hexPath(g, x, y, s, Math.PI / 6); g.stroke(); } }, true, true);
  const curbT = canvasTex(512, 886, g => { g.fillStyle = '#7d8592'; g.fillRect(0, 0, 512, 886); for (let k = 0; k < 9000; k++) { const v = 108 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v + 4},${v + 12},.5)`; g.fillRect(Math.random() * 512, Math.random() * 886, 3, 3); } const s = 128 / Math.sqrt(3); for (let j = 0; j < 9; j++) for (let i = -1; i < 5; i++) { const x = i * 128 + (j & 1 ? 64 : 0), y = 886 - j * s * 1.5; hexPath(g, x, y, s - 5, Math.PI / 6); g.lineWidth = 8; g.strokeStyle = '#3a404b'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#a9b1bd'; hexPath(g, x, y - 2, s - 10, Math.PI / 6); g.stroke(); } g.fillStyle = '#e9edf2'; g.fillRect(0, 886 - 14, 512, 14); }, true);
  // une seule face : vu de derrière (caméra passée derrière la paroi), le muret ne masque pas le terrain
  // dans la cuvette, le grand arrondi du bas reste en pelouse : on y roule comme sur le terrain
  const curb = new THREE.Mesh(sheet(0, CURB), AR.R > 12 && floorM ? floorM : S({ map: curbT, roughness: 0.7, metalness: 0.1, envMapIntensity: 0.6 })); curb.receiveShadow = true; walls.add(curb);
  const gU = w.glassU = { hex: { value: hexTex }, ball: { value: new V3() }, car: { value: new V3(0, -99, 0) }, hit: { value: new THREE.Vector4(0, 0, 0, 9) }, lum: { value: 1 }, cA: { value: lin(TEAMS[0].glow) }, cB: { value: lin(TEAMS[1].glow) }, wet: { value: T.wet || 0 }, rainT: tU.tm };
  const glassM = new THREE.ShaderMaterial({
    uniforms: gU, transparent: true, depthWrite: false, side: D,
    vertexShader: 'varying vec2 u;varying vec3 p,n;void main(){u=uv;p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;varying vec3 p,n;uniform sampler2D hex;uniform vec3 ball,car,cA,cB;uniform vec4 hit;uniform float lum,wet,rainT;
    void main(){float l=texture2D(hex,u).r;vec3 e=cameraPosition-p;float dc=length(e),fr=pow(1.-abs(dot(e/dc,normalize(n))),4.);
      float a=l*mix(.3,.1,smoothstep(20.,200.,dc))+fr*.13+.012;vec3 c=vec3(.75,.88,1.)*lum;
      vec3 tm=mix(cA,cB,step(0.,p.z));c=mix(c,tm*1.6,smoothstep(90.,160.,abs(p.z))*.45*smoothstep(40.,6.,p.y));
      float nb=smoothstep(20.,3.,distance(p,ball));a+=nb*(.05+l*.5);c+=nb*l*.7;
      // ta voiture éclaire aussi le nid d'abeille : on voit où est la paroi en roulant dessus ou en volant à côté
      float nc=smoothstep(12.,2.,distance(p,car));a+=nc*(.01+l*.2);c+=nc*l*.22;
      float dh=distance(p,hit.xyz),rg=smoothstep(5.,0.,abs(dh-hit.w*70.))*exp(-hit.w*3.2);a+=rg*(.12+l*.9);c+=rg*vec3(1.1,1.3,1.5);
      // la pluie qui ruisselle sur la verrière
      if(wet>0.){float q=(p.x+p.z)*1.9,col=floor(q),h=fract(sin(col*91.7)*4375.5),s=fract(p.y*.05+rainT*(.22+h*.4)+h*9.),line=smoothstep(.09,0.,abs(fract(q)-.5-(h-.5)*.5)),drop=smoothstep(0.,.015,s)*smoothstep(.2,.015,s)*line*step(.38,h);a+=drop*.2;c+=drop*.55;}
      gl_FragColor=vec4(c,clamp(a,0.,.95));\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`
  });
  const glass = new THREE.Mesh(sheet(CURB, rows.length - 1), glassM); glass.renderOrder = 5; walls.add(glass);
  const roofS = new THREE.Shape(O.map(o => new THREE.Vector2(o.x + o.nx * AR.RT, o.z + o.nz * AR.RT))), rg = flat(roofS); for (let k = 0; k < rg.attributes.uv.count; k++) { rg.attributes.uv.setXY(k, rg.attributes.position.getX(k) / 6.4, rg.attributes.position.getZ(k) / 11.08); rg.attributes.normal.setXYZ(k, 0, -1, 0); } rg.translate(0, AR.H, 0);
  const roof = new THREE.Mesh(rg, glassM); roof.renderOrder = 5; walls.add(roof);
  // liseré lumineux en haut du muret
  const led = { p: [], c: [], i: [] };
  const strip = (r, h, out, k0) => { for (let k = 0; k <= N; k++) { const o = O[k % N], a = place(o, rows[r]), n = arenaNormal(_a.set(a[0] + o.nx * 0.3, a[1] + 0.05, a[2] + o.nz * 0.3), _c), c = teamMix(o.z, k0 * (0.35 + 0.65 * smooth(0, 42, Math.abs(o.z)))).lerp(new THREE.Color(k0, k0, k0), 1 - smooth(6, 48, Math.abs(o.z))), b = led.p.length / 3; led.p.push(a[0] + n.x * out, a[1] + n.y * out, a[2] + n.z * out, a[0] + n.x * out - o.nx * h * 0.6, a[1] + n.y * out + h, a[2] + n.z * out - o.nz * h * 0.6); led.c.push(c.r, c.g, c.b, c.r, c.g, c.b); if (k < N && !inMouth(k)) led.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } };
  strip(CURB, 0.34, 0.05, 2.6);
  const ledG = new THREE.BufferGeometry(); ledG.setAttribute('position', F32(led.p, 3)); ledG.setAttribute('color', F32(led.c, 3)); ledG.setIndex(led.i); walls.add(new THREE.Mesh(ledG, new THREE.MeshBasicMaterial({ vertexColors: true })));

  // ---------- Labo : colonnes et bosses ----------
  if (AR.cols) {
    const colT = hexTex.clone(); colT.repeat.set(7, AR.H / 11.08); colT.needsUpdate = true;
    const colM = S({ color: lin(0x262019), roughness: 0.42, metalness: 0.55, emissive: lin(0xffb341), emissiveMap: colT, emissiveIntensity: 0.75 }), F = 4;
    for (const c of AR.cols) {
      // le même profil que la physique : arrondi au sol et au plafond, droit entre les deux
      const arc = (y0, a0, a1) => Array.from({ length: 7 }, (_, k) => { const a = a0 + (a1 - a0) * k / 6; return new THREE.Vector2(c.r + F - F * Math.cos(a), y0 - F * Math.sin(a)); });
      const prof = [...arc(F, Math.PI / 2, 0), ...arc(AR.H - F, 0, -Math.PI / 2)], g = new THREE.LatheGeometry(prof, 36), P = g.attributes.position, uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setY(k, P.getY(k) / AR.H);
      const m = new THREE.Mesh(g, colM); m.position.set(c.x, 0, c.z); m.castShadow = m.receiveShadow = true; walls.add(m);
      const glow = new THREE.MeshBasicMaterial({ color: lin(TEAMS[c.z > 0 ? 1 : 0].glow, 2.4) });
      for (const y of [F + 0.6, AR.H * 0.55]) { const t = new THREE.Mesh(new THREE.TorusGeometry(c.r + 0.15, 0.24, 6, 40), glow); t.rotation.x = Math.PI / 2; t.position.set(c.x, y, c.z); walls.add(t); }
    }
  }
  for (const d of AR.domes || []) {
    const cap = Math.acos((d.R - d.h) / d.R), g = new THREE.SphereGeometry(d.R, 48, 10, 0, Math.PI * 2, 0, cap), P = g.attributes.position, uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, d.x + P.getX(k), -(d.z + P.getZ(k)));
    const m = new THREE.Mesh(g, floorM || skirtM); m.position.set(d.x, d.h - d.R, d.z); m.receiveShadow = true; root.add(m);
  }

  // ---------- buts ----------
  const cage = unpack(ASSETS.cage).clone(), net = unpack(ASSETS.filet).clone(), frameM = S({ color: lin(0xf2f2f2), roughness: 0.28, metalness: 0.1 }), cageK = new V3(1, 1, 1);
  // quelle que soit leur taille d'origine, cage et filet sont ajustés à l'ouverture du terrain
  cage.computeBoundingBox(); { const b = cage.boundingBox; cageK.set((2 * AR.GW + 1.8) / (b.max.x - b.min.x), (AR.GH + 1.1) / b.max.y, AR.GD / b.max.z); cage.scale(cageK.x, cageK.y, cageK.z); net.scale(cageK.x, cageK.y, cageK.z); }
  // le filet se creuse là où on le frappe, ondule puis se retend ; calculé sur la carte graphique, trois chocs à la fois par but
  const netNow = { value: 0 }, netBox = new V3(...ASSETS.netBox).multiply(cageK), nets = [];
  w.goals = [];
  if (AR.GW) for (const s of [1, -1]) {
    const G = new THREE.Group(), t = TEAMS[s > 0 ? 1 : 0], netM = S({ color: lin(0xffffff).lerp(lin(t.glow), 0.25), roughness: 0.8, emissive: lin(t.glow, 0.12) }), lm = new THREE.MeshBasicMaterial({ color: lin(t.glow, 3) });
    const U = { uNow: netNow, uBox: { value: netBox }, uHit: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, -99)) }, uImp: { value: [0, 1, 2].map(() => new THREE.Vector4()) } };
    netM.onBeforeCompile = c => { Object.assign(c.uniforms, U); c.vertexShader = NET_WAVE + c.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=netPush(position);'); };
    nets[s > 0 ? 0 : 1] = { U, n: 0 };
    const a = new THREE.Mesh(cage, frameM), b = new THREE.Mesh(net, netM); a.castShadow = a.receiveShadow = true; G.add(a, b);
    // portique : cadre sombre à pans coupés et filet lumineux
    const { GW, GH } = AR, pr = (x, y, c) => [[-x, 0], [-x, y - c], [-x + c, y], [x - c, y], [x, y - c], [x, 0]].map(p => new THREE.Vector2(...p)), sh = new THREE.Shape(pr(GW + 4.2, GH + 3.8, 4.6)); sh.holes.push(new THREE.Path(pr(GW + 1.1, GH + 0.9, 0.2).reverse()));
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: true, bevelSize: 0.17, bevelThickness: 0.17, bevelSegments: 2 }), por = new THREE.Mesh(pg, S({ color: lin(0x1b1d22), roughness: 0.35, metalness: 0.7 })); por.position.z = 0.34; por.castShadow = true; G.add(por);
    // large bandeau lumineux dans le cadre, et liseré sur l'arête extérieure
    lm.side = D;
    for (const [out, inn, z] of [[pr(GW + 3.5, GH + 3.1, 4.3), pr(GW + 1.9, GH + 1.6, 3.4), 0.12], [pr(GW + 4.55, GH + 4.15, 4.8), pr(GW + 4.15, GH + 3.75, 4.65), 0.1]]) { const l = new THREE.Shape(out); l.holes.push(new THREE.Path(inn.reverse())); const m = new THREE.Mesh(new THREE.ShapeGeometry(l), lm); m.position.z = z; G.add(m); }
    // halo autour du cadre : la cage se lit de l'autre bout du terrain
    const hi = pr(GW + 4.5, GH + 4.1, 4.75), ho = pr(GW + 9.5, GH + 8.6, 7), hp = [], hc = [], hx = [], glow = lin(t.glow);
    for (let k = 0; k < hi.length; k++) { hp.push(hi[k].x, hi[k].y, 0.06, ho[k].x, k === 0 || k === hi.length - 1 ? 0 : ho[k].y, 0.06); hc.push(glow.r * 0.55, glow.g * 0.55, glow.b * 0.55, 0, 0, 0); if (k) hx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); hg.setIndex(hx);
    const hm = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: D, fog: false })); G.add(hm);
    G.position.z = s * AR.L; if (s < 0) G.rotation.y = Math.PI; root.add(G); w.goals.push({ lm, base: lin(t.glow, 3), s });
  }
  // un choc sur le filet, en coordonnées du monde (side : le camp de la cage) ; la cage du fond -z est retournée
  w.netKick = (side, x, y, z, dx, dy, dz, amp) => {
    const n = nets[side > 0 ? 0 : 1]; if (!n) return;
    const i = n.n = (n.n + 1) % 3; n.U.uHit.value[i].set(side * x, y, side * z - AR.L, netNow.value); n.U.uImp.value[i].set(side * dx, dy, side * dz, amp);
  };
  // l'explosion d'un but : le souffle gonfle le fond, le toit et le côté le plus proche
  w.netBlast = p => {
    const side = Math.sign(p.z) || 1, x = clamp(p.x, -AR.GW * 0.7, AR.GW * 0.7), y = clamp(p.y, 3, AR.GH * 0.7), e = Math.sign(p.x) || 1, mid = side * (AR.L + AR.GD * 0.45);
    w.netKick(side, x, y, side * (AR.L + netBox.z), 0, 0, side, 3.4); w.netKick(side, x, netBox.y, mid, 0, 1, 0, 1.5); w.netKick(side, e * netBox.x, y, mid, e, 0, 0, 1.3);
  };
  // ce qui touche le filet de l'intérieur (voitures, ballon), repéré à sa position à l'écran : en direct comme au ralenti,
  // chez l'hôte comme chez l'invité. Rend le choc le plus fort de l'image, pour le bruit.
  const touched = new WeakMap(); // les voitures d'un match terminé ne sont pas retenues
  w.netStep = (now, dt, list) => {
    netNow.value = now; let best = null;
    if (!AR.GW || dt <= 0) return best;
    for (const [key, p, r] of list) {
      let m = touched.get(key); if (!m) touched.set(key, m = { p: p.clone(), wait: 0 });
      const vx = (p.x - m.p.x) / dt, vy = (p.y - m.p.y) / dt, vz = (p.z - m.p.z) / dt; m.p.copy(p); m.wait -= dt;
      const side = Math.sign(p.z), depth = side * p.z - AR.L;
      if (m.wait > 0 || vx * vx + vy * vy + vz * vz > 160000 || depth < 0 || Math.abs(p.x) > AR.GW + 1 || p.y > AR.GH + 1) continue; // un grand saut (engagement) n'est pas un choc
      let amp = 0;
      if (depth > netBox.z - r - 1.8 && side * vz > 10) { amp = side * vz * 0.05; w.netKick(side, p.x, p.y, side * (AR.L + netBox.z), 0, 0, side, clamp(amp, 0.5, 2.6)); }
      else if (Math.abs(p.x) > netBox.x - r - 1.4 && Math.sign(p.x) * vx > 8) { amp = Math.abs(vx) * 0.05; w.netKick(side, Math.sign(p.x) * netBox.x, p.y, p.z, Math.sign(p.x), 0, 0, clamp(amp, 0.5, 2.4)); }
      else if (p.y > netBox.y - r - 1.4 && vy > 8) { amp = vy * 0.05; w.netKick(side, p.x, netBox.y, p.z, 0, 1, 0, clamp(amp, 0.5, 2.4)); }
      if (amp) { m.wait = 0.35; if (!best || amp > best.amp) best = { p, amp: clamp(amp, 0.5, 2.6) }; }
    }
    return best;
  };

  // paniers en alvéole : cercle à six pans, filet jusqu'au sol, écusson sur le mur du fond
  if (AR.hoop) for (const s of [1, -1]) {
    const h = AR.hoop, t = TEAMS[s > 0 ? 1 : 0], G = new THREE.Group(), at = (k, y, r = h.r) => new V3(HEX[k % 6][0] * r, y, HEX[k % 6][1] * r), up = new V3(0, 1, 0);
    const rimM = S({ color: lin(0xf4f4f4), roughness: 0.22, metalness: 0.45, emissive: lin(t.glow, 0.3) }), glowM = new THREE.MeshBasicMaterial({ color: lin(t.glow, 3) });
    const bar = (a, b, r, m) => { const d = b.clone().sub(a), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m); c.quaternion.setFromUnitVectors(up, d.normalize()); c.position.copy(a).add(b).multiplyScalar(0.5); c.castShadow = true; G.add(c); };
    const cords = [], cord = (a, b) => cords.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (let k = 0; k < 6; k++) {
      bar(at(k, h.y), at(k + 1, h.y), h.tube, rimM); bar(at(k, h.y + h.tube + 0.08), at(k + 1, h.y + h.tube + 0.08), 0.16, glowM); bar(at(k, 0), at(k, h.y), 0.22, rimM);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(h.tube * 1.2, 12, 8), rimM); ball.position.copy(at(k, h.y)); G.add(ball);
      for (let i = 0; i <= 8; i++) { const a = at(k, 0).lerp(at(k + 1, 0), i / 8); for (const d of [-2, 2]) if (i + d >= 0 && i + d <= 8) cord(a, at(k, h.y).lerp(at(k + 1, h.y), (i + d) / 8)); }
      for (const y of [0.15, h.y / 2]) cord(at(k, y), at(k + 1, y));
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', F32(cords, 3));
    G.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: lin(t.glow, 0.9).lerp(new THREE.Color(1, 1, 1), 0.45), transparent: true, opacity: 0.5, depthWrite: false })));
    G.position.z = s * h.z; root.add(G);
    const crest = new THREE.Mesh(new THREE.RingGeometry(6.2, 7.4, 6), glowM); crest.position.set(0, h.y + 10, s * (AR.L - 0.25)); crest.rotation.y = s > 0 ? Math.PI : 0; root.add(crest);
  }

  // ---------- structure du stade ----------
  const K = new Kit(), out = (o, d) => [o.x - o.nx * d, o.z - o.nz * d], sideK = o => smooth(0.3, 0.8, Math.abs(o.nx)), RW = 1.4, RH = 0.9, Y0 = 2, ROWS = 22, rowsAt = o => lerp(9, ROWS, sideK(o));
  // recul des tribunes : davantage derrière les cages, qui s'enfoncent bien au-delà du fond
  const R0 = o => 16 + 23 * smooth(78, 44, Math.abs(o.x)) * smooth(AR.L - 30, AR.L - 1, Math.abs(o.z));
  // arches d'acier au-dessus de la verrière
  for (const z of [-104, 0, 104]) { const P = []; for (const s of [-1, 1]) { const q = []; for (let r = CURB; r < rows.length; r++) { const p = place({ x: s * AR.W, z, nx: -s, nz: 0 }, rows[r]), n = arenaNormal(_a.set(p[0] - s * 0.3, p[1], z), _c); q.push([p[0] - n.x * 0.8, p[1] - n.y * 0.8, z]); } P.push(...(s < 0 ? q : q.reverse())); } K.tube('frame', P, 0.22, 5, 90); }
  // montants entre les panneaux
  for (let k = 0; k < N; k += 4) { const o = O[k]; if (Math.abs(o.z) === AR.L && Math.abs(o.x) < AR.GW + 5) continue; const q = []; for (let r = CURB; r <= LOW + 4; r++) { const p = place(o, rows[r]); q.push([p[0] - o.nx * 0.45, p[1], p[2] - o.nz * 0.45]); } K.tube('frame', q, 0.1, 4, 16); }
  // dalle, gradins
  K.grid('concrete', N, 1, (i, j) => { const o = O[i % N], p = out(o, j ? 92 : -AR.R * 0.4); return [p[0], -0.06 - (j ? 0.6 : 0), p[1]]; }, () => [0, 1, 0]);
  const prof = []; for (let r = 0; r <= ROWS; r++) prof.push([r, 0], [r, 1]);
  const stand = (o, r, up, d) => { const m = rowsAt(o), q = Math.min(r, m), p = out(o, R0(o) + q * RW); return [p[0], (up ? Y0 + q * RH : r ? Y0 + (q - (r <= m ? 1 : 0)) * RH : 0), p[1], d / 2.6, r + (up ? 0.5 : 0)]; };
  K.grid('steps', N, prof.length - 1, (i, j) => stand(O[i % N], ...prof[j], i === N ? O[N - 1].d + 2 : O[i].d), () => [0, 1, 0]);
  K.grid('steel', N, 1, (i, j) => { const o = O[i % N], m = rowsAt(o), p = out(o, R0(o) + m * RW + 0.05); return [p[0], j ? Y0 + m * RH + 1.3 : -1, p[1]]; }, () => [0, 0, 1]);
  // bandeau publicitaire lumineux
  const len = O[N - 1].d + 2, adDraw = (g, goal) => {
    g.fillStyle = goal == null ? '#0a0b12' : TEAMS[goal].css; g.fillRect(0, 0, 4096, 64); g.font = 'italic 800 46px "Barlow Condensed","Arial Narrow",Arial'; g.textBaseline = 'middle'; let x = 30; const it = goal != null ? [[w.word, goal ? '#17130a' : '#fff']] : [['SCARABOLIDE', '#fff'], ['ALLEZ GRENAT', TEAMS[0].css], [id === 'ruche' ? 'STADE LA RUCHE' : T.name.toUpperCase(), '#fff'], ['ALLEZ CITRINE', TEAMS[1].css], ['PLUS VITE, PLUS HAUT', '#7fe8ff']]; for (let k = 0; x < 3950; k++) { const [t, c] = it[k % it.length]; g.fillStyle = c; const wd = g.measureText(t).width; if (x + wd > 4050) break; g.fillText(t, x, 34); x += wd + 50; hexPath(g, x, 32, 13); g.fill(); x += 60; }
  }, adT = canvasTex(4096, 64, g => adDraw(g), true);
  w.ads = adT; w.drawAds = goal => { adDraw(adT.image.getContext('2d'), goal); adT.needsUpdate = true; }; const adM = new THREE.MeshBasicMaterial({ map: adT, side: D, color: new THREE.Color(1.5, 1.5, 1.5) }); w.adM = adM;
  K.grid('ads', N, 1, (i, j) => { const o = O[i % N], p = out(o, R0(o) - 1.5 + (1 - j) * 0.4), u = i === N ? len : o.d; return [p[0], 0.9 + j * 2.7, p[1], -u / len * 7, j]; }, p => [-p[0], 0, -p[2]]);
  K.grid('steel', N, 1, (i, j) => { const o = O[i % N], p = out(o, R0(o) - 1.05); return [p[0], -0.1 + j * 3.9, p[1]]; }, p => [p[0], 0, p[2]]);
  // deux toits en élytres
  const shell = (s, a, b, lift = 0) => { const xi = AR.W + 12 + 18 * a * a, xo = AR.W + 72 - 14 * a * a, y = lerp(60 - 12 * a * a, 30, Math.pow(b, 1.9)); return [s * lerp(xi, xo, b), y + lift, a * 135, a * 40, b * 16]; };
  for (const s of [1, -1]) {
    K.grid('shell', 36, 12, (i, j) => shell(s, i / 18 - 1, j / 12, 1.1), () => [0, 1, 0]); K.grid('under', 36, 12, (i, j) => shell(s, i / 18 - 1, j / 12), () => [0, -1, 0]);
    K.grid('steel', 36, 1, (i, j) => shell(s, i / 18 - 1, 0, j * 1.1), () => [-s, 0, 0]);
    for (let k = -5; k <= 5; k++) { const a = k / 5.6; K.tube('steel', [0, 0.25, 0.5, 0.75, 1].map(b => shell(s, a, b, -0.45)), 0.4, 5, 14); const f = shell(s, a, 0.9); K.tube('steel', [[f[0] + s * 3, -1, f[2]], [f[0] + s * 4.5, 20, f[2]], f], 0.8, 6, 8); }
    for (const b of [0.2, 0.42]) K.grid('lamp', 30, 1, (i, j) => shell(s, (i / 30 - 0.5) * 1.7, b + j * 0.012, -0.15), () => [0, -1, 0]);
    for (let k = -5; k <= 5; k++) { const p = shell(s, k / 6.4, 0.0, -1.2); K.geo('lamp', new THREE.PlaneGeometry(9.5, 2.1), p[0] - s * 1.2, p[1], p[2], 0, 0, 0); const last = K.bag.lamp, n = last.p.length, c = new V3(p[0] - s * 1.2, p[1], p[2]), dir = new V3(-s * 0.8, -0.6, 0).normalize(), q = new Q4().setFromUnitVectors(new V3(0, 0, 1), dir), v = new V3(); for (let i = n - 12; i < n; i += 3) { v.set(last.p[i], last.p[i + 1], last.p[i + 2]).sub(c).applyQuaternion(q).add(c); last.p[i] = v.x; last.p[i + 1] = v.y; last.p[i + 2] = v.z; } w.halos.push([c.x + dir.x, c.y + dir.y, c.z, 11]); }
  }
  // écrans géants
  w.drawScreen = o => {
    const g = scr.getContext('2d'), L = (t, x, y, f, c, al = 'center', mw) => { g.font = `${f} "Barlow Condensed","Arial Narrow",Arial`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y, mw); }, bg = g.createLinearGradient(0, 0, 768, 320); bg.addColorStop(0, '#0b1420'); bg.addColorStop(1, '#101c2c'); g.fillStyle = bg; g.fillRect(0, 0, 768, 320);
    g.globalAlpha = 0.16; g.strokeStyle = '#9fc4e8'; g.lineWidth = 2; for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) { hexPath(g, i * 60, j * 69 + (i & 1 ? 34 : 0), 38); g.stroke(); } g.globalAlpha = 1;
    if (o.ffa) { L('CHACUN POUR SOI', 384, 130, 'italic 800 92px', '#ffc53d', 'center', 720); L(o.ffa.toUpperCase(), 384, 232, '700 64px', '#8fd9ec', 'center', 720); }
    else if (o.goal != null) { g.fillStyle = TEAMS[o.goal].css; g.fillRect(0, 0, 768, 320); g.globalAlpha = 0.25; g.fillStyle = '#000'; for (let k = -2; k < 9; k++) { g.beginPath(); g.moveTo(k * 110, 320); g.lineTo(k * 110 + 130, 0); g.lineTo(k * 110 + 180, 0); g.lineTo(k * 110 + 50, 320); g.fill(); } g.globalAlpha = 1; L(w.word, 384, 135, `italic 800 ${w.word.length > 6 ? 150 : 190}px`, o.goal ? '#17130a' : '#fff', 'center', 740); L(o.who || '', 384, 268, '700 56px', o.goal ? '#17130a' : '#fff', 'center', 700); }
    else { [0, 1].forEach(t => { g.fillStyle = TEAMS[t].css; g.fillRect(t ? 498 : 0, 58, 270, 170); L((o.names?.[t] || TEAMS[t].name).toUpperCase(), t ? 633 : 135, 88, '700 42px', t ? '#17130a' : '#fff', 'center', 250); L(o.score ? o.score[t] : 0, t ? 633 : 135, 165, '800 120px', t ? '#17130a' : '#fff'); }); L(o.clock || 'LA RUCHE', 384, 140, '800 84px', '#fff', 'center', 212); L(o.sub || 'STADE LA RUCHE', 384, 274, '700 44px', '#8fd9ec', 'center', 720); }
    scrT.needsUpdate = true;
  };
  const scr = w.screen = document.createElement('canvas'); scr.width = 768; scr.height = 320; const scrT = w.screenT = new THREE.CanvasTexture(scr); scrT.encoding = THREE.sRGBEncoding;
  const scrM = new THREE.MeshBasicMaterial({ map: scrT, color: new THREE.Color(1.35, 1.35, 1.35) });
  for (const s of [1, -1]) { const G = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(56, 23.3), scrM); m.position.z = 1; const c = new THREE.Mesh(new THREE.BoxGeometry(58, 25.3, 1.7), S({ color: lin(0x15171c), roughness: 0.5, metalness: 0.5 })); G.add(m, c); for (const x of [-22, 22]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 32, 8), c.material); p.position.set(x, -26, -0.9); G.add(p); } G.position.set(-s * 66, 36, s * (AR.L + 68)); G.lookAt(-s * 14, 20, 0); stage.add(G); }

  const mats = w.mats = {
    steel: S({ color: lin(0x868d98), roughness: 0.42, metalness: 0.45, side: D }), frame: S({ color: lin(0xc9d2dc), roughness: 0.5, metalness: 0.2, transparent: true, opacity: 0.55, depthWrite: false }), concrete: S({ color: lin(0x54565a), roughness: 0.95 }),
    steps: S({ roughness: 0.75, flatShading: true, side: D, map: canvasTex(256, 256, g => { g.fillStyle = '#41464f'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#23262c'; g.fillRect(0, 128, 256, 128); for (let k = 0; k < 4; k++) { const x = k * 64 + 6; g.fillStyle = '#14606a'; g.beginPath(); g.moveTo(x + 4, 246); g.lineTo(x, 160); g.quadraticCurveTo(x, 142, x + 14, 142); g.lineTo(x + 38, 142); g.quadraticCurveTo(x + 52, 142, x + 52, 160); g.lineTo(x + 48, 246); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 6, 146, 40, 7); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 6, 206, 40, 38); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 96, 256, 32); }, true) }),
    ads: adM, shell: new THREE.MeshPhysicalMaterial({ color: lin(T.shell), roughness: 0.3, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.1, side: D }), under: S({ map: canvasTex(128, 128, g => { g.fillStyle = '#aab2bd'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#6d7683'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); g.strokeStyle = '#99a2ae'; g.lineWidth = 2; for (let k = 16; k < 128; k += 16) { g.beginPath(); g.moveTo(0, k); g.lineTo(128, k); g.stroke(); } }, true), emissive: lin(0xaeb9c9, 0.09), roughness: 0.7, metalness: 0, side: D }), lamp: new THREE.MeshBasicMaterial({ side: D })
  };
  stage.add(K.build(mats, false));

  // ---------- public ----------
  // atlas : rouge = ombrage, vert = peau, bleu = cheveux ; le reste prend la couleur du maillot
  const atlas = canvasTex(512, 256, g => {
    for (let up = 0; up < 2; up++) for (let k = 0; k < 8; k++) {
      const X = k * 64 + 32, Y = 256 - up * 128 - 2, h = 78 + (k * 7) % 11, w0 = 17 + (k * 5) % 5, lean = ((k * 3) % 5 - 2) * 1.2, sh = (a, b) => { const q = g.createLinearGradient(X - 24, 0, X + 24, 0); q.addColorStop(0, `rgb(${a * 0.62 | 0},${b})`); q.addColorStop(0.4, `rgb(${a},${b})`); q.addColorStop(1, `rgb(${a * 0.5 | 0},${b})`); return q; };
      const limb = (pts, wd, b) => { g.lineCap = g.lineJoin = 'round'; g.lineWidth = wd; g.strokeStyle = sh(235, b); g.beginPath(); pts.forEach(p => g.lineTo(X + p[0], Y - p[1])); g.stroke(); };
      g.fillStyle = sh(120, '0,190'); g.fillRect(X - 13, Y - 30, 26, 32); // jambes
      g.fillStyle = sh(250, '0,0'); g.beginPath(); g.moveTo(X - w0 + 4, Y - 20); g.lineTo(X - w0 + lean, Y - h + 12); g.quadraticCurveTo(X + lean, Y - h - 3, X + w0 + lean, Y - h + 12); g.lineTo(X + w0 - 4, Y - 20); g.fill();
      for (const m of [1, -1]) if (up) { const f = k % 4 === 1 ? 0.45 : 1; limb([[m * (w0 - 2) + lean, h - 14], [m * (w0 + 5) * f + lean, h + 6]], 9, '0,0'); limb([[m * (w0 + 5) * f + lean, h + 6], [m * (w0 + 1) * f + lean, h + 30]], 7, '255,0'); } else { limb([[m * (w0 - 1) + lean, h - 14], [m * (w0 + 4), h - 34]], 9, '0,0'); limb([[m * (w0 + 4), h - 34], [m * 6, h - 46]], 7, '255,0'); }
      g.fillStyle = sh(250, '255,0'); g.fillRect(X - 4 + lean, Y - h - 6, 8, 10); g.beginPath(); g.ellipse(X + lean, Y - h - 13, 8.6, 10.5, 0, 0, 7); g.fill();
      g.fillStyle = sh(220, '0,255'); g.beginPath(); g.ellipse(X + lean, Y - h - 17, 9.6, 9, 0, Math.PI * 0.98, Math.PI * 2.02); g.fill(); if (k % 3 === 0) g.fillRect(X + lean - 10, Y - h - 18, 5, 17), g.fillRect(X + lean + 5, Y - h - 18, 5, 17); if (k === 5) { g.fillStyle = sh(250, '0,0'); g.beginPath(); g.ellipse(X + lean, Y - h - 18, 10, 8, 0, Math.PI, 0); g.fill(); g.fillRect(X + lean - 10, Y - h - 19, 24, 3); }
      if (up && k % 4 === 1) { g.fillStyle = sh(250, '0,0'); g.fillRect(X - 30, Y - h - 38, 60, 11); g.fillStyle = 'rgb(255,0,0)'; } // écharpe tendue
    }
  }, false, true);
  const pgm = new THREE.InstancedBufferGeometry(); pgm.setAttribute('position', F32([-0.5, 0, 0, 0.5, 0, 0, 0.5, 2, 0, -0.5, 2, 0], 3)); pgm.setAttribute('normal', F32([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); pgm.setAttribute('uv', F32([0, 0, 1, 0, 1, 1, 0, 1], 2)); pgm.setIndex([0, 1, 2, 0, 2, 3]);
  const seats = []; O.forEach((o, k) => { const b = O[(k + 1) % N]; for (let r = 0; r < ROWS; r++) { const p = out(o, R0(o) + (r + 0.35) * RW), q = out(b, R0(b) + (r + 0.35) * RW), l = Math.hypot(p[0] - q[0], p[1] - q[1]), n = Math.floor(l / 1.05 + Math.random()); for (let e = 0; e < n; e++) { const f = (e + 0.5) / n, m = lerp(rowsAt(o), rowsAt(b), f); if (r > m - 1 || Math.random() < 0.14 + 0.2 * (1 - sideK(o))) continue; seats.push([lerp(p[0], q[0], f), Y0 + r * RH, lerp(p[1], q[1], f), Math.atan2(lerp(o.nx, b.nx, f), lerp(o.nz, b.nz, f)), lerp(o.z, b.z, f)]); } } });
  seats.sort(() => Math.random() - 0.5);
  const ip = new Float32Array(seats.length * 4), ic = new Float32Array(seats.length * 3), NE = [0xe9e4da, 0x20242c, 0x5a6472, 0x2f4a72, 0x7a4b36, 0xc9c2b4, 0x3d5a45];
  seats.forEach((s, k) => { ip.set([s[0], s[1], s[2], s[3]], k * 4); const c = Math.random() < 0.6 ? lin(TEAMS[s[4] + (Math.random() - 0.5) * 50 > 0 ? 1 : 0].c, 0.45 + Math.random() * 0.6) : lin(NE[Math.random() * 7 | 0], 0.5 + Math.random() * 0.5); ic.set([c.r, c.g, c.b], k * 3); });
  pgm.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 4)); pgm.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 3)); pgm.instanceCount = w.crowdN = seats.length; w.crowdU.atlas = { value: atlas };
  const cm = new THREE.MeshLambertMaterial({ side: D }); cm.onBeforeCompile = s => {
    Object.assign(s.uniforms, w.crowdU);
    s.vertexShader = 'attribute vec4 ip;attribute vec3 ic;uniform float t,hype,flash,ola;varying vec3 vC,vK;varying vec2 vA,vQ;varying float vF;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'float ca=cos(ip.w),sa=sin(ip.w);vec3 objectNormal=normalize(vec3(sa,.9,ca));').replace('#include <begin_vertex>', `float ph=fract(ip.x*7.31+ip.z*3.17),jp=abs(sin(t*(3.+ph*3.)+ph*20.))*(.02+hype*.5*step(.25,ph)),up=step(1.-hype*.95-.03,fract(ph*5.3+floor(t*(1.4+ph)+ph*7.)*.37));
      // la ola : ceux que la vague atteint se lèvent, bras en l’air
      float wv=step(-50.,ola)*(1.-smoothstep(0.,.45,abs(mod(atan(ip.x,ip.z)-ola+3.14159265,6.2831853)-3.14159265)));up=max(up,step(.3,wv));jp+=wv*1.7;
      vec3 q=position;q.xy*=.8+.12*fract(ph*31.);q.x*=1.32;q.y+=jp;vec3 Rg=vec3(ca,0.,-sa),Vw=normalize(cameraPosition-(modelMatrix*vec4(ip.xyz,1.)).xyz),Up=normalize(mix(vec3(0.,1.,0.),cross(Vw,Rg),smoothstep(.12,.55,Vw.y)*.85));vec3 transformed=ip.xyz+Rg*q.x+Up*q.y;vC=ic;float sk=fract(ph*13.7);vK=vec3(sk,fract(ph*57.),0.);vA=(vec2(floor(fract(ph*91.)*8.),up)+uv*vec2(1.,1.))/vec2(8.,2.);
      // au but, des flashs d’appareils photo crépitent dans les tribunes
      vQ=uv;vF=step(.982,fract(ph*113.7+floor(t*11.+ph*5.)*.6180339))*flash;`);
    s.fragmentShader = 'uniform sampler2D atlas;varying vec3 vC,vK;varying vec2 vA,vQ;varying float vF;\n' + s.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb+=vF*vec3(9.,9.5,11.)*(1.-smoothstep(.16,.7,length((vQ-vec2(.5,.68))*vec2(1.,2.))));\n#include <tonemapping_fragment>').replace(/gl_FrontFacing/g, 'true').replace('#include <map_fragment>', 'vec4 k=texture2D(atlas,vA);if(k.a<.5)discard;diffuseColor.rgb*=(vC*max(0.,1.-k.g-k.b)+mix(vec3(.6,.34,.23),vec3(.1,.05,.03),vK.x*vK.x)*k.g+mix(vec3(.02,.014,.01),vec3(.3,.17,.06),vK.y*vK.y)*k.b)*k.r*1.15;');
  };
  const crowd = w.crowd = new THREE.Mesh(pgm, cm); crowd.frustumCulled = false; stage.add(crowd);
  w.show = makeShow(w, stage, seats, !AR.pit);

  // ---------- paysage ----------
  const hills = T.hills ?? 1, terr = (x, z) => { const r = Math.hypot(x, z); let h = -2 + hills * (smooth(280, 440, r) * 9 * vn(x * 0.03, z * 0.03) + smooth(380, 800, r) * (8 + 62 * vn(x * 0.009 + 3, z * 0.009))) + T.dunes * smooth(250, 330, r) * 10 * Math.abs(Math.sin(x * 0.017 + 2.2 * Math.sin(z * 0.012)));
    // lagon : des îlots au milieu de l'eau ; cratère : des rivières de lave
    if (T.sea && vn(x * 0.012 + 8, z * 0.012) < 0.55) h = lerp(h, -9, smooth(318, 352, r) * (1 - smooth(640, 760, r)));
    if (T.lava) h -= 6 * smooth(0.1, 0.02, Math.abs(vn(x * 0.011 + 4, z * 0.011) - 0.5)) * smooth(232, 256, r);
    const d = Math.hypot((x + 100) * 0.72, Math.max(0, 460 - z) + Math.max(0, z - 610)); return lerp(-9, h, smooth(130, 210, d)); };
  const NA = 160, NR = 30, tpz = [], tcl = [], tix = [], cG = lin(T.land[0]), cF = lin(T.land[1]), cM = lin(T.land[2]);
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NR; j++) { const a = i / NA * Math.PI * 2, r = 200 * Math.pow(880 / 200, j / NR), x = Math.cos(a) * r, z = Math.sin(a) * r; tpz.push(x, terr(x, z), z); const c = cF.clone().lerp(cG, smooth(0.3, 0.7, vn(x * 0.05, z * 0.05))).lerp(cM, 0.5 * smooth(0.55, 0.8, vn(x * 0.09 + 4, z * 0.09))); tcl.push(c.r, c.g, c.b); }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j; tix.push(a, a + NR + 1, a + 1, a + 1, a + NR + 1, a + NR + 2); }
  const teg = new THREE.BufferGeometry(); teg.setAttribute('position', F32(tpz, 3)); teg.setAttribute('color', F32(tcl, 3)); teg.setIndex(tix); teg.computeVertexNormals(); if (teg.attributes.normal.getY(40) < 0) { teg.setIndex(tix.map((_, k) => tix[k - k % 3 + [0, 2, 1][k % 3]])); teg.computeVertexNormals(); } const sol = new THREE.Mesh(teg, S({ vertexColors: true, roughness: 1 })); if (!T.noLand) stage.add(sol);
  if (T.lava) {
    // une mer de lave sous la roche : des croûtes sombres séparées par des veines incandescentes, qui dérivent
    const lave = canvasTex(512, 512, g => { g.fillStyle = '#ff6a12'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 420; k++) { const x = Math.random() * 512, y = Math.random() * 512, r = 9 + Math.random() * 30; g.fillStyle = `rgb(${40 + Math.random() * 90 | 0},${6 + Math.random() * 14 | 0},4)`; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.5 + (k % 5) * 0.12), k, 0, 7); g.fill(); } } for (let k = 0; k < 160; k++) { g.fillStyle = '#ffd25a'; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); } }, true);
    lave.repeat.set(14, 14); const l = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ map: lave, color: new THREE.Color(2.4, 2.4, 2.4) })); l.rotation.x = -Math.PI / 2; l.position.y = -5; stage.add(l);
    w.anim.push(t => lave.offset.set(t * 0.004, t * 0.0026));
  } else if (T.lake !== null) { const lake = new THREE.Mesh(new THREE.PlaneGeometry(...T.sea ? [2600, 2600] : [1300, 700]), S({ color: lin(T.lake), roughness: T.lakeR, metalness: 0.05 })); lake.rotation.x = -Math.PI / 2; lake.position.set(T.sea ? 0 : -100, -4.2, T.sea ? 0 : 620); stage.add(lake); }
  // plantes du stade : des silhouettes peintes sur deux plans croisés, une série par espèce
  const sapin = (kind, g) => { if (kind === 'mort') return paintDeadTree(g); if (kind === 'cactus') return paintCactus(g); let s = 77; const rn = () => (s = s * 16807 % 2147483647) / 2147483647; g.strokeStyle = '#2b2018'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 512); g.lineTo(128, 60); g.stroke(); g.lineCap = 'round'; for (let k = 0; k < 2600; k++) { const f = Math.pow(k / 2600, 0.72), y = 14 + f * 462, W0 = 4 + f * 104 * (0.8 + 0.2 * Math.sin(f * 46)), m = rn() < 0.5 ? -1 : 1, a = rn(), x = 128 + m * W0 * a * 0.8, l = 7 + f * 20 * rn(), v = 20 + 46 * a * rn() + (m < 0 ? 12 : 0); g.lineWidth = 1.6 + rn() * 2.4; g.strokeStyle = `rgb(${v * 0.62 | 0},${v + 22 | 0},${v * 0.55 | 0})`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + m * l * 0.7, y + 2, x + m * l, y + l * 0.5); g.stroke(); } if (kind === 'givre') snowOn(g); };
  const sortes = T.trees ? [].concat(T.trees) : [], tw = T.tw || 3.4, th = T.th || 13.6;
  const trg = new THREE.BufferGeometry(), tq = [], tu = [], tj = []; for (const [cx, cz] of [[1, 0], [0, 1]]) { const o = tq.length / 3; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { tq.push(a * cx * tw, b * th - 0.4, a * cz * tw); tu.push(a / 2 + 0.5, b); } tj.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  trg.setAttribute('position', F32(tq, 3)); trg.setAttribute('normal', F32(tq.map((_, k) => [0.25, 0.94, 0.25][k % 3]), 3)); trg.setAttribute('uv', F32(tu, 2)); trg.setIndex(tj);
  const tr = [], du = new THREE.Object3D();
  // les géantes viennent en tête de liste : une qualité réduite ne les enlève pas
  if (T.giants && sortes.length) { const [n, de, a] = T.giants; for (let k = 0; tr.length < n && k < 400; k++) { const x = (Math.random() - 0.5) * 330, z = (tr.length % 2 ? 1 : -1) * (272 + Math.random() * 75), h = terr(x, z); if (h > -3.4) tr.push([x, h, z, de + Math.random() * (a - de)]); } }
  for (let k = 0; k < 40000 && tr.length < T.count; k++) { const a = Math.random() * 6.283, r = 250 + 560 * Math.pow(Math.random(), 0.9), x = Math.cos(a) * r, z = Math.sin(a) * r, h = terr(x, z); if (h < -2.8 || (Math.abs(x) < 232 && Math.abs(z) < 262) || vn(x * 0.022 + 5, z * 0.022) < 0.58 - smooth(300, 560, r) * 0.42) continue; tr.push([x, h, z]); }
  w.treeSets = sortes.map((kind, i) => {
    const liste = tr.filter((_, k) => k % sortes.length === i); if (!liste.length) return null;
    let graine = 977 + i * 131; const rn = () => (graine = graine * 16807 % 2147483647) / 2147483647, H = Math.round(256 * th / (2 * tw));
    const map = PLANTES[kind] ? canvasTex(256, H, g => PLANTES[kind](g, 256, H, rn)) : canvasTex(256, 512, g => sapin(kind, g));
    // les plantes lumineuses (champignons, cristaux) ne dépendent pas de la lumière du stade
    const luit = T.glow && (!T.glowKinds || T.glowKinds.includes(kind)), mat = luit ? new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: D, color: new THREE.Color().setScalar(T.glow) }) : new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: D });
    if (!luit) mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace(/gl_FrontFacing/g, 'true'); };
    const mesh = new THREE.InstancedMesh(trg, mat, liste.length); mesh.frustumCulled = false;
    liste.forEach((p, k) => { du.position.set(p[0], p[1], p[2]); du.rotation.y = Math.random() * 6; const e = (p[3] || 0.65 + Math.random() * 0.75) * (kind === 'cactus' ? 0.55 : 1); du.scale.set(e, e * (0.85 + Math.random() * 0.45), e); du.updateMatrix(); mesh.setMatrixAt(k, du.matrix); mesh.setColorAt(k, new THREE.Color().setScalar(0.75 + Math.random() * 0.7)); });
    stage.add(mesh); return mesh;
  }).filter(Boolean);
  // chalets au bord du lac
  const ch = [[-290, 265, 0.6], [-350, 238, 1.4], [250, 298, -0.7], [322, 330, -1.2], [-276, -332, 2.3], [190, -362, 3.4]], cg = unpack(ASSETS.chalet), vg = unpack(ASSETS.vitres), cI = new THREE.InstancedMesh(cg, S({ vertexColors: true, roughness: 0.9, side: D }), ch.length), wM = w.winM = new THREE.MeshBasicMaterial({ side: D }), vI = new THREE.InstancedMesh(vg, wM, ch.length);
  ch.forEach(([x, z, r], k) => { du.position.set(x, Math.max(terr(x, z), -2.5) - 0.2, z); du.rotation.y = r; du.scale.setScalar(2.3); du.updateMatrix(); cI.setMatrixAt(k, du.matrix); vI.setMatrixAt(k, du.matrix); }); if (T.chalets) stage.add(cI, vI);

  let graine = 31337; const hasard = () => (graine = graine * 16807 % 2147483647) / 2147483647;
  for (const nom of T.decor || []) DECORS[nom]({ stage, terr, T, S, w, rn: hasard });

  // ---------- plots de nectar ----------
  const dm = S({ color: lin(0x1c1e23), roughness: 0.4, metalness: 0.75 }), amb = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.05, 0.14) });
  const cry = new THREE.LatheGeometry([[0.001, -1], [0.62, -0.5], [0.62, 0.5], [0.001, 1]].map(p => new THREE.Vector2(...p)), 6), cryM = new THREE.MeshPhysicalMaterial({ color: lin(0xffa31a), emissive: new THREE.Color(0.85, 0.27, 0.015), roughness: 0.1, metalness: 0, clearcoat: 1, flatShading: true });
  const hx = (r, h, y) => { const g = new THREE.CylinderGeometry(r, r * 1.08, h, 6); g.translate(0, y, 0); return g; }, bigs = PADS.filter(p => p.big), small = PADS.filter(p => !p.big), M4 = new THREE.Matrix4(), ON = new THREE.Color(1, 1, 1), OFF = new THREE.Color(0.12, 0.13, 0.2), FILL = new THREE.Color(0.36, 0.34, 0.4), NONE = new THREE.Color(0, 0, 0), mix = new THREE.Color();
  const inst = (g, m, L) => { const e = new THREE.InstancedMesh(g, m, L.length); L.forEach((p, k) => { e.setMatrixAt(k, M4.makeTranslation(p.x, 0, p.z)); e.setColorAt(k, ON); }); e.frustumCulled = false; e.receiveShadow = true; root.add(e); return e; };
  inst(hx(3.4, 0.16, 0.06), dm, bigs); inst(hx(2.1, 0.12, 0.17), dm, bigs); inst(hx(2.1, 0.09, 0.03), dm, small);
  const topB = inst(hx(2.6, 0.07, 0.16), amb, bigs), topS = inst(hx(1.45, 0.07, 0.085), amb, small), gems = inst(cry, cryM, bigs); gems.castShadow = true;
  // halo ambré posé sur l'herbe
  const poolT = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#666'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), poolG = new THREE.PlaneGeometry(17, 17); poolG.rotateX(-Math.PI / 2); poolG.translate(0, 0.03, 0);
  const pool = inst(poolG, new THREE.MeshBasicMaterial({ map: poolT, color: new THREE.Color(0.5, 0.2, 0.03), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), bigs);
  const dotG = new THREE.PlaneGeometry(7, 7); dotG.rotateX(-Math.PI / 2); dotG.translate(0, 0.03, 0);
  const dots = inst(dotG, new THREE.MeshBasicMaterial({ map: poolT, color: new THREE.Color(0.34, 0.14, 0.02), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), small);
  bigs.forEach((p, k) => w.pads.push({ p, k, top: topB, big: true, step: 9 })); small.forEach((p, k) => w.pads.push({ p, k, top: topS, step: 9 }));
  w.stepPads = (t, eye) => {
    for (const f of w.anim) f(t);
    for (const e of w.pads) {
      // vidé, le plot reste visible et se remplit peu à peu avant de se rallumer
      const on = e.p.t <= 0, step = on ? 9 : clamp(Math.floor((1 - e.p.t / (e.big ? 10 : 4)) * 9), 0, 8);
      if (e.step !== step) { e.step = step; e.top.setColorAt(e.k, on ? ON : mix.copy(OFF).lerp(FILL, step / 8)); e.top.instanceColor.needsUpdate = true; const glow = e.big ? pool : dots; glow.setColorAt(e.k, on ? ON : NONE); glow.instanceColor.needsUpdate = true; }
      if (e.big) { du.position.set(e.p.x, 3.4 + Math.sin(t * 2 + e.p.x) * 0.3, e.p.z); du.rotation.set(0, t * 1.1, 0); du.scale.setScalar(on ? Math.max(0.0001, 1.7 * clamp((du.position.distanceTo(eye) - 6) / 5, 0, 1)) : 0.0001); // s'efface tout près de la caméra
        du.updateMatrix(); gems.setMatrixAt(e.k, du.matrix); }
    }
    gems.instanceMatrix.needsUpdate = true;
  };

  // ---------- le temps qu'il fait ----------
  if (T.weather) { w.weather = weather(T.weather); root.add(w.weather.points); }
  if (T.storm) w.storm = makeStorm(root, domeMat.uniforms.bolt, hemi, renderer, () => w.mood);

  // ---------- décor propre au mode ----------
  w.view = buildModeView(root, AR.mode);

  // ---------- ambiance ----------
  w.setMood = id => {
    const m = w.mood = MOODS[id] || MOODS.couchant; skyU.sun.value.set(...m.sun).normalize(); for (const k of ['zen', 'hor', 'anti', 'glow', 'cl', 'cd']) skyU[k].value.set(...m[k]); for (const k of ['cover', 'stars', 'aurora', 'water', 'planet']) skyU[k].value = m[k] || 0;
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(skyRT); renderer.render(bakeS, bakeC); renderer.setRenderTarget(null); domeMat.uniforms.map.value = skyRT.texture; domeMat.uniforms.mtn.value = PAN.paint(m);
    eG.material.color.setRGB(...T.envg).multiplyScalar(0.6 + m.flood * 0.5); eL.color.setScalar(4 + 9 * m.flood); eD.color.setRGB(0.05, 0.055, 0.07); renderer.toneMapping = tm;
    if (w.env) w.env.dispose(); w.env = pm.fromScene(envS, 0.012); scene.environment = w.env.texture;
    scene.fog = new THREE.Fog(lin(m.fog), m.near || 300, m.far || 1700); sun.color.copy(lin(m.key)); sun.intensity = m.keyI; w.sunDir.set(m.sun[0], 0, m.sun[2]).normalize().multiplyScalar(0.72); w.sunDir.y = Math.max(0.78, m.sun[1]); w.sunDir.normalize();
    hemi.color.copy(lin(m.sky)); hemi.groundColor.copy(lin(m.gnd)); hemi.intensity = m.hemi; mats.lamp.color.setRGB(1, 0.96, 0.88).multiplyScalar(0.6 + 4.2 * m.flood); tU.lampC.value.copy(mats.lamp.color); adM.color.setScalar(0.8 + 0.8 * Math.min(1, m.flood)); gU.lum.value = m.flood > 1.2 ? 0.5 : 0.85; wM.color.setRGB(1, 0.62, 0.25).multiplyScalar(m.stars > 0.1 ? 2.4 : 0.12); renderer.toneMappingExposure = m.exp; scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.needsUpdate = true; });
  };
  // libérer le décor avant d'en construire un autre
  w.dispose = () => {
    scene.remove(root); scene.environment = null; const done = new Set();
    root.traverse(o => {
      o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose?.();
      for (const m of [].concat(o.material || [])) if (!done.has(m)) { done.add(m); for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) u.value.dispose(); m.dispose(); }
    });
    for (const t of [turf, blades, atlas]) t.dispose(); sun.shadow.map?.dispose(); skyRT.dispose(); w.env?.dispose(); pm.dispose();
    for (const hidden of [bakeS, envS]) hidden.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); // les deux scènes qui ne sont jamais affichées
  };
  return w;
}
// ---------- arbres des autres stades ----------
function paintDeadTree(g) {
  let s = 41; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.strokeStyle = '#1d1a14'; g.lineCap = 'round';
  const branch = (x, y, a, len, wd) => {
    const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (rn() - 0.5) * 18, (y + y2) / 2, x2, y2); g.stroke();
    if (wd > 3) for (let k = 0; k < 2 + (rn() > 0.6); k++) branch(x2, y2, a + (rn() - 0.5) * 1.7, len * (0.62 + rn() * 0.2), wd * 0.58);
  };
  branch(128, 512, Math.PI / 2, 190, 22); branch(122, 390, 2.25, 100, 9); branch(134, 340, 0.85, 110, 9);
  // mousse qui pend
  g.strokeStyle = 'rgba(78,110,62,.9)'; for (let k = 0; k < 90; k++) { const x = 40 + rn() * 176, y = 60 + rn() * 230; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rn() - 0.5) * 6, y + 14 + rn() * 26); g.globalCompositeOperation = 'destination-over'; g.stroke(); g.globalCompositeOperation = 'source-over'; }
}
function paintCactus(g) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const arm = (pts, wd) => { for (const [w, c] of [[wd, '#2f5a32'], [wd * 0.62, '#3f7340'], [wd * 0.16, '#5b9155']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); } };
  arm([[128, 500], [128, 120]], 62); arm([[128, 340], [62, 340], [62, 220]], 36); arm([[128, 280], [196, 280], [196, 150]], 36);
}
// la neige s'accroche aux branches déjà peintes
function snowOn(g) {
  let s = 9; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < 1500; k++) { const x = 20 + rn() * 216, y = 10 + rn() * 470; g.fillStyle = `rgba(${228 + rn() * 27 | 0},${236 + rn() * 19 | 0},255,${0.55 + rn() * 0.45})`; g.beginPath(); g.ellipse(x, y, 3 + rn() * 8, 1.5 + rn() * 3, 0, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
}

// ---------- le temps qu'il fait ----------
// Neige, sable, pétales, feuilles, cendres ou bulles vivent dans une boîte qui suit la caméra et se referme sur
// elle-même ; les lucioles dansent autour du terrain. Tout est animé sur la carte graphique à partir d'une graine par point.
function weather(kind) {
  if (kind === 'pluie') return rain();
  const n = { neige: 2600, sable: 1600, lucioles: 320, petales: 1500, feuilles: 650, pollen: 480, spores: 520, bulles: 600, cendres: 1100 }[kind], seed = new Float32Array(n * 4);
  for (let k = 0; k < seed.length; k++) seed[k] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const U = { t: { value: 0 }, eye: { value: new V3() }, h: { value: 600 } };
  const chute = (box, vy, x, z) => `vec3 box=vec3(${box});vec3 p=seed.xyz*box;p.y+=t*${vy};p.x+=${x};p.z+=${z};p.y=mod(p.y,box.y);p.xz=mod(p.xz-eye.xz+box.xz*.5,box.xz)+eye.xz-box.xz*.5;`;
  const move = {
    neige: 'vec3 box=vec3(90.,34.,90.);vec3 p=seed.xyz*box;p.y-=t*(2.6+2.8*seed.w);p.x+=sin(t*.7+seed.w*20.)*1.4+t*1.1;p.z+=cos(t*.5+seed.x*20.)*1.1;p.y=mod(p.y,box.y);p.xz=mod(p.xz-eye.xz+box.xz*.5,box.xz)+eye.xz-box.xz*.5;float size=.08+.09*seed.w;float a=.92*smoothstep(44.,30.,length(p.xz-eye.xz));',
    sable: 'vec3 box=vec3(96.,7.,96.);vec3 p=seed.xyz*box;p.y=seed.y*seed.y*box.y+sin(t*2.+seed.w*30.)*.3;p.x+=t*(15.+11.*seed.w);p.z+=sin(t*.9+seed.x*25.)*2.+t*3.;p.xz=mod(p.xz-eye.xz+box.xz*.5,box.xz)+eye.xz-box.xz*.5;float size=.05+.07*seed.w;float a=.55*smoothstep(46.,24.,length(p.xz-eye.xz));',
    lucioles: 'vec3 p=vec3((seed.x-.5)*250.,.6+seed.y*seed.y*13.,(seed.z-.5)*370.);p+=vec3(sin(t*.4+seed.w*40.),sin(t*.9+seed.x*30.)*.5,cos(t*.33+seed.y*50.))*2.4;float size=.34+.26*seed.w;float a=pow(.5+.5*sin(t*(1.2+seed.w*2.)+seed.x*44.),3.);',
    petales: chute('80.,26.,80.', '-(.9+.8*seed.w)', 'sin(t*1.1+seed.w*30.)*1.6+t*.9', 'cos(t*.8+seed.x*24.)*1.3') + 'float size=.21+.15*seed.w;float a=.95*smoothstep(40.,26.,length(p.xz-eye.xz));',
    feuilles: chute('84.,28.,84.', '-(1.3+1.1*seed.w)', 'sin(t*.9+seed.w*30.)*2.4+t*1.4', 'cos(t*.7+seed.x*24.)*1.7') + 'float size=.26+.2*seed.w;float a=.97*smoothstep(42.,28.,length(p.xz-eye.xz));',
    pollen: chute('70.,16.,70.', '(.18+sin(seed.w*50.)*.2)', 'sin(t*.35+seed.z*40.)*2.5+t*.5', 'cos(t*.3+seed.x*33.)*2.5') + 'float size=.07+.06*seed.w;float a=.8*(.6+.4*sin(t*2.+seed.w*50.))*smoothstep(36.,20.,length(p.xz-eye.xz));',
    spores: chute('80.,20.,80.', '(.45+.7*seed.w)', 'sin(t*.6+seed.z*40.)*2.', 'cos(t*.5+seed.x*33.)*2.') + 'float size=.11+.15*seed.w;float a=.85*(.55+.45*sin(t*1.6+seed.w*40.))*smoothstep(42.,24.,length(p.xz-eye.xz));',
    bulles: chute('84.,30.,84.', '(1.6+1.9*seed.w)', 'sin(t*2.2+seed.z*40.)*.35', 'cos(t*2.+seed.x*33.)*.35') + 'float size=.1+.3*seed.w*seed.w;float a=.85*smoothstep(42.,26.,length(p.xz-eye.xz))*smoothstep(0.,2.,p.y);',
    cendres: chute('86.,30.,86.', '-(.5+.9*seed.w)', 'sin(t*.8+seed.w*30.)*1.8+t*1.6', 'cos(t*.6+seed.x*24.)*1.5') + 'float size=.07+.1*seed.w;float a=.9*smoothstep(44.,28.,length(p.xz-eye.xz));'
  }[kind];
  const color = { neige: 'vec3(.94,.96,1.)', sable: 'vec3(.87,.66,.42)', lucioles: 'vec3(.82,1.,.34)', petales: 'mix(vec3(1.,.6,.77),vec3(1.,.91,.95),vS)', feuilles: 'mix(vec3(.66,.13,.03),vec3(1.,.6,.07),vS)', pollen: 'vec3(1.,.85,.34)', spores: 'mix(vec3(.3,.95,1.),vec3(.9,.45,1.),vS)', bulles: 'vec3(.8,.97,1.)', cendres: 'vS>.84?vec3(1.6,.5,.06):vec3(.33,.29,.27)' }[kind];
  // les pétales et les feuilles tournent sur eux-mêmes, les bulles sont des anneaux avec un reflet
  const lueur = kind === 'lucioles' || kind === 'spores' || kind === 'pollen';
  const forme = kind === 'petales' || kind === 'feuilles' ? 'vec2 u=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);u=mat2(c,s,-s,c)*u;u.y*=1.7+.8*sin(vR*1.7);float d=length(u);if(d>.5)discard;float m=smoothstep(.5,.36,d);'
    : kind === 'bulles' ? 'float d=length(gl_PointCoord-.5);if(d>.5)discard;float m=smoothstep(.5,.43,d)*(.14+.86*smoothstep(.28,.45,d))+.75*smoothstep(.13,.04,length(gl_PointCoord-vec2(.36,.34)));'
      : `float d=length(gl_PointCoord-.5);if(d>.5)discard;float m=smoothstep(.5,${kind === 'lucioles' || kind === 'spores' ? '.05' : '.2'},d);`;
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: lueur ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 seed;uniform float t,h;uniform vec3 eye;varying float vA,vS,vR;void main(){${move}vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*projectionMatrix[1][1]*h*.5/max(.6,-mv.z);vA=a*smoothstep(1.,4.,-mv.z);vS=seed.w;vR=seed.x*6.28+t*(1.+seed.y*2.6);}`,
    fragmentShader: `varying float vA,vS,vR;void main(){${forme}gl_FragColor=vec4(${color},vA*m);}`
  }));
  points.frustumCulled = false; points.renderOrder = 6;
  return { points, count: n, update(t, eye, h) { U.t.value = t; U.eye.value.copy(eye); U.h.value = h; } };
}

// la pluie : des traits qui tombent en biais autour de la caméra, et des éclaboussures au sol
function rain() {
  const n = 2400, seed = new Float32Array(n * 8), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const r = [Math.random(), Math.random(), Math.random(), Math.random()]; seed.set(r, i * 8); seed.set(r, i * 8 + 4); end[i * 2 + 1] = 1; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const U = { t: { value: 0 }, eye: { value: new V3() }, h: { value: 600 } };
  const drops = new THREE.LineSegments(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 seed;attribute float end;uniform float t;uniform vec3 eye;varying float vA;void main(){vec3 box=vec3(72.,30.,72.);vec3 v=vec3(7.,-(40.+16.*seed.w),2.5);vec3 p=seed.xyz*box+v*t;p.y=mod(p.y,box.y);p.xz=mod(p.xz-eye.xz+box.xz*.5,box.xz)+eye.xz-box.xz*.5;float d=length(p.xz-eye.xz);p-=end*v*.03;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;vA=(.42-.34*end)*smoothstep(36.,8.,d)*smoothstep(.5,3.,-mv.z);}',
    fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(.68,.76,.92,vA);}'
  }));
  const m = 420, s2 = new Float32Array(m * 4); for (let k = 0; k < s2.length; k++) s2[k] = Math.random();
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3)); g2.setAttribute('seed', new THREE.BufferAttribute(s2, 4));
  // à chaque cycle, une goutte frappe ailleurs : un petit anneau qui s'ouvre et s'efface
  const splash = new THREE.Points(g2, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 seed;uniform float t,h;uniform vec3 eye;varying float vA;void main(){float q=t*2.6+seed.w*7.,k=floor(q),f=q-k;vec2 r=fract(sin(vec2(k*12.9898+seed.x*78.233,k*4.1414+seed.z*31.7))*43758.5453);vec2 box=vec2(44.,44.);vec2 xz=mod(r*box+seed.xy*box-eye.xz+box*.5,box)+eye.xz-box*.5;vec4 mv=viewMatrix*vec4(xz.x,.06,xz.y,1.);gl_Position=projectionMatrix*mv;float size=.06+.24*f;gl_PointSize=size*projectionMatrix[1][1]*h*.5/max(.6,-mv.z);vA=(1.-f)*.34*smoothstep(22.,6.,length(xz-eye.xz))*step(abs(xz.x),128.)*step(abs(xz.y),160.);}',
    fragmentShader: 'varying float vA;void main(){vec2 u=gl_PointCoord-.5;u.y*=2.6;float d=length(u);float ring=smoothstep(.5,.4,d)*smoothstep(.22,.34,d);gl_FragColor=vec4(.75,.83,.95,vA*ring);}'
  }));
  for (const o of [drops, splash]) { o.frustumCulled = false; o.renderOrder = 6; }
  drops.add(splash);
  return { points: drops, count: n * 2, update(t, eye, h) { U.t.value = t; U.eye.value.copy(eye); U.h.value = h; } };
}
// l'orage : des éclairs au loin, le ciel et le stade qui s'illuminent, puis le tonnerre après un temps selon la distance
function makeStorm(root, sky, hemi, renderer, mood) {
  const SEG = 18, pos = new Float32Array((SEG + 14) * 12), idx = [];
  for (let k = 0; k < SEG + 14; k++) idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const M = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.7, 4.8), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const bolt = new THREE.Mesh(g, M); bolt.frustumCulled = false; bolt.visible = false; bolt.renderOrder = -9; root.add(bolt);
  const a = new V3(), b = new V3(), side = new V3(), pts = [];
  let next = 0, at = -9, power = 0, thunder = null, n = 0;
  const seg = (p, q, wd) => { side.subVectors(q, p).cross(p).normalize().multiplyScalar(wd); pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z, q.x + side.x, q.y + side.y, q.z + side.z, q.x - side.x, q.y - side.y, q.z - side.z], n++ * 12); };
  const draw = (ang, dist) => {
    const top = new V3(Math.cos(ang) * dist, 260 + Math.random() * 60, Math.sin(ang) * dist), foot = new V3(Math.cos(ang + 0.06 * (Math.random() - 0.5)) * dist * 0.97, -6, Math.sin(ang + 0.06 * (Math.random() - 0.5)) * dist * 0.97);
    pts.length = 0; for (let i = 0; i <= SEG; i++) { const p = top.clone().lerp(foot, i / SEG); if (i && i < SEG) p.add(a.set((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 34)); pts.push(p); }
    n = 0; for (let i = 0; i < SEG; i++) seg(pts[i], pts[i + 1], 1.7 * (1 - i / SEG * 0.6));
    for (const k of [5, 11]) { a.copy(pts[k]); for (let j = 0; j < 7; j++) { b.copy(a).add(side.set((Math.random() - 0.2) * 26 * (k === 5 ? 1 : -1), -12 - Math.random() * 14, (Math.random() - 0.5) * 26)); seg(a.clone(), b.clone(), 0.55); a.copy(b); } }
    g.setDrawRange(0, n * 6); g.attributes.position.needsUpdate = true;
  };
  const pulse = x => x < 0 ? 0 : Math.max(Math.exp(-x * 17), x > 0.09 ? 0.75 * Math.exp(-(x - 0.09) * 15) : 0, x > 0.23 ? 0.5 * Math.exp(-(x - 0.23) * 9) : 0);
  return {
    // rend le tonnerre à faire entendre maintenant (proche : 0 à 1), ou rien ; calm : ni éclair ni flash (animations réduites)
    step(t, calm) {
      if (!next) next = t + 1.5 + Math.random() * 3;
      if (t >= next) {
        next = t + 5 + Math.random() * 11; at = t; const near = Math.random(); power = 0.45 + near * 0.55;
        thunder = { when: t + 0.35 + (1 - near) * 2.6, near };
        if (!calm) draw(Math.random() * 6.283, 620 - near * 180);
      }
      const e = calm ? 0 : pulse(t - at) * power, m = mood();
      sky.value = e * 0.7; bolt.visible = e > 0.04; M.opacity = Math.min(1, e * 1.4);
      if (m) { hemi.intensity = m.hemi + e * 1.2; renderer.toneMappingExposure = m.exp * (1 + e * 0.18); }
      if (thunder && t >= thunder.when) { const out = thunder; thunder = null; return out; }
      return null;
    }
  };
}

// sols du hockey et du basket, peints à la volée
function iceTex() {
  const t = canvasTex(512, 512, g => {
    g.fillStyle = '#a3bfd8'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 900; k++) { const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.28, l = 6 + Math.random() * 70; g.strokeStyle = Math.random() < 0.6 ? 'rgba(255,255,255,.55)' : 'rgba(110,145,185,.22)'; g.lineWidth = 0.6 + Math.random(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.25) * l, y + Math.sin(a + 0.25) * l); g.stroke(); }
    g.strokeStyle = 'rgba(70,125,185,.13)'; g.lineWidth = 3; const r = 512 / 6; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 7; j++) { hexPath(g, i * r * 1.5, j * r * 0.866 + (i & 1 ? r * 0.433 : 0), r / 2); g.stroke(); }
  }, true);
  t.repeat.set(1 / 40, 1 / 40); return t;
}
function woodTex() {
  const t = canvasTex(512, 512, g => {
    for (let i = 0; i < 16; i++) {
      const x = i * 32; let y = -Math.random() * 200;
      while (y < 512) { const h = 120 + Math.random() * 220, l = 33 + Math.random() * 11; g.fillStyle = `hsl(${27 + Math.random() * 7},${52 + Math.random() * 12}%,${l}%)`; g.fillRect(x, y, 32, h); g.fillStyle = 'rgba(40,18,4,.5)'; g.fillRect(x, y + h - 1.5, 32, 1.5); for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(${Math.random() < 0.5 ? '60,28,6' : '255,214,160'},.16)`; g.lineWidth = 1; const gx = x + 3 + Math.random() * 26; g.beginPath(); g.moveTo(gx, y); g.bezierCurveTo(gx + 4, y + h * 0.3, gx - 4, y + h * 0.7, gx + 1, y + h); g.stroke(); } y += h; }
      g.fillStyle = 'rgba(35,16,4,.55)'; g.fillRect(x, 0, 1.2, 512);
    }
  }, true);
  t.repeat.set(1 / 24, 1 / 24); return t;
}
// cadre d'ombre centré sur l'action, calé sur les pixels de la carte pour éviter le scintillement
function aimSun(w, p) { const s = 96 / w.sun.shadow.mapSize.x, x = Math.round(p.x / s) * s, z = Math.round(p.z / s) * s; w.sun.target.position.set(x, 0, z); w.sun.position.set(x, 0, z).addScaledVector(w.sunDir, 140); w.sun.target.updateMatrixWorld(); }

// ballon de basket : les mêmes panneaux, en cuir orange aux coutures sombres
function basketMesh() { const G = ballMesh(), [l, d] = G.children; l.material.color.copy(lin(0xe0701c)); l.material.roughness = 0.6; l.material.clearcoat = 0.15; d.material.color.copy(lin(0x2a1408)); return G; }
// palet : cylindre de rayon 1 et de demi-hauteur 1, mis à l'échelle par le jeu ; bande et écusson lumineux
function puckMesh() {
  const G = new THREE.Group(), D = THREE.DoubleSide, add = (g, m, y = 0) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; G.add(o); return o; };
  const rubber = new THREE.MeshStandardMaterial({ color: lin(0x15171d), roughness: 0.42, metalness: 0.25 }), steel = new THREE.MeshStandardMaterial({ color: lin(0x8d96a6), roughness: 0.28, metalness: 0.85 }), glow = new THREE.MeshBasicMaterial({ color: lin(0xffc21a, 2.4), side: D });
  add(new THREE.CylinderGeometry(1, 1, 1.5, 48), rubber); add(new THREE.CylinderGeometry(0.9, 1, 0.25, 48), steel, 0.875); add(new THREE.CylinderGeometry(1, 0.9, 0.25, 48), steel, -0.875);
  add(new THREE.CylinderGeometry(1.012, 1.012, 0.34, 48, 1, true), glow);
  for (const [a, b] of [[0.42, 0.56], [0.16, 0.24]]) { const e = add(new THREE.RingGeometry(a, b, 6), glow, 1.02); e.rotation.x = -Math.PI / 2; }
  return G;
}
// ballon : panneaux du modèle fourni, assemblés en deux maillages
function ballMesh() {
  const G = new THREE.Group(), bag = { l: { p: [], n: [], i: [] }, d: { p: [], n: [], i: [] } }, m3 = new THREE.Matrix4(), v = new V3(), n = new V3(), r = new V3();
  for (const t of ASSETS.ball) {
    const g = unpack(t), P = g.attributes.position, Nn = g.attributes.normal, M = new Float32Array(dec(t.m).buffer), b = bag[t.dark ? 'd' : 'l'];
    for (let k = 0; k < t.k; k++) {
      const e = M.subarray(k * 12, k * 12 + 12); m3.set(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], 0, 0, 0, 1); const neg = m3.determinant() < 0, o = b.p.length / 3;
      for (let q = 0; q < P.count; q++) { v.fromBufferAttribute(P, q).applyMatrix4(m3); n.fromBufferAttribute(Nn, q).transformDirection(m3); r.copy(v).normalize(); if (n.dot(r) < 0) n.negate(); n.lerp(r, 0.35).normalize(); b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z); }
      const ix = g.index.array; for (let q = 0; q < ix.length; q += 3) b.i.push(o + ix[q], o + ix[q + (neg ? 2 : 1)], o + ix[q + (neg ? 1 : 2)]);
    }
  }
  const mt = { l: new THREE.MeshPhysicalMaterial({ color: lin(0xf6f4ee), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide }), d: new THREE.MeshPhysicalMaterial({ color: lin(0x14161c), roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide }) };
  for (const k in bag) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bag[k].p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(bag[k].n, 3)); g.setIndex(bag[k].i); const m = new THREE.Mesh(g, mt[k]); m.castShadow = true; G.add(m); }
  return G;
}
