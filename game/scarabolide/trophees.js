'use strict';
// Trophées, comme sur une console : bronze, argent, or, et un platine quand tout le reste est gagné. Gardés sur cet appareil.
const TROPHY_TIERS = { bronze: ['Bronze', '#c98a52'], argent: ['Argent', '#cfd8e3'], or: ['Or', '#ffc531'], platine: ['Platine', '#a6ecff'] };
const TROPHIES = {
  envol: ['bronze', 'Premier envol', 'Gagner un match'],
  piqure: ['bronze', 'Première piqûre', 'Marquer un but'],
  carapace: ['bronze', 'Carapace solide', 'Réussir un arrêt'],
  butinage: ['bronze', 'Butinage à deux', 'Faire une passe décisive'],
  dard: ['bronze', 'Coup de dard', 'Démolir un adversaire'],
  ailes: ['bronze', 'Ailes déployées', 'Marquer un but aérien'],
  longue: ['bronze', 'Longue portée', 'Marquer depuis l’autre bout du terrain'],
  vrille: ['bronze', 'En vrille', 'Marquer d’une pirouette'],
  jongle: ['bronze', 'Jongleur', 'Toucher le ballon trois fois de suite en l’air'],
  vrombir: ['bronze', 'Vrombissement', 'Atteindre la vitesse supersonique'],
  reine: ['bronze', 'Reine du match', 'Être désigné meilleur joueur'],
  larve: ['bronze', 'Larve appliquée', 'Finir le tutoriel'],
  triple: ['argent', 'Triple piqûre', 'Marquer trois buts dans un match'],
  gardien: ['argent', 'Gardien de la ruche', 'Réussir trois arrêts dans un match'],
  meneur: ['argent', 'Chef d’essaim', 'Faire trois passes décisives dans un match'],
  extermination: ['argent', 'Extermination', 'Démolir sept adversaires dans un match'],
  souffle: ['argent', 'Dernier souffle', 'Gagner en prolongation'],
  cage: ['argent', 'Cage close', 'Gagner sans encaisser'],
  serie: ['argent', 'Série gagnée', 'Remporter une série au meilleur de 3, 5 ou 7'],
  champion: ['argent', 'Dompteur de champions', 'Battre des bots de niveau Champion'],
  voltige: ['argent', 'Voltigeur', 'Finir le parcours de voltige'],
  conduite: ['argent', 'Slalom bouclé', 'Finir le parcours de conduite'],
  sansfaute: ['argent', 'Sans faute', 'Réussir tous les tirs d’un exercice ou d’un pack'],
  dons: ['argent', 'Treize dons', 'Se servir des treize pouvoirs'],
  touche: ['argent', 'Touche-à-tout', 'Gagner à six jeux différents'],
  coupe: ['or', 'Coupe de la Ruche', 'Remporter la Coupe'],
  saison: ['or', 'Reine de la saison', 'Remporter le championnat'],
  rangor: ['or', 'Rayon d’or', 'Atteindre le rang Or en classé'],
  diamant: ['or', 'Éclat de diamant', 'Atteindre le rang Diamant en classé'],
  colonie: ['or', 'Colonie prospère', 'Gagner 50 matchs'],
  cent: ['or', 'Cent piqûres', 'Marquer 100 buts'],
  legende: ['platine', 'Légende vivante', 'Obtenir tous les autres trophées']
};
// une alvéole avec une coupe dedans, à la couleur du métal
const trophyIcon = tier => `<svg class="cup" viewBox="0 0 24 24" aria-hidden="true" style="--t:${TROPHY_TIERS[tier][1]}"><path d="M12 1 21.5 6.5v11L12 23 2.5 17.500v-11Z"/><path class="in" d="M8 7h8v3a4 4 0 0 1-3 3.9V16h2v2H9v-2h2v-2.100A4 4 0 0 1 8 10ZM6.500 8H8v3a2.500 2.500 0 0 1-1.500-2ZM17.500 8H16v3a2.500 2.500 0 0 0 1.500-2Z"/></svg>`;
const TROPHY = (() => {
  let data = null; const queue = []; let showing = false;
  const load = () => data || (data = (d => ({ got: d.got && typeof d.got === 'object' && !Array.isArray(d.got) ? d.got : {}, pw: Array.isArray(d.pw) ? d.pw : [], modes: Array.isArray(d.modes) ? d.modes : [] }))(store.get('trophees', {})));
  const save = () => store.set('trophees', data);
  const count = () => Object.keys(TROPHIES).filter(k => load().got[k]).length;
  function chime() { if (!SND.ctx) return; [0, 4, 7, 12].forEach((n, k) => SND.tone(784 * 2 ** (n / 12), 0.22, 'triangle', 0.13, undefined, k * 0.09)); }
  // les annonces passent une par une
  function next() {
    if (showing || !queue.length) return;
    showing = true; const [tier, name] = TROPHIES[queue.shift()], box = $('trophy');
    box.innerHTML = `${trophyIcon(tier)}<span><small>Trophée ${TROPHY_TIERS[tier][0].toLowerCase()}</small><b>${name}</b></span>`; box.style.setProperty('--t', TROPHY_TIERS[tier][1]); box.hidden = false; chime();
    setTimeout(() => { box.hidden = true; showing = false; setTimeout(next, 200); }, 3400);
  }
  // `quiet` : repris des records déjà faits, sans fanfare
  function unlock(id, quiet) {
    const d = load(); if (!TROPHIES[id] || d.got[id]) return false;
    d.got[id] = Date.now(); save(); if (!quiet) { queue.push(id); next(); }
    if (id !== 'legende' && Object.keys(TROPHIES).every(k => k === 'legende' || d.got[k])) unlock('legende', quiet);
    return true;
  }
  return {
    unlock, count, has: id => !!load().got[id],
    // une figure annoncée pendant le jeu (pour le joueur de cet appareil)
    feat(label) {
      if (label.endsWith(' aérien')) unlock('ailes');
      else if (label.endsWith(' de loin')) unlock('longue');
      else if (label.endsWith(' en retourné')) unlock('vrille');
      else if (label === 'Jonglage') unlock('jongle');
    },
    power(id, total) { const d = load(); if (!d.pw.includes(id)) { d.pw.push(id); save(); } if (d.pw.length >= total) unlock('dons'); },
    // la fin d'un match qui compte au palmarès
    match({ win, mvp, st, conceded, extra, series, champion, mode }) {
      if (st.but >= 1) unlock('piqure'); if (st.arret >= 1) unlock('carapace'); if (st.passe >= 1) unlock('butinage'); if (st.demo >= 1) unlock('dard'); if (st.aerien >= 1) unlock('ailes');
      if (st.but >= 3) unlock('triple'); if (st.arret >= 3) unlock('gardien'); if (st.passe >= 3) unlock('meneur'); if (st.demo >= 7) unlock('extermination');
      if (mvp) unlock('reine');
      if (!win) return;
      unlock('envol'); if (extra) unlock('souffle'); if (conceded === 0) unlock('cage'); if (series) unlock('serie'); if (champion) unlock('champion');
      const d = load(); if (!d.modes.includes(mode)) { d.modes.push(mode); save(); } if (d.modes.length >= 6) unlock('touche');
    },
    // le rang atteint en classé (après les placements) : Or à 400 points, Diamant à 800
    rank(mmr) { if (mmr >= 400) unlock('rangor'); if (mmr >= 800) unlock('diamant'); },
    // ce que les records déjà gardés prouvent (parties jouées avant les trophées)
    sync(p, hint, loud) {
      const q = (ok, id) => ok && unlock(id, !loud);
      q(p.but >= 1, 'piqure'); q(p.arret >= 1, 'carapace'); q(p.passe >= 1, 'butinage'); q(p.demo >= 1, 'dard'); q(p.w >= 1, 'envol'); q(p.w >= 50, 'colonie'); q(p.but >= 100, 'cent');
      q(p.cups >= 1, 'coupe'); q(p.leagues >= 1, 'saison'); q(p.rings > 0, 'voltige'); q(p.slalom > 0, 'conduite'); q(hint?.tuto, 'larve');
    },
    // la liste du profil : gagnés d'abord dans chaque métal
    html() {
      const d = load(), day = t => new Date(t).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
      const items = Object.entries(TROPHIES).map(([id, [tier, name, desc]]) => `<p class="${d.got[id] ? 'got' : ''}">${trophyIcon(tier)}<span><b>${name}</b><small>${desc}</small></span><time>${d.got[id] ? day(d.got[id]) : ''}</time></p>`).join('');
      return `<h3>Trophées · ${count()} sur ${Object.keys(TROPHIES).length}</h3><div class="trophies">${items}</div>`;
    }
  };
})();
