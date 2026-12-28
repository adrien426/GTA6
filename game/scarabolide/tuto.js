'use strict';
// « Apprendre à jouer » : une commande à la fois, avec le bouton à presser qui clignote.
// G.n est l'étape en cours, G.ok le nombre d'étapes réussies, G.tuto l'état de l'étape.
const tutoBall = (x, y, z, frozen) => { Object.assign(G.tuto, { ball: true, frozen: !!frozen }); ballM.visible = true; ball.p.set(x, y, z); ball.v.set(0, 0, 0); ball.w.set(0, 0, 0); predict(ball); camSnap = true; };
const tutoNoBall = () => { G.tuto.ball = false; ballM.visible = false; ball.p.set(0, -60, 0); ball.v.set(0, 0, 0); };
const tutoCar = (c, x, z) => { c.reset(x, z, 0); camSnap = true; };

const TUTO = [
  {
    name: 'Rouler', hint: () => SET.auto ? ['#stick'] : ['#stick', '.r2'],
    say: {
      touch: () => SET.auto ? 'Pose ton pouce à gauche, pousse vers l’avant et roule jusqu’aux cercles dorés.' : 'Tiens R2, dirige avec le pouce gauche et roule jusqu’aux cercles dorés.',
      keys: 'Z pour avancer, Q et D pour tourner. Roule jusqu’aux cercles dorés.',
      gp: 'R2 pour accélérer, stick gauche pour tourner. Roule jusqu’aux cercles dorés.'
    },
    begin(c) { tutoNoBall(); tutoCar(c, 0, -100); tutoMarkAt(0, -60); },
    check(c, T) {
      if (Math.hypot(c.p.x - tutoRing.position.x, c.p.z - tutoRing.position.z) > 6) return false;
      if (T.k++) return true;
      tutoMarkAt(30, -26); SND.tone(520, 0.14, 'sine', 0.25, 780); return false;
    }
  },
  {
    name: 'Boost', hint: () => ['[data-b=circle]'],
    say: { touch: 'Tiens ○ et file tout droit jusqu’à la vitesse maximale.', keys: 'Tiens Maj et file tout droit jusqu’à la vitesse maximale.', gp: 'Tiens ○ et file tout droit jusqu’à la vitesse maximale.' },
    begin(c) { tutoNoBall(); tutoCar(c, 0, -132); },
    check: c => c.sonic
  },
  {
    name: 'Glisse', hint: () => ['[data-b=square]', '#stick'],
    say: { touch: 'En roulant, tiens □ tout en tournant : la voiture pivote d’un coup.', keys: 'En roulant, tiens Ctrl tout en tournant : la voiture pivote d’un coup.', gp: 'En roulant, tiens □ tout en tournant : la voiture pivote d’un coup.' },
    begin() { tutoNoBall(); },
    check(c, T, dt) { if (c.grounded && c.in.slide && Math.abs(c.in.sx) > 0.4 && c.v.lengthSq() > 100) T.acc += dt; return T.acc > 0.5; }
  },
  {
    name: 'Saut', hint: () => ['[data-b=cross]'],
    say: { touch: 'Appuie sur ✕ pour sauter.', keys: 'Appuie sur Espace pour sauter.', gp: 'Appuie sur ✕ pour sauter.' },
    begin() { tutoNoBall(); },
    check: (c, T) => T.ev.jump
  },
  {
    name: 'Pirouette', hint: () => ['[data-b=cross]', '#stick'],
    say: { touch: 'Appuie sur ✕, puis pousse le stick et appuie encore sur ✕.', keys: 'Espace, puis une direction (Z, Q, S ou D) et Espace de nouveau.', gp: 'Appuie sur ✕, puis pousse le stick et appuie encore sur ✕.' },
    begin() { tutoNoBall(); },
    check: (c, T) => T.ev.dodge
  },
  {
    name: 'Ballon', hint: () => ['#stick'],
    say: { touch: 'Fonce dans le ballon.', keys: 'Fonce dans le ballon.', gp: 'Fonce dans le ballon.' },
    begin(c) { SET.ballcam = true; tutoCar(c, 0, -48); tutoBall(0, ball.r, -14); },
    check: (c, T) => T.touched
  },
  {
    name: 'Caméra', hint: () => ['[data-b=tri]'], hold: 2,
    say: { touch: 'Appuie sur △ : la caméra suit le ballon ou reste derrière la voiture.', keys: 'Appuie sur C : la caméra suit le ballon ou reste derrière la voiture.', gp: 'Appuie sur △ : la caméra suit le ballon ou reste derrière la voiture.' },
    begin(c, T) { T.cam = SET.ballcam = true; tutoBall(0, ball.r, Math.min(c.p.z + 45, 100)); },
    check: (c, T) => SET.ballcam !== T.cam
  },
  {
    name: 'But', hint: () => ['#stick', '[data-b=circle]'], hold: 2.4,
    say: { touch: 'À toi de marquer : pousse le ballon dans le but jaune.', keys: 'À toi de marquer : pousse le ballon dans le but jaune.', gp: 'À toi de marquer : pousse le ballon dans le but jaune.' },
    begin(c) { SET.ballcam = true; tutoCar(c, 0, 68); tutoBall(0, ball.r, 104); },
    check: (c, T) => T.scored
  },
  {
    name: 'Bonus, l’aérien', hint: () => ['[data-b=cross]', '#stick', '[data-b=circle]'], hold: 2,
    say: {
      touch: 'Saute avec ✕, tire un instant le stick vers le bas pour lever le nez, puis tiens ○.',
      keys: 'Saute avec Espace, appuie un instant sur S pour lever le nez, puis tiens Maj.',
      gp: 'Saute avec ✕, tire un instant le stick vers le bas pour lever le nez, puis tiens ○.'
    },
    begin(c) { SET.ballcam = true; tutoCar(c, 0, -52); tutoBall(0, 11, -42, true); },
    check: (c, T) => T.touched && !c.grounded
  }
];

