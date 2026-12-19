/* =====================================================================
   Moteur — carton d'attente : remplace une scène dont le fichier
   scenes/sceneNN.js n'existe pas encore, pour que le film entier se
   rende dès maintenant (durée, sous-titres, arrêt, compteur : tout y est).
   Le carton lit titre, resume et declencheur dans CONFIG.scenes.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor;
  const couper = (texte, largeur) => {
    const lignes = ['']; (texte || '').split(' ').forEach(m => { const l = lignes.length - 1; if ((lignes[l] + ' ' + m).length > largeur && lignes[l]) lignes.push(m); else lignes[l] = (lignes[l] + ' ' + m).trim(); });
    return lignes;
  };
  M.couper = couper;
  M.carton = function (cfg, CONFIG, regie, id) {
    const numero = id.replace(/^s0?/, '').replace('b', ' bis'), resume = couper(cfg.resume, 62), decl = couper(cfg.declencheur, 54);
    const y0 = 420 + resume.length * 46, OBJ = { x: 500, y: y0 + 40, l: 920, h: 76 + decl.length * 44 };
    const txt = (y, t, corps, couleur, style) => `<text x="960" y="${y}" text-anchor="middle" font-size="${corps}" fill="${couleur}"${style || ''}>${t}</text>`;
    return {
      defs: D.defs(),
      fond: D.uni('#0d1518') + D.halo(960, 470, 820, 0.12),
      persos: {},
      image(t) {
        let s = txt(250, `Scène ${numero} · à écrire`, 30, '#fd9737') + txt(338, cfg.titre || '', 66, '#fff');
        resume.forEach((l, i) => { s += txt(420 + i * 46, l, 31, '#aab7bb'); });
        if (cfg.gel === undefined) return { svg: s, camera: { x: 960, y: 540, zoom: 1 + 0.003 * t }, visages: [], objet: null };
        // le déclencheur de l'arrêt, sur un papier : c'est « l'objet en cause » du carton
        s += `<rect x="${OBJ.x}" y="${OBJ.y}" width="${OBJ.l}" height="${OBJ.h}" rx="10" fill="#f1ead8"/>` + txt(OBJ.y + 36, 'Déclencheur de l\'arrêt', 22, '#5d6a72');
        decl.forEach((l, i) => { s += txt(OBJ.y + 82 + i * 44, l, 32, '#c0262b', ' font-style="italic"'); });
        const c = [[OBJ.x, OBJ.y], [OBJ.x + OBJ.l, OBJ.y], [OBJ.x + OBJ.l, OBJ.y + OBJ.h], [OBJ.x, OBJ.y + OBJ.h]];
        return { svg: s, camera: { x: 960, y: 540, zoom: 1 + 0.003 * t }, visages: [], objet: Object.assign({ contour: c, caches: [] }, OBJ) };
      },
    };
  };
})();
