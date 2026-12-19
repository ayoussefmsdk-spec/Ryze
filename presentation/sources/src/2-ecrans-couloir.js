/* ------------------------------------------------------------------ écran 1 : le titre, la nuit qui finit */
function ecranTitre() {
  let s = centre() + halo(220, 560, 430, .14) + fenetre(92, 186);
  s += `<g class="ap" data-s="0"><ellipse cx="1210" cy="320" rx="860" ry="430" fill="url(#g-halo)" opacity=".12"/></g>`;
  const o = t => `<tspan fill="${MOT}">${t}</tspan>`;
  ['Conception d’un système informatisé', `pour améliorer ${o('la planification')},`, `${o('le suivi')} et ${o('la sécurité')}`, 'des biothérapies chez l’enfant']
    .forEach((t, i) => { s += T(640, 196 + i * 78, 58, t, { c: 'ap', s: 0, d: .15 + i * .2 }); });
  s += trace(tremble([[642, 464], [912, 458]], 3, 7), { s: 0, d: .85, w: 6 });
  s += T(640, 548, 46, 'Youssef Moussaddek · Ahmed Traifi', { c: 'ap', s: 0, d: 1.05 });
  s += T(640, 602, 34, `Encadrement${I}: Pr${I}Bensabahia`, { c: 'ap', s: 0, d: 1.2, f: '#cfe0e1' });
  s += `<g class="ap" data-s="0" style="--d:1.5s"><ellipse cx="1210" cy="778" rx="800" ry="230" fill="url(#g-halo)" opacity=".2"/><rect x="1150" y="676" width="120" height="9" rx="3" fill="#0b1519"/></g>`;
  s += `<g class="plaque" data-s="0" style="transition-delay:1.5s"><rect x="612" y="696" width="1196" height="164" rx="6" fill="#cdd1d5"/>` +
    T(644, 746, 30, 'Service de Pédiatrie 3 · Hôpital d’Enfants Abderrahim El Harouchi', { f: PLAQUE }) +
    T(644, 790, 30, 'Unité de Gastro-entérologie, Hépatologie et Nutrition Pédiatrique', { f: PLAQUE }) +
    T(644, 834, 30, 'CHU Ibn Rochd, Casablanca', { f: PLAQUE }) + '</g>';
  s += halo(470, 520, 330, .1) + infirmiere(470, .8, [-7, -3], { dc: -1 });
  return s;
}