// cercle doré au sol, pour l'étape « Rouler »
let tutoRing = null;
function tutoMarkAt(x, z) {
  if (!tutoRing) {
    const basic = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...o });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.4, 5.6, 48), basic({ color: 0xffb21a }));
    const fade = canvasTex(4, 64, g => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(255,178,26,0)'); r.addColorStop(1, 'rgba(255,178,26,.28)'); g.fillStyle = r; g.fillRect(0, 0, 4, 64); });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 3.4, 48, 1, true), basic({ map: fade, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; wall.position.y = 1.7;
    tutoRing = new THREE.Group(); tutoRing.add(ring, wall); scene.add(tutoRing);
  }
  tutoRing.position.set(x, 0, z); tutoRing.visible = true;
}

function tutoHints(list) {
  document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint'));
  for (const s of list) document.querySelectorAll('#pad ' + s).forEach(e => e.classList.add('hint'));
}
// consigne et boutons clignotants, selon l'appareil utilisé à cet instant
function tutoShow() {
  const S = TUTO[G.n], T = G.tuto, say = S.say[device];
  $('coachT').textContent = `${G.n + 1} / ${TUTO.length} · ${S.name}`; $('coachP').textContent = typeof say === 'function' ? say() : say;
  $('coachSkip').textContent = device === 'keys' ? 'Passer (Tab)' : device === 'gp' ? 'Passer (Share)' : 'Passer';
  $('coach').hidden = false; T.dev = device; tutoHints(device === 'touch' && !T.wait ? S.hint() : []);
}
let tutoCam = true; // la caméra choisie par le joueur, rendue à la sortie du tutoriel
function tutoBegin() {
  if (!G.tuto) tutoCam = SET.ballcam;
  G.tuto = { acc: 0, k: 0, wait: 0, again: 0, ev: {} };
  if (tutoRing) tutoRing.visible = false;
  Object.assign(G, { phase: 'play', kick: false }); G.rec.length = 0; HC.scr = '';
  TUTO[G.n].begin(me, G.tuto); me.boost = 100; me.mesh.visible = true; tutoShow();
}
function tutoHide() { if (G.tuto) { SET.ballcam = tutoCam; store.set('set', SET); } $('coach').hidden = true; tutoHints([]); if (tutoRing) tutoRing.visible = false; G.tuto = null; }
let tutoSkipped = 0;
function tutoSkip() {
  const now = performance.now(); if (G.drill !== 'tuto' || !G.tuto || G.phase !== 'play' || now - tutoSkipped < 350) return;
  tutoSkipped = now; big(); G.n++; drillNext();
}
// un but pendant le tutoriel : l'étape « But » est réussie, sinon on repose le ballon
function tutoGoal(team) {
  const T = G.tuto; tutoNoBall(); if (!team) T.scored = true; if (team || TUTO[G.n].name !== 'But') T.again = 1.5;
}
function tutoTick(dt) {
  const T = G.tuto, S = TUTO[G.n];
  if (tutoRing?.visible) tutoRing.scale.set(1 + 0.05 * Math.sin(G.t * 6), 1, 1 + 0.05 * Math.sin(G.t * 6));
  if (T.wait > 0) { T.wait -= dt; if (T.wait <= 0) { big(); G.n++; drillNext(); } return; }
  if (T.again > 0) { T.again -= dt; if (T.again <= 0) S.begin(me, T); return; }
  if (!S.check(me, T, dt)) return;
  G.ok++; T.wait = S.hold || 1.1; if (tutoRing) tutoRing.visible = false; tutoHints([]); big('Bien !'); SND.tone(660, 0.16, 'sine', 0.25, 990);
}
// ce que la flèche de l'écran doit montrer
const tutoAim = () => tutoRing?.visible ? tutoRing.position : G.tuto?.ball ? ball.p : null;
