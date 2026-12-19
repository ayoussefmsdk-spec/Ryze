/* ====================================================================== LES PERSONNAGES DE L'ÉQUIPE
   Youssef, Ahmed et la Pr Bensabahia, dans le style du prototype : mêmes proportions, mêmes visages
   (noirs, yeux blancs), même liseré orange du côté de la lumière. Dessin neutre : ce sont de vraies personnes.

   OÙ COLLER : tout le fichier, juste après la fonction adam() du prototype (bloc « personnages »).
   DÉPEND DE : crayon, visage, enveloppe, n, NOIR, CRAIE, I (tous dans le prototype). Aucune règle CSS à ajouter.

   COMMENT LES APPELER — comme infirmiere() et medecin() : (X, f, lis, o)
     X    position : l'axe du corps, en pixels de l'écran (les pieds sont à y = 916, comme les autres)
     f    sens du regard : de -1 (vers la gauche) à 1 (vers la droite) ; .8 ou -.8 en général, 0 de face
     lis  liseré : décalage du trait orange, du côté de la lumière : [7, -3] lumière à droite, [-7, -3] lumière à gauche
     o    options, toutes facultatives :
            k        échelle (1 par défaut), appliquée autour des pieds : k: 1.2 pour un personnage plus grand
            pied     hauteur du sol (916 par défaut)
            id       identifiant du groupe (pour un geste : $('id').querySelector('.bras.pres').classList.add('leve'))
            dc       décalage de la respiration et du clignement, en secondes (valeur négative)
            ry       regard vers le haut (négatif) ou vers le bas (positif), en pixels ; sourire : creux du sourire (7 par défaut)

   youssef(X, f, lis, o)            debout, chemise bleue #4a7fb5, étiquette « Youssef » sur la poitrine
   ahmed(X, f, lis, o)              debout, chemise terre cuite #b5654a, étiquette « Ahmed »
       o.notes: true                il prend des notes : carnet dans une main, stylo dans l'autre
                                    (le bras qui écrit porte la classe « bras pres » : .leve le fait bouger de quelques degrés)
       o.etiquette: false           sans étiquette
   professeure(X, f, lis, o)        la Pr Bensabahia debout, blouse blanche, cheveux mi-longs, sans lunettes
   professeureAuBureau(X, f, lis, o) assise à son bureau : fauteuil, bureau de 560 px de large centré sur X, plaque « Pr Bensabahia »
       o.larg                       largeur du bureau (560 par défaut) ; o.plaque: false : sans la plaque ; o.lampe: false : sans la lampe
       Elle parle : une main est levée vers ses visiteurs (du côté du regard) ; cet avant-bras porte la classe « bras pres »,
       .leve le relève un peu plus (geste de la parole). La tête d'une personne assise est 73 px plus bas que debout.

   EXEMPLE
     s += professeureAuBureau(1540, -.8, [-7, -3], { id: 'p-prof' }) + ahmed(330, .8, [7, -3], { notes: true }) + youssef(560, .8, [7, -3]);
   ====================================================================== */
