/* =====================================================================
   HDJ — video/scenes-matinee.js : film « La même matinée, avec HDJ »
   (docs/VIDEO-REPONSE.md, version 2), réponse à la vidéo d'ouverture
   (video/ouverture/, charte mesurée dans video/ouverture/CHARTE.md).
   Rendu par video/matinee.js.

   La matinée d'Adam BOUKILI (dossier fictif 2026-00148, base
   demo/matinee.json, mardi 10/11/2026, 8 h 30) rejouée dans l'application
   réelle, dans l'ordre des dix problèmes de la vidéo d'ouverture. Chaque
   problème : un court carton sombre avec l'étiquette rouge « ✕ problème »
   (même pilule, même texte que la vidéo d'ouverture), puis l'application ;
   l'étiquette reste en haut à gauche et bascule au vert « ✓ » au moment
   où l'application répond ; le compteur « Problèmes résolus : N / 10 »
   saute.

   Codes visuels repris de la vidéo d'ouverture (Inter Bold, étiquette,
   compteur, pastille d'heure, sous-titre, fondus au noir, cartons à halo
   chaud) : un calque SVG (#vm, dans #vs-racine du studio, jamais zoomé)
   recalculé en Node à chaque image (numéro d'image → temps du film).
   Le studio garde : application, curseur, zooms, défilements.

   Règle : rien de l'application n'est retouché à l'image.

   CONFIGURATION : tout ce qui peut changer (problèmes, textes, couleurs,
   valeurs saisies, date) est dans l'objet CONFIG ci-dessous.
   ===================================================================== */
'use strict';
const studio = require('./studio');
const { cadrer, marquer } = require('./scenes');

const W = 1920, H = 1080;
const MODAL = '#modal-root';

/* =====================================================================
   CONFIGURATION DU FILM
   ===================================================================== */
const CONFIG = {
  horloge: '2026-11-10T08:30:00',   /* date et heure de la page (figées) */
  code: 'AAA111',                   /* Dr Y. MOUSSADDEK */

  /* les dix problèmes, DANS L'ORDRE du film.
     etiquette : texte EXACT de l'étiquette de la vidéo d'ouverture ;
     sousTitre : [ligne 1 (mots orange entre *astérisques*), ligne 2] ;
     scene : écran de l'application qui répond (voir SCENES en fin de fichier) ;
     prevu : durée visée du segment (carton compris), contrôlée par controle.js (± 10 %). */
  problemes: [
    { scene: 'journee', etiquette: 'Registre papier : information difficile à trouver', sousTitre: ['Tout ce qui est prévu, *sur un écran*', 'séance, dose, fauteuil : sans chercher'], prevu: 12 },
    { scene: 'archives', etiquette: 'Historique éparpillé dans les archives', sousTitre: ['Toutes les cures précédentes, *en un clic*', 'dates, doses, poids, tolérance'], prevu: 14 },
    { scene: 'critiques', etiquette: 'Informations critiques invisibles', sousTitre: ["L'information critique ne peut plus être *manquée*", 'réaction de la dernière cure, prémédication : visibles partout'], prevu: 16 },
    { scene: 'dose', etiquette: 'Dose recalculée à la main', sousTitre: ['La dose se calcule *au poids du jour*', "140 mg au lieu de 125 mg : l'écart est signalé"], prevu: 13 },
    { scene: 'prelevements', etiquette: 'Contrôles et prélèvements oubliés', sousTitre: ["Les contrôles se rappellent *d'eux-mêmes*", 'à prélever avant la perfusion, retards signalés'], prevu: 23 },
    { scene: 'temps', etiquette: "Temps perdu pour le patient et l'équipe", sousTitre: null /* écrit au rendu d'après le chronomètre : voir sousTitreTemps */, prevu: 9 },
    { scene: 'constantes', etiquette: 'Données de surveillance perdues', sousTitre: ['Les constantes sont *enregistrées*', 'dans la séance, au nom de la personne qui les a prises'], prevu: 25 },
    { scene: 'partage', etiquette: 'Aucun partage entre soignants', sousTitre: ["Toute l'équipe voit *le même dossier*", "l'évolution du patient, d'une cure à l'autre"], prevu: 24 },
    { scene: 'planning', etiquette: 'Planning tenu à la main', sousTitre: ['Un fauteuil, *un enfant*', 'créneaux sans double réservation, prochaine cure déjà planifiée'], prevu: 26 },
    { scene: 'famille', etiquette: 'Aucun document pour la famille', sousTitre: ['La famille repart *avec son carnet*', 'prochaine cure, examens, quoi surveiller : en français et en arabe'], prevu: 24 }
  ],

  compteur: 'Problèmes résolus : ',       /* suivi de « N / total » */
  chrono: {
    mention: 'temps réel',
    fin: 'La perfusion peut commencer',
    arretApres: 'temps'                   /* scène dont la réponse arrête le chronomètre */
  },
  /* sous-titre du problème « temps perdu », écrit d'après la valeur mesurée (secondes) */
  sousTitreTemps: s => [s < 120 ? 'Prêt en moins de *deux minutes*' : `Prêt en *${enClair(s)}*`, 'temps réel du film, sans accélération'],

  saisie: { poids: '28', lot: 'RMS26L047', ta: '105/65', fc: '92', temp: '37,4', spo2: '98' },

  ouverture: { l1: 'La même matinée.', l2: 'Avec HDJ.', date: 'Mardi, 8 h 30', prevu: 8 },
  fin: {
    titreListe: "Avec HDJ, à l'hôpital de jour :",
    /* pastille verte sous la liste, en miroir de la pastille orange de la vidéo d'ouverture (morceaux séparés par « · ») */
    pastille: ['Temps gagné', "Risque d'erreur réduit", 'Évolution du patient suivie'],
    papier: 'Sur papier', papierValeur: "1 heure d'attente",
    hdj: 'Avec HDJ', hdjSous: 'temps réel du film, du tableau de bord à la perfusion',
    phrase: ['Tout au même endroit.', 'En un clic.', "Pour toute l'équipe."],
    prevu: 23
  },

  /* couleurs (vidéo d'ouverture, CHARTE.md) ; vert : bascule « problème résolu » */
  couleurs: { orange: '#fd9737', rouge: '#df3632', rougeBord: '#dc3732', rougeFond: '#1e0b09', rougeChiffre: '#e33839', vert: '#2fb37a', vertFond: '#0a1d14', pilule: '#030a0c' }
};
const HORLOGE = CONFIG.horloge, CODE = CONFIG.code;
const PROBLEMES = CONFIG.problemes.map((r, i) => Object.assign({ n: i + 1 }, r));
const NB = PROBLEMES.length;
const C = CONFIG.couleurs;

