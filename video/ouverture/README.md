# video/ouverture/ — vidéo d'ouverture, version 2

La vidéo d'ouverture fournie par l'utilisateur (1 min 56) est gardée telle
quelle ; on y ajoute quatre problèmes (7 à 10) et une liste récapitulative de
dix lignes, dans le même style. Personnages et chiffres fictifs. La vidéo
d'origine n'est **pas** dans le dépôt : on donne son chemin au rendu.

| Fichier | Rôle |
|---|---|
| `scenes.html` | la page de dessin (SVG 1920 × 1080) |
| `scenes.js` | `CONFIG` (textes, durées) en tête, puis le dessin et `window.allerA(t)` |
| `rendre.js` | rendu image par image, assemblage avec l'original, musique, contrôles |
| `CHARTE.md` | couleurs, tailles, animations relevées sur l'original |

## Refaire le rendu

```sh
export NODE_PATH=$(npm root -g)
node video/ouverture/rendre.js /chemin/vers/original.mp4 --sortie /dossier/de/sortie   # ≈ 10 min
node video/ouverture/rendre.js --images 7.5,14.1,41 --sortie /dossier                  # quelques images fixes
```

Sortie : `HDJ-systeme-actuel-v2.mp4` (2 min 28, 1920 × 1080, 30 i/s, h264
CRF 16, AAC), `planche.jpg` (une image toutes les 4 s), `images/`,
`comparaisons/` (original à gauche, v2 à droite), `minutage.json` (plans,
raccords, contrôles d'identité des images reprises, niveaux sonores).

Montage : [original 0 → 84 s] + [intertitre « Et ce n'est pas tout… » et
vignettes 7 à 10, 29 s] + [original 84 → 93 s] + [liste refaite, 16 s] +
[original 106 → 116 s]. Les coupes tombent sur les images noires des fondus.
La musique d'origine a une période de 16 s : on insère deux périodes (32 s) à
84 s, si bien que la montée finale reste calée sur la question. **La durée
ajoutée doit rester égale à 32 s** (`rendre.js` s'arrête sinon) : si l'on
allonge une vignette, raccourcir d'autant une autre.

Pour voir un instant dans un navigateur : ouvrir `scenes.html`, puis taper
`allerA(7.5)` dans la console (frise : séquence ajoutée de 0 à 29 s, liste
de 29 à 45 s).

## Changer un texte

Tout est dans l'objet `CONFIG` en tête de `scenes.js` :

- **intertitre** : `intertitre.texte` ;
- **vignettes** (`vignettes[0]` à `[3]`) : `sousTitre` (mots en orange entre
  `*astérisques*`), `etiquette` (étiquette rouge et ligne de la liste
  correspondante à garder identiques), et les textes du dessin :
  `balance`, `feuille`, `calcul` ; `poche`, `papillon` ; `ligne`, `noms`,
  `plaque`, `heures` ; `panneau`, `questions` ;
- **moment** d'apparition de l'étiquette et du compteur : `etiquetteA`
  (secondes depuis le début de la vignette) ;
- **liste** : `liste.titre`, `liste.colonnes` (deux colonnes de cinq),
  `liste.pastille`. La taille du texte s'ajuste seule pour tenir en largeur.

Typographie : apostrophe droite `'` comme l'original, espace avant `:` et `?`.
