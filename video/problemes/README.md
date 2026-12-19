# Vidéo des problèmes — « Arrêt sur image »

Film d'animation de la vidéo d'ouverture. Script : `docs/VIDEO-PROBLEMES.md`. Charte : `video/ouverture/CHARTE.md`.
Une page SVG (`index.html`) dessine l'image du film à l'instant `t` ; `rendre.js` la photographie image par image.
Aucune vidéo, aucun son, aucune image dans le dépôt : les sorties vont dans un dossier donné à la commande.

| Fichier | Rôle |
|---|---|
| `config.js` | `CONFIG` : tous les textes, chiffres et durées, scène par scène. Rien de cela dans le code des scènes. |
| `scenes/sceneNN.js` | **une scène par fichier**. Écrites : `scene07`, `scene11`, `scene12`. `catalogue.js` : planche de la bibliothèque. |
| `moteur/` | courbes, squelette, personnages, décors, affichages, carton d'attente. **On n'y touche pas pour écrire une scène.** |
| `arrets/` | l'arrêt sur image : `interface.js` (le contrat) et un fichier par traitement (`sobre`, `cliche`, `gros-plans`). |
| `film.js` | régie : enchaîne `CONFIG.film`, fondus au noir, horloge de l'arrêt, compteur, jauge, heure, images figées. |
| `son.js`, `rendre.js`, `controle.js` | son du film entier ; rendu ; mesure des à-coups. |

## Rendre
```bash
export NODE_PATH=$(npm root -g)
cd video/problemes
node rendre.js --scenes s03 --images 1.5,4.2 --dossier <sorties>          # images fixes de MA scène (dans <sorties>/essais)
node rendre.js --scenes s03 --ips 30 --sans-son --sortie <sorties>/s03.mp4 # ma scène seule, en essai
node rendre.js --origine <vidéo du médecin.mp4> --sortie <sorties>/film.mp4 # le film entier avec le son (60 i/s)
node rendre.js --arrets <sorties>/arrets                                   # arret-01.png … arret-10.png : scène seule, grise, rapprochée
node rendre.js --scenes catalogue --images 0.5,1.5,2.5,3.5,4.5 --dossier <sorties>   # la bibliothèque en cinq planches
node controle.js                                                           # à-coups des articulations, scène par scène (« <<< » = à regarder ; au-delà de 6 px par image², corriger)
```
Options : `--traitement sobre|cliche|gros-plans` (défaut : `CONFIG.traitement`). `--origine` est la vidéo fournie par le médecin : on n'en reprend que la musique.

## Écrire une scène : les règles
1. **Un fichier** `scenes/sceneNN.js` (`scene00` à `scene12`, `scene08b`) qui déclare `window.SCENES.sNN` (`s00`…`s12`, `s08b`), et **une ligne** `<script src="scenes/sceneNN.js">` dans `index.html`. Tant que le fichier manque, la régie met un carton d'attente : le film entier se rend toujours.
2. **`CONFIG.scenes.sNN` existe déjà** (durée, heure, `gel`, `probleme`, sous-titres du script). Y ajouter les textes propres à la scène (bulles, écrits, noms, pastilles) et les lire par `cfg`. **Aucun texte, aucune durée de montage dans le code.** Les sous-titres, l'étiquette, le compteur, la jauge et l'horloge sont posés par la régie : la scène ne les dessine pas.
3. **`duree` est le temps d'action** : la durée du script moins 2,8 s s'il y a un arrêt. Tous les instants (`de`, `a`, `gel`) sont dans ce temps, qui s'arrête pendant l'arrêt. La scène ne s'occupe jamais de l'arrêt lui-même.
4. La fabrique rend `{ defs, fond, persos, image(t) }` :
   - `defs: D.defs()` ; `fond` : le lieu, fixe (`D.salle()`, `D.couloir(…)`, `D.accueil()`, `D.archives()`, `D.salleAttente()`, `D.uni()`, `D.grosPlan()`) ; `persos: { nom: perso }` pour `controle.js`.
   - `image(t)` rend `{ svg, camera: { x, y, zoom }, visages, objet, affichages }`. `svg` : tout le reste, **du fond vers l'avant** (l'ordre d'écriture est l'ordre de profondeur).