/* zone utile de l'application : sous l'étiquette (y 114), au-dessus du sous-titre (y 870) */
const ZONE = { haut: 132, bas: 852 };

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
function etiquetteSVG(txt, y, v, o = {}) {
  const w = largeur(txt, 32.2), bw = 14 + 40 + 13 + w + 40;
  const bord = melange(C.rougeBord, C.vert, v), fond = melange(C.rougeFond, C.vertFond, v);
  const cx = 74, cy = y + 32;
  const signe = v < 0.5 ? CROIX(cx, cy, 20, melange(C.rouge, C.vert, v * 2)).replace(/stroke="#fff"/, `stroke="#fff" opacity="${(1 - v * 2).toFixed(3)}"`) : COCHE(cx, cy, 20, C.vert, (v - 0.5) * 2);
  const s = o.s || 1, ox = 41.5 + (bw - 3) / 2;
  return `<g transform="translate(${r1(o.dx || 0)} 0) translate(${r1(ox)} ${cy}) scale(${s.toFixed(4)}) translate(${r1(-ox)} ${-cy})" opacity="${(o.op == null ? 1 : o.op).toFixed(3)}">
    <rect x="41.5" y="${y + 1.5}" width="${r1(bw - 3)}" height="61" rx="30.5" fill="${fond}" fill-opacity="0.93" stroke="${bord}" stroke-width="3"/>
    ${signe}
    <text x="107" y="${y + 42.5}" font-size="32.2" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
}
function compteurSVG(n, s) {
  const base = CONFIG.compteur, val = `${n} / ${NB}`;
  const w = largeur(base + val, 29), bw = w + 46, x0 = 1880 - bw;
  return `<g transform="translate(${r1(x0 + bw / 2)} 82) scale(${s.toFixed(4)}) translate(${r1(-x0 - bw / 2)} -82)">
    <rect x="${r1(x0)}" y="50" width="${r1(bw)}" height="64" rx="32" fill="${C.pilule}" fill-opacity="0.82"/>
    <text x="${r1(x0 + 21)}" y="92.5" font-size="29" font-weight="700" fill="#fff" style="white-space:pre">${esc(base)}<tspan fill="${C.vert}">${n}</tspan> / ${NB}</text></g>`;
}
/* pastille d'heure de la vidéo d'ouverture (x 1709 → 1880, y 160 → 215), ici chronomètre « temps réel » */
function chronoSVG(txt, fige) {
  const wm = largeur(CONFIG.chrono.mention, 21), wt = largeur('0:00', 32), bw = 55 + wt + 14 + wm + 22, x0 = 1880 - bw;
  return `<g><rect x="${r1(x0)}" y="160" width="${r1(bw)}" height="55" rx="27.5" fill="${C.pilule}" fill-opacity="0.82"/>
    <circle cx="${r1(x0 + 29)}" cy="187.5" r="12.5" fill="none" stroke="#fff" stroke-width="3"/><path d="M${r1(x0 + 29)} 180 L${r1(x0 + 29)} 188 L${r1(x0 + 35)} 192" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="${r1(x0 + 55)}" y="199" font-size="32" font-weight="700" fill="${fige ? C.vert : '#fff'}" style="font-variant-numeric:tabular-nums">${esc(txt)}</text>
    <text x="${r1(x0 + 55 + wt + 14)}" y="196" font-size="21" font-weight="700" fill="#aab4b6">${esc(CONFIG.chrono.mention)}</text></g>`;
}
function messageSVG(txt, op, dy) {
  const w = largeur(txt, 26), bw = w + 40 + 36, x0 = 1880 - bw, y = 230 + dy;
  return `<g opacity="${op.toFixed(3)}"><rect x="${r1(x0)}" y="${r1(y)}" width="${r1(bw)}" height="52" rx="26" fill="${C.vertFond}" fill-opacity="0.93" stroke="${C.vert}" stroke-width="3"/>
    ${COCHE(x0 + 30, y + 26, 14, C.vert, 1)}<text x="${r1(x0 + 54)}" y="${r1(y + 35)}" font-size="26" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
}
/* sous-titre : bandeau noir 87 % centré en bas, Inter Bold 46,3 px, mots-clés orange ; ligne 2 plus petite dessous */
function sousTitreSVG(l1, l2, op, s) {
  const m = morceaux(l1), w1 = largeur(sansEtoiles(l1), 46.3), w2 = l2 ? largeur(l2, 30) : 0;
  const bw = Math.max(w1, w2) + 74, x0 = 960 - bw / 2, h = l2 ? 139 : 93, y0 = 1009 - h;
  const ts = m.map(x => `<tspan fill="${x.o ? C.orange : '#fff'}">${esc(x.t)}</tspan>`).join('');
  return `<g opacity="${op.toFixed(3)}" transform="translate(960 ${r1(y0 + h / 2)}) scale(${s.toFixed(4)}) translate(-960 ${r1(-(y0 + h / 2))})">
    <rect x="${r1(x0)}" y="${y0}" width="${r1(bw)}" height="${h}" rx="22" fill="#010304" fill-opacity="0.87"/>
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

/* ---------------------------------------------------------------- calque dans la page */
function installerCalqueSVG() {
  const S = window.__studio; if (!S || S.vmInstalle) return; S.vmInstalle = true;
  const injecter = () => {
    const r = document.getElementById('vs-racine'); if (!r) return null;
    let d = document.getElementById('vm');
    if (!d || d.parentNode !== r) { if (d) d.remove(); d = document.createElement('div'); d.id = 'vm'; d.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:9'; d.innerHTML = '<svg id="vm-svg" xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;font-family:Inter,sans-serif;font-kerning:normal"></svg>'; r.appendChild(d); d.dataset.v = ''; }
    return d;
  };
  const a = S.appliquer;
  S.appliquer = e => { const p = a(e); try { if (e && e.vm != null) { const d = injecter(); if (d && d.dataset.v !== e.vm) { d.firstChild.innerHTML = e.vm; d.dataset.v = e.vm; } } } catch (x) { /* calque facultatif */ } return p; };
}

/* ---------------------------------------------------------------- état du calque (Node), une image = un pas */
async function installer(st) {
  st.vm = { etq: null, cpt: { n: 0, f0: null, fPop: -1e9, cache: null }, chrono: { f0: null, fFin: null, fCache: null }, msg: null, st: null, halo: null, carte: null, noir: [], resolus: {}, bascules: {} };
  const etat0 = st.etat.bind(st);
  st.etat = () => { const e = etat0(); e.vm = svgImage(st); return e; };
  await st.contexte.addInitScript(installerCalqueSVG);
  await st.page.evaluate(installerCalqueSVG);
  /* messages de l'application (toasts) masqués : leur durée à l'image dépendrait de la vitesse de rendu (minuteries en temps réel) */
  await st.page.addStyleTag({ content: '#toast-root{display:none !important}' });
  /* largeurs nécessaires au dessin */
  const L = [];
  PROBLEMES.forEach(r => { L.push([r.etiquette, 32.2]); if (r.sousTitre) { L.push([sansEtoiles(r.sousTitre[0]), 46.3]); L.push([r.sousTitre[1], 30]); } });
  for (let n = 0; n <= NB; n++) L.push([CONFIG.compteur + `${n} / ${NB}`, 29]);
  L.push([CONFIG.chrono.mention, 21], ['0:00', 32], [CONFIG.chrono.fin, 26]);
  await mesurer(st, L);
  await st.appliquer(false);
}

function svgImage(st) {
  NUM = 0;
  const V = st.vm, f = st.f, ips = st.ips, t = f / ips, k = (a, d) => borne((f - a) / Math.max(1, d * ips));
  let s = '';
  /* carton plein écran (sous les pilules) */
  if (V.carte && f >= V.carte.f0) s += V.carte.dessin((f - V.carte.f0) / ips, st);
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
  /* compteur */
  const K = V.cpt;
  if (K.f0 != null && f >= K.f0 && !(K.cache != null && f >= K.cache)) {
    const sc = f >= K.fPop ? 1 + 0.13 * (1 - easeOut(k(K.fPop, 0.5))) : 1;
    s += `<g opacity="${easeOut(k(K.f0, 0.3)).toFixed(3)}">${compteurSVG(K.n, sc)}</g>`;
  }
  /* chronomètre */
  const Ch = V.chrono;
  if (Ch.f0 != null && f >= Ch.f0 && !(Ch.fCache != null && f >= Ch.fCache)) {
    const fin = Ch.fFin != null ? Math.min(f, Ch.fFin) : f;
    s += `<g opacity="${easeOut(k(Ch.f0, 0.3)).toFixed(3)}">${chronoSVG(mmss((fin - Ch.f0) / ips), Ch.fFin != null && f >= Ch.fFin)}</g>`;
  }
  if (V.msg && f >= V.msg.f0) { const ke = easeOut(k(V.msg.f0, 0.4)); let o = ke; if (V.msg.f1 != null && f >= V.msg.f1) o *= 1 - lisse(k(V.msg.f1, 0.4)); if (o > 0.001) s += messageSVG(V.msg.txt, o, -8 * (1 - ke)); }
  /* sous-titre */
  const S = V.st;
  if (S && f >= S.f0) { const p = borne((f - S.f0) / (0.25 * ips)); let o = p; if (S.f1 != null && f >= S.f1) o *= 1 - borne((f - S.f1) / (0.27 * ips)); if (o > 0.001) s += sousTitreSVG(S.l1, S.l2, o, 0.965 + 0.035 * easeOut(p)); }
  /* fondu au noir (par-dessus tout) */
  let noir = 0; V.noir.forEach(n => { if (f >= n.f0 && f <= n.f1) noir = Math.max(noir, n.fn((f - n.f0) / Math.max(1, n.f1 - n.f0))); });
  if (noir > 0.001) s += `<rect width="${W}" height="${H}" fill="#000" opacity="${borne(noir).toFixed(4)}"/>`;
  return s;
}

/* ---------------------------------------------------------------- outils de mise en scène */
/* sous-titre (au moins 3 s à l'écran ; jamais deux à la fois) */
async function tenir(st, min = 3.05) { const S = st.vm.st; if (!S || S.f1 != null) return; const vu = (st.f - S.f0) / st.ips; if (vu < min) await st.attendre(min - vu); }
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
async function unionBoites(st, cibles) {
  const B = []; for (const c of cibles) B.push(await st.boite(c));
  const x = Math.min(...B.map(b => b.x)), y = Math.min(...B.map(b => b.y)), x2 = Math.max(...B.map(b => b.x + b.width)), y2 = Math.max(...B.map(b => b.y + b.height));
  return { x, y, width: x2 - x, height: y2 - y };
}
/* halo orange autour d'une boîte d'écran (ou d'un élément), `duree` s ; la caméra ne bouge pas pendant ce temps */
async function halo(st, cible, duree = 1.6, o = {}) {
  const b0 = cible && typeof cible === 'object' && 'width' in cible ? cible : await boiteDe(st, cible, o);
  const p = o.marge != null ? o.marge : 10;
  const b = { x: borne(b0.x - p, 8, W - 20), y: borne(b0.y - p, 8, H - 20) }; b.width = Math.min(W - 8, b0.x + b0.width + p) - b.x; b.height = Math.min(H - 8, b0.y + b0.height + p) - b.y;
  st.vm.halo = { b, f0: st.f, f1: null };
  await st.attendre(Math.max(0.3, duree - 0.3));
  st.vm.halo.f1 = st.f; await st.attendre(0.3);
  st.vm.halo = null;
}
/* halo qui reste pendant la bascule au vert : renvoie la fonction qui l'éteint */
function haloDebut(st, b0, marge = 10) {
  const b = { x: borne(b0.x - marge, 8, W - 20), y: borne(b0.y - marge, 8, H - 20) }; b.width = Math.min(W - 8, b0.x + b0.width + marge) - b.x; b.height = Math.min(H - 8, b0.y + b0.height + marge) - b.y;
  st.vm.halo = { b, f0: st.f, f1: null };
  return async () => { if (!st.vm.halo) return; st.vm.halo.f1 = st.f; await st.attendre(0.3); st.vm.halo = null; };
}
/* zoom sur une boîte du contenu (coordonnées à 1×), centrée dans la zone utile ; o.ancre = { x, ecran } : le point x du contenu est placé à l'abscisse `ecran` ;
   o.haut : ordonnée du contenu placée en haut de l'image (au lieu du centrage vertical) */
async function zoomBoite(st, b, echelle, duree = 1.0, o = {}) {
  const yZ = (ZONE.haut + ZONE.bas) / 2 + (o.dy || 0), uc = { x: b.x + b.width / 2 + (o.dx || 0), y: b.y + b.height / 2 };
  const cy = o.haut != null ? o.haut + H / (2 * echelle) : uc.y + H / (2 * echelle) - yZ / echelle;
  const cx = o.ancre ? o.ancre.x - o.ancre.ecran / echelle + W / (2 * echelle) : uc.x;
  await st.zoom({ x: cx, y: cy }, echelle, duree);
}
/* caméra sur un cadre du contenu k = { s, rx, ry } (coin haut gauche à l'échelle s) ; duree 0 : posé d'un coup (en coulisse, derrière un noir) */
async function cadreCoin(st, k, duree) {
  const z = st.journal.zooms[st.journal.zooms.length - 1], t0 = +st.t.toFixed(3); if (z && z.fin == null) z.fin = t0;
  if (duree) await st.camera(k.s, k.rx + W / (2 * k.s), k.ry + H / (2 * k.s), duree);
  else st.cam = { s: k.s, cx: k.rx + W / (2 * k.s), cy: k.ry + H / (2 * k.s) };
  st.journal.zooms.push({ cible: `cadre ${Math.round(k.rx)},${Math.round(k.ry)}`, echelle: +k.s.toFixed(2), debut: t0, atteint: +st.t.toFixed(3), fin: null });
}
/* passage à durée imposée : l'action est complétée par une attente jusqu'à `duree` s.
   Les durées sont celles de la première version du film : bascules et chronomètre restent aux mêmes instants
   (les déplacements du curseur durent selon la distance à l'écran, qui change avec le cadre) */
async function dans(st, duree, action) {
  const f0 = st.f, N = st.n(duree);
  await action();
  const reste = N - (st.f - f0);
  if (reste < 0) throw new Error(`passage trop long : ${st.f - f0} images pour ${N} prévues (${duree} s)`);
  await st.images(reste);
}
const cadre = (st, cible, echelle, o = {}) => cadrer(st, cible, echelle, Object.assign({ haut: ZONE.haut, bas: ZONE.bas }, o));
/* curseur posé juste sous un élément (jamais sur le texte commenté) */
async function curseurSous(st, cible, duree = 0.6, o = {}) {
  const b = cible && typeof cible === 'object' && 'width' in cible ? cible : await st.boite(cible);
  await st.deplacer(b.x + Math.min(b.width * (o.fx != null ? o.fx : 0.45), 360), b.y + b.height + (o.dy != null ? o.dy : 20), duree);
}
async function nettoyer(st) { await st.coulisse(p => p.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open')); })); }
const rampePermise = st => st.vm.chrono.f0 == null || st.vm.chrono.fFin != null;

/* fondus au noir de la vidéo d'ouverture : 0,367 s d'assombrissement, une image noire, 0,4 s d'éclaircissement */
/* chaque fondu est noté (st.vm.fondus, en images) : controle.js les reconnaît comme noirs voulus */
const noterFondu = (st, f0, f1) => { const F = st.vm.fondus = st.vm.fondus || []; const d = F[F.length - 1]; if (d && f0 <= d[1] + 1) d[1] = Math.max(d[1], f1); else F.push([f0, f1]); };
async function versNoir(st, d = 0.367) { const N = Math.max(1, st.n(d)), f0 = st.f; st.vm.noir.push({ f0, f1: f0 + N, fn: x => x }); await st.images(N); st.vm.noir.push({ f0: st.f, f1: 1e12, fn: () => 1 }); await st.images(1); noterFondu(st, f0, st.f); }
async function depuisNoir(st, d = 0.4) { const N = Math.max(1, st.n(d)), f0 = st.f; st.vm.noir = [{ f0, f1: f0 + N, fn: x => 1 - x }]; await st.images(N); st.vm.noir = []; noterFondu(st, f0, st.f); }

/* bascule au vert de l'étiquette en cours + saut du compteur ; arrêt du chronomètre si c'est la scène prévue */
async function resoudre(st, r, apres = 0.6) {
  const V = st.vm;
  V.etq.fVert = st.f; V.cpt.n = Object.keys(V.resolus).length + 1; V.cpt.fPop = st.f; V.resolus[r.n] = true; V.bascules[r.n] = st.f;
  if (r.scene === CONFIG.chrono.arretApres && V.chrono.f0 != null && V.chrono.fFin == null) {
    V.chrono.fFin = st.f;
    V.msg = { txt: CONFIG.chrono.fin, f0: st.f + st.n(0.3), f1: null };
  }
  await st.attendre(apres);
}

/* carton d'un problème : fond chaud, étiquette rouge centrée (agrandie), fondus au noir ; `pendant` s'exécute dans le noir.
   Puis l'application revient ; l'étiquette entre en haut à gauche (même glissement), le sous-titre 0,43 s après le noir. */
async function carton(st, r, pendant, o = {}) {
  await effacerSousTitre(st);
  if (st.vm.etq && st.vm.etq.f1 == null) st.vm.etq.f1 = st.f;
  await versNoir(st);
  st.cacherCurseur();
  st.vm.halo = null; st.vm.msg = st.vm.msg && st.vm.msg.f1 == null ? Object.assign(st.vm.msg, { f1: st.f }) : st.vm.msg;
  const ech = 1.5, txt = r.etiquette, w = largeur(txt, 32.2), bw = 14 + 40 + 13 + w + 40;
  st.vm.carte = { f0: st.f, dessin: (t) => {
    const g = glisse(t, 0.3, 26 * ech);
    const cx = 41.5 + (bw - 3) / 2;
    return fondChaud() + `<g transform="translate(${r1(960 - cx * ech + g.dx)} ${r1(540 - 82 * ech)}) scale(${ech})">${etiquetteSVG(txt, 50, 0, { op: g.o })}</g>`;
  } };
  await depuisNoir(st);
  await st.attendre(o.duree != null ? o.duree : 1.5);
  await versNoir(st);
  st.vm.carte = null;
  await st.coulisse(async (p, s) => { s.cam = { s: 1, cx: W / 2, cy: H / 2 }; if (pendant) await pendant(p, s); await p.evaluate(() => { const a = document.activeElement; if (a && a !== document.body && !a.closest('#modal-root')) a.blur(); document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open')); }); await s.stable(); });
  if (st.vm.chrono.f0 == null && o.demarrer) st.vm.chrono.f0 = st.f;   /* le chronomètre part avec le tableau de bord */
  st.montrerCurseur();
  const f0 = st.f;
  st.vm.etq = { txt, f0: f0 + st.n(0.43), fVert: null, f1: null };
  await depuisNoir(st);
  const ligne = r.sousTitre || [];
  if (ligne.length) { await st.attendre(Math.max(0, 0.43 - 0.4)); await sousTitre(st, ligne[0], ligne[1]); }
}

/* ---------------------------------------------------------------- préparation, ouverture */
async function preparer(st) {
  await installer(st);
  await st.coulisse(async p => {
    await p.waitForSelector('#login-code, .shell');
    await p.fill('#login-code', CODE); await p.click('form[data-form="loginCode"] button[type=submit]'); await p.waitForSelector('.shell');
    await st.allerA('dashboard');
  });
  st.adam = await st.evaluer(() => { const p = window.RYZE.S.patients.find(x => x.nom === 'BOUKILI' && x.prenom === 'Adam'); return p ? p.id : null; });
  if (!st.adam) throw new Error('Adam BOUKILI absent de la base');
}

async function ouverture(st) {
  st.cacherCurseur();
  const O = CONFIG.ouverture;
  await mesurer(st, [[O.l1, 80], [O.l2, 80]]);
  st.vm.noir = [{ f0: 0, f1: st.n(0.4), fn: x => 1 - x }]; noterFondu(st, 0, st.n(0.4));
  st.vm.carte = { f0: st.f, dessin: (t) => {
    const a1 = borne((t - 0.3) / 0.5), a2 = borne((t - 1.3) / 0.5), a3 = borne((t - 2.2) / 0.6);
    return fondChaud() +
      `<text x="960" y="430" font-size="80" font-weight="700" fill="#fff" text-anchor="middle" opacity="${a1.toFixed(3)}">${esc(O.l1)}</text>` +
      `<text x="960" y="530" font-size="80" font-weight="700" fill="#fff" text-anchor="middle" opacity="${a2.toFixed(3)}">${esc(O.l2)}</text>` +
      `<rect x="${r1(960 - 180 * a3)}" y="583" width="${r1(360 * a3)}" height="3" fill="#f69c3c"/>` +
      `<text x="960" y="663" font-size="46" font-weight="500" fill="${C.orange}" text-anchor="middle" opacity="${a3.toFixed(3)}">${esc(O.date)}</text>`;
  } };
  st.vm.cpt = { n: 0, f0: st.f + st.n(2.6), fPop: -1e9, cache: null };
  await st.attendre(O.prevu);   /* le carton reste affiché jusqu'au noir du premier problème */
}

/* =====================================================================
   SCÈNES (une par problème) — chacune reçoit r = { n, etiquette, sousTitre, ... }
   ===================================================================== */
const JOURNEE = 'section.card:has(h2:has-text("Ma journée"))';
const ligneAdam = st => marquer(st, 'adam-ligne', () => [...document.querySelectorAll('.jour-row')].find(r => r.querySelector('.type-seance') && /BOUKILI Adam/.test(r.innerText)));
const ligneCtrl = st => marquer(st, 'adam-ctrl', () => [...document.querySelectorAll('.jour-row')].find(r => r.querySelector('.type-ctrl') && /BOUKILI Adam/.test(r.innerText)));

/* 1 · registre → « Ma journée » */
async function sceneJournee(st, r) {
  await carton(st, r, async () => { await st.page.evaluate(() => window.RYZE.closeModal()); await st.allerA('dashboard'); }, { demarrer: true });
  st.cur.x = 1180; st.cur.y = 700;
  await st.attendre(1.6);
  const ligne = await ligneAdam(st), texte = `${ligne} > div >> nth=0`;
  const b = await boiteDe(st, texte, { texte: true });
  await st.deplacer(b.x + 160, b.y + b.height + 30, 0.9);
  /* badges « Aujourd'hui » et boutons hors champ à droite ; en haut, l'étiquette tombe dans le blanc entre les cartes
     de chiffres (hors champ) et le titre « Ma journée », la pastille du chronomètre sur l'en-tête vide de la carte */
  const h2 = await st.boite(`${JOURNEE} h2`);
  await zoomBoite(st, { x: 150, y: b.y - 90, width: b.x + b.width - 150, height: b.height + 90 }, 1.6, 1.2, { ancre: { x: 1290, ecran: W }, haut: h2.y - 78 });
  await curseurSous(st, texte, 0.6, { fx: 0.5, dy: 26 });
  await st.attendre(0.6);
  const fin = haloDebut(st, await boiteDe(st, texte, { texte: true }), 14);
  await st.attendre(1.2);
  await resoudre(st, r, 1.6);
  await fin();
  await st.attendre(0.4);
}

/* 2 · archives → un clic sur le nom : la liste des cures */
async function sceneArchives(st, r) {
  await carton(st, r, null);
  /* durée fixe : le trajet du curseur dépend du cadre de fin du problème 1 */
  await dans(st, 2.25, async () => {
    await st.attendre(0.5);
    await st.naviguer('[data-vs="adam-ligne"] button:has-text("BOUKILI Adam")', { attente: 1.0 });
  });
  st.cur.x = Math.min(st.cur.x, 1200);
  /* deux cures voisines (S2, S6) : au-dessus d'elles, rien que des lignes de texte ; la barre de boutons et les « ⋯ » restent hors champ */
  const r0 = 'tbody tr:has-text("28/04/2026 08:30")', r1_ = 'tbody tr:has-text("26/05/2026 08:30")';
  await st.defiler(r0, { duree: 0.8, rampe: false, position: 0.45 });
  const cellules = [`${r0} >> td >> nth=0`, `${r0} >> td >> nth=3`, `${r1_} >> td >> nth=0`, `${r1_} >> td >> nth=3`];
  await zoomBoite(st, await unionBoites(st, cellules), 1.5, 1.1);
  const u2 = await unionBoites(st, cellules);
  await curseurSous(st, u2, 0.6, { fx: 0.5, dy: 24 });
  const fin = haloDebut(st, u2, 6);
  await st.attendre(1.2);
  await resoudre(st, r, 1.0);
  await fin();
  await st.dezoom(0.7);
  /* défilement court et lent (vitesse réelle) jusqu'à la cure n° 5 */
  await st.defiler('tbody tr:has-text("15/09/2026 08:30")', { duree: 3.0, rampe: false, position: 0.4 });
  await st.attendre(1.0);
}

/* 3 · informations critiques → pastille de l'en-tête, puis encadré de la fenêtre de séance */
/* cadre de la fenêtre de séance (problèmes 3, 4, 6, 7), mesuré une fois en coulisse depuis le dossier d'Adam : à 1,55×,
   le titre de la fenêtre est hors de l'image, le texte du bandeau passe au-dessus de l'étiquette et du compteur,
   l'encadré de réaction dessous, et le bord droit de l'encadré reste à gauche de la pastille du chronomètre */
async function mesurerCadreFenetre(st) {
  const cam = st.cam;
  await st.coulisse(async p => { st.cam = { s: 1, cx: W / 2, cy: H / 2 }; await st.appliquer(false); await p.click('.page-actions [data-action="cureEnregistrer"]'); await st.stable(); });
  const s = 1.55, bandeau = await boiteDe(st, `${MODAL} .callout`, { texte: true }), reac = await boiteDe(st, `${MODAL} .reac-encadre`, { texte: true }), enc = await st.boite(`${MODAL} .reac-encadre`);
  const ryMin = bandeau.y + bandeau.height - 49 / s, ryMax = reac.y - 118 / s;
  if (ryMin > ryMax) console.log(`  attention : cadre de la fenêtre de séance serré (${ryMin.toFixed(1)} > ${ryMax.toFixed(1)})`);
  st.cadreFenetre = { s, rx: enc.x + enc.width - 1590 / s, ry: (ryMin + ryMax) / 2 };
  /* cadre du bouton Enregistrer (problème 7), à 1,7× : bouton visible, titre hors de l'image ; l'étiquette et le compteur
     tombent entre la ligne de calcul de la dose et les champs « N° de lot »… (seuls les intitulés de gauche passent dessous) */
  const calc = await st.boite(`${MODAL} #calc-dose`), lot = await boiteDe(st, `${MODAL} .field:has(> input[name="lot"]) > label`, { texte: true });
  st.cadreEnregistrer = { s: 1.7, rx: lot.x - 31, ry: calc.y + calc.height - 36 };
  await st.coulisse(async p => { await p.evaluate(() => window.RYZE.closeModal()); await st.stable(); st.cam = cam; await st.appliquer(false); });
}

