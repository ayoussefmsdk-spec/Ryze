/* ------------------------------------------------------------------ la présentation
   Un écran = une fonction de dessin et une ligne dans ECRANS (max : nombre d'appuis ; pas : fonction appelée à chaque appui ;
   sous : légendes automatiques par étape ; video : fichier lancé au premier appui). L'ordre de la liste est celui du conducteur :
   ECRANS[n - 1] est l'écran n, son dessin porte l'identifiant « st » + n, son étape est etat[n - 1]. */
const ECRANS = [
  { max: 0, dessin: ecranTitre },                                                                                   //  1 titre
  ECRAN_F02,                                                                                                        //  2 les MICI de l'enfant
  ECRAN_F03,                                                                                                        //  3 une maladie lourde pour l'enfant
  { max: 3, dessin: ecranTraitement },                                                                              //  4 un traitement complexe
  ECRAN_F04,                                                                                                        //  5 des traitements puissants
  { max: 4, dessin: ecranAnnee, pas: pasAnnee, sous: { 0: '', 2: 'Planifier <b>sans rien sauter</b>.', 4: 'Une erreur d’action fait du bruit. Un oubli est <b>silencieux</b>.' } },   //  6 l'année d'un enfant
  ECRAN_F07,                                                                                                        //  7 le projet
  { max: 1, dessin: () => ecranProjection('PREMIÈRE VIDÉO', 'Une matinée sur papier', `2${I}min${I}28`), video: 'videos/une-matinee-sur-papier.mp4' },   //  8
  ECRAN_F09,                                                                                                        //  9 un problème, une réponse
  { max: 6, dessin: ecranSysteme, pas: pasSysteme },                                                                // 10 tout réuni dans un système
  ECRAN_F08,                                                                                                        // 11 nos choix
  { max: 1, dessin: () => ecranProjection('DEUXIÈME VIDÉO', 'La même matinée, avec HDJ', COURTE ? `1${I}min${I}36` : `2${I}min${I}51`), video: COURTE ? 'videos/la-meme-matinee-avec-hdj-courte.mp4' : 'videos/la-meme-matinee-avec-hdj.mp4' },   // 12
  ECRAN_F11,                                                                                                        // 13 les avantages
  ECRAN_F12,                                                                                                        // 14 limites et suite
  { max: 4, dessin: ecranConclusion },                                                                              // 15 conclusion
];
/* Sous-titres à la demande (touche S) : le texte du conducteur, écran par écran. */
const SOUS_TITRES = {
  1: 'Planifier, suivre, <b>sécuriser</b> les biothérapies de l’enfant.',
  2: 'Des maladies <b>en augmentation</b>, des enfants suivis pendant des années.',
  3: 'Le corps, le moral, <b>l’école</b>.',
  4: 'Quatre molécules, quatre rythmes, <b>une dose qui suit le poids</b>.',
  5: 'Des traitements puissants\u00a0: il faut <b>un suivi rigoureux</b>.',
  6: 'Une erreur d’action fait du bruit. Un oubli est <b>silencieux</b>.',
  7: 'Un projet confié par <b>la Pr\u00a0Bensabahia</b>.',
  9: 'Un problème, <b>une réponse</b>.',
  10: 'Chaque décision\u00a0: <b>l’équipe</b>.',
  11: 'Un PC, sans Internet\u00a0: <b>aucune donnée ne sort</b> de l’hôpital.',
  13: 'L’information est là <b>avant la question</b>.',
  14: 'La suite\u00a0: <b>mesurer</b>, après six à douze mois d’usage.',
  15: 'La même équipe. <b>Un autre système.</b>',
};
/* Version courte : mêmes écrans, moins nombreux, et la démonstration courte. */
const PARCOURS = COURTE ? [1, 4, 6, 7, 8, 9, 10, 12, 13, 15] : ECRANS.map((E, i) => i + 1);
const DECOR_AVANT = { 2: 0, 3: 1, 4: 5, 5: 3, 6: 1, 7: 5, 8: 2, 9: 3, 10: 4, 11: 1, 12: 2, 13: 5, 14: 3, 15: 5 };   // ce qu'on croise avant d'arriver à l'écran n
if (typeof entrePateres === 'function') { DECORS.push(entrePateres); DECOR_AVANT[3] = DECORS.length - 1; }          // décors de couloir fournis avec la toise et les voyants
if (typeof entreExtincteur === 'function') { DECORS.push(entreExtincteur); DECOR_AVANT[6] = DECORS.length - 1; }

