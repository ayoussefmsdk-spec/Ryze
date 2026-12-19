/* ------------------------------------------------------------------ outils */
const P = 2480, PARALLAXE = 1.35;
const OR = '#fb9a32', MOT = '#fd9737', NOIR = '#060606', CRAIE = '#f1ead8', ENCRE = '#24316c', ROUGE = '#c0262b', PLAQUE = '#2a3a44';
const $ = id => document.getElementById(id);
const n = x => Math.round(x * 10) / 10;
const I = '\u00a0';
function alea(g) { return function () { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Trait « à la main » : une ligne brisée rendue par de petites courbes qui tremblent un peu. */
function tremble(pts, amp, graine) {
  const r = alea(graine * 9973 + 11); let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.max(1, Math.round(L / 80));
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    if (!i) d += `M${n(a[0])} ${n(a[1])}`;
    for (let j = 1; j <= k; j++) {
      const t = j / k, tm = (j - .5) / k, o = (r() - .5) * 2 * amp, e = j < k ? (r() - .5) * amp : 0;
      d += `Q${n(a[0] + (b[0] - a[0]) * tm + nx * o)} ${n(a[1] + (b[1] - a[1]) * tm + ny * o)} ${n(a[0] + (b[0] - a[0]) * t + nx * e)} ${n(a[1] + (b[1] - a[1]) * t + ny * e)}`;
    }
  }
  return d;
}
/* Attributs d'apparition : étape, retard, étape de fin. */
const quand = o => (o.s !== undefined ? ` data-s="${o.s}"` : '') + (o.fin !== undefined ? ` data-f="${o.fin}"` : '') + ((o.d || o.t) ? ` style="${o.d ? `--d:${o.d}s;` : ''}${o.t ? `--t:${o.t}s` : ''}"` : '');
const T = (x, y, taille, texte, o = {}) => `<text x="${x}" y="${y}" font-size="${taille}" fill="${o.f || '#fff'}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.c ? ` class="${o.c}"` : ''}${quand(o)}${o.x || ''}>${texte}</text>`;
const trace = (d, o = {}) => `<path class="trace${o.c ? ' ' + o.c : ''}" pathLength="1" d="${d}" fill="none" stroke="${o.f || OR}" stroke-width="${o.w || 5}" stroke-linecap="round" stroke-linejoin="round"${quand(o)}/>`;
const halo = (x, y, r, force, g) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g || 'g-halo'})" opacity="${force}"/>`;
const centre = () => `<rect x="-280" y="0" width="2480" height="880" fill="url(#g-centre)"/>`;
const titreMur = (x, y, texte, larg, o = {}) => T(x, y, 58, texte, { c: 'ap', s: 0, d: o.d || .1 }) + trace(tremble([[x + 2, y + 24], [x + larg, y + 19]], 3, x + y), { s: 0, d: (o.d || .1) + .35, w: 6 });

function fenetre(x, y) {
  let s = `<rect x="${x}" y="${y}" width="256" height="426" fill="#2d2317"/>`;
  for (const dx of [12, 134]) for (const dy of [12, 150, 288]) s += `<rect x="${x + dx}" y="${y + dy}" width="110" height="126" fill="url(#g-aube)"/>`;
  return s;
}

/* -------------------------------------------------------------- personnages
   Silhouettes noires, yeux blancs, liseré orange du côté de la lumière (comme dans les vidéos). */