/* ------------------------------------------------------------------ écran 3 : l'année d'un enfant */
const AN = { x0: 470, l: 1330, rangs: [160, 240, 320, 400, 480, 560] };
function ecranAnnee() {
  const sem = w => AN.x0 + 30 + w / 52 * AN.l, mois = m => AN.x0 + (m - .5) * AN.l / 12, r = alea(5);
  const rangs = [
    ['Perfusions', [0, 8, 16, 24, 32, 40, 48].map(sem), 1, 0],
    ['Bilans biologiques', [0, 8, 16, 24, 32, 40, 48].map(sem), 2, 0],
    ['Calprotectine', [1, 3, 6, 9, 12].map(mois), 2, .5],
    ['Dosages', [3, 6, 9, 12].map(mois), 2, 1],
    ['Imagerie', [1, 6, 12].map(mois), 2, 1.4],
    ['Endoscopie', [12].map(mois), 2, 1.8],
  ];
  const oublis = { '2:3': 0, '3:1': .5, '4:2': 1 };            // trois contrôles s'éteignent, l'un après l'autre
  let s = centre();
  s += T(440, 98, 30, 'mois', { a: 'end', f: '#a9c0c2', c: 'ap', s: 0, d: .2 });
  for (let m = 1; m <= 12; m++) s += T(mois(m), 98, 30, m, { a: 'middle', f: '#a9c0c2', c: 'ap', s: 0, d: .2 + m * .03 });
  rangs.forEach((R, i) => {
    const y = AN.rangs[i], grand = i === 0, w = grand ? 66 : 54, h = grand ? 58 : 48;
    s += T(440, y + 12, 34, R[0], { a: 'end', f: grand ? '#fff' : '#d3e0e1', c: 'ap', s: 0, d: .25 + i * .08 });
    s += trace(tremble([[462, y + 40], [1808, y + 41]], 1.6, 60 + i), { s: 0, f: '#3a5d5f', w: 2.5, d: .2 + i * .08, t: .8 });
    R[1].forEach((x, k) => {
      const dx = (r() - .5) * 7, dy = (r() - .5) * 5, a = (r() - .5) * 3, cle = i + ':' + k, d = R[3] + k * (grand ? .24 : .13);
      const vit = (c, op) => { let v = ''; const pw = (w - 12) / 2, ph = (h - 12) / 2; for (const px of [0, 1]) for (const py of [0, 1]) v += `<rect x="${n(-w / 2 + 4 + px * (pw + 4))}" y="${n(-h / 2 + 4 + py * (ph + 4))}" width="${n(pw)}" height="${n(ph)}" fill="${c}"${op || ''}/>`; return v; };
      s += `<g class="fen" data-s="${R[2]}"${oublis[cle] !== undefined ? ` data-f="3"` : ''} style="--d:${n(d)}s${oublis[cle] !== undefined ? `;--df:${oublis[cle]}s` : ''}" data-d="${n(d)}" transform="translate(${n(x + dx)} ${n(y + dy)}) rotate(${n(a)})">
        <g class="chaud"><circle r="${grand ? 70 : 56}" fill="url(#g-halo)" opacity=".5"/></g>
        <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#2d2317"/>${vit('#132429')}<g class="chaud">${vit('url(#g-vitre)')}</g></g>`;
    });
  });
  s += titreMur(330, 792, 'L’année d’un enfant', 560, { d: .3 });
  s += `<g class="ap" data-s="0" style="--d:.7s"><g transform="translate(1046 770) rotate(-4)"><rect x="-84" y="-30" width="168" height="60" fill="#000" opacity=".3" transform="translate(3 5)"/><rect x="-84" y="-30" width="168" height="60" fill="${CRAIE}"/>${T(0, 13, 38, 'Exemple', { a: 'middle', c: 'main', f: ENCRE })}</g></g>`;
  s += `<g class="ap" data-s="1"><g id="pilule"><rect x="1322" y="740" width="486" height="66" rx="33" fill="#030a0c" opacity=".84"/>${T(1350, 785, 33, `Rendez-vous prévus${I}: <tspan id="cpt" fill="${MOT}">0</tspan>`)}</g></g>`;
  s += halo(150, 640, 300, .1) + adam(150, .7, [5, -2], { dc: -1.5, ry: -5 });
  return s;
}
function pasAnnee(k, avant, sec) {
  const cpt = $('cpt'), total = [0, 7, 27, 27, 27][Math.max(0, k)];
  if (sec || k <= avant || k > 2) { cpt.textContent = total; return; }
  const depart = [0, 0, 7][k]; let i = 0;
  cpt.textContent = depart;
  cpt.closest('svg').querySelectorAll(`.fen[data-s="${k}"]`).forEach(f => {
    setTimeout(() => { if (+cpt.closest('svg').dataset.e !== k) return; cpt.textContent = depart + (++i); const p = $('pilule'); p.classList.remove('saut'); void p.getBoundingClientRect(); p.classList.add('saut'); }, +f.dataset.d * 1000 + 150);
  });
}

/* ------------------------------------------------------------------ écrans 6 et 10 : l'écran de projection
   La vidéo elle-même est posée par le moteur, en plein cadre, au premier appui (voir « cinéma » dans le moteur). */
