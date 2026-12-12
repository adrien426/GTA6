# GTA6

Un jeu en monde ouvert en 3D qui marche dans le navigateur, avec notre propre ville. On peut conduire des voitures et des motos, piloter des bateaux, des avions et un hélicoptère. Il y a des banques, des cafés, des épiceries, des armureries, un hôpital, la police et l'armée. Tous nos jeux sont dans la ville : FC27, Fusion Fighters, Néo Cité, Palmera, Port Ardent, la Base Omega…

## Jouer

- **Version officielle** (branche `main`) : https://adrien426.github.io/GTA6/
- **Aperçus des branches en cours** : https://adrien426.github.io/GTA6/preview/
  - Chaque branche a son lien : `https://adrien426.github.io/GTA6/preview/<branche>/`

## Comment on travaille

1. On ne modifie jamais `main` directement : chaque nouveauté se fait sur une branche.
2. À chaque `git push`, le workflow **Pages** (onglet *Actions*) publie la branche sous `/preview/<branche>/`. Le lien marche une à trois minutes après l'envoi.
3. Quand l'aperçu est bon, on met la branche dans `main`. Le lien officiel se met à jour, on supprime la branche et son aperçu disparaît tout seul.

Deux règles pour les aperçus :

- Les caractères spéciaux du nom de la branche (comme `/`) deviennent des tirets dans le lien.
- Il y a au plus 2 aperçus en ligne, et les plus anciens partent : le jeu pèse environ 230 Mo et un site GitHub Pages ne doit pas dépasser 1 Go.

### Réglage à faire une seule fois

Ouvre **Settings → Pages → Build and deployment**, puis règle :

- **Source** : *Deploy from a branch*
- **Branch** : `gh-pages`, dossier `/ (root)`

Clique sur **Save**.

## Dossiers

- `game/` : le jeu, publié tel quel, sans compilation.
  - `index.html` : la page d'entrée.
  - `fusion/` : les modules du monde : ville, habitants, économie, circulation, conduite, ciel et météo…
  - `assets/` : le moteur 3D (Babylon.js).
  - `kj/`, `models/`, `palmera/`, `fc27/`… : les modèles 3D.
- `tools/` : des tests automatiques dans un vrai navigateur (Playwright).
- `.github/` : le workflow de publication sur GitHub Pages.

## Tester sur son ordinateur

```sh
cd game
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000/ dans le navigateur.

Les tests ont besoin de Node.js et de Playwright. Ils mettent leurs captures dans `qa/`, que git ignore.

```sh
node tools/probe_eco.js eco1 8825   # l'économie : banques, magasins, hôpital, braquages
node tools/qa_world.js              # tour du monde : repères, lieux, ponts, sol
node tools/probe_final.js           # tour complet avec captures
```