function crayon(lis) {
  const o = [], tr = `translate(${lis[0]} ${lis[1]})`;
  const ch = pts => 'M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L');
  return {
    trait(pts, w, col, rim) { const a = `d="${ch(pts)}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`; if (rim !== false) o.push(`<path ${a} stroke="${OR}" transform="${tr}"/>`); o.push(`<path ${a} stroke="${col}"/>`); },
    disque(c, r, col, rim) { const a = `cx="${n(c[0])}" cy="${n(c[1])}" r="${r}"`; if (rim !== false) o.push(`<circle ${a} fill="${OR}" transform="${tr}"/>`); o.push(`<circle ${a} fill="${col}"/>`); },
    forme(d, col, bord, rim) { const st = bord ? ` stroke-width="${bord}" stroke-linejoin="round"` : ''; if (rim !== false) o.push(`<path d="${d}" fill="${OR}"${bord ? ` stroke="${OR}"` : ''}${st} transform="${tr}"/>`); o.push(`<path d="${d}" fill="${col}"${bord ? ` stroke="${col}"` : ''}${st}/>`); },
    brut(s) { o.push(s); }, svg() { return o.join(''); },
  };
}
function visage(H, r, f, o) {
  const fx = f * .13 * r, ec = .33 * r * (1 - .06 * Math.abs(f)), yo = -.02 * r + (o.ry || 0), ro = .1 * r;
  let s = '';
  for (const sx of [-1, 1]) {
    const cx = H[0] + fx + sx * ec, cy = H[1] + yo;
    s += `<ellipse class="oeil" cx="${n(cx)}" cy="${n(cy)}" rx="${n(ro)}" ry="${n(ro)}" fill="#fff"/>`;
    if (o.lunettes) s += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(.25 * r)}" fill="none" stroke="#fff" stroke-width="3.6"/>`;
    else if (o.sourcils !== false) s += `<path d="M${n(cx - .2 * r)} ${n(cy - .215 * r)}L${n(cx + .2 * r)} ${n(cy - .215 * r)}" stroke="#fff" stroke-width="${n(.068 * r)}" stroke-linecap="round"/>`;
  }
  if (o.lunettes) s += `<path d="M${n(H[0] + fx - ec + .25 * r)} ${n(H[1] + yo - 2)}L${n(H[0] + fx + ec - .25 * r)} ${n(H[1] + yo - 2)}" stroke="#fff" stroke-width="3.6"/>`;
  const mx = H[0] + fx * 1.15, my = H[1] + .52 * r + (o.ry || 0) * .5;
  s += `<path d="M${n(mx - .12 * r)} ${n(my)}Q${n(mx)} ${n(my + (o.sourire === undefined ? 7 : o.sourire))} ${n(mx + .12 * r)} ${n(my)}" fill="none" stroke="#fff" stroke-width="${n(.062 * r)}" stroke-linecap="round"/>`;
  return s;
}
const enveloppe = (o, jambes, haut) => `<g class="perso"${o.id ? ` id="${o.id}"` : ''} style="--dc:${o.dc || 0}s">${jambes}<g class="haut">${haut}</g></g>`;

