/* =====================================================================
   HDJ — vidéo d’ouverture « mise en situation » (film.js)

   Tout le film est dessiné ici (SVG + quelques blocs HTML) et piloté par
   UNE variable de temps : window.allerA(t) place chaque élément dans
   l’état exact de l’instant t (secondes). Aucune animation ne tourne en
   temps réel : rendu image par image, déterministe (video/situation/rendre.js).

   Pour changer un texte, un chiffre, le prénom ou la durée d’une scène :
   modifier uniquement l’objet CONFIG ci-dessous (voir README.md).
   Typographie française : apostrophe ’, espace fine insécable ( )
   avant ; ? ! et dans « », espace insécable ( ) avant : et entre
   un nombre et son unité.
   ===================================================================== */
'use strict';

const CONFIG = {
  prenom: 'Adam',
  /* chiffres dessinés dans le décor */
  poids: '28 kg',
  poidsValeur: 28,
  registreLigne: '125 mg (25 kg)',
  calcul: '5 mg/kg × 28 kg = ',
  calculResultat: '140 mg',
  constantes: ['T° 36,8 °C', 'TA 100/60 mmHg', 'FC 88/min', 'SpO₂ 99 %'],
  reaction: 'Cure précédente : réaction pendant la perfusion',
  mention: 'Mise en situation fictive',
  semaines: 8,
  /* attente (minutes) : [scène, secondes après le début de la scène, minutes] ; l’horloge affiche 8 h 00 + attente */
  attente: [[0, 3.6, 0], [1, 3, 6], [2, 3, 12], [3, 3, 22], [4, 3, 30], [5, 6, 40]],
  seuilOrange: 30,            /* le chronomètre passe à l’orange au-delà */
  minutesPendantPerfusion: 15, /* l’horloge continue pendant la scène 6 (8 h 40 → 8 h 55) */
  /* scènes : durée (s) ; textes : l1, l2, a = apparition ligne 1, b = ligne 2, fin (négatif = avant la fin de scène) */
  scenes: [
    { id: 'arrivee', titre: 'Arrivée', duree: 9, transition: 'aucune',
      textes: [{ l1: '8 h 00. Hôpital de jour.', l2: '{prenom}, 9 ans, vient pour sa perfusion de biothérapie. Comme toutes les 8 semaines.', a: 2.3, b: 2.9 }] },
    { id: 'registre', titre: 'Le registre', duree: 15, transition: 'fondu',
      textes: [{ l1: 'Qu’est-ce qui est prévu aujourd’hui ?', l2: 'Protocole, dose, poids : dans un registre papier, page par page.', a: 0.8, b: 1.4 }] },
    { id: 'dose', titre: 'La dose', duree: 13, transition: 'fondu',
      textes: [{ l1: 'Il a grandi. La dose doit changer.', l2: '125 mg notés pour 25 kg. Aujourd’hui : 28 kg. Recalcul à la main.', a: 0.8, b: 1.4 }] },
    { id: 'archives', titre: 'Les archives', duree: 15, transition: 'glisse',
      textes: [{ l1: 'Et les cures précédentes ?', l2: 'Aux archives, dans un dossier de feuilles en désordre.', a: 0.9, b: 1.5 }] },
    { id: 'enfouie', titre: 'L’information enfouie', duree: 13, transition: 'fondu',
      textes: [{ l1: 'Une information critique, enfouie.', l2: '« Réaction lors de la cure précédente » : personne ne la voit.', a: 0.8, b: 5.9 }] },
    { id: 'attente', titre: 'L’attente', duree: 10, transition: 'partage',
      textes: [{ l1: 'Pendant ce temps, ils attendent.', l2: '40 minutes avant le début de la perfusion.', a: 0.7, b: 1.3 }] },
    { id: 'constantes', titre: 'Les constantes', duree: 15, transition: 'fondu',
      textes: [
        { l1: 'Des constantes prises avec soin…', l2: 'T° 36,8 °C · TA 100/60 mmHg · FC 88/min · SpO₂ 99 %', a: 0.7, b: 1.3, fin: 7.3 },
        { l1: '…notées sur une feuille volante.', l2: 'Enregistrées nulle part.', a: 7.8, b: 8.4 }] },
    { id: 'recommence', titre: 'Tout recommence', duree: 13, transition: 'fondu',
      textes: [{ l1: 'Qui peut retrouver ces informations ?', l2: 'Ni le médecin, ni l’équipe suivante. Dans 8 semaines, tout recommence.', a: 0.8, b: 1.4 }] },
    { id: 'constat', titre: 'Le constat', duree: 8, transition: 'fondu',
      mots: ['Temps perdu.', 'Risque d’erreur.', 'Aucun suivi.'],
      phrase: 'Le problème, ce n’est pas l’équipe. C’est le système.' },
    { id: 'question', titre: 'La question', duree: 5.5, transition: 'fondu',
      question: 'Et si toutes ces informations étaient au même endroit, accessibles en un clic, par toute l’équipe ?',
      questionLignes: 'Et si toutes ces informations\nétaient au même endroit, accessibles en un clic,\npar toute l’équipe ?' }
  ],
  /* repères numérotés ①–⑥ : scène, instant d’apparition (s après le début de la scène), point de départ à l’écran */
  pastilles: [
    { n: 1, scene: 1, a: 10.4, x: 1290, y: 430, sens: 'Chercher ce qui est prévu, page par page' },
    { n: 2, scene: 2, a: 10.7, x: 1655, y: 560, sens: 'Recalculer la dose à la main' },
    { n: 3, scene: 3, a: 11.4, x: 860, y: 300, sens: 'Aller aux archives pour les cures précédentes' },
    { n: 4, scene: 4, a: 9.2, x: 960, y: 440, sens: 'Une information critique enfouie' },
    { n: 5, scene: 6, a: 11.6, x: 1470, y: 560, sens: 'Des constantes notées, enregistrées nulle part' },
    { n: 6, scene: 7, a: 8.6, x: 1000, y: 300, sens: 'Personne ne retrouve rien, aucun suivi, tout recommence' }
  ]
};

/* ---------------- palette ---------------- */
const C = {
  vert: '#14332E', eau: '#1C9C8A', eauClair: '#D8EEE9', creme: '#F4F1EA', blanc: '#FFFFFF',
  mur: '#EFE9DE', murBas: '#E7E0D3', sol: '#DCD4C6', plinthe: '#CFC5B4',
  gris1: '#E6E0D5', gris2: '#CFC7B9', gris3: '#A89F92', gris4: '#7D766C', encre: '#2A3B37',
  bois: '#D2BE9F', boisFonce: '#B9A27F', kraft: '#C9B28E', papier: '#FFFDF7',
  orange: '#E8833A', rouge: '#C8402F'
};

