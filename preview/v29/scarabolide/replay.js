'use strict';
// Le match revu en entier : une bande légère (30 positions par seconde) enregistrée pendant qu'on joue, puis un lecteur
// avec pause, vitesses, repères des buts et cinq caméras. La scène est rejouée en 3D, ce n'est pas une vidéo.

// ---------- la bande ----------
// une image : ballon (position, rotation), chrono et score, puis dix valeurs par voiture, et l'état propre au jeu
const TAPE_CARS = 8, TAPE_HEAD = 10, TAPE_CAR = 10, TAPE_STRIDE = TAPE_HEAD + TAPE_CARS * TAPE_CAR, TAPE_CHUNK = 900, TAPE_MAX = 40; // vingt minutes au plus
const TAPE = { n: 0, chunks: [], marks: [], mb: 0, cars: 0 };
function tapeReset() { TAPE.n = 0; TAPE.chunks = []; TAPE.marks = []; TAPE.mb = 0; TAPE.cars = 0; }
function tapeRecord(s) {
  if (!TAPE.n) { TAPE.cars = G.cars.length; TAPE.mb = modeBytes(TAPE.cars); }
  if (G.cars.length !== TAPE.cars) return;
  const k = TAPE.n % TAPE_CHUNK;
  if (!k && TAPE.n / TAPE_CHUNK === TAPE.chunks.length) {
    if (TAPE.chunks.length === TAPE_MAX) { TAPE.chunks.shift(); TAPE.n -= TAPE_CHUNK; TAPE.marks = TAPE.marks.filter(m => (m.i -= TAPE_CHUNK) >= 0); }
    TAPE.chunks.push({ f: new Float32Array(TAPE_CHUNK * TAPE_STRIDE), m: TAPE.mb ? new DataView(new ArrayBuffer(TAPE_CHUNK * TAPE.mb)) : null });
  }
  const c = TAPE.chunks[TAPE.n / TAPE_CHUNK | 0], f = c.f, o = k * TAPE_STRIDE;
  f.set(s.b, o); f.set(s.bq, o + 3);
  // en prolongation le chrono repart de zéro : on le range en négatif
  f[o + 7] = G.over ? -1 - G.clock : G.clock; f[o + 8] = G.score[0]; f[o + 9] = G.score[1];
  s.c.forEach((v, q) => { const p = o + TAPE_HEAD + q * TAPE_CAR; f.set(v.p, p); f.set(v.q, p + 3); f[p + 7] = v.vf; f[p + 8] = v.steer; f[p + 9] = !!v.boost | !!v.air << 1 | !!v.sonic << 2 | !!v.on << 3; });
  if (c.m) modeWrite(c.m, k * TAPE.mb, G.cars);
  TAPE.n++;
}
function tapeGoal(team, sc, kmh) {
  if (TAPE.n && !G.drill) TAPE.marks.push({ i: TAPE.n - 1, team, who: sc ? isYou(sc) ? 'Toi' : sc.name : null, kmh, boom: sc?.look?.boom, p: ball.p.toArray() });
}
const tapeReady = () => !AR.pit && TAPE.n > 90;

// ---------- le lecteur ----------
const VIEW_CAMS = { tele: 'Télé', suivi: 'Suivi', voiture: 'Voiture', orbite: 'Orbite', haut: 'Dessus' }, VIEW_SPEEDS = [0.25, 0.5, 1, 2, 4], VIEW_ZOOM = [20, 36, 64];
const VIEW = { t: 0, play: true, speed: 1, cam: 'tele', who: 0, yaw: 0.7, pitch: 0.42, zoom: 1, hold: 0, team: 0, keep: null, drag: false, prev: {}, head: 0, back: 0, was: new V3(), aim: new V3(), fog: null };
// un angle qui rejoint sa cible par le plus court chemin
const viewTurn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