function cadrePerso(X, o, dessin) {                           // échelle et hauteur du sol : on agrandit autour des pieds
  const k = o.k || 1, pied = o.pied || 916;
  return k === 1 && pied === 916 ? dessin : `<g transform="translate(${X} ${pied}) scale(${k}) translate(${-X} -916)">${dessin}</g>`;
}
function etiquettePrenom(X, sg, nom) {
  const w = Math.round(nom.length * 13.5 + 28), cx = X - 2 * sg;
  return `<rect x="${n(cx - w / 2)}" y="570" width="${w}" height="38" rx="12" fill="#fff"/><text x="${cx}" y="598" text-anchor="middle" font-size="25" fill="#1b2a33">${nom}</text>`;
}
/* Un collègue sans blouse : chemise, pantalon sombre, cheveux courts, prénom sur la poitrine. */
function collegue(X, f, lis, o, chemise, nom) {
  const r = 68, H = [X + 5 * f, 446], sg = f >= 0 ? 1 : -1, ombre = 'rgba(0,0,0,.24)', cx = -f * 4;
  const j = crayon(lis); j.trait([[X - 13, 718], [X - 13, 820], [X - 14, 916]], 22, NOIR); j.trait([[X + 13, 718], [X + 13, 820], [X + 14, 916]], 22, NOIR);
  const manche = (c, pts) => { c.trait(pts, 20, NOIR); const d = pts[pts.length - 1], a = pts[pts.length - 2], L = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1; c.trait(pts.slice(0, -1).concat([[d[0] - (d[0] - a[0]) / L * 22, d[1] - (d[1] - a[1]) / L * 22]]), 32, chemise); };
  const bras = (sx, cl) => {
    const c = crayon(lis), E = [X + sx * 45, 560];
    manche(c, [E, [X + sx * 51, 642], [X + sx * 53, 716]]);
    return `<g class="bras ${cl}" style="transform-origin:${E[0]}px ${E[1]}px;--a:${-132 * sg}deg">${c.svg()}</g>`;
  };
  const c = crayon(lis);
  c.trait([[X, 530], H], 20, NOIR);
  c.forme(`M${X - 41} 538L${X + 41} 538L${X + 45} 716L${X - 45} 716Z`, chemise, 7);
  c.brut(`<path d="M${X - 15 + cx} 536L${X + cx} 558L${X + 15 + cx} 536Z" fill="${NOIR}"/><path d="M${X - 17 + cx} 535L${X + cx} 560L${X + 17 + cx} 535" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="M${X + cx} 562L${X + cx} 708" stroke="${ombre}" stroke-width="3" stroke-linecap="round"/><rect x="${X - 49}" y="708" width="98" height="14" rx="4" fill="#0d0f10"/><rect x="${X + cx - 8}" y="709" width="16" height="12" rx="2" fill="#8b9aa1"/>`);
  const badge = o.etiquette === false ? '' : etiquettePrenom(X, sg, nom);
  let devant, derriere;
  if (o.notes) {                                              // le carnet dans la main du côté du regard, l'autre main écrit
    const a = crayon(lis); a.trait([[X - sg * 45, 560], [X - sg * 46, 648]], 20, NOIR); a.trait([[X - sg * 45, 560], [X - sg * 46, 648]], 32, chemise);
    derriere = a.svg();
    const p = crayon(lis); manche(p, [[X + sg * 45, 560], [X + sg * 54, 650], [X + sg * 100, 676]]);
    const e = crayon(lis), C = [X - sg * 46, 648], M = [X + sg * 76, 642]; manche(e, [C, M]);
    const cxp = X + sg * 100, cyp = 636;
    devant = p.svg() + badge + `<g transform="rotate(${-10 * sg} ${cxp} ${cyp})"><rect x="${cxp - 33}" y="${cyp - 42}" width="66" height="84" rx="3" fill="#000" opacity=".3" transform="translate(${-3 * sg} 4)"/><rect x="${cxp - 33}" y="${cyp - 42}" width="66" height="84" rx="3" fill="${CRAIE}"/><rect x="${cxp - 33}" y="${cyp - 42}" width="66" height="12" fill="#c0262b"/>` +
      `<path d="M${cxp - 22} ${cyp - 14}h40M${cxp - 22} ${cyp + 2}h44M${cxp - 22} ${cyp + 18}h26" stroke="#24316c" stroke-width="3.5" stroke-linecap="round" opacity=".8"/></g>` +
      `<g class="bras pres" style="transform-origin:${C[0]}px ${C[1]}px;--a:${5 * sg}deg">${e.svg()}<path d="M${M[0] + sg * 2} ${M[1] + 6}L${M[0] - sg * 10} ${M[1] - 34}" stroke="#f0d77a" stroke-width="6" stroke-linecap="round"/></g>`;
  } else { derriere = bras(-sg, 'loin'); devant = bras(sg, 'pres') + badge; }
  const t = crayon(lis); t.disque(H, r, NOIR);
  t.forme(`M${n(H[0] - r)} ${H[1] - 10}A${r} ${r + 11} 0 0 1 ${n(H[0] + r)} ${H[1] - 10}Z`, NOIR);     // cheveux courts : un peu de volume sur le dessus
  const corps = derriere + c.svg() + devant + t.svg() + visage(H, r, f, o);
  return cadrePerso(X, o, enveloppe(o, j.svg(), corps));
}
function youssef(X, f, lis, o = {}) { return collegue(X, f, lis, o, '#4a7fb5', 'Youssef'); }
function ahmed(X, f, lis, o = {}) { return collegue(X, f, lis, o, '#b5654a', 'Ahmed'); }

