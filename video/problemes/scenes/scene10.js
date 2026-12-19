/* =====================================================================
   Scène 10 — le départ, sans aucun document pour la famille.
   Couloir. Adam et sa maman repartent vers la porte du fond. Pendant
   qu'ils marchent, trois questions viennent flotter au-dessus de la maman,
   une à une, et la suivent. Arrivée près de la porte, elle tourne la tête
   (la tête seule) vers le service, les mains un peu ouvertes devant elle :
   elle n'a rien à emporter. L'arrêt se fait pendant ce geste ; l'objet en
   cause est ses mains vides. Puis la porte s'ouvre et elle regarde devant.

   Une scène rend { defs, fond, persos, image(t) } — voir README.md.
   Textes et instants de montage : CONFIG.scenes.s10.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s10 = function (cfg) {
    const GEL = cfg.gel, PORTE = 1520, FIN_M = 1236, FIN_A = 1398;
    const dx = { courbe: C.doux };

    /* ------------------------------------------------ la maman */
    const mam = M.personnage('maman-debout', {
      x: 372, y: 706, tour: 1, face: 1, leve: 0.05, teteA: 2, boucheL: 13, boucheO: 6, boucheC: 0.6,
      pGx: 356, pGy: 915, pDx: 388, pDy: 915,
    });
    mam.marcher(0.15, 3.7, FIN_M, 12);
    mam.cligner(0.9);
    mam.regarder(1.5, 0.5, { leve: -0.22, teteA: 4 });                                            // elle regarde Adam à côté d'elle
    mam.cligner(2.45);
    mam.regarder(2.75, 0.5, { leve: 0.08, teteA: 1 });                                            // puis devant elle
    mam.cligner(3.4);
    mam.regarder(3.92, 0.5, { face: -1, leve: 0.1, teteA: -3 }, { clin: false });                // elle se retourne vers le service : la tête seule
    mam.bouger(3.98, 0.42, { sourcil: 3, sourcilA: 6, sourcilO: 1, oeil: 1.08, boucheC: -0.2, boucheO: 7 });
    mam.bouger(4.08, 0.7, { mainG: [FIN_M + 84, 688], mainD: [FIN_M - 40, 716] }, { courbe: C.geste({ ant: 0.06, dep: 0.04, pa: 0.18, pm: 0.8 }) });   // les mains s'ouvrent : rien
    // après l'arrêt
    mam.bouger(GEL + 0.35, 0.55, { mainG: [FIN_M + 18, 764], mainD: [FIN_M - 12, 768] }, dx);
    mam.cligner(GEL + 0.45);
    mam.regarder(GEL + 0.7, 0.5, { face: 1, leve: 0.05, teteA: 2 });                             // elle regarde la porte
    mam.bouger(GEL + 0.8, 0.5, { sourcil: 1, sourcilA: 2, oeil: 1, boucheO: 6, boucheC: 0.4 });
    mam.cligner(GEL + 1.6);

    /* ------------------------------------------------ Adam, un pas devant */
    const ada = M.personnage('adam-debout', {
      x: 548, y: 765, tour: 1, face: 1, leve: 0.1, teteA: -2, boucheL: 14, boucheO: 5, boucheC: 1.4,
      pGx: 537, pGy: 915, pDx: 559, pDy: 915,
    });
    ada.marcher(0.1, 3.8, FIN_A, 13);
    ada.cligner(0.6);
    ada.regarder(1.5, 0.45, { face: -1, leve: 0.4, teteA: 5 }, { clin: false });               // il lève les yeux vers sa maman
    ada.regarder(2.3, 0.45, { face: 1, leve: 0.1, teteA: -2 }, { clin: false });
    ada.cligner(3.1);
    ada.regarder(4.0, 0.45, { face: -1, leve: 0.42, teteA: 6 }, { clin: false });               // elle s'est arrêtée : il la regarde
    ada.bouger(4.05, 0.35, { sourcil: 2, oeil: 1.05, boucheC: 0.6 });
    ada.cligner(GEL + 0.6);
    ada.regarder(GEL + 1.0, 0.45, { face: 1, leve: 0.15, teteA: -2 });                          // la porte s'ouvre
    ada.bouger(GEL + 1.1, 0.4, { sourcil: 0, oeil: 1, boucheC: 1.4 });

    /* ------------------------------------------------ les trois questions */
    // décalage du coin haut gauche par rapport à la tête ; elles suivent la maman avec un peu de retard
    const PLACES = [[-470, -150], [-160, -226], [70, -128]];
    function question(t, q, i, ronds) {
      if (t < q.de) return '';
      const k = C.depasse(1.6)(avance(t, q.de, 0.4)), op = avance(t, q.de, 0.18);
      const H = mam.os(t - 0.28).H, b = Math.sin(t * 2.1 + i * 2.2) * 5;
      const w = M.mesure(q.texte, 34) + 56, h = 64, x = H[0] + PLACES[i][0], y = H[1] + PLACES[i][1] + b;
      const ox = Math.min(Math.max(H[0], x + 44), x + w - 44), oy = y + h;   // il naît de son bord bas, du côté de la tête
      // deux petits ronds de pensée vers la tête
      const r1 = [mel(ox, H[0], 0.35), mel(oy, H[1] - 70, 0.42)], r2 = [mel(ox, H[0], 0.68), mel(oy, H[1] - 70, 0.75)];
      const g = `<g transform="translate(${n(ox)} ${n(oy)}) scale(${n(mel(0.5, 1, k))}) translate(${n(-ox)} ${n(-oy)})" opacity="${n(op * 0.97)}">`;
      if (ronds) return g + `<circle cx="${n(r2[0])}" cy="${n(r2[1])}" r="7" fill="url(#t-bulle)"/><circle cx="${n(r1[0])}" cy="${n(r1[1])}" r="11" fill="url(#t-bulle)"/></g>`;
      return g + `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${h}" rx="32" fill="url(#t-bulle)"/>` +
        `<text x="${n(x + w / 2)}" y="${n(y + 44)}" text-anchor="middle" font-size="34" fill="#24406a">${q.texte}</text></g>`;
    }

    /* ------------------------------------------------------------ caméra */
    const cx = new Canal(900), cy = new Canal(540), cz = new Canal(1);
    cx.vers(0, GEL, 1010, C.tresDoux); cz.vers(0, GEL, 1.02, C.lin);
    cz.vers(GEL, 2.1, 1.045, C.tresDoux); cx.vers(GEL, 2.1, 1060, C.tresDoux); cy.vers(GEL, 2.1, 546, C.tresDoux);

    const ouverture = t => C.doux(avance(t, GEL + 0.6, 0.9)) * 0.9;

    return {
      defs: D.defs(),
      fond: D.couloir(),
      persos: { maman: mam, adam: ada },
      image(t) {
        const sM = mam.os(t), sA = ada.os(t);
        let s = D.porteFond(PORTE) + D.porteDevant(PORTE, '', ouverture(t));
        s += D.halo(sM.H[0], sM.H[1] + 40, 330, 0.3) + D.halo(sA.H[0], sA.H[1] + 30, 220, 0.18);
        s += mam.svg(t) + ada.svg(t);
        cfg.questions.forEach((q, i) => { s += question(t, q, i, true); });      // les ronds d'abord : aucune bulle n'en porte un autre
        cfg.questions.forEach((q, i) => { s += question(t, q, i, false); });
        // l'objet : ses deux mains, un peu écartées du corps, vides
        // (de profil, seule la main de devant se voit : l'autre est derrière la robe)
        const m = [sM.bG.M[0] + 10, sM.bG.M[1] - 6], R = 50, rond = [];
        for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14; rond.push([m[0] + R * Math.cos(a), m[1] + R * Math.sin(a)]); }
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          visages: [mam.tete(t), ada.tete(t)],
          objet: {
            x: m[0] - R, y: m[1] - R, l: 2 * R, h: 2 * R,
            contour: rond, caches: [],
          },
        };
      },
    };
  };
})();
