/* =====================================================================
   Scène 9 — les constantes, prises avec soin, notées sur une feuille volante.
   Salle de perfusion, la perfusion coule. L'infirmière, debout près du
   bureau, regarde Adam : les quatre constantes apparaissent une à une.
   Elle baisse les yeux et les note sur la feuille qu'elle tient, puis pose
   la feuille sur la pile du bureau et revient à Adam. Dans son dos, la
   feuille glisse de la pile et passe derrière le bureau : l'arrêt se fait
   quand elle est à moitié cachée. L'équipe fait son travail : c'est la
   feuille volante qui se perd, pas l'infirmière qui néglige.

   Une scène rend { defs, fond, persos, image(t) } — voir README.md.
   Textes et instants de montage : CONFIG.scenes.s09.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal, rad } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s09 = function (cfg) {
    const GEL = cfg.gel, ACCOUDOIR = [754, 738];
    const T_ECRIT = 1.95, D_ECRIT = 1.5;                 // elle note les quatre mesures
    const T_POSE = 3.5, D_POSE = 0.45, T_LACHE = T_POSE + D_POSE + 0.04;   // elle pose la feuille sur la pile
    const T_GLISSE = T_LACHE + 0.08;                      // la feuille commence à glisser
    const BUREAU = [1196, 330];                          // x, largeur : plateau de y = 688 à 704, façade jusqu'à 898
    const FL = 172, FH = 206;                            // la feuille des constantes
    const TIENT = [-72, -36];                            // centre de la feuille par rapport à la main qui la tient
    const A_TENUE = -7, A_POSEE = 3;
    const ECRIT = { lignes: cfg.constantes.map(c => c.texte), couleur: '#24316c', corps: 18, interligne: 34, haut: 52, souligne: false, graine: 91 };
    const dx = { courbe: C.doux };

    /* ------------------------------------------------ l'écriture */
    const pivote = (p, a) => { const r = rad(a); return [p[0] * Math.cos(r) - p[1] * Math.sin(r), p[0] * Math.sin(r) + p[1] * Math.cos(r)]; };
    const REPOS_G = [1556, 628];
    // l'écriture : chaque ligne s'écrit, puis la main revient en début de ligne suivante (sans saut)
    const SEG = D_ECRIT / ECRIT.lignes.length, ECR = 0.5 * SEG, NL = ECRIT.lignes.length;
    function ecrit(t) {
      const u = t - T_ECRIT; if (u <= 0) return 0;
      const i = Math.min(NL - 1, Math.floor(u / SEG)), v = u - i * SEG;
      return Math.min(1, (i + Math.min(1, v / ECR)) / NL);
    }
    const TENUE = { c: [REPOS_G[0] + TIENT[0], REPOS_G[1] + TIENT[1]], a: A_TENUE };   // la main gauche reste immobile pendant l'écriture
    function pointe(e) {
      const o = Object.assign({}, ECRIT, { ecrit: Math.min(0.9999, Math.max(0.0001, e)) }), p = pivote(D.plume(FL, FH, o), TENUE.a);
      return [TENUE.c[0] + p[0], TENUE.c[1] + p[1]];
    }
    function pointeBrute(t) {
      const u = t - T_ECRIT, i = Math.max(0, Math.min(NL - 1, Math.floor(u / SEG))), v = u - i * SEG;
      if (u <= 0 || v < ECR || i === NL - 1) return pointe(ecrit(t));
      const a = pointe((i + 0.999) / NL), b = pointe((i + 1.001) / NL), k = C.doux((v - ECR) / (SEG - ECR));
      return [mel(a[0], b[0], k), mel(a[1], b[1], k)];
    }
    function plume(t) {                                              // moyenne glissante : la main suit la pointe en souplesse
      let x = 0, y = 0;
      for (let j = -4; j <= 4; j++) { const p = pointeBrute(t + j * 0.024); x += p[0]; y += p[1]; }
      return [x / 9 + 11 + 1.4 * Math.sin(t * 41), y / 9 - 21 + 1.8 * Math.sin(t * 53)];
    }

    /* ------------------------------------------------ l'infirmière */
    const REPOS_D = [1566, 640];
    const POSE_G = [1452, 618];                          // la main qui dépose la feuille sur la pile
    const inf = M.personnage('infirmiere', {
      x: 1612, y: 694, penche: -2, tour: -1, face: -1, leve: -0.12, teteA: -3, sourcilO: 1,
      boucheL: 14, boucheO: 6, pGx: 1590, pGy: 915, pDx: 1634, pDy: 915, mainG: REPOS_G, mainD: REPOS_D,
    });
    inf.cligner(0.3);
    inf.regarder(0.42, 0.4, { leve: 0.22, teteA: -6 });                                          // elle lève les yeux vers les mesures
    inf.bouger(0.55, 0.3, { oeil: 1.06, sourcil: 2 });
    inf.cligner(1.15);
    inf.regarder(1.9, 0.38, { leve: -0.5, teteA: 5 });                                           // puis vers sa feuille
    inf.bouger(1.95, 0.35, { oeil: 1, sourcil: 1 }, dx);
    inf.bouger(1.48, 0.4, { penche: -8 }, dx);                                                   // elle se penche un peu sur sa feuille
    inf.bouger(1.5, 0.33, { mainD: plume(T_ECRIT - 0.09) }, { courbe: C.doux });                 // le stylo vient à la feuille
    inf.cligner(2.7);
    inf.bouger(2.3, 0.9, { mainD: plume(T_ECRIT + D_ECRIT) }, dx);                              // (sous la main tenue : rejoint la fin de l'écriture)
    inf.bouger(T_ECRIT + D_ECRIT + 0.02, 0.4, { mainD: REPOS_D }, dx);                            // le stylo se retire
    inf.regarder(T_POSE - 0.08, 0.36, { leve: -0.62, teteA: 6 });                                 // elle regarde la pile
    inf.bouger(T_POSE, D_POSE, { penche: -9, mainG: POSE_G }, { courbe: C.doux });               // et y pose la feuille
    inf.bouger(T_LACHE + 0.02, 0.55, { penche: -2, mainG: [1588, 706] }, { courbe: C.doux });
    inf.regarder(T_LACHE + 0.04, 0.42, { leve: -0.1, teteA: -4 });                               // elle revient à Adam
    inf.bouger(T_LACHE + 0.1, 0.3, { sourcil: 1.5, oeil: 1.02, boucheC: 0.8 });
    inf.cligner(T_LACHE - 0.2);
    // après l'arrêt : elle surveille la perfusion
    inf.regarder(GEL + 0.55, 0.45, { leve: 0.18, teteA: -2 });
    inf.cligner(GEL + 0.9);
    inf.bouger(GEL + 1.2, 0.3, { teteA: -7, teteY: 2 }, dx).bouger(GEL + 1.5, 0.36, { teteA: -3, teteY: 0 }, dx);
    inf.regarder(GEL + 1.7, 0.4, { leve: -0.12, teteA: -4 });

    /* ------------------------------------------------ Adam et sa maman */
    const ada = M.personnage('adam', {
      x: 704, y: 752, penche: -9, tour: 1, teteX: -6, face: 1, leve: 0.2, teteA: -4,
      boucheL: 14, boucheO: 5, boucheC: 1.4, pliG: 1, mainG: ACCOUDOIR, eD: -6, cD: -3,
    });
    ada.tenir('G', -9, 99, ACCOUDOIR, 0);
    ada.cligner(0.8);
    ada.regarder(1.4, 0.45, { face: 1, leve: 0.32, teteA: -6 }, { clin: false });              // il regarde l'infirmière
    ada.cligner(2.9);
    ada.regarder(3.35, 0.5, { face: 0.3, leve: 0.05, teteA: 2 }, { clin: false });              // puis sa maman
    ada.bouger(3.5, 0.4, { boucheC: 2 });
    ada.cligner(GEL + 0.7);
    ada.regarder(GEL + 1.3, 0.5, { face: 1, leve: 0.25, teteA: -4 }, { clin: false });

    const mam = M.personnage('maman', { x: 290, y: 772, penche: 4, tour: 1, face: 1, leve: 0.12, teteA: -2, boucheL: 13, boucheO: 6, boucheC: 0.8, mainG: [336, 748] });
    mam.cligner(0.55);
    mam.regarder(1.6, 0.5, { leve: 0.25, teteA: -4 });
    mam.cligner(2.35);
    mam.regarder(3.45, 0.45, { leve: 0.05, teteA: 3 });                                          // elle regarde Adam
    mam.bouger(3.6, 0.4, { boucheC: 1.6 });
    mam.cligner(GEL + 1.1);

    /* ------------------------------------------------ la feuille des constantes */
    const angleTenu = t => mel(A_TENUE, A_POSEE, C.doux(avance(t, T_POSE, D_POSE)));
    const tenue = t => { const m = inf.os(t).bG.M; return [m[0] + TIENT[0], m[1] + TIENT[1]]; };
    const LACHE = tenue(T_LACHE);                                    // où la feuille est posée
    function glisse(t) {                                             // elle part en arrière, s'incline, s'enfonce derrière le bureau
      const u = Math.max(0, t - T_GLISSE), q = Math.min(1, u / 0.7), k = Math.pow(q, 1.6);
      return { c: [LACHE[0] - 26 * k, LACHE[1] + 290 * k], a: A_POSEE - 9 * k };
    }
    function feuille(t) {
      if (t < T_LACHE) return { c: tenue(t), a: angleTenu(t) };
      return glisse(t);
    }
    inf.tenir('G', -9, T_POSE, REPOS_G, 0.1);                          // la main qui tient la feuille reste immobile pendant l'écriture
    inf.tenir('D', T_ECRIT - 0.09, T_ECRIT + D_ECRIT, plume, 0.12);

    /* la pile du bureau : quelques feuilles volantes déjà posées */
    const PILE = [[1334, 618, 196, 196, -5, '#e7e0cd', 3], [1404, 606, 188, 212, 6, '#ece5d2', 9], [1372, 626, 200, 180, -1, '#f1ead8', 14]];
    function pile() {
      let s = '';
      PILE.forEach(p => { s += D.feuille(p[0], p[1], p[2], p[3], p[4], { teinte: p[5], gribouillis: [36, 4], graine: p[6], encre: 0.55 }); });
      return s;
    }

    /* les constantes, une à une, au-dessus du bureau */
    function mesures(t) {
      let s = '';
      const part = 1 - C.doux(avance(t, T_POSE + 0.1, 0.45));
      cfg.constantes.forEach((m, i) => {
        if (t < m.de || part <= 0) return;
        s += D.pastille(1032, 236 + i * 78, m.texte, mel(0.6, 1, C.depasse(1.8)(avance(t, m.de, 0.36))) * mel(0.96, 1, part), avance(t, m.de, 0.14) * part);
      });
      return s;
    }

    /* ------------------------------------------------------------ caméra */
    const cx = new Canal(960), cy = new Canal(540), cz = new Canal(1);
    cz.vers(0, GEL, 1.025, C.lin); cx.vers(0, GEL, 990, C.lin);
    cz.vers(GEL, 2.2, 1.05, C.tresDoux); cx.vers(GEL, 2.2, 1030, C.tresDoux); cy.vers(GEL, 2.2, 548, C.tresDoux);

    return {
      defs: D.defs(),
      fond: D.salle(),
      persos: { infirmiere: inf, maman: mam, adam: ada },
      image(t) {
        const sI = inf.os(t), sA = ada.os(t), f = feuille(t), posee = t >= T_LACHE;
        let s = D.halo(sI.H[0] - 20, sI.H[1] + 30, 360, 0.32) + D.halo(690, 566, 290, 0.2) + D.halo(1380, 600, 260, 0.16);
        s += D.chaise(290) + mam.svg(t) + D.fauteuilDossier() + ada.svg(t) + D.fauteuilAssise();
        s += D.potence(cfg.poche, (t * 1.7) % 1) + D.tubulure(sA.bG.M, 0) + D.molette(-9) + M.pansement(sA, 'G');
        s += pile();
        const dessin = D.feuille(f.c[0], f.c[1], FL, FH, f.a, Object.assign({}, ECRIT, { ecrit: ecrit(t) }));
        if (posee) s += `<clipPath id="c-s09-derriere"><rect x="${BUREAU[0] - 300}" y="0" width="${BUREAU[1] + 600}" height="894"/></clipPath><g clip-path="url(#c-s09-derriere)">${dessin}</g>`;   // posée : elle passe derrière le bureau
        s += D.bureau(BUREAU[0], BUREAU[1]);
        if (!posee) s += dessin;                                      // tenue : devant le bureau, sous les mains de l'infirmière
        s += inf.svg(t) + M.objetTenu(sI.bD, 'stylo', { angle: 28 });
        s += mesures(t);
        const coins = D.coins(f.c[0], f.c[1], FL, FH, f.a);
        const xs = coins.map(c => c[0]), ys = coins.map(c => c[1]);
        const x0 = Math.min(...xs), y0 = Math.min(...ys), yb = Math.min(Math.max(...ys), 704);
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          visages: [mam.tete(t), ada.tete(t), inf.tete(t)],
          objet: {
            x: x0, y: y0, l: Math.max(...xs) - x0, h: Math.max(40, yb - y0),
            contour: coins,
            caches: [[[BUREAU[0] - 14, 688], [BUREAU[0] + BUREAU[1] + 14, 688], [BUREAU[0] + BUREAU[1] + 14, 900], [BUREAU[0] - 14, 900]]],
          },
        };
      },
    };
  };
})();
