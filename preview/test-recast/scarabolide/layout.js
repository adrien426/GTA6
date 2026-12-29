// Disposition des boutons tactiles : chaque groupe se déplace au doigt, séparément en portrait et en paysage.
// Les positions d'origine (celles d'une manette) restent le réglage par défaut.
const PAD_GROUPS = { l2: '#pad .sh.l2', l1: '#pad .sh.l1', r2: '#pad .sh.r2', r1: '#pad .sh.r1', share: '#bShare', opt: '#pad .mid.opt', dpad: '#dpad', stick: '#stick', rstick: '#rstick', faces: '#faces', gauge: '#gauge' };
const padSide = () => matchMedia('(orientation:portrait) and (max-width:700px)').matches ? 'p' : 'l';

// les positions sont gardées en fraction de l'écran : elles restent justes d'un téléphone à l'autre
function padLayout() {
  const saved = SET.layout?.[padSide()] || {};
  for (const [id, sel] of Object.entries(PAD_GROUPS)) { const e = document.querySelector(sel), d = saved[id]; e.style.translate = d ? `${d[0] * innerWidth}px ${d[1] * innerHeight}px` : ''; }
}

function padEdit(on) {
  if (on && device !== 'touch') return notice('Ce réglage sert aux boutons à l’écran : ouvre-le sur un téléphone ou une tablette.');
  $('editPad').hidden = !on; document.body.classList.toggle('editpad', on);
  if (!on) return show(current); // revient à l'écran d'où l'on vient, pad caché
  document.querySelectorAll('.screen').forEach(s => { s.hidden = true; });
  $('pad').hidden = $('hud').hidden = false; document.body.classList.add('playing'); flank(); padLayout();
}

{
  const ed = $('editPad'); let drag = null;
  // le groupe sous le doigt : le plus petit dont le cadre, un peu élargi, contient le point
  const under = (x, y) => {
    let best = null, area = Infinity;
    for (const [id, sel] of Object.entries(PAD_GROUPS)) {
      const e = document.querySelector(sel); if (!e.getClientRects().length) continue;
      const r = e.getBoundingClientRect(), a = r.width * r.height;
      if (x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10 && a < area) { best = { id, r }; area = a; }
    }
    return best;
  };
  ed.addEventListener('pointerdown', e => {
    if (e.target.closest('.editbar')) return;
    const hit = under(e.clientX, e.clientY); if (!hit) return;
    e.preventDefault(); ed.setPointerCapture?.(e.pointerId);
    drag = { id: hit.id, pid: e.pointerId, x: e.clientX, y: e.clientY, d: SET.layout?.[padSide()]?.[hit.id] || [0, 0], r: hit.r, top: padSide() === 'p' ? innerHeight * 0.52 : 0 }; // tenu droit : les boutons restent sur la manette, sous l'image
  });
  ed.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    // le groupe reste entièrement à l'écran
    const dx = clamp(e.clientX - drag.x, -drag.r.left, innerWidth - drag.r.right), dy = clamp(e.clientY - drag.y, drag.top - drag.r.top, innerHeight - drag.r.bottom);
    const all = SET.layout || (SET.layout = {}), side = all[padSide()] || (all[padSide()] = {});
    side[drag.id] = [drag.d[0] + dx / innerWidth, drag.d[1] + dy / innerHeight]; padLayout();
  });
  for (const n of ['pointerup', 'pointercancel']) ed.addEventListener(n, e => { if (drag && e.pointerId === drag.pid) { drag = null; store.set('set', SET); } });
  $('editDone').addEventListener('click', () => padEdit(false));
  $('editReset').addEventListener('click', () => { if (SET.layout) delete SET.layout[padSide()]; store.set('set', SET); padLayout(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-edit]')) padEdit(true); });
  addEventListener('keydown', e => { if (e.code === 'Escape' && !$('editPad').hidden) { e.stopImmediatePropagation(); padEdit(false); } }, true);
  addEventListener('resize', padLayout);
  padLayout();
}

// Hors ligne (voir sw.js) : seulement servi par le web ; ouvert depuis un fichier, le jeu s'en passe.
// (dans le Monde Fusion, le jeu est servi avec les autres : pas de travailleur hors ligne à lui seul)
if (false && 'serviceWorker' in navigator && /^(https:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.href)) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
    .then(r => setTimeout(() => r.active?.postMessage({ keep: [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(x => x.name),
      // les images des stades, pour choisir aussi sans réseau
      ...Object.keys(STADES).map(k => new URL(`stades/${k}.jpg`, location.href).href)] }), 1500))
    .catch(() => { /* navigation privée, stockage refusé : le jeu marche comme avant */ });
}