function infirmiere(X, f, lis, o = {}) {
  const r = 71, H = [X + 5 * f, 450], tun = '#29a59a', cou = '#1f8a80', sg = f >= 0 ? 1 : -1;
  const j = crayon(lis); j.trait([[X - 11, 698], [X - 12, 810], [X - 13, 916]], 22, NOIR); j.trait([[X + 11, 698], [X + 12, 810], [X + 13, 916]], 22, NOIR);
  const bras = (sx, cl) => {
    const c = crayon(lis), E = [X + sx * 42, 565], C = [X + sx * 47, 645], M = [X + sx * 49, 722];
    c.trait([E, C, M], 20, NOIR); c.trait([E, [E[0] + (C[0] - E[0]) * .56, E[1] + (C[1] - E[1]) * .56]], 44, tun);
    return `<g class="bras ${cl}" style="transform-origin:${E[0]}px ${E[1]}px;--a:${-132 * sg}deg">${c.svg()}</g>`;
  };
  const c = crayon(lis), cx = -f * 3;
  c.trait([[X, 535], H], 20, NOIR);
  c.forme(`M${X - 40} 543L${X + 40} 543L${X + 47} 728L${X - 47} 728Z`, tun, 7);
  c.brut(`<path d="M${X - 9 + cx} 543L${X + cx} 557L${X + 9 + cx} 543" fill="none" stroke="${cou}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M${X + cx} 557L${X + cx} 722" stroke="${cou}" stroke-width="2.5" stroke-linecap="round" opacity=".8"/><rect x="${X + 16 * sg - 7}" y="583" width="14" height="28" rx="3.5" fill="#f4f6f7"/>`);
  const t = crayon(lis); t.disque([H[0] - f * 66, H[1] - 34], 25, NOIR); t.disque(H, r, NOIR);
  return enveloppe(o, j.svg(), bras(-sg, 'loin') + c.svg() + bras(sg, 'pres') + t.svg() + visage(H, r, f, o));
}
function medecin(X, f, lis, o = {}) {
  const r = 68, H = [X + 5 * f, 446], blouse = '#e3e9eb', pli = '#b4c2c8', sg = f >= 0 ? 1 : -1;
  const j = crayon(lis); j.trait([[X - 13, 770], [X - 13, 840], [X - 14, 916]], 22, NOIR); j.trait([[X + 13, 770], [X + 13, 840], [X + 14, 916]], 22, NOIR);
  const bras = (sx, cl) => {
    const c = crayon(lis), E = [X + sx * 46, 558], C = [X + sx * 52, 640], M = [X + sx * 54, 716];
    c.trait([E, C, M], 20, NOIR); c.trait([E, C, [M[0] - sx * .5, M[1] - 24]], 34, blouse);
    return `<g class="bras ${cl}" style="transform-origin:${E[0]}px ${E[1]}px;--a:${-132 * sg}deg">${c.svg()}</g>`;
  };
  const c = crayon(lis), cx = -f * 4;
  c.trait([[X, 528], H], 20, NOIR);
  c.forme(`M${X - 44} 536L${X + 44} 536L${X + 56} 802L${X - 56} 802Z`, blouse, 7);
  c.brut(`<path d="M${X - 16 + cx} 534L${X + cx} 590L${X + 16 + cx} 534Z" fill="#1c5158"/><path d="M${X - 16 + cx} 534L${X + cx} 590L${X + 16 + cx} 534M${X + cx} 590L${X + cx} 800" fill="none" stroke="${pli}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="M${X - 24} 540Q${X - 30} 612 ${X - 4} 622Q${X + 26} 612 ${X + 22} 540" fill="none" stroke="#2c4a52" stroke-width="5" stroke-linecap="round"/><path d="M${X - 4} 622L${X - 4} 652" stroke="#2c4a52" stroke-width="5" stroke-linecap="round"/><circle cx="${X - 4}" cy="662" r="10" fill="#8b9aa1"/>` +
    `<rect x="${X + 18 * sg - 13}" y="672" width="26" height="6" rx="2" fill="${pli}"/>`);
  const t = crayon(lis); t.disque(H, r, NOIR);
  return enveloppe(o, j.svg(), bras(-sg, 'loin') + c.svg() + bras(sg, 'pres') + t.svg() + visage(H, r, f, Object.assign({ lunettes: true }, o)));
}
function adam(X, f, lis, o = {}) {
  const pied = o.pied || 916, r = 58, Py = pied - 118, Ny = Py - 112, H = [X + 3 * f, Ny - 72];
  const j = crayon(lis); j.trait([[X - 10, Py], [X - 11, pied]], 16, NOIR); j.trait([[X + 10, Py], [X + 11, pied]], 16, NOIR);
  j.forme(`M${X - 30} ${Py - 8}L${X + 30} ${Py - 8}L${X + 26} ${Py + 34}L${X - 26} ${Py + 34}Z`, '#264262', 5, false);
  const bras = sx => { const c = crayon(lis), E = [X + sx * 27, Ny + 12], C = [E[0] + sx * 5, E[1] + 54], M = [C[0] + sx * 2, C[1] + 50]; c.trait([E, C, M], 15, NOIR); c.trait([E, [E[0] + sx * 1.5, E[1] + 16]], 29, '#f0b139'); return c.svg(); };
  const c = crayon(lis);
  c.trait([[X, Ny - 6], H], 14, NOIR);
  c.forme(`M${X - 28} ${Ny}L${X + 27} ${Ny}L${X + 36} ${Py + 6}L${X - 34} ${Py + 6}Z`, '#f0b139', 6);
  let epis = `<circle cx="${n(H[0])}" cy="${n(H[1])}" r="${r}" fill="${OR}" transform="translate(${lis[0]} ${lis[1]})"/>`;
  for (let i = 0; i < 3; i++) { const al = (f * (9 + 19 * i) + (1 - Math.abs(f)) * (i - 1) * 17) * Math.PI / 180, ph = al - f * 30 * Math.PI / 180, B = [-(r - 4) * Math.sin(al), -(r - 4) * Math.cos(al)], tg = [Math.cos(al), -Math.sin(al)];
    epis += `<path d="M${n(H[0] + B[0] - 13 * tg[0])} ${n(H[1] + B[1] - 13 * tg[1])}L${n(H[0] + B[0] - 29 * Math.sin(ph))} ${n(H[1] + B[1] - 29 * Math.cos(ph))}L${n(H[0] + B[0] + 13 * tg[0])} ${n(H[1] + B[1] + 13 * tg[1])}Z" fill="${NOIR}"/>`; }
  return enveloppe(o, j.svg(), bras(-1) + c.svg() + bras(1) + epis + `<circle cx="${n(H[0])}" cy="${n(H[1])}" r="${r}" fill="${NOIR}"/>` + visage(H, r, f, Object.assign({ sourcils: false }, o)));
}

