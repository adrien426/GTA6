/* Monde Fusion : l'argent, les banques et les commerces, comme dans la vraie vie.
   - Ton argent : du liquide (en haut à droite) et un compte en banque (la carte). Tout se paie : armes, munitions,
     gilet, casque, silencieux, réparations au garage, cafés, courses, soins à l'hôpital, amendes.
   - Quatre banques : la Banque Centrale (un coffre énorme : 250 millions de dollars), la Banque Atlas,
     le Crédit Palm Key et la Banque de l'Ouest (beaucoup moins riches). Au guichet et aux distributeurs,
     on retire ou on dépose la somme que l'on choisit.
   - Le braquage : arme en main, on perce le coffre (l'alarme sonne, la police arrive), on choisit combien prendre
     et on remplit le sac. Le butin est à toi une fois la police semée ; arrêté ou mort, tu le perds.
   - Cafés et épiceries : manger et boire rend de la santé ; la caisse peut aussi être braquée.
   - Un métier honnête : livreur. Une commande prise au comptoir, le GPS jusqu'à l'adresse, payé à l'arrivée.
   - Armureries : armes, munitions, gilet, casque et silencieux se paient (prix proches des vrais).
   - Hôpital Central et Clinique de l'Ouest : soins payants ; après une mort, on se réveille à l'hôpital le plus
     proche avec la facture.
   - Police : une arrestation coûte une amende. Base militaire Omega : les armes du stand et de la bataille sont
     prêtées par l'armée et rendues en sortant de la base.
   - Radars automatiques (avenue, ponts) et radar de feu rouge : amende et points selon le barème français ;
     le permis à points (12), récupérés un par jour sans infraction ou par un stage à l'auto-école.
   Tous les bâtiments sont fusionnés par matériau (les extérieurs ensemble, chaque intérieur à part, allumé
   seulement de près) ; leurs murs ont une seule collision par quartier. */
(function () {
  'use strict';
  if (window.__fwEco || /[?&]noeco=1/.test(location.search)) return;

  const PHONE = matchMedia('(pointer: coarse)').matches;
  const game = () => window.__game || null;
  const player = () => { const g = game(); return g && g.player; };
  function toast(s) { const g = game(); if (g && g.map && g.map.showToast) g.map.showToast(s); }
  function later(ms, s) { setTimeout(() => toast(s), ms); }
  const money = n => Math.round(n).toLocaleString('fr-FR') + ' $';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ------------------------------------------------ l'argent du joueur -------------------------- */
  const KEY = 'fw-eco';
  let FRESH = false;                               // première partie : on présente l'argent
  try { FRESH = !localStorage.getItem(KEY); } catch (e) {}
  const S = (() => {
    // cars : les véhicules achetés (leur identifiant), garage : la voiture du garage du jeu déjà donnée
    // fuel : l'essence de tes véhicules (litres), can : le bidon que tu portes ('' , 'essence' ou 'gazole')
    // tune : la préparation de tes véhicules à l'atelier { c: peinture '#rrggbb', e: moteur, b: freins, t: pneus, g: boîte }
    // taxi : tes courses de taxi ou de VTC { n : nombre, earned : gagné, stars : total des étoiles, best : la plus chère }
    // permis : { pts : points (12), inval : invalidé, prob : probatoire, n : infractions, fines : amendes payées,
    //            day : jours de jeu passés, stage : le jour du dernier stage, today : une infraction aujourd'hui, last }
    // needs : la faim et la fatigue { food : 0 à 100 (100 = rassasié), energy : 0 à 100 (100 = reposé) }
    const s = { cash: 5000, bank: 25000, bag: 0, bagFrom: '', vault: {}, till: {}, sup: [], loan: [], cars: [], garage: 0, fuel: {}, can: '', tune: {}, taxi: {}, permis: {}, home: {}, needs: {}, bus: {}, t: Date.now() };
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && typeof d === 'object') for (const k in s) if (d[k] != null && typeof d[k] === typeof s[k]) s[k] = d[k];
    } catch (e) {}
    if (!Array.isArray(s.sup)) s.sup = [];
    if (!Array.isArray(s.loan)) s.loan = [];
    if (!Array.isArray(s.cars)) s.cars = [];
    if (!s.fuel || typeof s.fuel !== 'object' || Array.isArray(s.fuel)) s.fuel = {};
    if (s.can !== 'essence' && s.can !== 'gazole') s.can = '';
    if (!s.tune || typeof s.tune !== 'object' || Array.isArray(s.tune)) s.tune = {};
    for (const id of Object.keys(s.tune)) {
      const t = s.tune[id];
      if (!t || typeof t !== 'object') { delete s.tune[id]; continue; }
      s.tune[id] = { c: typeof t.c === 'string' && /^#[0-9a-f]{6}$/i.test(t.c) ? t.c.toLowerCase() : '', e: clamp(t.e | 0, 0, 3), b: clamp(t.b | 0, 0, 2), t: clamp(t.t | 0, 0, 2), g: clamp(t.g | 0, 0, 1) };
    }
    { const x = s.taxi && typeof s.taxi === 'object' && !Array.isArray(s.taxi) ? s.taxi : {}; s.taxi = { n: Math.max(0, x.n | 0), earned: Math.max(0, +x.earned || 0), stars: Math.max(0, +x.stars || 0), best: Math.max(0, +x.best || 0) }; }
    {
      const x = s.permis && typeof s.permis === 'object' && !Array.isArray(s.permis) ? s.permis : {};
      const pts = typeof x.pts === 'number' && isFinite(x.pts) ? clamp(Math.round(x.pts), 0, 12) : 12;
      s.permis = { pts, inval: pts <= 0, prob: !!x.prob, n: Math.max(0, x.n | 0), fines: Math.max(0, +x.fines || 0), day: Math.max(0, x.day | 0), stage: typeof x.stage === 'number' ? x.stage | 0 : -1, today: x.today ? 1 : 0, last: typeof x.last === 'string' ? x.last.slice(0, 160) : '' };
    }
    {
      // home : ton logement à la Résidence Les Palmiers { st : '' (aucun), 'rent' (locataire) ou 'own' (propriétaire),
      //        since : le jour d'entrée, unpaid : loyers impayés (au 3e, le bail est résilié), safe : l'argent du coffre-fort,
      //        fridge : les repas du frigo, dep : le dépôt de garantie }
      const x = s.home && typeof s.home === 'object' && !Array.isArray(s.home) ? s.home : {};
      const st = x.st === 'rent' || x.st === 'own' ? x.st : '';
      s.home = { st, since: Math.max(0, x.since | 0), unpaid: st === 'rent' ? clamp(x.unpaid | 0, 0, 2) : 0, safe: Math.max(0, Math.round(+x.safe || 0)), fridge: clamp(x.fridge | 0, 0, 12), dep: st === 'rent' ? Math.max(0, Math.round(+x.dep || 0)) : 0 };
    }
    {
      const x = s.needs && typeof s.needs === 'object' && !Array.isArray(s.needs) ? s.needs : {};
      const num = (v, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, 0, 100) : d);
      s.needs = { food: num(x.food, 80), energy: num(x.energy, 85) };
    }
    {
      // bus : tes trajets { n : nombre, pass : le jour (de jeu) du pass journée, spent : dépensé }
      const x = s.bus && typeof s.bus === 'object' && !Array.isArray(s.bus) ? s.bus : {};
      s.bus = { n: Math.max(0, x.n | 0), pass: typeof x.pass === 'number' && isFinite(x.pass) ? x.pass | 0 : -1, spent: Math.max(0, +x.spent || 0) };
    }
    if (!(s.cash >= 0)) s.cash = 0;
    if (!(s.bank >= 0)) s.bank = 0;
    return s;
  })();
  let dirty = false, saveT = 0;
  function save() { try { S.t = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} dirty = false; }
  function changed(delta) { dirty = true; HUD.refresh(delta); }
  const canPay = p => S.cash + S.bank >= p;
  // payer : le liquide d'abord, puis la carte (le compte)
  function pay(p, what) {
    p = Math.round(p);
    if (p <= 0) return true;
    if (!canPay(p)) { toast('💸 Pas assez d’argent' + (what ? ' pour ' + what : '') + ' : il manque ' + money(p - S.cash - S.bank)); sound('no'); return false; }
    const c = Math.min(S.cash, p);
    S.cash -= c; S.bank -= p - c;
    changed(-p); sound('pay');
    return true;
  }
  // une facture ou une amende : on prend ce qu'il y a
  function charge(p) {
    p = Math.round(p);
    const c = Math.min(S.cash, p), b = Math.min(S.bank, p - c);
    S.cash -= c; S.bank -= b;
    changed(-(c + b));
    return c + b;
  }
  function earn(p, toBank) { p = Math.round(p); if (p <= 0) return; if (toBank) S.bank += p; else S.cash += p; changed(p); sound('cash'); }

  /* ------------------------------------------------ petits sons (courts, pas de bruit de fond) -- */
  let AC = null;
  function sound(kind, vol) {
    try { if (localStorage.getItem('kit-sound') === 'off') return; } catch (e) {}
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const t0 = AC.currentTime, out = AC.createGain();
      out.gain.value = (kind === 'alarm' ? 0.05 : 0.06) * (vol == null ? 1 : clamp(vol, 0, 1)); out.connect(AC.destination);
      const tone = (f, a, d, type) => {
        const o = AC.createOscillator(), g = AC.createGain();
        o.type = type || 'sine'; o.frequency.value = f; o.connect(g); g.connect(out);
        g.gain.setValueAtTime(0, t0 + a); g.gain.linearRampToValueAtTime(1, t0 + a + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + a + d);
        o.start(t0 + a); o.stop(t0 + a + d + 0.02);
      };
      if (kind === 'pay') { tone(1320, 0, 0.12); tone(1760, 0.08, 0.2); }
      else if (kind === 'cash') { tone(988, 0, 0.1); tone(1319, 0.07, 0.12); tone(1976, 0.14, 0.25); }
      else if (kind === 'no') tone(220, 0, 0.18, 'triangle');
      else if (kind === 'alarm') for (let i = 0; i < 6; i++) tone(i % 2 ? 660 : 880, i * 0.3, 0.26, 'square');
      else if (kind === 'lock') { tone(1900, 0, 0.03, 'square'); tone(1250, 0.07, 0.045, 'square'); }
      else if (kind === 'flash') { tone(2400, 0, 0.035, 'square'); tone(1500, 0.05, 0.06, 'square'); }
      else if (kind === 'drop') { tone(170, 0, 0.08, 'square'); tone(115, 0.06, 0.12, 'triangle'); }
      else if (kind === 'shake') { tone(95, 0, 0.1, 'square'); tone(75, 0.09, 0.12, 'square'); tone(88, 0.2, 0.1, 'square'); }
      // le bus : la sonnette d'arrêt, les portes (un court souffle d'air), le klaxon, le bip de fermeture
      else if (kind === 'ding') { tone(1046.5, 0, 0.35); tone(784, 0.22, 0.5); }
      else if (kind === 'horn') { tone(311, 0, 0.32, 'sawtooth'); tone(392, 0, 0.32, 'sawtooth'); tone(311, 0.42, 0.22, 'sawtooth'); tone(392, 0.42, 0.22, 'sawtooth'); }
      else if (kind === 'beep') { for (let i = 0; i < 3; i++) tone(1250, i * 0.16, 0.09, 'square'); }
      // les missions (fusion/missions.js) : le départ, un nouvel objectif, un point de passage, le compte à rebours, réussie, échouée
      else if (kind === 'mstart') { tone(523, 0, 0.14, 'triangle'); tone(784, 0.11, 0.26, 'triangle'); }
      else if (kind === 'obj') { tone(1175, 0, 0.07); tone(1568, 0.06, 0.12); }
      else if (kind === 'cp') { tone(1568, 0, 0.08); tone(2093, 0.06, 0.16); }
      else if (kind === 'count') tone(880, 0, 0.18, 'square');
      else if (kind === 'go') tone(1760, 0, 0.5, 'square');
      else if (kind === 'mpass') { [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.16, 'triangle')); tone(1046, 0.36, 0.7, 'triangle'); tone(1318, 0.36, 0.7); }
      else if (kind === 'mfail') { tone(392, 0, 0.26, 'triangle'); tone(311, 0.22, 0.3, 'triangle'); tone(233, 0.46, 0.65, 'triangle'); }
      else if (kind === 'busdoor') {
        const n = Math.floor(AC.sampleRate * 0.42), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) { const k = i / n; d[i] = (Math.random() * 2 - 1) * (k < 0.06 ? k / 0.06 : Math.pow(1 - k, 2.2)) * 0.5; }
        const src = AC.createBufferSource(), f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.7;
        src.buffer = buf; src.connect(f); f.connect(out); src.start(t0); src.stop(t0 + 0.45);
      }
    } catch (e) {}
  }

  /* ------------------------------------------------ prix ---------------------------------------- */
  // armes : prix d'achat (en dollars) ; les munitions coûtent environ 8 % de l'arme
  const PRICE = {
    fists: 0, pistol: 650, glock: 550, revolver: 1200, smg: 2400, smg2: 2100, rifle: 3800, carbine: 4200, aug: 5500,
    m16: 4800, m4: 5200, mp7: 2900, shotgun: 1600, pump: 2300, sniper: 9500, sniper2: 18000, flamethrower: 25000,
    minigun: 85000, rail: 250000, bat: 60, knife: 120, katana: 900,
  };
  const ARMOUR = { vest: 1200, helmet: 450 };
  const SUPPRESSOR = 750;
  const priceOf = d => (d && PRICE[d.id] != null ? PRICE[d.id] : 1500);
  const ammoOf = d => (!d || !d.model || d.melee ? 0 : Math.max(40, Math.round(priceOf(d) * 0.08 / 10) * 10));
  // (f : ce que ça remplit le ventre 🍔, e : la forme ⚡ ; voir « la vie de tous les jours »)
  const MENUS = {
    cafe: [
      { n: 'Expresso', d: '+4 santé', p: 3, hp: 4, e: 18 }, { n: 'Cappuccino', d: '+6 santé', p: 5, hp: 6, f: 4, e: 15 },
      { n: 'Café latte glacé', d: '+6 santé', p: 6, hp: 6, f: 4, e: 14 }, { n: 'Thé à la menthe', d: '+5 santé', p: 4, hp: 5, e: 8 },
      { n: 'Croissant', d: '+6 santé', p: 3, hp: 6, f: 14 }, { n: 'Muffin aux myrtilles', d: '+8 santé', p: 4, hp: 8, f: 16 },
      { n: 'Sandwich club', d: '+18 santé', p: 9, hp: 18, f: 40 }, { n: 'Bagel au saumon', d: '+20 santé', p: 11, hp: 20, f: 45 },
    ],
    // le diner américain : café à volonté, pancakes, burgers
    diner: [
      { n: 'Café filtre (à volonté)', d: '+3 santé', p: 2, hp: 3, e: 16 }, { n: 'Pancakes au sirop d’érable', d: '+10 santé', p: 7, hp: 10, f: 30 },
      { n: 'Œufs, bacon et toasts', d: '+14 santé', p: 9, hp: 14, f: 40 }, { n: 'Burger frites', d: '+18 santé', p: 12, hp: 18, f: 55 },
      { n: 'Hot-dog', d: '+10 santé', p: 5, hp: 10, f: 30 }, { n: 'Salade César', d: '+16 santé', p: 10, hp: 16, f: 35 },
      { n: 'Milk-shake vanille', d: '+6 santé', p: 6, hp: 6, f: 15, e: 4 }, { n: 'Tarte aux pommes', d: '+6 santé', p: 4, hp: 6, f: 18 },
    ],
    // la brasserie (on mange assis : fusion/eco.js, openResto)
    resto: [
      { n: 'Menu du jour', d: 'entrée, plat, dessert · +32 santé', p: 24, hp: 32, f: 90, e: 6 }, { n: 'Steak frites, sauce au poivre', d: '+24 santé', p: 19, hp: 24, f: 65 },
      { n: 'Poisson du jour, légumes de saison', d: '+26 santé', p: 21, hp: 26, f: 55 }, { n: 'Blanquette de veau, riz', d: '+24 santé', p: 18, hp: 24, f: 62 },
      { n: 'Salade niçoise', d: '+18 santé', p: 14, hp: 18, f: 40 }, { n: 'Croque-monsieur, salade verte', d: '+14 santé', p: 11, hp: 14, f: 42 },
      { n: 'Soupe à l’oignon gratinée', d: '+14 santé', p: 9, hp: 14, f: 30 }, { n: 'Crème brûlée et café', d: '+8 santé', p: 9, hp: 8, f: 18, e: 14 },
    ],
    // la boulangerie
    bakery: [
      { n: 'Baguette tradition', d: '+6 santé', p: 2, hp: 6, f: 18 }, { n: 'Croissant pur beurre', d: '+6 santé', p: 2, hp: 6, f: 14, e: 3 },
      { n: 'Pain au chocolat', d: '+7 santé', p: 2, hp: 7, f: 16, e: 4 }, { n: 'Éclair au chocolat', d: '+6 santé', p: 4, hp: 6, f: 15, e: 5 },
      { n: 'Sandwich jambon-beurre', d: '+16 santé', p: 5, hp: 16, f: 40 }, { n: 'Quiche lorraine', d: '+16 santé', p: 5, hp: 16, f: 38 },
      { n: 'Tarte aux fraises', d: '+8 santé', p: 4, hp: 8, f: 20 }, { n: 'Formule midi', d: 'sandwich, boisson, dessert · +24 santé', p: 9, hp: 24, f: 60, e: 6 },
    ],
    grocery: [
      { n: 'Bouteille d’eau', d: '+4 santé', p: 2, hp: 4, f: 3, e: 3 }, { n: 'Soda', d: '+5 santé', p: 2, hp: 5, f: 4, e: 6 },
      { n: 'Boisson énergisante', d: '+4 santé', p: 3, hp: 4, e: 30 },
      { n: 'Chips', d: '+7 santé', p: 3, hp: 7, f: 12 }, { n: 'Barre chocolatée', d: '+6 santé', p: 2, hp: 6, f: 10, e: 4 },
      { n: 'Fruits frais', d: '+10 santé', p: 4, hp: 10, f: 15 }, { n: 'Sandwich', d: '+16 santé', p: 6, hp: 16, f: 35 },
      { n: 'Plat cuisiné', d: '+25 santé', p: 9, hp: 25, f: 55 },
      { n: 'Bandages', d: 'arrête les saignements', p: 15, bleed: true },
      { n: 'Trousse de secours', d: '+50 santé, arrête les saignements', p: 60, hp: 50, bleed: true },
    ],
  };
  // les banques : ce qu'il y a dans le coffre, la vitesse pour remplir le sac, les étoiles de police
  const BANKS = {
    centrale: { name: 'Banque Centrale', vault: 250000000, rate: 1000000, stars: [3, 5], teller: 45000, presets: [1000000, 10000000, 50000000, 100000000] },
    atlas: { name: 'Banque Atlas', vault: 6500000, rate: 200000, stars: [2, 4], teller: 18000, presets: [100000, 500000, 1000000, 3000000] },
    palmkey: { name: 'Crédit Palm Key', vault: 1800000, rate: 90000, stars: [2, 4], teller: 9000, presets: [50000, 200000, 500000, 1000000] },
    ouest: { name: 'Banque de l’Ouest', vault: 420000, rate: 35000, stars: [1, 3], teller: 5000, presets: [20000, 50000, 100000, 200000] },
  };
  for (const id in BANKS) if (!(S.vault[id] >= 0)) S.vault[id] = BANKS[id].vault;
  // le coffre se remplit avec le temps (plein en 2 heures de jeu réel)
  function refill(sec) {
    for (const id in BANKS) { const B0 = BANKS[id]; S.vault[id] = Math.min(B0.vault, (S.vault[id] || 0) + B0.vault * sec / 7200); }
  }
  refill(Math.max(0, (Date.now() - (S.t || Date.now())) / 1000));
  if (S.bag > 0) { S.cash += S.bag; S.bag = 0; setTimeout(() => toast('💰 Le butin caché est récupéré : ' + money(S.cash)), 9000); }

  /* ------------------------------------------------ l'affichage de l'argent ---------------------- */
  const CSS = '#eco-bus{position:absolute;left:50%;top:12px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:7px 14px 7px 8px;border-radius:12px;background:#0b0f12e8;color:#ffb300;box-shadow:0 4px 16px #0008;pointer-events:none;white-space:nowrap;max-width:92vw;z-index:4}' +
    '#eco-bus[hidden]{display:none}#eco-bus b{flex:none;width:30px;height:30px;border-radius:8px;background:#00897b;color:#fff;font:900 18px system-ui,sans-serif;display:flex;align-items:center;justify-content:center}' +
    '#eco-bus div{min-width:0}#eco-bus span{display:block;font:800 14px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.6px;overflow:hidden;text-overflow:ellipsis}' +
    '#eco-bus small{display:block;font:600 12.5px system-ui,sans-serif;color:#e6edf1;margin-top:2px;overflow:hidden;text-overflow:ellipsis}#eco-bus i{font:800 12.5px system-ui,sans-serif;font-style:normal;color:#ff8a65}#eco-bus i[hidden]{display:none}' +
    '@media (max-width:640px){#eco-bus{top:92px;left:136px;right:88px;transform:none;max-width:none;padding:5px 10px 5px 6px}#eco-bus b{width:26px;height:26px;font-size:15px}#eco-bus span{font-size:12px;letter-spacing:.3px}#eco-bus small{font-size:11.5px}}' +
    '#eco-money{position:absolute;right:14px;top:58px;text-align:right;pointer-events:none;line-height:1.15;text-shadow:0 1px 2px #000,0 0 8px #000b}' +
    '#eco-money b{display:block;font:900 22px system-ui,sans-serif;color:#8fe39a;letter-spacing:.2px}' +
    '#eco-money span{display:block;font:700 12px system-ui,sans-serif;color:#eef3ef}' +
    '#eco-money span.bag{color:#ffcf5c;font-size:13px}' +
    '#eco-money span.job{color:#9fd3ff;font-size:12.5px;max-width:250px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-left:auto}' +
    '#eco-money span.job.late{color:#ff8a80}' +
    '#eco-money i{display:block;height:18px;font:800 15px system-ui,sans-serif;font-style:normal;opacity:0;transition:opacity .5s}' +
    '#eco-money i.on{opacity:1}#eco-money i.minus{color:#ff8a80}#eco-money i.plus{color:#a5f3b0}' +
    '@media (pointer:coarse){#eco-money{top:54px;right:10px}#eco-money b{font-size:18px}}' +
    '#eco-panel{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:flex-start;padding:12px max(12px,env(safe-area-inset-left));pointer-events:none}' +
    '#eco-panel[hidden]{display:none}' +
    '@media (min-width:760px){body.eco-open #toast{left:calc(max(12px,env(safe-area-inset-left)) + 412px);right:calc(max(12px,env(safe-area-inset-right)) + 64px);transform:none;width:fit-content;margin:0 auto}}' +
    '#eco-panel .box{pointer-events:auto;width:min(400px,94vw);max-height:min(88vh,660px);display:flex;flex-direction:column;background:#0d1117f0;color:#f2f4f7;border-radius:14px;box-shadow:0 10px 40px #000a;overflow:hidden;font-family:system-ui,sans-serif}' +
    '#eco-panel .hd{padding:12px 12px 10px 16px;background:var(--c,#1565c0);display:flex;align-items:center;gap:10px}' +
    '#eco-panel .hd div{flex:1;min-width:0}#eco-panel .hd b{display:block;font:800 18px system-ui,sans-serif}' +
    '#eco-panel .hd small{display:block;font:600 12px system-ui,sans-serif;opacity:.88;margin-top:2px}' +
    '#eco-panel .x{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:#0005;color:#fff;font-size:16px;cursor:pointer}' +
    '#eco-panel .bd{overflow:auto;padding:6px}' +
    '#eco-panel .it{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:left;padding:10px;margin:2px 0;border:0;border-radius:9px;background:#ffffff0f;color:inherit;font:600 14px system-ui,sans-serif;cursor:pointer}' +
    '#eco-panel .it:hover,#eco-panel .it:focus-visible{background:#ffffff2b;outline:none}' +
    '#eco-panel .it[aria-disabled=true]{opacity:.45}' +
    '#eco-panel .it .k{flex:none;width:20px;height:20px;border-radius:5px;background:#ffffff1f;font:700 11px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;opacity:.8}' +
    '#eco-panel .it .n{flex:1;min-width:0}#eco-panel .it .n small{display:block;font:500 12px system-ui,sans-serif;opacity:.72;margin-top:2px}' +
    '#eco-panel .it .p{flex:none;font:800 14px system-ui,sans-serif;color:#8fe39a;white-space:nowrap}#eco-panel .it .p.r{color:#ff8a80}' +
    '#eco-panel .ft{padding:9px 14px;border-top:1px solid #ffffff1a;font:600 12.5px system-ui,sans-serif;display:flex;justify-content:space-between;gap:8px}' +
    '#eco-panel .note{padding:8px 12px 4px;font:500 12.5px system-ui,sans-serif;opacity:.85;line-height:1.4}' +
    '#eco-panel .amt{padding:8px 10px 2px}#eco-panel .amt label{display:block;font:700 13px system-ui,sans-serif;opacity:.85}' +
    '#eco-panel .amt .val{font:900 28px system-ui,sans-serif;text-align:center;color:#8fe39a;margin:6px 0}' +
    '#eco-panel .amt input[type=range]{width:100%;accent-color:#4caf50}' +
    '#eco-panel .amt .row{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}' +
    '#eco-panel .amt .row button{padding:8px 10px;border-radius:8px;border:0;background:#ffffff22;color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer}' +
    '#eco-panel .amt .num{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:8px;border:1px solid #ffffff38;background:#0007;color:#fff;font:700 16px system-ui,sans-serif;text-align:center}' +
    '#eco-panel .ok{display:block;width:calc(100% - 16px);margin:8px;padding:12px;border-radius:10px;border:0;background:#2e7d32;color:#fff;font:800 15px system-ui,sans-serif;cursor:pointer}' +
    '#eco-panel .ok.red{background:#c62828}' +
    '#eco-bar{position:absolute;left:50%;top:30%;transform:translate(-50%);width:min(360px,82vw);padding:8px 12px 10px;border-radius:10px;background:#000b;color:#fff;font:700 13px system-ui,sans-serif;text-align:center;pointer-events:none}' +
    '#eco-bar[hidden]{display:none}#eco-bar div{height:8px;margin-top:6px;border-radius:5px;background:#ffffff26;overflow:hidden}' +
    '#eco-bar div i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffcf5c,#ff9800)}' +
    '#eco-sleep{position:fixed;inset:0;z-index:60;background:#000;opacity:0;pointer-events:none;transition:opacity .9s;display:flex;align-items:center;justify-content:center;color:#e8c46a;font:800 26px system-ui,sans-serif;text-align:center;padding:20px}' +
    '#eco-sleep.on{opacity:1;pointer-events:auto}' +
    '#eco-limit{position:absolute;right:8px;top:6px;display:flex;align-items:center;gap:3px;pointer-events:none}#eco-limit[hidden]{display:none}' +
    '#eco-limit b{display:flex;align-items:center;justify-content:center;width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:#fff;border:4px solid #d32f2f;color:#111;font:900 12px system-ui,sans-serif;text-shadow:none}' +
    '#eco-limit i{font-style:normal;font-size:15px;display:none}#eco-limit.cam i{display:inline}#eco-limit.over b{animation:ecoBlink .8s steps(2) infinite}' +
    '#eco-flash{position:fixed;inset:0;z-index:55;background:#fff;opacity:0;pointer-events:none}#eco-flash.on{animation:ecoFlash .45s ease-out}' +
    '@keyframes ecoFlash{0%{opacity:.5}100%{opacity:0}}@media (prefers-reduced-motion:reduce){#eco-flash.on{animation:none}}' +
    '#eco-keys{position:fixed;left:12px;top:34px;z-index:12;width:40px;height:40px;border-radius:50%;border:0;padding:0;background:#0d1117cc;color:#fff;font-size:18px;line-height:40px;cursor:pointer;box-shadow:0 2px 8px #0007;-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
    '#eco-fuel{display:flex;align-items:center;gap:6px;margin-top:4px;font:700 11px system-ui,sans-serif;letter-spacing:.05em}#eco-fuel[hidden]{display:none}' +
    '#eco-fuel .tank{width:90px;height:7px;border-radius:4px;background:#fff3;overflow:hidden}#eco-fuel .tank div{height:100%;width:50%;transition:width .4s}' +
    '#eco-fuel em{font-style:normal;min-width:40px;text-align:right}#eco-fuel.low span,#eco-fuel.low em{color:#ff8a80;animation:ecoBlink 1s steps(2) infinite}@keyframes ecoBlink{50%{opacity:.3}}' +
    '#eco-keys[hidden]{display:none}#eco-keys:focus-visible{outline:2px solid #8fe39a;outline-offset:2px}' +
    // la faim 🍔 et la forme ⚡ : deux petites jauges à droite de la mini-carte (sur téléphone : à droite de la barre de vie)
    '#eco-needs{position:absolute;left:204px;bottom:64px;display:flex;flex-direction:column;gap:4px;pointer-events:none}' +
    '#eco-needs div{display:flex;align-items:center;gap:4px;font:700 12px system-ui,sans-serif;line-height:1;text-shadow:0 1px 2px #000}' +
    '#eco-needs i{display:block;width:46px;height:7px;border-radius:4px;background:#0009;box-shadow:0 0 0 1px #0007;overflow:hidden}' +
    '#eco-needs i b{display:block;height:100%;border-radius:4px;background:#ffb74d;transition:width .5s}#eco-needs .e i b{background:#4fc3f7}' +
    '#eco-needs .low i b{background:#ef5350}#eco-needs .low span{animation:ecoBlink 1s steps(2) infinite}' +
    '@media (pointer: coarse){#eco-needs{left:138px;bottom:auto;top:156px;flex-direction:row;gap:8px}#eco-needs i{width:34px}}' +
    // les paupières qui tombent (à bout de forces) : elles se ferment et se rouvrent, sans flou
    '#eco-eyes{position:fixed;inset:0;z-index:7;pointer-events:none;display:none}#eco-eyes.on{display:block}' +
    '#eco-eyes i{position:absolute;left:-5%;right:-5%;height:0;background:#000}#eco-eyes i:first-child{top:0;border-radius:0 0 50% 50%/0 0 22% 22%}' +
    '#eco-eyes i:last-child{bottom:0;border-radius:50% 50% 0 0/22% 22% 0 0}#eco-eyes.on i{animation:ecoLid 1s ease-in-out}' +
    '@keyframes ecoLid{0%{height:0}38%{height:53%}62%{height:53%}100%{height:0}}';
  const HUD = (() => {
    let el = null, cashEl, bankEl, bagEl, jobEl, dEl, dT = 0, last = { c: -1, b: -1, g: -1 };
    function make() {
      const hud = document.getElementById('hud');
      if (!hud) return false;
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      el = document.createElement('div'); el.id = 'eco-money';
      el.innerHTML = '<b></b><span></span><span class="bag" hidden></span><span class="job" hidden></span><i></i>';
      cashEl = el.children[0]; bankEl = el.children[1]; bagEl = el.children[2]; jobEl = el.children[3]; dEl = el.children[4];
      hud.appendChild(el);
      const bar = document.createElement('div'); bar.id = 'eco-bar'; bar.hidden = true; bar.innerHTML = '<span></span><div><i></i></div>';
      hud.appendChild(bar);
      return true;
    }
    return {
      refresh(delta) {
        if (!el && !make()) return;
        const c = Math.round(S.cash), b = Math.round(S.bank), g = Math.round(S.bag);
        if (c !== last.c) cashEl.textContent = money(c);
        if (b !== last.b) bankEl.textContent = '🏦 ' + money(b);
        if (g !== last.g) { bagEl.hidden = g <= 0; bagEl.textContent = '💰 Sac : ' + money(g); }
        last = { c, b, g };
        if (delta) {
          dEl.textContent = (delta > 0 ? '+' : '−') + money(Math.abs(delta));
          dEl.className = 'on ' + (delta > 0 ? 'plus' : 'minus'); dT = 2.2;
        }
      },
      tick(dt) { if (dT > 0 && (dT -= dt) <= 0 && dEl) dEl.className = ''; },
      job(text, late) {
        if (!el && !make()) return;
        if (text == null) { jobEl.hidden = true; return; }
        jobEl.hidden = false;
        if (jobEl.textContent !== text) jobEl.textContent = text;
        jobEl.classList.toggle('late', !!late);
      },
      bar(text, k) {
        const bar = document.getElementById('eco-bar'); if (!bar) return;
        if (text == null) { bar.hidden = true; return; }
        bar.hidden = false; bar.children[0].textContent = text; bar.children[1].firstChild.style.width = Math.round(clamp(k, 0, 1) * 100) + '%';
      },
    };
  })();

  /* ------------------------------------------------ le panneau (menus, montant à choisir) -------- */
  const PANEL = (() => {
    let root = null, cfg = null, btns = [];
    function make() {
      root = document.createElement('section'); root.id = 'eco-panel'; root.hidden = true;
      root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
      root.innerHTML = '<div class="box"><div class="hd"><div><b></b><small></small></div><button class="x" type="button" aria-label="Fermer">✕</button></div><div class="bd"></div><div class="ft"><span></span><span></span></div></div>';
      document.body.appendChild(root);
      root.querySelector('.x').addEventListener('click', close);
      root.addEventListener('pointerdown', e => e.stopPropagation());
      // tant que le panneau est ouvert, le jeu ne voit pas le clavier (sauf les touches relâchées) :
      // on écoute avant tout le monde (Échap ferme le panneau sans ouvrir la pause)
      window.addEventListener('keydown', e => {
        if (root.hidden) return;
        e.stopImmediatePropagation();
        const inInput = e.target && e.target.tagName === 'INPUT';
        if (e.key === 'Escape' || (!inInput && (e.code === 'KeyF' || e.code === 'Backspace'))) { e.preventDefault(); close(); return; }
        if (inInput) { if (e.key === 'Enter') { e.preventDefault(); const ok = root.querySelector('.ok'); if (ok) ok.click(); } return; }
        if (/^Digit[1-9]$/.test(e.code)) { const b = btns[+e.code.slice(5) - 1]; if (b) { e.preventDefault(); b.click(); } return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const list = [...root.querySelectorAll('.bd button, .bd input')];
          const i = list.indexOf(document.activeElement);
          const n = list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
          if (n) n.focus();
        }
      }, true);
    }
    function head(c) {
      root.querySelector('.box').style.setProperty('--c', c.color || '#1565c0');
      root.querySelector('.hd b').textContent = c.title || '';
      root.querySelector('.hd small').textContent = c.sub || '';
      foot();
    }
    function foot() {
      if (!root) return;
      const f = root.querySelectorAll('.ft span');
      f[0].textContent = '💵 Liquide : ' + money(S.cash);
      f[1].textContent = '🏦 Compte : ' + money(S.bank);
    }
    function open(c) {
      if (!root) make();
      cfg = c; btns = [];
      head(c);
      const bd = root.querySelector('.bd'); bd.innerHTML = '';
      if (c.note) { const p = document.createElement('div'); p.className = 'note'; p.textContent = c.note; bd.appendChild(p); }
      if (c.amount) amount(bd, c.amount);
      for (const it of c.items || []) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'it';
        const k = btns.length + 1;
        b.innerHTML = '<span class="k">' + (k <= 9 ? k : '') + '</span><span class="n"></span><span class="p"></span>';
        b.querySelector('.n').textContent = it.name;
        if (it.desc) { const sm = document.createElement('small'); sm.textContent = it.desc; b.querySelector('.n').appendChild(sm); }
        const p = b.querySelector('.p');
        p.textContent = it.priceText != null ? it.priceText : it.price != null ? money(it.price) : '';
        if (it.red) p.classList.add('r');
        if (it.off) b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', () => {
          if (it.off) { if (typeof it.off === 'string') toast(it.off); sound('no'); return; }
          const keep = it.act && it.act();
          foot();
          if (keep === 'close' || (!keep && !c.stay)) close();
        });
        bd.appendChild(b); btns.push(b);
      }
      root.hidden = false; window.__fwEcoOpen = true; document.body.classList.add('eco-open');
      try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
      const first = root.querySelector('.amt .num') || btns[0];
      if (first && !PHONE) setTimeout(() => first.focus(), 30);
    }
    function amount(bd, a) {
      const box = document.createElement('div'); box.className = 'amt';
      const max = Math.max(0, Math.floor(a.max));
      let v = clamp(Math.round(a.value != null ? a.value : Math.min(max, 100)), a.min || 0, max);
      box.innerHTML = '<label></label><div class="val"></div><input type="range"><div class="row"></div><input class="num" type="number" inputmode="numeric">';
      box.querySelector('label').textContent = a.label + ' (maximum ' + money(max) + ')';
      const val = box.querySelector('.val'), rng = box.querySelector('input[type=range]'), num = box.querySelector('.num');
      rng.min = String(a.min || 0); rng.max = String(max); rng.step = String(a.step || Math.max(1, Math.round(max / 200)));
      num.min = String(a.min || 0); num.max = String(max); num.step = '1';
      const set = x => { v = clamp(Math.round(+x || 0), a.min || 0, max); val.textContent = money(v); rng.value = String(v); if (document.activeElement !== num) num.value = String(v); };
      rng.addEventListener('input', () => set(rng.value));
      num.addEventListener('input', () => { v = clamp(Math.round(+num.value || 0), a.min || 0, max); val.textContent = money(v); rng.value = String(v); });
      const row = box.querySelector('.row');
      for (const q of (a.presets || []).filter(q => q <= max).concat(['max'])) {
        const b = document.createElement('button'); b.type = 'button';
        b.textContent = q === 'max' ? 'Tout' : money(q);
        b.addEventListener('click', () => set(q === 'max' ? max : q));
        row.appendChild(b);
      }
      bd.appendChild(box);
      const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ok' + (a.red ? ' red' : '');
      ok.textContent = a.ok || 'Valider';
      ok.addEventListener('click', () => { if (v <= 0 && !a.zero) { sound('no'); return; } const keep = a.onOk(v); foot(); if (!keep) close(); });
      bd.appendChild(ok);
      set(v);
    }
    function close() {
      if (!root || root.hidden) return;
      root.hidden = true; window.__fwEcoOpen = false; cfg = null; document.body.classList.remove('eco-open');
      try { if (window.__kitB && __kitB.Ao) __kitB.Ao(); } catch (e) {}
    }
    return {
      open, close, foot,
      get isOpen() { return !!root && !root.hidden; },
      get state() { return root && !root.hidden ? { title: cfg && cfg.title, sub: root.querySelector('.hd small').textContent, items: btns.map(b => b.textContent), amount: !!root.querySelector('.amt') } : null; },
      click(i) { const b = btns[i]; if (b) b.click(); return !!b; },
      setAmount(v) { const n = root && root.querySelector('.amt .num'); if (!n) return false; n.value = String(v); n.dispatchEvent(new Event('input')); root.querySelector('.ok').click(); return true; },
    };
  })();

  /* ------------------------------------------------ ce que le jeu d'origine appelle ------------- */
  const kitSave = g => { try { localStorage.setItem('kit-weapons', JSON.stringify([...g.owned])); } catch (e) {} };
  function wTitle(t) { const e = document.getElementById('w-title'); if (e) e.textContent = t; }
  // armurerie (roue des armes en mode boutique, râteliers du stand) : acheter l'arme ou ses munitions
  function buyWeapon(def, owned) {
    const g = player();
    if (!def || !g) return true;
    const d = (window.__weapons || []).find(w => w.id === def.id) || def;
    if (d.id === 'fists') return true;
    if (owned && S.loan.indexOf(d.id) < 0) {
      if (d.melee || !d.model) { toast(d.name + ' : déjà à toi'); wTitle(d.name + ' : déjà à toi'); return false; }
      const i = (window.__weapons || []).indexOf(d), am = g.ammo && g.ammo[i];
      if (am && am.mag >= d.mag && am.reserve >= d.reserve) { toast(d.name + ' : munitions déjà pleines'); wTitle(d.name + ' : munitions déjà pleines'); return false; }
      if (!pay(ammoOf(d), 'les munitions')) { wTitle('Pas assez d’argent'); return false; }
      later(900, '🔫 Munitions ' + d.name + ' : −' + money(ammoOf(d)));
      return true;
    }
    if (!pay(priceOf(d), d.name)) { wTitle('Pas assez d’argent pour : ' + d.name); return false; }
    S.loan = S.loan.filter(x => x !== d.id);
    later(900, '🔫 ' + d.name + ' acheté : −' + money(priceOf(d)));
    return true;
  }
  const cardLabel = (d, owned) => (d.id === 'fists' ? 'Gratuit' : owned && S.loan.indexOf(d.id) < 0 ? (d.melee || !d.model ? 'Déjà à toi' : 'Munitions · ' + money(ammoOf(d))) : 'Acheter · ' + money(priceOf(d)));
  // l'étiquette d'un râtelier ou d'un équipement : son nom et son prix
  function tag(id, name) {
    const g0 = player();
    if (ARMOUR[id]) { const lv = g0 && g0.armour ? g0.armour[id] || 0 : 0; return lv >= 100 ? name : name + ' · ' + money(Math.max(50, Math.round(ARMOUR[id] * (1 - lv / 100)))); }
    if (id === 'suppressor') { const d = g0 && g0.weapon; return name + (d && (S.sup.indexOf(d.id) >= 0 || (g0.suppressors && g0.suppressors.has(d.id))) ? '' : ' · ' + money(SUPPRESSOR)); }
    const d = (window.__weapons || []).find(w => w.id === id), g = player();
    if (!d) return name;
    return name + ' · ' + money(g && g.owned && g.owned.has(id) && S.loan.indexOf(id) < 0 ? ammoOf(d) : priceOf(d));
  }
  function buyArmour(kind, name, level) {
    const full = ARMOUR[kind] || 500, p = Math.max(50, Math.round(full * (1 - (level || 0) / 100)));
    if (!pay(p, name)) return false;
    later(900, (kind === 'vest' ? '🦺 ' : '⛑️ ') + name + ' : −' + money(p));
    return true;
  }
  // le silencieux : payé une fois par arme
  function suppressor(g) {
    const d = g && g.weapon;
    if (!d) return;
    const had = g.suppressors && g.suppressors.has(d.id), bought = S.sup.indexOf(d.id) >= 0;
    if (!had && !bought && !canPay(SUPPRESSOR)) { toast('💸 Un silencieux coûte ' + money(SUPPRESSOR)); sound('no'); return; }
    g.toggleSuppressor().then(msg => {
      const now = g.suppressors && g.suppressors.has(d.id);
      if (!had && now && !bought) { pay(SUPPRESSOR, 'le silencieux'); S.sup.push(d.id); msg += ' · −' + money(SUPPRESSOR); dirty = true; }
      toast(msg);
    });
  }
  // le garage : la réparation se paie (selon les dégâts)
  let repairNoT = 0;
  function payRepair(car) {
    const p = Math.round(150 + clamp(car && car.damage || 0, 0, 1) * 2350);
    if (canPay(p)) { pay(p, 'la réparation'); later(1200, '🔧 Réparation : −' + money(p)); return true; }
    const now = performance.now();
    if (now > repairNoT) { repairNoT = now + 5000; toast('🔧 Réparation : ' + money(p) + ' · pas assez d’argent'); }
    return false;
  }
  // arrêté par la police : amende et butin saisi
  let chaseMax = 0;
  function arrested() {
    const stars = Math.max(1, chaseMax), fine = 500 * stars, lost = S.bag;
    S.bag = 0; S.bagFrom = '';
    const paid = charge(fine);
    chaseMax = 0;
    cancelJobs('arrest');
    stopDeliv(null);
    later(3200, '👮 Amende : ' + money(paid) + (lost > 0 ? ' · butin saisi : ' + money(lost) : ''));
  }
  // la base militaire prête ses armes (stand de tir, bataille) : rendues en sortant de la base
  function loan(id) {
    const g = player();
    if (!g || !g.owned || g.owned.has(id) || S.loan.indexOf(id) >= 0) return;
    S.loan.push(id); dirty = true;
  }
  const OMEGA = [634, 42, 1037, 97];
  function returnLoans(pos) {
    if (!S.loan.length || !pos) return;
    if (pos.x > OMEGA[0] - 25 && pos.x < OMEGA[2] + 25 && pos.z > OMEGA[1] - 25 && pos.z < OMEGA[3] + 25) return;
    const g = player(); if (!g || !g.owned) return;
    const W = window.__weapons || [], names = [];
    for (const id of S.loan) { if (g.owned.delete(id)) { const d = W.find(w => w.id === id); names.push(d ? d.name : id); } }
    S.loan = []; dirty = true; kitSave(g);
    if (g.weapon && !g.owned.has(g.weapon.id)) { try { g.selectWeapon(0); } catch (e) {} }
    if (names.length) toast('🪖 Armes de l’armée rendues en quittant la base : ' + names.join(', '));
  }

  /* ------------------------------------------------ la police ----------------------------------- */
  function wanted() { const K = window.__kitNPC; return K && K.Dm ? K.Dm.wanted || 0 : 0; }
  function setWanted(n) {
    const g = game(), P = g && g.police;
    if (P && typeof P.set === 'function') { if (n > (P.wanted || 0)) P.set(Math.min(5, n)); return; }
    const D = window.__kitNPC && window.__kitNPC.Dm;
    if (D && D.onAttacked && g) for (let i = 0; i < 6 && wanted() < n; i++) D.onAttacked({ role: 'civilian' }, g.player, true);
  }

  /* ------------------------------------------------ géométrie : tout fusionné ------------------- */
  let B = null, scene = null, V = null;
  const ACC = new Map(), COLS = {}, MAT = {}, SHADOW = new Set();
  let CUR = null;                                  // le bâtiment en construction
  function acc(cl, m) {
    cl = CUR && !m.ecExt ? 'in_' + CUR.id : 'ext';
    const k = cl + '|' + m.name; let a = ACC.get(k); if (!a) ACC.set(k, a = { cl, m, P: [], N: [], U: [], I: [] }); return a;
  }
  // un quadrilatère : p0 bas-gauche, p1 bas-droite, p2 haut-droite, p3 haut-gauche (vus de l'extérieur)
  function quad(a, p0, p1, p2, p3, n, uv) {
    const b = a.P.length / 3;
    a.P.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
    for (let i = 0; i < 4; i++) a.N.push(n[0], n[1], n[2]);
    a.U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    a.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  function addCol(cl, x0, y0, z0, x1, y1, z1) {
    const c = COLS[cl] || (COLS[cl] = { P: [], I: [] }), b = c.P.length / 3;
    c.P.push(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
    for (const i of [0, 2, 1, 0, 3, 2, 5, 6, 4, 4, 6, 7, 4, 7, 0, 0, 7, 3, 1, 2, 5, 5, 2, 6, 3, 7, 2, 2, 7, 6, 4, 0, 5, 5, 0, 1]) c.I.push(b + i);
  }
  // une boîte : o.t taille de répétition de la texture ([u, v] ou un nombre), o.skip faces à ne pas dessiner
  // ('x' +x, 'X' −x, 'z' +z, 'Z' −z, 't' dessus, 'b' dessous), o.face : texture posée face par face (façades),
  // o.uv : un rectangle fixe de texture, o.col : ajoute la collision
  function addBox(cl, m, x0, y0, z0, x1, y1, z1, o) {
    o = o || {};
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001 || z1 - z0 < 0.001) return;
    const a = acc(cl, m), t = o.t || 2, tu = Array.isArray(t) ? t[0] : t, tv = Array.isArray(t) ? t[1] : t, skip = o.skip || '';
    const F = (n, p0, p1, p2, p3, w, h, ub, vb) => {
      let uv;
      if (o.uv) uv = o.uv;
      else if (o.face) { const nb = Math.max(1, Math.round(w / (o.bay || 3))); uv = [0, 0, nb / 4, h / (tv * 4)]; }
      else uv = [ub / tu, vb / tv, (ub + w) / tu, (vb + h) / tv];
      quad(a, p0, p1, p2, p3, n, uv);
    };
    const W = x1 - x0, H = y1 - y0, Dz = z1 - z0, vo = o.vo || 0;
    if (skip.indexOf('x') < 0) F([1, 0, 0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], Dz, H, z0, y0 - vo);
    if (skip.indexOf('X') < 0) F([-1, 0, 0], [x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], Dz, H, -z1, y0 - vo);
    if (skip.indexOf('z') < 0) F([0, 0, 1], [x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], W, H, -x1, y0 - vo);
    if (skip.indexOf('Z') < 0) F([0, 0, -1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], W, H, x0, y0 - vo);
    if (skip.indexOf('t') < 0) F([0, 1, 0], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], W, Dz, x0, z0);
    if (skip.indexOf('b') < 0) F([0, -1, 0], [x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], W, Dz, -x1, z0);
    if (o.col) addCol(cl, x0, y0, z0, x1, y1, z1);
  }
  // un plan tourné vers n (vecteur unité), centre (cx, cy, cz), largeur w, hauteur h
  function addPlane(cl, m, cx, cy, cz, n, w, h, uv, up) {
    const u = up || (Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
    const r = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const hw = w / 2, hh = h / 2;
    const P = (sr, su) => [cx + r[0] * sr * hw + u[0] * su * hh, cy + r[1] * sr * hw + u[1] * su * hh, cz + r[2] * sr * hw + u[2] * su * hh];
    quad(acc(cl, m), P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), n, uv || [0, 0, 1, 1]);
  }
  // un cylindre (ou un cône) vertical
  function addCyl(cl, m, cx, y0, cz, y1, r0, r1, seg, o) {
    o = o || {};
    const a = acc(cl, m), n = seg || 12, tv = o.t || 1;
    if (r1 == null) r1 = r0;
    const slope = (r0 - r1) / Math.max(0.001, y1 - y0);
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      const s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1);
      const b = a.P.length / 3;
      a.P.push(cx + s1 * r0, y0, cz + c1 * r0, cx + s0 * r0, y0, cz + c0 * r0, cx + s0 * r1, y1, cz + c0 * r1, cx + s1 * r1, y1, cz + c1 * r1);
      const k = 1 / Math.hypot(1, slope);
      a.N.push(s1 * k, slope * k, c1 * k, s0 * k, slope * k, c0 * k, s0 * k, slope * k, c0 * k, s1 * k, slope * k, c1 * k);
      if (o.vfix != null) a.U.push((i + 1) / n, o.vfix, i / n, o.vfix, i / n, o.vfix, (i + 1) / n, o.vfix);
      else a.U.push((i + 1) / n, 0, i / n, 0, i / n, (y1 - y0) / tv, (i + 1) / n, (y1 - y0) / tv);
      a.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      if (o.top !== false && r1 > 0.001) {
        const c = a.P.length / 3;
        a.P.push(cx, y1, cz, cx + s1 * r1, y1, cz + c1 * r1, cx + s0 * r1, y1, cz + c0 * r1);
        a.N.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        if (o.vfix != null) a.U.push(0.02, o.vfix, 0.02, o.vfix, 0.02, o.vfix);
        else a.U.push(0.5, 0.5, 0.5 + s1 * 0.5, 0.5 + c1 * 0.5, 0.5 + s0 * 0.5, 0.5 + c0 * 0.5);
        a.I.push(c, c + 1, c + 2);
      }
    }
    if (o.col) addCol(cl, cx - Math.max(r0, r1), y0, cz - Math.max(r0, r1), cx + Math.max(r0, r1), y1, cz + Math.max(r0, r1));
  }
  let SUN = null;
  function finalize() {
    const made = [];
    SUN = scene.getLightByName ? scene.getLightByName('sun') : null;
    for (const a of ACC.values()) {
      if (!a.I.length) continue;
      const mesh = new B.Re('ec_' + a.cl + '_' + a.m.name, scene);
      mesh.setVerticesData('position', a.P); mesh.setVerticesData('normal', a.N); mesh.setVerticesData('uv', a.U);
      mesh.setIndices(a.P.length / 3 > 65000 ? Uint32Array.from(a.I) : a.I);
      mesh.material = a.m; mesh.isPickable = false; mesh.receiveShadows = !a.m.ecNoShadow;
      if (SHADOW.has(a.m) && B.shadow) B.shadow.addShadowCaster(mesh, false);
      if (SUN && (a.cl !== 'ext' || a.m.ecIndoor)) SUN.excludedMeshes.push(mesh);
      mesh.freezeWorldMatrix(); mesh.doNotSyncBoundingInfo = true;
      (CL[a.cl] || (CL[a.cl] = { meshes: [], r: null })).meshes.push(mesh);
      made.push(mesh);
    }
    ACC.clear();
    for (const cl in COLS) {
      const c = COLS[cl];
      if (!c.I.length) continue;
      const mesh = new B.Re('ec_' + cl + '_col', scene);
      mesh.setVerticesData('position', c.P); mesh.setIndices(c.I);
      mesh.isVisible = false; mesh.isPickable = false;
      new B.ha(mesh, B.Fa.MESH, { mass: 0, friction: 0.8, restitution: 0.05 }, scene);
      mesh.freezeWorldMatrix();
    }
    return made;
  }
  const CL = {};

  /* ------------------------------------------------ textures et matériaux ---------------------- */
  function canvasTex(name, w, h, draw, opt) {
    const t = new B.zo('ec_' + name + 'T', { width: w, height: h }, scene, !(opt && opt.noMip));
    const c = t.getContext();
    draw(c, w, h); t.update();
    t.wrapU = t.wrapV = 1; t.anisotropicFilteringLevel = 4;
    if (opt && opt.alpha) t.hasAlpha = true;
    return t;
  }
  function pbr(name, o) {
    if (MAT[name]) return MAT[name];
    const m = new B.un('ec_' + name, scene);
    if (o.tex) m.albedoTexture = o.tex;
    m.albedoColor = o.color ? B.Ie.FromHexString(o.color).toLinearSpace() : new B.Ie(1, 1, 1);
    m.roughness = o.rough == null ? 0.85 : o.rough; m.metallic = o.metal || 0;
    if (o.emiTex) { m.emissiveTexture = o.emiTex; m.emissiveColor = new B.Ie(0, 0, 0); m.ecNight = o.night || [1, 0.85, 0.62]; }
    if (o.emi != null) m.emissiveColor = typeof o.emi === 'string' ? B.Ie.FromHexString(o.emi) : new B.Ie(o.emi, o.emi, o.emi);
    if (o.alpha != null) { m.alpha = o.alpha; m.transparencyMode = 2; m.backFaceCulling = false; m.ecNoShadow = true; }
    if (o.both) m.backFaceCulling = false;
    if (o.shadow) SHADOW.add(m);
    return (MAT[name] = m);
  }
  function glowMat(name, tex, hex) {
    if (MAT[name]) return MAT[name];
    const m = new B.ms('ec_' + name, scene);
    if (tex) m.emissiveTexture = tex;
    m.emissiveColor = hex ? B.Ie.FromHexString(hex) : B.Ie.Black();
    m.diffuseColor = B.Ie.Black(); m.specularColor = B.Ie.Black(); m.disableLighting = true;
    return (MAT[name] = m);
  }
  const hex2 = (h, k) => {
    const n = parseInt(h.slice(1), 16), f = v => clamp(Math.round(v * k), 0, 255);
    return 'rgb(' + f(n >> 16 & 255) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  };
  function speckle(c, W, H, cols, n, smin, smax, alpha) {
    for (let i = 0; i < n; i++) {
      c.globalAlpha = alpha == null ? 0.25 + rnd() * 0.35 : alpha;
      c.fillStyle = cols[Math.floor(rnd() * cols.length)];
      const s = smin + rnd() * (smax - smin);
      c.fillRect(rnd() * W, rnd() * H, s, s);
    }
    c.globalAlpha = 1;
  }
  function brick(c, x0, y0, W, H, base, ppm) {
    c.fillStyle = '#b8ab98'; c.fillRect(x0, y0, W, H);
    const bw = 0.225 * ppm, bh = 0.075 * ppm, g = Math.max(1, 0.011 * ppm);
    for (let row = 0, y = y0; y < y0 + H; row++, y += bh) {
      for (let x = x0 - (row % 2) * bw / 2; x < x0 + W; x += bw) {
        c.fillStyle = hex2(base, 0.8 + rnd() * 0.35);
        const xa = Math.max(x0, x + g / 2), xb = Math.min(x0 + W, x + bw - g / 2);
        if (xb > xa) c.fillRect(xa, y + g / 2, xb - xa, bh - g);
      }
    }
  }
  function stone(c, x0, y0, W, H, base, ppm) {
    c.fillStyle = hex2(base, 0.86); c.fillRect(x0, y0, W, H);
    const bw = 1.1 * ppm, bh = 0.42 * ppm, g = Math.max(1, 0.014 * ppm);
    for (let row = 0, y = y0; y < y0 + H; row++, y += bh) {
      for (let x = x0 - (row % 2) * bw / 2; x < x0 + W; x += bw) {
        c.fillStyle = hex2(base, 0.93 + rnd() * 0.12);
        const xa = Math.max(x0, x + g / 2), xb = Math.min(x0 + W, x + bw - g / 2);
        if (xb > xa) c.fillRect(xa, y + g / 2, xb - xa, bh - g);
      }
    }
    speckle(c, W, H, ['#8d8371', '#fffaf0', '#a39780'], W * H / 60, 1, 2.5);
  }
  function plaster(c, W, H, base) {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    speckle(c, W, H, [hex2(base, 0.9), hex2(base, 1.08), hex2(base, 0.82)], W * H / 18, 1, 3, 0.18);
  }
  function panels(c, W, H, base, line, pw, ph) {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    speckle(c, W, H, [hex2(base, 0.95), hex2(base, 1.04)], W * H / 40, 1, 2, 0.2);
    c.fillStyle = line;
    for (let x = 0; x <= W; x += pw) c.fillRect(x - 1, 0, 2, H);
    for (let y = 0; y <= H; y += ph) c.fillRect(0, y - 1, W, 2);
  }
  // une façade : 4 travées sur 4 étages (texture 512 x 512), avec la carte des fenêtres allumées la nuit
  function facade(name, style) {
    const lit = [];
    for (let i = 0; i < 16; i++) lit.push(rnd() < 0.42);
    const CW = 128, CH = 128;
    const albedo = canvasTex(name, 512, 512, (c, W, H) => {
      if (style === 'brick') brick(c, 0, 0, W, H, '#8a4b35', 42);
      else if (style === 'stone') stone(c, 0, 0, W, H, '#d8cdb5', 40);
      else if (style === 'white') panels(c, W, H, '#eef0f1', '#c9ced2', 64, 128);
      else if (style === 'dark') panels(c, W, H, '#3d4247', '#2a2e32', 32, 128);
      else if (style === 'glass') { c.fillStyle = '#1d2a36'; c.fillRect(0, 0, W, H); }
      else plaster(c, W, H, '#e2cfaa');
      for (let fy = 0; fy < 4; fy++) for (let bx = 0; bx < 4; bx++) {
        const x = bx * CW, y = fy * CH;
        if (style === 'glass') {
          const gr = c.createLinearGradient(x, y, x + CW, y + CH);
          gr.addColorStop(0, '#5f8fb3'); gr.addColorStop(0.5, '#3d6a8c'); gr.addColorStop(1, '#78a4c2');
          c.fillStyle = gr; c.fillRect(x + 3, y + 22, CW - 6, CH - 30);
          c.fillStyle = '#26323d'; c.fillRect(x, y + CH - 10, CW, 10); c.fillRect(x + CW / 2 - 2, y + 20, 4, CH - 28);
          c.fillStyle = '#9fb7c9'; c.fillRect(x, y + 18, CW, 4);
          continue;
        }
        if (style === 'white') {
          c.fillStyle = '#3f6e94'; c.fillRect(x, y + 34, CW, 64);
          c.fillStyle = '#9db8cf'; c.globalAlpha = 0.35; c.fillRect(x, y + 34, CW, 14); c.globalAlpha = 1;
          c.fillStyle = '#c9ced2'; c.fillRect(x + CW / 2 - 2, y + 34, 4, 64); c.fillRect(x, y + 34, 3, 64);
          continue;
        }
        const wx = x + 33, ww = 62, wy = y + (style === 'stone' ? 18 : 30), wh = style === 'stone' ? 84 : 70;
        c.fillStyle = style === 'stone' ? '#bfb39a' : style === 'dark' ? '#202326' : '#f1ece2';
        c.fillRect(wx - 6, wy - 6, ww + 12, wh + 14);
        const gr = c.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gr.addColorStop(0, '#6f8ea6'); gr.addColorStop(0.55, '#2e4659'); gr.addColorStop(1, '#5d7a91');
        c.fillStyle = gr; c.fillRect(wx, wy, ww, wh);
        c.fillStyle = style === 'dark' ? '#16181a' : '#f7f4ee';
        c.fillRect(wx + ww / 2 - 2, wy, 4, wh); c.fillRect(wx, wy + wh * 0.38, ww, 4);
        if (style === 'dark') for (let k = 1; k < 6; k++) { c.fillStyle = '#111'; c.fillRect(wx + k * ww / 6 - 1, wy, 2, wh); }
        c.fillStyle = style === 'stone' ? '#e9e1cf' : '#d9d2c4'; c.fillRect(wx - 9, wy + wh + 6, ww + 18, 6);
      }
    });
    const emi = canvasTex(name + 'E', 512, 512, (c, W, H) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      for (let fy = 0; fy < 4; fy++) for (let bx = 0; bx < 4; bx++) {
        if (!lit[fy * 4 + bx]) continue;
        const x = bx * CW, y = fy * CH, warm = rnd() < 0.7;
        c.fillStyle = warm ? '#ffd8a0' : '#e6efff';
        if (style === 'glass') c.fillRect(x + 3, y + 22, CW - 6, CH - 32);
        else if (style === 'white') c.fillRect(x + 3, y + 34, CW - 6, 64);
        else c.fillRect(x + 33, y + (style === 'stone' ? 18 : 30), 62, style === 'stone' ? 84 : 70);
      }
    });
    return pbr(name, { tex: albedo, emiTex: emi, rough: style === 'glass' ? 0.25 : 0.88, metal: style === 'glass' ? 0.35 : 0, shadow: true, night: style === 'glass' || style === 'white' ? [0.85, 0.9, 1] : [1, 0.84, 0.6] });
  }
  function plainMat(name, style) {
    const tex = canvasTex(name, 256, 256, (c, W, H) => {
      if (style === 'brick') brick(c, 0, 0, W, H, '#8a4b35', 85.3);
      else if (style === 'stone') stone(c, 0, 0, W, H, '#d8cdb5', 85.3);
      else if (style === 'white') panels(c, W, H, '#eef0f1', '#c9ced2', 128, 256);
      else if (style === 'dark') panels(c, W, H, '#3d4247', '#2a2e32', 64, 256);
      else if (style === 'glass') { c.fillStyle = '#5f676e'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#4d555c', '#737b82', '#3f464c'], 2600, 1, 2.5); c.fillStyle = '#4a5157'; for (let x = 0; x <= W; x += 128) c.fillRect(x - 1, 0, 2, H); for (let y = 0; y <= H; y += 64) c.fillRect(0, y - 1, W, 2); }
      else plaster(c, W, H, '#e2cfaa');
    });
    return pbr(name, { tex, rough: 0.9, shadow: true });
  }
  function tiles(name, a, b, n, grout) {
    return canvasTex(name, 512, 512, (c, W, H) => {
      const s = W / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        c.fillStyle = ((i + j) % 2 && b) ? b : hex2(a, 0.95 + rnd() * 0.08);
        c.fillRect(i * s, j * s, s, s);
      }
      c.fillStyle = grout;
      for (let i = 0; i <= n; i++) { c.fillRect(i * s - 1, 0, 2, H); c.fillRect(0, i * s - 1, W, 2); }
    });
  }
  function marble(name) {
    return canvasTex(name, 512, 512, (c, W, H) => {
      c.fillStyle = '#ece8e1'; c.fillRect(0, 0, W, H);
      speckle(c, W, H, ['#ddd6cb', '#f7f4ef'], 3000, 2, 6, 0.25);
      c.strokeStyle = '#a8a196'; c.globalAlpha = 0.35;
      for (let i = 0; i < 14; i++) {
        c.lineWidth = 0.6 + rnd() * 1.6; c.beginPath();
        let x = rnd() * W, y = rnd() * H; c.moveTo(x, y);
        for (let k = 0; k < 6; k++) { x += (rnd() - 0.3) * 120; y += (rnd() - 0.5) * 90; c.lineTo(x, y); }
        c.stroke();
      }
      c.globalAlpha = 1; c.fillStyle = '#bdb6aa';
      for (let i = 0; i <= 2; i++) { c.fillRect(i * 256 - 1, 0, 2, H); c.fillRect(0, i * 256 - 1, W, 2); }
    });
  }
  function woodTex(name, base) {
    return canvasTex(name, 512, 256, (c, W, H) => {
      for (let y = 0; y < H; y += 32) {
        c.fillStyle = hex2(base, 0.85 + rnd() * 0.25); c.fillRect(0, y, W, 32);
        c.strokeStyle = hex2(base, 0.7); c.globalAlpha = 0.5;
        for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(0, y + rnd() * 32); c.bezierCurveTo(W * 0.3, y + rnd() * 32, W * 0.6, y + rnd() * 32, W, y + rnd() * 32); c.stroke(); }
        c.globalAlpha = 1; c.fillStyle = hex2(base, 0.55); c.fillRect(0, y, W, 2);
      }
    });
  }
  // rayons d'épicerie : 4 étagères de produits (2 m x 2 m)
  function productsTex(name, kind) {
    return canvasTex(name, 512, 512, (c, W, H) => {
      c.fillStyle = '#f4f4f2'; c.fillRect(0, 0, W, H);
      // pharmacie : de petites boîtes blanches ou pastel, avec une bande de couleur (la marque)
      const ph = kind === 'pharma';
      const pal = kind === 'ammo' ? ['#5d4037', '#3e2723', '#8d6e63', '#b71c1c', '#33691e', '#263238', '#bf8f00']
        : ph ? ['#ffffff', '#ffffff', '#f1f8e9', '#e3f2fd', '#fff8e1', '#fce4ec', '#ede7f6', '#e0f2f1']
          : ['#d32f2f', '#1976d2', '#388e3c', '#fbc02d', '#7b1fa2', '#f57c00', '#0097a7', '#c2185b', '#5d4037', '#ffffff', '#212121', '#689f38'];
      const band = ['#2e7d32', '#1565c0', '#c62828', '#00897b', '#f9a825', '#6a1b9a', '#ef6c00'];
      for (let row = 0; row < 4; row++) {
        const yb = (row + 1) * 128 - 14;
        c.fillStyle = '#d7d9db'; c.fillRect(0, yb, W, 14);
        c.fillStyle = '#9ea3a8'; c.fillRect(0, yb, W, 3);
        let x = 2;
        while (x < W - 8) {
          const w = ph ? 12 + Math.floor(rnd() * 18) : 14 + Math.floor(rnd() * 26), h = ph ? 28 + Math.floor(rnd() * 42) : 46 + Math.floor(rnd() * 58), col = pal[Math.floor(rnd() * pal.length)];
          const bc = band[Math.floor(rnd() * band.length)];
          const n = 1 + Math.floor(rnd() * 4);
          for (let k = 0; k < n && x < W - 8; k++) {
            const bottle = kind === 'food' && rnd() < 0.25;
            c.fillStyle = col;
            if (bottle) { c.fillRect(x + w * 0.2, yb - h, w * 0.6, h); c.fillRect(x + w * 0.38, yb - h - 10, w * 0.24, 10); }
            else c.fillRect(x, yb - h, w - 2, h);
            c.fillStyle = ph ? bc : 'rgba(255,255,255,.75)'; c.fillRect(x + 2, yb - h * (ph ? 0.7 : 0.62), w - 6, h * (ph ? 0.16 : 0.2));
            c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + w - 5, yb - h, 3, h);
            x += w;
          }
          x += 3;
        }
        c.fillStyle = ph ? '#66bb6a' : '#ffeb3b';
        for (let k = 0; k < 6; k++) c.fillRect(20 + k * 84, yb + 4, 22, 8);
      }
    });
  }
  function fridgeTex(name) {
    return canvasTex(name, 512, 512, (c, W, H) => {
      c.fillStyle = '#cfe8f7'; c.fillRect(0, 0, W, H);
      const pal = ['#d32f2f', '#1565c0', '#2e7d32', '#ff8f00', '#6a1b9a', '#eeeeee', '#00838f', '#212121'];
      for (let row = 0; row < 5; row++) {
        const yb = 40 + (row + 1) * 88;
        c.fillStyle = '#b0bec5'; c.fillRect(0, yb, W, 5);
        for (let x = 6; x < W - 20; x += 19) {
          c.fillStyle = pal[(x * 7 + row * 3) % pal.length]; const h = 40 + ((x * 13 + row) % 30);
          c.fillRect(x, yb - h, 14, h); c.fillRect(x + 4, yb - h - 9, 6, 9);
          c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x + 2, yb - h * 0.6, 10, 8);
        }
      }
      c.fillStyle = '#90a4ae';
      for (let x = 0; x <= W; x += W / 3) c.fillRect(x - 5, 0, 10, H);
      c.fillRect(0, 0, W, 34); c.fillRect(0, H - 14, W, 14);
      c.fillStyle = '#fff'; c.font = '900 22px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('BOISSONS FRAÎCHES', W / 2, 24);
    });
  }
  function gunWallTex(name) {
    return canvasTex(name, 512, 256, (c, W, H) => {
      c.fillStyle = '#6d5b47'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#5a4a39';
      for (let x = 6; x < W; x += 12) for (let y = 6; y < H; y += 12) c.fillRect(x, y, 3, 3);
      c.fillStyle = '#1b1d1f';
      for (let r = 0; r < 4; r++) {
        const y = 22 + r * 58;
        for (let k = 0; k < 2; k++) {
          const x = 24 + k * 250 + (r % 2) * 20, L = 190 + (r * 17 % 30);
          c.fillRect(x, y, L, 9); c.fillRect(x + L * 0.62, y + 9, 22, 22); c.fillRect(x + L * 0.2, y + 9, 8, 14);
          c.fillRect(x - 30, y + 2, 34, 18); c.fillRect(x + L, y + 3, 26, 4);
          c.fillStyle = '#c62828'; c.fillRect(x + L * 0.45, y + 30, 46, 12); c.fillStyle = '#1b1d1f';
        }
      }
    });
  }
  function cashTex(name) {
    return canvasTex(name, 256, 256, (c, W, H) => {
      for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 64) {
        c.fillStyle = hex2('#5f8a5a', 0.9 + rnd() * 0.2); c.fillRect(x, y, 64, 32);
        c.fillStyle = '#3f6b3c'; c.fillRect(x, y + 30, 64, 2); c.fillRect(x + 62, y, 2, 32);
        c.fillStyle = '#e8e2c8'; c.fillRect(x + 26, y, 12, 30);
        c.fillStyle = '#2f4f2d'; c.font = '700 10px system-ui'; c.fillText('100', x + 6, y + 19);
      }
    });
  }
  // les tiroirs à médicaments derrière le comptoir de la pharmacie (motif de 2 m x 2,3 m, socle vert)
  function drawersTex(name) {
    return canvasTex(name, 512, 512, (c, W, H) => {
      c.fillStyle = '#b9bec3'; c.fillRect(0, 0, W, H);
      const cols = 4, rows = 8, dw = W / cols, dh = (H - 24) / rows;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = i * dw + 3, y = j * dh + 3, w = dw - 6, h = dh - 6;
        c.fillStyle = hex2('#f2f3f0', 0.96 + rnd() * 0.05); c.fillRect(x, y, w, h);
        c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x, y + h - 4, w, 4);
        c.fillStyle = '#ffffff'; c.fillRect(x + w / 2 - 26, y + 8, 52, 16);
        c.strokeStyle = '#9aa0a6'; c.lineWidth = 1; c.strokeRect(x + w / 2 - 26, y + 8, 52, 16);
        c.fillStyle = '#5f6368'; c.fillRect(x + w / 2 - 18, y + 14, 36, 3);
        c.fillStyle = '#8d949a'; c.fillRect(x + w / 2 - 16, y + h - 20, 32, 6);
      }
      c.fillStyle = '#2e7d32'; c.fillRect(0, H - 24, W, 24);
    });
  }
  // le tapis rouge à liseré doré (l'entrée et le hall de l'hôtel)
  function carpetTex(name) {
    return canvasTex(name, 256, 256, (c, W, H) => {
      c.fillStyle = '#8a1622'; c.fillRect(0, 0, W, H);
      speckle(c, W, H, ['#6e0f19', '#a01d2b', '#7c1420'], 2600, 1, 2, 0.35);
      c.strokeStyle = '#c9a24a'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28);
      c.lineWidth = 3; c.strokeRect(30, 30, W - 60, H - 60);
    });
  }
  // tous les auvents rayés dans une seule texture (une rangée de 32 px par couleur) : un seul matériau
  const AWN = { rows: [], mat: null, H: 512 };
  function awnMat() {
    if (AWN.mat) return AWN.mat;
    for (const p of PLACES) if (p.awning && !AWN.rows.some(r => r[0] === p.awning[0])) AWN.rows.push(p.awning);
    if (AWN.rows.length > 16) console.warn('fusion eco: trop de couleurs d’auvent');
    const tex = canvasTex('awnAll', 256, AWN.H, (c, W) => {
      AWN.rows.forEach((cols, k) => {
        for (let x = 0; x < W; x += 32) { c.fillStyle = (x / 32) % 2 ? cols[1] : cols[0]; c.fillRect(x, k * 32, 32, 32); }
        c.save(); c.translate(0, k * 32); speckle(c, W, 32, ['#000', '#fff'], 60, 1, 2, 0.05); c.restore();
      });
    });
    AWN.mat = pbr('awnAll', { tex, rough: 0.9, shadow: true, both: true });
    AWN.mat.twoSidedLighting = true; AWN.mat.ecExt = true;
    return AWN.mat;
  }
  // la coordonnée v du milieu de la rangée d'une couleur (la texture est retournée : haut du canevas = v 1)
  function awnV(cols) { awnMat(); const k = Math.max(0, AWN.rows.findIndex(r => r[0] === cols[0])); return 1 - (k * 32 + 16) / AWN.H; }

  /* ------------------------------------------------ les enseignes (un seul atlas) --------------- */
  const ATL = { W: 2048, H: 2048, x: 0, y: 0, row: 0, tex: null, ctx: null, mat: null };
  const PAGES = [];                                // les pages de l'atlas : la première, puis des pages 2048 x 1024 (et 2048 x 512) au besoin
  function atlasPage(name, W, H) {
    const A = { W, H, x: 0, y: 0, row: 0 };
    A.tex = new B.zo('ec_' + name + 'T', { width: W, height: H }, scene, true);
    A.ctx = A.tex.getContext();
    A.ctx.fillStyle = '#000'; A.ctx.fillRect(0, 0, W, H);
    A.mat = glowMat(name, A.tex); A.mat.ecExt = true;
    A.tex.anisotropicFilteringLevel = 8;
    return A;
  }
  function atlasInit() { Object.assign(ATL, atlasPage('signs', ATL.W, ATL.H)); PAGES.length = 0; PAGES.push(ATL); }
  const fitsIn = (A, w, h) => (A.x + w > A.W ? A.y + A.row + 4 : A.y) + h <= A.H;
  // réserve un rectangle de w x h pixels et le dessine ; renvoie le rectangle de texture [u0, v0, u1, v1]
  // (et, dans uv.mat, le matériau de la page où il se trouve)
  function atlas(w, h, draw) {
    w = Math.min(w, ATL.W);
    let A = PAGES.find(P => fitsIn(P, w, h));
    if (!A) {
      if (PAGES.length < 8) { A = atlasPage('signs' + (PAGES.length + 1), 2048, Math.max(PAGES.length >= 3 ? 512 : 1024, h)); PAGES.push(A); }
      else A = PAGES[PAGES.length - 1];
    }
    if (A.x + w > A.W) { A.x = 0; A.y += A.row + 4; A.row = 0; }
    if (A.y + h > A.H) { if (!A.full) console.warn('fusion eco: atlas des enseignes plein'); A.full = true; A.x = 0; A.y = A.H - h; }
    const x = A.x, y = A.y, c = A.ctx;
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, w, h); c.restore();
    A.x += w + 4; A.row = Math.max(A.row, h);
    const uv = [(x + 1) / A.W, 1 - (y + h - 1) / A.H, (x + w - 1) / A.W, 1 - (y + 1) / A.H];
    uv.mat = A.mat;
    return uv;
  }
  const sgn = uv => (uv && uv.mat) || ATL.mat;
  function fit(c, text, maxW, size, weight, family) {
    let s = size;
    do { c.font = (weight || 800) + ' ' + s + 'px ' + (family || 'system-ui, sans-serif'); s -= 2; } while (c.measureText(text).width > maxW && s > 10);
  }
  function signTex(text, bg, fg, opt) {
    opt = opt || {};
    const w = opt.w || 1000, h = opt.h || 160;
    return atlas(w, h, (c) => {
      if (bg) {
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        if (opt.frame) { c.strokeStyle = opt.frame; c.lineWidth = Math.max(6, h * 0.06); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth); }
      }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (opt.sub) {
        fit(c, text, w * 0.9, Math.round(h * 0.5), 900, opt.family); c.fillText(text, w / 2, h * 0.38);
        fit(c, opt.sub, w * 0.9, Math.round(h * 0.24), 600); c.globalAlpha = 0.9; c.fillText(opt.sub, w / 2, h * 0.79); c.globalAlpha = 1;
      } else { fit(c, text, w * 0.9, Math.round(h * 0.62), 900, opt.family); c.fillText(text, w / 2, h * 0.53); }
    });
  }
  function boardTex(title, lines, bg, fg, w, h) {
    return atlas(w, h, (c) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.strokeStyle = fg; c.globalAlpha = 0.4; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.globalAlpha = 1;
      c.fillStyle = fg; c.textBaseline = 'middle';
      c.textAlign = 'center'; fit(c, title, w * 0.86, Math.round(h * 0.13), 900); c.fillText(title, w / 2, h * 0.11);
      const n = lines.length, lh = (h * 0.8) / Math.max(n, 1);
      lines.forEach((l, i) => {
        const y = h * 0.2 + lh * (i + 0.5), fs = Math.min(Math.round(lh * 0.62), Math.round(h * 0.07));
        c.font = '600 ' + fs + 'px system-ui, sans-serif';
        c.textAlign = 'left'; c.fillText(l[0], w * 0.08, y);
        if (l[1]) { c.textAlign = 'right'; c.font = '800 ' + fs + 'px system-ui, sans-serif'; c.fillText(l[1], w * 0.92, y); }
      });
    });
  }

  /* ------------------------------------------------ les lieux ----------------------------------- */
  // r : [x0, z0, x1, z1] ; door : côté de l'entrée ('w' ouest, 'e' est, 's' sud, 'n' nord) ; edge : bord extérieur du trottoir
  const PLACES = [
    // l'avenue, côté est (entrées à l'ouest)
    { id: 'cafe-avenue', kind: 'cafe', name: 'Le Grand Café', r: [12, 78, 26, 92], door: 'w', edge: 9, h: 7.6, style: 'brick', awning: ['#7f1d1d', '#f3efe6'], cl: 'ne' },
    { id: 'banque-centrale', kind: 'bank', bank: 'centrale', name: 'Banque Centrale', r: [16, 100, 56, 136], door: 'w', edge: 9, h: 15.2, style: 'stone', cl: 'ne', raise: 0.6 },
    { id: 'epicerie-avenue', kind: 'grocery', name: 'Supérette 24/7', r: [12, 142, 28, 154], door: 'w', edge: 9, h: 7.6, style: 'plaster', awning: ['#1b5e20', '#f1f8e9'], cl: 'ne' },
    { id: 'hopital', kind: 'hospital', name: 'Hôpital Central', r: [16, 162, 66, 206], door: 'w', edge: 9, h: 18.6, style: 'white', cl: 'ne', heli: true },
    { id: 'armurerie-nord', kind: 'guns', name: 'Armurerie Nord', r: [12, 214, 28, 228], door: 'w', edge: 9, h: 5, style: 'dark', cl: 'ne' },
    // l'avenue, côté ouest (entrées à l'est)
    { id: 'cafe-parc', kind: 'cafe', name: 'Café du Parc', r: [-26, 78, -12, 90], door: 'e', edge: -9, h: 7.6, style: 'plaster', awning: ['#0d47a1', '#f5f7fa'], cl: 'nw' },
    { id: 'banque-atlas', kind: 'bank', bank: 'atlas', name: 'Banque Atlas', r: [-44, 96, -12, 126], door: 'e', edge: -9, h: 12, style: 'glass', cl: 'nw' },
    { id: 'epicerie-nord', kind: 'grocery', name: 'Épicerie du Coin', r: [-28, 132, -12, 144], door: 'e', edge: -9, h: 7.6, style: 'brick', awning: ['#e65100', '#fff3e0'], cl: 'nw' },
    // la grande route, à l'ouest (entrées au sud)
    { id: 'clinique-ouest', kind: 'hospital', name: 'Clinique de l’Ouest', r: [-292, 12, -270, 30], door: 's', edge: 9, h: 8, style: 'white', cl: 'w', small: true },
    { id: 'armurerie-ouest', kind: 'guns', name: 'Armurerie de l’Ouest', r: [-262, 12, -246, 26], door: 's', edge: 9, h: 5, style: 'dark', cl: 'w' },
    { id: 'epicerie-ouest', kind: 'grocery', name: 'Épicerie de l’Ouest', r: [-238, 12, -222, 24], door: 's', edge: 9, h: 7.6, style: 'brick', awning: ['#2e7d32', '#f1f8e9'], cl: 'w' },
    { id: 'banque-ouest', kind: 'bank', bank: 'ouest', name: 'Banque de l’Ouest', r: [-212, 12, -186, 34], door: 's', edge: 9, h: 9, style: 'stone', cl: 'w' },
    { id: 'cafe-pont', kind: 'cafe', name: 'Café du Pont', r: [-178, 12, -164, 24], door: 's', edge: 9, h: 7.6, style: 'plaster', awning: ['#6a1b9a', '#f3e5f5'], cl: 'w' },
    // la rue de Palm Key : côté nord (entrées au sud), côté sud (entrées au nord)
    { id: 'cafe-palmkey', kind: 'cafe', name: 'Café Palm Key', r: [14, -131, 28, -119], door: 's', edge: -133.5, h: 7.6, style: 'brick', awning: ['#00695c', '#e0f2f1'], cl: 'se' },
    { id: 'banque-palmkey', kind: 'bank', bank: 'palmkey', name: 'Crédit Palm Key', r: [36, -131, 62, -108], door: 's', edge: -133.5, h: 10, style: 'glass', cl: 'se' },
    { id: 'epicerie-palmkey', kind: 'grocery', name: 'Supérette Palm Key', r: [68, -131, 84, -119], door: 's', edge: -133.5, h: 7.6, style: 'plaster', awning: ['#c62828', '#ffebee'], cl: 'se' },
    { id: 'armurerie-sud', kind: 'guns', name: 'Armurerie du Sud', r: [22, -170, 38, -156], door: 'n', edge: -153.5, h: 5, style: 'dark', cl: 'se' },
    { id: 'diner-sud', kind: 'cafe', name: 'Diner du Sud', r: [48, -168, 66, -156], door: 'n', edge: -153.5, h: 5.4, style: 'white', awning: ['#b71c1c', '#ffffff'], cl: 'se', diner: true },
    // les pharmacies (croix verte), face à l'hôpital sur l'avenue et sur la grande route de l'ouest
    { id: 'pharmacie-avenue', kind: 'pharmacy', name: 'Pharmacie de l’Avenue', r: [-28, 150, -12, 164], door: 'e', edge: -9, h: 7.6, style: 'white', cl: 'nw' },
    // la grande route, à l'ouest, côté sud (entrées au nord)
    { id: 'pharmacie-ouest', kind: 'pharmacy', name: 'Pharmacie de l’Ouest', r: [-238, -26, -222, -12], door: 'n', edge: -9, h: 7.6, style: 'plaster', cl: 'w' },
    { id: 'hotel', kind: 'hotel', name: 'Grand Hôtel', r: [-292, -44, -252, -12], door: 'n', edge: -9, h: 31, style: 'stone', cl: 'w' },
    // les stations-service ÉNERGIA : la boutique au fond, le parvis et les pompes sous l'auvent jusqu'au trottoir
    { id: 'station-nord', kind: 'fuel', name: 'Station ÉNERGIA Avenue Nord', r: [-44, 182, -33, 196], door: 'e', edge: -9, h: 4.8, style: 'white', cl: 'nw' },
    { id: 'station-ouest', kind: 'fuel', name: 'Station ÉNERGIA de l’Ouest', r: [-194, -44, -180, -33], door: 'n', edge: -9, h: 4.8, style: 'white', cl: 'w' },
    { id: 'station-sud', kind: 'fuel', name: 'Station ÉNERGIA Palm Key', r: [79, -188.5, 93, -177.5], door: 'n', edge: -153.5, h: 4.8, style: 'white', cl: 'se' },
    // l'atelier de préparation : rue de Palm Key, côté nord, entre la supérette et la plage
    { id: 'atelier-chrome', kind: 'tuning', name: 'Atelier CHROME', r: [86, -126, 106, -108], door: 's', edge: -133.5, h: 6.4, style: 'dark', cl: 'se' },
    // l'auto-école : l'avenue, côté ouest, au sud du grand carrefour (le permis et les stages de points)
    { id: 'auto-ecole', kind: 'school', name: 'Auto-école de l’Avenue', r: [-24, -114, -12, -102], door: 'e', edge: -9, h: 7.6, style: 'plaster', awning: ['#0d47a1', '#e3f2fd'], cl: 'sw' },
    // la Résidence Les Palmiers : la grande route de l'ouest, côté sud (entrée au nord) ; ton loft au rez-de-chaussée
    // (à louer ou à acheter), les voisins aux étages (leur hall B à droite), la place de parking privée à gauche
    { id: 'residence', kind: 'home', name: 'Résidence Les Palmiers', r: [-146, -24, -128, -12], door: 'n', edge: -9, h: 16.4, style: 'white', cl: 'w' },
    // le casino : la grande route de l'ouest, côté sud (entrée au nord), à l'est de la Résidence ; marquise et tapis rouge
    // sur le parvis ; dedans la caisse, le bar, les machines à sous, le blackjack, la roulette et la salle de cartes (poker)
    // (le bâtiment, les tables et les jeux : fusion/casino.js)
    { id: 'casino', kind: 'casino', name: 'Casino Le Trèfle d’Or', r: [-114, -50, -74, -16], door: 'n', edge: -9, h: 12.6, style: 'dark', cl: 'w' },
    // la brasserie : la grande route de l'ouest, côté nord (entrée au sud), entre le Café du Pont et la salle de boxe ;
    // le maître d'hôtel te place, on déjeune assis à une table, le serveur apporte le plat
    { id: 'brasserie', kind: 'resto', name: 'Brasserie La Belle Époque', r: [-161, 12, -139, 30], door: 's', edge: 9, h: 7.6, style: 'stone', awning: ['#1b3a2f', '#f3e9d2'], cl: 'w' },
    // la boulangerie : côté sud (entrée au nord), entre la station ÉNERGIA et la Résidence ; la file devant la vitrine
    { id: 'boulangerie', kind: 'bakery', name: 'Boulangerie Le Fournil', r: [-176, -30, -162, -14], door: 'n', edge: -9, h: 7.6, style: 'plaster', awning: ['#8d5524', '#fff3e0'], cl: 'w' },
    // la salle d'arcade : côté sud (entrée au nord), entre la pharmacie et la station ÉNERGIA ; des bornes pour tous les
    // jeux du monde (Scarabolide en borne Deluxe), nos jeux d'arcade, les pinces à peluches, le comptoir des lots
    // (le bâtiment, les machines et les jeux : fusion/arcade.js et fusion/arcade-games.js)
    { id: 'arcade', kind: 'arcade', name: 'Néon Arcade', r: [-221.5, -44, -205.5, -14], door: 'n', edge: -9, h: 7.4, style: 'dark', cl: 'w' },
  ];
  // distributeurs de billets dans la rue (en plus de ceux des banques et des épiceries)
  // (sur le bord extérieur des trottoirs : avenue x = ±6..9, grande route z = 6..9)
  // (Palm Key : entre la supérette et l'Atelier CHROME, pas devant ses portes)
  const STREET_ATMS = [[8.65, -40, 'w'], [-8.65, 36, 'e'], [-150, 8.65, 's'], [85, -133.8, 's']];
  const KIND = {
    bank: { icon: '🏦', color: '#1565c0' }, cafe: { icon: '☕', color: '#6d4c41' }, grocery: { icon: '🛒', color: '#2e7d32' },
    guns: { icon: '🔫', color: '#6d4c41' }, hospital: { icon: '🏥', color: '#c62828' }, pharmacy: { icon: '💊', color: '#2e7d32' },
    hotel: { icon: '🛏️', color: '#6d4c41' }, fuel: { icon: '⛽', color: '#e65100' }, tuning: { icon: '🔧', color: '#37474f' },
    school: { icon: '🚦', color: '#0d47a1' }, home: { icon: '🏠', color: '#00897b' }, casino: { icon: '🎰', color: '#b8860b' },
    resto: { icon: '🍽️', color: '#2e5d4b' }, bakery: { icon: '🥐', color: '#a0522d' }, arcade: { icon: '🕹️', color: '#7b1fa2' },
  };
  const FLOOR = 0.15, T = 0.3;
  function setupPlace(b) {
    const [x0, z0, x1, z1] = b.r;
    if (b.door === 'w') { b.ox = x0; b.oz = z1; b.ux = 0; b.uz = -1; b.wx = 1; b.wz = 0; b.U = z1 - z0; b.D = x1 - x0; b.P = x0 - b.edge; }
    else if (b.door === 'e') { b.ox = x1; b.oz = z0; b.ux = 0; b.uz = 1; b.wx = -1; b.wz = 0; b.U = z1 - z0; b.D = x1 - x0; b.P = b.edge - x1; }
    else if (b.door === 's') { b.ox = x0; b.oz = z0; b.ux = 1; b.uz = 0; b.wx = 0; b.wz = 1; b.U = x1 - x0; b.D = z1 - z0; b.P = z0 - b.edge; }
    else { b.ox = x1; b.oz = z1; b.ux = -1; b.uz = 0; b.wx = 0; b.wz = -1; b.U = x1 - x0; b.D = z1 - z0; b.P = b.edge - z1; }
    b.spots = []; b.staff = []; b.guests = []; b.F = FLOOR + (b.raise || 0);
  }
  const L = (b, u, w) => [b.ox + u * b.ux + w * b.wx, b.oz + u * b.uz + w * b.wz];
  function lbox(b, m, u0, y0, w0, u1, y1, w1, o) {
    const p = L(b, u0, w0), q = L(b, u1, w1);
    addBox(b.cl, m, Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1]), o);
  }
  function lcol(b, u0, y0, w0, u1, y1, w1) {
    const p = L(b, u0, w0), q = L(b, u1, w1);
    addCol(b.cl, Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1]));
  }
  // direction du monde pour une direction locale : 'f' vers la rue (−w), 'b' vers le fond (+w), 'l' (−u), 'r' (+u)
  function ldir(b, s) { return s === 'f' ? [-b.wx, 0, -b.wz] : s === 'b' ? [b.wx, 0, b.wz] : s === 'l' ? [-b.ux, 0, -b.uz] : [b.ux, 0, b.uz]; }
  const letter = n => (n[0] > 0.5 ? 'x' : n[0] < -0.5 ? 'X' : n[2] > 0.5 ? 'z' : 'Z');
  function lplane(b, m, u, y, w, face, width, height, uv) { const p = L(b, u, w); addPlane(b.cl, m, p[0], y, p[1], ldir(b, face), width, height, uv); }
  function lcyl(b, m, u, y0, w, y1, r0, r1, seg, o) { const p = L(b, u, w); addCyl(b.cl, m, p[0], y0, p[1], y1, r0, r1, seg, o); }
  // un morceau de mur : side 'f' (façade), 'b' (fond), 'l', 'r' ; a0..a1 le long du mur ; ext dehors, int dedans
  function seg(b, side, a0, a1, y0, y1, ext, int, part) {
    if (a1 - a0 < 0.01 || y1 - y0 < 0.01) return;
    let u0, u1, w0, w1, inner;
    if (side === 'f') { u0 = a0; u1 = a1; w0 = 0; w1 = T; inner = 'b'; }
    else if (side === 'b') { u0 = a0; u1 = a1; w0 = b.D - T; w1 = b.D; inner = 'f'; }
    else if (side === 'l') { u0 = 0; u1 = T; w0 = a0; w1 = a1; inner = 'r'; }
    else { u0 = b.U - T; u1 = b.U; w0 = a0; w1 = a1; inner = 'l'; }
    const n = ldir(b, inner);
    lbox(b, ext, u0, y0, w0, u1, y1, w1, { t: 3, skip: letter(n) + (part === 'sill' ? 'b' : part === 'head' ? 't' : 'tb'), col: true });
    if (int) {
      const cu = (u0 + u1) / 2, cw = (w0 + w1) / 2, p = L(b, cu, cw), half = T / 2;
      addPlane(b.cl, int, p[0] + n[0] * half, (y0 + y1) / 2, p[1] + n[2] * half, n, a1 - a0, y1 - y0, [a0 / 3, y0 / 3, a1 / 3, y1 / 3]);
    }
  }
  // un mur avec des ouvertures {a, b, bottom, top, glass}
  function wall(b, side, a0, a1, y0, y1, holes, ext, int) {
    let a = a0;
    for (const h of holes.slice().sort((p, q) => p.a - q.a)) {
      seg(b, side, a, h.a, y0, y1, ext, int);
      seg(b, side, h.a, h.b, y0, y0 + h.bottom, ext, int, 'sill');
      seg(b, side, h.a, h.b, y0 + h.top, y1, ext, int, 'head');
      if (h.glass !== false && h.bottom > 0.01) pane(b, side, h.a, h.b, y0 + h.bottom, y0 + h.top);
      a = h.b;
    }
    seg(b, side, a, a1, y0, y1, ext, int);
  }
  function pane(b, side, a0, a1, y0, y1) {
    const g = MAT.glass, fr = MAT.frame;
    if (side === 'f') { lbox(b, g, a0, y0, T / 2 - 0.02, a1, y1, T / 2 + 0.02, { uv: [0, 0, 1, 1], col: true }); lbox(b, fr, a0, y0, T / 2 - 0.05, a1, y0 + 0.06, T / 2 + 0.05, { t: 1 }); }
    else if (side === 'b') lbox(b, g, a0, y0, b.D - T / 2 - 0.02, a1, y1, b.D - T / 2 + 0.02, { uv: [0, 0, 1, 1], col: true });
    else if (side === 'l') lbox(b, g, T / 2 - 0.02, y0, a0, T / 2 + 0.02, y1, a1, { uv: [0, 0, 1, 1], col: true });
    else lbox(b, g, b.U - T / 2 - 0.02, y0, a0, b.U - T / 2 + 0.02, y1, a1, { uv: [0, 0, 1, 1], col: true });
    // meneaux
    const n = Math.max(1, Math.round((a1 - a0) / 1.6));
    if (side === 'f') for (let k = 1; k < n; k++) { const a = a0 + (a1 - a0) * k / n; lbox(b, fr, a - 0.04, y0, T / 2 - 0.05, a + 0.04, y1, T / 2 + 0.05, { t: 1 }); }
  }
  function spot(b, key, u, w, label, go, r) {
    const p = L(b, u, w);
    const s = { b, key, x: p[0], z: p[1], r: r || 1.25, label, go };
    b.spots.push(s);
    return s;
  }
  function staff(b, url, u, w, lu, lw, h) {
    const p = L(b, u, w), q = L(b, lu, lw);
    b.staff.push({ url, x: p[0], z: p[1], y: b.F, h: h || 1.76, look: [q[0], q[1]] });
  }
  // les clients : attablés au café, dans les rayons, au guichet, en salle d'attente (assis : sit)
  // (ils ne se montrent que de près : on les voit par la vitrine en passant, pas de l'autre bout de la ville)
  let GUEST_MODELS = null;                                // (KIT et PAL sont déclarés plus bas : la liste est faite au premier client)
  function guest(b, u, w, lu, lw, sit, dy) {
    if (!GUEST_MODELS) GUEST_MODELS = [KIT('james'), PAL('pnj_blond'), KIT('pnj_femme'), PAL('pnj_pull'), KIT('adam'), KIT('lucia'), KIT('pnj_agent')];
    let hs = 7; for (const ch of b.id) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    const n = b.guests.length, url = GUEST_MODELS[(hs + n * 3) % GUEST_MODELS.length];
    const p = L(b, u, w), q = L(b, lu, lw);
    b.guests.push({ url, x: p[0], z: p[1], y: b.F, h: 1.66 + ((hs >> (n + 2)) % 18) / 100, look: [q[0], q[1]], sit: !!sit, near: 48 });
    if (dy) b.guests[b.guests.length - 1].y += dy;
  }
  // assis sur la chaise d'une table de café (la chaise à l'angle a, comme dans tableSet)
  const tableGuest = (b, u, w, a) => guest(b, u + Math.sin(a) * 0.68, w + Math.cos(a) * 0.68, u, w, true);

  /* --- la coque : sol, murs, vitrines, étages, toit, enseigne, auvent, parvis --- */
  function shell(b, o) {
    const U = b.U, D = b.D, H0 = b.H0 || (b.h > 5.8 ? ((b.kind === 'bank' && b.h > 12) || b.kind === 'hotel' ? 5.6 : 4.4) : b.h);
    b.H0 = H0;
    const ST = STY[b.style], ext = ST.plain, int = o.int || MAT.inWall;
    // parvis (au niveau du trottoir) et sol intérieur
    if (!o.noApron) lbox(b, MAT.pave, -0.6, 0, -b.P, U + 0.6, FLOOR, 0, { t: 2, col: true, skip: 'b' });
    lbox(b, o.floor || MAT.tile, 0, 0, 0, U, b.F, D, { t: o.floorT || 2.4, col: true, skip: 'b' });
    // façade : porte et vitrines
    b.doorH = o.doorH || 2.9;
    const holes = [{ a: b.du0, b: b.du1, bottom: 0, top: b.doorH, glass: false }].concat(o.windows || []);
    wall(b, 'f', 0, U, b.F, H0, holes, ext, int);
    wall(b, 'b', 0, U, b.F, H0, o.backWin || [], ext, int);
    wall(b, 'l', T, D - T, b.F, H0, o.sideWinL || o.sideWin || [], ext, int);
    wall(b, 'r', T, D - T, b.F, H0, o.sideWinR || o.sideWin || [], ext, int);
    // encadrement de porte
    const fr = MAT.frame, dt = o.doorH || 2.9;
    lbox(b, fr, b.du0 - 0.12, b.F, -0.04, b.du0, b.F + dt + 0.12, T + 0.02, { t: 1 });
    lbox(b, fr, b.du1, b.F, -0.04, b.du1 + 0.12, b.F + dt + 0.12, T + 0.02, { t: 1 });
    lbox(b, fr, b.du0 - 0.12, b.F + dt, -0.04, b.du1 + 0.12, b.F + dt + 0.12, T + 0.02, { t: 1 });
    // portes vitrées ouvertes (coulissées sur les côtés)
    if (!o.noSlide) {
      lbox(b, MAT.glass, b.du0 + 0.02, b.F, T + 0.03, b.du0 + 0.02 + (b.du1 - b.du0) * 0.42, b.F + dt - 0.05, T + 0.07, { uv: [0, 0, 1, 1] });
      lbox(b, MAT.glass, b.du1 - 0.02 - (b.du1 - b.du0) * 0.42, b.F, T + 0.03, b.du1 - 0.02, b.F + dt - 0.05, T + 0.07, { uv: [0, 0, 1, 1] });
    }
    // plafond éclairé
    ceiling(b, H0 - 0.02, o.light);
    // les étages (façade à fenêtres) ou le toit seul
    if (b.h > H0 + 0.5) {
      lbox(b, ST.facade, 0, H0, 0, U, b.h, D, { face: true, bay: ST.bay || 3, t: [12, 3.4], skip: 'tb', col: true });
      // bandeau entre le rez-de-chaussée et les étages
      lbox(b, MAT.trim, -0.12, H0 - 0.05, -0.12, U + 0.12, H0 + 0.25, D + 0.12, { t: 2, skip: 'b' });
    }
    roof(b, b.h);
  }
  function ceiling(b, y, light) {
    const U = b.U, D = b.D, p = L(b, U / 2, D / 2);
    addPlane(b.cl, MAT.ceil, p[0], y, p[1], [0, -1, 0], (b.wx ? D : U) - 0.02, (b.wx ? U : D) - 0.02, [0, 0, (b.wx ? D : U) / 2, (b.wx ? U : D) / 2]);
    // panneaux lumineux
    const nu = Math.max(1, Math.round(U / 4)), nw = Math.max(1, Math.round(D / 4));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) {
      const u = (i + 0.5) * U / nu, w = (j + 0.5) * D / nw;
      lbox(b, MAT.lamp, u - 0.6, y - 0.04, w - 0.3, u + 0.6, y, w + 0.3, { uv: [0, 0, 1, 1], skip: 't' });
    }
  }
  function roof(b, h) {
    const U = b.U, D = b.D, tr = MAT.trim;
    lbox(b, tr, -0.15, h, -0.15, U + 0.15, h + 0.3, D + 0.15, { t: 2, skip: 't', col: true });
    lbox(b, MAT.roof, 0.15, h + 0.29, 0.15, U - 0.15, h + 0.3, D - 0.15, { t: 4, skip: 'xXzZb' });
    // acrotère
    lbox(b, tr, -0.15, h + 0.3, -0.15, U + 0.15, h + 0.85, 0.15, { t: 2 });
    lbox(b, tr, -0.15, h + 0.3, D - 0.15, U + 0.15, h + 0.85, D + 0.15, { t: 2 });
    lbox(b, tr, -0.15, h + 0.3, 0.15, 0.15, h + 0.85, D - 0.15, { t: 2 });
    lbox(b, tr, U - 0.15, h + 0.3, 0.15, U + 0.15, h + 0.85, D - 0.15, { t: 2 });
    // climatiseurs sur le toit
    const n = Math.max(1, Math.round(U * D / 160));
    for (let i = 0; i < n; i++) {
      const u = 2 + rnd() * (U - 4), w = 2 + rnd() * (D - 4);
      if (b.heli && Math.hypot(u - U / 2, w - D / 2) < 9) continue;
      lbox(b, MAT.acUnit, u - 0.7, h + 0.3, w - 0.5, u + 0.7, h + 1.3, w + 0.5, { t: 1, skip: 'b' });
    }
  }
  function mainSign(b, text, bg, fg, opt) {
    opt = opt || {};
    const width = opt.width || Math.min(b.U - 1.2, Math.max(4.5, text.length * 0.42 + 1.5));
    const height = opt.height || Math.min(width / 6.4, b.H0 - 0.2 - (b.F + (b.doorH || 2.9) + 0.25));
    const tw = width > 9 ? 1000 : width > 4.5 ? 760 : 500;
    const uv = signTex(text, bg, fg, { sub: opt.sub, frame: opt.frame, family: opt.family, w: tw, h: Math.round(tw * height / width) });
    const u = opt.u != null ? opt.u : (b.du0 + b.du1) / 2, y = opt.y != null ? opt.y : b.H0 - 0.2 - height / 2, w = opt.w || 0;
    lplane(b, sgn(uv), u, y, w - 0.085, 'f', width, height, uv);
    if (!opt.noBox) lbox(b, MAT.frame, u - width / 2 - 0.06, y - height / 2 - 0.06, w - 0.065, u + width / 2 + 0.06, y + height / 2 + 0.06, w, { t: 1 });
  }
  // un quadrilatère en coordonnées locales [u, y, w] (p0 bas-gauche ... p3 haut-gauche, vus du côté éclairé)
  function lquad(b, m, q0, q1, q2, q3, uv) {
    const P = q => { const p = L(b, q[0], q[2]); return [p[0], q[1], p[1]]; };
    const p0 = P(q0), p1 = P(q1), p2 = P(q2), p3 = P(q3);
    const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]];
    const n = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    quad(acc(b.cl, m), p0, p1, p2, p3, [n[0] / l, n[1] / l, n[2] / l], uv);
  }
  // un store en toile rayée : incliné depuis le mur, avec son lambrequin et ses joues
  function awning(b, cols, u0, u1) {
    const m = awnMat(), v = awnV(cols);
    const d = Math.min(1.6, b.P + 0.4), yb = 3.45, yf = 3.1, yv = 2.84, k = 1.6;
    lquad(b, m, [u0, yf, -d], [u1, yf, -d], [u1, yb, 0], [u0, yb, 0], [u0 / k, v, u1 / k, v]);
    lquad(b, m, [u0, yv, -d], [u1, yv, -d], [u1, yf, -d], [u0, yf, -d], [u0 / k, v, u1 / k, v]);
    lquad(b, m, [u0, yb - 0.12, 0], [u0, yv, -d], [u0, yf, -d], [u0, yb, 0], [0.02, v, 0.02, v]);
    lquad(b, m, [u1, yv, -d], [u1, yb - 0.12, 0], [u1, yb, 0], [u1, yf, -d], [0.02, v, 0.02, v]);
    // les bras du store
    for (const u of [u0 + 0.15, u1 - 0.15]) lbox(b, MAT.frame, u - 0.025, yf - 0.03, -d + 0.05, u + 0.025, yf + 0.02, -0.02, { t: 1 });
  }
  function lampsOut(b) {
    for (const u of [b.du0 - 0.5, b.du1 + 0.5]) lbox(b, MAT.lampOut, u - 0.12, 2.6, -0.16, u + 0.12, 2.95, 0, { uv: [0, 0, 1, 1] });
  }

  /* --- les intérieurs --- */
  function counter(b, u0, u1, w0, w1, h, top, front) {
    lbox(b, front || MAT.wood, u0, b.F, w0, u1, b.F + h - 0.05, w1, { t: 1.5, col: true, skip: 'b' });
    lbox(b, top || MAT.granite, u0 - 0.03, b.F + h - 0.05, w0 - 0.03, u1 + 0.03, b.F + h, w1 + 0.03, { t: 1.5 });
  }
  function atm(b, u, w, face, label) {
    // une borne posée contre le mur : face = côté de l'écran
    const p = L(b, u, w), n = ldir(b, face), r = [n[2], 0, -n[0]];
    const cx = p[0], cz = p[1];
    const hw = 0.38, hd = 0.28;
    const ax = Math.abs(n[0]) > 0.5;
    addBox(b.cl, MAT.atm, cx - (ax ? hd : hw), b.F, cz - (ax ? hw : hd), cx + (ax ? hd : hw), b.F + 1.62, cz + (ax ? hw : hd), { t: 1, col: true });
    addPlane(b.cl, sgn(ATM_UV), cx + n[0] * (hd + 0.01), b.F + 1.22, cz + n[2] * (hd + 0.01), n, 0.42, 0.32, ATM_UV);
    addPlane(b.cl, sgn(ATM_SIGN), cx + n[0] * (hd + 0.01), b.F + 1.5, cz + n[2] * (hd + 0.01), n, 0.66, 0.16, ATM_SIGN);
    const fx = cx + n[0] * (hd + 0.06), fz = cz + n[2] * (hd + 0.06), ex = Math.abs(r[0]) * 0.22 + Math.abs(n[0]) * 0.06, ez = Math.abs(r[2]) * 0.22 + Math.abs(n[2]) * 0.06;
    addBox(b.cl, MAT.frame, fx - ex, b.F + 0.92, fz - ez, fx + ex, b.F + 0.98, fz + ez, { t: 1 });
    const s = { b, key: 'atm', x: cx + n[0] * 0.95, z: cz + n[2] * 0.95, r: 1.0, label: label || 'Distributeur de billets', go: () => openATM(b) };
    b.spots.push(s);
    return s;
  }
  function tableSet(b, u, w, chairs) {
    lcyl(b, MAT.metal, u, b.F, w, b.F + 0.72, 0.05, 0.05, 8, { top: false });
    lcyl(b, MAT.wood, u, b.F + 0.72, w, b.F + 0.76, 0.42, 0.42, 16, { col: true });
    for (let k = 0; k < (chairs || 2); k++) {
      const a = k / (chairs || 2) * Math.PI * 2 + 0.4, cu = u + Math.sin(a) * 0.68, cw = w + Math.cos(a) * 0.68;
      lbox(b, MAT.chair, cu - 0.2, b.F + 0.42, cw - 0.2, cu + 0.2, b.F + 0.47, cw + 0.2, { t: 1 });
      lbox(b, MAT.metal, cu - 0.03, b.F, cw - 0.03, cu + 0.03, b.F + 0.42, cw + 0.03, { t: 1 });
      const bu = u + Math.sin(a) * 0.86, bw = w + Math.cos(a) * 0.86;
      lbox(b, MAT.chair, bu - (Math.abs(Math.cos(a)) > 0.7 ? 0.2 : 0.03), b.F + 0.47, bw - (Math.abs(Math.cos(a)) > 0.7 ? 0.03 : 0.2), bu + (Math.abs(Math.cos(a)) > 0.7 ? 0.2 : 0.03), b.F + 0.92, bw + (Math.abs(Math.cos(a)) > 0.7 ? 0.03 : 0.2), { t: 1 });
    }
  }
  function cafeInside(b) {
    const U = b.U, D = b.D, cw0 = D - 4.3, cw1 = D - 3.5, cu0 = U * 0.2, cu1 = U * 0.8;
    counter(b, cu0, cu1, cw0, cw1, 1.08, MAT.granite, b.diner ? MAT.chrome : MAT.wood);
    lbox(b, MAT.glass, U * 0.56, b.F + 1.08, cw0 + 0.05, cu1 - 0.1, b.F + 1.5, cw1 - 0.1, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.cake, U * 0.58, b.F + 1.1, cw0 + 0.15, cu1 - 0.15, b.F + 1.2, cw1 - 0.2, { uv: [0, 0, 1, 1] });
    // comptoir du fond, machine à café, étagère de tasses, menu
    counter(b, 1, U - 1, D - 0.95, D - T, 0.95, MAT.granite, MAT.wood);
    lbox(b, MAT.chrome, U * 0.35, b.F + 0.95, D - 0.85, U * 0.35 + 0.9, b.F + 1.55, D - 0.4, { t: 1 });
    lbox(b, MAT.wood, 1, b.F + 1.9, D - 0.6, U - 1, b.F + 1.95, D - T, { t: 1 });
    lplane(b, sgn(MENU_UV), U / 2, b.F + 2.75, D - T - 0.02, 'f', Math.min(4.2, U - 3), Math.min(4.2, U - 3) * 0.56, MENU_UV);
    for (const u of [U * 0.3, U * 0.5, U * 0.7]) { lcyl(b, MAT.black, u, b.H0 - 0.9, cw0 + 0.4, b.H0 - 0.02, 0.01, 0.01, 4, { top: false }); lcyl(b, MAT.lampWarm, u, b.H0 - 1.15, cw0 + 0.4, b.H0 - 0.9, 0.22, 0.08, 12); }
    // tables
    const rows = Math.max(1, Math.floor((cw0 - 2.6) / 2.2)), cols = Math.max(1, Math.floor((U - 2) / 3)), tbl = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = 1.6 + (i + 0.5) * (U - 3.2) / cols, w = 2.2 + j * 2.2;
      if (w < 4.5 && u > b.du0 - 1.2 && u < b.du1 + 1.2) continue;
      tableSet(b, u, w, 2);
      tbl.push([u, w]);
    }
    // des clients attablés : seuls, à deux, une table sur deux libre
    tbl.forEach(([u, w], i) => { if (i % 2) return; tableGuest(b, u, w, i % 4 ? Math.PI + 0.4 : 0.4); if (i % 4 === 0) tableGuest(b, u, w, Math.PI + 0.4); });
    // terrasse
    const cur = CUR; CUR = null;
    if (b.P >= 2.4) for (const u of [1.6, U - 1.6]) {
      tableSet(b, u, -b.P * 0.55, 2);
      tableGuest(b, u, -b.P * 0.55, u < U / 2 ? 0.4 : Math.PI + 0.4);         // en terrasse, au soleil
      lcyl(b, MAT.metal, u, b.F + 0.76, -b.P * 0.55, b.F + 2.3, 0.025, 0.025, 6, { top: false });
      lcyl(b, awnMat(), u, b.F + 2.05, -b.P * 0.55, b.F + 2.45, 1.25, 0.05, 16, { vfix: awnV(b.awning) });
    }
    CUR = cur;
    staff(b, b.diner ? KIT('pnj_femme') : PAL('pnj_blond'), U / 2, D - 2.3, U / 2, 1, b.diner ? 1.72 : 1.75);
    spot(b, 'counter', U / 2, cw0 - 0.75, '☕ ' + b.name + ' : commander', () => openFood(b));
  }
  // la brasserie : salle à carreaux noirs et blancs, nappes blanches, banquette de bar en zinc, lambris, suspensions en laiton ;
  // la cuisine au fond derrière le passe-plat (le cuisinier), le maître d'hôtel à son pupitre, un serveur, des clients attablés
  function restoInside(b) {
    const U = b.U, D = b.D, F = b.F, H = b.H0, KW = D - 3.4;
    MAT.cloth = MAT.cloth || pbr('cloth', { color: '#f3f0e8', rough: 0.92 });
    MAT.bottle = MAT.bottle || pbr('bottle', { color: '#1f4a2c', rough: 0.18, metal: 0.1 });
    // le mur de la cuisine : le passe-plat (u 8,5 à 13,5) et la porte battante (u 16 à 17,2)
    const kw = (u0, u1, y0, y1) => lbox(b, MAT.inWarm, u0, F + y0, KW, u1, F + y1, KW + 0.3, { t: 3, col: true, skip: 'b' });
    // (le passe-plat reste ouvert à la vue, mais pas à la caméra ni à un saut par-dessus le comptoir)
    { const p = L(b, 8.5, KW), q = L(b, 13.5, KW + 0.3); addCol(b.cl, Math.min(p[0], q[0]), F + 1.05, Math.min(p[1], q[1]), Math.max(p[0], q[0]), F + 2.0, Math.max(p[1], q[1])); }
    kw(T, 8.5, 0, H - F); kw(8.5, 13.5, 0, 1.05); kw(8.5, 13.5, 2.0, H - F); kw(13.5, 16, 0, H - F); kw(16, 17.2, 2.2, H - F); kw(17.2, U - T, 0, H - F);
    lbox(b, MAT.woodDark, 16.05, F, KW - 0.03, 17.15, F + 2.18, KW + 0.02, { t: 1, col: true });
    lbox(b, MAT.chrome, 16.4, F + 1.35, KW - 0.05, 16.8, F + 1.75, KW - 0.03, { t: 1 });
    lbox(b, MAT.chrome, 8.5, F + 1.02, KW - 0.25, 13.5, F + 1.07, KW + 0.55, { t: 1 });
    for (const u of [9.4, 11, 12.6]) lbox(b, MAT.lampWarm, u - 0.25, F + 1.82, KW + 0.1, u + 0.25, F + 1.9, KW + 0.5, { uv: [0, 0, 1, 1] });
    // la cuisine : fourneaux, plan de travail, la hotte
    lbox(b, MAT.steel, 2.5, F, D - 1.0, U - 2.5, F + 0.9, D - T, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.black, 2.5, F + 0.9, D - 1.0, U - 2.5, F + 0.94, D - T, { t: 1 });
    lbox(b, MAT.chrome, 2.5, F + 2.0, D - 1.1, U - 2.5, F + 2.45, D - T, { t: 1 });
    // le bar en zinc, à gauche, les tabourets, les bouteilles sur les étagères
    counter(b, 1.5, 2.3, 6.0, 12.0, 1.1, MAT.chrome, MAT.woodDark);
    for (const y of [1.3, 1.85]) {
      lbox(b, MAT.woodDark, T, F + y, 6.2, T + 0.32, F + y + 0.04, 11.8, { t: 1 });
      for (let w = 6.45; w < 11.7; w += 0.38) lcyl(b, MAT.bottle, T + 0.16, F + y + 0.04, w, F + y + 0.34, 0.04, 0.04, 6);
    }
    for (const w of [7, 9, 11]) { lcyl(b, MAT.chrome, 3.0, F, w, F + 0.7, 0.025, 0.025, 6, { top: false }); lcyl(b, MAT.leather, 3.0, F + 0.7, w, F + 0.76, 0.19, 0.19, 12); lcyl(b, MAT.black, 3.0, F, w, F + 0.02, 0.2, 0.2, 12); }
    // le lambris, les affiches, les plantes, les suspensions
    lbox(b, MAT.woodDark, U - T - 0.04, F, 2.4, U - T, F + 1.15, KW, { t: 2 });
    lbox(b, MAT.woodDark, T, F, 0.6, T + 0.04, F + 1.15, 5.8, { t: 2 });
    for (const w of [5.5, 10.5]) lplane(b, MAT.art, U - T - 0.03, F + 2.25, w, 'l', 1.5, 1.05, [0, 0, 1, 1]);
    for (const [u, w] of [[1.0, 1.2], [U - 1.0, 13.6], [1.0, 13.6]]) plant(b, u, w);
    for (const u of [6.8, 11, 15.6]) for (const w of [5.9, 11.9]) { lcyl(b, MAT.brass, u, H - 0.9, w, H - 0.02, 0.012, 0.012, 4, { top: false }); lcyl(b, MAT.lampWarm, u, H - 1.22, w, H - 0.9, 0.2, 0.1, 12); }
    // l'ardoise du jour, le pupitre du maître d'hôtel
    lplane(b, sgn(RMENU_UV), U - T - 0.02, F + 1.95, 3.6, 'l', 2.0, 1.44, RMENU_UV);
    lbox(b, MAT.woodDark, 13.4, F, 1.35, 14.2, F + 1.12, 2.0, { t: 1, col: true });
    lbox(b, MAT.brass, 13.35, F + 1.12, 1.3, 14.25, F + 1.16, 2.05, { t: 1 });
    // les tables nappées (une rangée de plus au fond), des clients attablés, deux tables gardées libres pour toi
    const cols = [5.2, 8.4, 14.0, 17.2, 20.2], rows = [4.4, 7.4, 10.4, 13.0];
    const who = [2, 0, 1, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0];
    let k = 0; b.mealSeats = [];
    for (const w of rows) for (const u of cols) {
      tableSet(b, u, w, 2);
      lcyl(b, MAT.cloth, u, F + 0.6, w, F + 0.772, 0.47, 0.47, 24);
      const n = who[k++] || 0;
      if (n) tableGuest(b, u, w, Math.PI + 0.4);
      if (n > 1) tableGuest(b, u, w, 0.4);
      for (let j = 0; j < n; j++) { const a = j ? 0.4 : Math.PI + 0.4; lcyl(b, MAT.white, u + Math.sin(a) * 0.26, F + 0.772, w + Math.cos(a) * 0.26, F + 0.786, 0.13, 0.13, 14); }
      if (!n && (k === 12 || k === 14)) b.mealSeats.push({ tu: u, tw: w, u: u + Math.sin(Math.PI + 0.4) * 0.68, w: w + Math.cos(Math.PI + 0.4) * 0.68 });
    }
    // la terrasse sous le store
    const cur = CUR; CUR = null;
    if (b.P >= 2.4) for (const u of [1.6, 4.6, U - 4.6, U - 1.6]) {
      tableSet(b, u, -b.P * 0.55, 2);
      lcyl(b, MAT.cloth, u, F + 0.6, -b.P * 0.55, F + 0.772, 0.47, 0.47, 24);
      if (u === 1.6 || u === U - 4.6) tableGuest(b, u, -b.P * 0.55, u < U / 2 ? 0.4 : Math.PI + 0.4);
    }
    CUR = cur;
    staff(b, KIT('pnj_agent'), 14.75, 1.7, 11, 1.7, 1.8);                     // le maître d'hôtel
    staff(b, KIT('james'), 11.2, 8.8, 8.4, 7.4, 1.78);                        // le serveur
    staff(b, PAL('pnj_pull'), 0.9, 9.0, 4, 9.0, 1.76);                        // le barman
    staff(b, PAL('pnj_blond'), 11, KW + 1.4, 11, 0, 1.76);                    // le cuisinier, derrière le passe
    guest(b, 3.0, 9.0, 1.9, 9.0, true, 0.23);                                 // un habitué au comptoir
    spot(b, 'desk', 12.6, 1.9, '🍽️ ' + b.name + ' : une table pour manger', () => openResto(b));
  }
  // la boulangerie : la vitrine des gâteaux, la caisse, le mur à pain (baguettes, boules), le four, la file des clients
  function bakeryInside(b) {
    const U = b.U, D = b.D, F = b.F, H = b.H0;
    MAT.bread = MAT.bread || pbr('bread', { color: '#c98a3e', rough: 0.85 });
    MAT.crust = MAT.crust || pbr('crust', { color: '#9c5f24', rough: 0.9 });
    // la vitrine réfrigérée et la caisse
    counter(b, 1.6, 10.6, 6.2, 7.0, 0.95, MAT.white, MAT.woodDark);
    lbox(b, MAT.cake, 1.75, F + 0.96, 6.32, 10.45, F + 1.07, 6.88, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.glass, 1.7, F + 0.95, 6.25, 10.5, F + 1.38, 6.95, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.black, 9.55, F + 1.38, 6.45, 10.1, F + 1.62, 6.85, { t: 1 });
    // le mur à pain : un grand meuble de bois, les paniers de baguettes, les boules sur l'étagère
    lbox(b, MAT.wood, 1.0, F, D - 0.4, 11.0, F + 2.5, D - T, { t: 2, col: true, skip: 'b' });
    for (const y of [0.85, 1.6, 2.25]) lbox(b, MAT.woodDark, 1.0, F + y, D - 1.0, 11.0, F + y + 0.05, D - 0.4, { t: 1, col: y < 1 });
    lbox(b, MAT.woodDark, 1.0, F, D - 1.0, 11.0, F + 0.85, D - 0.95, { t: 1, col: true });
    for (const u of [2.4, 5.2, 8.0]) {
      lcyl(b, MAT.crust, u, F + 0.9, D - 0.7, F + 1.2, 0.26, 0.3, 12, { top: false });
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; lcyl(b, MAT.bread, u + Math.sin(a) * 0.14, F + 0.95, D - 0.7 + Math.cos(a) * 0.12, F + 1.55 + (i % 3) * 0.04, 0.032, 0.026, 6); }
    }
    for (let u = 1.6; u < 10.6; u += 0.62) lcyl(b, MAT.bread, u, F + 1.65, D - 0.72, F + 1.77, 0.15, 0.1, 10);
    for (let u = 1.6; u < 10.6; u += 0.55) lbox(b, MAT.crust, u - 0.16, F + 2.3, D - 0.85, u + 0.16, F + 2.4, D - 0.55, { t: 1 });
    // le four à sole, à droite, et le boulanger qui enfourne
    lbox(b, MAT.steel, 12.2, F, 9.4, U - T, F + 2.1, 12.2, { t: 1, col: true, skip: 'b' });
    lbox(b, MAT.black, 12.17, F + 0.75, 9.7, 12.2, F + 1.55, 11.9, { t: 1 });
    lbox(b, MAT.lampWarm, 12.16, F + 0.85, 10.0, 12.17, F + 1.0, 11.6, { uv: [0, 0, 1, 1] });
    // les prix au mur, les suspensions au-dessus du comptoir
    lplane(b, sgn(BMENU_UV), 6.0, F + 3.25, D - T - 0.02, 'f', 2.6, 1.62, BMENU_UV);
    for (const u of [3.2, 6.1, 9.0]) { lcyl(b, MAT.black, u, H - 0.8, 6.6, H - 0.02, 0.01, 0.01, 4, { top: false }); lcyl(b, MAT.lampWarm, u, H - 1.05, 6.6, H - 0.8, 0.2, 0.07, 12); }
    // une petite table près de la vitrine, et en terrasse
    tableSet(b, 2.2, 2.4, 2);
    tableGuest(b, 2.2, 2.4, Math.PI + 0.4);
    const cur = CUR; CUR = null;
    if (b.P >= 2.4) { tableSet(b, 1.8, -b.P * 0.55, 2); tableGuest(b, 1.8, -b.P * 0.55, 0.4); }   // (côté rue calme, pas côté station-service)
    CUR = cur;
    staff(b, KIT('pnj_femme'), 6.0, 7.9, 6.0, 0, 1.7);                        // la boulangère
    staff(b, PAL('pnj_blond'), 11.55, 10.8, 13, 10.8, 1.76);                   // le boulanger, devant son four
    // la file d'attente devant la caisse (comme tous les matins)
    guest(b, 8.5, 5.45, 8.5, 7.5); guest(b, 8.7, 4.45, 8.5, 7.5); guest(b, 9.0, 3.45, 8.6, 7.5);
    spot(b, 'counter', 4.4, 5.45, '🥖 ' + b.name + ' : commander', () => openFood(b));
  }
  function groceryInside(b, open) {
    const U = b.U, D = b.D;
    // rayons
    for (let w = 4.6; w < D - 2.6; w += 2.6) {
      lbox(b, MAT.shelfP, 1.4, b.F, w, U - 4.2, b.F + 1.75, w + 0.62, { t: [2, 2], col: true, skip: 'b' });
      lbox(b, MAT.white, 1.4, b.F + 1.75, w, U - 4.2, b.F + 1.8, w + 0.62, { t: 1 });
    }
    // frigos au fond
    lbox(b, MAT.fridgeBody, 0.6, b.F, D - 1.0, U - 0.6, b.F + 2.15, D - T, { t: 2, col: true, skip: 'b' });
    lplane(b, MAT.fridge, U / 2, b.F + 1.1, D - 1.02, 'f', U - 1.4, 1.95, [0, 0, (U - 1.4) / 2, 1]);
    // caisse près de l'entrée (à droite)
    counter(b, U - 2.9, U - 2.1, 1.3, 3.6, 1.0, MAT.granite, MAT.white);
    lbox(b, MAT.black, U - 2.75, b.F + 1.0, 2.2, U - 2.3, b.F + 1.25, 2.6, { t: 1 });
    lbox(b, MAT.shelfP, U - 0.9, b.F + 0.9, 1.2, U - T, b.F + 2.4, 3.6, { t: [2, 2] });
    lplane(b, sgn(OPEN_UV), U / 2, 2.9, T + 0.02, 'b', 3.2, 0.8, OPEN_UV);
    staff(b, PAL('pnj_pull'), U - 1.45, 2.45, U - 4, 2.45, 1.76);
    if (D - 2.6 > 7.2) { guest(b, U * 0.3, 5.85, U * 0.3, 4.9); guest(b, U * 0.55, 6.6, U * 0.55, 7.5); }   // des clients devant les rayons
    spot(b, 'till', U - 3.55, 2.45, (open ? '⛽ ' : '🛒 ') + b.name + ' : caisse', () => (open || openFood)(b));
    atm(b, T + 0.3, 1.6, 'r', 'Distributeur de billets');
  }
  function gunInside(b) {
    const U = b.U, D = b.D, cw0 = D - 4.4, cw1 = D - 3.6;
    counter(b, U * 0.15, U * 0.85, cw0, cw1, 1.0, MAT.glass, MAT.black);
    lbox(b, MAT.gunWall, U * 0.15 + 0.05, b.F + 0.6, cw0 + 0.05, U * 0.85 - 0.05, b.F + 0.62, cw1 - 0.05, { t: [2, 1] });
    lplane(b, MAT.gunWall, U / 2, b.F + 2.0, D - T - 0.02, 'f', U - 1.2, 2.2, [0, 0, (U - 1.2) / 4, 1]);
    lbox(b, MAT.ammo, T, b.F, 2, 0.9, b.F + 2.1, D - 5, { t: [2, 2], col: true, skip: 'b' });
    lplane(b, sgn(GUNPOSTER_UV), U - T - 0.02, b.F + 2.1, D * 0.4, 'l', 2.6, 1.3, GUNPOSTER_UV);
    staff(b, KIT('pnj_soldat'), U / 2, D - 2.3, U / 2, 1, 1.8);          // (l'armurier : un ancien militaire)
    guest(b, U * 0.27, cw0 - 0.55, U * 0.27, cw0 + 0.4);                     // un client penché sur la vitrine
    spot(b, 'counter', U / 2, cw0 - 0.75, '🔫 ' + b.name + ' : comptoir', () => openGuns(b));
    // barreaux aux fenêtres
    const cur = CUR; CUR = null;
    for (const h of b.win || []) for (let a = h.a + 0.15; a < h.b; a += 0.16) lbox(b, MAT.black, a - 0.015, b.F + h.bottom, -0.06, a + 0.015, b.F + h.top, -0.03, { t: 1 });
    CUR = cur;
  }
  function hospitalInside(b) {
    const U = b.U, D = b.D, small = !!b.small;
    const dw = small ? 6.5 : 8.5;
    counter(b, U / 2 - (small ? 2.2 : 3.5), U / 2 + (small ? 2.2 : 3.5), dw, dw + 0.8, 1.1, MAT.white, MAT.whiteBlue);
    if (small) lplane(b, sgn(RECEPT_UV), U / 2, b.F + 3.2, D - T - 0.02, 'f', 4.2, 1.05, RECEPT_UV);
    // chaises d'attente
    for (let r = 0; r < (small ? 1 : 2); r++) for (let i = 0; i < (small ? 5 : 8); i++) {
      const u = (small ? 2 : 3) + i * 0.62, w = 3.2 + r * 1.6;
      lbox(b, MAT.whiteBlue, u - 0.26, b.F + 0.42, w - 0.25, u + 0.26, b.F + 0.48, w + 0.25, { t: 1 });
      lbox(b, MAT.whiteBlue, u - 0.26, b.F + 0.48, w + 0.2, u + 0.26, b.F + 0.95, w + 0.25, { t: 1 });
      lbox(b, MAT.metal, u - 0.03, b.F, w - 0.03, u + 0.03, b.F + 0.42, w + 0.03, { t: 1 });
    }
    if (!small) {
      // couloirs et ascenseurs au fond (le hall d'accueil s'ouvre sur un grand couloir)
      lbox(b, MAT.inWall, U / 2 - 9.15, b.F + 3.0, 14, U / 2 + 9.15, b.H0, 14.3, { t: 3, skip: 'b' });
      lplane(b, sgn(RECEPT_UV), U / 2, b.F + 3.6, 13.98, 'f', 4.2, 1.05, RECEPT_UV);
      for (const u of [U / 2 - 9, U / 2 + 9]) {
        lbox(b, MAT.inWall, u - 0.15, b.F, 14, u + 0.15, b.H0, D - T, { t: 3, col: true, skip: 'b' });
      }
      for (const u of [U / 2 - 3, U / 2, U / 2 + 3]) lbox(b, MAT.chrome, u - 0.7, b.F, D - T - 0.05, u + 0.7, b.F + 2.3, D - T, { t: 1 });
      lbox(b, MAT.inWall, 0.3, b.F, 14, U / 2 - 9.15, b.H0, 14.3, { t: 3, col: true, skip: 'b' });
      lbox(b, MAT.inWall, U / 2 + 9.15, b.F, 14, U - 0.3, b.H0, 14.3, { t: 3, col: true, skip: 'b' });
    }
    staff(b, KIT('pnj_femme'), U / 2, dw + 1.6, U / 2, dw - 2, 1.72);
    staff(b, PAL('pnj_pull'), U / 2 + (small ? 3 : 5), dw + 2.5, U / 2, 2, 1.8);
    // des patients qui attendent leur tour (assis sur les chaises d'attente)
    for (const [r, i] of small ? [[0, 1], [0, 3]] : [[0, 1], [0, 4], [1, 6]]) { const u = (small ? 2 : 3) + i * 0.62, w = 3.2 + r * 1.6; guest(b, u, w, u, w - 2, true); }
    spot(b, 'desk', U / 2, dw - 0.75, '🏥 ' + b.name + ' : accueil', () => openHospital(b));
  }
  function bankInside(b) {
    const U = b.U, D = b.D, big = b.bank === 'centrale';
    const vd = big ? 9 : Math.max(5.5, Math.min(7, D * 0.3)), vw = big ? 12 : Math.min(10, U - 4);
    const vw0 = D - T - vd, vu0 = U / 2 - vw / 2, vu1 = U / 2 + vw / 2;   // salle du coffre (au fond)
    const cw = Math.max(5, (vw0 - 1) * 0.5);                                // guichets
    b.vault = { u0: vu0, u1: vu1, w0: vw0, w1: D - T };
    // guichets : comptoir + vitres, avec un passage pour le personnel à droite
    const gap0 = U - 3.4, gap1 = U - 2.3;
    counter(b, 1.2, gap0, cw, cw + 0.9, 1.12, MAT.marbleTop, MAT.woodDark);
    counter(b, gap1, U - T, cw, cw + 0.9, 1.12, MAT.marbleTop, MAT.woodDark);
    lbox(b, MAT.glass, 1.2, b.F + 1.12, cw + 0.4, gap0, b.F + 2.35, cw + 0.46, { uv: [0, 0, 1, 1], col: true });
    for (let u = 1.2 + 2.2; u < gap0 - 0.5; u += 2.2) lbox(b, MAT.brass, u - 0.03, b.F + 1.12, cw + 0.38, u + 0.03, b.F + 2.35, cw + 0.48, { t: 1 });
    lplane(b, sgn(GUICHET_UV), (1.2 + gap0) / 2, b.F + 2.75, cw + 0.43, 'f', 2.6, 0.5, GUICHET_UV);
    // mur du coffre, porte ronde, salle forte
    const th = 0.7, door0 = U / 2 - 1.2, door1 = U / 2 + 1.2;
    lbox(b, MAT.vaultWall, vu0, b.F, vw0, door0, b.H0, vw0 + th, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, door1, b.F, vw0, vu1, b.H0, vw0 + th, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, door0, b.F + 2.6, vw0, door1, b.H0, vw0 + th, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, vu0 - th, b.F, vw0, vu0, b.H0, D - T, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, vu1, b.F, vw0, vu1 + th, b.H0, D - T, { t: 2, col: true, skip: 'b' });
    lplane(b, sgn(VAULT_UV), U / 2, b.F + 3.1, vw0 - 0.02, 'f', 2.4, 0.42, VAULT_UV);
    // le contenu : liasses de billets sur des étagères, lingots (Banque Centrale), chariots
    for (const side of [0, 1]) {
      const u0 = side ? vu1 - 0.7 : vu0, u1 = side ? vu1 : vu0 + 0.7;
      for (let k = 0; k < 4; k++) {
        const y = b.F + 0.3 + k * 0.6;
        lbox(b, MAT.metal, u0, y - 0.04, vw0 + th + 0.3, u1, y, D - T - 0.3, { t: 1 });
        lbox(b, MAT.cash, u0 + 0.05, y, vw0 + th + 0.4, u1 - 0.05, y + 0.3, D - T - 0.4, { t: [0.5, 0.25] });
      }
      lbox(b, MAT.metal, u0, b.F, vw0 + th + 0.3, u1, b.F + 2.7, vw0 + th + 0.35, { t: 1, col: true });
    }
    const nPal = big ? 4 : 2;
    for (let i = 0; i < nPal; i++) {
      const u = U / 2 - (nPal - 1) * 0.8 + i * 1.6, w = vw0 + th + vd * 0.55;
      lbox(b, MAT.woodDark, u - 0.55, b.F, w - 0.45, u + 0.55, b.F + 0.14, w + 0.45, { t: 1, col: true });
      if (big && i % 2 === 0) for (let k = 0; k < 4; k++) lbox(b, MAT.gold, u - 0.45, b.F + 0.14 + k * 0.09, w - 0.35, u + 0.45, b.F + 0.22 + k * 0.09, w + 0.35, { t: 1 });
      else lbox(b, MAT.cash, u - 0.45, b.F + 0.14, w - 0.35, u + 0.45, b.F + 0.84, w + 0.35, { t: [0.5, 0.25] });
    }
    // salle d'attente, plantes, colonnes
    for (let i = 0; i < 4; i++) {
      const u = 2 + i * 0.62;
      lbox(b, MAT.leather, u - 0.27, b.F + 0.42, 2.6, u + 0.27, b.F + 0.5, 3.1, { t: 1 });
      lbox(b, MAT.leather, u - 0.27, b.F + 0.5, 3.05, u + 0.27, b.F + 1.0, 3.12, { t: 1 });
    }
    if (big) for (const u of [U * 0.25, U * 0.75]) for (const w of [3.5, cw - 1.5]) lcyl(b, MAT.marbleTop, u, b.F, w, b.H0, 0.35, 0.35, 16, { col: true, top: false });
    // la porte ronde du coffre (mobile) et sa collision
    const p = L(b, U / 2, vw0 + 0.05), n = ldir(b, 'f');
    b.vdoor = { x: p[0], z: p[1], n, hinge: L(b, door0 - 0.05, vw0 - 0.05), open: 0, want: 0, col: null, mesh: null, piv: null };
    // personnel et vigile
    staff(b, KIT('james'), (1.2 + gap0) / 2 - 2.2, cw + 1.6, (1.2 + gap0) / 2 - 2.2, cw - 2, 1.78);
    staff(b, KIT('pnj_femme'), (1.2 + gap0) / 2 + 2.2, cw + 1.6, (1.2 + gap0) / 2 + 2.2, cw - 2, 1.72);
    staff(b, 'models/characters/mallcop.json', b.du1 + 1.4, 1.6, b.du1 + 1.4, 6, 1.8);
    guest(b, (1.2 + gap0) / 2 - 2.2, cw - 0.5, (1.2 + gap0) / 2 - 2.2, cw + 1.6);
    guest(b, (1.2 + gap0) / 2 - 2.2, cw - 1.6, (1.2 + gap0) / 2 - 2.2, cw + 1.6);
    spot(b, 'teller', (1.2 + gap0) / 2, cw - 0.8, '🏦 ' + b.name + ' : guichet', () => openTeller(b));
    spot(b, 'vault', U / 2, vw0 - 1.0, '🔒 ' + b.name + ' : coffre-fort', () => vaultGo(b), 1.4);
    spot(b, 'loot', U / 2, vw0 + th + vd * 0.3, '💰 Remplir le sac', () => lootGo(b), 1.6);
    atm(b, 1.0, -0.12, 'f', 'Distributeur ' + b.name);
  }
  function vaultDoor(b) {
    const d = b.vdoor, piv = new B.Li('ec_vaultPivot_' + b.id, scene);
    piv.position.set(d.hinge[0], b.F, d.hinge[1]);
    const disc = B.yi.CreateCylinder('ec_vaultDoor_' + b.id, { height: 0.55, diameter: 2.55, tessellation: 32 }, scene);
    disc.material = MAT.vaultSteel; disc.parent = piv;
    // la porte est dans le plan du mur : son axe suit la normale du mur
    const along = [b.ux, 0, b.uz];
    disc.position.set(along[0] * 1.25 + d.n[0] * 0.3, 1.3, along[2] * 1.25 + d.n[2] * 0.3);
    disc.rotation.set(Math.abs(d.n[2]) > 0.5 ? Math.PI / 2 : 0, 0, Math.abs(d.n[0]) > 0.5 ? Math.PI / 2 : 0);
    // le volant à trois rayons, le moyeu, le cadran et la couronne de verrous : un seul maillage chromé
    const nx = Math.abs(d.n[0]) > 0.5, C = [along[0] * 1.25, 1.3, along[2] * 1.25], face = 0.3 + 0.275;
    const at = (m, r, a, out) => { m.position.set(C[0] + along[0] * Math.cos(a) * r + d.n[0] * (face + out), C[1] + Math.sin(a) * r, C[2] + along[2] * Math.cos(a) * r + d.n[2] * (face + out)); m.rotation.copyFrom(disc.rotation); return m; };
    const parts = [];
    parts.push(at(B.yi.CreateTorus('ec_vw', { diameter: 0.9, thickness: 0.07, tessellation: 24 }, scene), 0, 0, 0.09));
    parts.push(at(B.yi.CreateCylinder('ec_vh', { height: 0.16, diameter: 0.24, tessellation: 16 }, scene), 0, 0, 0.08));
    for (let i = 0; i < 3; i++) {
      const s = B.yi.CreateBox('ec_vs', nx ? { width: 0.05, height: 0.05, depth: 0.88 } : { width: 0.88, height: 0.05, depth: 0.05 }, scene);
      s.position.set(C[0] + d.n[0] * (face + 0.09), C[1], C[2] + d.n[2] * (face + 0.09));
      if (nx) s.rotation.x = i * Math.PI / 3; else s.rotation.z = i * Math.PI / 3;
      parts.push(s);
    }
    parts.push(at(B.yi.CreateCylinder('ec_vd', { height: 0.07, diameter: 0.22, tessellation: 20 }, scene), 0.66, Math.PI / 2, 0.035));
    for (let i = 0; i < 16; i++) parts.push(at(B.yi.CreateCylinder('ec_vb', { height: 0.05, diameter: 0.1, tessellation: 8 }, scene), 1.07, (i + 0.5) / 16 * Math.PI * 2, 0.025));
    const wheel = B.Re.MergeMeshes(parts, true, true) || parts[0];
    wheel.name = 'ec_vaultWheel_' + b.id;
    wheel.material = MAT.chrome; wheel.parent = piv;
    for (const m of [disc, wheel]) { m.isPickable = false; m.receiveShadows = true; if (B.shadow) B.shadow.addShadowCaster(m, false); }
    d.piv = piv; d.mesh = disc;
    // collision de la porte fermée
    const box = B.yi.CreateBox('ec_vaultCol_' + b.id, { width: 2.4, height: 2.5, depth: 0.5 }, scene);
    box.position.set(d.x, b.F + 1.25, d.z);
    if (Math.abs(d.n[0]) > 0.5) box.rotation.y = Math.PI / 2;
    box.isVisible = false; box.isPickable = false;
    d.colMesh = box; d.col = new B.ha(box, B.Fa.BOX, { mass: 0 }, scene);
  }
  function setVaultCol(b, on) {
    const d = b.vdoor; if (!d) return;
    if (on && !d.col) d.col = new B.ha(d.colMesh, B.Fa.BOX, { mass: 0 }, scene);
    else if (!on && d.col) { try { d.col.dispose(); } catch (e) {} d.col = null; }
  }
  function bankFront(b) {
    const U = b.U, big = b.bank === 'centrale';
    if (big) {
      // perron et colonnade
      // quatre marches du trottoir au hall (le hall est 60 cm plus haut)
      for (let k = 0; k < 4; k++) lbox(b, MAT.stoneStep, -1.2, 0, -b.P + 0.3 + k * 0.42, U + 1.2, FLOOR + (k + 1) * 0.15, 0, { t: 2, col: true, skip: 'b' });
      for (let i = 0; i < 6; i++) {
        const u = U / 2 - 7.5 + i * 3;
        if (u > b.du0 - 0.6 && u < b.du1 + 0.6) continue;
        lcyl(b, MAT.stoneCol, u, b.F + 0.15, -1.6, b.H0 + 0.1, 0.42, 0.36, 18, { col: true, top: false });
        lbox(b, MAT.trim, u - 0.55, b.F, -2.15, u + 0.55, b.F + 0.15, -1.05, { t: 1 });
        lbox(b, MAT.trim, u - 0.5, b.H0 - 0.15, -2.1, u + 0.5, b.H0 + 0.1, -1.1, { t: 1 });
      }
      lbox(b, MAT.trim, U / 2 - 9, b.H0 + 0.1, -2.3, U / 2 + 9, b.H0 + 0.9, 0, { t: 2 });
      mainSign(b, 'BANQUE CENTRALE', '#2b2416', '#e9d9a8', { width: 15, height: 1.6, y: b.h - 1.6, family: 'Georgia, serif', frame: '#b08d3a' });
      mainSign(b, 'Fondée en 1898', '#2b2416', '#e9d9a8', { width: 4.2, height: 0.5, y: b.H0 + 0.5, w: -2.3, family: 'Georgia, serif' });
    } else {
      mainSign(b, b.name.toUpperCase(), b.style === 'glass' ? '#0d2a4a' : '#2b2416', b.style === 'glass' ? '#ffffff' : '#e9d9a8', { sub: 'Banque · distributeurs 24h/24', frame: b.style === 'glass' ? '#4fc3f7' : '#b08d3a' });
    }
  }

  /* --- la pharmacie --- */
  // la croix verte lumineuse, en drapeau perpendiculaire à la façade (on la voit de loin dans la rue)
  function crossFlag(b, u, y) {
    const cur = CUR; CUR = null;
    lbox(b, MAT.frame, u - 0.03, y + 0.5, -1.0, u + 0.03, y + 0.56, 0, { t: 1 });
    lbox(b, MAT.frame, u - 0.03, y - 0.56, -0.12, u + 0.03, y + 0.56, 0, { t: 1 });
    lbox(b, MAT.black, u - 0.05, y - 0.5, -1.0, u + 0.05, y + 0.5, -0.1, { t: 1 });
    lplane(b, sgn(PCROSS_UV), u - 0.056, y, -0.55, 'l', 0.88, 0.88, PCROSS_UV);
    lplane(b, sgn(PCROSS_UV), u + 0.056, y, -0.55, 'r', 0.88, 0.88, PCROSS_UV);
    CUR = cur;
  }
  function pharmacyInside(b) {
    const U = b.U, D = b.D, F = b.F;
    // rayonnages le long des murs, deux rangées de gondoles de part et d'autre de l'allée centrale
    for (const [u0, u1] of [[T, T + 0.5], [U - T - 0.5, U - T]]) {
      lbox(b, MAT.pharmShelf, u0, F, 1.6, u1, F + 2.0, D - 3.6, { t: [2, 2], vo: F, col: true, skip: 'b' });
      lbox(b, MAT.white, u0, F + 2.0, 1.6, u1, F + 2.06, D - 3.6, { t: 1 });
    }
    for (const [u0, u1] of [[2.0, U / 2 - 1.7], [U / 2 + 1.7, U - 2.0]]) {
      if (u1 - u0 < 1) continue;
      for (const w of [4.4, 7.0]) {
        if (w + 0.7 > D - 4.6) continue;
        lbox(b, MAT.pharmShelf, u0, F, w, u1, F + 1.45, w + 0.7, { t: [2, 2], vo: F, col: true, skip: 'b' });
        lbox(b, MAT.white, u0 - 0.02, F + 1.45, w - 0.02, u1 + 0.02, F + 1.5, w + 0.72, { t: 1 });
      }
    }
    // le comptoir (façade verte), la caisse, le mur de tiroirs à médicaments et son panneau
    counter(b, 2.2, U - 2.2, D - 3.0, D - 2.35, 1.05, MAT.white, MAT.pGreen);
    lbox(b, MAT.black, U / 2 + 1.2, F + 1.05, D - 2.85, U / 2 + 1.65, F + 1.3, D - 2.5, { t: 1 });
    lbox(b, MAT.drawers, 1.0, F, D - 0.8, U - 1.0, F + 2.3, D - T, { t: [2, 2.3], vo: F, col: true, skip: 'b' });
    lplane(b, sgn(PBOARD_UV), U / 2, F + 2.85, D - T - 0.02, 'f', 3.6, 0.62, PBOARD_UV);
    staff(b, KIT('pnj_femme'), U / 2, D - 1.6, U / 2, 1, 1.72);
    guest(b, U / 2 - 1.7, D - 3.55, U / 2 - 1.7, D - 2.0);                   // au comptoir, à côté de toi
    if (U / 2 - 1.7 - 2.0 >= 1 && 5.1 < D - 4.6) guest(b, (2.0 + U / 2 - 1.7) / 2, 3.75, (2.0 + U / 2 - 1.7) / 2, 4.7);   // devant une gondole
    spot(b, 'counter', U / 2, D - 3.75, '💊 ' + b.name + ' : comptoir', () => openPharmacy(b));
  }

  /* --- l'auto-école : l'accueil à droite, la salle de code au fond (rangées de tables face à l'écran) --- */
  // un panneau du code de la route, dessiné dans un carré de s pixels centré en (x, y)
  function roadSign(c, kind, x, y, s) {
    const r = s / 2;
    c.save(); c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (kind === 'stop') {
      const oct = (k, col) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } c.closePath(); c.fillStyle = col; c.fill(); };
      oct(1, '#ffffff'); oct(0.88, '#c62828');
      c.fillStyle = '#ffffff'; c.font = '900 ' + Math.round(s * 0.26) + 'px system-ui, sans-serif'; c.fillText('STOP', 0, 2);
    } else if (kind === 'yield') {
      c.beginPath(); c.moveTo(-r, -r * 0.8); c.lineTo(r, -r * 0.8); c.lineTo(0, r * 0.9); c.closePath(); c.fillStyle = '#c62828'; c.fill();
      c.beginPath(); c.moveTo(-r * 0.62, -r * 0.6); c.lineTo(r * 0.62, -r * 0.6); c.lineTo(0, r * 0.48); c.closePath(); c.fillStyle = '#ffffff'; c.fill();
    } else if (kind === 'noentry') {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = '#c62828'; c.fill();
      c.fillStyle = '#ffffff'; c.fillRect(-r * 0.7, -r * 0.17, r * 1.4, r * 0.34);
    } else if (kind === 'prio') {
      c.rotate(Math.PI / 4); c.fillStyle = '#ffffff'; c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
      c.fillStyle = '#f9c80e'; c.fillRect(-r * 0.48, -r * 0.48, r * 0.96, r * 0.96);
    } else if (kind === 'ped') {
      c.fillStyle = '#1565c0'; c.fillRect(-r, -r, s, s);
      c.beginPath(); c.moveTo(0, -r * 0.75); c.lineTo(r * 0.78, r * 0.62); c.lineTo(-r * 0.78, r * 0.62); c.closePath(); c.fillStyle = '#ffffff'; c.fill();
      c.fillStyle = '#111111'; c.beginPath(); c.arc(0, -r * 0.12, r * 0.1, 0, Math.PI * 2); c.fill(); c.fillRect(-r * 0.05, -r * 0.02, r * 0.1, r * 0.42);
    } else {
      // une limitation de vitesse
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
      c.lineWidth = r * 0.22; c.strokeStyle = '#d32f2f'; c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#111111'; c.font = '900 ' + Math.round(s * 0.36) + 'px system-ui, sans-serif'; c.fillText(kind, 0, 2);
    }
    c.restore();
  }
  let SCHOOL_TEX = null;
  function schoolTex() {
    if (SCHOOL_TEX) return SCHOOL_TEX;
    SCHOOL_TEX = {
      // l'écran de la salle de code : une question en cours
      screen: atlas(356, 200, (c, w, h) => {
        c.scale(w / 512, h / 288); w = 512; h = 288;
        c.fillStyle = '#0e1726'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#1e88e5'; c.fillRect(0, 0, w, 40);
        c.fillStyle = '#ffffff'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 22px system-ui, sans-serif'; c.fillText('CODE DE LA ROUTE · question 12/40', 16, 21);
        c.fillStyle = '#5d6b7a'; c.fillRect(24, 60, 220, 160);
        c.fillStyle = '#3d4955'; c.fillRect(24, 150, 220, 70);
        c.fillStyle = '#ffffff'; c.fillRect(126, 180, 16, 30);
        roadSign(c, '50', 196, 104, 70);
        c.fillStyle = '#e3f2fd'; c.font = '700 19px system-ui, sans-serif';
        ['A · Je peux rouler à 50 km/h', 'B · Je dois ralentir', 'C · Un radar me contrôle', 'D · Je cède le passage'].forEach((t, i) => c.fillText(t, 262, 80 + i * 40));
        c.fillStyle = '#ffd54f'; c.font = '800 18px system-ui, sans-serif'; c.fillText('⏱ 12 s', 16, 258);
      }),
      // le barème des infractions, au mur
      board: boardTex('RADARS · BARÈME', [['Moins de 20 km/h de trop', '135 $ · 1 pt'], ['20 à 29 km/h', '135 $ · 2 pts'], ['30 à 39 km/h', '135 $ · 3 pts'], ['40 à 49 km/h', '135 $ · 4 pts'], ['50 km/h et plus', '1 500 $ · 6 pts'], ['Feu rouge grillé', '135 $ · 4 pts']], '#0d47a1', '#ffffff', 284, 200),
      // l'affiche des panneaux
      poster: atlas(240, 200, (c, w, h) => {
        c.scale(w / 360, h / 300); w = 360; h = 300;
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#0d47a1'; c.fillRect(0, 0, w, 46);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 24px system-ui, sans-serif'; c.fillText('LES PANNEAUX', w / 2, 24);
        ['stop', 'yield', '50', 'noentry', 'prio', 'ped'].forEach((k, i) => roadSign(c, k, 64 + (i % 3) * 116, 112 + Math.floor(i / 3) * 112, 84));
      }),
      // la vitrine : « Permis B · Stage de points »
      window: signTex('PERMIS B · STAGES DE POINTS', '#ffffff', '#0d47a1', { w: 512, h: 80, frame: '#c62828' }),
    };
    return SCHOOL_TEX;
  }
  function schoolInside(b) {
    const U = b.U, D = b.D, F = b.F, X = schoolTex();
    // l'accueil, à droite en entrant : un comptoir blanc et bleu, la secrétaire, un écran
    counter(b, U - 4.2, U - 1.0, 2.4, 3.1, 1.05, MAT.white, MAT.whiteBlue);
    lbox(b, MAT.black, U - 2.9, F + 1.05, 2.8, U - 2.3, F + 1.42, 2.86, { t: 1 });
    staff(b, KIT('pnj_femme'), U - 2.6, 4.0, U - 2.6, 0, 1.72);
    // la salle de code : l'écran au fond, trois rangées de tables et de chaises de part et d'autre de l'allée
    lbox(b, MAT.black, U / 2 - 1.75, F + 1.0, D - T - 0.06, U / 2 + 1.75, F + 2.9, D - T, { t: 1 });
    lplane(b, sgn(X.screen), U / 2, F + 1.95, D - T - 0.07, 'f', 3.3, 1.86, X.screen);
    for (const w of [6.0, 7.5, 9.0]) for (const [u0, u1] of [[1.2, 5.2], [6.8, 10.8]]) {
      lbox(b, MAT.white, u0, F + 0.72, w + 0.35, u1, F + 0.76, w + 0.85, { t: 1, col: true });
      lbox(b, MAT.metal, u0 + 0.05, F, w + 0.55, u0 + 0.1, F + 0.72, w + 0.65, { t: 1 });
      lbox(b, MAT.metal, u1 - 0.1, F, w + 0.55, u1 - 0.05, F + 0.72, w + 0.65, { t: 1 });
      for (let u = u0 + 0.6; u < u1 - 0.3; u += 1.0) {
        lbox(b, MAT.whiteBlue, u - 0.22, F + 0.44, w - 0.2, u + 0.22, F + 0.49, w + 0.24, { t: 1, col: true });
        lbox(b, MAT.whiteBlue, u - 0.22, F + 0.49, w - 0.24, u + 0.22, F + 0.92, w - 0.19, { t: 1 });
        lbox(b, MAT.metal, u - 0.03, F, w - 0.03, u + 0.03, F + 0.44, w + 0.03, { t: 1 });
      }
    }
    // aux murs : le barème des radars (à gauche), l'affiche des panneaux (à droite)
    lplane(b, sgn(X.board), T + 0.02, F + 1.75, 8.3, 'r', 2.2, 1.55, X.board);
    lplane(b, sgn(X.poster), U - T - 0.02, F + 1.75, 6.8, 'l', 1.8, 1.5, X.poster);
    // la vitrine : le bandeau « Permis B · stages de points » dans la vitre de gauche
    lplane(b, sgn(X.window), 2.6, F + 2.55, -0.02, 'f', 3.2, 0.5, X.window);
    spot(b, 'desk', U - 2.6, 1.5, '🚦 ' + b.name + ' : accueil (permis, stage de points)', () => openSchool(b));
  }

  /* --- l'hôtel --- */
  function hotelFront(b) {
    const cur = CUR; CUR = null;
    const F = b.F, u0 = b.du0 - 2.6, u1 = b.du1 + 2.6;
    // la marquise au-dessus de l'entrée (sur deux colonnes dorées), son enseigne et le tapis rouge
    lbox(b, MAT.frame, u0, 4.15, -3.6, u1, 4.45, 0, { t: 2 });
    lbox(b, MAT.brass, u0 - 0.02, 4.1, -3.62, u1 + 0.02, 4.16, -3.5, { t: 1 });
    for (const u of [b.du0 - 2.2, b.du1 + 2.2]) lcyl(b, MAT.brass, u, F, -3.25, 4.15, 0.11, 0.11, 12, { col: true, top: false });
    lbox(b, MAT.carpet, b.du0 - 0.4, F, -3.4, b.du1 + 0.4, F + 0.02, 0, { uv: [0, 0, 1, 1], skip: 'b' });
    lplane(b, sgn(HOTEL_UV), (b.du0 + b.du1) / 2, 4.76, -3.58, 'f', 4.8, 0.62, HOTEL_UV);
    // le nom en lettres dorées en haut de la tour
    mainSign(b, 'GRAND HÔTEL', '#17140f', '#e8c46a', { y: b.h - 1.7, width: 15, height: 1.9, sub: '★ ★ ★ ★', family: 'Georgia, serif', frame: '#b08d3a' });
    CUR = cur;
  }
  // deux canapés de cuir face à face autour d'une table basse en marbre
  function sofaPair(b, cu, cw) {
    const F = b.F;
    lbox(b, MAT.woodDark, cu - 0.5, F, cw - 0.25, cu + 0.5, F + 0.36, cw + 0.25, { t: 1, col: true });
    lbox(b, MAT.marbleTop, cu - 0.62, F + 0.36, cw - 0.36, cu + 0.62, F + 0.42, cw + 0.36, { t: 1 });
    for (const s of [-1, 1]) {
      const wa = cw + s * 0.95, wb = cw + s * 1.75, wk = cw + s * 1.55;
      lbox(b, MAT.leather, cu - 1.1, F, Math.min(wa, wb), cu + 1.1, F + 0.44, Math.max(wa, wb), { t: 1, col: true });
      lbox(b, MAT.leather, cu - 1.1, F + 0.44, Math.min(wk, wb), cu + 1.1, F + 0.95, Math.max(wk, wb), { t: 1 });
      for (const a0 of [cu - 1.1, cu + 0.92]) lbox(b, MAT.leather, a0, F + 0.44, Math.min(wa, wb), a0 + 0.18, F + 0.66, Math.max(wa, wb), { t: 1 });
    }
  }
  function plant(b, u, w) {
    const F = b.F;
    lcyl(b, MAT.pot, u, F, w, F + 0.55, 0.3, 0.24, 12, { col: true });
    lcyl(b, MAT.leaf, u, F + 0.5, w, F + 1.45, 0.48, 0.06, 9);
    lcyl(b, MAT.leaf, u, F + 1.0, w, F + 1.95, 0.36, 0.02, 9);
  }
  function hotelInside(b) {
    const U = b.U, F = b.F, H = b.H0, mid = U / 2;
    // le fond du hall : mur lambrissé et trois ascenseurs
    lbox(b, MAT.inWarm, T, F, 17, U - T, H, 17.3, { t: 3, col: true, skip: 'b' });
    for (const u of [mid - 3.2, mid, mid + 3.2]) {
      lbox(b, MAT.chrome, u - 0.7, F, 16.94, u + 0.7, F + 2.4, 17, { t: 1 });
      lbox(b, MAT.black, u - 0.01, F, 16.93, u + 0.01, F + 2.4, 16.94, { t: 1 });
      lbox(b, MAT.brass, u - 0.86, F + 2.4, 16.92, u + 0.86, F + 2.62, 17, { t: 1 });
    }
    // la réception : comptoir de marbre, mur de bois, enseigne et tarifs ; deux réceptionnistes
    counter(b, 3.5, 11.5, 9.2, 10.1, 1.12, MAT.marbleTop, MAT.woodDark);
    lbox(b, MAT.woodDark, 3.0, F, 13.2, 12.0, F + 3.6, 13.6, { t: 2, col: true });
    lplane(b, sgn(RECEPT2_UV), 7.5, F + 2.95, 13.18, 'f', 3.4, 0.6, RECEPT2_UV);
    lplane(b, sgn(TARIF_UV), 10.4, F + 1.85, 13.18, 'f', 1.6, 0.8, TARIF_UV);
    staff(b, KIT('lucia'), 6.2, 11.4, 6.2, 5, 1.72);
    staff(b, KIT('james'), 9.2, 11.4, 9.2, 5, 1.78);
    spot(b, 'desk', 7.5, 8.4, '🛏️ ' + b.name + ' : réception', () => openHotel(b), 1.4);
    guest(b, 9.9, 8.6, 9.9, 11.4);                                           // un client qui rend sa clé
    guest(b, U - 9 - 0.5, 7 + 1.3, U - 9 - 0.5, 7, true);                     // au salon, sur les canapés de cuir
    guest(b, U - 9 + 0.5, 12.5 - 1.3, U - 9 + 0.5, 12.5, true);
    // le salon, les colonnes de marbre, les plantes, le grand tapis et deux lustres
    sofaPair(b, U - 9, 7);
    sofaPair(b, U - 9, 12.5);
    for (const u of [mid - 7, mid + 7]) for (const w of [5.5, 11.5]) lcyl(b, MAT.marbleTop, u, F, w, H, 0.4, 0.4, 16, { col: true, top: false });
    for (const [u, w] of [[1.2, 1.4], [U - 1.2, 1.4], [1.3, 15.8], [U - 1.3, 15.8], [mid - 5.3, 16.2], [mid + 5.3, 16.2]]) plant(b, u, w);
    lbox(b, MAT.carpet, mid - 3, F, 3.2, mid + 3, F + 0.015, 14.5, { uv: [0, 0, 1, 1], skip: 'b' });
    for (const w of [7.5, 12.5]) {
      lcyl(b, MAT.brass, mid, H - 1.3, w, H - 0.02, 0.02, 0.02, 4, { top: false });
      lcyl(b, MAT.lampWarm, mid, H - 1.65, w, H - 1.3, 0.75, 0.6, 16);
    }
    // le portier, dehors sous la marquise
    staff(b, PAL('pnj_pull'), b.du1 + 1.4, -1.5, b.du1 + 1.4, -6, 1.78);
  }

  /* --- la Résidence Les Palmiers : ton loft au rez-de-chaussée (u de 0 à 14,2), le hall B des voisins à droite,
         les balcons des étages, la place de parking privée à gauche (u < 0) --- */
  const LOFT_U = 14.2, BAYS = [[-5.05, 3.4], [-2.15, 3.4]];
  function homeFront(b) {
    const cur = CUR; CUR = null;
    const F = b.F, H0 = b.H0, y1 = H0 + 0.25;
    // les balcons des quatre étages : dalle, garde-corps vitré, main courante
    for (let k = 0; k < 4; k++) {
      const y = y1 + k * 3.4;
      for (const [a0, a1] of [[0.6, 5.4], [6.6, 11.4], [12.6, 17.4]]) {
        lbox(b, MAT.balcony, a0, y - 0.16, -1.3, a1, y, -0.12, { t: 2 });
        lbox(b, MAT.glass, a0, y, -1.3, a1, y + 0.95, -1.27, { uv: [0, 0, 1, 1] });
        for (const a of [a0, a1 - 0.03]) lbox(b, MAT.glass, a, y, -1.27, a + 0.03, y + 0.95, -0.12, { uv: [0, 0, 1, 1] });
        lbox(b, MAT.metal, a0 - 0.02, y + 0.95, -1.33, a1 + 0.02, y + 1.0, -1.24, { t: 1 });
      }
    }
    // l'entrée du loft : la marquise de verre, le numéro, l'interphone, le paillasson
    lbox(b, MAT.glass, b.du0 - 0.7, F + 3.0, -1.0, b.du1 + 0.7, F + 3.04, 0, { uv: [0, 0, 1, 1] });
    for (const u of [b.du0 - 0.6, b.du1 + 0.6]) lbox(b, MAT.frame, u - 0.02, F + 2.86, -0.96, u + 0.02, F + 3.0, 0, { t: 1 });
    lbox(b, MAT.frame, b.du0 - 0.7, F + 2.96, -1.02, b.du1 + 0.7, F + 3.0, -0.96, { t: 1 });
    lplane(b, sgn(HOME_UV.num), b.du1 + 0.55, F + 1.95, -0.012, 'f', 0.3, 0.22, HOME_UV.num);
    lbox(b, MAT.steel, b.du0 - 0.72, F + 1.15, -0.035, b.du0 - 0.36, F + 1.75, 0, { t: 1 });
    lplane(b, sgn(HOME_UV.intercom), b.du0 - 0.54, F + 1.45, -0.04, 'f', 0.3, 0.5, HOME_UV.intercom);
    lbox(b, MAT.coir, b.du0 + 0.05, F, -0.85, b.du1 - 0.05, F + 0.012, -0.05, { t: 1 });
    // des jardinières sous les fenêtres
    for (const [a0, a1] of [[0.8, 4.4], [7.2, 13.4]]) {
      lbox(b, MAT.concrete, a0, F, -0.75, a1, F + 0.5, -0.1, { t: 1, col: true });
      lbox(b, MAT.leaf, a0 + 0.06, F + 0.5, -0.7, a1 - 0.06, F + 0.8, -0.15, { t: 1 });
    }
    // le hall B des voisins : porte vitrée fermée, interphone, boîtes aux lettres, enseigne
    const h0 = 15.4, h1 = 16.9;
    lbox(b, MAT.black, h0, F, -0.012, h1, F + 2.3, 0, { t: 1 });
    lbox(b, MAT.glass, h0 + 0.06, F + 0.04, -0.06, h1 - 0.06, F + 2.24, -0.03, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.frame, h0 - 0.1, F, -0.09, h0, F + 2.4, 0, { t: 1 });
    lbox(b, MAT.frame, h1, F, -0.09, h1 + 0.1, F + 2.4, 0, { t: 1 });
    lbox(b, MAT.frame, h0 - 0.1, F + 2.3, -0.09, h1 + 0.1, F + 2.4, 0, { t: 1 });
    lbox(b, MAT.frame, (h0 + h1) / 2 - 0.02, F, -0.07, (h0 + h1) / 2 + 0.02, F + 2.3, -0.02, { t: 1 });
    lbox(b, MAT.chrome, (h0 + h1) / 2 - 0.12, F + 0.95, -0.11, (h0 + h1) / 2 - 0.08, F + 1.35, -0.07, { t: 1 });
    lbox(b, MAT.chrome, (h0 + h1) / 2 + 0.08, F + 0.95, -0.11, (h0 + h1) / 2 + 0.12, F + 1.35, -0.07, { t: 1 });
    lplane(b, sgn(HOME_UV.hallB), (h0 + h1) / 2, F + 2.66, -0.012, 'f', 2.2, 0.28, HOME_UV.hallB);
    lbox(b, MAT.steel, h1 + 0.22, F + 1.15, -0.035, h1 + 0.52, F + 1.65, 0, { t: 1 });
    lplane(b, sgn(HOME_UV.intercom), h1 + 0.37, F + 1.4, -0.04, 'f', 0.26, 0.44, HOME_UV.intercom);
    lbox(b, MAT.steel, 13.85, F + 0.95, -0.14, 15.15, F + 1.82, 0, { t: 1 });
    lplane(b, sgn(HOME_UV.mail), 14.5, F + 1.385, -0.145, 'f', 1.26, 0.84, HOME_UV.mail);
    for (const u of [h0 - 0.45, h1 + 0.75]) lbox(b, MAT.lampOut, u - 0.12, 2.6, -0.16, u + 0.12, 2.95, 0, { uv: [0, 0, 1, 1] });
    // le nom de la résidence, sous le premier balcon
    mainSign(b, 'RÉSIDENCE LES PALMIERS', '#173a33', '#ecd9a6', { u: 10.3, y: F + 3.86, width: 6.2, height: 0.46, family: 'Georgia, serif', frame: '#b08d3a' });
    // la place de parking privée : enrobé, deux places tracées, butées, haie, panneau
    lbox(b, MAT.asphalt, -6.8, 0, -b.P, -0.6, FLOOR, 7.0, { t: 4, col: true, skip: 'b' });
    for (const u of [-6.5, -3.6, -0.7]) lbox(b, MAT.paint, u - 0.05, FLOOR, 0.6, u + 0.05, FLOOR + 0.006, 6.2, { uv: [0, 0, 1, 1], skip: 'b' });
    for (const [a0, a1] of [[-6.0, -4.1], [-3.1, -1.2]]) lbox(b, MAT.concrete, a0, FLOOR, 5.75, a1, FLOOR + 0.12, 5.95, { t: 1 });
    lbox(b, MAT.leaf, -6.8, FLOOR, 6.4, -0.6, FLOOR + 1.15, 7.0, { t: 1, col: true });
    lcyl(b, MAT.metal, -6.55, FLOOR, 0.25, FLOOR + 2.35, 0.04, 0.04, 8, { col: true, top: false });
    lplane(b, sgn(HOME_UV.park), -6.55, FLOOR + 2.0, 0.2, 'f', 0.55, 0.55, HOME_UV.park);
    CUR = cur;
  }
  function homeInside(b) {
    const F = b.F, H0 = b.H0, D = b.D, B0 = D - T;
    // le mur entre ton loft et le hall B des voisins
    lbox(b, MAT.inHome, LOFT_U, F, T, LOFT_U + 0.3, H0 - 0.02, B0, { t: 2, col: true });
    // le salon : tapis, meuble télé, grande télé, canapé d'angle face à la télé, table basse, lampadaire, plante
    lbox(b, MAT.rug, 0.8, F, 1.5, 4.75, F + 0.012, 5.6, { uv: [0, 0, 1, 1], skip: 'b' });
    lbox(b, MAT.lacquer, T, F, 1.7, 0.78, F + 0.48, 5.0, { t: 1, col: true });
    lbox(b, MAT.woodDark, T, F + 0.48, 1.68, 0.8, F + 0.52, 5.02, { t: 1 });
    lbox(b, MAT.black, T + 0.02, F + 0.95, 2.6, T + 0.08, F + 1.72, 4.1, { t: 1 });
    lplane(b, sgn(HOME_UV.tv), T + 0.085, F + 1.335, 3.35, 'r', 1.42, 0.73, HOME_UV.tv);
    lbox(b, MAT.black, 0.5, F + 0.52, 2.0, 0.7, F + 0.62, 2.5, { t: 1 });
    lbox(b, MAT.fabric, 3.3, F, 1.8, 4.3, F + 0.42, 4.9, { t: 1, col: true });
    lbox(b, MAT.fabric, 4.05, F + 0.42, 1.8, 4.3, F + 0.86, 5.7, { t: 1 });
    lbox(b, MAT.fabric, 3.3, F + 0.42, 1.8, 4.05, F + 0.62, 2.0, { t: 1 });
    lbox(b, MAT.fabric, 2.2, F, 4.9, 4.3, F + 0.42, 5.7, { t: 1, col: true });
    lbox(b, MAT.fabric, 2.2, F + 0.42, 5.5, 4.05, F + 0.86, 5.7, { t: 1 });
    for (const [w0, w1] of [[2.05, 3.3], [3.4, 4.65]]) lbox(b, MAT.cushion, 3.4, F + 0.42, w0, 4.0, F + 0.52, w1, { t: 1 });
    lbox(b, MAT.cushion, 2.35, F + 0.42, 4.95, 3.95, F + 0.52, 5.45, { t: 1 });
    lbox(b, MAT.throwRed, 3.85, F + 0.52, 2.15, 4.02, F + 0.78, 2.6, { t: 1 });
    lbox(b, MAT.woodDark, 1.9, F + 0.36, 2.6, 2.8, F + 0.42, 4.1, { t: 1 });
    lbox(b, MAT.black, 2.2, F, 3.0, 2.5, F + 0.36, 3.7, { t: 1 });
    lbox(b, MAT.books, 2.3, F + 0.42, 3.5, 2.55, F + 0.47, 3.85, { uv: [0, 0, 0.1, 0.2] });
    lcyl(b, MAT.black, 4.6, F, 1.15, F + 1.6, 0.025, 0.025, 8, { top: false });
    lcyl(b, MAT.lampWarm, 4.6, F + 1.45, 1.15, F + 1.75, 0.22, 0.16, 16);
    plant(b, 0.85, 0.9);
    // une bibliothèque basse sépare le salon de la chambre
    lbox(b, MAT.woodDark, T, F, 6.3, 3.4, F + 1.8, 6.7, { t: 1, col: true });
    lplane(b, MAT.books, 1.85, F + 0.92, 6.28, 'f', 3.0, 1.66, [0, 0, 1, 1]);
    lplane(b, MAT.books, 1.85, F + 0.92, 6.72, 'b', 3.0, 1.66, [0, 0, 1, 1]);
    // la cuisine : plan de travail le long du mur, placards, évier, plaques, frigo, îlot et tabourets, suspensions
    counter(b, 13.55, LOFT_U, 0.9, 5.0, 0.92, MAT.marbleTop, MAT.lacquer);
    lbox(b, MAT.lacquer, 13.85, F + 1.5, 0.9, LOFT_U, F + 2.25, 5.0, { t: 1 });
    lbox(b, MAT.tileWall, LOFT_U - 0.02, F + 0.92, 0.9, LOFT_U, F + 1.5, 5.0, { t: 0.8 });
    lbox(b, MAT.steel, 13.65, F + 0.921, 2.0, 14.05, F + 0.93, 2.7, { t: 1 });
    lcyl(b, MAT.chrome, 14.05, F + 0.92, 2.35, F + 1.24, 0.018, 0.018, 8, { top: false });
    lbox(b, MAT.chrome, 13.82, F + 1.2, 2.33, 14.05, F + 1.24, 2.37, { t: 1 });
    lbox(b, MAT.black, 13.65, F + 0.921, 3.6, 14.1, F + 0.93, 4.3, { t: 1 });
    lbox(b, MAT.steel, 13.45, F, 5.1, LOFT_U, F + 2.0, 5.95, { t: 1, col: true });
    lbox(b, MAT.black, 13.44, F + 1.25, 5.1, 13.45, F + 1.27, 5.95, { t: 1 });
    for (const [y0, y1] of [[0.45, 1.15], [1.35, 1.9]]) lbox(b, MAT.chrome, 13.4, F + y0, 5.16, 13.44, F + y1, 5.2, { t: 1 });
    counter(b, 10.0, 11.0, 1.6, 4.2, 0.92, MAT.marbleTop, MAT.lacquer);
    for (const w of [2.0, 2.9, 3.8]) {
      lcyl(b, MAT.chrome, 9.5, F, w, F + 0.68, 0.03, 0.03, 8, { top: false });
      lcyl(b, MAT.leather, 9.5, F + 0.68, w, F + 0.75, 0.19, 0.19, 14);
    }
    lcyl(b, MAT.white, 10.5, F + 0.92, 3.2, F + 1.0, 0.16, 0.12, 14);
    for (const w of [2.3, 3.5]) {
      lcyl(b, MAT.black, 10.5, F + 2.4, w, H0 - 0.02, 0.008, 0.008, 4, { top: false });
      lcyl(b, MAT.lampWarm, 10.5, F + 2.1, w, F + 2.4, 0.17, 0.06, 14);
    }
    // la chambre : grand lit contre le mur du fond, tables de nuit et lampes, dressing, tableau
    lbox(b, MAT.woodDark, 1.6, F, 9.5, 3.8, F + 0.28, 11.6, { t: 1, col: true });
    lbox(b, MAT.linen, 1.65, F + 0.28, 9.55, 3.75, F + 0.52, 11.55, { t: 1 });
    lbox(b, MAT.duvet, 1.62, F + 0.5, 9.5, 3.78, F + 0.6, 10.95, { t: 1 });
    lbox(b, MAT.throwRed, 1.6, F + 0.6, 9.55, 3.8, F + 0.63, 9.95, { t: 1 });
    for (const [u0, u1] of [[1.8, 2.6], [2.8, 3.6]]) lbox(b, MAT.linen, u0, F + 0.52, 11.0, u1, F + 0.72, 11.45, { t: 1 });
    lbox(b, MAT.fabric, 1.5, F, 11.6, 3.9, F + 1.25, B0, { t: 1 });
    for (const u of [1.15, 4.25]) {
      lbox(b, MAT.woodDark, u - 0.3, F, 11.15, u + 0.3, F + 0.5, 11.65, { t: 1 });
      lcyl(b, MAT.lampWarm, u, F + 0.5, 11.4, F + 0.82, 0.13, 0.1, 12);
    }
    lplane(b, MAT.art, 2.7, F + 2.05, B0 - 0.012, 'f', 1.6, 1.0, [0, 0, 1, 1]);
    lbox(b, MAT.frame, 1.88, F + 1.53, B0 - 0.01, 3.52, F + 1.55, B0, { t: 1 });
    lbox(b, MAT.lacquer, T, F, 7.0, 0.95, F + 2.3, 9.4, { t: 1, col: true });
    lbox(b, MAT.frame, 0.95, F + 0.05, 8.19, 0.96, F + 2.25, 8.21, { t: 1 });
    for (const w of [8.05, 8.32]) lbox(b, MAT.chrome, 0.95, F + 1.0, w, 0.99, F + 1.5, w + 0.03, { t: 1 });
    // le bureau : table, écran (ta banque en ligne), clavier, fauteuil ; le coffre-fort à côté
    lbox(b, MAT.wood, 6.4, F + 0.73, 11.05, 8.7, F + 0.77, B0, { t: 1 });
    for (const u of [6.45, 8.6]) lbox(b, MAT.black, u, F, 11.1, u + 0.05, F + 0.73, 11.6, { t: 1, col: true });
    lbox(b, MAT.black, 7.1, F + 0.95, 11.45, 8.0, F + 1.48, 11.5, { t: 1 });
    lplane(b, sgn(HOME_UV.pc), 7.55, F + 1.215, 11.445, 'f', 0.86, 0.5, HOME_UV.pc);
    lbox(b, MAT.black, 7.5, F + 0.77, 11.47, 7.6, F + 0.95, 11.52, { t: 1 });
    lbox(b, MAT.black, 7.25, F + 0.77, 11.15, 7.85, F + 0.79, 11.32, { t: 1 });
    lcyl(b, MAT.black, 7.55, F, 10.45, F + 0.45, 0.04, 0.04, 8, { top: false });
    lbox(b, MAT.leather, 7.3, F + 0.45, 10.2, 7.8, F + 0.53, 10.7, { t: 1 });
    lbox(b, MAT.leather, 7.3, F + 0.53, 10.12, 7.8, F + 1.1, 10.2, { t: 1 });
    lbox(b, MAT.safe, 8.95, F, 11.1, 9.7, F + 0.78, B0, { t: 1, col: true });
    lbox(b, MAT.chrome, 9.2, F + 0.42, 11.06, 9.36, F + 0.58, 11.1, { t: 1 });
    lbox(b, MAT.chrome, 9.45, F + 0.35, 11.07, 9.52, F + 0.62, 11.1, { t: 1 });
    // la salle de bains (au fond à droite) : murs, carrelage, douche vitrée, vasque et miroir, toilettes
    const s0 = 10.3, sw = 8.6;
    lbox(b, MAT.inHome, s0, F, sw, s0 + 0.15, H0 - 0.02, B0, { t: 2, col: true });
    lbox(b, MAT.inHome, s0, F, sw, 11.2, H0 - 0.02, sw + 0.15, { t: 2, col: true });
    lbox(b, MAT.inHome, 12.1, F, sw, LOFT_U, H0 - 0.02, sw + 0.15, { t: 2, col: true });
    lbox(b, MAT.inHome, 11.2, F + 2.2, sw, 12.1, H0 - 0.02, sw + 0.15, { t: 2 });
    lbox(b, MAT.tile, s0 + 0.15, F, sw + 0.15, LOFT_U, F + 0.008, B0, { t: 1.2 });
    lbox(b, MAT.tileWall, s0 + 0.15, F, B0 - 0.02, LOFT_U, F + 2.2, B0, { t: 0.8 });
    lbox(b, MAT.tileWall, LOFT_U - 0.02, F, sw + 0.15, LOFT_U, F + 2.2, B0 - 0.02, { t: 0.8 });
    lbox(b, MAT.white, 12.9, F, 10.3, LOFT_U - 0.02, F + 0.06, B0 - 0.02, { t: 1 });
    lbox(b, MAT.glass, 12.88, F + 0.06, 10.3, 12.91, F + 2.0, B0 - 0.02, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.glass, 12.91, F + 0.06, 10.28, 13.5, F + 2.0, 10.31, { uv: [0, 0, 1, 1] });
    lcyl(b, MAT.chrome, 13.55, F + 2.05, B0 - 0.32, F + 2.09, 0.12, 0.12, 14);
    lbox(b, MAT.chrome, 13.53, F + 2.09, B0 - 0.34, 13.57, F + 2.13, B0, { t: 1 });
    lbox(b, MAT.chrome, 13.5, F + 1.1, B0 - 0.06, 13.6, F + 1.2, B0 - 0.02, { t: 1 });
    lbox(b, MAT.lacquer, s0 + 0.17, F, 9.2, 11.0, F + 0.8, 10.5, { t: 1, col: true });
    lbox(b, MAT.white, s0 + 0.16, F + 0.8, 9.15, 11.02, F + 0.86, 10.55, { t: 1 });
    lcyl(b, MAT.white, 10.75, F + 0.86, 9.85, F + 0.98, 0.2, 0.16, 16);
    lbox(b, MAT.chrome, s0 + 0.17, F + 0.98, 9.82, 10.62, F + 1.02, 9.88, { t: 1 });
    lbox(b, MAT.mirror, s0 + 0.15, F + 1.1, 9.25, s0 + 0.17, F + 1.9, 10.45, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.white, 11.6, F, 11.15, 12.15, F + 0.42, B0 - 0.02, { t: 1, col: true });
    lbox(b, MAT.white, 11.65, F + 0.42, 11.5, 12.1, F + 0.85, B0 - 0.02, { t: 1 });
    lbox(b, MAT.white, 11.62, F + 0.42, 11.1, 12.13, F + 0.46, 11.5, { t: 1 });
    lbox(b, MAT.towel, 12.42, F + 1.05, B0 - 0.07, 12.8, F + 1.6, B0 - 0.03, { t: 1 });
    lbox(b, MAT.lamp, 11.8, H0 - 0.08, 9.6, 12.6, H0 - 0.04, 10.4, { uv: [0, 0, 1, 1], skip: 't' });
    // l'entrée : paillasson, porte-manteau
    lbox(b, MAT.coir, b.du0 + 0.05, F, T + 0.05, b.du1 - 0.05, F + 0.012, T + 0.75, { t: 1 });
    lcyl(b, MAT.woodDark, 6.95, F, 0.65, F + 1.8, 0.025, 0.025, 8, { top: false });
    lcyl(b, MAT.woodDark, 6.95, F + 1.72, 0.65, F + 1.78, 0.2, 0.2, 10);
    // ce que l'on peut faire chez soi (seulement si le loft est à toi)
    spot(b, 'agence', b.du0 - 0.55, -0.9, '🏠 ' + b.name + ' : interphone et agence', () => openHome(b), 1.0);
    spot(b, 'tv', 2.3, 1.15, '📺 Ta télé', homeOnly(b, openTV), 1.0);
    spot(b, 'fridge', 12.85, 5.55, '🧊 Ton frigo : manger', homeOnly(b, openFridge), 1.0);
    spot(b, 'wardrobe', 1.45, 8.2, '👔 Ton dressing : changer de tenue', homeOnly(b, openWardrobe), 1.0);
    spot(b, 'bed', 2.7, 8.95, '🛏️ Ton lit : dormir', homeOnly(b, openBed), 1.1);
    spot(b, 'pc', 7.55, 9.75, '💻 Ton ordinateur', homeOnly(b, openPC), 0.95);
    spot(b, 'safe', 9.35, 10.35, '🔐 Ton coffre-fort', homeOnly(b, openSafe), 0.85);
    spot(b, 'shower', 12.2, 9.6, '🚿 Prendre une douche', homeOnly(b, takeShower), 1.0);
    spot(b, 'parking', -3.65, -0.9, '🅿️ Ta place de parking', homeOnly(b, openParking), 1.3);
  }

  /* --- la station-service : parvis en béton, auvent sur poteaux, deux îlots de deux pompes, totem des prix --- */
  function stationFront(b) {
    const cur = CUR; CUR = null;
    const U = b.U, D = b.D, P = b.P, F = FLOOR, mid = U / 2;
    b.fu0 = -11; b.fu1 = U + 11;
    // le parvis jusqu'au trottoir, et de chaque côté de la boutique (avec trois places de stationnement)
    lbox(b, MAT.forecourt, b.fu0, 0, -P, b.fu1, F, 0, { t: 4, col: true, skip: 'b' });
    lbox(b, MAT.forecourt, b.fu0, 0, 0, -0.02, F, D + 1, { t: 4, col: true, skip: 'b' });
    lbox(b, MAT.forecourt, U + 0.02, 0, 0, b.fu1, F, D + 1, { t: 4, col: true, skip: 'b' });
    for (let k = 0; k <= 3; k++) { const u = U + 1.4 + k * 2.6; lbox(b, MAT.paint, u - 0.06, F, 0.6, u + 0.06, F + 0.012, 5.4, { uv: [0, 0, 1, 1], skip: 'b' }); }
    // l'auvent : toit blanc, bandeau à la marque tout autour, dalles lumineuses dessous
    const wc = -P + 10.5, c0 = mid - 10, c1 = mid + 10, w0 = wc - 5.5, w1 = wc + 5.5, y0 = 5.0, y1 = 5.85, ym = (y0 + y1) / 2;
    lbox(b, MAT.canopy, c0, y0, w0, c1, y1, w1, { t: 2, col: true });
    lplane(b, sgn(FASCIA_UV), mid, ym, w0 - 0.012, 'f', c1 - c0, y1 - y0, FASCIA_UV);
    lplane(b, sgn(FASCIA_UV), mid, ym, w1 + 0.012, 'b', c1 - c0, y1 - y0, FASCIA_UV);
    lplane(b, sgn(FASCIA2_UV), c0 - 0.012, ym, wc, 'l', w1 - w0, y1 - y0, FASCIA2_UV);
    lplane(b, sgn(FASCIA2_UV), c1 + 0.012, ym, wc, 'r', w1 - w0, y1 - y0, FASCIA2_UV);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const u = c0 + 2.5 + i * 5, w = w0 + 2.75 + j * 5.5;
      lbox(b, MAT.lamp, u - 0.9, y0 - 0.04, w - 0.35, u + 0.9, y0, w + 0.35, { uv: [0, 0, 1, 1], skip: 't' });
    }
    // les îlots : bordure, deux poteaux de l'auvent, des bornes jaunes, deux pompes (écrans et pistolets des deux côtés)
    b.pumps = [];
    let n = 0;
    for (const wi of [wc - 2.75, wc + 2.75]) {
      const top = F + 0.2;
      lbox(b, MAT.island, mid - 5.6, F, wi - 0.65, mid + 5.6, top, wi + 0.65, { t: 2, col: true });
      for (const u of [mid - 4.6, mid + 4.6]) lbox(b, MAT.canopy, u - 0.22, top, wi - 0.22, u + 0.22, y0, wi + 0.22, { t: 2, col: true });
      for (const u of [mid - 5.3, mid + 5.3]) lcyl(b, MAT.yellow, u, top, wi, top + 0.9, 0.09, 0.09, 10, { col: true });
      for (const u of [mid - 2.3, mid + 2.3]) {
        n++;
        lbox(b, MAT.pumpBody, u - 0.55, top, wi - 0.3, u + 0.55, top + 1.85, wi + 0.3, { t: 1, col: true });
        lbox(b, MAT.brand, u - 0.6, top + 1.85, wi - 0.34, u + 0.6, top + 2.15, wi + 0.34, { t: 1 });
        lbox(b, MAT.black, u - 0.6, top, wi - 0.34, u + 0.6, top + 0.12, wi + 0.34, { t: 1 });
        for (const side of [-1, 1]) {
          const wf = wi + side * 0.305, uv = PUMP_UV[n - 1];
          lplane(b, sgn(uv), u, top + 1.45, wf, side < 0 ? 'f' : 'b', 0.86, 0.6, uv);
          [-0.3, 0, 0.3].forEach((du, k) => {
            const m = k === 2 ? MAT.nozYellow : MAT.nozGreen, a = wi + side * 0.3, e = wi + side * 0.42;
            lbox(b, m, u + du - 0.06, top + 0.85, Math.min(a, e), u + du + 0.06, top + 1.05, Math.max(a, e), { t: 1 });
            lbox(b, MAT.hose, u + du - 0.025, top + 0.3, Math.min(a, wi + side * 0.34), u + du + 0.025, top + 0.86, Math.max(a, wi + side * 0.34), { t: 1 });
          });
        }
        const p = L(b, u, wi), pump = { n, x: p[0], z: p[1] };
        b.pumps.push(pump);
        for (const side of [-1, 1]) spot(b, 'pump' + n + (side < 0 ? 'a' : 'b'), u, wi + side * 1.15, '⛽ Pompe ' + n + ' · ' + b.name, () => openPump(b, pump), 1.1);
      }
    }
    // le totem des prix au bord du trottoir, lisible dans les deux sens de la rue
    const tu = b.fu0 + 1.6, tw = -P + 1.6;
    lbox(b, MAT.black, tu - 0.3, F, tw - 1.1, tu + 0.3, F + 0.5, tw + 1.1, { t: 1, col: true });
    lbox(b, MAT.totem, tu - 0.22, F + 0.5, tw - 1.0, tu + 0.22, F + 6.3, tw + 1.0, { t: 2, col: true });
    for (const face of ['l', 'r']) lplane(b, sgn(TOTEM_UV), tu + (face === 'l' ? -0.225 : 0.225), F + 3.45, tw, face, 1.9, 5.5, TOTEM_UV);
    // gonfleur et poubelle près de la boutique
    lbox(b, MAT.whiteBlue, -2.4, F, -1.3, -1.8, F + 1.45, -0.8, { t: 1, col: true });
    lcyl(b, MAT.black, U + 1.0, F, -1.0, F + 0.95, 0.28, 0.25, 12, { col: true });
    CUR = cur;
  }

  /* --- un bâtiment complet --- */
  // les outils de construction prêtés à d'autres modules (le casino, fusion/casino.js)
  function kitTools() {
    return {
      kit: B, MAT, STY, FLOOR, T, L, ldir, lbox, lcol, lplane, lcyl, lquad, wall, seg, pane, shell, ceiling, roof, mainSign, signTex, boardTex,
      atlas, sgn, fit, spot, staff, plant, sofaPair, tableSet, atm, counter, lampsOut, pbr, glowMat, canvasTex, tiles, marble, woodTex,
      carpetTex, speckle, plaster, panels, stone, addBox, addPlane, addCyl, addCol, rnd, hex2,
      setCur: b => { CUR = b; }, get cur() { return CUR; },
      panel: PANEL, pay: (p, what) => pay(p, what), canPay: p => canPay(Math.round(p)), earn: (p, toBank) => earn(p, toBank),
      sound: (k, v) => sound(k, v), money, toast, later, feed: (f, e) => feed(f, e), get S() { return S; }, changed: d => changed(d || 0),
      wanted: () => wanted(), setWanted: n => setWanted(n), KIND,
    };
  }
  function build(b) {
    setupPlace(b);
    if (b.kind === 'tuning') { garageBuild(b); placeTail(b); return; }
    if (b.kind === 'casino') { const CA = window.__fwCasino; if (CA && CA.build) CA.build(b, kitTools()); placeTail(b); return; }
    if (b.kind === 'arcade') { const AR = window.__fwArcade; if (AR && AR.build) AR.build(b, kitTools()); placeTail(b); return; }
    const U = b.U;
    const dwid = b.kind === 'bank' ? (b.bank === 'centrale' ? 3.6 : 2.8) : b.kind === 'hospital' ? (b.small ? 3 : 4.4) : b.kind === 'hotel' ? 4.2 : 2.2;
    b.du0 = U / 2 - dwid / 2; b.du1 = U / 2 + dwid / 2;
    if (b.kind === 'home') { b.du0 = 5.0; b.du1 = 6.3; }
    let windows = [], sideWin = [];
    if (b.kind === 'cafe' || b.kind === 'resto' || b.kind === 'bakery' || b.kind === 'grocery' || b.kind === 'pharmacy' || b.kind === 'fuel' || b.kind === 'school') windows = [{ a: 0.8, b: b.du0 - 0.5, bottom: 0.5, top: 3.2 }, { a: b.du1 + 0.5, b: U - 0.8, bottom: 0.5, top: 3.2 }];
    else if (b.kind === 'guns') windows = [{ a: 1, b: b.du0 - 1, bottom: 1.1, top: 2.6 }, { a: b.du1 + 1, b: U - 1, bottom: 1.1, top: 2.6 }];
    else if (b.kind === 'hospital') windows = [{ a: 1, b: b.du0 - 0.8, bottom: 0.35, top: 3.5 }, { a: b.du1 + 0.8, b: U - 1, bottom: 0.35, top: 3.5 }];
    else if (b.kind === 'home') windows = [{ a: 0.9, b: 4.3, bottom: 0.6, top: 3.4 }, { a: 7.0, b: 13.6, bottom: 0.6, top: 3.4 }];
    else if (b.kind === 'hotel') windows = [{ a: 1.4, b: b.du0 - 3.2, bottom: 0.45, top: 4.6 }, { a: b.du1 + 3.2, b: U - 1.4, bottom: 0.45, top: 4.6 }];
    else if (b.kind === 'bank') for (let a = 1.6; a + 1.6 < U - 1; a += 3.2) { if (a + 1.6 > b.du0 - 0.6 && a < b.du1 + 0.6) continue; windows.push({ a, b: a + 1.6, bottom: 1.0, top: 3.6 }); }
    windows = windows.filter(h => h.b - h.a > 0.6);
    if (b.kind !== 'bank' && b.kind !== 'pharmacy' && b.D > 10) sideWin = [{ a: 2, b: Math.min(b.D - 2, 5), bottom: 1.0, top: 2.8 }];
    b.win = windows;
    const conf = {
      cafe: { floor: b.diner ? MAT.checker : MAT.woodFloor, floorT: b.diner ? 1.2 : 3, int: MAT.inWarm, windows, sideWin },
      resto: { floor: MAT.checker, floorT: 0.9, int: MAT.inWarm, windows, sideWin },
      bakery: { floor: MAT.tile, int: MAT.inWarm, windows, sideWin },
      grocery: { floor: MAT.tile, int: MAT.inWall, windows, sideWin },
      guns: { floor: MAT.concrete, int: MAT.inDark, windows, sideWin },
      hospital: { floor: MAT.lino, floorT: 3, int: MAT.inWhite, windows, sideWin, doorH: 3.2 },
      bank: { floor: MAT.marble, floorT: 3, int: MAT.inBank, windows, doorH: b.bank === 'centrale' ? 3.8 : 3.0 },
      pharmacy: { floor: MAT.tile, int: MAT.inWhite, windows, sideWin },
      hotel: { floor: MAT.marble, floorT: 3, int: MAT.inWarm, windows, doorH: 3.6 },
      fuel: { floor: MAT.tile, int: MAT.inWall, windows, sideWin, noApron: true },
      school: { floor: MAT.lino, floorT: 3, int: MAT.inWhite, windows, sideWin },
      home: { floor: MAT.parquet, floorT: 2.4, int: MAT.inHome, windows, sideWinL: [{ a: 9.9, b: 11.3, bottom: 1.0, top: 2.5 }], sideWinR: [], backWin: [{ a: 6.3, b: 8.8, bottom: 1.35, top: 2.7 }], doorH: 2.3, noSlide: true },
    }[b.kind];
    shell(b, conf);
    lampsOut(b);
    if (b.kind === 'cafe') { awning(b, b.awning, 0.4, U - 0.4); mainSign(b, b.name, '#1d1410', '#ffd8a0', { y: 3.95, height: 0.75, width: Math.min(U - 2, 7) }); cafeInside(b); }
    else if (b.kind === 'resto') { awning(b, b.awning, 0.4, U - 0.4); mainSign(b, b.name, '#12261d', '#f0d49a', { y: 4.0, height: 0.8, width: Math.min(U - 3, 11), sub: 'Cuisine de brasserie · midi et soir', family: 'Georgia, serif', frame: '#c9a85a' }); restoInside(b); }
    else if (b.kind === 'bakery') { awning(b, b.awning, 0.4, U - 0.4); mainSign(b, b.name, '#fff8ec', '#6d3b12', { y: 3.95, height: 0.75, width: Math.min(U - 2, 8), sub: 'Pain cuit sur place · viennoiseries · pâtisseries', family: 'Georgia, serif' }); bakeryInside(b); }
    else if (b.kind === 'grocery') { awning(b, b.awning, 0.4, U - 0.4); mainSign(b, b.name, '#ffffff', '#1b5e20', { y: 3.95, height: 0.75, width: Math.min(U - 2, 8), sub: 'Ouvert 7j/7 · 24h/24' }); groceryInside(b); }
    else if (b.kind === 'guns') { mainSign(b, b.name.toUpperCase(), '#17191b', '#ff9800', { y: 3.85, height: 0.8, width: Math.min(U - 2, 9), sub: 'Armes · munitions · gilets', frame: '#ff9800' }); gunInside(b); }
    else if (b.kind === 'hospital') {
      if (!b.small) {
        // auvent des urgences sur piliers, croix rouge, hélistation sur le toit
        CUR = null;
        lbox(b, MAT.white, b.du0 - 3, 4.0, -4.2, b.du1 + 3, 4.35, 0, { t: 2 });
        for (const u of [b.du0 - 2.6, b.du1 + 2.6]) lcyl(b, MAT.white, u, b.F, -3.8, 4.0, 0.18, 0.18, 12, { col: true, top: false });
        lplane(b, sgn(URG_UV), (b.du0 + b.du1) / 2, 3.75, -4.22, 'f', 4.6, 0.62, URG_UV);
        mainSign(b, 'HÔPITAL CENTRAL', '#ffffff', '#c62828', { y: b.h - 1.4, width: 16, height: 1.8, noBox: false });
        lplane(b, sgn(CROSS_UV), b.U - 3.2, b.h - 1.4, -0.07, 'f', 2, 2, CROSS_UV);
        const hp = L(b, U / 2, b.D / 2);
        addPlane(b.cl, MAT.heli, hp[0], b.h + 0.34, hp[1], [0, 1, 0], 14, 14, [0, 0, 1, 1]);
        CUR = b;
      } else {
        mainSign(b, b.name.toUpperCase(), '#ffffff', '#c62828', { y: 3.95, height: 0.8, width: Math.min(U - 2, 10), sub: 'Soins · urgences 24h/24' });
        lplane(b, sgn(CROSS_UV), b.U - 1.6, 5.6, -0.07, 'f', 1.6, 1.6, CROSS_UV);
      }
      hospitalInside(b);
    } else if (b.kind === 'bank') { bankFront(b); bankInside(b); }
    else if (b.kind === 'pharmacy') {
      mainSign(b, 'PHARMACIE', '#1b5e20', '#ffffff', { y: 3.95, height: 0.75, width: Math.min(U - 2, 8), sub: 'Conseils · ordonnances · 7j/7' });
      crossFlag(b, U - 1.1, 4.75);
      pharmacyInside(b);
    } else if (b.kind === 'hotel') { hotelFront(b); hotelInside(b); }
    else if (b.kind === 'fuel') {
      mainSign(b, 'ÉNERGIA', '#ffffff', '#e65100', { y: 3.95, height: 0.75, width: Math.min(U - 2, 7), sub: 'Boutique · café · 24h/24' });
      stationFront(b); groceryInside(b, openStation);
    } else if (b.kind === 'school') {
      awning(b, b.awning, 0.4, U - 0.4);
      mainSign(b, 'AUTO-ÉCOLE', '#ffffff', '#0d47a1', { y: 3.95, height: 0.75, width: Math.min(U - 2, 8), sub: 'Permis B · code · stages de points', frame: '#c62828' });
      schoolInside(b);
    } else if (b.kind === 'home') { homeFront(b); homeInside(b); }
    placeTail(b);
  }
  // carte, bâtiments, trottoirs
  function placeTail(b) {
    B.ar.icons.push({ x: (b.r[0] + b.r[2]) / 2, z: (b.r[1] + b.r[3]) / 2, label: KIND[b.kind].icon, color: KIND[b.kind].color, name: b.name });
    B.ar.buildings.push(b.r.slice());
    const p0 = L(b, b.fu0 != null ? b.fu0 : -0.6, -b.P), p1 = L(b, b.fu1 != null ? b.fu1 : b.U + 0.6, 0);
    B.ar.walks.push([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])]);
    // pour savoir si l'on est dedans
    b.inside = b.r.slice();
  }
  // l'atelier : un hall à deux grandes baies ouvertes (pont élévateur à gauche, cabine de peinture à droite),
  // l'accueil entre les deux, établis et servantes au fond, piles de pneus le long du mur
  function garageBuild(b) {
    const U = b.U, D = b.D, H = b.h, F = b.F, BAYS = [[1.2, 8.4], [11.6, 18.8]], BH = 4.6;
    b.H0 = H; b.doorH = BH; b.du0 = 8.4; b.du1 = 11.6; b.bays = BAYS;
    const ext = STY[b.style].plain;
    // parvis en béton au niveau du trottoir, sol époxy, marquages jaunes des baies
    CUR = null;
    lbox(b, MAT.forecourt, -0.6, 0, -b.P, U + 0.6, FLOOR, 0, { t: 2, col: true, skip: 'b' });
    for (const [a, c] of BAYS) for (const u of [a + 0.25, c - 0.25]) lbox(b, MAT.yellow, u - 0.06, FLOOR, -b.P + 0.6, u + 0.06, FLOOR + 0.006, -0.05, { t: 1 });
    CUR = b;
    lbox(b, MAT.epoxy, 0, 0, 0, U, F, D, { t: 3, col: true, skip: 'b' });
    for (const [a, c] of BAYS) for (const u of [a + 0.4, c - 0.4]) lbox(b, MAT.yellow, u - 0.05, F, 0.5, u + 0.05, F + 0.006, D - 2.2, { t: 1 });
    // murs : deux baies en façade (et la vitre de l'accueil), fenêtres hautes sur les côtés
    const holes = BAYS.map(([a, c]) => ({ a, b: c, bottom: 0, top: BH, glass: false })).concat([{ a: 8.9, b: 11.1, bottom: 1.0, top: 3.2 }]);
    wall(b, 'f', 0, U, F, H, holes, ext, MAT.inWhite);
    wall(b, 'b', 0, U, F, H, [], ext, MAT.inWhite);
    const hi = [{ a: 2.5, b: D - 2.5, bottom: 3.6, top: 5.0 }];
    wall(b, 'l', T, D - T, F, H, hi, ext, MAT.inWhite);
    wall(b, 'r', T, D - T, F, H, hi, ext, MAT.inWhite);
    ceiling(b, H - 0.02);
    roof(b, H);
    // rideaux métalliques relevés (caissons), montants rayés jaune et noir
    CUR = null;
    for (const [a, c] of BAYS) {
      lbox(b, MAT.steel, a - 0.12, F + BH, -0.32, c + 0.12, F + BH + 0.55, 0.02, { t: 1 });
      for (const u of [a, c - 0.16]) lbox(b, MAT.hazard, u, F, -0.07, u + 0.16, F + BH, 0.02, { t: 1 });
    }
    mainSign(b, 'ATELIER CHROME', '#121416', '#e8eaec', { u: U / 2, y: F + BH + 1.05, height: 0.85, width: 10.5, sub: 'Préparation · peinture · carrosserie', frame: '#ff3d00' });
    // deux appliques au-dessus de l'accueil
    for (const u of [8.9, 11.1]) lbox(b, MAT.lampOut, u - 0.2, F + 3.55, -0.2, u + 0.2, F + 3.7, 0, { t: 1 });
    CUR = b;
    garageInside(b);
  }
  function garageInside(b) {
    const U = b.U, D = b.D, F = b.F;
    // pont élévateur deux colonnes (baie de gauche)
    const c1 = 4.8, wl = 8.6;
    for (const sd of [-1, 1]) {
      const u = c1 + sd * 3.0;
      lbox(b, MAT.lift, u - 0.22, F, wl - 0.3, u + 0.22, F + 4.0, wl + 0.3, { t: 1, col: true });
      lbox(b, MAT.lift, u - 0.36, F, wl - 0.45, u + 0.36, F + 0.06, wl + 0.45, { t: 1 });
      lbox(b, MAT.toolRed, u - 0.26, F + 1.3, wl - 0.36, u + 0.26, F + 1.55, wl - 0.3, { t: 1 });
      for (const dw of [-0.95, 0.95]) lbox(b, MAT.steel, Math.min(u, u - sd * 1.3), F + 0.12, wl + dw - 0.07, Math.max(u, u - sd * 1.3), F + 0.2, wl + dw + 0.07, { t: 1 });
    }
    lbox(b, MAT.lift, c1 - 3.22, F + 4.0, wl - 0.16, c1 + 3.22, F + 4.22, wl + 0.16, { t: 1 });
    // cabine de peinture (baie de droite) : parois blanches, plafond lumineux, grille au sol
    const u0 = 11.1, u1 = 19.35, w0 = 3.0, w1 = 16.6, bh = 3.9;
    lbox(b, MAT.booth, u0, F, w0, u0 + 0.1, F + bh, w1, { t: 1, col: true });
    lbox(b, MAT.booth, u1 - 0.1, F, w0, u1, F + bh, w1, { t: 1, col: true });
    lbox(b, MAT.booth, u0, F, w1, u1, F + bh, w1 + 0.1, { t: 1, col: true });
    lbox(b, MAT.booth, u0, F + bh, w0, u1, F + bh + 0.1, w1 + 0.1, { t: 1 });
    lbox(b, MAT.booth, u0, F + bh - 0.5, w0 - 0.05, u1, F + bh, w0 + 0.05, { t: 1 });
    for (let w = w0 + 1.2; w < w1 - 0.6; w += 2.2) lbox(b, MAT.lamp, u0 + 0.5, F + bh - 0.04, w - 0.25, u1 - 0.5, F + bh, w + 0.25, { uv: [0, 0, 1, 1], skip: 't' });
    lbox(b, MAT.grate, u0 + 1.2, F, w0 + 1.2, u1 - 1.2, F + 0.008, w1 - 1.2, { t: 1 });
    lplane(b, sgn(BOOTH_UV), (u0 + u1) / 2, F + bh - 0.25, w0 - 0.07, 'f', 4.2, 0.42, BOOTH_UV);
    // tarifs sur la paroi de la cabine, côté pont
    lplane(b, sgn(TUNEBOARD_UV), u0 - 0.02, F + 2.0, 9.6, 'l', 2.9, 1.75, TUNEBOARD_UV);
    // l'accueil : comptoir, écran, le chef d'atelier
    lbox(b, MAT.totem, 8.75, F, 1.5, 11.0, F + 1.0, 2.15, { t: 1, col: true });
    lbox(b, MAT.steel, 8.7, F + 1.0, 1.45, 11.05, F + 1.06, 2.2, { t: 1 });
    lbox(b, MAT.hose, 9.9, F + 1.06, 1.95, 10.4, F + 1.4, 2.0, { t: 1 });
    staff(b, PAL('pnj_pull'), 9.9, 2.6, 9.9, 0, 1.76);
    spot(b, 'desk', 9.9, 0.95, '🔧 Atelier CHROME : préparer un véhicule', () => openTuning(b), 1.0);
    // le fond : établi, panneau à outils, servantes rouges, pneus empilés le long du mur de gauche
    lbox(b, MAT.steel, 0.9, F, D - 1.05, 7.9, F + 0.92, D - 0.32, { t: 1, col: true });
    lbox(b, MAT.woodFloor, 0.85, F + 0.92, D - 1.1, 7.95, F + 0.98, D - 0.3, { t: 1 });
    lplane(b, sgn(TOOLS_UV), 4.4, F + 1.95, D - T - 0.02, 'f', 6.2, 1.55, TOOLS_UV);
    for (const u of [8.3, 9.5]) { lbox(b, MAT.toolRed, u, F, D - 0.95, u + 1.0, F + 1.05, D - 0.32, { t: 1, col: true }); lbox(b, MAT.steel, u + 0.08, F + 0.25, D - 0.97, u + 0.92, F + 0.29, D - 0.95, { t: 1 }); lbox(b, MAT.steel, u + 0.08, F + 0.6, D - 0.97, u + 0.92, F + 0.64, D - 0.95, { t: 1 }); }
    for (const [w, n] of [[10.6, 4], [11.4, 3], [12.2, 4], [13.0, 2], [13.8, 4]]) lcyl(b, MAT.tire, 0.72, F, w, F + 0.27 * n, 0.36, 0.36, 14, { col: true });
    // fûts d'huile
    for (const [u, w] of [[0.75, 15.4], [1.5, 15.6]]) lcyl(b, MAT.toolRed, u, F, w, F + 0.88, 0.29, 0.29, 12, { col: true });
  }
  function streetAtm(i, x, z, face) {
    const b = { id: 'atm' + i, kind: 'atm', name: 'Distributeur', r: [x - 0.5, z - 0.5, x + 0.5, z + 0.5], door: face, edge: 0, cl: x > 5 && z < -60 ? 'se' : x < -100 ? 'w' : x > 5 ? 'ne' : 'nw', h: 2 };
    setupPlace(b);
    b.ox = x; b.oz = z; b.U = 0; b.D = 0;
    const s = atm(b, 0, 0, 'f', 'Distributeur de billets');
    s.r = 1.1;
    return b;
  }

  /* ------------------------------------------------ les distributeurs automatiques ----------------------------- */
  // Dans la rue, comme en vrai : boissons fraîches, snacks, café chaud, 24 h/24 ; on paie par carte sans contact
  // (ou en pièces). Dans les machines à spirales, il arrive qu'un paquet reste coincé : il faut secouer la machine.
  // look : la forme et les couleurs du produit dans la vitrine
  const VEND_MENU = {
    drink: [
      { n: 'Eau minérale 50 cl', p: 1, hp: 2, f: 3, e: 3, look: ['bottle', '#b3e5fc', '#1565c0'] },
      { n: 'Soda 33 cl', p: 2, hp: 3, f: 4, e: 6, look: ['can', '#d32f2f', '#ffffff'] },
      { n: 'Thé glacé à la pêche', p: 2, hp: 3, f: 3, e: 5, look: ['bottle', '#ffb74d', '#e65100'] },
      { n: 'Jus d’orange', p: 2, hp: 4, f: 6, e: 4, look: ['bottle', '#ffa726', '#2e7d32'] },
      { n: 'Boisson énergisante', p: 3, hp: 4, e: 30, look: ['can', '#1b1b1b', '#76ff03'] },
    ],
    snack: [
      { n: 'Barre chocolatée', p: 2, hp: 5, f: 10, e: 4, look: ['bar', '#5d4037', '#ffca28'] },
      { n: 'Chips', p: 2, hp: 6, f: 12, look: ['bag', '#fdd835', '#d32f2f'] },
      { n: 'Biscuits', p: 1, hp: 4, f: 8, look: ['pack', '#1e88e5', '#ffffff'] },
      { n: 'Gaufre au sucre', p: 2, hp: 5, f: 10, look: ['pack', '#ffcc80', '#6d4c41'] },
      { n: 'Sandwich triangle', p: 4, hp: 14, f: 30, look: ['tri', '#fffde7', '#66bb6a'] },
      { n: 'Eau minérale 50 cl', p: 1, hp: 2, f: 3, e: 3, look: ['bottle', '#b3e5fc', '#1565c0'] },
    ],
    coffee: [
      { n: 'Expresso', p: 1, hp: 2, e: 15 }, { n: 'Café long', p: 2, hp: 2, e: 16 }, { n: 'Cappuccino', p: 2, hp: 3, f: 3, e: 14 },
      { n: 'Chocolat chaud', p: 2, hp: 4, f: 6, e: 6 }, { n: 'Thé au citron', p: 1, hp: 2, e: 8 },
    ],
  };
  const VEND_KIND = {
    drink: { label: '🥤 Distributeur de boissons fraîches', title: '🥤 Boissons fraîches', icon: '🥤', color: '#c62828', body: '#b3261e', head: ['BOISSONS FRAÎCHES', '#c62828', '#ffffff'], side: ['#e53935', '#7f0000', '#ffffff', 'BOISSONS FRAÎCHES'] },
    snack: { label: '🍫 Distributeur de snacks', title: '🍫 Snacks et boissons', icon: '🍫', color: '#37474f', body: '#263238', head: ['SNACKS · BOISSONS', '#263238', '#ffd54f'], side: ['#455a64', '#161e22', '#ffd54f', 'SNACKS'] },
    coffee: { label: '☕ Machine à café', title: '☕ Café chaud', icon: '☕', color: '#5d4037', body: '#3e2723', head: ['CAFÉ CHAUD', '#4e342e', '#ffe0b2'], side: ['#795548', '#2b1b14', '#ffe0b2', 'CAFÉ'] },
  };
  // où ils sont : contre la façade d'un lieu (at : le lieu, u : la position le long de sa façade, le dos au mur),
  // ou sur un trottoir (x, z : le centre, face : le côté de la vitrine) ; posés là où il y a de la place
  const VENDS = [
    { at: 'hopital', u: 17.86, type: 'drink' }, { at: 'hopital', u: 18.84, type: 'snack' },      // sous l'auvent des urgences
    { at: 'clinique-ouest', u: 13.3, type: 'coffee' },                                           // à droite de l'entrée
    { at: 'auto-ecole', u: 11.4, type: 'drink' },                                                // pour les élèves qui attendent
    { at: 'station-ouest', u: 12.4, type: 'snack' },                                             // devant la boutique de la station
    { x: -8.6, z: 53.6, face: 'e', type: 'coffee', where: 'Station de taxis' },                  // la station de taxis de l'avenue
    { x: 99.9, z: -18.95, face: 's', type: 'drink', pad: true, where: 'Marina' },                // la marina
    { x: -255.3, z: 213.85, face: 'n', type: 'snack', pad: true, where: 'Aéroclub' },            // l'aéroclub
    { x: 27.35, z: -46.0, face: 'e', type: 'drink', pad: true, where: 'Héliport' },              // l'héliport (sur l'herbe)
  ];
  const VEND = { list: [], tex: {}, stuckP: 0.07 };
  const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  // un produit dans la vitrine (posé sur l'étagère « base »)
  function vendItem(c, shape, x, base, cw, rh, c1, c2) {
    const shine = (x0, y0, w, h) => { c.globalAlpha = 0.35; c.fillStyle = '#ffffff'; c.fillRect(x0, y0, w, h); c.globalAlpha = 1; };
    if (shape === 'bottle') {
      const bw = Math.min(cw * 0.42, 20), bh = rh * 0.58;
      c.fillStyle = c1; rrect(c, x - bw / 2, base - bh, bw, bh, 5); c.fill();
      c.fillRect(x - bw * 0.18, base - bh - 9, bw * 0.36, 11);
      c.fillStyle = '#eceff1'; c.fillRect(x - bw * 0.22, base - bh - 13, bw * 0.44, 5);
      c.fillStyle = c2; c.fillRect(x - bw / 2, base - bh * 0.62, bw, bh * 0.28);
      shine(x - bw / 2 + 2, base - bh + 4, 3, bh - 8);
    } else if (shape === 'can') {
      const bw = Math.min(cw * 0.46, 22), bh = rh * 0.44;
      c.fillStyle = c1; c.fillRect(x - bw / 2, base - bh, bw, bh);
      c.fillStyle = '#cfd8dc'; c.fillRect(x - bw / 2, base - bh, bw, 3); c.fillRect(x - bw / 2, base - 2, bw, 2);
      c.fillStyle = c2; c.beginPath(); c.moveTo(x - bw / 2, base - bh * 0.35); c.lineTo(x + bw / 2, base - bh * 0.7); c.lineTo(x + bw / 2, base - bh * 0.55); c.lineTo(x - bw / 2, base - bh * 0.2); c.fill();
      shine(x - bw / 2 + 2, base - bh + 4, 3, bh - 7);
    } else if (shape === 'bar') {
      const bw = cw * 0.58, bh = rh * 0.46;
      c.fillStyle = c1; c.fillRect(x - bw / 2, base - bh, bw, bh);
      c.fillStyle = c2; c.fillRect(x - bw / 2, base - bh * 0.62, bw, bh * 0.26);
      shine(x - bw / 2, base - bh, bw, 2);
    } else if (shape === 'bag') {
      const bw = cw * 0.7, bh = rh * 0.6;
      c.fillStyle = c1; rrect(c, x - bw / 2, base - bh, bw, bh, 7); c.fill();
      c.fillStyle = c2; c.beginPath(); c.ellipse(x, base - bh * 0.5, bw * 0.3, bh * 0.2, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1;
      for (let i = 0; i < 5; i++) { const xx = x - bw / 2 + 3 + i * (bw - 6) / 4; c.beginPath(); c.moveTo(xx, base - bh); c.lineTo(xx, base - bh + 4); c.stroke(); }
    } else if (shape === 'pack') {
      const bw = cw * 0.66, bh = rh * 0.4;
      c.fillStyle = c1; c.fillRect(x - bw / 2, base - bh, bw, bh);
      c.fillStyle = c2; c.fillRect(x - bw / 2, base - bh, bw, bh * 0.25);
      shine(x - bw / 2, base - bh + bh * 0.3, bw, 2);
    } else if (shape === 'tri') {
      const bw = cw * 0.7, bh = rh * 0.58;
      c.fillStyle = c1; c.beginPath(); c.moveTo(x - bw / 2, base); c.lineTo(x + bw / 2, base); c.lineTo(x - bw / 2, base - bh); c.closePath(); c.fill();
      c.fillStyle = c2; c.beginPath(); c.moveTo(x - bw / 2, base - bh * 0.45); c.lineTo(x - bw * 0.05, base - bh * 0.45); c.lineTo(x - bw / 2, base - bh * 0.85); c.closePath(); c.fill();
    }
  }
  // les images d'une machine (vitrine, enseigne, écran, clavier, lecteur de carte, flancs), une fois par sorte
  function vendTex(type) {
    if (VEND.tex[type]) return VEND.tex[type];
    const K = VEND_KIND[type], menu = VEND_MENU[type], T = {};
    T.win = atlas(240, 464, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      if (type === 'coffee') {
        // la photo d'une tasse fumante sur fond chaud, des grains de café
        g.addColorStop(0, '#6d4c41'); g.addColorStop(1, '#24150f'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) { const bx = rnd() * w, by = h * 0.72 + rnd() * h * 0.26, a = rnd() * 3; c.save(); c.translate(bx, by); c.rotate(a); c.fillStyle = '#3b2314'; c.beginPath(); c.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#1a0f09'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-5, 0); c.quadraticCurveTo(0, 2, 5, 0); c.stroke(); c.restore(); }
        const cx = w / 2, cy = h * 0.56;
        c.fillStyle = '#efe7dd'; c.beginPath(); c.ellipse(cx, cy + 46, 92, 16, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fbf7f2'; c.beginPath(); c.moveTo(cx - 62, cy - 30); c.lineTo(cx + 62, cy - 30); c.quadraticCurveTo(cx + 56, cy + 40, cx, cy + 44); c.quadraticCurveTo(cx - 56, cy + 40, cx - 62, cy - 30); c.fill();
        c.strokeStyle = '#fbf7f2'; c.lineWidth = 9; c.beginPath(); c.ellipse(cx + 66, cy - 4, 16, 20, 0, -1.3, 1.6); c.stroke();
        c.fillStyle = '#4a2a17'; c.beginPath(); c.ellipse(cx, cy - 30, 62, 12, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#c58b4c'; c.beginPath(); c.ellipse(cx, cy - 30, 50, 8.5, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 5; c.lineCap = 'round';
        for (const dx of [-24, 0, 24]) { c.beginPath(); c.moveTo(cx + dx, cy - 50); c.bezierCurveTo(cx + dx - 16, cy - 80, cx + dx + 16, cy - 100, cx + dx, cy - 132); c.stroke(); }
        c.fillStyle = '#ffe0b2'; c.textAlign = 'center'; c.textBaseline = 'middle';
        fit(c, 'Fraîchement moulu', w * 0.86, 26, 800, 'Georgia, serif'); c.fillText('Fraîchement moulu', w / 2, 38);
        fit(c, 'Expresso · Cappuccino · Chocolat', w * 0.9, 15, 700); c.fillText('Expresso · Cappuccino · Chocolat', w / 2, 70);
      } else {
        g.addColorStop(0, '#2c3e50'); g.addColorStop(1, '#0d141b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = '#eaf6ff'; c.fillRect(0, 0, w, 5);
        const rows = menu.length, rh = (h - 10) / rows, cols = type === 'drink' ? 5 : 4, cw = (w - 12) / cols;
        menu.forEach((it, r) => {
          const base = 6 + (r + 1) * rh - 15, [shape, c1, c2] = it.look;
          c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(4, base - rh + 18, w - 8, rh - 18);
          for (let k = 0; k < cols; k++) {
            const x = 6 + (k + 0.5) * cw;
            if (type === 'snack') { c.strokeStyle = '#b0bec5'; c.lineWidth = 2; for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x - cw * 0.33 + j * cw * 0.22, base - 6, 3.5, 8, 0, 0, Math.PI * 2); c.stroke(); } }
            vendItem(c, shape, x, base - 1, cw, rh, c1, c2);
            c.fillStyle = '#0b1016'; c.fillRect(x - 18, base + 3, 36, 10);
            c.fillStyle = '#e0f2f1'; c.font = '700 8px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(String.fromCharCode(65 + r) + (k + 1) + ' · ' + it.p + ' $', x, base + 8.5);
          }
          c.fillStyle = '#90a4ae'; c.fillRect(4, base, w - 8, 3);
        });
      }
      // le reflet de la vitre
      c.globalAlpha = 0.08; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(w * 0.22, 0); c.lineTo(w * 0.5, 0); c.lineTo(w * 0.08, h); c.lineTo(-w * 0.2, h); c.closePath(); c.fill(); c.globalAlpha = 1;
    });
    T.head = signTex(K.head[0], K.head[1], K.head[2], { w: 440, h: 100 });
    T.lcd = atlas(96, 42, (c, w, h) => {
      c.fillStyle = '#05140a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#69f0ae'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const l1 = type === 'coffee' ? 'CHOISIS' : 'CARTE · PIÈCES', l2 = type === 'coffee' ? 'TA BOISSON' : '24 h / 24';
      fit(c, l1, w - 8, 14, 700, 'monospace'); c.fillText(l1, w / 2, 13); fit(c, l2, w - 8, 14, 700, 'monospace'); c.fillText(l2, w / 2, 30);
    });
    T.pad = atlas(70, 100, (c, w, h) => {
      c.fillStyle = '#1c1f23'; c.fillRect(0, 0, w, h);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (type === 'coffee') {
        menu.forEach((it, i) => {
          const y = 6 + i * 18.5;
          c.fillStyle = '#e0e0e0'; rrect(c, 4, y, 13, 13, 3); c.fill();
          c.fillStyle = '#ffe0b2'; c.textAlign = 'left'; fit(c, it.n, w - 24, 9, 700); c.fillText(it.n, 20, y + 7);
        });
      } else {
        const keys = ['A', 'B', 'C', '1', '2', '3', '4', '5', '6', 'D', 'E', 'OK'];
        keys.forEach((k, i) => {
          const x = 5 + (i % 3) * 21.5, y = 6 + Math.floor(i / 3) * 23.5;
          c.fillStyle = k === 'OK' ? '#43a047' : '#cfd8dc'; rrect(c, x, y, 17, 18, 3); c.fill();
          c.fillStyle = k === 'OK' ? '#ffffff' : '#263238'; c.font = '800 ' + (k === 'OK' ? 8 : 11) + 'px system-ui, sans-serif'; c.fillText(k, x + 8.5, y + 9.5);
        });
      }
    });
    T.card = atlas(64, 56, (c, w, h) => {
      c.fillStyle = '#101214'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.lineCap = 'round';
      for (const r of [8, 15, 22]) { c.beginPath(); c.arc(w / 2 - 12, h / 2 - 4, r, -0.75, 0.75); c.stroke(); }
      c.fillStyle = '#b0bec5'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 8px system-ui, sans-serif'; c.fillText('SANS CONTACT', w / 2, h - 7);
    });
    // les flancs : un grand décor à la couleur de la machine, le nom écrit de haut en bas
    const [s0, s1, sf, st] = K.side;
    T.side = pbr('vendSide_' + type, { rough: 0.4, metal: 0.15, shadow: true, tex: canvasTex('vendSide_' + type, 256, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, s0); g.addColorStop(1, s1); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.16; c.fillStyle = sf;
      if (type === 'drink') { for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, h * (0.25 + i * 0.25)); c.bezierCurveTo(w * 0.4, h * (0.15 + i * 0.25), w * 0.6, h * (0.4 + i * 0.25), w, h * (0.3 + i * 0.25)); c.lineTo(w, h * (0.36 + i * 0.25)); c.bezierCurveTo(w * 0.6, h * (0.46 + i * 0.25), w * 0.4, h * (0.21 + i * 0.25), 0, h * (0.31 + i * 0.25)); c.fill(); } }
      else if (type === 'snack') { for (let i = -4; i < 10; i++) { c.beginPath(); c.moveTo(i * 60, 0); c.lineTo(i * 60 + 26, 0); c.lineTo(i * 60 + 26 + h * 0.5, h); c.lineTo(i * 60 + h * 0.5, h); c.fill(); } }
      else { for (let i = 0; i < 22; i++) { c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 14, 10, rnd() * 3, 0, Math.PI * 2); c.fill(); } }
      c.globalAlpha = 1;
      c.save(); c.translate(w * 0.5, h * 0.5); c.rotate(-Math.PI / 2);
      c.fillStyle = sf; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, st, h * 0.84, 92, 900); c.fillText(st, 0, 0);
      c.restore();
    }) });
    MAT.vendPanel = MAT.vendPanel || pbr('vendPanel', { color: '#2b3036', rough: 0.4, metal: 0.5 });
    return (VEND.tex[type] = T);
  }
  // une machine : dos contre le mur en w = wb, vitrine vers la rue (côté −w), centrée en u0
  function vendGeo(b, type, u0, wb) {
    const K = VEND_KIND[type], F = b.F, wf = wb - 0.78, A = vendTex(type);
    const body = MAT['vend_' + type] || pbr('vend_' + type, { color: K.body, rough: 0.42, metal: 0.25, shadow: true });
    lbox(b, MAT.black, u0 - 0.44, F, wf + 0.03, u0 + 0.44, F + 0.07, wb - 0.02, { t: 1 });
    lbox(b, body, u0 - 0.46, F + 0.07, wf, u0 + 0.46, F + 1.88, wb, { t: 1, col: true });
    lplane(b, A.side, u0 - 0.462, F + 0.98, (wf + wb) / 2, 'l', 0.74, 1.76, [0, 0, 1, 1]);
    lplane(b, A.side, u0 + 0.462, F + 0.98, (wf + wb) / 2, 'r', 0.74, 1.76, [0, 0, 1, 1]);
    // la vitrine éclairée et son cadre, l'enseigne lumineuse en haut
    lplane(b, sgn(A.win), u0 - 0.1, F + 1.02, wf - 0.004, 'f', 0.6, 1.16, A.win);
    lbox(b, MAT.frame, u0 - 0.42, F + 0.42, wf - 0.02, u0 + 0.22, F + 0.44, wf, { t: 1 });
    lbox(b, MAT.frame, u0 - 0.42, F + 1.6, wf - 0.02, u0 + 0.22, F + 1.62, wf, { t: 1 });
    lbox(b, MAT.frame, u0 - 0.42, F + 0.44, wf - 0.02, u0 - 0.4, F + 1.6, wf, { t: 1 });
    lbox(b, MAT.frame, u0 + 0.2, F + 0.44, wf - 0.02, u0 + 0.22, F + 1.6, wf, { t: 1 });
    lplane(b, sgn(A.head), u0, F + 1.75, wf - 0.004, 'f', 0.88, 0.2, A.head);
    // le monnayeur : l'écran, le clavier, le lecteur de carte sans contact, la fente à pièces
    lbox(b, MAT.vendPanel, u0 + 0.235, F + 0.42, wf - 0.02, u0 + 0.435, F + 1.62, wf, { t: 1 });
    lplane(b, sgn(A.lcd), u0 + 0.335, F + 1.47, wf - 0.022, 'f', 0.16, 0.07, A.lcd);
    lplane(b, sgn(A.pad), u0 + 0.335, F + 1.22, wf - 0.022, 'f', 0.14, 0.2, A.pad);
    lplane(b, sgn(A.card), u0 + 0.335, F + 0.98, wf - 0.022, 'f', 0.12, 0.1, A.card);
    lbox(b, MAT.chrome, u0 + 0.31, F + 0.83, wf - 0.03, u0 + 0.36, F + 0.85, wf - 0.02, { t: 1 });
    // la trappe où tombe ce que l'on achète, le retour de monnaie
    lbox(b, MAT.black, u0 - 0.4, F + 0.12, wf - 0.006, u0 + 0.18, F + 0.36, wf, { t: 1 });
    lbox(b, MAT.metal, u0 - 0.36, F + 0.16, wf - 0.016, u0 + 0.14, F + 0.3, wf - 0.006, { t: 1 });
    lbox(b, MAT.black, u0 + 0.28, F + 0.2, wf - 0.012, u0 + 0.39, F + 0.3, wf, { t: 1 });
    return wf;
  }
  function vendBuild(v, i) {
    const K = VEND_KIND[v.type]; if (!K) return null;
    let b, u0, wb;
    if (v.at) {
      const P0 = PLACES.find(q => q.id === v.at); if (!P0 || P0.ox == null) return null;
      b = { id: 'vend' + i, kind: 'vend', name: K.title.replace(/^\S+\s/, '') + ' · ' + (v.where || P0.name), icon: K.icon, r: P0.r.slice(), door: P0.door, edge: 0, cl: P0.cl, h: 2 };
      setupPlace(b);
      Object.assign(b, { ox: P0.ox, oz: P0.oz, ux: P0.ux, uz: P0.uz, wx: P0.wx, wz: P0.wz, U: 0, D: 0, P: 0 });
      u0 = v.u; wb = -0.04;
    } else {
      b = { id: 'vend' + i, kind: 'vend', name: K.title.replace(/^\S+\s/, '') + ' · ' + (v.where || 'rue'), icon: K.icon, r: [v.x - 0.5, v.z - 0.5, v.x + 0.5, v.z + 0.5], door: v.face, edge: 0, cl: v.x < -100 ? 'w' : v.x > 5 ? (v.z < -60 ? 'se' : 'ne') : 'nw', h: 2 };
      setupPlace(b);
      Object.assign(b, { ox: v.x, oz: v.z, U: 0, D: 0, P: 0 });
      u0 = 0; wb = 0.39;
    }
    // (loin des trottoirs : la machine est posée sur un petit socle en béton, comme en vrai)
    if (v.pad) { b.F = FLOOR + 0.03; lbox(b, MAT.concrete, u0 - 0.64, -0.1, wb - 1.5, u0 + 0.64, b.F, wb + 0.12, { t: 1, col: true, skip: 'b' }); }
    const wf = vendGeo(b, v.type, u0, wb);
    const a = L(b, u0 - 0.46, wb), c = L(b, u0 + 0.46, wf);
    b.r = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])];
    const m = { b, type: v.type, stuck: null, shakes: 0, at: L(b, u0, (wf + wb) / 2), n: ldir(b, 'f') };
    b.vend = m;
    spot(b, 'vend', u0, wf - 0.75, K.label, () => openVend(m), 1.0);
    VEND.list.push(m);
    return b;
  }
  function openVend(m) {
    const K = VEND_KIND[m.type], items = [];
    if (m.stuck) items.push({ name: '👊 Secouer la machine', desc: 'Coincé dans la spirale : ' + m.stuck.n, priceText: '', act: () => vendShake(m) });
    for (const it of VEND_MENU[m.type]) items.push({ name: it.n, desc: '+' + it.hp + ' santé' + needsTxt(it), price: it.p, act: () => vendBuy(m, it) });
    PANEL.open({ title: K.title, sub: 'Distributeur automatique · carte sans contact ou pièces · 24 h/24', color: K.color, items, stay: true, note: needsNote() });
  }
  function vendGive(m, it, how) {
    heal(it.hp); feed(it.f, it.e); sound('drop');
    toast(VEND_KIND[m.type].icon + ' ' + it.n + ' : ' + how + ' · +' + it.hp + ' santé' + needsTxt(it));
  }
  function vendBuy(m, it) {
    if (m.stuck) { toast('😤 Récupère d’abord ce qui est coincé : secoue la machine'); sound('no'); return true; }
    if (!pay(it.p, it.n)) return true;
    // (dans les machines à spirales, un paquet reste parfois coincé)
    if (m.type === 'snack' && Math.random() < VEND.stuckP) {
      m.stuck = it; m.shakes = 0;
      later(150, '😤 ' + it.n + ' : le paquet reste coincé dans la spirale ! Secoue la machine (−' + money(it.p) + ')');
      setTimeout(() => openVend(m), 40); return 'close';
    }
    vendGive(m, it, '−' + money(it.p));
    return true;
  }
  function vendShake(m) {
    const it = m.stuck; if (!it) return true;
    m.shakes++; sound('shake');
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {}
    if (m.shakes >= 3 || Math.random() < 0.5) { m.stuck = null; setTimeout(() => vendGive(m, it, 'enfin tombé !'), 250); }
    else toast('👊 Ça bouge un peu… encore un coup ?');
    setTimeout(() => openVend(m), 40); return 'close';
  }

  /* ------------------------------------------------ matériaux communs --------------------------- */
  const KIT = n => 'kj/characters_' + n + '.json', PAL = n => 'fusion/life/' + n + '.json';
  let RMENU_UV, BMENU_UV;
  let STY = null, ATM_UV, ATM_SIGN, MENU_UV, OPEN_UV, GUNPOSTER_UV, RECEPT_UV, URG_UV, CROSS_UV, VAULT_UV, GUICHET_UV;
  let PCROSS_UV, PBOARD_UV, HOTEL_UV, RECEPT2_UV, TARIF_UV, FASCIA_UV, FASCIA2_UV, TOTEM_UV, PUMP_UV = [], BOOTH_UV, TOOLS_UV, TUNEBOARD_UV;
  const HOME_UV = {};
  function materials() {
    const tex = (n, d) => canvasTex(n, 256, 256, d);
    MAT.glass = pbr('glass', { color: '#8fb3c9', rough: 0.05, metal: 0.2, alpha: 0.3 });
    MAT.frame = pbr('frame', { color: '#2b2f33', rough: 0.4, metal: 0.6, shadow: true });
    MAT.trim = pbr('trim', { color: '#d9d4c8', rough: 0.8, shadow: true, tex: tex('trim', (c, W, H) => plaster(c, W, H, '#dad4c6')) });
    MAT.roof = pbr('roof', { tex: tex('roof', (c, W, H) => { c.fillStyle = '#5b5e60'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#47494b', '#77797b', '#6a6458'], 2600, 1, 3); }), rough: 0.95 });
    MAT.pave = B.Gx('pave', 'pave.jpg', { rough: 0.9 });
    MAT.tile = pbr('tile', { tex: tiles('tile', '#c4c0b8', null, 4, '#9b968d'), rough: 0.5, emi: 0.05 });
    MAT.checker = pbr('checker', { tex: tiles('checker', '#f4f4f4', '#1d1d1d', 4, '#888'), rough: 0.3, emi: 0.05 });
    MAT.woodFloor = pbr('woodFloor', { tex: woodTex('woodFloor', '#8a5a36'), rough: 0.55, emi: 0.06 });
    MAT.concrete = pbr('concrete', { tex: tex('concrete', (c, W, H) => { c.fillStyle = '#8d8f90'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#7a7c7d', '#a3a5a6'], 2400, 1, 3); }), rough: 0.8, emi: 0.05 });
    MAT.lino = pbr('lino', { tex: tex('lino', (c, W, H) => { c.fillStyle = '#aebdc4'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#9aabb3', '#c8d3d8', '#8b9ca4'], 3000, 1, 2.5); }), rough: 0.45, emi: 0.06 });
    MAT.marble = pbr('marble', { tex: marble('marble'), color: '#c9c3b8', rough: 0.35, emi: 0.04 });
    MAT.marbleTop = pbr('marbleTop', { tex: marble('marbleTop'), rough: 0.15, emi: 0.07 });
    MAT.granite = pbr('granite', { tex: tex('granite', (c, W, H) => { c.fillStyle = '#2d2b2a'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#5a5552', '#1a1918', '#7d746c'], 3000, 1, 3); }), rough: 0.25 });
    MAT.wood = pbr('wood', { tex: woodTex('wood', '#7a4a2a'), rough: 0.5, emi: 0.06 });
    MAT.woodDark = pbr('woodDark', { tex: woodTex('woodDark', '#4a2c1a'), rough: 0.45, emi: 0.05 });
    MAT.chair = pbr('chair', { color: '#3e2b20', rough: 0.6 });
    MAT.leather = pbr('leather', { color: '#3a2418', rough: 0.55 });
    MAT.metal = pbr('metal', { color: '#9aa1a8', rough: 0.35, metal: 0.8, shadow: true });
    MAT.chrome = pbr('chrome', { color: '#d6dade', rough: 0.15, metal: 1 });
    MAT.brass = pbr('brass', { color: '#c9a24a', rough: 0.3, metal: 1 });
    MAT.gold = pbr('gold', { color: '#e8b830', rough: 0.25, metal: 1, emi: 0.1 });
    MAT.black = pbr('black', { color: '#1b1c1e', rough: 0.5 });
    MAT.white = pbr('white', { color: '#f1f2f3', rough: 0.6, emi: 0.06 });
    MAT.whiteBlue = pbr('whiteBlue', { color: '#5c87b2', rough: 0.5 });
    MAT.atm = pbr('atm', { color: '#2f3b48', rough: 0.4, metal: 0.4, shadow: true });
    MAT.vaultWall = pbr('vaultWall', { tex: tex('vaultWall', (c, W, H) => panels(c, W, H, '#8c9399', '#6d747a', 64, 64)), rough: 0.5, metal: 0.5, emi: 0.06 });
    // acier usiné : des cercles concentriques très fins et trois gorges (la face ronde d'une vraie porte de coffre)
    MAT.vaultSteel = pbr('vaultSteel', { color: '#e6eaee', rough: 0.36, metal: 0.8, emi: 0.06, tex: canvasTex('vaultFace', 512, 512, (c, W) => {
      const o = W / 2;
      c.fillStyle = '#a9b0b6'; c.fillRect(0, 0, W, W);
      for (let r = 3; r < o; r += 1.5) { c.strokeStyle = (rnd() < 0.5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + (0.03 + rnd() * 0.06).toFixed(3) + ')'; c.lineWidth = 1; c.beginPath(); c.arc(o, o, r, 0, Math.PI * 2); c.stroke(); }
      for (const [r, w, col] of [[0.475, 7, '#4f565c'], [0.37, 4, '#646c73'], [0.17, 3, '#646c73']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(o, o, r * W, 0, Math.PI * 2); c.stroke(); }
    }) });
    MAT.cash = pbr('cash', { tex: cashTex('cash'), rough: 0.8, emi: 0.12 });
    MAT.cake = pbr('cake', { tex: tex('cake', (c, W, H) => { c.fillStyle = '#f3e3c8'; c.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { c.fillStyle = ['#c98a4b', '#7b3f1d', '#e8b4b8', '#f6d58e'][i % 4]; c.beginPath(); c.arc(rnd() * W, rnd() * H, 10 + rnd() * 14, 0, 7); c.fill(); } }), rough: 0.7, emi: 0.15 });
    MAT.inWall = pbr('inWall', { color: '#e9e5dc', rough: 0.9, emi: 0.1 });
    MAT.inWarm = pbr('inWarm', { tex: woodTex('inWarm', '#9c6b43'), rough: 0.7, emi: 0.08 });
    MAT.inDark = pbr('inDark', { color: '#4a4f54', rough: 0.85, emi: 0.07 });
    MAT.inWhite = pbr('inWhite', { color: '#f3f5f6', rough: 0.85, emi: 0.12 });
    MAT.inBank = pbr('inBank', { tex: woodTex('inBank', '#6b4428'), rough: 0.5, emi: 0.07 });
    MAT.ceil = pbr('ceil', { tex: tiles('ceil', '#ecebe7', null, 4, '#c9c7c1'), rough: 0.9, emi: 0.14 });
    MAT.lamp = glowMat('lamp', null, '#fff6e6');
    MAT.lampWarm = glowMat('lampWarm', null, '#ffd48a');
    MAT.shelfP = pbr('shelfP', { tex: productsTex('shelfP', 'food'), rough: 0.7, emi: 0.12 });
    MAT.ammo = pbr('ammo', { tex: productsTex('ammo', 'ammo'), rough: 0.7, emi: 0.1 });
    MAT.fridge = glowMat('fridge', fridgeTex('fridge'));
    MAT.fridgeBody = pbr('fridgeBody', { color: '#dfe3e6', rough: 0.4, metal: 0.3 });
    MAT.gunWall = pbr('gunWall', { tex: gunWallTex('gunWall'), rough: 0.8, emi: 0.12 });
    MAT.stoneStep = pbr('stoneStep', { tex: tex('stoneStep', (c, W, H) => stone(c, 0, 0, W, H, '#b5ab98', 85)), rough: 0.85 });
    MAT.stoneCol = pbr('stoneCol', { tex: tex('stoneCol', (c, W, H) => { plaster(c, W, H, '#ddd3bf'); c.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < W; x += 21) c.fillRect(x, 0, 4, H); }), rough: 0.8, shadow: true });
    MAT.heli = pbr('heli', { tex: canvasTex('heli', 512, 512, (c, W) => { c.fillStyle = '#3a3d40'; c.fillRect(0, 0, W, W); c.strokeStyle = '#f0f0ea'; c.lineWidth = 16; c.beginPath(); c.arc(W / 2, W / 2, W * 0.4, 0, 7); c.stroke(); c.fillStyle = '#f0f0ea'; c.font = '900 260px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', W / 2, W / 2 + 10); }), rough: 0.8 });
    MAT.acUnit = pbr('acUnit', { color: '#b8bcc0', rough: 0.5, metal: 0.4, shadow: true });
    MAT.lampOut = glowMat('lampOut', null, '#ffd48a');
    MAT.pharmShelf = pbr('pharmShelf', { tex: productsTex('pharmShelf', 'pharma'), rough: 0.7, emi: 0.12 });
    MAT.drawers = pbr('drawers', { tex: drawersTex('drawers'), rough: 0.5, emi: 0.1 });
    MAT.pGreen = pbr('pGreen', { color: '#2e7d32', rough: 0.5, emi: 0.05 });
    MAT.carpet = pbr('carpet', { tex: carpetTex('carpet'), rough: 0.95, emi: 0.04 });
    MAT.pot = pbr('pot', { color: '#2b2622', rough: 0.6 });
    MAT.leaf = pbr('leaf', { color: '#2f5f2a', rough: 0.8 });
    // la station-service : béton du parvis (joints de dalle, taches d'huile), auvent, pompes, couleurs de la marque
    MAT.forecourt = pbr('forecourt', { tex: canvasTex('forecourt', 512, 512, (c, W, H) => {
      c.fillStyle = '#a9abab'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#9a9c9c', '#b9bbbb', '#8f9191'], 5000, 1, 3);
      for (let i = 0; i < 5; i++) {
        const x = rnd() * W, y = rnd() * H, r = 14 + rnd() * 40, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(40,38,36,.26)'); g.addColorStop(1, 'rgba(40,38,36,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      c.fillStyle = 'rgba(60,60,60,.55)'; c.fillRect(0, 0, W, 3); c.fillRect(0, 0, 3, H);
    }), rough: 0.85 });
    MAT.paint = pbr('paint', { color: '#f2f2ee', rough: 0.6, emi: 0.05 });
    MAT.canopy = pbr('canopy', { color: '#f3f4f5', rough: 0.45, metal: 0.15, shadow: true });
    MAT.island = pbr('island', { color: '#cfcfca', rough: 0.8 });
    MAT.pumpBody = pbr('pumpBody', { color: '#eceff1', rough: 0.35, metal: 0.2, shadow: true });
    MAT.brand = pbr('brand', { color: '#e65100', rough: 0.45, emi: 0.12 });
    MAT.totem = pbr('totem', { color: '#26292c', rough: 0.5, metal: 0.3, shadow: true });
    MAT.yellow = pbr('yellow', { color: '#f2c200', rough: 0.5 });
    MAT.hose = pbr('hose', { color: '#121314', rough: 0.6 });
    MAT.nozGreen = pbr('nozGreen', { color: '#2e7d32', rough: 0.45 });
    MAT.nozYellow = pbr('nozYellow', { color: '#f9a825', rough: 0.45 });
    for (const k of ['forecourt', 'paint', 'canopy', 'island', 'pumpBody', 'brand', 'totem', 'yellow', 'hose', 'nozGreen', 'nozYellow']) MAT[k].ecExt = true;
    // l'atelier : sol époxy, pont élévateur bleu, acier, servantes rouges, pneus, cabine de peinture, rayures de sécurité
    MAT.epoxy = pbr('epoxy', { tex: canvasTex('epoxy', 512, 512, (c, W, H) => {
      c.fillStyle = '#70757a'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#676c70', '#7c8186', '#5f6468', '#8b9095'], 6000, 1, 2);
      for (let i = 0; i < 5; i++) {
        const x = rnd() * W, y = rnd() * H, r = 18 + rnd() * 46, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(28,28,28,.22)'); g.addColorStop(1, 'rgba(28,28,28,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    }), rough: 0.32 });
    MAT.lift = pbr('lift', { color: '#1565c0', rough: 0.35, metal: 0.4 });
    MAT.steel = pbr('steel', { color: '#9aa1a6', rough: 0.35, metal: 0.75 });
    MAT.toolRed = pbr('toolRed', { color: '#c62828', rough: 0.3, metal: 0.25 });
    MAT.tire = pbr('tire', { color: '#141414', rough: 0.92 });
    MAT.booth = pbr('booth', { color: '#e9ecee', rough: 0.5, emi: 0.08 });
    MAT.grate = pbr('grate', { tex: canvasTex('grate', 128, 128, (c, W, H) => { c.fillStyle = '#2a2d30'; c.fillRect(0, 0, W, H); c.fillStyle = '#4a4f54'; for (let i = 0; i < W; i += 16) { c.fillRect(i, 0, 4, H); c.fillRect(0, i, W, 4); } }), rough: 0.6, metal: 0.4 });
    MAT.hazard = pbr('hazard', { tex: canvasTex('hazard', 128, 128, (c, W, H) => {
      c.fillStyle = '#f2c200'; c.fillRect(0, 0, W, H); c.fillStyle = '#151515';
      for (let k = -3; k < 3; k++) { c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64 + 32, 0); c.lineTo(k * 64 + 160, H); c.lineTo(k * 64 + 128, H); c.closePath(); c.fill(); }
    }), rough: 0.55 });
    for (const k of ['steel', 'hazard']) MAT[k].ecExt = true;
    STY = {};
    for (const s of ['brick', 'stone', 'plaster', 'white', 'dark', 'glass']) STY[s] = { plain: plainMat('plain_' + s, s), facade: facade('fac_' + s, s) };
    for (const s in STY) STY[s].plain.ecExt = STY[s].facade.ecExt = true;
    for (const k of ['glass', 'frame', 'trim', 'roof', 'pave', 'acUnit', 'lampOut', 'atm', 'inWall', 'inWarm', 'inDark', 'inWhite', 'inBank', 'tile', 'checker', 'woodFloor', 'concrete', 'lino', 'marble', 'ceil', 'stoneStep', 'stoneCol', 'heli']) MAT[k].ecExt = true;
    for (const k of ['inWall', 'inWarm', 'inDark', 'inWhite', 'inBank', 'tile', 'checker', 'woodFloor', 'concrete', 'lino', 'marble', 'ceil']) MAT[k].ecIndoor = true;
    // dedans, le ciel n'éclaire qu'à moitié (pas de reflets de plein ciel sur le marbre et le carrelage)
    for (const k in MAT) { const m = MAT[k]; if (m && 'environmentIntensity' in m && (!m.ecExt || m.ecIndoor) && m.metallic < 0.5) m.environmentIntensity = 0.45; }
    STY.glass.bay = 3; STY.white.bay = 3;
    // l'atlas des enseignes et des écrans
    atlasInit();
    ATM_UV = atlas(256, 192, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d47a1'); g.addColorStop(1, '#1976d2'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 30px system-ui'; c.fillText('BIENVENUE', w / 2, 60); c.font = '600 20px system-ui'; c.fillText('Insérez votre carte', w / 2, 104); c.fillStyle = '#ffcf5c'; c.fillRect(w / 2 - 40, 130, 80, 30); });
    ATM_SIGN = signTex('DISTRIBUTEUR · 24h/24', '#0d47a1', '#ffffff', { w: 512, h: 124 });
    MENU_UV = boardTex('MENU', [['Expresso', '3 $'], ['Cappuccino', '5 $'], ['Latte glacé', '6 $'], ['Thé à la menthe', '4 $'], ['Croissant', '3 $'], ['Muffin', '4 $'], ['Sandwich club', '9 $'], ['Bagel saumon', '11 $']], '#1e2422', '#f4efe2', 640, 360);
    OPEN_UV = signTex('OUVERT 24h/24', '#c62828', '#ffffff', { w: 512, h: 128 });
    RMENU_UV = boardTex('MENU DU JOUR · 24 $', [['Entrée', 'Œuf mayonnaise'], ['Plat', 'Blanquette de veau'], ['Dessert', 'Crème brûlée'], ['Steak frites', '19 $'], ['Poisson du jour', '21 $'], ['Salade niçoise', '14 $'], ['Croque-monsieur', '11 $'], ['Soupe à l’oignon', '9 $']], '#1f2421', '#f4efe2', 640, 460);
    BMENU_UV = boardTex('NOS PRIX', [['Baguette tradition', '2 $'], ['Croissant', '2 $'], ['Pain au chocolat', '2 $'], ['Éclair au chocolat', '4 $'], ['Jambon-beurre', '5 $'], ['Quiche lorraine', '5 $'], ['Tarte aux fraises', '4 $'], ['Formule midi', '9 $']], '#3e2415', '#ffe9c4', 640, 400);
    GUNPOSTER_UV = boardTex('ARMES · MUNITIONS', [['Pistolets', 'dès 550 $'], ['Fusils d’assaut', 'dès 3 800 $'], ['Fusils à pompe', 'dès 1 600 $'], ['Gilet pare-balles', '1 200 $'], ['Casque', '450 $'], ['Silencieux', '750 $']], '#17191b', '#ff9800', 512, 256);
    RECEPT_UV = signTex('ACCUEIL · URGENCES', '#ffffff', '#c62828', { w: 768, h: 192 });
    URG_UV = signTex('URGENCES', '#c62828', '#ffffff', { w: 768, h: 104 });
    CROSS_UV = atlas(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d32f2f'; c.fillRect(w * 0.36, h * 0.1, w * 0.28, h * 0.8); c.fillRect(w * 0.1, h * 0.36, w * 0.8, h * 0.28); });
    VAULT_UV = signTex('SALLE DES COFFRES', '#263238', '#ffcf5c', { w: 768, h: 134 });
    GUICHET_UV = signTex('GUICHETS', '#1a237e', '#ffffff', { w: 640, h: 124 });
    // la croix verte des pharmacies (lumineuse), les panneaux de la pharmacie et de l'hôtel
    PCROSS_UV = atlas(256, 256, (c, w, h) => {
      c.fillStyle = '#0b1a0e'; c.fillRect(0, 0, w, h);
      const cross = (k, col) => { c.fillStyle = col; c.fillRect(w * (0.35 - k), h * (0.08 - k), w * (0.3 + 2 * k), h * (0.84 + 2 * k)); c.fillRect(w * (0.08 - k), h * (0.35 - k), w * (0.84 + 2 * k), h * (0.3 + 2 * k)); };
      cross(0.025, '#a5f2b0'); cross(0, '#22c55e');
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(w * 0.37, h * 0.1, w * 0.05, h * 0.8);
    });
    PBOARD_UV = signTex('CONSEILS · ORDONNANCES', '#ffffff', '#1b5e20', { w: 768, h: 132 });
    HOTEL_UV = signTex('HÔTEL', '#17140f', '#e8c46a', { w: 512, h: 66, family: 'Georgia, serif' });
    RECEPT2_UV = signTex('RÉCEPTION', '#17140f', '#e8c46a', { w: 640, h: 113, family: 'Georgia, serif' });
    // la marque ÉNERGIA : bandeau de l'auvent (face et côtés), totem des prix, écrans des pompes
    const band = (c, w, h, side) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e65100'; c.fillRect(0, h * 0.74, w, h * 0.26);
      c.fillStyle = '#c62828'; c.fillRect(0, h * 0.7, w, h * 0.04);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#e65100'; fit(c, 'ÉNERGIA', w * 0.5, Math.round(h * 0.56), 900); c.fillText('ÉNERGIA', w / 2, h * 0.37);
      if (side) return;
      c.fillStyle = '#37474f';
      fit(c, 'CARBURANTS', w * 0.2, Math.round(h * 0.3), 800); c.fillText('CARBURANTS', w * 0.14, h * 0.37);
      fit(c, 'BOUTIQUE 24h/24', w * 0.2, Math.round(h * 0.3), 800); c.fillText('BOUTIQUE 24h/24', w * 0.86, h * 0.37);
    };
    FASCIA_UV = atlas(2048, 88, (c, w, h) => band(c, w, h, false));
    FASCIA2_UV = atlas(1024, 76, (c, w, h) => band(c, w, h, true));
    const P3 = [['SP95', FUELS.sp95.price], ['SP98', FUELS.sp98.price], ['GAZOLE', FUELS.gazole.price]];
    TOTEM_UV = atlas(240, 680, (c, w, h) => {
      c.fillStyle = '#1d2023'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e65100'; c.fillRect(0, 0, w, h * 0.27);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      fit(c, 'ÉNERGIA', w * 0.86, 58, 900); c.fillText('ÉNERGIA', w / 2, h * 0.11);
      fit(c, 'CARBURANTS · BOUTIQUE', w * 0.88, 19, 700); c.fillText('CARBURANTS · BOUTIQUE', w / 2, h * 0.21);
      P3.forEach(([n, pr], i) => {
        const y = h * (0.37 + i * 0.17), t = num(pr);
        c.fillStyle = '#0b0c0d'; c.fillRect(w * 0.06, y - h * 0.065, w * 0.88, h * 0.13);
        c.fillStyle = i === 2 ? '#f9a825' : '#43a047'; c.fillRect(w * 0.06, y - h * 0.065, w * 0.05, h * 0.13);
        c.fillStyle = '#ffffff'; c.textAlign = 'left'; fit(c, n, w * 0.32, 26, 800); c.fillText(n, w * 0.15, y);
        c.fillStyle = '#ffb300'; c.textAlign = 'right'; fit(c, t, w * 0.46, 50, 900, 'ui-monospace, Menlo, monospace'); c.fillText(t, w * 0.9, y);
      });
      c.fillStyle = '#cfd8dc'; c.textAlign = 'center'; fit(c, '24h/24 · CB', w * 0.8, 24, 700); c.fillText('24h/24 · CB', w / 2, h * 0.92);
    });
    PUMP_UV = [1, 2, 3, 4].map(k => atlas(256, 180, (c, w, h) => {
      c.fillStyle = '#202326'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e65100'; c.fillRect(0, 0, w, h * 0.24);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, 'POMPE ' + k, w * 0.8, 30, 900); c.fillText('POMPE ' + k, w / 2, h * 0.12);
      P3.forEach(([n, pr], i) => {
        const y = h * (0.4 + i * 0.2), t = num(pr) + ' $/L';
        c.fillStyle = i === 2 ? '#f9a825' : '#43a047'; c.fillRect(w * 0.06, y - 11, 14, 22);
        c.fillStyle = '#e0e0e0'; c.textAlign = 'left'; fit(c, n, w * 0.38, 21, 700); c.fillText(n, w * 0.14, y);
        c.fillStyle = '#7fff8e'; c.textAlign = 'right'; fit(c, t, w * 0.44, 22, 800, 'ui-monospace, Menlo, monospace'); c.fillText(t, w * 0.95, y);
      });
    }));
    TARIF_UV = boardTex('TARIFS · LA NUIT', [['Chambre', '139 $'], ['Suite', '690 $'], ['Petit-déjeuner', '24 $'], ['Départ', 'avant 11 h']], '#17140f', '#e8c46a', 400, 200);
    // l'atelier : la cabine, le panneau à outils, les tarifs
    BOOTH_UV = signTex('CABINE DE PEINTURE', '#e9ecee', '#c62828', { w: 640, h: 64 });
    TOOLS_UV = atlas(512, 128, (c, w, h) => {
      c.fillStyle = '#5b6167'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#3f4448'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) c.fillRect(x, y, 3, 3);
      c.strokeStyle = '#d7dbde'; c.fillStyle = '#d7dbde'; c.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        const x = 26 + i * 44, k = i % 4;
        if (k === 0) { c.lineWidth = 7; c.beginPath(); c.moveTo(x, 22); c.lineTo(x, 100); c.stroke(); c.beginPath(); c.arc(x, 18, 9, 0, Math.PI * 2); c.stroke(); }
        else if (k === 1) { c.lineWidth = 6; c.beginPath(); c.moveTo(x, 30); c.lineTo(x, 106); c.stroke(); c.fillStyle = '#c62828'; c.fillRect(x - 13, 16, 26, 16); c.fillStyle = '#d7dbde'; }
        else if (k === 2) { c.lineWidth = 5; c.beginPath(); c.moveTo(x - 8, 20); c.lineTo(x + 8, 104); c.moveTo(x + 8, 20); c.lineTo(x - 8, 104); c.stroke(); }
        else { c.fillStyle = '#ffb300'; c.fillRect(x - 6, 20, 12, 46); c.fillStyle = '#d7dbde'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 66); c.lineTo(x, 106); c.stroke(); }
      }
    });
    TUNEBOARD_UV = boardTex('TARIFS ATELIER', [['Peinture métallisée', 'dès 450 $'], ['Moteur niveau 1 · 2 · 3', 'dès 1 000 $'], ['Freins sport · course', 'dès 600 $'], ['Pneus sport · semi-slicks', 'dès 400 $'], ['Boîte rapide', 'dès 1 250 $'], ['Réparation', 'selon les dégâts']], '#15181b', '#ff7043', 420, 260);
    // l'appartement : parquet de chêne clair, murs blanc cassé, tissus, linge, laque, faïence, miroir, tapis
    MAT.parquet = pbr('parquet', { tex: woodTex('parquet', '#b48a5c'), rough: 0.5, emi: 0.06 });
    MAT.inHome = pbr('inHome', { tex: tex('inHome', (c, W, H) => plaster(c, W, H, '#ece7de')), rough: 0.85, emi: 0.1 });
    MAT.fabric = pbr('fabric', { tex: tex('fabric', (c, W, H) => { c.fillStyle = '#5d6b78'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#53606c', '#6a7886', '#4b5763'], 4000, 1, 2); }), rough: 0.95 });
    MAT.cushion = pbr('cushion', { color: '#c9b79c', rough: 0.95 });
    MAT.linen = pbr('linen', { color: '#f3f1ec', rough: 0.9, emi: 0.06 });
    MAT.duvet = pbr('duvet', { tex: tex('duvet', (c, W, H) => { c.fillStyle = '#dfe6ec'; c.fillRect(0, 0, W, H); c.fillStyle = '#c5d0da'; for (let y = 0; y < H; y += 32) c.fillRect(0, y, W, 3); }), rough: 0.9, emi: 0.05 });
    MAT.throwRed = pbr('throwRed', { color: '#b5563a', rough: 0.95 });
    MAT.lacquer = pbr('lacquer', { color: '#f4f3ef', rough: 0.25, emi: 0.06 });
    MAT.tileWall = pbr('tileWall', { tex: tiles('tileWall', '#e9eef0', null, 8, '#c4ccd0'), rough: 0.2, emi: 0.06 });
    // le miroir : un métal poli refléterait le ciel (la carte d'environnement est celle du dehors) ; on peint
    // plutôt un vrai reflet de salle de bains : verre argenté, le mur clair et le carrelage, deux reflets en biais
    MAT.mirror = pbr('mirror', { tex: canvasTex('mirror', 256, 256, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e4ebef'); g.addColorStop(0.55, '#cdd7dd'); g.addColorStop(1, '#bcc6cc');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(236,228,216,0.6)'; c.fillRect(0, H * 0.64, W, H * 0.36);
      c.strokeStyle = 'rgba(150,160,168,0.35)'; c.lineWidth = 2;
      for (let x = 0; x <= W; x += W / 6) { c.beginPath(); c.moveTo(x, H * 0.64); c.lineTo(x, H); c.stroke(); }
      for (let y = H * 0.64; y <= H; y += H / 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.save(); c.globalAlpha = 0.32; c.fillStyle = '#ffffff'; c.translate(W * 0.28, 0); c.rotate(0.45);
      c.fillRect(0, -H, W * 0.13, H * 3); c.translate(W * 0.21, 0); c.fillRect(0, -H, W * 0.05, H * 3); c.restore();
    }), rough: 0.1, metal: 0 });
    MAT.safe = pbr('safe', { color: '#3c4248', rough: 0.45, metal: 0.6 });
    MAT.towel = pbr('towel', { color: '#3e8e8a', rough: 0.95 });
    MAT.coir = pbr('coir', { tex: tex('coir', (c, W, H) => { c.fillStyle = '#9c7a4f'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#7d6040', '#b8956a'], 5000, 1, 2); }), rough: 1 });
    MAT.rug = pbr('rug', { tex: canvasTex('rug', 512, 512, (c, W, H) => {
      c.fillStyle = '#d9cbb4'; c.fillRect(0, 0, W, H);
      speckle(c, W, H, ['#cfc0a8', '#e2d6c2'], 6000, 1, 2);
      c.strokeStyle = '#7b5e45'; c.lineWidth = 14; c.strokeRect(26, 26, W - 52, H - 52);
      c.lineWidth = 4; c.strokeRect(54, 54, W - 108, H - 108);
      c.fillStyle = 'rgba(123,94,69,0.5)';
      for (let i = 0; i < 6; i++) c.fillRect(110 + i * 58, 110, 18, H - 220);
    }), rough: 0.98, emi: 0.04 });
    MAT.books = pbr('books', { tex: canvasTex('books', 512, 256, (c, W, H) => {
      c.fillStyle = '#3e2516'; c.fillRect(0, 0, W, H);
      const cols = ['#8e2b2b', '#1f4e79', '#2e6b3a', '#c9a24a', '#5b3a6e', '#d8d2c4', '#2b2f33', '#a0522d', '#3d6f8e'];
      for (let row = 0; row < 4; row++) {
        const yb = (row + 1) * 64 - 6;
        c.fillStyle = '#5d3a22'; c.fillRect(0, yb, W, 6);
        let x = 4;
        while (x < W - 10) {
          if (rnd() < 0.08) { x += 18 + rnd() * 30; continue; }
          const bw = 7 + Math.floor(rnd() * 12), bh = 34 + Math.floor(rnd() * 22);
          c.fillStyle = cols[Math.floor(rnd() * cols.length)]; c.fillRect(x, yb - bh, bw, bh);
          c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + 1, yb - bh + 6, bw - 2, 2);
          x += bw + 1;
        }
      }
    }), rough: 0.8 });
    MAT.art = pbr('art', { tex: canvasTex('art', 256, 160, (c, W, H) => {
      c.fillStyle = '#f2ede3'; c.fillRect(0, 0, W, H);
      const blob = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      blob(W * 0.3, H * 0.55, 46, '#d98c5f'); blob(W * 0.62, H * 0.42, 38, '#2f6f73'); blob(W * 0.8, H * 0.68, 22, '#e8c46a');
      c.strokeStyle = '#1d1d1d'; c.lineWidth = 3; c.beginPath(); c.moveTo(W * 0.1, H * 0.8); c.bezierCurveTo(W * 0.4, H * 0.2, W * 0.6, H * 0.9, W * 0.92, H * 0.25); c.stroke();
    }), rough: 0.7 });
    MAT.asphalt = pbr('asphalt', { tex: tex('asphalt', (c, W, H) => { c.fillStyle = '#4a4c4e'; c.fillRect(0, 0, W, H); speckle(c, W, H, ['#3c3e40', '#5a5c5e', '#6a6c6a'], 5000, 1, 2.5); }), rough: 0.95 });
    MAT.balcony = pbr('balcony', { color: '#e9e6df', rough: 0.8 });
    MAT.asphalt.ecExt = MAT.balcony.ecExt = true;
    // l'interphone, le numéro, le hall B, les boîtes aux lettres, le panneau du parking, la télé, l'écran du bureau
    HOME_UV.num = signTex('12', '#1f3d36', '#f4efe2', { w: 120, h: 90, family: 'Georgia, serif' });
    HOME_UV.hallB = signTex('HALL B · ÉTAGES 1 À 4', '#1f3d36', '#f4efe2', { w: 640, h: 80 });
    HOME_UV.intercom = atlas(96, 160, (c, w, h) => {
      c.fillStyle = '#c9ced3'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1b1e21'; c.fillRect(14, 12, w - 28, 34);
      c.fillStyle = '#3b82c4'; c.beginPath(); c.arc(w / 2, 29, 8, 0, 7); c.fill();
      c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
      ['LOFT', 'B1', 'B2', 'B3', 'B4'].forEach((t, i) => {
        c.fillStyle = '#eef1f3'; c.fillRect(12, 56 + i * 20, w - 24, 16);
        c.fillStyle = '#24292e'; c.fillText(t, 17, 64 + i * 20);
        c.fillStyle = '#5c6670'; c.fillRect(w - 26, 59 + i * 20, 10, 10);
      });
    });
    HOME_UV.mail = atlas(192, 128, (c, w, h) => {
      c.fillStyle = '#8d949b'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const x = 6 + i * 62, y = 6 + j * 61;
        c.fillStyle = '#b9c0c6'; c.fillRect(x, y, 56, 55);
        c.fillStyle = '#2b2f33'; c.fillRect(x + 8, y + 10, 40, 5);
        c.fillStyle = '#f4f1e8'; c.fillRect(x + 12, y + 28, 32, 12);
        c.fillStyle = '#545b62'; c.fillRect(x + 44, y + 44, 6, 6);
      }
    });
    HOME_UV.park = atlas(200, 200, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1565c0'; c.fillRect(8, 8, w - 16, h * 0.56);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 92px system-ui, sans-serif'; c.fillText('P', w / 2, 8 + h * 0.28);
      c.fillStyle = '#1b1e21'; c.font = '800 26px system-ui, sans-serif'; c.fillText('PRIVÉ', w / 2, h * 0.72);
      c.font = '600 15px system-ui, sans-serif'; c.fillText('Résidence Les Palmiers', w / 2, h * 0.87);
    });
    HOME_UV.tv = atlas(384, 216, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b2f5e'); g.addColorStop(1, '#1c5aa6');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.07)'; for (let i = 0; i < 8; i++) c.fillRect(i * 52, 0, 24, h * 0.7);
      c.fillStyle = '#2b2522'; c.beginPath(); c.ellipse(w * 0.3, h * 0.86, 60, 76, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#e0b48f'; c.beginPath(); c.arc(w * 0.3, h * 0.38, 25, 0, 7); c.fill();
      c.fillStyle = '#3b2416'; c.beginPath(); c.arc(w * 0.3, h * 0.33, 27, Math.PI, 0); c.fill();
      c.fillStyle = '#ffffff'; c.fillRect(w * 0.55, h * 0.16, w * 0.38, h * 0.38);
      c.fillStyle = '#4fc3f7'; c.fillRect(w * 0.57, h * 0.2, w * 0.34, h * 0.3);
      c.fillStyle = '#ffd54f'; c.beginPath(); c.arc(w * 0.66, h * 0.3, 12, 0, 7); c.fill();
      c.fillStyle = '#c62828'; c.fillRect(0, h * 0.72, w, h * 0.13);
      c.fillStyle = '#ffffff'; c.font = '800 19px system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillText('INFO · la ville en direct', 10, h * 0.785);
      c.fillStyle = '#10161d'; c.fillRect(0, h * 0.85, w, h * 0.15);
      c.fillStyle = '#ffd54f'; c.font = '700 14px system-ui, sans-serif'; c.fillText('VILLE-INFO  ·  Météo  ·  Trafic  ·  Sports  ·  Bourse', 8, h * 0.925);
    });
    HOME_UV.pc = atlas(320, 192, (c, w, h) => {
      c.fillStyle = '#0f3a52'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e8edf1'; c.fillRect(14, 14, w * 0.62, h * 0.72);
      c.fillStyle = '#1565c0'; c.fillRect(14, 14, w * 0.62, 18);
      c.fillStyle = '#ffffff'; c.font = '700 11px system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillText('Ta banque · comptes', 20, 23);
      c.font = '600 12px system-ui, sans-serif';
      ['Compte courant', 'Épargne', 'Loyer', 'Courses'].forEach((t, i) => {
        c.fillStyle = '#263238'; c.fillText(t, 22, 50 + i * 22);
        c.fillStyle = i === 2 ? '#c62828' : '#2e7d32'; c.fillRect(w * 0.48, 44 + i * 22, 40, 10);
      });
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(w * 0.7, 14, w * 0.26, h * 0.45);
      c.fillStyle = '#43a047'; c.beginPath(); c.moveTo(w * 0.72, h * 0.4); c.lineTo(w * 0.78, h * 0.3); c.lineTo(w * 0.84, h * 0.34); c.lineTo(w * 0.94, h * 0.16); c.lineTo(w * 0.94, h * 0.4); c.fill();
      c.fillStyle = '#0b2533'; c.fillRect(0, h - 18, w, 18);
      ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc', '#26c6da'].forEach((col, i) => { c.fillStyle = col; c.fillRect(10 + i * 22, h - 14, 12, 10); });
    });
  }

  /* ------------------------------------------------ la vie de tous les jours : manger et dormir ---------------- */
  // Comme en vrai : la faim 🍔 et la forme ⚡ baissent au fil des heures de jeu (une journée de jeu dure 48 minutes).
  // Le ventre se vide en vingt heures, la forme en dix-huit ; en dormant, on a deux fois moins faim.
  // Manger (café, diner, épicerie, station-service, distributeur, ton frigo, l'hôtel) remplit 🍔 ; le café, les
  // boissons énergisantes, une sieste ou une nuit remplissent ⚡. Rien de brutal : le ventre vide fait baisser la
  // santé jusqu'à 40 (et elle ne remonte plus) ; à bout de forces, les paupières tombent un instant de temps en temps.
  const NEED = { lastC: null, cap: 100, hungry: false, starving: false, tired: false, sleepy: false, blinkT: 6, blinks: 0, el: null, eyes: null, eyesT: 0, shown: '', err: 0 };
  const NEED_RATE = { food: 5, energy: 5.5, sleepFood: 2.5 };          // points perdus par heure de jeu
  const omegaClock = () => { try { const O = window.__fwOmega, c = O && O.state && O.state.clock; return typeof c === 'number' && isFinite(c) ? c : null; } catch (e) { return null; } };
  // ce qu'un plat ou une boisson apporte : « · 🍔 +35 · ⚡ +15 »
  const needsTxt = it => (it.f ? ' · 🍔 +' + it.f : '') + (it.e ? ' · ⚡ +' + it.e : '');
  const needsNote = () => '🍔 Rassasié : ' + Math.round(S.needs.food) + ' % · ⚡ Forme : ' + Math.round(S.needs.energy) + ' %';
  function feed(f, e) {
    const N = S.needs;
    if (f) N.food = clamp(N.food + f, 0, 100);
    if (e) N.energy = clamp(N.energy + e, 0, 100);
    if (f || e) { dirty = true; needsHud(); }
  }
  // du temps passé d'un coup (une nuit, une sieste, un film, un stage) : compté ici, pas comme un saut d'horloge
  // how : '' éveillé, 'nap' endormi, 'night' une vraie nuit (la forme revient à 100 %) ; e : la forme gagnée en plus
  function needsPass(h, how, e) {
    const N = S.needs;
    N.food = Math.max(0, N.food - (how ? NEED_RATE.sleepFood : NEED_RATE.food) * Math.max(0, h));
    N.energy = how === 'night' ? 100 : clamp(N.energy - (how ? 0 : NEED_RATE.energy * Math.max(0, h)) + (e || 0), 0, 100);
    NEED.lastC = omegaClock();
    dirty = true; needsHud();
  }
  function needsHud() {
    if (!NEED.el) {
      const hud = document.getElementById('hud'); if (!hud) return;
      const el = NEED.el = document.createElement('div'); el.id = 'eco-needs';
      el.innerHTML = '<div class="f"><span>🍔</span><i><b></b></i></div><div class="e"><span>⚡</span><i><b></b></i></div>';
      hud.appendChild(el);
    }
    const N = S.needs, f = Math.round(N.food), e = Math.round(N.energy), k = f + '/' + e;
    if (k === NEED.shown) return;
    NEED.shown = k;
    const fr = NEED.el.children[0], er = NEED.el.children[1];
    fr.querySelector('b').style.width = f + '%'; fr.classList.toggle('low', f <= 25); fr.setAttribute('aria-label', 'Rassasié : ' + f + ' %');
    er.querySelector('b').style.width = e + '%'; er.classList.toggle('low', e <= 25); er.setAttribute('aria-label', 'Forme : ' + e + ' %');
    NEED.el.dataset.f = f; NEED.el.dataset.e = e;
  }
  function eyesBlink() {
    let el = NEED.eyes;
    if (!el) { el = NEED.eyes = document.createElement('div'); el.id = 'eco-eyes'; el.innerHTML = '<i></i><i></i>'; document.body.appendChild(el); }
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(NEED.eyesT); NEED.eyesT = setTimeout(() => el.classList.remove('on'), 1050);
    NEED.blinks++;
  }
  function needsTick(dt, g) {
    const N = S.needs, c = omegaClock();
    if (c != null) {
      if (NEED.lastC == null) NEED.lastC = c;
      let d = c - NEED.lastC; if (d < 0) d += 24;
      NEED.lastC = c;
      // (plus d'une heure d'un coup : l'horloge a été réglée, ce n'est pas du temps vécu)
      if (d > 0 && d < 1) {
        const k0 = Math.round(N.food) + Math.round(N.energy) * 1000;
        N.food = Math.max(0, N.food - NEED_RATE.food * d); N.energy = Math.max(0, N.energy - NEED_RATE.energy * d);
        if (Math.round(N.food) + Math.round(N.energy) * 1000 !== k0) dirty = true;
      }
    }
    needsHud();
    // les messages : une fois en passant le seuil, de nouveau après avoir mangé ou dormi
    if (N.food <= 25) { if (!NEED.hungry) { NEED.hungry = true; toast('🍔 Tu as faim : mange quelque chose (café, épicerie, station-service, distributeur, ton frigo)'); } } else if (N.food > 32) NEED.hungry = false;
    if (N.food <= 0) { if (!NEED.starving) { NEED.starving = true; setTimeout(() => { if (S.needs.food <= 0) toast('🍔 Le ventre vide, ta santé baisse et ne remonte plus : mange vite quelque chose'); }, 2500); } } else if (N.food >= 5) NEED.starving = false;
    if (N.energy <= 25) { if (!NEED.tired) { NEED.tired = true; toast('⚡ Tu es fatigué : un café, une boisson énergisante, une sieste ou une bonne nuit'); } } else if (N.energy > 32) NEED.tired = false;
    if (N.energy <= 0) { if (!NEED.sleepy) { NEED.sleepy = true; NEED.blinkT = 6; setTimeout(() => { if (S.needs.energy <= 0) toast('😴 Tu tombes de sommeil : va dormir (chez toi ou à l’hôtel), ou bois un café'); }, 1500); } } else if (N.energy >= 5) NEED.sleepy = false;
    // le ventre vide : la santé descend doucement jusqu'à 40 et ne remonte plus (elle revient dès que l'on a mangé)
    const max = (g && g.maxHealth) || 100;
    if (N.food <= 0) NEED.cap = Math.max(40, Math.min(NEED.cap, max, g ? Math.max(g.health, 40) : max) - 0.4 * dt);
    else NEED.cap = Math.min(max, NEED.cap + 4 * dt);
    if (g && g.alive && g.health > NEED.cap) g.health = NEED.cap;
    // à bout de forces : les paupières tombent un instant, toutes les 25 à 45 secondes
    if (N.energy <= 0 && g && g.alive && !sleeping && !PANEL.isOpen) {
      if ((NEED.blinkT -= dt) <= 0) { NEED.blinkT = 25 + Math.random() * 20; eyesBlink(); }
    }
  }

  /* ------------------------------------------------ les menus des lieux ------------------------ */
  function heal(hp, bleed) {
    const g = player(); if (!g) return;
    if (hp) g.health = Math.min(g.maxHealth || 100, (g.health || 0) + hp);
    if (bleed) { g.bleed = 0; }
  }
  const armed = () => { const g = player(); return !!(g && g.weapon && g.weapon.id !== 'fists'); };
  function robItem(b, amount, stars, what) {
    const last = S.till[b.id] || 0, wait = Math.max(0, 360 - (Date.now() - last) / 1000);
    if (wait > 0) return { name: 'Braquer ' + what, desc: 'La caisse est vide : reviens dans ' + Math.ceil(wait / 60) + ' min', off: 'La caisse est vide pour l’instant', priceText: '' };
    if (!armed()) return { name: 'Braquer ' + what, desc: 'Il faut une arme en main', off: 'Prends une arme en main pour braquer', priceText: '' };
    return { name: 'Braquer ' + what, desc: 'Arme en main · la police sera prévenue (' + stars + ' étoile' + (stars > 1 ? 's' : '') + ')', priceText: '≈ ' + money(amount), red: true, act: () => startRob(b, amount, stars) };
  }
  /* ------------------------------------------------ un métier honnête : livreur ----------------- */
  // Au comptoir d'un café ou d'une épicerie : une commande à livrer à une autre adresse, le GPS montre la route.
  // Payé à l'arrivée selon la distance, pourboire si l'on est rapide ; trop tard, le client annule.
  const DELIV = { on: false, from: null, to: null, t: 0, limit: 0, pay: 0, done: 0 };
  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const dist = d => d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m';
  const doorPt = b => L(b, (b.du0 + b.du1) / 2, -Math.min(2, Math.max(0.8, b.P * 0.6)));
  const DELIV_EXTRA = ['Maison', 'Garage', 'Parking', 'Héliport', 'Port'];
  function deliveryOffer(b) {
    if (b.offer && Date.now() - b.offer.at < 90000) return b.offer;
    const f = doorPt(b), list = [];
    for (const q of PLACES) if (q !== b && q.du0 != null) { const p = doorPt(q); list.push({ name: q.name, x: p[0], z: p[1] }); }
    for (const ic of (B.ar && B.ar.icons) || []) if (DELIV_EXTRA.indexOf(ic.name) >= 0) list.push({ name: ic.name, x: ic.x, z: ic.z });
    const ok = list.filter(d => { d.d = Math.hypot(d.x - f[0], d.z - f[1]); return d.d > 120 && d.d < 1100; });
    if (!ok.length) return null;
    const to = ok[Math.floor(Math.random() * ok.length)];
    return (b.offer = { at: Date.now(), to, pay: 5 * Math.round((40 + to.d * 0.75) / 5), limit: Math.round(50 + to.d / 4) });
  }
  // pendant une mission de Marco (fusion/missions.js) : pas de livraison, pas de service de taxi, pas de nuit
  const MIS_BUSY = '🎯 Pas maintenant : tu es en mission (pour l’abandonner : téléphone, appli Missions)';
  const misBusy = () => !!(window.__fwMis && window.__fwMis.active);
  function startDeliv(b, o) {
    if (misBusy()) { toast(MIS_BUSY); return 'close'; }
    Object.assign(DELIV, { on: true, from: b, to: o.to, t: 0, limit: o.limit, pay: o.pay });
    b.offer = null;
    try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: o.to.x, z: o.to.z }); } catch (e) {}
    sound('pay');
    toast('📦 Commande prise : livre-la à ' + o.to.name + ' (le GPS montre la route) · ' + clock(o.limit));
    return 'close';
  }
  function stopDeliv(msg) {
    if (!DELIV.on) return;
    DELIV.on = false; HUD.job(null);
    try { const M = window.__fwMap, w = M && M.waypoint; if (w && Math.hypot(w.x - DELIV.to.x, w.z - DELIV.to.z) < 1) M.setWaypoint(null); } catch (e) {}
    if (msg) toast(msg);
  }
  function delivTick(dt, pos) {
    if (!DELIV.on) return;
    DELIV.t += dt;
    const to = DELIV.to, d = Math.hypot(pos.x - to.x, pos.z - to.z), left = DELIV.limit - DELIV.t;
    if (d < 10) {
      const tip = left > DELIV.limit * 0.4 ? 5 * Math.round(DELIV.pay * 0.25 / 5) : 0;
      stopDeliv(null); DELIV.done++;
      earn(DELIV.pay + tip);
      later(300, '📦 Livré à ' + to.name + ' : +' + money(DELIV.pay) + (tip ? ' · pourboire +' + money(tip) : ''));
      return;
    }
    if (left <= 0) { stopDeliv('⌛ Trop tard : la commande pour ' + to.name + ' est annulée'); sound('no'); return; }
    HUD.job('📦 ' + to.name + ' · ' + dist(d) + ' · ' + clock(left), left < 20);
  }
  function deliveryItem(b) {
    if (DELIV.on) return { name: '📦 Annuler la livraison', desc: 'En cours pour ' + DELIV.to.name, priceText: '', act: () => { stopDeliv('📦 Livraison annulée'); return 'close'; } };
    const o = deliveryOffer(b);
    if (!o) return null;
    return { name: '📦 Travailler : livrer une commande', desc: 'Pour ' + o.to.name + ' (' + dist(o.to.d) + ') · ' + clock(o.limit) + ' · pourboire si tu es rapide', priceText: '+' + money(o.pay), off: TX.on ? '🚕 Finis d’abord ton service de taxi (touche K)' : false, act: () => startDeliv(b, o) };
  }
  function openFood(b) {
    const items = MENUS[b.diner ? 'diner' : b.kind === 'cafe' ? 'cafe' : b.kind === 'bakery' ? 'bakery' : 'grocery'].map(it => ({
      name: it.n, desc: it.d + needsTxt(it), price: it.p,
      act: () => { if (!pay(it.p, it.n)) return true; heal(it.hp, it.bleed); feed(it.f, it.e); toast((b.kind === 'cafe' ? (b.diner ? '🍔 ' : '☕ ') : b.kind === 'bakery' ? '🥐 ' : '🛒 ') + it.n + ' : −' + money(it.p)); return true; },
    }));
    if (b.kind === 'grocery' && S.home.st) items.unshift(fridgeItem(HOME.shop, 'shop'));
    const k = b.kind === 'cafe' || b.kind === 'bakery' ? 350 + Math.round(rnd() * 550) : 600 + Math.round(rnd() * 1200);
    const job = deliveryItem(b);
    if (job) items.push(job);
    items.push(robItem(b, k, 2, 'la caisse'));
    PANEL.open({ title: b.name, sub: b.diner ? 'Diner · burgers, pancakes, café à volonté' : b.kind === 'cafe' ? 'Café · à emporter ou sur place' : b.kind === 'bakery' ? 'Boulangerie · pain cuit sur place, viennoiseries, pâtisseries' : 'Épicerie · ouverte 7j/7', color: KIND[b.kind].color, items, stay: true, note: needsNote() });
  }
  // la brasserie : on choisit son plat, le maître d'hôtel t'installe à une table libre, le serveur l'apporte ;
  // on mange assis (la caméra se pose de l'autre côté de la table), l'heure avance, puis on se lève
  function openResto(b) {
    const g = player();
    const why = !g ? 'Pas maintenant' : g.driving ? 'Descends d’abord du véhicule' : wanted() > 0 ? 'Le maître d’hôtel te regarde de travers : la police te recherche'
      : MEAL.on ? 'Tu es déjà à table' : !(b.mealSeats && b.mealSeats.length) ? 'Complet : plus une table de libre' : '';
    const items = MENUS.resto.map(it => ({
      name: it.n, desc: it.d + needsTxt(it), price: it.p, off: why || false,
      act: () => { if (!pay(it.p, it.n)) return true; setTimeout(() => mealStart(b, it), 80); return 'close'; },
    }));
    PANEL.open({ title: b.name, sub: 'Brasserie · service à table, midi et soir', color: KIND.resto.color, items, note: why ? '⛔ ' + why : 'On te place à une table libre, le serveur apporte ton plat · le repas dure environ 45 minutes · Échap ou F pour te lever' });
  }
  const MEAL = { on: null, SN: null, hooked: false, keys: false, el: null, bar: null, plate: [] };
  function mealHook() {
    const D = window.__kitDbg, kc = D && D.cam;
    if (!kc || MEAL.hooked || typeof kc.update !== 'function') return;
    const orig = kc.update;
    kc.update = function () { if (MEAL.on) return; return orig.apply(this, arguments); };
    MEAL.hooked = true;
  }
  function mealStart(b, it) {
    const g = player();
    if (!g || MEAL.on || g.driving || !g.alive) { if (g && !MEAL.on) { heal(it.hp); feed(it.f, it.e); } return; }
    const s = (b.mealSeats || [])[0];
    if (!s) { heal(it.hp); feed(it.f, it.e); toast('🍽️ ' + it.n + ' : servi au comptoir'); return; }
    const c = L(b, s.u, s.w), t = L(b, s.tu, s.tw), yaw = Math.atan2(t[0] - c[0], t[1] - c[1]);
    if (!MEAL.SN) MEAL.SN = new B.Li('ec_mealSeat', scene);
    MEAL.SN.position.set(c[0], b.F, c[1]); MEAL.SN.rotation.set(0, yaw, 0);
    mealHook();
    try { g.enterCar(MEAL.SN, new V(0, 0, 0), 'SeatedIdle'); } catch (e) { console.warn('fusion eco : à table', e); heal(it.hp); feed(it.f, it.e); return; }
    const D = window.__kitDbg, kc = D && D.cam, cam = (kc && kc.cam) || scene.activeCamera;
    MEAL.on = { b, it, s, c, t, yaw, t0: performance.now(), dur: MEAL.dur || 12000, served: false, fov0: cam ? cam.fov : null };
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    mealUi(true); mealKeys();
    toast('🍽️ Le maître d’hôtel t’installe · le serveur prend ta commande : ' + it.n);
  }
  // l'assiette (et ce qu'il y a dedans) posée devant toi
  const DISH = { 'Menu du jour': '#c9a46a', 'Steak frites, sauce au poivre': '#6b3a22', 'Poisson du jour, légumes de saison': '#efe6d2', 'Blanquette de veau, riz': '#efe3c6',
    'Salade niçoise': '#6fa64a', 'Croque-monsieur, salade verte': '#d9a24a', 'Soupe à l’oignon gratinée': '#b8813f', 'Crème brûlée et café': '#d99a3a' };
  function mealPlate(M) {
    const k = 0.42, x = M.t[0] + (M.c[0] - M.t[0]) * k, z = M.t[1] + (M.c[1] - M.t[1]) * k, y = M.b.F + 0.786;
    const mat = (n, hex) => { const m = new B.ms('ec_' + n, scene); m.diffuseColor = B.Ie.FromHexString(hex); m.specularColor = new B.Ie(0.12, 0.12, 0.12); return m; };
    const plate = B.yi.CreateCylinder('ec_plate', { diameter: 0.28, height: 0.016, tessellation: 24 }, scene);
    plate.material = mat('plateM', '#fbfaf6'); plate.position.set(x, y + 0.008, z);
    const food = B.yi.CreateSphere('ec_food', { diameter: 0.17, segments: 8 }, scene);
    food.material = mat('foodM', DISH[M.it.n] || '#c08040'); food.scaling.y = 0.32; food.position.set(x, y + 0.03, z);
    const glass = B.yi.CreateCylinder('ec_glass', { diameterTop: 0.07, diameterBottom: 0.055, height: 0.12, tessellation: 12 }, scene);
    const gm = mat('glassM', '#cfe3ea'); gm.alpha = 0.35; glass.material = gm;
    const side = [-(M.t[1] - M.c[1]), M.t[0] - M.c[0]], sl = Math.hypot(side[0], side[1]) || 1;
    glass.position.set(x + side[0] / sl * 0.2, y + 0.06, z + side[1] / sl * 0.2);
    MEAL.plate = [plate, food, glass];
  }
  function mealPlateOff() { for (const m of MEAL.plate) { try { if (m.material) m.material.dispose(); m.dispose(); } catch (e) {} } MEAL.plate = []; }
  function mealTick(g) {
    const M = MEAL.on; if (!M) return;
    if (!g || !g.alive || !g.driving) { mealEnd('lost'); return; }
    const el = performance.now() - M.t0;
    if (!M.served && el > 2600) { M.served = true; mealPlate(M); toast('🍽️ Le serveur apporte ton plat · bon appétit !'); }
    // la caméra : de l'autre côté de la table, un peu de biais, qui glisse doucement
    const D = window.__kitDbg, kc = D && D.cam, cam = (kc && kc.cam) || scene.activeCamera;
    if (cam) {
      const dx = M.t[0] - M.c[0], dz = M.t[1] - M.c[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      const a = 0.6 + Math.sin(el / 5200) * 0.12, ca = Math.cos(a), sa = Math.sin(a);
      cam.position.set(M.t[0] + (ux * ca - uz * sa) * 1.55, M.b.F + 1.5, M.t[1] + (uz * ca + ux * sa) * 1.55);
      cam.setTarget(new V((M.c[0] + M.t[0]) / 2, M.b.F + 0.92, (M.c[1] + M.t[1]) / 2));
      cam.fov = 0.9;
    }
    if (MEAL.bar) MEAL.bar.style.width = Math.round(Math.min(1, el / M.dur) * 100) + '%';
    if (el >= M.dur) mealEnd('done');
  }
  function mealEnd(why) {
    const M = MEAL.on; if (!M) return;
    MEAL.on = null;
    const g = player();
    if (why !== 'lost') { heal(M.it.hp); feed(M.it.f, M.it.e); }
    if (why === 'done') passHours(0.75); else if (why === 'early' || why === 'key') passHours(0.35);
    // on se lève à côté de sa chaise
    const s = M.s, du = s.u - s.tu, dw = s.w - s.tw, l = Math.hypot(du, dw) || 1, p = L(M.b, s.u + du / l * 0.8, s.w + dw / l * 0.8), yaw = M.yaw + Math.PI;
    try { if (g && g.driving) g.exitCar(new V(p[0], M.b.F, p[1]), yaw); } catch (e) { console.warn('fusion eco : se lever de table', e); }
    const D = window.__kitDbg, kc = D && D.cam, cam = (kc && kc.cam) || scene.activeCamera;
    try { if (cam && M.fov0) cam.fov = M.fov0; if (kc) { kc.yaw = yaw; kc.pitch = 0.22; } } catch (e) {}
    mealPlateOff(); mealUi(false);
    if (why === 'done' || why === 'early' || why === 'key') toast('🍽️ ' + M.it.n + ' : c’était délicieux · +' + M.it.hp + ' santé' + needsTxt(M.it));
    else if (why === 'travel') toast('🍽️ Tu laisses ton assiette et tu pars');
  }
  function mealUi(on) {
    document.body.classList.toggle('ec-meal', !!on);
    if (!MEAL.el) {
      const st = document.createElement('style');
      st.textContent = '#ec-meal{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:12px;'
        + 'padding:10px 14px;border-radius:14px;background:rgba(16,14,12,.86);color:#f5ead8;font:600 15px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:92vw}'
        + '#ec-meal .t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}#ec-meal .p{width:120px;height:8px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden}'
        + '#ec-meal .p i{display:block;height:100%;width:0;background:#e0b25c}#ec-meal button{font:700 14px system-ui,sans-serif;color:#1d140b;background:#e0b25c;border:0;border-radius:10px;padding:9px 12px;min-height:40px;cursor:pointer}'
        + 'body.ec-meal #touch,body.ec-meal #crosshair,body.ec-meal #hint{display:none!important}';
      document.head.appendChild(st);
      const el = document.createElement('div'); el.id = 'ec-meal'; el.hidden = true;
      el.innerHTML = '<span class="t"></span><span class="p"><i></i></span><button type="button">Se lever <small>Échap</small></button>';
      el.querySelector('button').addEventListener('click', e => { e.preventDefault(); mealEnd('key'); });
      document.body.appendChild(el); MEAL.el = el; MEAL.bar = el.querySelector('.p i');
    }
    MEAL.el.hidden = !on;
    if (on && MEAL.on) { MEAL.el.querySelector('.t').textContent = '🍽️ À table · ' + MEAL.on.it.n; MEAL.bar.style.width = '0%'; }
  }
  function mealKeys() {
    if (MEAL.keys) return; MEAL.keys = true;
    const PASSK = /^(KeyM|KeyO|KeyP|Tab|F\d+|MetaLeft|MetaRight|AltLeft|AltRight|ControlLeft|ControlRight)$/;
    window.addEventListener('keydown', e => {
      if (!MEAL.on || PANEL.isOpen) return;
      const PH = window.__fwPhone; if (PH && PH.isOpen) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (PASSK.test(e.code)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyF')) mealEnd('key');
    }, true);
  }
  function openGuns(b) {
    const g = player(), d = g && g.weapon;
    const items = [
      { name: 'Armes et munitions…', desc: 'Pistolets, fusils, pompes, snipers', priceText: '›', act: () => { setTimeout(() => { try { game().menus.openWheel(true); } catch (e) {} }, 60); return 'close'; } },
      { name: 'Gilet pare-balles', desc: 'Arrête les balles au thorax', price: Math.max(50, Math.round(ARMOUR.vest * (1 - (g ? g.armour.vest : 0) / 100))), act: () => { if (g.armour.vest >= 100) { toast('Ton gilet est déjà neuf'); return true; } if (buyArmour('vest', 'Gilet pare-balles', g.armour.vest)) g.giveArmour('vest'); return true; } },
      { name: 'Casque balistique', desc: 'Protège la tête', price: Math.max(50, Math.round(ARMOUR.helmet * (1 - (g ? g.armour.helmet : 0) / 100))), act: () => { if (g.armour.helmet >= 100) { toast('Ton casque est déjà neuf'); return true; } if (buyArmour('helmet', 'Casque', g.armour.helmet)) g.giveArmour('helmet'); return true; } },
      { name: 'Silencieux', desc: d && d.model && !d.melee ? 'Pour l’arme en main : ' + d.name : 'Prends d’abord une arme à feu en main', price: SUPPRESSOR, off: d && d.model && !d.melee ? false : 'Prends d’abord une arme à feu en main', act: () => { suppressor(g); return 'close'; } },
    ];
    PANEL.open({ title: b.name, sub: 'Armurerie · permis vérifié au comptoir', color: '#4e342e', items, stay: true });
  }
  function openHospital(b) {
    const g = player(); if (!g) return;
    const miss = Math.max(0, (g.maxHealth || 100) - (g.health || 0)), inj = (g.injuries || []).length + (g.broken ? g.broken.size : 0);
    const care = Math.round(450 + miss * 15 + inj * 250 + (g.bleed > 0 ? 150 : 0));
    const items = [
      { name: 'Soins complets', desc: miss < 1 && !inj ? 'Tu es en pleine forme' : 'Santé au maximum, blessures, fractures et brûlures soignées', price: care, off: miss < 1 && !inj ? 'Tu es en pleine forme' : false,
        act: () => { if (!pay(care, 'les soins')) return true; g.health = g.maxHealth || 100; try { g.clearInjuries(); g.clearWounds(); } catch (e) {} toast('🏥 Soigné : −' + money(care)); return 'close'; } },
      { name: 'Consultation rapide', desc: '+30 santé, pansement', price: 180, act: () => { if (!pay(180, 'la consultation')) return true; heal(30, true); toast('🏥 Consultation : −' + money(180)); return true; } },
      { name: 'Trousse de secours', desc: '+50 santé, arrête les saignements', price: 60, act: () => { if (!pay(60, 'la trousse')) return true; heal(50, true); return true; } },
    ];
    PANEL.open({ title: b.name, sub: 'Accueil des urgences · ouvert 24h/24', color: '#c62828', items, stay: true, note: 'Santé : ' + Math.round(g.health) + ' / ' + (g.maxHealth || 100) + (inj ? ' · ' + inj + ' blessure' + (inj > 1 ? 's' : '') : '') });
  }
  // la pharmacie : de quoi se soigner sans passer par l'hôpital (prix d'une vraie pharmacie)
  const PHARMA = [
    { n: 'Paracétamol 1 g', d: '+15 santé (douleur, fièvre)', p: 4, hp: 15 },
    { n: 'Ibuprofène 400 mg', d: '+18 santé (douleur, inflammation)', p: 6, hp: 18 },
    { n: 'Pansements et compresses', d: 'arrête les saignements', p: 9, bleed: true },
    { n: 'Bande et désinfectant', d: 'arrête les saignements, +8 santé', p: 14, hp: 8, bleed: true },
    { n: 'Crème contre les brûlures', d: '+12 santé, soigne les brûlures', p: 16, hp: 12, burn: true },
    { n: 'Vitamines', d: '+6 santé', p: 8, hp: 6 },
    { n: 'Attelle', d: '+10 santé (entorse, fracture en attendant l’hôpital)', p: 35, hp: 10 },
    { n: 'Trousse de secours complète', d: '+45 santé, arrête les saignements', p: 49, hp: 45, bleed: true },
  ];
  function openPharmacy(b) {
    const g = player(); if (!g) return;
    const items = PHARMA.map(it => ({
      name: it.n, desc: it.d, price: it.p,
      act: () => {
        if (!pay(it.p, it.n)) return true;
        heal(it.hp, it.bleed);
        if (it.burn) { try { if (Array.isArray(g.injuries)) g.injuries = g.injuries.filter(x => !/br[uû]l/i.test(typeof x === 'string' ? x : (x && (x.label || x.name || x.kind)) || '')); } catch (e) {} }
        toast('💊 ' + it.n + ' : −' + money(it.p));
        return true;
      },
    }));
    const job = deliveryItem(b);
    if (job) items.push(job);
    items.push(robItem(b, 700 + Math.round(rnd() * 900), 2, 'la caisse'));
    PANEL.open({ title: b.name, sub: 'Pharmacie · conseils et soins sans ordonnance', color: '#2e7d32', items, stay: true, note: 'Santé : ' + Math.round(g.health) + ' / ' + (g.maxHealth || 100) + (g.bleed > 0 ? ' · tu saignes' : '') });
  }
  // l'hôtel : une chambre pour la nuit (on se réveille à 7 h, soigné, la partie est sauvegardée)
  function openHotel(b) {
    const g = player(); if (!g) return;
    const busy = wanted() > 0 ? 'La police te recherche : la réception refuse de te donner une chambre' : JOB.kind ? 'Termine d’abord ce que tu es en train de faire' : DELIV.on ? 'Termine d’abord ta livraison' : false;
    const items = [
      { name: 'Chambre pour la nuit', desc: busy || 'Dormir jusqu’à 7 h · +40 santé · ⚡ 100 % · partie sauvegardée', price: 139, off: busy, act: () => { if (!pay(139, 'la chambre')) return true; sleep(b, false); return 'close'; } },
      { name: 'Suite avec vue', desc: busy || 'Dormir jusqu’à 7 h · santé au maximum · ⚡ 100 % · partie sauvegardée', price: 690, off: busy, act: () => { if (!pay(690, 'la suite')) return true; sleep(b, true); return 'close'; } },
      { name: 'Petit-déjeuner au buffet', desc: '+20 santé · 🍔 +55 · ⚡ +10', price: 24, act: () => { if (!pay(24, 'le petit-déjeuner')) return true; heal(20); feed(55, 10); toast('🥐 Petit-déjeuner : −' + money(24)); return true; } },
      { name: 'Dîner au restaurant de l’hôtel', desc: '+25 santé · 🍔 +60', price: 45, act: () => { if (!pay(45, 'le dîner')) return true; heal(25); feed(60, 0); toast('🍽️ Dîner au restaurant : −' + money(45)); return true; } },
      { name: 'Café au bar du hall', desc: '+5 santé · ⚡ +15', price: 6, act: () => { if (!pay(6, 'le café')) return true; heal(5); feed(0, 15); toast('☕ Café : −' + money(6)); return true; } },
    ];
    items.push(robItem(b, 1800 + Math.round(rnd() * 2200), 2, 'la caisse de la réception'));
    PANEL.open({ title: b.name, sub: 'Réception · hôtel 4 étoiles', color: '#5d4037', items, stay: true, note: 'Il est ' + clockNow() + '. Une nuit à l’hôtel fait passer le temps jusqu’au matin. ' + needsNote() });
  }
  const clockNow = () => { try { const O = window.__fwOmega; return (O && O.state && O.state.time) || ''; } catch (e) { return ''; } };
  let sleeping = false;
  function sleep(b, suite) {
    if (sleeping) return;
    if (misBusy()) { toast(MIS_BUSY); return; }
    sleeping = true;
    let el = document.getElementById('eco-sleep');
    if (!el) { el = document.createElement('div'); el.id = 'eco-sleep'; document.body.appendChild(el); }
    el.textContent = suite === 'home' ? '🛏️ Bonne nuit chez toi…' : suite ? '🛏️ La suite avec vue… bonne nuit' : '🛏️ Bonne nuit…';
    requestAnimationFrame(() => el.classList.add('on'));
    sound('pay');
    setTimeout(() => {
      const c0 = omegaClock();
      try { const O = window.__fwOmega; if (O && O.sleepTo) O.sleepTo(7); } catch (e) {}
      needsPass(c0 == null ? 8 : ((7 - c0) % 24 + 24) % 24, 'night');
      const g = player();
      if (suite) { if (g) { g.health = g.maxHealth || 100; g.bleed = 0; } } else heal(40);
      refill(1800); save();
      el.textContent = '☀️ 07:00';
    }, 1300);
    setTimeout(() => {
      el.classList.remove('on'); sleeping = false;
      toast(suite === 'home' ? '🛏️ Bien dormi chez toi · il est 07:00 · partie sauvegardée' : '🛏️ Bien dormi au ' + b.name + ' · il est 07:00 · partie sauvegardée');
    }, 3200);
  }
  /* ------------------------------------------------ ton appartement : louer, acheter, y vivre ------------------- */
  // le loft de la Résidence Les Palmiers : 110 $ par jour de jeu (prélevés à minuit), dépôt de garantie 220 $,
  // ou 385 000 $ à l'achat ; dormir, manger, se doucher, la télé, le dressing, le coffre-fort et la place de parking
  const HOME = { rent: 110, dep: 220, buy: 385000, back: 0.9, meals: 6, shop: 46, web: 52, max: 12 };
  const HD = { door: null, banner: null, visit: 0, err: 0 };
  const homeB = () => PLACES.find(b => b.kind === 'home');
  function homeChanged() { dirty = true; if (HD.banner) HD.banner.setEnabled(!S.home.st); }
  const homeDay = d => 'le jour ' + (d + 1);
  function homeStatus() {
    const H = S.home;
    if (H.st === 'own') return 'Tu es propriétaire depuis ' + homeDay(H.since);
    if (H.st === 'rent') return 'Locataire depuis ' + homeDay(H.since) + ' · ' + money(HOME.rent) + ' par jour, prélevés à minuit' + (H.unpaid ? ' · ⚠️ ' + H.unpaid + ' loyer' + (H.unpaid > 1 ? 's' : '') + ' impayé' + (H.unpaid > 1 ? 's' : '') : '');
    return 'Le loft est libre : à louer ou à vendre';
  }
  function homeOnly(b, fn) {
    return () => {
      if (!S.home.st) { toast('🏠 Ce loft n’est pas à toi : loue-le ou achète-le à l’interphone, devant la porte'); sound('no'); return; }
      fn(b);
    };
  }
  // l'interphone : l'agence (louer, acheter, visiter), ou ton bail et ton titre de propriété
  function openHome(b) {
    const H = S.home, items = [];
    const no = wanted() > 0 ? 'La police te recherche : l’agence ne signe rien avec toi' : false;
    if (!H.st) {
      items.push({ name: '🔑 Louer le loft', desc: no || money(HOME.rent) + ' par jour, prélevés à minuit sur ton compte · dépôt de garantie ' + money(HOME.dep) + ', rendu à la fin du bail', price: HOME.rent + HOME.dep, off: no, act: () => {
        if (!pay(HOME.rent + HOME.dep, 'le premier loyer et le dépôt')) return true;
        Object.assign(H, { st: 'rent', since: S.permis.day, unpaid: 0, dep: HOME.dep });
        if (!H.fridge) H.fridge = 3;
        homeChanged(); sound('cash');
        toast('🔑 Bail signé : le loft de la ' + b.name + ' est à toi (−' + money(HOME.rent + HOME.dep) + ', dont ' + money(HOME.dep) + ' de dépôt de garantie)');
        return 'close';
      } });
      items.push({ name: '🏡 Acheter le loft', desc: no || '170 m², parking privé · frais de notaire compris · plus jamais de loyer', price: HOME.buy, off: no, act: () => homeBuy(b) });
      items.push({ name: '👀 Visiter', desc: 'La porte s’ouvre pendant une minute et demie', priceText: 'gratuit', act: () => { HD.visit = performance.now() + 90000; toast('👀 Visite libre du loft : la porte est ouverte'); return 'close'; } });
    } else {
      items.push({ name: H.st === 'own' ? '🏡 Ton titre de propriété' : '🔑 Ton bail', desc: homeStatus(), priceText: '', act: () => true });
      if (H.st === 'rent' && H.unpaid > 0) items.push({ name: '💸 Payer les loyers en retard', desc: H.unpaid + ' × ' + money(HOME.rent), price: H.unpaid * HOME.rent, act: () => {
        const p = H.unpaid * HOME.rent;
        if (!pay(p, 'les loyers en retard')) return true;
        H.unpaid = 0; homeChanged(); toast('🏠 Loyers en retard payés : −' + money(p));
        return 'close';
      } });
      if (H.st === 'rent') {
        items.push({ name: '🏡 Acheter le loft', desc: no || 'Ton dépôt de garantie (' + money(H.dep) + ') est déduit du prix', price: HOME.buy - H.dep, off: no, act: () => homeBuy(b) });
        items.push({ name: '📝 Résilier le bail', desc: 'Le dépôt de garantie t’est rendu · le coffre est vidé pour toi', priceText: '›', act: () => { setTimeout(() => homeConfirm(b, 'end'), 30); return 'close'; } });
      } else items.push({ name: '💰 Revendre le loft', desc: 'Au prix du marché : ' + money(HOME.buy * HOME.back) + ' sur ton compte', priceText: '›', act: () => { setTimeout(() => homeConfirm(b, 'sell'), 30); return 'close'; } });
      items.push({ name: '🔐 Ton coffre-fort', desc: money(H.safe) + ' à l’abri · ' + H.fridge + ' repas dans le frigo', priceText: '', act: () => true });
    }
    PANEL.open({ title: '🏠 ' + b.name, sub: 'Agence Palmiers Immobilier · loft de 170 m² au rez-de-chaussée, parking privé', color: KIND.home.color, items, stay: true, note: homeStatus() });
  }
  function homeBuy(b) {
    const H = S.home, dep = H.st === 'rent' ? H.dep : 0, p = HOME.buy - dep;
    if (!pay(p, 'le loft')) return true;
    Object.assign(H, { st: 'own', since: S.permis.day, unpaid: 0, dep: 0 });
    if (!H.fridge) H.fridge = 3;
    homeChanged(); sound('cash');
    toast('🏡 Félicitations, tu es propriétaire du loft de la ' + b.name + ' : −' + money(p) + (dep ? ' (' + money(HOME.buy) + ' moins ton dépôt de garantie)' : ', frais de notaire compris'));
    return 'close';
  }
  function homeConfirm(b, what) {
    const H = S.home, sell = what === 'sell', gain = sell ? Math.round(HOME.buy * HOME.back) : H.dep;
    PANEL.open({
      title: sell ? '💰 Revendre le loft ?' : '📝 Résilier le bail ?', sub: b.name, color: '#c62828', stay: true,
      note: (sell ? 'Tu touches ' + money(gain) + ' sur ton compte.' : 'Ton dépôt de garantie (' + money(gain) + ') t’est rendu.') + (H.safe ? ' Les ' + money(H.safe) + ' du coffre reviennent dans ta poche.' : '') + ' Ensuite, la porte ne s’ouvrira plus pour toi.',
      items: [
        { name: sell ? 'Oui, revendre le loft' : 'Oui, résilier le bail', desc: sell ? 'Vente immédiate à l’agence' : 'Fin du bail aujourd’hui', priceText: '+' + money(gain), act: () => { homeLeave(b, sell ? 'sell' : 'end'); return 'close'; } },
        { name: 'Non, je garde le loft', desc: '', priceText: '‹', act: () => { setTimeout(() => openHome(b), 30); return 'close'; } },
      ],
    });
  }
  // la fin du loft : revendu, bail résilié, ou expulsé (trois loyers impayés : le dépôt couvre la dette)
  function homeLeave(b, why) {
    const H = S.home, safe = Math.round(H.safe), gain = why === 'sell' ? Math.round(HOME.buy * HOME.back) : why === 'end' ? Math.round(H.dep) : 0;
    S.bank += gain; S.cash += safe;
    Object.assign(H, { st: '', unpaid: 0, safe: 0, fridge: 0, dep: 0 });
    changed(gain + safe); homeChanged(); sound(why === 'evict' ? 'no' : 'cash');
    const box = safe ? ' · coffre vidé : +' + money(safe) + ' en liquide' : '';
    toast(why === 'sell' ? '🏡 Loft revendu : +' + money(gain) + ' sur ton compte' + box
      : why === 'end' ? '📝 Bail résilié : dépôt de garantie rendu (+' + money(gain) + ')' + box
        : '🏠 Bail résilié pour loyers impayés : le dépôt de garantie couvre la dette' + box);
  }
  // chaque nuit à minuit : le loyer
  function homeNewDay() {
    const H = S.home; if (H.st !== 'rent') return;
    const b = homeB();
    // (un prélèvement automatique : il sort du compte en banque, pas du liquide que tu as sur toi)
    if (S.bank >= HOME.rent) {
      S.bank -= HOME.rent; changed(-HOME.rent); H.unpaid = 0; dirty = true;
      later(1400, '🏠 Loyer du jour prélevé : −' + money(HOME.rent) + ' (' + b.name + ')');
    } else if (++H.unpaid >= 3) { dirty = true; homeLeave(b, 'evict'); }
    else { dirty = true; later(1400, '🏠 Loyer impayé (' + H.unpaid + ' sur 3) : approvisionne ton compte, sinon le bail sera résilié'); }
  }
  // le temps qui passe (sieste, film, douche) : écran noir, l'heure avance, la santé remonte
  function passHours(h) {
    try {
      const O = window.__fwOmega, st = O && O.state;
      if (O && O.sleepTo && st && typeof st.clock === 'number') { const c1 = (st.clock + h) % 24; O.sleepTo(c1); if (c1 < st.clock) permisNewDay(); RD.clk = c1; }
    } catch (e) {}
  }
  function rest(hours, hp, veilTxt, msg, o) {
    if (sleeping) return;
    sleeping = true;
    let el = document.getElementById('eco-sleep');
    if (!el) { el = document.createElement('div'); el.id = 'eco-sleep'; document.body.appendChild(el); }
    el.textContent = veilTxt;
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => { passHours(hours); needsPass(hours, o && o.sleep ? 'nap' : '', o && o.e); heal(hp); save(); el.textContent = '🕐 ' + clockNow(); }, 1100);
    setTimeout(() => { el.classList.remove('on'); sleeping = false; toast(msg); }, 2600);
  }
  const homeBusy = () => wanted() > 0 ? 'Impossible : la police te recherche' : JOB.kind ? 'Termine d’abord ce que tu es en train de faire' : DELIV.on ? 'Termine d’abord ta livraison' : TX.on ? 'Termine d’abord ton service de taxi' : false;
  function openBed(b) {
    const busy = homeBusy();
    PANEL.open({ title: '🛏️ Ton lit', sub: b.name + ' · ton loft', color: KIND.home.color, stay: true, note: 'Il est ' + clockNow() + '. Chez toi, dormir est gratuit et la partie est sauvegardée. ' + needsNote(), items: [
      { name: 'Dormir jusqu’à 7 h', desc: busy || 'Santé au maximum · ⚡ 100 % · partie sauvegardée', priceText: 'gratuit', off: busy, act: () => { sleep(b, 'home'); return 'close'; } },
      { name: 'Faire une sieste', desc: busy || 'Deux heures · +20 santé · ⚡ +35', priceText: 'gratuit', off: busy, act: () => { rest(2, 20, '😴 Petite sieste…', '😴 Petite sieste de deux heures : +20 santé · ⚡ +35', { sleep: true, e: 35 }); return 'close'; } },
    ] });
  }
  function openTV(b) {
    let news = [];
    try { const P = window.__fwPhone; news = P && P.news ? P.news(3) : []; } catch (e) { news = []; }
    const busy = homeBusy();
    const items = news.map(n => ({ name: n.av + ' ' + (n.ch || n.u), desc: n.text, priceText: n.h || '', act: () => true }));
    items.push({ name: '🎬 Regarder un film', desc: busy || 'Deux heures passent · +10 santé', priceText: '2 h', off: busy, act: () => { rest(2, 10, '🎬 Le film commence…', '🎬 Bon film ! Deux heures ont passé : +10 santé', { e: 6 }); return 'close'; } });
    items.push({ name: '⚽ Regarder le match', desc: busy || 'Une heure et demie · +5 santé', priceText: '1 h 30', off: busy, act: () => { rest(1.5, 5, '⚽ Coup d’envoi…', '⚽ Quel match ! Une heure et demie a passé : +5 santé', { e: 4 }); return 'close'; } });
    PANEL.open({ title: '📺 Ta télé', sub: 'Ville-Info · films · sport', color: '#263238', items, stay: true, note: news.length ? 'Les dernières nouvelles de la ville, sur Ville-Info' : 'Films et sport à la demande' });
  }
  function openFridge(b) {
    const H = S.home, empty = H.fridge ? false : 'Le frigo est vide';
    PANEL.open({ title: '🧊 Ton frigo', sub: H.fridge + ' repas · ' + b.name, color: '#0277bd', stay: true,
      note: (H.fridge ? 'Les courses de l’épicerie remplissent le frigo (6 repas). ' : 'Ton frigo est vide : fais des courses à l’épicerie, ou commande-les sur ton ordinateur. ') + needsNote(),
      items: [
        { name: '🍽️ Manger un repas', desc: empty || '+25 santé · 🍔 +50 · il en restera ' + (H.fridge - 1), priceText: '', off: empty, act: () => {
          if (!H.fridge) return true;
          H.fridge--; dirty = true; heal(25); feed(50, 0);
          toast('🍽️ Un bon repas fait maison : +25 santé · 🍔 +50 (' + H.fridge + ' repas dans le frigo)');
          setTimeout(() => openFridge(b), 30); return 'close';
        } },
        { name: '🥤 Un verre d’eau fraîche', desc: '+2 santé · 🍔 +2 · ⚡ +2', priceText: '', act: () => { heal(2); feed(2, 2); toast('🥤 Un verre d’eau fraîche : +2 santé'); return true; } },
      ] });
  }
  function fridgeItem(price, how) {
    const H = S.home, full = H.fridge >= HOME.max ? 'Ton frigo est plein' : false;
    return { name: how === 'web' ? '🛒 Commander des courses' : '🧊 Courses pour ton frigo', desc: full || HOME.meals + ' repas ' + (how === 'web' ? 'livrés dans ton frigo' : 'à ranger chez toi') + ' · tu en as ' + H.fridge, price, off: full, act: () => {
      if (!pay(price, 'les courses')) return true;
      H.fridge = Math.min(HOME.max, H.fridge + HOME.meals); dirty = true;
      toast((how === 'web' ? '📦 Courses livrées dans ton frigo : −' : '🛒 Courses pour le frigo : −') + money(price) + ' (' + H.fridge + ' repas à la maison)');
      return 'close';
    } };
  }
  function openPC(b) {
    const H = S.home;
    PANEL.open({ title: '💻 Ton ordinateur', sub: 'Banque en ligne · courses · logement', color: '#37474f', stay: true, note: 'Compte : ' + money(S.bank) + ' · liquide : ' + money(S.cash) + ' · coffre : ' + money(H.safe), items: [
      fridgeItem(HOME.web, 'web'),
      { name: '🏠 Ton logement', desc: homeStatus(), priceText: '', act: () => true },
      { name: '🏦 Ta banque', desc: 'Compte : ' + money(S.bank) + ' · liquide sur toi : ' + money(S.cash), priceText: '', act: () => true },
      { name: '🪪 Ton permis', desc: permisText(), priceText: '', act: () => true },
    ] });
  }
  function openSafe(b) {
    const H = S.home, back = () => openSafe(b);
    const items = [
      { name: 'Déposer du liquide', desc: 'De ta poche vers le coffre', priceText: '›', off: S.cash < 1 ? 'Tu n’as pas de liquide sur toi' : false, act: () => {
        setTimeout(() => amountPanel('🔐 Ton coffre-fort', 'Déposer du liquide', '#455a64', 'Somme à mettre au coffre', Math.floor(S.cash), 'Déposer', v => {
          v = Math.min(Math.round(v), Math.floor(S.cash)); if (v <= 0) return true;
          S.cash -= v; H.safe += v; changed(-v); sound('pay'); toast('🔐 Mis au coffre : ' + money(v) + ' (' + money(H.safe) + ' à l’abri)'); setTimeout(back, 40); return true;
        }), 30);
        return 'close';
      } },
      { name: 'Prendre du liquide', desc: 'Du coffre vers ta poche', priceText: '›', off: H.safe < 1 ? 'Le coffre est vide' : false, act: () => {
        setTimeout(() => amountPanel('🔐 Ton coffre-fort', 'Prendre du liquide', '#455a64', 'Somme à prendre', H.safe, 'Prendre', v => {
          v = Math.min(Math.round(v), H.safe); if (v <= 0) return true;
          H.safe -= v; S.cash += v; changed(v); sound('cash'); toast('🔐 Pris dans le coffre : ' + money(v) + ' (il reste ' + money(H.safe) + ')'); setTimeout(back, 40); return true;
        }), 30);
        return 'close';
      } },
    ];
    if (S.bag > 0) items.unshift({ name: '💰 Cacher le butin au coffre', desc: 'Le sac (' + money(S.bag) + ') est à l’abri, même si la police te cherche', priceText: '', act: () => {
      const v = Math.round(S.bag); S.bag = 0; S.bagFrom = ''; H.safe += v; changed(0); sound('cash');
      toast('💰 Butin caché au coffre : ' + money(v) + ' à l’abri (' + money(H.safe) + ' en tout)');
      return 'close';
    } });
    PANEL.open({ title: '🔐 Ton coffre-fort', sub: money(H.safe) + ' à l’abri · ' + b.name, color: '#455a64', items, stay: true, note: 'L’argent du coffre ne peut pas être saisi par la police, et tu ne le perds pas si tu es blessé.' });
  }
  function openWardrobe(b) {
    const M = game() && game().menus;
    PANEL.open({ title: '👔 Ton dressing', sub: b.name, color: '#6d4c41', stay: true, items: [
      { name: '👕 Changer de tenue', desc: 'Les vêtements de ton personnage', priceText: '›', off: M && M.openDressing ? false : 'Indisponible', act: () => { setTimeout(() => { try { M.openDressing(); } catch (e) {} }, 60); return 'close'; } },
      { name: '🧍 Changer de personnage', desc: 'Choisis qui tu es', priceText: '›', off: M && M.openCharsel ? false : 'Indisponible', act: () => { setTimeout(() => { try { M.openCharsel(); } catch (e) {} }, 60); return 'close'; } },
    ] });
  }
  function takeShower() { rest(0.25, 5, '🚿 …', '🚿 Une bonne douche chaude : +5 santé · ⚡ +8', { e: 8 }); }
  // la place de parking : tes véhicules y sont garés gratuitement (deux places)
  function bayAt(b, i) { const p = L(b, BAYS[i][0], BAYS[i][1]); return { x: p[0], z: p[1], yaw: Math.atan2(b.wx, b.wz) }; }
  function bayOf(b, v) { for (let i = 0; i < BAYS.length; i++) { const p = bayAt(b, i); if (Math.hypot(v.position.x - p.x, v.position.z - p.z) < 2.2) return i; } return -1; }
  function bayFree(b, i, except) {
    const p = bayAt(b, i);
    for (const v of VEH.all) if (v !== except && v.position && Math.hypot(v.position.x - p.x, v.position.z - p.z) < 2.4) return false;
    return true;
  }
  function openParking(b) {
    const D = window.__kitDbg, items = [];
    for (const v of VEH.all.filter(q => owns(q) && isRoad(q) && !q.wrecked)) {
      const at = bayOf(b, v), off = at >= 0 ? 'Déjà garé sur ta place n°' + (at + 1) : D && D.car === v ? 'Descends d’abord du véhicule' : false;
      items.push({ name: vIcon(v) + nameOf(v), desc: off || 'Le garer sur ta place (gratuit pour les résidents)', priceText: at >= 0 ? '🅿️' : '›', off, act: () => { parkHome(b, v); return 'close'; } });
    }
    if (!items.length) items.push({ name: 'Aucun véhicule à toi', desc: 'Achète une voiture ou une moto à la concession', priceText: '', act: () => true });
    PANEL.open({ title: '🅿️ Ta place de parking', sub: '2 places privées · ' + b.name, color: '#1565c0', items, stay: true, note: 'Tes véhicules sont amenés ici gratuitement, devant chez toi.' });
  }
  // l'icône d'un véhicule : voiture, moto, vélo (à pédales) ou trottinette
  function vIcon(v) {
    const Dr = window.__fwDrive, sp = (v && v._fw && v._fw.spec) || (Dr && Dr.R && Dr.R[keyOf(v)]) || {};
    return keyOf(v) === 'scooter' ? '🛴 ' : sp.human ? '🚲 ' : v.def && v.def.bike ? '🏍️ ' : '🚗 ';
  }
  function parkHome(b, v) {
    const i = [0, 1].find(k => bayFree(b, k, v));
    if (i == null) { toast('🅿️ Tes deux places sont prises : déplace d’abord un véhicule'); sound('no'); return false; }
    const p = bayAt(b, i);
    try { v.teleport(p.x, p.z, p.yaw); } catch (e) { console.warn('fusion eco: parking', e); return false; }
    toast('🅿️ ' + nameOf(v) + ' garé' + (/e$/.test(nameOf(v)) ? 'e' : '') + ' sur ta place n°' + (i + 1));
    return true;
  }
  // la porte du loft (elle s'ouvre devant toi si le loft est à toi), et la banderole « À LOUER »
  function homeExtras(b) {
    const W = b.du1 - b.du0, H = b.doorH, base = Math.atan2(-b.uz, b.ux), hinge = L(b, b.du0, T / 2);
    const piv = new B.Li('ec_homeDoorPivot', scene);
    piv.position.set(hinge[0], b.F, hinge[1]); piv.rotation.y = base;
    const slab = B.yi.CreateBox('ec_homeDoor', { width: W - 0.03, height: H - 0.02, depth: 0.06 }, scene);
    slab.material = MAT.woodDark; slab.parent = piv; slab.position.set(W / 2, H / 2, 0);
    const knob = B.yi.CreateBox('ec_homeKnob', { width: 0.04, height: 0.22, depth: 0.16 }, scene);
    knob.material = MAT.chrome; knob.parent = piv; knob.position.set(W - 0.12, 1.02, 0);
    for (const m of [slab, knob]) { m.isPickable = false; m.receiveShadows = true; if (B.shadow) B.shadow.addShadowCaster(m, false); }
    const c = L(b, (b.du0 + b.du1) / 2, T / 2);
    const box = B.yi.CreateBox('ec_homeDoorCol', { width: W, height: H, depth: 0.3 }, scene);
    box.position.set(c[0], b.F + H / 2, c[1]); box.rotation.y = base; box.isVisible = false; box.isPickable = false;
    HD.door = { piv, base, open: 0, x: c[0], z: c[1], colMesh: box, col: new B.ha(box, B.Fa.BOX, { mass: 0 }, scene) };
    // la banderole, sur le garde-corps du premier balcon au-dessus du loft
    const tx = new B.zo('ec_homeBannerT', { width: 512, height: 128 }, scene, true), cx = tx.getContext();
    cx.fillStyle = '#c62828'; cx.fillRect(0, 0, 512, 128); cx.fillStyle = '#ffffff'; cx.fillRect(7, 7, 498, 114); cx.fillStyle = '#c62828'; cx.fillRect(13, 13, 486, 102);
    cx.fillStyle = '#ffffff'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = '900 52px system-ui, sans-serif'; cx.fillText('À LOUER · À VENDRE', 256, 50);
    cx.font = '700 23px system-ui, sans-serif'; cx.fillText('Loft 170 m² · 110 $ par jour · interphone', 256, 96);
    tx.update();
    const bm = new B.ms('ec_homeBanner', scene);
    bm.emissiveTexture = tx; bm.diffuseColor = B.Ie.Black(); bm.specularColor = B.Ie.Black(); bm.disableLighting = true;
    const ban = B.yi.CreatePlane('ec_homeBannerM', { width: 3.6, height: 0.85 }, scene);
    const n = ldir(b, 'f'), p = L(b, 3.0, -1.36);
    ban.material = bm; ban.isPickable = false;
    ban.position.set(p[0], b.H0 + 0.25 + 0.47, p[1]);
    ban.rotation.y = Math.atan2(-n[0], -n[2]);
    HD.banner = ban; homeChanged();
  }
  function setHomeCol(on) {
    const d = HD.door; if (!d) return;
    if (on && !d.col) d.col = new B.ha(d.colMesh, B.Fa.BOX, { mass: 0 }, scene);
    else if (!on && d.col) { try { d.col.dispose(); } catch (e) {} d.col = null; }
  }
  function homeTick(dt, pos, now) {
    const d = HD.door; if (!d) return;
    const b = homeB(), near = Math.hypot(pos.x - d.x, pos.z - d.z);
    const inside = inRect(b.r, pos.x, pos.z), drive = !!(window.__kitDbg && window.__kitDbg.car);
    const want = (S.home.st || now < HD.visit || inside) && !drive && near < 2.4 ? 1 : 0;
    if (d.open === want) return;
    // elle ne se referme pas sur toi
    if (!want && near < 1.0) return;
    if (want && d.open === 0) sound('lock');
    d.open = clamp(d.open + Math.sign(want - d.open) * dt * 1.8, 0, 1);
    d.piv.rotation.y = d.base - d.open * 1.5;
    setHomeCol(d.open < 0.2);
  }
  function amountPanel(title, sub, color, label, max, ok, onOk, presets, red) {
    PANEL.open({ title, sub, color, amount: { label, max, value: Math.min(max, presets && presets[2] || 100), ok, onOk, presets: presets || [20, 50, 100, 500, 1000, 5000], red } });
  }
  function withdraw(max, b, back) {
    amountPanel(b.name, 'Retirer de l’argent', '#1565c0', 'Somme à retirer', Math.min(S.bank, max), 'Retirer', v => {
      v = Math.min(v, S.bank, max); S.bank -= v; S.cash += v; changed(v); sound('cash'); toast('🏦 Retrait : ' + money(v)); setTimeout(back, 40); return true;
    });
  }
  function deposit(b, back) {
    amountPanel(b.name, 'Déposer de l’argent', '#1565c0', 'Somme à déposer', S.cash, 'Déposer', v => {
      v = Math.min(v, S.cash); S.cash -= v; S.bank += v; changed(-v); sound('pay'); toast('🏦 Dépôt : ' + money(v)); setTimeout(back, 40); return true;
    });
  }
  function openATM(b) {
    const back = () => openATM(b);
    PANEL.open({
      title: 'Distributeur de billets', sub: (b.name && b.kind === 'bank' ? b.name + ' · ' : '') + 'retrait limité à 3 000 $ par opération', color: '#0d47a1', stay: true,
      items: [
        { name: 'Retirer', desc: 'Du compte vers le liquide', priceText: '›', act: () => { setTimeout(() => withdraw(3000, { name: 'Distributeur' }, back), 30); return 'close'; } },
        { name: 'Déposer', desc: 'Du liquide vers le compte', priceText: '›', act: () => { setTimeout(() => deposit({ name: 'Distributeur' }, back), 30); return 'close'; } },
        { name: 'Retrait rapide', desc: 'Billets', price: 100, act: () => { if (S.bank < 100) { toast('Solde insuffisant'); return true; } S.bank -= 100; S.cash += 100; changed(100); sound('cash'); return true; } },
        { name: 'Retrait rapide', desc: 'Billets', price: 500, act: () => { if (S.bank < 500) { toast('Solde insuffisant'); return true; } S.bank -= 500; S.cash += 500; changed(500); sound('cash'); return true; } },
      ],
    });
  }
  function openTeller(b) {
    const back = () => openTeller(b), bk = BANKS[b.bank];
    const items = [
      { name: 'Retirer de l’argent', desc: 'Sans limite au guichet', priceText: '›', act: () => { setTimeout(() => withdraw(1e12, b, back), 30); return 'close'; } },
      { name: 'Déposer de l’argent', desc: 'Ton liquide à l’abri sur le compte', priceText: '›', act: () => { setTimeout(() => deposit(b, back), 30); return 'close'; } },
      { name: 'Coffre de la banque', desc: 'Ce qu’il contient aujourd’hui', priceText: money(S.vault[b.bank] || 0), act: () => true },
    ];
    items.push(robItem(b, bk.teller, Math.max(2, bk.stars[0]), 'le guichet'));
    PANEL.open({ title: b.name, sub: 'Guichet · ton compte : ' + money(S.bank), color: '#1565c0', items, stay: true });
  }

  /* ------------------------------------------------ braquages ----------------------------------- */
  const JOB = { kind: null, b: null, t: 0, dur: 0, amount: 0, stars: 0, starT: 0 };
  function cancelJobs(why) {
    if (JOB.kind) { HUD.bar(null); if (why === 'away') toast('Braquage interrompu : tu t’es éloigné'); else if (why === 'left' && JOB.kind === 'drill') toast('Perçage interrompu : tu as quitté la banque'); }
    JOB.kind = null;
    for (const b of PLACES) if (b.heist && (b.heist.phase === 'drill' || b.heist.phase === 'fill')) b.heist.phase = b.heist.phase === 'drill' ? 'idle' : 'open';
  }
  function startRob(b, amount, stars) {
    JOB.kind = 'rob'; JOB.b = b; JOB.t = 0; JOB.dur = b.kind === 'bank' ? 8 : 5; JOB.amount = amount; JOB.stars = stars;
    JOB.x = player().position.x; JOB.z = player().position.z;
    setWanted(1); sound('alarm');
    toast((b.kind === 'bank' ? '🏦 ' : '💰 ') + 'Braquage ! Reste près du comptoir pendant qu’on remplit le sac…');
    return 'close';
  }
  function vaultGo(b) {
    const h = b.heist || (b.heist = { phase: 'idle', drill: 0 }), bk = BANKS[b.bank], v = S.vault[b.bank] || 0;
    if (h.phase === 'open' || h.phase === 'fill') { toast('Le coffre est ouvert : entre et remplis le sac'); return; }
    if (v < 1000) { toast('🔒 Coffre vide : la banque attend sa prochaine livraison'); return; }
    PANEL.open({
      title: b.name + ' · coffre-fort', sub: 'Il contient ' + money(v), color: '#263238', stay: true,
      note: 'Percer la porte prend 10 secondes. L’alarme sonne tout de suite et la police arrive (' + bk.stars[0] + ' à ' + bk.stars[1] + ' étoiles). Ensuite, tu choisis combien prendre.',
      items: [
        armed() ? { name: 'Percer le coffre', desc: 'Reste devant la porte', priceText: '🔥', red: true, act: () => { h.phase = 'drill'; h.drill = h.drill || 0; JOB.kind = 'drill'; JOB.b = b; JOB.starT = 0; setWanted(bk.stars[0]); sound('alarm'); toast('🚨 Alarme ! Perçage du coffre…'); return 'close'; } }
          : { name: 'Percer le coffre', desc: 'Il faut une arme en main', off: 'Prends une arme en main', priceText: '' },
        { name: 'Laisser tomber', priceText: '', act: () => 'close' },
      ],
    });
  }
  function lootGo(b) {
    const h = b.heist;
    if (!h || (h.phase !== 'open' && h.phase !== 'fill')) return;
    const bk = BANKS[b.bank], v = Math.floor(S.vault[b.bank] || 0);
    if (v < 1) { toast('Le coffre est vide'); return; }
    amountPanel(b.name + ' · salle forte', 'Choisis combien prendre (' + money(bk.rate) + ' par seconde)', '#8d6e00', 'Somme à mettre dans le sac', v, 'Remplir le sac', amt => {
      h.phase = 'fill'; JOB.kind = 'fill'; JOB.b = b; JOB.amount = amt; JOB.got = 0; JOB.starT = 0;
      toast('💰 Remplis le sac : reste dans la salle forte');
      return false;
    }, bk.presets, true);
  }
  function inVault(b, x, z) {
    const r = b.vault; if (!r) return false;
    const p = L(b, r.u0, r.w0), q = L(b, r.u1, r.w1);
    return x > Math.min(p[0], q[0]) && x < Math.max(p[0], q[0]) && z > Math.min(p[1], q[1]) && z < Math.max(p[1], q[1]);
  }
  const inRect = (r, x, z, m) => x > r[0] - (m || 0) && x < r[2] + (m || 0) && z > r[1] - (m || 0) && z < r[3] + (m || 0);
  function jobTick(dt, pos) {
    const b = JOB.b;
    if (!JOB.kind || !b) return;
    if (JOB.kind === 'rob') {
      if (Math.hypot(pos.x - JOB.x, pos.z - JOB.z) > 4) { cancelJobs('away'); return; }
      JOB.t += dt;
      HUD.bar('Le caissier remplit le sac… ' + Math.ceil(JOB.dur - JOB.t) + ' s', JOB.t / JOB.dur);
      if (JOB.t >= JOB.dur) {
        HUD.bar(null); JOB.kind = null;
        S.till[b.id] = Date.now();
        S.bag += JOB.amount; S.bagFrom = b.id; changed(0); sound('cash'); setWanted(JOB.stars);
        toast('💰 Braquage réussi : ' + money(JOB.amount) + ' dans le sac · sème la police pour le garder !');
      }
      return;
    }
    const h = b.heist, bk = BANKS[b.bank];
    // parti loin de la banque : le perçage ou le remplissage s'arrête (le sac garde ce qu'il contient)
    if (!inRect(b.r, pos.x, pos.z, 25)) { cancelJobs('left'); return; }
    JOB.starT += dt;
    if (JOB.starT > 12) { JOB.starT = 0; setWanted(Math.min(bk.stars[1], wanted() + 1)); }
    if (JOB.kind === 'drill') {
      const s = b.spots.find(q => q.key === 'vault');
      if (Math.hypot(pos.x - s.x, pos.z - s.z) > 3.2) { HUD.bar('Perçage en pause : reviens devant le coffre', h.drill / 10); return; }
      h.drill += dt;
      HUD.bar('🔥 Perçage du coffre… ' + Math.ceil(10 - h.drill) + ' s', h.drill / 10);
      if (h.drill >= 10) { h.phase = 'open'; h.drill = 0; b.vdoor.want = 1; JOB.kind = null; HUD.bar(null); toast('🔓 Le coffre est ouvert ! Entre et remplis le sac'); }
      return;
    }
    if (JOB.kind === 'fill') {
      if (!inVault(b, pos.x, pos.z)) { HUD.bar('Sac en pause : retourne dans la salle forte', JOB.got / Math.max(1, JOB.amount)); return; }
      const want = Math.min(JOB.amount - JOB.got, bk.rate * dt, S.vault[b.bank] || 0);
      if (want > 0) { JOB.got += want; S.bag += want; S.vault[b.bank] -= want; S.bagFrom = b.bank; dirty = true; HUD.refresh(0); }
      HUD.bar('💰 Sac : ' + money(JOB.got) + ' / ' + money(JOB.amount), JOB.got / Math.max(1, JOB.amount));
      if (JOB.got >= JOB.amount - 0.5 || (S.vault[b.bank] || 0) < 1) {
        JOB.kind = null; h.phase = 'open'; HUD.bar(null);
        toast('💰 Sac plein : ' + money(S.bag) + ' · sème la police pour garder le butin !');
      }
    }
  }

  /* ------------------------------------------------ les véhicules : concession, marina, aéroclub, héliport ---- */
  // Chaque véhicule exposé a son vrai prix : on l'achète au comptoir. Le prendre sans payer, c'est un vol (la police
  // est prévenue). Les voitures de police et les blindés de l'armée ne sont pas à vendre : les prendre donne des étoiles.
  // Tes véhicules (touche K ou le bouton 🔑) : livraison au bord du trottoir le plus proche, GPS, retour au port ou au
  // hangar, l'assurance quand ta voiture est détruite, la revente.
  const VPRICE = { kia: 17900, hatch: 29500, oldcar: 9500, classic: 68000, taxi: 32000, van: 39000, pickup: 78000, muscle: 72000, nsx: 171000, concept: 480000, sport: 345000, ferrari: 322000, monster: 250000, h2r: 56000, spy: 31000, sonic: 4900, jawa: 6800, vespa: 7900, bicycle: 790, bmx: 420, scooter: 550 };
  const VPRICE_N = { 'Jet-ski': 13500, 'Jet-ski rouge': 14900, 'Jet-ski Kawasaki': 16900, 'Vedette': 45000, 'Hors-bord': 72000, 'Hors-bord sport': 95000, 'Offshore': 420000, 'Yacht': 2800000, 'Superyacht': 45000000, 'Sous-marin': 2500000, 'Petit avion': 145000, 'Avion Saab SK-60': 1900000, 'Hélicoptère': 1450000 };
  const GOV = { volvo: ['la police', 2], police: ['la police', 2], military: ['l’armée', 3], wolverine: ['l’armée', 3] };
  const GARAGE_R = [31.5, 18.5, 41.5, 27.8];                 // le garage du jeu : la voiture qui s'y trouve est à toi
  const LOTS = [
    { id: 'showroom', name: 'Concession Auto & Moto', icon: '🚗', color: '#0d47a1', at: 'à la concession', of: 'de la concession', what: 'Voitures, motos et vélos', area: [[45, 12, 101, 32]] },
    { id: 'marina', name: 'Marina · vente de bateaux', icon: '⚓', color: '#00695c', at: 'à la marina', of: 'de la marina', what: 'Jet-skis, hors-bord, yachts', area: [[112, -32, 168, -12], [225, 10, 255, 40]],
      kiosk: { r: [100.5, -18.4, 104.5, -15.4], door: 's', edge: -19.6, title: 'MARINA · VENTE', sub: 'Bateaux neufs et d’occasion', npc: PAL('pnj_blond'), cl: 'ne' } },
    { id: 'aeroclub', name: 'Aéroclub · vente d’avions', icon: '✈️', color: '#37474f', at: 'à l’aéroclub', of: 'de l’aéroclub', what: 'Avions de tourisme et d’entraînement', area: [[-292, 222, -200, 292]],
      kiosk: { r: [-254.5, 210.3, -250.5, 213.3], door: 'n', edge: 214.5, title: 'AÉROCLUB', sub: 'Vente d’avions · baptêmes de l’air', npc: PAL('pnj_pilote'), cl: 'w' } },
    { id: 'heliport', name: 'Héliport · vente d’hélicoptères', icon: '🚁', color: '#4e342e', at: 'à l’héliport', of: 'de l’héliport', what: 'Hélicoptères', area: [[34, -58, 54, -38]],
      kiosk: { r: [27.8, -45.2, 30.8, -41.8], door: 'e', edge: 32.0, title: 'HÉLIPORT', sub: 'Vente d’hélicoptères', npc: PAL('pnj_pilote'), cl: 'se' } },
  ];
  // le showroom du jeu : deux rangées de véhicules exposés, l'étiquette de prix est posée côté allée
  const SHOW_ROWS = [
    [19.3, 1, [['kia', 49.8], ['nsx', 53.7], ['ferrari', 57.6], ['concept', 61.5], ['volvo', 65.4], ['taxi', 69.3], ['police', 73.2], ['oldcar', 77.1], ['hatch', 85.2], ['classic', 89.1], ['muscle', 93], ['sport', 96.9]]],
    [23.8, -1, [['van', 52.2], ['pickup', 57.2], ['military', 62.6], ['monster', 68], ['h2r', 72], ['sonic', 74.7], ['jawa', 77.4], ['vespa', 80.1], ['spy', 82.7], ['bicycle', 85.3], ['scooter', 87.6], ['bmx', 89.6]]],
  ];
  const SHOW_NAMES = { kia: 'Citadine', nsx: 'Sportive', ferrari: 'Ferrari', concept: 'Concept', volvo: 'Police', taxi: 'Taxi', police: 'Police US', oldcar: 'Berline', hatch: 'Compacte', classic: 'Classique', muscle: 'Muscle car', sport: 'Supercar', van: 'Camionnette', pickup: 'Pick-up', military: 'Blindé', monster: 'Monster truck', h2r: 'Superbike', sonic: 'Moto Sonic', jawa: 'Jawa', vespa: 'Vespa', spy: 'Hypersport', bicycle: 'Vélo', scooter: 'Trottinette', bmx: 'BMX' };
  function kioskBuild(L) {
    const k = L.kiosk, b = { id: 'lot-' + L.id, kind: 'lot', name: L.name, r: k.r, door: k.door, edge: k.edge, cl: k.cl, h: 3 };
    setupPlace(b);
    const U = b.U, D = b.D, F = 0.12, H = 2.6, wl = STY.white.plain;
    b.F = F;
    // dalle, trois murs, allège sous le comptoir, tablette, toit débordant et bandeau d'enseigne
    lbox(b, MAT.pave, -0.4, 0, -b.P, U + 0.4, F, D + 0.3, { t: 2, col: true, skip: 'b' });
    lbox(b, wl, 0, F, D - 0.15, U, H, D, { t: 3, col: true, skip: 'b' });
    lbox(b, wl, 0, F, 0, 0.15, H, D - 0.15, { t: 3, col: true, skip: 'b' });
    lbox(b, wl, U - 0.15, F, 0, U, H, D - 0.15, { t: 3, col: true, skip: 'b' });
    lbox(b, wl, 0.15, F, 0, U - 0.15, F + 1.0, 0.15, { t: 3, col: true, skip: 'b' });
    lbox(b, MAT.woodDark, 0.1, F + 1.0, -0.28, U - 0.1, F + 1.07, 0.32, { t: 1 });
    lbox(b, MAT.trim, -0.4, H, -0.7, U + 0.4, H + 0.16, D + 0.3, { t: 2, col: true });
    lbox(b, MAT.frame, -0.4, H + 0.16, -0.7, U + 0.4, H + 0.9, -0.5, { t: 1 });
    const uv = signTex(k.title, L.color, '#ffffff', { sub: k.sub, w: 760, h: Math.round(760 * 0.7 / (U + 0.8)) });
    lplane(b, sgn(uv), U / 2, H + 0.53, -0.72, 'f', U + 0.8, 0.7, uv);
    staff(b, k.npc, U / 2, D * 0.6, U / 2, -4, 1.76);
    spot(b, 'desk', U / 2, -0.85, L.icon + ' ' + L.name, () => openDealer(L), 1.4);
    return b;
  }
  function lotBuild(L) {
    CUR = null;
    if (L.kiosk) return (L.b = kioskBuild(L));
    // la concession : le comptoir de vente au bout de l'allée, contre le mur ouest du showroom du jeu
    const b = { id: 'lot-' + L.id, kind: 'lot', name: L.name, r: [46.4, 19.3, 50.0, 23.7], door: 'e', edge: 51, cl: 'ne', h: 3 };
    setupPlace(b); b.F = 0.05;
    const U = b.U, D = b.D;
    lbox(b, MAT.woodDark, 0.6, 0, 1.2, U - 0.6, 1.0, 1.9, { t: 1.5, col: true });
    lbox(b, MAT.marbleTop, 0.55, 1.0, 1.15, U - 0.55, 1.06, 1.95, { t: 1.5 });
    lbox(b, MAT.black, U / 2 - 0.3, 1.06, 1.5, U / 2 + 0.3, 1.45, 1.55, { t: 1 });
    lbox(b, MAT.frame, 0.1, 2.2, D - 0.06, U - 0.1, 3.0, D + 0.3, { t: 1 });
    const sale = signTex('VENTE · REPRISE · ASSURANCE', L.color, '#ffffff', { w: 760, h: 140 });
    lplane(b, sgn(sale), U / 2, 2.6, D - 0.08, 'f', U - 0.4, 0.7, sale);
    staff(b, KIT('james'), U / 2, 2.7, U / 2, -3, 1.78);
    spot(b, 'desk', U / 2, 0.25, L.icon + ' ' + L.name + ' : acheter un véhicule', () => openDealer(L), 1.5);
    // une étiquette de prix sur pied devant chaque véhicule exposé (côté allée)
    for (const [zt, f, row] of SHOW_ROWS) for (const [key, x] of row) {
      const gov = GOV[key];
      const uv = signTex(SHOW_NAMES[key] || key, '#ffffff', '#0d1b2a', { w: 256, h: 140, sub: gov ? 'Pas à vendre (' + (gov[1] === 3 ? 'armée' : 'police') + ')' : money(VPRICE[key]) });
      addBox(b.cl, MAT.frame, x - 0.025, 0, zt - 0.015 * f - 0.025, x + 0.025, 0.88, zt - 0.015 * f + 0.025, { t: 1 });
      addBox(b.cl, MAT.frame, x - 0.35, 0.86, Math.min(zt, zt - 0.03 * f), x + 0.35, 1.24, Math.max(zt, zt - 0.03 * f), { t: 1 });
      addPlane(b.cl, sgn(uv), x, 1.05, zt + 0.005 * f, [0, 0, f], 0.64, 0.35, uv);
    }
    return (L.b = b);
  }

  const VEH = { all: [], scanT: 0, car: null, hintT: 0, tickT: 0, keysT: 0 };
  const keyOf = v => { const n = (v && v.chassis && v.chassis.name) || ''; return n.indexOf('car-') === 0 ? n.slice(4) : ''; };
  const nameOf = v => (v && ((v.def && v.def.name) || v.name)) || 'Véhicule';
  const isRoad = v => { const K = window.__kitV; return !!(K && K.xl && v instanceof K.xl); };
  const owns = v => !!(v && v._fwId && S.cars.indexOf(v._fwId) >= 0);
  const resale = v => Math.round((v._fwSale ? v._fwSale.price : 0) * (v.wrecked ? 0.05 : 0.5) / 100) * 100;
  const franchise = v => Math.max(250, Math.round((v._fwSale ? v._fwSale.price : 5000) * 0.05 / 10) * 10);
  // repère les véhicules à vendre (une fois, puis les nouveaux) : un identifiant stable d'une partie à l'autre
  // (le lieu, le modèle et le rang d'ouest en est)
  function vehScan() {
    const D = window.__kitDbg; if (!D || !D.vehicles) return;
    const fresh = [];
    for (const v of D.vehicles) { if (v._fwSeen) continue; v._fwSeen = true; if (!v._fwTraffic && v.position) fresh.push(v); }
    if (!fresh.length) return;
    fresh.sort((a, c) => a.position.x - c.position.x || a.position.z - c.position.z);
    for (const v of fresh) {
      const p = v.position, key = keyOf(v), name = nameOf(v);
      if (GOV[key]) { v._fwGov = GOV[key]; continue; }
      const lot = LOTS.find(L => L.area.some(r => inRect(r, p.x, p.z))) || null;
      const garage = !lot && isRoad(v) && inRect(GARAGE_R, p.x, p.z);
      if (!lot && !garage) continue;
      const price = (key && VPRICE[key]) || VPRICE_N[name];
      if (!price) continue;
      const base = (lot ? lot.id : 'garage') + ':' + (key || name) + ':';
      let n = 0; while (VEH.all.some(q => q._fwId === base + n)) n++;
      v._fwId = base + n;
      if (typeof S.fuel[v._fwId] === 'number') { v._fwFuel = S.fuel[v._fwId]; v._fwDry = v._fwFuel <= 0.0005; }
      if (S.tune[v._fwId]) try { tuneApply(v); } catch (e) { console.warn('fusion eco: préparation', e); }
      v._fwSale = { lot, price, name, key };
      v._fwHome = { x: p.x, y: p.y, z: p.z, yaw: v.yaw || 0 };
      VEH.all.push(v);
      if (garage && !S.garage) { S.garage = 1; if (!owns(v)) S.cars.push(v._fwId); dirty = true; }
    }
  }
  function onEnter(v) {
    if (v._fwTaken || owns(v)) return;
    if (v._fwGov) {
      v._fwTaken = true; setWanted(v._fwGov[1]); sound('alarm');
      toast('🚨 Véhicule de ' + v._fwGov[0] + ' volé : la police te recherche');
      return;
    }
    const s = v._fwSale;
    if (s && s.lot) {
      v._fwTaken = true; setWanted(s.price >= 1000000 ? 3 : 2); sound('alarm');
      toast('🚨 Vol ' + s.lot.at + ' : ' + s.name + ' (' + money(s.price) + ') · la police est prévenue');
    }
  }
  function vehTick(dt, pos) {
    const D = window.__kitDbg; if (!D) return;
    if ((VEH.scanT -= dt) <= 0) { VEH.scanT = 4; vehScan(); }
    const car = D.car || null;
    if (car !== VEH.car) { VEH.car = car; if (car) onEnter(car); }
    // à pied près d'un véhicule à vendre : son prix (une fois toutes les 30 s par véhicule)
    if ((VEH.tickT -= dt) > 0 || car || !pos) return;
    VEH.tickT = 0.3;
    const now = performance.now();
    if (now < VEH.hintT) return;
    for (const v of VEH.all) {
      const s = v._fwSale; if (!s || !s.lot || owns(v)) continue;
      if (Math.hypot(v.position.x - pos.x, v.position.z - pos.z) > 3.4 || now - (v._fwHintT || -1e9) < 30000) continue;
      v._fwHintT = now; VEH.hintT = now + 4000;
      toast('🏷️ ' + s.name + ' · ' + money(s.price) + ' — à acheter au comptoir ' + s.lot.of + ' (le prendre sans payer, c’est du vol)');
      break;
    }
  }
  function specs(v) {
    const R = window.__fwDrive && window.__fwDrive.R, s = R && R[keyOf(v)];
    if (!s) return v._fwSale && v._fwSale.lot ? v._fwSale.lot.what : '';
    if (s.human) return 'À pédales · ' + s.kg + ' kg';
    if (s.electric) return 'Électrique · ' + s.top + ' km/h';
    return Math.round(s.kw * 1.36) + ' ch · ' + s.top + ' km/h · ' + s.kg + ' kg';
  }
  function openDealer(L) {
    const list = VEH.all.filter(v => v._fwSale && v._fwSale.lot === L).sort((a, c) => a._fwSale.price - c._fwSale.price);
    const items = list.map(v => {
      const s = v._fwSale, mine = owns(v);
      return { name: s.name + (mine ? ' · à toi' : ''), desc: mine ? 'Déjà à toi · touche K pour tes véhicules' : specs(v), price: mine ? null : s.price, priceText: mine ? '🔑' : undefined, off: mine ? 'Ce véhicule est déjà à toi' : false, act: () => buyVeh(v, L) };
    });
    items.push({ name: '🔑 Mes véhicules', desc: 'Livraison, GPS, assurance, revente', priceText: '›', act: () => { setTimeout(openGarage, 30); return 'close'; } });
    PANEL.open({ title: L.name, sub: L.what + ' · comptant ou par carte', color: L.color, items, stay: true, note: list.length ? null : 'Aucun véhicule exposé pour le moment.' });
  }
  function buyVeh(v, L) {
    if (owns(v)) return true;
    const s = v._fwSale;
    if (!pay(s.price, s.name)) return true;
    S.cars.push(v._fwId); v._fwTaken = true; save();
    later(300, '🔑 ' + s.name + ' est à toi (−' + money(s.price) + ') · touche K ou 🔑 : tes véhicules');
    setTimeout(() => openDealer(L), 30);
    return 'close';
  }
  function openGarage() {
    const D = window.__kitDbg, g = player(), p = g && g.position, mine = VEH.all.filter(owns);
    const items = mine.map(v => {
      const d = p ? Math.hypot(v.position.x - p.x, v.position.z - p.z) : 0;
      const st = v.wrecked ? 'détruit · assurance' : D && D.car === v ? 'tu es dedans' : 'à ' + dist(d);
      const t = tankOf(v), fuel = t && !v.wrecked ? ' · ⛽ ' + Math.round(fuelOf(v) / t[0] * 100) + ' %' : '';
      return { name: nameOf(v), desc: st + fuel + ' · ' + (v._fwSale.lot ? v._fwSale.lot.name : 'ton garage'), priceText: '›', act: () => { setTimeout(() => openOwned(v), 30); return 'close'; } };
    });
    if (!mine.length) items.push({ name: 'Aucun véhicule pour l’instant', desc: 'Achète-en un à la concession, à la marina, à l’aéroclub ou à l’héliport', priceText: '', act: () => true });
    // le métier de taxi / VTC : prendre ou finir le service
    const car = D && D.car;
    if (TX.on) items.unshift({ name: '🏁 Finir le service (' + TAXI.modeName[TX.mode] + ')', desc: TX.shift.n + ' course' + (TX.shift.n > 1 ? 's' : '') + ' · ' + money(TX.shift.earned) + ' gagnés' + (TX.ride && TX.ride.phase === 'ride' ? ' · le client descend sans payer' : ''), priceText: '', red: true, act: () => { taxiEnd(); return 'close'; } });
    else if (car && car._fwCompany && !car.wrecked) items.unshift({ name: '🚕 Reprendre le service', desc: 'Taxi de la compagnie : elle garde 30 % des courses et paie l’essence', priceText: '›', act: () => { TX.offCar = null; taxiStart('company', car); return 'close'; } });
    else if (car && vtcOk(car)) {
      const own = keyOf(car) === 'taxi';
      items.unshift({ name: own ? '🚕 Courses de taxi avec ton taxi' : '📱 Courses VTC avec ' + nameOf(car), desc: own ? 'Aucune commission · le central t’envoie des clients' : 'La plateforme garde 20 % · des clients t’attendent au bord du trottoir', priceText: '›', off: DELIV.on ? '📦 Finis d’abord ta livraison' : false, act: () => { taxiStart(own ? 'own' : 'vtc', car); return 'close'; } });
    } else if (car && isRoad(car) && owns(car) && !(car.def && car.def.bike)) items.unshift({ name: '📱 Courses VTC', desc: 'La plateforme n’accepte que les voitures à 4 portes : citadine, compacte, berline, classique, taxi, camionnette, pick-up', priceText: '', off: 'Il faut une voiture à 4 portes', act: () => true });
    // l'essence d'un taxi de la compagnie est à sa charge : en panne, elle t'apporte 10 L
    if (car && car._fwCompany && !car.wrecked) {
      const t = tankOf(car);
      if (t && fuelOf(car) < t[0] * 0.5) {
        const q = Math.min(CAN_L, t[0] - fuelOf(car)), fn = FUELS[t[1]].name;
        items.splice(1, 0, { name: '⛽ La compagnie t’apporte ' + litres(q) + ' de ' + fn, desc: 'Dépannage de la compagnie de taxis · gratuit', priceText: '🚕', act: () => { setFuel(car, fuelOf(car) + q); sound('pay'); later(250, '⛽ La compagnie t’a apporté ' + litres(q) + ' de ' + fn); return 'close'; } });
      }
    }
    // le permis à points
    items.push({ name: '🪪 Ton permis : ' + permisText(), desc: '📸 Radars sur la carte · une journée sans infraction rend 1 point · stage à l’auto-école (🚦)', priceText: '', act: () => true });
    PANEL.open({ title: '🔑 Mes véhicules', sub: mine.length + ' véhicule' + (mine.length > 1 ? 's' : '') + ' · valeur ' + money(mine.reduce((a, v) => a + v._fwSale.price, 0)), color: '#263238', items, stay: true });
  }
  function openOwned(v) {
    const D = window.__kitDbg, inside = !!(D && D.car === v), s = v._fwSale, road = isRoad(v);
    const items = [];
    if (road && v.wrecked) items.push({ name: 'Assurance : un véhicule neuf livré près de toi', desc: 'Franchise de 5 % (au moins 250 $)', price: franchise(v), act: () => { insure(v); return 'close'; } });
    else if (road) items.push({ name: 'Livrer près de moi', desc: inside ? 'Tu es dedans' : 'Garé au bord du trottoir le plus proche', price: 150, off: inside ? 'Tu es déjà dedans' : false, act: () => { deliver(v); return 'close'; } });
    else items.push({ name: 'Ramener ' + (s.lot ? s.lot.at : 'à sa place'), desc: 'Remorqué, réparé et remis à sa place', price: 250, off: inside ? 'Descends d’abord' : false, act: () => { if (!pay(250, 'le remorquage')) return true; homeVeh(v, true); toast('⚓ ' + nameOf(v) + ' ramené ' + (s.lot ? s.lot.at : 'à sa place')); return 'close'; } });
    const t = tankOf(v);
    if (t && !v.wrecked && fuelOf(v) < t[0] * 0.5) {
      const q = Math.min(CAN_L, t[0] - fuelOf(v));
      items.push({ name: 'Dépannage : ' + litres(q) + ' de ' + FUELS[t[1]].name + ' apportés', desc: 'Où qu’il soit · ' + FUELS[t[1]].name + ' ' + num(FUELS[t[1]].price) + ' $/L + ' + money(RESCUE) + ' de déplacement', price: Math.round(q * FUELS[t[1]].price + RESCUE), act: () => { rescue(v); return 'close'; } });
    }
    items.push({ name: 'Le retrouver au GPS', desc: 'Repère sur la carte', priceText: '📍', act: () => { gpsVeh(v); return 'close'; } });
    items.push({ name: 'Le revendre', desc: v.wrecked ? 'Épave reprise à 5 % du prix' : 'Repris à 50 % de son prix', priceText: '+' + money(resale(v)), red: true, off: inside ? 'Descends d’abord du véhicule' : false, act: () => { sellVeh(v); return 'close'; } });
    items.push({ name: '‹ Mes véhicules', priceText: '', act: () => { setTimeout(openGarage, 30); return 'close'; } });
    PANEL.open({ title: nameOf(v), sub: 'Valeur neuve : ' + money(s.price) + (t && !v.wrecked ? ' · ⛽ ' + litres(fuelOf(v)) + ' / ' + t[0] + ' L' : '') + (tuneOf(v) ? ' · 🔧 ' + tuneText(v) : ''), color: '#263238', items, stay: true });
  }
  // déplacer un véhicule qui n'a pas de « teleport » (bateau, avion, hélicoptère)
  function tpVeh(v, x, y, z, yaw) {
    const sc = v.chassis.getScene(), Q = window.__kitV && window.__kitV.Ce;
    v.body.disablePreStep = false;
    v.chassis.position.set(x, y, z);
    if (Q) v.chassis.rotationQuaternion = Q.FromEulerAngles(0, yaw, 0);
    else if (v.chassis.rotationQuaternion) v.chassis.rotationQuaternion.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
    v.body.setLinearVelocity(V.Zero()); v.body.setAngularVelocity(V.Zero());
    if (v.prevV) v.prevV.setAll(0);
    v.skipImpact = 10;
    sc.onAfterPhysicsObservable.addOnce(() => { v.body.disablePreStep = true; });
  }
  function homeVeh(v, fix) {
    const h = v._fwHome; if (!h) return;
    try {
      if (fix) { if (v.damage && v.damage.repair) v.damage.repair(); if ('crashed' in v) v.crashed = false; if ('power' in v) v.power = 0; if (v.repair && !v.wrecked) v.repair(); }
      if (isRoad(v)) v.teleport(h.x, h.z, h.yaw); else tpVeh(v, h.x, h.y + (v.kind === 'boat' ? 0.2 : 0.5), h.z, h.yaw);
    } catch (e) { console.warn('fusion eco: véhicule', e); }
  }
  function gpsVeh(v) {
    try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: v.position.x, z: v.position.z }); } catch (e) {}
    const g = player(), d = g ? Math.hypot(v.position.x - g.position.x, v.position.z - g.position.z) : 0;
    toast('📍 ' + nameOf(v) + ' : à ' + dist(d) + ' (repère sur la carte)');
  }
  function curb(v) {
    const g = player(), T = window.__fwTraffic;
    if (!g || !T || !T.curbSpot) return null;
    const half = v && v.def && v.def.bike ? 0.45 : v && v.size ? v.size[0] / 2 : 1;
    return T.curbSpot(g.position.x, g.position.z, half, 6, 70);
  }
  function deliver(v) {
    const sp = curb(v);
    if (!sp) { toast('🚗 Aucune place libre au bord d’une route près de toi : rapproche-toi d’une rue'); sound('no'); return; }
    if (!pay(150, 'la livraison')) return;
    try { if (v.repair && !v.wrecked) v.repair(); v.teleport(sp[0], sp[1], sp[2]); } catch (e) { console.warn('fusion eco: livraison', e); }
    const g = player(), d = g ? Math.hypot(sp[0] - g.position.x, sp[1] - g.position.z) : 0;
    if (d > 30) { try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: sp[0], z: sp[1] }); } catch (e) {} }
    toast('🚗 ' + nameOf(v) + ' livrée et garée au bord du trottoir, à ' + dist(d) + ' (−' + money(150) + ')');
  }
  // l'assurance : un véhicule neuf du même modèle, l'épave reste où elle est
  let insuring = false;
  async function insure(v) {
    const K = window.__kitV, D = window.__kitDbg, key = keyOf(v);
    if (insuring || !K || !K.xl || !D || !key) return;
    const sp = curb(v);
    if (!sp) { toast('🛡️ Aucune place libre au bord d’une route près de toi : rapproche-toi d’une rue'); sound('no'); return; }
    const f = franchise(v);
    if (!pay(f, 'la franchise')) return;
    insuring = true;
    toast('🛡️ Assurance : un véhicule neuf arrive…');
    try {
      const car = await K.xl.create(scene, B.shadow, key, sp[0], sp[1], sp[2]);
      car.onCrash = dv => { if (D.car === car) { const a = D.cam; if (a) a.shake = Math.max(a.shake || 0, Math.min(1, dv / 15)); const g = player(); if (dv > 8 && g && g.crashHurt) g.crashHurt((dv - 8) * 4); } };
      car.onExplode = () => { const g = player(); if (D.car === car && window.__press) { window.__press('KeyF'); if (g && g.crashHurt) g.crashHurt(150); } };
      D.vehicles.push(car);
      Object.assign(car, { _fwSeen: true, _fwId: v._fwId, _fwSale: v._fwSale, _fwHome: v._fwHome, _fwTaken: true });
      { const t = tankOf(car); if (t) setFuel(car, t[0]); }
      try { tuneApply(car); } catch (e) { console.warn('fusion eco: préparation', e); }
      v._fwId = null; v._fwSale = null;
      const i = VEH.all.indexOf(v); if (i >= 0) VEH.all[i] = car; else VEH.all.push(car);
      const g = player();
      if (g && Math.hypot(sp[0] - g.position.x, sp[1] - g.position.z) > 30) { try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: sp[0], z: sp[1] }); } catch (e) {} }
      toast('🛡️ ' + nameOf(car) + ' neuve livrée au bord du trottoir (franchise −' + money(f) + ')');
    } catch (e) { earn(f, true); console.warn('fusion eco: assurance', e); toast('🛡️ L’assurance n’a pas pu livrer : franchise remboursée'); }
    insuring = false;
  }
  function sellVeh(v) {
    const D = window.__kitDbg;
    if (D && D.car === v) { toast('Descends d’abord du véhicule'); return; }
    const p = resale(v);
    S.cars = S.cars.filter(id => id !== v._fwId);
    delete S.fuel[v._fwId];
    if (S.tune[v._fwId]) { delete S.tune[v._fwId]; try { tuneApply(v); } catch (e) {} }
    v._fwTaken = false;
    if (!v.wrecked) homeVeh(v, true);
    earn(p, true); save();
    later(300, '💵 ' + nameOf(v) + ' revendu : +' + money(p) + ' sur ton compte');
  }
  /* ------------------------------------------------ l'essence ---------------------------------- */
  // Chaque véhicule à moteur a son vrai réservoir et consomme selon la puissance que le moteur fournit
  // vraiment (environ 0,36 L par kWh pour l'essence, 0,25 L pour le gazole, plus le ralenti). Le temps du jeu
  // passe plus vite que la vraie vie : la consommation est multipliée d'autant (FUEL_K). À sec, le moteur se
  // tait (on freine toujours) : la pompe d'une station, un bidon de 10 L, ou le dépannage (touche K).
  const FUELS = {
    sp95: { name: 'SP95', price: 1.89, lkwh: 0.36 }, sp98: { name: 'SP98', price: 1.99, lkwh: 0.35 }, gazole: { name: 'Gazole', price: 1.79, lkwh: 0.25 },
  };
  // capacité du réservoir (litres) et carburant, modèle par modèle (vélos, BMX et trottinette électrique : rien)
  const TANK = {
    kia: [35, 'sp95'], hatch: [50, 'sp95'], oldcar: [55, 'sp95'], classic: [70, 'sp95'], taxi: [72, 'sp95'], police: [72, 'sp95'], volvo: [60, 'sp95'],
    pickup: [136, 'sp95'], muscle: [70, 'sp98'], nsx: [59, 'sp98'], concept: [80, 'sp98'], sport: [75, 'sp98'], ferrari: [86, 'sp98'], monster: [150, 'sp98'],
    van: [80, 'gazole'], military: [95, 'gazole'], wolverine: [380, 'gazole'],
    h2r: [17, 'sp98'], spy: [17, 'sp98'], sonic: [4, 'sp95'], jawa: [14, 'sp95'], vespa: [8.5, 'sp95'],
  };
  const FUEL_K = 6, FILL_RATE = 4, CAN_L = 10, CAN_BOX = 9, RESCUE = 35;
  const num = (v, d) => v.toFixed(d == null ? 2 : d).replace('.', ',');
  const litres = l => num(l, 1) + ' L';
  const tankOf = v => (v && isRoad(v) && TANK[keyOf(v)]) || null;
  const FU = { car: null, last: null, warn: 0, dryWarn: 0, saveT: 0, fill: null, el: null, txt: '', w: -1 };
  // le niveau d'un véhicule (fixé la première fois qu'on le regarde : le tien est sauvegardé)
  function fuelOf(v) {
    if (v._fwFuel == null) {
      const t = tankOf(v); if (!t) return 0;
      const saved = v._fwId ? S.fuel[v._fwId] : null;
      const k = v._fwSale && v._fwSale.lot ? 0.6 + Math.random() * 0.3 : v._fwId ? 0.7 : 0.3 + Math.random() * 0.6;
      v._fwFuel = typeof saved === 'number' ? clamp(saved, 0, t[0]) : Math.round(t[0] * k * 10) / 10;
      v._fwDry = v._fwFuel <= 0.0005;
    }
    return v._fwFuel;
  }
  function setFuel(v, l) {
    const t = tankOf(v); if (!t) return;
    v._fwFuel = clamp(l, 0, t[0]);
    v._fwDry = v._fwFuel <= 0.0005;
    if (v._fwId && owns(v)) { S.fuel[v._fwId] = Math.round(v._fwFuel * 10) / 10; dirty = true; }
    if (v === FU.car && v._fwFuel / t[0] > 0.15) FU.warn = 0;
  }
  function nearestStation(x, z) {
    let best = null, bd = 1e9;
    for (const b of PLACES) {
      if (b.kind !== 'fuel' || !b.pumps) continue;
      const p = L(b, b.U / 2, -b.P + 10.5), d = Math.hypot(p[0] - x, p[1] - z);
      if (d < bd) { bd = d; best = { b, x: p[0], z: p[1], d }; }
    }
    return best;
  }
  function gpsStation(pos) {
    const st = pos && nearestStation(pos.x, pos.z);
    if (st) { try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: st.x, z: st.z }); } catch (e) {} }
    return st;
  }
  // à chaque image : la consommation du véhicule où l'on est, la jauge, la panne sèche
  function fuelTick(dt) {
    const D = window.__kitDbg, car = D ? D.car : null;
    if (car !== FU.car) { if (FU.car && !car) FU.last = FU.car; FU.car = car; FU.warn = 0; FU.dryWarn = 0; }
    const t = tankOf(car);
    fuelHud(car, t);
    if (FU.fill) fillTick(dt);
    if (!t || car.wrecked) return;
    const s = car._fw, sp = s && s.spec;
    if (!sp) return;
    const idle = car._fwDry ? 0 : 0.4 + sp.kw * 0.004;            // litres par heure au ralenti
    const lph = idle + FUELS[t[1]].lkwh * Math.max(0, s.pwOut || 0) / 1000;
    const l = Math.max(0, fuelOf(car) - lph * dt / 3600 * FUEL_K);
    car._fwFuel = l;
    car._fwDry = l <= 0.0005;
    // panne sèche : prévenu une fois par montée (qu'il se vide en roulant ou qu'il soit déjà vide)
    if (car._fwDry && !FU.dryWarn) {
      FU.dryWarn = 1; sound('no');
      toast('⛽ Panne sèche ! ' + (owns(car) ? 'Touche K : le dépannage t’apporte 10 L, ou ' : car._fwCompany ? 'Touche K : la compagnie t’apporte 10 L, ou ' : '') + 'achète un bidon de 10 L dans une station (⛽ sur la carte)');
      if (!DELIV.on) gpsStation(car.position);
    } else if (!car._fwDry) FU.dryWarn = 0;
    if (l / t[0] < 0.12 && FU.warn < 1 && !car._fwDry) {
      FU.warn = 1;
      const st = DELIV.on ? nearestStation(car.position.x, car.position.z) : gpsStation(car.position);
      toast('⛽ Réserve : il reste ' + litres(l) + (st ? ' · station la plus proche à ' + dist(st.d) + (DELIV.on ? '' : ' (repère sur la carte)') : ''));
    }
    if (owns(car) && (FU.saveT -= dt) <= 0) { FU.saveT = 4; S.fuel[car._fwId] = Math.round(l * 10) / 10; dirty = true; }
  }
  // la jauge sous le compteur de vitesse
  function fuelHud(car, t) {
    const sp = document.getElementById('speed');
    if (!sp) return;
    let el = FU.el;
    if (!el || !el.isConnected) {
      el = FU.el = document.createElement('div'); el.id = 'eco-fuel'; el.hidden = true;
      el.innerHTML = '<span>⛽</span><div class="tank"><div></div></div><em></em>';
      sp.appendChild(el); FU.txt = ''; FU.w = -1;
    }
    const show = !!t && !sp.hidden;
    if (el.hidden === show) el.hidden = !show;
    if (!show) return;
    const l = fuelOf(car), k = clamp(l / t[0], 0, 1), w = Math.round(k * 200) / 2;
    if (w !== FU.w) {
      FU.w = w;
      const bar = el.children[1].firstChild;
      bar.style.width = w + '%'; bar.style.background = k < 0.12 ? '#ff5252' : k < 0.25 ? '#ffb300' : '#8fe39a';
      el.classList.toggle('low', k < 0.12);
    }
    const txt = car._fwDry ? 'VIDE' : num(l, l < 10 ? 1 : 0) + ' L';
    if (txt !== FU.txt) { FU.txt = txt; el.children[2].textContent = txt; }
  }
  // la pompe : le véhicule garé à côté (celui dont on vient de descendre de préférence), le plein payé d'avance
  function pumpCar(p) {
    const D = window.__kitDbg; if (!D || !D.vehicles) return null;
    let best = null, bd = 7;
    for (const v of D.vehicles) {
      if (v.wrecked || !tankOf(v)) continue;
      const d = Math.hypot(v.position.x - p.x, v.position.z - p.z) - (v === FU.last ? 1.5 : 0);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  function canItems() {
    if (S.can) return [{ name: 'Bidon de 10 L', desc: 'Tu portes déjà un bidon d’' + S.can + ' : verse-le d’abord (touche F près du véhicule)', priceText: '🛢️', off: 'Tu portes déjà un bidon plein', act: () => true }];
    return [['essence', 'Bidon de 10 L · essence', FUELS.sp95.price], ['gazole', 'Bidon de 10 L · gazole', FUELS.gazole.price]].map(([k, n, pr]) => {
      const price = Math.round(CAN_L * pr + CAN_BOX);
      return { name: n, desc: 'Pour une panne sèche : approche-toi du véhicule et touche F', price,
        act: () => { if (!pay(price, 'le bidon')) return true; S.can = k; save(); later(250, '🛢️ Bidon de 10 L d’' + k + ' : approche-toi d’un véhicule et touche F pour le verser'); return 'close'; } };
    });
  }
  function openPump(b, p) {
    const v = pumpCar(p), head = '⛽ Pompe ' + p.n + ' · ' + b.name.replace('Station ', '');
    if (!v) {
      PANEL.open({ title: head, sub: 'SP95 ' + num(FUELS.sp95.price) + ' · SP98 ' + num(FUELS.sp98.price) + ' · Gazole ' + num(FUELS.gazole.price) + ' $/L', color: KIND.fuel.color,
        note: 'Gare ton véhicule le long de la pompe, descends, puis reviens ici.', items: canItems().concat([{ name: 'Compris', priceText: '', act: () => 'close' }]), stay: true });
      return;
    }
    const t = tankOf(v), f = FUELS[t[1]], l = fuelOf(v), room = Math.max(0, t[0] - l), busy = !!FU.fill, comp = !!v._fwCompany;
    const item = (q, name) => ({ name, desc: litres(q) + ' de ' + f.name + (comp ? ' · carte carburant de la compagnie' : ' à ' + num(f.price) + ' $/L'),
      price: comp ? null : Math.max(1, Math.round(q * f.price)), priceText: comp ? '🚕 payé' : undefined,
      off: busy ? 'Un plein est déjà en cours' : q < 0.5 ? 'Le réservoir est plein' : false, act: () => { startFill(v, p, q, f); return 'close'; } });
    const items = [item(room, 'Faire le plein')];
    for (const q of [5, 10, 20]) if (q < room - 1) items.push(item(q, '+' + q + ' L'));
    PANEL.open({ title: head, sub: nameOf(v) + ' · ' + f.name + ' · réservoir ' + litres(l) + ' / ' + t[0] + ' L' + (comp ? ' · la compagnie de taxis paie' : ''), color: KIND.fuel.color, items: items.concat(canItems()), stay: true });
  }
  function startFill(v, p, q, f) {
    const comp = !!v._fwCompany, price = comp ? 0 : Math.max(1, Math.round(q * f.price));
    if (!comp && !pay(price, 'le carburant')) return;
    FU.fill = { v, p, total: q, done: 0, f, price, comp };
  }
  function fillTick(dt) {
    const F0 = FU.fill, v = F0.v;
    const away = v.wrecked || Math.hypot(v.position.x - F0.p.x, v.position.z - F0.p.z) > 9;
    if (!away) {
      const d = Math.min(F0.total - F0.done, FILL_RATE * dt);
      F0.done += d; setFuel(v, fuelOf(v) + d);
      HUD.bar('⛽ ' + F0.f.name + ' : ' + litres(F0.done) + ' / ' + litres(F0.total) + ' · ' + (F0.comp ? 'carte de la compagnie' : money(F0.price)), F0.done / Math.max(0.01, F0.total));
    }
    if (!away && F0.done < F0.total - 1e-6) return;
    FU.fill = null; HUD.bar(null);
    if (away) {
      const back = F0.comp ? 0 : Math.round((F0.total - F0.done) * F0.f.price);
      if (back > 0) { S.cash += back; changed(back); }
      toast('⛽ Plein interrompu : ' + litres(F0.done) + ' servis' + (back > 0 ? ', ' + money(back) + ' remboursés' : ''));
    } else { sound('cash'); toast('⛽ ' + nameOf(v) + ' : ' + litres(F0.done) + ' de ' + F0.f.name + (F0.comp ? ' (payé par la compagnie)' : ' (−' + money(F0.price) + ')')); }
  }
  // le bidon : touche F près d'un véhicule qui n'est pas plein
  const CAN_SPOT = { key: 'can', label: '🛢️ Verser le bidon dans le réservoir', r: 3.2, go: null };
  function canSpot(x, z) {
    if (!S.can) return null;
    const D = window.__kitDbg; if (!D || !D.vehicles || D.car) return null;
    let best = null, bd = 3.2;
    for (const v of D.vehicles) {
      const t = tankOf(v); if (!t || v.wrecked) continue;
      const d = Math.hypot(v.position.x - x, v.position.z - z);
      if (d < bd && fuelOf(v) < t[0] - 0.5) { bd = d; best = v; }
    }
    if (!best) return null;
    CAN_SPOT.go = () => pourCan(best);
    return CAN_SPOT;
  }
  function pourCan(v) {
    const t = tankOf(v); if (!t || !S.can) return;
    if ((t[1] === 'gazole') !== (S.can === 'gazole')) {
      sound('no');
      toast('⚠️ Mauvais carburant : ' + nameOf(v) + ' roule ' + (t[1] === 'gazole' ? 'au gazole' : 'à l’essence') + ', ton bidon contient de l’' + S.can);
      return;
    }
    const q = Math.min(CAN_L, t[0] - fuelOf(v));
    setFuel(v, fuelOf(v) + q); S.can = ''; save(); sound('pay');
    toast('🛢️ ' + litres(q) + ' versés · ' + nameOf(v) + ' : ' + litres(fuelOf(v)) + ' dans le réservoir');
  }
  // le dépannage (tes véhicules, touche K) : 10 L apportés où qu'il soit
  function rescue(v) {
    const t = tankOf(v); if (!t) return;
    const f = FUELS[t[1]], q = Math.min(CAN_L, t[0] - fuelOf(v)), price = Math.round(q * f.price + RESCUE);
    if (!pay(price, 'le dépannage')) return;
    setFuel(v, fuelOf(v) + q);
    toast('⛽ Dépannage : ' + litres(q) + ' de ' + f.name + ' dans ' + nameOf(v) + ' (−' + money(price) + ')');
  }
  // le dépanneur appelé au téléphone (fusion/phone.js) : le véhicule où l'on est, ou celui qu'on vient de quitter (à moins de 40 m)
  function assistCar() {
    const D = window.__kitDbg, g = player(), p = g && g.position;
    let v = D && D.car;
    if (!v && FU.last && p && FU.last.position && Math.hypot(FU.last.position.x - p.x, FU.last.position.z - p.z) < 40) v = FU.last;
    return v && isRoad(v) ? v : null;
  }
  const assistRepairCost = v => Math.round(repairCost(v) * 1.25 + RESCUE);    // un peu plus cher qu'au garage : il se déplace
  function assistInfo() {
    const v = assistCar(); if (!v) return null;
    const D = window.__kitDbg, t = tankOf(v), f = t ? FUELS[t[1]] : null, q = t ? Math.max(0, Math.min(CAN_L, t[0] - fuelOf(v))) : 0;
    return {
      name: nameOf(v), id: v._fwId || null, inside: !!(D && D.car === v), road: true, wrecked: !!v.wrecked,
      fuel: t ? Math.round(fuelOf(v) * 10) / 10 : null, cap: t ? t[0] : null, fuelName: f ? f.name : '', fuelPrice: f ? f.price : 0,
      fuelL: Math.round(q * 10) / 10, fuelCost: t ? Math.round(q * f.price + RESCUE) : 0,
      dmg: Math.round(clamp(+v.damage || 0, 0, 1) * 100) / 100, canRepair: typeof v.repair === 'function' && !v.wrecked, repairCost: assistRepairCost(v),
    };
  }
  function assistFuel() {
    const v = assistCar(); if (!v || v.wrecked || !tankOf(v)) return false;
    const before = fuelOf(v); rescue(v);
    return fuelOf(v) > before;
  }
  function assistRepair() {
    const v = assistCar(); if (!v || v.wrecked || typeof v.repair !== 'function') return false;
    const p = assistRepairCost(v);
    if (!pay(p, 'le dépannage')) return false;
    try { v.repair(); } catch (e) { console.warn('fusion eco: dépannage', e); }
    toast('🔧 Dépannage : ' + nameOf(v) + ' réparé sur place (−' + money(p) + ')');
    return true;
  }
  // la boutique de la station : café, boissons, en-cas, bidons ; une commande à livrer ; la caisse
  const SHOP = [
    { n: 'Café à emporter', d: '+4 santé', p: 2, hp: 4, e: 15 }, { n: 'Bouteille d’eau', d: '+4 santé', p: 2, hp: 4, f: 3, e: 3 }, { n: 'Boisson énergisante', d: '+6 santé', p: 3, hp: 6, e: 30 },
    { n: 'Barre chocolatée', d: '+6 santé', p: 2, hp: 6, f: 10, e: 4 }, { n: 'Hot-dog', d: '+18 santé', p: 5, hp: 18, f: 35 }, { n: 'Sandwich', d: '+16 santé', p: 6, hp: 16, f: 35 },
  ];
  function openStation(b) {
    const items = SHOP.map(it => ({ name: it.n, desc: it.d + needsTxt(it), price: it.p, act: () => { if (!pay(it.p, it.n)) return true; heal(it.hp); feed(it.f, it.e); toast('⛽ ' + it.n + ' : −' + money(it.p)); return true; } }));
    for (const it of canItems()) items.push(it);
    const job = deliveryItem(b);
    if (job) items.push(job);
    items.push(robItem(b, 400 + Math.round(rnd() * 900), 2, 'la caisse'));
    PANEL.open({ title: b.name, sub: 'Boutique 24h/24 · le carburant se paie à la pompe', color: KIND.fuel.color, items, stay: true, note: needsNote() });
  }

  /* ------------------------------------------------ l'atelier de préparation ------------------- */
  // L'Atelier CHROME prépare tes véhicules : peinture (14 teintes métallisées), moteur (3 niveaux), freins,
  // pneus, boîte à passages rapides, réparation. Entre avec ton véhicule et arrête-toi (ou parle au comptoir).
  // La préparation est gardée par véhicule (S.tune) ; fusion/drive.js l'applique (puissance, freinage,
  // adhérence, passages de rapports). Peinture : le matériau « paint » des voitures du kit, ou la case de
  // couleur de la carrosserie dans la texture « palette » des modèles GLB, copiée pour ce véhicule seulement.
  const TUNE_COLORS = [['Blanc glacier', '#f2f4f5'], ['Gris argent', '#b5bcc2'], ['Gris graphite', '#3b4045'], ['Noir intense', '#0c0d0f'],
    ['Rouge course', '#c1121f'], ['Bordeaux', '#6b0f1a'], ['Orange cuivre', '#d9661f'], ['Jaune soleil', '#f5c400'], ['Vert anglais', '#0f4d2c'],
    ['Vert acide', '#7cc63f'], ['Bleu nuit', '#15233f'], ['Bleu électrique', '#1d62d6'], ['Violet', '#5a2a82'], ['Rose bonbon', '#e75480']];
  const TUNE_PARTS = {
    e: { name: 'Moteur', icon: '⚙️', lv: [['Niveau 1 · admission et échappement sport', '+10 % de puissance', 2000], ['Niveau 2 · reprogrammation et turbo', '+20 % de puissance', 5000], ['Niveau 3 · préparation course', '+30 % de puissance', 10000]] },
    b: { name: 'Freins', icon: '🛑', lv: [['Freins sport · disques ventilés', '+15 % de freinage', 1200], ['Freins course · étriers 6 pistons', '+30 % de freinage', 3000]] },
    t: { name: 'Pneus', icon: '🛞', lv: [['Pneus sport', '+5 % d’adhérence', 800], ['Pneus semi-slicks', '+10 % d’adhérence', 2200]] },
    g: { name: 'Boîte de vitesses', icon: '⚡', lv: [['Boîte à passages rapides', 'Rapports passés 40 % plus vite', 2500]] },
  };
  const PAINT_K = 900;
  // la couleur de la carrosserie dans la palette de chaque modèle GLB (relevée sur les modèles du jeu)
  const PAL_BODY = { hatch: [247, 189, 0], sport: [249, 189, 0], classic: [5, 84, 146], muscle: [111, 162, 113], pickup: [176, 120, 0], monster: [109, 162, 115], van: [201, 201, 201], military: [41, 41, 41] };
  const TU = { car: null, shown: false, err: 0 };
  const tuneK = v => clamp((v && v._fwSale ? v._fwSale.price : 30000) / 50000, 0.5, 5);
  const tunePrice = (v, base) => Math.max(50, Math.round(base * tuneK(v) / 50) * 50);
  const tuneOf = v => (v && v._fwId && S.tune[v._fwId]) || null;
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const colorName = h => { const c = TUNE_COLORS.find(q => q[1] === h); return c ? c[0] : h; };
  const repairCost = v => Math.round(150 + clamp(v && v.damage || 0, 0, 1) * 2350);
  function carMeshes(v) { const R = v && (v.root || v.chassis); return R && R.getChildMeshes ? R.getChildMeshes(false) : []; }
  function tunable(v) { const Dr = window.__fwDrive; return !!(v && ((v._fw && v._fw.spec) || (Dr && Dr.R && Dr.R[keyOf(v)]))); }
  function hasEngine(v) { const Dr = window.__fwDrive, sp = (v && v._fw && v._fw.spec) || (Dr && Dr.R && Dr.R[keyOf(v)]); return !!(sp && !sp.human && !sp.electric); }
  function paintKind(v) {
    if (v._fwPK !== undefined) return v._fwPK;
    const ms = carMeshes(v), tex = m => !!(m.material.albedoTexture || m.material.diffuseTexture);
    let k = null;
    if (PAL_BODY[keyOf(v)] && ms.some(m => m.material && m.material.name === 'Color' && tex(m))) k = 'pal';
    else if (ms.some(m => m.material && m.material.name === 'paint' && !tex(m))) k = 'mat';
    return (v._fwPK = k);
  }
  function paintApply(v, hex) {
    hex = hex || '';
    if (!paintKind(v) || (v._fwPaintNow || '') === hex) return;
    v._fwPaintNow = hex;
    if (v._fwPK === 'mat') {
      for (const m of carMeshes(v)) {
        const mt = m.material; if (!mt || mt.name !== 'paint') continue;
        const col = mt.albedoColor || mt.diffuseColor; if (!col) continue;
        if (!mt._fwOrig) mt._fwOrig = col.clone();
        col.copyFrom(hex ? B.Ie.FromHexString(hex).toLinearSpace() : mt._fwOrig);
      }
    } else palPaint(v, hex).catch(e => { if (TU.err++ < 3) console.warn('fusion eco: peinture', e); });
    // les débris de carrosserie (fusion/drive.js) prennent la nouvelle couleur
    if (v._fw) v._fw.paint = hex ? hexRgb(hex).map(q => q / 255) : null;
  }
  // la palette : on lit la texture une fois, on repère les texels de la carrosserie, on en fait une copie repeinte
  async function palPaint(v, hex) {
    let P = v._fwPal;
    if (!P) {
      const ms = carMeshes(v).filter(m => m.material && m.material.name === 'Color');
      const mt = ms.length && ms[0].material, tx = mt && (mt.albedoTexture || mt.diffuseTexture);
      if (!tx || !tx.readPixels) return;
      P = v._fwPal = { ms, base: mt, tx, busy: null };
    }
    if (!hex) { for (const m of P.ms) m.material = P.base; return; }
    if (!P.idx) {
      P.busy = P.busy || (async () => {
        const sz = P.tx.getSize(), W = sz.width, H = sz.height, px = await P.tx.readPixels();
        if (!px || px.length < W * H * 4 || !(px instanceof Uint8Array || px instanceof Uint8ClampedArray)) throw new Error('palette illisible');
        const body = PAL_BODY[keyOf(v)], idx = [];
        for (let o = 0; o < W * H * 4; o += 4) if (Math.abs(px[o] - body[0]) <= 6 && Math.abs(px[o + 1] - body[1]) <= 6 && Math.abs(px[o + 2] - body[2]) <= 6) idx.push(o);
        if (!idx.length) throw new Error('carrosserie introuvable dans la palette');
        P.W = W; P.H = H; P.px = px; P.idx = idx;
      })();
      await P.busy;
    }
    if ((v._fwPaintNow || '') !== hex) return;            // une autre teinte a été choisie entre-temps
    if (!P.dt) {
      P.dt = new B.zo('ec_pal_' + (v._fwId || 'v'), { width: P.W, height: P.H }, scene, true);
      for (const k of ['wrapU', 'wrapV', 'uScale', 'vScale', 'uOffset', 'vOffset', 'coordinatesIndex', 'level']) if (P.tx[k] !== undefined) P.dt[k] = P.tx[k];
      P.mat = P.base.clone('Color');
      if (P.base.albedoTexture) P.mat.albedoTexture = P.dt; else P.mat.diffuseTexture = P.dt;
    }
    const ctx = P.dt.getContext(), img = P.img || (P.img = ctx.createImageData(P.W, P.H)), d = img.data, c = hexRgb(hex);
    d.set(P.px);
    for (const o of P.idx) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; }
    ctx.putImageData(img, 0, 0); P.dt.update(false);
    for (const m of P.ms) m.material = P.mat;
    P.hex = hex;
  }
  // applique la préparation enregistrée (moteur, freins, pneus, boîte, peinture) à un véhicule
  function tuneApply(v) {
    if (!v) return;
    const t = tuneOf(v), Dr = window.__fwDrive;
    v._fwTune = t && (t.e || t.b || t.t || t.g) ? { e: t.e, b: t.b, t: t.t, g: t.g } : null;
    if (Dr && Dr.tune) Dr.tune(v, v._fwTune);
    paintApply(v, t ? t.c : '');
  }
  function tuneSet(v, k, val) {
    const id = v._fwId; if (!id) return;
    const t = S.tune[id] || (S.tune[id] = { c: '', e: 0, b: 0, t: 0, g: 0 });
    t[k] = val;
    if (!t.c && !t.e && !t.b && !t.t && !t.g) delete S.tune[id];
    dirty = true; tuneApply(v);
  }
  function tuneBuy(v, k, val, price, label) {
    if (!pay(price, 'l’atelier')) return false;
    tuneSet(v, k, val);
    toast('🔧 ' + label + ' · ' + nameOf(v) + ' (−' + money(price) + ')');
    return true;
  }
  function tuneText(v) {
    const t = tuneOf(v), a = [];
    if (t && t.c) a.push('🎨 ' + colorName(t.c));
    if (t && t.e) a.push('moteur ' + t.e + '/3');
    if (t && t.b) a.push('freins ' + t.b + '/2');
    if (t && t.t) a.push('pneus ' + t.t + '/2');
    if (t && t.g) a.push('boîte rapide');
    return a.length ? a.join(' · ') : 'd’origine';
  }
  // le véhicule à préparer : celui où tu es, sinon le tien le plus proche dans l'atelier
  function tuneCandidate(b) {
    const D = window.__kitDbg, g = player(), p = g && g.position;
    if (D && D.car) return D.car;
    let best = null, bd = 1e9;
    for (const v of (D && D.vehicles) || []) {
      if (!v.position || !inRect(b.r, v.position.x, v.position.z, 1.5)) continue;
      const sc = (p ? Math.hypot(v.position.x - p.x, v.position.z - p.z) : 0) - (owns(v) ? 1000 : 0);
      if (sc < bd) { bd = sc; best = v; }
    }
    return best;
  }
  const TUNE_HEAD = '🔧 Atelier CHROME';
  function tuneNote(note) { PANEL.open({ title: TUNE_HEAD, sub: 'Préparation · peinture · carrosserie', color: KIND.tuning.color, note, items: [{ name: 'Compris', priceText: '', act: () => 'close' }] }); }
  function openTuning(b, v) {
    v = v || tuneCandidate(b);
    if (!v) return tuneNote('Amène un de tes véhicules dans l’atelier, par l’une des deux grandes portes, et arrête-toi : le chef d’atelier s’en occupe. Les tarifs sont affichés sur la cabine de peinture.');
    if (!tunable(v)) return tuneNote('On ne prépare ici que les voitures et les motos.');
    if (!owns(v)) return tuneNote(nameOf(v) + ' n’est pas à toi : l’atelier ne touche qu’aux véhicules dont tu as les papiers. Achète-le (concession) ou amène un de tes véhicules.');
    if (v.wrecked) return tuneNote(nameOf(v) + ' est une épave : l’assurance t’en livre un neuf (touche K, Mes véhicules).');
    const t = tuneOf(v) || {}, items = [], pk = paintKind(v);
    items.push({ name: '🎨 Peinture', desc: pk ? (t.c ? 'Actuelle : ' + colorName(t.c) : 'Couleur d’origine') + ' · ' + money(tunePrice(v, PAINT_K)) : 'Ce modèle garde sa livrée d’origine', priceText: '›', off: pk ? false : 'Ce modèle garde sa livrée d’origine', act: () => { setTimeout(() => openPaint(b, v), 30); return 'close'; } });
    for (const k of ['e', 'b', 't', 'g']) {
      const P = TUNE_PARTS[k], cur = t[k] | 0, noEng = (k === 'e' || k === 'g') && !hasEngine(v);
      items.push({ name: P.icon + ' ' + P.name, desc: noEng ? 'Pas de moteur à préparer' : cur ? P.lv[cur - 1][0] + ' · ' + P.lv[cur - 1][1] : 'D’origine', priceText: '›', off: noEng ? 'Pas de moteur à préparer sur ce véhicule' : false, act: () => { setTimeout(() => openPart(b, v, k), 30); return 'close'; } });
    }
    if ((v.damage || 0) > 0.02) items.push({ name: '🔧 Réparation complète', desc: 'Carrosserie, moteur, vitres et phares', price: repairCost(v), act: () => { if (!pay(repairCost(v), 'la réparation')) return true; if (v.repair) v.repair(); toast('🔧 ' + nameOf(v) + ' réparé'); setTimeout(() => openTuning(b, v), 30); return 'close'; } });
    if (tuneOf(v)) items.push({ name: '↩️ Tout remettre d’origine', desc: 'Pièces et peinture d’usine (sans remboursement)', priceText: '0 $', red: true, act: () => { delete S.tune[v._fwId]; dirty = true; tuneApply(v); toast('↩️ ' + nameOf(v) + ' remis d’origine'); setTimeout(() => openTuning(b, v), 30); return 'close'; } });
    items.push({ name: 'Terminé', priceText: '', act: () => 'close' });
    PANEL.open({ title: TUNE_HEAD + ' · ' + nameOf(v), sub: 'Préparation : ' + tuneText(v), color: KIND.tuning.color, items, stay: true });
  }
  function openPaint(b, v) {
    const t = tuneOf(v) || {}, price = tunePrice(v, PAINT_K), items = [];
    const back = () => { setTimeout(() => openPaint(b, v), 30); return 'close'; };
    items.push({ name: 'Couleur d’origine', desc: t.c ? 'Revenir à la teinte d’usine' : 'Sa couleur actuelle', price: t.c ? price : null, priceText: t.c ? null : '✓', off: t.c ? false : 'C’est déjà sa couleur d’origine', act: () => { tuneBuy(v, 'c', '', price, 'Peinture d’origine'); return back(); } });
    for (const [n, h] of TUNE_COLORS) items.push({ name: n, desc: 'Peinture métallisée et vernis', price: t.c === h ? null : price, priceText: t.c === h ? '✓' : null, off: t.c === h ? 'C’est déjà sa couleur' : false, act: () => { tuneBuy(v, 'c', h, price, 'Peinture ' + n.toLowerCase()); return back(); } });
    items.push({ name: '‹ Retour', priceText: '', act: () => { setTimeout(() => openTuning(b, v), 30); return 'close'; } });
    PANEL.open({ title: '🎨 Peinture · ' + nameOf(v), sub: t.c ? 'Actuelle : ' + colorName(t.c) : 'Couleur d’origine', color: KIND.tuning.color, items, stay: true });
  }
  function openPart(b, v, k) {
    const P = TUNE_PARTS[k], t = tuneOf(v) || {}, cur = t[k] | 0, items = [];
    const back = () => { setTimeout(() => openPart(b, v, k), 30); return 'close'; };
    P.lv.forEach(([n, d, base], i) => {
      const lvl = i + 1, price = tunePrice(v, base), have = cur >= lvl;
      items.push({ name: n, desc: d + (cur === lvl ? ' · installé' : ''), price: have ? null : price, priceText: have ? '✓' : null, off: have ? (cur === lvl ? 'Déjà installé' : 'Un niveau au-dessus est déjà installé') : false, act: () => { tuneBuy(v, k, lvl, price, P.name + ' : ' + n.split(' · ')[0].toLowerCase()); return back(); } });
    });
    if (cur) items.push({ name: 'Remonter les pièces d’origine', desc: 'Sans remboursement', priceText: '0 $', red: true, act: () => { tuneSet(v, k, 0); toast('↩️ ' + P.name + ' d’origine · ' + nameOf(v)); return back(); } });
    items.push({ name: '‹ Retour', priceText: '', act: () => { setTimeout(() => openTuning(b, v), 30); return 'close'; } });
    PANEL.open({ title: P.icon + ' ' + P.name + ' · ' + nameOf(v), sub: cur ? 'Installé : ' + P.lv[cur - 1][0] : 'D’origine', color: KIND.tuning.color, items, stay: true });
  }
  // en voiture : arrêté dans l'atelier, le chef d'atelier vient te voir (une fois par entrée) ; près de l'atelier, un conseil
  function tuneTick(hud) {
    const D = window.__kitDbg, car = D && D.car, cp = car && car.position;
    const shop = cp ? PLACES.find(b => b.kind === 'tuning' && b.r && inRect(b.r, cp.x, cp.z)) : null;
    if (!shop) {
      TU.car = null; TU.shown = false;
      if (hud && !hud.hint && cp && owns(car) && tunable(car)) {
        const near = PLACES.find(b => b.kind === 'tuning' && b.r && inRect(b.r, cp.x, cp.z, 22));
        if (near) hud.hint = '🔧 Atelier CHROME : entre par une grande porte et arrête-toi pour préparer ' + nameOf(car);
      }
      return;
    }
    if (TU.car !== car) { TU.car = car; TU.shown = false; }
    if (PANEL.isOpen) return;
    if (TU.shown) { if (hud && !hud.hint) hud.hint = '🔧 Atelier CHROME : pour rouvrir le menu, ressors et reviens, ou va au comptoir à pied'; return; }
    if (Math.abs(car.speed || 0) > 0.7) return;
    TU.shown = true;
    openTuning(shop, car);
  }
  // la touche K et le bouton 🔑 : tes véhicules
  const overlay = () => ['minigame', 'loading', 'bigmap', 'pause', 'help', 'charsel', 'dressing', 'wheel', 'bodyhelp'].some(id => { const e = document.getElementById(id); return !!e && !e.hidden; });
  function keysOk() { const h = document.getElementById('hud'), g = player(); return built && !!h && !h.hidden && !PANEL.isOpen && !overlay() && !sleeping && !!(g && g.alive !== false); }
  function keysInit() {
    const btn = document.createElement('button');
    btn.id = 'eco-keys'; btn.type = 'button'; btn.textContent = '🔑'; btn.hidden = true;
    btn.setAttribute('aria-label', 'Mes véhicules (K)'); btn.title = 'Mes véhicules (K)';
    btn.addEventListener('pointerdown', e => e.stopPropagation());
    btn.addEventListener('click', e => { e.stopPropagation(); if (keysOk()) openGarage(); });
    document.body.appendChild(btn);
    window.addEventListener('keydown', e => {
      if (e.code !== 'KeyK' || e.repeat || !keysOk()) return;
      const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      e.preventDefault(); openGarage();
    });
  }
  function keysSync(dt) {
    if ((VEH.keysT -= dt) > 0) return;
    VEH.keysT = 0.4;
    const btn = document.getElementById('eco-keys'); if (!btn) return;
    const h = document.getElementById('hud'), show = !!h && !h.hidden && !overlay() && !PANEL.isOpen;
    if (btn.hidden === show) btn.hidden = !show;
  }

  /* ------------------------------------------------ un métier : chauffeur de taxi --------------- */
  // La station de taxis de l'avenue (🚕 sur la carte) : deux taxis de la compagnie attendent le long du trottoir.
  // Monter dans l'un d'eux, c'est prendre le service : la compagnie garde 30 % des courses et paie l'essence.
  // Avec ta propre voiture : touche K, « Courses VTC » (la plateforme garde 20 %) ; avec ton propre taxi (à la
  // concession) : aucune commission. Le central envoie une course : un client attend au bord du trottoir (GPS).
  // Arrête-toi près de lui : il marche jusqu'à la portière arrière et monte. Le compteur tourne avec les mètres
  // parcourus (tarif de nuit +25 %). Les chocs, les freinages brusques, les excès de vitesse, les feux rouges et les
  // détours font baisser la note (étoiles) et le pourboire ; renverser quelqu'un ou être recherché par la police, et
  // le client descend sans payer. À l'arrivée, arrête-toi le long du trottoir : il paie, descend et s'en va à pied.
  const TAXI = {
    bays: [[-4.8, 47.6], [-4.8, 55.2]], yaw: Math.PI,       // la station : file le long du trottoir ouest de l'avenue
    box: [-8.62, 49.3],                                       // la borne d'appel
    base: 40, rate: 0.6, night: 1.25, com: { company: 0.3, vtc: 0.2, own: 0 },
    modeName: { company: 'taxi de la compagnie', vtc: 'VTC', own: 'ton taxi' },
  };
  const TX = { on: false, mode: '', car: null, ride: null, next: 0, fleet: [], made: false, fleetT: 0, shift: { n: 0, earned: 0 }, err: 0, offCar: null };
  const starsTxt = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const nightNow = () => { const O = window.__fwOmega; return !!(O && O.period === 2); };
  // comme les vraies plateformes : une voiture à 4 portes (pas de moto, de supercar à 2 places ni de monster truck)
  const VTC_CARS = ['kia', 'hatch', 'oldcar', 'classic', 'taxi', 'van', 'pickup'];
  const vtcOk = v => !!(v && isRoad(v) && owns(v) && !v.wrecked && VTC_CARS.indexOf(keyOf(v)) >= 0);
  const taxiModeOf = v => !v ? '' : v._fwCompany ? 'company' : vtcOk(v) ? (keyOf(v) === 'taxi' ? 'own' : 'vtc') : '';
  // les deux taxis de la compagnie, garés à la station (une fois le monde prêt)
  async function taxiFleet() {
    const K = window.__kitV, D = window.__kitDbg;
    if (TX.made || !K || !K.xl || !D || !Array.isArray(D.vehicles)) return;
    TX.made = true;
    for (const [x, z] of TAXI.bays) {
      try { TX.fleet.push(await taxiNew(x, z)); } catch (e) { console.warn('fusion eco: taxi de la compagnie', e); }
    }
  }
  async function taxiNew(x, z) {
    const K = window.__kitV, D = window.__kitDbg;
    const car = await K.xl.create(scene, B.shadow, 'taxi', x, z, TAXI.yaw);
    car.onCrash = dv => { if (D.car === car) { const a = D.cam; if (a) a.shake = Math.max(a.shake || 0, Math.min(1, dv / 15)); const g = player(); if (dv > 8 && g && g.crashHurt) g.crashHurt((dv - 8) * 4); } };
    car.onExplode = () => { const g = player(); if (D.car === car && window.__press) { window.__press('KeyF'); if (g && g.crashHurt) g.crashHurt(150); } };
    D.vehicles.push(car);
    Object.assign(car, { _fwSeen: true, _fwCompany: true, _fwBay: [x, z] });
    const t = tankOf(car); if (t) setFuel(car, t[0]);
    return car;
  }
  // service fini : les taxis de la compagnie retournent à la station (quand on ne les voit plus de près)
  function taxiReturn(pos) {
    const D = window.__kitDbg;
    TX.fleet.forEach((car, i) => {
      const [x, z] = car._fwBay;
      if (D.car === car || Math.hypot(car.position.x - x, car.position.z - z) < 1.5) return;
      if (Math.hypot(pos.x - car.position.x, pos.z - car.position.z) < 80 || Math.hypot(pos.x - x, pos.z - z) < 80) return;
      if (car.wrecked) {
        if (car._fwRenew) return;
        car._fwRenew = true;
        taxiNew(x, z).then(n => { TX.fleet[i] = n; }).catch(e => console.warn('fusion eco: taxi de la compagnie', e));
        return;
      }
      try { doorsShut(car); if (car.damage && car.damage.repair) car.damage.repair(); if (car.repair) car.repair(); car.teleport(x, z, TAXI.yaw); } catch (e) { console.warn('fusion eco: taxi', e); }
      const t = tankOf(car); if (t) setFuel(car, t[0]);
    });
  }
  // les endroits connus de la ville où l'on peut prendre ou déposer un client (sur les routes reliées à la station)
  let TX_SPOTS = null;
  function taxiSpots() {
    if (TX_SPOTS) return TX_SPOTS;
    const T = window.__fwTraffic;
    if (!T || !T.compOf || T.compOf(TAXI.bays[0][0], TAXI.bays[0][1]) < 0) return [];
    const home = T.compOf(TAXI.bays[0][0], TAXI.bays[0][1]), out = [];
    const add = (name, x, z) => {
      const st = TAXI_AT[name];
      if (st) { if (!out.some(q => q.name === name) && T.compOf(st.x, st.z) === home) out.push({ name, x: st.x, z: st.z, stop: st }); return; }
      if (!name || Math.hypot(x - TAXI.bays[0][0], z - TAXI.bays[0][1]) < 40 || out.some(q => Math.hypot(q.x - x, q.z - z) < 25)) return;
      if (T.compOf(x, z) === home) out.push({ name, x, z });
    };
    for (const b of PLACES) if (b.du0 != null) { const p = doorPt(b); add(b.name, p[0], p[1]); }
    for (const Lt of LOTS) if (Lt.b) add(Lt.name.split(' · ')[0], (Lt.b.r[0] + Lt.b.r[2]) / 2, (Lt.b.r[1] + Lt.b.r[3]) / 2);
    for (const ic of (B.ar && B.ar.icons) || []) if (ic.name && !/Épave|Station de taxis|Arrêt de bus|Objectif/.test(ic.name)) add(ic.name, ic.x, ic.z);
    return (TX_SPOTS = out);
  }
  // les arrêts dessinés à la main, là où il n'y a pas de trottoir : l'aéroport (son icône est au milieu de la piste)
  // se dessert au bord du tarmac près de la tour de contrôle (piste z 255-285, tarmac x −260…−170 / z 210…255,
  // tour x −210…−204 / z 200…206), à l'est du blindé et du char garés devant elle (x −190 et −205, z 216) ;
  // l'aéroclub sur le tarmac devant la porte de son kiosque (porte au nord, z 214,5) ;
  // le taxi roule vers l'est, le client attend côté passager
  const TAXI_AT = {
    'Aéroport': { x: -182, z: 211.2, cap: Math.PI / 2, wx: -182, wz: 208.7, face: 0, hand: true },
    'Aéroclub': { x: -252.5, z: 217.8, cap: Math.PI / 2, wx: -252.5, wz: 215.3, face: 0, hand: true },
  };
  // un arrêt au bord du trottoir près d'un endroit : la voiture le long du trottoir, le client sur le trottoir, rien entre les deux
  // (jamais sur une chaussée : l'entrée d'une rue sans feux, une place…)
  let ROADS = null;
  const onRoad = (x, z, m) => {
    if (!ROADS) ROADS = ((B.ar && B.ar.roads) || []).map(r => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]);
    return ROADS.some(r => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m);
  };
  // le client a un vrai sol sous les pieds, et rien entre lui et la portière (lampadaire, muret, barrière…)
  function stopClear(c) {
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    if (!pe || !pe.raycast) return true;
    const g = pe.raycast(new V(c.wx, 30, c.wz), new V(c.wx, -5, c.wz)), gy = g && g.hasHit ? g.hitPointWorld.y : null;
    if (gy == null || gy < -0.3 || gy > 0.6) return false;               // sous un toit, dans l'eau…
    for (const h of [0.5, 1.1]) { const r = pe.raycast(new V(c.wx, gy + h, c.wz), new V(c.x, gy + h, c.z)); if (r && r.hasHit) return false; }
    for (const [ax, az] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const r = pe.raycast(new V(c.wx, gy + 1, c.wz), new V(c.wx + ax, gy + 1, c.wz + az)); if (r && r.hasHit) return false; }
    return true;
  }
  function taxiStop(sp, avoid) {
    const T = window.__fwTraffic;
    if (!T || !T.curbStops) return null;
    if (sp.stop) {
      const c = sp.stop, D = window.__kitDbg;
      if (avoid && Math.hypot(c.x - avoid.x, c.z - avoid.z) < 60) return null;
      if (D && D.vehicles && D.vehicles.some(v => v !== D.car && !v.wrecked && Math.hypot(v.position.x - c.x, v.position.z - c.z) < 5.5)) return null;   // une voiture garée là
      return stopClear(c) ? c : null;
    }
    for (const c of T.curbStops(sp.x, sp.z, 1.0, 0, 50, 10)) {
      if (avoid && Math.hypot(c.x - avoid.x, c.z - avoid.z) < 60) continue;
      if (TAXI.bays.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < 14)) continue;
      if (onRoad(c.wx, c.wz, 0.4) || !onRoad(c.x, c.z, 0)) continue;
      if (stopClear(c)) return c;
    }
    return null;
  }
  // une course : un client à prendre (plutôt pas trop loin de toi) et une destination à plus de 220 m
  function taxiPick(from) {
    const T = window.__fwTraffic, spots = taxiSpots().slice();
    if (!T || spots.length < 2) return null;
    let pool = spots.filter(q => { const d = Math.hypot(q.x - from.x, q.z - from.z); return d > 110 && d < 650; });
    if (!pool.length) pool = spots.filter(q => Math.hypot(q.x - from.x, q.z - from.z) > 60);
    for (let k = 0; k < 8 && pool.length; k++) {
      const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], pick = taxiStop(a, null);
      if (!pick) continue;
      const to = spots.filter(q => q !== a && Math.hypot(q.x - a.x, q.z - a.z) > 220);
      for (let j = 0; j < 8 && to.length; j++) {
        const b = to.splice(Math.floor(Math.random() * to.length), 1)[0], drop = taxiStop(b, pick);
        if (!drop) continue;
        const len = T.route(pick.x, pick.z, drop.x, drop.z);
        if (len && len >= 200) return { from: a, to: b, pick, drop, len };
      }
    }
    return null;
  }
  const taxiFare = r => Math.round((TAXI.base + TAXI.rate * Math.min(r.odo, r.len * 1.6)) * (r.night ? TAXI.night : 1));
  // la portière arrière, côté trottoir (le côté où se trouve le point donné)
  // (le client se met juste derrière la portière arrière ouverte, quand le modèle en a une)
  function taxiDoor(car, nx, nz) {
    const yaw = car.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const p = car.position, side = (nx - p.x) * rx + (nz - p.z) * rz >= 0 ? 1 : -1, off = (car.size ? car.size[0] / 2 : 0.95) + 0.45;
    const rd = rearDoor(car, side), back = rd ? 0.15 - rd.fc : 0.55;
    return { x: p.x + rx * side * off - fx * back, z: p.z + rz * side * off - fz * back, face: Math.atan2(-rx * side, -rz * side), side };
  }
  // la portière arrière d'un côté (+1 droite, −1 gauche) : la plus en arrière des portes de ce côté, s'il y en a deux
  // (taxi, police) ; repère de la voiture : lat (vers la droite), up, fwd (vers l'avant)
  function rearDoor(car, side) {
    const key = side > 0 ? 'r' : 'l';
    if (!car._fwRear) car._fwRear = {};
    if (key in car._fwRear) return car._fwRear[key];
    let res = null;
    try {
      const root = car.root, p = car.position, yaw = car.yaw || 0;
      const f = [Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), -Math.sin(yaw)];
      const loc = q => [(q.x - p.x) * r[0] + (q.z - p.z) * r[1], q.y - p.y, (q.x - p.x) * f[0] + (q.z - p.z) * f[1]];
      const list = [], seen = new Set();
      if (root) {
        for (const n of root.getChildTransformNodes(false)) if (/door/i.test(n.name) && n.getChildMeshes(false).length) { list.push(n); seen.add(n); }
        for (const m of root.getChildMeshes(false)) {
          if (!/door/i.test(m.name)) continue;
          let q = m.parent, inside = false; while (q) { if (seen.has(q)) { inside = true; break; } q = q.parent; }
          if (!inside) { list.push(m); seen.add(m); }
        }
      }
      const mine = [];
      for (const n of list) {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (const m of [n].concat(n.getChildMeshes(false))) {
          if (!m.getBoundingInfo || !m.getTotalVertices || !m.getTotalVertices()) continue;
          for (const c of m.getBoundingInfo().boundingBox.vectorsWorld) { const l = loc(c); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], l[k]); hi[k] = Math.max(hi[k], l[k]); } }
        }
        if (lo[0] > hi[0] || ((lo[0] + hi[0]) / 2) * side < 0.3) continue;
        mine.push({ n, lo, hi });
      }
      if (mine.length >= 2) {
        mine.sort((a, b) => a.lo[2] + a.hi[2] - b.lo[2] - b.hi[2]);
        const d = mine[0], x = side > 0 ? d.hi[0] : d.lo[0], y = (d.lo[1] + d.hi[1]) / 2, n = d.n;
        const q0 = n.rotationQuaternion ? n.rotationQuaternion.clone() : null;
        if (n.parent && (!q0 || Math.abs(q0.w) > 0.999) && !n.rotation.y && !n.rotation.x && !n.rotation.z) {
          res = { car, n, side, fc: (d.lo[2] + d.hi[2]) / 2, hingeC: [x, y, d.hi[2]], rearC: [x, y, d.lo[2]], pos0: n.position.clone(), q0, k: 0, want: 0, sign: 0, hp: null };
        }
      }
    } catch (e) { res = null; }
    car._fwRear[key] = res;
    return res;
  }
  // repère de la voiture → monde → repère du parent de la portière
  function doorToParent(d, c) {
    const car = d.car, yaw = car.yaw || 0, p = car.position;
    const w = new V(p.x + Math.cos(yaw) * c[0] + Math.sin(yaw) * c[2], p.y + c[1], p.z - Math.sin(yaw) * c[0] + Math.cos(yaw) * c[2]);
    return V.TransformCoordinates(w, d.n.parent.getWorldMatrix().clone().invert());
  }
  const DOORS = [];
  const inCarTree = (n, root) => { for (let q = n; q; q = q.parent) if (q === root) return true; return false; };
  function doorPose(d, k) {
    const e = k * k * (3 - 2 * k), a = d.sign * 1.15 * e, c = Math.cos(a), s = Math.sin(a), h = d.hp;
    const dx = d.pos0.x - h.x, dz = d.pos0.z - h.z;
    d.n.position.set(h.x + dx * c + dz * s, d.pos0.y, h.z - dx * s + dz * c);
    const Q = window.__kitV && window.__kitV.Ce;
    if (Q) d.n.rotationQuaternion = Q.RotationAxis(new V(0, 1, 0), a);
    else d.n.rotation.y = a;
  }
  // ouvrir / fermer la portière arrière du côté donné ; false si le véhicule n'en a pas (ou si elle est arrachée)
  function doorSet(car, side, open) {
    const d = car && rearDoor(car, side);
    if (!d || !d.n || d.n.isDisposed() || !inCarTree(d.n, car.root)) return false;
    try {
      if (!d.hp) {
        if (d.k) return false;
        d.hp = doorToParent(d, d.hingeC);
        // dans quel sens tourner pour que le bord arrière parte vers l'extérieur (le parent peut être en miroir)
        const rp = doorToParent(d, d.rearC), t = 0.3, dx = rp.x - d.hp.x, dz = rp.z - d.hp.z;
        const moved = V.TransformCoordinates(new V(d.hp.x + dx * Math.cos(t) + dz * Math.sin(t), rp.y, d.hp.z - dx * Math.sin(t) + dz * Math.cos(t)), d.n.parent.getWorldMatrix());
        const yaw = car.yaw || 0, lat = (moved.x - car.position.x) * Math.cos(yaw) - (moved.z - car.position.z) * Math.sin(yaw);
        d.sign = Math.abs(lat) > Math.abs(d.rearC[0]) ? 1 : -1;
      }
    } catch (e) { return false; }
    d.want = open ? 1 : 0;
    if (DOORS.indexOf(d) < 0) DOORS.push(d);
    return true;
  }
  function doorTick(dt) {
    for (let i = DOORS.length - 1; i >= 0; i--) {
      const d = DOORS[i];
      if (!d.n || d.n.isDisposed() || !inCarTree(d.n, d.car.root)) { d.k = 0; DOORS.splice(i, 1); continue; }
      if (d.k !== d.want) { d.k += Math.sign(d.want - d.k) * Math.min(Math.abs(d.want - d.k), dt / 0.5); doorPose(d, d.k); }
      if (d.k === 0 && d.want === 0) DOORS.splice(i, 1);
    }
  }
  // le lumineux TAXI du toit (taxis à enseigne séparée) : allumé quand le taxi est libre, éteint avec un client à bord
  function roofLight(car, on) {
    if (!car || !car.root || car.wrecked) return;
    let R0 = car._fwRoof;
    if (R0 === undefined) {
      R0 = null;
      try {
        const m = car.root.getChildMeshes(false).find(q => /decal|roof|sign/i.test(q.name) && q.material && q.getTotalVertices && q.getTotalVertices() > 0);
        if (m && 'emissiveColor' in m.material) { const mat = m.material.clone((m.material.name || 'taxi') + '_roofLight'); m.material = mat; R0 = { m, mat, on: null }; }
      } catch (e) { R0 = null; }
      car._fwRoof = R0;
    }
    if (!R0) return;
    // de jour il se voit à peine, la nuit il brille
    const O = window.__fwOmega, nk = O && typeof O.nightK === 'number' ? O.nightK : (O && O.period === 2 ? 1 : O && O.period === 1 ? 0.5 : 0);
    const k = on ? 0.3 + 0.7 * nk : 0;
    if (R0.on === on && Math.abs((R0.k || 0) - k) < 0.03) return;
    R0.on = on; R0.k = k;
    const mat = R0.mat;
    if (!mat.emissiveTexture && mat.albedoTexture) mat.emissiveTexture = mat.albedoTexture;
    mat.emissiveColor.set(k, k * 0.92, k * 0.62);
  }
  function roofTick() {
    const busy = c => TX.on && TX.car === c && TX.ride && TX.ride.phase === 'ride';
    for (const c of TX.fleet) roofLight(c, !busy(c));
    if (TX.on && TX.mode === 'own') roofLight(TX.car, !busy(TX.car));
    if (TX.lastOwn && TX.lastOwn !== TX.car) { roofLight(TX.lastOwn, false); TX.lastOwn = null; }
    if (TX.on && TX.mode === 'own') TX.lastOwn = TX.car;
    else if (TX.lastOwn) { roofLight(TX.lastOwn, false); TX.lastOwn = null; }
  }
  // une portière restée ouverte (véhicule réparé, ramené à la station) : fermée tout de suite
  function doorsShut(car) {
    for (const k of ['l', 'r']) {
      const d = car && car._fwRear && car._fwRear[k];
      if (d && d.hp && d.n && !d.n.isDisposed() && inCarTree(d.n, car.root)) { d.k = 0; d.want = 0; try { doorPose(d, 0); } catch (e) {} }
    }
  }
  function taxiNote(r, k, msg) {
    r.score = Math.max(0, r.score - k);
    if (msg) { toast(msg); sound('no'); }
  }
  function taxiStart(mode, car, quiet) {
    if (TX.on && TX.mode === mode && TX.car === car) return;
    if (misBusy()) { TX.offCar = car; if (!quiet) toast(MIS_BUSY); return; }
    const wasOn = TX.on;
    TX.on = true; TX.mode = mode; TX.car = car; TX.next = 5 + Math.random() * 4;
    if (!wasOn) TX.shift = { n: 0, earned: 0 };
    if (quiet) return;
    sound('pay');
    if (mode === 'company') toast('🚕 Tu prends le service avec le taxi de la compagnie : elle garde 30 % des courses et paie l’essence');
    else if (mode === 'own') toast('🚕 En service avec ton taxi : aucune commission, l’essence est pour toi');
    else toast('📱 Appli VTC : en service avec ' + nameOf(car) + ' (la plateforme garde 20 %)');
    setTimeout(() => { if (TX.on && !TX.ride) toast('📞 Le central t’envoie une course dans un instant… (finir le service : touche K)'); }, 3200);
  }
  function taxiEnd(msg) {
    if (!TX.on) return;
    TX.offCar = (window.__kitDbg && window.__kitDbg.car) || null;
    taxiDrop(null);
    const sh = TX.shift;
    TX.on = false; TX.mode = ''; TX.car = null; HUD.job(null);
    if (msg !== null) toast(msg || ('🏁 Service terminé : ' + sh.n + ' course' + (sh.n > 1 ? 's' : '') + ' · ' + money(sh.earned) + ' gagnés'));
  }
  // le client s'en va (fin de course, course annulée) ; out : il descend de la voiture
  function taxiDrop(msg, out) {
    const r = TX.ride, L0 = window.__fwLife;
    TX.ride = null;
    HUD.job(null);
    try { const M = window.__fwMap, w = M && M.waypoint; if (w && r && (Math.hypot(w.x - r.pick.x, w.z - r.pick.z) < 1 || Math.hypot(w.x - r.drop.x, w.z - r.drop.z) < 1)) M.setWaypoint(null); } catch (e) {}
    if (r && r.id && L0 && L0.client) {
      const car = TX.car, st = L0.client.state(r.id);
      if (st && st.hidden && car && out !== false) {
        const d = taxiDoor(car, r.drop ? r.drop.wx : car.position.x + 10, r.drop ? r.drop.wz : car.position.z);
        if (doorSet(car, d.side, true)) setTimeout(() => { try { doorSet(car, d.side, false); } catch (e) {} }, 1400);
        L0.client.show(r.id, d.x, d.z, d.face);
      }
      if (st && st.hidden && out === false) L0.client.remove(r.id); else L0.client.leave(r.id);
    }
    if (r) r.dead = true;
    TX.next = 6 + Math.random() * 6;
    if (msg) toast(msg);
  }
  function taxiPay(r) {
    const fare = taxiFare(r), com = Math.round(fare * (TAXI.com[TX.mode] || 0));
    if (r.t > r.expect * 1.8 + 30) taxiNote(r, 1, null);
    const stars = clamp(Math.round(r.score), 1, 5);
    const tip = stars >= 5 ? Math.round(fare * 0.2) : stars === 4 ? Math.round(fare * 0.1) : 0;
    const net = fare - com + tip;
    earn(net);
    S.taxi.n++; S.taxi.earned += net; S.taxi.stars += stars; S.taxi.best = Math.max(S.taxi.best, fare); dirty = true;
    TX.shift.n++; TX.shift.earned += net;
    TX.last = { fare, com, tip, stars, net, to: r.to.name };
    const what = stars <= 2 ? (r.t > r.expect * 1.8 + 30 ? ' · « Quel détour ! »' : ' · « Plus jamais avec vous ! »') : stars === 5 ? ' · « Merci, parfait ! »' : '';
    later(250, '🚕 Course terminée : ' + money(fare) + (com ? ' (' + (TX.mode === 'vtc' ? 'plateforme' : 'compagnie') + ' −' + money(com) + ')' : '') + (tip ? ' · pourboire +' + money(tip) : '') + ' · ' + starsTxt(stars) + what);
  }
  function taxiTick(dt, pos, hud) {
    const D = window.__kitDbg, L0 = window.__fwLife, T = window.__fwTraffic;
    if (!D || !L0 || !L0.client || !T || !T.curbStops) return;
    if (!TX.made && (TX.fleetT += dt) > 4) taxiFleet();
    const car = D.car || null, mode = taxiModeOf(car);
    if (!car) TX.offCar = null;
    // monter dans un taxi de la compagnie, c'est prendre le service ; dans ton taxi ou ta voiture, on garde le service en cours
    // (service fini à bord : il ne reprend qu'en remontant, ou avec la touche K)
    if (car && mode === 'company' && TX.offCar !== car && (!TX.on || TX.car !== car)) taxiStart('company', car, TX.on && TX.mode === 'company');
    else if (car && TX.on && TX.car !== car && mode && mode !== 'company' && TX.mode !== 'company') taxiStart(mode, car, true);
    if (!TX.on) { taxiReturn(pos); return; }
    const inCar = !!car && car === TX.car, r = TX.ride, w = wanted();
    if (inCar) taxiHook(car);
    // loin du taxi de la compagnie à pied : le service s'arrête
    if (!car && TX.mode === 'company' && TX.car && Math.hypot(pos.x - TX.car.position.x, pos.z - TX.car.position.z) > 150) { taxiEnd('🚕 Service terminé : la compagnie récupère son taxi'); return; }
    if (TX.car && TX.car.wrecked) {
      const pen = TX.mode === 'company' ? charge(500) : 0;
      taxiDrop(null, true);
      taxiEnd(TX.mode === 'company' ? '💥 Taxi détruit : la compagnie te retient ' + money(pen) + ' et arrête ton service' : '💥 Ta voiture est détruite : service terminé');
      return;
    }
    // pas de course en route : le central en envoie une (si tu es dans le bon véhicule et pas recherché)
    if (!r) {
      if (DELIV.on) return;                                              // une livraison en cours : elle d'abord
      if (!inCar) { HUD.job('🚕 Service en pause : remonte dans ' + (TX.mode === 'company' ? 'le taxi' : nameOf(TX.car))); return; }
      if (w > 0) { HUD.job('🚕 En service · pas de course tant que la police te recherche', true); return; }
      HUD.job('🚕 En service · ' + TAXI.modeName[TX.mode] + ' · le central cherche un client…');
      if ((TX.next -= dt) > 0) return;
      const pk = taxiPick(car.position);
      if (!pk) { TX.next = 5; return; }
      const nr = TX.ride = Object.assign(pk, { id: null, phase: 'spawn', t: 0, limit: 50 + (T.route(car.position.x, car.position.z, pk.pick.x, pk.pick.z) || 400) / 7, odo: 0, score: 5, expect: pk.len / 10 + 25, night: false, stopT: 0, prev: null, lastV: 0, harshT: 0, cool: { harsh: 0, speed: 0, red: 0, bump: 0 }, speedT: 0, hits: L0.carHits, wantsOut: false });
      L0.client.spawn(pk.pick.wx, pk.pick.wz, pk.pick.face).then(id => {
        if (TX.ride !== nr || nr.dead) { L0.client.remove(id); return; }
        nr.id = id; nr.phase = 'wait';
        try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: pk.pick.x, z: pk.pick.z }); } catch (e) {}
        sound('pay');
        toast('📞 Course : un client t’attend devant ' + pk.from.name + ' (à ' + dist(Math.hypot(pk.pick.x - car.position.x, pk.pick.z - car.position.z)) + ') · GPS');
      }).catch(e => { if (TX.err++ < 3) console.warn('fusion eco: client', e); if (TX.ride === nr) { TX.ride = null; TX.next = 8; } });
      return;
    }
    if (r.phase === 'spawn') return;
    const cs = L0.client.state(r.id);
    if (!cs) { taxiDrop(null); return; }
    const aboard = r.phase === 'ride';
    // le client renversé, frappé ou effrayé (il n'attend plus) : course perdue
    if (!aboard && !cs.fixed) { taxiDrop('😱 Le client s’est enfui : course perdue'); return; }
    if (!aboard && w > 0) { taxiDrop('📞 Course annulée : la police te recherche'); return; }
    // descendre du véhicule avec le client à bord : il part sans payer (sauf si on est arrivé)
    if (aboard && !inCar) {
      if (Math.hypot(TX.car.position.x - r.drop.x, TX.car.position.z - r.drop.z) < 16 && !r.wantsOut) { taxiPay(r); taxiDrop(null); }
      else taxiDrop('😠 Le client descend sans payer');
      return;
    }
    if (!inCar) { HUD.job('🚕 Service en pause : remonte dans ' + (TX.mode === 'company' ? 'le taxi' : nameOf(TX.car))); return; }
    const p = car.position, v = Math.abs(car.speed || 0);
    r.t += dt;
    if (r.phase === 'wait' || r.phase === 'board') {
      const dc = Math.hypot(p.x - cs.at[0], p.z - cs.at[2]);
      r.limit -= dt;
      if (r.limit <= 0 && r.phase === 'wait') { taxiDrop('⌛ Trop tard : le client a pris un autre taxi'); sound('no'); return; }
      if (r.phase === 'wait') {
        if (dc < 40) L0.client.face(r.id, Math.atan2(p.x - cs.at[0], p.z - cs.at[2]));    // il te regarde arriver
        if (dc < 12 && v < 0.8) {
          const d = taxiDoor(car, cs.at[0], cs.at[2]);
          r.phase = 'board'; r.at = { x: p.x, z: p.z }; r.door = d; r.dOpen = false;
          L0.client.walkTo(r.id, d.x, d.z, d.face, 1.45);
        }
        HUD.job('🚕 Client : ' + r.from.name + ' · ' + dist(dc) + ' · ' + clock(r.limit), r.limit < 20);
        if (hud && !hud.hint && dc < 25 && dc >= 12) hud.hint = '🚕 Arrête-toi tout près du client pour qu’il monte';
        return;
      }
      // il marche jusqu'à la portière : si le taxi repart, il s'arrête et attend
      if (Math.hypot(p.x - r.at.x, p.z - r.at.z) > 1.2) { if (r.dOpen) doorSet(car, r.door.side, false); L0.client.walkTo(r.id, r.pick.wx, r.pick.wz, r.pick.face, 1.35); r.phase = 'wait'; return; }
      HUD.job('🚕 Le client monte…');
      if (!r.dOpen && Math.hypot(cs.at[0] - r.door.x, cs.at[2] - r.door.z) < 1.4) { r.dOpen = true; doorSet(car, r.door.side, true); }
      if (cs.arrived) {
        L0.client.hide(r.id);
        { const sd = r.door.side; setTimeout(() => { try { doorSet(car, sd, false); } catch (e) {} }, 350); }
        r.phase = 'ride'; r.t = 0; r.prev = { x: p.x, z: p.z }; r.lastV = v; r.night = nightNow(); r.hits = L0.carHits;
        try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: r.drop.x, z: r.drop.z }); } catch (e) {}
        if (TX.mode === 'company') { const t = tankOf(car); if (t) setFuel(car, t[0]); }
        sound('pay');
        toast('🚕 Le client monte : « ' + r.to.name + ', s’il vous plaît ! » · ' + dist(r.len) + (r.night ? ' · tarif de nuit' : ''));
      }
      return;
    }
    // la course : le compteur, la façon de conduire
    const step = r.prev ? Math.hypot(p.x - r.prev.x, p.z - r.prev.z) : 0;
    if (step < 30) r.odo += step;
    for (const k in r.cool) r.cool[k] = Math.max(0, r.cool[k] - dt);
    if (r.prev && step < 30 && T.ranRed && T.ranRed(r.prev.x, r.prev.z, p.x, p.z) && !r.cool.red) { r.cool.red = 4; taxiNote(r, 1, '🚦 Le client : « C’était rouge ! »'); }
    r.prev = { x: p.x, z: p.z };
    const acc = dt > 0 ? (v - r.lastV) / dt : 0; r.lastV = v;
    r.harshT = Math.abs(acc) > 8 ? r.harshT + dt : 0;
    if (r.harshT > 0.25 && !r.cool.harsh) { r.cool.harsh = 5; taxiNote(r, 0.25, acc < 0 ? '😬 Le client : « Doucement avec les freins ! »' : '😬 Le client : « Doucement ! »'); }
    const lim = T.limitAt ? T.limitAt(p.x, p.z) : null;
    r.speedT = lim && v > lim * 1.25 + 1.4 ? r.speedT + dt : 0;
    if (r.speedT > 3 && !r.cool.speed) { r.cool.speed = 10; taxiNote(r, 0.5, '🐢 Le client : « Moins vite, s’il vous plaît ! » (' + Math.round(lim * 3.6) + ' km/h ici)'); }
    if (L0.carHits > r.hits) { r.hits = L0.carHits; if (!r.wantsOut) { r.wantsOut = true; taxiNote(r, 2, '😱 Le client : « Vous avez renversé quelqu’un ! Arrêtez-vous, je descends ! »'); } }
    if (w > 0 && !r.wantsOut) { r.wantsOut = true; toast('😱 Le client : « La police ! Arrêtez-vous, je descends ! »'); sound('no'); }
    const dd = Math.hypot(p.x - r.drop.x, p.z - r.drop.z);
    r.stopT = v < 0.8 ? r.stopT + dt : 0;
    if (r.wantsOut && r.stopT > 0.6) { taxiDrop('😠 Le client descend sans payer'); return; }
    if (dd < 15 && r.stopT > 0.5) {
      taxiPay(r);
      const d = taxiDoor(car, r.drop.wx, r.drop.wz);
      doorSet(car, d.side, true);
      L0.client.show(r.id, d.x, d.z, d.face);
      L0.client.walkTo(r.id, r.drop.wx, r.drop.wz, null, 1.35);
      setTimeout(() => { try { doorSet(car, d.side, false); } catch (e) {} }, 1500);
      const id = r.id;
      setTimeout(() => { try { L0.client.leave(id); } catch (e) {} }, 2600);
      r.id = null; taxiDrop(null);
      return;
    }
    const fare = taxiFare(r), st = clamp(Math.round(r.score), 1, 5);
    HUD.job('🚕 → ' + r.to.name + ' · ' + dist(dd) + ' · ' + money(fare) + ' · ' + starsTxt(st), r.wantsOut);
    if (hud && !hud.hint && dd < 40 && dd >= 15) hud.hint = '🚕 Arrête-toi le long du trottoir pour déposer le client';
  }
  // les chocs pendant la course (le véhicule prévient le jeu à chaque choc)
  function taxiCrash(car, dv) {
    const r = TX.ride;
    if (!TX.on || car !== TX.car || !r || r.phase !== 'ride' || dv < 4 || r.cool.bump) return;
    r.cool.bump = 1.2;
    if (dv >= 13) { if (!r.wantsOut) { r.wantsOut = true; taxiNote(r, 2, '😱 Le client : « Vous êtes fou ! Arrêtez-vous, je descends ! »'); } }
    else if (dv >= 7) taxiNote(r, 1, '😠 Le client : « Attention ! »');
    else taxiNote(r, 0.5, '😣 Le client : « Aïe ! »');
  }
  function taxiHook(car) {
    if (!car || car._fwTaxiHook) return;
    car._fwTaxiHook = true;
    const prev = car.onCrash;
    car.onCrash = function (dv) { try { if (prev) prev.call(this, dv); } finally { try { taxiCrash(car, dv); } catch (e) {} } };
  }
  // la station : la borne d'appel (F) et les chiffres
  function openTaxiStand() {
    const n = S.taxi.n, avg = n ? S.taxi.stars / n : 0, items = [];
    if (TX.on) items.push({ name: '🏁 Finir le service', desc: TX.shift.n + ' course' + (TX.shift.n > 1 ? 's' : '') + ' pendant ce service · ' + money(TX.shift.earned), priceText: '', act: () => { taxiEnd(); return 'close'; } });
    else {
      const free = TX.fleet.find(c => !c.wrecked && Math.hypot(c.position.x - c._fwBay[0], c.position.z - c._fwBay[1]) < 3);
      items.push({ name: '🚕 Prendre le service', desc: free ? 'Monte dans le premier taxi de la file : la compagnie garde 30 % des courses et paie l’essence' : 'Les taxis de la compagnie sont tous sortis : reviens plus tard', priceText: '›', off: free ? false : 'Aucun taxi libre', act: () => { toast('🚕 Monte dans le taxi (F près de la portière) : le service commence'); try { if (window.__fwMap) window.__fwMap.setWaypoint({ x: free.position.x, z: free.position.z }); } catch (e) {} return 'close'; } });
    }
    items.push({ name: '💲 Tarif', desc: 'Prise en charge ' + money(TAXI.base) + ' + ' + money(TAXI.rate * 1000) + ' le km · de nuit +25 %', priceText: '', act: () => true });
    items.push({ name: '⭐ Tes courses', desc: n ? n + ' course' + (n > 1 ? 's' : '') + ' · note moyenne ' + avg.toFixed(1).replace('.', ',') + ' ★ · ' + money(S.taxi.earned) + ' gagnés · record ' + money(S.taxi.best) : 'Aucune course pour l’instant', priceText: '', act: () => true });
    items.push({ name: '📱 Avec ta voiture (VTC)', desc: 'Dans ta voiture à 4 portes : touche K, « Courses VTC » · la plateforme garde 20 %', priceText: '', act: () => true });
    items.push({ name: '🚖 Ton propre taxi', desc: 'À la concession (' + money(VPRICE.taxi) + ') : aucune commission', priceText: '', act: () => true });
    PANEL.open({ title: '🚕 Station de taxis · Avenue', sub: 'Compagnie TAXIS PALM · 24 h/24 · conduis en douceur pour le pourboire', color: '#f9a825', items, stay: true });
  }
  // la borne, le panneau TAXIS et le marquage jaune de la file (trottoir ouest de l'avenue)
  function taxiBuild() {
    const [bx, bz] = TAXI.box, cl = 'nw', y0 = 0.15;
    const b = { id: 'taxi-station', kind: 'taxi', name: 'Station de taxis', r: [bx - 0.4, bz - 0.4, bx + 0.4, bz + 0.4], door: 'e', edge: -6, cl, h: 2 };
    setupPlace(b);
    // le panneau TAXIS en tête de station, lisible des deux sens
    addCyl(cl, MAT.frame, -8.55, y0, 44.4, 3.25, 0.045, 0.045, 10, { col: true });
    const sign = signTex('TAXIS', '#1565c0', '#ffffff', { w: 512, h: 240, frame: '#ffffff' });
    addBox(cl, MAT.frame, -8.98, 2.62, 44.37, -8.12, 3.06, 44.43, { t: 1 });
    addPlane(cl, sgn(sign), -8.55, 2.84, 44.44, [0, 0, 1], 0.82, 0.4, sign);
    addPlane(cl, sgn(sign), -8.55, 2.84, 44.36, [0, 0, -1], 0.82, 0.4, sign);
    // la borne d'appel : un poteau, un boîtier jaune et son écran
    addBox(cl, MAT.frame, bx - 0.06, y0, bz - 0.06, bx + 0.06, y0 + 1.05, bz + 0.06, { t: 1, col: true });
    addBox(cl, MAT.yellow, bx - 0.14, y0 + 1.0, bz - 0.24, bx + 0.14, y0 + 1.62, bz + 0.24, { t: 1, col: true });
    const box = signTex('🚕 TAXIS', '#14171a', '#ffd54f', { w: 360, h: 300, sub: 'Station de l’Avenue · 24 h/24' });
    addPlane(cl, sgn(box), bx + 0.145, y0 + 1.31, bz, [1, 0, 0], 0.42, 0.36, box);
    // la file : bordure jaune continue côté trottoir, pointillés côté chaussée, et « TAXIS » peint à l'entrée de la file
    // et entre les deux places (là où on le voit, pas sous les voitures)
    const Y = 0.018, z0 = TAXI.bays[0][1] - 3.6, z1 = TAXI.bays[1][1] + 5;
    addBox(cl, MAT.yellow, -5.98, 0, z0, -5.83, Y, z1, { t: 1, skip: 'b' });
    for (let z = z0; z < z1 - 0.1; z += 1.2) addBox(cl, MAT.yellow, -3.66, 0, z, -3.52, Y, Math.min(z1, z + 0.6), { t: 1, skip: 'b' });
    for (const z of [z0, z1 - 0.15]) addBox(cl, MAT.yellow, -5.98, 0, z, -3.52, Y, z + 0.15, { t: 1, skip: 'b' });
    if (!MAT.taxiPaint) {
      MAT.taxiPaint = pbr('taxiPaint', { tex: canvasTex('taxiPaint', 512, 128, (c, W, H) => {
        c.clearRect(0, 0, W, H); c.fillStyle = '#f2c200'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 104px system-ui, sans-serif'; c.fillText('TAXIS', W / 2, H * 0.54);
      }, { alpha: true }), rough: 0.6 });
      MAT.taxiPaint.useAlphaFromAlbedoTexture = true; MAT.taxiPaint.transparencyMode = 1; MAT.taxiPaint.alphaCutOff = 0.4; MAT.taxiPaint.ecNoShadow = true;
    }
    for (const z of [(TAXI.bays[0][1] + TAXI.bays[1][1]) / 2, z1 - 0.95]) addPlane(cl, MAT.taxiPaint, TAXI.bays[0][0] + 0.05, Y + 0.004, z, [0, 1, 0], 3.2, 0.8, [0, 0, 1, 1], [0, 0, -1]);
    spot(b, 'desk', 1.0, 0, '🚕 Station de taxis : prendre le service', openTaxiStand, 1.3);
    b.spots[0].x = bx + 1.0; b.spots[0].z = bz;
    B.ar.icons.push({ x: -8, z: 51, label: '🚕', color: '#f9a825', name: 'Station de taxis' });
    return b;
  }

  /* ------------------------------------------------ radars automatiques et permis à points ------ */
  // Comme en France : des radars « tourelles » qui contrôlent les deux sens, une marge technique de 5 km/h
  // (5 % au-dessus de 100 km/h), l'amende et les points selon l'excès, et un radar de feu rouge au grand
  // carrefour. Le permis a 12 points ; une journée (de jeu) sans infraction en rend un ; l'auto-école fait un
  // stage (+4 points, un par jour). À 0 point, le permis est invalidé : il faut le repasser (permis probatoire,
  // 6 points) ; flashé sans permis valable, la police te recherche. Vélos, BMX et trottinettes : pas de plaque,
  // pas de flash.
  const RADARS = [
    // x, z : la tourelle ; ax : l'axe de la route ; c : le milieu de la route (x pour l'axe z, z pour l'axe x) ;
    // hw : la demi-largeur ; y : le pied (trottoir 0,15 m, parapet du pont 1,05 m) ; lim : la limite (km/h,
    // celle de traffic.js) ; signs : les panneaux « contrôle radar », un par sens, au bord droit de la route
    // [x, z, n] (n : la direction que regarde le panneau, vers les voitures qui arrivent)
    { id: 'avenue-sud', name: 'Avenue (sud)', x: 6.5, z: -110, ax: 'z', c: 0, hw: 6, y: 0.15, lim: 50, signs: [[6.45, -190, [0, 0, -1]], [-6.45, -45, [0, 0, 1]]] },
    { id: 'avenue-nord', name: 'Avenue (nord)', x: 6.5, z: 157.5, ax: 'z', c: 0, hw: 6, y: 0.15, lim: 50, signs: [[6.45, 92, [0, 0, -1]], [-6.45, 222, [0, 0, 1]]] },
    { id: 'pont-palmkey', name: 'Pont de Palm Key', x: 270, z: -150.75, ax: 'x', c: -143.5, hw: 7, y: 1.05, lim: 80, signs: [[190, -150.75, [-1, 0, 0]], [350, -136.25, [1, 0, 0]]] },
    { id: 'pont-portardent', name: 'Pont de Port Ardent', x: -480, z: 7.25, ax: 'x', c: 0, hw: 7, y: 1.05, lim: 80, signs: [[-560, -7.25, [-1, 0, 0]], [-400, 7.25, [1, 0, 0]]] },
  ];
  // le radar de feu rouge du grand carrefour : une caméra en haut de chacun des quatre feux (traffic.js les pose à
  // 11,8 m du centre, au bord droit de la voie qui arrive), tournée vers les voitures qui arrivent
  const RED_CAMS = [[-6.7, 11.8, [0, 0, 1]], [6.7, -11.8, [0, 0, -1]], [11.8, 6.7, [1, 0, 0]], [-11.8, -6.7, [-1, 0, 0]]];
  const RD = { last: null, cool: {}, fl: [], el: null, txt: '', hud: null, hudT: 0, dayT: 0, clk: null, err: 0, log: [] };
  let RSIGN = null;
  // le panneau « contrôle radar » : bleu, l'appareil photo dans un cartouche blanc, et la limite dessous
  function radarSign(lim) {
    return atlas(145, 200, (c, w, h) => {
      c.scale(w / 240, h / 330); w = 240; h = 330;
      c.fillStyle = '#1565c0'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
      // le cartouche et l'appareil
      c.fillStyle = '#ffffff'; c.fillRect(34, 30, w - 68, 108);
      c.fillStyle = '#111111';
      c.fillRect(64, 62, w - 128, 60); c.fillRect(92, 50, 34, 14);
      c.beginPath(); c.arc(w / 2, 92, 22, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
      c.beginPath(); c.arc(w / 2, 92, 15, 0, Math.PI * 2); c.fillStyle = '#111111'; c.fill();
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      fit(c, 'CONTRÔLE', w - 40, 34, 900); c.fillText('CONTRÔLE', w / 2, 162);
      fit(c, 'RADAR', w - 40, 34, 900); c.fillText('RADAR', w / 2, 196);
      // la limite : disque blanc, couronne rouge
      c.beginPath(); c.arc(w / 2, 262, 48, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
      c.lineWidth = 11; c.strokeStyle = '#d32f2f'; c.beginPath(); c.arc(w / 2, 262, 42, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#111111'; c.font = '900 40px system-ui, sans-serif'; c.fillText(String(lim), w / 2, 264);
    });
  }
  function radarBuild() {
    const cl = 'radar';
    // (des matériaux d'extérieur : la nuit, ils ne s'allument pas comme les vitrines)
    MAT.radarBody = pbr('radarBody', { color: '#c3c8cc', rough: 0.45, metal: 0.25, shadow: true });
    MAT.radarGlass = pbr('radarGlass', { color: '#0b0d10', rough: 0.08, metal: 0.4 });
    MAT.radarBody.ecExt = MAT.radarGlass.ecExt = true;
    RSIGN = { 50: radarSign(50), 80: radarSign(80) };
    RADARS.forEach((R, i) => {
      const x = R.x, z = R.z, y0 = R.y, H = 3.4, ax = R.ax === 'z';
      // le socle, le mât et la cabine grise
      addBox(cl, MAT.frame, x - 0.24, y0, z - 0.24, x + 0.24, y0 + 0.1, z + 0.24, { t: 1, col: true });
      addCyl(cl, MAT.metal, x, y0 + 0.1, z, y0 + H, 0.11, 0.09, 12, { col: true, top: false });
      addBox(cl, MAT.radarBody, x - 0.3, y0 + H, z - 0.3, x + 0.3, y0 + H + 1.15, z + 0.3, { t: 1, col: true });
      addBox(cl, MAT.frame, x - 0.33, y0 + H + 1.15, z - 0.33, x + 0.33, y0 + H + 1.21, z + 0.33, { t: 1 });
      // les deux faces qui regardent la route : la vitre des caméras et le flash dessous
      R.flashMat = glowMat('radarFlash' + i, null, '#000000');
      for (const s of [-1, 1]) {
        const n = ax ? [0, 0, s] : [s, 0, 0], fx = x + n[0] * 0.305, fz = z + n[2] * 0.305;
        addPlane(cl, MAT.radarGlass, fx, y0 + H + 0.8, fz, n, 0.4, 0.34);
        addPlane(cl, R.flashMat, fx, y0 + H + 0.38, fz, n, 0.3, 0.16);
      }
      // les panneaux avant le radar, dans chaque sens
      const uv = RSIGN[R.lim > 50 ? 80 : 50];
      for (const [sx, sz, n] of R.signs) {
        addCyl(cl, MAT.metal, sx, R.y, sz, R.y + 2.62, 0.04, 0.04, 8, { col: true, top: false });
        addPlane(cl, sgn(uv), sx + n[0] * 0.05, R.y + 2.02, sz + n[2] * 0.05, n, 0.72, 0.99, uv);
        addPlane(cl, MAT.frame, sx + n[0] * 0.04, R.y + 2.02, sz + n[2] * 0.04, [-n[0], 0, -n[2]], 0.72, 0.99);
      }
      B.ar.icons.push({ x, z, label: '📸', color: '#37474f', name: 'Radar · ' + R.lim + ' km/h' });
    });
    // les caméras du feu rouge, posées sur les feux
    MAT.redFlash = glowMat('redFlash', null, '#000000');
    for (const [px, pz, n] of RED_CAMS) {
      const ax = Math.abs(n[0]) > 0.5, hx = ax ? 0.26 : 0.17, hz = ax ? 0.17 : 0.26;
      addBox(cl, MAT.radarBody, px - hx, 3.68, pz - hz, px + hx, 3.98, pz + hz, { t: 1 });
      addPlane(cl, MAT.radarGlass, px + n[0] * 0.265, 3.86, pz + n[2] * 0.265, n, 0.2, 0.14);
      addPlane(cl, MAT.redFlash, px + n[0] * 0.265, 3.74, pz + n[2] * 0.265, n, 0.24, 0.07);
    }
    B.ar.icons.push({ x: 9, z: -9, label: '📸', color: '#37474f', name: 'Radar de feu rouge' });
  }
  // le flash : blanc d'un coup, puis il s'éteint en un quart de seconde
  function flash(m) { if (!m) return; m.emissiveColor.set(1.6, 1.6, 1.5); RD.fl.push({ m, t: 0.25 }); }
  function flashTick(dt) {
    for (let i = RD.fl.length - 1; i >= 0; i--) {
      const f = RD.fl[i], k = Math.max(0, (f.t -= dt) / 0.25);
      f.m.emissiveColor.set(1.6 * k, 1.6 * k, 1.5 * k);
      if (f.t <= 0) RD.fl.splice(i, 1);
    }
  }
  function screenFlash() {
    let el = document.getElementById('eco-flash');
    if (!el) { el = document.createElement('div'); el.id = 'eco-flash'; document.body.appendChild(el); }
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }
  // l'infraction : l'amende (le liquide, puis le compte), les points, et la police sans permis valable
  function offence(o) {
    const P = S.permis, wasInval = P.inval, paid = charge(o.fine);
    let lost = 0;
    if (!wasInval) { lost = Math.min(P.pts, o.pts); P.pts -= lost; if (P.pts <= 0) { P.pts = 0; P.inval = true; } }
    P.n++; P.fines += paid; P.today = 1; P.last = o.what; dirty = true;
    sound('flash'); screenFlash();
    toast('📸 ' + o.what + ' · amende ' + money(o.fine) + (paid < o.fine ? ' (tu n’avais que ' + money(paid) + ')' : '') +
      (wasInval ? '' : ' · −' + lost + ' point' + (lost > 1 ? 's' : '') + ' (' + P.pts + '/12)'));
    let stars = o.stars || 0;
    if (wasInval) { stars++; later(1700, '🚨 Conduite malgré un permis invalidé : la police te recherche'); }
    else if (P.inval) later(1700, '🪪 Permis invalidé : plus aucun point. Repasse-le à l’auto-école (🚦 sur la carte)');
    else if (stars) later(1700, '🚨 Grand excès de vitesse : la police te recherche');
    else if (P.pts <= 4) later(1700, '🪪 Plus que ' + P.pts + ' point' + (P.pts > 1 ? 's' : '') + ' : un stage à l’auto-école en rend 4');
    if (stars) setWanted(Math.min(5, Math.max(wanted(), stars)));
    const r = { kind: o.kind, radar: o.radar || null, kmh: o.kmh || null, kept: o.kept || null, lim: o.lim || null, fine: o.fine, paid, lost, pts: P.pts, inval: P.inval, stars };
    RD.log.push(r); if (RD.log.length > 20) RD.log.shift();
    return r;
  }
  // un passage devant un radar : la vitesse retenue (marge de 5 km/h, 5 % au-dessus de 100) et le barème
  function radarCheck(R, kmh) {
    kmh = Math.round(kmh);
    const lim = R.lim, kept = kmh < 100 ? kmh - 5 : Math.floor(kmh * 0.95);
    if (kept <= lim) return null;
    const ex = kept - lim;
    const [fine, pts, stars] = ex < 20 ? [lim <= 50 ? 135 : 68, 1, 0] : ex < 30 ? [135, 2, 0] : ex < 40 ? [135, 3, 0] : ex < 50 ? [135, 4, 0] : [1500, 6, 1];
    flash(R.flashMat);
    return offence({ kind: 'speed', what: 'Flashé à ' + kmh + ' km/h (limite ' + lim + ', vitesse retenue ' + kept + ')', fine, pts, stars, radar: R.id, kmh, kept, lim });
  }
  function redOffence() {
    flash(MAT.redFlash);
    return offence({ kind: 'red', what: 'Feu rouge grillé au grand carrefour', fine: 135, pts: 4, stars: 0 });
  }
  // à chaque image : la ligne d'un radar franchie entre deux images (pas une téléportation), le feu rouge
  function radarTick(dt, now) {
    flashTick(dt);
    const D = window.__kitDbg, car = D && D.car;
    if (!car || car.wrecked || !tankOf(car)) { RD.last = null; if (RD.hud || (RD.el && !RD.el.hidden)) limitHud(null); return; }
    const x = car.position.x, z = car.position.z, L0 = RD.last;
    RD.last = { car, x, z };
    if (L0 && L0.car === car && Math.hypot(x - L0.x, z - L0.z) < 60 && car.position.y < 6) {
      for (const R of RADARS) {
        const line = R.ax === 'z' ? R.z : R.x, a0 = R.ax === 'z' ? L0.z : L0.x, a1 = R.ax === 'z' ? z : x;
        if (a0 === a1 || (a0 - line) * (a1 - line) > 0) continue;
        if (Math.abs((R.ax === 'z' ? x : z) - R.c) > R.hw + 1) continue;
        if (now - (RD.cool[R.id] || 0) < 3000) continue;
        RD.cool[R.id] = now;
        radarCheck(R, Math.abs(car.speed || 0) * 3.6);
      }
      const T = window.__fwTraffic;
      if (T && T.ranRed && now - (RD.cool.red || 0) > 3000 && T.ranRed(L0.x, L0.z, x, z)) { RD.cool.red = now; redOffence(); }
    }
    if ((RD.hudT -= dt) <= 0) { RD.hudT = 0.25; limitHud(car); }
  }
  // au compteur : la limite de la route (comme la lecture des panneaux des voitures récentes), qui clignote
  // au-delà de la marge, et l'appareil photo quand un radar est devant, à moins de 150 m
  function limitHud(car) {
    const sp = document.getElementById('speed');
    if (!sp) return;
    let el = RD.el;
    if (!el || !el.isConnected) {
      el = RD.el = document.createElement('div'); el.id = 'eco-limit'; el.hidden = true;
      el.innerHTML = '<i>📸</i><b></b>'; sp.appendChild(el); RD.txt = '';
    }
    const T = window.__fwTraffic, ms = car && !sp.hidden && T && T.limitAt ? T.limitAt(car.position.x, car.position.z) : null;
    if (ms == null) { if (!el.hidden) el.hidden = true; RD.hud = null; return; }
    const lim = Math.round(ms * 3.6 / 10) * 10, v = Math.abs(car.speed || 0) * 3.6, yaw = car.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    let cam = false;
    for (const R of RADARS) {
      const f = R.ax === 'z' ? fz : fx, ahead = ((R.ax === 'z' ? R.z - car.position.z : R.x - car.position.x)) * Math.sign(f);
      if (Math.abs(f) > 0.5 && ahead > 0 && ahead < 150 && Math.abs((R.ax === 'z' ? car.position.x : car.position.z) - R.c) < R.hw + 3) { cam = true; break; }
    }
    const over = v > lim + 5, txt = lim + (cam ? 'c' : '') + (over ? 'o' : '');
    if (el.hidden) el.hidden = false;
    if (txt !== RD.txt) { RD.txt = txt; el.children[1].textContent = lim; el.classList.toggle('cam', cam); el.classList.toggle('over', over); }
    RD.hud = { lim, cam, over };
  }
  // les jours qui passent (l'horloge du jeu repasse minuit) : un point de plus après une journée sans infraction
  function permisTick(dt) {
    if ((RD.dayT -= dt) > 0) return;
    RD.dayT = 1;
    const O = window.__fwOmega, st = O && O.state, c = st && st.clock;
    if (typeof c !== 'number') return;
    if (RD.clk != null && c < RD.clk - 6) permisNewDay();
    RD.clk = c;
  }
  function permisNewDay() {
    const P = S.permis;
    P.day++;
    if (!P.today && !P.inval && P.pts < 12) { P.pts++; later(600, '🪪 Une journée sans infraction : +1 point sur ton permis (' + P.pts + '/12)'); }
    P.today = 0; dirty = true;
    try { homeNewDay(); } catch (e) { console.warn('fusion eco: loyer', e); }
  }
  function permisText() {
    const P = S.permis;
    return P.inval ? 'Invalidé : 0 point, conduire est interdit' : P.pts + ' point' + (P.pts > 1 ? 's' : '') + ' sur 12' + (P.prob ? ' (probatoire)' : '');
  }
  // l'auto-école : le stage de récupération de points, repasser le permis, et le barème
  function openSchool(b) {
    const P = S.permis, items = [];
    if (P.inval) items.push({ name: '🪪 Repasser le permis', desc: 'Code de la route, leçons et examen avec un moniteur · permis probatoire : 6 points', price: 1200, act: () => { if (!pay(1200, 'le permis')) return true; schoolSession('permis'); return 'close'; } });
    else {
      const off = P.pts >= 12 ? 'Ton permis a déjà ses 12 points' : P.stage === P.day ? 'Un stage par jour : reviens demain' : false;
      items.push({ name: '📚 Stage de récupération de points', desc: off || 'Deux jours de cours en salle (le temps passe) · +4 points, jusqu’à 12', price: 250, off, act: () => { if (!pay(250, 'le stage')) return true; schoolSession('stage'); return 'close'; } });
    }
    items.push({ name: '🪪 Ton permis', desc: permisText() + ' · ' + P.n + ' infraction' + (P.n > 1 ? 's' : '') + (P.fines ? ' · ' + money(P.fines) + ' d’amendes' : ''), priceText: '', act: () => true });
    items.push({ name: '📸 Barème des radars', desc: 'Moins de 20 km/h de trop : 135 $ et 1 point (68 $ au-dessus de 50 km/h) · 20 à 29 : 2 points · 30 à 39 : 3 · 40 à 49 : 4 · 50 et plus : 1 500 $, 6 points et la police · feu rouge : 135 $ et 4 points', priceText: '', act: () => true });
    items.push({ name: '⏱️ Récupérer des points', desc: 'Une journée sans infraction rend 1 point (jusqu’à 12) · le stage en rend 4', priceText: '', act: () => true });
    PANEL.open({ title: '🚦 ' + b.name, sub: 'Permis B · stages de récupération de points · code de la route', color: '#0d47a1', items, stay: true, note: 'Les radars (📸 sur la carte) contrôlent les deux sens. Une marge de 5 km/h est retirée de ta vitesse.' });
  }
  function schoolSession(kind) {
    if (sleeping) return;
    sleeping = true;
    let el = document.getElementById('eco-sleep');
    if (!el) { el = document.createElement('div'); el.id = 'eco-sleep'; document.body.appendChild(el); }
    el.textContent = kind === 'permis' ? '🚦 Code de la route, leçons de conduite, examen…' : '📚 Stage de récupération de points : deux jours de cours…';
    requestAnimationFrame(() => el.classList.add('on'));
    sound('pay');
    setTimeout(() => {
      const P = S.permis;
      if (kind === 'permis') { P.pts = 6; P.inval = false; P.prob = true; }
      else P.pts = Math.min(12, P.pts + 4);
      // le temps passe (8 heures) ; si minuit est passé, c'est un nouveau jour (et le stage compte pour ce jour-là)
      try {
        const O = window.__fwOmega, st = O && O.state;
        if (O && O.sleepTo && st && typeof st.clock === 'number') { const c1 = (st.clock + 8) % 24; O.sleepTo(c1); if (c1 < st.clock) permisNewDay(); RD.clk = c1; }
      } catch (e) {}
      needsPass(8, ''); feed(30, 0);                       // (huit heures de cours, avec la pause déjeuner)
      if (kind === 'stage') P.stage = P.day;
      dirty = true; save();
      el.textContent = kind === 'permis' ? '🪪 Permis obtenu !' : '🪪 +4 points';
    }, 1300);
    setTimeout(() => {
      el.classList.remove('on'); sleeping = false;
      toast(kind === 'permis' ? '🪪 Nouveau permis (probatoire) : 6 points · roule prudemment' : '🪪 Stage terminé : ' + S.permis.pts + ' points sur 12');
    }, 3200);
  }

  /* ------------------------------------------------ hôpital après une mort ---------------------- */
  let wasDead = false, deadAt = null;
  function deathTick(g) {
    if (!g) return;
    if (!g.alive) {
      if (!wasDead) {
        wasDead = true; deadAt = { x: g.position.x, z: g.position.z };
        PANEL.close();
        if (S.bag > 0) { later(800, '💸 Le butin est perdu : ' + money(S.bag)); S.bag = 0; S.bagFrom = ''; changed(0); }
        cancelJobs('dead'); chaseMax = 0;
        if (DELIV.on) { stopDeliv(null); later(1600, '📦 Livraison perdue'); }
        if (TX.on) { try { taxiEnd(null); } catch (e) {} later(2200, '🚕 Service de taxi terminé'); }
      }
      return;
    }
    if (wasDead) {
      wasDead = false;
      const hs = PLACES.filter(b => b.kind === 'hospital' && b.spots.length);
      if (!hs.length || !deadAt) return;
      let best = hs[0], bd = 1e9;
      for (const b of hs) { const d = Math.hypot(b.r[0] - deadAt.x, b.r[1] - deadAt.z); if (d < bd) { bd = d; best = b; } }
      const p = L(best, best.U / 2, -Math.max(1.2, best.P * 0.6)), V0 = B.S;
      try { g.cc.setPosition(new V0(p[0], best.F + 1.0, p[1])); g.cc.setVelocity(V0.Zero()); if (g.velocity) g.velocity.setAll(0); g.yaw = Math.atan2(-best.wx, -best.wz); } catch (e) {}
      const bill = charge(2500);
      S.needs.food = Math.max(S.needs.food, 50); S.needs.energy = Math.max(S.needs.energy, 50); NEED.cap = 100; dirty = true;
      setTimeout(() => toast('🏥 ' + best.name + ' : tu as été soigné · facture ' + money(bill)), 600);
    }
  }

  /* ------------------------------------------------ les bus de la ville ------------------------ */
  // La ligne 1 « Aéroport ⇄ Néo Cité », comme dans la vraie vie : deux bus de 12 m font la navette jour et nuit.
  // Ils descendent l'avenue en se rangeant le long du trottoir à chaque arrêt (abribus, poteau, zigzag jaune),
  // s'arrêtent au feu rouge du grand carrefour, cèdent le passage aux carrefours sans feux, attendent derrière
  // une voiture ou un piéton (et klaxonnent si on leur barre la route), contournent une voiture garée sur leur
  // chemin, mettent le clignotant, et font demi-tour par une boucle à chaque terminus : sur le tarmac de
  // l'aéroport et devant Néo Cité (une petite gare routière). On monte quand les portes sont ouvertes (F près
  // d'une porte) : ticket 2 $ ou pass journée 5 $ ; assis dedans, la caméra suit le bus, F demande l'arrêt
  // (🔔), et l'on descend quand les portes s'ouvrent. Le bus n'est pas une voiture du jeu : il suit son trajet
  // (une courbe lissée, essieu avant et essieu arrière dessus) et pousse ce qu'il touche (corps physique animé).
  const BUS = {
    W: 2.55, LEN: 12, FO: 2.7, WB: 6.0, H: 3.05, WR: 0.5,          // gabarit : largeur, longueur, porte-à-faux avant, empattement, hauteur, rayon des roues
    cruise: 11.5, acc: 1.0, dec: 1.5, hard: 5.5, lat: 1.4,          // m/s et m/s² : en douceur, il y a des passagers debout
    dwell: 8, term: 20, ticket: 2, pass: 5, n: 2,
    LANE: 1.9, PULL: 4.5, COL: '#00897b',
  };
  // les arrêts, dans le sens de la marche : e [x, z] le nez du bus arrêté (terminus, le bus roule vers l'est),
  // s / n la position (z) du nez à un arrêt de l'avenue, vers le sud / vers le nord (le bus se range à droite)
  // (les abribus évitent les lampadaires : côté ouest tous les 30 m, côté est décalés de 15 m)
  const BUS_STOPS = [
    { id: 'aeroport', name: 'Aéroport', term: true, e: [-190, 230] },
    { id: 'hopital-s', name: 'Hôpital Central', s: 214 },
    { id: 'banque-s', name: 'Banque Centrale', s: 126 },
    { id: 'carrefour-s', name: 'Grand Carrefour', s: -40 },
    { id: 'autoecole-s', name: 'Auto-école', s: -100 },
    { id: 'stade-s', name: 'Stade', s: -186 },
    { id: 'neocite', name: 'Néo Cité', term: true, e: [-8, -329] },
    { id: 'stade-n', name: 'Stade', n: -168 },
    { id: 'autoecole-n', name: 'Auto-école', n: -62 },
    { id: 'carrefour-n', name: 'Grand Carrefour', n: 40 },
    { id: 'banque-n', name: 'Banque Centrale', n: 150 },
    { id: 'hopital-n', name: 'Hôpital Central', n: 192 },
  ];
  const BUS_DEST = ['Néo Cité', 'Aéroport'];
  // la direction après un arrêt (0 : vers Néo Cité, 1 : vers l'Aéroport)
  const stopDir = k => (k < 6 ? 0 : 1);
  const BP = { X: null, Z: null, HX: null, HZ: null, V: null, T: null, N: 0, L: 0, ds: 0.5, gates: [] };
  const BUSES = [];
  const RIDE = { bus: null, req: false, from: -1, el: null, txt: '', t: 0, n: 0, last: null };
  let busOk = false, busErr = 0, busSeq = 0;

  // le trajet : une boucle de points [x, z, r] (r : le rayon du virage en ce point), dans le sens de la marche
  function busCorners() {
    const P = [], p = (x, z, r) => P.push([x, z, r || 0]), A = BUS.LANE, U = BUS.PULL;
    p(-176, 230, 10);                                     // le tarmac : à gauche, vers la route de la piste
    p(-176, 268.1, 8);                                    // à droite : la voie vers l'est
    p(-58, 268.1, 60); p(-40, 268.5, 60);                 // la rue se rétrécit avant l'avenue
    p(-A, 268.5, 7);                                      // à droite dans l'avenue, vers le sud
    for (const st of BUS_STOPS.filter(q => q.s != null).sort((a, b) => b.s - a.s)) { const z = st.s; p(-A, z + 26, 30); p(-U, z + 13, 30); p(-U, z - 1, 30); p(-A, z - 14, 30); }
    p(-A, -276, 80); p(-3.5, -294, 80);                   // la route s'élargit vers Néo Cité
    p(-3.5, -310, 8);                                     // à droite : la boucle de la gare routière
    p(-38, -310, 9); p(-38, -329, 9);
    p(3.5, -329, 9);                                      // à gauche dans l'avenue, vers le nord
    p(3.5, -294, 80); p(A, -276, 80);
    for (const st of BUS_STOPS.filter(q => q.n != null).sort((a, b) => a.n - b.n)) { const z = st.n; p(A, z - 26, 30); p(U, z - 13, 30); p(U, z + 1, 30); p(A, z + 14, 30); }
    p(A, 271.5, 9);                                       // à gauche : la route de la piste, vers l'ouest
    p(-40, 271.5, 60); p(-58, 271.9, 60);
    p(-222, 271.9, 10);                                   // à gauche sur le tarmac
    p(-222, 230, 10);                                     // à gauche : le quai du terminus, vers l'est
    return P;
  }
  // les virages arrondis (un arc de cercle à chaque coin), puis un point tous les 0,5 m
  function busPath() {
    const C = busCorners(), n = C.length, pts = [];
    for (let i = 0; i < n; i++) {
      const a = C[(i + n - 1) % n], b = C[i], c = C[(i + 1) % n];
      let ux = b[0] - a[0], uz = b[1] - a[1]; const la = Math.hypot(ux, uz); ux /= la; uz /= la;
      let vx = c[0] - b[0], vz = c[1] - b[1]; const lb = Math.hypot(vx, vz); vx /= lb; vz /= lb;
      const th = Math.acos(clamp(ux * vx + uz * vz, -1, 1)), cr = ux * vz - uz * vx;
      if (!b[2] || th < 0.002) { pts.push([b[0], b[1]]); continue; }
      const d = Math.min(b[2] * Math.tan(th / 2), la * 0.48, lb * 0.48), r = d / Math.tan(th / 2), sg = cr > 0 ? 1 : -1;
      const tx = b[0] - ux * d, tz = b[1] - uz * d, ox = tx - uz * r * sg, oz = tz + ux * r * sg;
      const a0 = Math.atan2(tz - oz, tx - ox), steps = Math.max(2, Math.ceil(th * r / 0.4));
      for (let k = 0; k <= steps; k++) { const an = a0 + sg * th * k / steps; pts.push([ox + Math.cos(an) * r, oz + Math.sin(an) * r]); }
    }
    const m = pts.length, cum = [0];
    for (let i = 1; i <= m; i++) { const p0 = pts[i - 1], p1 = pts[i % m]; cum.push(cum[i - 1] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1])); }
    const L = cum[m], N = Math.round(L / 0.5), ds = L / N;
    const X = new Float32Array(N), Z = new Float32Array(N);
    for (let k = 0, j = 0; k < N; k++) {
      const s = k * ds;
      while (j < m - 1 && cum[j + 1] < s) j++;
      const p0 = pts[j], p1 = pts[(j + 1) % m], t = clamp((s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]), 0, 1);
      X[k] = p0[0] + (p1[0] - p0[0]) * t; Z[k] = p0[1] + (p1[1] - p0[1]) * t;
    }
    const HX = new Float32Array(N), HZ = new Float32Array(N), V = new Float32Array(N), T = new Int8Array(N);
    for (let k = 0; k < N; k++) {
      const a = (k + N - 1) % N, b = (k + 1) % N, dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1;
      HX[k] = dx / l; HZ[k] = dz / l;
    }
    // la vitesse permise : les virages (accélération latérale douce), le tarmac, la boucle et la petite rue
    const cap = (x, z) => (x < -168 && z > 205 && z < 264 ? 6.5 : z < -302 ? 7 : x < -8 && x > -64 && z > 262 && z < 278 ? 9 : BUS.cruise);
    for (let k = 0; k < N; k++) {
      const a = (k + N - 4) % N, b = (k + 4) % N;
      const t0 = Math.atan2(HX[a], HZ[a]), t1 = Math.atan2(HX[b], HZ[b]);
      const dth = Math.abs(Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0))), kap = dth / (8 * ds);
      V[k] = Math.min(cap(X[k], Z[k]), Math.sqrt(BUS.lat / Math.max(kap, 1e-5)));
    }
    for (let pass = 0; pass < 2; pass++) for (let k = N - 1; k >= 0; k--) { const nx = V[(k + 1) % N]; V[k] = Math.min(V[k], Math.sqrt(nx * nx + 2 * BUS.dec * ds)); }
    // le clignotant : un vrai virage (plus de 35°) dans les 22 m qui viennent, et de quel côté
    for (let k = 0; k < N; k++) {
      const b = (k + Math.round(22 / ds)) % N, t0 = Math.atan2(HX[k], HZ[k]), t1 = Math.atan2(HX[b], HZ[b]);
      const d = Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0));
      T[k] = Math.abs(d) > 0.6 ? (d > 0 ? 1 : -1) : 0;               // atan2(x, z) croît vers la droite
    }
    Object.assign(BP, { X, Z, HX, HZ, V, T, N, L, ds });
  }
  const bIdx = s => { const N = BP.N; let i = Math.floor(s / BP.ds) % N; if (i < 0) i += N; return i; };
  // un point du trajet (avec le décalage latéral d'un contournement) : [x, z]
  function busAt(s, b) {
    const N = BP.N, ds = BP.ds; s = ((s % BP.L) + BP.L) % BP.L;
    const i = Math.floor(s / ds) % N, j = (i + 1) % N, t = s / ds - Math.floor(s / ds);
    let x = BP.X[i] + (BP.X[j] - BP.X[i]) * t, z = BP.Z[i] + (BP.Z[j] - BP.Z[i]) * t;
    const o = b ? busOff(b, s) : 0;
    if (o) { x += -BP.HZ[i] * o; z += BP.HX[i] * o; }            // o > 0 : vers la gauche
    return [x, z];
  }
  // la distance le long de la boucle jusqu'à un point devant (0 … L)
  const bAhead = (from, to) => { const L = BP.L; return (((to - from) % L) + L) % L; };
  // …ou signée (négative : déjà dépassé, dans la demi-boucle derrière)
  const bSigned = (from, to) => { const d = bAhead(from, to); return d > BP.L / 2 ? d - BP.L : d; };
  // le décalage latéral du contournement d'un obstacle, à la position s du trajet (rampe r1, len à fond, retour r2)
  function busOff(b, s) {
    const A = b.avoid; if (!A) return 0;
    const u = bSigned(A.a, s);
    if (u <= 0) return 0;
    let k;
    if (u < A.r1) k = u / A.r1;
    else if (u < A.r1 + A.len) k = 1;
    else if (u < A.r1 + A.len + A.r2) k = 1 - (u - A.r1 - A.len) / A.r2;
    else return 0;
    return A.o * k * k * (3 - 2 * k);
  }
  function busNearest(x, z) {
    let best = 0, bd = 1e18;
    for (let k = 0; k < BP.N; k++) { const d = (BP.X[k] - x) ** 2 + (BP.Z[k] - z) ** 2; if (d < bd) { bd = d; best = k; } }
    return best * BP.ds;
  }
  // les feux, les carrefours sans feux et les endroits où le bus coupe une voie (céder le passage)
  function busGates() {
    const T = window.__fwTraffic, G = [];
    const sig = T && T.nodeNear ? T.nodeNear(0, 0, 4) : -1;
    if (sig >= 0) {
      G.push({ kind: 'sig', node: sig, grp: 0, s: busNearest(-BUS.LANE, 11.4) - BUS.FO - 0.4 });
      G.push({ kind: 'sig', node: sig, grp: 0, s: busNearest(BUS.LANE, -11.4) - BUS.FO - 0.4 });
    }
    for (const [nx, nz] of [[0, 270], [0, -143]]) {
      const id = T && T.nodeNear ? T.nodeNear(nx, nz, 4) : -1;
      if (id < 0) continue;
      // les passages du trajet à moins de 13 m du centre du carrefour
      let run = null;
      for (let k = 0; k <= BP.N; k++) {
        const i = k % BP.N, inside = Math.hypot(BP.X[i] - nx, BP.Z[i] - nz) < 13;
        if (inside && !run) run = { a: i * BP.ds };
        if (!inside && run) { const b = i * BP.ds; G.push({ kind: 'resv', node: id, s: run.a - BUS.FO - 0.6, len: bAhead(run.a, b) }); run = null; }
      }
    }
    // céder le passage : la boucle de Néo Cité rejoint l'avenue en coupant la voie vers le sud ; le tarmac
    // rejoint la route de la piste (voie vers l'est) ; et le bus tourne à gauche sur le tarmac en la coupant
    G.push({ kind: 'yield', s: busNearest(-10.2, -329), at: [-1, -326], box: [-8.6, -352, 8.6, -286] });
    G.push({ kind: 'yield', s: busNearest(-176, 255), at: [-174, 267], box: [-252, 263, -150, 270.3] });
    G.push({ kind: 'yield', s: busNearest(-207, 271.9), at: [-221, 268], box: [-252, 263, -212, 270.3] });
    // les passages piétons du trajet : le bus s'arrête avant les bandes pour quelqu'un qui traverse (et laisse passer
    // quelqu'un qui attend au bord, s'il peut s'arrêter en douceur)
    if (T && T.xings) {
      for (const X of T.xings(0, 0, 1e7)) {
        const inZ = i => { const rx = BP.X[i] - X.x, rz = BP.Z[i] - X.z; return Math.abs(rx * X.dx + rz * X.dz) < X.half && Math.abs(rx * X.ax + rz * X.az) < X.hw; };
        let inside = inZ(BP.N - 1);
        for (let i = 0; i < BP.N; i++) {
          const now = inZ(i);
          if (now && !inside) G.push({ kind: 'xing', id: X.id, s: ((i * BP.ds - BUS.FO - 0.9) % BP.L + BP.L) % BP.L });
          inside = now;
        }
      }
    }
    BP.gates = G;
  }

  /* --- le bus : la carrosserie (une texture pour tout le bus), les roues, les portes, les feux ---------- */
  // la texture du bus (2048 x 1024) : flanc droit (portes) en haut, flanc gauche dessous, puis l'avant,
  // l'arrière, le toit, un vantail de porte, l'enjoliveur et quelques aplats de couleur
  const BT = {
    R: [0, 0, 2048, 320], Lf: [0, 352, 2048, 320], F: [0, 704, 512, 320], Bk: [512, 704, 512, 320],
    Roof: [1024, 704, 640, 160], Door: [1680, 704, 96, 320], Hub: [1792, 704, 128, 128],
    white: [1936, 704, 48, 48], black: [1992, 704, 48, 48], grey: [1936, 760, 48, 48], teal: [1992, 760, 48, 48], dark: [1936, 816, 48, 48],
    y0: 0.3, ys: 2.86, yr: 3.02,
  };
  const BUS_Z = { fa: 6 - 2.7, ra: 6 - 2.7 - 6, fd: [4.1, 5.4], md: [-0.6, 0.7] };      // essieux, porte avant, porte du milieu (z local)
  // la position dans le dessin d'un flanc : z local (−6 … 6) et hauteur y → pixels (x, y) de la région
  const sidePx = (right, z, y) => [(right ? z + 6 : 6 - z) / 12 * 2048, (BT.ys - y) / (BT.ys - BT.y0) * 320];
  function busPaint(c, W, H) {
    const tealC = '#00897b', lime = '#c0ca33', white = '#f4f6f6';
    c.fillStyle = '#9aa0a4'; c.fillRect(0, 0, W, H);
    const glassGrad = (x0, y0, x1, y1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#2c3d47'); g.addColorStop(0.45, '#1a262e'); g.addColorStop(1, '#121b21'); return g; };
    function side(right) {
      const oy = right ? 0 : 352, P = (z, y) => { const p = sidePx(right, z, y); return [p[0], p[1] + oy]; };
      const rect = (z0, y0, z1, y1, col) => { const a = P(z0, y1), b = P(z1, y0); c.fillStyle = col; c.fillRect(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), b[1] - a[1]); };
      rect(-6, BT.y0, 6, BT.ys, white);
      // la livrée : bandeau bas turquoise, filet vert anis, bandeau haut blanc avec le nom du réseau
      rect(-6, BT.y0, 6, 0.98, tealC);
      rect(-6, 0.98, 6, 1.05, lime);
      // les vitres (teintées, avec des reflets) et les montants
      const y0 = 1.13, y1 = 2.56;
      const glass = (z0, z1) => { const a = P(z0, y1), b = P(z1, y0); const x = Math.min(a[0], b[0]), w = Math.abs(b[0] - a[0]); c.fillStyle = glassGrad(0, a[1], 0, b[1]); c.fillRect(x, a[1], w, b[1] - a[1]);
        c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(x + w * 0.15, a[1]); c.lineTo(x + w * 0.45, a[1]); c.lineTo(x + w * 0.25, b[1]); c.lineTo(x, b[1]); c.lineTo(x, a[1] + (b[1] - a[1]) * 0.6); c.closePath(); c.fill(); };
      const stops = right ? [-5.85, -4.35, -2.95, -1.55, -0.62, 0.72, 1.72, 2.9, 4.08] : [-5.85, -4.35, -2.95, -1.55, -0.15, 1.25, 2.65, 4.05, 5.85];
      for (let i = 0; i < stops.length - 1; i++) {
        const z0 = stops[i] + 0.06, z1 = stops[i + 1] - 0.06;
        if (right && z0 > -0.7 && z1 < 0.8) continue;               // la porte du milieu
        glass(z0, z1);
      }
      if (right) glass(5.48, 5.9);                                  // la petite vitre devant la porte avant
      // des passagers assis (silhouettes derrière les vitres)
      c.fillStyle = 'rgba(8,12,15,0.55)';
      const seats = right ? [-5.2, -3.6, -2.2, 1.2, 2.3, 3.4] : [-5.3, -3.9, -2.4, -0.9, 0.6, 2.0, 3.3];
      seats.forEach((z, i) => {
        if ((i * 7 + (right ? 3 : 1)) % 3 === 0) return;
        const p = P(z, 1.62), hr = 9;
        c.beginPath(); c.arc(p[0], p[1] - 14, hr, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(p[0], p[1] + 10, 20, 15, 0, Math.PI, 0); c.fill(); c.fillRect(p[0] - 20, p[1] + 10, 40, 26);
      });
      // les portes (côté droit) : l'intérieur sombre, la barre jaune et la marche
      if (right) for (const [d0, d1] of [BUS_Z.fd, BUS_Z.md]) {
        rect(d0, 0.32, d1, 2.62, '#14191d');
        rect(d0 + 0.02, 0.32, d1 - 0.02, 0.42, '#596168');
        const m = (d0 + d1) / 2; rect(m - 0.02, 0.45, m + 0.02, 2.5, '#f2c200');
        rect(d0, 2.62, d1, 2.68, '#222a2f');
      }
      // le poste de conduite (côté gauche, à l'avant) : une vitre plus grande
      if (!right) glass(4.12, 5.9);
      // les passages de roues (sombres) : le trou est dans la carrosserie, on assombrit juste le pourtour
      for (const za of [BUS_Z.fa, BUS_Z.ra]) {
        const p = P(za, 0.5), r = 0.66 / 12 * 2048;
        c.fillStyle = '#0c0f11'; c.beginPath(); c.ellipse(p[0], p[1], r, 0.68 / 2.56 * 320, 0, Math.PI, 0); c.fill();
      }
      // la grille du moteur (à l'arrière, en bas)
      for (let k = 0; k < 6; k++) rect(-5.85, 0.42 + k * 0.08, -4.75, 0.46 + k * 0.08, '#24292d');
      // le nom du réseau et la ligne
      { const p = P(right ? 2.2 : -2.2, 2.71); c.fillStyle = tealC; c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PALM BUS', p[0], p[1]); }
      { const p = P(right ? -3.6 : 3.6, 0.66); c.fillStyle = '#ffffff'; c.font = '800 30px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(right ? 'Ligne 1 · Aéroport ⇄ Néo Cité' : 'Ligne 1 · Aéroport ⇄ Néo Cité', p[0], p[1]); }
      // une publicité sur le flanc gauche (entre les essieux)
      if (!right) {
        const a = P(1.9, 0.96), b = P(-1.9, 0.34), x = a[0], y = a[1], w = b[0] - a[0], h = b[1] - a[1];
        c.fillStyle = '#3e2723'; c.fillRect(x, y, w, h);
        c.fillStyle = '#ffcc80'; c.font = '900 40px Georgia, serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Café du Parc', x + 110, y + h * 0.38);
        c.fillStyle = '#ffffff'; c.font = '600 22px system-ui, sans-serif'; c.fillText('l’espresso à 2 $ · avenue Nord', x + 110, y + h * 0.75);
        c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x + 55, y + h * 0.58, 30, 20, 0, 0, Math.PI); c.fill(); c.fillRect(x + 25, y + h * 0.36, 60, h * 0.22);
        c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.arc(x + 88, y + h * 0.5, 10, -1.2, 1.2); c.stroke();
      }
      // une ligne de séparation entre la jupe et la caisse
      c.fillStyle = 'rgba(0,0,0,0.25)'; const a = P(-6, 0.42), b = P(6, 0.42); c.fillRect(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), 3);
    }
    side(true); side(false);
    // l'avant (vu de face : le flanc droit du bus est à gauche de l'image)
    {
      const [ox, oy, w, h] = BT.F, X = x => ox + (1.275 - x) / 2.55 * w, Y = y => oy + (BT.yr - y) / (BT.yr - BT.y0) * h;
      c.fillStyle = white; c.fillRect(ox, oy, w, h);
      c.fillStyle = tealC; c.fillRect(ox, Y(0.98), w, Y(BT.y0) - Y(0.98));
      c.fillStyle = lime; c.fillRect(ox, Y(1.05), w, Y(0.98) - Y(1.05));
      // le pare-brise (un grand vitrage) et le bandeau de la girouette au-dessus
      c.fillStyle = glassGrad(0, Y(2.58), 0, Y(1.12)); c.fillRect(X(1.18), Y(2.58), X(-1.18) - X(1.18), Y(1.12) - Y(2.58));
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.moveTo(X(0.9), Y(2.58)); c.lineTo(X(0.2), Y(2.58)); c.lineTo(X(0.75), Y(1.12)); c.lineTo(X(1.15), Y(1.12)); c.closePath(); c.fill();
      c.fillStyle = '#0b0d0f'; c.fillRect(X(1.0), Y(2.92), X(-1.0) - X(1.0), Y(2.6) - Y(2.92));
      c.fillStyle = '#20262a'; c.fillRect(X(0.02), Y(2.58), 4, Y(1.12) - Y(2.58));
      // les essuie-glaces
      c.strokeStyle = '#111'; c.lineWidth = 4; c.beginPath(); c.moveTo(X(0.75), Y(1.16)); c.lineTo(X(0.1), Y(1.62)); c.moveTo(X(-0.35), Y(1.16)); c.lineTo(X(-0.95), Y(1.6)); c.stroke();
      // les phares, la calandre, le nom et la plaque
      for (const s of [1, -1]) { c.fillStyle = '#dfe6ea'; c.fillRect(X(s * 1.18), Y(0.78), X(s * 0.78) - X(s * 1.18), Y(0.58) - Y(0.78)); c.fillStyle = '#ffffff'; c.beginPath(); c.arc((X(s * 1.08) + X(s * 0.88)) / 2, (Y(0.78) + Y(0.58)) / 2, 9, 0, 7); c.fill(); }
      c.fillStyle = '#1c2226'; c.fillRect(X(0.5), Y(0.86), X(-0.5) - X(0.5), Y(0.62) - Y(0.86));
      c.fillStyle = '#ffffff'; c.font = '900 28px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PALM BUS', ox + w / 2, Y(0.92) + 2);
      c.fillStyle = '#f5f5f5'; c.fillRect(X(0.3), Y(0.52), X(-0.3) - X(0.3), Y(0.4) - Y(0.52)); c.fillStyle = '#1a237e'; c.fillRect(X(0.3), Y(0.52), 10, Y(0.4) - Y(0.52));
      c.fillStyle = '#111'; c.font = '700 18px monospace'; c.fillText('BU-101-PC', ox + w / 2 + 4, (Y(0.52) + Y(0.4)) / 2);
    }
    // l'arrière : la lunette, le numéro de ligne, les feux, la grille du moteur
    {
      const [ox, oy, w, h] = BT.Bk, X = x => ox + (x + 1.275) / 2.55 * w, Y = y => oy + (BT.yr - y) / (BT.yr - BT.y0) * h;
      c.fillStyle = white; c.fillRect(ox, oy, w, h);
      c.fillStyle = tealC; c.fillRect(ox, Y(0.98), w, Y(BT.y0) - Y(0.98));
      c.fillStyle = lime; c.fillRect(ox, Y(1.05), w, Y(0.98) - Y(1.05));
      c.fillStyle = glassGrad(0, Y(2.5), 0, Y(1.75)); c.fillRect(X(-1.05), Y(2.5), X(1.05) - X(-1.05), Y(1.75) - Y(2.5));
      c.fillStyle = '#0b0d0f'; c.fillRect(X(-0.35), Y(2.88), X(0.35) - X(-0.35), Y(2.6) - Y(2.88));
      c.fillStyle = '#ffb300'; c.font = '900 30px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', ox + w / 2, (Y(2.88) + Y(2.6)) / 2 + 2);
      for (const s of [-1, 1]) { c.fillStyle = '#7a0d0d'; c.fillRect(X(s * 1.2), Y(1.55), X(s * 0.95) - X(s * 1.2), Y(0.95) - Y(1.55)); }
      for (let k = 0; k < 7; k++) { c.fillStyle = '#263036'; c.fillRect(X(-0.8), Y(1.5) + k * 9, X(0.8) - X(-0.8), 5); }
      c.fillStyle = '#f5f5f5'; c.fillRect(X(-0.3), Y(0.56), X(0.3) - X(-0.3), Y(0.44) - Y(0.56));
      c.fillStyle = '#111'; c.font = '700 18px monospace'; c.fillText('BU-101-PC', ox + w / 2, (Y(0.56) + Y(0.44)) / 2);
    }
    // le toit (gris clair, des panneaux) et la clim
    { const [ox, oy, w, h] = BT.Roof; c.fillStyle = '#c9cdd0'; c.fillRect(ox, oy, w, h); c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 1; i < 8; i++) c.fillRect(ox + i * w / 8, oy, 2, h); }
    // un vantail de porte : deux vitres dans un cadre noir
    { const [ox, oy, w, h] = BT.Door; c.fillStyle = '#15191c'; c.fillRect(ox, oy, w, h); c.fillStyle = glassGrad(0, oy, 0, oy + h); c.fillRect(ox + 8, oy + 10, w - 16, h * 0.46); c.fillRect(ox + 8, oy + h * 0.52, w - 16, h * 0.4); c.fillStyle = '#cfd6da'; c.fillRect(ox + w - 10, oy + h * 0.45, 6, 26); }
    // l'enjoliveur de roue (gris argent, cinq trous)
    { const [ox, oy, w, h] = BT.Hub, cx = ox + w / 2, cy = oy + h / 2; c.fillStyle = '#111'; c.fillRect(ox, oy, w, h); c.fillStyle = '#9ea4a8'; c.beginPath(); c.arc(cx, cy, w * 0.36, 0, 7); c.fill(); c.fillStyle = '#5d6367'; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * w * 0.2, cy + Math.sin(a) * w * 0.2, w * 0.05, 0, 7); c.fill(); } c.fillStyle = '#c3c8cb'; c.beginPath(); c.arc(cx, cy, w * 0.09, 0, 7); c.fill(); }
    for (const [k, col] of [['white', white], ['black', '#101214'], ['grey', '#8e959a'], ['teal', tealC], ['dark', '#1b2024']]) { const r = BT[k]; c.fillStyle = col; c.fillRect(r[0], r[1], r[2], r[3]); }
  }
  // la nuit : les vitres éclairées de l'intérieur, les phares et les feux arrière (même disposition, deux fois plus petite)
  function busNight(c, W, H) {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const k = W / 2048;
    for (const right of [true, false]) {
      const oy = right ? 0 : 352;
      const a = sidePx(right, -5.8, 2.5), b = sidePx(right, 5.85, 1.16);
      c.fillStyle = '#4a3c22'; c.fillRect(Math.min(a[0], b[0]) * k, (a[1] + oy) * k, Math.abs(b[0] - a[0]) * k, (b[1] - a[1]) * k);
    }
    { const [ox, oy, w, h] = BT.F, X = x => ox + (1.275 - x) / 2.55 * w, Y = y => oy + (BT.yr - y) / (BT.yr - BT.y0) * h;
      for (const s of [1, -1]) { c.fillStyle = '#ffffff'; c.fillRect(X(s * 1.18) * k, Y(0.78) * k, (X(s * 0.78) - X(s * 1.18)) * k, (Y(0.58) - Y(0.78)) * k); }
      c.fillStyle = '#2a2418'; c.fillRect(X(1.18) * k, Y(2.58) * k, (X(-1.18) - X(1.18)) * k, (Y(1.12) - Y(2.58)) * k); }
    { const [ox, oy, w, h] = BT.Bk, X = x => ox + (x + 1.275) / 2.55 * w, Y = y => oy + (BT.yr - y) / (BT.yr - BT.y0) * h;
      for (const s of [-1, 1]) { c.fillStyle = '#b01010'; c.fillRect(X(s * 1.2) * k, Y(1.55) * k, (X(s * 0.95) - X(s * 1.2)) * k, (Y(0.95) - Y(1.55)) * k); }
      c.fillStyle = '#ffb300'; c.fillRect(X(-0.35) * k, Y(2.88) * k, (X(0.35) - X(-0.35)) * k, (Y(2.6) - Y(2.88)) * k); }
  }
  // un constructeur de maillage (positions, normales, coordonnées de texture, et couleurs au besoin)
  function meshBuilder() {
    const M = { P: [], N: [], U: [], I: [], C: null };
    const uvOf = (r, fx, fy) => [(r[0] + fx * r[2]) / 2048, 1 - (r[1] + fy * r[3]) / 1024];
    // un polygone convexe (ou en éventail depuis son premier point), n : sa normale vers l'extérieur ; l'ordre des
    // points est remis dans le sens des faces du jeu (comme quad() : produit vectoriel opposé à la normale)
    M.poly = (pts, n, uv, col) => {
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], c = pts[(i + 1) % pts.length];
        nx += (a[1] - c[1]) * (a[2] + c[2]); ny += (a[2] - c[2]) * (a[0] + c[0]); nz += (a[0] - c[0]) * (a[1] + c[1]);
      }
      if (nx * n[0] + ny * n[1] + nz * n[2] > 0) pts = [pts[0]].concat(pts.slice(1).reverse());
      const b = M.P.length / 3;
      for (const p of pts) { M.P.push(p[0], p[1], p[2]); M.N.push(n[0], n[1], n[2]); const t = uv(p); M.U.push(t[0], t[1]); if (M.C) M.C.push(col[0], col[1], col[2], 1); }
      for (let i = 1; i < pts.length - 1; i++) M.I.push(b, b + i, b + i + 1);
    };
    // une boîte posée dans une région de couleur unie
    M.box = (x0, y0, z0, x1, y1, z1, r, skip) => {
      const uv = () => uvOf(r, 0.5, 0.5), sk = skip || '';
      if (sk.indexOf('x') < 0) M.poly([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], uv);
      if (sk.indexOf('X') < 0) M.poly([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [-1, 0, 0], uv);
      if (sk.indexOf('z') < 0) M.poly([[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], [0, 0, 1], uv);
      if (sk.indexOf('Z') < 0) M.poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], uv);
      if (sk.indexOf('t') < 0) M.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], uv);
      if (sk.indexOf('b') < 0) M.poly([[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]], [0, -1, 0], uv);
    };
    M.uvOf = uvOf;
    M.make = (name, mat) => {
      const m = new B.Re(name, scene);
      m.setVerticesData('position', M.P, !!M.dyn); m.setVerticesData('normal', M.N); m.setVerticesData('uv', M.U);
      if (M.C) m.setVerticesData('color', M.C, true);
      m.setIndices(M.I); m.material = mat; m.isPickable = false;
      return m;
    };
    return M;
  }
  // la caisse : les deux flancs (troués aux passages de roues), l'avant, l'arrière, le toit et ses chanfreins,
  // le dessous, la clim sur le toit, les rétroviseurs et les pare-chocs
  function busBodyMesh(name, mat) {
    const M = meshBuilder(), hw = 1.275, hr = 1.1, { y0, ys, yr } = BT, ya = 1.12, ra = 0.62, yc = 0.5;
    for (const s of [1, -1]) {
      const right = s > 0, x = s * hw, R = right ? BT.R : BT.Lf, n = [s, 0, 0];
      const uv = p => { const q = sidePx(right, p[2], p[1]); return [(R[0] + q[0]) / 2048, 1 - (R[1] + q[1]) / 1024]; };
      // (vu de l'extérieur : à droite, l'avant du bus est à droite de l'image ; à gauche, il est à gauche)
      const quad = (z0, y_0, z1, y_1) => { const a = right ? z0 : z1, b = right ? z1 : z0; M.poly([[x, y_0, a], [x, y_0, b], [x, y_1, b], [x, y_1, a]], n, uv); };
      quad(-6, ya, 6, ys);
      // le bas de caisse entre les passages de roues
      const arches = [BUS_Z.ra, BUS_Z.fa];
      quad(-6, y0, arches[0] - ra, ya); quad(arches[0] + ra, y0, arches[1] - ra, ya); quad(arches[1] + ra, y0, 6, ya);
      for (const zc of arches) {
        const K = 10;
        for (let k = 0; k < K; k++) {
          const t0 = Math.PI - Math.PI * k / K, t1 = Math.PI - Math.PI * (k + 1) / K;
          const za = zc + Math.cos(t0) * ra, ya0 = yc + Math.sin(t0) * ra, zb = zc + Math.cos(t1) * ra, yb0 = yc + Math.sin(t1) * ra;
          // la bande au-dessus de l'arc
          if (right) M.poly([[x, ya0, za], [x, yb0, zb], [x, ya, zb], [x, ya, za]], n, uv); else M.poly([[x, yb0, zb], [x, ya0, za], [x, ya, za], [x, ya, zb]], n, uv);
          // le passage de roue (une demi-coquille sombre vers l'intérieur)
          const xi = s * 0.86, dk = M.uvOf(BT.dark, 0.5, 0.5), nn = [0, -Math.sin((t0 + t1) / 2), -Math.cos((t0 + t1) / 2)];
          if (right) M.poly([[x, ya0, za], [xi, ya0, za], [xi, yb0, zb], [x, yb0, zb]], nn, () => dk); else M.poly([[xi, ya0, za], [x, ya0, za], [x, yb0, zb], [xi, yb0, zb]], nn, () => dk);
        }
        // les côtés verticaux du passage (sous le centre de l'arc) et le fond
        const dk = M.uvOf(BT.dark, 0.5, 0.5), xi = s * 0.86;
        for (const [zz, nz] of [[zc - ra, 1], [zc + ra, -1]]) {
          const pts = [[x, y0, zz], [xi, y0, zz], [xi, yc, zz], [x, yc, zz]];
          if ((nz > 0) !== right) pts.reverse();
          M.poly(pts, [0, 0, nz], () => dk);
        }
        // le fond du passage (vu de dehors) : un demi-disque en éventail et un rectangle dessous
        const fan = [[xi, yc, zc]];
        for (let k = 0; k <= 10; k++) { const t = Math.PI * k / 10; fan.push([xi, yc + Math.sin(t) * ra, zc + Math.cos(t) * ra]); }
        M.poly(fan, [s, 0, 0], () => dk);
        M.poly([[xi, y0, zc - ra], [xi, y0, zc + ra], [xi, yc, zc + ra], [xi, yc, zc - ra]], [s, 0, 0], () => dk);
      }
      // le chanfrein du toit
      const cn = [s * 0.675, 0.738, 0], wv = M.uvOf(BT.white, 0.5, 0.5);
      if (right) M.poly([[hw, ys, -6], [hw, ys, 6], [hr, yr, 6], [hr, yr, -6]], cn, () => wv);
      else M.poly([[-hw, ys, 6], [-hw, ys, -6], [-hr, yr, -6], [-hr, yr, 6]], cn, () => wv);
    }
    // l'avant et l'arrière (des pentagones : le haut suit les chanfreins)
    const fuv = (R, front) => p => [(R[0] + (front ? (hw - p[0]) : (p[0] + hw)) / (2 * hw) * R[2]) / 2048, 1 - (R[1] + (yr - p[1]) / (yr - y0) * R[3]) / 1024];
    M.poly([[hw, y0, 6], [-hw, y0, 6], [-hw, ys, 6], [-hr, yr, 6], [hr, yr, 6], [hw, ys, 6]], [0, 0, 1], fuv(BT.F, true));
    M.poly([[-hw, y0, -6], [hw, y0, -6], [hw, ys, -6], [hr, yr, -6], [-hr, yr, -6], [-hw, ys, -6]], [0, 0, -1], fuv(BT.Bk, false));
    // le toit
    const ruv = p => [(BT.Roof[0] + (p[2] + 6) / 12 * BT.Roof[2]) / 2048, 1 - (BT.Roof[1] + (p[0] + hr) / (2 * hr) * BT.Roof[3]) / 1024];
    M.poly([[-hr, yr, -6], [hr, yr, -6], [hr, yr, 6], [-hr, yr, 6]], [0, 1, 0], ruv);
    // le dessous (sombre)
    M.box(-hw, y0, -6, hw, y0 + 0.001, 6, BT.black, 'xXzZt');
    // la clim, les rétroviseurs (bras et miroir), les pare-chocs
    M.box(-0.85, yr, -1.6, 0.85, yr + 0.26, 0.9, BT.grey, 'b');
    for (const s of [1, -1]) {
      M.box(Math.min(s * 1.27, s * 1.48), 2.38, 5.9, Math.max(s * 1.27, s * 1.48), 2.42, 5.96, BT.black);
      M.box(Math.min(s * 1.44, s * 1.56), 1.86, 5.92, Math.max(s * 1.44, s * 1.56), 2.42, 6.06, BT.black);
    }
    M.box(-1.26, y0, 6, 1.26, 0.6, 6.07, BT.black, 'b');
    M.box(-1.26, y0, -6.07, 1.26, 0.58, -6, BT.black, 'b');
    return M.make(name, mat);
  }
  // des roues autour de l'axe x : sides [[côté, x intérieur, x extérieur], …] (l'origine au centre de la roue
  // ou de l'essieu) ; l'enjoliveur est sur la face extérieure
  function busAxleMesh(name, mat, sides) {
    const M = meshBuilder(), K = 16, r = BUS.WR, tire = M.uvOf(BT.black, 0.5, 0.5);
    for (const [s, x0, x1] of sides) {
      const xo = x1, xi = x0;
      for (let k = 0; k < K; k++) {
        const a0 = k / K * Math.PI * 2, a1 = (k + 1) / K * Math.PI * 2;
        const p = (x, a) => [x, Math.cos(a) * r, Math.sin(a) * r];
        const nm = (a0 + a1) / 2, n = [0, Math.cos(nm), Math.sin(nm)];
        if (s > 0) M.poly([p(xi, a0), p(xi, a1), p(xo, a1), p(xo, a0)], n, () => tire); else M.poly([p(xo, a0), p(xo, a1), p(xi, a1), p(xi, a0)], n, () => tire);
      }
      // le flanc extérieur avec l'enjoliveur
      const cap = [];
      for (let k = 0; k < K; k++) { const a = (s > 0 ? -1 : 1) * k / K * Math.PI * 2; cap.push([xo, Math.cos(a) * r, Math.sin(a) * r]); }
      M.poly(cap, [s, 0, 0], q => M.uvOf(BT.Hub, 0.5 + q[2] / (2 * r) * s, 0.5 - q[1] / (2 * r)));
      // le flanc intérieur (noir)
      M.poly(cap.map(q => [xi, q[1], q[2]]), [-s, 0, 0], () => tire);
    }
    return M.make(name, mat);
  }
  // les vantaux des portes (quatre rectangles) : on recalcule leurs sommets quand elles s'ouvrent
  function busDoorPos(k) {
    const P = [], x = 1.283 + 0.1 * Math.min(1, k * 3), y0 = 0.36, y1 = 2.6;
    for (const [d0, d1] of [BUS_Z.fd, BUS_Z.md]) {
      const m = (d0 + d1) / 2, w = (d1 - d0) / 2, sl = 0.6 * k;
      for (const [a, b] of [[d0 - sl, m - sl], [m + sl, d1 + sl]]) P.push(x, y0, a, x, y0, b, x, y1, b, x, y1, a);
    }
    return P;
  }
  function busDoorMesh(name, mat) {
    const M = meshBuilder(), uv = BT.Door;
    // (quatre rectangles : leurs sommets sont posés par busDoorPos, dans l'ordre bas-gauche, bas-droite, haut-droite, haut-gauche)
    for (let i = 0; i < 4; i++) { const b = M.P.length / 3; M.P.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); for (let v = 0; v < 4; v++) M.N.push(1, 0, 0); M.I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    for (let i = 0; i < 4; i++) { const a = M.uvOf(uv, 0, 1), b = M.uvOf(uv, 1, 0); M.U.push(a[0], a[1], b[0], a[1], b[0], b[1], a[0], b[1]); }
    M.dyn = true;
    const m = M.make(name, mat);
    m.updateVerticesData('position', busDoorPos(0), true);
    return m;
  }
  // les feux qui changent : stop (rouges, à l'arrière) et clignotants (orange, aux quatre coins), en couleurs de sommets
  const LAMP_COL = { brakeOff: [0.3, 0.03, 0.03], tailNight: [0.62, 0.05, 0.04], brakeOn: [1, 0.1, 0.06], indOff: [0.3, 0.16, 0.03], indOn: [1, 0.62, 0.08] };
  function busLampMesh(name, mat) {
    const M = meshBuilder(); M.C = [];
    const q = (pts, n, col) => M.poly(pts, n, () => [0, 0], col);
    // 0-1 : stop gauche/droit ; 2-3 : clignotants arrière gauche/droit ; 4-5 : clignotants avant gauche/droit
    for (const s of [-1, 1]) { const a = Math.min(s * 0.96, s * 1.2), b = Math.max(s * 0.96, s * 1.2); q([[a, 0.96, -6.012], [b, 0.96, -6.012], [b, 1.3, -6.012], [a, 1.3, -6.012]], [0, 0, -1], LAMP_COL.brakeOff); }
    for (const s of [-1, 1]) { const a = Math.min(s * 0.96, s * 1.2), b = Math.max(s * 0.96, s * 1.2); q([[a, 1.33, -6.012], [b, 1.33, -6.012], [b, 1.5, -6.012], [a, 1.5, -6.012]], [0, 0, -1], LAMP_COL.indOff); }
    for (const s of [-1, 1]) { const a = Math.min(s * 0.95, s * 1.2), b = Math.max(s * 0.95, s * 1.2); q([[b, 0.8, 6.012], [a, 0.8, 6.012], [a, 0.94, 6.012], [b, 0.94, 6.012]], [0, 0, 1], LAMP_COL.indOff); }
    return M.make(name, mat);
  }
  // la girouette : le numéro et la destination en lettres orange (une texture par bus, redessinée au terminus)
  function busSignDraw(t, dest) {
    const c = t.getContext(), W = 512, H = 64;
    c.fillStyle = '#0a0b0c'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffb300'; c.textBaseline = 'middle';
    c.font = '900 46px monospace'; c.textAlign = 'center'; c.fillText('1', 34, H / 2 + 2);
    c.fillRect(64, 8, 3, H - 16);
    let f = 40; do { c.font = '800 ' + f + 'px system-ui, sans-serif'; f -= 2; } while (c.measureText(dest.toUpperCase()).width > W - 96 && f > 18);
    c.textAlign = 'center'; c.fillText(dest.toUpperCase(), 64 + (W - 64) / 2, H / 2 + 2);
    // une trame de points (comme les diodes)
    c.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1); for (let x = 0; x < W; x += 4) c.fillRect(x, 0, 1, H);
    t.update();
  }
  function busSignMesh(name, mat) {
    const M = meshBuilder();
    M.poly([[0.95, 2.62, 6.008], [-0.95, 2.62, 6.008], [-0.95, 2.9, 6.008], [0.95, 2.9, 6.008]], [0, 0, 1], p => [(0.95 - p[0]) / 1.9, (p[1] - 2.62) / 0.28]);
    M.poly([[1.281, 2.64, 4.15], [1.281, 2.64, 5.4], [1.281, 2.82, 5.4], [1.281, 2.82, 4.15]], [1, 0, 0], p => [(p[2] - 4.15) / 1.25, (p[1] - 2.64) / 0.18]);
    return M.make(name, mat);
  }
  // un bus complet : la racine (posée sur le trajet), ses morceaux, son corps physique (animé), sa girouette
  function busMake(i, s0, next) {
    if (!MAT.busBody) {
      const tex = canvasTex('busBody', 2048, 1024, busPaint), nt = canvasTex('busNight', 1024, 512, busNight);
      tex.wrapU = tex.wrapV = 0; nt.wrapU = nt.wrapV = 0;
      MAT.busBody = pbr('busBody', { tex, rough: 0.42, metal: 0.08 });
      MAT.busBody.emissiveTexture = nt; MAT.busBody.emissiveColor = new B.Ie(0, 0, 0); MAT.busBody.ecExt = true; MAT.busBody.ecNight = [1, 1, 1];
      // les feux : la couleur des sommets telle quelle (pas d'éclairage)
      MAT.busLamp = new B.ms('ec_busLamp', scene); MAT.busLamp.disableLighting = true; MAT.busLamp.diffuseColor = B.Ie.Black(); MAT.busLamp.specularColor = B.Ie.Black(); MAT.busLamp.emissiveColor = new B.Ie(1, 1, 1);
    }
    const b = { i, s: s0, v: 0, next: next || 0, phase: 'drive', t: 0, doors: 0, want: 0, blkT: 0, blk: null, honkT: 0, recT: 0, ind: 0, brake: true, acc: 0, avoid: null, held: new Set(), tok: { isBus: true, bus: i + 1 }, wheel: 0, steer: null, why: 'free', lampKey: -1, doorK: -1, dwell: 0, x: 0, z: 0, ux: 0, uz: 1, yaw: 0, fx: 0, fz: 0, gy: null, gyF: 0, gyR: 0, gT: 0, scan: null, scanT: 0, scanS: 0, pax: null, leaveS: null, far: false, wantStop: false };
    b.root = new B.Re('busRoot' + i, scene);
    b.body = busBodyMesh('busBody' + i, MAT.busBody); b.body.parent = b.root; b.body.receiveShadows = true;
    if (B.shadow) B.shadow.addShadowCaster(b.body, false);
    // les roues avant (elles braquent, chacune autour de son moyeu) et l'essieu arrière (roues jumelées)
    b.wfs = [1, -1].map(s => { const w = busAxleMesh('busWheelF' + i, MAT.busBody, [[s, -s * 0.15, s * 0.15]]); w.parent = b.root; w.position.set(s * 1.1, BUS.WR, BUS_Z.fa); return w; });
    b.wr = busAxleMesh('busWheelR' + i, MAT.busBody, [[1, 0.74, 1.25], [-1, -0.74, -1.25]]); b.wr.parent = b.root; b.wr.position.set(0, BUS.WR, BUS_Z.ra);
    b.doorM = busDoorMesh('busDoors' + i, MAT.busBody); b.doorM.parent = b.root;
    b.lamps = busLampMesh('busLamps' + i, MAT.busLamp); b.lamps.parent = b.root;
    b.signT = new B.zo('ec_busSign' + i + 'T', { width: 512, height: 64 }, scene, true);
    b.signMat = new B.ms('ec_busSign' + i, scene); b.signMat.emissiveTexture = b.signT; b.signMat.diffuseColor = B.Ie.Black(); b.signMat.specularColor = B.Ie.Black(); b.signMat.disableLighting = true;
    b.sign = busSignMesh('busSign' + i, b.signMat); b.sign.parent = b.root;
    b.signDest = '';
    b.parts = [b.body, b.wfs[0], b.wfs[1], b.wr, b.doorM, b.lamps, b.sign];
    for (const m of b.parts) m.isPickable = false;
    // le corps physique : une boîte animée (le bus pousse ce qu'il touche ; le joueur ne le traverse pas)
    try {
      const col = B.yi.CreateBox('busCol' + i, { width: 2.5, height: 2.7, depth: 11.8 }, scene);
      col.isVisible = false; col.isPickable = false;
      const Q = new B.S(0, 0, 0).toQuaternion().constructor;
      col.rotationQuaternion = Q.RotationYawPitchRoll(0, 0, 0);
      const agg = new B.ha(col, B.Fa.BOX, { mass: 0, friction: 0.5, restitution: 0.05 }, scene);
      const body = agg.body;
      if (body.setMotionType) body.setMotionType(1);                            // animé
      if (typeof body.setPrestepType !== 'function') body.disablePreStep = false;
      b.col = col; b.phys = body; b.Q = Q;
      busJump(b);
    } catch (e) { console.warn('fusion eco: bus (collision)', e); }
    // ce que la circulation voit du bus : trois points (arrière, milieu, avant)
    const tag = (len) => ({ isBus: true, bus: i + 1, size: [BUS.W, 3.1, len], speed: 0, vx: 0, vz: 0, why: 'free' });
    b.tags = [tag(21), tag(12), tag(3)];
    busPose(b, 0);
    return b;
  }

  /* --- la conduite ------------------------------------------------------------------------------------ */
  // les arrêts sur le trajet : la position de l'essieu avant quand le bus est arrêté, et le temps de parcours
  function busStopsInit() {
    BUS_STOPS.forEach((st, k) => {
      const nose = st.e ? st.e : st.s != null ? [-BUS.PULL, st.s] : [BUS.PULL, st.n];
      st.k = k; st.nose = nose;
      st.sA = ((busNearest(nose[0], nose[1]) - BUS.FO) % BP.L + BP.L) % BP.L;
      const i = bIdx(st.sA); st.hx = BP.HX[i]; st.hz = BP.HZ[i];
      st.dir = stopDir(k);
    });
    // le temps de parcours (sans les arrêts) : la vitesse permise, un peu moins dans la vraie circulation
    const N = BP.N, TT = new Float32Array(N + 1);
    for (let k = 0; k < N; k++) TT[k + 1] = TT[k] + BP.ds / Math.max(2, BP.V[k] * 0.82);
    BP.TT = TT;
  }
  const busTT = s => { const k = bIdx(s); return BP.TT[k]; };
  // le temps (s) qu'il faut au bus b pour arriver à l'arrêt k (avec les arrêts du chemin)
  function busEta(b, k) {
    const st = BUS_STOPS[k], tot = BP.TT[BP.N];
    if (b.phase !== 'drive' && b.next === k) return 0;
    let t = busTT(st.sA) - busTT(b.s); if (t < 0) t += tot;
    let j = b.next;
    if (b.phase !== 'drive') { t += Math.max(0, b.dwell - b.t) + 2; j = (j + 1) % BUS_STOPS.length; }
    for (let n = 0; n < BUS_STOPS.length && j !== k; n++, j = (j + 1) % BUS_STOPS.length) t += BUS_STOPS[j].term ? BUS.term + 6 : 9;
    return t;
  }
  // la direction affichée sur la girouette
  const busDir = b => (b.phase !== 'drive' && BUS_STOPS[b.next].term ? (b.next === 0 ? 0 : 1) : b.next >= 1 && b.next <= 6 ? 0 : 1);

  // le sol sous le trajet : la route est à plat (y = 0), sauf là où l'on mesure autre chose de plausible
  function busGround(x, z) {
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    if (!pe || !pe.raycast) return 0;
    try {
      const r = pe.raycast(new V(x, 1.2, z), new V(x, -2, z));
      if (r && r.hasHit && r.hitPointWorld.y > -0.3 && r.hitPointWorld.y < 0.35) return r.hitPointWorld.y;
    } catch (e) {}
    return 0;
  }
  // le corps du bus suit le bus en roulant (il pousse ce qu'il touche, à la vitesse du bus). Le moteur physique le déplace
  // lui-même juste avant chaque pas de calcul, vers la position qu'on lui donne ; mais il la lit dans une copie qui n'est
  // recalculée qu'au moment de dessiner l'image (après la physique) : le corps visait alors l'endroit où il était déjà,
  // et restait planté (une boîte invisible de 12 m en pleine avenue), ou avançait par à-coups et projetait les voitures.
  // On le place donc nous-mêmes avant chaque pas : vers le bus, à la vitesse du bus (et d'un coup s'il est loin, quand le
  // bus vient d'être posé ailleurs : à sa création, il naît à l'origine du monde).
  let busPhysHook = null;
  function busColStep() {
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    const sub = pe && pe.getSubTimeStep ? pe.getSubTimeStep() : 0;
    const h = sub > 0 ? sub / 1000 : (pe && pe.getTimeStep ? pe.getTimeStep() : 1 / 60) || 1 / 60;
    for (const b of BUSES) {
      const c = b.col, body = b.phys, P = b.cp;
      if (!c || !body || !P) continue;
      try {
        const q = c.position, dx = P.x - q.x, dy = P.y - q.y, dz = P.z - q.z, d = Math.hypot(dx, dy, dz);
        if (b.colJump || d > 6) {
          b.colJump = false;
          if (body.setPrestepType) body.setPrestepType(1);                       // posé d'un coup
          q.set(P.x, P.y, P.z);
          try { body.setLinearVelocity(V.Zero()); body.setAngularVelocity(V.Zero()); } catch (e) {}
        } else {
          if (body.setPrestepType) body.setPrestepType(2);                       // il roule jusque-là
          const m = Math.min(d, Math.max(Math.abs(b.v || 0) * h * 1.15, d * 0.35)), k = d > 1e-6 ? m / d : 0;
          q.set(q.x + dx * k, q.y + dy * k, q.z + dz * k);
        }
        b.Q.RotationYawPitchRollToRef(P.yaw, P.pitch, 0, c.rotationQuaternion);
        c.computeWorldMatrix(true);
      } catch (e) { if (busErr++ < 3) console.warn('fusion eco: bus (corps)', e); }
    }
  }
  function busJump(b) {
    b.colJump = true;
    if (!busPhysHook && scene.onBeforePhysicsObservable) busPhysHook = scene.onBeforePhysicsObservable.add(busColStep);
  }
  // la pose : l'essieu avant sur le trajet, l'essieu arrière six mètres derrière (sur le trajet lui aussi)
  function busPose(b, dt) {
    const F = busAt(b.s, b);
    let sr = b.s - BUS.WB, R = busAt(sr, b);
    for (let it = 0; it < 3; it++) { const c = Math.hypot(F[0] - R[0], F[1] - R[1]); if (Math.abs(c - BUS.WB) < 0.005) break; sr -= BUS.WB - c; R = busAt(sr, b); }
    let ux = F[0] - R[0], uz = F[1] - R[1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    b.ux = ux; b.uz = uz; b.yaw = Math.atan2(ux, uz);
    b.x = R[0] - ux * BUS_Z.ra; b.z = R[1] - uz * BUS_Z.ra;
    b.fx = F[0]; b.fz = F[1];
    // le sol (mesuré de temps en temps aux deux essieux) : la hauteur et l'inclinaison
    b.gT -= dt;
    if (b.gT <= 0 || b.gy == null) { b.gT = 0.35; b.gyF = busGround(F[0], F[1]); b.gyR = busGround(R[0], R[1]); }
    const gy = (b.gyF + b.gyR) / 2, pitch = Math.atan2(b.gyR - b.gyF, BUS.WB);
    b.gy = b.gy == null ? gy : b.gy + (gy - b.gy) * Math.min(1, dt * 6);
    b.root.position.set(b.x, b.gy, b.z);
    b.root.rotation.set(pitch, b.yaw, 0);
    if (b.col) { const P = b.cp || (b.cp = {}); P.x = b.x; P.y = b.gy + 1.65; P.z = b.z; P.yaw = b.yaw; P.pitch = pitch; }   // (le corps y va : busColStep)
    // les roues : elles tournent, et celles de devant braquent
    b.wheel = (b.wheel + b.v * dt / BUS.WR) % (Math.PI * 2);
    const i = bIdx(b.s), steer = clamp(Math.atan2(Math.sin(Math.atan2(BP.HX[i], BP.HZ[i]) - b.yaw), Math.cos(Math.atan2(BP.HX[i], BP.HZ[i]) - b.yaw)), -0.7, 0.7);
    b.steer = b.steer == null ? steer : b.steer + (steer - b.steer) * Math.min(1, dt * 8);
    for (const w of b.wfs) { w.rotation.x = b.wheel; w.rotation.y = b.steer; }
    b.wr.rotation.x = b.wheel;
  }
  // les portes ouvertes ou fermées (1,1 s), redessinées seulement quand elles bougent
  function busDoorsTick(b, dt) {
    const k = clamp(b.doors + Math.sign(b.want - b.doors) * dt / 1.1, 0, 1);
    if (k === b.doors && b.doorK === k) return;
    b.doors = k;
    if (b.doorK !== k) { b.doorK = k; b.doorM.updateVerticesData('position', busDoorPos(k), true); }
  }
  // les feux : stop, clignotants (1,5 Hz), feux de position la nuit
  function busLamps(b, night) {
    const blink = (performance.now() % 666) < 333;
    const Lft = b.ind < 0 && blink, Rgt = b.ind > 0 && blink;
    const key = (b.brake ? 1 : 0) + (Lft ? 2 : 0) + (Rgt ? 4 : 0) + (night ? 8 : 0);
    if (key === b.lampKey) return;
    b.lampKey = key;
    const C = b.lampC || (b.lampC = new Float32Array(24 * 4));
    const set = (q, c) => { for (let v = 0; v < 4; v++) { const o = (q * 4 + v) * 4; C[o] = c[0]; C[o + 1] = c[1]; C[o + 2] = c[2]; C[o + 3] = 1; } };
    const br = b.brake ? LAMP_COL.brakeOn : night ? LAMP_COL.tailNight : LAMP_COL.brakeOff;
    set(0, br); set(1, br);
    set(2, Lft ? LAMP_COL.indOn : LAMP_COL.indOff); set(3, Rgt ? LAMP_COL.indOn : LAMP_COL.indOff);
    set(4, Lft ? LAMP_COL.indOn : LAMP_COL.indOff); set(5, Rgt ? LAMP_COL.indOn : LAMP_COL.indOff);
    b.lamps.updateVerticesData('color', C);
  }

  // ce qu'il y a devant le bus, sur sa largeur (et le contournement en cours) : la distance libre le long du
  // trajet avant l'obstacle le plus proche (de l'essieu avant), et ce que c'est
  function busScan(b, people) {
    const D = window.__kitDbg, N = BP.N, ds = BP.ds, k0 = bIdx(b.s), frac = b.s - Math.floor(b.s / ds) * ds, LOOK = 48, nK = Math.round(LOOK / ds);
    let best = 1e9, who = null;
    const test = (x, z, hl, hw, yaw, kind, obj, sp) => {
      const dx = x - b.fx, dz = z - b.fz;
      if (dx * dx + dz * dz > (LOOK + 10) * (LOOK + 10)) return;
      if (dx * b.ux + dz * b.uz < -4) return;                                  // derrière l'essieu avant
      let bj = 0, bd = 1e18;
      for (let j = 0; j <= nK; j += 3) { const i = (k0 + j) % N, ex = BP.X[i] - x, ez = BP.Z[i] - z, d = ex * ex + ez * ez; if (d < bd) { bd = d; bj = j; } }
      for (let j = Math.max(0, bj - 2); j <= Math.min(nK, bj + 2); j++) { const i = (k0 + j) % N, ex = BP.X[i] - x, ez = BP.Z[i] - z, d = ex * ex + ez * ez; if (d < bd) { bd = d; bj = j; } }
      if (bd > 81) return;                                                      // à plus de 9 m du trajet
      const i = (k0 + bj) % N, tx = BP.HX[i], tz = BP.HZ[i], nx = -tz, nz = tx;
      const rx = x - BP.X[i], rz = z - BP.Z[i], lat = rx * nx + rz * nz, lon = rx * tx + rz * tz;
      let eN = hw, eT = hl;
      if (yaw != null) { const fx = Math.sin(yaw), fz = Math.cos(yaw), fn = Math.abs(fx * nx + fz * nz), ft = Math.abs(fx * tx + fz * tz); eN = fn * hl + ft * hw; eT = ft * hl + fn * hw; }
      const o = busOff(b, (k0 + bj) * ds);
      if (Math.abs(lat - o) > BUS.W / 2 + 0.35 + eN) return;
      const near = bj * ds - frac + lon - eT;                                   // de l'essieu avant au bord de l'obstacle
      if (near + 2 * eT < BUS.FO - 0.4) return;                                 // à côté du bus, pas devant
      const gap = kind === 'person' || kind === 'player' ? 2.4 : kind === 'bus' ? 3 : (Math.abs(sp || 0) < 0.4 ? 3.6 : 2.2);
      const lim = Math.max(0, near - BUS.FO) - gap;
      if (lim < best) { best = lim; who = { kind, obj, x, z, lat, eN, eT, near, sp: sp || 0, yaw }; }
    };
    if (D && D.vehicles) for (const v of D.vehicles) {
      const p = v.position; if (!p || p.y > (b.gy || 0) + 3.5 || v === b.col) continue;
      const sz = v.size || [1.9, 1.5, 4.4];
      test(p.x, p.z, sz[2] / 2, sz[0] / 2, typeof v.yaw === 'number' ? v.yaw : null, 'car', v, typeof v.speed === 'number' ? v.speed : 0);
    }
    const g = player();
    if (g && g.alive && D && !D.car && !RIDE.bus) test(g.position.x, g.position.z, 0.35, 0.35, null, 'player', g, 0);
    for (let i = 0; i < people.length; i += 2) test(people[i], people[i + 1], 0.3, 0.3, null, 'person', null, 0);
    // l'autre bus : la distance le long du trajet (12 m de bus, plus l'écart)
    for (const o of BUSES) {
      if (o === b) continue;
      const d = bAhead(b.s, o.s);
      if (d < 70 && !(o.avoid && Math.abs(busOff(o, o.s)) > 2)) { const lim = d - BUS.LEN - 3.5; if (lim < best) { best = lim; who = { kind: 'bus', obj: o, near: d - BUS.LEN + BUS.FO, sp: o.v }; } }
    }
    return { lim: best, who };
  }
  // céder le passage : une voiture qui arrive vers le point de conflit (moins de 6,5 s) ou qui y est arrêtée
  function busYieldBusy(gt) {
    const D = window.__kitDbg; if (!D || !D.vehicles) return false;
    const [ax, az] = gt.at, [x0, z0, x1, z1] = gt.box;
    for (const v of D.vehicles) {
      const p = v.position; if (!p || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1 || p.y > 3.5) continue;
      const d = Math.hypot(ax - p.x, az - p.z);
      if (d < 8) return true;
      const sp = typeof v.speed === 'number' ? v.speed : 0; if (Math.abs(sp) < 1 || typeof v.yaw !== 'number') continue;
      const s = sp < 0 ? -1 : 1, fx = Math.sin(v.yaw) * s, fz = Math.cos(v.yaw) * s;
      if (((ax - p.x) * fx + (az - p.z) * fz) / d < 0.5) continue;
      if (d / Math.abs(sp) < 6.5) return true;
    }
    return false;
  }
  // le contournement : décalage vers la gauche (o > 0), une rampe de r1 mètres, len mètres à fond, puis le retour.
  // Une voiture garée qui dépasse sur la voie : dès qu'on la voit ; une voiture arrêtée de la circulation : après 4,5 s
  function busAvoidStart(b, who) {
    if (!who || who.kind !== 'car' || Math.abs(who.sp) > 0.4) return false;
    const v = who.obj, c2 = v && v._fwC;
    if (c2 && !c2.parked && c2.why && c2.why !== 'free') return false;          // il attend au feu, dans la file : on attend aussi
    // seulement sur l'avenue
    if (Math.abs(b.fx) > 6.5 || b.fz > 255 || b.fz < -296) return false;
    const pS = who.near, pE = who.near + 2 * who.eT;                            // l'obstacle (de l'essieu avant)
    const full0 = pS - BUS.FO - 1;                                              // décalé à fond avant que l'avant n'y arrive
    let r1 = 8, a = full0 - r1;
    if (a < 0) { a = 0; r1 = Math.max(3.5, full0); }                            // arrêté tout près : un coup de volant plus franc
    const len = Math.max(0, pE + BUS.WB + 1.5 - (a + r1)), r2 = 12, span = a + r1 + len + r2;
    // pas dans un carrefour à feux, ni juste avant l'arrêt où l'on va s'arrêter
    for (const gt of BP.gates) if (gt.kind === 'sig') { const dd = bSigned(b.s, gt.s); if (dd > -20 && dd < span + 6) return false; }
    const dS = bSigned(b.s, BUS_STOPS[b.next].sA);
    if (b.wantStop && dS > 0 && dS < span + 4) return false;
    const need = who.lat + who.eN + BUS.W / 2 + 0.5;
    if (need > 4.6) return false;
    const o = Math.max(0.6, need + 0.15), left = o + BUS.W / 2 + 0.25;              // (même s'il ne dépasse qu'un peu)
    // le temps de faire le tour (on part peut-être à l'arrêt)
    const T = b.v > 4 ? span / b.v : Math.sqrt(2 * span / BUS.acc) + 1;
    // l'avenue est droite : on compte par rapport au milieu de notre voie (à gauche > 0) et le long de l'avenue
    const dir = b.uz < 0 ? -1 : 1, laneX = dir * BUS.LANE, D = window.__kitDbg;
    for (const q of D.vehicles) {
      if (q === v || q === b.col) continue;
      const p = q.position; if (!p || p.y > (b.gy || 0) + 3.5) continue;
      const f = (p.z - b.fz) * dir, l = (p.x - laneX) * -dir;
      if (f < -10 || f > 220 || Math.abs(l) > 9) continue;
      const sz = q.size || [1.9, 1.5, 4.4], yw = typeof q.yaw === 'number' ? q.yaw : 0;
      const sa = Math.abs(Math.sin(yw)), ca = Math.abs(Math.cos(yw));
      const eN = sa * sz[2] / 2 + ca * sz[0] / 2, eT = ca * sz[2] / 2 + sa * sz[0] / 2;
      const sp = typeof q.speed === 'number' ? q.speed : 0;
      const towards = Math.abs(sp) > 0.5 && Math.cos(yw) * dir * Math.sign(sp) < -0.3;
      // là où l'on passe, à gauche de notre voie : rien d'arrêté, personne qui arrive avant qu'on ait fini
      if (l - eN < left && l + eN > BUS.W / 2 - 0.2 && f + eT > a - 1) {
        if (towards) { if (f - eT < span + 12 + Math.abs(sp) * T) return false; }
        else if (f - eT < span + 6) return false;
      }
      // là où l'on revient dans la voie, juste après l'obstacle : de la place
      if (Math.abs(l) < eN + BUS.W / 2 + 0.2 && f - eT > pE && f - eT < pE + BUS.WB + 10 && Math.abs(sp) < 0.5) return false;
    }
    b.avoid = { a: b.s + a, r1, len, r2, o, obj: v };
    b.blkT = 0; b.scanT = 0;
    return true;
  }
  function busOffEnd(b) { const A = b.avoid; return A ? A.a + A.r1 + A.len + A.r2 : 0; }

  // un pas de simulation pour un bus
  function busStep(b, dt, people, now) {
    const T = window.__fwTraffic, st = BUS_STOPS[b.next];
    let lim = 1e9, why = 'free';
    // l'arrêt : y aller (ou le passer s'il n'y a personne)
    const dS = bSigned(b.s, st.sA);
    if (b.phase === 'drive') {
      const g = player(), D = window.__kitDbg;
      if (dS > 80) b.pax = null;
      else if (b.pax == null) b.pax = st.term || rnd() < 0.72;              // des gens attendent, ou veulent descendre
      let wantStop = st.term || b.pax || (RIDE.bus === b && RIDE.req);
      if (!wantStop && g && g.alive && D && !D.car && !RIDE.bus) {
        const [nx, nz] = st.nose; if (Math.hypot(g.position.x - nx, g.position.z - nz) < 22) wantStop = true;   // tu attends à l'arrêt
      }
      b.wantStop = !!wantStop;
      if (wantStop && dS > -1.5 && (dS > b.v * b.v / (2 * BUS.hard) - 0.5 || b.v < 2)) { if (dS < lim) { lim = Math.max(0, dS); why = 'stop'; } }
      else if (dS < -0.3 || (!wantStop && dS < 0)) { b.next = (b.next + 1) % BUS_STOPS.length; b.pax = null; }
      b.ind = wantStop && dS < 32 && dS > 1 && !st.term ? 1 : b.ind;
      // arrivé (ou bloqué près de l'arrêt : une voiture garée sur la baie, une longue attente : on ouvre là,
      // comme un vrai chauffeur ; les gens marchent jusqu'au bus)
      const bk = b.blk, bkPark = bk && bk.kind === 'car' && Math.abs(bk.sp || 0) < 0.4 && !(bk.obj && bk.obj._fwC && !bk.obj._fwC.parked);
      if (wantStop && b.v < 0.35 && (dS < 0.4 || (b.blkT > 2.5 && bk && bk.kind !== 'bus' && (dS < 16 || (dS < 60 && (bkPark || b.blkT > 8)))))) {
        b.phase = 'stop'; b.t = 0; b.want = 1; b.ind = 0; b.v = 0;
        b.dwell = st.term ? BUS.term : BUS.dwell;
        busSound(b, 'busdoor');
        if (st.term) busSignSet(b);
      }
    }
    if (b.phase === 'stop') {
      lim = 0; why = 'stop';
      b.t += dt;
      // quelqu'un qui arrive en courant : le chauffeur attend un peu (25 s au plus)
      const g = player(), D = window.__kitDbg;
      if (g && g.alive && D && !D.car && !RIDE.bus && b.want === 1 && b.t > b.dwell - 2.5 && b.t < 25) {
        for (const d of busDoorsWorld(b)) if (Math.hypot(g.position.x - d[0], g.position.z - d[1]) < 7) { b.t = b.dwell - 2.5; break; }
      }
      if (b.want === 1 && b.doors >= 1 && b.t >= b.dwell) { b.want = 0; busSound(b, 'beep'); }
      if (b.want === 0 && b.doors <= 0) { b.phase = 'go'; b.t = 0; }
    } else if (b.phase === 'go') {
      // portes fermées : clignotant à gauche, on regarde, on repart
      lim = 0; why = 'stop'; b.t += dt; b.ind = -1;
      if (b.t > 1.6) { b.phase = 'drive'; b.next = (b.next + 1) % BUS_STOPS.length; b.pax = null; b.leaveS = b.s; if (BUS_STOPS[b.next].term) busSignSet(b); }
    }
    // les obstacles (10 fois par seconde)
    b.scanT -= dt;
    if (b.scanT <= 0 || !b.scan) { b.scanT = 0.1; b.scan = busScan(b, people); b.scanS = b.s; }
    const obs = b.scan.lim - (b.s - b.scanS);
    // une voiture garée qui dépasse sur la voie, devant : on la contourne sans attendre d'être arrêté derrière
    const sw = b.scan.who;
    if (b.phase === 'drive' && !b.avoid && sw && sw.kind === 'car' && sw.near < 40 && now - (b.avT || 0) > 500) {
      const D = window.__kitDbg, c2 = sw.obj && sw.obj._fwC;
      if (Math.abs(sw.sp) < 0.4 && sw.obj !== (D && D.car) && (!c2 || c2.parked)) { b.avT = now; busAvoidStart(b, sw); }
    }
    if (b.scan.who && obs < lim) { lim = obs; why = b.scan.who.kind !== 'bus' ? 'blocked' : 'queue'; }
    // les feux, les carrefours sans feux, céder le passage
    if (b.phase === 'drive') for (const gt of BP.gates) {
      const dd = bSigned(b.s, gt.s);
      if (gt.kind === 'sig') {
        if (dd < -0.5 || dd > 70 || !T || !T.phase) continue;
        const ph = T.phase(gt.node, gt.grp);
        if (ph === 'R' || (ph === 'A' && (b.v < 1.5 || dd > b.v * b.v / 6 + 1))) { if (dd < lim) { lim = Math.max(0, dd); why = 'sig'; } }
      } else if (gt.kind === 'resv') {
        if (!T || !T.reserve) continue;
        if (b.held.has(gt)) {
          if (dd < -(gt.len + 12.5)) { T.release(gt.node, b.tok); b.held.delete(gt); }
          else if (dd > 0.8 && obs < dd + gt.len + 2) { T.release(gt.node, b.tok); b.held.delete(gt); if (dd < lim) { lim = dd; why = 'junction'; } }
          else T.reserve(gt.node, b.tok);
        } else if (dd > -1 && dd < 26) {
          if (obs > dd + gt.len + 2 && T.reserve(gt.node, b.tok)) b.held.add(gt);
          else if (dd < lim) { lim = Math.max(0, dd); why = 'junction'; }
        }
      } else if (gt.kind === 'yield') {
        if (dd < -0.5 || dd > 32) continue;
        if (busYieldBusy(gt)) { if (dd < lim) { lim = Math.max(0, dd); why = 'yield'; } }
      } else if (gt.kind === 'xing') {
        if (dd < -2 || dd > 45 || !T || !T.xingStop) continue;
        if (T.xingStop(gt.id, dd, b.v, b.tok)) { if (dd < lim) { lim = Math.max(0, dd); why = 'ped'; } }
      }
    }
    // la vitesse : celle du trajet (virages), et de quoi s'arrêter en douceur avant la limite
    const k = bIdx(b.s);
    let vt = Math.min(BP.V[k], Math.sqrt(2 * BUS.dec * Math.max(0, lim - 0.3)));
    if (lim < 0.15) vt = 0;
    const v0 = b.v;
    if (b.v < vt) b.v = Math.min(vt, b.v + BUS.acc * (b.v < 3 ? 1.15 : 1) * dt);
    else {
      const need = lim < 70 ? b.v * b.v / (2 * Math.max(0.25, lim - 0.15)) : 0;
      b.v = Math.max(vt, b.v - clamp(Math.max(BUS.dec, need), 0, BUS.hard) * dt);
    }
    if (lim <= 0.02 && b.v < 0.6) b.v = 0;
    b.s = (b.s + b.v * dt) % BP.L;
    b.acc = (b.v - v0) / Math.max(dt, 1e-3);
    b.brake = b.v < 0.05 || b.acc < -0.35;
    b.why = why;
    // bloqué : klaxon, contournement, ou la voiture de la circulation s'en va
    const blocked = b.phase === 'drive' && b.v < 0.3 && (why === 'blocked' || why === 'queue');
    b.blk = blocked ? b.scan.who : null;
    b.blkT = blocked ? b.blkT + dt : 0;
    if (blocked && b.blk) {
      const w = b.blk;
      if ((w.kind === 'player' || (w.kind === 'car' && (window.__kitDbg && w.obj === window.__kitDbg.car))) && b.blkT > 1.5 && now - b.honkT > 4000) { b.honkT = now; busSound(b, 'horn'); }
      if (w.kind === 'car' && b.blkT > 4.5 && !b.avoid) busAvoidStart(b, w);
      if (w.kind === 'car' && b.blkT > 10 && T && T.recycleCar && w.obj && w.obj._fwC && now - b.recT > 3000) { b.recT = now; if (T.recycleCar(w.obj)) b.blkT = 0; }
      if (w.kind === 'person' && b.blkT > 3 && now - b.honkT > 6000) { b.honkT = now; busSound(b, 'horn'); }
    }
    if (b.avoid && bSigned(b.s - BUS.WB - 4, busOffEnd(b)) < 0) b.avoid = null;
    // les clignotants : un vrai virage devant, ou le départ d'un arrêt
    if (b.phase === 'drive') {
      const t = BP.T[k];
      if (b.leaveS != null && bAhead(b.leaveS, b.s) < 14) b.ind = -1;
      else { b.leaveS = null; if (!(why === 'stop' && b.ind === 1)) b.ind = t; }
      if (b.avoid) { const u = bSigned(b.avoid.a, b.s); b.ind = u < b.avoid.r1 ? -1 : u > b.avoid.r1 + b.avoid.len - 4 && u < busOffEnd(b) - b.avoid.a ? 1 : b.ind; }
    }
    // ce que la circulation voit : trois points le long du bus
    const tg = b.tags, sp = b.v;
    for (let j = 0; j < 3; j++) { const t = tg[j]; t.speed = sp; t.vx = b.ux * sp; t.vz = b.uz * sp; t.why = b.phase === 'drive' ? (why === 'free' || why === 'queue' ? 'free' : why) : 'stop'; }
  }
  // les portes dans le monde (avant, milieu) : [x, z] sur le flanc droit, et un peu dehors
  function busDoorsWorld(b, out) {
    const rx = b.uz, rz = -b.ux, o = out || 0.2, X = BUS.W / 2 + o, P = [];
    for (const zc of [(BUS_Z.fd[0] + BUS_Z.fd[1]) / 2, (BUS_Z.md[0] + BUS_Z.md[1]) / 2]) P.push([b.x + rx * X + b.ux * zc, b.z + rz * X + b.uz * zc]);
    return P;
  }
  // un son du bus, seulement près du joueur (plus faible de loin)
  function busSound(b, kind) {
    const g = player(); if (!g) return;
    const range = kind === 'horn' ? 75 : 40, d = Math.hypot(g.position.x - b.x, g.position.z - b.z);
    if (d > range && RIDE.bus !== b) return;
    sound(kind, RIDE.bus === b ? 0.7 : clamp(1 - d / range, 0.15, 1));
  }
  function busSignSet(b) {
    const dest = BUS_DEST[busDir(b)];
    if (b.signDest === dest) return;
    b.signDest = dest; busSignDraw(b.signT, dest);
  }
  // les points d'obstacle pour la circulation : [x, z, demi-longueur, demi-largeur, étiquette]
  function busObstacles() {
    const out = [];
    for (const b of BUSES) {
      const offs = [-4, 0, 4];
      for (let j = 0; j < 3; j++) out.push([b.x + b.ux * offs[j], b.z + b.uz * offs[j], 2, 1.28, b.tags[j]]);
    }
    return out;
  }

  // la mise en route : le trajet, les arrêts, les deux bus (dès que la circulation connaît ses carrefours)
  let busWaitT = 0;
  function busStart() {
    const T = window.__fwTraffic;
    if (!(T && T.ready) && busWaitT < 25) return false;
    busGates();
    BUSES.push(busMake(0, 300, 2), busMake(1, 1275, 10));
    for (const b of BUSES) { b.v = 8; busSignSet(b); }
    if (T && T.addObstacles) T.addObstacles(busObstacles);
    busOk = true;
    console.log('fusion eco: bus ' + BUSES.length + ' · ligne ' + Math.round(BP.L) + ' m · ' + BUS_STOPS.length + ' arrêts · ' + BP.gates.filter(g => g.kind !== 'xing').length + ' carrefours · ' + BP.gates.filter(g => g.kind === 'xing').length + ' passages piétons');
    return true;
  }
  let busPeopleT = 0;
  const busPeople = [];
  function busTick(dt, pos) {
    if (!busBuilt) return;
    if (!busOk) { busWaitT += dt; if (!busStart()) return; }
    const now = performance.now();
    // les gens autour (piétons, personnages) : 4 fois par seconde
    busPeopleT -= dt;
    if (busPeopleT <= 0) {
      busPeopleT = 0.25; busPeople.length = 0;
      try { const L0 = window.__fwLife; if (L0 && L0.eachPerson) L0.eachPerson((x, y, z) => { for (const b of BUSES) if (Math.abs(x - b.fx) < 60 && Math.abs(z - b.fz) < 60) { busPeople.push(x, z); break; } }); } catch (e) {}
      try { const D = window.__kitDbg, npcs = D && D.npcs; if (npcs) for (const n of npcs) { if (n.alive === false) continue; const p = n.position || (n.root && n.root.position); if (p) busPeople.push(p.x, p.z); } } catch (e) {}
    }
    const O = window.__fwOmega, nk = O && typeof O.nightK === 'number' ? O.nightK : 0, night = nk > 0.35;
    if (MAT.busBody) MAT.busBody.emissiveColor.set(nk * 0.9, nk * 0.86, nk * 0.8);
    const cam = scene.activeCamera, cp = cam ? cam.globalPosition || cam.position : null;
    for (const b of BUSES) {
      try {
        // le temps passe vite quand tu dors : le bus fait de grands pas, sans à-coups
        let left = dt;
        while (left > 1e-4) { const h = Math.min(left, 1 / 30); busStep(b, h, busPeople, now); left -= h; }
        busPose(b, dt);
        busDoorsTick(b, dt);
        busLamps(b, night);
        // loin de la caméra : on ne le dessine pas
        if (cp) { const far = Math.hypot(cp.x - b.x, cp.z - b.z) > 520; if (b.far !== far) { b.far = far; for (const m of b.parts) m.setEnabled(!far); } }
      } catch (e) { if (busErr++ < 3) console.warn('fusion eco: bus', e); }
    }
    rideTick(dt, now);
  }

  /* --- les arrêts : abribus, poteau, marquage jaune, quais des terminus, la boucle de Néo Cité ------------ */
  // la texture des arrêts (2048 x 1024) : les plaques des poteaux (12), les bandeaux des abribus (7 noms),
  // quatre affiches publicitaires, le plan de la ligne
  const BUS_NAMES = [...new Set(BUS_STOPS.map(s => s.name))];
  const BSU = (x, y, w, h) => [x / 2048, 1 - (y + h) / 1024, (x + w) / 2048, 1 - y / 1024];
  const BS = {
    plate: k => BSU(k * 160 + 2, 2, 156, 196),
    fascia: n => { const i = BUS_NAMES.indexOf(n); return BSU((i % 4) * 512 + 2, 208 + Math.floor(i / 4) * 88 + 2, 508, 76); },
    ad: k => BSU(k * 256 + 2, 386, 252, 380),
    map: BSU(1026, 386, 508, 380),
  };
  function busStopPaint(c) {
    c.fillStyle = '#20262b'; c.fillRect(0, 0, 2048, 1024);
    const tealC = BUS.COL;
    // les plaques : le logo, la ligne 1, le nom de l'arrêt, la direction
    BUS_STOPS.forEach((st, k) => {
      const x = k * 160, y = 0;
      c.fillStyle = '#ffffff'; c.fillRect(x + 2, y + 2, 156, 196);
      c.fillStyle = tealC; c.fillRect(x + 2, y + 2, 156, 58);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 30px system-ui, sans-serif'; c.fillText('🚌 BUS', x + 80, y + 32);
      c.fillStyle = tealC; c.beginPath(); c.arc(x + 80, y + 96, 26, 0, 7); c.fill();
      c.fillStyle = '#ffffff'; c.font = '900 36px system-ui, sans-serif'; c.fillText('1', x + 80, y + 98);
      c.fillStyle = '#14191d'; fit(c, st.name, 146, 24, 900); c.fillText(st.name, x + 80, y + 146);
      c.fillStyle = '#56636b'; fit(c, '→ ' + BUS_DEST[st.dir], 146, 17, 700); c.fillText('→ ' + BUS_DEST[st.dir], x + 80, y + 178);
    });
    // les bandeaux des abribus
    BUS_NAMES.forEach((n, i) => {
      const x = (i % 4) * 512, y = 208 + Math.floor(i / 4) * 88;
      c.fillStyle = tealC; c.fillRect(x + 2, y + 2, 508, 76);
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 42, y + 40, 24, 0, 7); c.fill();
      c.fillStyle = tealC; c.font = '900 30px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', x + 42, y + 42);
      c.fillStyle = '#ffffff'; fit(c, n.toUpperCase(), 420, 40, 900); c.textAlign = 'left'; c.fillText(n.toUpperCase(), x + 80, y + 42);
    });
    // les affiches (rétroéclairées)
    const ads = [
      ['#0d47a1', '#ffffff', 'Banque Centrale', 'Ton prêt auto à 3,9 %', '🏦'],
      ['#2e7d32', '#ffffff', 'Supérette 24/7', 'Ouvert jour et nuit', '🛒'],
      ['#4e342e', '#ffcc80', 'Café du Parc', 'L’expresso à 2 $', '☕'],
      ['#c62828', '#ffffff', 'Auto-école', 'Le permis en 20 h', '🚦'],
    ];
    ads.forEach(([bg, fg, t1, t2, ic], k) => {
      const x = k * 256, y = 384;
      const g = c.createLinearGradient(0, y, 0, y + 384); g.addColorStop(0, bg); g.addColorStop(1, '#111'); c.fillStyle = g; c.fillRect(x + 2, y + 2, 252, 380);
      c.font = '110px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ic, x + 128, y + 130);
      c.fillStyle = fg; fit(c, t1, 230, 30, 900); c.fillText(t1, x + 128, y + 248);
      fit(c, t2, 230, 22, 600); c.globalAlpha = 0.9; c.fillText(t2, x + 128, y + 292); c.globalAlpha = 1;
      c.fillStyle = fg; c.fillRect(x + 98, y + 330, 60, 4);
    });
    // le plan de la ligne : les arrêts dans l'ordre, du terminus Aéroport au terminus Néo Cité
    {
      const x = 1024, y = 384;
      c.fillStyle = '#f5f7f8'; c.fillRect(x + 2, y + 2, 508, 380);
      c.fillStyle = tealC; c.fillRect(x + 2, y + 2, 508, 54);
      c.fillStyle = '#ffffff'; c.font = '900 26px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('LIGNE 1 · PALM BUS', x + 20, y + 30);
      const names = ['Aéroport', 'Hôpital Central', 'Banque Centrale', 'Grand Carrefour', 'Auto-école', 'Stade', 'Néo Cité'];
      c.strokeStyle = tealC; c.lineWidth = 8; c.beginPath(); c.moveTo(x + 46, y + 84); c.lineTo(x + 46, y + 84 + 6 * 44); c.stroke();
      names.forEach((n, i) => {
        const yy = y + 84 + i * 44;
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 46, yy, 11, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = tealC; c.stroke();
        c.fillStyle = '#14191d'; c.font = (i === 0 || i === 6 ? '900 ' : '700 ') + '24px system-ui, sans-serif'; c.fillText(n, x + 74, yy + 1);
      });
      c.fillStyle = '#56636b'; c.font = '600 17px system-ui, sans-serif'; c.fillText('Toutes les 7 min · 24 h/24 · ticket 2 $', x + 20, y + 362);
    }
  }
  // le marquage « BUS » peint sur la chaussée (jaune, transparent autour)
  function busPaintMat() {
    if (MAT.busPaint) return MAT.busPaint;
    MAT.busPaint = pbr('busPaint', { tex: canvasTex('busPaint', 512, 160, (c, W, H) => {
      c.clearRect(0, 0, W, H); c.fillStyle = '#f2c200'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 140px system-ui, sans-serif'; c.fillText('BUS', W / 2, H * 0.56);
    }, { alpha: true }), rough: 0.6 });
    MAT.busPaint.useAlphaFromAlbedoTexture = true; MAT.busPaint.transparencyMode = 1; MAT.busPaint.alphaCutOff = 0.4; MAT.busPaint.ecNoShadow = true; MAT.busPaint.ecExt = true;
    return MAT.busPaint;
  }
  // un arrêt dans son repère : lat vers la droite du bus (le trottoir), al vers l'avant (depuis le nez du bus arrêté)
  function busFrame(st) {
    const [nx, nz] = st.nose, hx = st.hx, hz = st.hz, rx = hz, rz = -hx;
    const W2 = (lat, al) => [nx + rx * lat + hx * al, nz + rz * lat + hz * al];
    const box = (m, lat0, y0, al0, lat1, y1, al1, o) => {
      const a = W2(lat0, al0), b = W2(lat1, al1);
      addBox('bus', m, Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), o);
    };
    const plane = (m, lat, y, al, n, w, h, uv) => { const p = W2(lat, al); addPlane('bus', m, p[0], y, p[1], n, w, h, uv); };
    return { W2, box, plane, r: [rx, 0, rz], l: [-rx, 0, -rz], f: [hx, 0, hz], b: [-hx, 0, -hz] };
  }
  function busStopBuild(st, k) {
    const F = busFrame(st), y0 = 0.15, sm = MAT.busStopSign;
    // les quais des terminus (il n'y a pas de trottoir) : une dalle en béton de 15 cm
    if (st.term) {
      F.box(MAT.busCurb, 1.5, 0, 3.2, 4.8, y0, -14.5, { t: 1, col: true });
      F.box(MAT.pave, 1.62, y0, 3.08, 4.68, y0 + 0.005, -14.38, { t: 2, skip: 'b' });
      // une bande podotactile blanche au bord du quai
      F.box(MAT.busLine, 1.72, y0 + 0.005, 3.0, 2.02, y0 + 0.012, -14.3, { t: 1, skip: 'b' });
    } else {
      // le zigzag jaune le long du trottoir, et « BUS » peint dans la voie
      const zz = 0.9;
      for (let a = 3; a > -17; a -= 1.6) {
        const p = F.W2(1.0 + (Math.round((3 - a) / 1.6) % 2 ? zz / 2 : 0) - zz / 4, a - 0.8);
        const d = Math.round((3 - a) / 1.6) % 2 ? 1 : -1, dx = F.f[0] * 1.6 + F.r[0] * zz * d, dz = F.f[2] * 1.6 + F.r[2] * zz * d, L0 = Math.hypot(dx, dz);
        addPlane('bus', MAT.yellow, p[0], 0.019, p[1], [0, 1, 0], 0.13, L0, [0, 0, 1, 1], [dx / L0, 0, dz / L0]);
      }
      const p = F.W2(-0.1, -8.5);
      addPlane('bus', busPaintMat(), p[0], 0.021, p[1], [0, 1, 0], 2.6, 0.8, [0, 0, 1, 1], F.f);
    }
    // l'abribus : poteaux, verre au fond, toit, banc, panneau publicitaire au bout, bandeau avec le nom
    const L0 = 3.1, L1 = 4.5, A0 = -0.5, A1 = -4.5, top = y0 + 2.3;
    for (const [la, al] of [[L1 - 0.06, A0], [L1 - 0.06, A1], [L1 - 0.06, (A0 + A1) / 2], [L0 + 0.06, A0], [L0 + 0.06, A1 + 1.25]]) F.box(MAT.frame, la - 0.04, y0, al - 0.04, la + 0.04, top, al + 0.04, { t: 1, col: true });
    F.box(MAT.glass, L1 - 0.09, y0 + 0.12, A0 - 0.05, L1 - 0.03, top - 0.08, A1 + 0.05, { t: 1, col: true });
    F.box(MAT.frame, L0 - 0.12, top, A0 + 0.15, L1 + 0.12, top + 0.1, A1 - 0.15, { t: 1 });
    F.box(MAT.glass, L0 - 0.06, top + 0.1, A0 + 0.1, L1 + 0.06, top + 0.13, A1 - 0.1, { t: 1 });
    F.box(MAT.frame, L1 - 0.5, y0 + 0.44, A0 - 0.5, L1 - 0.12, y0 + 0.49, A1 + 1.5, { t: 1, col: true });
    for (const al of [A0 - 0.7, A1 + 1.7]) F.box(MAT.frame, L1 - 0.4, y0, al - 0.03, L1 - 0.2, y0 + 0.44, al + 0.03, { t: 1 });
    // le panneau publicitaire au bout de l'abribus, éclairé (les deux faces)
    F.box(MAT.frame, L0 + 0.1, y0 + 0.08, A1 + 0.04, L1 - 0.1, top - 0.12, A1 + 0.16, { t: 1, col: true });
    const ad = BS.ad(k % 4), ad2 = BS.ad((k + 1) % 4), am = (L0 + L1) / 2;
    F.plane(MAT.busStopAd, am, y0 + 0.05 + (top - 0.2) / 2, A1 + 0.168, F.f, 1.1, 1.65, ad);
    F.plane(MAT.busStopAd, am, y0 + 0.05 + (top - 0.2) / 2, A1 + 0.032, F.b, 1.1, 1.65, ad2);
    // le bandeau au-dessus du toit, côté rue et côté trottoir
    const fu = BS.fascia(st.name);
    F.box(MAT.frame, L0 + 0.02, top + 0.13, -1.3, L0 + 0.1, top + 0.53, -3.7, { t: 1 });
    F.plane(sm, L0 + 0.015, top + 0.33, -2.5, F.l, 2.4, 0.36, fu);
    F.plane(sm, L0 + 0.105, top + 0.33, -2.5, F.r, 2.4, 0.36, fu);
    // le poteau d'arrêt devant le nez du bus : la plaque (deux faces) et le plan de la ligne
    const pole = F.W2(2.2, 0.5);
    addCyl('bus', MAT.frame, pole[0], y0, pole[1], y0 + 2.95, 0.04, 0.04, 10, { col: true });
    F.box(MAT.frame, 2.2 - 0.27, y0 + 2.25, 0.5 - 0.025, 2.2 + 0.27, y0 + 2.92, 0.5 + 0.025, { t: 1 });
    F.plane(sm, 2.2, y0 + 2.585, 0.5 + 0.027, F.f, 0.5, 0.625, BS.plate(k));
    F.plane(sm, 2.2, y0 + 2.585, 0.5 - 0.027, F.b, 0.5, 0.625, BS.plate(k));
    F.box(MAT.frame, 2.2 + 0.05, y0 + 1.05, 0.5 - 0.24, 2.2 + 0.09, y0 + 1.6, 0.5 + 0.24, { t: 1 });
    F.plane(sm, 2.2 + 0.03, y0 + 1.325, 0.5, F.l, 0.46, 0.52, BS.map);
    // le panneau, et ce qu'on peut faire à l'arrêt (F près du poteau)
    const spotAt = F.W2(2.85, -0.2);
    const b = { id: 'bus-' + st.id, kind: 'bus', name: 'Arrêt ' + st.name + ' → ' + BUS_DEST[st.dir], icon: '🚏', r: [pole[0] - 0.5, pole[1] - 0.5, pole[0] + 0.5, pole[1] + 0.5], door: 'c', edge: 0, cl: 'bus', h: 3, F: y0, spots: [], staff: [], stop: st };
    b.spots.push({ b, key: 'stop', x: spotAt[0], z: spotAt[1], r: 1.7, label: '🚏 Arrêt ' + st.name + ' : horaires, ticket, pass', go: () => openBusStop(st) });
    st.place = b;
    // des gens qui attendent le bus (sous l'abribus)
    const who = [KIT('pnj_femme'), PAL('pnj_pull'), KIT('james'), PAL('pnj_blond'), KIT('pnj_agent'), KIT('lucia'), PAL('pnj_pilote'), KIT('adam')];
    const s1 = F.W2(3.85, -2.0), s2 = F.W2(4.0, -3.4), lk = F.W2(1.0, -1.5), c0 = F.W2(3, -2);
    st.pop = { id: 'eco-bus-' + st.id, c: c0, act: 110, r: 5, standers: [
      { url: who[k % who.length], x: s1[0], z: s1[1], y: y0, h: 1.74, look: lk },
      { url: who[(k + 3) % who.length], x: s2[0], z: s2[1], y: y0, h: 1.7, look: lk },
    ].slice(0, PHONE ? 1 : k % 3 === 2 ? 1 : 2) };
    return b;
  }
  let busBuilt = false;
  function busBuild() {
    busPath(); busStopsInit();
    MAT.busCurb = pbr('busCurb', { color: '#b9b6ae', rough: 0.85 });
    MAT.busLine = pbr('busLine', { color: '#f2f2ee', rough: 0.6 });
    MAT.busStopSign = glowMat('busStopSign', canvasTex('busStop', 2048, 1024, busStopPaint, { noMip: false }));
    MAT.busStopAd = glowMat('busStopAd', MAT.busStopSign.emissiveTexture);
    MAT.busStopSign.emissiveTexture.wrapU = MAT.busStopSign.emissiveTexture.wrapV = 0;
    for (const k of ['busCurb', 'busLine', 'busStopSign', 'busStopAd']) MAT[k].ecExt = true;
    // la petite gare routière de Néo Cité : la boucle goudronnée et son îlot de gazon
    try {
      B.Xt('fwBusLoop', -42.5, 0, -334.2, -7.5, 0.02, -300.6, B.Gx('asphalt', 'asphalt.jpg', { rough: 0.85 }), { tile: 8, physics: false, shadow: false });
      addBox('bus', MAT.busCurb, -33.2, 0, -324.2, -11.8, 0.16, -314.8, { t: 1, col: true });
      B.Xt('fwBusIsland', -33, 0.16, -324, -12, 0.2, -315, B.Gx('grass', 'grass.jpg', { rough: 1 }), { tile: 4, physics: false, shadow: false });
    } catch (e) { console.warn('fusion eco: gare routière', e); }
    const out = [];
    BUS_STOPS.forEach((st, k) => { try { out.push(busStopBuild(st, k)); } catch (e) { console.warn('fusion eco: arrêt ' + st.id, e); } });
    // sur la carte : un 🚏 par arrêt (les deux côtés de l'avenue n'en font qu'un)
    for (const n of BUS_NAMES) {
      const ss = BUS_STOPS.filter(q => q.name === n), x = ss.reduce((a, q) => a + q.nose[0], 0) / ss.length, z = ss.reduce((a, q) => a + q.nose[1], 0) / ss.length;
      B.ar.icons.push({ x, z, label: '🚏', color: BUS.COL, name: 'Arrêt de bus · ' + n });
    }
    busBuilt = true;
    return out;
  }

  /* --- à bord ------------------------------------------------------------------------------------------- */
  // F près d'une porte ouverte : monter ; dans le bus : demander l'arrêt, ou descendre quand les portes s'ouvrent
  const BOARD = { key: 'bus-board', x: 0, z: 0, r: 2.6, label: '', go: null };
  const RSPOT = { key: 'bus-ride', x: 0, z: 0, r: 99, label: '', go: () => rideF() };
  function busSpot(x, z) {
    if (!busOk) return null;
    if (RIDE.bus) { RSPOT.x = x; RSPOT.z = z; RSPOT.label = rideLabel(); LABELS.add(RSPOT.label); return RSPOT; }
    const g = player(), D = window.__kitDbg;
    if (!g || !g.alive || (D && D.car)) return null;
    for (const b of BUSES) {
      if (b.phase !== 'stop' || b.want !== 1 || b.doors < 0.55) continue;
      for (const d of busDoorsWorld(b, 0.5)) if (Math.hypot(x - d[0], z - d[1]) < 2.6) {
        BOARD.x = d[0]; BOARD.z = d[1];
        BOARD.label = '🚌 Monter · direction ' + BUS_DEST[busDir(b)] + (S.bus.pass === S.permis.day ? ' · pass journée ✓' : ' · ticket ' + money(BUS.ticket));
        BOARD.go = () => busBoard(b);
        LABELS.add(BOARD.label);
        return BOARD;
      }
    }
    return null;
  }
  function rideLabel() {
    const b = RIDE.bus; if (!b) return '';
    if (b.phase === 'stop' && b.want === 1 && b.doors > 0.5) return '🚪 Descendre du bus';
    return RIDE.req ? '🔔 Arrêt demandé : ' + BUS_STOPS[b.next].name : '🔔 Demander l’arrêt (' + BUS_STOPS[b.next].name + ')';
  }
  function rideF() {
    const b = RIDE.bus; if (!b) return;
    if (b.phase === 'stop' && b.want === 1 && b.doors > 0.5) { busLeave('door'); return; }
    if (!RIDE.req) { RIDE.req = true; sound('ding'); toast('🔔 Arrêt demandé : ' + BUS_STOPS[b.next].name); rideHud(true); }
  }
  // la caméra suit le bus (comme pour une voiture, un peu plus loin)
  function camPatch() {
    const D = window.__kitDbg, cam = D && D.cam;
    if (!cam || cam._fwBus || typeof cam.update !== 'function') return;
    const orig = cam.update;
    cam.update = function (dt, target, opts, aimW, head) {
      const b = RIDE.bus;
      if (b && !opts) return orig.call(this, dt, new V(b.x, (b.gy || 0) + 2.6, b.z), { yaw: b.yaw, speed: b.v, body: b.phys, dist: 11 }, 0, undefined);
      return orig.call(this, dt, target, opts, aimW, head);
    };
    cam._fwBus = true;
  }
  function busBoard(b) {
    const g = player(), D = window.__kitDbg;
    if (!g || !g.alive || !D || D.car || RIDE.bus) return;
    if (b.phase !== 'stop' || b.want !== 1) { toast('🚌 Les portes se ferment : attends le prochain bus'); sound('no'); return; }
    const pass = S.bus.pass === S.permis.day;
    if (!pass) { if (!pay(BUS.ticket, 'le ticket de bus')) return; S.bus.spent += BUS.ticket; }
    S.bus.n++; dirty = true;
    camPatch();
    RIDE.bus = b; RIDE.req = false; RIDE.from = b.next; RIDE.t = 0; RIDE.n++;
    try { g.enterCar(b.root, new V(0.62, 0.55, -1.2), 'SeatedIdle'); } catch (e) { RIDE.bus = null; console.warn('fusion eco: monter', e); return; }
    // le chauffeur attend que tu sois assis
    b.t = Math.min(b.t, b.dwell - 3);
    sound(pass ? 'beep' : 'pay');
    toast(pass ? '🎫 Pass journée validé · bon voyage !' : '🎫 Ticket composté (−' + money(BUS.ticket) + ') · direction ' + BUS_DEST[busDir(b)]);
    later(2600, '🔔 F (ou le bouton d’action) pour demander l’arrêt · on descend quand les portes s’ouvrent');
    rideHud(true);
  }
  function busLeave(why) {
    const b = RIDE.bus; if (!b) return;
    const g = player();
    RIDE.bus = null; RIDE.req = false; RIDE.last = BUS_STOPS[b.next] ? BUS_STOPS[b.next].name : null;
    rideHud(false);
    if (!g) return;
    // on sort par la porte du milieu (ou celle de devant), sur le trottoir
    const doors = busDoorsWorld(b, 1.0), d = doors[1];
    const p = new V(d[0], 0, d[1]);
    const pe = scene.getPhysicsEngine && scene.getPhysicsEngine();
    let gy = (b.gy || 0) + 0.15;
    try { const r = pe && pe.raycast ? pe.raycast(new V(d[0], (b.gy || 0) + 1.6, d[1]), new V(d[0], (b.gy || 0) - 2, d[1])) : null; if (r && r.hasHit) gy = r.hitPointWorld.y; } catch (e) {}
    p.y = gy;
    try { g.exitCar(p, Math.atan2(b.uz, -b.ux)); } catch (e) { console.warn('fusion eco: descendre', e); }
    const st = BUS_STOPS[b.next];
    if (why === 'door' || why === 'stop') toast(st && st.term ? '🚏 Terminus · ' + st.name + ' : tout le monde descend · merci d’avoir pris le bus' : '🚏 ' + (st ? st.name : 'Arrêt') + ' · merci d’avoir pris le bus');
  }
  // pendant le trajet : la descente automatique (arrêt demandé, terminus), la mort, le bandeau
  function rideTick(dt) {
    const b = RIDE.bus; if (!b) return;
    const g = player();
    if (!g || !g.alive) { busLeave('dead'); return; }
    if (!g.driving) { RIDE.bus = null; RIDE.req = false; rideHud(false); return; }    // quelqu'un d'autre t'a fait descendre
    RIDE.t += dt;
    const st = BUS_STOPS[b.next];
    if (b.phase === 'stop' && b.want === 1 && b.doors > 0.85 && (RIDE.req || st.term)) { busLeave('stop'); return; }
    rideHud(true);
  }
  function rideHud(on) {
    let el = document.getElementById('eco-bus');
    if (!on) { if (el) el.hidden = true; return; }
    if (!el) {
      const hud = document.getElementById('hud') || document.body;
      el = document.createElement('div'); el.id = 'eco-bus';
      el.innerHTML = '<b>1</b><div><span></span><small></small></div><i hidden>🔔 Arrêt demandé</i>';
      hud.appendChild(el);
    }
    const b = RIDE.bus; if (!b) return;
    const st = BUS_STOPS[b.next], at = b.phase !== 'drive';
    const t1 = '→ ' + BUS_DEST[busDir(b)].toUpperCase(), t2 = (at ? 'Arrêt : ' : 'Prochain arrêt : ') + st.name + (st.term ? ' (terminus)' : '');
    const sp = el.querySelector('span'), sm = el.querySelector('small'), ic = el.querySelector('i');
    if (sp.textContent !== t1) sp.textContent = t1;
    if (sm.textContent !== t2) sm.textContent = t2;
    if (ic.hidden !== !RIDE.req) ic.hidden = !RIDE.req;
    el.hidden = false;
  }
  // le panneau de l'arrêt : les prochains passages, le ticket, le pass journée, le plan de la ligne
  const etaTxt = t => (t < 45 ? 'moins d’1 min' : 'dans ' + Math.round(t / 60) + ' min');
  function openBusStop(st) {
    const items = [], k = st.k;
    const list = BUSES.map(b => ({ b, t: busEta(b, k) })).sort((a, c) => a.t - c.t);
    list.forEach((q, i) => {
      const here = q.b.next === k && q.b.phase === 'stop' && q.b.want === 1;
      const d = Math.round(bAhead(q.b.s, st.sA) / 10) * 10;
      items.push({ name: here ? '🚌 Le bus est là : monte (F près d’une porte)' : (i ? '🚌 Bus suivant : ' : '🚌 Prochain bus : ') + etaTxt(q.t), desc: here ? 'Direction ' + BUS_DEST[st.dir] + ' · il repart dans ' + Math.max(1, Math.round(q.b.dwell - q.b.t)) + ' s' : 'Direction ' + BUS_DEST[st.dir] + ' · il est à ' + (d < 1000 ? d + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'), priceText: '', act: () => true });
    });
    const pass = S.bus.pass === S.permis.day;
    items.push({ name: '🎫 Ticket à l’unité', desc: 'À bord, en liquide ou par carte · un trajet', price: BUS.ticket, act: () => { toast('🎫 Le ticket s’achète en montant dans le bus'); return true; } });
    items.push({ name: pass ? '🎟️ Pass journée : valable aujourd’hui ✓' : '🎟️ Pass journée', desc: 'Bus à volonté jusqu’à minuit' + (S.bus.n ? ' · tu as fait ' + S.bus.n + ' trajet' + (S.bus.n > 1 ? 's' : '') : ''), price: pass ? null : BUS.pass, priceText: pass ? '✓' : null, off: pass ? 'Ton pass est déjà valable aujourd’hui' : false, act: () => {
      if (!pay(BUS.pass, 'le pass journée')) return true;
      S.bus.pass = S.permis.day; S.bus.spent += BUS.pass; dirty = true;
      toast('🎟️ Pass journée acheté : bus à volonté aujourd’hui');
      setTimeout(() => openBusStop(st), 40); return 'close';
    } });
    const names = ['Aéroport', 'Hôpital Central', 'Banque Centrale', 'Grand Carrefour', 'Auto-école', 'Stade', 'Néo Cité'];
    const note = 'Ligne 1 : ' + names.map(n => (n === st.name ? '● ' + n.toUpperCase() : n)).join(' · ') + '. Deux bus sur la ligne : un passage toutes les 3 à 4 minutes environ, de jour comme de nuit.';
    PANEL.open({ title: '🚏 Arrêt ' + st.name, sub: 'Ligne 1 PALM BUS · direction ' + BUS_DEST[st.dir], color: BUS.COL, items, stay: true, note });
  }

  /* --- la nuit, les commerces restent éclairés : les matériaux de l'intérieur brillent de leur propre couleur --- */
  const NIGHT_IN = [];
  function nightInit() {
    for (const k in MAT) {
      const m = MAT[k];
      if (!m || !('albedoColor' in m) || m.ecNight || m.emissiveTexture || m.alpha < 1 || m.metallic >= 0.5) continue;
      if (m.ecExt && !m.ecIndoor) continue;
      if (m.albedoTexture) m.emissiveTexture = m.albedoTexture;
      m.ecLit = m.albedoColor.clone(); m.ecEmi0 = m.emissiveColor.clone();
      NIGHT_IN.push(m);
    }
  }

  /* ------------------------------------------------ la mise à jour ------------------------------ */
  let built = false, tAcc = 0, nightT = 0, lastStars = 0, cullT = 0, TIME_K = 1, vehErr = 0, fuelErr = 0;
  function update(pos, hud, dt) {
    if (!built || !pos) return;
    // une image lente compte pour 0,25 s au plus (un onglet en pause ne fait pas sauter le temps)
    dt = (dt > 0 ? Math.min(dt, 0.25) : 1 / 60) * TIME_K;
    const g = player(), now = performance.now();
    HUD.tick(dt);
    try { busTick(dt, pos); } catch (e) { if (busErr++ < 3) console.warn('fusion eco: bus', e); }
    deathTick(g);
    if (MEAL.on) { try { mealTick(g); } catch (e) { console.warn('fusion eco : à table', e); mealEnd('lost'); } }
    if (g && !g.alive) return;
    try { needsTick(dt, g); } catch (e) { if (NEED.err++ < 3) console.warn('fusion eco: faim et fatigue', e); }
    // la police : le butin est à toi quand elle est semée
    const w = wanted();
    if (w > 0) chaseMax = Math.max(chaseMax, w);
    if (w === 0) chaseMax = 0;
    if (w === 0 && S.bag > 0 && !JOB.kind && !PLACES.some(b => inRect(b.r, pos.x, pos.z, 12))) {
      const v = S.bag; S.bag = 0; S.bagFrom = ''; S.cash += v; changed(v); sound('cash');
      toast('💰 Police semée : le butin est à toi (+' + money(v) + ')');
    }
    lastStars = w;
    jobTick(dt, pos);
    delivTick(dt, pos);
    try { vehTick(dt, pos); } catch (e) { if (vehErr++ < 3) console.warn('fusion eco: véhicules', e); }
    try { fuelTick(dt); } catch (e) { if (fuelErr++ < 3) console.warn('fusion eco: essence', e); }
    try { tuneTick(hud); } catch (e) { if (TU.err++ < 3) console.warn('fusion eco: atelier', e); }
    try { taxiTick(dt, pos, hud); } catch (e) { if (TX.err++ < 3) console.warn('fusion eco: taxi', e); }
    try { doorTick(dt); roofTick(); } catch (e) { if (TX.err++ < 3) console.warn('fusion eco: portière', e); }
    try { radarTick(dt, now); permisTick(dt); } catch (e) { if (RD.err++ < 3) console.warn('fusion eco: radars', e); }
    keysSync(dt);
    // portes des coffres
    for (const b of PLACES) {
      const d = b.vdoor; if (!d || !d.piv) continue;
      const h = b.heist;
      if (h && h.phase === 'open' && w === 0 && Math.hypot(pos.x - d.x, pos.z - d.z) > 90) { h.phase = 'idle'; d.want = 0; }
      if (d.open !== d.want) {
        d.open += Math.sign(d.want - d.open) * Math.min(Math.abs(d.want - d.open), dt / 2.5);
        d.piv.rotation.y = 1.75 * d.open;
        setVaultCol(b, d.open < 0.35);
      }
    }
    try { homeTick(dt, pos, now); } catch (e) { if (HD.err++ < 3) console.warn('fusion eco: appartement', e); }
    // armes prêtées par la base
    tAcc += dt;
    if (tAcc > 1) { tAcc = 0; returnLoans(pos); refill(1); }
    // fenêtres allumées la nuit
    nightT -= dt;
    if (nightT <= 0) {
      nightT = 0.5;
      const O = window.__fwOmega, k = O && typeof O.nightK === 'number' ? O.nightK : (O && O.period === 2 ? 1 : O && O.period === 1 ? 0.5 : 0);
      for (const s in STY) { const m = STY[s].facade, c = m.ecNight; m.emissiveColor.set(c[0] * k * 0.95, c[1] * k * 0.95, c[2] * k * 0.95); }
      const f = 0.38 * k;
      for (const m of NIGHT_IN) { const a = m.ecLit, e = m.ecEmi0; m.emissiveColor.set(e.r + a.r * f, e.g + a.g * f, e.b + a.b * f); }
    }
    // loin de la ville : on cache les quartiers (moins d'appels de dessin)
    cullT -= dt;
    if (cullT <= 0) {
      cullT = 0.5;
      for (const id in CL) {
        const c = CL[id]; if (!c.r) continue;
        const dx = Math.max(c.r[0] - pos.x, 0, pos.x - c.r[2]), dz = Math.max(c.r[1] - pos.z, 0, pos.z - c.r[3]);
        const on = Math.hypot(dx, dz) < (id === 'ext' ? 900 : 40);
        if (c.on !== on) { c.on = on; for (const m of c.meshes) m.setEnabled(on); }
      }
    }
    if (dirty && now - saveT > 1000) { saveT = now; save(); }
    // aide à l'écran devant un lieu
    if (hud && !hud.hint && !JOB.kind) {
      for (const b of PLACES) {
        if (b.kind !== 'bank' || !b.heist || b.heist.phase !== 'open') continue;
        if (inRect(b.r, pos.x, pos.z)) { hud.hint = '💰 Le coffre est ouvert : va dans la salle forte et remplis le sac'; break; }
      }
    }
  }
  function spotAt(x, z) {
    if (!built || PANEL.isOpen) return null;
    const bs = busSpot(x, z);
    if (bs) return bs;
    const cs = canSpot(x, z);
    if (cs) { LABELS.add(cs.label); return cs; }
    let best = null, bd = 1e9;
    for (const b of ALL) for (const s of b.spots) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.r && d < bd) { if (s.key === 'loot' && !(b.heist && (b.heist.phase === 'open' || b.heist.phase === 'fill'))) continue; bd = d; best = s; }
    }
    if (best) LABELS.add(best.label);
    return best;
  }
  const LABELS = new Set();
  let ALL = [];

  /* ------------------------------------------------ construction ------------------------------- */
  function init(kit) {
    B = kit; scene = kit.scene; V = kit.S;
    try {
      materials();
      for (const b of PLACES) { try { CUR = b; build(b); } catch (e) { console.warn('fusion eco: ' + b.id, e); } }
      CUR = null;
      for (const L of LOTS) { try { lotBuild(L); } catch (e) { console.warn('fusion eco: ' + L.id, e); } }
      CUR = null;
      ALL = PLACES.slice();
      for (const L of LOTS) if (L.b) ALL.push(L.b);
      STREET_ATMS.forEach((a, i) => { try { ALL.push(streetAtm(i, a[0], a[1], a[2])); } catch (e) { console.warn('fusion eco: atm', e); } });
      VENDS.forEach((v, i) => { try { const vb = vendBuild(v, i); if (vb) ALL.push(vb); } catch (e) { console.warn('fusion eco: distributeur ' + i, e); } });
      try { const tb = taxiBuild(); if (tb) ALL.push(tb); } catch (e) { console.warn('fusion eco: taxis', e); }
      try { radarBuild(); } catch (e) { console.warn('fusion eco: radars', e); }
      try { for (const sb of busBuild()) ALL.push(sb); } catch (e) { console.warn('fusion eco: bus', e); }
      for (const A of PAGES) A.tex.update();
      console.log('fusion eco: atlas ' + PAGES.map(A => (A.y + A.row) + ' / ' + A.H + ' px').join(' + '));
      for (const s of ALL) for (const sp of s.spots) LABELS.add(sp.label);
      LABELS.add(CAN_SPOT.label);
      const made = finalize();
      nightInit();
      for (const b of PLACES) if (b.vdoor) { try { vaultDoor(b); } catch (e) { console.warn('fusion eco: coffre', e); } }
      { const hb = homeB(); if (hb) { try { homeExtras(hb); } catch (e) { console.warn('fusion eco: appartement', e); } } }
      // centres des quartiers (pour cacher ceux qui sont loin)
      const all = [1e9, 1e9, -1e9, -1e9];
      for (const b of PLACES) {
        all[0] = Math.min(all[0], b.r[0]); all[1] = Math.min(all[1], b.r[1]); all[2] = Math.max(all[2], b.r[2]); all[3] = Math.max(all[3], b.r[3]);
        const c = CL['in_' + b.id]; if (c) c.r = [b.r[0] - b.P - 2, b.r[1] - b.P - 2, b.r[2] + b.P + 2, b.r[3] + b.P + 2];
      }
      if (CL.ext) CL.ext.r = all;
      // le personnel (caissiers, banquiers, vigiles, infirmières)
      const L0 = window.__fwLife;
      if (L0 && L0.addPops) {
        // (et leurs clients : un seul sur téléphone, trois au plus en qualité basse)
        const LOWQ = (() => { try { return (new URLSearchParams(location.search).get('quality') || localStorage.getItem('kit-quality') || 'high') === 'low'; } catch (e) { return false; } })();
        const pops = PLACES.concat(LOTS.map(L => L.b).filter(Boolean)).filter(b => b.staff.length || b.guests.length).map(b => ({ id: 'eco-' + b.id, c: [(b.r[0] + b.r[2]) / 2, (b.r[1] + b.r[3]) / 2], act: 110, r: 6,
          standers: PHONE ? b.staff.slice(0, 1).concat(b.guests.slice(0, 1)) : b.staff.concat(LOWQ ? b.guests.slice(0, 3) : b.guests) }));
        // la police devant le commissariat, les militaires de la Base Omega (portail, QG, caserne)
        const SOLDAT = KIT('pnj_soldat');
        pops.push({ id: 'eco-police', c: [36, -16], act: 140, r: 6, standers: [
          { url: KIT('police_swat'), x: 32.8, z: -15.5, h: 1.82, look: [32.2, -6] },
          { url: KIT('pnj_agent'), x: 39.2, z: -15.5, h: 1.8, look: [40, -6] },
        ].slice(0, PHONE ? 1 : 2) });
        pops.push({ id: 'eco-base', c: [806, 85], act: 170, r: 26, standers: [
          { url: SOLDAT, x: 799.6, z: 94.9, h: 1.8, look: [800, 110] },
          { url: SOLDAT, x: 826.4, z: 94.9, h: 1.8, look: [826, 110] },
          { url: SOLDAT, x: 786.8, z: 74.6, h: 1.8, look: [786.8, 60] },
          { url: SOLDAT, x: 791.6, z: 74.6, h: 1.8, look: [791.6, 60] },
          { url: SOLDAT, x: 813.7, z: 79.0, h: 1.8, look: [813.7, 66] },
        ].slice(0, PHONE ? 2 : 5) });
        for (const st of BUS_STOPS) if (st.pop) pops.push(st.pop);
        L0.addPops(pops);
      }
      built = true;
      HUD.refresh(0);
      try { keysInit(); } catch (e) { console.warn('fusion eco: clés', e); }
      if (FRESH) {
        later(9000, '💵 Tu as ' + money(S.cash) + ' en liquide et ' + money(S.bank) + ' à la banque');
        later(12500, '🗺️ Banques, cafés, épiceries, armureries, hôpitaux : ' + (PHONE ? 'touche la mini-carte' : 'touche M') + ' pour la carte');
        later(16000, '📦 Besoin d’argent ? Livre des commandes depuis un café ou une épicerie');
        later(20000, '🔑 Voitures, bateaux, avions : achète-les à la concession, à la marina ou à l’aéroclub (touche K : tes véhicules)');
        later(24000, '🚕 Un autre métier : chauffeur de taxi, à la station de l’avenue (🚕 sur la carte)');
      }
      console.log('fusion eco: ' + PLACES.length + ' lieux, ' + made.length + ' maillages');
    } catch (e) { console.warn('fusion eco', e); }
  }

  window.__fwEco = {
    init, update, spotAt,
    // les bus de la ville : es-tu assis dans un bus ? (le monde et le téléphone te font descendre avant un voyage)
    get busRiding() { return !!RIDE.bus; },
    // à table à la brasserie (le monde te fait lever avant un voyage)
    get mealOn() { return !!MEAL.on; },
    mealEnd: why => mealEnd(why || 'api'),
    busLeave: () => { if (RIDE.bus) busLeave('api'); },
    isSpot: l => LABELS.has(l),
    // pour les missions (fusion/missions.js) : le panneau, les petits sons, le plein d'essence, la police, finir les petits boulots
    panel: { open: c => PANEL.open(c), close: () => PANEL.close(), get isOpen() { return PANEL.isOpen; } },
    sound: (k, v) => sound(k, v),
    fillUp: v => { const t = tankOf(v); if (t) setFuel(v, t[0]); },
    setWanted: n => setWanted(n),
    jobsStop: () => { if (DELIV.on) stopDeliv('📦 Livraison annulée : tu pars en mission'); if (TX.on) taxiEnd(); },
    buyWeapon, cardLabel, tag, buyArmour, suppressor, payRepair, arrested, loan, money,
    earn: (p, why) => { earn(p); if (why) later(400, '💵 ' + why + ' : +' + money(p)); },
    bagAdd: (v, from) => { if (!(v > 0)) return; S.bag += v; S.bagFrom = from || 'mission'; changed(0); sound('cash'); },
    // pour le téléphone (fusion/phone.js) : payer (liquide puis carte), le permis, tes véhicules, le dépanneur
    pay: (p, what) => pay(p, what),
    canPay: p => canPay(Math.round(p)),
    get permis() { return Object.assign({}, S.permis); },
    myVehicles: () => VEH.all.filter(owns).map(v => {
      const t = tankOf(v);
      return { id: v._fwId, name: nameOf(v), at: [Math.round(v.position.x * 10) / 10, Math.round(v.position.z * 10) / 10], fuel: t && !v.wrecked ? Math.round(fuelOf(v) * 10) / 10 : null, cap: t ? t[0] : null, wrecked: !!v.wrecked };
    }),
    assist: { info: assistInfo, fuel: assistFuel, repair: assistRepair },
    // la faim et la forme (0 à 100) ; manger ou boire quelque chose (pour les autres modules)
    get needs() { return { food: Math.round(S.needs.food), energy: Math.round(S.needs.energy) }; },
    feed: (f, e) => feed(f, e),
    get home() { const H = S.home; return { st: H.st, since: H.since, unpaid: H.unpaid, safe: Math.round(H.safe), fridge: H.fridge, dep: H.dep, rent: HOME.rent, buy: HOME.buy, status: homeStatus() }; },
    get state() { return { cars: S.cars.length, cash: Math.round(S.cash), bank: Math.round(S.bank), bag: Math.round(S.bag), vault: Object.fromEntries(Object.entries(S.vault).map(([k, v]) => [k, Math.round(v)])), job: JOB.kind, loan: S.loan.slice(), wanted: wanted(), panel: PANEL.state, heists: PLACES.filter(b => b.heist).map(b => ({ id: b.id, phase: b.heist.phase, drill: Math.round((b.heist.drill || 0) * 10) / 10, door: b.vdoor ? Math.round(b.vdoor.open * 100) / 100 : null })) }; },
    get places() { return ALL.map(b => ({ id: b.id, kind: b.kind, name: b.name, icon: b.icon, r: b.r, door: b.door, P: b.P, spots: b.spots.map(s => ({ key: s.key, at: [Math.round(s.x * 100) / 100, Math.round(s.z * 100) / 100], label: s.label })) })); },
    test: {
      tp(id, key, back) {
        const b = ALL.find(q => q.id === id), s = b && b.spots.find(q => q.key === key), g = player();
        if (!s || !g) return false;
        g.cc.setPosition(new V(s.x, b.F + 1.0, s.z)); g.cc.setVelocity(V.Zero());
        return [s.x, s.z];
      },
      go(id, key) { const b = ALL.find(q => q.id === id), s = b && b.spots.find(q => q.key === key); if (!s) return false; s.go(); return PANEL.state; },
      click: i => PANEL.click(i), amount: v => PANEL.setAmount(v), close: () => PANEL.close(),
      // la brasserie et les clients des lieux
      mealDur: ms => { MEAL.dur = ms || 0; },
      meal: () => MEAL.on ? { n: MEAL.on.it.n, served: MEAL.on.served, t: Math.round(performance.now() - MEAL.on.t0), plate: MEAL.plate.length } : null,
      guests: id => { const b = ALL.find(q => q.id === id); return b ? b.guests.length : null; },
      set(cash, bank) { if (cash != null) S.cash = cash; if (bank != null) S.bank = bank; changed(0); },
      wanted: n => setWanted(n), clearWanted() { const g = game(); if (g && g.police) g.police.set(0); },
      spotAt: (x, z) => { const s = spotAt(x, z); return s ? s.label : null; },
      // les bus
      bus: () => ({ ok: busOk, built: busBuilt, L: Math.round(BP.L), gates: BP.gates.map(g => g.kind + (g.node != null ? g.node : '')), err: busErr,
        buses: BUSES.map(b => ({ i: b.i, s: +b.s.toFixed(1), v: +b.v.toFixed(2), x: +b.x.toFixed(2), z: +b.z.toFixed(2), yaw: +b.yaw.toFixed(3), gy: b.gy == null ? null : +b.gy.toFixed(3), next: BUS_STOPS[b.next].id, phase: b.phase, t: +b.t.toFixed(1), doors: +b.doors.toFixed(2), why: b.why, ind: b.ind, brake: !!b.brake, avoid: b.avoid ? +b.avoid.o.toFixed(2) : 0, blkT: +b.blkT.toFixed(1), blk: b.blk ? b.blk.kind : null, held: b.held.size, sign: b.signDest, far: b.far, enabled: b.body.isEnabled() })),
        ride: RIDE.bus ? { bus: RIDE.bus.i, req: RIDE.req, t: +RIDE.t.toFixed(1) } : null, rides: RIDE.n, last: RIDE.last, n: S.bus.n, pass: S.bus.pass, spent: S.bus.spent, day: S.permis.day }),
      busStops: () => BUS_STOPS.map(st => ({ id: st.id, name: st.name, k: st.k, term: !!st.term, sA: +st.sA.toFixed(1), nose: st.nose, dir: st.dir, place: st.place ? st.place.id : null, spot: st.place ? [+st.place.spots[0].x.toFixed(2), +st.place.spots[0].z.toFixed(2)] : null })),
      // un bus posé à un endroit du trajet (s : la position de l'essieu avant), qui veut s'arrêter au prochain arrêt
      busSet(i, s, next, v) {
        const b = BUSES[i], T = window.__fwTraffic; if (!b) return null;
        for (const gt of b.held) { try { T.release(gt.node, b.tok); } catch (e) {} }
        b.held.clear();
        b.s = ((s % BP.L) + BP.L) % BP.L; if (next != null) b.next = next; b.v = v || 0; b.phase = 'drive'; b.want = 0; b.doors = 0; b.doorK = -1; b.avoid = null; b.pax = true; b.scan = null; b.blkT = 0; b.leaveS = null; b.gy = null;
        busPose(b, 0.016); busJump(b); busSignSet(b); return true;
      },
      busDoors: i => { const b = BUSES[i]; return b ? busDoorsWorld(b, 0.6).map(d => [+d[0].toFixed(2), +d[1].toFixed(2)]) : null; },
      busBoard: i => { const b = BUSES[i]; if (!b) return false; busBoard(b); return !!RIDE.bus; },
      busReq: () => { rideF(); return RIDE.req; },
      busEta: k => BUSES.map(b => Math.round(busEta(b, k))),
      busOpen: k => { openBusStop(BUS_STOPS[k]); return PANEL.state; },
      busLabel: () => (RIDE.bus ? rideLabel() : null),
      fast(k) { TIME_K = k > 0 ? k : 1; return TIME_K; },
      deliv: () => ({ on: DELIV.on, to: DELIV.to && DELIV.to.name, x: DELIV.to && DELIV.to.x, z: DELIV.to && DELIV.to.z, left: DELIV.limit - DELIV.t, pay: DELIV.pay, done: DELIV.done }),
      delivLimit(s) { if (DELIV.on) DELIV.t = DELIV.limit - s; },
      vehicles: () => VEH.all.map(v => ({ id: v._fwId, name: nameOf(v), price: v._fwSale && v._fwSale.price, lot: v._fwSale && v._fwSale.lot ? v._fwSale.lot.id : null, mine: owns(v), taken: !!v._fwTaken, at: [Math.round(v.position.x * 10) / 10, Math.round(v.position.z * 10) / 10], wrecked: !!v.wrecked })),
      cars: () => S.cars.slice(),
      dealer(id) { const L = LOTS.find(q => q.id === id); if (!L) return false; openDealer(L); return PANEL.state; },
      garage() { openGarage(); return PANEL.state; },
      owned(id) { const v = VEH.all.find(q => q._fwId === id); if (!v) return false; openOwned(v); return PANEL.state; },
      curb() { const g = player(), T = window.__fwTraffic; return g && T && T.curbSpot ? T.curbSpot(g.position.x, g.position.z, 1, 6, 70) : null; },
      wreck(id) { const v = VEH.all.find(q => q._fwId === id); if (!v || !v.explode) return false; v.explode(); return true; },
      give(id) { if (S.cars.indexOf(id) < 0) S.cars.push(id); return S.cars.slice(); },
      sleeping: () => sleeping,
      // l'essence
      fuel(l) {
        const D = window.__kitDbg, v = (D && D.car) || FU.last; if (!v) return null;
        const t = tankOf(v); if (!t) return { none: true, key: keyOf(v) };
        if (l != null) setFuel(v, l);
        return { key: keyOf(v), l: Math.round(fuelOf(v) * 100) / 100, cap: t[0], type: t[1], dry: !!v._fwDry, id: v._fwId || null, inside: !!(D && D.car === v) };
      },
      fuelOf(id) { const v = VEH.all.find(q => q._fwId === id); return v ? Math.round(fuelOf(v) * 100) / 100 : null; },
      setFuelOf(id, l) { const v = VEH.all.find(q => q._fwId === id); if (!v) return false; setFuel(v, l); return Math.round(fuelOf(v) * 100) / 100; },
      pump(id, n) { const b = ALL.find(q => q.id === id), sp = b && b.spots.find(q => q.key === 'pump' + n + 'a'); if (!sp) return false; sp.go(); return PANEL.state; },
      pumpAt(id, n) { const b = ALL.find(q => q.id === id), p = b && b.pumps && b.pumps[n - 1]; return p ? [p.x, p.z] : null; },
      filling: () => (FU.fill ? { done: Math.round(FU.fill.done * 100) / 100, total: Math.round(FU.fill.total * 100) / 100 } : null),
      can: () => S.can,
      setCan(k) { S.can = k || ''; return S.can; },
      canSpot: (x, z) => { const c = canSpot(x, z); return c ? c.label : null; },
      stations: () => PLACES.filter(b => b.kind === 'fuel').map(b => ({ id: b.id, pumps: (b.pumps || []).map(p => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]), spots: b.spots.length })),
      savedFuel: () => Object.assign({}, S.fuel),
      // l'atelier
      atelier() { const b = PLACES.find(q => q.kind === 'tuning'); return b ? { r: b.r, spots: b.spots.map(q => [q.key, Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10]), bays: b.bays.map(([a, c]) => [L(b, a, 0), L(b, c, 0)]), inside: L(b, 4.8, 6) } : null; },
      tuneOpen(id) { const b = PLACES.find(q => q.kind === 'tuning'), v = id ? VEH.all.find(q => q._fwId === id) : null; openTuning(b, v || undefined); return PANEL.state; },
      tunePaint(id) { const b = PLACES.find(q => q.kind === 'tuning'), v = VEH.all.find(q => q._fwId === id); if (!v) return null; openPaint(b, v); return PANEL.state; },
      tunePart(id, k) { const b = PLACES.find(q => q.kind === 'tuning'), v = VEH.all.find(q => q._fwId === id); if (!v) return null; openPart(b, v, k); return PANEL.state; },
      tuneOf: id => S.tune[id] ? Object.assign({}, S.tune[id]) : null,
      tuneSaved: () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && d.tune ? d.tune : null; } catch (e) { return null; } },
      paintInfo(id) {
        const v = VEH.all.find(q => q._fwId === id) || (window.__kitDbg.vehicles || []).find(q => keyOf(q) === id); if (!v) return null;
        const kind = paintKind(v), r = { kind, now: v._fwPaintNow || '', key: keyOf(v) };
        if (kind === 'mat') { const m = carMeshes(v).find(q => q.material && q.material.name === 'paint'); const c = m && (m.material.albedoColor || m.material.diffuseColor); r.col = c ? c.toGammaSpace().toHexString().toLowerCase() : null; }
        if (kind === 'pal' && v._fwPal) { const P = v._fwPal; r.n = P.idx ? P.idx.length : 0; r.own = !!P.mat && P.ms.every(m => m.material === P.mat); r.shared = P.base && carMeshes(v).some(m => m.material === P.base); if (P.idx) { const o = P.idx[0], d = r.own && P.img ? P.img.data : P.px; r.texel = [d[o], d[o + 1], d[o + 2]]; } }
        return r;
      },
      station: (x, z) => { const st = nearestStation(x, z); return st ? { id: st.b.id, d: Math.round(st.d) } : null; },
      // le taxi
      taxi() {
        const r = TX.ride, L0 = window.__fwLife, cs = r && r.id && L0 && L0.client ? L0.client.state(r.id) : null, rd = v => Math.round(v * 10) / 10;
        return {
          on: TX.on, mode: TX.mode, car: TX.car ? keyOf(TX.car) : null, company: !!(TX.car && TX.car._fwCompany), next: rd(TX.next), shift: Object.assign({}, TX.shift), saved: Object.assign({}, S.taxi), last: TX.last || null,
          fleet: TX.fleet.map(c => ({ at: [rd(c.position.x), rd(c.position.z)], bay: c._fwBay, wrecked: !!c.wrecked, yaw: rd(c.yaw || 0) })),
          ride: r ? { phase: r.phase, id: r.id, from: r.from.name, to: r.to.name, pick: [r.pick.x, r.pick.z, r.pick.cap], wait: [rd(r.pick.wx), rd(r.pick.wz)], drop: [r.drop.x, r.drop.z, r.drop.cap], len: Math.round(r.len), odo: Math.round(r.odo), score: r.score, fare: taxiFare(r), limit: Math.round(r.limit), wantsOut: r.wantsOut, bump: Math.round(r.cool.bump * 100) / 100, client: cs } : null,
          spots: taxiSpots().length,
        };
      },
      taxiStart(mode) { const D = window.__kitDbg, car = D && D.car; if (!car) return false; taxiStart(mode || taxiModeOf(car) || 'vtc', car); return true; },
      taxiEnd() { taxiEnd(); return TX.on; },
      taxiNow() { TX.next = 0; return true; },
      taxiPick(x, z) { const p = taxiPick({ x, z }); return p ? { from: p.from.name, to: p.to.name, pick: [p.pick.x, p.pick.z], drop: [p.drop.x, p.drop.z], len: Math.round(p.len) } : null; },
      taxiStand() { openTaxiStand(); return PANEL.state; },
      taxiCrash(dv) { if (!TX.car) return false; taxiCrash(TX.car, dv); return TX.ride ? TX.ride.score : null; },
      taxiLimit(s) { if (TX.ride) TX.ride.limit = s; return true; },
      taxiDrop() { taxiDrop(null); return !TX.ride; },
      taxiDoors() {
        const car = TX.car || (window.__kitDbg && window.__kitDbg.car); if (!car) return null;
        const o = {};
        for (const side of [-1, 1]) {
          const d = rearDoor(car, side);
          if (!d) { o[side] = null; continue; }
          const bb = d.n.getHierarchyBoundingVectors(true), c = bb.min.add(bb.max).scale(0.5), yaw = car.yaw || 0;
          o[side] = { name: d.n.name, k: Math.round(d.k * 100) / 100, sign: d.sign, fc: Math.round(d.fc * 100) / 100, lat: Math.round(((c.x - car.position.x) * Math.cos(yaw) - (c.z - car.position.z) * Math.sin(yaw)) * 100) / 100, fwd: Math.round(((c.x - car.position.x) * Math.sin(yaw) + (c.z - car.position.z) * Math.cos(yaw)) * 100) / 100 };
        }
        return o;
      },
      taxiRoof() { return TX.fleet.map(c => (c._fwRoof ? { on: c._fwRoof.on, mesh: c._fwRoof.m.name, emi: c._fwRoof.mat.emissiveColor.r } : null)); },
      taxiDoorSet(side, open) { const car = TX.car || (window.__kitDbg && window.__kitDbg.car); return doorSet(car, side, open); },
      taxiStops: () => taxiSpots().map(sp => { const c = taxiStop(sp, null); return c ? { name: sp.name, pick: [c.x, c.z], wait: [c.wx, c.wz], hand: !!c.hand } : { name: sp.name, none: true }; }),
      // les radars et le permis à points
      radars: () => RADARS.map(R => ({ id: R.id, name: R.name, at: [R.x, R.z], y: R.y, ax: R.ax, c: R.c, hw: R.hw, lim: R.lim, signs: R.signs.map(q => [q[0], q[1]]) })),
      redCams: () => RED_CAMS.map(q => [q[0], q[1]]),
      permis: () => Object.assign({}, S.permis),
      setPermis(o) { Object.assign(S.permis, o || {}); dirty = true; return Object.assign({}, S.permis); },
      radarTest(i, kmh) { const R = RADARS[i]; return R ? radarCheck(R, kmh) : false; },
      redTest: () => redOffence(),
      newDay() { permisNewDay(); return Object.assign({}, S.permis); },
      radarLog: () => RD.log.slice(),
      limitHud: () => Object.assign({ shown: !!(RD.el && RD.el.isConnected && !RD.el.hidden) }, RD.hud || {}),
      flashHold(i, on) { const m = i < 0 ? MAT.redFlash : RADARS[i] && RADARS[i].flashMat; if (!m) return false; m.emissiveColor.set(on ? 1.6 : 0, on ? 1.6 : 0, on ? 1.5 : 0); return true; },
      school() { const b = PLACES.find(q => q.kind === 'school'); if (!b) return null; openSchool(b); return PANEL.state; },
      // l'appartement
      home: () => Object.assign({}, S.home, { door: HD.door ? { open: Math.round(HD.door.open * 100) / 100, col: !!HD.door.col, at: [HD.door.x, HD.door.z] } : null, banner: HD.banner ? HD.banner.isEnabled() : null, visit: HD.visit > performance.now() }),
      setHome(o) { Object.assign(S.home, o || {}); homeChanged(); return Object.assign({}, S.home); },
      bag(v) { S.bag = v; S.bagFrom = v > 0 ? 'test' : ''; changed(0); return S.bag; },
      bays() { const b = homeB(); return b ? [0, 1].map(i => bayAt(b, i)) : null; },
      park(id) { const b = homeB(), v = VEH.all.find(q => q._fwId === id); return b && v ? parkHome(b, v) : false; },
      homeLocal(u, w) { const b = homeB(); return b ? L(b, u, w) : null; },
      // la faim, la fatigue et les distributeurs
      needs: () => ({ food: Math.round(S.needs.food * 10) / 10, energy: Math.round(S.needs.energy * 10) / 10, cap: Math.round(NEED.cap * 10) / 10, blinks: NEED.blinks, lastC: NEED.lastC,
        hud: NEED.el ? { f: +NEED.el.dataset.f, e: +NEED.el.dataset.e, on: NEED.el.isConnected && getComputedStyle(NEED.el).display !== 'none' } : null, eyes: !!(NEED.eyes && NEED.eyes.classList.contains('on')) }),
      setNeeds(f, e) { if (f != null) S.needs.food = clamp(f, 0, 100); if (e != null) S.needs.energy = clamp(e, 0, 100); dirty = true; needsHud(); return { food: S.needs.food, energy: S.needs.energy }; },
      blinkSoon() { NEED.blinkT = 0.01; return true; },
      savedNeeds: () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && d.needs ? d.needs : null; } catch (e) { return null; } },
      vends: () => VEND.list.map(m => ({ id: m.b.id, type: m.type, at: [Math.round(m.at[0] * 100) / 100, Math.round(m.at[1] * 100) / 100], n: [m.n[0], m.n[2]], spot: [Math.round(m.b.spots[0].x * 100) / 100, Math.round(m.b.spots[0].z * 100) / 100], r: m.b.r.map(v => Math.round(v * 100) / 100), stuck: m.stuck ? m.stuck.n : null })),
      vend(i) { const m = VEND.list[i]; if (!m) return false; openVend(m); return PANEL.state; },
      vendStuck(p) { VEND.stuckP = p; return p; },
    },
  };
})();
