'use strict';
// Multijoueur sans serveur de jeu. Un code de salon sert à se trouver (par le service public de PeerJS, qui ne fait que
// présenter les appareils), puis tout passe directement d'un appareil à l'autre (WebRTC).
// L'hôte fait tourner le match. Chaque invité envoie ses commandes datées, prédit l'action et se recale sur les photos de l'hôte.

const NET_V = 20; // à augmenter dès que les messages ou la physique changent
const PEERJS = ['https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js', 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'];
const ROOM = 'scarabolide-v1-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PHASES = ['count', 'play', 'goal', 'replay', 'end'];
// état d'une voiture qui voyage dans une photo, en plus de sa position et de sa vitesse
const CAR_BITS = ['grounded', 'canDodge', 'jumped', 'holding', 'touching', 'boosting', 'fast', 'prevJump', 'prevBoost', 'freed', 'prevUse'];
const CAR_TIMES = ['jt', 'dt', 'spun', 'jend', 'ps', 'bt', 'bumpT', 'fastT', 'air', 'rate', 'stuck', 'low', 'lastHit', 'steer', 'dx', 'dy', 'dead', 'push', 'ry', 'rz', 'ax', 'ay', 'az', 'skid', 'chg', 'chgT', 'stk', 'righting'];
const STATS = ['but', 'passe', 'arret', 'tir', 'demo', 'touche', 'pts', 'aerien'];

// commandes d'un pas sur 32 bits : gaz, volant, nez, puis saut, boost, glisse, tonneau et pouvoir
const packIn = i => ((Math.round(i.thr * 127) + 128) | (Math.round(i.sx * 127) + 128) << 8 | (Math.round(i.sy * 127) + 128) << 16 | (!!i.jump | !!i.boost << 1 | !!i.slide << 2 | (i.roll + 1) << 3 | !!i.use << 5) << 24) >>> 0;
const unpackIn = (n, i) => { const b = n >>> 24; i.thr = ((n & 255) - 128) / 127; i.sx = ((n >>> 8 & 255) - 128) / 127; i.sy = ((n >>> 16 & 255) - 128) / 127; i.jump = !!(b & 1); i.boost = !!(b & 2); i.slide = !!(b & 4); i.roll = clamp((b >> 3 & 3) - 1, -1, 1); i.use = !!(b & 32); return i; };
const NEUTRAL = packIn(noInput());

// tout ce qui vient d'un autre appareil est vérifié avant usage
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
const known = (k, o, d) => typeof k === 'string' && Object.hasOwn(o, k) ? k : d;
const cleanLook = l => ({ car: known(l?.car, CHASSIS, 'cetoine'), livery: known(l?.livery, LIVERY, 'course'), accent: known(l?.accent, ACCENTS, 'ivoire'), paintA: known(l?.paintA, PAINTS[0], 'grenat'), paintB: known(l?.paintB, PAINTS[1], 'citrine'), rim: known(l?.rim, RIMS, 'cinq'), rimPaint: known(l?.rimPaint, RIM_PAINTS, 'auto'), finish: known(l?.finish, FINISH, 'metal'), trail: known(l?.trail, TRAILS, 'flamme'), topper: known(l?.topper, TOPPERS, 'aucun'), boom: known(l?.boom, BOOMS, 'eclats'), anthem: known(l?.anthem, ANTHEMS, 'clairon'), banner: known(l?.banner, BANNERS, 'alveoles'), glow: known(l?.glow, GLOWS, 'aucune'), title: /^[0-7]:[1-9]\d{0,2}$/.test(l?.title) ? l.title : '' });
const cleanDz = v => clamp(+v || 0.5, 0.2, 0.9);
function cleanCfg(c) {
  const out = { mode: known(c?.mode, MODES, 'foot'), size: ['1', '2', '3', '4'].includes(c?.size) ? c.size : '2', bots: c?.bots === '0' ? '0' : '1', level: known(c?.level, LEVELS, 'normal'), time: ['2', '3', '5', '10', '20', '0'].includes(c?.time) ? c.time : '5', rounds: ['1', '3', '5'].includes(c?.rounds) ? c.rounds : '3', mood: known(c?.mood, SKIES, 'jour'), stade: known(c?.stade, STADE_CHOICES, 'ruche'), forme: known(c?.forme, FORMES, 'standard') };
  for (const [k, [, opts]] of Object.entries(MUT)) out[k] = opts.some(o => o[0] === c?.[k]) ? c[k] : RULES[k];
  out.variant = known(c?.variant, VARIANTS, '');
  // série au meilleur de 3, 5 ou 7 : le compte des victoires voyage avec chaque match
  out.series = ['1', '3', '5', '7'].includes(c?.series) ? c.series : '1'; out.wins = [0, 1].map(t => clamp(c?.wins?.[t] | 0, 0, 3));
  // match classé : le jeu concerné et le niveau moyen de chaque équipe
  if (Object.hasOwn(PLAYLISTS, c?.ranked)) Object.assign(out, { ranked: c.ranked, mmr: [0, 1].map(t => clamp(Math.round(+c.mmr?.[t]) || 300, 0, 2500)) });
  return out;
}
const cleanRoster = L => (Array.isArray(L) ? L : []).slice(0, 8).map((r, i) => ({ team: r?.team === 1 ? 1 : 0, pid: Number.isInteger(r?.pid) ? r.pid : null, name: cleanName(r?.name) || 'Joueur ' + (i + 1), dz: cleanDz(r?.dz), ...cleanLook(r) }));

const NET = {
  role: null, peer: null, conn: null, code: '', id: 0, players: [], room: null, cfg: null, match: null, playing: false, attempt: 0,
  ranked: null, startAt: 0, answer: null, // file d'attente du mode classé
  // horloge commune, en pas de physique
  tick: 0, startTick: 0, phase: 'count', sent: 0, lastSnap: 0, pending: null, avg: 5, skew: 0, jumpAt: 0,
  hist: new Uint32Array(512), histT: new Int32Array(512),
  heard: 0, stalled: false, ping: 0, pingAt: 0, votes: new Set(), skips: null, dirty: false, replayed: false, worker: null,
  bOff: new THREE.Vector3(), bSeen: new THREE.Vector3()
};
const isGuest = () => G.net && NET.role === 'client';
// sans pseudo, un nom tiré une fois : il reste le même d'une connexion à l'autre
let netFallback = '';
const netName = () => cleanName(store.get('net', { name: '' }).name) || (netFallback ||= 'Joueur ' + (10 + Math.random() * 90 | 0));
// jeton au hasard, propre à cet onglet : l'hôte reconnaît celui qui revient après une coupure et lui rend sa voiture
let netToken = '';
function netTok() {
  try { netToken ||= sessionStorage.getItem('scarabolide-tok') || ''; } catch { /* stockage fermé */ }
  netToken ||= [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem('scarabolide-tok', netToken); } catch { /* idem */ }
  return netToken;
}
const netLook = () => ({ car: SET.car, ...myLook() });
function netMsg(text) { $('netMsg').textContent = text; $('roomMsg').textContent = text; }
const netError = e => ({ 'peer-unavailable': 'Aucun salon avec ce code. Vérifie-le, ou demande à l’hôte de revenir sur le jeu.', 'browser-incompatible': 'Ce navigateur ne permet pas le jeu en ligne.', lib: 'Le module réseau n’a pas pu se charger. Vérifie ta connexion.' }[e?.type] || 'Connexion impossible. Vérifie ta connexion ou essaie un autre réseau (Wi-Fi), puis recommence.');

// ---------- connexion ----------
let peerLib = null;
function loadPeer() {
  if (window.Peer) return Promise.resolve();
  return peerLib || (peerLib = new Promise((ok, ko) => {
    const s = document.createElement('script'); [s.src, s.integrity] = PEERJS; s.crossOrigin = 'anonymous'; s.onload = ok;
    s.onerror = () => { peerLib = null; s.remove(); ko({ type: 'lib' }); }; document.head.append(s);
  }));
}
// window.SCARA_PEER permet aux essais automatiques d'utiliser leur propre service de présentation
function openPeer(id) {
  return new Promise((ok, ko) => {
    const p = new Peer(id, { debug: 0, ...window.SCARA_PEER });
    const fail = e => { clearTimeout(t); p.destroy(); ko(e); }, t = setTimeout(() => fail({ type: 'timeout' }), 12000);
    p.once('error', fail); p.once('open', () => { clearTimeout(t); p.off('error', fail); p.on('error', () => {}); ok(p); });
  });
}
function connectTo(peer, id, ms = 20000) {
  return new Promise((ok, ko) => {
    const conn = peer.connect(id, { reliable: true, serialization: 'json' });
    const fail = e => { clearTimeout(t); peer.off('error', fail); ko(e); }, t = setTimeout(() => fail({ type: 'timeout' }), ms);
    peer.on('error', fail); conn.on('open', () => { clearTimeout(t); peer.off('error', fail); ok(conn); });
  });
}
// second canal, sans reprise des pertes ni attente : commandes et photos, où seul le plus récent compte
function netChannel(conn, onBytes) {
  try {
    const dc = conn.peerConnection.createDataChannel('rt', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
    dc.binaryType = 'arraybuffer'; dc.onmessage = e => { if (e.data instanceof ArrayBuffer) onBytes(e.data); }; conn.rt = dc;
  } catch { /* navigateur trop ancien pour ce canal */ }
}
function netLeave() {
  NET.attempt++;
  if (NET.role === 'host') netAll(['bye']); else if (NET.conn?.open) NET.conn.send(['bye']);
  const peer = NET.peer; if (peer) setTimeout(() => peer.destroy(), 250);
  netWorker(false);
  Object.assign(NET, { role: null, peer: null, conn: null, code: '', players: [], room: null, match: null, playing: false, pending: null, skips: null, stalled: false, ping: 0, ranked: null, startAt: 0, answer: null, seats: {}, admitted: false });
  if (location.search.includes('salon=')) try { history.replaceState(null, '', location.pathname); } catch { /* page ouverte depuis un fichier */ }
}
function netLost(text, left) {
  const pl = NET.ranked;
  if (pl && !NET.playing) return rankedPlay(pl);     // celui qui attendait est parti : on cherche ailleurs
  if (pl && G.phase === 'end') return netLeave();    // match classé terminé : rien à signaler
  if (pl && G.ranked) {
    // un adversaire qui s'en va en plein match offre la victoire ; une coupure n'est comptée pour personne
    if (left && G.cars.some(c => c.pid === 0 && c.team !== me.team)) { const res = rankedEnd(G.ranked, true); remember({ mode: AR.mode, size: G.cars.length / 2, win: true, kind: 'classé', pl: G.ranked.pl, d: res.d, note: 'abandon adverse' }); text = `L’adversaire est parti : victoire. ${res.text}`; } else { rankedVoid(); text += ' Match annulé, ton rang ne change pas.'; }
    netLeave(); menu(); show('ranked'); return notice(text);
  }
  netLeave(); menu(); netOpen(''); netMsg(text);
}
// liaison coupée en match amical (téléphone mis de côté, réseau qui change) : on retente aussitôt de rejoindre, une fois par demi-minute au plus
function netCut(text) {
  const code = NET.code;
  if (NET.ranked || !NET.admitted || performance.now() - (NET.cutAt ?? -1e9) < 30000) return netLost(text);
  NET.cutAt = performance.now();
  netLeave(); menu(); netOpen(code); netJoin(code); netMsg('Connexion coupée : nouvelle tentative…');
}

// ---------- hôte : le salon ----------
async function netHost() {
  netLeave(); const mine = NET.attempt; netMsg('Ouverture du salon…');
  try {
    await loadPeer(); let peer = null, code = '';
    for (let n = 0; !peer; n++) {
      code = [...crypto.getRandomValues(new Uint8Array(5))].map(b => ABC[b & 31]).join('');
      try { peer = await openPeer(ROOM + code); } catch (e) { if (e.type !== 'unavailable-id' || n > 3) throw e; }
    }
    if (mine !== NET.attempt) return peer.destroy();
    Object.assign(NET, { peer, code, role: 'host', id: 0, cfg: { mode: SET.mode, size: SET.size, bots: '1', level: SET.level, time: SET.time, rounds: SET.rounds, series: SET.series, stade: SET.stade, forme: SET.forme } });
    NET.players = [{ id: 0, name: netName(), team: 0, look: netLook(), dz: SET.dzDodge }];
    peer.on('connection', netWelcome);
    // la liaison avec le service de présentation se rétablit seule (téléphone mis en veille, réseau changé)
    peer.on('disconnected', () => setTimeout(() => { if (NET.peer === peer && !peer.destroyed) peer.reconnect(); }, 1500));
    netMsg(''); show('room'); drawRoom();
  } catch (e) { if (mine === NET.attempt) netMsg(netError(e)); }
}
function netWelcome(conn) {
  let p = null;
  const kill = setTimeout(() => { if (!p) conn.close(); }, 15000);
  conn.on('open', () => netChannel(conn, buf => netInput(p, buf)));
  conn.on('data', m => {
    if (!Array.isArray(m) || NET.role !== 'host') return;
    if (p) return netFromGuest(p, m);
    if (m[0] === 'hello') { clearTimeout(kill); p = netAdmit(conn, m[1]); }
  });
  conn.on('close', () => { if (p) netDrop(p); });
  conn.on('error', () => {});
}
function netAdmit(conn, h) {
  const no = why => { conn.send(['no', why]); setTimeout(() => conn.close(), 800); return null; };
  if (h?.v !== NET_V) return no('version');
  const R = NET.ranked && PLAYLISTS[NET.ranked];
  if (R ? h.ranked !== NET.ranked || NET.playing || NET.players.length >= 2 * R.size : h.ranked || NET.players.length >= 8) return no('full');
  // le même onglet revient alors que sa vieille liaison traîne encore : elle cède la place
  const tok = typeof h.tok === 'string' ? h.tok.slice(0, 32) : '', old = tok && NET.players.find(q => q.conn && q.tok === tok);
  if (old) { netDrop(old); old.conn.close(); }
  const back = !!(tok && NET.seats?.[tok] != null);
  let id = 1; while (NET.players.some(q => q.id === id)) id++;
  let name = cleanName(h.name) || 'Joueur ' + id; if (NET.players.some(q => q.name === name)) name = name.slice(0, 11) + ' ' + (id + 1);
  const count = t => NET.players.filter(q => q.team === t).length, team = count(0) <= count(1) ? 0 : 1;
  const p = { id, tok, name, team, look: cleanLook(h.look), dz: cleanDz(h.dz), mmr: clamp(+h.mmr || 300, 0, 2500), conn, ticks: new Int32Array(512).fill(-1), ins: new Uint32Array(512), newest: -1, last: NEUTRAL, heard: performance.now(), said: [], count: 0, since: 0 };
  NET.players.push(p);
  if (!R && count(team) > +NET.cfg.size) NET.cfg.size = String(count(team));
  conn.send(['hi', id]); netLobby(); toast(back ? `${name} est de retour` : `${name} a rejoint ${R ? 'la file' : 'le salon'}`);
  if (R) NET.startAt = NET.players.length >= 2 * R.size ? 0 : performance.now() + MORE; // on laisse un moment aux suivants
  else if (NET.playing) netSeat(p);
  return p;
}
function netFromGuest(p, m) {
  const now = performance.now();
  // garde-fou contre un invité qui inonde l'hôte de messages
  if (now - p.since > 4000) { p.since = now; p.count = 0; } if (++p.count > 60) return;
  if (m[0] === 'team') netTeam(p, m[1] ? 1 : 0);
  else if (m[0] === 'chat') netRelayChat(p, m[1], m[2]);
  else if (m[0] === 'skip') netCountVote(p.id);
  else if (m[0] === 'ping') p.conn.send(['pong', +m[1] || 0]);
  else if (m[0] === 'bye') p.conn.close();
}
function netTeam(p, t) {
  if (NET.playing || NET.ranked || p.team === t) return;
  const n = NET.players.filter(q => q.team === t).length; if (n >= 4) return;
  p.team = t; if (n + 1 > +NET.cfg.size) NET.cfg.size = String(n + 1); netLobby();
}
function netAll(m, except) { for (const p of NET.players) if (p !== except && p.conn?.open) p.conn.send(m); }
function netTo(id, m) { if (NET.role !== 'host') return; const p = NET.players.find(q => q.id === id); if (p?.conn?.open) p.conn.send(m); }
const netEv = m => { if (G.net && NET.role === 'host') netAll(m); };
function netLobby() {
  if (NET.role !== 'host') return;
  NET.cfg.variant = variantOf(SET); // les règles sont les options spéciales de l'hôte
  netAll(['lobby', { players: NET.players.map(p => ({ id: p.id, name: p.name, team: p.team })), cfg: NET.cfg, playing: NET.playing, code: NET.code }]);
  drawRoom();
}
function netDrop(p) {
  const i = NET.players.indexOf(p); if (i < 0) return; NET.players.splice(i, 1);
  const k = G.net && G.phase !== 'end' ? G.cars.findIndex(c => c.pid === p.id) : -1;
  if (k >= 0) {
    if (p.tok) (NET.seats ||= {})[p.tok] = k; // sa place lui revient s'il se reconnecte pendant ce match
    const c = G.cars[k], bot = { pid: null, name: BOTS.find(n => !G.cars.some(q => q.name === n)) || 'Bot', dz: 0.5, ...c.look };
    netDress(c, bot); netAll(['seat', k, bot]); netAll(['gone', p.name]);
    // quelqu'un attendait une place : il la prend
    const next = NET.players.find(q => q.conn && !G.cars.some(m => m.pid === q.id)); if (next) netSeat(next);
  }
  toast(`${p.name} a quitté la partie`); netLobby();
}
// change le conducteur d'une place (et sa voiture) en cours de match
function netDress(c, r) {
  const look = cleanLook(r);
  c.pid = r.pid; c.name = r.name; c.dz = r.dz;
  if (Object.keys(look).some(k => c.look[k] !== look[k])) { scene.remove(c.mesh); freeCar(c.mesh); c.type = look.car; c.box = CHASSIS[c.type]; c.mesh = dress(c, look); scene.add(c.mesh); }
  c.look = look;
  if (c.tag) { scene.remove(c.tag); c.tag.material.map.dispose(); c.tag.material.dispose(); }
  c.tag = c.human ? null : nameTag(c.name, c.team, c.solo?.css, c.look.title);
}

// ---------- hôte : le match ----------
function netStart(ranked, botsLevel) {
  if (NET.role !== 'host') return;
  const size = +NET.cfg.size, bots = NET.cfg.bots === '1', types = Object.keys(CHASSIS), rot = Math.random() * types.length | 0, names = [...BOTS].sort(() => Math.random() - 0.5), roster = [];
  for (const t of [0, 1]) {
    const H = NET.players.filter(p => p.team === t);
    if (!H.length && !bots) return netMsg('Il faut un joueur dans chaque équipe, ou compléter avec des bots.');
    for (const p of H) roster.push({ team: t, pid: p.id, name: p.name, dz: p.dz, ...p.look });
    if (bots) for (let k = H.length; k < size; k++) { const i = roster.length; roster.push({ team: t, pid: null, name: names[i], dz: 0.5, ...LOOKS[i], car: types[(rot + i) % types.length] }); }
  }
  // les règles (options spéciales) sont celles de l'hôte ; en classé, toujours les règles standard
  const cfg = cleanCfg({ ...NET.cfg, ...(ranked ? RULES : Object.fromEntries(Object.keys(RULES).map(k => [k, SET[k]]))), mood: ranked || SET.mood === 'auto' ? pick(['couchant', 'nuit', 'jour']) : SET.mood, stade: ranked || NET.cfg.stade === 'hasard' ? pick(Object.keys(STADES)) : NET.cfg.stade, forme: ranked ? 'standard' : NET.cfg.forme, ...ranked });
  // la série continue tant qu'elle n'est pas gagnée (le retour au salon l'efface)
  if (ranked) cfg.series = '1';
  cfg.wins = G.series && !G.series.over && G.series.n === +cfg.series ? [...G.series.wins] : [0, 0];
  Object.assign(NET, { match: cfg, playing: true, tick: 0, sent: 0, startTick: 0, dirty: false, seats: {} });
  for (const p of NET.players) if (p.conn) { p.ticks.fill(-1); p.newest = -1; p.last = NEUTRAL; p.heard = performance.now(); }
  netMsg(''); launch({ net: { roster, cfg, you: NET.id }, bots: botsLevel }); // l'engagement date le départ
  for (const p of NET.players) if (p.conn?.open) p.conn.send(['start', { roster, cfg, you: p.id, tick: NET.tick, startTick: NET.startTick }]);
  netLobby(); netWorker(true);
}
const netRoster = () => G.cars.map(c => ({ team: c.team, pid: c.human ? NET.id : c.pid, name: c.name, dz: c.dz, ...c.look }));
// arrivée en cours de match : le nouveau prend la place d'un bot, dans l'équipe qui a le moins de joueurs
function netSeat(p) {
  if (!G.net || G.phase === 'end') return;
  const humans = t => G.cars.filter(c => c.team === t && (c.human || c.pid != null)).length;
  const was = G.cars[NET.seats?.[p.tok] ?? -1]; if (NET.seats) delete NET.seats[p.tok];
  const c = was && !was.human && was.pid == null ? was : G.cars.filter(q => !q.human && q.pid == null).sort((a, b) => humans(a.team) - humans(b.team))[0]; if (!c) return;
  const r = { pid: p.id, name: p.name, dz: p.dz, ...p.look }; p.team = c.team; netDress(c, r); netAll(['seat', G.cars.indexOf(c), r], p);
  p.conn.send(['start', { roster: netRoster(), cfg: NET.match, you: p.id, tick: NET.tick, startTick: NET.startTick, late: true, stats: netStats() }]);
  netLobby();
}
function netBack() {
  if (NET.role !== 'host') return;
  NET.playing = false; netAll(['back']); netWorker(false); stayAwake(false); setup({ demo: true }); show('room'); netLobby();
}
const netStats = () => G.cars.map(c => STATS.map(k => c.st[k]));
const netSetStats = a => Array.isArray(a) && a.forEach((v, i) => { const c = G.cars[i]; if (c && Array.isArray(v)) STATS.forEach((k, n) => { c.st[k] = v[n] | 0; }); });
function netKickoff() { if (G.net && NET.role === 'host') NET.startTick = NET.tick + Math.round((G.intro + 3) * 120 * TUNE.speed); }
// onglet de l'hôte mis de côté (surtout sur ordinateur) : un minuteur de fond continue de faire tourner le match
function netWorker(on) {
  if (!on) { NET.worker?.terminate(); NET.worker = null; return; }
  if (NET.worker) return;
  try {
    let at = performance.now();
    NET.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })));
    NET.worker.onmessage = () => { const now = performance.now(); netDt = Math.min(0.25, (now - at) / 1000); at = now; if (document.hidden && G.net && NET.role === 'host') { pollPads(); update(Math.min(0.05, netDt)); } };
  } catch { /* sans minuteur de fond, le match attend le retour de l'hôte */ }
}
// commandes reçues d'un invité : les douze derniers pas, au cas où un paquet se perdrait
function netInput(p, buf) {
  if (!p || NET.role !== 'host' || buf.byteLength < 6) return;
  const d = new DataView(buf); if (d.getUint8(0) !== 1) return;
  const last = d.getUint32(1), n = d.getUint8(5); if (n > 24 || buf.byteLength < 6 + n * 4 || last > NET.tick + 900) return;
  for (let k = 0; k < n; k++) { const t = last - k; if (t < 0 || t < NET.tick - 400) break; p.ticks[t & 511] = t; p.ins[t & 511] = d.getUint32(6 + k * 4); }
  if (last > p.newest || last < p.newest - 60) p.newest = last; p.heard = performance.now();
}
// conduit la voiture d'un invité ; faux si ses commandes n'arrivent plus depuis longtemps (un bot prend alors le volant)
function netDrive(c) {
  const p = NET.players.find(q => q.id === c.pid); if (!p || performance.now() - p.heard > 8000) return false;
  if (p.ticks[NET.tick & 511] === NET.tick) p.last = p.ins[NET.tick & 511]; else if (NET.tick - p.newest > 60) p.last = NEUTRAL; // une demi-seconde sans rien : on lâche tout
  unpackIn(p.last, c.in); return true;
}
const SNAP = new DataView(new ArrayBuffer(2048));
function netSnap() {
  NET.sent = NET.tick;
  const d = SNAP; let o = 0;
  const u8 = v => { d.setUint8(o, v); o += 1; }, i16 = v => { d.setInt16(o, clamp(Math.round(v) || 0, -32767, 32767)); o += 2; }, u32 = v => { d.setUint32(o, v); o += 4; }, f32 = v => { d.setFloat32(o, v); o += 4; };
  const vec = V => { f32(V.x); f32(V.y); f32(V.z); }, quat = Q => { i16(Q.x * 32767); i16(Q.y * 32767); i16(Q.z * 32767); i16(Q.w * 32767); };
  u8(2); u32(NET.tick); const marginAt = o; i16(0); u8(Math.max(0, PHASES.indexOf(G.phase))); u32(Math.max(0, NET.startTick));
  u8(!!G.kick | (G.over === 'extra') << 1 | !!G.timed << 2); u8(G.score[0]); u8(G.score[1]); f32(G.clock); u8(G.cars.length);
  for (const c of G.cars) {
    vec(c.p); quat(c.q); i16(c.v.x * 256); i16(c.v.y * 256); i16(c.v.z * 256); i16(c.w.x * 1000); i16(c.w.y * 1000); i16(c.w.z * 1000); i16(c.boost * 100);
    let bits = 0; CAR_BITS.forEach((k, n) => { if (c[k]) bits |= 1 << n; }); i16(bits);
    for (const k of CAR_TIMES) i16(c[k] * 1000);
    u32(packIn(c.in));
  }
  vec(ball.p); vec(ball.v); vec(ball.w); quat(ball.q);
  for (const p of PADS) u8(clamp(Math.ceil(p.t * 20), 0, 255));
  o = modeWrite(d, o, G.cars);
  for (const p of NET.players) {
    const dc = p.conn?.rt; if (!dc || dc.readyState !== 'open' || dc.bufferedAmount > 32768) continue;
    // avance des commandes de cet invité sur l'horloge de l'hôte, pour qu'il règle la sienne (rien s'il n'arrive plus rien)
    d.setInt16(marginAt, p.newest < 0 || performance.now() - p.heard > 300 ? -32768 : clamp(p.newest - NET.tick, -32000, 32000)); dc.send(d.buffer.slice(0, o));
  }
}