function ecranProjection(etiquette, titre, duree) {
  const taille = Math.min(76, Math.floor(1000 / (titre.length * .56))), demi = titre.length * taille * .56 / 2 * .78;
  let s = centre() + `<rect x="-420" y="0" width="2760" height="1080" fill="url(#g-voile)"/>`;
  s += `<g class="ap" data-s="0" style="--d:.45s"><ellipse cx="960" cy="430" rx="980" ry="600" fill="url(#g-froid)" opacity=".2"/></g>`;
  s += `<rect x="468" y="0" width="5" height="90" fill="#0b1519"/><rect x="1447" y="0" width="5" height="90" fill="#0b1519"/><rect x="386" y="84" width="1148" height="28" rx="9" fill="#0b1519" stroke="#22383d" stroke-width="2"/>`;
  s += `<rect x="410" y="112" width="1100" height="619" fill="#27393b"/>`;
  s += `<g class="ap" data-s="0" style="--d:.45s"><rect x="410" y="112" width="1100" height="619" fill="#090a0f"/>
    ${T(452, 172, 26, etiquette, { f: '#8fa3a6', x: ' letter-spacing="3"' })}</g>`;
  s += T(960, 412, taille, titre, { a: 'middle', c: 'ap', s: 0, d: .65 });
  s += trace(tremble([[960 - demi, 446], [960 + demi, 440]], 3, 91), { s: 0, d: .85, w: 6, t: .6 });
  s += T(960, 520, 44, duree, { a: 'middle', c: 'ap', s: 0, d: .95, f: MOT });
  s += `<g class="ap" data-s="0" style="--d:1.1s"><circle cx="960" cy="622" r="46" fill="none" stroke="#fff" stroke-width="5"/><path d="M946 600L946 644L984 622Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></g>`;
  s += `<rect x="402" y="731" width="1116" height="16" rx="5" fill="#0b1519"/><path d="M960 747V786" stroke="#0b1519" stroke-width="4"/><circle cx="960" cy="794" r="9" fill="none" stroke="#0b1519" stroke-width="4"/>`;
  s += infirmiere(205, .95, [7, -2], { dc: -1, ry: -3 }) + medecin(1715, -.95, [-7, -2], { dc: -2.4, ry: -3 });
  s += `<ellipse cx="205" cy="700" rx="200" ry="340" fill="url(#g-ombre)" opacity=".5"/><ellipse cx="1715" cy="700" rx="200" ry="340" fill="url(#g-ombre)" opacity=".5"/>`;
  return s;
}

