/* =====================================================================
   Ryze — Suivi biothérapique HDJ
   data.js : référentiels cliniques, catalogues, générateurs et jeu de
   démonstration. Les données patients sont FICTIVES (démonstration).
   ===================================================================== */
'use strict';
window.RYZE = window.RYZE || {};
(function (R) {

  /* ---------- Utilitaires date ---------- */
  const pad = n => String(n).padStart(2, '0');
  R.iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  R.parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  R.addDays = (s, n) => { const d = R.parse(s); d.setDate(d.getDate() + n); return R.iso(d); };
  R.diffDays = (a, b) => Math.round((R.parse(b) - R.parse(a)) / 86400000);
  R.today = () => R.iso(new Date());
  R.lundi = (s) => { const d = R.parse(s); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return R.iso(d); };
  /* Semaine de référence de l'HDJ : semaine en cours du lundi au vendredi ; le week-end, la semaine à venir */
  R.semaineRef = () => { const t = R.today(); const wd = R.parse(t).getDay(); return (wd === 0 || wd === 6) ? R.addDays(R.lundi(t), 7) : R.lundi(t); };
  /* un Intl.DateTimeFormat par jeu d'options (toLocaleDateString en recrée un à chaque appel) ; 'Invalid Date' reproduit l'ancien comportement */
  const FMT = new Map();
  const fmtFr = (s, o) => { const d = R.parse(s); if (isNaN(d)) return 'Invalid Date'; const k = JSON.stringify(o); let f = FMT.get(k); if (!f) FMT.set(k, f = new Intl.DateTimeFormat('fr-FR', o)); return f.format(d); };
  R.fmtDate = (s, opts) => s ? fmtFr(s, opts || { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
  R.fmtDateLong = s => s ? fmtFr(s, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  R.fmtMois = s => fmtFr(s, { month: 'short', year: '2-digit' });
  R.age = ddn => { const d = R.parse(ddn), t = new Date(); let a = t.getFullYear() - d.getFullYear(); const m = t.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && t.getDate() < d.getDate())) a--; return a; };
  /* jours ↔ semaines : 14 → 2, 45 → 6,4 (affichage) */
  R.semaines = j => j == null || j === '' ? '' : (+j % 7 === 0 ? +j / 7 : Math.round(+j / 7 * 10) / 10);
  R.libelleSem = j => { j = +j || 0; if (!j) return '—'; if (j % 7 === 0) return `${j / 7} semaine${j / 7 > 1 ? 's' : ''}`; return `${j} jours (${R.semaines(j)} sem.)`; };
  /* identité normalisée (accents, espaces, casse) pour repérer un dossier en double */
  R.normTexte = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  R.doublonsPatient = (d, excludeId) => { const nom = R.normTexte(d.nom || ''), pre = R.normTexte(d.prenom || ''), ipp = String(d.ipp || '').trim(); if (!nom && !ipp) return []; return (R.S.patients || []).filter(p => p.id !== excludeId).map(p => { const motifs = []; if (ipp && p.ipp === ipp) motifs.push('même n° de dossier'); if (nom && R.normTexte(p.nom) === nom) { if (pre && R.normTexte(p.prenom) === pre) motifs.push('même nom et prénom'); if (d.ddn && p.ddn === d.ddn) motifs.push('même nom et date de naissance'); } return motifs.length ? { p, motifs, ipp: !!ipp && p.ipp === ipp } : null; }).filter(Boolean); };
  R.libelleJour = j => j === 0 ? 'S0' : j < 0 ? `J${j}` : (j % 7 === 0 ? `S${j / 7}` : `S${Math.floor(j / 7)}+${j % 7}j`);
  /* Libellé d'un contrôle : J14, M1, M3, M6, M12… (mois arrondis), semaines sinon */
  R.libelleControle = j => { if (!j) return 'J0'; if (j < 28) return `J${j}`; const m = j / 30.4; return Math.abs(m - Math.round(m)) < 0.12 ? `M${Math.round(m)}` : R.libelleJour(j); };
  /* Décale une date tombant un week-end au lundi suivant (l'HDJ fonctionne du lundi au vendredi) */
  R.jourOuvre = d => { const wd = R.parse(d).getDay(); return wd === 6 ? R.addDays(d, 2) : wd === 0 ? R.addDays(d, 1) : d; };

  /* ---------- Accès : deux niveaux ---------- */
  R.ROLES = {
    complet: { label: 'Accès complet', court: 'COMPLET', desc: 'Dossiers et prescriptions, protocoles, stock, planning, équipe et codes d’accès.' },
    hdj:     { label: 'Accès hôpital de jour', court: 'HDJ', desc: 'Marquer les cures réalisées, gérer le planning et les rendez-vous, ajouter du stock, imprimer le carnet. Pas de modification des protocoles, des dossiers ni de l’équipe.' }
  };
  /* rw = lecture/écriture, r = lecture, - = aucun accès — modules : dashboard, patients, dossier, cures, planning, protocoles, stock, equipe, carnet */
  R.PERMS = {
    complet: { dashboard: 'rw', patients: 'rw', dossier: 'rw', cures: 'rw', planning: 'rw', protocoles: 'rw', stock: 'rw', equipe: 'rw', carnet: 'rw' },
    hdj:     { dashboard: 'r',  patients: 'r',  dossier: 'r',  cures: 'rw', planning: 'rw', protocoles: 'r',  stock: 'rw', equipe: '-',  carnet: 'r'  }
  };

  /* ---------- Pathologies ---------- */
  /* consanguinité des parents : renseignée avec la pathologie (formes précoces, MICI monogéniques) */
  R.CONSANG = { '': 'Non renseignée', non: 'Non', oui1: 'Oui — 1er degré (parents cousins germains)', oui2: 'Oui — 2e degré ou plus éloignée', inconnue: 'Inconnue' };
  R.consangTxt = p => R.CONSANG[(p || {}).consanguinite || ''] || '—';
  /* codes d'accès de démonstration (retirés des bases réelles par la migration v10) */
  R.SEED_USER_IDS = ['u-chef', 'u-med1', 'u-med2', 'u-pha1', 'u-int', 'u-ide1', 'u-ide2', 'u-sec'];
  /* transition vers le service adulte : en rouge dès 16 ans révolus, en jaune dans les 3 mois qui précèdent ; levée quand le dossier est clôturé */
  R.AGE_TRANSITION = 16;
  R.transition = p => { if (!p || !p.ddn || isNaN(R.parse(p.ddn)) || p.statut === 'termine') return null; const incl = ((p.historiqueProtocoles || []).find(h => !h.retro) || {}).dateDebut || p.dateDebut || p.creeLe; if (incl && R.ageAuDiag(p.ddn, incl) >= R.AGE_TRANSITION) return null; /* concerne les enfants suivis dans le service : un patient inclus adulte (démonstration) n'est pas signalé */ const a = R.age(p.ddn); if (typeof a !== 'number') return null; const d16 = `${+p.ddn.slice(0, 4) + R.AGE_TRANSITION}${p.ddn.slice(4)}`; if (a >= R.AGE_TRANSITION) return { etat: 'due', date16: d16, age: a }; const j = R.diffDays(R.today(), d16); return j <= 92 ? { etat: 'bientot', date16: d16, jours: j, age: a } : null; };
  /* informations importantes du dossier (anciennement obligatoires) : rappelées tant qu'elles manquent, dans le dossier et à chaque séance */
  R.MANQUES = [
    { k: 'nom', label: 'Nom', test: p => !p.nom },
    { k: 'prenom', label: 'Prénom', test: p => !p.prenom },
    { k: 'ddn', label: 'Date de naissance ou âge', test: p => !p.ddn },
    { k: 'ddnEstimee', label: 'Date de naissance exacte (âge estimé pour l’instant)', test: p => !!p.ddn && !!p.ddnEstimee, doux: true },
    { k: 'poids', label: 'Poids', test: p => !(+((R.dernierPoids(p) || {}).poids) > 0) && !(+p.poids > 0) },
    { k: 'taille', label: 'Taille', test: p => !(+p.taille > 0) },
    { k: 'tel', label: 'Téléphone', test: p => !p.tel },
    { k: 'score', label: p => `Score ${R.scoreDef(p.pathologie).nom}`, test: p => R.scoreVal(p) == null, doux: true },
    { k: 'specialite', label: 'Spécialité (marque)', test: p => !p.specialite && R.specialitesDe(R.proto(p.protocoleId)).length > 1, doux: true },
    { k: 'consanguinite', label: 'Consanguinité', test: p => !p.consanguinite, doux: true },
    { k: 'allergies', label: 'Allergies', test: p => { const a = String(p.allergies || '').trim(); return !a || a === '—'; }, doux: true }
  ];
  R.manques = p => p ? R.MANQUES.filter(m => { try { return m.test(p); } catch (e) { return false; } }).map(m => ({ k: m.k, label: typeof m.label === 'function' ? m.label(p) : m.label, doux: !!m.doux })) : [];
  R.PATHOS = {
    MC:  { label: 'Maladie de Crohn', court: 'MC' },
    RCH: { label: 'Rectocolite hémorragique', court: 'RCH' }
  };
  /* ---------- Classification de Paris (MICI pédiatriques, 2011) ---------- */
  R.PARIS = {
    MC: {
      A: [['A1a', 'A1a — moins de 10 ans'], ['A1b', 'A1b — 10 à 16 ans'], ['A2', 'A2 — 17 à 40 ans'], ['A3', 'A3 — plus de 40 ans']],
      L: [['L1', 'L1 — tiers distal de l’iléon ± cæcum'], ['L2', 'L2 — colique'], ['L3', 'L3 — iléo-colique']],
      B: [['B1', 'B1 — inflammatoire (ni sténosante ni pénétrante)'], ['B2', 'B2 — sténosante'], ['B3', 'B3 — pénétrante'], ['B2B3', 'B2B3 — sténosante et pénétrante']],
      G: [['G0', 'G0 — pas de retard de croissance'], ['G1', 'G1 — retard de croissance']]
    },
    RCH: {
      E: [['E1', 'E1 — rectite'], ['E2', 'E2 — colite gauche (en aval de l’angle splénique)'], ['E3', 'E3 — colite étendue (en aval de l’angle hépatique)'], ['E4', 'E4 — pancolite (en amont de l’angle hépatique)']],
      S: [['S0', 'S0 — jamais de poussée sévère'], ['S1', 'S1 — au moins une poussée sévère (PUCAI ≥ 65)']]
    }
  };
  R.ageAuDiag = (ddn, dateDiag) => { if (!ddn || !dateDiag) return null; const a = R.parse(ddn), b = R.parse(String(dateDiag).length === 7 ? dateDiag + '-01' : dateDiag); if (isNaN(a) || isNaN(b)) return null; let n = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) n--; return n >= 0 ? n : null; };
  R.parisAuto = (ddn, dateDiag) => { const n = R.ageAuDiag(ddn, dateDiag); if (n == null) return null; return n < 10 ? 'A1a' : n < 17 ? 'A1b' : n <= 40 ? 'A2' : 'A3'; };
  R.parisAVerifier = c => (c && c.aVerifier || []).join(' · ');
  /* poussées sévères (MC et RCH) : jamais / une / plusieurs (nombre si connu) ; pour la RCH, synchronisé avec le S de Paris */
  R.SCORES = { MC: { nom: 'PCDAI', max: 100, seuils: [[10, 'rémission'], [30, 'activité légère'], [40, 'activité modérée'], [Infinity, 'activité sévère']], aide: '< 10 rémission · 10–27,5 léger · 30–37,5 modéré · ≥ 40 sévère' }, RCH: { nom: 'PUCAI', max: 85, seuils: [[10, 'rémission'], [35, 'activité légère'], [65, 'activité modérée'], [Infinity, 'activité sévère']], aide: '< 10 rémission · 10–34 léger · 35–64 modéré · ≥ 65 sévère' } };
  R.scoreDef = patho => R.SCORES[patho] || R.SCORES.MC;
  R.scoreVal = p => { const c = (p && p.paris) || {}; const v = c.score; return v == null || v === '' || isNaN(v) ? null : +v; };
  R.scoreTxt = p => { const v = R.scoreVal(p); if (v == null) return ''; const d = R.scoreDef(p.pathologie); const s = d.seuils.find(x => v < x[0]) || d.seuils[d.seuils.length - 1]; return `${d.nom} ${String(v).replace('.', ',')} — ${s[1]}`; /* virgule décimale : « PCDAI 32,5 » */ };
  R.ATCD_TYPES = ['Maladie de Crohn', 'Rectocolite hémorragique', 'MICI non classée', 'Autre maladie auto-immune'];
  R.atcdTxt = p => { const a = (p || {}).atcdFam; if (!a || !a.oui) return ''; return [a.type || 'MICI', a.qui].filter(Boolean).join(' — '); };
  /* causes usuelles d'un changement de protocole (liste proposée, précision libre à côté) */
  R.CAUSES_CHG = ['Non-réponse primaire', 'Perte de réponse secondaire', 'Immunisation (anticorps anti-médicament)', 'Intolérance ou effet indésirable', 'Infection ou contre-indication', 'Rémission : allègement du traitement', 'Passage IV → SC (même molécule)', 'Grossesse ou projet de grossesse', 'Rupture de stock, disponibilité', 'Choix du patient ou de la famille', 'Autre'];
  /* ---------- Traitements antérieurs (cycles saisis rétrospectivement) ---------- */
  R.retroCycles = p => ((p && p.historiqueProtocoles) || []).filter(h => h.retro).sort((a, b) => String(a.dateDebut || '').localeCompare(String(b.dateDebut || '')));
  R.curesRetroDe = (p, cycle) => ((p && p.curesRetro) || []).filter(c => c.cycle === cycle).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  R.retroResume = p => R.retroCycles(p).map(h => { const pr = R.proto ? R.proto(h.protocoleId) : null; const n = h.mode === 'resume' ? (+h.nbSeances || 0) : R.curesRetroDe(p, h.cycle).filter(c => c.statut !== 'manquee').length; return `${pr ? pr.dci : h.protocoleId}${h.specialite ? ' (' + h.specialite + ')' : ''} du ${R.fmtDate(h.dateDebut)}${h.dateFin ? ' au ' + R.fmtDate(h.dateFin) : ''}${n ? `, ${R.pluriel ? R.pluriel(n, 'séance') : n + (n > 1 ? ' séances' : ' séance')}` : ''}${h.motifFin ? ', arrêt : ' + h.motifFin : ''}`; }).join(' ; '); /* R.pluriel : documents.js, chargé après (appel au rendu) */
  R.antecedentsBioTxt = p => { const brut = p && p.antecedentsBio ? String(p.antecedentsBio).trim() : ''; const libre = brut && !/^(—|Aucune biothérapie antérieure\.?)$/i.test(brut) ? brut : ''; return [R.retroResume(p), libre].filter(Boolean).join(' ; ') || (brut && brut !== '—' ? brut : '—'); };
  /* séances d'un cycle antérieur générées depuis le protocole entre deux dates : intervalles bruts du protocole, modifiables ensuite ligne par ligne */
  R.genererSeancesRetro = (protocoleId, variante, dateDebut, dateFin, poids) => { const pr0 = R.proto ? R.proto(protocoleId) : null; if (!pr0 || !dateDebut || isNaN(R.parse(dateDebut))) return []; const pr = R.appliquerVariante(pr0, variante || null); const fin = dateFin && !isNaN(R.parse(dateFin)) ? dateFin : R.today(); const hor = Math.max(0, R.diffDays(dateDebut, fin)); const avecPoids = +poids > 0; const gen = w => R.genererCures(pr, dateDebut, w, hor).filter(c => c.jour <= hor); const lo = avecPoids ? null : gen(1), hi = avecPoids ? null : gen(1000); /* sans poids : on ne garde que les textes de dose identiques quel que soit le poids (dose fixe, voie orale) ; mg/kg et paliers restent vides */ return gen(avecPoids ? +poids : 70).map((c, i) => ({ id: R.uid('r'), label: c.label, phase: c.phase, date: R.addDays(dateDebut, c.jour), voie: c.voie, dose: avecPoids ? c.dose : null, doseTexte: avecPoids ? c.doseTexte : (c.doseTexte === lo[i].doseTexte && c.doseTexte === hi[i].doseTexte ? (c.doseTexte || '') : ''), poids: '', remarque: '', statut: 'realisee' })); };
  /* enregistre (ou remplace) un cycle antérieur : entrée d'historique « retro » + séances dans p.curesRetro (jamais dans p.cures : ni activité, ni fauteuils, ni alertes) */
  R.ajouterCycleRetro = (p, c, cycleId) => {
    p.historiqueProtocoles = p.historiqueProtocoles || [{ cycle: 1, protocoleId: p.protocoleId, dateDebut: p.dateDebut, poids: p.poids, statut: 'en cours', modifications: [] }];
    const nouveau = cycleId == null; const id = nouveau ? -(Math.max(0, ...p.historiqueProtocoles.filter(h => h.retro).map(h => -h.cycle)) + 1) : cycleId; const pr = R.proto ? R.proto(c.protocoleId) : null;
    const vIdx = c.variante === '' || c.variante == null ? null : +c.variante; const vNom = pr && pr.variantes && vIdx != null && pr.variantes[vIdx] ? pr.variantes[vIdx].nom : 'Posologie standard';
    const h = { cycle: id, retro: true, protocoleId: c.protocoleId, specialite: c.specialite || '', dateDebut: c.dateDebut, dateFin: c.dateFin || '', statut: 'terminé', motifFin: [c.cause, String(c.motif || '').trim()].filter(Boolean).join(' : '), remarques: String(c.remarques || '').trim(), mode: c.mode === 'resume' ? 'resume' : 'detail', nbSeances: c.mode === 'resume' ? (+c.nbSeances || null) : null, posologie: vNom, variante: vIdx, poids: +c.poids || null, modifications: [], saisiLe: R.today(), par: R.S ? R.S.user : null };
    const autres = p.historiqueProtocoles.filter(x => !(x.retro && x.cycle === id)); const retro = autres.filter(x => x.retro).concat([h]).sort((a, b) => String(a.dateDebut || '').localeCompare(String(b.dateDebut || ''))); p.historiqueProtocoles = retro.concat(autres.filter(x => !x.retro));
    p.curesRetro = (p.curesRetro || []).filter(x => x.cycle !== id);
    if (h.mode === 'detail') (c.seances || []).filter(s => s.date && !isNaN(R.parse(s.date))).forEach(s => p.curesRetro.push({ id: s.id || R.uid('r'), cycle: id, protocoleId: c.protocoleId, label: s.label || '', phase: s.phase || 'Entretien', date: s.date, voie: s.voie || (pr ? pr.voie : ''), dose: s.dose != null && s.dose !== '' ? +s.dose : null, doseTexte: String(s.doseTexte || '').trim(), poids: +s.poids > 0 ? +s.poids : null, remarque: String(s.remarque || '').trim(), statut: s.statut === 'manquee' ? 'manquee' : 'realisee', retro: true }));
    p.curesRetro.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    return h;
  };
  R.supprimerCycleRetro = (p, cycle) => { p.historiqueProtocoles = (p.historiqueProtocoles || []).filter(h => !(h.retro && h.cycle === cycle)); p.curesRetro = (p.curesRetro || []).filter(x => x.cycle !== cycle); };
  R.SEV = [['jamais', 'Jamais de poussée sévère'], ['une', 'Une poussée sévère'], ['plusieurs', 'Plusieurs poussées sévères']];
  R.sevTxt = c => { if (!c || !c.sev) return ''; if (c.sev === 'jamais') return 'jamais de poussée sévère'; if (c.sev === 'une') return 'une poussée sévère'; return `plusieurs poussées sévères${+c.sevN > 0 ? ' (' + c.sevN + ')' : ''}`; };
  R.sevSync = (c, patho) => { if (!c) return c; if (patho === 'RCH' && c.sev) c.S = c.sev === 'jamais' ? 'S0' : 'S1'; if (c.sev !== 'plusieurs') delete c.sevN; return c; };
  /* date de naissance estimée d'après un âge (1er juillet de l'année de naissance) */
  R.ddnDepuisAge = age => { const a = Math.round(+age); if (!(a >= 0 && a < 130)) return ''; const t = new Date(); return `${t.getFullYear() - a - (t.getMonth() < 6 ? 1 : 0)}-07-01`; }; /* avant le 1er juillet, l'anniversaire de l'année n'est pas encore passé */
  R.ddnTxt = p => !p || !p.ddn ? '—' : p.ddnEstimee ? 'date inconnue, âge estimé' : R.fmtDate(p.ddn);
  R.parisCode = (c, patho) => { if (!c) return ''; if (patho === 'RCH') return [c.E, c.S].filter(Boolean).join(' '); return [c.A, c.L, c.L4a ? 'L4a' : '', c.L4b ? 'L4b' : '', (c.B || '') + (c.p ? 'p' : ''), c.G].filter(Boolean).join(' '); };
  /* lit un code écrit en texte (Paris, ou Montréal si montreal = true pour les anciens dossiers) */
  R.parisDepuisTexte = (txt, patho, ddn, dateDiag, montreal) => {
    const t = ' ' + String(txt || '').toUpperCase().replace(/\s+/g, ' ').trim() + ' '; const c = {};
    const aVerif = x => { c.aVerifier = (c.aVerifier || []).concat(x); };
    if (patho === 'RCH') { const e = t.match(/E[1-4]/); if (e) { if (montreal && e[0] === 'E3') aVerif('étendue : E3 ou E4 (Montréal E3 = au-delà de l’angle splénique)'); else c.E = e[0]; } const s = t.match(/S[0-3]/); if (s) { if (!montreal) c.S = s[0] === 'S1' ? 'S1' : 'S0'; else if (s[0] === 'S3') c.S = 'S1'; else aVerif(`sévérité : S0 ou S1 (Montréal ${s[0]} décrit la poussée du moment)`); } return c; }
    const a = t.match(/A1A|A1B|A1|A2|A3/); const auto = R.parisAuto(ddn, dateDiag);
    if (a) { if (a[0] === 'A1' && !(auto && /^A1/.test(auto))) aVerif('âge au diagnostic : A1a ou A1b'); else c.A = a[0] === 'A1A' ? 'A1a' : a[0] === 'A1B' ? 'A1b' : a[0] === 'A1' ? auto : a[0]; } else if (auto) c.A = auto;
    const l = t.match(/L[1-3]/); if (l) c.L = l[0];
    if (/L4A/.test(t)) c.L4a = true; if (/L4B/.test(t)) c.L4b = true; if (/L4(?![AB])/.test(t)) { if (montreal) aVerif('atteinte haute : L4a ou L4b (Montréal L4)'); else c.L4a = true; }
    const b = t.match(/B2B3|B[1-3]/); if (b) c.B = b[0];
    if (/B(?:2B3|[1-3])P/.test(t) || / P /.test(t)) c.p = true;
    const g = t.match(/G[01]/); if (g) c.G = g[0];
    return c;
  };
  /* sélecteur structuré : mode 'w' (assistant, data-change) ou 'f' (formulaire, name=) */
  R.formParis = (c, patho, mode, autoA) => {
    c = Object.assign({}, c || {}); if (patho !== 'RCH' && !c.A && autoA) c.A = autoA; c['sev_' + patho] = c.sev; /* nom distinct par pathologie dans la fenêtre « Modifier » */
    const at = k => mode === 'w' ? `data-change="wParis" data-k="${k}"` : `name="paris_${k}"`; const e = s => R.esc(s);
    const sel = (k, opts, label, hint) => `<div class="field"><label>${label}</label><select ${at(k)}><option value="">— non précisé —</option>${opts.map(o => `<option value="${o[0]}"${c[k] === o[0] ? ' selected' : ''}>${e(o[1])}</option>`).join('')}</select>${hint ? `<span class="hint">${e(hint)}</span>` : ''}</div>`;
    const chk = (k, label) => `<label class="check" style="padding:6px 10px"><input type="checkbox" ${at(k)} value="1"${c[k] ? ' checked' : ''}> ${e(label)}</label>`;
    const P = R.PARIS; const verif = c.aVerifier && c.aVerifier.length ? `<div class="callout warn" style="grid-column:1/-1"><b>À vérifier</b> — reprise d’un ancien code Montréal : ${e(c.aVerifier.join(' · '))}. Choisissez la valeur exacte ci-dessous.</div>` : '';
    const sev = `${sel(mode === 'w' ? 'sev' : 'sev_' + patho, R.SEV, 'Poussées sévères', patho === 'RCH' ? 'renseigne aussi le S de Paris (S0 si jamais, sinon S1)' : 'hospitalisation, corticoïdes IV ou poussée grave')}<div class="field"><label>Nombre de poussées sévères (si connu)</label><input type="number" min="1" max="99" ${mode === 'w' ? 'data-change="wParis" data-k="sevN"' : 'name="paris_sevN_' + patho + '"'} value="${e(c.sevN || '')}"${mode === 'f' || c.sev === 'plusieurs' ? '' : ' disabled'} placeholder="si « plusieurs »"></div>`;
    const sd = R.scoreDef(patho); const score = `<div class="field"><label>Score d’activité — ${sd.nom} (0–${sd.max})</label><input type="number" min="0" max="${sd.max}" step="0.5" ${mode === 'w' ? 'data-change="wParis" data-k="score"' : 'name="paris_score_' + patho + '"'} value="${e(c.score ?? '')}" placeholder="${sd.nom}"><span class="hint">${sd.aide}</span></div>`;
    if (patho === 'RCH') return `<div class="form-grid">${mode !== 'w' && c.S ? `<input type="hidden" name="paris_S" value="${e(c.S)}">` : ''}${verif}${score}${sel('E', P.RCH.E, 'Étendue (E)')}${sev}</div>`;
    return `<div class="form-grid">${verif}${score}${sel('A', P.MC.A, 'Âge au diagnostic (A)', autoA ? 'proposé d’après la date de naissance et la date du diagnostic' : 'renseignez la date du diagnostic pour une proposition automatique')}${sel('L', P.MC.L, 'Localisation (L)')}${sev}<div class="field"><label>Atteinte haute (L4, en plus de L1 à L3)</label><div class="row" style="gap:6px">${chk('L4a', 'L4a — en amont de l’angle de Treitz')}${chk('L4b', 'L4b — en aval de Treitz, en amont du tiers distal de l’iléon')}</div></div>${sel('B', P.MC.B, 'Phénotype (B)')}<div class="field"><label>Périnée (p)</label>${chk('p', 'p — atteinte périnéale')}</div>${sel('G', P.MC.G, 'Croissance (G)')}</div>`;
  };
  R.lireParis = (fd, patho) => { const g = k => fd.get('paris_' + k) || undefined; const sev = { sev: g('sev_' + patho), sevN: g('sevN_' + patho) ? +g('sevN_' + patho) : undefined, score: g('score_' + patho) !== undefined && g('score_' + patho) !== '' ? +g('score_' + patho) : undefined }; if (patho === 'RCH') return R.sevSync(Object.assign({ E: g('E'), S: g('S') }, sev), patho); return R.sevSync(Object.assign({ A: g('A'), L: g('L'), L4a: !!fd.get('paris_L4a'), L4b: !!fd.get('paris_L4b'), B: g('B'), p: !!fd.get('paris_p'), G: g('G') }, sev), patho); };

  /* ---------- Catalogue des molécules / articles de stock ---------- */
  R.ARTICLES = [
    { id: 'IFX100', dci: 'Infliximab',   libelle: 'Infliximab 100 mg — poudre pour sol. à diluer (flacon)', unite: 100, uniteLib: 'mg', voie: 'IV', conservation: '2–8 °C, à l’abri de la lumière', stabilite: 'RCP actuel : stabilité physico-chimique du reconstitué/dilué 28 j à 2–8 °C + 24 h à 25 °C ; microbiologiquement, débuter la perfusion dans les 3 h. Filtre en ligne ≤ 1,2 µm. Flacon : ≤ 30 °C pendant 6 mois max (une seule fois).', serie: 1 },
    { id: 'VDZ300', dci: 'Vedolizumab',  libelle: 'Vedolizumab 300 mg — poudre pour sol. à diluer (flacon)', unite: 300, uniteLib: 'mg', voie: 'IV', conservation: '2–8 °C', stabilite: 'Reconstitué : 8 h à 2–8 °C. Dilué dans 250 mL NaCl 0,9 % : 12 h à 20–25 °C ou 24 h à 2–8 °C.', serie: 2 },
    { id: 'UST130', dci: 'Ustekinumab',  libelle: 'Ustekinumab 130 mg/26 mL — sol. à diluer IV (flacon)', unite: 130, uniteLib: 'mg', voie: 'IV', conservation: '2–8 °C', stabilite: 'Dilué qsp 250 mL NaCl 0,9 % uniquement : 8 h à 15–25 °C, perfusion terminée dans les 8 h ; perfusion ≥ 1 h, filtre 0,2 µm.', serie: 3 },
    { id: 'UST90',  dci: 'Ustekinumab',  libelle: 'Ustekinumab 90 mg/1 mL — seringue préremplie SC', unite: 90, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C (30 j max à T° ambiante ≤ 30 °C)', stabilite: 'Sortir 30 min avant injection.', serie: 3 },
    { id: 'RZB600', dci: 'Risankizumab', libelle: 'Risankizumab 600 mg/10 mL — sol. à diluer IV (flacon)', unite: 600, uniteLib: 'mg', voie: 'IV', conservation: '2–8 °C', stabilite: 'Dilué dans NaCl 0,9 % ou G5 % (1,2–6 mg/mL) : 20 h à 2–8 °C ou 8 h ≤ 25 °C ; perfusion ≥ 1 h (MC) / ≥ 2 h (RCH).', serie: 4 },
    { id: 'RZB360', dci: 'Risankizumab', libelle: 'Risankizumab 360 mg/2,4 mL — cartouche SC (injecteur)', unite: 360, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C', stabilite: 'Hors frigo ≤ 25 °C : 24 h max. Existe aussi en cartouche 180 mg/1,2 mL (RCH).', serie: 4 },
    { id: 'MIR300', dci: 'Mirikizumab',  libelle: 'Mirikizumab 300 mg/15 mL — sol. à diluer IV (flacon)', unite: 300, uniteLib: 'mg', voie: 'IV', conservation: '2–8 °C', stabilite: 'Dilué dans 50–250 mL NaCl 0,9 % ou G5 % ; perfusion ≥ 30 min (RCH) / ≥ 90 min (MC). Stabilité après dilution : se référer au RCP en vigueur.', serie: 5 },
    { id: 'MIR100', dci: 'Mirikizumab',  libelle: 'Mirikizumab 100 mg/1 mL — stylo prérempli SC', unite: 100, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C (≤ 30 °C 2 semaines max)', stabilite: 'Existe aussi en stylo 200 mg/2 mL.', serie: 5 },
    { id: 'GUS200', dci: 'Guselkumab',   libelle: 'Guselkumab 200 mg/20 mL — sol. à diluer IV (flacon)', unite: 200, uniteLib: 'mg', voie: 'IV', conservation: '2–8 °C', stabilite: 'Dilué dans 250 mL NaCl 0,9 % (0,8 mg/mL) : 10 h ≤ 25 °C ; perfusion ≥ 1 h.', serie: 6 },
    { id: 'GUS100', dci: 'Guselkumab',   libelle: 'Guselkumab 100 mg/1 mL — stylo prérempli SC', unite: 100, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C', stabilite: '', serie: 6 },
    { id: 'ADA40',  dci: 'Adalimumab',   libelle: 'Adalimumab 40 mg/0,4 mL — stylo prérempli SC', unite: 40, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C (14 j max à T° ambiante ≤ 25 °C)', stabilite: '', serie: 7 },
    { id: 'ADA80',  dci: 'Adalimumab',   libelle: 'Adalimumab 80 mg/0,8 mL — stylo prérempli SC (induction)', unite: 80, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C (14 j max à T° ambiante ≤ 25 °C)', stabilite: '', serie: 7 },
    { id: 'GOL100', dci: 'Golimumab',    libelle: 'Golimumab 100 mg/1 mL — stylo prérempli SC', unite: 100, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C', stabilite: '', serie: 8 },
    { id: 'RZB180', dci: 'Risankizumab', libelle: 'Risankizumab 180 mg/1,2 mL — cartouche SC (injecteur)', unite: 180, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C', stabilite: '', serie: 11 },
    { id: 'MIR200', dci: 'Mirikizumab',  libelle: 'Mirikizumab 200 mg/2 mL — stylo prérempli SC', unite: 200, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C', stabilite: '', serie: 12 },
    { id: 'GOL50',  dci: 'Golimumab',    libelle: 'Golimumab 50 mg/0,5 mL — stylo prérempli SC', unite: 50, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C', stabilite: '', serie: 8 },
    { id: 'IFX120', dci: 'Infliximab',   libelle: 'Infliximab 120 mg/1 mL — stylo prérempli SC (CT-P13 SC)', unite: 120, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C (≤ 25 °C 28 j max)', stabilite: '', serie: 1 },
    { id: 'VDZ108', dci: 'Vedolizumab',  libelle: 'Vedolizumab 108 mg/0,68 mL — stylo prérempli SC', unite: 108, uniteLib: 'mg', voie: 'SC', conservation: '2–8 °C (≤ 25 °C 7 j max)', stabilite: '', serie: 2 },
    { id: 'NACL250', dci: 'Consommable', libelle: 'NaCl 0,9 % 250 mL — poche', unite: 1, uniteLib: 'u', voie: '—', conservation: 'T° ambiante', stabilite: '', serie: 0 },
    { id: 'SETF12', dci: 'Consommable',  libelle: 'Set de perfusion avec filtre en ligne 1,2 µm', unite: 1, uniteLib: 'u', voie: '—', conservation: 'T° ambiante', stabilite: '', serie: 0 },
    { id: 'HCORT100', dci: 'Prémédication', libelle: 'Hydrocortisone 100 mg — poudre inj.', unite: 100, uniteLib: 'mg', voie: 'IV', conservation: 'T° ambiante', stabilite: '', serie: 0 },
    { id: 'DEXCHLO5', dci: 'Prémédication', libelle: 'Dexchlorphéniramine 5 mg/mL — amp. inj.', unite: 5, uniteLib: 'mg', voie: 'IV', conservation: 'T° ambiante', stabilite: '', serie: 0 }
  ];
  R.article = id => R.ARTICLES.find(a => a.id === id);

  /* ---------- Catalogue du bilan pré-biothérapie (classé par nature d'examen) ---------- */
  R.BILAN_PRE = [
    { id: 'igra',  cat: 'Tuberculose', label: 'QuantiFERON® (IGRA) ou IDR à la tuberculine' },
    { id: 'rxt',   cat: 'Tuberculose', label: 'Radiographie thoracique' },
    { id: 'vhb',   cat: 'Sérologies', label: 'Hépatite B — VHB (Ag HBs, Ac anti-HBc, Ac anti-HBs)' },
    { id: 'vhc',   cat: 'Sérologies', label: 'Hépatite C — VHC' },
    { id: 'vih',   cat: 'Sérologies', label: 'VIH (avec accord des parents et du patient)' },
    { id: 'ebv',   cat: 'Sérologies', label: 'EBV — virus d’Epstein-Barr (important si thiopurine associée)' },
    { id: 'cmv',   cat: 'Sérologies', label: 'CMV — cytomégalovirus' },
    { id: 'vzv',   cat: 'Sérologies', label: 'Varicelle — VZV (si pas d’antécédent certain de varicelle)' },
    { id: 'sero2', cat: 'Sérologies', label: 'Autres sérologies : VHA, rougeole (statut immunitaire)' },
    { id: 'hb',    cat: 'Bilan biologique', label: 'Hémoglobine (taux d’Hb, recherche d’anémie)' },
    { id: 'nfs',   cat: 'Bilan biologique', label: 'NFS-plaquettes' },
    { id: 'crp',   cat: 'Bilan biologique', label: 'CRP' },
    { id: 'vs',    cat: 'Bilan biologique', label: 'VS (vitesse de sédimentation)' },
    { id: 'ferr',  cat: 'Bilan biologique', label: 'Ferritine (bilan martial : fer sérique, coefficient de saturation de la transferrine)' },
    { id: 'bh',    cat: 'Bilan biologique', label: 'ASAT, ALAT (bilan hépatique : GGT, PAL, bilirubine)' },
    { id: 'alb',   cat: 'Bilan biologique', label: 'Albumine' },
    { id: 'renal', cat: 'Fonction rénale et bilan hydrique', label: 'Fonction rénale : créatinine, DFG, urée' },
    { id: 'iono',  cat: 'Fonction rénale et bilan hydrique', label: 'Bilan hydrique : ionogramme sanguin (Na, K, Cl, bicarbonates)' },
    { id: 'lip',   cat: 'Bilan lipidique', label: 'Bilan lipidique : cholestérol total, HDL, LDL, triglycérides (indispensable sous inhibiteurs de JAK et modulateurs S1P)' },
    { id: 'sinus', cat: 'Imagerie et foyers infectieux', label: 'Radiographie des sinus (foyer ORL)' },
    { id: 'foyer', cat: 'Imagerie et foyers infectieux', label: 'Recherche de foyer infectieux (dentaire, urinaire, cutané)' },
    { id: 'croiss', cat: 'Clinique', label: 'Croissance : taille, poids, courbe de croissance et stade pubertaire (retard de croissance)' },
    { id: 'hcg',   cat: 'Clinique', label: 'β-hCG (adolescente réglée)' },
    { id: 'derm',  cat: 'Clinique', label: 'Examen dermatologique (lésions suspectes, antécédent de cancer cutané)' },
    { id: 'ecg',   cat: 'Clinique', label: 'ECG (inhibiteurs de JAK, modulateurs S1P)' },
    { id: 'oph',   cat: 'Clinique', label: 'Examen ophtalmologique — œdème maculaire (ozanimod, étrasimod)' },
    { id: 'pni',   cat: 'Vaccinal', label: 'Vacciné selon le PNI (Programme national d’immunisation) — calendrier vaccinal à jour' },
    { id: 'calpro0', cat: 'Référence', label: 'Calprotectine fécale de référence' },
    { id: 'endo0',   cat: 'Référence', label: 'Endoscopie de référence avec score (SES-CD / Mayo endoscopique)' },
    { id: 'colo0',   cat: 'Référence', label: 'Coloscopie de référence avec biopsies étagées' },
    { id: 'histo0',  cat: 'Référence', label: 'Histologie des biopsies (activité histologique de référence)' },
    { id: 'clostr',  cat: 'Référence', label: 'Recherche de C. difficile / coproculture (si poussée)' }
  ];
  /* repères pédiatriques affichés sous chaque examen du bilan pré-biothérapie : ce qui est attendu « normal » chez l'enfant, pour statuer sans chercher les normes (valeurs usuelles ; le laboratoire local prime) */
  R.BILAN_NORMES = {
    igra: 'Normal = IGRA négatif. IDR : < 5 mm ; positive si ≥ 10 mm (≥ 5 mm chez l’enfant immunodéprimé ou contact d’un cas) — le BCG ne modifie pas l’IGRA.',
    rxt: 'Normal = pas d’infiltrat, de nodule, d’adénopathie hilaire ni de séquelle calcifiée.',
    vhb: 'Normal = Ag HBs négatif, Ac anti-HBc négatif ; Ac anti-HBs ≥ 10 UI/L = vacciné protégé (< 10 : rappel avant le traitement).',
    vhc: 'Normal = Ac anti-VHC négatif (si positif : ARN VHC).',
    vih: 'Normal = sérologie VIH négative.',
    ebv: 'IgG anti-VCA positives = immunisé. Séronégatif (fréquent avant 10 ans) : éviter les thiopurines (risque de lymphome post-EBV), surveiller.',
    cmv: 'IgG positives = immunisé ; IgM positives = infection récente (différer si active).',
    vzv: 'IgG VZV positives = immunisé. Négatives : vacciner (vaccin vivant) au moins 4 semaines avant le début de la biothérapie.',
    sero2: 'VHA IgG et rougeole IgG positives = immunisé ; sinon vacciner (vaccins vivants ≥ 4 semaines avant).',
    hb: 'Hémoglobine (g/dL) : 6 mois–5 ans ≥ 11 ; 5–11 ans ≥ 11,5 ; 12–14 ans ≥ 12 ; ≥ 15 ans : fille ≥ 12, garçon ≥ 13 (seuils OMS de l’anémie). VGM 75–95 fL selon l’âge.',
    nfs: 'Leucocytes 2–6 ans 5–15 G/L ; 6–12 ans 4,5–13,5 ; > 12 ans 4,5–13. Neutrophiles ≥ 1,5 G/L ; lymphocytes ≥ 1,5 G/L (nourrisson 4–10). Plaquettes 150–450 G/L (thrombocytose fréquente en poussée).',
    crp: 'Normal < 5 mg/L (certains laboratoires < 10).',
    vs: 'Normal < 10–13 mm à la 1re heure chez l’enfant (jusqu’à 20 chez l’adolescente).',
    bh: 'ALAT ≤ 25 UI/L (garçon) / ≤ 22 UI/L (fille) — seuils pédiatriques ; ASAT < 40 UI/L (jusqu’à 60 avant 3 ans) ; GGT < 25 UI/L ; PAL physiologiquement élevées en croissance (jusqu’à 350–400 UI/L) ; bilirubine totale < 12 mg/L (< 20 µmol/L).',
    alb: 'Albumine 35–50 g/L après 1 an ; hypoalbuminémie < 35 g/L (dénutrition, entéropathie exsudative).',
    ferr: 'Ferritine : carence martiale si < 15 ng/mL (< 30 ng/mL si CRP élevée) ; valeurs usuelles enfant 10–140 ng/mL. Fer sérique 50–120 µg/dL ; coefficient de saturation 20–40 %.',
    renal: 'Créatinine : 1–3 ans 2–4 mg/L (20–35 µmol/L) ; 4–7 ans 3–5 (25–45) ; 8–10 ans 3–6 (30–55) ; 11–14 ans 4–8 (35–70) ; ≥ 15 ans 5–10 (45–90). DFG (Schwartz) ≥ 90 mL/min/1,73 m². Urée 0,15–0,40 g/L (2,5–6,5 mmol/L).',
    iono: 'Na 135–145 mmol/L ; K 3,5–5 (jusqu’à 5,5 chez le nourrisson) ; Cl 98–107 ; bicarbonates 22–28 mmol/L.',
    lip: 'Enfant/adolescent : cholestérol total < 1,70 g/L ; LDL < 1,10 g/L ; HDL > 0,45 g/L ; triglycérides < 0,75 g/L (0–9 ans) / < 0,90 g/L (10–19 ans), à jeun.',
    sinus: 'Normal = sinus clairs, pas de niveau liquide ni d’opacité (sinus maxillaires visibles dès 3–4 ans, frontaux après 6–8 ans).',
    foyer: 'Normal = pas de foyer dentaire (carie profonde, abcès), ECBU stérile, peau saine ; ORL sans infection en cours.',
    croiss: 'Normal = taille et poids entre −2 et +2 DS sur les courbes de référence, vitesse de croissance ≥ 4–5 cm/an avant la puberté, IMC dans les courbes. Retard de croissance = taille < −2 DS ou ralentissement de la vitesse (passage de couloir) ; noter le stade de Tanner (puberté retardée si > 13 ans fille / > 14 ans garçon sans signe).',
    hcg: 'Normal = β-hCG négative (< 5 UI/L) chez l’adolescente réglée.',
    derm: 'Normal = pas de lésion suspecte, pas d’infection cutanée en cours (impétigo, herpès, verrues étendues), pas d’antécédent de cancer cutané.',
    ecg: 'Normal = rythme sinusal, QTc < 450 ms (< 460 ms chez la fille), pas de trouble de conduction ; FC selon l’âge (6–12 ans 70–110/min, adolescent 55–100/min).',
    oph: 'Normal = fond d’œil sans œdème maculaire (OCT normale si réalisée) ; avant modulateur S1P.',
    pni: 'Normal = calendrier du PNI à jour pour l’âge (BCG, hépatite B, DTC-Hib-polio, pneumocoque, rotavirus, RR/ROR, rappels). Les vaccins vivants (ROR, BCG, varicelle, fièvre jaune) doivent être faits ≥ 4 semaines avant le début ; grippe annuelle et pneumocoque recommandés.',
    calpro0: 'Enfant > 4 ans : < 50 µg/g normal ; 50–250 zone grise ; > 250 µg/g = activité inflammatoire. Nourrisson et < 4 ans : valeurs physiologiquement plus élevées (souvent < 150–200 µg/g).',
    endo0: 'Rémission endoscopique = SES-CD 0–2 (Crohn) ou sous-score Mayo endoscopique 0–1 (RCH). Toute valeur au-dessus = activité, à noter comme référence.',
    colo0: 'Coloscopie normale = muqueuse sans érosion, ulcération, friabilité ni sténose (SES-CD 0–2 / Mayo endoscopique 0–1) ; biopsies étagées systématiques, même en muqueuse saine.',
    histo0: 'Histologie normale = pas d’activité (pas d’infiltrat à polynucléaires, cryptite ni abcès cryptique), architecture conservée ; noter le score d’activité histologique de référence (Nancy, Geboes, GHAS).',
    clostr: 'Normal = toxine C. difficile négative, coproculture négative (pas de Salmonella, Shigella, Campylobacter, Yersinia), parasitologie négative.'
  };
  R.normeBilan = id => R.BILAN_NORMES[id] || '';
  /* complète un bilan enregistré avec les examens ajoutés au catalogue depuis sa création */
  R.completerBilan = bilan => { bilan = bilan || []; bilan.forEach(b => { if (b.statut === 'demande') b.statut = 'attente'; if (!R.BILAN_STATUTS[b.statut]) b.statut = 'attente'; }); R.BILAN_PRE.forEach(b => { if (bilan.some(x => x.id === b.id)) return; const src = { cmv: 'sero2', renal: 'iono' }[b.id]; const o = src && bilan.find(x => x.id === src); bilan.push(o && o.statut !== 'attente' ? { id: b.id, statut: o.statut, date: o.date || '', commentaire: o.commentaire ? o.commentaire + ' (repris de l’ancien libellé groupé)' : '' } : { id: b.id, statut: 'attente', date: '', commentaire: '' }); }); return bilan; };
  R.bilanFait = b => !!b && String(b.statut).startsWith('fait');
  /* définitions des examens d'un bilan : catalogue puis examens personnalisés (id « libre-… », libellé porté par l'entrée) */
  R.bilanDefs = bilan => R.BILAN_PRE.concat((bilan || []).filter(b => b.label && !R.BILAN_PRE.some(x => x.id === b.id)).map(b => ({ id: b.id, cat: b.cat || 'Personnalisé', label: b.label, libre: true })));
  R.defBilan = (id, bilan) => R.bilanDefs(bilan).find(x => x.id === id) || { id, cat: 'Personnalisé', label: id };
  R.BILAN_CATS = () => [...new Set(R.BILAN_PRE.map(b => b.cat))].concat('Personnalisé');
  /* poids : initial (à l'inclusion) et dernier poids mesuré lors d'une séance */
  R.poidsInitial = p => +p.poidsInitial || +((p.historiqueProtocoles || []).find(h => !h.retro) || {}).poids || +p.poids || null;
  /* séances prévues laissées « poids à renseigner » à la création : dose calculée dès qu'un poids est connu */
  R.completerDoses = p => {
    const poids = +p.poids; if (!(poids > 0) || !R.schemaPatient) return 0;
    const att = (p.cures || []).filter(c => c.statut === 'prevue' && c.dose == null && /poids/.test(c.doseTexte || '')); if (!att.length) return 0;
    const sch = R.schemaPatient(p); let n = 0;
    att.forEach(c => { if (c.mgkg > 0) { if (c.voie !== 'IV' || c.mgkg > 20) return; const art = R.article(c.articleId || sch.pr && sch.pr.articleId); const dose = Math.round(c.mgkg * poids); c.dose = dose; c.flacons = art ? Math.ceil(dose / art.unite) : 0; c.doseTexte = `${String(c.mgkg).replace('.', ',')} mg/kg → ${dose} mg`; n++; return; } /* séance ajoutée à la main avec sa propre dose en mg/kg */ const ind = c.phase === 'Induction'; const et = ind ? (sch.induction || []).find(x => +x.jour === +c.jour) || (sch.induction || []).find(x => x.label === c.label) : sch.actuel; if (!et || !sch.pr) return;
      const d = R.doseEtape(sch.pr, et, poids, ind ? 'induction' : 'entretien'); if (d.dose == null) return; c.dose = d.dose; c.flacons = d.flacons; c.doseTexte = d.texte; if (d.articleId) c.articleId = d.articleId; n++; });
    return n;
  };
  R.dernierPoids = p => { const c = (p.cures || []).filter(x => x && x.statut === 'realisee' && +x.poids > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x.dateReelle || '')).sort((a, b) => b.dateReelle.localeCompare(a.dateReelle))[0]; return c ? { poids: +c.poids, date: c.dateReelle } : null; };
  /* flacons (ou unités SC) réellement utilisés pour une séance réalisée, sinon prévus */
  R.flaconsCure = c => c.statut === 'realisee' && c.flaconsUtilises != null && c.flaconsUtilises !== '' ? +c.flaconsUtilises : (+c.flacons || 0);
  R.BILAN_STATUTS = { attente: 'En attente', fait_normal: 'Fait — normal', fait_anormal: 'Fait — anormal', na: 'Non applicable' };
  R.bilanEnCours = b => !b || b.statut === 'attente'; /* pas encore de résultat ; la date, facultative, est celle du prélèvement prévu ou demandé */
  R.bilanDemandeTxt = b => b.date ? (b.date > R.today() ? 'prévu le ' + R.fmtDate(b.date) : 'demandé le ' + R.fmtDate(b.date) + ', résultat attendu') : '';

  /* ---------- Catalogue des éléments de surveillance ---------- */
  /* mode : 'cure' = à chaque cure ; 'echeances' = dates fixes (jours après J0) ; 'periodique' = tous les N jours */
  R.SURVEILLANCE = [
    { id: 'clin',   cat: 'Clinique', label: 'Consultation de suivi (HBI / Mayo partiel, poids, tolérance)', mode: 'periodique', tousLes: 91 },
    { id: 'nfs',    cat: 'Biologie', label: 'NFS-plaquettes', mode: 'cure' },
    { id: 'crp',    cat: 'Biologie', label: 'CRP', mode: 'cure' },
    { id: 'bh',     cat: 'Biologie', label: 'Bilan hépatique (ASAT, ALAT, GGT, PAL)', mode: 'cure' },
    { id: 'creat',  cat: 'Biologie', label: 'Créatinine, ionogramme', mode: 'periodique', tousLes: 91 },
    { id: 'calpro', cat: 'Biologie', label: 'Calprotectine fécale', mode: 'echeances', jours: [98, 182, 365], cible: '< 150–250 µg/g' },
    { id: 'tdm',    cat: 'Pharmacologie', label: 'Dosage pharmacologique — taux résiduel + anticorps anti-médicament', mode: 'echeances', jours: [98], cible: 'résiduel selon la molécule : infliximab ≥ 5 µg/mL, adalimumab ≥ 7,5 µg/mL ; atteinte périnéale : infliximab ≥ 10, adalimumab ≥ 12' },
    { id: 'endo',   cat: 'Morphologie', label: 'Iléo-coloscopie de contrôle (cicatrisation muqueuse)', mode: 'echeances', jours: [182, 365] },
    { id: 'irm',    cat: 'Morphologie', label: 'Entéro-IRM (cicatrisation transmurale)', mode: 'echeances', jours: [365] },
    { id: 'echo',   cat: 'Morphologie', label: 'Échographie intestinale', mode: 'echeances', jours: [91, 182] },
    { id: 'igra',   cat: 'Sécurité', label: 'IGRA de contrôle (exposition / zone d’endémie)', mode: 'echeances', jours: [365] },
    { id: 'derm',   cat: 'Sécurité', label: 'Examen dermatologique annuel', mode: 'echeances', jours: [365] },
    { id: 'fcu',    cat: 'Sécurité', label: 'Frottis cervico-utérin', mode: 'echeances', jours: [365] },
    { id: 'vacc',   cat: 'Sécurité', label: 'Mise à jour vaccinale (grippe annuelle, pneumocoque)', mode: 'echeances', jours: [365] },
    { id: 'lip',    cat: 'Sécurité', label: 'Bilan lipidique (inhibiteurs de JAK)', mode: 'echeances', jours: [56, 182, 365] }
  ];
  R.surv = id => R.SURVEILLANCE.find(s => s.id === id);

  /* ---------- Cibles de taux résiduel (pédiatrie) ----------
     Seuils MINIMAUX par défaut, réglables dans Paramètres (S.settings.tdmCibles = { infliximab: { entretien, perineal, max }, … }) :
     entretien = minimum en entretien ; perineal = minimum si atteinte périnéale (fistule ou abcès périnéal dans le dossier, ou « p » de Paris) ;
     max = borne haute facultative (null : un taux élevé n'est pas une anomalie). Lecture unique : R.cibleTdm(p, molecule).
     Défini ici (chargé avant core.js) pour que migrer() puisse remettre à jour la cible des contrôles générés. */
  R.TDM_MOLECULES = ['Infliximab', 'Adalimumab', 'Golimumab', 'Vedolizumab', 'Ustekinumab', 'Autre'];
  R.TDM_CIBLES_DEFAUT = { infliximab: { entretien: 5, perineal: 10, max: null }, adalimumab: { entretien: 7.5, perineal: 12, max: null }, golimumab: { entretien: 1, perineal: null, max: null }, vedolizumab: { entretien: 12, perineal: null, max: null }, ustekinumab: { entretien: 1, perineal: null, max: null } };
  const nbTdm = v => { const x = +v; return isFinite(x) ? String(Math.round(x * 100) / 100).replace('.', ',') : ''; };
  const numOuNull = v => { if (v == null || v === '') return null; const x = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; };
  /* réglage effectif : valeurs par défaut recouvertes par les nombres valides du réglage (base : objet de la base, sinon R.S) */
  R.tdmCibles = base => { const reg = (((base || R.S || {}).settings || {}).tdmCibles) || {}; const out = {};
    Object.keys(R.TDM_CIBLES_DEFAUT).forEach(m => { const d = R.TDM_CIBLES_DEFAUT[m], r = reg[m] && typeof reg[m] === 'object' ? reg[m] : {}; const ent = numOuNull(r.entretien);
      /* entretien : nombre valide ou défaut ; périnéal et maximum : la clé présente (même vide) vaut réglage explicite (vide = pas de seuil), absente = défaut */
      out[m] = { entretien: ent != null ? ent : d.entretien, perineal: 'perineal' in r ? numOuNull(r.perineal) : d.perineal, max: 'max' in r ? numOuNull(r.max) : d.max }; });
    return out; };
  /* nom de molécule dosée d'après une DCI ou un libellé (« Infliximab SC (CT-P13 SC) » → infliximab) ; '' si inconnue */
  R.moleculeTdm = txt => { const t = String(txt || ''); const m = R.TDM_MOLECULES.find(x => x !== 'Autre' && new RegExp(x, 'i').test(t)); return m ? m.toLowerCase() : ''; };
  /* atteinte périnéale lue dans le dossier : « p » de la classification de Paris (MC, sans date : vaut pour tout le dossier), sinon fistule ou abcès périnéal à un examen clinique (séance ou consultation) des 12 mois qui précèdent la date de référence
     quand (date ISO) : date du dosage pour un dosage fait (le constat d'un dosage passé ne change pas avec la date d'impression), aujourd'hui sinon → { oui, motif } */
  R.atteintePerineale = (p, quand) => { if (!p) return { oui: false, motif: '' };
    if (p.paris && p.paris.p) return { oui: true, motif: 'atteinte périnéale (Paris p)' };
    const fin = quand || R.today(), depuis = R.addDays(fin, -365), signes = d => !!d && Array.isArray(d.perineal) && (d.perineal.includes('fistule') || d.perineal.includes('abces'));
    const ex = [...(p.cures || []).filter(c => c.statut === 'realisee' && c.dateReelle && signes(c.clinique)).map(c => c.dateReelle), ...(p.surveillance || []).filter(s => s.statut === 'faite' && s.dateFaite && signes(s.clinique)).map(s => s.dateFaite)].filter(d => d >= depuis && d <= fin).sort();
    return ex.length ? { oui: true, motif: `atteinte périnéale (examen du ${R.fmtDate ? R.fmtDate(ex[ex.length - 1]) : ex[ex.length - 1]})` } : { oui: false, motif: '' }; };
  R.cibleTdmTexte = (min, max) => max != null ? `${nbTdm(min)}–${nbTdm(max)} µg/mL` : `≥ ${nbTdm(min)} µg/mL`;
  /* date de référence d'un contrôle de dosage : date de réalisation s'il est fait, sinon null (aujourd'hui) */
  R.dateRefTdm = s => s && s.statut === 'faite' && s.dateFaite ? String(s.dateFaite) : null;
  /* cible du patient pour une molécule (DCI, libellé ou nom) : { min, max|null, texte '≥ 5 µg/mL' | '3–7 µg/mL', court '≥ 5', motif 'atteinte périnéale (…)' | '', perineal, molecule } ou null si la molécule n'a pas de cible ; quand : date de référence de l'atteinte périnéale (R.dateRefTdm, aujourd'hui par défaut) */
  R.cibleTdm = (p, molecule, base, quand) => { const m = R.moleculeTdm(molecule); const c = m && R.tdmCibles(base)[m]; if (!c) return null;
    const per = R.atteintePerineale(p, quand || null); const perOk = per.oui && c.perineal != null; const min = perOk ? c.perineal : c.entretien, max = c.max != null && c.max > min ? c.max : null;
    return { min, max, texte: R.cibleTdmTexte(min, max), court: R.cibleTdmTexte(min, max).replace(' µg/mL', ''), motif: perOk ? per.motif : '', perineal: perOk, molecule: m }; };
  /* vue de compatibilité { infliximab: [min entretien, max|null], … } (sans patient) */
  Object.defineProperty(R, 'TDM_CIBLES', { get: () => { const c = R.tdmCibles(), out = {}; Object.keys(c).forEach(m => { out[m] = [c[m].entretien, c[m].max != null && c[m].max > c[m].entretien ? c[m].max : null]; }); return out; }, configurable: true });
  /* texte générique de la cible d'un contrôle sans molécule connue (catalogue, plan) : « résiduel selon la molécule : infliximab ≥ 5 µg/mL, adalimumab ≥ 7,5 µg/mL ; atteinte périnéale : infliximab ≥ 10, adalimumab ≥ 12 » */
  R.cibleTdmGenerique = base => { const c = R.tdmCibles(base); const ent = ['infliximab', 'adalimumab'].map(m => `${m} ${R.cibleTdmTexte(c[m].entretien, c[m].max != null && c[m].max > c[m].entretien ? c[m].max : null)}`).join(', ');
    const per = ['infliximab', 'adalimumab'].filter(m => c[m].perineal != null).map(m => `${m} ≥ ${nbTdm(c[m].perineal)}`).join(', '); return `résiduel selon la molécule : ${ent}${per ? ' ; atteinte périnéale : ' + per : ''}`; };
  const protoDe = (base, id) => (((base && base.protocoles) || (R.S && R.S.protocoles) || R.PROTOCOLES_DEFAUT || []).find(x => x.id === id)) || (R.PROTOCOLES_DEFAUT || []).find(x => x.id === id) || null;
  /* molécule d'un contrôle de dosage : dosage saisi (s.tdm.molecule), sinon DCI du protocole du cycle */
  R.moleculeControleTdm = (p, s, base) => { if (s && s.tdm && s.tdm.molecule) return R.moleculeTdm(s.tdm.molecule); const cyc = (s && s.cycle) || (p && p.cycleCourant) || 1; const h = ((p && p.historiqueProtocoles) || []).find(x => x.cycle === cyc); const pr = protoDe(base, (h && h.protocoleId) || (p && p.protocoleId)); return R.moleculeTdm(pr && pr.dci); };
  /* cible écrite sur un contrôle de dosage généré (par molécule et dossier) : « infliximab ≥ 10 µg/mL (atteinte périnéale) », sinon le texte générique ; dosage fait : atteinte périnéale à la date du dosage */
  R.cibleTdmControle = (p, s, base) => { const m = R.moleculeControleTdm(p, s, base); const c = m ? R.cibleTdm(p, m, base, R.dateRefTdm(s)) : null; return c ? `${m} ${c.texte}${c.perineal ? ' (atteinte périnéale)' : ''}` : R.cibleTdmGenerique(base); };
  /* cible générée par l'application (toutes versions), par opposition à une cible saisie à la main (importée) qui n'est jamais touchée */
  R.estCibleTdmGeneree = txt => { const t = String(txt || '').trim(); if (!t) return true; return /^résiduel selon la molécule/i.test(t) || /^Infliximab résiduel ≥ 5 µg\/mL \(AGA 2017\)/.test(t) || /^(infliximab|adalimumab|golimumab|vedolizumab|ustekinumab) (≥ [\d,]+|[\d,]+–[\d,]+) µg\/mL( \(atteinte périnéale\))?$/.test(t); };
  /* cible affichée à l'écran pour un contrôle : dosage à cible générée → cible du dossier calculée maintenant (jamais une valeur mémorisée périmée) ; cible saisie à la main ou autre contrôle → valeur mémorisée */
  /* dosage FAIT : cible figée au moment de « Marquer fait » (s.cibleFigee = { texte '≥ 5 µg/mL', court, min, max|null, molecule, perineal, motif, le } ; texte '' : pas de cible pour cette molécule) ;
     un changement du réglage des cibles, de l'atteinte périnéale ou un import ne réécrit plus l'interprétation des dosages passés (seulement celle des dosages prévus) */
  R.figerCibleTdm = (p, s, base) => { if (!s || s.id !== 'tdm') return null; const m = R.moleculeControleTdm(p, s, base); const c = m ? R.cibleTdm(p, m, base, R.dateRefTdm(s)) : null;
    s.cibleFigee = c ? { texte: c.texte, court: c.court, min: c.min, max: c.max, molecule: m, perineal: !!c.perineal, motif: c.motif || '', le: R.today() } : { texte: '', molecule: m || '', le: R.today() }; return s.cibleFigee; };
  /* migration (idempotente) : dosages déjà faits sans cible figée → cible actuelle figée une fois */
  R.figerCiblesTdm = base => { let n = 0; (((base || R.S || {}).patients) || []).forEach(p => ((p && p.surveillance) || []).forEach(s => { if (s && s.id === 'tdm' && s.statut === 'faite' && !s.cibleFigee) { R.figerCibleTdm(p, s, base); n++; } })); return n; };
  /* texte de la cible figée d'un dosage fait : « infliximab ≥ 10 µg/mL (atteinte périnéale) » ; '' sans cible figée ou sans cible */
  R.cibleFigeeTexte = s => { const f = s && s.statut === 'faite' && s.cibleFigee; return f && f.texte ? `${f.molecule} ${f.texte}${f.perineal ? ' (atteinte périnéale)' : ''}` : ''; };
  R.cibleControle = (p, s) => !s ? '' : s.id === 'tdm' && s.statut === 'faite' && s.cibleFigee ? R.cibleFigeeTexte(s) : s.id === 'tdm' && p && R.estCibleTdmGeneree(s.cible) ? R.cibleTdmControle(p, s) : (s.cible || '');
  /* remet à jour la cible des contrôles de dosage générés d'un dossier (réglage, molécule du cycle, atteinte périnéale) ; dosage fait à cible figée : texte figé ; idempotent ; renvoie le nombre de cibles modifiées */
  R.rafraichirCiblesTdmPatient = (p, base) => { let n = 0; ((p && p.surveillance) || []).forEach(s => { if (!s || s.id !== 'tdm' || (s.cible != null && !R.estCibleTdmGeneree(s.cible))) return; const c = s.statut === 'faite' && s.cibleFigee ? (R.cibleFigeeTexte(s) || s.cible || '') : R.cibleTdmControle(p, s, base); if (s.cible !== c) { s.cible = c; n++; } }); return n; };
  R.rafraichirCiblesTdm = base => { let n = 0; (((base || R.S || {}).patients) || []).forEach(p => { n += R.rafraichirCiblesTdmPatient(p, base); }); return n; };

  /* ---------- Protocoles thérapeutiques ----------
     doseType : 'mgkg' (mg/kg), 'mg' (dose fixe), 'palier' (paliers de poids), 'po' (voie orale, texte)
     phases   : induction = étapes datées ; entretien = intervalle régulier
  ---------------------------------------------------- */
  R.PROTOCOLES_DEFAUT = [
    {
      id: 'ifx-iv', dureeSeanceMin: 180, variantes: [{ nom: 'Optimisée 10 mg/kg toutes les 8 semaines', doseInduction: 5, doseEntretien: 10, intervalleJours: 56 }, { nom: 'Intervalle raccourci 5 mg/kg toutes les 6 semaines', doseInduction: 5, doseEntretien: 5, intervalleJours: 42 }, { nom: 'Intensifiée 10 mg/kg toutes les 4 semaines', doseInduction: null, doseEntretien: 10, intervalleJours: 28 }], dci: 'Infliximab', specialites: 'Remicade®, Remsima®, Inflectra®, Flixabi®, Zessly®', classe: 'Anti-TNFα',
      voie: 'IV', indications: ['MC', 'RCH'], articleId: 'IFX100', doseType: 'mgkg', doseRef: 5,
      induction: [{ label: 'S0', jour: 0, dose: 5, voie: 'IV' }, { label: 'S2', jour: 14, dose: 5, voie: 'IV' }, { label: 'S6', jour: 42, dose: 5, voie: 'IV' }],
      entretien: { debutJour: 98, intervalleJours: 56, dose: 5, voie: 'IV', label: 'toutes les 8 semaines' },
      dureePerfusion: '2 h (réduction à 1 h possible à partir de la 4e perfusion si bien toléré)',
      preparation: 'Reconstitution 10 mL EPPI par flacon, dilution dans 250 mL NaCl 0,9 %, filtre en ligne ≤ 1,2 µm',
      premedication: 'Non systématique. Si antécédent de réaction : paracétamol 1 g PO + dexchlorphéniramine 5 mg IV ± hydrocortisone 100–200 mg IV, 30 min avant.',
      surveillancePerf: 'Constantes (TA, FC, T°) avant, toutes les 30 min pendant, puis observation 1–2 h après (RCP). Adrénaline, antihistaminique, corticoïde disponibles.',
      optimisation: 'Perte de réponse : 10 mg/kg (RCP MC) et/ou intervalle 4–6 semaines (pratique GETAID), guidés par le taux résiduel (cible pédiatrique ≥ 5 µg/mL en entretien, ≥ 10 µg/mL si atteinte périnéale ; réglable dans Paramètres) et les anticorps anti-infliximab.',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo', 'tdm', 'actnf'],
      remarque: 'Immunosuppresseur associé (thiopurine) discuté pour limiter l’immunisation (SONIC / UC-SUCCESS).'
    },
    {
      id: 'ifx-sc', dureeSeanceMin: 180, dci: 'Infliximab SC (CT-P13 SC)', specialites: 'Remsima® SC 120 mg', classe: 'Anti-TNFα',
      voie: 'IV puis SC', indications: ['MC', 'RCH'], articleId: 'IFX100', articleEntretienId: 'IFX120', doseType: 'mgkg', doseRef: 5,
      induction: [{ label: 'S0', jour: 0, dose: 5, voie: 'IV' }, { label: 'S2', jour: 14, dose: 5, voie: 'IV' }],
      entretien: { debutJour: 42, intervalleJours: 14, dose: 120, doseType: 'mg', voie: 'SC', label: '120 mg SC toutes les 2 semaines dès S6' },
      dureePerfusion: '2 h (induction IV)', preparation: 'Idem infliximab IV pour l’induction',
      premedication: 'Non systématique.', surveillancePerf: 'Idem infliximab IV.',
      optimisation: 'Relais depuis l’entretien IV : 120 mg SC 8 semaines après la dernière perfusion. Non-réponse à S14 (2 IV + 5 SC) : arrêt.',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo', 'tdm', 'actnf'], remarque: ''
    },
    {
      id: 'vdz-iv', dureeSeanceMin: 150, variantes: [{ nom: 'Intervalle 4 semaines (baisse de réponse)', doseInduction: 300, doseEntretien: 300, intervalleJours: 28 }], dci: 'Vedolizumab', specialites: 'Entyvio®', classe: 'Anti-intégrine α4β7',
      voie: 'IV', indications: ['MC', 'RCH'], articleId: 'VDZ300', doseType: 'mg', doseRef: 300,
      induction: [{ label: 'S0', jour: 0, dose: 300, voie: 'IV' }, { label: 'S2', jour: 14, dose: 300, voie: 'IV' }, { label: 'S6', jour: 42, dose: 300, voie: 'IV' }],
      entretien: { debutJour: 98, intervalleJours: 56, dose: 300, voie: 'IV', label: 'toutes les 8 semaines' },
      dureePerfusion: '30 min ; surveillance ≈ 2 h après les 2 premières perfusions puis ≈ 1 h',
      preparation: 'Reconstitution 4,8 mL EPPI, dilution dans 250 mL NaCl 0,9 %',
      premedication: 'Aucune.', surveillancePerf: 'Constantes avant / après ; signes d’hypersensibilité.',
      optimisation: 'Baisse de réponse : intervalle 4 semaines. MC : perfusion supplémentaire à S10 possible, arrêt si absence de bénéfice à S14 ; RCH : réévaluer à S10.',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: 'Action sélective intestinale : profil infectieux favorable.'
    },
    {
      id: 'vdz-sc', dureeSeanceMin: 150, dci: 'Vedolizumab SC', specialites: 'Entyvio® 108 mg SC', classe: 'Anti-intégrine α4β7',
      voie: 'IV puis SC', indications: ['MC', 'RCH'], articleId: 'VDZ300', articleEntretienId: 'VDZ108', doseType: 'mg', doseRef: 300,
      induction: [{ label: 'S0', jour: 0, dose: 300, voie: 'IV' }, { label: 'S2', jour: 14, dose: 300, voie: 'IV' }],
      entretien: { debutJour: 42, intervalleJours: 14, dose: 108, doseType: 'mg', voie: 'SC', label: '108 mg SC toutes les 2 semaines dès S6' },
      dureePerfusion: '30 min (induction IV)', preparation: 'Idem vedolizumab IV', premedication: 'Aucune.', surveillancePerf: '—',
      optimisation: '—', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: ''
    },
    {
      id: 'ust', dureeSeanceMin: 120, variantes: [{ nom: 'Entretien toutes les 8 semaines (réponse insuffisante)', doseInduction: null, doseEntretien: 90, intervalleJours: 56 }], dci: 'Ustekinumab', specialites: 'Stelara®, Wezlana®, Uzpruvo®, Pyzchiva®', classe: 'Anti-IL-12/23 (p40)',
      voie: 'IV puis SC', indications: ['MC', 'RCH'], articleId: 'UST130', articleEntretienId: 'UST90', doseType: 'palier',
      paliers: [{ max: 55, dose: 260, flacons: 2 }, { max: 85, dose: 390, flacons: 3 }, { max: Infinity, dose: 520, flacons: 4 }],
      induction: [{ label: 'S0', jour: 0, dose: null, voie: 'IV' }],
      entretien: { debutJour: 56, intervalleJours: 84, dose: 90, doseType: 'mg', voie: 'SC', label: '90 mg SC à S8 puis toutes les 12 semaines' },
      dureePerfusion: '≥ 1 h', preparation: 'Dilution dans 250 mL NaCl 0,9 % (retirer un volume équivalent), filtre 0,2 µm',
      premedication: 'Aucune.', surveillancePerf: 'Constantes avant / après.',
      optimisation: 'Réponse insuffisante : intervalle 8 semaines. Induction IV : ≈ 6 mg/kg (≤ 55 kg : 260 mg ; 56–85 kg : 390 mg ; > 85 kg : 520 mg).',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: ''
    },
    {
      id: 'rzb-mc', dureeSeanceMin: 120, variantes: [], dci: 'Risankizumab — Crohn', specialites: 'Skyrizi®', classe: 'Anti-IL-23 (p19)',
      voie: 'IV puis SC', indications: ['MC'], articleId: 'RZB600', articleEntretienId: 'RZB360', doseType: 'mg', doseRef: 600,
      induction: [{ label: 'S0', jour: 0, dose: 600, voie: 'IV' }, { label: 'S4', jour: 28, dose: 600, voie: 'IV' }, { label: 'S8', jour: 56, dose: 600, voie: 'IV' }],
      entretien: { debutJour: 84, intervalleJours: 56, dose: 360, doseType: 'mg', voie: 'SC', label: '360 mg SC à S12 puis toutes les 8 semaines' },
      dureePerfusion: '≥ 1 h', preparation: 'Dilution dans 100–250 mL NaCl 0,9 %', premedication: 'Aucune.', surveillancePerf: 'Constantes avant / après.',
      optimisation: '—', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: 'Bilan hépatique recommandé pendant l’induction.'
    },
    {
      id: 'rzb-rch', dureeSeanceMin: 180, dci: 'Risankizumab — RCH', specialites: 'Skyrizi®', classe: 'Anti-IL-23 (p19)',
      voie: 'IV puis SC', indications: ['RCH'], articleId: 'RZB600', articleEntretienId: 'RZB360', doseType: 'mg', doseRef: 1200,
      induction: [{ label: 'S0', jour: 0, dose: 1200, voie: 'IV' }, { label: 'S4', jour: 28, dose: 1200, voie: 'IV' }, { label: 'S8', jour: 56, dose: 1200, voie: 'IV' }],
      entretien: { debutJour: 84, intervalleJours: 56, dose: 360, doseType: 'mg', voie: 'SC', label: '180 ou 360 mg SC à S12 puis toutes les 8 semaines' },
      dureePerfusion: '≥ 2 h', preparation: 'Dilution dans 250 mL NaCl 0,9 %', premedication: 'Aucune.', surveillancePerf: 'Constantes avant / après.',
      optimisation: '—', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: ''
    },
    {
      id: 'mir-rch', dureeSeanceMin: 90, dci: 'Mirikizumab — RCH', specialites: 'Omvoh®', classe: 'Anti-IL-23 (p19)',
      voie: 'IV puis SC', indications: ['RCH'], articleId: 'MIR300', articleEntretienId: 'MIR100', doseType: 'mg', doseRef: 300,
      induction: [{ label: 'S0', jour: 0, dose: 300, voie: 'IV' }, { label: 'S4', jour: 28, dose: 300, voie: 'IV' }, { label: 'S8', jour: 56, dose: 300, voie: 'IV' }],
      entretien: { debutJour: 84, intervalleJours: 28, dose: 200, doseType: 'mg', voie: 'SC', label: '200 mg SC (2 × 100 mg) toutes les 4 semaines dès S12' },
      dureePerfusion: '≥ 30 min', preparation: 'Dilution dans 50–250 mL NaCl 0,9 %', premedication: 'Aucune.', surveillancePerf: 'Constantes avant / après.',
      optimisation: 'Perte de réponse : 300 mg IV à S12, S16, S20 puis reprise SC.', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: 'Maladie de Crohn : 900 mg IV (3 flacons) S0/S4/S8 (≥ 90 min) puis 300 mg SC (100 + 200 mg) toutes les 4 semaines.'
    },
    {
      id: 'gus-rch', dureeSeanceMin: 120, dci: 'Guselkumab — RCH', specialites: 'Tremfya®', classe: 'Anti-IL-23 (p19)',
      voie: 'IV puis SC', indications: ['RCH', 'MC'], articleId: 'GUS200', articleEntretienId: 'GUS100', doseType: 'mg', doseRef: 200,
      induction: [{ label: 'S0', jour: 0, dose: 200, voie: 'IV' }, { label: 'S4', jour: 28, dose: 200, voie: 'IV' }, { label: 'S8', jour: 56, dose: 200, voie: 'IV' }],
      entretien: { debutJour: 112, intervalleJours: 56, dose: 100, doseType: 'mg', voie: 'SC', label: '100 mg SC toutes les 8 semaines dès S16 (ou 200 mg toutes les 4 semaines dès S12)' },
      dureePerfusion: '≥ 1 h', preparation: 'Dilution dans 250 mL NaCl 0,9 %', premedication: 'Aucune.', surveillancePerf: 'Constantes avant / après.',
      optimisation: 'Alternative d’induction SC : 400 mg (2 × 200 mg) S0/S4/S8. Bénéfice insuffisant : 200 mg SC toutes les 4 semaines dès S12.', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: ''
    },
    {
      id: 'ada', dureeSeanceMin: 30, variantes: [{ nom: '40 mg toutes les semaines', doseInduction: null, doseEntretien: 40, intervalleJours: 7 }, { nom: '80 mg toutes les 2 semaines', doseInduction: null, doseEntretien: 80, intervalleJours: 14 }], dci: 'Adalimumab', specialites: 'Humira®, Amgevita®, Hyrimoz®, Idacio®, Yuflyma®…', classe: 'Anti-TNFα',
      voie: 'SC', indications: ['MC', 'RCH'], articleId: 'ADA80', articleEntretienId: 'ADA40', doseType: 'mg', doseRef: 40,
      induction: [{ label: 'S0', jour: 0, dose: 160, voie: 'SC' }, { label: 'S2', jour: 14, dose: 80, voie: 'SC' }],
      entretien: { debutJour: 28, intervalleJours: 14, dose: 40, voie: 'SC', label: '40 mg SC toutes les 2 semaines dès S4' },
      dureePerfusion: '— (auto-injection, dispensation rétrocession)', preparation: '—',
      premedication: 'Aucune.', surveillancePerf: 'Éducation à l’auto-injection, rotation des sites.',
      optimisation: 'Réponse insuffisante : 40 mg/semaine ou 80 mg toutes les 2 semaines (taux résiduel cible pédiatrique ≥ 7,5 µg/mL, ≥ 12 µg/mL si atteinte périnéale ; réglable dans Paramètres).',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo', 'tdm', 'actnf'], remarque: 'MC : induction 80 mg S0 / 40 mg S2 possible (RCP) ; 160/80 mg = réponse plus rapide, plus d’effets indésirables.'
    },
    {
      id: 'gol-rch', dureeSeanceMin: 30, dci: 'Golimumab — RCH', specialites: 'Simponi®', classe: 'Anti-TNFα',
      voie: 'SC', indications: ['RCH'], articleId: 'GOL100', articleEntretienId: 'GOL50', doseType: 'mg', doseRef: 50,
      induction: [{ label: 'S0', jour: 0, dose: 200, voie: 'SC' }, { label: 'S2', jour: 14, dose: 100, voie: 'SC' }],
      entretien: { debutJour: 42, intervalleJours: 28, dose: 50, doseType: 'palier', voie: 'SC', label: '50 mg (< 80 kg) ou 100 mg (≥ 80 kg) SC toutes les 4 semaines dès S6' }, paliers: [{ max: 79.99, dose: 50, flacons: 1, lib: 'stylo de 50 mg', articleId: 'GOL50' }, { max: Infinity, dose: 100, flacons: 1, lib: 'stylo de 100 mg', articleId: 'GOL100' }],
      dureePerfusion: '—', preparation: '—', premedication: 'Aucune.', surveillancePerf: 'Éducation à l’auto-injection.',
      optimisation: 'Dose d’entretien selon le poids (100 mg si ≥ 80 kg).', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo', 'tdm', 'actnf'], remarque: ''
    },
    {
      id: 'upa-mc', dureeSeanceMin: 0, dci: 'Upadacitinib — Crohn', specialites: 'Rinvoq®', classe: 'Inhibiteur de JAK1', voie: 'PO', indications: ['MC'], articleId: null, doseType: 'po',
      induction: [{ label: 'Induction', jour: 0, dose: null, voie: 'PO', texte: '45 mg/j pendant 12 sem.' }],
      entretien: { debutJour: 84, intervalleJours: 28, dose: null, voie: 'PO', label: '15 mg/j (30 mg/j si maladie sévère / réfractaire) dès S12 — renouvellement mensuel', texte: '15 ou 30 mg/j' },
      dureePerfusion: '—', preparation: '—', premedication: '—', surveillancePerf: 'Bilan lipidique S8–S12, NFS, bilan hépatique, CPK ; zona (vaccin recombinant recommandé).',
      optimisation: 'Âge ≥ 65 ans : 15 mg/j maximum. Facteurs de risque CV / thromboembolique, tabagisme : dose minimale efficace. Ne pas instaurer si lymphocytes < 500/mm³, PNN < 1 000/mm³, Hb < 8 g/dL.',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: 'Contraception efficace obligatoire.'
    },
    {
      id: 'upa-rch', dureeSeanceMin: 0, dci: 'Upadacitinib — RCH', specialites: 'Rinvoq®', classe: 'Inhibiteur de JAK1', voie: 'PO', indications: ['RCH'], articleId: null, doseType: 'po',
      induction: [{ label: 'Induction', jour: 0, dose: null, voie: 'PO', texte: '45 mg/j pendant 8 sem.' }],
      entretien: { debutJour: 56, intervalleJours: 28, dose: null, voie: 'PO', label: '15 mg/j (30 mg/j si maladie sévère / réfractaire) dès S8 — renouvellement mensuel', texte: '15 ou 30 mg/j' },
      dureePerfusion: '—', preparation: '—', premedication: '—', surveillancePerf: 'Bilan lipidique S8–S12, NFS, bilan hépatique, CPK ; zona (vaccin recombinant recommandé).',
      optimisation: 'Âge ≥ 65 ans : 15 mg/j maximum. Facteurs de risque CV / thromboembolique, tabagisme : dose minimale efficace. Ne pas instaurer si lymphocytes < 500/mm³, PNN < 1 000/mm³, Hb < 8 g/dL.',
      surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: 'Contraception efficace obligatoire.'
    },
    {
      id: 'tofa', dureeSeanceMin: 0, dci: 'Tofacitinib — RCH', specialites: 'Xeljanz®', classe: 'Inhibiteur de JAK (pan-JAK)', voie: 'PO', indications: ['RCH'], articleId: null, doseType: 'po',
      induction: [{ label: 'Induction', jour: 0, dose: null, voie: 'PO', texte: '10 mg × 2/j pendant 8 sem. (prolongeable à 16 sem.)' }],
      entretien: { debutJour: 56, intervalleJours: 28, dose: null, voie: 'PO', label: '5 mg × 2/j (10 mg × 2/j si nécessaire, durée minimale)', texte: '5 mg × 2/j' },
      dureePerfusion: '—', preparation: '—', premedication: '—', surveillancePerf: 'NFS, bilan hépatique, lipides à 8 sem. ; risque thromboembolique et zona (vaccin recombinant).',
      optimisation: 'Arrêt si absence de bénéfice à 16 semaines. Restrictions PRAC : ≥ 65 ans, fumeur ou ancien fumeur, facteurs de risque cardiovasculaire ou thromboembolique, cancer → uniquement en l’absence d’alternative, à la dose minimale ; 10 mg × 2/j d’entretien à éviter chez ces patients. Ne pas instaurer si lymphocytes < 750/mm³, PNN < 1 000/mm³, Hb < 9 g/dL.', surveillanceDefaut: ['clin', 'colo', 'recto', 'biostd', 'calpro', 'irm', 'echo'], remarque: ''
    }
  ];

  /* ---------- Calcul de dose et génération du calendrier ---------- */
  R.doseEtape = function (proto, etape, poids, phase) {
    const dt = etape.doseType || (phase === 'entretien' ? (proto.entretien.doseType || proto.doseType) : proto.doseType);
    if (dt === 'po') return { dose: null, texte: etape.texte || proto.entretien.texte || '', flacons: 0 };
    if ((dt === 'mgkg' || dt === 'palier') && !(+poids > 0)) return { dose: null, flacons: 0, texte: 'poids à renseigner' }; /* même texte que l'assistant : completerDoses recalcule dès qu'un poids est saisi */
    if (dt === 'palier') {
      const p = (proto.paliers || []).find(x => poids <= x.max) || proto.paliers[proto.paliers.length - 1];
      return { dose: p.dose, flacons: p.flacons, articleId: p.articleId, texte: `${p.dose} mg (${p.flacons} ${p.lib || 'flacons'})` };
    }
    const art = R.article(phase === 'entretien' && proto.articleEntretienId ? proto.articleEntretienId : proto.articleId);
    if (etape.dose == null || etape.dose === '' || isNaN(etape.dose)) return { dose: null, flacons: 0, texte: 'dose à préciser' };
    let dose = dt === 'mgkg' ? Math.round(etape.dose * poids) : etape.dose;
    const flacons = art ? Math.ceil(dose / art.unite) : 0;
    return { dose, flacons, texte: dt === 'mgkg' ? `${String(etape.dose).replace('.', ',')} mg/kg → ${dose} mg` : `${dose} mg` };
  };

  R.genererCures = function (proto, dateDebut, poids, horizonJours) {
    horizonJours = horizonJours || 365;
    const cures = []; let n = 1;
    (proto.induction || []).forEach(et => {
      const d = R.doseEtape(proto, et, poids, 'induction');
      cures.push({ n: n++, cycle: 1, protocoleId: proto.id, phase: 'Induction', label: et.label, jour: et.jour, datePrevue: R.jourOuvre(R.addDays(dateDebut, et.jour)), voie: et.voie, dose: d.dose, doseTexte: d.texte, flacons: d.flacons, articleId: proto.articleId, statut: 'prevue' });
    });
    const e = proto.entretien;
    if (e) {
      const inter = Math.max(7, +e.intervalleJours || 56);
      for (let j = +e.debutJour || 0; j <= horizonJours; j += inter) {
        const d = R.doseEtape(proto, { dose: e.dose, doseType: e.doseType, texte: e.texte }, poids, 'entretien');
        cures.push({ n: n++, cycle: 1, protocoleId: proto.id, phase: 'Entretien', label: R.libelleJour(j), jour: j, datePrevue: R.jourOuvre(R.addDays(dateDebut, j)), voie: e.voie, dose: d.dose, doseTexte: d.texte, flacons: d.flacons, articleId: d.articleId || proto.articleEntretienId || proto.articleId, statut: 'prevue' });
      }
    }
    return cures;
  };

  R.genererSurveillance = function (ids, dateDebut, horizonJours) {
    horizonJours = horizonJours || 365; const out = [];
    ids.forEach(id => {
      const s = R.surv(id); if (!s) return;
      if (s.mode === 'cure') out.push({ id: s.id, label: s.label, cat: s.cat, mode: 'cure', echeance: null, statut: 'cure' });
      else if (s.mode === 'periodique') { for (let j = s.tousLes; j <= horizonJours; j += s.tousLes) out.push({ id: s.id, label: s.label, cat: s.cat, mode: 'echeance', jour: j, echeance: R.addDays(dateDebut, j), statut: 'prevue' }); }
      else s.jours.forEach(j => out.push({ id: s.id, label: s.label, cat: s.cat, mode: 'echeance', jour: j, echeance: R.addDays(dateDebut, j), statut: 'prevue', cible: s.cible }));
    });
    return out.sort((a, b) => (a.jour || 0) - (b.jour || 0));
  };

  /* Applique une variante de posologie { doseInduction, doseEntretien, intervalleJours } à une copie du protocole */
  R.appliquerVariante = function (proto, v) {
    const tmp = Object.assign({}, proto, { induction: (proto.induction || []).map(e => Object.assign({}, e)), entretien: proto.entretien ? Object.assign({}, proto.entretien) : null });
    if (!v) return tmp;
    if (v.doseInduction != null && proto.doseType !== 'palier' && proto.doseType !== 'po') tmp.induction.forEach(e => { if (e.dose != null) e.dose = v.doseInduction; });
    if (tmp.entretien) { if (v.doseEntretien != null) tmp.entretien.dose = v.doseEntretien; if (v.intervalleJours) tmp.entretien.intervalleJours = v.intervalleJours; if (v.nom) tmp.entretien.label = v.nom; }
    return tmp;
  };

  /* ---------- Changement de protocole (nouveau cycle) ---------- */
  R.j0 = (p, cycle) => { const h = (p.historiqueProtocoles || []).find(x => x.cycle === (cycle || p.cycleCourant || 1)); return h ? h.dateDebut : p.dateDebut; };
  /* spécialités (marques) listées dans un protocole : « Remicade®, Remsima®, Inflectra®… » → tableau */
  R.specialitesDe = pr => String((pr || {}).specialites || '').split(/\s*[,;/]\s*/).map(s => s.replace(/…$/, '').trim()).filter(Boolean);
  /* spécialité affichée pour un patient : celle choisie, sinon la liste du protocole */
  R.specialiteTxt = (p, pr) => (p && p.specialite) || (pr && pr.specialites) || '';
  R.specialiteOptions = (pr, sel) => `<option value="">Non précisée${pr && R.specialitesDe(pr).length ? ' (' + R.esc(pr.specialites) + ')' : ''}</option>` + R.specialitesDe(pr).map(s => `<option value="${R.esc(s)}"${s === sel ? ' selected' : ''}>${R.esc(s)}</option>`).join('');
  R.changerProtocole = function (p, o) {
    /* o : { protocoleId, dateDebut, poids, motif, par, debut: 'induction'|'entretien', horizonJours } */
    const proto = R.proto ? R.proto(o.protocoleId) : R.PROTOCOLES_DEFAUT.find(x => x.id === o.protocoleId);
    p.historiqueProtocoles = p.historiqueProtocoles || [{ cycle: 1, protocoleId: p.protocoleId, dateDebut: p.dateDebut, poids: p.poids, statut: 'en cours', modifications: [] }];
    const ancien = p.historiqueProtocoles[p.historiqueProtocoles.length - 1];
    const cyc = ancien.cycle;
    const curesAnc = p.cures.filter(c => (c.cycle || 1) === cyc);
    const planifiees = curesAnc.filter(c => c.statut === 'prevue' || c.statut === 'reportee' || c.statut === 'manquee');
    ancien.planifieJusqua = curesAnc.length ? curesAnc[curesAnc.length - 1].label : '—';
    const derniereFaite = [...curesAnc].reverse().find(c => c.statut === 'realisee');
    ancien.arreteA = R.libelleJour(Math.max(0, Math.round(R.diffDays(ancien.dateDebut, o.dateDebut) / 7) * 7));
    ancien.derniereCure = derniereFaite ? derniereFaite.label + ' le ' + R.fmtDate(derniereFaite.dateReelle || derniereFaite.datePrevue) : 'aucune';
    ancien.dateFin = o.dateDebut; ancien.motifFin = o.motif; ancien.statut = 'terminé'; ancien.parFin = o.par;
    planifiees.forEach(c => { c.statutAvantChg = c.statut; c.motifAvantChg = c.motif || ''; c.statut = 'annulee'; c.motif = 'Changement de protocole : ' + o.motif; }); /* restaurés si le nouveau cycle est supprimé */
    const tmp = R.appliquerVariante(proto, o.variante);
    if (o.debut === 'entretien' && tmp.entretien) { tmp.induction = []; tmp.entretien = Object.assign({}, tmp.entretien, { debutJour: 0 }); }
    if (o.snapshot) { tmp.induction = o.snapshot.induction || []; tmp.entretien = o.snapshot.entretien || tmp.entretien; } /* schéma personnalisé dans l'assistant de changement */
    const nouvelles = (typeof o.cures === 'function' ? o.cures() : o.cures || R.genererCures(tmp, o.dateDebut, o.poids || p.poids || 70, o.horizonJours || 365)).map(c => Object.assign(c, { cycle: cyc + 1, protocoleId: proto.id }));
    p.cures.push(...nouvelles);
    p.cures.sort((a, b) => a.datePrevue.localeCompare(b.datePrevue)); p.cures.forEach((c, i) => c.n = i + 1);
    /* surveillance : les contrôles prévus restent, on ajoute ceux propres au nouveau protocole s'ils n'existent pas déjà */
    const planAvant = p.planSurveillance ? JSON.parse(JSON.stringify(p.planSurveillance)) : null;
    const cfgN = p.planSurveillance ? JSON.parse(JSON.stringify(p.planSurveillance)) : R.cfgDefaut(proto); const antiTNF = /TNF/.test(proto.classe || '');
    ['tdm', 'actnf'].forEach(id => { cfgN.items[id] = Object.assign(cfgN.items[id] || {}, { on: antiTNF }); if (id === 'tdm' && antiTNF) cfgN.items.tdm.periode = cfgN.items.tdm.periode || 91; });
    if (!antiTNF) p.surveillance.forEach(s => { if ((s.id === 'tdm' || s.id === 'actnf') && s.statut === 'prevue' && s.echeance >= o.dateDebut) { s.statut = 'annulee'; s.annuleAuto = true; s.annuleCycle = cyc + 1; s.note = (s.note ? s.note + ' · ' : '') + 'Sans objet après changement de protocole'; } });
    p.planSurveillance = cfgN;
    const retirees = p.surveillance.filter(s => s.gen && s.statut === 'prevue' && s.mode === 'echeance' && s.echeance >= o.dateDebut && !(s.reports || []).length); p.surveillance = p.surveillance.filter(s => !retirees.includes(s)); /* l'ancien plan s'arrête au nouveau J0 (conservé pour une éventuelle suppression du cycle) */
    const ajouts = R.genererSurveillanceCfg(cfgN, o.dateDebut, o.horizonJours || 365, cyc + 1)
      .filter(s => s.mode === 'echeance' && !p.surveillance.some(x => x.id === s.id && (x.nom || '') === (s.nom || '') && x.statut === 'prevue' && x.echeance && Math.abs(R.diffDays(x.echeance, s.echeance)) < 21));
    p.surveillance = p.surveillance.filter(s => s.mode !== 'cure'); p.surveillance.push(...R.genererSurveillanceCfg(cfgN, o.dateDebut, 1, cyc + 1).filter(s => s.mode === 'cure'), ...ajouts);
    p.protocoleId = proto.id; p.cycleCourant = cyc + 1; p.poids = o.poids || p.poids; p.specialite = o.specialite || '';
    p.statut = nouvelles.some(c => c.phase === 'Induction' && (c.statut === 'prevue' || c.statut === 'reportee')) ? 'induction' : 'entretien'; p.motifSuspension = ''; if (R.fermerSuspensions) R.fermerSuspensions(p, o.dateDebut && o.dateDebut < R.today() ? o.dateDebut : R.today(), 'relais'); /* une suspension en cours prend fin avec le relais (rapport d'activité) */
    p.historiqueProtocoles.push({ cycle: cyc + 1, protocoleId: proto.id, specialite: o.specialite || '', dateDebut: o.dateDebut, poids: o.poids || p.poids, statut: 'en cours', motif: o.motif, par: o.par, debut: o.debut || 'induction', planAvant: planAvant || undefined, survRetirees: retirees.length ? retirees : undefined, posologie: o.posologie || (o.variante ? o.variante.nom : 'Posologie standard'), intervalle: tmp.entretien ? Math.max(7, +tmp.entretien.intervalleJours || 56) : undefined, snapshot: o.snapshot || undefined, modifications: [], planifieJusqua: nouvelles.length ? nouvelles[nouvelles.length - 1].label : '—' });
    p.notes = p.notes || []; p.notes.unshift({ date: o.dateDebut <= R.today() ? o.dateDebut : R.today(), par: o.par, txt: `Changement de protocole (cycle ${cyc + 1}) : ${proto.dci} à partir du ${R.fmtDate(o.dateDebut)} — ${o.motif}`, auto: true /* note écrite par l'application (R.noteAuto) */ });
    return nouvelles;
  };

  /* ---------- Jeu de démonstration ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  R.seed = function () {
    const today = R.today(), lundi = R.semaineRef(), rand = rng(20260913);
    const pick = arr => arr[Math.floor(rand() * arr.length)];

    const users = [
      { id: 'u-chef', nom: 'BENJELLOUN', prenom: 'Nawal', titre: 'Pr', fonction: 'Chef de service — Gastro-entérologie', role: 'complet', medecin: true, code: 'CHEF01', actif: true, derniere: R.addDays(today, -1) },
      { id: 'u-med1', nom: 'ALAMI', prenom: 'Youssef', titre: 'Dr', fonction: 'Gastro-entérologue', role: 'complet', medecin: true, code: 'MED001', actif: true, derniere: today },
      { id: 'u-med2', nom: 'ECH-CHERKI', prenom: 'Salma', titre: 'Dr', fonction: 'Gastro-entérologue', role: 'complet', medecin: true, code: 'MED002', actif: true, derniere: R.addDays(today, -2) },
      { id: 'u-pha1', nom: 'BENNANI', prenom: 'Hind', titre: 'Dr', fonction: 'Pharmacien hospitalier — PUI', role: 'complet', medecin: false, code: 'PUI001', actif: true, derniere: today },
      { id: 'u-int',  nom: 'INTERNE', prenom: 'Pharmacie', titre: '', fonction: 'Interne en pharmacie', role: 'complet', medecin: false, code: 'PUI002', actif: true, derniere: today },
      { id: 'u-ide1', nom: 'OUAZZANI', prenom: 'Fatima-Zahra', titre: '', fonction: 'IDE — Hôpital de jour', role: 'hdj', medecin: false, code: 'HDJ001', actif: true, derniere: today },
      { id: 'u-ide2', nom: 'EL FASSI', prenom: 'Rachid', titre: '', fonction: 'IDE — Hôpital de jour', role: 'hdj', medecin: false, code: 'HDJ002', actif: true, derniere: R.addDays(today, -1) },
      { id: 'u-sec',  nom: 'MRABET', prenom: 'Khadija', titre: '', fonction: 'Réception — Hôpital de jour', role: 'hdj', medecin: false, code: 'HDJ003', actif: true, derniere: today }
    ];
    const ides = users.filter(u => /IDE/.test(u.fonction));

    const stock = [
      { articleId: 'IFX100', seuil: 20, cmm: 46, delaiLivraison: 10, lots: [{ lot: 'RMS25K031', peremption: '2027-03-31', qte: 22 }, { lot: 'RMS25F118', peremption: R.addDays(today, 64), qte: 12 }] },
      { articleId: 'VDZ300', seuil: 8, cmm: 11, delaiLivraison: 10, lots: [{ lot: 'ENT25A402', peremption: '2027-06-30', qte: 9 }] },
      { articleId: 'UST130', seuil: 6, cmm: 5, delaiLivraison: 15, lots: [{ lot: 'STL25C077', peremption: '2027-01-31', qte: 4 }] },
      { articleId: 'UST90',  seuil: 6, cmm: 7, delaiLivraison: 15, lots: [{ lot: 'STL25D210', peremption: '2027-05-31', qte: 12 }] },
      { articleId: 'RZB600', seuil: 3, cmm: 3, delaiLivraison: 15, lots: [{ lot: 'SKZ25B019', peremption: '2027-02-28', qte: 2 }] },
      { articleId: 'RZB360', seuil: 3, cmm: 2, delaiLivraison: 15, lots: [{ lot: 'SKZ25B044', peremption: '2027-04-30', qte: 5 }] },
      { articleId: 'MIR300', seuil: 3, cmm: 2, delaiLivraison: 21, lots: [] },
      { articleId: 'MIR100', seuil: 4, cmm: 2, delaiLivraison: 21, lots: [{ lot: 'OMV25A008', peremption: '2027-01-31', qte: 4 }] },
      { articleId: 'GUS200', seuil: 2, cmm: 1, delaiLivraison: 21, lots: [{ lot: 'TRM25A301', peremption: '2027-08-31', qte: 3 }] },
      { articleId: 'ADA40',  seuil: 16, cmm: 24, delaiLivraison: 7, lots: [{ lot: 'AMG25H660', peremption: '2027-09-30', qte: 30 }] },
      { articleId: 'GOL50',  seuil: 2, cmm: 1, delaiLivraison: 10, lots: [{ lot: 'SIM25A101', peremption: '2027-05-31', qte: 3 }] },
      { articleId: 'IFX120', seuil: 4, cmm: 4, delaiLivraison: 10, lots: [{ lot: 'RSC25E014', peremption: '2027-02-28', qte: 6 }] },
      { articleId: 'NACL250', seuil: 60, cmm: 80, delaiLivraison: 5, lots: [{ lot: 'NCL2609', peremption: '2028-06-30', qte: 118 }] },
      { articleId: 'SETF12', seuil: 40, cmm: 50, delaiLivraison: 7, lots: [{ lot: 'SF26-114', peremption: '2029-01-31', qte: 76 }] },
      { articleId: 'HCORT100', seuil: 6, cmm: 3, delaiLivraison: 5, lots: [{ lot: 'HC2604', peremption: '2027-11-30', qte: 10 }] },
      { articleId: 'DEXCHLO5', seuil: 10, cmm: 4, delaiLivraison: 5, lots: [{ lot: 'DX2603', peremption: '2027-10-31', qte: 14 }] }
    ];
    const lotsHistoriques = { IFX100: ['RMS24H902', 'RMS25A117', 'RMS25C554', 'RMS25F118', 'RMS25K031'], VDZ300: ['ENT24K301', 'ENT25A402'], UST130: ['STL24J410', 'STL25C077'], UST90: ['STL25D210'], RZB600: ['SKZ25B019'], RZB360: ['SKZ25B044'], MIR300: ['OMV24L212'], MIR100: ['OMV25A008'], ADA40: ['AMG25C118', 'AMG25H660'], GOL50: ['SIM25A101'], IFX120: ['RSC25E014'] };

    /* ancre : la cure d'indice `idx` tombe à `jourSemaine` jours du lundi de la semaine courante */
    const specs = [
      { ipp: '2024-01187', nom: 'BENALI', prenom: 'Karim', ddn: '1988-03-12', sexe: 'M', poids: 74, taille: 176, patho: 'MC', paris: 'A2 L3 B1', diag: '2019-06', medecin: 'u-med1', proto: 'ifx-iv', ancre: { idx: 7, js: 1 }, heure: '08:30', fauteuil: 1, tt: 'Azathioprine 150 mg/j', allergies: '—' },
      { ipp: '2025-00412', nom: 'EL IDRISSI', prenom: 'Salma', ddn: '1995-11-02', sexe: 'F', poids: 58, taille: 164, patho: 'RCH', paris: 'E3 S0', diag: '2023-02', medecin: 'u-med2', proto: 'vdz-iv', ancre: { idx: 5, js: 2 }, heure: '09:00', fauteuil: 2, tt: 'Mésalazine 4 g/j', allergies: '—' },
      { ipp: '2026-02231', nom: 'TAZI', prenom: 'Omar', ddn: '1979-07-25', sexe: 'M', poids: 92, taille: 181, patho: 'MC', paris: 'A2 L1 B2', diag: '2016-10', medecin: 'u-chef', proto: 'ust', ancre: { idx: 0, js: 0 }, heure: '08:30', fauteuil: 3, tt: '—', allergies: 'Pénicilline (urticaire)', prev: 'Infliximab 2016–2024 (perte de réponse, ADA+)' },
      { ipp: '2026-01905', nom: 'MOUSSAOUI', prenom: 'Nadia', ddn: '2001-01-18', sexe: 'F', poids: 51, taille: 160, patho: 'MC', paris: 'A2 L2 B1p', diag: '2024-09', medecin: 'u-med1', proto: 'rzb-mc', ancre: { idx: 1, js: 3 }, heure: '10:00', fauteuil: 1, tt: '—', allergies: '—' },
      { ipp: '2026-02410', nom: 'BOUAZZA', prenom: 'Yassine', ddn: '1990-05-30', sexe: 'M', poids: 80, taille: 178, patho: 'MC', paris: 'A2 L3 B1', diag: '2026-05', medecin: 'u-med2', proto: 'ifx-iv', ancre: { idx: 1, js: 4 }, heure: '08:30', fauteuil: 2, tt: 'Azathioprine 150 mg/j', allergies: '—' },
      { ipp: '2019-07744', nom: 'CHRAIBI', prenom: 'Leila', ddn: '1972-09-08', sexe: 'F', poids: 66, taille: 162, patho: 'RCH', paris: 'E2 S0', diag: '2015-03', medecin: 'u-chef', proto: 'ifx-iv', ancre: { idx: 9, js: 1 }, heure: '10:30', fauteuil: 3, tt: 'Mésalazine 3 g/j', allergies: '—', reaction: 2, premed: true },
      { ipp: '2025-03310', nom: 'AMRANI', prenom: 'Hamza', ddn: '1985-12-14', sexe: 'M', poids: 70, taille: 174, patho: 'RCH', paris: 'E4 S1', diag: '2021-08', medecin: 'u-med1', proto: 'vdz-iv', ancre: { idx: 4, js: 0 }, heure: '11:00', fauteuil: 1, tt: '—', allergies: '—', retard: 'calpro' },
      { ipp: '2025-01098', nom: 'SEBTI', prenom: 'Imane', ddn: '1998-04-03', sexe: 'F', poids: 55, taille: 161, patho: 'MC', paris: 'A2 L3 B3p', diag: '2022-11', medecin: 'u-med2', proto: 'ifx-iv', ancre: { idx: 4, js: 2 }, heure: '13:30', fauteuil: 1, tt: 'Méthotrexate 15 mg/sem SC', allergies: '—', optimisation: 10 },
      { ipp: '2026-01560', nom: 'LAHLOU', prenom: 'Mehdi', ddn: '1968-02-21', sexe: 'M', poids: 88, taille: 175, patho: 'RCH', paris: 'E4 S0', diag: '2018-06', medecin: 'u-chef', proto: 'mir-rch', ancre: { idx: 2, js: 8 }, heure: '09:30', fauteuil: 2, tt: '—', allergies: '—', prev: 'Infliximab 2019–2021 (réaction à la perfusion)', bascule: { de: 'vdz-iv', joursAvant: 238, motif: 'Perte de réponse secondaire : calprotectine 820 µg/g, Mayo endoscopique 3 malgré intervalle 4 semaines' } },
      { ipp: '2025-02207', nom: 'RAMI', prenom: 'Sofia', ddn: '1993-08-11', sexe: 'F', poids: 62, taille: 168, patho: 'MC', paris: 'A2 L1 B1', diag: '2020-01', medecin: 'u-med1', proto: 'ust', ancre: { idx: 3, js: 4 }, heure: '14:00', fauteuil: 4, tt: '—', allergies: '—' },
      { ipp: '2025-00871', nom: 'KETTANI', prenom: 'Adam', ddn: '1983-10-05', sexe: 'M', poids: 77, taille: 179, patho: 'MC', paris: 'A3 L1 B1', diag: '2024-12', medecin: 'u-med2', proto: 'ada', ancre: { idx: 12, js: 3 }, heure: '', fauteuil: 0, tt: '—', allergies: '—' },
      { ipp: '2020-04419', nom: 'FASSI', prenom: 'Rania', ddn: '1976-06-17', sexe: 'F', poids: 69, taille: 165, patho: 'RCH', paris: 'E2 S0', diag: '2017-09', medecin: 'u-med1', proto: 'ifx-iv', ancre: { idx: 6, js: 3 }, heure: '10:00', fauteuil: 2, tt: 'Mésalazine 4 g/j', allergies: '—', suspendu: 'Infection ORL en cours (antibiothérapie) — cure reportée après guérison' },
      { ipp: '2026-02088', nom: 'ZIANI', prenom: 'Nabil', ddn: '1989-03-27', sexe: 'M', poids: 84, taille: 180, patho: 'RCH', paris: 'E3 S1', diag: '2025-04', medecin: 'u-med2', proto: 'ust', ancre: { idx: 1, js: 14 }, heure: '', fauteuil: 0, tt: 'Mésalazine 4 g/j', allergies: '—' },
      { ipp: '2026-02515', nom: 'BERRADA', prenom: 'Yousra', ddn: '2003-12-09', sexe: 'F', poids: 49, taille: 158, patho: 'MC', paris: 'A2 L3 L4a B1', diag: '2026-06', medecin: 'u-chef', proto: 'vdz-iv', ancre: { idx: 2, js: 3 }, heure: '09:00', fauteuil: 2, tt: '—', allergies: '—' }
    ];

    const patients = specs.map((s, i) => {
      const proto = R.PROTOCOLES_DEFAUT.find(p => p.id === s.proto);
      const probe = R.genererCures(proto, '2000-01-01', s.poids, 800);
      const jourAncre = probe[s.ancre.idx].jour;
      const debut = R.addDays(lundi, s.ancre.js - jourAncre);
      let cures = R.genererCures(proto, debut, s.poids, jourAncre + 400);
      let historique = [{ cycle: 1, protocoleId: proto.id, dateDebut: debut, poids: s.poids, statut: 'en cours', modifications: [], planifieJusqua: cures[cures.length - 1].label }];
      let dateDebutDossier = debut, cycleCourant = 1;
      if (s.bascule) {
        const ancienProto = R.PROTOCOLES_DEFAUT.find(x => x.id === s.bascule.de); const debutAncien = R.addDays(debut, -s.bascule.joursAvant);
        cures = R.genererCures(ancienProto, debutAncien, s.poids, s.bascule.joursAvant + 300);
        cures.forEach(c => { if (c.datePrevue < debut) c.statut = 'realisee'; });
        const tmpP = { cures, surveillance: [], sexe: s.sexe, poids: s.poids, protocoleId: ancienProto.id, dateDebut: debutAncien, notes: [] };
        R.changerProtocole(tmpP, { protocoleId: proto.id, dateDebut: debut, poids: s.poids, motif: s.bascule.motif, par: s.medecin, debut: 'induction', horizonJours: jourAncre + 400 });
        cures = tmpP.cures; historique = tmpP.historiqueProtocoles; dateDebutDossier = debutAncien; cycleCourant = 2;
        cures.filter(c => c.cycle === 2).forEach(c => { c.heure = s.heure; c.fauteuil = s.fauteuil; });
      }
      if (s.optimisation) { cures.forEach(c => { if (c.phase === 'Entretien' && c.n >= 4) { c.dose = Math.round(s.optimisation * s.poids); c.flacons = Math.ceil(c.dose / 100); c.doseTexte = `${s.optimisation} mg/kg → ${c.dose} mg (optimisation)`; } });
        /* tracée dans l'historique comme une modification de posologie (carnet, dossier) */
        const c0 = cures.find(c => c.phase === 'Entretien' && c.n >= 4), hc = historique[historique.length - 1], inter = proto.entretien.intervalleJours;
        if (c0) Object.assign(hc, { intervalle: inter, doseCourante: { type: 'mgkg', val: s.optimisation }, modifications: [{ date: c0.datePrevue, txt: `Posologie modifiée à partir de la séance n°${c0.n} : ${s.optimisation} mg/kg tous les ${inter} j — optimisation` }] }); }
      cures.forEach((c, k) => {
        if (c.voie === 'IV') { c.heure = s.heure || '09:00'; c.fauteuil = s.fauteuil || 1; }
        if (c.datePrevue < today && (c.statut === 'prevue' || (c.statut === 'realisee' && !c.dateReelle))) {
          c.statut = 'realisee'; c.dateReelle = c.datePrevue; c.poids = Math.round((s.poids + (rand() - 0.5) * 3) * 10) / 10;
          c.lot = pick(lotsHistoriques[c.articleId] || ['—']); c.ide = c.voie === 'IV' ? pick(ides).id : null;
          c.duree = c.voie === 'IV' ? (proto.id === 'vdz-iv' ? '30 min' : (k >= 3 && proto.id === 'ifx-iv' ? '1 h' : '2 h')) : '—';
          c.tolerance = 'Bonne'; c.premedication = s.premed && k > s.reaction ? 'Paracétamol + dexchlorphéniramine' : 'Aucune';
          c.validationPharma = { par: 'u-pha1', date: R.addDays(c.datePrevue, -1) };
          c.clinique = { taille: s.taille, puberte: 'Non applicable (adulte)', digestif: ['1–2 selles/j, formées, sans sang', '3 selles/j, pas de sang', 'transit normal'][k % 3], douleur: (i + k) % 4 === 1, douleurLoc: (i + k) % 4 === 1 ? [(i % 2) ? 'abdominale' : 'articulaire'] : [], douleurNote: (i + k) % 4 === 1 ? ((i % 2) ? 'fosse iliaque droite, modérée' : 'genoux, matinale') : '', fievre: false, temperature: null, fievreNote: '', perineal: (i === 7 && k % 2 === 0) ? ['fistule'] : [], cutaneNote: (i === 7 && k % 2 === 0) ? 'fistule périnéale connue, non productive' : '', remarques: '' };
          c.constantes = c.voie === 'IV' ? { ta: `${118 + Math.floor(rand() * 16)}/${70 + Math.floor(rand() * 12)}`, fc: 64 + Math.floor(rand() * 20), temp: (36.4 + rand() * 0.6).toFixed(1) } : null;
          if (c.cycle === 1 && s.bascule && c === cures.filter(x => x.cycle === 1 && x.statut === 'realisee').slice(-1)[0]) c.tolerance = 'Bonne — mais perte de réponse clinique (Mayo partiel 6)';
          if (s.reaction === k) c.tolerance = 'Réaction à la perfusion (prurit, flush, à 40 min) — arrêt 15 min, dexchlorphéniramine 5 mg IV, reprise à débit réduit. Prémédication systématique ensuite.';
        }
        if (s.suspendu && c.datePrevue >= today && c.statut === 'prevue' && !cures.some(x => x.statut === 'reportee')) { c.statut = 'reportee'; c.motif = s.suspendu; c.reports = [{ date: R.addDays(today, -2), categorie: 'clinique', motif: s.suspendu, de: c.datePrevue, vers: null, par: 'u-med1' }]; }
        if (c.statut === 'realisee' && c.voie === 'IV' && k > 0 && (i + k) % 5 === 0 && R.diffDays(c.dateReelle, today) < 120) c.reports = [{ date: R.addDays(c.datePrevue, -3), categorie: ['stock', 'patient', 'capacite', 'clinique'][(Math.floor((i + k) / 5) + 3) % 4], motif: ['rupture de stock du flacon', 'patient indisponible (déplacement)', 'fauteuils complets ce jour', 'infection ORL en cours'][(Math.floor((i + k) / 5) + 3) % 4], de: R.addDays(c.datePrevue, -2), vers: c.datePrevue, par: 'u-ide1' }];
        if (c.statut === 'realisee' && c.voie === 'IV' && (i * 7 + k) % 7 === 3 && R.diffDays(c.dateReelle, today) < 90 && R.diffDays(c.dateReelle, today) > 5) { c.statut = 'manquee'; c.motif = 'Patient non venu, injoignable'; c.dateManquee = c.datePrevue; c.absences = [{ date: c.datePrevue, motif: c.motif, par: 'u-ide1' }]; delete c.dateReelle; delete c.lot; delete c.ide; delete c.reports; delete c.tolerance; delete c.constantes; delete c.clinique; }
        if (c.statut === 'prevue' && c.datePrevue <= R.addDays(lundi, 6) && c.voie === 'IV' && i % 3 !== 2) c.validationPharma = { par: 'u-pha1', date: R.addDays(today, -1) };
      });
      const cfgDemo = R.cfgDefaut(proto); if (i % 3 === 0) cfgDemo.items.vit = { on: true, entries: [{ nom: 'Vitamine D', periode: 182 }] };
      const surveillance = R.genererSurveillanceCfg(cfgDemo, dateDebutDossier, jourAncre + 400 + (s.bascule ? s.bascule.joursAvant : 0), 1).map(x => {
        if (x.echeance && x.echeance < today) {
          const enRetard = s.retard === x.id && R.diffDays(x.echeance, today) < 60;
          if (!enRetard) { x.statut = 'faite'; x.dateFaite = R.addDays(x.echeance, Math.floor(rand() * 5)); x.par = s.medecin; if (x.id === 'biostd') { x.valeurs = {}; (x.sous || []).forEach(sid => x.valeurs[sid] = ({ nfs: 'Hb ' + (11.5 + rand() * 3).toFixed(1) + ' g/dL', crp: (1 + Math.floor(rand() * 12)) + '', transa: (18 + Math.floor(rand() * 20)) + ' / ' + (15 + Math.floor(rand() * 25)), b12: (250 + Math.floor(rand() * 300)) + '', alb: (36 + Math.floor(rand() * 8)) + '', ferr: (20 + Math.floor(rand() * 120)) + '' })[sid]); x.resultat = R.itemBilan('biostd').sous.filter(o => x.valeurs[o.id]).map(o => `${o.label} ${x.valeurs[o.id]}${o.unite ? ' ' + o.unite : ''}`).join(' · '); } else x.resultat = resultatDemo(x.id, rand, s.patho); }
        }
        return x;
      });
      const bilan = R.BILAN_PRE.map(b => {
        let statut = 'fait_normal';
        if (b.id === 'hcg' && s.sexe === 'M') statut = 'na'; if (b.id === 'fcu' && s.sexe === 'M') statut = 'na';
        if (['lip', 'ecg', 'oph'].includes(b.id)) statut = 'na'; if (b.id === 'ebv' && !/Azathioprine/.test(s.tt)) statut = 'na';
        if (b.id === 'clostr') statut = 'na'; if (b.id === 'endo0') statut = 'fait_anormal'; if (b.id === 'vzv' && rand() > 0.5) statut = 'na';
        if (i === 12 && b.id === 'rxt') statut = 'attente';
        return { id: b.id, statut, date: statut.startsWith('fait') ? R.addDays(debut, -Math.floor(10 + rand() * 20)) : '', commentaire: (b.id === 'pni' && statut === 'fait_normal') ? 'Calendrier PNI à jour ; grippe + pneumocoque faits ; VHB immunisé' : (b.id === 'endo0' ? (s.patho === 'MC' ? 'SES-CD 14' : 'Mayo endoscopique 2') : '') };
      });
      const derniere = cures.filter(c => c.statut === 'realisee').slice(-1)[0];
      return {
        id: 'p' + (i + 1), ipp: s.ipp, nom: s.nom, prenom: s.prenom, ddn: s.ddn, sexe: s.sexe, poids: s.poids, poidsInitial: s.poids, taille: s.taille, tel: `06 ${String(10 + Math.floor(rand() * 89))} ${String(10 + Math.floor(rand() * 89))} ${String(10 + Math.floor(rand() * 89))} ${String(10 + Math.floor(rand() * 89))}`,
        pathologie: s.patho, paris: R.parisDepuisTexte(s.paris, s.patho, s.ddn, s.diag + '-01'), dateDiag: s.diag + '-01', medecinId: s.medecin, protocoleId: s.proto, dateDebut: dateDebutDossier, cycleCourant, historiqueProtocoles: historique, carnetMixte: i % 2 === 0, planSurveillance: cfgDemo,
        traitementsAssocies: s.tt, allergies: s.allergies, antecedentsBio: s.prev || 'Aucune biothérapie antérieure',
        statut: s.suspendu ? 'suspendu' : (cures.some(c => c.phase === 'Induction' && c.statut === 'prevue') ? 'induction' : 'entretien'),
        motifSuspension: s.suspendu || '', cures, surveillance, bilan, notes: s.bascule ? [{ date: debut, par: s.medecin, txt: `Changement de protocole (cycle 2) : ${proto.dci} à partir du ${R.fmtDate(debut)} — ${s.bascule.motif}`, auto: true }] : [], creeLe: R.addDays(dateDebutDossier, -21), creePar: s.medecin, derniereCure: derniere ? derniere.dateReelle : null
      };
    });

    /* Mouvements de stock : sorties liées aux cures réalisées sur 60 jours + entrées */
    const mouvements = [];
    patients.forEach(p => p.cures.filter(c => c.statut === 'realisee' && c.flacons > 0 && R.diffDays(c.dateReelle, today) <= 60).forEach(c => {
      mouvements.push({ date: c.dateReelle, type: 'sortie', articleId: c.articleId, qte: c.flacons, lot: c.lot, motif: `Cure n°${c.n} — ${p.nom} ${p.prenom}`, par: c.ide || 'u-pha1' });
    }));
    mouvements.push({ date: R.addDays(today, -32), type: 'entree', articleId: 'IFX100', qte: 30, lot: 'RMS25K031', motif: 'Réception commande PUI n°2026-0781', par: 'u-pha1' });
    mouvements.push({ date: R.addDays(today, -18), type: 'entree', articleId: 'VDZ300', qte: 12, lot: 'ENT25A402', motif: 'Réception commande PUI n°2026-0802', par: 'u-pha1' });
    mouvements.push({ date: R.addDays(today, -9), type: 'entree', articleId: 'UST90', qte: 8, lot: 'STL25D210', motif: 'Réception commande PUI n°2026-0819', par: 'u-int' });
    mouvements.push({ date: R.addDays(today, -4), type: 'entree', articleId: 'ADA40', qte: 20, lot: 'AMG25H660', motif: 'Réception commande PUI n°2026-0833', par: 'u-pha1' });
    mouvements.push({ date: R.addDays(today, -2), type: 'ajustement', articleId: 'RZB600', qte: -1, lot: 'SKZ25B019', motif: 'Flacon cassé à la préparation — déclaré', par: 'u-int' });
    mouvements.sort((a, b) => b.date.localeCompare(a.date));

    const rdv = [
      { date: R.addDays(lundi, 1), heure: '14:30', patientId: 'p7', type: 'Consultation', objet: 'Consultation de suivi — calprotectine en retard', avec: 'u-med1' },
      { date: R.addDays(lundi, 2), heure: '15:00', patientId: 'p3', type: 'Éducation', objet: 'Éducation thérapeutique — nouvelle biothérapie', avec: 'u-ide1' },
      { date: R.addDays(lundi, 4), heure: '11:30', patientId: 'p12', type: 'Consultation', objet: 'Réévaluation avant reprise (infection ORL)', avec: 'u-med1' },
      { date: R.addDays(lundi, 8), heure: '08:00', patientId: 'p1', type: 'Endoscopie', objet: 'Coloscopie et fibroscopie haute de contrôle (M12)', avec: 'u-chef' }
    ];
    if (R.alignerTdm) patients.forEach(p => R.alignerTdm(p)); /* dosages résiduels le jour de la perfusion */

    return {
      version: 3, user: null, route: { page: 'dashboard', params: {} },
      settings: { hdj: { jours: [1, 2, 3, 4, 5], ouverture: '08:00', fermeture: '16:00', fauteuils: 6, maxParJour: 12, pas: 30 }, etablissement: 'Centre Hospitalier Universitaire', service: 'Service de Gastro-entérologie et Hépatologie', unite: 'Hôpital de jour — Biothérapies', telHDJ: '05 XX XX XX XX (poste 4412)', telUrgences: '05 XX XX XX XX (urgences 24 h/24)', chef: 'Pr Nawal BENJELLOUN', fauteuils: 6, joursPeremptionAlerte: 90, stockSecuriteJours: 15, horizonPrevisionJours: 28, impressionCouleur: true },
      users, protocoles: JSON.parse(JSON.stringify(R.PROTOCOLES_DEFAUT)), patients, rdv, journal: []
    };
  };

  /* Base vide : référentiels, comptes et articles conservés ; aucun patient, aucun lot */
  R.seedVide = function () {
    const s = R.seed();
    s.patients = []; s.rdv = []; s.journal = [];
    s.dirty = true; s.vide = true;
    return s;
  };

  function resultatDemo(id, rand, patho) {
    switch (id) {
      case 'colo': return rand() > 0.4 ? (patho === 'RCH' ? 'Cicatrisation muqueuse (Mayo endoscopique 0)' : 'Cicatrisation muqueuse (SES-CD 2)') : 'Amélioration endoscopique partielle, biopsies en cours';
      case 'recto': return 'Muqueuse rectale cicatrisée';
      case 'vit': return `${18 + Math.floor(rand() * 25)} ng/mL`;
      case 'actnf': return 'Anticorps anti-TNF négatifs';
      case 'calpro': return `${60 + Math.floor(rand() * 120)} µg/g`;
      case 'tdm': return `Résiduel ${(3 + rand() * 5).toFixed(1)} µg/mL — ADA négatifs`;
      case 'irm': return 'Pas d’activité transmurale';
      case 'echo': return 'Épaisseur pariétale 2,5 mm — normale';
      case 'clin': return `HBI ${1 + Math.floor(rand() * 4)} — rémission clinique`;
      default: return 'Normal';
    }
  }
})(window.RYZE);
