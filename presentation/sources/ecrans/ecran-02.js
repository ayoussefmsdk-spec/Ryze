/* =====================================================================================================
   ÉCRAN 2 du conducteur (version 2) — « Les MICI de l'enfant : un problème qui grandit » : la toise
   -----------------------------------------------------------------------------------------------------
   Idée : une toise de papier collée au mur du couloir. Au dernier appui, les marques montent d'année en
   année et l'enfant grandit à chaque marque : « des enfants suivis pendant des années ».

   OÙ COLLER
   1. Le bloc CSS ci-dessous (entre <css> et </css>) : dans <style>, avec les autres blocs « écran N »,
      avant @media (prefers-reduced-motion).
   2. La fonction ecranMici() : avec les autres fonctions de dessin, avant « entre deux écrans ».
      (La renommer ecran2 si les fonctions suivent la numérotation du conducteur.)
   3. L'entrée de la liste ECRANS, en deuxième position (après le titre) :
        { max: 2, dessin: ecranMici, sous: { 0: '', 2: 'Des maladies en augmentation, des enfants suivis <b>pendant des années</b>.' } },
      NOMBRE D'APPUIS : 2.
        arrivée : le titre, « Maladie de Crohn, rectocolite hémorragique », la toise, l'enfant petit, la première marque
        appui 1 : « En augmentation dans le monde, et à Casablanca », une flèche qui monte (aucun chiffre)
        appui 2 : « Des enfants suivis pendant des années », trois marques montent, l'enfant grandit trois fois
      Pour que « Maladie de Crohn… » attende lui aussi un appui : mettre DEBUT à 1 dans la fonction, et max à 3
      (le sous-titre passe alors à l'étape 3).
   4. Facultatif, pour le couloir après cet écran : entrePateres (en bas de ce fichier), à ajouter à la liste ENTRE.

   DÉPENDANCES (toutes déjà dans le prototype, rien d'autre)
   Outils : centre, titreMur, halo, T, trace, tremble, n, I, adam. Constantes : CRAIE, ENCRE, MOT, OR (par trace).
   Classes du moteur : ap, trace, main. Pas de fonction « pas », pas d'identifiant, pas de minuterie :
   tout passe par data-s, donc l'écran peut se placer à n'importe quel rang.
   Seul ajout : la classe « pousse » (deux lignes de CSS).

   Le CSS (l'enfant grandit d'un cran à chaque marque de la toise) :
<css>
.pousse{transform:scale(.85);transition:transform .25s}
.pousse.on{transform:none;transition:transform .75s cubic-bezier(.3,1.5,.45,1) var(--d,0s)}
</css>
   ===================================================================================================== */