const scene = $('scene'), monde = $('monde'), avant = $('avant'), cadre = $('cadre'), cinema = $('cinema');
const NB = PARCOURS.length;
let html = `<div class="mur"></div><div class="cimaise"></div><div class="sol"></div>`;
PARCOURS.forEach((num, p) => {
  let dessin;
  try { dessin = ECRANS[num - 1].dessin(); } catch (err) { console.error('Écran ' + num + ' : ' + err.message); dessin = centre() + T(960, 520, 60, 'Écran ' + num, { a: 'middle' }); }
  html += `<svg class="st" id="st${num}" style="left:${p * P}px" width="1920" height="1080" viewBox="0 0 1920 1080">${dessin}</svg>`;
  if (p < NB - 1) html += `<svg class="entre" style="left:${p * P + 1920}px" width="560" height="1080" viewBox="0 0 560 1080" aria-hidden="true">${DECORS[p ? DECOR_AVANT[PARCOURS[p + 1]] : 0]()}</svg>`;
});
monde.innerHTML = html;
const LARG = (NB - 1) * P + 1920;
monde.style.width = LARG + 'px';
monde.querySelectorAll('.mur,.cimaise,.sol').forEach(e => { e.style.width = (LARG + 1400) + 'px'; });
let piliers = '';
for (let i = 0; i < NB - 1; i++) piliers += `<div class="pilier" style="left:${Math.round(960 + PARALLAXE * (i + .5) * P - 120)}px"></div>`;
avant.innerHTML = piliers;
$('repere').innerHTML = PARCOURS.map(() => '<i></i>').join('');
$('pas').style.width = (NB * 24 - 9) + 'px';
const stations = [], sousT = $('soustitre'), reperes = [...$('repere').children];
PARCOURS.forEach(num => { stations[num - 1] = $('st' + num); });
const etat = ECRANS.map(() => -1);
let ecran = PARCOURS[0] - 1, pos = 0, minuterie = 0, arrivee = null, minSous = 0, sousActif = false;

/* ---- cinéma : la vidéo en plein cadre (écrans 6 et 10). Fichier absent : l'écran de titre reste, la suite fonctionne. */
const VIDEOS = {};
PARCOURS.forEach(num => {
  const E = ECRANS[num - 1]; if (!E.video) return;
  const v = document.createElement('video'), V = VIDEOS[num - 1] = { v, dispo: null, fini: false };
  v.preload = 'metadata'; v.playsInline = true;
  v.addEventListener('loadedmetadata', () => { V.dispo = true; });
  v.addEventListener('error', () => { V.dispo = false; if (etat[num - 1] === 1) { appliquer(num - 1, 0); afficher(); } });
  v.addEventListener('ended', () => { V.fini = true; });
  v.src = E.video;
  cinema.appendChild(v);
});
const maxDe = i => (VIDEOS[i] && VIDEOS[i].dispo === false ? 0 : ECRANS[i].max);
function cine(i, k, sec) {
  const V = VIDEOS[i];
  if (k === 1 && !sec && V.dispo !== false) {
    V.fini = false; V.v.classList.add('ici'); cinema.classList.add('on');
    try { V.v.currentTime = 0; } catch (e) { /* pas encore chargée */ }
    const p = V.v.play();
    if (p && p.catch) p.catch(() => { if (V.v.error || V.v.networkState === 3) { V.dispo = false; if (etat[i] === 1) { appliquer(i, 0); afficher(); } } });
  } else {
    V.v.pause(); cinema.classList.remove('on');
    setTimeout(() => { if (etat[i] !== 1) V.v.classList.remove('ici'); }, 500);
  }
}
function finVideo(V) { V.v.pause(); V.fini = true; try { if (isFinite(V.v.duration)) V.v.currentTime = Math.max(0, V.v.duration - .05); } catch (e) { /* reste où elle est */ } }
function pauseVideo() {
  const V = VIDEOS[ecran];
  if (!V || etat[ecran] !== 1 || V.fini) return false;
  if (V.v.paused) { const p = V.v.play(); if (p && p.catch) p.catch(() => {}); } else V.v.pause();
  return true;
}

