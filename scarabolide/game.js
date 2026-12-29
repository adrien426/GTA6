'use strict';
// Déroulé du match, caméra, interface et boucle principale.
const $ = id => document.getElementById(id);
const pick = a => a[Math.random() * a.length | 0];
const store = { get(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem('scarabolide.' + k) || '{}') }; } catch { return { ...d }; } }, set(k, v) { try { localStorage.setItem('scarabolide.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } } };
// options de match, comme les parties privées du genre
const MUT = {
  goals: ['Buts pour gagner', [['0', 'Sans limite'], ['1', '1'], ['3', '3'], ['5', '5']]],
  mBoost: ['Boost', [['normal', 'Normal'], ['infini', 'Illimité'], ['recharge', 'Se recharge'], ['lent', 'Recharge lente'], ['rapide', 'Recharge rapide'], ['aucun', 'Aucun']]],
  mPower: ['Puissance du boost', [['1', '×1'], ['1.5', '×1,5'], ['2', '×2'], ['10', '×10']]],
  mGrav: ['Gravité', [['0.5', 'Faible'], ['1', 'Normale'], ['1.5', 'Forte'], ['2.5', 'Énorme']]],
  mSize: ['Taille du ballon', [['0.65', 'Petit'], ['1', 'Normale'], ['1.4', 'Grand'], ['1.9', 'Géant']]],
  mWeight: ['Poids du ballon', [['0.5', 'Léger'], ['1', 'Normal'], ['2', 'Lourd']]],
  mBounce: ['Rebond du ballon', [['0.3', 'Faible'], ['0.6', 'Normal'], ['0.8', 'Fort'], ['0.95', 'Fou']]],
  mDemo: ['Démolitions', [['normal', 'Normales'], ['non', 'Aucune'], ['contact', 'Au contact'], ['amis', 'Tirs amis']]],
  mResp: ['Retour après démolition', [['3', '3 s'], ['2', '2 s'], ['1', '1 s']]],
  mMax: ['Vitesse maximale du ballon', [['0.25', 'Très lente'], ['0.4', 'Lente'], ['1', 'Normale']]],
  mType: ['Type de ballon', [['auto', 'Celui du jeu'], ['palet', 'Palet'], ['basket', 'Basket']]],
  mRate: ['Un nouveau pouvoir toutes les', [['5', '5 s'], ['10', '10 s'], ['20', '20 s']]],
  mSpeed: ['Vitesse du jeu', [['0.6', 'Ralentie'], ['1', 'Normale'], ['1.25', 'Rapide']]],
  mGhost: ['Ballon fantôme', [['non', 'Non'], ['oui', 'Oui']]],
  mRumble: ['Pouvoirs', [['non', 'Non'], ['oui', 'Oui']]],
  mSeek: ['Vitesse du ballon chercheur', [['reel', 'Normale'], ['douce', 'Douce']]]
};
// les variantes : des réglages d'options spéciales tout prêts
const VARIANTS = {
  classique: ['Classique', 'Les règles de base.', {}],
  plage: ['Ballon de plage', 'Un gros ballon léger qui flotte.', { mSize: '1.4', mWeight: '0.5', mBounce: '0.8', mGrav: '0.5' }],
  canon: ['Boulets de canon', 'Ballon vif, nitro puissant et illimité.', { mWeight: '0.5', mBounce: '0.8', mPower: '1.5', mBoost: 'infini' }],
  lune: ['Clair de lune', 'Faible gravité : tout le monde vole.', { mGrav: '0.5', mBoost: 'recharge' }],
  vitesse: ['Démons de vitesse', 'Jeu plus rapide, chaque contact démolit.', { mSpeed: '1.25', mBoost: 'infini', mDemo: 'contact' }],
  folle: ['Balle folle', 'Un petit ballon qui rebondit partout.', { mSize: '0.65', mBounce: '0.95' }],
  derby: ['Carambolage', 'Chaque contact démolit, et l’on revient aussitôt.', { mDemo: 'contact', mResp: '1', mBoost: 'rapide' }],
  fantome: ['Ballon fantôme', 'Le ballon ne se montre que par éclairs : suis son ombre au sol.', { mGhost: 'oui' }],
  pouvoirs: ['Avec pouvoirs', 'Les treize pouvoirs s’invitent dans ce jeu.', { mRumble: 'oui' }]
};
const SKIES = { auto: 'Varié', couchant: 'Couchant', jour: 'Jour', nuit: 'Nuit' };
const STADE_CHOICES = { ...Object.fromEntries(Object.entries(STADES).map(([k, v]) => [k, v.name])), hasard: 'Au hasard' };
const TYPED = ['foot', 'pouvoirs', 'chercheur', 'aiguillon', 'essai']; // les jeux dont on peut changer le ballon
const MODES = { foot: 'Football', pouvoirs: 'Pouvoirs', alveoles: 'Alvéoles', chercheur: 'Chercheur', aiguillon: 'Aiguillon', essai: 'Essai', basket: 'Basket', hockey: 'Hockey', ejection: 'Éjection' };
const MODE_NOTES = {
  foot: 'Le jeu de base : des voitures, un ballon, deux cages.',
  pouvoirs: 'Un pouvoir tombe toutes les dix secondes : aimant, givre, miel, rafale… L3 (ou F) pour le lancer.',
  alveoles: 'Pas de cages : frappe le ballon au sol chez l’adversaire pour briser ses alvéoles, puis fais-le tomber dans le trou.',
  chercheur: 'Après la première touche, le ballon fonce tout seul vers le but adverse, et plus vite à chaque reprise. Renvoie-le !',
  aiguillon: 'Le ballon se plante sur la voiture qui le touche : file au but avec lui, ou lance-le (L3 ou F). Un choc adverse te l’arrache, et au bout de sept secondes il s’échappe.',
  essai: 'Pas de cages : porte le ballon jusqu’à l’en-but adverse, ou lance-le (L3 ou F) pour qu’il y touche le sol. Il se prend d’une touche, et un choc adverse te l’arrache.',
  basket: 'Deux paniers, un terrain en bois : saute pour marquer.',
  hockey: 'Un palet qui glisse sur la glace.',
  ejection: 'Chacun pour soi, sans ballon : les alvéoles cèdent sous les roues et on se pousse dans le miel. Le dernier en jeu gagne la manche. L3 (ou F) pour charger.'
};
const QUAL = [
  { name: 'Basse', dpr: 0.85, sh: 0, post: false, tuft: 0, crowd: 0.35, tree: 0.4, meteo: 0.3 },
  { name: 'Moyenne', dpr: 1.1, sh: 1024, post: false, tuft: 3500, crowd: 0.6, tree: 0.7, meteo: 0.6 },
  { name: 'Haute', dpr: 1.5, sh: 1024, post: true, tuft: 8000, crowd: 1, tree: 1, meteo: 1 },
  { name: 'Ultra', dpr: 2, sh: 2048, post: true, tuft: 15000, crowd: 1, tree: 1, meteo: 1 }
];
// réglages conseillés : ceux, courants, des joueurs confirmés du genre (champ 110, recul 270, hauteur 110, angle -4, sans tremblement)
const CFG = { fov: 110, dist: 270, height: 110, angle: -4, stiff: 0.45, swivel: 5, trans: 1.2, shake: false, sens: 1.2, airSens: 1.2, dz: 0.08, dzDodge: 0.5, btnSize: 100, btnOpa: 100, rollKeys: false, auto: true, invSwivel: false, camHold: false };
// réglages de caméra tout prêts ; le premier reprend les valeurs conseillées
const PRESETS = {
  conseil: ['Conseillée', {}],
  aerien: ['Aérienne', { dist: 280, height: 90, angle: -3, stiff: 0.65, swivel: 7, trans: 1.5 }],
  large: ['Vue large', { dist: 340, height: 140, angle: -6, stiff: 0.35 }]
};
const CAMKEYS = ['fov', 'dist', 'height', 'angle', 'stiff', 'swivel', 'trans'];
const RULES = { goals: '0', mBoost: 'normal', mPower: '1', mGrav: '1', mSize: '1', mWeight: '1', mBounce: '0.6', mDemo: 'normal', mSpeed: '1', mGhost: 'non', mRumble: 'non', mSeek: 'reel', mResp: '3', mMax: '1', mType: 'auto', mRate: '10' };
// la variante que décrivent ces réglages (le nombre de buts pour gagner n'en fait pas partie), ou rien
// là où les pouvoirs sont déjà le jeu (ou n'y ont pas leur place), on ne les propose pas
const variantList = mode => Object.entries(VARIANTS).filter(([k]) => k !== 'pouvoirs' || mode !== 'pouvoirs' && mode !== 'aiguillon' && mode !== 'essai').map(([k, v]) => [k, v[0]]);
const variantOf = o => Object.keys(VARIANTS).find(k => Object.keys(RULES).every(r => r === 'goals' || o[r] === (VARIANTS[k][2][r] ?? RULES[r]))) || '';
const DEF = { v: 5, voice: true, mode: 'foot', size: '2', level: 'normal', time: '5', rounds: '3', series: '1', mood: 'auto', stade: 'ruche', forme: 'standard', car: 'cetoine', livery: 'course', accent: 'ivoire', paintA: 'grenat', paintB: 'citrine', rim: 'cinq', rimPaint: 'auto', finish: 'metal', trail: 'flamme', topper: 'aucun', boom: 'eclats', anthem: 'clairon', banner: 'alveoles', anthems: true, glow: 'aucune', title: '', preset: '0', presets: [], quality: 'auto', fps: false, ...CFG, ...RULES, sound: true, vib: true, ballcam: true, vol: 100, volCar: 100, volCrowd: 100, volMusic: 60, hudScale: 100, tags: true, chatOn: true, duo: 'non', split: 'auto', car2: 'carabe' };
const SAVED = store.get('set', {}); if (!(SAVED.v >= 2)) delete SAVED.time; if (!(SAVED.v >= 3)) delete SAVED.sens; if (!(SAVED.v >= 4)) delete SAVED.rollKeys; if (!(SAVED.v >= 5) && SAVED.finish === 'vernis') delete SAVED.finish; // d'anciens réglages ne masquent pas les nouvelles valeurs conseillées
const SET = window.SET = { ...DEF, ...SAVED, v: 5 };
// une sauvegarde abîmée ou venue d'une autre version ne doit jamais empêcher de démarrer : chaque réglage garde son type
for (const k in DEF) if (typeof SET[k] !== typeof DEF[k] || Array.isArray(SET[k]) !== Array.isArray(DEF[k]) || Number.isNaN(SET[k])) SET[k] = DEF[k];
for (const [k, o] of Object.entries({ quality: ['auto', '0', '1', '2', '3'], size: ['1', '2', '3', '4'], time: ['0', '2', '3', '5', '10', '20'], preset: ['0', '1', '2', '3', '4', '5'] })) if (!o.includes(SET[k])) SET[k] = DEF[k];
for (const [k, o] of Object.entries({ car: CHASSIS, livery: LIVERY, accent: ACCENTS, paintA: PAINTS[0], paintB: PAINTS[1], rimPaint: RIM_PAINTS, rim: RIMS, finish: FINISH, level: LEVELS, mood: SKIES, mode: MODES, stade: STADE_CHOICES, forme: FORMES, duo: DUO_CHOICES, split: DUO_SPLITS, car2: CHASSIS, anthem: ANTHEMS, banner: BANNERS, trail: TRAILS, topper: TOPPERS, boom: BOOMS, glow: GLOWS })) if (!Object.hasOwn(o, SET[k])) SET[k] = DEF[k];
// « au hasard » : un autre stade à chaque nouveau match
let stadeHasard = pick(Object.keys(STADES));
function stadeFor(next) { if (SET.stade !== 'hasard') return SET.stade; if (next) stadeHasard = pick(Object.keys(STADES).filter(k => k !== stadeHasard)); return stadeHasard; }
for (const [k, [, opts]] of Object.entries(MUT)) if (!opts.some(o => o[0] === SET[k])) SET[k] = DEF[k];
if (!['1', '3', '5'].includes(SET.rounds)) SET.rounds = DEF.rounds;
if (!['1', '3', '5', '7'].includes(SET.series)) SET.series = DEF.series;
const SERIES = [['1', 'Un match'], ['3', 'Au meilleur de 3'], ['5', 'De 5'], ['7', 'De 7']];
SET.bind = cleanBind(SET.bind);
// une option sans effet dans le jeu choisi (elle y est masquée) ne change rien au match
const idle = k => k === 'mSeek' && SET.mode !== 'chercheur' || k === 'mType' && !TYPED.includes(SET.mode) || k === 'mRate' && SET.mode !== 'pouvoirs' && SET.mRumble !== 'oui';
// les matchs qui comptent pour les trophées : comme pour le palmarès, pas les règles spéciales ni l'écran partagé
const counts = () => !G.demo && !G.duo && !G.drill && !G.watch && (!!G.cup || !!G.net || !special());
const special = () => Object.keys(RULES).some(k => !idle(k) && SET[k] !== RULES[k]) || SET.time === '0';
// les exercices et le menu gardent les règles standard
function rules(std, o = SET) {
  Object.assign(TUNE, BASE); TUNE.dz = SET.dzDodge; if (std) return;
  TUNE.g *= +o.mGrav; TUNE.ballR *= +o.mSize; TUNE.mass *= +o.mWeight; TUNE.bounce = +o.mBounce; TUNE.boostGround *= +o.mPower; TUNE.boostAir *= +o.mPower;
  TUNE.boost = o.mBoost; TUNE.demo = o.mDemo; TUNE.speed = +o.mSpeed; TUNE.ghost = o.mGhost === 'oui'; TUNE.powers = o.mRumble === 'oui'; TUNE.seekSoft = o.mSeek === 'douce';
  TUNE.resp = +o.mResp; TUNE.ballMax *= +o.mMax; TUNE.type = o.mType; TUNE.every = +o.mRate;
}
const PROF = store.get('prof', { elo: 300, m: 0, w: 0, but: 0, tir: 0, passe: 0, arret: 0, demo: 0, best: 0, rings: 0, slalom: 0 });
for (const k of ['elo', 'm', 'w', 'but', 'tir', 'passe', 'arret', 'demo', 'best', 'rings', 'slalom', 'xp']) if (k in PROF && !Number.isFinite(PROF[k])) PROF[k] = k === 'elo' ? 300 : 0; // sauvegarde abîmée
initXp(); lockedOut(SET);
const RANKS = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant', 'Maître', 'Grand maître', 'Légende de la Ruche'];
const DRILLS = {
  tuto: { name: 'Apprendre à jouer', note: 'Les commandes une à une, environ 2 minutes' },
  libre: { name: 'Entraînement libre', note: 'Boost infini, la croix te renvoie le ballon' },
  tirs: { name: 'Tirs au sol', note: '10 ballons à cadrer, 9 secondes chacun' },
  aeriens: { name: 'Aériens', note: '10 ballons en l’air à reprendre de volée' },
  arrets: { name: 'Arrêts', note: '10 tirs à repousser devant ton but' },
  cibles: { name: 'Cibles', note: '10 ballons à placer dans l’anneau qui flotte devant le but' },
  atelier: { name: 'Exercice de l’atelier', hidden: true },
  voltige: { name: 'Voltige', note: '10 anneaux à traverser en l’air, boost illimité, 90 secondes' },
  conduite: { name: 'Conduite', note: '12 portes à enchaîner à la glisse, chronométré, 90 secondes' }
};
// parcours de conduite : zigzag, long virage, puis deux demi-tours serrés
const SLALOM = [[0, -88], [17, -56], [-17, -24], [17, 8], [-17, 40], [4, 84], [48, 112], [86, 84], [78, 26], [50, -18], [82, -66], [34, -104]];
const RINGS = [[0, 9, -62], [18, 18, -28], [0, 28, 8], [-30, 32, 40], [-56, 22, 72], [-26, 38, 104], [22, 44, 86], [52, 30, 44], [36, 18, 2], [0, 12, -36]];
const BOTS = ['Bourdon', 'Cigale', 'Hanneton', 'Luciole', 'Criquet', 'Libellule', 'Grillon', 'Phalène'];
const LOOKS = [
  { livery: 'flammes', accent: 'noir', rim: 'turbine', finish: 'metal', topper: 'antennes', anthem: 'tambours', banner: 'flammes' }, { livery: 'bandes', accent: 'ivoire', rim: 'etoile', finish: 'vernis', trail: 'miel', anthem: 'ruche', banner: 'abeille' },
  { livery: 'alveoles', accent: 'noir', rim: 'alveole', finish: 'mat', topper: 'aureole', boom: 'essaim', anthem: 'carillon', banner: 'nuit' }, { livery: 'tigre', accent: 'noir', rim: 'double', finish: 'metal', trail: 'givre', anthem: 'arcade', banner: 'eclairs' },
  { livery: 'lame', accent: 'ivoire', rim: 'six', finish: 'chrome', topper: 'fanion', trail: 'pre', anthem: 'guinguette', banner: 'libellule' }, { livery: 'vagues', accent: 'ciel', rim: 'multi', finish: 'nacre', boom: 'onde', anthem: 'marimba', banner: 'vagues' },
  { livery: 'uni', accent: 'ivoire', rim: 'disque', finish: 'satine', topper: 'marguerite', boom: 'pollen', paintA: 'bordeaux', paintB: 'or', anthem: 'sifflet', banner: 'prairie' }, { livery: 'circuit', accent: 'turquoise', rim: 'neon', finish: 'paillettes', trail: 'comete', topper: 'helice', boom: 'artifice', anthem: 'neon', banner: 'circuit' }];
const CHAT = { but: ['Bien joué !', 'Quel but !', 'Superbe !'], encaisse: ['On se reprend.', 'Pas de chance.', 'Je couvre.'], arret: ['Quel arrêt !', 'Merci !'], passe: ['Belle passe !'] };
// messages rapides : une branche de la croix choisit le thème, une seconde la phrase
const DIRS = ['up', 'left', 'right', 'down'], ARROWS = { up: '▲', left: '◀', right: '▶', down: '▼' };
const QUICK = {
  up: ['Infos', { up: 'Je la prends !', left: 'Je reste derrière.', right: 'À toi !', down: 'Besoin de boost !' }],
  left: ['Bravo', { up: 'Joli tir !', left: 'Belle passe !', right: 'Bien défendu !', down: 'Merci !' }],
  right: ['Réactions', { up: 'Oh là là !', left: 'Presque !', right: 'Waouh !', down: 'C’était chaud !' }],
  down: ['Excuses', { up: 'Oups…', left: 'Désolé !', right: 'Pour moi.', down: 'Pas grave !' }]
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
// Safari sur iPhone et iPad annonce toujours 2 cœurs : ce nombre n'y dit rien de la puissance
const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ---------- scène ----------
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('fail').hidden = false; $('load').remove(); throw e; } })();
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.4, 2200);
setArena(SET.mode);
let W = buildWorld(scene, renderer, stadeFor());
// deux traînées par voiture (huit au plus), et une dernière pour le ballon
const BALL_TRAIL = 16, fx = new Parts(scene), rb = new Ribbons(scene, BALL_TRAIL + 1), skids = new Skids(scene), tracks = new Skids(scene, 2400, { min: 1.7, max: 25, fade: 20 }), boom = new Boom(scene), wreck = new Wreck(scene), post = new Post(renderer);
rb.face.add(BALL_TRAIL);
let halo = lampHalos(W.root, W);
const blobT = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const blob = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; scene.add(m); return m; };
// lueur du nitro sur la pelouse, derrière la voiture
const glowT = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,90,1)'); r.addColorStop(0.4, 'rgba(255,120,20,.45)'); r.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const flare = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.visible = false; scene.add(m); return m; };
const ballM = new THREE.Group(), ballB = blob(); scene.add(ballM);
// une forme par jeu : ballon de football, ballon de basket, palet
const SHAPES = {};
function ballLook(mode) {
  const m = SHAPES[mode] || (SHAPES[mode] = mode === 'hockey' ? puckMesh() : mode === 'basket' ? basketMesh() : ballMesh());
  ballM.remove(...ballM.children); ballM.add(m); m.scale.set(ball.r, ball.hh, ball.r); ringM.scale.setScalar(ball.r);
}
const ringM = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); ringM.rotation.x = -Math.PI / 2; scene.add(ringM);

// Qualité : quatre paliers ; en automatique, on descend d'un palier si l'image rame.
const PERF = { lvl: 0, n: 0, t: 0, bad: 0 };
function applyQ(l) {
  PERF.lvl = l; PERF.n = PERF.t = PERF.bad = 0; const q = QUAL[l], s = W.sun;
  s.castShadow = !!q.sh; if (q.sh && s.shadow.mapSize.x !== q.sh) { s.shadow.mapSize.set(q.sh, q.sh); s.shadow.map?.dispose(); s.shadow.map = null; }
  W.tufts.visible = W.tuftsOn && q.tuft > 0; W.weather?.points.geometry.setDrawRange(0, Math.round(W.weather.count * q.meteo)); W.tufts.geometry.instanceCount = q.tuft; W.crowd.geometry.instanceCount = Math.floor(W.crowdN * q.crowd); for (const t of W.treeSets) t.count = Math.floor(t.instanceMatrix.count * q.tree); resize();
}
const pickQ = () => applyQ(SET.quality === 'auto' ? coarse ? !apple && (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2 : 3 : clamp(+SET.quality, 0, 3));
function watchPerf(dt) {
  if (SET.quality !== 'auto' || PERF.stop || dt > 0.25 || document.hidden) return; PERF.n++; PERF.t += dt; if (PERF.t < 1.5) return;
  const fps = PERF.n / PERF.t, l = PERF.lvl, capped = f => f > 28.5 && f < 31; PERF.n = PERF.t = 0;
  // bridé à 30 images par seconde (économie d'énergie) : baisser la qualité n'y change rien, on la rétablit
  if (capped(PERF.was) && capped(fps)) { PERF.stop = true; return applyQ(l + 1); }
  PERF.was = 0; PERF.bad = fps < 45 ? PERF.bad + 1 : 0; if (PERF.bad >= 2 && l > 0) { applyQ(l - 1); PERF.was = fps; }
}
const FPS = { n: 0, t: 0 };
function showFps(dt) {
  const e = $('fpsv'); e.hidden = !SET.fps; if (!SET.fps || dt > 1) return;
  FPS.n++; FPS.t += dt; if (FPS.t >= 0.5) { e.textContent = `${Math.round(FPS.n / FPS.t)} images/s · ${QUAL[PERF.lvl].name}${isGuest() && NET.ping ? ` · ${Math.round(NET.ping)} ms` : ''}`; FPS.n = FPS.t = 0; }
}
function resize() {
  const w = $('view').clientWidth, h = $('view').clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUAL[PERF.lvl].dpr)); renderer.setSize(w, h, false); cam.aspect = w / h; post.size(); fx.u.h.value = halo.h.value = post.h; layout(); camSnap = true;
}
let skyNow = '', skyTurn = 0;
function setSky(next, force) { const id = STADES[W.stade].sky || force || (SET.mood === 'auto' ? ['couchant', 'nuit', 'jour'][next ? skyTurn++ % 3 : Math.max(0, skyTurn - 1) % 3] : SET.mood); if (id === skyNow) return; skyNow = id; W.setMood(id); halo.k.value = W.mood.flood; LIGHT.night = W.mood.flood > 1.2; }
// le décor suit le jeu et le stade choisis : on le reconstruit quand l'un des deux change
function useArena(mode, stade, forme = 'standard') {
  const shape = FORM_MODES.includes(mode) && FORMES[forme] ? forme : 'standard';
  if (AR.mode === mode && AR.forme === shape && W.stade === stade) return;
  setArena(mode, shape); W.dispose(); W = buildWorld(scene, renderer, stade); halo = lampHalos(W.root, W); skyNow = ''; HC.scr = ''; applyQ(PERF.lvl);
}
$('c').addEventListener('webglcontextlost', e => { e.preventDefault(); $('fail').hidden = false; });
$('c').addEventListener('webglcontextrestored', () => setTimeout(() => { skyNow = ''; setSky(); applyQ(PERF.lvl); $('fail').hidden = true; }));

