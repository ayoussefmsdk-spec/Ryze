# HDJ — mémoire du projet (à lire au début de chaque session)

Application web locale (HTML, CSS, JavaScript sans dépendance) de gestion des biothérapies pour l'hôpital de jour de gastro-entérologie pédiatrique (Hôpital d'Enfants Abderrahim El Harouchi, CHU Ibn Rochd, Casablanca). Le nom affiché est **HDJ** ; « Ryze » est l'ancien nom et reste dans les identifiants internes.

**Avant de répondre sur l'état du projet, lire `docs/JOURNAL.md` et `git log` : ne pas se fier au souvenir de la conversation.** Après chaque étape importante (décision de l'utilisateur, livrable envoyé, changement de l'application), ajouter une ligne datée à `docs/JOURNAL.md`.

## Règles permanentes
- Tout en français (interface, documents, messages de commit, réponses). L'utilisateur est médecin, pas développeur : réponses courtes, concrètes, sans jargon.
- **Aucune donnée réelle de patient** dans le dépôt, les tests, la base de démonstration, le lien de démonstration, les vidéos ou les captures. Ne jamais recopier le contenu d'un export, d'une base ou d'une photo d'écran fournis par l'utilisateur. Seules sources autorisées : la démonstration intégrée et `demo/vitrine.json` (patients fictifs). Le dépôt GitHub est public.
- Les règles cliniques (posologies, cibles, seuils, textes des carnets) sont décidées par le médecin : proposer, ne pas trancher seul.
- Ne jamais changer les identifiants internes : clé `ryze-hdj-v1` et ses dérivées, base IndexedDB `ryze-fs`, fichiers `ryze-base.json`, `ryze-sauvegarde-…json`, `ryze-avant-…`, `window.RYZE`. Les changer casserait les bases et les sauvegardes existantes.
- Code de secours : seule son empreinte figure dans `app/core.js`. Ne jamais écrire le code en clair dans le dépôt. Test de connexion réelle : variable d'environnement `HDJ_CODE_SECOURS`.
- Travailler sur la branche `claude/nice-knuth-ze94lg` ; pas de pull request sans demande ; aucun nom de modèle dans les fichiers du dépôt.
- Après chaque changement de `app/` : tests, commit, push, puis republier le lien de démonstration (artefact Claude « HDJ », à retrouver dans la liste des artefacts ; page `app/index.html`, racine `app/`, fichiers `.js` modifiés).

## Organisation du dépôt
- `app/` : l'application (`index.html` = tout le CSS ; `core.js` état, navigation, sauvegarde ; `pages.js` ; `wizard.js` assistant et impressions ; `suivi.js` ; `documents.js` ; `carnet.js` + `livret-data.js` carnet patient bilingue ; `data.js` démonstration ; `etablissement.js` identité et logo).
- `pc/` : paquet Windows (lanceur, installateur, mise à jour, manuel). `pc-mac/` : paquet Mac (jamais essayé sur un vrai Mac).
- `tests/` : 5 suites Playwright. `demo/` : base vitrine fictive et son constructeur. `video/` : studio d'enregistrement et scènes des films. `outils/` : constructeurs des paquets et des documents. `docs/` : contexte, plan de présentation, scénario vidéo, résumé du congrès, journal.

## Commandes
```bash
export NODE_PATH=$(npm root -g)
bash tests/run.sh                                   # 227 contrôles, « Tout est vert » attendu
python3 -I outils/construire-paquets.py --sortie <dossier hors dépôt>   # HDJ-PC.zip et HDJ-Mac.zip
node video/longue.js --ips 24 ; node video/longue.js   # film long : essai puis rendu final (voir video/README.md)
node video/courte.js --ips 24 ; node video/courte.js   # film court
node demo/construire-vitrine.js                     # reconstruire la base vitrine à la date du jour
python3 -I outils/resume-docx.py docs/RESUME-CONGRES.md <sortie>       # résumés du congrès en Word
node outils/resume-pdf.js docs/RESUME-CONGRES.md <sortie> "$PWD"       # résumés du congrès en PDF mis en page
node outils/carnet-vierge-pdf.js "$PWD" <sortie>    # carnet patient vierge : livret A4 recto verso et pages A5
```

## Livrables
Les fichiers envoyés à l'utilisateur (vidéos, zips, PDF, Word) sont fabriqués dans le dossier temporaire de la session, qui peut être vidé : ils ne sont pas dans le dépôt. Pour en modifier un, le régénérer avec les commandes ci-dessus, le vérifier (nombre de pages, images extraites), puis le renvoyer.
