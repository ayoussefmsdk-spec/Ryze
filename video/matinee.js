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
   Scènes et textes : video/scenes-matinee.js (objet TEXTES).
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const studio = require('./studio');
const S = require('./scenes-matinee');

const SORTIE_DEFAUT = '/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad/video/matinee';
/* durées du script (docs/VIDEO-REPONSE.md), contrôlées par controle.js (± 10 %) */
const PREVU = { ouverture: 8, 'repere-1': 22, 'repere-2': 25, 'repere-3': 20, 'repere-4': 25, 'repere-5': 25, 'repere-6': 35, fin: 20 };

(async () => {
  const a = studio.arguments();
  const st = await studio.ouvrir({ base: a.base || path.join(__dirname, '..', 'demo', 'matinee.json'), code: S.CODE, horloge: S.HORLOGE, ips: a.ips || 60, sortie: a.sortie || SORTIE_DEFAUT, seulement: a.seulement, prevu: PREVU });
  const debut = Date.now();
  let ok = false;
  try {
    await S.preparer(st);
    await st.segment('ouverture');  await S.ouverture(st);
    await st.segment('repere-1');   await S.repere1(st);
    await st.segment('repere-2');   await S.repere2(st);
    await st.segment('repere-3');   await S.repere3(st);
    await st.segment('repere-4');   await S.repere4(st);
    await st.segment('repere-5');   await S.repere5(st);
    await st.segment('repere-6');   await S.repere6(st);
    await st.segment('fin');        await S.fin(st);
    const r = await st.assembler('HDJ-matinee.mp4');
    /* chronomètre : valeur figée, en temps de film (images / ips) */
    const m = JSON.parse(fs.readFileSync(r.minutage, 'utf8'));
    m.chronometre = Object.assign({ mesure: 'temps du film, de l’apparition du tableau de bord à la fin du repère ④ (cartons de rappel compris, sans accélération)', debut: +(st.vm.chrono.f0 / st.ips).toFixed(3), fin: +(st.vm.chrono.fFin / st.ips).toFixed(3) }, st.mesure);
    m.repèresCoches = Object.fromEntries(Object.entries(st.vm.coches).map(([k, f]) => [k, +(f / st.ips).toFixed(3)]));
    fs.writeFileSync(r.minutage, JSON.stringify(m, null, 2));
    const b = st.bilanRendu();
    console.log(`Film : ${r.film} (${r.duree.toFixed(2)} s)`);
    console.log(`Chronomètre figé : ${st.mesure.affiche} (${st.mesure.secondes} s de film)`);
    console.log(`Rendu : ${b.images} images en ${((Date.now() - debut) / 1000).toFixed(1)} s (${b.imagesParSeconde} i/s)`);
    if (r.duree < 170 || r.duree > 195) console.log(`  attention : durée ${r.duree.toFixed(1)} s hors de 2 min 50 – 3 min 15`);
    ok = true;
  } catch (e) {
    console.error('Échec du film :', e && e.stack || e);
    try { await st.page.screenshot({ path: path.join(st.sortie, 'echec.png') }); console.error('Capture : ' + path.join(st.sortie, 'echec.png')); } catch (x) { /* page fermée */ }
  } finally {
    await st.fermer();
    process.exit(ok ? 0 : 1);
  }
})();