/* ------------------------------------------------------------------ écran : la toise, les enfants que l'on suit pendant des années */
function ecranMici() {
  const DEBUT = 0;                                              // étape du premier texte (0 : dès l'arrivée)
  const X = 178, PIED = 902, K = 1.18, F = .85;                 // l'enfant : sa place, sa taille à la fin, ce qu'il gagne à chaque marque
  const TX = 304, TL = 64, TH = 250;                            // la toise : bord gauche, largeur, haut
  const sommet = i => PIED - 360 * K * Math.pow(F, 3 - i);      // hauteur du sommet de la tête à la marque i (0 à 3)
  const quand = i => i ? .15 + (i - 1) * .85 : .5;              // l'enfant pousse, puis on trace la marque
  let s = centre() + halo(300, 560, 560, .13) + titreMur(80, 100, `Les MICI de l’enfant${I}: un problème qui grandit`, 1268);
  // la toise : une bande de papier graduée, tenue par un ruban
  s += `<rect x="${TX + 4}" y="${TH + 6}" width="${TL}" height="${874 - TH}" fill="#000" opacity=".3"/><rect x="${TX}" y="${TH}" width="${TL}" height="${880 - TH}" fill="${CRAIE}"/>`;
  for (let i = 1, y = 866; y > TH + 18; i++, y -= 14) s += `<rect x="${TX}" y="${y}" width="${i % 5 ? 17 : 32}" height="${i % 5 ? 3 : 4.5}" fill="${ENCRE}" opacity="${i % 5 ? .5 : .85}"/>`;
  s += `<rect x="${TX + TL / 2 - 38}" y="${TH - 14}" width="76" height="27" fill="#dccb92" opacity=".9" transform="rotate(-5 ${TX + TL / 2} ${TH})"/>`;
  // les marques : un trait de lumière et l'année, à la craie
  for (let i = 0; i < 4; i++) {
    const y = n(sommet(i) - 3), e = i ? DEBUT + 2 : 0, d = quand(i), x = TX + TL + 32, b = n(y + 13);
    const suite = (exp, dx) => T(x + dx, b, 38, `<tspan dy="-13" font-size="25">${exp}</tspan><tspan dy="13"> année</tspan>`, { c: 'main ap', s: e, d: n(d + .6), f: CRAIE });
    s += trace(tremble([[TX - 20, y + 1], [TX + TL + 16, y - 1]], 1.6, 50 + i), { s: e, d: n(d + .45), t: .3, w: 6 });
    // le « 1 » est tracé à la main (celui de l'écriture Kalam se lit comme un « I »)
    s += i ? T(x, b, 38, i + 1, { c: 'main ap', s: e, d: n(d + .6), f: CRAIE }) + suite('e', 21) : trace(`M${x + 1} ${b - 17}L${x + 12} ${b - 27}L${x + 8} ${b}`, { s: e, d: n(d + .6), t: .2, f: CRAIE, w: 4.6 }) + suite('re', 16);
  }
  // l'enfant : trois poussées de croissance emboîtées, une par marque
  let enfant = adam(X, .55, [5, -2], { pied: PIED, dc: -1.5, ry: -3 });
  for (let i = 3; i >= 1; i--) enfant = `<g class="pousse" data-s="${DEBUT + 2}" style="transform-origin:${X}px ${PIED}px;--d:${n(quand(i))}s">${enfant}</g>`;
  s += `<g transform="translate(${X} ${PIED}) scale(${K}) translate(${-X} ${-PIED})">${enfant}</g>`;
  // les trois textes
  s += T(760, 262, 64, 'Maladie de Crohn,', { c: 'ap', s: DEBUT, d: .5 }) + T(760, 340, 64, 'rectocolite hémorragique', { c: 'ap', s: DEBUT, d: .7 });
  s += T(760, 492, 56, `<tspan fill="${MOT}">En augmentation</tspan>`, { c: 'ap', s: DEBUT + 1, d: .1 }) + T(760, 562, 56, 'dans le monde, et à Casablanca', { c: 'ap', s: DEBUT + 1, d: .3 });
  s += trace('M1262 498C1304 494 1344 470 1370 430M1340 436L1372 426L1378 460', { s: DEBUT + 1, d: .45, t: .6, w: 7 });
  s += T(760, 722, 56, 'Des enfants suivis', { c: 'ap', s: DEBUT + 2, d: .1 }) + T(760, 792, 56, `pendant <tspan fill="${MOT}">des années</tspan>`, { c: 'ap', s: DEBUT + 2, d: .3 });
  return s;
}

/* Facultatif : ce qu'on croise dans le couloir après la toise (une entrée de plus pour la liste ENTRE).
   Des patères à hauteur d'enfant, un cartable. Dépend de : halo. */
const entrePateres = () => `<rect x="110" y="520" width="340" height="16" rx="5" fill="#375b5d"/>` + [160, 280, 400].map(x => `<circle cx="${x}" cy="528" r="11" fill="#cdd1d5"/><rect x="${x - 4}" y="528" width="8" height="26" rx="4" fill="#cdd1d5"/>`).join('') +
  `<path d="M258 548q22 -34 44 0" fill="none" stroke="#264262" stroke-width="9" stroke-linecap="round"/><rect x="222" y="560" width="116" height="140" rx="26" fill="#f0b139"/><rect x="240" y="624" width="80" height="58" rx="12" fill="#d9952b"/><rect x="240" y="596" width="80" height="9" rx="4.5" fill="#264262"/><circle cx="280" cy="653" r="7" fill="#f1ead8"/>` + halo(280, 620, 330, .08);
