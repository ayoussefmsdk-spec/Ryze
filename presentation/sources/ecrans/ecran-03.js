/* =====================================================================================================
   ÉCRAN 3 du conducteur (version 2) — « Une maladie lourde pour l'enfant » : l'enfant au centre
   -----------------------------------------------------------------------------------------------------
   Idée : l'enfant des vidéos, debout au milieu du couloir, dans la lumière, calme, face à la salle.
   Autour de lui, quatre notes s'inscrivent sur le mur, une par appui, chacune avec un petit croquis à
   la craie. Il ne change pas : c'est ce qui pèse sur lui qui apparaît, pas un enfant malheureux.

   OÙ COLLER
   1. Pas de CSS à ajouter.
   2. La fonction ecranLourde() : avec les autres fonctions de dessin, avant « entre deux écrans ».
      (La renommer ecran3 si les fonctions suivent la numérotation du conducteur.)
   3. L'entrée de la liste ECRANS, en troisième position (après « Les MICI de l'enfant ») :
        { max: 4, dessin: ecranLourde, sous: { 0: '', 3: 'Le corps, le moral, <b>l’école</b>.' } },
      NOMBRE D'APPUIS : 4.
        arrivée : le titre, l'enfant
        appui 1 : « Le corps : douleurs, retard de croissance » (une toise)
        appui 2 : « Le moral : le poids psychologique » (un nuage)
        appui 3 : « L'école : les absences » (un cartable)
        appui 4 : « Un traitement contraignant » (une poche de perfusion)
   4. Facultatif, pour le couloir après cet écran : entreDessin (en bas de ce fichier), à ajouter à la liste ENTRE.

   DÉPENDANCES (toutes déjà dans le prototype, rien d'autre)
   Outils : centre, titreMur, halo, T, trace, n, I, adam. Constantes : CRAIE, MOT, OR.
   Classes du moteur : ap, pop, trace. Pas de fonction « pas », pas d'identifiant, pas de minuterie :
   tout passe par data-s, donc l'écran peut se placer à n'importe quel rang.
   ===================================================================================================== */

/* ------------------------------------------------------------------ écran : l'enfant au centre, ce qui pèse sur lui */
function ecranLourde() {
  const X = 960, PIED = 900, K = 1.3;                           // l'enfant : au milieu, un peu plus grand que dans les autres écrans
  let s = centre() + titreMur(80, 100, 'Une maladie lourde pour l’enfant', 914);
  s += halo(X, 610, 560, .2) + `<ellipse cx="${X}" cy="${PIED + 4}" rx="150" ry="16" fill="#05090b" opacity=".5"/>`;
  s += `<g transform="translate(${X} ${PIED}) scale(${K}) translate(${-X} ${-PIED})">${adam(X, 0, [5, -2], { pied: PIED, dc: -1.2, sourire: 6 })}</g>`;
  // une note : son croquis du côté de l'enfant, le mot en couleur, la précision en blanc
  const note = (etape, gauche, y, mot, lignes, croquis, grand) => {
    const xt = gauche ? 728 : 1206, cx = gauche ? 800 : 1120, a = gauche ? 'end' : undefined;
    let t = T(xt, y, 56, mot, { a, c: 'ap', s: etape, d: .1, f: MOT });
    lignes.forEach((l, i) => { t += T(xt, y + (grand ? 66 : 58) + i * 52, grand ? 56 : 44, l, { a, c: 'ap', s: etape, d: n(.25 + i * .12) }); });
    return t + croquis(cx, y - 18, (d, plus) => Object.assign({ s: etape, d, t: .5, f: CRAIE, w: 5.5 }, plus));
  };
  // 1 : le corps (une toise)
  s += note(1, true, 286, `Le corps${I}:`, ['douleurs,', 'retard de croissance'], (cx, cy, o) =>
    trace(`M${cx - 15} ${cy - 46}h30v92h-30z`, o(.3)) + trace(`M${cx - 15} ${cy - 24}h13M${cx - 15} ${cy}h18M${cx - 15} ${cy + 24}h13`, o(.65, { t: .3, w: 4.5 })) + trace(`M${cx + 34} ${cy - 2}h18`, o(.9, { t: .2, f: OR, w: 6 })));
  // 2 : le moral (un nuage)
  s += note(2, false, 286, `Le moral${I}:`, ['le poids psychologique'], (cx, cy, o) =>
    trace(`M${cx - 30} ${cy + 22}a20 20 0 0 1 -2 -40a26 26 0 0 1 48 -8a21 21 0 0 1 20 48z`, o(.3, { t: .7 })));
  // 3 : l'école (un cartable)
  s += note(3, true, 742, `L’école${I}:`, ['les absences'], (cx, cy, o) =>
    trace(`M${cx - 32} ${cy - 22}h64v52q0 10 -10 10h-44q-10 0 -10 -10zM${cx - 13} ${cy - 22}v-10q13 -12 26 0v10`, o(.3, { t: .6 })) + trace(`M${cx - 32} ${cy}h64M${cx} ${cy}v13`, o(.7, { t: .3, f: OR, w: 5 })));
  // 4 : le traitement (une poche de perfusion)
  s += note(4, false, 742, 'Un traitement', ['contraignant'], (cx, cy, o) =>
    trace(`M${cx - 28} ${cy - 44}h56v56q0 14 -14 14h-28q-14 0 -14 -14zM${cx} ${cy - 44}v-12M${cx - 28} ${cy - 16}h56M${cx} ${cy + 26}v20`, o(.3, { t: .6 })) +
    `<circle class="ap pop" data-s="4" style="--d:.85s" cx="${cx}" cy="${cy + 58}" r="6.5" fill="${OR}"/>`, true);
  return s;
}

/* Facultatif : ce qu'on croise dans le couloir après cet écran (une entrée de plus pour la liste ENTRE).
   Un dessin d'enfant encadré au mur : un soleil, une maison. Dépend de : halo. */
const entreDessin = () => `<rect x="150" y="300" width="260" height="210" fill="#2d2317"/><rect x="164" y="314" width="232" height="182" fill="#f1ead8"/><circle cx="346" cy="362" r="22" fill="#fb9a32"/>` +
  `<path d="M346 326v-8M376 340l6 -6M384 366h8M316 340l-6 -6" stroke="#fb9a32" stroke-width="5" stroke-linecap="round"/><path d="M198 470v-62l42 -34l42 34v62zM228 470v-34h24v34" fill="none" stroke="#24316c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` +
  `<path d="M176 478q110 -10 208 0" fill="none" stroke="#1f8a80" stroke-width="5" stroke-linecap="round"/>` + halo(280, 400, 330, .09);
