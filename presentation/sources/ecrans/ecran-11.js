/* =====================================================================
   ÉCRAN 11 — « Ce que cela change »   (style « Le couloir », prototype hdj-film.html)

   Ce que l'on voit, appui par appui (max : 3) :
     arrivée  les dix étiquettes rouges « ✕ » des vidéos, sur le mur, et la pastille
              « Problèmes résolus : 0 / 10 » (la même que dans la seconde vidéo) ;
     appui 1  la vague : une lumière traverse le mur, les dix plaques basculent
              au vert « ✓ » l'une après l'autre (1,6 s en tout), le compteur monte à 10 / 10 ;
     appui 2  « Sur papier : 1 heure d'attente » (une feuille) face à
              « Avec HDJ : 1 min 13 s » (l'écran), avec le papillon « démonstration » ;
     appui 3  le sous-titre « L'information est là avant la question. »

   OÙ COLLER (trois morceaux, rien à changer dans le moteur) :
     A. le bloc CSS ci-dessous       → dans <style>, après le bloc « écran 6 »
                                        (avant « @media (prefers-reduced-motion… ») ;
     B. les fonctions JavaScript     → avec les autres fonctions de dessin
                                        (avant « entre deux écrans ») ;
     C. la ligne de la liste ECRANS  → à la onzième place.

   DE QUOI IL DÉPEND (tout existe déjà dans le prototype) :
     outils      T, trace, tremble, halo, centre, titreMur, adam, n, I, $,
                 couleurs MOT, CRAIE, ENCRE, ROUGE, PLAQUE ;
     dégradés    g-halo, g-froid (le vert « g-vert11 » est défini dans l'écran lui-même) ;
     classes     ap, glisse, monte, pop, lent, saut (écran 3), trace ;
     moteur      data-s / classe « on », et « st.dataset.e » (l'étape en cours, posée par appliquer()).
   L'écran ne suppose pas sa place dans la liste : pas11 retrouve sa station par l'élément #cpt11.
   Identifiants créés : cpt11, pilule11, g-vert11.   Classes créées : plq, corps, fond, rond, croix,
   coche, lueur11, rayon, cadre-vert, vague.
   Couleurs des étiquettes : celles des vidéos (rouge #df3632 / #dc3732 / #1e0b09, vert #2fb37a / #0a1d14).
   ===================================================================== */

/* ===== A. CSS — début =====
.plq .fond{fill:#1e0b09;stroke:#dc3732;transition:fill .2s,stroke .2s}
.plq .rond{fill:#df3632;transition:fill .2s}
.plq .croix{transition:opacity .2s}
.plq .coche{opacity:0;stroke-dasharray:1 2;stroke-dashoffset:1.02;transition:opacity .15s,stroke-dashoffset .01s .2s}
.plq .lueur11{opacity:0;transition:opacity .2s}
.plq.on .fond{fill:#0a1d14;stroke:#2fb37a;transition:fill .1s linear calc(var(--v) + .19s),stroke .1s linear calc(var(--v) + .19s)}
.plq.on .rond{fill:#2fb37a;transition:fill .1s linear calc(var(--v) + .19s)}
.plq.on .croix{opacity:0;transition:opacity .06s linear calc(var(--v) + .16s)}
.plq.on .coche{opacity:1;stroke-dashoffset:0;transition:opacity .05s linear calc(var(--v) + .3s),stroke-dashoffset .3s ease-out calc(var(--v) + .3s)}
.plq.on .lueur11{opacity:.55;transition:opacity .5s ease calc(var(--v) + .19s)}
.plq .corps{transform-box:fill-box;transform-origin:50% 50%}
.vague .plq.on .corps{animation:bascule11 .58s cubic-bezier(.3,0,.3,1) var(--v) both}
@keyframes bascule11{0%{transform:none}35%{transform:scaleY(.03)}68%{transform:scale(1.04,1.1)}100%{transform:none}}
.vague .plq.on .lueur11{animation:eclat11 1s ease-out calc(var(--v) + .19s) both}
@keyframes eclat11{0%{opacity:0}22%{opacity:1}100%{opacity:.55}}
.rayon{opacity:0}
.vague .rayon{animation:rayon11 1.75s cubic-bezier(.4,0,.6,1) both}
@keyframes rayon11{0%{transform:translateX(-360px);opacity:0}14%{opacity:1}78%{opacity:1}100%{transform:translateX(2280px);opacity:0}}
.cadre-vert{opacity:0;transition:opacity .2s}
.cadre-vert.on{opacity:1;transition:opacity .4s ease 1.45s}
@media (prefers-reduced-motion:reduce){.vague .plq.on .corps,.vague .plq.on .lueur11,.vague .rayon{animation:none}}
===== A. CSS — fin ===== */

