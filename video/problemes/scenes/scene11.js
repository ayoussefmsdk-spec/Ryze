/* =====================================================================
   Scène 11 — « Huit semaines plus tard… tout recommence. »
   Fond uni, intertitre de la charte (80 px, centré) ; dessous, le
   registre fermé se rouvre à la première page. Ni compteur ni horloge.
   Textes et instants : CONFIG.scenes.s11.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor, { C, mel, avance } = M, n = M.n;
  window.SCENES = window.SCENES || {};

  window.SCENES.s11 = function (cfg) {
    const T_OUVRE = cfg.intertitres[1].de - 0.25, L = 330, HT = 250;      // la couverture se rabat quand vient « …tout recommence. »
    let page = `<rect width="${L - 18}" height="${HT - 20}" fill="#f1ead8"/><rect width="${L - 18}" height="26" fill="#d9d1bb"/>`;
    for (let y = 56; y < HT - 30; y += 30) page += `<path d="M0 ${y}H${L - 18}" stroke="#c9c2ad" stroke-width="1.5"/>`;
    for (const x of [58, 150, 232]) page += `<path d="M${x} 0V${HT - 20}" stroke="#b9b29f" stroke-width="1.5"/>`;
    return {
      defs: D.defs(),
      fond: D.uni('#090a0f'),
      persos: {},
      image(t) {
        let s = '';
        cfg.intertitres.forEach((it, i) => {
          const op = avance(t, it.de, 0.4) * (i < cfg.intertitres.length - 1 ? 1 - avance(t, it.a - 0.3, 0.3) : 1);
          if (op > 0) s += `<text x="960" y="440" text-anchor="middle" font-size="80" fill="#fff" opacity="${n(op)}">${D.riche(it.texte)}</text>`;
        });
        const u = C.doux(avance(t, T_OUVRE, 1.25));
        s += `<g transform="translate(${n(mel(960 - L / 2, 960, u))} 740)" opacity="${n(avance(t, 0.5, 0.6))}">`;
        s += `<rect x="-6" y="${-HT / 2}" width="${L + 6}" height="${HT}" rx="6" fill="#3d1c23"/><g transform="translate(6 ${-HT / 2 + 10})">${page}</g>`;
        if (u < 0.5) s += `<g transform="scale(${n(1 - 2 * u)} 1)"><rect y="${-HT / 2}" width="${L}" height="${HT}" rx="6" fill="#5a2a33"/><rect x="56" y="-52" width="${L - 112}" height="64" rx="4" fill="#f1ead8"/><text x="${L / 2}" y="-9" text-anchor="middle" font-size="30" fill="#2a3a44">${cfg.registre}</text></g>`;
        else s += `<g transform="scale(${n(1 - 2 * u)} 1)"><rect y="${-HT / 2}" width="${L}" height="${HT}" rx="6" fill="#4a222a"/><rect x="10" y="${-HT / 2 + 10}" width="${L - 20}" height="${HT - 20}" fill="#e2dbc8"/></g>`;
        return { svg: s + '</g>', camera: { x: 960, y: 540, zoom: 1 + 0.004 * t }, visages: [], objet: null, affichages: { compteur: 0 } };
      },
    };
  };
})();
