/* =====================================================================
   Moteur — bibliothèque de personnages (univers de la charte :
   silhouettes noires, yeux blancs, liseré orange du côté de la lumière).
   Chaque personnage = un gabarit (proportions, teintes) + un dessin qui
   lit le squelette. Pour en ajouter un (médecin, Sara) : un gabarit et
   une fonction de dessin, puis M.PERSONNAGES.nom = { def, dessiner }.
       const p = M.personnage('infirmiere', pose, { lisere: [-7, -3] });
       p.bouger(…); p.svg(t)  →  SVG à l'instant t
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR, { rad, mel, borne, Perso } = M;
  const ORANGE = '#fb9a32', NOIR = '#060606';
  const n = x => Math.round(x * 100) / 100;
  const pt = p => n(p[0]) + ' ' + n(p[1]);
  const chemin = pts => 'M' + pts.map(pt).join('L');
  const vers = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const plus = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k)];
  M.n = n; M.chemin = chemin;

  /* Crayon : chaque forme est précédée de sa copie orange décalée (le liseré). */
  function crayon(lisere) {
    const o = [], tr = `translate(${lisere[0]} ${lisere[1]})`;
    const trait = (d, w, col) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"`;
    return {
      trait(pts, w, col, rim, rimCol) {
        const d = chemin(pts);
        if (rim !== false) o.push(trait(d, w, rimCol || ORANGE) + ` transform="${tr}"/>`);
        o.push(trait(d, w, col) + '/>');
      },
      disque(c, r, col, rim) {
        if (rim !== false) o.push(`<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="${ORANGE}" transform="${tr}"/>`);
        o.push(`<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="${col}"/>`);
      },
      forme(d, col, bord, rim) {
        const st = bord ? ` stroke-width="${bord}" stroke-linejoin="round"` : '';
        if (rim !== false) o.push(`<path d="${d}" fill="${ORANGE}"${bord ? ` stroke="${ORANGE}"` : ''}${st} transform="${tr}"/>`);
        o.push(`<path d="${d}" fill="${col}"${bord ? ` stroke="${col}"` : ''}${st}/>`);
      },
      brut(s) { o.push(s); },
      svg() { return o.join(''); },
    };
  }

  /* Visage : yeux blancs, sourcils, bouche. Tout glisse sur le disque selon le regard. */
  function visage(o, s, def, t) {
    const v = s.v, r = def.r, H = s.H, a = rad(v.teteA), ca = Math.cos(a), sa = Math.sin(a);
    const fx = v.face * 0.13 * r + v.regX * 0.05 * r, fy = -v.leve * 0.11 * r + v.regY * 0.04 * r;
    const L = (x, y) => [H[0] + x * ca - y * sa, H[1] + x * sa + y * ca];
    const ec = 0.33 * r * (1 - 0.06 * Math.abs(v.face)), yo = -0.02 * r + fy;
    const ro = 0.1 * r * v.oeil, ry = ro * (1 - 0.9 * s.clin);
    for (const sx of [-1, 1]) {
      const c = L(fx + sx * ec, yo);
      o.brut(`<ellipse cx="${n(c[0])}" cy="${n(c[1])}" rx="${n(ro)}" ry="${n(ry)}" fill="#fff" transform="rotate(${n(v.teteA)} ${pt(c)})"/>`);
      if (def.lunettes) o.brut(`<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(0.185 * r)}" fill="none" stroke="#fff" stroke-width="${n(0.05 * r)}"/>`);
      if (v.sourcilO > 0.02) {
        const hl = 0.2 * r, k = hl * Math.tan(rad(v.sourcilA)), yb = yo - 0.215 * r - v.sourcil;
        const p1 = L(fx + sx * ec + sx * hl, yb + k), p2 = L(fx + sx * ec - sx * hl, yb - k);
        o.brut(`<path d="M${pt(p1)}L${pt(p2)}" stroke="#fff" stroke-width="${n(0.068 * r)}" stroke-linecap="round" opacity="${n(borne(v.sourcilO))}"/>`);
      }
    }
    if (def.lunettes) o.brut(`<path d="M${pt(L(fx - ec + 0.185 * r, yo))}L${pt(L(fx + ec - 0.185 * r, yo))}" stroke="#fff" stroke-width="${n(0.05 * r)}"/>`);
    // bouche : un trait blanc dont on règle la longueur, l'épaisseur et la courbure ; « parle » l'anime
    const syl = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 3.6 * t + 0.5)), 0.6) * (0.65 + 0.35 * Math.sin(2 * Math.PI * 1.3 * t));
    const O = v.boucheO + v.parle * 4.5 * syl, Lg = v.boucheL - v.parle * 2 * syl;
    const hl = Math.max(0.5, (Lg - O) / 2), my = 0.52 * r + fy * 0.5, mx = fx * 1.15;
    o.brut(`<path d="M${pt(L(mx - hl, my))}Q${pt(L(mx, my + 2 * v.boucheC))} ${pt(L(mx + hl, my))}" fill="none" stroke="#fff" stroke-width="${n(O)}" stroke-linecap="round"/>`);
  }

  /* ------------------------------------------------------------ infirmière */
  const INFIRMIERE = {
    nom: 'infirmiere', r: 71, torse: 155, cou: 93, epaule: 42, epauleBas: 22, profil: 0.45,
    bras: 80, avantBras: 80, lBras: 20, cuisse: 111, tibia: 111, hanche: 11, lJambe: 22,
    debout: true, balance: 1, souffle: 3.9, phase: 0.6, lisere: [-7, -3],
    teintes: { tunique: '#29a59a', couture: '#1f8a80' },
  };
  function dessinInfirmiere(s, def, t) {
    const o = crayon(def.lisere), v = s.v, T = def.teintes, N = s.N, H = s.H, P = s.P, up = s.up, lat = s.lat;
    const bras = b => {
      o.trait([b.E, b.C, b.M], def.lBras, NOIR);
      o.trait([b.E, vers(b.E, b.C, 0.56)], 44, T.tunique);        // manche
    };
    // le bras loin passe toujours derrière le buste, le bras proche devant : au passage de face,
    // les deux sont sur les côtés et l'échange ne se voit pas
    const loin = s['b' + s.loin], pres = s['b' + s.pres];
    bras(loin);
    o.trait([s.jG.H, s.jG.G, s.jG.P], def.lJambe, NOIR);
    o.trait([s.jD.H, s.jD.G, s.jD.P], def.lJambe, NOIR);
    o.trait([plus(N, up, -8), H], 20, NOIR);                       // cou
    // tunique : épaules solidaires du buste, ourlet qui pend et suit avec retard
    const hc = [P[0] + s.retardBassin[0], P[1] + 30 + s.retardBassin[1] * 0.5];
    const TL = plus(N, lat, -40), TR = plus(N, lat, 40), BL = [hc[0] - 47, hc[1]], BR = [hc[0] + 47, hc[1]];
    o.forme(`M${pt(TL)}L${pt(TR)}L${pt(BR)}L${pt(BL)}Z`, T.tunique, 7);
    const col = plus(N, up, -13), cx = v.tour * 8;                  // col et couture glissent du côté où elle se tourne
    o.brut(`<path d="M${pt(plus(N, lat, -9 + cx))}L${pt(plus(col, lat, cx))}L${pt(plus(N, lat, 9 + cx))}" fill="none" stroke="${T.couture}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`);
    o.brut(`<path d="M${pt(plus(col, lat, cx))}L${n(hc[0] + cx)} ${n(hc[1] - 6)}" stroke="${T.couture}" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`);
    const bd = plus(plus(N, lat, 16 - v.tour * 4), up, -54), ang = v.penche;
    o.brut(`<rect x="${n(bd[0] - 7)}" y="${n(bd[1] - 14)}" width="14" height="28" rx="3.5" fill="#f4f6f7" transform="rotate(${n(ang)} ${pt(bd)})"/>`);
    bras(pres);
    // chignon : à l'arrière de la tête, il passe derrière elle quand elle se tourne
    const a = rad(v.teteA), ca = Math.cos(a), sa = Math.sin(a), bx = -v.face * 0.93 * def.r, by = -0.48 * def.r;
    const ch = [H[0] + bx * ca - by * sa + s.retardTete[0] * 0.55, H[1] + bx * sa + by * ca + s.retardTete[1] * 0.55];
    o.disque(ch, 0.35 * def.r, NOIR);
    o.disque(H, def.r, NOIR);
    visage(o, s, def, t);
    return o.svg();
  }

  /* ----------------------------------------------------------------- maman */
  const MAMAN = {
    nom: 'maman', r: 62, torse: 120, cou: 126, epaule: 30, epauleBas: 24, profil: 0.1,
    bras: 64, avantBras: 60, lBras: 24, souffle: 4.4, phase: 2.1, lisere: [6, -1],
    teintes: { robe: '#6d4064', pli: '#4d2b45', foulard: 'url(#t-foulard)', ombreFoulard: '#a37752' },
  };
  function dessinMaman(s, def, t) {
    const o = crayon(def.lisere), v = s.v, T = def.teintes, N = s.N, H = s.H, P = s.P;
    if (def.debout) {
      // debout : robe longue qui suit la marche avec retard, pieds visibles dessous
      o.trait([s.jG.H, s.jG.G, s.jG.P], def.lJambe, NOIR); o.trait([s.jD.H, s.jD.G, s.jD.P], def.lJambe, NOIR);
      const hx = P[0] + s.retardBassin[0], hy = P[1] + 158;
      o.forme(`M${n(N[0] - 46)} ${n(N[1] - 4)}L${n(N[0] + 44)} ${n(N[1] - 4)}Q${n(N[0] + 64)} ${n(N[1] + 60)} ${n(hx + 66)} ${n(hy)}L${n(hx - 62)} ${n(hy)}Q${n(N[0] - 58)} ${n(N[1] + 60)} ${n(N[0] - 46)} ${n(N[1] - 4)}Z`, T.robe, 6);
      o.brut(`<path d="M${n(N[0] + 6)} ${n(N[1] + 70)}Q${n(hx + 14)} ${n(P[1] + 60)} ${n(hx + 18)} ${n(hy - 8)}" fill="none" stroke="${T.pli}" stroke-width="3" stroke-linecap="round" opacity=".5"/>`);
    } else {
      // assise de profil : buste, jambe, chaussure
      o.forme(`M${n(N[0] - 50)} ${n(N[1] - 4)}L${n(N[0] + 40)} ${n(N[1] - 4)}Q${n(N[0] + 66)} ${n(N[1] + 46)} ${n(P[0] + 54)} ${n(P[1] - 44)}L${n(P[0] + 54)} ${n(P[1] + 20)}L${n(P[0] - 56)} ${n(P[1] + 20)}Z`, T.robe, 6);
      o.trait([[P[0] + 102, P[1] + 104], [P[0] + 110, P[1] + 104]], 25, NOIR);
      o.trait([[P[0] + 104, P[1] + 2], [P[0] + 104, P[1] + 64]], 70, T.robe);
      o.trait([[P[0] + 6, P[1] - 8], [P[0] + 98, P[1] - 8]], 88, T.robe);
      o.brut(`<path d="M${n(P[0] + 70)} ${n(P[1] + 22)}Q${n(P[0] + 98)} ${n(P[1] + 30)} ${n(P[0] + 100)} ${n(P[1] + 62)}" fill="none" stroke="${T.pli}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`);
    }
    // bras proche : manche de la robe, petite main noire ; le liseré de l'avant-bras apparaît quand la main se lève
    const b = s['b' + s.pres], leve = borne((P[1] - 30 - b.M[1]) / 50);
    const dm = Math.hypot(b.M[0] - b.C[0], b.M[1] - b.C[1]) || 1, main = plus(b.M, [(b.M[0] - b.C[0]) / dm, (b.M[1] - b.C[1]) / dm], 7);
    o.brut(`<path d="${chemin([b.E, b.C, b.M])}" fill="none" stroke="${T.pli}" stroke-width="${def.lBras}" stroke-linecap="round" stroke-linejoin="round" transform="translate(-3.5 1)"/>`);
    if (leve > 0.02) o.brut(`<path d="${chemin([b.C, b.M])}" fill="none" stroke="${ORANGE}" stroke-width="${def.lBras - 2}" stroke-linecap="round" transform="translate(4 -3)" opacity="${n(leve)}"/>`);
    o.disque(main, 10.5, NOIR);
    o.trait([b.E, b.C, b.M], def.lBras, T.robe, false);
    const a = rad(v.teteA), ca = Math.cos(a), sa = Math.sin(a), Lc = (x, y) => [H[0] + x * ca - y * sa, H[1] + x * sa + y * ca];
    const lg = [s.retardCou[0] * 0.3, s.retardCou[1] * 0.3];
    if (def.coiffe === 'cheveux') {
      // tête nue, chignon haut : une silhouette bien différente du foulard
      const ch = Lc(-v.face * 0.22 * def.r + s.retardTete[0] * 0.5, -1.0 * def.r + s.retardTete[1] * 0.5);
      o.disque(ch, 0.44 * def.r, NOIR);
      o.disque(H, def.r, NOIR);
      visage(o, s, def, t);
      o.brut(`<path d="M${n(N[0] - 30)} ${n(N[1] - 2)}Q${n(N[0] + 2)} ${n(N[1] + 22)} ${n(N[0] + 34)} ${n(N[1] - 2)}" fill="none" stroke="${T.collier}" stroke-width="5" stroke-linecap="round"/>`);
    } else {
      // foulard : dôme solidaire de la tête, bas posé sur les épaules (il se déforme entre les deux)
      const BL = [N[0] - 86 + lg[0], N[1] + 2 + lg[1]], BR = [N[0] + 78 + lg[0], N[1] - 4 + lg[1]];
      const LT = Lc(-88, -6), RT = Lc(86, -6), bas = [(BL[0] + BR[0]) / 2, (BL[1] + BR[1]) / 2 + 7];
      o.forme(`M${pt(BL)}L${pt(LT)}A88 88 0 0 1 ${pt(RT)}L${pt(BR)}Q${pt(bas)} ${pt(BL)}Z`, T.foulard, 0);
      o.brut(`<path d="M${pt(Lc(-34, 70))}Q${pt(Lc(18, 92))} ${pt(Lc(66, 50))}" fill="none" stroke="${T.ombreFoulard}" stroke-width="3" stroke-linecap="round" opacity=".75"/>`);
      o.disque([H[0] + v.face * 2, H[1] + 2], def.r, NOIR, false);
      visage(o, { v, H: [H[0] + v.face * 2, H[1] + 2], clin: s.clin }, def, t);
    }
    return o.svg();
  }

  /* ------------------------------------------------------------------ Adam */
  const ADAM = {
    nom: 'adam', r: 58, torse: 112, cou: 72, epaule: 26, epauleBas: 12, profil: 0.3,
    bras: 54, avantBras: 52, lBras: 15, souffle: 3.1, phase: 4.0, lisere: [4.5, -1.5],
    teintes: { maillot: '#f0b139' },
  };
  /* Enfant (Adam, Sara) : assis dans un fauteuil, ou debout avec ses jambes (def.debout). */
  function dessinEnfant(s, def, t) {
    const o = crayon(def.lisere), v = s.v, T = def.teintes, N = s.N, H = s.H, P = s.P, lat = s.lat, up = s.up;
    if (def.debout) { o.trait([s.jG.H, s.jG.G, s.jG.P], def.lJambe, NOIR); o.trait([s.jD.H, s.jD.G, s.jD.P], def.lJambe, NOIR); }
    o.trait([plus(N, up, -6), H], 14, NOIR);
    const TL = plus(N, lat, -28), TR = plus(N, lat, 27), bas = def.robe || 36, by = def.robe ? 26 : 8, rx = s.retardBassin ? s.retardBassin[0] * 0.6 : 0;
    o.forme(`M${pt(TL)}L${pt(TR)}L${n(P[0] + bas + 2 + rx)} ${n(P[1] + by)}L${n(P[0] - bas + 2 + rx)} ${n(P[1] + by)}Z`, T.maillot, 6);
    const bras = b => { o.trait([b.E, b.C, b.M], def.lBras, NOIR); o.trait([b.E, vers(b.E, b.C, 0.3)], 29, T.maillot); };
    bras(s['b' + s.loin]); bras(s['b' + s.pres]);
    const a = rad(v.teteA), ca = Math.cos(a), sa = Math.sin(a), r = def.r, sg = v.face;
    const Lc = (x, y) => [H[0] + x * ca - y * sa, H[1] + x * sa + y * ca];
    const tr = `translate(${def.lisere[0]} ${def.lisere[1]})`;
    if (def.cheveux === 'couettes') {            // deux couettes, de part et d'autre ; elles suivent la tête avec un petit retard
      for (const c of [-1, 1]) {
        const q = Lc(c * 1.1 * r * (1 - 0.12 * Math.abs(sg)) - sg * 0.1 * r + s.retardTete[0] * 0.5, -0.28 * r + s.retardTete[1] * 0.5);
        o.disque(q, 0.4 * r, NOIR);
        o.brut(`<circle cx="${n(q[0] - c * 0.2 * r)}" cy="${n(q[1] - 0.05 * r)}" r="${n(0.09 * r)}" fill="${T.noeud || '#fff'}"/>`);
      }
    }
    o.brut(`<circle cx="${n(H[0])}" cy="${n(H[1])}" r="${r}" fill="${ORANGE}" transform="${tr}"/>`);
    if (def.cheveux !== 'couettes') for (let i = 0; i < 3; i++) {
      // de profil, les épis sont à l'arrière du crâne ; de face, ils s'étalent sur le dessus
      const al = rad(sg * (9 + 19 * i) + (1 - Math.abs(sg)) * (i - 1) * 17), ph = al - rad(sg * 30), w = s.retardTete[0] * 0.25;
      const B = [-(r - 4) * Math.sin(al), -(r - 4) * Math.cos(al)], tg = [Math.cos(al), -Math.sin(al)];
      const p1 = Lc(B[0] - 13 * tg[0], B[1] - 13 * tg[1]), p2 = Lc(B[0] + 13 * tg[0], B[1] + 13 * tg[1]);
      const p3 = Lc(B[0] - 29 * Math.sin(ph) + w, B[1] - 29 * Math.cos(ph));
      o.brut(`<path d="M${pt(p1)}L${pt(p3)}L${pt(p2)}Z" fill="${NOIR}"/>`);
    }
    o.disque(H, r, NOIR, false);
    visage(o, s, def, t);
    return o.svg();
  }
  /* Pansement de la voie veineuse, posé sur la main d'Adam (dessiné par la scène, au-dessus de l'accoudoir). */
  M.pansement = (s, cote) => {
    const b = s['b' + cote], ang = Math.atan2(b.M[1] - b.C[1], b.M[0] - b.C[0]) * 180 / Math.PI - 20;
    return `<rect x="${n(b.M[0] - 15)}" y="${n(b.M[1] - 9)}" width="30" height="17" rx="5" fill="#f3f4f4" transform="rotate(${n(ang * 0.25)} ${pt(b.M)})"/>`;
  };

  /* --------------------------------------------------------------- médecin */
  const MEDECIN = {
    nom: 'medecin', r: 71, torse: 155, cou: 93, epaule: 44, epauleBas: 22, profil: 0.45,
    bras: 80, avantBras: 80, lBras: 20, cuisse: 111, tibia: 111, hanche: 12, lJambe: 22,
    debout: true, balance: 1, souffle: 4.2, phase: 1.7, lisere: [-7, -3], lunettes: true,
    teintes: { blouse: '#cdd1d5', ombre: '#9aa2aa', metal: '#4a5660' },
  };
  function dessinMedecin(s, def, t) {
    const o = crayon(def.lisere), v = s.v, T = def.teintes, N = s.N, H = s.H, P = s.P, up = s.up, lat = s.lat;
    const bras = b => { o.disque(b.M, 10.5, NOIR); o.trait([b.E, b.C, vers(b.C, b.M, 0.86)], 27, T.blouse); };   // manche longue, main noire
    bras(s['b' + s.loin]);
    o.trait([s.jG.H, s.jG.G, s.jG.P], def.lJambe, NOIR);
    o.trait([s.jD.H, s.jD.G, s.jD.P], def.lJambe, NOIR);
    o.trait([plus(N, up, -8), H], 20, NOIR);
    // blouse longue : épaules solidaires du buste, bas qui suit avec retard
    const hc = [P[0] + s.retardBassin[0], P[1] + 112 + s.retardBassin[1] * 0.5];
    o.forme(`M${pt(plus(N, lat, -42))}L${pt(plus(N, lat, 42))}L${n(hc[0] + 54)} ${n(hc[1])}L${n(hc[0] - 54)} ${n(hc[1])}Z`, T.blouse, 7);
    const cx = -v.tour * 5, col = plus(N, up, -34);
    o.brut(`<path d="M${pt(plus(N, lat, -15 + cx))}L${pt(plus(col, lat, cx))}L${pt(plus(N, lat, 15 + cx))}" fill="none" stroke="${T.ombre}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`);
    o.brut(`<path d="M${pt(plus(col, lat, cx))}L${n(hc[0] + cx)} ${n(hc[1] - 6)}" stroke="${T.ombre}" stroke-width="3" stroke-linecap="round" opacity=".8"/>`);
    const st = plus(plus(N, lat, 22 - v.tour * 4), up, -76);                                        // stéthoscope
    o.brut(`<path d="M${pt(plus(N, lat, -17))}Q${pt(plus(N, up, -60))} ${pt(st)}" fill="none" stroke="${T.metal}" stroke-width="4" stroke-linecap="round"/><circle cx="${n(st[0])}" cy="${n(st[1])}" r="7.5" fill="${T.metal}"/>`);
    bras(s['b' + s.pres]);
    o.disque(H, def.r, NOIR);
    visage(o, s, def, t);
    return o.svg();
  }

  /* Variantes : debout (avec jambes, pour marcher), et la famille de Sara (couettes et robe corail ; chignon haut, robe verte et collier clair). */
  const DEBOUT_ENFANT = { debout: true, torse: 100, cuisse: 75, tibia: 75, hanche: 9, lJambe: 16, balance: 1 };      // bassin à y = 765
  const DEBOUT_MAMAN = { debout: true, torse: 135, cuisse: 105, tibia: 104, hanche: 10, lJambe: 20, balance: 0.7 };  // bassin à y = 706
  const SARA = Object.assign({}, ADAM, { nom: 'sara', r: 54, cheveux: 'couettes', robe: 46, phase: 5.2, teintes: { maillot: '#e07a5f', noeud: '#f4f6f7' } });
  const MAMAN_SARA = Object.assign({}, MAMAN, { nom: 'maman-sara', coiffe: 'cheveux', phase: 0.9, teintes: { robe: '#6f8f55', pli: '#4f6a3c', collier: '#f1ead8' } });

  M.PERSONNAGES = {
    medecin: { def: MEDECIN, dessiner: dessinMedecin },
    infirmiere: { def: INFIRMIERE, dessiner: dessinInfirmiere },
    maman: { def: MAMAN, dessiner: dessinMaman },
    'maman-debout': { def: Object.assign({}, MAMAN, DEBOUT_MAMAN), dessiner: dessinMaman },
    adam: { def: ADAM, dessiner: dessinEnfant },
    'adam-debout': { def: Object.assign({}, ADAM, DEBOUT_ENFANT), dessiner: dessinEnfant },
    sara: { def: SARA, dessiner: dessinEnfant },
    'sara-debout': { def: Object.assign({}, SARA, DEBOUT_ENFANT), dessiner: dessinEnfant },
    'maman-sara': { def: MAMAN_SARA, dessiner: dessinMaman },
    'maman-sara-debout': { def: Object.assign({}, MAMAN_SARA, DEBOUT_MAMAN), dessiner: dessinMaman },
  };

  /* Objet tenu ou geste de la main, à dessiner juste après le personnage : M.objetTenu(perso.os(t).bD, 'stylo').
     b = bras (os(t).bG ou .bD). Types : 'doigt' (index tendu), 'stylo' (o.couleur), 'tube' (o.plein), 'feuille' (options de D.feuille,
     o.l, o.h, o.angle), 'registre' (porté sous le bras), 'papier' (o.texte ; o.echelle ; o.rentre 0 → 1 : il disparaît dans la poche). */
  M.objetTenu = (b, type, o) => {
    o = o || {};
    const D = M.decor, m = b.M, ang = Math.atan2(b.M[1] - b.C[1], b.M[0] - b.C[0]) * 180 / Math.PI, ici = `translate(${n(m[0])} ${n(m[1])})`;
    if (type === 'doigt') return `<g transform="${ici} rotate(${n(ang)})"><path d="M4 0H${o.long || 30}" stroke="${NOIR}" stroke-width="9" stroke-linecap="round"/></g>`;
    if (type === 'stylo') return `<g transform="${ici} rotate(${o.angle === undefined ? 28 : o.angle})"><rect x="-4" y="-40" width="8" height="54" rx="4" fill="${o.couleur || '#24316c'}"/><path d="M-4 14L0 24L4 14Z" fill="#1c1c1c"/></g>`;
    if (type === 'tube') return D.tube(m[0], m[1] - 14, o.texte || '', o.plein, o.echelle || 0.8);
    if (type === 'feuille') return `<g transform="${ici} rotate(${o.angle === undefined ? -6 : o.angle})">${D.feuille((o.l || 120) / 2 - 10, -(o.h || 156) / 2 + 24, o.l || 120, o.h || 156, 0, o)}</g>`;
    if (type === 'registre') return `<g transform="${ici} rotate(${o.angle === undefined ? 8 : o.angle})"><rect x="-34" y="-150" width="126" height="170" rx="6" fill="#5a2a33"/><rect x="-28" y="-150" width="8" height="170" fill="#3d1c23"/><rect x="-6" y="-120" width="80" height="34" rx="3" fill="#f1ead8"/></g>`;
    if (type === 'papier') {
      const k = 1 - (o.rentre || 0), id = 'c-papier-' + (o.graine || 0);
      return `<g transform="${ici} scale(${o.echelle || 1})"><clipPath id="${id}"><rect x="-30" y="-44" width="70" height="${n(46 * k)}"/></clipPath><g clip-path="url(#${id})" transform="translate(0 ${n(40 * (1 - k))})">` +
        `<rect x="-22" y="-40" width="56" height="40" fill="#f1ead8" transform="rotate(-6)"/><text x="6" y="-13" text-anchor="middle" font-size="15" font-style="italic" fill="#24316c" transform="rotate(-6)">${o.texte || ''}</text></g></g>`;
    }
    throw new Error('Objet tenu inconnu : ' + type);
  };
  /* Crée un personnage. `reglages` remplace des valeurs du gabarit (par exemple le liseré, selon la lumière de la scène). */
  M.personnage = (nom, pose, reglages) => {
    const modele = M.PERSONNAGES[nom]; if (!modele) throw new Error('Personnage inconnu : ' + nom);
    const def = Object.assign({}, modele.def, reglages || {});
    const p = new Perso(def, pose);
    p.svg = t => modele.dessiner(p.os(t), def, t);
    return p;
  };
})(typeof window !== 'undefined' ? window : globalThis);