async function sceneCritiques(st, r) {
  await carton(st, r, async p => { await p.evaluate(() => { (document.scrollingElement || document.documentElement).scrollTop = 0; }); });
  st.cur.x = 1100; st.cur.y = 450;
  await st.attendre(0.8);
  const pas = 'section.card .reac-ant';
  const bp = await st.boite(pas);
  await zoomBoite(st, { x: bp.x, y: bp.y - 60, width: bp.width, height: bp.height + 120 }, 1.45, 1.1, { ancre: { x: 1572, ecran: 1800 } });
  await curseurSous(st, pas, 0.6, { fx: 0.4, dy: 18 });
  await halo(st, pas, 2.2, { marge: 8 });
  if (!st.cadreFenetre) await mesurerCadreFenetre(st);
  /* la fenêtre de séance s'ouvre déjà cadrée : son titre reste hors de l'image */
  let fin;
  await dans(st, 5.4, async () => {
    await cadreCoin(st, st.cadreFenetre, 0.7);
    await st.cliquer('.page-actions [data-action="cureEnregistrer"]', { apres: 0 });
    await nettoyer(st);   /* focus retiré du champ date : pas d'éclair de sélection */
    await st.attendre(0.8);
    await curseurSous(st, `${MODAL} .reac-encadre`, 0.6, { fx: 0.5, dy: 24 });
    fin = haloDebut(st, await st.boite(`${MODAL} .reac-encadre`), 8);
    await st.attendre(1.6);
  });
  await resoudre(st, r, 2.0);
  await fin();
  await st.attendre(0.6);   /* le cadre reste : le titre ne revient pas sous l'étiquette */
}

