'use strict';
// Championnat de la Ruche : les huit équipes se rencontrent toutes une fois (sept journées), puis les quatre premières
// jouent les phases finales : 1er contre 4e, 2e contre 3e, et la finale. Matchs de 3 minutes contre des bots ; le
// calendrier reste sur l'appareil, on peut quitter entre deux matchs.

const LEAGUE_DAYS = 7, LEAGUE_PRIZE = { ligue: 60, demi: 200, finale: 700 };
const LEAGUE_STAGES = { demi: 'Demi-finale', finale: 'Finale' };
// les résultats des autres équipes viennent de cupSim : la mieux classée gagne plus souvent
const leagueWinner = m => m.p[m.s[0] > m.s[1] ? 0 : 1];

// méthode du cercle : une équipe reste en place, les autres tournent ; chacune rencontre toutes les autres une fois
function leagueSchedule(ids) {
  const rest = ids.slice(1), days = [];
  for (let d = 0; d < LEAGUE_DAYS; d++) {
    const row = [ids[0], ...rest];
    days.push([0, 1, 2, 3].map(i => [row[i], row[7 - i]]));
    rest.unshift(rest.pop());
  }
  return days;
}
const scoreOk = s => Array.isArray(s) && s.length === 2 && s.every(Number.isFinite);
function leagueLoad() {
  const c = store.get('championnat', {}), team = id => id === 'moi' || Object.hasOwn(CUP_TEAMS, id), game = m => m && Array.isArray(m.p) && m.p.length === 2 && m.p.every(team) && (m.s === null || scoreOk(m.s));
  const ok = Array.isArray(c.teams) && c.teams.length === 8 && new Set(c.teams).size === 8 && c.teams.includes('moi') && c.teams.every(team) && c.mode in MODES && c.level in CUP_LEVELS
    && Array.isArray(c.res) && c.res.length <= LEAGUE_DAYS && c.res.every(d => Array.isArray(d) && d.length === 4 && d.every(scoreOk)) && (!c.semi || Array.isArray(c.semi) && c.semi.length === 2 && c.semi.every(game)) && (!c.final || game(c.final))
    && (c.res.length < LEAGUE_DAYS || !!c.semi);
  return ok ? c : null;
}
function leagueNew(mode, size, level) {
  // ta place dans le calendrier est tirée au sort
  const ids = ['moi', ...Object.keys(CUP_TEAMS)];
  for (let k = ids.length - 1; k > 0; k--) { const j = Math.random() * (k + 1) | 0; [ids[k], ids[j]] = [ids[j], ids[k]]; }
  const c = { mode: mode in MODES && mode !== 'ejection' ? mode : 'foot', size: clamp(size | 0, 1, 3), level: level in CUP_LEVELS ? level : 'normal', teams: ids, res: [], semi: null, final: null };
  store.set('championnat', c); return c;
}
// le classement : 3 points par victoire, puis la différence de buts, puis les buts marqués
function leagueTable(c) {
  const T = Object.fromEntries(c.teams.map(id => [id, { id, j: 0, g: 0, p: 0, bp: 0, bc: 0, pts: 0 }])), days = leagueSchedule(c.teams);
  c.res.forEach((day, d) => day.forEach(([sa, sb], i) => {
    const [a, b] = days[d][i];
    for (const [id, f, against] of [[a, sa, sb], [b, sb, sa]]) { const t = T[id]; t.j++; t.bp += f; t.bc += against; if (f > against) { t.g++; t.pts += 3; } else t.p++; }
  }));
  const mmr = id => id === 'moi' ? 9999 : CUP_TEAMS[id].mmr;
  return Object.values(T).sort((x, y) => y.pts - x.pts || (y.bp - y.bc) - (x.bp - x.bc) || y.bp - x.bp || mmr(y.id) - mmr(x.id));
}
const leagueChampion = c => c.final?.s ? leagueWinner(c.final) : null;
// le prochain match à jouer : la journée, la demi-finale ou la finale ; rien quand c'est fini pour toi
function leagueNext(c) {
  if (c.res.length < LEAGUE_DAYS) {
    const pair = leagueSchedule(c.teams)[c.res.length].find(p => p.includes('moi'));
    return { stage: 'ligue', day: c.res.length, opp: pair[pair[0] === 'moi' ? 1 : 0], label: `Journée ${c.res.length + 1}` };
  }
  for (const [stage, list] of [['demi', c.semi || []], ['finale', c.final ? [c.final] : []]]) {
    const m = list.find(m => !m.s && m.p.includes('moi'));
    if (m) return { stage, opp: m.p[m.p[0] === 'moi' ? 1 : 0], label: LEAGUE_STAGES[stage] };
  }
  return null;
}
// après la dernière journée : les quatre premières jouent les demies ; sans toi, tout se joue d'un coup
function leaguePlayoffs(c) {
  if (c.res.length < LEAGUE_DAYS || c.semi) return;
  const t = leagueTable(c).map(r => r.id);
  c.semi = [{ p: [t[0], t[3]], s: null }, { p: [t[1], t[2]], s: null }];
  if (!t.slice(0, 4).includes('moi')) { for (const m of c.semi) m.s = cupSim(m.p); c.final = { p: c.semi.map(leagueWinner), s: null }; c.final.s = cupSim(c.final.p); }
}
// note ton score, joue les autres affiches, dit où l'on en est et quelle prime d'expérience revient
function leagueRecord(mine, theirs) {
  const c = leagueLoad(), next = c && leagueNext(c); if (!next) return { text: '', prize: 0 };
  const oriented = p => p[0] === 'moi' ? [mine, theirs] : [theirs, mine], win = mine > theirs;
  let text = '', prize = win ? LEAGUE_PRIZE[next.stage] : 0;
  if (next.stage === 'ligue') {
    c.res.push(leagueSchedule(c.teams)[next.day].map(p => p.includes('moi') ? oriented(p) : cupSim(p)));
    const rank = leagueTable(c).findIndex(r => r.id === 'moi') + 1, place = `${rank}${rank === 1 ? 're' : 'e'}`;
    if (c.res.length < LEAGUE_DAYS) text = `Journée ${next.day + 1} : ${win ? 'victoire' : 'défaite'}. Ton équipe est ${place} du classement.`;
    else { leaguePlayoffs(c); text = rank <= 4 ? `Saison régulière finie à la ${place} place : direction la demi-finale !` : `Saison régulière finie à la ${place} place. Les ${leagueName(leagueChampion(c))} remportent le championnat.`; }
  } else if (next.stage === 'demi') {
    for (const m of c.semi) m.s = m.p.includes('moi') ? oriented(m.p) : cupSim(m.p);
    c.final = { p: c.semi.map(leagueWinner), s: null };
    if (win) text = `Demi-finale gagnée ! En finale, les ${leagueName(c.final.p.find(id => id !== 'moi'))}.`;
    else { c.final.s = cupSim(c.final.p); text = `Éliminés en demi-finale. Les ${leagueName(leagueChampion(c))} remportent le championnat.`; }
  } else {
    c.final.s = oriented(c.final.p);
    if (win) { PROF.leagues = (PROF.leagues | 0) + 1; TROPHY.unlock('saison'); text = 'Ton équipe remporte le Championnat de la Ruche !'; }
    else text = `Finale perdue : les ${leagueName(leagueChampion(c))} sont champions.`;
  }
  store.set('championnat', c); return { text, prize };
}
const leagueName = id => id === 'moi' ? 'Ton équipe' : CUP_TEAMS[id].name;