// ---------- invité ----------
// branche les messages et les photos d'une liaison vers l'hôte
function netWire(conn) {
  netChannel(conn, buf => {
    if (NET.conn !== conn || buf.byteLength < 20 || new DataView(buf).getUint8(0) !== 2) return;
    NET.heard = performance.now(); const t = new DataView(buf).getUint32(1);
    if (!NET.pending || t > new DataView(NET.pending).getUint32(1)) NET.pending = buf;
  });
  conn.on('data', m => { if (NET.conn === conn) netFromHost(m); });
  conn.on('close', () => { if (NET.conn !== conn) return; if (NET.answer) NET.answer(false); else netCut('La connexion avec l’hôte est coupée.'); });
}
async function netJoin(raw) {
  const code = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) return netMsg('Le code d’un salon compte 5 lettres ou chiffres.');
  netLeave(); const mine = NET.attempt; netMsg('Connexion…');
  for (let tries = 0; ; tries++) {
    let peer = null;
    try {
      await loadPeer(); peer = await openPeer(); if (mine !== NET.attempt) return peer.destroy();
      NET.peer = peer; const conn = await connectTo(peer, ROOM + code); if (mine !== NET.attempt) return;
      Object.assign(NET, { conn, role: 'client', code }); netWire(conn);
      conn.send(['hello', { v: NET_V, name: netName(), look: netLook(), dz: SET.dzDodge, tok: netTok() }]);
      return;
    } catch (e) {
      peer?.destroy(); if (mine !== NET.attempt) return; NET.peer = null;
      // l'hôte vient peut-être d'envoyer le lien et n'est pas encore revenu sur le jeu
      if (e?.type !== 'peer-unavailable' || tries >= 2) return netMsg(netError(e));
      netMsg('Salon introuvable, nouvel essai…'); await new Promise(r => setTimeout(r, 3000)); if (mine !== NET.attempt) return;
    }
  }
}
function netFromHost(m) {
  if (!Array.isArray(m) || NET.role !== 'client') return;
  NET.heard = performance.now();
  const [type, a, b] = m, car = i => G.net ? G.cars[i] : undefined;
  // le code reste dans l'adresse tant qu'on est dans le salon : un rechargement de la page y ramène
  if (type === 'hi') { NET.id = a | 0; NET.admitted = true; netMsg(''); NET.answer?.(true); if (NET.ranked) return; show('room'); try { history.replaceState(null, '', '?salon=' + NET.code); } catch { /* page ouverte depuis un fichier */ } }
  else if (type === 'no') { if (NET.answer) NET.answer(false); else netLost(a === 'version' ? 'Ton jeu et celui de l’hôte n’ont pas la même version : rechargez la page tous les deux.' : 'Ce salon est complet.'); }
  else if (type === 'bye') netLost('L’hôte a fermé le salon.', true);
  else if (type === 'lobby') { NET.room = { players: (Array.isArray(a?.players) ? a.players : []).slice(0, 8).map(p => ({ id: p?.id | 0, team: p?.team === 1 ? 1 : 0, name: cleanName(p?.name) })), cfg: cleanCfg(a?.cfg), playing: !!a?.playing, code: NET.code }; if (NET.ranked) drawSearch(); else drawRoom(); }
  else if (type === 'start') {
    const roster = cleanRoster(a?.roster); if (!roster.some(r => r.pid === NET.id)) return;
    if (NET.ranked) rankedStop();
    Object.assign(NET, { playing: true, tick: (a.tick >>> 0) + 12, startTick: a.startTick >>> 0, phase: 'count', lastSnap: 0, pending: null, avg: 5, skew: 0, jumpAt: performance.now(), skips: null, replayed: false });
    NET.hist.fill(NEUTRAL); NET.histT.fill(-1); NET.bOff.set(0, 0, 0);
    netMsg(''); launch({ net: { roster, cfg: cleanCfg(a.cfg), you: NET.id, late: !!a.late } }); netSetStats(a.stats);
  }
  else if (type === 'back') { NET.playing = false; stayAwake(false); setup({ demo: true }); show('room'); drawRoom(); }
  else if (type === 'pong') NET.ping = performance.now() - a;
  else if (!G.net) return;
  else if (type === 'goal') {
    const [, team, s, h, kmh, x, y, z, sa, sb, tick] = m;
    netStale(tick); NET.phase = 'goal'; ball.p.set(+x || 0, +y || 0, +z || 0); G.score[0] = sa | 0; G.score[1] = sb | 0; NET.replayed = false; showGoal(team === 1 ? 1 : 0, car(s), car(h), kmh | 0);
  }
  else if (type === 'demo') { const v = car(a), by = car(b); if (v && by) { netStale(m[3]); v.dead = TUNE.resp; showDemo(v, by); } }
  else if (type === 'out') { const v = car(a); if (v) { netStale(m[3]); v.dead = 32; v.out = true; showOut(v, car(b)); } }
  else if (type === 'round') { if (Array.isArray(b)) { netStale(m[3]); NET.phase = 'goal'; EJ.pts = b.slice(0, 8).map(x => x | 0); showRound(a | 0); } }
  else if (type === 'feed') { const c = car(a); if (c) showFeed(c, b | 0, String(m[3])); }
  else if (type === 'bonus') { if (me) line('feed', [[0, String(a) + ' '], [1, '+' + (b | 0)]], 1500); }
  else if (type === 'medal') { if (me) medal(me, String(a), b | 0); }
  else if (type === 'stats') netSetStats(a);
  else if (type === 'seat') { const c = car(a); if (c && !c.human) netDress(c, { ...b, pid: Number.isInteger(b?.pid) ? b.pid : null, name: cleanName(b?.name), dz: cleanDz(b?.dz) }); }
  else if (type === 'gone') toast(`${cleanName(a)} a quitté la partie, un bot prend sa place`, 3000);
  else if (type === 'say') { const c = car(a), s = Object.hasOwn(CHAT, b) && CHAT[b][m[3] | 0]; if (c && s) line('chat', [[1, c.name + ' : '], [0, s]], 2200); }
  else if (type === 'chat') { const c = car(a), s = Object.hasOwn(QUICK, b) && Object.hasOwn(QUICK[b][1], m[3]) && QUICK[b][1][m[3]]; if (c && s) line('chat', [[1, c.name + ' : '], [0, s]], 2600); }
  else if (type === 'extra') { toast('Prolongation : le prochain but gagne', 3500); SND.extra(); VOIX.extra(); }
  else if (type === 'mode') { const x = m[2] | 0, y = m[3] | 0; if (typeof a === 'string' && (a !== 'got' && a !== 'use' || POWERS[y])) modeFx([a, x, y]); }
  else if (type === 'skips') NET.skips = [a | 0, b | 0];
  else if (type === 'end') {
    G.score[0] = a?.[0] | 0; G.score[1] = a?.[1] | 0; netSetStats(b); G.cars.forEach((c, i) => { c.mvp = i === m[3]; });
    if (AR.pit) { EJ.pts = (Array.isArray(m[4]) ? m[4] : []).slice(0, 8).map(x => x | 0); podium(); endText(); }
    else { const team = G.score[0] > G.score[1] ? 0 : 1; podium(team); endText(team); }
  }
}
// un événement de l'hôte périme les photos plus anciennes que lui, qui arriveraient en retard
function netStale(tick) { const t = tick >>> 0; if (t > NET.lastSnap) NET.lastSnap = t; if (NET.pending && new DataView(NET.pending).getUint32(1) <= t) NET.pending = null; }

