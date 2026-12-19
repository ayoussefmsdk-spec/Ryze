# Démonstration « La même matinée, avec HDJ » — script (version 3)

> Seconde vidéo de la paire. Elle répond, **dans le même ordre et image pour image**, à la vidéo des problèmes « Arrêt sur image » (`docs/VIDEO-PROBLEMES.md`).
> Demande de l'utilisateur (18/12/2026) : une démonstration meilleure, qui réponde aux problèmes de la vidéo précédente, et un ensemble réglé sur le déroulé de la présentation (15 minutes). Le script ci-dessous est une proposition à valider par le médecin.
> Application réelle, base fictive `demo/matinee.json`, horloge figée au mardi 10/11/2026 à 8 h 30. 1920 × 1080, 60 images par seconde, sous-titres français, musique de la vidéo de l'utilisateur, version sans son.
> Règle absolue : **tout ce qui est montré est ce que l'application affiche réellement**. Aucun texte de l'application n'est retouché à l'image ; un défaut d'affichage se corrige dans l'application, pas dans le film. L'application ne fait pas tout : on ne montre pas comme résolu ce qu'elle ne fait pas (pas de messagerie, pas de rappel envoyé aux familles, pas de gestion du stock).

## 1. Ce qui change par rapport à la version 2
- **L'ordre** est celui de la nouvelle vidéo des problèmes : la matinée telle qu'elle se déroule.
- **Le rappel** : chaque chapitre s'ouvre sur l'image figée et grise du problème, tirée de la vidéo précédente, avec son étiquette rouge. C'est elle qui retrouve sa réponse, puis l'étiquette passe au vert. Les images viennent du rendu de la vidéo des problèmes : `arret-01.png` à `arret-10.png`, 1920 × 1080, la scène seule au milieu de l'arrêt (grise, rapprochée, sans étiquette, sans compteur, sans sous-titre). Tant qu'elles n'existent pas : carton sombre provisoire, chemin du dossier réglable dans `CONFIG`.
- **La jauge de risque** fait le chemin inverse : pleine et rouge au début, elle perd un cran à chaque problème résolu, à côté du compteur « Problèmes résolus : N / 10 ».
- **Trois réponses nouvelles** : la décision du médecin écrite et signée (chapitre 4), l'information critique qui se rappelle d'elle-même, sans avoir à la chercher (chapitre 7), les contrôles de tous les enfants sur toute l'année (chapitre 8).
- **Plus court** : 2 min 45 à 3 min, au lieu de 3 min 37. Une version courte de 1 min 30 à 1 min 45 est rendue avec les mêmes scènes.

