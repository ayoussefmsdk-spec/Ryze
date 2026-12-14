# Démonstration « La même matinée, avec HDJ » — script (version 1)

> Seconde vidéo de la paire (voir `docs/VIDEO-SITUATION.md`, § 5). Elle rejoue la matinée d'Adam, 9 ans, dans l'application réelle, et répond aux six repères de la vidéo d'ouverture, dans le même ordre.
> Durée visée : 3 minutes. 1920 × 1080, 60 i/s, sous-titres français, sans voix. Base fictive `demo/matinee.json` (la base vitrine, plus Adam). Horloge figée au lundi 9/11/2026, 8 h 00.
> La visite complète existante (`video/longue.js`, 4 min 36) reste disponible telle quelle.
> Règle : tout ce qui est montré existe réellement dans l'application. Le chronomètre affiché mesure le temps réel du film, sans accélération, de l'ouverture du tableau de bord au début de la perfusion.

| # | Temps | Repère | Ce qu'on fait à l'écran | Carton de rappel (1,5 s) puis sous-titre |
|---|---|---|---|---|
| 0 | 0:00 – 0:08 | — | Carton vert : « La même matinée. Avec HDJ. » ; les six pastilles grises alignées ; « 8 h 00 ». Le chronomètre démarre. | — |
| 1 | 0:08 – 0:30 | ① | Tableau de bord, « Ma journée » : la ligne d'Adam (8 h 00, molécule, dose prévue, fauteuil). Zoom. Puis la feuille du jour en un clic. | Rappel : « Sur papier : un registre, page par page. » → **Tout ce qui est prévu, sur un écran** / séance, dose, fauteuil, prélèvements du jour |
| 2 | 0:30 – 0:55 | ② | Ouverture de la séance d'Adam. Saisie du poids du jour : 28 kg. La dose se recalcule : 5 mg/kg × 28 kg = 140 mg ; l'alerte d'écart avec la dose prévue (125 mg) apparaît. Zoom, pause. | Rappel : « Sur papier : un calcul à la main. » → **La dose se calcule au poids du jour** / 140 mg au lieu de 125 mg : l'écart est signalé |
| 3 | 0:55 – 1:15 | ③ | Dossier d'Adam : la liste de toutes ses séances (dates, doses, poids, lots, tolérance). Défilement court. | Rappel : « Sur papier : les archives. » → **Toutes les cures précédentes, en un clic** / dates, doses, poids, tolérance |
| 4 | 1:15 – 1:40 | ④ | L'alerte « Réaction antérieure » sur le dossier, dans la fenêtre de séance et sur la feuille du jour ; la prémédication retenue. La séance commence : le chronomètre s'arrête et reste affiché. | Rappel : « Sur papier : une ligne enfouie. » → **L'information critique ne peut plus être manquée** / réaction de la cure précédente, prémédication : visibles partout |
| 5 | 1:40 – 2:05 | ⑤ | Saisie des constantes dans la séance : T°, TA, FC, SpO₂, tolérance. Validation : la séance apparaît dans le dossier, signée, horodatée. | Rappel : « Sur papier : une feuille volante. » → **Les constantes sont enregistrées** / dans la séance, au nom de la personne qui les a prises |
| 6 | 2:05 – 2:40 | ⑥ | Le médecin ouvre le même dossier : courbes de poids, de CRP et de calprotectine ; la prochaine séance déjà planifiée dans 8 semaines ; le carnet de la famille en français et en arabe. | Rappel : « Sur papier : personne ne retrouve rien. » → **Toute l'équipe voit le même dossier** / évolution, prochaine séance, carnet remis à la famille |
| 7 | 2:40 – 3:00 | — | Carton final : les six pastilles cochées ; à gauche « 40 minutes d'attente », à droite le temps mesuré par le chronomètre du film ; puis « Tout au même endroit. En un clic. Pour toute l'équipe. » | — |

## Données d'Adam à créer dans la base
- Adam, 9 ans, garçon, maladie de Crohn, infliximab 5 mg/kg toutes les 8 semaines ; nom de famille fictif, absent de la base vitrine.
- Séances réalisées à des lundis : 16/02/2026 (S0), 02/03 (S2), 30/03 (S6), 25/05, 20/07, 14/09 ; séance du jour le lundi 9/11/2026 à 8 h 00.
- Dose prévue pour la séance du jour : 125 mg (25 kg) ; poids du jour 28 kg, soit 140 mg, avec l'alerte d'écart de plus de 10 %.
- Réaction pendant la perfusion du 14/09/2026 (prurit, flush, débit réduit), tracée ; prémédication retenue pour les séances suivantes.
- Bilans : CRP et calprotectine en baisse, poids et taille en hausse, pour des courbes lisibles.
- Constantes du jour à saisir dans le film : T° 36,8 °C, TA 100/60 mmHg, FC 88/min, SpO₂ 99 %.