/* 4 · dose → poids du jour, 140 mg, écart signalé */
async function sceneDose(st, r) {
  await carton(st, r, async (p, s) => { if (!(await p.evaluate(() => !!document.querySelector('#modal-root form [name="poids"]')))) { await versDossier(st, p); await p.click('.page-actions [data-action="cureEnregistrer"]'); await s.stable(); } await cadreCoin(st, st.cadreFenetre, 0); });
  await nettoyer(st);
  let fin;
  await dans(st, 6.283, async () => {
    await st.attendre(1.2);
    await st.taper(`${MODAL} input[name="poids"]`, CONFIG.saisie.poids, { effacer: true, rampe: false, caracteresParSeconde: 4, apres: 1.0 });
    await curseurSous(st, `${MODAL} #calc-dose`, 0.6, { fx: 0.3, dy: 22 });
    fin = haloDebut(st, await st.boite(`${MODAL} #calc-dose`), 8);
    await st.attendre(1.4);
  });
  await resoudre(st, r, 2.2);
  await fin();
  await st.attendre(0.6);
}
async function versDossier(st, p, tab = 'plan') { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('patient', { id: st.adam, tab }); await p.evaluate(() => { (document.scrollingElement || document.documentElement).scrollTop = 0; }); }

/* 5 · contrôles et prélèvements → dosage du jour, « À traiter », feuille du jour */
async function scenePrelevements(st, r) {
  await carton(st, r, async p => { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('dashboard'); });
  st.cur.x = 1180; st.cur.y = 700;
  await st.attendre(0.6);
  const ctrl = await ligneCtrl(st), texte = `${ctrl} > div >> nth=0`;
  const bc = await boiteDe(st, texte, { texte: true });
  await zoomBoite(st, { x: 150, y: bc.y - 40, width: 700, height: bc.height + 40 }, 1.5, 1.0, { ancre: { x: 1290, ecran: W } });
  await curseurSous(st, texte, 0.6, { fx: 0.5, dy: 24 });
  await halo(st, texte, 2.0, { texte: true, marge: 12 });
  await st.dezoom(0.6);
  /* les retards remontent seuls */
  const aTraiter = 'section.card:has(h2:has-text("À traiter"))';
  await cadre(st, aTraiter, 1.35, { duree: 1.0, curseur: false, dx: -60 });
  const al = `${aTraiter} .alert-row:has-text("Contrôle en retard")`;
  await curseurSous(st, `${al} >> nth=1`, 0.6, { fx: 0.5, dy: 14 });
  await halo(st, await unionBoites(st, [`${al} >> nth=0`, `${al} >> nth=1`]), 2.0, { marge: 8 });
  await st.dezoom(0.6);
  /* la feuille du jour : à prélever AVANT la perfusion */
  await st.naviguer(`${JOURNEE} button:has-text("Voir le planning")`, { attente: 0.4 });
  await st.naviguer('button:has-text("Imprimer la feuille")', { attente: 0.6 });
  const cell = await marquer(st, 'adam-al', () => { const tr = [...document.querySelectorAll('tr')].find(t => /BOUKILI Adam/.test(t.innerText) && t.querySelector('.fp-al')); return tr && tr.querySelector('.fp-al'); });
  /* le tableau sur toute sa largeur, centré ; l'étiquette dans la marge blanche du haut de la feuille, au-dessus de l'en-tête */
  const table = await st.boite(await marquer(st, 'feuille-table', sel => document.querySelector(sel).closest('table'), cell));
  const ech = Math.min(1.8, (W - 120) / table.width);
  await zoomBoite(st, table, ech, 1.1, { haut: table.y - 219 });
  await st.deplacer((await st.boite(cell)).x + (await st.boite(cell)).width + 40, (await st.boite(cell)).y + 40, 0.6);
  const fin = haloDebut(st, await st.boite(`${cell} .fp-avant`), 8);
  await st.attendre(1.4);
  await resoudre(st, r, 2.0);
  await fin();
  await st.dezoom(0.6);
}

