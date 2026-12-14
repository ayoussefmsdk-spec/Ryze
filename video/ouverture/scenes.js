/* =====================================================================
   HDJ — vidéo d'ouverture, version 2 : scènes ajoutées.

   Deux segments sont dessinés ici, image par image, dans le style
   de la vidéo d'origine (voir CHARTE.md) :
     « ajout » : intertitre « Et ce n'est pas tout… » puis quatre
                 vignettes (problèmes 7 à 10) ;
     « liste » : la liste récapitulative refaite, dix lignes.
   rendre.js les insère dans la vidéo d'origine.

   Tout le texte affiché est dans CONFIG ci-dessous. Dans les
   sous-titres, les mots entre *astérisques* sont en orange.
   Apostrophe droite ' et points de suspension comme l'original.

   window.allerA(t) : affiche l'instant t (secondes) de la frise
   [ajout 0 → 29 s][liste 29 → 45 s]. Rendu déterministe.
   ===================================================================== */
'use strict';

const CONFIG = {
  ips: 30,
  compteurAvant: 6,                      // valeur du compteur à la fin de l'original
  intertitre: { texte: "Et ce n'est pas tout…", images: 75 },
  vignettes: [
    {
      id: 'dose', images: 199,
      sousTitre: "Adam a grandi : la dose doit être *recalculée à la main*.",
      etiquette: 'Dose recalculée à la main', etiquetteA: 2.0,
      balance: '28 kg', feuille: '125 mg (25 kg)', calcul: '5 mg/kg × 28 kg = ?',
    },
    {
      id: 'prelevement', images: 199,
      sousTitre: 'Le dosage devait être prélevé *avant la perfusion*… trop tard.',
      etiquette: 'Contrôles et prélèvements oubliés', etiquetteA: 2.9,
      poche: 'Biothérapie',
      papillon: ['Dosage :', 'à prélever AVANT', 'la perfusion'],
    },
    {
      id: 'planning', images: 199,
      sousTitre: 'Deux enfants prévus sur *le même fauteuil*.',
      etiquette: 'Planning tenu à la main', etiquetteA: 2.6,
      ligne: '9 h · Fauteuil 2', noms: ['Adam B.', 'Sara M.'], plaque: 'Fauteuil 2',
      heures: ['8 h', '8 h 30', '9 h', '9 h 30', '10 h', '10 h 30', '11 h', '11 h 30', '12 h'],
    },
    {
      id: 'famille', images: 198,
      sousTitre: "La famille repart *sans rien d'écrit*.",
      etiquette: 'Aucun document pour la famille', etiquetteA: 3.0,
      panneau: 'HÔPITAL DE JOUR',
      questions: ['Prochaine cure ?', 'Quel examen ?', "Et s'il a de la fièvre ?"],
    },
  ],
  sousTitreA: 0.43,                       // apparition du sous-titre (s après le début de la vignette)
  liste: {
    images: 480,
    titre: "Aujourd'hui, à l'hôpital de jour :",
    colonnes: [
      ["Registre papier : l'information est difficile à trouver",
        'Historique éparpillé dans les archives',
        'Informations critiques invisibles',
        "Temps perdu pour le patient et pour l'équipe",
        'Données de surveillance jamais enregistrées'],
      ['Aucun partage entre soignants',
        'Dose recalculée à la main',
        'Contrôles et prélèvements oubliés',
        'Planning tenu à la main',
        'Aucun document pour la famille'],
    ],
    pastille: ['Temps perdu', "Risque d'erreur", "Aucun suivi de l'évolution du patient"],
    // minutage en images depuis le noir d'entrée (relevé sur l'original)
    titreA: 12, ligneA: 38, ligneEcart: 26, pastilleApres: 48, fondEntree: 14, fondSortie: 17,
  },
};

