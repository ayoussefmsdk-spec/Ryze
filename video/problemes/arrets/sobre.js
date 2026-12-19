/* =====================================================================
   Arrêt sur image — traitement « sobre » (§ 2 du script, le tableau tel quel).
   Gel → gris (l'objet garde sa couleur) → rapprochement vers les visages
   et l'objet → l'étiquette se pose, le compteur saute → tenue avec une
   dérive très lente → reprise : la couleur revient, la caméra recule,
   l'étiquette va se ranger en haut à gauche.
   Interface : voir arrets/interface.js. Aucune connaissance des scènes.
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR || require('../moteur/courbes.js'), A = R.ARRETS || require('./interface.js');
  const { C, mel, borne, avance, bezier } = M;

  /* Instants de chaque étape, en secondes depuis le gel. */
  function etapes(r) {
    const gris = r.gel, rap = gris + r.gris, nom = rap + r.rapprochement, tenue = nom + r.nom, reprise = tenue + r.tenue;
    return { gris, rap, nom, tenue, reprise, fin: reprise + r.reprise };
  }
  const vol = bezier(0.5, 0, 0.15, 1);

  /* Rectangle qui contient les visages et l'objet (repère du monde). */
  function sujet(a) {
    let x0 = a.objet.x, y0 = a.objet.y, x1 = a.objet.x + a.objet.l, y1 = a.objet.y + a.objet.h;
    for (const v of a.visages) { x0 = Math.min(x0, v.x - v.r * 1.3); x1 = Math.max(x1, v.x + v.r * 1.3); y0 = Math.min(y0, v.y - v.r * 1.25); y1 = Math.max(y1, v.y + v.r * 1.25); }
    return { x: x0, y: y0, l: x1 - x0, h: y1 - y0 };
  }

  const sobre = {
    nom: 'sobre',

    duree(r) { const e = etapes(r); return { totale: e.fin, reprise: r.reprise, compte: e.nom + r.compteApres }; },

    preparer(calque, outils) {
      this.outils = outils;
      const d = outils.svg('defs', {}, calque);
      this.degrade = outils.svg('radialGradient', { id: 'arret-sobre-halo', gradientUnits: 'userSpaceOnUse' }, d);
      outils.svg('stop', { offset: '0.55', 'stop-color': '#000', 'stop-opacity': '0' }, this.degrade);
      outils.svg('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': '1' }, this.degrade);
      this.voile = outils.svg('rect', { x: 0, y: 0, width: outils.cadre.l, height: outils.cadre.h, fill: 'url(#arret-sobre-halo)', opacity: 0, visibility: 'hidden' }, calque);
    },

    image(a) {
      const r = a.reglages, e = etapes(r), t = a.t, o = A.neutre(), ou = this.outils;
      if (t < 0) { if (this.voile) this.voile.setAttribute('visibility', 'hidden'); return o; }
      if (t >= e.fin) { if (this.voile) this.voile.setAttribute('visibility', 'hidden'); o.etiquette = Object.assign({ opacite: 1 }, a.rangement); return o; }

      const retour = C.doux(avance(t, e.reprise, r.reprise));          // 0 → 1 pendant la reprise
      const gris = C.doux(avance(t, e.gris, r.gris)) * (1 - retour);
      o.saturation = mel(1, r.saturation, gris);
      o.lumiere = mel(1, r.lumiere, gris);
      o.objet = gris;                                                  // l'objet sort du gris (et de l'ombre) en même temps
      o.sousTitre = 1 - avance(t, 0, 0.2);

      /* Cadrage : visages et objet dans la zone libre de l'écran (sous le compteur, au-dessus de l'étiquette). */
      const k0 = r.etiquette.corps / a.rangement.corps, W = ou.cadre.l, H = ou.cadre.h;
      const libre = { x: 70, y: 140, l: W - 140, h: r.etiquette.y - a.rangement.hauteur * k0 / 2 - 30 - 140 };
      const s = sujet(a);
      const zoom = Math.min(a.camera.zoom * r.zoom, libre.l / s.l, libre.h / s.h);
      const m = ou.monde, dx = W / 2 / zoom, dy = H / 2 / zoom;
      const cible = {
        x: borne(s.x + s.l / 2 + (W / 2 - (libre.x + libre.l / 2)) / zoom, m.x0 + dx, m.x1 - dx),
        y: borne(s.y + s.h / 2 + (H / 2 - (libre.y + libre.h / 2)) / zoom, m.y0 + dy, m.y1 - dy),
        zoom: zoom * (1 + r.derive * Math.max(0, t - e.rap)),
      };
      const k = C.arrivee(avance(t, e.rap, r.rapprochement)) * (1 - retour);
      o.camera = { x: mel(a.camera.x, cible.x, k), y: mel(a.camera.y, cible.y, k), zoom: a.camera.zoom * Math.pow(cible.zoom / a.camera.zoom, k) };

      /* Voile doux : assombrit un peu ce qui est loin des visages et de l'objet. */
      if (this.voile) {
        const c = ou.versEcran(o.camera, [s.x + s.l / 2, s.y + s.h / 2]), rx = s.l * o.camera.zoom * 0.78, ry = Math.max(s.h * o.camera.zoom * 1.25, 330);
        this.degrade.setAttribute('cx', 0); this.degrade.setAttribute('cy', 0); this.degrade.setAttribute('r', 1);
        this.degrade.setAttribute('gradientTransform', `translate(${c[0].toFixed(1)} ${c[1].toFixed(1)}) scale(${rx.toFixed(1)} ${ry.toFixed(1)})`);
        this.voile.setAttribute('opacity', (r.halo * gris).toFixed(3));
        this.voile.setAttribute('visibility', gris > 0 ? 'visible' : 'hidden');
      }

      /* Étiquette : se pose au centre, en grand ; à la reprise, va se ranger en haut à gauche. */
      if (t >= e.nom) {
        const p = avance(t, e.nom, r.nom), q = vol(avance(t, e.reprise, r.reprise));
        const pose = C.arrivee(p), ech = mel(k0 * mel(1.12, 1, pose), a.rangement.echelle, q);
        const L = a.rangement.largeur, h = a.rangement.hauteur;
        const cx = mel(W / 2, a.rangement.x + L / 2, q), cy = mel(r.etiquette.y + mel(-10, 0, pose), a.rangement.y + h / 2, q) - 26 * Math.sin(Math.PI * q);
        o.etiquette = { x: cx - L * ech / 2, y: cy - h * ech / 2, echelle: ech, opacite: borne(p / 0.4), croix: C.depasse(2.2)(avance(t, e.nom + 0.05, 0.3)) };
      }
      return o;
    },

    /* Son : un coup grave et bref au gel ; la nappe s'étouffe pendant la tenue et revient à la reprise. */
    son(r) {
      const e = etapes(r);
      return {
        bruits: [{ t: 0, type: 'grave', niveau: r.son.grave }],
        musique(t) {
          const k = C.doux(avance(t, 0, 0.16)) * (1 - C.doux(avance(t, e.reprise - 0.05, r.reprise + 0.15)));
          return { gain: mel(1, r.son.musiqueGain, k), coupure: 18000 * Math.pow(r.son.musiqueCoupure / 18000, k) };
        },
      };
    },
  };

  A.enregistrer('sobre', sobre);
})(typeof window !== 'undefined' ? window : globalThis);
