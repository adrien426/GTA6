# 🎮 GTA6

Un jeu en monde ouvert en 3D, jouable directement dans le navigateur, avec notre propre ville. On peut conduire des voitures et des motos, piloter des bateaux, des avions et un hélicoptère. Il y a des banques, des cafés, des épiceries, des armureries, des pharmacies, un hôtel, des stations-service, une concession, un atelier de préparation (peinture, moteur, freins, pneus, boîte), une station de taxis (le métier de chauffeur : clients en 3D, compteur, note et pourboire), des radars automatiques et le permis à points (avec une auto-école), un téléphone avec ses applis (plans, taxi, dépannage, messages, banque, photo), ton appartement (à louer ou à acheter, avec lit, frigo, coffre-fort et place de parking), la faim et la fatigue (il faut manger et dormir, comme en vrai), des distributeurs automatiques dans la rue, des bus de ville (une ligne avec ses arrêts et ses abribus), un hôpital, la police et l'armée. Des passants se promènent sur les trottoirs, les places, dans les parcs et sur les plages (jamais au milieu de la chaussée ni sur un pont), et traversent aux passages piétons : au petit bonhomme vert au grand carrefour, ailleurs quand les voitures s'arrêtent pour eux. Et de vraies missions, comme dans un GTA : Marco, le patron de l'Atelier CHROME, a du travail pour toi (un colis à livrer, une course de rue, une poursuite, le gang du port, un braquage, un contre-la-montre, une filature, une voiture de luxe à voler, le fourgon de la banque). Et le Dôme Scarabolide, sur son île au nord de l'île des Jeux : un vrai stade de foot en voitures, avec la physique du jeu Scarabolide telle quelle (le ballon, les sauts, les pirouettes, le boost, les démolitions, les bots malins), des tribunes pleines, la billetterie (une place à payer, une victoire qui rapporte) et l'entraînement libre. Tous nos jeux sont dans la ville : FC27, Fusion Fighters, Néo Cité, Palmera, Port Ardent, Scarabolide, la Base Omega…

**▶ Jouer : https://adrien426.github.io/GTA6/**

## Versions en ligne

| Branche | Adresse |
| --- | --- |
| `main` | https://adrien426.github.io/GTA6/ |
| toute autre branche | `https://adrien426.github.io/GTA6/preview/<branche>/` |
| liste des previews | https://adrien426.github.io/GTA6/preview/ |

Dans l'adresse d'une preview, le nom de la branche est écrit en minuscules et les caractères spéciaux deviennent des `-`.
Par exemple, `feature/taxi` donne `preview/feature-taxi/`.

Le workflow **Pages** (`.github/workflows/pages.yml`) se lance à chaque push :

1. Il copie le jeu (le dossier `game/`) sur la branche `gh-pages`. Pour `main`, il le met à la racine. Pour une autre branche, il le met dans `preview/<branche>/`.
2. Il attend que GitHub Pages ait mis la version en ligne. Le lien est dans le résumé du run (onglet *Actions*).
3. Quand une branche est supprimée, sa preview est effacée.

Le jeu pèse environ 230 Mo et un site GitHub Pages ne doit pas dépasser 1 Go. Il y a donc au plus 2 previews en ligne : à chaque nouvelle, la plus ancienne est effacée.

La façon de travailler :

1. Chaque demande est faite sur une nouvelle branche.
2. Le push de la branche crée une preview à tester.
3. Quand la preview est validée, la branche est fusionnée dans `main`, ce qui met à jour le site principal.

### Réglage unique de GitHub Pages

*Settings → Pages → Build and deployment → Source : **Deploy from a branch** → Branch : **gh-pages** / **(root)** → Save*

Tant que Pages publie `main`, le site principal fonctionne (grâce au `index.html` de la racine, qui ouvre `game/`) mais les previews ne sont pas en ligne. Le résumé du run le signale.

## Contenu du dépôt