/* ------------------------------------------------------------------ écran 5 : trois portes */
function etiquette(cx, lignes, d) {
  const lw = Math.max(...lignes.map(l => l.length)) * 34 * .555, W = Math.round(lw + 116), H = lignes.length * 44 + 22, x = Math.round(cx - W / 2), y = 302 - H;
  let s = `<g class="ap glisse" data-s="0" style="--d:${d}s"><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${Math.min(32, H / 2)}" fill="#1e0b09" fill-opacity=".93" stroke="#dc3732" stroke-width="3"/>`;
  s += `<circle cx="${x + 40}" cy="${y + H / 2}" r="20" fill="#df3632"/><path d="M${x + 32} ${y + H / 2 - 8}l16 16m0 -16l-16 16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  lignes.forEach((l, i) => { s += T(x + 76, y + 11 + 33 + i * 44, 34, l); });
  return s + '</g>';
}
function porte(x0, w, etape, o) {
  const haut = 340, h = 540, droite = o.droite, xc = droite ? x0 + w : x0;
  let b = `<rect x="${x0}" y="${haut}" width="${w}" height="${h}" fill="#4d7279"/><rect x="${x0 + 22}" y="${haut + 22}" width="${w - 44}" height="${h - 44}" fill="none" stroke="#3e6067" stroke-width="4"/>`;
  if (o.vitre === 'ronde') b += `<circle cx="${x0 + w / 2}" cy="${haut + 150}" r="54" fill="#9ca17f"/><circle cx="${x0 + w / 2}" cy="${haut + 150}" r="54" fill="none" stroke="#0b1519" stroke-width="6"/>`;
  else b += `<rect x="${x0 + w / 2 - 44}" y="${haut + 64}" width="88" height="${o.vitre === 'haute' ? 220 : 150}" rx="5" fill="#9ca17f" stroke="#0b1519" stroke-width="6"/>`;
  b += `<rect x="${droite ? x0 + 20 : x0 + w - 50}" y="${haut + h / 2 + 6}" width="30" height="9" rx="4.5" fill="#cdd1d5"/><rect class="jour" x="${x0}" y="${haut}" width="${w}" height="${h}" fill="#ffad5c"/>`;
  return `<g class="battant${droite ? ' droite' : ''}" data-s="${etape}" style="transform-origin:${xc}px 880px">${b}</g>`;
}
function ecranPortes() {
  let s = centre() + titreMur(80, 104, 'Trois causes, trois réponses', 800);
  const seuil = (x, w, etape, xt, lignes, taille, dessin) => {
    let p = `<g class="ap" data-s="${etape}">${halo(x + w / 2, 600, 470, .24)}<path d="M${x} 880L${x + w} 880L${x + w + 120} 1080L${x - 120} 1080Z" fill="url(#g-sol)" opacity=".7"/></g>`;
    p += `<rect x="${x - 9}" y="331" width="${w + 18}" height="549" fill="#0b1519"/><rect x="${x}" y="340" width="${w}" height="540" fill="url(#g-seuil)"/>`;
    p += dessin;
    lignes.forEach((l, i) => { p += T(xt, 880 - 70 - (lignes.length - 1 - i) * (taille + 10), taille, l, { a: 'middle', f: '#2d2317', c: 'ap', s: etape, d: .55 + i * .1 }); });
    return p;
  };
  const e = '#2d2317';
  // 1 : un seul dossier
  s += seuil(210, 310, 1, 365, ['un seul', 'dossier'], 50,
    trace(tremble([[300, 566], [300, 468], [352, 466], [366, 484], [432, 485], [431, 566], [300, 566]], 2.2, 3), { s: 1, d: .5, t: .8, f: e, w: 6 }) +
    trace(tremble([[324, 514], [406, 513]], 1.5, 4), { s: 1, d: 1.1, t: .25, f: e, w: 5 }) + trace(tremble([[324, 538], [386, 538]], 1.5, 5), { s: 1, d: 1.25, t: .25, f: e, w: 5 }));
  s += porte(210, 310, 1, { vitre: 'basse' });
  // 2 : des rappels et des alertes
  s += seuil(770, 310, 2, 925, ['des rappels', 'et des', 'alertes'], 46,
    trace('M876 536Q890 520 890 492Q890 448 926 446Q962 448 962 492Q962 520 976 536Q926 542 876 536', { s: 2, d: .5, t: .8, f: e, w: 6 }) +
    trace('M916 552Q926 564 937 552M926 446L926 434', { s: 2, d: 1.1, t: .25, f: e, w: 6 }) +
    trace('M984 452q14 16 5 36M868 452q-14 16 -5 36', { s: 2, d: 1.25, t: .3, f: ROUGE, w: 5 }));
  s += porte(770, 310, 2, { vitre: 'ronde' });
  // 3 : un tableau de bord (porte à deux battants)
  s += seuil(1300, 480, 3, 1540, ['un tableau', 'de bord'], 54,
    trace(tremble([[1452, 440], [1630, 438], [1632, 572], [1450, 574], [1452, 440]], 2.2, 8), { s: 3, d: .5, t: .8, f: e, w: 6 }) +
    trace('M1484 548L1484 512M1518 548L1518 484M1552 548L1552 524', { s: 3, d: 1.1, t: .3, f: e, w: 13 }) +
    trace('M1576 500Q1592 468 1608 484', { s: 3, d: 1.3, t: .25, f: ROUGE, w: 5 }));
  s += porte(1300, 240, 3, { vitre: 'haute' }) + porte(1540, 240, 3, { vitre: 'haute', droite: true });
  s += etiquette(365, ['L’information n’est pas', 'au même endroit'], .5) + etiquette(925, ['Rien ne rappelle rien'], .8) + etiquette(1540, ['Personne ne voit', 'l’ensemble'], 1.1);
  return s;
}

/* ------------------------------------------------------------------ écran 10 : tout réuni dans un système
   Le mur de la salle de réunion. Chaque feuille a une place sur le mur, puis (pour les cinq apports) une place dans l'écran de l'application. */
const MAINS = { prof: [322, 452, -24], ya: [1512, 440, 24] };
const FEUILLES = [
  { id: 'n1', w: 230, h: 174, t: ['éléments de', 'surveillance'], tp: 33, mur: [468, 268, -5], fin: [719, 309, 0], qui: 'prof', s: 1 },
  { id: 'n2', w: 230, h: 174, t: ['contrôles'], mur: [752, 330, 3], fin: [960, 309, 0], qui: 'prof', s: 1, d: .35 },
  { id: 'n3', w: 230, h: 174, t: ['données', 'médicales'], mur: [500, 496, 4], fin: [1201, 309, 0], qui: 'prof', s: 1, d: .7 },
  { id: 'n4', w: 351, h: 174, t: ['planification'], mur: [1296, 276, -3], fin: [779.5, 493, 0], qui: 'ya', s: 2 },
  { id: 'n5', w: 351, h: 174, t: ['organisation'], mur: [1232, 496, 4], fin: [1140.5, 493, 0], qui: 'ya', s: 2, d: .4 },
  { id: 'rg', w: 300, h: 262, t: ['Chaque règle', 'clinique :', 'décidée dans', 'le service'], mur: [420, 340, -3], qui: 'prof', s: 4, paraphe: 1, dy: -18 },
  { id: 'fi', w: 270, h: 232, t: ['vérifiée sur', 'une base', 'entièrement', 'fictive'], mur: [1484, 286, 3], qui: 'ya', s: 5, coche: 1 },
];
function feuille(F, i) {
  const w = F.w, h = F.h, r = alea(i + 3), e = F.rouge ? ROUGE : ENCRE;
  let s = `<g class="feuille" id="f-${F.id}"><g class="fl"><ellipse rx="${w * .95}" ry="${h * 1.05}" fill="url(#g-halo)" opacity=".2"/></g>`;
  s += `<rect class="ombre" x="${-w / 2 + 4}" y="${-h / 2 + 6}" width="${w}" height="${h}" fill="#000" opacity=".3"/><rect class="papier" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3" fill="${CRAIE}"/>`;
  if (F.fin && F.t && F.id[0] === 'n') s += `<rect class="bandeau" x="${-w / 2}" y="${-h / 2}" width="${w}" height="11" fill="${F.rouge ? '#df3632' : '#29a59a'}"/>`;
  s += `<rect class="ruban" x="-36" y="${-h / 2 - 13}" width="72" height="26" fill="#dccb92" opacity=".88" transform="rotate(${n((r() - .5) * 14)} 0 ${-h / 2})"/>`;
  if (F.t) {
    const pas = 46, y0 = -(F.t.length - 1) * pas / 2 + 14 + (F.dy || 0);
    F.t.forEach((l, k) => { s += `<text class="main" x="0" y="${y0 + k * pas}" text-anchor="middle" font-size="${F.tp || 40}" fill="${e}">${l.replace(' :', I + ':')}</text>`; });
    if (F.rouge) s += trace(tremble([[-66, 34], [70, 30]], 2, 21), { f: ROUGE, w: 4.5, d: (F.d || 0) + .35, t: .35 }) + trace(tremble([[-58, 46], [52, 43]], 2, 22), { f: ROUGE, w: 4, d: (F.d || 0) + .6, t: .3 });
    if (F.paraphe) s += trace('M22 112q16 -30 30 -8t22 -12q12 -18 20 2t26 -10', { f: ROUGE, w: 3.5, d: .5, t: .5 });
    if (F.coche) s += trace('M76 74l15 18l32 -48', { f: '#1f8a80', w: 7, d: .5, t: .4 });
  } else {
    const o = k => ({ f: ENCRE, w: 3.6, d: (F.d || 0) + .35 + k * .12, t: .35 }), x = -w / 2 + 20, y = -h / 2 + 22, W = w - 40, H = h - 44;
    s += trace(tremble([[x, y], [x + W, y + 1], [x + W - 1, y + H], [x + 1, y + H], [x, y]], 2, 70 + i), o(0));
    if (F.croquis === 1) for (let k = 0; k < 4; k++) s += trace(tremble([[x + 12, y + 22 + k * 22], [x + W - 14 - (k % 2) * 30, y + 22 + k * 22]], 1.4, 80 + k), o(1 + k));
    if (F.croquis === 2) { for (let k = 1; k < 4; k++) s += trace(tremble([[x + W * k / 4, y + 4], [x + W * k / 4, y + H - 4]], 1.4, 90 + k), o(k)); s += trace(tremble([[x + 4, y + H / 3], [x + W - 4, y + H / 3]], 1.4, 95), o(4)) + trace(tremble([[x + 4, y + 2 * H / 3], [x + W - 4, y + 2 * H / 3]], 1.4, 96), o(5)); }
    if (F.croquis === 3) s += trace(`M${x + 14} ${y + H - 16}L${x + 46} ${y + H - 44}L${x + 78} ${y + H - 34}L${x + 112} ${y + 30}L${x + W - 12} ${y + 42}`, Object.assign(o(1), { f: ROUGE, w: 4, t: .6 })) + trace(tremble([[x + 12, y + H - 10], [x + W - 10, y + H - 10]], 1.2, 97), o(3));
  }
  return s + '</g>';
}
function ecranSysteme() {
  let s = centre() + halo(960, 380, 760, .1) + titreMur(120, 84, 'Tout réuni dans un système', 760);
  s += T(468, 156, 36, 'Pr Bensabahia', { a: 'middle', c: 'main ap', s: 1, fin: 3, f: CRAIE }) + T(1290, 156, 36, 'Youssef et Ahmed', { a: 'middle', c: 'main ap', s: 2, fin: 3, f: CRAIE });
  // l'écran de l'application (apparaît quand les feuilles s'assemblent), son pied, sa tablette
  s += `<g class="ap" data-s="3" style="--d:1.25s"><ellipse cx="960" cy="370" rx="640" ry="400" fill="url(#g-froid)" opacity=".2"/>
    <rect x="580" y="130" width="760" height="480" rx="18" fill="#0b1519" stroke="#2c484e" stroke-width="3"/><rect x="596" y="146" width="728" height="448" rx="6" fill="#17343a"/>
    <rect x="596" y="146" width="728" height="62" rx="6" fill="#29a59a"/>${T(622, 190, 36, 'HDJ')}${T(1300, 187, 24, 'Hôpital de jour · biothérapies', { a: 'end', f: '#e3f5f3' })}</g>`;
  s += `<g class="ap monte" data-s="3" style="--d:1.5s"><rect x="930" y="608" width="60" height="42" fill="#0b1519"/><rect x="852" y="644" width="216" height="12" rx="6" fill="#0b1519"/>
    <rect x="540" y="656" width="840" height="15" rx="4" fill="#5d7f86"/><rect x="556" y="671" width="808" height="9" fill="#33525a"/><path d="M600 680l0 40l34 -40zM1320 680l0 40l-34 -40z" fill="#223a40"/>
    <rect x="1100" y="640" width="200" height="16" rx="5" fill="#cdd1d5"/><ellipse cx="1334" cy="648" rx="17" ry="9" fill="#cdd1d5"/></g>`;
  // les traits de lumière entre les feuilles
  const c = ['n3', 'n1', 'n2', 'n4', 'n5', 'n3'].map(id => FEUILLES.find(F => F.id === id).mur);
  s += '<g id="liens">';
  for (let i = 0; i < c.length - 1; i++) { const d = tremble([[c[i][0], c[i][1]], [c[i + 1][0], c[i + 1][1]]], 5, 120 + i); s += trace(d, { w: 16, d: i * .1, t: .36, c: 'lueur-lien' }) + trace(d, { w: 4.5, d: i * .1, t: .36 }); }
  s += '</g>';
  s += FEUILLES.map(feuille).join('');
  // le carton, au pied du mur
  s += `<g class="ap monte" data-s="6"><g transform="rotate(-.5 960 812)"><rect x="579" y="747" width="770" height="140" fill="#000" opacity=".35"/><rect x="575" y="742" width="770" height="140" fill="${CRAIE}"/>
    ${T(606, 788, 27, 'Code écrit avec un assistant de programmation', { f: PLAQUE })}${T(606, 824, 27, 'par intelligence artificielle.', { f: PLAQUE })}${T(606, 862, 27, `Chaque décision${I}: l’équipe.`, { f: ROUGE })}</g></g>`;
  s += halo(150, 520, 320, .1) + halo(1760, 520, 360, .1);
  s += pProf(150, .9, [7, -3], { id: 'p10-prof', dc: -.6, ry: -3 }) + pYoussef(1690, -.9, [-7, -3], { id: 'p10-ya', dc: -2.2, ry: -3 }) + pAhmed(1838, -.9, [-7, -3], { dc: -1.4, ry: -3 });
  return s;
}
function pasSysteme(k, avant, sec) {
  const liens = $('liens'), st = liens.closest('svg'), assemblage = k === 3 && avant === 2 && !sec;
  for (const F of FEUILLES) {
    const g = $('f-' + F.id), vu = k >= F.s, rassemble = k >= 3 && F.fin;
    let p = F.mur, plus = '';
    if (!vu) { p = MAINS[F.qui]; plus = ' scale(.16)'; } else if (rassemble) p = F.fin;
    const lent = assemblage && F.s < 3;                       // d'abord les traits de lumière, puis les feuilles glissent
    g.style.transitionDuration = lent ? '.95s,.25s' : '';
    g.style.transitionTimingFunction = lent ? 'cubic-bezier(.5,0,.2,1),ease' : '';
    g.style.transitionDelay = lent ? '.75s,0s' : (vu && k === F.s && k > avant ? (F.d || 0) + 's' : '0s');
    g.style.transform = `translate(${p[0]}px,${p[1]}px) rotate(${p[2]}deg)${plus}`;
    g.classList.toggle('on', vu);
    g.classList.toggle('tuile', k >= 3 && !!F.fin);
    // le geste : celui ou celle qui affiche lève le bras
    const bras = st.querySelector('#p10-' + F.qui + ' .bras.pres');
    if (bras && vu && k === F.s && k > avant && !sec) {
      setTimeout(() => bras.classList.add('leve'), (F.d || 0) * 1000);
      setTimeout(() => bras.classList.remove('leve'), (F.d || 0) * 1000 + 620);
    }
  }
  liens.classList.toggle('on', assemblage);
  liens.classList.toggle('parti', !assemblage);
  if (assemblage) setTimeout(() => { if (+st.dataset.e === 3) liens.classList.add('parti'); }, 950);
}