/* 6 · temps perdu → la fenêtre de séance est prête : la perfusion peut commencer, le chronomètre s'arrête */
async function sceneTemps(st, r) {
  /* le dossier apparaît déjà au cadre de la fenêtre de séance : le titre de la fenêtre reste hors de l'image */
  await carton(st, r, async p => { await versDossier(st, p); await cadreCoin(st, st.cadreFenetre, 0); });
  st.cur.x = 1100; st.cur.y = 450;
  await dans(st, 2.183, async () => {
    await st.attendre(0.3);
    await st.cliquer('.page-actions [data-action="cureEnregistrer"]', { apres: 0 });
    await nettoyer(st);   /* focus retiré du champ date : pas d'éclair de sélection */
  });
  await resoudre(st, r, 0.4);
  /* sous-titre écrit d'après la valeur mesurée */
  const s = (st.vm.chrono.fFin - st.vm.chrono.f0) / st.ips;
  const [l1, l2] = CONFIG.sousTitreTemps(s);
  await sousTitre(st, l1, l2);
  await st.attendre(3.4);
}

/* 7 · données de surveillance → constantes saisies, séance enregistrée, détail signé */
async function sceneConstantes(st, r) {
  await carton(st, r, async (p, s) => { if (!(await p.evaluate(() => !!document.querySelector('#modal-root form [name="poids"]')))) { await versDossier(st, p); await p.click('.page-actions [data-action="cureEnregistrer"]'); await s.stable(); } await cadreCoin(st, st.cadreFenetre, 0); });
  await nettoyer(st);
  const S = CONFIG.saisie;
  await dans(st, 12.7, async () => {
    await st.attendre(0.2);
    const vite = { rampe: rampePermise(st), caracteresParSeconde: 9, vitesseMax: 2.5, apres: 0.1 };
    await st.taper(`${MODAL} input[name="poids"]`, S.poids, { effacer: true, rampe: false, caracteresParSeconde: 5, apres: 0.2 });
    await st.taper(`${MODAL} input[name="lot"]`, S.lot, vite);
    await st.taper(`${MODAL} input[name="ta"]`, S.ta, vite);
    await st.taper(`${MODAL} input[name="fc"]`, S.fc, vite);
    await st.taper(`${MODAL} input[name="temp"]`, S.temp, vite);
    await st.taper(`${MODAL} input[name="spo2"]`, S.spo2, vite);
    await st.vers(`${MODAL} select[name="tolerance"]`, 0.5);
    const champs = await unionBoites(st, [`${MODAL} input[name="ta"]`, `${MODAL} input[name="fc"]`, `${MODAL} select[name="tolerance"]`]);
    await halo(st, { x: champs.x, y: champs.y - 32, width: champs.width, height: champs.height + 32 }, 1.4, { marge: 10 });
    /* cadre descendu jusqu'au bouton Enregistrer : le titre de la fenêtre reste hors de l'image */
    await cadreCoin(st, st.cadreEnregistrer, 0.45);
    await st.cliquer(`${MODAL} button[type=submit]`, { apres: 0.3 });
    await st.stable();
    await st.dezoom(0.4);   /* fenêtre fermée : retour à 1× */
  });
  const ligne = 'tbody tr:has-text("10/11/2026 08:30")';
  await st.defiler(ligne, { duree: 1.4, position: 0.4 });
  await st.attendre(0.2);
  await st.cliquer(`${ligne} details.menu summary`, { apres: 0.2 });
  await st.cliquer(`${ligne} [data-action="cureDetail"]`, { apres: 0.1 });
  await nettoyer(st);
  await st.attendre(0.4);
  const lignes = await unionBoites(st, [`${MODAL} .modal-head`, `${MODAL} dd:has-text("Dr Y. MOUSSADDEK")`]);
  await zoomBoite(st, lignes, 1.35, 1.0);
  const ta = `${MODAL} dd:has-text("TA ${S.ta}")`;
  const k0 = await st.boite(ta);
  await st.deplacer(k0.x + 700, k0.y + k0.height / 2, 0.6);
  const k = await unionBoites(st, [`${MODAL} dt:has-text("Constantes")`, ta]);
  const a = await unionBoites(st, [`${MODAL} dt:has-text("Administré par")`, `${MODAL} dd:has-text("Dr Y. MOUSSADDEK")`]);
  const kt = await boiteDe(st, ta, { texte: true });
  const fin = haloDebut(st, { x: k.x, y: k.y, width: Math.max(kt.x + kt.width, a.x + a.width) - k.x, height: a.y + a.height - k.y }, 10);
  await st.attendre(1.4);
  await resoudre(st, r, 2.0);
  await fin();
  await st.dezoom(0.6);
}

