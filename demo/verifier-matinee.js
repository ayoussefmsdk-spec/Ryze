#!/usr/bin/env node
/* =====================================================================
   HDJ — demo/verifier-matinee.js : vérifie la base « matinée »
   (demo/matinee.json = vitrine + Adam BOUKILI, fictif), horloge de la page
   figée au lundi 9/11/2026 à 08:00, comme dans les films :
   - import « Remplacer toute la base » depuis la démonstration, connexion AAA111 ;
   - Ma journée : ligne d'Adam à 08:00, dose prévue 125 mg, fauteuil libre ;
   - réaction du 14/09 : « Réaction antérieure » (feuille du jour, carnet A4),
     prémédication retenue (dossier, fenêtre de séance, feuille du jour) ;
   - fenêtre « Marquer la séance réalisée » : poids 28 kg → 140 mg, prévu
     125 mg, écart de plus de 10 % signalé (rien n'est enregistré) ;
   - 6 séances réalisées, SpO₂ dans le détail d'une séance passée, courbes,
     dosage à prélever avant la perfusion, séance suivante 8 semaines plus tard ;
   - vitrine.json inchangé, 31 dossiers d'origine identiques ;
   - export → import « remplacer » → export : contenu identique.
   Usage : NODE_PATH=$(npm root -g) node demo/verifier-matinee.js [fichier.json]
   Captures et exports : $MATINEE_OUT (par défaut <tmp>/matinee-verif).
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
function chargerPlaywright() {
  try { return require('playwright'); } catch (e) { /* suite */ }
  try { const g = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); return require(path.join(g, 'playwright')); } catch (e) { /* suite */ }
  console.error('Playwright introuvable : export NODE_PATH=$(npm root -g)'); process.exit(2);
}
const RACINE = path.resolve(__dirname, '..');
const APP_URL = 'file://' + path.join(RACINE, 'app', 'index.html');
const OUT = process.env.MATINEE_OUT || path.join(require('os').tmpdir(), 'matinee-verif');
const CHROMIUM = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
// Noms à exclure (jamais écrits dans le dépôt) : variable d'environnement HDJ_NOMS_INTERDITS, séparés par des virgules.
const NOMS_REELS = (process.env.HDJ_NOMS_INTERDITS || '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
const AUJ = '2026-11-09', IPP_ADAM = '2026-00148';
const DATES = ['2026-02-16', '2026-03-02', '2026-03-30', '2026-05-25', '2026-07-20', '2026-09-14'];
const fdate = d => d.split('-').reverse().join('/');

async function verifier(fichier) {
  const { chromium } = chargerPlaywright();
  fichier = fichier || path.join(__dirname, 'matinee.json');
  fs.mkdirSync(OUT, { recursive: true });
  const texteBase = fs.readFileSync(fichier, 'utf8'), base = JSON.parse(texteBase);
  const vitrine = JSON.parse(fs.readFileSync(path.join(__dirname, 'vitrine.json'), 'utf8'));
  let ok = 0, ko = 0;
  const t = (lib, cond, det) => { if (cond) ok++; else { ko++; console.log('  FAIL  ' + lib + (det !== undefined ? ' — ' + (typeof det === 'string' ? det : JSON.stringify(det)).slice(0, 500) : '')); } return !!cond; };
  console.log(`Vérification de ${fichier}`);

  /* ---------- 0. fichiers ---------- */
  let diffVitrine = null; try { diffVitrine = execFileSync('git', ['diff', '--stat', '--', 'demo/vitrine.json'], { cwd: RACINE, encoding: 'utf8' }).trim(); } catch (e) { console.log('  info  git indisponible : vitrine.json non comparé au dépôt'); }
  if (diffVitrine != null) t('demo/vitrine.json inchangé (git diff --stat vide)', diffVitrine === '', diffVitrine);
  t('aucun nom réel interdit dans le fichier', !NOMS_REELS.some(n => texteBase.toUpperCase().includes(n)));
  const parId = new Map(base.patients.map(p => [p.id, p]));
  /* l'application convertit à l'import les anciens libellés de prémédication avec dose (valeur retenue du patient et séances à venir ; séances réalisées gardées telles quelles) : même conversion ici */
  const PREMED_ANCIENS = { 'Paracétamol 1 g PO': 'Paracétamol', 'Paracétamol 1 g + dexchlorphéniramine 5 mg IV': 'Paracétamol + dexchlorphéniramine', 'Paracétamol 1 g + dexchlorphéniramine 5 mg + hydrocortisone 100 mg IV': 'Paracétamol + dexchlorphéniramine + hydrocortisone' };
  const convertir = p => { const q = JSON.parse(JSON.stringify(p)); if (PREMED_ANCIENS[q.premedication]) q.premedication = PREMED_ANCIENS[q.premedication]; (q.cures || []).forEach(c => { if (c.statut !== 'realisee' && PREMED_ANCIENS[c.premedication]) c.premedication = PREMED_ANCIENS[c.premedication]; }); return q; };
  const differents = vitrine.patients.filter(p => JSON.stringify(convertir(p)) !== JSON.stringify(parId.get(p.id))).map(p => p.prenom + ' ' + p.nom);
  t(`les ${vitrine.patients.length} dossiers de la vitrine sont identiques dans la base matinée (libellés de prémédication convertis comme à l’import)`, base.patients.length === vitrine.patients.length + 1 && !differents.length, differents);
  t('équipe, protocoles, réglages et rendez-vous de la vitrine inchangés', ['users', 'protocoles', 'settings', 'rdv'].every(k => JSON.stringify(base[k]) === JSON.stringify(vitrine[k])), ['users', 'protocoles', 'settings', 'rdv'].filter(k => JSON.stringify(base[k]) !== JSON.stringify(vitrine[k])));
  const adam0 = base.patients.find(p => p.ipp === IPP_ADAM);
  t('Adam BOUKILI ajouté, nom de famille absent de la vitrine', !!adam0 && adam0.prenom === 'Adam' && adam0.nom === 'BOUKILI' && !vitrine.patients.some(p => p.nom === 'BOUKILI'));

  /* ---------- 1. import « remplacer » au 9/11/2026, 08:00 ---------- */
  const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--disable-background-networking', '--no-first-run'] });
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, locale: 'fr-FR', timezoneId: 'UTC', acceptDownloads: true });
  const page = await ctx.newPage(); const erreurs = [];
  page.on('pageerror', e => erreurs.push(`exception : ${e.message}`)); page.on('console', m => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); }); page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.clock.install({ time: new Date(AUJ + 'T08:00:00Z') });
  const R = (fn, a) => page.evaluate(fn, a);
  const connexion = async code => { await page.fill('#login-code', code); await page.click('form[data-form="loginCode"] button[type=submit]'); await page.waitForSelector('.shell', { timeout: 10000 }); };
  const importerRemplacer = async texte => {
    await R(() => window.RYZE.actions.importerBase()); await page.fill('#import-txt', texte); await page.check('input[name="import-mode"][value="remplacer"]');
    await R(() => window.RYZE.actions.importerBaseOk()); await page.waitForSelector('[data-action="importerRemplacerOk"]', { timeout: 5000 });
    const dl = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await R(() => window.RYZE.actions.importerRemplacerOk()); await dl; await page.waitForSelector('#login-code', { timeout: 10000 });
  };
  const exporter = async nom => { const [dl] = await Promise.all([page.waitForEvent('download'), R(() => window.RYZE.actions.exporterBase())]); const f = path.join(OUT, nom); await dl.saveAs(f); await R(() => window.RYZE.closeModal()); return fs.readFileSync(f, 'utf8'); };
  const aller = async (route, params) => { await R(([r, p]) => { window.RYZE.closeModal(); window.RYZE.go(r, p || {}); }, [route, params || {}]); await R(() => document.fonts.ready.then(() => true)); };
  const texteApp = () => R(() => [document.getElementById('app'), document.getElementById('modal-root')].map(e => e ? e.innerText : '').join('\n'));
  const propre = (lib, tx) => { const pb = [/undefined/, /\bNaN\b/, /\[object Object\]/].filter(re => re.test(tx)).map(String); t(`${lib} : sans undefined / NaN`, !pb.length, pb); t(`${lib} : aucun nom réel`, !NOMS_REELS.some(n => tx.toUpperCase().includes(n))); };

  await page.goto(APP_URL); await R(() => { localStorage.clear(); sessionStorage.clear(); }); await page.reload(); await page.waitForSelector('#login-code');
  await connexion('MED001'); await importerRemplacer(texteBase); await connexion('AAA111');
  t('import « Remplacer toute la base » puis connexion AAA111 (Dr Y. MOUSSADDEK)', await R(() => window.RYZE.userName(window.RYZE.S.user) === 'Dr Y. MOUSSADDEK'));
  t('horloge de la page : lundi 9/11/2026', await R(() => window.RYZE.today()) === AUJ);
  const pid = await R(ipp => (window.RYZE.S.patients.find(p => p.ipp === ipp) || {}).id, IPP_ADAM);
  t('32 dossiers importés, dont Adam', !!pid && await R(() => window.RYZE.S.patients.length) === 32);

  /* ---------- 2. dossier : séances, poids, dose prévue ---------- */
  const st = await R(([id, auj]) => { const R = window.RYZE, p = R.patient(id); const faites = p.cures.filter(c => c.statut === 'realisee'); const c = p.cures.find(x => x.datePrevue === auj);
    const yassine = R.S.patients.find(q => q.nom === 'BENNANI').cures.find(x => x.datePrevue === auj && x.statut === 'prevue');
    const memeHeure = R.S.patients.filter(q => q !== p).flatMap(q => q.cures.filter(x => x.datePrevue === auj && x.statut === 'prevue' && x.voie === 'IV' && x.heure === c.heure).map(x => x.fauteuil));
    const suiv = p.cures.filter(x => x.statut === 'prevue' && x.datePrevue > auj)[0];
    return { age: R.age(p.ddn), patho: p.pathologie || p.patho, paris: p.paris, medecin: R.userName(p.medecinId), faites: faites.map(x => ({ d: x.dateReelle, poids: x.poids, lot: x.lot, dose: x.dose, k: x.constantes, ide: R.userName(x.ide), tol: x.tolerance })),
      jour: c && { statut: c.statut, heure: c.heure, fauteuil: c.fauteuil, dose: c.dose, texte: c.doseTexte, sans: !!c.sansCreneau }, yassineF: yassine && yassine.fauteuil, memeHeure, suiv: suiv && suiv.datePrevue, premed: p.premedication, conflits: R.conflitsCapacite().filter(x => x.date === auj),
      tdm: p.surveillance.filter(s => s.id === 'tdm' && s.echeance === auj).map(s => ({ statut: s.statut, avant: s.avantSeance })) }; }, [pid, AUJ]);
  t('Adam : 9 ans, maladie de Crohn (Paris A1a L3 B1 G0, sans atteinte périnéale), Dr Y. MOUSSADDEK', st.age === 9 && st.paris && st.paris.A === 'A1a' && !st.paris.p && st.medecin === 'Dr Y. MOUSSADDEK', st);
  t('6 séances réalisées aux dates prévues (lundis 16/02 → 14/09/2026)', JSON.stringify(st.faites.map(x => x.d)) === JSON.stringify(DATES), st.faites.map(x => x.d));
  t('chaque séance : poids, lot, TA, FC, T°, SpO₂, IDE', st.faites.every(x => x.poids > 0 && x.lot && x.k && x.k.ta && x.k.fc && x.k.temp && x.k.spo2 && /OUAHBI|ZEMMOURI/.test(x.ide)), st.faites);
  t('poids croissants : 24 kg en février, 25 kg ensuite, puis reprise de poids', st.faites[0].poids === 24 && st.faites[2].poids === 25 && st.faites.every((x, i) => !i || x.poids >= st.faites[i - 1].poids), st.faites.map(x => x.poids));
  t('séance du 14/09 : réaction tracée (prurit, flush, débit réduit)', /Réaction mineure/.test(st.faites[5].tol) && /prurit/.test(st.faites[5].tol) && /flush/.test(st.faites[5].tol) && /débit réduit/.test(st.faites[5].tol), st.faites[5].tol);
  t('séance du jour (9/11) PRÉVUE à 08:00, dose prévue 125 mg', !!st.jour && st.jour.statut === 'prevue' && st.jour.heure === '08:00' && st.jour.dose === 125, st.jour);
  t('fauteuil libre, différent de celui de Yassine BENNANI à 08:00, aucun conflit le 9/11', !!st.jour && st.jour.fauteuil >= 1 && !st.jour.sans && st.jour.fauteuil !== st.yassineF && !st.memeHeure.includes(st.jour.fauteuil) && !st.conflits.length, st);
  t('séance suivante planifiée 8 semaines plus tard (04/01/2027)', st.suiv === '2027-01-04', st.suiv);
  t('prémédication retenue pour les séances suivantes', st.premed === 'Paracétamol + dexchlorphéniramine', st.premed);
  t('dosage (taux résiduel) prévu le 9/11 avant la perfusion', st.tdm.length === 1 && st.tdm[0].statut === 'prevue' && !!st.tdm[0].avant, st.tdm);

  /* ---------- 3. Ma journée ---------- */
  await aller('dashboard'); const tb = await texteApp(); propre('tableau de bord', tb);
  const ligne = (tb.match(/08:00\s*Séance\s*BOUKILI Adam\s*(?:Réaction antérieure\s*)?[^\n]*/) || [])[0] || '';
  t('Ma journée : ligne d’Adam à 08:00 (molécule, dose prévue 125 mg, fauteuil)', /Ma journée — lun\. 9 nov\. 2026/.test(tb) && /Infliximab S38 · 5 mg\/kg → 125 mg[^·\n]*· fauteuil \d/.test(ligne), ligne || tb.slice(0, 400));
  t('Ma journée : dosage d’Adam à prélever ce jour', /Contrôle\s*BOUKILI Adam\s*Dosage de l’anti-TNF/.test(tb));
  const pasJour = await R(() => [...document.querySelectorAll('.jour-row')].filter(r => r.querySelector('.type-seance') && /BOUKILI Adam/.test(r.innerText)).map(r => ({ pas: (r.querySelector('.reac-ant') || {}).textContent || '', title: (r.querySelector('.reac-ant') || {}).title || '' })));
  t('Ma journée : pastille « Réaction antérieure » sur la ligne de séance d’Adam (détail au survol)', pasJour.length === 1 && pasJour[0].pas === 'Réaction antérieure' && /14\/09\/2026/.test(pasJour[0].title) && /prurit/.test(pasJour[0].title), pasJour);
  console.log('  info  Ma journée, ligne d’Adam : ' + (await R(() => { const r = [...document.querySelectorAll('.jour-row')].find(x => x.querySelector('.type-seance') && /BOUKILI Adam/.test(x.innerText)); return r ? r.innerText.replace(/\s*\n\s*/g, ' | ') : ''; })));
  await page.screenshot({ path: path.join(OUT, 'ma-journee.png'), fullPage: true });

  /* ---------- 4. fenêtre de séance : 28 kg → 140 mg, prévu 125 mg, écart signalé ---------- */
  const nJour = await R(([id, auj]) => window.RYZE.patient(id).cures.find(c => c.datePrevue === auj).n, [pid, AUJ]);
  await aller('patient', { id: pid, tab: 'synthese' });
  const pasEntete = await R(() => { const b = document.querySelector('.card .reac-ant'); return b ? { txt: b.innerText.trim(), title: b.title, crit: b.classList.contains('crit') } : null; });
  t('en-tête du dossier d’Adam : pastille « Réaction antérieure · 14/09/2026 », détail de la séance au survol', !!pasEntete && pasEntete.txt === 'Réaction antérieure · 14/09/2026' && pasEntete.crit && /Réaction mineure/.test(pasEntete.title) && /prurit/.test(pasEntete.title), pasEntete);
  if (pasEntete) console.log(`  info  en-tête : « ${pasEntete.txt} » — survol : « ${pasEntete.title} »`);
  t('en-tête du dossier d’Adam : décimales à la virgule (poids, taille, IMC)', await R(() => { const e = document.querySelector('.card .row.small.ink2').innerText; return !/\d\.\d/.test(e) && /IMC \d+,\d/.test(e); }));
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  const encadre = await R(() => { const e = document.querySelector('#modal-root .reac-encadre'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; });
  t('fenêtre de séance du 9/11 : encadré « Réaction lors de la séance du 14/09/2026 : … » et « Prémédication retenue : Paracétamol + dexchlorphéniramine. »', /^Réaction lors de la séance du 14\/09\/2026 : prurit et flush du visage à 40 min/.test(encadre) && /Prémédication retenue : Paracétamol \+ dexchlorphéniramine\.$/.test(encadre), encadre);
  console.log('  info  encadré de la fenêtre de séance : ' + encadre);
  const avant = await R(() => { const m = document.getElementById('modal-root'); return { titre: m.querySelector('.modal').innerText.split('\n')[0], poids: m.querySelector('[name="poids"]').value, premed: m.querySelector('[name="premedication"]').value, spo2: !!m.querySelector('[name="spo2"]') }; });
  t('fenêtre « Marquer la séance S38 réalisée » : poids prérempli au dernier poids (26,2 kg), prémédication retenue sélectionnée, champ SpO₂', /S38/.test(avant.titre) && avant.poids === '26.2' && avant.premed === 'Paracétamol + dexchlorphéniramine' && avant.spo2, avant);
  await page.fill('#modal-root [name="poids"]', '28');
  const calc = await R(() => ({ txt: document.getElementById('calc-dose').innerText, dose: document.querySelector('#modal-root [name="dose"]').value }));
  t('saisie de 28 kg : « 5 mg/kg × 28 kg = 140 mg », prévu 125 mg, « écart de plus de 10 % avec la dose prévue »', calc.dose === '140' && /5 mg\/kg × 28 kg = 140 mg/.test(calc.txt) && /prévu : 125 mg/.test(calc.txt) && /écart de plus de 10 % avec la dose prévue/.test(calc.txt), calc);
  console.log('  info  fenêtre de séance : ' + calc.txt);
  await page.screenshot({ path: path.join(OUT, 'fenetre-seance-28kg.png') });
  await page.fill('#modal-root [name="poids"]', '26.2');
  const calcV = await R(() => document.getElementById('calc-dose').innerText);
  t('saisie de 26,2 kg : « 5 mg/kg × 26,2 kg = 131 mg » (virgule décimale)', /5 mg\/kg × 26,2 kg = 131 mg/.test(calcV) && !/\d\.\d/.test(calcV), calcV);
  await page.click('#modal-root [data-action="closeModal"]');
  t('fenêtre fermée sans enregistrer : la séance du jour reste prévue', await R(([id, n]) => window.RYZE.patient(id).cures.find(c => c.n === n).statut === 'prevue', [pid, nJour]));

  /* ---------- 5. dossier : historique, réaction, SpO₂, courbes ---------- */
  await aller('patient', { id: pid, tab: 'synthese' }); const syn = await texteApp(); propre('dossier d’Adam / synthèse', syn);
  t('synthèse : réaction à la perfusion du 14/09 dans les faits marquants', /Réaction à la perfusion — S30/.test(syn), syn.slice(0, 300));
  await aller('patient', { id: pid, tab: 'plan' }); const pl = await texteApp(); propre('dossier d’Adam / planification', pl);
  t('planification : les 6 séances réalisées (dates) et les suivantes', DATES.every(d => pl.includes(fdate(d))) && pl.includes('09/11/2026') && pl.includes('04/01/2027'), DATES.filter(d => !pl.includes(fdate(d))));
  for (const tab of ['bilans', 'traitement', 'notes']) { await aller('patient', { id: pid, tab }); propre(`dossier d’Adam / ${tab}`, await texteApp()); }
  const det = await R(([id, d]) => { const R = window.RYZE, p = R.patient(id), c = p.cures.find(x => x.dateReelle === d); R.actions.cureDetail({ dataset: { pid: id, n: String(c.n) } }); const tx = document.querySelector('#modal-root .modal').innerText; R.closeModal(); return tx; }, [pid, DATES[0]]);
  t('détail de la séance S0 : constantes avec « SpO₂ 99 % »', /TA 98\/58 · FC 96 · T° 36\.8 · SpO₂ 99\s%/.test(det), (det.match(/TA[^\n]*/) || [])[0]);
  const det6 = await R(([id, d]) => { const R = window.RYZE, p = R.patient(id), c = p.cures.find(x => x.dateReelle === d); R.actions.cureDetail({ dataset: { pid: id, n: String(c.n) } }); const tx = document.querySelector('#modal-root .modal').innerText; R.closeModal(); return tx; }, [pid, DATES[5]]);
  t('détail de la séance du 14/09 : réaction, prémédication, SpO₂', /Réaction mineure/.test(det6) && /SpO₂ 98\s%/.test(det6), det6.slice(0, 400));
  const courbes = await R(id => { const R = window.RYZE, p = R.patient(id); const cl = R.seriesClinique(p), bio = R.seriesBio(p); const pts = (L, k) => ((L.find(c => c.key === k) || { lignes: [{ pts: [] }] }).lignes[0].pts).map(x => x.v);
    return { poids: pts(cl, 'poids'), taille: pts(cl, 'taille'), spo2: pts(cl, 'spo2'), crp: pts(bio, 'crp'), calpro: pts(bio, 'calpro'), tdm: pts(bio, 'tdm') }; }, pid);
  const baisse = a => a.length >= 3 && a[a.length - 1] < a[0] / 5;
  t('courbes : poids et taille en hausse (6 séances)', courbes.poids.length >= 6 && courbes.poids[courbes.poids.length - 1] > courbes.poids[0] && courbes.taille.length >= 6 && courbes.taille[courbes.taille.length - 1] > courbes.taille[0], courbes);
  t('courbes : CRP et calprotectine en baisse nette sur l’année', baisse(courbes.crp) && baisse(courbes.calpro), { crp: courbes.crp, calpro: courbes.calpro });
  t('courbe SpO₂ des séances (6 valeurs)', courbes.spo2.length === 6, courbes.spo2);
  for (const q of ['clinique', 'bio']) { await R(([id, q]) => { const R = window.RYZE; R.closeModal(); R.modalCourbes(R.patient(id), q); }, [pid, q]); const tx = await texteApp(); propre(`courbes ${q}`, tx);
    t(`fenêtre des courbes ${q} : ${q === 'bio' ? 'CRP et calprotectine' : 'poids, taille, SpO₂'}`, q === 'bio' ? /CRP/.test(tx) && /Calprotectine/.test(tx) && (await R(() => document.querySelectorAll('#modal-root svg').length)) >= 2 : /Poids/.test(tx) && /Taille/.test(tx) && /Saturation \(SpO₂\)/.test(tx), tx.slice(0, 200));
    await page.screenshot({ path: path.join(OUT, `courbes-${q}.png`) }); await R(() => window.RYZE.closeModal()); }

  /* ---------- 6. feuille du jour et documents ---------- */
  await aller('feuillePlanning', { vue: 'jour', date: AUJ }); const fj = await texteApp(); propre('feuille du jour', fj);
  const bloc = (fj.split('BOUKILI Adam')[1] || '').split(/\n\d{2}:\d{2}\nfauteuil/)[0];
  t('feuille du jour : « Réaction antérieure le 14/09/2026 » sur la ligne d’Adam', /Réaction antérieure le 14\/09\/2026/.test(bloc), bloc.slice(0, 400));
  t('feuille du jour : prémédication et dosage à prélever AVANT la perfusion', /Prémédication : Paracétamol \+ dexchlorphéniramine(?! \d)/.test(bloc) && /à prélever AVANT la perfusion/.test(bloc), bloc.slice(0, 400));
  await aller('carnet', { id: pid }); const a4 = await texteApp(); propre('carnet A4 d’Adam', a4);
  t('carnet A4 : « Réaction antérieure » et prémédication dans « Statut et sécurité »', /Réaction antérieure/.test(a4) && /Prémédication/.test(a4), (a4.match(/Réaction antérieure[^\n]*/) || [])[0]);
  await aller('compteRendu', { id: pid }); propre('compte rendu d’Adam', await texteApp());
  for (const quoi of ['planification', 'bilans', 'seances']) { await aller('impression', { id: pid, quoi }); propre(`${quoi} d’Adam`, await texteApp()); }
  await aller('carnetPatient', { id: pid }); const cp = await texteApp(); propre('carnet patient d’Adam', cp);
  t('carnet de la famille en français et en arabe', /Adam/.test(cp) && /[؀-ۿ]/.test(cp));

  /* ---------- 7. export → import « remplacer » → export ---------- */
  const e1 = await exporter('export-1.json');
  await importerRemplacer(e1); await connexion('AAA111');
  const e2 = await exporter('export-2.json');
  const net = txt => { const s = JSON.parse(txt); delete s.journal; delete s.modifieLe; delete s.enregistreLe; delete s.derniereSauvegarde; delete s.route; delete s.dirty; (s.users || []).forEach(u => delete u.derniere); return JSON.stringify(s); };
  t('export → import « remplacer » → export : contenu identique (hors journal, horodatages, dernière connexion)', net(e1) === net(e2));
  t('base exportée identique au fichier matinée (dossiers, rendez-vous, protocoles, réglages)', ['patients', 'rdv', 'protocoles', 'settings'].every(k => JSON.stringify(JSON.parse(e1)[k]) === JSON.stringify(base[k])), ['patients', 'rdv', 'protocoles', 'settings'].filter(k => JSON.stringify(JSON.parse(e1)[k]) !== JSON.stringify(base[k])));

  t('aucune erreur JavaScript', !erreurs.length, [...new Set(erreurs)].slice(0, 6));
  await ctx.close(); await nav.close();
  console.log(`${ok} OK, ${ko} FAIL ; erreurs JS : ${erreurs.length} ; captures et exports : ${OUT}`);
  return ko || erreurs.length ? 1 : 0;
}
module.exports = { verifier };
if (require.main === module) verifier(process.argv[2]).then(c => process.exit(c)).catch(e => { console.error(e); process.exit(1); });
