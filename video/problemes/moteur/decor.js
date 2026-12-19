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

  /* Mur, cimaise et sol : la base de tous les lieux. Fenêtre chaude (cadre sombre, six vitres, lueur). */
  D.mur = () => {
    const m = MONDE, l = m.x1 - m.x0;
    return `<rect x="${m.x0}" y="${m.y0}" width="${l}" height="${880 - m.y0}" fill="url(#t-mur)"/>` +
      `<rect x="${m.x0}" y="${m.y0}" width="${l}" height="${880 - m.y0}" fill="url(#t-centre)"/>` +
      `<rect x="${m.x0}" y="663" width="${l}" height="8" fill="#375b5d" opacity=".55"/>` +
      `<rect x="${m.x0}" y="880" width="${l}" height="${m.y1 - 880}" fill="url(#t-sol)"/><rect x="${m.x0}" y="878" width="${l}" height="5" fill="#05080b"/>`;
  };
  D.fenetre = (x, y) => {
    let s = `<circle cx="${x + 133}" cy="${y + 214}" r="470" fill="url(#t-halo)" opacity=".2"/><rect x="${x}" y="${y}" width="256" height="426" fill="#2d2317"/>`;
    for (const dx of [12, 134]) for (const dy of [12, 150, 288]) s += `<rect x="${x + dx}" y="${y + dy}" width="110" height="126" fill="url(#t-vitre)"/>`;
    return s;
  };
  /* Les lieux (décor fixe d'une scène : `fond`). */
  D.salle = () => D.mur() + D.fenetre(92, 186);                                  // salle de perfusion
  D.couloir = panneau => {                                                         // couloir : portes au fond, panneau au mur
    let s = D.mur() + D.fenetre(-60, 186);
    for (const x of [470, 1560]) s += `<rect x="${x - 12}" y="288" width="234" height="594" fill="#0b1519"/><rect x="${x}" y="300" width="210" height="580" fill="#3f6168"/><rect x="${x + 22}" y="330" width="166" height="250" rx="6" fill="#36555c"/><circle cx="${x + 182}" cy="620" r="8" fill="#c9a877"/>`;
    return s + (panneau ? D.panneau(860, 250, panneau) : '');
  };
  D.accueil = () => D.mur() + D.fenetre(92, 186) + D.bureau(1180, 520);            // accueil : un bureau à droite
  D.archives = () => D.mur() + D.rayonnages(120, 1800);
  D.salleAttente = () => D.mur() + D.fenetre(92, 186);                             // ajouter D.chaise(x) et D.horlogeMurale() dans la scène
  D.uni = couleur => `<rect x="${MONDE.x0}" y="${MONDE.y0}" width="${MONDE.x1 - MONDE.x0}" height="${MONDE.y1 - MONDE.y0}" fill="${couleur || '#090a0f'}"/>`;

  /* Panneau mural (croix rouge et texte), comme sur la porte de l'original. */
  D.panneau = (x, y, texte) => {
    const w = M.mesure(texte, 34) + 112;
    return `<rect x="${x}" y="${y}" width="${n(w)}" height="76" rx="10" fill="#cdd1d5"/><rect x="${x + 22}" y="${y + 31}" width="36" height="14" fill="#cd322e"/><rect x="${x + 33}" y="${y + 20}" width="14" height="36" fill="#cd322e"/>` +
      `<text x="${x + 78}" y="${y + 50}" font-size="34" fill="#2a3a44">${texte}</text>`;
  };
  /* Bureau : ce qui est dessiné AVANT lui passe derrière (une feuille qui glisse derrière le bureau). */
  D.bureau = (x, l) => `<rect x="${x}" y="702" width="${l}" height="196" rx="6" fill="#2a4a50"/><rect x="${x + 14}" y="716" width="${l - 28}" height="168" fill="#24414a"/><rect x="${x - 14}" y="688" width="${l + 28}" height="16" rx="5" fill="#5d7f86"/>`;

  /* Porte vitrée, en deux temps : porteFond(x), puis ce qui est derrière la vitre (le médecin), puis porteDevant(x, texte, ouverture).
     ouverture : 0 fermée → 1 entrouverte (le battant se replie vers ses gonds, à gauche). Vitre : x + 40 à x + 260, y = 300 à 600. */
  D.porteFond = x => `<rect x="${x - 14}" y="248" width="328" height="634" fill="#0b1519"/><rect x="${x}" y="262" width="300" height="618" fill="#3a3b31"/>` + D.halo(x + 150, 430, 260, 0.5);
  D.porteDevant = (x, texte, ouverture) => {
    const k = 1 - 0.55 * (ouverture || 0), w = M.mesure(texte || '', 28) + 44;
    let s = `<g transform="translate(${x} 0) scale(${n(k)} 1)"><rect x="40" y="300" width="220" height="300" fill="#9ca17f" opacity=".3"/><path d="M52 590L140 310h36L88 590Z" fill="#fff" opacity=".07"/>` +
      `<path fill-rule="evenodd" d="M0 262h300v618h-300ZM40 300v300h220v-300Z" fill="#4d7279"/><rect x="34" y="294" width="232" height="312" fill="none" stroke="#3b5a60" stroke-width="6"/><rect x="262" y="640" width="14" height="46" rx="7" fill="#c9a877"/></g>`;
    s += `<rect x="${x - 14}" y="880" width="328" height="60" fill="#0a1011"/>`;       // le sol devant la porte cache les pieds de qui est derrière
    if (texte) s += `<rect x="${n(x + 150 - w / 2)}" y="176" width="${n(w)}" height="56" rx="8" fill="#cdd1d5"/><text x="${x + 150}" y="214" text-anchor="middle" font-size="28" fill="#2a3a44">${texte}</text>`;
    return s;
  };

  /* Ce qui est derrière la porte vitrée (posée en x) ne déborde pas de son ouverture. */
  D.derriereVitre = (x, svg) => `<clipPath id="c-vitre-${x}"><rect x="${x}" y="262" width="300" height="618"/></clipPath><g clip-path="url(#c-vitre-${x})">${svg}</g>`;

  /* Rayonnages d'archives garnis de dossiers (tirage fixe). dossierEpais : chemise bourrée de feuilles. cascade : n feuilles qui tombent depuis (x, y), t secondes après le début. */
  D.rayonnages = (x0, x1) => {
    const teintes = ['#c9a877', '#b0905f', '#5d7f86', '#6d4064', '#486a8f', '#9aa2aa', '#a37752', '#3f6168'];
    let s = '', g = 7;
    const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
    for (const y of [330, 480, 630, 780]) {
      for (let x = x0 + 22; x < x1 - 40;) {
        const w = 16 + alea() * 20, h = 84 + alea() * 40, pen = alea() < 0.12 ? (alea() - 0.5) * 22 : 0;
        if (alea() < 0.1) { x += 30 + alea() * 50; continue; }
        s += `<rect x="${n(x)}" y="${n(y - h)}" width="${n(w)}" height="${n(h)}" rx="2" fill="${teintes[Math.floor(alea() * teintes.length)]}" opacity=".82" transform="rotate(${n(pen)} ${n(x)} ${y})"/>`;
        x += w + 3;
      }
      s += `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="12" fill="#223a40"/>`;
    }
    for (let x = x0; x <= x1; x += (x1 - x0) / 4) s += `<rect x="${n(x - 6)}" y="200" width="12" height="682" fill="#0e191d"/>`;
    return s + `<rect x="${MONDE.x0}" y="${MONDE.y0}" width="${MONDE.x1 - MONDE.x0}" height="${880 - MONDE.y0}" fill="#07151a" opacity=".3"/>`;
  };
  D.dossierEpais = (x, y, angle) => {
    let s = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle || 0)})"><rect x="-80" y="-104" width="160" height="208" rx="5" fill="#b0905f"/>`;
    for (let i = 0; i < 7; i++) s += `<rect x="${-70 + i * 3}" y="${-112 + i * 3}" width="150" height="196" fill="${i % 2 ? '#f1ead8' : '#e2dbc8'}" transform="rotate(${(i % 3 - 1) * 2.5})"/>`;
    return s + `<rect x="-58" y="-90" width="156" height="204" rx="5" fill="#c9a877"/><rect x="-36" y="-52" width="92" height="34" rx="3" fill="#f1ead8"/><path d="M-26 -35h70" stroke="#24316c" stroke-width="3" stroke-linecap="round"/></g>`;
  };
  D.cascade = (x, y, t, nb) => {
    let s = '';
    for (let i = 0; i < nb; i++) {
      const u = t - i * 0.07; if (u <= 0) continue;
      const dir = i % 2 ? 1 : -1, chute = Math.min(880 - 14 - i % 3 * 5, y + 760 * u * u), pose = y + 760 * u * u >= 880 - 14 - i % 3 * 5;
      const px = x + dir * (26 + i * 15) * Math.min(1, u * 1.3) + (pose ? 0 : 16 * Math.sin(u * 6 + i)), rot = pose ? dir * (4 + i * 3) : (i * 37 % 60 - 30) + dir * 240 * u;
      s += `<g transform="translate(${n(px)} ${n(chute)}) rotate(${n(rot)}) scale(1 ${pose ? 0.22 : 1})"><rect x="-44" y="-58" width="88" height="116" fill="${i % 2 ? '#f1ead8' : '#e7e0cd'}"/><path d="M-30 -34h52M-30 -16h60M-30 2h40" stroke="#24316c" stroke-width="2.4" stroke-linecap="round" opacity=".6"/></g>`;
    }
    return s;
  };

  /* Horloge murale : on lui donne l'heure (décimales admises pour la faire tourner). */
  D.horlogeMurale = (x, y, heures, minutes) => {
    let s = `<circle cx="${x}" cy="${y}" r="70" fill="#0b1519"/><circle cx="${x}" cy="${y}" r="62" fill="#f1ead8"/>`;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += `<path d="M${n(x + 50 * Math.sin(a))} ${n(y - 50 * Math.cos(a))}L${n(x + 57 * Math.sin(a))} ${n(y - 57 * Math.cos(a))}" stroke="#22313a" stroke-width="${i % 3 ? 3 : 5}" stroke-linecap="round"/>`; }
    const am = minutes * 6, ah = (heures % 12) * 30 + minutes * 0.5;
    return s + `<path d="M${x} ${y}v-30" stroke="#22313a" stroke-width="7" stroke-linecap="round" transform="rotate(${n(ah)} ${x} ${y})"/><path d="M${x} ${y}v-46" stroke="#22313a" stroke-width="4.5" stroke-linecap="round" transform="rotate(${n(am)} ${x} ${y})"/><circle cx="${x}" cy="${y}" r="5" fill="#cd322e"/>`;
  };
  /* Balance : plateau au sol (dessus à y = 872), colonne et afficheur ; `texte` = ce que montre l'afficheur. */
  D.balance = (x, texte) => `<rect x="${x + 64}" y="548" width="12" height="330" fill="#9aa2aa"/><rect x="${x + 10}" y="486" width="124" height="70" rx="10" fill="#0b1519"/><rect x="${x + 18}" y="494" width="108" height="54" rx="6" fill="#12303a"/>` +
    `<text x="${x + 72}" y="532" text-anchor="middle" font-size="30" fill="#bfeee0">${texte || ''}</text><rect x="${x - 84}" y="872" width="168" height="12" rx="4" fill="#cdd1d5"/><rect x="${x - 76}" y="884" width="152" height="14" rx="5" fill="#9aa2aa"/>`;
  /* Chariot de soins (plateau à y = 690). Tube de prélèvement : bouchon violet, étiquette `texte`, plein ou vide ; centré en (x, y). */
  D.chariot = x => `<rect x="${x - 100}" y="700" width="8" height="188" fill="#0e191d"/><rect x="${x + 92}" y="700" width="8" height="188" fill="#0e191d"/><rect x="${x - 104}" y="800" width="208" height="8" fill="#5d6a72"/>` +
    `<circle cx="${x - 96}" cy="894" r="9" fill="#070d10"/><circle cx="${x + 96}" cy="894" r="9" fill="#070d10"/><rect x="${x - 112}" y="688" width="224" height="13" rx="4" fill="#9aa2aa"/>`;
  D.tube = (x, y, texte, plein, echelle) => {
    const w = texte ? M.mesure(texte, 22) + 28 : 0;
    return `<g transform="translate(${n(x)} ${n(y)}) scale(${echelle || 1})"><rect x="-10" y="-46" width="20" height="94" rx="10" fill="#e9f1f5"/>${plein ? '<rect x="-6.5" y="-12" width="13" height="56" rx="6.5" fill="#b3262b"/>' : ''}` +
      `<rect x="-12" y="-58" width="24" height="18" rx="4" fill="#6d4064"/>${texte ? `<path d="M10 -6h14" stroke="#f4f6f7" stroke-width="3"/><rect x="22" y="-26" width="${n(w)}" height="40" rx="7" fill="#f4f6f7"/><text x="36" y="2" font-size="22" fill="#2a3a44">${texte}</text>` : ''}</g>`;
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

  /* Bureau du dossier (façade fermée, comme D.bureau) avec son présentoir à documents, en deux temps : façade et présentoir, puis plateau (devant la pile). */
  D.tablePieds = () => `<rect x="1288" y="736" width="344" height="162" rx="5" fill="#2a4a50"/><rect x="1300" y="748" width="320" height="138" fill="#24414a"/>` +
    `<path d="M1332 716L1344 452Q1345 440 1357 440L1585 440Q1597 440 1598 452L1610 716Z" fill="#182d33" stroke="#2c484e" stroke-width="2"/>`;
  D.tablePlateau = () => `<rect x="1284" y="727" width="352" height="12" fill="#33525a"/><rect x="1268" y="714" width="384" height="14" rx="4" fill="#5d7f86"/>`;

  /* Le même poste, tout fait, pour les scènes qui suivent la 7 dans la salle : bureau, présentoir, dossier, et la feuille retrouvée (`lignes`). */
  D.posteDossier = lignes => {
    let s = D.tablePieds();
    for (const d of [[1508, 582, 8, '#ded7c4', 5], [1436, 588, -6, '#e7e0cd', 11], [1476, 594, 2, '#e2dbc8', 7]]) s += D.feuille(d[0], d[1], 210, 272, d[2], { teinte: d[3], gribouillis: [40, 5], graine: d[4], encre: 0.55 });
    if (lignes) s += D.feuille(1452, 600, 210, 272, -2, { lignes, corps: 20, interligne: 27, haut: 40, graine: 72 });
    return s + D.feuille(1456, 703, 285, 54, 1.5, { teinte: '#c9a877' }) + D.tablePlateau();
  };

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
     o.lignes : texte manuscrit (encre rouge, ou o.couleur ; o.corps, o.interligne, o.haut ; o.ecrit 0 → 1 pour l'écrire
     à vue ; o.souligne: false) ; o.gribouillis : [premier y, nombre] d'écriture illisible ; o.teinte du papier. */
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
      s += `<text x="${-l / 2 + 17}" y="${y0 + i * pas}" font-size="${corps}" font-style="italic" fill="${o.couleur || '#c0262b'}"${k < 1 ? ` clip-path="url(#${id})"` : ''}>${t}</text>`;
      if (i === 0 && k >= 1 && o.souligne !== false) s += `<path d="M${-l / 2 + 17} ${y0 + 7}h${n(w)}" stroke="${o.couleur || '#c0262b'}" stroke-width="2.2" stroke-linecap="round"/>`;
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

  /* ================= gros plans plein écran (sur le modèle de celui de la scène 7) =================
     grosPlan() pose le fond (un bureau sombre) ; on dessine dessus un document agrandi et, au besoin, mainGrosPlan().
     Tous se centrent en (cx, cy) et se grossissent par k. */
  D.miroir = (x, svg) => `<g transform="translate(${2 * x} 0) scale(-1 1)">${svg}</g>`;                           // retourner un dessin autour de la verticale x (personnage assis tourné vers la gauche)
  D.decale = (dx, dy, svg) => `<g transform="translate(${dx} ${dy})">${svg}</g>`;                           // déplacer un élément (second fauteuil…)
  D.agrandi = (cx, cy, k, svg) => `<g transform="translate(${cx} ${cy}) scale(${k})">${svg}</g>`;            // grossir un élément dessiné autour de (0, 0)
  D.grosPlan = () => D.uni('#131d20') + D.halo(960, 500, 780, 0.28);
  D.riche = texte => texte.split('**').map((m, i) => i % 2 ? `<tspan fill="#fd9737">${m}</tspan>` : m).join('');

  /* Agenda papier : o.jour, o.lignes [{ heure, lieu, noms: [..] }] (7 au plus), o.surligne (rang d'une ligne à réchauffer). */
  const AG = { l: 560, h: 700, tete: 92, pas: 84 };
  D.agenda = (cx, cy, k, o) => {
    let s = `<g transform="translate(${n(cx)} ${n(cy)}) scale(${n(k)})"><rect x="${-AG.l / 2 + 5}" y="${-AG.h / 2 + 7}" width="${AG.l}" height="${AG.h}" fill="#000" opacity=".3"/><rect x="${-AG.l / 2}" y="${-AG.h / 2}" width="${AG.l}" height="${AG.h}" fill="#f1ead8"/>`;
    for (let y = -AG.h / 2 + 34; y < AG.h / 2 - 20; y += 44) s += `<circle cx="${-AG.l / 2 + 22}" cy="${y}" r="7" fill="#131d20"/>`;
    s += `<text x="${-AG.l / 2 + 60}" y="${-AG.h / 2 + 62}" font-size="40" fill="#2a3a44">${o.jour || ''}</text><path d="M${-AG.l / 2 + 50} ${-AG.h / 2 + AG.tete}H${AG.l / 2 - 20}" stroke="#2a3a44" stroke-width="3"/>`;
    (o.lignes || []).forEach((r, i) => {
      const y = -AG.h / 2 + AG.tete + i * AG.pas;
      if (o.surligne === i) s += `<rect x="${-AG.l / 2 + 46}" y="${y + 3}" width="${AG.l - 62}" height="${AG.pas - 6}" fill="#fb9a32" opacity=".22"/>`;
      s += `<text x="${-AG.l / 2 + 60}" y="${y + 36}" font-size="26" fill="#2a3a44">${r.heure || ''}</text><text x="${-AG.l / 2 + 60}" y="${y + 64}" font-size="18" fill="#5d6a72">${r.lieu || ''}</text>`;
      (r.noms || []).forEach((nom, j) => { s += `<text x="${-AG.l / 2 + 250}" y="${y + (r.noms.length > 1 ? 34 + j * 36 : 50)}" font-size="29" font-style="italic" fill="#24316c">${nom}</text>`; });
      s += `<path d="M${-AG.l / 2 + 50} ${y + AG.pas}H${AG.l / 2 - 20}" stroke="#b9b29f" stroke-width="2"/>`;
    });
    return s + '</g>';
  };
  /* Rectangle (repère du monde) de la ligne i de l'agenda : pour l'objet en cause, ou pour y poser le doigt. */
  D.agendaLigne = (cx, cy, k, i) => ({ x: cx + (-AG.l / 2 + 46) * k, y: cy + (-AG.h / 2 + AG.tete + i * AG.pas) * k, l: (AG.l - 62) * k, h: AG.pas * k });

  /* Registre ouvert en double page (1100 × 640). o.page : numéro de la page de gauche ; o.tourne 0 → 1 : la page de droite se tourne. */
  function pageRegistre(num) {
    let s = `<rect width="550" height="640" fill="${num % 2 ? '#f1ead8' : '#ece5d2'}"/><rect width="550" height="54" fill="#d9d1bb"/><text x="${num % 2 ? 505 : 24}" y="624" font-size="18" fill="#5d6a72">${num}</text>`;
    for (const x of [96, 236, 356, 456]) s += `<path d="M${x} 0V600" stroke="#b9b29f" stroke-width="2"/>`;
    for (let i = 0; i < 12; i++) {
      const y = 54 + (i + 1) * 45; s += `<path d="M0 ${y}H550" stroke="#c9c2ad" stroke-width="1.5"/>`;
      [10, 106, 246, 366].forEach((x, c) => { if ((num * 7 + i * 3 + c * 5) % 4) s += `<path d="${gribouillis(x + 6, y - 15, [70, 110, 90, 70][c] - (i + c + num) % 3 * 14, num * 13 + i * 4 + c)}" fill="none" stroke="#24316c" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`; });
    }
    return s;
  }
  D.registre = (cx, cy, k, o) => {
    o = o || {}; const p = o.page || 2, u = o.tourne || 0;
    let s = `<g transform="translate(${n(cx)} ${n(cy)}) scale(${n(k)})"><rect x="-566" y="-330" width="1132" height="668" rx="10" fill="#5a2a33"/>`;
    s += `<g transform="translate(-550 -320)">${pageRegistre(p)}</g><g transform="translate(0 -320)">${pageRegistre(u > 0 ? p + 3 : p + 1)}</g>`;
    if (u > 0 && u < 0.5) s += `<g transform="translate(0 -320) scale(${n(1 - 2 * u)} 1)">${pageRegistre(p + 1)}</g>`;
    if (u >= 0.5) s += `<g transform="scale(${n(2 * u - 1)} 1) translate(-550 -320)">${pageRegistre(p + 2)}</g>`;
    return s + `<path d="M0 -320V320" stroke="#000" stroke-width="5" opacity=".28"/></g>`;
  };

  /* Main en gros plan, pointe en (px, py) : un doigt qui suit une ligne, ou un stylo (o.stylo = couleur de l'encre). */
  D.mainGrosPlan = (px, py, o) => {
    o = o || {};
    let s = `<g transform="translate(${n(px)} ${n(py)})"><path d="M96 62L640 420" stroke="#fb9a32" stroke-width="70" stroke-linecap="round" transform="translate(-7 -4)"/><path d="M96 62L640 420" stroke="#060606" stroke-width="70" stroke-linecap="round"/>`;
    if (o.stylo) s += `<g transform="rotate(38)"><rect x="-7.5" y="-186" width="15" height="168" rx="7.5" fill="${o.stylo}"/><path d="M-7.5 -20L0 0L7.5 -20Z" fill="#2a1416"/></g>`;
    else s += `<path d="M9 7L80 48" stroke="#fb9a32" stroke-width="32" stroke-linecap="round" transform="translate(-6 -4)"/><path d="M9 7L80 48" stroke="#060606" stroke-width="32" stroke-linecap="round"/>`;
    return s + `<ellipse cx="62" cy="30" rx="58" ry="42" fill="#fb9a32" transform="rotate(34 62 30) translate(-7 -4)"/><ellipse cx="62" cy="30" rx="58" ry="42" fill="#060606" transform="rotate(34 62 30)"/></g>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
