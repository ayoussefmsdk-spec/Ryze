# Base de démonstration « vitrine » (HDJ biothérapies pédiatriques)

Base **entièrement fictive** pour la vidéo de présentation : enfants et adolescents inventés, prénoms et noms marocains courants, aucun patient réel. Elle couvre ce que l'application sait faire, sur environ 15 mois d'activité qui se terminent **le jour de la construction**.

| Fichier | Rôle |
|---|---|
| `vitrine.json` | export complet au format de l'application (version de base 12) |
| `construire-vitrine.js` | reconstruit la base avec les vraies fonctions de l'application, puis lance la vérification |
| `verifier-vitrine.js` | vérifie un fichier vitrine : import, pages, documents PDF, export et réimport |

## Charger la vitrine

1. Ouvrir l'application. La démonstration habituelle convient comme point de départ : code `MED001`.
2. Aller dans **Paramètres → Importer un fichier**, choisir `demo/vitrine.json`, cocher **« Remplacer toute la base »**, puis confirmer.
3. Se reconnecter avec l'un des codes ci-dessous.

| Code | Personne | Accès |
|---|---|---|
| `AAA111` | Dr Y. MOUSSADDEK, gastro-entérologue pédiatre | complet |
| `BBB222` | Dr A. TRAIFI | complet |
| `CCC333` | Pr BENSABAHIA, chef de service | complet |
| `IDE444` | Samira OUAHBI, IDE | hôpital de jour |
| `IDE555` | Hanane ZEMMOURI, IDE | hôpital de jour |
| `SEC666` | Meryem SQALLI, secrétaire | hôpital de jour |

Réglages de la base :
- téléphone de l'HDJ : 05 22 48 20 20 ;
- urgences : 05 22 29 46 30 ;
- chef de service : Pr BENSABAHIA ;
- 4 fauteuils, 8 séances au plus par jour, de 08:00 à 16:00 ;
- impression en couleur ;
- identité de l'établissement reprise d'`etablissement.js`, sans modification.

**Les dates suivent la date de construction.** Avec le fichier construit le lundi 9 novembre 2026 :
- « aujourd'hui », c'est le 9/11/2026 ;
- la semaine en cours va du 9 au 13/11 ;
- la semaine suivante va du 16 au 20/11.

Pour une vidéo tournée un autre jour, il faut **reconstruire la base** (voir plus bas).

## Les 10 dossiers vitrine

Les âges sont calculés au 9/11/2026. Les dates de cet exemple valent pour une construction faite ce jour-là.

