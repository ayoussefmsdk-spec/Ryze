/* =====================================================================
   Scène 6 — l'attente.
   Salle d'attente : Adam et sa maman sur des chaises. L'horloge murale
   avance (de 9 h 10 à 9 h 30). Adam balance les jambes, lève les yeux
   vers sa maman, qui lui sourit. Puis elle regarde l'horloge ; Adam
   glisse sur sa chaise : l'arrêt tombe pendant qu'il s'affaisse.
   Après l'arrêt : la minute suivante, la maman se penche vers lui.
   Personne n'est en faute : c'est le temps qui passe.

   Dessiné ici (absent de la bibliothèque) : l'assise des chaises et
   les jambes d'Adam assis sur une chaise (le gabarit `adam` assis n'a
   pas de jambes, le fauteuil les cache).
   Textes et instants de montage : CONFIG.scenes.s06.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal, rad } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s06 = function (cfg) {
    const GEL = cfg.gel, dx = { courbe: C.doux };
    const XM = 800, XA = 1092, HOR = [1488, 330], CHAISES = [520, XM, XA, 1372];

    /* l'assise d'une chaise (D.chaise ne dessine que le dossier et les pieds) */
    const assise = x => `<rect x="${x - 76}" y="782" width="140" height="13" rx="5" fill="#29496e"/>`;

    /* -------------------------------------------------------- la maman */
    const mam = M.personnage('maman', { x: XM, y: 772, penche: 4, tour: 1, face: 1, leve: -0.22, teteA: 5, boucheL: 13, boucheO: 6, boucheC: 0.6, mainG: [XM + 46, 748] });
    mam.cligner(0.75);
    mam.bouger(2.05, 0.45, { boucheC: 1.7, boucheL: 15 });                                          // elle sourit à Adam
    mam.bouger(2.3, 0.2, { teteA: 9, teteY: 2 }, dx).bouger(2.5, 0.3, { teteA: 5, teteY: 0 }, dx);  // petit signe de tête
    mam.cligner(2.62);
    mam.regarder(2.88, 0.46, { face: 1, leve: 0.5, teteA: -7 }, { clin: false });                  // puis elle regarde l'horloge
    mam.bouger(2.95, 0.4, { penche: 1, boucheC: 0.2, boucheL: 13, oeil: 1.06, sourcil: 2.5 });
    // après l'arrêt : elle revient vers Adam et se penche vers lui
    mam.cligner(GEL + 0.55);
    mam.regarder(GEL + 0.75, 0.5, { face: 1, leve: -0.3, teteA: 7 });
    mam.bouger(GEL + 0.8, 0.7, { penche: 8, oeil: 1, sourcil: 1, boucheC: 1.4, boucheL: 14 }, { courbe: C.geste({ ant: 0.04, dep: 0.05, pm: 0.75 }) });
    mam.bouger(GEL + 1.1, 0.12, { parle: 1 }).bouger(GEL + 1.45, 0.2, { parle: 0 });

    /* --------------------------------------------------------------- Adam */
    const MAINS = { mainG: [XA + 34, 778], mainD: [XA + 50, 780] };
    const ada = M.personnage('adam', Object.assign({ x: XA, y: 770, penche: -2, tour: 1, face: 1, leve: 0.05, teteA: -2, boucheL: 13, boucheO: 5, boucheC: 0.8, eD: -4, cD: -2 }, MAINS));
    ada.cligner(0.5);
    ada.regarder(0.85, 0.45, { face: 0.2, leve: 0.12, teteA: 3 }, { clin: false });                // il regarde la salle
    ada.cligner(1.45);
    ada.regarder(1.85, 0.42, { face: -0.75, leve: 0.32, teteA: -4 });                               // puis lève les yeux vers sa maman
    ada.bouger(2.2, 0.4, { boucheC: 1.6 });
    ada.regarder(2.82, 0.4, { face: 1, leve: -0.05, teteA: 2 });                                    // il revient devant lui (clignement à 2,9)
    ada.bouger(2.95, 0.45, { boucheC: -0.4, sourcilA: 4, sourcil: 1 });                             // il en a assez d'attendre
    // il glisse sur sa chaise : l'arrêt tombe au milieu du geste
    ada.bouger(3.3, 1.05, { penche: -13, x: XA + 14, y: 781, leve: -0.22, teteA: 9, mainG: [XA + 48, 790], mainD: [XA + 64, 792] }, { courbe: C.geste({ ant: 0.06, dep: 0.03, pa: 0.14, pm: 0.82 }) });
    ada.cligner(GEL + 0.62);
    ada.regarder(GEL + 1.05, 0.45, { face: -0.6, leve: 0.25, teteA: -2 }, { clin: false });        // la maman se penche : il la regarde
    ada.bouger(GEL + 1.3, 0.45, { boucheC: 0.9, sourcilA: 0, sourcil: 0 });

    /* jambes d'Adam (dessinées ici) : elles se balancent en attendant, puis s'allongent quand il glisse */
    const balance = t => 1 - C.doux(avance(t, 2.4, 0.6));
    function jambes(t) {
      const P = ada.os(t).P, g = C.doux(avance(t, 3.3, 1.05)), amp = 15 * balance(t) * C.doux(avance(t, 0.15, 0.5));
      let s = '';
      [[-1, 0], [1, Math.PI]].forEach(([c, ph], i) => {
        const genou = [P[0] + 86 + 12 * g + i * 7, P[1] + 2 + 5 * g];
        const a = rad(mel(4, 30, g) + amp * Math.sin(t * 2 * Math.PI * 0.95 + ph));                     // le pied part en avant, revient
        const pied = [genou[0] + 66 * Math.sin(a), genou[1] + 66 * Math.cos(a)];
        const col = i ? '#060606' : '#1b1b1b';
        s += `<path d="M${n(P[0] + 4)} ${n(P[1] + 2)}L${n(genou[0])} ${n(genou[1])}L${n(pied[0])} ${n(pied[1])}" fill="none" stroke="${col}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>`;
        s += `<path d="M${n(pied[0] - 4)} ${n(pied[1] + 3)}h20" stroke="${col}" stroke-width="15" stroke-linecap="round"/>`;
      });
      return s;
    }

    /* ---------------------------------------------- l'horloge qui avance */
    const minutes = t => 10 + 20 * C.lent(avance(t, 0.1, 3.25)) + C.ressort(5, 0.6)(avance(t, GEL + 0.9, 0.6));
    const contourHorloge = Array.from({ length: 24 }, (_, i) => [HOR[0] + 72 * Math.cos(i * Math.PI / 12), HOR[1] + 72 * Math.sin(i * Math.PI / 12)]);

    /* ------------------------------------------------------------ caméra */
    const cx = new Canal(1000), cy = new Canal(540), cz = new Canal(1);
    cz.vers(0, GEL, 1.025, C.lin); cx.vers(0, GEL, 1040, C.lin);
    cz.vers(GEL, cfg.duree - GEL, 1.04, C.tresDoux); cx.vers(GEL, cfg.duree - GEL, 1000, C.tresDoux);

    return {
      defs: D.defs(),
      fond: D.salleAttente() + D.panneau(470, 236, cfg.panneau),
      persos: { maman: mam, adam: ada },
      image(t) {
        const sM = mam.os(t), sA = ada.os(t);
        let s = D.horlogeMurale(HOR[0], HOR[1], 9, minutes(t));
        s += D.halo(sM.H[0] + 20, sM.H[1] + 30, 330, 0.26) + D.halo(sA.H[0], sA.H[1] + 40, 260, 0.16);
        CHAISES.forEach(x => { s += D.chaise(x) + assise(x); });
        s += mam.svg(t) + jambes(t) + ada.svg(t);
        return {
          svg: s,
          camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) },
          visages: [mam.tete(t), ada.tete(t)],
          objet: { x: HOR[0] - 72, y: HOR[1] - 72, l: 144, h: 144, contour: contourHorloge, caches: [] },
          affichages: { heure: '9 h ' + Math.floor(minutes(t) + 0.02) },   // l'heure affichée suit l'horloge murale
        };
      },
    };
  };
})();
