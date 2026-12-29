'use strict';
// Écran partagé : deux joueurs sur le même appareil, chacun dans sa moitié d'écran avec sa caméra, sa jauge, ses
// messages et sa manette. Le joueur 1 joue à la manette ou au clavier, le joueur 2 à la manette.

const DUO_CHOICES = { non: 'Un joueur', avec: '2, même équipe', contre: '2, face à face' };
const DUO_SPLITS = { auto: 'Auto', h: 'Haut et bas', v: 'Côte à côte' };
// pads : la manette de chaque joueur ; need : faut-il l'attendre ; menuPad : la dernière vue dans les menus
// fresh : les manettes qui viennent de rejoindre, ignorées tant que leur bouton reste enfoncé
const DUO = { on: false, views: [], pads: [null, null], need: [false, true], held: new Map(), fresh: new Set(), menuPad: null, skip: new Set(), down: [false, false], key: '' };
const duoSplit = () => DUO.on && !G.demo && !G.viewing && G.phase !== 'replay' && G.phase !== 'end';
const duoMissing = k => DUO.on && DUO.need[k] && DUO.pads[k] == null;
const duoWaiting = () => G.phase !== 'end' && (duoMissing(0) || duoMissing(1));
// « toi » seulement quand un seul joueur est sur cet appareil : à deux, les textes communs disent le nom
const isYou = c => c.human && !DUO.on;
// où écrire ce qui ne concerne qu'un joueur
const duoBox = c => duoSplit() && c?.duoK != null ? 'duoFeed' + c.duoK : 'feed';
const tell = (c, s, ms = 1700) => line(duoBox(c), [[0, s]], ms);
// secousse et recadrage de la caméra d'un seul joueur
function quake(c, v) { const view = DUO.on && c?.duoK != null && DUO.views[c.duoK]; if (view) view.shake = Math.max(view.shake, v); else G.shake = Math.max(G.shake || 0, v); }
function snapCam(c) { const view = DUO.on && c?.duoK != null && DUO.views[c.duoK]; if (view) view.snap = true; else camSnap = true; }
// la manette qui conduit la voiture d'un joueur
const duoPad = (all, k) => all.find(g => g.index === DUO.pads[k] && !DUO.fresh.has(g.index));
const duoPad1 = all => DUO.on ? duoPad(all, 0) : all[0];

// l'équipement du second joueur : sa voiture, et une livrée qui le distingue
const duoLook = () => ({ ...myLook(), livery: SET.livery === 'bandes' ? 'lame' : 'bandes', accent: SET.accent === 'noir' ? 'ivoire' : 'noir', rim: 'turbine', trail: 'flamme', topper: 'aucun', boom: 'eclats', anthem: SET.anthem === 'arcade' ? 'marimba' : 'arcade', banner: SET.banner === 'pixels' ? 'damier' : 'pixels', glow: 'aucune', title: '' });
const duoView = car => ({ car, pad: { ...PAD }, prev: { ...PAD }, ballcam: SET.ballcam, rivalCam: false, spec: null, shake: 0, snap: true, fov: cam.fov, hc: {}, look: new V3(),
  cam: { up: new V3(0, 1, 0), flat: new V3(0, 0, car.team ? -1 : 1), pitch: 0, mix: +SET.ballcam, lug: 0, swing: { x: 0, y: 0 } } });
function duoStart(cars) {
  const [a, b] = [0, 1].map(k => cars.find(c => c.duoK === k));
  // à la première partie, le joueur 1 garde la manette qui l'a lancée ; « Rejouer » garde les places prises
  if (!DUO.on) { DUO.pads = [device === 'gp' ? DUO.menuPad : null, null]; DUO.need = [device !== 'keys', true]; }
  DUO.on = true; DUO.views = [duoView(a), duoView(b)]; b.pad = DUO.views[1].pad; DUO.skip.clear(); DUO.fresh.clear(); DUO.key = '';
  document.body.classList.add('duo');
}
function duoStop() { DUO.on = false; DUO.views = []; document.body.classList.remove('duo', 'split'); $('duo').hidden = true; }

