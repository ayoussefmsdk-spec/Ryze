/* =====================================================================
   02-dossier : création de dossiers par l'assistant (IV et SC), séances
   générées, séance réalisée / manquée / reportée, séance ajoutée en mg/kg,
   notes, contrôles et dosage (cibles pédiatriques infliximab), suspension
   et reprise, changement de protocole et suppression de cycle, trace des
   corrections faites par « Modifier ».
   Dossiers d'essai fictifs « ESSAI … » créés sur la démonstration.
   ===================================================================== */
'use strict';
const { suite, interditsDans } = require('./lib');
const H = suite('02-dossier');
const { t } = H;

/* assistant « Nouveau dossier » jusqu'à l'enregistrement ; renvoie l'identifiant du dossier créé */
async function creerDossier(page, d) {
  await H.aller(page, 'nouveau');
  await page.fill('#w-nom', d.nom); await page.fill('#w-prenom', d.prenom); await page.fill('#w-ddn', d.ddn);
  await page.selectOption('select[data-k="sexe"]', d.sexe);
  await page.fill('#w-poids', String(d.poids)); await page.fill('#w-taille', String(d.taille));
  await page.click('[data-action="wNext"]');
  await page.click(`[data-action="wProto"][data-id="${d.proto}"]`);
  await page.click('[data-action="wNext"]');
  await page.waitForSelector('[data-action="wCreate"]');
  const avant = await page.evaluate(() => window.RYZE.S.patients.map(p => p.id));
  await page.click('[data-action="wCreate"]');
  return page.evaluate(av => { const p = window.RYZE.S.patients.find(x => !av.includes(x.id)); return p ? p.id : null; }, avant);
}
/* prochain jour d'ouverture de l'hôpital de jour à partir de aujourd'hui + n jours */
const jourOuvert = (page, n) => page.evaluate(k => { const R = window.RYZE; let d = R.addDays(R.today(), k); for (let i = 0; i < 7 && !R.jourOuvert(d); i++) d = R.addDays(d, 1); return d; }, n);
const etat = (page, pid) => page.evaluate(id => JSON.parse(JSON.stringify(window.RYZE.patient(id))), pid);

