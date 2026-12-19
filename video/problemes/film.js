/* =====================================================================
   Régie du film : montage des scènes de CONFIG.film, horloge de l'arrêt,
   branchement du traitement choisi, affichages permanents.
       window.pret            promesse : polices chargées, film construit
       window.allerA(t)       dessine l'image du film à t secondes (déterministe)
       window.arretNu(k)      dessine l'arrêt du problème k, scène seule (export arret-NN.png)
       window.INFOS           durées et instants utiles au rendu et au son
   Adresse : ?traitement=cliche (autre traitement) · ?scenes=s03,s04 (quelques scènes seulement).
   Deux horloges : le temps du film et le temps d'action d'une scène, qui
   s'arrête au gel et redémarre en douceur pendant la reprise.
   Une scène de CONFIG.film sans fichier scenes/sceneNN.js devient un carton d'attente.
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

  const adresse = new URLSearchParams(location.search);
  const NOM = adresse.get('traitement') || CONFIG.traitement;
  const T = A.traitements[NOM];
  if (!T) throw new Error('Traitement d\'arrêt inconnu : ' + NOM);
  const D = T.duree(CONFIG.arret);
  const FILM = (adresse.get('scenes') || '').split(',').filter(Boolean);
  if (!FILM.length) FILM.push(...CONFIG.film);
  const OUTILS = { svg, versEcran, idMonde: 'monde', cadre: { l: W, h: H }, monde: M.decor.MONDE };

  /* Temps du film (dans le plan) → temps d'action de la scène, et retour. */
  function action(cfg, tau) {
    if (cfg.gel === undefined || tau <= cfg.gel) return tau;
    const u = tau - cfg.gel, fige = D.totale - D.reprise;
    if (u <= fige) return cfg.gel;
    if (u <= D.totale) { const p = (u - fige) / D.reprise; return cfg.gel + D.reprise * p * p / 2; }   // redémarrage progressif
    return cfg.gel + D.reprise / 2 + (u - D.totale);
  }
  const film = (cfg, ta) => (cfg.gel === undefined || ta <= cfg.gel) ? ta : ta + D.totale - D.reprise / 2;

  /* Les scènes : fabriquées à la demande, une seule fois (un carton si le fichier manque). */
  const scenes = {}, lesDefs = [M.decor.defs()];
  function sceneDe(id) {
    if (scenes[id]) return scenes[id];
    const cfg = CONFIG.scenes[id]; if (!cfg) throw new Error('Scène absente de CONFIG.scenes : ' + id);
    const s = scenes[id] = (window.SCENES[id] || M.carton)(cfg, CONFIG, regie, id);
    if (s.defs && lesDefs.indexOf(s.defs) < 0) { lesDefs.push(s.defs); $('defs-scene').innerHTML = lesDefs.join(''); }
    return s;
  }

  /* Images figées des dix arrêts : le monde de chaque scène à son gel, rangé dans <defs> sous l'identifiant « fige-k »
     (à citer par <use href="#fige-k">). Pour le final (mur des clichés, mosaïque). Les identifiants internes sont préfixés. */
  let figes = null;
  function fabriquerFiges() {
    const out = []; let html = '';
    for (const id of CONFIG.film) {
      const cfg = CONFIG.scenes[id]; if (cfg.gel === undefined) continue;
      const sc = sceneDe(id), im = sc.image(cfg.gel), k = cfg.probleme, pre = 'f' + k + '-';
      let s = sc.fond + im.svg; const ids = {};
      s.replace(/ id="([^"]+)"/g, (m, x) => { ids[x] = 1; return m; });
      for (const x in ids) s = s.split(` id="${x}"`).join(` id="${pre}${x}"`).split(`url(#${x})`).join(`url(#${pre}${x})`).split(`href="#${x}"`).join(`href="#${pre}${x}"`);
      html += `<g id="fige-${k}">${s}</g>`;
      out.push({ numero: k, id: 'fige-' + k, camera: im.camera, objet: im.objet, visages: im.visages, etiquette: CONFIG.problemes[k - 1] });
    }
    $('defs-figes').innerHTML = html;
    return out;
  }
  /* Ce que la régie offre aux scènes (troisième argument de leur fabrique) : le nom du traitement et les images figées. */
  const regie = { traitement: NOM, figes: () => figes || (figes = fabriquerFiges()) };

  let plans = [], courant = null, duree = 0;
  function construire() {
    $('defs-scene').innerHTML = lesDefs.join('');
    const avant = {}, jauge = {}; let nb = 0, cr = 0;       // problèmes déjà relevés et crans de risque allumés à l'entrée de chaque scène
    for (const id of CONFIG.film) {                         // la jauge monte d'un cran par problème ; `jauge` dans CONFIG la force (8 bis : le rouge plein)
      const c = CONFIG.scenes[id]; avant[id] = nb; jauge[id] = [cr, cr];
      if (c.gel !== undefined) { nb++; cr = c.jauge !== undefined ? c.jauge : Math.max(cr, nb); jauge[id][1] = cr; }
    }
    for (const id of FILM) {
      const scene = sceneDe(id), cfg = CONFIG.scenes[id];
      const d = cfg.duree + (cfg.gel !== undefined ? D.totale - D.reprise / 2 : 0);
      plans.push({ id, cfg, scene, debut: duree, duree: d, avant: avant[id] === undefined ? 0 : avant[id], jauge: jauge[id] || [0, 0], attente: !window.SCENES[id] });
      duree += d;
    }
    T.preparer($('calque-arret'), OUTILS);
    const s12 = plans.filter(p => p.id === 's12')[0];
    window.PLANS = plans;                                   // pour controle.js
    window.INFOS = {
      duree, ips: CONFIG.image.ips, traitement: NOM, arret: D,
      montee: s12 ? s12.debut + s12.cfg.temps.question : null,       // début de la montée finale de la musique
      plans: plans.map(p => {
        const c = p.cfg, so = c.son || {};
        return { id: p.id, debut: p.debut, duree: p.duree, attente: p.attente, probleme: c.probleme || null,
          gel: c.gel === undefined ? null : p.debut + c.gel, sansBruit: !!so.arretSilencieux,
          silence: so.silence ? [p.debut + film(c, so.silence.de), p.debut + film(c, so.silence.a)] : null };
      }),
    };
  }

  /* Dessine l'image du film à l'instant t. nu : scène seule, grise et rapprochée, sans affichage (export des arrêts). */
  function dessiner(t, nu) {
    let p = plans[plans.length - 1];
    for (const q of plans) if (t < q.debut + q.duree) { p = q; break; }
    const cfg = p.cfg, tau = t - p.debut, ta = action(cfg, tau);
    if (p !== courant) { courant = p; $('monde-fixe').innerHTML = p.scene.fond; }

    /* la scène */
    const im = p.scene.image(ta), aff = im.affichages || {};
    $('monde-vivant').innerHTML = im.svg;

    /* l'arrêt : la scène donne visages et objet, le traitement répond */
    const texte = cfg.probleme ? CONFIG.problemes[cfg.probleme - 1] : '';
    let e = A.neutre(), saut = -1, N = p.avant;
    if (cfg.gel !== undefined) {
      const a = { t: tau - cfg.gel, visages: im.visages || [], objet: im.objet, etiquette: texte, numero: cfg.probleme, camera: im.camera, rangement: I.rangement(texte), reglages: CONFIG.arret, garder: im.garder };
      if (nu) {
        const c = A.cadrer(a, OUTILS), r = CONFIG.arret;
        e = Object.assign(A.neutre(), { camera: { x: c.x, y: c.y, zoom: c.zoom }, saturation: r.saturation, lumiere: r.lumiere, objet: 1 });
      } else e = Object.assign(A.neutre(), T.image(a));
      saut = a.t - D.compte; if (saut >= 0) N = cfg.probleme;
    }
    const cam = e.camera || im.camera;
    const tr = `translate(${W / 2} ${H / 2}) scale(${cam.zoom.toFixed(5)}) rotate(${cam.angle || 0}) translate(${(-cam.x).toFixed(3)} ${(-cam.y).toFixed(3)})`;
    $('camera').setAttribute('transform', tr); $('camera-objet').setAttribute('transform', tr);
    // le filtre reste posé en permanence (neutre hors de l'arrêt) : aucune différence de tracé quand le gris commence
    $('f-sat').setAttribute('values', e.saturation.toFixed(4));
    for (const k of ['f-r', 'f-g', 'f-b']) $(k).setAttribute('slope', e.lumiere.toFixed(4));
    if (e.objet > 0.001 && im.objet) {
      const cs = im.objet.contour;                        // un contour, ou plusieurs (deux objets en cause)
      $('m-contour').setAttribute('d', (Array.isArray(cs[0][0]) ? cs : [cs]).map(poly).join(''));
      $('m-caches').setAttribute('d', (im.objet.caches || []).map(poly).join(''));
      $('vue-objet').setAttribute('visibility', 'visible'); $('vue-objet').setAttribute('opacity', e.objet.toFixed(3));
    } else $('vue-objet').setAttribute('visibility', 'hidden');
    $('calque-arret').setAttribute('visibility', nu ? 'hidden' : 'visible');
    if (nu) { $('incrustations').innerHTML = ''; $('noir').setAttribute('opacity', 0); return; }

    /* affichages permanents : le compteur et la jauge suivent les scènes ; l'horloge donne l'heure de la scène */
    let s = '';
    const oc = aff.compteur === undefined ? 1 : aff.compteur;
    if (oc > 0.002) s += `<g opacity="${oc.toFixed(3)}">${I.compteur(CONFIG.textes.compteur, CONFIG.textes.risque, N, saut, CONFIG.jauge.crans, saut >= 0 ? p.jauge[1] : p.jauge[0], p.jauge[0])}</g>`;
    if (cfg.heure) s += I.horloge(aff.heure || cfg.heure, aff.horloge);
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

    /* fondus au noir entre les plans (charte : 0,4 s depuis le noir, 0,37 s vers le noir, une image noire à la coupe) */
    const F = CONFIG.fondu;
    $('noir').setAttribute('opacity', Math.max(1 - avance(tau, 0, F.depuisNoir), avance(tau, p.duree - F.versNoir, F.versNoir)).toFixed(4));
  }
  window.allerA = t => dessiner(t, false);
  window.arretNu = k => {
    const p = plans.filter(q => q.cfg.probleme === k && q.cfg.gel !== undefined)[0]; if (!p) return false;
    dessiner(p.debut + p.cfg.gel + (D.totale - D.reprise) * 0.62, true);
    return true;
  };

  window.pret = (async () => {
    await Promise.all([document.fonts.load('700 32px Inter'), document.fonts.load('italic 700 22px Inter')]);
    await document.fonts.ready;
    construire();
    window.allerA(0);
    return window.INFOS;
  })();
})();
