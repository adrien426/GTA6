# Scarabolide

Jeu 3D de football en voitures à boost, jouable au téléphone (manette tactile ✕ ○ □ △, L1 L2 R1 R2), au clavier ou à la manette. Univers, voitures, stades, musique et code originaux.

## Jouer en ligne

**▶ https://adrien426.github.io/scarabolide/**

| Branche | Adresse |
| --- | --- |
| `main` | https://adrien426.github.io/scarabolide/ |
| toute autre branche | `https://adrien426.github.io/scarabolide/preview/<branche>/` |
| liste des previews | https://adrien426.github.io/scarabolide/preview/ |

Dans l'adresse d'une preview, le nom de la branche est écrit en minuscules, sans accents, et les caractères spéciaux deviennent des `-`.

Le workflow **Pages** (`.github/workflows/pages.yml`) se lance à chaque push : il copie le jeu sur la branche `gh-pages`, attend la mise en ligne, puis affiche le lien dans le résumé du run (onglet *Actions*). La preview d'une branche supprimée est effacée.

La façon de travailler :

1. Chaque demande est faite sur une nouvelle branche.
2. Le push de la branche crée une preview à tester.
3. Quand la preview est validée, la branche est fusionnée dans `main`, ce qui met à jour le site principal.

Réglage unique : *Settings → Pages → Build and deployment → Source : **Deploy from a branch** → Branch : **gh-pages** / **(root)** → Save*.

## Neuf jeux

Dans **Régler le match** (ou dans le salon en ligne), la ligne **Jeu** choisit entre :

- **Football** : le grand terrain et ses deux buts.
- **Pouvoirs** : toutes les dix secondes, chaque voiture reçoit un pouvoir à lancer (**L3**, la touche **F** ou le bouton à l'écran) : aimant, givre, miel, gelée royale, essaim, bond de criquet, rempart, rafale, coup de mandibules, coup de corne, échange, trompe de papillon ou tourbillon.
- **Alvéoles** : pas de cages. Le sol adverse est fait d'alvéoles de cire ; le ballon les fissure puis les brise, d'autant plus largement qu'il est chargé. Le point est marqué quand il tombe dans un trou.
- **Chercheur** : après la première touche, le ballon fonce tout seul vers le but adverse, et plus vite à chaque reprise : 93 m/s d'emblée, jusqu'à 144. Le toucher le renvoie de l'autre côté. L'engagement se fait d'un côté du terrain, ballon lancé en l'air. L'option de match **Vitesse du ballon chercheur : Douce** garde un ballon nettement plus lent.
- **Aiguillon** : après la première touche, le ballon se plante sur la voiture qui le touche. Le porteur file au but avec lui ou le lance (**L3** / **F**) ; un choc adverse le lui arrache, et au bout de sept secondes il s'échappe.
- **Essai** : pas de cages. Le ballon se colle à la première voiture qui le touche ; on le porte dans l’en-but adverse (la zone peinte au fond du terrain), ou on le lance (**L3** / **F**) pour qu’il y touche le sol. Un choc adverse l’arrache.
- **Basket** : un parquet plus petit (185 × 224 m, les cotes du jeu de référence) et deux paniers hexagonaux en alvéole, au ras des murs du fond. Coup d'envoi par un entre-deux (le ballon est lancé en l'air). **Tir en saut** : percuter le ballon pendant que la voiture monte le soulève franchement.
- **Hockey** : une patinoire à la taille du football et un palet plat, lourd, qui glisse et rebondit sur les bandes.
- **Éjection** : sans ballon, chacun pour soi, à 2, 4, 6 ou 8 sur une plateforme d'alvéoles au-dessus d'un lac de miel. Les alvéoles cèdent sous les roues et le bord s'effrite ; on charge (**L3** / **F**) pour pousser les autres dans le vide. Le dernier en jeu gagne la manche ; 1, 3 ou 5 manches pour gagner.

La ligne **Terrain** change la forme de l’arène au football, avec Pouvoirs, au Chercheur, à l’Aiguillon, à l’Essai et au hockey : **Standard**, **Colonnes** (quatre colonnes du sol au plafond, où l’on rebondit et grimpe), **Bosses** (huit dômes qui dévient le ballon) ou **Cuvette** (de grands arrondis et des coins coupés). Les matchs classés et la Coupe se jouent sur le terrain standard.

