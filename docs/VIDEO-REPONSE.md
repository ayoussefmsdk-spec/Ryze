# Démonstration « La même matinée, avec HDJ » — script (version 2)

> Seconde vidéo de la paire. Elle répond à la vidéo d'ouverture retenue : celle de l'utilisateur (« Hôpital de jour, système actuel »), étendue à dix problèmes (`video/ouverture/`).
> Elle en reprend **les codes** : police Inter, cartons sombres et chauds, la même étiquette rouge « ✕ problème » avec le même texte, qui devient verte « ✓ » quand l'application répond, et le compteur en haut à droite, ici « Problèmes résolus : N / 10 ».
> Elle en reprend **les données** : mardi, 8 h 30 ; Adam B., 9 ans ; réaction pendant la perfusion à la cure n° 5 (débit lent et prémédication prévus pour la suivante) ; 125 mg notés pour 25 kg, 28 kg le jour même ; constantes T 37,4 °C, TA 105/65 mmHg, FC 92/min, SpO₂ 98 %.
> Application réelle, base fictive `demo/matinee.json`, horloge figée au mardi 10/11/2026 à 8 h 30. Durée visée : 3 min 15 à 3 min 30. 1920 × 1080, sous-titres français, sans voix.
> Règle absolue : **tout ce qui est montré est ce que l'application affiche réellement**. Aucun texte de l'application n'est retouché à l'image ; un défaut d'affichage se corrige dans l'application, pas dans le film.
> Le chronomètre mesure le temps réel du film, sans accélération, de l'apparition du tableau de bord au moment où la perfusion peut commencer.

## Déroulé (ordre naturel du travail dans l'application)

| # | Étiquette reprise de la vidéo d'ouverture | Ce qu'on fait à l'écran | Sous-titre (ligne 1 / ligne 2) |
|---|---|---|---|
| 0 | — | Carton : « La même matinée. Avec HDJ. » ; « Mardi, 8 h 30 » ; compteur « Problèmes résolus : 0 / 10 ». Le chronomètre démarre avec le tableau de bord. | — |
| 1 | Registre papier : l'information est difficile à trouver | Tableau de bord, « Ma journée » : la ligne d'Adam (heure, molécule, dose prévue, fauteuil). | **Tout ce qui est prévu, sur un écran** / séance, dose, fauteuil : sans chercher |
| 2 | Historique éparpillé dans les archives | Dossier d'Adam : la liste de ses cinq cures (dates, doses, poids, lots, tolérance). | **Toutes les cures précédentes, en un clic** / dates, doses, poids, tolérance |
| 3 | Informations critiques invisibles | La pastille « Réaction antérieure » en tête du dossier, puis l'encadré de la fenêtre de séance (réaction de la cure précédente, prémédication retenue). | **L'information critique ne peut plus être manquée** / réaction de la dernière cure, prémédication : visibles partout |
| 4 | Dose recalculée à la main | Dans la fenêtre de séance : poids du jour 28 kg ; 5 mg/kg × 28 kg = 140 mg ; écart signalé avec les 125 mg prévus. | **La dose se calcule au poids du jour** / 140 mg au lieu de 125 mg : l'écart est signalé |
| 5 | Contrôles et prélèvements oubliés | Le dosage « à prélever AVANT la perfusion » sur la ligne du jour et la feuille du jour ; les contrôles en retard dans « À traiter ». | **Les contrôles se rappellent d'eux-mêmes** / à prélever avant la perfusion, retards signalés |
| 6 | Temps perdu pour le patient et pour l'équipe | Le chronomètre s'arrête : « La perfusion peut commencer ». | **Prêt en moins de deux minutes** / temps réel du film, sans accélération |
| 7 | Données de surveillance jamais enregistrées | Saisie des constantes dans la séance (T°, TA, FC, SpO₂), validation ; la séance apparaît dans le dossier, signée. | **Les constantes sont enregistrées** / dans la séance, au nom de la personne qui les a prises |
| 8 | Aucun partage entre soignants | Le même dossier vu par le médecin : courbes (CRP, calprotectine, poids), historique du traitement. | **Toute l'équipe voit le même dossier** / l'évolution du patient, d'une cure à l'autre |
| 9 | Planning tenu à la main | Planning des fauteuils de la semaine ; un créneau déjà pris ne peut pas être réservé deux fois ; la prochaine cure d'Adam est déjà planifiée dans 8 semaines. | **Un fauteuil, un enfant** / créneaux sans double réservation, prochaine cure déjà planifiée |
| 10 | Aucun document pour la famille | Le carnet patient d'Adam, en français et en arabe : séances, examens, consignes, carte « Je suis sous biothérapie ». | **La famille repart avec son carnet** / prochaine cure, examens, quoi surveiller : en français et en arabe |
| F | — | Carton final : les dix étiquettes vertes ; « Sur papier : 1 heure d'attente » face au temps mesuré par le chronomètre ; puis « Tout au même endroit. En un clic. Pour toute l'équipe. » | — |

Le libellé de la ligne 6 dépend du temps réellement mesuré : l'écrire à partir de la valeur du chronomètre, jamais en dur. L'attente « sur papier » est celle de la vidéo d'ouverture : arrivée à 8 h 30, perfusion à 9 h 30.

## Données d'Adam dans la base (`demo/construire-matinee.js`)
- Adam B., 9 ans, maladie de Crohn, infliximab 5 mg/kg toutes les 8 semaines.
- Cinq cures réalisées, des mardis : 14/04/2026 (S0), 28/04 (S2), 26/05 (S6), 21/07 (S14), 15/09 (S22, **cure n° 5**) ; cure du jour le mardi 10/11/2026 à 8 h 30.
- Dose prévue pour la cure du jour : 125 mg (25 kg) ; poids du jour 28 kg, soit 140 mg, écart signalé.
- 15/09/2026 : réaction pendant la perfusion, débit ralenti ; pour la suite, débit lent et prémédication retenue (« Paracétamol + dexchlorphéniramine »).
- Un dosage (taux résiduel) à prélever avant la perfusion du 10/11 ; un contrôle en retard quelque part dans la base pour « À traiter ».
- Constantes à saisir dans le film : T° 37,4 ; TA 105/65 ; FC 92 ; SpO₂ 98.