/* La Pr Bensabahia : blouse blanche, cheveux mi-longs. dy décale tout le haut du corps (73 px quand elle est assise). */
function hautProfesseure(X, f, lis, o, dy, assise) {
  const r = 68, H = [X + 5 * f, 446 + dy], blouse = '#e3e9eb', pli = '#b4c2c8', sg = f >= 0 ? 1 : -1, cx = -f * 4, Y = v => v + dy;
  const manche = (c, pts) => { c.trait(pts, 20, NOIR); const d = pts[pts.length - 1], a = pts[pts.length - 2], L = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1; c.trait(pts.slice(0, -1).concat([[d[0] - (d[0] - a[0]) / L * 22, d[1] - (d[1] - a[1]) / L * 22]]), 34, blouse); };
  const c = crayon(lis);
  c.trait([[X, Y(528)], H], 20, NOIR);
  c.forme(`M${X - 43} ${Y(536)}L${X + 43} ${Y(536)}L${X + 55} ${Y(802)}L${X - 55} ${Y(802)}Z`, blouse, 7);
  c.brut(`<path d="M${X - 16 + cx} ${Y(534)}L${X + cx} ${Y(588)}L${X + 16 + cx} ${Y(534)}Z" fill="#1c5158"/><path d="M${X - 16 + cx} ${Y(534)}L${X + cx} ${Y(588)}L${X + 16 + cx} ${Y(534)}M${X + cx} ${Y(588)}L${X + cx} ${Y(800)}" fill="none" stroke="${pli}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<rect x="${X + 20 * sg - 13}" y="${Y(600)}" width="26" height="6" rx="2" fill="${pli}"/><path d="M${X + 20 * sg - 5} ${Y(600)}v-16" stroke="#24316c" stroke-width="5" stroke-linecap="round"/><rect x="${X + 18 * sg - 13}" y="${Y(690)}" width="26" height="6" rx="2" fill="${pli}"/>`);
  let derriere, devant;
  if (assise) {                                               // un avant-bras posé sur le bureau, l'autre main levée : elle parle
    const a = crayon(lis); a.trait([[X - sg * 46, Y(558)], [X - sg * 60, Y(640)]], 20, NOIR); a.trait([[X - sg * 46, Y(558)], [X - sg * 60, Y(640)]], 34, blouse);
    derriere = a.svg();
    const p = crayon(lis); manche(p, [[X - sg * 60, Y(640)], [X + sg * 2, Y(650)]]);
    const h = crayon(lis), E = [X + sg * 46, Y(558)], C = [X + sg * 66, Y(638)]; h.trait([E, C], 20, NOIR); h.trait([E, C], 34, blouse);
    const m = crayon(lis); manche(m, [C, [X + sg * 122, Y(590)]]);
    devant = p.svg() + h.svg() + `<g class="bras pres" style="transform-origin:${C[0]}px ${C[1]}px;--a:${-20 * sg}deg">${m.svg()}</g>`;
  } else {
    const bras = (sx, cl) => { const b = crayon(lis), E = [X + sx * 46, Y(558)]; manche(b, [E, [X + sx * 52, Y(640)], [X + sx * 54, Y(716)]]); return `<g class="bras ${cl}" style="transform-origin:${E[0]}px ${E[1]}px;--a:${-132 * sg}deg">${b.svg()}</g>`; };
    derriere = bras(-sg, 'loin'); devant = bras(sg, 'pres');
  }
  // la tête, puis les cheveux : une calotte et deux mèches qui tombent aux épaules (le cou et le col restent visibles)
  const t = crayon(lis), hx = H[0], hy = H[1]; t.disque(H, r, NOIR);
  t.forme(`M${n(hx - r - 5)} ${hy - 6}A${r + 5} ${r + 11} 0 0 1 ${n(hx + r + 5)} ${hy - 6}L${n(hx + r - 12)} ${hy + 10}L${n(hx - r + 12)} ${hy + 10}Z`, NOIR);
  for (const sx of [-1, 1]) t.forme(`M${n(hx + sx * (r + 5))} ${hy - 8}Q${n(hx + sx * (r + 12))} ${hy + 62} ${n(hx + sx * (r - 2))} ${hy + 104}L${n(hx + sx * (r - 34))} ${hy + 98}Q${n(hx + sx * (r - 24))} ${hy + 52} ${n(hx + sx * (r - 12))} ${hy + 8}Z`, NOIR, 0, sx * lis[0] > 0);
  return derriere + c.svg() + devant + t.svg() + visage(H, r, f, o);
}
function professeure(X, f, lis, o = {}) {
  const j = crayon(lis); j.trait([[X - 13, 770], [X - 13, 840], [X - 14, 916]], 22, NOIR); j.trait([[X + 13, 770], [X + 13, 840], [X + 14, 916]], 22, NOIR);
  return cadrePerso(X, o, enveloppe(o, j.svg(), hautProfesseure(X, f, lis, o, 0, false)));
}
function professeureAuBureau(X, f, lis, o = {}) {
  const L = o.larg || 560, x0 = X - L / 2, sg = f >= 0 ? 1 : -1, bois = '#8a6844', bord = '#5f4529', flanc = '#463220';
  // le fauteuil, derrière elle
  let s = `<rect x="${X - 86}" y="548" width="172" height="250" rx="34" fill="#15262b" stroke="#2c484e" stroke-width="3"/>`;
  s += enveloppe(o, '', hautProfesseure(X, f, lis, o, 73, true));
  // le bureau, devant elle : le plateau, la façade, la plaque
  s += `<rect x="${x0 + 18}" y="752" width="${L - 36}" height="150" fill="${flanc}"/><rect x="${x0 + 18}" y="752" width="${L - 36}" height="10" fill="#000" opacity=".28"/>` +
    `<rect x="${x0 + 34}" y="776" width="${L - 68}" height="104" rx="4" fill="none" stroke="${bord}" stroke-width="3"/><rect x="${x0 + 18}" y="896" width="${L - 36}" height="20" fill="#2d2017"/>` +
    `<rect x="${x0}" y="734" width="${L}" height="18" rx="5" fill="${bois}"/><rect x="${x0}" y="746" width="${L}" height="6" rx="3" fill="${bord}"/>`;
  if (o.plaque !== false) s += `<rect x="${X - 150}" y="796" width="300" height="66" rx="6" fill="#000" opacity=".3" transform="translate(3 4)"/><rect x="${X - 150}" y="796" width="300" height="66" rx="6" fill="#cdd1d5"/>` +
    `<circle cx="${X - 136}" cy="829" r="3.5" fill="#8b9aa1"/><circle cx="${X + 136}" cy="829" r="3.5" fill="#8b9aa1"/><text x="${X}" y="842" text-anchor="middle" font-size="36" fill="#2a3a44">Pr${I}Bensabahia</text>`;
  // sur le plateau : des dossiers du côté opposé au regard, la lampe du côté des visiteurs
  const xd = X - sg * (L / 2 - 86);
  s += `<rect x="${xd - 58}" y="722" width="116" height="12" rx="2" fill="#e6d9b4"/><rect x="${xd - 52}" y="710" width="112" height="12" rx="2" fill="${CRAIE}"/><rect x="${xd - 60}" y="698" width="112" height="12" rx="2" fill="#d9c58f"/>`;
  if (o.lampe !== false) { const xl = X + sg * (L / 2 - 46);
    s += `<circle cx="${xl - sg * 10}" cy="640" r="150" fill="url(#g-halo)" opacity=".3"/><rect x="${xl - 30}" y="724" width="60" height="10" rx="5" fill="#0b1519"/><path d="M${xl} 726L${xl} 640" stroke="#0b1519" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M${xl - 44} 652L${xl - 28} 604L${xl + 28} 604L${xl + 44} 652Z" fill="#f2ba6c" stroke="#bd8748" stroke-width="3" stroke-linejoin="round"/>`; }
  return cadrePerso(X, o, s);
}
