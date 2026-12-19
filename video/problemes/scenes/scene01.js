/* =====================================================================
   Scène 1 — l'agenda papier (« Planning tenu à la main »).
   1. Gros plan : le doigt de l'infirmière descend la page du mardi et
      s'arrête sur la ligne « 8 h 30 · Fauteuil 2 », où deux noms sont
      écrits l'un sous l'autre.
   2. Le gros plan recule et se range en vignette, en haut de l'image :
      on découvre la salle. L'infirmière tient l'agenda ; Adam et sa
      maman viennent d'arriver ; au fauteuil 2, Sara est déjà installée,
      sa maman à côté.
   3. L'infirmière lève les yeux vers le fauteuil 2 ; les deux mamans se
      regardent. L'arrêt tombe pendant que, dans la vignette, le doigt
      repasse sur la ligne double.
   4. Elle se retourne vers Adam et sa maman : « un instant ».
   La vignette (agenda agrandi, encadré) n'existe pas dans la
   bibliothèque : elle est dessinée ici (vignette()).
   Textes : CONFIG.scenes.s01 (agenda, ligne, plaque).
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s01 = function (cfg) {
    const GEL = cfg.gel, L = cfg.ligne, dx = { courbe: C.doux };
    const T_RECUL = 1.75, D_RECUL = 0.85;                 // le gros plan se range en vignette
    const MONDE = D.MONDE;

    /* ------------------------------------------- le gros plan, puis la vignette
       Le gros plan est dessiné dans son propre repère (agenda centré en AG, échelle 1).
       En vignette, la fenêtre CADRE de ce repère est posée, réduite à ECH, au centre ICI du monde. */
    const AG = [960, 470], ECH = 0.85;
    const CADRE = { x: 712, y: 192, l: 516, h: 276 }, F = [CADRE.x + CADRE.l / 2, CADRE.y + CADRE.h / 2], ICI = [950, 246];
    const ligneG = D.agendaLigne(AG[0], AG[1], 1, L);                       // la ligne double, repère du gros plan
    const NOMS_X = AG[0] - 280 + 250 + 14 + Math.max(...cfg.agenda.lignes[L].noms.map(m => M.mesure(m, 29)));   // le doigt se pose juste après les noms : il ne les cache pas
    const nomY = (i, j) => { const r = cfg.agenda.lignes[i], y = AG[1] - 350 + 92 + i * 84; return y + (r.noms.length > 1 ? 34 + j * 36 : 50) - 9; };
    const doigt = new Canal(nomY(0, 0)), doigtX = new Canal(NOMS_X);
    doigt.vers(0.3, 1.05, nomY(L, 1), C.lent);                               // il descend les lignes…
    doigt.vers(1.42, 0.16, nomY(L, 1) + 5, C.doux).vers(1.58, 0.2, nomY(L, 1), C.doux);   // … et tapote la ligne double
    doigt.vers(GEL - 0.42, 0.62, nomY(L, 0) + 2, C.pose);                    // il remonte sur le premier nom : l'arrêt tombe pendant le geste
    doigtX.vers(0.3, 0.5, NOMS_X + 8, C.doux).vers(0.8, 0.55, NOMS_X, C.doux);
    const recul = t => C.pose(avance(t, T_RECUL, D_RECUL));
    const place = u => ({ s: mel(1, ECH, u), x: mel(F[0], ICI[0], u), y: mel(F[1], ICI[1], u) });
    const versMonde = (u, p) => { const q = place(u); return [q.x + q.s * (p[0] - F[0]), q.y + q.s * (p[1] - F[1])]; };
    // la main (bras qui vient d'en bas à droite), en polygone : ce qui recouvre la ligne à l'arrêt
    const MAIN = [[-14, -8], [44, -22], [130, 14], [690, 380], [600, 470], [40, 100], [-10, 22]];

    function vignette(t) {
      const u = recul(t), q = place(u), b = {
        x: mel(MONDE.x0, CADRE.x, u), y: mel(MONDE.y0, CADRE.y, u),
        l: mel(MONDE.x1 - MONDE.x0, CADRE.l, u), h: mel(MONDE.y1 - MONDE.y0, CADRE.h, u),
      };
      const px = doigtX.val(t), py = doigt.val(t);
      let s = `<g transform="translate(${n(q.x)} ${n(q.y)}) scale(${n(q.s)}) translate(${-F[0]} ${-F[1]})">`;
      if (u > 0.02) s += `<rect x="${n(b.x - 8)}" y="${n(b.y - 8)}" width="${n(b.l + 16)}" height="${n(b.h + 16)}" rx="${n(14 * u)}" fill="#000" opacity="${n(0.35 * u)}" transform="translate(10 12)"/>`;
      s += `<clipPath id="c-agenda-s01"><rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.l)}" height="${n(b.h)}" rx="${n(10 * u)}"/></clipPath><g clip-path="url(#c-agenda-s01)">`;
      s += D.grosPlan() + D.agenda(AG[0], AG[1], 1, { jour: cfg.agenda.jour, lignes: cfg.agenda.lignes }) + D.mainGrosPlan(px, py) + '</g>';
      if (u > 0.02) s += `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.l)}" height="${n(b.h)}" rx="${n(10 * u)}" fill="none" stroke="#f1ead8" stroke-width="${n(7 / q.s)}" opacity="${n(u)}"/>`;
      return s + '</g>';
    }

    /* ------------------------------------------------ la salle */
    const mam = M.personnage('maman-debout', {
      x: 250, y: 706, tour: 1, face: 1, leve: 0.05, teteA: 1, boucheL: 13, boucheO: 6, boucheC: 0.6,
      pGx: 234, pGy: 915, pDx: 266, pDy: 915, mainG: [318, 700],
    });
    mam.tenir('G', -9, 99, t => { const e = ada.os(t).bD.E; return [e[0] - 4, e[1] + 12]; }, 0);
    mam.cligner(0.9).cligner(2.3);
    mam.regarder(2.95, 0.45, { leve: -0.12, teteA: -3, sourcilO: 1 });          // vers la maman de Sara
    mam.bouger(3.05, 0.4, { sourcilA: 7, sourcil: 2, boucheC: 0 });
    mam.regarder(GEL + 0.55, 0.45, { leve: 0.05, teteA: 3 });                   // puis vers l'infirmière
    mam.bouger(GEL + 0.7, 0.4, { sourcilA: 0, sourcil: 0, boucheC: 0.8 });
    mam.bouger(GEL + 1.45, 0.22, { teteA: 8, teteY: 3 }, dx).bouger(GEL + 1.67, 0.4, { teteA: 2, teteY: 0 }, { courbe: C.geste({ dep: 0.1, pm: 0.7 }) });
    mam.cligner(GEL + 2.2);

    const ada = M.personnage('adam-debout', {
      x: 360, y: 765, tour: 1, face: 1, leve: 0.1, teteA: 2, boucheL: 13, boucheO: 5, boucheC: 1.2,
      pGx: 349, pGy: 915, pDx: 371, pDy: 915,
    });
    ada.cligner(1.2);
    ada.regarder(2.7, 0.45, { face: 0.6, leve: -0.2, teteA: -4 });           // il regarde la salle, curieux
    ada.regarder(3.3, 0.4, { face: 1, leve: -0.42, teteA: -6 }, { clin: false });   // puis sa maman
    ada.cligner(GEL + 0.9);
    ada.regarder(GEL + 1.2, 0.45, { leve: 0.05, teteA: 2 });

    const ms = M.personnage('maman-sara', { x: 1640, y: 772, tour: 1, face: 1, leve: 0.25, teteA: -4, boucheL: 13, boucheO: 6, boucheC: 1, mainG: [1686, 748] });
    ms.cligner(1.0);
    ms.regarder(3.1, 0.45, { leve: -0.08, teteA: 2, sourcilO: 1 });         // elle lève les yeux vers l'autre maman
    ms.bouger(3.2, 0.4, { sourcilA: 6, sourcil: 2, boucheC: 0.2 });
    ms.cligner(GEL + 1.0);
    ms.bouger(GEL + 1.3, 0.5, { sourcilA: 0, sourcil: 0, boucheC: 1.2 });
    ms.regarder(GEL + 1.9, 0.5, { leve: 0.28, teteA: -4 });                  // revient vers Sara

    const SARA_X = 1264, MAIN_SARA = [SARA_X + 50, 738];
    const sara = M.personnage('sara', { x: SARA_X, y: 752, penche: -9, tour: 1, face: 1, teteX: -6, leve: 0.3, teteA: -3, boucheL: 13, boucheO: 5, boucheC: 1.4, pliG: 1, mainG: MAIN_SARA, eD: -6, cD: -3 });
    sara.tenir('G', -9, 99, MAIN_SARA, 0);
    sara.cligner(0.6).cligner(2.6);
    sara.regarder(3.0, 0.5, { face: -0.3, leve: 0.05, teteA: 2 }, { clin: false });   // elle regarde les nouveaux venus
    sara.cligner(GEL + 1.4);
    sara.regarder(GEL + 1.8, 0.5, { face: 1, leve: 0.3, teteA: -3 });

    const inf = M.personnage('infirmiere', {
      x: 680, y: 694, tour: -1, face: -1, leve: 0.42, teteA: -8, boucheL: 14, boucheO: 6, sourcilO: 1,
      pGx: 658, pGy: 915, pDx: 702, pDy: 915, mainD: [606, 612], eG: 3, cG: -10,
    });
    inf.tenir('D', -9, 99, [606, 612], 0);                                      // l'agenda dans la main
    inf.cligner(2.3);
    inf.regarder(2.55, 0.5, { face: 1, leve: -0.05, teteA: 4 });              // elle lève les yeux vers le fauteuil 2
    inf.bouger(2.65, 0.6, { penche: 3 }, { courbe: C.lent });
    inf.bouger(3.3, 0.35, { sourcil: 4, oeil: 1.08 });                        // sourcils levés
    // après l'arrêt : elle se retourne vers la famille, « un instant »
    inf.regarder(GEL + 0.45, 0.5, { face: -1, leve: 0.05, teteA: -2 });
    inf.bouger(GEL + 0.5, 0.5, { penche: 0, sourcil: 1.5, oeil: 1, boucheC: 0.8 }, { courbe: C.doux });
    inf.bouger(GEL + 0.8, 0.12, { parle: 1 }).bouger(GEL + 1.5, 0.2, { parle: 0 });
    inf.bouger(GEL + 0.75, 0.5, { eG: -8, cG: -55 }, { courbe: C.geste({ ant: 0.05, dep: 0.06, pa: 0.18, pm: 0.78 }) });
    inf.bouger(GEL + 1.25, 0.18, { teteA: -7, teteY: 2 }, dx).bouger(GEL + 1.43, 0.4, { teteA: -2, teteY: 0 }, { courbe: C.geste({ dep: 0.1, pm: 0.7 }) });
    inf.bouger(GEL + 1.9, 0.55, { eG: 3, cG: -10 }, { courbe: C.lent });
    inf.cligner(GEL + 2.1);

    function plaque(x, y) {
      const w = M.mesure(cfg.plaque, 30) + 44;
      return `<rect x="${n(x - w / 2)}" y="${y}" width="${n(w)}" height="54" rx="8" fill="#cdd1d5"/><text x="${x}" y="${y + 38}" text-anchor="middle" font-size="30" fill="#2a3a44">${cfg.plaque}</text>`;
    }
    function petitAgenda(sI) {                                                 // l'agenda tenu, à l'échelle de la salle
      const m = sI.bD.M;
      return `<g transform="translate(${n(m[0] - 8)} ${n(m[1] - 46)}) rotate(-6)">` + D.agenda(0, 0, 0.19, { jour: cfg.agenda.jour, lignes: cfg.agenda.lignes }) + '</g>';
    }
    function cone(t, sI) {                                                     // un voile clair relie l'agenda tenu à sa vignette
      const u = recul(t); if (u < 0.6) return '';
      const m = sI.bD.M, a = [m[0] - 8, m[1] - 100], c0 = versMonde(1, [CADRE.x, CADRE.y + CADRE.h]), c1 = versMonde(1, [CADRE.x + CADRE.l, CADRE.y + CADRE.h]);
      return `<path d="M${n(a[0] - 40)} ${n(a[1])}L${n(c0[0] + 20)} ${n(c0[1])}L${n(c1[0] - 300)} ${n(c1[1])}L${n(a[0] + 40)} ${n(a[1])}Z" fill="#f1ead8" opacity="${n(0.07 * avance(u, 0.6, 0.4))}"/>`;
    }

    /* ------------------------------------------------ caméra : elle recule avec le gros plan */
    const cx = new Canal(900), cy = new Canal(470), cz = new Canal(1.22);
    cz.vers(T_RECUL, D_RECUL + 0.4, 1, C.tresDoux).vers(T_RECUL + D_RECUL + 0.4, cfg.duree - T_RECUL - D_RECUL - 0.4, 1.02, C.lin);
    cx.vers(T_RECUL, D_RECUL + 0.4, 960, C.tresDoux); cy.vers(T_RECUL, D_RECUL + 0.4, 540, C.tresDoux);

    return {
      defs: D.defs(),
      fond: D.salle(),
      persos: { maman: mam, adam: ada, infirmiere: inf, sara, 'maman de Sara': ms },
      image(t) {
        const sI = inf.os(t), sS = sara.os(t);
        let s = plaque(1290, 380) + D.halo(sS.H[0], sS.H[1] + 40, 320, 0.22) + D.halo(sI.H[0] + 20, sI.H[1] + 30, 330, 0.3);
        s += D.decale(560, 0, D.fauteuilDossier()) + sara.svg(t) + D.decale(560, 0, D.fauteuilAssise());
        s += D.miroir(1640, D.chaise(1640) + ms.svg(t));
        s += mam.svg(t) + ada.svg(t);
        s += inf.svg(t) + petitAgenda(sI) + cone(t, sI);
        s += vignette(t);
        const tMs = ms.tete(t), u = recul(t);
        const l = ligneG, coin = p => versMonde(u, p);
        const contour = [coin([l.x, l.y]), coin([l.x + l.l, l.y]), coin([l.x + l.l, l.y + l.h]), coin([l.x, l.y + l.h])];
        const px = doigtX.val(t), py = doigt.val(t), main = MAIN.map(p => coin([px + p[0], py + p[1]]));
        const xs = contour.map(p => p[0]), ys = contour.map(p => p[1]);
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          visages: [mam.tete(t), ada.tete(t), inf.tete(t), sara.tete(t), Object.assign({}, tMs, { x: 2 * 1640 - tMs.x })],
          objet: { x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), contour, caches: [main] },
        };
      },
    };
  };
})();
