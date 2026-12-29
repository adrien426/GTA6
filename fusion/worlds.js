/* Monde Fusion : tous les jeux réunis dans un seul monde ouvert.
   Chaque jeu a sa place dans la carte de la ville : on y va à pied, en voiture (ponts), en bateau, en avion
   ou en voyage rapide, puis on se met sur son repère lumineux (F / « Aller ») pour y jouer.
   spot : position du repère dans le monde (x, z en mètres, mêmes axes que la carte de la ville).
   url : la page du jeu d'origine, ouverte sur place dans la fenêtre de jeu de la ville. */
window.FUSION_WORLDS = [
  { id: 'ville', name: 'La ville', sub: 'Square Mile Kit, au centre', emoji: '🏙️', color: '#2e7d32', kind: 'Monde ouvert', spot: [11, -23],
    desc: "Le centre du monde : voitures, motos, avions, bateaux, sous-marin, armes, police, boxe, piscine, stade, et Londres au nord." },
  { id: 'palmera-reel', name: 'Palmera Réel', sub: "à l'est, sur la plage de Palmera", emoji: '🌴', url: 'palmera/index.html', color: '#558b2f', kind: 'Monde ouvert', spot: [1110, -128],
    desc: "La métropole côtière au soleil, version réaliste : volant, rétroviseurs, pluie, vue à la 1re personne, police jusqu'à six étoiles." },
  { id: 'palmera', name: 'Palmera', sub: "version d'origine, même plage", emoji: '🌅', url: 'palmera/classique.html', color: '#7a8a1c', kind: 'Monde ouvert', spot: [1110, -160],
    desc: "La première Palmera, côte est : voitures, bateaux, marais, île de Palm Key, police et barrages." },
  { id: 'neo-cite', name: 'Néo Cité', sub: "au sud, au bout de l'avenue", emoji: '🌃', url: 'neo-cite/index.html', color: '#00695c', kind: 'Monde ouvert', spot: [16, -330],
    desc: "Conduis, explore, entre dans les boutiques : on voit à travers les portes et les vitrines." },
  { id: 'port-ardent', name: 'Port Ardent', sub: "à l'ouest, après le pont", emoji: '⚓', url: 'port-ardent/index.html', color: '#00796b', kind: 'Monde ouvert', spot: [-665, 16],
    desc: "Tu es Léo, tout juste arrivé : une autoroute, un port, trois îles et six missions t'attendent." },
  { id: 'fc2027', name: 'FC 2027', sub: 'grand stade, île des Jeux', emoji: '🏆', url: 'fc2027/index.html', color: '#1b5e20', kind: 'Football', spot: [615, 196],
    desc: "Onze contre onze en 3D : amical, coupe, Coupe du monde, carrière, mon club, classé, multijoueur." },
  { id: 'foot-arena', name: 'Foot Arena Ultimate', sub: 'le même grand stade', emoji: '⚽', url: 'foot-arena/index.html', color: '#388e3c', kind: 'Football', spot: [665, 196],
    desc: "Onze contre onze sous la pluie, la neige ou les projecteurs : match amical, coupe, entraînement." },
  { id: 'fc27', name: 'Fc27', sub: 'le stade de la ville', emoji: '🏟️', url: 'fc27/index.html', color: '#3f9142', kind: 'Football', spot: [-18.5, -150], cityStadium: true,
    desc: "Le match des Rouges contre l'Olympique Alzette : entre dans le carré jaune du stade de la ville." },
  { id: 'foot4d', name: 'Foot 4D', sub: 'petit stade, île des Jeux', emoji: '🥅', url: 'foot4d/index.html', color: '#00897b', kind: 'Football', spot: [600, 86],
    desc: "Le terrain a une 4e dimension : glisse d'une tranche à l'autre pour passer les défenseurs." },
  { id: 'fusion-fighters', name: 'Fusion Fighters', sub: "l'octogone, île des Jeux", emoji: '🥋', url: 'fusion-fighters/index.html', color: '#33691e', kind: 'Combat', spot: [700, 108],
    desc: "Toi contre 100 combattants qui fusionnent tous les arts du monde. Grimpe jusqu'au rang 1." },
  { id: 'hyperslice', name: 'Hyperslice 4D', sub: 'le parcours, île des Jeux', emoji: '🔷', url: 'hyperslice/index.html', color: '#0b7a5c', kind: 'Aventure', spot: [930, 98],
    desc: "Glisse dans la 4e dimension W, esquive les drones et récupère les 12 cristaux." },
  { id: 'atlas', name: 'Atlas du corps humain', sub: 'le pavillon, île des Jeux', emoji: '🫀', url: 'atlas/index.html', color: '#5f8a2e', kind: 'Découverte', spot: [775, 100],
    desc: "Os, muscles, organes, ligaments, nerfs, sang et vaisseaux, peau et sens : le même corps que celui des personnages." },
  { id: 'stand-tir', name: 'Stand de tir Omega', sub: 'Base Omega, île des Jeux', emoji: '🎯', url: 'stand-tir/index.html', color: '#2f5d3a', kind: 'Tir', spot: [649, 100],
    desc: "Le jeu d'origine : mannequin, zones touchées, rafales, duel et épreuve. Le vrai stand (six couloirs, 10 à 100 m) est juste à côté, dans la base." },
  { id: 'guerre-omega', name: 'Guerre Omega', sub: 'Base Omega, île des Jeux', emoji: '🪖', url: 'guerre-omega/index.html', color: '#3b5323', kind: 'Guerre', spot: [812, 100],
    desc: "Le jeu d'origine, niveau après niveau. La bataille en vrais personnages 3D se lance aussi dans la base, au repère jaune de la zone de guerre." },
  { id: 'scarabolide', name: 'Scarabolide', sub: 'le jeu complet, devant le Dôme', emoji: '🪲', url: 'scarabolide/index.html', color: '#ae0618', kind: 'Football de voitures', spot: [745, 552],
    desc: "Le foot en voitures : sauts, pirouettes, boost, bots malins, coupe, championnat, garage et 21 voitures. Au Dôme Scarabolide, juste à côté, on joue aussi en vrai dans la ville (cercle jaune de la billetterie)." },
  { id: 'roblox', name: 'FC27 sur Roblox', sub: 'son stade est sur l’île des Jeux', emoji: '🎮', href: 'https://www.roblox.com/games/105666546746601', color: '#4a6b52', kind: 'Roblox', spot: [920, 236], external: true,
    desc: "Le stade de la version Roblox est reconstruit sur l'île des Jeux. Le match lui-même se joue sur roblox.com (nouvel onglet)." }
];

