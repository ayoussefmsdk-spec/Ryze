/* =====================================================================
   HDJ — video/scenes-matinee.js : film « La même matinée, avec HDJ »
   (docs/VIDEO-REPONSE.md), réponse à la vidéo d'ouverture
   (docs/VIDEO-SITUATION.md § 5). Rendu par video/matinee.js.

   La matinée d'Adam BOUKILI (dossier fictif 2026-00148, base
   demo/matinee.json) rejouée dans l'application réelle, dans l'ordre des
   six repères ① à ⑥ de la vidéo d'ouverture : chaque repère est annoncé
   par un carton de rappel (« Sur papier : … »), puis sa pastille se coche
   au moment où l'application répond.

   Calques propres à ce film (ajoutés aux calques du studio, dans
   #vs-racine, jamais zoomés avec l'application) :
     - colonne des six pastilles à la marge droite ;
     - chronomètre « 8 h 00 · 0:47 · temps réel » en haut à droite : il
       compte le temps DU FILM (numéro d'image / ips), donc la même valeur
       à 24 et à 60 i/s, du tableau de bord à la fin du repère ④ ;
     - halo vert d'eau autour de l'élément qui répond.
   Entre le départ et l'arrêt du chronomètre : aucune rampe de vitesse
   (saisies et défilements à vitesse réelle), cartons compris.

   CONFIGURATION : tout ce qui peut changer (repères, textes, dessin,
   compteur, valeurs saisies, date) est dans l'objet CONFIG ci-dessous.
   ===================================================================== */
'use strict';
const studio = require('./studio');
const { cadrer, marquer } = require('./scenes');
const { esc } = studio;

const W = 1920, H = 1080;
const ZONE = { haut: 74, bas: H - 236 };      /* zone utile : sous la barre du haut, au-dessus du sous-titre */
const MODAL = '#modal-root';

/* =====================================================================
   CONFIGURATION DU FILM — tout ce qui peut changer est ici
   (liste et ordre des repères, textes, dessin des repères, compteur,
   valeurs saisies, date et heure, cartons d'ouverture et de fin).
   Les scènes (plus bas) n'ont pas à être réécrites.
   ===================================================================== */
