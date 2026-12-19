/* =====================================================================
   HDJ — video/matinee.js : film « La même matinée, avec HDJ », version 3
   (docs/VIDEO-REPONSE.md), réponse à la vidéo des problèmes « Arrêt sur
   image ». Base demo/matinee.json (fictive), code AAA111, horloge figée au
   mardi 10/11/2026 08:30.
     export NODE_PATH=$(npm root -g)
     node video/matinee.js --ips 24 --sortie <dossier d'essai>   # essai rapide
     node video/matinee.js                      # version complète, 60 i/s
     node video/matinee.js --courte             # version courte, mêmes scènes
     node video/matinee.js --segment reponse-5  # un seul segment (les autres sont repris)
     node video/matinee.js --rappels            # seulement les dix rappels (quand les images d'arrêt arrivent)
     node video/controle.js <sortie>/HDJ-matinee-v3-sans-son.mp4
   Options : --arrets dossier (images arret-01.png … arret-10.png de la
   vidéo des problèmes ; défaut CONFIG.rappel.dossier ; image absente =
   carton provisoire) ; --arrets-gris (essai avec des images en couleur) ;
   --musique fichier, --musique-debut s (nappe de 16 s bouclée, 6 dB plus bas) ;
   --sortie dossier ; --ips N ; --problemes 3,7 (mise au point : seulement
   ces problèmes, dans un dossier d'essai).
   Sorties (jamais dans le dépôt) : <scratchpad>/video/matinee-v3/ pour la
   version complète, …/matinee-v3/courte/ pour la courte : un fichier par
   segment (ouverture, rappel-N, reponse-N, fin), le film avec musique, le
   film sans son, minutage.json. Le film court avec musique est aussi copié
   à côté du film complet.
   Scènes et configuration : video/scenes-matinee.js (objet CONFIG).
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const studio = require('./studio');
const S = require('./scenes-matinee');

const SORTIE = path.join(S.SCRATCHPAD, 'video/matinee-v3');
const MUSIQUES = [path.join(S.SCRATCHPAD, 'v1-utilisateur/original.mp4'), '/root/.claude/uploads/d683416b-3238-53e6-a9a0-b6d3024a5424/76f21db8-Hopital_de_jour_systeme_actuel.mp4'];
const PERIODE = 16.0;

const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; }, drapeau = n => argv.includes(n);
const ff = a => { const r = spawnSync('/usr/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr); };

(async () => {
  const a = studio.arguments();
  const V = S.CONFIG.versions[drapeau('--courte') ? 'courte' : 'complete'];
  /* durées prévues par segment, contrôlées par controle.js (± 10 %) */
  const PREVU = Object.assign({ ouverture: V.prevu.ouverture, fin: V.prevu.fin }, ...S.PROBLEMES.map((r, i) => ({ [`rappel-${r.n}`]: V.prevu.rappel, [`reponse-${r.n}`]: V.prevu.reponse[i] })));
  const sortieDefaut = V.court ? path.join(SORTIE, 'courte') : SORTIE, sortie = a.sortie || sortieDefaut;
  const seulement = (a.seulement || []).concat(drapeau('--rappels') ? S.PROBLEMES.map(r => `rappel-${r.n}`) : []);
  const st = await studio.ouvrir({ base: a.base || path.join(__dirname, '..', 'demo', 'matinee.json'), code: S.CODE, horloge: S.HORLOGE, ips: a.ips || 60, sortie, seulement, prevu: PREVU });
  const debut = Date.now();
  let ok = false;
  try {
    await S.preparer(st, { version: V.nom, arrets: opt('--arrets', null), arretsGris: drapeau('--arrets-gris') });
    await st.segment('ouverture'); await S.ouverture(st);
    const choisis = opt('--problemes', null) ? opt('--problemes').split(',').map(Number) : null;   /* essai de mise au point : quelques problèmes seulement */
    for (const r of S.PROBLEMES) {
      if (choisis && !choisis.includes(r.n)) continue;
      await st.segment(`rappel-${r.n}`); await S.rappel(st, r);
      await st.segment(`reponse-${r.n}`); await S.reponse(st, r);
    }
    await st.segment('fin'); await S.fin(st);
    const sansSon = `${V.fichier}-sans-son.mp4`, avecSon = `${V.fichier}.mp4`;
    const r = await st.assembler(sansSon);
    const M = st.vm, ips = st.ips, t = f => (f == null ? null : +(f / ips).toFixed(3));
    /* minutage : chronomètre, problèmes (rappel, image noire, réponse, bascule), sous-titres du film, fondus, cadres, images à extraire */
    const m = JSON.parse(fs.readFileSync(r.minutage, 'utf8'));
    m.version = V.nom;
    m.chronometre = Object.assign({ mesure: `temps du film, du premier écran de l'application à la réponse de la scène « ${S.CONFIG.chrono.arretApres} » (rappels compris, sans accélération)`, debut: t(M.chrono.f0), fin: t(M.chrono.fFin) }, st.mesure);
    m.problemes = S.PROBLEMES.map(p => { const R = M.rappels[p.n] || {}; return { numero: p.n, etiquette: p.etiquette, scene: p.scene, segments: [`rappel-${p.n}`, `reponse-${p.n}`], image: R.image || null, rappel: t(R.debut), noir: t(R.noir), reponse: t(R.reponse), bascule: t(M.bascules[p.n]), fin: t(R.fin) }; });
    m.noirs = { explication: "pour chaque problème : instant de l'image entièrement noire entre le rappel et la réponse (dernière image du segment rappel-N ; la réponse commence à l'image suivante)", instants: m.problemes.map(p => p.noir) };
    m.arrets = { dossier: st.arretsDossier, presentes: Object.keys(st.arrets).length, provisoires: S.PROBLEMES.filter(p => !st.arrets[p.n]).map(p => p.n) };
    m.bascules = m.problemes.map(p => ({ probleme: p.numero, etiquette: p.etiquette, temps: p.bascule }));
    m.final = Object.fromEntries(Object.entries(M.temps).map(([k, f]) => [k, t(f)]));
    m.sousTitres = (M.journalST || []).map(x => ({ ligne1: x.l1.replace(/\*/g, ''), ligne2: x.l2, debut: t(x.f0), fin: t((x.f1 != null ? x.f1 : st.f) + st.n(0.27)), affichage: t((x.f1 != null ? x.f1 : st.f) - x.f0), complement: 0 }));
    m.fondusNoir = (M.fondus || []).map(([x, y]) => [t(x), t(y)]);   /* fondus au noir voulus (charte de la vidéo de l'utilisateur) */
    m.zoomMax = S.CONFIG.zoomMax;                                    /* lu par controle.js (défaut 1,8) */
    m.cadres = M.cadres;                                              /* cadres choisis et texte éventuellement coupé par une incrustation */
    const v = V.rappel, deux = n => String(n).padStart(2, '0');
    m.images = [{ nom: '00-ouverture', temps: +(V.ouverture - 0.9).toFixed(2) }]
      .concat(...m.problemes.map(p => [{ nom: `${deux(p.numero)}-a-rappel`, temps: +(p.rappel + v.entree + v.tenue * 0.7).toFixed(2) }, { nom: `${deux(p.numero)}-b-bascule`, temps: +(p.bascule + 0.9).toFixed(2) }]))
      .concat(Object.entries(m.final).map(([k, x], i) => ({ nom: `final-${i + 1}-${k}`, temps: +(x - 0.25).toFixed(2) })));   /* extraites par controle.js dans images/ */
    m.film = avecSon;
    fs.writeFileSync(r.minutage, JSON.stringify(m, null, 2));
    /* musique : nappe bouclée, −6 dB, fondus 1 s / 2 s */
    const src = opt('--musique', MUSIQUES.find(f => fs.existsSync(f)) || MUSIQUES[0]), t0 = +opt('--musique-debut', 68);
    if (fs.existsSync(src)) {
      const boucle = path.join(st.sortie, 'nappe-16s.wav'), piste = path.join(st.sortie, 'musique.m4a'), duree = r.duree;
      ff(['-i', src, '-ss', String(t0), '-t', String(PERIODE), '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', boucle]);   /* l'original est mono : gardé mono ici (un passage en stéréo par -ac baisserait le niveau de 3 dB) */
      ff(['-stream_loop', '-1', '-i', boucle, '-t', duree.toFixed(3), '-af', `pan=stereo|c0=c0|c1=c0,volume=-6dB,afade=t=in:st=0:d=1,afade=t=out:st=${(duree - 2).toFixed(3)}:d=2`, '-c:a', 'aac', '-b:a', '192k', piste]);
      ff(['-i', r.film, '-i', piste, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', path.join(st.sortie, avecSon)]);
      fs.rmSync(boucle, { force: true });
      m.musique = { source: path.basename(src), debut: t0, periode: PERIODE, niveau: '-6 dB', fondus: '1 s / 2 s' };
      fs.writeFileSync(r.minutage, JSON.stringify(m, null, 2));
      if (V.court && path.resolve(sortie) === path.resolve(sortieDefaut)) { fs.copyFileSync(path.join(st.sortie, avecSon), path.join(SORTIE, avecSon)); fs.copyFileSync(r.minutage, path.join(SORTIE, 'minutage-courte.json')); }
    } else console.log(`  attention : musique introuvable (${src}) : film sans son seulement`);
    const b = st.bilanRendu();
    console.log(`Film (${V.nom}) : ${path.join(st.sortie, avecSon)} (${r.duree.toFixed(2)} s) et ${r.film}`);
    console.log(`Chronomètre figé : ${st.mesure.affiche} (${st.mesure.secondes} s de film)`);
    console.log(`Images d'arrêt : ${m.arrets.presentes} sur ${S.PROBLEMES.length}${m.arrets.provisoires.length ? ` (carton provisoire pour ${m.arrets.provisoires.join(', ')})` : ''}`);
    console.log(`Rendu : ${b.images} images en ${((Date.now() - debut) / 1000).toFixed(1)} s (${b.imagesParSeconde} i/s)`);
    if (r.duree < V.duree[0] || r.duree > V.duree[1]) console.log(`  attention : durée ${r.duree.toFixed(1)} s hors de ${V.duree[0]}–${V.duree[1]} s`);
    const coupes = (M.cadres || []).filter(x => x.cadre === 'bascule' && x.coupe > 200);
    if (coupes.length) console.log(`  attention : texte coupé par une incrustation à la bascule des problèmes ${coupes.map(x => x.probleme).join(', ')} (voir cadres dans minutage.json)`);
    ok = true;
  } catch (e) {
    console.error('Échec du film :', e && e.stack || e);
    try { await st.page.screenshot({ path: path.join(st.sortie, 'echec.png') }); console.error('Capture : ' + path.join(st.sortie, 'echec.png')); } catch (x) { /* page fermée */ }
  } finally {
    await st.fermer();
    process.exit(ok ? 0 : 1);
  }
})();