/* ===== B. JavaScript — début ===== */
/* ------------------------------------------------------------------ écran 11 : dix plaques sur le mur, du rouge au vert */
/* Les dix libellés des vidéos, dans l'ordre, avec la largeur du texte en Inter gras de 38 px (mesurée dans le navigateur :
   si un libellé change, remesurer avec getComputedTextLength ou compter 19 px par caractère). */
const PROBLEMES = [['Planning tenu à la main', 427], ['Registre papier : information difficile à trouver', 852], ['Dose recalculée à la main', 469], ['Aucun partage entre soignants', 574], ['Historique éparpillé dans les archives', 695],
  ['Temps perdu pour le patient et l’équipe', 721], ['Informations critiques invisibles', 595], ['Contrôles et prélèvements oubliés', 634], ['Données de surveillance perdues', 618], ['Aucun document pour la famille', 589]];
/* Une plaque : la pastille de l'écran 5, avec ses deux faces. d : retard d'apparition ; v : instant de la bascule dans la vague. */
function plaque11(x, y, W, texte, d, v) {
  const H = 70, cy = y + H / 2;
  return `<g class="ap glisse" data-s="0" style="--d:${d}s"><g class="plq" data-s="1" data-v="${v}" style="--v:${v}s">
    <ellipse class="lueur11" cx="${n(x + W / 2)}" cy="${cy}" rx="${n(W * .62)}" ry="104" fill="url(#g-vert11)"/>
    <g class="corps"><rect class="fond" x="${x}" y="${y}" width="${W}" height="${H}" rx="35" fill="#1e0b09" fill-opacity=".93" stroke="#dc3732" stroke-width="3"/>
    <circle class="rond" cx="${x + 42}" cy="${cy}" r="21" fill="#df3632"/>
    <path class="croix" d="M${x + 33.5} ${cy - 8.5}l17 17m0 -17l-17 17" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <path class="coche" pathLength="1" d="M${x + 31.5} ${cy + 1}l8 8.5l14 -18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${T(x + 80, y + 48.5, 38, texte.replace(' :', I + ':'))}</g></g></g>`;
}
function ecran11() {
  let s = `<defs><radialGradient id="g-vert11"><stop offset="0" stop-color="#2fb37a" stop-opacity=".5"/><stop offset=".5" stop-color="#2fb37a" stop-opacity=".17"/><stop offset="1" stop-color="#2fb37a" stop-opacity="0"/></radialGradient></defs>`;
  s += centre() + titreMur(80, 100, 'Ce que cela change', 556);
  // le jour gagne le mur quand tout est vert ; le rayon qui passe pendant la vague
  s += `<g class="ap lent" data-s="1">${halo(960, 350, 1150, .13)}</g>`;
  s += `<g class="rayon"><ellipse cx="0" cy="350" rx="430" ry="620" fill="url(#g-halo)" opacity=".34"/></g>`;
  // le compteur de la seconde vidéo
  s += `<g class="ap" data-s="0" style="--d:.9s"><g id="pilule11"><rect x="1312" y="50" width="478" height="66" rx="33" fill="#030a0c" opacity=".84"/>
    <rect class="cadre-vert" data-s="1" x="1312" y="50" width="478" height="66" rx="33" fill="none" stroke="#2fb37a" stroke-width="3"/>
    ${T(1342, 95, 33, `Problèmes résolus${I}: <tspan id="cpt11" fill="${MOT}">0</tspan>${I}/${I}10`)}</g></g>`;
  // les dix plaques : cinq rangs de deux, dans l'ordre des vidéos ; la vague va du haut à gauche au bas à droite
  for (let r = 0; r < 5; r++) {
    const a = PROBLEMES[2 * r], b = PROBLEMES[2 * r + 1], Wa = a[1] + 116, Wb = b[1] + 116, x = Math.round(960 - (Wa + Wb + 26) / 2), y = 150 + r * 86;
    s += plaque11(x, y, Wa, a[0], n(.3 + r * .12), n(r * .15)) + plaque11(x + Wa + 26, y, Wb, b[0], n(.36 + r * .12), n(.4 + r * .15));
  }
  // l'enfant, au pied du mur
  s += halo(130, 660, 300, .1) + adam(130, .7, [5, -2], { dc: -1.5, ry: -5, sourire: 11 });
  // sur papier : une feuille scotchée
  s += `<g class="ap monte" data-s="2"><g transform="translate(650 742) rotate(-2)"><rect x="-356" y="-103" width="720" height="214" fill="#000" opacity=".3"/><rect x="-360" y="-107" width="720" height="214" rx="3" fill="${CRAIE}"/>
    <rect x="-36" y="-120" width="72" height="26" fill="#dccb92" opacity=".88" transform="rotate(-5 0 -107)"/>
    ${T(0, -30, 48, 'Sur papier', { a: 'middle', c: 'main', f: ENCRE })}${T(0, 62, 68, `<tspan fill="${ROUGE}">1${I}heure</tspan> d’attente`, { a: 'middle', f: PLAQUE })}</g></g>`;
  // avec HDJ : l'écran de l'application
  s += `<g class="ap monte" data-s="2" style="--d:.5s"><ellipse cx="1440" cy="736" rx="600" ry="320" fill="url(#g-froid)" opacity=".17"/>
    <rect x="1090" y="606" width="700" height="258" rx="18" fill="#0b1519" stroke="#2c484e" stroke-width="3"/><rect x="1106" y="622" width="668" height="226" rx="6" fill="#17343a"/>
    <rect x="1106" y="622" width="668" height="62" rx="6" fill="#29a59a"/>${T(1132, 666, 36, 'Avec HDJ')}</g>`;
  s += T(1440, 808, 104, `1${I}min${I}13${I}s`, { a: 'middle', c: 'ap pop', s: 2, d: 1, f: MOT });
  s += trace(tremble([[1022, 742], [1074, 741]], 2, 11) + 'M1056 726L1076 741L1057 757', { s: 2, d: .35, t: .35, w: 5 });
  s += `<g class="ap pop" data-s="2" style="--d:1.45s"><g transform="translate(1672 620) rotate(4)"><rect x="-146" y="-27" width="300" height="62" fill="#000" opacity=".3"/><rect x="-150" y="-32" width="300" height="62" fill="${CRAIE}"/>${T(0, 12, 40, 'démonstration', { a: 'middle', c: 'main', f: ENCRE })}</g></g>`;
  return s;
}
/* La vague ne se joue qu'en avançant (0 → 1) ; ailleurs l'état est posé d'un coup. Le compteur suit les bascules. */
function pas11(k, avant, sec) {
  const cpt = $('cpt11'), st = cpt.closest('svg'), vague = k === 1 && avant === 0 && !sec;
  st.classList.toggle('vague', vague);
  if (!vague) { cpt.textContent = k >= 1 ? 10 : 0; return; }
  let i = 0; cpt.textContent = 0;
  st.querySelectorAll('.plq').forEach(p => {
    setTimeout(() => { if (st.dataset.e !== '1' || !st.classList.contains('vague')) return; cpt.textContent = Math.min(10, ++i); const b = $('pilule11'); b.classList.remove('saut'); void b.getBoundingClientRect(); b.classList.add('saut'); }, +p.dataset.v * 1000 + 300);
  });
}
/* ===== B. JavaScript — fin ===== */

/* ===== C. Liste ECRANS — début =====
  { max: 3, dessin: ecran11, pas: pas11, sous: { 0: '', 3: 'L’information est là <b>avant la question</b>.' } },
===== C. Liste ECRANS — fin ===== */
