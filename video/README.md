# video/ — studio d'enregistrement des films de démonstration HDJ

Bibliothèque (`studio.js`) pour filmer l'application `app/index.html` avec les
calques de la direction artistique (`docs/VIDEO-SCENARIO.md`, § 1 et § 4) :
cartons verts avec logo sur plaque blanche, pastille de chapitre, sous-titres
« lower third », curseur à trajectoire courbe, anneau de clic, zooms nets,
rampes de vitesse, fondus, barre de progression. Sans son. Base de
démonstration **fictive** uniquement.

| Fichier | Rôle |
|---|---|
| `studio.js` | la bibliothèque (`ouvrir()` → objet studio) |
| `essai.js` | essai de ~26 s qui utilise toute l'API |
| `controle.js` | contrôle qualité d'un mp4 (ffprobe, planche, images clés, minutage, écart au scénario) |
| `scenes.js` | les scènes des films (une fonction `async (st, v)` par scène, variante `longue` ou `courte`) |
| `longue.js` | version longue (≈ 4 min 30, 10 chapitres) |
| `courte.js` | version courte (≈ 90 s, 8 plans), mêmes scènes en variante « courte » |

## Rendre les deux films de démonstration

Base vitrine `demo/vitrine.json` (31 dossiers fictifs), code `AAA111`
(Dr Y. MOUSSADDEK), horloge de la page figée au lundi 9/11/2026 10:00
(`ouvrir({ horloge })`) : le film est identique quel que soit le jour du rendu.
Le profil Chromium est jetable : la séance marquée réalisée et le dossier
fictif créé pendant le film n'existent que dans ce profil.

```sh
export NODE_PATH=$(npm root -g)
SP=/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad   # sorties hors du dépôt
node video/longue.js --ips 24                  # essai (≈ 8 min) → $SP/video/longue/
node video/longue.js                           # final 60 i/s (≈ 17 min)
node video/longue.js --segment documents       # refaire un seul chapitre (les autres sont repris)
node video/controle.js $SP/video/longue/HDJ-demo-longue.mp4
node video/courte.js --ips 24 && node video/courte.js
node video/controle.js $SP/video/courte/HDJ-demo-courte.mp4
```

Segments de la version longue : `ouverture`, `connexion`, `tableau-de-bord`,
`dossier-patient`, `nouveau-dossier`, `planning`, `documents`, `rapport`,
`securite`, `fin` ; de la version courte : `ouverture`, `tableau-de-bord`,
`dossier`, `planning`, `carnet`, `rapport`, `securite`, `fin`. Les durées
prévues par le scénario sont passées à `ouvrir({ prevu })` et contrôlées par
`controle.js` (± 10 % par segment) ; `DUREE` (barre de progression) est la
durée réelle mesurée. Après un `--segment` qui change la durée d'un segment,
rendre le film entier (le minutage des segments repris serait décalé).

