/* =====================================================================
   Ryze — wizard.js : assistant « Nouveau dossier » (5 étapes)
   et carnet de suivi biothérapique imprimable
   ===================================================================== */
'use strict';
(function (R) {
  const S = R.S, esc = R.esc;
  const opt = (arr, val, lab, sel) => arr.map(x => `<option value="${esc(val(x))}"${val(x) === sel ? ' selected' : ''}>${esc(lab(x))}</option>`).join('');
  const medecins = () => S.users.filter(u => u.medecin && u.actif);

  function nouveauW() {
    const u = R.user();
    return { step: 1, d: { nom: '', prenom: '', ddn: '', sexe: 'F', ipp: '', tel: '', poids: '', taille: '', pathologie: 'MC', paris: {}, dateDiag: '', medecinId: u && u.medecin ? u.id : (medecins()[0] || {}).id, traitementsAssocies: '', allergies: '', antecedentsBio: '', comorbidites: '', consanguinite: '', atcdFam: { oui: false, type: '', qui: '' } },
      bilan: R.BILAN_PRE.map(b => ({ id: b.id, statut: 'attente', date: '', commentaire: '' })), protocoleId: null, cfg: null, dateDebut: R.addDays(R.today(), 7), heure: '09:00', fauteuil: 1, horizon: 365, carnetMixte: true, induction: [], entretien: null, sansInduction: false, premed: '', surv: {}, survCustom: [], premiereOn: false, premiereSeance: '', retro: [] };
  }
  const monBrouillon = () => (S.brouillons || {})[S.user] || null;
  const W = () => { if (S.route && S.route.page === 'changement' && R.ui.wc) return R.ui.wc; if (!R.ui.w) { const b = monBrouillon(); R.ui.w = (b && b.d) ? Object.assign(nouveauW(), b, { d: Object.assign(nouveauW().d, b.d) }) : nouveauW(); R.completerBilan(R.ui.w.bilan); } return R.ui.w; };
  let brouillonTimer = null; R.brouillon = () => { if (!S.user || !R.ui.w || (S.route && S.route.page === 'changement')) return; S.brouillons = S.brouillons || {}; S.brouillons[S.user] = R.ui.w; clearTimeout(brouillonTimer); brouillonTimer = setTimeout(() => { brouillonTimer = null; R.save(); }, 3000); };
  /* saisie en attente (brouillon de l'assistant, compte rendu) enregistrée à la fermeture ou au rechargement de la page : les délais plus longs évitent de réécrire toute la base à chaque pause de frappe */
  window.addEventListener('pagehide', () => { if (brouillonTimer) { clearTimeout(brouillonTimer); brouillonTimer = null; R.save(); } if (R.ui.crTimer) { clearTimeout(R.ui.crTimer); R.ui.crTimer = null; R.touch(); } });
  /* induction réellement planifiée (vide si « pas d'induction ») et poids saisi (null si absent : jamais de poids implicite à l'affichage) */
  const inductionW = w => w.sansInduction ? [] : (w.induction || []);
  const poidsW = w => +w.d.poids > 0 ? +w.d.poids : null;
  const protoTemp = () => Object.assign({}, R.proto(W().protocoleId), { induction: inductionW(W()), entretien: W().entretien });
  const reprise = w => w.reprise === undefined ? w.dateDebut < R.today() : !!w.reprise;
  /* mode de dose d'une phase : 'mgkg' calculée, 'mg' dose totale, 'palier' selon le poids, 'po' texte ; par défaut celui du protocole */
  const dtDefaut = (pr, ph) => ph === 'entretien' ? ((pr.entretien || {}).doseType || pr.doseType) : pr.doseType;
  const dtEtape = (pr, e, ph) => (e && e.doseType) || dtDefaut(pr, ph);
  const modePhase = (w, pr, ph) => dtEtape(pr, ph === 'entretien' ? w.entretien : (w.induction || [])[0], ph);
  const nb = v => String(v).replace('.', ',');
  const dernierJour = ind => ind.length ? Math.max(...ind.map(e => +e.jour || 0)) : null;
  /* horizon de planification : compté depuis le J0, ou depuis aujourd'hui pour un dossier repris (sinon un J0 ancien ne produit aucune séance à venir) */
  const horizonW = w => reprise(w) ? Math.max(0, R.diffDays(w.dateDebut, R.today())) + (+w.horizon || 365) : (+w.horizon || 365);
  const calcCures = () => { const w = W(); if (!w.protocoleId) return []; const pt = protoTemp(), poids = poidsW(w); let cures = R.genererCures(pt, w.dateDebut, poids || 70, horizonW(w));
    if (!poids) cures.forEach((c, i) => { const dt = c.phase === 'Induction' ? dtEtape(pt, pt.induction[i], 'induction') : dtEtape(pt, pt.entretien, 'entretien'); if (dt === 'mgkg' || dt === 'palier') Object.assign(c, { dose: null, flacons: 0, doseTexte: 'poids à renseigner' }); });
    if (reprise(w)) { const t = R.today(); cures = cures.filter(c => c.datePrevue >= t); cures.forEach((c, i) => c.n = i + 1); }
    const prem = premiereEffective(w); if (prem && cures.length) { const delta = R.diffDays(cures[0].datePrevue, prem); if (delta) cures.forEach((c, i) => { c.datePrevue = i === 0 ? prem : jourOuvertSuivant(R.addDays(c.datePrevue, delta)); c.jour = R.diffDays(w.dateDebut, c.datePrevue); if (c.phase === 'Entretien') c.label = R.libelleJour(c.jour); }); }
    return R.reserverCures(cures, w.heure); };
  /* date de première séance fixée par le médecin (option de l'étape 2), ou null */
  const premiereW = w => w.premiereOn && w.premiereSeance && !isNaN(R.parse(w.premiereSeance)) ? w.premiereSeance : null;
  /* premier jour d'ouverture de l'hôpital de jour à partir d'une date (paramètres : jours ouverts) */
  const jourOuvertSuivant = d => { let x = d, n = 0; while (!R.jourOuvert(x) && n < 7) { x = R.addDays(x, 1); n++; } return x; };
  const premiereEffective = w => { const p = premiereW(w); return p ? jourOuvertSuivant(p) : null; };
  const jourFerme = d => !R.jourOuvert(d);
  /* conversion d'une dose quand le médecin change de mode (mg/kg ↔ mg ↔ paliers), au poids saisi ; vers mg/kg : la précision la plus courte qui redonne exactement les mêmes mg (donc les mêmes flacons) */
  const versMgkg = (mg, poids) => { for (const k of [10, 100, 1000]) { const v = Math.round(mg / poids * k) / k; if (Math.round(v * poids) === Math.round(mg)) return v; } return mg / poids; };
  function convertir(pr, ph, dose, de, vers, poids) {
    if (de === vers) return dose; if (vers === 'palier' || vers === 'po') return null;
    const mg = de === 'mgkg' ? (dose != null && poids ? Math.round(dose * poids) : null) : de === 'palier' ? (poids ? R.doseEtape(pr, { doseType: 'palier' }, poids, ph).dose : null) : dose;
    return vers === 'mg' ? mg : (mg != null && poids ? versMgkg(mg, poids) : null);
  }
  /* calcul affiché : « 5 mg/kg × 68 kg = 340 mg · 4 fl. » */
  function calculHTML(pt, e, ph, poids, apres) {
    const dt = dtEtape(pt, e, ph); if (dt === 'po') return esc(e.texte || (ph === 'entretien' ? pt.entretien.texte : '') || '');
    const alerte = t => `<span style="color:var(--warn-ink)">${t}</span>`; const ivSeul = dt === 'mgkg' && e.voie !== 'IV' ? `<br><span style="color:var(--crit-ink)">mg/kg réservé aux perfusions IV</span>` : '';
    if ((dt === 'mgkg' || dt === 'palier') && !poids) return alerte('poids à renseigner') + ivSeul; if (dt !== 'palier' && !(+e.dose > 0)) return alerte('dose à saisir') + ivSeul;
    const d = R.doseEtape(pt, e, poids, ph), fl = d.flacons ? ` · <b>${d.flacons} fl.</b>` : '';
    return (dt === 'mgkg' ? `${nb(e.dose)} mg/kg × ${nb(poids)} kg = <b>${d.dose} mg</b>${fl}` : dt === 'palier' ? `${nb(poids)} kg → ${esc(d.texte)}` : `${d.dose} mg${fl}`) + (apres || '') + ivSeul;
  }
  const libDose = dt => dt === 'mgkg' ? 'Dose (mg/kg)' : dt === 'palier' ? 'Dose (paliers)' : dt === 'po' ? 'Posologie' : 'Dose totale (mg)';
  /* mg/kg proposé seulement si la phase comporte une perfusion IV (ou s'il est déjà choisi, pour pouvoir en sortir) ; pas de choix s'il ne reste qu'un mode */
  const modes = (w, pr, ph) => { const d = dtDefaut(pr, ph), iv = (ph === 'entretien' ? [w.entretien] : w.induction || []).some(e => e && e.voie === 'IV') || modePhase(w, pr, ph) === 'mgkg';
    const l = d === 'po' ? [] : (iv ? [['mgkg', 'Calculée (mg/kg × poids)']] : []).concat([['mg', 'Dose totale (mg)']], d === 'palier' && pr.paliers ? [['palier', 'Selon le poids (paliers)']] : []); return l.length > 1 ? l : []; };
  const choixMode = (w, pr, ph) => { const m = modePhase(w, pr, ph), l = modes(w, pr, ph); return l.length ? `<div class="row" style="gap:6px"><span class="xs muted">Dose</span><div class="btn-group" style="flex-wrap:wrap;max-width:100%" role="radiogroup" aria-label="Mode de dose — ${ph}">${l.map(x => `<button type="button" class="btn sm${m === x[0] ? ' on' : ''}" role="radio" aria-checked="${m === x[0]}" data-action="wMode" data-phase="${ph}" data-v="${x[0]}">${x[1]}</button>`).join('')}</div></div>` : ''; };
  /* séance d'induction suivante : même écart que les deux dernières (14 j s'il n'y en a qu'une), même dose, voie et mode */
  function suite(w) {
    const ind = w.induction, der = ind[ind.length - 1];
    if (!der) { const e0 = (R.proto(w.protocoleId).induction || [])[0] || { dose: null, voie: 'IV' }; return Object.assign({}, e0, { label: R.libelleJour(0), jour: 0 }); }
    const ecart = ind.length > 1 ? der.jour - ind[ind.length - 2].jour : 14, jour = der.jour + (ecart > 0 ? ecart : 14);
    return Object.assign({ label: R.libelleJour(jour), jour, dose: der.dose, voie: der.voie }, der.doseType ? { doseType: der.doseType } : {}, der.texte ? { texte: der.texte } : {});
  }
  /* début de l'entretien recalé sur « dernière induction + intervalle » s'il n'est plus après l'induction ou s'il suivait déjà ce calcul */
  function recaler(w, avant) {
    if (w.sansInduction || !w.entretien) return; const der = dernierJour(w.induction); if (der == null) return;
    const inter = +w.entretien.intervalleJours || 0, deb = +w.entretien.debutJour;
    if (!(deb > der) || (avant != null && deb === avant + inter)) w.entretien.debutJour = der + inter;
  }
  const field = (label, k, type, extra, root) => { const w = W(); const v = root ? w[k] : w.d[k]; return `<div class="field${extra && extra.span ? ' span' + extra.span : ''}"><label>${label}</label><input type="${type || 'text'}" id="w-${k}" value="${esc(v ?? '')}" data-input="wBind" data-k="${k}" ${root ? 'data-root="1"' : ''} ${extra && extra.attrs ? extra.attrs : ''}>${extra && extra.hint ? `<span class="hint">${extra.hint}</span>` : ''}</div>`; };

  /* ---------- Étapes ---------- */
  function section(w, i, titre, resume, body, dernier) {
    const open = (w.sec ?? 0) === i;
    return `<div class="acc${open ? ' open' : ''}"><button type="button" class="acc-head" data-action="wSection" data-i="${i}"><span class="step-n" style="border-color:${open ? 'var(--accent)' : 'var(--line-strong)'};color:${open ? 'var(--accent-ink)' : 'var(--muted)'}">${i + 1}</span><h2>${titre}</h2><span class="sum">${open ? 'ouvert' : esc(resume)}</span>${R.icon(open ? 'chevD' : 'chevR', 'ico')}</button>${open ? `<div class="acc-body"><div class="mt16">${body}</div>${dernier ? '' : `<div class="row mt16" style="justify-content:flex-end"><button type="button" class="btn primary" data-action="wSection" data-i="${i + 1}">Section suivante ${R.icon('chevR')}</button></div>`}</div>` : ''}</div>`;
  }
  /* dossiers existants ressemblant à l'identité saisie : avertissement, lien vers le dossier, création possible si homonyme vérifié */
  function doublonHTML(w) {
    const L = R.doublonsPatient(w.d); if (!L.length) return ''; const bloque = L.some(x => x.ipp);
    return `<div class="callout crit mt16" id="w-doublon-box"><b>Un dossier existe déjà pour ce patient</b> — vérifiez avant de continuer.<div class="stack mt8" style="gap:6px">${L.map(x => { const p = x.p, pr = R.proto(p.protocoleId); return `<div class="row between subtle" style="gap:10px;flex-wrap:wrap"><div><b>${esc(p.nom)} ${esc(p.prenom)}</b> · ${p.sexe === 'F' ? 'F' : 'M'} · ${p.sexe === 'F' ? 'née' : 'né'} le ${R.fmtDate(p.ddn)} · IPP <span class="mono">${esc(p.ipp)}</span><div class="small muted">${esc((R.PATHOS[p.pathologie] || {}).label || '')} · ${esc(pr ? pr.dci : '')} · ${p.statut === 'termine' ? 'dossier clôturé' : 'en cours'} · créé le ${R.fmtDate(p.creeLe)} · ${esc(x.motifs.join(', '))}</div></div><button type="button" class="btn sm" data-go="patient" data-params='${R.params({ id: p.id })}'>Ouvrir le dossier</button></div>`; }).join('')}</div>${bloque ? '<p class="small mt8" style="margin-bottom:0">Ce numéro de dossier est déjà utilisé : corrigez-le ou ouvrez le dossier existant.</p>' : `<label class="check mt8${w.homonymeOk ? ' on' : ''}" style="padding:6px 10px"><input type="checkbox" data-change="wHomonyme"${w.homonymeOk ? ' checked' : ''}> <span>Homonyme vérifié : il s’agit d’une autre personne, créer un nouveau dossier</span></label>`}</div>`;
  }
  function step1(w) {
    const d = w.d; d.paris = d.paris || {}; if (d.montreal && !Object.keys(d.paris).length) { d.paris = R.parisDepuisTexte(d.montreal, d.pathologie, d.ddn, d.dateDiag, true); delete d.montreal; }
    { const autoA = R.parisAuto(d.ddn, d.dateDiag); if (d.pathologie !== 'RCH' && !d.paris.A && autoA) d.paris.A = autoA; } /* proposition d'âge au diagnostic mémorisée dans le brouillon */
    const app = w.bilan.filter(b => b.statut !== 'na'), fait = app.filter(b => b.statut.startsWith('fait')).length;
    const idBody = `<div class="form-grid">${field('Nom', 'nom', 'text', { attrs: 'style="text-transform:uppercase"' })}${field('Prénom', 'prenom', 'text')}${field('N° de dossier (IPP)', 'ipp', 'text', { attrs: 'placeholder="laisser vide : numéro automatique"', hint: 'identifiant du patient dans le système de l’hôpital ; sinon numéro généré par HDJ (HDJ-' + R.today().slice(0, 4) + '-0001, -0002…)' })}
      ${field('Date de naissance', 'ddn', 'date')}${field('Âge (si date de naissance inconnue)', 'age', 'number', { attrs: 'min="0" max="120" placeholder="ans"', hint: 'une date de naissance approximative est enregistrée (âge estimé)' })}<div class="field"><label>Sexe</label><select data-change="wBindR" data-k="sexe"><option value="F"${d.sexe === 'F' ? ' selected' : ''}>Femme</option><option value="M"${d.sexe === 'M' ? ' selected' : ''}>Homme</option></select></div>${field('Téléphone', 'tel', 'tel')}
      ${field('Poids (kg)', 'poids', 'number', { attrs: 'step="0.1"' })}${field('Taille (cm)', 'taille', 'number', { attrs: 'step="0.1"' })}<div class="field"><label>Médecin référent</label><select data-change="wBind" data-k="medecinId">${opt(medecins(), u => u.id, u => R.userName(u.id), d.medecinId)}</select></div></div><div id="w-doublon">${doublonHTML(w)}</div>`;
    const malBody = `<div class="form-grid"><div class="field"><label>Pathologie</label><select data-change="wBindR" data-k="pathologie">${opt(Object.keys(R.PATHOS), k => k, k => R.PATHOS[k].label, d.pathologie)}</select></div>${field('Date du diagnostic', 'dateDiag', 'date')}<div class="field span3"><label class="check"><input type="checkbox" data-change="wAtcd" data-k="oui"${d.atcdFam && d.atcdFam.oui ? ' checked' : ''}><span><b>Antécédent familial de MICI</b><span>maladie inflammatoire de l’intestin chez un parent proche</span></span></label></div>${d.atcdFam && d.atcdFam.oui ? `<div class="field"><label>Type</label><select data-change="wAtcd" data-k="type"><option value="">— Choisir —</option>${R.ATCD_TYPES.map(t => `<option${d.atcdFam.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="field span2"><label>Chez qui, précisions</label><input type="text" data-input="wAtcd" data-k="qui" value="${esc(d.atcdFam.qui || '')}" placeholder="ex. père (Crohn, diagnostiqué à 25 ans), cousine germaine"></div>` : ''}<div class="field"><label>Consanguinité des parents</label><select data-change="wBind" data-k="consanguinite">${opt(Object.keys(R.CONSANG), k => k, k => R.CONSANG[k], d.consanguinite || '')}</select><span class="hint">à préciser pour les formes à début précoce (MICI monogéniques, immunodéficience)</span></div></div><div class="caps mt16 mb8">Classification de Paris <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">— ${esc(R.parisCode(d.paris, d.pathologie) || 'non renseignée')}</span></div>${R.formParis(d.paris, d.pathologie, 'w', R.parisAuto(d.ddn, d.dateDiag))}`;
    const atcdBody = `<div class="form-grid">${field('Traitements associés', 'traitementsAssocies', 'text', { attrs: 'placeholder="ex. azathioprine 150 mg/j, mésalazine 4 g/j"' })}${field('Allergies', 'allergies', 'text', { attrs: 'placeholder="ex. pénicilline (urticaire)"' })}${field('Biothérapies antérieures', 'antecedentsBio', 'text', { attrs: 'placeholder="ex. infliximab 2019–2024, perte de réponse (ADA+)"' })}${field('Comorbidités / facteurs de risque', 'comorbidites', 'text', { span: 3, attrs: 'placeholder="ex. tabagisme actif, antécédent de zona, insuffisance cardiaque"' })}</div>`;
    return section(w, 0, 'Identité', d.nom || d.prenom ? `${(d.nom || '—').toUpperCase()} ${d.prenom || '—'} · ${d.ipp || 'n° automatique'} · ${d.poids ? R.nbFr(d.poids) : '—'} kg` : 'à compléter', idBody)
      + section(w, 1, 'Maladie', `${R.PATHOS[d.pathologie]?.label}${R.parisCode(d.paris, d.pathologie) ? ' · ' + R.parisCode(d.paris, d.pathologie) : ''}${R.sevTxt(d.paris) ? ' · ' + R.sevTxt(d.paris) : ''}`, malBody)
      + section(w, 2, 'Antécédents et traitements', [d.traitementsAssocies, d.allergies, d.antecedentsBio].filter(Boolean).join(' · ') || 'rien renseigné', atcdBody)
      + section(w, 3, 'Bilan pré-biothérapie (optionnel)', `${fait}/${app.length} faits`, step2(w), true);
  }
  function step2(w) {
    const app = w.bilan.filter(b => b.statut !== 'na'), fait = app.filter(R.bilanFait).length;
    return `<div class="row between mb8"><span class="small muted">Check-list GETAID 2021 / ECCO 2025 — modifiable ensuite dans le dossier</span><div class="row"><div class="meter" style="width:140px"><i class="${fait === app.length ? 'good' : 'warn'}" style="width:${app.length ? (fait / app.length * 100).toFixed(0) : 0}%"></i></div><span class="num small">${fait}/${app.length}</span><button type="button" class="btn sm" data-action="wBilanTout">Tout marquer « fait — normal »</button></div></div>
      ${R.bilanPreHTML(w.bilan, { edit: true, change: 'wBilan', input: 'wBilan', ajouter: 'wBilanAjouter', supprimer: 'wBilanSupprimer', corriger: true, dateDefaut: R.today() })}
      <p class="small muted mt8">Le dépistage de la tuberculose (IGRA + radiographie) et de l’hépatite B conditionne la première séance : une infection tuberculeuse latente se traite ≥ 3 semaines avant le début. Les vaccins vivants sont contre-indiqués sous traitement : à administrer ≥ 3–4 semaines avant.</p>`;
  }
  function step3(w) {
    const pr = w.protocoleId ? R.proto(w.protocoleId) : null; const cures = calcCures(); const art = pr ? R.article(pr.articleId) : null; const poids = poidsW(w);
    const blocs = () => {
      const pt = protoTemp(), ind = w.induction, sans = !!w.sansInduction, e = w.entretien, mI = modePhase(w, pr, 'induction'), mE = modePhase(w, pr, 'entretien'), der = dernierJour(inductionW(w));
      const lignes = ind.map((x, i) => { const dt = dtEtape(pr, x, 'induction'); return `<tr><td><input class="inline-input w70" value="${esc(x.label)}" data-change="wStep" data-i="${i}" data-k="label" aria-label="Étape"></td><td><input type="number" step="any" min="0" class="inline-input w70" value="${R.semaines(x.jour)}" data-change="wStep" data-i="${i}" data-k="sem" aria-label="Semaine"></td><td><input type="number" min="0" class="inline-input w70" value="${x.jour ?? ''}" data-change="wStep" data-i="${i}" data-k="jour" aria-label="Jour"></td><td>${dt === 'palier' || dt === 'po' ? `<span class="small">${esc(dt === 'po' ? x.texte || '' : 'selon le poids')}</span>` : `<input type="number" step="any" min="0" class="inline-input w70" value="${x.dose ?? ''}" data-change="wStep" data-i="${i}" data-k="dose" aria-label="${libDose(dt)}">`}</td><td><select class="inline-input" data-change="wStep" data-i="${i}" data-k="voie" aria-label="Voie">${['IV', 'SC', 'PO'].map(v => `<option${x.voie === v ? ' selected' : ''}>${v}</option>`).join('')}</select></td><td class="small nowrap w-calc">${calculHTML(pt, x, 'induction', poids)}</td><td class="actions"><button type="button" class="btn sm ghost" data-action="wDelStep" data-i="${i}"${ind.length <= 1 ? ' disabled title="Au moins une séance : cochez « Pas d’induction » pour supprimer l’induction"' : ' title="Supprimer cette séance"'}>${R.icon('x')}</button></td></tr>`; }).join('');
      const indHTML = `<div class="phase-block ind"><div class="row between mb8"><div class="caps"><span class="badge info" style="padding:1px 8px">Induction</span> Phase d’induction <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">— même couleur que dans la planification</span></div>${sans ? '' : choixMode(w, pr, 'induction')}</div>
        <label class="check${sans ? ' on' : ''}"><input type="checkbox" data-change="wSansInd"${sans ? ' checked' : ''}><span><b>Pas d’induction — commencer directement en entretien</b><span>relais ou patient déjà en entretien : la première séance est une séance d’entretien, à J0</span></span></label>
        ${sans ? `<p class="small muted mt8" style="margin-bottom:0">Aucune séance d’induction ne sera planifiée ; l’entretien commence à J0.${ind.length ? (ind.length > 1 ? ` Les ${ind.length} séances saisies sont conservées et reviennent si vous décochez.` : ' La séance saisie est conservée et revient si vous décochez.') : ''}</p>` : `<div class="row mt8 mb8"><label class="small" for="w-nbind">Nombre de séances d’induction</label><input type="number" id="w-nbind" min="1" max="12" step="1" class="inline-input w70" value="${ind.length}" data-change="wNbInd"><span class="xs muted">une séance ajoutée reprend le dernier écart, la dose et la voie de la précédente</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Étape</th><th>Semaine</th><th>Jour</th><th>${libDose(mI)}</th><th>Voie</th><th>Calcul</th><th></th></tr></thead><tbody>${lignes}</tbody></table></div><button type="button" class="btn sm mt8" data-action="wAddStep"${ind.length >= 12 ? ' disabled' : ''}>Ajouter une étape d’induction</button>`}</div>`;
      const auto = !sans && der != null && +e.debutJour === der + (+e.intervalleJours);
      const entHTML = `<div class="phase-block ent mt16"><div class="row between mb8"><div class="caps"><span class="badge good" style="padding:1px 8px">Entretien</span> Phase d’entretien</div>${choixMode(w, pr, 'entretien')}</div><div class="form-grid"><div class="field"><label>Début de l’entretien (après J0)</label><div class="js"><input type="number" step="any" min="0" class="inline-input w70" value="${R.semaines(e.debutJour)}" data-change="wEnt" data-k="debutJour" data-unit="sem" aria-label="Début (semaines)"><span>sem.</span><span class="eq">=</span><input type="number" min="0" class="inline-input w70" value="${e.debutJour ?? ''}" data-change="wEnt" data-k="debutJour" aria-label="Début (jours)"><span>j</span></div><span class="hint">${sans ? 'J0 : pas d’induction' : auto ? 'calculé : dernière induction + intervalle, modifiable' : der != null ? `${R.libelleJour(+e.debutJour || 0)} · dernière induction à J${der}` : ''}</span></div><div class="field"><label>Intervalle</label><div class="js"><input type="number" step="any" min="1" class="inline-input w70" value="${R.semaines(e.intervalleJours)}" data-change="wEnt" data-k="intervalleJours" data-unit="sem" aria-label="Intervalle (semaines)"><span>sem.</span><span class="eq">=</span><input type="number" min="7" class="inline-input w70" value="${e.intervalleJours ?? ''}" data-change="wEnt" data-k="intervalleJours" aria-label="Intervalle (jours)"><span>j</span></div><span class="hint">une séance ${e.intervalleJours ? 'toutes les ' + R.libelleSem(e.intervalleJours) : '—'} · saisie en semaines ou en jours</span></div><div class="field"><label>${libDose(mE)}</label>${mE === 'palier' || mE === 'po' ? `<div class="small" style="padding:8px 0">${esc(mE === 'po' ? e.texte || '' : 'selon le poids')}</div>` : `<input type="number" step="any" min="0" value="${e.dose ?? ''}" data-change="wEnt" data-k="dose">`}${mE === 'po' ? '' : `<span class="hint w-calc-ent">${calculHTML(pt, e, 'entretien', poids, ' par séance')}</span>`}</div><div class="field"><label>Voie</label><select data-change="wEnt" data-k="voie">${['IV', 'SC', 'PO'].map(v => `<option${e.voie === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div></div></div>`;
      return indHTML + entHTML;
    };
    const carte = p => `<button type="button" class="proto" style="text-align:left;cursor:pointer;${w.protocoleId === p.id ? 'border-color:var(--accent);background:var(--accent-tint)' : ''}" data-action="wProto" data-id="${esc(p.id)}"><div class="row between"><h3>${esc(p.dci)}</h3>${w.protocoleId === p.id ? R.icon('check', 'ico') : ''}</div><div class="spec">${esc(p.classe)} · ${esc(p.voie)} · ${esc((p.indications || []).join(' / '))}</div><div class="small">${esc((p.induction || []).map(e => e.label).join(' · '))} puis ${esc(p.entretien?.label || '')}</div></button>`;
    const actuelId = w.chg && R.patient(w.pid) ? R.patient(w.pid).protocoleId : null; const dispo = S.protocoles.filter(p => !p.archive || p.id === w.protocoleId || p.id === actuelId); /* un protocole retiré reste proposé au patient qui l'a déjà */ const indiques = dispo.filter(p => p.indications.includes(w.d.pathologie)), autres = dispo.filter(p => !p.indications.includes(w.d.pathologie));
    return `<section class="card mb16"><div class="card-head"><div><h2>Choix du protocole</h2><div class="sub">protocoles indiqués pour ${esc(R.PATHOS[w.d.pathologie]?.label)} — les autres restent accessibles</div></div></div><div class="card-body"><div class="proto-grid">${indiques.map(carte).join('')}</div>${autres.length ? `<details class="mt16"><summary class="small muted" style="cursor:pointer">Autres protocoles (${autres.length})</summary><div class="proto-grid mt8">${autres.map(carte).join('')}</div></details>` : ''}</div></section>
    ${pr ? `<div class="grid c21"><section class="card"><div class="card-head"><div><h2>Cycles de traitement — ${esc(pr.dci)}</h2><div class="sub">doses recalculées sur ${w.d.poids ? R.nbFr(w.d.poids) : '—'} kg · arrondi au flacon de ${art ? art.unite + ' ' + art.uniteLib : '—'}</div></div></div><div class="card-body">
        <div class="form-grid mb16"><div class="field"><label>Spécialité (marque)</label><select data-change="wBindR" data-k="specialite" data-root="1">${R.specialiteOptions(pr, w.specialite)}</select><span class="hint">parmi les spécialités du protocole ; imprimée sur le carnet et le compte rendu</span></div><div class="field"><label>Posologie</label><select data-change="wVariante">${R.varianteOptions(pr, w.variante)}</select><span class="hint">applique seulement les doses et l’intervalle de la variante ; séances et jours inchangés</span></div><div class="field"><label>Date de la 1re cure (J0)</label><input type="date" value="${w.dateDebut}" data-change="wBindR" data-k="dateDebut" data-root="1"></div><div class="field"><label>Poids (kg)</label><input type="number" step="0.1" value="${esc(w.d.poids)}" data-change="wBindR" data-k="poids">${poids ? '' : '<span class="hint" style="color:var(--crit-ink)">requis pour calculer les doses en mg/kg et par paliers</span>'}</div><div class="field"><label>Heure souhaitée</label><input type="time" value="${esc(w.heure || '')}" data-change="wBindR" data-k="heure" data-root="1"><span class="hint">le fauteuil est attribué automatiquement</span></div><div class="field"><label>Horizon de planification</label>${(() => { const mois = Math.round((+w.horizon || 365) / 30.4); const presets = [6, 12, 18, 24, 36]; const autre = w.horizonAutre || !presets.includes(mois); return `<div class="row" style="gap:6px;align-items:center"><select data-change="wHorizonChoix" style="width:auto" aria-label="Horizon de planification">${presets.map(m => `<option value="${m}"${!autre && mois === m ? ' selected' : ''}>${m} mois</option>`).join('')}<option value="autre"${autre ? ' selected' : ''}>Autre durée…</option></select>${autre ? `<input type="number" min="1" max="60" step="1" value="${mois}" data-change="wHorizon" style="width:80px" aria-label="Horizon de planification (mois)" autofocus><span class="muted">mois</span>` : ''}</div><span class="hint">${autre ? 'durée libre, de 1 à 60 mois' : 'ou « Autre durée… » pour saisir un nombre de mois'} ; prolongeable ensuite depuis le dossier</span>`; })()}</div></div>
        <div class="mb16"><label class="check${w.premiereOn ? ' on' : ''}"><input type="checkbox" data-change="wPremiereOn"${w.premiereOn ? ' checked' : ''}><span><b>Fixer la date de la première séance planifiée</b><span>par défaut la première séance tombe au J0 (ou sur la grille du protocole pour un dossier repris) ; cochez pour choisir vous-même la date, les séances suivantes suivent les intervalles du protocole</span></span></label>${w.premiereOn ? `<div class="form-grid mt8" style="padding-left:34px"><div class="field"><label>Première séance le</label><input type="date" value="${esc(w.premiereSeance || '')}" data-change="wPremiere"><span class="hint">${premiereW(w) ? (jourFerme(premiereW(w)) ? `<span style="color:var(--warn-ink)">${R.fmtDate(premiereW(w), { weekday: 'long' })} : hôpital de jour fermé selon les paramètres → séance placée le ${R.fmtDate(premiereEffective(w), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>` : 'jour d’ouverture : date prise telle quelle') : 'choisissez la date de la première séance à planifier'}</span></div><div class="field span2"><label>Effet sur le calendrier</label><div class="small" style="padding-top:8px">${premiereW(w) ? (reprise(w) ? `Dossier repris : la prochaine séance est fixée au <b>${R.fmtDate(premiereEffective(w))}</b> au lieu de la date calculée depuis le J0 ; les suivantes suivent les intervalles à partir de cette date.` : `Nouveau traitement : la première séance est le J0, mis au <b>${R.fmtDate(premiereEffective(w))}</b> ; tout le calendrier (séances et contrôles) part de cette date.`) : '—'}</div></div></div>` : ''}</div>
        ${blocs()}${w.dateDebut < R.today() ? `<div class="caps mt16 mb8">Dossier repris en cours de traitement</div><label class="check${reprise(w) ? ' on' : ''}"><input type="checkbox" data-change="wReprise"${reprise(w) ? ' checked' : ''}><span><b>Ne créer que les séances et contrôles à venir</b><span>le J0 est dans le passé : les séances déjà faites ailleurs ne sont pas inventées dans HDJ ; décochez pour créer tout le calendrier depuis J0</span></span></label>` : ''}${w.chg ? '' : `<div class="caps mt16 mb8">Carnet de suivi</div><label class="check${w.carnetMixte ? ' on' : ''}"><input type="checkbox" data-change="wMixte"${w.carnetMixte ? ' checked' : ''}><span><b>Planification unifiée</b><span>séances et contrôles dans un seul calendrier, dans le dossier comme dans le carnet imprimé. Décoché : deux tableaux séparés.</span></span></label>`}
        <div class="caps mt16 mb8">Prémédication</div><div class="field"><select data-change="wBindR" data-k="premed" data-root="1" aria-label="Prémédication"><option${w.premed === 'Aucune' ? ' selected' : ''}>Aucune</option><option${w.premed === 'Paracétamol 1 g PO' ? ' selected' : ''}>Paracétamol 1 g PO</option><option${w.premed === 'Paracétamol 1 g + dexchlorphéniramine 5 mg IV' ? ' selected' : ''}>Paracétamol 1 g + dexchlorphéniramine 5 mg IV</option><option${w.premed === 'Paracétamol 1 g + dexchlorphéniramine 5 mg + hydrocortisone 100 mg IV' ? ' selected' : ''}>Paracétamol 1 g + dexchlorphéniramine 5 mg + hydrocortisone 100 mg IV</option></select><span class="hint">Protocole : ${esc(pr.premedication)}</span></div>
        ${w.chg ? '' : `<details class="mt16"${(w.retro || []).length ? ' open' : ''}><summary class="caps" style="cursor:pointer">Traitements antérieurs par biothérapie <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">— saisie rétrospective, facultative</span></summary><div class="small muted mt8">Patient déjà traité ailleurs ou avant HDJ : cycles passés avec leurs séances. Ils figurent dans le carnet, les impressions et le compte rendu, sans compter dans l’activité du service ni réserver de fauteuil.</div>${(w.retro || []).map((c, i) => `<div class="subtle row between mt8" style="gap:8px;flex-wrap:wrap"><div><b>${esc((R.proto(c.protocoleId) || {}).dci || c.protocoleId)}</b>${c.specialite ? ' (' + esc(c.specialite) + ')' : ''} · du ${R.fmtDate(c.dateDebut)}${c.dateFin ? ' au ' + R.fmtDate(c.dateFin) : ''} · ${c.mode === 'resume' ? (+c.nbSeances > 0 ? R.pluriel(c.nbSeances, 'séance') : 'nombre de séances non précisé') + ', résumé' : R.pluriel((c.seances || []).length, 'séance détaillée', 'séances détaillées')}${c.cause ? '<div class="small muted">Arrêt : ' + esc([c.cause, c.motif].filter(Boolean).join(' : ')) + '</div>' : ''}</div><div class="row"><button type="button" class="btn sm" data-action="retroModifierW" data-i="${i}">Modifier</button><button type="button" class="btn sm ghost" data-action="retroSupprimerW" data-i="${i}">${R.icon('x')}</button></div></div>`).join('')}<button type="button" class="btn sm mt8" data-action="retroOuvrir" data-ctx="w">${R.icon('plus')}Ajouter un cycle antérieur</button></details>`}
      </div></section>
      <section class="card"><div class="card-head"><div><h2>Calendrier prévisionnel</h2><div class="sub">${cures.length} cures · dernière le ${R.fmtDate(cures[cures.length - 1]?.datePrevue)}${poids ? '' : ' · <span style="color:var(--warn-ink)">poids à renseigner : doses non calculées</span>'}</div></div></div><div class="card-body flush tbl-wrap"><table class="tbl"><thead><tr><th>N°</th><th>Phase</th><th>Date · créneau</th><th>Dose</th><th class="right">Fl.</th></tr></thead><tbody>${cures.map(c => `<tr><td class="mono">${c.n}</td><td>${c.phase === 'Induction' ? R.badge('info', c.label) : `<span class="tag">${R.esc(c.label)}</span>`} <span class="xs muted">${c.voie}</span></td><td class="nowrap">${R.fmtDate(c.datePrevue, { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })}${c.voie === 'IV' ? `<div class="xs muted">${c.heure} · F${c.fauteuil || '?'}${c.decalee ? ' · <b>décalée</b>' : ''}${c.sansCreneau ? ' · <b style="color:var(--crit-ink)">sans créneau</b>' : ''}</div>` : ''}</td><td class="small dose">${esc(c.doseTexte)}</td><td class="right num">${c.flacons || '—'}</td></tr>`).join('')}</tbody></table></div><div class="card-foot">Chaque séance IV réserve un fauteuil libre (${R.hdj().fauteuils} fauteuils, ${R.hdj().maxParJour} séances/jour max). Une séance « décalée » a glissé au premier jour disponible.</div></section></div>` : '<div class="callout info">Sélectionnez un protocole pour construire les cycles.</div>'}`;
  }
  function apercuHTML(w) {
    const t = R.today(), apercu = R.genererSurveillanceCfg(w.cfg, w.dateDebut, horizonW(w), 1).filter(s => s.mode === 'echeance' && (!reprise(w) || s.echeance >= t)); /* même fenêtre que construirePatient */
    return `<section class="card" id="w-apercu"><div class="card-head"><div><h2>Aperçu</h2><div class="sub">${apercu.length} contrôles sur ${Math.round((+w.horizon || 365) / 30.4)} mois${reprise(w) ? ' à venir' : ''}</div></div></div><div class="card-body flush tbl-wrap" style="max-height:420px;overflow:auto"><table class="tbl"><tbody>${apercu.slice(0, 40).map(s => `<tr><td class="nowrap">${R.fmtDate(s.echeance)}</td><td class="small">${esc(s.label)}${s.sous ? `<div class="xs muted">${s.sous.map(x => (R.itemBilan('biostd').sous.find(o => o.id === x) || { label: x }).label).join(', ')}</div>` : ''}</td></tr>`).join('')}${apercu.length > 40 ? `<tr><td colspan="2" class="muted small">… et ${apercu.length - 40} autres</td></tr>` : ''}</tbody></table></div></section>`;
  }
  function step4(w) {
    if (!w.cfg) w.cfg = R.cfgDefaut(R.proto(w.protocoleId));
    R.ui.cfgCtx = { get: () => W().cfg, after: (light) => { R.brouillon(); if (!light) { R.render(); return; } const a = document.getElementById('w-apercu'); if (a) a.outerHTML = apercuHTML(W()); } };
    return `<div class="grid c13"><section><div class="card-head" style="padding:0 0 10px"><div><h2>Plan de surveillance</h2><div class="sub">proposé par le protocole — ajustez les périodes, les analyses et les dosages libres</div></div></div>${R.formPlanSurveillance(w.cfg)}</section>
    <div class="stack">${apercuHTML(w)}
    <section class="card"><div class="card-head"><h2>Contrôles personnalisés</h2></div><div class="card-body stack">${w.survCustom.map((c, i) => `<div class="row between subtle"><div><b>${esc(c.label)}</b><div class="small muted">${R.fmtDateLong(c.date)}</div></div><button type="button" class="btn sm ghost" data-action="wSurvCustomDel" data-i="${i}">${R.icon('x')}</button></div>`).join('') || '<span class="small muted">Aucun</span>'}
      <div class="form-grid"><div class="field span2"><label>Libellé</label><input type="text" id="w-custom-label" placeholder="ex. IRM pelvienne (fistule), consultation stomathérapie"></div><div class="field"><label>Échéance</label><input type="date" id="w-custom-date" value="${R.addDays(w.dateDebut, 90)}"></div></div><button type="button" class="btn sm" data-action="wSurvCustomAdd">Ajouter</button></div></section></div></div>`;
  }
  function step5(w) {
    const pr = R.proto(w.protocoleId), d = w.d; const app = w.bilan.filter(b => b.statut !== 'na'), attente = app.filter(R.bilanEnCours);
    const apercu = construirePatient(), cures = apercu.cures; (w.retro || []).forEach(c => R.ajouterCycleRetro(apercu, c)); R.alignerTdm(apercu); /* même séquence que creer() */
    return `<div class="callout mb16"><b>${esc(d.nom.toUpperCase())} ${esc(d.prenom)}</b> · ${esc(pr.dci)} · ${cures.length} séances planifiées du ${R.fmtDate(cures[0]?.datePrevue)} au ${R.fmtDate(cures[cures.length - 1]?.datePrevue)} · ${apercu.surveillance.filter(s => s.mode === 'echeance').length} contrôles planifiés${attente.length ? ` · <span style="color:var(--warn-ink)">${R.pluriel(attente.length, 'examen')} du bilan en attente</span>` : ''}. Vérifiez le carnet ci-dessous puis enregistrez.</div>
    ${R.carnetHTML(apercu)}`;
  }

  /* posologie affichée dans l'historique : variante choisie, « personnalisée » si le schéma diffère */
  /* posologie (variante) choisie, ou null si elle n'existe plus dans le protocole */
  const varianteW = (w, pr) => (w.variante != null && ((pr && pr.variantes) || [])[w.variante]) || null;
  const posologieW = (w, pr) => { const ind = inductionW(w), sans = !ind.length, e = w.entretien; const ref = R.appliquerVariante(pr, varianteW(w, pr)); if (sans && ref.entretien) { ref.induction = []; ref.entretien.debutJour = 0; } const sig = (li, x) => JSON.stringify([li.map(y => [+y.jour, y.dose ?? null, y.voie, dtEtape(pr, y, 'induction')]), x ? [+x.debutJour, +x.intervalleJours, x.dose ?? null, x.voie, dtEtape(pr, x, 'entretien')] : null]); return ((varianteW(w, pr) || {}).nom || 'Posologie standard') + (sig(ind, e) !== sig(ref.induction, ref.entretien) ? ' — personnalisée' : ''); };
  const nouveauWc = p => ({ pid: p.id, chg: true, step: 2, d: { nom: p.nom, prenom: p.prenom, sexe: p.sexe, poids: p.poids || '', pathologie: p.pathologie }, bilan: [], protocoleId: null, cfg: null, dateDebut: R.addDays(R.today(), 7), heure: (R.prochaineCure(p) || {}).heure || R.hdj().ouverture, horizon: 365, carnetMixte: !!p.carnetMixte, induction: [], entretien: null, sansInduction: false, premed: p.premedication || 'Aucune', surv: {}, survCustom: [], premiereOn: false, premiereSeance: '', specialite: '', variante: null, cause: '', motif: '' });
  /* ---------- Éditeur d'un traitement antérieur (cycle saisi rétrospectivement) : même fenêtre depuis l'assistant (ctx « w ») et depuis le dossier (ctx « p ») ---------- */
  const retroVide = (poids) => ({ protocoleId: (S.protocoles.find(x => !x.archive) || S.protocoles[0] || {}).id, specialite: '', variante: '', dateDebut: '', dateFin: '', cause: '', motif: '', remarques: '', mode: 'detail', nbSeances: '', ecart: '', decaler: true, poids: poids || '', seances: [] });
  const retroVarianteObj = c => { const pr = R.proto(c.protocoleId); return pr && pr.variantes && c.variante !== '' && c.variante != null && pr.variantes[+c.variante] ? pr.variantes[+c.variante] : null; };
  function retroFormHTML(c) {
    const pr = R.proto(c.protocoleId) || {}; const protos = S.protocoles.slice().sort((a, b) => a.dci.localeCompare(b.dci));
    const ligne = (x, i) => `<tr><td class="mono">${i + 1}</td><td><input type="date" class="inline-input" value="${esc(x.date || '')}" data-change="retroLigne" data-i="${i}" data-k="date" aria-label="Date"></td><td><input type="text" class="inline-input w70" value="${esc(x.label || '')}" data-change="retroLigne" data-i="${i}" data-k="label" placeholder="S0, S2…" aria-label="Étape"></td><td><input type="text" class="inline-input" style="width:110px" value="${esc(x.doseTexte || '')}" data-change="retroLigne" data-i="${i}" data-k="doseTexte" placeholder="ex. 5 mg/kg → 200 mg" aria-label="Dose"></td><td><input type="number" step="0.1" class="inline-input w70" value="${esc(x.poids ?? '')}" data-change="retroLigne" data-i="${i}" data-k="poids" aria-label="Poids"></td><td class="center"><input type="checkbox" data-change="retroLigne" data-i="${i}" data-k="statut"${x.statut === 'manquee' ? '' : ' checked'} aria-label="Faite"></td><td><input type="text" class="inline-input" style="width:100%" value="${esc(x.remarque || '')}" data-change="retroLigne" data-i="${i}" data-k="remarque" placeholder="tolérance, lot, lieu…" aria-label="Remarque"></td><td><button type="button" class="btn sm ghost" data-action="retroSupprimerLigne" data-i="${i}" title="Retirer cette ligne">${R.icon('x')}</button></td></tr>`;
    return `<div class="form-grid">
      <div class="field"><label>Biothérapie (protocole)</label><select data-change="retroChamp" data-k="protocoleId">${protos.map(x => `<option value="${x.id}"${x.id === c.protocoleId ? ' selected' : ''}>${esc(x.dci)} · ${esc(x.voie)}${x.archive ? ' (retiré)' : ''}</option>`).join('')}</select><span class="hint">un protocole « retiré » reste utilisable pour l’historique</span></div>
      <div class="field"><label>Spécialité (marque)</label><select data-change="retroChamp" data-k="specialite">${R.specialiteOptions(pr, c.specialite)}</select></div>
      <div class="field"><label>Posologie</label><select data-change="retroChamp" data-k="variante"><option value="">Posologie standard</option>${(pr.variantes || []).map((v, i) => `<option value="${i}"${String(c.variante) === String(i) ? ' selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></div>
      <div class="field"><label>Début</label><input type="date" value="${esc(c.dateDebut || '')}" data-change="retroChamp" data-k="dateDebut"><span class="hint">date approximative possible (1er du mois)</span></div>
      <div class="field"><label>Fin (arrêt ou changement)</label><input type="date" value="${esc(c.dateFin || '')}" data-change="retroChamp" data-k="dateFin"></div>
      <div class="field"><label>Poids de l’époque (kg)</label><input type="number" step="0.1" value="${esc(c.poids ?? '')}" data-change="retroChamp" data-k="poids"><span class="hint">sert au calcul des doses générées</span></div>
      <div class="field"><label>Cause de l’arrêt ou du changement</label><select data-change="retroChamp" data-k="cause"><option value="">— Choisir —</option>${R.CAUSES_CHG.map(x => `<option${c.cause === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div class="field span2"><label>Précision</label><input type="text" value="${esc(c.motif || '')}" data-change="retroChamp" data-k="motif" placeholder="ex. anticorps anti-infliximab positifs, calprotectine 900 µg/g"></div>
      <div class="field span3"><label>Remarques (comment, où, détails connus)</label><input type="text" value="${esc(c.remarques || '')}" data-change="retroChamp" data-k="remarques" placeholder="ex. traité au CHU de Rabat, perfusions bien tolérées, dossier papier incomplet"></div>
    </div>
    <div class="caps mt16 mb8">Séances de ce cycle</div>
    <div class="seg mb8" role="radiogroup" aria-label="Niveau de détail"><label><input type="radio" name="retro_mode" value="detail" data-change="retroChamp" data-k="mode"${c.mode !== 'resume' ? ' checked' : ''}> Détail séance par séance</label><label><input type="radio" name="retro_mode" value="resume" data-change="retroChamp" data-k="mode"${c.mode === 'resume' ? ' checked' : ''}> Résumé seulement</label></div>
    ${c.mode === 'resume' ? `<div class="form-grid"><div class="field"><label>Nombre de séances (si connu)</label><input type="number" min="0" value="${esc(c.nbSeances ?? '')}" data-change="retroChamp" data-k="nbSeances"></div></div>` : `
      <div class="row mb8" style="gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn sm" data-action="retroGenerer">Générer selon le protocole</button><span class="small muted">induction puis entretien, du début à la fin</span><span class="row" style="gap:6px"><span class="small">Écart uniforme :</span><input type="number" step="0.5" min="0.5" class="inline-input w70" value="${esc(c.ecart || '')}" data-change="retroChamp" data-k="ecart" placeholder="sem." aria-label="Écart en semaines"><span class="small">semaines</span><button type="button" class="btn sm" data-action="retroEcart">Appliquer</button></span><label class="check" style="padding:4px 8px"><input type="checkbox" data-change="retroChamp" data-k="decaler"${c.decaler ? ' checked' : ''}> en changeant une date, décaler les suivantes</label></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>N°</th><th>Date</th><th>Étape</th><th>Dose</th><th>Poids</th><th>Faite</th><th>Remarque</th><th></th></tr></thead><tbody>${(c.seances || []).map(ligne).join('') || '<tr><td colspan="8" class="muted small">Aucune séance : générez-les selon le protocole ou ajoutez des lignes.</td></tr>'}</tbody></table></div>
      <button type="button" class="btn sm mt8" data-action="retroAjouterLigne">${R.icon('plus')}Ajouter une séance</button>`}`;
  }
  function retroRender() {
    const st = R.ui.retro; if (!st) return; const c = st.c; const titre = st.cycle != null || st.idx != null ? 'Modifier un traitement antérieur' : 'Ajouter un traitement antérieur';
    const a = document.activeElement, sel = a && a.dataset && a.dataset.k && a.closest('#modal-root') ? `[data-k="${a.dataset.k}"]${a.dataset.i != null ? `[data-i="${a.dataset.i}"]` : ':not([data-i])'}${a.type === 'radio' ? `[value="${a.value}"]` : ''}` : null; /* garder la position du clavier après réaffichage */
    R.modal({ title: titre, form: 'retroEnregistrer', wide: true, body: `<div class="callout info mb16">Saisie rétrospective : ces séances figurent dans le carnet, les impressions et le compte rendu, mais ne comptent ni dans l’activité du service, ni dans les flacons, ni dans les fauteuils, et ne déclenchent aucune alerte.</div>${retroFormHTML(c)}`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="submit" class="btn primary">Enregistrer ce traitement</button>` });
    if (sel) { const z = document.querySelector('#modal-root ' + sel); if (z) z.focus(); }
  }
  Object.assign(R.actions, {
    retroOuvrir(el) { const ctx = el.dataset.ctx === 'w' ? 'w' : 'p'; const p = ctx === 'p' ? R.patient(el.dataset.pid) : null; if (ctx === 'p' && !p) return; R.ui.retro = { ctx, pid: p ? p.id : null, cycle: null, idx: null, c: retroVide(p ? p.poids : (W().d || {}).poids) }; retroRender(); },
    retroModifier(el) { const p = R.patient(el.dataset.pid); const h = p && (p.historiqueProtocoles || []).find(x => x.retro && x.cycle === +el.dataset.cycle); if (!h) return; const parts = String(h.motifFin || '').split(' : '); const cause = R.CAUSES_CHG.includes(parts[0]) ? parts[0] : ''; R.ui.retro = { ctx: 'p', pid: p.id, cycle: h.cycle, idx: null, c: Object.assign(retroVide(h.poids || p.poids), { protocoleId: h.protocoleId, specialite: h.specialite || '', variante: h.variante != null ? String(h.variante) : '', dateDebut: h.dateDebut || '', dateFin: h.dateFin || '', cause, motif: cause ? parts.slice(1).join(' : ') : (h.motifFin || ''), remarques: h.remarques || '', mode: h.mode || 'detail', nbSeances: h.nbSeances || '', seances: R.curesRetroDe(p, h.cycle).map(x => Object.assign({}, x, { poids: x.poids || '' })) }) }; retroRender(); },
    retroModifierW(el) { const w = W(); const c = (w.retro || [])[+el.dataset.i]; if (!c) return; R.ui.retro = { ctx: 'w', pid: null, cycle: null, idx: +el.dataset.i, c: JSON.parse(JSON.stringify(c)) }; retroRender(); },
    retroSupprimerW(el) { const w = W(); (w.retro || []).splice(+el.dataset.i, 1); R.brouillon(); R.render(); },
    retroChamp(el) { const st = R.ui.retro; if (!st) return; const k = el.dataset.k; st.c[k] = el.type === 'checkbox' ? el.checked : el.value; if (k === 'protocoleId') { st.c.specialite = ''; st.c.variante = ''; retroRender(); } else if (k === 'mode') retroRender(); },
    retroGenerer() { const st = R.ui.retro; if (!st) return; const c = st.c; if (!c.dateDebut || isNaN(R.parse(c.dateDebut))) { R.toast('Indiquez d’abord la date de début', 'crit'); return; } c.seances = R.genererSeancesRetro(c.protocoleId, retroVarianteObj(c), c.dateDebut, c.dateFin, c.poids); if (!c.seances.length) R.toast('Aucune séance dans cette période : vérifiez les dates', 'warn'); retroRender(); },
    retroEcart() { const st = R.ui.retro; if (!st) return; const c = st.c; const j = Math.round((+c.ecart || 0) * 7); if (!(j >= 1)) { R.toast('Indiquez l’écart en semaines', 'crit'); return; } if (!c.seances.length) { R.toast('Ajoutez ou générez d’abord des séances', 'crit'); return; } const d0 = c.seances[0].date || c.dateDebut; if (!d0) { R.toast('La première ligne doit avoir une date', 'crit'); return; } c.seances.forEach((x, i) => { x.date = R.addDays(d0, j * i); }); retroRender(); },
    retroAjouterLigne() { const st = R.ui.retro; if (!st) return; const c = st.c; const pr = R.proto(c.protocoleId) || {}; const n = c.seances.length, last = c.seances[n - 1]; const j = Math.round((+c.ecart || 0) * 7) || (n > 1 && last && c.seances[n - 2].date && last.date ? R.diffDays(c.seances[n - 2].date, last.date) : ((pr.entretien || {}).intervalleJours || 56)); c.seances.push({ id: R.uid('r'), label: '', phase: 'Entretien', date: last && last.date ? R.addDays(last.date, j) : (c.dateDebut || ''), voie: pr.voie || '', dose: null, doseTexte: last ? last.doseTexte : '', poids: '', remarque: '', statut: 'realisee' }); retroRender(); },
    retroSupprimerLigne(el) { const st = R.ui.retro; if (!st) return; st.c.seances.splice(+el.dataset.i, 1); retroRender(); },
    retroLigne(el) { const st = R.ui.retro; if (!st) return; const c = st.c, i = +el.dataset.i, k = el.dataset.k, x = c.seances[i]; if (!x) return; if (k === 'statut') { x.statut = el.checked ? 'realisee' : 'manquee'; return; } if (k === 'date') { const avant = x.date; x.date = el.value; if (c.decaler && avant && el.value && !isNaN(R.parse(avant)) && !isNaN(R.parse(el.value))) { const delta = R.diffDays(avant, el.value); if (delta) { c.seances.slice(i + 1).forEach(y => { if (y.date) y.date = R.addDays(y.date, delta); }); retroRender(); } } return; } x[k] = el.value; },
    retroEnregistrer() {
      const st = R.ui.retro; if (!st) return; const c = st.c;
      if (!c.protocoleId || !R.proto(c.protocoleId)) { R.toast('Choisissez la biothérapie', 'crit'); return; }
      if (!c.dateDebut || isNaN(R.parse(c.dateDebut))) { R.toast('Indiquez la date de début (même approximative)', 'crit'); return; }
      if (c.dateFin && (isNaN(R.parse(c.dateFin)) || c.dateFin < c.dateDebut)) { R.toast('La date de fin doit suivre la date de début', 'crit'); return; }
      if (c.dateDebut > R.today()) { R.toast('La date de début d’un traitement antérieur ne peut pas être dans le futur', 'crit'); return; }
      if (c.mode !== 'resume' && c.seances.some(x => x.date && isNaN(R.parse(x.date)))) { R.toast('Une date de séance est invalide', 'crit'); return; }
      if (st.ctx === 'w') { const w = W(); w.retro = w.retro || []; if (st.idx != null) w.retro[st.idx] = c; else w.retro.push(c); R.ui.retro = null; R.brouillon(); R.closeModal(); R.toast(st.idx != null ? 'Traitement antérieur modifié dans le dossier en préparation' : 'Traitement antérieur ajouté au dossier en préparation', 'good'); R.render(); return; }
      const p = R.patient(st.pid); if (!p) return; const h = R.ajouterCycleRetro(p, c, st.cycle); R.journal(`Traitement antérieur ${st.cycle != null ? 'modifié' : 'ajouté'} — ${R.nomComplet(p)} : ${(R.proto(h.protocoleId) || {}).dci || h.protocoleId}`); if (R.touch() === false) return; R.ui.retro = null; R.closeModal(); R.toast('Traitement antérieur enregistré', 'good'); R.render();
    },
    retroSupprimer(el) { const p = R.patient(el.dataset.pid); const h = p && (p.historiqueProtocoles || []).find(x => x.retro && x.cycle === +el.dataset.cycle); if (!h) return; R.modal({ title: 'Retirer ce traitement antérieur ?', body: `<p style="margin:0"><b>${esc((R.proto(h.protocoleId) || {}).dci || h.protocoleId)}</b> du ${R.fmtDate(h.dateDebut)}${h.dateFin ? ' au ' + R.fmtDate(h.dateFin) : ''} ${(n => n ? ` et ${n > 1 ? `ses ${n} séances` : 'sa séance'} seront retirés` : ' sera retiré')(R.curesRetroDe(p, h.cycle).length)} du dossier.</p>`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="button" class="btn danger" data-action="retroSupprimerOk" data-pid="${esc(p.id)}" data-cycle="${h.cycle}">Retirer</button>` }); },
    retroSupprimerOk(el) { const p = R.patient(el.dataset.pid); if (!p) return; R.supprimerCycleRetro(p, +el.dataset.cycle); R.journal(`Traitement antérieur retiré — ${R.nomComplet(p)}`); if (R.touch() === false) return; R.closeModal(); R.toast('Traitement antérieur retiré', 'good'); R.render(); }
  });
  R.pages.changement = {
    render(params) {
      const p = R.patient(params.id); if (!p) return '<div class="empty">Dossier introuvable.</div>';
      if (!R.can('dossier', 'w')) return '<div class="empty">Le changement de protocole est réservé à l’accès complet.</div>';
      if (!R.ui.wc || R.ui.wc.pid !== p.id) R.ui.wc = nouveauWc(p);
      const w = R.ui.wc, pr = R.proto(p.protocoleId) || {}, cc = (p.historiqueProtocoles || []).find(x => x.statut === 'en cours'); const aVenir = p.cures.filter(c => (c.cycle || 1) === (p.cycleCourant || 1) && (c.statut === 'prevue' || c.statut === 'reportee' || c.statut === 'manquee')).length;
      return `<div class="page-head"><div><h1>Changer de protocole — ${esc(R.nomComplet(p))}</h1><p>Même écran qu’à la création du dossier : choisissez le protocole, ajustez les séances, les intervalles et les doses, puis ouvrez le nouveau cycle</p></div><div class="page-actions"><button class="btn ghost" data-go="patient" data-params='${R.params({ id: p.id, tab: 'traitement' })}'>Annuler</button></div></div>
      <div class="callout warn mb16">Cycle ${p.cycleCourant || 1} en cours : <b>${esc(pr.dci || '—')}</b>${p.specialite ? ' (' + esc(p.specialite) + ')' : ''} depuis le ${R.fmtDate(cc ? cc.dateDebut : p.dateDebut)}, planifié jusqu’à ${esc(cc?.planifieJusqua || '—')}. ${aVenir ? (aVenir > 1 ? `Les <b>${aVenir} séances à venir</b> de ce cycle seront annulées et conservées dans l’historique.` : 'La <b>séance à venir</b> de ce cycle sera annulée et conservée dans l’historique.') : 'Aucune séance à venir dans ce cycle.'}</div>
      <section class="card mb16"><div class="card-head"><div><h2>Cause du changement</h2><div class="sub">tracée dans l’historique des protocoles, le carnet et le compte rendu</div></div></div><div class="card-body"><div class="form-grid"><div class="field"><label>Cause</label><select data-change="wBindR" data-k="cause" data-root="1"><option value="">— Choisir —</option>${R.CAUSES_CHG.map(c => `<option${w.cause === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div class="field span2"><label>Précision (résultats, dates, décision de staff…)</label><input type="text" value="${esc(w.motif || '')}" data-input="wBind" data-k="motif" data-root="1" placeholder="ex. calprotectine 820 µg/g, anticorps anti-infliximab positifs, taux résiduel indétectable"></div></div></div></section>
      ${step3(w)}
      <div class="row between mt24"><button class="btn" data-go="patient" data-params='${R.params({ id: p.id, tab: 'traitement' })}'>Annuler</button><button class="btn primary" data-action="chgValider">Ouvrir le nouveau cycle ${R.icon('chevR')}</button></div>`;
    }
  };
  R.pages.nouveau = {
    render() {
      const w = W(); if (w.protocoleId && !R.proto(w.protocoleId)) w.protocoleId = null; if (w.step > 2 && !w.protocoleId) w.step = 2; if (w.variante != null && !varianteW(w, R.proto(w.protocoleId))) w.variante = null; /* protocole ou posologie supprimés depuis l'enregistrement du brouillon */ const steps = ['Patient', 'Traitement et cycles', 'Carnet'];
      return `<div class="page-head"><div><h1>Nouveau dossier de biothérapie</h1><p>Trois étapes : le patient, le protocole avec ses cycles, puis le carnet à imprimer</p></div><div class="page-actions"><button class="btn ghost" data-action="wAbandon">Abandonner</button></div></div>
      <div class="stepper" style="grid-template-columns:repeat(3,1fr)">${steps.map((s, i) => `<div class="step${w.step === i + 1 ? ' active' : w.step > i + 1 ? ' done' : ''}"><span class="step-n">${w.step > i + 1 ? '✓' : i + 1}</span><span class="lbl">${s}</span></div>`).join('')}</div>
      ${monBrouillon() && monBrouillon().d && monBrouillon().d.nom && w.step === 1 ? `<div class="callout info mb16">Brouillon conservé automatiquement : vous pouvez fermer la page et reprendre plus tard.</div>` : ''}
      ${w.step === 1 ? step1(w) : ''}
      ${w.step === 2 ? step3(w) + (w.protocoleId ? '<div class="mt16">' + step4(w) + '</div>' : '') : ''}
      ${w.step === 3 ? step5(w) : ''}
      <div class="row between mt24"><div>${w.step > 1 ? `<button class="btn" data-action="wPrev">${R.icon('chevL')}Précédent</button>` : ''}</div><div class="row">${w.step < 3 ? `<button class="btn primary" data-action="wNext">Suivant ${R.icon('chevR')}</button>` : `<button class="btn" data-action="wCreate">Enregistrer le dossier</button><button class="btn primary" data-action="wCreatePrint">${R.icon('print')}Enregistrer et imprimer le carnet patient</button>`}</div></div>`;
    }
  };

  function valider(step) {
    const w = W();
    if (step === 1) { /* aucun champ d'identité n'est obligatoire : l'information manquante s'affiche « — » jusqu'à sa saisie */
      if (String(w.d.poids || '').trim() && !(+w.d.poids > 0 && +w.d.poids < 400)) { R.toast('Poids invalide', 'crit'); return false; } if (w.d.taille && !(+w.d.taille > 30 && +w.d.taille < 260)) { R.toast('Taille invalide (en cm)', 'crit'); return false; }
      if (w.d.ddn && (isNaN(R.parse(w.d.ddn)) || w.d.ddn > R.today())) { R.toast('Date de naissance invalide', 'crit'); return false; } if (String(w.d.age || '').trim() && !(+w.d.age >= 0 && +w.d.age < 130)) { R.toast('Âge invalide', 'crit'); return false; }
      const dbl = R.doublonsPatient(w.d); if (dbl.some(x => x.ipp)) { R.toast(`Ce numéro de dossier est déjà celui de ${R.nomComplet(dbl.find(x => x.ipp).p)}`, 'crit'); w.step = 1; w.sec = 0; R.render(); return false; }
      if (dbl.length && !w.homonymeOk) { R.toast(`Un dossier existe déjà pour ${R.nomComplet(dbl[0].p)} : ouvrez-le, ou cochez « Homonyme vérifié » pour créer un nouveau dossier`, 'crit'); w.step = 1; w.sec = 0; R.render(); return false; } }
    if (step === 2 && !w.protocoleId) { R.toast('Choisissez un protocole', 'crit'); return false; }
    if (step === 2 && (!w.dateDebut || isNaN(R.parse(w.dateDebut)))) { R.toast('Date de début (J0) invalide', 'crit'); return false; }
    if (step === 2 && w.premiereOn && w.premiereSeance && isNaN(R.parse(w.premiereSeance))) { R.toast('Date de la première séance invalide', 'crit'); return false; }
    if (step === 2) {
      const pr = R.proto(w.protocoleId), ind = inductionW(w), e = w.entretien, poids = poidsW(w); const ko = m => { R.toast(m, 'crit'); return false; };
      if (poids && poids >= 400) return ko('Poids invalide');
      if (ind.some(x => x.jour === null || x.jour === '' || !(+x.jour >= 0))) return ko('Vérifiez les jours de l’induction');
      for (const [x, ph] of [...ind.map(x => [x, 'induction']), ...(e ? [[e, 'entretien']] : [])]) {
        const dt = dtEtape(pr, x, ph), qui = ph === 'entretien' ? 'd’entretien' : `d’induction (${x.label || 'J' + x.jour})`;
        if (dt === 'mgkg' && x.voie !== 'IV') return ko('Dose en mg/kg réservée aux perfusions IV : choisissez une dose fixe pour les injections');
        if (dt !== 'mgkg' && dt !== 'mg') continue;
        if (x.dose == null || x.dose === '') continue; /* dose à préciser plus tard */ if (!(+x.dose > 0)) return ko(`Dose ${qui} invalide : saisissez une dose supérieure à 0`);
        if (dt === 'mgkg' && +x.dose > 20) return ko(`Dose ${qui} de ${nb(x.dose)} mg/kg : 20 mg/kg maximum — pour une dose totale, choisissez « Dose totale (mg) »`);
        if ((dt === 'mgkg' ? Math.round(x.dose * (poids || 0)) : +x.dose) > 5000) return ko(`Dose ${qui} supérieure à 5 000 mg : vérifiez la dose`);
      }
      if (new Set(ind.map(x => +x.jour)).size !== ind.length) return ko('Deux séances d’induction le même jour : corrigez les jours');
      if (e && (e.debutJour === null || e.debutJour === '' || !(+e.debutJour >= 0))) return ko('Début de l’entretien invalide');
      if (e && ind.some(x => +x.jour >= +e.debutJour)) return ko(`Les séances d’induction doivent précéder le début de l’entretien (J${e.debutJour}) : avancez-les ou retardez l’entretien`);
      if (e && !(+e.intervalleJours >= 7)) return ko('Intervalle d’entretien : 7 jours minimum');
    }
    return true;
  }
  function construirePatient() {
    const w = W(); const pr = R.proto(w.protocoleId), cures = calcCures(); if (!w.cfg) w.cfg = R.cfgDefaut(pr);
    let surveillance = R.genererSurveillanceCfg(w.cfg, w.dateDebut, horizonW(w), 1); if (reprise(w)) { const t = R.today(); surveillance = surveillance.filter(s => s.mode === 'cure' || s.echeance >= t); }
    w.survCustom.forEach(c => surveillance.push({ id: R.uid('sv'), label: c.label, cat: 'Personnalisé', mode: 'echeance', jour: R.diffDays(w.dateDebut, c.date), echeance: c.date, statut: 'prevue' }));
    surveillance.sort((a, b) => (a.jour || 0) - (b.jour || 0));
    const d = w.d, ind = inductionW(w), sans = !ind.length, pt = protoTemp(), e = w.entretien, copie = x => JSON.parse(JSON.stringify(x, (k, v) => k === 'memoDose' ? undefined : v)); /* mémoire de saisie : propre à l'assistant */
    /* posologie « personnalisée » si le schéma diffère du protocole (ou de la variante) choisi */
    const posologie = posologieW(w, pr);
    const poidsP = poidsW(w); const doses = (li, ph) => [...new Set(li.map(y => { const dt = dtEtape(pt, y, ph); return !poidsP && (dt === 'mgkg' || dt === 'palier') ? 'poids à renseigner' : R.doseEtape(pt, y, poidsP || 0, ph).texte; }))].join(' / ');
    const schema = sans ? `sans induction (entretien direct) : entretien tous les ${e.intervalleJours} j dès J${+e.debutJour || 0} (${doses([e], 'entretien')})` : `${R.pluriel(ind.length, 'séance d’induction', 'séances d’induction')} (${doses(ind, 'induction')}) puis entretien tous les ${e.intervalleJours} j (${doses([e], 'entretien')})`;
    return { id: R.uid('p'), ipp: d.ipp.trim() || R.numeroDossier(), nom: d.nom.trim().toUpperCase(), prenom: d.prenom.trim(), ddn: d.ddn || R.ddnDepuisAge(d.age), ddnEstimee: !d.ddn && !!R.ddnDepuisAge(d.age), sexe: d.sexe, poids: +d.poids || null, poidsInitial: +d.poids || null, taille: +d.taille || null, tel: d.tel, pathologie: d.pathologie, paris: Object.assign({}, d.paris || {}), dateDiag: d.dateDiag, medecinId: d.medecinId, protocoleId: pr.id, dateDebut: w.dateDebut, traitementsAssocies: d.traitementsAssocies || '—', allergies: d.allergies || '—', antecedentsBio: d.antecedentsBio || ((w.retro || []).length ? '' : 'Aucune biothérapie antérieure'), comorbidites: d.comorbidites, premedication: w.premed, consanguinite: d.consanguinite || '', atcdFam: d.atcdFam && d.atcdFam.oui ? { oui: true, type: d.atcdFam.type || '', qui: (d.atcdFam.qui || '').trim() } : { oui: false, type: '', qui: '' }, statut: cures.some(c => c.phase === 'Induction') ? 'induction' : 'entretien', motifSuspension: '', cures, surveillance, planSurveillance: JSON.parse(JSON.stringify(w.cfg)), carnetMixte: !!w.carnetMixte, cycleCourant: 1, specialite: w.specialite || '', historiqueProtocoles: [{ cycle: 1, protocoleId: pr.id, specialite: w.specialite || '', dateDebut: w.dateDebut, poids: +d.poids, statut: 'en cours', debut: sans ? 'entretien' : 'induction', posologie, intervalle: +e.intervalleJours, modifications: [], planifieJusqua: cures.length ? cures[cures.length - 1].label : '—', par: S.user }], bilan: JSON.parse(JSON.stringify(w.bilan)), notes: [...(premiereW(w) && reprise(w) ? [{ date: R.today(), heure: new Date().toTimeString().slice(0, 5), par: S.user, txt: `Première séance planifiée fixée au ${R.fmtDate(premiereEffective(w))} à la création du dossier ; séances suivantes selon les intervalles du protocole à partir de cette date` }] : []), { date: R.today(), heure: new Date().toTimeString().slice(0, 5), par: S.user, txt: `Dossier créé — ${pr.dci}, ${schema}.` }], creeLe: R.today(), creePar: S.user, derniereCure: null, protocoleSnapshot: { protocoleId: pr.id, sansInduction: sans, induction: copie(ind), entretien: copie(e) } };
  }
  function creer() { if (!valider(1) || !valider(2)) return null; if (S.patients.some(x => x.ipp && x.ipp === W().d.ipp.trim())) { R.toast('Ce numéro de dossier existe déjà', 'crit'); return null; } const w = W(), p = construirePatient(); (w.retro || []).forEach(c => R.ajouterCycleRetro(p, c)); R.alignerTdm(p); S.patients.push(p); R.journal(`Dossier créé — ${R.nomComplet(p)} (${R.proto(p.protocoleId).dci})`); if (S.brouillons) delete S.brouillons[S.user];
    if (R.touch() === false) { /* refusé par la garde multi-onglets (base remplacée par celle de l'autre onglet) : saisie et brouillon conservés, rien n'est créé */ R.ui.w = w; if (S.user) { S.brouillons = S.brouillons || {}; S.brouillons[S.user] = w; R.save(); } R.render(); return null; }
    R.ui.w = null; return p; }
  Object.assign(R.actions, {
    wBind(el) { const w = W(); if (el.dataset.root) w[el.dataset.k] = el.value; else w.d[el.dataset.k] = el.value; if (['nom', 'prenom', 'ddn', 'ipp'].includes(el.dataset.k)) { w.homonymeOk = false; const box = document.getElementById('w-doublon'); if (box) box.innerHTML = doublonHTML(w); } R.brouillon(); },
    wAtcd(el) { const d = W().d; d.atcdFam = d.atcdFam || { oui: false, type: '', qui: '' }; const k = el.dataset.k; if (k === 'oui') { d.atcdFam.oui = el.checked; R.brouillon(); R.render(); return; } d.atcdFam[k] = el.value; R.brouillon(); },
    wHomonyme(el) { W().homonymeOk = el.checked; R.brouillon(); R.render(); },
    /* horizon saisi en mois (1 à 60), conservé en jours */
    wHorizon(el) { const w = W(); const m = Math.min(60, Math.max(1, Math.round(+el.value || 12))); w.horizon = Math.round(m * 30.4); w.horizonAutre = true; el.value = m; R.brouillon(); R.render(); },
    /* liste des durées usuelles ; « Autre durée… » ouvre la saisie libre en mois */
    wHorizonChoix(el) { const w = W(); if (el.value === 'autre') w.horizonAutre = true; else { w.horizonAutre = false; w.horizon = Math.round(+el.value * 30.4); } R.brouillon(); R.render(); },
    wBindR(el) { R.actions.wBind(el); if (el.dataset.k === 'dateDebut' && el.dataset.root) { const w = W(); if (w.premiereOn && w.premiereSeance && !reprise(w)) w.premiereSeance = el.value; } R.render(); },
    wParis(el) { const d = W().d; d.paris = d.paris || {}; delete d.paris.aVerifier; const k = el.dataset.k; if (el.type === 'checkbox') d.paris[k] = el.checked; else d.paris[k] = el.value || undefined; if (!d.paris[k]) delete d.paris[k]; if ((k === 'sevN' || k === 'score') && d.paris[k] != null) d.paris[k] = +d.paris[k]; R.sevSync(d.paris, d.pathologie); R.brouillon(); R.render(); },
    wNext() { const w = W(); if (!valider(w.step)) return; w.step++; R.brouillon(); R.render(); },
    wPrev() { W().step--; R.render(); },
    wAbandon() { R.confirmer('Abandonner la saisie ?', 'Les informations saisies dans l’assistant seront perdues.', 'wAbandonOk'); },
    wAbandonOk() { R.ui.w = null; if (S.brouillons) delete S.brouillons[S.user]; R.save(); R.go('patients'); },
    wBilan(el) { const w = W(); let b = w.bilan.find(x => x.id === el.dataset.bid); if (!b) { b = { id: el.dataset.bid, statut: 'attente', date: '', commentaire: '' }; w.bilan.push(b); } if (el.dataset.k === 'retenu') { b.statut = el.checked ? (R.bilanFait(b) ? b.statut : 'attente') : 'na'; R.brouillon(); R.render(); return; } if (el.dataset.k === 'date' && el.value > R.today() && R.bilanFait(b)) { R.toast('Un examen fait ne peut pas être daté dans le futur : laissez-le « En attente » avec la date prévue', 'crit'); el.value = b.date || ''; return; } const etaitFait = R.bilanFait(b); b[el.dataset.k] = el.value; R.brouillon(); if (el.dataset.k === 'statut') { if (el.value.startsWith('fait') && (!b.date || b.date > R.today())) b.date = R.today(); if (!etaitFait && R.bilanFait(b)) R.toast(`« ${R.defBilan(b.id, w.bilan).label.split(' (')[0].split(' :')[0]} » marqué ${el.value === 'fait_anormal' ? 'anormal' : 'fait'} — déplacé dans « Réalisés », en haut`, 'good'); R.render(); } },
    wBilanAjouter() { const b = R.lireAjoutBilan(R.today()); if (!b) return; W().bilan.push(b); R.brouillon(); R.toast('Examen ajouté au bilan', 'good'); R.render(); },
    wBilanSupprimer(el) { const w = W(); const i = w.bilan.findIndex(x => x.id === el.dataset.bid && x.label); if (i >= 0) w.bilan.splice(i, 1); R.brouillon(); R.render(); },
    wBilanTout() { const homme = W().d.sexe === 'M'; W().bilan.forEach(b => { if (b.statut === 'attente') { if (homme && (b.id === 'fcu' || b.id === 'hcg')) { b.statut = 'na'; return; } b.statut = 'fait_normal'; b.date = b.date || R.today(); } }); R.brouillon(); R.render(); },
    wProto(el) { const w = W(); const pr = R.proto(el.dataset.id); if (w.protocoleId !== pr.id) w.specialite = ''; w.protocoleId = pr.id; w.variante = null; setTimeout(R.brouillon, 0); w.induction = JSON.parse(JSON.stringify(pr.induction)); w.entretien = JSON.parse(JSON.stringify(pr.entretien || { debutJour: 56, intervalleJours: 56, dose: null, voie: 'IV', label: '' })); w.sansInduction = false; delete w.memoInd; w.cfg = R.cfgDefaut(pr); w.surv = {}; w.premed = /Non systématique|Aucune|—/.test(pr.premedication) ? 'Aucune' : pr.premedication; R.render(); },
    wStep(el) { const w = W(), e = w.induction[+el.dataset.i], avant = dernierJour(w.induction); let k = el.dataset.k; if (!e) return;
      if (k === 'label' || k === 'voie') e[k] = el.value; else { let v = el.value === '' ? null : +el.value; if (k === 'sem') { k = 'jour'; if (v != null) v = Math.round(v * 7); } if (k === 'jour' && v != null && e.label === R.libelleJour(e.jour)) e.label = R.libelleJour(v); e[k] = v; }
      if (k === 'jour') { w.induction.sort((a, b) => (a.jour ?? 1e6) - (b.jour ?? 1e6)); recaler(w, avant); } /* étapes toujours dans l'ordre des jours */
      R.brouillon(); R.render(); },
    wAddStep() { const w = W(); if (w.induction.length >= 12) return; const avant = dernierJour(w.induction); w.induction.push(suite(w)); recaler(w, avant); R.brouillon(); R.render(); },
    wDelStep(el) { const w = W(); if (w.induction.length <= 1) return; const avant = dernierJour(w.induction); w.induction.splice(+el.dataset.i, 1); recaler(w, avant); R.brouillon(); R.render(); },
    wNbInd(el) { const w = W(), n = +el.value; if (!(Number.isInteger(n) && n >= 1 && n <= 12)) { R.toast('Nombre de séances d’induction : de 1 à 12 (pour aucune, cochez « Pas d’induction »)', 'crit'); R.render(); return; }
      const avant = dernierJour(w.induction); if (n < w.induction.length) w.induction.splice(n); while (w.induction.length < n) w.induction.push(suite(w)); recaler(w, avant); R.brouillon(); R.render(); },
    /* pas d'induction : l'entretien part de J0 ; les séances et le début d'entretien saisis sont conservés pour être restaurés à l'identique */
    wSansInd(el) { const w = W(), e = w.entretien; if (el.checked && !w.sansInduction) { w.memoInd = { debutJour: e.debutJour }; w.sansInduction = true; e.debutJour = 0; } else if (!el.checked && w.sansInduction) { w.sansInduction = false; if (w.memoInd) e.debutJour = w.memoInd.debutJour; delete w.memoInd; if (!w.induction.length) w.induction.push(suite(w)); recaler(w, null); } R.brouillon(); R.render(); },
    /* mode de dose d'une phase : les valeurs saisies sont converties au poids du patient ; retour au mode précédent sans saisie ni changement de poids : valeur tapée restituée à l'identique */
    wMode(el) { const w = W(), pr = R.proto(w.protocoleId), ph = el.dataset.phase, vers = el.dataset.v, poids = poidsW(w); let perdu = false;
      (ph === 'entretien' ? [w.entretien] : w.induction).forEach(e => { const de = dtEtape(pr, e, ph), m = e.memoDose, retour = m && m.de === vers && m.vers === de && m.v === e.dose && m.poids === poids;
        const v = retour ? m.dose : convertir(pr, ph, e.dose, de, vers, poids); if (v == null && vers !== 'palier' && (e.dose != null || de === 'palier')) perdu = true; if (de !== vers) e.memoDose = { de, dose: e.dose, vers, v, poids }; e.dose = v; e.doseType = vers; });
      if (perdu) R.toast('Poids non renseigné : conversion impossible, saisissez la dose', 'warn'); R.brouillon(); R.render(); },
    wEnt(el) { const k = el.dataset.k; const v = el.value === '' ? null : +el.value; W().entretien[k] = k === 'voie' ? el.value : (v == null ? null : (el.dataset.unit === 'sem' ? Math.round(v * 7) : v)); R.brouillon(); R.render(); },
    wSurvCustomAdd() { const l = document.getElementById('w-custom-label').value.trim(), d = document.getElementById('w-custom-date').value; if (!d) { R.toast('Indiquez la date du contrôle', 'crit'); return; } if (isNaN(R.parse(d)) || d < W().dateDebut) { R.toast('La date doit être postérieure au début du traitement', 'crit'); return; } W().survCustom.push({ label: l || 'Contrôle à préciser', date: d }); R.brouillon(); R.render(); },
    wSurvCustomDel(el) { W().survCustom.splice(+el.dataset.i, 1); R.brouillon(); R.render(); },
    wMixte(el) { W().carnetMixte = el.checked; R.brouillon(); R.render(); },
    chgValider() {
      const w = W(); if (!w.chg) return; const p = R.patient(w.pid); if (!p) return;
      if (!w.protocoleId) { R.toast('Choisissez le nouveau protocole', 'crit'); return; } if (!valider(2)) return;
      { const cyc = p.cycleCourant || 1, faites = p.cures.filter(c => (c.cycle || 1) === cyc && c.statut === 'realisee').map(c => c.dateReelle || c.datePrevue).sort(), borne = [R.j0(p, cyc), faites[faites.length - 1]].filter(Boolean).sort().pop(); if (w.dateDebut < borne) { R.toast(`Le nouveau cycle ne peut pas commencer avant le ${R.fmtDate(borne)} (${faites.length && borne === faites[faites.length - 1] ? 'dernière séance réalisée du cycle en cours' : 'début du cycle en cours'})`, 'crit'); return; } }
      const pr = R.proto(w.protocoleId); const motif = [w.cause, (w.motif || '').trim()].filter(Boolean).join(' : ') || 'non précisée';
      const copie = x => x == null ? x : JSON.parse(JSON.stringify(x, (k, v) => k === 'memoDose' ? undefined : v));
      const snapshot = { protocoleId: pr.id, induction: copie(inductionW(w)), entretien: copie(w.entretien), sansInduction: !inductionW(w).length };
      const premiere = premiereEffective(w);
      R.changerProtocole(p, { protocoleId: pr.id, dateDebut: w.dateDebut, poids: +w.d.poids || p.poids || null, specialite: w.specialite || '', motif, par: S.user, debut: snapshot.sansInduction ? 'entretien' : 'induction', variante: varianteW(w, pr), cures: () => calcCures(), posologie: posologieW(w, pr), snapshot, horizonJours: horizonW(w) });
      if (w.premed) p.premedication = w.premed;
      if (premiere) p.notes.unshift({ date: R.today(), heure: new Date().toTimeString().slice(0, 5), par: S.user, txt: `Nouveau cycle : première séance fixée au ${R.fmtDate(premiere)} ; séances suivantes selon les intervalles du protocole`, auto: true });
      if (reprise(w)) { const t = R.today(); p.surveillance = p.surveillance.filter(s => !(s.gen && s.cycle === p.cycleCourant && s.mode === 'echeance' && s.statut === 'prevue' && s.echeance < t)); } /* « ne créer que les contrôles à venir » */
      R.alignerTdm(p); R.journal(`Changement de protocole — ${R.nomComplet(p)} → ${pr.dci} (${motif})`); if (R.touch() === false) return; R.ui.wc = null; R.toast(`Cycle ${p.cycleCourant} ouvert : ${pr.dci}`, 'good'); R.go('patient', { id: p.id, tab: 'traitement' });
    },
    wPremiereOn(el) { const w = W(); w.premiereOn = el.checked; if (!el.checked) w.premiereSeance = ''; R.brouillon(); R.render(); },
    wPremiere(el) { const w = W(); const v = el.value; if (v && isNaN(R.parse(v))) { R.toast('Date invalide', 'crit'); return; } w.premiereSeance = v || ''; if (v && !reprise(w)) { w.dateDebut = jourOuvertSuivant(v); if (w.dateDebut < R.today()) w.reprise = false; else delete w.reprise; } R.brouillon(); R.render(); },
    wReprise(el) { W().reprise = el.checked; R.brouillon(); R.render(); },
    wSection(el) { W().sec = +el.dataset.i; R.render(); },
    /* posologie : seules les doses et l'intervalle qu'elle définit changent (unités du protocole, modes remis par défaut) ; séances, jours, début de l'entretien et « pas d'induction » sont conservés */
    wVariante(el) { const w = W(), pr = R.proto(w.protocoleId), v = el.value === '' ? null : pr.variantes[+el.value], ref = R.appliquerVariante(pr, v), re = ref.entretien; w.variante = v ? +el.value : null;
      const poser = (e, r) => { e.dose = r.dose ?? null; if (r.doseType) e.doseType = r.doseType; else delete e.doseType; delete e.memoDose; };
      if (!v || v.doseInduction != null) w.induction.forEach((e, i) => poser(e, ref.induction[Math.min(i, ref.induction.length - 1)] || {}));
      if (re && w.entretien) { if (!v || v.doseEntretien != null) poser(w.entretien, re); if (!v || v.intervalleJours) w.entretien.intervalleJours = re.intervalleJours; w.entretien.label = re.label; }
      R.brouillon(); R.render(); },
    wCreate() { const p = creer(); if (!p) return; R.toast('Dossier créé, carnet généré', 'good'); R.go('patient', { id: p.id }); },
    wCreatePrint() { const p = creer(); if (!p) return; R.go('carnetPatient', { id: p.id }); /* carnet patient FR/AR, remis une fois à l'inclusion (le carnet A4 est réservé aux soignants) ; impression après le chargement des polices (arabe), au plus 2,5 s */
      setTimeout(() => Promise.race([document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 2500))]).then(() => R.imprimer()), 300); }
  });

  /* ---------- Carnet de suivi (document imprimable) ---------- */
  R.pages.carnet = {
    render(params) {
      const p = R.patient(params.id); if (!p) return '<div class="empty">Dossier introuvable.</div>';
      return `<div class="row between no-print mb16"><button class="btn" data-go="patient" data-params='${R.params({ id: p.id })}'>${R.icon('back')}Retour au dossier</button><div class="row"><span class="small muted">Format A4 · usage des soignants</span>${R.boutonsDoc(null, { tel: false })}</div></div>${R.carnetHTML(p)}`; /* carnet réservé aux soignants : il n'imprime plus les téléphones de l'établissement (avertissement inutile) */
    }
  };
  /* schéma réellement planifié du cycle en cours : instantané de l'assistant pour le 1er cycle, sinon protocole avec la variante choisie (entretien direct à J0 le cas échéant, comme R.changerProtocole) ;
     « actuel » : entretien après la dernière modification de posologie (dose et intervalle) */
  R.schemaPatient = p => {
    const hs = p.historiqueProtocoles || [], h = hs.find(x => x.cycle === (p.cycleCourant || 1)) || hs.slice(-1)[0] || {}, snap = h.snapshot || ((p.cycleCourant || 1) === 1 ? p.protocoleSnapshot : null), pr0 = R.proto(p.protocoleId) || {};
    const ok = !!snap && (!snap.protocoleId || snap.protocoleId === p.protocoleId), direct = ok ? !!snap.sansInduction : h.debut === 'entretien';
    const pr = ok ? pr0 : R.appliquerVariante(pr0, (pr0.variantes || []).find(v => v.nom === h.posologie) || null), dc = h.doseCourante;
    const e = (ok && snap.entretien) || (pr.entretien && direct ? Object.assign({}, pr.entretien, { debutJour: 0 }) : pr.entretien);
    return { pr, induction: direct ? [] : (ok ? snap.induction : pr.induction) || [], entretien: e, actuel: e && Object.assign({}, e, +h.intervalle ? { intervalleJours: +h.intervalle } : {}, dc ? { dose: dc.val, doseType: dc.type } : {}), modif: dc ? (h.modifications || []).slice(-1)[0] || {} : null, poids: h.poids || p.poids };
  };
  R.schemaTexte = p => {
    const s = R.schemaPatient(p), pr = s.pr, e = s.entretien, pt = Object.assign({}, pr, { induction: s.induction, entretien: e }), n = s.induction.length, po = pr.doseType === 'po';
    const dose = (x, ph) => R.doseEtape(pt, x, s.poids, ph).texte, freq = x => { const j = +x.intervalleJours || 56; return j % 7 ? `tous les ${j} jours` : `toutes les ${j / 7} semaine${j > 7 ? 's' : ''}`; };
    const ind = n ? `${po ? '' : n + ' séance' + (n > 1 ? 's' : '') + ' d’induction '}${s.induction.map(x => x.label).join(' · ')} — ${[...new Set(s.induction.map(x => dose(x, 'induction') + ' ' + x.voie))].join(' / ')}` : 'Sans induction (entretien direct)';
    if (!e) return ind;
    /* voie orale : libellé du protocole seulement s'il décrit le début réel de l'entretien ; sinon posologie quotidienne et renouvellement */
    const ent = po && n && +e.debutJour === +(pr.entretien || {}).debutJour ? e.label || '' : po ? `${dose(e, 'entretien')} ${e.voie} dès ${R.libelleJour(+e.debutJour || 0)} — renouvellement ${freq(e)}` : `entretien dès ${R.libelleJour(+e.debutJour || 0)} ${freq(e)} — ${dose(e, 'entretien')} ${e.voie}`;
    return ind + (n ? ', puis ' : ' : ') + ent + (s.modif ? ` ; posologie modifiée${s.modif.date ? ' le ' + R.fmtDate(s.modif.date) : ''} : ${dose(s.actuel, 'entretien')} ${s.actuel.voie} ${freq(s.actuel)}` : '');
  };
  /* lignes de contrôle des documents (carnet A4, impression de la planification) : libellé, molécule et cible du dosage, prélèvement avant la séance du même jour, fait, résultat et remarque
     curesVis : séances visibles du document (seanceDuJour : séance prévue ou réalisée à la date du contrôle) */
  R.ctrlDoc = (p, curesVis) => {
      const t = R.today(), surv = p.surveillance || [], arrete = p.statut === 'termine', fd = d => R.fmtDate(d);
      const isTdm = s => s.id === 'tdm' || /taux résiduel/i.test(s.label || '');
      const seanceDuJour = s => curesVis.find(c => c.datePrevue === s.echeance && (c.statut === 'prevue' || c.statut === 'realisee'));
      /* molécule d'un dosage : celle saisie s'il est fait (même source que le constat, R.lectureTdm), sinon celle du protocole du cycle */
      const molCtrl = s => String((s.statut === 'faite' && R.tdmDe ? (R.tdmDe(s, p) || {}).molecule : '') || (R.moleculeCycle ? R.moleculeCycle(p, s.cycle) : '') || '');
      const cibleCtrl = s => { if (isTdm(s) && s.statut === 'faite' && s.cibleFigee) return R.cibleFigeeTexte(s); /* dosage fait : cible figée au jour du dosage */ if (isTdm(s) && R.moleculeCycle && R.cibleTdm) { const m = molCtrl(s), c = R.cibleTdm(p, m, null, R.dateRefTdm ? R.dateRefTdm(s) : null); if (c) return `${m.toLowerCase()} ${c.texte}${c.perineal ? ' (atteinte périnéale)' : ''}`; if (s.statut === 'faite') return ''; /* molécule sans cible (« Autre ») : le constat le dit, pas de texte générique à côté */ } return s.cible || ''; }; /* cible du dossier (réglage de Paramètres, atteinte périnéale à la date du dosage fait) */
      const libCtrl = s => { if (s.id === 'tdm' && R.moleculeCycle) { const m = molCtrl(s); if (m && m !== 'Autre') return `Taux résiduel ${m.toLowerCase()} + anticorps`; } return s.label || ''; }; /* « Taux résiduel infliximab + anticorps » au lieu du libellé générique du catalogue */
      const memeCtrl = (a, b) => a.id === b.id && (a.nom || '') === (b.nom || '');
      const aReprog = s => s.statut === 'annulee' && !s.annuleAuto && !!s.annuleLe && R.diffDays(s.annuleLe, t) <= 365 && !arrete && !surv.some(x => x !== s && memeCtrl(x, s) && ((x.statut === 'prevue' && x.echeance && x.echeance >= (s.echeance || s.annuleLe)) || (x.statut === 'faite' && (x.dateFaite || '') >= s.annuleLe)));
      const enRetard = s => s.statut === 'prevue' && !!s.echeance && s.echeance < t && !arrete;
      const faitCtrl = s => s.statut === 'faite' ? `<span class="st-ok">✓ ${fd(s.dateFaite)}</span>` : s.statut === 'annulee' ? 'annulé' : enRetard(s) ? '<span class="st-af">☐</span>' : '☐';
      /* colonne Fait de l'impression de la planification : ✓ date · ☐ · ☐ EN RETARD depuis le … · annulé (— à reprogrammer) */
      const faitPlanif = s => enRetard(s) ? `<span class="st-af"><b>☐ EN RETARD</b> depuis le ${fd(s.echeance)}</span>` : s.statut === 'annulee' && aReprog(s) ? 'annulé — <span class="st-af"><b>à reprogrammer</b></span>' : faitCtrl(s);
      /* remarque saisie sur le contrôle (s.note : fenêtre « Marquer fait », « Remarques ») : imprimée en entier dans la ligne du contrôle, retours à la ligne gardés (.ca4-ctrl-note) ;
         examen clinique : R.resumeClinique finit déjà par la remarque (« … · remarque »), qui n'est plus imprimée deux fois — seulement quand la note EST la remarque de l'examen
         (intégration : un résultat libre qui finit par le texte de la note, « 310 » et « 10 », n'est jamais raccourci) */
      const noteCtrl = s => String(s.note || '').trim();
      const resCtrl = s => { const r = String(s.resultat || '').trim(), n = noteCtrl(s), rem = String((s.clinique && s.clinique.remarques) || '').trim(); if (!n || n !== rem) return r; return r === n ? '' : r.endsWith(' · ' + n) ? r.slice(0, r.length - n.length - 3).trim() : r; };
      /* o.planif (impression de la planification) : « à reprogrammer » et « EN RETARD » sont dans la colonne Fait (faitPlanif), pas répétés ici ; carnet : un contrôle annulé n'y figure que s'il est à reprogrammer (aReprog) */
      const remCtrl = (s, o) => { const L = [], pl = !!(o && o.planif);
        if (s.statut === 'annulee') L.push(`<b>Annulé</b> le ${fd(s.annuleLe)}${s.note ? ' (' + esc(s.note) + ')' : ''}${!pl && aReprog(s) ? ' — <span class="st-af"><b>à reprogrammer</b></span>' : ''}`);
        else if (s.statut === 'faite' && isTdm(s) && R.lectureTdmDoc && R.lectureTdmDoc(p, s)) L.push(R.lectureTdmDoc(p, s)); /* dosage : remarque du médecin en gras, puis le constat (taux, cible, anticorps) — jamais la conduite proposée par l'application */
        else { const rs = resCtrl(s); if (s.statut === 'faite' && rs) L.push(esc(R.virguleTexte(rs))); if (!pl && enRetard(s)) L.push(`<span class="st-af"><b>EN RETARD</b> depuis le ${fd(s.echeance)}</span>`); if (noteCtrl(s)) L.push(`<i class="ca4-ctrl-note">${esc(noteCtrl(s))}</i>`); }
        return L.join('<br>'); };
      const avantTxt = s => { if (!isTdm(s) || s.statut !== 'prevue' || p.statut === 'suspendu') return ''; /* suspendu : séances en attente (même règle que R.seanceAvantTdm) */ const c = seanceDuJour(s); return c ? `<br><span class="st-af"><b>À PRÉLEVER AVANT la séance ${esc(c.label)}</b></span>` : ''; };
      const horsTdm = s => s.statut === 'faite' && isTdm(s) && !!R.lectureTdm && R.lectureTdm(p, s).hors; /* dosage hors cible : constat en rouge à l'impression couleur (cellule td.tdm-hors) */
      const parCtrl = s => s.par ? esc(R.userName(s.par)) : '';
      return { isTdm, seanceDuJour, molCtrl, cibleCtrl, libCtrl, memeCtrl, aReprog, enRetard, faitCtrl, faitPlanif, noteCtrl, resCtrl, remCtrl, avantTxt, horsTdm, parCtrl };
  };
  /* carnet de suivi A4 : rapport réservé aux soignants (aucune partie destinée au patient : le carnet remis au patient est le carnet patient FR/AR)
     page 1 (une feuille) : en-tête commun, statut et sécurité, à faire, prochaine séance, patient et maladie, traitement ; page 2 : historique, séances (et contrôles), à chaque séance, bilan pré-biothérapie, observations de l'équipe ; page 3 : courbes */
  R.carnetHTML = function (p) {
      const pr = R.proto(p.protocoleId) || {}, art = R.article(pr.articleId), t = R.today(), cures = p.cures || [], surv = p.surveillance || [], hist = p.historiqueProtocoles || [];
      const nb = v => esc(R.nbFr(v)), fd = d => R.fmtDate(d), vide = v => v == null || String(v).trim() === '' || String(v).trim() === '—', nombre = v => v != null && v !== '' && !isNaN(+v);
      const dciDe = id => String((R.proto(id) || {}).dci || id || '').split(' — ')[0], dci = dciDe(p.protocoleId), patho = (R.PATHOS[p.pathologie] || {}).label || '';
      const susp = p.statut === 'suspendu', arrete = p.statut === 'termine', nonVenu = p.sexe === 'F' ? 'Non venue' : 'Non venu', titre = 'Carnet de suivi biothérapique';
      const band1 = R.enteteDoc({ titre, sousTitre: [patho, dci].filter(Boolean).join(' — ') + ' · usage des soignants', patient: p }), band = R.enteteDoc({ titre, patient: p, compact: true }); /* en-tête complet en page 1, réduit ensuite ; identité sur chaque feuille : R.identitePages */
      const foot = n => `<div class="doc-foot"><span>Carnet de suivi — usage des soignants</span><span>Page ${n} / 4</span></div>`;
      const kv = L => `<dl class="doc-kv">${L.filter(Boolean).map(([k, v, large]) => `<div${large ? ' class="ca4-large"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
      const sousLib = s => { const it = R.itemBilan ? R.itemBilan(s.id) : null; const L = (Array.isArray(s.sous) ? s.sous : []).map(x => (((it && it.sous) || []).find(o => o.id === x) || { label: x }).label); return L.length ? ' (' + L.join(', ') + ')' : ''; };
      const parSeance = surv.filter(s => s.mode === 'cure' && s.id !== 'clin').map(s => (s.label || '') + sousLib(s)); /* examens réglés « à chaque séance » dans le plan de surveillance */
      /* ---- événements du traitement : une ligne remplace les séances annulées ou mises en attente automatiquement (changement de protocole, suspension, arrêt) ; motif de relais et d'arrêt en cours imprimés une seule fois (historique, statut) ---- */
      const evs = R.evenementsTraitement(p).filter(e => e.type !== 'debut'), derArret = evs.filter(e => e.type === 'arret').slice(-1)[0], nAnn = n => n ? ' — ' + R.pluriel(n, 'séance annulée', 'séances annulées') : '';
      const evTexte = e => e.type === 'changement' ? `Relais ${e.de} → ${e.vers}${nAnn(e.nbSeances)}` : e.type === 'arret' && arrete && e === derArret ? `Traitement arrêté${nAnn(e.nbSeances)}` : e.texte;
      const couverteSusp = c => susp && c.statut === 'reportee' && !vide(p.motifSuspension) && c.motif === p.motifSuspension; /* report « à la main » au motif de la suspension : couvert par la ligne de suspension (comme R.blocAFaire) */
      /* séance annulée par l'arrêt ou le relais après une absence ou un report saisis par l'équipe : gardée avec son état d'avant (trA : 'manquee' | 'reportee') */
      const trA = c => R.traceAvantAnnulation(c), stA = c => trA(c) || c.statut, apresAnnA = c => trA(c) ? ` — séance annulée ensuite (${/^Arrêt du traitement/.test(c.motif || '') ? 'arrêt du traitement' : 'changement de protocole'})` : '';
      const curesVis = cures.filter(c => ((c.statut !== 'annulee' && !R.annulationAuto(c)) || trA(c)) && !couverteSusp(c));
      /* ---- séances ---- */
      const lib = (arr, ids) => (ids || []).map(x => (((arr || []).find(y => y[0] === x)) || [x, x])[1].toLowerCase());
      /* mesures de la séance réalisée : taille du jour et IMC quand ils existent (R.lignesCliniques, imcMesure : taille du jour ou mesurée avant, jamais une taille postérieure — même IMC que le relevé) ; la ligne en italique reste celle des anomalies
         tableau des séances : sous le poids, dans sa colonne (aucune ligne ni page de plus) ; chronologie unique (carnet mixte) : après le poids, sur la ligne du lot et de la tolérance */
      const mesCa4 = (() => { try { return new Map(R.lignesCliniques(p).map(l => [l.objet, l])); } catch (e) { return new Map(); } })();
      const mesL = c => { const m = c.statut === 'realisee' ? mesCa4.get(c) || {} : {}; return [+m.taille > 0 ? `${esc(R.nbFr(m.taille))} cm` : '', m.imcMesure != null ? `IMC ${esc(R.nbFr(m.imcMesure))}` : ''].filter(Boolean); };
      const mesures = c => mesL(c).map(x => `<span class="ca4-nw">${x}</span>`).join(' · ');
      const poidsCol = c => { const kg = c.statut === 'realisee' && c.poids ? nb(c.poids) + ' kg' : '', L = mesL(c); return kg + (L.length ? `${kg ? '<br>' : ''}<span class="ca4-mut">${L.join('<br>')}</span>` : ''); };
      const anomalies = c => { const d = c.clinique || {}, CL = R.CLINIQUE || {}, L = []; /* résumé clinique limité aux anomalies : syndrome digestif anormal, douleur, fièvre, atteinte périnéale ou cutanée, stade pubertaire de l'enfant, remarque saisie (digestif normal non imprimé) */
        if (R.digestifAnormal(d.digestif)) L.push('Digestif : ' + String(d.digestif).trim());
        if (d.douleur) L.push('Douleur ' + (lib(CL.douleurLoc, d.douleurLoc).join(' + ') || 'présente') + (d.douleurNote ? ' (' + d.douleurNote + ')' : ''));
        const tC = nombre(d.temperature) ? +d.temperature : c.constantes && c.constantes.temp && R.num ? R.num(String(c.constantes.temp)) : null;
        if (d.fievre || (tC != null && tC >= 38)) L.push('Fièvre' + (tC != null ? ' ' + R.nbFr(tC) + ' °C' : '') + (d.fievreNote ? ' (' + d.fievreNote + ')' : ''));
        if ((d.perineal || []).length) L.push('Périnéal : ' + lib(CL.perineal, d.perineal).join(', ') + (d.cutaneNote ? ' (' + d.cutaneNote + ')' : '')); else if (d.cutaneNote) L.push('Cutané : ' + d.cutaneNote);
        if (R.pubertePediatrique(d)) L.push('Puberté : ' + R.pubertePediatrique(d));
        if (d.remarques) L.push(d.remarques); return L.join(' · '); };
      const cat = r => (R.CATS_REPORT || {})[r.categorie] || '';
      /* traces : reports avec nouvelle date, absences, corrections (« Modifier ») — une séance supprimée ne laisse pas de trace */
      const traces = c => { const L = [];
        (c.reports || []).filter(r => r && r.vers && r.vers !== r.de).forEach(r => L.push(`Reportée du ${fd(r.de)} au ${fd(r.vers)}${r.motif ? ' — ' + esc(r.motif) : cat(r) ? ' — ' + esc(cat(r)) : ''}`));
        if (stA(c) !== 'manquee') (c.absences || []).forEach(a => a && L.push(`${nonVenu} le ${fd(a.date)}${a.motif ? ' — ' + esc(a.motif) : ''}`));
        const corr = R.correctionsTexte ? R.correctionsTexte(c) : ''; if (corr) L.push(esc(corr));
        return L.length ? `<div class="ca4-trace">${L.join('<br>')}</div>` : ''; };
      const enAttente = c => susp && c.statut === 'prevue' && c.datePrevue >= t;
      const doseNette = s => String(s || '').replace(/\s*\((optimisation|modifi[ée]e?)[^)]*\)/gi, '').replace(/\s*\(\d+\s*(flacons?|fl\.?|unités?|u\.?)\)/gi, '').replace(/\s*→\s*poids à renseigner/i, '').trim();
      const flTxt = (c, n, util) => !n ? '' : c.voie === 'IV' ? `${n} fl.${util ? (n > 1 ? ' utilisés' : ' utilisé') : ''}` : n < 2 ? '' : `${R.pluriel(n, 'unité')}${util ? ' utilisées' : ''}`; /* injection : nombre d'unités seulement s'il y en a plusieurs */
      const doseCell = c => { /* réalisée : dose donnée (écart avec la prescription) ; à venir : prescription (mg/kg calculés le jour même) ; manquée ou en attente : rien */
        if (stA(c) === 'manquee' || c.statut === 'annulee' || enAttente(c)) return '';
        if (c.statut === 'realisee') { const fl = R.flaconsCure(c), util = c.flaconsUtilises != null && c.flaconsUtilises !== '';
          const ecart = R.ecartDose(p, c) ? ` <span class="ca4-ecart">— ${esc(R.ecartDose(p, c))}</span>` : ''; /* mg/kg : écart en mg/kg seulement (R.ecartDose), jamais les mg planifiés sur un ancien poids */
          return `${nombre(c.dose) ? nb(c.dose) + ' mg' : esc(doseNette(c.doseTexte))}${ecart}${flTxt(c, fl, util) ? ` <span class="ca4-mut">· ${flTxt(c, fl, util)}</span>` : ''}`; }
        const mk = R.mgkgDe(p, c); if (mk) return `${nb(mk)} mg/kg`;
        const txt = nombre(c.dose) ? nb(c.dose) + ' mg' : esc(doseNette(c.doseTexte)); return /poids/i.test(txt) ? 'selon le poids du jour' : `${txt}${nombre(c.dose) && flTxt(c, +c.flacons || 0) ? ` <span class="ca4-mut">· ${flTxt(c, +c.flacons || 0)}</span>` : ''}`; };
      /* statuts colorés à l'impression couleur (couloir @couleur) : st-ok ✓ fait, st-af à faire ou en retard, st-al alerte (réaction, non venu) — toujours avec un symbole ou un mot */
      const faitCure = c => c.statut === 'realisee' ? `<span class="st-ok">✓ ${fd(c.dateReelle)}</span>` : stA(c) === 'manquee' ? '<span class="st-al">✗</span>' : enAttente(c) || c.statut === 'annulee' ? '—' : c.statut === 'prevue' && c.datePrevue < t && !arrete ? '<span class="st-af">☐</span>' : '☐';
      const remCure = (c, avecPoidsLot) => { let h = '';
        if (c.statut === 'realisee') { const tol = String(c.tolerance || ''), an = anomalies(c);
          h = [avecPoidsLot && c.poids ? nb(c.poids) + ' kg' : '', avecPoidsLot ? mesures(c) : '', avecPoidsLot && c.lot ? 'lot ' + esc(c.lot) : '', tol ? (R.estReaction(tol) ? `<span class="st-al"><b>⚠ ${esc(tol)}</b></span>` : esc(tol)) : ''].filter(Boolean).join(' · ') + (an ? `<br><i>${esc(an)}</i>` : ''); }
        else if (stA(c) === 'manquee') { const ab = (c.absences || []).slice(-1)[0] || {}, m = ab.motif || (trA(c) ? c.motifAvantChg : c.motif); h = `<span class="st-al"><b>${nonVenu}</b></span> le ${fd(ab.date || c.dateManquee || c.datePrevue)}${m ? ' — ' + esc(m) : ''}${apresAnnA(c)}`; }
        else if (stA(c) === 'reportee') { const r = (c.reports || []).slice(-1)[0] || {}, m = trA(c) ? r.motif || c.motifAvantChg || '' : c.motif; h = `<b>Reportée</b>${r.date ? ' le ' + fd(r.date) : ''}${m ? ' — ' + esc(m) : ''}${trA(c) ? apresAnnA(c) : ' — <span class="st-af"><b>à reprogrammer</b></span>'}`; }
        else if (enAttente(c)) h = 'En attente : traitement suspendu';
        else if (c.statut === 'prevue' && c.datePrevue < t && !arrete) h = `<span class="st-af"><b>EN RETARD</b> depuis le ${fd(c.datePrevue)} — à saisir</span>`;
        return h + traces(c); };
      const visa = c => c.statut === 'realisee' ? [c.ide ? esc(R.userName(c.ide)) : '', c.validationPharma ? 'PUI ✓' : ''].filter(Boolean).join(' · ') : '';
      const plusieursDci = new Set(curesVis.map(c => dciDe(c.protocoleId || p.protocoleId))).size > 1;
      const etapeCycle = c => (c.cycle || 1) > 1 ? ` <span class="ca4-mut">(${esc(dciDe(c.protocoleId || p.protocoleId))})</span>` : '';
      const ligneCureSep = c => `<tr class="${c.statut === 'realisee' ? 'doc-done' : ''}"><td class="m">${esc(c.n)}</td><td>${esc(c.phase)} ${esc(c.label)}${etapeCycle(c)} <span class="ca4-mut">· ${esc(c.voie)}</span></td><td class="m">${fd(c.datePrevue)}</td><td class="m ca4-nw">${faitCure(c)}</td><td class="ca4-nw">${poidsCol(c)}</td><td>${doseCell(c)}</td><td class="m">${c.statut === 'realisee' ? esc(c.lot || '') : ''}</td><td class="ca4-rem">${remCure(c, false)}</td><td class="ca4-visa">${visa(c)}</td></tr>`;
      const ligneCure = c => `<tr class="${c.statut === 'realisee' ? 'doc-done' : ''}"><td class="m">${fd(c.datePrevue)}${c.heure && c.voie === 'IV' ? '<br><span class="ca4-mut">' + esc(c.heure) + '</span>' : ''}</td><td><b>Séance</b> ${esc(c.label)} <span class="ca4-mut">· ${esc([(c.phase || '').toLowerCase(), c.voie, plusieursDci ? dciDe(c.protocoleId || p.protocoleId) : ''].filter(Boolean).join(' · '))}</span></td><td>${doseCell(c)}</td><td class="m ca4-nw">${faitCure(c)}</td><td class="ca4-rem">${remCure(c, true)}</td><td class="ca4-visa">${visa(c)}</td></tr>`;
      /* ---- contrôles : taux résiduel avant la séance du même jour, retards, contrôle annulé non refait « à reprogrammer » ---- */
      const { isTdm, seanceDuJour, molCtrl, cibleCtrl, libCtrl, aReprog, faitCtrl, noteCtrl, resCtrl, remCtrl, avantTxt, horsTdm, parCtrl } = R.ctrlDoc(p, curesVis);
      const ech = surv.filter(x => x.mode === 'echeance' && (x.statut !== 'annulee' || aReprog(x))).sort((a, b) => String(a.echeance || '').localeCompare(String(b.echeance || '')));
      const ligneCtrl = s => `<tr class="${s.statut === 'faite' ? 'doc-done' : ''}"><td class="m">${fd(s.echeance)}</td><td><b>Contrôle</b> ${esc(libCtrl(s))}${avantTxt(s)}<br><span class="ca4-mut">${esc([s.cat, R.libelleControle(s.jour || 0), cibleCtrl(s) ? 'cible ' + cibleCtrl(s) : ''].filter(Boolean).join(' · '))}</span></td><td></td><td class="m ca4-nw">${faitCtrl(s)}</td><td class="ca4-rem${horsTdm(s) ? ' tdm-hors' : ''}">${remCtrl(s)}</td><td class="ca4-visa">${parCtrl(s)}</td></tr>`;
      const ligneCtrlSep = s => `<tr class="${s.statut === 'faite' ? 'doc-done' : ''}"><td>${esc(libCtrl(s))}${avantTxt(s)}${cibleCtrl(s) ? `<br><span class="ca4-mut">Cible : ${esc(cibleCtrl(s))}</span>` : ''}</td><td class="m">${fd(s.echeance)} (${esc(R.libelleControle(s.jour || 0))})</td><td class="m ca4-nw">${faitCtrl(s)}</td><td class="ca4-rem${horsTdm(s) ? ' tdm-hors' : ''}">${remCtrl(s)}</td><td class="ca4-visa">${parCtrl(s)}</td></tr>`;
      const ligneEv = (e, cols) => `<tr class="ca4-ev"><td colspan="${cols}"><span class="ca4-ev-d">${e.date ? fd(e.date) : 'Date inconnue'}</span> ▸ <b>${esc(evTexte(e))}</b></td></tr>`;
      /* chronologie : à date égale, événement, puis taux résiduel à prélever, puis séance, puis contrôles */
      const cle = (d, r, h) => String(d || '9999-99-99') + r + (h || '');
      const chrono = (fCure, cols, fCtrl) => [...curesVis.map(c => ({ k: cle(c.datePrevue, 2, c.heure), h: fCure(c) })), ...(fCtrl ? ech.map(s => ({ k: cle(s.echeance, isTdm(s) && seanceDuJour(s) ? 1 : 3), h: fCtrl(s) })) : []), ...evs.map(e => ({ k: cle(e.date, 0), h: ligneEv(e, cols) }))].sort((a, b) => a.k.localeCompare(b.k)).map(x => x.h).join('');
      /* ---- antécédents : un seul endroit (historique du traitement : cycles terminés dans Ryze et traitements antérieurs, motif une fois, remarques des séances antérieures) ---- */
      const retro = R.retroCycles(p), ryze = hist.filter(h => !h.retro).sort((a, b) => (a.cycle || 1) - (b.cycle || 1));
      const histVisible = retro.length > 0 || ryze.length > 1 || ryze.some(h => (h.modifications || []).length);
      const remRetro = h => { const grp = new Map(), autres = [];
        R.curesRetroDe(p, h.cycle).forEach(c => { const r = String(c.remarque || '').trim(), nom = esc(c.label || 'séance');
          if (c.statut === 'manquee') autres.push(`${nom} du ${fd(c.date)} non faite${r ? ' — ' + esc(r) : ''}`);
          else if (r && R.estReaction(r)) autres.push(`<span class="st-al"><b>⚠ ${nom} du ${fd(c.date)} : ${esc(r)}</b></span>`);
          else if (r) { const g = grp.get(r) || []; g.push(c.label || fd(c.date)); grp.set(r, g); } });
        return [...[...grp].map(([r, g]) => `${esc(r)} (${g.length > 4 ? R.pluriel(g.length, 'séance') : esc(g.join(', '))})`), ...autres]; };
      const ligneRetro = h => { const L = R.curesRetroDe(p, h.cycle), nF = L.filter(c => c.statut !== 'manquee').length, nM = L.length - nF;
        const nbS = h.mode === 'resume' ? (+h.nbSeances ? R.pluriel(+h.nbSeances, 'séance') : '') : L.length ? R.pluriel(nF, 'séance') + (nM ? ', ' + R.pluriel(nM, 'non faite', 'non faites') : '') : '', rem = remRetro(h);
        return `<tr><td class="m">ant.</td><td><b>${esc(dciDe(h.protocoleId))}</b>${h.specialite ? ' <span class="ca4-mut">(' + esc(h.specialite) + ')</span>' : ''}<br><span class="ca4-mut">saisie rétrospective${nbS ? ' · ' + esc(nbS) : ''}</span></td><td class="m">${fd(h.dateDebut)}</td><td class="m">—</td><td>${h.dateFin ? fd(h.dateFin) : 'fin non précisée'}</td><td class="ca4-rem">${[h.motifFin ? 'Arrêt : ' + esc(h.motifFin) : '', h.remarques ? '<i>' + esc(h.remarques) + '</i>' : '', rem.length ? 'Séances : ' + rem.join(' · ') : ''].filter(Boolean).join('<br>')}</td></tr>`; };
      const ligneRyze = (x, i) => { const prev = i ? ryze[i - 1] : null, mep = x.motif && !(prev && prev.motifFin && prev.motifFin === x.motif) ? x.motif : '', fin = x.dateFin || (arrete && i === ryze.length - 1 ? p.dateFin : '');
        return `<tr><td class="m">${esc(x.cycle || 1)}</td><td><b>${esc(dciDe(x.protocoleId))}</b>${x.specialite ? ' <span class="ca4-mut">(' + esc(x.specialite) + ')</span>' : ''}</td><td class="m">${fd(x.dateDebut)}</td><td class="m">${esc(x.planifieJusqua || '—')}</td><td>${fin ? `${fd(fin)}${x.arreteA ? ' — arrêté à ' + esc(x.arreteA) : ''}` : 'en cours'}</td><td class="ca4-rem">${[mep ? 'Mise en place : ' + esc(mep) : prev ? 'Relais de ' + esc(dciDe(prev.protocoleId)) : '', x.motifFin ? 'Arrêt : ' + esc(x.motifFin) : '', ...(x.modifications || []).map(m => fd(m.date) + ' — ' + esc(m.txt))].filter(Boolean).join('<br>')}</td></tr>`; };
      const histHTML = histVisible ? `<div class="doc-h2">Historique du traitement</div><table class="doc-table ca4-hist"><thead><tr><th>Cycle</th><th>Protocole</th><th>Début (J0)</th><th>Planifié jusqu’à</th><th>Fin / arrêt</th><th>Motif et modifications</th></tr></thead><tbody>${retro.map(ligneRetro).join('')}${ryze.map(ligneRyze).join('')}</tbody></table>` : '';
      const libre = (() => { const b = String(p.antecedentsBio || '').trim(); return b && !/^(—|Aucune biothérapie antérieure\.?)$/i.test(b) ? b : ''; })();
      const resumeCycle = h => `${dciDe(h.protocoleId)}${h.specialite ? ' (' + h.specialite + ')' : ''} du ${fd(h.dateDebut)}${h.dateFin ? ' au ' + fd(h.dateFin) : ''}`;
      const antL = [...retro.map(resumeCycle), ...ryze.filter(h => (h.cycle || 1) < (p.cycleCourant || 1)).map(resumeCycle), ...(libre ? [libre] : [])];
      const antHTML = antL.length ? esc(antL.join(' ; ')) + (histVisible && (retro.length || ryze.length > 1) ? ' <span class="ca4-mut">— motifs et détail : historique du traitement</span>' : '') : 'aucune';
      /* ---- prochaine séance : date, étape, dose sur le dernier poids, flacons, prémédication, durée, prélèvements avant ---- */
      const proHTML = (() => {
        if (susp || arrete) return '';
        const pro = cures.filter(c => c.statut === 'prevue' && c.datePrevue && c.datePrevue >= t).sort((a, b) => (a.datePrevue + (a.heure || '')).localeCompare(b.datePrevue + (b.heure || '')))[0]; if (!pro) return '';
        const prp = R.protoDeCure(p, pro) || pr, iv = pro.voie === 'IV', d = R.doseProchaine(p, pro), artP = R.article(d.articleId) || R.article(pro.articleId) || R.article(pro.phase === 'Entretien' && prp.articleEntretienId ? prp.articleEntretienId : prp.articleId);
        const nFl = d.dose > 0 && artP && +artP.unite > 0 ? Math.ceil(d.dose / artP.unite) : d.mgkg ? 0 : +pro.flacons || 0, premiere = !cures.some(c => (c.cycle || 1) === (pro.cycle || 1) && c.statut === 'realisee');
        const pm = R.premedicationEnCours(p), derDuree = (cures.filter(c => c.statut === 'realisee' && c.voie === pro.voie && (c.protocoleId || p.protocoleId) === (pro.protocoleId || p.protocoleId) && c.dateReelle && !vide(c.duree)).sort((a, b) => b.dateReelle.localeCompare(a.dateReelle))[0] || {}).duree;
        const memeJour = surv.filter(s => s.mode === 'echeance' && s.statut === 'prevue' && s.echeance === pro.datePrevue).sort((a, b) => isTdm(b) - isTdm(a));
        const L = [['Date', `<b>${esc(R.fmtDateLong(pro.datePrevue))}</b>${pro.heure && iv ? ' à <b>' + esc(pro.heure) + '</b>' : ''}${premiere ? ' — première séance' + ((pro.cycle || 1) > 1 ? ' de ' + esc(dciDe(pro.protocoleId)) : '') : ''}`],
          ['Étape', esc([pro.label, (pro.phase || '').toLowerCase(), iv ? 'perfusion IV' : pro.voie === 'SC' ? 'injection sous-cutanée à l’hôpital de jour' : pro.voie].filter(Boolean).join(', '))],
          ['Dose', d.texte ? `<b>${esc(d.texte)}</b>` : 'à préciser', true],
          nFl && artP && (iv || nFl > 1) ? [iv ? 'Flacons' : 'Unités', esc(`${iv ? nFl + ' fl.' : R.pluriel(nFl, 'unité')} de ${R.nbFr(artP.unite)} ${artP.uniteLib || 'mg'}`)] : null,
          ['Prémédication', pm ? esc(pm.texte) : 'aucune'],
          iv && !vide(prp.dureePerfusion) ? ['Durée', esc(prp.dureePerfusion) + (derDuree ? ` <span class="ca4-mut">· dernière séance : ${esc(derDuree)}</span>` : ''), true] : null,
          memeJour.length || parSeance.length ? ['Prélèvements', [...memeJour.map(s => isTdm(s) ? `<span class="st-af"><b>À PRÉLEVER AVANT la séance</b></span> : ${esc(libCtrl(s))}${cibleCtrl(s) ? ' — cible ' + esc(cibleCtrl(s)) : ''}` : `${esc(s.label)} <span class="ca4-mut">(contrôle prévu le même jour)</span>`), ...(parSeance.length ? [`À chaque séance (plan de surveillance) : ${esc(parSeance.join(', '))}`] : [])].join('<br>'), true] : null];
        return `<div class="ca4-pro"><div class="ca4-pro-t">Prochaine séance</div><div class="ca4-pro-l">${L.filter(Boolean).map(([k, v, large]) => `<div class="ca4-pro-r${large ? ' large' : ''}"><span class="ca4-pro-k">${k}</span><span class="ca4-pro-v">${v}</span></div>`).join('')}</div></div>`;
      })();
      /* ---- page 1 : patient, maladie, traitement (nom, IPP, sexe, âge et naissance : dans l'en-tête ; allergies, réactions, prémédication : dans « Statut et sécurité ») ---- */
      const poidsTxt = (() => { const i = R.poidsInitial(p), d = R.dernierPoids(p), L = []; if (d && i && d.poids !== i) L.push(`${nb(i)} kg à l’inclusion`, `${nb(d.poids)} kg le ${fd(d.date)}`); else if (i || (d && d.poids) || p.poids) L.push(`${nb(i || (d && d.poids) || p.poids)} kg`); if (!vide(p.taille)) L.push(`${nb(p.taille)} cm`); return L.join(' · ') || 'non renseignés'; })();
      /* schéma : jamais « poids à renseigner » ; sans poids, la dose en mg/kg est à calculer sur le poids du jour */
      const schema = (() => { try { if (!R.proto(p.protocoleId)) return ''; let s = R.schemaTexte(p); if (/poids à renseigner/.test(s) && pr.doseType !== 'palier' && (pr.entretien || {}).doseType !== 'palier') { const s1 = R.schemaTexte(Object.assign({}, p, { poids: 1, historiqueProtocoles: hist.map(h => Object.assign({}, h, { poids: 1 })) })); if (!/poids à renseigner/.test(s1)) s = s1.replace(/(\d+(?:,\d+)?) mg\/kg → \d+ mg/g, '$1 mg/kg (à calculer sur le poids du jour)'); } return s.replace(/poids à renseigner/g, 'dose selon le poids du jour'); } catch (e) { return ''; } })();
      const sev = R.sevTxt(p.paris), paris = R.parisCode(p.paris, p.pathologie), score = R.scoreTxt(p), atcd = R.atcdTxt(p);
      const art2 = pr.articleEntretienId && pr.articleEntretienId !== pr.articleId ? R.article(pr.articleEntretienId) : null, classeVoie = [pr.classe, pr.voie, art ? art.libelle + (art2 ? ' ; entretien : ' + art2.libelle : '') : ''].filter(v => !vide(v)).join(' · ');
      const avecIV = /IV/.test(pr.voie || ''), avecSC = curesVis.some(c => c.voie === 'SC') || /SC/.test(pr.voie || '');
      const chaqueSeance = `<div class="doc-h2">À chaque séance</div><ul class="doc-list ui ca4-chaque"><li>Examen clinique : poids, taille, puberté, syndrome digestif, douleur (articulaire ou abdominale), fièvre et température, signes cutanés et atteinte périnéale (abcès, fissure, fistule).</li><li>Tension artérielle et pouls avant l’administration ; recherche d’une infection en cours (fièvre, toux, brûlures urinaires, plaie)${p.sexe === 'F' && R.age(p.ddn) >= 12 ? ' ; grossesse éventuelle' : ''}.</li>${parSeance.length ? `<li>Plan de surveillance, à chaque séance : ${esc(parSeance.join(', '))}.</li>` : ''}${avecIV ? `<li>Perfusion : ${esc(pr.dureePerfusion)}. ${esc(pr.surveillancePerf)}</li>` : ''}${avecSC ? '<li>Injection sous-cutanée faite à l’hôpital de jour : site d’injection et lot notés à chaque séance.</li>' : ''}</ul>`;
      const vacc = (p.bilan || []).find(b => b.id === 'pni');
      const bilanHTML = `<div class="doc-h2">Bilan pré-biothérapie</div>${R.bilanPreRetenirDoc(p)}
        <table class="doc-table ca4-bilan"><thead><tr><th>Examen</th><th>Résultat</th><th>Date</th><th>Examen</th><th>Résultat</th><th>Date</th></tr></thead><tbody>${(() => { const court = l => l.split(' (')[0].split(' :')[0]; const rows = R.bilanDefs(p.bilan || []).map(c => ({ c, b: (p.bilan || []).find(x => x.id === c.id) })).filter(x => x.b && x.b.statut !== 'na').map(({ c, b }) => { const an = b.statut === 'fait_anormal' && !R.estEtatReference(c.id); return [an ? '<b>' + esc(court(c.label)) + '</b>' : esc(court(c.label)), b.statut === 'attente' ? `<span class="st-af">${b.date ? esc(R.bilanDemandeTxt(b)) : 'en attente'}</span>` : b.statut === 'fait_anormal' ? (an ? '<b>anormal</b>' : 'fait') : 'normal', b.date ? R.fmtDate(b.date) : '']; }); /* état de départ (endoscopie de référence…) : « fait », comme le relevé des bilans et le compte rendu */ let h = ''; for (let i = 0; i < rows.length; i += 2) { const a = rows[i], b = rows[i + 1] || ['', '', '']; h += `<tr><td>${a[0]}</td><td>${a[1]}</td><td class="m">${a[2]}</td><td>${b[0]}</td><td>${b[1]}</td><td class="m">${b[2]}</td></tr>`; } return h; })()}</tbody></table>
        ${(() => { const com = R.bilanDefs(p.bilan || []).map(c => ({ c, b: (p.bilan || []).find(x => x.id === c.id) })).filter(x => x.b && x.b.statut !== 'na' && x.c.id !== 'pni' && (x.b.commentaire || (x.b.statut === 'fait_anormal' && !R.estEtatReference(x.c.id)))); const an = b => b.statut === 'fait_anormal' && !R.estEtatReference(b.id); return com.length ? `<p class="ui ca4-note"><b>Résultats et commentaires :</b> ${com.map(({ c, b }) => `${an(b) ? '<b>' : ''}${esc(c.label.split(' (')[0].split(' :')[0])}${an(b) ? ' (anormal)</b>' : ''}${b.commentaire ? ' : ' + esc(b.commentaire) : ''}`).join(' · ')}</p>` : ''; })()}
        <p class="ui ca4-note"><b>Vaccinations :</b> ${esc(vacc && R.bilanFait(vacc) ? 'vacciné selon le PNI' + (vacc.commentaire ? ' — ' + vacc.commentaire : '') : vacc && vacc.commentaire ? vacc.commentaire : 'statut PNI à compléter')} — vaccins vivants atténués (ROR, varicelle, BCG, fièvre jaune) contre-indiqués pendant le traitement et après l’arrêt, pendant un délai propre à chaque molécule ; grippe chaque année et pneumocoque recommandés.</p>`;
      /* ---- notes de suivi (onglet Notes) : chaque note en entier — date · auteur (· épinglée le … par … · modifiée le … par …), titre et texte échappés, retours à la ligne gardés (.ca4-note-x) ---- */
      const noteLi = (n, epingle) => { const x = R.noteDocInfos(n, { epingle }); return `<li><div class="ca4-note-m"><b>${esc(x.date)}</b>${x.auteur ? ' · ' + esc(x.auteur) : ''}${x.mentions.length ? ` <span class="ca4-mut">· ${esc(x.mentions.join(' · '))}</span>` : ''}</div><div class="ca4-note-x">${x.titre ? `<b>${esc(x.titre)}</b>${x.texte ? ' — ' : ''}` : ''}${esc(x.texte)}</div></li>`; };
      /* notes épinglées : bloc de la page 1, sous « À faire » (en tête de page 2 si la page 1 ne tient plus sur une feuille) ; rien sans note épinglée */
      const epL = R.notesEpingleesDoc(p), epHTML = epL.length ? `<div class="ca4-epingles"><div class="ca4-epingles-t">${R.pluriel(epL.length, 'Note épinglée', 'Notes épinglées', true)}</div><ul class="ca4-notes">${epL.map(n => noteLi(n, true)).join('')}</ul></div>` : '';
      /* observations : notes non épinglées des 12 derniers mois (8 au plus, les plus récentes d'abord ; notes de l'équipe et notes écrites par l'application, sans exclusion — M3b), puis le cadre à remplir à la main et les signatures */
      const rec = R.notesRecentesDoc(p, { mois: 12, max: 8 });
      const sign = `<div class="doc-sign"><div>Médecin référent<br><span style="color:#5F6E69">${esc(R.userName(p.medecinId))}</span></div><div>Pharmacien — analyse et éducation</div><div>Infirmier(ère) — hôpital de jour</div></div>`;
      /* sans note : observations, cadre et signatures en un seul bloc (indivisible à l'impression, @carnet-a4) — jamais une feuille avec les seules signatures ;
         avec des notes : le bloc peut passer d'une feuille à l'autre entre deux notes, le cadre et les signatures restent ensemble avec la dernière note (.ca4-obs-fin) */
      const obs = rec.notes.length ? `<div class="ca4-obs avec-notes"><div class="doc-h2">Observations de l’équipe</div><p class="ui ca4-intro ca4-obs-intro">Notes de l’équipe des 12 derniers mois, les plus récentes d’abord${rec.total > rec.notes.length ? ` : ${rec.notes.length} sur ${rec.total}, les autres dans le dossier (onglet Notes)` : ''}.</p><ul class="ca4-notes ca4-obs-notes">${rec.notes.map(n => noteLi(n, false)).join('')}</ul><div class="ca4-obs-fin"><div class="doc-box" style="min-height:70px"></div>
        ${sign}</div></div>` : `<div class="ca4-obs"><div class="doc-h2">Observations de l’équipe</div>
        <div class="doc-box" style="min-height:70px"></div>
        ${sign}</div>`;
      const courbes = (() => { const depuis = R.addDays(t, -548); let cb = ''; try { cb = R.courbesDoc(p, { depuis, max: 9, cols: 3, garderHauteur: true }); } catch (e) { cb = ''; } return cb ? `<div class="doc-h2" style="margin-top:0">Évolution clinique et biologique (18 derniers mois)</div>${cb}<div class="doc-h2">Dernières valeurs</div>${R.tableDernieres(p, depuis)}` : ''; })();
      const mgkg = curesVis.some(c => c.statut !== 'realisee' && R.mgkgDe(p, c));
      /* pages : 1 = synthèse d'une feuille ; 2 = séances (et contrôles), à chaque séance, bilan pré-biothérapie, observations ; 3 = courbes — pages suivies sans feuille à moitié vide entre séances et contrôles */
      /* page 1 = une feuille : haut (en-tête, statut et sécurité, à faire), notes épinglées, bas (prochaine séance, patient et maladie, traitement, pied) */
      const p1Haut = `${band1}
        ${R.blocStatutSecurite(p)}${R.blocAFaire(p, { pour: 'soignant' })}`, p1Bas = `${proHTML}
        <div class="doc-h2">Patient et maladie</div>
        ${kv([['Téléphone', R.telHTML(p.tel)], ['Poids / taille', poidsTxt], ['Maladie', `${esc(patho)}${paris ? ' · Paris ' + esc(paris) : ''}${sev ? ' · ' + esc(sev) : ''}`], score ? ['Score d’activité', esc(score)] : null, atcd ? ['Antécédent familial de MICI', esc(atcd)] : null, !vide(p.consanguinite) ? ['Consanguinité', esc(R.consangTxt(p))] : null, p.dateDiag ? ['Diagnostic', R.fmtDate(p.dateDiag, { month: 'long', year: 'numeric' })] : null, ['Médecin référent', esc(R.userName(p.medecinId))]])}
        <div class="doc-h2">Traitement</div>
        ${kv([['Biothérapie', `${esc(dci)}${!vide(p.specialite) ? ' (' + esc(p.specialite) + ')' : ''}`], ['Traitements associés', vide(p.traitementsAssocies) ? 'aucun' : esc(p.traitementsAssocies)], classeVoie ? ['Classe · voie · présentation', esc(classeVoie), true] : null, ['Schéma', `${esc(schema)}${(p.cycleCourant || 1) > 1 ? ` <span class="ui" style="font-weight:400">(cycle ${esc(p.cycleCourant)}, depuis le ${R.fmtDate(R.j0(p))})</span>` : ''}`, true], ['Biothérapies antérieures', antHTML, true]])}
        ${foot(1)}`;
      const page1 = ep => `<div class="carnet-page ca4">${p1Haut}${ep}${p1Bas}</div>`;
      /* bloc mobile : hauteur imprimée de la page 1 mesurée hors écran dans la géométrie du papier (A4, marges @page 12 et 14 mm, 14 mm de chaque côté : .ca4-mesure, @carnet-a4),
         avec les polices du poste ; au-delà de 268 mm (271 mm utiles moins 3 mm de marge de sécurité), les notes épinglées passent en tête de page 2. Sans document (null) : page 1 */
      const hauteurImp = html => { if (typeof document === 'undefined' || !document.body) return null; const m = document.createElement('div'); m.className = 'carnet-wrap ca4-mesure'; m.setAttribute('aria-hidden', 'true'); m.innerHTML = html; document.body.appendChild(m);
        try { const pg = m.querySelector('.carnet-page'); return pg ? pg.getBoundingClientRect().height * 25.4 / 96 : null; } catch (e) { return null; } finally { m.remove(); } };
      const epP1 = !!epHTML && (() => { const h = hauteurImp(page1(epHTML)); return h == null || h <= 268; })(), ep2 = epHTML && !epP1 ? epHTML : '';
      /* polices web encore en chargement : la mesure est refaite une fois chargées (nouveau rendu du carnet affiché) */
      if (epHTML && typeof document !== 'undefined' && document.fonts && document.fonts.status === 'loading' && !R.ui.ca4Polices) { R.ui.ca4Polices = true; document.fonts.ready.then(() => { R.ui.ca4Polices = false; if (((R.S || S).route || {}).page === 'carnet') R.render(); }); }
      const html = `<div class="carnet-wrap">${R.identitePages(p)}
      ${page1(epP1 ? epHTML : '')}
      ${p.carnetMixte ? `<div class="carnet-page ca4">${band}${ep2}
        <div class="doc-h2"${ep2 ? '' : ' style="margin-top:0"'}>Planification du traitement — séances et contrôles</div>
        <p class="ui ca4-intro">Une seule chronologie : séances et contrôles dans l’ordre des dates (✓ fait, ☐ à faire). L’équipe note la date de réalisation, le résultat ou la tolérance, et vise.${mgkg ? ' Doses en mg/kg : calculées sur le poids du jour.' : ''} Objectifs STRIDE-II : disparition des symptômes, CRP normale, calprotectine < 250 µg/g, cicatrisation endoscopique à 6–12 mois.</p>
        ${histHTML}
        <table class="doc-table ca4-plan" style="margin-top:8px"><colgroup><col style="width:12%"><col style="width:26%"><col style="width:12%"><col style="width:13%"><col><col style="width:11%"></colgroup><thead><tr><th>Date prévue</th><th>Élément</th><th>Dose</th><th>Réalisé le</th><th>Résultat / tolérance / notes</th><th>Visa</th></tr></thead><tbody>${chrono(ligneCure, 6, ligneCtrl)}${Array.from({ length: Math.max(3, 14 - curesVis.length - ech.length) }, () => '<tr><td class="m">&nbsp;</td><td></td><td></td><td></td><td></td><td></td></tr>').join('')}</tbody></table>
        ${chaqueSeance}${bilanHTML}${obs}
        ${foot(2)}</div>` : `<div class="carnet-page ca4">${band}${ep2}
        <div class="doc-h2"${ep2 ? '' : ' style="margin-top:0"'}>Tableau des séances — ${esc(dci)}</div>${histHTML}
        <p class="ui ca4-intro">✓ fait, ☐ à faire. Le numéro de lot et le visa de l’IDE sont reportés à chaque administration.${mgkg ? ' Doses en mg/kg : calculées sur le poids du jour.' : ''}</p>
        <table class="doc-table ca4-seances"><colgroup><col style="width:4%"><col style="width:13%"><col style="width:11%"><col style="width:13%"><col style="width:7%"><col style="width:12%"><col style="width:10%"><col><col style="width:9%"></colgroup><thead><tr><th>N°</th><th>Étape</th><th>Prévue le</th><th>Réalisée le</th><th>Poids</th><th>Dose</th><th>Lot</th><th>Tolérance / remarques</th><th>Visa IDE · PUI</th></tr></thead><tbody>
        ${chrono(ligneCureSep, 9)}
        ${Array.from({ length: Math.max(3, 18 - curesVis.length) }, () => '<tr><td class="m">&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>').join('')}</tbody></table>
        <div class="doc-h2">Calendrier des contrôles</div>
        <p class="ui ca4-intro">Objectifs du traitement (STRIDE-II) : disparition des symptômes, CRP normale, calprotectine fécale < 250 µg/g, cicatrisation endoscopique à 6–12 mois.</p>
        <table class="doc-table ca4-ctrl"><colgroup><col style="width:25%"><col style="width:15%"><col style="width:13%"><col><col style="width:11%"></colgroup><thead><tr><th>Examen</th><th>Échéance</th><th>Réalisé le</th><th>Résultat</th><th>Visa</th></tr></thead><tbody>
        ${ech.map(ligneCtrlSep).join('')}
        ${Array.from({ length: Math.max(2, 14 - ech.length) }, () => '<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>').join('')}</tbody></table>
        ${chaqueSeance}${bilanHTML}${obs}
        ${foot(2)}</div>`}
      ${courbes ? `<div class="carnet-page ca4">${band}${courbes}${foot(3)}</div>` : ''}
      </div>`;
      /* numérotation réelle des pages (leur nombre dépend du type de carnet) */
      const total = (html.match(/class="carnet-page/g) || []).length; let num = 0;
      return html.replace(/Page \d+ \/ 4<\/span>/g, () => `Page ${++num} / ${total}</span>`);
  };


  /* ---------- Impressions ciblées : historique des bilans et contrôles, historique des séances ---------- */
  R.pages.impression = {
    render(params) {
      const p = R.patient(params.id); if (!p) return '<div class="empty">Dossier introuvable.</div>';
      const quoi = params.quoi === 'seances' || params.quoi === 'planification' ? params.quoi : 'bilans'; const mois = params.mois == null ? 12 : +params.mois;
      const avenir = quoi === 'planification' && params.avenir == null ? true : !!params.avenir; /* planification : ce qui est à venir est imprimé par défaut */
      const depuis = mois ? R.addDays(R.today(), -Math.round(mois * 30.44)) : null; const lien = o => R.params(Object.assign({ id: p.id, quoi, mois, avenir }, o));
      const opts = [[3, '3 mois'], [6, '6 mois'], [12, '12 mois'], [24, '24 mois'], [0, 'Tout']];
      return `<div class="row between no-print mb16" style="flex-wrap:wrap;gap:8px"><button class="btn" data-go="patient" data-params='${R.params({ id: p.id, tab: quoi === 'bilans' ? 'bilans' : (p.carnetMixte ? 'plan' : 'cures') })}'>${R.icon('back')}Retour au dossier</button>
        <div class="row" style="gap:6px;flex-wrap:wrap"><span class="small muted">Période</span>${opts.map(o => `<button type="button" class="btn sm${mois === o[0] ? ' primary' : ''}" data-go="impression" data-params='${lien({ mois: o[0] })}'>${o[1]}</button>`).join('')}
        <label class="check" style="padding:5px 9px"><input type="checkbox" data-go="impression" data-params='${lien({ avenir: !avenir })}'${avenir ? ' checked' : ''}> ${quoi === 'seances' ? 'inclure les séances à venir' : quoi === 'planification' ? 'inclure ce qui est à venir' : 'inclure les contrôles prévus au-delà de 3 mois'}</label>
        ${R.boutonsDoc()}</div></div>${quoi === 'bilans' ? R.impressionBilans(p, depuis, mois, avenir) : quoi === 'planification' ? R.impressionPlanification(p, depuis, mois, avenir) : R.impressionSeances(p, depuis, mois, avenir)}`;
    }
  };
  /* ---------- Impressions des séances et des bilans : outils communs ---------- */
  const fdI = d => R.fmtDate(d), nbI = v => esc(R.nbFr(v)), videI = v => v == null || String(v).trim() === '' || String(v).trim() === '—', nombreI = v => v != null && v !== '' && !isNaN(+v);
  const dciI = id => String((R.proto(id) || {}).dci || '').split(' — ')[0];
  const virguleI = s => String(s == null ? '' : s).replace(/(\d)\.(\d)/g, '$1,$2'); /* virgule décimale dans un texte saisi (« Hb 12.8 g/dL » → « Hb 12,8 g/dL ») */
  const periodeImpr = (depuis, mois) => depuis ? `du ${fdI(depuis)} au ${fdI(R.today())}${mois ? ` (${R.pluriel(mois, 'dernier mois', 'derniers mois')})` : ''}` : 'depuis le début du suivi';
  const sousTitreImpr = p => [((R.PATHOS[p.pathologie] || {}).label || ''), dciI(p.protocoleId)].filter(Boolean).join(' — ');
  const piedImpr = p => `<div class="doc-foot"><span>${esc(R.nomComplet(p))} — document médical confidentiel</span><span></span></div>`;
  const ageImpr = p => { const a = R.age(p && p.ddn); return typeof a === 'number' && !isNaN(a) ? a : null; };

  /* ---------- Impression des séances : une ligne par séance, événements du traitement, statut et sécurité en tête ----------
     colonnes Date · Séance · Dose · Poids · Lot · Tolérance · Statut · IDE ; séparateur par cycle et par phase ; séances annulées ou mises en attente automatiquement remplacées par une ligne d'événement (non comptées comme annulations) */
  R.impressionSeances = (p, depuis, mois, avenir, o) => {
    if (!p) return ''; depuis = typeof depuis === 'string' ? depuis : null; /* appel direct sans période (tests, anciens appels) : tout le suivi */
    o = o || {}; /* o.titre : titre du document ; o.controles(fin) : section ajoutée après les séances, qui garde la signature et le pied (fin) avec ses dernières lignes (impression de la planification) */
    const t = R.today(), cures = p.cures || [], susp = p.statut === 'suspendu', arrete = p.statut === 'termine', nonVenu = p.sexe === 'F' ? 'Non venue' : 'Non venu', cycleCour = p.cycleCourant || 1;
    const couverteSusp = c => susp && c.statut === 'reportee' && !videI(p.motifSuspension) && c.motif === p.motifSuspension; /* report « à la main » au motif de la suspension en cours : couvert par la ligne de suspension (comme R.blocAFaire et le carnet) */
    /* séance annulée par l'arrêt ou le relais APRÈS une absence ou un report saisis par l'équipe : gardée avec son état d'avant (st), jamais comptée comme annulation automatique */
    const tr = c => R.traceAvantAnnulation(c), st = c => tr(c) || c.statut, auto = c => (R.annulationAuto(c) && !tr(c)) || couverteSusp(c);
    const apresAnn = c => tr(c) ? `<div class="impr-mut">séance annulée ensuite (${/^Arrêt du traitement/.test(c.motif || '') ? 'arrêt du traitement' : 'changement de protocole'})</div>` : '';
    const derAbs = c => (c.absences || []).filter(Boolean).slice(-1)[0] || {}, derRep = c => (c.reports || []).filter(Boolean).slice(-1)[0] || {};
    const dateDe = c => c.statut === 'realisee' ? c.dateReelle || c.datePrevue : st(c) === 'manquee' ? derAbs(c).date || c.dateManquee || c.datePrevue : c.datePrevue;
    const dateAction = c => { const d = dateDe(c); if (st(c) !== 'annulee' && st(c) !== 'reportee') return d; const a = c.annuleLe || derRep(c).date; return a && (!d || a < d) ? a : d; }; /* séance annulée ou reportée à l'avance : comptée à la date de la décision */
    const dans = d => !!d && (!depuis || d >= depuis) && d <= t;
    const passees = cures.filter(c => !auto(c) && (c.statut === 'prevue' ? dans(c.datePrevue) && c.datePrevue < t : dans(dateAction(c))));
    const faites = passees.filter(c => c.statut === 'realisee').sort((a, b) => String(a.dateReelle).localeCompare(String(b.dateReelle)));
    /* à venir (case cochée) : toutes les séances prévues, comme avant (la durée imprimée relève de la question Q6, non tranchée) ; rien si le traitement est suspendu ou arrêté ; aucune séance faite : la première séance prévue seulement */
    const futures = susp || arrete ? [] : cures.filter(c => c.statut === 'prevue' && c.datePrevue && c.datePrevue >= t).sort((a, b) => (a.datePrevue + (a.heure || '')).localeCompare(b.datePrevue + (b.heure || '')));
    const premiere = !cures.some(c => (c.cycle || 1) === cycleCour && c.statut === 'realisee') ? futures[0] || null : null;
    const avenirL = avenir && !premiere ? futures : [];
    const evs = R.evenementsTraitement(p).filter(e => e.type !== 'debut' && (e.date ? dans(e.date) : !depuis));
    /* prémédication : écrite une fois en tête quand elle est la même à chaque séance (depuis le début de la période ou depuis une date) ; sinon dans chaque ligne */
    const pmDe = c => { const v = String(c.premedication || '').trim(); return !v || /^aucune$/i.test(v) ? '' : v; };
    const pmTete = (() => { const v = faites.map(pmDe); if (!v.length || v.every(x => !x)) return null; const der = v[v.length - 1]; if (!der) return false; let k = v.length - 1; while (k > 0 && v[k - 1] === der) k--; return v.slice(0, k).some(Boolean) ? false : { texte: der, depuis: k > 0 ? faites[k] : null }; })();
    /* mot juste selon la voie : perfusion (IV), injection (SC) */
    const voies = new Set((faites.length ? faites : cures.filter(c => (c.cycle || 1) === cycleCour)).map(c => c.voie)), reacMot = voies.has('IV') && voies.has('SC') ? 'à la perfusion ou à l’injection' : voies.has('SC') ? 'à l’injection' : 'à la perfusion';
    /* ---- synthèse : compteurs à zéro masqués ---- */
    const reactions = faites.filter(c => R.estReaction(c.tolerance)), reacAnt = R.reactionsAnterieures(p).length;
    const absences = cures.filter(c => !auto(c)).reduce((n, c) => n + (c.absences || []).filter(a => a && dans(a.date)).length + (st(c) === 'manquee' && !(c.absences || []).length && dans(dateDe(c)) ? 1 : 0), 0);
    const decalages = cures.filter(c => !auto(c)).reduce((n, c) => n + (c.reports || []).filter(r => r && r.vers && r.de && r.vers !== r.de && dans(r.date || r.de)).length, 0);
    const nAnnul = passees.filter(c => c.statut === 'annulee' && !tr(c)).length, nRep = passees.filter(c => c.statut === 'reportee').length, nSaisir = passees.filter(c => c.statut === 'prevue').length;
    const jours = n => R.pluriel(n, 'jour'), duree = n => n % 7 ? jours(n) : R.pluriel(n / 7, 'semaine');
    const interTxt = (() => { const ent = faites.filter(c => c.phase === 'Entretien' && c.dateReelle), cyc = ent.length ? (ent[ent.length - 1].cycle || 1) : null; if (cyc == null) return ''; const L = ent.filter(c => (c.cycle || 1) === cyc); if (L.length < 2) return '';
      const iv = L.slice(1).map((c, i) => ({ j: R.diffDays(L[i].dateReelle, c.dateReelle), a: L[i], b: c })).filter(x => x.j > 0); if (!iv.length) return ''; const moy = Math.round(iv.reduce((s, x) => s + x.j, 0) / iv.length), max = iv.reduce((m, x) => x.j > m.j ? x : m, iv[0]);
      let prevu = null; try { if (cyc === cycleCour) { const a = R.schemaPatient(p).actuel; prevu = (a && +a.intervalleJours) || null; } if (!prevu) { const h = (p.historiqueProtocoles || []).find(x => (x.cycle || 1) === cyc) || {}; prevu = +h.intervalle || +(((R.proto(h.protocoleId || p.protocoleId) || {}).entretien || {}).intervalleJours) || null; } } catch (e) { prevu = null; }
      return `Entretien : intervalle prévu ${prevu ? duree(prevu) : 'non précisé'}, réel ${jours(moy)}${iv.length > 1 ? ' en moyenne' : ''}${iv.length > 1 && max.j !== moy ? `, plus long ${jours(max.j)} (${esc(max.a.label || '')} → ${esc(max.b.label || '')})` : ''}`; })();
    const mk = faites.filter(c => R.mgkgDe(p, c) && +c.poids > 0 && +c.dose > 0).map(c => +c.dose / +c.poids), mkTxt = mk.length ? `dose moyenne reçue ${esc(R.nbFr(mk.reduce((a, b) => a + b, 0) / mk.length, 1))} mg/kg` : ''; /* seulement pour les protocoles dosés en mg/kg */
    const parts = [faites.length ? `<b>${R.pluriel(faites.length, 'séance réalisée', 'séances réalisées')}</b>` : 'aucune séance réalisée', absences ? R.pluriel(absences, 'absence') : '', decalages ? R.pluriel(decalages, 'séance décalée', 'séances décalées') : '', nRep ? R.pluriel(nRep, 'séance reportée non reprogrammée', 'séances reportées non reprogrammées') : '', nAnnul ? R.pluriel(nAnnul, 'annulation') : '', nSaisir ? `<span class="st-af"><b>${R.pluriel(nSaisir, 'séance à saisir', 'séances à saisir')}</b></span>` : '',
      reactions.length ? `<span class="st-al"><b>⚠ ${R.pluriel(reactions.length, 'réaction ' + reacMot, 'réactions ' + reacMot)}</b></span>` : faites.length ? `aucune réaction ${reacMot} sur la période${reacAnt ? ' (réaction antérieure : voir « Statut et sécurité »)' : ''}` : ''].filter(Boolean);
    const pmLigne = pmTete ? `<div><b>Prémédication :</b> ${esc(pmTete.texte)} — à chaque séance ${pmTete.depuis ? `depuis le ${fdI(pmTete.depuis.dateReelle)} (${esc(pmTete.depuis.label || '')})` : 'de la période'}</div>` : '';
    const synth = `<div class="doc-box impr-synth"><div><b>Période :</b> ${periodeImpr(depuis, mois)} — ${parts.join(' · ')}.</div>${interTxt || mkTxt ? `<div>${(s => s.charAt(0).toUpperCase() + s.slice(1))([interTxt, mkTxt].filter(Boolean).join(' · '))}.</div>` : ''}${pmLigne}</div>`;
    /* ---- cellules ---- */
    const doseNette = s => String(s || '').replace(/\s*\((optimisation|modifi[ée]e?)[^)]*\)/gi, '').replace(/\s*\(\d+\s*(flacons?|fl\.?|unités?|u\.?)\)/gi, '').replace(/\s*→\s*poids à renseigner/i, '').trim();
    const flTxt = c => { const n = R.flaconsCure(c); if (!n) return ''; const prc = R.protoDeCure(p, c) || {}, art = R.article(c.articleId) || R.article(c.phase === 'Entretien' && prc.articleEntretienId ? prc.articleEntretienId : prc.articleId); const u = art && +art.unite > 0 && (!art.voie || art.voie === c.voie) ? ` × ${R.nbFr(art.unite)} ${art.uniteLib || 'mg'}` : ''; return c.voie === 'IV' ? `${n} fl.${u}` : n >= 2 ? (u ? `${n}${u}` : R.pluriel(n, 'unité')) : ''; };
    const doseCell = c => {
      if (c.statut === 'realisee') { const ecart = R.ecartDose(p, c), mgTxt = (/→\s*([\d.,]+)\s*mg/.exec(c.doseTexte || '') || [])[1], coherent = !mgTxt || !nombreI(c.dose) || Math.abs(+mgTxt.replace(',', '.') - +c.dose) < 0.05; const base = (/mg\s*\/\s*kg/i.test(c.doseTexte || '') && coherent) || !nombreI(c.dose) ? virguleI(doseNette(c.doseTexte)) : `${R.nbFr(c.dose)} mg`; /* libellé « 5 mg/kg → 380 mg » quand il décrit bien la dose donnée */ const fl = flTxt(c); /* « 5 mg/kg → 380 mg » gardé ; écart en mg/kg pour une prescription en mg/kg (R.ecartDose) */
        return `${esc(base)}${ecart ? ` — <b>${esc(ecart)}</b>` : ''}${fl ? `<br><span class="impr-mut">${esc(fl)}</span>` : ''}`; }
      if (c.statut === 'prevue' && c.datePrevue >= t) { const m = R.mgkgDe(p, c); if (m) return `${nbI(m)} mg/kg`; const tx = nombreI(c.dose) ? `${R.nbFr(c.dose)} mg` : doseNette(c.doseTexte); return /poids/i.test(tx) ? 'selon le poids du jour' : esc(virguleI(tx)); }
      return ''; };
    const traces = c => { const L = []; /* reports avec nouvelle date, absences, corrections (« Modifier ») ; une séance supprimée ne laisse pas de trace */
      (c.reports || []).filter(r => r && r.vers && r.de && r.vers !== r.de).forEach(r => { const j = R.diffDays(r.de, r.vers), m = r.motif || ((R.CATS_REPORT || {})[r.categorie] || '').toLowerCase(); L.push(`décalée de ${j > 0 ? '+' : ''}${j} j${m ? ' (' + esc(m) + ')' : ''}`); });
      if (st(c) !== 'manquee') (c.absences || []).filter(a => a && a.date).forEach(a => L.push(`${nonVenu.toLowerCase()} le ${fdI(a.date)}${a.motif ? ' (' + esc(a.motif) + ')' : ''}`));
      const corr = R.correctionsTexte ? R.correctionsTexte(c) : ''; if (corr) L.push(esc(corr.replace(/(^|· )Corrigée le/g, '$1corrigée le')));
      return L.length ? `<div class="impr-trace">${L.join(' ; ')}</div>` : ''; };
    const tolCell = c => {
      if (c.statut === 'realisee') { const tol = String(c.tolerance || '').trim(), tC = R.num(c.constantes && c.constantes.temp) ?? (c.clinique && nombreI(c.clinique.temperature) ? +c.clinique.temperature : null);
        return [tol ? (R.estReaction(tol) ? `<span class="st-al"><b>⚠ ${esc(tol)}</b></span>` : esc(tol)) : '', tC != null && tC >= 38 ? `<span class="st-al"><b>T° ${nbI(tC)} °C</b></span>` : ''].filter(Boolean).join(' · ') + (pmTete === false && pmDe(c) ? `<div class="impr-mut">Prémédication : ${esc(pmDe(c))}</div>` : ''); }
      if (st(c) === 'manquee') { const m = derAbs(c).motif || (tr(c) ? c.motifAvantChg : c.motif); return (m ? esc(m) : '') + apresAnn(c); }
      if (tr(c)) { const r = derRep(c), m = r.motif || ((R.CATS_REPORT || {})[r.categorie] || '') || c.motifAvantChg || ''; return `${m ? esc(m) + ' — ' : ''}reportée, non reprogrammée${apresAnn(c)}`; }
      if (c.statut === 'reportee') return `${c.motif ? esc(c.motif) + ' — ' : ''}<span class="st-af"><b>non reprogrammée</b></span>`;
      if (c.statut === 'annulee') { const r = derRep(c), m = !r.vers && (r.categorie || r.motif) ? [(R.CATS_REPORT || {})[r.categorie] || '', r.motif || ''].filter(Boolean).join(' : ') : String(c.motif || '').replace(/^Annulée\s*/, ''); return esc(m); }
      return c.statut === 'prevue' && c.datePrevue < t ? 'séance passée non enregistrée' : ''; };
    const statutCell = c => c.statut === 'realisee' ? '<span class="st-ok">✓ Réalisée</span>' : st(c) === 'manquee' ? `<span class="st-al">✗ ${nonVenu}</span>` : st(c) === 'reportee' ? 'Reportée' : c.statut === 'annulee' ? 'Annulée' : c.statut === 'prevue' ? (c.datePrevue < t ? '<span class="st-af"><b>☐ À saisir</b></span>' : '☐ Prévue') : esc(c.statut || ''); /* statuts colorés à l'impression couleur (st-ok, st-af, st-al) */
    const ligne = c => { const fait = c.statut === 'realisee', reac = fait && R.estReaction(c.tolerance);
      return `<tr class="${fait ? 'impr-fait' : 'impr-non'}${reac ? ' impr-reac' : ''}"><td class="m">${fdI(dateDe(c))}</td><td><b>${esc(c.label || '')}</b></td><td>${doseCell(c)}</td><td class="m">${fait && +c.poids > 0 ? nbI(c.poids) : ''}</td><td class="m impr-lot">${fait ? (videI(c.lot) ? '<b class="impr-nn">non noté</b>' : esc(c.lot)) : ''}</td><td>${tolCell(c)}${traces(c)}</td><td>${statutCell(c)}</td><td>${fait ? (c.ide ? esc(R.userName(c.ide)) : '<i>non noté</i>') : ''}</td></tr>`; };
    const sepTxt = c => { const voie = c.voie === 'SC' ? 'injections sous-cutanées à l’hôpital de jour' : c.voie === 'IV' ? 'perfusions IV' : c.voie || ''; return [dciI(c.protocoleId || p.protocoleId), (c.phase || '').toLowerCase()].filter(Boolean).join(' — ') + (voie ? ' · ' + voie : ''); };
    const sep = txt => `<tr class="impr-sep"><td colspan="8">${txt}</td></tr>`;
    /* ---- lignes : séances et événements dans l'ordre chronologique (événement avant la séance du même jour), séparateur à chaque changement de cycle, de phase ou de voie ---- */
    const items = [...passees.map(c => ({ d: dateDe(c), c })), ...evs.map(e => ({ d: e.date || '9999-12-31', e }))].sort((a, b) => String(a.d).localeCompare(String(b.d)) || (a.e ? 0 : 1) - (b.e ? 0 : 1) || (a.c && b.c ? String(a.c.heure || '').localeCompare(String(b.c.heure || '')) || (a.c.n || 0) - (b.c.n || 0) : 0));
    const rows = []; let cle = null;
    items.forEach(x => { if (x.e) { rows.push(`<tr class="impr-ev"><td class="m">${x.e.date ? fdI(x.e.date) : ''}</td><td colspan="7"><b>▸ ${esc(x.e.texte)}</b></td></tr>`); return; } const k = `${x.c.cycle || 1}|${x.c.phase || ''}|${x.c.voie || ''}`; if (k !== cle) { rows.push(sep(esc(sepTxt(x.c)))); cle = k; } rows.push(ligne(x.c)); });
    if (avenirL.length) { rows.push(sep(`À venir — ${R.pluriel(avenirL.length, 'séance prévue', 'séances prévues')} (jusqu’au ${fdI(avenirL[avenirL.length - 1].datePrevue)})`)); cle = null; avenirL.forEach(c => { const k = `${c.cycle || 1}|${c.phase || ''}|${c.voie || ''}`; if (k !== cle) { rows.push(sep(esc(sepTxt(c)))); cle = k; } rows.push(ligne(c)); }); }
    const premiereTxt = premiere ? (() => { const d = R.doseProchaine(p, premiere), voie = premiere.voie === 'IV' ? 'perfusion IV' : premiere.voie === 'SC' ? 'injection sous-cutanée à l’hôpital de jour' : premiere.voie || ''; return `<p class="impr-premiere"><b>Première séance${(premiere.cycle || 1) > 1 ? ' de ' + esc(dciI(premiere.protocoleId || p.protocoleId)) : ''} prévue le ${fdI(premiere.datePrevue)}${premiere.heure ? ' à ' + esc(premiere.heure) : ''}</b> — ${esc([premiere.label, (premiere.phase || '').toLowerCase(), voie].filter(Boolean).join(', '))}${d.texte ? ' : ' + esc(d.texte) : ''}</p>`; })() : '';
    /* ---- tableau : les 3 dernières lignes restent avec la signature (jamais de signature seule sur une feuille) ---- */
    const colg = '<colgroup><col style="width:19mm"><col style="width:11mm"><col style="width:30mm"><col style="width:11mm"><col style="width:19mm"><col><col style="width:18mm"><col style="width:21mm"></colgroup>';
    const tete = '<thead><tr><th>Date</th><th>Séance</th><th>Dose</th><th>Poids (kg)</th><th>Lot</th><th>Tolérance · remarques</th><th>Statut</th><th>IDE</th></tr></thead>';
    const table = (L, avecTete) => L.length ? `<div class="impr-defil"><table class="doc-table impr-seances">${colg}${avecTete ? tete : ''}<tbody>${L.join('')}</tbody></table></div>` : '';
    const nFin = Math.min(3, rows.length), corps = rows.slice(0, rows.length - nFin), fin = rows.slice(rows.length - nFin);
    const sign = `<div class="doc-sign" style="grid-template-columns:1fr 1fr"><div>Visa<br><span style="color:#5F6E69">${esc(R.etab().hdj)}</span></div><div>Date et signature</div></div>`;
    const apres = typeof o.controles === 'function' ? o.controles(sign + piedImpr(p)) : ''; /* section suivante non vide : toutes les séances dans le tableau, la signature la suit */
    return `<div class="carnet-wrap impr">${R.identitePages(p)}<div class="carnet-page impr-s">${R.enteteDoc({ titre: o.titre || 'Historique des séances', sousTitre: sousTitreImpr(p), patient: p })}
      ${R.blocStatutSecurite(p)}${R.blocAFaire(p, { pour: 'soignant', jours: 90, max: 5 })}${synth}
      ${(() => { const L = R.retroCycles(p); return L.length ? `<div class="doc-h2">Traitements antérieurs <span class="ui" style="font-weight:400;color:#5F6E69">(saisie rétrospective)</span></div><div class="impr-defil"><table class="doc-table"><thead><tr><th>Traitement</th><th>Période</th><th>Séances</th><th>Arrêt</th></tr></thead><tbody>${L.map(h => `<tr><td><b>${esc((R.proto(h.protocoleId) || {}).dci || h.protocoleId)}</b>${h.specialite ? " (" + esc(h.specialite) + ")" : ""}</td><td class="m">${R.fmtDate(h.dateDebut)}${h.dateFin ? " → " + R.fmtDate(h.dateFin) : " — fin non précisée"}</td><td style="font-size:8.5pt">${h.mode === "resume" ? esc(String(h.nbSeances || "—")) + " (résumé)" : R.curesRetroDe(p, h.cycle).map(c => R.fmtDate(c.date) + (c.statut === "manquee" ? " (non faite)" : "") + (c.doseTexte ? " · " + esc(c.doseTexte) : "")).join("<br>") || "—"}</td><td style="font-size:8.5pt">${esc(h.motifFin || "")}${h.remarques ? "<br><i>" + esc(h.remarques) + "</i>" : ""}</td></tr>`).join("")}</tbody></table></div>` : ""; })()}
      <div class="doc-h2">Séances</div>${apres ? table(rows, true) : table(corps, true)}
      ${apres ? `${!rows.length && !premiere ? '<p class="impr-vide">Aucune séance sur cette période.</p>' : ''}${premiereTxt}${apres}` : `<div class="impr-fin">${table(fin, !corps.length)}${!rows.length && !premiere ? '<p class="impr-vide">Aucune séance sur cette période.</p>' : ''}${premiereTxt}${sign}${piedImpr(p)}</div>`}</div></div>`;
  };

  /* ---------- Contrôles et examens (impression de la planification) : contrôles faits dans la période, tous les contrôles prévus jusqu'à aujourd'hui (en retard compris), ceux d'après si « à venir » ;
     annulés automatiquement (relais, arrêt) exclus, annulés à la main gardés (« annulé », « à reprogrammer » selon le carnet) ; lignes et logique du carnet A4 (R.ctrlDoc) ; rien sans contrôle
     fin : signature et pied gardés avec les 3 dernières lignes (jamais de signature seule sur une feuille) */
  R.impressionControles = (p, depuis, avenir, fin) => {
    if (!p) return ''; depuis = typeof depuis === 'string' ? depuis : null;
    const t = R.today(), surv = Array.isArray(p.surveillance) ? p.surveillance : [], C = R.ctrlDoc(p, p.cures || []);
    const dans = d => !!d && (!depuis || d >= depuis) && d <= t, apres = d => !d || d > t;
    const garde = s => { if (!s || s.mode !== 'echeance') return false;
      if (s.statut === 'faite') return dans(s.dateFaite || s.echeance) || (!s.dateFaite && !s.echeance && !depuis);
      if (s.statut === 'prevue') return (!!s.echeance && s.echeance <= t) || (avenir && apres(s.echeance));
      if (s.statut === 'annulee') { if (s.annuleAuto) return false; const d = s.annuleLe || s.echeance; return C.aReprog(s) || dans(d) || (avenir && apres(d)); }
      return false; };
    /* ordre chronologique : date prévue (contrôle fait en avance : date où il a été fait) ; la ligne « À venir » sépare ce qui tombe après aujourd'hui */
    const dateTri = s => { if (s.statut === 'annulee' && !avenir && s.annuleLe) return String(s.annuleLe); /* « à venir » décoché : un annulé se range à sa date d'annulation, jamais sous « À venir » */ const e = s.echeance || '', f = s.statut === 'faite' ? s.dateFaite || '' : ''; return String((f && (!e || f < e) ? f : e) || s.annuleLe || '9999-12-31'); };
    const L = surv.filter(garde).sort((a, b) => dateTri(a).localeCompare(dateTri(b)) || String(a.dateFaite || '').localeCompare(String(b.dateFaite || '')));
    if (!L.length) return '';
    const fd = d => d ? fdI(d) : '—';
    const ligne = s => { const fait = s.statut === 'faite', cib = C.cibleCtrl(s), mut = [s.cat || '', cib ? 'cible ' + cib : ''].filter(Boolean).join(' · ');
      return `<tr class="${fait ? 'impr-fait' : 'impr-non'}"><td class="m">${fd(s.echeance)}<br><span class="impr-mut">${esc(R.libelleControle(s.jour || 0))}</span></td><td><b>${esc(C.libCtrl(s))}</b>${C.avantTxt(s)}${mut ? `<div class="impr-mut">${esc(mut)}</div>` : ''}</td><td class="impr-fait-c">${C.faitPlanif(s)}</td><td class="impr-rem${C.horsTdm(s) ? ' tdm-hors' : ''}">${C.remCtrl(s, { planif: true })}</td><td>${C.parCtrl(s)}</td></tr>`; };
    const sep = txt => `<tr class="impr-sep"><td colspan="5">${txt}</td></tr>`;
    const passes = L.filter(s => dateTri(s) <= t), futurs = L.filter(s => dateTri(s) > t), prevF = futurs.filter(s => s.statut === 'prevue' && s.echeance);
    const rows = passes.map(ligne);
    if (futurs.length && passes.length) rows.push(sep(`À venir${prevF.length ? ` — ${R.pluriel(prevF.length, 'contrôle prévu', 'contrôles prévus')} (jusqu’au ${fdI(prevF[prevF.length - 1].echeance)})` : ''}`));
    futurs.forEach(s => rows.push(ligne(s)));
    const nFait = L.filter(s => s.statut === 'faite').length, nRet = L.filter(C.enRetard).length, nPrev = L.filter(s => s.statut === 'prevue').length - nRet, nAnn = L.filter(s => s.statut === 'annulee').length;
    const resume = [nFait ? R.pluriel(nFait, 'contrôle fait', 'contrôles faits') : '', nRet ? `<span class="st-af"><b>${R.pluriel(nRet, 'contrôle en retard', 'contrôles en retard')}</b></span>` : '', nPrev ? R.pluriel(nPrev, 'contrôle prévu', 'contrôles prévus') : '', nAnn ? R.pluriel(nAnn, 'contrôle annulé', 'contrôles annulés') : ''].filter(Boolean).join(' · ');
    const colg = '<colgroup><col style="width:20mm"><col style="width:60mm"><col style="width:25mm"><col><col style="width:20mm"></colgroup>';
    const tete = '<thead><tr><th>Date prévue</th><th>Contrôle</th><th>Fait</th><th>Résultat · remarque</th><th>Visa</th></tr></thead>';
    const table = (R2, avecTete) => R2.length ? `<div class="impr-defil"><table class="doc-table impr-seances impr-ctrl">${colg}${avecTete ? tete : ''}<tbody>${R2.join('')}</tbody></table></div>` : '';
    const nFin = Math.min(3, rows.length), corps = rows.slice(0, rows.length - nFin), dern = rows.slice(rows.length - nFin);
    return `<div class="doc-h2 impr-ctrl-h">Contrôles et examens <span class="ui impr-ctrl-res">${resume}</span></div>${table(corps, true)}
      <div class="impr-fin">${table(dern, !corps.length)}${fin || ''}</div>`;
  };
  /* ---------- Planification complète (carnet unifié) : historique des séances, puis contrôles et examens, une seule signature ---------- */
  R.impressionPlanification = (p, depuis, mois, avenir) => R.impressionSeances(p, depuis, mois, avenir, { titre: 'Planification — séances et contrôles', controles: fin => R.impressionControles(p, depuis, avenir, fin) });

  /* ---------- Relevé des bilans et contrôles ----------
     en tête : maladie, traitement complet (posologie, optimisation, traitement associé, suspension), à faire sur 3 mois ; puis dernières valeurs (une fois chacune), au plus 6 courbes, résultats (unités dans les en-têtes, anomalies en gras), dosages (remarque du médecin avant la lecture automatique), endoscopies (score de référence → score actuel), examens cliniques avec un signe, bilan pré-biothérapie ; sections vides masquées */
  R.impressionBilans = (p, depuis, mois, avenir) => {
    if (!p) return ''; depuis = typeof depuis === 'string' ? depuis : null;
    const t = R.today(), surv = p.surveillance || [], enfant = (ageImpr(p) ?? 99) < 18, fin3 = R.addDays(t, 91);
    const dans = d => !!d && (!depuis || d >= depuis);
    const faits = surv.filter(s => s.statut === 'faite' && dans(s.dateFaite));
    const tdms = faits.filter(s => s.id === 'tdm').sort((a, b) => b.dateFaite.localeCompare(a.dateFaite));
    const autres = faits.filter(s => s.mode === 'echeance' && !R.estBio(s) && !R.estClin(s)).sort((a, b) => b.dateFaite.localeCompare(a.dateFaite));
    /* ---- maladie et traitement ---- */
    const paris = R.parisCode(p.paris, p.pathologie), st = R.statutTraitement(p), spec = videI(p.specialite) ? '' : ` (${p.specialite})`;
    const posologie = (() => { try { if (!R.proto(p.protocoleId)) return ''; let s = R.schemaTexte(p); s = s.replace(/(\d+(?:,\d+)?) mg\/kg → \d+(?:[.,]\d+)? mg/g, '$1 mg/kg').replace(/\s*→\s*poids à renseigner/g, '').replace(/poids à renseigner/g, 'dose selon le poids du jour'); if (p.statut !== 'induction' && st.code !== 'avant') s = s.replace(/^[\s\S]*?, puis /, '');
      const h = (p.historiqueProtocoles || []).find(x => !x.retro && (x.cycle || 1) === (p.cycleCourant || 1)) || {}, m = R.schemaPatient(p).modif, variante = !videI(h.posologie) && !/standard/i.test(h.posologie) ? h.posologie : '';
      return s + (variante ? ` (${variante})` : '') + ((m && /optimis/i.test(m.txt || '')) && !/optimis/i.test(variante) ? ' — optimisation' : ''); } catch (e) { return ''; } })();
    const kv = [['Maladie', `${esc((R.PATHOS[p.pathologie] || {}).label || '')}${paris ? ' · Paris ' + esc(paris) : ''}${p.consanguinite ? ' · consanguinité : ' + esc(R.consangTxt(p)) : ''}`],
      !videI(p.traitementsAssocies) ? ['Traitement associé', esc(p.traitementsAssocies)] : null, ['Traitement', st.alerte ? `<b>${esc(st.texte)}</b>${st.code === 'arrete' ? ` (${esc(dciI(p.protocoleId))}${esc(spec)})` : ''}` : esc(st.texte), true],
      posologie ? ['Posologie', esc(posologie), true] : null].filter(Boolean);
    const identite = `<dl class="doc-kv impr-kv">${kv.map(([k, v, large]) => `<div${large ? ' class="impr-large"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
    /* ---- dernières valeurs : chaque donnée une fois, référence (ou cible du taux résiduel) ---- */
    const fmtV = v => R.fmtV(v), refTxt = r => !r ? '' : +r[0] === 0 ? `≤ ${fmtV(r[1])}` : `${fmtV(r[0])}–${fmtV(r[1])}`;
    const cibleTdm = (ch, d, fig) => { const c = fig && fig.texte ? fig : R.cibleTdm(p, ch.dci, null, d || null); /* dosage fait : cible figée */ return c ? `cible ${c.court}${c.perineal ? ' (périnéal)' : ''}` : ch.ref ? `cible ${R.refTexte(ch.ref)}` : ''; }; /* cible du dossier : réglage de Paramètres, atteinte périnéale */
    const horsCible = (ch, v, d, fig) => { if (ch.key !== 'tdm') return false; const c = fig && fig.texte ? fig : R.cibleTdm(p, ch.dci, null, d || null); return !!c && (v < c.min || (c.max != null && v > c.max)); };
    const series = (() => { try { return R.seriesDoc(p); } catch (e) { return []; } })();
    const CLES = [...(enfant ? ['taille'] : []), 'poids', 'imc', 'crp', 'calpro', 'tdm', 'hb', 'alb', 'transa', 'ferr', 'b12'];
    const dern = []; series.filter(ch => CLES.includes(ch.key) || /^libre-bio|^vit/.test(ch.key)).sort((a, b) => (CLES.indexOf(a.key) + 1 || 50) - (CLES.indexOf(b.key) + 1 || 50)).forEach(ch => ch.lignes.forEach(l => { const pts = l.pts || [], last = pts[pts.length - 1], prev = pts[pts.length - 2]; if (!last || !dans(last.date)) return; const ref = l.ref || ch.ref, hors = ch.key === 'tdm' ? horsCible(ch, last.v, last.date, last.fig) : !!(ref && (last.v < ref[0] || last.v > ref[1]));
      const nom = ch.key === 'tdm' ? `Taux résiduel${ch.dci ? ' ' + String(ch.dci).toLowerCase() : ''}` : ch.lignes.length > 1 ? l.nom : ch.titre;
      dern.push(`<tr${hors ? ' class="impr-hors"' : ''}><td>${esc(nom)}${ch.unite ? ` <span class="impr-mut">(${esc(ch.unite)})</span>` : ''}</td><td class="m">${hors ? '<b>' : ''}${esc((last.sym || '') + fmtV(last.v))}${hors ? ' *</b>' : ''}</td><td class="m">${fdI(last.date)}</td><td class="m">${prev ? `${esc((prev.sym || '') + fmtV(prev.v))} (${fdI(prev.date)})` : ''}</td><td>${!prev ? '' : Math.abs(last.v - prev.v) < 1e-9 ? 'stable' : last.v > prev.v ? 'en hausse' : 'en baisse'}</td><td>${ch.key === 'tdm' ? esc(cibleTdm(ch, last.date, last.fig)) : esc(refTxt(ref))}</td></tr>`); }));
    const dernHTML = dern.length ? `<div class="doc-h2">Dernières valeurs</div><div class="impr-defil"><table class="doc-table impr-dern"><thead><tr><th>Donnée (unité)</th><th>Dernière valeur</th><th>Date</th><th>Précédente</th><th>Évolution</th><th>Réf. ou cible</th></tr></thead><tbody>${dern.join('')}</tbody></table></div><div class="impr-note">* hors de la zone de référence indicative ou de la cible</div>` : '';
    const courbes = (() => { try { return R.courbesDoc(p, { depuis, max: 6, cols: 3, valeurs: false }); } catch (e) { return ''; } })();
    /* ---- résultats biologiques : une ligne par date, unités dans les en-têtes, valeurs hors zone en gras ---- */
    const bioHTML = (() => { const L = faits.filter(s => R.estBio(s) && s.id !== 'tdm'); if (!L.length) return ''; const bio = R.itemBilan('biostd') || { sous: [] }, cols = [], add = (k, l, u) => { if (!cols.some(c => c.k === k)) cols.push({ k, l, u: u || '' }); };
      L.forEach(s => { if (s.valeurs) Object.keys(s.valeurs).forEach(k => { const d = bio.sous.find(x => x.id === k) || { label: k, unite: '' }; add(k, d.label, d.unite); }); else { const it = R.itemBilan(s.id) || {}; add(s.id + (s.nom ? ':' + s.nom : ''), s.nom ? s.nom : String(s.label || '').split(' (')[0], it.unite || s.unite || R.uniteDe(s.resultat)); } });
      const anorm = new Set(); try { R.seriesBio(p).forEach(ch => ch.lignes.forEach(l => { const ref = l.ref || ch.ref; if (!ref || ch.key === 'tdm') return; l.pts.forEach(pt => { if (pt.v < ref[0] || pt.v > ref[1]) anorm.add((ch.key === 'hb' ? 'nfs' : ch.key) + '|' + pt.date); }); })); } catch (e) {}
      const sansUnite = (v, u) => u ? String(v).replace(new RegExp('\\s*' + u.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '\\s*$'), '') : String(v);
      const dates = [...new Set(L.map(s => s.dateFaite))].sort((a, b) => b.localeCompare(a));
      return `<div class="doc-h2">Résultats biologiques</div><div class="doc-dense"><div class="impr-defil"><table class="doc-table impr-bio"><thead><tr><th>Date</th>${cols.map(c => `<th>${esc(c.l)}${c.u ? ` (${esc(c.u)})` : ''}</th>`).join('')}<th>Remarques</th></tr></thead><tbody>${dates.map(d => { const ss = L.filter(s => s.dateFaite === d); return `<tr><td class="m">${fdI(d)}</td>${cols.map(c => { let v = ''; ss.forEach(s => { if (s.valeurs && s.valeurs[c.k]) v = s.valeurs[c.k]; else if (!s.valeurs && c.k === s.id + (s.nom ? ':' + s.nom : '')) v = s.resultat; }); const x = esc(virguleI(sansUnite(v || '', c.u))); return `<td>${x && anorm.has(c.k + '|' + d) ? '<b>' + x + '</b>' : x}</td>`; }).join('')}<td>${esc(ss.map(s => s.note).filter(Boolean).join(' · '))}</td></tr>`; }).join('')}</tbody></table></div></div>`; })();
    /* ---- dosages : remarque du médecin AVANT la lecture automatique (texte de la lecture et cibles inchangés) ---- */
    const tdmHTML = tdms.length ? `<div class="doc-h2">Dosages pharmacologiques</div><div class="impr-defil"><table class="doc-table impr-tdm"><colgroup><col style="width:20mm"><col style="width:52mm"><col></colgroup><thead><tr><th>Date</th><th>Résultat</th><th>Remarque du médecin · constat</th></tr></thead><tbody>${tdms.map(s => { const l = R.lectureTdm(p, s); /* remarque en gras AVANT le constat (taux, cible du dossier, anticorps) ; la conduite proposée reste à l'écran */
      return `<tr${l.hors ? ' class="impr-hors"' : ''}><td class="m">${fdI(s.dateFaite)}</td><td>${l.hors ? '<b>' : ''}${esc(virguleI(s.resultat || ''))}${l.hors ? '</b>' : ''}</td><td>${l.note ? `<div class="impr-rem"><b>Remarque du médecin : ${esc(l.note)}</b></div>` : ''}${l.constat ? `<div class="impr-lect">${esc(l.constat)}</div>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '';
    /* ---- endoscopies, imagerie : score de l'endoscopie de référence → score actuel (sans alerte sur le score de départ) ---- */
    const SCORE = /\b(SES-CD|CDEIS|UCEIS|Rutgeerts|Mayo(?:\s+endoscopique)?)\s*[:=]?\s*(i?\d+(?:[.,]\d+)?)/i, scoreDe = x => { const m = SCORE.exec(String(x || '')); return m ? { nom: /^mayo/i.test(m[1]) ? 'Mayo' : /^ses/i.test(m[1]) ? 'SES-CD' : m[1], v: m[2].replace('.', ',') } : null; };
    const endo0 = (p.bilan || []).find(b => b && b.id === 'endo0' && /^fait/.test(b.statut || '')), sRef = endo0 ? scoreDe(endo0.commentaire) : null;
    const autresHTML = autres.length ? `<div class="doc-h2">Endoscopies, imagerie et autres contrôles</div><div class="impr-defil"><table class="doc-table impr-autres"><colgroup><col style="width:20mm"><col style="width:44mm"><col><col style="width:46mm"></colgroup><thead><tr><th>Date</th><th>Examen</th><th>Résultat</th><th>Remarques</th></tr></thead><tbody>${autres.map(s => { const endo = ['colo', 'recto', 'fogd'].includes(s.id) || /endoscop/i.test(s.cat || ''), sc = endo && sRef ? scoreDe((s.resultat || '') + ' ' + (s.note || '')) : null;
      return `<tr><td class="m">${fdI(s.dateFaite)}</td><td><b>${esc(s.label)}</b>${s.cat ? `<br><span class="impr-mut">${esc(s.cat)}</span>` : ''}</td><td>${esc(virguleI(s.resultat || ''))}${sc && sc.nom === sRef.nom ? `<div class="impr-mut">référence ${esc(sRef.nom + ' ' + sRef.v)} → ${esc(sc.nom + ' ' + sc.v)}</div>` : ''}</td><td>${esc(s.note || '')}</td></tr>`; }).join('')}</tbody></table></div>` : '';
    /* ---- examens cliniques : seulement ceux qui portent un signe (syndrome digestif anormal, douleur, fièvre, atteinte périnéale ou cutanée, remarque) ou un stade pubertaire (enfant) ---- */
    const CL = R.CLINIQUE || {}, libL = (arr, ids) => (ids || []).map(x => ((arr || []).find(y => y[0] === x) || [x, x])[1]);
    const mesL = (() => { try { return new Map(R.lignesCliniques(p).map(l => [l.objet, l])); } catch (e) { return new Map(); } })(); /* poids, taille et IMC de chaque examen (R.lignesCliniques ; IMC = imcMesure : taille du jour ou mesurée avant, jamais une taille postérieure) */
    const clinRows = [...(p.cures || []).filter(c => c.statut === 'realisee' && c.clinique && c.dateReelle).map(c => ({ o: c, date: c.dateReelle, src: `Séance ${c.label || ''}`, d: c.clinique, tC: R.num(c.constantes && c.constantes.temp) })), ...surv.filter(s => s.statut === 'faite' && s.clinique && s.dateFaite).map(s => ({ o: s, date: s.dateFaite, src: s.label || 'Consultation', d: s.clinique, tC: null }))]
      .map(r => Object.assign(r, { temp: nombreI(r.d.temperature) ? +r.d.temperature : r.tC, m: mesL.get(r.o) || {} })).filter(r => dans(r.date) && (r.d.douleur || r.d.fievre || (r.temp != null && r.temp >= 38) || (r.d.perineal || []).length || !videI(r.d.cutaneNote) || !videI(r.d.remarques) || R.digestifAnormal(r.d.digestif) || !!R.pubertePediatrique(r.d))).sort((a, b) => b.date.localeCompare(a.date));
    const avecPuberte = clinRows.some(r => R.pubertePediatrique(r.d));
    const perinTxt = d => { const note = String(d.cutaneNote || '').trim(), labs = libL(CL.perineal, d.perineal).filter(l => !note.toLowerCase().includes(String(l).toLowerCase())); const n = note && !labs.length ? note.charAt(0).toUpperCase() + note.slice(1) : note; return [labs.join(', '), n].filter(Boolean).join(' — '); }; /* « Fistule » + « fistule périnéale connue » : le mot n'est pas répété */
    /* colonnes Poids (kg), Taille (cm), IMC (virgule décimale) : chacune seulement si une ligne imprimée a la valeur ; les autres colonnes se resserrent, le tableau garde la largeur de la page */
    const MES = [['poids', 'Poids (kg)', 11], ['taille', 'Taille (cm)', 11], ['imcMesure', 'IMC', 10]].filter(([k]) => clinRows.some(r => +r.m[k] > 0)), largClin = MES.length ? [20, 20, ...MES.map(x => x[2]), 27, 14, 31] : [20, 26, 30, 20, 36];
    const clinHTML = clinRows.length ? `<div class="doc-h2">${avecPuberte ? 'Examens cliniques : signes et stade pubertaire' : 'Examens cliniques avec un signe'}</div><div class="impr-defil"><table class="doc-table impr-clin${MES.length ? ' impr-clin-mes' : ''}"><colgroup>${largClin.map(w => `<col style="width:${w}mm">`).join('')}<col></colgroup><thead><tr><th>Date</th><th>Contexte</th>${MES.map(x => `<th>${x[1]}</th>`).join('')}<th>Douleur</th><th>Fièvre (°C)</th><th>Périnéal / cutané</th><th>${avecPuberte ? 'Digestif · puberté · remarques' : 'Digestif · remarques'}</th></tr></thead><tbody>${clinRows.map(r => { const d = r.d, fiev = d.fievre || (r.temp != null && r.temp >= 38), per = perinTxt(d);
      return `<tr${R.alerteClinique(d) ? ' class="doc-alert"' : ''}><td class="m">${fdI(r.date)}</td><td>${esc(r.src)}</td>${MES.map(([k]) => `<td class="m impr-mes">${+r.m[k] > 0 ? esc(R.nbFr(r.m[k])) : ''}</td>`).join('')}<td>${d.douleur ? `<b>${esc(libL(CL.douleurLoc, d.douleurLoc).join(' + ') || 'oui')}</b>${d.douleurNote ? ' — ' + esc(d.douleurNote) : ''}` : 'non'}</td><td>${fiev ? `<b>${r.temp != null ? nbI(r.temp) : 'oui'}</b>${d.fievreNote ? ' — ' + esc(d.fievreNote) : ''}` : 'non'}</td><td>${per ? ((d.perineal || []).length ? `<b>${esc(per)}</b>` : esc(per)) : 'RAS'}</td><td>${[R.digestifAnormal(d.digestif) ? `<b>${esc(d.digestif)}</b>` : esc(d.digestif || ''), esc(R.pubertePediatrique(d)), esc(d.remarques || '')].filter(x => !videI(x)).join(' · ')}</td></tr>`; }).join('')}</tbody></table></div>` : '';
    /* ---- bilan pré-biothérapie (liste complète, inchangée) ---- */
    const preHTML = (p.bilan || []).some(b => b && b.statut !== 'na') ? `<div class="doc-h2">Bilan pré-biothérapie</div>${R.bilanPreRetenirDoc(p)}<div class="doc-dense"><div class="impr-defil"><table class="doc-table impr-pre"><thead><tr><th style="width:30mm">Catégorie</th><th>Examen</th><th style="width:20mm">Statut</th><th style="width:20mm">Date</th><th>Résultat / commentaire</th></tr></thead><tbody>${R.bilanPreDoc(p.bilan)}</tbody></table></div></div>` : '';
    /* ---- contrôles annulés (avec leur auteur ; « à reprogrammer » s'il n'a pas été refait et si le traitement n'est pas arrêté, même règle que R.blocAFaire) ---- */
    const memeCtrl = (a, b) => a.id === b.id && (a.nom || '') === (b.nom || ''), aReprog = s => p.statut !== 'termine' && R.diffDays(s.annuleLe, t) <= 365 && !surv.some(x => x !== s && memeCtrl(x, s) && ((x.statut === 'prevue' && x.echeance && x.echeance >= (s.echeance || s.annuleLe)) || (x.statut === 'faite' && (x.dateFaite || '') >= s.annuleLe)));
    const annules = surv.filter(s => s.statut === 'annulee' && !s.annuleAuto && s.annuleLe && dans(s.annuleLe));
    const annHTML = annules.length ? `<div class="doc-h2">Contrôles annulés</div><div class="impr-defil"><table class="doc-table"><tbody>${annules.map(s => `<tr><td class="m" style="width:22mm">${fdI(s.echeance)}</td><td>${esc(s.label)}${s.note ? ' — ' + esc(s.note) : ''} <span class="impr-mut">(annulé le ${fdI(s.annuleLe)}${s.annulePar ? ' par ' + esc(R.userName(s.annulePar)) : ''})</span>${aReprog(s) ? ' — <span class="st-af"><b>à reprogrammer</b></span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : '';
    /* ---- à venir au-delà de l'encadré « À faire » (3 mois), si demandé ---- */
    const loin = avenir ? surv.filter(s => s.statut === 'prevue' && s.mode === 'echeance' && s.echeance > fin3).sort((a, b) => a.echeance.localeCompare(b.echeance)).slice(0, 12) : [];
    const loinHTML = loin.length ? `<div class="doc-h2">Contrôles prévus au-delà de 3 mois</div><div class="impr-defil"><table class="doc-table"><tbody>${loin.map(s => `<tr><td class="m" style="width:22mm">${fdI(s.echeance)}</td><td>${esc(s.label)}${R.seanceAvantTdm(p, s) ? ' — <span class="st-af"><b>à prélever AVANT la séance ' + esc(R.seanceAvantTdm(p, s)) + '</b></span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : '';
    const rien = !dernHTML && !courbes && !bioHTML && !tdmHTML && !autresHTML && !clinHTML;
    return `<div class="carnet-wrap impr">${R.identitePages(p)}<div class="carnet-page impr-b">${R.enteteDoc({ titre: 'Relevé des bilans et contrôles', sousTitre: sousTitreImpr(p), patient: p })}${identite}
      ${R.blocAFaire(p, { pour: 'soignant', jours: 91, max: 8 })}<div class="impr-periode"><b>Période :</b> ${periodeImpr(depuis, mois)}</div>
      ${rien ? `<p class="impr-vide">Aucun résultat enregistré sur la période.</p>` : ''}${dernHTML}${courbes ? `<div class="doc-h2">Évolution</div>${courbes}` : ''}${bioHTML}${tdmHTML}${autresHTML}${clinHTML}${preHTML}${annHTML}${loinHTML}
      <div class="impr-fin"><div class="doc-sign" style="grid-template-columns:1fr 1fr"><div>Médecin<br><span style="color:#5F6E69">${esc(R.userName(p.medecinId))}</span></div><div>Date et signature</div></div>
      ${piedImpr(p)}</div></div></div>`;
  };
  /* ---------- Compte rendu de suivi : courrier lisible en page 1 (motif, résumé, tolérance et sécurité, traitement, remarques, conclusion, suite, signature), puis résultats, courbes et annexes ---------- */
  R.pages.compteRendu = {
    render(params) {
      const p = R.patient(params.id); if (!p) return '<div class="empty">Dossier introuvable.</div>';
      const mois = params.mois == null ? 12 : +params.mois; const depuis = mois ? R.addDays(R.today(), -Math.round(mois * 30.44)) : null;
      const opts = [[6, '6 mois'], [12, '12 mois'], [24, '24 mois'], [0, 'Tout le suivi']];
      return `<div class="row between no-print mb16" style="flex-wrap:wrap;gap:8px"><button class="btn" data-go="patient" data-params='${R.params({ id: p.id })}'>${R.icon('back')}Retour au dossier</button><div class="row" style="gap:6px;flex-wrap:wrap"><span class="small muted">Période</span>${opts.map(o => `<button type="button" class="btn sm${mois === o[0] ? ' primary' : ''}" data-go="compteRendu" data-params='${R.params({ id: p.id, mois: o[0] })}'>${o[1]}</button>`).join('')}${R.can('dossier', 'w') ? '<span class="small muted" style="margin-left:8px">Les zones en pointillé se modifient avant impression</span>' : ''}${R.boutonsDoc()}</div></div>${R.compteRenduHTML(p, depuis, mois)}`;
    }
  };
  const grpBilan = s => ((R.itemBilan(s.id) || {}).groupe || {}).id || (String(s.id).match(/^libre-(\w+)/) || [])[1] || '';
  const rythme = j => !j ? '' : j === 7 ? 'chaque semaine' : j % 7 === 0 ? `toutes les ${j / 7} semaines` : `tous les ${j} jours`;
  const phr = s => String(s).trim().replace(/[\s.;,:]+$/, '') + '.';
  const CE = (() => { try { const x = document.createElement('div'); x.contentEditable = 'plaintext-only'; return x.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; } catch (e) { return 'true'; } })(); /* zones du compte rendu en texte brut quand le navigateur le permet */
  /* petits outils du compte rendu : DCI sans variante (« Mirikizumab — RCH » → « Mirikizumab »), minuscule initiale, « d’infliximab » / « de vedolizumab », dose sans mention interne, durées */
  const dciCR = s => String(s || '').split(' — ')[0].trim();
  const minCR = s => String(s || '').replace(/^./, c => c.toLowerCase());
  const deCR = s => { const m = minCR(s); return (/^[aeiouyhéè]/i.test(m) ? 'd’' : 'de ') + m; };
  const duCR = s => { const m = minCR(s); return (/^[aeiouyhéè]/i.test(m) ? 'de l’' : 'du ') + m; }; /* « en relais du vedolizumab », « de l’infliximab » */
  const doseNetteCR = t => String(t || '').replace(/\s*\((optimisation|modifi[ée]e?)[^)]*\)/gi, '').replace(/\s*\(\d+\s*(flacons?|fl\.)\)/gi, '').trim();
  const doseCourteCR = (p, c) => { const mk = c ? R.mgkgDe(p, c) : null; return mk ? `${R.nbFr(mk)} mg/kg` : doseNetteCR(c && c.doseTexte); }; /* dose d'un schéma : mg/kg sans conversion (calculée sur le poids du jour), sinon dose fixe */
  const joursCR = n => R.pluriel(n, 'jour');
  const intervalleCR = n => n % 7 === 0 ? R.pluriel(n / 7, 'semaine') : joursCR(n);
  const enfantCR = p => { const a = R.age(p && p.ddn); return typeof a === 'number' && !isNaN(a) && a < 18; };
  /* éléments du suivi, communs au résumé, à la conclusion et au corps du document */
  function donneesCR(p, depuis) {
    const t = R.today(), pr = R.proto(p.protocoleId) || {}, hist = p.historiqueProtocoles || [], cycle = p.cycleCourant || 1;
    const cyc = hist.find(h => !h.retro && (h.cycle || 1) === cycle) || hist.find(h => h.statut === 'en cours') || hist.slice(-1)[0] || {}; const cc = R.prochaineCure(p) || R.derniereCure(p);
    const toutes = p.cures.filter(c => c.statut === 'realisee' && c.dateReelle).sort((a, b) => a.dateReelle.localeCompare(b.dateReelle));
    const faites = toutes.filter(c => !depuis || c.dateReelle >= depuis), duCycle = toutes.filter(c => (c.cycle || 1) === cycle);
    const morpho = p.surveillance.filter(x => x.statut === 'faite' && x.dateFaite && x.mode === 'echeance' && !R.estBio(x) && !R.estClin(x)).sort((a, b) => b.dateFaite.localeCompare(a.dateFaite));
    const voie = (cc && cc.voie) || pr.voie || '', po = pr.doseType === 'po' || voie === 'PO', ryt = po ? '' : rythme(+cyc.intervalle || +(pr.entretien || {}).intervalleJours || 0); /* voie orale : l'intervalle du protocole est le renouvellement, pas un rythme de prise */
    /* induction en cours : dose d'induction, puis entretien tel que planifié (première séance d'entretien qui suit) */
    const ind = cc && /induction/i.test(cc.phase || '') && cc.statut !== 'realisee' ? { phase: cc.phase.toLowerCase(), dose: [doseCourteCR(p, cc), cc.voie].filter(Boolean).join(' ') } : null;
    const ent = ind && p.cures.filter(c => c.phase === 'Entretien' && (c.cycle || 1) === (cc.cycle || 1) && !['annulee', 'realisee'].includes(c.statut) && c.datePrevue >= cc.datePrevue).sort((a, b) => a.datePrevue.localeCompare(b.datePrevue))[0];
    if (ind) ind.suite = ent ? [doseCourteCR(p, ent), ent.voie, ryt, 'dès ' + ent.label].filter(Boolean).join(' ') : (pr.entretien || {}).label || 'entretien';
    const voies = new Set((faites.length ? faites : [cc || {}]).map(c => c.voie || pr.voie));
    const tdm = p.surveillance.filter(x => x.id === 'tdm' && x.statut === 'faite' && x.dateFaite).sort((a, b) => b.dateFaite.localeCompare(a.dateFaite))[0] || null;
    const mol = tdm ? ((R.tdmDe(tdm, p) || {}).molecule || R.moleculeCycle(p, tdm.cycle)).toLowerCase() : '';
    const susp = p.statut === 'suspendu', arrete = p.statut === 'termine', der = toutes[toutes.length - 1] || null;
    /* prochaine séance : aucune pendant une suspension ni après l'arrêt */
    const pro = susp || arrete ? null : p.cures.filter(c => c.statut === 'prevue' && c.datePrevue && c.datePrevue >= t).sort((a, b) => (a.datePrevue + (a.heure || '')).localeCompare(b.datePrevue + (b.heure || '')))[0] || null;
    const pro1 = p.cures.filter(c => (c.cycle || 1) === cycle && c.statut === 'prevue' && c.datePrevue).sort((a, b) => a.datePrevue.localeCompare(b.datePrevue))[0] || null; /* première séance prévue du traitement en cours */
    /* intervalle prévu après la dernière dose reçue : écart de jours (J) jusqu'à la séance suivante du même cycle, même manquée ou reportée, sinon rythme du cycle ; pas de comparaison pour la voie orale ni pour la dose d'un traitement précédent */
    let interPrevu = 0;
    if (der && !po && (der.cycle || 1) === cycle) { const suiv = der.jour == null ? null : p.cures.filter(c => (c.cycle || 1) === (der.cycle || 1) && ['prevue', 'reportee', 'manquee'].includes(c.statut) && c.jour != null && +c.jour > +der.jour).sort((a, b) => a.jour - b.jour)[0]; interPrevu = suiv ? +suiv.jour - +der.jour : +cyc.intervalle || +(pr.entretien || {}).intervalleJours || 0; }
    const absences = []; p.cures.forEach(c => (c.absences || []).forEach(a => { if (a && a.date && (!depuis || a.date >= depuis)) absences.push(a.date); })); if (!absences.length) p.cures.filter(c => c.statut === 'manquee' && (!depuis || c.datePrevue >= depuis)).forEach(c => absences.push(c.dateManquee || c.datePrevue));
    const evs = R.evenementsTraitement(p), relais = cycle > 1 ? evs.filter(x => x.type === 'changement' && x.cycle === cycle).slice(-1)[0] || null : null;
    return { t, pr, cyc, cc, faites, toutes, duCycle, debut: (duCycle[0] || {}).dateReelle || null, morpho, examens: morpho.filter(x => !depuis || x.dateFaite >= depuis).slice(0, 6), absences: absences.sort(),
      lieu: voies.size > 1 ? ' à l’administration' : voies.has('IV') ? ' à la perfusion' : voies.has('SC') ? ' à l’injection' : '',
      /* dosage d'un cycle antérieur : molécule nommée, sans valeur de recommandation pour le traitement en cours */
      tdm, tdmAutre: !!tdm && (tdm.cycle || 1) !== cycle, tdmMol: !mol || mol === 'autre' ? '' : deCR(mol),
      rythme: ryt, voie, po, ind, susp, arrete, der, pro, pro1, interPrevu, delai: der ? R.diffDays(der.dateReelle, t) : null, evs, relais };
  }
  /* résumé automatique, en phrases courtes (modifiable, régénérable) : présentation, antécédents, traitement, état clinique, biologie de la période (sens d'évolution, valeurs précédentes au tableau des résultats).
     Ni séances, ni suite, ni dose : elles sont plus bas ; dernière endoscopie et imagerie seulement si elles ne sont pas dans l'annexe « Endoscopies et imagerie » (plus anciennes que la période).
     Le dernier dosage n'y figure que s'il n'est pas dans la conclusion (traitement précédent ou arrêté) */
  R.resumeCR = (p, depuis, mois) => {
    const d = donneesCR(p, depuis), fem = p.sexe === 'F', paris = R.parisCode(p.paris, p.pathologie), L = [], fd = R.fmtDate;
    const patho = minCR((R.PATHOS[p.pathologie] || {}).label || '');
    const qui = R.age(p.ddn) === '—' ? `${fem ? 'Patiente' : 'Patient'} (âge non renseigné)` : enfantCR(p) ? `${fem ? 'Fille' : p.sexe === 'M' ? 'Garçon' : 'Enfant'} de ${R.ageDoc(p)}` : `${fem ? 'Patiente' : 'Patient'} de ${R.ageDoc(p) || R.ageTxt(p.ddn)}`;
    L.push(`${qui}${patho ? ` ${fem ? 'suivie' : 'suivi'} pour une ${patho}${paris ? ` (Paris ${paris})` : ''}${p.dateDiag ? ` diagnostiquée en ${fd(p.dateDiag, { month: 'long', year: 'numeric' })}` : ''}${R.sevTxt(p.paris) ? `, ${R.sevTxt(p.paris)}` : ''}` : ''}${p.consanguinite && p.consanguinite !== 'non' ? `, consanguinité parentale : ${R.consangTxt(p).toLowerCase()}` : p.consanguinite === 'non' ? ', sans consanguinité parentale' : ''}${R.atcdTxt(p) ? `, antécédent familial de MICI (${R.atcdTxt(p)})` : ''}${R.scoreTxt(p) ? `. Score d’activité : ${R.scoreTxt(p)}` : ''}.`);
    { const atcd = String(R.antecedentsBioTxt(p) || '').trim(); if (atcd && !/^(—|Aucune biothérapie antérieure\.?)$/i.test(atcd)) L.push(phr(`Biothérapies antérieures : ${atcd}`)); } /* cycles saisis rétrospectivement ET texte libre du dossier (« Infliximab 2016–2024 (perte de réponse, ADA+) ») */
    /* traitement : situation en clair (début prévu, en cours, relais avec son motif, suspendu, arrêté), rythme sans dose */
    const dci = d.pr.dci ? dciCR(d.pr.dci) : 'biothérapie', spec = p.specialite ? ` (${p.specialite})` : '', voie = d.po ? '' : d.voie ? ' ' + d.voie : '';
    const relais = !d.relais ? '' : dciCR(d.relais.de).toLowerCase() === dci.toLowerCase() ? `, après changement de protocole${d.relais.motif ? ` (${minCR(d.relais.motif)})` : ''}` : `, en relais ${duCR(d.relais.de)}${d.relais.motif ? ` (${minCR(d.relais.motif)})` : ''}`; /* même molécule : nouveau schéma, pas un relais */
    const sus = d.susp ? R.suspensionEnCours(p) : null, suspTxt = sus ? `suspendu${sus.le ? ' depuis le ' + fd(sus.le) : ''}${sus.motif ? ` (${sus.motif})` : ''}` : '';
    const phase = p.statut === 'induction' ? `phase d’induction${d.rythme ? ', entretien prévu ' + d.rythme : ''}` : 'phase d’entretien';
    const motifFin = p.motifFin && p.motifFin !== '—' ? p.motifFin : '';
    if (d.arrete) L.push(phr(`Traitement : ${dci}${spec}${d.debut ? ' du ' + fd(d.debut) + (p.dateFin ? ' au ' + fd(p.dateFin) : '') : ''}${relais}, arrêté${!d.debut && p.dateFin ? ' le ' + fd(p.dateFin) : ''}${motifFin ? ` (${motifFin})` : ''}`));
    else if (!d.duCycle.length) L.push(phr(`Traitement : ${dci}${spec}${voie}${p.statut !== 'induction' && d.rythme ? ' ' + d.rythme : ''}${relais} — ${sus ? suspTxt + ', avant la première séance' : d.pro1 ? `début prévu le ${fd(d.pro1.datePrevue)} (${phase})` : 'aucune séance programmée'}`));
    else L.push(phr(`Traitement : ${dci}${spec}${voie}${p.statut !== 'induction' && d.rythme ? ' ' + d.rythme : ''} depuis le ${fd(d.debut)}${relais} — ${sus ? suspTxt : phase}`));
    /* état clinique : dernières mesures et dernier examen saisis */
    const lc = (R.lignesCliniques ? R.lignesCliniques(p) : []).filter(x => x && x.date), dl = lc[lc.length - 1];
    /* taille et IMC : ceux de R.lignesCliniques (taille du jour, sinon dernière taille mesurée avant : tailleMesuree, imcMesure) — même IMC que le relevé et le carnet A4 ; jamais la taille du dossier, sans date */
    if (dl) { const pw = lc.filter(x => +x.poids > 0), prevP = pw.length > 1 && pw[pw.length - 1] === dl ? pw[pw.length - 2] : null, taille = +dl.tailleMesuree || 0, parts = [];
      if (+dl.poids > 0) parts.push(`poids ${R.nbFr(dl.poids)} kg${prevP ? ` (${R.nbFr(prevP.poids)} kg le ${fd(prevP.date)})` : ''}`); if (taille) parts.push(`taille ${R.nbFr(taille)} cm`); if (dl.imcMesure != null) parts.push(`IMC ${R.nbFr(dl.imcMesure, 1)} kg/m²`);
      const ex = dl.d && !R.cliniqueVide(dl.d) ? R.resumeClinique(dl.d).split(' · ').map(minCR).join(', ') : ''; const corps = [parts.join(', '), ex].filter(Boolean).join(' ; ');
      if (corps) L.push(phr(`État clinique au ${fd(dl.date)}${dl.src ? ` (${minCR(dl.src)})` : ''} : ${corps}`)); }
    const per = depuis ? `Sur les ${mois} derniers mois` : 'Depuis le début du suivi', series = R.seriesBio(p);
    const bio = [['crp', 'CRP'], ['calpro', 'calprotectine'], ['hb', 'hémoglobine'], ['alb', 'albumine']].map(([k, nom]) => { const ch = series.find(c => c.key === k); if (!ch) return ''; const ev = R.evolSerie(ch, ch.lignes[0]); if (!ev.last || (depuis && ev.last.date < depuis)) return '';
      const det = [ev.hors ? 'hors référence' : '', ev.sens].filter(Boolean).join(', '); return `${nom} ${ev.last.sym || ''}${R.fmtV(ev.last.v)}${ch.unite ? ' ' + ch.unite : ''}${det ? ` (${det})` : ''}`; }).filter(Boolean);
    L.push(bio.length ? `${per}, biologie : ${bio.join(' ; ')}.` : `${per} : aucun résultat biologique chiffré.`);
    if (d.tdm && (d.tdmAutre || d.arrete)) { const l = R.lectureTdm(p, d.tdm); /* constat seul (D3) */
      L.push(phr(`Dernier dosage pharmacologique${d.tdmMol ? ' ' + d.tdmMol : ''} (${fd(d.tdm.dateFaite)}${d.tdmAutre ? ', traitement précédent' : ''}) : ${l.constat ? minCR(l.constat) : d.tdm.resultat || 'résultat non chiffré'}`)); }
    const endo = d.morpho.find(x => grpBilan(x) === 'endo' || /scopie/i.test(x.label)), imag = d.morpho.find(x => grpBilan(x) === 'radio' || /IRM|échographie|scanner|radiographie|imagerie/i.test(x.label));
    [[endo, 'Dernière endoscopie'], [imag, 'Dernière imagerie']].forEach(([x, lib]) => { if (x && !d.examens.includes(x)) L.push(phr(`${lib} (${fd(x.dateFaite)}) : ${x.label.split(' (')[0]}${x.resultat ? ' — ' + x.resultat : ''}`)); });
    return L.join('\n');
  };
  /* conclusion automatique (modifiable) : situation du traitement, dernier dosage du traitement en cours avec la conduite saisie par le médecin (remarque du dosage, ou posologie modifiée depuis) ;
     « Poursuite … selon le calendrier prévu » jamais pendant une suspension, après l'arrêt, ni quand le dosage est hors cible sans conduite saisie (« Conduite à tenir : à préciser ») */
  R.conclusionCR = (p, depuis) => {
    const d = donneesCR(p, depuis), fd = R.fmtDate, L = [], dci = d.pr.dci ? minCR(dciCR(d.pr.dci)) : '';
    const motifFin = p.motifFin && p.motifFin !== '—' ? p.motifFin : '';
    if (d.arrete) L.push(phr(`Traitement arrêté${p.dateFin ? ' le ' + fd(p.dateFin) : ''}${dci ? ` (${dci})` : ''}${motifFin ? ' : ' + motifFin : ''}`));
    else if (d.susp) { const s = R.suspensionEnCours(p); L.push(phr(`Traitement suspendu${s.le ? ' depuis le ' + fd(s.le) : ''}${dci ? ` (${dci})` : ''}${s.motif ? ' : ' + s.motif : ''}`) + ' Reprise à rediscuter.'); }
    let horsSansConduite = false, horsAvecRemarque = false;
    if (d.tdm && !d.tdmAutre && !d.arrete) { const l = R.lectureTdm(p, d.tdm), hors = l.hors; /* constat seul (D3) : taux, cible du dossier, anticorps ; la conduite est celle du médecin (remarque), jamais celle proposée par l'application */
      L.push(phr(`Dernier dosage${d.tdmMol ? ' ' + d.tdmMol : ''} (${fd(d.tdm.dateFaite)}) : ${l.constat ? minCR(l.constat) : d.tdm.resultat || 'résultat non chiffré'}`));
      const note = String(d.tdm.note || '').trim(), modif = (d.cyc.modifications || []).filter(m => m && m.date && m.date >= d.tdm.dateFaite).slice(-1)[0];
      if (note) { L.push(phr('Conduite à tenir : ' + note)); horsAvecRemarque = hors && !modif; }
      if (modif) L.push(phr(`Posologie modifiée le ${fd(modif.date)} : ${String(modif.txt || '').replace(/^Posologie modifiée[^:]*:\s*/i, '')}`));
      if (!note && !modif && hors) { L.push('Conduite à tenir : à préciser.'); horsSansConduite = true; } }
    if (!d.arrete && !d.susp && !horsSansConduite && !horsAvecRemarque) {
      const c = d.pro || d.pro1, doseC = c ? doseCourteCR(p, c) : '';
      const par = dci ? 'du traitement par ' + dci : 'de la biothérapie';
      if (!d.duCycle.length) L.push(d.pro1 ? phr(`Début ${par} prévu le ${fd(d.pro1.datePrevue)}${d.ind ? ` : ${d.ind.phase} ${d.ind.dose}, puis ${d.ind.suite}` : doseC ? ` (${doseC}${d.rythme ? ', ' + d.rythme : ''})` : ''}`) : 'Aucune séance programmée.');
      else if (!d.pro) L.push(phr(`Poursuite ${par} : prochaine séance à programmer`));
      else L.push(`Poursuite ${par}${d.ind ? ` : ${d.ind.phase} ${d.ind.dose}, puis ${d.ind.suite},` : doseC ? ` (${doseC}${d.rythme ? ', ' + d.rythme : ''})` : ''} selon le calendrier prévu.`); }
    return L.join(' ');
  };
  /* « Suite de la prise en charge » : bloc commun R.blocAFaire (version courrier : retards en tête, prochaine séance, contrôles et rendez-vous, « + N autres »),
     regroupé ici par date (une ligne par jour, libellés courts, « selles à rapporter » pour la calprotectine, lieu) ; bloc rendu tel quel si son format n'est pas reconnu */
  const suiteCR = p => {
    const h = R.blocAFaire(p, { pour: 'courrier', titre: 'Suite de la prise en charge', max: 10 }); if (!h) return '';
    const ul = /(<ul class="doc-afaire-l">)([\s\S]*)(<\/ul>)/.exec(h); if (!ul) return h;
    const re = /<li class="([^"]*)"><span class="doc-case"[^>]*>[^<]*<\/span><span class="doc-afaire-d">([^<]*)<\/span><span class="doc-afaire-x">([\s\S]*?)<\/span><\/li>/g; const items = []; let m, lu = '';
    while ((m = re.exec(ul[2]))) { items.push({ cls: m[1].trim(), date: m[2].trim(), html: m[3] }); lu += m[0]; } if (lu !== ul[2] || !items.length) return h;
    const iso = s => /^\d{2}\/\d{2}\/\d{4}$/.test(s) ? s.split('/').reverse().join('-') : '', rdvs = (S.rdv || []).filter(r => r.patientId === p.id);
    /* libellé court : sans la précision entre parenthèses du contrôle ni la date du jour répétée ; prochaine séance sans sa dose (elle est dans « Traitement ») */
    const court = (x, date) => x.replace(/^(<b>(?:Prochaine|Première) séance<\/b>.*?) : .*$/, '$1').replace(/— ([^,<]+), \1(?=,|$)/i, '— $1').replace(/^([^<(]+?) \([^)]*\)/, '$1').replace(new RegExp(' du ' + date.replace(/\//g, '\\/') + '(?![\\d/])', 'g'), '').replace(/^(Calprotectine fécale)(?! \(selles)/i, '$1 (selles à rapporter)');
    /* lieu : séances et prélèvements à l'hôpital de jour ; examens (endoscopie, imagerie, dermatologie…) sans lieu imprimé (convocation à part) */
    const aHdj = x => /^<b>(?:Prochaine|Première) séance<\/b>|bilan|calprotectine|dosage|NFS|CRP|s[ée]rologie|IGRA|QuantiF|vitamin|ferritine|cr[ée]atinine|ionogramme|lipidique|h[ée]patique|prise de sang/i.test(x.html) && !/scopie|IRM|[ée]chographie|scanner|radiographie|imagerie/i.test(x.html.replace(/<[^>]+>/g, ''));
    const retards = items.filter(x => /\bretard\b/.test(x.cls)), info = items.filter(x => /\binfo\b/.test(x.cls)), autres = items.filter(x => !retards.includes(x) && !info.includes(x));
    const iDate = autres.findIndex(x => iso(x.date)), avant = iDate < 0 ? autres : autres.slice(0, iDate), dates = autres.filter(x => iso(x.date)), apres = iDate < 0 ? [] : autres.slice(iDate).filter(x => !iso(x.date));
    const jours = []; dates.slice().sort((a, b) => iso(a.date).localeCompare(iso(b.date))).forEach(x => { let j = jours.find(y => y.date === x.date); if (!j) jours.push(j = { date: x.date, l: [] }); j.l.push(x); });
    const li = (cls, date, html) => `<li class="${cls}"><span class="doc-case"></span><span class="doc-afaire-d">${date}</span><span class="doc-afaire-x">${html}</span></li>`;
    const estRdv = (x, j) => rdvs.some(r => r.date === iso(j.date) && x.html.startsWith(esc(r.type || 'Rendez-vous'))); /* rendez-vous : texte saisi gardé tel quel, son type dit le lieu */
    const ligneJour = j => { const rdv = j.l.filter(x => estRdv(x, j)), L = j.l.filter(x => !rdv.includes(x)), hdj = L.filter(aHdj), ext = L.filter(x => !hdj.includes(x));
      return li('', j.date, [hdj.length ? hdj.map(x => court(x.html, j.date)).join(' ; ') + ' <span class="cr-lieu">— hôpital de jour</span>' : '', ...ext.map(x => court(x.html, j.date)), ...rdv.map(x => x.html)].filter(Boolean).join(' ; ')); };
    /* au plus 5 jours imprimés (le jour de la prochaine séance toujours gardé) pour que le courrier tienne en page 1 ; le reste est compté dans « + N autres échéances d’ici le … » */
    const seanceJ = j => j.l.some(x => /^<b>(?:Prochaine|Première) séance<\/b>/.test(x.html)), gardes = jours.filter((j, i) => i < 5 || seanceJ(j)).slice(0, 6);
    const txtInfo = info.map(x => x.html.replace(/<[^>]+>/g, '')).join(' '), reste = jours.filter(j => !gardes.includes(j)).reduce((n, j) => n + j.l.length, 0) + (+((/\+ (\d+)/.exec(txtInfo) || [])[1]) || 0);
    const fin = (/d’ici le (\d{2}\/\d{2}\/\d{4})/.exec(txtInfo) || [])[1] || R.fmtDate(R.addDays(R.today(), 90));
    const infoL = reste ? [li('info', '', `<i>+ ${R.pluriel(reste, 'autre échéance', 'autres échéances')} d’ici le ${fin}</i>`)] : [];
    return h.replace(ul[0], ul[1] + [...retards.map(x => li(x.cls, x.date, x.html)), ...avant.map(x => li(x.cls, x.date, x.html)), ...gardes.map(ligneJour), ...infoL, ...apres.map(x => li(x.cls, x.date, x.html))].join('') + ul[3]);
  };
  R.compteRenduHTML = function (p, depuis, mois) {
    const et = R.etab(), d = donneesCR(p, depuis), t = d.t, pr = d.pr, cr = p.cr || {}, ed = R.can('dossier', 'w'), fd = R.fmtDate;
    /* zones modifiables avec le droit d'écriture sur le dossier (texte brut) ; résumé et conclusion modifiés : repris seulement s'ils partent du texte automatique actuel, sinon texte à jour + alerte ;
       signataire : propre à chaque courrier (gardé le jour de sa saisie seulement) */
    const e = (k, def, tag, ph) => {
      const suivi = k === 'resume' || k === 'conclusion', perime = suivi && cr[k] != null && cr[k + 'Auto'] !== def, autreJour = k === 'signataire' && cr[k] != null && cr[k + 'Le'] !== t;
      const v = cr[k] != null && !perime && !autreJour ? cr[k] : def; tag = tag || 'span';
      if (!ed) return ph && !v ? '' : `<${tag}${tag === 'div' ? ' class="cr-bloc"' : ''}>${esc(v)}</${tag}>`;
      const lib = k === 'resume' ? ['Votre résumé modifié', 'le résumé à jour ci-dessous sera imprimé'] : ['Votre conclusion modifiée', 'la conclusion à jour ci-dessous sera imprimée'];
      const alerte = perime ? `<div class="callout warn no-print ui cr-perime mb8" data-k="${k}">${lib[0]}${cr[k + 'Le'] ? ' le ' + fd(cr[k + 'Le']) : ''} portait sur d’autres données (période ou dossier modifiés depuis) : ${lib[1]} à sa place.<div class="row mt8" style="gap:6px"><button type="button" class="btn sm" data-action="crRestaurer" data-pid="${esc(p.id)}" data-k="${k}">Restaurer ma version</button><button type="button" class="btn sm ghost" data-action="crRegenerer" data-pid="${esc(p.id)}" data-k="${k}">Régénérer</button></div></div>` : '';
      return `${alerte}<${tag} class="cr-edit${tag === 'div' ? ' cr-bloc' : ''}${ph && !v ? ' vide' : ''}" contenteditable="${CE}" data-input="crChamp" data-pid="${esc(p.id)}" data-k="${k}"${suivi ? ` data-auto="${esc(def)}"` : ''}${ph ? ` data-placeholder="${esc(ph)}"` : ''} spellcheck="true">${esc(v)}</${tag}>`;
    };
    const periode = mois ? `sur les ${mois} derniers mois` : 'depuis le début du suivi', dciN = dciCR(pr.dci), patho = (R.PATHOS[p.pathologie] || {}).label || p.pathologie || '';
    const epingles = p.notes.filter(n => n.epingle);
    const band = i => R.enteteDoc(i > 0 ? { titre: 'Compte rendu de suivi', patient: p, compact: true } : { titre: 'Compte rendu de suivi', patient: p }); /* en-tête commun complet en page 1, réduit ensuite */
    const foot = (n, tot) => `<div class="doc-foot" style="break-before:avoid"><span>Compte rendu de suivi — ${esc(R.nomComplet(p))} — document médical confidentiel</span><span>Page ${n} / ${tot}</span></div>`;
    const kv = (k, v, cls) => v ? `<div${cls ? ` class="${cls}"` : ''}><dt>${k}</dt><dd>${v}</dd></div>` : '';
    /* ---- page 1 : le courrier ---- */
    const motif = `${d.arrete ? 'arrêt du traitement' : !d.duCycle.length ? 'mise en route du traitement' : 'suivi du traitement'}${dciN ? ' par ' + minCR(dciN) : ' par biothérapie'} à l’hôpital de jour${patho ? ' — ' + minCR(patho) : ''}`;
    const tete = `<div class="cr-tete"><div><b>Motif :</b> ${esc(motif)}</div><div>${p.medecinId ? `<b>Médecin référent :</b> ${esc(R.userName(p.medecinId))} · ` : ''}${p.medecinTraitant ? `<b>Médecin traitant :</b> ${esc(p.medecinTraitant)} · ` : ''}<b>Période :</b> ${mois ? `${mois} derniers mois (${fd(depuis)} → ${fd(t)})` : `tout le suivi (depuis le ${fd(p.dateDebut)})`}</div></div>`;
    /* tolérance et sécurité : toutes périodes (réactions, prémédication, allergies, statut) et séances sans réaction depuis la dernière */
    const reac = R.reactionsAnterieures(p), derReac = reac.filter(r => !r.retro && r.date).slice(-1)[0];
    const apres = derReac ? d.toutes.filter(c => c.dateReelle > derReac.date).length : 0;
    const tol = derReac ? (apres ? `Aucune réaction${d.lieu} depuis le ${fd(derReac.date)} : ${R.pluriel(apres, 'séance réalisée', 'séances réalisées')} sans réaction.` : `Réaction${d.lieu} lors de la dernière séance (${fd(derReac.date)}).`) : d.toutes.length ? `Aucune réaction${d.lieu} sur ${R.pluriel(d.toutes.length, 'séance réalisée', 'séances réalisées')} à l’hôpital de jour.` : '';
    const secu = `<div class="cr-secu">${R.blocStatutSecurite(p, { titre: 'Tolérance et sécurité' })}${tol ? `<p class="cr-tol">${esc(tol)}</p>` : ''}</div>`;
    /* traitement : dernière dose reçue, délai depuis comparé à l'intervalle prévu, prochaine séance et sa dose */
    const voieLib = v => v === 'IV' ? 'perfusion' : v === 'SC' ? 'injection' : v === 'PO' ? '' : 'séance';
    const der = d.der; let derTxt = '', delaiTxt = '', proTxt = '';
    if (der) { const mk = R.mgkgDe(p, der), mg = der.dose != null && der.dose !== '' && !isNaN(+der.dose) ? `${R.nbFr(der.dose)} mg` : doseNetteCR(der.doseTexte), autreDci = dciCR((R.protoDeCure(p, der) || {}).dci);
      const det = [mk ? `${R.nbFr(mk)} mg/kg` : '', +der.poids > 0 ? `poids ${R.nbFr(der.poids)} kg` : ''].filter(Boolean).join(', '), presc = R.ecartDose(p, der) ? ` — <b>${esc(R.ecartDose(p, der))}</b>` : '';
      derTxt = `${autreDci && autreDci !== dciN ? esc(autreDci) + ' ' : ''}${esc([mg, der.voie && der.voie !== 'PO' ? der.voie : ''].filter(Boolean).join(' '))}${det ? ` (${esc(det)})` : ''}${presc} le ${fd(der.dateReelle)}${der.label ? ` (${esc(der.label)})` : ''}`;
      if (d.interPrevu > 0 && d.delai != null && d.delai >= 0) { const tolJ = Math.max(2, Math.round(d.interPrevu * 0.1)), dep = d.delai > d.interPrevu + tolJ, sem = d.delai >= 14 ? ` (${R.nbFr(d.delai / 7, 1)} semaines)` : '';
        delaiTxt = dep ? `<span class="st-af"><b>⚠ ${joursCR(d.delai)}${sem} : intervalle prévu de ${intervalleCR(d.interPrevu)} dépassé de ${joursCR(d.delai - d.interPrevu)}</b></span>` : `${joursCR(d.delai)}${sem} — intervalle prévu : ${intervalleCR(d.interPrevu)}`; } }
    else derTxt = 'aucune dose reçue à l’hôpital de jour';
    if (d.pro) { const dp = R.doseProchaine(p, d.pro), prem = !p.cures.some(c => (c.cycle || 1) === (d.pro.cycle || 1) && c.statut === 'realisee'), vl = voieLib(d.pro.voie);
      proTxt = `${prem ? 'Première séance le ' : ''}${fd(d.pro.datePrevue)}${d.pro.heure && d.pro.voie === 'IV' ? ' à ' + esc(d.pro.heure) : ''} — ${esc([d.pro.label, d.pro.phase && d.pro.phase.toLowerCase() !== String(d.pro.label || '').toLowerCase() ? d.pro.phase.toLowerCase() : '', vl].filter(Boolean).join(', '))}${dp.texte ? ' : ' + esc(dp.texte) : ''}${d.ind ? ' ; puis ' + esc(d.ind.suite) : d.rythme && !d.po ? ', puis ' + esc(d.rythme) : ''}`; }
    else if (d.susp) proTxt = '<b>en attente : traitement suspendu</b>, reprise à rediscuter';
    else if (!d.arrete) proTxt = 'aucune séance programmée';
    const derVoie = der && der.voie === 'IV' ? 'perfusion' : der && der.voie === 'SC' ? 'injection' : 'séance';
    const seancesTxt = `${d.faites.length ? R.pluriel(d.faites.length, 'séance réalisée', 'séances réalisées') : 'aucune séance réalisée'} · ${d.absences.length ? `${R.pluriel(d.absences.length, 'absence')} (${d.absences.map(x => fd(x)).join(', ')})` : 'aucune absence'}`;
    const modifs = (d.cyc.modifications || []).filter(m => m && m.date && (!depuis || m.date >= depuis)).slice(-2).map(m => `${fd(m.date)} — ${esc(String(m.txt || '').replace(/^Posologie modifiée[^:]*:\s*/i, ''))}`).join(' ; ');
    const vide = v => !v || /^\s*—?\s*$/.test(String(v));
    const traitement = `<div class="doc-h2">Traitement</div><dl class="doc-kv cr-kv">${kv('Dernière dose reçue', derTxt)}${kv(`Délai depuis la dernière ${derVoie}`, delaiTxt)}${kv('Prochaine séance', proTxt)}${kv('Posologie modifiée', modifs)}${kv(`Séances (${mois ? mois + ' derniers mois' : 'tout le suivi'})`, d.toutes.length || d.absences.length ? seancesTxt : '')}${kv('Traitements associés', vide(p.traitementsAssocies) ? '' : esc(p.traitementsAssocies))}${kv('Comorbidités', vide(p.comorbidites) ? '' : esc(p.comorbidites))}</dl>`;
    /* remarques : notes épinglées en entier, remarques libres ; une remarque écrite un autre jour (compte rendu précédent) est signalée à l'écran seulement */
    const remAncienne = cr.remarques != null && String(cr.remarques).trim() !== '' && (cr.remarquesLe || '') < t;
    const alerteRem = remAncienne ? `<div class="callout warn no-print ui cr-rem-alerte mb8">${cr.remarquesLe ? `Remarque du ${fd(cr.remarquesLe)}` : 'Remarque d’un compte rendu précédent'} — à vérifier : elle sera imprimée telle quelle dans ce compte rendu.${ed ? `<div class="row mt8" style="gap:6px"><button type="button" class="btn sm" data-action="crRemarquesGarder" data-pid="${esc(p.id)}">La garder</button><button type="button" class="btn sm ghost" data-action="crRemarquesEffacer" data-pid="${esc(p.id)}">L’effacer</button></div>` : ''}</div>` : '';
    const remarques = ed || epingles.length || cr.remarques ? `<div class="cr-sec"><div class="doc-h2">Remarques</div>${alerteRem}${epingles.length ? `<ul class="doc-list cr-notes">${epingles.map(n => `<li>${n.titre ? `<b>${esc(n.titre)}</b> — ` : ''}${esc(n.txt)} <span class="cr-mut">(${fd(n.date)})</span></li>`).join('')}</ul>` : ''}${e('remarques', '', 'div', 'Remarques libres : tolérance, observance, projet thérapeutique… (facultatif, non imprimé si vide)')}</div>` : '';
    /* signataire par défaut : le médecin connecté, sinon le médecin référent */
    const moi = R.userById(S.user), sigId = moi && moi.medecin ? S.user : p.medecinId, sigNom = R.userName(sigId), sigDef = sigNom && sigNom !== '—' ? `${sigNom} — ${(R.userById(sigId) || {}).fonction || 'Pédiatre gastro-entérologue'}` : '';
    const enfant = enfantCR(p);
    const consignes = `<div class="doc-box cr-consignes"><b>${enfant ? 'Consignes pour l’enfant et ses parents' : 'Consignes'}</b> — Fièvre (38 °C ou plus), infection, diarrhée ou douleurs inhabituelles : appeler l’hôpital de jour au ${R.telHTML(et.telHDJ)} (urgences : ${R.telHTML(et.telUrgences)}) avant la prochaine séance. Contact avec la varicelle ou la rougeole : prévenir l’équipe sans attendre. Pas de vaccin vivant (ROR, varicelle, BCG, fièvre jaune) sans l’avis de l’équipe ; vaccins inactivés recommandés (grippe chaque année, pneumocoque${enfant ? ', calendrier vaccinal à jour' : ''}). Signaler tout nouveau médicament.</div>`;
    const suite = suiteCR(p) || '<div class="doc-h2">Suite de la prise en charge</div><p class="cr-p">Aucune échéance programmée.</p>';
    const p1 = `${tete}
        <div class="doc-h2 cr-h2">Résumé${ed ? `<button type="button" class="btn sm ghost no-print${cr.resume != null ? '' : ' hidden'}" data-action="crRegenerer" data-pid="${esc(p.id)}" data-k="resume">Régénérer le résumé</button>` : ''}</div>${e('resume', R.resumeCR(p, depuis, mois), 'div')}
        ${secu}${traitement}${remarques}
        <div class="doc-h2">Conclusion</div>${e('conclusion', R.conclusionCR(p, depuis), 'div')}
        ${suite}${consignes}
        <div class="doc-sign cr-sign" style="grid-template-columns:1fr 1fr"><div>Médecin<br>${e('signataire', sigDef)}</div><div>Date et signature</div></div>`;
    /* ---- page 2 : résultats (le tableau n'est pas borné, les courbes lui cèdent la place : 6, puis 3, puis aucune) ---- */
    const lTdm = d.tdm ? R.lectureTdm(p, d.tdm) : null, noteTdm = lTdm ? lTdm.note : '';
    const tab = R.tableDernieres(p, depuis), place = (d.tdm ? (noteTdm ? 12 : 13) : 16) - ((tab.match(/<tr>/g) || []).length - 1), nC = place >= 0 ? 6 : place >= -6 ? 3 : 0;
    const courbes = nC ? R.courbesDoc(p, { depuis, max: nC, cols: 3, valeurs: false }) : '';
    /* encadré du dosage : remarque du médecin en gras, puis le constat (taux, cible du dossier, anticorps) ; la conduite proposée par l'application reste à l'écran (D3) */
    const boxTdm = d.tdm ? `<div class="doc-box cr-tdm"><b>Dosage pharmacologique${d.tdmMol ? ' ' + esc(d.tdmMol) : ''} du ${fd(d.tdm.dateFaite)}${d.tdmAutre ? ' (traitement précédent)' : ''}</b>${noteTdm ? `<br><b>Remarque du médecin : ${esc(noteTdm)}</b>` : ''}${lTdm.constat ? `<br><span class="cr-lect${lTdm.hors ? ' hors' : ''}">${esc(lTdm.constat)}</span>` : d.tdm.resultat ? `<br><span class="cr-lect">${esc(R.virguleTexte(d.tdm.resultat))}</span>` : ''}</div>` : '';
    const p2 = `<div class="doc-h2">Résultats ${periode}</div><div class="cr-defil">${tab}</div>${boxTdm}${courbes ? `<div class="doc-h2">Évolution ${periode}</div>${courbes}` : ''}`;
    /* ---- annexes : endoscopies et imagerie, évolution du traitement (si autre chose que le début), bilan pré-biothérapie ---- */
    const exam = d.examens.length ? `<div class="doc-h2">Endoscopies et imagerie</div><table class="doc-table"><tbody>${d.examens.map(x => `<tr><td class="m" style="width:24mm">${fd(x.dateFaite)}</td><td><b>${esc(x.label)}</b>${x.resultat ? ' — ' + esc(R.virguleTexte(x.resultat)) : ''}${x.note ? `<br><span style="font-size:9pt;color:#4E5E59">${esc(x.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table>` : '';
    const evo = [...d.evs.map(x => ({ date: x.date, texte: x.texte, debut: x.type === 'debut' })), ...(p.historiqueProtocoles || []).filter(h => !h.retro).flatMap(h => (h.modifications || []).map(m => ({ date: m.date, texte: String(m.txt || 'Posologie modifiée') })))].filter(x => x.date && (!depuis || x.date >= depuis)).sort((a, b) => a.date.localeCompare(b.date));
    const evoHTML = evo.some(x => !x.debut) ? `<div class="doc-h2">Évolution du traitement ${periode}</div><table class="doc-table"><tbody>${evo.map(x => `<tr><td class="m" style="width:24mm">${fd(x.date)}</td><td>${esc(x.texte)}</td></tr>`).join('')}</tbody></table>` : '';
    /* bilan pré-biothérapie (D7) : « À retenir » (anomalies et examens en attente) puis la liste complète (anomalies en gras, état de référence « fait ») */
    const bp = (() => { const app = (p.bilan || []).filter(b => b.statut !== 'na'); if (!app.length) return '';
      return `<div class="doc-h2">Bilan pré-biothérapie</div>${R.bilanPreRetenirDoc(p)}<div class="cr-defil">${R.bilanPreCompactDoc(p)}</div>`; })(); /* liste complète sur deux colonnes (une ligne par examen, anomalies en gras), commentaires en dessous ; .cr-defil : sur téléphone, le tableau défile dans son cadre */
    const p3 = `${exam}${evoHTML}${bp}`;
    /* annexes sur la page des résultats quand elles y tiennent : hauteurs imprimées estimées en mm (mesurées sur A4 : en-tête réduit 16, ligne de tableau 7,2, rangée de courbes 36, pied 9,5), feuille utile 271 mm, marge de sécurité ; sinon page à part (une page du document = une feuille) */
    const lignes = s => Math.max(1, Math.ceil(String(s || '').replace(/<[^>]+>/g, '').length / 105)), nTr = (tab.match(/<tr>/g) || []).length, nCourbes = (courbes.match(/class="doc-courbe"/g) || []).length;
    const hP2 = 16 + 6.5 + (nTr ? nTr * 7.2 + 4.7 : 4.7) + (d.tdm ? 19 + (noteTdm ? 4.8 * lignes(noteTdm) : 0) + (lTdm && lTdm.constat ? 4.5 * (lignes(lTdm.constat) - 1) : 0) : 0) + (nCourbes ? 9 + Math.ceil(nCourbes / 3) * 36 : 0) + 9.5;
    const hP3 = (exam ? 9 + d.examens.reduce((h, x) => h + 3 + 4.5 * lignes(x.label + ' — ' + (x.resultat || '')) + (x.note ? 4.2 * lignes(x.note) : 0), 0) : 0) + (evoHTML ? 9 + evo.reduce((h, x) => h + 3 + 4.5 * lignes(x.texte), 0) : 0) + (bp ? 9 + 7 + 4.8 * lignes(R.bilanPreRetenirDoc(p)) + 6 + 5.4 * ((bp.match(/<tr>/g) || []).length) + 4.5 * lignes(bp.split('</table>')[1] || '') : 0); /* encadré « À retenir » (mesuré 12 mm), tableau sur deux colonnes (5,3 mm par ligne), commentaires */
    const pages = !p3.trim() ? [p1, p2] : hP2 + hP3 <= 262 ? [p1, p2 + p3] : [p1, p2, p3];
    return `<div class="carnet-wrap cr">${R.identitePages(p)}${pages.map((c, i) => `<div class="carnet-page">${band(i)}${c}${foot(i + 1, pages.length)}</div>`).join('')}</div>`;
  };
  /* saisie : garde du droit ici, la délégation « input » ne passe pas par R.autorise ; le texte automatique de départ est gardé pour détecter une version périmée ; date de saisie de chaque zone (remarques et signataire : propres au courrier du jour) */
  R.actions.crChamp = el => { const p = R.patient(el.dataset.pid); if (!p || !R.can('dossier', 'w')) return; p.cr = p.cr || {}; const k = el.dataset.k, v = el.innerText.trim(); p.cr[k] = v; p.cr[k + 'Le'] = R.today(); if (el.dataset.auto != null) p.cr[k + 'Auto'] = el.dataset.auto; if (el.dataset.placeholder) el.classList.toggle('vide', !v); const a = document.querySelector(`.cr-perime[data-k="${k}"]`); if (a) a.remove(); if (k === 'remarques') { const w = document.querySelector('.cr-rem-alerte'); if (w) w.remove(); } const b = document.querySelector(`.cr-h2 [data-action="crRegenerer"][data-k="${k}"]`); if (b) b.classList.remove('hidden'); clearTimeout(R.ui.crTimer); R.ui.crTimer = setTimeout(() => { R.ui.crTimer = null; R.touch(); }, 2000); };
  R.actions.crRegenerer = el => { const q = el.dataset.params ? JSON.parse(el.dataset.params) : el.dataset, p = R.patient(q.pid), k = q.k; if (!p || !p.cr || !R.can('dossier', 'w')) return;
    if (!q.ok && p.cr[k]) { R.confirmer(`Régénérer ${k === 'conclusion' ? 'la conclusion' : 'le résumé'} ?`, 'Votre version modifiée sera remplacée par le texte automatique à jour. Cette action est définitive.', 'crRegenerer', { pid: p.id, k, ok: 1 }); return; }
    R.closeModal(); clearTimeout(R.ui.crTimer); R.ui.crTimer = null; delete p.cr[k]; delete p.cr[k + 'Auto']; delete p.cr[k + 'Le']; if (R.touch() === false) return; R.render(); };
  R.actions.crRestaurer = el => { const p = R.patient(el.dataset.pid), k = el.dataset.k, z = document.querySelector(`.cr-edit[data-k="${k}"]`); if (!p || !p.cr || p.cr[k] == null || !z || !R.can('dossier', 'w')) return; p.cr[k + 'Auto'] = z.dataset.auto; if (R.touch() === false) return; R.render(); };
  /* remarque d'un compte rendu précédent : la garder pour celui-ci (datée du jour) ou l'effacer (après confirmation) */
  R.actions.crRemarquesGarder = el => { const p = R.patient(el.dataset.pid); if (!p || !p.cr || !R.can('dossier', 'w')) return; clearTimeout(R.ui.crTimer); R.ui.crTimer = null; p.cr.remarquesLe = R.today(); if (R.touch() === false) return; R.render(); };
  R.actions.crRemarquesEffacer = el => { const q = el.dataset.params ? JSON.parse(el.dataset.params) : el.dataset, p = R.patient(q.pid); if (!p || !p.cr || !R.can('dossier', 'w')) return;
    if (!q.ok) { R.confirmer('Effacer la remarque ?', 'La remarque écrite pour un compte rendu précédent sera supprimée. Cette action est définitive.', 'crRemarquesEffacer', { pid: p.id, ok: 1 }); return; }
    R.closeModal(); clearTimeout(R.ui.crTimer); R.ui.crTimer = null; delete p.cr.remarques; delete p.cr.remarquesLe; if (R.touch() === false) return; R.render(); };
  R.ajouterDroits({ crRemarquesGarder: ['dossier', 'w'], crRemarquesEffacer: ['dossier', 'w'] });
  /* collage dans le compte rendu : texte brut seulement, ce qui est imprimé est ce qui est enregistré (repli pour les navigateurs sans « plaintext-only ») */
  document.addEventListener('paste', ev => { const z = ev.target && ev.target.closest && ev.target.closest('.cr-edit'); if (!z || z.contentEditable === 'plaintext-only' || !ev.clipboardData) return; ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain')); });
})(window.RYZE);
