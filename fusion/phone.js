// Fusion — le téléphone 📱, comme dans la vraie vie : bouton 📱 à droite de l'écran, ou touche O.
// Dix applis, toutes branchées sur le jeu :
//  🗺️ Plans : les lieux les plus proches par catégorie (essence, distributeur, banque, café, pharmacie, garage…) ;
//     un appui trace l'itinéraire sur la carte (GPS) ;
//  🚕 Taxi : un taxi t'emmène au repère GPS ou à un lieu ; prix au compteur (prise en charge + prix au kilomètre,
//     plus cher la nuit) payé à l'arrivée, le temps passe pendant le trajet. Pratique quand le permis est annulé ;
//  🛠️ Dépannage : panne d'essence ou voiture abîmée ? Le dépanneur arrive et arrange la voiture sur place ;
//  💬 Messages : avis de contravention des radars, paies, alertes météo, et les copains qui proposent des sorties ;
//  🏦 Banque : liquide, compte et dernières opérations ;
//  📰 Échos : le fil d'actualité de la ville, qui réagit à ce que tu fais (et à tes photos publiées) ;
//  📷 Photo : l'écran de jeu disparaît, tu cadres, tu prends la photo ; 🖼️ Galerie : enregistrer, publier, supprimer ;
//  🌦️ Météo (température, lever et coucher du soleil) et 🪪 Papiers (permis à points, tes véhicules, recherché).
// Rien ne tourne en continu : quelques vérifications par seconde, des sons très courts (jamais de souffle).
(function () {
  'use strict';
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const KEY = 'fw-phone', PKEY = 'fw-phone-photos', MAX_PHOTOS = 12;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const eco = () => window.__fwEco || null, om = () => window.__fwOmega || null, game = () => window.__game || null;
  const money = n => { const E = eco(); return E && E.money ? E.money(n) : Math.round(n) + ' $'; };
  const dec = (v, n) => (Math.round(v * Math.pow(10, n)) / Math.pow(10, n)).toFixed(n).replace('.', ',');
  const hm = h => { const m = Math.floor(((h % 24) + 24) % 24 * 60 + 1e-6) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  function toast(s) { const g = game(); try { if (g && g.map && g.map.showToast) g.map.showToast(s); } catch (e) { } }

  /* ------------------------------------------------ ce que le téléphone garde -------------------- */
  const S = Object.assign({ v: 1, day: 1, n: 0, msgs: [], posts: [], ops: [], recent: [] }, store.get(KEY, {}) || {});
  for (const k of ['msgs', 'posts', 'ops', 'recent']) if (!Array.isArray(S[k])) S[k] = [];
  if (!(S.day >= 1)) S.day = 1;
  if (!(S.start > 0)) { const d = new Date(); d.setHours(12, 0, 0, 0); S.start = d.getTime(); }
  let photos = store.get(PKEY, []); if (!Array.isArray(photos)) photos = [];
  const fullImg = new Map();                                  // photos en grand, le temps de la partie (pas de place pour tout garder)
  let dirty = false;
  function save() {
    dirty = false;
    if (!store.set(KEY, S)) { S.posts.forEach(p => { delete p.img; }); store.set(KEY, S); }
  }
  function savePhotos() {
    while (photos.length > MAX_PHOTOS) photos.shift();
    while (!store.set(PKEY, photos) && photos.length > 1) photos.shift();   // stockage plein : on oublie les plus anciennes
  }

  /* ------------------------------------------------ l'heure et les jours ------------------------- */
  function clock() {
    const O = om(); if (!O) return 12;
    if (typeof O.clock === 'number') return O.clock;
    const s = O.state; return s ? s.clock : 12;
  }
  let lastClock = null;
  function dayTick() {
    const c = clock();
    if (lastClock != null && c < lastClock - 6) { S.day++; dirty = true; }
    lastClock = c;
  }
  const isNight = () => { const c = clock(); return c >= 20 || c < 7; };
  function dateTxt(day) {
    try { return new Date(S.start + (day - 1) * 864e5).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return 'Jour ' + day; }
  }
  function when(d, h) { const dd = S.day - d; return dd <= 0 ? hm(h) : dd === 1 ? 'hier, ' + hm(h) : 'il y a ' + dd + ' jours'; }

  /* ------------------------------------------------ petits sons (courts) ------------------------- */
  let AC = null;
  function beep(kind) {
    try { if (localStorage.getItem('kit-sound') === 'off') return; } catch (e) { }
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const t0 = AC.currentTime, out = AC.createGain();
      out.gain.value = 0.05; out.connect(AC.destination);
      const tone = (f, a, d, type) => {
        const o = AC.createOscillator(), g = AC.createGain();
        o.type = type || 'sine'; o.frequency.value = f; o.connect(g); g.connect(out);
        g.gain.setValueAtTime(0, t0 + a); g.gain.linearRampToValueAtTime(1, t0 + a + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t0 + a + d);
        o.start(t0 + a); o.stop(t0 + a + d + 0.02);
      };
      if (kind === 'ding') { tone(1318.5, 0, 0.14); tone(1760, 0.12, 0.22); }
      else if (kind === 'shutter') { tone(2600, 0, 0.02, 'square'); tone(1100, 0.035, 0.05, 'square'); }
      else if (kind === 'tap') tone(1700, 0, 0.025);
      else if (kind === 'no') tone(240, 0, 0.16, 'triangle');
    } catch (e) { }
  }

  /* ------------------------------------------------ le joueur et les lieux ----------------------- */
  function me() {
    const D = window.__kitDbg, g = game();
    if (D && D.car && D.car.position) return D.car.position;
    return g && g.player ? g.player.position : null;
  }
  const inCar = () => { const D = window.__kitDbg; return !!(D && D.car) || !!(window.__fwEco && window.__fwEco.busRiding); };
  function distTxt(m) { return m < 1000 ? Math.round(m / 10) * 10 + ' m' : dec(m / 1000, 1) + ' km'; }
  function door(p) {
    const r = p.r, cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, o = 1.6;
    switch (p.door) {
      case 'e': return [r[2] + o, cz];
      case 'w': return [r[0] - o, cz];
      case 'n': return [cx, r[3] + o];
      case 's': return [cx, r[1] - o];
      default: return [cx, cz];
    }
  }
  const CATS = [
    { k: 'fuel', i: '⛽', n: 'Essence' }, { k: 'atm', i: '🏧', n: 'Distributeurs' }, { k: 'bank', i: '🏦', n: 'Banques' },
    { k: 'cafe', i: '☕', n: 'Cafés' }, { k: 'grocery', i: '🛒', n: 'Épiceries' }, { k: 'vend', i: '🥤', n: 'Boissons, snacks' }, { k: 'resto', i: '🍽️', n: 'Restaurants' }, { k: 'bakery', i: '🥐', n: 'Boulangeries' }, { k: 'pharmacy', i: '💊', n: 'Pharmacies' },
    { k: 'hospital', i: '🏥', n: 'Hôpitaux' }, { k: 'garage', i: '🔧', n: 'Garages' }, { k: 'lot', i: '🔑', n: 'Concessions' },
    { k: 'home', i: '🏠', n: 'Logement' }, { k: 'hotel', i: '🛏️', n: 'Hôtel' }, { k: 'school', i: '🚦', n: 'Auto-école' }, { k: 'taxi', i: '🚕', n: 'Taxis' }, { k: 'bus', i: '🚏', n: 'Arrêts de bus' },
    { k: 'guns', i: '🔫', n: 'Armureries' }, { k: 'casino', i: '🎰', n: 'Casino' }, { k: 'arcade', i: '🕹️', n: 'Salle d’arcade' }, { k: 'world', i: '🌍', n: 'Quartiers et jeux' },
  ];
  const ICON = Object.fromEntries(CATS.map(c => [c.k, c.i]));
  ICON.tuning = '🔧';
  const GARAGE = { name: 'Garage de la ville (réparation)', x: 36.5, z: 23 };
  function places(k) {
    const out = [], E = eco();
    if (k === 'world') {
      for (const w of window.FUSION_PLACES || []) out.push({ name: w.name, x: w.at[0], z: w.at[1], i: w.emoji, sub: w.sub });
      for (const g of window.FUSION_WORLDS || []) if (g.spot && g.id !== 'ville') out.push({ name: g.name, x: g.spot[0], z: g.spot[1] - 4, i: g.emoji, sub: g.sub });
      return out;
    }
    if (k === 'garage') out.push({ name: GARAGE.name, x: GARAGE.x, z: GARAGE.z, i: '🔧' });
    if (E) for (const p of E.places) {
      if (p.kind !== k && !(k === 'garage' && p.kind === 'tuning')) continue;
      const [x, z] = door(p);
      out.push({ id: p.id, name: p.name, x, z, i: p.icon || ICON[p.kind] || '📍' });
    }
    return out;
  }
  function nearest(k, n) {
    const p = me(); if (!p) return [];
    return places(k).map(q => Object.assign(q, { d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, b) => a.d - b.d).slice(0, n || 6);
  }
  function placeById(id) { const E = eco(), p = E && E.places.find(q => q.id === id); if (!p) return null; const [x, z] = door(p); return { id, name: p.name, x, z }; }
  function whereAmI() {
    const p = me(); if (!p) return '';
    let best = null, bd = 70;
    const E = eco();
    if (E) for (const q of E.places) { if (q.kind === 'atm' || q.kind === 'vend' || q.kind === 'bus') continue; const [x, z] = door(q), d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = q.name; } }
    if (best) return best;
    bd = 1e9;
    for (const w of window.FUSION_PLACES || []) { const d = Math.hypot(w.at[0] - p.x, w.at[1] - p.z); if (d < bd) { bd = d; best = w.name; } }
    return best || 'la ville';
  }
  function gps(x, z, name) {
    try { if (window.__fwMap && window.__fwMap.setWaypoint) window.__fwMap.setWaypoint({ x, z }); } catch (e) { }
    const p = me();
    toast('📍 Itinéraire : ' + name + (p ? ' (' + distTxt(Math.hypot(x - p.x, z - p.z)) + ')' : ''));
  }
  function nameAt(x, z) {
    let best = null, bd = 45;
    const E = eco();
    if (E) for (const q of E.places) { if (q.kind === 'atm' || q.kind === 'vend' || q.kind === 'bus') continue; const [qx, qz] = door(q), d = Math.hypot(qx - x, qz - z); if (d < bd) { bd = d; best = q.name; } }
    if (!best) for (const w of window.FUSION_PLACES || []) { const d = Math.hypot(w.at[0] - x, w.at[1] - z); if (d < 80 && d < bd + 35) { bd = d; best = w.name; } }
    return best;
  }
  function waypoint() { try { const w = window.__fwMap && window.__fwMap.waypoint; return w && isFinite(w.x) && isFinite(w.z) ? { x: w.x, z: w.z } : null; } catch (e) { return null; } }

  /* ------------------------------------------------ messages ------------------------------------- */
  const WHO = {
    amendes: { n: 'Agence des amendes', av: '🏛️', c: '#455a64' }, banque: { n: 'Ta banque', av: '🏦', c: '#1565c0' },
    meteo: { n: 'Météo-Ville', av: '🌦️', c: '#0277bd' }, taxi: { n: 'Taxis de l’Avenue', av: '🚕', c: '#f9a825' },
    depannage: { n: 'Dépannage 24/7', av: '🛠️', c: '#ef6c00' }, police: { n: 'Police', av: '👮', c: '#283593' },
    autoecole: { n: 'Auto-école de l’Avenue', av: '🚦', c: '#0d47a1' }, residence: { n: 'Résidence Les Palmiers', av: '🏠', c: '#00897b' },
    marco: { n: 'Marco · Atelier CHROME', av: '🔧', c: '#ff8f00' },
    lea: { n: 'Léa', av: '👩', c: '#ad1457' }, sam: { n: 'Sam', av: '🧑', c: '#2e7d32' }, noah: { n: 'Noah', av: '👦', c: '#6a1b9a' }, ines: { n: 'Inès', av: '👧', c: '#00838f' },
  };
  const FRIENDS = ['lea', 'sam', 'noah', 'ines'];
  function msg(from, text, at, quiet) {
    const m = { id: ++S.n, from, text: String(text), d: S.day, h: clock(), read: false };
    if (at) { m.at = [Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10]; m.place = at[2] || ''; }
    S.msgs.push(m);
    if (S.msgs.length > 90) S.msgs.splice(0, S.msgs.length - 90);
    dirty = true; badge();
    if (!quiet) beep('ding');
    if (isOpen && (app === 'messages' || app === 'home')) render();
    return m;
  }
  const unread = () => S.msgs.reduce((n, m) => n + (m.read ? 0 : 1), 0);
  // les copains proposent des sorties (avec l'endroit : « Y aller » ou « Taxi »)
  const OUTINGS = [
    { w: 'sam', t: 'Match de foot au stade de la ville, tu viens ? ⚽ (entre dans le carré jaune)', at: [-18.5, -146], p: 'Stade de la ville' },
    { w: 'lea', t: 'On se retrouve au Grand Café ? Je t’offre un croissant ☕🥐', id: 'cafe-avenue' },
    { w: 'noah', t: 'Viens tirer au Stand de tir Omega, je parie que je fais mieux que toi 🎯', at: [649, 100], p: 'Stand de tir Omega' },
    { w: 'ines', t: 'La plage de Palmera est trop belle au coucher du soleil 🌅 Viens !', at: [1125, -100], p: 'Plage de Palmera', when: h => h >= 16 && h < 21 },
    { w: 'sam', t: 'Je te défie dans l’octogone de l’île des Jeux 🥊', at: [700, 108], p: 'Octogone' },
    { w: 'lea', t: 'Le showroom a reçu des motos de fou 🏍️ On va voir ?', kind: 'lot' },
    { w: 'noah', t: 'Balade sur le pont de Palm Key ? Respecte les 80, il y a un radar 📸', at: [190, -147], p: 'Pont de Palm Key' },
    { w: 'ines', t: 'Je suis à Londres, au Square Mile 🏛️ Il y a plein de choses à voir', at: [0, 601], p: 'Square Mile' },
    { w: 'sam', t: 'L’Atlas du corps humain sur l’île des Jeux, trop bien pour réviser 🫀', at: [775, 100], p: 'Atlas du corps humain' },
    { w: 'lea', t: 'Petit-déj à la supérette 24/7 ? J’ai trop faim 🥐', id: 'epicerie-avenue', when: h => h >= 6 && h < 11 },
    { w: 'noah', t: 'On fait un tour à Port Ardent ? Il y a des missions là-bas ⚓', at: [-690, 0], p: 'Port Ardent' },
    { w: 'ines', t: 'Il pleut… on se réchauffe au Café du Parc ? ☔☕', id: 'cafe-parc', rain: true },
    { w: 'sam', t: 'Ce soir, foot au grand stade de l’île des Jeux 🏆 Tu joues avec nous ?', at: [615, 192], p: 'Grand stade', when: h => h >= 17 },
    { w: 'lea', t: 'Néo Cité la nuit, c’est magnifique 🌃 On y va ?', at: [0, -345], p: 'Néo Cité', when: h => h >= 20 || h < 2 },
  ];
  function raining() { const O = om(); try { return O && O.weather === 'rain'; } catch (e) { return false; } }
  function friendNow(force) {
    const h = clock(), rain = raining();
    let list = OUTINGS.map((o, i) => [o, i]).filter(([o, i]) => (force || S.recent.indexOf(i) < 0) && (!o.when || o.when(h)) && (!o.rain || rain));
    if (!list.length) list = OUTINGS.map((o, i) => [o, i]).filter(([o]) => !o.when && !o.rain);
    const [o, i] = pick(list);
    let at = o.at ? [o.at[0], o.at[1], o.p] : null;
    if (o.id) { const q = placeById(o.id); if (q) at = [q.x, q.z, q.name]; }
    if (o.kind) { const q = nearest(o.kind, 1)[0]; if (q) at = [q.x, q.z, q.name]; }
    S.recent.push(i); if (S.recent.length > 6) S.recent.shift();
    const m = msg(o.w, o.t, at);
    toast('💬 ' + WHO[o.w].n + ' : ' + o.t);
    return m;
  }

  /* ------------------------------------------------ Échos : le fil d'actualité de la ville ------- */
  const USERS = [['@luna.ville', '👩‍🦰'], ['@karim_93', '🧔'], ['@julie.b', '👱‍♀️'], ['@max.drive', '🏎️'], ['@sarah.palm', '🌴'], ['@tom_le_vrai', '😎'],
    ['@nina.photo', '📸'], ['@yanis.foot', '⚽'], ['@chef.burger', '🍔'], ['@mamie.josette', '👵'], ['@leo.skate', '🛹'], ['@clara.run', '🏃‍♀️']];
  const NEWS = ['@actu.ville', '📰'], TRAFIC = ['@info.trafic', '🚦'], METEO = ['@meteo.ville', '🌦️'];
  const AMBIENT = [
    { t: 'Le café du matin sur l’avenue, rien de mieux ☕', when: h => h >= 6 && h < 11 },
    { t: 'Footing le long de la plage, 8 km ce matin 🏃‍♀️💪', when: h => h >= 6 && h < 10, u: '@clara.run' },
    { t: 'Bouchons sur l’avenue, prévoyez 10 minutes de plus 🚗🚗🚗', when: h => (h >= 8 && h < 9.5) || (h >= 17.5 && h < 19), u: TRAFIC },
    { t: 'Coucher de soleil sur Palm Key 🌅 la ville est trop belle', when: h => h >= 18.5 && h < 20.5, u: '@sarah.palm' },
    { t: 'La ville la nuit ✨ les néons de Néo Cité 🌃', when: h => h >= 21 || h < 4, u: '@nina.photo' },
    { t: 'Qui est encore réveillé ? 🌙', when: h => h >= 0 && h < 4 },
    { t: 'Midi : burger maison au Diner du Sud 🍔🍟', when: h => h >= 11.5 && h < 14, u: '@chef.burger' },
    { t: 'Match ce soir au stade, on va les battre ⚽🔥', when: h => h >= 15 && h < 21, u: '@yanis.foot' },
    { t: 'Rappel : 50 km/h en ville, 80 sur les ponts. Les radars ne pardonnent pas 📸', u: TRAFIC },
    { t: 'Quelqu’un a vu passer un hélicoptère au-dessus de l’hôpital ? 🚁' },
    { t: 'Les requins sont de sortie au large, restez près du bord 🦈', u: NEWS },
    { t: 'Nouvelle collection au magasin de vêtements, j’adore 👕' },
    { t: 'Premier saut en parachute près de l’aéroport, incroyable 🪂' },
    { t: 'Mon petit-fils a eu son permis du premier coup 🥹🚗', u: '@mamie.josette' },
    { t: 'Session skate près du port, venez ! 🛹', u: '@leo.skate' },
    { t: 'Le plein à la station ÉNERGIA, le gazole a encore augmenté ⛽😤' },
    { t: 'Concert improvisé sur l’avenue, quelle ambiance 🎸' },
    { t: 'Grosse averse sur la ville ☔ restez au sec', rain: true, u: METEO },
    { t: 'Ciel bleu toute la journée ☀️ profitez-en', sun: true, u: METEO },
    { t: 'L’octogone de l’île des Jeux était plein ce soir 🥋', when: h => h >= 19 },
    { t: 'Visite de l’Atlas du corps humain avec la classe 🫀 trop intéressant' },
    { t: 'La police a installé un nouveau radar sur le pont de Port Ardent 📸', u: NEWS },
  ];
  function post(u, text, opt) {
    const o = opt || {};
    if (typeof u === 'string') u = USERS.find(q => q[0] === u) || [u, '🙂'];
    const p = { id: ++S.n, u: u[0], av: u[1], text: String(text), likes: o.likes != null ? o.likes : Math.floor(2 + rnd() * 60), liked: false, d: S.day, h: clock() };
    if (o.img) { p.img = o.img; p.grow = o.grow || 0; p.mine = true; }
    S.posts.push(p);
    if (S.posts.length > 40) S.posts.splice(0, S.posts.length - 40);
    dirty = true;
    if (isOpen && app === 'echos') render();
    return p;
  }
  function ambientNow() {
    const h = clock(), rain = raining();
    const list = AMBIENT.filter(a => (!a.when || a.when(h)) && (!a.rain || rain) && (!a.sun || (!rain && h > 8 && h < 18)));
    const a = pick(list.length ? list : AMBIENT);
    return post(a.u || pick(USERS), a.t);
  }

  /* ------------------------------------------------ ce qui se passe en ville (les messages du jeu) */
  // les derniers messages qui parlent d'argent (« 135 $ », « +250 $ », « 5 210 $ ») : la banque y cherche la raison d'un mouvement
  const moneyToasts = [];
  let pendOp = null;
  const amountsIn = s => (String(s).match(/\d[\d \u00a0\u202f]*(?= ?\$)/g) || []).map(v => +v.replace(/\D/g, ''));
  function onToast(s) {
    const t = performance.now();
    if (/\$/.test(s)) {
      const r = { s, t, used: false };
      moneyToasts.push(r); if (moneyToasts.length > 10) moneyToasts.shift();
      if (pendOp && t - pendOp.at < 6000 && (amountsIn(s).indexOf(Math.abs(Math.round(pendOp.amt))) >= 0 || t - pendOp.at < 2500)) { pendOp.what = clean(s); pendOp = null; r.used = true; dirty = true; if (isOpen && app === 'banque') render(); }
    }
    let m;
    if ((m = s.match(/^📸 Flashé à (\d+) km\/h \(limite (\d+), vitesse retenue (\d+)\) · amende ([^·]+?)(?: · −(\d+) points?)?(?: \((\d+)\/12\))?$/))) {
      msg('amendes', 'Avis de contravention : excès de vitesse relevé par un radar automatique. Vitesse mesurée ' + m[1] + ' km/h, vitesse retenue ' + m[3] + ' km/h, limite ' + m[2] + ' km/h. Amende forfaitaire : ' + fineTxt(m[4]) + ptsTxt(m[5], m[6]) + '.', null, true);
      if (rnd() < 0.6) post(pick(USERS), pick(['Encore un flash sur l’avenue 😅 levez le pied !', 'Radar : 1, conducteur pressé : 0 📸', 'Flashé à ' + m[1] + ' en ville… sérieux ? 🐢', 'Le radar a encore crépité, j’ai vu le flash 📸']));
    } else if ((m = s.match(/^📸 Feu rouge grillé[^·]*· amende ([^·]+?)(?: · −(\d+) points?)?(?: \((\d+)\/12\))?$/))) {
      msg('amendes', 'Avis de contravention : franchissement d’un feu rouge au grand carrefour, relevé par le radar de feu. Amende forfaitaire : ' + fineTxt(m[1]) + ptsTxt(m[2], m[3]) + '.', null, true);
      post(TRAFIC, '🚦 Feu rouge grillé au grand carrefour. Pensez aux piétons !');
    } else if (/Permis invalidé|permis invalidé/.test(s) && !/police te recherche/.test(s)) {
      msg('amendes', 'Ton permis de conduire est invalidé (plus aucun point). Conduire sans permis est un délit : la police te recherchera.', null, true);
      msg('autoecole', 'Plus de permis ? Repasse-le chez nous : code, leçons et examen avec un moniteur (1 200 $). En attendant, prends le taxi 🚕', atPlace('auto-ecole'), true);
    } else if (/police te recherche/.test(s)) {
      post(NEWS, '🚨 Un conducteur sans permis recherché par la police en ville');
    } else if (/^(🏦|💰) Braquage/.test(s)) {
      post(NEWS, '🚨 Braquage en cours ! La police est en route, évitez le secteur');
    } else if (/^Météo : (.+)$/.test(s)) {
      const w = s.replace(/^Météo : /, '');
      if (/pluie/i.test(w)) { msg('meteo', 'Alerte : la pluie arrive sur la ville ☔ Routes glissantes, roule doucement.', null, false); post(METEO, '☔ La pluie arrive sur la ville, sortez les parapluies'); }
      else if (/soleil/i.test(w)) post(METEO, '☀️ Retour du soleil sur la ville');
    } else if (/^🚕 .*(Course|course).*\+/.test(s) || /^💵 Course/.test(s)) {
      if (rnd() < 0.4) post(pick(USERS), pick(['Super chauffeur de taxi ce soir, 5 étoiles ⭐⭐⭐⭐⭐', 'Taxi impeccable, à l’heure et poli 👍', 'Le taxi a pris le pont de Palm Key, vue magnifique 🌉']));
    } else if (/^📦/.test(s) && /\+/.test(s)) {
      if (rnd() < 0.4) post(['@chef.burger', '🍔'], 'Merci au livreur, commande arrivée chaude 🍔🔥');
    } else if (/^🔑 Bail signé/.test(s)) {
      msg('residence', 'Bienvenue chez toi ! Ton bail est signé : le loft du rez-de-chaussée est à toi. Le loyer (110 $) est prélevé chaque nuit à minuit sur ton compte. La porte s’ouvre toute seule quand tu arrives, et ta place de parking t’attend à gauche de l’entrée 🅿️', atPlace('residence'), false);
      post(pick(USERS), pick(['Nouveau voisin à la Résidence Les Palmiers, bienvenue 👋🏠', 'Quelqu’un a enfin loué le loft des Palmiers 🌴', 'Pendaison de crémaillère aux Palmiers bientôt ? 🎉']));
    } else if (/^🔑 /.test(s) && /achet|à toi|Félicitations/i.test(s)) {
      post(['@max.drive', '🏎️'], 'Belle nouvelle voiture aperçue en ville 😍');
    } else if (/^🏡 Félicitations, tu es propriétaire/.test(s)) {
      msg('residence', 'Félicitations, tu es propriétaire du loft ! Plus de loyer à payer. Le titre de propriété est dans l’appli Papiers 🪪', atPlace('residence'), false);
      post(pick(USERS), 'Le loft des Palmiers est vendu ! Nouveau propriétaire dans le quartier 🏡🎉');
    } else if (/^🏠 Loyer du jour prélevé/.test(s)) {
      msg('residence', 'Loyer du jour prélevé : 110 $. Merci et bonne journée !', null, true);
    } else if ((m = s.match(/^🏠 Loyer impayé \((\d) sur 3\)/))) {
      msg('residence', 'Ton loyer n’a pas pu être prélevé (' + m[1] + ' impayé' + (+m[1] > 1 ? 's' : '') + ' sur 3). Approvisionne ton compte, sinon le bail sera résilié au troisième.', atPlace('residence'), false);
    } else if (/^🏠 Bail résilié pour loyers impayés/.test(s)) {
      msg('residence', 'Ton bail est résilié : trois loyers impayés. Le dépôt de garantie couvre la dette, et le contenu de ton coffre t’a été rendu.', null, false);
    } else if (/^📝 Bail résilié/.test(s)) {
      msg('residence', 'Ton bail est résilié. Ton dépôt de garantie t’a été rendu. Au revoir et merci !', null, true);
    } else if (/^🏡 Loft revendu/.test(s)) {
      msg('residence', 'La vente du loft est faite : l’argent est sur ton compte. Merci de ta confiance !', null, true);
    } else if (/^👮 Amende/.test(s)) {
      msg('police', 'Tu as été arrêté. ' + s.replace(/^👮 /, '') + '. Le butin éventuel a été saisi.', null, true);
    }
  }
  // « 135 $ » ou « 135 $ (tu n’avais que 20 $) » ; les points retirés et ceux qui restent
  function fineTxt(raw) { const k = String(raw).trim().match(/^(.+?)\s*\(tu n’avais que (.+)\)$/); return k ? k[1] + ' (seuls ' + k[2] + ' ont pu être prélevés)' : String(raw).trim() + ' (déjà prélevée)'; }
  const ptsTxt = (lost, left) => (lost ? '. Points retirés : ' + lost + (left != null ? ' (il te reste ' + left + ' point' + (+left > 1 ? 's' : '') + ')' : '') : '');
  function atPlace(id) { const q = placeById(id); return q ? [q.x, q.z, q.name] : null; }
  const clean = s => String(s).replace(/\s+/g, ' ').trim().slice(0, 90);
  function hookToasts() {
    const g = game(), M = g && g.map;
    if (!M || !M.showToast || M.showToast.__fwPhone) return !!(M && M.showToast && M.showToast.__fwPhone);
    const o = M.showToast.bind(M);
    const f = s => { try { onToast(String(s)); } catch (e) { } return o(s); };
    f.__fwPhone = true; M.showToast = f;
    return true;
  }

  /* ------------------------------------------------ la banque : les mouvements d'argent ---------- */
  let lastMoney = null;
  function moneyTick() {
    const E = eco(); if (!E) return;
    let st; try { st = E.state; } catch (e) { return; }
    const cash = st.cash, bank = st.bank;
    if (!lastMoney) { lastMoney = { cash, bank }; return; }
    const dc = cash - lastMoney.cash, db = bank - lastMoney.bank;
    lastMoney = { cash, bank };
    if (!dc && !db) return;
    const tot = dc + db, now = performance.now();
    const op = { d: S.day, h: clock(), amt: tot, cash, bank, what: '' };
    if (tot === 0) op.what = dc > 0 ? '🏧 Retrait d’espèces' : '🏦 Dépôt sur le compte';
    else {
      const amt = Math.abs(Math.round(tot));
      let best = null;
      for (let i = moneyToasts.length - 1; i >= 0 && !best; i--) { const r = moneyToasts[i]; if (!r.used && now - r.t < 8000 && amountsIn(r.s).indexOf(amt) >= 0) best = r; }
      for (let i = moneyToasts.length - 1; i >= 0 && !best; i--) { const r = moneyToasts[i]; if (!r.used && now - r.t < 1600) best = r; }
      if (best) { best.used = true; op.what = clean(best.s); }
      else { op.what = tot > 0 ? 'Crédit' : 'Paiement'; op.at = now; pendOp = op; }
    }
    if (tot === 0 && Math.abs(dc) < 1) return;
    S.ops.push(op); if (S.ops.length > 40) S.ops.splice(0, S.ops.length - 40);
    dirty = true;
    if (isOpen && app === 'banque') render();
  }

  /* ------------------------------------------------ le taxi -------------------------------------- */
  function routeLen(x0, z0, x1, z1) {
    const T = window.__fwTraffic, straight = Math.hypot(x1 - x0, z1 - z0);
    let L = null;
    try { L = T && T.route ? T.route(x0, z0, x1, z1) : null; } catch (e) { L = null; }
    if (!L || !isFinite(L) || L < straight) L = straight * 1.3;
    return L;
  }
  // prise en charge 4 $, 1,75 $ le kilomètre le jour, 2,30 $ la nuit (20 h – 7 h) ; course minimum 8 $
  function fare(m, night) { return Math.max(8, Math.round((4 + m / 1000 * (night ? 2.3 : 1.75)) * 100) / 100); }
  const rideMin = m => Math.max(3, Math.round(m / 7.5 / 60));
  let busy = null;
  async function ride(dest) {
    const g = game(), E = eco(), p = me();
    if (!g || !g.player || !p) return false;
    if (busy) { toast('📱 Attends la fin de ' + busy); return false; }
    if (inCar()) { toast('🚕 Tu es déjà dans un véhicule : gare-toi et descends d’abord'); beep('no'); return false; }
    if (E && E.state.wanted > 0) { toast('🚕 Aucun taxi ne prend un passager recherché par la police ⭐'); beep('no'); return false; }
    const m = routeLen(p.x, p.z, dest.x, dest.z);
    if (m < 60) { toast('🚕 Tu y es presque : c’est à ' + Math.round(m) + ' m à pied'); return false; }
    const night = isNight(), price = fare(m, night), min = rideMin(m);
    if (E && E.canPay && !E.canPay(Math.ceil(price))) { toast('🚕 Pas assez d’argent pour ce trajet (' + money(price) + ')'); beep('no'); return false; }
    busy = 'la course en taxi'; close();
    try {
      veil('🚕', 'Ton taxi arrive…', 'Taxis de l’Avenue · ' + dest.name);
      await sleep(1500);
      const t0 = performance.now(), dur = 2600, rate = night ? 2.3 : 1.75;
      while (performance.now() - t0 < dur) {
        const k = (performance.now() - t0) / dur;
        veil('🚕', 'En route vers ' + dest.name, 'Compteur : ' + dec(4 + m / 1000 * k * rate, 2) + ' $' + (night ? ' · tarif de nuit' : '') + ' · ' + dec(m / 1000 * k, 1) + ' km');
        await sleep(120);
      }
      if (price > 4 + m / 1000 * rate + 0.005) { veil('🚕', 'Arrivée : ' + dest.name, 'Course minimum : ' + dec(price, 2) + ' $'); await sleep(900); }
      veil(null);
      const W = window.__fw;
      if (W && W.travel) await W.travel(dest.x, dest.z, dest.name);
      else { g.player.cc.setPosition(new window.__kitB.S(dest.x, 1.5, dest.z)); }
      const q = me();
      if (!q || Math.hypot(q.x - dest.x, q.z - dest.z) > 60) { toast('🚕 La course n’a pas pu se faire : rien à payer'); return false; }
      const O = om(); if (O && O.sleepTo) O.sleepTo(clock() + min / 60);
      if (E && E.pay) E.pay(Math.round(price), 'le taxi');
      toast('🚕 Arrivé : ' + dest.name + ' · ' + money(Math.round(price)) + ' (' + dec(m / 1000, 1) + ' km, ' + min + ' min)');
      msg('taxi', 'Merci d’avoir voyagé avec nous ! ' + dest.name + ' · ' + dec(m / 1000, 1) + ' km · ' + min + ' min · ' + money(Math.round(price)) + (night ? ' (tarif de nuit)' : '') + '. À bientôt 🚕', null, true);
      RIDE.n++; RIDE.last = { to: dest.name, m: Math.round(m), price: Math.round(price), min, night };
      return true;
    } finally { busy = null; veil(null); }
  }
  const RIDE = { n: 0, last: null };

  /* ------------------------------------------------ le dépannage --------------------------------- */
  const ASSIST = { job: null };
  function assistInfo() { const E = eco(); try { return E && E.assist ? E.assist.info() : null; } catch (e) { return null; } }
  function assistCall(kind) {
    const E = eco(), i = assistInfo();
    if (!i) { toast('🛠️ Aucun véhicule à dépanner près de toi'); beep('no'); return false; }
    if (ASSIST.job) { toast('🛠️ Le dépanneur est déjà en route (' + Math.ceil(ASSIST.job.left) + ' s)'); return false; }
    const cost = kind === 'fuel' ? i.fuelCost : i.repairCost;
    if (kind === 'fuel' && !(i.fuelL > 0.5)) { toast('🛠️ Le réservoir est presque plein'); return false; }
    if (kind === 'repair' && (i.wrecked || !i.canRepair || i.dmg < 0.01)) { toast(i.wrecked ? '🛠️ C’est une épave : appelle l’assurance (touche K, Mes véhicules)' : '🛠️ Rien à réparer'); return false; }
    if (E.canPay && !E.canPay(cost)) { toast('🛠️ Pas assez d’argent (' + money(cost) + ')'); beep('no'); return false; }
    const p = me();
    ASSIST.job = { kind, left: COARSE ? 12 : 15, at: p ? [p.x, p.z] : null, name: i.name, cost };
    toast('🛠️ Dépannage 24/7 : un dépanneur arrive dans ' + ASSIST.job.left + ' s. Reste près de ' + i.name);
    msg('depannage', 'Demande reçue : ' + (kind === 'fuel' ? 'panne d’essence, on t’apporte ' + dec(i.fuelL, 1) + ' L' : 'réparation sur place') + ' pour ' + i.name + '. Le dépanneur arrive. Tarif : ' + money(cost) + '.', null, true);
    if (isOpen) render();
    return true;
  }
  function assistTick(dt) {
    const J = ASSIST.job; if (!J) return;
    J.left -= dt;
    if (J.left > 0) return;
    ASSIST.job = null;
    const E = eco(), p = me();
    if (J.at && p && Math.hypot(p.x - J.at[0], p.z - J.at[1]) > 40) { toast('🛠️ Le dépanneur ne t’a pas trouvé : tu étais parti'); return; }
    let ok = false;
    try { ok = J.kind === 'fuel' ? E.assist.fuel() : E.assist.repair(); } catch (e) { ok = false; }
    if (ok) { msg('depannage', J.kind === 'fuel' ? 'C’est fait : le plein de secours est dans le réservoir. Bonne route ⛽' : 'C’est réparé ! Ta voiture est comme neuve 🔧', null, true); ASSIST.done = (ASSIST.done || 0) + 1; }
    else toast('🛠️ Le dépanneur n’a pas pu intervenir');
    if (isOpen && app === 'depannage') render();
  }

  /* ------------------------------------------------ appareil photo ------------------------------- */
  let photoOn = false;
  function shot() {
    return new Promise(res => {
      const g = game(), sc = g && g.scene, eng = sc && sc.getEngine();
      if (!eng) return res(null);
      const cv = eng.getRenderingCanvas();
      let done = false;
      const grab = () => { if (done) return; done = true; try { res(cv.toDataURL('image/jpeg', 0.92)); } catch (e) { res(null); } };
      try { eng.onEndFrameObservable.addOnce(grab); } catch (e) { grab(); }
      setTimeout(() => { if (!done) grab(); }, 4000);           // (une image calculée hors du rendu peut être vide : on attend la suivante)
    });
  }
  function thumb(url, w) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, w / im.width), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        try { res(c.toDataURL('image/jpeg', 0.8)); } catch (e) { res(null); }
      };
      im.onerror = () => res(null);
      im.src = url;
    });
  }
  async function takePhoto() {
    if (!photoOn) return null;
    const flash = root.querySelector('.flash');
    const full = await shot();
    beep('shutter');
    if (flash) { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); }
    if (!full || full.length < 2000) { toast('📷 La photo n’a pas pu être prise'); return null; }
    const small = await thumb(full, 480);
    if (!small) return null;
    const ph = { id: ++S.n, d: S.day, h: clock(), img: small, where: whereAmI() };
    photos.push(ph); savePhotos(); dirty = true;
    fullImg.set(ph.id, full);
    if (fullImg.size > 4) fullImg.delete(fullImg.keys().next().value);
    const last = root.querySelector('.pm .last');
    if (last) { last.style.backgroundImage = 'url(' + small + ')'; last.hidden = false; }
    const lab = root.querySelector('.pm .saved');
    if (lab) { lab.textContent = '✓ Photo enregistrée dans la Galerie (' + photos.length + '/' + MAX_PHOTOS + ')'; lab.classList.remove('on'); void lab.offsetWidth; lab.classList.add('on'); }
    return ph;
  }
  function photoMode(on) {
    photoOn = !!on;
    document.body.classList.toggle('fw-photo', photoOn);
    const pm = root.querySelector('.pm');
    if (pm) pm.hidden = !photoOn;
    const tip = root.querySelector('.pm .tip');
    if (tip) tip.textContent = COARSE ? '📷 Cadre ta photo, puis touche le bouton blanc' : '📷 Cadre avec la souris · Entrée ou le bouton blanc pour la photo · Échap pour sortir';
    btn.hidden = photoOn;
    if (photoOn) close(true);
  }
  function publish(ph) {
    if (!ph || ph.pub) return null;
    ph.pub = true; savePhotos();
    const p = post(['@toi', '🙂'], pick(['Petite photo à ' + ph.where + ' 📸', 'Vue de ' + ph.where + ' ✨', ph.where + ', ce moment 😍', 'Balade à ' + ph.where + ' 📷']), { img: ph.img, likes: 0, grow: 20 + Math.floor(rnd() * 140) });
    toast('📰 Photo publiée sur Échos : les « j’aime » arrivent…');
    return p;
  }
  function download(ph) {
    const url = fullImg.get(ph.id) || ph.img, a = document.createElement('a');
    a.href = url; a.download = 'photo-' + (ph.where || 'ville').replace(/[^\wÀ-ÿ-]+/g, '-').toLowerCase() + '-' + hm(ph.h).replace(':', 'h') + '.jpg';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ------------------------------------------------ la météo ------------------------------------- */
  const WNAME = { clear: ['☀️', 'Ensoleillé'], clouds: ['⛅', 'Nuageux'], rain: ['🌧️', 'Pluie'] };
  function weather() {
    const O = om(); let w = 'clear';
    try { w = (O && O.weather) || 'clear'; } catch (e) { }
    const h = clock(), night = h < 6 || h >= 20;
    const base = 24 + 6 * Math.sin((h - 9) / 24 * 2 * Math.PI);
    const t = Math.round(base - (w === 'rain' ? 4 : w === 'clouds' ? 1.5 : 0));
    const seed = (S.day * 7 + Math.floor(h)) % 11;
    const [ic, name] = WNAME[w] || WNAME.clear;
    return { w, icon: night && w === 'clear' ? '🌙' : ic, name: night && w === 'clear' ? 'Nuit claire' : name, t, feel: t + (w === 'rain' ? -1 : 1), hum: w === 'rain' ? 88 : w === 'clouds' ? 70 : 55 + seed, wind: 8 + seed * 2 + (w === 'rain' ? 12 : 0) };
  }
  function sunTimes() {
    const O = om();
    if (O && O.sunElev) {
      const f = h => O.sunElev(h);
      const cross = (a, b) => { const up = f(a) <= 0; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if ((f(m) <= 0) === up) a = m; else b = m; } return (a + b) / 2; };
      let rise = null, set = null;
      for (let k = 0; k < 96; k++) {
        const a = k / 4, b = (k + 1) / 4, ea = f(a), eb = f(b);
        if (rise == null && ea <= 0 && eb > 0) rise = cross(a, b);
        if (set == null && ea > 0 && eb <= 0) set = cross(a, b);
      }
      if (rise != null && set != null) return [Math.round(rise * 60) / 60, Math.round(set * 60) / 60];
    }
    return [6, 20];
  }

  /* ------------------------------------------------ l'écran : bouton, téléphone, applis ---------- */
  const host = document.createElement('div');
  host.id = 'fw-phone-host';
  host.setAttribute('style', 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:26');
  const root = host.attachShadow({ mode: 'open' });
  const CSS = `
:host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.btn{position:fixed;right:14px;top:168px;width:48px;height:48px;border-radius:15px;border:1px solid #ffffff2e;background:#0b0f16cc;color:#fff;font-size:24px;line-height:1;display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:0 4px 14px #0007;pointer-events:auto;touch-action:manipulation}
.btn:focus-visible{outline:2px solid #8ec5ff;outline-offset:2px}.btn[hidden]{display:none}
.btn b{position:absolute;right:-5px;top:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#e53935;color:#fff;font:800 12px/20px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #0b0f16}
.btn b[hidden]{display:none}
.btn small{position:absolute;bottom:-17px;left:50%;transform:translateX(-50%);font:700 10px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;white-space:nowrap;opacity:.85}
.back{position:fixed;inset:0;background:#0006;pointer-events:auto}.back[hidden]{display:none}
.ph{position:fixed;right:22px;bottom:16px;width:310px;height:min(640px,calc(100vh - 128px));height:min(640px,calc(100dvh - 128px));border-radius:40px;background:#0a0c10;padding:9px;box-shadow:0 24px 70px #000c,inset 0 0 0 2px #2c323b,inset 0 0 0 4px #0a0c10,inset 0 0 0 5px #3b424d;pointer-events:auto;transform-origin:85% 100%;animation:up .22s ease-out}
.ph[hidden]{display:none}
@keyframes up{from{transform:translateY(40px) scale(.94);opacity:0}to{transform:none;opacity:1}}
.scr{position:relative;width:100%;height:100%;border-radius:32px;overflow:hidden;background:#101820;color:#fff;display:flex;flex-direction:column}
.sb{flex:none;height:34px;display:flex;align-items:center;justify-content:space-between;padding:0 22px 0 26px;font:700 13px system-ui,sans-serif;position:relative;z-index:2}
.sb .isl{position:absolute;left:50%;top:7px;width:92px;height:24px;margin-left:-46px;border-radius:14px;background:#000}
.body{flex:1;overflow:auto;position:relative;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.bar{flex:none;height:24px;display:grid;place-items:center;cursor:pointer;background:none;border:0;width:100%}
.bar i{display:block;width:120px;height:5px;border-radius:3px;background:#fffc}
.home{min-height:100%;padding:8px 16px 14px;display:flex;flex-direction:column}
.big{font:300 56px/1 system-ui,sans-serif;text-align:center;margin-top:10px;letter-spacing:-1px;text-shadow:0 2px 12px #0006}
.date{text-align:center;font:600 14px system-ui,sans-serif;opacity:.9;margin-top:4px;text-shadow:0 1px 6px #0007}
.notifs{margin-top:16px;display:flex;flex-direction:column;gap:7px}
.nt{display:flex;align-items:center;gap:9px;width:100%;text-align:left;border:0;border-radius:16px;padding:8px 11px;background:#ffffff33;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);cursor:pointer;color:#fff}
.nt .e{font-size:21px;flex:none}.nt .t{flex:1;min-width:0}.nt b{display:block;font:800 13px system-ui,sans-serif}
.nt small{display:block;font:500 12px/1.3 system-ui,sans-serif;opacity:.92;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nt .w{font:600 11px system-ui,sans-serif;opacity:.75;align-self:flex-start;white-space:nowrap}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 8px;margin-top:auto;padding-top:22px}
.app{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:0;cursor:pointer;padding:0;position:relative}
.app .ic{width:54px;height:54px;border-radius:15px;display:grid;place-items:center;font-size:27px;box-shadow:0 3px 10px #0005,inset 0 1px 0 #fff3}
.app span{font:600 11px system-ui,sans-serif;text-shadow:0 1px 3px #000a;white-space:nowrap}
.app b{position:absolute;top:-6px;right:2px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#e53935;font:800 12px/20px system-ui,sans-serif;text-align:center}
.app:focus-visible .ic{outline:2px solid #fff;outline-offset:2px}
.hd{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:8px;padding:6px 12px 10px;background:inherit}
.hd button{border:0;background:#ffffff1f;border-radius:12px;padding:6px 10px;cursor:pointer;font:700 14px system-ui,sans-serif}
.hd h2{margin:0;font:800 20px system-ui,sans-serif;flex:1}
.pad{padding:0 12px 14px}
.card{background:#ffffff12;border:1px solid #ffffff14;border-radius:16px;padding:11px 12px;margin-bottom:9px}
.card h3{margin:0 0 4px;font:800 15px system-ui,sans-serif}
.card p{margin:2px 0;font:500 13px/1.35 system-ui,sans-serif;opacity:.92}
.row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#ffffff12;border:1px solid #ffffff14;border-radius:14px;padding:9px 11px;margin-bottom:7px;cursor:pointer}
.row:active{background:#ffffff26}.row[disabled]{opacity:.45;cursor:default}
.row .e{font-size:22px;width:30px;text-align:center;flex:none}
.row .t{flex:1;min-width:0}.row .t b{display:block;font:700 14px system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .t small{display:block;font:500 12px system-ui,sans-serif;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .r{font:800 13px system-ui,sans-serif;white-space:nowrap}
.row .dot{width:10px;height:10px;border-radius:50%;background:#42a5f5;flex:none}
.chips{display:flex;gap:6px;margin:0 -12px 10px;padding:0 12px 2px;overflow-x:auto;scrollbar-width:none;overscroll-behavior:contain}
.chips::-webkit-scrollbar{display:none}
.chip{flex:none;border:1px solid #ffffff2a;background:#ffffff10;border-radius:16px;padding:6px 10px;font:700 12px system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.chip.on{background:#fff;color:#111}
.go{display:inline-block;border:0;border-radius:12px;padding:7px 11px;margin:6px 6px 0 0;font:800 13px system-ui,sans-serif;cursor:pointer;background:#1e88e5;color:#fff}
.go.alt{background:#ffffff22}.go.red{background:#c62828}.go[disabled]{opacity:.4;cursor:default}
.bub{max-width:86%;padding:8px 11px;border-radius:16px 16px 16px 4px;background:#ffffff1c;margin:0 0 8px;font:500 13.5px/1.38 system-ui,sans-serif}
.bub small{display:block;margin-top:4px;font:600 11px system-ui,sans-serif;opacity:.6}
.post{background:#ffffff10;border:1px solid #ffffff12;border-radius:16px;padding:10px 11px;margin-bottom:9px}
.post .u{display:flex;align-items:center;gap:8px;font:800 13px system-ui,sans-serif}.post .u i{font-style:normal;font-size:20px}
.post .u small{margin-left:auto;font:600 11px system-ui,sans-serif;opacity:.6}
.post p{margin:6px 0;font:500 13.5px/1.38 system-ui,sans-serif}
.post img{display:block;width:100%;border-radius:12px;margin:6px 0}
.like{border:0;background:none;cursor:pointer;font:700 13px system-ui,sans-serif;padding:2px 0;opacity:.9}
.like.on{color:#ff5a7a}
.th{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
.th button{aspect-ratio:1;border:0;border-radius:10px;background:#222 center/cover no-repeat;cursor:pointer}
.view img{display:block;width:100%;border-radius:14px}
.money{display:flex;gap:8px;margin-bottom:10px}
.money div{flex:1;border-radius:16px;padding:10px 12px;background:linear-gradient(135deg,#1565c0,#0d47a1)}
.money div:first-child{background:linear-gradient(135deg,#2e7d32,#1b5e20)}
.money small{display:block;font:700 11px system-ui,sans-serif;opacity:.85}.money b{font:900 19px system-ui,sans-serif}
.op{display:flex;gap:8px;padding:8px 2px;border-bottom:1px solid #ffffff14;font:500 12.5px/1.3 system-ui,sans-serif}
.op span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.op small{display:block;opacity:.6;font-size:11px}
.op b{white-space:nowrap}.op b.p{color:#7ee08a}.op b.m{color:#ff8a80}
.pts{display:flex;gap:4px;margin:8px 0 4px;flex-wrap:wrap}.pts i{width:16px;height:16px;border-radius:50%;background:#ffffff26}.pts i.on{background:#43a047}
.pts.warn i.on{background:#f9a825}.pts.bad i.on{background:#e53935}
.wx{text-align:center;padding:6px 0 10px}.wx .i{font-size:64px;line-height:1.1}.wx .t{font:300 54px/1 system-ui,sans-serif}.wx p{margin:4px 0;font:600 14px system-ui,sans-serif;opacity:.9}
.hours{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;text-align:center;font:600 12px system-ui,sans-serif}
.hours div{background:#ffffff14;border-radius:12px;padding:6px 0}.hours div i{display:block;font-style:normal;font-size:18px;margin:2px 0}
.empty{opacity:.7;text-align:center;font:500 13px/1.4 system-ui,sans-serif;padding:24px 8px}
.veil{position:fixed;inset:0;background:radial-gradient(circle at 50% 40%,#1d2733,#05070a);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#fff;pointer-events:auto;text-align:center;padding:20px}
.veil[hidden]{display:none}.veil .e{font-size:64px}.veil h3{margin:0;font:800 22px system-ui,sans-serif}.veil p{margin:0;font:600 15px system-ui,sans-serif;opacity:.85}
.pm{position:fixed;inset:0;pointer-events:none}.pm[hidden]{display:none}
.pm .fr{position:absolute;inset:7% 6% 18%;border:0}
.pm .fr i{position:absolute;width:34px;height:34px;border:3px solid #fffd}
.pm .fr i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.pm .fr i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}
.pm .fr i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.pm .fr i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.pm .tip{position:absolute;top:14px;left:50%;transform:translateX(-50%);background:#000a;color:#fff;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}
.pm .shoot{position:absolute;left:50%;bottom:26px;width:76px;height:76px;margin-left:-38px;border-radius:50%;border:5px solid #fff;background:#ffffffd0;box-shadow:0 0 0 3px #0006;cursor:pointer;pointer-events:auto}
.pm .shoot:active{transform:scale(.94)}
.pm .x{position:absolute;left:16px;top:12px;width:44px;height:44px;border-radius:50%;border:0;background:#000a;color:#fff;font:800 20px system-ui,sans-serif;cursor:pointer;pointer-events:auto}
.pm .last{position:absolute;left:22px;bottom:34px;width:58px;height:58px;border-radius:12px;border:3px solid #fff;background:#222 center/cover;pointer-events:auto;cursor:pointer}
.pm .last[hidden]{display:none}
.pm .saved{position:absolute;left:50%;bottom:116px;transform:translateX(-50%);background:#000b;color:#fff;border-radius:12px;padding:6px 12px;font:700 13px system-ui,sans-serif;opacity:0;white-space:nowrap}
.pm .saved.on{animation:fade 2.6s ease}
@keyframes fade{0%,70%{opacity:1}100%{opacity:0}}
.flash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none}.flash.on{animation:fl .35s ease-out}
@keyframes fl{0%{opacity:.85}100%{opacity:0}}
@media (pointer:coarse){
  .btn{top:auto;bottom:calc(50% + 40px);right:10px}
  .ph{right:auto;left:50%;bottom:auto;top:50%;width:min(92vw,370px);height:min(88vh,720px);height:min(88dvh,720px);transform:translate(-50%,-50%);animation:none}
}
@media (max-height:520px){
  .ph{width:min(94vw,560px)!important;height:calc(100vh - 24px)!important;height:calc(100dvh - 24px)!important}
  .big{font-size:34px;margin-top:0}.date{font-size:12px}.notifs{margin-top:8px}.nt:nth-child(n+2){display:none}
  .grid{grid-template-columns:repeat(5,1fr);gap:10px 6px;padding-top:10px}.app .ic{width:46px;height:46px;font-size:23px}
}
@media (max-height:520px) and (pointer:coarse){.btn{bottom:auto;top:116px;right:12px;width:44px;height:44px;font-size:22px}}
@media (prefers-reduced-motion:reduce){.ph{animation:none}.flash.on,.pm .saved.on{animation:none}}
`;
  root.innerHTML = '<style>' + CSS + '</style>' +
    '<button class="btn" type="button" aria-label="Téléphone (touche O)" title="Téléphone (touche O)">📱<b hidden></b>' + (COARSE ? '' : '<small>O</small>') + '</button>' +
    '<div class="back" hidden></div>' +
    '<div class="ph" hidden role="dialog" aria-label="Téléphone"><div class="scr"><div class="sb"><span class="tm">12:00</span><i class="isl"></i><span>5G ▮▮▮ 🔋</span></div><div class="body"></div><button class="bar" type="button" aria-label="Écran d’accueil"><i></i></button></div></div>' +
    '<div class="veil" hidden><div class="e"></div><h3></h3><p></p></div>' +
    '<div class="pm" hidden><div class="fr"><i></i><i></i><i></i><i></i></div><div class="tip"></div><button class="x" type="button" aria-label="Quitter le mode photo">✕</button><button class="last" type="button" hidden aria-label="Voir la galerie"></button><div class="saved"></div><button class="shoot" type="button" aria-label="Prendre la photo"></button></div>' +
    '<div class="flash"></div>';
  const btn = root.querySelector('.btn'), badgeEl = btn.querySelector('b'), phEl = root.querySelector('.ph'), back = root.querySelector('.back');
  const body = root.querySelector('.body'), tmEl = root.querySelector('.tm'), scr = root.querySelector('.scr');
  // le mode photo cache tout l'écran de jeu (on ne garde que l'image)
  const pageCss = document.createElement('style');
  pageCss.textContent = 'body.fw-photo>*:not(#game):not(#fw-phone-host){visibility:hidden!important}';

  let isOpen = false, app = 'home', sub = null;
  function badge() { const n = unread(); badgeEl.hidden = n === 0; badgeEl.textContent = n > 9 ? '9+' : String(n); }
  function wall() {
    const h = clock();
    if (h >= 6 && h < 8) return 'linear-gradient(170deg,#f6b26b,#7f8fd6 55%,#304a8c)';
    if (h >= 8 && h < 17.5) return 'linear-gradient(170deg,#4fa3e0,#2a6fb0 55%,#173f73)';
    if (h >= 17.5 && h < 20.5) return 'linear-gradient(170deg,#f39c4a,#b4528a 55%,#3b2a68)';
    return 'radial-gradient(circle at 70% 18%,#3a4a7a 0,#101a33 45%,#05070f 100%)';
  }
  const APPS = [
    { k: 'plans', i: '🗺️', n: 'Plans', c: 'linear-gradient(135deg,#66bb6a,#2e7d32)' },
    { k: 'taxi', i: '🚕', n: 'Taxi', c: 'linear-gradient(135deg,#ffd54f,#f9a825)' },
    { k: 'depannage', i: '🛠️', n: 'Dépannage', c: 'linear-gradient(135deg,#ffb74d,#ef6c00)' },
    { k: 'messages', i: '💬', n: 'Messages', c: 'linear-gradient(135deg,#81c784,#43a047)' },
    { k: 'banque', i: '🏦', n: 'Banque', c: 'linear-gradient(135deg,#64b5f6,#1565c0)' },
    { k: 'echos', i: '📰', n: 'Échos', c: 'linear-gradient(135deg,#f06292,#8e24aa)' },
    { k: 'photo', i: '📷', n: 'Photo', c: 'linear-gradient(135deg,#90a4ae,#37474f)' },
    { k: 'galerie', i: '🖼️', n: 'Galerie', c: 'linear-gradient(135deg,#ffe082,#ff7043)' },
    { k: 'meteo', i: '🌦️', n: 'Météo', c: 'linear-gradient(135deg,#4fc3f7,#0277bd)' },
    { k: 'papiers', i: '🪪', n: 'Papiers', c: 'linear-gradient(135deg,#b0bec5,#546e7a)' },
    { k: 'missions', i: '🎯', n: 'Missions', c: 'linear-gradient(135deg,#ffca28,#ff6f00)' },
  ];
  const BG = { plans: '#12261a', taxi: '#2a2410', depannage: '#2a1c10', messages: '#0f1d14', banque: '#0d1a2c', echos: '#22122a', galerie: '#1d1712', meteo: '#0d2233', papiers: '#161c22', missions: '#221a0c' };
  function hd(title) { return '<div class="hd"><button type="button" data-a="home" aria-label="Retour">‹</button><h2>' + esc(title) + '</h2></div>'; }
  function row(e, t, s, r, attrs, dis) { return '<button type="button" class="row"' + (attrs || '') + (dis ? ' disabled' : '') + '><span class="e">' + e + '</span><span class="t"><b>' + esc(t) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</span>' + (r != null ? '<span class="r">' + r + '</span>' : '') + '</button>'; }
  let plansCat = 'fuel', taxiCat = 'hotel';
  function render() {
    if (!isOpen) return;
    tmEl.textContent = hm(clock());
    scr.style.background = app === 'home' ? wall() : (BG[app] || '#101820');
    let h = '';
    const E = eco();
    if (app === 'home') {
      const wx = weather();
      const un = S.msgs.filter(m => !m.read).slice(-3).reverse();
      h = '<div class="home"><div class="big">' + hm(clock()) + '</div><div class="date">' + esc(dateTxt(S.day)) + ' · ' + wx.icon + ' ' + wx.t + '°</div>' +
        (un.length ? '<div class="notifs">' + un.map(m => { const who = WHO[m.from] || { n: m.from, av: '💬' }; return '<button type="button" class="nt" data-th="' + esc(m.from) + '"><span class="e">' + who.av + '</span><span class="t"><b>' + esc(who.n) + '</b><small>' + esc(m.text) + '</small></span><span class="w">' + when(m.d, m.h) + '</span></button>'; }).join('') + '</div>' : '') +
        '<div class="grid">' +
        APPS.map(a => { const n = a.k === 'messages' ? unread() : 0; return '<button type="button" class="app" data-app="' + a.k + '"><span class="ic" style="background:' + a.c + '">' + a.i + '</span><span>' + a.n + '</span>' + (n ? '<b>' + n + '</b>' : '') + '</button>'; }).join('') +
        '</div></div>';
    } else if (app === 'plans') {
      h = hd('Plans') + '<div class="pad"><div class="chips">' + CATS.map(c => '<button type="button" class="chip' + (c.k === plansCat ? ' on' : '') + '" data-cat="' + c.k + '">' + c.i + ' ' + c.n + '</button>').join('') + '</div>';
      const list = nearest(plansCat, plansCat === 'world' ? 30 : 8);
      h += list.length ? list.map((q, i) => row(q.i || '📍', q.name, (q.sub ? q.sub + ' · ' : '') + distTxt(q.d) + ' · ' + Math.max(1, Math.round(q.d / 1.4 / 60)) + ' min à pied', '📍', ' data-gps="' + i + '"')).join('') : '<div class="empty">Rien de ce genre par ici</div>';
      const w = waypoint();
      if (w) h += '<button type="button" class="go alt" data-a="clearwp">Effacer l’itinéraire</button>';
      h += '</div>';
      PL = list;
    } else if (app === 'taxi') {
      const p = me(), night = isNight(), w = waypoint();
      h = hd('Taxi') + '<div class="pad"><div class="card"><h3>🚕 Taxis de l’Avenue</h3><p>Prise en charge 4 $ · ' + (night ? '<b>tarif de nuit</b> 2,30 $' : '1,75 $') + ' le km · minimum 8 $. Payé à l’arrivée.</p>' + (inCar() ? '<p>⚠️ Descends d’abord de ton véhicule.</p>' : '') + '</div>';
      const dests = [];
      if (w) { const nm = nameAt(w.x, w.z); dests.push({ i: '📍', label: 'Ton repère GPS', name: nm || 'ton repère GPS', near: nm, x: w.x, z: w.z }); }
      TX = dests;
      h += dests.map((d, i) => { const m = p ? routeLen(p.x, p.z, d.x, d.z) : 0; return row(d.i, d.label, (d.near ? d.near + ' · ' : '') + distTxt(m) + ' · ' + rideMin(m) + ' min', money(fare(m, night)), ' data-ride="' + i + '"'); }).join('');
      h += '<div class="chips" style="margin-top:6px">' + CATS.filter(c => c.k !== 'atm' && c.k !== 'vend' && c.k !== 'bus').map(c => '<button type="button" class="chip' + (c.k === taxiCat ? ' on' : '') + '" data-tcat="' + c.k + '">' + c.i + ' ' + c.n + '</button>').join('') + '</div>';
      const list = nearest(taxiCat, taxiCat === 'world' ? 30 : 6);
      for (const q of list) { TX.push(q); }
      h += list.map((q, k) => { const m = p ? routeLen(p.x, p.z, q.x, q.z) : 0; return row(q.i || '📍', q.name, distTxt(m) + ' · ' + rideMin(m) + ' min', money(fare(m, night)), ' data-ride="' + (dests.length + k) + '"'); }).join('');
      if (RIDE.last) h += '<p style="opacity:.7;font:500 12px system-ui;margin:8px 2px">Dernière course : ' + esc(RIDE.last.to) + ' · ' + money(RIDE.last.price) + '</p>';
      h += '</div>';
    } else if (app === 'depannage') {
      const i = assistInfo(), J = ASSIST.job;
      h = hd('Dépannage') + '<div class="pad">';
      if (J) h += '<div class="card"><h3>🛻 Le dépanneur arrive</h3><p>' + (J.kind === 'fuel' ? 'Essence de secours' : 'Réparation sur place') + ' pour ' + esc(J.name) + ' · encore ' + Math.ceil(J.left) + ' s. Reste près du véhicule.</p></div>';
      if (!i) h += '<div class="empty">Aucun véhicule près de toi.<br>Monte dans ta voiture (ou reste à côté), puis appelle le dépanneur.</div>';
      else {
        const pct = Math.round(clamp(1 - i.dmg, 0, 1) * 100);
        h += '<div class="card"><h3>' + esc(i.name) + '</h3><p>' + (i.fuel != null ? '⛽ ' + dec(i.fuel, 1) + ' / ' + i.cap + ' L (' + esc(i.fuelName) + ')' : '⛽ pas de réservoir') + '</p><p>🔧 État : ' + (i.wrecked ? 'épave' : pct + ' %') + '</p></div>';
        h += row('⛽', 'Panne d’essence', i.fuel == null ? 'Ce véhicule n’a pas de réservoir' : dec(i.fuelL, 1) + ' L apportés + déplacement', i.fuel == null ? '' : money(i.fuelCost), ' data-as="fuel"', !!J || i.fuel == null || !(i.fuelL > 0.5));
        h += row('🔧', 'Réparation sur place', i.wrecked ? 'Épave : appelle l’assurance (K, Mes véhicules)' : i.dmg < 0.01 ? 'Rien à réparer' : 'Comme au garage, sans bouger', i.wrecked || i.dmg < 0.01 ? '' : money(i.repairCost), ' data-as="repair"', !!J || i.wrecked || i.dmg < 0.01 || !i.canRepair);
      }
      h += row('🚗', 'Mes véhicules', 'Livrer près de toi, assurance, GPS', '›', ' data-a="mycars"');
      h += '</div>';
    } else if (app === 'messages') {
      if (sub) {
        const who = WHO[sub] || { n: sub, av: '💬' }, list = S.msgs.filter(m => m.from === sub);
        list.forEach(m => { m.read = true; }); badge(); dirty = true;
        h = '<div class="hd"><button type="button" data-a="msgs" aria-label="Retour">‹</button><h2>' + who.av + ' ' + esc(who.n) + '</h2></div><div class="pad">' +
          list.slice(-30).map(m => '<div class="bub">' + esc(m.text) + (m.at ? '<br><button type="button" class="go" data-wp="' + m.id + '">📍 Y aller</button><button type="button" class="go alt" data-tx="' + m.id + '">🚕 Taxi</button>' : '') + '<small>' + when(m.d, m.h) + '</small></div>').join('') + '</div>';
      } else {
        const by = new Map();
        for (const m of S.msgs) by.set(m.from, m);
        const threads = [...by.entries()].sort((a, b) => b[1].id - a[1].id);
        h = hd('Messages') + '<div class="pad">' + (threads.length ? threads.map(([k, m]) => {
          const who = WHO[k] || { n: k, av: '💬' }, n = S.msgs.filter(q => q.from === k && !q.read).length;
          return '<button type="button" class="row" data-th="' + k + '"><span class="e">' + who.av + '</span><span class="t"><b>' + esc(who.n) + '</b><small>' + esc(m.text) + '</small></span>' + (n ? '<span class="dot"></span>' : '<span class="r" style="opacity:.6;font-weight:600">' + when(m.d, m.h) + '</span>') + '</button>';
        }).join('') : '<div class="empty">Aucun message pour l’instant</div>') + '</div>';
      }
    } else if (app === 'banque') {
      const st = E ? E.state : { cash: 0, bank: 0 };
      h = hd('Banque') + '<div class="pad"><div class="money"><div><small>💵 Liquide</small><b>' + money(st.cash) + '</b></div><div><small>🏦 Compte</small><b>' + money(st.bank) + '</b></div></div>' +
        '<button type="button" class="go" data-a="atm">🏧 Distributeur le plus proche</button><h3 style="font:800 14px system-ui;margin:14px 0 4px">Dernières opérations</h3>' +
        (S.ops.length ? S.ops.slice(-25).reverse().map(o => '<div class="op"><span>' + esc(o.what) + '<small>' + when(o.d, o.h) + '</small></span><b class="' + (o.amt >= 0 ? 'p' : 'm') + '">' + (o.amt > 0 ? '+' : o.amt < 0 ? '−' : '') + money(Math.abs(o.amt)) + '</b></div>').join('') : '<div class="empty">Pas encore d’opération</div>') + '</div>';
    } else if (app === 'echos') {
      h = hd('Échos') + '<div class="pad">' + (S.posts.length ? S.posts.slice().reverse().map(p => '<div class="post"><div class="u"><i>' + p.av + '</i>' + esc(p.u) + '<small>' + when(p.d, p.h) + '</small></div><p>' + esc(p.text) + '</p>' + (p.img ? '<img alt="Photo publiée" src="' + p.img + '">' : '') +
        '<button type="button" class="like' + (p.liked ? ' on' : '') + '" data-like="' + p.id + '">' + (p.liked ? '❤️' : '🤍') + ' ' + p.likes + '</button></div>').join('') : '<div class="empty">Le fil est vide</div>') + '</div>';
    } else if (app === 'galerie') {
      if (sub != null) {
        const ph = photos.find(q => q.id === sub);
        if (!ph) { sub = null; return render(); }
        h = '<div class="hd"><button type="button" data-a="gal" aria-label="Retour">‹</button><h2>' + esc(ph.where || 'Photo') + '</h2></div><div class="pad view"><img alt="Ta photo" src="' + ph.img + '"><p style="opacity:.7;font:500 12px system-ui">' + when(ph.d, ph.h) + '</p>' +
          '<button type="button" class="go" data-a="dl">⬇️ Enregistrer</button><button type="button" class="go alt" data-a="pub"' + (ph.pub ? ' disabled' : '') + '>📰 ' + (ph.pub ? 'Publiée' : 'Publier sur Échos') + '</button><button type="button" class="go red" data-a="del">🗑️ Supprimer</button></div>';
      } else {
        h = hd('Galerie') + '<div class="pad">' + (photos.length ? '<div class="th">' + photos.slice().reverse().map(p => '<button type="button" aria-label="Photo ' + esc(p.where) + '" data-ph="' + p.id + '" style="background-image:url(' + p.img + ')"></button>').join('') + '</div>' : '<div class="empty">Pas encore de photo.<br>Ouvre l’appareil photo 📷</div>') + '<button type="button" class="go" data-app="photo" style="margin-top:10px">📷 Prendre une photo</button></div>';
      }
    } else if (app === 'meteo') {
      const wx = weather(), [rise, set] = sunTimes(), c = clock();
      const O = om(); let nx = null; try { nx = O && O.weatherNext; } catch (e) { }
      h = hd('Météo') + '<div class="pad"><div class="wx"><div class="i">' + wx.icon + '</div><div class="t">' + wx.t + '°</div><p>' + wx.name + ' · ressenti ' + wx.feel + '°</p><p style="opacity:.75">' + esc(whereAmI()) + '</p></div>' +
        '<div class="hours">' + [1, 2, 3, 4, 5, 6].map(k => { const hh = (c + k) % 24, t = Math.round(24 + 6 * Math.sin((hh - 9) / 24 * 2 * Math.PI) - (wx.w === 'rain' ? 4 : wx.w === 'clouds' ? 1.5 : 0)), n = hh < 6 || hh >= 20; return '<div>' + String(Math.floor(hh)).padStart(2, '0') + 'h<i>' + (wx.w === 'rain' ? '🌧️' : wx.w === 'clouds' ? (n ? '☁️' : '⛅') : (n ? '🌙' : '☀️')) + '</i>' + t + '°</div>'; }).join('') + '</div>' +
        '<div class="card" style="margin-top:10px"><p>🌅 Lever du soleil ' + hm(rise) + ' · 🌇 coucher ' + hm(set) + '</p><p>💧 Humidité ' + wx.hum + ' % · 🌬️ vent ' + wx.wind + ' km/h</p>' + (nx != null && nx > 0 ? '<p>🔄 Le temps peut changer d’ici ' + Math.max(1, Math.round(nx / 60)) + ' min</p>' : '') + '</div></div>';
    } else if (app === 'papiers') {
      let P = null; try { P = E && E.permis; } catch (e) { }
      const st = E ? E.state : { wanted: 0 };
      h = hd('Papiers') + '<div class="pad">';
      if (P) {
        const cls = P.pts <= 0 || P.inval ? 'bad' : P.pts <= 4 ? 'warn' : '';
        h += '<div class="card"><h3>🪪 Permis de conduire' + (P.prob ? ' · probatoire' : '') + '</h3>' + (P.inval ? '<p>⛔ <b>Invalidé</b> : plus aucun point. Repasse-le à l’auto-école.</p>' : '<p><b>' + P.pts + ' points</b> sur 12</p>') +
          '<div class="pts ' + cls + '">' + Array.from({ length: 12 }, (_, k) => '<i class="' + (k < P.pts ? 'on' : '') + '"></i>').join('') + '</div><p>Infractions : ' + (P.n || 0) + ' · amendes : ' + money(P.fines || 0) + '</p>' + (P.last ? '<p style="opacity:.75">Dernière : ' + esc(P.last) + '</p>' : '') +
          '<button type="button" class="go alt" data-gpsid="auto-ecole">🚦 Auto-école</button></div>';
      }
      let H = null; try { H = E && E.home; } catch (e) { }
      if (H) {
        h += '<div class="card"><h3>🏠 Logement</h3>' + (H.st === 'own' ? '<p><b>Titre de propriété</b> · loft de la Résidence Les Palmiers</p><p>Propriétaire depuis le jour ' + (H.since + 1) + '</p>'
          : H.st === 'rent' ? '<p><b>Bail de location</b> · loft de la Résidence Les Palmiers</p><p>Locataire depuis le jour ' + (H.since + 1) + ' · loyer ' + money(H.rent) + ' par jour, prélevé à minuit</p>' + (H.unpaid ? '<p>⚠️ <b>' + H.unpaid + ' loyer' + (H.unpaid > 1 ? 's' : '') + ' impayé' + (H.unpaid > 1 ? 's' : '') + '</b> : au troisième, le bail est résilié</p>' : '')
            : '<p>Pas encore de logement. Le loft de la Résidence Les Palmiers est à louer (' + money(H.rent) + ' par jour) ou à vendre (' + money(H.buy) + ').</p>') +
          (H.st ? '<p>🔐 Coffre : ' + money(H.safe) + ' · 🧊 ' + H.fridge + ' repas dans le frigo</p>' : '') +
          '<button type="button" class="go alt" data-gpsid="residence">🏠 ' + (H.st ? 'Rentrer chez toi' : 'Voir le loft') + '</button></div>';
      }
      let cars = []; try { cars = E && E.myVehicles ? E.myVehicles() : []; } catch (e) { }
      h += '<div class="card"><h3>🚗 Cartes grises</h3>' + (cars.length ? cars.map(v => '<p>' + esc(v.name) + (v.wrecked ? ' · épave' : v.fuel != null ? ' · ⛽ ' + Math.round(v.fuel) + ' L' : '') + (v.at ? ' <button type="button" class="go alt" style="padding:3px 8px;margin:0 0 0 6px" data-carwp="' + v.at[0] + ',' + v.at[1] + '" data-carn="' + esc(v.name) + '">📍</button>' : '') + '</p>').join('') : '<p>Aucun véhicule à ton nom. Le showroom 🔑 est sur la carte.</p>') + '</div>';
      h += '<div class="card"><h3>⭐ Police</h3><p>' + (st.wanted > 0 ? '🚨 Tu es recherché : ' + '★'.repeat(st.wanted) : 'Tu n’es pas recherché') + '</p></div></div>';
    } else if (app === 'missions') {
      // les missions de Marco (fusion/missions.js) : la liste, l'objectif en cours, abandonner
      const M = window.__fwMis;
      h = hd('Missions') + (M && M.phoneHtml ? M.phoneHtml() : '<div class="empty">Pas de mission pour l’instant</div>');
    }
    body.innerHTML = h;
  }
  let PL = [], TX = [];

  function openApp(k) {
    beep('tap');
    if (k === 'photo') { photoMode(true); return; }
    app = k; sub = null;
    body.scrollTop = 0;
    render();
  }
  function onClick(e) {
    const t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.app) return openApp(d.app);
    if (d.a === 'home') { app = 'home'; sub = null; return render(); }
    if (d.a === 'msgs') { sub = null; return render(); }
    if (d.a === 'gal') { sub = null; return render(); }
    if (d.cat) { plansCat = d.cat; return render(); }
    if (d.tcat) { taxiCat = d.tcat; return render(); }
    if (d.gps != null) { const q = PL[+d.gps]; if (q) { gps(q.x, q.z, q.name); close(); } return; }
    if (d.a === 'clearwp') { try { window.__fwMap.setWaypoint(null); } catch (er) { } return render(); }
    if (d.ride != null) { const q = TX[+d.ride]; if (q) ride(q); return; }
    if (d.as) { assistCall(d.as); return render(); }
    if (d.a === 'mycars') { const E = eco(); close(); try { E.test.garage(); } catch (er) { } return; }
    if (d.th) { app = 'messages'; sub = d.th; return render(); }
    if (d.wp) { const m = S.msgs.find(q => q.id === +d.wp); if (m && m.at) { gps(m.at[0], m.at[1], m.place || 'le rendez-vous'); close(); } return; }
    if (d.tx) { const m = S.msgs.find(q => q.id === +d.tx); if (m && m.at) ride({ name: m.place || 'le rendez-vous', x: m.at[0], z: m.at[1] }); return; }
    if (d.a === 'atm') { const q = nearest('atm', 1)[0]; if (q) { gps(q.x, q.z, 'Distributeur'); close(); } return; }
    if (d.like) { const p = S.posts.find(q => q.id === +d.like); if (p) { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; dirty = true; render(); } return; }
    if (d.ph) { sub = +d.ph; return render(); }
    if (d.a === 'dl') { const ph = photos.find(q => q.id === sub); if (ph) download(ph); return; }
    if (d.a === 'pub') { const ph = photos.find(q => q.id === sub); if (ph) { publish(ph); render(); } return; }
    if (d.a === 'del') { const i = photos.findIndex(q => q.id === sub); if (i >= 0) { fullImg.delete(photos[i].id); photos.splice(i, 1); savePhotos(); } sub = null; return render(); }
    if (d.gpsid) { const q = placeById(d.gpsid); if (q) { gps(q.x, q.z, q.name); close(); } return; }
    if (d.mis) { const M = window.__fwMis, r = M && M.phoneAct ? M.phoneAct(d.mis) : null; if (r === 'close') close(); else render(); return; }
    if (d.carwp) { const [x, z] = d.carwp.split(',').map(Number); gps(x, z, d.carn || 'ton véhicule'); close(); return; }
  }
  function open(k) {
    if (photoOn) photoMode(false);
    isOpen = true; phEl.hidden = false; back.hidden = !COARSE;
    if (k) { app = k; sub = null; } else if (app === 'photo') app = 'home';
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { }
    render();
  }
  function close(keepPhoto) {
    isOpen = false; phEl.hidden = true; back.hidden = true;
    if (!keepPhoto && photoOn) photoMode(false);
  }
  function toggle() { if (isOpen) close(); else open(); }
  function veil(e, title, text) {
    const v = root.querySelector('.veil');
    if (!e) { v.hidden = true; return; }
    v.querySelector('.e').textContent = e; v.querySelector('h3').textContent = title || ''; v.querySelector('p').textContent = text || '';
    v.hidden = false;
  }

  phEl.addEventListener('click', onClick);
  // la molette fait défiler les catégories de côté
  phEl.addEventListener('wheel', e => { const c = e.target && e.target.closest && e.target.closest('.chips'); if (c && Math.abs(e.deltaY) > Math.abs(e.deltaX) && c.scrollWidth > c.clientWidth) { c.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  root.querySelector('.bar').addEventListener('click', () => { if (app === 'home') close(); else { app = 'home'; sub = null; render(); } });
  back.addEventListener('click', () => close());
  btn.addEventListener('click', e => { e.preventDefault(); toggle(); });
  root.querySelector('.pm .shoot').addEventListener('click', e => { e.stopPropagation(); takePhoto(); });
  root.querySelector('.pm .x').addEventListener('click', e => { e.stopPropagation(); photoMode(false); });
  root.querySelector('.pm .last').addEventListener('click', e => { e.stopPropagation(); photoMode(false); open('galerie'); });
  for (const el of [btn, phEl, back, root.querySelector('.pm')]) for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  // clavier : O ouvre et ferme ; Échap ferme (sans ouvrir la pause) ; Entrée prend la photo
  addEventListener('keydown', e => {
    if (e.repeat) return;
    const tag = (e.target && e.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (photoOn) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopImmediatePropagation(); takePhoto(); return; }
      if (e.code === 'Escape' || e.code === 'KeyO') { e.preventDefault(); e.stopImmediatePropagation(); photoMode(false); return; }
      return;
    }
    if (e.code === 'KeyO') {
      const pz = document.getElementById('pause'), cs = document.getElementById('charsel');
      if ((pz && !pz.hidden) || (cs && !cs.hidden)) return;
      e.preventDefault(); toggle(); return;
    }
    if (isOpen && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
  }, true);

  /* ------------------------------------------------ la boucle (quelques fois par seconde) -------- */
  let friendT = 75 + rnd() * 45, postT = 40 + rnd() * 40, likeT = 0, lastT = performance.now(), wanted0 = 0, built = false, mounted = false;
  function tick() {
    const now = performance.now(), dt = Math.min(2, (now - lastT) / 1000); lastT = now;
    if (!mounted && document.body) { document.head.appendChild(pageCss); document.body.appendChild(host); mounted = true; }
    const g = game();
    const hud = document.getElementById('hud');
    const playing = !!(g && g.player && hud && !hud.hidden);
    const pz = document.getElementById('pause'), paused = !!(pz && !pz.hidden);
    btn.hidden = !playing || photoOn || paused;
    if (paused && isOpen) close();
    if (!playing) return;
    if (!built) { built = hookToasts(); if (!built) return; if (!S.msgs.length) firstRun(); badge(); }
    dayTick(); moneyTick(); assistTick(dt);
    if (!paused && !busy) {
      friendT -= dt; postT -= dt;
      const E = eco(), job = E && E.state && E.state.job;
      if (friendT <= 0) { friendT = 300 + rnd() * 200; if (!job && !S.msgs.some(m => FRIENDS.includes(m.from) && !m.read)) friendNow(); }
      if (postT <= 0) { postT = 150 + rnd() * 150; ambientNow(); }
      let w = 0; try { w = E ? E.state.wanted : 0; } catch (e) { }
      if (w > 0 && wanted0 === 0 && rnd() < 0.7) post(NEWS, '🚨 Course-poursuite en ville : la police poursuit un suspect, restez prudents');
      wanted0 = w;
    }
    // les « j'aime » arrivent peu à peu sur tes photos publiées
    likeT -= dt;
    if (likeT <= 0) {
      likeT = 4;
      for (const p of S.posts) if (p.mine && p.grow > 0) { const k = Math.min(p.grow, 1 + Math.floor(rnd() * 5)); p.likes += k; p.grow -= k; dirty = true; if (isOpen && app === 'echos') render(); }
    }
    if (isOpen) { tmEl.textContent = hm(clock()); if ((app === 'depannage' && ASSIST.job) || (app === 'missions' && window.__fwMis && window.__fwMis.active)) render(); }
    if (dirty) save();
  }
  function firstRun() {
    msg('banque', 'Bienvenue ! Ton compte est ouvert. Paiement par carte partout en ville, retraits aux distributeurs 🏧.', null, true);
    msg('lea', 'Salut ! Tu as vu, on a tous un téléphone maintenant 📱 Ouvre les Plans pour trouver ce que tu cherches, et le Taxi si tu ne veux pas conduire 🚕', null, true);
    post(NEWS, 'Bienvenue sur Échos, le fil d’actualité de la ville 📰');
    post(pick(USERS), 'Belle journée en ville aujourd’hui ☀️');
  }
  setInterval(() => { try { tick(); } catch (e) { if ((tick.err = (tick.err || 0) + 1) < 4) console.warn('fusion phone', e); } }, 500);

  window.__fwPhone = {
    open, close, toggle,
    // un message d'un contact (Marco, pour les missions de fusion/missions.js)
    msg: (from, text, at) => msg(from, text, at),
    get isOpen() { return isOpen; }, get app() { return app; },
    // les dernières nouvelles de la ville (comptes d'info, météo, trafic), pour la télé de ton loft
    // (pour la télé du loft : les nouvelles, la météo et le trafic, sans les messages sur l'appli elle-même)
    news: n => S.posts.filter(p => (p.u === NEWS[0] || p.u === METEO[0] || p.u === TRAFIC[0]) && !/Échos/.test(p.text)).slice(-(n || 3)).reverse()
      .map(p => ({ u: p.u, ch: p.u === NEWS[0] ? 'Ville-Info' : p.u === METEO[0] ? 'Météo' : 'Info trafic', av: p.av, text: p.text, h: hm(p.h) })),
    get state() { return { open: isOpen, app, sub, day: S.day, unread: unread(), msgs: S.msgs.length, posts: S.posts.length, ops: S.ops.length, photos: photos.length, photo: photoOn, busy, assist: ASSIST.job ? { kind: ASSIST.job.kind, left: Math.ceil(ASSIST.job.left) } : null, rides: RIDE.n, lastRide: RIDE.last, btn: !btn.hidden }; },
    test: {
      root: () => root, render, openApp, whereAmI, click: sel => { const el = root.querySelector(sel); if (!el) return false; el.click(); return true; },
      html: () => body.innerHTML, text: () => body.innerText,
      msgs: () => S.msgs.slice(), posts: () => S.posts.slice(), ops: () => S.ops.slice(), photos: () => photos.map(p => ({ id: p.id, where: p.where, pub: !!p.pub, len: p.img.length })), photoImg: id => { const p = photos.find(q => q.id === id); return p ? p.img : null; },
      friendNow, ambientNow, places: (k, n) => nearest(k, n).map(q => ({ name: q.name, x: Math.round(q.x * 10) / 10, z: Math.round(q.z * 10) / 10, d: Math.round(q.d) })),
      fare, routeLen, ride, assistCall, assistInfo, takePhoto, photoMode, publish: id => publish(photos.find(p => p.id === id)), weather, sunTimes,
      finishAssist() { if (ASSIST.job) ASSIST.job.left = 0.01; },
      day: () => S.day, onToast,
    },
  };
})();
