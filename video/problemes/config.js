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

    /* Son : nappe de la vidéo d'origine (période de 16 s). */
    son: { debutNappe: 68, periode: 16, fondu: 0.4 },

    /* ------------------------------------------------------------------
       Scènes. Les instants sont en secondes « d'action » : le temps de
       l'histoire, arrêt non compris (le film ajoute la durée de l'arrêt).
       ------------------------------------------------------------------ */
    scenes: {
      /* Scène 7 : retour en arrière sur la cure n° 5, puis aujourd'hui 9 h 38. */
      s07: {
        duree: 13.0,
        heure: '9 h 38',
        problemesAvant: 6,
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
    },

    /* Scènes montées, dans l'ordre. Pour l'instant : la scène 7 seule ; le film entier en listera treize. */
    film: ['s07'],
  };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.CONFIG;