// ---------- partie ----------
const ball = new Ball();
const G = { phase: 'menu', cars: [], score: [0, 0], clock: 180, t: 0, wait: 0, intro: 0, over: false, demo: true, drill: null, duo: null, touches: [], hype: 0, shake: 0, rec: [], recN: 0, predT: 0, save: null, paused: false, win: [] };
let me = null, camSnap = true;
const GLOW = TEAMS.map(t => new THREE.Color(t.glow)), SOLO_GLOW = SOLO.map(t => new THREE.Color(t.glow)), GLOWL = TEAMS.map(t => lin(t.glow)), AMBER = new THREE.Color(1, 0.4, 0.07), SMOKE = new THREE.Color(0.52, 0.52, 0.56), DUST = new THREE.Color(0.2, 0.25, 0.1), SNOWC = new THREE.Color(0.93, 0.96, 1), SAND = new THREE.Color(0.72, 0.53, 0.31), RUBBER = new THREE.Color(0.7, 0.7, 0.72), WATER = new THREE.Color(0.55, 0.62, 0.72), WHITE = new THREE.Color(1, 0.97, 0.9), SPARK = new THREE.Color(1, 0.72, 0.3), CENDRE = new THREE.Color(0.11, 0.09, 0.085), BULLE = new THREE.Color(0.7, 0.95, 1);
function line(box, parts, ms) { if (G.demo || (box === 'chat' && !SET.chatOn)) return; const d = document.createElement('div'), F = $(box); for (const [bold, s] of parts) { const e = document.createElement(bold ? 'b' : 'span'); e.textContent = s; d.append(e); } F.append(d); while (F.children.length > 3) F.firstChild.remove(); setTimeout(() => d.remove(), ms); }
const toast = (s, ms = 1700) => line('feed', [[0, s]], ms);
// message visible aussi dans les menus, là où les annonces de match ne s'affichent pas
let noticeTimer = 0;
function notice(s, ms = 5000) { const n = $('notice'); n.textContent = s; n.hidden = false; clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { n.hidden = true; }, ms); }
// un menu de messages par joueur de cet appareil (deux à l'écran partagé)
const Q = [0, 1].map(() => ({ cat: null, until: 0, sent: [], box: null }));
const closeQuick = k => { for (const q of k === undefined ? Q : [Q[k]]) { q.cat = null; if (q.box) q.box.hidden = true; } };
function quick(dir, k = 0) {
  const now = performance.now(), q = Q[k], who = DUO.on ? DUO.views[k].car : me;
  if (!q.cat || now > q.until) {
    const [title, L] = QUICK[dir]; q.cat = dir; q.until = now + 3000; q.box = $(duoSplit() ? 'duoQuick' + k : 'quick');
    q.box.innerHTML = `<b>${title}</b>` + DIRS.map(d => `<div><i>${ARROWS[d]}</i>${L[d]}</div>`).join(''); q.box.hidden = false; return;
  }
  const cat = q.cat, s = QUICK[cat][1][dir]; closeQuick(k);
  q.sent = q.sent.filter(t => now - t < 4000); if (q.sent.length >= 3) return tell(who, 'Doucement avec les messages');
  q.sent.push(now); line('chat', [[1, (DUO.on ? who.name : 'Toi') + ' : '], [0, s]], 2600); if (G.net) netChat(cat, dir);
}
function say(kind, team, not) { const L = G.cars.filter(c => !c.human && c.pid == null && c !== not && c.team === team); if (!L.length || Math.random() < 0.35) return; const c = pick(L), k = Math.random() * CHAT[kind].length | 0; setTimeout(() => { line('chat', [[1, c.name + ' : '], [0, CHAT[kind][k]]], 2200); netEv(['say', G.cars.indexOf(c), kind, k]); }, 500 + Math.random() * 900); }
const big = (s = '', sub = '') => { $('big').className = ''; $('big').textContent = s; if (sub) { const e = document.createElement('small'); e.textContent = sub; $('big').append(e); } };
const myLook = () => ({ livery: SET.livery, accent: SET.accent, paintA: SET.paintA, paintB: SET.paintB, rim: SET.rim, rimPaint: SET.rimPaint, finish: SET.finish, trail: SET.trail, topper: SET.topper, boom: SET.boom, anthem: SET.anthem, banner: SET.banner, glow: SET.glow, title: SET.title });
function nameTag(name, team, css, title) {
  const sub = title ? titleText(title) : '';
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, sub ? 96 : 64, g => { g.font = '700 44px "Barlow Condensed","Arial Narrow",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,12,18,.85)'; g.strokeText(name, 128, 32, 244); g.fillStyle = css || (team ? '#ffd45c' : '#ff8096'); g.fillText(name, 128, 32, 244);
    if (sub) { g.font = '600 28px "Barlow Condensed","Arial Narrow",Arial'; g.lineWidth = 7; g.strokeText(sub, 128, 76, 244); g.fillStyle = TIERS[+title.split(':')[0]]; g.fillText(sub, 128, 76, 244); } }), transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.userData.tall = sub ? 1.5 : 1; s.renderOrder = 9; scene.add(s); return s;
}
function clearCars() { for (const c of G.cars) { scene.remove(c.mesh, c.blob, c.flare); freeCar(c.mesh); for (const m of [c.blob, c.flare]) { m.geometry.dispose(); m.material.dispose(); } if (c.tag) { scene.remove(c.tag); c.tag.material.map.dispose(); c.tag.material.dispose(); } } G.cars = []; }

// contre des bots : toi d'abord, puis les bots, équipe par équipe ; à deux, le second joueur à côté de toi ou en face
function soloRoster(o, n, cup) {
  // à deux dans la même équipe, il faut au moins deux places par camp (le chacun pour soi n'a pas d'équipes)
  const mate = G.duo === 'avec' && !AR.pit, size = o.drill ? 1 : mate ? Math.max(2, +n || 2) : +n || 2, types = Object.keys(CHASSIS), rot = Math.random() * types.length | 0, L = [];
  for (let t = 0; t < (o.drill ? 1 : 2); t++) for (let k = 0; k < size; k++) {
    const first = !t && !k, second = !!G.duo && (mate ? !t && k === 1 : t === 1 && !k), i = t * 4 + k, you = first && !G.watch;
    const club = cup && t ? CUP_TEAMS[cup.opp] : null;
    L.push({ team: t, human: you || second, duoK: G.duo ? first ? 0 : second ? 1 : null : null, name: G.duo && first ? 'Joueur 1' : second ? 'Joueur 2' : you ? 'Toi' : club ? club.players[k] : BOTS[i],
      car: you ? SET.car : second ? SET.car2 : types[(rot + i) % types.length], ...(you ? myLook() : second ? duoLook() : club ? { ...LOOKS[i], trail: 'flamme', topper: 'aucun', boom: 'eclats', ...club.look } : LOOKS[i]) });
  }
  return L;
}
// la voiture telle qu'on la peint : aux couleurs de l'équipe, ou à la sienne dans le chacun pour soi
const dress = (c, look) => carMesh(c.type, c.team, c.solo ? { ...look, paint: c.solo.c } : look);
// une place du match : la tienne (human), celle d'un joueur distant (pid) ou d'un bot
function addCar(r, net) {
  const c = new Car(r.team, r.car), human = net ? r.pid === net.you : r.human;
  c.human = human; c.duoK = r.duoK ?? null; c.pid = net && !human ? r.pid : null; c.name = r.name; if (net) c.dz = r.dz; c.solo = AR.pit ? SOLO[G.cars.length % SOLO.length] : null; c.hue = c.solo ? SOLO_GLOW[G.cars.length % SOLO.length] : GLOW[c.team]; c.look = cleanLook(r); c.mesh = dress(c, c.look); c.blob = blob(); c.flare = flare(); c.tag = human && c.duoK == null ? null : nameTag(c.name, c.team, c.solo?.css, c.look.title);
  c.off = new V3(); c.seen = new V3(); c.qoff = new Q4(); c.seenQ = new Q4(); c.netIn = NEUTRAL; scene.add(c.mesh); G.cars.push(c);
}
function setup(o) {
  viewStop(true); ANTHEM.stop(); tapeReset(); clearCars(); fx.clear(); rb.clear(); showsClear(); boom.t = 2.9; wreck.clear(); skids.clear(); tracks.clear(); showGates(false); if (targetM) targetM.visible = false; tutoHide(); document.body.classList.toggle('tuto', o.drill === 'tuto');
  // en classé : le jeu, le format et la durée viennent de la file choisie, avec les règles standard
  const net = o.net, file = o.ranked && PLAYLISTS[o.ranked.pl], league = o.cup === 'league' ? leagueLoad() : null, step = league && leagueNext(league), cup = o.cup === 'league' ? step && league : o.cup ? cupLoad() : null, opt = net ? net.cfg : file ? { ...RULES, mode: file.mode, size: String(file.size), time: '5' } : cup ? { ...RULES, mode: cup.mode, size: String(cup.size), time: '3' } : SET;
  // coupe ou championnat : l'adversaire et le nom du tour
  G.cup = !cup ? null : step ? { league: true, opp: step.opp, label: step.label } : { opp: cupOpponent(cup), round: cup.round, label: CUP_ROUNDS[cup.round] };
  const mode = o.drill ? 'foot' : opt.mode || 'foot'; // les exercices se font au football
  // à deux sur le même écran : seulement pour un match amical, pas en ligne ni en coupe ou en classé
  // « regarder » : un match entre bots, sans joueur ni progression, avec les caméras du revoir
  G.watch = !!o.watch && !o.demo && !o.drill && !net && !o.cup && !o.ranked;
  $('watchBar').hidden = !G.watch;
  G.duo = !o.demo && !o.drill && !net && !o.cup && !o.ranked && !G.watch && o.duo && o.duo !== 'non' ? o.duo : null; if (!G.duo) duoStop();
  // en ligne, c'est l'hôte qui choisit le stade ; en classé, il est tiré au sort
  useArena(mode, net ? net.cfg.stade : o.ranked ? pick(Object.keys(STADES)) : stadeFor(!o.demo && !o.keep), o.drill || o.ranked || cup ? 'standard' : opt.forme);
  DUST.setRGB(...(W.grass ? STADES[W.stade].dust : [0.2, 0.25, 0.1])); surfaceLook(); padLabels(o.drill === 'tuto' ? DEFBIND : SET.bind); modeReset([]); MX.ev.length = 0; document.body.classList.toggle('ffa', AR.pit && !o.demo); $('ffa').hidden = !AR.pit || !!o.demo;
  rules(o.drill || o.demo, opt);
  document.body.classList.toggle('pouvoirs', (powered() || carrying()) && !o.demo);
  if (AR.pit) { TUNE.boost = 'recharge'; TUNE.demo = 'non'; EJ.target = +(opt.rounds || SET.rounds) || 3; }
  if (mode === 'alveoles' && TUNE.boost === 'normal') TUNE.boost = 'infini'; // pas de fleurs sur le sol d'alvéoles
  // dimensions du genre : palet de 114 uu de rayon sur 62 de haut, plus lourd ; ballon plus gros au basket et sur les alvéoles
  // l'option « type de ballon » : un palet ou un ballon de basket dans les jeux à ballon ordinaire
  const kind = TUNE.type !== 'auto' && TYPED.includes(mode) ? TUNE.type === 'palet' ? 'hockey' : 'basket' : mode;
  if (kind === 'hockey') { const k = TUNE.ballR / BASE.ballR; TUNE.mass *= 5 / 3; ball.shape(3.57 * k, 0.98 * k); } else ball.shape(TUNE.ballR * (kind === 'basket' ? 1.039 : mode === 'alveoles' ? 1.081 : 1));
  // basket : le ballon se soulève plus facilement, et le percuter en montant l'envoie vers le panier (tir en saut)
  if (mode === 'basket') { TUNE.lift = 0.55; TUNE.pop = 1; TUNE.popV = 10; }
  ball.q.identity(); ballLook(kind);
  // série au meilleur de 3, 5 ou 7 : elle passe d'un match au suivant ; en ligne, c'est l'hôte qui tient le compte
  const bo = +(opt.series || 1);
  G.series = o.demo || o.drill || cup || o.ranked || AR.pit || G.watch || !(bo >= 3) ? null : net ? { n: bo, wins: [0, 1].map(t => net.cfg.wins?.[t] | 0) } : o.series?.n === bo ? o.series : { n: bo, wins: [0, 0] };
  drawSeries();
  Object.assign(G, { score: [0, 0], demo: !!o.demo, drill: o.drill || null, net: !!net, over: false, touches: [], rec: [], paused: false, clock: +opt.time * 60, timed: +opt.time > 0, cap: o.drill || o.demo ? 0 : +opt.goals, ranked: null, bots: o.bots || (net ? net.cfg.level : SET.level), last: o, n: 0, ok: 0, clean: 0, freeze: false, save: null, win: [], shake: 0, goalInfo: null, scorer: null, spec: null, rivalCam: false });
  if (AR.pit) Object.assign(G, { clock: 0, timed: false, cap: 0 });
  if (o.demo) { me = null; G.phase = 'menu'; ball.p.set(-5.2, ball.hh, -9.5); ball.v.set(0, 0, 0); ballM.visible = !AR.pit; for (const p of PADS) p.t = 0; hero(); W.drawAds(); W.drawScreen({}); setSky(); camSnap = true; return; }
  dropHero(); setSky(!o.keep, net?.cfg.mood);
  if (G.watch) Object.assign(VIEW, { cam: 'tele', who: 0, head: 0, back: 0, fog: scene.fog && [scene.fog.near, scene.fog.far] });
  for (const r of net ? net.roster : soloRoster(o, opt.size, G.cup)) addCar(r, net);
  EJ.pts = G.cars.map(() => 0); EJ.round = 0;
  me = G.cars.find(c => c.human) || G.cars[0]; BILAN.reset(G.cars);
  if (G.watch) watchText();
  if (G.duo) duoStart(G.cars);
  G.ranked = net ? (net.cfg.ranked ? { pl: net.cfg.ranked, opp: net.cfg.mmr[1 - me.team] } : null) : o.ranked || null; if (G.ranked) rankedBegin(G.ranked);
  big(); $('feed').textContent = $('chat').textContent = ''; W.drawAds();
  if (o.drill) drillNext(); else {
    G.intro = net ? INTRO : calm || o.keep ? 0 : INTRO; G.held = true;
    if (isGuest()) kickoffShow(); else kickoff();
    if (G.intro && !net?.late) presentation(AR.pit ? `Chacun pour soi : ${EJ.target} manche${EJ.target > 1 ? 's' : ''} pour gagner` : G.cup ? `${G.cup.label} contre les ${cupName(G.cup.opp)}, stade ${STADES[W.stade].name}` : `${TEAMS[0].name} contre ${TEAMS[1].name}, stade ${STADES[W.stade].name}${AR.forme === 'standard' ? '' : `, terrain ${FORMES[AR.forme].name.toLowerCase()}`}${G.series ? ` · match ${G.series.wins[0] + G.series.wins[1] + 1} de la série` : ''}`);
  }
  const later = o.drill ? 0 : (G.intro || 0) * 1000; // les astuces attendent la fin de la présentation
  if (device === 'touch' && !o.drill && !G.duo && !G.watch && !store.get('hint', {}).pad) { store.set('hint', { ...store.get('hint', {}), pad: 1 }); setTimeout(() => toast('L1 et R1 en haut : tonneaux. La croix : messages', 4500), later + 1500); }
  if (AR.pit && !G.watch) setTimeout(() => toast(device === 'touch' ? 'Bouton Charge : fonce et projette les autres' : device === 'gp' ? 'L3 : charge pour projeter les autres' : 'F : charge pour projeter les autres', 4500), later + 1800);
  if (mode === 'aiguillon' && !o.drill) setTimeout(() => toast('Après la première touche, le ballon se plante sur ta voiture', 3500), later + 1800);
  if (mode === 'essai' && !o.drill) setTimeout(() => toast('Porte le ballon dans l’en-but aux couleurs adverses', 3500), later + 1800);
  hud(true); renderer.compile(scene, cam);
}
// engagements : deux en diagonale, deux en retrait, un au fond (côté -z ; l'autre équipe en symétrie centrale)
// places d'engagement du genre (au basket et au chercheur, tout le monde part droit ; au foot, les diagonales à 45°)
const SPOTS = { foot: [[-64, -80], [64, -80], [-8, -120], [8, -120], [0, -144]], basket: [[-48, -96], [48, -96], [-8, -88], [8, -88], [0, -100]], chercheur: [[-31.25, -144.4], [31.25, -144.4], [-62.5, -144.4], [62.5, -144.4]] };
const TOSS = 31; // entre-deux du basket : le ballon est lancé en l'air au coup d'envoi (1 000 unités/s dans le vrai jeu)
function kickoff() {
  if (AR.pit) return newRound();
  ball.p.set(0, ball.hh, 0); ball.v.set(0, 0, 0); ball.w.set(0, 0, 0);
  const kind = AR.hoop ? 'basket' : AR.mode === 'chercheur' && !TUNE.seekSoft ? 'chercheur' : 'foot', spots = SPOTS[kind], order = spots.map((_, i) => i).sort(() => Math.random() - 0.5);
  for (const c of G.cars) {
    const k = G.cars.filter(q => q.team === c.team).indexOf(c), [x, z] = spots[order[k]], f = c.team ? -1 : 1;
    c.reset(x * f, z * f, kind === 'foot' && Math.abs(x) > 24 ? Math.atan2(-Math.sign(x * f), -Math.sign(z * f)) : c.team ? Math.PI : 0); c.boost = 33; c.ai = null;
  }
  kickoffShow(); predict(ball); netKickoff();
}
// éjection : plateau entier, voitures en cercle, places tirées au sort
function newRound() {
  EJ.round++; G.clock = 0; ball.p.set(0, -80, 0); ball.v.set(0, 0, 0); kickoffShow();
  const n = G.cars.length, turn = Math.random() * n | 0;
  G.cars.forEach((c, k) => { const [x, z, yaw] = ejectSpot((k + turn) % n, n); c.reset(x, z, yaw); c.boost = 50; c.ai = null; });
  netKickoff();
}
// ce que l'on voit à chaque engagement, chez l'hôte comme chez les invités
function kickoffShow() {
  ballM.visible = !AR.pit; G.spec = null; for (const c of G.cars) c.mesh.visible = true;
  for (const p of PADS) p.t = TUNE.boost === 'aucun' ? 1e9 : 0;
  modeReset(G.cars); ball.sunk = false; // pouvoirs remis à zéro, alvéoles réparées
  const hunt = AR.mode === 'chercheur' && !TUNE.seekSoft; if (hunt) seekPlace(ball);
  G.phase = 'count'; G.wait = 3.01; G.count = 0; G.kick = true; G.toss = !!(AR.hoop || AR.tiles || hunt); G.rec.length = 0; G.touches = []; G.lastTouch = null; G.juggle = null; G.save = null; camSnap = true; big(); W.drawAds(); HC.scr = '';
}
// anneaux de voltige, créés au premier besoin ; le prochain à franchir est le plus vif
const gates = [];
const posts = [], course = () => G.drill === 'voltige' ? gates : G.drill === 'conduite' ? posts : null;
function buildPosts() {
  const post = new THREE.CylinderGeometry(0.32, 0.42, 3.4, 10), ball_ = new THREE.SphereGeometry(0.55, 14, 10), bar = new THREE.BoxGeometry(11, 0.22, 0.22), mark = new THREE.PlaneGeometry(11, 0.7);
  SLALOM.forEach((p, k) => {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false }), add = (geo, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); g.add(e); return e; };
    for (const x of [-5.5, 5.5]) { add(post, x, 1.7, 0); add(ball_, x, 3.6, 0); }
    add(bar, 0, 3.3, 0); add(mark, 0, 0.06, 0).rotation.x = -Math.PI / 2;
    // chaque porte fait face à la moyenne de l'entrée et de la sortie
    const a = SLALOM[k - 1] || [0, -125], b = SLALOM[k + 1] || p;
    g.position.set(p[0], 0, p[1]); g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); g.normal = new V3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)); g.mat = m; scene.add(g); posts.push(g);
  });
}
function showGates(on) {
  if (G.drill === 'conduite') {
    if (on && !posts.length) buildPosts();
    gates.forEach(m => { m.visible = false; });
    posts.forEach((g, k) => { g.visible = on && k >= G.n; g.mat.color.set(k === G.n ? 0xffb21a : 0xcfe4ff); g.mat.opacity = k === G.n ? 1 : k === G.n + 1 ? 0.55 : 0.16; });
    return;
  }
  posts.forEach(g => { g.visible = false; });
  if (on && !gates.length) RINGS.forEach((p, k) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(7, 0.45, 10, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    const a = RINGS[k - 1] || [0, 1, -100], b = RINGS[k + 1] || p; m.position.set(...p); m.lookAt(p[0] + b[0] - a[0], p[1] + b[1] - a[1], p[2] + b[2] - a[2]); m.normal = new V3(0, 0, 1).applyQuaternion(m.quaternion); scene.add(m); gates.push(m);
  });
  gates.forEach((m, k) => { m.visible = on && k >= G.n; m.material.color.set(k === G.n ? 0xffb21a : 0xcfe4ff); m.material.opacity = k === G.n ? 1 : k === G.n + 1 ? 0.5 : 0.18; m.scale.setScalar(1); });
}
function gateStep(dt) {
  const c = me, L = course(), m = L[G.n], ground = G.drill === 'conduite'; G.t0 += dt;
  const rel = _a.copy(c.p).sub(m.position), d1 = rel.dot(m.normal), d0 = d1 - c.v.dot(m.normal) * dt;
  if (ground) rel.y = 0;
  if (d0 * d1 <= 0 && rel.addScaledVector(m.normal, -rel.dot(m.normal)).length() < (ground ? 5.6 : 6.6)) {
    G.ok = ++G.n; SND.tone(520 + G.n * 60, 0.18, 'sine', 0.3, 900 + G.n * 90); fx.burst(_d.copy(m.position).setY(ground ? 2 : m.position.y), ground ? 36 : 60, 26, AMBER, 0.6, 0.8, 0.06, 6); if (G.n < L.length) showGates(true);
  }
  if (G.n >= L.length || G.t0 > 90) finish();
}
// entraînement libre : la croix renvoie le ballon. ▲ le lance, ◀ ▶ fait une passe, ▼ le pose sur le toit
function feedBall(dir) {
  if (G.phase !== 'play' || !me) return;
  const f = _a.set(0, 0, 1).applyQuaternion(me.q).setY(0).normalize(), side = _b.set(-f.z, 0, f.x).multiplyScalar(dir === 'left' ? -1 : 1);
  if (dir === 'down') { ball.p.copy(me.p); ball.p.y += ball.hh + 1.1; ball.v.copy(me.v); }
  else if (dir === 'up') { ball.p.copy(me.p).addScaledVector(f, 9); ball.p.y = ball.hh + 0.3; ball.v.set(me.v.x * 0.7, 34, me.v.z * 0.7).addScaledVector(f, 5); }
  else {
    ball.p.copy(me.p).addScaledVector(f, 22).addScaledVector(side, 34); ball.p.y = ball.hh + 0.1;
    ball.v.copy(side).multiplyScalar(-32).add(_d.set(me.v.x, 0, me.v.z).multiplyScalar(0.8)); ball.v.y = 7;
  }
  // le ballon reste dans le stade
  const d = arenaDist(ball.p.x, ball.p.y, ball.p.z); if (d < ball.r + 0.2) ball.p.addScaledVector(arenaNormal(ball.p, _n), ball.r + 0.2 - d);
  ball.w.set(0, 0, 0); ball.pp.copy(ball.p); ballM.visible = true; predict(ball); SND.tone(620, 0.08, 'sine', 0.2, 880);
}
function drillNext() {
  const c = me, r = (a, b) => a + Math.random() * (b - a), d = G.drill;
  if (d === 'tuto') return G.n < TUTO.length ? tutoBegin() : finish();
  if (d === 'voltige' || d === 'conduite') {
    G.n = G.ok = G.t0 = 0; G.phase = 'play'; G.wait = 0; G.kick = false; G.rec.length = 0; ballM.visible = false; ball.p.set(0, -60, 0); ball.v.set(0, 0, 0); c.reset(0, d === 'voltige' ? -100 : -125, 0); c.boost = 100; c.mesh.visible = true; HC.scr = ''; showGates(true); camSnap = true; return;
  }
  if (d !== 'libre' && G.n >= tries()) return finish();
  G.n++; G.phase = 'play'; G.wait = 0; G.t0 = 0; G.kick = false; G.rec.length = 0; ballM.visible = true; ball.w.set(0, 0, 0); c.mesh.visible = true; W.drawAds(); HC.scr = '';
  if (d === 'libre') { c.reset(0, -50, 0); ball.p.set(0, ball.r, 0); ball.v.set(0, 0, 0); if (G.n === 1) toast(`Croix : ▲ lance le ballon · ◀ ▶ passe · ▼ sur le toit${device === 'gp' ? ' · L3 garde le tir' : device === 'keys' ? ' · F garde le tir' : ''}`, 4500); }
  if (d === 'tirs') { const x = r(-45, 45), z = r(55, 85); ball.p.set(x, ball.r, z); ball.v.set(r(-9, 9), 0, r(-7, 5)); const cx = r(-36, 36); c.reset(cx, 5, Math.atan2(x - cx, z - 5)); }
  if (d === 'aeriens') { const x = r(-25, 25); ball.p.set(x, 5, r(80, 100)); ball.v.set(-x * 0.2, r(26, 32), r(-6, 3)); c.reset(r(-20, 20), 15, 0); }
  if (d === 'arrets') { ball.p.set(r(-60, 60), ball.r, r(-25, 10)); const T = r(1.6, 2.2), tx = r(-20, 20), ty = r(3.5, 15), k = 1 / (1 - TUNE.drag * T / 2); ball.v.set((tx - ball.p.x) / T * k, (ty - ball.p.y) / T * k + TUNE.g * T / 2, (-AR.L - ball.p.z) / T * k); c.reset(r(-12, 12), -AR.L + 15, 0); }
  if (d === 'cibles') { const x = r(-30, 30), z = r(35, 70), cx = r(-22, 22); ball.p.set(x, ball.r, z); ball.v.set(r(-6, 6), r(0, 24), r(-4, 4)); c.reset(cx, z - 45, Math.atan2(x - cx, 45)); targetPlace(r(-19, 19), r(7, 13)); }
  if (d === 'atelier') { const s = G.last.pack[G.n - 1]; ball.p.fromArray(s.p); ball.v.fromArray(s.v); c.reset(...s.c); }
  // dans un pack ou un exercice de l’atelier, le ballon attend que tu démarres (pas avant un court instant)
  G.freeze = d === 'atelier'; G.hold = 0.35; G.retried = false; if (G.freeze && G.n === 1) toast('Le tir part quand tu démarres · SHARE le refait', 3500);
  c.boost = 100; camSnap = true; predict(ball);
}
// nombre d'essais de l'exercice en cours, et faut-il ici empêcher un but plutôt qu'en marquer un
const tries = () => G.drill === 'atelier' ? G.last.pack.length : 10, defending = () => G.drill === 'arrets' || G.drill === 'atelier' && !!G.last.pack[G.n - 1]?.d;
// SHARE remet le tir en place : il peut encore être réussi, mais plus « du premier coup »
function shotRetry() { if (G.drill !== 'atelier' || G.phase !== 'play') return; G.n--; drillNext(); G.retried = true; }
function drillEnd(ok) {
  if (G.phase !== 'play') return; G.phase = 'drill'; G.wait = 1.3; if (ok) G.ok++; if (ok && !G.retried) G.clean++;
  big(ok ? 'Réussi' : 'Raté'); if (ok) SND.goal(); else SND.tone(200, 0.3, 'sawtooth', 0.15, 90);
}

