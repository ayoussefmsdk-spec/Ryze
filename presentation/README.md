# Présentation HDJ (style « Le couloir »)

Deux fichiers autonomes, à ouvrir dans un navigateur (Chrome, Edge ou Safari), sans Internet :

- `presentation.html` : les quinze écrans du conducteur (`docs/CONDUCTEUR-PRESENTATION.md`, version 2) ;
- `presentation-courte.html` : la version de 10 minutes (écrans 1, 4, 6, 7, 8, 9, 10, 12, 13 et 15, avec la démonstration courte).

Tout est dans le fichier : dessins, polices (Inter et Kalam), animations. Seules les vidéos sont à part.

## Les vidéos

À poser dans un dossier `videos/` à côté des deux fichiers, sous ces noms exacts :

- `videos/une-matinee-sur-papier.mp4`
- `videos/la-meme-matinee-avec-hdj.mp4`
- `videos/la-meme-matinee-avec-hdj-courte.mp4` (version courte seulement)

Si un fichier manque, l'écran de titre de la vidéo s'affiche quand même et l'appui suivant passe à la suite.

## Les touches

| Touche | Effet |
|---|---|
| Flèche droite, Espace, Entrée, Page suivante (télécommande), clic | Avancer d'un appui, puis d'un écran |
| Flèche gauche, Page précédente (télécommande) | Reculer |
| S | Afficher ou masquer le sous-titre de l'écran (masqué au départ) |
| F | Plein écran |
| 1 à 9 | Aller directement à l'un des neuf premiers écrans |
| Début | Revenir au titre |

Pendant une vidéo : Espace ou clic met en pause et relance ; Flèche droite ou Page suivante saute à la dernière image ; Flèche gauche revient à l'écran de titre. À la fin, la vidéo reste sur sa dernière image : un appui passe à la suite.

L'écran courant est dans l'adresse (`#6`) : on peut rouvrir le fichier directement sur un écran.

## Avant de présenter

Essayer sur l'ordinateur et le vidéoprojecteur de la salle : le plein écran (F), le son des vidéos, la télécommande.

## Fabrication

Les deux fichiers sont produits par un petit constructeur à partir des mêmes sources (un fichier par écran, un moteur, les polices). La version courte ne diffère que par une ligne en tête du script : `const COURTE = true;`.

## Sources
Le dossier `sources/` garde de quoi régénérer les deux fichiers : `construire.js`, `src/` (moteur, style, écrans du couloir) et `ecrans/` (écrans écrits à part et personnages de l'équipe). Ces fichiers ont été écrits dans un dossier de travail temporaire : avant de relancer `node construire.js`, vérifier dans ce script les chemins des dossiers `src/` et `ecrans/` et celui des polices (paquets `@fontsource/inter` et `@fontsource/kalam`).
La livraison (dossier, PDF des écrans, PowerPoint, conducteur, zips) se fabrique avec `outils/construire-presentation.js`, écrans vidéo 8 et 12.
