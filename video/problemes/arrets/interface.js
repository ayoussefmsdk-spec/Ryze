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
                  versEcran(camera, [x, y]) → [x, y],
                  idMonde   (identifiant à citer dans <use href="#…">
                             pour redessiner le monde : photo, bandes),
                  cadre {l, h}, monde {x0, y0, x1, y1} }

   image(a) → e                                  à chaque image du film
     a — ce que la scène donne :
       t          secondes depuis le gel (négatif avant, > totale après)
       visages    [{ nom, x, y, r }]   cercles des têtes (repère du monde)
       objet      { x, y, l, h,        rectangle englobant de l'objet en cause
                    contour: [[x, y]…],      son contour
                    caches: [[[x, y]…]…] }   ce qui le recouvre en partie
       etiquette  texte du problème
       numero     rang du problème (1 à 10)
       camera     { x, y, zoom }       cadrage de la scène à cet instant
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
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.ARRETS;
