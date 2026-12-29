/* Les règles des jeux du casino (fusion/cards.js) : rien que du calcul, sans dessin, pour pouvoir le vérifier seul.
   Les cartes : 0 à 51 ; rang = n % 13 (0 = le 2 … 8 = le 10, 9 = le valet, 10 = la dame, 11 = le roi, 12 = l'as),
   couleur = n / 13 (0 pique, 1 cœur, 2 carreau, 3 trèfle).
   Le blackjack (sabot de 6 jeux, le croupier reste sur 17, le blackjack paie 3 pour 2), le Texas hold'em (la meilleure
   main de 5 cartes parmi 7, les pots secondaires, des adversaires qui estiment leurs chances), la roulette européenne
   (un seul zéro) et une machine à sous à trois rouleaux (environ 93 % redistribués, comme les vraies). */
(function () {
  'use strict';
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A'];
  const SUITS = ['♠', '♥', '♦', '♣'];
  const rank = c => c % 13, suit = c => (c / 13) | 0;
  const red = c => suit(c) === 1 || suit(c) === 2;
  const label = c => RANKS[rank(c)] + SUITS[suit(c)];
  // le hasard : Math.random par défaut, un tirage reproductible pour les essais
  let rnd = Math.random;
  function seed(s) { if (s == null) { rnd = Math.random; return; } let x = s >>> 0 || 1; rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function deck(n) { const d = []; for (let k = 0; k < (n || 1); k++) for (let c = 0; c < 52; c++) d.push(c); return shuffle(d); }

  /* ------------------------------------------------ le blackjack ------------------------------- */
  const bjCard = c => { const r = rank(c); return r === 12 ? 11 : r >= 8 ? 10 : r + 2; };
  function bjValue(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { const v = bjCard(c); t += v; if (v === 11) aces++; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return { total: t, soft: aces > 0 && t <= 21 };
  }
  const bjBlackjack = cards => cards.length === 2 && bjValue(cards).total === 21;
  // le croupier tire jusqu'à 17 (il reste sur tous les 17, même avec un as compté 11)
  const bjDealerHits = cards => bjValue(cards).total < 17;
  // ce que gagne une main (mise comprise) contre le croupier ; split : pas de blackjack après une séparation
  function bjSettle(hand, dealer, split) {
    const p = bjValue(hand.cards).total, d = bjValue(dealer).total, pbj = !split && bjBlackjack(hand.cards), dbj = bjBlackjack(dealer), b = hand.bet;
    if (p > 21) return { res: 'bust', pay: 0 };
    if (pbj && dbj) return { res: 'push', pay: b };
    if (pbj) return { res: 'bj', pay: b + b * 1.5 };
    if (dbj) return { res: 'lose', pay: 0 };
    if (d > 21 || p > d) return { res: 'win', pay: b * 2 };
    if (p === d) return { res: 'push', pay: b };
    return { res: 'lose', pay: 0 };
  }
  // la stratégie de base (simplifiée) des autres joueurs de la table : tirer, rester ou doubler
  function bjBasic(cards, up) {
    const { total, soft } = bjValue(cards), u = bjCard(up);
    if (soft) { if (total >= 19) return 'stand'; if (total === 18) return u >= 9 ? 'hit' : 'stand'; return 'hit'; }
    if (total >= 17) return 'stand';
    if (total >= 13) return u <= 6 ? 'stand' : 'hit';
    if (total === 12) return u >= 4 && u <= 6 ? 'stand' : 'hit';
    if (total === 11 && cards.length === 2) return 'double';
    if (total === 10 && cards.length === 2 && u <= 9) return 'double';
    return 'hit';
  }

  /* ------------------------------------------------ le poker : la valeur d'une main ----------- */
  const HANDS = ['Carte haute', 'Paire', 'Double paire', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush'];
  const B15 = [1, 15, 225, 3375, 50625, 759375];
  // la meilleure main de 5 cartes parmi 5, 6 ou 7 : un nombre (plus grand = meilleure) ; cat = la catégorie (0 à 8)
  function evalHand(cs) {
    const cnt = new Int8Array(13), sc = new Int8Array(4);
    let mask = 0;
    for (const c of cs) { const r = c % 13; cnt[r]++; sc[(c / 13) | 0]++; mask |= 1 << r; }
    const straightTop = m => {
      for (let hi = 12; hi >= 4; hi--) if (((m >> (hi - 4)) & 31) === 31) return hi;
      return (m & 0b1000000001111) === 0b1000000001111 ? 3 : -1;     // la roue : as, 2, 3, 4, 5
    };
    const score = (cat, ks) => { let s = cat * B15[5]; for (let i = 0; i < ks.length; i++) s += (ks[i] + 1) * B15[4 - i]; return s; };
    // couleur et quinte flush
    let fs = -1; for (let s = 0; s < 4; s++) if (sc[s] >= 5) fs = s;
    if (fs >= 0) {
      let fm = 0; const fr = [];
      for (const c of cs) if (((c / 13) | 0) === fs) { fm |= 1 << (c % 13); }
      const sf = straightTop(fm);
      if (sf >= 0) return { v: score(8, [sf]), cat: 8, royal: sf === 12 };
      for (let r = 12; r >= 0 && fr.length < 5; r--) if (fm & (1 << r)) fr.push(r);
      // (un carré ou un full battent la couleur : on regarde d'abord s'il y en a un)
      const q = quadsOrFull(cnt, score); if (q) return q;
      return { v: score(5, fr), cat: 5 };
    }
    const q = quadsOrFull(cnt, score); if (q) return q;
    const st = straightTop(mask);
    if (st >= 0) return { v: score(4, [st]), cat: 4 };
    const trips = [], pairs = [], singles = [];
    for (let r = 12; r >= 0; r--) { if (cnt[r] === 3) trips.push(r); else if (cnt[r] === 2) pairs.push(r); else if (cnt[r] === 1) singles.push(r); }
    if (trips.length) { const k = singles.concat(pairs).sort((a, b) => b - a).slice(0, 2); return { v: score(3, [trips[0]].concat(k)), cat: 3 }; }
    if (pairs.length >= 2) { const k = singles.concat(pairs.slice(2)).sort((a, b) => b - a)[0]; return { v: score(2, [pairs[0], pairs[1], k == null ? -1 : k]), cat: 2 }; }
    if (pairs.length === 1) return { v: score(1, [pairs[0]].concat(singles.slice(0, 3))), cat: 1 };
    return { v: score(0, singles.slice(0, 5)), cat: 0 };
  }
  function quadsOrFull(cnt, score) {
    let quad = -1, trips = [], pairs = [];
    for (let r = 12; r >= 0; r--) { if (cnt[r] === 4) quad = r; else if (cnt[r] === 3) trips.push(r); else if (cnt[r] === 2) pairs.push(r); }
    if (quad >= 0) { let k = -1; for (let r = 12; r >= 0; r--) if (r !== quad && cnt[r] > 0) { k = r; break; } return { v: score(7, [quad, k]), cat: 7 }; }
    if (trips.length && (trips.length > 1 || pairs.length)) { const two = trips.length > 1 ? Math.max(trips[1], pairs[0] == null ? -1 : pairs[0]) : pairs[0]; return { v: score(6, [trips[0], two]), cat: 6 }; }
    return null;
  }
  const handName = e => e.royal ? 'Quinte flush royale' : HANDS[e.cat];

  // les chances de gagner d'une main (tirages au hasard des cartes cachées et des cartes à venir), contre n adversaires
  function equity(hole, board, nOpp, sims) {
    sims = sims || 200;
    const used = new Set(hole.concat(board)), rest = [];
    for (let c = 0; c < 52; c++) if (!used.has(c)) rest.push(c);
    let win = 0;
    const need = 5 - board.length;
    for (let s = 0; s < sims; s++) {
      // un mélange partiel suffit : on ne tire que les cartes utiles
      const k = need + 2 * nOpp;
      for (let i = 0; i < k; i++) { const j = i + ((rnd() * (rest.length - i)) | 0); const t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
      const full = board.concat(rest.slice(0, need));
      const me = evalHand(hole.concat(full)).v;
      let best = 0, ties = 0, lost = false;
      for (let o = 0; o < nOpp && !lost; o++) {
        const v = evalHand([rest[need + 2 * o], rest[need + 2 * o + 1]].concat(full)).v;
        if (v > me) lost = true; else if (v === me) ties++;
        if (v > best) best = v;
      }
      if (!lost) win += ties ? 1 / (ties + 1) : 1;
    }
    return win / sims;
  }
  // les pots (le principal et les secondaires) d'après ce que chacun a mis : [{ amount, who: [sièges qui peuvent le gagner] }]
  function pots(contrib, folded) {
    const lv = [...new Set(contrib.filter((c, i) => c > 0 && !folded[i]))].sort((a, b) => a - b), out = [];
    let prev = 0;
    for (const L of lv) {
      let amount = 0; const who = [];
      contrib.forEach((c, i) => { amount += Math.max(0, Math.min(c, L) - prev); if (!folded[i] && c >= L) who.push(i); });
      if (amount > 0) out.push({ amount, who });
      prev = L;
    }
    // ce qu'ont mis ceux qui se sont couchés au-delà du dernier niveau va au dernier pot
    const extra = contrib.reduce((s, c, i) => s + (folded[i] ? Math.max(0, c - prev) : 0), 0);
    if (extra && out.length) out[out.length - 1].amount += extra;
    return out;
  }
  // partage des pots : scores[i] = valeur de la main (ou -1 si couché) → gains par siège
  function award(contrib, folded, scores) {
    const win = contrib.map(() => 0);
    for (const p of pots(contrib, folded)) {
      let best = -1; for (const i of p.who) best = Math.max(best, scores[i]);
      const w = p.who.filter(i => scores[i] === best);
      const share = Math.floor(p.amount / w.length); let left = p.amount - share * w.length;
      for (const i of w) { win[i] += share + (left > 0 ? 1 : 0); if (left > 0) left--; }
    }
    return win;
  }
  // la décision d'un adversaire : se coucher, parler, suivre, miser ou relancer (et de combien)
  // eq : ses chances ; toCall : ce qu'il doit ajouter ; pot ; stack ; minRaise ; style : { tight (0..1), aggr (0..1) } ; street : 0 à 3
  function aiDecide(o) {
    const { eq, toCall, pot, stack, minRaise, style, street, nOpp } = o;
    const r = rnd(), tight = style.tight, aggr = style.aggr;
    const odds = toCall > 0 ? toCall / (pot + toCall) : 0;
    const strong = eq > 0.5 + 0.1 * tight + (nOpp > 2 ? -0.1 : 0), monster = eq > 0.78;
    const size = f => Math.max(minRaise, Math.round(pot * f / 5) * 5);
    if (toCall === 0) {
      if ((strong && r < 0.55 + aggr * 0.4) || (street >= 1 && r < 0.06 + aggr * 0.1)) {
        const b = size(monster ? 0.75 + rnd() * 0.5 : 0.45 + rnd() * 0.35);
        return b >= stack * 0.8 ? { act: 'allin' } : { act: 'bet', amount: b };
      }
      return { act: 'check' };
    }
    if (toCall >= stack) return eq > odds + 0.08 + tight * 0.1 || (monster && r < 0.9) ? { act: 'allin' } : { act: 'fold' };
    if (monster && r < 0.35 + aggr * 0.45) { const b = size(0.8 + rnd() * 0.6) + toCall; return b >= stack * 0.7 ? { act: 'allin' } : { act: 'raise', amount: b }; }
    if (strong && r < 0.15 + aggr * 0.3) { const b = size(0.6 + rnd() * 0.4) + toCall; return b >= stack * 0.7 ? { act: 'allin' } : { act: 'raise', amount: b }; }
    if (eq > odds + 0.02 + tight * 0.08 || (toCall <= pot * 0.12 && eq > 0.18)) return { act: 'call' };
    if (street === 0 && toCall <= minRaise && eq > 0.28 - (1 - tight) * 0.1) return { act: 'call' };
    return { act: 'fold' };
  }

  /* ------------------------------------------------ la roulette européenne -------------------- */
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const rColor = n => n === 0 ? 'vert' : REDS.has(n) ? 'rouge' : 'noir';
  // une mise : clé → ce qu'elle couvre et ce qu'elle paie (en plus de la mise rendue)
  function rBet(key) {
    if (/^n\d+$/.test(key)) { const n = +key.slice(1); return { nums: [n], pays: 35, name: 'le ' + n }; }
    const range = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; };
    const all = range(1, 36);
    switch (key) {
      case 'rouge': return { nums: all.filter(n => REDS.has(n)), pays: 1, name: 'rouge' };
      case 'noir': return { nums: all.filter(n => !REDS.has(n)), pays: 1, name: 'noir' };
      case 'pair': return { nums: all.filter(n => n % 2 === 0), pays: 1, name: 'pair' };
      case 'impair': return { nums: all.filter(n => n % 2 === 1), pays: 1, name: 'impair' };
      case 'manque': return { nums: range(1, 18), pays: 1, name: '1 à 18' };
      case 'passe': return { nums: range(19, 36), pays: 1, name: '19 à 36' };
      case 'd1': return { nums: range(1, 12), pays: 2, name: '1re douzaine' };
      case 'd2': return { nums: range(13, 24), pays: 2, name: '2e douzaine' };
      case 'd3': return { nums: range(25, 36), pays: 2, name: '3e douzaine' };
      case 'c1': return { nums: all.filter(n => n % 3 === 1), pays: 2, name: '1re colonne' };
      case 'c2': return { nums: all.filter(n => n % 3 === 2), pays: 2, name: '2e colonne' };
      case 'c3': return { nums: all.filter(n => n % 3 === 0), pays: 2, name: '3e colonne' };
    }
    return null;
  }
  const rSpin = () => WHEEL[(rnd() * 37) | 0];
  // ce que rapportent toutes les mises (mises gagnantes rendues comprises)
  function rPay(bets, n) {
    let back = 0; const wins = [];
    for (const k in bets) { const b = rBet(k), a = bets[k]; if (b && a > 0 && b.nums.indexOf(n) >= 0) { back += a * (b.pays + 1); wins.push(k); } }
    return { back, wins };
  }

  /* ------------------------------------------------ la machine à sous -------------------------- */
  const SLOT = ['7', 'trefle', 'bar', 'cloche', 'citron', 'cerise'];
  const SLOT_W = [1, 2, 3, 4, 5, 5];                 // le nombre de cases de chaque symbole sur un rouleau de 20
  const SLOT_PAY = { 7: 200, trefle: 60, bar: 30, cloche: 20, citron: 12, cerise: 12 };
  function slotSpin() {
    const tot = SLOT_W.reduce((a, b) => a + b, 0), one = () => { let r = rnd() * tot; for (let i = 0; i < SLOT.length; i++) { r -= SLOT_W[i]; if (r < 0) return SLOT[i]; } return SLOT[SLOT.length - 1]; };
    return [one(), one(), one()];
  }
  // le gain pour une mise (multiple de 2) : trois symboles pareils, ou deux cerises (× 1,5)
  function slotPay(r, bet) {
    if (r[0] === r[1] && r[1] === r[2]) return { mult: SLOT_PAY[r[0]], win: bet * SLOT_PAY[r[0]] };
    const ch = r.filter(s => s === 'cerise').length;
    if (ch === 2) return { mult: 1.5, win: bet * 1.5 };
    return { mult: 0, win: 0 };
  }

  const API = {
    RANKS, SUITS, rank, suit, red, label, deck, shuffle, seed, rnd: () => rnd(),
    bjCard, bjValue, bjBlackjack, bjDealerHits, bjSettle, bjBasic,
    evalHand, handName, equity, pots, award, aiDecide, HANDS,
    WHEEL, REDS, rColor, rBet, rSpin, rPay,
    SLOT, SLOT_W, SLOT_PAY, slotSpin, slotPay,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof window !== 'undefined') window.__fwCards = API;
})();
