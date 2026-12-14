/* =====================================================================
   HDJ — video/matinee.js : film « La même matinée, avec HDJ »
   (docs/VIDEO-REPONSE.md, ≈ 3 min), base demo/matinee.json (fictive),
   code AAA111, horloge figée au lundi 9/11/2026 08:00.
     export NODE_PATH=$(npm root -g)
     node video/matinee.js --ips 24               # rendu d'essai
     node video/matinee.js                        # rendu final 60 i/s
     node video/matinee.js --ips 24 --segment repere-2   # un seul segment
     node video/controle.js <sortie>/HDJ-matinee.mp4
   Sortie : <scratchpad>/video/matinee/ (ou --sortie dossier).
   Scènes et configuration (repères, textes, dessin, compteur, valeurs) :
   video/scenes-matinee.js (objet CONFIG).
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const studio = require('./studio');
const S = require('./scenes-matinee');

const SORTIE_DEFAUT = '/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad/video/matinee';
/* durées prévues par segment (CONFIG : ouverture, chaque repère, fin), contrôlées par controle.js (± 10 %) */
const PREVU = Object.assign({ ouverture: S.CONFIG.ouverture.prevu, fin: S.CONFIG.fin.prevu }, ...S.REPERES.map(r => ({ [`repere-${r.n}`]: r.prevu })));

(async () => {
  const a = studio.arguments();
  const st = await studio.ouvrir({ base: a.base || path.join(__dirname, '..', 'demo', 'matinee.json'), code: S.CODE, horloge: S.HORLOGE, ips: a.ips || 60, sortie: a.sortie || SORTIE_DEFAUT, seulement: a.seulement, prevu: PREVU });
  const debut = Date.now();
  let ok = false;
  try {
    await S.preparer(st);
    await st.segment('ouverture');  await S.ouverture(st);
    for (const r of S.REPERES) { await st.segment(`repere-${r.n}`); await S.jouerRepere(st, r); }
    await st.segment('fin');        await S.fin(st);
    const r = await st.assembler('HDJ-matinee.mp4');
    /* chronomètre : valeur figée, en temps de film (images / ips) */
    const m = JSON.parse(fs.readFileSync(r.minutage, 'utf8'));
    m.chronometre = Object.assign({ mesure: `temps du film, du premier écran de l’application à la réponse de la scène « ${S.CONFIG.chrono.arretApres} » (cartons de rappel compris, sans accélération)`, debut: +(st.vm.chrono.f0 / st.ips).toFixed(3), fin: +(st.vm.chrono.fFin / st.ips).toFixed(3) }, st.mesure);
    m.repèresCoches = Object.fromEntries(Object.entries(st.vm.coches).map(([k, f]) => [k, +(f / st.ips).toFixed(3)]));
    fs.writeFileSync(r.minutage, JSON.stringify(m, null, 2));
    const b = st.bilanRendu();
    console.log(`Film : ${r.film} (${r.duree.toFixed(2)} s)`);
    console.log(`Chronomètre figé : ${st.mesure.affiche} (${st.mesure.secondes} s de film)`);
    console.log(`Rendu : ${b.images} images en ${((Date.now() - debut) / 1000).toFixed(1)} s (${b.imagesParSeconde} i/s)`);
    if (r.duree < 170 || r.duree > 195) /* cible du script actuel : 2 min 50 à 3 min 15 */ console.log(`  attention : durée ${r.duree.toFixed(1)} s hors de 2 min 50 – 3 min 15`);
    ok = true;
  } catch (e) {
    console.error('Échec du film :', e && e.stack || e);
    try { await st.page.screenshot({ path: path.join(st.sortie, 'echec.png') }); console.error('Capture : ' + path.join(st.sortie, 'echec.png')); } catch (x) { /* page fermée */ }
  } finally {
    await st.fermer();
    process.exit(ok ? 0 : 1);
  }
})();