// ---------- déroulé d'un match en réseau ----------
function netPlay(dt) {
  const host = NET.role === 'host', was = G.phase;
  if (!host && NET.pending) { netApply(NET.pending); NET.pending = null; }
  acc += dt * TUNE.speed * (host ? 1 : 1 + NET.skew);
  for (let n = 0; acc >= STEP; n++) {
    if (n >= 30) { acc = 0; break; } // après une longue absence, on ne rattrape pas tout
    acc -= STEP;
    if (!host) { netStep(); recStep(); }
    else { NET.tick++; if (G.phase === 'count') netCount(); if (G.phase === 'play' || G.phase === 'goal') { tick(STEP); recStep(); } if (G.phase === 'end') return; }
  }
  if (host) {
    if (G.phase === 'goal' && was === 'goal') { G.wait -= dt; if (G.wait <= 0) { if (AR.pit) { big(); afterGoal(); } else startReplay(); } }
    else if (G.phase === 'replay') replay(dt);
    if (NET.dirty) { NET.dirty = false; netAll(['stats', netStats()]); }
    if (NET.tick - NET.sent >= 4 && G.phase !== 'end') netSnap();
  } else netFollow(dt);
}
// compte à rebours réglé sur l'horloge commune
function netCount() {
  const left = (NET.startTick - NET.tick) * STEP / TUNE.speed;
  if (left <= 0) return netGo();
  G.intro = Math.max(0, left - 3);
  const n = Math.ceil(left); if (n <= 3 && n !== G.count) { G.count = n; big(n); SND.tone(440, 0.12, 'square', 0.12); }
}
function netGo() { G.phase = 'play'; G.intro = 0; big('Partez !'); SND.tone(880, 0.3, 'square', 0.12); setTimeout(() => { if (G.phase === 'play') big(); }, 600); }
const netPhase = t => NET.phase === 'count' && t >= NET.startTick ? 'play' : NET.phase;
// l'invité suit les phases de l'hôte (le but lui-même arrive par un message)
function netFollow(dt) {
  const ph = netPhase(NET.tick);
  if (ph === 'count') { if (G.phase !== 'count') { NET.replayed = false; NET.skips = null; kickoffShow(); } netCount(); }
  else if (ph === 'play') { if (G.phase === 'replay') kickoffShow(); if (G.phase === 'count') netGo(); else G.phase = 'play'; }
  else if (ph === 'replay' && !NET.replayed) { NET.replayed = true; startReplay(); }
  if (G.phase === 'replay') replay(dt);
}
function netStep() {
  const t = ++NET.tick; G.t += STEP;
  humanInput(me); const packed = packIn(me.in); unpackIn(packed, me.in); NET.hist[t & 511] = packed; NET.histT[t & 511] = t;
  if (!(t & 1)) netSend(t);
  const ph = netPhase(t); if (ph === 'play' || ph === 'goal') netWorld(t, ph === 'play', true);
}
function netSend(t) {
  const dc = NET.conn?.rt; if (!dc || dc.readyState !== 'open' || dc.bufferedAmount > 8192) return;
  const n = 12, d = new DataView(new ArrayBuffer(6 + n * 4)); d.setUint8(0, 1); d.setUint32(1, t); d.setUint8(5, n);
  for (let k = 0; k < n; k++) d.setUint32(6 + k * 4, NET.histT[(t - k) & 511] === t - k ? NET.hist[(t - k) & 511] : NEUTRAL);
  dc.send(d.buffer);
}
// un pas prédit chez l'invité : la même physique que l'hôte, sans les décisions qui lui reviennent (buts, pulvérisations)
function netWorld(t, live, fresh) {
  keep();
  for (const c of G.cars) {
    if (c.dead > 0) { c.dead = Math.max(0.001, c.dead - STEP); continue; }
    unpackIn(c === me ? NET.histT[t & 511] === t ? NET.hist[t & 511] : NEUTRAL : c.netIn, c.in);
  }
  modePre(G.cars, ball, STEP);
  for (const c of G.cars) {
    if (c.dead > 0) continue;
    c.step(STEP, false);
    if (fresh && c === me) rollTrick(c, STEP);
    boostRule(c, STEP);
    if (fresh) carEvents(c); else c.ev.length = 0;
    if (live) takePads(c, fresh);
  }
  for (const p of PADS) if (p.t > 0) p.t -= STEP;
  for (let a = 0; a < G.cars.length; a++) for (let b = a + 1; b < G.cars.length; b++) hitCars(G.cars[a], G.cars[b]);
  if (live && !AR.pit) {
    if (t === NET.startTick) { if (AR.hoop || AR.tiles) ball.v.y = TOSS; else if (AR.mode === 'chercheur' && !TUNE.seekSoft) seekToss(ball); } // entre-deux, comme chez l'hôte
    MX.off = !!G.timed && !G.over && G.clock <= 0;
    modeBall(G.cars, ball, STEP);
    if (fresh && ball.impact > 8) bounceFx();
    for (let j = 0; j < G.cars.length; j++) {
      const k = t & 1 ? G.cars.length - 1 - j : j; // même ordre alterné que chez l'hôte
      if (!modeHits(k)) continue;
      const c = G.cars[k], s = hitBall(c, ball); if (s <= 0) continue;
      modeTouch(G.cars, c, ball, s);
      if (fresh && t - (c.fxAt || 0) > 12) { c.fxAt = t; hitFx(c, s); }
    }
  }
  MX.ev.length = 0; // les annonces des modes viennent de l'hôte
}
// horloge : l'invité avance un peu plus vite ou plus lentement pour que ses commandes arrivent juste avant que l'hôte en ait besoin
function netSync(margin, tick) {
  if (NET.tick < tick || NET.tick > tick + 360) netJump(tick + 8); // derrière l'hôte, ou parti trop loin devant
  if (margin === -32768 || performance.now() - NET.jumpAt < 600) { NET.skew = 0; return; }
  if (margin < -15 || margin > 60) { netJump(NET.tick + 6 - margin); NET.jumpAt = performance.now(); NET.skew = 0; return; }
  NET.avg += (margin - NET.avg) * 0.1; NET.skew = clamp((6 - NET.avg) * 0.006, -0.06, 0.1);
}
function netJump(to) {
  const last = NET.hist[NET.tick & 511];
  for (let t = Math.max(NET.tick + 1, to - 200); t <= to; t++) { NET.hist[t & 511] = last; NET.histT[t & 511] = t; }
  NET.tick = to; NET.avg = 6;
}
const nq = new THREE.Quaternion(), ID_Q = new THREE.Quaternion();
// photo reçue : on reprend l'état de l'hôte, on rejoue ses propres commandes jusqu'au présent, et l'écart s'efface en douceur
function netApply(buf) {
  if (!G.net || G.phase === 'end') return;
  const d = new DataView(buf); let o = 0;
  const u8 = () => d.getUint8(o++), i16 = () => { const v = d.getInt16(o); o += 2; return v; }, u32 = () => { const v = d.getUint32(o); o += 4; return v; }, f32 = () => { const v = d.getFloat32(o); o += 4; return v; };
  if (u8() !== 2) return;
  const tick = u32(), margin = i16(), phase = PHASES[u8()], start = u32(), flags = u8(), sa = u8(), sb = u8(), clock = f32(), n = u8();
  if (tick <= NET.lastSnap || n !== G.cars.length || !phase || buf.byteLength < o + n * (40 + 2 * CAR_TIMES.length) + 44 + PADS.length + modeBytes(n)) return;
  NET.lastSnap = tick; netSync(margin, tick);
  for (const c of G.cars) { c.seen.copy(c.p).add(c.off); c.seenQ.copy(c.qoff).multiply(c.q); c.wasDead = c.dead > 0; }
  NET.bSeen.copy(ball.p).add(NET.bOff);
  G.kick = !!(flags & 1); G.over = flags & 2 ? 'extra' : false; G.timed = !!(flags & 4); G.score[0] = sa; G.score[1] = sb; G.clock = clock; NET.phase = phase; NET.startTick = start;
  const vec = V => V.set(f32(), f32(), f32()), quat = Q => Q.set(i16() / 32767, i16() / 32767, i16() / 32767, i16() / 32767).normalize();
  for (const c of G.cars) {
    vec(c.p); quat(c.q); c.v.set(i16() / 256, i16() / 256, i16() / 256); c.w.set(i16() / 1000, i16() / 1000, i16() / 1000); c.boost = i16() / 100;
    const bits = i16(); CAR_BITS.forEach((k, m) => { c[k] = !!(bits & 1 << m); });
    for (const k of CAR_TIMES) c[k] = i16() / 1000;
    c.netIn = u32(); c.axes();
  }
  vec(ball.p); vec(ball.v); vec(ball.w); quat(ball.q);
  for (const p of PADS) p.t = u8() / 20;
  o = modeRead(d, o, G.cars);
  for (let t = tick + 1, end = Math.min(NET.tick, tick + 90); t <= end; t++) { const ph = netPhase(t); if (ph === 'play' || ph === 'goal') netWorld(t, ph === 'play', false); }
  for (const c of G.cars) {
    c.ev.length = 0; c.off.copy(c.seen).sub(c.p); c.qoff.copy(c.seenQ).multiply(nq.copy(c.q).invert());
    // les grands écarts (engagement, retour en jeu) se font d'un coup
    if (c.off.lengthSq() > 40 || c.wasDead !== c.dead > 0) { c.off.set(0, 0, 0); c.qoff.identity(); if (c === me && c.wasDead) camSnap = true; }
    c.mesh.visible = c.dead <= 0;
  }
  NET.bOff.copy(NET.bSeen).sub(ball.p); if (NET.bOff.lengthSq() > 60) NET.bOff.set(0, 0, 0);
}
function netSmooth(c, dt) { const k = Math.exp(-12 * dt); c.off.multiplyScalar(k); c.qoff.slerp(ID_Q, 1 - k); c.mesh.position.add(c.off); c.mesh.quaternion.premultiply(c.qoff); }
function netSmoothBall(dt) { NET.bOff.multiplyScalar(Math.exp(-12 * dt)); ballM.position.add(NET.bOff); }
// chez l'invité : silence de l'hôte et temps de réponse
function netWatch() {
  if (!isGuest() || G.phase === 'end') { NET.stalled = false; return; }
  const now = performance.now(), quiet = now - NET.heard;
  NET.stalled = quiet > 1500;
  if (quiet > 20000) return netCut('Plus de nouvelles de l’hôte.');
  if (now - NET.pingAt > 2000) { NET.pingAt = now; if (NET.conn?.open) NET.conn.send(['ping', now]); }
}