function viewStart() {
  if (!tapeReady() || G.viewing) return;
  G.viewing = true; Object.assign(VIEW, { t: 0, play: true, speed: 1, hold: 0, drag: false, team: G.win[0]?.team ?? 0, who: Math.max(0, G.cars.indexOf(me)), fog: scene.fog && [scene.fog.near, scene.fog.far] });
  Object.assign(VIEW.prev, PAD);
  // l'état du jeu à la fin du match, pour le remettre en sortant
  VIEW.keep = TAPE.mb ? new DataView(new ArrayBuffer(TAPE.mb)) : null; if (VIEW.keep) modeWrite(VIEW.keep, 0, G.cars);
  for (const p of PADS) p.t = 0;
  for (const c of G.cars) { c.viewOn = null; c.hop = 0; }
  fx.clear(); rb.clear(); VIEW.was.set(0, 0, 0); VIEW.head = VIEW.back = 0;
  $('vMarks').replaceChildren(...TAPE.marks.map(m => { const i = el('i'); i.style.left = m.i / (TAPE.n - 1) * 100 + '%'; i.style.background = TEAMS[m.team].css; return i; }));
  $('vPrev').disabled = $('vNext').disabled = !TAPE.marks.length;
  show(''); $('viewer').hidden = false; document.body.classList.add('viewing'); camSnap = true; viewButtonsText(); $('vPlay').focus({ preventScroll: true });
}
// `quiet` : un nouveau match ou le menu arrive, il n'y a rien à remettre en place
function viewStop(quiet) {
  if (!G.viewing) return;
  G.viewing = false; $('viewer').hidden = true; document.body.classList.remove('viewing');
  if (scene.fog && VIEW.fog) [scene.fog.near, scene.fog.far] = VIEW.fog;
  cam.up.set(0, 1, 0);
  if (quiet) return;
  if (VIEW.keep) modeRead(VIEW.keep, 0, G.cars);
  HC.scr = ''; W.drawAds(); fx.clear(); rb.clear(); podium(VIEW.team); show('end');
}
function viewSeek(t) { VIEW.t = clamp(t, 0, TAPE.n - 1); if (VIEW.hold) { VIEW.hold = 0; W.drawAds(); } for (const c of G.cars) c.viewOn = null; rb.clear(); camSnap = true; }
function viewGoalJump(dir) {
  const lead = 120; // on arrive quatre secondes avant le but
  const L = TAPE.marks.filter(m => dir > 0 ? m.i - lead > VIEW.t + 1 : m.i - lead < VIEW.t - 45);
  const m = dir > 0 ? L[0] : L[L.length - 1];
  viewSeek(m ? m.i - lead : dir > 0 ? TAPE.n - 1 : 0); VIEW.play = true;
}
function viewGoal(g) {
  explode(_e.fromArray(g.p).setY(Math.max(g.p[1], 1.5)), g.team, Math.sign(g.p[2]), g.boom); SND.puff(1.2, 2200, 0.7); W.drawAds(g.team); VIEW.hold = 1.8;
}
function viewAct(a) {
  if (a === 'quit') return viewStop();
  if (a === 'play') { if (VIEW.t >= TAPE.n - 1) { viewSeek(0); VIEW.play = true; } else VIEW.play = !VIEW.play; }
  else if (a === 'back') viewSeek(VIEW.t - 150);
  else if (a === 'fwd') viewSeek(VIEW.t + 150);
  else if (a === 'prev') viewGoalJump(-1);
  else if (a === 'next') viewGoalJump(1);
  else if (a === 'speed') VIEW.speed = VIEW_SPEEDS[(VIEW_SPEEDS.indexOf(VIEW.speed) + 1) % VIEW_SPEEDS.length];
  else if (a === 'faster' || a === 'slower') VIEW.speed = VIEW_SPEEDS[clamp(VIEW_SPEEDS.indexOf(VIEW.speed) + (a === 'faster' ? 1 : -1), 0, VIEW_SPEEDS.length - 1)];
  else if (a === 'cam') { const k = Object.keys(VIEW_CAMS); VIEW.cam = k[(k.indexOf(VIEW.cam) + 1) % k.length]; camSnap = true; }
  else if (a === 'opt') { if (VIEW.cam === 'voiture') VIEW.who = (VIEW.who + 1) % G.cars.length; else if (VIEW.cam === 'orbite') VIEW.zoom = (VIEW.zoom + 1) % VIEW_ZOOM.length; camSnap = true; }
  viewButtonsText();
}
function viewButtonsText() {
  $('vPlay').textContent = VIEW.play && VIEW.t < TAPE.n - 1 ? 'Pause' : 'Lecture'; $('vSpeed').textContent = '×' + String(VIEW.speed).replace('.', ','); $('vCam').textContent = 'Vue : ' + VIEW_CAMS[VIEW.cam];
  const o = VIEW.cam === 'voiture' ? 'Pilote : ' + (G.cars[VIEW.who] && isYou(G.cars[VIEW.who]) ? 'toi' : G.cars[VIEW.who]?.name) : VIEW.cam === 'orbite' ? 'Zoom' : ''; $('vOpt').hidden = !o; $('vOpt').textContent = o;
}
function viewButtons(dt) {
  const hit = k => PAD[k] > 0.5 && !(VIEW.prev[k] > 0.5);
  for (const [k, a] of [['cross', 'play'], ['circle', 'quit'], ['tri', 'cam'], ['square', 'opt'], ['l1', 'prev'], ['r1', 'next'], ['left', 'back'], ['right', 'fwd'], ['up', 'faster'], ['down', 'slower']]) if (G.viewing && hit(k)) viewAct(a);
  Object.assign(VIEW.prev, PAD);
  const g = PADSRC.gp; VIEW.yaw -= g.lx * dt * 2.2; VIEW.pitch = clamp(VIEW.pitch + g.ly * dt * 1.2, 0.04, 1.4);
}
function viewDrag(dx, dy) { if (VIEW.cam !== 'orbite') return; VIEW.yaw -= dx * 0.008; VIEW.pitch = clamp(VIEW.pitch + dy * 0.006, 0.04, 1.4); }