/* ---------------------------------------------------------------- outils */
const W = 1920, H = 1080, IPS = CONFIG.ips;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeSine = x => -(Math.cos(Math.PI * x) - 1) / 2;
const back = (x, s) => { const c3 = s + 1; return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const r1 = x => Math.round(x * 10) / 10;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const mesure = document.createElement('canvas').getContext('2d');
function largeur(txt, taille, italique) {
  mesure.font = `${italique ? 'italic ' : ''}700 ${taille}px Inter`;
  return mesure.measureText(txt).width;
}
let NUM = 0;
const uid = p => p + (NUM++);

/* pseudo-hasard reproductible */
function hasard(graine) {
  let s = graine >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* entrée glissée avec léger rebond (étiquettes, lignes de la liste) */
function glisse(t, t0, amp) {
  const p = clamp((t - t0) / 0.5);
  return { o: clamp((t - t0) / 0.27), dx: -amp * (1 - back(p, 3.2)) };
}
/* apparition « pop » (bulles, cartes) */
function pop(t, t0, d = 0.35) {
  const p = clamp((t - t0) / d);
  return { o: clamp((t - t0) / (d * 0.6)), s: 0.6 + 0.4 * back(p, 2.2) };
}
function cligne(t, ph) { const p = (t + ph) % 3.7; return p < 0.13 ? Math.sin(p / 0.13 * Math.PI) : 0; }
function souffle(t, ph) { return 1.6 * Math.sin(2 * Math.PI * (t / 3.2) + ph); }

/* ---------------------------------------------------------------- couleurs (relevées sur l'original) */
const C = {
  rim: '#fb9a32', orange: '#fd9737', rouge: '#e03a36', rougeChiffre: '#e33839',
  tunique: '#29a59a', tuniqueOmbre: '#1f8a80',
  foulard: '#c5946c', foulardOmbre: '#a77b57',
  robe: '#7a4867', robeOmbre: '#5e3851',
  maillot: '#f0b139', maillotOmbre: '#d39a2c',
  fauteuil: '#3f69a0', fauteuilDos: '#4a6e98', fauteuilBase: '#27426a', fauteuilAccoudoir: '#5a7ea8',
  papier: '#f1ead8', encre: '#24316c', encreRouge: '#c0262b',
  cadreFenetre: '#2d2317', metal: '#b9c1c7', metalOmbre: '#7f8a92',
};
const K = (m, c) => (m === 'rim' ? C.rim : c);

/* ---------------------------------------------------------------- décor */
function lueur(x, y, rx, ry, couleur, op) {
  const id = uid('l');
  return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${couleur}" stop-opacity="${op}"/>` +
    `<stop offset="0.55" stop-color="${couleur}" stop-opacity="${op * 0.45}"/>` +
    `<stop offset="1" stop-color="${couleur}" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
}
function mur(o = {}) {
  const sol = o.sol || 880;
  let s = `<defs>
    <linearGradient id="murH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#152c33"/><stop offset="1" stop-color="#203c3d"/></linearGradient>
    <linearGradient id="murB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a3233"/><stop offset="1" stop-color="#1e3535"/></linearGradient>
    <linearGradient id="solG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1213"/><stop offset="1" stop-color="#05090a"/></linearGradient>
    <radialGradient id="vitre" cx="0.55" cy="0.5" r="0.75"><stop offset="0" stop-color="#f5bf72"/><stop offset="0.6" stop-color="#e2a660"/><stop offset="1" stop-color="#bf884c"/></radialGradient>
    <radialGradient id="vitreS" cx="0.55" cy="0.5" r="0.75"><stop offset="0" stop-color="#d49a55"/><stop offset="0.6" stop-color="#bb8549"/><stop offset="1" stop-color="#9c6d3c"/></radialGradient>
  </defs>`;
  s += `<rect x="0" y="0" width="${W}" height="664" fill="url(#murH)"/>`;
  s += `<rect x="0" y="671" width="${W}" height="${sol - 671}" fill="url(#murB)"/>`;
  // lumière bleu-vert du bas du mur, au centre
  s += lueur(960, 780, 1000, 430, '#4f8a85', 0.32);
  (o.lueurs || []).forEach(l => { s += lueur(l[0], l[1], l[2], l[3], l[4] || '#ffad5c', l[5] == null ? 0.16 : l[5]); });
  // cimaise
  s += `<rect x="0" y="663" width="${W}" height="9" fill="#3a5a5b" opacity="0.8"/>`;
  s += `<rect x="0" y="663" width="${W}" height="2" fill="#3c5a5b" opacity="0.5"/>`;
  return s;
}
function sol(o = {}) {
  const y = o.sol || 880;
  return `<rect x="-100" y="${y}" width="${W + 200}" height="${H - y + 100}" fill="url(#solG)"/>` +
    `<rect x="-100" y="${y}" width="${W + 200}" height="6" fill="#05080b"/>`;
}
function fenetre(x, y, w, h, sombre) {
  const b = 12, pw = (w - 3 * b) / 2, ph = (h - 4 * b) / 3;
  let s = lueur(x + w / 2, y + h / 2, w * 2.0, h * 1.05, '#ffaa55', 0.15);
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.cadreFenetre}"/>`;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    s += `<rect x="${r1(x + b + i * (pw + b))}" y="${r1(y + b + j * (ph + b))}" width="${r1(pw)}" height="${r1(ph)}" fill="url(#${sombre ? 'vitreS' : 'vitre'})"/>`;
  }
  return s;
}
function vignettage() {
  return `<defs><radialGradient id="vig" cx="0.5" cy="0.47" r="0.72"><stop offset="0.5" stop-color="#000" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="#000" stop-opacity="0.42"/></radialGradient></defs><rect x="0" y="0" width="${W}" height="${H}" fill="url(#vig)"/>`;
}

/* ---------------------------------------------------------------- personnages
   Silhouettes noires, vêtements en aplats, liseré orange : chaque
   personnage est dessiné deux fois, d'abord en orange décalé vers
   la lumière (mode 'rim'), puis normalement par-dessus.            */
function perso(fn, o) {
  const s = o.s || 1, f = o.flip ? -1 : 1, d = o.rim == null ? 1 : o.rim;
  const tr = (dx, dy) => `translate(${r1(o.x + dx)} ${r1(o.y + dy)}) scale(${f * s} ${s})`;
  return `<g transform="${tr(d * 7 * s, -2 * s)}">${fn('rim', o)}</g><g transform="${tr(0, 0)}">${fn('n', o)}</g>`;
}
const ligne = pts => 'M' + pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join(' L');
function membre(m, pts, ep, c = '#000') {
  return `<path d="${ligne(pts)}" stroke="${K(m, c)}" stroke-width="${ep}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
}
function visage(m, o, cx, cy, r, sourcilsDefaut) {
  if (m === 'rim') return '';
  const e = o.expr || 'sourire', g = (o.regard == null ? 1 : o.regard) * r * 0.13, gy = (o.regardY || 0) * r * 0.1;
  const bl = o.blink || 0, ex = r * 0.31, ey = -r * 0.02 + gy;
  const er = r * (e === 'surpris' ? 0.135 : 0.115);
  let s = '';
  for (const sx of [-1, 1]) s += `<ellipse cx="${r1(cx + sx * ex + g)}" cy="${r1(cy + ey)}" rx="${r1(er)}" ry="${r1(er * (1 - 0.88 * bl))}" fill="#fff"/>`;
  const st = `stroke="#fff" stroke-linecap="round" fill="none"`;
  const by = cy + ey - r * 0.25;
  if (e === 'surpris') {
    for (const sx of [-1, 1]) s += `<path d="M${r1(cx + sx * ex + g - r * 0.17)} ${r1(by - r * 0.04)} Q${r1(cx + sx * ex + g)} ${r1(by - r * 0.16)} ${r1(cx + sx * ex + g + r * 0.17)} ${r1(by - r * 0.04)}" ${st} stroke-width="${r1(r * 0.065)}"/>`;
    s += `<ellipse cx="${r1(cx + g)}" cy="${r1(cy + r * 0.42 + gy)}" rx="${r1(r * 0.1)}" ry="${r1(r * 0.12)}" ${st} stroke-width="${r1(r * 0.065)}"/>`;
  } else if (e === 'inquiet') {
    for (const sx of [-1, 1]) s += `<path d="M${r1(cx + sx * ex + g - sx * r * 0.18)} ${r1(by + r * 0.02)} L${r1(cx + sx * ex + g + sx * r * 0.16)} ${r1(by + r * 0.08)}" ${st} stroke-width="${r1(r * 0.065)}" transform="rotate(0)"/>`;
    s += `<path d="M${r1(cx + g - r * 0.1)} ${r1(cy + r * 0.45 + gy)} Q${r1(cx + g)} ${r1(cy + r * 0.39 + gy)} ${r1(cx + g + r * 0.1)} ${r1(cy + r * 0.45 + gy)}" ${st} stroke-width="${r1(r * 0.06)}"/>`;
  } else if (e === 'neutre' || e === 'concentre') {
    if (sourcilsDefaut || e === 'concentre') {
      for (const sx of [-1, 1]) {
        const y2 = e === 'concentre' ? by + r * 0.04 : by;
        s += `<path d="M${r1(cx + sx * ex + g - r * 0.18)} ${r1(sx < 0 ? by : y2)} L${r1(cx + sx * ex + g + r * 0.18)} ${r1(sx < 0 ? y2 : by)}" ${st} stroke-width="${r1(r * 0.07)}"/>`;
      }
    }
    s += `<path d="M${r1(cx + g - r * 0.07)} ${r1(cy + r * 0.48 + gy)} L${r1(cx + g + r * 0.07)} ${r1(cy + r * 0.48 + gy)}" ${st} stroke-width="${r1(r * 0.075)}"/>`;
  } else { // sourire
    if (sourcilsDefaut) for (const sx of [-1, 1]) s += `<path d="M${r1(cx + sx * ex + g - r * 0.18)} ${r1(by)} L${r1(cx + sx * ex + g + r * 0.18)} ${r1(by)}" ${st} stroke-width="${r1(r * 0.07)}"/>`;
    s += `<path d="M${r1(cx + g - r * 0.15)} ${r1(cy + r * 0.36 + gy)} Q${r1(cx + g)} ${r1(cy + r * 0.5 + gy)} ${r1(cx + g + r * 0.16)} ${r1(cy + r * 0.34 + gy)}" ${st} stroke-width="${r1(r * 0.075)}"/>`;
  }
  return s;
}

/* infirmière debout, tournée vers la droite, origine entre les pieds */
function infirmiere(m, o) {
  const b = o.b || 0;
  const A = o.brasArriere || [[-44, -382 + b], [-56, -292 + b], [-58, -210 + b]];
  const F = o.brasAvant || [[46, -382 + b], [58, -292 + b], [60, -210 + b]];
  let s = '';
  s += membre(m, [[-13, -200], [-16, -2]], 22) + membre(m, [[13, -200], [17, -2]], 22);
  s += membre(m, A, 19);
  s += manche(m, A, C.tunique);
  s += `<rect x="-8" y="${-412 + b}" width="16" height="32" fill="${K(m, '#000')}"/>`;
  s += `<path d="M-46 ${-394 + b} Q-58 ${-392 + b} -58 ${-376 + b} L-53 -188 L53 -188 L58 ${-376 + b} Q58 ${-392 + b} 46 ${-394 + b} Q0 ${-384 + b} -46 ${-394 + b} Z" fill="${K(m, C.tunique)}"/>`;
  if (m !== 'rim') {
    s += `<path d="M2 ${-384 + b} L2 -196" stroke="${C.tuniqueOmbre}" stroke-width="3"/>`;
    s += `<rect x="16" y="${-356 + b}" width="21" height="30" rx="4" fill="#f4f4f2"/>`;
  }
  s += `<circle cx="-50" cy="${-520 + b}" r="25" fill="${K(m, '#000')}"/>`;
  s += `<circle cx="0" cy="${-478 + b}" r="71" fill="${K(m, '#000')}"/>`;
  s += visage(m, o, 0, -478 + b, 71, true);
  s += membre(m, F, 19);
  s += manche(m, F, C.tunique);
  if (o.tient) s += o.tient(m);
  return s;
}
function manche(m, pts, c) {
  const [a, e] = pts, f = 0.38;
  const p = [a[0] + (e[0] - a[0]) * f, a[1] + (e[1] - a[1]) * f];
  return `<path d="${ligne([a, p])}" stroke="${K(m, c)}" stroke-width="32" stroke-linecap="round" fill="none"/>`;
}

/* mère debout (foulard beige, robe violette), tournée vers la droite */
function mere(m, o) {
  const b = o.b || 0, ph = o.marche;
  const foulard = o.foulard || C.foulard, robe = o.robe || C.robe;
  let pg = [-22, 0], pd = [18, 0];
  if (ph != null) { const a = Math.sin(ph); pg = [-4 + a * 26, -Math.max(0, a) * 6]; pd = [0 - a * 26, -Math.max(0, -a) * 6]; }
  let s = '';
  s += membre(m, [[pg[0], -48], [pg[0], pg[1] - 2]], 19) + membre(m, [[pd[0], -48], [pd[0], pd[1] - 2]], 19);
  const A = o.brasArriere || [[-52, -322 + b], [-62, -250 + b], [-64, -180 + b]];
  s += membre(m, A, 13);
  const sw = ph != null ? Math.sin(ph) * 4 : 0;
  s += `<path d="M-52 ${-347 + b} Q-56 ${-347 + b} -57 ${-340 + b} L${-87 + sw} -44 L${86 + sw} -44 L60 ${-340 + b} Q59 ${-347 + b} 54 ${-347 + b} Z" fill="${K(m, robe)}"/>`;
  if (m !== 'rim') s += `<path d="M-4 ${-330 + b} L${-6 + sw / 2} -110" stroke="${C.robeOmbre}" stroke-width="3" stroke-linecap="round"/>`;
  s += `<path d="M-91 ${-345 + b} L-91 ${-478 + b} A91 91 0 0 1 91 ${-478 + b} L91 ${-345 + b} Z" fill="${K(m, foulard)}"/>`;
  if (m !== 'rim') s += `<path d="M-91 ${-345 + b} L-91 ${-478 + b} A91 91 0 0 1 -20 ${-566 + b} A110 110 0 0 0 -70 ${-440 + b} L-74 ${-345 + b} Z" fill="#000" opacity="0.08"/>`;
  s += `<circle cx="4" cy="${-466 + b}" r="62" fill="${K(m, '#000')}"/>`;
  s += visage(m, o, 4, -466 + b, 62, false);
  const F = o.brasAvant || [[52, -322 + b], [64, -250 + b], [66, -182 + b]];
  s += membre(m, F, 13);
  s += `<circle cx="${F[F.length - 1][0]}" cy="${F[F.length - 1][1]}" r="9" fill="${K(m, '#000')}"/>`;
  return s;
}

/* enfant debout (Adam : maillot jaune, cheveux en épis), tourné vers la droite */
function enfant(m, o) {
  const b = o.b || 0, ph = o.marche;
  const maillot = o.maillot || C.maillot;
  let lg = [[-9, -150], [-11, -2]], ld = [[9, -150], [12, -2]];
  if (ph != null) { const a = Math.sin(ph) * 0.42; lg = [[-4, -150], [-4 + Math.sin(a) * 150, -150 + Math.cos(a) * 150]]; ld = [[4, -150], [4 - Math.sin(a) * 150, -150 + Math.cos(a) * 150]]; }
  let s = '';
  s += membre(m, lg, 16) + membre(m, ld, 16);
  const A = o.brasArriere || [[-30, -262 + b], [-38, -205 + b], [-40, -152 + b]];
  s += membre(m, A, 13);
  s += `<rect x="-6" y="${-292 + b}" width="12" height="20" fill="${K(m, '#000')}"/>`;
  s += `<path d="M-30 ${-276 + b} Q-38 ${-276 + b} -38 ${-266 + b} L-36 -150 L36 -150 L38 ${-266 + b} Q38 ${-276 + b} 30 ${-276 + b} Z" fill="${K(m, maillot)}"/>`;
  if (o.fille) {
    s += `<circle cx="-56" cy="${-366 + b}" r="17" fill="${K(m, '#000')}"/><circle cx="52" cy="${-372 + b}" r="15" fill="${K(m, '#000')}"/>`;
  } else {
    s += `<path d="M-34 ${-378 + b} L-27 ${-412 + b} L-15 ${-388 + b} L-7 ${-420 + b} L4 ${-392 + b} L14 ${-422 + b} L22 ${-388 + b} Z" fill="${K(m, '#000')}"/>`;
  }
  s += `<circle cx="0" cy="${-338 + b}" r="58" fill="${K(m, '#000')}"/>`;
  s += visage(m, o, 0, -338 + b, 58, false);
  const F = o.brasAvant || [[30, -262 + b], [40, -205 + b], [42, -152 + b]];
  s += membre(m, F, 13);
  return s;
}

/* mère assise (scène de perfusion), origine = hanche */
function mereAssise(m, o) {
  const b = o.b || 0;
  let s = '';
  s += membre(m, [[112, 20], [108, 104]], 19);
  s += `<path d="M-68 ${-142 + b} L48 ${-142 + b} L56 2 L-74 2 Z" fill="${K(m, o.robe || C.robe)}"/>`;
  s += `<path d="M-66 -38 L118 -38 Q146 -38 146 -6 L144 86 Q144 104 124 104 L102 104 Q90 104 90 86 L92 18 L-66 18 Z" fill="${K(m, o.robe || C.robe)}"/>`;
  if (m !== 'rim') s += `<path d="M-6 ${-128 + b} L-8 -40" stroke="${C.robeOmbre}" stroke-width="3" stroke-linecap="round"/>`;
  s += membre(m, [[-48, -126 + b], [-20, -60 + b], [8, -28]], 13);
  s += `<circle cx="8" cy="-26" r="10" fill="${K(m, '#000')}"/>`;
  s += `<path d="M-92 ${-140 + b} L-92 ${-268 + b} A91 91 0 0 1 90 ${-268 + b} L90 ${-140 + b} Z" fill="${K(m, o.foulard || C.foulardOmbre)}"/>`;
  s += `<circle cx="-4" cy="${-262 + b}" r="62" fill="${K(m, '#000')}"/>`;
  s += visage(m, o, -4, -262 + b, 62, false);
  s += `<rect x="96" y="100" width="34" height="16" rx="8" fill="${K(m, '#000')}"/>`;
  return s;
}

/* Adam assis dans le fauteuil, origine = hanche */
function enfantAssis(m, o) {
  const b = o.b || 0;
  let s = '';
  s += `<rect x="-6" y="${-128 + b}" width="12" height="22" fill="${K(m, '#000')}"/>`;
  s += `<path d="M-26 ${-112 + b} Q-34 ${-112 + b} -32 ${-100 + b} L-28 4 L42 4 L36 ${-100 + b} Q34 ${-112 + b} 26 ${-112 + b} Z" fill="${K(m, o.maillot || C.maillot)}"/>`;
  s += membre(m, [[22, -100 + b], [50, -50 + b], [86, -12]], 13);
  if (!o.fille) s += `<path d="M-36 ${-212 + b} L-29 ${-246 + b} L-17 ${-222 + b} L-9 ${-254 + b} L2 ${-226 + b} L12 ${-256 + b} L20 ${-222 + b} Z" fill="${K(m, '#000')}"/>`;
  s += `<circle cx="-2" cy="${-172 + b}" r="58" fill="${K(m, '#000')}"/>`;
  s += visage(m, o, -2, -172 + b, 58, false);
  return s;
}

/* ---------------------------------------------------------------- accessoires */
function fauteuil(x, y) { // x,y = coin avant gauche du dossier en bas (repère de la scène de perfusion : 0,0)
  return `<g transform="translate(${x} ${y})">
    <path d="M-2 0 L-112 -350 Q-122 -384 -88 -392 L-60 -398 Q-30 -402 -22 -372 L70 0 Z" fill="${C.fauteuilDos}"/>
    <rect x="0" y="40" width="310" height="112" rx="10" fill="${C.fauteuilBase}"/>
    <rect x="-14" y="-6" width="344" height="56" rx="24" fill="${C.fauteuil}"/>
    <rect x="186" y="-46" width="166" height="26" rx="12" fill="${C.fauteuilAccoudoir}"/>
  </g>`;
}
function pied(x, t, etiquette) { // pied à perfusion, x = axe
  const goutte = ((t * 1.1) % 1);
  return `<g>
    <rect x="${x - 40}" y="198" width="80" height="7" rx="3" fill="${C.metal}"/>
    <rect x="${x - 3}" y="198" width="6" height="690" fill="${C.metal}"/>
    <rect x="${x - 62}" y="882" width="124" height="8" rx="3" fill="${C.metal}"/>
    <rect x="${x - 54}" y="226" width="108" height="160" rx="18" fill="#cde2ea" fill-opacity="0.55" stroke="#dbe9ee" stroke-width="3"/>
    <rect x="${x - 46}" y="286" width="92" height="92" rx="12" fill="#ecc483"/>
    <rect x="${x - 49}" y="250" width="98" height="34" rx="5" fill="#fbfcfd"/>
    <text x="${x}" y="273" font-size="15" font-weight="700" fill="#1e3a5f" text-anchor="middle">${esc(etiquette)}</text>
    <rect x="${x - 7}" y="386" width="14" height="18" fill="#cfdfe6"/>
    <rect x="${x - 11}" y="402" width="22" height="50" rx="6" fill="#cfe0e8" fill-opacity="0.8"/>
    <circle cx="${x}" cy="${r1(410 + goutte * 30)}" r="3.5" fill="#f0a04b" opacity="${r1(1 - goutte * 0.6)}"/>
  </g>`;
}
function tubulure(x0, y0, x1, y1) {
  return `<path d="M${x0} ${y0} C${x0} ${y0 + 170} ${x0 - 40} ${y1 - 60} ${x1} ${y1}" stroke="#d3e6ec" stroke-width="3.5" fill="none" opacity="0.9"/>`;
}
function carte(x, y, w, h, rot, contenu, o = {}) {
  const f = o.fond || C.papier;
  return `<g transform="translate(${r1(x + w / 2)} ${r1(y + h / 2)}) rotate(${rot}) translate(${r1(-w / 2)} ${r1(-h / 2)})">
    <rect x="7" y="11" width="${w}" height="${h}" rx="6" fill="#000" opacity="0.32"/>
    <rect x="0" y="0" width="${w}" height="${h}" rx="6" fill="${f}"/>
    ${contenu}</g>`;
}
function bulle(x, y, txt, t0, t, taille = 34) { // bulle de pensée blanche
  if (t < t0) return '';
  const p = pop(t, t0), w = largeur(txt, taille) + 64, h = taille + 46;
  const id = uid('b');
  return `<g opacity="${r1(p.o * 100) / 100}" transform="translate(${x} ${y}) scale(${p.s.toFixed(3)})">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7f8f9"/><stop offset="1" stop-color="#e3e6e9"/></linearGradient></defs>
    <rect x="${r1(-w / 2)}" y="${r1(-h / 2)}" width="${r1(w)}" height="${h}" rx="26" fill="url(#${id})"/>
    <text x="0" y="${r1(taille * 0.36)}" font-size="${taille}" font-weight="700" fill="#1f2735" text-anchor="middle">${esc(txt)}</text></g>`;
}
function vague(x, y, w, rnd, amp = 5) { // gribouillis manuscrit
  let d = `M${r1(x)} ${r1(y)}`, cx = x;
  while (cx < x + w) { const s = 7 + rnd() * 6; cx += s; d += ` L${r1(cx)} ${r1(y + (rnd() - 0.5) * 2 * amp - amp * 0.3 * Math.sin(cx / 9))}`; }
  return d;
}

/* ---------------------------------------------------------------- incrustations (hors caméra) */
function sousTitre(txt, t, t0) {
  if (t < t0) return '';
  const p = clamp((t - t0) / 0.25), e = easeOut(p), s = 0.965 + 0.035 * e;
  const morceaux = txt.split('*').map((x, i) => ({ t: x, o: i % 2 === 1 })).filter(x => x.t);
  const plein = morceaux.map(x => x.t).join('');
  const w = largeur(plein, 46.3), bw = w + 74, x0 = W / 2 - bw / 2;
  const ts = morceaux.map(x => `<tspan fill="${x.o ? C.orange : '#fff'}">${esc(x.t)}</tspan>`).join('');
  return `<g opacity="${p.toFixed(3)}" transform="translate(960 962.5) scale(${s.toFixed(4)}) translate(-960 -962.5)">
    <rect x="${r1(x0)}" y="916" width="${r1(bw)}" height="93" rx="22" fill="#010304" fill-opacity="0.87"/>
    <text x="${r1(x0 + 36)}" y="978" font-size="46.3" font-weight="700" style="white-space:pre">${ts}</text></g>`;
}
function etiquette(txt, t, t0, y = 50) {
  if (t < t0) return '';
  const g = glisse(t, t0, 26);
  const w = largeur(txt, 32.2), bw = 14 + 40 + 13 + w + 40;
  return `<g opacity="${g.o.toFixed(3)}" transform="translate(${g.dx.toFixed(2)} 0)">
    <rect x="41.5" y="${y + 1.5}" width="${r1(bw - 3)}" height="61" rx="30.5" fill="#1e0b09" fill-opacity="0.93" stroke="#dc3732" stroke-width="3"/>
    <circle cx="74" cy="${y + 32}" r="20" fill="#df3632"/>
    <path d="M66.5 ${y + 24.5} L81.5 ${y + 39.5} M81.5 ${y + 24.5} L66.5 ${y + 39.5}" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/>
    <text x="107" y="${y + 42.5}" font-size="32.2" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
}
function compteur(n, t, tPop) {
  const apres = t >= tPop;
  const v = apres ? n : n - 1;
  const s = apres ? 1 + 0.13 * (1 - easeOut(clamp((t - tPop) / 0.5))) : 1;
  const base = 'Problèmes relevés : ';
  const w = largeur(base + v, 29), bw = w + 46, x0 = 1880 - bw;
  return `<g transform="translate(${r1(x0 + bw / 2)} 82) scale(${s.toFixed(4)}) translate(${r1(-x0 - bw / 2)} -82)">
    <rect x="${r1(x0)}" y="50" width="${r1(bw)}" height="64" rx="32" fill="#030a0c" fill-opacity="0.82"/>
    <text x="${r1(x0 + 21)}" y="92.5" font-size="29" font-weight="700" fill="#fff" style="white-space:pre">${esc(base)}<tspan fill="${C.rougeChiffre}">${v}</tspan></text></g>`;
}

/* ---------------------------------------------------------------- vignettes */
function camera(t, D) { const z = 1 + 0.0033 * D * easeSine(clamp(t / D)); return `translate(960 540) scale(${z.toFixed(5)}) translate(-960 -540)`; }

function vDose(t, V) {
  let s = mur({ lueurs: [[740, 420, 760, 540, '#ffae5e', 0.19], [1300, 430, 480, 400, '#ffae5e', 0.12]] });
  s += fenetre(105, 180, 260, 463);
  s += sol();
  // toise-balance
  const pulse = t > 0.7 && t < 1.2 ? 0.5 + 0.5 * Math.cos((t - 0.7) * 6 * Math.PI) : 1;
  s += `<g>
    <rect x="884" y="292" width="18" height="582" rx="4" fill="${C.metal}"/>
    ${Array.from({ length: 18 }, (_, i) => `<rect x="884" y="${310 + i * 30}" width="${i % 2 ? 7 : 11}" height="2.5" fill="${C.metalOmbre}"/>`).join('')}
    <rect x="716" y="${474}" width="186" height="11" rx="4" fill="#c7ced3"/>
    <rect x="640" y="866" width="262" height="18" rx="7" fill="#c9d0d6"/>
    <rect x="648" y="884" width="246" height="14" rx="5" fill="#7f8a92"/>
    <rect x="908" y="548" width="168" height="80" rx="12" fill="#0f1b21" stroke="${C.metal}" stroke-width="5"/>
    <text x="992" y="604" font-size="42" font-weight="700" fill="#e6f4ff" text-anchor="middle" opacity="${pulse.toFixed(2)}">${esc(V.balance)}</text>
  </g>`;
  const bA = souffle(t, 0.4), bM = souffle(t, 1.9), bI = souffle(t, 3.1);
  s += perso(mere, { x: 330, y: 925, b: bM, rim: 1, expr: 'sourire', blink: cligne(t, 1.1), regard: 1 });
  s += perso(enfant, { x: 770, y: 866, b: bA, rim: 1, expr: 'sourire', blink: cligne(t, 2.6), regard: 1 });
  // infirmière tournée vers Adam, tenant la feuille
  const feuille = m => m === 'rim' ? '' : `<g transform="translate(78 -330) rotate(-8)"><rect x="0" y="0" width="112" height="146" rx="3" fill="${C.papier}"/>
      <path d="M14 26 H92 M14 46 H80 M14 66 H94 M14 86 H70" stroke="#2b3a6b" stroke-width="4" stroke-linecap="round" opacity="0.6"/></g>`;
  s += perso(infirmiere, {
    x: 1290, y: 920, b: bI, rim: -1, flip: true, expr: 'neutre', blink: cligne(t, 0.3), regard: 0.8, regardY: 1.2,
    brasAvant: [[46, -382 + bI], [80, -300 + bI], [96, -300]], brasArriere: [[-44, -382 + bI], [-56, -292 + bI], [-58, -210 + bI]],
    tient: feuille,
  });
  // la feuille, en grand : dose écrite et calcul à refaire
  if (t >= 0.9) {
    const p = pop(t, 0.9), wr = clamp((t - 1.7) / 1.3);
    const wCalc = largeur(V.calcul, 40, true);
    const contenu = `<text x="34" y="74" font-size="40" font-weight="700" fill="${C.encre}">${esc(V.feuille)}</text>
      <path d="M34 98 H${r1(34 + largeur(V.feuille, 40))}" stroke="${C.encre}" stroke-width="2" opacity="0.25"/>
      <defs><clipPath id="ecr"><rect x="20" y="110" width="${r1(wr * (wCalc + 30))}" height="80"/></clipPath></defs>
      <text x="34" y="160" font-size="40" font-weight="700" font-style="italic" fill="${C.encreRouge}" clip-path="url(#ecr)">${esc(V.calcul)}</text>`;
    const cw = Math.max(wCalc, largeur(V.feuille, 40)) + 72;
    s += `<g opacity="${p.o.toFixed(3)}" transform="translate(1630 300) scale(${p.s.toFixed(3)}) translate(-1630 -300)">${carte(1630 - cw / 2, 196, cw, 206, -3, contenu)}</g>`;
  }
  return s;
}

function scenePerfusion(t, o) {
  let s = mur({ lueurs: [[1240, 400, 700, 500, '#ffae5e', 0.19], [480, 520, 520, 420, '#ffae5e', 0.12]] });
  s += fenetre(75, 186, 258, 426, true);
  s += sol();
  // chaise de la mère
  s += `<rect x="150" y="650" width="34" height="150" rx="8" fill="#22344e"/><rect x="156" y="790" width="8" height="112" fill="#141c22"/><rect x="270" y="790" width="8" height="112" fill="#141c22"/>`;
  s += perso(mereAssise, { x: 232, y: 790, b: souffle(t, 2.2), rim: 1, expr: o.exprMere || 'neutre', blink: cligne(t, 0.7), regard: 0.6 });
  s += fauteuil(560, 756);
  s += perso(enfantAssis, { x: 668, y: 750, b: souffle(t, 0.9), rim: 1, expr: o.exprEnfant || 'sourire', blink: cligne(t, 2.2), regard: 0.8 });
  s += `<rect x="732" y="734" width="28" height="14" rx="3" fill="#f4f6f7"/>`;
  s += pied(958, t, o.poche);
  s += tubulure(958, 452, 752, 740);
  return s;
}

function vPrelevement(t, V) {
  let s = scenePerfusion(t, { poche: V.poche });
  // chariot et plateau
  const alerte = t > 2.35 ? 0.5 + 0.5 * Math.sin((t - 2.35) * 2 * Math.PI * 1.2) : 0;
  s += `<g>
    <rect x="1530" y="708" width="10" height="160" fill="#8d979e"/><rect x="1760" y="708" width="10" height="160" fill="#8d979e"/>
    <rect x="1520" y="806" width="260" height="10" rx="3" fill="#a9b2b8"/>
    <circle cx="1535" cy="874" r="10" fill="#20282d"/><circle cx="1765" cy="874" r="10" fill="#20282d"/>
    <rect x="1500" y="690" width="300" height="20" rx="5" fill="#c6cdd2"/>
    <rect x="1508" y="680" width="284" height="12" rx="4" fill="#dfe4e7"/>
    ${alerte > 0 ? lueur(1600, 640, 70, 70, '#ff4a3a', 0.45 * alerte) : ''}
    <rect x="1560" y="656" width="84" height="26" rx="4" fill="#2f3b44"/>
    <rect x="1590" y="586" width="20" height="92" rx="9" fill="#e8f1f5" fill-opacity="0.35" stroke="#f1f6f8" stroke-width="3"/>
    <rect x="1586" y="578" width="28" height="18" rx="4" fill="#8f7fd1"/>
    <g transform="translate(1660 648) rotate(6)"><rect x="0" y="0" width="86" height="40" rx="3" fill="#f3e39a"/><path d="M10 14 H72 M10 27 H58" stroke="${C.encreRouge}" stroke-width="4" stroke-linecap="round"/></g>
  </g>`;
  // l'infirmière règle la perfusion, puis découvre le tube vide
  const tourne = t >= 2.3, bI = souffle(t, 1.3) + (tourne ? -8 * Math.exp(-(t - 2.3) * 7) * Math.sin((t - 2.3) * 18) : 0);
  const leve = clamp((2.2 - t) / 0.3);
  const brasF = tourne ? [[46, -382 + bI], [62, -300 + bI], [70, -222 + bI]]
    : [[46, -382 + bI], [104 + 10 * leve, -420 + bI - 30 * leve], [150 + 10 * leve, -490 - 30 * leve]];
  s += perso(infirmiere, {
    x: 1176, y: 920, b: bI, rim: -1, flip: !tourne, expr: tourne ? 'surpris' : 'neutre',
    blink: tourne ? 0 : cligne(t, 0.2), regard: tourne ? 1 : 0.6, regardY: tourne ? 0.8 : -1.5, brasAvant: brasF,
  });
  // le papillon, en grand
  if (t >= 1.7) {
    const p = pop(t, 1.7);
    const L = V.papillon;
    const contenu = `<text x="32" y="60" font-size="36" font-weight="700" font-style="italic" fill="${C.encre}">${esc(L[0])}</text>
      <text x="32" y="112" font-size="36" font-weight="700" font-style="italic" fill="${C.encreRouge}">${esc(L[1])}</text>
      <text x="32" y="160" font-size="36" font-weight="700" font-style="italic" fill="${C.encreRouge}">${esc(L[2])}</text>
      <path d="M${r1(32 + largeur('à prélever ', 36, true))} 122 H${r1(32 + largeur(L[1], 36, true))}" stroke="${C.encreRouge}" stroke-width="4" stroke-linecap="round"/>`;
    const cw = largeur(L[1], 36, true) + 70;
    s += `<g opacity="${p.o.toFixed(3)}" transform="translate(1620 300) scale(${p.s.toFixed(3)}) translate(-1620 -300)">${carte(1880 - cw - 20, 196, cw, 196, 2.5, contenu, { fond: '#f3e39a' })}</g>`;
  }
  return s;
}

function vPlanning(t, V) {
  let s = mur({ lueurs: [[1420, 420, 700, 500, '#ffae5e', 0.19], [560, 420, 700, 480, '#ffae5e', 0.1]] });
  s += sol();
  // plaque du fauteuil
  s += `<g><rect x="1188" y="300" width="196" height="58" rx="10" fill="#cdd1d5"/><text x="1286" y="339" font-size="27" font-weight="700" fill="#2a3a44" text-anchor="middle">${esc(V.plaque)}</text></g>`;
  // Adam dans le fauteuil 2, l'autre famille attend debout
  s += `<g transform="translate(1120 820) scale(0.86) translate(-560 -820)">` + fauteuil(560, 756) +
    perso(enfantAssis, { x: 668, y: 750, b: souffle(t, 0.9), rim: -1, expr: 'neutre', blink: cligne(t, 2.2), regard: 1 }) +
    `<rect x="732" y="734" width="28" height="14" rx="3" fill="#f4f6f7"/>` + pied(958, t, 'Biothérapie') + tubulure(958, 452, 752, 740) + `</g>`;
  s += perso(mere, { x: 1660, y: 925, b: souffle(t, 2.7), rim: -1, flip: true, expr: 'inquiet', blink: cligne(t, 1.5), regard: 1, foulard: '#5f7f9a', robe: '#3f6b5c',
    brasAvant: [[52, -322], [76, -262], [108, -226]] });
  s += perso(enfant, { x: 1790, y: 920, b: souffle(t, 0.2), rim: -1, flip: true, fille: true, maillot: '#e8846f', expr: 'inquiet', blink: cligne(t, 3.0), regard: 1, regardY: -1 });
  // l'agenda ouvert
  const rnd = hasard(7);
  let pages = `<rect x="-10" y="-10" width="900" height="640" rx="14" fill="#5c1b1e"/>
    <defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#efe6cf"/><stop offset="0.47" stop-color="#e2d6b8"/><stop offset="0.5" stop-color="#cbbd9c"/><stop offset="0.53" stop-color="#e2d6b8"/><stop offset="1" stop-color="#efe6cf"/></linearGradient></defs>
    <rect x="10" y="10" width="860" height="600" rx="4" fill="url(#pg)"/>`;
  const y0 = 92, dy = 56;
  for (let i = 0; i < 10; i++) pages += `<path d="M24 ${y0 + i * dy + 16} H426 M454 ${y0 + i * dy + 16} H856" stroke="#a9b6cc" stroke-width="2" opacity="0.6"/>`;
  pages += `<path d="M124 20 V600 M554 20 V600" stroke="#c9645f" stroke-width="2" opacity="0.55"/>`;
  pages += `<text x="40" y="62" font-size="26" font-weight="700" font-style="italic" fill="${C.encre}" opacity="0.85">Mardi</text>`;
  V.heures.forEach((h, i) => {
    const y = y0 + i * dy + 6;
    if (i === 2) return;
    pages += `<text x="32" y="${y}" font-size="22" font-weight="700" font-style="italic" fill="${C.encre}" opacity="0.8">${esc(h)}</text>`;
    pages += `<path d="${vague(140, y - 8, 110 + rnd() * 160, rnd)}" stroke="${rnd() < 0.25 ? '#b4302f' : '#2b3a6b'}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  });
  for (let i = 0; i < 10; i++) {
    const y = y0 + i * dy + 6;
    pages += `<path d="${vague(570, y - 8, 90 + rnd() * 200, rnd)}" stroke="${rnd() < 0.2 ? '#b4302f' : '#2b3a6b'}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  // la ligne de 9 h : surlignée, deux noms l'un sur l'autre
  const yl = y0 + 2 * dy + 6;
  const surl = clamp((t - 0.9) / 0.45);
  pages += `<rect x="16" y="${yl - 38}" width="${r1(412 * easeOut(surl))}" height="52" fill="#f2cf6a" opacity="0.45"/>`;
  pages += `<text x="28" y="${yl}" font-size="27" font-weight="700" font-style="italic" fill="${C.encre}">${esc(V.ligne)}</text>`;
  const xn = 28 + largeur(V.ligne, 27, true) + 44;
  pages += `<text x="${r1(xn)}" y="${yl}" font-size="31" font-weight="700" font-style="italic" fill="${C.encre}">${esc(V.noms[0])}</text>`;
  const ws = largeur(V.noms[1], 31, true), ecr = clamp((t - 1.35) / 0.6);
  pages += `<defs><clipPath id="ecr2"><rect x="${r1(xn - 10)}" y="${yl - 80}" width="${r1(ecr * (ws + 30))}" height="80"/></clipPath></defs>`;
  pages += `<text x="${r1(xn + 14)}" y="${yl - 25}" font-size="31" font-weight="700" font-style="italic" fill="${C.encreRouge}" transform="rotate(-5 ${r1(xn + 14)} ${yl - 25})" clip-path="url(#ecr2)">${esc(V.noms[1])}</text>`;
  const cer = clamp((t - 2.05) / 0.55), lc = 640;
  const ecx = xn + ws / 2 + 8, ecy = yl - 22;
  pages += `<ellipse cx="${r1(ecx)}" cy="${ecy}" rx="${r1(ws / 2 + 26)}" ry="48" fill="none" stroke="${C.rouge}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${lc}" stroke-dashoffset="${r1(lc * (1 - easeInOut(cer)))}" transform="rotate(-4 ${r1(ecx)} ${ecy})"/>`;
  s += `<g transform="translate(70 190) rotate(-1.5 440 310)"><rect x="4" y="16" width="900" height="640" rx="14" fill="#000" opacity="0.35"/>${pages}</g>`;
  return s;
}

function porte() {
  return `<g>
    <rect x="1432" y="386" width="258" height="492" fill="#0b1519"/>
    <defs><linearGradient id="pt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55797f"/><stop offset="1" stop-color="#466a72"/></linearGradient></defs>
    <rect x="1446" y="400" width="230" height="478" fill="url(#pt)"/>
    <rect x="1487" y="450" width="149" height="120" rx="4" fill="#9ca17f"/>
    <rect x="1626" y="635" width="30" height="10" rx="5" fill="#c9d0d4"/>
  </g>`;
}
function panneau(txt) {
  return `<g>
    <defs><linearGradient id="pn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e6e9ec"/><stop offset="1" stop-color="#c9ced3"/></linearGradient></defs>
    <rect x="1343" y="256" width="435" height="87" rx="9" fill="url(#pn)"/>
    <path d="M1385 272 H1401 V291 H1420 V307 H1401 V326 H1385 V307 H1366 V291 H1385 Z" fill="#cd322e"/>
    <text x="1438" y="313" font-size="35" font-weight="700" fill="#2a3a44">${esc(txt)}</text></g>`;
}

function vFamille(t, V) {
  const D = V.images / IPS;
  const xm = 1235 - 92 * t;            // la mère avance vers la gauche
  const ph = t * 2 * Math.PI * 0.95;
  let s = mur({ lueurs: [[xm - 80, 480, 700, 520, '#ffae5e', 0.2]] });
  s += fenetre(105, 180, 260, 463) + fenetre(455, 180, 260, 463);
  s += panneau(V.panneau) + porte();
  s += sol();
  const bob = Math.abs(Math.sin(ph)) * 4;
  s += perso(enfant, { x: xm - 205, y: 920, b: -bob, rim: 1, flip: true, marche: ph + 1.2, expr: 'neutre', blink: cligne(t, 2.0), regard: 1,
    brasArriere: [[-30, -262 - bob], [-50, -240 - bob], [-65, -225 - bob]] });
  s += perso(mere, { x: xm, y: 925, b: -bob, rim: 1, flip: true, marche: ph, expr: 'inquiet', blink: cligne(t, 0.6), regard: 1,
    brasAvant: [[52, -322 - bob], [94, -262 - bob], [140, -230 - bob]] });
  // bulles de questions au-dessus de la mère
  const Q = V.questions, tq = [0.85, 1.55, 2.25];
  const hx = xm - 4, hy = 380;
  if (t >= tq[0] - 0.1) {
    const p = clamp((t - (tq[0] - 0.1)) / 0.25);
    s += `<g opacity="${p.toFixed(2)}"><circle cx="${r1(hx - 30)}" cy="${hy - 40}" r="11" fill="#eef0f2"/><circle cx="${r1(hx - 52)}" cy="${hy - 72}" r="16" fill="#eef0f2"/></g>`;
  }
  s += bulle(hx - 215, 262, Q[0], tq[0], t);
  s += bulle(hx + 205, 262, Q[1], tq[1], t);
  s += bulle(hx - 10, 166, Q[2], tq[2], t);
  void D;
  return s;
}

/* ---------------------------------------------------------------- liste refaite */
function croix(cx, cy, r) {
  const a = r * 0.36;
  return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="#df3632"/>` +
    `<path d="M${r1(cx - a)} ${r1(cy - a)} L${r1(cx + a)} ${r1(cy + a)} M${r1(cx + a)} ${r1(cy - a)} L${r1(cx - a)} ${r1(cy + a)}" stroke="#fff" stroke-width="${r1(r * 0.21)}" stroke-linecap="round"/>`;
}
function liste(f) {
  const L = CONFIG.liste, t = f / IPS;
  let s = `<defs><radialGradient id="fl" cx="960" cy="0" r="1060" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#2d1010"/><stop offset="0.45" stop-color="#1b0e0e"/><stop offset="0.9" stop-color="#0d0b0c"/><stop offset="1" stop-color="#0b0b0b"/></radialGradient></defs>
    <rect x="0" y="0" width="${W}" height="${H}" fill="#090a0a"/><rect x="0" y="0" width="${W}" height="${H}" fill="url(#fl)"/>`;
  const ot = clamp((f - L.titreA) / 10);
  if (ot > 0) s += `<text x="960" y="149" font-size="62.5" font-weight="700" fill="#fff" text-anchor="middle" opacity="${ot.toFixed(3)}">${esc(L.titre)}</text>`;
  // mise en page : deux colonnes centrées
  let taille = 37;
  const larg = col => Math.max(...col.map(x => largeur(x, taille)));
  const total = () => 2 * (taille * 1.18 + taille * 0.6) + larg(L.colonnes[0]) + larg(L.colonnes[1]) + 70;
  while (total() > 1780 && taille > 30) taille -= 0.5;
  const ic = taille * 1.18, gap = taille * 0.6, cg = 70;
  const xs0 = (W - total()) / 2, xs1 = xs0 + ic + gap + larg(L.colonnes[0]) + cg;
  let k = 0;
  L.colonnes.forEach((col, c) => col.forEach((txt, i) => {
    const t0 = (L.ligneA + k * L.ligneEcart) / IPS; k++;
    if (t < t0) return;
    const g = glisse(t, t0, 12), x = (c ? xs1 : xs0) + g.dx, y = 262 + i * 100;
    s += `<g opacity="${g.o.toFixed(3)}">${croix(x + ic / 2, y, ic / 2)}<text x="${r1(x + ic + gap)}" y="${r1(y + taille * 0.36)}" font-size="${taille}" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
  }));
  const fp = L.ligneA + (k - 1) * L.ligneEcart + L.pastilleApres;
  const op = clamp((f - fp) / 14);
  if (op > 0) {
    const sep = '  ·  ', txt = L.pastille.join(sep), w = largeur(txt, 40), bw = w + 84;
    s += `<g opacity="${op.toFixed(3)}"><rect x="${r1(960 - bw / 2)}" y="850" width="${r1(bw)}" height="90" rx="45" fill="#2d1f0f" stroke="#ef9b4d" stroke-width="3"/>
      <text x="960" y="909.5" font-size="40" font-weight="700" fill="${C.orange}" text-anchor="middle" style="white-space:pre">${esc(txt)}</text></g>`;
  }
  return s;
}

