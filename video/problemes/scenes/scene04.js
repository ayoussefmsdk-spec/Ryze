/* =====================================================================
   Scène 4 — la validation de la dose : une réponse sur un bout de papier.
   1. L'infirmière traverse le couloir jusqu'à la porte « Consultation ».
      Derrière la vitre, le médecin parle avec une autre famille.
   2. Elle frappe ; il se tourne aussitôt, entrouvre la porte et répond
      (bulle « 140 mg ») : personne n'est en faute, tout va vite.
   3. Elle note la dose sur un bout de papier et le glisse dans sa poche :
      l'arrêt tombe quand le papier est à moitié dans la poche.
   4. Le médecin retourne à sa consultation ; elle repart vers la salle.
   Textes et instants de montage : CONFIG.scenes.s04.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s04 = function (cfg) {
    const GEL = cfg.gel, PX = 1180, Q = cfg.question, R = cfg.reponse;
    const T_OUVRE = 3.1, T_FERME = 5.0, T_STYLO = 4.08, T_ECRIT = [4.22, 4.86], T_POCHE = 5.02, T_RENTRE = [5.28, 0.6];
    const dx = { courbe: C.doux };

    /* ------------------------------------------------ l'infirmière */
    const inf = M.personnage('infirmiere', {
      x: 500, y: 694, tour: 1, face: 1, leve: 0, teteA: 0, boucheL: 14, boucheO: 6, sourcilO: 1,
      pGx: 478, pGy: 915, pDx: 522, pDy: 915, eG: -3, cG: 6, eD: 2, cD: -6,
    });
    inf.marcher(0.22, 2.24, 1060, 8);                                         // elle traverse le couloir
    inf.cligner(0.9);
    inf.regarder(1.7, 0.4, { leve: 0.12, teteA: -2 }, { clin: false });       // elle cherche le médecin derrière la vitre
    inf.bouger(2.47, 0.49, { mainD: [1184, 604], penche: 3 }, dx);                // elle frappe
    inf.bouger(2.96, 0.08, { mainD: [1194, 606] }, dx).bouger(3.04, 0.1, { mainD: [1182, 604] }, dx);
    inf.bouger(3.14, 0.08, { mainD: [1194, 608] }, dx).bouger(3.22, 0.12, { mainD: [1182, 605] }, dx);
    inf.bouger(3.34, 0.45, { mainD: [1112, 650], penche: 0 }, dx);
    inf.regarder(3.28, 0.4, { leve: 0.05, teteA: 2 });                        // la porte s'ouvre : elle le regarde
    inf.bouger(Q.de - 0.05, 0.15, { parle: 1, boucheO: 7 }).bouger(Q.a - 0.2, 0.2, { parle: 0, boucheO: 6 });
    inf.bouger(3.8, 0.42, { mainD: [1092, 580] }, dx);                       // le stylo, pris dans la poche de poitrine
    inf.bouger(3.92, 0.62, { mainG: [1126, 612] }, dx).bouger(4.22, 0.3, { mainD: [1138, 600] }, dx);
    inf.regarder(4.2, 0.3, { leve: -0.4, teteA: 4 }, { clin: false });        // elle écrit
    inf.bouger(4.9, 0.25, { teteA: -5, teteY: 2 }, dx).bouger(5.15, 0.3, { teteA: 0, teteY: 0 }, dx);   // merci, d'un signe de tête
    inf.bouger(4.9, 0.4, { mainD: [1116, 664], boucheC: 1.4 }, dx);
    inf.regarder(T_POCHE, 0.4, { leve: -0.48 }, { clin: false });
    inf.bouger(T_POCHE, 0.62, { mainG: [1076, 694], penche: 1 }, { courbe: C.geste({ ant: 0.05, dep: 0.03, pa: 0.16, pm: 0.8 }) });   // le papier vers la poche
    // après l'arrêt : elle repart vers la salle
    inf.cligner(GEL + 0.3);
    inf.regarder(GEL + 0.5, 0.45, { face: -1, leve: 0, teteA: 0 }, { clin: false });
    inf.bouger(GEL + 0.55, 0.45, { mainG: [1080, 640] }, dx);
    inf.bouger(GEL + 0.88, 0.42, { tour: -1 }, { courbe: C.doux });           // demi-tour bref, pris dans le premier pas
    inf.marcher(GEL + 1.15, 1.4, 700, 5);

    const ecrit = t => {                                                       // le bout de papier, lettre après lettre
      const k = avance(t, T_ECRIT[0], T_ECRIT[1] - T_ECRIT[0]);
      return cfg.papier.slice(0, Math.round(k * cfg.papier.length));
    };
    const rentre = t => C.doux(avance(t, T_RENTRE[0], T_RENTRE[1]));
    const PAPIER = 1.5;                                                        // grandeur du bout de papier (1 = 56 × 40 px)
    function papier(t) {
      const m = inf.os(t).bG.M, k = 1 - rentre(t);
      const haut = -40 + 40 * (1 - k), bas = Math.min(0, -44 + 46 * k) + 40 * (1 - k);
      const E = PAPIER;                                                         // le papier est dessiné agrandi : son contour aussi
      return { m, contour: [[m[0] - 26 * E, m[1] + (haut - 6) * E], [m[0] + 38 * E, m[1] + (haut - 9) * E], [m[0] + 38 * E, m[1] + (bas + 3) * E], [m[0] - 26 * E, m[1] + (bas + 3) * E]] };
    }

    /* ------------------------------------------------ derrière la vitre */
    const med = M.personnage('medecin', {
      x: 1300, y: 694, tour: -0.6, face: 0.8, leve: -0.15, teteA: -3, boucheL: 14, boucheO: 6, boucheC: 0.8,
      pGx: 1280, pGy: 915, pDx: 1322, pDy: 915, eG: 2, cG: -8, eD: -3, cD: -6,
    });
    med.bouger(0.6, 0.15, { parle: 1 }).bouger(1.5, 0.2, { parle: 0 });     // il parle avec la famille
    med.cligner(1.3);
    med.bouger(1.8, 0.4, { teteA: -6, teteY: 2 }, dx).bouger(2.2, 0.4, { teteA: -2, teteY: 0 }, dx);
    med.bouger(2.2, 0.15, { parle: 1 }).bouger(2.75, 0.2, { parle: 0 });
    med.regarder(2.95, 0.36, { face: -1, leve: 0, teteA: 2 });               // on frappe : il se tourne aussitôt
    med.marcher(3.12, 0.62, 1372, 2);                                         // et passe la tête par la porte
    med.bouger(3.72, 0.45, { penche: -7 }, dx);
    med.bouger(3.6, 0.3, { boucheC: 1.3, sourcil: 1 });
    med.bouger(R.de - 0.03, 0.12, { parle: 1 }).bouger(R.de + 0.5, 0.2, { parle: 0 });
    med.bouger(4.5, 0.22, { teteA: -7, teteY: 3 }, dx).bouger(4.72, 0.3, { teteA: -2, teteY: 0 }, dx);   // d'accord, d'un signe de tête
    med.regarder(4.92, 0.36, { face: 0.8, leve: -0.15, teteA: -3 });         // il retourne à sa consultation
    med.bouger(4.95, 0.4, { penche: 0 }, dx);
    med.marcher(5.02, 0.6, 1300, 2);
    med.cligner(GEL + 1.2);
    med.bouger(GEL + 0.9, 0.15, { parle: 1 }).bouger(GEL + 1.8, 0.2, { parle: 0 });

    const autre = M.personnage('maman-sara-debout', {                         // l'autre famille, à moitié cachée par le cadre
      x: 1494, y: 706, tour: -1, face: -1, leve: 0.05, teteA: 3, boucheL: 13, boucheO: 6, boucheC: 0.6,
      pGx: 1478, pGy: 915, pDx: 1510, pDy: 915, mainD: [1432, 700],
    });
    autre.cligner(1.1); autre.cligner(3.9); autre.cligner(GEL + 1.6);
    autre.regarder(3.0, 0.4, { leve: 0.1, teteA: 0 }, { clin: false });

    const ouverture = t => C.doux(avance(t, T_OUVRE, 0.45)) * (1 - C.doux(avance(t, T_FERME + 0.12, 0.5)));

    const bulle = (b, x, y, l, h, pointe, t) => (t < b.de || t > b.a + 0.2) ? '' :
      D.bulle(x, y, l, h, [b.texte], pointe, mel(0.55, 1, C.depasse(1.7)(avance(t, b.de, 0.34))) * mel(1, 0.94, avance(t, b.a, 0.2)), avance(t, b.de, 0.12) * (1 - avance(t, b.a, 0.2)));

    /* ------------------------------------------------ caméra */
    const cx = new Canal(840), cy = new Canal(548), cz = new Canal(1);
    cx.vers(0, 3.2, 1010, C.tresDoux); cz.vers(0, GEL, 1.03, C.lin);
    cx.vers(GEL + 0.6, 2.0, 940, C.tresDoux);

    return {
      defs: D.defs(),
      fond: D.mur() + D.fenetre(-60, 186) + `<rect x="358" y="288" width="234" height="594" fill="#0b1519"/><rect x="370" y="300" width="210" height="580" fill="#3f6168"/><rect x="392" y="330" width="166" height="250" rx="6" fill="#36555c"/><circle cx="552" cy="620" r="8" fill="#c9a877"/>`,
      persos: { infirmiere: inf, medecin: med, 'autre maman': autre },
      image(t) {
        const sI = inf.os(t), p = papier(t);
        let s = D.porteFond(PX) + D.derriereVitre(PX, autre.svg(t) + med.svg(t)) + D.porteDevant(PX, 'Consultation', ouverture(t));
        s += D.halo(sI.H[0] + 20, 470, 330, 0.26) + inf.svg(t);
        s += M.objetTenu(sI.bG, 'papier', { texte: ecrit(t), rentre: rentre(t), graine: 4, echelle: PAPIER });
        if (t >= T_STYLO) s += M.objetTenu(sI.bD, 'stylo', { angle: 20 });
        s += bulle(Q, 820, 248, 330, 84, [1092, 372], t) + bulle(R, 1440, 262, 220, 84, [1420, 398], t);
        const xs = p.contour.map(q => q[0]), ys = p.contour.map(q => q[1]);
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          visages: [inf.tete(t), med.tete(t)],
          objet: { x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), contour: p.contour, caches: [] },
        };
      },
    };
  };
})();