const tapeAt = i => ({ f: TAPE.chunks[i / TAPE_CHUNK | 0].f, o: (i % TAPE_CHUNK) * TAPE_STRIDE });
// pose la scène à l'instant voulu ; `run` est le temps du match écoulé depuis la dernière image (nul en pause)
function viewApply(run) {
  const i = Math.floor(VIEW.t), A = tapeAt(i), B = tapeAt(Math.min(TAPE.n - 1, i + 1));
  // d'un engagement à l'autre tout saute : pas de glissade entre les deux images
  const f = Math.hypot(B.f[B.o] - A.f[A.o], B.f[B.o + 2] - A.f[A.o + 2]) > 20 ? 0 : VIEW.t - i;
  ball.p.fromArray(A.f, A.o).lerp(_a.fromArray(B.f, B.o), f); ball.q.fromArray(A.f, A.o + 3).slerp(_q2.fromArray(B.f, B.o + 3), f); ball.pp.copy(ball.p); ball.pq.copy(ball.q); ball.v.set(0, 0, 0);
  ballM.position.copy(ball.p); ballM.quaternion.copy(ball.q); ballM.visible = VIEW.hold <= 0;
  G.cars.forEach((c, k) => {
    const a = A.o + TAPE_HEAD + k * TAPE_CAR, b = B.o + TAPE_HEAD + k * TAPE_CAR, bits = A.f[a + 9], on = !!(bits & 8), m = c.mesh;
    m.position.fromArray(A.f, a); if (on && B.f[b + 9] & 8) m.position.lerp(_a.fromArray(B.f, b), f); m.quaternion.fromArray(A.f, a + 3).slerp(_q2.fromArray(B.f, b + 3), f); m.visible = on;
    c.p.copy(m.position); c.q.copy(m.quaternion); c.pp.copy(c.p); c.pq.copy(c.q); c.axes(); c.off.set(0, 0, 0); c.qoff.identity(); c.dead = on ? 0 : 1;
    if (run && c.viewOn && !on) { boom.fire(c.p, GLOWL[c.team], 0.55); fx.burst(c.p, 60, 18, AMBER, 0.8, 0.5, 0.05); SND.puff(0.9, 1800, 0.7); } // démolition
    c.viewOn = on;
    const s = { vf: A.f[a + 7], steer: A.f[a + 8], boost: !!(bits & 1), air: !!(bits & 2), sonic: !!(bits & 4) };
    c.v.copy(c.f).multiplyScalar(s.vf); c.boosting = s.boost; c.grounded = !s.air;
    animCar(m, s, run, VIEW.t / 30); if (run) carFx(c, k, s, run); else c.flare.visible = false;
  });
  const chunk = TAPE.chunks[i / TAPE_CHUNK | 0]; if (chunk.m) modeRead(chunk.m, (i % TAPE_CHUNK) * TAPE.mb, G.cars);
}
function viewStep(dt) {
  viewButtons(dt); if (!G.viewing) return;
  const last = TAPE.n - 1; let run = 0;
  if (VIEW.hold > 0) { if (VIEW.play) VIEW.hold -= dt * Math.max(1, VIEW.speed); if (VIEW.hold <= 0) { VIEW.hold = 0; W.drawAds(); VIEW.t = Math.min(last, VIEW.t + 1); camSnap = VIEW.cam !== 'orbite'; rb.clear(); for (const c of G.cars) c.viewOn = null; } }
  else if (VIEW.play && !VIEW.drag) {
    const from = VIEW.t; run = dt * VIEW.speed; VIEW.t = Math.min(last, from + run * 30);
    const g = TAPE.marks.find(m => m.i > from && m.i <= VIEW.t);
    if (g) { VIEW.t = g.i; viewGoal(g); }
    if (VIEW.t >= last) viewButtonsText();
  }
  viewApply(run);
  viewHud();
}
function viewHud() {
  const { f, o } = tapeAt(Math.floor(VIEW.t)), raw = f[o + 7], extra = raw < 0, s = extra ? Math.floor(-raw - 1) : G.timed ? Math.ceil(raw) : Math.floor(raw), clock = (extra ? '+' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), a = f[o + 8], b = f[o + 9];
  put('vA', a); put('vB', b); put('vClock', clock);
  const g = TAPE.marks.find(m => VIEW.t >= m.i && VIEW.t < m.i + 2 && VIEW.hold > 0);
  put('vCap', g ? `${!g.who ? 'Contre son camp' : g.who === 'Toi' ? 'Ton ' + goalWord().toLowerCase() : goalWord() + ' de ' + g.who} · ${g.kmh} km/h` : '');
  if (!VIEW.drag) $('vSeek').value = Math.round(VIEW.t / (TAPE.n - 1) * 1000);
  const key = 'v' + a + b + clock; if (VIEW.scr !== key) { VIEW.scr = key; W.drawScreen({ score: [a, b], clock, names: G.cup && ['Toi', CUP_TEAMS[G.cup.opp].short], sub: 'Le match revu' }); }
}

