# 🎮 GTA6

Un jeu en monde ouvert en 3D, jouable directement dans le navigateur, avec notre propre ville. On peut conduire des voitures et des motos, piloter des bateaux, des avions et un hélicoptère. Il y a des banques, des cafés, des épiceries, des armureries, des pharmacies, un hôtel, des stations-service, une concession, un atelier de préparation (peinture, moteur, freins, pneus, boîte), une station de taxis (le métier de chauffeur : clients en 3D, compteur, note et pourboire), des radars automatiques et le permis à points (avec une auto-école), un téléphone avec ses applis (plans, taxi, dépannage, messages, banque, photo), un hôpital, la police et l'armée. Tous nos jeux sont dans la ville : FC27, Fusion Fighters, Néo Cité, Palmera, Port Ardent, la Base Omega…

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
| `game/assets/`, `game/lib/` | le moteur 3D (Babylon.js) |
| `game/kj/`, `game/models/`, `game/palmera/`, `game/fc27/`… | les modèles 3D de nos jeux |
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
```

L'image est nette sur tous les écrans : elle n'est jamais calculée plus petite que l'écran puis agrandie (c'est ce qui la rendait floue sur téléphone). Sur un téléphone ou un écran très fin, elle est même calculée plus finement que l'écran, avec un léger filtre de netteté. En qualité « Auto », quand le jeu rame, il coupe d'abord les effets lourds et baisse la définition en dernier.

Comme dans la vraie vie, le joueur a un téléphone (bouton 📱 ou touche O). Ses applis sont branchées sur le jeu : les Plans trouvent le lieu le plus proche et tracent l'itinéraire, le Taxi t'emmène où tu veux au prix du compteur, le Dépannage arrive en cas de panne d'essence ou de casse, les Messages reçoivent les avis de contravention des radars et les sorties proposées par les copains, la Banque montre chaque opération, Échos est le fil d'actualité de la ville, et l'appareil photo enregistre tes photos (sans l'affichage du jeu) pour les publier. Tout est gardé dans le navigateur (`fusion/phone.js`).

Sur téléphone, le jeu télécharge environ 600 fichiers. Un fichier qui n'arrive pas (coupure du réseau, serveur occupé) est redemandé jusqu'à 3 fois. Si le chargement échoue quand même, la page se recharge une fois toute seule, puis un bouton « Recharger » s'affiche.
