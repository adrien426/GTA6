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
    const s = { cash: 5000, bank: 25000, bag: 0, bagFrom: '', vault: {}, till: {}, sup: [], loan: [], t: Date.now() };
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && typeof d === 'object') for (const k in s) if (d[k] != null && typeof d[k] === typeof s[k]) s[k] = d[k];
    } catch (e) {}
    if (!Array.isArray(s.sup)) s.sup = [];
    if (!Array.isArray(s.loan)) s.loan = [];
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
  function sound(kind) {
    try { if (localStorage.getItem('kit-sound') === 'off') return; } catch (e) {}
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const t0 = AC.currentTime, out = AC.createGain();
      out.gain.value = kind === 'alarm' ? 0.05 : 0.06; out.connect(AC.destination);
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
  const MENUS = {
    cafe: [
      { n: 'Expresso', d: '+4 santé', p: 3, hp: 4 }, { n: 'Cappuccino', d: '+6 santé', p: 5, hp: 6 },
      { n: 'Café latte glacé', d: '+6 santé', p: 6, hp: 6 }, { n: 'Thé à la menthe', d: '+5 santé', p: 4, hp: 5 },
      { n: 'Croissant', d: '+6 santé', p: 3, hp: 6 }, { n: 'Muffin aux myrtilles', d: '+8 santé', p: 4, hp: 8 },
      { n: 'Sandwich club', d: '+18 santé', p: 9, hp: 18 }, { n: 'Bagel au saumon', d: '+20 santé', p: 11, hp: 20 },
    ],
    grocery: [
      { n: 'Bouteille d’eau', d: '+4 santé', p: 2, hp: 4 }, { n: 'Soda', d: '+5 santé', p: 2, hp: 5 },
      { n: 'Chips', d: '+7 santé', p: 3, hp: 7 }, { n: 'Barre chocolatée', d: '+6 santé', p: 2, hp: 6 },
      { n: 'Fruits frais', d: '+10 santé', p: 4, hp: 10 }, { n: 'Sandwich', d: '+16 santé', p: 6, hp: 16 },
      { n: 'Plat cuisiné', d: '+25 santé', p: 9, hp: 25 },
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
  const CSS = '#eco-money{position:absolute;right:14px;top:58px;text-align:right;pointer-events:none;line-height:1.15;text-shadow:0 1px 2px #000,0 0 8px #000b}' +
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
    '#eco-bar div i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffcf5c,#ff9800)}';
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
      // tant que le panneau est ouvert, le jeu ne voit pas le clavier (sauf les touches relâchées)
      window.addEventListener('keydown', e => {
        if (root.hidden) return;
        e.stopPropagation();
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
      root.hidden = false; window.__fwEcoOpen = true;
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
      root.hidden = true; window.__fwEcoOpen = false; cfg = null;
      try { if (window.__kitB && __kitB.Ao) __kitB.Ao(); } catch (e) {}
    }
    return {
      open, close, foot,
      get isOpen() { return !!root && !root.hidden; },
      get state() { return root && !root.hidden ? { title: cfg && cfg.title, items: btns.map(b => b.textContent), amount: !!root.querySelector('.amt') } : null; },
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
      const pal = kind === 'ammo' ? ['#5d4037', '#3e2723', '#8d6e63', '#b71c1c', '#33691e', '#263238', '#bf8f00']
        : ['#d32f2f', '#1976d2', '#388e3c', '#fbc02d', '#7b1fa2', '#f57c00', '#0097a7', '#c2185b', '#5d4037', '#ffffff', '#212121', '#689f38'];
      for (let row = 0; row < 4; row++) {
        const yb = (row + 1) * 128 - 14;
        c.fillStyle = '#d7d9db'; c.fillRect(0, yb, W, 14);
        c.fillStyle = '#9ea3a8'; c.fillRect(0, yb, W, 3);
        let x = 2;
        while (x < W - 8) {
          const w = 14 + Math.floor(rnd() * 26), h = 46 + Math.floor(rnd() * 58), col = pal[Math.floor(rnd() * pal.length)];
          const n = 1 + Math.floor(rnd() * 4);
          for (let k = 0; k < n && x < W - 8; k++) {
            const bottle = kind !== 'ammo' && rnd() < 0.25;
            c.fillStyle = col;
            if (bottle) { c.fillRect(x + w * 0.2, yb - h, w * 0.6, h); c.fillRect(x + w * 0.38, yb - h - 10, w * 0.24, 10); }
            else c.fillRect(x, yb - h, w - 2, h);
            c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x + 2, yb - h * 0.62, w - 6, h * 0.2);
            c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + w - 5, yb - h, 3, h);
            x += w;
          }
          x += 3;
        }
        c.fillStyle = '#ffeb3b';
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
  function atlasInit() {
    ATL.tex = new B.zo('ec_signsT', { width: ATL.W, height: ATL.H }, scene, true);
    ATL.ctx = ATL.tex.getContext();
    ATL.ctx.fillStyle = '#000'; ATL.ctx.fillRect(0, 0, ATL.W, ATL.H);
    ATL.mat = glowMat('signs', ATL.tex); ATL.mat.ecExt = true;
    ATL.tex.anisotropicFilteringLevel = 8;
  }
  // réserve un rectangle de w x h pixels et le dessine ; renvoie le rectangle de texture [u0, v0, u1, v1]
  function atlas(w, h, draw) {
    w = Math.min(w, ATL.W);
    if (ATL.x + w > ATL.W) { ATL.x = 0; ATL.y += ATL.row + 4; ATL.row = 0; }
    if (ATL.y + h > ATL.H) { if (!ATL.full) console.warn('fusion eco: atlas des enseignes plein'); ATL.full = true; ATL.x = 0; ATL.y = ATL.H - h; }
    const x = ATL.x, y = ATL.y, c = ATL.ctx;
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, w, h); c.restore();
    ATL.x += w + 4; ATL.row = Math.max(ATL.row, h);
    return [(x + 1) / ATL.W, 1 - (y + h - 1) / ATL.H, (x + w - 1) / ATL.W, 1 - (y + 1) / ATL.H];
  }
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
  ];
  // distributeurs de billets dans la rue (en plus de ceux des banques et des épiceries)
  // (sur le bord extérieur des trottoirs : avenue x = ±6..9, grande route z = 6..9)
  const STREET_ATMS = [[8.65, -40, 'w'], [-8.65, 36, 'e'], [-150, 8.65, 's'], [92, -133.8, 's']];
  const KIND = {
    bank: { icon: '🏦', color: '#1565c0' }, cafe: { icon: '☕', color: '#6d4c41' }, grocery: { icon: '🛒', color: '#2e7d32' },
    guns: { icon: '🔫', color: '#6d4c41' }, hospital: { icon: '🏥', color: '#c62828' },
  };
  const FLOOR = 0.15, T = 0.3;
  function setupPlace(b) {
    const [x0, z0, x1, z1] = b.r;
    if (b.door === 'w') { b.ox = x0; b.oz = z1; b.ux = 0; b.uz = -1; b.wx = 1; b.wz = 0; b.U = z1 - z0; b.D = x1 - x0; b.P = x0 - b.edge; }
    else if (b.door === 'e') { b.ox = x1; b.oz = z0; b.ux = 0; b.uz = 1; b.wx = -1; b.wz = 0; b.U = z1 - z0; b.D = x1 - x0; b.P = b.edge - x1; }
    else if (b.door === 's') { b.ox = x0; b.oz = z0; b.ux = 1; b.uz = 0; b.wx = 0; b.wz = 1; b.U = x1 - x0; b.D = z1 - z0; b.P = z0 - b.edge; }
    else { b.ox = x1; b.oz = z1; b.ux = -1; b.uz = 0; b.wx = 0; b.wz = -1; b.U = x1 - x0; b.D = z1 - z0; b.P = b.edge - z1; }
    b.spots = []; b.staff = []; b.F = FLOOR + (b.raise || 0);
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

  /* --- la coque : sol, murs, vitrines, étages, toit, enseigne, auvent, parvis --- */
  function shell(b, o) {
    const U = b.U, D = b.D, H0 = b.h > 5.8 ? (b.kind === 'bank' && b.h > 12 ? 5.6 : 4.4) : b.h;
    b.H0 = H0;
    const ST = STY[b.style], ext = ST.plain, int = o.int || MAT.inWall;
    // parvis (au niveau du trottoir) et sol intérieur
    lbox(b, MAT.pave, -0.6, 0, -b.P, U + 0.6, FLOOR, 0, { t: 2, col: true, skip: 'b' });
    lbox(b, o.floor || MAT.tile, 0, 0, 0, U, b.F, D, { t: o.floorT || 2.4, col: true, skip: 'b' });
    // façade : porte et vitrines
    b.doorH = o.doorH || 2.9;
    const holes = [{ a: b.du0, b: b.du1, bottom: 0, top: b.doorH, glass: false }].concat(o.windows || []);
    wall(b, 'f', 0, U, b.F, H0, holes, ext, int);
    wall(b, 'b', 0, U, b.F, H0, o.backWin || [], ext, int);
    wall(b, 'l', T, D - T, b.F, H0, o.sideWin || [], ext, int);
    wall(b, 'r', T, D - T, b.F, H0, o.sideWin || [], ext, int);
    // encadrement de porte
    const fr = MAT.frame, dt = o.doorH || 2.9;
    lbox(b, fr, b.du0 - 0.12, b.F, -0.04, b.du0, b.F + dt + 0.12, T + 0.02, { t: 1 });
    lbox(b, fr, b.du1, b.F, -0.04, b.du1 + 0.12, b.F + dt + 0.12, T + 0.02, { t: 1 });
    lbox(b, fr, b.du0 - 0.12, b.F + dt, -0.04, b.du1 + 0.12, b.F + dt + 0.12, T + 0.02, { t: 1 });
    // portes vitrées ouvertes (coulissées sur les côtés)
    lbox(b, MAT.glass, b.du0 + 0.02, b.F, T + 0.03, b.du0 + 0.02 + (b.du1 - b.du0) * 0.42, b.F + dt - 0.05, T + 0.07, { uv: [0, 0, 1, 1] });
    lbox(b, MAT.glass, b.du1 - 0.02 - (b.du1 - b.du0) * 0.42, b.F, T + 0.03, b.du1 - 0.02, b.F + dt - 0.05, T + 0.07, { uv: [0, 0, 1, 1] });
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
    lplane(b, ATL.mat, u, y, w - 0.085, 'f', width, height, uv);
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
    addPlane(b.cl, ATL.mat, cx + n[0] * (hd + 0.01), b.F + 1.22, cz + n[2] * (hd + 0.01), n, 0.42, 0.32, ATM_UV);
    addPlane(b.cl, ATL.mat, cx + n[0] * (hd + 0.01), b.F + 1.5, cz + n[2] * (hd + 0.01), n, 0.66, 0.16, ATM_SIGN);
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
    lplane(b, ATL.mat, U / 2, b.F + 2.75, D - T - 0.02, 'f', Math.min(4.2, U - 3), Math.min(4.2, U - 3) * 0.56, MENU_UV);
    for (const u of [U * 0.3, U * 0.5, U * 0.7]) { lcyl(b, MAT.black, u, b.H0 - 0.9, cw0 + 0.4, b.H0 - 0.02, 0.01, 0.01, 4, { top: false }); lcyl(b, MAT.lampWarm, u, b.H0 - 1.15, cw0 + 0.4, b.H0 - 0.9, 0.22, 0.08, 12); }
    // tables
    const rows = Math.max(1, Math.floor((cw0 - 2.6) / 2.2)), cols = Math.max(1, Math.floor((U - 2) / 3));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = 1.6 + (i + 0.5) * (U - 3.2) / cols, w = 2.2 + j * 2.2;
      if (w < 4.5 && u > b.du0 - 1.2 && u < b.du1 + 1.2) continue;
      tableSet(b, u, w, 2);
    }
    // terrasse
    const cur = CUR; CUR = null;
    if (b.P >= 2.4) for (const u of [1.6, U - 1.6]) {
      tableSet(b, u, -b.P * 0.55, 2);
      lcyl(b, MAT.metal, u, b.F + 0.76, -b.P * 0.55, b.F + 2.3, 0.025, 0.025, 6, { top: false });
      lcyl(b, awnMat(), u, b.F + 2.05, -b.P * 0.55, b.F + 2.45, 1.25, 0.05, 16, { vfix: awnV(b.awning) });
    }
    CUR = cur;
    staff(b, b.diner ? KIT('pnj_femme') : PAL('pnj_blond'), U / 2, D - 2.3, U / 2, 1, b.diner ? 1.72 : 1.75);
    spot(b, 'counter', U / 2, cw0 - 0.75, '☕ ' + b.name + ' : commander', () => openFood(b));
  }
  function groceryInside(b) {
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
    lplane(b, ATL.mat, U / 2, 2.9, T + 0.02, 'b', 3.2, 0.8, OPEN_UV);
    staff(b, PAL('pnj_pull'), U - 1.45, 2.45, U - 4, 2.45, 1.76);
    spot(b, 'till', U - 3.55, 2.45, '🛒 ' + b.name + ' : caisse', () => openFood(b));
    atm(b, T + 0.3, 1.6, 'r', 'Distributeur de billets');
  }
  function gunInside(b) {
    const U = b.U, D = b.D, cw0 = D - 4.4, cw1 = D - 3.6;
    counter(b, U * 0.15, U * 0.85, cw0, cw1, 1.0, MAT.glass, MAT.black);
    lbox(b, MAT.gunWall, U * 0.15 + 0.05, b.F + 0.6, cw0 + 0.05, U * 0.85 - 0.05, b.F + 0.62, cw1 - 0.05, { t: [2, 1] });
    lplane(b, MAT.gunWall, U / 2, b.F + 2.0, D - T - 0.02, 'f', U - 1.2, 2.2, [0, 0, (U - 1.2) / 4, 1]);
    lbox(b, MAT.ammo, T, b.F, 2, 0.9, b.F + 2.1, D - 5, { t: [2, 2], col: true, skip: 'b' });
    lplane(b, ATL.mat, U - T - 0.02, b.F + 2.1, D * 0.4, 'l', 2.6, 1.3, GUNPOSTER_UV);
    staff(b, KIT('vest'), U / 2, D - 2.3, U / 2, 1, 1.78);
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
    if (small) lplane(b, ATL.mat, U / 2, b.F + 3.2, D - T - 0.02, 'f', 4.2, 1.05, RECEPT_UV);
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
      lplane(b, ATL.mat, U / 2, b.F + 3.6, 13.98, 'f', 4.2, 1.05, RECEPT_UV);
      for (const u of [U / 2 - 9, U / 2 + 9]) {
        lbox(b, MAT.inWall, u - 0.15, b.F, 14, u + 0.15, b.H0, D - T, { t: 3, col: true, skip: 'b' });
      }
      for (const u of [U / 2 - 3, U / 2, U / 2 + 3]) lbox(b, MAT.chrome, u - 0.7, b.F, D - T - 0.05, u + 0.7, b.F + 2.3, D - T, { t: 1 });
      lbox(b, MAT.inWall, 0.3, b.F, 14, U / 2 - 9.15, b.H0, 14.3, { t: 3, col: true, skip: 'b' });
      lbox(b, MAT.inWall, U / 2 + 9.15, b.F, 14, U - 0.3, b.H0, 14.3, { t: 3, col: true, skip: 'b' });
    }
    staff(b, KIT('pnj_femme'), U / 2, dw + 1.6, U / 2, dw - 2, 1.72);
    staff(b, PAL('pnj_pull'), U / 2 + (small ? 3 : 5), dw + 2.5, U / 2, 2, 1.8);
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
    lplane(b, ATL.mat, (1.2 + gap0) / 2, b.F + 2.75, cw + 0.43, 'f', 2.6, 0.5, GUICHET_UV);
    // mur du coffre, porte ronde, salle forte
    const th = 0.7, door0 = U / 2 - 1.2, door1 = U / 2 + 1.2;
    lbox(b, MAT.vaultWall, vu0, b.F, vw0, door0, b.H0, vw0 + th, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, door1, b.F, vw0, vu1, b.H0, vw0 + th, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, door0, b.F + 2.6, vw0, door1, b.H0, vw0 + th, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, vu0 - th, b.F, vw0, vu0, b.H0, D - T, { t: 2, col: true, skip: 'b' });
    lbox(b, MAT.vaultWall, vu1, b.F, vw0, vu1 + th, b.H0, D - T, { t: 2, col: true, skip: 'b' });
    lplane(b, ATL.mat, U / 2, b.F + 3.1, vw0 - 0.02, 'f', 2.4, 0.42, VAULT_UV);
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

  /* --- un bâtiment complet --- */
  function build(b) {
    setupPlace(b);
    const U = b.U;
    const dwid = b.kind === 'bank' ? (b.bank === 'centrale' ? 3.6 : 2.8) : b.kind === 'hospital' ? (b.small ? 3 : 4.4) : 2.2;
    b.du0 = U / 2 - dwid / 2; b.du1 = U / 2 + dwid / 2;
    let windows = [], sideWin = [];
    if (b.kind === 'cafe' || b.kind === 'grocery') windows = [{ a: 0.8, b: b.du0 - 0.5, bottom: 0.5, top: 3.2 }, { a: b.du1 + 0.5, b: U - 0.8, bottom: 0.5, top: 3.2 }];
    else if (b.kind === 'guns') windows = [{ a: 1, b: b.du0 - 1, bottom: 1.1, top: 2.6 }, { a: b.du1 + 1, b: U - 1, bottom: 1.1, top: 2.6 }];
    else if (b.kind === 'hospital') windows = [{ a: 1, b: b.du0 - 0.8, bottom: 0.35, top: 3.5 }, { a: b.du1 + 0.8, b: U - 1, bottom: 0.35, top: 3.5 }];
    else if (b.kind === 'bank') for (let a = 1.6; a + 1.6 < U - 1; a += 3.2) { if (a + 1.6 > b.du0 - 0.6 && a < b.du1 + 0.6) continue; windows.push({ a, b: a + 1.6, bottom: 1.0, top: 3.6 }); }
    windows = windows.filter(h => h.b - h.a > 0.6);
    if (b.kind !== 'bank' && b.D > 10) sideWin = [{ a: 2, b: Math.min(b.D - 2, 5), bottom: 1.0, top: 2.8 }];
    b.win = windows;
    const conf = {
      cafe: { floor: b.diner ? MAT.checker : MAT.woodFloor, floorT: b.diner ? 1.2 : 3, int: MAT.inWarm, windows, sideWin },
      grocery: { floor: MAT.tile, int: MAT.inWall, windows, sideWin },
      guns: { floor: MAT.concrete, int: MAT.inDark, windows, sideWin },
      hospital: { floor: MAT.lino, floorT: 3, int: MAT.inWhite, windows, sideWin, doorH: 3.2 },
      bank: { floor: MAT.marble, floorT: 3, int: MAT.inBank, windows, doorH: b.bank === 'centrale' ? 3.8 : 3.0 },
    }[b.kind];
    shell(b, conf);
    lampsOut(b);
    if (b.kind === 'cafe') { awning(b, b.awning, 0.4, U - 0.4); mainSign(b, b.name, '#1d1410', '#ffd8a0', { y: 3.95, height: 0.75, width: Math.min(U - 2, 7) }); cafeInside(b); }
    else if (b.kind === 'grocery') { awning(b, b.awning, 0.4, U - 0.4); mainSign(b, b.name, '#ffffff', '#1b5e20', { y: 3.95, height: 0.75, width: Math.min(U - 2, 8), sub: 'Ouvert 7j/7 · 24h/24' }); groceryInside(b); }
    else if (b.kind === 'guns') { mainSign(b, b.name.toUpperCase(), '#17191b', '#ff9800', { y: 3.85, height: 0.8, width: Math.min(U - 2, 9), sub: 'Armes · munitions · gilets', frame: '#ff9800' }); gunInside(b); }
    else if (b.kind === 'hospital') {
      if (!b.small) {
        // auvent des urgences sur piliers, croix rouge, hélistation sur le toit
        CUR = null;
        lbox(b, MAT.white, b.du0 - 3, 4.0, -4.2, b.du1 + 3, 4.35, 0, { t: 2 });
        for (const u of [b.du0 - 2.6, b.du1 + 2.6]) lcyl(b, MAT.white, u, b.F, -3.8, 4.0, 0.18, 0.18, 12, { col: true, top: false });
        lplane(b, ATL.mat, (b.du0 + b.du1) / 2, 3.75, -4.22, 'f', 4.6, 0.62, URG_UV);
        mainSign(b, 'HÔPITAL CENTRAL', '#ffffff', '#c62828', { y: b.h - 1.4, width: 16, height: 1.8, noBox: false });
        lplane(b, ATL.mat, b.U - 3.2, b.h - 1.4, -0.07, 'f', 2, 2, CROSS_UV);
        const hp = L(b, U / 2, b.D / 2);
        addPlane(b.cl, MAT.heli, hp[0], b.h + 0.34, hp[1], [0, 1, 0], 14, 14, [0, 0, 1, 1]);
        CUR = b;
      } else {
        mainSign(b, b.name.toUpperCase(), '#ffffff', '#c62828', { y: 3.95, height: 0.8, width: Math.min(U - 2, 10), sub: 'Soins · urgences 24h/24' });
        lplane(b, ATL.mat, b.U - 1.6, 5.6, -0.07, 'f', 1.6, 1.6, CROSS_UV);
      }
      hospitalInside(b);
    } else if (b.kind === 'bank') { bankFront(b); bankInside(b); }
    // carte, bâtiments, trottoirs
    B.ar.icons.push({ x: (b.r[0] + b.r[2]) / 2, z: (b.r[1] + b.r[3]) / 2, label: KIND[b.kind].icon, color: KIND[b.kind].color, name: b.name });
    B.ar.buildings.push(b.r.slice());
    const p0 = L(b, -0.6, -b.P), p1 = L(b, U + 0.6, 0);
    B.ar.walks.push([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])]);
    // pour savoir si l'on est dedans
    b.inside = b.r.slice();
  }
  function streetAtm(i, x, z, face) {
    const b = { id: 'atm' + i, kind: 'atm', name: 'Distributeur', r: [x - 0.5, z - 0.5, x + 0.5, z + 0.5], door: face, edge: 0, cl: x > 5 && z < -60 ? 'se' : x < -100 ? 'w' : x > 5 ? 'ne' : 'nw', h: 2 };
    setupPlace(b);
    b.ox = x; b.oz = z; b.U = 0; b.D = 0;
    const s = atm(b, 0, 0, 'f', 'Distributeur de billets');
    s.r = 1.1;
    return b;
  }

  /* ------------------------------------------------ matériaux communs --------------------------- */
  const KIT = n => 'kj/characters_' + n + '.json', PAL = n => 'fusion/life/' + n + '.json';
  let STY = null, ATM_UV, ATM_SIGN, MENU_UV, OPEN_UV, GUNPOSTER_UV, RECEPT_UV, URG_UV, CROSS_UV, VAULT_UV, GUICHET_UV;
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
    GUNPOSTER_UV = boardTex('ARMES · MUNITIONS', [['Pistolets', 'dès 550 $'], ['Fusils d’assaut', 'dès 3 800 $'], ['Fusils à pompe', 'dès 1 600 $'], ['Gilet pare-balles', '1 200 $'], ['Casque', '450 $'], ['Silencieux', '750 $']], '#17191b', '#ff9800', 512, 256);
    RECEPT_UV = signTex('ACCUEIL · URGENCES', '#ffffff', '#c62828', { w: 768, h: 192 });
    URG_UV = signTex('URGENCES', '#c62828', '#ffffff', { w: 768, h: 104 });
    CROSS_UV = atlas(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d32f2f'; c.fillRect(w * 0.36, h * 0.1, w * 0.28, h * 0.8); c.fillRect(w * 0.1, h * 0.36, w * 0.8, h * 0.28); });
    VAULT_UV = signTex('SALLE DES COFFRES', '#263238', '#ffcf5c', { w: 768, h: 134 });
    GUICHET_UV = signTex('GUICHETS', '#1a237e', '#ffffff', { w: 640, h: 124 });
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
  function startDeliv(b, o) {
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
    return { name: '📦 Travailler : livrer une commande', desc: 'Pour ' + o.to.name + ' (' + dist(o.to.d) + ') · ' + clock(o.limit) + ' · pourboire si tu es rapide', priceText: '+' + money(o.pay), act: () => startDeliv(b, o) };
  }
  function openFood(b) {
    const items = MENUS[b.kind === 'cafe' ? 'cafe' : 'grocery'].map(it => ({
      name: it.n, desc: it.d, price: it.p,
      act: () => { if (!pay(it.p, it.n)) return true; heal(it.hp, it.bleed); toast((b.kind === 'cafe' ? '☕ ' : '🛒 ') + it.n + ' : −' + money(it.p)); return true; },
    }));
    const k = b.kind === 'cafe' ? 350 + Math.round(rnd() * 550) : 600 + Math.round(rnd() * 1200);
    const job = deliveryItem(b);
    if (job) items.push(job);
    items.push(robItem(b, k, 2, 'la caisse'));
    PANEL.open({ title: b.name, sub: b.kind === 'cafe' ? 'Café · à emporter ou sur place' : 'Épicerie · ouverte 7j/7', color: KIND[b.kind].color, items, stay: true });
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
    if (JOB.kind) { HUD.bar(null); if (why === 'away') toast('Braquage interrompu : tu t’es éloigné'); }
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
      setTimeout(() => toast('🏥 ' + best.name + ' : tu as été soigné · facture ' + money(bill)), 600);
    }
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
  let built = false, tAcc = 0, nightT = 0, lastStars = 0, cullT = 0, TIME_K = 1;
  function update(pos, hud, dt) {
    if (!built || !pos) return;
    dt = (dt > 0 && dt < 0.5 ? dt : 1 / 60) * TIME_K;
    const g = player(), now = performance.now();
    HUD.tick(dt);
    deathTick(g);
    if (g && !g.alive) return;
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
      ALL = PLACES.slice();
      STREET_ATMS.forEach((a, i) => { try { ALL.push(streetAtm(i, a[0], a[1], a[2])); } catch (e) { console.warn('fusion eco: atm', e); } });
      ATL.tex.update();
      console.log('fusion eco: atlas ' + (ATL.y + ATL.row) + ' / ' + ATL.H + ' px');
      for (const s of ALL) for (const sp of s.spots) LABELS.add(sp.label);
      const made = finalize();
      nightInit();
      for (const b of PLACES) if (b.vdoor) { try { vaultDoor(b); } catch (e) { console.warn('fusion eco: coffre', e); } }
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
        const pops = PLACES.filter(b => b.staff.length).map(b => ({ id: 'eco-' + b.id, c: [(b.r[0] + b.r[2]) / 2, (b.r[1] + b.r[3]) / 2], act: 110, r: 6, standers: PHONE ? b.staff.slice(0, 1) : b.staff }));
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
        L0.addPops(pops);
      }
      built = true;
      HUD.refresh(0);
      if (FRESH) {
        later(9000, '💵 Tu as ' + money(S.cash) + ' en liquide et ' + money(S.bank) + ' à la banque');
        later(12500, '🗺️ Banques, cafés, épiceries, armureries, hôpitaux : ' + (PHONE ? 'touche la mini-carte' : 'touche M') + ' pour la carte');
        later(16000, '📦 Besoin d’argent ? Livre des commandes depuis un café ou une épicerie');
      }
      console.log('fusion eco: ' + PLACES.length + ' lieux, ' + made.length + ' maillages');
    } catch (e) { console.warn('fusion eco', e); }
  }

  window.__fwEco = {
    init, update, spotAt,
    isSpot: l => LABELS.has(l),
    buyWeapon, cardLabel, tag, buyArmour, suppressor, payRepair, arrested, loan, money,
    earn: (p, why) => { earn(p); if (why) later(400, '💵 ' + why + ' : +' + money(p)); },
    get state() { return { cash: Math.round(S.cash), bank: Math.round(S.bank), bag: Math.round(S.bag), vault: Object.fromEntries(Object.entries(S.vault).map(([k, v]) => [k, Math.round(v)])), job: JOB.kind, loan: S.loan.slice(), wanted: wanted(), panel: PANEL.state, heists: PLACES.filter(b => b.heist).map(b => ({ id: b.id, phase: b.heist.phase, drill: Math.round((b.heist.drill || 0) * 10) / 10, door: b.vdoor ? Math.round(b.vdoor.open * 100) / 100 : null })) }; },
    get places() { return ALL.map(b => ({ id: b.id, kind: b.kind, name: b.name, r: b.r, door: b.door, P: b.P, spots: b.spots.map(s => ({ key: s.key, at: [Math.round(s.x * 100) / 100, Math.round(s.z * 100) / 100], label: s.label })) })); },
    test: {
      tp(id, key, back) {
        const b = ALL.find(q => q.id === id), s = b && b.spots.find(q => q.key === key), g = player();
        if (!s || !g) return false;
        g.cc.setPosition(new V(s.x, b.F + 1.0, s.z)); g.cc.setVelocity(V.Zero());
        return [s.x, s.z];
      },
      go(id, key) { const b = ALL.find(q => q.id === id), s = b && b.spots.find(q => q.key === key); if (!s) return false; s.go(); return PANEL.state; },
      click: i => PANEL.click(i), amount: v => PANEL.setAmount(v), close: () => PANEL.close(),
      set(cash, bank) { if (cash != null) S.cash = cash; if (bank != null) S.bank = bank; changed(0); },
      wanted: n => setWanted(n), clearWanted() { const g = game(); if (g && g.police) g.police.set(0); },
      spotAt: (x, z) => { const s = spotAt(x, z); return s ? s.label : null; },
      fast(k) { TIME_K = k > 0 ? k : 1; return TIME_K; },
      deliv: () => ({ on: DELIV.on, to: DELIV.to && DELIV.to.name, x: DELIV.to && DELIV.to.x, z: DELIV.to && DELIV.to.z, left: DELIV.limit - DELIV.t, pay: DELIV.pay, done: DELIV.done }),
      delivLimit(s) { if (DELIV.on) DELIV.t = DELIV.limit - s; },
    },
  };
})();