// ---------- messages rapides et ralenti ----------
function netChat(cat, dir) {
  if (NET.role === 'host') netEv(['chat', G.cars.indexOf(me), cat, dir]); else if (NET.conn?.open) NET.conn.send(['chat', cat, dir]);
}
function netRelayChat(p, cat, dir) {
  const k = G.net ? G.cars.findIndex(c => c.pid === p.id) : -1, now = performance.now();
  if (k < 0 || !Object.hasOwn(QUICK, cat) || !Object.hasOwn(QUICK[cat][1], dir)) return;
  p.said = p.said.filter(t => now - t < 4000); if (p.said.length >= 3) return; p.said.push(now);
  line('chat', [[1, G.cars[k].name + ' : '], [0, QUICK[cat][1][dir]]], 2600); netAll(['chat', k, cat, dir], p);
}
// passer le ralenti : tous les joueurs doivent le demander
function netVote() { if (NET.role === 'host') netCountVote(NET.id); else if (NET.conn?.open) NET.conn.send(['skip']); }
function netCountVote(id) {
  if (G.phase !== 'replay' || !G.net) return;
  if (id !== NET.id && !G.cars.some(c => c.pid === id)) return;
  NET.votes.add(id);
  const need = G.cars.filter(c => c.human || c.pid != null).length;
  NET.skips = [NET.votes.size, need]; netAll(['skips', NET.votes.size, need]);
  if (NET.votes.size >= need) afterGoal();
}