// appelé à chaque image : les places à prendre, puis les commandes du joueur 2
function duoPoll(all) {
  const ui = !!document.body.dataset.ui;
  for (const g of all) {
    const down = g.buttons.some(b => b.pressed), was = DUO.held.get(g.index); DUO.held.set(g.index, down); if (!down) DUO.fresh.delete(g.index);
    if (!down || was || ui || !DUO.on || G.phase === 'end' || DUO.pads.includes(g.index)) continue;
    // première pression d'une manette libre : elle prend la place qui l'attend
    const k = duoMissing(0) ? 0 : DUO.pads[1] == null ? 1 : DUO.pads[0] == null ? 0 : -1; if (k < 0) continue;
    DUO.pads[k] = g.index; DUO.fresh.add(g.index); // le bouton qui rejoint ne fait rien d'autre
    tell(DUO.views[k].car, `Manette du joueur ${k + 1} prête`, 1500);
  }
  if (!DUO.on) return;
  for (const k of [0, 1]) if (DUO.pads[k] != null && !all.some(g => g.index === DUO.pads[k])) DUO.pads[k] = null;
  const P = DUO.views[1].pad; Object.assign(P, remap(gpRead(duoPad(all, 1), { ...PAD })));
  if (ui) for (const k in P) P[k] = 0;
}
const nextSpec = spec => { const L = G.cars.filter(c => !(c.dead > 0)); return L.length ? L[(L.indexOf(spec) + 1) % L.length] : null; };
// les boutons du joueur 2 qui ne servent pas à conduire : messages, caméra, rival suivi
function duoButtons(playing) {
  const v = DUO.views[1], P = v.pad, hit = k => P[k] > 0.5 && !(v.prev[k] > 0.5);
  if (playing) {
    const d = DIRS.find(hit); if (d) quick(d, 1);
    if (AR.pit) {
      const want = SET.camHold ? P.tri > 0.5 : hit('tri') ? !v.rivalCam : v.rivalCam;
      if (want !== v.rivalCam) { v.rivalCam = want; if (!SET.camHold) tell(v.car, want ? 'Caméra rival' : 'Caméra voiture', 900); }
      if (v.car.dead > 0 && hit('cross')) v.spec = nextSpec(v.spec);
    } else if (SET.camHold) v.ballcam = P.tri > 0.5;
    else if (hit('tri')) { v.ballcam = !v.ballcam; tell(v.car, v.ballcam ? 'Caméra ballon' : 'Caméra voiture', 900); }
  }
  Object.assign(v.prev, P);
}

// au ralenti, comme en ligne, il faut que les deux demandent à passer
function duoReplayStart() { DUO.skip.clear(); DUO.down = [PAD.cross > 0.5, DUO.views[1].pad.cross > 0.5]; }
function duoSkip() {
  const down = [PAD.cross > 0.5, DUO.views[1].pad.cross > 0.5];
  down.forEach((d, k) => { if (d && !DUO.down[k]) DUO.skip.add(k); }); DUO.down = down;
  const need = duoMissing(1) ? 1 : 2; NET.skips = [DUO.skip.size, need];
  return DUO.skip.size >= need;
}

// le moteur qu'on entend : celui de la voiture la plus rapide, le boost de l'une ou de l'autre
function duoEngine() { const [a, b] = DUO.views.map(v => v.car), f = a.v.lengthSq() >= b.v.lengthSq() ? a : b, k = a.grounded && (a.slip || 0) >= (b.grounded && b.slip || 0) ? a : b; return { v: f.v, in: f.in, slip: k.slip, grounded: k.grounded, boosting: a.boosting || b.boosting, sonic: a.sonic || b.sonic }; }
const duoHear = p => 1 / (1 + Math.min(...DUO.views.map(v => v.car.p.distanceTo(p))) / 70);

