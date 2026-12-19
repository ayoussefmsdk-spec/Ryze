/* =====================================================================
   ÉCRAN 9 — « Un problème, une réponse »   (style « Le couloir », prototype hdj-film.html)

   Ce que l'on voit, appui par appui (max : 3) :
     arrivée  Youssef (à gauche) et Ahmed (à droite) face à face devant le mur vide ;
              le sous-titre « Un problème, une réponse. » sert de titre et reste jusqu'au bout ;
     appui 1  paires 1 et 2 ;   appui 2  paires 3 et 4 ;   appui 3  paires 5 et 6.
              Pour chaque paire : Youssef lève le bras, un « ? » passe au-dessus de lui et l'étiquette
              rouge « ✕ » du problème glisse de son côté ; une flèche se trace ; Ahmed lève le bras,
              une ampoule s'allume au-dessus de lui et la réponse verte « ✓ » vient se poser en face.
              Deux paires par appui, la seconde 1,25 s après la première (2,6 s en tout).

   OÙ COLLER (trois morceaux, rien à changer dans le moteur) :
     A. le bloc CSS ci-dessous       → dans <style>, avec les blocs des autres écrans
                                        (avant « @media (prefers-reduced-motion… ») ;
     B. les fonctions JavaScript     → avec les autres fonctions de dessin (avant « entre deux écrans ») ;
     C. la ligne de la liste ECRANS  → à la neuvième place.

   DE QUOI IL DÉPEND (tout existe déjà dans le prototype) :
     personnages youssef() et ahmed(), du fichier personnages-equipe.js (à coller avant, après adam()) ;
     outils      T, trace, tremble, halo, centre, n, $, couleur OR ;
     dégradés    g-halo (le vert « g-vert9 » est défini dans l'écran lui-même) ;
     classes     ap, glisse, trace, bras / pres / leve (le geste de l'écran 6) ;
     moteur      data-s / classe « on », et « st.dataset.e » (l'étape en cours, posée par appliquer()).
   L'écran ne suppose pas sa place dans la liste : pas9 retrouve sa station par l'élément #p9-y.

   LES PERSONNAGES : ce sont ceux de personnages-equipe.js, appelés à la fin de ecran9() avec les identifiants
   « p9-y » et « p9-a » ; pas9 lève leur bras de classe « bras pres » (le geste de l'écran 6).

   Identifiants créés : p9-y, p9-a, q9, i9, g-vert9.   Classes créées : glisse9, signe9, joue9.
   Largeurs des étiquettes : mesurées en Inter gras de 34 px et notées dans PAIRES9 (à remesurer si un texte change).
   ===================================================================== */

/* ===== A. CSS — début =====
.glisse9{transform:translateX(44px);transition:opacity .2s,transform .2s}
.glisse9.on{transform:none;transition:opacity .27s ease var(--d,0s),transform .55s cubic-bezier(.3,1.6,.45,1) var(--d,0s)}
.signe9{opacity:0;transform-box:fill-box;transform-origin:50% 100%}
.signe9.joue9{animation:signe9 1.25s ease-out both}
@keyframes signe9{0%{opacity:0;transform:translateY(14px) scale(.5)}18%{opacity:1;transform:scale(1.08)}30%{transform:none}72%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-16px)}}
@media (prefers-reduced-motion:reduce){.signe9.joue9{animation:none}}
===== A. CSS — fin ===== */

