/* ====================================================================== ÉCRAN 8 — « Nos choix »
   Un bureau du couloir : l'ordinateur s'allume, le poste « déjà là » sort de l'ombre, le câble réseau tombe.

   OÙ COLLER
   1. La fonction ecran8() ci-dessous : avec les autres fonctions d'écran, avant le bloc « entre deux écrans ».
   2. L'entrée dans la liste ECRANS, à la 8e place (après « Trois causes, trois réponses ») :
        { max: 5, dessin: ecran8, sous: { 0: '', 5: 'Un PC, sans Internet\u00a0: <b>aucune donnée ne sort de l’hôpital</b>.' } },
   3. Aucune règle CSS à ajouter, aucune fonction « pas ».

   APPUIS : 5 (max: 5)
     0  à l'arrivée : le titre, le bureau dans la pénombre, l'écran éteint, le câble branché à la prise murale
     1  « Une application locale »        l'écran s'allume sur HDJ
     2  « Sur un PC déjà en place »       l'unité centrale s'éclaire, la tasse, les dossiers et le papillon sortent de l'ombre
     3  « Sans Internet »                 le câble est débranché, il traîne au sol ; la prise est barrée de rouge
     4  la raison, écrite à la main : « Pas de serveur à payer, pas de service informatique »
     5  un trait de lumière fait le tour du poste ; sous-titre du conducteur, qui porte la phrase
        « Aucune donnée ne sort de l'hôpital. » (elle n'est donc écrite qu'une fois, dans le bandeau)

   DÉPEND DE (tout existe dans le prototype, rien n'est modifié)
     outils     : centre, titreMur, T, trace, tremble, halo, infirmiere, n
     constantes : I, OR, MOT, CRAIE
     dégradés   : g-froid (et g-halo, g-centre par halo() et centre())
     classes    : .ap .glisse .dim .trace .main
   ====================================================================== */