Les formats vont du 1 contre 1 au 4 contre 4. Les terrains du basket, du hockey, des alvéoles et de l'éjection, leurs marquages, leurs plots de boost, les paniers et le palet sont dessinés pour Scarabolide. Les exercices et le tutoriel se font au football.

La ligne **Variante** change les règles des jeux à ballon : Ballon de plage, Boulets de canon, Clair de lune, Démons de vitesse, Balle folle, Carambolage, Ballon fantôme ou Avec pouvoirs.

La ligne **Série** enchaîne les matchs au meilleur de 3, 5 ou 7, en local comme entre amis : les pastilles sous le chrono tiennent le compte.

**Options spéciales** règle aussi un match à la carte : buts pour gagner, boost (dont recharge lente ou rapide) et sa puissance, gravité, taille, poids, rebond, vitesse maximale et type du ballon (palet ou basket), démolitions (dont les tirs amis) et délai de retour, vitesse des voitures, fréquence des pouvoirs.

## Vingt et une voitures

Toutes les carrosseries sont des créations originales, avec des noms d’insectes. Elles ont les mêmes performances : seule la boîte de collision change, d’un gabarit à l’autre. Les six gabarits reprennent les dimensions des boîtes de collision de référence du genre.

| Gabarit | Voitures | Boîte (longueur × largeur × hauteur) | Pour qui |
| --- | --- | --- | --- |
| **Équilibré** | Cétoine, Capricorne, Cicindèle, Taon, Bupreste, Gendarme | 3,69 × 2,63 × 1,13 m | le passe-partout |
| **Allongé** | Carabe, Machaon, Sphinx, Monarque | 4,00 × 2,60 × 0,98 m | long et plat, tirs puissants |
| **Fuselé** | Frelon, Æschne, Agrion | 4,11 × 2,52 × 0,95 m | long et fin, fait pour le duel |
| **Hybride** | Mante, Sirex | 3,97 × 2,57 × 1,07 m | entre l’équilibré et l’allongé |
| **Extra-plat** | Dytique, Nèpe, Perce-oreille | 4,03 × 2,65 × 0,92 m | le plus bas, frappes tendues |
| **Haut** | Lucane, Bousier, Goliath | 3,77 × 2,40 × 1,30 m | le plus haut, fort au but et dans les airs |

On y trouve des coupés, des compactes, un buggy, un hot rod, une voiture de police, une muscle car, une grande routière à ailerons, une monoplace, un dragster, une camionnette, un camion à roues géantes… Chaque voiture a son bruit de moteur et peut recevoir toutes les livrées, couleurs, jantes et accessoires. Les bots en changent d’un match à l’autre.

## Quatre niveaux de bots

**Facile**, **Normal**, **Expert** et **Champion**. Le Champion arrive plus tôt sur le ballon, tourne sans s'écarter, renonce moins vite, frappe plus droit, soutient de plus loin et ramasse des fleurs au retour. Chacun de ces réglages a été retenu après des duels en série contre l'Expert : le Champion y marque environ trois quarts des buts en 2 contre 2. En 1 contre 1 il en marque moins (les deux tiers), et au Chercheur il n'apporte rien, le ballon filant tout seul.

## Vingt stades

La ligne **Stade** choisit le décor sur image, ou « Au hasard » : **La Ruche** (montagnes, lac et chalets), **Pic Givré** (neige qui tombe, sapins blancs), **Marais aux lucioles** (la nuit et la brume), **Les Dunes** (sable, cactus et vent), **Soir d’orage** (pluie battante, flaques qui se rident et renvoient les projecteurs, pelouse luisante, éclairs puis tonnerre), **La Grande Prairie**, **Le Verger roux**, **La Cerisaie**, **La Lagune**, **Le Cratère**, **La Champignonnière**, **Aurore boréale**, **Nectar City**, **Station Orbitale**, **Le Récif**, **Le Canyon Rouge**, **La Savane**, **La Bambouseraie**, **La Fête Foraine** et **Le Val des Ballons**. Chaque sol a son aspect et son bruit de roulement : traces de roues et neige projetée au Pic Givré, sable ridé, ornières et poussière aux Dunes, gerbes d’eau dans les flaques. La glace du hockey et le parquet du basket reflètent les lumières. Les dimensions et la physique sont les mêmes partout. En ligne, l'hôte choisit pour tout le salon ; en classé, le stade est tiré au hasard.

