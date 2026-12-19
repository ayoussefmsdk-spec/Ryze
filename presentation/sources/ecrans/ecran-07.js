/* ====================================================================== ÉCRAN 7 — « Le projet »
   Le bureau de la Pr Bensabahia : elle est assise et parle, Youssef et Ahmed sont devant elle, Ahmed prend des notes.

   OÙ COLLER
   1. D'abord le fichier personnages-equipe.js (après adam(), bloc « personnages ») : cet écran en dépend.
   2. Les fonctions ecran7() et pas7() ci-dessous : avec les autres fonctions d'écran, avant le bloc « entre deux écrans ».
      (Le prototype d'origine a déjà une fonction ecran7, sa conclusion : renommer l'une des deux.)
   3. L'entrée dans la liste ECRANS, à la 7e place (après « L'année d'un enfant », avant la première vidéo) :
        { max: 3, dessin: ecran7, pas: pas7, sous: { 0: '', 2: 'Un projet confié par la <b>Pr\u00a0Bensabahia</b>.', 3: '' } },
   4. Aucune règle CSS à ajouter.

   APPUIS : 3 (max: 3)
     0  à l'arrivée : « Le projet », le bureau, la lampe, la plaque « Pr Bensabahia », les deux collègues debout avec leur prénom
     1  sa demande, dans une bulle tracée à la craie : « Améliorer le suivi et le traitement des enfants sous biothérapie » ;
        elle fait un geste de la main, Ahmed écrit
     2  « Un projet confié par la Pr Bensabahia » : dans le bandeau de sous-titre ; un dossier arrive dans la main de Youssef
     3  « Première étape : observer notre unité », sur le mur, entre eux ; le bandeau s'efface

   DÉPEND DE
     personnages : professeureAuBureau, youssef, ahmed (personnages-equipe.js)
     outils      : centre, titreMur, T, trace, tremble, halo, $
     constantes  : I, MOT, CRAIE, ENCRE
     classes     : .ap .pop .trace .bras.leve
   pas7() ne lit aucun numéro d'écran : il retrouve les personnages par leurs identifiants « p-prof » et « p-ahmed ».
   ====================================================================== */
function ecran7() {
  const o = t => `<tspan fill="${MOT}">${t}</tspan>`;
  let s = centre() + titreMur(80, 100, 'Le projet', 262);
  // au mur, derrière elle : deux diplômes encadrés
  for (const [x, y, w, h, g] of [[1668, 300, 150, 112, 61], [1700, 440, 118, 92, 62]])
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#2d2317"/><rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" fill="${CRAIE}" opacity=".85"/>` +
      `<path d="${tremble([[x + 26, y + 34], [x + w - 26, y + 33]], 1.2, g)}${tremble([[x + 36, y + 52], [x + w - 36, y + 52]], 1.2, g + 5)}" fill="none" stroke="${ENCRE}" stroke-width="3.5" stroke-linecap="round" opacity=".7"/><circle cx="${x + w / 2}" cy="${y + h - 28}" r="7" fill="#c0262b" opacity=".8"/>`;
  // sa demande : une bulle tracée à la craie, la pointe vers elle
  const bulle = tremble([[680, 150], [1400, 146], [1438, 170], [1442, 372], [1420, 398], [1396, 402], [1456, 458], [1322, 404], [676, 406], [642, 380], [640, 176], [680, 150]], 2.5, 71);
  s += `<path class="ap" data-s="1" d="${bulle}Z" fill="#030a0c" fill-opacity=".5"/>` + trace(bulle, { s: 1, f: CRAIE, w: 4.5, t: .9 });
  s += T(1040, 232, 56, `Améliorer ${o('le suivi')}`, { a: 'middle', c: 'ap', s: 1, d: .45 }) + T(1040, 300, 56, `et ${o('le traitement')} des enfants`, { a: 'middle', c: 'ap', s: 1, d: .6 }) + T(1040, 368, 56, 'sous biothérapie', { a: 'middle', c: 'ap', s: 1, d: .75 });
  // la première étape, sur le mur entre eux
  s += T(630, 566, 46, `Première étape${I}:`, { c: 'ap', s: 3, f: '#d3e0e1' }) + T(630, 644, 60, `${o('observer')} notre unité`, { c: 'ap', s: 3, d: .2 });
  s += trace(tremble([[632, 672], [1212, 665]], 3, 73), { s: 3, d: .55, w: 6, t: .6 });
  // les personnages
  s += halo(360, 520, 380, .1);
  s += ahmed(230, .8, [7, -3], { id: 'p-ahmed', notes: true, dc: -1.1, ry: 1 }) + youssef(456, .8, [7, -3], { dc: -2.6, ry: 1 });
  s += professeureAuBureau(1590, -.8, [-7, -3], { id: 'p-prof', dc: -.4, ry: -2 });
  // le dossier confié, dans la main de Youssef
  s += `<g class="ap pop" data-s="2"><g transform="rotate(-6 524 742)"><rect x="480" y="690" width="90" height="112" rx="4" fill="#000" opacity=".3" transform="translate(4 5)"/><rect x="480" y="690" width="90" height="112" rx="4" fill="#e6d9b4"/><path d="M480 702L480 686Q480 680 486 680L520 680L528 690" fill="#e6d9b4"/>` +
    `<rect x="496" y="726" width="58" height="28" rx="3" fill="#fffdf5"/><path d="${tremble([[504, 740], [546, 739]], 1, 75)}" fill="none" stroke="${ENCRE}" stroke-width="3.5" stroke-linecap="round"/></g></g>`;
  return s;
}
function pas7(k, avant, sec) {
  if (k !== 1 || avant !== 0 || sec) return;                   // elle parle (deux gestes de la main), Ahmed écrit
  const geste = (id, quand, duree) => { const b = $(id).querySelector('.bras.pres'); quand.forEach(t => { setTimeout(() => b.classList.add('leve'), t); setTimeout(() => b.classList.remove('leve'), t + duree); }); };
  geste('p-prof', [150, 1100], 480);
  geste('p-ahmed', [900, 1350, 1800, 2250], 220);
}
