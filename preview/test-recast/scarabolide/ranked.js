'use strict';
// Mode classé : un rang par jeu, des saisons d'un trimestre avec leurs récompenses, et dix matchs de placement. Les joueurs se trouvent sans serveur à nous : quelques files
// d'attente portent un nom connu sur le service de présentation de PeerJS. Le premier arrivé en occupe une et attend, les
// suivants l'y rejoignent ; si personne ne vient, le match se joue contre des bots du niveau du joueur.

const PLAYLISTS = {
  duel: { name: 'Duel', note: '1 contre 1', mode: 'foot', size: 1 },
  double: { name: 'Double', note: '2 contre 2', mode: 'foot', size: 2 },
  trio: { name: 'Trio', note: '3 contre 3', mode: 'foot', size: 3 },
  basket: { name: 'Basket', note: '2 contre 2', mode: 'basket', size: 2 },
  hockey: { name: 'Hockey', note: '3 contre 3', mode: 'hockey', size: 3 },
  pouvoirs: { name: 'Pouvoirs', note: '3 contre 3', mode: 'pouvoirs', size: 3 },
  alveoles: { name: 'Alvéoles', note: '3 contre 3', mode: 'alveoles', size: 3 },
  chercheur: { name: 'Chercheur', note: '2 contre 2', mode: 'chercheur', size: 2 },
  essai: { name: 'Essai', note: '3 contre 3', mode: 'essai', size: 3 }
};
const PLACEMENTS = 10, FILES = 4, WAIT = 25000, MORE = 8000; // matchs de placement, files par jeu, attentes en millisecondes
const TIERS = ['#c98a52', '#c9d3de', '#ffc531', '#5fdccb', '#5aa9ff', '#b57bff', '#ff5a7a', '#ffffff'];
const tierOf = mmr => Math.min(7, Math.floor(mmr / 200));

// ---------- saisons ----------
// Une saison par trimestre, à partir de l'automne 2026. À chaque saison les points reviennent doucement vers le départ, les
// placements sont à refaire et les récompenses à regagner. Pour débloquer celle d'un rang : dix victoires classées à ce rang
// ou plus haut, après avoir débloqué les précédentes.
const SEASON_ONE = 2026 * 4 + 3; // année × 4 + trimestre de la première saison : octobre 2026
const SEASON_NAMES = ['Hiver', 'Printemps', 'Été', 'Automne'], REWARD_WINS = 10;
function season(now = new Date()) {
  const q = Math.floor(now.getMonth() / 3), end = new Date(now.getFullYear(), q * 3 + 3, 1);
  return { n: Math.max(1, now.getFullYear() * 4 + q - SEASON_ONE + 1), name: `${SEASON_NAMES[q]} ${now.getFullYear()}`, days: Math.max(1, Math.ceil((end - now) / 864e5)) };
}
// les récompenses gagnées, toutes saisons confondues : le plus haut rang débloqué (-1 : aucun)
const earned = () => { const g = store.get('classe', {}).got; return Array.isArray(g) ? g.filter(e => Array.isArray(e) && e[1] >= 0 && e[1] < 8) : []; };
const bestEarned = () => earned().reduce((t, e) => Math.max(t, e[1]), -1);
// un titre est un « rang:saison » gagné
const titleText = v => { const [t, s] = String(v).split(':').map(Number); return RANKS[t] ? `${RANKS[t]} · S${s}` : ''; };