## Coupe de la Ruche

Depuis l'accueil, **Coupe** : huit équipes, un quart de finale, une demie et la finale, en matchs de 3 minutes. On choisit le jeu, le format et la difficulté. Les adversaires ont leur nom, leurs joueurs, leurs couleurs et leur niveau, qui monte à chaque tour. Le tableau est gardé sur l'appareil : on peut quitter entre deux matchs et reprendre plus tard. Chaque tour gagné rapporte une prime d'expérience.

## Championnat

Depuis l'accueil, **Championnat** : les huit équipes se rencontrent toutes une fois (sept journées de 3 minutes), puis les quatre premières jouent les demi-finales et la finale. Le classement (3 points par victoire, puis la différence de buts) et les résultats sont gardés sur l'appareil.

## Trophées

32 trophées (bronze, argent, or et un platine) récompensent les premiers buts, les grosses performances, les parcours, la Coupe, le Championnat, le Classé… Une annonce les signale en jeu et la liste est dans **Profil**. Comme au palmarès, l'écran partagé ne compte pas, ni les matchs en solo aux règles spéciales.

## Garage et niveaux

Chaque match rapporte de l'expérience (buts, passes, arrêts, victoire). Les niveaux débloquent, dans **Garage** :

- six traînées de nitro (flamme, miel, givre, pré fleuri, comète, prisme) ;
- six accessoires de toit (antennes, fanion, marguerite, hélice, auréole, couronne) ;
- cinq explosions de but (éclats, pollen, essaim, ondes, artifice).

Dans **Effets** on choisit aussi son **hymne de but** (dix airs, synthétisés par le jeu ; on peut les couper dans les réglages) et sa **bannière** (dix-huit images dessinées par le code), affichée à la présentation et sur la carte de but.

Les 21 voitures sont rangées par gabarit, avec leur photo. Le reste se règle par rayon :

- **Couleurs** : dix couleurs principales par équipe, 23 couleurs secondaires et 7 finitions (vernie, métallisée, mate, chrome, satinée, nacrée, pailletée) ;
- **Dessin** : 30 dessins ;
- **Roues** : 21 jantes et 13 peintures de jantes.

Tout cela est libre dès le début. **Preset** garde six voitures préparées : on passe de l’une à l’autre, et la voiture choisie suit chaque changement. En ligne, les amis voient ta voiture avec sa peinture et ses accessoires.

**Défis du jour** (dans **Profil**) : trois objectifs tirés chaque jour, comme marquer trois buts ou réussir un but aérien. Chacun rapporte 150 points d'expérience la première fois. Ils avancent avec les matchs qui comptent au palmarès.

## Regarder un match

Dans **Régler le match**, le bouton **Regarder** lance le même match (jeu, format, niveau, stade) entre bots. Deux boutons choisissent la vue (**Télé**, **Suivi**, **Voiture**, **Dessus**) et le pilote à suivre ; à la manette ou au clavier, ce sont △ et □. Un match regardé ne compte ni au palmarès, ni pour l'expérience ou les trophées.

## À deux sur le même écran

