# Charte de la vidéo d'ouverture (relevés sur l'original)

Relevés faits sur la vidéo fournie par l'utilisateur (1 min 56, 1920 × 1080,
30 i/s, h264 non étiqueté, donc conversion RVB ↔ YUV par défaut de ffmpeg,
BT.601). Mesures à la pipette (PIL) sur des images extraites par ffmpeg, et
image par image pour les mouvements. Coordonnées en pixels de l'image 1920 × 1080.

## Montage

| Élément | Mesure |
|---|---|
| Transition entre plans | fondu au noir linéaire : 11 images (0,367 s) d'assombrissement, **une image entièrement noire** sur la seconde ronde (13, 22, 32, 44, 53, 61, 73, 84, 93, 106 s), puis 12 images (0,4 s) d'éclaircissement |
| Sortie de la liste (106 s) | fondu plus long : 17 images (0,57 s) |
| Entrée de la liste (93 s) | fond qui remonte en 14 images |
| Caméra | zoom lent, centré, d'environ 3,5 % sur un plan de 11–12 s (≈ 0,33 %/s), en douceur ; les incrustations (étiquettes, compteur, sous-titres) ne bougent pas |
| Grain, bruit | aucun ; aplats nets |
| Vignettage | coins assombris (≈ 40 % de noir aux angles) |

Coupes retenues pour la v2 : images n° 2520 (84,000 s), 2790 (93,000 s) et
3180 (106,000 s), toutes trois entièrement noires (RVB 0, 0, 0).

## Couleurs

| Élément | Couleur |
|---|---|
| Mur, haut → bas de la cimaise | `#132a31` → `#1f3b3c` (vert-bleu sombre), éclairé au centre bas `#2b504f` |
| Lueurs chaudes (fenêtres, derrière les personnages) | orange `#ffad5c` très transparent ; mur réchauffé jusqu'à `#3a3b31` |
| Cimaise (y ≈ 663–671) | `#375b5d` |
| Sol (à partir de y = 880) | arête `#05080b`, puis `#0b1112` → `#05090b` |
| Vitres des fenêtres | centre `#f2ba6c`, bord `#c69758` (plus sombres dans la scène de perfusion : `#b98242`) ; cadre `#2d2317` |
| Liseré lumineux | `#fb9a32` |
| Orange des mots-clés | `#fd9737` |
| Infirmière : tunique | `#29a59a` (couture `#1f8a80`, badge blanc) |
| Mère : foulard / robe | `#c5946c` / `#7c4969` (dans la pénombre `#9f7956` / `#5e3851`) |
| Adam : maillot | `#f0b139` |
| Fauteuil de perfusion | dossier `#486a8f`, assise `#3f6aa0`, socle `#264262` |
| Porte / vitre / cadre | `#4d7279` / `#9ca17f` / `#0b1519` ; panneau `#cdd1d5`, croix `#cd322e`, texte `#2a3a44` |
| Papier, encres | papier `#f1ead8`, encre bleue `#24316c`, encre rouge `#c0262b` |
| Liste : fond | halo rouge centré en haut `#2c1010` → `#1b0e0e` → `#0c0c0c` |
| Croix rouge (liste, étiquettes) | `#df3632`, croix blanche |
| Pastille finale | fond `#2d1f0f`, bord `#ef9b4d`, texte `#fd9737` |
| Intertitres | fond uni `#090a0f`, texte blanc |

## Typographie (Inter Bold 700 partout, apostrophe droite ')

| Élément | Corps | Position |
|---|---|---|
| Sous-titre | 46,3 px | bandeau y = 916 → 1009 (93 px), centré, marges 36/38 px, rayon ≈ 22 px, noir `#010304` à 87 %, ligne de base y = 978 |
| Étiquette rouge | 32,2 px | pilule x = 40, y = 50 → 114 (64 px), bord rouge `#dc3732` 3 px, fond `#1e0b09` à 93 %, rond rouge Ø 40 centré (74, 82), texte à x = 107 ; deuxième étiquette 82 px plus bas |
| Compteur « Problèmes relevés : N » | 29 px | pilule bord droit x = 1880, y = 50 → 114, fond `#030a0c` à 82 %, marges 21/25 px, N en `#e33839` |
| Intertitre (« Huit semaines plus tard… ») | 80 px | centré, ligne de base y ≈ 560 |
| Titre de la liste | 62,5 px | centré, ligne de base y = 149 |
| Lignes de la liste (original, une colonne) | 44 px | croix Ø 52 à x = 444, texte à x = 522, lignes tous les 92 px (y = 250 → 710) |
| Pastille finale | 40–41 px | y = 850 → 942, centrée, séparateurs « · » |
| Notes manuscrites | Inter Bold Italic | encre bleue ou rouge sur papier crème |

Écarts mesurés après calage (texte rendu contre texte de l'original) : moins
de 0,5 % en largeur, 1 à 3 px en hauteur.

## Animations

| Élément | Mouvement |
|---|---|
| Sous-titre (entrée) | 0,43 s après l'image noire ; fondu + agrandissement 0,965 → 1 en 0,25 s ; sortie (changement de phrase) : fondu 0,27 s |
| Étiquette rouge | glisse depuis ≈ −26 px vers la droite, dépasse de ≈ +6 px puis revient (rebond), opacité en 0,27 s, posée en ≈ 0,5 s |
| Compteur | le chiffre change d'un coup, la pilule saute à × 1,13 et revient à × 1 en ≈ 0,5 s ; l'étiquette apparaît ≈ 5 images après |
| Lignes de la liste | une toutes les 26 images (0,867 s), la première 38 images après le noir ; glissement −10 → +4 → 0 px et fondu en 0,27 s ; pastille 48 images après la dernière ligne, fondu 0,47 s |
| Intertitre | fond remonte en 12 images, texte en fondu de 0,4 à 0,8 s |
| Personnages au repos | léger balancement vertical (respiration), clignement d'yeux toutes les ~3,7 s |
| Marche | jambes en ciseaux, petit rebond ; ≈ 200 px/s dans l'original |
| Bulles, étiquettes de constantes | apparition « pop » (agrandissement avec léger dépassement) |
| Lumière | halo chaud qui suit les personnages ; liseré orange du côté de ce halo |

## Personnages (échelle 1, pieds sur y ≈ 920)

- Infirmière : tête Ø 142, chignon Ø 50 à l'arrière, tunique de 200 px de haut,
  jambes noires de 22 px, sourcils blancs plats, petite bouche.
- Mère : foulard en arche de 182 px de large, visage Ø 124, robe trapézoïdale
  avec un pli plus sombre, bras fins (13 px).
- Adam : tête Ø 116 avec trois épis, maillot jaune de 125 px, jambes de 16 px.
- Visages : yeux blancs (≈ 0,115 × rayon), tournés vers où regarde le
  personnage ; bouche en arc (sourire) ou trait ; surprise = sourcils
  levés et bouche ronde.

## Musique

Nappe synthétique strictement périodique : **période 16,000 s** (corrélation
0,9996 entre t et t + 16 s, de 17 s à 106 s), quatre accords de 4 s. Deux
bruitages (tic-tac) à 22,5–31,5 s et 53–61 s ; montée finale à partir de
106 s (question finale).
