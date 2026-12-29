// Hors ligne : après une première visite, le jeu se lance sans réseau.
// Règle prudente, pour ne jamais servir une vieille version : la page et les fichiers sans numéro viennent du réseau
// d'abord ; seuls les fichiers datés (?v=…) et les bibliothèques d'une version figée sont lus dans le cache en premier.
const CACHE = 'scarabolide';
const LIBS = /^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const mine = u => u.startsWith(self.registration.scope) && !/\/version\.json/.test(u);
const fixed = u => LIBS.test(u) || /[?&]v=[0-9a-f]+/.test(u);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function fromNet(req) {
  // les bibliothèques sont demandées en CORS : la copie gardée est lisible et ne gonfle pas l'espace réservé
  const res = LIBS.test(req.url) ? await fetch(req.url, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(req)) : await fetch(req);
  if (res.ok || res.type === 'opaque') {
    const cache = await caches.open(CACHE), u = new URL(req.url);
    if (u.searchParams.has('v')) for (const k of await cache.keys()) { const o = new URL(k.url); if (o.pathname === u.pathname && o.origin === u.origin && o.search !== u.search) await cache.delete(k); } // l'ancienne version s'efface
    await cache.put(req.url, res.clone());
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request, u = req.url, page = req.mode === 'navigate';
  if (req.method !== 'GET' || !(mine(u) || LIBS.test(u))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (fixed(u) && !page) { const hit = await cache.match(u); if (hit) return hit; }
    const hit = page ? await cache.match(u, { ignoreSearch: true }) || await cache.match(self.registration.scope) : await cache.match(u);
    const net = fromNet(req);
    if (!hit) return net;
    // réseau très lent : au bout de quatre secondes, la page gardée prend le relais
    if (page) return Promise.race([net, new Promise(ok => setTimeout(() => ok(hit), 4000))]).catch(() => hit);
    return net.catch(() => hit);
  })());
});

// à la première visite, la page envoie la liste de ce qu'elle a chargé avant que le cache ne veille
self.addEventListener('message', e => {
  const list = e.data?.keep; if (!Array.isArray(list)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const u of list) if ((mine(u) || LIBS.test(u)) && !await cache.match(u)) await fromNet(new Request(u, LIBS.test(u) ? { mode: 'cors', credentials: 'omit' } : {})).catch(() => {});
  })());
});
