'use strict';
// Coupe de la Ruche : huit équipes, quarts, demies et finale contre des bots. Le tableau est gardé sur l'appareil,
// on peut donc quitter entre deux matchs et reprendre plus tard.

const CUP_TEAMS = {
  bourdons: { name: 'Bourdons bleus', short: 'BOURDONS', mmr: 380, players: ['Bombus', 'Velours', 'Butin'], look: { accent: 'bleu', livery: 'abeille', topper: 'antennes' } },
  cigales: { name: 'Cigales du Midi', short: 'CIGALES', mmr: 480, players: ['Tymbale', 'Garrigue', 'Pinède'], look: { accent: 'menthe', livery: 'uni', trail: 'pre' } },
  coccinelles: { name: 'Coccinelles', short: 'COCCINELLES', mmr: 580, players: ['Rosalie', 'Sept-Points', 'Puceron'], look: { accent: 'noir', livery: 'coccinelle', topper: 'marguerite' } },
  lucioles: { name: 'Lucioles de minuit', short: 'LUCIOLES', mmr: 690, players: ['Lanterne', 'Braise', 'Étincelle'], look: { accent: 'violet', livery: 'etoiles', trail: 'comete' } },
  mantes: { name: 'Mantes vertes', short: 'MANTES', mmr: 800, players: ['Faucille', 'Guetteuse', 'Brindille'], look: { accent: 'menthe', livery: 'griffes', topper: 'fanion', boom: 'pollen' } },
  frelons: { name: 'Frelons noirs', short: 'FRELONS', mmr: 940, players: ['Dard', 'Guêpier', 'Fureur'], look: { accent: 'noir', livery: 'bandes', finish: 'mat', trail: 'miel', boom: 'essaim' } },
  scarabees: { name: 'Scarabées d’or', short: 'SCARABÉES', mmr: 1100, players: ['Khépri', 'Aurum', 'Zénith'], look: { accent: 'ivoire', livery: 'elytres', topper: 'couronne', trail: 'prisme', boom: 'artifice' } }
};
const CUP_ROUNDS = ['Quart de finale', 'Demi-finale', 'Finale'], CUP_PRIZE = [150, 250, 600];
const CUP_LEVELS = { facile: { name: 'Facile', mmr: -280 }, normal: { name: 'Normal', mmr: 0 }, expert: { name: 'Expert', mmr: 320 }, champion: { name: 'Champion', mmr: 640 } };
const cupName = id => id === 'moi' ? 'Toi' : CUP_TEAMS[id].name;

// le tableau en cours ou terminé, s'il est lisible
function cupLoad() {
  const c = store.get('coupe', {});
  const ok = Array.isArray(c.seed) && c.seed.length === 8 && c.seed.includes('moi') && c.seed.every(id => id === 'moi' || Object.hasOwn(CUP_TEAMS, id)) && Array.isArray(c.res) && c.mode in MODES && c.level in CUP_LEVELS;
  return ok ? c : null;
}
function cupNew(mode, size, level) {
  // tirage dirigé : un petit club en quart, un moyen en demie, et les deux favoris de l'autre côté du tableau
  const mix = L => { for (let k = L.length - 1; k > 0; k--) { const j = Math.random() * (k + 1) | 0; [L[k], L[j]] = [L[j], L[k]]; } return L; };
  const [small, other] = mix(['bourdons', 'cigales']), [a, b, x, y] = mix([other, 'coccinelles', 'lucioles', 'mantes']), [s1, s2] = mix(['frelons', 'scarabees']);
  const ids = ['moi', small, a, b, s1, x, s2, y];
  const c = { mode: mode in MODES && mode !== 'ejection' ? mode : 'foot', size: clamp(size | 0, 1, 3), level: level in CUP_LEVELS ? level : 'normal', seed: ids, res: [], round: 0 };
  store.set('coupe', c); return c;
}
// les affiches de chaque tour connu : [équipe, équipe] ; une place reste vide tant que le match d'avant n'est pas joué
function cupRounds(c) {
  const rounds = []; let ids = c.seed;
  for (let r = 0; r < 3; r++) {
    const pairs = []; for (let i = 0; i < ids.length; i += 2) pairs.push([ids[i], ids[i + 1]]);
    rounds.push(pairs);
    ids = pairs.map((p, i) => { const s = c.res[r]?.[i]; return s ? p[s[0] > s[1] ? 0 : 1] : null; });
  }
  return rounds;
}
const cupChampion = c => { const s = c.res[2]?.[0]; return s ? cupRounds(c)[2][0][s[0] > s[1] ? 0 : 1] : null; };
const cupOpponent = c => { const p = cupRounds(c)[c.round].find(q => q.includes('moi')); return p[p[0] === 'moi' ? 1 : 0]; };
// un match entre deux équipes de bots : la mieux classée gagne plus souvent
function cupSim([a, b]) {
  const win = Math.random() < 1 / (1 + 10 ** ((CUP_TEAMS[b].mmr - CUP_TEAMS[a].mmr) / 320)), w = 2 + (Math.random() * 4 | 0), l = Math.random() * w | 0;
  return win ? [w, l] : [l, w];
}
// note le score du joueur, joue les autres affiches du tour, dit où l'on en est et quelle prime d'expérience revient
function cupRecord(mine, theirs) {
  const c = cupLoad(); if (!c || c.out || cupChampion(c)) return { text: '', prize: 0 };
  const r = c.round, pairs = cupRounds(c)[r], opp = cupOpponent(c);
  c.res[r] = pairs.map(p => p.includes('moi') ? (p[0] === 'moi' ? [mine, theirs] : [theirs, mine]) : cupSim(p));
  let text, prize = 0;
  if (mine > theirs) {
    if (r < 2) { c.round = r + 1; text = `${CUP_ROUNDS[r]} gagné${r ? 'e' : ''} ! Prochain match : ${CUP_ROUNDS[r + 1].toLowerCase()} contre ${cupName(cupOpponent(c))}.`; }
    else { PROF.cups = (PROF.cups | 0) + 1; text = 'Tu remportes la Coupe de la Ruche !'; }
    prize = CUP_PRIZE[r];
  } else {
    c.out = true;
    for (let k = r + 1; k < 3; k++) c.res[k] = cupRounds(c)[k].map(cupSim); // les autres finissent sans toi
    text = `Élimination en ${CUP_ROUNDS[r].toLowerCase()} par les ${cupName(opp)}. Coupe remportée par les ${cupName(cupChampion(c))}.`;
  }
  store.set('coupe', c); return { text, prize };
}