// annonces des figures d'un joueur (chez lui), avec quelques points de bonus
const medal = (c, label, pts) => { c.st.pts += pts; if (c === me && c.human && counts()) TROPHY.feat(label); if (c.human) line(duoBox(c), [[0, pts ? label + ' ' : label], [1, pts ? '+' + pts : '']], 1500); else if (c.pid != null) netTo(c.pid, ['medal', label, pts]); NET.dirty = true; };
// points sans statistique, annoncés seulement pour le joueur
const bonus = (c, pts, label) => { c.st.pts += pts; if (c.human) line(duoBox(c), [[0, label + ' '], [1, '+' + pts]], 1500); else if (c.pid != null) netTo(c.pid, ['bonus', label, pts]); NET.dirty = true; };
const showFeed = (c, pts, label) => (VOIX.feed(c, label), AR.pit && !c.human) || line(c.human ? duoBox(c) : 'feed', c.human ? [[0, label + ' '], [1, '+' + pts]] : [[1, c.name + ' : '], [0, label.toLowerCase()]], 1700);
const award = (c, k, pts, label) => { if (!c) return; c.st[k]++; c.st.pts += pts; if (label) { showFeed(c, pts, label); netEv(['feed', G.cars.indexOf(c), pts, label]); } NET.dirty = true; };
function hitFx(c, s) {
  BILAN.touch(c);
  const hard = s * 0.5; // échelle des effets
  if (hard <= 3) return;
  const p = _d.copy(c.p).lerp(ball.p, 0.5); SND.hit(hard, panOf(p)); fx.burst(p, Math.min(26, 4 + hard * 0.8 | 0), 7 + hard * 0.45, WHITE, 0.35, 0.3, 0.04, 14); if (hard > 14) { fx.emit(p.x, p.y, p.z, 0, 0, 0, WHITE, 0.13, 1.4, 4.6, Math.min(0.55, hard / 60)); fx.smoke(p, 4, 3.5, SMOKE, 0.5, 1.6, 0.2); }
  if (c.human) { quake(c, Math.min(0.5, hard / 70)); rumble(Math.min(35, hard) | 0, clamp(hard / 30, 0.2, 1), c); }
}
function onTouch(c, s) {
  hitFx(c, s);
  if (G.kick && !G.drill && !G.demo && (c.human || c.pid != null)) bonus(c, 10, 'Première touche');
  G.kick = false; if (G.tuto) { G.tuto.touched = true; G.tuto.frozen = false; }
  const j = G.juggle;
  if (c.grounded || ball.floor) G.juggle = null;
  else if (j?.c !== c) G.juggle = { c, n: 1, t: G.t };
  else if (G.t - j.t > 0.35) { j.t = G.t; if (++j.n === 3 && (c.human || c.pid != null)) medal(c, 'Jonglage', 20); }
  const flip = c.u.y < -0.35; G.lastTouch = { c, y: c.p.y, z: c.p.z, air: !c.grounded, flip, back: c.f.z * Math.sign(homeZ(c)) > 0.6 };
  if ((c.human || c.pid != null) && !c.grounded && c.p.y > 8 && G.t - (c.medalT ?? -9) > 2) { c.medalT = G.t; medal(c, flip ? 'Retourné' : 'Touche aérienne', 10); }
  const l = G.touches[G.touches.length - 1];
  // une touche par contact : porter ou pousser le ballon sans le lâcher n'en fait pas des centaines (ni d'expérience)
  if (!l || l.c !== c || G.t - l.t > 0.5) { G.touches.push({ c, t: G.t }); c.st.touche++; } else l.t = G.t;
  if (G.touches.length > 6) G.touches.shift();
  // état avant la touche : arrêt si le ballon partait dans notre but
  if (s > 3 && !G.save) G.save = { c, t: G.t, danger: PRED.goal === Math.sign(homeZ(c)) && PRED.at < 2.8, soon: PRED.at, x: ball.p.x, z: ball.p.z };
  G.predT = 0;
}
function afterTouch() {
  const s = G.save; if (!s || G.t - s.t < 0.15) return; G.save = null;
  const own = Math.sign(homeZ(s.c)), saved = s.danger && PRED.goal !== own;
  if (saved) { const epic = s.soon < 0.7; award(s.c, 'arret', epic ? 75 : 50, epic ? 'Arrêt héroïque' : 'Arrêt'); say('arret', s.c.team, s.c); SND.ooh(0.9); if (s.c.st.arret === 3) bonus(s.c, 25, 'Rempart'); }
  if (PRED.goal === -own && G.t - (s.c.lastShot ?? -9) > 2) { s.c.lastShot = G.t; award(s.c, 'tir', 20, 'Tir cadré'); SND.ooh(0.6); }
  // dégagement : le ballon quitte notre tiers vers l'avant ; centre : il part du côté adverse vers l'axe devant le but
  if (saved || PRED.goal || G.t - (s.c.lastClear ?? -9) < 4) return;
  const path = PRED.pts.slice(0, 80);
  if (s.z * own > 80 && path.some(p => p.z * own < 0)) { s.c.lastClear = G.t; bonus(s.c, 20, 'Dégagement'); }
  else if (s.z * -own > AR.L - 90 && Math.abs(s.x) > 55 && path.some(p => Math.abs(p.x) < 30 && p.z * -own > AR.L - 60)) { s.c.lastClear = G.t; bonus(s.c, 10, 'Centre'); }
}
const goalWord = () => AR.hoop ? 'Panier' : AR.zone ? 'Essai' : 'But';

// ---------- éjection : pas de ballon ; l'hôte décide des chutes et des manches ----------
function ejectTick(dt) {
  G.clock += dt;
  const { fallen, winner } = ejectStep(G.cars, dt);
  for (const k of fallen) {
    const v = G.cars[k], by = v.hitT > 0 && v.hitBy !== v ? v.hitBy : null;
    if (by) award(by, 'demo', 50, 'Éjection');
    netEv(['out', k, by ? G.cars.indexOf(by) : -1, NET.tick]); showOut(v, by);
  }
  if (winner !== undefined) roundEnd(winner);
}
// une voiture disparaît dans le miel
function showOut(v, by) {
  v.mesh.visible = false; VOIX.out(v, by);
  const at = _d.set(v.p.x, -27, v.p.z); fx.burst(at, 70, 26, AMBER, 1.1, 0.7, 0.12, 22); fx.smoke(at, 10, 6, SMOKE, 1.2, 3, 0.4);
  SND.puff(0.7, 700, 0.5 * hear(v.p), 70); SND.tone(110, 0.4, 'sine', 0.3 * hear(v.p), 45);
  if (v.human) { quake(v, 0.6); rumble(250, 1, v); tell(v, by ? `${by.name} te pousse dans le miel` : 'Plouf, dans le miel !'); }
  if (by?.human) tell(by, `Tu éjectes ${v.name}`);
  if (!v.human && !by?.human) toast(by ? `${by.name} éjecte ${v.name}` : `${v.name} est tombé`);
}
function roundEnd(w) {
  if (w >= 0) { EJ.pts[w]++; G.cars[w].st.pts += 100; NET.dirty = true; }
  netEv(['round', w, [...EJ.pts], NET.tick]); showRound(w);
}
function showRound(w) {
  G.phase = 'goal'; G.wait = 3; G.hype = 1;
  const c = G.cars[w], won = k => EJ.pts[G.cars.indexOf(k)] || 0, mine = won(me);
  const sub = DUO.on ? `${DUO.views.map(v => `${v.car.name} : ${won(v.car)}`).join(' · ')} sur ${EJ.target}` : `Tu as ${mine} manche${mine > 1 ? 's' : ''} sur ${EJ.target}`;
  big(c ? isYou(c) ? 'Manche gagnée !' : `${c.name} gagne la manche` : 'Manche nulle', sub); VOIX.round(c);
  if (c?.human) SND.goal(); else SND.tone(330, 0.4, 'triangle', 0.22, 440);
  if (c) fx.burst(_d.copy(c.p).setY(c.p.y + 2), 90, 24, c.hue, 1, 0.8, 0.08, 14);
  hud(true);
}
// classement : manches gagnées, puis éjections, puis points
const standings = () => G.cars.map((c, k) => ({ c, k })).sort((a, b) => EJ.pts[b.k] - EJ.pts[a.k] || b.c.st.demo - a.c.st.demo || b.c.st.pts - a.c.st.pts).map(e => e.c);
// aiguillon : le bouton lance le ballon qu'on porte, avec le temps qu'il reste avant qu'il ne s'échappe
function stingHud() {
  const on = !!me && !G.drill && G.phase !== 'end', mine = on && G.cars[MX.carrier] === me, left = mine ? Math.max(1, Math.ceil(MX.carry)) : 0, key = on ? 's' + left : 'off';
  if (HC.pw === key) return; HC.pw = key;
  const box = $('power'), btn = document.querySelector('#pad .pw'); box.hidden = !on; if (!on) return;
  box.classList.toggle('ready', mine); box.style.setProperty('--c', '#ffc53d'); box.querySelector('i').innerHTML = mine ? left : icon('dard'); box.querySelector('b').textContent = mine ? 'Lancer le ballon' : MODES[AR.mode];
  if (btn.classList.contains('pwonly')) { btn.querySelector('svg').innerHTML = ICONS.dard; btn.querySelector('small').textContent = mine ? `lancer ${left}` : 'lancer'; btn.classList.toggle('wait', !mine); }
}
// le bouton du pouvoir devient la charge, avec son temps de recharge
function chargeHud() {
  const on = !!me && !G.drill && G.phase !== 'end', left = on ? Math.ceil(me.chg || 0) : 0, key = on ? 'c' + left : 'off';
  if (HC.pw === key) return; HC.pw = key;
  const box = $('power'), btn = document.querySelector('#pad .pw'); box.hidden = !on; if (!on) return;
  box.classList.toggle('ready', !left); box.style.setProperty('--c', '#ffc53d'); box.querySelector('i').innerHTML = left || icon('charge'); box.querySelector('b').textContent = left ? `Charge dans ${left} s` : 'Charge';
  if (btn.classList.contains('pwonly')) { btn.querySelector('svg').innerHTML = ICONS.charge; btn.querySelector('small').textContent = left ? `${left} s` : 'charge'; btn.classList.toggle('wait', !!left); }
}
// bandeau du chacun pour soi : la manche, puis chaque joueur avec ses manches gagnées
function ffaHud() {
  const s = Math.floor(G.clock), key = `${EJ.round}|${s}|${EJ.pts.join()}|${G.cars.map(c => +!!c.out + c.name).join()}`;
  if (HC.ffa === key) return; HC.ffa = key;
  $('ffa').replaceChildren(el('b', 'round', `Manche ${EJ.round} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`), ...G.cars.map((c, k) => {
    const e = el('span', (c.out ? 'out ' : '') + (c.human ? 'me' : '')), won = EJ.pts[k] || 0; e.style.setProperty('--c', c.solo.css);
    e.append(el('em', '', isYou(c) ? 'Toi' : c.name), el('b', '', '⬢'.repeat(Math.min(won, 9)) + '⬡'.repeat(clamp(EJ.target - won, 0, 9)))); return e;
  }));
  flank(); // SHARE et OPTIONS s'écartent du bandeau
}
// une fois tombé, on suit un rival encore en jeu
function watched() {
  if (!AR.pit || !(me.dead > 0)) { G.spec = null; return me; }
  if (!G.spec || G.spec.dead > 0) { const next = (me.hitBy && !(me.hitBy.dead > 0) ? me.hitBy : G.cars.find(c => !(c.dead > 0))) || G.spec || me; if (next !== G.spec) camSnap = true; G.spec = next; }
  return G.spec;
}
// le rival le plus proche : la flèche et la « caméra rival » le visent
function rivalPos(c = watched()) {
  let best = null, bd = 1e9;
  for (const o of G.cars) if (o !== c && !(o.dead > 0)) { const d = o.mesh.position.distanceToSquared(c.mesh.position); if (d < bd) { bd = d; best = o.mesh.position; } }
  return best;
}
function goal(z) {
  const team = z > 0 ? 0 : 1, side = Math.sign(z);
  if (G.drill && G.drill !== 'libre') {
    rumble(380, 1); if (!(defending() && team === 1)) explode(ball.p, team, side, SET.boom);
    if (G.drill === 'tuto') return tutoGoal(team);
    ballM.visible = false; return drillEnd(G.drill === 'arrets' || G.drill === 'cibles' ? false : team === 0);
  }
  G.score[team]++;
  const mine = G.touches.filter(t => t.c.team === team), last = mine[mine.length - 1], prev = [...mine].reverse().find(t => last && t.c !== last.c && last.t - t.t < 6);
  if (last) { award(last.c, 'but', 100); if (prev) { award(prev.c, 'passe', 50); if (prev.c.st.passe === 3) bonus(prev.c, 25, 'Meneur de jeu'); } if (G.t - (last.c.lastShot ?? -9) > 4) last.c.st.tir++; }
  const sc = last?.c;
  if (sc && (sc.human || sc.pid != null) && !G.drill) {
    const t = G.lastTouch;
    if (t?.c === sc) { if (t.air && t.y > 8) { sc.st.aerien++; medal(sc, goalWord() + ' aérien', 20); } if (t.flip) medal(sc, goalWord() + ' en retourné', 20); if (Math.abs(z - t.z) > AR.L * 1.25) medal(sc, goalWord() + ' de loin', 20); if (t.back) medal(sc, goalWord() + ' à l’envers', 10); }
    if (sc.st.but === 3) medal(sc, 'Tour du chapeau', 25);
    if (G.over === 'extra') medal(sc, goalWord() + ' en or', 25);
  }
  const kmh = Math.round(ball.v.length() * 1.152); // même unité d'affichage que le genre : 2300 = 83 km/h
  for (const c of G.cars) { const d = _a.copy(c.p).sub(ball.p), n = d.length(); if (n < 70 && c.dead <= 0) { c.v.addScaledVector(d.setY(d.y + 10).normalize(), (70 - n) * 0.75); c.jt = 0; c.grounded = false; } }
  netEv(['goal', team, G.cars.indexOf(sc), G.cars.indexOf(prev?.c), kmh, ball.p.x, ball.p.y, ball.p.z, ...G.score, NET.tick]);
  showGoal(team, sc, prev?.c, kmh);
  if (!G.drill) { say('but', team, G.scorer); say('encaisse', 1 - team); }
}
function showGoal(team, sc, helper, kmh) {
  const who = c => isYou(c) ? 'Toi' : c.name;
  tapeGoal(team, sc, kmh); rumble(380, 1); explode(_e.copy(ball.p).setY(Math.max(ball.p.y, 1.5)), team, Math.sign(ball.p.z), sc?.look?.boom);
  G.phase = 'goal'; G.wait = 1.8; G.hype = 1; G.scorer = sc || null; G.goalInfo = { goal: team, who: sc ? who(sc) : 'Contre son camp', kmh }; ballM.visible = false; W.drawAds(team);
  goalCard(team, sc, sc ? who(sc) : 'Contre son camp', helper ? `passe de ${isYou(helper) ? 'toi' : helper.name}` : '', kmh); SND.goal(); VOIX.goal(sc, helper, kmh);
  if (SET.anthems && sc) ANTHEM.play(sc.look?.anthem);
  hud(true);
}
// le but en grand : qui a marqué (et qui a servi), puis la vitesse du tir
function goalCard(team, sc, who, assist, kmh) {
  big(goalWord() + ' !');
  const card = el('div', 'gcard'), name = el('p', 'gwho'), speed = el('p', 'gspeed' + (!sc?.solo && team ? ' tb' : ''));
  card.style.setProperty('--c', sc?.solo?.css || TEAMS[team].css);
  name.append(el('b', '', who)); if (assist) name.append(el('small', '', assist)); if (sc?.look?.banner) bannerStyle(name, sc.look.banner);
  speed.append(el('b', '', kmh), el('small', '', ' km/h')); card.append(name, speed); $('big').append(card);
}
// avant le coup d'envoi : les deux camps, leurs joueurs et leurs voitures
function presentation(line) {
  const box = el('div', 'vs'), cols = el('div', 'vscols');
  const sides = AR.pit ? [G.cars.filter((c, k) => !(k & 1)), G.cars.filter((c, k) => k & 1)] : [0, 1].map(t => G.cars.filter(c => c.team === t));
  sides.forEach((players, t) => {
    const col = el('ul');
    if (!AR.pit) { col.style.setProperty('--c', TEAMS[t].css); col.append(el('li', 'vsteam', G.cup ? t ? cupName(G.cup.opp) : 'Ton équipe' : TEAMS[t].name)); }
    for (const c of players) {
      const li = el('li', c.human ? 'me' : ''), title = c.look.title ? titleText(c.look.title) : '';
      li.style.setProperty('--c', c.solo?.css || TEAMS[c.team].css);
      li.append(el('b', '', isYou(c) ? 'Toi' : c.name), el('small', '', [CHASSIS[c.type].name, title].filter(Boolean).join(' · '))); if (c.look.banner) bannerStyle(li, c.look.banner); col.append(li);
    }
    cols.append(col);
  });
  box.append(el('p', 'vsline', line), cols);
  if (!G.net) box.append(el('p', 'vshint', `${device === 'keys' ? 'Espace' : '✕'} pour passer`)); // en ligne, le compte à rebours est commun
  big(); $('big').className = 'pres'; $('big').append(box);
}
function explode(p, team, side, kind) {
  // l'éclair sur toute l'image reste bref et pâle : c'est l'explosion elle-même qui porte la couleur
  G.shake = 1; post.fc.copy(GLOW[team]).lerp(WHITE, 0.5); post.flash = calm ? 0 : 0.22; G.lamp = 1; W.netBlast(p); W.show.goal(side, team, clockT, calm);
  if (kind && kind !== 'eclats' && kind in BOOMS) return goalShow(kind, p, team, side);
  boom.fire(p, GLOWL[team], 1.7, side); fx.fireball(p, 2); fx.burst(p, 150, 55, GLOW[team], 1.2, 0.95, 0.08, 14); fx.burst(p, 100, 32, AMBER, 1, 0.85, 0.08, 18); fx.smoke(p, 30, 16, SMOKE, 1.8, 6, 0.45);
}
function demolish(v, by) {
  v.dead = TUNE.resp;
  if (by.team !== v.team) { award(by, 'demo', 20, by.human || by.pid != null ? 'Démolition' : ''); if (by.st.demo === 7) bonus(by, 25, 'Extermination'); }
  netEv(['demo', G.cars.indexOf(v), G.cars.indexOf(by), NET.tick]); showDemo(v, by);
}
function showDemo(v, by) {
  VOIX.demo(v, by); wreck.wreck(v, v.look?.paint ?? v.solo?.c ?? paintOf(v.look, v.team)); v.mesh.visible = false; boom.fire(v.p, GLOWL[v.team], 0.55); fx.fireball(v.p, 1.1); fx.burst(v.p, 60, 18, AMBER, 0.8, 0.5, 0.05); fx.smoke(v.p, 16, 6, SMOKE, 1.4, 2.6, 0.6); SND.puff(0.9, 1800, 0.7, 80, panOf(v.p)); SND.tone(110, 0.5, 'sine', 0.6, 30, 0, panOf(v.p));
  if (v.human) { quake(v, 0.8); rumble(260, 1, v); tell(v, `${by.name} te pulvérise`); }
  if (by.human) { quake(by, 0.8); rumble(140, 1, by); tell(by, `Tu pulvérises ${v.name}`); }
  if (!v.human && !by.human) toast(`${by.name} pulvérise ${v.name}`);
}

