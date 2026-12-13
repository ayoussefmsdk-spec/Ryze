# Fiche des deux films de démonstration (version envoyée le 9/11/2026)

> Repère pour demander une modification : donnez **le numéro et le nom du chapitre** (pastille en haut à droite de l'image), **le texte du sous-titre** affiché à ce moment, ou **le minutage**. Chaque film est écrit dans `video/scenes.js` : la modification se fait dans ce script, puis le film est rendu de nouveau.
> Minutages à ± 1 s (calculés sur les durées mesurées au rendu final). Patients : tous fictifs (base vitrine), connexion du Dr Y. MOUSSADDEK, journée du lundi 9/11/2026.

## Version longue — 4 min 36

| Minutage | Chapitre | Ce qu'on voit | Sous-titres, dans l'ordre |
|---|---|---|---|
| 0:00 – 0:08 | Ouverture | Carton vert : logo GST, « HDJ », service | — |
| 0:08 – 0:18 | 01 · Connexion | Écran de connexion, saisie du code | Un code personnel par soignant |
| 0:18 – 0:42 | 02 · Tableau de bord | Ma journée, À traiter, graphique mensuel | Tout ce qui se passe aujourd'hui · Rien n'est oublié · L'activité en un coup d'œil |
| 0:42 – 1:44 | 03 · Dossier patient | Yassine BENNANI : liste, dossier, séance du jour réalisée, courbes ; Rayan EL IDRISSI : cycles et dosage sous la cible ; Omar CHRAIBI : allergie, réaction, note épinglée | La file active · Le dossier en un coup d'œil · La dose se calcule toute seule · Une séance en 30 secondes · Et la prochaine séance est déjà planifiée · Les courbes qui comptent · Le traitement par cycles · Dosages avec cibles pédiatriques · La sécurité d'abord |
| 1:44 – 2:10 | 04 · Nouveau dossier | Assistant en 3 étapes, enfant fictif créé (IPP HDJ-2026-0001) | Un dossier en trois étapes · Le protocole propose, le médecin décide · La saisie rétrospective · Le carnet est prêt, le dossier est créé |
| 2:10 – 2:39 | 05 · Planning et feuille du jour | Semaine, mois, feuille du jour du 9/11, feuille de la semaine | Les fauteuils, sans double réservation · La semaine et le mois en un écran · La feuille de l'infirmier·ère · Ou la semaine entière |
| 2:39 – 3:35 | 06 · Documents | Carnet A4 des soignants, carnet patient bilingue et carte, planification d'Aya SEBTI, compte rendu de Rayan, téléchargement | Le carnet des soignants · Le carnet de la famille, en français et en arabe · La carte « Je suis sous biothérapie » · Séances et contrôles sur une même page · Le compte rendu, prérempli et modifiable · Imprimable ou exportable, en couleur ou en noir et blanc |
| 3:35 – 4:00 | 07 · Rapport d'activité | Année 2026, puis version anonymisée, puis synthèse | L'activité de l'HDJ, chiffrée · Une version anonymisée pour l'administration · Prête à coller dans le rapport annuel |
| 4:00 – 4:21 | 08 · Sécurité et autonomie | Paramètres (sauvegarde, export), Équipe & codes, journal des actions filtré sur SEBTI | Sauvegarde automatique sur clé ou disque · Aucune donnée ne sort de l'hôpital · Un code par personne, deux niveaux d'accès · Qui a fait quoi |
| 4:21 – 4:36 | Fin | « HDJ en quatre mots » (Sûr, Organisé, Documenté, Autonome), puis auteurs et encadrement | — |

## Version courte — 1 min 31

| Minutage | Chapitre | Ce qu'on voit | Sous-titres, dans l'ordre |
|---|---|---|---|
| 0:00 – 0:05 | Ouverture | Carton vert : logo GST, « HDJ », service | — |
| 0:05 – 0:15 | 01 · Tableau de bord | Ma journée, À traiter | Tout ce qui se passe aujourd'hui |
| 0:15 – 0:40 | 02 · Dossier patient | Yassine BENNANI : séance du jour réalisée ; Rayan EL IDRISSI : dosage sous la cible | La dose se calcule au poids · Une séance en 30 secondes · Dosages avec cibles pédiatriques |
| 0:40 – 0:56 | 03 · Planning | Semaine, feuille du jour | Les fauteuils, sans double réservation · La feuille de l'infirmier·ère |
| 0:56 – 1:09 | 04 · Carnet patient | Carnet bilingue de Yassine : couverture, consignes, carte | Le carnet de la famille, en français et en arabe |
| 1:09 – 1:20 | 05 · Rapport d'activité | Rapport, version anonymisée | L'activité chiffrée, version anonymisée |
| 1:20 – 1:25 | 06 · Sécurité | Paramètres | Local, sans Internet, sauvegardé |
| 1:25 – 1:31 | Fin | Quatre mots, auteurs | — |

## Pour la prochaine modification
1. Dire ce qui change en citant le chapitre ou le sous-titre ci-dessus.
2. Modifier `video/scenes.js` ; rendre un essai à 24 i/s (`node video/longue.js --ips 24`), regarder les images du passage modifié.
3. Rendu final à 60 i/s, contrôle (`node video/controle.js …`), envoi ; mettre à jour cette fiche (minutages, sous-titres) et `docs/JOURNAL.md`.
