/* =====================================================================================================
   Ce fichier garde son nom, mais il est maintenant l'ÉCRAN 5 du conducteur (version 2) :
   « Des traitements puissants, donc à surveiller » : trois caissons d'alerte
   -----------------------------------------------------------------------------------------------------
   Idée : la cause d'abord (« Ils diminuent les défenses immunitaires », un bouclier qui baisse), puis
   trois caissons lumineux au mur du couloir, éteints à l'arrivée : chaque appui en allume un, en rouge,
   avec son voyant. Au dernier appui, « Il faut un suivi rigoureux. », et l'infirmière coche sa liste.

   OÙ COLLER
   1. Le bloc CSS ci-dessous (entre <css> et </css>) : dans <style>, avec les autres blocs « écran N »,
      avant @media (prefers-reduced-motion).
   2. Les fonctions caisson() et ecranRisque() : avec les autres fonctions de dessin, avant « entre deux
      écrans ». (Renommer ecranRisque en ecran5 si les fonctions suivent la numérotation du conducteur.)
   3. L'entrée de la liste ECRANS, en cinquième position (après « Un traitement complexe ») :
        { max: 5, dessin: ecranRisque, sous: { 0: '', 5: 'Des traitements puissants\u00a0: il faut <b>un suivi rigoureux</b>.' } },
      NOMBRE D'APPUIS : 5.
        arrivée : le titre, trois caissons éteints, l'infirmière et sa liste
        appui 1 : « Ils diminuent les défenses immunitaires »
        appui 2 : « Infection »      appui 3 : « Réaction à la perfusion »      appui 4 : « Perte de réponse »
        appui 5 : « Il faut un suivi rigoureux. », les trois cases de la liste se cochent
   4. Facultatif, pour le couloir après cet écran : entreExtincteur (en bas de ce fichier), à ajouter à la liste ENTRE.

   DÉPENDANCES (toutes déjà dans le prototype, rien d'autre)
   Outils : centre, titreMur, halo, T, trace, tremble, n, crayon, infirmiere. Constantes : CRAIE, ENCRE,
   MOT, NOIR. Classes du moteur : ap, trace, haut, vivant. Pas de fonction « pas », pas d'identifiant du
   moteur, pas de minuterie : tout passe par data-s, donc l'écran peut se placer à n'importe quel rang.
   Ajouts : deux dégradés rouges (g-alerte, g-caisson), déclarés dans le dessin lui-même, et la classe
   « feu » (le voyant qui bat).

   Le CSS (le voyant allumé bat doucement) :
<css>
.vivant .feu.on{animation:feu 1.3s ease-in-out .7s infinite alternate}
@keyframes feu{to{opacity:.62}}
@media (prefers-reduced-motion:reduce){.vivant .feu.on{animation:none}}
</css>
   ===================================================================================================== */