function humanInput(c) {
  // réponse linéaire, zone morte réglable, puis sensibilité (au sol ou en l'air)
  const P = c.pad || PAD, i = c.in, m = Math.hypot(P.x, P.y), k = m > SET.dz ? (m - SET.dz) / (1 - SET.dz) / m : 0, s = c.grounded ? SET.sens : SET.airSens;
  i.sx = clamp(P.x * k * s, -1, 1); i.sy = clamp(P.y * k * s, -1, 1); if (Math.abs(i.sx) < 0.04) i.sx = 0;
  i.thr = clamp(P.r2 - P.l2, -1, 1);
  if (SET.auto && !c.pad && device === 'touch' && !P.r2 && !P.l2 && m > 0.25) i.thr = P.y < -0.6 ? -1 : 1;
  i.jump = P.cross > 0.5; i.boost = P.circle > 0.5; i.slide = P.square > 0.5; i.roll = (P.r1 > 0.5) - (P.l1 > 0.5); i.use = P.l3 > 0.5;
}
const wrecked = [];
// tonneau : un tour complet sur l'axe, hors pirouette
function rollTrick(c, dt) { if (c.grounded) c.rollA = c.rolls = 0; else { if (c.spun >= 2 * Math.PI) c.rollA += c.w.dot(c.f) * dt; if (Math.abs(c.rollA) >= 2 * Math.PI) { c.rollA -= Math.sign(c.rollA) * 2 * Math.PI; medal(c, ++c.rolls > 1 ? `Tonneau ×${c.rolls}` : 'Tonneau', 0); } } }
const RECHARGE = { lent: 5, recharge: 10, rapide: 20 };
function boostRule(c, dt) { if (TUNE.boost === 'infini') c.boost = 100; else if (TUNE.boost === 'aucun') c.boost = 0; else if (RECHARGE[TUNE.boost] && !c.boosting && (!AR.pit || c.grounded)) c.boost = Math.min(100, c.boost + (AR.pit ? 14 : RECHARGE[TUNE.boost]) * dt); } // en éjection, la jauge ne remonte qu'au sol
function carEvents(c) {
  for (const e of c.ev) {
    if (c.human && G.tuto) G.tuto.ev[e] = true;
    if (c.human) { if (e === 'jump') SND.tone(180, 0.14, 'triangle', 0.3, 420); if (e === 'dodge') SND.puff(0.3, 2400, 0.3, 300); if (e === 'land') SND.tone(110, 0.08, 'sine', 0.35, 60); if (e === 'reset') { tell(c, 'Pirouette rechargée'); SND.tone(700, 0.15, 'sine', 0.25, 1100); } }
    if (e === 'bump') SND.crunch(hear(c.p), panOf(c.p)); if ((e === 'bump' || e === 'bumped') && c.human) { rumble(90, 0.8, c); quake(c, 0.35); }
    if (e === 'dodge') fx.burst(c.p, 10, 5, c.hue, 0.3, 0.25); if (e === 'land' && c.p.y < 2) fx.smoke(_d.copy(c.p).setY(0.3), 5, 3, DUST, 0.5, 1, 0.25);
  }
  c.ev.length = 0;
}
function takePads(c, show) {
  if (TUNE.boost === 'aucun') return;
  for (const p of PADS) if (p.t <= 0 && c.boost < 100 && c.p.y < 3 && (p.x - c.p.x) ** 2 + (p.z - c.p.z) ** 2 < (p.big ? 42 : 20)) { p.t = p.big ? 10 : 4; c.boost = Math.min(100, c.boost + (p.big ? 100 : 12)); if (!show) continue; fx.burst(_d.set(p.x, p.big ? 2.4 : 0.6, p.z), p.big ? 26 : 8, p.big ? 13 : 7, AMBER, 0.5, 0.4, 0.05, 8); if (c.human) SND.tone(p.big ? 520 : 760, 0.16, 'sine', 0.22, p.big ? 1300 : 1100); }
}
// le ballon a-t-il frappé un poteau ou la barre ? (à une rayon près de l'arête de la cage)
const onFrame = () => { if (!AR.GW) return false; const dz = Math.abs(Math.abs(ball.p.z) - AR.L), x = Math.abs(ball.p.x), r = ball.r + 0.5; return x < AR.GW + 1.2 && ball.p.y < AR.GH + 0.5 && Math.hypot(x - AR.GW, dz) < r || x < AR.GW && Math.hypot(ball.p.y - AR.GH, dz) < r; };
function bounceFx() { if (onFrame()) { SND.post(hear(ball.p), panOf(ball.p)); SND.ooh(1); VOIX.post(); } SND.bounce(ball.impact, ball.floor, hear(ball.p), panOf(ball.p)); if (W.wet && ball.floor && ball.impact > 3 && puddleAt(ball.p.x, ball.p.z) > 0.4) { fx.burst(_d.set(ball.p.x, 0.2, ball.p.z), Math.min(40, ball.impact * 2.5 | 0), 4 + ball.impact * 0.3, WATER, 0.55, 0.3, 0.06, 16, 1); SND.puff(0.32, 3600, 0.16 * hear(ball.p), 700, panOf(ball.p)); } if (!ball.floor && arenaDist(ball.p.x, ball.p.y, ball.p.z) < ball.r + 0.5) { const n = arenaNormal(ball.p, _n); W.glassU.hit.value.set(ball.p.x - n.x * ball.r, ball.p.y - n.y * ball.r, ball.p.z - n.z * ball.r, 0); } }
// ce que les modes spéciaux font entendre et annoncent ; chez l'invité, ces nouvelles viennent de l'hôte
function powerSound(id, near) {
  const T = (f, d, type, v, to, at) => SND.tone(f, d, type, v * near, to, at);
  if (id === 'aimant') T(300, 0.5, 'sine', 0.25, 900);
  else if (id === 'givre') { SND.puff(0.6, 6000, 0.3 * near, 1500); T(2200, 0.3, 'sine', 0.12, 1100); }
  else if (id === 'miel') T(160, 0.35, 'sine', 0.3, 70);
  else if (id === 'gelee') [0, 4, 7, 12].forEach((n, k) => T(523 * 2 ** (n / 12), 0.18, 'triangle', 0.16, 523 * 2 ** (n / 12), k * 0.06));
  else if (id === 'essaim') { T(210, 0.8, 'sawtooth', 0.09, 190); T(223, 0.8, 'sawtooth', 0.08, 204); }
  else if (id === 'criquet') { T(400, 0.16, 'square', 0.14, 1200); T(400, 0.16, 'square', 0.14, 1200, 0.18); }
  else if (id === 'rempart') { SND.puff(0.4, 500, 0.5 * near, 80); T(90, 0.4, 'square', 0.18, 60); }
  else if (id === 'mandibules') { T(130, 0.22, 'square', 0.28, 42); SND.puff(0.22, 1500, 0.55 * near, 140); }
  else if (id === 'corne') { T(320, 0.22, 'sawtooth', 0.2, 80); SND.puff(0.3, 700, 0.5 * near, 90); }
  else if (id === 'echange') { T(480, 0.22, 'sine', 0.22, 1400); T(1400, 0.22, 'sine', 0.22, 480, 0.1); }
  else if (id === 'trompe') { T(760, 0.34, 'sine', 0.24, 190); SND.puff(0.22, 900, 0.3 * near, 220); }
  else if (id === 'tourbillon') { SND.puff(1.3, 900, 0.55 * near, 160); T(105, 1.1, 'sawtooth', 0.07, 200); }
  else SND.puff(0.9, 3200, 0.55 * near, 200);
}
function modeFx(e) {
  const [type, a, b] = e, c = G.cars[a], near = hear(ball.p), mine = !!c && c.human;
  if (type === 'got') { if (mine) { SND.tone(660, 0.12, 'triangle', 0.25, 990); SND.tone(990, 0.16, 'triangle', 0.2, 1480, 0.1); tell(c, `Pouvoir : ${POWERS[b].name}`, 2200); } }
  else if (type === 'use') { if (!c) return; powerSound(POWERS[b].id, hear(c.p)); if (mine) rumble(60, 0.7, c); if (mine && c === me && counts()) TROPHY.power(POWERS[b].id, POWERS.length - 1); if (!mine || DUO.on) toast(`${c.name} : ${POWERS[b].name}`, 1400); }
  else if (type === 'nope') { if (mine) { SND.tone(220, 0.12, 'square', 0.12, 170); tell(c, 'Hors de portée pour le moment', 1100); } }
  else if (type === 'swarm') { if (c) SND.tone(180, 0.6, 'sawtooth', 0.1 * hear(c.p), 150); if (mine) { tell(c, 'Les abeilles sont sur toi !', 1600); quake(c, 0.3); } }
  else if (type === 'punch') { if (c && POWERS[b]) { BEAMS.length = Math.min(BEAMS.length, 1); BEAMS.push({ k: a, kind: b, life: 0.35 }); fx.burst(ball.p, 26, 14, c.hue, 0.5, 0.35, 0.06, 8); } }
  else if (type === 'corne') { if (c) { SND.crunch(hear(c.p) * 0.7); fx.burst(c.p, 24, 14, AMBER, 0.5, 0.4, 0.07, 10); if (mine) { tell(c, 'Coup de corne !', 1300); rumble(120, 1, c); quake(c, 0.45); } } }
  else if (type === 'swap') { const o = G.cars[b]; for (const e of [c, o]) if (e) { fx.burst(e.p, 30, 16, WIND, 0.6, 0.4, 0.06, 6); if (e.human) { quake(e, 0.25); if (e === o) tell(e, 'Vos places sont échangées !', 1500); } } }
  else if (type === 'stick') { SND.tone(140, 0.2, 'sine', 0.3 * near, 90); if (carrying() && c) { if (mine) tell(c, 'Tu portes le ballon !', 1100); if (!mine || DUO.on) toast(`${c.name} a le ballon`, 1100); } }
  else if (type === 'arm') { toast('Les aiguillons sortent !', 1100); SND.tone(520, 0.14, 'triangle', 0.16, 780); }
  else if (type === 'shot') { SND.puff(0.3, 1800, 0.4 * near, 300); SND.tone(420, 0.2, 'sawtooth', 0.12 * near, 160); if (mine) rumble(60, 0.6, c); }
  else if (type === 'steal') { SND.crunch(near); fx.burst(ball.p, 24, 12, AMBER, 0.5, 0.4, 0.07, 10); if (mine) { tell(c, 'Ballon arraché !', 1100); rumble(90, 0.9, c); } }
  else if (type === 'slip') { if (mine) tell(c, 'Le ballon t’échappe', 1100); }
  else if (type === 'release') SND.tone(260, 0.16, 'triangle', 0.25 * near, 520);
  else if (type === 'thaw') { SND.puff(0.35, 5200, 0.35 * near, 900); SND.tone(1800, 0.12, 'triangle', 0.14 * near, 600); }
  else if (type === 'wall') SND.bounce(30, false, near);
  else if (type === 'turn') { SND.puff(0.3, 1400, 0.3 * near, 200); SND.tone(520, 0.25, 'sawtooth', 0.1 * near, 260); }
  else if (type === 'charge') { if (c) { SND.puff(0.35, 1600, 0.45 * hear(c.p), 200); SND.tone(230, 0.25, 'sawtooth', 0.12 * hear(c.p), 90); fx.burst(c.p, 22, 12, c.hue, 0.5, 0.35, 0.06, 8); if (mine) { rumble(70, 0.7, c); quake(c, 0.25); } } }
  else if (type === 'crack' || type === 'drop') { const t = PLATE.list[a]; if (t) { const at = hear(_d.set(t.x, 0, t.z)); if (type === 'crack') SND.crunch(at * 0.3); else SND.puff(0.3, 500, 0.3 * at, 60); } }
  else if (type === 'ring') { toast('Le bord s’effrite !', 1400); SND.tone(150, 0.5, 'square', 0.12, 80); }
  else if (type === 'break') { SND.crunch(near * (0.6 + a * 0.3)); SND.puff(0.5, 700, 0.5 * near, 60); if (a > 1) { G.shake = Math.max(G.shake || 0, 0.35); SND.ooh(0.7); } }
}
function flushMode() {
  // un « hors de portée » de bot n'intéresse personne
  for (const e of MX.ev) { modeFx(e); if (e[0] !== 'nope' || G.cars[e[1]]?.pid != null) netEv(['mode', ...e]); }
  MX.ev.length = 0;
}
function tick(dt) {
  keep(); G.t += dt; flushMode();
  const live = G.phase === 'play';
  G.predT -= dt; if (G.predT <= 0) { if (live) predict(ball); G.predT = 0.08; afterTouch(); }
  for (const c of G.cars) {
    if (c.dead > 0) { c.dead -= dt; if (c.dead <= 0) { const s = Math.sign(homeZ(c)); c.reset(pick(AR.hoop ? [-60, -36, 36, 60] : [-84, -72, 72, 84]), s * (AR.hoop ? 96 : 144), s > 0 ? Math.PI : 0); c.boost = 33; c.mesh.visible = true; if (c.human) snapCam(c); } continue; }
    if (c.human) humanInput(c); else if (c.pid != null && netDrive(c)) { /* commandes d'un invité */ } else if (live) botThink(c, G.cars, ball, G.bots, dt, G.kick); else c.in = noInput();
    if (G.freeze && live) { if (G.hold > 0) { G.hold -= dt; c.in = noInput(); } else if (Math.abs(c.in.thr) > 0.1 || c.in.boost || c.in.jump) G.freeze = false; }
  }
  modePre(G.cars, ball, dt); if (live) modeGrant(G.cars, dt);
  if (me?.human && me.fast && !G.demo && !G.duo) TROPHY.unlock('vrombir');
  for (const c of G.cars) {
    if (c.dead > 0) continue;
    const flying = G.drill === 'libre' || G.drill === 'tuto' || !!course();
    c.step(dt, flying && c.human);
    if (c.human) rollTrick(c, dt);
    boostRule(c, dt);
    carEvents(c);
    if (live) takePads(c, true);
  }
  // resté sur le toit un moment : un rappel, puisque la voiture ne se relève pas toute seule
  if (live && me && !G.watch && me.dead <= 0 && me.stuck > 0 && me.u.y < -0.5) { G.roofT = (G.roofT || 0) + dt; if (G.roofT > 1.5) { toast(`${device === 'keys' ? 'Espace' : BUTTONS[SET.bind.jump].split(' ')[0]} pour te remettre sur les roues`, 3000); G.roofT = -8; } } else if (G.roofT > 0) G.roofT = 0;
  for (const p of PADS) if (p.t > 0) p.t -= dt;
  for (let a = 0; a < G.cars.length; a++) for (let b = a + 1; b < G.cars.length; b++) { const v = hitCars(G.cars[a], G.cars[b]); if (v && live) wrecked.push(v, v === G.cars[a] ? G.cars[b] : G.cars[a]); }
  while (wrecked.length) { const by = wrecked.pop(), v = wrecked.pop(); if (v.dead <= 0) demolish(v, by); }
  if (!live) return;
  if (course()) return gateStep(dt);
  if (AR.pit) return ejectTick(dt);
  // au tutoriel, le ballon peut être absent ou attendre, immobile, qu'on le touche
  if (!G.freeze && (!G.tuto || (G.tuto.ball && !G.tuto.frozen))) {
    if (G.toss) { G.toss = false; AR.mode === 'chercheur' ? seekToss(ball) : ball.v.y = TOSS; }
    MX.off = !!G.timed && !G.over && G.clock <= 0; // à zéro, le ballon chercheur redevient un ballon : il finira par toucher le sol
    modeBall(G.cars, ball, dt);
    if (ball.impact > 8) bounceFx();
  }
  // l'ordre s'inverse à chaque pas (le même chez l'hôte et les invités) : dans un duel au même instant, aucun camp n'est servi en premier
  const odd = (G.net ? NET.tick : (G.step = (G.step || 0) + 1)) & 1;
  for (let j = 0; j < G.cars.length; j++) { const k = odd ? G.cars.length - 1 - j : j; if (!modeHits(k)) continue; const c = G.cars[k], s = hitBall(c, ball); if (s > 0) { onTouch(c, s); modeTouch(G.cars, c, ball, s); } }
  if (G.drill === 'cibles') targetStep();
  if (ball.floor) G.juggle = null;
  if (scoredSide(ball)) return goal(ball.p.z);
  if (AR.zone) { const s = essaiSide(G.cars, ball); if (s) return goal(s * AR.L); }
  if (G.tuto) return tutoTick(dt);
  if (G.drill) {
    if (!G.freeze) G.t0 += dt;
    if (G.drill !== 'libre' && G.t0 > (defending() ? 4.5 : 9)) drillEnd(defending());
    return;
  }
  if (G.over === 'extra' || !G.timed) { if (!G.kick) G.clock += dt; return; }
  if (!G.kick) { const o = Math.ceil(G.clock); G.clock = Math.max(0, G.clock - dt); if (G.clock < 10 && Math.ceil(G.clock) !== o) SND.tone(660, 0.08, 'square', 0.1); }
  // à zéro, l'action continue jusqu'à ce que le ballon touche le sol
  if (G.clock <= 0 && ball.floor) {
    if (G.score[0] === G.score[1]) extra(); else finish();
  }
}
function extra() { G.over = 'extra'; G.clock = 0; kickoff(); netEv(['extra']); toast('Prolongation : le prochain but gagne', 3500); SND.extra(); VOIX.extra(); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const soloTable = () => `<table class="${G.cars.length > 6 ? 'many' : ''}"><thead><tr><th>Joueur</th><th>Manches</th><th>Éjections</th><th>Score</th></tr></thead><tbody>${standings().map(c => `<tr class="${c.human ? 'me' : ''}"><td><i style="background:${c.solo.css}"></i>${esc(c.name)}</td><td>${EJ.pts[G.cars.indexOf(c)] || 0}</td><td>${c.st.demo}</td><td>${c.st.pts}</td></tr>`).join('')}</tbody></table>`;
const table = () => AR.pit ? soloTable() : `<table class="${G.cars.length > 6 ? 'many' : ''}"><thead><tr><th>Joueur</th><th>Score</th><th>${goalWord()}s</th><th>Passes</th><th>Arrêts</th><th>Tirs</th></tr></thead><tbody>${[...G.cars].sort((a, b) => a.team - b.team || b.st.pts - a.st.pts).map(c => `<tr class="${c.human ? 'me' : ''}"><td><i style="background:${TEAMS[c.team].css}"></i>${esc(c.name)}${c.mvp ? ' <em class="mvp">MVP</em>' : ''}</td><td>${c.st.pts}</td><td>${c.st.but}</td><td>${c.st.passe}</td><td>${c.st.arret}</td><td>${c.st.tir}</td></tr>`).join('')}</tbody></table>`;
// podium : les vainqueurs devant la caméra, le meilleur au centre
function podium(team) {
  G.phase = 'end'; big(); $('feed').textContent = ''; showGates(false); tutoHide(); if (!G.duo) SND.final(); VOIX.end(team);
  $('again').textContent = G.cup ? G.cup.league ? 'Voir le classement' : 'Voir le tableau' : G.ranked ? 'Match suivant' : isGuest() ? 'En attente de l’hôte' : 'Rejouer'; $('again').disabled = !G.ranked && isGuest(); $('toRoom').hidden = !!G.ranked || !G.net || isGuest(); $('watch').hidden = !tapeReady();
  for (const c of G.cars) { c.mesh.visible = false; c.dead = 0; c.off.set(0, 0, 0); c.qoff.identity(); }
  if (AR.pit) PLATE.reset(); // le podium se pose sur un rayon entier
  G.win = AR.pit ? standings().slice(0, 3) : G.cars.filter(c => c.team === team).sort((a, b) => b.st.pts - a.st.pts); const spots = G.win.length === 2 ? [[-1.75, 0.45, 0.45], [2.05, -1.05, 0.1]] : G.win.length === 4 ? [[-1.7, 0.5, 0.4], [1.9, -0.7, 0.15], [-4.6, -4, 0.55], [4.9, -4.8, 0.05]] : [[0, 0, 0.3], [3.4, -3.8, 0.1], [-3.5, -3.8, 0.5]]; G.win.forEach((c, k) => { c.reset(...spots[k]); c.mesh.visible = true; }); ballM.visible = false; ball.p.set(0, ball.r, -40); ball.v.set(0, 0, 0); NET.bOff.set(0, 0, 0); camSnap = true;
}
function finish() {
  if (AR.pit && !G.drill) {
    for (const c of G.cars) c.mvp = false; const top = standings()[0]; top.mvp = true;
    netEv(['end', G.score, netStats(), G.cars.indexOf(top), [...EJ.pts]]); podium(); return endText();
  }
  const team = G.drill || G.score[0] > G.score[1] ? 0 : 1;
  if (!G.drill) { for (const c of G.cars) c.mvp = false; const best = G.cars.filter(c => c.team === team).sort((a, b) => b.st.pts - a.st.pts)[0]; if (best?.st.pts > 0) best.mvp = true; netEv(['end', G.score, netStats(), G.cars.findIndex(c => c.mvp)]); }
  podium(team);
  if (G.drill === 'tuto') {
    store.set('hint', { ...store.get('hint', {}), tuto: 1 }); TROPHY.unlock('larve');
    $('endT').textContent = G.ok > TUTO.length / 2 ? 'Tu sais jouer !' : 'Tutoriel terminé'; $('endP').textContent = `${G.ok} étape${G.ok > 1 ? 's' : ''} réussie${G.ok > 1 ? 's' : ''} sur ${TUTO.length}. Tu le retrouves dans Entraînement.`; $('endBody').textContent = ''; $('again').textContent = 'Premier match, bots faciles';
    return show('end');
  }
  if (G.drill === 'voltige' || G.drill === 'conduite') {
    const ground = G.drill === 'conduite', key = ground ? 'slalom' : 'rings', total = ground ? SLALOM.length : RINGS.length, full = G.ok >= total, t = Math.round(G.t0 * 10) / 10, best = full && (!PROF[key] || t < PROF[key]); if (full) TROPHY.unlock(ground ? 'conduite' : 'voltige'); if (best) { PROF[key] = t; store.set('prof', PROF); }
    $('endT').textContent = full ? `${fmt(t)} secondes` : `${G.ok} ${ground ? 'portes' : 'anneaux'} sur ${total}`; $('endP').textContent = full ? best ? `Nouveau record de ${ground ? 'conduite' : 'voltige'}.` : `Ton record : ${fmt(PROF[key])} secondes.` : ground ? 'Freine avant la porte, puis tiens □ dans les demi-tours pour pivoter sans perdre d’élan.' : 'En l’air, garde le nez vers l’anneau et dose le boost. Les tonneaux aident à se remettre à plat.'; $('endBody').textContent = '';
    return show('end');
  }
  if (G.drill) {
    const n = tries(), part = G.ok / n, id = G.drill === 'atelier' && G.last.packId; if (part >= 1 && (id || G.drill !== 'atelier')) TROPHY.unlock('sansfaute');
    const best = id ? packRecord(id, G.clean) : null; if (G.drill === 'atelier' && !id) atRecord(G.last.code, G.clean);
    $('endT').textContent = `${G.ok} sur ${n}`; $('endP').textContent = `${G.drill === 'atelier' ? G.last.packName : DRILLS[G.drill].name}. ${G.drill === 'atelier' ? `Du premier coup : ${G.clean} sur ${n}${id ? `, record ${best}` : ''}. ` : ''}${part >= 0.8 ? id ? 'Très solide, passe au niveau suivant.' : 'Très solide, monte la difficulté en match.' : part >= 0.4 ? 'Ça vient. Vise un point de contact plus propre.' : 'Prends ton temps : la trajectoire d’abord, la vitesse ensuite.'}`; $('endBody').textContent = '';
    return show('end');
  }
  endText(team);
}
// les points de la série, sous le chrono : une pastille par victoire à obtenir
function drawSeries() {
  const S = G.series, box = $('serie'); box.hidden = !S; if (!S) return;
  const dots = t => Array.from({ length: Math.ceil(S.n / 2) }, (_, i) => `<i class="${i < S.wins[t] ? t ? 'b' : 'a' : ''}"></i>`);
  box.innerHTML = dots(0).reverse().join('') + '<i class="sep"></i>' + dots(1).join(''); box.title = `Série au meilleur de ${S.n}`;
}
// à la fin d'un match de la série : qui mène, ou qui l'emporte ; le bouton propose la suite
function seriesEnd(team) {
  const S = G.series; if (!S) return '';
  S.wins[team]++; S.over = S.wins[team] >= Math.ceil(S.n / 2); drawSeries();
  if (!isGuest()) $('again').textContent = S.over ? 'Nouvelle série' : 'Match suivant';
  return S.over ? ` Série remportée par ${TEAMS[team].name}, ${S.wins[team]} à ${S.wins[1 - team]} !` : ` Série au meilleur de ${S.n} : ${TEAMS[0].name} ${S.wins[0]}, ${TEAMS[1].name} ${S.wins[1]}.`;
}
function endText(team) {
  if (G.duo) return duoEnd(team);
  if (G.watch) return watchEnd(team);
  const mine = me.team, win = AR.pit ? !!me.mvp : team === mine;
  $('endT').textContent = AR.pit ? win ? 'Victoire !' : `${standings()[0].name} gagne` : `${win ? 'Victoire' : 'Défaite'} ${G.score[mine]} à ${G.score[1 - mine]}`; $('endBody').innerHTML = table(); BILAN.render($('endBody')); if (win) SND.goal(); else SND.tone(300, 0.6, 'triangle', 0.25, 120);
  // le palmarès ne compte pas les parties aux règles spéciales
  let xp = '', res = null;
  const cup = G.cup ? (G.cup.league ? leagueRecord : cupRecord)(G.score[mine], G.score[1 - mine]) : null;
  if (G.cup || G.net || !special()) {
    PROF.m++; PROF.w += +win; for (const k of ['but', 'tir', 'passe', 'arret', 'demo']) PROF[k] += me.st[k];
    const faits = defisApply({ ...me.st, win, mvp: !!me.mvp, mode: AR.mode });
    xp = ' ' + gainXp(me, win, (cup?.prize || 0) + faits.length * DEFI_XP) + (faits.length ? ` Défi${faits.length > 1 ? 's' : ''} du jour réussi${faits.length > 1 ? 's' : ''} : ${faits.join(', ')}.` : ''); store.set('prof', PROF);
  }
  if (!cup && G.ranked) res = rankedEnd(G.ranked, win);
  const suite = seriesEnd(team);
  if (G.cup || G.net || !special()) {
    TROPHY.match({ win, mvp: !!me.mvp, st: me.st, conceded: AR.pit ? null : G.score[1 - mine], extra: G.over === 'extra', series: !!G.series?.over && G.series.wins[mine] > G.series.wins[1 - mine], champion: !G.net && !G.ranked && G.bots === 'champion', mode: AR.mode });
    TROPHY.sync(PROF, store.get('hint', {}), true);
    const r = G.ranked && classement()[G.ranked.pl]; if (r && r.m >= PLACEMENTS) TROPHY.rank(r.mmr);
  }
  remember({ mode: AR.mode, size: G.cars.length / 2, win, sc: AR.pit ? null : [G.score[mine], G.score[1 - mine]], kind: G.ranked ? 'classé' : G.cup ? G.cup.league ? 'championnat' : 'coupe' : G.net ? 'amis' : 'amical', pl: G.ranked?.pl, d: res?.d ?? null, st: [me.st.but, me.st.passe, me.st.arret, me.st.tir] });
  $('endP').textContent = (me.mvp && !AR.pit ? 'Meilleur joueur du match. ' : '') + (cup ? cup.text : res ? res.text : G.net ? 'Match entre amis : le rang ne change pas.' : 'Match amical : le rang se joue en Classé.') + suite + xp; show('end');
}
// match regardé : le résultat s'affiche sans rien changer au profil
function watchEnd(team) {
  if (scene.fog && VIEW.fog) [scene.fog.near, scene.fog.far] = VIEW.fog;
  $('endT').textContent = AR.pit ? `${standings()[0].name} gagne` : `${TEAMS[team].name} gagne ${G.score[team]} à ${G.score[1 - team]}`;
  $('endBody').innerHTML = table(); BILAN.render($('endBody'));
  $('endP').textContent = 'Match regardé : ton profil ne change pas.';
  show('end');
}
// les boutons du match regardé : la vue, et la voiture à suivre
const WATCH_CAMS = ['tele', 'suivi', 'voiture', 'haut'];
function watchCam() { VIEW.cam = WATCH_CAMS[(WATCH_CAMS.indexOf(VIEW.cam) + 1) % WATCH_CAMS.length]; camSnap = true; watchText(); }
function watchWho() {
  if (VIEW.cam !== 'voiture') VIEW.cam = 'voiture';
  else for (let k = 0; k < G.cars.length; k++) { VIEW.who = (VIEW.who + 1) % G.cars.length; if (!(G.cars[VIEW.who].dead > 0)) break; }
  camSnap = true; watchText();
}
function watchText() {
  $('wCam').textContent = 'Vue : ' + VIEW_CAMS[VIEW.cam];
  $('wWho').textContent = VIEW.cam === 'voiture' ? 'Pilote : ' + (G.cars[VIEW.who]?.name || '') : 'Suivre un pilote';
}
// huit rangs, chacun en trois paliers (I à III) de quatre divisions, comme sur console
const ROMAN = ['I', 'II', 'III', 'IV'];
const rank = e => {
  const t = clamp(Math.floor(e / 200), 0, 7);
  if (t === 7) return { name: RANKS[7], tier: RANKS[7], div: 0, pct: 100 };
  const p = Math.min(2, Math.floor((e - t * 200) / 67)), base = t * 200 + p * 67, step = (p < 2 ? 67 : 66) / 4, d = clamp(Math.floor((e - base) / step), 0, 3), tier = `${RANKS[t]} ${ROMAN[p]}`;
  return { name: `${tier} · Div. ${ROMAN[d]}`, tier, div: d + 1, pct: clamp((e - base - d * step) / step * 100, 0, 100) };
};

// ---------- ralenti ----------
function record() {
  G.rec.push({ b: _a.copy(ball.p).add(NET.bOff).toArray(), bq: ball.q.toArray(), c: G.cars.map(c => ({ p: _a.copy(c.p).add(c.off).toArray(), q: _q2.copy(c.qoff).multiply(c.q).toArray(), vf: c.v.dot(c.f), steer: c.steer, boost: c.boosting, air: !c.grounded, sonic: c.sonic, on: c.dead <= 0 })) });
  if (G.rec.length > 150) G.rec.shift();
}
function startReplay() {
  NET.votes.clear(); NET.skips = null;
  if (G.rec.length < 40) return afterGoal();
  G.phase = 'replay'; G.rt = Math.max(0, G.rec.length - 130); G.rend = 0; G.rside = Math.sign(G.rec[G.rec.length - 1].b[2]); G.rx = (Math.random() < 0.5 ? 1 : -1) * 62; G.rcam = Math.random() < 0.6 && G.scorer ? 1 : 0; ballM.visible = true; rb.clear(); fx.clear(); big(); camSnap = true; if (DUO.on) duoReplayStart();
}
function afterGoal() {
  if (isGuest()) return; // la suite vient de l'hôte
  if (G.drill) return drillNext();
  if (AR.pit) return Math.max(...EJ.pts) >= EJ.target ? finish() : kickoff();
  const out = G.timed && G.clock <= 0;
  if (G.over === 'extra' || (G.cap && Math.max(...G.score) >= G.cap) || (out && G.score[0] !== G.score[1])) return finish();
  if (out) return extra(); kickoff();
}
function replay(dt) {
  const n = G.rec.length - 1;
  if (DUO.on) { if (duoSkip()) return afterGoal(); }
  else if (PAD.cross && !G.skip) { if (!G.net) return afterGoal(); G.skip = true; netVote(); if (G.phase !== 'replay') return; }
  if (G.rend) { G.rend -= dt; if (G.rend <= 0) afterGoal(); return; }
  G.rt += dt * 30 * (G.rt > n - 26 ? 0.38 : 0.9);
  if (G.rt >= n) { G.rt = n; G.rend = 1; ballM.visible = false; explode(ballM.position, G.rside > 0 ? 0 : 1, G.rside, G.scorer?.look?.boom); SND.puff(1.2, 2200, 0.7); return; }
  if (G.rcam !== 2 && G.rt > n - 44) { G.rcam = 2; camSnap = true; }
  const i = Math.floor(G.rt), f = G.rt - i, a = G.rec[i], b = G.rec[i + 1];
  ballM.position.fromArray(a.b).lerp(_a.fromArray(b.b), f); ballM.quaternion.fromArray(a.bq).slerp(_q2.fromArray(b.bq), f);
  G.cars.forEach((c, k) => { const x = a.c[k], y = b.c[k]; c.mesh.visible = x.on; c.mesh.position.fromArray(x.p); if (y.on && x.on) c.mesh.position.lerp(_a.fromArray(y.p), f); c.mesh.quaternion.fromArray(x.q).slerp(_q2.fromArray(y.q), f); animCar(c.mesh, x, dt, G.rt / 30); carFx(c, k, x, dt); });
}

// ---------- effets liés aux voitures ----------
const eF = new V3(), eX = new V3(), eU = new V3(), eP = new V3();
// la surface sous les roues, et la couleur des traces qu'on y laisse
const SURFACES = { herbe: { skid: [0.035, 0.045, 0.02, 0.42] }, neige: { skid: [0.34, 0.43, 0.6, 0.5], track: [0.4, 0.5, 0.68, 0.42] }, sable: { skid: [0.24, 0.12, 0.04, 0.5], track: [0.27, 0.14, 0.05, 0.55] },
  eau: { skid: [0.015, 0.035, 0.03, 0.32] }, glace: { skid: [0.9, 0.95, 1, 0.34], track: [0.92, 0.96, 1, 0.16] }, bois: { skid: [0.045, 0.03, 0.02, 0.5] }, cire: { skid: [0.2, 0.13, 0.04, 0.4] },
  metal: { skid: [0.008, 0.01, 0.014, 0.45] }, fond: { skid: [0.14, 0.13, 0.08, 0.42], track: [0.16, 0.15, 0.09, 0.4] }, cendre: { skid: [0.006, 0.005, 0.004, 0.5], track: [0.01, 0.007, 0.006, 0.5] } };
function surfaceLook() {
  G.surf = W.grass ? STADES[W.stade].surf || (W.wet ? 'eau' : 'herbe') : AR.tiles || AR.pit ? 'cire' : AR.hoop ? 'bois' : 'glace';
  const S = SURFACES[G.surf];
  for (const [m, look] of [[skids, S.skid], [tracks, S.track || S.skid]]) { m.u.col.value.set(look[0], look[1], look[2]); m.u.al.value = look[3]; }
}
function carFx(c, k, s, dt) {
  const m = c.mesh, on = m.visible, { w, l, ox } = c.box, q = m.quaternion, p = m.position; eF.set(0, 0, 1).applyQuaternion(q); eX.set(1, 0, 0).applyQuaternion(q); eU.set(0, 1, 0).applyQuaternion(q);
  const back = l / 2 - ox + 0.45;
  if (on && s.boost) trailFx(c.look?.trail, s, dt, p, eF, back);
  const lit = c.flare; lit.visible = on && !!s.boost && p.y < 3.5 && (!AR.pit || p.y > 0 && PLATE.solidAt(p.x, p.z));
  if (lit.visible) { tintFlare(lit, c.look?.trail); lit.position.set(p.x - eF.x * (back + 0.7), 0.07, p.z - eF.z * (back + 0.7)); lit.scale.set(w + 1.6, 5.4, 1); lit.rotation.z = Math.atan2(eF.x, eF.z); lit.material.opacity = clamp(1 - p.y / 3.5, 0, 1) * (0.62 + Math.random() * 0.14); }
  for (const e of [1, -1]) {
    eP.copy(p).addScaledVector(eX, e * (w / 2 - 0.22)).addScaledVector(eU, 0.16 - REST).addScaledVector(eF, ox - l * 0.3); rb.col[k * 2 + (e > 0)].copy(c.hue).lerp(WHITE, 0.45); rb.add(k * 2 + (e > 0), eP, eX, 0.09, on && s.sonic ? 0.5 : 0, dt);
    const low = on && !s.air && !AR.pit && p.y < 1.4 && eP.y < 0.4, sp = Math.abs(s.vf);
    // dans la neige, le sable ou sur la glace, les roues laissent leurs ornières en roulant
    if (low && SURFACES[G.surf].track && sp > 1.5) tracks.mark(c.name + e, eP.x, eP.z, eX.x * (G.surf === 'glace' ? 0.07 : 0.2), eX.z * (G.surf === 'glace' ? 0.07 : 0.2), clockT);
    // et soulèvent une poudre qui dit la surface : neige, sable, ou un filet de gomme sur la pelouse
    if (low && G.surf === 'neige' && sp > 7 && Math.random() < dt * Math.min(30, sp)) fx.emit(eP.x, 0.15, eP.z, -eF.x * s.vf * 0.14 + rnd(1.6), 1.2 + Math.random() * 2.6, -eF.z * s.vf * 0.14 + rnd(1.6), SNOWC, 0.6, 0.25, 1.4, 0.5, 1, 7, 1.8);
    if (low && G.surf === 'sable' && sp > 7 && Math.random() < dt * Math.min(30, sp)) fx.emit(eP.x, 0.2, eP.z, -eF.x * s.vf * 0.12 + rnd(1.8), 0.8 + Math.random() * 2, -eF.z * s.vf * 0.12 + rnd(1.8), SAND, 1, 0.4, 2.6, 0.32, 1, 1.5, 2.2);
    // la cendre fume, le fond marin lâche des bulles, le métal jette des étincelles en dérapage
    if (low && G.surf === 'cendre' && sp > 7 && Math.random() < dt * Math.min(22, sp)) fx.emit(eP.x, 0.2, eP.z, -eF.x * s.vf * 0.11 + rnd(1.6), 0.8 + Math.random() * 2, -eF.z * s.vf * 0.11 + rnd(1.6), Math.random() < 0.08 ? SPARK : CENDRE, 0.9, 0.35, 2, 0.35, 1, 1, 2.2);
    if (low && G.surf === 'fond' && sp > 3 && Math.random() < dt * (4 + sp * 0.35)) fx.emit(eP.x, 0.3, eP.z, rnd(0.8), 1.2 + Math.random() * 2.4, rnd(0.8), BULLE, 1.1, 0.09, 0.16, 0.75, 0, -2.4, 1.6);
    if (low && G.surf === 'metal' && c.slip > 6 && sp > 14 && Math.random() < dt * 22) fx.emit(eP.x, 0.1, eP.z, -eF.x * 3 + rnd(4), 1 + Math.random() * 3, -eF.z * 3 + rnd(4), SPARK, 0.35, 0.09, 0.02, 1, 0, 14, 1);
    if (low && c.slip > 7 && G.surf === 'herbe' && sp > 14 && Math.random() < dt * 16) fx.emit(eP.x, 0.2, eP.z, rnd(1.4), 0.6 + Math.random() * 1.4, rnd(1.4), RUBBER, 0.8, 0.35, 2.2, 0.16, 1, -0.6, 1.8);
    if (low && c.slip > 4 && G.surf === 'glace' && Math.random() < dt * 30) fx.emit(eP.x, 0.1, eP.z, rnd(3), 1 + Math.random() * 3, rnd(3), SNOWC, 0.35, 0.14, 0.05, 0.9, 1, 16, 1);
    if (on && !s.air && !AR.pit && c.slip > 5 && p.y < 1.4 && eP.y < 0.4) { skids.mark(c.name + e, eP.x, eP.z, eX.x * 0.18, eX.z * 0.18, clockT); if (Math.random() < dt * 14) fx.emit(eP.x, 0.2, eP.z, rnd(2), 1 + Math.random() * 2, rnd(2), DUST, 0.6, 0.4, 1.6, 0.2, 1, 0, 2); if (W.grass && Math.random() < dt * 20) { const k = -Math.sign(c.v.dot(c.x)) * 5; fx.emit(eP.x, 0.12, eP.z, rnd(2) + eX.x * k, 3 + Math.random() * 4, rnd(2) + eX.z * k, DUST, 0.5, 0.13, 0.07, 1, 1, 20, 0.5); } }
  }
  if (on && !s.air && !AR.pit && s.vf > 45 && p.y < 1.4 && Math.random() < dt * 26) fx.emit(eP.x, 0.12, eP.z, rnd(2) - eF.x * 7, 3 + Math.random() * 4, rnd(2) - eF.z * 7, DUST, 0.45, 0.11, 0.06, 1, 1, 20, 0.5); // brins d'herbe arrachés
  // une roue qui traverse une flaque la fait jaillir de côté
  if (W.wet && on && !s.air && p.y < 1.4 && Math.abs(s.vf) > 6) for (const k of [1, -1]) {
    eP.copy(p).addScaledVector(eX, k * (w / 2 - 0.2)).addScaledVector(eF, ox - l * 0.4);
    if (puddleAt(eP.x, eP.z) < 0.45 || Math.random() > dt * Math.min(40, Math.abs(s.vf) * 1.6)) continue;
    const v = Math.abs(s.vf);
    for (let i = 0; i < 3; i++) fx.emit(eP.x, 0.12, eP.z, eX.x * k * (2.5 + rnd(1.5)) - eF.x * s.vf * 0.1 + rnd(1.2), 2.5 + Math.random() * Math.min(8, v * 0.22), eX.z * k * (2.5 + rnd(1.5)) - eF.z * s.vf * 0.1 + rnd(1.2), WATER, 0.55, 0.14, 0.55, 0.7, 1, 17, 1);
    if (c === me && clockT > (c.splashAt || 0)) { c.splashAt = clockT + 0.3; SND.puff(0.28, 4200, 0.07 + Math.min(0.09, v / 600), 900); }
  }
  // sous la pluie, les roues arrière soulèvent des gerbes d'eau
  if (W.wet && on && !s.air && p.y < 1.4 && Math.abs(s.vf) > 14 && Math.random() < dt * Math.min(46, Math.abs(s.vf))) { const k = Math.random() < 0.5 ? 1 : -1; eP.copy(p).addScaledVector(eX, k * (w / 2 - 0.2)).addScaledVector(eF, ox - l * 0.42); fx.emit(eP.x, 0.25, eP.z, -eF.x * s.vf * 0.18 + rnd(2), 3 + Math.random() * 5, -eF.z * s.vf * 0.18 + rnd(2), WATER, 0.42, 0.18, 0.9, 0.34, 1, 16, 1.4); }
}

// ---------- caméra ----------
const HERO = { g: null, yaw: 0.75, idle: 0 }, OFF = { x: 0, y: 0, tx: 0, ty: 0 };
function dropHero() { if (HERO.g) { scene.remove(HERO.g); freeCar(HERO.g); HERO.g = null; } }
function hero() { dropHero(); const g = HERO.g = carMesh(SET.car, HERO.team || 0, { ...myLook(), big: true }); g.position.set(0, REST, -CHASSIS[SET.car].ox); animCar(g, { vf: 0, steer: 0.55, boost: false, air: false }, 1, 0); scene.add(g); if (!HERO.b) HERO.b = blob(); }
window.onDrag = (dx, dy) => { if (G.viewing) viewDrag(dx, dy); else if (G.phase === 'menu') { HERO.yaw -= dx * 0.008; HERO.idle = 4; } };
// décale l'image pour que la voiture occupe la place laissée libre par le panneau
// Share et Options se placent de part et d'autre du score
const flank = () => { const w = $(AR.pit && !G.demo ? 'ffa' : 'score').getBoundingClientRect().width; if (w) document.documentElement.style.setProperty('--half', w / 2 + 'px'); };
function layout() {
  flank();
  const t = document.querySelector('h1'); t.style.fontSize = ''; if (t.offsetWidth && t.scrollWidth > t.clientWidth) t.style.fontSize = parseFloat(getComputedStyle(t).fontSize) * t.clientWidth / t.scrollWidth * 0.99 + 'px'; // le titre tient toujours sur une ligne
  // tenu droit : les sticks s'écartent quand ils tiennent sous les symboles
  const pad = $('pad'); if (!pad.hidden) pad.classList.toggle('sym', innerHeight > innerWidth && $('rstick').getBoundingClientRect().top > $('faces').getBoundingClientRect().bottom + 4);
  const p = document.querySelector('.screen:not([hidden]) .panel'), w = $('view').clientWidth, h = $('view').clientHeight; OFF.tx = OFF.ty = 0; if (!p) return;
  const r = p.getBoundingClientRect(); if (r.width > w * 0.8) OFF.ty = r.top > h * 0.18 ? (h - r.top) / 2 : 0; else OFF.tx = -r.right / 2;
}

// ---------- interface ----------
const HC = {};
const put = (id, v) => { if (HC[id] !== v) { HC[id] = v; $(id).textContent = v; } };
function hud(force) {
  if (force) for (const k in HC) delete HC[k];
  if (G.demo) return;
  const s = G.timed && !G.over ? Math.ceil(G.clock) : Math.floor(G.clock), clock = G.drill === 'libre' ? 'Libre' : G.drill === 'tuto' ? `${Math.min(G.n + 1, TUTO.length)}/${TUTO.length}` : course() ? `${Math.floor(G.t0)} s` : G.drill ? `${Math.min(G.n, tries())}/${tries()}` : (G.over ? '+' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), sc = !G.drill || G.drill === 'libre' ? G.score : G.drill === 'tuto' ? [G.ok, TUTO.length - G.n] : course() ? [G.ok, (G.drill === 'conduite' ? SLALOM : RINGS).length - G.ok] : [G.ok, G.n - G.ok - (G.phase === 'play' ? 1 : 0)]; // l'essai en cours n'est pas encore raté
  // en entraînement, le tableau compte des essais et non des équipes
  const tn = G.drill === 'tuto' ? ['Réussies', 'Restantes'] : course() ? [G.drill === 'conduite' ? 'Passées' : 'Passés', G.drill === 'conduite' ? 'Restantes' : 'Restants'] : G.drill && G.drill !== 'libre' ? ['Réussis', 'Ratés'] : G.cup ? ['Toi', CUP_TEAMS[G.cup.opp].short] : [TEAMS[0].name, TEAMS[1].name];
  if (HC.tn !== tn[0]) { HC.tn = tn[0]; document.querySelectorAll('#score .tn').forEach((e, k) => { e.textContent = tn[k]; }); flank(); }
  put('sA', sc[0]); put('sB', sc[1]); put('clock', clock); $('clock').classList.toggle('low', G.timed && !G.over && !G.drill && s <= 30);
  document.body.classList.toggle('replay', G.phase === 'replay');
  const gi = G.goalInfo;
  put('info', G.phase === 'replay' ? `${!gi ? 'Ralenti' : gi.who === 'Toi' ? 'Ton ' + goalWord().toLowerCase() : gi.who === 'Contre son camp' ? gi.who : goalWord() + ' de ' + gi.who}${gi ? ` · ${gi.kmh} km/h` : ''}${G.watch && device === 'touch' ? '' : ` · ${BUTTONS[SET.bind.jump].split(' ')[0]} pour passer`}${(G.net || DUO.on) && NET.skips ? ` (${NET.skips[0]}/${NET.skips[1]})` : ''}` : NET.stalled ? 'En attente de l’hôte…' : me?.dead > 0 && !G.watch ? AR.pit ? `Tu regardes ${watched().name} · ${BUTTONS[SET.bind.jump].split(' ')[0]} pour changer` : 'Retour en jeu…' : '');
  const key = AR.pit ? 'ej' + EJ.round : G.phase === 'goal' && gi ? 'but' : clock + sc; if (AR.pit) ffaHud(); if (HC.scr !== key) { HC.scr = key; W.drawScreen(AR.pit ? { ffa: `Manche ${EJ.round}` } : G.phase === 'goal' && gi ? gi : { score: sc, clock, names: G.cup && ['Toi', CUP_TEAMS[G.cup.opp].short], sub: G.drill ? G.drill === 'atelier' ? G.last.packName : DRILLS[G.drill].name : G.over ? 'Prolongation' : G.cup ? CUP_ROUNDS[G.cup.round] : W.stade === 'ruche' ? 'Stade La Ruche' : STADES[W.stade].name }); }
  powerHud();
  const free = G.drill === 'libre' || G.drill === 'tuto' || !!course() || TUNE.boost === 'infini', b = free ? 100 : Math.round(me.boost), shown = free ? '∞' : b; if (HC.bc !== SET.ballcam) { HC.bc = SET.ballcam; $('gauge').classList.toggle('bc', !!SET.ballcam); } if (HC.b !== shown) { HC.b = shown; $('gv').textContent = shown; $('gauge').style.setProperty('--p', b); }
  // flèche vers le ballon quand il est hors champ
  const aim = AR.pit ? rivalPos() : course() ? course()[G.n]?.position || ball.p : G.tuto ? tutoAim() : ball.p, v = _a.copy(aim || ball.p).project(cam), off = v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1, A = $('arrow'); A.hidden = !aim || !off || G.phase !== 'play';
  if (!A.hidden) { let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -y; } const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x /= m; y /= m; const w = $('view').clientWidth, h = $('view').clientHeight; A.style.transform = `translate(${w / 2 + x * w * 0.4}px,${h / 2 - y * h * 0.36}px) rotate(${Math.atan2(-y * h, x * w)}rad)`; }
}
function powerHud() {
  if (AR.pit) return chargeHud();
  if (carrying()) return stingHud();
  const on = powered() && !!me && !G.drill && G.phase !== 'end';
  const held_ = on && POWERS[me.pw], run = on && me.fxt > 0 ? POWERS[me.fx] : null, left = on ? Math.max(0, Math.ceil(held_ ? 0 : run ? me.fxt : me.pwt)) : 0;
  const key = on ? `${me.pw}.${me.fx}.${!!run}.${left}` : 'off';
  if (HC.pw === key) return; HC.pw = key;
  const box = $('power'), btn = document.querySelector('#pad .pw'); box.hidden = !on;
  if (!on) return;
  const kind = held_ || run, label = held_ ? held_.name : run ? `${run.name} · ${left} s` : `dans ${left} s`;
  box.classList.toggle('ready', !!held_); box.style.setProperty('--c', kind ? kind.color : '');
  box.querySelector('i').innerHTML = kind ? icon(kind.id) : left; box.querySelector('b').textContent = label;
  // si le joueur a mis une autre action sur ce bouton, on n'y touche pas
  if (btn.classList.contains('pwonly')) { btn.querySelector('svg').innerHTML = ICONS[kind?.id] || ''; btn.querySelector('small').textContent = held_ ? held_.name : `${left} s`; btn.classList.toggle('wait', !held_); }
}
let current = 'home', setFrom = 'home';
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.hidden = s.id !== id); current = id;
  if (id) document.body.dataset.ui = '1'; else { delete document.body.dataset.ui; document.activeElement?.blur?.(); } // un champ caché ne doit pas garder le clavier
  const live = !G.demo && G.phase !== 'end' && (!id || id === 'pause' || (id === 'settings' && setFrom === 'pause')); document.body.classList.toggle('paused', live && !!id); $('hud').hidden = !live; $('pad').hidden = !live || !!id || !!G.watch; document.body.classList.toggle('playing', live && !G.watch); document.body.classList.toggle('watching', live && !!G.watch);
  if (id) { window.padReset?.(); closeQuick(); $('board').hidden = true; }
  if (id === 'stats') drawStats(); if (id === 'ranked') drawRanked(); if (id === 'garage') drawGarage(); if (id === 'cup') drawCup(); if (id === 'league') drawLeague(); if (id === 'atelier') drawAtelier(); if (id === 'train') drawPacks(); if (id === 'home') { playSub(); $('learn').hidden = !!store.get('hint', {}).tuto || PROF.m > 2; const n = defisFaits(); document.querySelector('#home [data-to=stats]').replaceChildren('Profil ', el('em', '', `défis ${n}/3`)); } if (!id && G.tuto) tutoShow(); layout();
  if (id && device === 'gp') menuMain(menuItems())?.focus(); // à la manette, une fois l'écran dessiné
}
// l'écran ne s'éteint pas tant qu'on joue, même à la manette
let awake = null;
async function stayAwake(on) {
  try {
    if (!on) { await awake?.release(); awake = null; } else if (navigator.wakeLock && !document.hidden && (!awake || awake.released)) awake = await navigator.wakeLock.request('screen');
  } catch { /* refusé, batterie faible par exemple : sans gravité */ }
}
function goFullscreen() {
  if (device === 'touch' && !document.fullscreenElement) try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* plein écran refusé */ }
}
function launch(o) {
  stayAwake(true); SND.start(); SND.on = SET.sound; for (const c in PADSRC.touch) PADSRC.touch[c] = 0; held.clear(); keyState(); setup(o); show('');
  goFullscreen();
}
// quitter un match classé en cours le compte comme perdu (rankedForfeit ne fait rien sinon)
function menu() { rankedForfeit(); rankedStop(); if (NET.role || NET.peer) netLeave(); stayAwake(false); setup({ demo: true }); show('home'); }
// en réseau, le menu n'arrête pas le match
window.onOptions = () => { if (G.demo) return; if (G.viewing) return viewStop(); if (current === 'pause') { SND.start(); SND.on = SET.sound; G.paused = false; show(''); } else if (!current && G.phase !== 'end') { G.paused = !G.net; pauseBody(); show('pause'); } };
const pauseBody = () => {
  $('pauseT').textContent = G.net ? 'Menu' : 'Pause'; $('restart').hidden = G.net || !!G.ranked || !!G.cup;
  $('pauseBody').innerHTML = G.drill ? '' : AR.pit ? table() + (G.net ? '<p class="note">La manche continue pendant ce temps.</p>' : '') : (G.ranked ? '<p class="note">Match classé : le quitter compte comme une défaite.</p>' : G.cup ? `<p class="note">Match de ${G.cup.league ? 'championnat' : 'coupe'} : si tu le quittes, il restera à jouer.</p>` : '') + `<p class="pscore"><b class="ta">${G.cup ? 'Toi' : TEAMS[0].name} ${G.score[0]}</b><b class="tb">${G.score[1]} ${G.cup ? cupName(G.cup.opp) : TEAMS[1].name}</b><span>${$('clock').textContent}</span></p>` + table() + (G.net ? `<p class="note">Le match continue pendant ce temps.${isGuest() && NET.ping ? ` Temps de réponse : ${Math.round(NET.ping)} ms.` : ''}</p>` : '');
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.viewing) VIEW.play = false; else if (document.hidden && !G.demo && !current) window.onOptions();
  // en arrière-plan le son se tait ; au retour, l'écran reste de nouveau allumé
  if (document.hidden) { VOIX.hush(); SND.ctx?.suspend().catch(() => {}); } else { SND.ctx?.resume().catch(() => {}); if (!G.demo) stayAwake(true); }
});
// la manette se débranche (ou n'a plus de pile) en plein match : pause, comme sur console
addEventListener('gamepaddisconnected', () => {
  if (G.demo || G.viewing || G.watch || current || G.phase === 'end' || !(DUO.on || device === 'gp')) return;
  window.onOptions(); $('pauseT').textContent = 'Manette débranchée';
});
// iOS ne rend le son qu'à l'occasion d'un appui
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, () => { if (SND.ctx && SND.ctx.state !== 'running' && !document.hidden) SND.ctx.resume().catch(() => {}); }, true);

