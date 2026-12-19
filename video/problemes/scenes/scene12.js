/* =====================================================================
   Scène 12 — le final en trois temps (§ 5 du script).
   1. Le récapitulatif, selon le traitement de l'arrêt (regie.traitement) :
        sobre       la liste à dix lignes ;
        cliche      le mur des dix clichés (photos noir et blanc épinglées) ;
        gros-plans  la mosaïque des dix images figées, puis la liste.
      Dessous, la pastille des trois conséquences.
   2. La phrase : « Le problème, ce n'est pas l'équipe. » « C'est le système. »
   3. La question, sur la montée de la musique.
   Les images figées viennent de la régie : regie.figes() → [{ numero, id, camera, objet, etiquette }],
   chacune se dessine par <use href="#id">. Textes et instants : CONFIG.scenes.s12.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s12 = function (cfg, CONFIG, regie) {
    const P = CONFIG.problemes, TP = cfg.temps.phrase, TQ = cfg.temps.question, mode = regie.traitement;
    const defs = D.defs() + `<radialGradient id="s12-fond" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#2c1010"/><stop offset=".45" stop-color="#1b0e0e"/><stop offset="1" stop-color="#0c0c0c"/></radialGradient>` +
      `<filter id="s12-nb"><feColorMatrix type="saturate" values="0"/></filter><filter id="s12-gris"><feColorMatrix type="saturate" values="0.15"/></filter>`;
    const T_LISTE = mode === 'gros-plans' ? 4.9 : 0.9, PAS = mode === 'gros-plans' ? 0.27 : 0.5;
    const T_PASTILLE = mode === 'sobre' ? 6.7 : mode === 'cliche' ? 5.7 : 7.9;

    /* une image figée dans un cadre de l × h centré sur (0, 0) */
    const vignette = (f, l, h, filtre, id) => {
      const k = l / 1920, c = f.camera;
      return `<clipPath id="${id}"><rect x="${-l / 2}" y="${-h / 2}" width="${l}" height="${h}"/></clipPath><g clip-path="url(#${id})"><g filter="url(#${filtre})">` +
        `<g transform="scale(${n(k)}) translate(-960 -540) translate(960 540) scale(${c.zoom}) translate(${-c.x} ${-c.y})"><use href="#${f.id}"/></g></g></g>`;
    };
    const liste = t => {
      let s = '';
      P.forEach((texte, i) => {
        const p = avance(t, T_LISTE + i * PAS, 0.27); if (p <= 0) return;
        const y = 236 + i * 60, dx = mel(-10, 0, C.depasse(1.4)(p));
        s += `<g transform="translate(${n(dx)} 0)" opacity="${n(p)}"><circle cx="470" cy="${y - 13}" r="20" fill="#df3632"/><path d="M462.5 ${y - 20.5}l15 15m0-15l-15 15" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` +
          `<text x="512" y="${y}" font-size="36" fill="#fff">${texte}</text></g>`;
      });
      return s;
    };
    const mur = t => {                                  // dix clichés épinglés, cinq par rangée
      let s = '';
      regie.figes().forEach((f, i) => {
        const p = avance(t, 0.8 + i * 0.42, 0.34); if (p <= 0) return;
        const x = 232 + (i % 5) * 364, y = 310 + Math.floor(i / 5) * 280, rot = ((i * 53) % 9 - 4) * 0.8, k = 300 / 1920, c = f.camera, ob = f.objet;
        s += `<g transform="translate(${x} ${y}) rotate(${n(mel(rot + 6, rot, C.arrivee(p)))}) scale(${n(mel(1.22, 1, C.arrivee(p)))})" opacity="${n(Math.min(1, p * 3))}">`;
        s += `<rect x="-154" y="-88" width="318" height="240" fill="#000" opacity=".4"/><rect x="-159" y="-93.5" width="318" height="240" fill="#f4f1ea"/>` + vignette(f, 300, 169, 's12-nb', 's12-c' + i);
        if (ob) s += `<ellipse cx="${n(((ob.x + ob.l / 2 - c.x) * c.zoom) * k)}" cy="${n(((ob.y + ob.h / 2 - c.y) * c.zoom) * k)}" rx="${n(Math.max(16, ob.l / 2 * c.zoom * k + 7))}" ry="${n(Math.max(12, ob.h / 2 * c.zoom * k + 7))}" fill="none" stroke="#df3632" stroke-width="3"/>`;
        M.couper(f.etiquette, 34).slice(0, 2).forEach((l, j) => { s += `<text x="0" y="${110 + j * 21}" text-anchor="middle" font-size="16.5" font-style="italic" fill="#24316c">${l}</text>`; });
        s += `<circle cx="0" cy="-86" r="6" fill="#cd322e"/></g>`;
      });
      return s;
    };
    const mosaique = t => {                             // dix images figées serrées, qui s'estompent derrière la liste
      let s = `<g opacity="${n(mel(1, 0.13, C.doux(avance(t, T_LISTE - 0.5, 0.6))))}">`;
      regie.figes().forEach((f, i) => {
        const p = avance(t, 0.7 + i * 0.1, 0.35); if (p <= 0) return;
        s += `<g transform="translate(${236 + (i % 5) * 362} ${313 + Math.floor(i / 5) * 208}) scale(${n(mel(1.06, 1, C.arrivee(p)))})" opacity="${n(p)}">${vignette(f, 352, 198, 's12-gris', 's12-m' + i)}</g>`;
      });
      return s + '</g>';
    };

    return {
      defs,
      fond: D.uni('url(#s12-fond)'),
      persos: {},
      image(t) {
        let s = '';
        const un = 1 - avance(t, TP - 0.45, 0.4);       // 1. le récapitulatif
        if (un > 0) {
          s += `<g opacity="${n(un)}"><text x="960" y="149" text-anchor="middle" font-size="62.5" fill="#fff" opacity="${n(avance(t, 0.35, 0.45))}">${cfg.recapitulatif}</text>`;
          s += mode === 'cliche' ? mur(t) : mode === 'gros-plans' ? mosaique(t) + liste(t) : liste(t);
          const pa = avance(t, T_PASTILLE, 0.47), txt = cfg.pastille.join(' · '), w = M.mesure(txt, 40) + 88;
          if (pa > 0) s += `<g opacity="${n(pa)}"><rect x="${n(960 - w / 2)}" y="850" width="${n(w)}" height="92" rx="46" fill="#2d1f0f" stroke="#ef9b4d" stroke-width="3"/><text x="960" y="910" text-anchor="middle" font-size="40" fill="#fd9737">${txt}</text></g>`;
          s += '</g>';
        }
        const deux = avance(t, TP - 0.45, 0.4);         // 2. la phrase, 3. la question : fond uni des intertitres
        if (deux > 0) {
          s += `<g opacity="${n(deux)}">${D.uni('#090a0f')}</g>`;
          const fin = 1 - avance(t, TQ - 0.45, 0.4), p2 = avance(t, TP + 1.9, 0.4);
          s += `<text x="960" y="490" text-anchor="middle" font-size="76" fill="#fff" opacity="${n(avance(t, TP + 0.25, 0.4) * fin)}">${D.riche(cfg.phrase[0])}</text>`;
          if (p2 > 0) s += `<g transform="translate(960 600) scale(${n(mel(0.94, 1, C.arrivee(p2)))})" opacity="${n(p2 * fin)}"><text text-anchor="middle" y="30" font-size="96" fill="#fff">${D.riche(cfg.phrase[1])}</text></g>`;
          const q = C.doux(avance(t, TQ + 0.3, 0.9));
          if (q > 0) cfg.question.forEach((l, i) => { s += `<text x="960" y="${505 + i * 84}" text-anchor="middle" font-size="52" fill="#fff" opacity="${n(q)}">${D.riche(l)}</text>`; });
        }
        return { svg: s, camera: { x: 960, y: 540, zoom: 1 }, visages: [], objet: null, affichages: { compteur: 0 } };
      },
    };
  };
})();