5. **Pour l'arrêt** (`gel` dans `CONFIG`), fournir à chaque image :
   - `visages: [perso.tete(t), …]`, de gauche à droite (`[]` sans personnage) ;
   - `objet: { x, y, l, h, contour: [[x, y]…], caches: [[[x, y]…]…] }` : rectangle et contour de l'objet en cause, et ce qui le recouvre. Deux objets (scène 3) : `contour` = liste de deux contours, `x, y, l, h` = le rectangle qui les englobe. `D.coins(x, y, l, h, angle)` donne les coins d'une feuille, `D.agendaLigne()` une ligne d'agenda.
   - Geste interrompu : l'arrêt tombe pendant le geste, pas après. Expressions de réaction finies 0,05 s avant `gel`, pas de clignement dans les 0,4 s qui précèdent. Visages attentifs (`oeil` ≤ 1,15, `sourcil` ≤ 5) : l'équipe fait son travail, personne ne commet d'erreur.
   - `garder: { x, y, l, h }` (facultatif) : zone qui doit rester entière à l'écran pendant l'arrêt (un grand tableau, un mur de points) ; le rapprochement s'y limite.
   - Visages et objet entre y = 200 et y = 730 ; rien d'important sous y = 780 (l'étiquette s'y pose) — le cadrage de l'arrêt remonte de lui-même un objet qui descendrait plus bas. Un objet laissé dans l'ombre : `D.penombre()` par-dessus ; à l'arrêt sa copie en couleur en sort seule.
6. Repère du monde : 1920 × 1080, marge de 140 px autour. Sol à y = 880, pieds à y = 915. Caméra : avancée lente (`zoom` de 1 à 1,02), mouvements par `Canal` et `C.tresDoux`.
7. `affichages` (facultatif) : `{ compteur: 0…1, horloge: 0…1, heure: '9 h 20', mention: { texte, opacite } }` (`heure` remplace celle de `CONFIG` pour cette image : scène 6, l'heure suit l'horloge murale).
   - La jauge de risque allume un cran par problème relevé ; `jauge: n` dans `CONFIG.scenes.sNN` impose le nombre de crans allumés après l'arrêt de cette scène (scène 8 bis : `jauge: 10`, rouge plein, qui reste ensuite).
8. Ce qui manque à la bibliothèque : l'écrire **dans le fichier de la scène** (fonction locale qui rend du SVG), et le signaler. Français partout, noms fictifs, aucun nom ni logo d'hôpital.

## Exemple minimal
```js
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, avance, Canal } = M;
  window.SCENES = window.SCENES || {};
  window.SCENES.s05 = function (cfg) {                       // cfg = CONFIG.scenes.s05
    const GEL = cfg.gel, DOSSIER = [820, 560];
    const inf = M.personnage('infirmiere', { x: 1500, y: 694, tour: -1, face: -1, pGx: 1478, pGy: 915, pDx: 1522, pDy: 915 });
    inf.marcher(0.3, 1.8, 1020, 6);                          // elle arrive : 6 pas en 1,8 s
    inf.bouger(2.2, 0.6, { penche: -6, mainD: [870, 600] }, { courbe: C.geste({ ant: 0.05, dep: 0.04 }) });   // la main au dossier
    inf.regarder(GEL - 0.5, 0.3, { leve: -0.3 });            // elle regarde les feuilles tomber
    const zoom = new Canal(1); zoom.vers(0, cfg.duree, 1.02, C.lin);
    return {
      defs: D.defs(), fond: D.archives(), persos: { infirmiere: inf },
      image(t) {
        let s = D.dossierEpais(DOSSIER[0], DOSSIER[1], -6) + D.cascade(DOSSIER[0], DOSSIER[1] + 80, t - (GEL - 0.45), 7);
        s += D.halo(inf.os(t).H[0], 470, 340, 0.3) + inf.svg(t);
        return { svg: s, camera: { x: 960, y: 540, zoom: zoom.val(t) }, visages: [inf.tete(t)],
          objet: { x: 740, y: 450, l: 170, h: 220, contour: D.coins(DOSSIER[0], DOSSIER[1], 170, 220, -6), caches: [] } };
      },
    };
  };
})();
```

