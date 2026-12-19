/* =====================================================================
   Scène 8 bis — l'échelle du problème (arrêt silencieux, sans visage).
   1. Le tube de la scène 8 rétrécit et devient un point sur la ligne
      d'une année d'Adam. La ligne se trace ; les 7 perfusions puis la
      vingtaine de contrôles (bilans, calprotectine, dosages, échographie,
      IRM, coloscopie) se posent un à un, chacun à sa semaine ; le
      premier de chaque sorte reçoit son nom, écrit à la main.
   2. La ligne d'Adam se resserre et prend sa place parmi celles d'une
      trentaine d'enfants, qui arrivent de part et d'autre : un mur de
      près de 700 points (le nombre est réellement dessiné).
   3. Le son s'est retiré. Trois points passent au rouge, l'un après
      l'autre, sans bruit ; l'arrêt tombe sur le troisième. Les trois
      points rouges sont l'objet en couleur. Personne n'est en cause :
      c'est le nombre.
   4. Après l'arrêt, le reste du mur s'efface à moitié ; les trois
      points rouges restent.

   Tout est dessiné ici : la bibliothèque n'a ni frise ni mur de points.
   Textes : CONFIG.scenes.s08b (le texte du tube : CONFIG.scenes.s08).
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance, Canal } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s08b = function (cfg) {
    const GEL = cfg.gel, TYPES = cfg.types, TUBE = window.CONFIG.scenes.s08.tube;
    const X0 = 330, X1 = 1610, YL = 560, ETAGE = 36;          // la ligne d'Adam (1re partie), une semaine = (X1 − X0) / 52
    const wx = w => X0 + (X1 - X0) * w / 52;
    const NB = cfg.enfants, RANG_ADAM = 4, Y0 = 262, PAS = 15.2, rangY = i => Y0 + i * PAS;
    const COUL = { perfusion: '#f2a94e', controle: '#e9dfc7', rouge: '#e5483f' };

    /* ------------------------------------------ l'année d'Adam (fictive) */
    const PERF = [2, 10, 18, 26, 34, 42, 50];
    const CTRL = [                                                     // [semaine, sorte, étage au-dessus de la ligne]
      [2, 'bilan', 1], [6, 'calpro', 1], [10, 'bilan', 1], [10, 'dosage', 2], [14, 'echo', 1], [18, 'bilan', 1],
      [22, 'calpro', 1], [22, 'bilan', 2], [26, 'bilan', 1], [26, 'dosage', 2], [30, 'echo', 1], [30, 'irm', 2],
      [34, 'bilan', 1], [38, 'calpro', 1], [42, 'bilan', 1], [42, 'dosage', 2], [46, 'calpro', 1], [46, 'colo', 2],
      [50, 'bilan', 1], [50, 'dosage', 2],
    ];
    const TUBE_I = 3;                                                  // le dosage de la semaine 10 : le tube de la scène 8
    const T_LIGNE = 0.72, T_PERF = 1.3, DT_PERF = 0.13, T_CTRL = 2.3, DT_CTRL = 0.108;
    const T_SERRE = 4.75, T_MUR = 5.15;                                // la ligne se resserre ; les autres enfants arrivent
    const ROUGES_T = [10.45, 11.95, GEL - 0.36];                       // les trois points qui passent au rouge
    const decalage = { perfusion: 0, bilan: -7, dosage: -14, calpro: 0, echo: 0, irm: 7, colo: 7 };

    /* les points d'Adam : position dans l'année (1re partie) et dans le mur */
    const adam = [];
    PERF.forEach((w, i) => adam.push({ w, sorte: 'perfusion', etage: 0, de: T_PERF + i * DT_PERF }));
    let k = 0;
    CTRL.forEach((c, i) => adam.push({ w: c[0], sorte: c[1], etage: c[2], de: i === TUBE_I ? 0.92 : T_CTRL + (k++) * DT_CTRL }));

    /* les autres enfants : un tirage fixe, au même rythme de surveillance */
    let g = 20261219;
    const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
    const rangs = [];
    for (let r = 0; r < NB; r++) {
      if (r === RANG_ADAM) { rangs.push(null); continue; }
      const pts = [], ph = 1 + Math.floor(alea() * 7), perfs = [];
      for (let w = ph; w < 52; w += 8) { perfs.push(w); pts.push({ w, sorte: 'perfusion' }); pts.push({ w, sorte: 'bilan' }); }
      const autour = () => perfs[Math.floor(alea() * perfs.length)];
      for (let i = 0, nb = 2 + Math.floor(alea() * 3); i < nb; i++) pts.push({ w: autour(), sorte: 'dosage' });
      for (let i = 0, nb = 3 + Math.floor(alea() * 3); i < nb; i++) pts.push({ w: 1 + Math.floor(alea() * 50), sorte: 'calpro' });
      for (let i = 0, nb = 1 + Math.floor(alea() * 2); i < nb; i++) pts.push({ w: 3 + Math.floor(alea() * 46), sorte: 'echo' });
      if (alea() < 0.45) pts.push({ w: 4 + Math.floor(alea() * 44), sorte: 'irm' });
      if (alea() < 0.3) pts.push({ w: 4 + Math.floor(alea() * 44), sorte: 'colo' });
      for (let i = 0, nb = Math.floor(alea() * 3); i < nb; i++) pts.push({ w: 2 + Math.floor(alea() * 48), sorte: 'bilan' });
      pts.forEach(p => { p.dy = (alea() - 0.5) * 3; p.r = (p.sorte === 'perfusion' ? 6.2 : 4.6) * (0.92 + alea() * 0.16); });
      rangs.push(pts);
    }
    // l'ordre d'arrivée des lignes : de part et d'autre de celle d'Adam
    const ordre = rangs.map((_, r) => r).filter(r => r !== RANG_ADAM).sort((a, b) => Math.abs(a - RANG_ADAM) - Math.abs(b - RANG_ADAM) || a - b);
    const arrivee = {}; ordre.forEach((r, i) => { arrivee[r] = T_MUR + i * 0.088; });

    /* les trois points rouges : un contrôle (pas une perfusion) près de la semaine visée */
    const ROUGES = [[9, 17], [21, 36], [15, 27]].map(([r, cible], i) => {
      let best = null; rangs[r].forEach(p => { if (p.sorte !== 'perfusion' && p.sorte !== 'bilan' && (!best || Math.abs(p.w - cible) < Math.abs(best.w - cible))) best = p; });
      best.rouge = ROUGES_T[i];
      return best;
    });
    const posMur = (p, r) => [wx(p.w) + decalage[p.sorte], rangY(r) + p.dy];

    /* --------------------------------------------------------- dessin */
    const point = (x, y, r, couleur, o, graine) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * (1 + 0.05 * Math.sin(graine)))}" ry="${n(r * (1 - 0.05 * Math.sin(graine)))}" fill="${couleur}" opacity="${n(o)}" transform="rotate(${n(graine * 37 % 180)} ${n(x)} ${n(y)})"/>`;
    const mixe = (a, b, u) => { const h = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16)); const A = h(a), B = h(b); return `rgb(${A.map((v, i) => Math.round(mel(v, B[i], u))).join(',')})`; };

    // les noms des sortes : le premier point de chaque sorte, écrit à la main, relié par un fil
    const NOMS = [];
    const vus = {};
    adam.forEach(p => { if (vus[p.sorte]) return; vus[p.sorte] = 1; NOMS.push(p); });
    const HAUTEUR_NOM = { perfusion: YL + 62, bilan: YL - 128, calpro: YL - 176, dosage: YL - 128, echo: YL - 176, irm: YL - 160, colo: YL - 160 };

    const serre = t => C.doux(avance(t, T_SERRE, 0.85));
    const efface = t => C.doux(avance(t, GEL + 0.35, 1.3));            // après l'arrêt, le mur recule

    function annee(t) {                                                // la ligne d'Adam, ses points et leurs noms
      const s0 = serre(t), y = mel(YL, rangY(RANG_ADAM), s0), lg = C.doux(avance(t, T_LIGNE, 0.75));
      let s = '';
      if (lg > 0) {
        s += `<path d="M${X0} ${n(y)}H${n(X0 + (X1 - X0) * lg)}" stroke="#5d7f86" stroke-width="${n(mel(3.5, 1.6, s0))}" stroke-linecap="round" opacity="${n(mel(1, 0.55, s0))}"/>`;
        for (let m = 0; m <= 12; m++) { const x = X0 + (X1 - X0) * m / 12; if (x <= X0 + (X1 - X0) * lg + 1) s += `<path d="M${n(x)} ${n(y - 8)}V${n(y + 8)}" stroke="#5d7f86" stroke-width="2.5" opacity="${n(1 - s0)}"/>`; }
        const on = avance(t, 0.9, 0.4);                                // le prénom
        s += `<text x="${X0 - 26}" y="${n(y + mel(12, 6, s0))}" text-anchor="end" font-size="${n(mel(36, 19, s0))}" fill="#e9dfc7" opacity="${n(on * mel(1, 0.85, s0) * (1 - 0.5 * efface(t)))}">${cfg.nom}</text>`;
      }
      // les noms des sortes (première partie seulement)
      const oN = 1 - avance(t, T_SERRE - 0.1, 0.4);
      if (oN > 0) NOMS.forEach(p => {
        const u = avance(t, p.de + 0.08, 0.3); if (u <= 0) return;
        const px = wx(p.w), py = YL - p.etage * ETAGE, hy = HAUTEUR_NOM[p.sorte], bas = hy > YL;
        s += `<g opacity="${n(Math.min(1, u * 1.6) * oN)}"><path d="M${n(px)} ${n(py + (bas ? 18 : -16))}V${n(hy + (bas ? -24 : 8))}" stroke="#7f9196" stroke-width="1.6" stroke-dasharray="3 4"/>` +
          `<text x="${n(px)}" y="${n(hy + 6 * (1 - C.doux(u)))}" text-anchor="middle" font-size="27" font-style="italic" fill="${p.sorte === 'perfusion' ? COUL.perfusion : '#e9dfc7'}">${TYPES[p.sorte]}</text></g>`;
      });
      adam.forEach((p, i) => {
        const u = avance(t, p.de, 0.32); if (u <= 0) return;
        const e = i === PERF.length + TUBE_I ? 1 : C.depasse(1.9)(u);
        const xa = wx(p.w), ya = YL - p.etage * ETAGE, xm = xa + decalage[p.sorte], ym = rangY(RANG_ADAM);
        const r = mel(p.sorte === 'perfusion' ? 15 : 11, p.sorte === 'perfusion' ? 6.4 : 4.8, s0) * e;
        s += point(mel(xa, xm, s0), mel(ya, ym, s0), r, p.sorte === 'perfusion' ? COUL.perfusion : COUL.controle, Math.min(1, u * 3) * (1 - 0.55 * efface(t)), i + 1);
      });
      return s;
    }

    function mur(t) {                                                  // les lignes des autres enfants
      if (t < T_MUR) return '';
      let s = '';
      rangs.forEach((pts, r) => {
        if (!pts) return;
        const t0 = arrivee[r]; if (t < t0) return;
        const y = rangY(r), lg = C.doux(avance(t, t0, 0.4));
        s += `<path d="M${X0} ${n(y)}H${n(X0 + (X1 - X0) * lg)}" stroke="#5d7f86" stroke-width="1.4" opacity=".4"/>`;
        pts.forEach((p, j) => {
          const [x, yy] = posMur(p, r), u = avance(t, t0 + 0.4 * (x - X0) / (X1 - X0), 0.2); if (u <= 0) return;
          let col = p.sorte === 'perfusion' ? COUL.perfusion : COUL.controle, rr = p.r * C.depasse(1.6)(u), o = Math.min(1, u * 2.5) * (1 - 0.6 * efface(t));
          if (p.rouge !== undefined && t >= p.rouge) {
            const q = C.doux(avance(t, p.rouge, 0.32));
            col = mixe('#e9dfc7', COUL.rouge, q); rr = mel(p.r, 7.4, q); o = mel(o, 1, q);
            const a = avance(t, p.rouge, 0.9);                         // un seul cercle, très léger, qui s'élargit
            if (a < 1) s += `<circle cx="${n(x)}" cy="${n(yy)}" r="${n(mel(8, 24, C.sortie(a)))}" fill="none" stroke="${COUL.rouge}" stroke-width="2" opacity="${n(0.5 * (1 - a))}"/>`;
            s += `<circle cx="${n(x)}" cy="${n(yy)}" r="${n(rr + 6)}" fill="${COUL.rouge}" opacity="${n(0.16 * q)}"/>`;
          }
          s += point(x, yy, rr, col, o, r * 31 + j);
        });
      });
      return s;
    }

    function cadre(t) {                                                // les mois : traits verticaux et noms, en bas
      const o = C.doux(avance(t, T_LIGNE + 0.3, 0.6)), om = C.doux(avance(t, T_SERRE, 0.8));
      if (o <= 0) return '';
      let s = '';
      for (let m = 0; m < 12; m++) {
        const x = X0 + (X1 - X0) * (m + 0.5) / 12;
        s += `<text x="${n(x)}" y="752" text-anchor="middle" font-size="22" fill="#7f9196" opacity="${n(o * (1 - 0.4 * efface(t)))}">${cfg.mois[m]}</text>`;
        if (m > 0) s += `<path d="M${n(X0 + (X1 - X0) * m / 12)} 240V722" stroke="#2c484e" stroke-width="1.5" opacity="${n(0.7 * om)}"/>`;
      }
      return s;
    }

    function tube(t) {                                                 // le tube de la scène 8 devient un point
      const u = C.doux(avance(t, 0.42, 0.62)); if (u >= 1) return '';
      const p = adam[PERF.length + TUBE_I], fin = [wx(p.w), YL - p.etage * ETAGE];
      const x = mel(640, fin[0], u), y = mel(470, fin[1], u), k = mel(2.2, 0.24, u);
      const oT = 1 - avance(t, 0.78, 0.22), oE = 1 - avance(t, 0.42, 0.22);
      return `<g opacity="${n(oT)}">${D.tube(x, y, '', false, k)}</g>` + (oE > 0.01 ? `<g opacity="${n(oE * oT)}">${D.tube(x, y, TUBE, false, k)}</g>` : '');
    }

    /* l'objet en cause : les trois points rouges */
    const contour = p => { const [x, y] = posMur(p, rangs.indexOf(rangs.find(pts => pts && pts.includes(p)))); return Array.from({ length: 16 }, (_, i) => [x + 14 * Math.cos(i * Math.PI / 8), y + 14 * Math.sin(i * Math.PI / 8)]); };
    const CONTOURS = ROUGES.map(contour), tous = [].concat(...CONTOURS);
    const bx0 = Math.min(...tous.map(c => c[0])), bx1 = Math.max(...tous.map(c => c[0])), by0 = Math.min(...tous.map(c => c[1])), by1 = Math.max(...tous.map(c => c[1]));
    const OBJET = { x: bx0, y: by0, l: bx1 - bx0, h: by1 - by0, contour: CONTOURS, caches: [] };

    /* ------------------------------------------------------------ caméra */
    const cx = new Canal(960), cy = new Canal(520), cz = new Canal(1);
    cz.vers(0, T_SERRE, 1.02, C.lin);
    cz.vers(T_SERRE, 1.4, 1.0, C.tresDoux); cy.vers(T_SERRE, 1.4, 500, C.tresDoux);           // on recule pour le mur
    cz.vers(T_SERRE + 1.4, GEL - T_SERRE - 1.4, 1.045, C.lin);                                  // puis on s'en approche, lentement

    return {
      defs: D.defs(),
      fond: D.grosPlan(),
      persos: {},
      image(t) {
        const s = cadre(t) + mur(t) + annee(t) + tube(t);
        return { svg: s, camera: { x: cx.val(t), y: cy.val(t), zoom: cz.val(t) }, visages: [], objet: OBJET, garder: { x: 170, y: 236, l: 1486, h: 550 } };   // tout le mur reste dans le cadre de l'arrêt
      },
    };
  };
})();
