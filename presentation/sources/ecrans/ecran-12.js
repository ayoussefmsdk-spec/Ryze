/* ====================================================================== ÉCRAN 12 — « Limites et suite »
   À gauche, dans l'ombre du couloir : les limites, écrites sur le mur. À droite, la grande porte du fond,
   entrouverte sur la lumière : elle s'ouvre sur « La suite », écrite dans le jour (encre sombre sur fond clair).

   OÙ COLLER
   1. Les fonctions battant12(), ecran12() et pas12() ci-dessous : avec les autres fonctions d'écran,
      avant le bloc « entre deux écrans ».
   2. L'entrée dans la liste ECRANS, à la 12e place (avant la conclusion) :
        { max: 5, dessin: ecran12, pas: pas12, sous: { 0: '', 5: 'La suite\u00a0: <b>mesurer</b>, après six à douze mois d’usage.' } },
   3. Aucune règle CSS à ajouter : la porte reprend les règles .battant et .jour des portes de « Trois causes, trois réponses »,
      la plaque reprend .plaque de l'écran de titre.

   APPUIS : 5 (max: 5)
     0  à l'arrivée : « Les limites », la porte fermée (un rai de lumière entre les battants), la plaque éteinte
     1  « Un seul poste »
     2  « Ni messagerie, ni rappel envoyé aux familles »
     3  « Pas encore utilisé en routine »
     4  l'infirmière pousse la porte : la plaque « La suite » s'éclaire,
        « Mesurer après 6 à 12 mois : contrôles réalisés, sécurité » (le mot « Mesurer » en très grand)
     5  les quatre autres, en cascade : « Plusieurs postes », « Scores PCDAI et PUCAI », « Transition vers l'adulte »,
        « D'autres services » ; sous-titre du conducteur

   DÉPEND DE (tout existe dans le prototype, rien n'est modifié)
     outils     : centre, titreMur, T, trace, tremble, halo, infirmiere, chaise, $
     constantes : I, CRAIE, ROUGE, PLAQUE
     dégradés   : g-seuil, g-vitre, g-sol (et g-halo, g-centre par halo() et centre())
     classes    : .ap .glisse .trace .plaque .battant .battant.droite .jour .bras.leve
   pas12() ne lit aucun numéro d'écran : il retrouve l'infirmière par son identifiant « p-inf12 ».
   ====================================================================== */