const CONFIG = {
  /* date et heure de la page (horloge figée) ; code de connexion (Dr Y. MOUSSADDEK) */
  horloge: '2026-11-09T08:00:00',
  code: 'AAA111',

  /* les repères, DANS L'ORDRE du film. `scene` choisit l'écran de l'application qui répond
     (scènes disponibles : journee, dose, archives, reaction, constantes, equipe — voir SCENES) ;
     `rappel` : texte du carton avant le repère ; `sousTitre` : [ligne 1 (gras), ligne 2] ;
     `etiquette` : texte du repère dans la colonne (dessin « etiquette » ; {n} = numéro) ;
     `prevu` : durée visée du segment en secondes (contrôlée par controle.js, ± 10 %). */
  reperes: [
    { scene: 'journee', rappel: 'Sur papier : un registre, page par page.', sousTitre: ['Tout ce qui est prévu, sur un écran', 'séance, dose, fauteuil, prélèvements du jour'], prevu: 22 },
    { scene: 'dose', rappel: 'Sur papier : un calcul à la main.', sousTitre: ['La dose se calcule au poids du jour', '140 mg au lieu de 125 mg : l’écart est signalé'], prevu: 25 },
    { scene: 'archives', rappel: 'Sur papier : les archives.', sousTitre: ['Toutes les cures précédentes, en un clic', 'dates, doses, poids, tolérance'], prevu: 20 },
    { scene: 'reaction', rappel: 'Sur papier : une ligne enfouie.', sousTitre: ['L’information critique ne peut plus être manquée', 'réaction de la cure précédente, prémédication : visibles partout'], prevu: 25 },
    { scene: 'constantes', rappel: 'Sur papier : une feuille volante.', sousTitre: ['Les constantes sont enregistrées', 'dans la séance, au nom de la personne qui les a prises'], prevu: 25 },
    { scene: 'equipe', rappel: 'Sur papier : personne ne retrouve rien.', sousTitre: ['Toute l’équipe voit le même dossier', 'évolution, prochaine séance, carnet remis à la famille'], prevu: 35 }
  ],

  /* dessin des repères. forme 'pastille' : rond numéroté gris → vert d'eau (en cours) → coche blanche ;
     forme 'etiquette' : étiquette `texteAttente` (couleur attente) → `texteFait` (couleur fait).
     colonne : position de la colonne à la marge droite (px) */
  marque: {
    forme: 'pastille',
    couleurs: { attente: '#C9D2CF', actif: '#1C9C8A', fait: '#1C9C8A', texte: '#FFFFFF' },
    texteAttente: '{n}',            /* ex. pour l'étiquette : '✕ problème' ou '✕ {n}' */
    texteFait: '✓',                 /* étiquette seulement (la pastille dessine une coche) */
    taille: 54,                     /* diamètre de la pastille / hauteur de l'étiquette (px) */
    colonne: { right: 28, top: 322, gap: 22 }
  },

  /* compteur (chronomètre du temps du film) */
  chrono: {
    heure: '8 h 00',                /* heure affichée à côté du compteur */
    mention: 'temps réel',
    fin: 'La perfusion peut commencer',
    arretApres: 'reaction'          /* scène dont la réponse arrête le compteur (il démarre au premier écran de l'application) */
  },

  /* valeurs saisies dans la fenêtre de séance (texte frappé tel quel) */
  saisie: { poids: '28', lot: 'RMS26L047', ta: '100/60', fc: '88', temp: '36,8', spo2: '99' },

  ouverture: { l1: 'La même matinée.', l2: 'Avec HDJ.', heure: '8 h 00', prevu: 8 },
  fin: { papier: 'Sur papier', attente: '40 min', attenteSous: 'd’attente', hdj: 'Avec HDJ', hdjSous: 'du tableau de bord à la perfusion', phrase: 'Tout au même endroit. En un clic. Pour toute l’équipe.', prevu: 20 },

  couleurs: { fond: '#14332E', accent: '#1C9C8A', texteCarton: '#F4F1EA' }
};
const HORLOGE = CONFIG.horloge, CODE = CONFIG.code;
/* repères numérotés 1…N dans l'ordre de CONFIG.reperes */
const REPERES = CONFIG.reperes.map((r, i) => Object.assign({ n: i + 1 }, r));

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const lisse = t => { t = borne(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const sortieDouce = t => { t = borne(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
const mmss = s => { s = Math.max(0, Math.floor(s + 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const enClair = s => { s = Math.max(0, Math.floor(s + 1e-6)); const m = Math.floor(s / 60), r = s % 60; return m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`; };
const COCHE = '<svg viewBox="0 0 24 24"><path d="M5.5 12.5 L10 17 L18.5 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---------------------------------------------------------------------
   Dessin des repères (HTML statique : colonne, cartons) et CSS des calques
   --------------------------------------------------------------------- */
const texteRepere = (r, t) => String(t).replace(/\{n\}/g, r.n);
function marqueHTML(r, cls = '', attrs = '') {
  const M = CONFIG.marque;
  if (M.forme === 'etiquette') return `<div class="vm-m vm-e ${cls}" ${attrs}><i class="ac"></i><b class="at">${esc(texteRepere(r, r.etiquette || M.texteAttente))}</b><span class="fa">${esc(texteRepere(r, M.texteFait))}</span></div>`;
  return `<div class="vm-m vm-p ${cls}" ${attrs}><i class="ac"></i><b class="at">${esc(texteRepere(r, M.texteAttente))}</b><span class="fa">${COCHE}</span></div>`;
}
function cssCalques() {
  const M = CONFIG.marque, c = M.couleurs, t = M.taille, A = CONFIG.couleurs.accent, Tc = CONFIG.couleurs.texteCarton;
  return `
#vm{position:absolute;left:0;top:0;width:100%;height:100%;z-index:9}
#vm>div{position:absolute;display:none}
.vm-m{position:relative;display:flex;align-items:center;justify-content:center;font-family:'IBM Plex Sans',sans-serif;font-weight:600;color:${c.texte};line-height:1;box-shadow:0 3px 10px rgba(16,28,26,.22);background:${c.attente}}
.vm-m .ac,.vm-m .fa{position:absolute;inset:0;border-radius:inherit}
.vm-m .at{position:relative;font-weight:600}
.vm-p{width:${t}px;height:${t}px;border-radius:50%;font-size:${Math.round(t * 0.48)}px}
.vm-p .ac{background:${c.actif};opacity:0}
.vm-p .fa{background:${c.fait};opacity:0}
.vm-p .fa svg{position:absolute;left:18%;top:18%;width:64%;height:64%}
.vm-p .fa svg path{stroke-dasharray:24;stroke-dashoffset:24}
.vm-e{height:${t}px;padding:0 ${Math.round(t * 0.4)}px;border-radius:${t / 2}px;font-size:${Math.round(t * 0.42)}px;white-space:nowrap}
.vm-e .ac{inset:-5px;box-shadow:0 0 0 3px #fff,0 0 22px ${c.actif};opacity:0}
.vm-e .fa{background:${c.fait};display:flex;align-items:center;justify-content:center;opacity:0}
#vm-col{right:${M.colonne.right}px;top:${M.colonne.top}px;flex-direction:column;align-items:flex-end;gap:${M.colonne.gap}px}
#vm-chrono{right:22px;top:72px;min-width:236px;background:rgba(255,255,255,.95);color:#14332E;border-radius:14px;padding:12px 18px 10px;box-shadow:0 6px 20px rgba(16,28,26,.22);font-family:'IBM Plex Sans',sans-serif;border-left:5px solid ${A}}
#vm-chrono .h{display:flex;align-items:baseline;gap:14px;white-space:nowrap}
#vm-chrono .heure{font-size:22px;font-weight:600;color:#14332E}
#vm-chrono .sep{width:1px;height:26px;background:#C9D2CF;align-self:center}
#vm-chrono .t{font-size:34px;font-weight:600;color:${A};font-variant-numeric:tabular-nums;letter-spacing:.01em}
#vm-chrono.fige .t{color:#14332E}
#vm-chrono .m{font-size:15px;color:#4A5B57;margin-top:2px;letter-spacing:.02em}
#vm-msg{right:22px;top:176px;background:${A};color:#fff;font-family:'IBM Plex Sans',sans-serif;font-size:21px;font-weight:600;padding:10px 18px;border-radius:12px;box-shadow:0 6px 18px rgba(16,28,26,.25);white-space:nowrap}
#vm-halo{border:4px solid ${A};border-radius:14px;box-shadow:0 0 0 6px rgba(28,156,138,.22),0 0 30px rgba(28,156,138,.55)}
.vm-m.grande{transform:scale(${(150 / t).toFixed(3)});margin:${Math.round((150 - t) / 2)}px 0;box-shadow:0 4px 12px rgba(0,0,0,.3)}
.vm-m.grande .ac{opacity:1}
.vm-m.faite .fa{opacity:1}.vm-m.faite .at{opacity:0}.vm-m.faite .fa svg path{stroke-dashoffset:0}
.vm-rappel{font-size:54px;font-weight:500;line-height:1.2;color:${Tc};text-wrap:balance;max-width:1500px}
.vm-titre2{color:#7FD3C4 !important}
.vm-rang{display:flex;gap:30px;justify-content:center;align-items:center;flex-wrap:wrap;max-width:1700px}
.vm-rang .vm-m{box-shadow:none}
.vm-rang.grand .vm-m{transform:scale(1.35);margin:0 ${Math.round(t * 0.2)}px}
.vm-heure{font-size:40px;font-weight:600;color:rgba(255,255,255,.9);letter-spacing:.02em}
.vm-rang.coches{gap:40px}
.vm-rang.coches .vm-m{transform:scale(${(118 / t).toFixed(3)});margin:0 ${Math.round((118 - t) / 2)}px}
.vm-cols{display:grid;grid-template-columns:620px 620px;gap:64px}
.vm-cols>div{border-radius:24px;padding:40px 36px 44px;text-align:center}
.vm-cols .pap{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18)}
.vm-cols .hdj{background:rgba(28,156,138,.22);border:2px solid ${A}}
.vm-cols .lab{font-size:40px;font-weight:600;color:${Tc}}
.vm-cols .val{font-size:112px;font-weight:600;line-height:1.1;margin-top:18px;color:#fff;font-variant-numeric:tabular-nums}
.vm-cols .pap .val{color:#E9B8A8}
.vm-cols .hdj .val{color:#7FD3C4}
.vm-cols .sous{font-size:30px;color:rgba(255,255,255,.82);margin-top:10px}
.vm-phrase{font-size:72px;font-weight:600;line-height:1.3;color:${Tc};max-width:1600px}
.vm-phrase span{display:block}
`;
}

/* ---------------------------------------------------------------------
   Calques du film, côté page (installés dans chaque document) :
   window.__studio.appliquer est enveloppé pour appliquer aussi e.vm.
   cfg = { css, colonne } (construits en Node à partir de CONFIG)
   --------------------------------------------------------------------- */
function installerCalquesMatinee(cfg) {
  const S = window.__studio; if (!S || S.vmInstalle || !cfg) return; S.vmInstalle = true;
  const $ = id => document.getElementById(id);
  const injecter = () => {
    if (!document.getElementById('vm-style')) { const s = document.createElement('style'); s.id = 'vm-style'; s.textContent = cfg.css; (document.head || document.body).appendChild(s); }
    const r = $('vs-racine'); if (!r) return;
    if ($('vm') && $('vm').parentNode === r) return;
    const d = document.createElement('div'); d.id = 'vm';
    d.innerHTML = `<div id="vm-col">${cfg.colonne}</div>`
      + '<div id="vm-chrono"><div class="h"><span class="heure"></span><span class="sep"></span><span class="t"></span></div><div class="m"></div></div><div id="vm-msg"></div><div id="vm-halo"></div>';
    r.appendChild(d);
  };
  const vis = (el, on, disp) => { const v = on ? (disp || 'block') : 'none'; if (el.style.display !== v) el.style.display = v; };
  const vm = e => {
    injecter(); if (!$('vm')) return;
    const col = $('vm-col'); vis(col, !!e.col, 'flex');
    if (e.col) {
      col.style.opacity = e.col.o;
      [...col.children].forEach((p, k) => { const x = e.col.p[k]; if (!x) return; p.style.transform = `scale(${x.s})`; p.querySelector('.ac').style.opacity = x.t; p.querySelector('.at').style.opacity = x.num; p.querySelector('.fa').style.opacity = x.fa; const pa = p.querySelector('path'); if (pa) pa.style.strokeDashoffset = (24 * (1 - x.coche)).toFixed(2); });
    }
    const ch = $('vm-chrono'); vis(ch, !!e.chrono);
    if (e.chrono) { const c = e.chrono; ch.style.opacity = c.o; ch.classList.toggle('fige', !!c.fige); const q = s => ch.querySelector(s); if (q('.heure').textContent !== c.heure) q('.heure').textContent = c.heure; if (q('.t').textContent !== c.txt) q('.t').textContent = c.txt; if (q('.m').textContent !== c.mention) q('.m').textContent = c.mention; }
    const m = $('vm-msg'); vis(m, !!e.msg);
    if (e.msg) { if (m.textContent !== e.msg.txt) m.textContent = e.msg.txt; m.style.opacity = e.msg.o; m.style.transform = `translateY(${e.msg.y}px)`; }
    const h = $('vm-halo'); vis(h, !!e.halo);
    if (e.halo) { h.style.left = e.halo.x + 'px'; h.style.top = e.halo.y + 'px'; h.style.width = e.halo.w + 'px'; h.style.height = e.halo.h + 'px'; h.style.opacity = e.halo.o; }
  };
  const a = S.appliquer;
  S.appliquer = e => { const p = a(e); try { if (e && e.vm) vm(e.vm); } catch (x) { /* calque facultatif */ } return p; };
}

/* ---------------------------------------------------------------------
   Calques du film, côté Node : état calculé pour chaque image
   --------------------------------------------------------------------- */
async function installer(st) {
  st.vm = { col: { f0: null, f1: null }, actif: null, fActif: 0, coches: {}, chrono: { f0: null, fFin: null, fCache: null }, msg: null, halo: null };
  const etat0 = st.etat.bind(st);
  st.etat = () => { const e = etat0(); e.vm = etatVM(st); return e; };
  const cfg = { css: cssCalques(), colonne: REPERES.map(r => marqueHTML(r)).join('') };
  await st.contexte.addInitScript(installerCalquesMatinee, cfg);
  await st.page.evaluate(installerCalquesMatinee, cfg);
  /* messages de l'application (toasts de 4 s en temps réel) masqués : leur durée à l'image dépendrait de la vitesse de rendu */
  await st.page.addStyleTag({ content: '#toast-root{display:none !important}' });
  await st.appliquer(false);
}

function etatVM(st) {
  const V = st.vm, f = st.f, ips = st.ips, k = (a, d) => borne((f - a) / Math.max(1, d * ips), 0, 1), e = {};
  if (V.col.f0 != null && f >= V.col.f0) {
    let o = lisse(k(V.col.f0, 0.5)); if (V.col.f1 != null && f >= V.col.f1) o *= 1 - lisse(k(V.col.f1, 0.4));
    if (o > 0.001) e.col = { o: +o.toFixed(3), p: REPERES.map(r => etatMarque(V, r.n, f, k)) };
  }
  const C = V.chrono;
  if (C.f0 != null && f >= C.f0) {
    let o = lisse(k(C.f0, 0.4)); if (C.fCache != null && f >= C.fCache) o *= 1 - lisse(k(C.fCache, 0.4));
    const fin = C.fFin != null ? Math.min(f, C.fFin) : f;
    if (o > 0.001) e.chrono = { o: +o.toFixed(3), heure: CONFIG.chrono.heure, mention: CONFIG.chrono.mention, txt: mmss((fin - C.f0) / ips), fige: C.fFin != null && f >= C.fFin };
  }
  if (V.msg && f >= V.msg.f0) {
    const ke = sortieDouce(k(V.msg.f0, 0.4)); let o = ke; if (f >= V.msg.f1) o *= 1 - lisse(k(V.msg.f1, 0.4));
    if (o > 0.001) e.msg = { txt: V.msg.txt, o: +o.toFixed(3), y: +(-10 * (1 - ke)).toFixed(2) };
  }
  if (V.halo && f >= V.halo.f0) {
    let o = sortieDouce(k(V.halo.f0, 0.25)); if (V.halo.f1 != null && f >= V.halo.f1) o *= 1 - lisse(k(V.halo.f1, 0.3));
    if (o > 0.001) { const b = V.halo.b; e.halo = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), o: +o.toFixed(3) }; }
  }
  return e;
}
/* état d'un repère de la colonne : t = mise en avant (en cours), num = texte « attente », fa = couche « fait », coche = tracé de la coche, s = échelle */
function etatMarque(V, i, f, k) {
  const pastille = CONFIG.marque.forme !== 'etiquette';
  const fc = V.coches[i];
  if (fc != null && f >= fc) {
    const kk = k(fc, 0.5), coche = sortieDouce((kk - 0.2) / 0.8);
    const s = kk >= 1 ? 1 : 1.12 * (1 - kk) + kk + 0.22 * Math.sin(Math.PI * kk);
    return { t: pastille ? 1 : +(1 - kk).toFixed(3), s: +s.toFixed(3), num: +(1 - borne(kk / 0.35, 0, 1)).toFixed(3), fa: pastille ? 1 : +coche.toFixed(3), coche: +coche.toFixed(3) };
  }
  if (V.actif === i && f >= V.fActif) { const ka = lisse(k(V.fActif, 0.35)); return { t: +ka.toFixed(3), s: +(1 + 0.12 * ka).toFixed(3), num: 1, fa: 0, coche: 0 }; }
  return { t: 0, s: 1, num: 1, fa: 0, coche: 0 };
}


/* ---------------------------------------------------------------------
   Outils de mise en scène
   --------------------------------------------------------------------- */
/* sous-titre visible au moins 3 s avant d'être remplacé (le studio garantit 2,5 s) */
async function tenir(st, min = 3.05) { const s = st.sousTitreActif(); if (!s) return; const vu = (st.f - s.f0) / st.ips; if (vu < min) await st.attendre(min - vu); }
async function sousTitre(st, r) { await tenir(st); await st.sousTitre(...r.sousTitre); }

/* boîte d'écran (zoom compris) d'un élément, ou de son texte seul (o.texte ; o.tous : tous les éléments correspondants) */
async function boiteDe(st, cible, o = {}) {
  const b = o.texte ? await st.page.locator(cible).evaluateAll((els, premier) => { if (premier) els = els.slice(0, 1); const R = []; els.forEach(el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.nodeValue.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach(x => { if (x.width && x.height) R.push(x); }); } }); if (!R.length) return null; const x = Math.min(...R.map(b => b.left)), y = Math.min(...R.map(b => b.top)), x2 = Math.max(...R.map(b => b.right)), y2 = Math.max(...R.map(b => b.bottom)); return { x, y, width: x2 - x, height: y2 - y }; }, !o.tous)
    : await st.boite(cible);
  if (!b) throw new Error('Boîte introuvable : ' + cible);
  return b;
}
/* halo vert d'eau autour d'une boîte d'écran (ou d'un élément), pendant `duree` s ; la caméra ne bouge pas pendant ce temps */
async function halo(st, cible, duree = 1.6, o = {}) {
  const b0 = cible && typeof cible === 'object' && 'width' in cible ? cible : await boiteDe(st, cible, o);
  const p = o.marge != null ? o.marge : 10;
  /* bord droit avant la colonne des pastilles (x ≥ 1820) */
  const b = { x: borne(b0.x - p, 6, W - 20), y: borne(b0.y - p, 6, H - 20) }; b.width = Math.min(1808, b0.x + b0.width + p) - b.x; b.height = Math.min(H - 6, b0.y + b0.height + p) - b.y;
  st.vm.halo = { b, f0: st.f, f1: null };
  await st.attendre(Math.max(0.3, duree - 0.3));
  st.vm.halo.f1 = st.f; await st.attendre(0.3);
  st.vm.halo = null;
}
/* zoom sur une boîte du contenu (coordonnées à 1×), centrée dans la zone utile au-dessus du sous-titre */
async function zoomBoite(st, b, echelle, duree = 1.0, o = {}) {
  const yZ = (ZONE.haut + ZONE.bas) / 2 + (o.dy || 0), uc = { x: b.x + b.width / 2 + (o.dx || 0), y: b.y + b.height / 2 };
  const cy = uc.y + H / (2 * echelle) - yZ / echelle;
  /* o.ancre = { x, ecran } : le point x du contenu est placé à l'abscisse `ecran` (pour que la colonne des pastilles tombe sur une marge vide) */
  const cx = o.ancre ? o.ancre.x - o.ancre.ecran / echelle + W / (2 * echelle) : uc.x;
  await st.zoom({ x: cx, y: cy }, echelle, duree);
}
/* curseur posé juste sous un élément (jamais sur le texte commenté) */
async function curseurSous(st, cible, duree = 0.6, o = {}) {
  const b = cible && typeof cible === 'object' && 'width' in cible ? cible : await st.boite(cible);
  await st.deplacer(b.x + Math.min(b.width * (o.fx != null ? o.fx : 0.45), 360), b.y + b.height + (o.dy != null ? o.dy : 20), duree);
}
/* fenêtre de séance ouverte : aucun champ pré-sélectionné à l'image, menus « ⋯ » refermés */
async function nettoyer(st) { await st.coulisse(p => p.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open')); })); }
/* le repère r se coche ; si c'est la scène qui arrête le compteur (CONFIG.chrono.arretApres), le compteur se fige et le message s'affiche */
async function cocher(st, r, apres = 0.6) {
  st.vm.coches[r.n] = st.f; if (st.vm.actif === r.n) st.vm.actif = null;
  if (r.scene === CONFIG.chrono.arretApres && st.vm.chrono.f0 != null && st.vm.chrono.fFin == null) {
    st.vm.chrono.fFin = st.f;
    st.vm.msg = { txt: CONFIG.chrono.fin, f0: st.f, f1: st.f + st.n(3.4) };
    await st.attendre(Math.max(apres, 3.6)); return;
  }
  await st.attendre(apres);
}
/* rampes de vitesse permises seulement une fois le compteur arrêté */
const rampePermise = st => st.vm.chrono.f0 == null || st.vm.chrono.fFin != null;

/* carton de rappel : grand repère + « Sur papier : … » ; le repère de la colonne passe « en cours ».
   La colonne apparaît avec le premier rappel ; le compteur démarre quand le premier écran de l'application apparaît. */
async function rappel(st, r, pendant, o = {}) {
  await tenir(st);
  if (st.vm.col.f0 == null) st.vm.col.f0 = st.f;
  st.vm.actif = r.n; st.vm.fActif = st.f;
  const html = `<div data-i="0">${marqueHTML(r, 'grande')}</div><p class="vm-rappel" data-i="1">${esc(r.rappel)}</p>`; /* data-i sur une enveloppe : la cascade du carton ne doit pas écraser l'échelle du repère */
  await st.carton({ type: 'rappel', titre: `Rappel ${r.n}`, html, nItems: 2, entree: o.entree != null ? o.entree : 0.3, duree: o.duree != null ? o.duree : 1.45, sortie: 0.45, ecart: 0.2,
    pendant: async (p, s) => { s.cam = { s: 1, cx: W / 2, cy: H / 2 }; s.vm.halo = null; if (pendant) await pendant(p, s);
      await p.evaluate(() => { const a = document.activeElement; if (a && a !== document.body && !a.closest('#modal-root')) a.blur(); document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open')); }); await s.stable(); } });
  if (st.vm.chrono.f0 == null) st.vm.chrono.f0 = st.f;
  st.montrerCurseur();
}
/* mises en état en coulisse (pendant un carton) : les scènes restent jouables dans un autre ordre */
async function versDossier(st, p, tab = 'plan') { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('patient', { id: st.adam, tab }); await p.evaluate(() => { (document.scrollingElement || document.documentElement).scrollTop = 0; }); }
async function fenetreSeanceOuverte(st, p) { return p.evaluate(() => !!document.querySelector('#modal-root form [name="poids"]')); }

/* ---------------------------------------------------------------------
   Préparation, ouverture (0)
   --------------------------------------------------------------------- */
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
  const html = `<h1 class="vs-titre" data-i="0">${esc(O.l1)}</h1><h1 class="vs-titre vm-titre2" data-i="1">${esc(O.l2)}</h1>`
    + `<div class="vm-rang grand" data-i="2">${REPERES.map(r => marqueHTML(r)).join('')}</div><p class="vm-heure" data-i="3">${esc(O.heure)}</p>`;
  await st.carton({ type: 'ouverture', titre: O.l1 + ' ' + O.l2, html, nItems: 4, entree: 0, duree: 7.5, sortie: 0.5, sortieContenu: true, ecart: 0.7 });
}

/* ---------------------------------------------------------------------
   ① Ma journée
   --------------------------------------------------------------------- */
const JOURNEE = 'section.card:has(h2:has-text("Ma journée"))';
async function sceneJournee(st, r) {
  await rappel(st, r, async p => { await p.evaluate(() => window.RYZE.closeModal()); await st.allerA('dashboard'); });
  st.cur.x = 1180; st.cur.y = 640;
  await sousTitre(st, r);
  await st.attendre(2.6);
  const ligne = await marquer(st, 'adam-ligne', () => [...document.querySelectorAll('.jour-row')].find(r => r.querySelector('.type-seance') && /BOUKILI Adam/.test(r.innerText)));
  const texte = `${ligne} > div >> nth=0`;
  const b = await boiteDe(st, texte, { texte: true });
  await st.deplacer(b.x + 120, b.y + 10, 0.9);
  /* badges « Aujourd'hui » (x ≥ 1306) hors champ : la colonne des pastilles tombe sur une marge vide */
  await zoomBoite(st, { x: 270, y: b.y - 70, width: b.x + b.width - 270 + 20, height: b.height + 70 }, 1.6, 1.3, { ancre: { x: 1300, ecran: W } });
  await curseurSous(st, texte, 0.7, { fx: 0.5, dy: 26 });
  await st.attendre(0.8);
  await halo(st, texte, 2.6, { texte: true, marge: 14 });
  await cocher(st, r, 2.2);
  /* prélèvement du jour : le dosage d'Adam, deux lignes plus bas */
  const ctrl = await marquer(st, 'adam-ctrl', () => [...document.querySelectorAll('.jour-row')].find(r => r.querySelector('.type-ctrl') && /BOUKILI Adam/.test(r.innerText)));
  await st.dezoom(0.7);
  const bc = await boiteDe(st, `${ctrl} > div >> nth=0`, { texte: true });
  await zoomBoite(st, { x: 270, y: bc.y - 40, width: 620, height: bc.height + 40 }, 1.5, 0.9, { ancre: { x: 1300, ecran: W } });
  await curseurSous(st, `${ctrl} > div >> nth=0`, 0.6, { fx: 0.5, dy: 24 });
  await halo(st, `${ctrl} > div >> nth=0`, 2.2, { texte: true, marge: 12 });
  await st.attendre(0.8);
  await st.dezoom(0.7);
  await st.attendre(1.6);
}

/* ---------------------------------------------------------------------
   ② La dose au poids du jour
   --------------------------------------------------------------------- */
async function sceneDose(st, r) {
  /* depuis le tableau de bord (ligne d'Adam marquée par la scène journee) : un clic sur le nom ; sinon le dossier est préparé en coulisse */
  let surTdb = false;
  await rappel(st, r, async p => { surTdb = await p.evaluate(() => !document.querySelector('#modal-root .modal') && !!document.querySelector('[data-vs="adam-ligne"]')); if (!surTdb) await versDossier(st, p); });
  await sousTitre(st, r);
  await st.attendre(0.9);
  if (surTdb) await st.naviguer(`[data-vs="adam-ligne"] button:has-text("BOUKILI Adam")`, { attente: 1.6 });
  else await st.attendre(1.6);
  await st.cliquer('.page-actions [data-action="cureEnregistrer"]', { apres: 0.2 });
  await corrigerPlaceholder(st); await nettoyer(st);
  await st.attendre(2.2);
  /* zoom sur le poids du jour et le calcul de la dose, puis le poids frappé à vitesse normale */
  const zp = await unionBoites(st, [`${MODAL} input[name="poids"]`, `${MODAL} #calc-dose`, `${MODAL} input[name="mgkg"]`]);
  await zoomBoite(st, { x: zp.x, y: zp.y - 30, width: zp.width, height: zp.height + 30 }, 1.5, 1.3);
  await st.attendre(0.6);
  await st.taper(`${MODAL} input[name="poids"]`, CONFIG.saisie.poids, { effacer: true, rampe: false, caracteresParSeconde: 4, apres: 1.4 });
  await curseurSous(st, `${MODAL} #calc-dose`, 0.7, { fx: 0.3, dy: 22 });
  await st.attendre(0.5);
  await halo(st, `${MODAL} #calc-dose`, 2.8, { marge: 8 });
  await cocher(st, r, 0.5);
  await st.attendre(3.0);
  await st.dezoom(0.7);
  await st.attendre(2.0);
}
/* défaut de l'application (signalé) : l'exemple du champ Température s'affiche « 36.8 » (point décimal) ; il est montré « 36,8 » dans le film */
async function corrigerPlaceholder(st) { await st.coulisse(p => p.evaluate(() => { const t = document.querySelector('#modal-root input[name="temp"]'); if (t && /\d\.\d/.test(t.placeholder)) t.placeholder = t.placeholder.replace('.', ','); })); }

/* ---------------------------------------------------------------------
   ③ Les cures précédentes
   --------------------------------------------------------------------- */
async function sceneArchives(st, r) {
  await rappel(st, r, async p => { await versDossier(st, p); });
  await sousTitre(st, r);
  st.cur.x = 1000; st.cur.y = 600;
  await st.attendre(1.6);
  await st.vers('tbody tr:has-text("16/02/2026 08:00") >> td >> nth=1', 0.8);
  await st.attendre(1.4);
  /* défilement court et lent, à vitesse réelle, jusqu'à la séance du 14/09 */
  const s30 = 'tbody tr:has-text("14/09/2026 08:00")';
  await st.defiler(s30, { duree: 4.2, rampe: false, position: 0.32 });
  await st.attendre(0.8);
  const tdm = 'tbody tr:has-text("14/09/2026"):has-text("Dosage")';
  const b = await unionBoites(st, [`${s30} >> td >> nth=0`, `${s30} >> td >> nth=3`, `${tdm} >> td >> nth=0`, `${tdm} >> td >> nth=3`]);
  await zoomBoite(st, b, 1.4, 1.1);
  const u = await unionBoites(st, [`${s30} >> td >> nth=0`, `${s30} >> td >> nth=3`, `${tdm} >> td >> nth=0`, `${tdm} >> td >> nth=3`]);
  await curseurSous(st, u, 0.7, { fx: 0.5, dy: 24 });
  await st.attendre(0.6);
  await halo(st, u, 2.6, { marge: 6 });
  await cocher(st, r, 0.6);
  await st.attendre(2.0);
}
async function unionBoites(st, cibles) {
  const B = []; for (const c of cibles) B.push(await st.boite(c));
  const x = Math.min(...B.map(b => b.x)), y = Math.min(...B.map(b => b.y)), x2 = Math.max(...B.map(b => b.x + b.width)), y2 = Math.max(...B.map(b => b.y + b.height));
  return { x, y, width: x2 - x, height: y2 - y };
}

/* ---------------------------------------------------------------------
   ④ L'information critique
   --------------------------------------------------------------------- */
async function sceneReaction(st, r) {
  await rappel(st, r, async p => { await versDossier(st, p); });
  await sousTitre(st, r);
  st.cur.x = 1100; st.cur.y = 420;
  await st.attendre(1.4);
  const pas = 'section.card .reac-ant';
  /* bord droit de l'en-tête (x 1567) à 1 800 px : la colonne des pastilles tombe sur la marge vide ; à 1,45× le nom d'Adam reste dans le champ */
  const bp = await st.boite(pas);
  await zoomBoite(st, { x: bp.x, y: bp.y - 60, width: bp.width, height: bp.height + 120 }, 1.45, 1.1, { ancre: { x: 1572, ecran: 1800 } });
  await curseurSous(st, pas, 0.6, { fx: 0.4, dy: 18 });
  await st.attendre(0.4);
  await halo(st, pas, 2.2, { marge: 8 });
  await st.attendre(0.8);
  await st.dezoom(0.7);
  await st.attendre(0.4);
  await st.cliquer('.page-actions [data-action="cureEnregistrer"]', { apres: 0.2 });
  await corrigerPlaceholder(st); await nettoyer(st);
  await st.attendre(0.6);
  await cadrer(st, `${MODAL} .reac-encadre`, 1.5, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, `${MODAL} .reac-encadre`, 0.6, { fx: 0.5, dy: 24 });
  await st.attendre(0.4);
  await halo(st, `${MODAL} .reac-encadre`, 3.0, { marge: 8 });
  await st.attendre(2.8);
  /* fin du repère (si CONFIG.chrono.arretApres = 'reaction' : la perfusion peut commencer, le compteur s'arrête) */
  await cocher(st, r, 0.8);
}

/* ---------------------------------------------------------------------
   ⑤ Les constantes
   --------------------------------------------------------------------- */
async function sceneConstantes(st, r) {
  /* la fenêtre de séance reste ouverte depuis la scène précédente ; sinon elle est ouverte en coulisse */
  await rappel(st, r, async p => { if (!(await fenetreSeanceOuverte(st, p))) { await versDossier(st, p); await p.click('.page-actions [data-action="cureEnregistrer"]'); await st.stable(); } });
  await corrigerPlaceholder(st); await nettoyer(st);
  await sousTitre(st, r);
  await st.attendre(0.9);
  const S = CONFIG.saisie, vite = { rampe: rampePermise(st), caracteresParSeconde: 9, vitesseMax: 2.5, apres: 0.1 };
  await st.taper(`${MODAL} input[name="poids"]`, S.poids, { effacer: true, rampe: false, caracteresParSeconde: 5, apres: 0.2 });
  await st.taper(`${MODAL} input[name="lot"]`, S.lot, vite);
  await st.taper(`${MODAL} input[name="ta"]`, S.ta, vite);
  await st.taper(`${MODAL} input[name="fc"]`, S.fc, vite);
  await st.taper(`${MODAL} input[name="temp"]`, S.temp, vite);
  await st.taper(`${MODAL} input[name="spo2"]`, S.spo2, vite);
  await st.vers(`${MODAL} select[name="tolerance"]`, 0.5);
  await st.attendre(0.5);
  const champs = await unionBoites(st, [`${MODAL} input[name="ta"]`, `${MODAL} input[name="fc"]`, `${MODAL} select[name="tolerance"]`]);
  await halo(st, { x: champs.x, y: champs.y - 32, width: champs.width, height: champs.height + 32 }, 1.4, { marge: 10 });
  await st.cliquer(`${MODAL} button[type=submit]`, { apres: 0.3 });
  await st.stable();
  await st.attendre(0.5);
  /* la séance du jour, réalisée, dans le dossier ; son détail : constantes et nom de la personne */
  const s38 = 'tbody tr:has-text("09/11/2026 08:00")';
  await st.defiler(s38, { duree: 1.6, position: 0.4 });
  await st.attendre(0.3);
  await st.cliquer(`${s38} details.menu summary`, { apres: 0.2 });
  await st.cliquer(`${s38} [data-action="cureDetail"]`, { apres: 0.1 });
  await corrigerTemperature(st); await nettoyer(st);
  await st.attendre(0.4);
  const lignes = await unionBoites(st, [`${MODAL} .modal-head`, `${MODAL} dd:has-text("Dr Y. MOUSSADDEK")`]);
  await zoomBoite(st, { x: lignes.x, y: lignes.y, width: lignes.width, height: lignes.height }, 1.35, 1.0);
  const k0 = await st.boite(`${MODAL} dd:has-text("TA ${CONFIG.saisie.ta}")`);
  await st.deplacer(k0.x + 640, k0.y + k0.height / 2, 0.6);
  const k = await unionBoites(st, [`${MODAL} dt:has-text("Constantes")`, `${MODAL} dd:has-text("TA ${CONFIG.saisie.ta}")`]);
  const a = await unionBoites(st, [`${MODAL} dt:has-text("Administré par")`, `${MODAL} dd:has-text("Dr Y. MOUSSADDEK")`]);
  const kt = await boiteDe(st, `${MODAL} dd:has-text("TA ${CONFIG.saisie.ta}")`, { texte: true });
  const u = { x: k.x, y: k.y, width: Math.max(kt.x + kt.width, a.x + a.width) - k.x, height: a.y + a.height - k.y };
  await halo(st, u, 2.0, { marge: 10 });
  await cocher(st, r, 1.4);
  await st.dezoom(0.6);
}
/* défaut de l'application (signalé) : le détail de la séance affiche la température brute (« T° 36.8 », point décimal, sans unité) ; montrée « T° 36,8 °C » dans le film */
async function corrigerTemperature(st) {
  await st.coulisse(p => p.evaluate(() => { document.querySelectorAll('#modal-root dd').forEach(d => { const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (/T° \d+\.\d(?! °C)/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/T° (\d+)\.(\d)/, 'T° $1,$2 °C'); } }); }));
}

/* ---------------------------------------------------------------------
   ⑥ Le même dossier pour toute l'équipe
   --------------------------------------------------------------------- */
async function sceneEquipe(st, r) {
  await rappel(st, r, async p => { await versDossier(st, p, 'bilans'); });
  await sousTitre(st, r);
  st.cur.x = 1100; st.cur.y = 600;
  await st.attendre(0.4);
  /* courbes : CRP puis calprotectine, depuis le début du traitement */
  await st.cliquer('[data-action="bioCourbes"]', { apres: 0.3 });
  await st.cliquer(`${MODAL} [data-action="courbesPeriode"][data-mois="0"]`, { apres: 0.3 });
  const crp = `${MODAL} .courbe-card:has-text("CRP")`;
  await cadrer(st, crp, 1.6, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, crp, 0.6, { fx: 0.5, dy: 18 });
  await halo(st, crp, 2.0, { marge: 4 });
  await st.attendre(0.4);
  await st.dezoom(0.6);
  const calpro = `${MODAL} .courbe-card:has-text("Calprotectine")`;
  await st.deplacer(760, 620, 0.5); /* pas de survol d'une autre courbe (infobulle) pendant le défilement */
  await st.defiler(calpro, { duree: 1.2, position: 0.2 });
  await cadrer(st, calpro, 1.6, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, calpro, 0.6, { fx: 0.5, dy: 18 });
  await halo(st, calpro, 2.0, { marge: 4 });
  await st.attendre(0.4);
  await st.dezoom(0.6);
  await st.cliquer(`${MODAL} .modal-head [data-action="closeModal"]`, { apres: 0.2 });
  /* la prochaine séance, déjà planifiée */
  await st.naviguer('.tabs button:has-text("Synthèse")', { attente: 0.4 });
  const prochaine = await marquer(st, 'adam-s46', () => [...document.querySelectorAll('li')].find(li => /Séance S46/.test(li.innerText) && /4 janv\. 2027/.test(li.innerText)));
  await cadrer(st, prochaine, 1.6, { fixe: true, duree: 1.0, curseur: false });
  await curseurSous(st, `${prochaine} .tl-btn`, 0.6, { fx: 0.5, dy: 16 });
  await halo(st, `${prochaine} .tl-btn`, 2.0, { marge: 4 });
  await st.attendre(0.3);
  await st.dezoom(0.6);
  /* le carnet de la famille, en français et en arabe */
  await st.naviguer('.page-actions [data-go="carnetPatient"]', { attente: 0.5 });
  await cadrer(st, '.page.p1', 1.55, { duree: 1.0, hautEnHaut: true, curseur: false });
  const titre = await boiteTitreCarnet(st);
  await st.deplacer(titre.x + titre.width + 60, titre.y + titre.height / 2 + 6, 0.6); /* à droite du titre, hors du texte */
  await st.attendre(0.6);
  await halo(st, titre, 2.0, { marge: 10 });
  await st.attendre(0.4);
  await st.dezoom(0.6);
  await st.defiler('.page.p2 >> nth=0', { duree: 1.3, position: 0.04 });
  const tab = '.page.p2 >> nth=0';
  const bt = await st.boite(`${tab} >> table.lv-tab`);
  await zoomBoite(st, { x: bt.x, y: bt.y, width: bt.width, height: 330 }, 1.6, 1.0, { dy: -20 });
  const lignes = await unionBoites(st, [`${tab} >> table.lv-tab thead`, `${tab} >> table.lv-tab tbody tr >> nth=6`]);
  await curseurSous(st, lignes, 0.7, { fx: 0.6, dy: 20 });
  await halo(st, lignes, 2.4, { marge: 6 });
  await cocher(st, r, 0.8);
  await st.attendre(1.0);
}
async function boiteTitreCarnet(st) {
  return st.page.evaluate(() => { const p = document.querySelector('.page.p1'); const el = [...p.querySelectorAll('*')].find(e => /Mon carnet de suivi/.test(e.innerText || '') && (e.innerText || '').length < 60); const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
}

/* ---------------------------------------------------------------------
   7 · Carton final
   --------------------------------------------------------------------- */
async function fin(st) {
  await tenir(st);
  const F = CONFIG.fin, V = st.vm;
  const mesure = V.chrono.fFin != null && V.chrono.f0 != null ? (V.chrono.fFin - V.chrono.f0) / st.ips : 0; /* valeur figée du chronomètre, lue au rendu */
  st.mesure = { secondes: +mesure.toFixed(3), affiche: mmss(mesure), enClair: enClair(mesure) };
  V.col.f1 = st.f; V.chrono.fCache = st.f;
  const rang = `<div class="vm-rang coches">${REPERES.map((r, k) => `<div data-i="${k}">${marqueHTML(r, 'faite')}</div>`).join('')}</div>`;
  await st.carton({ type: 'fin-reperes', titre: 'Repères cochés', html: rang, nItems: REPERES.length, entree: 0.4, duree: 4.5, sortie: 0.4, sortieContenu: true, ecart: 0.18 });
  const cols = `<div class="vm-cols"><div class="pap" data-i="0"><div class="lab">${esc(F.papier)}</div><div class="val">${esc(F.attente)}</div><div class="sous">${esc(F.attenteSous)}</div></div>`
    + `<div class="hdj" data-i="1"><div class="lab">${esc(F.hdj)}</div><div class="val">${esc(enClair(mesure))}</div><div class="sous">${esc(F.hdjSous)}</div></div></div>`;
  await st.carton({ type: 'fin-comparaison', titre: `${F.attente} / ${enClair(mesure)}`, html: cols, nItems: 2, entree: 0, duree: 7.2, sortie: 0.45, sortieContenu: true, ecart: 0.9 });
  await st.carton({ type: 'fin-phrase', titre: F.phrase, html: `<p class="vm-phrase">${F.phrase.split(/(?<=\.)\s+/).map((x, i) => `<span data-i="${i}">${esc(x)}</span>`).join('')}</p>`, nItems: F.phrase.split(/(?<=\.)\s+/).length, entree: 0, duree: 6.4, sortie: 0.6, sortieContenu: true, ecart: 0.6 });
}

/* scènes disponibles pour CONFIG.reperes[].scene */
const SCENES = { journee: sceneJournee, dose: sceneDose, archives: sceneArchives, reaction: sceneReaction, constantes: sceneConstantes, equipe: sceneEquipe };
async function jouerRepere(st, r) { const f = SCENES[r.scene]; if (!f) throw new Error(`Scène inconnue « ${r.scene} » (repère ${r.n}) : ${Object.keys(SCENES).join(', ')}`); await f(st, r); }

module.exports = { CONFIG, REPERES, SCENES, HORLOGE, CODE, preparer, ouverture, jouerRepere, fin, mmss, enClair };
