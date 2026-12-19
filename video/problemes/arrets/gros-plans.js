/* =====================================================================
   Arrêt sur image — traitement « les gros plans » (§ 2 du script).
   Au gel, l'image devient grise et deux bandes glissent en travers :
   en haut, le regard de chaque personnage en gros plan ; en bas, l'objet
   en cause, en couleur. L'étiquette se pose en travers, entre les deux.
   À la reprise, les bandes repartent et l'étiquette va se ranger.
   Sans visage (scène 8 bis), il ne reste que la bande de l'objet.
   Interface : voir arrets/interface.js. Aucune connaissance des scènes.
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR || require('../moteur/courbes.js'), A = R.ARRETS || require('./interface.js');
  const { C, mel, borne, avance, bezier } = M;

  const DUREE = 3.0;
  const B = { x: 130, l: 1530, haut: 200, bas: 520, h: 220, biais: 34, joint: 8, lisere: 7 };   // les deux bandes, repère de l'écran
  const ETIQUETTE = { y: 470, angle: -2.5, grandeur: 0.9 };
  const vol = bezier(0.5, 0, 0.15, 1), f = x => x.toFixed(2);
  const biseau = (x0, x1, y, h, e) => `${f(x0 + B.biais - e)} ${y - e} ${f(x1 + B.biais + e)} ${y - e} ${f(x1 - B.biais + e)} ${y + h + e} ${f(x0 - B.biais - e)} ${y + h + e}`;

  A.enregistrer('gros-plans', {
    duree(r) { return { totale: DUREE, reprise: r.reprise, compte: 1.0 }; },

    preparer(calque, o) { this.calque = calque; this.o = o; },

    image(a) {
      const o = A.neutre(), t = a.t, r = a.reglages, W = this.o.cadre.l, H = this.o.cadre.h, rep = DUREE - r.reprise;
      if (t < 0 || t >= DUREE) { this.calque.innerHTML = ''; if (t >= DUREE) o.etiquette = Object.assign({ opacite: 1 }, a.rangement); return o; }
      const retour = C.doux(avance(t, rep, r.reprise)), gris = C.doux(avance(t, r.gel, r.gris)) * (1 - retour);
      o.saturation = mel(1, r.saturation, gris); o.lumiere = mel(1, r.lumiere * 0.92, gris); o.sousTitre = 1 - avance(t, 0, 0.2);

      /* une case = le monde redessiné, recadré sur un point, dans un biseau */
      let s = `<defs><filter id="arret-gp-gris" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="${r.saturation}"/></filter></defs>`;
      const cas = (id, x0, x1, y, cx, cy, zoom, couleur) =>
        `<clipPath id="${id}"><polygon points="${biseau(x0, x1, y, B.h, 0)}"/></clipPath><g clip-path="url(#${id})">` +
        `<g ${couleur ? 'style="--ombre:0"' : 'filter="url(#arret-gp-gris)"'}><g transform="translate(${f((x0 + x1) / 2)} ${y + B.h / 2}) scale(${zoom.toFixed(4)}) translate(${f(-cx)} ${f(-cy)})"><use href="#${this.o.idMonde}"/></g></g></g>`;
      const bande = (y, glisse, cases) => `<g transform="translate(${f(glisse)} 0)"><polygon points="${biseau(B.x, B.x + B.l, y, B.h, B.lisere)}" fill="#f4f1ea"/>${cases}</g>`;

      /* les regards : une case par visage, de gauche à droite ; la bande vient de la gauche */
      const nv = a.visages.length, g1 = C.arrivee(avance(t, 0.3, 0.45)) * (1 - retour), g2 = C.arrivee(avance(t, 0.42, 0.45)) * (1 - retour);
      if (nv) {
        const pas = (B.l + B.joint) / nv; let c = '';
        a.visages.forEach((v, i) => { c += cas('arret-gp-v' + i, B.x + i * pas, B.x + (i + 1) * pas - B.joint, B.haut, v.x, v.y - 0.06 * v.r, B.h / (1.5 * v.r), false); });
        s += bande(B.haut, -(1 - g1) * (W + 120), c);
      }
      /* l'objet en cause, en couleur et sorti de l'ombre ; la bande vient de la droite */
      /* jamais plus petit que dans la scène : d'un objet plus haut que la bande (registre, mur de points) on montre une tranche, sans sortir du décor */
      const ob = a.objet, zo = Math.max(1, Math.min(B.l * 0.6 / ob.l, B.h * 0.92 / ob.h, 3.6));
      const ox = borne(ob.x + ob.l / 2, (B.l / 2 + 60) / zo, W - (B.l / 2 + 60) / zo), oy = borne(ob.y + ob.h / 2, B.h / 2 / zo, H - B.h / 2 / zo);
      s += bande(nv ? B.bas : (B.haut + B.bas) / 2, (1 - g2) * (W + 120), cas('arret-gp-objet', B.x, B.x + B.l, nv ? B.bas : (B.haut + B.bas) / 2, ox, oy, zo, true));
      this.calque.innerHTML = s;

      /* l'étiquette : en travers, entre les deux bandes ; puis elle va se ranger */
      if (t >= 0.85) {
        const k0 = r.etiquette.corps / a.rangement.corps * ETIQUETTE.grandeur, p = C.arrivee(avance(t, 0.85, r.nom)), q = vol(avance(t, rep, r.reprise));
        const ech = mel(k0 * mel(1.12, 1, p), a.rangement.echelle, q), L = a.rangement.largeur, h = a.rangement.hauteur;
        const cx = mel(W / 2, a.rangement.x + L / 2, q), cy = mel(nv ? ETIQUETTE.y : B.haut - 60, a.rangement.y + h / 2, q) - 20 * Math.sin(Math.PI * q);
        o.etiquette = { x: cx - L * ech / 2, y: cy - h * ech / 2, echelle: ech, angle: ETIQUETTE.angle * (1 - q), opacite: borne(avance(t, 0.85, r.nom) / 0.4), croix: C.depasse(2.2)(avance(t, 0.9, 0.3)) };
      }
      return o;
    },

    son(r) {
      const rep = DUREE - r.reprise;
      return {
        bruits: [{ t: 0, type: 'grave', niveau: r.son.grave }],
        musique(t) {
          const k = C.doux(avance(t, 0, 0.16)) * (1 - C.doux(avance(t, rep - 0.05, r.reprise + 0.15)));
          return { gain: mel(1, r.son.musiqueGain, k), coupure: 18000 * Math.pow(r.son.musiqueCoupure / 18000, k) };
        },
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
