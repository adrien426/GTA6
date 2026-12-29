'use strict';
// L'atelier : en entraînement libre, on garde l'instant d'un ballon en mouvement et la place de sa voiture. Une à dix
// de ces prises font un exercice, qu'un code (ou un lien) permet de donner à quelqu'un.
const AT_MAX = 10, AT_SHOT = 19;
// une sauvegarde abîmée ne doit pas casser l'écran : seuls les tirs et les exercices lisibles sont gardés
const atLoad = () => { const a = store.get('atelier', {}), good = (L, ok) => Array.isArray(L) ? L.filter(x => x && ok(x)) : []; return { draft: good(a.draft, s => [s.p, s.v, s.c].every(Array.isArray)), list: good(a.list, x => typeof x.code === 'string') }; };
const atSave = v => store.set('atelier', v);

// un tir : ballon (position, vitesse), voiture (place, cap) et « à arrêter », sur 19 octets
function atEncode(shots) {
  const d = new DataView(new ArrayBuffer(2 + shots.length * AT_SHOT)); d.setUint8(0, 1); d.setUint8(1, shots.length);
  shots.forEach((s, k) => {
    const o = 2 + k * AT_SHOT;
    [...s.p, ...s.v, s.c[0], s.c[1]].forEach((v, i) => d.setInt16(o + i * 2, clamp(Math.round(v * 100) || 0, -32767, 32767)));
    d.setInt16(o + 16, Math.round(s.c[2] * 1000) || 0); d.setUint8(o + 18, s.d);
  });
  return btoa(String.fromCharCode(...new Uint8Array(d.buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// le code vient peut-être de n'importe où : tout est vérifié et ramené dans le stade ; on accepte aussi le lien entier
function atDecode(code) {
  try {
    const raw = atob(String(code).trim().replace(/^.*[?&]exercice=/, '').replace(/-/g, '+').replace(/_/g, '/')), n = raw.charCodeAt(1);
    if (raw.charCodeAt(0) !== 1 || !(n >= 1 && n <= AT_MAX) || raw.length !== 2 + n * AT_SHOT) return null;
    const d = new DataView(Uint8Array.from(raw, c => c.charCodeAt(0)).buffer), A = ARENAS.foot, r = BASE.ballR;
    return Array.from({ length: n }, (_, k) => {
      const o = 2 + k * AT_SHOT, q = i => d.getInt16(o + i * 2) / 100;
      return { p: [clamp(q(0), -A.W + r, A.W - r), clamp(q(1), r, A.H - r), clamp(q(2), -A.L + r, A.L - r)], v: [q(3), q(4), q(5)].map(v => clamp(v, -190, 190)), c: [clamp(q(6), -A.W + 3, A.W - 3), clamp(q(7), -A.L + 3, A.L - 3), d.getInt16(o + 16) / 1000], d: d.getUint8(o + 18) ? 1 : 0 };
    });
  } catch { return null; }
}

function atKeep() {
  if (G.drill !== 'libre' || G.phase !== 'play' || !me) return;
  const at = atLoad(); if (at.draft.length >= AT_MAX) return toast(`Un exercice compte ${AT_MAX} tirs au plus.`, 1800);
  predict(ball); const f = _a.set(0, 0, 1).applyQuaternion(me.q);
  // passé par le code : le tir gardé est exactement celui que recevra un ami
  const [shot] = atDecode(atEncode([{ p: ball.p.toArray(), v: ball.v.toArray(), c: [me.p.x, me.p.z, Math.atan2(f.x, f.z)], d: +(PRED.goal === Math.sign(homeZ(me))) }]));
  at.draft.push(shot); atSave(at); SND.tone(880, 0.12, 'sine', 0.2, 1320); toast(`Tir ${at.draft.length} gardé${shot.d ? ' : à arrêter' : ''}`, 1600);
}
const atCount = n => `${n} tir${n > 1 ? 's' : ''}`;
function drawAtelier(msg = '') {
  const at = atLoad(), btn = (text, act, cls) => { const b = el('button', cls || '', text); b.dataset.at = act; return b; }, row = (...kids) => { const r = el('div', 'atrow'); r.append(...kids); return r; };
  const out = [el('h3', '', 'En cours')];
  out.push(el('p', 'note', at.draft.length ? `${atCount(at.draft.length)} gardé${at.draft.length > 1 ? 's' : ''}, ${AT_MAX} au plus.` : 'Aucun tir pour l’instant. En jeu libre, lance le ballon avec la croix puis touche « Garder ce tir ».'));
  out.push(row(btn('Jeu libre', 'libre'), ...at.draft.length ? [btn('Essayer', 'try'), btn('Vider', 'clear')] : []));
  if (at.draft.length) { const name = el('input'); name.id = 'atName'; name.maxLength = 24; name.placeholder = 'Nom de l’exercice'; name.autocomplete = 'off'; out.push(row(name, btn('Enregistrer', 'save'))); }
  out.push(el('h3', '', 'Mes exercices'));
  if (!at.list.length) out.push(el('p', 'note', 'Rien ici pour l’instant.'));
  at.list.forEach((x, i) => { const n = atDecode(x.code)?.length || 0, label = el('span'); label.append(el('b', '', x.name), el('small', '', `${atCount(n)}${x.best == null ? '' : ` · record ${x.best}/${n}`}`)); out.push(row(label, btn('Jouer', 'play:' + i), btn('Partager', 'share:' + i), btn('Supprimer', 'del:' + i))); });
  const code = el('input'); code.id = 'atCode'; code.placeholder = 'Code ou lien reçu'; code.autocomplete = 'off'; code.spellcheck = false;
  out.push(el('h3', '', 'Recevoir un exercice'), row(code, btn('Ajouter', 'import')));
  const note = el('p', 'note', msg); note.setAttribute('aria-live', 'polite'); out.push(note);
  $('atelierBody').replaceChildren(...out);
}
async function atShare(code) {
  const url = `${location.href.split(/[?#]/)[0]}?exercice=${code}`;
  if (navigator.share) try { await navigator.share({ title: 'Scarabolide', text: 'Essaie mon exercice !', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); drawAtelier('Lien copié : envoie-le à un ami.'); } catch { drawAtelier(url); }
}
function atAction(b) {
  const [a, i] = b.dataset.at.split(':'), at = atLoad(), item = at.list[+i];
  // effacer demande un second appui
  if ((a === 'clear' || a === 'del') && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sûr ?'; return; }
  if (a === 'libre') return launch({ drill: 'libre' });
  if (a === 'try') return launch({ drill: 'atelier', pack: at.draft, packName: 'Exercice en cours' });
  if (a === 'clear') { at.draft = []; atSave(at); return drawAtelier(); }
  if (a === 'save') { at.list.unshift({ name: $('atName').value.replace(/\s+/g, ' ').trim().slice(0, 24) || `Exercice ${at.list.length + 1}`, code: atEncode(at.draft), best: null }); at.list = at.list.slice(0, 30); at.draft = []; atSave(at); return drawAtelier('Enregistré.'); }
  if (a === 'play') { const pack = atDecode(item.code); return pack && launch({ drill: 'atelier', pack, packName: item.name, code: item.code }); }
  if (a === 'share') return atShare(item.code);
  if (a === 'del') { at.list.splice(+i, 1); atSave(at); return drawAtelier(); }
  const code = $('atCode').value.trim().replace(/^.*[?&]exercice=/, ''), pack = atDecode(code);
  if (!pack) return drawAtelier('Ce code n’est pas reconnu.');
  if (!at.list.some(x => x.code === code)) { at.list.unshift({ name: `Reçu : ${atCount(pack.length)}`, code, best: null }); at.list = at.list.slice(0, 30); atSave(at); }
  drawAtelier('Ajouté à tes exercices.');
}
// meilleur score d'un exercice enregistré
function atRecord(code, ok) { const at = atLoad(), x = at.list.find(x => x.code === code); if (x && (x.best == null || ok > x.best)) { x.best = ok; atSave(at); } }
// on arrive par un lien d'exercice : l'atelier s'ouvre, le code prêt à ajouter
function atFromURL() {
  const code = new URLSearchParams(location.search).get('exercice'); if (!code) return;
  show('atelier'); const ok = !!atDecode(code); drawAtelier(ok ? 'Exercice reçu : touche « Ajouter ».' : 'Ce lien d’exercice n’est pas reconnu.'); if (ok) $('atCode').value = code;
}

// ---------- cibles : un anneau flotte devant le but, le ballon doit passer dedans ----------
let targetM = null;
function targetPlace(x, y) {
  if (!targetM) { targetM = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.75, 12, 48), new THREE.MeshBasicMaterial({ color: 0x39e6ff, toneMapped: false, fog: false })); scene.add(targetM); }
  targetM.position.set(x, y, AR.L - 4); targetM.visible = true; targetM.userData.z = ball.p.z;
}
function targetStep() {
  const P = targetM.position, was = targetM.userData.z; targetM.userData.z = ball.p.z;
  if (was < P.z && ball.p.z >= P.z && Math.hypot(ball.p.x - P.x, ball.p.y - P.y) < 5.2) { fx.burst(P, 70, 24, AMBER, 0.7, 0.8, 0.08, 10); drillEnd(true); }
}