// ---------- écran ----------
const cupPick = key => document.querySelector(`input[name=${key}]:checked`)?.value;
function cupBracket(c) {
  const rounds = cupRounds(c);
  const line = (id, s, win) => `<p class="${id === 'moi' ? 'me' : ''}${win ? ' win' : ''}"><span>${id ? cupName(id) : '…'}</span><b>${s ?? ''}</b></p>`;
  const match = (p, s) => `<div class="m">${line(p[0], s?.[0], s && s[0] > s[1])}${line(p[1], s?.[1], s && s[1] > s[0])}</div>`;
  return `<div class="bracket">${rounds.map((pairs, r) => `<div><h4>${['Quarts', 'Demies', 'Finale'][r]}</h4>${pairs.map((p, i) => match(p, c.res[r]?.[i])).join('')}</div>`).join('')}</div>`;
}
function drawCup() {
  const c = cupLoad(), done = c && (c.out || cupChampion(c)), body = $('cupBody'), cups = PROF.cups | 0;
  const won = cups ? `<p class="note">Coupes remportées : ${cups}.</p>` : '';
  if (!c) {
    body.innerHTML = '<p class="note">Huit équipes, trois matchs de trois minutes à gagner. Les adversaires sont de plus en plus forts.</p>'
      + seg('cupMode', 'Jeu', Object.fromEntries(Object.entries(MODES).filter(([k]) => k !== 'ejection')), false, 'foot', 'grid') + seg('cupSize', 'Format', { 1: '1 v 1', 2: '2 v 2', 3: '3 v 3' }, false, '2')
      + seg('cupLevel', 'Niveau', Object.fromEntries(Object.entries(CUP_LEVELS).map(([k, v]) => [k, v.name])), false, 'normal') + won;
  } else {
    const champ = cupChampion(c), next = done ? (champ === 'moi' ? ' Tu as gagné la coupe !' : ` Vainqueur : ${cupName(champ)}.`) : ` Prochain adversaire : les ${cupName(cupOpponent(c))}.`;
    body.innerHTML = `<p class="note">${MODES[c.mode]}, ${c.size} contre ${c.size}, niveau ${CUP_LEVELS[c.level].name.toLowerCase()}.${next}</p>` + cupBracket(c) + won;
  }
  const go = $('cupGo'), quit = $('cupQuit');
  go.dataset.cup = !c ? 'start' : done ? 'new' : 'play';
  go.textContent = !c ? 'Commencer la coupe' : done ? 'Nouvelle coupe' : `Jouer ${['le quart de finale', 'la demi-finale', 'la finale'][c.round]}`;
  quit.hidden = !c || done;
}
function cupAction(what) {
  if (what === 'start') cupNew(cupPick('cupMode'), +cupPick('cupSize'), cupPick('cupLevel'));
  else if (what === 'new') store.set('coupe', {});
  else if (what === 'quit') {
    if (!cupAction.sure) { cupAction.sure = true; $('cupQuit').textContent = 'Confirmer l’abandon'; return setTimeout(() => { cupAction.sure = false; $('cupQuit').textContent = 'Abandonner'; }, 3000); }
    cupAction.sure = false; $('cupQuit').textContent = 'Abandonner'; store.set('coupe', {});
  } else if (what === 'play') {
    const c = cupLoad(); if (!c) return drawCup();
    // les bots de la coupe suivent le niveau de leur équipe, décalé par le niveau choisi
    return launch({ cup: true, bots: botLevel(clamp(CUP_TEAMS[cupOpponent(c)].mmr + CUP_LEVELS[c.level].mmr, 150, c.level === 'champion' ? 1700 : 1250)) });
  }
  drawCup();
}