| # | Patient | Âge | Maladie (Paris) | Traitement | Ce que le dossier illustre | Où le voir |
|---|---|---|---|---|---|---|
| 1 | **Yassine BENNANI** | 13 ans | MC A1b L3 B1 G0 | Infliximab IV 5 mg/kg toutes les 8 semaines depuis le 1/09/2025 | Dossier modèle : 9 séances faites (lots, tolérance, constantes, examen clinique, Tanner 2 puis 3). Bilans normalisés, dosages dans la cible (≥ 5), coloscopie à 1 an : « cicatrisation complète ». Calprotectine 1 240 → 45, CRP 34 → < 3. Séance du jour à 08:00 et dosage avant la perfusion. | Synthèse, Bilans & résultats (courbes), carnet A4, carnet patient |
| 2 | **Rayan EL IDRISSI** | 15 ans | MC A1b L3 B3**p** G0 (fistule, séton) | Infliximab, optimisé à 10 mg/kg | Atteinte périnéale, donc cible ≥ 10. Dosage du 5/02/2026 à 6,2 µg/mL, **sous la cible**, avec la remarque « Optimisation à 10 mg/kg décidée en staff ». Posologie modifiée par l'application le jour même, à partir de la séance n° 5. Dosages suivants à 13,7 µg/mL, dans la cible. Fistule tracée aux examens des séances. | Bilans (taux résiduel), Traitement & historique, carnet A4 |
| 3 | **Salma ALAOUI** | 12 ans | MC A1b L1 B1 | Adalimumab SC à l'HDJ : 160/80 mg puis 40 mg toutes les 2 semaines | Injections sous-cutanées à l'HDJ. Dosage de 9,9 µg/mL, dans la cible (≥ 7,5), anticorps non détectés. Éducation à l'auto-injection. Injection prévue mercredi. | Planning (SC), Bilans, Notes |
| 4 | **Mehdi TAZI** | 14 ans | MC A1b L3 L4a B1 | Infliximab, puis ustékinumab depuis le 22/06/2026 | **Changement de molécule (2 cycles).** Perte de réponse : calprotectine 980 µg/g, CRP 18 mg/L, alors que le taux résiduel est dans la cible (6,1 µg/mL) et les anticorps sont négatifs. Motif tracé. Induction IV en paliers, puis SC 90 mg. **Injection SC aujourd'hui** et consultation à 14:00. | Traitement & historique (cycles), courbes, carnet A4 |
| 5 | **Lina BERRADA** | 10 ans | RCH E4 S1 | Infliximab | **Suspension en cours** depuis le 6/11 : « Pneumopathie fébrile sous amoxicilline — perfusion différée, reprise après avis du médecin référent ». Séances passées en « reportée ». Consultation de réévaluation jeudi. | Tableau de bord (« À traiter »), Synthèse, planning |
| 6 | **Omar CHRAIBI** | 11 ans | MC A1b L2 B1 | Infliximab | **Réaction à la perfusion** le 26/05/2026 (prurit, flush, débit réduit), puis **prémédication systématique** fixée par l'application, avec sa note. Allergie au latex et **note épinglée « Allergie au latex : gants nitrile »**. | Séances (détail S30), Notes, carnet A4 |
| 7 | **Nour FASSI** | 16 ans | RCH E3 S0 | Infliximab | Adolescente : alerte de transition vers le service adulte. **Séance manquée** (patient non venu) le 27/07/2026, replanifiée et faite le 30/07. **Note épinglée « Mère joignable uniquement l'après-midi »**. Bilan biologique **en retard**. | Tableau de bord, Planification, Notes, carnets |
| 8 | **Adam KETTANI** | 8 ans | MC A1a L3 B1 G1 | Infliximab en **induction** | J0 fait le 28/10/2026, **S2 prévue mercredi**. Bilan pré-biothérapie complet, avec **QuantiFERON douteux** et avis pneumo-pédiatrique en note, **sérologie VZV en attente** et retard de croissance. | Bilans & résultats (pré-biothérapie), Notes |
| 9 | **Hiba LAHLOU** | 9 ans | MC A1a L3 L4a B1 G1 | Adalimumab antérieur (01–09/2025) **arrêté**, puis infliximab | **Traitement antérieur saisi avec ses séances** (doses pédiatriques), arrêté pour perte de réponse et cassure staturale. **Courbe de taille** : cassure (125 → 125,5 cm en 3 mois), puis rattrapage jusqu'à environ 131 cm. **Entéro-IRM annulée, à reprogrammer.** Endoscopie prévue. | Traitement & historique (cycle antérieur), Bilans (courbe de taille), Planification |
| 10 | **Aya SEBTI** | 14 ans | RCH E4 S1 | Vedolizumab IV 300 mg | **Séance reportée pour rupture de stock** (3 → 10/06/2026). **Séance corrigée après coup** : lot corrigé le 31/07, trace « corrigée le … par … ». **Calprotectine en retard.** | Planification (détail des séances), carnet A4, tableau de bord |

Contenu commun aux dix dossiers :
- poids et taille relevés à chaque séance, avec une croissance visible sur 14 mois ;
- stade de Tanner ;
- bilan pré-biothérapie ;
- CRP, calprotectine, hémoglobine, albumine, transaminases, ferritine et vitamine D, qui s'améliorent sous traitement ;
- notes datées de médecins, d'IDE et de la secrétaire ;
- rendez-vous : consultations, endoscopies, IRM, éducation, biologie.

## Les 21 dossiers « file active »

Ce sont des figurants fictifs, de 6 à 16 ans, sous infliximab ou vedolizumab. Certains ont un intervalle raccourci à 6 semaines, d'autres sont intensifiés à 10 mg/kg toutes les 4 semaines. Plusieurs sont en induction.

Ils existent pour **remplir le planning**. Avec 10 patients seulement, on ne peut pas obtenir 3 à 5 séances par jour.

Le planning obtenu :
- **semaine en cours : 4 / 3 / 4 / 3 / 3 séances**, sur 3 fauteuils, avec 2 injections SC (Mehdi lundi, Salma mercredi) ;
- **aujourd'hui : 4 patients** (Yassine, Mehdi, Anas, Kenza) ;
- **semaine suivante : 3 / 3 / 3 / 2 / 2 séances**.

## Rapport d'activité