## 2. Déroulé
| # | Étiquette (texte exact) | Dans la vidéo des problèmes | Ce que l'application doit montrer | Sous-titre (ligne 1 / ligne 2) |
|---|---|---|---|---|
| 0 | — | — | Carton : « La même matinée. Avec HDJ. » ; « Mardi, 8 h 30 » ; compteur à 0 / 10 ; jauge de risque pleine. | — |
| 1 | Planning tenu à la main | Deux enfants sur la même ligne de l'agenda, fauteuil 2. | Le planning du jour : un fauteuil par enfant. Une tentative de placer un second enfant sur un créneau déjà pris est refusée par l'application (montrer le refus réel). | **Un fauteuil, un enfant** / la double réservation est refusée |
| 2 | Registre papier : information difficile à trouver | Le doigt cherche dans le registre, page par page. | Tableau de bord, « Ma journée » : la ligne d'Adam (heure, molécule, dose prévue, fauteuil). Le chronomètre démarre ici, ou au chapitre 1 si c'est le premier écran de l'application. | **Tout ce qui est prévu, sur un écran** / séance, dose, fauteuil : sans chercher |
| 3 | Dose recalculée à la main | 28 kg sur la balance, « 125 mg (25 kg) » sur la feuille, calcul à la main. | Fenêtre de séance : on tape 28 kg ; 5 mg/kg × 28 kg = 140 mg ; l'écart avec la dose prévue est signalé. | **La dose se calcule au poids du jour** / 140 mg au lieu de 125 mg : l'écart est signalé |
| 4 | Aucun partage entre soignants | Le médecin est en consultation ; il répond « 140 mg » ; l'infirmière note la dose sur un bout de papier. | Ce que le médecin décide est écrit une fois, signé, daté, et vu par toute l'équipe : sa note épinglée au dossier, ou la posologie modifiée avec sa trace. Choisir ce que l'application fait réellement et qui se lit le mieux. | **La décision du médecin est écrite et signée** / visible par toute l'équipe, à chaque cure |
| 5 | Historique éparpillé dans les archives | Le dossier épais, les feuilles qui tombent. | Dossier d'Adam : la liste de ses cinq cures (dates, doses, poids, lots, tolérance), puis une courbe (poids ou CRP). | **Toutes les cures précédentes, en un clic** / dates, doses, poids, tolérance |
| 6 | Temps perdu pour le patient et l'équipe | L'horloge de la salle d'attente : une heure. | Le chronomètre s'arrête : « La perfusion peut commencer ». | **Prêt en moins de deux minutes** (selon le temps mesuré) / temps réel du film, sans accélération |
| 7 | Informations critiques invisibles | La réaction de la cure n° 5, vue et traitée par l'équipe, notée sur une feuille ; huit semaines plus tard, la feuille est au milieu du dossier et rien ne la rappelle. | La pastille « Réaction antérieure » dès « Ma journée » et en tête du dossier, puis l'encadré de la fenêtre de séance (réaction du 15/09, prémédication retenue), **avant** tout geste. | **L'information critique ne peut plus être manquée** / la réaction de la cure n° 5 s'affiche avant la perfusion |
| 8 | Contrôles et prélèvements oubliés | Rien ne rappelle le prélèvement, l'infirmière y pense d'elle-même ; puis l'année d'un enfant, le mur de points de tous les enfants, trois points rouges sans bruit. | D'abord le prélèvement : « à prélever AVANT la perfusion » sur la ligne du jour ou la feuille du jour. Puis l'échelle : tous les contrôles d'Adam planifiés sur l'année, et, pour tout le service, les retards qui remontent seuls (« À traiter », carte « Retards »). | **Les contrôles se rappellent d'eux-mêmes** / à prélever avant la perfusion puis **Pour tous les enfants, toute l'année** / un retard se voit tout de suite |
| 9 | Données de surveillance perdues | La feuille volante glisse derrière le bureau. | Saisie des constantes (T° 37,4 ; TA 105/65 ; FC 92 ; SpO₂ 98), validation ; la séance apparaît dans le dossier, signée. | **Les constantes sont enregistrées** / dans la séance, au nom de la personne qui les a prises |
| 10 | Aucun document pour la famille | La maman se retourne à la porte, les mains vides. | Le carnet patient d'Adam, en français et en arabe : prochaine cure, examens, consignes, carte « Je suis sous biothérapie ». | **La famille repart avec son carnet** / prochaine cure, examens, quoi surveiller : en français et en arabe |
| F | — | « Le problème, ce n'est pas l'équipe. C'est le système. » | Final en quatre temps : les dix étiquettes vertes et la pastille verte ; « Sur papier : 1 heure d'attente » face au temps du chronomètre ; « La même équipe. Un autre système. » ; « Tout au même endroit. En un clic. Pour toute l'équipe. » | — |

Le libellé du chapitre 6 et le temps du final s'écrivent d'après la valeur réelle du chronomètre, jamais en dur. Aucune dose différente ne doit apparaître pour la même séance sans que l'écran l'explique.

## 3. Version courte (1 min 30 à 1 min 45)
Mêmes scènes, un seul geste par problème : le rappel (1 s), la réponse (5 à 7 s), l'étiquette au vert. Final réduit à la comparaison des temps et à la dernière phrase. Pour le cas où le temps de parole serait réduit.

## 4. Données d'Adam dans la base (`demo/construire-matinee.js`)
- Adam B., 9 ans, maladie de Crohn, infliximab 5 mg/kg toutes les 8 semaines.
- Cinq cures réalisées, des mardis : 14/04/2026 (S0), 28/04 (S2), 26/05 (S6), 21/07 (S14), 15/09 (S22, **cure n° 5**) ; cure du jour le mardi 10/11/2026 à 8 h 30, fauteuil 2.
- Dose prévue pour la cure du jour : 125 mg (25 kg) ; poids du jour 28 kg, soit 140 mg, écart signalé.
- 15/09/2026 : prurit et flush du visage à 40 min, débit ralenti ; pour la suite, débit lent et prémédication retenue (« Paracétamol + dexchlorphéniramine »).
- Un dosage (taux résiduel) à prélever avant la perfusion du 10/11 ; des contrôles en retard dans la base pour « À traiter ».
- La base peut recevoir d'autres éléments **fictifs** utiles au film (une enfant « Sara M. », une note du médecin), sans jamais toucher à `demo/vitrine.json`.

## 5. À valider par le médecin
- Le chapitre 4 : ce que l'application montre comme « décision écrite et signée ».
- Les phrases miroirs du final : « La même équipe. Un autre système. »
- La durée : 2 min 45 à 3 min pour la version complète.
