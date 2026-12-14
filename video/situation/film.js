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
      textes: [{ l1: '8 h 00. Hôpital de jour.', l2: '{prenom}, 9 ans, vient pour sa perfusion de biothérapie.\nComme toutes les 8 semaines.', a: 2.3, b: 2.9 }] },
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
      textes: [{ l1: 'Qui peut retrouver ces informations ?', l2: 'Ni le médecin, ni l’équipe suivante.\nDans 8 semaines, tout recommence.', a: 0.8, b: 1.4 }] },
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
    { n: 2, scene: 2, a: 10.7, x: 1470, y: 400, sens: 'Recalculer la dose à la main' },
    { n: 3, scene: 3, a: 11.4, x: 860, y: 300, sens: 'Aller aux archives pour les cures précédentes' },
    { n: 4, scene: 4, a: 9.2, x: 960, y: 440, sens: 'Une information critique enfouie' },
    { n: 5, scene: 6, a: 11.6, x: 1520, y: 520, sens: 'Des constantes notées, enregistrées nulle part' },
    { n: 6, scene: 7, a: 8.6, x: 760, y: 210, sens: 'Personne ne retrouve rien, aucun suivi, tout recommence' }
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
    const z = cle(u, [[0.9, 1.22], [3.4, 1.0], [9.5, 1.035]]);
    const cx = cle(u, [[0.9, 1000], [3.4, 960], [9.5, 1000]]), cy = cle(u, [[0.9, 330], [3.4, 540], [9.5, 530]]);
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
    this.inf.maj({ x: i.x, y: mix(700, 732, K(u, 4.6, 6.4)), s: 1, dir: Math.abs(dir) < 0.06 ? 0.06 : dir, marche: i.marche, phase: i.phase, t: u, brasN: [-55 * accueil, -40 * accueil], tete: -6 * accueil, brasL: [-20 * (1 - tourne), -50 * (1 - tourne)] });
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
    S('circle', { cx: 0, cy: 0, r: 27, fill: C.eau, filter: 'url(#ombrePastille)' }, g);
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
const bandeau = $('bandeau'), bl1 = bandeau.children[0], bl2 = bandeau.children[1];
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
    if (bl1.textContent !== x.l1) bl1.textContent = x.l1;
    if (bl2.textContent !== x.l2) bl2.textContent = x.l2;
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