Chiffres pour une construction faite le 9/11/2026 :

| Période | Séances IV faites | Séances SC faites | Réactions | Reports | Non venus |
|---|---|---|---|---|---|
| 12 mois (10/11/2025 – 9/11/2026) | 116 | 10 | 1 | 2 | 1 |
| Année 2026 | 105 | 10 | 1 | 2 | 1 |

Sur les 12 mois :
- taux de réalisation : 99 % ;
- 148 contrôles faits ;
- file active : 31 patients ;
- 25 premières séances ;
- 1 relais de molécule ;
- 1 suspension.

Le rapport du mois en cours est encore court au 9 du mois : 4 séances faites, les autres sont à venir. Pour la vidéo, le **mois précédent**, l'**année** ou une période personnalisée de 12 mois rendent mieux.

## Reconstruire et vérifier

```bash
export NODE_PATH=$(npm root -g)
node demo/construire-vitrine.js          # construit demo/vitrine.json puis le vérifie (environ 1 minute)
node demo/verifier-vitrine.js            # vérification seule ; PDF et captures dans $VITRINE_OUT
```

Méthode de construction :
1. Chromium (Playwright), horloge de la page avancée jour après jour sur environ 15 mois.
2. Démonstration, puis « Démarrer avec une base vide ».
3. Codes de l'équipe et paramètres.
4. Dossiers créés par l'assistant, à leur date.
5. Actions réelles, faites à leur date :
   - séances marquées faites par les IDE ;
   - contrôles marqués faits par le médecin référent ;
   - reports, patient non venu, correction, réaction ;
   - modification de posologie, changement de protocole, suspension ;
   - notes et rendez-vous.
6. Rechargement avec l'horloge réelle, puis « Exporter la base ».

Seules quelques valeurs du brouillon de l'assistant (identité, cible du plan de surveillance) sont écrites directement dans son état, comme le ferait la saisie. Les noms et les codes de l'équipe sont aussi posés directement : l'application ne permet pas de choisir un code ni de renommer.