Choix de mise en scène propres à ces films (voir les commentaires de
`scenes.js`) : pastille de chapitre en haut à droite (`pastille: { right: 16,
top: 72 }`) pour ne pas couvrir la marque « HDJ » du menu ; zooms par
`cadrer()` (l'élément est amené au-dessus du sous-titre avant le zoom) ; la
carte « Sauvegarde automatique sur le disque » est montrée repliée, car son
texte cite le nom technique des fichiers de sauvegarde.

## Lancer

```sh
export NODE_PATH=$(npm root -g)
node video/essai.js --ips 24              # rendu rapide (cadrage, durées)
node video/essai.js                       # rendu final à 60 i/s
node video/essai.js --segment dossier     # ne refait que ce segment (les autres sont repris)
node video/controle.js <scratchpad>/video/essai/HDJ-essai.mp4
```

Sorties (jamais dans le dépôt : `ouvrir()` refuse un dossier de sortie dans le
dépôt) : `seg-XX-nom.mp4` (un fichier par segment), le film assemblé,
`minutage.json` ; `controle.js` ajoute `planche.jpg`, `images/` et
`controle.txt` à côté du film.

Options de ligne de commande lues par `studio.arguments()` : `--ips N`,
`--segment nom` (répétable ; nom, slug ou numéro), `--sortie dossier`,
`--base fichier.json`.

## Squelette d'un scénario

```js
const studio = require('./studio');
const a = studio.arguments();
const st = await studio.ouvrir({ base: '/home/user/Ryze/demo/vitrine.json', code: 'MED001', ips: a.ips || 60,
  sortie: '/chemin/scratchpad/video/longue', dureeTotale: 270, seulement: a.seulement });
try {
  await st.segment('ouverture');
  st.cacherCurseur();
  await st.carton({ titre: 'HDJ', sousTitre: '…', lignes: ['…'], duree: 6 });
  st.montrerCurseur();
  await st.segment('connexion');
  st.chapitre(1, 'Connexion');
  await st.sousTitre('Un code personnel par soignant', 'deux niveaux d’accès…');
  await st.connexion();
  // …
  await st.segment('fin');
  await st.cartonFin({ auteurs: '…', encadrant: '…', service: '…', note: '…' });
  await st.assembler('HDJ-demo-longue.mp4');
} finally { await st.fermer(); }
```

Règles : toutes les méthodes sont `async` sauf `chapitre`, `cacherCurseur`,
`montrerCurseur` ; durées en **secondes** ; une image = un pas de temps
(`1 / ips`). Une `cible` est un sélecteur Playwright (CSS, `:has-text("…")`,
`>> nth=1`…) ou un point `{ x, y }` en pixels d'écran. Le temps du film
courant est `st.t` (s) ; la page Playwright est `st.page`.

## API

### Ouverture, segments, assemblage

- **`ouvrir(options)`** → studio. Options : `base` (chemin JSON ou `null` = démo
  intégrée, figée : `RYZE.S.dirty = true; RYZE.save()`), `code` (`'MED001'`),
  `ips` (60), `sortie`, `largeur`/`hauteur` (1920×1080), `dureeTotale` (s, pour
  la barre de progression ; absente = pas de barre), `seulement` (noms de
  segments à rendre, les autres sont repris), `pastille` (`{ left, top }` ou
  `{ right, top }` pour l'ancrer à droite ; défaut 8/8), `horloge` (date ISO :
  `Date` de la page figée par `page.clock.setFixedTime`, minuteries normales),
  `prevu` (`{ segment: secondes }`, durées du scénario recopiées dans
  `minutage.json` et contrôlées par `controle.js`), `fuseau` (ex. `'Africa/Casablanca'`), `dialogues`
  (`'accepter'` par défaut ou `'refuser'` pour `confirm()`), `qualite` (JPEG,
  90), `preset`/`crf` (`slow`/19), `interdits` (RegExp de textes interdits à
  l'écran, défaut : Ryze, undefined, NaN, [object Object]), `silencieux`.
  Profil Chromium jetable, viewport 1920×1080, thème clair, `fr-FR`, polices
  attendues.
- **`segment(nom)`** : ferme le segment en cours et ouvre `seg-XX-nom.mp4`
  (ffmpeg dédié). Une image capturée hors segment ouvre un segment `film`.
- **`finSegment()`** : termine l'encodage du segment (appelée par `segment`
  et `assembler`).
- **`assembler(nomFinal)`** → `{ film, minutage, duree }` : concat demuxer
  sans ré-encodage + `minutage.json` (segments, chapitres, sous-titres avec
  `affichage` et `complement`, cartons, zooms, rampes, textes interdits vus,
  vitesse de rendu).
- **`fermer()`** : ferme ffmpeg et le navigateur ; renvoie le bilan de rendu.

```js
await st.segment('dossier');  …  await st.assembler('HDJ-demo-courte.mp4');
```

### Cartons, chapitres, sous-titres

- **`carton({ titre, sousTitre, lignes, logo = true, duree = 3, cascade = true, entree = 0, sortie = 0.4, tailleTitre = 96, ecart = 0.3, sortieContenu, pendant })`**
  Fond `#14332E`, logo de l'établissement (`R.etab().logo`) sur plaque
  blanche (jamais sur le vert ; sans logo, la plaque est retirée), éléments en
  cascade (fondu + glissement 12 px sur 0,5 s, 0,3 s d'écart), fondu de sortie
  vers l'application. `entree` = fondu au vert. `lignes` : chaînes ou
  `{ texte, forte: true }`. `pendant(page, st)` s'exécute quand le carton
  couvre l'écran (navigation en coulisse, sans image). `sortieContenu: true`
  efface le contenu mais garde le vert.
  ```js
  await st.carton({ titre: 'HDJ', sousTitre: 'Gestion des biothérapies · Hôpital de jour', lignes: ['Unité …'], duree: 6 });
  ```
- **`cartonChapitre(numero, titre, { duree = 1.0, entree = 0.4, sortie = 0.4, logo, pendant })`** :
  fondu au vert 0,4 s + carton (numéro, titre, petit logo) ; la pastille du
  chapitre apparaît ensuite.
  ```js
  await st.cartonChapitre(3, 'Dossier patient', { pendant: async () => st.allerA('patients') });
  ```
- **`cartonFin({ mots, auteurs, encadrant, service, note, titre, titreMots, dureeMots = 6, dureeCredits = 9 })`** :
  « HDJ en quatre mots » (pastilles en cascade ; détails par défaut pour Sûr,
  Organisé, Documenté, Autonome, ou `{ mot, detail }`), puis générique avec
  logo ; se termine sur le vert.
- **`chapitre(numero, titre)`** (synchrone) : pastille « 03 · Dossier patient »
  en haut à gauche (fondu 0,3 s) ; `chapitre(null)` la retire.
- **`sousTitre(ligne1, ligne2)`** : lower third (carte `rgba(16,28,26,.88)` +
  flou, barre `#1C9C8A`, 34/22 px, entrée glissement 24 px + fondu 0,35 s).
  Remplace le précédent après sa sortie (0,25 s) : jamais deux à l'écran. Si le
  précédent est resté moins de 2,5 s, le studio filme d'abord le complément
  (noté `complement` dans le minutage). Les animations se déroulent pendant les
  actions suivantes (non bloquant).
- **`effacerSousTitre()`** : sortie 0,25 s (même garantie de 2,5 s). Un
  carton efface le sous-titre en cours.

### Curseur, clics, saisie

- **`vers(cible, duree?)`** : trajectoire courbe, ease in-out (durée auto
  0,5–1,1 s selon la distance) ; si la cible est sous la barre du haut ou
  derrière le sous-titre, défilement doux d'abord. Le survol réel (`:hover`)
  est appliqué à l'arrivée.
- **`deplacer(x, y, duree?)`**, **`survoler(cible, duree = 0.6)`**,
  **`cacherCurseur()`**, **`montrerCurseur()`**.
- **`clic({ apres = 0.15, button, clickCount })`** : anneau de clic (0,2 s)
  puis vrai clic souris au point du curseur. Pendant un zoom, un clic sur un
  élément `[data-go]` (navigation) dézoome d'abord puis retrouve la cible.
- **`cliquer(cible, opts)`** = `vers` + `clic`.
- **`naviguer(cible, { attente = 0.4 })`** : dézoom si besoin, `vers` + `clic`,
  attente de stabilité, ré-injection des calques si le document a changé,
  contrôle des textes interdits.
  ```js
  await st.naviguer('.nav [data-go="patients"]');
  ```
- **`taper(cible, texte, { rampe = true, caracteresParSeconde = 9, vitesseMax = 3, effacer, apres = 0.25 })`** :
  clic dans le champ puis frappe par `page.keyboard.type` (écouteurs de
  l'application déclenchés) ; rampe 1× → 3× → 1× (accélération sur 0,6 s,
  décélération planifiée pour finir à 1×). Un texte court n'atteint pas 3×.
  `cible = null` tape dans le champ qui a déjà le focus.
  ```js
  await st.taper('#f-q', 'Tazi', { rampe: true });
  ```
- **`appuyer(touche, apres = 0.3)`** (ex. `'Enter'`).
- **`choisir(cible, valeur, { apres })`** : `<select>` — curseur, anneau,
  focus visible, `selectOption` (la liste native n'est pas dessinée en
  headless : seul le changement de valeur se voit).
- **`connexion({ visible = true, code, rampe })`** : saisie filmée du code de
  `ouvrir({ code })` puis « Entrer » ; `visible: false` = en coulisse.

### Caméra, défilement, fondus, temps

- **`zoom(cible, echelle?, duree = 1.0)`** : zoom progressif (ease in-out)
  centré sur l'élément, échelle bornée 1–1,8 (sans échelle : ajustée à
  l'élément, ≤ 1,8). Le cadre reste dans la page (pas de bord vide), le
  curseur suit le contenu. Appliqué à `#app` et aux fenêtres `#modal-root`,
  jamais aux calques.
- **`dezoom(duree = 0.8)`** : retour à 1×.
  ```js
  await st.zoom('.dose-calculee', 1.6, 1.0); await st.attendre(2); await st.dezoom();
  ```
- **`defiler(cible | deltaY, { duree, rampe, vitesse = 650, position = 0.36, conteneur })`** :
  défilement doux du conteneur défilant de la cible (ou de celui sous le
  curseur, sinon la fenêtre). Avec une cible, son haut est amené à 36 % de la
  zone visible. `rampe` (auto au-delà de 1 400 px) : profil 1× → 3× → 1×.
  ```js
  await st.defiler(1800, { rampe: true });   await st.defiler('.courbes');
  ```
- **`attendre(duree)`**, **`images(n)`**, **`image()`** (une image).
- **`fondu(duree = 0.4, couleur = '#14332E')`** : voile vers la couleur ;
  **`retourFondu(duree)`** : retour ; **`voiler(opacite, duree, couleur)`** :
  voile à une opacité donnée. Un carton couvre et remet le voile à zéro.
- **`fonduEnchaine(duree, action)`** : image figée de l'écran (sans
  calques), `action(page, st)` en coulisse, puis l'image s'efface sur le
  nouvel écran (fondu croisé).
  ```js
  await st.fonduEnchaine(0.4, () => st.allerA('patient', { id: 'p3', tab: 'plan' }));
  ```
- **`coulisse(fn)`** : exécute `fn(page, st)` sans image ni temps qui passe.
- **`allerA(route, params)`** : `RYZE.go` sans image, caméra à 1×.
- **`evaluer(fn, arg)`** : `page.evaluate`.
- **`stable()`** : 2 `requestAnimationFrame` + polices (fait automatiquement
  avant chaque capture).
- **`verifierCalques()`** → `{ present, injections }` ;
  **`controlerTexte()`** : relève les textes interdits visibles.

## Choix techniques

- **Captures sans disque** : chaque image est une capture CDP
  `Page.captureScreenshot` (JPEG 90) écrite sur l'entrée standard de ffmpeg
  (`-f image2pipe -c:v mjpeg -i -`), avec contre-pression (`drain`). Encodage
  `libx264 -preset slow -crf 19 -pix_fmt yuv420p -movflags +faststart`.
- **Temps déterministe** : l'état des calques (curseur, sous-titre, pastille,
  carton, voile, caméra, défilement) est calculé en Node pour chaque image puis
  appliqué dans la page (`window.__studio.appliquer`, installé par
  `addInitScript` dans chaque document) ; 2 rAF + `document.fonts.ready`
  avant chaque capture.
