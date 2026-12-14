# video/situation/ — vidéo d’ouverture « mise en situation »

Film d’animation de 1 min 56 (1920 × 1080, 60 i/s, sans son) qui ouvre la
présentation : la matinée d’Adam, 9 ans, sur papier. Cahier des charges :
`docs/VIDEO-SITUATION.md` (version 2). Personnages et chiffres fictifs.

| Fichier | Rôle |
|---|---|
| `film.html` | la page (mise en page du bandeau, des mots de la scène 8, de la question) |
| `film.js` | `CONFIG` (textes, chiffres, durées) en tête, puis tout le dessin et `window.allerA(t)` |
| `rendre.js` | rendu image par image vers ffmpeg, contrôles et livrables |

## Rendre

```sh
export NODE_PATH=$(npm root -g)
node video/situation/rendre.js --ips 24 --parallele 3   # essai (≈ 2 min)
node video/situation/rendre.js --parallele 3            # final 60 i/s (≈ 8 min)
node video/situation/rendre.js --ips 12 --de 37 --a 52  # un intervalle seulement
node video/situation/rendre.js --images 12,31.5         # quelques images fixes (JPEG)
```

Sortie par défaut : le dossier `situation/` du scratchpad de la session
(`--sortie dossier` pour en changer). Un rendu complet produit
`HDJ-ouverture.mp4` (ou `HDJ-ouverture-24ips.mp4`), `planche.jpg` (une image
toutes les 5 s), `images/` (une image par scène, texte entièrement affiché),
`pastilles/` (repères ①–⑥, version grise et pastille cochée, PNG 256 × 256
transparents), `minutage.json` (début et fin de chaque scène et de chaque
texte, vérifications : ffprobe, textes comparés au script, images uniformes,
vitesse de rendu). Aucune image du film n’est écrite sur le disque.

On peut aussi ouvrir `film.html` dans un navigateur et taper
`allerA(31.5)` dans la console pour voir l’instant 31,5 s.

## Modifier

Tout se change dans l’objet `CONFIG` en tête de `film.js`, sans toucher au dessin :

- **un texte** : `scenes[i].textes` (`l1`, `l2`) ; scène 8 : `mots`, `phrase` ;
  scène 9 : `question` (texte de référence) et `questionLignes` (coupures à l’écran).
  Garder la typographie : apostrophe ’, ` ` avant `? ! ;` et dans « »,
  ` ` avant `:` et entre un nombre et son unité. `rendre.js` compare
  chaque texte au script de `docs/VIDEO-SITUATION.md` et signale les écarts.
- **le prénom** : `prenom` (les textes l’emploient sous la forme `{prenom}`).
- **un chiffre** : `poids`, `poidsValeur`, `registreLigne`, `calcul`,
  `calculResultat`, `constantes`, `reaction`, `semaines` ; le chronomètre :
  `attente` (`[scène, secondes après le début, minutes]`) et `seuilOrange`.
- **la durée d’une scène** : `scenes[i].duree` ; le moment d’apparition d’un
  texte : `a` (ligne 1) et `b` (ligne 2), en secondes depuis le début de la
  scène. Les gestes internes d’une scène sont calés en secondes depuis son
  début : allonger une scène ajoute un temps calme à la fin ; la raccourcir
  sous la durée prévue peut couper une action.
- **les repères ①–⑥** : `pastilles` (scène, instant, point de départ à l’écran).