// ---------- rangs, gardés sur cet appareil ----------
function classement() {
  const d = store.get('classe', { online: true }), now = season().n;
  const start = PROF.m ? clamp(PROF.elo, 100, 1100) : 300; // l'ancien rang unique sert de point de départ
  for (const k in PLAYLISTS) { const e = d[k] || {}; d[k] = { mmr: clamp(Number.isFinite(e.mmr) ? e.mmr : start, 0, 2500), m: e.m | 0, w: e.w | 0, best: e.best | 0 }; }
  d.rw = { level: clamp(d.rw?.level | 0, 0, 8), wins: clamp(d.rw?.wins | 0, 0, REWARD_WINS - 1) };
  if (d.season !== now) {
    // nouvelle saison : remise douce, placements à refaire (les joueurs d'avant les saisons gardent tout pour la première)
    if (d.season) {
      const placed = Object.keys(PLAYLISTS).filter(k => d[k].m >= PLACEMENTS);
      d.last = placed.length ? { s: d.season, tier: Math.max(...placed.map(k => tierOf(d[k].best))) } : null;
      for (const k in PLAYLISTS) d[k] = { mmr: Math.round(300 + (d[k].mmr - 300) * 0.6), m: 0, w: 0, best: 0 };
      d.rw = { level: 0, wins: 0 }; d.fresh = true; delete d.pending;
    }
    d.season = now; store.set('classe', d);
  }
  return d;
}
const rankName = r => r.m < PLACEMENTS ? `Placement ${r.m}/${PLACEMENTS}` : rank(r.mmr).name;
// quatre crans sous le rang : la division où l'on se trouve
const divPips = r => { if (r.m < PLACEMENTS) return ''; const d = rank(r.mmr).div; return d ? `<span class="divs">${[1, 2, 3, 4].map(k => `<i${k <= d ? ' class="on"' : ''}></i>`).join('')}</span>` : ''; };
const badge = r => `<i class="badge" style="--c:${r.m < PLACEMENTS ? '#5c6b80' : TIERS[Math.min(7, Math.floor(r.mmr / 200))]}"></i>`;
// pendant les placements le rang bouge vite, ensuite plus doucement
function rankedApply(pl, opp, win) {
  const d = classement(), r = d[pl], before = r.mmr, k = r.m < PLACEMENTS ? 96 - r.m * 6 : 32;
  const gain = Math.round(k * (win - 1 / (1 + 10 ** ((opp - r.mmr) / 400))));
  r.mmr = clamp(r.mmr + (win ? Math.max(1, gain) : Math.min(-1, gain)), 0, 2500); r.m++; r.w += +win; r.best = Math.max(r.best, r.mmr);
  // la récompense de saison avance avec chaque victoire au rang visé ou plus haut
  let reward = null; const rw = d.rw;
  if (win && rw.level < 8 && tierOf(r.mmr) >= rw.level && ++rw.wins >= REWARD_WINS) {
    reward = rw.level; d.got = [...earned(), [d.season, rw.level]]; rw.level++; rw.wins = 0;
  }
  delete d.pending; store.set('classe', d); return { r, before, reward, rw, season: d.season };
}
// le match en cours est noté : s'il est quitté ou la page fermée, c'est une défaite
function rankedBegin(R) { const d = classement(); d.pending = { pl: R.pl, opp: R.opp }; store.set('classe', d); }
function rankedVoid() { const d = classement(); delete d.pending; store.set('classe', d); }
function rankedForfeit() {
  const p = store.get('classe', {}).pending; if (!p || !Object.hasOwn(PLAYLISTS, p.pl)) return;
  const { r, before } = rankedApply(p.pl, +p.opp || 300, false); notice(`Match classé abandonné : une défaite est comptée en ${PLAYLISTS[p.pl].name}.`);
  remember({ mode: PLAYLISTS[p.pl].mode, size: PLAYLISTS[p.pl].size, win: false, kind: 'classé', pl: p.pl, d: r.mmr - before, note: 'abandon' });
}
// rend le texte de fin et l'écart de points
function rankedEnd(R, win) {
  const was = classement()[R.pl], old = was.m < PLACEMENTS ? null : rank(was.mmr), { r, before, reward, rw, season: s } = rankedApply(R.pl, R.opp, win), name = PLAYLISTS[R.pl].name;
  const prize = reward !== null ? ` Récompense débloquée : lueur ${RANKS[reward]} et titre « ${titleText(reward + ':' + s)} », au garage.` : win && rw.level < 8 && rw.wins ? ` Récompense ${RANKS[rw.level]} : ${rw.wins} victoire${rw.wins > 1 ? 's' : ''} sur ${REWARD_WINS}.` : '';
  const D = r.mmr - before, out = text => ({ text: text + prize, d: D });
  if (r.m < PLACEMENTS) return out(`${name} : match de placement ${r.m} sur ${PLACEMENTS}.`);
  const now = rank(r.mmr);
  if (r.m === PLACEMENTS) return out(`${name}, placements terminés : ${now.name}, ${r.mmr} points.`);
  const move = !old || now.name === old.name ? '' : now.tier !== old.tier ? D > 0 ? 'Promotion ! ' : 'Rétrogradation. ' : D > 0 ? 'Division supérieure. ' : 'Division inférieure. ';
  return out(`${move}${name} : ${now.name}, ${r.mmr} points (${D < 0 ? '−' : '+'}${Math.abs(D)}).`);
}

