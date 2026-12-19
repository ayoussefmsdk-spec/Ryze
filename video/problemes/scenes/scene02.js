/* =====================================================================
   Scène 2 — le registre (« Registre papier : information difficile à
   trouver »).
   1. Gros plan : le doigt de l'infirmière descend la page de gauche,
      ligne par ligne, puis saisit le coin de la page et la tourne.
   2. Le gros plan recule et se range en grande vignette à gauche (même
      langage que l'agenda de la scène 1) : à droite, l'infirmière, au
      bureau d'accueil, penchée sur le registre (agrandie × 1,45 ; la
      vignette reste loin du compteur et de l'horloge, même à l'arrêt).
   3. Sur la nouvelle double page, le doigt parcourt vite les lignes ;
      la ligne cherchée n'y est pas : le doigt se lève et reste en l'air.
      L'arrêt tombe pendant qu'il se lève ; visage attentif, un peu
      soucieux.
   4. Elle tourne la page suivante et continue de chercher.
   La vignette est dessinée ici (vignette()), comme dans la scène 1.
   Textes : CONFIG.scenes.s02 (page).
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s02 = function (cfg) {
    const GEL = cfg.gel, P = cfg.page, MONDE = D.MONDE, dx = { courbe: C.doux };
    const T1 = [2.2, 0.75], T2 = [GEL + 1.05, 0.75];                 // les deux pages tournées : début, durée
    const T_RECUL = 2.75, D_RECUL = 0.9;

    /* -------------------------------------------- le registre en gros plan
       Repère du gros plan : registre centré en RG, échelle KR. Repère local du registre :
       double page de -550 à 550 en x, -320 à 320 en y ; ligne i de texte à y = -241 + 45 i. */
    const RG = [960, 500], KR = 1.3, ECH = 0.6;
    const CADRE = { x: RG[0] - 566 * KR - 18, y: RG[1] - 334 * KR - 18, l: 1132 * KR + 36, h: 668 * KR + 36 };
    const F = [RG[0], RG[1]], ICI = [700, 495];
    const ligne = i => -241 + 45 * i, MARGE_G = -452, MARGE_D = 104;
    const gp = (X, Y) => [RG[0] + KR * X, RG[1] + KR * Y];

    // le doigt, en coordonnées du registre ; « air » : il se soulève (0 posé → 1 levé)
    const X = new Canal(MARGE_G), Y = new Canal(ligne(3)), air = new Canal(0);
    let tt = 0.3;
    for (let i = 4; i <= 9; i++) { Y.vers(tt, 0.2, ligne(i), C.doux); tt += 0.25; }        // ligne par ligne
    air.vers(1.8, 0.14, 0.6, C.doux).vers(2.12, 0.14, 0, C.doux);
    X.vers(1.8, 0.42, 488, C.geste({ ant: 0.04, dep: 0.03, pa: 0.16, pm: 0.8 })); Y.vers(1.8, 0.42, 230, C.doux);   // au coin de la page
    // pendant la page tournée, le doigt suit le bord de la page (voir doigt())
    air.vers(T1[0] + T1[1] + 0.02, 0.12, 0.5, C.doux);
    X.vers(T1[0] + T1[1] + 0.05, 0.42, MARGE_G, C.geste({ ant: 0.03, dep: 0.03, pa: 0.16, pm: 0.8 })); Y.vers(T1[0] + T1[1] + 0.05, 0.42, ligne(0), C.doux);
    air.vers(T1[0] + T1[1] + 0.38, 0.1, 0, C.doux);
    tt = 3.5;
    for (let i = 1; i <= 7; i++) { Y.vers(tt, 0.08, ligne(i), C.doux); tt += 0.085; }       // plus vite : elle survole
    air.vers(GEL - 0.22, 0.42, 1, C.pose);                                                  // rien : le doigt se lève — l'arrêt tombe pendant le geste
    Y.vers(GEL - 0.22, 0.42, ligne(7) - 22, C.pose);
    // après l'arrêt : elle reprend le coin de la page suivante
    X.vers(GEL + 0.55, 0.45, 488, C.geste({ ant: 0.04, dep: 0.03, pa: 0.16, pm: 0.8 })); Y.vers(GEL + 0.55, 0.45, 230, C.doux);
    air.vers(GEL + 0.82, 0.18, 0, C.doux);
    air.vers(T2[0] + T2[1] + 0.02, 0.12, 0.5, C.doux);
    X.vers(T2[0] + T2[1] + 0.05, 0.42, MARGE_G, C.doux); Y.vers(T2[0] + T2[1] + 0.05, 0.42, ligne(0), C.doux);
    air.vers(T2[0] + T2[1] + 0.38, 0.1, 0, C.doux);
    Y.vers(T2[0] + T2[1] + 0.5, 0.5, ligne(3), C.lent);

    const tourne = (t, T) => C.doux(avance(t, T[0], T[1]));
    function etat(t) {                                                       // page de gauche et page qui tourne
      if (t < T1[0] + T1[1]) return { page: P, u: tourne(t, T1) };
      if (t < T2[0]) return { page: P + 2, u: 0 };
      return { page: P + 2, u: tourne(t, T2) };
    }
    function doigt(t) {                                                      // pointe du doigt (repère du registre) et hauteur
      const e = etat(t);
      let x = X.val(t), y = Y.val(t);
      if (e.u > 0 && e.u < 1) {                                              // il tient le bord de la page
        const bord = e.u < 0.5 ? 550 * (1 - 2 * e.u) : -550 * (2 * e.u - 1);
        x = bord - 62; y = 230 - 40 * Math.sin(Math.PI * e.u);
      }
      return { x, y, air: air.val(t) };
    }
    const MAIN = [[-14, -8], [44, -22], [130, 14], [690, 380], [600, 470], [40, 100], [-10, 22]];

    const recul = t => C.pose(avance(t, T_RECUL, D_RECUL));
    const place = u => ({ s: mel(1, ECH, u), x: mel(F[0], ICI[0], u), y: mel(F[1], ICI[1], u) });
    const versMonde = (u, p) => { const q = place(u); return [q.x + q.s * (p[0] - F[0]), q.y + q.s * (p[1] - F[1])]; };

    function vignette(t) {
      const u = recul(t), q = place(u), e = etat(t), d = doigt(t), b = {
        x: mel(MONDE.x0, CADRE.x, u), y: mel(MONDE.y0, CADRE.y, u),
        l: mel(MONDE.x1 - MONDE.x0, CADRE.l, u), h: mel(MONDE.y1 - MONDE.y0, CADRE.h, u),
      };
      const pt = gp(d.x, d.y), lev = 26 * d.air;
      let s = `<g transform="translate(${n(q.x)} ${n(q.y)}) scale(${n(q.s)}) translate(${-F[0]} ${-F[1]})">`;
      if (u > 0.02) s += `<rect x="${n(b.x - 8)}" y="${n(b.y - 8)}" width="${n(b.l + 16)}" height="${n(b.h + 16)}" rx="${n(20 * u)}" fill="#000" opacity="${n(0.35 * u)}" transform="translate(14 16)"/>`;
      s += `<clipPath id="c-registre-s02"><rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.l)}" height="${n(b.h)}" rx="${n(16 * u)}"/></clipPath><g clip-path="url(#c-registre-s02)">`;
      s += D.grosPlan() + D.registre(RG[0], RG[1], KR, { page: e.page, tourne: e.u });
      if (d.air > 0.01) s += `<g opacity="${n(0.22 * d.air)}">${D.decale(lev * 0.9 + 6, lev * 1.1 + 8, D.mainGrosPlan(pt[0], pt[1]))}</g>`.replace(/#fb9a32/g, '#000');   // l'ombre de la main sur la page
      s += D.mainGrosPlan(pt[0], pt[1] - lev) + '</g>';
      if (u > 0.02) s += `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.l)}" height="${n(b.h)}" rx="${n(16 * u)}" fill="none" stroke="#f1ead8" stroke-width="${n(7 / q.s)}" opacity="${n(u)}"/>`;
      return s + '</g>';
    }

    /* -------------------------------------------- l'infirmière au bureau (agrandie) */
    const K = 1.45, A = [1040, -232];                                         // monde = A + K × (repère du personnage)
    const inf = M.personnage('infirmiere', {
      x: 345, y: 694, penche: -9, tour: -0.75, face: -1, leve: -0.45, teteA: -7, boucheL: 13, boucheO: 6, sourcilO: 1,
      pGx: 308, pGy: 915, pDx: 378, pDy: 915, mainD: [238, 676], eG: 2, cG: -4,
    });
    inf.tenir('D', -9, 99, [238, 676], 0);            // la main posée sur le registre
    inf.cligner(0.9).cligner(2.5);
    inf.bouger(0.3, 1.6, { teteA: -3, leve: -0.5 }, { courbe: C.lent });       // la tête suit les lignes
    inf.bouger(1.95, 0.5, { teteA: -6, leve: -0.4, face: -1 }, dx);
    inf.bouger(3.35, 0.7, { teteA: -2, leve: -0.5 }, { courbe: C.lent });
    inf.bouger(GEL - 0.5, 0.42, { sourcil: 4, sourcilA: 5, oeil: 1.1, boucheO: 5, boucheL: 11, leve: -0.32 });   // rien sur cette page : sourcils levés
    // après l'arrêt : elle souffle, et continue
    inf.cligner(GEL + 0.5);
    inf.bouger(GEL + 0.45, 0.6, { sourcil: 1.5, sourcilA: 2, oeil: 1, boucheO: 6, boucheL: 13, penche: -10 }, dx);
    inf.bouger(GEL + 1.3, 0.8, { teteA: -6, leve: -0.46 }, { courbe: C.lent });
    inf.cligner(GEL + 2.1);
    const sous = 'translate(' + A[0] + ' ' + A[1] + ') scale(' + K + ')';

    function bureau(t) {
      const sI = inf.os(t);
      let s = D.halo(A[0] + K * sI.H[0] + 20, A[1] + K * sI.H[1] + 40, 420, 0.32);
      s += `<g transform="${sous}">` + inf.svg(t);
      s += `<g transform="translate(232 684) scale(1 .42)">${D.registre(0, 0, 0.21, { page: etat(t).page, tourne: etat(t).u })}</g>`;   // le registre posé à plat
      s += D.bureau(20, 600) + '</g>';
      return s;
    }

    /* -------------------------------------------- caméra */
    const cz = new Canal(1.0), cx = new Canal(960);
    cz.vers(0, T_RECUL, 1.03, C.lin).vers(T_RECUL, D_RECUL + 0.4, 1, C.tresDoux).vers(T_RECUL + D_RECUL + 0.4, cfg.duree - T_RECUL - D_RECUL - 0.4, 1.015, C.lin);

    return {
      defs: D.defs(),
      fond: D.mur() + D.fenetre(1790, 186),
      persos: { infirmiere: inf },
      image(t) {
        const u = recul(t), h = inf.tete(t), d = doigt(t), pt = gp(d.x, d.y - 20 * d.air / KR);
        const coins = [[-566, -330], [566, -330], [566, 338], [-566, 338]].map(c => versMonde(u, gp(c[0], c[1])));
        const xs = coins.map(p => p[0]), ys = coins.map(p => p[1]);
        return {
          svg: bureau(t) + vignette(t),
          camera: { x: cx.val(t), y: 540, zoom: cz.val(t) },
          visages: [{ nom: h.nom, x: A[0] + K * h.x, y: A[1] + K * h.y, r: K * h.r }],
          objet: {
            x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys),
            contour: coins, caches: [MAIN.map(p => versMonde(u, [pt[0] + p[0], pt[1] + p[1]]))],
          },
        };
      },
    };
  };
})();