/* ---------------- outils ---------------- */
const NS = 'http://www.w3.org/2000/svg';
function S(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
  if (parent) parent.appendChild(e);
  return e;
}
const G = (parent, attrs) => S('g', attrs, parent);
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const lin = (t, a, b) => borne((t - a) / (b - a), 0, 1);
const io = x => { x = borne(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const ioS = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
const sortie = x => { x = borne(x, 0, 1); return 1 - Math.pow(1 - x, 3); };
const entree = x => { x = borne(x, 0, 1); return x * x * x; };
const ressort = x => { x = borne(x, 0, 1); const c1 = 1.3, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const K = (t, a, b, f) => (f || io)(lin(t, a, b));
const mix = (a, b, k) => a + (b - a) * k;
const r2 = v => Math.round(v * 100) / 100;
function tr(e, x, y, s, r, sx) {
  s = s == null ? 1 : s;
  e.setAttribute('transform', `translate(${r2(x)},${r2(y)})${r ? ` rotate(${r2(r)})` : ''}${s !== 1 || (sx != null && sx !== 1) ? ` scale(${r2(sx == null ? s : sx * s) || 0.001},${r2(s) || 0.001})` : ''}`);
}
function op(e, o) {
  o = borne(o, 0, 1);
  const cache = o <= 0.002;
  if (cache) { if (e.style.display !== 'none') e.style.display = 'none'; return; }
  if (e.style.display === 'none') e.style.display = '';
  e.setAttribute('opacity', r2(o * 1000) / 1000);
}
function alea(graine) { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const txt = s => String(s).replace(/\{prenom\}/g, CONFIG.prenom);
/* interpolation par images-clés [[t, v], …] avec accélération douce entre deux clés */
function cle(t, cles, f) {
  if (t <= cles[0][0]) return cles[0][1];
  for (let i = 1; i < cles.length; i++) if (t <= cles[i][0]) { const k = (f || io)(lin(t, cles[i - 1][0], cles[i][0])); return mix(cles[i - 1][1], cles[i][1], k); }
  return cles[cles.length - 1][1];
}

/* ---------------- minutage (dérivé de CONFIG) ---------------- */
const SC = CONFIG.scenes;
let acc = 0;
SC.forEach((s, i) => { s.i = i; s.debut = acc; acc += s.duree; s.fin = acc; });
const DUREE = acc;
const debut = i => SC[i].debut;
const TEXTES = [];
SC.forEach(s => (s.textes || []).forEach(x => {
  const fin = x.fin == null ? s.duree - 0.45 : (x.fin < 0 ? s.duree + x.fin : x.fin);
  TEXTES.push({ scene: s.i, l1: txt(x.l1), l2: txt(x.l2 || ''), a: s.debut + x.a, b: s.debut + (x.b == null ? x.a + 0.6 : x.b), fin: s.debut + fin });
}));
/* attente en minutes à l’instant t */
const CLES_ATTENTE = CONFIG.attente.map(([s, d, m]) => [debut(s) + d, m]);
function attente(t) {
  const c = CLES_ATTENTE;
  if (t <= c[0][0]) return 0;
  for (let i = 1; i < c.length; i++) if (t <= c[i][0]) return mix(c[i - 1][1], c[i][1], lin(t, c[i - 1][0], c[i][0]));
  return c[c.length - 1][1];
}
function minutesHorloge(t) {
  const m = attente(t), s6 = SC[6];
  return m + (t > s6.debut ? CONFIG.minutesPendantPerfusion * io(lin(t, s6.debut, s6.fin)) : 0);
}

/* =====================================================================
   PERSONNAGES — formes simples, vus de profil (regard vers la droite ;
   dir = -1 pour la gauche). Origine : au sol, entre les pieds.
   ===================================================================== */
const TYPES = {
  adam: { cuisse: 58, tibia: 58, tronc: 94, larg: 62, tete: 31, cou: 6, bras: 46, avant: 42, epB: 16, epJ: 19, peau: '#C99272',
    haut: C.eau, hautOmbre: '#17806F', bas: '#2B4A45', basOmbre: '#223B37', chaussure: '#F4F1EA', cheveux: '#2C211C', coiffure: 'court', manche: 'longue', jupe: 0 },
  mere: { cuisse: 88, tibia: 92, tronc: 138, larg: 74, tete: 32, cou: 10, bras: 76, avant: 70, epB: 20, epJ: 22, peau: '#C68C68',
    haut: '#9C8877', hautOmbre: '#857262', bas: '#5F534A', basOmbre: '#4F443C', chaussure: '#3A332E', cheveux: '#3F5F59', coiffure: 'foulard', manche: 'longue', jupe: 70 },
  infirmiere: { cuisse: 90, tibia: 94, tronc: 136, larg: 70, tete: 32, cou: 10, bras: 74, avant: 68, epB: 19, epJ: 22, peau: '#D7A07A',
    haut: '#D9EEE9', hautOmbre: '#BFDDD6', bas: '#A9D2C9', basOmbre: '#93C2B8', chaussure: '#FFFFFF', cheveux: '#3B2A22', coiffure: 'chignon', manche: 'courte', jupe: 24, col: C.eau },
  infirmiere2: { cuisse: 90, tibia: 94, tronc: 134, larg: 70, tete: 31, cou: 10, bras: 74, avant: 68, epB: 19, epJ: 22, peau: '#B9805D',
    haut: '#D9EEE9', hautOmbre: '#BFDDD6', bas: '#A9D2C9', basOmbre: '#93C2B8', chaussure: '#FFFFFF', cheveux: '#5A4033', coiffure: 'queue', manche: 'courte', jupe: 24, col: C.eau },
  medecin: { cuisse: 96, tibia: 98, tronc: 146, larg: 78, tete: 33, cou: 11, bras: 80, avant: 74, epB: 20, epJ: 23, peau: '#B47A57',
    haut: '#FFFFFF', hautOmbre: '#E4E1DA', bas: '#4B514E', basOmbre: '#3E4441', chaussure: '#2E2A27', cheveux: '#77706A', coiffure: 'court', manche: 'longue', jupe: 92, trait: '#CFC8BB', chemise: '#2E5A52' },
  aide: { cuisse: 92, tibia: 96, tronc: 140, larg: 76, tete: 33, cou: 10, bras: 78, avant: 70, epB: 20, epJ: 23, peau: '#C48F6D',
    haut: '#E9E4F0', hautOmbre: '#D3CCE0', bas: '#B9B0CB', basOmbre: '#A69CBB', chaussure: '#FFFFFF', cheveux: '#2B2420', coiffure: 'court', manche: 'courte', jupe: 24, col: '#8E84A8' }
};

function capsule(parent, long, ep, fill, stroke) {
  const a = { x: -ep / 2, y: -ep / 2, width: ep, height: long + ep, rx: ep / 2, fill };
  if (stroke) { a.stroke = stroke; a['stroke-width'] = 2; }
  return S('rect', a, parent);
}

function perso(parent, type) {
  const P = TYPES[type];
  const L = P.cuisse + P.tibia;
  const g = G(parent), corps = G(g);
  const ombre = S('ellipse', { cx: 0, cy: 2, rx: P.larg * 0.8, ry: 7, fill: 'rgba(20,51,46,.10)' }, g);
  g.insertBefore(ombre, corps);
  const membre = (couleur, couleurBas, long1, long2, ep, pied, peauBas) => {
    const racine = G(corps), haut = G(racine);
    capsule(haut, long1, ep, couleur, P.trait);
    const genou = G(haut);
    capsule(genou, long2, ep * 0.92, peauBas || couleurBas, P.trait && !peauBas ? P.trait : null);
    let bout;
    if (pied) bout = S('rect', { x: -ep / 2 - 2, y: long2 - 4, width: ep + 16, height: 13, rx: 6.5, fill: pied }, genou);
    else bout = S('circle', { cx: 0, cy: long2 + 2, r: ep * 0.58, fill: P.peau }, genou);
    return { racine, haut, genou, long1, bout };
  };
  const brasLoin = membre(P.hautOmbre, P.manche === 'courte' ? P.peau : P.hautOmbre, P.bras, P.avant, P.epB, null, P.manche === 'courte' ? shade(P.peau, -0.12) : null);
  const jambeLoin = membre(P.basOmbre, P.basOmbre, P.cuisse, P.tibia, P.epJ, shade(P.chaussure, -0.12));
  const jambePres = membre(P.bas, P.bas, P.cuisse, P.tibia, P.epJ, P.chaussure);
  /* tronc */
  const tronc = G(corps);
  const w = P.larg, h = P.tronc, j = P.jupe;
  const rTop = w * 0.42;
  S('path', { d: `M ${-w / 2} ${j} L ${-w / 2} ${-h + rTop} Q ${-w / 2} ${-h} ${-w / 2 + rTop} ${-h} L ${w / 2 - rTop} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + rTop} L ${w / 2 + j * 0.12} ${j} Z`, fill: P.haut, stroke: P.trait || 'none', 'stroke-width': P.trait ? 2 : 0 }, tronc);
  if (P.chemise) S('path', { d: `M ${w / 2 - 20} ${-h + 4} L ${w / 2 - 2} ${-h + 4} L ${w / 2 - 2} ${-h + 58} Z`, fill: P.chemise }, tronc);
  if (P.col) S('path', { d: `M ${w / 2 - 24} ${-h + 2} L ${w / 2 - 6} ${-h + 30} L ${w / 2 - 2} ${-h + 2}`, fill: 'none', stroke: P.col, 'stroke-width': 4, 'stroke-linejoin': 'round' }, tronc);
  if (type === 'medecin') { /* stéthoscope discret */ S('path', { d: `M ${w / 2 - 26} ${-h + 2} Q ${w / 2 - 30} ${-h + 50} ${w / 2 - 12} ${-h + 64}`, fill: 'none', stroke: '#3F4744', 'stroke-width': 4, 'stroke-linecap': 'round' }, tronc); S('circle', { cx: w / 2 - 12, cy: -h + 66, r: 6, fill: '#3F4744' }, tronc); }
  if (type === 'adam') S('rect', { x: -w / 2 - 14, y: -h + 22, width: 22, height: 50, rx: 9, fill: '#E6A04A', opacity: 0 }, tronc); /* (sac non utilisé) */
  /* tête */
  const tete = G(corps);
  S('rect', { x: -P.tete * 0.28, y: -P.cou - 6, width: P.tete * 0.56, height: P.cou + 12, rx: 6, fill: shade(P.peau, -0.08) }, tete);
  const crane = G(tete);
  const r = P.tete;
  if (P.coiffure === 'foulard') {
    S('path', { d: `M ${-r * 1.12} ${-r * 0.9} Q ${-r * 1.15} ${-r * 2.25} ${r * 0.1} ${-r * 2.12} Q ${r * 1.2} ${-r * 2.0} ${r * 0.95} ${-r * 0.9} L ${r * 0.62} ${r * 0.1} L ${-r * 1.25} ${r * 0.55} Z`, fill: P.cheveux }, crane);
    S('ellipse', { cx: r * 0.28, cy: -r * 1.02, rx: r * 0.62, ry: r * 0.78, fill: P.peau }, crane);
  } else {
    S('circle', { cx: 0, cy: -r, r, fill: P.peau }, crane);
    if (P.coiffure === 'chignon') S('circle', { cx: -r * 0.95, cy: -r * 1.35, r: r * 0.46, fill: P.cheveux }, crane);
    if (P.coiffure === 'queue') S('path', { d: `M ${-r * 0.8} ${-r * 1.5} Q ${-r * 1.7} ${-r * 1.3} ${-r * 1.35} ${-r * 0.2} Q ${-r * 1.1} ${-r * 0.9} ${-r * 0.7} ${-r * 1.1} Z`, fill: P.cheveux }, crane);
    S('path', { d: `M ${r * 0.92} ${-r * 1.42} A ${r * 1.05} ${r * 1.05} 0 1 0 ${-r * 0.8} ${-r * 0.36} L ${-r * 0.34} ${-r * 0.74} Q ${-r * 0.05} ${-r * 1.3} ${r * 0.92} ${-r * 1.42} Z`, fill: P.cheveux }, crane);
    S('circle', { cx: -r * 0.12, cy: -r * 0.9, r: r * 0.15, fill: shade(P.peau, -0.1) }, crane); /* oreille */
  }
  const brasPres = membre(P.haut, P.manche === 'courte' ? P.peau : P.haut, P.bras, P.avant, P.epB, null, P.manche === 'courte' ? P.peau : null);
  const extra = G(corps); /* objets tenus (dessinés devant) */
  const etat = { L, P };
  function maj(p) {
    const s = p.s || 1, dir = p.dir || 1, sit = p.assis || 0;
    const marche = p.marche || 0, ph = p.phase || 0;
    const souffle = Math.sin((p.t || 0) * 2 * Math.PI / 3.6 + (p.dec || 0));
    const sw = 24 * marche;
    let cN = -sw * Math.sin(ph), cL = sw * Math.sin(ph);
    let tN = 30 * marche * Math.max(0, Math.sin(ph + 1.9)), tL = 30 * marche * Math.max(0, Math.sin(ph + 1.9 + Math.PI));
    cN = mix(cN, -90, sit) + (p.cuisseN || 0); cL = mix(cL, -86, sit) + (p.cuisseL || 0);
    tN = mix(tN, 90, sit) + (p.tibiaN || 0); tL = mix(tL, 86, sit) + (p.tibiaL || 0);
    const rebond = -3.2 * marche * Math.abs(Math.cos(ph));
    const hanche = -(L + 8) * (1 - sit) - (P.tibia + 10) * sit + rebond;
    tr(g, p.x, p.y, s, 0, dir);
    [jambePres, jambeLoin].forEach((m, i) => { tr(m.racine, i ? -4 : 5, hanche); tr(m.haut, 0, 0, 1, i ? cL : cN); tr(m.genou, 0, m.long1, 1, i ? tL : tN); });
    const resp = 1 + 0.012 * souffle * (1 - marche);
    tronc.setAttribute('transform', `translate(0,${r2(hanche)}) rotate(${r2(p.penche || 0)}) scale(1,${r2(resp * 1000) / 1000})`);
    const epaule = hanche - P.tronc * resp + P.epB * 0.75;
    const ang = p.penche || 0, rad = ang * Math.PI / 180;
    const ex = -Math.sin(rad) * (hanche - epaule) * -1, ey = epaule;
    const aN = (p.brasN || [0, 0]), aL = (p.brasL || [0, 0]);
    const balN = 18 * marche * Math.sin(ph), balL = -18 * marche * Math.sin(ph);
    tr(brasPres.racine, ex + 4, ey); tr(brasPres.haut, 0, 0, 1, aN[0] + balN); tr(brasPres.genou, 0, brasPres.long1, 1, aN[1] - 8 * marche);
    tr(brasLoin.racine, ex - 6, ey); tr(brasLoin.haut, 0, 0, 1, aL[0] + balL); tr(brasLoin.genou, 0, brasLoin.long1, 1, aL[1] - 8 * marche);
    const hautCou = hanche - P.tronc * resp;
    tr(tete, ex + 4 + (p.teteX || 0), hautCou - P.cou + 2 + 1.2 * souffle * (1 - marche), 1, (p.tete || 0) + ang * 0.6);
    tr(extra, ex, ey);
    etat.hanche = hanche; etat.epaule = ey;
  }
  /* position (dans le repère du personnage) de la main du bras proche */
  function main(p, loin) {
    const P2 = P, m = loin ? brasLoin : brasPres;
    void m;
    const a = (loin ? p.brasL : p.brasN) || [0, 0];
    const a1 = a[0] * Math.PI / 180, a2 = (a[0] + a[1]) * Math.PI / 180;
    const x = -Math.sin(a1) * P2.bras - Math.sin(a2) * (P2.avant + 2);
    const y = Math.cos(a1) * P2.bras + Math.cos(a2) * (P2.avant + 2);
    return { x, y };
  }
  return { g, maj, extra, P, L, etat, main, tronc };
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}
/* marche : position x(t) donnée par une fonction ; amplitude des pas selon la vitesse */
function marcheur(fx, t, pas) {
  const x = fx(t), dx = (fx(t + 0.05) - fx(t - 0.05)) / 0.1;
  const v = Math.abs(dx);
  return { x, marche: borne(v / 160, 0, 1), phase: x / pas * Math.PI, dir: dx };
}

/* =====================================================================
   DÉCOR — éléments réutilisés
   ===================================================================== */
function feuille(parent, w, h, graine, o) {
  o = o || {};
  const g = G(parent), R = alea(graine);
  S('rect', { x: 3, y: 5, width: w, height: h, rx: 4, fill: 'rgba(20,51,46,.10)' }, g);
  S('rect', { x: 0, y: 0, width: w, height: h, rx: 4, fill: o.fond || C.papier, stroke: '#E3DCCD', 'stroke-width': 1.5 }, g);
  const m = Math.max(6, w * 0.1);
  if (!o.vide) {
    S('rect', { x: m, y: m, width: w * 0.42, height: Math.max(3, h * 0.035), rx: 2, fill: '#B9B1A3' }, g);
    const n = o.lignes || Math.floor((h - 3 * m) / Math.max(7, h * 0.07));
    for (let i = 0; i < n; i++) {
      const y = m * 2 + Math.max(3, h * 0.035) + i * (h - 3 * m) / n;
      S('rect', { x: m, y, width: (w - 2 * m) * (0.45 + 0.55 * R()), height: Math.max(2, h * 0.018), rx: 1, fill: '#D4CDBF' }, g);
    }
  }
  return g;
}
function pile(parent, x, y, n, graine, w, h) {
  const g = G(parent), R = alea(graine);
  w = w || 150; h = h || 18;
  for (let i = 0; i < n; i++) {
    const dx = (R() - 0.5) * 14, rot = (R() - 0.5) * 5;
    const f = G(g, { transform: `translate(${x + dx},${y - i * 5.5}) rotate(${rot})` });
    S('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 2, fill: i % 2 ? '#FFFDF7' : '#F6F1E6', stroke: '#DDD5C5', 'stroke-width': 1.2 }, f);
  }
  return g;
}
function plante(parent, x, y, s) {
  const g = G(parent, { transform: `translate(${x},${y}) scale(${s})` });
  const feuilles = [[-40, -150, -30], [30, -170, 25], [-10, -200, -5], [55, -120, 50], [-60, -110, -55], [10, -140, 10]];
  feuilles.forEach(([fx, fy, r], i) => S('ellipse', { cx: 0, cy: fy / 2, rx: 18, ry: -fy / 2, fill: i % 2 ? '#5F9488' : '#77A99C', transform: `translate(${fx * 0.4},0) rotate(${r})` }, g));
  S('path', { d: 'M -42 -58 L 42 -58 L 34 0 L -34 0 Z', fill: '#C8B9A2' }, g);
  S('rect', { x: -46, y: -66, width: 92, height: 12, rx: 4, fill: '#B9A88E' }, g);
  return g;
}
function fauteuil(parent, x, y, s, couleur) {
  const g = G(parent, { transform: `translate(${x},${y}) scale(${s})` });
  const c = couleur || '#8FB0A8', c2 = shade(c, -0.15);
  S('rect', { x: -95, y: -14, width: 190, height: 14, rx: 7, fill: '#9A9489' }, g);
  S('rect', { x: -12, y: -80, width: 24, height: 70, fill: '#AFA89C' }, g);
  S('path', { d: 'M -120 -175 Q -150 -330 -105 -360 L -70 -360 Q -60 -260 -55 -175 Z', fill: c2 }, g);
  S('rect', { x: -130, y: -190, width: 230, height: 92, rx: 34, fill: c }, g);
  S('rect', { x: 70, y: -170, width: 70, height: 26, rx: 13, fill: c2 }, g);
  S('rect', { x: 60, y: -230, width: 80, height: 22, rx: 11, fill: c2 }, g);
  return g;
}
function potence(parent, x, y, s, poche) {
  const g = G(parent, { transform: `translate(${x},${y}) scale(${s})` });
  S('rect', { x: -40, y: -8, width: 80, height: 8, rx: 4, fill: '#9C968B' }, g);
  S('rect', { x: -3, y: -560, width: 6, height: 555, fill: '#B5AEA2' }, g);
  S('rect', { x: -40, y: -560, width: 80, height: 5, rx: 2.5, fill: '#B5AEA2' }, g);
  const r = { g };
  if (poche !== false) {
    r.poche = S('path', { d: 'M -32 -550 L 2 -550 Q 8 -548 8 -540 L 8 -470 Q 8 -452 -12 -452 Q -32 -452 -32 -470 Z', fill: poche === 'vide' ? 'rgba(255,255,255,.55)' : '#F7FBFA', stroke: '#C9D6D2', 'stroke-width': 2 }, g);
    if (poche !== 'vide') S('rect', { x: -28, y: -505, width: 32, height: 46, rx: 8, fill: '#DCEFEA' }, g);
    S('rect', { x: -16, y: -452, width: 8, height: 26, rx: 3, fill: '#E9F1EF', stroke: '#C9D6D2', 'stroke-width': 1.5 }, g);
    r.goutte = S('circle', { cx: -12, cy: -444, r: 2.6, fill: C.eau }, g);
  }
  return r;
}
function chaise(parent, x, y, s, dir) {
  const g = G(parent, { transform: `translate(${x},${y}) scale(${s * (dir || 1)},${s})` });
  S('rect', { x: -60, y: -112, width: 118, height: 16, rx: 6, fill: '#B49E80' }, g);
  S('rect', { x: -60, y: -260, width: 16, height: 160, rx: 6, fill: '#A58F70' }, g);
  S('rect', { x: -56, y: -100, width: 10, height: 100, fill: '#8F7C62' }, g);
  S('rect', { x: 44, y: -100, width: 10, height: 100, fill: '#8F7C62' }, g);
  return g;
}
function livreFerme(parent, x, y, w, h, ep) {
  const g = G(parent, { transform: `translate(${x},${y})` });
  S('rect', { x: 0, y: -ep, width: w, height: ep, rx: 3, fill: '#F1EBDD' }, g);
  for (let i = 1; i < ep / 4; i++) S('line', { x1: 4, x2: w - 2, y1: -i * 4, y2: -i * 4, stroke: '#DDD3C0', 'stroke-width': 1 }, g);
  S('rect', { x: -4, y: -ep - h, width: w + 6, height: h, rx: 4, fill: C.vert }, g);
  S('rect', { x: -4, y: 0, width: w + 6, height: 6, rx: 3, fill: '#0E2622' }, g);
  return g;
}
function bulle(parent, texte, taille) {
  const g = G(parent);
  const w = texte.length * taille * 0.56 + taille * 1.3, h = taille * 1.9;
  S('rect', { x: -w / 2 + 3, y: -h / 2 + 6, width: w, height: h, rx: h / 2, fill: 'rgba(20,51,46,.14)' }, g);
  S('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2, fill: '#FFFFFF' }, g);
  S('text', { x: 0, y: taille * 0.36, 'text-anchor': 'middle', 'font-size': taille, 'font-weight': 600, fill: C.vert, text: texte }, g);
  return g;
}
function pointQ(parent, taille) {
  const g = G(parent);
  S('circle', { cx: 2, cy: 5, r: taille * 0.62, fill: 'rgba(20,51,46,.12)' }, g);
  S('circle', { cx: 0, cy: 0, r: taille * 0.62, fill: '#FFFFFF', stroke: C.eau, 'stroke-width': 4 }, g);
  S('text', { x: 0, y: taille * 0.36, 'text-anchor': 'middle', 'font-size': taille, 'font-weight': 600, fill: C.eau, text: '?' }, g);
  return g;
}

/* =====================================================================
   SCÈNES — chacune : construire(racine) puis maj(u) avec u = t − début
   Caméra : chaque scène a un groupe « cam » (zoom/travelling) et des
   plans avec parallaxe.
   ===================================================================== */
const svg = document.getElementById('scene');
const defs = S('defs', {}, svg);
const fondFilm = S('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: C.creme }, svg);
const calqueScenes = G(svg);
const calqueHUD = G(svg);

function plans(racine, n) {
  const cam = G(racine), out = [];
  for (let i = 0; i < n; i++) out.push(G(cam));
  return { cam, plans: out };
}
/* caméra : centre (cx, cy) visé, zoom z ; parallaxe f par plan */
function camera(P, cx, cy, z, facteurs) {
  P.plans.forEach((g, i) => {
    const f = facteurs ? facteurs[i] : 1;
    const x = 960 - (960 + (cx - 960) * f) * z, y = 540 - (540 + (cy - 540) * f) * z;
    tr(g, x, y, z);
  });
}

const SCENES = [];
function scene(def) { SCENES.push(def); return def; }

/* ---------------------------------------------------------------------
   Scène 0 — Arrivée
   --------------------------------------------------------------------- */
scene({
  construire(R) {
    const P = this.P = plans(R, 3); const [fond, milieu, devant] = P.plans;
    S('rect', { x: -400, y: -300, width: 2800, height: 900, fill: C.mur }, fond);
    S('rect', { x: -400, y: 430, width: 2800, height: 170, fill: C.murBas }, fond);
    S('rect', { x: -400, y: 424, width: 2800, height: 8, fill: '#E0D8CA' }, fond);
    S('rect', { x: -400, y: 600, width: 2800, height: 700, fill: C.sol }, fond);
    S('rect', { x: -400, y: 592, width: 2800, height: 14, fill: C.plinthe }, fond);
    for (let i = 0; i < 9; i++) S('line', { x1: -400, x2: 2400, y1: 660 + i * i * 14, y2: 660 + i * i * 14, stroke: '#D5CCBD', 'stroke-width': 2 }, fond);
    /* fenêtre et lumière du matin */
    const lg = S('linearGradient', { id: 'vitre', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    S('stop', { offset: 0, 'stop-color': '#FFF9EA' }, lg); S('stop', { offset: 1, 'stop-color': '#F5E8CB' }, lg);
    S('rect', { x: 1390, y: 214, width: 340, height: 300, rx: 10, fill: '#FFFFFF' }, fond);
    S('rect', { x: 1404, y: 228, width: 312, height: 272, fill: 'url(#vitre)' }, fond);
    S('rect', { x: 1556, y: 228, width: 8, height: 272, fill: '#FFFFFF' }, fond);
    S('rect', { x: 1404, y: 360, width: 312, height: 8, fill: '#FFFFFF' }, fond);
    const lum = S('linearGradient', { id: 'lumiere', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    S('stop', { offset: 0, 'stop-color': '#FFF4DA', 'stop-opacity': 0.9 }, lum); S('stop', { offset: 1, 'stop-color': '#FFF4DA', 'stop-opacity': 0 }, lum);
    this.rayons = S('path', { d: 'M 1404 500 L 1716 500 L 1520 980 L 1010 980 Z', fill: 'url(#lumiere)', opacity: 0.45 }, fond);
    /* porte et panneau */
    S('rect', { x: 92, y: 168, width: 246, height: 432, rx: 4, fill: '#D8CFBF' }, fond);
    S('rect', { x: 110, y: 186, width: 210, height: 414, fill: '#C3B9A7' }, fond);
    S('path', { d: 'M 110 186 L 178 214 L 178 600 L 110 600 Z', fill: '#E4DCCD' }, fond);
    S('rect', { x: 102, y: 96, width: 226, height: 52, rx: 10, fill: C.vert }, fond);
    S('text', { x: 215, y: 131, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 600, fill: '#FFFFFF', text: 'Hôpital de jour' }, fond);
    /* tableau mural doux */
    S('rect', { x: 560, y: 190, width: 250, height: 170, rx: 8, fill: '#FFFFFF' }, fond);
    S('circle', { cx: 640, cy: 285, r: 46, fill: '#BFDCD5' }, fond);
    S('path', { d: 'M 590 350 Q 680 250 800 330 L 800 350 Z', fill: '#9CC8BE' }, fond);
    S('circle', { cx: 750, cy: 240, r: 20, fill: '#F2D9A9' }, fond);
    /* mobilier (plan milieu) */
    plante(milieu, 440, 700, 1);
    fauteuil(milieu, 1470, 700, 0.68);
    fauteuil(milieu, 1660, 700, 0.68);
    const po = potence(milieu, 1565, 700, 0.72, 'vide');
    void po;
    /* infirmière derrière le bureau, puis bureau */
    this.inf = perso(milieu, 'infirmiere');
    const bureau = G(milieu);
    S('rect', { x: 960, y: 520, width: 380, height: 18, rx: 6, fill: C.boisFonce }, bureau);
    S('rect', { x: 975, y: 538, width: 350, height: 170, rx: 6, fill: '#E3D7C4' }, bureau);
    S('rect', { x: 975, y: 600, width: 350, height: 10, fill: C.eau, opacity: 0.55 }, bureau);
    livreFerme(bureau, 1010, 520, 150, 16, 26);
    this.pile0 = pile(bureau, 1250, 512, 3, 11, 120, 14);
    S('rect', { x: 1190, y: 470, width: 26, height: 50, rx: 6, fill: '#B6C9C4' }, bureau);
    S('rect', { x: 1196, y: 452, width: 4, height: 26, fill: C.encre }, bureau); S('rect', { x: 1206, y: 458, width: 4, height: 20, fill: C.eau }, bureau);
    /* famille */
    this.mere = perso(milieu, 'mere');
    this.adam = perso(milieu, 'adam');
    void devant;
  },
  maj(u) {
    const P = this.P;
    const z = cle(u, [[0.9, 1.22], [3.4, 1.0], [8.3, 1.03], [9.4, 1.9]]);
    const cx = cle(u, [[0.9, 1000], [3.4, 960], [8.3, 990], [9.4, 1085]]), cy = cle(u, [[0.9, 330], [3.4, 540], [8.3, 530], [9.4, 500]]);
    camera(P, cx, cy, z, [0.85, 1, 1.15]);
    op(this.rayons, 0.38 + 0.08 * Math.sin(u * 0.9));
    /* famille : entre par la porte, avance */
    const fxA = t => mix(150, 640, K(t, 1.6, 6.4, ioS)), fxM = t => mix(-20, 470, K(t, 1.6, 6.4, ioS));
    const a = marcheur(fxA, u, 70), m = marcheur(fxM, u, 105);
    this.mere.maj({ x: m.x, y: 718, s: 1, marche: m.marche, phase: m.phase, t: u, dec: 1, brasN: [-14 * (1 - m.marche), -10], tete: cle(u, [[6.6, 0], [7.4, 4]]) });
    this.adam.maj({ x: a.x, y: 742, s: 1, marche: a.marche, phase: a.phase + 1, t: u, dec: 2, brasL: [-10, -6], tete: cle(u, [[6.5, 0], [7.3, -10]]) });
    /* infirmière : au bureau, se retourne, vient accueillir */
    const fxI = t => mix(1130, 880, K(t, 4.6, 6.9, ioS));
    const i = marcheur(fxI, u, 105);
    const tourne = K(u, 4.2, 4.6);
    const dir = tourne < 0.5 ? 1 - 2 * tourne : -(2 * tourne - 1);
    const accueil = K(u, 6.9, 7.6) * (1 - K(u, 8.4, 9.2));
    this.inf.maj({ x: i.x, y: mix(700, 732, K(u, 4.6, 6.4)), s: 1, dir: Math.abs(dir) < 0.06 ? 0.06 : dir, marche: i.marche, phase: i.phase, t: u, brasN: [-55 * accueil, -40 * accueil], tete: -6 * accueil, brasL: [-45 * (1 - tourne), -45 * (1 - tourne)] });
  }
});

/* ---------------------------------------------------------------------
   Registre ouvert vu de dessus (scènes 1 et 7). Dos du livre en x = 960.
   --------------------------------------------------------------------- */
const PAGE = { x0: 960, l: 650, haut: 170, bas: 780 };
function contenuPage(g, gauche, graine, numero, vide) {
  const R = alea(graine), x0 = gauche ? PAGE.x0 - PAGE.l : PAGE.x0, l = PAGE.l;
  S('rect', { x: x0, y: PAGE.haut, width: l, height: PAGE.bas - PAGE.haut, fill: C.papier }, g);
  const cols = [24, 118, 300, 440, 552];
  const noms = ['Date', 'Patient', 'Protocole', 'Dose', 'Poids'];
  noms.forEach((n, i) => S('text', { x: x0 + cols[i] + (gauche ? 6 : 26), y: 214, 'font-size': 21, 'font-weight': 600, fill: '#8C8478', text: n }, g));
  S('rect', { x: x0 + 14, y: 230, width: l - 28, height: 2.5, fill: '#B8AF9F' }, g);
  for (let i = 0; i < 12; i++) {
    const y = 276 + i * 41;
    S('rect', { x: x0 + 14, y: y + 12, width: l - 28, height: 1.5, fill: '#E5DDCD' }, g);
    if (vide) continue;
    const jour = 1 + Math.floor(R() * 28), mois = 1 + Math.floor(R() * 12);
    S('text', { x: x0 + cols[0] + (gauche ? 6 : 26), y: y + 2, 'font-size': 19, fill: '#7E8A86', class: 'mono', text: `${String(jour).padStart(2, '0')}/${String(mois).padStart(2, '0')}` }, g);
    [[1, 0.9], [2, 0.75], [3, 0.6], [4, 0.45]].forEach(([c, f]) => {
      const xs = x0 + cols[c] + (gauche ? 6 : 26), w = (c < 4 ? cols[c + 1] - cols[c] - 26 : 70) * (0.45 + 0.55 * R()) * (f + 0.1);
      S('path', { d: `M ${xs} ${y - 2} q ${w * 0.25} ${-7 * R()} ${w * 0.5} 0 t ${w * 0.5} ${2 - 4 * R()}`, fill: 'none', stroke: R() < 0.2 ? '#4F6E8A' : '#5C6662', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.75 }, g);
    });
  }
  [118, 300, 440, 552].forEach(c => S('rect', { x: x0 + c + (gauche ? 0 : 20), y: 196, width: 1.5, height: 560, fill: '#ECE5D6' }, g));
  if (numero != null) S('text', { x: gauche ? x0 + 30 : x0 + l - 30, y: 768, 'text-anchor': gauche ? 'start' : 'end', 'font-size': numero === 1 ? 40 : 22, 'font-weight': numero === 1 ? 600 : 400, fill: numero === 1 ? C.vert : '#9A9184', class: 'serif', text: String(numero) }, g);
}
function registre(parent, o) {
  o = o || {};
  const g = G(parent), R = {};
  /* couverture et épaisseur */
  S('rect', { x: PAGE.x0 - PAGE.l - 44, y: PAGE.haut - 28, width: 2 * PAGE.l + 88, height: PAGE.bas - PAGE.haut + 70, rx: 18, fill: '#0F2824' }, g);
  S('rect', { x: PAGE.x0 - PAGE.l - 40, y: PAGE.haut - 24, width: 2 * PAGE.l + 80, height: PAGE.bas - PAGE.haut + 56, rx: 16, fill: C.vert }, g);
  for (let i = 0; i < 5; i++) {
    S('rect', { x: PAGE.x0 - PAGE.l - 4 + i * 2, y: PAGE.bas + 2 + i * 4, width: PAGE.l * 2 + 8 - i * 4, height: 4, fill: i % 2 ? '#EDE6D6' : '#F7F2E6' }, g);
  }
  R.gauches = []; R.droites = [];
  const n = o.planches || 5;
  for (let k = 0; k < n; k++) {
    const gg = G(g), gd = G(g);
    if (o.debutLivre && k === 0) { S('rect', { x: PAGE.x0 - PAGE.l, y: PAGE.haut, width: PAGE.l, height: PAGE.bas - PAGE.haut, fill: '#E9E1CF' }, gg); }
    else contenuPage(gg, true, (o.graine || 100) + k * 2, o.debutLivre ? 2 * k : 46 + 2 * k);
    contenuPage(gd, false, (o.graine || 100) + k * 2 + 1, o.debutLivre ? 2 * k + 1 : 47 + 2 * k, o.debutLivre && k === 0 ? false : false);
    R.gauches.push(gg); R.droites.push(gd);
  }
  /* pli central */
  const lg = S('linearGradient', { id: 'pli' + (o.id || ''), x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  S('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': 0 }, lg); S('stop', { offset: 0.5, 'stop-color': '#3A2E1E', 'stop-opacity': 0.22 }, lg); S('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0 }, lg);
  S('rect', { x: PAGE.x0 - 40, y: PAGE.haut, width: 80, height: PAGE.bas - PAGE.haut, fill: `url(#pli${o.id || ''})` }, g);
  /* page qui tourne (repère : page droite à plat, transformée) */
  R.tourne = G(g);
  R.tourneFond = S('rect', { x: PAGE.x0, y: PAGE.haut, width: PAGE.l, height: PAGE.bas - PAGE.haut, fill: C.papier }, R.tourne);
  for (let i = 0; i < 12; i++) S('rect', { x: PAGE.x0 + 14, y: 288 + i * 41, width: PAGE.l - 28, height: 1.5, fill: '#E5DDCD' }, R.tourne);
  R.tourneOmbre = S('rect', { x: PAGE.x0, y: PAGE.haut, width: PAGE.l, height: PAGE.bas - PAGE.haut, fill: '#3A2E1E', opacity: 0 }, R.tourne);
  R.g = g;
  /* k : planche visible ; f : progression d’une page qui tourne (0..1) vers la planche k+1 */
  R.maj = (k, f, couverture) => {
    f = f || 0;
    const tourne = f > 0 && f < 1;
    R.gauches.forEach((x, i) => op(x, i === (f >= 1 ? k + 1 : k) ? 1 : 0));
    R.droites.forEach((x, i) => op(x, i === (f > 0 ? k + 1 : k) ? 1 : 0));
    if (!tourne) { op(R.tourne, 0); return; }
    op(R.tourne, 1);
    const th = Math.PI * f, c = Math.cos(th), lift = 34 * Math.sin(th);
    R.tourne.setAttribute('transform', `matrix(${r2(c * 1000) / 1000},${r2(-lift / PAGE.l * 1000) / 1000},0,1,${r2(PAGE.x0 * (1 - c))},${r2(PAGE.x0 * lift / PAGE.l)})`);
    const dos = c < 0;
    R.tourneFond.setAttribute('fill', couverture ? (dos ? '#E9E1CF' : C.vert) : (dos ? '#FBF7EE' : C.papier));
    op(R.tourneOmbre, 0.28 * (1 - Math.abs(c)));
  };
  return R;
}
/* main de l’infirmière vue de dessus : l’index touche (fx, fy) ; le bras vient d’en bas à droite */
function mainDessus(parent) {
  const g = G(parent);
  const bras = S('line', { stroke: '#D7A07A', 'stroke-width': 58, 'stroke-linecap': 'round' }, g);
  const manche = S('line', { stroke: '#CFE7E1', 'stroke-width': 84, 'stroke-linecap': 'round' }, g);
  const main = G(g);
  S('ellipse', { cx: -46, cy: 0, rx: 48, ry: 36, fill: '#D7A07A' }, main);
  S('rect', { x: -20, y: -9, width: 62, height: 19, rx: 9.5, fill: '#D7A07A' }, main);
  S('ellipse', { cx: -34, cy: 26, rx: 24, ry: 13, fill: '#C99470', transform: 'rotate(25 -34 26)' }, main);
  S('rect', { x: -64, y: -30, width: 40, height: 18, rx: 9, fill: '#C99470' }, main);
  S('rect', { x: 34, y: -6, width: 9, height: 12, rx: 4, fill: '#F0D2BE' }, main);
  return {
    g, maj(fx, fy, px, py) {
      const a = Math.atan2(fy - py, fx - px), dx = Math.cos(a), dy = Math.sin(a);
      const wx = fx - dx * 86, wy = fy - dy * 86;
      bras.setAttribute('x1', r2(px)); bras.setAttribute('y1', r2(py)); bras.setAttribute('x2', r2(wx)); bras.setAttribute('y2', r2(wy));
      manche.setAttribute('x1', r2(px)); manche.setAttribute('y1', r2(py)); manche.setAttribute('x2', r2(mix(px, wx, 0.45))); manche.setAttribute('y2', r2(mix(py, wy, 0.45)));
      tr(main, fx - dx * 42, fy - dy * 42, 1, a * 180 / Math.PI);
    }
  };
}
function bois(parent, couleur, ligne) {
  S('rect', { x: -300, y: -300, width: 2520, height: 1680, fill: couleur }, parent);
  const R = alea(7);
  for (let i = 0; i < 26; i++) { const y = -200 + i * 62 + R() * 20; S('path', { d: `M -300 ${y} C 400 ${y + 18 * R()}, 1200 ${y - 16 * R()}, 2220 ${y + 10 * R()}`, fill: 'none', stroke: ligne, 'stroke-width': 2 + 2 * R(), opacity: 0.55 }, parent); }
}

/* ---------------------------------------------------------------------
   Scène 1 — Le registre
   --------------------------------------------------------------------- */
scene({
  construire(R) {
    const P = this.P = plans(R, 2); const [fond, livre] = P.plans;
    bois(fond, '#E4D6BF', '#D8C7AB');
    this.pile = G(fond);
    for (let i = 0; i < 6; i++) { const f = feuille(this.pile, 300, 380, 40 + i); f.setAttribute('transform', `translate(${-120 + i * 6},${520 - i * 10}) rotate(${-14 + i * 4})`); }
    S('rect', { x: 1720, y: 640, width: 150, height: 14, rx: 7, fill: C.vert, transform: 'rotate(-28 1795 647)' }, fond);
    this.reg = registre(livre, { id: 'a', graine: 300 });
    this.main = mainDessus(livre);
    this.questions = ['Protocole ?', 'Dose ?', 'Poids ?'].map((q, i) => { const b = bulle(livre, q, 42); return { b, x: [470, 800, 1080][i] }; });
  },
  maj(u) {
    const P = this.P;
    camera(P, cle(u, [[-0.3, 1060], [1.2, 1000], [15, 1030]]), cle(u, [[-0.3, 520], [1.2, 470], [15, 490]]), cle(u, [[-0.3, 1.18], [1.2, 0.93], [15, 0.98]]), [0.6, 1]);
    /* pages qui tournent */
    const flips = [[3.0, 3.9], [6.0, 6.9], [9.0, 9.9]];
    let k = 0, f = 0;
    flips.forEach(([a, b], i) => { if (u >= b) k = i + 1; else if (u >= a) { k = i; f = io(lin(u, a, b)); } });
    this.reg.maj(k, f);
    /* l’index suit les lignes, ou tient le coin de la page qui tourne */
    const lecture = [[0.6, 2.8, 0, 5, true], [3.9, 5.9, 2, 7, false], [6.9, 8.9, 1, 6, true], [9.9, 15.2, 3, 9, true]];
    let fx = 1500, fy = 900;
    const coin = flips.find(([a, b]) => u >= a - 0.2 && u < b + 0.15);
    if (coin) {
      const ff = io(lin(u, coin[0], coin[1])), th = Math.PI * ff;
      fx = PAGE.x0 + (PAGE.l - 26) * Math.cos(th); fy = PAGE.bas - 40 - 34 * Math.sin(th) - 60 * Math.sin(th);
    } else {
      const L = lecture.find(([a, b]) => u >= a - 0.4 && u < b + 0.2) || lecture[lecture.length - 1];
      const [a, b, r0, r1, droite] = L;
      const p = lin(u, a, b), rangs = r1 - r0, rp = p * rangs, ri = Math.floor(rp), fr = rp - ri;
      const x0 = droite ? PAGE.x0 + 140 : PAGE.x0 - PAGE.l + 120;
      const glisse = ioS(borne(fr * 1.6, 0, 1));
      fx = x0 + 380 * glisse - 40 * Math.sin(fr * Math.PI); fy = 290 + (r0 + ri + ioS(borne((fr - 0.62) / 0.38, 0, 1))) * 41 - 8;
      const entree = K(u, 0.0, 0.9);
      fx = mix(1650, fx, entree); fy = mix(1000, fy, entree);
    }
    this.main.maj(fx, fy, fx + 520, fy + 640);
    /* trois questions */
    this.questions.forEach((q, i) => {
      const a = 2.0 + i * 0.55, k2 = lin(u, a, a + 0.55);
      tr(q.b, q.x, 96 + 6 * Math.sin(u * 1.4 + i * 1.7) + 18 * (1 - sortie(k2)), mix(0.86, 1, ressort(k2)));
      op(q.b, sortie(k2) * (1 - K(u, 14.0, 14.6)));
    });
  }
});

/* ---------------------------------------------------------------------
   Scène 2 — La dose
   --------------------------------------------------------------------- */
scene({
  construire(R) {
    const P = this.P = plans(R, 3); const [fond, milieu, devant] = P.plans;
    S('rect', { x: -400, y: -300, width: 2800, height: 920, fill: C.mur }, fond);
    S('rect', { x: -400, y: 440, width: 2800, height: 170, fill: C.murBas }, fond);
    S('rect', { x: -400, y: 610, width: 2800, height: 700, fill: C.sol }, fond);
    S('rect', { x: -400, y: 602, width: 2800, height: 14, fill: C.plinthe }, fond);
    /* toise murale */
    S('rect', { x: 556, y: 130, width: 44, height: 470, rx: 6, fill: '#FFFFFF' }, fond);
    for (let i = 0; i < 24; i++) S('rect', { x: 556, y: 150 + i * 19, width: i % 5 ? 14 : 26, height: 3, fill: i % 5 ? '#B8D9D2' : C.eau }, fond);
    /* balance */
    const b = G(milieu);
    S('rect', { x: 210, y: 718, width: 260, height: 26, rx: 10, fill: '#AEB8B4' }, b);
    S('rect', { x: 220, y: 712, width: 240, height: 12, rx: 6, fill: '#CED6D3' }, b);
    S('rect', { x: 420, y: 380, width: 22, height: 336, rx: 8, fill: '#BAC4C0' }, b);
    S('rect', { x: 300, y: 262, width: 280, height: 128, rx: 22, fill: '#33433F' }, b);
    S('rect', { x: 318, y: 280, width: 244, height: 92, rx: 12, fill: '#E3F4EF' }, b);
    this.affichage = S('text', { x: 440, y: 345, 'text-anchor': 'middle', 'font-size': 58, 'font-weight': 600, fill: C.vert, class: 'mono', text: '0 kg' }, b);
    this.anneau = S('rect', { x: 300, y: 262, width: 280, height: 128, rx: 22, fill: 'none', stroke: C.eau, 'stroke-width': 6 }, b);
    this.adam = perso(milieu, 'adam');
    this.inf = perso(milieu, 'infirmiere');
    this.livreTenu = G(milieu);
    S('rect', { x: -6, y: -60, width: 70, height: 92, rx: 6, fill: C.vert }, this.livreTenu);
    S('rect', { x: 58, y: -56, width: 8, height: 84, fill: '#F1EBDD' }, this.livreTenu);
    S('rect', { x: 50, y: -38, width: 22, height: 18, rx: 9, fill: '#D7A07A' }, this.livreTenu);
    /* ligne du registre */
    const carte = this.carte = G(devant);
    S('rect', { x: 0, y: 0, width: 800, height: 210, rx: 22, fill: '#FFFFFF', filter: 'url(#ombreDouce)' }, carte);
    S('rect', { x: 0, y: 0, width: 800, height: 58, rx: 22, fill: C.vert }, carte);
    S('rect', { x: 0, y: 36, width: 800, height: 22, fill: C.vert }, carte);
    S('text', { x: 36, y: 40, 'font-size': 26, 'font-weight': 600, fill: '#FFFFFF', text: 'Registre · dernière cure notée' }, carte);
    S('text', { x: 36, y: 122, 'font-size': 38, 'font-weight': 600, fill: C.vert, text: txt('{prenom}') }, carte);
    S('text', { x: 36, y: 166, 'font-size': 28, fill: C.gris4, text: 'Biothérapie' }, carte);
    this.ligneDose = S('text', { x: 300, y: 146, 'font-size': 54, 'font-weight': 500, fill: C.vert, class: 'mono', text: CONFIG.registreLigne }, carte);
    this.souligne = S('path', { d: 'M 300 170 L 760 170', fill: 'none', stroke: C.orange, 'stroke-width': 7, 'stroke-linecap': 'round' }, carte);
    /* coin de feuille : calcul à la main */
    const calc = this.calc = G(devant);
    S('path', { d: 'M 6 10 L 806 10 L 806 196 L 756 246 L 6 246 Z', fill: 'rgba(20,51,46,.12)' }, calc);
    S('path', { d: 'M 0 0 L 800 0 L 800 186 L 750 236 L 0 236 Z', fill: '#FFFEF8' }, calc);
    S('path', { d: 'M 800 186 L 750 186 L 750 236 Z', fill: '#E9E2D2' }, calc);
    for (let i = 0; i < 5; i++) S('rect', { x: 0, y: 40 + i * 44, width: i === 4 ? 750 : 800, height: 1.5, fill: '#DCE9F0' }, calc);
    S('rect', { x: 64, y: 0, width: 2, height: 236, fill: '#F0C9C0' }, calc);
    const clip = S('clipPath', { id: 'ecriture' }, defs);
    this.clipR = S('rect', { x: 0, y: 0, width: 0, height: 260 }, clip);
    const ecr = G(calc, { 'clip-path': 'url(#ecriture)' });
    this.texteCalc = S('text', { x: 96, y: 146, 'font-size': 58, fill: '#24433D', class: 'serif', transform: 'skewX(-7)' }, ecr);
    S('tspan', { text: CONFIG.calcul }, this.texteCalc);
    this.res = S('tspan', { 'font-weight': 700, fill: C.vert, text: CONFIG.calculResultat }, this.texteCalc);
    this.cercle = S('ellipse', { fill: 'none', stroke: C.eau, 'stroke-width': 6 }, calc);
    this.stylo = G(calc);
    S('rect', { x: -6, y: -150, width: 18, height: 140, rx: 8, fill: C.vert, transform: 'rotate(28)' }, this.stylo);
    S('path', { d: 'M -3 -12 L 9 -12 L 3 6 Z', fill: '#3C4C48', transform: 'rotate(28)' }, this.stylo);
  },
  maj(u) {
    const P = this.P;
    if (!this.larg) { this.calc.style.display = ''; this.larg = this.texteCalc.getComputedTextLength(); const deb = this.res.getStartPositionOfChar(0), bb = this.res.getExtentOfChar(CONFIG.calculResultat.length - 1); this.resX0 = deb.x; this.resX1 = bb.x + bb.width; }
    const z = cle(u, [[0, 1.2], [3.6, 1.16], [5.4, 1.0], [13, 0.985]]);
    camera(P, cle(u, [[0, 540], [3.6, 580], [5.4, 960], [13, 975]]), cle(u, [[0, 520], [3.6, 520], [5.4, 540]]), z, [0.7, 1, 1.12]);
    /* Adam monte sur la balance */
    const fx = t => mix(40, 330, K(t, 0.3, 2.1, ioS));
    const a = marcheur(fx, u, 70);
    const monte = K(u, 1.85, 2.25);
    this.adam.maj({ x: a.x, y: mix(744, 716, monte), marche: a.marche, phase: a.phase, t: u, tete: cle(u, [[2.6, 0], [3.2, 10], [6, 10], [6.8, 0]]) });
    const kg = Math.round(CONFIG.poidsValeur * sortie(lin(u, 2.4, 3.7)));
    const aff = u >= 3.7 ? CONFIG.poids : `${kg} kg`;
    if (this.affichage.textContent !== aff) this.affichage.textContent = aff;
    const pa = lin(u, 3.7, 4.6);
    op(this.anneau, pa > 0 ? 1 - pa : 0); this.anneau.setAttribute('stroke-width', r2(6 + 10 * pa));
    /* infirmière : regarde la balance, puis se tourne vers le calcul */
    const tourne = K(u, 4.7, 5.1), dir = tourne < 0.5 ? -(1 - 2 * tourne) : (2 * tourne - 1);
    const dd = Math.abs(dir) < 0.06 ? 0.06 : dir;
    const pI = { x: 700, y: 742, dir: dd, t: u, dec: 0.7, brasN: [-34, -96], brasL: [-38, -92], tete: cle(u, [[0, 6], [3.8, 12], [4.7, 0]]) };
    this.inf.maj(pI);
    const mI = this.inf.main(pI);
    tr(this.livreTenu, 700 + dd * (4 + mI.x - 30), 742 + this.inf.etat.epaule + mI.y + 10, 1, 0, dd);
    /* ligne du registre, puis calcul */
    const kc = K(u, 3.5, 4.3);
    tr(this.carte, mix(1000, 900, kc), 206, 1); op(this.carte, kc);
    const ks = lin(u, 5.6, 6.3);
    this.souligne.setAttribute('stroke-dasharray', '470'); this.souligne.setAttribute('stroke-dashoffset', r2(470 * (1 - io(ks))));
    op(this.souligne, ks > 0 ? 1 : 0);
    const kf = K(u, 6.0, 6.7);
    tr(this.calc, 910, mix(580, 462, kf), 1, -2); op(this.calc, kf);
    const ke = lin(u, 6.9, 10.0);
    const xe = 96 + (this.larg + 30) * ke;
    this.clipR.setAttribute('width', r2(xe + 20 - 146 * 0.12));
    tr(this.stylo, xe - 4 - 9, 140 + 6 * Math.sin(u * 38) * (ke > 0 && ke < 1 ? 1 : 0), 1);
    op(this.stylo, K(u, 6.6, 6.9) * (1 - K(u, 10.1, 10.5)));
    const kcer = lin(u, 10.1, 10.9);
    const cx = (this.resX0 + this.resX1) / 2 - 128 * 0.123 + 4, rx = (this.resX1 - this.resX0) / 2 + 16;
    this.cercle.setAttribute('cx', r2(cx)); this.cercle.setAttribute('cy', 128); this.cercle.setAttribute('rx', r2(rx)); this.cercle.setAttribute('ry', 46);
    const per = 2 * Math.PI * Math.sqrt((rx * rx + 46 * 46) / 2);
    this.cercle.setAttribute('stroke-dasharray', r2(per)); this.cercle.setAttribute('stroke-dashoffset', r2(per * (1 - io(kcer))));
    op(this.cercle, kcer > 0 ? 1 : 0);
  }
});

/* ---------------------------------------------------------------------
   Scène 3 — Les archives (travelling le long des rayonnages)
   --------------------------------------------------------------------- */
const DOSSIER_X = 3000;
scene({
  construire(R) {
    const P = this.P = plans(R, 3); const [fond, milieu, devant] = P.plans;
    S('rect', { x: -600, y: -400, width: 6000, height: 1100, fill: '#E2DBCD' }, fond);
    for (let i = 0; i < 12; i++) S('rect', { x: -400 + i * 520, y: 14, width: 260, height: 18, rx: 9, fill: '#FFFDF4' }, fond);
    S('rect', { x: -600, y: 30, width: 6000, height: 8, fill: '#D6CEBF' }, fond);
    S('rect', { x: -600, y: 652, width: 6000, height: 700, fill: '#D3CABA' }, milieu);
    S('rect', { x: -600, y: 644, width: 6000, height: 14, fill: '#C3B8A6' }, milieu);
    /* porte de la salle, à gauche */
    S('rect', { x: 100, y: 214, width: 250, height: 436, rx: 4, fill: '#CFC5B4' }, milieu);
    S('rect', { x: 118, y: 232, width: 214, height: 418, fill: '#F2ECE0' }, milieu);
    S('rect', { x: 600, y: 130, width: 210, height: 56, rx: 10, fill: C.vert }, milieu);
    S('text', { x: 705, y: 168, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 600, fill: '#FFFFFF', text: 'Archives' }, milieu);
    /* rayonnages */
    const Rn = alea(21);
    const teintes = ['#CDBFA8', '#B7C4BE', '#A9B5AE', '#D8CDB9', '#9AA8A2', '#C2B29A', '#BFB6A6', '#D2C3A8'];
    for (let k = 0; k < 9; k++) {
      const x0 = 900 + k * 440;
      S('rect', { x: x0, y: 120, width: 420, height: 530, fill: '#D8CFBF' }, milieu);
      [258, 398, 538].forEach(yb => {
        let x = x0 + 18;
        while (x < x0 + 400) {
          const w = 30 + Rn() * 34, h = 98 + Rn() * 24;
          if (x + w > x0 + 404) break;
          const cible = k === 4 && yb === 398 && x > DOSSIER_X - 70 && x < DOSSIER_X + 40;
          if (!cible) {
            const c = teintes[Math.floor(Rn() * teintes.length)];
            if (Rn() < 0.18) { const hb = 60 + Rn() * 20, wb = w + 34; S('rect', { x, y: yb - hb, width: wb, height: hb, rx: 3, fill: '#C9B28E' }, milieu); S('rect', { x: x + 10, y: yb - hb + 14, width: wb - 20, height: 16, rx: 2, fill: '#F4EEE2' }, milieu); x += wb + 4; continue; }
            S('rect', { x, y: yb - h, width: w, height: h, rx: 3, fill: c }, milieu);
            S('rect', { x: x + w * 0.2, y: yb - h + 16, width: w * 0.6, height: 30, rx: 2, fill: '#F4EEE2' }, milieu);
            S('circle', { cx: x + w / 2, cy: yb - 26, r: 5, fill: shade(c, -0.25) }, milieu);
          }
          x += w + 3;
        }
        S('rect', { x: x0 - 4, y: yb, width: 428, height: 12, fill: '#B5A891' }, milieu);
      });
      S('rect', { x: x0 - 4, y: 640, width: 428, height: 12, fill: '#B5A891' }, milieu);
      S('rect', { x: x0 - 4, y: 112, width: 428, height: 14, fill: '#B5A891' }, milieu);
      S('rect', { x: x0 - 14, y: 112, width: 16, height: 542, fill: '#A69880' }, milieu);
      S('rect', { x: x0 + 418, y: 112, width: 16, height: 542, fill: '#A69880' }, milieu);
    }
    this.inf = perso(milieu, 'infirmiere');
    /* le dossier épais */
    const d = this.dossier = G(milieu);
    S('rect', { x: -60, y: -112, width: 120, height: 112, rx: 4, fill: '#B39A74' }, d);
    for (let i = 0; i < 7; i++) S('rect', { x: -52 + i * 2, y: -120 + (i % 3) * 3, width: 104, height: 8, rx: 2, fill: i % 2 ? '#FFFDF7' : '#EFE8D9', transform: `rotate(${(i % 3 - 1) * 3} 0 -116)` }, d);
    S('rect', { x: -60, y: -112, width: 120, height: 112, rx: 4, fill: '#C9B28E' }, d);
    S('rect', { x: -36, y: -86, width: 72, height: 26, rx: 3, fill: '#F4EEE2' }, d);
    S('rect', { x: -28, y: -76, width: 50, height: 5, rx: 2, fill: '#A79B88' }, d);
    for (let i = 0; i < 5; i++) S('rect', { x: 52 - i * 2, y: -104 + i * 20, width: 20, height: 12, rx: 2, fill: '#FFFDF7', transform: `rotate(${i * 7 - 12} 56 ${-98 + i * 20})` }, d);
    /* feuilles qui s’échappent */
    const Rf = alea(33);
    this.volantes = [];
    for (let i = 0; i < 12; i++) {
      const g = G(milieu); feuille(g, 70, 92, 60 + i);
      this.volantes.push({ g, dx: -340 + Rf() * 640, dy: 20 + Rf() * 80, rot: -70 + Rf() * 140, t0: 10.7 + i * 0.16 + Rf() * 0.1, du: 1.5 + Rf() * 0.7, sw: 30 + Rf() * 50 });
    }
    /* montants au premier plan (parallaxe) */
    for (let i = 0; i < 5; i++) { S('rect', { x: 900 + i * 1150, y: -200, width: 54, height: 1500, fill: '#A0937F' }, devant); S('rect', { x: 954 + i * 1150, y: -200, width: 10, height: 1500, fill: '#8C806C' }, devant); }
  },
  maj(u) {
    const P = this.P;
    const fx = t => mix(225, DOSSIER_X - 92, K(t, 0.7, 8.3, ioS));
    const m = marcheur(fx, u, 105);
    const cx = cle(u, [[0, 960], [0.9, 980], [8.3, DOSSIER_X - 150], [10.2, DOSSIER_X + 80], [15, DOSSIER_X + 110]]);
    const z = cle(u, [[0, 1.0], [8.3, 1.0], [10.2, 1.07], [15, 1.09]]);
    camera(P, cx, cle(u, [[8.3, 540], [10.2, 520], [15, 530]]), z, [0.55, 1, 1.4]);
    const leve = K(u, 8.4, 9.2) * (1 - K(u, 9.7, 10.4));
    const tient = K(u, 9.9, 10.5);
    const regard = K(u, 11.0, 11.6);
    this.inf.maj({ x: m.x, y: 772, s: 1.04, marche: m.marche, phase: m.phase, t: u, brasN: [mix(-150 * leve, -66, tient), mix(-10 * leve, -60, tient)], brasL: [mix(-120 * leve, -58, tient), mix(-10, -66, tient)], tete: mix(-14 * leve, 14, regard) });
    /* dossier : sur l’étagère → dans les bras */
    const kx = K(u, 9.15, 9.9), ky = K(u, 9.6, 10.5);
    const bx = mix(DOSSIER_X, DOSSIER_X + 10, kx) - 22 * ky, by = mix(398, 410, kx) + (585 - 410) * ky;
    const pench = 8 * K(u, 10.6, 11.0) * (1 - K(u, 12.8, 13.6));
    tr(this.dossier, bx, by, mix(1, 1.08, ky), pench);
    this.volantes.forEach(v => {
      const p = lin(u, v.t0, v.t0 + v.du);
      if (p <= 0) { op(v.g, 0); return; }
      op(v.g, 1);
      const pe = sortie(p);
      const x = bx + 30 + v.dx * pe + v.sw * Math.sin(p * 5.5) * (1 - p), y = by - 120 + (-70 * Math.sin(Math.PI * Math.min(1, p * 1.6))) + (v.dy + 150) * ioS(p);
      tr(v.g, x - 35, y, 1, v.rot * pe + 14 * Math.sin(p * 6) * (1 - p));
    });
  }
});

/* ---------------------------------------------------------------------
   Scène 4 — L’information enfouie
   --------------------------------------------------------------------- */
const DATES = ['30/03', '16/02', '20/07', '02/03', '25/05', '16/02', '20/07'];
const AUTRES = ['Bilan sanguin', 'Ordonnance', 'Courrier', 'Feuille de soins'];
function pageDossier(parent, titre, graine, cle) {
  const g = G(parent), R = alea(graine);
  S('rect', { x: 6, y: 10, width: 1000, height: 760, rx: 6, fill: 'rgba(20,51,46,.13)' }, g);
  S('rect', { x: 0, y: 0, width: 1000, height: 760, rx: 6, fill: C.papier, stroke: '#E3DCCD', 'stroke-width': 2 }, g);
  S('text', { x: 60, y: 92, 'font-size': 40, 'font-weight': 600, fill: '#4E5D59', class: 'serif', text: titre }, g);
  S('rect', { x: 60, y: 116, width: 880, height: 2.5, fill: '#D8D0C0' }, g);
  const etiquettes = ['Poids', 'Dose', 'TA', 'Remarques'];
  for (let i = 0; i < 7; i++) {
    const y = 180 + i * 64;
    if (cle && i === 4) continue;
    if (cle && i === 5) continue;
    if (i < 4 && !cle) S('text', { x: 60, y, 'font-size': 26, fill: '#9A9184', text: etiquettes[i] }, g);
    else if (cle && i < 3) S('text', { x: 60, y, 'font-size': 26, fill: '#9A9184', text: etiquettes[i] }, g);
    const x0 = (i < 4) ? 240 : 60, w = (940 - x0) * (0.4 + 0.5 * R());
    S('path', { d: `M ${x0} ${y - 8} q ${w * 0.25} ${-9 * R()} ${w * 0.5} 0 t ${w * 0.5} ${3 - 6 * R()}`, fill: 'none', stroke: '#5C6662', 'stroke-width': 3.5, 'stroke-linecap': 'round', opacity: 0.65 }, g);
  }
  return g;
}
scene({
  construire(R) {
    const P = this.P = plans(R, 2); const [fond, table] = P.plans;
    bois(fond, '#DDD0B9', '#D0C1A6');
    S('rect', { x: 386, y: 62, width: 1150, height: 860, rx: 18, fill: '#B89D76' }, table);
    S('rect', { x: 396, y: 70, width: 1130, height: 850, rx: 16, fill: C.kraft }, table);
    S('rect', { x: 1530, y: 180, width: 46, height: 170, rx: 10, fill: '#C3AA84' }, table);
    this.feuilles = [];
    const Rr = alea(51);
    let t = 0.5;
    for (let i = 0; i < 7; i++) { const g = pageDossier(table, 'Cure du ' + DATES[i], 70 + i); this.feuilles.push({ g, t0: t, rot: (Rr() - 0.5) * 6, dx: (Rr() - 0.5) * 50, dy: (Rr() - 0.5) * 24 }); t += 0.56; }
    /* la feuille avec la ligne critique */
    const gc = pageDossier(table, 'Cure du 14/09', 90, true);
    this.ligne = G(gc);
    this.surligne = S('rect', { x: 40, y: 424, width: 900, height: 60, rx: 8, fill: C.orange, opacity: 0.2 }, this.ligne);
    const tri = G(this.ligne, { transform: 'translate(78,452)' });
    S('path', { d: 'M 0 -22 L 22 18 L -22 18 Z', fill: C.orange, stroke: C.orange, 'stroke-width': 6, 'stroke-linejoin': 'round' }, tri);
    S('rect', { x: -2.5, y: -10, width: 5, height: 16, rx: 2, fill: '#FFFFFF' }, tri); S('circle', { cx: 0, cy: 11, r: 3, fill: '#FFFFFF' }, tri);
    this.texteCle = S('text', { x: 116, y: 465, 'font-size': 34, 'font-weight': 600, fill: C.rouge, text: CONFIG.reaction }, this.ligne);
    this.feuilles.push({ g: gc, t0: 4.5, rot: 0.4, dx: 0, dy: 0, cle: true });
    for (let i = 0; i < 4; i++) { const g = pageDossier(table, AUTRES[i], 95 + i); this.feuilles.push({ g, t0: 8.7 + i * 0.52, rot: (Rr() - 0.5) * 7, dx: (Rr() - 0.5) * 60, dy: (Rr() - 0.5) * 30 }); }
    /* couverture qui se referme */
    this.couv = G(table);
    S('rect', { x: 396, y: 70, width: 1130, height: 850, rx: 16, fill: '#C2A77F' }, this.couv);
    S('rect', { x: 1040, y: 150, width: 400, height: 120, rx: 8, fill: '#F4EEE2' }, this.couv);
    S('rect', { x: 1070, y: 190, width: 240, height: 10, rx: 4, fill: '#A79B88' }, this.couv);
    S('rect', { x: 1070, y: 222, width: 160, height: 10, rx: 4, fill: '#BEB3A1' }, this.couv);
    this.couvOmbre = S('rect', { x: 396, y: 70, width: 1130, height: 850, rx: 16, fill: '#3A2E1E', opacity: 0 }, this.couv);
  },
  maj(u) {
    const P = this.P;
    const z = cle(u, [[0, 1.0], [5.0, 1.02], [6.4, 1.2], [8.7, 1.22], [9.9, 1.02], [13, 1.0]]);
    const cx = cle(u, [[0, 960], [5.0, 960], [6.4, 920], [8.7, 925], [9.9, 960]]), cy = cle(u, [[0, 500], [5.0, 500], [6.4, 600], [8.7, 600], [9.9, 500]]);
    camera(P, cx, cy, z, [0.6, 1]);
    this.feuilles.forEach(f => {
      const p = K(u, f.t0, f.t0 + 0.62);
      if (p <= 0) { op(f.g, 0); return; }
      op(f.g, 1);
      tr(f.g, 460 + f.dx + 1300 * (1 - p), 110 + f.dy - 40 * (1 - p), 1, f.rot + 8 * (1 - p));
    });
    if (!this.lc) { this.ligne.style.display = ''; this.lc = this.texteCle.getComputedTextLength() + 100; }
    const ks = lin(u, 5.4, 6.2);
    this.surligne.setAttribute('width', r2(this.lc * io(ks)));
    /* fermeture : la couverture vient de la gauche */
    const c = mix(-1, 1, K(u, 10.9, 12.2));
    const lift = 60 * Math.sin(Math.PI * (c + 1) / 2);
    this.couv.setAttribute('transform', `matrix(${r2(c * 1000) / 1000},${r2(-lift / 1130 * 1000) / 1000},0,1,${r2(396 * (1 - c))},${r2(396 * lift / 1130)})`);
    op(this.couvOmbre, 0.25 * (1 - Math.abs(c)));
    op(this.couv, u > 10.5 ? 1 : 0);
  }
});

/* ---------------------------------------------------------------------
   Scène 5 — L’attente (écran partagé)
   --------------------------------------------------------------------- */
scene({
  construire(R) {
    const clipG = S('clipPath', { id: 'moitieG' }, defs); S('rect', { x: 0, y: 0, width: 957, height: 1080 }, clipG);
    const clipD = S('clipPath', { id: 'moitieD' }, defs); S('rect', { x: 963, y: 0, width: 957, height: 1080 }, clipD);
    this.gauche = G(R); this.droite = G(R);
    const gcl = G(this.gauche, { 'clip-path': 'url(#moitieG)' }), dcl = G(this.droite, { 'clip-path': 'url(#moitieD)' });
    this.PG = plans(gcl, 2); this.PD = plans(dcl, 2);
    /* gauche : l’infirmière à son bureau */
    const [gf, gm] = this.PG.plans;
    S('rect', { x: -300, y: -300, width: 1600, height: 940, fill: C.mur }, gf);
    S('rect', { x: -300, y: 640, width: 1600, height: 700, fill: C.sol }, gf);
    S('rect', { x: -300, y: 632, width: 1600, height: 14, fill: C.plinthe }, gf);
    S('rect', { x: 120, y: 150, width: 320, height: 220, rx: 8, fill: '#FFFFFF' }, gf);
    for (let i = 0; i < 4; i++) { const f = feuille(gf, 70, 92, 140 + i); f.setAttribute('transform', `translate(${146 + i * 70},${190 + (i % 2) * 40}) rotate(${(i - 1.5) * 4})`); }
    this.infG = perso(gm, 'infirmiere');
    S('rect', { x: 620, y: 660, width: 90, height: 14, rx: 6, fill: '#9C8F7C' }, gm);
    S('rect', { x: 655, y: 670, width: 14, height: 100, fill: '#9C8F7C' }, gm);
    S('rect', { x: 110, y: 548, width: 470, height: 18, rx: 6, fill: C.boisFonce }, gm);
    S('rect', { x: 130, y: 566, width: 18, height: 204, fill: '#A89272' }, gm);
    S('rect', { x: 540, y: 566, width: 18, height: 204, fill: '#A89272' }, gm);
    livreFerme(gm, 150, 548, 140, 14, 24);
    S('rect', { x: 320, y: 530, width: 130, height: 18, rx: 3, fill: C.kraft }, gm);
    this.pileG = pile(gm, 495, 540, 14, 77, 120, 12);
    this.pileFeuilles = [...this.pileG.children];
    this.feuilleMain = G(gm); S('rect', { x: -50, y: -8, width: 100, height: 12, rx: 2, fill: '#FFFDF7', stroke: '#DDD5C5', 'stroke-width': 1.2 }, this.feuilleMain);
    /* droite : la famille attend */
    const [df, dm] = this.PD.plans;
    S('rect', { x: 700, y: -300, width: 1600, height: 940, fill: '#E9ECE7' }, df);
    S('rect', { x: 700, y: 640, width: 1600, height: 700, fill: '#D7D5CB' }, df);
    S('rect', { x: 700, y: 632, width: 1600, height: 14, fill: '#C8C4B6' }, df);
    S('rect', { x: 1160, y: 210, width: 240, height: 250, rx: 8, fill: '#FFFFFF' }, df);
    S('rect', { x: 1174, y: 224, width: 212, height: 222, fill: '#F6EED9' }, df);
    S('rect', { x: 1276, y: 224, width: 8, height: 222, fill: '#FFFFFF' }, df);
    chaise(dm, 1120, 770, 1);
    chaise(dm, 1300, 770, 1);
    fauteuil(dm, 1560, 770, 0.78);
    this.poche = potence(dm, 1680, 770, 0.8, 'vide');
    this.mere = perso(dm, 'mere');
    this.adam = perso(dm, 'adam');
    this.separation = G(R);
    S('rect', { x: 951, y: -10, width: 18, height: 1100, fill: 'rgba(20,51,46,.10)' }, this.separation);
    S('rect', { x: 956, y: -10, width: 8, height: 1100, fill: '#FFFFFF' }, this.separation);
  },
  maj(u) {
    const e = K(u, -0.35, 0.4);
    tr(this.gauche, -960 * (1 - e), 0); tr(this.droite, 960 * (1 - e), 0); tr(this.separation, 0, -1100 * (1 - e));
    const zz = cle(u, [[0, 1.0], [10, 1.05]], ioS);
    camera(this.PG, 478 + 482 / zz + cle(u, [[0, -10], [10, 10]]), 560, zz, [0.7, 1]);
    camera(this.PD, 1442 - 482 / zz + cle(u, [[0, 10], [10, -10]]), 560, zz, [0.7, 1]);
    /* l’infirmière trie et écrit ; la pile grandit */
    const cycle = (u % 2.0) / 2.0, n = Math.floor(u / 2.0);
    const prend = Math.sin(Math.PI * borne(cycle * 1.4, 0, 1));
    this.infG.maj({ x: 690, y: 770, dir: -1, assis: 1, t: u, brasN: [-70 - 22 * prend, -30 + 8 * Math.sin(u * 9) * (1 - prend)], brasL: [-64, -40], tete: 8 + 4 * Math.sin(u * 0.8), penche: -6 });
    const nVis = borne(6 + n, 6, 14);
    this.pileFeuilles.forEach((f, i) => op(f, i < nVis ? 1 : 0));
    const pv = ioS(borne((cycle - 0.25) / 0.6, 0, 1));
    tr(this.feuilleMain, mix(585, 495, pv), mix(505, 540 - nVis * 5.5, pv) - 24 * Math.sin(Math.PI * pv), 1, (1 - pv) * 10);
    op(this.feuilleMain, cycle > 0.25 && cycle < 0.85 ? 1 : 0);
    /* la famille : la mère regarde sa montre, Adam balance les jambes */
    const montre = K(u, 2.4, 3.0) * (1 - K(u, 4.2, 4.8)) + K(u, 6.6, 7.1) * (1 - K(u, 8.0, 8.6));
    this.mere.maj({ x: 1132, y: 770, assis: 1, t: u, dec: 0.4, brasN: [-40 - 30 * montre, -60 - 50 * montre], brasL: [-36, -56], tete: 14 * montre - 2 });
    const jb = Math.sin(u * 3.3), jb2 = Math.sin(u * 3.3 + 1.4);
    this.adam.maj({ x: 1312, y: 690, s: 1, assis: 1, t: u, dec: 1.7, tibiaN: 16 * jb, tibiaL: 16 * jb2, brasN: [-30, -30], brasL: [-26, -34], tete: cle(u, [[0, 0], [3.3, 0], [3.9, -14], [5.6, -14], [6.2, 4]]), penche: -2 });
  }
});

/* ---------------------------------------------------------------------
   Scène 6 — Les constantes
   --------------------------------------------------------------------- */
const ICONES = {
  temp: g => { S('rect', { x: -7, y: -22, width: 14, height: 34, rx: 7, fill: 'none', stroke: C.eau, 'stroke-width': 4 }, g); S('circle', { cx: 0, cy: 16, r: 10, fill: C.eau }, g); },
  ta: g => { S('circle', { cx: 0, cy: 0, r: 20, fill: 'none', stroke: C.eau, 'stroke-width': 4 }, g); S('line', { x1: 0, y1: 0, x2: 10, y2: -11, stroke: C.eau, 'stroke-width': 4, 'stroke-linecap': 'round' }, g); },
  fc: g => { S('path', { d: 'M 0 18 C -30 -2 -22 -26 -8 -22 C -2 -20 0 -14 0 -12 C 0 -14 2 -20 8 -22 C 22 -26 30 -2 0 18 Z', fill: C.eau }, g); },
  spo2: g => { S('path', { d: 'M 0 -24 C 8 -10 18 0 18 10 A 18 18 0 0 1 -18 10 C -18 0 -8 -10 0 -24 Z', fill: C.eau }, g); }
};
scene({
  construire(R) {
    const P = this.P = plans(R, 2); const [fond, milieu] = P.plans;
    S('rect', { x: -400, y: -300, width: 2800, height: 920, fill: C.mur }, fond);
    S('rect', { x: -400, y: 430, width: 2800, height: 190, fill: C.murBas }, fond);
    S('rect', { x: -400, y: 620, width: 2800, height: 700, fill: C.sol }, fond);
    S('rect', { x: -400, y: 612, width: 2800, height: 14, fill: C.plinthe }, fond);
    S('rect', { x: 90, y: 120, width: 330, height: 290, rx: 10, fill: '#FFFFFF' }, fond);
    S('rect', { x: 104, y: 134, width: 302, height: 262, fill: 'url(#vitre)' }, fond);
    S('rect', { x: 251, y: 134, width: 8, height: 262, fill: '#FFFFFF' }, fond);
    chaise(milieu, 250, 780, 1);
    this.mere = perso(milieu, 'mere');
    this.pot = potence(milieu, 520, 780, 1);
    fauteuil(milieu, 700, 780, 1.1);
    this.adam = perso(milieu, 'adam');
    this.tubulure = S('path', { fill: 'none', stroke: '#C9D6D2', 'stroke-width': 3.5 }, milieu);
    /* chariot et pile */
    S('rect', { x: 1330, y: 700, width: 280, height: 16, rx: 6, fill: '#B5AEA2' }, milieu);
    S('rect', { x: 1340, y: 760, width: 260, height: 10, rx: 5, fill: '#C3BCB0' }, milieu);
    S('rect', { x: 1344, y: 716, width: 10, height: 60, fill: '#A59E92' }, milieu); S('rect', { x: 1586, y: 716, width: 10, height: 60, fill: '#A59E92' }, milieu);
    S('circle', { cx: 1350, cy: 782, r: 10, fill: '#7D766C' }, milieu); S('circle', { cx: 1590, cy: 782, r: 10, fill: '#7D766C' }, milieu);
    this.pileC = pile(milieu, 1470, 692, 12, 91, 170, 14);
    this.inf = perso(milieu, 'infirmiere');
    /* la feuille volante */
    this.feuille = G(milieu);
    const fg = G(this.feuille);
    S('rect', { x: 5, y: 8, width: 380, height: 470, rx: 6, fill: 'rgba(20,51,46,.14)' }, fg);
    S('rect', { x: 0, y: 0, width: 380, height: 470, rx: 6, fill: C.papier, stroke: '#E3DCCD', 'stroke-width': 2 }, fg);
    for (let i = 0; i < 9; i++) S('rect', { x: 30, y: 90 + i * 44, width: 320, height: 1.5, fill: '#DCE9F0' }, fg);
    S('rect', { x: 30, y: 44, width: 150, height: 8, rx: 3, fill: '#C9C1B2' }, fg);
    this.notes = CONFIG.constantes.map((c, i) => S('text', { x: 36, y: 128 + i * 88, 'font-size': 38, fill: '#24433D', class: 'serif', transform: 'skewX(-6)', text: c }, fg));
    /* cartes des mesures */
    const cles = ['temp', 'ta', 'fc', 'spo2'];
    this.cartes = CONFIG.constantes.map((c, i) => {
      const g = G(milieu);
      S('rect', { x: 0, y: 0, width: 470, height: 96, rx: 20, fill: '#FFFFFF', filter: 'url(#ombreDouce)' }, g);
      S('circle', { cx: 52, cy: 48, r: 32, fill: '#E2F3EF' }, g);
      ICONES[cles[i]](G(g, { transform: 'translate(52,48)' }));
      S('text', { x: 104, y: 63, 'font-size': 44, 'font-weight': 600, fill: C.vert, text: c }, g);
      return g;
    });
  },
  maj(u) {
    const P = this.P;
    camera(P, cle(u, [[0, 900], [7, 960], [15, 1000]]), cle(u, [[0, 520], [15, 540]]), cle(u, [[0, 1.04], [15, 1.0]], ioS), [0.7, 1]);
    this.mere.maj({ x: 262, y: 780, assis: 1, t: u, dec: 2.2, brasN: [-12, -66], brasL: [-8, -70], tete: cle(u, [[0, 4], [3, 4], [3.6, -6], [7, -6], [7.6, 4]]) });
    const pa = { x: 650, y: 642, s: 1.1, assis: 1, t: u, dec: 0.9, tibiaN: -64, tibiaL: -60, brasN: [-34, -44], brasL: [-20, -30], tete: cle(u, [[0, -4], [4, -4], [4.6, -16], [6.5, -16], [7.2, 6], [11, 6], [11.6, -4]]), penche: -14 };
    this.adam.maj(pa);
    const m = this.adam.main(pa), sh = this.adam.etat.epaule;
    const hx = pa.x + pa.s * (4 + m.x * 1), hy = pa.y + pa.s * (sh + m.y);
    void hx; void hy;
    const ax = pa.x + pa.s * 36, ay = pa.y + pa.s * (sh + 52);
    this.tubulure.setAttribute('d', `M 508 352 C 500 460, ${r2(ax - 120)} ${r2(ay + 40)}, ${r2(ax)} ${r2(ay)}`);
    const gp = (u % 0.9) / 0.9;
    this.pot.goutte.setAttribute('cy', r2(-448 + 18 * entree(gp)));
    op(this.pot.goutte, gp < 0.92 ? 1 : 0);
    /* infirmière : mesures, puis écrit */
    const mesure = Math.max(...[1.0, 2.2, 3.4, 4.6].map(a => Math.sin(Math.PI * lin(u, a - 0.4, a + 0.6))));
    const ecrit = K(u, 7.4, 7.9) * (1 - K(u, 9.6, 10.0));
    const nx = mix(1070, 1100, K(u, 6.6, 7.4));
    this.inf.maj({ x: nx, y: 776, dir: -1, t: u, brasN: [-40 - 30 * mesure * (1 - ecrit) - 30 * ecrit, -40 * mesure - 50 * ecrit + 6 * ecrit * Math.sin(u * 10)], brasL: [-50 * ecrit, -50 * ecrit], tete: 6 * ecrit + 4 * mesure });
    /* cartes */
    this.cartes.forEach((c, i) => {
      const a = 1.0 + i * 1.2, k = K(u, a, a + 0.55), vers = K(u, 7.0 + i * 0.18, 7.8 + i * 0.18);
      const x = mix(mix(1200, 1170, k), 1220, vers), y = mix(206 + i * 108, 250 + i * 80, vers);
      tr(c, x, y, mix(1, 0.4, vers));
      op(c, k * (1 - vers));
    });
    /* feuille : apparaît, se remplit, glisse sur la pile, disparaît */
    const kf = K(u, 6.9, 7.6), kp = K(u, 9.9, 11.0), kd = K(u, 11.1, 12.0);
    const fx = mix(1190, 1402, kp), fy = mix(196, 600, kp) - 40 * kd;
    this.feuille.setAttribute('transform', `translate(${r2(fx)},${r2(fy)}) rotate(${r2(mix(-2, 0, kp))}) scale(${r2(mix(mix(0.55, 0.92, kf), 0.36, kp) * 1000) / 1000},${r2(mix(mix(0.55, 0.92, kf), 0.05, kp) * 1000) / 1000})`);
    op(this.feuille, kf * (1 - kd));
    this.notes.forEach((nt, i) => op(nt, K(u, 7.6 + i * 0.45, 8.0 + i * 0.45)));
  }
});

/* ---------------------------------------------------------------------
   Scène 7 — Tout recommence
   --------------------------------------------------------------------- */
scene({
  construire(R) {
    const P = this.P = plans(R, 3); const [fond, milieu, dessus] = P.plans;
    S('rect', { x: -400, y: -300, width: 2800, height: 920, fill: C.mur }, fond);
    S('rect', { x: -400, y: 430, width: 2800, height: 190, fill: C.murBas }, fond);
    S('rect', { x: -400, y: 620, width: 2800, height: 700, fill: C.sol }, fond);
    S('rect', { x: -400, y: 612, width: 2800, height: 14, fill: C.plinthe }, fond);
    /* calendrier mural */
    const cal = this.cal = G(fond, { transform: 'translate(1310,110)' });
    S('rect', { x: 6, y: 10, width: 330, height: 380, rx: 12, fill: 'rgba(20,51,46,.12)' }, cal);
    S('rect', { x: 0, y: 0, width: 330, height: 380, rx: 12, fill: '#FFFFFF' }, cal);
    this.pages = [];
    for (let k = CONFIG.semaines; k >= 0; k--) {
      const g = G(cal);
      S('rect', { x: 0, y: 0, width: 330, height: 380, rx: 12, fill: '#FFFFFF' }, g);
      S('rect', { x: 0, y: 0, width: 330, height: 76, rx: 12, fill: C.vert }, g);
      S('rect', { x: 0, y: 50, width: 330, height: 26, fill: C.vert }, g);
      if (k === 0) S('text', { x: 165, y: 248, 'text-anchor': 'middle', 'font-size': 50, 'font-weight': 600, fill: C.vert, text: 'Aujourd’hui' }, g);
      else {
        S('text', { x: 165, y: 236, 'text-anchor': 'middle', 'font-size': 120, 'font-weight': 600, fill: k === CONFIG.semaines ? C.eau : C.vert, text: '+ ' + k }, g);
        S('text', { x: 165, y: 300, 'text-anchor': 'middle', 'font-size': 38, fill: C.gris4, text: k > 1 ? 'semaines' : 'semaine' }, g);
      }
      this.pages[k] = g;
    }
    [60, 130, 200, 270].forEach(x => S('rect', { x, y: -14, width: 12, height: 34, rx: 6, fill: '#7D766C' }, cal));
    /* bureau */
    S('rect', { x: 760, y: 540, width: 520, height: 18, rx: 6, fill: C.boisFonce }, milieu);
    S('rect', { x: 775, y: 558, width: 490, height: 190, rx: 6, fill: '#E3D7C4' }, milieu);
    S('rect', { x: 775, y: 620, width: 490, height: 10, fill: C.eau, opacity: 0.55 }, milieu);
    livreFerme(milieu, 820, 540, 190, 18, 34);
    pile(milieu, 1160, 532, 22, 123, 150, 12);
    this.medecin = perso(milieu, 'medecin');
    this.inf2 = perso(milieu, 'infirmiere2');
    this.aide = perso(milieu, 'aide');
    this.q = [pointQ(milieu, 58), pointQ(milieu, 50), pointQ(milieu, 50)];
    /* le registre se rouvre à la première page (vue de dessus) */
    this.voile = S('rect', { x: -400, y: -300, width: 2800, height: 1700, fill: C.creme }, dessus);
    this.livre = G(dessus);
    this.reg = registre(this.livre, { id: 'b', graine: 300, debutLivre: true, planches: 2 });
    this.un = G(this.livre);
    S('circle', { cx: PAGE.x0 + PAGE.l - 42, cy: 755, r: 38, fill: 'none', stroke: C.eau, 'stroke-width': 6 }, this.un);
    this.main = mainDessus(this.livre);
  },
  maj(u) {
    const P = this.P;
    camera(P, cle(u, [[0, 900], [7, 960], [10, 980]]), cle(u, [[0, 520], [10, 540]]), cle(u, [[0, 1.0], [7, 1.03], [10, 1.05]], ioS), [0.75, 1, 1]);
    const fm = t => mix(-160, 640, K(t, 0.4, 2.8, ioS));
    const m = marcheur(fm, u, 112);
    const ouvre = K(u, 3.1, 3.8) * (1 - K(u, 8.2, 8.9));
    this.medecin.maj({ x: m.x, y: 774, marche: m.marche, phase: m.phase, t: u, brasN: [-20 * ouvre, -150 * ouvre], brasL: [-26 * ouvre, -36 * ouvre], tete: cle(u, [[2.6, 0], [3.0, 12], [4.4, 12], [5.0, -4], [7.0, -8], [8.0, 2]]) });
    const f2 = t => mix(-260, 190, K(t, 4.4, 6.6, ioS)), f3 = t => mix(-420, 420, K(t, 4.6, 6.9, ioS));
    const m2 = marcheur(f2, u, 105), m3 = marcheur(f3, u, 108);
    const lev2 = K(u, 6.8, 7.4), lev3 = K(u, 7.0, 7.6);
    this.inf2.maj({ x: m2.x, y: 752, s: 0.97, marche: m2.marche, phase: m2.phase, t: u, dec: 1.1, brasN: [-26 * lev2, -36 * lev2], brasL: [-22 * lev2, -40 * lev2], tete: 6 * lev2 });
    this.aide.maj({ x: m3.x, y: 762, s: 0.99, marche: m3.marche, phase: m3.phase, t: u, dec: 2.4, brasN: [-28 * lev3, -34 * lev3], brasL: [-24 * lev3, -38 * lev3], tete: 4 * lev3 });
    [[3.4, () => [m.x + 18, 250]], [6.9, () => [m2.x + 10, 270]], [7.2, () => [m3.x + 10, 254]]].forEach(([a, pos], i) => {
      const k = lin(u, a, a + 0.5), [x, y] = pos();
      tr(this.q[i], x, y - 10 * sortie(k) + 4 * Math.sin(u * 2 + i), ressort(k));
      op(this.q[i], Math.min(1, k * 3) * (1 - K(u, 9.9, 10.4)));
    });
    /* calendrier : 8 semaines */
    const kc = lin(u, 7.4, 9.8), pos = kc * CONFIG.semaines;
    for (let k = 0; k <= CONFIG.semaines; k++) {
      const g = this.pages[k];
      if (k < CONFIG.semaines) {
        const f = borne(pos - k, 0, 1), fi = io(f);
        if (f >= 1) { op(g, 0); continue; }
        op(g, 1); g.setAttribute('transform', `translate(0,0) scale(1,${r2(Math.max(0.001, Math.cos(Math.PI * fi * 0.5)) * 1000) / 1000})`);
      } else op(g, 1);
    }
    /* le registre se rouvre */
    const kv = K(u, 9.9, 10.6);
    op(this.voile, 0.9 * kv);
    op(this.livre, kv);
    const sl = mix(0.5, 0.64, kv);
    tr(this.livre, 960 - 960 * sl, 400 - 470 * sl + 30 * (1 - kv), sl);
    const ko = lin(u, 10.7, 11.8);
    /* couverture fermée puis ouverte : la « page qui tourne » est la couverture */
    if (ko >= 1) this.reg.maj(0, 0); else this.reg.maj(-1, Math.max(0.0001, io(ko)), true);
    op(this.un, K(u, 11.6, 12.1));
    const km = K(u, 11.7, 12.6);
    const fxm = mix(1700, PAGE.x0 + 170, km) + 60 * ioS(lin(u, 12.6, 13.2)), fym = mix(1050, 290, km);
    this.main.maj(fxm, fym, fxm + 140, fym + 800);
    op(this.main.g, km > 0 ? 1 : 0);
  }
});

/* ---------------------------------------------------------------------
   Scène 8 — Le constat (fond sombre ; les mots sont en HTML)
   --------------------------------------------------------------------- */
const FEUILLES_FIN = [];
scene({
  construire(R) {
    S('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: C.vert }, R);
    const Rn = alea(808);
    this.ombres = [];
    for (let i = 0; i < 10; i++) {
      const g = G(R);
      S('rect', { x: -45, y: -60, width: 90, height: 120, rx: 6, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2 }, g);
      const cote = i % 4;
      const x = cote === 0 ? 60 + Rn() * 120 : cote === 1 ? 1740 - Rn() * 60 : 200 + Rn() * 1500;
      const y = cote === 2 ? 70 + Rn() * 50 : cote === 3 ? 1010 - Rn() * 50 : 120 + Rn() * 840;
      this.ombres.push({ g, x, y, r: Rn() * 360, v: 8 + Rn() * 10 });
    }
  },
  maj(u) {
    this.ombres.forEach((o, i) => { tr(o.g, o.x + o.v * Math.sin(u * 0.4 + i), o.y + o.v * u * 0.6, 1, o.r + u * 3); op(o.g, 0.07 * K(u, 0, 1.2)); });
  }
});

/* ---------------------------------------------------------------------
   Scène 9 — La question : les feuilles se rassemblent en un point
   --------------------------------------------------------------------- */
scene({
  construire(R) {
    S('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: C.vert }, R);
    this.halo = S('circle', { cx: 960, cy: 330, r: 10, fill: 'url(#halo)' }, R);
    const Rn = alea(909);
    this.feuilles = [];
    for (let i = 0; i < 40; i++) {
      const g = G(R);
      const w = 70 + Rn() * 50, h = w * 1.3;
      feuille(g, w, h, 500 + i, { fond: '#FFFDF7' });
      g.firstChild.setAttribute('transform', `translate(${-w / 2},${-h / 2})`);
      [...g.children].forEach(c => c.setAttribute('transform', `translate(${-w / 2},${-h / 2})`));
      const a = Math.PI * (0.92 + 1.16 * Rn()), d = 1250 + Rn() * 200; /* depuis le haut et les côtés : rien ne traverse la question */
      this.feuilles.push({ g, x: 960 + Math.cos(a) * d, y: 330 + Math.sin(a) * d * 0.7, r: (Rn() - 0.5) * 300, t0: -0.3 + (i / 40) * 1.0 + Rn() * 0.15, du: 1.0 + Rn() * 0.3 });
    }
    this.coeur = S('circle', { cx: 960, cy: 330, r: 0, fill: '#F2FFFC' }, R);
  },
  maj(u) {
    this.feuilles.forEach(f => {
      const p = lin(u, f.t0, f.t0 + f.du);
      if (p <= 0 || p >= 1) { op(f.g, 0); return; }
      op(f.g, Math.min(1, p * 4) * (1 - K(p, 0.75, 1)));
      const e = io(p);
      tr(f.g, mix(f.x, 960, e), mix(f.y, 330, e), mix(1, 0.08, entree(p)), f.r * (1 - e));
    });
    const kh = K(u, 0.2, 1.9);
    this.halo.setAttribute('r', r2(30 + 230 * kh + 8 * Math.sin(u * 2.2) * kh));
    op(this.halo, kh);
    this.coeur.setAttribute('r', r2(Math.max(0, 26 * sortie(lin(u, 0.4, 1.6)) + 2 * Math.sin(u * 2.2) * lin(u, 0.4, 1.6))));
    op(this.coeur, K(u, 0.4, 1.0));
  }
});

/* =====================================================================
   REPÈRES PERMANENTS : horloge, chronomètre d’attente, pastilles
   ===================================================================== */
const HUD = {};
(function construireHUD() {
  const ombre = S('filter', { id: 'ombreDouce', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
  S('feDropShadow', { dx: 0, dy: 8, stdDeviation: 12, 'flood-color': '#14332E', 'flood-opacity': 0.18 }, ombre);
  const ombreP = S('filter', { id: 'ombrePastille', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
  S('feDropShadow', { dx: 0, dy: 4, stdDeviation: 5, 'flood-color': '#0B1F1B', 'flood-opacity': 0.28 }, ombreP);
  const halo = S('radialGradient', { id: 'halo' }, defs);
  S('stop', { offset: 0, 'stop-color': '#E9FFF9', 'stop-opacity': 1 }, halo);
  S('stop', { offset: 0.18, 'stop-color': '#8FE3D3', 'stop-opacity': 0.9 }, halo);
  S('stop', { offset: 0.5, 'stop-color': '#1C9C8A', 'stop-opacity': 0.35 }, halo);
  S('stop', { offset: 1, 'stop-color': '#1C9C8A', 'stop-opacity': 0 }, halo);

  /* carte : horloge + heure + chronomètre. Repère local : coin haut gauche. */
  const carte = HUD.carte = G(calqueHUD);
  HUD.fondCarte = S('rect', { x: 0, y: 0, width: 470, height: 128, rx: 24, fill: 'rgba(255,255,255,.94)', filter: 'url(#ombreDouce)' }, carte);
  /* horloge (groupe séparé : à l’ouverture elle est grande, au centre) */
  const h = HUD.horloge = G(calqueHUD);
  S('circle', { cx: 0, cy: 0, r: 48, fill: '#FFFFFF', stroke: C.vert, 'stroke-width': 5 }, h);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, l = i % 3 ? 6 : 10;
    S('line', { x1: Math.sin(a) * (40 - l), y1: -Math.cos(a) * (40 - l), x2: Math.sin(a) * 40, y2: -Math.cos(a) * 40, stroke: C.vert, 'stroke-width': i % 3 ? 2 : 3.4, 'stroke-linecap': 'round' }, h);
  }
  HUD.aigH = S('line', { x1: 0, y1: 6, x2: 0, y2: -22, stroke: C.vert, 'stroke-width': 6, 'stroke-linecap': 'round' }, h);
  HUD.aigM = S('line', { x1: 0, y1: 8, x2: 0, y2: -34, stroke: C.vert, 'stroke-width': 4, 'stroke-linecap': 'round' }, h);
  HUD.aigS = S('line', { x1: 0, y1: 10, x2: 0, y2: -38, stroke: C.eau, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, h);
  S('circle', { cx: 0, cy: 0, r: 4.5, fill: C.vert }, h);
  HUD.heure = S('text', { x: 128, y: 56, 'font-size': 44, 'font-weight': 600, fill: C.vert, text: '8 h 00' }, carte);
  S('text', { x: 129, y: 94, 'font-size': 21, 'font-weight': 500, fill: C.gris4, 'letter-spacing': 1, text: 'Heure' }, carte);
  HUD.sep = S('rect', { x: 286, y: 24, width: 2, height: 80, fill: '#E4DED3' }, carte);
  const chrono = HUD.chrono = G(carte);
  S('text', { x: 312, y: 94, 'font-size': 21, 'font-weight': 500, fill: C.gris4, 'letter-spacing': 1, text: 'Attente' }, chrono);
  HUD.chronoVal = S('text', { x: 310, y: 56, 'font-size': 44, 'font-weight': 600, fill: C.eau, text: '0 min' }, chrono);
  HUD.chronoAnneau = S('circle', { cx: 0, cy: 0, r: 60, fill: 'none', stroke: C.orange, 'stroke-width': 4 }, chrono);

  /* pastilles numérotées */
  HUD.pastilles = CONFIG.pastilles.map(p => {
    const g = G(calqueHUD);
    const halo = S('circle', { cx: 0, cy: 0, r: 46, fill: 'none', stroke: '#8FE3D3', 'stroke-width': 6 }, g);
    S('circle', { cx: 0, cy: 0, r: 27, fill: C.eau, stroke: '#FFFFFF', 'stroke-width': 3, filter: 'url(#ombrePastille)' }, g);
    S('text', { x: 0, y: 11, 'text-anchor': 'middle', 'font-size': 31, 'font-weight': 600, fill: '#FFFFFF', text: String(p.n) }, g);
    op(g, 0);
    return { def: p, g, halo };
  });
})();
const POS_CARTE = { x: 1354, y: 50 };
const POS_HORLOGE_CARTE = { x: 60, y: 64 };
const COLONNE = { x: 1797, y0: 262, pas: 68 };

function majHUD(t) {
  /* --- horloge --- */
  const min = minutesHorloge(t);
  let secondes = 0;
  if (t < 2.2) secondes = -4 + Math.min(4, Math.floor(borne((t - 0.25) / 0.34, 0, 4)) + sortie(lin(((t - 0.25) / 0.34) % 1, 0, 0.35)) * ((t - 0.25) / 0.34 < 4 ? 1 : 0));
  const totMin = min + secondes / 60;
  const hh = 8 + totMin / 60;
  HUD.aigM.setAttribute('transform', `rotate(${r2(totMin * 6)})`);
  HUD.aigH.setAttribute('transform', `rotate(${r2(hh * 30)})`);
  HUD.aigS.setAttribute('transform', `rotate(${r2(secondes * 6)})`);
  op(HUD.aigS, 1 - K(t, 2.0, 2.8));
  const mAff = Math.floor(min + 1e-6);
  const hAff = 8 + Math.floor(mAff / 60), mm = mAff % 60;
  const heure = `${hAff} h ${String(mm).padStart(2, '0')}`;
  if (HUD.heure.textContent !== heure) HUD.heure.textContent = heure;
  /* --- chronomètre --- */
  const att = attente(t), attAff = Math.floor(att + 1e-6);
  const v = `${attAff} min`;
  if (HUD.chronoVal.textContent !== v) HUD.chronoVal.textContent = v;
  HUD.chronoVal.setAttribute('fill', att > CONFIG.seuilOrange + 1e-6 ? C.orange : C.eau);
  /* --- position de la carte (scène 5 : au centre, plus grande) --- */
  const s5 = SC[5], s6 = SC[6];
  const kc = K(t, s5.debut + 0.5, s5.debut + 1.5) * (1 - K(t, s5.debut + 8.4, s5.debut + 9.5));
  const zc = mix(1, 1.6, kc);
  const cxCarte = mix(POS_CARTE.x, 960 - 235 * 1.6, kc), cyCarte = mix(POS_CARTE.y, 36, kc);
  tr(HUD.carte, cxCarte, cyCarte, zc);
  const tFige = s5.debut + 6;
  const puls = lin(t, tFige, tFige + 0.9);
  tr(HUD.chronoAnneau, 368, 46, 1, 0, 1); HUD.chronoAnneau.setAttribute('r', r2(40 + 60 * sortie(puls)));
  op(HUD.chronoAnneau, (puls > 0 && puls < 1) ? 0.8 * (1 - puls) : 0);
  const pulsVal = 1 + 0.12 * Math.sin(Math.PI * lin(t, tFige, tFige + 0.6));
  HUD.chronoVal.setAttribute('transform', `translate(310,56) scale(${r2(pulsVal * 100) / 100}) translate(-310,-56)`);
  /* --- ouverture : la grande horloge vient se ranger dans la carte --- */
  const kh = K(t, 1.75, 2.85);
  const hx = mix(960, cxCarte + POS_HORLOGE_CARTE.x * zc, kh), hy = mix(400, cyCarte + POS_HORLOGE_CARTE.y * zc, kh);
  tr(HUD.horloge, hx, hy, mix(3.1, zc, kh));
  const visCarte = K(t, 2.4, 3.0) * (1 - K(t, s6.debut + 13.6, s6.debut + 14.5));
  op(HUD.fondCarte, visCarte);
  op(HUD.heure, visCarte); op(HUD.heure.nextSibling, visCarte); op(HUD.sep, visCarte);
  op(HUD.chrono, K(t, 3.0, 3.5) * (1 - K(t, s6.debut + 13.6, s6.debut + 14.5)));
  op(HUD.horloge, (1 - K(t, s6.debut + 13.6, s6.debut + 14.5)));
  /* --- pastilles --- */
  const s8 = SC[8], s9 = SC[9];
  HUD.pastilles.forEach((p, i) => {
    const d = p.def, t0 = debut(d.scene) + d.a;
    if (t < t0) { op(p.g, 0); return; }
    const slotX = COLONNE.x, slotY = COLONNE.y0 + i * COLONNE.pas;
    const kp = lin(t, t0, t0 + 0.5), kf = K(t, t0 + 1.4, t0 + 2.3);
    let x = mix(d.x, slotX, kf), y = mix(d.y, slotY, kf) - Math.sin(Math.PI * kf) * 70;
    let s = ressort(kp) * mix(1.35, 1, kf);
    /* scène 9 : rassemblement en anneau autour du point lumineux */
    const kr = K(t, s9.debut + 0.1 + i * 0.08, s9.debut + 1.6 + i * 0.08);
    const ang = -Math.PI / 2 + i * Math.PI / 3, R = 150;
    x = mix(x, 960 + Math.cos(ang) * R, kr); y = mix(y, 330 + Math.sin(ang) * R, kr);
    s *= mix(1, 1.1, kr);
    tr(p.g, x, y, s);
    op(p.g, Math.min(1, kp * 3) * (1 - K(t, DUREE - 0.5, DUREE - 0.05)));
    /* scène 8 : les pastilles s’éclairent avec le mot qui les concerne */
    const groupe = [0, 1, 0, 1, 2, 2][i];
    const tm = s8.debut + 0.45 + groupe * 1.15;
    const kh2 = lin(t, tm, tm + 1.1);
    const vis = kh2 > 0 && kh2 < 1 ? Math.sin(Math.PI * kh2) : 0;
    op(p.halo, vis * 0.9); p.halo.setAttribute('r', r2(30 + 18 * sortie(kh2)));
  });
}

/* =====================================================================
   TEXTES : bandeau bas, constat, question, mention
   ===================================================================== */
const $ = id => document.getElementById(id);
const bandeau = $('bandeau'), bl1 = bandeau.children[0], bl2w = bandeau.children[1], bl2 = bl2w.children[0];
const constat = $('constat'), question = $('question'), mention = $('mention'), voile = $('voile');
mention.textContent = CONFIG.mention;
const s8 = SC[8], s9 = SC[9];
const mots = s8.mots.map((m, i) => { const d = document.createElement('div'); d.className = 'mot'; d.textContent = m; d.style.top = (232 + i * 168) + 'px'; constat.appendChild(d); return d; });
const phrase = document.createElement('div'); phrase.className = 'phrase';
{ const p = s8.phrase, k = p.indexOf('C’est'); if (k > 0) { phrase.append(document.createTextNode(p.slice(0, k))); const b = document.createElement('b'); b.textContent = p.slice(k); phrase.append(b); } else phrase.textContent = p; }
constat.appendChild(phrase);
question.textContent = s9.questionLignes;
const ENTREE = 0.5, SORTIE = 0.4;
function style(el, o, dy) { el.style.opacity = r2(borne(o, 0, 1) * 1000) / 1000; el.style.transform = dy ? `translateY(${r2(dy)}px)` : ''; }
function majTextes(t) {
  const x = TEXTES.find(e => t >= e.a - 0.01 && t < e.fin + SORTIE);
  if (!x) style(bandeau, 0);
  else {
    if (bl1.textContent !== x.l1 || bl2.textContent !== x.l2) {
      bl1.textContent = x.l1; bl2.textContent = x.l2; bl2w.style.height = '';
      /* bandeau calé à 96 px du bas quand les deux lignes sont affichées */
      x.h2 = bl2w.offsetHeight; bandeau.style.top = (1080 - 96 - bandeau.offsetHeight) + 'px';
    }
    /* ligne 2 tardive (scène 4) : le bandeau se déplie vers le bas, la ligne 1 ne bouge pas */
    if (x.b - x.a > 1.5) bl2w.style.height = r2(x.h2 * K(t, x.b - 0.1, x.b + 0.45)) + 'px';
    else if (bl2w.style.height) bl2w.style.height = '';
    const ks = 1 - K(t, x.fin, x.fin + SORTIE);
    const kb = K(t, x.a, x.a + ENTREE);
    style(bandeau, kb * ks, 0);
    const k1 = K(t, x.a + 0.08, x.a + 0.08 + ENTREE), k2 = K(t, x.b, x.b + ENTREE);
    style(bl1, k1, 20 * (1 - k1)); style(bl2, k2, 20 * (1 - k2));
  }
  /* mention fictive (scène 0) */
  style(mention, K(t, 2.6, 3.2) * (1 - K(t, SC[0].fin - 0.6, SC[0].fin - 0.1)));
  /* scène 8 */
  const u8 = t - s8.debut;
  const finConstat = 1 - K(u8, s8.duree - 0.4, s8.duree + 0.15);
  mots.forEach((m, i) => { const k = K(u8, 0.45 + i * 1.15, 0.45 + i * 1.15 + 0.6); style(m, k * finConstat, 20 * (1 - k)); });
  { const k = K(u8, 3.9, 4.5); style(phrase, k * finConstat, 20 * (1 - k)); }
  /* scène 9 */
  const u9 = t - s9.debut;
  { const k = K(u9, 0.0, 0.5); style(question, k * (1 - K(u9, s9.duree - 0.5, s9.duree - 0.05)), 20 * (1 - k)); }
  style(voile, K(t, DUREE - 0.5, DUREE - 0.05));
}

/* =====================================================================
   MONTAGE : visibilité et transitions entre scènes
   ===================================================================== */
const RACINES = SCENES.map(() => null);
SCENES.forEach((sc, i) => { const r = G(calqueScenes); RACINES[i] = r; sc.construire(r); r.style.display = 'none'; });

function allerA(t) {
  t = borne(t, 0, DUREE);
  SCENES.forEach((sc, i) => {
    const d = SC[i]; if (!d) return;
    const r = RACINES[i];
    const suivante = SC[i + 1];
    const tIn = d.transition === 'glisse' || d.transition === 'partage' ? 0.35 : 0.3;
    const tOut = suivante ? (suivante.transition === 'glisse' || suivante.transition === 'partage' ? 0.35 : 0.3) : 0;
    const vis = t >= d.debut - tIn && t < d.fin + tOut;
    if (!vis) { if (r.style.display !== 'none') r.style.display = 'none'; return; }
    if (r.style.display === 'none') r.style.display = '';
    let o = 1, x = 0;
    if (d.transition === 'fondu' && i > 0) o = K(t, d.debut - tIn, d.debut + tIn);
    if (d.transition === 'glisse') x = 1920 * (1 - K(t, d.debut - tIn, d.debut + tIn));
    if (suivante && suivante.transition === 'glisse') x -= 1920 * K(t, suivante.debut - tOut, suivante.debut + tOut);
    op(r, o); tr(r, x, 0);
    sc.maj(t - d.debut, t);
  });
  majHUD(t);
  majTextes(t);
  return t;
}

/* minutage (pour rendre.js et minutage.json) */
function minutage() {
  return {
    duree: DUREE,
    scenes: SC.map(s => ({ numero: s.i, id: s.id, titre: s.titre, debut: s.debut, fin: s.fin, duree: s.duree })),
    textes: TEXTES.map(x => ({ scene: x.scene, ligne1: x.l1, ligne2: x.l2, debutLigne1: r2(x.a), debutLigne2: r2(x.b), entierementVisible: r2(Math.max(x.a + 0.08, x.b) + ENTREE), fin: r2(x.fin + SORTIE) })),
    constat: { mots: s8.mots.map((m, i) => ({ texte: m, debut: r2(s8.debut + 0.45 + i * 1.15), fin: r2(s8.fin + 0.15) })), phrase: { texte: s8.phrase, debut: r2(s8.debut + 3.9), fin: r2(s8.fin + 0.15) } },
    question: { texte: s9.question, debut: r2(s9.debut), entierementVisible: r2(s9.debut + 0.5), fin: r2(s9.fin - 0.05) },
    pastilles: CONFIG.pastilles.map(p => ({ numero: p.n, sens: p.sens, apparition: r2(debut(p.scene) + p.a), rangee: r2(debut(p.scene) + p.a + 2.3) })),
    mention: { texte: CONFIG.mention, debut: 2.6, fin: SC[0].fin - 0.1 }
  };
}
/* instant « texte entièrement affiché » de chaque scène (images de contrôle) */
function instantsImages() {
  return SC.map(s => {
    if (s.mots) return { scene: s.i, id: s.id, t: r2(s.debut + 5.2) };
    if (s.question) return { scene: s.i, id: s.id, t: r2(s.debut + 2.2) };
    const x = TEXTES.filter(e => e.scene === s.i)[0];
    return { scene: s.i, id: s.id, t: r2(Math.min(x.fin - 0.3, Math.max(x.b + ENTREE + 1.5, s.debut + s.duree * 0.6))) };
  });
}
window.CONFIG = CONFIG;
window.DUREE = DUREE;
window.allerA = allerA;
window.minutage = minutage;
window.instantsImages = instantsImages;
window.pret = (async () => {
  await Promise.all(['600 70px "IBM Plex Sans"', '400 42px "IBM Plex Sans"', '500 24px "IBM Plex Sans"', '500 40px "IBM Plex Mono"', '600 40px "IBM Plex Mono"', '400 54px "Source Serif 4"', '600 54px "Source Serif 4"'].map(f => document.fonts.load(f, 'Aàé€₂0')));
  await document.fonts.ready;
  allerA(0);
  return true;
})();