// ---------- écrans ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let roomDrawn = '';
function drawRoom() {
  const host = NET.role === 'host', R = host ? { players: NET.players, cfg: NET.cfg, playing: NET.playing, code: NET.code } : NET.room; if (!R) return;
  const size = +R.cfg.size, bots = R.cfg.bots === '1', level = LEVELS[R.cfg.level].name.toLowerCase(), solo = R.cfg.mode === 'ejection';
  $('roomCode').textContent = R.code;
  const listing = (cls, title, H, n) => {
    const box = el('div', 'team ' + cls); box.append(el('h3', '', title));
    for (const p of H) box.append(el('p', p.id === NET.id ? 'me' : '', p.name + (p.id === NET.id ? ' (toi)' : p.id === 0 ? ' (hôte)' : '')));
    for (let k = H.length; k < n; k++) box.append(el('p', 'free', bots ? `Bot ${level}` : 'Place libre'));
    return box;
  };
  $('teams').replaceChildren(...solo ? [listing('solo', 'Joueurs', R.players, 2 * size)] : [0, 1].map(t => listing('t' + t, TEAMS[t].name, R.players.filter(p => p.team === t), size)));
  const sig = host + JSON.stringify(R.cfg);
  if (sig !== roomDrawn) {
    roomDrawn = sig;
    if (host) $('roomOpts').innerHTML = seg('netMode', 'Jeu', MODES, false, R.cfg.mode, 'grid') + seg('netSize', solo ? 'Joueurs' : 'Format', solo ? { 1: '2', 2: '4', 3: '6', 4: '8' } : { 1: '1 v 1', 2: '2 v 2', 3: '3 v 3', 4: '4 v 4' }, false, R.cfg.size) + stadePics('netStade', R.cfg.stade) + (FORM_MODES.includes(R.cfg.mode) ? seg('netForme', 'Terrain', names(FORMES), false, R.cfg.forme, 'grid') : '') + seg('netBots', 'Places libres', [['1', 'Des bots'], ['0', 'Personne']], false, R.cfg.bots) + seg('netLevel', 'Niveau des bots', names(LEVELS), false, R.cfg.level) + (solo ? '' : seg('netVariant', 'Variante', variantList(R.cfg.mode), false, R.cfg.variant, 'grid')) + (solo ? seg('netRounds', 'Manches pour gagner', [['1', '1'], ['3', '3'], ['5', '5']], false, R.cfg.rounds) : seg('netTime', 'Durée', [['2', '2 min'], ['3', '3 min'], ['5', '5 min'], ['10', '10 min'], ['20', '20 min'], ['0', 'Sans fin']], false, R.cfg.time) + seg('netSeries', 'Série', SERIES, false, R.cfg.series || '1', 'grid'));
    else $('roomOpts').replaceChildren(el('p', '', `${STADE_CHOICES[R.cfg.stade]} · ${MODES[R.cfg.mode]}${FORM_MODES.includes(R.cfg.mode) && R.cfg.forme !== 'standard' ? ` · terrain ${FORMES[R.cfg.forme].name.toLowerCase()}` : ''}${solo || R.cfg.variant === 'classique' ? '' : ` · ${VARIANTS[R.cfg.variant]?.[0] || 'règles spéciales'}`} · ${solo ? `${2 * size} joueurs` : `${size} contre ${size}`} · ${bots ? `places libres tenues par des bots (${level})` : 'sans bots'} · ${solo ? `${R.cfg.rounds} manche(s) pour gagner` : R.cfg.time === '0' ? 'sans limite de temps' : R.cfg.time + ' minutes'}${!solo && R.cfg.series > 1 ? ` · série au meilleur de ${R.cfg.series}` : ''}`));
  }
  $('netStart').hidden = !host; $('netSwap').hidden = R.playing || solo;
  $('roomState').textContent = R.playing ? 'Match en cours : tu joueras dès qu’une place se libère.' : host ? 'Envoie le lien, puis reviens sur le jeu : le salon ne répond que quand le jeu est à l’écran.' : 'En attente du lancement par l’hôte…';
}
function netOpen(code) {
  $('netName').value = store.get('net', { name: '' }).name; $('netCode').value = code; netMsg(code ? `Invitation au salon ${code} : choisis ton pseudo, puis « Rejoindre ».` : ''); show('online');
}
async function netShare() {
  const url = `${location.href.split(/[?#]/)[0]}?salon=${NET.code}`;
  if (navigator.share) try { await navigator.share({ title: 'Scarabolide', text: 'Viens jouer à Scarabolide avec moi !', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); netMsg('Lien copié : envoie-le à tes amis.'); } catch { netMsg(url); }
}
// le premier appui d'un invité sert aussi à débloquer le son et le plein écran
function netGesture() { SND.start(); SND.on = SET.sound; stayAwake(true); goFullscreen(); }
function netFromURL() {
  const code = (new URLSearchParams(location.search).get('salon') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (code) netOpen(code);
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.to === 'online') netOpen('');
  if (b.dataset.to === 'home' && b.closest('#online')) netLeave();
  ({
    netCreate: () => { netGesture(); netHost(); }, netJoin: () => { netGesture(); netJoin($('netCode').value); }, netShare, netStart, netLeave: menu, toRoom: netBack,
    netSwap: () => { const L = NET.role === 'host' ? NET.players : NET.room?.players, p = L?.find(q => q.id === NET.id); if (!p) return; if (NET.role === 'host') netTeam(p, 1 - p.team); else if (NET.conn?.open) NET.conn.send(['team', 1 - p.team]); }
  })[b.id]?.();
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'netName') store.set('net', { name: cleanName(t.value) });
  else if (t.id === 'netCode') t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  else if (NET.role === 'host' && t.type === 'radio' && t.name.startsWith('net')) {
    const k = t.name.slice(3).toLowerCase(); NET.cfg[k] = t.value;
    if (k === 'variant') { Object.assign(SET, RULES, { goals: SET.goals }, VARIANTS[t.value][2]); store.set('set', SET); drawSetup(); }
    // le format ne descend pas sous le nombre de joueurs d'une équipe
    const most = Math.max(...[0, 1].map(s => NET.players.filter(p => p.team === s).length)); if (+NET.cfg.size < most) { NET.cfg.size = String(most); roomDrawn = ''; }
    netLobby();
  }
});
document.addEventListener('keydown', e => { if (e.code === 'Enter' && e.target.id === 'netCode') { netGesture(); netJoin(e.target.value); } });
// page fermée ou rechargée : on prévient les autres tout de suite
addEventListener('pagehide', e => { if (e.persisted) return; if (NET.role === 'host') netAll(['bye']); else if (NET.conn?.open) NET.conn.send(['bye']); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  NET.heard = performance.now(); if (NET.role === 'host' && NET.peer?.disconnected && !NET.peer.destroyed) NET.peer.reconnect();
});