// ---------- dessin ----------
function duoRects(w, h) {
  const side = SET.split === 'v' || SET.split !== 'h' && w > h * 1.9, m = (side ? w : h) >> 1;
  return side ? [{ x: 0, y: 0, w: m - 1, h }, { x: m + 1, y: 0, w: w - m - 1, h }] : [{ x: 0, y: 0, w, h: m - 1 }, { x: 0, y: m + 1, w, h: h - m - 1 }];
}
// les cadres d'affichage suivent les deux images
function duoFrame(rects) {
  const key = rects.map(r => [r.x, r.y, r.w, r.h].join()).join(';'); if (DUO.key === key) return; DUO.key = key;
  rects.forEach((r, k) => Object.assign($('duo' + k).style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }));
  $('duo').classList.toggle('side', rects[1].x > 0);
}
// le pouvoir, le ballon porté ou la charge, comme à côté de la jauge d'un joueur seul
function duoPower(c, box, H) {
  let s = null; // [symbole, légende, prêt, couleur]
  if (AR.pit) { const left = Math.ceil(c.chg || 0); s = [left || icon('charge'), left ? `Charge dans ${left} s` : 'Charge', !left, '#ffc53d']; }
  else if (AR.mode === 'aiguillon') { const mine = G.cars[MX.carrier] === c; s = [mine ? Math.max(1, Math.ceil(MX.carry)) : icon('dard'), mine ? 'Lancer le ballon' : 'Aiguillon', mine, '#ffc53d']; }
  else if (powered()) {
    const got = POWERS[c.pw], run = c.fxt > 0 ? POWERS[c.fx] : null, left = Math.max(0, Math.ceil(got ? 0 : run ? c.fxt : c.pwt)), kind = got || run;
    s = [kind ? icon(kind.id) : left, got ? got.name : run ? `${run.name} · ${left} s` : `dans ${left} s`, !!got, kind ? kind.color : ''];
  }
  const key = s ? s.join('|') : ''; if (H.pw === key) return; H.pw = key;
  box.hidden = !s; if (!s) return;
  box.classList.toggle('ready', s[2]); box.style.setProperty('--c', s[3]); box.querySelector('i').innerHTML = s[0]; box.querySelector('b').textContent = s[1];
}
function duoHud(v, k, r) {
  const c = v.car, H = v.hc, box = $('duo' + k), q = s => box.querySelector(s);
  H.el ||= { name: q('.dname'), info: q('.dinfo'), arrow: q('.darrow'), power: q('.dpower'), gauge: q('.dgauge'), num: q('.dgauge b'), wait: q('.dwait') };
  const E = H.el;
  if (H.name === undefined) { H.name = c.name; E.name.textContent = c.name; E.name.style.setProperty('--c', c.solo ? c.solo.css : TEAMS[c.team].css); }
  const b = TUNE.boost === 'infini' ? '∞' : Math.round(c.boost);
  if (H.b !== b) { H.b = b; E.num.textContent = b; E.gauge.style.setProperty('--p', b === '∞' ? 100 : b); }
  E.gauge.classList.toggle('bc', v.ballcam && !AR.pit);
  const info = c.dead > 0 ? AR.pit ? `Tu regardes ${watched().name} · ${BUTTONS[SET.bind.jump].split(' ')[0]} pour changer` : 'Retour en jeu…' : '';
  if (H.info !== info) { H.info = info; E.info.textContent = info; }
  E.wait.hidden = !duoMissing(k);
  // flèche vers le ballon (ou le rival) quand il est hors champ
  const aim = AR.pit ? rivalPos() : ball.p, p = _a.copy(aim || ball.p).project(cam), off = p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
  E.arrow.hidden = !aim || !off || G.phase !== 'play';
  if (!E.arrow.hidden) { let x = p.x, y = p.y; if (p.z > 1) { x = -x; y = -y; } const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x /= m; y /= m; E.arrow.style.transform = `translate(${r.w / 2 + x * r.w * 0.4}px,${r.h / 2 - y * r.h * 0.34}px) rotate(${Math.atan2(-y * r.h, x * r.w)}rad)`; }
  duoPower(c, E.power, H);
}
// les deux images : chaque vue reprend sa caméra, la place, dessine sa moitié puis range son état
function duoRender(dt) {
  const view = $('view'), w = view.clientWidth, h = view.clientHeight, rects = duoRects(w, h), px = renderer.getPixelRatio();
  const mine = me, pref = SET.ballcam, stick = [PAD.lx, PAD.ly, PAD.r3], [a] = DUO.views, quakeAll = G.shake, snapAll = camSnap;
  a.ballcam = pref; a.rivalCam = G.rivalCam; a.spec = G.spec; Object.assign(a.pad, PAD);
  duoFrame(rects);
  renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
  DUO.views.forEach((v, k) => {
    const r = rects[k];
    me = v.car; W.glassU.car.value.copy(me.mesh.position); SET.ballcam = v.ballcam; G.rivalCam = v.rivalCam; G.spec = v.spec; G.shake = Math.max(v.shake, quakeAll); camSnap = snapAll || v.snap;
    cam.fov = v.fov; cam.aspect = r.w / r.h; Object.assign(CAM, v.cam); look.copy(v.look); [PAD.lx, PAD.ly, PAD.r3] = [v.pad.lx, v.pad.ly, v.pad.r3];
    camera(dt); cam.updateProjectionMatrix();
    ghost(); placeTags(); followCam(); W.weather?.update(clockT, cam.position, r.h * px); W.show.view(r.h * px); fx.u.h.value = halo.h.value = r.h * px; W.view?.face?.(cam);
    renderer.setViewport(r.x, h - r.y - r.h, r.w, r.h); renderer.setScissor(r.x, h - r.y - r.h, r.w, r.h); renderer.render(scene, cam);
    duoHud(v, k, r);
    v.fov = cam.fov; Object.assign(v.cam, CAM); v.look.copy(look); v.shake = G.shake; v.spec = G.spec; v.snap = false;
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  me = mine; SET.ballcam = pref; G.rivalCam = a.rivalCam; G.spec = a.spec; G.shake = 0; camSnap = false; [PAD.lx, PAD.ly, PAD.r3] = stick;
  cam.aspect = w / h; cam.updateProjectionMatrix(); fx.u.h.value = halo.h.value = post.h;
  if (QUAL[PERF.lvl].post) { post.speed = 0; post.run(); }
}

// fin d'une partie à deux : le gagnant par son nom ; rien ne compte au palmarès
function duoEnd(team) {
  const [a, b] = DUO.views.map(v => v.car), same = a.team === b.team;
  $('endT').textContent = AR.pit ? `${standings()[0].name} gagne` : same ? `${team === a.team ? 'Victoire' : 'Défaite'} ${G.score[a.team]} à ${G.score[1 - a.team]}` : `${team === a.team ? a.name : b.name} gagne ${G.score[team]} à ${G.score[1 - team]}`;
  $('endP').textContent = 'Partie à deux sur le même écran : elle ne compte pas au palmarès.' + (AR.pit ? '' : seriesEnd(team)); $('endBody').innerHTML = table(); BILAN.render($('endBody')); SND.goal(); show('end');
}
