/* =====================================================================
   Moteur — décors et accessoires (couleurs et mesures de la charte).
   Chaque fonction rend un morceau de SVG dans le repère du monde
   (1920 × 1080, avec une marge autour pour les mouvements de caméra).
   ===================================================================== */
(function (R) {
  'use strict';
  const M = R.MOTEUR, n = M.n;
  const MONDE = { x0: -140, y0: -90, x1: 2060, y1: 1170 };
  const D = M.decor = { MONDE };

  /* Dégradés partagés (à poser une fois dans <defs>). */
  D.defs = () => `
    <linearGradient id="t-mur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11262d"/><stop offset=".72" stop-color="#1f3b3c"/><stop offset="1" stop-color="#234443"/></linearGradient>
    <radialGradient id="t-centre" cx=".5" cy="1" r=".75"><stop offset="0" stop-color="#2b504f" stop-opacity=".95"/><stop offset="1" stop-color="#2b504f" stop-opacity="0"/></radialGradient>
    <linearGradient id="t-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1112"/><stop offset="1" stop-color="#05090b"/></linearGradient>
    <radialGradient id="t-vitre" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#eab266"/><stop offset="1" stop-color="#bd8748"/></radialGradient>
    <radialGradient id="t-halo"><stop offset="0" stop-color="#ffad5c" stop-opacity="1"/><stop offset=".45" stop-color="#ffad5c" stop-opacity=".42"/><stop offset="1" stop-color="#ffad5c" stop-opacity="0"/></radialGradient>
    <linearGradient id="t-foulard" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c7654"/><stop offset=".8" stop-color="#bf906a"/></linearGradient>
    <linearGradient id="t-dossier" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3f658f"/><stop offset=".55" stop-color="#4d7199"/><stop offset="1" stop-color="#5c80a8"/></linearGradient>
    <linearGradient id="t-socle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4a70"/><stop offset="1" stop-color="#223b5a"/></linearGradient>
    <linearGradient id="t-bulle" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eceeef"/><stop offset="1" stop-color="#c4c8cb"/></linearGradient>
    <radialGradient id="t-ombre"><stop offset="0" stop-color="#07151a" stop-opacity="1"/><stop offset=".6" stop-color="#07151a" stop-opacity=".85"/><stop offset="1" stop-color="#07151a" stop-opacity="0"/></radialGradient>
    <radialGradient id="t-rougeur"><stop offset="0" stop-color="#ff4d40" stop-opacity=".95"/><stop offset=".55" stop-color="#ff4d40" stop-opacity=".5"/><stop offset="1" stop-color="#ff4d40" stop-opacity="0"/></radialGradient>
    <radialGradient id="t-voile" cx=".5" cy=".5" r=".72"><stop offset=".35" stop-color="#efe6d2" stop-opacity=".1"/><stop offset="1" stop-color="#efe6d2" stop-opacity=".5"/></radialGradient>
    <radialGradient id="t-vignette" cx=".5" cy=".5" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".46"/></radialGradient>`;

  /* Salle : mur, cimaise, fenêtre chaude à gauche, sol. */
  D.salle = () => {
    const m = MONDE, l = m.x1 - m.x0;
    let s = `<rect x="${m.x0}" y="${m.y0}" width="${l}" height="${880 - m.y0}" fill="url(#t-mur)"/>`;
    s += `<rect x="${m.x0}" y="${m.y0}" width="${l}" height="${880 - m.y0}" fill="url(#t-centre)"/>`;
    s += `<circle cx="225" cy="400" r="470" fill="url(#t-halo)" opacity=".2"/>`;
    s += `<rect x="${m.x0}" y="663" width="${l}" height="8" fill="#375b5d" opacity=".55"/>`;
    // fenêtre : cadre sombre, six vitres
    s += `<rect x="92" y="186" width="256" height="426" fill="#2d2317"/>`;
    for (const x of [104, 226]) for (const y of [198, 336, 474]) s += `<rect x="${x}" y="${y}" width="110" height="126" fill="url(#t-vitre)"/>`;
    s += `<rect x="${m.x0}" y="880" width="${l}" height="${m.y1 - 880}" fill="url(#t-sol)"/>`;
    s += `<rect x="${m.x0}" y="878" width="${l}" height="5" fill="#05080b"/>`;
    return s;
  };

  /* Pénombre : un coin de la pièce que la lumière n'atteint pas. À l'arrêt, la copie en couleur de l'objet
     en cause l'ignore (variable --ombre, voir index.html) : l'objet sort de l'ombre. */
  D.penombre = (x, y, rx, ry, force, contour) => {
    const e = `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#t-ombre)" style="opacity:calc(${n(force)} * var(--ombre, 1))"/>`;
    if (!contour) return e;                         // limitée à un contour : l'ombre portée sur un objet qui en sort
    return `<clipPath id="c-penombre"><path d="${M.chemin(contour)}Z"/></clipPath><g clip-path="url(#c-penombre)">${e}</g>`;
  };

  D.halo = (x, y, r, force) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#t-halo)" opacity="${n(force)}"/>`;

  /* Chaise de la maman (derrière elle). */
  D.chaise = x => `<rect x="${x - 82}" y="648" width="22" height="150" rx="6" fill="#1f3a5c"/>` +
    `<rect x="${x - 66}" y="790" width="7" height="94" fill="#081014"/><rect x="${x + 50}" y="790" width="7" height="94" fill="#081014"/>`;

  /* Fauteuil de perfusion, en deux temps : le dossier derrière l'enfant, le reste devant. */
  D.fauteuilDossier = () => `<path d="M504 448L578 762" stroke="url(#t-dossier)" stroke-width="88" stroke-linecap="round"/>`;
  D.fauteuilAssise = () => `<rect x="568" y="796" width="300" height="106" rx="18" fill="url(#t-socle)"/>` +
    `<rect x="556" y="752" width="332" height="50" rx="25" fill="#3f6aa0"/>` +
    `<rect x="760" y="712" width="148" height="25" rx="12.5" fill="#5682b4"/>`;

  /* Potence, poche, chambre compte-gouttes, molette (fermée). `poche` : texte de l'étiquette. */
  D.MOLETTE = { x: 960, y: 598 };
  D.potence = (poche, goutte) => {       // goutte : 0 → 1, chute d'une goutte dans la chambre (absente = perfusion arrêtée)
    const c = '#cfe3ee';
    let s = `<rect x="955" y="207" width="6" height="676" fill="#aeb7be"/><rect x="919" y="204" width="82" height="7" rx="2" fill="#b9c1c7"/><rect x="899" y="879" width="122" height="7" rx="2" fill="#b9c1c7"/>`;
    s += `<rect x="905" y="230" width="110" height="158" rx="20" fill="${c}" opacity=".93"/>`;
    s += `<rect x="913" y="290" width="94" height="92" rx="14" fill="#ecc07a"/>`;
    s += `<rect x="913" y="251" width="94" height="34" rx="5" fill="#fff"/><text x="960" y="273.5" text-anchor="middle" font-size="15" fill="#24316c">${poche}</text>`;
    s += `<rect x="954" y="386" width="12" height="22" fill="${c}"/><rect x="948" y="405" width="24" height="50" rx="7" fill="${c}"/>`;
    s += goutte === undefined ? `<circle cx="960" cy="444" r="4.5" fill="#f2a94e"/>` : `<circle cx="960" cy="${n(413 + 34 * goutte * goutte)}" r="${n(4.6 - 1.4 * goutte)}" fill="#f2a94e"/><rect x="951" y="445" width="18" height="7" rx="3" fill="#f2a94e"/>`;
    return s;
  };
  /* Tubulure de la chambre jusqu'à la main de l'enfant ; `ecart` la fait osciller un peu. */
  D.tubulure = (main, ecart) => {
    const e = ecart || 0;
    return `<path d="M960 455L960 640C${n(959 + e * 0.6)} ${n(722 + e * 0.3)} ${n(868 + e)} ${n(716)} ${n(main[0] + 6)} ${n(main[1] - 2)}" fill="none" stroke="#cfe3ee" stroke-width="4.2" stroke-linecap="round" opacity=".95"/>`;
  };
  D.molette = roue => {                  // roue : position de la roulette, de −9 (ouverte) à 12 (fermée, par défaut)
    const m = D.MOLETTE, yr = m.y + (roue === undefined ? 12 : roue);
    return `<rect x="${m.x - 13}" y="${m.y - 28}" width="26" height="56" rx="7" fill="#f2f5f7"/>` +
      `<path d="M${m.x - 4} ${m.y - 19}h8l-2 36h-4z" fill="#b9c6d0"/>` +
      `<circle cx="${m.x}" cy="${n(yr)}" r="10" fill="#4f79ad"/><circle cx="${m.x}" cy="${n(yr)}" r="3.4" fill="#e6edf2"/>`;
  };

  /* Table de soins avec son présentoir à documents, en deux temps : pieds et présentoir, puis plateau (devant la pile). */
  D.tablePieds = () => {
    let s = `<rect x="1292" y="739" width="9" height="158" fill="#0e191d"/><rect x="1619" y="739" width="9" height="158" fill="#0e191d"/>`;
    s += `<rect x="1292" y="826" width="336" height="8" fill="#223a40"/>`;
    s += `<circle cx="1296" cy="899" r="9" fill="#070d10"/><circle cx="1624" cy="899" r="9" fill="#070d10"/>`;
    s += `<path d="M1332 716L1344 452Q1345 440 1357 440L1585 440Q1597 440 1598 452L1610 716Z" fill="#182d33" stroke="#2c484e" stroke-width="2"/>`;
    return s;
  };
  D.tablePlateau = () => `<rect x="1284" y="727" width="352" height="12" fill="#33525a"/><rect x="1268" y="714" width="384" height="14" rx="4" fill="#5d7f86"/>`;

  /* Trait d'écriture illisible (comme sur la feuille volante de l'original). */
  function gribouillis(x, y, l, graine) {
    let d = `M${x} ${y}`, cx = x, k = graine * 7.3;
    const pas = 11;
    for (let i = 0; cx < x + l - pas; i++) {
      const h = 3 + 3.2 * Math.abs(Math.sin(k + i * 1.9));
      d += `q${pas / 2} ${n((i % 2 ? 1 : -1) * h * 2)} ${pas} ${n(Math.sin(k + i) * 1.5)}`; cx += pas;
    }
    return d;
  }
  /* Feuille de papier centrée en (x, y), tournée de `angle` degrés.
     o.lignes : texte manuscrit (encre rouge) ; o.gribouillis : [premier y, nombre] ; o.teinte. */
  D.feuille = (x, y, l, h, angle, o) => {
    o = o || {};
    let s = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})">`;
    s += `<rect x="${-l / 2 + 3}" y="${-h / 2 + 4}" width="${l}" height="${h}" fill="#000" opacity=".28"/>`;
    s += `<rect x="${-l / 2}" y="${-h / 2}" width="${l}" height="${h}" fill="${o.teinte || '#f1ead8'}"/>`;
    // texte manuscrit ; o.ecrit (0 → 1) le fait apparaître lettre après lettre, comme écrit à la main
    const corps = o.corps || 21.5, pas = o.interligne || 30, y0 = -h / 2 + (o.haut || 43), nl = o.lignes ? o.lignes.length : 0;
    if (o.lignes) o.lignes.forEach((t, i) => {
      const k = o.ecrit === undefined ? 1 : Math.min(1, Math.max(0, o.ecrit * nl - i)); if (k <= 0) return;
      const w = M.mesure(t, corps, true), id = 'c-ecrit-' + (o.graine || 0) + '-' + i;
      if (k < 1) s += `<clipPath id="${id}"><rect x="${-l / 2}" y="${y0 + i * pas - corps}" width="${n(17 + w * k)}" height="${corps * 1.5}"/></clipPath>`;
      s += `<text x="${-l / 2 + 17}" y="${y0 + i * pas}" font-size="${corps}" font-style="italic" fill="#c0262b"${k < 1 ? ` clip-path="url(#${id})"` : ''}>${t}</text>`;
      if (i === 0 && k >= 1) s += `<path d="M${-l / 2 + 17} ${y0 + 7}h${n(w)}" stroke="#c0262b" stroke-width="2.2" stroke-linecap="round"/>`;
    });
    if (o.gribouillis) for (let i = 0; i < o.gribouillis[1]; i++)
      s += `<path d="${gribouillis(-l / 2 + 20, -h / 2 + o.gribouillis[0] + i * 27, l - 44 - (i % 3) * 22, (o.graine || 1) + i)}" fill="none" stroke="#24316c" stroke-width="2.4" stroke-linecap="round" opacity="${o.encre || 0.85}"/>`;
    return s + '</g>';
  };
  /* Point où en est l'écriture sur une feuille (repère de la feuille, avant rotation) : pour y poser le stylo. */
  D.plume = (l, h, o) => {
    const nl = o.lignes.length, e = Math.min(0.9999, Math.max(0, o.ecrit)) * nl, i = Math.floor(e), corps = o.corps || 21.5;
    return [-l / 2 + 17 + M.mesure(o.lignes[i], corps, true) * (e - i), -h / 2 + (o.haut || 43) + i * (o.interligne || 30) - corps * 0.3];
  };

  /* Pastille claire (constante, consigne) : apparaît en grandissant. */
  D.pastille = (x, y, texte, echelle, opacite) => {
    const w = M.mesure(texte, 32) + 54;
    return `<g transform="translate(${n(x + w / 2)} ${y + 30}) scale(${n(echelle)}) translate(${n(-(x + w / 2))} ${-(y + 30)})" opacity="${n(opacite)}">` +
      `<rect x="${x}" y="${y}" width="${n(w)}" height="60" rx="30" fill="url(#t-bulle)"/><text x="${x + 27}" y="${y + 41.5}" font-size="32" fill="#24406a">${texte}</text></g>`;
  };

  /* Voile d'un retour en arrière : l'image pâlit, surtout sur les bords. Rougeur : halo rouge sur un visage. */
  D.voile = force => `<rect x="${MONDE.x0}" y="${MONDE.y0}" width="${MONDE.x1 - MONDE.x0}" height="${MONDE.y1 - MONDE.y0}" fill="#d9ccb0" opacity="${n(0.13 * force)}"/>` +
    `<rect x="${MONDE.x0}" y="${MONDE.y0}" width="${MONDE.x1 - MONDE.x0}" height="${MONDE.y1 - MONDE.y0}" fill="url(#t-voile)" opacity="${n(force)}"/>`;
  D.rougeur = (c, r, force) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="url(#t-rougeur)" opacity="${n(force)}"/>`;

  /* Les quatre coins d'une feuille (pour donner son contour au module d'arrêt). */
  D.coins = (x, y, l, h, angle) => {
    const a = M.rad(angle), c = Math.cos(a), s = Math.sin(a);
    return [[-l / 2, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [-l / 2, h / 2]].map(p => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c]);
  };

  /* Bulle de parole : rectangle arrondi et pointe ; apparaît en grandissant depuis la pointe. */
  D.bulle = (x, y, l, h, lignes, pointe, echelle, opacite) => {
    const r = 30, bx = Math.min(Math.max(pointe[0] + 26, x + r + 10), x + l - r - 70);
    let s = `<g transform="translate(${n(pointe[0])} ${n(pointe[1])}) scale(${n(echelle)}) translate(${n(-pointe[0])} ${n(-pointe[1])})" opacity="${n(opacite)}">`;
    s += `<path d="M${x + r} ${y}H${x + l - r}Q${x + l} ${y} ${x + l} ${y + r}V${y + h - r}Q${x + l} ${y + h} ${x + l - r} ${y + h}H${bx + 62}L${pointe[0]} ${pointe[1]}L${bx} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z" fill="url(#t-bulle)"/>`;
    const i0 = y + h / 2 - (lignes.length - 1) * 23 + 13;
    lignes.forEach((t, i) => { s += `<text x="${x + l / 2}" y="${i0 + i * 46}" text-anchor="middle" font-size="36" fill="#22313a">${t}</text>`; });
    return s + '</g>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