## Ce qui est disponible
Tout est montré par `scenes/catalogue.js`, qui sert aussi d'exemple d'appel. `M = window.MOTEUR`, `D = M.decor`, `C = M.C`.

**Personnages** — `M.personnage(nom, pose, reglages)` ; `perso.svg(t)` le dessine, `perso.os(t)` donne ses points (`H` tête, `N` cou, `bG.M` et `bD.M` mains), `perso.tete(t)` son visage pour l'arrêt.
| Nom | Bassin `y` | Remarques |
|---|---|---|
| `infirmiere`, `medecin` (lunettes, blouse, stéthoscope) | 694 | debout ; donner les pieds `pGx, pGy, pDx, pDy` (± 22 px autour de `x`, `y` = 915) |
| `maman-debout`, `maman-sara-debout` | 706 | pieds à ± 16 px |
| `adam-debout`, `sara-debout` | 765 | pieds à ± 11 px |
| `maman`, `maman-sara` | 772 | assises sur `D.chaise(x)`, tournées vers la droite ; vers la gauche : `D.miroir(x, D.chaise(x) + p.svg(t))` |
| `adam`, `sara` | 752 | assis dans le fauteuil : `penche: -9, teteX: -6, pliG: 1, mainG: [x + 50, 738]`, puis `p.tenir('G', -9, 99, [x + 50, 738], 0)` |