- **Calques** : un seul conteneur `#vs-racine` (`position:fixed`,
  `pointer-events:none`, z-index maximal) ajouté à `document.body`, hors de
  `#app` : les re-rendus de `#app` (`innerHTML`) ne le touchent pas ; il est
  ré-injecté automatiquement s'il disparaît (rechargement, `body` remplacé).
  Vérifié par l'essai après navigation, carnet et document imprimable : aucune
  ré-injection nécessaire. Tous les textes passent par `textContent` ou par un
  échappement HTML (`esc`).
- **Zoom net** : `transform: translate() scale()` posé à chaque image sur
  `#app` (origine 0 0, sans `will-change` ni transition) : Chromium
  re-rastérise le texte à l'échelle courante, le texte est net à 1,6–1,8×
  (vérifié sur des images du film, pendant et après le zoom). La propriété
  `zoom` et `deviceScaleFactor: 2` n'ont pas été nécessaires. Les clics
  pendant un zoom visent `boundingBox()` (coordonnées transformées) et
  atteignent la bonne cible ; dézoom automatique avant navigation.
- **Segments** : un mp4 par segment, mêmes réglages partout, concaténés sans
  ré-encodage ; `--segment nom` rejoue tout le scénario mais ne capture que
  ce segment (les autres sont « muets » : actions jouées, images comptées,
  fichiers existants repris ; un nombre d'images différent est signalé).
- **Fichiers locaux uniquement** ; Chromium lancé sans trafic de fond.
- **Langue** : Chromium est lancé avec `LANG=fr_FR.UTF-8`, `LANGUAGE=fr` et
  `--lang=fr-FR` ; sans cela les champs date et heure natifs s'affichent à
  l'américaine (« 11/09/2026 », « 08:00 AM ») malgré `locale: 'fr-FR'`.

## Vitesse mesurée (essai, 4 cœurs)

- 60 i/s : ≈ 16 images rendues par seconde (capture ≈ 54 ms/image, encodage
  en parallèle) → un film de 4 min 30 (16 200 images) ≈ **17 min** ; la
  version courte (5 400 images) ≈ 6 min.
- 24 i/s : ≈ 13–14 images/s → 4 min 30 ≈ 8 min.
- Un segment seul se refait avec `--segment` (les autres passent en quelques
  secondes).

## Limites connues

- Les animations et minuteries **de l'application** (transitions CSS,
  messages `toast` de 4 s, recherches différées) tournent en temps réel, pas
  au temps du film : le rendu étant ~4× plus lent que le temps réel à 60 i/s,
  un message de 4 s ne reste ≈ 1 s dans le film. Pour un message à lire,
  filmer juste après l'action ou le doubler d'un sous-titre.
