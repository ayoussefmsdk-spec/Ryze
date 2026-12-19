/* ------------------------------------------------------------------ Youssef, Ahmed, la Pr Bensabahia : dessins de secours
   Même construction que l'infirmière et le médecin. Servent seulement si le fichier « personnages-equipe.js » manque. */
function civilSecours(X, f, lis, o, chemise, prenom) {
  const r = 68, H = [X + 5 * f, 446], sg = f >= 0 ? 1 : -1, l = Math.round(prenom.length * 12.6 + 24);
  const j = crayon(lis); j.trait([[X - 13, 716], [X - 13, 820], [X - 14, 916]], 22, NOIR); j.trait([[X + 13, 716], [X + 13, 820], [X + 14, 916]], 22, NOIR);
  const bras = (sx, cl) => {
    const c = crayon(lis), E = [X + sx * 46, 558], C = [X + sx * 52, 640], M = [X + sx * 54, 716];
    c.trait([E, C, M], 20, NOIR); c.trait([E, C, [M[0] - sx * .5, M[1] - 22]], 32, chemise);
    return `<g class="bras ${cl}" style="transform-origin:${E[0]}px ${E[1]}px;--a:${-132 * sg}deg">${c.svg()}</g>`;
  };
  const c = crayon(lis), cx = -f * 4;
  c.trait([[X, 528], H], 20, NOIR);
  c.forme(`M${X - 44} 536L${X + 44} 536L${X + 48} 734L${X - 48} 734Z`, chemise, 7);
  c.brut(`<path d="M${X - 15 + cx} 534L${X + cx} 562L${X + 15 + cx} 534M${X + cx} 562L${X + cx} 730" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<rect x="${X - l / 2}" y="590" width="${l}" height="36" rx="11" fill="#fff"/><text x="${X}" y="616" text-anchor="middle" font-size="22" fill="#22313a">${prenom}</text>`);
  const t = crayon(lis); t.disque(H, r, NOIR);
  return enveloppe(o, j.svg(), bras(-sg, 'loin') + c.svg() + bras(sg, 'pres') + t.svg() + visage(H, r, f, o));
}
function profSecours(X, f, lis, o) {
  const r = 68, H = [X + 5 * f, 446], blouse = '#e3e9eb', pli = '#b4c2c8', sg = f >= 0 ? 1 : -1;
  const j = crayon(lis); j.trait([[X - 13, 770], [X - 13, 840], [X - 14, 916]], 22, NOIR); j.trait([[X + 13, 770], [X + 13, 840], [X + 14, 916]], 22, NOIR);
  const bras = (sx, cl) => {
    const c = crayon(lis), E = [X + sx * 46, 558], C = [X + sx * 52, 640], M = [X + sx * 54, 716];
    c.trait([E, C, M], 20, NOIR); c.trait([E, C, [M[0] - sx * .5, M[1] - 24]], 34, blouse);
    return `<g class="bras ${cl}" style="transform-origin:${E[0]}px ${E[1]}px;--a:${-132 * sg}deg">${c.svg()}</g>`;
  };
  const c = crayon(lis), cx = -f * 4;
  c.trait([[X, 528], H], 20, NOIR);
  c.forme(`M${X - 44} 536L${X + 44} 536L${X + 56} 802L${X - 56} 802Z`, blouse, 7);
  c.brut(`<path d="M${X - 16 + cx} 534L${X + cx} 590L${X + 16 + cx} 534Z" fill="#7c4969"/><path d="M${X - 16 + cx} 534L${X + cx} 590L${X + 16 + cx} 534M${X + cx} 590L${X + cx} 800" fill="none" stroke="${pli}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`);
  const t = crayon(lis);                                   // cheveux mi-longs : une cloche sombre derrière le visage
  t.forme(`M${H[0] - r - 5} ${H[1] - 8}L${H[0] - r - 9} ${H[1] + r + 20}Q${H[0]} ${H[1] + r + 40} ${H[0] + r + 9} ${H[1] + r + 20}L${H[0] + r + 5} ${H[1] - 8}Z`, NOIR, 8);
  t.disque(H, r, NOIR);
  return enveloppe(o, j.svg(), bras(-sg, 'loin') + c.svg() + bras(sg, 'pres') + t.svg() + visage(H, r, f, o));
}
/* Les trois personnages, tels que les écrans les appellent : (X, regard, liseré, options). */
let pYoussef = (X, f, lis, o = {}) => civilSecours(X, f, lis, o, '#4a7fb5', 'Youssef');
let pAhmed = (X, f, lis, o = {}) => civilSecours(X, f, lis, o, '#b5654a', 'Ahmed');
let pProf = (X, f, lis, o = {}) => profSecours(X, f, lis, o);