const seg = (key, label, opts, sw, val = SET[key], cls = '') => `<fieldset><legend>${label}</legend><div class="seg${sw ? ' sw' : ''}${cls ? ' ' + cls : ''}">${(Array.isArray(opts) ? opts : Object.entries(opts)).map(([v, n]) => `<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}" ${String(val) === v ? 'checked' : ''}><span${sw ? ` style="--c:${sw[v].c}"><em>${n}</em>` : `>${n}`}</span></label>`).join('')}</div></fieldset>`;
const names = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.name || v]));
const keys = L => '<dl>' + L.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? `. Clavier : ${c}` : ''}</dd></div>`).join('') + '</dl>';
const PLURAL = { facile: 'faciles', normal: 'normaux', expert: 'experts', champion: 'champions' };
// les stades se choisissent sur image ; « au hasard » en tire un autre à chaque match
const bannerPics = () => `<fieldset class="pics ban"><legend>Bannière</legend><div class="seg grid">${Object.entries(BANNERS).map(([v, b]) => `<label><input type="radio" name="banner" id="banner-${v}" value="${v}" ${SET.banner === v ? 'checked' : ''}><span><img alt="" width="192" height="48" src="${bannerURL(v)}">${b.name}</span></label>`).join('')}</div></fieldset>`;
const stadePics = (key, val) => `<fieldset class="pics stade"><legend>Stade · ${Object.keys(STADES).length}</legend><div class="seg grid">${Object.entries(STADE_CHOICES).map(([v, n]) => `<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}" ${val === v ? 'checked' : ''}><span>${STADES[v] ? `<img alt="" loading="lazy" width="192" height="108" src="stades/${v}.jpg">` : '<b>?</b>'}${n}</span></label>`).join('')}</div></fieldset>`;
const playSub = () => { const n = LEVELS[SET.level].name.toLowerCase(), t = SET.time === '0' ? 'sans limite de temps' : `${SET.time} minutes`; $('playSub').textContent = SET.mode === 'ejection' ? `Éjection : ${2 * SET.size} joueurs, bots ${PLURAL[n] || n}, ${SET.rounds} manche${SET.rounds > 1 ? 's' : ''} pour gagner` : `${SET.mode === 'foot' ? '' : MODES[SET.mode] + ' : '}${SET.size} contre ${SET.size}, bots ${PLURAL[n] || n}, ${t}${variantOf(SET) === 'classique' ? SET.goals !== '0' ? ', règles spéciales' : '' : variantOf(SET) ? ', ' + VARIANTS[variantOf(SET)][0].toLowerCase() : ', règles spéciales'}` + (FORM_MODES.includes(SET.mode) && SET.forme !== 'standard' ? `, terrain ${FORMES[SET.forme].name.toLowerCase()}` : '') + (SET.duo === 'non' ? '' : ', à deux'); };
const drawSetup = () => {
  const open = $('mut')?.open ? ' open' : '';
  const solo = SET.mode === 'ejection';
  $('setup').innerHTML = '<div class="mcol">' + seg('mode', 'Jeu', MODES, 0, SET.mode, 'grid') + `<p class="note" id="modeNote">${MODE_NOTES[SET.mode]}</p>` + (solo ? '' : seg('variant', 'Variante', variantList(SET.mode), 0, variantOf(SET), 'grid') + `<p class="note">${VARIANTS[variantOf(SET)]?.[1] || 'Réglages sur mesure, dans les options spéciales.'}</p>`) + '</div><div class="mcol">' + seg('size', solo ? 'Joueurs' : 'Format', solo ? { 1: '2', 2: '4', 3: '6', 4: '8' } : { 1: '1 v 1', 2: '2 v 2', 3: '3 v 3', 4: '4 v 4' }) + seg('level', 'Niveau des bots', names(LEVELS)) + seg('duo', 'Écran partagé', DUO_CHOICES) + (SET.duo === 'non' ? '' : seg('split', 'Découpage', DUO_SPLITS) + seg('car2', 'Voiture du joueur 2', names(CHASSIS), 0, SET.car2, 'grid') + '<p class="note">Joueur 1 : manette ou clavier. Joueur 2 : une manette, qui rejoint en appuyant sur un bouton. Ces parties ne comptent pas au palmarès.</p>') + (solo ? seg('rounds', 'Manches pour gagner', [['1', '1'], ['3', '3'], ['5', '5']]) : seg('time', 'Durée', [['2', '2 min'], ['3', '3 min'], ['5', '5 min'], ['10', '10 min'], ['20', '20 min'], ['0', 'Sans fin']]) + seg('series', 'Série', SERIES, 0, SET.series, 'grid')) + stadePics('stade', SET.stade) + `<p class="note">${STADES[SET.stade]?.note || 'Un stade différent à chaque match.'}</p>` + (FORM_MODES.includes(SET.mode) ? seg('forme', 'Terrain', names(FORMES), 0, SET.forme, 'grid') + (FORMES[SET.forme].note ? `<p class="note">${FORMES[SET.forme].note}</p>` : '') : '') + (STADES[SET.stade]?.sky ? '' : seg('mood', 'Ciel', SKIES)) +
    `<details id="mut"${open}><summary>Options spéciales</summary>${Object.entries(MUT).filter(([k]) => (k !== 'mSeek' || SET.mode === 'chercheur') && (k !== 'mType' || TYPED.includes(SET.mode)) && (k !== 'mRate' || SET.mode === 'pouvoirs' || SET.mRumble === 'oui')).map(([k, [label, opts]]) => seg(k, label, opts, 0, SET[k], opts.length > 4 ? 'grid' : '')).join('')}<button data-reset="rules">Règles standard</button></details></div>`;
};
drawSetup();
// le garage est rangé en onglets : sur un téléphone, tout reste à portée sans défiler sans fin
let GTAB = 'voiture';
const GTABS = { voiture: 'Voiture', couleurs: 'Couleurs', dessin: 'Dessin', roues: 'Roues', effets: 'Effets' };
const tab = (id, html) => `<div data-tab="${id}"${GTAB === id ? '' : ' hidden'}>${html}</div>`;
// des pastilles de couleur, avec le nom de la teinte choisie dans le titre
const swatches = (key, label, opts, shown = opts) => seg(key, `${label} <b data-of="${key}">${opts[SET[key]].name}</b>`, names(opts), shown);
// les jantes « assorties » et « secondaire » ont une pastille qui dit ce qu'elles font
const rimSwatches = () => ({ ...RIM_PAINTS, auto: { c: 'linear-gradient(135deg,#dfe3ea 50%,#2a2b30 50%)' }, secondaire: { c: ACCENTS[SET.accent].c } });
// des choix avec leur aperçu (dessins, jantes)
const pictures = (key, label, opts, kind) => `<fieldset class="pics ${kind}"><legend>${label} · ${Object.keys(opts).length}</legend><div class="seg grid">${Object.entries(opts).map(([v, n]) => `<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}" ${SET[key] === v ? 'checked' : ''}><span><img alt="" data-${kind}="${v}">${n}</span></label>`).join('')}</div></fieldset>`;

// six voitures préparées : celle qui est choisie suit chaque changement, les autres gardent la leur
const PRESET_TABLES = { car: CHASSIS, livery: LIVERY, accent: ACCENTS, paintA: PAINTS[0], paintB: PAINTS[1], rim: RIMS, rimPaint: RIM_PAINTS, finish: FINISH };
const PRESET_KEYS = [...Object.keys(PRESET_TABLES), 'trail', 'topper', 'boom', 'anthem', 'banner', 'glow', 'title'];
SET.presets = Array.from({ length: 6 }, (_, i) => SET.presets?.[i] || null);
if (!SET.presets[SET.preset]) SET.preset = '0';
const presetCar = i => CHASSIS[+SET.preset === i ? SET.car : SET.presets[i]?.car]?.name || 'libre';
const presetRow = () => `<fieldset class="presets"><legend>Preset</legend><div class="seg">${SET.presets.map((p, i) => `<label><input type="radio" name="preset" id="preset-${i}" value="${i}" ${+SET.preset === i ? 'checked' : ''}><span>${i + 1}<em>${presetCar(i)}</em></span></label>`).join('')}</div></fieldset>`;
function choosePreset(i) {
  SET.presets[SET.preset] = Object.fromEntries(PRESET_KEYS.map(k => [k, SET[k]])); SET.preset = i;
  // un preset encore libre part de la voiture que tu viens de préparer
  for (const [k, v] of Object.entries(SET.presets[i] || {})) if (PRESET_KEYS.includes(k) && typeof v === 'string' && (!PRESET_TABLES[k] || Object.hasOwn(PRESET_TABLES[k], v))) SET[k] = v;
  lockedOut(SET); store.set('set', SET); drawGarage(); hero(); $('preset-' + i)?.focus();
}
function drawGarage() {
  const lv = myLevel(), into = PROF.xp - (lv - 1) * XP_STEP;
  $('garageOpts').innerHTML = `<p class="level"><b>Niveau ${lv}</b><span>${into} / ${XP_STEP} XP</span></p><div class="bar"><i style="width:${Math.round(into / XP_STEP * 100)}%"></i></div>`
    + presetRow() + `<div class="gtabs">${seg('gtab', 'Rayon', GTABS, 0, GTAB, 'tabs')}</div>`
    + tab('voiture', carPicker())
    + tab('couleurs', swatches('paintA', 'Côté Grenat', PAINTS[0]) + swatches('paintB', 'Côté Citrine', PAINTS[1]) + swatches('accent', 'Secondaire', ACCENTS) + seg('finish', 'Peinture', FINISH, 0, SET.finish, 'grid'))
    + tab('dessin', pictures('livery', 'Dessin', LIVERY, 'deco'))
    + tab('roues', pictures('rim', 'Jantes', RIMS, 'rim') + swatches('rimPaint', 'Couleur des jantes', RIM_PAINTS, rimSwatches()))
    + tab('effets', seg('trail', 'Traînée de nitro', names(TRAILS), 0, SET.trail, 'grid') + seg('topper', 'Accessoire de toit', names(TOPPERS), 0, SET.topper, 'grid') + seg('boom', 'Explosion de but', names(BOOMS), 0, SET.boom, 'grid')
      + seg('anthem', 'Hymne de but', names(ANTHEMS), 0, SET.anthem, 'grid') + bannerPics()
      + seg('glow', 'Lueur de saison', names(GLOWS), 0, SET.glow, 'grid') + (earned().length ? seg('title', 'Titre', [['', 'Aucun'], ...earned().map(e => [`${e[1]}:${e[0]}`, titleText(`${e[1]}:${e[0]}`)])], 0, SET.title, 'grid') : '<p class="note">Lueurs et titres se gagnent en classé : dix victoires à un rang débloquent sa récompense.</p>'));
  for (const [key, , table] of UNLOCKS) for (const [id, it] of Object.entries(table)) if (it.lv > lv) { const e = $(`${key}-${id}`); e.disabled = true; e.nextElementSibling.innerHTML = `${it.name}<em>niveau ${it.lv}</em>`; }
  const top = bestEarned(); for (const [id, it] of Object.entries(GLOWS)) if (it.tier > top) { const e = $(`glow-${id}`); e.disabled = true; e.nextElementSibling.innerHTML = `${it.name}<em>en classé</em>`; }
  note();
  if (current === 'garage') requestAnimationFrame(paintThumbs);
}
// les voitures rangées par gabarit, chacune avec sa photo
const carPicker = () => `<fieldset class="cars"><legend>Voiture · ${Object.keys(CHASSIS).length} modèles</legend>${Object.entries(GABARITS).map(([gab, F]) => `<p class="gab"><b>${F.name}</b> ${F.note}</p><div class="seg grid">${Object.entries(CHASSIS).filter(([, c]) => c.gab === gab).map(([id, c]) => `<label><input type="radio" name="car" id="car-${id}" value="${id}" ${SET.car === id ? 'checked' : ''}><span><img alt="" data-car="${id}"${THUMBS[id] ? ` src="${THUMBS[id]}"` : ''}>${c.name}</span></label>`).join('')}</div>`).join('')}<p class="note" id="carNote"></p></fieldset>`;
// les aperçus du garage, rendus un par image affichée pour ne rien figer : voitures de trois quarts avant, jantes de
// face, dessins à plat
const THUMBS = {}, SHOT = {};
// un petit studio hors écran : rendu en double taille puis réduit, pour lisser les bords
function studio(name, w, h, fov, from, at, floor) {
  if (SHOT[name]) return SHOT[name];
  const S = { w, h, rt: new THREE.WebGLRenderTarget(w, h), sc: new THREE.Scene(), cam: new THREE.PerspectiveCamera(fov, w / h, 0.5, 60), px: new Uint8Array(w * h * 4) };
  S.rt.texture.encoding = THREE.sRGBEncoding; S.cam.position.set(...from); S.cam.lookAt(...at);
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.5); sun.position.set(4, 6, 3); S.sc.add(sun, new THREE.HemisphereLight(0xcfe0ff, 0x3a342c, 0.8));
  if (!floor) { const front = new THREE.DirectionalLight(0xffffff, 1.3); front.position.set(3, 1.5, 0.2); S.sc.add(front); }
  if (floor) { const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.scale.set(3.8, 5.4, 1); S.sc.add(shade); }
  [S.full, S.small] = [1, 2].map(k => Object.assign(document.createElement('canvas'), { width: w / k, height: h / k }));
  return SHOT[name] = S;
}
function snap(S, obj) {
  S.sc.add(obj); S.sc.environment = scene.environment;
  const back = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(S.rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(S.sc, S.cam); renderer.readRenderTargetPixels(S.rt, 0, 0, S.w, S.h, S.px);
  renderer.setRenderTarget(back); renderer.setClearColor(col, alpha); S.sc.remove(obj);
  // l'image lue est à l'envers : on la retourne, puis on la réduit de moitié
  const g = S.full.getContext('2d'), im = g.createImageData(S.w, S.h), line = S.w * 4;
  for (let y = 0; y < S.h; y++) im.data.set(S.px.subarray((S.h - 1 - y) * line, (S.h - y) * line), y * line);
  g.putImageData(im, 0, 0);
  const s = S.small.getContext('2d'); s.clearRect(0, 0, S.w / 2, S.h / 2); s.imageSmoothingQuality = 'high'; s.drawImage(S.full, 0, 0, S.w / 2, S.h / 2);
  return S.small.toDataURL();
}
function carThumb(id) {
  const S = studio('car', 360, 200, 24, [5, 2.9, 6.3], [0, 0.72, 0], true), hulls = new Set(Object.keys(HULLS)), body = !!BODY_CACHE[id];
  const car = carMesh(id, 0, { accent: 'ivoire', rim: 'cinq', finish: 'metal' }); car.position.set(0, REST, -CHASSIS[id].ox);
  const url = snap(S, car); freeCar(car); forgetCar(id, hulls, body);
  return url;
}
// la jante seule : mêmes matières que sur la voiture
function rimThumb(style) {
  const S = studio('rim', 160, 160, 24, [2.55, 0.2, 1.05], [0, 0, 0]), acc = lin(ACCENTS[SET.accent].c);
  const wheel = buildWheel(style, 0.5, 0.36).fuse('trim', { ...TONES, accent: [acc, 0.3, 0.35], ...rimTones(SET.rimPaint, SET.accent) }).fuse('lights', { ...LAMPS, neon: [acc.clone().multiplyScalar(3.2).addScalar(0.15), 0, 1] }).build(sharedMats(), false);
  const url = snap(S, wheel); wheel.traverse(o => o.geometry?.dispose());
  return url;
}
// le dessin à plat : un flanc, du milieu du capot au bas de caisse
function decoThumb(id) {
  const B = BODY_CACHE[SET.car] || (BODY_CACHE[SET.car] = buildBody(SET.car)), t = paintTex(B.shape, paintOf(SET, 0), id, SET.accent, false);
  const cv = SHOT.flat || (SHOT.flat = Object.assign(document.createElement('canvas'), { width: 150, height: 52 }));
  cv.getContext('2d').drawImage(t.image, 0, 256, 1024, 256, 0, 0, 150, 52); t.dispose();
  return cv.toDataURL();
}
// ce que montre une image dépend de la voiture et des couleurs : quand ça change, elle est refaite
const thumbKey = i => i.dataset.car || (i.dataset.rim ? ['rim', i.dataset.rim, SET.rimPaint, SET.accent].join() : ['deco', i.dataset.deco, SET.car, SET.paintA, SET.accent].join());
function paintThumbs() {
  if (current !== 'garage' || SHOT.busy) return;
  let img = null;
  // seul l'onglet affiché est dessiné ; une image déjà faite revient tout de suite
  for (const i of document.querySelectorAll('#garageOpts [data-tab]:not([hidden]) img:is([data-car], [data-rim], [data-deco])')) {
    const k = thumbKey(i); if (i.dataset.k === k) continue;
    if (THUMBS[k]) { i.src = THUMBS[k]; i.dataset.k = k; continue; }
    img = i; break;
  }
  if (!img) return;
  const k = thumbKey(img); img.src = THUMBS[k] = img.dataset.car ? carThumb(img.dataset.car) : img.dataset.rim ? rimThumb(img.dataset.rim) : decoThumb(img.dataset.deco); img.dataset.k = k;
  SHOT.busy = true; requestAnimationFrame(() => { SHOT.busy = false; paintThumbs(); });
}
// la voiture du menu vit : ses accessoires bougent, et au garage ses tuyères soufflent la traînée choisie
function heroLive(dt) {
  const g = HERO.g, open = current === 'garage', s = { vf: 0, vn: 0, steer: 0.55, boost: open, air: false };
  animCar(g, s, dt, clockT);
  if (open) { const { l, ox } = CHASSIS[SET.car]; trailFx(SET.trail, s, dt, eP.copy(g.position), eF.set(0, 0, 1), l / 2 - ox + 0.45, 9); }
}
// l'explosion choisie, en petit, derrière la voiture
function previewBoom() {
  showsClear(); const a = HERO.yaw, p = eP.set(-Math.sin(a) * 9, 3.4, -Math.cos(a) * 9);
  if (SET.boom === 'eclats') { boom.fire(p, GLOWL[0], 0.5, 0); fx.burst(p, 70, 20, GLOW[0], 1, 0.6, 0.06, 14); } else goalShow(SET.boom, p, 0, 0, 0.42);
}
$('drills').innerHTML = Object.entries(DRILLS).filter(([, d]) => !d.hidden).map(([k, d]) => `<button data-drill="${k}">${d.name}<small>${d.note}</small></button>`).join('');
$('helpKeys').innerHTML = '<p class="note">Disposition d’origine : les boutons se réassignent et se déplacent dans Réglages.</p>' + keys([['✕ Croix', 'Saut, deux fois pour un double saut ou une pirouette', 'Espace'], ['○ Rond', 'Boost, consomme la jauge', 'Maj'], ['□ Carré', 'Glisse au sol, tonneau en l’air avec le stick', 'Ctrl'], ['△ Triangle', 'Caméra ballon ou voiture', 'C'], ['R2 et L2', 'Accélérer, freiner et reculer', 'Z et S'], ['L1 et R1', 'Tonneau à gauche, à droite', 'A et E'], ['Stick gauche', 'Diriger ; en l’air, incliner le nez. Au doigt, pose le pouce n’importe où à gauche', 'ZQSD ou flèches'], ['Stick droit et R3', 'Regarder autour ; R3 regarde derrière (au doigt : tiens le stick sans le bouger)', 'souris, et V'], ['L3 ou bouton à l’écran', 'Pouvoirs : lance le pouvoir en main. Aiguillon et Essai : lance le ballon. Éjection : charge', 'F'], ['Croix directionnelle', 'Messages rapides : une direction pour le thème, une autre pour la phrase. En entraînement libre : ▲ lance le ballon, ◀ ▶ te fait une passe, ▼ le pose sur ton toit', '1 à 4'], ['Share', 'Maintenu : tableau des scores. En entraînement libre : nouveau ballon', 'Tab'], ['Options', 'Pause', 'Échap']]);
$('helpTech').innerHTML = keys([['Tonneau', 'En l’air, maintiens L1 ou R1, ou □ avec le stick. Avec ○ en même temps pour voler en vrille.'], ['Pirouette', '✕, puis une direction et ✕. Gagne de la vitesse et frappe plus fort.'], ['Aérien', '✕ en tirant le stick vers le bas, puis ○ pour voler vers le ballon.'], ['Aérien rapide', '✕ maintenu, ○, puis ✕ sans direction pour monter plus vite.'], ['Dribble', 'Laisse le ballon se poser sur ton toit et garde la même vitesse que lui.'], ['Flick', 'En dribble, ballon plutôt vers l’avant du toit : ✕, puis aussitôt une direction et ✕.'], ['Demi-tour salto', 'Stick bas, ✕ ✕, puis stick haut aussitôt et □ avec une direction pour te redresser.'], ['Atterrissage lancé', 'Petit saut, incline-toi, puis pirouette juste avant de toucher le sol.'], ['Pirouette rechargée', 'En l’air, touche le ballon avec les quatre roues.'], ['Retombé sur le toit', '✕ pour te retourner d’un bond, ou accélère : la voiture ne se relève pas toute seule.'], ['Double touche', 'Vise la vitre au-dessus du but, puis reprends le rebond.'], ['Pulvérisation', 'Percute un adversaire avec l’avant de ta voiture à pleine vitesse. Il revient 3 secondes plus tard.']]);
const fmt = v => String(v).replace('.', ',').replace('-', '−');
const range = (k, label, min, max, step) => `<label class="rg" for="${k}">${label} <output id="o-${k}">${fmt(SET[k])}</output></label><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" value="${SET[k]}">`;
const check = (k, label) => `<label class="chk"><input type="checkbox" id="${k}" ${SET[k] ? 'checked' : ''}>${label}</label>`;
const bindRow = a => `<label class="bind">${ACTIONS[a][0]}<select id="bind-${a}">${Object.entries(BUTTONS).map(([k, n]) => `<option value="${k}"${SET.bind[a] === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
const drawSettings = () => {
  $('settingsBody').innerHTML = '<h3>Caméra</h3><div class="row">' + Object.entries(PRESETS).map(([k, p]) => `<button data-preset="${k}" aria-pressed="false">${p[0]}</button>`).join('') + '</div>' + range('fov', 'Champ de vision', 60, 110, 1) + range('dist', 'Distance', 100, 400, 10) + range('height', 'Hauteur', 40, 200, 10) + range('angle', 'Angle', -15, 0, 1) + range('stiff', 'Rigidité', 0, 1, 0.05) + range('swivel', 'Vitesse de pivot (stick droit)', 1, 10, 0.5) + range('trans', 'Vitesse de transition', 1, 2, 0.1) + check('camHold', 'Caméra ballon seulement tant que △ est tenu') + check('invSwivel', 'Inverser le haut et le bas du stick droit') + check('shake', 'Tremblement de la caméra') +
    '<h3>Manette</h3>' + range('sens', 'Sensibilité au volant', 0.6, 2.5, 0.1) + range('airSens', 'Sensibilité en l’air', 0.6, 2.5, 0.1) + range('dz', 'Zone morte du stick', 0, 0.3, 0.01) + range('dzDodge', 'Zone morte de pirouette', 0.2, 0.9, 0.05) + range('btnSize', 'Taille des boutons tactiles, en %', 80, 130, 5) + range('btnOpa', 'Opacité des boutons tactiles, en %', 40, 100, 5) + '<button data-edit>Déplacer les boutons tactiles</button>' + check('rollKeys', 'Ajouter des boutons de tonneau près du pouce') + check('auto', 'Accélération automatique au tactile') + check('vib', 'Vibrations (téléphone Android, manette)') +
    '<h3>Boutons</h3><p class="note">Pour la manette et les boutons tactiles ; choisir un bouton déjà pris échange les deux. Le clavier garde ses touches.</p><div class="binds">' + Object.keys(ACTIONS).map(bindRow).join('') + '</div><button data-reset="bind">Boutons d’origine</button>' +
    '<h3>Affichage</h3>' + range('hudScale', 'Taille du score et de la jauge, en %', 80, 130, 5) + check('tags', 'Noms au-dessus des voitures') + check('chatOn', 'Messages rapides') +
    '<h3>Image et son</h3>' + seg('quality', 'Qualité de l’image', [['auto', 'Auto'], ...QUAL.map((q, k) => [String(k), q.name])]) + check('sound', 'Son') + check('anthems', 'Hymnes de but') + check('voice', 'Commentateur (voix française de l’appareil)') + range('vol', 'Volume général', 0, 100, 5) + range('volCar', 'Moteur et boost', 0, 100, 5) + range('volCrowd', 'Public', 0, 100, 5) + range('volMusic', 'Musique des menus', 0, 100, 5) + check('fps', 'Afficher les images par seconde (et le temps de réponse en ligne)') + '<button data-reset="cfg">Revenir aux réglages conseillés</button><button data-to="credits">Crédits</button>';
  markPreset();
};
const markPreset = () => { for (const [k, p] of Object.entries(PRESETS)) document.querySelector(`[data-preset=${k}]`)?.setAttribute('aria-pressed', CAMKEYS.every(c => SET[c] === (p[1][c] ?? CFG[c]))); };
drawSettings();
const padStyle = () => { const s = document.documentElement.style; s.setProperty('--ps', SET.btnSize / 100); s.setProperty('--po', SET.btnOpa / 100); $('pad').classList.toggle('noroll', !SET.rollKeys); document.body.classList.toggle('rolls', SET.rollKeys); };
padStyle();
// les petits textes des boutons tactiles suivent les réglages ; le bouton du saut reste visible au ralenti
function padLabels(bind = SET.bind) {
  const act = Object.fromEntries(Object.entries(bind).map(([a, k]) => [k, a]));
  for (const e of document.querySelectorAll('#pad [data-b]:not(.roll)')) { const a = act[e.dataset.b]; if (!a) continue; const s = e.querySelector('small'); if (s) s.textContent = ACTIONS[a][2]; e.classList.toggle('jump', a === 'jump'); if (e.classList.contains('pw')) e.classList.toggle('pwonly', a === 'item'); }
  delete HC.pw;
}
const hudSize = () => { document.documentElement.style.setProperty('--hud', SET.hudScale / 100); flank(); };
padLabels(); hudSize();
$('modelCredit').textContent = ASSETS.credit;
// après un choix : le nom de la teinte, la pastille « secondaire », le preset et les aperçus suivent
function garageSync(k, t) {
  const of = document.querySelector(`#garageOpts b[data-of="${k}"]`); if (of) of.textContent = t.nextElementSibling.textContent;
  if (k === 'accent') $('rimPaint-secondaire')?.nextElementSibling.style.setProperty('--c', ACCENTS[SET.accent].c);
  if (k === 'car') $('preset-' + SET.preset).nextElementSibling.querySelector('em').textContent = CHASSIS[SET.car].name;
  paintThumbs();
}
const note = () => { const c = CHASSIS[SET.car], n = v => v.toFixed(2).replace('.', ','), p = $('carNote'); p.textContent = `${c.note} Gabarit ${GABARITS[c.gab].name.toLowerCase()} : ${n(c.l)} × ${n(c.w)} × ${n(c.h)} m.`; $(`car-${SET.car}`)?.closest('.seg').after(p); }; drawGarage();
document.addEventListener('input', e => {
  const t = e.target, k = t.type === 'radio' ? t.name : t.id;
  if (k.startsWith('bind-')) { // le bouton choisi est échangé avec l'action qui l'occupait
    const a = k.slice(5), other = Object.keys(ACTIONS).find(q => SET.bind[q] === t.value); SET.bind = { ...SET.bind, [other]: SET.bind[a], [a]: t.value };
    store.set('set', SET); drawSettings(); padLabels(G.drill === 'tuto' ? DEFBIND : SET.bind); return $(k).focus();
  }
  if (k === 'variant') { Object.assign(SET, RULES, { goals: SET.goals }, VARIANTS[t.value][2]); store.set('set', SET); drawSetup(); playSub(); return $(`variant-${t.value}`)?.focus(); }
  if (k === 'gtab') { GTAB = t.value; for (const d of document.querySelectorAll('#garageOpts [data-tab]')) d.hidden = d.dataset.tab !== GTAB; return paintThumbs(); }
  if (k === 'preset') return choosePreset(t.value);
  if (!(k in SET)) return;
  SET[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; store.set('set', SET); if (t.type === 'range') $('o-' + k).textContent = fmt(t.value);
  if (k === 'btnSize' || k === 'btnOpa' || k === 'rollKeys') padStyle(); if (k === 'hudScale') hudSize(); if (k === 'vol') SND.volume(); if (k === 'chatOn' && !SET.chatOn) $('chat').textContent = ''; if (k === 'dzDodge') TUNE.dz = SET.dzDodge;
  if (k in RULES) { drawSetup(); $(`${k}-${t.value}`)?.focus(); } if (CAMKEYS.includes(k)) markPreset(); if (k === 'duo' || k === 'split' || k === 'car2') { drawSetup(); playSub(); $(`${k}-${t.value}`)?.focus(); } if (k === 'quality') pickQ(); if (k === 'sound') SND.on = SET.sound; if (k === 'anthem') { SND.start(); ANTHEM.play(SET.anthem, 0.05); } if (k === 'mood') setSky(); if (k === 'stade' || k === 'forme') { setup({ demo: true }); playSub(); drawSetup(); $(`${k}-${SET[k]}`)?.focus(); } if (k === 'mode') { setup({ demo: true }); playSub(); drawSetup(); $('mode-' + SET.mode)?.focus(); } if (PRESET_KEYS.includes(k)) { if (k === 'paintA' || k === 'paintB') HERO.team = +(k === 'paintB'); note(); hero(); garageSync(k, t); } if (k === 'boom') previewBoom();
});
function drawStats() {
  const d = classement(), pc = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) + ' %' : '0 %';
  const ranks = Object.entries(PLAYLISTS).map(([k, p]) => `<p>${badge(d[k])}<b>${p.name}</b><span>${rankName(d[k])}${d[k].m < PLACEMENTS ? '' : ` · ${d[k].mmr} points, record ${d[k].best}`}</span></p>`).join('');
  const records = [PROF.cups ? `Coupes de la Ruche : ${PROF.cups}.` : '', PROF.slalom ? `Conduite : ${fmt(PROF.slalom)} s.` : '', PROF.rings ? `Voltige : ${fmt(PROF.rings)} s.` : ''].join(' ').trim();
  const when = t => new Date(t).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  const past = history().slice(0, 12).map(h => `<p><time>${when(h.at)}</time><b class="${h.win ? 'w' : 'l'}">${h.win ? 'V' : 'D'}</b>${h.pl && PLAYLISTS[h.pl] ? `Classé ${PLAYLISTS[h.pl].name}` : `${MODES[h.mode] || 'Match'} · ${h.kind}`}${h.note ? ` (${h.note})` : ''}<span>${h.sc ? h.sc.join(' – ') : ''}${h.d != null ? ` · ${h.d < 0 ? '−' : '+'}${Math.abs(h.d)}` : ''}</span></p>`).join('');
  TROPHY.sync(PROF, store.get('hint', {}));
  $('statsBody').innerHTML = `${defisHtml()}<h3>Classé</h3><div class="ranks">${ranks}</div><div class="nums">${[[PROF.m, 'matchs'], [pc(PROF.w, PROF.m), 'victoires'], [PROF.but, 'buts'], [pc(PROF.but, PROF.tir), 'réussite au tir'], [PROF.passe, 'passes'], [PROF.arret, 'arrêts']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>${records ? `<p>${records}</p>` : ''}${TROPHY.html()}${past ? `<h3>Derniers matchs</h3><div class="hist">${past}</div>` : ''}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.drill) return launch({ drill: b.dataset.drill });
  if (b.dataset.pack) return launch(packLaunch(b.dataset.pack));
  if (b.dataset.queue) return rankedPlay(b.dataset.queue);
  if (b.dataset.cup) return cupAction(b.dataset.cup);
  if (b.dataset.league) return leagueAction(b.dataset.league);
  if (b.dataset.at) return atAction(b);
  if (b.dataset.preset) { const p = PRESETS[b.dataset.preset]; for (const k of CAMKEYS) SET[k] = p[1][k] ?? CFG[k]; store.set('set', SET); drawSettings(); document.querySelector(`[data-preset=${b.dataset.preset}]`).focus(); return; }
  if (b.dataset.reset) { Object.assign(SET, b.dataset.reset === 'cfg' ? CFG : b.dataset.reset === 'bind' ? { bind: { ...DEFBIND } } : RULES); store.set('set', SET); drawSetup(); drawSettings(); padStyle(); padLabels(G.drill === 'tuto' ? DEFBIND : SET.bind); if (!G.demo) TUNE.dz = SET.dzDodge; document.querySelector(`[data-reset=${b.dataset.reset}]`).focus(); return; }
  if (b.dataset.to) { if (b.dataset.to === 'settings' && current !== 'credits') setFrom = 'home'; return show(b.dataset.to); }
  ({ play: () => launch({ duo: SET.duo }), play2: () => launch({ duo: SET.duo }), spectate: () => launch({ watch: true }), wCam: watchCam, wWho: watchWho, bPause: () => window.onOptions(), bReset: () => drillNext(), bKeep: atKeep, resume: () => window.onOptions(), restart: () => launch({ ...G.last, keep: true, series: G.series }), searchStop: rankedCancel, watch: viewStart, again: () => { if (G.cup) { const to = G.cup.league ? 'league' : 'cup'; menu(); return show(to); } if (G.ranked) return rankedPlay(G.ranked.pl); if (G.net) return netStart(); if (G.drill !== 'tuto') return launch({ ...G.last, series: G.series && !G.series.over ? G.series : null }); SET.level = 'facile'; store.set('set', SET); drawSetup(); launch({}); }, coachSkip: () => tutoSkip(), quit: menu, endQuit: menu, pSettings: () => { setFrom = 'pause'; show('settings'); }, setBack: () => show(setFrom) })[b.id]?.();
});
// un deuxième doigt (l'autre pouce tient le stick) ne produit pas de clic : on l'écoute à part
$('coachSkip').addEventListener('pointerup', e => { if (!e.isPrimary) tutoSkip(); });
addEventListener('keydown', e => { if (e.code === 'KeyR' && G.drill === 'libre' && !current) drillNext(); });

// ---------- boucle ----------
const STEP = 1 / 120; let acc = 0, prev = performance.now(), clockT = 0, triPrev = 0, netDt = 0;
// la physique avance par pas fixes, l'écran à son propre rythme : on dessine entre l'avant-dernier pas et le dernier,
// sinon le mouvement saccade sur les écrans à 90 ou 120 images par seconde
function keep() { for (const c of G.cars) { c.pp.copy(c.p); c.pq.copy(c.q); } ball.pp.copy(ball.p); ball.pq.copy(ball.q); }
// un grand saut (engagement, retour en jeu) ne s'étale pas : on l'affiche d'un coup
function between(m, o, a) { if (o.pp.distanceToSquared(o.p) > 6) { m.position.copy(o.p); m.quaternion.copy(o.q); } else { m.position.lerpVectors(o.pp, o.p, a); m.quaternion.copy(o.pq).slerp(o.q, a); } }
// une image de ralenti tous les quatre pas : 30 par seconde, régulières
function recStep() { if (G.phase === 'play' && (G.recN = (G.recN | 0) + 1) % 4 === 0) { record(); if (!G.drill) tapeRecord(G.rec[G.rec.length - 1]); } }
function sync(dt) {
  const a = G.phase === 'count' ? 1 : clamp(acc / STEP, 0, 1);
  between(ballM, ball, a);
  if (G.net) netSmoothBall(dt);
  G.cars.forEach((c, k) => { between(c.mesh, c, a); if (G.net) netSmooth(c, dt); c.slip = Math.abs(c.v.dot(c.x)); const s = { vf: c.v.dot(c.f), vn: c.v.dot(c.u), steer: c.steer, boost: c.boosting && c.dead <= 0, air: !c.grounded, sonic: c.sonic }; animCar(c.mesh, s, dt, clockT); if (dt > 0) carFx(c, k, s, dt); });
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - prev) / 1000), dt = Math.min(0.05, real); prev = now; clockT += dt; watchPerf(real); showFps(real); // jamais de temps négatif
  netDt = Math.min(0.25, real); // en ligne, le match suit le temps réel même si l'image rame
  pollPads(); update(dt); renderer.setRenderTarget(null);
  if (duoSplit()) duoRender(dt); else { renderer.render(scene, cam); if (QUAL[PERF.lvl].post) post.run(); }
}
function play(dt) {
  if (duoWaiting() && G.phase !== 'replay') return sync(0); // à deux, la partie attend la manette qui manque
  if (G.net && G.phase !== 'end') netPlay(netDt || dt);
  else if (G.phase === 'replay') replay(dt);
  else if (G.phase === 'count') {
    if (G.intro > 0) { G.intro -= dt; const x = PAD.cross > 0.5 || DUO.on && DUO.views[1].pad.cross > 0.5; if (x && !G.held) G.intro = 0; G.held = x; if (G.intro <= 0) big(); }
    else { const a = Math.ceil(G.wait); G.wait -= dt; const b = Math.ceil(G.wait); if (b !== a) { if (b > 0) { big(b); SND.tone(440, 0.12, 'square', 0.12); } else { big('Partez !'); SND.tone(880, 0.3, 'square', 0.12); G.phase = 'play'; setTimeout(() => { if (G.phase === 'play') big(); }, 600); } } }
  } else if (G.viewing) viewStep(dt);
  else if (G.phase === 'end') {
    for (const c of G.win) { c.in = noInput(); if (c.jt > 1.2 && Math.random() < dt * 0.9) c.hop = 0.03; if (c.hop > 0) { c.hop -= dt; c.in.jump = true; } }
    acc += dt; while (acc >= STEP) { acc -= STEP; keep(); for (const c of G.win) { c.step(STEP, true); c.ev.length = 0; } }
    if (!calm && !G.drill && Math.random() < dt * 45) fx.emit(rnd(7), 8, rnd(5) - 1, rnd(1.5), -1, rnd(1.5), Math.random() < 0.3 ? WHITE : GLOW[G.win[0].team], 4, 0.16, 0.16, 1, 1, 2.2, 1.1);
  } else {
    acc += dt * TUNE.speed; let n = 0; const ph = G.phase; while (acc >= STEP && n++ < 8) { acc -= STEP; tick(STEP); recStep(); if (G.phase !== ph) break; } if (n >= 8) acc = 0;
    if (G.phase === 'goal' && ph === 'goal') { G.wait -= dt; if (G.wait <= 0) { if (G.drill || AR.pit) { big(); afterGoal(); } else startReplay(); } }
    if (G.phase === 'drill' && ph === 'drill') { G.wait -= dt; if (G.wait <= 0) { big(); drillNext(); } }
  }
  if (G.phase !== 'replay' && !G.viewing) sync(dt);
}
const eV = new V3(), before = {};
// ballon fantôme : il ne se montre qu'à chaque choc, par brefs éclairs, porté ou de tout près (son ombre reste)
const ghostV = new V3(); let ghostT = 0;
function ghost() {
  const m = ballM.children[0]; if (!m) return;
  if (ball.v.distanceTo(ghostV) > 9) ghostT = clockT; ghostV.copy(ball.v);
  m.visible = !TUNE.ghost || G.phase !== 'play' || clockT - ghostT < 0.3 || clockT % 2.5 < 0.15 || MX.carrier >= 0 || !!me && me.p.distanceToSquared(ball.p) < 100;
}
const hear = p => DUO.on ? duoHear(p) : 1 / (1 + cam.position.distanceTo(p) / 70);
// de quel côté vient un bruit, entre -1 (gauche) et 1 (droite) ; à deux sur le même écran, il reste au centre
const panR = new V3(), panD = new V3(), panOf = p => { if (DUO.on) return 0; panD.copy(p).sub(cam.position); return clamp(panD.dot(panR.set(1, 0, 0).applyQuaternion(cam.quaternion)) / (panD.length() + 6), -1, 1) * 0.85; };
// en regardant, on entend la voiture suivie
const ear = () => G.watch && me ? G.cars[VIEW.who] || me : me;
// le nitro d'un rival tout proche : de plus en plus fort quand il se rapproche, du côté où il est
function rivalRush() {
  const me = ear(); let best = null;
  if (me && G.phase === 'play' && !DUO.on) for (const c of G.cars) if (c !== me && c.mesh.visible && c.boosting) { const v = clamp(1 - c.mesh.position.distanceTo(me.mesh.position) / 45, 0, 1); if (v > (best?.v || 0)) best = { v, pan: panOf(c.mesh.position) }; }
  return best && { v: best.v * best.v, pan: best.pan };
}
// le moteur de la voiture la plus proche de la caméra : de son côté, avec l'effet Doppler (le son parcourt environ 1060 unités par seconde)
function nearEngine() {
  const me = ear(); if (!me || G.phase !== 'play' || DUO.on) return null;
  let best = null, d = 46;
  for (const c of G.cars) if (c !== me && c.mesh.visible) { const k = c.mesh.position.distanceTo(cam.position); if (k < d) { d = k; best = c; } }
  if (!best) return null;
  _a.copy(cam.position).sub(best.mesh.position).normalize(); const toward = _a.x * (best.v.x - me.v.x) + _a.y * (best.v.y - me.v.y) + _a.z * (best.v.z - me.v.z);
  return { type: best.type, speed: best.v.length(), v: (1 - d / 46) ** 2, pan: panOf(best.mesh.position), doppler: 1060 / (1060 - clamp(toward, -170, 170)) };
}
function buttons() {
  // ce qui ne sert pas à conduire : croix, Share, Options
  const hit = k => PAD[k] > 0.5 && !(before[k] > 0.5), playing = !current && !G.demo && G.phase !== 'end';
  if (PADSRC.touch.opt && !before.tOpt) window.onOptions();
  before.tOpt = PADSRC.touch.opt;
  if (G.watch && playing) { if (hit('tri')) watchCam(); if (hit('square')) watchWho(); }
  if (playing && !G.watch) { const d = DIRS.find(hit); if (d) { if (G.drill === 'libre') feedBall(d); else quick(d); } if (hit('share') && G.drill === 'libre') drillNext(); else if (hit('share')) shotRetry(); if (hit('l3') && G.drill === 'libre') atKeep(); if (hit('share') && device !== 'touch') tutoSkip(); }
  Q.forEach((q, k) => { if (q.cat && (current || performance.now() > q.until)) closeQuick(k); });
  if (DUO.on) duoButtons(playing);
  const board = playing && !G.drill && (PAD.share > 0.5 || DUO.on && DUO.views[1].pad.share > 0.5);
  if (board === $('board').hidden) { if (board) $('board').innerHTML = table(); $('board').hidden = !board; }
  if (playing && AR.pit && me?.dead > 0 && hit('cross')) { G.spec = nextSpec(G.spec); snapCam(me); }
  for (const k of [...DIRS, 'share', 'cross', 'l3', 'tri', 'square']) before[k] = PAD[k];
}
// les noms au-dessus des voitures, à la bonne taille pour la caméra qui regarde (pas le sien, sauf au podium)
function placeTags() { for (const c of G.cars) if (c.tag) { const t = c.tag, d = cam.position.distanceTo(c.mesh.position), s = clamp(d / 22, 0.6, 7) * (cam.aspect < 1 ? 1.35 : 1) * (G.phase === 'end' && cam.aspect < 1 ? 0.5 : 1); t.visible = SET.tags && c.mesh.visible && G.phase !== 'replay' && d > 9 && (c !== me || !!G.viewing || G.phase === 'end'); t.position.copy(c.mesh.position); t.position.y += 2 + s * 0.42; if (cam.position.distanceTo(t.position) < 8) t.visible = false; t.scale.set(3 * s, 0.75 * s * t.userData.tall, 1); } }
// voitures et ballon dans la cage : le filet se creuse, avec un froissement du bon côté
const netList = [];
function netTouches(dt) {
  netList.length = 0;
  for (const c of G.cars) if (c.mesh.visible) netList.push([c, c.mesh.position, c.box.l / 2]);
  if (ballM.visible) netList.push([ball, ballM.position, ball.r]);
  W.bend?.(clockT, netList);
  const hit = W.netStep(clockT, dt, netList);
  if (hit && G.phase !== 'menu') SND.net(hit.amp, hear(hit.p), panOf(hit.p));
}
// ombre et herbe suivent l'action
function followCam() { const f = _e.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); aimSun(W, eV.copy(cam.position).addScaledVector(f, 15).setY(0)); W.tuftU.focus.value.set(cam.position.x + f.x * 9, cam.position.z + f.z * 9); }
function update(dt) {
  buttons(); netWatch();
  if (G.tuto && !current && G.tuto.dev !== device) tutoShow();
  if (AR.pit) { const want = SET.camHold ? PAD.tri > 0.5 : PAD.tri > 0.5 && !triPrev ? !G.rivalCam : G.rivalCam; if (me && !current && want !== G.rivalCam) { G.rivalCam = want; if (!SET.camHold) tell(me, want ? 'Caméra rival' : 'Caméra voiture', 900); } }
  else if (SET.camHold && !G.tuto) { if (me && !current && !G.viewing && !G.watch) SET.ballcam = PAD.tri > 0.5; } // caméra ballon tant que le bouton est tenu
  else if (PAD.tri > 0.5 && !triPrev && me && !current && !G.viewing && !G.watch) { SET.ballcam = !SET.ballcam; store.set('set', SET); tell(me, SET.ballcam ? 'Caméra ballon' : 'Caméra voiture', 900); }
  triPrev = PAD.tri > 0.5;
  if (!PAD.cross) G.skip = false; else if (G.phase !== 'replay') G.skip = true; // ne pas passer le ralenti avec un appui déjà tenu
  if (!G.paused) {
    if (G.phase === 'menu') ballM.position.copy(ball.p); else play(dt);
    ghost();
    eV.crossVectors(ball.v, _b.set(0, 1, 0)); if (eV.lengthSq() > 1) eV.normalize(); rb.col[BALL_TRAIL].copy(WHITE); rb.add(BALL_TRAIL, ballM.position, eV, ball.r * 0.42, ballM.visible && ballM.children[0]?.visible && G.phase === 'play' && ball.v.lengthSq() > 2500 ? 0.22 : 0, dt);
    W.view?.update(dt, clockT, G.cars, ball, ballM, fx, cam, G.phase !== 'replay' && !G.demo);
    fx.step(dt); rb.flush(); boom.step(dt, cam); wreck.step(dt); showsStep(dt); if (G.phase === 'menu' && HERO.g) heroLive(dt); skids.u.now.value = tracks.u.now.value = clockT; W.glassU.hit.value.w += dt; W.weather?.update(clockT, cam.position, post.h); W.show.view(post.h); W.show.update(clockT, dt, ballM.position, calm, G.phase === 'play' && !G.paused, G.hype); W.stepPads(clockT, cam.position); W.ads.offset.x = clockT * 0.006;
    netTouches(dt); BILAN.sample(dt);
    const thunder = W.storm?.step(clockT, calm); if (thunder) SND.thunder(thunder.near);
  }
  const near = G.phase === 'menu' ? 0.08 : G.phase === 'end' ? 0.7 : Math.abs(ball.p.z) > AR.L - 55 ? 0.45 : 0.12; G.hype += (near - G.hype) * (1 - Math.exp(-(G.hype > near ? 0.7 : 2) * dt)); W.crowdU.hype.value = calm ? 0 : G.hype; W.crowdU.t.value = clockT; W.crowdU.flash.value = calm ? 0 : G.phase === 'end' ? 0.35 : G.lamp || 0;
  const bp = ballM.position; ringM.visible = ballB.visible = ballM.visible && Math.abs(bp.z) < AR.L + AR.GD && !(AR.tiles && (bp.y < 0 || TILES.openAt(bp.x, bp.z))); const gy = floorY(bp.x, bp.z); ringM.position.set(bp.x, gy + 0.05, bp.z); ballB.position.set(bp.x, gy + 0.03, bp.z); ballB.scale.setScalar(ball.r * (1.7 + bp.y * 0.025)); ballB.material.opacity = clamp(1.15 - bp.y / 45, 0.2, 1); ringM.material.opacity = clamp(bp.y / 12 - 0.35, 0, 0.75); W.glassU.ball.value.copy(bp); if (me && !G.demo && !G.watch) W.glassU.car.value.copy(me.mesh.position); else W.glassU.car.value.y = -99;
  for (const c of G.cars) { const m = c.mesh, y = m.position.y; c.blob.visible = m.visible && y < 14 && (!AR.pit || y > -0.5 && PLATE.solidAt(m.position.x, m.position.z)); eV.set(0, 0, 1).applyQuaternion(m.quaternion); c.blob.position.set(m.position.x + eV.x * c.box.ox, floorY(m.position.x, m.position.z) + 0.03, m.position.z + eV.z * c.box.ox); c.blob.scale.set(c.box.w + 1.1, c.box.l + 1.2, 1); c.blob.rotation.z = Math.atan2(eV.x, eV.z); c.blob.material.opacity = clamp(1 - y / 11, 0, 0.85); }
  if (HERO.b) { HERO.b.visible = !!HERO.g; HERO.b.position.set(0, 0.03, 0); HERO.b.scale.set(3.8, 5.2, 1); }
  if (!duoSplit()) { camera(dt); placeTags(); followCam(); }
  document.body.classList.toggle('split', duoSplit()); $('duo').hidden = !duoSplit();
  W.tuftU.time.value = calm ? 0 : clockT; W.turfU.tm.value = clockT;
  post.speed += ((me && !G.watch && G.phase === 'play' && !calm ? me.sonic ? 1 : me.boosting ? 0.45 : 0 : 0) - post.speed) * (1 - Math.exp(-5 * dt)); post.flash *= Math.exp(-5 * dt); G.lamp = (G.lamp || 0) * Math.exp(-1.2 * dt); for (const g of W.goals) g.lm.color.copy(g.base).multiplyScalar(1 + G.lamp * (1 + Math.sin(clockT * 26)) * 1.5);
  $('bReset').hidden = $('bKeep').hidden = G.drill !== 'libre';
  put('bShare', G.drill === 'libre' ? 'BALLON' : G.drill === 'atelier' ? 'REFAIRE' : 'SHARE');
  if (G.drill === 'voltige' && gates[G.n]) gates[G.n].scale.setScalar(1 + 0.035 * Math.sin(clockT * 6));
  VOIX.frame(); hud(); SND.frame(DUO.on ? duoEngine() : ear(), !G.demo && !G.paused && G.phase !== 'end', G.hype, rivalRush(), !!W.storm, nearEngine());
  MUSIC.frame(SND, G.demo && SET.sound && !document.hidden, SET.volMusic / 100);
}
// le navigateur n'autorise le son qu'après un premier geste : la musique du menu démarre alors
const wake = () => { if (G.demo && SET.sound && SET.volMusic > 0) SND.start(); };
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });
pickQ(); menu(); resize(); new ResizeObserver(resize).observe($('view')); netFromURL(); atFromURL();
document.fonts?.load('800 40px "Barlow Condensed"').then(() => { W.drawAds(); HC.scr = ''; if (G.demo) { W.drawScreen({}); hero(); } layout(); }).catch(() => {});
// si la page est mise à jour pendant un match, on retrouve le score et le chrono, en pause
function boot(d) {
  if (d?.last && Array.isArray(d.score)) { setup({ ...d.last, keep: true }); Object.assign(G, { score: d.score, clock: d.clock, over: d.over, n: d.n, ok: d.ok, paused: true }); G.cars.forEach((c, k) => Object.assign(c.st, d.st?.[k])); if (course()) showGates(true); hud(true); pauseBody(); show('pause'); }
  requestAnimationFrame(t => { prev = t; frame(t); $('load').remove(); });
}
const hot = window.claude?.hot; hot?.snapshot(() => G.demo || G.net || G.phase === 'end' ? {} : { last: G.last, score: G.score, clock: G.clock, over: G.over, n: G.n, ok: G.ok, st: G.cars.map(c => c.st) });
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