| Fichier | Rôle |
| --- | --- |
| `game/index.html` | la page d'entrée du jeu, publiée telle quelle, sans compilation |
| `game/fusion/` | les modules du monde : ville, habitants, économie, circulation, conduite, ciel et météo… |
| `game/lib/recast/` | Recast / Detour (recast-navigation-js 0.44.0, licence MIT) : les chemins et la foule, utilisés par `game/fusion/nav.js` |
| `game/assets/`, `game/lib/` | le moteur 3D (Babylon.js) |
| `game/kj/`, `game/models/`, `game/palmera/`, `game/fc27/`… | les modèles 3D de nos jeux |
| `game/scarabolide/` | Scarabolide, le jeu complet ; sa physique (`physics.js`, `bots.js`) sert aussi au Dôme de la ville (`game/fusion/scarab.js`) |
| `index.html` | ouvre `game/` (sert seulement si Pages publie `main` telle quelle) |
| `tools/pages.py` | publication sur `gh-pages`, utilisée par GitHub Actions |
| `tools/probe_*.js`, `tools/qa_world.js` | tests automatiques dans un vrai navigateur (Playwright) |
| `.github/workflows/pages.yml` | déploiement automatique (site principal et previews) |

La branche `gh-pages` est générée automatiquement. Ne la modifie pas à la main.

## Lancer le jeu en local

```sh
cd game
python3 -m http.server 8000        # puis ouvrir http://localhost:8000/
```

Les commandes du jeu (clavier, souris, manette) sont dans l'aide du menu.

Les tests ont besoin de Node.js et de Playwright. Ils mettent leurs captures dans `qa/`, que git ignore.

```sh
node tools/probe_eco.js eco1 8825   # l'économie : banques, magasins, hôpital, braquages
node tools/qa_world.js              # tour du monde : repères, lieux, ponts, sol
node tools/probe_final.js           # tour complet avec captures
node tools/probe_v14.js v14 8841    # pharmacies, hôtel, concession, marina, aéroclub, héliport
node tools/probe_v15.js v15 8851    # stations-service et essence
node tools/probe_v16.js v16 8862    # Atelier CHROME : peinture, moteur, freins, pneus, boîte
node tools/probe_net.js net1 8880   # réseau fragile : fichiers redemandés, rechargement automatique
node tools/probe_v17.js v17 8890    # taxi : station, flotte, client 3D, compteur, note, paiement, VTC
node tools/probe_v18.js v18 8891    # radars, feu rouge, permis à points, auto-école
node tools/probe_nettete.js net 8893 # image nette : jamais calculée plus petite que l'écran (téléphone, PC, écran fin)
node tools/probe_v19.js v19 8895    # le téléphone 📱 : plans, taxi, dépannage, messages, banque, Échos, photo, météo, papiers
node tools/probe_v20.js v20 8896    # ton appartement 🏠 : louer, acheter, la porte, le lit, le frigo, le coffre, la télé, le parking, le loyer
node tools/probe_v21.js v21 8897    # la faim 🍔 et la forme ⚡ : manger, boire un café, dormir, les distributeurs, les jauges
node tools/probe_v22.js v22 8898    # les bus 🚌 : la ligne, les arrêts, monter, ticket ou pass, demander l'arrêt, descendre, le terminus
node tools/probe_v23.js v23 8930    # les missions de Marco 🎯 : le cercle, les 5 missions, chrono, GPS, échecs, rejouer, l'appli (race : les pilotes)
node tools/probe_v24.js v24 8940 v24 # les 4 nouvelles missions : contre la montre (médailles), filature, import-export, le fourgon
node tools/probe_v25.js v25 8950    # les passages piétons 🚸 : feux pour piétons, traverser, les voitures et les bus qui laissent passer
node tools/probe_v26.js v26 8960    # le Dôme Scarabolide 🪲 : la vraie physique du jeu, les bots, le but, le saut, le téléphone
node tools/probe_v27.js v27 8999    # le casino Le Trèfle d'Or 🎰 : caisse, bar, blackjack, roulette, machines à sous, poker, le vigile
node tools/probe_v28.js v28 9010    # des clients partout, la Brasserie La Belle Époque 🍽️ (repas assis) et la Boulangerie Le Fournil 🥐
node tools/probe_v29.js v29 9020    # la salle d'arcade Néon Arcade 🕹️ : les bornes de tous les jeux, nos 9 jeux d'arcade, jetons, tickets, lots
node tools/probe_recast.js 60          # les passants avec Recast (?nav=recast) et sans (?nav=old) : murs, croisements, temps par image
```

