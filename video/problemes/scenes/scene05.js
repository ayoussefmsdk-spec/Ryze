/* =====================================================================
   Scène 5 — les archives : l'historique tient dans un dossier épais.
   1. L'infirmière entre dans les archives, longe les rayonnages et
      repère le dos très épais du dossier d'Adam.
   2. Elle le tire du rayon : le dossier vient à elle, plein à craquer ;
      il bascule et des feuilles s'en échappent en cascade. L'arrêt tombe
      pendant la chute.
   3. Elle le retient à deux mains et regarde les feuilles au sol.
   Textes et instants de montage : CONFIG.scenes.s05.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s05 = function (cfg) {
    const GEL = cfg.gel, T_PRISE = 2.3, T_TIRE = 2.42, T_CHUTE = GEL - 0.45;
    const RAYON = [826, 568];                                                 // le dos du dossier, sur le rayon du bas (y = 630)
    const dx = { courbe: C.doux };

    const inf = M.personnage('infirmiere', {
      x: 1500, y: 694, tour: -1, face: -1, leve: 0.1, teteA: 0, boucheL: 14, boucheO: 6, sourcilO: 1,
      pGx: 1478, pGy: 915, pDx: 1522, pDy: 915, eG: 3, cG: -6, eD: -2, cD: -6,
    });
    inf.marcher(0.18, 1.62, 1040, 6);                                         // elle longe les rayonnages
    inf.regarder(0.5, 0.4, { leve: 0.28, teteA: -3 });                       // elle lit les dos des dossiers
    inf.cligner(1.25);
    inf.regarder(1.55, 0.4, { leve: -0.12, teteA: 4 }, { clin: false });     // le voilà, sur le rayon du bas
    inf.bouger(1.82, 0.52, { mainD: [RAYON[0] + 22, RAYON[1] - 6], penche: -6 }, dx);   // la main au dossier
    inf.bouger(T_TIRE, 0.72, { mainD: [930, 600], penche: 2 }, dx);                  // elle le tire vers elle
    inf.bouger(2.5, 0.3, { sourcil: 2, oeil: 1.04 });
    inf.regarder(T_CHUTE + 0.04, 0.36, { leve: -0.5, teteA: 6 }, { clin: false });   // les feuilles s'échappent : elle les suit des yeux
    inf.bouger(T_CHUTE + 0.04, 0.34, { sourcil: 4.5, oeil: 1.12, boucheO: 7.5 });
    inf.bouger(T_CHUTE - 0.05, 0.66, { mainG: [960, 640] }, dx);   // la seconde main vient retenir le dossier
    // après l'arrêt
    inf.bouger(GEL + 0.25, 0.45, { mainD: [912, 616], mainG: [952, 628] }, dx);
    inf.regarder(GEL + 0.5, 0.5, { leve: -0.72, teteA: 8 }, { clin: false });   // les feuilles au sol
    inf.bouger(GEL + 0.5, 0.4, { sourcil: 2.5, oeil: 1, boucheO: 6, sourcilA: 5 });
    inf.cligner(GEL + 1.1);

    /* le dossier : un dos sur le rayon, puis la chemise bourrée qui vient vers nous */
    const sortie = t => C.doux(avance(t, T_TIRE + 0.08, 0.5));
    function dossier(t) {
      const m = inf.os(t).bD.M, k = sortie(t);
      if (t < T_PRISE || k <= 0) return { dos: true };
      const bascule = C.geste({ dep: 0.08 })(avance(t, T_CHUTE - 0.12, 0.5));
      const ech = mel(0.5, 0.86, k), ang = mel(-2, -8, k) - 10 * bascule;
      return { dos: false, x: m[0] - 52 * ech, y: m[1] + 8, ech, ang };
    }
    const DOS = (x, y) => `<rect x="${x - 34}" y="${y - 62}" width="68" height="124" rx="3" fill="#b0905f"/><rect x="${x - 30}" y="${y - 58}" width="10" height="116" fill="#f1ead8" opacity=".85"/>` +
      `<rect x="${x - 16}" y="${y - 58}" width="10" height="116" fill="#e2dbc8" opacity=".85"/><rect x="${x - 2}" y="${y - 58}" width="10" height="116" fill="#f1ead8" opacity=".85"/><rect x="${x + 12}" y="${y - 58}" width="18" height="116" fill="#c9a877"/><rect x="${x + 14}" y="${y - 20}" width="14" height="40" rx="2" fill="#f1ead8"/>`;

    const cx = new Canal(1080), cy = new Canal(536), cz = new Canal(1);
    cx.vers(0, 2.4, 990, C.tresDoux); cz.vers(0, GEL, 1.03, C.lin);

    return {
      defs: D.defs(),
      fond: D.archives(),
      persos: { infirmiere: inf },
      image(t) {
        const d = dossier(t);
        // la place du dossier sur le rayon : le dos tant qu'il y est, puis un vide sombre
        let s = `<rect x="${RAYON[0] - 38}" y="${RAYON[1] - 66}" width="76" height="128" fill="#0b1519"/>`;
        if (d.dos) {
          const tire = t >= T_PRISE ? C.doux(avance(t, T_TIRE, 0.12)) * 10 : 0;
          s += DOS(RAYON[0] + tire, RAYON[1]);
        }
        s += D.halo(inf.os(t).H[0] + 10, 460, 360, 0.32) + inf.svg(t);
        let objet;
        if (d.dos) {
          s += '';
          objet = { x: RAYON[0] - 36, y: RAYON[1] - 64, l: 72, h: 128, contour: D.coins(RAYON[0], RAYON[1], 68, 124, 0), caches: [] };
        } else {
          s += `<g transform="translate(${n(d.x)} ${n(d.y)}) scale(${n(d.ech)})">${D.dossierEpais(0, 0, d.ang)}</g>`;
          s += D.cascade(d.x - 14, d.y + 70 * d.ech, t - T_CHUTE, 9);
          const c = D.coins(d.x + 10 * d.ech, d.y, 186 * d.ech, 232 * d.ech, d.ang);
          const xs = c.map(q => q[0]), ys = c.map(q => q[1]);
          objet = { x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), contour: c, caches: [] };
        }
        return { svg: s, camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) }, visages: [inf.tete(t)], objet };
      },
    };
  };
})();