// ---------- historique ----------
// les trente derniers matchs, classés ou non
const history = () => { const L = store.get('hist', {}).list; return Array.isArray(L) ? L : []; };
const remember = e => store.set('hist', { list: [{ at: Date.now(), ...e }, ...history()].slice(0, 30) });

// ---------- bots ----------
// réglages des bots pour un niveau donné, entre « facile », « normal », « expert » et « champion »
const BOT_STEPS = [[150, { speed: 0.5, err: 50, lag: 0.4, boost: 0.03, jump: 0.02, skill: 0.05, plan: 0, doze: 0.6, bold: 0 }], [400, LEVELS.facile], [800, LEVELS.normal], [1250, LEVELS.expert], [1700, LEVELS.champion]];
function botLevel(mmr) {
  let i = 0; while (i < BOT_STEPS.length - 2 && mmr > BOT_STEPS[i + 1][0]) i++;
  const [e0, a] = BOT_STEPS[i], [e1, b] = BOT_STEPS[i + 1], t = clamp((mmr - e0) / (e1 - e0), 0, 1), L = { aerial: mmr >= 1050 ? 1 : 0 };
  for (const k in BOT_STEPS[0][1]) L[k] = a[k] + (b[k] - a[k]) * t;
  return L;
}

// ---------- écrans ----------
const SEARCH = { pl: null, since: 0, timer: 0, note: '' };
function drawRanked() {
  const d = classement(), S = season(), rw = d.rw, next = rw.level < 8 ? rw.level : -1;
  if (d.fresh) { delete d.fresh; store.set('classe', d); notice(`Nouvelle saison : tes points ont été rapprochés du départ et les placements sont à refaire.`, 8000); }
  $('season').innerHTML = `<p><b>Saison ${S.n} · ${S.name}</b><span>encore ${S.days} jour${S.days > 1 ? 's' : ''}${d.last ? ` · saison ${d.last.s} : ${RANKS[d.last.tier]}` : ''}</span></p>`
    + (next < 0 ? '<p>Toutes les récompenses de la saison sont gagnées.</p>' : `<p><i class="badge" style="--c:${TIERS[next]}"></i><span>Récompense ${RANKS[next]} : ${rw.wins} victoire${rw.wins > 1 ? 's' : ''} sur ${REWARD_WINS}${next ? ` à ce rang ou plus haut` : ''}</span></p><div class="bar"><i style="width:${rw.wins / REWARD_WINS * 100}%;background:${TIERS[next]}"></i></div>`);
  $('queues').innerHTML = Object.entries(PLAYLISTS).map(([k, p]) => `<button data-queue="${k}">${badge(d[k])}<b>${p.name} <small>${p.note}</small></b><em>${rankName(d[k])}${d[k].m < PLACEMENTS ? '' : ` · ${d[k].mmr}`}${divPips(d[k])}</em></button>`).join('');
  $('rkOnline').checked = d.online !== false;
}
function drawSearch() {
  if (current !== 'search' || !SEARCH.pl) return;
  const P = PLAYLISTS[SEARCH.pl], s = Math.floor((performance.now() - SEARCH.since) / 1000), found = NET.role === 'host' ? NET.players.length : NET.room?.players.length;
  $('searchT').textContent = `${P.name} · ${P.note}`;
  $('searchP').textContent = SEARCH.note || `Recherche de joueurs… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${found > 1 ? ` · ${found} joueurs sur ${P.size * 2}` : ''}`;
}