- La pastille de chapitre (en haut à gauche par défaut) recouvre la marque
  « HDJ » du menu (les films la placent en haut à droite) ; le sous-titre recouvre le bas gauche (pied du menu et bas du
  contenu) : `vers` fait défiler une cible située derrière, mais un zoom ou une
  capture sur cette zone doit en tenir compte. Position réglable
  (`ouvrir({ pastille })`).
- Pendant un zoom, les éléments `position: fixed` internes à `#app`
  (infobulles, menu mobile) se positionnent par rapport à `#app` ; les
  messages (`#toast-root`) ne sont pas zoomés.
- `RYZE.go` remet le défilement en haut : enchaîner les défilements après la
  navigation.
- Les listes déroulantes natives (`<select>`) et les boîtes `confirm()` ne
  sont pas dessinées en headless (les `confirm()` sont acceptées par défaut).
- La barre de progression suit `dureeTotale` : la mettre à la durée réelle
  mesurée (l'essai et `controle.js` signalent un écart).
- `controle.js` ne lit pas le texte des images : « aucun Ryze, aucun anglais »
  reste à vérifier à l'œil (le studio relève seulement les textes interdits
  présents dans le DOM visible).

## Film matinée (« La même matinée, avec HDJ », version 3)

Réponse point par point à la vidéo des problèmes « Arrêt sur image »
(`docs/VIDEO-PROBLEMES.md`) : la matinée d'Adam BOUKILI (dossier fictif
2026-00148, base `demo/matinee.json`, mardi 10/11/2026, 8 h 30) rejouée dans
l'application réelle, dans l'ordre des dix problèmes du script
`docs/VIDEO-REPONSE.md` (version 3). Version complète ≈ 2 min 52, version
courte ≈ 1 min 37, 60 i/s, musique, plus une version sans son.

