/* =====================================================================
   Moteur — squelette articulé.
   Un personnage = des canaux (bassin, buste, tête, regard, visage,
   épaules, coudes) animés par mouvements successifs.
   - bouger()   : pose clé atteinte avec une courbe ; les articulations
                  partent en décalé (le buste entraîne l'épaule, qui
                  entraîne le coude) ; une main peut viser un point.
   - regarder() : les yeux partent d'abord, la tête suit et dépasse.
   - tenir()    : une main reste accrochée à un point (fixe ou mobile).
   - cligner()  : clignement.
   Mouvements secondaires calculés à chaque image : respiration,
   balancement, traînée de la tête, du chignon et du tissu.
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR, { mel, borne, rad, deg, C, Canal, bruit, proche, avance } = M;

  /* Deux os, de S vers T. Angles depuis la verticale basse, positifs vers la droite de l'écran.
     pli = +1 ou −1 : côté où se plie l'articulation. */
  function ik2(S, T, a, b, pli) {
    const dx = T[0] - S[0], dy = T[1] - S[1];
    const d = borne(Math.hypot(dx, dy), Math.abs(a - b) + 0.5, a + b - 0.5);
    const phi = Math.atan2(dx, dy);
    const alpha = Math.acos(borne((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const e = phi + (pli >= 0 ? 1 : -1) * alpha;
    const coude = [S[0] + a * Math.sin(e), S[1] + a * Math.cos(e)];
    const main = [S[0] + d * Math.sin(phi), S[1] + d * Math.cos(phi)];
    const f = Math.atan2(main[0] - coude[0], main[1] - coude[1]);
    return { e: deg(e), c: proche(deg(f - e), 0), coude, main };
  }

  const DEFAUT = {
    x: 0, y: 0, penche: 0, tour: 0, epaules: 0,
    teteA: 0, teteX: 0, teteY: 0, face: 0, leve: 0, regX: 0, regY: 0,
    oeil: 1, sourcil: 0, sourcilA: 0, sourcilO: 0,
    boucheL: 12, boucheO: 6, boucheC: 0, parle: 0,
    eG: 4, cG: -6, eD: -4, cD: 6, pliG: -1, pliD: 1,
    pGx: 0, pGy: 0, pDx: 0, pDy: 0,
  };
  /* Rang de départ de chaque canal dans un mouvement (× le chevauchement). */
  const ORDRE = { x: 0, y: 0, penche: 0.4, tour: 0.4, epaules: 0.5, teteX: 1, teteY: 1, teteA: 1.3, face: 1, leve: 1, eG: 1, eD: 1, cG: 2.3, cD: 2.3 };

  /* Points fixes du corps pour un jeu de valeurs. */
  function corps(def, v) {
    const a = rad(v.penche), P = [v.x, v.y];
    const up = [Math.sin(a), -Math.cos(a)], lat = [Math.cos(a), Math.sin(a)];
    const N = [P[0] + up[0] * def.torse, P[1] + up[1] * def.torse];
    const ac = a * 0.5 + rad(v.teteA) * 0.3;
    const H = [N[0] + Math.sin(ac) * def.cou + v.teteX, N[1] - Math.cos(ac) * def.cou + v.teteY];
    // k : de face (0) à profil (1), lissé pour que les épaules passent de face sans à-coup
    const S = def.epaule, k0 = Math.min(1, Math.abs(v.tour)), k = k0 * k0 * (3 - 2 * k0), pf = def.profil;
    let xg, xd, pres;
    if (v.tour <= 0) { xd = mel(S, -pf * S, k); xg = mel(-S, -(pf + 0.17) * S, k); pres = 'D'; }
    else { xg = mel(-S, pf * S, k); xd = mel(S, (pf + 0.17) * S, k); pres = 'G'; }
    const eb = def.epauleBas - v.epaules;
    const EG = [N[0] + lat[0] * xg - up[0] * eb, N[1] + lat[1] * xg - up[1] * eb];
    const ED = [N[0] + lat[0] * xd - up[0] * eb, N[1] + lat[1] * xd - up[1] * eb];
    return { P, N, H, EG, ED, up, lat, pres, loin: pres === 'D' ? 'G' : 'D', profil: k };
  }

  class Perso {
    constructor(def, pose) {
      this.def = def; this.c = {}; this.clins = []; this.prises = { G: [], D: [] };
      this.phase = def.phase || 0;
      for (const k in DEFAUT) this.c[k] = new Canal(DEFAUT[k]);
      const p = Object.assign({}, pose), mains = {};
      for (const k of ['mainG', 'mainD']) if (p[k]) { mains[k] = p[k]; delete p[k]; }
      for (const k in p) { if (!(k in this.c)) throw new Error('Canal inconnu : ' + k); this.c[k].v0 = p[k]; }
      for (const k in mains) {
        const cote = k.slice(4), E = corps(def, this.cibles())['E' + cote];
        const r = ik2(E, mains[k], def.bras, def.avantBras, this.c['pli' + cote].v0);
        this.c['e' + cote].v0 = r.e; this.c['c' + cote].v0 = r.c;
      }
    }
    cibles() { const o = {}; for (const k in this.c) o[k] = this.c[k].cible(); return o; }
    valeurs(t) {
      const o = {}; for (const k in this.c) o[k] = this.c[k].val(t);
      const bal = this.def.balance || 0;
      if (bal) { o.x += bal * 1.5 * bruit(t * 0.9, this.phase); o.penche += bal * 0.4 * bruit(t * 0.75, this.phase + 3); }
      return o;
    }

    /* Aller à une pose. pose : valeurs de canaux, et/ou mainG / mainD = [x, y] (point visé, repère du monde).
       o.courbe, o.courbes {canal: courbe, bras: courbe}, o.chevauche (s). */
    bouger(t0, d, pose, o) {
      o = o || {};
      const courbe = o.courbe || C.pose, ch = o.chevauche === undefined ? 0.045 : o.chevauche, cs = o.courbes || {};
      const mains = {};
      for (const k in pose) {
        if (k === 'mainG' || k === 'mainD') { mains[k.slice(4)] = pose[k]; continue; }
        if (!(k in this.c)) throw new Error('Canal inconnu : ' + k);
        if (k === 'pliG' || k === 'pliD') { this.c[k].vers(t0, 0, pose[k], C.lin); continue; }
        this.c[k].vers(t0 + (ORDRE[k] || 0) * ch, d, pose[k], cs[k] || courbe);
      }
      for (const cote in mains) {
        const E = corps(this.def, this.cibles())['E' + cote];
        const r = ik2(E, mains[cote], this.def.bras, this.def.avantBras, this.c['pli' + cote].cible());
        const ce = this.c['e' + cote], cc = this.c['c' + cote];
        ce.vers(t0 + ORDRE.eG * ch, d, proche(r.e, ce.cible()), cs.bras || courbe);
        cc.vers(t0 + ORDRE.cG * ch, d * 1.06, proche(r.c, cc.cible()), cs.bras || courbe);
      }
      return this;
    }

    /* Tourner le regard : saccade des yeux, puis la tête, avec un léger dépassement. */
    regarder(t0, d, pose, o) {
      o = o || {};
      const c = this.c;
      const dF = pose.face !== undefined ? pose.face - c.face.cible() : 0, dL = pose.leve !== undefined ? pose.leve - c.leve.cible() : 0;
      const av = 0.09;
      c.regX.vers(t0 - av, 0.1, borne(dF * 1.3, -1, 1), C.sortie); c.regX.vers(t0 + 0.05, d * 0.9, 0, C.doux);
      c.regY.vers(t0 - av, 0.1, borne(-dL * 1.6, -1, 1), C.sortie); c.regY.vers(t0 + 0.05, d * 0.9, 0, C.doux);
      if (o.clin !== false && Math.abs(dF) > 0.8) this.cligner(t0 + d * 0.22);
      return this.bouger(t0, d, pose, { courbe: o.courbe || C.geste({ dep: 0.07, pm: 0.7 }), chevauche: 0.03, courbes: o.courbes });
    }

    /* Main accrochée à un point entre t0 et t1. cible : [x, y] ou fonction du temps. */
    tenir(cote, t0, t1, cible, fondu) {
      this.prises[cote].push({ t0, t1, f: typeof cible === 'function' ? cible : () => cible, fondu: fondu === undefined ? 0.12 : fondu });
      return this;
    }
    cligner(t) { this.clins.push(t); return this; }
    clin(t) {
      let m = 0;
      for (const b of this.clins) {
        const u = t - b; if (u < 0 || u > 0.24) continue;
        const k = u < 0.07 ? C.sortie(u / 0.07) : u < 0.1 ? 1 : 1 - C.doux((u - 0.1) / 0.14);
        if (k > m) m = k;
      }
      return m;
    }

    /* Marche (personnage debout) : n pas de la position courante jusqu'à x1, en d secondes.
       Les pieds se posent un à un, le bassin (un peu fléchi) monte au passage et descend à l'appui,
       les bras balancent. Compter 60 à 80 px et 0,25 s au moins par pas ; à appeler avant les autres
       mouvements de bras de la même période. */
    marcher(t0, d, x1, n) {
      const c = this.c, x0 = c.x.cible(), y0 = c.y.cible(), dir = x1 >= x0 ? 1 : -1, dp = d / n, S = Math.abs(x1 - x0) / n;
      const e = 0.2, allure = p => p < e ? p * p / (2 * e * (1 - e)) : p > 1 - e ? 1 - (1 - p) * (1 - p) / (2 * e * (1 - e)) : (p - e / 2) / (1 - e);   // vitesse constante, départ et arrêt en douceur
      const X = p => x0 + (x1 - x0) * allure(p);
      const ecart = { G: c.pGx.cible() - x0, D: c.pDx.cible() - x0 }, sol = c.pGy.cible(), yb = y0 + 7;
      const repos = { eG: c.eG.cible(), eD: c.eD.cible(), penche: c.penche.cible() };
      let cote = (dir > 0) === (ecart.G < ecart.D) ? 'G' : 'D';          // le pied arrière part le premier
      c.x.vers(t0, d, x1, allure); c.penche.vers(t0, dp, repos.penche + dir * 3, C.doux);
      for (let k = 0; k < n; k++) {
        const ta = t0 + k * dp, autre = cote === 'G' ? 'D' : 'G', fin = k >= n - 2;
        const pose = fin ? x1 + ecart[cote] : X((k + 1) / n) + dir * S * 0.6 + ecart[cote] * 0.25;
        c['p' + cote + 'x'].vers(ta, dp, pose, C.doux);
        c['p' + cote + 'y'].vers(ta, dp * 0.5, sol - 13, C.doux); c['p' + cote + 'y'].vers(ta + dp * 0.5, dp * 0.5, sol, C.doux);
        c.y.vers(ta, dp * 0.5, yb - 2.5, C.doux); c.y.vers(ta + dp * 0.5, dp * 0.5, k === n - 1 ? y0 : yb + 2, C.doux);
        c['e' + autre].vers(ta, dp, dir * 13, C.doux); c['e' + cote].vers(ta, dp, -dir * 10, C.doux);
        cote = autre;
      }
      c.eG.vers(t0 + d, 0.35, repos.eG, C.doux); c.eD.vers(t0 + d, 0.35, repos.eD, C.doux);
      c.penche.vers(t0 + d - dp, dp + 0.2, repos.penche, C.doux);
      return this;
    }

    _bras(v, c, cote, t, dy) {
      const def = this.def, E = [c['E' + cote][0], c['E' + cote][1] + dy];
      let e = v['e' + cote], f = v['c' + cote];
      for (const p of this.prises[cote]) {
        if (t < p.t0 || t > p.t1 + p.fondu) continue;
        const w = C.doux(avance(t, p.t0, p.fondu)) * (1 - C.doux(avance(t, p.t1, p.fondu)));
        if (w <= 0) continue;
        const r = ik2(E, p.f(t), def.bras, def.avantBras, v['pli' + cote]);
        e = mel(e, proche(r.e, e), w); f = mel(f, proche(r.c, f), w);
      }
      const ea = rad(e), fa = rad(e + f);
      const Cd = [E[0] + def.bras * Math.sin(ea), E[1] + def.bras * Math.cos(ea)];
      const Mn = [Cd[0] + def.avantBras * Math.sin(fa), Cd[1] + def.avantBras * Math.cos(fa)];
      return { E, C: Cd, M: Mn };
    }

    /* Squelette complet à l'instant t (points du monde), mouvements secondaires compris. */
    os(t) {
      const def = this.def, v = this.valeurs(t), c = corps(def, v);
      const c1 = corps(def, this.valeurs(t - 0.07)), c2 = corps(def, this.valeurs(t - 0.14));
      // respiration : le buste monte, les épaules un peu plus, la tête avec un retard
      const amp = def.ampleurSouffle === undefined ? 1 : def.ampleurSouffle;
      const b = Math.sin(2 * Math.PI * t / def.souffle + this.phase), b2 = Math.sin(2 * Math.PI * (t - 0.22) / def.souffle + this.phase);
      // traînée : la tête garde un peu de retard sur le cou
      const tx = borne((c.N[0] - c1.N[0]) * 0.32, -7, 7), ty = borne((c.N[1] - c1.N[1]) * 0.32, -6, 6);
      const N = [c.N[0], c.N[1] - 1.2 * b * amp];
      const H = [c.H[0] - tx, c.H[1] - ty - 1.7 * b2 * amp];
      const dyE = -1.6 * b * amp;
      const o = Object.assign({}, c, { v, N, H, souffle: b, clin: this.clin(t) });
      o.bG = this._bras(v, c, 'G', t, dyE); o.bD = this._bras(v, c, 'D', t, dyE);
      // retards pour le tissu et les cheveux
      o.retardTete = [borne(c1.H[0] - c.H[0], -9, 9), borne(c1.H[1] - c.H[1], -9, 9)];
      o.retardBassin = [borne((c2.P[0] - c.P[0]) * 0.7 + (c2.N[0] - c.N[0]) * 0.15, -14, 14), borne(c2.P[1] - c.P[1], -6, 6)];
      o.retardCou = [borne(c2.N[0] - c.N[0], -12, 12), borne(c2.N[1] - c.N[1], -8, 8)];
      if (def.debout) {
        // le genou plie vers l'avant du corps : à gauche de profil gauche, à droite de profil droit,
        // vers la caméra de face (la jambe paraît alors droite) — on passe de l'un à l'autre sans saut
        const hx = def.hanche, w = (1 + Math.sin(borne(v.tour, -1, 1) * Math.PI / 2)) / 2;
        const jambe = (Hn, pied) => {
          // jambe jamais tout à fait tendue : près de sa pleine longueur, le genou se déplie de moins en moins vite
          // (sans cela il saute d'un coup quand le pied arrière décolle, pendant la marche)
          const dx = pied[0] - Hn[0], dy = pied[1] - Hn[1], d = Math.hypot(dx, dy) || 1, L = def.cuisse + def.tibia;
          const ds = 0.04 * L, da = L - ds, de = d < da ? d : da + ds * (1 - Math.exp(-(d - da) / ds));
          const pe = [Hn[0] + dx / d * de, Hn[1] + dy / d * de];
          const a = ik2(Hn, pe, def.cuisse, def.tibia, -1), b = ik2(Hn, pe, def.cuisse, def.tibia, 1);
          const mx = (a.coude[0] + b.coude[0]) / 2, my = (a.coude[1] + b.coude[1]) / 2, k = 1 - 2 * w;
          return { H: Hn, G: [mx + (a.coude[0] - mx) * k, my + (a.coude[1] - my) * k], P: d <= L ? [pied[0], pied[1]] : [Hn[0] + dx / d * L, Hn[1] + dy / d * L] };
        };
        o.jG = jambe([c.P[0] - hx, c.P[1]], [v.pGx, v.pGy]); o.jD = jambe([c.P[0] + hx, c.P[1]], [v.pDx, v.pDy]);
      }
      return o;
    }
    /* Cercle de la tête, pour le module d'arrêt. */
    tete(t) { const s = this.os(t); return { nom: this.def.nom, x: s.H[0], y: s.H[1], r: this.def.r }; }
  }

  Object.assign(M, { ik2, corps, Perso });
})(typeof window !== 'undefined' ? window : globalThis);
