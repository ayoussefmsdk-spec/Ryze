# Vidéo des problèmes — « Arrêt sur image »

Film d'animation de la vidéo d'ouverture (script : `docs/VIDEO-PROBLEMES.md`, charte : `video/ouverture/CHARTE.md`).
Une page SVG (`index.html`) dessine l'image du film à l'instant `t` ; `rendre.js` la photographie image par image.
Aucune vidéo, aucun son, aucune image dans le dépôt : les sorties vont dans un dossier donné à la commande.

| Fichier | Rôle |
|---|---|
| `config.js` | `CONFIG` : tous les textes, chiffres et durées. Rien de cela dans les scènes. |
| `moteur/` | courbes et canaux, squelette, personnages, décors, affichages permanents. **On n'y touche pas pour écrire une scène.** |
| `scenes/sceneNN.js` | une scène par fichier. |
| `arrets/` | l'arrêt sur image : `interface.js` (le contrat) et un fichier par traitement (`sobre`, `cliche`, `gros-plans`). |
| `film.js` | régie : montage, horloge de l'arrêt, affichages. `son.js` : musique et bruits. `controle.js` : mesure des à-coups. |

## Rendre
```bash
export NODE_PATH=$(npm root -g)
node video/problemes/rendre.js --images 2.1,10.05 --dossier <sorties>                       # images fixes (essais/)
node video/problemes/rendre.js --origine <vidéo du médecin.mp4> --sortie <sorties>/film.mp4 # film avec le son
#   --traitement sobre|cliche|gros-plans (défaut : CONFIG.traitement) · --sans-son · --ips 30 pour un essai
node video/problemes/controle.js                                                             # à-coups des articulations (« <<< » = à regarder)
```
`--origine` est la vidéo fournie par le médecin : on n'en reprend que la nappe musicale.

## Écrire une scène
1. **Déclarer** dans `config.js` : `CONFIG.scenes.sNN = { duree, heure, problemesAvant, probleme, gel, sousTitres: [{ de, a, texte }], … }`
   plus tous les textes de la scène (bulles, écrits, pastilles) ; ajouter `'sNN'` à `CONFIG.film` et la balise `<script>` dans `index.html`.
   Mots-clés orange entre `**`. Sans arrêt dans la scène : ne pas mettre `gel` ni `probleme`.
2. **Écrire** `scenes/sceneNN.js` sur le modèle de `scene07.js` : `window.SCENES.sNN = function (cfg) { … return { defs, fond, persos, image(t) }; }`.
   - `defs: D.defs()`, `fond: D.salle()` (décor fixe), `persos` (pour `controle.js`).
   - `image(t)` rend `{ svg, camera: { x, y, zoom }, visages, objet, affichages }`. `svg` = tout ce qui bouge, du fond vers l'avant.
   - **`t` est le temps d'action** : il s'arrête pendant l'arrêt. La scène ne s'occupe jamais de l'arrêt ; tous les `de`/`a` de `CONFIG` sont dans ce temps.
3. **Déclencher l'arrêt** : c'est `gel` (secondes) dans `CONFIG`. La scène fournit seulement, à chaque image :
   - `visages: [perso.tete(t), …]` (de gauche à droite) ; `[]` s'il n'y a personne ;
   - `objet: { x, y, l, h, contour: [[x, y]…], caches: [[[x, y]…]…] }` : rectangle et contour de l'objet en cause, et ce qui le recouvre (`D.coins()` donne les coins d'une feuille).
   Finir les expressions de réaction 0,05 s avant `gel` ; pas de clignement 0,4 s avant. Placer visages et objet entre y = 200 et y = 730, et rien d'important sous y = 780 (l'étiquette s'y pose).
   Un objet laissé dans l'ombre avant l'arrêt : `D.penombre(…)` par-dessus ; à l'arrêt, sa copie en couleur en sort toute seule.
4. **Affichages** : sous-titres, étiquette, compteur et horloge sont posés par la régie d'après `CONFIG`. Une scène peut demander
   `affichages: { mention: { texte, opacite }, horloge: opacité }` (retour en arrière). Repère du monde : 1920 × 1080, marge de 140 px autour ; sol à y = 880, pieds à y = 915.

## Poser un personnage
```js
const inf = M.personnage('infirmiere', { x: 1186, y: 694, tour: -1, face: -1, pGx: 1164, pGy: 915, pDx: 1206, pDy: 915, mainD: [1000, 500] });
inf.bouger(1.0, 0.6, { penche: -8, mainD: [994, 590] }, { courbe: C.geste({ ant: 0.05, dep: 0.04 }) });   // de 1,0 s, en 0,6 s
inf.regarder(2.3, 0.4, { face: 1, leve: 0.1 });      // les yeux partent, la tête suit (clignement si demi-tour de tête)
inf.tenir('D', 2.0, 3.5, [994, 600]);                // main accrochée à un point (fixe ou fonction du temps)
inf.cligner(2.9);   med.marcher(1.2, 1.6, 1565, 6);  // marche : 60 à 80 px et 0,25 s au moins par pas
// dans image(t) : s += inf.svg(t) ;  inf.os(t).bD.M = position de la main droite ;  inf.tete(t) pour `visages`
```
- Personnages : `infirmiere`, `medecin`, `maman` (assise), `adam` (assis). Debout : bassin à y = 694, donner les pieds `pGx…pDy`.
- Canaux : `x, y` (bassin), `penche` (buste, degrés), `tour` (−1 profil gauche, 0 face, 1 profil droit), `epaules` ; tête `face` (−1 à 1), `leve`, `teteA`, `teteX, teteY` ;
  visage `oeil, sourcil, sourcilA, sourcilO, boucheL, boucheO, boucheC, parle` ; bras `eG, cG, eD, cD` (degrés) ou cibles `mainG, mainD` ; pieds.
- G et D = gauche et droite **à l'écran**, personnage de face. De profil gauche, le bras qui agit devant le buste est `D` ; de profil droit, c'est `G`.
- Les mouvements d'un même canal se donnent **dans l'ordre du temps** (une erreur le signale). Un mouvement en interrompt un autre sans saut.
- Sobriété : `oeil` de 1 à 1,15, `sourcil` de 0 à 5 ; `face` et `regarder()` suffisent pour tourner la tête.

## Limites connues
- Tourner le **corps** (`tour` de −1 à 1) reste un artifice : les épaules glissent. Préférer une mise en place sans demi-tour (tête seule), comme la scène 7.
- Mains sans doigts ; `maman` et `adam` n'existent qu'assis ; décors disponibles : la salle de perfusion (`moteur/decor.js`).