| Fichier | Rôle |
|---|---|
| `matinee.js` | le scénario : segments, durées prévues, assemblage, minutage (chronomètre, problèmes, sous-titres, fondus, cadres, images à extraire), musique |
| `scenes-matinee.js` | **l'objet `CONFIG` en tête** (tout ce qui peut changer), le calque dans le style de la vidéo des problèmes, la recherche des cadres, une scène par problème |

```sh
export NODE_PATH=$(npm root -g)
SP=<scratchpad>/video/matinee-v3
node video/matinee.js --ips 12 --sortie $SP/essai      # essai rapide (≈ 3 min)
node video/matinee.js                                  # version complète, 60 i/s (≈ 13 min) → $SP/
node video/matinee.js --courte                         # version courte, mêmes scènes (≈ 7 min) → $SP/courte/
node video/matinee.js --segment reponse-5              # un seul segment (les autres sont repris)
node video/matinee.js --ips 12 --sortie $SP/essai --problemes 3,7   # mise au point de deux chapitres
node video/controle.js $SP/HDJ-matinee-v3-sans-son.mp4
```

Sorties : `HDJ-matinee-v3.mp4` (musique), `HDJ-matinee-v3-sans-son.mp4`,
`minutage.json` ; pour la courte, `courte/HDJ-matinee-v3-courte(-sans-son).mp4`,
le film court avec musique étant aussi copié à côté du film complet
(`HDJ-matinee-v3-courte.mp4`, `minutage-courte.json`). `controle.js` ajoute
`planche.jpg`, `controle.txt` et `images/` (8 images clés, plus celles que
demande le minutage : un rappel et une bascule par problème, les temps du final).

