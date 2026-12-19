/* =====================================================================
   Scène 8 — le tube du dosage (pas d'arrêt).
   Avant de brancher la perfusion, l'infirmière s'arrête un instant :
   elle y pense d'elle-même. Elle prend un tube dans la boîte du chariot,
   le lève, relit l'étiquette « Dosage : avant la perfusion », et le pose
   debout dans le portoir. Pendant la seconde phrase, le registre et
   l'agenda du jour apparaissent en petit au-dessus du chariot : rien n'y
   rappelle ce prélèvement. La caméra avance vers le tube, qui reste en
   lumière : la scène 8 bis part de lui.

   Dessinés ici (absents de la bibliothèque) : la boîte de tubes et le
   portoir du chariot, les deux vignettes (registre, agenda).
   Textes : CONFIG.scenes.s08 (l'agenda est celui de la scène 1).
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s08 = function (cfg) {
    const CONF = window.CONFIG.scenes, AGENDA = typeof cfg.agenda === 'string' ? CONF[cfg.agenda].agenda : cfg.agenda;
    const ACCOUDOIR = [754, 738], dx = { courbe: C.doux }, geste = C.geste({ ant: 0.05, dep: 0.04, pa: 0.16, pm: 0.8 });
    const XC = 1420, BOITE = [1478, 668], PORTOIR = [1368, 668];
    const T_PRISE = 1.66, T_POSE = 3.62;                      // la main saisit le tube ; elle le lâche dans le portoir
    const PRISE = [BOITE[0] - 8, 640], HAUT = [1344, 528], POSE = [PORTOIR[0], 642];

    /* --------------------------------------------------------- l'infirmière */
    const REPOS = [1352, 684];
    const inf = M.personnage('infirmiere', {
      x: 1226, y: 694, penche: 3, tour: 1, face: 1, leve: -0.42, teteA: 4, boucheL: 14, boucheO: 6, boucheC: 0.6, sourcilO: 1,
      pGx: 1204, pGy: 915, pDx: 1248, pDy: 915, eD: 3, cD: 8, mainG: REPOS,
    });
    inf.tenir('G', -9, 0.95, REPOS, 0.08);                                         // une main posée sur le chariot
    inf.cligner(0.3);
    inf.regarder(0.58, 0.42, { leve: -0.05, teteA: -2 }, { clin: false });        // elle lève les yeux : elle y pense
    inf.bouger(0.7, 0.3, { sourcil: 3, oeil: 1.08 });
    inf.bouger(0.98, 0.18, { teteY: 3 }, dx).bouger(1.16, 0.26, { teteY: 0 }, dx);   // petit signe de tête
    inf.bouger(1.02, 0.4, { sourcil: 1, oeil: 1, boucheC: 1.1 });
    inf.regarder(1.1, 0.34, { leve: -0.45, teteA: 5 }, { clin: false });           // vers la boîte de tubes
    inf.bouger(0.98, 0.68, { penche: 9, mainG: PRISE }, { courbe: geste });
    inf.bouger(T_PRISE + 0.04, 0.8, { penche: 2, mainG: HAUT }, { courbe: geste });   // elle lève le tube
    inf.regarder(T_PRISE + 0.12, 0.42, { leve: -0.02, teteA: 1 }, { clin: false });   // et relit l'étiquette
    inf.bouger(2.4, 0.3, { sourcil: 2, oeil: 1.04 });
    inf.bouger(2.6, 0.18, { teteY: 3 }, dx).bouger(2.78, 0.26, { teteY: 0 }, dx);
    inf.cligner(2.72);
    inf.regarder(2.98, 0.4, { leve: -0.4, teteA: 4 }, { clin: false });
    inf.bouger(2.98, 0.64, { penche: 5, mainG: POSE }, { courbe: geste });          // elle le pose dans le portoir
    inf.bouger(3.0, 0.4, { sourcil: 1, oeil: 1 });
    inf.bouger(T_POSE + 0.08, 0.62, { penche: 3, mainG: REPOS }, { courbe: C.doux });
    inf.regarder(4.05, 0.48, { face: -1, leve: -0.2, teteA: -3 });                // vers Adam : c'est prêt
    inf.bouger(4.3, 0.4, { boucheC: 1.7, boucheL: 15 });
    inf.regarder(5.2, 0.45, { face: 1, leve: -0.35, teteA: 3 });

    const mam = M.personnage('maman', { x: 290, y: 772, penche: 4, tour: 1, face: 1, leve: 0.12, teteA: -2, boucheL: 13, boucheO: 6, boucheC: 0.7, mainG: [336, 748] });
    mam.cligner(1.3); mam.cligner(3.9);
    mam.regarder(2.0, 0.5, { leve: 0.05, teteA: -1 }, { clin: false });
    mam.bouger(4.35, 0.45, { boucheC: 1.5 });

    const ada = M.personnage('adam', {
      x: 704, y: 752, penche: -9, tour: 1, teteX: -6, face: 1, leve: 0.3, teteA: -5,
      boucheL: 14, boucheO: 5, boucheC: 1, pliG: 1, mainG: ACCOUDOIR, eD: -6, cD: -3,
    });
    ada.tenir('G', -9, 99, ACCOUDOIR, 0);
    ada.cligner(0.9);
    ada.regarder(1.9, 0.4, { leve: 0.12, teteA: -2 }, { clin: false });           // il regarde le tube monter
    ada.cligner(3.3);
    ada.regarder(4.15, 0.4, { leve: 0.4, teteA: -6 }, { clin: false });
    ada.bouger(4.35, 0.45, { boucheC: 2.2, boucheL: 15 });
    ada.cligner(5.3);

    /* ---------------------------------------- le chariot : boîte, portoir, tube */
    const tenu = t => t >= T_PRISE && t < T_POSE;
    function boite(t) {
      let s = '';
      [0, 1, 2].forEach(i => { if (i === 1 && t >= T_PRISE) return; s += `<rect x="${BOITE[0] - 26 + i * 20}" y="${BOITE[1] - 32}" width="15" height="16" rx="3" fill="#6d4064"/>`; });
      return s + `<rect x="${BOITE[0] - 38}" y="${BOITE[1] - 20}" width="76" height="40" rx="4" fill="#dfe6ea"/><rect x="${BOITE[0] - 38}" y="${BOITE[1] - 20}" width="76" height="9" rx="3" fill="#c3ccd2"/>`;
    }
    const portoir = () => `<rect x="${PORTOIR[0] - 34}" y="${PORTOIR[1] - 10}" width="68" height="30" rx="4" fill="#5d6a72"/><rect x="${PORTOIR[0] - 24}" y="${PORTOIR[1] - 10}" width="48" height="5" rx="2" fill="#3c474e"/>`;

    /* --------------- les vignettes : le registre et l'agenda, rien sur le dosage */
    const vignette = (t, t0, x, y, contenu, l, h) => {
      const k = avance(t, t0, 0.5); if (k <= 0) return '';
      const e = mel(0.7, 1, C.depasse(1.4)(k)), o = Math.min(1, k * 2.5);
      return `<g opacity="${n(o)}" transform="translate(${x} ${n(y + 18 * (1 - C.doux(k)))}) scale(${n(e)})">` +
        `<rect x="${-l / 2 - 14}" y="${-h / 2 - 14}" width="${l + 28}" height="${h + 28}" rx="14" fill="#030a0c" fill-opacity=".72"/>${contenu}</g>`;
    };
    const REG = D.registre(0, 0, 0.2, { page: 14 }), AGE = D.agenda(0, 0, 0.34, AGENDA);

    /* ------------------------------------------------------------ caméra */
    const cx = new Canal(960), cy = new Canal(540), cz = new Canal(1);
    cz.vers(0, 3.2, 1.02, C.lin); cx.vers(0, 3.2, 990, C.lin);
    cz.vers(3.2, 2.8, 1.09, C.tresDoux); cx.vers(3.2, 2.8, 1170, C.tresDoux); cy.vers(3.2, 2.8, 505, C.tresDoux);

    return {
      defs: D.defs(),
      fond: D.salle(),
      persos: { infirmiere: inf, maman: mam, adam: ada },
      image(t) {
        const sI = inf.os(t), sA = ada.os(t), lumiere = C.doux(avance(t, T_POSE, 0.6));
        let s = D.halo(sI.H[0] + 30, sI.H[1] + 30, 340, 0.32) + D.halo(690, 566, 290, 0.2);
        s += D.chaise(290) + mam.svg(t) + D.fauteuilDossier() + ada.svg(t) + D.fauteuilAssise();
        s += D.potence(cfg.poche) + D.tubulure(sA.bG.M, 0) + D.molette() + M.pansement(sA, 'G');     // perfusion pas encore branchée
        s += D.posteDossier() + D.penombre(1474, 590, 300, 250, 0.7);                // le bureau du dossier de la scène 7, resté à sa place, dans l'ombre
        s += D.chariot(XC) + D.halo(POSE[0] + 120, POSE[1] - 20, 200, 0.28 * lumiere) + boite(t);
        if (t >= T_POSE) s += D.tube(POSE[0], POSE[1] - 14, cfg.tube, false, 1);
        s += portoir() + inf.svg(t);
        if (tenu(t)) { const m = sI.bG.M; s += D.tube(m[0], m[1] - 14, cfg.tube, false, mel(0.8, 1, C.doux(avance(t, T_PRISE, 0.5)))); }
        s += vignette(t, 3.42, 1566, 300, REG, 220, 128) + vignette(t, 3.7, 1772, 428, AGE, 190, 238);
        return { svg: s, camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) }, visages: [] };
      },
    };
  };
})();