/* 8 · partage → le même dossier : courbes (CRP, calprotectine, poids) */
async function scenePartage(st, r) {
  await carton(st, r, async p => { await versDossier(st, p, 'bilans'); });
  st.cur.x = 1100; st.cur.y = 600;
  await st.attendre(0.4);
  await st.cliquer('[data-action="bioCourbes"]', { apres: 0.3 });
  await st.cliquer(`${MODAL} [data-action="courbesPeriode"][data-mois="0"]`, { apres: 0.3 });
  const crp = `${MODAL} .courbe-card:has-text("CRP")`;
  await cadre(st, crp, 1.6, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, crp, 0.6, { fx: 0.5, dy: 18 });
  await halo(st, crp, 2.0, { marge: 4 });
  await st.dezoom(0.6);
  const calpro = `${MODAL} .courbe-card:has-text("Calprotectine")`;
  await st.deplacer(760, 620, 0.5);
  await st.defiler(calpro, { duree: 1.1, position: 0.2 });
  await cadre(st, calpro, 1.6, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, calpro, 0.6, { fx: 0.5, dy: 18 });
  await halo(st, calpro, 2.0, { marge: 4 });
  await st.dezoom(0.6);
  await st.cliquer(`${MODAL} .modal-head [data-action="closeModal"]`, { apres: 0.2 });
  await st.cliquer('[data-action="cliniqueCourbes"]', { apres: 0.3 });
  const poids = `${MODAL} .courbe-card:has-text("Poids") >> nth=0`;
  await cadre(st, poids, 1.6, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, poids, 0.6, { fx: 0.5, dy: 18 });
  const fin = haloDebut(st, await st.boite(poids), 4);
  await st.attendre(1.2);
  await resoudre(st, r, 1.8);
  await fin();
  await st.dezoom(0.6);
}