**Segments** : `ouverture`, puis pour chaque problème `rappel-N` et
`reponse-N`, puis `fin`. Chaque segment commence après une image noire et
finit sur une image noire. `minutage.json` donne pour chaque problème
(`problemes`) : `rappel` (début), `noir` (l'image noire entre le rappel et la
réponse), `reponse`, `bascule` (passage au vert), `fin`. Un montage alterné
(scène de la vidéo des problèmes, puis `reponse-N`) s'assemble donc sans rien
refaire.

**Le rappel** : l'image figée et grise du problème, plein écran, avec son
étiquette rouge au centre. Les images viennent de la vidéo des problèmes :
`arret-01.png` … `arret-10.png` (1920 × 1080, la scène seule), dans
`CONFIG.rappel.dossier` (par défaut `$SP/arrets/`) ou `--arrets dossier`. Une
image absente est remplacée par un carton sombre provisoire. Quand les images
arrivent, seuls les dix rappels sont à refaire :

```sh
node video/matinee.js --rappels --arrets <dossier>            # reprend les autres segments du rendu précédent
node video/matinee.js --courte --rappels --arrets <dossier>
node video/matinee.js --arrets <dossier> && node video/matinee.js --courte --arrets <dossier>   # si les segments n'existent plus
```

`--arrets-gris` pose le filtre `CONFIG.rappel.filtreEssai` (essai avec des
images en couleur). Position de l'étiquette : `CONFIG.rappel.etiquette`.

