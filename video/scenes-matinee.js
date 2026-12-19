/* =====================================================================
   HDJ — video/scenes-matinee.js : film « La même matinée, avec HDJ »
   (docs/VIDEO-REPONSE.md, version 3), réponse point par point à la vidéo
   des problèmes « Arrêt sur image » (docs/VIDEO-PROBLEMES.md).
   Rendu par video/matinee.js.

   La matinée d'Adam BOUKILI (dossier fictif 2026-00148, base
   demo/matinee.json, mardi 10/11/2026, 8 h 30) rejouée dans l'application
   réelle, dans l'ordre des dix problèmes. Chaque chapitre :
     1. le RAPPEL : l'image figée et grise du problème (tirée de la vidéo des
        problèmes : arret-01.png … arret-10.png), plein écran, avec son
        étiquette rouge « ✕ problème » au centre ; tant que l'image manque,
        un carton sombre provisoire ; puis une image noire ;
     2. la RÉPONSE : l'application ; l'étiquette reste en haut à gauche et
        bascule au vert « ✓ » quand l'application répond ; le compteur
        « Problèmes résolus : N / 10 » saute et la jauge de risque perd un cran.
   Un segment par rappel et un par réponse (rappel-N, reponse-N) : chacun
   commence après une image noire et finit sur une image noire. Un montage
   alterné (problème puis réponse) peut donc être assemblé sans rien refaire.

   Codes visuels de la vidéo de l'utilisateur (video/ouverture/CHARTE.md) :
   un calque (#vm, dans #vs-racine du studio, jamais zoomé) recalculé en Node
   à chaque image. Le studio garde : application, curseur, zooms, défilements.

   Règle : rien de l'application n'est retouché à l'image.

   CONFIGURATION : tout ce qui peut changer (problèmes, textes, couleurs,
   valeurs saisies, durées, dessin de la jauge, dossier des images d'arrêt)
   est dans l'objet CONFIG ci-dessous.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { marquer } = require('./scenes');

const W = 1920, H = 1080;
const MODAL = '#modal-root';
const SCRATCHPAD = '/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad';

/* =====================================================================
   CONFIGURATION DU FILM
   ===================================================================== */
const CONFIG = {
  horloge: '2026-11-10T08:30:00',   /* date et heure de la page (figées) */
  code: 'AAA111',                   /* Dr Y. MOUSSADDEK */

  /* les dix problèmes, DANS L'ORDRE de la vidéo des problèmes.
     etiquette : texte EXACT de l'étiquette de la vidéo des problèmes ;
     sousTitre : [ligne 1 (mots orange entre *astérisques*), ligne 2] ;
     scene : écran de l'application qui répond (voir SCENES en fin de fichier). */
  problemes: [
    { scene: 'planning', etiquette: 'Planning tenu à la main', sousTitre: ['Un fauteuil, *un enfant*', 'la double réservation est refusée'] },
    { scene: 'journee', etiquette: 'Registre papier : information difficile à trouver', sousTitre: ['Tout ce qui est prévu, *sur un écran*', 'séance, dose, fauteuil : sans chercher'] },
    { scene: 'dose', etiquette: 'Dose recalculée à la main', sousTitre: ['La dose se calcule *au poids du jour*', "140 mg au lieu de 125 mg : l'écart est signalé"] },
    { scene: 'decision', etiquette: 'Aucun partage entre soignants', sousTitre: ['La décision du médecin est *écrite et signée*', "visible par toute l'équipe, à chaque cure"] },
    { scene: 'archives', etiquette: 'Historique éparpillé dans les archives', sousTitre: ['Toutes les cures précédentes, *en un clic*', 'dates, doses, poids, tolérance'] },
    { scene: 'temps', etiquette: "Temps perdu pour le patient et l'équipe", sousTitre: null /* écrit au rendu d'après le chronomètre : voir sousTitreTemps */ },
    { scene: 'critiques', etiquette: 'Informations critiques invisibles', sousTitre: ["L'information critique ne peut plus être *manquée*", "la réaction de la cure n° 5 s'affiche avant la perfusion"] },
    { scene: 'controles', etiquette: 'Contrôles et prélèvements oubliés', sousTitre: ["Les contrôles se rappellent *d'eux-mêmes*", 'à prélever avant la perfusion'],
      sousTitre2: ["Pour tous les enfants, *toute l'année*", 'un retard se voit tout de suite'],                                          /* version complète : second temps (l'échelle) */
      sousTitreCourt: ["Les contrôles se rappellent *d'eux-mêmes*", 'à prélever avant la perfusion ; un retard se voit tout de suite'] }, /* version courte : un seul sous-titre */
    { scene: 'constantes', etiquette: 'Données de surveillance perdues', sousTitre: ['Les constantes sont *enregistrées*', 'dans la séance, au nom de la personne qui les a prises'] },
    { scene: 'famille', etiquette: 'Aucun document pour la famille', sousTitre: ['La famille repart *avec son carnet*', 'prochaine cure, examens, quoi surveiller : en français et en arabe'] }
  ],

  /* le rappel en tête de chaque chapitre : image figée de la vidéo des problèmes (1920 × 1080, la scène seule, déjà grise) */
  rappel: {
    dossier: path.join(SCRATCHPAD, 'video/matinee-v3/arrets'),   /* dossier où arrivent les images (ou : node video/matinee.js --arrets dossier) */
    fichier: n => `arret-${String(n).padStart(2, '0')}.png`,     /* arret-01.png … arret-10.png ; image absente = carton provisoire */
    filtre: '',                                                  /* filtre CSS posé sur les images livrées (aucun : elles sont déjà grises) */
    filtreEssai: 'grayscale(0.88) brightness(0.72) contrast(1.06)', /* pour un essai avec des images en couleur (--arrets-gris) */
    derive: 0.03,                                                /* avancée très lente de la caméra pendant la tenue (3 %) */
    voile: 0.16,                                                 /* voile noir sur l'image, pour la lecture de l'étiquette */
    etiquette: { y: 850, echelle: 1.5 },                         /* étiquette rouge en grand, au tiers bas : la place qu'elle occupe pendant l'arrêt dans la vidéo des problèmes, sans couvrir les visages */
    provisoire: { centre: '#33383a', milieu: '#1a1d1e', bord: '#090a0b' } /* carton sombre provisoire (gris, sans halo chaud) */
  },

  /* bandeau sombre en haut de l'image pendant les plans de l'application : l'étiquette et le compteur y sont posés,
     l'application commence dessous. Aucun texte ne peut donc se trouver à moitié sous une incrustation.
     affiche: false = incrustations flottantes comme dans la vidéo des problèmes (les cadres sont alors recherchés autour d'elles). */
  bandeau: { affiche: true, hauteur: 132, couleur: '#04080a', opacite: 1, filet: 0.1 },
  zoomMax: 1.85,                          /* une fenêtre de l'application peut occuper toute la largeur de l'image (1,85× au plus) */

  compteur: 'Problèmes résolus : ',       /* suivi de « N / total » */
  /* jauge de risque, dans la pastille du compteur : pleine et rouge au début, un cran de moins par problème résolu.
     Dessin réglable : il sera aligné sur celui de la vidéo des problèmes. */
  jauge: {
    affichee: true,
    mot: 'Risque', tailleMot: 23, couleurMot: '#ffffff',
    crans: 10,                            /* nombre de crans (un par problème) */
    largeur: 15, hauteur: 20, ecart: 5, rayon: 4,
    de: '#f2a444', a: '#df3632',          /* du premier cran (ambre) au dernier (rouge) */
    vide: '#ffffff', opaciteVide: 0.15,
    position: 'cote',                     /* 'cote' : à gauche du compteur, sur une ligne ; 'dessous' : sous le compteur */
    opacitePastille: 0.9
  },
  chrono: {
    mention: 'temps réel',
    fin: 'La perfusion peut commencer', tailleMessage: 24,
    arretApres: 'temps'                   /* scène dont la réponse arrête le chronomètre */
  },
  /* sous-titre du problème « temps perdu », écrit d'après la valeur mesurée (secondes) */
  sousTitreTemps: s => [s < 60 ? "Prêt en moins d'*une minute*" : s < 120 ? 'Prêt en moins de *deux minutes*' : `Prêt en *${enClair(s)}*`, 'temps réel du film, sans accélération'],

  saisie: { poids: '28', lot: 'RMS26L047', ta: '105/65', fc: '92', temp: '37,4', spo2: '98' },
  /* chapitre 4 : la décision du médecin, écrite dans l'onglet Notes et épinglée (texte fictif, à valider par le médecin) */
  decision: { titre: 'Dose du jour : 140 mg', texte: '5 mg/kg × 28 kg. Validé.' },
  /* chapitre 1 : séance d'un autre enfant (vendredi, 10:00) que l'on tente d'avancer au mardi : refusée */
  refus: { enfant: 'HAJJI Malak', jourCalendrier: '13', saisieJour: '10' },

  ouverture: { l1: 'La même matinée.', l2: 'Avec HDJ.', date: 'Mardi, 8 h 30' },
  fin: {
    titreListe: "Avec HDJ, à l'hôpital de jour :",
    /* pastille verte sous la liste, en miroir de la pastille orange de la vidéo des problèmes (morceaux séparés par « · ») */
    pastille: ['Temps gagné', "Risque d'erreur réduit", 'Évolution du patient suivie'],
    papier: 'Sur papier', papierValeur: "1 heure d'attente",
    hdj: 'Avec HDJ', hdjSous: "temps réel du film, du premier écran à la perfusion",
    miroir: ['La même équipe.', 'Un autre système.'],            /* réponse à « Le problème, ce n'est pas l'équipe. C'est le système. » */
    phrase: ['Tout au même endroit.', 'En un clic.', "Pour toute l'équipe."]
  },

  /* les deux versions : mêmes scènes, autres durées (node video/matinee.js --courte).
     prevu : durées visées par segment, contrôlées par controle.js (± 10 %) */
  versions: {
    complete: { nom: 'complete', court: false, fichier: 'HDJ-matinee-v3', duree: [165, 180],
      rappel: { entree: 0.4, tenue: 1.75, sortie: 0.367 }, sousTitreMin: 3.05, ouverture: 6.0,
      prevu: { ouverture: 6.0, rappel: 2.53, reponse: [13.3, 6.1, 7.9, 13.8, 16.3, 7.8, 11.7, 14.1, 17.5, 11.3], fin: 20.8 } },
    courte: { nom: 'courte', court: true, fichier: 'HDJ-matinee-v3-courte', duree: [90, 105],
      rappel: { entree: 0.2, tenue: 0.6, sortie: 0.2 }, sousTitreMin: 2.5, ouverture: 3.4,
      prevu: { ouverture: 3.4, rappel: 1.02, reponse: [9.3, 4.7, 6.1, 10.9, 7.2, 7.2, 4.8, 7.5, 11.8, 4.75], fin: 9.1 } }
  },

  /* couleurs (vidéo de l'utilisateur, CHARTE.md) ; vert : bascule « problème résolu » */
  couleurs: { orange: '#fd9737', rouge: '#df3632', rougeBord: '#dc3732', rougeFond: '#1e0b09', rougeChiffre: '#e33839', vert: '#2fb37a', vertFond: '#0a1d14', pilule: '#030a0c' }
};
const HORLOGE = CONFIG.horloge, CODE = CONFIG.code;
const PROBLEMES = CONFIG.problemes.map((r, i) => Object.assign({ n: i + 1 }, r));
const NB = PROBLEMES.length;
const C = CONFIG.couleurs;

/* zone utile de l'application : sous le bandeau du haut (ou sous l'étiquette, y 114), au-dessus du sous-titre (y 870) */
const ZONE = { haut: CONFIG.bandeau.affiche ? CONFIG.bandeau.hauteur + 8 : 132, bas: 852 };