H.executer(async () => {
  const { page } = await H.ouvrir();
  await H.demo(page);
  await H.connexion(page, 'MED001');
  const today = await page.evaluate(() => window.RYZE.today());

  /* ---------------- Création IV ---------------- */
  H.section('Assistant : dossier IV (infliximab, 42 kg)');
  const iv = await creerDossier(page, { nom: 'ESSAI', prenom: 'Perfusion', ddn: '2012-05-14', sexe: 'M', poids: 42, taille: 150, proto: 'ifx-iv' });
  let p = iv && await etat(page, iv);
  t('dossier IV créé par l’assistant et ouvert', !!p && p.nom === 'ESSAI' && p.protocoleId === 'ifx-iv' && (await page.evaluate(() => window.RYZE.S.route)).params.id === iv, p && p.id);
  if (!p) throw new Error('dossier IV non créé : suite interrompue');
  const ind = p.cures.filter(c => c.phase === 'Induction'), ent = p.cures.filter(c => c.phase === 'Entretien');
  t('séances générées : induction S0 · S2 · S6 puis entretien, toutes prévues, numérotées dans l’ordre des dates', ind.map(c => c.label).join(' ') === 'S0 S2 S6' && ent.length >= 3 && p.cures.every((c, i) => c.n === i + 1 && c.statut === 'prevue' && (i === 0 || c.datePrevue >= p.cures[i - 1].datePrevue)), p.cures.map(c => c.label + ' ' + c.datePrevue));
  t('doses au poids : 5 mg/kg × 42 kg = 210 mg, 3 flacons de 100 mg', p.cures.every(c => c.dose === 210 && c.flacons === 3 && /5 mg\/kg/.test(c.doseTexte)), p.cures.map(c => c.doseTexte + ' ' + c.flacons));
  t('séances IV : créneau (heure) et fauteuil attribués', p.cures.every(c => c.voie === 'IV' && /^\d{2}:\d{2}$/.test(c.heure || '') && c.fauteuil >= 1 && !c.sansCreneau));
  const tdm0 = p.surveillance.filter(s => s.id === 'tdm');
  t('plan de surveillance généré, dosages infliximab avec la cible pédiatrique ≥ 5 µg/mL', p.surveillance.filter(s => s.mode === 'echeance').length >= 5 && tdm0.length >= 1 && tdm0.every(s => s.cible === 'infliximab ≥ 5 µg/mL'), tdm0.map(s => s.cible));
  t('numéro de dossier automatique au préfixe HDJ- (« HDJ-AAAA-0001 »), plus de « RZ- »', new RegExp('^HDJ-' + today.slice(0, 4) + '-\\d{4}$').test(p.ipp || ''), p.ipp);
  t('statut « induction », brouillon de l’assistant effacé, création tracée au journal', p.statut === 'induction' && await page.evaluate(() => !(window.RYZE.S.brouillons || {})[window.RYZE.S.user] && /Dossier créé — ESSAI Perfusion/.test(window.RYZE.S.journal[0].txt)));

  /* ---------------- Création SC ---------------- */
  H.section('Assistant : dossier SC (adalimumab)');
  const sc = await creerDossier(page, { nom: 'ESSAI', prenom: 'Injection', ddn: '2011-09-03', sexe: 'F', poids: 45, taille: 152, proto: 'ada' });
  const q = sc && await etat(page, sc);
  t('dossier SC créé : toutes les séances en sous-cutané avec une dose', !!q && q.cures.length >= 3 && q.cures.every(c => c.voie === 'SC' && c.dose > 0 && c.statut === 'prevue'), q && q.cures.map(c => c.voie + ' ' + c.doseTexte));
  t('dossier SC : aucune séance n’occupe de fauteuil', !!q && q.cures.every(c => !c.fauteuil) && await page.evaluate(id => { const R = window.RYZE, p = R.patient(id); return p.cures.every(c => !R.seances(c.datePrevue).some(x => x.patient === p)); }, sc));

  /* ---------------- Séance réalisée ---------------- */
  H.section('Séance marquée réalisée (dose, poids, lot)');
  await H.aller(page, 'patient', { id: iv });
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  await page.fill('#modal-root [name="poids"]', '43');
  await page.fill('#modal-root [name="lot"]', 'TEST-LOT-1');
  const calc = await page.evaluate(() => ({ dose: document.querySelector('#modal-root [name="dose"]').value, txt: (document.getElementById('calc-dose') || {}).innerText || '' }));
  t('fenêtre de séance : dose recalculée sur le poids du jour (5 mg/kg × 43 kg = 215 mg, 3 flacons)', calc.dose === '215' && /215 mg/.test(calc.txt) && /3 flacon/.test(calc.txt), calc);
  t('fenêtre de séance : pluriel accordé « 3 flacons de 100 mg nécessaires », aucun « (s) » dans la fenêtre', /3 flacons de 100 mg nécessaires/.test(calc.txt) && !/\(s\)/.test(await H.modal(page)), calc.txt);
  await page.fill('#modal-root [name="poids"]', '15');
  const calc1 = await H.texte(page, '#calc-dose');
  t('fenêtre de séance : singulier « 1 flacon de 100 mg nécessaire » (5 mg/kg × 15 kg = 75 mg)', /75 mg/.test(calc1) && /\b1 flacon de 100 mg nécessaire\b/.test(calc1) && !/flacons|nécessaires|\(s\)/.test(calc1), calc1);
  await page.fill('#modal-root [name="poids"]', '43');
  const pub0 = await page.evaluate(() => { const el = document.querySelector('#modal-root [name="cl_puberte"]'); return el ? { v: el.value, lib: el.selectedOptions[0].textContent } : null; });
  t('fenêtre de séance, enfant de 14 ans sans stade de Tanner au dossier : puberté vide « — à préciser », jamais « Non applicable (adulte) »', !!pub0 && pub0.v === '' && pub0.lib === '— à préciser', pub0);
  await page.selectOption('#modal-root [name="cl_puberte"]', 'Tanner 3');
  /* SpO₂ (facultative, entier 50–100) : champ vide à l'ouverture, valeur hors bornes refusée (contrôle du navigateur, puis celui de l'application) */
  const spo2Champ = await page.evaluate(() => { const el = document.querySelector('#modal-root [name="spo2"]'); return el ? { v: el.value, min: el.min, max: el.max, lab: el.closest('.field').innerText.trim() } : null; });
  t('fenêtre de séance : champ « SpO₂ (%) » vide, bornes 50–100', !!spo2Champ && spo2Champ.v === '' && spo2Champ.min === '50' && spo2Champ.max === '100' && spo2Champ.lab === 'SpO₂ (%)', spo2Champ);
  await page.fill('#modal-root [name="spo2"]', '120');
  await H.validerModal(page);
  const refus1 = await page.evaluate(id => ({ ouverte: !!document.querySelector('#modal-root [name="spo2"]'), realisee: window.RYZE.patient(id).cures.some(c => c.statut === 'realisee') }), iv);
  await page.evaluate(() => { const el = document.querySelector('#modal-root [name="spo2"]'); el.removeAttribute('min'); el.removeAttribute('max'); });
  await page.fill('#modal-root [name="spo2"]', '45');
  await H.validerModal(page);
  const refus2 = await page.evaluate(id => ({ ouverte: !!document.querySelector('#modal-root [name="spo2"]'), realisee: window.RYZE.patient(id).cures.some(c => c.statut === 'realisee'), toast: (document.querySelector('.toast:last-child, #toasts') || {}).innerText || '' }), iv);
  t('SpO₂ hors bornes (120, puis 45 sans le contrôle du navigateur) : séance non enregistrée, fenêtre ouverte', refus1.ouverte && !refus1.realisee && refus2.ouverte && !refus2.realisee, { refus1, refus2 });
  await page.fill('#modal-root [name="spo2"]', '99');
  const tempChamp = await page.evaluate(() => { const el = document.querySelector('#modal-root [name="temp"]'); return el ? { type: el.type, ph: el.placeholder } : null; });
  t('fenêtre de séance : exemple du champ Température « 36,8 » (virgule), champ numérique', !!tempChamp && tempChamp.type === 'number' && tempChamp.ph === '36,8', tempChamp);
  await page.fill('#modal-root [name="temp"]', '36.8');
  await H.validerModal(page);
  p = await etat(page, iv);
  const s0 = p.cures.find(c => c.lot === 'TEST-LOT-1');
  t('SpO₂ enregistrée avec les constantes de la séance (constantes.spo2 = 99)', !!s0 && !!s0.constantes && String(s0.constantes.spo2) === '99', s0 && s0.constantes);
  await page.evaluate(([pid, n]) => window.RYZE.actions.cureDetail({ dataset: { pid, n: String(n) } }), [iv, s0.n]);
  const det0 = await page.evaluate(() => { const m = document.querySelector('#modal-root .modal'); return m ? m.innerHTML : ''; });
  await page.click('#modal-root [data-action="closeModal"]');
  t('détail de la séance : « SpO₂ 99 % » (espace insécable) après TA, FC et T°', /T° [^<]*· SpO₂ 99\u00a0%/.test(det0.replace(/&nbsp;/g, '\u00a0')), (det0.match(/Constantes<\/dt><dd>[^<]*/) || [])[0]);
  /* détail : température « 36,8 °C » (virgule, espace insécable) ; dose sans doublon ; dose administrée différente du libellé : les deux, libellées */
  t('température enregistrée telle quelle (constantes.temp = "36.8")', !!s0 && s0.constantes && s0.constantes.temp === '36.8', s0 && s0.constantes);
  const detDose = await page.evaluate(([pid, n]) => { const R = window.RYZE, p = R.patient(pid), c = p.cures.find(x => x.n === n);
    const dd = (cc, lib) => { const div = document.createElement('div'); div.innerHTML = R.detailCureHTML(p, cc); const dt = [...div.querySelectorAll('dt')].find(x => x.textContent === lib); return dt ? dt.nextElementSibling.textContent : ''; };
    const autre = Object.assign({}, c, { dose: 200 }), prevue = Object.assign({}, c, { statut: 'prevue', doseTexte: 'palier 2 flacons', dose: 260 });
    return { texte: c.doseTexte, dose: dd(c, 'Dose'), temp: dd(c, 'Constantes'), autre: dd(autre, 'Dose'), prevue: dd(prevue, 'Dose'), virgule: dd(Object.assign({}, c, { constantes: Object.assign({}, c.constantes, { temp: '38.5' }) }), 'Constantes') }; }, [iv, s0.n]);
  t('détail de la séance : « T° 36,8 °C » (virgule, espace insécable avant °C), jamais « 36.8 »', /T° 36,8\u00a0°C · SpO₂/.test(detDose.temp) && !/36\.8/.test(detDose.temp) && /T° 38,5\u00a0°C/.test(detDose.virgule), detDose);
  t('détail de la séance : dose sans doublon « 5 mg/kg → 215 mg » (pas « — 215 mg »)', detDose.texte === '5 mg/kg → 215 mg' && detDose.dose.startsWith('5 mg/kg → 215 mg · ') && !/215 mg\s*—\s*215 mg/.test(detDose.dose), detDose.dose);
  t('détail de la séance : dose administrée différente du libellé, les deux affichées et libellées', /5 mg\/kg → 215 mg \(prévu\) — dose administrée : 200 mg/.test(detDose.autre) && /palier 2 flacons — 260 mg/.test(detDose.prevue), { autre: detDose.autre, prevue: detDose.prevue });
  const ancienne = await page.evaluate(() => { const R = window.RYZE; for (const q of R.S.patients) { const c = q.cures.find(x => x.statut === 'realisee' && x.constantes && x.constantes.fc && !('spo2' in x.constantes)); if (c) { const div = document.createElement('div'); div.innerHTML = R.detailCureHTML(q, c); const dt = [...div.querySelectorAll('dt')].find(x => x.textContent === 'Constantes'); return dt ? dt.nextElementSibling.textContent : ''; } } return null; });
  t('séance ancienne sans SpO₂ : constantes affichées comme avant (TA · FC · T°), aucune SpO₂', !!ancienne && /^TA .* · FC .* · T° [^·]*$/.test(ancienne.trim()) && !/SpO/.test(ancienne), ancienne);
  await page.evaluate(id => window.RYZE.actions.cliniqueCourbes({ dataset: { pid: id } }), iv);
  const courbesTxt = await H.modal(page);
  await page.click('#modal-root .modal-foot [data-action="closeModal"], #modal-root [data-action="closeModal"]');
  t('examens cliniques : courbe « Saturation (SpO₂) » avec la valeur 99 %', /Saturation \(SpO₂\)/.test(courbesTxt) && /99\s*%/.test(courbesTxt), courbesTxt.slice(0, 300));
  t('séance S0 réalisée : date du jour, poids 43 kg, dose 215 mg, lot, IDE notée', !!s0 && s0.label === 'S0' && s0.statut === 'realisee' && s0.dateReelle === today && s0.poids === 43 && s0.dose === 215 && /215 mg/.test(s0.doseTexte) && s0.ide === 'u-med1', s0);
  t('poids du dossier mis à jour, dernière séance notée', p.poids === 43 && p.derniereCure === today, [p.poids, p.derniereCure]);
  t('bilan clinique de la séance : stade « Tanner 3 » enregistré', !!s0 && !!s0.clinique && s0.clinique.puberte === 'Tanner 3', s0 && s0.clinique);
  await H.aller(page, 'patient', { id: iv });
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  const pub1 = await page.inputValue('#modal-root [name="cl_puberte"]');
  t('séance suivante du même enfant : puberté pré-remplie avec le dernier stade connu (Tanner 3)', pub1 === 'Tanner 3', pub1);
  await page.click('#modal-root [data-action="closeModal"]');
  const pubCtrl = await page.evaluate(id => { const R = window.RYZE, p = R.patient(id); const s = p.surveillance.find(x => x.type === 'clinique' || (R.itemBilan(x.id) || {}).type === 'clinique') || { id: 'clin', type: 'clinique', label: 'Examen clinique' };
    const v = d => { const div = document.createElement('div'); div.innerHTML = R.formSaisieControle(s, d); const el = div.querySelector('[name="cl_puberte"]'); return el ? el.value : null; };
    const adulte = { ddn: R.addDays(R.today(), -365 * 19), cures: [], surveillance: [] }, enfant = { ddn: R.addDays(R.today(), -365 * 10), cures: [], surveillance: [] };
    return { enfantTanner: v(p), enfantSans: v(enfant), adulte: v(adulte), defAdulte: R.puberteDefaut(adulte), defEnfant: R.puberteDefaut(enfant) }; }, iv);
  t('fenêtre d’examen clinique : même règle (Tanner 3 repris ; enfant sans Tanner : vide ; 18 ans et plus : « Non applicable (adulte) »)', pubCtrl.enfantTanner === 'Tanner 3' && pubCtrl.enfantSans === '' && pubCtrl.adulte === 'Non applicable (adulte)' && pubCtrl.defAdulte === 'Non applicable (adulte)' && pubCtrl.defEnfant === '', pubCtrl);

  /* ---------------- Séance manquée puis reportée ---------------- */
  H.section('Séance manquée, reportée, replanifiée');
  const nS2 = p.cures.find(c => c.label === 'S2').n;
  await page.evaluate(([pid, n]) => window.RYZE.actions.cureManquee({ dataset: { pid, n: String(n) } }), [iv, nS2]);
  await page.fill('#modal-root [name="motif"]', 'patient injoignable (test)');
  await H.validerModal(page);
  p = await etat(page, iv);
  let s2 = p.cures.find(c => c.label === 'S2');
  t('séance S2 « patient non venu » : statut manquée, motif et absence tracés', s2.statut === 'manquee' && s2.motif === 'patient injoignable (test)' && (s2.absences || []).length === 1, s2);
  t('séance manquée signalée « à replanifier » dans les alertes', await page.evaluate(id => window.RYZE.alertes().some(a => /Séance manquée à replanifier — ESSAI Perfusion/.test(a.t)), iv));
  await H.aller(page, 'patient', { id: iv, tab: 'plan' });
  const nouvelle = await page.evaluate(d => { const R = window.RYZE; let x = R.addDays(d, 2); for (let i = 0; i < 7 && !R.jourOuvert(x); i++) x = R.addDays(x, 1); return x; }, s2.datePrevue);
  await page.click(`[data-action="cureReporter"][data-n="${nS2}"]`);
  await page.fill('#modal-root [name="date"]', nouvelle);
  await page.selectOption('#modal-root [name="categorie"]', { index: 1 });
  await page.fill('#modal-root [name="motif"]', 'report de test');
  await H.validerModal(page);
  p = await etat(page, iv); s2 = p.cures.find(c => (c.reports || []).length);
  t('séance replanifiée : nouvelle date, de nouveau prévue, report tracé (de → vers, motif)', !!s2 && s2.statut === 'prevue' && s2.datePrevue === nouvelle && s2.reports[0].vers === nouvelle && /^Reportée \(/.test(s2.motif) && /report de test/.test(s2.motif), s2 && { d: s2.datePrevue, m: s2.motif, r: s2.reports });
  await page.click(`[data-action="cureReporter"][data-n="${s2.n}"]`);
  await page.fill('#modal-root [name="date"]', '');
  await page.selectOption('#modal-root [name="categorie"]', { index: 1 });
  await H.validerModal(page);
  p = await etat(page, iv); s2 = p.cures.find(c => (c.reports || []).length);
  t('report sans date : séance « reportée » (à replanifier), deux reports tracés', s2.statut === 'reportee' && s2.reports.length === 2 && s2.reports[1].vers === null, { st: s2.statut, r: s2.reports.length });

  /* ---------------- Menu « ⋯ » d'une ligne de la planification ---------------- */
  H.section('Menu « ⋯ » : fermé à l’ouverture d’une fenêtre, au clic ailleurs et par Échap');
  const menuOuvert = () => page.evaluate(() => document.querySelectorAll('details.menu[open]').length);
  const ouvrirMenu = async () => { await page.click('main details.menu:has([data-action="cureDetail"]) > summary'); return menuOuvert(); };
  t('menu « ⋯ » d’une séance : s’ouvre au clic', await ouvrirMenu() === 1);
  await page.click('main details.menu[open] [data-action="cureDetail"]');
  await page.waitForSelector('#modal-root .modal');
  t('« Détails et historique » : la fenêtre s’ouvre et le menu « ⋯ » est refermé derrière elle', await menuOuvert() === 0 && /historique/i.test(await H.modal(page)), await menuOuvert());
  await page.click('#modal-root [data-action="closeModal"]');
  await ouvrirMenu();
  await page.keyboard.press('Escape');
  t('touche Échap : le menu « ⋯ » se ferme', await menuOuvert() === 0);
  await ouvrirMenu();
  await page.locator('main h1').first().click();
  t('clic ailleurs dans la page : le menu « ⋯ » se ferme', await menuOuvert() === 0);
  const remarque = await page.evaluate(() => { const c = document.querySelector('main .note-chip, main .clamp2'); if (!c) return null; const st = getComputedStyle(c); return { title: c.getAttribute('title') !== null, clamp: st.webkitLineClamp || st.getPropertyValue('-webkit-line-clamp') }; });
  t('planification : remarques sur deux lignes au plus (line-clamp 2) avec le texte complet en title', !!remarque && remarque.title && String(remarque.clamp) === '2', remarque);

  /* ---------------- Séance ajoutée en mg/kg ---------------- */
  H.section('Séance ajoutée à la main en mg/kg');
  const nAvant = p.cures.length, dAjout = await jourOuvert(page, 9);
  await page.click('[data-action="cureAjouter"]');
  await page.selectOption('#modal-root [name="doseMode"]', 'mgkg');
  await page.fill('#modal-root [name="date"]', dAjout);
  await page.fill('#modal-root [name="mgkg"]', '10');
  await page.fill('#modal-root [name="poids"]', '43');
  const doseAjout = await page.inputValue('#modal-root [name="dose"]');
  t('fenêtre d’ajout : 10 mg/kg × 43 kg = 430 mg calculés', doseAjout === '430', doseAjout);
  await page.fill('#modal-root [name="motif"]', 'perfusion supplémentaire (test)');
  await H.validerModal(page);
  p = await etat(page, iv);
  const aj = p.cures.find(c => c.motif === 'perfusion supplémentaire (test)');
  t('séance ajoutée : 10 mg/kg → 430 mg, 5 flacons, prévue à la date choisie avec un fauteuil', p.cures.length === nAvant + 1 && !!aj && aj.mgkg === 10 && aj.dose === 430 && aj.flacons === 5 && /10 mg\/kg/.test(aj.doseTexte) && aj.datePrevue === dAjout && aj.fauteuil >= 1, aj);

  /* ---------------- Notes ---------------- */
  H.section('Notes : ajout, épinglage, modification, suppression');
  await H.aller(page, 'patient', { id: iv, tab: 'notes' });
  await page.fill('form[data-form="noteAdd"] [name="titre"]', 'Décision de staff (test)');
  await page.fill('form[data-form="noteAdd"] [name="txt"]', 'Remarque de test : surveillance clinique rapprochée');
  await page.click('form[data-form="noteAdd"] button[type=submit]');
  p = await etat(page, iv);
  t('note ajoutée avec titre, date, heure et auteur', p.notes[0] && p.notes[0].titre === 'Décision de staff (test)' && p.notes[0].date === today && /^\d{2}:\d{2}$/.test(p.notes[0].heure) && p.notes[0].par === 'u-med1' && !p.notes[0].epingle, p.notes[0]);
  await page.click('[data-action="noteEpingle"][data-i="0"]');
  await H.aller(page, 'patient', { id: iv, tab: 'synthese' });
  const synth = await H.texte(page, 'main');
  p = await etat(page, iv);
  t('note épinglée : visible dans la synthèse du dossier', p.notes[0].epingle === true && p.notes[0].epingleLe === today && synth.includes('surveillance clinique rapprochée'));
  await H.aller(page, 'patient', { id: iv, tab: 'notes' });
  await page.click('[data-action="noteModifier"][data-i="0"]');
  await page.fill('#modal-root [name="txt"]', 'Remarque de test modifiée');
  await H.validerModal(page);
  p = await etat(page, iv);
  t('note modifiée : texte remplacé, « modifiée le » tracé, toujours épinglée', p.notes[0].txt === 'Remarque de test modifiée' && p.notes[0].modifieLe === today && p.notes[0].modifiePar === 'u-med1' && p.notes[0].epingle === true && /modifiée le/.test(await H.texte(page, 'main .timeline')), p.notes[0]);
  const nNotes = p.notes.length;
  await page.click('[data-action="noteSupprimer"][data-i="0"]');
  await page.click('#modal-root [data-action="noteSupprimerOk"]');
  p = await etat(page, iv);
  t('note supprimée (contenu gardé dans le journal)', p.notes.length === nNotes - 1 && !p.notes.some(n => /modifiée/.test(n.txt)) && await page.evaluate(() => /Note supprimée — ESSAI Perfusion/.test(window.RYZE.S.journal[0].txt)));

  /* ---------------- Contrôles et dosage ---------------- */
  H.section('Contrôles : marquer fait, dosage infliximab et cibles pédiatriques');
  await H.aller(page, 'patient', { id: iv, tab: 'plan' });
  const iBio = p.surveillance.findIndex(s => s.id === 'biostd' && s.statut === 'prevue');
  await page.click(`[data-action="survSaisir"][data-i="${iBio}"]`);
  const champs = await page.$$('#modal-root input[name^="val_"]');
  if (champs.length) await champs[0].fill('12,5'); else await page.fill('#modal-root [name="resultat"]', 'normal');
  await page.fill('#modal-root textarea[name="note"]', 'contrôle de test');
  await H.validerModal(page);
  p = await etat(page, iv);
  t('contrôle biologique marqué fait : date, résultat, remarque, auteur', p.surveillance[iBio].statut === 'faite' && p.surveillance[iBio].dateFaite === today && !!p.surveillance[iBio].resultat && p.surveillance[iBio].note === 'contrôle de test' && p.surveillance[iBio].par === 'u-med1', p.surveillance[iBio]);
  const iTdm = p.surveillance.findIndex(s => s.id === 'tdm' && s.statut === 'prevue');
  await page.click(`[data-action="survSaisir"][data-i="${iTdm}"]`);
  await page.fill('#modal-root [name="tdm_taux"]', '4.2');
  await page.selectOption('#modal-root [name="tdm_ac"]', 'neg');
  const lecture = await H.texte(page, '#tdm-interp');
  t('dosage infliximab 4,2 µg/mL : lecture à l’écran « sous la cible », cible ≥ 5 µg/mL', /Sous la cible/.test(lecture) && /≥ 5 µg\/mL/.test(lecture), lecture);
  await H.validerModal(page);
  p = await etat(page, iv);
  const dos = p.surveillance[iTdm];
  t('dosage enregistré : taux, anticorps, constat « sous la cible (≥ 5) »', dos.statut === 'faite' && dos.tdm && dos.tdm.taux === 4.2 && dos.tdm.ac === 'neg' && /4,2 µg\/mL/.test(dos.resultat) && await page.evaluate(([id, i]) => { const R = window.RYZE, p = R.patient(id), s = p.surveillance[i]; return /sous la cible \(≥ 5\)/.test(R.interpTdm(s.tdm, R.ctxTdm(s, p)).constat); }, [iv, iTdm]), dos && dos.resultat);
  /* atteinte périnéale (Paris p) cochée dans « Modifier » : cible ≥ 10 µg/mL */
  await H.aller(page, 'patient', { id: iv });
  await page.click('.page-actions [data-action="patientModifier"]');
  await page.check('#modal-root input[name="paris_p"]');
  await H.validerModal(page);
  const cibles = await page.evaluate(id => { const R = window.RYZE, p = R.patient(id); return { per: !!(p.paris && p.paris.p), prevues: [...new Set(p.surveillance.filter(s => s.id === 'tdm' && s.statut === 'prevue').map(s => R.cibleControle(p, s)))], min: R.cibleTdm(p, 'infliximab').min }; }, iv);
  t('atteinte périnéale (Paris p) : cible infliximab ≥ 10 µg/mL sur les dosages prévus', cibles.per && cibles.min === 10 && cibles.prevues.length === 1 && cibles.prevues[0] === 'infliximab ≥ 10 µg/mL (atteinte périnéale)', cibles);
  /* dossiers infliximab de la démonstration avec un dosage prévu : sans atteinte périnéale (≥ 5) et avec « p » de Paris (≥ 10) */
  const demoCibles = await page.evaluate(() => { const R = window.RYZE, L = R.S.patients.filter(p => !/^ESSAI$/.test(p.nom) && p.protocoleId === 'ifx-iv' && p.surveillance.some(x => x.id === 'tdm' && x.statut === 'prevue'));
    const c = p => { if (!p) return null; const s = p.surveillance.find(x => x.id === 'tdm' && x.statut === 'prevue'); return p.id + ' : ' + R.cibleControle(p, s); };
    return { sans: c(L.find(p => !(p.paris || {}).p && !R.atteintePerineale(p).oui)), avec: c(L.find(p => (p.paris || {}).p)) }; });
  t('démonstration : cible infliximab ≥ 5 sans atteinte périnéale, ≥ 10 avec « p » de Paris', /: infliximab ≥ 5 µg\/mL$/.test(demoCibles.sans || '') && /: infliximab ≥ 10 µg\/mL \(atteinte périnéale\)$/.test(demoCibles.avec || ''), demoCibles);

  /* ---------------- Suspension et reprise ---------------- */
  H.section('Suspension et reprise du traitement');
  const prevAvant = p.cures.filter(c => c.statut === 'prevue').length;
  await page.click('.page-actions [data-action="patientSuspendre"]');
  await page.fill('#modal-root [name="motif"]', 'Infection intercurrente (test)');
  await H.validerModal(page);
  p = await etat(page, iv);
  t('suspension : statut suspendu, séances prévues mises en attente, note et trace structurée', p.statut === 'suspendu' && p.cures.filter(c => c.parSuspension && c.statut === 'reportee').length === prevAvant && !p.cures.some(c => c.statut === 'prevue') && (p.suspensions || []).length === 1 && p.notes[0].txt === 'Traitement suspendu : Infection intercurrente (test)', { statut: p.statut, prevAvant, attente: p.cures.filter(c => c.parSuspension).length });
  await page.click('.page-actions [data-action="patientReprendre"]');
  p = await etat(page, iv);
  const demain = await page.evaluate(() => window.RYZE.addDays(window.RYZE.today(), 1));
  t('reprise : séances replanifiées à partir de demain, suspension close', p.statut !== 'suspendu' && !p.cures.some(c => c.parSuspension) && p.cures.filter(c => c.statut === 'prevue').length === prevAvant && p.cures.filter(c => c.statut === 'prevue').every(c => c.datePrevue >= demain) && p.suspensions[0].repriseLe === today, { statut: p.statut, s: p.suspensions });
  t('reprise : note « Reprise du traitement … » au pluriel accordé, sans « (s) »', /^Reprise du traitement \(Infection intercurrente \(test\)\) — \d+ séances? replanifiées? à partir du \d{2}\/\d{2}\/\d{4}$/.test(p.notes[0].txt) && !/\(s\)/.test(p.notes[0].txt), p.notes[0].txt);

  /* ---------------- Changement de protocole et suppression du cycle ---------------- */
  H.section('Changement de protocole, puis suppression du cycle');
  const avantChg = Object.fromEntries(p.cures.filter(c => ['prevue', 'reportee', 'manquee'].includes(c.statut)).map(c => [c.datePrevue + c.label, c.statut])); /* séances à venir du cycle 1 */
  await H.aller(page, 'patient', { id: iv, tab: 'plan' });
  await page.click('[data-action="protoChanger"]');
  await page.waitForSelector('[data-action="chgValider"]');
  await page.selectOption('select[data-k="cause"]', { index: 1 });
  await page.fill('input[data-k="motif"]', 'perte de réponse (test)');
  await page.click('[data-action="wProto"][data-id="vdz-iv"]');
  await page.click('[data-action="chgValider"]');
  p = await etat(page, iv);
  const h1 = (p.historiqueProtocoles || []).find(h => h.cycle === 1), h2 = (p.historiqueProtocoles || []).find(h => h.cycle === 2);
  t('changement de protocole : cycle 2 vedolizumab ouvert, cycle 1 terminé avec son motif', p.cycleCourant === 2 && p.protocoleId === 'vdz-iv' && !!h1 && h1.statut === 'terminé' && /perte de réponse \(test\)/.test(h1.motifFin || '') && !!h2 && h2.statut === 'en cours', { cyc: p.cycleCourant, h: (p.historiqueProtocoles || []).map(h => [h.cycle, h.protocoleId, h.statut, h.motifFin]) });
  t('changement de protocole : séances du cycle 2 générées, séances à venir du cycle 1 annulées et conservées', p.cures.some(c => c.cycle === 2 && c.protocoleId === 'vdz-iv' && c.statut === 'prevue') && Object.keys(avantChg).length > 0 && Object.keys(avantChg).every(k => { const c = p.cures.find(x => x.datePrevue + x.label === k); return c && c.statut === 'annulee' && /^Changement de protocole/.test(c.motif || ''); }), p.cures.filter(c => (c.cycle || 1) === 1).map(c => c.statut + ' ' + c.motif));
  await H.aller(page, 'patient', { id: iv, tab: 'traitement' });
  await page.click('[data-action="cycleSupprimer"][data-cycle="2"]');
  await page.click('#modal-root [data-action="cycleSupprimerOk"]');
  p = await etat(page, iv);
  t('suppression du cycle 2 : retour au cycle 1 infliximab en cours, séances du cycle 2 retirées', p.cycleCourant === 1 && p.protocoleId === 'ifx-iv' && p.historiqueProtocoles.length === 1 && p.historiqueProtocoles[0].statut === 'en cours' && !p.cures.some(c => c.cycle === 2), { cyc: p.cycleCourant, proto: p.protocoleId });
  t('suppression du cycle 2 : séances annulées par le changement remises dans leur état d’avant (prévues, reportée)', Object.keys(avantChg).every(k => { const c = p.cures.find(x => x.datePrevue + x.label === k); return c && c.statut === avantChg[k]; }) && !p.cures.some(c => /^Changement de protocole/.test(c.motif || '')), p.cures.map(c => c.statut));
  t('suppression du cycle 2 : note automatique au pluriel accordé, sans « (s) »', /^Cycle 2 supprimé — /.test(p.notes[0].txt) && p.notes[0].auto === true && !/\(s\)/.test(p.notes[0].txt), p.notes[0].txt);

  /* ---------------- Modifier une séance réalisée : trace « corrigée le … » ---------------- */
  H.section('Correction d’une séance réalisée (Modifier)');
  const nS0 = p.cures.find(c => c.lot === 'TEST-LOT-1').n;
  await page.evaluate(([pid, n]) => window.RYZE.actions.cureModifier({ dataset: { pid, n: String(n) } }), [iv, nS0]);
  await page.fill('#modal-root [name="lot"]', 'TEST-LOT-2');
  await H.validerModal(page);
  p = await etat(page, iv);
  const corr = p.cures.find(c => c.lot === 'TEST-LOT-2');
  const txtCorr = await page.evaluate(([pid, lot]) => { const R = window.RYZE, c = R.patient(pid).cures.find(x => x.lot === lot); return R.correctionsTexte(c); }, [iv, 'TEST-LOT-2']);
  t('séance corrigée : changement du lot tracé (avant → après, date, auteur)', !!corr && (corr.corrections || []).length === 1 && corr.corrections[0].le === today && corr.corrections[0].par === 'u-med1' && corr.corrections[0].changements.some(x => x.champ === 'lot' && x.avant === 'TEST-LOT-1' && x.apres === 'TEST-LOT-2'), corr && corr.corrections);
  t('trace lisible « Corrigée le jj/mm/aaaa … »', /^Corrigée le \d{2}\/\d{2}\/\d{4}/.test(txtCorr) && /TEST-LOT-1/.test(txtCorr) && /TEST-LOT-2/.test(txtCorr), txtCorr);
  await H.aller(page, 'carnet', { id: iv });
  const carnet = await H.texte(page, '#app .carnet-wrap');
  await H.aller(page, 'impression', { id: iv, quoi: 'seances' });
  const imp = await H.texte(page, '#app .carnet-wrap');
  t('trace « corrigée le … » imprimée dans le carnet A4 et l’historique des séances', /Corrigée le \d{2}\/\d{2}\/\d{4}/.test(carnet) && /corrigée le \d{2}\/\d{2}\/\d{4}/i.test(imp), { carnet: /Corrigée le/.test(carnet), imp: /corrigée le/i.test(imp) });
  t('correction du lot seul : SpO₂ non touchée, jamais comptée comme changée', !corr.corrections[0].changements.some(x => x.champ === 'spo2') && String(corr.constantes.spo2) === '99', corr.corrections[0].changements);
  await page.evaluate(([pid, n]) => window.RYZE.actions.cureModifier({ dataset: { pid, n: String(n) } }), [iv, nS0]);
  const spo2Corr = await page.inputValue('#modal-root [name="spo2"]');
  await page.fill('#modal-root [name="spo2"]', '97');
  await H.validerModal(page);
  const corr2 = (await etat(page, iv)).cures.find(c => c.n === nS0);
  const ch2 = ((corr2.corrections || [])[1] || {}).changements || [];
  t('fenêtre de correction : SpO₂ pré-remplie (99) et modifiable ; correction tracée « SpO₂ 99 % → 97 % »', spo2Corr === '99' && String(corr2.constantes.spo2) === '97' && corr2.constantes.fc === corr2.constantes.fc && ch2.length === 1 && ch2[0].champ === 'spo2' && ch2[0].avant === '99\u00a0%' && ch2[0].apres === '97\u00a0%', { spo2Corr, c: corr2.constantes, ch2 });
  await H.aller(page, 'impression', { id: iv, quoi: 'seances' });
  const imp2 = await H.texte(page, '#app .carnet-wrap');
  await H.aller(page, 'carnet', { id: iv });
  const carnet2 = await H.texte(page, '#app .carnet-wrap');
  t('documents : la correction de SpO₂ est imprimée (historique des séances et carnet A4)', /SpO₂ 99\s%\s→\s97\s%/.test(imp2) && /SpO₂ 99\s%\s→\s97\s%/.test(carnet2), { imp: (imp2.match(/.{0,60}SpO₂.{0,30}/) || [])[0], carnet: (carnet2.match(/.{0,60}SpO₂.{0,30}/) || [])[0] });
  await page.evaluate(([pid, n]) => window.RYZE.actions.cureDetail({ dataset: { pid, n: String(n) } }), [iv, nS0]);
  const det2 = await H.modal(page);
  await page.click('#modal-root [data-action="closeModal"]');
  t('détail de la séance après correction : « SpO₂ 97 % » et trace de la correction', /SpO₂ 97\s%/.test(det2) && /SpO₂ 99\s%\s→\s97\s%/.test(det2), (det2.match(/.{0,40}SpO₂.{0,40}/g) || []));

  /* ---------------- Documents des dossiers créés par l'assistant ---------------- */
  H.section('Documents des dossiers créés par l’assistant');
  const CREATION = /\d+ séance\(s\) d’induction/; /* note « Dossier créé — … » écrite par l'assistant : pluriel accordé (ancien bug, corrigé dans wizard.js construirePatient) */
  const fautes = [], creation = [];
  for (const id of [iv, sc]) {
    for (const [r, par] of [['carnet', { id }], ['impression', { id, quoi: 'seances' }], ['impression', { id, quoi: 'bilans' }], ['compteRendu', { id }], ['carnetPatient', { id }]]) {
      await H.aller(page, r, par);
      const txt = await H.texte(page, '#app .carnet-wrap'), lib = `${id === iv ? 'IV' : 'SC'} ${r}${par.quoi ? ' ' + par.quoi : ''}`;
      const m = txt.match(CREATION); if (m) creation.push(`${lib} : « ${m[0]} »`);
      interditsDans(txt).forEach(f => fautes.push(`${lib} : ${f}`));
    }
  }
  t('documents des dossiers créés (carnets, impressions, compte rendu) : aucun « (s) », « 05 XX », « undefined », « NaN »', !fautes.length, fautes.slice(0, 4));
  t('carnet A4 d’un dossier créé par l’assistant : note « Dossier créé — … » au pluriel accordé, sans « (s) »', !creation.length && /^Dossier créé — .*\b3 séances d’induction\b/.test(((await etat(page, iv)).notes.find(n => /^Dossier créé — /.test(n.txt)) || {}).txt || ''), creation.slice(0, 2));

  /* ---------------- Journal des actions (Équipe & codes) ---------------- */
  H.section('Journal des actions : affichage, filtre, export (accès complet)');
  const nJournal = await page.evaluate(() => window.RYZE.S.journal.length);
  await H.aller(page, 'equipe');
  const jr = await page.evaluate(() => { const R = window.RYZE, tb = document.getElementById('journal-corps'); if (!tb) return null; const rows = [...tb.querySelectorAll('tr')]; const th = [...document.querySelectorAll('#journal-tbl thead th')].map(x => x.textContent);
    return { th, n: rows.length, prem: rows[0] ? [...rows[0].cells].map(c => c.innerText) : [], attendu: R.S.journal[0], qui: R.userName(R.S.journal[0].par), boutons: [...document.querySelectorAll("#journal-carte button")].map(b => b.dataset.action).filter(a => a !== "plier") /* plier : bouton commun des cartes */, saisies: [...document.querySelectorAll('#journal-carte input, #journal-carte textarea, #journal-carte select')].map(x => x.id) }; });
  t('Équipe & codes : carte « Journal des actions », colonnes Date et heure · Qui · Action · Détail', !!jr && jr.th.join('|') === 'Date et heure|Qui|Action|Détail', jr && jr.th);
  t('journal : toutes les entrées (≤ 200), la plus récente en premier, auteur et texte réels de l’entrée', !!jr && jr.n === Math.min(200, nJournal) && jr.prem[1] === jr.qui && jr.attendu.txt.startsWith(jr.prem[2]) && jr.prem[0].includes(jr.attendu.heure), jr && { n: jr.n, nJournal, prem: jr.prem, att: jr.attendu });
  t('journal en lecture seule : seul bouton « Exporter le journal », seul champ le filtre', !!jr && jr.boutons.join() === 'journalExporter' && jr.saisies.join() === 'journal-filtre', jr && [jr.boutons, jr.saisies]);
  await page.fill('#journal-filtre', 'note supprimee');
  const filtre = await page.evaluate(() => [...document.querySelectorAll('#journal-corps tr')].map(r => r.innerText));
  t('filtre du journal (sans tenir compte des accents) : « note supprimee » → l’entrée « Note supprimée — ESSAI Perfusion »', filtre.length >= 1 && filtre.every(x => /Note supprimée/.test(x)) && filtre.some(x => /ESSAI Perfusion/.test(x)), filtre.slice(0, 3));
  await page.fill('#journal-filtre', '');
  const exp = await H.telecharger(page, '[data-action="journalExporter"]');
  const lignesExp = exp.contenu.replace(/^﻿/, '').trim().split(/\r?\n/);
  t('export du journal : fichier HDJ_Journal_AAAA-MM-JJ.csv en UTF-8 avec BOM, en-tête et une ligne par entrée', exp.nom === `HDJ_Journal_${today}.csv` && exp.contenu.charCodeAt(0) === 0xFEFF && lignesExp[0] === 'Date;Heure;Qui;Action;Détail;Conservée' && lignesExp.length === nJournal + 1 && /Note supprimée;ESSAI Perfusion/.test(exp.contenu), { nom: exp.nom, n: lignesExp.length, nJournal, l0: lignesExp[0] });
  t('consulter et exporter le journal n’y ajoute aucune entrée', await page.evaluate(() => window.RYZE.S.journal.length) === nJournal);
  await H.deconnexion(page);
  await H.connexion(page, 'HDJ001');
  await H.aller(page, 'equipe');
  t('accès hôpital de jour (IDE) : pas de journal des actions', await page.evaluate(() => !document.getElementById('journal-carte')));

  /* ---------------- Réaction antérieure à l'écran, décimales à la française ---------------- */
  H.section('Réaction antérieure : en-tête, fenêtre de séance, « Ma journée » ; virgule décimale');
  await H.deconnexion(page);
  await H.connexion(page, 'MED001');
  /* patient de la démonstration avec une réaction, une prémédication retenue et une séance prévue ; patient sans réaction avec une séance prévue */
  const reacP = await page.evaluate(() => { const R = window.RYZE, ok = p => p.statut !== 'suspendu' && p.statut !== 'termine' && R.prochaineCure(p); const p = R.S.patients.find(x => ok(x) && R.reactionAnterieure(x) && R.premedicationEnCours(x)); if (!p) return null; const r = R.reactionAnterieure(p); return { id: p.id, date: R.fmtDate(r.date), notes: r.notes, texte: r.texte, pm: R.premedicationEnCours(p).texte }; });
  const sansP = await page.evaluate(() => { const R = window.RYZE; const p = R.S.patients.find(x => x.statut !== 'suspendu' && x.statut !== 'termine' && R.prochaineCure(x) && !R.reactionAnterieure(x) && R.prochaineCure(x).voie === 'IV'); return p ? p.id : null; });
  t('démonstration : un patient avec réaction antérieure et prémédication retenue, un patient IV sans réaction', !!reacP && !!sansP, { reacP, sansP });
  await H.aller(page, 'patient', { id: reacP.id });
  const pas = await page.evaluate(() => { const b = document.querySelector('.card .reac-ant'); return b ? { txt: b.innerText.trim(), title: b.title, cls: b.className, voisin: !!b.parentElement.querySelector('.badge') } : null; });
  t(`en-tête du dossier avec réaction : pastille « Réaction antérieure · ${reacP.date} » (badge crit), détail au survol`, !!pas && pas.txt === `Réaction antérieure · ${reacP.date}` && /\bbadge crit\b/.test(pas.cls) && pas.title.includes(reacP.texte) && pas.title.includes(reacP.date), pas);
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  const enc = await page.evaluate(() => { const e = document.querySelector('#modal-root .reac-encadre'); return e ? { txt: e.innerText.replace(/\s+/g, ' ').trim(), cls: e.className, apres: (e.previousElementSibling || {}).className } : null; });
  const attendu = `Réaction lors de la séance du ${reacP.date} : ${reacP.notes.replace(/\s+/g, ' ')}`;
  t('fenêtre de séance : encadré « Réaction lors de la séance du JJ/MM/AAAA : … » puis « Prémédication retenue : … », sous le bandeau du protocole', !!enc && enc.txt.startsWith(attendu) && enc.txt.includes(`Prémédication retenue : ${reacP.pm}`) && /\bcallout crit\b/.test(enc.cls) && enc.apres === 'callout', { enc, attendu });
  await page.click('#modal-root [data-action="closeModal"]');
  await H.aller(page, 'patient', { id: sansP });
  t('en-tête du dossier sans réaction : aucune pastille « Réaction antérieure »', await page.evaluate(() => !document.querySelector('.reac-ant') && !/Réaction antérieure/.test(document.querySelector('.card').innerText)));
  const entete = await page.evaluate(() => document.querySelector('.card .row.small.ink2').innerText);
  t('en-tête du dossier : poids, taille et IMC sans point décimal', !/\d\.\d/.test(entete) && /IMC \d/.test(entete), entete);
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  t('fenêtre de séance sans réaction : aucun encadré', await page.evaluate(() => !document.querySelector('#modal-root .reac-encadre') && !/Réaction lors de la séance/.test(document.querySelector('#modal-root').innerText)));
  const aMgkg = await page.evaluate(() => !!document.querySelector('#modal-root [name="mgkg"]'));
  await page.fill('#modal-root [name="poids"]', '24.3');
  const calcV = await H.texte(page, '#calc-dose');
  t('fenêtre de séance : poids décimal affiché à la française (« × 24,3 kg = »), aucun point décimal', aMgkg && /× 24,3 kg = \d/.test(calcV) && !/\d\.\d/.test(calcV), calcV);
  await page.click('#modal-root [data-action="closeModal"]');
  /* « Ma journée » : la prochaine séance du patient avec réaction ramenée à aujourd'hui (en mémoire, sans enregistrer) */
  await page.evaluate(id => { const R = window.RYZE, p = R.patient(id); R.prochaineCure(p).datePrevue = R.today(); }, reacP.id);
  await H.aller(page, 'dashboard');
  const jr2 = await page.evaluate(id => { const R = window.RYZE, nom = R.nomComplet(R.patient(id)); return [...document.querySelectorAll('.jour-row')].map(r => ({ nom: (r.querySelector('[data-go="patient"]') || {}).textContent, seance: !!r.querySelector('.type-seance'), pas: (r.querySelector('.reac-ant') || {}).textContent || '', reac: (() => { try { const pid = JSON.parse(r.querySelector('[data-go="patient"]').dataset.params).id; return !!R.reactionAnterieure(R.patient(pid)); } catch (e) { return null; } })() })).map(x => Object.assign(x, { lui: x.nom === nom })); }, reacP.id);
  const lui = jr2.find(x => x.lui && x.seance);
  t('« Ma journée » : pastille « Réaction antérieure » sur la ligne de séance du patient avec réaction', !!lui && lui.pas === 'Réaction antérieure', jr2.filter(x => x.lui));
  t('« Ma journée » : pas de pastille pour les patients sans réaction', jr2.every(x => !x.pas || x.reac), jr2.filter(x => x.pas && !x.reac));

  /* ---------------- Prémédication : noms sans dose ---------------- */
  H.section('Prémédication : quatre choix sans dose, anciens libellés convertis ou conservés');
  const CHOIX = ['Aucune', 'Paracétamol', 'Paracétamol + dexchlorphéniramine', 'Paracétamol + dexchlorphéniramine + hydrocortisone'];
  const ANC = ['Paracétamol 1 g PO', 'Paracétamol 1 g + dexchlorphéniramine 5 mg IV', 'Paracétamol 1 g + dexchlorphéniramine 5 mg + hydrocortisone 100 mg IV'];
  const listePm = sel => page.evaluate(s => { const e = document.querySelector(s); return e ? { opts: [...e.options].map(o => o.textContent), val: e.value, aide: [...e.closest('.field').querySelectorAll('.hint')].map(h => h.textContent) } : null; }, sel);
  await H.aller(page, 'patient', { id: sansP });
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  const pmSeance = await listePm('#modal-root [name="premedication"]');
  t('fenêtre de séance : exactement les quatre choix sans dose, aide « Dose et voie selon la prescription. »', !!pmSeance && JSON.stringify(pmSeance.opts) === JSON.stringify(CHOIX) && pmSeance.val === 'Aucune' && pmSeance.aide.includes('Dose et voie selon la prescription.'), pmSeance);
  await page.click('#modal-root [data-action="closeModal"]');
  await H.aller(page, 'nouveau');
  await page.fill('#w-nom', 'ESSAI'); await page.fill('#w-prenom', 'Premed'); await page.fill('#w-ddn', '2014-05-05'); await page.selectOption('select[data-k="sexe"]', 'M'); await page.fill('#w-poids', '30'); await page.fill('#w-taille', '135');
  await page.click('[data-action="wNext"]'); await page.click('[data-action="wProto"][data-id="ifx-iv"]');
  if (!await page.$('select[data-k="premed"]')) await page.click('[data-action="wNext"]');
  const pmWiz = await listePm('select[data-k="premed"]');
  t('assistant : exactement les quatre choix sans dose, aide « Dose et voie selon la prescription. »', !!pmWiz && JSON.stringify(pmWiz.opts) === JSON.stringify(CHOIX) && pmWiz.aide.includes('Dose et voie selon la prescription.'), pmWiz);
  t('aucune dose dans les listes de prémédication (« 1 g », « 5 mg », « 100 mg »)', !!pmSeance && !!pmWiz && ![...pmSeance.opts, ...pmWiz.opts].some(o => /\d\s*(m?g)\b/.test(o)));
  /* base ancienne importée : valeur retenue et séance à venir converties ; séance réalisée gardée telle quelle */
  const ancien = await page.evaluate(([id, anc]) => { const R = window.RYZE, p = R.patient(id); p.premedication = anc[0]; const cr = p.cures.find(c => c.statut === 'realisee'), cp = p.cures.find(c => c.statut === 'prevue'); cr.premedication = anc[1]; cp.premedication = anc[2]; return { txt: R.texteBase(), nR: cr.n, nP: cp.n }; }, [iv, ANC]);
  await H.aller(page, 'parametres');
  await page.click('[data-action="importerBase"]');
  await page.fill('#import-txt', ancien.txt);
  await page.check('input[name="import-mode"][value="remplacer"]');
  await page.click('[data-action="importerBaseOk"]');
  await page.waitForSelector('[data-action="importerRemplacerOk"]');
  await page.click('[data-action="importerRemplacerOk"]');
  await page.waitForSelector('#login-code');
  await H.connexion(page, 'MED001');
  const conv = await page.evaluate(([id, nR, nP]) => { const p = window.RYZE.patient(id); return { pm: p.premedication, r: p.cures.find(c => c.n === nR).premedication, a: p.cures.find(c => c.n === nP).premedication }; }, [iv, ancien.nR, ancien.nP]);
  t('base ancienne : prémédication retenue « Paracétamol 1 g PO » → « Paracétamol », séance à venir convertie', conv.pm === 'Paracétamol' && conv.a === CHOIX[3], conv);
  t('base ancienne : séance réalisée inchangée (« Paracétamol 1 g + dexchlorphéniramine 5 mg IV » conservé)', conv.r === ANC[1], conv);
  await page.evaluate(([pid, n]) => window.RYZE.actions.cureModifier({ dataset: { pid, n: String(n) } }), [iv, ancien.nR]);
  await page.fill('#modal-root [name="lot"]', 'TEST-LOT-PM');
  await H.validerModal(page);
  const apresCorr = await page.evaluate(([id, nR]) => window.RYZE.patient(id).cures.find(c => c.n === nR), [iv, ancien.nR]);
  t('correction de la séance réalisée : ancien libellé de prémédication conservé', apresCorr.lot === 'TEST-LOT-PM' && apresCorr.premedication === ANC[1], apresCorr.premedication);
  await page.evaluate(id => { window.RYZE.patient(id).premedication = 'Paracétamol 1 g + dexchlorphéniramine 5 mg IV'; }, iv);
  await H.aller(page, 'patient', { id: iv });
  await page.click('.page-actions [data-action="cureEnregistrer"]');
  const pmHors = await listePm('#modal-root [name="premedication"]');
  t('valeur enregistrée hors des choix : ajoutée en option supplémentaire et sélectionnée', !!pmHors && JSON.stringify(pmHors.opts) === JSON.stringify([...CHOIX, ANC[1]]) && pmHors.val === ANC[1], pmHors);
  await page.click('#modal-root [data-action="closeModal"]');
});
