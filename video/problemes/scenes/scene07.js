/* =====================================================================
   Scène 7 — l'information indispensable, restée sur papier.
   1. Retour en arrière (image voilée, mention « Il y a 8 semaines ») :
      le visage d'Adam rougit pendant la perfusion ; l'infirmière le voit
      aussitôt et ralentit la perfusion ; le médecin arrive.
   2. Gros plan : elle écrit la feuille à l'encre rouge ; la feuille
      rejoint le dossier, d'autres s'empilent dessus.
   3. Aujourd'hui, 9 h 38 : elle vérifie (« Fièvre ou infection ? »),
      parcourt le dossier épais ; l'arrêt se fait quand son doigt passe
      sur le bord de la feuille, seul à dépasser de la pile.
   4. Elle la retrouve, rabat les pages de devant, prend les mesures.
   L'équipe fait son travail du début à la fin : visages attentifs.

   Une scène rend { defs, fond, persos, image(t) } — voir README.md.
   Textes et instants de montage : CONFIG.scenes.s07.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal, rad } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s07 = function (cfg) {
    const GEL = cfg.gel, T_INS = cfg.retour.insert, T_AUJ = cfg.retour.aujourdhui;
    const T_RANGE = T_INS + 1.5;                       // la feuille écrite rejoint le dossier
    const T_TOURNE = GEL + 0.6;                        // après l'arrêt : les pages de devant se rabattent
    const ACCOUDOIR = [754, 738], MONDE = D.MONDE;
    const FL = 210, FH = 272, ECRIT = { lignes: cfg.feuille, corps: 20, interligne: 27, haut: 40 };

    /* ------------------------------------------------ la pile du dossier */
    const DOS = [[1508, 582, 8, '#ded7c4', 5], [1436, 588, -6, '#e7e0cd', 11], [1476, 594, 2, '#e2dbc8', 7]];
    const ROUGE = [1452, 600, FL, FH, -2];
    const COUVRE = [   // ce qui recouvre la feuille rouge, du fond vers l'avant : [x, y, l, h, angle, options]
      [1462, 628, 210, 206, 4, { teinte: '#ebe4d1', gribouillis: [34, 5], graine: 31, encre: 0.6 }],
      [1432, 640, 210, 190, -5, { teinte: '#f1ead8', gribouillis: [34, 4], graine: 37, encre: 0.6 }],
      [1494, 649, 210, 176, 7, { teinte: '#e6dfcc', gribouillis: [32, 4], graine: 41, encre: 0.6 }],
      [1420, 672, 250, 110, 5, { teinte: '#ece5d2', gribouillis: [30, 2], graine: 3, encre: 0.7 }],
      [1500, 676, 240, 104, -6, { teinte: '#f3ecdb', gribouillis: [28, 2], graine: 8, encre: 0.7 }],
    ];
    const CHEMISE = [1456, 703, 285, 54, 1.5, { teinte: '#c9a877' }];
    function pile(t, aujourdhui) {
      let s = D.tablePieds();
      DOS.slice(0, aujourdhui ? 3 : 2).forEach(d => { s += D.feuille(d[0], d[1], FL, FH, d[2], { teinte: d[3], gribouillis: [40, 5], graine: d[4], encre: 0.55 }); });
      if (aujourdhui) {
        s += D.feuille(ROUGE[0], ROUGE[1], FL, FH, ROUGE[4], Object.assign({ graine: 70 }, ECRIT));
        COUVRE.forEach((c, i) => {                     // une page qui se rabat vers nous : sa hauteur s'écrase sur son bord bas
          const k = 1 - C.doux(avance(t, T_TOURNE + (COUVRE.length - 1 - i) * 0.1, 0.34)); if (k < 0.03) return;
          const bas = c[1] + c[3] / 2;
          s += `<g transform="translate(0 ${bas}) scale(1 ${n(k)}) translate(0 ${-bas})">${D.feuille(c[0], c[1], c[2], c[3], c[4], c[5])}</g>`;
        });
      }
      return s + D.feuille(CHEMISE[0], CHEMISE[1], CHEMISE[2], CHEMISE[3], CHEMISE[4], CHEMISE[5]) + D.tablePlateau();
    }

    /* =========================================== 1. il y a huit semaines */
    const infA = M.personnage('infirmiere', {
      x: 1186, y: 694, penche: -2, tour: -1, face: -1, leve: 0.4, teteA: 6, sourcilO: 1,
      boucheL: 14, boucheO: 6, pGx: 1164, pGy: 915, pDx: 1206, pDy: 915, eD: -5, cD: -9, eG: 2, cG: -8,
    });
    infA.cligner(0.35);
    infA.regarder(0.72, 0.3, { leve: -0.42, teteA: -9 });                                        // elle voit le visage d'Adam
    infA.bouger(0.86, 0.22, { oeil: 1.12, sourcil: 4 });
    infA.bouger(0.98, 0.58, { penche: -9.5, mainD: [994, 590] }, { courbe: C.geste({ ant: 0.05, dep: 0.04, pa: 0.16, pm: 0.78 }) });   // la main à la molette
    infA.bouger(1.62, 0.36, { mainD: [994, 606] }, { courbe: C.doux });                           // elle ralentit la perfusion
    infA.bouger(2.1, 0.5, { penche: -3 });
    infA.bouger(2.1, 0.85, { eD: -4, cD: -8 }, { courbe: C.ressort(4.2, 0.85) });
    infA.regarder(2.3, 0.4, { face: 1, leve: 0.02, teteA: 0 });                                  // vers le médecin qui arrive
    infA.bouger(2.5, 0.35, { oeil: 1, sourcil: 1, boucheC: 1.2 });

    const adaA = M.personnage('adam', {
      x: 704, y: 752, penche: -9, tour: 1, teteX: -6, face: 1, leve: 0.1, teteA: -3,
      boucheL: 13, boucheO: 5, boucheC: 0.5, pliG: 1, mainG: ACCOUDOIR, eD: -6, cD: -3,
    });
    adaA.tenir('G', -9, 99, ACCOUDOIR, 0);
    adaA.bouger(0.5, 0.5, { boucheC: -1.6, sourcilO: 1, sourcilA: 9, sourcil: 1, teteA: 1 });     // il ne se sent pas bien
    adaA.cligner(0.9);
    adaA.regarder(1.2, 0.4, { leve: 0.45, teteA: -6 });
    adaA.bouger(2.5, 0.5, { boucheC: 1, sourcilO: 0, sourcilA: 0 });                              // tout rentre dans l'ordre
    adaA.cligner(2.6);

    const mamA = M.personnage('maman', { x: 290, y: 772, penche: 4, tour: 1, face: 1, leve: -0.25, teteA: 4, boucheL: 13, boucheO: 6, mainG: [336, 748] });
    mamA.bouger(0.9, 0.4, { sourcilO: 1, sourcilA: 11, sourcil: 2, penche: 7 });
    mamA.cligner(1.4);
    mamA.regarder(2.0, 0.4, { leve: 0.2, teteA: -3 });
    mamA.bouger(2.5, 0.5, { sourcilA: 4, sourcil: 1, penche: 4 });

    const med = M.personnage('medecin', {
      x: 1975, y: 694, tour: -1, face: -1, leve: -0.1, boucheL: 14, boucheO: 6,
      pGx: 1953, pGy: 915, pDx: 1997, pDy: 915, eD: -4, cD: -8, eG: 2, cG: -8,
    });
    med.marcher(1.2, 1.6, 1565, 6);                                                              // il arrive d'un bon pas
    med.cligner(2.0);
    med.regarder(2.55, 0.35, { leve: -0.35, teteA: -6 });

    function avant(t) {
      const sI = infA.os(t), sA = adaA.os(t);
      let gouttes = 0; for (let u = 0; u < t; u += 1 / 120) gouttes += (2.3 - 1.65 * C.doux(avance(u, 1.62, 0.4))) / 120;   // le rythme ralentit
      const rouge = C.doux(avance(t, 0.4, 0.7)) * (1 - C.doux(avance(t, 2.2, 0.75)));
      let s = D.halo(sI.H[0] + 28, sI.H[1] + 26, 350, 0.34) + D.halo(690, 566, 290, 0.2);
      s += D.chaise(290) + mamA.svg(t) + D.fauteuilDossier();
      if (rouge > 0.01) s += D.rougeur(sA.H, 118, 0.42 * rouge);
      s += adaA.svg(t);
      if (rouge > 0.01) { const f = sA.v.face * 7.5; s += D.rougeur([sA.H[0] + f - 22, sA.H[1] + 17], 27, 0.8 * rouge) + D.rougeur([sA.H[0] + f + 27, sA.H[1] + 14], 27, 0.8 * rouge); }
      s += D.fauteuilAssise() + D.potence(cfg.poche, gouttes % 1) + D.tubulure(sA.bG.M, 0) + D.molette(mel(-9, 5, C.doux(avance(t, 1.62, 0.36)))) + M.pansement(sA, 'G');
      return s + pile(t, false) + D.penombre(1474, 590, 300, 250, 0.62) + med.svg(t) + infA.svg(t);
    }

    /* ====================================== 2. gros plan : la feuille écrite */
    const EMPILE = [[-14, 600, 3, '#ece5d2'], [18, 608, -4, '#f3ecdb'], [-8, 616, 5, '#e7e0cd'], [22, 624, -2, '#efe8d5'], [-20, 632, 4, '#e9e2cf'], [6, 640, -5, '#f1ead8']];
    function grosPlan(t) {
      const k = C.doux(avance(t, T_INS, 0.3)) * (1 - C.doux(avance(t, T_AUJ, 0.3)));
      if (k <= 0) return '';
      const range = C.doux(avance(t, T_RANGE, 0.45)), ech = mel(2.3, 1.5, range), cy = mel(486, 502, range);
      const o = Object.assign({ ecrit: avance(t, T_INS + 0.33, 1.05), graine: 71 }, ECRIT);
      let s = `<g opacity="${n(k)}"><rect x="${MONDE.x0}" y="${MONDE.y0}" width="${MONDE.x1 - MONDE.x0}" height="${MONDE.y1 - MONDE.y0}" fill="#131d20"/>` + D.halo(960, 500, 780, 0.28);
      s += `<g opacity="${n(range)}"><rect x="738" y="266" width="444" height="596" rx="10" fill="#b0905f"/><rect x="752" y="280" width="416" height="568" rx="6" fill="#c9a877"/></g>`;
      s += `<g transform="translate(960 ${n(cy)}) scale(${n(ech)})">${D.feuille(0, 0, FL, FH, -2, o)}</g>`;
      if (t < T_RANGE + 0.15) {                        // le stylo rouge et la main : ils suivent l'écriture, puis se retirent
        const p = D.plume(FL, FH, o), a = rad(-2), part = C.doux(avance(t, T_INS + 1.42, 0.42)), vif = o.ecrit < 1 ? 1 : 0;
        const px = 960 + ech * (p[0] * Math.cos(a) - p[1] * Math.sin(a)) + part * 560 + vif * 2.2 * Math.sin(t * 43);
        const py = cy + ech * (p[0] * Math.sin(a) + p[1] * Math.cos(a)) + part * 400 + vif * 3 * Math.sin(t * 57);
        s += `<g transform="translate(${n(px)} ${n(py)})"><path d="M96 62L640 420" stroke="#fb9a32" stroke-width="70" stroke-linecap="round" transform="translate(-7 -4)"/><path d="M96 62L640 420" stroke="#060606" stroke-width="70" stroke-linecap="round"/>` +
          `<g transform="rotate(38)"><rect x="-7.5" y="-186" width="15" height="168" rx="7.5" fill="#c0262b"/><rect x="-7.5" y="-186" width="15" height="30" rx="7.5" fill="#8f1c20"/><path d="M-7.5 -20L0 0L7.5 -20Z" fill="#2a1416"/></g>` +
          `<ellipse cx="62" cy="30" rx="58" ry="42" fill="#fb9a32" transform="rotate(34 62 30) translate(-7 -4)"/><ellipse cx="62" cy="30" rx="58" ry="42" fill="#060606" transform="rotate(34 62 30)"/></g>`;
      }
      EMPILE.forEach((e, i) => {                       // les feuilles des semaines suivantes tombent dessus
        const q = C.arrivee(avance(t, T_RANGE + 0.35 + i * 0.09, 0.36)); if (q <= 0) return;
        const dir = i % 2 ? 1 : -1;
        s += `<g transform="translate(${n(mel(960 + dir * 660, 960 + e[0], q))} ${n(mel(120, e[1], q))}) scale(1.5)" opacity="${n(Math.min(1, q * 4))}">` +
          D.feuille(0, 0, FL, FH, mel(dir * 26, e[2], q), { teinte: e[3], gribouillis: [44, 7], graine: 20 + i, encre: 0.6 }) + '</g>';
      });
      return s + '</g>';
    }

    /* ================================================ 3 et 4. aujourd'hui */
    const Q = cfg.question, R = cfg.reponse, dx = { courbe: C.doux };
    const REPOS = [1338, 566], DOIGT = [1340, 462], BORD = [1340, 498];   // la main reste au bord gauche des feuilles : elle ne cache pas l'écriture
    const inf = M.personnage('infirmiere', {
      x: 1232, y: 697, penche: 6, tour: 0.7, face: -1, leve: 0, teteA: 0, sourcilO: 1,
      boucheL: 14, boucheO: 6, pGx: 1196, pGy: 915, pDx: 1272, pDy: 915, eD: -3, cD: 5, mainG: REPOS,
    });
    inf.tenir('G', -9, 7.4, REPOS, 0.08);                                                       // une main posée sur le dossier
    inf.bouger(Q.de - 0.05, 0.15, { parle: 1, boucheO: 7 }).bouger(Q.de + 0.75, 0.2, { parle: 0, boucheO: 6 });   // elle interroge la maman
    inf.cligner(6.45);
    inf.bouger(7.02, 0.2, { teteA: -5, teteY: 2 }, dx).bouger(7.22, 0.3, { teteA: 0, teteY: 0 }, dx);              // elle acquiesce
    inf.regarder(7.36, 0.42, { face: 1, leve: -0.12, teteA: 3 });                                // puis se tourne vers le dossier
    inf.bouger(7.42, 0.5, { mainG: DOIGT }, { courbe: C.geste({ ant: 0.04, dep: 0.03, pa: 0.18, pm: 0.8 }) });   // la main monte en haut de la pile
    inf.bouger(7.96, 1.0, { mainG: [1343, 574] }, { courbe: C.lent });                            // et son doigt descend le long des feuilles
    inf.bouger(7.95, 0.25, { sourcil: 2.5, oeil: 1.06 });
    // après l'arrêt : elle revient sur le bord rouge, rabat les pages de devant, lit
    inf.bouger(GEL + 0.12, 0.42, { mainG: BORD }, { courbe: C.geste({ ant: 0.06, dep: 0.05, pa: 0.2, pm: 0.75 }) });
    inf.bouger(GEL + 0.2, 0.3, { sourcil: 5, oeil: 1.12 });
    inf.bouger(T_TOURNE, 0.24, { mainG: [1340, 530] }, dx).bouger(T_TOURNE + 0.24, 0.3, { mainG: [1340, 506] }, dx);
    inf.bouger(T_TOURNE + 0.62, 0.45, { mainG: [1338, 570] }, dx);
    inf.regarder(GEL + 1.25, 0.36, { leve: -0.3, teteA: 6 });
    inf.bouger(GEL + 1.35, 0.3, { sourcil: 2, sourcilA: 6, oeil: 1 });
    inf.cligner(GEL + 1.9);
    inf.regarder(GEL + 2.3, 0.5, { face: -1, leve: -0.1, teteA: -2 });                           // elle annonce les mesures
    inf.bouger(GEL + 2.6, 0.4, { sourcilA: 0, sourcil: 1, boucheC: 1.6 });
    inf.bouger(GEL + 3.4, 0.24, { teteA: -8, teteY: 3 }, dx).bouger(GEL + 3.64, 0.42, { teteA: -2, teteY: 0 }, { courbe: C.geste({ dep: 0.12, pm: 0.7 }) });
    inf.cligner(GEL + 3.5);

    const mam = M.personnage('maman', { x: 290, y: 772, penche: 4, tour: 1, face: 1, leve: 0.2, teteA: -3, boucheL: 13, boucheO: 6, mainG: [336, 748] });
    mam.cligner(6.1);
    mam.bouger(R.de - 0.02, 0.16, { face: 0.45 }, dx).bouger(R.de + 0.14, 0.18, { face: 1 }, dx).bouger(R.de + 0.32, 0.16, { face: 0.5 }, dx).bouger(R.de + 0.48, 0.22, { face: 1 }, dx);   // « non » de la tête
    mam.bouger(R.de, 0.12, { parle: 1 }).bouger(R.de + 0.4, 0.2, { parle: 0 });
    mam.cligner(7.6);
    mam.cligner(GEL + 1.5);
    mam.bouger(GEL + 3.7, 0.26, { teteA: 5, teteY: 3 }, dx).bouger(GEL + 3.96, 0.42, { teteA: -3, teteY: 0 }, { courbe: C.geste({ dep: 0.1, pm: 0.7 }) });
    mam.bouger(GEL + 3.7, 0.5, { boucheC: 1.6, boucheL: 15 });

    const ada = M.personnage('adam', {
      x: 704, y: 752, penche: -9, tour: 1, teteX: -6, face: 1, leve: 0.45, teteA: -7,
      boucheL: 15, boucheO: 5, boucheC: 2, pliG: 1, mainG: ACCOUDOIR, eD: -6, cD: -3,
    });
    ada.tenir('G', -9, 99, ACCOUDOIR, 0);
    ada.cligner(6.0);
    ada.regarder(6.7, 0.4, { face: 0.2, leve: 0.1, teteA: 2 }, { clin: false });                 // il regarde sa maman répondre
    ada.regarder(7.45, 0.4, { face: 1, leve: 0.42, teteA: -6 }, { clin: false });                // puis l'infirmière
    ada.cligner(GEL + 1.0);
    ada.bouger(GEL + 3.2, 0.5, { boucheC: 3, boucheL: 16 });
    ada.cligner(GEL + 3.9);

    const bulle = (b, x, y, l, h, pointe, t) => (t < b.de || t > b.a + 0.2) ? '' :
      D.bulle(x, y, l, h, [b.texte], pointe, mel(0.55, 1, C.depasse(1.7)(avance(t, b.de, 0.34))) * mel(1, 0.94, avance(t, b.a, 0.2)), avance(t, b.de, 0.12) * (1 - avance(t, b.a, 0.2)));
    function apres(t) {
      const sI = inf.os(t), sA = ada.os(t), jour = C.doux(avance(t, T_TOURNE + 0.4, 0.6));       // la feuille retrouvée sort de l'ombre
      let s = D.halo(sI.H[0] + 28, sI.H[1] + 26, 350, 0.34) + D.halo(690, 566, 290, 0.2);
      s += D.chaise(290) + mam.svg(t) + D.fauteuilDossier() + ada.svg(t) + D.fauteuilAssise();
      s += D.potence(cfg.poche) + D.tubulure(sA.bG.M, 0) + D.molette() + M.pansement(sA, 'G');    // perfusion pas encore ouverte
      s += pile(t, true) + D.penombre(1474, 590, 300, 250, mel(0.62, 0.18, jour)) + inf.svg(t);
      s += bulle(Q, 1080, 232, 470, 84, [1262, 368], t) + bulle(R, 352, 322, 150, 76, [336, 418], t);
      cfg.mesures.forEach((m, i) => { if (t >= m.de) s += D.pastille(1046, 196 + i * 74, m.texte, mel(0.6, 1, C.depasse(1.8)(avance(t, m.de, 0.36))), avance(t, m.de, 0.14)); });
      return s;
    }

    /* ------------------------------------------------------------ caméra */
    const cx = new Canal(960), cy = new Canal(540), cz = new Canal(1);
    cz.vers(0, GEL, 1.02, C.lin); cx.vers(0, GEL, 964, C.lin);                                    // avancée lente, comme dans l'original
    cz.vers(GEL, 2.3, 1.06, C.tresDoux); cx.vers(GEL, 2.3, 1015, C.tresDoux); cy.vers(GEL, 2.3, 546, C.tresDoux);   // vers l'infirmière et le dossier
    cz.vers(GEL + 2.35, 2.35, 1.035, C.tresDoux); cx.vers(GEL + 2.35, 2.35, 978, C.tresDoux); cy.vers(GEL + 2.35, 2.35, 541, C.tresDoux);

    return {
      defs: D.defs(),
      fond: D.salle(),
      persos: { infirmiere: inf, maman: mam, adam: ada, medecin: med, 'infirmiere (avant)': infA },
      image(t) {
        const voile = 1 - C.doux(avance(t, T_AUJ, 0.3));
        let s = (t < T_INS + 0.6 ? avant(t) : apres(t)) + grosPlan(t);                           // le décor change sous le gros plan
        if (voile > 0.002) s += D.voile(voile);
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          affichages: { mention: { texte: cfg.mention, opacite: avance(t, 0.3, 0.3) * (1 - avance(t, T_AUJ - 0.05, 0.3)) }, horloge: avance(t, T_AUJ + 0.1, 0.3) },
          visages: [mam.tete(t), ada.tete(t), inf.tete(t)],
          objet: {
            x: 1345, y: 460, l: 214, h: 66,
            contour: D.coins(ROUGE[0], ROUGE[1], FL, FH, ROUGE[4]),
            caches: COUVRE.concat([CHEMISE]).map(c => D.coins(c[0], c[1], c[2], c[3], c[4])),
          },
        };
      },
    };
  };
})();