/* ------------------------------------------------------------------ écran : trois caissons d'alerte, la liste de l'infirmière */
function caisson(cx, etape, lignes, dessin) {
  const Y = 306, W = 440, H = 290, x = cx - W / 2;
  let s = `<g class="ap" data-s="${etape}"><ellipse cx="${cx}" cy="${Y + H / 2}" rx="410" ry="330" fill="url(#g-alerte)" opacity=".3"/></g>`;
  s += `<rect x="${cx - 38}" y="${Y - 9}" width="76" height="11" rx="3" fill="#0b1519"/><path d="M${cx - 25} ${Y - 9}a25 25 0 0 1 50 0z" fill="#22383d"/>`;
  s += `<rect x="${x}" y="${Y}" width="${W}" height="${H}" rx="14" fill="#0b1519" stroke="#22383d" stroke-width="3"/><rect x="${x + 13}" y="${Y + 13}" width="${W - 26}" height="${H - 26}" rx="6" fill="#132429"/>`;
  s += `<g class="ap feu" data-s="${etape}"><circle cx="${cx}" cy="${Y - 22}" r="84" fill="url(#g-alerte)" opacity=".8"/><path d="M${cx - 25} ${Y - 9}a25 25 0 0 1 50 0z" fill="#ff5a4e"/><path d="M${cx - 13} ${Y - 19}a14 14 0 0 1 12 -10" fill="none" stroke="#ffd2cc" stroke-width="4" stroke-linecap="round"/></g>`;
  s += `<g class="ap" data-s="${etape}"><rect x="${x + 13}" y="${Y + 13}" width="${W - 26}" height="${H - 26}" rx="6" fill="url(#g-caisson)" stroke="#dc3732" stroke-width="4"/>`;
  lignes.forEach((l, i) => { s += T(cx, Y + (lignes.length > 1 ? 194 : 222) + i * 54, 46, l, { a: 'middle' }); });
  return s + '</g>' + dessin(cx, Y + 92, (d, plus) => Object.assign({ s: etape, d, t: .5, f: '#fff', w: 6 }, plus));
}
function ecranRisque() {
  const ALERTE = '#ff6a5c';
  let s = `<defs><radialGradient id="g-alerte"><stop offset="0" stop-color="#ff4a3d" stop-opacity="1"/><stop offset=".45" stop-color="#ff4a3d" stop-opacity=".38"/><stop offset="1" stop-color="#ff4a3d" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="g-caisson" cx=".5" cy=".36" r=".85"><stop offset="0" stop-color="#5e1813"/><stop offset="1" stop-color="#210a08"/></radialGradient></defs>`;
  s += centre() + titreMur(80, 100, 'Des traitements puissants, donc à surveiller', 1234);
  // la cause : un bouclier qui baisse
  s += trace('M462 164L493 175V200Q493 226 462 240Q431 226 431 200V175Z', { s: 1, d: .1, t: .6, f: CRAIE, w: 5.5 }) + trace('M462 181V216M450 205L462 218L474 205', { s: 1, d: .6, t: .3, w: 6 });
  s += T(516, 220, 50, `Ils diminuent <tspan fill="${MOT}">les défenses immunitaires</tspan>`, { c: 'ap', s: 1, d: .2 });
  // 2 : le germe
  s += caisson(650, 2, ['Infection'], (cx, cy, o) => {
    let d = '', p = '';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2, c = Math.cos(a), q = Math.sin(a); d += `M${n(cx + 36 * c)} ${n(cy + 4 + 36 * q)}L${n(cx + 54 * c)} ${n(cy + 4 + 54 * q)}`; p += `<circle cx="${n(cx + 60 * c)}" cy="${n(cy + 4 + 60 * q)}" r="7" fill="#fff"/>`; }
    return trace(`M${cx + 36} ${cy + 4}a36 36 0 1 1 -72 0a36 36 0 1 1 72 0`, o(.3)) + trace(d, o(.6, { t: .4 })) + `<g class="ap" data-s="2" style="--d:.9s">${p}<circle cx="${cx - 12}" cy="${cy - 6}" r="7" fill="${ALERTE}"/><circle cx="${cx + 13}" cy="${cy + 2}" r="5" fill="${ALERTE}"/><circle cx="${cx - 3}" cy="${cy + 19}" r="6" fill="${ALERTE}"/></g>`;
  });
  // 3 : la poche, et le signal de danger
  s += caisson(1120, 3, ['Réaction', 'à la perfusion'], (cx, cy, o) =>
    trace(`M${cx - 86} ${cy - 46}h58v58q0 14 -14 14h-30q-14 0 -14 -14zM${cx - 57} ${cy - 46}v-12M${cx - 86} ${cy - 18}h58M${cx - 57} ${cy + 26}v24`, o(.3)) +
    trace(`M${cx + 48} ${cy - 44}l46 80h-92z`, o(.65, { f: ALERTE, w: 7 })) + trace(`M${cx + 48} ${cy - 14}v22M${cx + 48} ${cy + 22}v1`, o(1, { t: .25, f: ALERTE, w: 8 })));
  // 4 : la courbe qui retombe
  s += caisson(1590, 4, ['Perte', 'de réponse'], (cx, cy, o) =>
    trace(`M${cx - 84} ${cy - 50}v98h170`, o(.3)) +
    trace(`M${cx - 62} ${cy + 22}C${cx - 36} ${cy - 46} ${cx - 2} ${cy - 50} ${cx + 22} ${cy - 22}S${cx + 56} ${cy + 20} ${cx + 76} ${cy + 26}M${cx + 54} ${cy + 30}L${cx + 78} ${cy + 27}L${cx + 68} ${cy + 5}`, o(.7, { t: .7, f: ALERTE, w: 7 })));
  // l'infirmière et sa liste de vérifications, tenue devant elle
  const X = 215, bx = X - 62, by = 600, bw = 152, bh = 178, c = crayon([7, -3]);
  s += halo(X, 560, 340, .1) + infirmiere(X, .9, [7, -3], { dc: -1, ry: -4 });
  c.forme(`M${bx} ${by}h${bw}v${bh}h${-bw}Z`, '#6a5338', 8);
  c.brut(`<rect x="${bx + 9}" y="${by + 12}" width="${bw - 18}" height="${bh - 22}" fill="${CRAIE}"/><rect x="${bx + bw / 2 - 31}" y="${by - 13}" width="62" height="26" rx="5" fill="#b9c1c7"/>`);
  for (let i = 0; i < 3; i++) {
    const y = by + 52 + i * 43;
    c.brut(`<rect x="${bx + 24}" y="${y - 13}" width="26" height="26" rx="3" fill="none" stroke="${ENCRE}" stroke-width="4"/><path d="${tremble([[bx + 64, y + 1], [bx + bw - 24 - (i % 2) * 18, y]], 1.4, 30 + i)}" fill="none" stroke="${ENCRE}" stroke-width="4.5" stroke-linecap="round"/>` +
      trace(`M${bx + 28} ${y - 3}l10 12l20 -29`, { s: 5, d: n(.7 + i * .3), t: .3, f: '#1f8a80', w: 6.5 }));
  }
  c.disque([bx - 1, by + 112], 13, NOIR); c.disque([bx + bw + 1, by + 102], 13, NOIR);
  s += `<g class="haut" style="--dc:-1s"><g transform="rotate(-4 ${X + 14} ${by + bh / 2})">${c.svg()}</g></g>`;
  // la phrase
  s += T(430, 786, 72, `Il faut <tspan fill="${MOT}">un suivi rigoureux</tspan>.`, { c: 'ap', s: 5, d: .1 });
  s += trace(tremble([[652, 812], [1274, 805]], 3, 41), { s: 5, d: .6, w: 7, t: .6 });
  return s;
}

/* Facultatif : ce qu'on croise dans le couloir après les caissons (une entrée de plus pour la liste ENTRE).
   Un extincteur et sa plaque. Dépend de : halo. */
const entreExtincteur = () => `<rect x="232" y="330" width="96" height="96" rx="8" fill="#c0262b"/><path d="M262 392q-6 -22 10 -34q-2 14 8 18q2 -12 10 -16q14 22 0 36q-14 8 -28 -4z" fill="#f1ead8"/>` +
  `<rect x="262" y="520" width="16" height="30" fill="#0b1519"/><rect x="246" y="506" width="48" height="18" rx="5" fill="#0b1519"/><path d="M292 516q46 4 40 70" fill="none" stroke="#0b1519" stroke-width="8" stroke-linecap="round"/>` +
  `<rect x="232" y="546" width="76" height="232" rx="26" fill="#c0262b"/><rect x="232" y="620" width="76" height="60" fill="#f1ead8" opacity=".92"/><rect x="224" y="776" width="92" height="12" rx="4" fill="#0b1519"/>` + halo(280, 600, 330, .07);