/* ---------------------------------------------------------------- frise */
const SEG = (() => {
  const v = CONFIG.vignettes;
  const ajout = CONFIG.intertitre.images + v.reduce((a, x) => a + x.images, 0);
  return { ajout: { debut: 0, images: ajout }, liste: { debut: ajout, images: CONFIG.liste.images } };
})();
const DESSINS = { dose: vDose, prelevement: vPrelevement, planning: vPlanning, famille: vFamille };

function minutage() {
  const out = [{ nom: 'intertitre', debut: 0, images: CONFIG.intertitre.images }];
  let f = CONFIG.intertitre.images;
  CONFIG.vignettes.forEach((v, i) => { out.push({ nom: `vignette ${7 + i} (${v.id})`, debut: f, images: v.images }); f += v.images; });
  out.push({ nom: 'liste', debut: f, images: CONFIG.liste.images });
  return out;
}

function imageAjout(f) {
  const I = CONFIG.intertitre;
  if (f < I.images) {
    const t = f / IPS, a = Math.max(1 - f / 12, f >= I.images - 11 ? 1 - (I.images - f) / 12 : 0);
    const o = clamp((f - 12) / 12);
    return `<rect width="${W}" height="${H}" fill="#090a0f"/>` +
      (o > 0 ? `<text x="960" y="560.5" font-size="80" font-weight="700" fill="#fff" text-anchor="middle" opacity="${o.toFixed(3)}">${esc(I.texte)}</text>` : '') +
      `<rect width="${W}" height="${H}" fill="#000" opacity="${a.toFixed(4)}"/>` + (t < 0 ? '' : '');
  }
  let g = f - I.images;
  for (let i = 0; i < CONFIG.vignettes.length; i++) {
    const V = CONFIG.vignettes[i];
    if (g < V.images) {
      const t = g / IPS, D = V.images / IPS;
      const a = Math.max(1 - g / 12, V.images - g <= 11 ? 1 - (V.images - g) / 12 : 0);
      let s = `<g transform="${camera(t, D)}">${DESSINS[V.id](t, V)}</g>`;
      s += vignettage();
      s += etiquette(V.etiquette, t, V.etiquetteA);
      s += compteur(CONFIG.compteurAvant + 1 + i, t, V.etiquetteA);
      s += sousTitre(V.sousTitre, t, CONFIG.sousTitreA);
      s += `<rect width="${W}" height="${H}" fill="#000" opacity="${clamp(a).toFixed(4)}"/>`;
      return s;
    }
    g -= V.images;
  }
  return `<rect width="${W}" height="${H}" fill="#000"/>`;
}
function imageListe(f) {
  const L = CONFIG.liste;
  const a = Math.max(1 - f / L.fondEntree, L.images - f <= L.fondSortie ? 1 - (L.images - f) / (L.fondSortie + 1) : 0);
  return liste(f) + `<rect width="${W}" height="${H}" fill="#000" opacity="${clamp(a).toFixed(4)}"/>`;
}

const svg = document.getElementById('film');
window.SEGMENTS = SEG;
window.CONFIG = CONFIG;
window.minutage = minutage;
window.allerA = function (t) {
  NUM = 0;
  const f = Math.round(t * IPS);
  svg.innerHTML = f < SEG.liste.debut ? imageAjout(f) : imageListe(f - SEG.liste.debut);
  return f;
};
window.pret = Promise.all([
  document.fonts.load('700 46px Inter'), document.fonts.load('italic 700 40px Inter'),
]).then(() => document.fonts.ready).then(() => { window.allerA(0); return true; });