/* Les lieux du voyage rapide (en plus des jeux) */
window.FUSION_PLACES = [
  { id: 'ville', name: 'La ville', emoji: '🏙️', sub: 'Le centre : garage, armurerie, port, aéroport', at: [11, -23] },
  { id: 'londres', name: 'Square Mile', emoji: '🏛️', sub: 'Londres, au nord de la ville', at: [0, 601] },
  { id: 'palmera', name: 'Palmera', emoji: '🌴', sub: "À l'est : la plage, la ville et le marais", at: [1125, -100] },
  { id: 'palm-key', name: 'Palm Key', emoji: '🏝️', sub: "L'île ronde entre la ville et Palmera", at: [560, -147] },
  { id: 'neo-cite', name: 'Néo Cité', emoji: '🌃', sub: "Au sud, dans le prolongement de l'avenue", at: [0, -345] },
  { id: 'port-ardent', name: 'Port Ardent', emoji: '⚓', sub: "À l'ouest, au bout du pont", at: [-690, 0] },
  { id: 'ile-jeux', name: 'Île des Jeux', emoji: '🎮', sub: 'Stades, octogone, Atlas et Hyperslice', at: [600, 62] },
  { id: 'dome', name: 'Dôme Scarabolide', emoji: '🪲', sub: "L'île du Dôme, au nord de l'île des Jeux", at: [770, 520] },
  { id: 'base-omega', name: 'Base Omega', emoji: '🪖', sub: 'Stand de tir et zone de guerre, île des Jeux', at: [816, 66] }
];