/* ------------------------------------------------------------------ écran 15 : la fenêtre, le jour levé, toute l'équipe */
function ecranConclusion() {
  let s = centre();
  s += `<g class="ap lent" data-s="0">${halo(500, 380, 900, .2)}</g><g class="ap lent" data-s="0" style="--d:1.1s">${halo(520, 380, 1100, .26)}</g>`;
  s += `<rect x="150" y="110" width="700" height="530" fill="#2d2317"/>`;
  const vitres = (g, op) => { let v = ''; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) v += `<rect x="${n(164 + i * 228.7)}" y="${124 + j * 258}" width="214.7" height="244" fill="url(#${g})"${op || ''}/>`; return v; };
  s += vitres('g-vitre') + `<g class="ap lent" data-s="0">${vitres('g-jour', ' opacity=".55"')}</g><g class="ap lent" data-s="0" style="--d:1.1s">${vitres('g-jour')}</g>`;
  const sol = `<path d="M176 884L824 884L1240 1080L470 1080Z" fill="url(#g-sol)"/><path d="M390 884L728 1080M610 884L986 1080" stroke="#05090b" stroke-width="14" opacity=".55"/>`;
  s += `<g class="ap lent" data-s="0" opacity=".5">${sol}</g><g class="ap lent" data-s="0" style="--d:1.1s">${sol}</g>`;
  s += pProf(236, .8, [-7, -3], { dc: -1.2 }) + pYoussef(420, .8, [-7, -3], { dc: -2.6 }) + pAhmed(604, .8, [-7, -3], { dc: -.4 }) + infirmiere(788, .8, [-7, -3], { dc: -3 });
  s += T(944, 214, 80, 'La même équipe.', { c: 'ap', s: 0, d: .5 });
  s += T(944, 312, 80, 'Un autre système.', { c: 'ap', s: 0, d: 1.3, f: MOT });
  s += trace(tremble([[948, 344], [1690, 336]], 3.5, 17), { s: 0, d: 1.7, w: 7, t: .7 });
  ['Un contrôle en retard se voit tout de suite', 'Une réaction passée s’affiche avant la perfusion', 'La famille repart avec son carnet'].forEach((l, i) => {
    const y = 432 + i * 68;
    s += trace(`M946 ${y - 14}l11 13l22 -30`, { s: i + 1, f: '#2fb37a', w: 6, t: .3 }) + T(996, y, 32, l, { c: 'ap', s: i + 1, d: .15 });
  });
  s += T(944, 640, 44, 'Merci de votre attention.', { c: 'ap', s: 4 });
  s += T(944, 728, 32, 'Youssef Moussaddek · Ahmed Traifi', { c: 'ap', s: 4, d: .25 }) + T(944, 768, 28, `Encadrement${I}: Pr${I}Bensabahia`, { c: 'ap', s: 4, d: .3, f: '#d3e0e1' });
  ['Service de Pédiatrie 3 · Hôpital d’Enfants Abderrahim El Harouchi', 'Unité de Gastro-entérologie, Hépatologie et Nutrition Pédiatrique', 'CHU Ibn Rochd, Casablanca']
    .forEach((l, k) => { s += T(944, 808 + k * 28, 23, l, { c: 'ap', s: 4, d: .4, f: '#b7cbcd' }); });
  return s;
}

