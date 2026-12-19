/* =====================================================================
   Vidéo des problèmes — « Arrêt sur image ». Pilote B.
   CONFIG : tous les textes, chiffres et durées du film.
   Les scènes, les personnages et les traitements d'arrêt ne contiennent
   aucun texte ni aucune durée de montage : tout se règle ici.
   (Fichier lu par la page ET par Node pour le son.)
   ===================================================================== */
(function (R) {
  'use strict';
  R.CONFIG = {
    image: { l: 1920, h: 1080, ips: 60 },

    /* Traitement de l'arrêt : 'sobre' (plus tard 'cliche', 'gros-plans'). */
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

    /* Son : nappe de la vidéo d'origine (période de 16 s). */
    son: { debutNappe: 68, periode: 16, fondu: 0.4 },

    /* ------------------------------------------------------------------
       Scènes. Les instants sont en secondes « d'action » : le temps de
       l'histoire, arrêt non compris (le film ajoute la durée de l'arrêt).
       ------------------------------------------------------------------ */
    scenes: {
      s07: {
        duree: 9.7,
        heure: '9 h 38',
        problemesAvant: 6,
        probleme: 7,                 // rang dans `problemes` (1 à 10)
        gel: 4.2,                    // instant du déclencheur
        sousTitres: [
          { de: 0.43, a: 4.2, texte: '9 h 38. La perfusion va **commencer**.' },
          { de: 4.42, a: 6.92, texte: 'C\'était écrit. Sous une **pile de feuilles**.' },
          { de: 7.02, a: 9.7, texte: 'Cette fois, c\'est **la maman** qui s\'en est souvenue.' },
        ],
        bulle: { de: 2.12, a: 4.2, lignes: ['La dernière fois,', 'il est devenu tout rouge…'] },   // s'efface dès que l'action reprend
        feuille: ['Cure n° 5 :', 'prurit et flush', 'du visage', 'à 40 min'],
        poche: 'Biothérapie',
      },
    },

    /* Film du pilote : une seule scène. Le film entier en listera treize. */
    film: ['s07'],
  };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.CONFIG;