La vérification passe 767 contrôles, sans échec ni erreur JavaScript :
- import en remplacement, puis connexion `AAA111` ;
- toutes les pages, et tous les onglets des 31 dossiers ;
- détail de chaque séance et de chaque contrôle, courbes ;
- documents en PDF : carnet A4, carnet patient (8 pages A5, sans débordement), planification, relevé des bilans, séances, compte rendu, rapport du mois, de l'année et sur 12 mois (nominatif et anonymisé, sans nom dans la version anonymisée), feuille du jour et de la semaine ;
- aucun « (s) », « undefined » ou « NaN » dans les documents ;
- aucun des noms à exclure (liste fournie uniquement par la variable d'environnement `HDJ_NOMS_INTERDITS`, jamais écrite dans le dépôt) ;
- export, puis import « remplacer », puis export : contenu identique.

## Limites connues

- La liste des prémédications de la fenêtre de séance n'a que des doses adultes (« Paracétamol 1 g + dexchlorphéniramine 5 mg IV »). Pour Omar, une note d'équipe précise donc les doses au poids.
- Les injections SC n'ont pas d'heure : elles apparaissent comme « SC » dans « Ma journée ».
- Les libellés « (s) » à l'écran et la mention « grossesse éventuelle » pour les fillettes, signalés lors de la construction, ont été corrigés dans l'application depuis.

## Base matinée (`matinee.json`)

> **Mise à jour du 19/12/2026 (film version 3, `docs/VIDEO-REPONSE.md`)** : la base a été reconstruite. Les poids d'Adam vont de 24 kg en avril à **25 kg le 15/09/2026**, dernier poids du dossier ; « Modifier la posologie » est faite le **15/09**, après la cure n° 5 (5 mg/kg recalculés au poids de 25 kg). Avant la pesée du 10/11, tous les écrans affichent donc **125 mg** ; 140 mg n'apparaît qu'en saisissant 28 kg. Le médecin n'a pas encore écrit sa note du jour : c'est le film qui la saisit. Les lignes ci-dessous qui citent 26,2 kg, 131 mg ou une posologie modifiée le 26/05 décrivent l'ancienne base. Vérificateur : 89 contrôles.

Base du film « La même matinée, avec HDJ » (`docs/VIDEO-REPONSE.md`, version 2, alignée sur la vidéo d'ouverture : « Mardi, 8 h 30 », Adam B., réaction à la cure n° 5, « 125 mg (25 kg) », 28 kg le jour même) : **la base vitrine** (31 dossiers, protocoles, réglages et rendez-vous identiques ; seule la date de dernière connexion du compte `AAA111` change) **dont la journée du lundi 9/11 est terminée**, **plus le dossier d'Adam BOUKILI**, entièrement fictif. « Aujourd'hui », c'est le **mardi 10 novembre 2026** : le film fige l'horloge à cette date (8 h 00 ou plus tard).

| Fichier | Rôle |
|---|---|
| `matinee.json` | export complet (« Exporter la base ») au 10/11/2026, 32 dossiers |
| `construire-matinee.js` | importe `vitrine.json` (sans le modifier), crée et alimente le dossier d'Adam par les vraies fenêtres de l'application, horloge avancée de date en date, puis lance la vérification |
| `verifier-matinee.js` | vérifie le fichier à l'écran, horloge figée au 10/11/2026 à 8 h 00 |

### La journée du lundi 9/11 de la vitrine

La vitrine est datée du lundi 9/11 et laisse « prévues » les séances de ce jour-là. Au mardi 10/11, elles passeraient « en retard » et le service aurait l'air d'avoir manqué sa journée de la veille. Le constructeur les marque donc faites le 9/11, par les vraies fenêtres :
- séances **réalisées par les IDE** (IDE444 S. OUAHBI, IDE555 H. ZEMMOURI), poids à moins de 1 kg du dernier, lot fictif, TA, FC, T°, SpO₂, tolérance bonne, créneau inchangé :
  - Yassine BENNANI, S62, 08:00, 43,6 kg : 218 mg. La dose prévue par la vitrine (188 mg) avait été calculée sur un ancien poids : la fenêtre impose 5 mg/kg × 43,6 kg et signale l'écart de plus de 10 %, comme pour ses séances précédentes (217 mg le 14/09) ;
  - Mehdi TAZI, S20, ustékinumab sous-cutané 90 mg, 43,8 kg ;
  - Anas AMRANI, S22, 09:00, 25,4 kg : 127 mg (prévu 122 mg) ;
  - Kenza ZNIBER, S2, 11:30, 38,4 kg : 192 mg (prévu 190 mg) ;
- **dosage de Yassine BENNANI** (avant S62) fait par Dr Y. MOUSSADDEK : infliximab résiduel 6,8 µg/mL, anticorps négatifs, dans la cible (≥ 5 µg/mL ; précédents 7,4 · 8,2 · 7,5 · 6,4).

Rien d'autre de la vitrine ne change : les retards d'avant le 9/11 restent pour « À traiter » (contrôles en retard de Nour FASSI et d'Aya SEBTI, transition adulte de Nour FASSI, suspension de Lina BERRADA). Au 10/11, le tableau de bord affiche « Retards : 2 » et 4 alertes, comme la vitrine au 9/11.

### Le dossier d'Adam

- **Adam BOUKILI**, garçon, né le 14/06/2017 (9 ans), dossier `2026-00148`. Maladie de Crohn, Paris **A1a L3 B1 G0**, sans atteinte périnéale. Médecin référent : **Dr Y. MOUSSADDEK**.
- **Infliximab IV (Remsima®) 5 mg/kg toutes les 8 semaines**, J0 le mardi 14/04/2026 à 8 h 30. Dossier créé par l'assistant le mardi 07/04/2026 (24 kg, 127,8 cm).
- **5 cures réalisées**, des mardis, par les IDE (S. OUAHBI, H. ZEMMOURI) : 14/04 (S0), 28/04 (S2), 26/05 (S6), 21/07 (S14) et 15/09/2026 (S22, **cure n° 5**). À chaque cure : poids (24 → 24,3 → 25 → 25,6 → 26,2 kg), taille, lot fictif, TA, FC, T°, SpO₂, tolérance, examen clinique. Doses données : 120, 122, 125, 128 et 131 mg.
- **26/05/2026** : « Modifier la posologie » (5 mg/kg recalculés au poids de 25 kg). Les cures à venir passent de 120 à **125 mg**.
- **15/09/2026 (cure n° 5)** : **réaction pendant la perfusion** (prurit et flush du visage à 40 min, débit ralenti, dexchlorphéniramine IV, reprise sans incident), tolérance « Réaction mineure », perfusion de 2 h, prémédication « Paracétamol + dexchlorphéniramine » cochée « utiliser aux prochaines séances » (seul moyen offert par l'application pour la retenir : le détail de cette cure l'affiche donc comme prémédication). Note du médecin, titre « Réaction à la perfusion (cure n° 5) » : « Prochaine cure : débit lent, prémédication systématique. »
- **Contrôles faits** : bilan standard et calprotectine ajoutés le matin de S0 (14/04), puis toutes les 8 semaines (CRP 36 → 10,1 → 3,7 → 2,1 mg/L ; calprotectine 1 450 → 604 → 271 → 140 µg/g, d'avril à septembre), dosage résiduel avant S14 (5,8 µg/mL), échographie le 13/10.
- **Mardi 10/11/2026, 8 h 30, fauteuil 2** (Omar CHRAIBI occupe le fauteuil 1 à la même heure) : cure S30 **prévue, non réalisée**, dose prévue **125 mg**, **taux résiduel à prélever avant la perfusion**. Cure suivante le 05/01/2027.

### Ce que la base permet de montrer

- « Ma journée — mar. 10 nov. 2026 » : la ligne d'Adam « 08:30 · Séance · BOUKILI Adam · Réaction antérieure · Infliximab S30 · 5 mg/kg → 125 mg (modifiée) · fauteuil 2 » et son dosage du jour.
- « Marquer la séance S30 réalisée » : en saisissant **28 kg**, la fenêtre affiche « 5 mg/kg × 28 kg = 140 mg → 2 flacons de 100 mg nécessaires (reliquat 60 mg) · prévu : 125 mg, 2 fl. · **écart de plus de 10 % avec la dose prévue** ». La prémédication retenue est déjà sélectionnée.
- « Réaction antérieure le 15/09/2026 (Infliximab) » : feuille du jour, carnet A4, relevé des séances et compte rendu. La synthèse du dossier la montre dans les faits marquants (« Réaction à la perfusion — S22 »). À l'écran : pastille « Réaction antérieure · 15/09/2026 » dans l'en-tête du dossier (détail au survol), pastille « Réaction antérieure » sur la ligne d'Adam dans « Ma journée », encadré « Réaction lors de la séance du 15/09/2026 : … Prémédication retenue : Paracétamol + dexchlorphéniramine. » en haut de la fenêtre de séance.
- Feuille du jour : « Dosage de l’anti-TNF (taux résiduel) : à prélever AVANT la perfusion » sur la ligne d'Adam.
- Détail d'une cure passée : « TA 98/58 · FC 96 · T° 36,8 °C · SpO₂ 99 % », dose « 5 mg/kg → 120 mg » (sans doublon).
- Courbes de poids, de taille, de SpO₂, de CRP et de calprotectine ; carnet de la famille en français et en arabe.

**Attention** :
- la vitrine contient déjà un autre Adam (Adam KETTANI, 8 ans, dossier n° 8). Chercher « BOUKILI » dans la liste des patients ;
- Omar CHRAIBI a lui aussi une séance à 8 h 30 le 10/11 avec la pastille « Réaction antérieure » : deux lignes semblables se suivent en tête de « Ma journée ».

### Construire et vérifier

```bash
export NODE_PATH=$(npm root -g)
node demo/construire-matinee.js          # construit demo/matinee.json puis le vérifie (environ 1 minute)
node demo/verifier-matinee.js            # vérification seule ; captures et exports dans $MATINEE_OUT
```

La vérification (82 contrôles) importe la base en remplacement, se connecte avec `AAA111`, puis contrôle à l'écran tout ce qui précède. Elle vérifie aussi que `vitrine.json` est inchangé (`git diff --stat` vide) et que les 31 dossiers d'origine sont identiques, hors les 4 séances et le dosage du 9/11 et ce qu'ils mettent à jour dans le dossier (poids, taille, date de la dernière séance), qu'elle contrôle à part (au libellé de prémédication près : l'import convertit l'ancien libellé avec dose de la vitrine, « Paracétamol 1 g + dexchlorphéniramine 5 mg IV », pour la valeur retenue du patient ; ses séances réalisées gardent l'ancien libellé). Elle contrôle aussi le tableau de bord du 10/11 : aucune séance de la veille « non réalisée », retards d'avant le 9/11 conservés. Enfin, elle fait un export, un import « remplacer » et un nouvel export, et vérifie que le contenu est identique.

La base matinée ne suit pas la date du jour : elle reste datée du 10/11/2026. Le film doit donc figer l'horloge à cette date.