L'image est nette sur tous les écrans : elle n'est jamais calculée plus petite que l'écran puis agrandie (c'est ce qui la rendait floue sur téléphone). Sur un téléphone ou un écran très fin, elle est même calculée plus finement que l'écran, avec un léger filtre de netteté. En qualité « Auto », quand le jeu rame, il coupe d'abord les effets lourds et baisse la définition en dernier.

Comme dans la vraie vie, le joueur a un téléphone (bouton 📱 ou touche O). Ses applis sont branchées sur le jeu : les Plans trouvent le lieu le plus proche et tracent l'itinéraire, le Taxi t'emmène où tu veux au prix du compteur, le Dépannage arrive en cas de panne d'essence ou de casse, les Messages reçoivent les avis de contravention des radars et les sorties proposées par les copains, la Banque montre chaque opération, Échos est le fil d'actualité de la ville, et l'appareil photo enregistre tes photos (sans l'affichage du jeu) pour les publier. Tout est gardé dans le navigateur (`fusion/phone.js`).

Le joueur peut avoir son chez-soi : le loft de la Résidence Les Palmiers, à l'ouest de la ville. À l'interphone, on le loue (110 $ par jour, prélevés à minuit, avec un dépôt de garantie de 220 $), on l'achète (385 000 $) ou on le visite. La porte s'ouvre toute seule devant son occupant. Dedans, il y a un salon avec la télé (les nouvelles de la ville, un film, le match), une cuisine avec un frigo à remplir (épicerie ou courses en ligne sur l'ordinateur), une chambre où l'on dort gratuitement jusqu'au matin, un bureau, un dressing, une salle de bains avec douche, et un coffre-fort où l'argent et le butin sont à l'abri de la police. Devant, deux places de parking privées : les voitures du joueur y sont amenées gratuitement. Trois loyers impayés, et le bail est résilié. Le téléphone suit tout : messages de la résidence, loyer dans la banque, bail ou titre de propriété dans Papiers.

Comme dans la vraie vie, il faut manger et dormir. Deux petites jauges, à côté de la mini-carte, montrent la faim 🍔 et la forme ⚡. Elles baissent au fil des heures de jeu (une journée de jeu dure 48 minutes) : le ventre se vide en une vingtaine d'heures, la forme en dix-huit. Pour manger : les cafés, le diner (burgers, pancakes), les épiceries, les boutiques des stations-service, le frigo de l'appartement, l'hôtel, et les distributeurs automatiques posés dans la rue (devant l'hôpital, la clinique, l'auto-école, une station-service, à la station de taxis, à la marina, à l'aéroclub et à l'héliport : boissons fraîches, snacks ou café chaud, payés par carte sans contact ; dans les machines à spirales, un paquet reste parfois coincé, il faut secouer la machine ; l'appli Plans du téléphone les trouve, rubrique 🥤 Boissons, snacks). Pour la forme : un café, une boisson énergisante, une sieste, ou une nuit chez soi ou à l'hôtel. Rien de brutal : le ventre vide fait baisser la santé jusqu'à 40 (elle ne remonte plus tant qu'on n'a pas mangé), et à bout de forces, les paupières tombent un instant de temps en temps.