/* ------------------------------------------------------------------ entre deux écrans : ce qu'on croise dans le couloir */
const porteFermee = (x, w) => `<rect x="${x - 8}" y="372" width="${w + 16}" height="508" fill="#0b1519"/><rect x="${x}" y="380" width="${w}" height="500" fill="#4d7279"/><rect x="${x + w / 2 - 40}" y="440" width="80" height="130" rx="5" fill="#9ca17f" opacity=".8" stroke="#0b1519" stroke-width="5"/><rect x="${x + w - 46}" y="640" width="28" height="9" rx="4.5" fill="#cdd1d5"/>`;
const chaise = x => `<rect x="${x}" y="742" width="64" height="76" rx="9" fill="#1f3a5c"/><rect x="${x - 5}" y="816" width="80" height="14" rx="5" fill="#264262"/><rect x="${x + 2}" y="830" width="6" height="52" fill="#081014"/><rect x="${x + 60}" y="830" width="6" height="52" fill="#081014"/>`;
const DECORS = [
  () => `<rect x="126" y="0" width="5" height="118" fill="#0b1519"/><rect x="430" y="0" width="5" height="118" fill="#0b1519"/><rect x="72" y="116" width="416" height="88" rx="6" fill="#cdd1d5"/>${T(98, 172, 34, 'Hôpital de jour', { f: PLAQUE })}<path d="M408 160h44m-15 -14l16 14l-16 14" fill="none" stroke="${PLAQUE}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` + porteFermee(170, 220),
  () => `<circle cx="280" cy="290" r="64" fill="#cdd1d5" stroke="#0b1519" stroke-width="9"/><path d="M280 290L280 246M280 290L252 306" stroke="${PLAQUE}" stroke-width="7" stroke-linecap="round"/><circle cx="280" cy="290" r="5" fill="#c0262b"/>` + chaise(150) + chaise(250) + chaise(350),
  () => `<rect x="112" y="352" width="336" height="528" fill="#0b1519"/><rect x="120" y="360" width="158" height="520" fill="#33525a"/><rect x="282" y="360" width="158" height="520" fill="#33525a"/><circle cx="199" cy="500" r="42" fill="#9ca17f" opacity=".45" stroke="#0b1519" stroke-width="6"/><circle cx="361" cy="500" r="42" fill="#9ca17f" opacity=".45" stroke="#0b1519" stroke-width="6"/><rect x="250" y="640" width="9" height="60" rx="4" fill="#cdd1d5"/><rect x="301" y="640" width="9" height="60" rx="4" fill="#cdd1d5"/>`,
  () => { const r = alea(9); let s = `<rect x="92" y="262" width="376" height="290" fill="#2d2317"/><rect x="104" y="274" width="352" height="266" fill="#6a5338"/>`; for (let i = 0; i < 7; i++) { const x = 150 + (i % 4) * 84 + r() * 16, y = 320 + Math.floor(i / 4) * 116 + r() * 24; s += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n((r() - .5) * 22)})"><rect x="-36" y="-46" width="72" height="92" fill="${i % 3 ? CRAIE : '#e6d9b4'}"/><path d="${tremble([[-24, -24], [24, -25]], 2, i)}${tremble([[-24, -6], [18, -6]], 2, i + 20)}${tremble([[-24, 12], [22, 11]], 2, i + 40)}" fill="none" stroke="${i % 2 ? ENCRE : ROUGE}" stroke-width="2.6" stroke-linecap="round" opacity=".8"/></g>`; } return s; },
  () => `<rect x="130" y="250" width="300" height="72" rx="6" fill="#cdd1d5"/>${T(280, 298, 32, 'Salle de réunion', { a: 'middle', f: PLAQUE })}` + porteFermee(170, 220),
  () => `<path d="M236 880L250 780L330 780L344 880Z" fill="#375b5d"/><g fill="#1f8a80"><ellipse cx="290" cy="700" rx="26" ry="96"/><ellipse cx="290" cy="720" rx="24" ry="88" transform="rotate(-32 290 780)"/><ellipse cx="290" cy="720" rx="24" ry="88" transform="rotate(30 290 780)"/><ellipse cx="290" cy="740" rx="20" ry="70" transform="rotate(-62 290 780)" fill="#29a59a"/><ellipse cx="290" cy="740" rx="20" ry="70" transform="rotate(60 290 780)" fill="#29a59a"/></g>` + halo(280, 600, 420, .1),
];

