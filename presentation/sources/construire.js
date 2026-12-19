// Fabrique presentation.html et presentation-courte.html (un seul fichier chacun, tout embarqué, aucune requête réseau).
// Usage : node construire.js [dossier de sortie]
const fs = require('fs'), path = require('path');
const ici = __dirname, src = f => fs.readFileSync(path.join(ici, 'src', f), 'utf8');
const sortie = process.argv[2] || '/home/user/Ryze/presentation';
const police = (paquet, fichier, famille, graisse) => `@font-face{font-family:'${famille}';font-style:normal;font-weight:${graisse};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ici, 'node_modules/@fontsource', paquet, 'files', fichier)).toString('base64')}) format('woff2')}`;
const polices = [police('inter', 'inter-latin-700-normal.woff2', 'Inter', 700), police('kalam', 'kalam-latin-400-normal.woff2', 'Kalam', 400), police('kalam', 'kalam-latin-700-normal.woff2', 'Kalam', 700)].join('\n');
// Écrans des autres équipes (ecran-NN.js : A. CSS en commentaire, B. JavaScript, C. ligne de la liste en commentaire).
const dossierEquipes = path.join(ici, '..', 'ecrans'), integres = [], manquants = [];
let cssEquipes = '', jsEquipes = '';
const SANS_LEGENDE = ['02', '03', '04', '12'];   // la phrase est déjà écrite sur l'écran : le bandeau reste à la demande (touche S)
for (const num of ['02', '03', '04', '07', '08', '09', '11', '12']) {
  const f = path.join(dossierEquipes, `ecran-${num}.js`);
  if (!fs.existsSync(f)) { manquants.push(num); continue; }
  const t = fs.readFileSync(f, 'utf8');
  // le CSS est donné en commentaire (entre <css> et </css>, ou entre « A. CSS — début » et « fin ») ; la ligne de la liste commence par « { max: »
  const css = t.match(/^<css>[ \t]*\n([\s\S]*?)^<\/css>/m) || t.match(/A\. CSS[^\n]*début[^\n]*\n([\s\S]*?)\n[^\n]*A\. CSS[^\n]*fin/), ligne = t.match(/^\s*(\{ max:.*\}),?\s*$/m);
  if (!ligne) { manquants.push(num + ' (format inattendu)'); continue; }
  if (css) cssEquipes += `\n/* écran ${num} */\n` + css[1];
  // légendes automatiques : gardées seulement là où la phrase n'est écrite nulle part ailleurs sur l'écran (8 et 11) ; sinon touche S
  jsEquipes += `\n${t.replace(/^<css>[ \t]*\n[\s\S]*?^<\/css>/m, '')}\nECRAN_F${num} = ${ligne[1].trim()};\n` + (SANS_LEGENDE.includes(num) ? `delete ECRAN_F${num}.sous;\n` : '');
  integres.push(num);
}
console.log('écrans intégrés :', integres.join(', ') || 'aucun', '| écrans de secours :', manquants.join(', ') || 'aucun');
const fPersos = path.join(dossierEquipes, 'personnages-equipe.js');
const persos = fs.existsSync(fPersos) ? fs.readFileSync(fPersos, 'utf8') + '\n' + (fs.existsSync(path.join(ici, 'src', 'raccord-personnages.txt')) ? src('raccord-personnages.txt') : '') : '';
console.log('personnages de l’équipe :', persos ? 'fichier commun' : 'dessins de secours');
jsEquipes = persos + jsEquipes + `\nif (typeof personne9 === 'function') personne9 = (X, f, lis, o) => (o.prenom === 'Ahmed' ? pAhmed : pYoussef)(X, f, lis, o);   // écran 9 : mêmes personnages que partout\n`;
const fichiers = fs.readdirSync(path.join(ici, 'src')).filter(f => f.endsWith('.js')).sort();
const lire = f => (persos && f.startsWith('1b-') ? 'let pYoussef, pAhmed, pProf;   // branchés plus bas sur les personnages communs\n' : src(f));
const js = fichiers.filter(f => f < '5').map(lire).join('\n') + jsEquipes + fichiers.filter(f => f >= '5').map(src).join('\n');
const page = courte => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>HDJ — présentation${courte ? ' (version courte)' : ''}</title>
<style>
${polices}
${src('style.css')}
${cssEquipes}
</style>
</head>
<body>
<div id="cadre">
  <div id="scene" tabindex="0" role="application" aria-label="Présentation HDJ : flèche droite ou espace pour avancer, flèche gauche pour reculer, S pour le sous-titre, F pour le plein écran">
    <div id="monde"></div>
    <div id="avant"></div>
    <div id="vignette"></div>
    <div id="soustitre" aria-live="polite"><span></span></div>
    <div id="repere"></div>
    <div id="pas"><b></b></div>
    <div id="cinema"></div>
    <button id="plein" type="button" aria-label="Plein écran" title="Plein écran (touche F)"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div id="aide">→ ou espace : avancer · ← : reculer · S : sous-titre · F : plein écran</div>
  </div>
  <p id="astuce">Touchez pour avancer, balayez vers la droite pour reculer. Tournez le téléphone pour voir plus grand.</p>
</div>
${src('defs.svg')}
<script>
(function () {
'use strict';
const COURTE = ${courte};
${js}
})();
</script>
</body>
</html>
`;
fs.mkdirSync(sortie, { recursive: true });
for (const [nom, courte] of [['presentation.html', false], ['presentation-courte.html', true]]) { const p = page(courte); fs.writeFileSync(path.join(sortie, nom), p); console.log(nom, Math.round(p.length / 1024) + ' Ko'); }
