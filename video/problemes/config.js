/* =====================================================================
   Vidéo des problèmes — « Arrêt sur image ».
   CONFIG : tous les textes, chiffres et durées du film.
   Les scènes, les personnages et les traitements d'arrêt ne contiennent
   aucun texte ni aucune durée de montage : tout se règle ici.
   (Fichier lu par la page ET par Node pour le son.)
   ===================================================================== */
(function (R) {
  'use strict';
  R.CONFIG = {
    image: { l: 1920, h: 1080, ips: 60 },

    /* Traitement de l'arrêt : 'sobre', 'cliche' ou 'gros-plans' (un fichier par traitement dans arrets/). */
    traitement: 'sobre',

    /* Les dix problèmes, libellés exacts, dans l'ordre du film. */
    problemes: [
      'Planning tenu à la main',
      'Registre papier : information difficile à trouver',
      'Dose recalculée à la main',
      'Aucun partage entre soignants',
      'Historique éparpillé dans les archives',
      'Temps perdu pour le patient et l\'équipe',
      'Informations critiques invisibles',
      'Contrôles et prélèvements oubliés',
      'Données de surveillance perdues',
      'Aucun document pour la famille',
    ],

    textes: { compteur: 'Problèmes relevés :', risque: 'Risque' },

    /* Arrêt sur image (§ 2 du script). Durées en secondes, dans l'ordre. */
    arret: {
      gel: 0.10,            // tout s'arrête
      gris: 0.20,           // la couleur se retire, sauf l'objet en cause
      rapprochement: 0.35,  // la caméra avance
      nom: 0.25,            // l'étiquette se pose, le compteur saute
      tenue: 1.70,          // rien ne bouge, sauf la dérive
      reprise: 0.40,        // couleur, caméra et étiquette reviennent ; l'action repart
      zoom: 1.2,            // rapprochement, par rapport au cadrage de la scène
      derive: 0.006,        // dérive pendant la tenue (part de zoom par seconde)
      saturation: 0.15,     // couleur restante du monde (0 = gris pur)
      lumiere: 0.93,        // lumière restante du monde
      halo: 0.22,           // assombrissement doux loin des visages et de l'objet (0 = aucun)
      etiquette: { corps: 54, y: 848 },   // étiquette posée « au centre, en grand » (tiers bas, hors visages)
      compteApres: 0.10,    // le compteur saute ce délai après le début de la pose
      son: { grave: 0.60, musiqueGain: 0.42, musiqueCoupure: 520 },   // niveau du son grave ; nappe étouffée
    },

    /* Affichages permanents (mesures de la charte). */
    sousTitre: { entree: 0.25, sortie: 0.27 },
    fondu: { depuisNoir: 0.40, versNoir: 0.367 },
    jauge: { crans: 10 },

    /* Son : nappe de la vidéo d'origine (période de 16 s, de 68 à 84 s) ; sa montée finale commence à 106 s.
       adoucissement : la nappe baisse de « baisse » dB (jamais de silence, qui passerait pour une panne),
       en « entree » s, et remonte en « sortie » s pour retrouver son niveau à la fin du passage. */
    son: { debutNappe: 68, periode: 16, fondu: 0.4, debutMontee: 106, dureeMontee: 10, adoucissement: { baisse: 8, entree: 2, sortie: 2.5 } },

    /* ------------------------------------------------------------------
       Scènes. Les instants sont en secondes « d'action » : le temps de
       l'histoire, arrêt non compris (le film ajoute 2,8 s par arrêt).
       titre, resume, declencheur : pour le carton d'attente d'une scène
       non encore écrite (scenes/sceneNN.js absent). Heures : à valider.
       ------------------------------------------------------------------ */
    scenes: {
      s00: {
        titre: 'L\'arrivée', duree: 6.0, heure: '8 h 30',
        resume: 'Couloir. Adam et sa maman arrivent ; l\'infirmière les accueille.',
        sousTitres: [
          { de: 0.43, a: 3.4, texte: 'Mardi, 8 h 30. **Adam**, 9 ans, vient pour sa perfusion de **biothérapie**.' },
          { de: 3.5, a: 6.0, texte: 'Comme toutes les **8 semaines**.' },
        ],
      },
      s01: {
        titre: 'L\'agenda papier', duree: 6.7, heure: '8 h 32', probleme: 1, gel: 3.9,
        resume: 'L\'infirmière ouvre l\'agenda papier. Ligne « 8 h 30 · Fauteuil 2 » : « Sara M. » et « Adam B. ». La caméra découvre le fauteuil 2, déjà occupé par Sara, sa maman à côté.',
        declencheur: 'Le doigt de l\'infirmière s\'arrête sur la ligne double.',
        sousTitres: [{ de: 0.43, a: 3.9, texte: 'Sur l\'agenda papier, **deux enfants** pour le **même fauteuil**.' }],
        agenda: {
          jour: 'Mardi',
          lignes: [
            { heure: '8 h 00', lieu: 'Fauteuil 1', noms: ['Yanis T.'] },
            { heure: '8 h 30', lieu: 'Fauteuil 2', noms: ['Sara M.', 'Adam B.'] },
            { heure: '9 h 00', lieu: 'Fauteuil 1', noms: ['Lina K.'] },
            { heure: '9 h 30', lieu: 'Fauteuil 3', noms: ['Rayan E.'] },
            { heure: '10 h 00', lieu: 'Fauteuil 2', noms: ['Inès H.'] },
            { heure: '10 h 30', lieu: 'Fauteuil 1', noms: ['Omar D.'] },
          ],
        },
        ligne: 1,                    // rang de la ligne double dans l'agenda
        plaque: 'Fauteuil 2',
      },
      s02: {
        titre: 'Le registre', duree: 6.7, heure: '8 h 40', probleme: 2, gel: 4.4,
        resume: 'Gros plan sur le registre. Le doigt suit les lignes, tourne une page.',
        declencheur: 'La page tournée ne contient pas la ligne cherchée : le doigt reste en l\'air.',
        sousTitres: [
          { de: 0.43, a: 4.4, texte: 'Que faut-il faire aujourd\'hui ? L\'infirmière cherche dans le **registre**…' },
          { de: 4.55, a: 6.7, texte: '…**ligne** par **ligne**, **page** par **page**.' },
        ],
        page: 14,                    // page de gauche du registre à l'ouverture
      },
      s03: {
        titre: 'La dose', duree: 7.2, heure: '8 h 52', probleme: 3, gel: 3.8,
        resume: 'Adam monte sur la balance : 28 kg. Sur la feuille : « 125 mg (25 kg) ». Après l\'arrêt, une main écrit « 5 mg/kg × 28 kg = ? ».',
        declencheur: 'L\'affichage de la balance se pose sur 28 : l\'infirmière regarde le chiffre, puis la feuille.',
        sousTitres: [
          { de: 0.43, a: 3.8, texte: 'Dose notée : **125 mg**, pour **25 kg**. Aujourd\'hui, Adam pèse **28 kg**.' },
          { de: 3.95, a: 7.2, texte: 'Il faut refaire le calcul, **à la main**.' },
        ],
        balance: [{ de: 0, texte: '' }, { de: 1.05, texte: '0 kg' }, { de: 1.3, texte: '9 kg' }, { de: 1.5, texte: '17 kg' }, { de: 1.7, texte: '24 kg' }, { de: 1.9, texte: '27 kg' }, { de: 2.15, texte: '29 kg' }, { de: 2.4, texte: '27 kg' }, { de: 2.6, texte: '28 kg' }],
        feuille: ['Adam B.', '125 mg (25 kg)'],      // la feuille de dose de la dernière cure
        calcul: '5 mg/kg × 28 kg = ?',                 // écrit à la main après l'arrêt
      },
      s04: {
        titre: 'La validation', duree: 8.2, heure: '9 h 00', probleme: 4, gel: 5.6,
        resume: 'L\'infirmière va à la porte « Consultation ». Derrière la vitre, le médecin est avec une autre famille. Il passe la tête et répond : bulle « 140 mg ». Elle note la dose sur un bout de papier, qu\'elle glisse dans sa poche.',
        declencheur: 'Le bout de papier disparaît dans la poche : c\'est la seule trace de la décision.',
        sousTitres: [
          { de: 0.43, a: 3.7, texte: 'Pour valider la dose, il faut **le médecin**. Il est en **consultation**.' },
          { de: 5.75, a: 8.2, texte: 'Sa réponse tient sur un **bout de papier**.' },
        ],
        question: { de: 3.55, a: 4.15, texte: 'Adam, 28 kg ?' },
        reponse: { de: 3.95, a: 4.85, texte: '140 mg' },
        papier: '140 mg',                              // ce qu'elle note, lettre après lettre
      },
      s05: {
        titre: 'Les archives', duree: 5.7, heure: '9 h 10', probleme: 5, gel: 3.6,
        resume: 'Les archives : rayonnages. L\'infirmière sort un dossier très épais ; des feuilles s\'en échappent.',
        declencheur: 'Les feuilles tombent en cascade.',
        sousTitres: [{ de: 0.43, a: 3.6, texte: 'Et les cures précédentes ? Aux **archives**, dans un dossier **épais**.' }],
      },
      s06: {
        titre: 'L\'attente', duree: 5.7, heure: '9 h 30', probleme: 6, gel: 3.9,
        resume: 'Salle d\'attente. Adam et sa maman sur des chaises ; l\'horloge murale tourne jusqu\'à 9 h 30.',
        declencheur: 'Adam s\'affaisse sur sa chaise, sa maman regarde l\'horloge.',
        sousTitres: [{ de: 0.43, a: 3.9, texte: 'Pendant ce temps, Adam et sa maman **attendent**.' }],
        panneau: 'Salle d\'attente',
      },

      /* Scène 7 : retour en arrière sur la cure n° 5, puis aujourd'hui 9 h 38. */
      s07: {
        titre: 'La feuille dans le dossier',
        duree: 13.0,
        heure: '9 h 38',
        probleme: 7,                 // rang dans `problemes` (1 à 10)
        gel: 8.3,                    // le doigt de l'infirmière passe sur le bord de la feuille
        mention: 'Il y a 8 semaines · cure n° 5',
        retour: { insert: 2.85, aujourdhui: 5.5 },   // début du gros plan sur la feuille ; retour à aujourd'hui
        sousTitres: [
          { de: 0.43, a: 2.95, texte: 'Il y a 8 semaines, une réaction. L\'équipe l\'a vue et l\'a **traitée aussitôt**.' },
          { de: 3.05, a: 5.5, texte: 'Tout a été noté. Sur une **feuille**.' },
          { de: 8.42, a: 10.55, texte: 'Aujourd\'hui, cette information est **indispensable**.' },
          { de: 10.65, a: 13.0, texte: 'Rien ne la rappelle : il faut penser à la **chercher**.' },
        ],
        question: { de: 5.78, a: 7.15, texte: 'Fièvre ou infection ?' },
        reponse: { de: 6.62, a: 7.5, texte: 'Non.' },
        feuille: ['Cure n° 5 :', 'prurit et flush', 'du visage', 'à 40 min.', 'Prochaine cure :', 'prémédication,', 'débit lent.'],
        mesures: [{ de: 10.75, texte: 'Prémédication' }, { de: 11.25, texte: 'Débit lent' }],
        poche: 'Biothérapie',
      },

      s08: {
        titre: 'Le tube du dosage', duree: 6.0, heure: '9 h 40',
        resume: 'Avant de brancher la perfusion, l\'infirmière prépare un tube, étiqueté « Dosage : avant la perfusion », et le pose sur le chariot. À côté, le registre et l\'agenda : rien n\'y rappelle ce prélèvement.',
        sousTitres: [
          { de: 0.43, a: 3.1, texte: 'Le **dosage** doit être prélevé **avant** la perfusion.' },
          { de: 3.2, a: 6.0, texte: 'Rien ne le rappelait. Elle y a **pensé**.' },
        ],
        tube: 'Dosage : avant la perfusion',
        poche: 'Biothérapie',
        agenda: 's01',               // l'agenda du jour : celui de la scène 1
      },
      s08b: {
        titre: 'L\'échelle du problème', duree: 17.2, heure: '', probleme: 8, gel: 13.6,
        jauge: 10,                   // à cet arrêt la jauge de risque atteint le rouge plein (elle y reste ensuite)
        resume: 'Le tube devient un point sur la ligne d\'une année d\'Adam : perfusions et contrôles apparaissent un à un. Puis les lignes d\'une trentaine d\'enfants : un mur de points. La musique s\'adoucit. Trois points passent au rouge, sans bruit.',
        declencheur: 'Le troisième point rouge. Arrêt silencieux, sans visage.',
        son: { silence: { de: 9.5, a: 17.2 }, arretSilencieux: true },   // « silence » : passage où la nappe s'adoucit (voir CONFIG.son.adoucissement), sans s'arrêter
        sousTitres: [
          { de: 0.5, a: 4.6, texte: 'Pour un enfant, en un an : **7 perfusions** et près de **20 contrôles**.' },
          { de: 4.8, a: 8.6, texte: 'Pour une trentaine d\'enfants : près de **700 rendez-vous**.' },
          { de: 8.8, a: 13.6, texte: 'Tous tenus **de mémoire**, sur **papier**.' },
          { de: 13.8, a: 17.2, texte: 'Un contrôle oublié ne fait **aucun bruit**.' },
        ],
        nom: 'Adam B.',
        mois: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
        types: { perfusion: 'Perfusion', bilan: 'Bilan sanguin', dosage: 'Dosage', calpro: 'Calprotectine', echo: 'Échographie', irm: 'IRM', colo: 'Coloscopie' },
        enfants: 30,                 // lignes du mur de points
      },
      s09: {
        titre: 'Les constantes', duree: 6.7, heure: '10 h 20', probleme: 9, gel: 4.5,
        resume: 'Pendant la perfusion, quatre mesures s\'affichent : T° 37,4 °C · TA 105/65 mmHg · FC 92/min · SpO₂ 98 %. L\'infirmière les note sur une feuille volante, la pose sur une pile ; la feuille glisse derrière le bureau.',
        declencheur: 'La feuille disparaît derrière le bureau.',
        sousTitres: [
          { de: 0.43, a: 3.0, texte: 'Les constantes sont prises **avec soin**…' },
          { de: 3.1, a: 4.5, texte: '…et notées sur une **feuille volante**.' },
        ],
        constantes: [
          { de: 0.55, texte: 'T° 37,4 °C' }, { de: 0.95, texte: 'TA 105/65 mmHg' },
          { de: 1.35, texte: 'FC 92/min' }, { de: 1.75, texte: 'SpO₂ 98 %' },
        ],
        poche: 'Biothérapie',
      },
      s10: {
        titre: 'Le départ', duree: 6.7, heure: '11 h 45', probleme: 10, gel: 4.6,
        resume: 'Adam et sa maman repartent. Trois questions flottent au-dessus de la maman : « Prochaine cure ? », « Quel examen ? », « Et s\'il a de la fièvre ? ».',
        declencheur: 'À la porte, la maman se retourne, les mains vides.',
        sousTitres: [{ de: 0.43, a: 4.6, texte: 'Adam et sa maman repartent **sans aucun document**.' }],
        questions: [
          { de: 1.15, texte: 'Prochaine cure ?' },
          { de: 1.95, texte: 'Quel examen ?' },
          { de: 2.75, texte: 'Et s\'il a de la fièvre ?' },
        ],
      },

      /* Scène 11 : intertitre sur fond uni, le registre se rouvre. */
      s11: {
        titre: 'Huit semaines plus tard', duree: 4.5, heure: '',
        intertitres: [{ de: 0.4, a: 2.1, texte: 'Huit semaines plus tard…' }, { de: 2.3, a: 4.5, texte: '…tout **recommence**.' }],
        registre: 'Registre',
      },
      /* Scène 12 : le final en trois temps (récapitulatif selon le traitement, la phrase, la question). */
      s12: {
        titre: 'Le final', duree: 20.0, heure: '',
        temps: { phrase: 9.0, question: 13.0 },
        recapitulatif: 'Aujourd\'hui, à l\'hôpital de jour :',
        pastille: ['Temps perdu', 'Risque d\'erreur', 'Aucun suivi de l\'évolution du patient'],
        phrase: ['Le problème, ce n\'est pas l\'équipe.', 'C\'est le **système**.'],
        question: ['Et si toutes ces informations étaient au même endroit,', 'accessibles en un clic, par toute l\'équipe ?'],
      },

      /* Planche de la bibliothèque (hors film) : node rendre.js --scenes catalogue --images 0.5,1.5,2.5,3.5,4.5 */
      catalogue: { titre: 'Catalogue', duree: 5.0, heure: '' },
    },

    /* Le film : les scènes dans l'ordre. Une scène sans fichier scenes/sceneNN.js est remplacée par un carton d'attente. */
    film: ['s00', 's01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's08b', 's09', 's10', 's11', 's12'],
  };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.CONFIG;
