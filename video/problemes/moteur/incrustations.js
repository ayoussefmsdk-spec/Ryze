/* =====================================================================
   Moteur — affichages permanents (§ 3 du script, mesures de la charte) :
   sous-titre, étiquette rouge, compteur avec la jauge de risque, horloge.
   Repère de l'écran : jamais grisés, jamais zoomés.
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR, n = M.n, { C, mel, borne, avance } = M;
  const NS = 'http://www.w3.org/2000/svg';
  const I = M.incrustations = {};
  const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  /* Largeur d'un texte en Inter gras, mesurée par le navigateur (mise en cache). */
  let sonde = null; const cache = {};
  M.mesure = (texte, corps, italique) => {
    const cle = corps + (italique ? 'i' : 'n') + texte;
    if (cache[cle] !== undefined) return cache[cle];
    if (!sonde) { sonde = document.createElementNS(NS, 'text'); sonde.setAttribute('visibility', 'hidden'); document.getElementById('film').appendChild(sonde); }
    sonde.setAttribute('font-size', corps); sonde.setAttribute('font-style', italique ? 'italic' : 'normal'); sonde.textContent = texte;
    return (cache[cle] = sonde.getComputedTextLength());
  };

  /* Étiquette rouge. Au repos : x = 40, y = 50, échelle 1 (corps 32,2). */
  const E = { h: 64, texteX: 67, corps: 32.2, marge: 42, x: 40, y: 50 };
  I.rangement = texte => ({ x: E.x, y: E.y, echelle: 1, largeur: E.texteX + M.mesure(texte, E.corps) + E.marge, hauteur: E.h, corps: E.corps });
  I.etiquette = (texte, p) => {
    const l = E.texteX + M.mesure(texte, E.corps) + E.marge, k = p.croix === undefined ? 1 : p.croix;
    const tourne = p.angle ? ` rotate(${n(p.angle)} ${n(l / 2)} ${E.h / 2})` : '';
    return `<g transform="translate(${n(p.x)} ${n(p.y)}) scale(${n(p.echelle)})${tourne}" opacity="${n(borne(p.opacite))}">` +
      `<rect x="1.5" y="1.5" width="${n(l - 3)}" height="61" rx="30.5" fill="#1e0b09" fill-opacity=".93" stroke="#dc3732" stroke-width="3"/>` +
      `<g transform="translate(34 32) scale(${n(k)})"><circle r="20" fill="#df3632"/><path d="M-7.5 -7.5l15 15m0-15l-15 15" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>` +
      `<text x="${E.texteX}" y="43.4" font-size="${E.corps}" fill="#fff">${xml(texte)}</text></g>`;
  };

  /* Compteur « Problèmes relevés : N » et, dans la même pastille, la jauge de risque (dix crans, sans chiffre).
     saut : secondes écoulées depuis le dernier changement de N (négatif ou grand = au repos).
     allumes, deja : crans allumés après et avant ce saut (par défaut N et N − 1 ; CONFIG.scenes.sNN.jauge les force). */
  I.compteur = (libelle, mot, N, saut, crans, allumes, deja) => {
    if (allumes === undefined) allumes = N; if (deja === undefined) deja = allumes - 1;     // crans allumés maintenant, et avant le saut
    const w = M.mesure(libelle + ' ' + String(N).replace(/\d/g, '8'), 29), l = 21 + w + 25, x0 = 1880 - l, y0 = 50, h = 102;
    const p = avance(saut, 0, 0.5), k = saut >= 0 && saut < 0.5 ? 1 + 0.13 * C.sortie(avance(saut, 0, 0.05)) * (1 - C.doux(p)) : 1;
    let s = `<g transform="translate(${n(x0 + l / 2)} ${y0 + h / 2}) scale(${n(k)}) translate(${n(-(x0 + l / 2))} ${-(y0 + h / 2)})">`;
    s += `<rect x="${n(x0)}" y="${y0}" width="${n(l)}" height="${h}" rx="32" fill="#030a0c" fill-opacity=".82"/>`;
    s += `<text x="${n(x0 + 21)}" y="92.5" font-size="29" fill="#fff" style="white-space:pre">${xml(libelle)} <tspan fill="#e33839">${N}</tspan></text>`;
    s += `<text x="${n(x0 + 21)}" y="133.5" font-size="19" fill="#a9b7bb">${xml(mot)}</text>`;
    const lc = 17, hc = 10, pas = 21.6, xd = 1855 - (crans - 1) * pas - lc;
    for (let i = 0; i < crans; i++) {
      const si = saut - Math.max(0, i - deja) * 0.14, allume = i < allumes && (i < deja || si >= 0), neuf = i >= deja && i < allumes && si >= 0 && si < 0.7;
      const u = i / (crans - 1), col = `rgb(${Math.round(mel(242, 223, u))},${Math.round(mel(172, 54, u))},${Math.round(mel(60, 50, u))})`;
      const e = neuf ? 1 + 0.9 * (1 - C.doux(avance(si, 0, 0.45))) : 1, cx = xd + i * pas + lc / 2, cy = 127;
      s += `<rect x="${n(cx - lc / 2)}" y="${n(cy - hc * e / 2)}" width="${lc}" height="${n(hc * e)}" rx="3" fill="${allume ? col : '#23363b'}"/>`;
      if (neuf) s += `<rect x="${n(cx - lc / 2)}" y="${n(cy - hc * e / 2)}" width="${lc}" height="${n(hc * e)}" rx="3" fill="#fff" opacity="${n(0.8 * (1 - C.doux(avance(si, 0, 0.5))))}"/>`;
    }
    return s + '</g>';
  };

  I.horloge = (heure, opacite) => {
    const w = M.mesure(heure, 31), l = 56 + w + 26, x0 = 1880 - l, y0 = 166;
    return `<g opacity="${n(opacite === undefined ? 1 : borne(opacite))}"><rect x="${n(x0)}" y="${y0}" width="${n(l)}" height="56" rx="28" fill="#030a0c" fill-opacity=".82"/>` +
      `<circle cx="${n(x0 + 31)}" cy="${y0 + 28}" r="12.5" fill="none" stroke="#fff" stroke-width="3"/>` +
      `<path d="M${n(x0 + 31)} ${y0 + 20.5}v8l5.5 3.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<text x="${n(x0 + 56)}" y="${y0 + 39.5}" font-size="31" fill="#fff">${xml(heure)}</text></g>`;
  };

  /* Mention de temps, en haut au centre (« Il y a 8 semaines · cure n° 5 ») : pour un retour en arrière. */
  I.mention = (texte, opacite) => {
    const w = M.mesure(texte, 29), l = w + 56;
    return `<g opacity="${n(borne(opacite))}"><rect x="${n(960 - l / 2)}" y="50" width="${n(l)}" height="64" rx="32" fill="#f1ead8" fill-opacity=".94"/>` +
      `<text x="960" y="92.5" text-anchor="middle" font-size="29" fill="#22313a">${xml(texte)}</text></g>`;
  };

  /* Sous-titre : bandeau bas, une phrase, mots-clés orange entre ** ** ; sur deux lignes au-delà de 1400 px. */
  I.sousTitre = (texte, opacite, echelle) => {
    const mots = []; let mot = '', cle = false, esp = false, espMot = false;
    const finMot = () => { if (mot) mots.push({ w: mot, cle, esp: espMot }); mot = ''; };
    for (let i = 0; i < texte.length; i++) {
      if (texte.startsWith('**', i)) { finMot(); cle = !cle; i++; continue; }
      if (texte[i] === ' ') { finMot(); esp = true; continue; }
      if (!mot) { espMot = esp; esp = false; }
      mot += texte[i];
    }
    finMot();
    // une ligne si elle tient ; sinon deux lignes de longueurs voisines (la coupure se fait sur une espace)
    const esp1 = M.mesure('a a', 46.3) - M.mesure('aa', 46.3), w = mots.map(m => M.mesure(m.w, 46.3) + (m.esp ? esp1 : 0));
    const total = w.reduce((x, y) => x + y, 0); let coupe = mots.length;
    if (total > 1400) {
      let mieux = Infinity, g = 0;
      mots.forEach((m, i) => { if (i && m.esp) { const e = Math.abs(total - 2 * g); if (e < mieux) { mieux = e; coupe = i; } } g += w[i]; });
    }
    const lignes = coupe < mots.length ? [mots.slice(0, coupe), mots.slice(coupe)] : [mots];
    const nl = lignes.length, pas = 58; let wmax = 0, t = '';
    lignes.forEach((L, i) => {
      let s = '', brut = '';
      L.forEach((m, k) => { const sep = (k === 0 || !m.esp) ? '' : ' '; brut += sep + m.w; s += m.cle ? `${sep}<tspan fill="#fd9737">${xml(m.w)}</tspan>` : xml(sep + m.w); });
      wmax = Math.max(wmax, M.mesure(brut, 46.3));
      t += `<text x="960" y="${978 - (nl - 1 - i) * pas}" text-anchor="middle" font-size="46.3" fill="#fff" style="white-space:pre">${s}</text>`;
    });
    const h = 93 + (nl - 1) * pas, y = 1009 - h;
    return `<g transform="translate(960 ${n(y + h / 2)}) scale(${n(echelle)}) translate(-960 ${n(-(y + h / 2))})" opacity="${n(borne(opacite))}">` +
      `<rect x="${n(960 - wmax / 2 - 37)}" y="${y}" width="${n(wmax + 74)}" height="${h}" rx="22" fill="#010304" fill-opacity=".87"/>${t}</g>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
