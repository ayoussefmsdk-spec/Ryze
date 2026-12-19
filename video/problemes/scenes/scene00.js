/* =====================================================================
   Scène 0 — l'arrivée. Couloir « Hôpital de jour », 8 h 30.
   Adam et sa maman entrent par la gauche ; elle a la main posée sur
   son épaule. Adam lève les yeux vers le panneau, puis voit
   l'infirmière qui les attend près de la porte : elle se retourne,
   sourit, avance d'un pas et les accueille ; Adam lui fait un petit
   signe, sa maman salue d'un signe de tête. Pas d'arrêt.
   Textes et durée : CONFIG.scenes.s00.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, Canal } = M;
  window.SCENES = window.SCENES || {};

  window.SCENES.s00 = function (cfg) {
    const dx = { courbe: C.doux };
    const FIN = 3.9;                                               // fin de la marche

    /* ------------------------------------------------ la maman et Adam */
    const mam = M.personnage('maman-debout', {
      x: 40, y: 706, tour: 1, face: 1, leve: 0.05, teteA: 2, boucheL: 13, boucheO: 6, boucheC: 0.6,
      pGx: 24, pGy: 915, pDx: 56, pDy: 915,
    });
    const ada = M.personnage('adam-debout', {
      x: 140, y: 765, tour: 1, face: 1, leve: 0.1, teteA: 0, boucheL: 13, boucheO: 5, boucheC: 1,
      pGx: 129, pGy: 915, pDx: 151, pDy: 915,
    });
    mam.marcher(0, FIN, 1045, 13);                                  // 76 px par pas
    ada.marcher(0.05, FIN - 0.05, 1150, 15);                        // l'enfant fait de plus petits pas
    // la main de la maman reste sur l'épaule d'Adam
    mam.tenir('G', -9, 99, t => { const e = ada.os(t).bD.E; return [e[0] - 4, e[1] + 10]; }, 0);

    // Adam : il regarde le panneau, puis découvre l'infirmière, sourit et lui fait signe
    ada.regarder(0.7, 0.5, { leve: 0.45, teteA: -6 });
    ada.cligner(1.5);
    ada.regarder(2.35, 0.45, { leve: 0.2, teteA: 3 });
    ada.bouger(2.6, 0.4, { boucheC: 2.4, boucheL: 15 });
    ada.bouger(3.95, 0.3, { mainG: [1214, 716] }, { courbe: C.doux }).bouger(4.2, 0.6, { mainG: [1188, 612] }, { courbe: C.geste({ dep: 0.05, pm: 0.75 }) });   // le coude se plie, puis la main monte
    ada.bouger(4.8, 0.16, { mainG: [1194, 604] }, dx).bouger(4.96, 0.16, { mainG: [1180, 614] }, dx).bouger(5.12, 0.16, { mainG: [1194, 604] }, dx);
    ada.bouger(5.35, 0.65, { mainG: [1200, 720] }, { courbe: C.doux });
    ada.cligner(5.4);

    // la maman : elle regarde devant elle, puis l'infirmière ; signe de tête et bonjour
    mam.cligner(0.9);
    mam.regarder(1.6, 0.4, { leve: -0.12, teteA: -3 });
    mam.regarder(2.9, 0.45, { leve: 0.05, teteA: 2 });
    mam.bouger(3.1, 0.45, { boucheC: 2, boucheL: 15 });
    mam.cligner(3.7);
    mam.bouger(4.25, 0.22, { teteA: 7, teteY: 3 }, dx).bouger(4.47, 0.42, { teteA: 1, teteY: 0 }, { courbe: C.geste({ dep: 0.1, pm: 0.7 }) });
    mam.bouger(4.3, 0.12, { parle: 1 }).bouger(4.75, 0.2, { parle: 0 });
    mam.regarder(5.3, 0.5, { leve: 0.25, teteA: 5 });              // elle regarde Adam

    /* ------------------------------------------------ l'infirmière */
    const inf = M.personnage('infirmiere', {
      x: 1470, y: 694, tour: -1, face: 0.6, leve: 0.1, teteA: 2, boucheL: 14, boucheO: 6, boucheC: 0.6,
      pGx: 1448, pGy: 915, pDx: 1492, pDy: 915, eD: -4, cD: -8, eG: 4, cG: -40,
    });
    inf.cligner(0.6);
    inf.regarder(1.75, 0.5, { face: -1, leve: 0, teteA: -2 });      // elle les entend arriver : le regard, puis la tête
    inf.bouger(2.15, 0.45, { boucheC: 2.2, boucheL: 16, sourcil: 1 });
    inf.marcher(2.9, 0.75, 1405, 2);                                // un pas vers eux
    inf.bouger(3.7, 0.5, { eD: -8, cD: -62 }, { courbe: C.geste({ ant: 0.05, dep: 0.06, pa: 0.18, pm: 0.78 }) });   // main ouverte, accueillante
    inf.bouger(3.75, 0.12, { parle: 1 }).bouger(4.4, 0.2, { parle: 0 });
    inf.bouger(3.95, 0.22, { teteA: -6, teteY: 2 }, dx).bouger(4.17, 0.4, { teteA: -1, teteY: 0 }, { courbe: C.geste({ dep: 0.1, pm: 0.7 }) });
    inf.cligner(4.6);
    inf.regarder(5.05, 0.5, { face: 0.4, leve: 0.05, teteA: 2 });   // elle montre la salle, au fond
    inf.bouger(5.1, 0.6, { eD: -8, cD: -14 }, { courbe: C.lent });

    /* ------------------------------------------------ caméra */
    const cx = new Canal(820), cz = new Canal(1);
    cx.vers(0, cfg.duree, 1030, C.tresDoux); cz.vers(0, cfg.duree, 1.02, C.lin);

    return {
      defs: D.defs(),
      fond: D.couloir('Hôpital de jour'),
      persos: { maman: mam, adam: ada, infirmiere: inf },
      image(t) {
        const sM = mam.os(t), sI = inf.os(t);
        let s = D.halo(sM.H[0] + 50, sM.H[1] + 80, 360, 0.24) + D.halo(sI.H[0] + 20, sI.H[1] + 40, 330, 0.3);
        s += M.objetTenu(sI.bG, 'registre', { angle: -4 }) + inf.svg(t);                 // le registre sous le bras, côté dos
        s += mam.svg(t) + ada.svg(t);
        return { svg: s, camera: { x: cx.val(t), y: 540, zoom: cz.val(t) }, visages: [mam.tete(t), ada.tete(t), inf.tete(t)], objet: null };
      },
    };
  };
})();