function appliquer(i, k, sec) {
  const st = stations[i], av = etat[i]; if (!st) return;
  etat[i] = k;
  if (sec) scene.classList.add('sec');
  st.dataset.e = k;
  st.querySelectorAll('[data-s]').forEach(e => { const s = +e.dataset.s, f = e.dataset.f === undefined ? 99 : +e.dataset.f; e.classList.toggle('on', k >= s && k < f); e.classList.toggle('passee', k >= s); });
  if (ECRANS[i].pas) try { ECRANS[i].pas(k, av, sec); } catch (err) { console.error('Écran ' + (i + 1) + ' : ' + err.message); }
  if (VIDEOS[i]) cine(i, k, sec);
  if (sec) { void scene.offsetWidth; scene.classList.remove('sec'); }
}
function sousTitre(h) {
  const sp = sousT.firstElementChild;
  clearTimeout(minSous);
  if (!h) { sousT.classList.remove('on'); return; }
  if (sousT.classList.contains('on') && sp.innerHTML !== h) { sousT.classList.remove('on'); minSous = setTimeout(() => { sp.innerHTML = h; sousT.classList.add('on'); }, 250); }
  else { sp.innerHTML = h; sousT.classList.add('on'); }
}
function afficher() {
  const E = ECRANS[ecran], k = etat[ecran]; let h = '';
  if (sousActif) h = SOUS_TITRES[ecran + 1] || (typeof E.sous === 'string' ? E.sous : '');
  else if (E.sous && typeof E.sous === 'object') for (let j = 0; j <= k; j++) if (E.sous[j] !== undefined) h = E.sous[j];
  sousTitre(k < 0 ? '' : h);
  reperes.forEach((r, j) => { r.className = j === pos ? 'ici' : j < pos ? 'vu' : ''; });
  const m = maxDe(ecran);
  $('pas').firstElementChild.style.width = (m ? Math.max(0, k) / m * 100 : 100) + '%';
}
function camera(p, duree) {
  monde.style.transitionDuration = avant.style.transitionDuration = duree + 's';
  monde.style.transform = `translate3d(${-p * P}px,0,0)`;
  avant.style.transform = `translate3d(${-PARALLAXE * p * P}px,0,0)`;
}
function adresse() { try { if (location.hash !== '#' + (pos + 1)) history.replaceState(null, '', '#' + (pos + 1)); } catch (e) { /* sans adresse */ } }
function voyager(p, k, immediat) {
  if (arrivee) { clearTimeout(minuterie); const a = arrivee; arrivee = null; a(); }
  const depuis = ecran, posDepuis = pos, i = PARCOURS[p] - 1, enArriere = k === 'max', duree = immediat ? 0 : Math.min(2.5, 1.2 + .5 * Math.abs(p - posDepuis));
  if (VIDEOS[depuis] && etat[depuis] === 1) appliquer(depuis, 0);          // la vidéo s'efface, le couloir reprend
  pos = p; ecran = i;
  stations[i].classList.add('vivant');
  appliquer(i, enArriere ? (VIDEOS[i] ? 0 : maxDe(i)) : -1, true);
  camera(p, duree);
  sousTitre('');
  reperes.forEach((r, j) => { r.className = j === pos ? 'ici' : j < pos ? 'vu' : ''; });
  adresse();
  arrivee = () => {
    arrivee = null;
    stations.forEach((st, j) => { if (st && j !== i) st.classList.remove('vivant'); });
    if (!enArriere) appliquer(i, 0);
    if (posDepuis > p) appliquer(depuis, -1, true);
    afficher();
  };
  minuterie = setTimeout(arrivee, immediat ? 60 : Math.max(0, duree * 1000 - 480));
}
function suivant() {
  $('aide').classList.add('vue');
  if (arrivee) { clearTimeout(minuterie); arrivee(); return; }
  const V = VIDEOS[ecran];
  if (V && etat[ecran] === 1 && !V.fini) { finVideo(V); return; }           // pendant la vidéo : aller à sa dernière image
  if (etat[ecran] < maxDe(ecran)) { appliquer(ecran, etat[ecran] + 1); afficher(); }
  else if (pos < NB - 1) voyager(pos + 1, 0);
}
function precedent() {
  if (arrivee) { clearTimeout(minuterie); arrivee(); }
  if (etat[ecran] > 0) { appliquer(ecran, etat[ecran] - 1); afficher(); }
  else if (pos > 0) voyager(pos - 1, 'max');
}
function pleinEcran() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* refusé : on reste dans la fenêtre */ }
}
function echelle() {
  const cs = getComputedStyle(cadre), l = cadre.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = cadre.clientHeight;
  scene.style.setProperty('--k', Math.max(.05, Math.min(l / 1920, h / 1080)));
  scene.style.left = (parseFloat(cs.paddingLeft) + l / 2) + 'px';
}
const duHash = () => { const v = parseInt(location.hash.slice(1), 10); return v >= 1 && v <= NB ? v - 1 : -1; };

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('button'))) return;
  const t = e.key;
  if (t === ' ' || t === 'Spacebar') { e.preventDefault(); if (!pauseVideo()) suivant(); }          // espace : pause pendant la vidéo
  else if (t === 'ArrowRight' || t === 'PageDown' || t === 'Enter') { e.preventDefault(); suivant(); }   // PageDown, PageUp : télécommande
  else if (t === 'ArrowLeft' || t === 'PageUp' || t === 'Backspace') { e.preventDefault(); precedent(); }
  else if (t === 's' || t === 'S') { sousActif = !sousActif; afficher(); }
  else if (t === 'f' || t === 'F') pleinEcran();
  else if (t === 'Home') voyager(0, 0);
  else if (t >= '1' && t <= '9' && +t <= NB) { if (+t - 1 !== pos) voyager(+t - 1, 0); }
});
let touche = null, dernierGeste = 0;
scene.addEventListener('touchstart', e => { const p = e.changedTouches[0]; touche = [p.clientX, p.clientY]; }, { passive: true });
scene.addEventListener('touchend', e => {
  if (!touche) return; const p = e.changedTouches[0], dx = p.clientX - touche[0], dy = p.clientY - touche[1]; touche = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { dernierGeste = Date.now(); if (dx < 0) suivant(); else precedent(); }
}, { passive: true });
scene.addEventListener('click', () => { if (Date.now() - dernierGeste > 500 && !pauseVideo()) suivant(); });
$('plein').hidden = !document.documentElement.requestFullscreen;
$('plein').addEventListener('click', e => { e.stopPropagation(); pleinEcran(); try { scene.focus({ preventScroll: true }); } catch (x) { /* sans importance */ } });
let repos = 0;                                              // le pointeur s'efface quand on ne le bouge plus
const reveil = () => { scene.classList.remove('oisif'); clearTimeout(repos); repos = setTimeout(() => scene.classList.add('oisif'), 2500); };
addEventListener('mousemove', reveil); reveil();
addEventListener('resize', echelle);
document.addEventListener('fullscreenchange', echelle);
addEventListener('hashchange', () => { const v = duHash(); if (v >= 0 && v !== pos) voyager(v, 0); });

echelle();
PARCOURS.forEach(num => appliquer(num - 1, -1, true));
voyager(Math.max(0, duHash()), 0, true);
try { scene.focus({ preventScroll: true }); } catch (e) { /* sans importance */ }