Dans **Régler le match**, la ligne **Écran partagé** propose **2, même équipe** ou **2, face à face** (des bots complètent les équipes ; à l'Éjection, chacun joue pour soi). L'écran est coupé en deux, en haut et en bas ou côte à côte (**Découpage** ; en « Auto », côte à côte seulement sur un écran très large), et chacun a sa caméra, sa jauge de boost, sa flèche vers le ballon, ses pouvoirs et ses messages.

- Le joueur 1 joue à la manette ou au clavier ; le joueur 2 à la manette, qu'il rejoint en appuyant sur un de ses boutons. Sur téléphone ou tablette, il faut deux manettes : les boutons tactiles sont retirés.
- Une manette débranchée met la partie en attente jusqu'à son retour. **OPTIONS** des deux manettes ouvre la pause.
- Au ralenti, les deux joueurs appuient sur ✕ pour passer.
- Ces parties ne comptent pas au palmarès, et la Coupe, le Classé et le jeu en ligne restent à un joueur par appareil.

## En ligne

Depuis l'accueil, **En ligne** : choisir un pseudo, **Créer un salon**, puis **Inviter avec un lien** (le lien porte le code du salon, `?salon=CODE`). Les amis ouvrent le lien, choisissent un pseudo et rejoignent.

- De 2 à 8 joueurs, en 1v1, 2v2, 3v3 ou 4v4. Les places libres sont tenues par des bots, si l'hôte le veut.
- L'hôte choisit le jeu, le format, le niveau des bots et la durée ; ses options spéciales valent pour tout le salon.
- Arrivée en cours de match : le nouveau prend la voiture d'un bot. Si un joueur part, un bot prend sa place.
- Liaison coupée chez un invité (téléphone mis de côté, réseau qui change) : en match amical, il rejoint le salon tout seul et retrouve sa voiture.
- Messages rapides comme en solo ; le ralenti est passé quand tous les joueurs le demandent.
- Les matchs entre amis ne comptent pas pour le rang (voir Classé).

Il n'y a pas de serveur de jeu. Le service public de [PeerJS](https://peerjs.com) sert à se trouver avec le code, puis les appareils communiquent directement (WebRTC). L'appareil de l'hôte fait tourner le match ; chaque invité prédit l'action pour que ses commandes répondent tout de suite.

Limites :

- L'hôte doit garder le jeu à l'écran : un téléphone met en pause les pages cachées.
- Sur certains réseaux (données mobiles, Wi-Fi d'entreprise), la connexion passe par le relais gratuit de PeerJS, plus lent, ou échoue.
- Les joueurs d'un salon peuvent voir l'adresse IP des autres : inviter des gens qu'on connaît.

## Classé

Depuis l'accueil, **Classé** : neuf files (Duel 1 contre 1, Double 2 contre 2, Trio 3 contre 3, Basket 2 contre 2, Hockey, Pouvoirs et Alvéoles 3 contre 3, Chercheur 2 contre 2, Essai 3 contre 3), chacune avec son propre rang, de Bronze à Légende de la Ruche. Chaque rang (sauf le dernier) compte trois paliers, et chaque palier quatre divisions.

- Une **saison** dure un trimestre. À la suivante, les points reviennent doucement vers le départ et les placements sont à refaire.
- **Récompenses** : dix victoires classées à un rang (ou plus haut) débloquent sa lueur sous la voiture et son titre, rang après rang. Elles se choisissent au Garage et restent acquises.
- L’écran des statistiques montre les douze derniers matchs.

- Les dix premiers matchs d'une file sont des placements : le rang y bouge vite. Ensuite, promotions et rétrogradations.
- Matchs de 5 minutes aux règles standard, prolongation au but en or.
- Le jeu cherche d'abord de vrais joueurs (case « Chercher de vrais joueurs »). Il n'y a pas de serveur : quelques files au nom connu sont ouvertes sur le service de PeerJS ; le premier arrivé attend, les suivants le rejoignent, les équipes sont équilibrées et les places libres tenues par des bots. Si personne ne vient au bout de 25 secondes, le match se joue contre des bots du niveau du joueur (au sommet du classement ils atteignent le niveau Champion).
- Quitter un match classé, ou fermer le jeu en plein match, compte comme une défaite. Si l'adversaire qui héberge le match s'en va, on gagne ; une coupure de réseau n'est comptée pour personne.

Limites : le rang est gardé sur chaque appareil, il n'y a pas de classement mondial et il n'est pas infalsifiable (il faudrait un serveur à nous). Avec un vrai joueur, la connexion est directe : chacun peut voir l'adresse IP de l'autre.

**Jouer** reste le match amical : il ne change pas le rang.

## Apprendre à jouer

Neuf étapes guidées, une commande à la fois, avec le bouton à presser qui clignote (environ 2 minutes, chaque étape peut être passée). Pour un nouveau joueur, le bouton est sur l'accueil ; il reste ensuite en tête de la liste Entraînement.

## Entraînement

- **Libre**, **Tirs au sol**, **Aériens**, **Arrêts**, **Voltige** (anneaux) et **Conduite** (portes).
- **Cibles** : dix ballons à placer dans l'anneau qui flotte devant le but.
- **Atelier** : en entraînement libre, « Garder ce tir » (**L3** / **F**) retient le ballon en mouvement et la place de la voiture. Jusqu'à dix tirs font un exercice, qu'un code ou un lien (`?exercice=CODE`) permet de donner à un ami. Un tir qui partait vers ton but devient un arrêt à faire.
- **Packs** : **Attaquant**, **Gardien** et **Aérien**, chacun en Facile, Normal et Expert, avec six tirs toujours identiques.

Dans les packs et les exercices de l'atelier, le ballon attend que tu démarres (gaz, nitro ou saut), et **SHARE** (« REFAIRE » au tactile) remet le tir en place. Le record compte les tirs réussis du premier coup.

## Pendant un match

Une présentation montre les deux équipes et leurs voitures pendant le survol du stade (✕ pour passer). Au but, une carte donne le buteur, la passe et la vitesse du tir.

- **Filet** : il se creuse où une voiture le heurte, ondule, se retend, et se gonfle sous le souffle d’un but.
- **Voitures** : les feux stop s’allument au freinage, les feux de recul en marche arrière, les phares de nuit et sous l’orage.
- **Pelouse** : l’herbe se couche sous les roues et le ballon, et garde la trace un instant.
- **Explosions** : un but part en boule de feu et en fumée ; une voiture démolie laisse voler ses roues et des bouts de carrosserie, et marque le sol de suie.
- **Tribunes et abords** : drapeaux, chants rythmés quand le jeu se calme, ola de temps en temps, confettis à chaque but, feu d’artifice le soir, oiseaux quand le temps est sec, photographes derrière les buts qui suivent le ballon de leur objectif, et caméra sur câbles tendus entre quatre mâts.
- **Retombé sur le toit** : la voiture ne se relève pas toute seule. ✕ la retourne d’un bond, ou bien on accélère pour la faire rouler sur ses roues (un rappel s’affiche).
- **Médailles** : première touche à l’engagement, touche aérienne ou retournée, dégagement, centre, arrêt, but aérien, de loin, à l’envers, tour du chapeau, but en or, tonneaux.
- **Commentateur** : la voix française de l’appareil annonce le coup d’envoi, les buts, les arrêts, les poteaux, la dernière minute et la fin. Sans voix française installée, il se tait ; il se coupe dans les réglages.

En fin de match, **Statistiques du match** compare les deux équipes (possession, présence dans chaque camp, tirs, arrêts, touches), détaille chaque voiture (vitesses, boost, temps en l’air, mètres parcourus) et dessine deux cartes de chaleur : tes déplacements et le ballon.

## Revoir le match

À la fin d'un match, **Revoir le match** rejoue la partie entière (les vingt dernières minutes au plus) : pause, avance et recul de 5 secondes, vitesses de ×0,25 à ×4, saut d'un but à l'autre et cinq vues (Télé, Suivi, Voiture de n'importe quel joueur, Orbite, Dessus). À la manette : ✕ pause, ○ fermer, △ vue, □ pilote ou zoom, L1 et R1 les buts, ◀ ▶ le temps, ▲ ▼ la vitesse. L'Éjection n'a pas de relecture.

## Dimensions et physique

L'arène du football et du hockey, le ballon, les vitesses, les sauts, les pirouettes et le boost reprennent les valeurs mesurées et publiées par la communauté pour le jeu de référence du genre ([RocketSim](https://github.com/ZealanL/RocketSim), [wiki RLBot](https://github.com/RLBot/RLBot/wiki/Useful-Game-Values)), à raison de 32 unités d'origine par mètre : terrain de 256 × 320 m, buts de 56 × 20 m, vitesse maximale de 72 m/s. Les places d’engagement et de réapparition (football, basket, chercheur) sont aussi celles de référence. La disposition des plots de boost, les voitures, le stade et le code sont propres à Scarabolide.

Les gestes du genre fonctionnent : demi-tour salto et « speed flip » (on annule la pirouette en poussant le stick à l’opposé), flick, wave dash, recharge de pirouette sur le ballon, aérien rapide. La physique avance à 120 Hz et l’image est calculée entre deux pas, sans saccade sur les écrans à 90 ou 120 images par seconde.

## Réglages

Les valeurs par défaut sont celles, courantes, des joueurs confirmés du genre (champ de vision 110, distance 270, hauteur 110, angle −4, sans tremblement). Sur un écran plus large que 16:9, comme celui d'un téléphone en paysage, le champ est un peu resserré pour que buts et voitures restent bien visibles. Dans **Réglages** :

- caméra, sensibilités, zones mortes, taille et opacité des boutons tactiles ;
- **Déplacer les boutons tactiles** : chaque groupe se glisse au doigt, avec une disposition pour le portrait et une pour le paysage (bouton « D’origine » pour revenir à la manette) ;
- boutons réassignables pour la manette et le tactile (saut, boost, glisse, caméra, tonneaux, gaz, frein, regard arrière) ; choisir un bouton déjà pris échange les deux ;
- taille du score et de la jauge, noms au-dessus des voitures, messages rapides ;
- volumes séparés : général, moteur et boost, public, musique des menus ;
- commentateur avec ou sans.

L'écran Match propose des options spéciales (voir Neuf jeux) ; un match ainsi modifié ne compte pas dans le palmarès.

## Caméra

- **Caméra ballon** (△) : derrière la voiture, dans l'axe du ballon. Pour un ballon haut, elle descend sous la voiture et regarde en l'air.
- **Caméra voiture** : au sol elle suit le nez et bascule avec les parois ; en l'air elle suit la trajectoire, sans tourner avec les tonneaux ni les flips.
- Les parois vitrées se laissent traverser ; la voiture reste toujours à l'écran, au-dessus de la jauge de boost.
- Un petit ballon dans la jauge de boost indique que la caméra ballon est active.
- Trois réglages tout prêts (Conseillée, Aérienne, Vue large), et au choix : bouton de caméra à maintenir, stick droit inversé.

## Manette

Au doigt, les commandes sont placées comme sur une vraie manette : L2 et R2 aux coins avec L1 et R1 dessous, croix directionnelle et stick gauche à gauche, △ ○ ✕ □ et stick droit à droite, Share et Options de chaque côté du score (au centre du panneau quand le téléphone est tenu droit).

- La croix envoie des messages rapides : une direction pour le thème, une autre pour la phrase. En entraînement libre, elle renvoie le ballon : ▲ le lance en l’air, ◀ ▶ fait une passe, ▼ le pose sur le toit.
- Share maintenu affiche le tableau des scores (nouveau ballon en entraînement libre).
- Le stick droit regarde autour ; tenu sans bouger, il regarde derrière (R3).
- Des boutons de tonneau en plus, près du pouce, s'activent dans Réglages.
- Le moteur et les chocs ont des harmoniques qu'un petit haut-parleur de téléphone rend aussi.
- Les vibrations suivent les frappes, les buts et les démolitions (téléphone Android et manette branchée).
- Dans les menus, la croix ou le stick suit la disposition à l’écran ; gauche et droite règlent les curseurs et les listes ; L1 et R1 changent d’onglet au Garage ; ✕ choisit, ○ revient en arrière (Échap au clavier).
- Une manette débranchée en plein match met la pause.

## Sur téléphone

Les menus sont faits pour un téléphone, droit ou couché : sur un écran couché et peu haut, les réglages du match sont sur deux colonnes, et le titre et le bouton Retour des écrans longs restent en haut pendant que le contenu défile.

Ouvrir le lien, puis dans le menu du navigateur « Ajouter à l'écran d'accueil » : le jeu se lance ensuite en plein écran, sans barre d'adresse (sur iPhone, c'est la seule façon d'avoir le plein écran). Après une première visite, il se lance aussi **sans réseau** (matchs contre les bots, entraînement, écran partagé) ; seul le jeu en ligne demande une connexion.

L'écran reste allumé pendant une partie et le son se coupe quand on quitte l'application. En match, tous les bruitages sont synthétisés par le code : écho du stade, foule qui gronde, chante puis explose au but, pneus qui raclent en glisse (et crissent sur le parquet), roulement différent sur l’herbe, la neige, le sable, l’eau, la glace et le parquet, un moteur différent pour chaque voiture, celui de la voiture la plus proche entendu au passage, nitro d'un rival entendu de son côté, poteau qui sonne, filet qui claque, pluie et tonnerre. La musique des menus, composée pour le jeu, démarre au premier toucher et se tait pendant les matchs. La qualité d'image se règle seule et baisse si l'image rame ; *Réglages → Afficher les images par seconde* montre ce que donne le téléphone.

## Lancer

Pages statiques, sans compilation. three.js, PeerJS (pour le jeu en ligne) et les polices viennent d'un CDN.

```bash
python3 -m http.server 8080
```

Dans une application Blazor, copier `index.html`, `style.css`, les fichiers `.js` et le dossier `stades/` dans `wwwroot/scarabolide` et créer un lien vers `scarabolide/index.html`.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `physics.js` | Arène, ballon, voitures, collisions, prédiction de trajectoire (pas fixe de 120 Hz, sans dépendance au rendu) |
| `modes.js` | Règles des modes Pouvoirs, Alvéoles, Chercheur, Aiguillon et Essai, sans dépendance au rendu |
| `eject.js` | Règles du mode Éjection : plateforme, charge, manches |
| `bots.js` | Adversaires et coéquipiers ; la table `LEVELS` règle la difficulté |
| `cars.js` | La fabrique des voitures (carrosserie, peinture, jantes, animation) et les sept premières |
| `flotte.js` | Les quatorze autres voitures du garage |
| `peintures.js` | Les couleurs et les dessins de carrosserie |
| `roues.js` | Les jantes |
| `world.js` | Le décor commun des stades : ciel, météo, orage, montagnes, public, pelouse, filets, éclairage |
| `arenes.js` | Les quinze autres stades et leurs décors ; leurs images sont dans `stades/` |
| `ambiance.js` | Drapeaux, photographes, caméra sur câbles, confettis et feu d’artifice |
| `fx.js` | Particules, traînées, explosions, post-traitement |
| `modefx.js` | Décors et effets des modes spéciaux |
| `garage.js` | Traînées, accessoires, explosions de but, niveaux et déblocages |
| `hymnes.js` | Les dix hymnes de but : notes et synthèse |
| `bannieres.js` | Les dix-huit bannières de joueur, dessinées par le code |
| `trophees.js` | Les trophées : liste, déblocages, annonce et écran |
| `input.js` | Tactile, clavier, manette et sons |
| `voix.js` | Le commentateur : ses phrases et le moment de les dire |
| `bilan.js` | Les statistiques et les cartes de chaleur de fin de match |
| `music.js` | La musique des menus : partition et synthèse |
| `camera.js` | Caméra de jeu, de ralenti et de menu |
| `duo.js` | Écran partagé : manettes des deux joueurs, deux images, affichage de chacun |
| `net.js` | Jeu en ligne : salon, invitation, synchronisation. Augmenter `NET_V` quand les messages ou la physique changent |
| `ranked.js` | Mode classé : rangs, niveau des bots, recherche d'adversaires |
| `cup.js` | La Coupe de la Ruche : équipes, tableau, résultats |
| `championnat.js` | Le Championnat : calendrier, classement, phases finales |
| `replay.js` | La bande du match et son lecteur |
| `atelier.js` | Exercices personnalisés, codes de partage et exercice de cibles |
| `packs.js` | Les packs d'entraînement : tirs, records et boutons |
| `game.js` | Match, entraînements, ralentis, menus, boucle principale |
| `tuto.js` | Le tutoriel « Apprendre à jouer » : ses étapes, ses consignes et leurs réussites |
| `manifest.webmanifest`, `icon-*.png` | Installation sur l'écran d'accueil du téléphone, en plein écran |
| `sw.js` | Hors ligne : garde le jeu et ses bibliothèques après la première visite |
| `layout.js` | Déplacement des boutons tactiles |
| `assets.js` | Ballon, encodé dans le fichier |
| `models.js` | But, filet, chalets et pelouse, construits par le code. Pour utiliser d'autres modèles, remplacer les entrées `cage`, `filet`, `chalet`, `vitres` et `turf` de `ASSETS` |

Les réglages de conduite sont dans `TUNE`, les gabarits dans `CHASSIS` (`physics.js`).

## Crédits

- Ballon : d'après « [Perfect Football / Soccer ball](https://sketchfab.com/3d-models/perfect-football-soccer-ball-b6e6a061f91c477db1a6acb6c0637dd6) » de [anDDDres](https://sketchfab.com/anDDDres), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr), recentré et compressé.
- Tout le reste (voitures, stade, buts, chalets, pelouse, sons et musique) est construit par le code.
- Moteur : [three.js](https://threejs.org) r128, licence MIT. Polices : Barlow et Barlow Condensed, licence OFL.