**Changer le film sans toucher aux scènes** — `CONFIG` :
- `problemes` : la liste, dans l'ordre, de `{ scene, etiquette, sousTitre:
  [ligne 1 avec *mots orange*, ligne 2] }` (`sousTitre2` : second temps du
  chapitre 8 ; `sousTitreCourt` : version courte). `etiquette` = texte exact
  de la vidéo des problèmes. Scènes : `planning`, `journee`, `dose`,
  `decision`, `archives`, `temps`, `critiques`, `controles`, `constantes`,
  `famille` (chacune se remet dans le bon état pendant le noir) ;
- `jauge` : la jauge de risque dans la pastille du compteur (mot, nombre de
  crans, taille, couleurs de l'ambre au rouge, `position` : `'cote'` ou
  `'dessous'`, `affichee`). Pleine au début, un cran de moins par problème
  résolu ; son dessin sera aligné sur celui de la vidéo des problèmes ;
- `bandeau` : bandeau sombre du haut pendant les plans de l'application
  (`affiche: false` = incrustations flottantes) ;
- `decision` (texte de la note du médecin, chapitre 4), `refus` (séance
  déplacée au chapitre 1), `saisie` (poids, lot, constantes) ;
- `sousTitreTemps(s)` : sous-titre du chapitre 6, écrit d'après la valeur
  mesurée du chronomètre ; `chrono`, `compteur`, `ouverture`, `fin` (liste et
  pastille verte, comparaison des temps, phrase miroir, phrase finale) ;
- `versions` : durées du rappel, de l'ouverture, sous-titre minimal et
  durées prévues par segment, pour `complete` et `courte` ; `couleurs`.

**Calque** (`#vm`, dans `#vs-racine`, jamais zoomé), recalculé en Node à
chaque image : bandeau du haut, étiquette rouge « ✕ » qui bascule au vert
« ✓ », compteur « Problèmes résolus : N / 10 » avec la jauge « Risque »,
chronomètre, sous-titre (Inter Bold 46,3 px, mots-clés orange), halo orange,
cartons, fondus au noir (0,367 s, une image noire, 0,4 s). Les images d'arrêt
sont chargées une fois dans la page puis affichées sous le calque.

**Cadres** : `chercherCadre` relève les textes visibles de l'application,
puis déplace le cadre demandé jusqu'à ce qu'aucune incrustation (chronomètre,
message, et sans bandeau l'étiquette et le compteur) ne coupe un texte : dessous
en entier, ou à côté. Le sujet à garder reste entièrement visible. Chaque
cadre et le contrôle fait à la bascule sont notés dans `minutage.json`
(`cadres`, `coupe` = surface de texte coupée). Sujets en grand (1,8×, 1,85×
pour une fenêtre sur toute la largeur : `CONFIG.zoomMax`, lu par
`controle.js`), bords nets (carte entière, ou calée sur un bord).

Le **chronomètre** compte le temps du film (numéro d'image / ips) du premier
écran de l'application (réponse 1) à la bascule de la scène `temps`
(chapitre 6) : rappels compris, aucune rampe de vitesse, aucun fondu enchaîné
pendant ce temps (les changements d'écran s'y font par des clics filmés ;
chaque scène se remet seulement dans le bon état pendant le noir de son
rappel). Valeur lue au rendu (sous-titre du chapitre 6, carton final,
`minutage.json`). Il quitte l'image après son arrêt.

Doses : la base est construite pour qu'une seule dose soit à l'écran avant la
pesée (dernier poids 25 kg, dose prévue 125 mg) ; 140 mg n'apparaît qu'avec
28 kg, et l'application écrit alors « prévu : 125 mg · écart de plus de
10 % ». Entre deux chapitres la fenêtre de séance est fermée : après le
chronomètre (chapitres 7 et 9) le poids du jour est retapé hors champ avant le
fondu ; au chapitre 6 il est retapé à l'image.

Ajouts facultatifs à `controle.js` pour ce film : `fondusNoir` (noirs voulus),
`zoomMax`, `images` (images supplémentaires à extraire).
Rien de l'application n'est retouché à l'image ; seuls les messages
(toasts) sont masqués, leur durée dépendant de la vitesse de rendu.
