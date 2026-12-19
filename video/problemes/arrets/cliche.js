/* =====================================================================
   Arrêt sur image — traitement « le cliché » (§ 2 du script).
   Au gel : un éclair blanc bref et un déclic. L'image figée devient une
   photographie en noir et blanc, bordée de blanc, légèrement inclinée.
   Un cercle rouge se trace autour de l'objet en cause ; le nom du
   problème s'écrit sous la photo. À la reprise, la photo part se ranger
   sur la pile des clichés (en bas à gauche), qui reste à l'écran.
   Interface : voir arrets/interface.js. Aucune connaissance des scènes.
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR || require('../moteur/courbes.js'), A = R.ARRETS || require('./interface.js');
  const { C, mel, avance, bezier } = M;

  const DUREE = 3.0;
  const POSE = { x: 880, y: 496, k: 0.64, angle: -2 };       // la photo posée : centre de l'image, échelle, inclinaison
  const PAPIER = { bord: 22, bas: 150 };                     // marges blanches, dans le repère de la photo
  const PILE = { x: 122, y: 962, k: 0.075 };                 // la pile des clichés rangés
  const carte = i => ({ x: PILE.x + ((i * 37) % 11 - 5) * 1.6, y: PILE.y - i * 2.5, angle: ((i * 53) % 9 - 4) * 1.5 });
  const vol = bezier(0.5, 0, 0.15, 1);

  A.enregistrer('cliche', {
    duree(r) { return { totale: DUREE, reprise: r.reprise, compte: 1.1 }; },

    preparer(calque, o) {
      this.o = o;
      const W = o.cadre.l, H = o.cadre.h, d = o.svg('defs', {}, calque);
      const f = o.svg('filter', { id: 'arret-cliche-nb', x: 0, y: 0, width: W, height: H, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, d);
      o.svg('feColorMatrix', { type: 'saturate', values: '0' }, f);
      o.svg('rect', { width: W, height: H }, o.svg('clipPath', { id: 'arret-cliche-image' }, d));
      this.nomClip = o.svg('rect', { x: 0, y: H, width: 0, height: PAPIER.bas }, o.svg('clipPath', { id: 'arret-cliche-nom' }, d));
      this.fond = o.svg('rect', { width: W, height: H, fill: '#0b0f12', visibility: 'hidden' }, calque);
      this.pile = o.svg('g', {}, calque);
      this.photo = o.svg('g', { visibility: 'hidden' }, calque);
      o.svg('rect', { x: -PAPIER.bord + 10, y: -PAPIER.bord + 14, width: W + 2 * PAPIER.bord, height: H + PAPIER.bord + PAPIER.bas, fill: '#000', opacity: 0.4 }, this.photo);
      o.svg('rect', { x: -PAPIER.bord, y: -PAPIER.bord, width: W + 2 * PAPIER.bord, height: H + PAPIER.bord + PAPIER.bas, fill: '#f4f1ea' }, this.photo);
      const vue = o.svg('g', { 'clip-path': 'url(#arret-cliche-image)', filter: 'url(#arret-cliche-nb)' }, this.photo);
      this.camera = o.svg('g', {}, vue);
      o.svg('use', { href: '#' + o.idMonde }, this.camera);                       // le monde, redessiné dans la photo
      this.carton = o.svg('rect', { width: W, height: H, fill: '#7f7f7f', opacity: 0 }, this.photo);
      this.cercle = o.svg('ellipse', { fill: 'none', stroke: '#df3632', 'stroke-width': 10, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, this.photo);
      this.nom = o.svg('text', { x: W / 2, y: H + 98, 'text-anchor': 'middle', 'font-size': 64, 'font-style': 'italic', fill: '#24316c', 'clip-path': 'url(#arret-cliche-nom)' }, this.photo);
      this.eclair = o.svg('rect', { width: W, height: H, fill: '#fff', visibility: 'hidden' }, calque);
    },

    image(a) {
      const o = A.neutre(), t = a.t, r = a.reglages, ou = this.o, W = ou.cadre.l, H = ou.cadre.h, rep = DUREE - r.reprise;
      /* la pile : les clichés des problèmes précédents, puis celui-ci une fois rangé */
      const nb = t >= DUREE ? a.numero : a.numero - 1; let s = '';
      for (let i = 0; i < nb; i++) {
        const c = carte(i);
        s += `<g transform="translate(${c.x} ${c.y}) rotate(${c.angle}) scale(${PILE.k}) translate(${-W / 2} ${-H / 2})"><rect x="${-PAPIER.bord}" y="${-PAPIER.bord}" width="${W + 2 * PAPIER.bord}" height="${H + PAPIER.bord + PAPIER.bas}" fill="#f4f1ea"/><rect width="${W}" height="${H}" fill="#7f7f7f"/></g>`;
      }
      this.pile.innerHTML = s;
      const dedans = t >= 0 && t < DUREE;
      for (const e of [this.fond, this.photo, this.eclair]) e.setAttribute('visibility', dedans ? 'visible' : 'hidden');
      if (!dedans) { if (t >= DUREE) o.etiquette = Object.assign({ opacite: 1 }, a.rangement); return o; }

      const pose = C.arrivee(avance(t, 0.06, 0.5)), q = vol(avance(t, rep, r.reprise)), but = carte(a.numero - 1);
      this.eclair.setAttribute('opacity', (0.92 * avance(t, 0, 0.03) * (1 - C.sortie(avance(t, 0.04, 0.24)))).toFixed(3));
      this.fond.setAttribute('opacity', (pose * (1 - q)).toFixed(3));
      /* la photo : plein cadre au gel, puis posée, puis rangée */
      const k = mel(mel(1, POSE.k, pose), PILE.k, q), ang = mel(mel(0, POSE.angle, pose), but.angle, q);
      const x = mel(mel(W / 2, POSE.x, pose), but.x, q), y = mel(mel(H / 2, POSE.y, pose), but.y, q) - 50 * Math.sin(Math.PI * q);
      this.photo.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${ang.toFixed(3)}) scale(${k.toFixed(4)}) translate(${-W / 2} ${-H / 2})`);
      const cam = a.camera;
      this.camera.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${cam.zoom}) translate(${-cam.x} ${-cam.y})`);
      this.carton.setAttribute('opacity', q.toFixed(3));                          // rangée, elle n'est plus qu'un carton gris
      /* le cercle rouge autour de l'objet, tracé à la main */
      const c = ou.versEcran(cam, [a.objet.x + a.objet.l / 2, a.objet.y + a.objet.h / 2]);
      this.cercle.setAttribute('cx', c[0].toFixed(1)); this.cercle.setAttribute('cy', c[1].toFixed(1));
      this.cercle.setAttribute('rx', (a.objet.l / 2 * cam.zoom + 46).toFixed(1)); this.cercle.setAttribute('ry', (a.objet.h / 2 * cam.zoom + 40).toFixed(1));
      this.cercle.setAttribute('transform', `rotate(-5 ${c[0].toFixed(1)} ${c[1].toFixed(1)})`);
      this.cercle.setAttribute('stroke-dashoffset', (1 - C.doux(avance(t, 0.72, 0.45))).toFixed(4));
      this.cercle.setAttribute('opacity', (1 - q).toFixed(3)); this.nom.setAttribute('opacity', (1 - q).toFixed(3));
      /* le nom du problème s'écrit sous la photo */
      if (this.nom.textContent !== a.etiquette) this.nom.textContent = a.etiquette;
      const l = this.nom.getComputedTextLength() + 30;
      this.nomClip.setAttribute('x', (W / 2 - l / 2).toFixed(1)); this.nomClip.setAttribute('width', (l * avance(t, 1.0, 0.6)).toFixed(1));

      o.sousTitre = 1 - avance(t, 0, 0.2);
      if (q > 0) o.etiquette = Object.assign({}, a.rangement, { opacite: q });   // l'étiquette apparaît à sa place pendant que la photo se range
      return o;
    },

    son(r) {
      const rep = DUREE - r.reprise;
      return {
        bruits: [{ t: 0, type: 'declic', niveau: 0.5 }, { t: 0.02, type: 'grave', niveau: r.son.grave * 0.5 }],
        musique(t) {
          const k = C.doux(avance(t, 0, 0.16)) * (1 - C.doux(avance(t, rep - 0.05, r.reprise + 0.15)));
          return { gain: mel(1, r.son.musiqueGain, k), coupure: 18000 * Math.pow(r.son.musiqueCoupure / 18000, k) };
        },
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
