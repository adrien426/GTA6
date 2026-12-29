'use strict';
// Les packs d'entraînement : des tirs fixes, toujours les mêmes, pour les travailler jusqu'à les réussir.
// Un tir : départ du ballon (x, y, z), point visé (x, y, z), durée du trajet en secondes, place de la voiture (x, z).
// Hauteur 0 : posé au sol (et s'il part et arrive à 0, il roule). Durée 0 : ballon immobile. On attaque vers z = 160.
const PACK_LEVELS = ['Facile', 'Normal', 'Expert'];
const PACKS = {
  attaquant: { name: 'Attaquant', note: 'Face au but, puis centres, rebonds et ballons rapides', levels: [
    [[0, 0, 100, 0, 0, 100, 0, 0, 40], [28, 0, 108, 28, 0, 108, 0, 48, 66], [-40, 0, 100, 5, 0, 108, 3, 0, 40],
      [0, 0, 130, 8, 0, 90, 3, -4, 40], [-15, 0, 60, -18, 0, 100, 3, -12, 20], [-45, 0, 125, -45, 0, 125, 0, -80, 96]],
    [[-70, 8, 110, 20, 0, 122, 2.2, 10, 40], [70, 0, 95, -30, 0, 108, 2, 10, 35], [10, 30, 105, 5, 0, 118, 1.6, 0, 45],
      [0, 6, 150, -8, 0, 70, 2, 5, 20], [-20, 0, -10, 0, 0, 85, 2.5, -30, 5], [80, 0, 80, -15, 14, 120, 2.2, 20, 30]],
    [[-100, 15, 140, 5, 14, 126, 2, 30, 55], [25, 25, 100, 5, 32, 160, 1.2, 0, 60], [-118, 30, 60, -10, 8, 125, 2, 10, 50],
      [80, 0, 110, -80, 0, 110, 2, 0, 50], [0, 35, 60, 12, 0, 115, 1.8, -10, 20], [30, 0, 80, 80, 0, 145, 2, 10, 30]]] },
  gardien: { name: 'Gardien', note: 'Des tirs de plus en plus vifs sur ta cage', defend: true, levels: [
    [[0, 0, -80, 0, 0, -178, 2.6, 0, -146], [-40, 0, -90, 17, 0, -176, 2.5, 0, -146], [42, 0, -100, -21, 0, -176, 2.3, 0, -146],
      [0, 0, -70, 4, 9, -162, 2.6, -6, -148], [-62, 0, -118, 26, 0, -176, 2.2, 4, -148], [24, 0, -50, -12, 6, -162, 3, 0, -145]],
    [[0, 0, -45, 22, 6, -162, 2, -8, -146], [-75, 0, -75, -22, 0, -162, 2, 6, -146], [32, 0, -60, -20, 15, -162, 2.2, 6, -146],
      [80, 12, -100, -15, 9, -162, 2, -4, -148], [0, 26, -55, 16, 10, -162, 2.3, -8, -146], [-30, 18, -70, 6, 3, -162, 1.8, 10, -146]],
    [[12, 0, -50, -22, 13, -162, 1.7, 0, -145], [-50, 5, -80, 22, 14, -162, 1.5, -6, -148], [70, 20, -60, -22, 5, -162, 1.6, 4, -145],
      [0, 40, -40, 20, 16, -162, 1.9, -14, -148], [-90, 0, -110, 22, 3, -162, 1.5, -16, -146], [-20, 0, -70, -22, 9, -162, 1.9, 22, -130]]] },
  aerien: { name: 'Aérien', note: 'Ballons en l’air : saute, penche le nez en arrière, dose le boost', levels: [
    [[0, 0, 75, 0, 3, 135, 3, 0, 15], [-35, 0, 95, 20, 3, 120, 3, -5, 35], [30, 10, 70, 0, 0, 135, 2.6, 25, 20],
      [0, 20, 130, -10, 0, 90, 2.4, 0, 45], [45, 0, 125, -25, 3, 125, 3.2, 10, 55], [-15, 0, 50, -10, 3, 140, 3.4, -20, 0]],
    [[0, 0, 60, 0, 3, 150, 3.6, 0, 0], [-80, 10, 100, 20, 15, 135, 2.8, 0, 40], [60, 0, 60, -10, 20, 130, 3, 20, 10],
      [0, 30, 150, 10, 30, 90, 2.2, -5, 30], [-40, 0, 120, 40, 3, 120, 3.6, 0, 40], [25, 0, 20, -20, 25, 130, 3.2, 20, -15]],
    [[0, 0, 30, 0, 30, 158, 2.8, 0, -15], [-90, 0, 90, 0, 35, 140, 2.6, -10, 30], [100, 25, 40, -5, 26, 125, 2.4, 20, 0],
      [-104, 0, 132, 10, 28, 150, 2.6, 0, 50], [0, 0, 80, 20, 3, 80, 4.2, -10, 30], [50, 40, 100, -30, 20, 140, 2.4, 20, 20]]] }
};

// la vitesse qui mène le ballon au point visé dans le temps donné, gravité et freinage de l'air comptés ; la voiture le regarde
function packShot([x, y, z, tx, ty, tz, T, cx, cz], defend) {
  const r = BASE.ballR, a = y || r, b = ty || r, k = T ? 1 / (1 - BASE.drag * T / 2) : 0;
  const v = T ? [(tx - x) / T * k, y || ty ? (b - a) / T * k + BASE.g * T / 2 : 0, (tz - z) / T * k] : [0, 0, 0];
  return { p: [x, a, z], v, c: [cx, cz, Math.atan2(x - cx, z - cz)], d: +!!defend };
}
const packShots = (key, level) => PACKS[key].levels[level].map(s => packShot(s, PACKS[key].defend));
const packName = (key, level) => `${PACKS[key].name} · ${PACK_LEVELS[level]}`;
// le meilleur score de chaque pack : les tirs réussis du premier coup
const packBest = () => store.get('packs', {});
function packRecord(id, n) { const best = packBest(); if (!(best[id] >= n)) { best[id] = n; store.set('packs', best); } return best[id]; }
function drawPacks() {
  const best = packBest();
  $('packs').replaceChildren(...Object.entries(PACKS).map(([key, P]) => {
    const row = el('div', 'pack'), head = el('p'); head.append(el('b', '', P.name), el('small', '', P.note));
    row.append(head, ...PACK_LEVELS.map((name, l) => { const n = best[`${key}:${l}`], btn = el('button', '', name); btn.dataset.pack = `${key}:${l}`; btn.append(el('small', '', n == null ? `${P.levels[l].length} tirs` : `record ${n}/${P.levels[l].length}`)); return btn; }));
    return row;
  }));
}
// ce que le bouton d'un pack lance
function packLaunch(id) { const [key, l] = id.split(':'); return { drill: 'atelier', pack: packShots(key, +l), packName: packName(key, +l), packId: id }; }