Adam : épis, maillot jaune. Sara : couettes, robe corail. Sa maman : chignon haut, robe verte, collier (la maman d'Adam : foulard, robe prune).
Le liseré orange se règle par `reglages` : `{ lisere: [-7, -3] }` (du côté de la lumière).

**Mouvements** (temps en secondes d'action ; pour un même canal, dans l'ordre du temps)
- `p.bouger(t0, duree, { canaux… , mainG|mainD: [x, y] }, { courbe })` : pose clé ; le buste entraîne l'épaule puis le coude.
- `p.regarder(t0, duree, { face, leve, teteA })` : les yeux partent, la tête suit. `p.cligner(t)`. `p.tenir('G'|'D', t0, t1, [x, y] ou fonction)` : main accrochée.
- `p.marcher(t0, duree, x, pas)` : 60 à 80 px et 0,25 s au moins par pas ; personnages debout seulement.
- Canaux : `x, y, penche, tour` (−1 profil gauche, 0 face, 1 profil droit), `epaules` ; tête `face, leve, teteA, teteX, teteY` ; visage `oeil, sourcil, sourcilA, sourcilO, boucheL, boucheO, boucheC, parle` ; bras `eG, cG, eD, cD` ; pieds.
- G et D = gauche et droite **à l'écran**. De profil gauche, le bras qui agit devant le buste est `D` ; de profil droit, `G`.
- Courbes : `C.doux`, `C.lent`, `C.pose`, `C.tresDoux` (caméra), `C.geste({ ant, dep })` (anticipation, dépassement), `C.ressort()`, `C.depasse()`, `C.arrivee`.

**Mains et objets tenus** — `M.objetTenu(perso.os(t).bD, type, options)`, à écrire juste après `perso.svg(t)` :
`'doigt'` (index tendu), `'stylo'` (`couleur`), `'tube'` (`plein`, `texte`), `'feuille'` (options de `D.feuille`, `l`, `h`, `angle`), `'registre'` (porté), `'papier'` (`texte` ; `rentre` de 0 à 1 : il disparaît dans la poche).

**Lieux et meubles** (`moteur/decor.js`)
- Lieux : `D.salle()`, `D.couloir('Hôpital de jour')`, `D.accueil()`, `D.archives()`, `D.salleAttente()`, `D.uni(couleur)` ; briques `D.mur()`, `D.fenetre(x, y)`, `D.panneau(x, y, texte)`.
- Perfusion : `D.fauteuilDossier()`, puis l'enfant, puis `D.fauteuilAssise()` ; `D.potence(texte, goutte)`, `D.tubulure(main, ecart)`, `D.molette(roue)`, `M.pansement(os, 'G')`. Second fauteuil : `D.decale(560, 0, …)` autour de `sara`.
- `D.chaise(x)`, `D.bureau(x, l)` (ce qui est dessiné avant lui passe derrière), `D.tablePieds()` et `D.tablePlateau()`, `D.chariot(x)`, `D.tube(x, y, texte, plein)`, `D.balance(x, '28 kg')` (plateau à y = 872), `D.horlogeMurale(x, y, heures, minutes)`.
- Porte vitrée : `D.porteFond(x)`, puis le personnage derrière la vitre, puis `D.porteDevant(x, 'Consultation', ouverture)`.
- Archives : `D.rayonnages(x0, x1)`, `D.dossierEpais(x, y, angle)`, `D.cascade(x, y, t, n)` (feuilles qui tombent).
- Papier : `D.feuille(x, y, l, h, angle, { lignes, couleur, ecrit, gribouillis, teinte })`, `D.plume()`, `D.coins()`.
- Lumière : `D.halo(x, y, r, force)` derrière un personnage, `D.penombre(x, y, rx, ry, force)`, `D.voile(force)` (retour en arrière), `D.rougeur()`.
- Raccords : `D.posteDossier(lignes)` (le bureau du dossier de la scène 7, à sa place, avec ou sans la feuille rouge), `D.derriereVitre(x, svg)` (ce qu'on voit par la vitre de `D.porteDevant(x)`), `M.objetTenu(bras, 'papier', { echelle })`.
- Bulles et pastilles (dans le monde) : `D.bulle(x, y, l, h, [lignes], pointe, echelle, opacite)`, `D.pastille(x, y, texte, echelle, opacite)`.
- Outils : `D.decale(dx, dy, svg)`, `D.agrandi(cx, cy, k, svg)`, `D.miroir(x, svg)`, `D.riche('texte **orange**')`.

**Gros plans plein écran** (modèle : `grosPlan()` de `scene07.js`) — fond `D.grosPlan()`, puis :
`D.agenda(cx, cy, k, { jour, lignes: [{ heure, lieu, noms }], surligne })` et `D.agendaLigne(cx, cy, k, i)` ; `D.registre(cx, cy, k, { page, tourne })` (double page, page qui se tourne) ;
feuille de dose ou de constantes : `D.agrandi(cx, cy, k, D.feuille(0, 0, l, h, angle, { lignes, couleur: '#24316c', ecrit }))` ; `D.mainGrosPlan(x, y, { stylo: couleur })` (sans `stylo` : un doigt).

**Régie** (troisième argument de la fabrique) : `regie.traitement` ; `regie.figes()` → `[{ numero, id, camera, objet, etiquette }]`, les dix images figées, à dessiner par `<use href="#id">` (voir `scene12.js`).

## L'arrêt et ses traitements
Contrat complet en tête de `arrets/interface.js`. Les scènes n'en savent rien : elles donnent `visages` et `objet`. Un arrêt silencieux (8 bis) se déclare dans `CONFIG` : `son: { silence: { de, a }, arretSilencieux: true }` : la musique s'y adoucit sans jamais s'arrêter (`CONFIG.son.adoucissement`).

## Limites connues
- Tourner le **corps** (`tour` de −1 à 1) reste un artifice : les épaules glissent. Préférer la tête seule (`face`), ou un fondu.
- Les personnages assis ne se lèvent pas : pour passer d'assis à debout, changer de personnage sous un fondu ou hors champ.
- Mains sans doigts hors `objetTenu` ; pas de marche en portant un objet à deux mains ; pas de vue de dos.
- Le mur de points de la scène 8 bis et les trois questions flottantes de la scène 10 sont à dessiner dans leur scène.
