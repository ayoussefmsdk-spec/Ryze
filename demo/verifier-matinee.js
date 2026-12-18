#!/usr/bin/env node
/* =====================================================================
   HDJ — demo/verifier-matinee.js : vérifie la base « matinée »
   (demo/matinee.json = vitrine + Adam BOUKILI, fictif), horloge de la page
   figée au mardi 10/11/2026 à 08:00, comme dans le film :
   - import « Remplacer toute la base » depuis la démonstration, connexion AAA111 ;
   - Ma journée : ligne d'Adam à 08:30, dose prévue 125 mg, fauteuil libre ;
   - réaction du 15/09 (cure n° 5) : « Réaction antérieure » (Ma journée, en-tête,
     feuille du jour, carnet A4), prémédication retenue (dossier, fenêtre de
     séance, feuille du jour), note « Prochaine cure : débit lent, … » ;
   - fenêtre « Marquer la séance réalisée » : ouverte sur le dernier poids
     (25 kg, soit 125 mg = dose prévue, sans écart) ; poids 28 kg → 140 mg,
     prévu 125 mg, écart de plus de 10 % signalé (rien n'est enregistré) ;
   - planning du 10/11 : un fauteuil par enfant ; une séance de plus à
     10:00 est refusée (« les 4 fauteuils sont occupés à 10:00 ») et le
     prochain créneau libre est proposé (chapitre 1 du film) ;
   - 5 cures réalisées (des mardis), « T° 36,8 °C » et SpO₂ dans le détail
     d'une cure passée, dose sans doublon, courbes, dosage à prélever avant
     la perfusion, cure suivante 8 semaines plus tard ;
   - vitrine.json inchangé, 31 dossiers d'origine identiques hors les 4 séances
     et le dosage du lundi 9/11 marqués faits à la construction ; tableau de bord
     du 10/11 sans retard de la veille, retards d'avant le 9/11 conservés ;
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
const AUJ = '2026-11-10', IPP_ADAM = '2026-00148';
const DATES = ['2026-04-14', '2026-04-28', '2026-05-26', '2026-07-21', '2026-09-15']; /* S0, S2, S6, S14, S22 (cure n° 5) */
const REACTION = DATES[4], LABEL_JOUR = 'S30', SUIVANTE = '2027-01-05';
const fdate = d => d.split('-').reverse().join('/');
const R2min = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return a * 60 + b; };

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
  /* lundi 9/11 (construire-matinee.js) : 4 séances de la vitrine marquées réalisées et le dosage de Yassine BENNANI marqué fait.
     Exclus de la comparaison : exactement ces 4 séances, ce dosage, et ce qu'ils mettent à jour dans le dossier (poids, taille, date de la dernière séance). */
  const VEILLE = '2026-11-09', SEANCES_VEILLE = [['BENNANI', 'S62'], ['TAZI', 'S20'], ['AMRANI', 'S22'], ['ZNIBER', 'S2']];
  const estVeille = (p, c) => SEANCES_VEILLE.some(([n, l]) => p.nom === n && c.label === l && c.datePrevue === VEILLE);
  const estTdmVeille = (p, s) => p.nom === 'BENNANI' && s.id === 'tdm' && s.echeance === VEILLE;
  const masquer = p => { const q = JSON.parse(JSON.stringify(p)); if (SEANCES_VEILLE.some(([n]) => n === q.nom)) { delete q.poids; delete q.taille; delete q.derniereCure; }
    q.cures = (q.cures || []).map(c => estVeille(q, c) ? '(séance du 9/11)' : c); q.surveillance = (q.surveillance || []).map(s => estTdmVeille(q, s) ? '(dosage du 9/11)' : s); return q; };
  const differents = vitrine.patients.filter(p => JSON.stringify(masquer(convertir(p))) !== JSON.stringify(masquer(parId.get(p.id) || {}))).map(p => p.prenom + ' ' + p.nom);
  t(`les ${vitrine.patients.length} dossiers de la vitrine sont identiques dans la base matinée, hors séances et dosage du 9/11 (libellés de prémédication convertis comme à l’import)`, base.patients.length === vitrine.patients.length + 1 && !differents.length, differents);
  const veilleAv = vitrine.patients.flatMap(p => p.cures.filter(c => c.datePrevue === VEILLE && c.statut === 'prevue').map(c => p.nom + ' ' + c.label)).sort();
  t('vitrine : exactement 4 séances prévues le 9/11 (Yassine BENNANI, Mehdi TAZI, Anas AMRANI, Kenza ZNIBER) et un dosage de Yassine BENNANI', JSON.stringify(veilleAv) === JSON.stringify(SEANCES_VEILLE.map(x => x.join(' ')).sort()) && vitrine.patients.flatMap(p => p.surveillance.filter(s => s.echeance === VEILLE && s.statut === 'prevue').map(s => p.nom + ' ' + s.id)).join() === 'BENNANI tdm', veilleAv);
  const IDE_V = new Set(base.users.filter(u => /^IDE(444|555)$/.test(u.code)).map(u => u.id));
  const seancesV = SEANCES_VEILLE.map(([n, l]) => { const p0 = vitrine.patients.find(p => p.nom === n), p = parId.get(p0.id), c0 = p0.cures.find(c => estVeille(p0, c)), c = p.cures.find(c => c.n === c0.n);
    return { n, l, c, c0, p0, ok: !!c && c.statut === 'realisee' && c.dateReelle === VEILLE && c.label === c0.label && c.datePrevue === c0.datePrevue && (c0.heure ? c.heure === c0.heure : true) && c.fauteuil === c0.fauteuil && c.voie === c0.voie && IDE_V.has(c.ide) && c.tolerance === 'Bonne' && !!c.lot && c.constantes && c.constantes.ta && c.constantes.fc && c.constantes.temp && c.constantes.spo2 && Math.abs(c.poids - p0.poids) <= 1 && p.poids === c.poids }; });
  t('9/11 : les 4 séances marquées réalisées par les IDE (IDE444 / IDE555) le jour même, poids à moins de 1 kg du dernier, lot, constantes, tolérance bonne, créneau inchangé', seancesV.every(x => x.ok), seancesV.filter(x => !x.ok).map(x => ({ n: x.n, c: x.c })));
  const ecartsV = seancesV.map(x => ({ n: x.n, prevu: x.c0.dose, donne: x.c.dose, ecart: Math.round(Math.abs(x.c.dose - x.c0.dose) / x.c0.dose * 100) }));
  t('9/11 : dose de chaque séance à moins de 10 % de la dose prévue, sauf Yassine BENNANI (dose prévue calculée par la vitrine sur un ancien poids : 5 mg/kg × 43,6 kg imposé par la fenêtre)', ecartsV.every(x => x.ecart <= 10 || x.n === 'BENNANI') && ecartsV.find(x => x.n === 'BENNANI').donne === Math.round(5 * seancesV[0].c.poids), ecartsV);
  console.log('  info  séances du 9/11 : ' + ecartsV.map(x => `${x.n} ${x.prevu} → ${x.donne} mg (${x.ecart} %)`).join(' · '));
  { const y0 = vitrine.patients.find(p => p.nom === 'BENNANI'), y = parId.get(y0.id), s = y.surveillance.find(s => estTdmVeille(y, s)), med = base.users.find(u => u.id === s.par);
    t('9/11 : dosage de Yassine BENNANI fait par un médecin, taux dans la cible (≥ 5 µg/mL, comme ses dosages précédents), anticorps négatifs', !!s && s.statut === 'faite' && s.dateFaite === VEILLE && !!med && !!med.medecin && s.tdm && s.tdm.taux >= 5 && s.tdm.taux <= 9 && s.tdm.ac === 'neg' && /Taux dans la cible/.test(s.interpretation || ''), s && { statut: s.statut, tdm: s.tdm, par: med && med.nom, interp: s.interpretation }); }
    /* équipe : seule la date de dernière connexion (users[].derniere) change, la base étant exportée le 10/11 */
  const sansDerniere = L => JSON.stringify((L || []).map(u => Object.assign({}, u, { derniere: undefined })));
  t('équipe (hors date de dernière connexion), protocoles, réglages et rendez-vous de la vitrine inchangés', sansDerniere(base.users) === sansDerniere(vitrine.users) && ['protocoles', 'settings', 'rdv'].every(k => JSON.stringify(base[k]) === JSON.stringify(vitrine[k])), ['protocoles', 'settings', 'rdv'].filter(k => JSON.stringify(base[k]) !== JSON.stringify(vitrine[k])));
  const adam0 = base.patients.find(p => p.ipp === IPP_ADAM);
  t('Adam BOUKILI ajouté, nom de famille absent de la vitrine', !!adam0 && adam0.prenom === 'Adam' && adam0.nom === 'BOUKILI' && !vitrine.patients.some(p => p.nom === 'BOUKILI'));

  /* ---------- 1. import « remplacer » au 10/11/2026, 08:00 ---------- */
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
  t('horloge de la page : mardi 10/11/2026', await R(() => window.RYZE.today()) === AUJ);
  const pid = await R(ipp => (window.RYZE.S.patients.find(p => p.ipp === ipp) || {}).id, IPP_ADAM);
  t('32 dossiers importés, dont Adam', !!pid && await R(() => window.RYZE.S.patients.length) === 32);

  /* ---------- 2. dossier : séances, poids, dose prévue ---------- */
  const st = await R(([id, auj]) => { const R = window.RYZE, p = R.patient(id); const faites = p.cures.filter(c => c.statut === 'realisee'); const c = p.cures.find(x => x.datePrevue === auj);
    const memeHeure = R.S.patients.filter(q => q !== p).flatMap(q => q.cures.filter(x => x.datePrevue === auj && x.statut === 'prevue' && x.voie === 'IV' && x.heure === c.heure).map(x => x.fauteuil));
    const suiv = p.cures.filter(x => x.statut === 'prevue' && x.datePrevue > auj)[0];
    return { age: R.age(p.ddn), patho: p.pathologie || p.patho, paris: p.paris, medecin: R.userName(p.medecinId), faites: faites.map(x => ({ d: x.dateReelle, poids: x.poids, lot: x.lot, dose: x.dose, k: x.constantes, ide: R.userName(x.ide), tol: x.tolerance })),
      jour: c && { label: c.label, statut: c.statut, heure: c.heure, fauteuil: c.fauteuil, dose: c.dose, texte: c.doseTexte, sans: !!c.sansCreneau }, poidsDossier: p.poids, memeHeure, suiv: suiv && suiv.datePrevue, premed: p.premedication, conflits: R.conflitsCapacite().filter(x => x.date === auj),
      tdm: p.surveillance.filter(s => s.id === 'tdm' && s.echeance === auj).map(s => ({ statut: s.statut, avant: s.avantSeance })), notes: (p.notes || []).map(n => ({ date: n.date, titre: n.titre || '', txt: n.txt, par: R.userName(n.par) })) }; }, [pid, AUJ]);
  t('Adam : 9 ans, maladie de Crohn (Paris A1a L3 B1 G0, sans atteinte périnéale), Dr Y. MOUSSADDEK', st.age === 9 && st.paris && st.paris.A === 'A1a' && !st.paris.p && st.medecin === 'Dr Y. MOUSSADDEK', st);
  t('5 cures réalisées aux dates prévues (mardis 14/04, 28/04, 26/05, 21/07, 15/09/2026)', JSON.stringify(st.faites.map(x => x.d)) === JSON.stringify(DATES) && DATES.every(d => new Date(d + 'T00:00:00Z').getUTCDay() === 2), st.faites.map(x => x.d));
  t('chaque cure : poids, lot, TA, FC, T°, SpO₂, IDE', st.faites.every(x => x.poids > 0 && x.lot && x.k && x.k.ta && x.k.fc && x.k.temp && x.k.spo2 && /OUAHBI|ZEMMOURI/.test(x.ide)), st.faites);
  t('poids croissants sans bond : 24 kg en avril, 25 kg le 15/09, dernier poids du dossier (au plus 1 kg entre deux cures)', st.faites[0].poids === 24 && st.faites[4].poids === 25 && st.poidsDossier === 25 && st.faites.every((x, i) => !i || (x.poids >= st.faites[i - 1].poids && x.poids - st.faites[i - 1].poids <= 1)), st.faites.map(x => x.poids));
  t('cure n° 5 (15/09) : 25 kg, 125 mg administrés ; posologie recalculée le jour même par le médecin (trace datée et signée)', st.faites[4].dose === 125 && st.notes.some(n => n.date === REACTION && /^Posologie modifiée à partir de la séance n°6 : 5 mg\/kg tous les 56 j — dose recalculée au poids de 25 kg/.test(n.txt) && n.par === 'Dr Y. MOUSSADDEK'), { dose: st.faites[4].dose, notes: st.notes });
  t('cure n° 5 (15/09) : réaction tracée (prurit, flush du visage, débit ralenti, reprise sans incident)', /Réaction mineure/.test(st.faites[4].tol) && /prurit/.test(st.faites[4].tol) && /flush du visage/.test(st.faites[4].tol) && /débit ralenti/.test(st.faites[4].tol) && /reprise sans incident/.test(st.faites[4].tol), st.faites[4].tol);
  t('note du médecin du 15/09 : « Prochaine cure : débit lent, prémédication systématique. »', st.notes.some(n => n.date === REACTION && n.txt === 'Prochaine cure : débit lent, prémédication systématique.' && n.par === 'Dr Y. MOUSSADDEK'), st.notes);
  t(`cure du jour (${LABEL_JOUR}, 10/11) PRÉVUE à 08:30, dose prévue 125 mg`, !!st.jour && st.jour.label === LABEL_JOUR && st.jour.statut === 'prevue' && st.jour.heure === '08:30' && st.jour.dose === 125, st.jour);
  t('fauteuil libre (aucune autre perfusion sur ce fauteuil à 08:30), aucun conflit le 10/11', !!st.jour && st.jour.fauteuil >= 1 && !st.jour.sans && !st.memeHeure.includes(st.jour.fauteuil) && !st.conflits.length, st);
  t('cure suivante planifiée 8 semaines plus tard (05/01/2027)', st.suiv === SUIVANTE, st.suiv);
  t('prémédication retenue pour les cures suivantes', st.premed === 'Paracétamol + dexchlorphéniramine', st.premed);
  t('dosage (taux résiduel) prévu le 10/11 avant la perfusion', st.tdm.length === 1 && st.tdm[0].statut === 'prevue' && st.tdm[0].avant === LABEL_JOUR, st.tdm);

  /* ---------- 3. Ma journée ---------- */
  await aller('dashboard'); const tb = await texteApp(); propre('tableau de bord', tb);
  const al = await R(() => window.RYZE.alertes().map(a => a.t));
  t('tableau de bord du 10/11 : aucune séance de la veille « non réalisée », aucun dosage de la veille en retard ; « Retards » : 2', !al.some(a => /non réalisée/.test(a)) && !al.some(a => /Contrôle en retard — BENNANI/.test(a)) && /Retards\s*\n\s*2\s*\n/.test(tb), { al, retards: (tb.match(/Retards\s*\n\s*\d+/) || [])[0] });
  t('« À traiter » : retards d’avant le 9/11 conservés (contrôles de Nour FASSI et d’Aya SEBTI, transition de Nour FASSI, suspension de Lina BERRADA)', ['Contrôle en retard — FASSI Nour', 'Contrôle en retard — SEBTI Aya', 'Transition vers le service adulte — FASSI Nour', 'Traitement suspendu — BERRADA Lina'].every(x => al.includes(x)), al);
  console.log('  info  alertes du 10/11 : ' + al.join(' / '));
  const ligne = (tb.match(/08:30\s*Séance\s*BOUKILI Adam\s*(?:Réaction antérieure\s*)?[^\n]*/) || [])[0] || '';
  t('Ma journée : ligne d’Adam à 08:30 (molécule, dose prévue 125 mg, fauteuil)', /Ma journée — mar\. 10 nov\. 2026/.test(tb) && /Infliximab S30 · 5 mg\/kg → 125 mg[^·\n]*· fauteuil \d/.test(ligne), ligne || tb.slice(0, 400));
  t('Ma journée : dosage d’Adam à prélever ce jour', /Contrôle\s*BOUKILI Adam\s*Dosage de l’anti-TNF/.test(tb));
  const pasJour = await R(() => [...document.querySelectorAll('.jour-row')].filter(r => r.querySelector('.type-seance') && /BOUKILI Adam/.test(r.innerText)).map(r => ({ pas: (r.querySelector('.reac-ant') || {}).textContent || '', title: (r.querySelector('.reac-ant') || {}).title || '' })));
  t('Ma journée : pastille « Réaction antérieure » sur la ligne de séance d’Adam (détail au survol)', pasJour.length === 1 && pasJour[0].pas === 'Réaction antérieure' && /15\/09\/2026/.test(pasJour[0].title) && /prurit/.test(pasJour[0].title), pasJour);
  console.log('  info  Ma journée, ligne d’Adam : ' + (await R(() => { const r = [...document.querySelectorAll('.jour-row')].find(x => x.querySelector('.type-seance') && /BOUKILI Adam/.test(x.innerText)); return r ? r.innerText.replace(/\s*\n\s*/g, ' | ') : ''; })));
  await page.screenshot({ path: path.join(OUT, 'ma-journee.png'), fullPage: true });

  /* ---------- 3 bis. planning du jour : un fauteuil par enfant, une séance de plus à 10:00 refusée (chapitre 1 du film) ---------- */
  const pj = await R(auj => { const R = window.RYZE, S = R.S;
    const jour = S.patients.flatMap(q => q.cures.filter(x => x.datePrevue === auj && x.statut === 'prevue' && x.voie === 'IV').map(x => ({ nom: q.nom, heure: x.heure, f: x.fauteuil, fin: R.toMin(x.heure) + R.dureeSeance(R.protoDeCure(q, x), x) })));
    const m = S.patients.find(x => x.nom === 'HAJJI' && x.prenom === 'Malak'), cm = m && m.cures.find(x => x.statut === 'prevue' && x.datePrevue > auj);
    const v = cm ? R.verifierCreneau(auj, cm.heure, R.dureeSeance(R.protoDeCure(m, cm), cm), { pid: m.id, n: cm.n }) : null;
    return { jour, malak: cm && { pid: m.id, n: cm.n, date: cm.datePrevue, heure: cm.heure }, v }; }, AUJ);
  const chevauche = (a, b) => R2min(a.heure) < b.fin && R2min(b.heure) < a.fin;
  t('10/11 : quatre perfusions prévues ; deux perfusions qui se chevauchent n’ont jamais le même fauteuil (08:30 : Omar CHRAIBI fauteuil 1, Adam fauteuil 2)', pj.jour.length === 4 && pj.jour.every(a => pj.jour.every(b => a === b || !chevauche(a, b) || a.f !== b.f)) && pj.jour.filter(x => x.heure === '08:30').map(x => x.nom + x.f).sort().join() === 'BOUKILI2,CHRAIBI1', pj.jour);
  t('une séance de plus le 10/11 à 10:00 est refusée : « les 4 fauteuils sont occupés à 10:00 » (séance de Malak HAJJI, vendredi 13/11 à 10:00)', !!pj.malak && pj.malak.date === '2026-11-13' && pj.malak.heure === '10:00' && !!pj.v && pj.v.ok === false && pj.v.motif === 'les 4 fauteuils sont occupés à 10:00', pj);
  if (pj.malak) {
    await R(([pid, n]) => { const R = window.RYZE; R.closeModal(); R.actions.cureReporter({ dataset: { pid, n: String(n) } }); }, [pj.malak.pid, pj.malak.n]);
    const f0 = await R(() => { const m = document.getElementById('modal-root'); return { date: m.querySelector('[name="date"]').value, heure: m.querySelector('[name="heure"]').value, hint: m.querySelector('#creneau-hint').innerText.replace(/\s+/g, ' ').trim() }; });
    await page.fill('#modal-root [name="date"]', AUJ); await R(() => document.querySelector('#modal-root [name="date"]').dispatchEvent(new Event('change', { bubbles: true })));
    const f1 = await R(() => document.querySelector('#modal-root #creneau-hint').innerText.replace(/\s+/g, ' ').trim());
    t('fenêtre « Déplacer la séance » de Malak HAJJI : ouverte au 13/11 à 10:00 (créneau libre) ; au 10/11, refus affiché et prochain créneau libre proposé', f0.date === '2026-11-13' && f0.heure === '10:00' && /Créneau libre/.test(f0.hint) && /^les 4 fauteuils sont occupés à 10:00 Prendre le mar\. 10 nov\. à \d{2}:\d{2}$/.test(f1), { f0, f1 });
    console.log('  info  déplacement refusé : ' + f1);
    await R(() => window.RYZE.closeModal());
    t('fenêtre fermée sans enregistrer : la séance de Malak HAJJI reste au 13/11 à 10:00', await R(([pid, n]) => { const c = window.RYZE.patient(pid).cures.find(c => c.n === n); return c.datePrevue === '2026-11-13' && c.heure === '10:00'; }, [pj.malak.pid, pj.malak.n]));
  }

  /* ---------- 4. fenêtre de séance : 28 kg → 140 mg, prévu 125 mg, écart signalé ---------- */
  const nJour = await R(([id, auj]) => window.RYZE.patient(id).cures.find(c => c.datePrevue === auj).n, [pid, AUJ]);
  await aller('patient', { id: pid, tab: 'synthese' });
  const pasEntete = await R(() => { const b = document.querySelector('.card .reac-ant'); return b ? { txt: b.innerText.trim(), title: b.title, crit: b.classList.contains('crit') } : null; });
  t('en-tête du dossier d’Adam : pastille « Réaction antérieure · 15/09/2026 », détail de la séance au survol', !!pasEntete && pasEntete.txt === 'Réaction antérieure · 15/09/2026' && pasEntete.crit && /Réaction mineure/.test(pasEntete.title) && /prurit/.test(pasEntete.title), pasEntete);
  if (pasEntete) console.log(`  info  en-tête : « ${pasEntete.txt} » — survol : « ${pasEntete.title} »`);
  t('en-tête du dossier d’Adam : décimales à la virgule (poids, taille, IMC)', await R(() => { const e = document.querySelector('.card .row.small.ink2').innerText; return !/\d\.\d/.test(e) && /IMC \d+,\d/.test(e); }));
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  const encadre = await R(() => { const e = document.querySelector('#modal-root .reac-encadre'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; });
  t('fenêtre de séance du 10/11 : encadré « Réaction lors de la séance du 15/09/2026 : … » et « Prémédication retenue : Paracétamol + dexchlorphéniramine. »', /^Réaction lors de la séance du 15\/09\/2026 : prurit et flush du visage à 40 min/.test(encadre) && /Prémédication retenue : Paracétamol \+ dexchlorphéniramine\.$/.test(encadre), encadre);
  console.log('  info  encadré de la fenêtre de séance : ' + encadre);
  const avant = await R(() => { const m = document.getElementById('modal-root'); return { titre: m.querySelector('.modal').innerText.split('\n')[0], poids: m.querySelector('[name="poids"]').value, premed: m.querySelector('[name="premedication"]').value, spo2: !!m.querySelector('[name="spo2"]') }; });
  t('fenêtre « Marquer la séance S30 réalisée » : poids prérempli au dernier poids (25 kg), prémédication retenue sélectionnée, champ SpO₂', /S30/.test(avant.titre) && avant.poids === '25' && avant.premed === 'Paracétamol + dexchlorphéniramine' && avant.spo2, avant);
  const calc0 = await R(() => ({ txt: document.getElementById('calc-dose').innerText, dose: document.querySelector('#modal-root [name="dose"]').value, bandeau: document.querySelector('#modal-root .callout').innerText }));
  t('fenêtre à l’ouverture : une seule dose à l’écran (bandeau 125 mg, « 5 mg/kg × 25 kg = 125 mg », prévu 125 mg, aucun écart signalé)', calc0.dose === '125' && /5 mg\/kg → 125 mg/.test(calc0.bandeau) && /5 mg\/kg × 25 kg = 125 mg/.test(calc0.txt) && /prévu : 125 mg/.test(calc0.txt) && !/écart/.test(calc0.txt), calc0);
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
  t('synthèse : réaction à la perfusion du 15/09 dans les faits marquants', /Réaction à la perfusion — S22/.test(syn), syn.slice(0, 300));
  await aller('patient', { id: pid, tab: 'plan' }); const pl = await texteApp(); propre('dossier d’Adam / planification', pl);
  t('planification : les 5 cures réalisées (dates) et les suivantes', DATES.every(d => pl.includes(fdate(d))) && pl.includes('10/11/2026') && pl.includes(fdate(SUIVANTE)), DATES.filter(d => !pl.includes(fdate(d))));
  for (const tab of ['bilans', 'traitement', 'notes']) { await aller('patient', { id: pid, tab }); propre(`dossier d’Adam / ${tab}`, await texteApp()); }
  const det = await R(([id, d]) => { const R = window.RYZE, p = R.patient(id), c = p.cures.find(x => x.dateReelle === d); R.actions.cureDetail({ dataset: { pid: id, n: String(c.n) } }); const tx = document.querySelector('#modal-root .modal').innerText; R.closeModal(); return tx; }, [pid, DATES[0]]);
  t('détail de la cure S0 : constantes « TA 98/58 · FC 96 · T° 36,8 °C · SpO₂ 99 % » (virgule, espaces insécables)', /TA 98\/58 · FC 96 · T° 36,8\u00a0°C · SpO₂ 99\u00a0%/.test(det) && !/T° 36\.8/.test(det), (det.match(/TA[^\n]*/) || [])[0]);
  t('détail de la cure S0 : dose « 5 mg/kg → 120 mg » sans doublon', /5 mg\/kg → 120 mg · /.test(det) && !/120 mg — 120 mg/.test(det), (det.match(/Dose\s*\n?[^\n]*/) || [])[0]);
  console.log('  info  détail de la cure S0 : ' + ((det.match(/TA[^\n]*/) || [])[0] || ''));
  const det6 = await R(([id, d]) => { const R = window.RYZE, p = R.patient(id), c = p.cures.find(x => x.dateReelle === d); R.actions.cureDetail({ dataset: { pid: id, n: String(c.n) } }); const tx = document.querySelector('#modal-root .modal').innerText; R.closeModal(); return tx; }, [pid, REACTION]);
  t('détail de la cure du 15/09 : réaction, prémédication, T° 36,9 °C, SpO₂', /Réaction mineure/.test(det6) && /T° 36,9\u00a0°C/.test(det6) && /SpO₂ 98\s%/.test(det6), det6.slice(0, 400));
  const courbes = await R(id => { const R = window.RYZE, p = R.patient(id); const cl = R.seriesClinique(p), bio = R.seriesBio(p); const pts = (L, k) => ((L.find(c => c.key === k) || { lignes: [{ pts: [] }] }).lignes[0].pts).map(x => x.v);
    return { poids: pts(cl, 'poids'), taille: pts(cl, 'taille'), spo2: pts(cl, 'spo2'), crp: pts(bio, 'crp'), calpro: pts(bio, 'calpro'), tdm: pts(bio, 'tdm') }; }, pid);
  const baisse = a => a.length >= 3 && a[a.length - 1] < a[0] / 5;
  t('courbes : poids et taille en hausse (5 cures)', courbes.poids.length >= 5 && courbes.poids[courbes.poids.length - 1] > courbes.poids[0] && courbes.taille.length >= 5 && courbes.taille[courbes.taille.length - 1] > courbes.taille[0], courbes);
  t('courbes : CRP et calprotectine en baisse nette d’avril à septembre', baisse(courbes.crp) && baisse(courbes.calpro), { crp: courbes.crp, calpro: courbes.calpro });
  t('courbe SpO₂ des cures (5 valeurs)', courbes.spo2.length === 5, courbes.spo2);
  for (const q of ['clinique', 'bio']) { await R(([id, q]) => { const R = window.RYZE; R.closeModal(); R.modalCourbes(R.patient(id), q); }, [pid, q]); const tx = await texteApp(); propre(`courbes ${q}`, tx);
    t(`fenêtre des courbes ${q} : ${q === 'bio' ? 'CRP et calprotectine' : 'poids, taille, SpO₂'}`, q === 'bio' ? /CRP/.test(tx) && /Calprotectine/.test(tx) && (await R(() => document.querySelectorAll('#modal-root svg').length)) >= 2 : /Poids/.test(tx) && /Taille/.test(tx) && /Saturation \(SpO₂\)/.test(tx), tx.slice(0, 200));
    await page.screenshot({ path: path.join(OUT, `courbes-${q}.png`) }); await R(() => window.RYZE.closeModal()); }

  /* ---------- 6. feuille du jour et documents ---------- */
  await aller('feuillePlanning', { vue: 'jour', date: AUJ }); const fj = await texteApp(); propre('feuille du jour', fj);
  const bloc = (fj.split('BOUKILI Adam')[1] || '').split(/\n\d{2}:\d{2}\nfauteuil/)[0];
  t('feuille du jour : « Réaction antérieure le 15/09/2026 » sur la ligne d’Adam', /Réaction antérieure le 15\/09\/2026/.test(bloc), bloc.slice(0, 400));
  t('feuille du jour : dose de la ligne d’Adam égale à la dose prévue (« 5 mg/kg × 25 kg = 125 mg »)', /5 mg\/kg × 25 kg = 125 mg/.test(bloc) && !/131 mg/.test(bloc), bloc.slice(0, 400));
  t('feuille du jour : prémédication et dosage à prélever AVANT la perfusion', /Prémédication : Paracétamol \+ dexchlorphéniramine(?! \d)/.test(bloc) && /à prélever AVANT la perfusion/.test(bloc), bloc.slice(0, 400));
  console.log('  info  feuille du jour, ligne d’Adam : ' + ('BOUKILI Adam' + bloc).replace(/\s*\n\s*/g, ' | ').slice(0, 600));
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