function ecran8() {
  const o = t => `<tspan fill="${MOT}">${t}</tspan>`, fil = '#cfe3ee';
  let s = centre() + titreMur(80, 100, 'Nos choix', 286);
  // la prise réseau, au bas du mur
  s += `<rect x="92" y="716" width="76" height="92" rx="9" fill="#cdd1d5"/><rect x="101" y="725" width="58" height="74" rx="5" fill="none" stroke="#9aa7ad" stroke-width="3"/><rect x="112" y="744" width="36" height="30" rx="3" fill="#0b1519"/>`;
  // la lumière de l'écran sur le mur, puis celle du poste
  s += `<g class="ap" data-s="1"><ellipse cx="470" cy="530" rx="600" ry="420" fill="url(#g-froid)" opacity=".22"/></g>`;
  s += `<g class="ap" data-s="2">${halo(690, 800, 250, .32)}</g>`;
  // les pieds du bureau, l'unité centrale dessous
  s += `<rect x="236" y="722" width="14" height="158" fill="#12252a"/><rect x="750" y="722" width="14" height="158" fill="#12252a"/>`;
  s += `<rect x="630" y="738" width="100" height="142" rx="8" fill="#0d1a1e" stroke="#2c484e" stroke-width="3"/><rect x="646" y="756" width="68" height="8" rx="4" fill="#2c484e"/><rect x="646" y="774" width="68" height="8" rx="4" fill="#2c484e"/><circle cx="657" cy="808" r="7" fill="#2c484e"/>`;
  s += `<g class="ap" data-s="2"><circle cx="657" cy="808" r="16" fill="url(#g-halo)"/><circle cx="657" cy="808" r="7" fill="${OR}"/></g>`;
  // le plateau
  s += `<rect x="200" y="700" width="600" height="16" rx="4" fill="#5d7f86"/><rect x="216" y="716" width="568" height="9" fill="#33525a"/>`;
  // l'écran : éteint, puis allumé sur l'application
  s += `<rect x="455" y="660" width="30" height="32" fill="#0b1519"/><rect x="396" y="688" width="148" height="12" rx="6" fill="#0b1519"/>`;
  s += `<rect x="260" y="396" width="420" height="268" rx="16" fill="#0b1519" stroke="#2c484e" stroke-width="3"/><rect x="276" y="412" width="388" height="236" rx="5" fill="#101f23"/>`;
  let app = `<rect x="276" y="412" width="388" height="236" rx="5" fill="#17343a"/><rect x="276" y="412" width="388" height="50" rx="5" fill="#29a59a"/>${T(294, 449, 32, 'HDJ')}`;
  [[290, 476, 114, 72, 0], [413, 476, 114, 72, 0], [536, 476, 114, 72, 1], [290, 558, 176, 76, 0], [474, 558, 176, 76, 0]].forEach(([x, y, w, h, rouge], i) => {
    app += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#fffdf5"/><rect x="${x}" y="${y}" width="${w}" height="9" fill="${rouge ? '#df3632' : '#29a59a'}"/>` +
      `<path d="${tremble([[x + 14, y + 32], [x + w - 16, y + 32]], 1.2, 30 + i)}${tremble([[x + 14, y + 52], [x + w - 34 - i * 5, y + 52]], 1.2, 40 + i)}" fill="none" stroke="${rouge ? '#c0262b' : '#24316c'}" stroke-width="4" stroke-linecap="round" opacity=".75"/>`;
  });
  s += `<g class="ap" data-s="1">${app}</g>`;
  // le clavier, la souris ; puis ce qui était déjà là : la tasse, les dossiers, un papillon collé à l'écran
  s += `<rect x="560" y="686" width="170" height="14" rx="5" fill="#cdd1d5"/><ellipse cx="760" cy="692" rx="16" ry="8" fill="#cdd1d5"/>`;
  s += `<g class="dim" data-s="2"><rect x="216" y="664" width="36" height="36" rx="5" fill="#e3e9eb"/><path d="M216 676q-15 1 -14 10t14 8" fill="none" stroke="#e3e9eb" stroke-width="5" stroke-linecap="round"/>` +
    `<rect x="276" y="690" width="112" height="10" rx="2" fill="#e6d9b4"/><rect x="270" y="680" width="112" height="10" rx="2" fill="${CRAIE}"/><rect x="280" y="670" width="106" height="10" rx="2" fill="#d9c58f"/>` +
    `<g transform="rotate(7 652 398)"><rect x="630" y="378" width="46" height="46" fill="#000" opacity=".3" transform="translate(2 4)"/><rect x="630" y="378" width="46" height="46" fill="#f0d77a"/><path d="${tremble([[638, 394], [668, 393]], 1, 51)}${tremble([[638, 408], [660, 408]], 1, 52)}" fill="none" stroke="#24316c" stroke-width="3" stroke-linecap="round"/></g></g>`;
  // le câble réseau : branché jusqu'au troisième appui, puis débranché
  const brin = d => `<path d="${d}" fill="none" stroke="${fil}" stroke-width="7" stroke-linecap="round"/>`;
  s += `<g class="ap" data-s="0" data-f="3">${brin('M630 850C560 886 400 868 290 868C190 868 130 850 130 790')}<rect x="120" y="762" width="20" height="30" rx="4" fill="#f2f5f7"/></g>`;
  s += `<g class="ap" data-s="3" style="--d:.15s">${brin('M630 850C560 886 430 862 340 868C306 870 284 863 262 868')}<g transform="rotate(-8 240 868)"><rect x="212" y="858" width="36" height="20" rx="4" fill="#f2f5f7"/><rect x="202" y="862" width="12" height="12" rx="2" fill="#b9c1c7"/></g></g>`;
  s += trace('M98 722L162 802M162 722L98 802', { s: 3, d: .3, t: .45, f: '#df3632', w: 8 });
  // les trois choix
  [`Une application ${o('locale')}`, `Sur un PC ${o('déjà en place')}`, o('Sans Internet')]
    .forEach((t, i) => { s += T(1020, 252 + i * 106, 70, t, { c: 'ap glisse', s: i + 1, d: .1 }); });
  // la raison, de la main de l'équipe
  s += trace(tremble([[1022, 516], [1600, 510]], 2.5, 83), { s: 4, f: CRAIE, w: 4, t: .6 });
  s += T(1024, 584, 52, 'Pas de serveur à payer,', { c: 'main ap', s: 4, d: .3, f: CRAIE }) + T(1024, 646, 52, 'pas de service informatique', { c: 'main ap', s: 4, d: .5, f: CRAIE });
  // rien ne sort : un trait de lumière fait le tour du poste (la prise reste dehors)
  const tour = [];
  for (let i = 0; i <= 26; i++) { const a = (i / 12 - .62) * Math.PI, k = 1 + i * .0022, c = Math.cos(a), q = Math.sin(a); tour.push([492 + 338 * k * Math.sign(c) * Math.abs(c) ** .7, 612 + 288 * k * Math.sign(q) * Math.abs(q) ** .7]); }
  s += trace(tremble(tour, 4, 85), { s: 5, w: 7, t: 1.1 });
  s += halo(885, 520, 320, .1) + infirmiere(885, -.8, [-7, -3], { dc: -1.2, ry: -2 });
  return s;
}