// ---------- écran ----------
function drawLeague() {
  const c = leagueLoad(), body = $('leagueBody'), titles = PROF.leagues | 0, won = titles ? `<p class="note">Championnats gagnés : ${titles}.</p>` : '';
  const go = $('leagueGo'), quit = $('leagueQuit');
  if (!c) {
    body.innerHTML = '<p class="note">Huit équipes. Sept journées, puis les quatre premières en phases finales. Matchs de trois minutes.</p>'
      + seg('leagueMode', 'Jeu', Object.fromEntries(Object.entries(MODES).filter(([k]) => k !== 'ejection')), false, 'foot', 'grid') + seg('leagueSize', 'Format', { 1: '1 v 1', 2: '2 v 2', 3: '3 v 3' }, false, '2')
      + seg('leagueLevel', 'Niveau', Object.fromEntries(Object.entries(CUP_LEVELS).map(([k, v]) => [k, v.name])), false, 'normal') + won;
    go.dataset.league = 'start'; go.textContent = 'Commencer le championnat'; quit.hidden = true; return;
  }
  const next = leagueNext(c), champ = leagueChampion(c), table = leagueTable(c);
  const status = next ? `${next.label}${next.stage === 'ligue' ? ` sur ${LEAGUE_DAYS}` : ''} : contre les ${leagueName(next.opp)}.` : champ === 'moi' ? 'Tu es champion !' : `Champion : ${leagueName(champ)}.`;
  const rows = table.map((r, i) => `<tr class="${r.id === 'moi' ? 'me' : ''}${i < 4 ? ' top' : ''}"><td>${i + 1}</td><td>${leagueName(r.id)}</td><td>${r.j}</td><td>${r.g}</td><td>${r.p}</td><td>${r.bp - r.bc > 0 ? '+' : ''}${r.bp - r.bc}</td><td><b>${r.pts}</b></td></tr>`).join('');
  const line = (a, b, s) => `<p class="${a === 'moi' || b === 'moi' ? 'me' : ''}"><span>${leagueName(a)}</span><b>${s ? `${s[0]} – ${s[1]}` : '·'}</b><span>${leagueName(b)}</span></p>`;
  const playoffs = c.semi ? `<h3>Phases finales</h3><div class="games">${c.semi.map(m => line(m.p[0], m.p[1], m.s)).join('')}${c.final ? `<h4>Finale</h4>${line(c.final.p[0], c.final.p[1], c.final.s)}` : ''}</div>` : '';
  const d = c.res.length - 1, last = d >= 0 ? `<h3>Journée ${d + 1}</h3><div class="games">${leagueSchedule(c.teams)[d].map((p, i) => line(p[0], p[1], c.res[d][i])).join('')}</div>` : '';
  body.innerHTML = `<p class="note">${MODES[c.mode]}, ${c.size} contre ${c.size}, niveau ${CUP_LEVELS[c.level].name.toLowerCase()}. ${status}</p>${playoffs}`
    + `<table class="league"><thead><tr><th>#</th><th>Équipe</th><th title="Matchs joués">J</th><th title="Victoires">V</th><th title="Défaites">D</th><th title="Différence de buts">+/−</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table>${c.semi ? '' : last}${won}`;
  go.dataset.league = next ? 'play' : 'new'; go.textContent = next ? next.stage === 'ligue' ? `Jouer la journée ${next.day + 1}` : `Jouer la ${next.label.toLowerCase()}` : 'Nouveau championnat';
  quit.hidden = !next;
}
function leagueAction(what) {
  if (what === 'start') leagueNew(cupPick('leagueMode'), +cupPick('leagueSize'), cupPick('leagueLevel'));
  else if (what === 'new') store.set('championnat', {});
  else if (what === 'quit') {
    if (!leagueAction.sure) { leagueAction.sure = true; $('leagueQuit').textContent = 'Confirmer l’abandon'; return setTimeout(() => { leagueAction.sure = false; $('leagueQuit').textContent = 'Abandonner'; }, 3000); }
    leagueAction.sure = false; $('leagueQuit').textContent = 'Abandonner'; store.set('championnat', {});
  } else if (what === 'play') {
    const c = leagueLoad(), next = c && leagueNext(c); if (!next) return drawLeague();
    return launch({ cup: 'league', bots: botLevel(clamp(CUP_TEAMS[next.opp].mmr + CUP_LEVELS[c.level].mmr, 150, c.level === 'champion' ? 1700 : 1250)) });
  }
  drawLeague();
}