/* ---------------------------------------------------------------- outils */
const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lisse = t => { t = borne(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOut = x => 1 - Math.pow(1 - borne(x), 3);
const back = (x, s) => { const c3 = s + 1; return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const r1 = x => Math.round(x * 10) / 10;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mmss = s => { s = Math.max(0, Math.floor(s + 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const enClair = s => { s = Math.max(0, Math.floor(s + 1e-6)); const m = Math.floor(s / 60), r = s % 60; return m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`; };
const glisse = (t, t0, amp) => { const p = borne((t - t0) / 0.5); return { o: borne((t - t0) / 0.27), dx: -amp * (1 - back(p, 3.2)) }; };
/* durée selon la version : D(st, complète, courte) */
const D = (st, a, b) => (st.court && b != null ? b : a);

/* largeurs de texte (Inter Bold), mesurées dans la page puis gardées en cache */
const LARGEURS = new Map();
async function mesurer(st, liste) {
  const manque = liste.filter(([t, s]) => !LARGEURS.has(s + '|' + t));
  if (!manque.length) return;
  const r = await st.page.evaluate(async l => { await document.fonts.load('700 40px Inter'); const c = document.createElement('canvas').getContext('2d'); return l.map(([t, s, w]) => { c.font = `${w || 700} ${s}px Inter`; return c.measureText(t).width; }); }, manque);
  manque.forEach(([t, s], i) => LARGEURS.set(s + '|' + t, r[i]));
}
const largeur = (t, s) => { const k = s + '|' + t; if (!LARGEURS.has(k)) throw new Error(`largeur non mesurée : « ${t} » (${s} px)`); return LARGEURS.get(k); };
const morceaux = txt => String(txt).split('*').map((x, i) => ({ t: x, o: i % 2 === 1 })).filter(x => x.t);
const sansEtoiles = txt => String(txt).replace(/\*/g, '');

/* ---------------------------------------------------------------- dessin (SVG), d'après video/ouverture/scenes.js */
const CROIX = (cx, cy, r, couleur) => { const a = r * 0.36; return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${couleur}"/><path d="M${r1(cx - a)} ${r1(cy - a)} L${r1(cx + a)} ${r1(cy + a)} M${r1(cx + a)} ${r1(cy - a)} L${r1(cx - a)} ${r1(cy + a)}" stroke="#fff" stroke-width="${r1(r * 0.21)}" stroke-linecap="round"/>`; };
const COCHE = (cx, cy, r, couleur, k = 1) => { const p = `M${r1(cx - r * 0.42)} ${r1(cy + r * 0.02)} L${r1(cx - r * 0.12)} ${r1(cy + r * 0.32)} L${r1(cx + r * 0.44)} ${r1(cy - r * 0.3)}`; return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${couleur}"/><path d="${p}" stroke="#fff" stroke-width="${r1(r * 0.21)}" stroke-linecap="round" stroke-linejoin="round" fill="none" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${(1 - borne(k)).toFixed(3)}"/>`; };
const melange = (a, b, k) => { const h = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); const A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * borne(k)).toString(16).padStart(2, '0')).join(''); };

/* étiquette : rouge « ✕ » ; v ∈ [0,1] : bascule au vert « ✓ » (couleurs, croix → coche) ; s : échelle (saut) */
const largeurEtiquette = txt => 14 + 40 + 13 + largeur(txt, 32.2) + 40;
function etiquetteSVG(txt, y, v, o = {}) {
  const bw = largeurEtiquette(txt);
  const bord = melange(C.rougeBord, C.vert, v), fond = melange(C.rougeFond, C.vertFond, v);
  const cx = 74, cy = y + 32;
  const signe = v < 0.5 ? CROIX(cx, cy, 20, melange(C.rouge, C.vert, v * 2)).replace(/stroke="#fff"/, `stroke="#fff" opacity="${(1 - v * 2).toFixed(3)}"`) : COCHE(cx, cy, 20, C.vert, (v - 0.5) * 2);
  const s = o.s || 1, ox = 41.5 + (bw - 3) / 2;
  return `<g transform="translate(${r1(o.dx || 0)} 0) translate(${r1(ox)} ${cy}) scale(${s.toFixed(4)}) translate(${r1(-ox)} ${-cy})" opacity="${(o.op == null ? 1 : o.op).toFixed(3)}">
    <rect x="41.5" y="${y + 1.5}" width="${r1(bw - 3)}" height="61" rx="30.5" fill="${fond}" fill-opacity="0.93" stroke="${bord}" stroke-width="3"/>
    ${signe}
    <text x="107" y="${y + 42.5}" font-size="32.2" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
}
/* pastille du compteur « Problèmes résolus : N / 10 », avec la jauge de risque (CONFIG.jauge) */
function geoCompteur(n) {
  const J = CONFIG.jauge, wc = largeur(CONFIG.compteur + `${n} / ${NB}`, 29);
  const wm = J.affichee ? largeur(J.mot, J.tailleMot) : 0, wj = J.affichee ? wm + 14 + J.crans * J.largeur + (J.crans - 1) * J.ecart : 0;
  if (!J.affichee) return { bw: wc + 46, h: 64, x0: 1880 - wc - 46, xc: 1880 - wc - 25, wj: 0, wm: 0 };
  if (J.position === 'dessous') { const bw = Math.max(wc, wj) + 46; return { bw, h: 104, x0: 1880 - bw, xc: 1880 - bw + 21, xj: 1880 - bw + 21, yj: 133, wj, wm }; }
  const bw = 24 + wj + 30 + wc + 25; return { bw, h: 64, x0: 1880 - bw, xj: 1880 - bw + 24, yj: 82, xc: 1880 - 25 - wc, wj, wm, sep: 1880 - 25 - wc - 15 };
}
function jaugeSVG(g, restants, kAnim) {
  const J = CONFIG.jauge; let s = `<text x="${r1(g.xj)}" y="${r1(g.yj + J.tailleMot * 0.36)}" font-size="${J.tailleMot}" font-weight="700" fill="${J.couleurMot}" fill-opacity="0.82">${esc(J.mot)}</text>`;
  for (let i = 0; i < J.crans; i++) {
    const x = g.xj + g.wm + 14 + i * (J.largeur + J.ecart), y = g.yj - J.hauteur / 2;
    const plein = i < restants ? 1 : (i === restants && kAnim != null ? 1 - kAnim : 0);   /* le cran retiré s'éteint */
    s += `<rect x="${r1(x)}" y="${r1(y)}" width="${J.largeur}" height="${J.hauteur}" rx="${J.rayon}" fill="${J.vide}" fill-opacity="${J.opaciteVide}"/>`;
    if (plein > 0.004) s += `<rect x="${r1(x)}" y="${r1(y)}" width="${J.largeur}" height="${J.hauteur}" rx="${J.rayon}" fill="${melange(J.de, J.a, J.crans > 1 ? i / (J.crans - 1) : 1)}" fill-opacity="${plein.toFixed(3)}"/>`;
  }
  return s;
}
function compteurSVG(n, s, jauge) {
  const J = CONFIG.jauge, g = geoCompteur(n), cy = 50 + g.h / 2;
  return `<g transform="translate(${r1(g.x0 + g.bw / 2)} ${cy}) scale(${s.toFixed(4)}) translate(${r1(-g.x0 - g.bw / 2)} ${-cy})">
    <rect x="${r1(g.x0)}" y="50" width="${r1(g.bw)}" height="${g.h}" rx="32" fill="${C.pilule}" fill-opacity="${J.opacitePastille}"/>
    ${J.affichee ? jaugeSVG(g, jauge.restants, jauge.k) : ''}${g.sep ? `<rect x="${r1(g.sep)}" y="66" width="2" height="32" fill="#fff" fill-opacity="0.16"/>` : ''}
    <text x="${r1(g.xc)}" y="92.5" font-size="29" font-weight="700" fill="#fff" style="white-space:pre">${esc(CONFIG.compteur)}<tspan fill="${C.vert}">${n}</tspan> / ${NB}</text></g>`;
}
/* pastille d'heure de la vidéo de l'utilisateur (sous le compteur), ici chronomètre « temps réel » */
function geoChrono() { const wm = largeur(CONFIG.chrono.mention, 21), wt = largeur('0:00', 32), bw = 55 + wt + 14 + wm + 22, y = 50 + geoCompteur(NB).h + 46; return { bw, x0: 1880 - bw, y, wm, wt }; }
function chronoSVG(txt, fige) {
  const g = geoChrono(), x0 = g.x0, y = g.y;
  return `<g><rect x="${r1(x0)}" y="${y}" width="${r1(g.bw)}" height="55" rx="27.5" fill="${C.pilule}" fill-opacity="${CONFIG.jauge.opacitePastille}"/>
    <circle cx="${r1(x0 + 29)}" cy="${y + 27.5}" r="12.5" fill="none" stroke="#fff" stroke-width="3"/><path d="M${r1(x0 + 29)} ${y + 20} L${r1(x0 + 29)} ${y + 28} L${r1(x0 + 35)} ${y + 32}" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="${r1(x0 + 55)}" y="${y + 39}" font-size="32" font-weight="700" fill="${fige ? C.vert : '#fff'}" style="font-variant-numeric:tabular-nums">${esc(txt)}</text>
    <text x="${r1(x0 + 55 + g.wt + 14)}" y="${y + 36}" font-size="21" font-weight="700" fill="#aab4b6">${esc(CONFIG.chrono.mention)}</text></g>`;
}
function geoMessage(txt, pos) { const w = largeur(txt, CONFIG.chrono.tailleMessage), bw = w + 40 + 36; return pos ? { bw, x0: pos.x0, y: pos.y } : { bw, x0: 1880 - bw, y: geoChrono().y + 70 }; }
function messageSVG(txt, op, dy, pos) {
  const g = geoMessage(txt, pos), x0 = g.x0, y = g.y + dy;
  return `<g opacity="${op.toFixed(3)}"><rect x="${r1(x0)}" y="${r1(y)}" width="${r1(g.bw)}" height="52" rx="26" fill="${C.vertFond}" fill-opacity="0.93" stroke="${C.vert}" stroke-width="3"/>
    ${COCHE(x0 + 30, y + 26, 14, C.vert, 1)}<text x="${r1(x0 + 54)}" y="${r1(y + 35)}" font-size="${CONFIG.chrono.tailleMessage}" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
}
/* sous-titre : bandeau noir 87 % centré en bas, Inter Bold 46,3 px, mots-clés orange ; ligne 2 plus petite dessous */
function geoSousTitre(l1, l2) { const w1 = largeur(sansEtoiles(l1), 46.3), w2 = l2 ? largeur(l2, 30) : 0, bw = Math.max(w1, w2) + 74, h = l2 ? 139 : 93; return { bw, h, x0: 960 - bw / 2, y0: 1009 - h }; }
function sousTitreSVG(l1, l2, op, s) {
  const m = morceaux(l1), g = geoSousTitre(l1, l2), x0 = g.x0, h = g.h, y0 = g.y0;
  const ts = m.map(x => `<tspan fill="${x.o ? C.orange : '#fff'}">${esc(x.t)}</tspan>`).join('');
  return `<g opacity="${op.toFixed(3)}" transform="translate(960 ${r1(y0 + h / 2)}) scale(${s.toFixed(4)}) translate(-960 ${r1(-(y0 + h / 2))})">
    <rect x="${r1(x0)}" y="${y0}" width="${r1(g.bw)}" height="${h}" rx="22" fill="#010304" fill-opacity="0.87"/>
    <text x="960" y="${l2 ? y0 + 62 : 978}" font-size="46.3" font-weight="700" text-anchor="middle" style="white-space:pre">${ts}</text>
    ${l2 ? `<text x="960" y="${y0 + 111}" font-size="30" font-weight="700" fill="#fff" fill-opacity="0.78" text-anchor="middle">${esc(l2)}</text>` : ''}</g>`;
}
function haloSVG(b, op) {
  return `<g opacity="${op.toFixed(3)}"><rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.width)}" height="${r1(b.height)}" rx="14" fill="none" stroke="${C.orange}" stroke-opacity="0.28" stroke-width="14"/>
    <rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.width)}" height="${r1(b.height)}" rx="14" fill="none" stroke="${C.orange}" stroke-width="4"/></g>`;
}
/* fonds des cartons (relevés sur l'original) */
let NUM = 0;
const fondChaud = (cy = 540, centre = '#2f2212', r = 1100) => { const id = 'fc' + (NUM++); return `<defs><radialGradient id="${id}" cx="960" cy="${cy}" r="${r}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${centre}"/><stop offset="0.5" stop-color="#1a140d"/><stop offset="0.85" stop-color="#090b0c"/><stop offset="1" stop-color="#060a0b"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`; };
const fondListe = () => { const id = 'fl' + (NUM++); return `<defs><radialGradient id="${id}" cx="960" cy="0" r="1060" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#10291c"/><stop offset="0.45" stop-color="#0e1a13"/><stop offset="0.9" stop-color="#0c0d0c"/><stop offset="1" stop-color="#0b0b0b"/></radialGradient></defs><rect width="${W}" height="${H}" fill="#090a0a"/><rect width="${W}" height="${H}" fill="url(#${id})"/>`; };
const fondProvisoire = () => { const id = 'fp' + (NUM++), P = CONFIG.rappel.provisoire; return `<defs><radialGradient id="${id}" cx="960" cy="560" r="1100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${P.centre}"/><stop offset="0.5" stop-color="${P.milieu}"/><stop offset="1" stop-color="${P.bord}"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`; };

/* ---------------------------------------------------------------- calque dans la page */
function installerCalqueSVG() {
  const S = window.__studio; if (!S || S.vmInstalle) return; S.vmInstalle = true;
  window.__vmArrets = window.__vmArrets || {};
  const injecter = () => {
    const r = document.getElementById('vs-racine'); if (!r) return null;
    let d = document.getElementById('vm');
    if (!d || d.parentNode !== r) { if (d) d.remove(); d = document.createElement('div'); d.id = 'vm'; d.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:9;overflow:hidden';
      d.innerHTML = '<img id="vm-img" alt="" style="position:absolute;left:0;top:0;width:1920px;height:1080px;display:none;transform-origin:50% 50%"><svg id="vm-svg" xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;font-family:Inter,sans-serif;font-kerning:normal"></svg>'; r.appendChild(d); d.dataset.v = ''; }
    return d;
  };
  /* image d'arrêt : enregistrée une fois (clé → données), décodée avant usage */
  S.vmCharger = (cle, src) => { window.__vmArrets[cle] = src; const i = new Image(); i.src = src; return i.decode().then(() => [i.naturalWidth, i.naturalHeight]); };
  S.vmPreparer = cle => { const d = injecter(); if (!d) return null; const im = d.querySelector('#vm-img'); if (im.dataset.cle !== cle) { im.src = window.__vmArrets[cle] || ''; im.dataset.cle = cle; } return im.decode().then(() => true); };
  const a = S.appliquer;
  S.appliquer = e => { const p = a(e); try { if (e && e.vm != null) { const d = injecter(); if (d) {
    if (d.dataset.v !== e.vm) { d.querySelector('#vm-svg').innerHTML = e.vm; d.dataset.v = e.vm; }
    const im = d.querySelector('#vm-img');
    if (e.vmImg) { if (im.dataset.cle !== e.vmImg.cle) { im.src = window.__vmArrets[e.vmImg.cle] || ''; im.dataset.cle = e.vmImg.cle; } im.style.display = 'block'; im.style.transform = `scale(${e.vmImg.s})`; im.style.filter = e.vmImg.filtre || ''; }
    else if (im.style.display !== 'none') im.style.display = 'none';
  } } } catch (x) { /* calque facultatif */ } return p; };
}

/* ---------------------------------------------------------------- état du calque (Node), une image = un pas */
async function installer(st, o = {}) {
  st.version = CONFIG.versions[o.version || 'complete'];
  if (!st.version) throw new Error('Version inconnue : ' + o.version);
  st.court = !!st.version.court;
  st.vm = { etq: null, cpt: { n: 0, f0: null, fPop: -1e9, cache: null, fJauge: null }, chrono: { f0: null, fFin: null, fCache: null }, msg: null, st: null, halo: null, carte: null, img: null, noir: [], resolus: {}, bascules: {}, rappels: {}, cadres: [], temps: {} };
  const etat0 = st.etat.bind(st);
  st.etat = () => { const e = etat0(); e.vm = svgImage(st); e.vmImg = imageArret(st); return e; };
  await st.contexte.addInitScript(installerCalqueSVG);
  await st.page.evaluate(installerCalqueSVG);
  /* messages de l'application (toasts) masqués : leur durée à l'image dépendrait de la vitesse de rendu (minuteries en temps réel) */
  await st.page.addStyleTag({ content: '#toast-root{display:none !important}' });
  /* largeurs nécessaires au dessin */
  const L = [];
  PROBLEMES.forEach(r => { L.push([r.etiquette, 32.2]); [r.sousTitre, r.sousTitre2, r.sousTitreCourt].forEach(x => { if (x) { L.push([sansEtoiles(x[0]), 46.3]); L.push([x[1], 30]); } }); });
  [30, 90, 150].forEach(s => { const x = CONFIG.sousTitreTemps(s); L.push([sansEtoiles(x[0]), 46.3], [x[1], 30]); });
  for (let n = 0; n <= NB; n++) L.push([CONFIG.compteur + `${n} / ${NB}`, 29]);
  L.push([CONFIG.chrono.mention, 21], ['0:00', 32], [CONFIG.chrono.fin, CONFIG.chrono.tailleMessage], [CONFIG.jauge.mot, CONFIG.jauge.tailleMot]);
  await mesurer(st, L);
  /* images d'arrêt de la vidéo des problèmes : celles qui sont là sont chargées, les autres sont remplacées par le carton provisoire */
  const R = CONFIG.rappel, dossier = o.arrets || R.dossier;
  st.arrets = {}; st.arretsDossier = dossier; st.arretsFiltre = o.arretsGris ? R.filtreEssai : R.filtre;
  for (const r of PROBLEMES) {
    const f = path.join(dossier, R.fichier(r.n)); if (!fs.existsSync(f)) continue;
    const ext = path.extname(f).slice(1).toLowerCase(), src = `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,` + fs.readFileSync(f).toString('base64');
    const dim = await st.page.evaluate(([c, s]) => window.__studio.vmCharger(c, s), ['a' + r.n, src]);
    if (dim[0] !== W || dim[1] !== H) console.log(`  attention : ${path.basename(f)} mesure ${dim[0]} × ${dim[1]} (attendu ${W} × ${H}) : l'image sera étirée`);
    st.arrets[r.n] = { cle: 'a' + r.n, fichier: path.basename(f) };
  }
  const nA = Object.keys(st.arrets).length;
  if (!st.o.silencieux) console.log(nA === NB ? `  images d'arrêt : ${NB} sur ${NB} (${dossier})` : `  images d'arrêt : ${nA} sur ${NB} dans ${dossier} — carton provisoire pour ${PROBLEMES.filter(r => !st.arrets[r.n]).map(r => r.n).join(', ')}`);
  await st.appliquer(false);
}

function imageArret(st) {
  const I = st.vm.img, f = st.f; if (!I || f < I.f0) return null;
  const k = borne((f - I.f0) / Math.max(1, I.n));
  return { cle: I.cle, s: +(1 + CONFIG.rappel.derive * k).toFixed(5), filtre: st.arretsFiltre || '' };
}

function svgImage(st) {
  NUM = 0;
  const V = st.vm, f = st.f, ips = st.ips, t = f / ips, k = (a, d) => borne((f - a) / Math.max(1, d * ips));
  let s = '';
  /* carton plein écran (sous les pilules) */
  if (V.carte && f >= V.carte.f0) s += V.carte.dessin((f - V.carte.f0) / ips, st);
  /* bandeau du haut (plans de l'application) */
  if (V.bandeau && CONFIG.bandeau.affiche) { const B = CONFIG.bandeau; s += `<rect x="0" y="0" width="${W}" height="${B.hauteur}" fill="${B.couleur}" fill-opacity="${B.opacite}"/>` + (B.filet ? `<rect x="0" y="${B.hauteur}" width="${W}" height="1.5" fill="#fff" fill-opacity="${B.filet}"/>` : ''); }
  /* halo de surlignage */
  if (V.halo && f >= V.halo.f0) { let o = easeOut(k(V.halo.f0, 0.25)); if (V.halo.f1 != null && f >= V.halo.f1) o *= 1 - lisse(k(V.halo.f1, 0.3)); if (o > 0.001) s += haloSVG(V.halo.b, o); }
  /* étiquette en haut à gauche */
  const E = V.etq;
  if (E && f >= E.f0) {
    const g = glisse(t, E.f0 / ips, 26);
    const v = E.fVert != null && f >= E.fVert ? lisse(k(E.fVert, 0.35)) : 0;
    const saut = E.fVert != null && f >= E.fVert ? 1 + 0.13 * (1 - easeOut(k(E.fVert, 0.5))) * Math.min(1, (f - E.fVert) / Math.max(1, 0.06 * ips)) : 1;
    let op = g.o; if (E.f1 != null && f >= E.f1) op *= 1 - lisse(k(E.f1, 0.27));
    if (op > 0.001) s += etiquetteSVG(E.txt, 50, v, { dx: g.dx, s: saut, op });
  }
  /* compteur et jauge de risque */
  const K = V.cpt;
  if (K.f0 != null && f >= K.f0 && !(K.cache != null && f >= K.cache)) {
    const sc = f >= K.fPop ? 1 + 0.13 * (1 - easeOut(k(K.fPop, 0.5))) : 1, J = CONFIG.jauge;
    let restants = Math.round(J.crans * (1 - K.n / NB)), kj = f >= K.fPop && K.n > 0 ? easeOut(k(K.fPop, 0.5)) : null;
    if (K.fJauge != null && K.n === 0) restants = Math.min(restants, Math.floor(borne((f - K.fJauge) / (0.9 * ips)) * J.crans + 1e-6));   /* à l'ouverture : la jauge se remplit */
    s += `<g opacity="${easeOut(k(K.f0, 0.3)).toFixed(3)}">${compteurSVG(K.n, sc, { restants, k: kj })}</g>`;
  }
  /* chronomètre */
  const Ch = V.chrono;
  if (Ch.f0 != null && f >= Ch.f0 && !(Ch.fCache != null && f >= Ch.fCache)) {
    const fin = Ch.fFin != null ? Math.min(f, Ch.fFin) : f;
    s += `<g opacity="${easeOut(k(Ch.f0, 0.3)).toFixed(3)}">${chronoSVG(mmss((fin - Ch.f0) / ips), Ch.fFin != null && f >= Ch.fFin)}</g>`;
  }
  if (V.msg && f >= V.msg.f0) { const ke = easeOut(k(V.msg.f0, 0.4)); let o = ke; if (V.msg.f1 != null && f >= V.msg.f1) o *= 1 - lisse(k(V.msg.f1, 0.4)); if (o > 0.001) s += messageSVG(V.msg.txt, o, -8 * (1 - ke), V.msg.pos); }
  /* sous-titre */
  const S = V.st;
  if (S && f >= S.f0) { const p = borne((f - S.f0) / (0.25 * ips)); let o = p; if (S.f1 != null && f >= S.f1) o *= 1 - borne((f - S.f1) / (0.27 * ips)); if (o > 0.001) s += sousTitreSVG(S.l1, S.l2, o, 0.965 + 0.035 * easeOut(p)); }
  /* fondu au noir (par-dessus tout) */
  let noir = 0; V.noir.forEach(n => { if (f >= n.f0 && f <= n.f1) noir = Math.max(noir, n.fn((f - n.f0) / Math.max(1, n.f1 - n.f0))); });
  if (noir > 0.001) s += `<rect width="${W}" height="${H}" fill="#000" opacity="${borne(noir).toFixed(4)}"/>`;
  return s;
}

/* ---------------------------------------------------------------- outils de mise en scène */
/* sous-titre (au moins sousTitreMin s à l'écran ; jamais deux à la fois) */
async function tenir(st, min) { const S = st.vm.st; if (!S || S.f1 != null) return; if (min == null) min = st.version.sousTitreMin; const vu = (st.f - S.f0) / st.ips; if (vu < min) await st.attendre(min - vu); }
async function sousTitre(st, l1, l2) {
  await mesurer(st, [[sansEtoiles(l1), 46.3]].concat(l2 ? [[l2, 30]] : []));
  const S = st.vm.st; let f0 = st.f;
  if (S && S.f1 == null) { await tenir(st); S.f1 = st.f; f0 = st.f + st.n(0.27); }
  st.vm.st = { l1, l2: l2 || '', f0, f1: null };
  (st.vm.journalST = st.vm.journalST || []).push(st.vm.st);
}
async function effacerSousTitre(st) { const S = st.vm.st; if (S && S.f1 == null) { await tenir(st); S.f1 = st.f; } }

/* boîte d'écran (zoom compris) d'un élément, ou de son texte seul (o.texte) */
async function boiteDe(st, cible, o = {}) {
  const b = o.texte ? await st.page.locator(cible).evaluateAll((els, premier) => { if (premier) els = els.slice(0, 1); const R = []; els.forEach(el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.nodeValue.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach(x => { if (x.width && x.height) R.push(x); }); } }); if (!R.length) return null; const x = Math.min(...R.map(b => b.left)), y = Math.min(...R.map(b => b.top)), x2 = Math.max(...R.map(b => b.right)), y2 = Math.max(...R.map(b => b.bottom)); return { x, y, width: x2 - x, height: y2 - y }; }, !o.tous)
    : await st.boite(cible);
  if (!b) throw new Error('Boîte introuvable : ' + cible);
  return b;
}
const estBoite = c => c && typeof c === 'object' && 'width' in c;
async function unionBoites(st, cibles, o = {}) {
  const B = []; for (const c of cibles) B.push(estBoite(c) ? c : await boiteDe(st, c, o));
  const x = Math.min(...B.map(b => b.x)), y = Math.min(...B.map(b => b.y)), x2 = Math.max(...B.map(b => b.x + b.width)), y2 = Math.max(...B.map(b => b.y + b.height));
  return { x, y, width: x2 - x, height: y2 - y };
}
/* boîte du CONTENU (coordonnées à 1×, quel que soit le cadre en cours) : { x, y, w, h } */
async function boiteC(st, cible, o = {}) { const b = Array.isArray(cible) ? await unionBoites(st, cible, o) : estBoite(cible) ? cible : await boiteDe(st, cible, o); const p = st.versContenu(b.x, b.y), s = st.rect().s; return { x: p.x, y: p.y, w: b.width / s, h: b.height / s }; }
const enflerC = (b, mx, my = mx) => ({ x: b.x - mx, y: b.y - my, w: b.w + 2 * mx, h: b.h + 2 * my });
/* halo orange autour d'une boîte d'écran (ou d'un élément), `duree` s ; la caméra ne bouge pas pendant ce temps */
const boiteHalo = (b0, p) => { const b = { x: borne(b0.x - p, 8, W - 20), y: borne(b0.y - p, 8, H - 20) }; b.width = Math.min(W - 8, b0.x + b0.width + p) - b.x; b.height = Math.min(H - 8, b0.y + b0.height + p) - b.y; return b; };
async function halo(st, cible, duree = 1.6, o = {}) {
  const b0 = estBoite(cible) ? cible : await boiteDe(st, cible, o);
  st.vm.halo = { b: boiteHalo(b0, o.marge != null ? o.marge : 10), f0: st.f, f1: null };
  await st.attendre(Math.max(0.3, duree - 0.3));
  st.vm.halo.f1 = st.f; await st.attendre(0.3);
  st.vm.halo = null;
}
/* halo qui reste pendant la bascule au vert : renvoie la fonction qui l'éteint */
function haloDebut(st, b0, marge = 10) {
  st.vm.halo = { b: boiteHalo(b0, marge), f0: st.f, f1: null };
  return async () => { if (!st.vm.halo) return; st.vm.halo.f1 = st.f; await st.attendre(0.3); st.vm.halo = null; };
}
/* caméra sur un cadre du contenu k = { s, rx, ry } (coin haut gauche à l'échelle s) ; duree 0 : posé d'un coup (en coulisse, derrière un noir) */
async function cadreCoin(st, k, duree) {
  const z = st.journal.zooms[st.journal.zooms.length - 1], t0 = +st.t.toFixed(3); if (z && z.fin == null) z.fin = t0;
  if (duree) await st.camera(k.s, k.rx + W / (2 * k.s), k.ry + H / (2 * k.s), duree);
  else st.cam = { s: k.s, cx: k.rx + W / (2 * k.s), cy: k.ry + H / (2 * k.s) };
  st.journal.zooms.push({ cible: `cadre ${Math.round(k.rx)},${Math.round(k.ry)}`, echelle: +k.s.toFixed(2), debut: t0, atteint: +st.t.toFixed(3), fin: null });
}
/* curseur posé juste sous un élément (jamais sur le texte commenté) */
async function curseurSous(st, cible, duree = 0.6, o = {}) {
  const b = estBoite(cible) ? cible : await st.boite(cible);
  await st.deplacer(b.x + Math.min(b.width * (o.fx != null ? o.fx : 0.45), 520), b.y + b.height + (o.dy != null ? o.dy : 20), duree);
}
/* clic au point du curseur, puis clic sur une cible : comme studio.clic, mais le cadre ne bouge jamais (le studio dézoome
   de lui-même avant un clic de navigation ; ici chaque cadre est choisi par la scène) */
async function clicIci(st, o = {}) {
  st.ring = { f0: st.f, x: st.cur.x, y: st.cur.y };
  await st.images(st.n(0.1));
  await st.page.mouse.click(st.cur.x, st.cur.y);
  await st.page.waitForLoadState('domcontentloaded').catch(() => {});
  await st.stable().catch(() => {});
  await st.appliquer(false);
  await st.images(st.n(o.apres != null ? o.apres : 0.15));
}
async function cliquer(st, cible, o = {}) { await st.vers(cible, o.duree); await clicIci(st, o); }
async function nettoyer(st) { await st.coulisse(p => p.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open')); })); }
const rampePermise = st => st.vm.chrono.f0 == null || st.vm.chrono.fFin != null;   /* aucune accélération tant que le chronomètre tourne */
const hautDePage = p => p.evaluate(() => { (document.scrollingElement || document.documentElement).scrollTop = 0; });

/* =====================================================================
   CADRAGE : jamais d'étiquette ni de pastille posée à moitié sur un texte.
   Les textes visibles de l'application sont relevés (à 1×), puis le cadre
   demandé est déplacé de quelques dizaines de pixels jusqu'à ce que les
   incrustations (étiquette, compteur et jauge, chronomètre, message) ne
   coupent plus aucun texte : dessous en entier, ou à côté. Le dessin des
   incrustations peut donc changer (CONFIG.jauge) sans reprendre les scènes.
   ===================================================================== */
function releverTextes() {
  const out = [], LW = innerWidth, LH = innerHeight;
  const voir = (el, b, txt, racine) => {
    if (b.width < 2 || b.height < 2 || b.right <= 0 || b.bottom <= 0 || b.left >= LW || b.top >= LH) return;
    const cx = Math.min(LW - 1, Math.max(0, b.left + b.width / 2)), cy = Math.min(LH - 1, Math.max(0, b.top + b.height / 2));
    const top = document.elementFromPoint(cx, cy); if (!top) return;
    let p = 1;
    if (!(top === el || el.contains(top) || top.contains(el))) { if (racine === 'app' && top.closest('#modal-root')) p = top.closest('.modal') ? 0 : 0.25; else p = 0; }   /* derrière la fenêtre : caché ; derrière son voile : atténué */
    else if (racine === 'app' && top.closest('#modal-root')) p = 0;
    if (p) out.push({ x: b.left, y: b.top, w: b.width, h: b.height, p, t: txt.slice(0, 36) });
  };
  for (const id of ['app', 'modal-root']) {
    const racine = document.getElementById(id); if (!racine) continue;
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const txt = n.nodeValue.trim(); if (!txt) continue;
      const el = n.parentElement; if (!el) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) voir(el, b, txt, id);
    }
    racine.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea').forEach(el => { const v = el.value || el.placeholder || ''; if (v) voir(el, el.getBoundingClientRect(), '[champ] ' + v, id); });
  }
  return out;
}
async function textes(st) {
  let T = [];
  await st.coulisse(async p => { const cam = st.cam; st.cam = { s: 1, cx: W / 2, cy: H / 2 }; await st.appliquer(false); T = await p.evaluate(releverTextes); st.cam = cam; });
  return T;
}
/* rectangles d'écran des incrustations du problème r ; o : { chrono, message, sousTitre: [l1, l2] | null } */
function zones(st, r, o = {}) {
  const Z = [], m = 5, V = st.vm;
  if (CONFIG.bandeau.affiche) Z.push({ nom: 'bandeau', x: 0, y: 0, w: W, h: CONFIG.bandeau.hauteur + 2, p: 0.12 });   /* bord net : un texte coupé par le bandeau l'est comme par le bord de l'image */
  else {
    Z.push({ nom: 'étiquette', x: 40 - m, y: 50 - m, w: largeurEtiquette(r.etiquette) + 2 * m, h: 64 + 2 * m, p: 1 });
    const c = geoCompteur(NB); Z.push({ nom: 'compteur', x: c.x0 - m, y: 50 - m, w: c.bw + 2 * m, h: c.h + 2 * m, p: 1 });
  }
  if (o.chrono != null ? o.chrono : V.chrono.fCache == null) { const g = geoChrono(); Z.push({ nom: 'chronomètre', x: g.x0 - m, y: g.y - m, w: g.bw + 2 * m, h: 55 + 2 * m, p: 1 }); }
  if (o.message || (o.message == null && V.msg && V.msg.f1 == null)) { const g = geoMessage(CONFIG.chrono.fin, V.msg ? V.msg.pos : null); Z.push({ nom: 'message', x: g.x0 - m, y: g.y - m, w: g.bw + 2 * m, h: 52 + 2 * m, p: 1 }); }
  const s = o.sousTitre !== undefined ? o.sousTitre : (V.st && V.st.f1 == null ? [V.st.l1, V.st.l2] : (st.court && r.sousTitreCourt) || r.sousTitre);
  if (s) { const g = geoSousTitre(s[0], s[1]); Z.push({ nom: 'sous-titre', x: g.x0 - m, y: g.y0 - m, w: g.bw + 2 * m, h: g.h + 2 * m, p: 0.05 }); }
  return Z;
}
/* coût d'un cadre : surface de texte coupée par une incrustation (un texte entièrement dessous ne compte pas) */
function coutCadre(k, T, Z) {
  let cout = 0, dur = 0; const P = [];
  for (const t of T) {
    let x = (t.x - k.rx) * k.s, y = (t.y - k.ry) * k.s, x2 = x + t.w * k.s, y2 = y + t.h * k.s;
    x = Math.max(0, x); y = Math.max(0, y); x2 = Math.min(W, x2); y2 = Math.min(H, y2);
    if (x2 - x < 2 || y2 - y < 2) continue;
    const aire = (x2 - x) * (y2 - y);
    for (const z of Z) {
      const ix = Math.min(x2, z.x + z.w) - Math.max(x, z.x), iy = Math.min(y2, z.y + z.h) - Math.max(y, z.y);
      if (ix <= 0.5 || iy <= 0.5) continue;
      const inter = ix * iy, reste = aire - inter; if (reste < 0.05 * aire) continue;
      const c = Math.min(inter, reste) * t.p * z.p; cout += c; if (z.p >= 1) { dur += c; if (c >= 30) P.push({ texte: t.t, zone: z.nom, aire: Math.round(c) }); }
    }
  }
  return { cout, dur, P };   /* dur : sous l'étiquette, le compteur, le chronomètre ou le message (le sous-titre, en bas, compte dix fois moins) */
}
/* cherche le cadre : o.boite (contenu) placée au centre de la zone utile (ou o.ecran { x, y }), échelle o.s, puis déplacée
   (o.jeu { x, y } px d'écran) jusqu'au cadre le plus calme ; o.garder : boîtes du contenu qui doivent rester entièrement
   visibles, hors de toute incrustation ; o.textes2 : textes d'un second état de la page vu au même cadre */
async function chercherCadre(st, r, o) {
  const T = (o.textes || await textes(st)).concat(o.textes2 || []), Z = zones(st, r, o.zones || {});
  const s = o.s, vw = W / s, vh = H / s, B = o.boite || (o.garder || [])[0] || { x: 0, y: 0, w: W, h: H };
  const G = (o.garder || [B]).map(b => enflerC(b, o.marge != null ? o.marge : 14 / s));
  const e = o.ecran || {}, ex = e.x != null ? e.x : W / 2, ey = e.y != null ? e.y : (ZONE.haut + ZONE.bas) / 2;
  /* o.rx : bord gauche du cadre imposé (contenu) ; o.sous : ordonnée du contenu posée juste sous le bandeau */
  const rx0 = o.rx != null ? o.rx : B.x + B.w / 2 - ex / s, ry0 = o.sous != null ? o.sous - (ZONE.haut + 6) / s : B.y + B.h / 2 - ey / s;
  const jx = o.jeu && o.jeu.x != null ? o.jeu.x : (o.rx != null ? 0 : 240), jy = o.jeu && o.jeu.y != null ? o.jeu.y : (o.sous != null ? 36 : 200);
  let best = null;
  for (let dy = -jy; dy <= jy; dy += 3) for (let dx = -jx; dx <= jx; dx += 8) {
    const k = { s, rx: borne(rx0 + dx / s, 0, W - vw), ry: borne(ry0 + dy / s, 0, H - vh) };
    let ok = true;
    for (const g of G) { const x = (g.x - k.rx) * s, y = (g.y - k.ry) * s, w = g.w * s, h = g.h * s; if (x < 4 || y < 4 || x + w > W - 4 || y + h > H - 4) { ok = false; break; } for (const z of Z) if (x < z.x + z.w && x + w > z.x && y < z.y + z.h && y + h > z.y) { ok = false; break; } if (!ok) break; }
    if (!ok) continue;
    const c = coutCadre(k, T, Z).cout + 0.05 * (dx * dx + dy * dy);   /* les incrustations d'abord ; à calme égal, le plus près du cadre demandé */
    if (!best || c < best.c) best = { k, c };
  }
  if (!best) { const k = { s, rx: borne(rx0, 0, W - vw), ry: borne(ry0, 0, H - vh) }; console.log(`  attention (cadre ${o.nom || ''}, problème ${r.n}) : sujet impossible à garder hors des incrustations à ${s}× ; cadre demandé gardé`); return k; }
  const d = coutCadre(best.k, T, Z); st.vm.cadres.push({ probleme: r.n, cadre: o.nom || '', echelle: s, rx: Math.round(best.k.rx), ry: Math.round(best.k.ry), coupe: Math.round(d.dur), textes: d.P.slice(0, 6) });
  if (d.dur > 200 && !st.o.silencieux) console.log(`  cadre « ${o.nom || ''} » (problème ${r.n}) : texte encore coupé (${Math.round(d.dur)}) : ${d.P.sort((a, b) => b.aire - a.aire).slice(0, 4).map(x => `« ${x.texte} » sous ${x.zone}`).join(' ; ')}`);
  return best.k;
}
/* contrôle du cadre en cours, au moment de la bascule : noté dans le minutage (cadres), signalé s'il coupe un texte */
async function controlerCadre(st, r, nom) {
  const T = await textes(st), k = st.rect(), Z = zones(st, r, {}), d = coutCadre(k, T, Z);
  st.vm.cadres.push({ probleme: r.n, cadre: nom, echelle: +k.s.toFixed(2), rx: Math.round(k.rx), ry: Math.round(k.ry), coupe: Math.round(d.dur), textes: d.P.slice(0, 6), temps: +st.t.toFixed(2) });
  if (d.dur > 200 && !st.o.silencieux) console.log(`  attention, ${nom} du problème ${r.n} (${st.t.toFixed(1)} s) : texte coupé par une incrustation (${Math.round(d.dur)}) : ${d.P.sort((a, b) => b.aire - a.aire).slice(0, 4).map(x => `« ${x.texte} » sous ${x.zone}`).join(' ; ')}`);
}

/* fondus au noir de la vidéo de l'utilisateur : 0,367 s d'assombrissement, une image noire, 0,4 s d'éclaircissement */
/* chaque fondu est noté (st.vm.fondus, en images) : controle.js les reconnaît comme noirs voulus */
const noterFondu = (st, f0, f1) => { const F = st.vm.fondus = st.vm.fondus || []; const d = F[F.length - 1]; if (d && f0 <= d[1] + 1) d[1] = Math.max(d[1], f1); else F.push([f0, f1]); };
async function versNoir(st, d = 0.367) { const N = Math.max(1, st.n(d)), f0 = st.f; st.vm.noir.push({ f0, f1: f0 + N, fn: x => x }); await st.images(N); st.vm.noir.push({ f0: st.f, f1: 1e12, fn: () => 1 }); await st.images(1); noterFondu(st, f0, st.f); }
async function depuisNoir(st, d = 0.4) { const N = Math.max(1, st.n(d)), f0 = st.f; st.vm.noir = [{ f0, f1: f0 + N, fn: x => 1 - x }]; await st.images(N); st.vm.noir = []; noterFondu(st, f0, st.f); }

/* bascule au vert de l'étiquette en cours + saut du compteur + un cran de moins à la jauge ; arrêt du chronomètre si c'est la scène prévue */
async function resoudre(st, r, apres = 0.6) {
  const V = st.vm;
  await controlerCadre(st, r, 'bascule');
  V.etq.fVert = st.f; V.cpt.n = Object.keys(V.resolus).length + 1; V.cpt.fPop = st.f; V.resolus[r.n] = true; V.bascules[r.n] = st.f;
  if (r.scene === CONFIG.chrono.arretApres && V.chrono.f0 != null && V.chrono.fFin == null) {
    V.chrono.fFin = st.f;
    V.msg = { txt: CONFIG.chrono.fin, f0: st.f + st.n(0.3), f1: null, pos: V.msgPos || null };
  }
  await st.attendre(apres);
}

/* ---------------------------------------------------------------- rappel et réponse (un segment chacun) */
/* RAPPEL : l'image figée du problème (ou le carton provisoire), plein écran, l'étiquette rouge au centre ; finit sur l'image noire */
async function rappel(st, r) {
  const V = st.vm, v = st.version.rappel, R = CONFIG.rappel, A = st.arrets[r.n];
  st.cacherCurseur(); V.halo = null; V.etq = null; if (V.msg && V.msg.f1 == null) V.msg.f1 = st.f - 1000;
  if (A) await st.coulisse(p => p.evaluate(c => window.__studio.vmPreparer(c), A.cle));
  const total = st.n(v.entree) + st.n(v.tenue) + st.n(v.sortie) + 1, ech = R.etiquette.echelle, txt = r.etiquette, bw = largeurEtiquette(txt), cx = 41.5 + (bw - 3) / 2, tE = Math.min(0.3, v.entree + 0.05);
  V.carte = { f0: st.f, dessin: t => {
    const g = glisse(t, tE, 26 * ech);
    return (A ? (R.voile > 0 ? `<rect width="${W}" height="${H}" fill="#000" opacity="${R.voile}"/>` : '') : fondProvisoire()) +
      `<g transform="translate(${r1(960 - cx * ech + g.dx)} ${r1(R.etiquette.y - 82 * ech)}) scale(${ech})">${etiquetteSVG(txt, 50, 0, { op: g.o })}</g>`;
  } };
  V.img = A ? { cle: A.cle, f0: st.f, n: total } : null;
  V.rappels[r.n] = { debut: st.f, image: A ? A.fichier : null };
  await depuisNoir(st, v.entree);
  await st.attendre(v.tenue);
  await versNoir(st, v.sortie);
  V.rappels[r.n].noir = st.f - 1;   /* l'image noire entre le rappel et la réponse */
  V.carte = null; V.img = null;
}
/* RÉPONSE : l'application ; la scène se met dans le bon état pendant le noir (preparer), puis joue ; finit sur l'image noire */
async function reponse(st, r) {
  const V = st.vm, sc = SCENES[r.scene]; if (!sc) throw new Error(`Scène inconnue « ${r.scene} » (problème ${r.n}) : ${Object.keys(SCENES).join(', ')}`);
  V.carte = null; V.img = null; V.halo = null;
  await st.coulisse(async (p, s) => { s.cam = { s: 1, cx: W / 2, cy: H / 2 }; await s.appliquer(false); if (sc.preparer) await sc.preparer(st, r, p); await p.evaluate(() => { const a = document.activeElement; if (a && a !== document.body && !a.closest('#modal-root')) a.blur(); document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open')); }); await s.stable(); });
  if (V.chrono.f0 == null && r.n === 1) V.chrono.f0 = st.f;   /* le chronomètre part avec le premier écran de l'application */
  st.montrerCurseur();
  V.rappels[r.n] = Object.assign(V.rappels[r.n] || {}, { reponse: st.f });
  V.etq = { txt: r.etiquette, f0: st.f + st.n(0.43), fVert: null, f1: null };
  V.bandeau = true;
  await depuisNoir(st);
  const ligne = (st.court && r.sousTitreCourt) || r.sousTitre || [];
  if (ligne.length) { await st.attendre(Math.max(0, 0.43 - 0.4)); await sousTitre(st, ligne[0], ligne[1]); }
  await sc.jouer(st, r);
  if (V.bascules[r.n] == null) throw new Error(`La scène « ${r.scene} » n'a pas résolu le problème ${r.n}`);
  await effacerSousTitre(st);
  await versNoir(st);
  V.rappels[r.n].fin = st.f; V.etq = null; V.halo = null; V.bandeau = false;
  if (r.scene === CONFIG.chrono.arretApres && V.chrono.fFin != null) V.chrono.fCache = st.f;   /* chronomètre arrêté : il quitte l'image, sa valeur revient au final */ if (V.msg && V.msg.f1 == null) V.msg.f1 = st.f - 1000;
  st.cacherCurseur();
}

/* ---------------------------------------------------------------- préparation, ouverture */
async function preparer(st, o) {
  await installer(st, o);
  await st.coulisse(async p => {
    await p.waitForSelector('#login-code, .shell');
    await p.fill('#login-code', CODE); await p.click('form[data-form="loginCode"] button[type=submit]'); await p.waitForSelector('.shell');
    await st.allerA('dashboard');
  });
  st.adam = await st.evaluer(() => { const p = window.RYZE.S.patients.find(x => x.nom === 'BOUKILI' && x.prenom === 'Adam'); return p ? p.id : null; });
  if (!st.adam) throw new Error('Adam BOUKILI absent de la base');
}

/* carton d'ouverture ; le compteur à 0 / 10 arrive, la jauge de risque se remplit ; finit sur l'image noire */
async function ouverture(st) {
  st.cacherCurseur();
  const O = CONFIG.ouverture, c = st.court, V = st.vm, q = c ? 0.6 : 1;
  await mesurer(st, [[O.l1, 80], [O.l2, 80]]);
  V.noir = [{ f0: 0, f1: st.n(0.4), fn: x => 1 - x }]; noterFondu(st, 0, st.n(0.4));
  V.carte = { f0: st.f, dessin: (t) => {
    const a1 = borne((t - 0.3 * q) / 0.5), a2 = borne((t - 1.2 * q) / 0.5), a3 = borne((t - 2.0 * q) / 0.6);
    return fondChaud() +
      `<text x="960" y="430" font-size="80" font-weight="700" fill="#fff" text-anchor="middle" opacity="${a1.toFixed(3)}">${esc(O.l1)}</text>` +
      `<text x="960" y="530" font-size="80" font-weight="700" fill="#fff" text-anchor="middle" opacity="${a2.toFixed(3)}">${esc(O.l2)}</text>` +
      `<rect x="${r1(960 - 180 * a3)}" y="583" width="${r1(360 * a3)}" height="3" fill="#f69c3c"/>` +
      `<text x="960" y="663" font-size="46" font-weight="500" fill="${C.orange}" text-anchor="middle" opacity="${a3.toFixed(3)}">${esc(O.date)}</text>`;
  } };
  V.cpt = { n: 0, f0: st.f + st.n(2.3 * q), fPop: -1e9, cache: null, fJauge: st.f + st.n(2.6 * q) };
  await st.attendre(st.version.ouverture - 0.367 - 1 / st.ips);
  await versNoir(st);
  V.carte = null;
}

/* =====================================================================
   SCÈNES (une par problème) : { preparer(st, r, page) en coulisse pendant le noir, jouer(st, r) }
   Cadres : le sujet en grand (1,8× dès que possible), des bords nets (une carte entière, ou calée sur un bord),
   le haut du sujet juste sous le bandeau.
   ===================================================================== */
const JOURNEE = 'section.card:has(h2:has-text("Ma journée"))';
const JOUR = 'section.day-panel';
const LIGNE = n => `${JOUR} .card-body > .agenda-row:nth-child(${n})`;
const ADAM = '[data-vs="adam-ligne"]';
const ligneAdam = st => marquer(st, 'adam-ligne', () => [...document.querySelectorAll('.jour-row')].find(r => r.querySelector('.type-seance') && /BOUKILI Adam/.test(r.innerText)));
const neutre = async st => { st.cam = { s: 1, cx: W / 2, cy: H / 2 }; await st.appliquer(false); };
const defilerA = async (st, y) => { await st.page.evaluate(v => { (document.scrollingElement || document.documentElement).scrollTop = Math.max(0, v); }, y); await st.stable(); };
/* ordonnée d'un élément dans la page (caméra à 1×) */
const yPage = (st, sel) => st.page.locator(sel).first().evaluate(e => e.getBoundingClientRect().top + (document.scrollingElement || document.documentElement).scrollTop);
async function versDossier(st, p, tab = 'plan') { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('patient', { id: st.adam, tab }); await hautDePage(p); }
const ouvrirSeance = async (st, p) => { await neutre(st); await p.click('.page-actions [data-action="cureEnregistrer"]'); await st.stable(); };
/* poids du jour retapé hors champ quand la fenêtre de séance est rouverte entre deux chapitres (ellipse : même saisie, même résultat à l'écran) */
const poidsDuJour = async (st, p) => { await p.fill(`${MODAL} input[name="poids"]`, CONFIG.saisie.poids); await p.evaluate(() => { const a = document.activeElement; if (a && a !== document.body) a.blur(); }); await st.stable(); };
/* cadre d'une fenêtre : toute sa largeur (1,8× au plus), `sous` posé juste sous le bandeau, `garder` visibles hors des incrustations */
async function cadreModale(st, r, nom, sous, garder, o = {}) {
  const m = await boiteC(st, `${MODAL} .modal`), s = o.s || Math.min(CONFIG.zoomMax, W / m.w), sb = await boiteC(st, sous);
  const G = []; for (const g of garder) G.push(typeof g === 'string' || Array.isArray(g) ? await boiteC(st, g) : g);
  return chercherCadre(st, r, Object.assign({ nom, s, rx: o.gauche ? m.x - 14 / s : m.x + m.w / 2 - W / (2 * s), sous: sb.y - (o.air != null ? o.air : 8), garder: G, jeu: { x: 0, y: 70 } }, o.plus || {}));
}
/* fenêtre de séance : bandeau du traitement sous le bandeau du film, encadré de réaction, poids, dose calculée */
const cadreSeance = (st, r, plus) => cadreModale(st, r, 'fenêtre de séance', `${MODAL} .callout >> nth=0`, [`${MODAL} .reac-encadre`, `${MODAL} #calc-dose`, `${MODAL} input[name="poids"]`], { plus });
/* en-tête du dossier d'Adam sur toute la largeur, lien « Patients » sous le bandeau */
async function cadreEntete(st, r, nom, garder, o = {}) {
  const carte = await boiteC(st, 'section.card >> nth=0'), s = o.s || Math.min(1.43, (W - 40) / carte.w);
  const G = []; for (const g of garder) G.push(await boiteC(st, g, { texte: /h1/.test(g) }));
  return chercherCadre(st, r, { nom, s, rx: o.rx != null ? o.rx : carte.x + carte.w / 2 - W / (2 * s), sous: carte.y - 10, garder: G });
}

const SCENES = {
  /* 1 · planning tenu à la main → un fauteuil par enfant ; une séance de plus sur un créneau plein est refusée */
  planning: {
    async preparer(st, r, p) {
      await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('planning'); await hautDePage(p);
      const jp = await boiteC(st, JOUR), tete = await boiteC(st, `${JOUR} .card-head`), l2 = await boiteC(st, LIGNE(2)), g = await boiteC(st, '.grid.c13');
      /* la journée seule, calée à gauche : la marge vide de droite reçoit le chronomètre */
      st.cadreJour = await chercherCadre(st, r, { nom: 'planning du jour', s: 1.8, rx: jp.x - 14, sous: jp.y - 10, garder: [{ x: jp.x, y: tete.y, w: jp.w, h: l2.y + l2.h - tete.y }] }); void tete;
      /* le calendrier et la journée côte à côte : la fenêtre « Déplacer la séance » s'ouvrira dans ce cadre */
      const s = Math.min(1.43, (W - 60) / g.w);
      st.cadreLarge = await chercherCadre(st, r, { nom: 'calendrier et journée', s, rx: g.x + g.w / 2 - W / (2 * s), sous: g.y - 10, garder: [{ x: g.x, y: g.y + 72, w: g.w, h: 330 }] });
      await cadreCoin(st, st.court ? st.cadreLarge : st.cadreJour, 0);
    },
    async jouer(st, r) {
      const X = CONFIG.refus;
      st.cur.x = 1420; st.cur.y = 700;
      await st.attendre(D(st, 0.6, 0.5));
      if (!st.court) {
        /* un fauteuil par enfant : les deux séances de 08:30 */
        const b = await unionBoites(st, [`${LIGNE(1)} > .h`, await boiteDe(st, `${LIGNE(1)} > div:nth-of-type(1)`, { texte: true }), await boiteDe(st, `${LIGNE(2)} > div:nth-of-type(1)`, { texte: true })]);
        await st.deplacer(b.x + b.width + 60, b.y + b.height / 2 + 10, 0.6);
        await halo(st, b, 2.0, { marge: 14 });
        await cadreCoin(st, st.cadreLarge, 0.7);
      }
      /* un autre enfant sur un créneau déjà pris : la séance de vendredi 10:00, que l'on tente d'avancer à mardi */
      const j = await marquer(st, 'cal-jour', n => [...document.querySelectorAll('.cal [data-action="calJour"]')].find(x => (x.innerText || '').trim().split(/\s+/)[0] === n), X.jourCalendrier);
      await cliquer(st, j, { apres: 0.25 });
      await cliquer(st, `${JOUR} .agenda-row:has-text("${X.enfant}") [data-action="cureReporter"]`, { apres: 0.35 });
      const s = st.rect().s, bd = await st.boite(`${MODAL} input[name="date"]`);
      await st.deplacer(bd.x + 22 * s, bd.y + bd.height / 2, 0.5); await clicIci(st, { apres: 0.1 });
      await st.taper(null, X.saisieJour, { rampe: false, caracteresParSeconde: 6, apres: 0.15 });
      await st.coulisse(p => p.evaluate(() => { const m = document.getElementById('modal-root'); m.querySelector('[name=date]').dispatchEvent(new Event('change', { bubbles: true })); }));
      await nettoyer(st);
      await st.attendre(0.2);
      /* le refus : les fauteuils sont pris ; le prochain créneau libre est proposé */
      const hint = `${MODAL} #creneau-hint`;
      const k = await cadreModale(st, r, 'refus du créneau', `${MODAL} .modal-head`, [[`${hint} > * >> nth=0`, `${hint} > * >> nth=1`], `${MODAL} input[name="date"]`], { air: 6 });
      await cadreCoin(st, k, 0.8);
      const bh = await unionBoites(st, [`${hint} > * >> nth=0`, `${hint} > * >> nth=1`]);
      await curseurSous(st, bh, 0.5, { fx: 0.4, dy: 34 });
      const fin = haloDebut(st, bh, 12);
      await st.attendre(D(st, 1.2, 0.9));
      await resoudre(st, r, D(st, 1.9, 1.4));
      await fin();
    }
  },

  /* 2 · registre papier → « Ma journée » : la ligne d'Adam */
  journee: {
    /* « Ma journée » calée à gauche ; les badges « Aujourd'hui » et les boutons restent hors champ à droite */
    async cadre(st, r, nom) {
      const ligne = await ligneAdam(st), b = await boiteC(st, `${ligne} > div:nth-of-type(1)`, { texte: true }), carte = await boiteC(st, JOURNEE), badge = await boiteC(st, `${ligne} .badge.accent`);
      const rx = carte.x - 26, s = borne(W / (badge.x - 8 - rx), 1.7, 1.8);
      return chercherCadre(st, r, { nom, s, rx, sous: carte.y - 10, garder: [b, await boiteC(st, `${JOURNEE} h2`)] });
    },
    async preparer(st, r, p) { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('dashboard'); await hautDePage(p); await cadreCoin(st, await this.cadre(st, r, 'Ma journée'), 0); },
    async jouer(st, r) {
      st.cur.x = 1300; st.cur.y = 760;
      await st.attendre(D(st, 0.9, 0.4));
      const b = await boiteDe(st, `${ADAM} > div:nth-of-type(1)`, { texte: true });
      await curseurSous(st, b, 0.7, { fx: 0.5, dy: 30 });
      const fin = haloDebut(st, b, 16);
      await st.attendre(D(st, 1.3, 0.9));
      await resoudre(st, r, D(st, 2.0, 1.5));
      await fin();
    }
  },

  /* 3 · dose recalculée à la main → poids du jour, 140 mg, écart signalé */
  dose: {
    async preparer(st, r, p) { await versDossier(st, p); await ouvrirSeance(st, p); await p.evaluate(() => { const a = document.activeElement; if (a && a !== document.body) a.blur(); }); /* pas de champ date sélectionné à l'ouverture */ await cadreCoin(st, await cadreSeance(st, r), 0); },
    async jouer(st, r) {
      st.cur.x = 1280; st.cur.y = 640;
      await st.attendre(D(st, 0.9, 0.4));
      await st.taper(`${MODAL} input[name="poids"]`, CONFIG.saisie.poids, { effacer: true, rampe: false, caracteresParSeconde: 4, apres: D(st, 0.8, 0.5) });
      await nettoyer(st);
      await curseurSous(st, `${MODAL} #calc-dose`, 0.6, { fx: 0.3, dy: 26 });
      const fin = haloDebut(st, await st.boite(`${MODAL} #calc-dose`), 8);
      await st.attendre(D(st, 1.3, 0.9));
      await resoudre(st, r, D(st, 2.1, 1.5));
      await fin();
    }
  },

  /* 4 · aucun partage entre soignants → la décision du médecin, écrite une fois, signée, datée, épinglée au dossier */
  decision: {
    async preparer(st, r, p) {
      await versDossier(st, p, 'notes');
      const liste = await boiteC(st, 'section.card:has(h2:has-text("Notes de suivi"))'), form = await boiteC(st, 'form[data-form="noteAdd"]'), l = form.x + form.w - liste.x, s = Math.min(1.43, (W - 60) / l);
      /* les notes du dossier et le formulaire, côte à côte ; les onglets passent sous le bandeau */
      await cadreCoin(st, await chercherCadre(st, r, { nom: 'notes du dossier', s, rx: liste.x + l / 2 - W / (2 * s), sous: liste.y - 10, garder: [form] }), 0);
    },
    async jouer(st, r) {
      const X = CONFIG.decision, F = 'form[data-form="noteAdd"]', v = { rampe: false, caracteresParSeconde: D(st, 12, 15), apres: 0.15 };
      st.cur.x = 1560; st.cur.y = 820;
      await st.attendre(D(st, 0.5, 0.3));
      await st.taper(`${F} [name="titre"]`, X.titre, v);
      await st.taper(`${F} [name="txt"]`, X.texte, v);
      if (!st.court) await cliquer(st, `${F} input[name="epingle"]`, { apres: 0.2 });
      await cliquer(st, `${F} button[type=submit]`, { apres: 0.35 });
      /* la note est en tête du dossier : date, heure, nom du médecin, « Épinglée » ; dessous, les notes de l'équipe */
      const note = '.timeline > li >> nth=0', liste = await boiteC(st, 'section.card:has(h2:has-text("Notes de suivi"))'), n0 = await boiteC(st, note);
      const k = await chercherCadre(st, r, { nom: 'note signée', s: 1.8, rx: liste.x - 22, sous: liste.y - 10, garder: [n0] });
      await cadreCoin(st, k, D(st, 0.8, 0.6));
      const b = await st.boite(note);
      await st.deplacer(b.x + b.width * 0.5, b.y + b.height + 40, 0.5);
      const fin = haloDebut(st, b, 4);
      await st.attendre(D(st, 1.3, 0.9));
      await resoudre(st, r, D(st, 2.1, 1.5));
      await fin();
    }
  },

  /* 5 · historique éparpillé → un clic : la liste des cinq cures ; puis une courbe (version complète) */
  archives: {
    async preparer(st, r, p) { await versDossier(st, p, 'plan'); await cadreCoin(st, await cadreEntete(st, r, 'dossier, planification', ['[data-go="impression"]:has-text("Imprimer la planification")', '.card h1']), 0); },
    async jouer(st, r) {
      st.cur.x = 1300; st.cur.y = 820;
      await st.attendre(D(st, 0.5, 0.3));
      await cliquer(st, '[data-go="impression"]:has-text("Imprimer la planification")', { apres: 0.3 });
      await st.coulisse(async p => { await p.waitForSelector('table.impr-seances'); await st.stable(); });
      /* le tableau des séances : dates, doses, poids, lots, tolérance, soignant */
      const T = 'table.impr-seances';
      await st.defiler(T, { duree: 0.8, rampe: false, position: 0.3 });
      const tb = await boiteC(st, T), der = await boiteC(st, `${T} tr.impr-fait >> nth=4`), sujet = { x: tb.x, y: tb.y, w: tb.w, h: der.y + der.h - tb.y };
      const s = Math.min(1.8, (W - 120) / tb.w), k = await chercherCadre(st, r, { nom: 'tableau des séances', s, rx: tb.x + tb.w / 2 - W / (2 * s), boite: sujet, garder: [sujet], ecran: { y: 470 }, jeu: { x: 0, y: 140 } });
      await cadreCoin(st, k, 0.8);
      const lignes = await unionBoites(st, [`${T} tr.impr-fait >> nth=0`, `${T} tr.impr-fait >> nth=4`]);
      await st.deplacer(lignes.x + lignes.width + 40, lignes.y + lignes.height * 0.6, 0.5);
      const fin = haloDebut(st, lignes, 6);
      await st.attendre(D(st, 1.3, 0.9));
      await resoudre(st, r, D(st, 2.1, 1.5));
      await fin();
      if (st.court) return;
      /* l'évolution : retour au dossier, résultats biologiques, courbes (hémoglobine, CRP) */
      await st.dezoom(0.5);
      await cliquer(st, 'button:has-text("Retour au dossier")', { apres: 0.25 });
      await cliquer(st, 'button.tab:has-text("Bilans")', { apres: 0.25 });
      await cliquer(st, '[data-action="bioCourbes"]', { apres: 0.3 });
      const crp = `${MODAL} .courbe-card:has-text("CRP")`;
      /* fenêtre calée à gauche à 1,5× : la carte de la CRP reste à gauche du chronomètre */
      const kc = await cadreModale(st, r, 'courbes', `${MODAL} .courbe-card >> nth=0`, [crp, `${MODAL} .courbe-card >> nth=0`], { air: 3, s: 1.5, gauche: true });
      await cadreCoin(st, kc, 0.8);
      await curseurSous(st, crp, 0.5, { fx: 0.5, dy: 20 });
      await halo(st, crp, 1.9, { marge: 4 });
    }
  },

  /* 6 · temps perdu → la fenêtre de séance est prête : le chronomètre s'arrête */
  temps: {
    async preparer(st, r, p) {
      await versDossier(st, p);
      const k0 = await cadreEntete(st, r, 'dossier, en-tête', ['.page-actions [data-action="cureEnregistrer"]', '.card h1']);
      await ouvrirSeance(st, p); await poidsDuJour(st, p);
      st.kSeance6 = await cadreSeance(st, r, { zones: { message: false, sousTitre: CONFIG.sousTitreTemps(90) } });
      await p.evaluate(() => window.RYZE.closeModal()); await st.stable();
      await cadreCoin(st, k0, 0);
    },
    async jouer(st, r) {
      st.cur.x = 1380; st.cur.y = 760;
      await st.attendre(0.3);
      await cliquer(st, '.page-actions [data-action="cureEnregistrer"]', { apres: 0 });
      await nettoyer(st);   /* focus retiré du champ date : pas d'éclair de sélection */
      await cadreCoin(st, st.kSeance6, 0.6);
      await st.taper(`${MODAL} input[name="poids"]`, CONFIG.saisie.poids, { effacer: true, rampe: false, caracteresParSeconde: 4, apres: 0.5 });
      await nettoyer(st);
      /* « La perfusion peut commencer » : dans la case libre de la fenêtre, à droite des flacons (sinon sous le chronomètre) */
      const fl = await st.boite(`${MODAL} input[name="flaconsUtilises"]`), ca = await st.boite(`${MODAL} #calc-dose`), bw = geoMessage(CONFIG.chrono.fin).bw, x0 = ca.x + ca.width - bw - 2;
      st.vm.msgPos = x0 >= fl.x + fl.width + 14 ? { x0, y: fl.y + (fl.height - 52) / 2 } : null;
      await resoudre(st, r, 0.4);
      /* sous-titre écrit d'après la valeur mesurée */
      const s = (st.vm.chrono.fFin - st.vm.chrono.f0) / st.ips;
      const [l1, l2] = CONFIG.sousTitreTemps(s);
      await sousTitre(st, l1, l2);
      await st.attendre(D(st, 3.3, 2.7));
    }
  },

  /* 7 · informations critiques → pastille dès « Ma journée », en tête du dossier, puis l'encadré de la fenêtre de séance */
  critiques: {
    async fenetre(st, r, p) { await versDossier(st, p); await ouvrirSeance(st, p); await poidsDuJour(st, p); await cadreCoin(st, await cadreSeance(st, r), 0); },
    async preparer(st, r, p) {
      if (st.court) return this.fenetre(st, r, p);
      await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('dashboard'); await hautDePage(p);
      await cadreCoin(st, await SCENES.journee.cadre(st, r, 'Ma journée, pastille'), 0);
    },
    async jouer(st, r) {
      const enc = `${MODAL} .reac-encadre`;
      if (!st.court) {
        st.cur.x = 1300; st.cur.y = 760;
        await st.attendre(0.6);
        const pj = `${ADAM} .reac-ant`;
        await curseurSous(st, pj, 0.6, { fx: 0.5, dy: 52 });
        await halo(st, pj, 1.8, { marge: 5 });
        /* en tête du dossier */
        await st.fonduEnchaine(0.35, async p => {
          await versDossier(st, p);
          const carte = await boiteC(st, 'section.card >> nth=0'), pe = await boiteC(st, 'section.card .reac-ant');
          const rx = carte.x - 8, s = borne(W / (pe.x + pe.w + 26 - rx), 1.5, 1.8);
          await cadreCoin(st, await chercherCadre(st, r, { nom: 'en-tête du dossier', s, rx, sous: carte.y - 10, garder: [enflerC(pe, 6), await boiteC(st, '.card h1', { texte: true })] }), 0);
        });
        const pe = 'section.card .reac-ant';
        st.cur.x = 1500; st.cur.y = 640;
        await curseurSous(st, pe, 0.6, { fx: 0.5, dy: 26 });
        await halo(st, pe, 1.8, { marge: 9 });
        /* la fenêtre de séance : la réaction et la prémédication retenue, avant tout geste */
        await st.fonduEnchaine(0.35, p => this.fenetre(st, r, p));
      } else await st.attendre(0.4);
      st.cur.x = 1300; st.cur.y = 700;
      await curseurSous(st, enc, 0.6, { fx: 0.5, dy: 28 });
      const fin = haloDebut(st, await st.boite(enc), 8);
      await st.attendre(D(st, 1.5, 1.1));
      await resoudre(st, r, D(st, 2.3, 1.6));
      await fin();
    }
  },

  /* 8 · contrôles et prélèvements oubliés → « à prélever AVANT la perfusion » ; puis l'année d'Adam et les retards du service */
  controles: {
    async preparer(st, r, p) {
      await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('feuillePlanning', { vue: 'jour', date: CONFIG.horloge.slice(0, 10) }); await hautDePage(p);
      const cell = await marquer(st, 'adam-al', () => { const tr = [...document.querySelectorAll('tr')].find(t => /BOUKILI Adam/.test(t.innerText) && t.querySelector('.fp-al')); return tr && tr.querySelector('.fp-al'); });
      const table = await marquer(st, 'feuille-table', sel => document.querySelector(sel).closest('table'), cell);
      const tb = await boiteC(st, table), av = await boiteC(st, `${cell} .fp-avant`), s = Math.min(1.8, (W - 120) / tb.w);
      /* la feuille du jour : l'en-tête du tableau sous le bandeau, la ligne d'Adam dessous */
      await cadreCoin(st, await chercherCadre(st, r, { nom: 'feuille du jour', s, rx: tb.x + tb.w / 2 - W / (2 * s), sous: tb.y - 8, garder: [av, { x: tb.x, y: tb.y, w: tb.w, h: 40 }] }), 0);
    },
    async jouer(st, r) {
      const c = st.court;
      st.cur.x = 1560; st.cur.y = 720;
      await st.attendre(D(st, 0.6, 0.4));
      const b = await st.boite('[data-vs="adam-al"] .fp-avant');
      await st.deplacer(b.x + b.width + 50, b.y + b.height * 0.6, 0.6);
      await halo(st, b, D(st, 2.4, 1.9), { marge: 8 });
      if (!c) {
        /* l'échelle : toute l'année d'Adam, déjà planifiée */
        await sousTitre(st, r.sousTitre2[0], r.sousTitre2[1]);
        let delta = 0;
        await st.fonduEnchaine(0.35, async p => {
          await versDossier(st, p);
          const sep = await marquer(st, 'plan-auj', () => [...document.querySelectorAll('#app tbody tr.sep')].find(t => /AUJOURD/i.test(t.innerText)) || document.querySelector('#app tbody tr.today'));
          await defilerA(st, await yPage(st, sep) - 240);
          const sb = await boiteC(st, sep), carte = await boiteC(st, 'section.card:has(h2:has-text("Planification unifiée"))'), s = Math.min(1.47, (W - 8) / carte.w);
          const Zo = { sousTitre: r.sousTitre2 }, k = await chercherCadre(st, r, { nom: "l'année d'Adam", s, rx: carte.x + carte.w / 2 - W / (2 * s), sous: sb.y - 2, garder: [{ x: carte.x + 20, y: sb.y, w: 900, h: 130 }], zones: Zo });
          await cadreCoin(st, k, 0);
          /* arrivée du défilement : la position la plus calme autour de 800 px plus bas (cadre inchangé) */
          const Z = zones(st, r, Zo), top0 = await p.evaluate(() => (document.scrollingElement || document.documentElement).scrollTop), max = await p.evaluate(() => { const e = document.scrollingElement || document.documentElement; return e.scrollHeight - e.clientHeight; });
          let best = null;
          for (let d = 700; d <= 900 && top0 + d <= max; d += 6) { await defilerA(st, top0 + d); const co = coutCadre(k, await textes(st), Z).cout; if (!best || co < best.co) best = { d, co }; }
          await defilerA(st, top0);
          delta = best ? best.d : Math.max(0, Math.min(800, max - top0));
        });
        st.cur.x = 1700; st.cur.y = 780;
        await st.attendre(0.8);
        await st.defiler(delta, { duree: 3.2, rampe: false });
        await st.attendre(0.5);
      }
      /* tout le service : les retards remontent seuls */
      const aT = 'section.card:has(h2:has-text("À traiter"))', al = `${aT} .alert-row:has-text("Contrôle en retard")`;
      await st.fonduEnchaine(0.35, async p => {
        await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('dashboard');
        await defilerA(st, await yPage(st, aT) - 220);
        const cb = await boiteC(st, aT), s = 1.8;
        await cadreCoin(st, await chercherCadre(st, r, { nom: 'À traiter', s, rx: Math.min(W - W / s, cb.x + cb.w / 2 - W / (2 * s)), sous: cb.y - 10, garder: [await boiteC(st, [`${al} >> nth=0`, `${al} >> nth=1`]), await boiteC(st, `${aT} h2`)], zones: { sousTitre: c ? r.sousTitreCourt : r.sousTitre2 } }), 0);
      });
      const a2 = await unionBoites(st, [`${al} >> nth=0`, `${al} >> nth=1`]);
      st.cur.x = a2.x + a2.width + 200; st.cur.y = a2.y + a2.height + 160;
      await st.deplacer(a2.x + a2.width + 50, a2.y + a2.height * 0.6, 0.6);
      const fin = haloDebut(st, a2, 8);
      await st.attendre(D(st, 1.4, 1.0));
      await resoudre(st, r, D(st, 2.2, 1.5));
      await fin();
    }
  },

  /* 9 · données de surveillance perdues → constantes saisies, séance enregistrée, détail signé */
  constantes: {
    async preparer(st, r, p) {
      await versDossier(st, p); await ouvrirSeance(st, p); await poidsDuJour(st, p);
      if (st.court) await p.fill(`${MODAL} input[name="lot"]`, CONFIG.saisie.lot);   /* version courte : seules les quatre constantes sont tapées à l'image */
      const lot = await boiteC(st, `${MODAL} .field:has(> input[name="lot"])`), tol = await boiteC(st, `${MODAL} .field:has(> select[name="tolerance"])`), fc = await boiteC(st, `${MODAL} .field:has(> input[name="fc"])`);
      const champs = { x: lot.x, y: lot.y, w: tol.x + tol.w - lot.x, h: fc.y + fc.h - lot.y };
      /* de la dose calculée (140 mg) aux constantes */
      st.cadreConstantes = await cadreModale(st, r, 'constantes', `${MODAL} #calc-dose`, [champs], { air: 10 });
      const m = await boiteC(st, `${MODAL} .modal`), bouton = await boiteC(st, `${MODAL} button[type=submit]`), s = st.cadreConstantes.s;
      st.cadreEnregistrer = await chercherCadre(st, r, { nom: 'bouton Enregistrer', s, rx: m.x + m.w / 2 - W / (2 * s), boite: bouton, ecran: { y: 940 }, garder: [bouton], jeu: { x: 0, y: 260 } });
      await cadreCoin(st, st.cadreConstantes, 0);
    },
    async jouer(st, r) {
      const S = CONFIG.saisie;
      st.cur.x = 1400; st.cur.y = 800;
      await st.attendre(D(st, 0.5, 0.3));
      const vite = { rampe: rampePermise(st), caracteresParSeconde: 11, vitesseMax: 2.5, apres: 0.1 };
      if (!st.court) await st.taper(`${MODAL} input[name="lot"]`, S.lot, vite);
      await st.taper(`${MODAL} input[name="ta"]`, S.ta, vite);
      await st.taper(`${MODAL} input[name="fc"]`, S.fc, vite);
      await st.taper(`${MODAL} input[name="temp"]`, S.temp, vite);
      await st.taper(`${MODAL} input[name="spo2"]`, S.spo2, vite);
      await nettoyer(st);
      const champs = await unionBoites(st, [`${MODAL} .field:has(> input[name="ta"])`, `${MODAL} .field:has(> input[name="fc"])`, `${MODAL} .field:has(> input[name="spo2"])`]);
      if (!st.court) { await st.deplacer(champs.x + champs.width * 0.5, champs.y + champs.height + 46, 0.5); await halo(st, { x: champs.x, y: champs.y, width: champs.width, height: champs.height - 4 }, 1.5, { marge: 10 }); }
      /* le cadre descend jusqu'au bouton Enregistrer */
      await cadreCoin(st, st.cadreEnregistrer, 0.5);
      await cliquer(st, `${MODAL} button[type=submit]`, { apres: 0.35 });
      await st.stable();
      /* la séance est dans le dossier : son détail, avec les constantes et le nom de la personne */
      await st.fonduEnchaine(0.35, async p => {
        await p.evaluate(() => window.RYZE.closeModal()); await neutre(st); await hautDePage(p);
        const n = await p.evaluate(([id, d]) => { const R = window.RYZE, q = R.patient(id), cu = q.cures.find(x => x.dateReelle === d && x.statut === 'realisee'); if (!cu) return null; R.actions.cureDetail({ dataset: { pid: id, n: String(cu.n) } }); return cu.n; }, [st.adam, CONFIG.horloge.slice(0, 10)]);
        if (!n) throw new Error("La séance du jour n'a pas été enregistrée");
        await st.stable();
        const k0 = [`${MODAL} dt:has-text("Constantes")`, `${MODAL} dd:has-text("TA ${S.ta}")`], a0 = [`${MODAL} dt:has-text("Administré par")`, `${MODAL} dd:has-text("Dr Y. MOUSSADDEK")`];
        await cadreCoin(st, await cadreModale(st, r, 'détail de la séance', `${MODAL} .modal-head`, [k0, a0], { s: 1.6, air: 0 }), 0);
      });
      const ta = `${MODAL} dd:has-text("TA ${S.ta}")`;
      const kt = await boiteDe(st, ta, { texte: true }), kd = await unionBoites(st, [`${MODAL} dt:has-text("Constantes")`, kt]), ad = await unionBoites(st, [`${MODAL} dt:has-text("Administré par")`, await boiteDe(st, `${MODAL} dd:has-text("Dr Y. MOUSSADDEK")`, { texte: true })]);
      st.cur.x = 1600; st.cur.y = 820;
      await st.deplacer(Math.max(kt.x + kt.width, ad.x + ad.width) + 80, (kd.y + ad.y + ad.height) / 2, 0.6);
      const fin = haloDebut(st, await unionBoites(st, [kd, ad]), 10);
      await st.attendre(D(st, 1.4, 1.0));
      await resoudre(st, r, D(st, 2.2, 1.5));
      await fin();
    }
  },

  /* 10 · aucun document pour la famille → le carnet bilingue : couverture, consignes, carte
     (les pages « Mes séances » et « Mes examens » sont des doubles pages dont la moitié droite est une grille vide : non montrées) */
  famille: {
    CARTE: '.carte-in:has-text("Je suis sous biothérapie")',
    /* une page du carnet à 1,8×, son haut sous le bandeau ; `cote` : 'centre', 'gauche' (page calée à gauche de l'image)
       ou 'double' (la page et sa voisine de droite, entières) */
    async page(st, r, nom, sel, cote, garder) {
      await neutre(st); await defilerA(st, await yPage(st, sel) - 230);
      const pg = await boiteC(st, sel), s = cote === 'double' ? Math.min(1.8, (W - 20) / (2 * pg.w)) : cote === 'gauche' ? CONFIG.zoomMax : 1.8, G = []; for (const g of garder) G.push(await boiteC(st, g));
      const rx = cote === 'double' ? pg.x + pg.w - W / (2 * s) : cote === 'gauche' ? pg.x - 24 : pg.x + pg.w / 2 - W / (2 * s);
      await cadreCoin(st, await chercherCadre(st, r, { nom, s, rx: borne(rx, 0, W - W / s), sous: pg.y - 12, garder: G.length ? G : [{ x: pg.x + 20, y: pg.y + 20, w: pg.w - 40, h: 120 }] }), 0);
    },
    async carte(st, r) {
      await neutre(st); await defilerA(st, await yPage(st, this.CARTE) - 420);
      const cb = await boiteC(st, this.CARTE), s = 1.8;
      await cadreCoin(st, await chercherCadre(st, r, { nom: 'carte de biothérapie', s, rx: cb.x + cb.w / 2 - W / (2 * s), boite: cb, garder: [cb], ecran: { y: 500 }, jeu: { x: 0, y: 160 } }), 0);
    },
    async preparer(st, r, p) {
      await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('carnetPatient', { id: st.adam }); await hautDePage(p);
      if (st.court) return this.carte(st, r);
      await this.page(st, r, 'carnet, couverture', '.page.p1', 'centre', ['.page.p1 .couv-titre', '.page.p1 .nom-band']);
    },
    async jouer(st, r) {
      if (!st.court) {
        st.cur.x = 1620; st.cur.y = 760;
        await st.attendre(0.5);
        const bt = await st.boite('.page.p1 .couv-titre');
        await st.deplacer(bt.x + bt.width + 60, bt.y + bt.height + 40, 0.6);
        await halo(st, bt, 1.8, { marge: 10 });
        /* avant chaque séance : les consignes (page de droite) */
        await st.fonduEnchaine(0.35, () => this.page(st, r, 'carnet, consignes', '.page.conseils-page', 'gauche', []));
        await st.attendre(2.3);
        await st.fonduEnchaine(0.35, () => this.carte(st, r));
      } else await st.attendre(0.4);
      st.cur.x = 1560; st.cur.y = 820;
      const b = await st.boite(this.CARTE);
      await st.deplacer(b.x + b.width + 50, b.y + b.height * 0.7, 0.6);
      const fin = haloDebut(st, b, 6);
      await st.attendre(D(st, 1.3, 1.0));
      await resoudre(st, r, D(st, 2.3, 1.6));
      await fin();
    }
  }
};

/* ---------------------------------------------------------------- final */
async function fin(st) {
  const V = st.vm, F = CONFIG.fin, ips = st.ips, c = st.court;
  V.etq = null; V.halo = null; V.cpt.cache = st.f; V.chrono.fCache = st.f; if (V.msg) V.msg.f1 = st.f - 1000;
  st.cacherCurseur();
  const mesure = V.chrono.fFin != null && V.chrono.f0 != null ? (V.chrono.fFin - V.chrono.f0) / ips : 0; /* valeur figée du chronomètre, lue au rendu */
  st.mesure = { secondes: +mesure.toFixed(3), affiche: mmss(mesure), enClair: enClair(mesure) };
  const noter = nom => { V.temps[nom] = st.f; };
  if (!c) {
    /* 1) la liste : les dix étiquettes, vertes, sur deux colonnes, puis la pastille verte */
    const textesL = PROBLEMES.map(r => r.etiquette), moitie = Math.ceil(NB / 2), cols = [textesL.slice(0, moitie), textesL.slice(moitie)];
    const tailles = []; for (let s = 37; s >= 30; s -= 0.5) tailles.push(s);
    await mesurer(st, [[F.titreListe, 62.5], ['·', 40]].concat(F.pastille.map(x => [x, 40]), ...tailles.map(s => textesL.map(x => [x, s]))));
    const pas = 0.3, pEsp = 20, pPt = largeur('·', 40), pW = F.pastille.reduce((a, x) => a + largeur(x, 40), 0) + (F.pastille.length - 1) * (2 * pEsp + pPt), pBw = pW + 88;
    const pT0 = 0.9 + (NB - 1) * pas + 0.6;
    let taille = 37; const larg = col => Math.max(...col.map(x => largeur(x, taille)));
    const total = () => 2 * (taille * 1.18 + taille * 0.6) + larg(cols[0]) + larg(cols[1]) + 70;
    while (total() > 1780 && taille > 30) taille -= 0.5;
    const ic = taille * 1.18, gap = taille * 0.6, xs0 = (W - total()) / 2, xs1 = xs0 + ic + gap + larg(cols[0]) + 70;
    V.carte = { f0: st.f, dessin: (t) => {
      let s = fondListe();
      const ot = borne((t - 0.35) / 0.33);
      if (ot > 0) s += `<text x="960" y="149" font-size="62.5" font-weight="700" fill="#fff" text-anchor="middle" opacity="${ot.toFixed(3)}">${esc(F.titreListe)}</text>`;
      let k = 0;
      cols.forEach((col, ci) => col.forEach((txt, i) => {
        const t0 = 0.9 + k * pas; k++;
        if (t < t0) return;
        const g = glisse(t, t0, 12), x = (ci ? xs1 : xs0) + g.dx, y = 262 + i * 100;
        s += `<g opacity="${g.o.toFixed(3)}">${COCHE(x + ic / 2, y, ic / 2, C.vert, borne((t - t0 - 0.1) / 0.35))}<text x="${r1(x + ic + gap)}" y="${r1(y + taille * 0.36)}" font-size="${taille}" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
      }));
      const op = borne((t - pT0) / 0.47);
      if (op > 0) {
        let x = 960 - pW / 2, txt = '';
        F.pastille.forEach((m, i) => { if (i) { txt += `<text x="${r1(x + pEsp)}" y="909.5" font-size="40" font-weight="700" fill="${C.vert}">·</text>`; x += 2 * pEsp + pPt; } txt += `<text x="${r1(x)}" y="909.5" font-size="40" font-weight="700" fill="${C.vert}">${esc(m)}</text>`; x += largeur(m, 40); });
        s += `<g opacity="${op.toFixed(3)}"><rect x="${r1(960 - pBw / 2)}" y="851.5" width="${r1(pBw)}" height="87" rx="43.5" fill="#0d2419" stroke="${C.vert}" stroke-width="3"/>${txt}</g>`;
      }
      return s;
    } };
    await depuisNoir(st, 0.47);
    await st.attendre(pT0 + 1.3);
    noter('liste');
    await versNoir(st, 0.5);
  }
  /* 2) sur papier / avec HDJ : le temps du chronomètre */
  const valHdj = enClair(mesure);
  await mesurer(st, [[F.papier, 44], [F.hdj, 44], [F.papierValeur, 76], [valHdj, 76], [F.hdjSous, 26]]);
  V.carte = { f0: st.f, dessin: (t) => {
    let s = fondChaud(540, '#2a1d10');
    const a = glisse(t, 0.35, 12), b = glisse(t, 1.05, 12), cc = borne((t - 1.6) / 0.4);
    const col = (cx, ok, lib, val, gg, sous) => `<g opacity="${gg.o.toFixed(3)}" transform="translate(${r1(gg.dx)} 0)">${ok ? COCHE(cx, 380, 34, C.vert, 1) : CROIX(cx, 380, 34, C.rouge)}
      <text x="${cx}" y="500" font-size="44" font-weight="700" fill="#fff" text-anchor="middle">${esc(lib)}</text>
      <text x="${cx}" y="610" font-size="76" font-weight="700" fill="${ok ? C.vert : C.rougeChiffre}" text-anchor="middle">${esc(val)}</text>${sous || ''}</g>`;
    s += col(560, false, F.papier, F.papierValeur, a);
    s += col(1360, true, F.hdj, valHdj, b, `<text x="1360" y="672" font-size="26" font-weight="700" fill="#fff" fill-opacity="${(0.7 * cc).toFixed(3)}" text-anchor="middle">${esc(F.hdjSous)}</text>`);
    s += `<rect x="959" y="330" width="2" height="360" fill="#fff" opacity="${(0.18 * cc).toFixed(3)}"/>`;
    return s;
  } };
  await depuisNoir(st);
  await st.attendre(D(st, 3.8, 3.3));
  noter('comparaison');
  await versNoir(st);
  if (!c) {
    /* 3) la phrase miroir de la vidéo des problèmes */
    await mesurer(st, F.miroir.map(x => [x, 80]));
    V.carte = { f0: st.f, dessin: (t) => {
      let s = fondChaud(540, '#2f2212');
      F.miroir.forEach((l, i) => { const o = borne((t - 0.4 - i * 0.9) / 0.5); s += `<text x="960" y="${505 + i * 104}" font-size="80" font-weight="700" fill="${i === F.miroir.length - 1 ? C.orange : '#fff'}" text-anchor="middle" opacity="${o.toFixed(3)}">${esc(l)}</text>`; });
      return s;
    } };
    await depuisNoir(st);
    await st.attendre(3.1);
    noter('miroir');
    await versNoir(st);
  }
  /* 4) la phrase finale, avec le halo chaud de la question finale de la vidéo des problèmes */
  await mesurer(st, F.phrase.map(x => [x, 72]));
  V.carte = { f0: st.f, dessin: (t) => {
    let s = fondChaud(420, '#4a3018', 1000);
    F.phrase.forEach((l, i) => { const o = borne((t - 0.4 - i * 0.7) / 0.5); s += `<text x="960" y="${450 + i * 100}" font-size="72" font-weight="700" fill="${i === F.phrase.length - 1 ? C.orange : '#fff'}" text-anchor="middle" opacity="${o.toFixed(3)}">${esc(l)}</text>`; });
    return s;
  } };
  await depuisNoir(st);
  await st.attendre(D(st, 4.2, 3.4));
  noter('phrase');
  /* fin sur le noir */
  await versNoir(st, 0.6);
  await st.attendre(0.4);
  noterFondu(st, st.f - st.n(0.4), st.f);   /* le film finit sur le noir */
}

module.exports = { CONFIG, PROBLEMES, SCENES, HORLOGE, CODE, SCRATCHPAD, preparer, ouverture, rappel, reponse, fin, mmss, enClair };