// ---------- ses caméras ----------
function viewCamera(dt) {
  const tall = cam.aspect < 1, b = ball.p, k = camSnap ? 1 : 1 - Math.exp(-4.5 * dt);
  // la barre de lecture cache le bas : on remonte l'image de la moitié de sa hauteur
  const view = document.getElementById('view').getBoundingClientRect(), under = document.getElementById('viewer').hidden ? 0 : clamp(view.bottom - document.getElementById('vBar').getBoundingClientRect().top, 0, view.height * 0.5);
  if (under > 1) cam.setViewOffset(view.width, view.height, 0, under / 2, view.width, view.height); else if (cam.view?.enabled) cam.clearViewOffset();
  cam.up.set(0, 1, 0);
  // direction de jeu du ballon, adoucie, pour la vue « suivi » : la caméra reste derrière lui
  const vx = b.x - VIEW.was.x, vz = b.z - VIEW.was.z, moved = vx * vx + vz * vz; if (moved > 0.004 && moved < 400) VIEW.head = viewTurn(VIEW.head, Math.atan2(vx, vz), 1 - Math.exp(-1.6 * dt)); VIEW.was.copy(b);
  let fov = tall ? 74 : 50; const want = _d, aim = _b;
  aim.set(b.x, Math.max(1.5, b.y), b.z);
  if (VIEW.cam === 'tele') { want.set(Math.min(AR.W + 9, b.x + 105), 40 + b.y * 0.35, b.z * 0.9); fov = tall ? 74 : 44; }
  else if (VIEW.cam === 'suivi') want.set(b.x - Math.sin(VIEW.head) * 19, b.y + 7, b.z - Math.cos(VIEW.head) * 19);
  else if (VIEW.cam === 'voiture') {
    // derrière la voiture, à l'opposé du ballon ; ballon posé sur elle, on garde l'angle
    const c = G.cars[VIEW.who] || G.cars[0], dx = c.p.x - b.x, dz = c.p.z - b.z; if (dx * dx + dz * dz > 6) VIEW.back = viewTurn(VIEW.back, Math.atan2(dx, dz), camSnap ? 1 : 1 - Math.exp(-3.5 * dt));
    want.set(c.p.x + Math.sin(VIEW.back) * 12.5, c.p.y + 3.8, c.p.z + Math.cos(VIEW.back) * 12.5); aim.lerp(c.p, 0.25); fov = tall ? 86 : 62;
  } else if (VIEW.cam === 'orbite') { const d = VIEW_ZOOM[VIEW.zoom], h = Math.cos(VIEW.pitch) * d; want.set(b.x + Math.sin(VIEW.yaw) * h, b.y + Math.sin(VIEW.pitch) * d, b.z + Math.cos(VIEW.yaw) * h); }
  else { want.set(b.x, AR.H - 5, b.z); aim.set(b.x, 0, b.z); cam.up.set(tall ? 0 : 1, 0, tall ? 1 : 0); fov = tall ? 84 : 66; } // juste sous la verrière
  want.y = Math.max(0.8, want.y); // jamais sous la pelouse
  // seule la vue télé traîne ; les autres collent à leur sujet, sinon un ballon rapide sort de l'image
  if (VIEW.cam === 'tele') cam.position.lerp(want, k); else cam.position.set(want.x, camSnap || VIEW.cam === 'orbite' ? want.y : lerp(cam.position.y, want.y, k), want.z);
  VIEW.aim.lerp(aim, camSnap ? 1 : 1 - Math.exp(-9 * dt)); cam.lookAt(VIEW.aim);
  // vue de dessus : de si haut, la brume d'ambiance voilerait le terrain
  if (scene.fog && VIEW.fog) [scene.fog.near, scene.fog.far] = VIEW.cam === 'haut' ? [Math.max(400, VIEW.fog[0]), Math.max(1700, VIEW.fog[1])] : VIEW.fog;
  setFov(fov); shake(dt); camSnap = false;
}

document.getElementById('viewer').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && G.viewing) viewAct(b.dataset.v); });
{
  const seek = document.getElementById('vSeek');
  seek.addEventListener('input', () => { if (G.viewing) { viewSeek(seek.value / 1000 * (TAPE.n - 1)); viewButtonsText(); } });
  seek.addEventListener('pointerdown', () => { VIEW.drag = true; });
}
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { VIEW.drag = false; });
addEventListener('keydown', e => {
  if (!G.viewing) return;
  const a = { ArrowLeft: 'back', ArrowRight: 'fwd', ArrowUp: 'faster', ArrowDown: 'slower' }[e.code];
  if (a) { e.preventDefault(); viewAct(a); }
});
addEventListener('wheel', e => { if (G.viewing && VIEW.cam === 'orbite') VIEW.zoom = clamp(VIEW.zoom + Math.sign(e.deltaY), 0, VIEW_ZOOM.length - 1); }, { passive: true });