function battant12(x0, w, droite) {
  const haut = 196, h = 684, xc = droite ? x0 + w : x0;
  let b = `<rect x="${x0}" y="${haut}" width="${w}" height="${h}" fill="#4d7279"/><rect x="${x0 + 24}" y="${haut + 24}" width="${w - 48}" height="${h - 48}" fill="none" stroke="#3e6067" stroke-width="4"/>`;
  b += `<rect x="${x0 + w / 2 - 54}" y="${haut + 84}" width="108" height="250" rx="5" fill="url(#g-vitre)" stroke="#0b1519" stroke-width="6"/>`;
  b += `<rect x="${droite ? x0 + 24 : x0 + w - 36}" y="${haut + h / 2 + 10}" width="12" height="96" rx="6" fill="#cdd1d5"/><rect x="${x0}" y="${haut + h - 70}" width="${w}" height="70" fill="#3e6067"/>`;
  b += `<rect class="jour" x="${x0}" y="${haut}" width="${w}" height="${h}" fill="#ffad5c"/>`;
  return `<g class="battant${droite ? ' droite' : ''}" data-s="4" style="transform-origin:${xc}px 880px">${b}</g>`;
}
function ecran12() {
  const e = '#2d2317', craie = (d, etape, o = {}) => trace(d, Object.assign({ s: etape, f: CRAIE, w: 5, t: .5, d: .1 }, o));
  let s = centre();
  // la lumière : un rai entre les battants, puis le jour quand la porte s'ouvre
  s += halo(1480, 560, 420, .2) + `<g class="ap" data-s="0" data-f="4"><path d="M1474 880L1486 880L1560 1080L1400 1080Z" fill="url(#g-sol)" opacity=".7"/></g>`;
  s += `<g class="ap" data-s="4">${halo(1480, 520, 900, .34)}<path d="M1100 880L1860 880L2020 1080L940 1080Z" fill="url(#g-sol)" opacity=".8"/></g>`;
  // à gauche : les limites, une par appui
  s += titreMur(90, 110, 'Les limites', 310);
  const limite = (etape, yc, lignes, dessin) => { let p = dessin; lignes.forEach((l, i) => { p += T(256, yc + 19 - (lignes.length - 1) * 33 + i * 66, 54, l, { c: 'ap glisse', s: etape, d: .25 + i * .1 }); }); return p; };
  s += limite(1, 284, ['Un seul poste'],
    craie(tremble([[100, 240], [202, 239], [203, 308], [99, 309], [100, 240]], 2, 3), 1, { t: .6 }) + craie('M151 309L151 328M120 330L182 330', 1, { d: .5, t: .3 }));
  s += limite(2, 444, ['Ni messagerie, ni rappel', 'envoyé aux familles'],
    craie(tremble([[98, 408], [204, 407], [205, 480], [97, 481], [98, 408]], 2, 5), 2, { t: .6 }) + craie('M100 410L151 450L203 410', 2, { d: .45, t: .3 }) +
    trace('M88 498L214 390', { s: 2, d: .75, t: .35, f: '#df3632', w: 8 }));
  s += limite(3, 604, ['Pas encore utilisé', 'en routine'],
    craie('M108 558L194 558M108 650L194 650', 3, { t: .3 }) + craie('M116 560Q118 592 151 604Q184 616 186 648M186 560Q184 592 151 604Q118 616 116 648', 3, { d: .35, t: .6 }) +
    craie('M140 640Q151 622 162 640', 3, { d: .85, t: .25, f: '#fb9a32' }));
  s += chaise(110) + chaise(214) + chaise(318);                 // les chaises du couloir, dans l'ombre
  // à droite : la porte du fond. Le seuil éclairé, ce qu'il y a derrière, puis les deux battants.
  s += `<rect x="1091" y="187" width="778" height="693" fill="#0b1519"/><rect x="1100" y="196" width="760" height="684" fill="url(#g-seuil)"/>`;
  s += T(1150, 336, 96, 'Mesurer', { f: e, c: 'ap', s: 4, d: .6 });
  s += trace(tremble([[1153, 362], [1540, 355]], 3, 12), { s: 4, d: 1, t: .5, f: ROUGE, w: 7 });
  s += T(1150, 432, 52, `après 6${I}à 12${I}mois${I}:`, { f: e, c: 'ap', s: 4, d: .8 });
  s += T(1150, 494, 44, 'contrôles réalisés, sécurité', { f: e, c: 'ap', s: 4, d: .95 });
  s += trace(tremble([[1150, 540], [1810, 536]], 2, 13), { s: 5, f: '#a57f47', w: 3.5, t: .5 });
  ['Plusieurs postes', 'Scores PCDAI et PUCAI', 'Transition vers l’adulte', 'D’autres services'].forEach((l, i) => {
    const y = 612 + i * 72, d = .15 + i * .32;
    s += trace(`M1152 ${y - 16}L1190 ${y - 16}M1176 ${y - 29}L1191 ${y - 16}L1176 ${y - 3}`, { s: 5, d, t: .25, f: ROUGE, w: 5.5 });
    s += T(1214, y, 46, l, { f: e, c: 'ap glisse', s: 5, d: d + .1 });
  });
  s += battant12(1100, 376) + battant12(1484, 376, true);
  // la plaque au-dessus de la porte : éteinte, puis éclairée
  s += `<rect x="1352" y="0" width="5" height="62" fill="#0b1519"/><rect x="1603" y="0" width="5" height="62" fill="#0b1519"/>`;
  s += `<g class="plaque" data-s="4"><rect x="1300" y="60" width="360" height="96" rx="6" fill="#cdd1d5"/>${T(1480, 131, 62, 'La suite', { a: 'middle', f: PLAQUE })}</g>`;
  // l'infirmière, la main vers la porte
  s += infirmiere(1000, .8, [7, -3], { id: 'p-inf12', dc: -1.4, ry: -2 });
  return s;
}
function pas12(k, avant, sec) {
  if (k !== 4 || avant !== 3 || sec) return;                   // le geste : elle pousse la porte
  const bras = $('p-inf12').querySelector('.bras.pres');
  bras.classList.add('leve');
  setTimeout(() => bras.classList.remove('leve'), 760);
}