// ---------- recherche d'un match ----------
const fileId = (pl, k) => `scarabolide-file-v${NET_V}-${pl}-${k}`;
function rankedStop() { clearInterval(SEARCH.timer); clearTimeout(SEARCH.timer); SEARCH.pl = null; }
function rankedCancel() { rankedStop(); netLeave(); show('ranked'); }
async function rankedPlay(pl) {
  netGesture(); netLeave(); rankedStop(); const mine = NET.attempt;
  if (!G.demo) setup({ demo: true });
  Object.assign(SEARCH, { pl, since: performance.now(), note: '' }); SEARCH.timer = setInterval(rankedTick, 500); show('search'); drawSearch();
  if (classement().online === false) return rankedBots('');
  try {
    await loadPeer();
    // on prend la première file libre ; si elle est occupée, on rejoint celui qui y attend
    for (let k = 0; k < FILES && mine === NET.attempt; k++) {
      let peer = null;
      try { peer = await openPeer(fileId(pl, k)); } catch (e) { if (e.type !== 'unavailable-id') throw e; if (await rankedJoin(pl, k, mine)) return; continue; }
      if (mine !== NET.attempt) return peer.destroy();
      return rankedWait(peer);
    }
    if (mine === NET.attempt) rankedBots('Toutes les files sont occupées.');
  } catch (e) { if (mine === NET.attempt) rankedBots(netError(e)); }
}
// on attend les autres dans sa propre file
function rankedWait(peer) {
  const pl = SEARCH.pl, P = PLAYLISTS[pl];
  Object.assign(NET, { peer, role: 'host', id: 0, code: '', ranked: pl, playing: false, startAt: performance.now() + WAIT, cfg: { mode: P.mode, size: String(P.size), bots: '1', level: 'normal', time: '5' } });
  NET.players = [{ id: 0, name: netName(), team: 0, look: netLook(), dz: SET.dzDodge, mmr: classement()[pl].mmr }];
  peer.on('connection', netWelcome);
  peer.on('disconnected', () => setTimeout(() => { if (NET.peer === peer && !NET.playing && !peer.destroyed) peer.reconnect(); }, 1500));
  drawSearch();
}
// on rejoint celui qui attend ; faux si sa file est pleine, partie ou muette
async function rankedJoin(pl, k, mine) {
  let peer = null;
  try {
    peer = await openPeer(); if (mine !== NET.attempt) { peer.destroy(); return true; }
    const conn = await connectTo(peer, fileId(pl, k), 6000); if (mine !== NET.attempt) { peer.destroy(); return true; }
    Object.assign(NET, { peer, conn, role: 'client', ranked: pl, startAt: performance.now() + 45000 });
    const ok = await new Promise(answer => {
      NET.answer = answer; netWire(conn); setTimeout(() => answer(false), 6000);
      conn.send(['hello', { v: NET_V, name: netName(), look: netLook(), dz: SET.dzDodge, ranked: pl, mmr: classement()[pl].mmr }]);
    });
    if (mine !== NET.attempt) return true;
    NET.answer = null; if (ok) return true;
  } catch { /* file vide ou injoignable */ }
  if (mine === NET.attempt) Object.assign(NET, { peer: null, conn: null, role: null, ranked: null, answer: null, room: null });
  peer?.destroy(); return false;
}
function rankedTick() {
  if (!SEARCH.pl) return clearInterval(SEARCH.timer);
  drawSearch(); const now = performance.now();
  if (NET.role === 'host' && !NET.playing) {
    const n = NET.players.length;
    if (n >= 2 * PLAYLISTS[SEARCH.pl].size || now > NET.startAt) n > 1 ? rankedStart() : rankedBots('Personne d’autre en ligne pour le moment.');
  } else if (NET.role === 'client' && !NET.playing && now > NET.startAt) rankedBots('L’attente a été trop longue.');
}
function rankedStart() {
  const pl = SEARCH.pl, size = PLAYLISTS[pl].size, peer = NET.peer;
  // équipes équilibrées : du mieux au moins bien classé, en serpentin ; les bots valent la moyenne des joueurs
  const order = [...NET.players].sort((a, b) => b.mmr - a.mmr); order.forEach((p, i) => { p.team = [0, 1, 1, 0, 0, 1][i]; });
  const avg = order.reduce((s, p) => s + p.mmr, 0) / order.length;
  const mmr = [0, 1].map(t => { const H = order.filter(p => p.team === t); return Math.round((H.reduce((s, p) => s + p.mmr, 0) + avg * (size - H.length)) / size); });
  rankedStop(); netStart({ ranked: pl, mmr }, botLevel(avg));
  peer?.disconnect(); // la file se libère pour les suivants ; les liaisons entre joueurs restent ouvertes
}
function rankedBots(why) {
  const pl = SEARCH.pl; netLeave(); clearInterval(SEARCH.timer); // la file est rendue
  SEARCH.note = (why ? why + ' ' : '') + 'Match contre des bots de ton niveau…'; drawSearch();
  SEARCH.timer = setTimeout(() => {
    if (SEARCH.pl !== pl || current !== 'search') return;
    // les bots s'arrêtent au niveau expert : au-delà, les battre ne rapporte presque plus rien
    rankedStop(); const mmr = classement()[pl].mmr; launch({ ranked: { pl, opp: clamp(mmr, 150, 1300) }, bots: botLevel(mmr) });
  }, why ? 2200 : 600);
}

document.addEventListener('input', e => { if (e.target.id !== 'rkOnline') return; const d = classement(); d.online = e.target.checked; store.set('classe', d); });
