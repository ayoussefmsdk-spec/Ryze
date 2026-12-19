/* =====================================================================
   Scène 3 — la pesée : la dose est à recalculer à la main.
   1. Adam monte sur la balance, sa maman le regarde ; l'infirmière tient
      la feuille de dose de la dernière cure.
   2. L'afficheur hésite (27, 29, 27) puis se pose sur 28 kg ; l'infirmière
      regarde le chiffre, puis sa feuille (« 125 mg (25 kg) ») : l'arrêt
      tombe pendant qu'elle relève la feuille vers ses yeux.
   3. Gros plan : une main écrit le calcul, « 5 mg/kg × 28 kg = ? ».
   Deux objets en cause : l'afficheur et la feuille (deux contours).
   Textes et instants de montage : CONFIG.scenes.s03.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s03 = function (cfg) {
    const GEL = cfg.gel, BAL = 640, MONDE = D.MONDE;
    const T_GP = GEL + 0.5, T_ECRIT = GEL + 1.0, D_ECRIT = 1.3;           // gros plan, puis l'écriture du calcul
    const ECRAN = [BAL + 10, 486, 124, 70];                                 // l'afficheur de la balance
    const dx = { courbe: C.doux };

    /* ------------------------------------------------ Adam monte sur la balance */
    const ada = M.personnage('adam-debout', {
      x: 430, y: 769, tour: 1, face: 1, leve: -0.35, teteA: -3, boucheL: 13, boucheO: 5, boucheC: 0.6,
      pGx: 419, pGy: 915, pDx: 441, pDy: 915, eG: 3, eD: -3,
    });
    const pas = { courbe: C.doux };
    // premier pied (devant) sur le plateau ; le corps avance un peu et fléchit (la jambe d'appui ne s'étire jamais)
    ada.bouger(0.3, 0.44, { pDx: 582 }, pas).bouger(0.3, 0.24, { pDy: 850 }, pas).bouger(0.54, 0.24, { pDy: 872 }, pas);
    ada.bouger(0.32, 0.5, { x: 470, y: 774, penche: 5 }, pas);
    ada.bouger(0.32, 0.44, { eG: -12, eD: 10 }, pas);
    // le second pied quitte le sol, puis le corps monte sur la jambe d'avant
    ada.bouger(0.8, 0.46, { pGx: 567 }, pas).bouger(0.8, 0.22, { pGy: 846 }, pas).bouger(1.02, 0.26, { pGy: 872 }, pas);
    ada.bouger(0.86, 0.5, { x: 578, y: 726, penche: 0 }, pas);
    ada.bouger(1.1, 0.3, { pDx: 589 }, pas);
    ada.bouger(0.82, 0.5, { eG: 3, eD: -3 }, { courbe: C.ressort(4, 0.7) });
    ada.regarder(1.32, 0.4, { leve: 0.32, teteA: -5 });                     // il lève les yeux vers l'afficheur
    ada.cligner(2.05);
    ada.bouger(2.62, 0.4, { boucheC: 2.4, boucheL: 15 });                    // content : le chiffre est posé
    ada.regarder(2.85, 0.42, { leve: 0.15, teteA: 2 }, { clin: false });     // puis vers l'infirmière

    /* ------------------------------------------------ sa maman, derrière lui */
    const mam = M.personnage('maman-debout', {
      x: 250, y: 706, tour: 1, face: 1, leve: -0.25, teteA: 4, boucheL: 13, boucheO: 6, boucheC: 0.8,
      pGx: 234, pGy: 915, pDx: 266, pDy: 915, mainG: [312, 704], mainD: [290, 716],
    });
    mam.regarder(0.5, 0.45, { leve: -0.12, teteA: 2 }, { clin: false });     // elle suit les pas d'Adam
    mam.cligner(1.55);
    mam.regarder(1.6, 0.45, { leve: 0.1, teteA: -2 });                       // puis l'afficheur
    mam.bouger(2.7, 0.45, { boucheC: 1.8, sourcil: 1 });
    mam.cligner(GEL + 0.9);

    /* ------------------------------------------------ l'infirmière et sa feuille */
    const BAS = [1046, 662], HAUT = [1040, 628];
    const inf = M.personnage('infirmiere', {
      x: 1140, y: 694, tour: -1, face: -1, leve: -0.5, teteA: 5, boucheL: 14, boucheO: 6, boucheC: 0.8, sourcilO: 1,
      pGx: 1118, pGy: 915, pDx: 1162, pDy: 915, eG: 2, cG: -8, mainD: BAS,
    }, { lisere: [-7, -3] });
    inf.cligner(0.25);
    inf.regarder(0.55, 0.5, { leve: -0.62, teteA: 6 }, { clin: false });     // elle regarde Adam monter
    inf.bouger(1.1, 0.4, { boucheC: 1.6 });
    inf.cligner(1.7);
    inf.regarder(2.66, 0.34, { leve: -0.12, teteA: -2 });                    // le chiffre se pose : elle le lit
    inf.bouger(2.7, 0.3, { sourcil: 1.5, boucheC: 0.6 });
    inf.regarder(3.22, 0.42, { leve: -0.58, face: -0.82, teteA: 4 }, { clin: false });   // puis la feuille
    inf.bouger(3.26, 0.62, { mainD: HAUT, penche: -2 }, { courbe: C.geste({ ant: 0.05, dep: 0.03, pa: 0.16, pm: 0.8 }) });   // elle la relève vers ses yeux
    inf.bouger(3.4, 0.3, { sourcil: 4, oeil: 1.1, boucheC: 0 });            // fini avant l'arrêt
    // après l'arrêt
    inf.cligner(GEL + 0.25);
    inf.bouger(GEL + 0.2, 0.5, { sourcil: 2, oeil: 1 });

    // la feuille de dose sur sa planchette, tenue par le bas
    const FL = 236, FH = 128, ANG = -4;
    const planchette = m => [m[0] - 30, m[1] - 50];
    const FEUILLE = { lignes: cfg.feuille, couleur: '#24316c', corps: 25, interligne: 42, haut: 46, graine: 30 };
    function feuille(t) {
      const c = planchette(inf.os(t).bD.M);
      return `<g transform="translate(${n(c[0])} ${n(c[1])}) rotate(${ANG})"><rect x="${-FL / 2 - 10}" y="${-FH / 2 - 12}" width="${FL + 20}" height="${FH + 22}" rx="6" fill="#8a6a43"/><rect x="-28" y="${-FH / 2 - 18}" width="56" height="14" rx="4" fill="#5d6a72"/></g>` +
        D.feuille(c[0], c[1] + 2, FL, FH, ANG, FEUILLE);
    }

    function piece(t) {
      const aff = cfg.balance.filter(b => b.de <= t).pop().texte;
      let s = D.halo(inf.os(t).H[0] + 20, 470, 340, 0.3) + D.halo(680, 560, 300, 0.22);
      s += mam.svg(t) + D.balance(BAL, aff) + ada.svg(t) + inf.svg(t) + feuille(t);
      return s;
    }

    /* ------------------------------------------------ gros plan : le calcul à la main */
    const GL = 400, GH = 236, GK = 2;
    const GP = { lignes: cfg.feuille.concat([cfg.calcul]), couleur: '#24316c', corps: 27, interligne: 56, haut: 54, graine: 31 };
    function grosPlan(t) {
      const k = C.doux(avance(t, T_GP, 0.32)); if (k <= 0) return '';
      const p = avance(t, T_ECRIT, D_ECRIT), o = Object.assign({ ecrit: (2 + p) / 3 }, GP);
      const ech = mel(1.82, GK, C.tresDoux(avance(t, T_GP, 2.2))), cy = 470;
      let s = `<g opacity="${n(k)}"><rect x="${MONDE.x0}" y="${MONDE.y0}" width="${MONDE.x1 - MONDE.x0}" height="${MONDE.y1 - MONDE.y0}" fill="#131d20"/>` + D.halo(960, 480, 780, 0.28);
      s += `<g transform="translate(960 ${cy}) scale(${n(ech)})"><rect x="${-GL / 2 - 22}" y="${-GH / 2 - 24}" width="${GL + 44}" height="${GH + 44}" rx="10" fill="#8a6a43"/><rect x="-52" y="${-GH / 2 - 36}" width="104" height="26" rx="6" fill="#5d6a72"/>${D.feuille(0, 4, GL, GH, 0, o)}</g>`;
      // la main et le stylo : elle arrive, suit l'écriture, puis se retire
      const arrive = C.doux(avance(t, T_GP + 0.1, 0.55)), part = C.doux(avance(t, T_ECRIT + D_ECRIT + 0.25, 0.45));
      if (part < 1) {
        const q = D.plume(GL, GH, Object.assign({}, o, { ecrit: Math.max(o.ecrit, 2 / 3 + 0.0001) })), vif = p > 0 && p < 1 ? 1 : 0;
        const px = 960 + ech * q[0] + (1 - arrive) * 520 + part * 560 + vif * 2.2 * Math.sin(t * 43);
        const py = cy + ech * (q[1] + 4) + (1 - arrive) * 380 + part * 400 + vif * 3 * Math.sin(t * 57);
        s += D.mainGrosPlan(px, py, { stylo: '#24316c' });
      }
      return s + '</g>';
    }

    /* ------------------------------------------------ caméra */
    const cx = new Canal(800), cy = new Canal(585), cz = new Canal(1.06);
    cz.vers(0, GEL, 1.08, C.lin); cx.vers(0, GEL, 792, C.lin);

    return {
      defs: D.defs(),
      fond: D.salle(),
      persos: { maman: mam, adam: ada, infirmiere: inf },
      image(t) {
        const s = (t < T_GP + 0.4 ? piece(t) : '') + grosPlan(t);
        const c = planchette(inf.os(t).bD.M), sheet = D.coins(c[0], c[1] + 2, FL, FH, ANG);
        const ecran = [[ECRAN[0], ECRAN[1]], [ECRAN[0] + ECRAN[2], ECRAN[1]], [ECRAN[0] + ECRAN[2], ECRAN[1] + ECRAN[3]], [ECRAN[0], ECRAN[1] + ECRAN[3]]];
        const xs = sheet.map(q => q[0]).concat([ECRAN[0], ECRAN[0] + ECRAN[2]]), ys = sheet.map(q => q[1]).concat([ECRAN[1], ECRAN[1] + ECRAN[3]]);
        const x0 = Math.min(...xs), y0 = Math.min(...ys);
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          visages: [mam.tete(t), ada.tete(t), inf.tete(t)],
          objet: { x: x0, y: y0, l: Math.max(...xs) - x0, h: Math.max(...ys) - y0, contour: [ecran, sheet], caches: [] },
        };
      },
    };
  };
})();
