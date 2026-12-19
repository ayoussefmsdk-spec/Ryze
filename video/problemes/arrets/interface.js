/* =====================================================================
   ARRÊT SUR IMAGE — INTERFACE DES TRAITEMENTS
   =====================================================================
   Un traitement (sobre.js, cliche.js, gros-plans.js) est un fichier de
   ce dossier, cité dans index.html, qui s'enregistre ainsi :

       ARRETS.enregistrer('sobre', { duree, preparer, image, son });

   Les scènes ne connaissent pas les traitements : elles donnent, à chaque
   image, les visages et l'objet en cause ; la régie (film.js) fige leur
   horloge, interroge le traitement choisi dans CONFIG.traitement et
   applique sa réponse. Changer de traitement = changer ce seul mot.

   ---------------------------------------------------------------------
   duree(reglages) → { totale, reprise, compte }
       totale  : secondes, du gel à la fin de la reprise
       reprise : secondes finales pendant lesquelles l'action redémarre
       compte  : seconde (depuis le gel) où le compteur passe à N
       reglages = CONFIG.arret

   preparer(calque, outils)                      une fois, au chargement
       calque : <g> SVG réservé au traitement, repère de l'écran, placé
                au-dessus du monde et sous les affichages permanents
       outils : { svg(nom, attributs, parent) → élément,
                  (ARRETS.cadrer(a, outils) → { x, y, zoom, sujet } : le
                   cadrage rapproché sur les visages et l'objet)
                  versEcran(camera, [x, y]) → [x, y],
                  idMonde   (identifiant à citer dans <use href="#…">
                             pour redessiner le monde : photo, bandes),
                  cadre {l, h}, monde {x0, y0, x1, y1} }

   image(a) → e                                  à chaque image du film
     a — ce que la scène donne :
       t          secondes depuis le gel (négatif avant, > totale après)
       visages    [{ nom, x, y, r }]   cercles des têtes (repère du monde)
       objet      { x, y, l, h,        rectangle englobant de l'objet en cause
                    contour: [[x, y]…],      son contour (ou une liste de contours)
                    caches: [[[x, y]…]…] }   ce qui le recouvre en partie
       etiquette  texte du problème
       numero     rang du problème (1 à 10)
       camera     { x, y, zoom }       cadrage de la scène à cet instant
       garder     { x, y, l, h } ou rien : zone du monde qui doit rester dans le cadre
                                       de l'arrêt (donnée par la scène ; ARRETS.cadrer en tient compte)
       rangement  { x, y, echelle, largeur, hauteur, corps }
                                       place de repos de l'étiquette (écran)
       reglages   CONFIG.arret
     e — ce que le traitement rend (tout est facultatif) :
       camera     { x, y, zoom, angle }  cadrage à utiliser à la place
       saturation 1 → 0                  couleur du monde (1 = intacte)
       lumiere    1 → 0                  lumière du monde (1 = intacte)
       objet      0 → 1                  l'objet en cause reste en couleur
                                         (copie nette, par-dessus le gris)
       sousTitre  1 → 0                  opacité du sous-titre
       etiquette  null                   pas encore d'étiquette
                  { x, y, echelle, opacite, croix, angle }   étiquette en vol
                                         (coin haut gauche, repère écran ;
                                         angle en degrés autour de son centre) ;
                                         rendre `a.rangement` une fois rangée
     Le traitement dessine ce qu'il veut de plus dans son calque (éclair,
     cadre de photo, bandes…). Hors de [0, totale] il le laisse vide, sauf
     un élément permanent qui lui est propre et qu'il déduit de `numero`
     (la pile des clichés déjà rangés). Pour redessiner le monde sans la
     pénombre du décor : style="--ombre:0" sur le groupe qui porte le <use>.

   son(reglages) → { bruits: [{ t, type, niveau }],  type : 'grave' (ou 'declic'…)
                     musique(t) → { gain, coupure } }  nappe : niveau et
                     fréquence de coupure (Hz) du filtre qui l'étouffe
       t = secondes depuis le gel. Lu par son.js (Node).
   ===================================================================== */
(function (R) {
  'use strict';
  const A = R.ARRETS = R.ARRETS || { traitements: {} };
  A.enregistrer = (nom, traitement) => {
    for (const k of ['duree', 'preparer', 'image', 'son']) if (typeof traitement[k] !== 'function') throw new Error(`Traitement « ${nom} » : il manque ${k}()`);
    A.traitements[nom] = traitement;
  };
  A.neutre = () => ({ camera: null, saturation: 1, lumiere: 1, objet: 0, sousTitre: 1, etiquette: null });

  /* Outil commun : le cadrage rapproché d'un arrêt. Visages et objet tiennent dans la zone libre de l'écran
     (sous le compteur, au-dessus de l'étiquette posée), au zoom demandé par les réglages ou moins. */
  A.cadrer = (a, outils) => {
    const r = a.reglages, W = outils.cadre.l, H = outils.cadre.h, ob = a.objet;
    let x0 = ob.x, y0 = ob.y, x1 = ob.x + ob.l, y1 = ob.y + ob.h;
    for (const v of a.visages) { x0 = Math.min(x0, v.x - v.r * 1.3); x1 = Math.max(x1, v.x + v.r * 1.3); y0 = Math.min(y0, v.y - v.r * 1.25); y1 = Math.max(y1, v.y + v.r * 1.25); }
    const sujet = { x: x0, y: y0, l: x1 - x0, h: y1 - y0 }, k0 = r.etiquette.corps / a.rangement.corps;
    const libre = { x: 70, y: 140, l: W - 140, h: r.etiquette.y - a.rangement.hauteur * k0 / 2 - 30 - 140 };
    const g = a.garder, m = outils.monde, borne = (v, a0, b0) => Math.min(b0, Math.max(a0, v));
    let zoom = Math.min(a.camera.zoom * r.zoom, libre.l / sujet.l, libre.h / sujet.h);
    if (g) zoom = Math.min(zoom, W * 0.97 / g.l, H * 0.97 / g.h);                 // la zone à garder tient dans l'écran
    const dx = W / 2 / zoom, dy = H / 2 / zoom;
    let x = borne(sujet.x + sujet.l / 2 + (W / 2 - (libre.x + libre.l / 2)) / zoom, m.x0 + dx, m.x1 - dx);
    let y = borne(sujet.y + sujet.h / 2 + (H / 2 - (libre.y + libre.h / 2)) / zoom, m.y0 + dy, m.y1 - dy);
    const bas = (ob.y + ob.h - y) * zoom + H / 2, limite = libre.y + libre.h;     // l'objet ne descend pas sous la zone libre : l'étiquette s'y pose
    if (bas > limite) y = borne(y + (bas - limite) / zoom, m.y0 + dy, m.y1 - dy);
    if (g) { x = g.l > 2 * dx ? g.x + g.l / 2 : borne(x, g.x + g.l - dx, g.x + dx); y = g.h > 2 * dy ? g.y + g.h / 2 : borne(y, g.y + g.h - dy, g.y + dy); }
    return { sujet, zoom, x, y };
  };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.ARRETS;
