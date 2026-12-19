/* =====================================================================
   Régie du film : montage des scènes, horloge de l'arrêt, branchement du
   traitement choisi, affichages permanents.
       window.pret            promesse : polices chargées, film construit
       window.allerA(t)       dessine l'image du film à t secondes (déterministe)
       window.INFOS           durées et instants utiles au rendu
   Deux horloges : le temps du film et le temps d'action d'une scène, qui
   s'arrête au gel et redémarre en douceur pendant la reprise.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, CONFIG = window.CONFIG, A = window.ARRETS, I = M.incrustations, { C, mel, avance } = M;
  const W = CONFIG.image.l, H = CONFIG.image.h, NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const svg = (nom, attrs, parent) => { const e = document.createElementNS(NS, nom); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const versEcran = (cam, p) => {
    const a = (cam.angle || 0) * Math.PI / 180, x = (p[0] - cam.x) * cam.zoom, y = (p[1] - cam.y) * cam.zoom;
    return [x * Math.cos(a) - y * Math.sin(a) + W / 2, x * Math.sin(a) + y * Math.cos(a) + H / 2];
  };
  const poly = pts => 'M' + pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z';

  /* Traitement de l'arrêt : celui de CONFIG, ou celui demandé dans l'adresse (?traitement=nom, voir rendre.js). */
  const NOM = new URLSearchParams(location.search).get('traitement') || CONFIG.traitement;
  const T = A.traitements[NOM];
  if (!T) throw new Error('Traitement d\'arrêt inconnu : ' + NOM);
  const D = T.duree(CONFIG.arret);

  /* Temps du film (dans le plan) → temps d'action de la scène. */
  function action(cfg, tau) {
    if (cfg.gel === undefined || tau <= cfg.gel) return tau;
    const u = tau - cfg.gel, fige = D.totale - D.reprise;
    if (u <= fige) return cfg.gel;
    if (u <= D.totale) { const p = (u - fige) / D.reprise; return cfg.gel + D.reprise * p * p / 2; }   // redémarrage progressif
    return cfg.gel + D.reprise / 2 + (u - D.totale);
  }
  /* Temps d'action → temps du film (pour caler les sous-titres). */
  const film = (cfg, ta) => (cfg.gel === undefined || ta <= cfg.gel) ? ta : ta + D.totale - D.reprise / 2;

  let plans = [], courant = null, duree = 0;
  function construire() {
    for (const id of CONFIG.film) {
      const cfg = CONFIG.scenes[id], scene = window.SCENES[id](cfg, CONFIG);
      const d = cfg.duree + (cfg.gel !== undefined ? D.totale - D.reprise / 2 : 0);
      plans.push({ id, cfg, scene, debut: duree, duree: d }); duree += d;
    }
    T.preparer($('calque-arret'), { svg, versEcran, idMonde: 'monde', cadre: { l: W, h: H }, monde: M.decor.MONDE });
    window.PLANS = plans;                                            // pour controle.js
    window.INFOS = {
      duree, ips: CONFIG.image.ips, traitement: NOM, arret: D,
      plans: plans.map(p => ({ id: p.id, debut: p.debut, duree: p.duree, gel: p.cfg.gel === undefined ? null : p.debut + p.cfg.gel })),
    };
  }

  window.allerA = function (t) {
    let p = plans[plans.length - 1];
    for (const q of plans) if (t < q.debut + q.duree) { p = q; break; }
    const cfg = p.cfg, tau = t - p.debut, ta = action(cfg, tau);
    if (p !== courant) { courant = p; $('defs-scene').innerHTML = p.scene.defs; $('monde-fixe').innerHTML = p.scene.fond; }

    /* la scène */
    const im = p.scene.image(ta);
    $('monde-vivant').innerHTML = im.svg;

    /* l'arrêt : la scène donne visages et objet, le traitement répond */
    const texte = cfg.probleme ? CONFIG.problemes[cfg.probleme - 1] : '';
    let e = A.neutre(), saut = -1, N = cfg.problemesAvant || 0;
    if (cfg.gel !== undefined) {
      const a = { t: tau - cfg.gel, visages: im.visages, objet: im.objet, etiquette: texte, numero: cfg.probleme, camera: im.camera, rangement: I.rangement(texte), reglages: CONFIG.arret };
      e = Object.assign(A.neutre(), T.image(a));
      saut = a.t - D.compte; if (saut >= 0) N = cfg.probleme;
    }
    const cam = e.camera || im.camera;
    const tr = `translate(${W / 2} ${H / 2}) scale(${cam.zoom.toFixed(5)}) rotate(${cam.angle || 0}) translate(${(-cam.x).toFixed(3)} ${(-cam.y).toFixed(3)})`;
    $('camera').setAttribute('transform', tr); $('camera-objet').setAttribute('transform', tr);
    // le filtre reste posé en permanence (neutre hors de l'arrêt) : aucune différence de tracé quand le gris commence
    $('f-sat').setAttribute('values', e.saturation.toFixed(4));
    for (const k of ['f-r', 'f-g', 'f-b']) $(k).setAttribute('slope', e.lumiere.toFixed(4));
    if (e.objet > 0.001 && im.objet) {
      $('m-contour').setAttribute('d', poly(im.objet.contour));
      $('m-caches').setAttribute('d', (im.objet.caches || []).map(poly).join(''));
      $('vue-objet').setAttribute('visibility', 'visible'); $('vue-objet').setAttribute('opacity', e.objet.toFixed(3));
    } else $('vue-objet').setAttribute('visibility', 'hidden');

    /* affichages permanents */
    const aff = im.affichages || {};
    let s = I.compteur(CONFIG.textes.compteur, CONFIG.textes.risque, N, saut, CONFIG.jauge.crans) + I.horloge(cfg.heure, aff.horloge);
    if (aff.mention && aff.mention.opacite > 0.002) s += I.mention(aff.mention.texte, aff.mention.opacite);
    if (e.etiquette) s += I.etiquette(texte, e.etiquette);
    const ST = CONFIG.sousTitre;
    for (const st of cfg.sousTitres || []) {
      const f0 = film(cfg, st.de), f1 = film(cfg, st.a), auGel = cfg.gel !== undefined && Math.abs(st.a - cfg.gel) < 1e-6;
      if (tau < f0 || tau > f1 + ST.sortie) continue;
      const entree = avance(tau, f0, ST.entree), sortie = auGel ? 1 : 1 - avance(tau, f1 - ST.sortie, ST.sortie);   // au gel, c'est le traitement qui l'efface
      const op = entree * sortie * e.sousTitre;
      if (op > 0.002) s += I.sousTitre(st.texte, op, mel(0.965, 1, C.sortie(entree)));
    }
    $('incrustations').innerHTML = s;

    /* fondus au noir entre les plans */
    const F = CONFIG.fondu;
    $('noir').setAttribute('opacity', Math.max(1 - avance(tau, 0, F.depuisNoir), avance(tau, p.duree - F.versNoir, F.versNoir)).toFixed(4));
  };

  window.pret = (async () => {
    await Promise.all([document.fonts.load('700 32px Inter'), document.fonts.load('italic 700 22px Inter')]);
    await document.fonts.ready;
    construire();
    window.allerA(0);
    return window.INFOS;
  })();
})();
