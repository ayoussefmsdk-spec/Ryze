/* ------------------------------------------------------------------ écran 3 : un traitement complexe
   Une poche pour les perfusions, une seringue pour les injections ; aucun rythme chiffré par molécule. */
function potence(x, haut) {
  return `<rect x="${x - 3}" y="${haut}" width="6" height="${883 - haut}" fill="#aeb7be"/><rect x="${x - 46}" y="${haut - 3}" width="92" height="7" rx="2" fill="#b9c1c7"/><rect x="${x - 66}" y="879" width="132" height="7" rx="2" fill="#b9c1c7"/>`;
}
function sac(x, y, w, h, niveau, duree) {
  const hl = Math.round((h - 40) * niveau);
  return `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="${Math.round(w * .12)}" fill="#cfe3ee" opacity=".93"/>
    <rect x="${x - w / 2 + 12}" y="${y + h - 12 - hl}" width="${w - 24}" height="${hl}" rx="12" fill="#ecc07a"/>
    <rect x="${x - 7}" y="${y + h - 2}" width="14" height="24" fill="#cfe3ee"/><rect x="${x - 19}" y="${y + h + 20}" width="38" height="78" rx="11" fill="#cfe3ee"/><rect x="${x - 13}" y="${y + h + 76}" width="26" height="16" rx="6" fill="#ecc07a"/>
    <circle class="goutte" style="animation-duration:${duree}s" cx="${x}" cy="${y + h + 34}" r="6" fill="#f2a94e"/>
    <path d="M${x} ${y + h + 98}v30" stroke="#cfe3ee" stroke-width="5" stroke-linecap="round"/>`;
}
function seringue(x, y, k, duree) {      // verticale, aiguille en bas ; (x, y) = haut du piston ; k = échelle
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <rect x="-36" y="0" width="72" height="13" rx="5" fill="#cdd1d5"/><rect x="-6" y="10" width="12" height="84" fill="#b9c1c7"/>
    <rect x="-50" y="90" width="100" height="12" rx="5" fill="#cdd1d5"/>
    <rect x="-33" y="100" width="66" height="196" rx="11" fill="#cfe3ee" opacity=".93"/>
    <rect x="-26" y="150" width="52" height="138" rx="7" fill="#ecc07a"/><rect x="-28" y="136" width="56" height="16" rx="4" fill="#4f79ad"/>
    <path d="M12 178h14M12 206h14M12 234h14M12 262h14" stroke="#fff" stroke-width="3" opacity=".75"/>
    <rect x="-10" y="294" width="20" height="24" rx="4" fill="#f2f5f7"/><path d="M0 318V384" stroke="#dfe6ea" stroke-width="4" stroke-linecap="round"/>
    <circle class="goutte" style="animation-duration:${duree}s" cx="0" cy="392" r="6" fill="#f2a94e"/></g>`;
}
function ecranTraitement() {
  let s = centre() + titreMur(80, 100, 'Un traitement complexe', 690);
  // les 8 semaines : une ligne tracée à la craie au bas du mur
  const xa = 190, xb = 1360, y = 796;
  s += trace(tremble([[150, y], [1400, y + 2]], 2.5, 31), { s: 3, f: CRAIE, w: 4, t: .9 });
  for (let i = 1; i < 8; i++) { const x = xa + (xb - xa) * i / 8; s += trace(tremble([[x, y - 12], [x + 2, y + 13]], 1.5, 40 + i), { s: 3, f: CRAIE, w: 4, d: .1 + i * .08, t: .2 }); }
  s += `<circle class="ap pop" data-s="3" cx="${xa}" cy="${y}" r="15" fill="${OR}"/><circle class="ap pop" data-s="3" style="--d:.8s" cx="${xb}" cy="${y}" r="15" fill="${OR}"/>`;
  s += trace(`M${xa + 6} ${y - 26}C${xa + 260} ${y - 74} ${xb - 260} ${y - 70} ${xb - 6} ${y - 26}M${xb - 30} ${y - 44}L${xb - 6} ${y - 26}L${xb - 34} ${y - 18}`, { s: 3, d: .3, t: .9, w: 4 });
  // les quatre molécules : le nom sur une étiquette, le dessin dessous, la voie à la craie
  const col = (i, x, nom, dessin, voie, tv) => `<g class="poche" data-s="1" style="--d:${n(i * .32)}s"><g class="lueur">${halo(x, 400, 290, .17)}</g>${dessin}
    <rect x="${x - 125}" y="150" width="250" height="60" rx="8" fill="#fff"/><text class="nom" x="${x}" y="193" text-anchor="middle" font-size="36" fill="${ENCRE}">${nom}</text>
    <text class="nom main craie" x="${x}" y="646" text-anchor="middle" font-size="${tv || 40}" fill="${CRAIE}">${voie}</text></g>`;
  s += col(0, 215, 'infliximab', potence(215, 232) + sac(215, 252, 200, 210, .82, 1.25), 'perfusion');
  s += col(1, 565, 'adalimumab', seringue(565, 248, .86, 2.6), 'injection');
  s += col(2, 915, 'védolizumab', potence(915, 232) + sac(915, 252, 200, 210, .66, 1.7), 'perfusion');
  s += col(3, 1265, 'ustékinumab', potence(1183, 232) + sac(1183, 252, 130, 170, .7, 3.1) + seringue(1368, 262, .64, 3.6) +
    `<text class="main" x="1298" y="366" text-anchor="middle" font-size="32" fill="${CRAIE}">puis</text><path d="M1268 386q30 14 58 0m-15 -10l15 10l-17 8" fill="none" stroke="${OR}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    'perfusion, puis injection', 36);
  s += T(740, y + 60, 42, `8${I}semaines environ`, { a: 'middle', c: 'main craie ap', s: 3, d: .7, f: CRAIE });
  s += T(xa, y + 58, 36, 'séance', { a: 'middle', c: 'main craie ap', s: 3, d: .2, f: CRAIE }) + T(xb, y + 58, 36, 'séance', { a: 'middle', c: 'main craie ap', s: 3, d: .9, f: CRAIE });
  // la pesée : la dose se recalcule au poids
  s += `<g class="dim" data-s="2">${halo(1610, 640, 330, .14)}
    <rect x="1496" y="900" width="216" height="16" rx="5" fill="#b9c1c7"/><rect x="1724" y="606" width="8" height="296" fill="#aeb7be"/>
    <rect x="1680" y="548" width="100" height="62" rx="11" fill="#f2f5f7"/><path d="M1702 590A30 30 0 0 1 1758 590" fill="none" stroke="#9aa7ad" stroke-width="4"/><path d="M1730 592L1743 566" stroke="#c0262b" stroke-width="4" stroke-linecap="round"/>
    ${adam(1600, .5, [5, -2], { pied: 900, dc: -2, ry: -2 })}</g>`;
  s += T(1640, 372, 46, 'dose recalculée', { a: 'middle', c: 'main ap', s: 2, d: .3, f: CRAIE }) + T(1640, 428, 46, 'au poids', { a: 'middle', c: 'main ap', s: 2, d: .45, f: CRAIE });
  s += trace('M1700 448C1730 470 1742 500 1736 532M1722 514L1736 534L1754 518', { s: 2, d: .7, t: .5, w: 4.5 });
  return s;
}

/* ------------------------------------------------------------------ écran de secours : un titre au mur, une ligne par appui
   (sert seulement si l'écran dessiné par une autre équipe manque) */
function ecranSimple(titre, lignes, o = {}) {
  let s = centre() + halo(960, 420, 760, .09) + titreMur(120, 140, titre, Math.min(1500, titre.length * 31));
  lignes.forEach((l, i) => {
    const y = 300 + i * (o.pas || 112);
    s += trace(tremble([[128, y - 18], [176, y - 20]], 2, 300 + i), { s: i + 1, w: 7, t: .25 }) + T(206, y, o.taille || 54, l, { c: 'ap', s: i + 1, d: .12, f: o.accent === i ? MOT : '#fff' });
  });
  return s + (o.plus || '');
}