Comme dans une vraie ville, des bus passent. La ligne 1 PALM BUS va de l'Aéroport à Néo Cité par l'avenue, avec douze arrêts (Hôpital Central, Banque Centrale, Grand Carrefour, Auto-école, Stade, dans les deux sens) et deux terminus. Chaque arrêt a son abribus (banc, affiche éclairée la nuit, nom de l'arrêt), son poteau avec le plan de la ligne et son marquage jaune « BUS ». Deux bus roulent dans la circulation : ils respectent les feux et les carrefours, se rangent le long du trottoir aux arrêts (ils ne s'arrêtent que s'il y a du monde, ou si tu attends), mettent le clignotant, klaxonnent si on leur bloque la route et contournent une voiture garée qui dépasse sur la voie. À l'arrêt, le panneau donne les prochains passages. Pour monter : F près d'une porte ouverte, ticket de 2 $ ou pass journée à 5 $ (bus à volonté jusqu'à minuit). Assis, la caméra suit le bus, un bandeau en haut de l'écran montre la direction et le prochain arrêt, F demande l'arrêt (on descend quand les portes s'ouvrent) ; au terminus, tout le monde descend. L'appli Plans du téléphone trouve l'arrêt le plus proche (rubrique 🚏 Arrêts de bus).

Comme dans une vraie ville, les passants traversent aux passages piétons. Au bout d'une rue, près d'un carrefour, un passant va au bord du trottoir, devant les bandes blanches, et attend son tour en regardant la rue. Au grand carrefour, des feux pour piétons montrent le petit bonhomme rouge, puis le vert quand les voitures ont le rouge. Ailleurs, une voiture qui peut encore s'arrêter en douceur le laisse passer, comme le veut le code de la route. Tant que quelqu'un est sur les bandes, les voitures et les bus attendent devant, et au feu, ils s'arrêtent avant la ligne, plus sur le passage. Le passant traverse d'un pas un peu plus rapide, puis continue sa promenade de l'autre côté. Au volant, c'est à toi de les laisser passer : les renverser fait monter la police (`fusion/traffic.js`, `fusion/life.js`).

Pour jouer, il y a les missions de Marco (`fusion/missions.js`). Marco tient l'Atelier CHROME, à Palm Key : un M jaune sur la carte, un cercle jaune devant la porte. On s'y arrête, F, et il propose une mission. Pendant la mission, l'objectif et le chrono sont en bas de l'écran, le GPS et un « ! » jaune sur la carte montrent où aller ; à la fin, MISSION RÉUSSIE (et la récompense) ou MISSION ÉCHOUÉE (trop tard, mort, arrêté…), et l'on recommence tout de suite. Neuf missions, chacune débloque la suivante (la deuxième série s'ouvre après « Le colis ») : 1. Le colis (un colis fragile à aller chercher au fret de l'aéroport et à rapporter en 3 minutes : chaque choc l'abîme, la prime dépend de son état) ; 2. Sprint de Palm Key (une course de rue contre trois pilotes qui suivent leur trajectoire, freinent avant les virages et doublent quand la voie d'en face est libre, avec un départ « 3, 2, 1, partez ! » et des points de passage bleus ; le record est gardé) ; 3. Le voleur (la Ferrari d'un client est volée : la rattraper, la percuter jusqu'à ce que le voleur la lâche, puis la ramener) ; 4. Règlement de comptes (le gang du port, cinq hommes armés sur le quai de la marina, puis semer la police) ; 5. Le gros coup (percer le coffre du Crédit Palm Key, remplir le sac, semer la police, revenir voir Marco) ; 6. Contre la montre (le superbike de Marco, de l'atelier au port de Port Ardent par l'avenue et le grand pont : l'or en moins de 38 s, l'argent en moins de 46 s, le bronze en moins de 58 s ; la circulation ne s'arrête pas pour toi) ; 7. La filature (suivre Tony depuis l'aéroport dans la Compacte de Marco, ni trop près — il te repère dans son rétroviseur —, ni trop loin — tu le perds —, puis l'observer de loin) ; 8. Import-export (voler la Concept garée devant le Grand Hôtel : l'alarme, la police ; la livrer devant l'atelier, chaque choc baisse son prix) ; 9. Le fourgon (arrêter le fourgon de la banque avant qu'il arrive au Crédit Palm Key, le percuter pour faire fuir les convoyeurs, prendre les sacs — 25 000 $ —, semer la police). Une mission réussie se rejoue pour la moitié de la récompense. Le téléphone a l'appli 🎯 Missions : la liste, lancer une mission où que l'on soit (Marco envoie les détails par message), l'objectif en cours et le bouton pour abandonner.

Comme dans une vraie ville, il y a un casino : Le Trèfle d’Or (`fusion/casino.js`, les règles des jeux dans `fusion/cards.js`) (🎰 sur la carte), avec sa marquise dorée, son tapis rouge, son voiturier et ses enseignes qui s’allument la nuit. Dedans, la moquette à motifs, les lustres, les colonnes de marbre, le bar (boissons sans alcool, cafés, en-cas), la caisse derrière ses barreaux, les toilettes, le salon avec la télé qui passe le match, et des croupiers et des joueurs assis aux tables. On achète des jetons à la caisse (en liquide ou par carte) et on les rend au même prix. On s’assoit à une place libre (F) : la caméra passe à hauteur des yeux, les jeux se jouent au clavier, à la souris ou au doigt, et Échap fait se lever. Le blackjack suit la règle des casinos français (six jeux de 52 cartes, la banque tire jusqu’à 16 et reste à 17, blackjack payé 3 pour 2, assurance, doubler, séparer). La roulette européenne n’a qu’un zéro : on pose ses jetons sur le tableau, le croupier lance la bille, le numéro sorti s’affiche au marqueur. Les vingt-deux machines à sous ont trois rouleaux et rendent en moyenne 93 % des mises. Dans la salle de cartes, on joue au Texas hold’em sans limite (blindes 5/10 $) contre des joueurs de la ville qui ont chacun leur style. Le vigile refuse l’entrée à un joueur recherché par la police, et la plaque de l’entrée rappelle que jouer comporte des risques.

Comme dans la vraie vie, les lieux de la ville ont leurs clients : des gens attablés dans les cafés (dedans et en terrasse), dans les rayons des épiceries, au guichet des banques, au comptoir des pharmacies et de l'armurerie, dans la salle d'attente de l'hôpital, à la réception et au salon de l'hôtel. On les voit de près, par la vitrine en passant (de loin, ils restent cachés pour que le jeu reste fluide). Sur la grande route de l'ouest, la Brasserie La Belle Époque 🍽️ a sa salle à l'ancienne, ses nappes blanches, sa terrasse et son ardoise. Au pupitre, le maître d'hôtel donne la carte (menu du jour, steak frites, poisson, blanquette, salade niçoise, croque-monsieur, soupe à l'oignon, crème brûlée) : on s'assoit pour de vrai, le serveur apporte l'assiette, la faim remonte et l'heure avance d'environ trois quarts d'heure. On peut se lever avant la fin (Échap, F ou le bouton « Se lever »). Le maître d'hôtel refuse les clients recherchés par la police. Juste à côté, la Boulangerie Le Fournil 🥐 cuit son pain sur place : la file devant la vitrine, le mur à pain, le four, les prix au mur (baguette, croissant, pain au chocolat, éclair, jambon-beurre, quiche, tarte aux fraises, formule midi). Les deux ont leur catégorie dans les Plans du téléphone, comme le casino.

