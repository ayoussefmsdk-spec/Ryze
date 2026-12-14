# Journal du projet HDJ

> Une ligne par décision ou par livrable, la plus récente en bas. C'est la mémoire fiable du projet : la tenir à jour.

## Préférences de l'utilisateur
- Écrit en français et en anglais mêlés ; répondre en français, simplement.
- Veut être consulté avant un travail important (questions d'abord), puis un résultat prêt à l'emploi.
- Quand la session tourne sur le modèle le plus puissant : garder celui-ci pour l'orchestration et la rédaction, confier l'exécution à des agents du modèle inférieur.

## Présentation (journée des maladies digestives)
- Orateur : Youssef Moussaddek, seul, avec diapositives puis la vidéo longue commentée ; 10 à 15 minutes ; présenté par la Pr Bensabahia. Auteurs : Youssef Moussaddek et Ahmed Traifi ; encadrement : Pr Bensabahia.
- État réel à dire : l'outil est **installé dans l'unité, pas encore utilisé en routine** ; aucun résultat chiffré d'efficacité.
- Mention de l'intelligence artificielle : une phrase discrète.
- Raison de l'application locale : coût d'un hébergement et absence de service informatique.
- Contexte clinique donné par l'utilisateur : 4 molécules, une séance toutes les 8 semaines environ, contrôles à 3, 6 et 12 mois. Pas de chiffres du service.
- Titre retenu (30/11/2026) : « Conception d'un système informatisé pour améliorer la planification, le suivi et la sécurité des biothérapies chez l'enfant ».
- Documents : `docs/PLAN-PRESENTATION.md` (programme version 2, en attente de validation par la Pr), `docs/RESUME-CONGRES.md` (version A « problématique, étapes, solution, apports », recommandée ; version B plan scientifique classique ; mots-clés retirés à la demande), `docs/VIDEO-SCENARIO.md`, `docs/CONTEXTE-PRESENTATION.md`.
- 13/12/2026 : déroulé voulu par l'utilisateur : (1) diapositives : l'HDJ, les MICI, les traitements et leurs risques ; (2) une vidéo de mise en situation qui montre le problème lors d'une perfusion (à concevoir, pas encore commencée) ; (3) diapositives : la solution, le système mis en place ; (4) la vidéo longue de démonstration de l'application ; (5) diapositives : avantages et conclusion. `docs/PLAN-PRESENTATION.md` (version 2) est à réaligner sur ce déroulé.
- 13/12/2026 : durée accordée confirmée : 15 minutes. Répartition proposée : contexte 2 min 30, mise en situation 1 min 30, solution 1 min 30, démonstration 4 min 30 (la vidéo longue peut garder sa durée), avantages et conclusion 2 min 30, soit 12 min 30 et 2 min 30 de marge ou de questions.
- 13/12/2026 : ordre de travail retenu : d'abord la vidéo de mise en situation, puis la démonstration réalignée, puis les diapositives. La mise en situation sera une **vidéo animée** (animation graphique à plat, mêmes couleurs que la démonstration, personnages fictifs) montrant **plusieurs problèmes**, pour couvrir tous les risques ; liste de six scènes proposée, en attente de validation.
- 13/12/2026 : six scènes acceptées ; histoire détaillée écrite dans `docs/VIDEO-SITUATION.md` (version 1, 1 min 40, en attente de validation avant toute fabrication).
- 14/12/2026 : l'utilisateur fournit son propre cahier des charges pour la vidéo animée d'ouverture (Adam, 9 ans ; registre papier, archives, information critique enfouie, attente, constantes sur feuille volante, tout recommence ; question finale ; aucun nom ni logo d'hôpital réel ; 1 min 30 à 2 min ; place pour voix off et musique). Fabrication ici, sans Higgsfield. Style retenu : « le fil de l'information » (animation à plat, chronomètre d'attente). Script et voix off : `docs/VIDEO-SITUATION.md` version 2. Code prévu dans `video/situation/`.
- 14/12/2026 : l'utilisateur donne carte blanche pour la création. Concept retenu : **la même matinée, deux fois** : la vidéo d'ouverture animée (Adam sur papier, six repères numérotés, 40 minutes d'attente) puis une nouvelle démonstration de 3 minutes, « La même matinée, avec HDJ » (`docs/VIDEO-REPONSE.md`), qui répond aux six repères dans le même ordre avec le même enfant. À faire : champ SpO₂ dans la séance, Adam dans une base `demo/matinee.json`, film `video/situation/`, film de réponse. La première fabrication, arrêtée, n'avait rien produit.
- 14/12/2026 : l'utilisateur confirme vouloir les deux vidéos de la paire, et précise que la vidéo « sur papier » est sa demande de départ : elle doit mettre en valeur les problèmes, être impressionnante et pouvoir être projetée seule. Elle est donc prioritaire et livrée en premier. Option proposée ensuite : un montage plus long avec trois problèmes de plus (prélèvement oublié, planning, famille sans repères).

## Vidéos
- 09/11/2026 : deux films rendus et envoyés (version 2) : long 4 min 36, court 1 min 31, 1080p 60 i/s, sous-titres français, sans voix ni musique, base vitrine, horloge figée au 9/11/2026.
- Fiche détaillée des deux films (chapitres, minutages, sous-titres, patients montrés) : `docs/VIDEO-FICHE.md`. C'est le repère commun pour toute demande de modification.
- 14/12/2026 : **vidéo d'ouverture animée, version 1**, rendue et envoyée : `HDJ-ouverture.mp4`, 1 min 56, 1080p 60 i/s, sans son, Adam sur papier, six repères, 40 minutes d'attente. Code et réglages (textes, chiffres, durées dans l'objet CONFIG) : `video/situation/`. Points perfectibles relevés : personnages un peu raides, écran partagé chargé, fondus entre scènes. Le film « La même matinée, avec HDJ » est en cours de tournage (`video/matinee.js`).
- 14/12/2026 : l'utilisateur envoie sa propre première version (« Hôpital de jour, système actuel », 1 min 56, 1080p 30 i/s, musique synthétique, sans voix : silhouettes noires à liseré orange, décors sombres et chauds, police Inter, sous-titres centrés avec mots-clés orange, étiquettes rouges « ✕ problème », compteur « Problèmes relevés : N », heure de 8 h 30 à 9 h 38) et la juge **bien meilleure et plus fluide** que la version 1 fabriquée ici. Décision : **sa vidéo devient la base** ; on la garde telle quelle et on y ajoute les problèmes manquants dans le même style (dose recalculée à la main, prélèvement oublié, planning tenu à la main, famille sans document), puis on refait la liste finale. La version `video/situation/` est abandonnée comme vidéo principale (le code reste). Le fichier d'origine n'est pas dans le dépôt : le redemander à l'utilisateur s'il manque.
- Conséquence : le film « La même matinée, avec HDJ » reprendra les codes de SA vidéo (étiquette rouge ✕ qui devient verte ✓, compteur, police Inter) et ses données (mardi 8 h 30, « Adam B. », réaction à la cure n° 5, constantes T 37,4 °C, TA 105/65 mmHg, FC 92/min, SpO₂ 98 %) ; tournage suspendu en attendant.
- Ces fichiers ne sont plus dans le dossier temporaire : toute modification passe par un nouveau rendu (`video/longue.js`, `video/courte.js`). L'application a changé depuis (code de secours) : faire d'abord un essai à 24 i/s.
- À venir : voix off (il faut une clé de synthèse vocale, à fournir par les secrets de l'environnement, jamais dans la conversation) ; retouches de scénario à la demande.

## Application et paquets
- 09/11/2026 : nom affiché « HDJ » ; pluriels, puberté pédiatrique (« adulte » à partir de 18 ans, sinon dernier Tanner connu), IPP `HDJ-AAAA-0001`, journal des actions affiché dans Équipe & codes.
- 27/11/2026 : code de secours à accès complet (utilisateur virtuel « Accès de secours », jamais écrit dans la base, insensible à la casse, connexion journalisée) ; paquet Mac ; constructeur des deux zips.
- 28/11/2026 : décisions de l'utilisateur : garder le nom « Accès de secours » (pas « ADMIN ») ; ne pas durcir l'installateur Windows (il décompresse lui-même dans `C:\`) ; garder le dépôt public et le code de secours actuel, le PC n'étant pas accessible physiquement.
- 04/12/2026 : carnet patient vierge envoyé en PDF (livret A4 recto verso et pages A5) ; les téléphones y sont en pointillés faute de connaître les vrais numéros.
- 14/12/2026 : champ facultatif « SpO₂ (%) » dans la séance (saisie, détail, correction tracée, courbe à l'écran ; non imprimé, comme TA, FC et T°). Base `demo/matinee.json` : la vitrine inchangée plus **Adam BOUKILI** (fictif, 9 ans, dossier 2026-00148, infliximab 5 mg/kg, six séances, réaction le 14/09/2026, séance du 9/11 à 8 h 00 sur le fauteuil 3 ; 28 kg saisis donnent 140 mg contre 125 mg prévus, écart signalé). 211 contrôles.
- À traiter avant la démonstration « matinée » : « Réaction antérieure » absente de l'en-tête du dossier et de la fenêtre de séance ; poids, taille et IMC affichés avec un point au lieu d'une virgule ; prémédications proposées en doses adultes (décision du médecin attendue).
- 14/12/2026 : décision du médecin : la liste des prémédications affiche **les noms sans dose** (« Paracétamol », « Paracétamol + dexchlorphéniramine », « Paracétamol + dexchlorphéniramine + hydrocortisone »), avec l'aide « Dose et voie selon la prescription ». Les séances déjà réalisées gardent leur libellé d'origine. Des doses au poids pourront être ajoutées plus tard sur ses chiffres.
- 14/12/2026 : fait et testé (227 contrôles) : pastille « Réaction antérieure » dans l'en-tête du dossier, dans « Ma journée » et encadré dans la fenêtre de séance ; poids, tailles, IMC et doses affichés avec une virgule ; prémédications sans dose (quatre choix, aide « Dose et voie selon la prescription », conversion des anciens libellés pour le patient et les séances à venir, séances réalisées inchangées). Base matinée reconstruite (74 contrôles). Reste à relire par le médecin : le texte de prémédication du protocole infliximab (doses fixes) dans la page Protocoles.

## Incidents
- 27/11/2026 : sur le PC du service, l'icône a affiché « fichier déplacé » ; l'équipe a réinstallé. Cause non établie (antivirus, emplacement provisoire ou PC qui s'efface au redémarrage) : l'utilisateur n'a pas encore vérifié `chemin.txt` ni l'historique de protection. Les données de l'ancienne installation sont dans son dossier `donnees`.
- Lien de démonstration : après un import « Remplacer toute la base », le code demandé est celui du fichier importé ; le code de secours permet d'entrer.

## Questions ouvertes
- Ligne des auteurs du résumé : ordre et initiale du prénom de la Pr Bensabahia.
- Validation du programme et du résumé par la Pr ; limite de mots du livre du congrès.
- Règles cliniques à valider : seuil de 18 ans pour la puberté ; textes de prémédication des protocoles (doses fixes à relire) ; conduite à tenir du compte rendu quand un dosage est hors cible sans remarque.
- Paquet Mac à essayer sur un vrai Mac.
- Codes d'accès affichés en clair dans Équipe & codes (voulu ; masquage possible).