/* 9 · planning → la semaine des fauteuils ; un créneau plein est refusé, le suivant est proposé ; prochaine cure déjà planifiée */
async function scenePlanning(st, r) {
  await carton(st, r, async p => { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('planning'); });
  st.cur.x = 1100; st.cur.y = 600;
  await st.attendre(0.6);
  await cadre(st, '.week', 1.3, { hautEnHaut: true, duree: 1.0, curseur: false });
  await curseurSous(st, '.week', 0.6, { fx: 0.4, dy: -120 });
  await st.attendre(1.4);
  await st.dezoom(0.6);
  /* la prochaine cure d'Adam, déjà planifiée, puis un essai sur un créneau plein (rien n'est enregistré) */
  await st.fonduEnchaine(0.4, async p => { await versDossier(st, p); });
  const prochaine = 'tbody tr:has-text("05/01/2027 08:30")';
  await st.defiler(prochaine, { duree: 1.2, position: 0.4 });
  const u = await unionBoites(st, [`${prochaine} >> td >> nth=0`, `${prochaine} >> td >> nth=2`]);
  await zoomBoite(st, u, 1.5, 0.9);
  await curseurSous(st, await unionBoites(st, [`${prochaine} >> td >> nth=0`, `${prochaine} >> td >> nth=2`]), 0.6, { fx: 0.5, dy: 18 });
  await halo(st, await unionBoites(st, [`${prochaine} >> td >> nth=0`, `${prochaine} >> td >> nth=2`]), 1.8, { marge: 6 });
  await st.dezoom(0.6);
  await st.cliquer(`${prochaine} button:has-text("Reporter")`, { apres: 0.3 });
  await nettoyer(st);
  await st.attendre(0.4);
  /* date d'aujourd'hui et 11:00 : les quatre fauteuils sont occupés */
  /* champs date et heure natifs : clic sur le premier segment (jour, heures), puis frappe */
  for (const [nom, txt] of [['date', '10112026'], ['heure', '1100']]) {
    const b = await st.boite(`${MODAL} input[name="${nom}"]`);
    await st.deplacer(b.x + 22, b.y + b.height / 2, 0.5); await st.clic({ apres: 0.1 });
    await st.taper(null, txt, { rampe: false, caracteresParSeconde: 7, apres: 0.3 });
  }
  await st.coulisse(p => p.evaluate(() => { const m = document.getElementById('modal-root'); ['date', 'heure'].forEach(n => m.querySelector(`[name=${n}]`).dispatchEvent(new Event('change', { bubbles: true }))); }));
  await nettoyer(st);
  await st.attendre(0.4);
  const hint = `${MODAL} #creneau-hint`;
  const zone = await unionBoites(st, [`${MODAL} input[name="date"]`, `${MODAL} input[name="heure"]`, hint]);
  /* titre de la fenêtre juste sous l'étiquette, entièrement lisible ; l'étiquette sur le haut vide de la fenêtre et la bande grise
     du jour, dont la date passe entièrement dessous (cadre décalé de 210 px vers la gauche du contenu) */
  const titre = await boiteDe(st, `${MODAL} .modal-head h2, ${MODAL} .modal-head h3`, { texte: true });
  await zoomBoite(st, { x: zone.x, y: zone.y - 30, width: zone.width, height: zone.height + 30 }, 1.6, 1.0, { haut: titre.y - 126 / 1.6, ancre: { x: zone.x + zone.width / 2, ecran: W / 2 + 210 } });
  await curseurSous(st, hint, 0.6, { fx: 0.3, dy: 26 });
  const fin = haloDebut(st, await boiteDe(st, hint, { texte: true }), 10);
  await st.attendre(1.6);
  await resoudre(st, r, 1.6);
  await fin();
  await st.dezoom(0.6);
  await st.cliquer(`${MODAL} .modal-head [data-action="closeModal"]`, { apres: 0.4 });
}

