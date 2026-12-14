/* =====================================================================
   HDJ — video/matinee.js : film « La même matinée, avec HDJ »
   (docs/VIDEO-REPONSE.md, version 2, ≈ 3 min 30), base demo/matinee.json
   (fictive), code AAA111, horloge figée au mardi 10/11/2026 08:30.
     export NODE_PATH=$(npm root -g)
     node video/matinee.js --ips 24                       # rendu d'essai
     node video/matinee.js                                # rendu final 60 i/s
     node video/matinee.js --ips 24 --segment probleme-5  # un seul segment
     node video/controle.js <sortie>/HDJ-matinee-sans-son.mp4
   Musique : la nappe de la vidéo d'ouverture, bouclée (période 16 s),
   prise dans --musique fichier (défaut : la vidéo de l'utilisateur dans le
   scratchpad) de --musique-debut s (défaut 68) à +16 s ; 6 dB plus bas.
   Sortie : <scratchpad>/video/matinee/ (ou --sortie dossier) :
   HDJ-matinee.mp4 (avec musique), HDJ-matinee-sans-son.mp4, minutage.json.
   Scènes et configuration : video/scenes-matinee.js (objet CONFIG).
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const studio = require('./studio');
const S = require('./scenes-matinee');

const SP = '/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad';
const SORTIE_DEFAUT = path.join(SP, 'video/matinee');
const MUSIQUE_DEFAUT = path.join(SP, 'v1-utilisateur/original.mp4');
const PERIODE = 16.0;
/* durées prévues par segment, contrôlées par controle.js (± 10 %) */
const PREVU = Object.assign({ ouverture: S.CONFIG.ouverture.prevu, fin: S.CONFIG.fin.prevu }, ...S.PROBLEMES.map(r => ({ [`probleme-${r.n}`]: r.prevu })));

const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const ff = a => { const r = spawnSync('/usr/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr); };

(async () => {
  const a = studio.arguments();
  const st = await studio.ouvrir({ base: a.base || path.join(__dirname, '..', 'demo', 'matinee.json'), code: S.CODE, horloge: S.HORLOGE, ips: a.ips || 60, sortie: a.sortie || SORTIE_DEFAUT, seulement: a.seulement, prevu: PREVU });
  const debut = Date.now();
  let ok = false;
  try {
    await S.preparer(st);
    await st.segment('ouverture'); await S.ouverture(st);
    for (const r of S.PROBLEMES) { await st.segment(`probleme-${r.n}`); await S.jouerProbleme(st, r); }
    await st.segment('fin'); await S.fin(st);
    const r = await st.assembler('HDJ-matinee-sans-son.mp4');
    const V = st.vm, ips = st.ips;
    /* minutage : chronomètre, bascules, sous-titres du film (calque propre), cartons */
    const m = JSON.parse(fs.readFileSync(r.minutage, 'utf8'));
    m.chronometre = Object.assign({ mesure: `temps du film, de l'apparition du tableau de bord à la réponse de la scène « ${S.CONFIG.chrono.arretApres} » (cartons compris, sans accélération ni saut)`, debut: +(V.chrono.f0 / ips).toFixed(3), fin: +(V.chrono.fFin / ips).toFixed(3) }, st.mesure);
    m.bascules = S.PROBLEMES.map(p => ({ probleme: p.n, etiquette: p.etiquette, temps: V.bascules[p.n] != null ? +(V.bascules[p.n] / ips).toFixed(3) : null }));
    m.sousTitres = (V.journalST || []).map(x => ({ ligne1: x.l1.replace(/\*/g, ''), ligne2: x.l2, debut: +(x.f0 / ips).toFixed(3), fin: +(((x.f1 != null ? x.f1 : st.f) + st.n(0.27)) / ips).toFixed(3), affichage: +(((x.f1 != null ? x.f1 : st.f) - x.f0) / ips).toFixed(3), complement: 0 }));
    m.fondusNoir = (V.fondus || []).map(([a, b]) => [+(a / ips).toFixed(3), +(b / ips).toFixed(3)]);   /* fondus au noir voulus (charte de la vidéo d'ouverture) */
    m.film = 'HDJ-matinee.mp4';
    fs.writeFileSync(r.minutage, JSON.stringify(m, null, 2));
    /* musique : nappe bouclée, −6 dB, fondus 1 s / 2 s */
    const src = opt('--musique', MUSIQUE_DEFAUT), t0 = +opt('--musique-debut', 68);
    if (fs.existsSync(src)) {
      const boucle = path.join(st.sortie, 'nappe-16s.wav'), piste = path.join(st.sortie, 'musique.m4a'), D = r.duree;
      ff(['-i', src, '-ss', String(t0), '-t', String(PERIODE), '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', boucle]);   /* l'original est mono : gardé mono ici (un passage en stéréo par -ac baisserait le niveau de 3 dB) */
      ff(['-stream_loop', '-1', '-i', boucle, '-t', D.toFixed(3), '-af', `pan=stereo|c0=c0|c1=c0,volume=-6dB,afade=t=in:st=0:d=1,afade=t=out:st=${(D - 2).toFixed(3)}:d=2`, '-c:a', 'aac', '-b:a', '192k', piste]);
      ff(['-i', r.film, '-i', piste, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', path.join(st.sortie, 'HDJ-matinee.mp4')]);
      fs.rmSync(boucle, { force: true });
      m.musique = { source: path.basename(src), debut: t0, periode: PERIODE, niveau: '-6 dB', fondus: '1 s / 2 s' };
      fs.writeFileSync(r.minutage, JSON.stringify(m, null, 2));
    } else console.log(`  attention : musique introuvable (${src}) : film sans son seulement`);
    const b = st.bilanRendu();
    console.log(`Film : ${path.join(st.sortie, 'HDJ-matinee.mp4')} (${r.duree.toFixed(2)} s) et ${r.film}`);
    console.log(`Chronomètre figé : ${st.mesure.affiche} (${st.mesure.secondes} s de film)`);
    console.log(`Rendu : ${b.images} images en ${((Date.now() - debut) / 1000).toFixed(1)} s (${b.imagesParSeconde} i/s)`);
    if (r.duree < 195 || r.duree > 220) console.log(`  attention : durée ${r.duree.toFixed(1)} s hors de 3 min 15 – 3 min 40`);
    ok = true;
  } catch (e) {
    console.error('Échec du film :', e && e.stack || e);
    try { await st.page.screenshot({ path: path.join(st.sortie, 'echec.png') }); console.error('Capture : ' + path.join(st.sortie, 'echec.png')); } catch (x) { /* page fermée */ }
  } finally {
    await st.fermer();
    process.exit(ok ? 0 : 1);
  }
})();
