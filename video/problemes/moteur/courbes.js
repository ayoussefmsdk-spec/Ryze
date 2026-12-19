/* =====================================================================
   Moteur — courbes d'animation et canaux.
   Tout est fonction pure du temps : allerA(t) donne toujours la même image.
   (Fichier lu par la page ET par Node.)
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR = R.MOTEUR || {};

  const borne = (x, a, b) => { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return x < a ? a : x > b ? b : x; };
  const mel = (a, b, p) => a + (b - a) * p;
  const avance = (t, t0, d) => d <= 0 ? (t >= t0 ? 1 : 0) : borne((t - t0) / d);
  const rad = a => a * Math.PI / 180;
  const deg = a => a * 180 / Math.PI;

  /* Courbe de Bézier cubique façon logiciel d'animation : (x1, y1, x2, y2). */
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const fx = u => ((ax * u + bx) * u + cx) * u, fy = u => ((ay * u + by) * u + cy) * u;
    const dfx = u => (3 * ax * u + 2 * bx) * u + cx;
    return p => {
      if (p <= 0) return 0; if (p >= 1) return 1;
      let u = p;
      for (let i = 0; i < 8; i++) { const e = fx(u) - p, d = dfx(u); if (Math.abs(e) < 1e-7 || Math.abs(d) < 1e-7) break; u -= e / d; }
      if (!(u >= 0 && u <= 1) || Math.abs(fx(u) - p) > 1e-4) {       // repli : dichotomie
        let a = 0, b = 1; u = p;
        for (let i = 0; i < 40; i++) { if (fx(u) < p) a = u; else b = u; u = (a + b) / 2; }
      }
      return fy(u);
    };
  }

  const C = {
    lin: p => p,
    doux: bezier(0.45, 0, 0.55, 1),                    // départ et arrivée symétriques
    tresDoux: p => p * p * p * (p * (p * 6 - 15) + 10),// caméra : accélération nulle aux deux bouts
    pose: bezier(0.32, 0, 0.12, 1),                    // geste : départ franc, longue arrivée
    lent: bezier(0.5, 0, 0.3, 1),                      // geste prudent
    arrivee: bezier(0.16, 1, 0.3, 1),                  // arrivée très amortie
    depart: bezier(0.55, 0, 1, 0.45),                  // démarrage progressif
    sortie: p => 1 - Math.pow(1 - p, 3),
    /* dépassement puis retour (s = ampleur) */
    depasse: s => { s = s === undefined ? 1.4 : s; return p => { const q = p - 1; return 1 + (s + 1) * q * q * q + s * q * q; }; },
    /* ressort amorti : arrive, dépasse, se pose */
    ressort: (amorti, tours) => {
      amorti = amorti || 6; tours = tours || 1.25;
      const w = 2 * Math.PI * tours;      // réponse d'un ressort amorti partant du repos : vitesse nulle au départ
      const f = p => 1 - Math.exp(-amorti * p) * (Math.cos(w * p) + amorti / w * Math.sin(w * p)), k = f(1);
      return p => p <= 0 ? 0 : p >= 1 ? 1 : f(p) / k;
    },
    /* geste complet : anticipation (recul), élan, dépassement, pose */
    geste: o => {
      o = o || {};
      const a = o.ant || 0, e = o.dep || 0, pa = a ? (o.pa || 0.2) : 0, pm = e ? (o.pm || 0.68) : 1;
      const s = C.doux, g = bezier(0.4, 0, 0.2, 1);
      return p => p <= 0 ? 0 : p >= 1 ? 1
        : p < pa ? -a * s(p / pa)
        : p < pm ? mel(-a, 1 + e, g((p - pa) / (pm - pa)))
        : mel(1 + e, 1, s((p - pm) / (1 - pm)));
    },
  };

  /* Bruit lisse et déterministe (−1…1), pour les micro-mouvements. */
  const bruit = (t, g) => { g = g || 0; return (Math.sin(t * 1.0 + g * 12.9898) + Math.sin(t * 1.618 + g * 78.233) * 0.6 + Math.sin(t * 2.71 + g * 37.719) * 0.35) / 1.95; };

  /* Canal : une valeur qui change par mouvements successifs.
     vers(t0, d, v, courbe) : à partir de t0, aller à v en d secondes.
     Un mouvement peut en interrompre un autre : il part de la valeur en cours. */
  class Canal {
    constructor(v) { this.v0 = v; this.s = []; }
    vers(t0, d, v, courbe) {
      const s = this.s;
      if (s.length && t0 < s[s.length - 1].t0 - 1e-9) throw new Error('Canal : mouvements à donner dans l\'ordre du temps');
      s.push({ t0, d, de: this.val(t0), a: v, c: courbe || C.doux });
      return this;
    }
    val(t) {
      const s = this.s; let i = s.length - 1;
      while (i >= 0 && s[i].t0 > t) i--;
      if (i < 0) return this.v0;
      const k = s[i];
      return mel(k.de, k.a, k.c(avance(t, k.t0, k.d)));
    }
    cible() { const s = this.s; return s.length ? s[s.length - 1].a : this.v0; }
  }

  /* angle le plus proche de `ref` parmi a + k·360 */
  const proche = (a, ref) => { while (a - ref > 180) a -= 360; while (a - ref < -180) a += 360; return a; };

  Object.assign(M, { borne, mel, avance, rad, deg, bezier, C, bruit, Canal, proche });
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.MOTEUR;