/* 10 · famille → le carnet bilingue */
async function sceneFamille(st, r) {
  await carton(st, r, async p => { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('carnetPatient', { id: st.adam }); });
  st.cur.x = 1300; st.cur.y = 600;
  await st.attendre(0.4);
  await cadre(st, '.page.p1', 1.5, { duree: 1.0, hautEnHaut: true, curseur: false });
  const titre = await st.page.evaluate(() => { const p = document.querySelector('.page.p1'); const el = [...p.querySelectorAll('*')].find(e => /Mon carnet de suivi/.test(e.innerText || '') && (e.innerText || '').length < 60); const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
  await st.deplacer(titre.x + titre.width + 60, titre.y + titre.height / 2 + 6, 0.6);
  await halo(st, titre, 1.8, { marge: 10 });
  await st.dezoom(0.6);
  await st.defiler('.page.p2 >> nth=0', { duree: 1.1, position: 0.04 });
  const tab = '.page.p2 >> nth=0';
  const bt = await st.boite(`${tab} >> table.lv-tab`);
  await zoomBoite(st, { x: bt.x, y: bt.y, width: bt.width, height: 300 }, 1.6, 1.0, { dy: -20 });
  await st.attendre(1.4);
  await st.dezoom(0.5);
  await st.defiler('.page.conseils-page', { duree: 1.4, position: 0.06 });
  await cadre(st, '.page.conseils-page', 1.4, { duree: 0.9, hautEnHaut: true, curseur: false });
  await st.attendre(1.4);
  await st.dezoom(0.5);
  const carte = '.carte-in:has-text("Je suis sous biothérapie")';
  /* bord droit de la page à x ≈ 1450 : le compteur et le chronomètre tombent sur la marge grise, pas sur les numéros de téléphone */
  const bc = await st.boite(carte), droite = await st.page.locator(carte).first().evaluate(e => e.closest('.page').getBoundingClientRect().right);
  await st.defiler(carte, { duree: 1.0, position: 0.3 });
  const bc2 = await st.boite(carte); void bc;
  await zoomBoite(st, bc2, 1.35, 1.0, { ancre: { x: droite + 10, ecran: 1450 } });
  await curseurSous(st, carte, 0.6, { fx: 0.5, dy: 18 });
  const fin = haloDebut(st, await st.boite(carte), 6);
  await st.attendre(1.2);
  await resoudre(st, r, 2.0);
  await fin();
  await st.dezoom(0.6);
}

/* ---------------------------------------------------------------- final */
async function fin(st) {
  const V = st.vm, F = CONFIG.fin, ips = st.ips;
  await effacerSousTitre(st);
  if (V.etq && V.etq.f1 == null) V.etq.f1 = st.f;
  await st.attendre(0.4);
  const mesure = V.chrono.fFin != null && V.chrono.f0 != null ? (V.chrono.fFin - V.chrono.f0) / ips : 0; /* valeur figée du chronomètre, lue au rendu */
  st.mesure = { secondes: +mesure.toFixed(3), affiche: mmss(mesure), enClair: enClair(mesure) };
  await versNoir(st);
  st.cacherCurseur(); V.halo = null; V.cpt.cache = st.f; V.chrono.fCache = st.f; if (V.msg) V.msg.f1 = st.f - 100;
  /* 1) la liste : les dix étiquettes, vertes, sur deux colonnes (mise en page de la liste de la vidéo d'ouverture) */
  const textes = PROBLEMES.map(r => r.etiquette), moitie = Math.ceil(NB / 2), cols = [textes.slice(0, moitie), textes.slice(moitie)];
  const tailles = []; for (let s = 37; s >= 30; s -= 0.5) tailles.push(s);
  await mesurer(st, [[F.titreListe, 62.5], ['·', 40]].concat(F.pastille.map(x => [x, 40]), ...tailles.map(s => textes.map(x => [x, s]))));
  /* pastille (vidéo d'ouverture : y 850–940, hauteur 90, texte 40 px, 44 px de marge, « · » à 20 px des mots), après les dix lignes */
  const pEsp = 20, pPt = largeur('·', 40), pW = F.pastille.reduce((a, x) => a + largeur(x, 40), 0) + (F.pastille.length - 1) * (2 * pEsp + pPt), pBw = pW + 88;
  const pT0 = 1.0 + (NB - 1) * 0.45 + 0.8;
  let taille = 37; const larg = col => Math.max(...col.map(x => largeur(x, taille)));
  const total = () => 2 * (taille * 1.18 + taille * 0.6) + larg(cols[0]) + larg(cols[1]) + 70;
  while (total() > 1780 && taille > 30) taille -= 0.5;
  const ic = taille * 1.18, gap = taille * 0.6, xs0 = (W - total()) / 2, xs1 = xs0 + ic + gap + larg(cols[0]) + 70;
  V.carte = { f0: st.f, dessin: (t) => {
    let s = fondListe();
    const ot = borne((t - 0.4) / 0.33);
    if (ot > 0) s += `<text x="960" y="149" font-size="62.5" font-weight="700" fill="#fff" text-anchor="middle" opacity="${ot.toFixed(3)}">${esc(F.titreListe)}</text>`;
    let k = 0;
    cols.forEach((col, c) => col.forEach((txt, i) => {
      const t0 = 1.0 + k * 0.45; k++;
      if (t < t0) return;
      const g = glisse(t, t0, 12), x = (c ? xs1 : xs0) + g.dx, y = 262 + i * 100;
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
  await st.attendre(1.0 + NB * 0.45 + 2.2);
  await versNoir(st, 0.57);
  /* 2) sur papier / avec HDJ */
  const valHdj = enClair(mesure);
  await mesurer(st, [[F.papier, 44], [F.hdj, 44], [F.papierValeur, 76], [valHdj, 76], [F.hdjSous, 26]]);
  V.carte = { f0: st.f, dessin: (t) => {
    let s = fondChaud(540, '#2a1d10');
    const a = glisse(t, 0.4, 12), b = glisse(t, 1.3, 12), c = borne((t - 2.0) / 0.4);
    const col = (cx, ok, lib, val, gg, sous) => `<g opacity="${gg.o.toFixed(3)}" transform="translate(${r1(gg.dx)} 0)">${ok ? COCHE(cx, 380, 34, C.vert, 1) : CROIX(cx, 380, 34, C.rouge)}
      <text x="${cx}" y="500" font-size="44" font-weight="700" fill="#fff" text-anchor="middle">${esc(lib)}</text>
      <text x="${cx}" y="610" font-size="76" font-weight="700" fill="${ok ? C.vert : C.rougeChiffre}" text-anchor="middle">${esc(val)}</text>${sous || ''}</g>`;
    s += col(560, false, F.papier, F.papierValeur, a);
    s += col(1360, true, F.hdj, valHdj, b, `<text x="1360" y="672" font-size="26" font-weight="700" fill="#fff" fill-opacity="${(0.7 * c).toFixed(3)}" text-anchor="middle">${esc(F.hdjSous)}</text>`);
    s += `<rect x="959" y="330" width="2" height="360" fill="#fff" opacity="${(0.18 * c).toFixed(3)}"/>`;
    return s;
  } };
  await depuisNoir(st);
  await st.attendre(5.6);
  await versNoir(st);
  /* 3) la phrase, avec le halo chaud de la question finale de la vidéo d'ouverture */
  await mesurer(st, F.phrase.map(x => [x, 72]));
  V.carte = { f0: st.f, dessin: (t) => {
    let s = fondChaud(420, '#4a3018', 1000);
    F.phrase.forEach((l, i) => { const o = borne((t - 0.5 - i * 0.8) / 0.5); s += `<text x="960" y="${450 + i * 100}" font-size="72" font-weight="700" fill="${i === F.phrase.length - 1 ? C.orange : '#fff'}" text-anchor="middle" opacity="${o.toFixed(3)}">${esc(l)}</text>`; });
    return s;
  } };
  await depuisNoir(st);
  await st.attendre(5.4);
  /* fin sur le noir */
  await versNoir(st, 0.6);
  await st.attendre(0.4);
  noterFondu(st, st.f - st.n(0.4), st.f);   /* le film finit sur le noir */
}

/* scènes disponibles pour CONFIG.problemes[].scene */
const SCENES = { journee: sceneJournee, archives: sceneArchives, critiques: sceneCritiques, dose: sceneDose, prelevements: scenePrelevements, temps: sceneTemps, constantes: sceneConstantes, partage: scenePartage, planning: scenePlanning, famille: sceneFamille };
async function jouerProbleme(st, r) { const f = SCENES[r.scene]; if (!f) throw new Error(`Scène inconnue « ${r.scene} » (problème ${r.n}) : ${Object.keys(SCENES).join(', ')}`); await f(st, r); }

module.exports = { CONFIG, PROBLEMES, SCENES, HORLOGE, CODE, preparer, ouverture, jouerProbleme, fin, mmss, enClair };