/* ===== B. JavaScript — début ===== */
/* ------------------------------------------------------------------ écran 9 : un problème, une réponse */
/* Six paires : [lignes du problème, largeur du texte, lignes de la réponse, largeur du texte] (Inter gras 34 px). */
const PAIRES9 = [
  [['Planning tenu à la main'], 382, ['Un planning des fauteuils,', 'sans double réservation'], 432],
  [['Information dispersée'], 366, ['Un seul dossier par enfant'], 435],
  [['Dose recalculée à la main'], 420, ['La dose calculée au poids du jour'], 550],
  [['Informations critiques invisibles'], 532, ['Une alerte avant chaque séance'], 532],
  [['Contrôles oubliés'], 291, ['Chaque contrôle planifié et rappelé'], 581],
  [['Aucun document pour la famille'], 527, ['Un carnet en français et en arabe'], 549],
];
/* Une étiquette (celle de l'écran 5), rouge « ✕ » ou verte « ✓ », centrée en hauteur sur yc. */
function etiquette9(x, yc, W, lignes, vert, etape, d) {
  const H = lignes.length * 44 + 22, y = yc - H / 2;
  let g = `<g class="ap ${vert ? 'glisse9' : 'glisse'}" data-s="${etape}" style="--d:${d}s">`;
  if (vert) g += `<ellipse cx="${n(x + W / 2)}" cy="${yc}" rx="${n(W * .62)}" ry="${H + 34}" fill="url(#g-vert9)"/>`;
  g += `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${Math.min(32, H / 2)}" fill="${vert ? '#0a1d14' : '#1e0b09'}" fill-opacity=".93" stroke="${vert ? '#2fb37a' : '#dc3732'}" stroke-width="3"/><circle cx="${x + 40}" cy="${yc}" r="20" fill="${vert ? '#2fb37a' : '#df3632'}"/>`;
  g += vert ? trace(`M${x + 30} ${yc + 1}l7.5 8l13.5 -17`, { f: '#fff', w: 5, d: n(d + .3), t: .3 }) : `<path d="M${x + 32} ${yc - 8}l16 16m0 -16l-16 16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
  lignes.forEach((l, i) => { g += T(x + 76, y + 44 + i * 44, 34, l); });
  return g + '</g>';
}
function ecran9() {
  const XA = 884, XB = 960;                                    // la couture : les problèmes finissent en XA, les réponses commencent en XB
  let s = `<defs><radialGradient id="g-vert9"><stop offset="0" stop-color="#2fb37a" stop-opacity=".42"/><stop offset=".5" stop-color="#2fb37a" stop-opacity=".14"/><stop offset="1" stop-color="#2fb37a" stop-opacity="0"/></radialGradient></defs>`;
  s += centre() + halo(960, 400, 900, .08);
  PAIRES9.forEach((P9, r) => {
    const etape = 1 + (r >> 1), b = (r % 2) * 1.25, yc = 160 + r * 108, Wa = P9[1] + 112, Wb = P9[3] + 112;
    s += etiquette9(XA - Wa, yc, Wa, P9[0], false, etape, b);
    s += trace(tremble([[XA + 10, yc], [XB - 20, yc + 1]], 1.5, 90 + r) + `M${XB - 26} ${yc - 12}L${XB - 9} ${yc + 1}L${XB - 26} ${yc + 13}`, { s: etape, d: n(b + .5), t: .3, w: 5 });
    s += etiquette9(XB, yc, Wb, P9[2], true, etape, n(b + .75));
  });
  // ce qui passe au-dessus des têtes : la question de l'un, l'idée de l'autre
  s += `<g class="signe9" id="q9">${T(122, 352, 84, '?', { a: 'middle', c: 'main', f: '#ff6b62' })}</g>`;
  s += `<g class="signe9" id="i9"><g transform="translate(1796 318)" fill="none" stroke="${OR}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M-13 8a21 21 0 1 1 26 0q-5 5 -5 12h-16q0 -7 -5 -12z" fill="#ffd27a"/><path d="M-7 29h14M-4 37h8M0 -38v-10M-30 -22l-9 -6M30 -22l9 -6M-38 2h-10M38 2h10"/></g></g>`;
  s += halo(120, 520, 320, .1) + halo(1800, 520, 320, .1);
  s += youssef(120, .9, [7, -3], { id: 'p9-y', dc: -.6, ry: -3 }) + ahmed(1800, -.9, [-7, -3], { id: 'p9-a', dc: -2.2, ry: -3 });
  return s;
}
/* Les gestes : en avançant seulement, Youssef pose chaque problème, Ahmed chaque réponse. */
function pas9(k, avant, sec) {
  const st = $('p9-y').closest('svg'), signes = [$('q9'), $('i9')];
  signes.forEach(e => e.classList.remove('joue9'));
  if (sec || k <= avant || k < 1) return;
  const geste = (id, signe, ms) => setTimeout(() => {
    if (st.dataset.e !== String(k)) return;
    const bras = $(id).querySelector('.bras.pres'); bras.classList.add('leve'); setTimeout(() => bras.classList.remove('leve'), 620);
    signe.classList.remove('joue9'); void signe.getBoundingClientRect(); signe.classList.add('joue9');
  }, ms);
  for (const b of [0, 1250]) { geste('p9-y', signes[0], b); geste('p9-a', signes[1], b + 700); }
}
/* ===== B. JavaScript — fin ===== */

/* ===== C. Liste ECRANS — début =====
  { max: 3, dessin: ecran9, pas: pas9, sous: { 0: 'Un problème, <b>une réponse</b>.' } },
===== C. Liste ECRANS — fin ===== */