La salle d'arcade Néon Arcade 🕹️ est sur la grande route de l'ouest, côté sud, entre la pharmacie et la station ÉNERGIA (enseigne au néon, marquise aux ampoules qui courent, fresque sur le mur). Dedans : une borne pour chacun des jeux du monde (Palmera, Néo-Cité, Port-Ardent, FC 2027, Fusion Fighters, Hyperslice, Atlas, Omega…) et une grande borne Deluxe à deux sièges pour Scarabolide ; chaque borne coûte 1 jeton et ouvre le jeu d'origine. Il y a aussi nos 9 jeux d'arcade, inventés pour la salle et jouables au clavier, à la souris ou au doigt : Palet Turbo (hockey sur table), La Pince d'Or (pince à peluches), Panier Express (basket), Néon Rallye (course assise), Orbite Zéro (tir spatial), Brique Folle (casse-briques), Tape-Taupe, Frappe-Fort et Roule-Boule (piste à boules). On achète des jetons au changeur (1 $ le jeton, des jetons offerts par paquet), les machines donnent des tickets, et le comptoir des lots les échange contre des cadeaux (de la sucette à la trottinette électrique). Il y a aussi un snack, un photomaton, des mange-debout et des habitués aux machines. Échap ou ✕ pour quitter une borne. Les modules : fusion/arcade.js (la salle) et fusion/arcade-games.js (les jeux).

Sur téléphone, le jeu télécharge environ 600 fichiers. Un fichier qui n'arrive pas (coupure du réseau, serveur occupé) est redemandé jusqu'à 3 fois. Si le chargement échoue quand même, la page se recharge une fois toute seule, puis un bouton « Recharger » s'affiche.
