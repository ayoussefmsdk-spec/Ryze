/* =====================================================================
   Ryze — core.js : état, accès, capacité HDJ, calendrier, coquille,
   tableau de bord
   ===================================================================== */
'use strict';
(function (R) {
  const KEY = 'ryze-hdj-v1', VERSION = 12;
  /* code de secours : accès complet sur n'importe quelle base quand tous les codes sont perdus ; connu du médecin responsable, affiché nulle part.
     Seule l'empreinte SHA-256 salée est dans le code (le code lui-même n'y figure pas) ; l'utilisateur virtuel n'est JAMAIS écrit dans la base ;
     chaque connexion par ce code est inscrite au journal (entrée gardée). */
  const SECOURS_ID = '__secours__', SALT_SECOURS = 'HDJ-code-de-secours-v1:', SECOURS_HASH = '9a03ee6e81a133afd826f2fd79995fd62e0a433756beabb21c42db4a79c4e7fc';
  const SECOURS_USER = Object.freeze({ id: SECOURS_ID, nom: 'Accès de secours', prenom: '', titre: '', fonction: 'Code de secours', role: 'complet', actif: true, secours: true });
  const S = {};
  R.S = S; R.ui = { filtres: {}, cal: {}, plies: {} };
  let uiInit = {}; try { uiInit = JSON.parse(localStorage.getItem('ryze-hdj-ui') || '{}') || {}; } catch (e) {} R.ui.plies = uiInit.plies || {};
  R.pages = {}; R.actions = R.actions || {};

  /* ---------- Identité de l'établissement (en-têtes, connexion, Paramètres) ----------
     réglages etablissement, hopital, service, unite, libelleHdj (libellé de l'hôpital de jour ; settings.hdj est la capacité), logo (data URL) :
     complétés depuis window.RYZE_ETABLISSEMENT (etablissement.js, facultatif) quand ils sont vides ou encore égaux aux valeurs de démonstration ; une valeur saisie n'est jamais remplacée, un logo retiré (logoRetire) n'est pas remis (idempotent) */
  const ETAB_DEMO = { etablissement: 'Centre Hospitalier Universitaire', service: 'Service de Gastro-entérologie et Hépatologie', unite: 'Hôpital de jour — Biothérapies' }, HDJ_DEFAUT = 'Hôpital de jour — Biothérapies', CHEF_DEMO = 'Pr Nawal BENJELLOUN';
  const logoValide = v => typeof v === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(v);
  function completerEtab(s) {
    if (!s) return s; const st = s.settings = s.settings && typeof s.settings === 'object' ? s.settings : {}; const E = (typeof window !== 'undefined' && window.RYZE_ETABLISSEMENT && typeof window.RYZE_ETABLISSEMENT === 'object') ? window.RYZE_ETABLISSEMENT : {};
    const vide = v => v == null || String(v).trim() === '', txt = v => typeof v === 'string' ? v.trim() : '';
    if (st.unite === ETAB_DEMO.unite) st.unite = txt(E.unite); /* l'ancienne « unité » de démonstration était le libellé de l'hôpital de jour */
    if (vide(st.libelleHdj)) st.libelleHdj = txt(E.hdj) || HDJ_DEFAUT;
    /* champ vide complété une seule fois (etabComplete) : un champ vidé ensuite dans Paramètres reste vide ; jamais renseigné (undefined) ou valeur de démonstration : complété */
    ['etablissement', 'hopital', 'service', 'unite'].forEach(k => { if (txt(E[k]) && (st[k] == null || st[k] === ETAB_DEMO[k] || (vide(st[k]) && !st.etabComplete))) st[k] = txt(E[k]); if (st[k] == null) st[k] = ''; });
    if (['etablissement', 'hopital', 'service', 'unite'].some(k => txt(E[k]))) st.etabComplete = true;
    if (!logoValide(st.logo)) st.logo = ''; if (!st.logo && !st.logoRetire && logoValide(E.logo)) st.logo = E.logo; /* ancien logo par défaut (CHU Ibn Rochd, avant le logo du GST Casablanca-Settat) encore en place : remplacé par celui d'etablissement.js ; un logo importé dans Paramètres n'est jamais touché */ if (st.logo && logoValide(E.logo) && st.logo !== E.logo && st.logo.length === 24134 && st.logo.slice(22, 86) === 'iVBORw0KGgoAAAANSUhEUgAAAlgAAADwCAMAAADraOpEAAAAk1BMVEX////6/f31' && st.logo.slice(-64) === 'sxoAib8B8upkXdc+570qFp4MrKrz63oF/5vrf1RiL5Cp3pX5AAAAAElFTkSuQmCC') st.logo = E.logo;
    if (txt(E.etablissement) && st.chef === CHEF_DEMO) st.chef = ''; /* chef de service fictif de la démonstration : jamais imprimé sous l'identité réelle de l'établissement (à saisir dans Paramètres) */
    return s;
  }
  R.logoValide = logoValide;
  /* identité courante : { etablissement, hopital, service, unite, hdj (libellé de l'hôpital de jour), logo, chef, telHDJ, telUrgences } — chaînes, jamais undefined */
  R.etab = () => { const st = (S && S.settings) || {}, t = v => typeof v === 'string' ? v.trim() : ''; return { etablissement: t(st.etablissement), hopital: t(st.hopital), service: t(st.service), unite: t(st.unite), hdj: t(st.libelleHdj) || HDJ_DEFAUT, logo: logoValide(st.logo) ? st.logo : '', chef: t(st.chef), telHDJ: t(st.telHDJ), telUrgences: t(st.telUrgences) }; };
  /* <img> du logo (classe CSS au choix, défaut doc-logo) ou '' sans logo */
  R.logoHTML = classe => { const e = R.etab(); return e.logo ? `<img class="${R.esc(classe || 'doc-logo')}" src="${e.logo}" alt="${R.esc('Logo — ' + (e.etablissement || 'établissement'))}">` : ''; };
  /* ---------- Nom et icône de la fenêtre (barre de titre, barre des tâches) ----------
     paquet installé (etablissement.js chargé) ou logo renseigné dans Paramètres : titre « HDJ — Hôpital de jour · Biothérapies » et icône = logo en data URL (tel quel, puis recadré en
     carré sur fond blanc dès qu'il est décodé) ; sans etablissement.js ni logo (démonstration publique) : titre et icône d'origine de index.html (ryze.svg). Idempotent : appelé après chaque
     chargement ou remplacement de la base (migration comprise), l'enregistrement des Paramètres et l'import ou le retrait du logo */
  const TITRE_HDJ = 'HDJ — Hôpital de jour · Biothérapies'; let fenetreOrigine = null, iconeCarree = { logo: '', url: '' };
  R.appliquerIdentiteFenetre = () => {
    if (typeof document === 'undefined' || !document.head) return;
    let lien = document.querySelector('link[rel~="icon"]');
    if (!fenetreOrigine) fenetreOrigine = { titre: document.title, href: lien ? lien.getAttribute('href') || '' : '', type: lien ? lien.getAttribute('type') || '' : '' };
    const E = typeof window !== 'undefined' && window.RYZE_ETABLISSEMENT && typeof window.RYZE_ETABLISSEMENT === 'object' ? window.RYZE_ETABLISSEMENT : null;
    const st = (S && S.settings) || {}, logo = logoValide(st.logo) ? st.logo : E && logoValide(E.logo) ? E.logo : ''; /* logo retiré dans Paramètres : celui d'etablissement.js reste l'icône du paquet */
    document.title = E || logoValide(st.logo) ? TITRE_HDJ : fenetreOrigine.titre;
    if (logo && E && logo === E.logo && logoValide(E.logoIcone) && iconeCarree.logo !== logo) iconeCarree = { logo, url: E.logoIcone }; /* icône fournie par etablissement.js (emblème carré) */
    const href = logo ? (iconeCarree.logo === logo && iconeCarree.url) || logo : fenetreOrigine.href, type = logo ? (/^data:([^;,]+)/.exec(href) || [])[1] || '' : fenetreOrigine.type;
    if (!lien && href) { lien = document.createElement('link'); lien.rel = 'icon'; document.head.appendChild(lien); }
    if (lien) { if (!href) lien.removeAttribute('href'); else if (lien.getAttribute('href') !== href) lien.setAttribute('href', href); if (type) lien.setAttribute('type', type); else lien.removeAttribute('type'); }
    /* logo large (900 × 325 pour le GST) sans logoIcone : version carrée de 128 px (fond blanc, logo centré, marge de 8 %), calculée une fois par logo puis appliquée */
    if (logo && iconeCarree.logo !== logo) { iconeCarree = { logo, url: '' }; const img = new Image(); img.onload = () => { if (iconeCarree.logo !== logo || !img.naturalWidth) return; try { const T = 128, u = T * 0.84, k = Math.min(u / img.naturalWidth, u / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k, c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, T, T); g.imageSmoothingQuality = 'high'; g.drawImage(img, (T - w) / 2, (T - h) / 2, w, h); iconeCarree.url = c.toDataURL('image/png'); R.appliquerIdentiteFenetre(); } catch (e) {} }; img.src = logo; }
  };

  /* ---------- Migration des données locales ---------- */
  const estObjet = x => !!x && typeof x === 'object' && !Array.isArray(x);
  /* ---------- Prémédication : choix sans dose (dose et voie selon la prescription) ---------- */
  const PREMED_CHOIX = ['Aucune', 'Paracétamol', 'Paracétamol + dexchlorphéniramine', 'Paracétamol + dexchlorphéniramine + hydrocortisone'];
  const PREMED_ANCIENS = { 'Paracétamol 1 g PO': 'Paracétamol', 'Paracétamol 1 g + dexchlorphéniramine 5 mg IV': 'Paracétamol + dexchlorphéniramine', 'Paracétamol 1 g + dexchlorphéniramine 5 mg + hydrocortisone 100 mg IV': 'Paracétamol + dexchlorphéniramine + hydrocortisone' };
  R.PREMED_CHOIX = PREMED_CHOIX;
  R.premedNouveau = v => PREMED_ANCIENS[v] || v; /* ancien libellé → nouveau (comparaisons seulement ; la valeur enregistrée d'une séance réalisée n'est pas réécrite) */
  /* options d'une liste de prémédication ; valeur enregistrée hors des choix (ancien libellé, texte libre) : ajoutée et sélectionnée, pour ne jamais la perdre à l'enregistrement */
  R.premedOptions = val => { const v = val == null || String(val).trim() === '' ? 'Aucune' : String(val); const L = PREMED_CHOIX.includes(v) ? PREMED_CHOIX : [...PREMED_CHOIX, v]; return L.map(x => `<option${x === v ? ' selected' : ''}>${R.esc(x)}</option>`).join(''); };
  function migrer(s) {
    /* listes : élément null ou non-objet retiré (base abîmée, ancien import) ; protocole sans liste d'induction : induction vide — idempotent */
    ['patients', 'users', 'protocoles', 'rdv'].forEach(k => { if (Array.isArray(s[k])) s[k] = s[k].filter(estObjet); });
    (s.patients || []).forEach(p => ['cures', 'notes', 'surveillance', 'bilan'].forEach(k => { if (Array.isArray(p[k])) p[k] = p[k].filter(estObjet); }));
    (s.protocoles || []).forEach(pr => { if (!Array.isArray(pr.induction)) pr.induction = []; });
    (s.patients || []).forEach(p => { p.notes = p.notes || []; p.surveillance = p.surveillance || []; p.bilan = p.bilan || []; p.cures = p.cures || []; }); s.settings = s.settings || {};
    /* notes écrites par l'application (n.auto, posé à la création par les actions depuis le passage 3) : drapeau posé sur les notes anciennes au format EXACT des actions — sans heure pour le
       changement de protocole, la posologie, la suspension et la reprise (ces actions n'en mettent pas, une note saisie dans l'onglet Notes en a toujours une) et sans titre (seule la saisie en pose un) ;
       compteurs « séance(s) … » de ces notes réécrits au pluriel accordé (documents imprimés : jamais de « (s) ») — idempotent (R.pluriel n'est pas encore chargé ici) */
    { const pl = (n, sing, plur) => `${n} ${+n >= 2 ? plur : sing}`, FMT = [[/^Changement de protocole \(cycle \d+\) : [\s\S]+ à partir du \d{2}\/\d{2}\/\d{4} — /, true],
        [/^Cycle \d+ supprimé — [\s\S]+ : \d+ séances?(\(s\))? retirées?(\(s\))? dont \d+ réalisées?(\(s\))?( ; retour au cycle \d+)?$/, false], [/^Posologie modifiée à partir de la séance n°\d+ : \S+ mg(\/kg)? tous les \d+ j — /, true],
        [/^Prémédication de référence : [\s\S]* remplacée par [\s\S]*$/, false], [/^Traitement suspendu : /, true], [/^Reprise du traitement \([\s\S]*\)( — \d+ séances?(\(s\))? replanifiées?(\(s\))? à partir du \d{2}\/\d{2}\/\d{4})?$/, true],
        [/^Traitement arrêté le \d{2}\/\d{2}\/\d{4} : /, false], [/^Dossier rouvert \([\s\S]*\)$/, false], [/^Nouveau cycle : première séance fixée au \d{2}\/\d{2}\/\d{4} ; séances suivantes selon les intervalles du protocole$/, false]];
      (s.patients || []).forEach(p => (p.notes || []).forEach(n => { if (!n || typeof n.txt !== 'string') return;
        if (!n.auto && !String(n.titre || '').trim() && FMT.some(([re, sansHeure]) => re.test(n.txt) && (!sansHeure || !n.heure))) n.auto = true;
        if (n.auto && n.txt.includes('(s)')) n.txt = n.txt.replace(/(\d+) séance\(s\) retirée\(s\) dont (\d+) réalisée\(s\)/, (m, a, r) => `${pl(a, 'séance retirée', 'séances retirées')} dont ${pl(r, 'réalisée', 'réalisées')}`).replace(/(\d+) séance\(s\) replanifiée\(s\)/, (m, a) => pl(a, 'séance replanifiée', 'séances replanifiées'));
        /* note de création écrite par l'assistant (« Dossier créé — Infliximab, 3 séance(s) d’induction … ») : pluriel accordé */
        if (/^Dossier créé — /.test(n.txt) && n.txt.includes('séance(s) d’induction')) n.txt = n.txt.replace(/(\d+) séance\(s\) d’induction/, (m, a) => pl(a, 'séance d’induction', 'séances d’induction')); })); }
    /* suspensions restées ouvertes après un relais, un arrêt ou la suppression du cycle (bases antérieures) : closes à la date de l'action suivante (note du dossier), sauf la suspension en cours (idempotent) */
    (s.patients || []).forEach(p => { const L = (p.suspensions || []).filter(x => x && !x.repriseLe && !x.finLe); if (!L.length) return; const garder = p.statut === 'suspendu' ? L[L.length - 1] : null;
      L.forEach(x => { if (x === garder) return; const suite = (p.notes || []).filter(n => n && n.date && n.date >= (x.le || '') && /^(Changement de protocole|Cycle \d+ supprimé|Traitement arrêté|Dossier rouvert|Reprise du traitement)/.test(n.txt || '')).map(n => n.date).sort()[0]; x.finLe = suite || x.le || ''; x.fin = 'migration'; }); });
    /* capacité de l'HDJ complétée à chaque chargement et à chaque import (idempotent) : une base sans settings.hdj bloquait le rendu de toutes les pages, Paramètres compris */
    { const h = s.settings.hdj && typeof s.settings.hdj === 'object' ? s.settings.hdj : {}; s.settings.hdj = Object.assign({ jours: [1, 2, 3, 4, 5], ouverture: '08:00', fermeture: '16:00', fauteuils: s.settings.fauteuils || 6, maxParJour: 12, pas: 30 }, h); if (!Array.isArray(s.settings.hdj.jours)) s.settings.hdj.jours = [1, 2, 3, 4, 5]; }
    const seedUsers = [['u-chef', 'CHEF01', true], ['u-med1', 'MED001', true], ['u-med2', 'MED002', true], ['u-pha1', 'PUI001', false], ['u-int', 'PUI002', false], ['u-ide1', 'HDJ001', false], ['u-ide2', 'HDJ002', false], ['u-sec', 'HDJ003', false]].map(x => ({ id: x[0], code: x[1], medecin: x[2] })); /* codes du jeu de démonstration, sans régénérer toute la démo */
    if (s.version === 1) {
      const map = { medecin: 'complet', pharmacien: 'complet', admin: 'complet', ide: 'hdj', secretaire: 'hdj' };
      (s.users || []).forEach(u => { if (!R.ROLES[u.role]) { u.medecin = u.role === 'medecin'; u.role = map[u.role] || 'hdj'; } });
      s.version = 2;
    }
    (s.users || []).forEach(u => { if (!R.ROLES[u.role]) u.role = 'hdj'; const ref = seedUsers.find(x => x.id === u.id); if (!u.code) u.code = ref ? ref.code : 'HDJ' + Math.floor(100 + Math.random() * 900); if (u.medecin === undefined) u.medecin = ref ? ref.medecin : false; });
    if (s.version === 2) {
      s.settings = s.settings || {}; s.settings.hdj = s.settings.hdj || { jours: [1, 2, 3, 4, 5], ouverture: '08:00', fermeture: '16:00', fauteuils: s.settings.fauteuils || 6, maxParJour: 12, pas: 30 };
      (s.patients || []).forEach(p => { p.cures.forEach(c => { c.cycle = c.cycle || 1; c.protocoleId = c.protocoleId || p.protocoleId; }); p.cycleCourant = p.cycleCourant || 1; p.carnetMixte = !!p.carnetMixte; p.historiqueProtocoles = p.historiqueProtocoles || [{ cycle: 1, protocoleId: p.protocoleId, dateDebut: p.dateDebut, poids: p.poids, statut: 'en cours', modifications: [], planifieJusqua: p.cures.length ? p.cures[p.cures.length - 1].label : '—' }]; });
      s.version = 3;
    }
    if (s.version === 3) { s.version = 4; }
    if (s.version === 4) { try { R.purgerAncienCatalogue(s); } catch (e) { console.error('Purge des anciens contrôles', e); } s.version = 5; }
    if (s.version === 5) { (s.patients || []).forEach(p => { if (!p.paris) p.paris = R.parisDepuisTexte(p.montreal || '', p.pathologie, p.ddn, p.dateDiag, true); delete p.montreal; }); s.version = 6; }
    if (s.version === 6) { delete s.stock; delete s.mouvements; (s.patients || []).forEach(p => { try { R.alignerTdm(p); } catch (e) {} }); s.version = 7; }
    if (s.version === 7) { (s.patients || []).forEach(p => { if (!p.poidsInitial) p.poidsInitial = R.poidsInitial(p); }); s.version = 8; }
    if (s.version === 8) { /* coloscopie et fibroscopie haute deviennent deux contrôles distincts */ (s.patients || []).forEach(p => { (p.surveillance || []).forEach(x => { if (x.id === 'colo' && x.statut !== 'faite' && /fibroscopie/i.test(x.label || '')) x.label = 'Coloscopie'; }); if (p.planSurveillance && p.planSurveillance.items && !p.planSurveillance.items.fogd) p.planSurveillance.items.fogd = { on: false, periode: null }; }); s.version = 9; }
    if (s.version === 9) { /* base réelle : seuls les codes créés par le service restent ; les codes de démonstration sont retirés dès qu'un accès complet propre (BEN SABBAHIA) existe */
      const propres = (s.users || []).filter(u => !R.SEED_USER_IDS.includes(u.id)); const ref = propres.find(u => /SABBAHIA/i.test((u.nom || '') + ' ' + (u.prenom || '')));
      if (ref) { ref.actif = true; ref.role = 'complet'; s.users = propres; } s.version = 10; }
    if (s.version === 10) { /* section vaccinale du bilan pré-biothérapie : un seul examen « vacciné selon le PNI » */
      const purge = b => Array.isArray(b) ? b.filter(x => x.id !== 'vacc' && x.id !== 'fcu') : b; (s.patients || []).forEach(p => { p.bilan = purge(p.bilan || []); }); Object.values(s.brouillons || {}).forEach(w => { if (w && Array.isArray(w.bilan)) w.bilan = purge(w.bilan); }); s.version = 11; }
    if (s.version === 11) { /* coloscopie et histologie deviennent deux examens de référence distincts */
      const sep = b => { if (!Array.isArray(b)) return b; b.forEach(x => { if (x.id === 'colohisto') x.id = 'colo0'; }); return b; }; (s.patients || []).forEach(p => { p.bilan = sep(p.bilan || []); }); Object.values(s.brouillons || {}).forEach(w => { if (w && Array.isArray(w.bilan)) sep(w.bilan); }); s.version = 12; }
    if (s.brouillon) { s.brouillons = s.brouillons || {}; if (s.user && s.brouillon.d) s.brouillons[s.user] = s.brouillon; delete s.brouillon; }
    if (!s.rdv) s.rdv = []; if (!s.journal) s.journal = []; (s.patients || []).forEach(p => { p.notes = p.notes || []; p.surveillance = p.surveillance || []; p.bilan = R.completerBilan(p.bilan || []); p.cures = p.cures || []; });
    Object.values(s.brouillons || {}).forEach(w => { if (w && Array.isArray(w.bilan)) R.completerBilan(w.bilan); });
    if (s.user && !(s.users || []).some(u => u.id === s.user)) s.user = null;
    /* correction idempotente, sans changement de version : un protocole dont toutes les voies sont sous-cutanées ne peut pas être dosé en mg/kg (l'assistant refuse ensuite tout dossier) — remis en « mg fixe », les valeurs de dose sont conservées */
    (s.protocoles || []).forEach(pr => { const voies = (pr.induction || []).map(e => e.voie).concat(pr.entretien ? [pr.entretien.voie] : []); if (pr.doseType === 'mgkg' && voies.length && voies.every(v => v && v !== 'IV')) pr.doseType = 'mg'; });
    /* idem : cibles pédiatriques de taux résiduel (D4, réglables dans Paramètres) — fiches protocole infliximab et adalimumab : seules les chaînes d'origine des versions précédentes sont remplacées (fiche modifiée par le service intacte) ;
       contrôles de dosage : toute cible générée par l'application (anciens textes « 3–7 », « 7,5–12 », « ≥ 7,5 »…) est réécrite d'après le réglage, la molécule du cycle et l'atteinte périnéale (R.rafraichirCiblesTdm, idempotent) ; une cible saisie à la main n'est pas touchée */
    { const ANC = { ada: [['(taux résiduel cible 8–12 µg/mL)', '(taux résiduel cible 7,5–12 µg/mL)'], ['(taux résiduel cible 7,5–12 µg/mL)', '(taux résiduel cible pédiatrique ≥ 7,5 µg/mL, ≥ 12 µg/mL si atteinte périnéale ; réglable dans Paramètres)']],
        'ifx-iv': [['guidés par le taux résiduel (≥ 5 µg/mL AGA ; 3–7 µg/mL consensus) et les anticorps anti-infliximab', 'guidés par le taux résiduel (cible pédiatrique ≥ 5 µg/mL en entretien, ≥ 10 µg/mL si atteinte périnéale ; réglable dans Paramètres) et les anticorps anti-infliximab']] };
      (s.protocoles || []).forEach(pr => { (ANC[pr.id] || []).forEach(([de, vers]) => { if (typeof pr.optimisation === 'string') pr.optimisation = pr.optimisation.replace(de, vers); }); }); }
    try { R.figerCiblesTdm(s); /* dosages déjà faits : cible du jour figée une fois (idempotent), jamais réécrite ensuite par le réglage ou un import */ R.rafraichirCiblesTdm(s); } catch (e) { console.error('Cibles de taux résiduel', e); }
    completerEtab(s); /* identité de l'établissement (idempotent, sans changement de version) */
    if (typeof s.settings.impressionCouleur !== 'boolean') s.settings.impressionCouleur = true; /* impression des documents en couleur par défaut (décision D2 ; idempotent, sans changement de version) */
    /* prémédication sans dose d'adulte (décision du médecin) : anciens libellés exacts convertis pour la valeur retenue du patient et les séances à venir ; séances réalisées jamais réécrites (trace) — idempotent, sans changement de version */
    (s.patients || []).forEach(p => { if (PREMED_ANCIENS[p.premedication]) p.premedication = PREMED_ANCIENS[p.premedication]; (p.cures || []).forEach(c => { if (c.statut !== 'realisee' && PREMED_ANCIENS[c.premedication]) c.premedication = PREMED_ANCIENS[c.premedication]; }); });
    return s;
  }
  let tailleLue = 0; /* taille (caractères) de la base lue au lancement : alerte « base volumineuse » avant le premier enregistrement */
  function charger() {
    let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { return null; }
    if (!raw) return null;
    /* une base présente mais illisible n'est jamais écrasée sans copie : elle est mise de côté et signalée à la connexion */
    const illisible = raison => { let copie = false; try { localStorage.setItem(KEY + '.bak', raw); copie = localStorage.getItem(KEY + '.bak') === raw; } catch (e) {} R.ui.baseIllisible = raison; R.ui.rawIllisible = raw; R.ui.copieOk = copie; console.error('Base locale non chargée :', raison); return null; };
    let s; try { s = JSON.parse(raw); } catch (e) { return illisible('contenu illisible'); }
    if (!s || !Array.isArray(s.users) || !Array.isArray(s.patients)) return illisible('structure inattendue');
    if (+s.version > VERSION) return illisible(`base enregistrée par une version plus récente de l’application (version ${s.version}, celle-ci lit jusqu’à la version ${VERSION})`);
    if (!s.dirty && s.semaineSeed !== R.semaineRef()) return null;
    try { s = migrer(s); } catch (e) { return illisible('erreur pendant la mise à niveau des données : ' + (e && e.message)); }
    tailleLue = raw.length; try { if (localStorage.getItem(KEY + '.bak') === raw) localStorage.removeItem(KEY + '.bak'); } catch (e) {} /* copie de secours identique à la base chargée : inutile, elle occupait autant de place que la base */
    return s;
  }
  function remplacer(obj) { Object.keys(S).forEach(k => delete S[k]); Object.assign(S, obj); completerEtab(S); /* base de démonstration neuve comprise (R.seed ne passe pas par migrer) */ try { R.figerCiblesTdm(S); } catch (e) {} if (R.ui) R.ui.tailleBase = 0; R.appliquerIdentiteFenetre(); /* titre et icône de la fenêtre d'après la base chargée, importée ou réinitialisée */ }
  /* utilisateur connecté : propre à l'onglet (sessionStorage 'ryze-hdj-user'), jamais écrit dans la base partagée ; un rechargement du même onglet garde la session */
  const SESSION = 'ryze-hdj-user';
  R.session = id => { S.user = id || null; try { if (S.user) sessionStorage.setItem(SESSION, S.user); else sessionStorage.removeItem(SESSION); } catch (e) {} };
  /* texte enregistré de la base : tout l'état sauf l'utilisateur connecté de cet onglet */
  R.texteBase = () => { const o = Object.assign({}, S); delete o.user; return JSON.stringify(o); };
  const lue = charger();
  remplacer(lue || Object.assign(R.seed(), { semaineSeed: R.semaineRef(), version: VERSION }));
  S.version = VERSION; if (uiInit.route && uiInit.route.page) S.route = uiInit.route; R.ui.tailleBase = tailleLue;
  /* session de l'onglet reprise seulement sur une base enregistrée et lue (jamais sur une base neuve, régénérée ou illisible) et pour un code actif */
  { let id = null; if (lue) { try { id = sessionStorage.getItem(SESSION); } catch (e) {} } R.session(id && (id === SECOURS_ID || S.users.some(u => u.id === id && u.actif)) ? id : null); }
  /* garde multi-onglets : vu = modifieLe lu ou écrit par CET onglet ; une autre valeur dans le stockage = enregistrement d'un autre onglet (égalité, insensible à un recul de l'horloge) ;
     modifieLe enregistré lu dans la petite clé KEY.m écrite après chaque enregistrement, confirmée par sa présence dans la base (recherche de texte, moins d'1 ms) : plus de JSON.parse de toute la base à chaque clic ;
     repli (clé absente, ou périmée parce que la base a été écrite sans elle) : lecture complète de la base. Seul le modifieLe de premier niveau est un horodatage complet (celui d'une note modifiée est une date seule) */
  const modDe = o => o && typeof o.modifieLe === 'string' ? o.modifieLe : '';
  const modStocke = () => { try { const raw = localStorage.getItem(KEY); if (!raw) return null; const m = localStorage.getItem(KEY + '.m'); if (m && raw.indexOf(`"modifieLe":"${m}"`) >= 0) return m; return modDe(JSON.parse(raw)); } catch (e) { return null; } };
  let vu = modStocke() || '', dernier = { le: '', txt: '', m: '' }; /* dernier : chaîne du dernier enregistrement, reprise par la sauvegarde sur disque */
  let errStockee = false; try { errStockee = localStorage.getItem(KEY + '.err') != null; } catch (e) {} R.ui.saveErrPrecedente = errStockee; /* dernière sauvegarde locale impossible (session précédente) : bandeau au lancement */
  try { R.ui.bakPresent = localStorage.getItem(KEY + '.bak') != null; } catch (e) { R.ui.bakPresent = false; }
  const autreVersion = () => { const m = modStocke(); if (m == null || m === vu) return null; let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { return null; } return raw ? { raw, m } : null; };
  R.save = () => { if (R.ui.baseIllisible && !R.ui.baseIllisibleAccepte) return; /* la base d'origine n'est jamais écrasée avant un choix explicite */ const autre = autreVersion(); if (autre) { try { const s = JSON.parse(autre.raw); const route = S.route, user = S.user; remplacer(migrer(s)); vu = autre.m; R.ui.tailleBase = autre.raw.length; S.route = route; R.session(user && S.users.some(x => x.id === user && x.actif) ? user : null); R.ui.conflitLe = Date.now(); R.closeModal(); R.toast('Données mises à jour depuis un autre onglet : votre dernière action n’a pas été enregistrée, vérifiez et recommencez', 'warn'); R.render(); return false; /* l'action appelante s'arrête : if (R.touch() === false) return; */ } catch (e) {} }
    try { S.enregistreLe = new Date().toISOString(); const txt = R.texteBase(); R.ui.tailleBase = txt.length; localStorage.setItem(KEY, txt); vu = modDe(S); dernier = { le: S.enregistreLe, txt, m: vu };
      try { localStorage.setItem(KEY + '.m', vu); } catch (e) { try { localStorage.removeItem(KEY + '.m'); } catch (x) {} } /* clé non écrite : les lecteurs relisent la base */
      if (errStockee) { errStockee = false; try { localStorage.removeItem(KEY + '.err'); } catch (e) {} } if (R.ui.saveError) { R.ui.saveError = false; R.bandeau(); } }
    catch (e) { R.ui.saveError = true; try { localStorage.removeItem(KEY + '.m'); localStorage.setItem(KEY + '.err', '1'); errStockee = true; } catch (x) {} /* indicateur relu au prochain lancement */ R.bandeau(); console.error('Sauvegarde impossible', e); } R.fs.planifier(); /* même si localStorage est plein : le fichier sur disque reste alors le seul filet */ };
  R.touch = () => { S.dirty = true; S.modifieLe = new Date().toISOString(); return R.save(); };
  /* ---------- Sauvegarde automatique sur le disque (API File System Access : Chrome / Edge, poste de travail) ----------
     Le dossier choisi est mémorisé (IndexedDB) ; à chaque enregistrement, la base est réécrite dans ryze-base.json et dans une copie datée du jour.
     ryze-base.json plus récent que la base locale (stockage plein puis rechargement, autre poste) : jamais écrasé ; la protection (clé KEY.disque) reste posée tant que ce fichier
     n'a pas changé, même si la base locale est modifiée ensuite ; seul un import « Remplacer toute la base » la lève, et le fichier protégé est alors d'abord copié (ryze-avant-ecrasement-…). */
  const BLOQUE = KEY + '.disque';
  const lireBloque = () => { try { const o = JSON.parse(localStorage.getItem(BLOQUE) || 'null'); return o && typeof o.m === 'string' ? o : null; } catch (e) { return null; } };
  const poserBloque = o => { try { if (o) localStorage.setItem(BLOQUE, JSON.stringify(o)); else localStorage.removeItem(BLOQUE); } catch (e) {} };
  const horodatage = () => { const d = new Date(), p2 = n => String(n).padStart(2, '0'); return `${R.today()}-${p2(d.getHours())}${p2(d.getMinutes())}`; }; /* AAAA-MM-JJ-HHMM */
  const etatVide = () => ({ actif: false, nom: '', dernier: null, erreur: '', plusRecent: '' });
  R.fs = {
    dispo: () => typeof window.showDirectoryPicker === 'function',
    handle: null, pret: false, idbKo: false, etat: etatVide(),
    db: () => new Promise((res, rej) => { try { const q = indexedDB.open('ryze-fs', 1); q.onupgradeneeded = () => q.result.createObjectStore('h'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } }),
    get: async () => { try { const db = await R.fs.db(); return await new Promise((res, rej) => { const t = db.transaction('h', 'readonly').objectStore('h').get('dossier'); t.onsuccess = () => res(t.result || null); t.onerror = () => rej(t.error); }); } catch (e) { R.fs.idbKo = true; /* IndexedDB indisponible : le dossier devra être rechoisi à chaque ouverture */ return null; } },
    set: async h => { try { const db = await R.fs.db(); await new Promise((res, rej) => { const t = db.transaction('h', 'readwrite'); if (h) t.objectStore('h').put(h, 'dossier'); else t.objectStore('h').delete('dossier'); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { R.fs.idbKo = true; } },
    async demarrer() { R.fs.handle = await R.fs.get(); R.fs.pret = true; if (R.fs.handle) { R.fs.etat.nom = R.fs.handle.name || ''; try { R.fs.etat.actif = (await R.fs.handle.queryPermission({ mode: 'readwrite' })) === 'granted'; } catch (e) { R.fs.etat.actif = false; } } },
    async choisir() { const h = await window.showDirectoryPicker({ mode: 'readwrite', id: 'ryze-sauvegardes' }); await R.fs.set(h); R.fs.handle = h; R.fs._lu = null; poserBloque(null); /* autre dossier : nouvelle comparaison */ R.fs.etat = Object.assign(etatVide(), { actif: true, nom: h.name || '' }); return R.fs.ecrire(); },
    /* au lancement, l'autorisation d'écrire doit être redemandée (une confirmation du navigateur) : appelé depuis un clic de l'utilisateur */
    async reprendre(demander) { const h = R.fs.handle || await R.fs.get(); if (!h) return false; R.fs.handle = h; R.fs.etat.nom = h.name || ''; let perm = 'prompt'; try { perm = await h.queryPermission({ mode: 'readwrite' }); if (perm !== 'granted' && demander) perm = await h.requestPermission({ mode: 'readwrite' }); } catch (e) { perm = 'denied'; } R.fs.etat.actif = perm === 'granted'; return R.fs.etat.actif; },
    /* fichier isolé du dossier (copie de sécurité « ryze-avant-… ») : jamais concerné par la rotation */
    async ecrireFichier(nom, txt) { const h = R.fs.handle; if (!h || !R.fs.etat.actif) return false; try { const f = await h.getFileHandle(nom, { create: true }); const w = await f.createWritable(); await w.write(txt); await w.close(); return true; } catch (e) { return false; } },
    /* import « Remplacer toute la base » : la protection d'un ryze-base.json plus récent est levée (le fichier sera d'abord copié) */
    lever() { const b = lireBloque(); if (b) poserBloque(Object.assign(b, { leve: true })); R.fs.etat.plusRecent = ''; R.bandeau(); },
    async ecrire() { const h = R.fs.handle; if (!h || !R.fs.etat.actif || R.ui.baseIllisible) return false; /* base d'origine illisible (même après « base neuve ») : le disque garde la dernière bonne copie */
      try { const d = dernier.le && dernier.le === S.enregistreLe ? dernier : { txt: R.texteBase(), m: modDe(S) }; /* chaîne du dernier enregistrement réutilisée : pas de second JSON.stringify */
        /* modifieLe de ryze-base.json (fichier relu seulement s'il a changé depuis notre dernière écriture) */
        let mD = null; try { const f = await (await h.getFileHandle('ryze-base.json')).getFile(); const lu = R.fs._lu; if (lu && lu.lm === f.lastModified && lu.n === f.size) mD = lu.m; else mD = modDe(JSON.parse(await f.text())); } catch (e) { mD = null; }
        let b = lireBloque(); if (b && mD !== b.m) { b = null; poserBloque(null); } /* fichier changé depuis : nouvelle comparaison */
        if (!b && mD && mD > d.m) { b = { m: mD }; poserBloque(b); }
        if (b && !b.leve) { if (R.fs.etat.plusRecent !== b.m) { R.fs.etat.plusRecent = b.m; R.bandeau(); } return false; }
        if (b && b.leve) { const f = await (await h.getFileHandle('ryze-base.json')).getFile(); const nom = `ryze-avant-ecrasement-${horodatage()}.json`; if (!await R.fs.ecrireFichier(nom, await f.text())) throw new Error(`copie de ryze-base.json (${nom}) impossible : rien n’a été écrasé`); }
        R.fs.etat.plusRecent = '';
        for (const nom of ['ryze-base.json', `ryze-sauvegarde-${R.today()}.json`]) { const f = await h.getFileHandle(nom, { create: true }); const w = await f.createWritable(); await w.write(d.txt); await w.close(); if (nom === 'ryze-base.json') { try { const g = await f.getFile(); R.fs._lu = { lm: g.lastModified, n: g.size, m: d.m }; } catch (e) { R.fs._lu = null; } } }
        if (b) poserBloque(null);
        /* rotation des copies datées : rien n'est supprimé sous 90 copies ; au-delà, on garde les 90 derniers jours et la plus ancienne copie de chaque mois (le 1er peut manquer : week-end, jour férié) ; jamais si une copie plus récente qu'aujourd'hui existe (horloge douteuse) ; ryze-base.json, les copies « ryze-avant-… » et les fichiers renommés ne sont jamais touchés */
        if (R.fs._purge !== R.today()) { R.fs._purge = R.today(); try { const re = /^ryze-sauvegarde-(\d{4}-\d{2}-\d{2})\.json$/, dates = []; for await (const nom of h.keys()) { const m = re.exec(nom); if (m) dates.push(m[1]); } dates.sort(); const recente = dates[dates.length - 1]; if (recente === R.today() && dates.length > 90) { const lim = R.addDays(R.today(), -90), premiers = new Set(), mois = new Set(); dates.forEach(x => { if (!mois.has(x.slice(0, 7))) { mois.add(x.slice(0, 7)); premiers.add(x); } }); for (const x of dates) if (x < lim && !premiers.has(x)) await h.removeEntry(`ryze-sauvegarde-${x}.json`); } } catch (e) {} }
        const avaitErreur = !!R.fs.etat.erreur; R.fs.etat.dernier = new Date().toISOString(); R.fs.etat.erreur = ''; S.derniereSauvegarde = R.today(); if (avaitErreur) R.bandeau(); return true; }
      catch (e) { R.fs.etat.erreur = (e && e.message) || 'écriture impossible'; if (e && e.name === 'NotAllowedError') R.fs.etat.actif = false; R.bandeau(); /* clé USB retirée, lecteur réseau absent… : bandeau et alerte pour tous */ return false; } },
    planifier() { if (!R.fs.etat.actif) return; clearTimeout(R.fs._t); R.fs._t = setTimeout(() => R.fs.ecrire(), 4000); },
    async arreter() { clearTimeout(R.fs._t); await R.fs.set(null); R.fs.handle = null; R.fs._lu = null; poserBloque(null); R.fs.etat = etatVide(); R.bandeau(); }
  };
  { const b = lireBloque(); if (b && !b.leve) R.fs.etat.plusRecent = b.m; } /* protection posée lors d'une session précédente : alerte dès le lancement */
  R.fs.demarrer().then(() => { /* l'état du dossier n'est connu qu'après la lecture IndexedDB : rendu relancé pour afficher l'alerte « à réactiver » (jamais sur l'écran de connexion ni sur une fenêtre ouverte) */ if (R.fs.handle && !R.fs.etat.actif && S.user && !document.querySelector('#modal-root .modal')) R.render(); }).catch(() => {});
  /* bandeau rouge en bas de l'écran (toutes les pages, connexion comprise) : stockage local plein, dernière sauvegarde locale impossible (session précédente), copie disque plus récente, écriture sur le disque impossible */
  R.bandeau = () => { const L = [];
    if (R.ui.saveError) L.push('<b>Sauvegarde impossible dans ce navigateur</b> (espace plein ou stockage bloqué). Vos dernières modifications ne sont pas conservées : exportez la base depuis Paramètres avant de fermer la page.');
    else if (R.ui.saveErrPrecedente) L.push('<b>Dernière sauvegarde locale impossible</b> (espace plein ou stockage bloqué lors de la session précédente) : les dernières modifications peuvent manquer. Si la sauvegarde sur disque était active, importez ryze-base.json (Paramètres → Importer un fichier → Remplacer toute la base). <button type="button" class="bandeau-x" data-action="bandeauMasquer">Masquer</button>');
    if (R.fs.etat.plusRecent) L.push(`<b>Copie disque plus récente que la base locale : importez ryze-base.json</b> (dossier « ${R.esc(R.fs.etat.nom || 'sauvegardes')} », enregistré le ${R.esc(R.fmtDate(R.fs.etat.plusRecent.slice(0, 10)))}). La sauvegarde sur disque est suspendue pour ne pas l’écraser.`);
    if (R.fs.etat.erreur) L.push(`<b>Sauvegarde sur disque impossible</b> — ${R.esc(R.fs.etat.erreur)}. Vérifiez la clé USB ou le lecteur du dossier « ${R.esc(R.fs.etat.nom || 'sauvegardes')} » ; les données restent enregistrées dans ce navigateur.`);
    let b = document.getElementById('bandeau'); if (!L.length) { if (b) b.remove(); return; } if (!b) { b = document.createElement('div'); b.id = 'bandeau'; b.className = 'bandeau'; document.body.appendChild(b); } b.innerHTML = L.join('<br>'); };
  if (R.ui.saveErrPrecedente || R.fs.etat.plusRecent) { const b0 = () => R.bandeau(); /* après le chargement de tous les scripts (R.esc, R.fmtDate) */ if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', b0); else setTimeout(b0, 0); }
  /* autre onglet : ses enregistrements sont repris, l'utilisateur connecté de CET onglet ne change jamais (déconnecté seulement si son code n'est plus actif) */
  window.addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { const s = JSON.parse(e.newValue); if (s.modifieLe && s.modifieLe !== S.modifieLe) { const route = S.route, user = S.user; const fenetre = !!document.querySelector('#modal-root form'); remplacer(migrer(s)); vu = modDe(s); R.ui.tailleBase = e.newValue.length; S.route = route; R.session(user && S.users.some(x => x.id === user && x.actif) ? user : null); R.closeModal(); R.render(); R.toast(fenetre ? 'Données mises à jour depuis un autre onglet : la fenêtre ouverte a été fermée, rouvrez-la' : 'Données mises à jour depuis un autre onglet', 'warn'); } else if (s.modifieLe === S.modifieLe) { /* brouillon d'assistant enregistré ailleurs (sans changer modifieLe) : repris, le mien en cours reste prioritaire */ const mien = R.ui.w && S.user && S.brouillons ? S.brouillons[S.user] : null; S.brouillons = Object.assign({}, s.brouillons || {}); if (mien && mien === R.ui.w) S.brouillons[S.user] = mien; } } catch (x) {} });
  /* base d'origine illisible, pas encore de choix explicite (« Continuer avec une base neuve ») : aucune opération qui remplace la base */
  const illisibleBloque = () => !!(R.ui.baseIllisible && !R.ui.baseIllisibleAccepte);
  const telechargerTexte = (nom, txt) => { try { const url = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true; } catch (e) { return false; } };
  /* copie de sécurité de la base AVANT une opération qui la remplace (réinitialisation, base vide, import « Remplacer toute la base », base neuve) :
     sauvegarde sur disque active → ryze-avant-<operation>-<AAAA-MM-JJ-HHMM>.json dans le dossier (nom que la rotation ne touche jamais), sinon téléchargement de l'export (comme « Exporter la base ») ;
     brut : texte à mettre de côté (base illisible) ; dejaTelecharge : ce texte vient d'être téléchargé (pas de second téléchargement) ; base de démonstration jamais modifiée : rien à copier.
     faire(copie) est appelé ensuite ; copie impossible : opération annulée */
  R.avantDestruction = (operation, faire, brut, dejaTelecharge) => {
    if (!brut && !S.dirty) { faire(null); return; }
    const txt = brut || R.texteBase(), nom = `ryze-avant-${operation}-${horodatage()}.json`;
    const fin = c => { if (!c.ok) { R.toast('Copie de sécurité impossible : opération annulée. Exportez d’abord la base (Paramètres → Exporter la base), puis recommencez', 'crit'); return; } faire(c); if (c.nom) R.toast(c.ou === 'disque' ? `Copie de sécurité de la base précédente : ${c.nom} (dossier « ${R.fs.etat.nom} »)` : `Copie de sécurité de la base précédente téléchargée : ${c.nom}`, 'good'); };
    if (R.fs.handle && R.fs.etat.actif) { R.fs.ecrireFichier(nom, txt).then(ok => fin(ok ? { ok, ou: 'disque', nom } : dejaTelecharge ? { ok: true, ou: 'telechargement', nom: '' } : { ok: telechargerTexte(nom, txt), ou: 'telechargement', nom })); return; }
    fin(dejaTelecharge ? { ok: true, ou: 'telechargement', nom: '' } : { ok: telechargerTexte(nom, txt), ou: 'telechargement', nom });
  };
  /* texte de la confirmation : copie de sécurité faite et nombre de dossiers remplacés */
  R.texteCopieAvant = () => { const n = (S.patients || []).length; return `<b>La base actuelle (${R.pluriel(n, 'dossier', 'dossiers')}) sera remplacée.</b> ${!S.dirty ? 'Base de démonstration jamais modifiée : aucune copie nécessaire.' : `Une copie de sécurité de la base actuelle est faite juste avant : ${R.fs.handle && R.fs.etat.actif ? `fichier <b>ryze-avant-…json</b> dans le dossier de sauvegarde « ${R.esc(R.fs.etat.nom)} »` : 'fichier <b>ryze-avant-…json</b> téléchargé (dossier Téléchargements)'}.`}`; };
  R.reset = () => { if (illisibleBloque()) return; R.avantDestruction('reinitialisation', () => { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.m'); } catch (e) {} const u = S.user; remplacer(Object.assign(R.seed(), { semaineSeed: R.semaineRef(), version: VERSION, user: u, modifieLe: new Date().toISOString() })); R.save(); R.go('dashboard'); R.toast('Données de démonstration réinitialisées', 'good'); }); };
  R.vider = () => { if (illisibleBloque()) return; R.avantDestruction('base-vide', () => viderMaintenant()); };
  const viderMaintenant = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.m'); } catch (e) {} const u = S.user; const base = R.seedVide(); const garde = { users: JSON.parse(JSON.stringify(S.users || [])), protocoles: S.protocoles, settings: S.settings }; /* codes d'accès, protocoles et paramètres de la base en cours conservés, comme l'annonce la confirmation (seedVide repart des codes et protocoles de démonstration) */
    /* sauf les codes de démonstration encore actifs (connus de tous) : désactivés ; si l'utilisateur connecté en utilise un, ou s'il ne reste aucun accès complet propre, un nouveau code d'accès complet est tiré et affiché */
    const demo = {}; base.users.forEach(x => { demo[x.id] = x.code; }); const estDemo = x => !!demo[x.id] && x.code === demo[x.id]; let neuf = null;
    if (garde.users.some(x => x.actif && estDemo(x))) { const moi = garde.users.find(x => x.id === u && x.actif && x.role === 'complet'); const cle = moi || (garde.users.some(x => x.actif && x.role === 'complet' && !estDemo(x)) ? null : garde.users.find(x => x.id === 'u-chef') || garde.users.find(x => x.role === 'complet'));
      garde.users.forEach(x => { if (x !== cle && x.actif && estDemo(x)) x.actif = false; });
      if (cle && estDemo(cle)) { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', rnd = t => t[Math.floor(Math.random() * t.length)]; let c; do { c = rnd(L) + rnd(L) + rnd(L) + rnd(D) + rnd(D) + rnd(D); } while (garde.users.some(x => x.code === c)); cle.code = c; cle.actif = true; neuf = cle; } }
    const enLigne = garde.users.some(x => x.id === u && x.actif);
    remplacer(Object.assign(base, garde, { semaineSeed: R.semaineRef(), version: VERSION, user: enLigne ? u : null, codeNeuf: neuf && !enLigne ? neuf.code : undefined, modifieLe: new Date().toISOString() })); /* personne connecté : le nouveau code reste affiché sur l’écran de connexion jusqu’à la première connexion avec ce code */ R.session(S.user); R.save(); R.go('dashboard');
    if (neuf) { if (neuf) R.modal({ title: 'Base vide : nouveau code d’accès complet', body: `<p style="margin:0">Les codes de démonstration sont désactivés. Le code d’accès complet de ${R.esc(R.userName(neuf.id))} est désormais :</p><div class="center mono" style="font-size:32px;letter-spacing:.2em;padding:12px">${R.esc(neuf.code)}</div><p class="small muted" style="margin:0">Notez-le. Créez ensuite les codes de l’équipe dans Équipe & codes.</p>`, foot: '<button type="button" class="btn primary" data-action="closeModal">J’ai noté le code</button>' }); R.ui.modalSale = true; /* Échap ou clic à côté demandent un second geste : le code n’est montré qu’ici et sur l’écran de connexion */ }
    else R.toast(garde.users.some(x => !x.actif && estDemo(x)) ? 'Base vide : codes de démonstration désactivés ; ajoutez vos patients et rendez-vous' : 'Base vide : ajoutez vos patients et rendez-vous', 'good'); };
  R.journal = (txt, garder) => { S.journal = S.journal || []; const e = { date: R.today(), heure: new Date().toTimeString().slice(0, 5), par: S.user, txt }; if (garder) e.g = 1; /* entrée gardée (suppression) : échappe à la limite des 200 dernières */ S.journal.unshift(e); S.journal = S.journal.filter((j, i) => i < 200 || j.g); };

  /* ---------- Helpers ---------- */
  const ageOrig = R.age; R.age = ddn => { if (!ddn || isNaN(R.parse(ddn))) return '—'; return ageOrig(ddn); };
  const fmtOrig = R.fmtDate, fmtLongOrig = R.fmtDateLong, fmtMemo = new Map(); /* résultats mémorisés : toLocaleDateString recrée un formateur Intl à chaque appel (des centaines par rendu) */ R.fmtDate = (s, o) => { if (!s) return '—'; const k = o ? s + '|' + JSON.stringify(o) : s; let v = fmtMemo.get(k); if (v === undefined) { v = isNaN(R.parse(s)) ? '—' : fmtOrig(s, o); fmtMemo.set(k, v); } return v; }; R.fmtDateLong = s => { if (!s) return '—'; const k = 'L|' + s; let v = fmtMemo.get(k); if (v === undefined) { v = isNaN(R.parse(s)) ? '—' : fmtLongOrig(s); fmtMemo.set(k, v); } return v; };
  R.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  R.user = () => S.user === SECOURS_ID ? SECOURS_USER : S.users.find(u => u.id === S.user);
  R.userById = id => id === SECOURS_ID ? SECOURS_USER : S.users.find(u => u.id === id);
  R.estSecours = () => S.user === SECOURS_ID;
  /* SHA-256 en JavaScript pur (replié sur crypto.subtle quand il existe) : le code de secours fonctionne partout, y compris dans le cadre isolé du lien Claude où crypto.subtle peut manquer */
  R.sha256Hex = str => {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    const bytes=[]; for (let i=0;i<str.length;i++){ let c=str.charCodeAt(i); if(c<0x80)bytes.push(c); else if(c<0x800)bytes.push(0xc0|(c>>6),0x80|(c&0x3f)); else if(c<0xd800||c>=0xe000)bytes.push(0xe0|(c>>12),0x80|((c>>6)&0x3f),0x80|(c&0x3f)); else { i++; c=0x10000+(((c&0x3ff)<<10)|(str.charCodeAt(i)&0x3ff)); bytes.push(0xf0|(c>>18),0x80|((c>>12)&0x3f),0x80|((c>>6)&0x3f),0x80|(c&0x3f)); } }
    const l=bytes.length; bytes.push(0x80); while(bytes.length%64!==56)bytes.push(0);
    const bl=l*8; for(let i=7;i>=0;i--)bytes.push((i<4?Math.floor(bl/Math.pow(2,i*8)):0)&0xff);
    const w=new Array(64);
    for(let j=0;j<bytes.length;j+=64){
      for(let i=0;i<16;i++)w[i]=(bytes[j+i*4]<<24)|(bytes[j+i*4+1]<<16)|(bytes[j+i*4+2]<<8)|bytes[j+i*4+3];
      for(let i=16;i<64;i++){const s0=((w[i-15]>>>7)|(w[i-15]<<25))^((w[i-15]>>>18)|(w[i-15]<<14))^(w[i-15]>>>3);const s1=((w[i-2]>>>17)|(w[i-2]<<15))^((w[i-2]>>>19)|(w[i-2]<<13))^(w[i-2]>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)|0;}
      let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,hh=h7;
      for(let i=0;i<64;i++){const S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7));const ch=(e&f)^(~e&g);const t1=(hh+S1+ch+K[i]+w[i])|0;const S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));const maj=(a&b)^(a&c)^(b&c);const t2=(S0+maj)|0;hh=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;}
      h0=(h0+a)|0;h1=(h1+b)|0;h2=(h2+c)|0;h3=(h3+d)|0;h4=(h4+e)|0;h5=(h5+f)|0;h6=(h6+g)|0;h7=(h7+hh)|0;
    }
    return [h0,h1,h2,h3,h4,h5,h6,h7].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
  };
  R.hashHex = async s => { try { if (typeof crypto !== 'undefined' && crypto && crypto.subtle && crypto.subtle.digest) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join(''); } } catch (e) { /* repli ci-dessous */ } return R.sha256Hex(s); };
  /* vrai si le code saisi est le code de secours ; insensible à la casse et aux espaces de bordure ; jamais d'exception */
  R.verifierSecours = async code => { try { const c = String(code || '').trim().toUpperCase(); return !!c && (await R.hashHex(SALT_SECOURS + c)) === SECOURS_HASH; } catch (e) { return false; } };
  /* suite commune de toute connexion réussie (code d'équipe ou code de secours) */
  R.finirConnexion = id => { R.session(id); S.route = { page: 'dashboard', params: {} }; R.ui.w = null; R.ui.cfgEdit = null; R.ui.synthOpen = {}; R.ui.filtres = {}; R.saveUi(); R.save(); R.render(); /* sauvegarde sur disque : autorisation redemandée à TOUTE connexion (IDE comprise), puis écriture immédiate */ if (R.fs.handle || !R.fs.pret) R.fs.reprendre(true).then(ok => { if (!ok) { if (R.fs.handle) R.render(); return; } /* dossier encore en cours de lecture (IndexedDB) : repris aussi */ R.fs.ecrire().then(e => { R.toast(e ? `Sauvegarde automatique active dans « ${R.fs.etat.nom} »` : R.ui.baseIllisible ? 'Sauvegarde sur disque suspendue jusqu’au prochain lancement : la dernière bonne copie du disque est conservée' : R.fs.etat.plusRecent ? 'Sauvegarde sur disque suspendue : ryze-base.json est plus récent que la base de ce navigateur' : 'Sauvegarde sur disque impossible : ' + R.fs.etat.erreur, e ? 'good' : R.ui.baseIllisible ? 'warn' : 'crit'); R.render(); }); }); };
  R.userName = id => { const u = R.userById(id) || (id && (S.usersSupprimes || []).find(x => x.id === id)); /* code supprimé : le nom reste affiché sur ses séances, notes et entrées du journal */ return u ? `${u.titre ? u.titre + ' ' : ''}${u.prenom ? u.prenom[0] + '. ' : ''}${u.nom || '—'}` : '—'; };
  R.initials = (p, n) => R.esc((((p || '')[0] || '') + ((n || '')[0] || '')).toUpperCase()); /* insérées dans du HTML */
  R.can = (mod, lvl) => { const u = R.user(); if (!u) return false; const p = (R.PERMS[u.role] || {})[mod] || '-'; if (lvl === 'w') return p === 'rw'; return p !== '-'; };
  R.patient = id => S.patients.find(p => p.id === id);
  R.proto = id => S.protocoles.find(p => p.id === id);
  /* nombre positif saisi (virgule décimale acceptée), sinon null : un texte invalide vaut « absent », jamais NaN */
  R.nombre = v => { const x = typeof v === 'number' ? v : Number(String(v == null ? '' : v).trim().replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
  R.imc = p => { const w = R.nombre((R.dernierPoids(p) || {}).poids) || R.nombre(p.poids), t = R.nombre(p.taille); return w && t ? (w / Math.pow(t / 100, 2)).toFixed(1) : '—'; };
  /* date par défaut d'un examen du bilan marqué fait : la date de saisie du dossier */
  R.dateBilanDefaut = p => (p && p.creeLe && p.creeLe <= R.today()) ? p.creeLe : R.today();
  /* poids initial et dernier poids mesuré en séance, côte à côte */
  R.poidsHTML = p => { const i = R.poidsInitial(p), d = R.dernierPoids(p), f = v => String(+v).replace('.', ','); if (!d && !i && !(+p.poids > 0)) return '— kg'; if (!d || !i) return `${f(d ? d.poids : (i || p.poids))} kg`; const ec = Math.round((d.poids - i) * 10) / 10; return `<span title="Poids à l’inclusion">initial ${f(i)} kg</span> · <span title="Dernier poids mesuré en séance"><b>dernier ${f(d.poids)} kg</b> <span class="muted">(${R.fmtDate(d.date)}${ec ? `, ${ec > 0 ? '+' : ''}${f(ec)} kg` : ''})</span></span>`; };
  R.uid = (pfx) => pfx + Math.random().toString(36).slice(2, 8);
  R.nomComplet = p => `${p.nom || '—'} ${p.prenom || '—'}`;
  R.ageTxt = ddn => { const a = R.age(ddn); return a === '—' ? '—' : a + ' ans'; };
  R.params = obj => R.esc(JSON.stringify(obj || {}));
  R.prochaineCure = p => p.cures.find(c => c.statut === 'reportee' || c.statut === 'manquee') || p.cures.find(c => c.statut === 'prevue') || null;
  R.derniereCure = p => [...p.cures].reverse().find(c => c.statut === 'realisee') || null;
  R.badge = (cls, txt) => `<span class="badge ${cls}"><i class="dot"></i>${R.esc(txt)}</span>`;
  R.statutPatientBadge = p => p.statut === 'suspendu' ? R.badge('crit', 'Suspendu') : p.statut === 'induction' ? R.badge('info', 'Induction') : p.statut === 'termine' ? R.badge('', 'Terminé') : R.badge('good', 'Entretien');
  R.statutCureBadge = c => { const t = R.today(); if (c.statut === 'realisee') return R.badge('good', 'Réalisée'); if (c.statut === 'manquee') return R.badge('crit', 'Manquée'); if (c.statut === 'reportee') return R.badge('warn', 'Reportée'); if (c.statut === 'annulee') return R.badge('', 'Annulée'); if (c.datePrevue < t) return R.badge('crit', 'En retard'); if (c.datePrevue === t) return R.badge('accent', 'Aujourd’hui'); return R.badge('', 'Prévue'); };
  R.statutSurvBadge = s => { const t = R.today(); if (s.statut === 'faite') return R.badge('good', 'Fait'); if (s.statut === 'annulee') return R.badge('', 'Annulé'); if (s.echeance < t) return R.badge('crit', `En retard (${R.diffDays(s.echeance, t)} j)`); if (s.echeance === t) return R.badge('accent', 'Aujourd’hui'); if (R.diffDays(t, s.echeance) <= 14) return R.badge('warn', `Dans ${R.diffDays(t, s.echeance)} j`); return R.badge('', 'Prévu'); };
  R.pathoBadge = p => `<span class="badge ${p.pathologie === 'MC' ? 'info' : 'accent'}">${R.esc(R.PATHOS[p.pathologie]?.court || p.pathologie)}</span>`;
  R.protoDeCure = (p, c) => R.proto(c.protocoleId || p.protocoleId);

  /* ---------- Semaine, cures, contrôles, rendez-vous ---------- */
  R.semaine = (lundi) => { lundi = lundi || R.semaineRef(); return { lundi, dimanche: R.addDays(lundi, 6), jours: [0, 1, 2, 3, 4, 5, 6].map(i => R.addDays(lundi, i)) }; };
  R.curesEntre = (a, b) => S.patients.flatMap(p => p.cures.filter(c => c.datePrevue >= a && c.datePrevue <= b && c.statut !== 'annulee').map(c => ({ cure: c, patient: p }))).sort((x, y) => (x.cure.datePrevue + (x.cure.heure || '99')).localeCompare(y.cure.datePrevue + (y.cure.heure || '99')));
  R.controlesEntre = (a, b) => S.patients.flatMap(p => p.surveillance.filter(s => s.mode === 'echeance' && s.statut !== 'annulee' && s.echeance >= a && s.echeance <= b).map(s => ({ surv: s, patient: p }))).sort((x, y) => x.surv.echeance.localeCompare(y.surv.echeance));
  R.rdvEntre = (a, b) => S.rdv.filter(r => r.date >= a && r.date <= b).sort((x, y) => (x.date + x.heure).localeCompare(y.date + y.heure));

  /* ---------- Capacité de l'hôpital de jour ---------- */
  const pad = n => String(n).padStart(2, '0');
  R.toMin = h => { const [a, b] = String(h || '00:00').split(':').map(Number); return a * 60 + (b || 0); };
  R.toH = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  R.hdj = () => S.settings.hdj;
  R.jourOuvert = d => R.hdj().jours.includes(R.parse(d).getDay());
  R.finSemaine = sem => sem.jours.filter(d => R.jourOuvert(d)).pop() || sem.jours[4]; /* dernier jour d'ouverture (samedi possible), vendredi si aucun */
  R.dureeSeance = (proto, cure) => (cure && cure.voie !== 'IV') ? 0 : (proto && proto.dureeSeanceMin != null ? proto.dureeSeanceMin : 180);
  /* séances IV d'une date : { deb, fin, fauteuil, patient, cure } ; exclude = { pid, n } ; extra = séances virtuelles */
  R.seances = (date, exclude, extra) => {
    const out = [];
    S.patients.forEach(p => p.cures.forEach(c => { if (c.datePrevue !== date || c.voie !== 'IV' || c.statut === 'annulee' || c.statut === 'reportee' || c.statut === 'manquee' || c._reserv) return; if (exclude && exclude.pid === p.id && exclude.n === c.n) return; const deb = R.toMin(c.heure || R.hdj().ouverture); out.push({ deb, fin: deb + R.dureeSeance(R.protoDeCure(p, c), c), fauteuil: c.fauteuil || 0, patient: p, cure: c }); }));
    (extra || []).filter(x => x.date === date).forEach(x => out.push({ deb: R.toMin(x.heure), fin: R.toMin(x.heure) + x.duree, fauteuil: x.fauteuil, patient: null, cure: null }));
    return out.sort((a, b) => a.deb - b.deb);
  };
  R.verifierCreneau = (date, heure, duree, exclude, extra, sj) => { /* sj : séances du jour déjà calculées (prochainCreneau) */
    const h = R.hdj(); if (!R.jourOuvert(date)) return { ok: false, motif: 'hôpital de jour fermé ce jour' };
    const deb = R.toMin(heure), fin = deb + duree;
    if (deb < R.toMin(h.ouverture) || fin > R.toMin(h.fermeture)) return { ok: false, motif: `hors horaires (${h.ouverture}–${h.fermeture}, séance de ${duree} min)` };
    const s = sj || R.seances(date, exclude, extra);
    if (s.length >= h.maxParJour) return { ok: false, motif: `journée complète (${h.maxParJour} séances)` };
    const chev = s.filter(x => x.deb < fin && deb < x.fin);
    if (chev.length >= h.fauteuils) return { ok: false, motif: `les ${h.fauteuils} fauteuils sont occupés à ${heure}` };
    const pris = new Set(chev.map(x => x.fauteuil)); let f = 1; while (pris.has(f)) f++;
    return { ok: true, fauteuil: Math.min(f, h.fauteuils), occupes: chev.length };
  };
  R.prochainCreneau = (date, duree, heureSouhaitee, exclude, extra) => {
    const h = R.hdj(); const pas = h.pas || 30;
    for (let i = 0; i < 90; i++) {
      const d = R.addDays(date, i); if (!R.jourOuvert(d)) continue; const sj = R.seances(d, exclude, extra);
      const ouv = R.toMin(h.ouverture), fer = R.toMin(h.fermeture); const hs = heureSouhaitee ? R.toMin(heureSouhaitee) : ouv; const mins = [];
      for (let m = hs; m + duree <= fer; m += pas) mins.push(m);
      for (let m = ouv; m < hs && m + duree <= fer; m += pas) mins.push(m);
      for (const m of mins) { const v = R.verifierCreneau(d, R.toH(m), duree, exclude, extra, sj); if (v.ok) return { date: d, heure: R.toH(m), fauteuil: v.fauteuil, decale: i > 0 }; }
    }
    return null;
  };
  /* Réserve un créneau pour chaque cure IV d'une liste (dans l'ordre), en tenant compte des cures déjà réservées de la liste */
  R.reserverCures = (cures, heureSouhaitee, extra) => {
    const virt = [...(extra || [])];
    cures.forEach(c => { c._reserv = true; });
    try { cures.forEach(c => {
      if (c.voie !== 'IV' || c.statut === 'annulee' || c.statut === 'realisee') { delete c._reserv; return; }
      const duree = R.dureeSeance(R.proto(c.protocoleId), c);
      const cr = R.prochainCreneau(c.datePrevue, duree, heureSouhaitee, null, virt);
      if (cr) { if (cr.date !== c.datePrevue) { c.dateTheorique = c.datePrevue; c.datePrevue = cr.date; c.decalee = true; } c.heure = cr.heure; c.fauteuil = cr.fauteuil; virt.push({ date: cr.date, heure: cr.heure, duree, fauteuil: cr.fauteuil }); }
      else { c.heure = heureSouhaitee || R.hdj().ouverture; c.fauteuil = 0; c.sansCreneau = true; }
      delete c._reserv;
    }); } finally { cures.forEach(c => { delete c._reserv; }); }
    return cures;
  };
  R.occupationJour = d => { const s = R.seances(d); const h = R.hdj(); let max = 0; s.forEach(x => { const n = s.filter(y => y.deb < x.fin && x.deb < y.fin).length; if (n > max) max = n; }); return { seances: s.length, max: h.maxParJour, fauteuilsMax: max, fauteuils: h.fauteuils, ouvert: R.jourOuvert(d) }; };

  /* ---------- Calendrier mensuel ---------- */
  R.calendrierMois = ({ mois, selection, compter, actionJour, actionNav }) => {
    const [y, m] = mois.split('-').map(Number); const premier = new Date(y, m - 1, 1); const nb = new Date(y, m, 0).getDate();
    const decal = (premier.getDay() + 6) % 7; const t = R.today(); const cells = [];
    for (let i = 0; i < decal; i++) cells.push('<div class="cal-cell vide"></div>');
    for (let d = 1; d <= nb; d++) {
      const iso = `${y}-${pad(m)}-${pad(d)}`; const c = compter(iso); const ferme = !R.jourOuvert(iso);
      cells.push(`<button type="button" class="cal-cell${iso === t ? ' today' : ''}${iso === selection ? ' sel' : ''}${ferme ? ' ferme' : ''}" data-action="${actionNav ? actionJour : 'calJour'}" data-date="${iso}"><span class="n">${d}</span><span class="dots">${c.seances ? `<i class="d-seance" title="${R.pluriel(c.seances, 'séance')}"></i><b>${c.seances}</b>` : ''}${c.controles ? `<i class="d-ctrl" title="${R.pluriel(c.controles, 'contrôle')}"></i>` : ''}${c.rdv ? `<i class="d-rdv" title="${c.rdv} rendez-vous"></i>` : ''}${c.plein ? '<span class="plein">plein</span>' : ''}</span></button>`);
    }
    const nomMois = premier.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); const nav = actionNav || 'calMois';
    const pk = R.ui.cal.picker; const pickerOpen = pk && pk.nav === nav; const pkYear = pickerOpen ? pk.annee : y;
    const picker = pickerOpen ? `<div class="cal-picker"><div class="row between mb8"><button type="button" class="btn sm" data-action="calPickerAnnee" data-delta="-1">${R.icon('chevL')}</button><b>${pkYear}</b><button type="button" class="btn sm" data-action="calPickerAnnee" data-delta="1">${R.icon('chevR')}</button></div><div class="cal-months">${Array.from({ length: 12 }, (_, i) => { const mm = `${pkYear}-${pad(i + 1)}`; return `<button type="button" class="btn sm${mm === mois ? ' primary' : ''}" data-action="${nav}" data-mois="${mm}">${new Date(pkYear, i, 1).toLocaleDateString('fr-FR', { month: 'short' })}</button>`; }).join('')}</div><div class="row mt8" style="justify-content:space-between"><span class="xs muted">Choisissez le mois, puis le jour dans la grille</span><button type="button" class="btn sm ghost" data-action="calPickerFermer">Fermer</button></div></div>` : '';
    return `<div class="cal"><div class="cal-head"><button type="button" class="btn sm" data-action="${nav}" data-delta="-1">${R.icon('chevL')}</button><button type="button" class="cal-title" data-action="calPicker" data-nav="${nav}" data-annee="${y}" title="Choisir le mois et l’année"><b style="text-transform:capitalize">${nomMois}</b> ${R.icon('chevD', 'ico')}</button><div class="row" style="gap:4px"><button type="button" class="btn sm ghost" data-action="${nav}" data-delta="0">Aujourd’hui</button><button type="button" class="btn sm" data-action="${nav}" data-delta="1">${R.icon('chevR')}</button></div></div>${picker}
      <div class="cal-grid">${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(j => `<div class="cal-dow">${j}</div>`).join('')}${cells.join('')}</div>
      <div class="legend" style="margin-top:10px"><span><i class="sw" style="background:var(--accent)"></i>Séance de perfusion</span><span><i class="sw" style="background:var(--info)"></i>Contrôle</span><span><i class="sw" style="background:var(--warn)"></i>Rendez-vous</span></div></div>`;
  };
  R.compterJour = (iso, patientId) => {
    const pats = patientId ? S.patients.filter(p => p.id === patientId) : S.patients;
    const seances = pats.reduce((n, p) => n + p.cures.filter(c => c.datePrevue === iso && c.statut !== 'annulee' && c.statut !== 'reportee' && c.statut !== 'manquee' && (c.voie === 'IV' || patientId)).length, 0);
    const controles = pats.reduce((n, p) => n + p.surveillance.filter(s => s.mode === 'echeance' && s.echeance === iso && s.statut !== 'annulee').length, 0);
    const rdv = S.rdv.filter(r => r.date === iso && (!patientId || r.patientId === patientId)).length;
    return { seances, controles, rdv, plein: !patientId && seances >= R.hdj().maxParJour };
  };
  /* même résultat que R.compterJour (sans patientId), mais l'index est construit une fois par rendu du calendrier du planning : compter: R.compteurJours() */
  R.compteurJours = () => { const m = {}; const g = d => m[d] = m[d] || { seances: 0, controles: 0, rdv: 0 }; const max = R.hdj().maxParJour;
    S.patients.forEach(p => { p.cures.forEach(c => { if (c.voie === 'IV' && c.statut !== 'annulee' && c.statut !== 'reportee' && c.statut !== 'manquee') g(c.datePrevue).seances++; }); p.surveillance.forEach(s => { if (s.mode === 'echeance' && s.statut !== 'annulee' && s.echeance) g(s.echeance).controles++; }); });
    S.rdv.forEach(r => { g(r.date).rdv++; });
    return iso => { const c = m[iso] || { seances: 0, controles: 0, rdv: 0 }; return { seances: c.seances, controles: c.controles, rdv: c.rdv, plein: c.seances >= max }; }; };

  /* ---------- Prolongation de la planification ---------- */
  R.prolonger = (p, mois) => {
    const pr0 = R.proto(p.protocoleId); if (!pr0 || !pr0.entretien) return 0;
    const cyc = p.cycleCourant || 1; const hist = (p.historiqueProtocoles || []).find(x => x.cycle === cyc) || {}; const pr = R.appliquerVariante(pr0, hist.variante || null); const curesCyc = p.cures.filter(c => (c.cycle || 1) === cyc && c.statut !== 'annulee');
    const derniere = curesCyc[curesCyc.length - 1]; const heure = (derniere || p.cures.filter(c => (c.cycle || 1) === cyc).slice(-1)[0] || {}).heure; /* dossier rouvert sans séance active : l'entretien repart de J0 ou de demain */
    let ref = curesCyc.filter(c => c.phase === 'Entretien').slice(-1)[0];
    if (!ref) { const d0 = R.doseEtape(pr, { dose: pr.entretien.dose, doseType: pr.entretien.doseType, texte: pr.entretien.texte }, p.poids, 'entretien'); ref = { voie: pr.entretien.voie, dose: d0.dose, doseTexte: d0.texte, flacons: d0.flacons, articleId: d0.articleId || pr.articleEntretienId || pr.articleId, heure }; } /* aucune séance d'entretien active : dose et voie d'entretien du protocole, jamais celles de l'induction */
    const inter = Math.max(7, +hist.intervalle || +pr.entretien.intervalleJours || 56); const t = R.today();
    const base = derniere && derniere.datePrevue > t ? derniere.datePrevue : t; const fin = R.addDays(base, Math.round((mois || 12) * 30.4)); const j0 = R.j0(p, cyc); const nouvelles = [];
    let debut = derniere ? R.addDays(derniere.datePrevue, inter) : (j0 > t ? j0 : t); if (debut <= t) debut = R.jourOuvre(R.addDays(t, 1)); /* un plan échu reprend demain, jamais dans le passé */
    for (let d = debut; d <= fin; d = R.addDays(d, inter)) { const dd = R.jourOuvre(d); nouvelles.push({ n: 0, cycle: cyc, protocoleId: pr.id, phase: 'Entretien', label: R.libelleJour(R.diffDays(j0, dd)), jour: R.diffDays(j0, dd), datePrevue: dd, voie: ref.voie, dose: ref.dose, doseTexte: ref.doseTexte, flacons: ref.flacons, articleId: ref.articleId, statut: 'prevue' }); }
    R.reserverCures(nouvelles, ref.heure); p.cures.push(...nouvelles); p.cures.sort((a, b) => a.datePrevue.localeCompare(b.datePrevue)); p.cures.forEach((c, i) => c.n = i + 1);
    /* contrôles périodiques selon le plan de surveillance du dossier */
    const cfg = p.planSurveillance || R.cfgDepuisPatient(p); const cle = s => s.id + (s.nom ? '|' + s.nom : ''); const dernier = {};
    p.surveillance.filter(s => s.echeance && s.statut !== 'annulee').forEach(s => { const k = cle(s); if (!dernier[k] || s.echeance > dernier[k]) dernier[k] = s.echeance; });
    R.genererSurveillanceCfg(cfg, j0, R.diffDays(j0, fin), cyc).filter(s => s.mode === 'echeance' && s.echeance > (dernier[cle(s)] || R.today()) && !R.bloqueParAnnulation(p, s)).forEach(s => p.surveillance.push(s)); R.alignerTdm(p);
    const h = (p.historiqueProtocoles || []).find(x => x.statut === 'en cours'); if (h && nouvelles.length) h.planifieJusqua = nouvelles[nouvelles.length - 1].label;
    return nouvelles.length;
  };
  let alertesCache = null; /* l'état de la sauvegarde sur disque fait partie de la clé : l'alerte « à réactiver » en dépend */
  R.alertes = () => { const k = [S.modifieLe || '', S.enregistreLe ? '' : 'x', S.derniereSauvegarde || '', R.today(), S.user, S.patients.length, R.fs.handle ? (R.fs.etat.actif ? 'fa' : 'fi') : 'f0', R.fs.etat.nom || '', R.fs.etat.erreur || '', R.fs.etat.plusRecent || '', Math.floor((R.ui.tailleBase || 0) / 100000), R.ui.bakPresent ? 'b' : ''].join('|'); if (alertesCache && alertesCache.k === k) return alertesCache.v; const v = R.alertesBrut(); alertesCache = { k, v }; return v; };
  R.finPlanification = p => { const c = p.cures.filter(x => x.statut === 'prevue'); return c.length ? c[c.length - 1].datePrevue : null; };
  R.conflitsCapacite = () => {
    /* un seul passage sur les séances, regroupées par jour (au lieu de R.seances pour chacun des 90 à 400 jours) ; mêmes filtres que R.seances + statut prévu */
    const out = [], t = R.today(), h = R.hdj(), parJour = {}; let derniere = t;
    S.patients.forEach(p => p.cures.forEach(c => { if (c.statut !== 'prevue') return; if (c.datePrevue > derniere) derniere = c.datePrevue; if (c.voie !== 'IV' || c._reserv || !/^\d{4}-\d{2}-\d{2}$/.test(c.datePrevue || '') || c.datePrevue < t) return; const deb = R.toMin(c.heure || h.ouverture); (parJour[c.datePrevue] = parJour[c.datePrevue] || []).push({ deb, fin: deb + R.dureeSeance(R.protoDeCure(p, c), c), cure: c }); }));
    const nJ = Math.min(400, Math.max(90, R.diffDays(t, derniere) + 1)), limite = R.addDays(t, nJ);
    Object.keys(parJour).filter(d => d < limite).sort().forEach(d => { const s = parJour[d]; if (!R.jourOuvert(d)) { out.push({ date: d, motif: `${R.pluriel(s.length, 'séance')} un jour de fermeture` }); return; } const trop = s.filter(x => (x.cure.fauteuil || 0) > h.fauteuils); if (trop.length) out.push({ date: d, motif: `${R.pluriel(trop.length, 'séance')} sur un fauteuil qui n’existe plus (n° > ${h.fauteuils})` }); if (s.length > h.maxParJour) { out.push({ date: d, motif: `${s.length} séances pour ${h.maxParJour} maximum` }); return; } let max = 0; s.forEach(x => { const n = s.filter(y => y.deb < x.fin && x.deb < y.fin).length; if (n > max) max = n; }); if (max > h.fauteuils) out.push({ date: d, motif: `${max} séances simultanées pour ${h.fauteuils} fauteuils` }); });
    return out;
  };

  /* ---------- Alertes ---------- */
  R.alertesBrut = () => {
    const out = [], t = R.today();
    R.conflitsCapacite().forEach(c => out.push({ sev: 'crit', t: `Capacité dépassée le ${R.fmtDate(c.date)}`, d: `${c.motif} — déplacez des séances ou ajustez la capacité`, go: ['planning', { date: c.date }] }));
    /* sauvegarde et stockage : visibles par TOUS les utilisateurs (IDE comprise) */
    const complet = R.can('equipe', 'w'), param = complet ? ['parametres', {}] : ['dashboard', {}], dossierFs = R.fs.etat.nom || 'sauvegardes';
    if (R.fs.etat.plusRecent) out.push({ sev: 'crit', t: 'Copie disque plus récente que la base locale : importez ryze-base.json', d: `ryze-base.json du dossier « ${dossierFs} » (enregistré le ${R.fmtDate(R.fs.etat.plusRecent.slice(0, 10))}) est plus récent que la base de ce navigateur : la sauvegarde sur disque est suspendue pour ne pas l’écraser. ${complet ? 'Paramètres → Importer un fichier → ryze-base.json → « Remplacer toute la base »' : 'Prévenez un accès complet (Paramètres → Importer un fichier)'}`, go: param });
    if (R.fs.etat.erreur) out.push({ sev: 'crit', t: 'Sauvegarde sur disque impossible', d: `${R.fs.etat.erreur} — vérifiez la clé USB ou le lecteur du dossier « ${dossierFs} » ; les données restent enregistrées dans ce navigateur`, go: param });
    if (R.fs.handle && !R.fs.etat.actif) out.push({ sev: 'warn', t: 'Sauvegarde automatique à réactiver', d: complet ? `Le dossier « ${dossierFs} » est connu mais l’autorisation d’y écrire doit être redonnée — Paramètres → Réactiver` : `Le dossier « ${dossierFs} » est connu mais l’autorisation d’y écrire doit être redonnée : déconnectez-vous, reconnectez-vous et acceptez la demande du navigateur`, go: param });
    if (R.ui.bakPresent && complet) out.push({ sev: 'warn', t: 'Copie de la base d’origine à traiter', d: 'La base qui n’avait pas pu être chargée est conservée dans ce navigateur et occupe le stockage : téléchargez-la, réimportez-la si besoin, puis supprimez-la — Paramètres → Sauvegarde des données', go: ['parametres', {}] });
    { const tb = R.ui.tailleBase || 0; if (tb > 3500000) out.push({ sev: tb > 4500000 ? 'crit' : 'warn', t: `Base volumineuse (${(tb / 1048576).toFixed(1).replace('.', ',')} Mo) : contactez le support pour passer au stockage étendu`, d: 'Le navigateur limite la base à environ 5 Mo : au-delà, plus aucune modification ne serait enregistrée. Exportez la base chaque jour en attendant.', go: param }); }
    if (R.can('equipe', 'w') && (S.derniereSauvegarde ? R.diffDays(S.derniereSauvegarde, t) > 7 : S.patients.some(p => p.creePar))) out.push({ sev: 'info', t: 'Sauvegarde recommandée', d: S.derniereSauvegarde ? `Dernier export le ${R.fmtDate(S.derniereSauvegarde)} — exportez la base depuis Paramètres` : 'Aucun export de la base encore réalisé — Paramètres → Exporter', go: ['parametres', {}] });
    S.patients.forEach(p => {
      { const tr = R.transition(p); if (tr) out.push(tr.etat === 'due' ? { sev: 'crit', t: `Transition vers le service adulte — ${R.nomComplet(p)}`, d: `${tr.age} ans révolus depuis le ${R.fmtDate(tr.date16)} : organiser le relais vers la gastro-entérologie adulte, puis clôturer le dossier avec le motif « Transition vers le service adulte »`, go: ['patient', { id: p.id }] } : { sev: 'warn', t: `Transition à préparer — ${R.nomComplet(p)}`, d: `16 ans le ${R.fmtDate(tr.date16)} (dans ${R.pluriel(tr.jours, 'jour')}) : préparer le relais vers le service adulte`, go: ['patient', { id: p.id }] }); }
      if (p.statut !== 'suspendu') { p.cures.filter(c => c.statut === 'prevue' && c.datePrevue < t && (c.voie === 'IV' || c.voie === 'SC')).forEach(c => out.push({ sev: 'crit', t: `Séance n°${c.n} non réalisée — ${R.nomComplet(p)}`, d: `${R.protoDeCure(p, c)?.dci} ${c.label} prévue le ${R.fmtDate(c.datePrevue)}`, go: ['patient', { id: p.id, tab: 'plan' }] })); /* perfusions IV et injections SC : faites à l'hôpital de jour (pas d'injection à domicile) */
        const oral = p.cures.filter(c => c.statut === 'prevue' && c.datePrevue < t && c.voie !== 'IV' && c.voie !== 'SC'); if (oral.length) out.push({ sev: 'info', t: `${R.pluriel(oral.length, 'traitement oral', 'traitements oraux')} à confirmer — ${R.nomComplet(p)}`, d: `${R.protoDeCure(p, oral[0])?.dci} ${oral[0].label} du ${R.fmtDate(oral[0].datePrevue)}${oral.length > 1 ? ' et suivants' : ''} : renouvellement à cocher « Fait » après vérification avec le patient`, go: ['patient', { id: p.id, tab: 'plan' }] }); }
      p.cures.filter(c => (c.statut === 'reportee' || c.statut === 'manquee') && !c.parSuspension).forEach(c => out.push({ sev: 'warn', t: `${c.statut === 'manquee' ? 'Séance manquée' : 'Séance'} à replanifier — ${R.nomComplet(p)}`, d: `${c.label} · ${c.motif || ''}`, go: ['patient', { id: p.id, tab: 'plan' }] }));
      p.cures.filter(c => c.sansCreneau && c.statut === 'prevue').forEach(c => out.push({ sev: 'warn', t: `Aucun créneau trouvé — ${R.nomComplet(p)}`, d: `Séance ${c.label} du ${R.fmtDate(c.datePrevue)} : capacité dépassée, à replacer manuellement`, go: ['patient', { id: p.id, tab: 'plan' }] }));
      p.surveillance.filter(s => s.statut === 'prevue' && s.echeance && s.echeance < t).forEach(s => out.push({ sev: 'warn', t: `Contrôle en retard — ${R.nomComplet(p)}`, d: `${s.label} · échéance ${R.fmtDate(s.echeance)}`, go: ['patient', { id: p.id, tab: 'surveillance' }] }));
      /* dépistage avant la 1re séance : induction, ou entretien direct pas encore commencé */
      if (p.statut === 'induction' || (p.statut === 'entretien' && !p.cures.some(c => c.statut === 'realisee'))) { const manq = p.bilan.filter(b => R.bilanEnCours(b) && ['igra', 'rxt', 'vhb'].includes(b.id)); if (manq.length) out.push({ sev: 'warn', t: `Bilan pré-biothérapie incomplet — ${R.nomComplet(p)}`, d: manq.map(b => R.BILAN_PRE.find(x => x.id === b.id)?.label.split(' (')[0] + (b.date ? ' (' + R.bilanDemandeTxt(b) + ')' : '')).join(' · '), go: ['patient', { id: p.id, tab: 'bilans' }] }); }
      if (p.statut === 'suspendu') out.push({ sev: 'info', t: `Traitement suspendu — ${R.nomComplet(p)}`, d: p.motifSuspension, go: ['patient', { id: p.id }] });
      if (p.statut !== 'termine' && p.statut !== 'suspendu') { const fin = R.finPlanification(p); if (!fin || R.diffDays(t, fin) < 60) out.push({ sev: 'warn', t: `Planification à prolonger — ${R.nomComplet(p)}`, d: fin ? `Dernière séance planifiée le ${R.fmtDate(fin)}` : 'Aucune séance planifiée', go: ['patient', { id: p.id, tab: 'plan' }] }); }
    });
    const rank = { crit: 0, warn: 1, info: 2 };
    return out.sort((a, b) => rank[a.sev] - rank[b.sev]);
  };
  document.documentElement.lang = 'fr';


  /* ---------- Icônes ---------- */
  const ICONS = {
    dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    plus: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
    proto: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>',
    team: '<path d="M12 2l7 4v6c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    print: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>', chevL: '<polyline points="15 18 9 12 15 6"/>', chevR: '<polyline points="9 18 15 12 9 6"/>', chevD: '<polyline points="6 9 12 15 18 9"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    drop: '<path d="M12 2.7s-6 6.3-6 10.3a6 6 0 0 0 12 0c0-4-6-10.3-6-10.3z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    swap: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    lab: '<path d="M9 3h6"/><path d="M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/>'
  };
  R.icon = (n, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  /* ---------- Sélecteur de patient avec recherche (pour les formulaires) ---------- */
  R.patientPicker = (name, selId) => { const p = selId ? R.patient(selId) : null; return `<div class="picker"><input type="text" class="picker-input" placeholder="Tapez un nom, un prénom ou un n° de dossier…" data-input="pickPatient" data-target="${name}" value="${p ? R.esc(R.nomComplet(p) + ' — ' + p.ipp) : ''}" autocomplete="off"><input type="hidden" name="${name}" value="${R.esc(selId || '')}"><div class="picker-results"></div></div>`; };
  /* numéro automatique d’un nouveau dossier : « HDJ-AAAA-0001 » (les IPP déjà enregistrés, dont les anciens « RZ-… », ne sont jamais réécrits) */ R.numeroDossier = () => { const y = R.today().slice(0, 4); let n = S.patients.filter(p => String(p.ipp).startsWith('HDJ-' + y)).length + 1; let code; do { code = `HDJ-${y}-${String(n).padStart(4, '0')}`; n++; } while (S.patients.some(p => p.ipp === code)); return code; };
  R.noteLigne = n => `<div class="when">${R.fmtDateLong(n.date)}${n.heure ? ' à ' + R.esc(n.heure) : ''} · <b>${R.esc(R.userName(n.par))}</b>${(() => { const a = R.userById(n.par) || (S.usersSupprimes || []).find(x => x.id === n.par); return a && a.fonction ? ` <span class="muted">(${R.esc(a.fonction)})</span>` : ''; })()}${n.modifieLe ? ` <span class="muted">· modifiée le ${R.fmtDate(n.modifieLe)}${n.modifiePar ? ' par ' + R.esc(R.userName(n.modifiePar)) : ''}</span>` : ''}</div>`;

  /* ---------- Modale, toast ---------- */
  /* menus « ⋯ » (details.menu) : un seul ouvert à la fois, fermés à l'ouverture d'une fenêtre, au clic ailleurs et par Échap */
  R.fermerMenus = sauf => { document.querySelectorAll('details.menu[open]').forEach(d => { if (d !== sauf) d.removeAttribute('open'); }); };
  R.modal = ({ title, body, foot, wide, form }) => {
    R.fermerMenus();
    if (!document.querySelector('#modal-root .modal')) { R.ui.modalSale = false; R.ui.focusAvant = document.activeElement; }
    document.getElementById('modal-root').innerHTML = `<div class="modal-overlay"><form class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-titre" ${form ? `data-form="${form}"` : ''}>
      <div class="modal-head"><h3 id="modal-titre">${title}</h3><button type="button" class="x-btn" data-action="closeModal" aria-label="Fermer">${R.icon('x')}</button></div>
      <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</form></div>`;
    R.pliables(document.getElementById('modal-root')); R.accessibilite(document.getElementById('modal-root'));
    const first = document.querySelector('#modal-root input:not([readonly]):not([type=hidden]), #modal-root select, #modal-root textarea') || document.querySelector('#modal-root .x-btn'); /* sans champ (confirmation) : focus sur « Fermer », jamais sur l'action */ if (first) first.focus();
  };
  /* plan d'un import « en ajout » : un dossier du fichier est déjà présent s'il a le même identifiant, le même n° de dossier, ou le même nom + prénom + date de naissance ; ignoré si un protocole qu'il référence (actuel, séances, cycles antérieurs, instantané) n'existe pas ici */
  R.planImportAjout = s => {
    const nt = R.normTexte; const meme = (p, q) => p.id === q.id ? 'même identifiant' : (q.ipp && String(p.ipp || '').trim() === String(q.ipp).trim()) ? ((nt(p.nom) === nt(q.nom) && nt(p.prenom) === nt(q.prenom)) ? 'même n° de dossier' : 'conflit : n° de dossier ' + R.esc(String(q.ipp)) + ' déjà attribué à ' + R.esc(R.nomComplet(p))) : (nt(p.nom) && nt(p.nom) === nt(q.nom) && nt(p.prenom) === nt(q.prenom) && (p.ddn || '') === (q.ddn || '')) ? 'même nom, prénom et date de naissance' : '';
    const ajouts = [], presents = [], ignores = [];
    (s.patients || []).forEach(q => {
      let motif = ''; for (const p of S.patients) { motif = meme(p, q); if (motif) break; }
      if (motif) { (/^conflit/.test(motif) ? ignores : presents).push({ q, motif }); return; }
      if (ajouts.some(x => meme(x.q, q))) { ignores.push({ q, motif: 'en double dans le fichier' }); return; }
      const manque = [...new Set([q.protocoleId, ...(q.cures || []).map(c => c && c.protocoleId), ...(q.curesRetro || []).map(c => c && c.protocoleId), ...(q.historiqueProtocoles || []).map(x => x && x.protocoleId), q.protocoleSnapshot && q.protocoleSnapshot.protocoleId].filter(Boolean))].filter(id => !R.proto(id)); /* mêmes références que protoSupprimer : aucune référence orpheline importée */
      if (!q.protocoleId || manque.length) { ignores.push({ q, motif: `protocole${manque.length > 1 ? 's' : ''} « ${R.esc((manque.length ? manque : ['—']).join(', '))} » absent${manque.length > 1 ? 's' : ''} de cette base` }); return; }
      ajouts.push({ q, medecinRemplace: !!q.medecinId && !S.users.some(u => u.id === q.medecinId) });
    });
    const ids = new Set(ajouts.map(x => x.q.id)); const cle = r => [r.date, r.heure, r.patientId, r.type].join('|'); const deja = new Set((S.rdv || []).map(cle));
    const rdv = (s.rdv || []).filter(r => { if (!r || !ids.has(r.patientId) || deja.has(cle(r))) return false; deja.add(cle(r)); return true; }); /* rendez-vous en double dans le fichier : ajouté une seule fois */
    return { ajouts, presents, ignores, rdv };
  };
  R.closeModal = () => { const ouverte = !!document.querySelector('#modal-root .modal'); document.getElementById('modal-root').innerHTML = ''; R.ui.modalSale = false; if (ouverte && R.ui.focusAvant && document.contains(R.ui.focusAvant)) { try { R.ui.focusAvant.focus(); } catch (e) {} } R.ui.focusAvant = null; };
  /* Échap ou clic à côté : si une saisie est en cours, il faut confirmer par un second geste */
  R.fermerModalDemande = () => { if (!document.querySelector('#modal-root .modal')) return; if (R.ui.modalSale && !(R.ui.confirmFermeture && Date.now() - R.ui.confirmFermeture < 4000)) { R.ui.confirmFermeture = Date.now(); R.toast('Saisie en cours : recommencez (Échap ou clic à côté) pour fermer sans enregistrer', 'warn'); return; } R.ui.confirmFermeture = 0; R.closeModal(); };
  /* Accès clavier et étiquettes : lignes cliquables focalisables, libellés reliés à leur champ */
  R.accessibilite = root => { root = root || document.getElementById('app'); if (!root) return; root.querySelectorAll('[data-go]:not(button):not(a):not(input):not(select):not(textarea):not([tabindex]), [data-action]:not(button):not(a):not(input):not(select):not(textarea):not(h2):not(h3):not(label):not([tabindex])').forEach(el => { el.tabIndex = 0; el.setAttribute('role', el.dataset.go ? 'link' : 'button'); }); root.querySelectorAll('.field').forEach(f => { const lab = f.querySelector(':scope > label'); const ctl = f.querySelector(':scope > input:not([type=hidden]), :scope > select, :scope > textarea'); if (lab && ctl && !lab.htmlFor) { if (!ctl.id) ctl.id = 'c-' + Math.random().toString(36).slice(2, 9); lab.htmlFor = ctl.id; } }); };
  /* Toute carte avec un titre peut être réduite (clic sur le titre ou le chevron) ; l'état est mémorisé par page et par titre */
  R.pliables = root => {
    root = root || document.getElementById('app'); if (!root) return; const page = (S.route && S.route.page) || '';
    root.querySelectorAll('.card, .cycle-card').forEach(card => {
      if (card.closest('.carnet-wrap') || card.closest('.login-wrap') || card.dataset.fixe) return;
      const head = card.querySelector(':scope > .card-head, :scope > .row.between'); if (!head) return; const h = head.querySelector('h2, h3'); if (!h || head.querySelector('.plier')) return;
      if (!card.querySelector(':scope > .card-body, :scope > .card-foot, :scope > .dl, :scope > form, :scope > .tbl-wrap')) return;
      const key = page + '|' + h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60); const ferme = !!R.ui.plies[key];
      card.classList.toggle('plie', ferme);
      h.classList.add('pli-titre'); h.dataset.action = 'plier'; h.dataset.key = key; h.title = ferme ? 'Cliquer pour développer' : 'Cliquer pour réduire';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'plier'; b.dataset.action = 'plier'; b.dataset.key = key; b.setAttribute('aria-label', ferme ? 'Développer' : 'Réduire'); b.setAttribute('aria-expanded', ferme ? 'false' : 'true'); b.innerHTML = R.icon('chevD'); head.appendChild(b);
    });
  };
  R.actions.plier = el => { const k = el.dataset.key; if (R.ui.plies[k]) delete R.ui.plies[k]; else R.ui.plies[k] = 1; R.saveUi(); const card = el.closest('.card, .cycle-card'); if (card) { card.classList.toggle('plie', !!R.ui.plies[k]); const f = !!R.ui.plies[k]; card.querySelectorAll('.plier, .pli-titre').forEach(x => { x.title = f ? 'Cliquer pour développer' : 'Cliquer pour réduire'; if (x.classList.contains('plier')) { x.setAttribute('aria-label', f ? 'Développer' : 'Réduire'); x.setAttribute('aria-expanded', f ? 'false' : 'true'); } }); } };
  R.toast = (msg, type) => { if (type === 'good' && R.ui.conflitLe && Date.now() - R.ui.conflitLe < 2500) return; /* action refusée par la garde multi-onglets : aucun message de succès (même différé) */ const root = document.getElementById('toast-root'); const el = document.createElement('div'); el.className = 'toast ' + (type || ''); el.textContent = msg; root.appendChild(el); setTimeout(() => el.remove(), 4200); };
  R.confirmer = (titre, texte, action, params) => R.modal({ title: titre, body: `<p style="margin:0">${texte}</p>`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="button" class="btn primary" data-action="${action}" data-params='${R.params(params)}'>Confirmer</button>` });

  /* ---------- Graphique en colonnes ---------- */
  function topRect(x, y, w, h, r) { r = Math.min(r, w / 2, h); return `M${x},${y + h} V${y + r} a${r},${r} 0 0 1 ${r},-${r} H${x + w - r} a${r},${r} 0 0 1 ${r},${r} V${y + h} Z`; }
  R.columnChart = ({ labels, series, height }) => {
    const W = 680, H = height || 230, padL = 30, padR = 6, padT = 14, padB = 24, n = labels.length;
    const totals = labels.map((_, i) => series.reduce((a, s) => a + (s.values[i] || 0), 0));
    const max = Math.max(1, ...totals); const step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : 10; const yMax = Math.ceil(max / step) * step;
    const plotW = W - padL - padR, plotH = H - padT - padB, band = plotW / n, bw = Math.min(24, band * 0.62);
    const y = v => padT + plotH - (v / yMax) * plotH;
    let g = ''; for (let v = 0; v <= yMax; v += step) g += `<line class="grid-line" x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${padL - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${v}</text>`;
    let bars = ''; const iMax = totals.indexOf(Math.max(...totals));
    labels.forEach((lab, i) => {
      let acc = 0; const x = padL + band * i + (band - bw) / 2;
      series.forEach(s => { const v = s.values[i] || 0; if (!v) return; const yTop = y(acc + v), yBot = y(acc) - (acc ? 2 : 0); const h = Math.max(0.5, yBot - yTop); const last = acc + v === totals[i]; const tip = `${R.esc(lab)} · ${R.esc(s.name)} : ${v} (total ${totals[i]})`; bars += last ? `<path class="bar" d="${topRect(x, yTop, bw, h, 4)}" fill="${s.color}" data-tip="${tip}"/>` : `<rect class="bar" x="${x}" y="${yTop}" width="${bw}" height="${h}" fill="${s.color}" data-tip="${tip}"/>`; acc += v; });
      bars += `<text x="${x + bw / 2}" y="${H - 7}" text-anchor="middle">${R.esc(lab)}</text>`;
      if (totals[i] && (i === n - 1 || i === iMax)) bars += `<text x="${x + bw / 2}" y="${(y(totals[i]) - 5).toFixed(1)}" text-anchor="middle" style="fill:var(--ink-2);font-weight:600">${totals[i]}</text>`;
    });
    const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><i class="sw" style="background:${s.color}"></i>${R.esc(s.name)}</span>`).join('')}</div>` : '';
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Séances réalisées par mois">${g}<line class="axis" x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}"/>${bars}</svg>${legend}</div>`;
  };
  R.curesParMois = () => {
    const mois = []; const d = new Date(); for (let i = 11; i >= 0; i--) { const m = new Date(d.getFullYear(), d.getMonth() - i, 1); mois.push(R.iso(m).slice(0, 7)); }
    const series = [{ key: 'Infliximab', name: 'Infliximab', color: 'var(--s1)' }, { key: 'Vedolizumab', name: 'Vedolizumab', color: 'var(--s2)' }, { key: 'Ustekinumab', name: 'Ustekinumab', color: 'var(--s3)' }, { key: 'autres', name: 'Autres', color: 'var(--s4)' }];
    series.forEach(s => s.values = mois.map(() => 0));
    S.patients.forEach(p => p.cures.filter(c => c.statut === 'realisee' && c.voie === 'IV').forEach(c => { const i = mois.indexOf((c.dateReelle || c.datePrevue).slice(0, 7)); if (i < 0) return; const dci = (R.protoDeCure(p, c)?.dci || '').split(' ')[0]; (series.find(x => x.key === dci) || series[3]).values[i]++; }));
    return { labels: mois.map(m => R.fmtMois(m + '-01')), series };
  };

  /* ---------- Navigation et rendu ---------- */
  const NAV = [
    { id: 'dashboard', label: 'Tableau de bord', icon: 'dash', mod: 'dashboard' },
    { id: 'planning', label: 'Planning HDJ', icon: 'cal', mod: 'planning' },
    { id: 'patients', label: 'Patients', icon: 'users', mod: 'patients' },
    { id: 'nouveau', label: 'Nouveau dossier', icon: 'plus', mod: 'dossier', w: true },
    { id: 'protocoles', label: 'Protocoles', icon: 'proto', mod: 'protocoles' },
    { id: 'activite', label: 'Activité & rapports', icon: 'chart', mod: 'dashboard' },
    { id: 'equipe', label: 'Équipe & codes', icon: 'team', mod: 'equipe' }
  ];
  R.saveUi = () => { try { localStorage.setItem('ryze-hdj-ui', JSON.stringify({ plies: R.ui.plies || {}, route: S.route })); } catch (e) {} };
  R.go = (page, params) => { R.closeModal(); S.route = { page, params: params || {} }; R.saveUi(); R.render(); window.scrollTo(0, 0); };
  R.render = () => {
    try { R.appliquerImpression(); rendre(); R.pliables(); R.accessibilite(); } catch (e) {
      console.error('Rendu impossible', e);
      /* on ne supprime jamais les données : on propose de revenir à l'accueil ou d'exporter la base */
      document.getElementById('app').innerHTML = `<div class="login-wrap"><div class="card" style="max-width:520px;margin:40px auto"><div class="card-head"><h2>Erreur d’affichage</h2></div><div class="card-body"><p class="small">Cette page n’a pas pu être affichée. Vos données sont conservées.</p><pre class="small muted" style="white-space:pre-wrap">${R.esc(e && e.message || e)}</pre><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn primary" data-action="secoursAccueil">Revenir à l’accueil</button>${R.can('equipe', 'w') ? '<button type="button" class="btn" data-action="exporterBase">Exporter / télécharger la base</button><button type="button" class="btn" data-action="importerBase">Importer un fichier</button>' : !S.user ? '<button type="button" class="btn" data-action="secoursTelecharger">Télécharger la base</button>' : ''}<button type="button" class="btn ghost" data-action="secoursRecharger">Recharger la page</button></div>${R.can('equipe', 'w') ? '<p class="small muted" style="margin:10px 0 0">Si l’erreur persiste : exportez la base, puis importez une sauvegarde récente (« Remplacer toute la base » : une copie de sécurité de la base actuelle est faite avant).</p>' : ''}</div></div></div>`;
    }
  };
  function rendre() {
    const bd = document.getElementById('rail-backdrop'); if (bd) bd.remove(); /* le menu est reconstruit fermé */
    const app = document.getElementById('app');
    const uc = S.user ? R.userById(S.user) : null;
    if (!uc || uc.actif === false) { if (S.user) R.session(null); /* l'utilisateur n'est plus écrit dans la base : rien à enregistrer */ app.innerHTML = loginView(); return; }
    let page = R.pages[S.route.page] ? S.route.page : 'dashboard';
    const item = NAV.find(i => i.id === page);
    if ((item && !R.can(item.mod, item.w ? 'w' : 'r')) || (page === 'parametres' && !R.can('equipe', 'w'))) { page = 'dashboard'; S.route = { page, params: {} }; }
    const pg = R.pages[page]; const alertes = R.alertes(); const nCrit = alertes.filter(a => a.sev === 'crit').length; const u = R.user(); const sem = R.semaine();
    app.innerHTML = `<div class="shell">
      <aside class="rail" id="rail">
        <div class="brand"><div class="brand-mark">HDJ</div><div><b>HDJ</b><span>Biothérapies · Hôpital de jour</span></div></div>
        <nav class="nav"><div style="height:8px"></div>${NAV.filter(i => R.can(i.mod, i.w ? 'w' : 'r')).map(i => `<button class="nav-item${(page === i.id || (i.id === 'patients' && (page === 'patient' || page === 'carnet' || page === 'carnetPatient' || page === 'compteRendu' || page === 'impression' || page === 'changement')) || (i.id === 'planning' && page === 'feuillePlanning')) ? ' active' : ''}" data-go="${i.id}">${R.icon(i.icon)}<span>${i.label}</span>${i.id === 'dashboard' && nCrit ? `<span class="count">${nCrit}</span>` : ''}</button>`).join('')}</nav>
        <div class="rail-foot">${(() => { const e = R.etab(); return [e.service, e.hdj].filter(Boolean).map(R.esc).join('<br>'); })()}</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="menu-btn" data-action="toggleRail" aria-label="Menu">${R.icon('menu')}</button>
          <div class="search">${R.icon('search')}<input type="search" id="global-search" placeholder="Rechercher un patient (nom, IPP)…" data-input="globalSearch" autocomplete="off"><div id="search-results"></div></div>
          <span class="week-chip">Semaine du ${R.fmtDate(sem.lundi, { day: 'numeric', month: 'short' })} au ${R.fmtDate(R.finSemaine(sem), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <div class="user-chip"><div class="who"><b>${R.esc(R.userName(u.id))}</b><span>${R.esc((R.ROLES[u.role] || R.ROLES.hdj).label)} · ${R.esc(u.fonction)}</span></div><div class="avatar">${R.initials(u.prenom, u.nom)}</div>${R.can('equipe', 'w') ? `<button class="btn sm ghost" data-go="parametres" title="Paramètres et capacité de l’HDJ">${R.icon('cog')}</button>` : ''}<button class="btn sm ghost" data-action="logout" title="Se déconnecter">${R.icon('logout')}</button></div>
        </header>
        <main class="content">${pg.render(S.route.params)}</main>
      </div></div>`;
  }

  /* identité de l'établissement sur l'écran de connexion : logo (s'il existe) et noms des réglages */
  R.etabConnexionHTML = () => { const e = R.etab(); const lignes = [e.etablissement, e.hopital, e.service, e.unite, e.hdj].filter(Boolean); return `<div class="login-etab">${e.logo ? R.logoHTML('login-logo') : ''}<p>${lignes.map((l, i) => i === 0 ? `<b>${R.esc(l)}</b>` : R.esc(l)).join('<br>')}</p></div>`; };
  function loginView() {
    const actifs = S.users.filter(u => u.actif);
    /* base illisible : « base neuve » possible seulement après le téléchargement des données (ou la confirmation « j'ai téléchargé ») ; copie .bak encore présente : encadré gardé à chaque connexion */
    const bakOk = !!(R.ui.bakTelecharge || R.ui.bakConfirme);
    return `<div class="login"><div class="login-box">${R.ui.baseIllisible ? `<div class="callout crit mb16"><b>Vos données précédentes n’ont pas pu être chargées</b> — ${R.esc(R.ui.baseIllisible)}. ${R.ui.baseIllisibleAccepte ? 'Vous travaillez sur une base neuve ; vos données d’origine restent dans la copie de ce navigateur.' : `Elles n’ont pas été modifiées. ${R.ui.copieOk ? 'Une copie a aussi été mise de côté dans ce navigateur.' : 'Aucune copie supplémentaire n’a pu être faite (espace plein) : téléchargez-les maintenant.'}`}<div class="row mt8" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn sm primary" data-action="telechargerBak">Télécharger mes données${R.ui.bakTelecharge ? ' (téléchargées)' : ''}</button>${R.ui.baseIllisibleAccepte ? '' : `<button type="button" class="btn sm danger" data-action="baseNeuve"${bakOk ? '' : ' disabled title="Téléchargez d’abord vos données"'}>Continuer avec une base neuve</button>`}</div>${R.ui.baseIllisibleAccepte || R.ui.bakTelecharge ? '' : `<label class="row small mt8" style="gap:6px;cursor:pointer;flex-wrap:nowrap"><input type="checkbox" data-change="bakConfirme"${R.ui.bakConfirme ? ' checked' : ''}><span>J’ai déjà téléchargé ou mis de côté ces données</span></label>`}<div class="small mt8">Importez ensuite le fichier depuis Paramètres, une fois l’application mise à jour.</div></div>` : R.ui.bakPresent ? `<div class="callout warn mb16"><b>Copie de vos données d’origine conservée dans ce navigateur</b> (base qui n’avait pas pu être chargée).<div class="row mt8" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn sm primary" data-action="telechargerBak">Télécharger mes données (base d’origine)</button></div><div class="small mt8">Importez ce fichier depuis Paramètres (« Remplacer toute la base ») une fois l’application mise à jour ; la copie peut ensuite être supprimée dans Paramètres → Sauvegarde des données.</div></div>` : ''}
      <div class="login-left">
        <div class="brand" style="padding:0"><div class="brand-mark">HDJ</div><div><b>HDJ</b><span>Suivi biothérapique</span></div></div>
        <h1>Gestion des biothérapies en hôpital de jour</h1>
        ${R.etabConnexionHTML()}
        <ul class="feature-list">
          <li>${R.icon('check')}<span>Dossier patient et protocole par cycles, doses calculées au poids, historique des changements.</span></li>
          <li>${R.icon('check')}<span>Planning des fauteuils sans double réservation, calendrier mensuel navigable.</span></li>
          <li>${R.icon('check')}<span>Séances et contrôles dans une seule planification, marqués réalisés avec notes.</span></li>
          <li>${R.icon('check')}<span>Carnet de suivi imprimable pour chaque patient.</span></li>
        </ul>
        ${(() => { const c = S.codeNeuf && (S.users || []).some(x => x.actif && x.role === 'complet' && x.code === S.codeNeuf) ? S.codeNeuf : null; return c ? `<div class="demo-note">Base vide : nouveau code d’accès complet <b class="mono">${R.esc(c)}</b> — notez-le, il n’est plus affiché après la première connexion.</div>` : ''; })()}
        ${S.dirty || R.ui.baseIllisible ? '' : `<div class="demo-note">${S.vide ? 'Base vide : aucun patient. ' : 'Prototype de démonstration — patients et effectifs fictifs. '}<button type="button" class="btn sm ghost" data-action="${S.vide ? 'resetDemo' : 'viderDemoConfirm'}">${S.vide ? 'Recharger la démonstration' : 'Démarrer avec une base vide'}</button></div>`}
      </div>
      <div class="login-right">
        <form data-form="loginCode" class="stack">
          <div class="caps">Connexion</div>
          <div class="field"><label for="login-code">Code d’accès personnel</label><input type="text" id="login-code" name="code" class="mono" style="font-size:18px;letter-spacing:.12em;text-transform:uppercase" placeholder="ex. ABC234" autocomplete="off" autofocus></div>
          <button type="submit" class="btn primary" style="justify-content:center">Entrer</button>
        </form>
        ${S.dirty || illisibleBloque() ? '' : `<div class="subtle mt24"><div class="caps mb8">Codes de démonstration (cliquer pour entrer)</div>
          <div class="stack" style="gap:6px">${actifs.map(u => `<div class="row between small" style="flex-wrap:nowrap"><span class="grow" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${R.esc(R.userName(u.id))} <span class="muted">· ${R.esc(u.fonction)}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap"><span class="badge ${u.role === 'complet' ? 'accent' : ''}">${(R.ROLES[u.role] || R.ROLES.hdj).court}</span><button type="button" class="tag" data-action="loginFill" data-code="${R.esc(u.code)}" style="cursor:pointer">${R.esc(u.code)}</button></span></div>`).join('')}</div>
          <p class="xs muted" style="margin:10px 0 0">Les codes sont créés dans Équipe & codes par un accès complet. Cette liste disparaît dès que la base contient des données réelles.</p></div>`}
      </div></div></div>`;
  }

  /* ---------- Tableau de bord ---------- */
  R.pages.dashboard = {
    render() {
      const sem = R.semaine(), t = R.today();
      const actifs = S.patients.filter(p => p.statut !== 'termine');
      const curesSem = R.curesEntre(sem.lundi, sem.dimanche); const iv = curesSem.filter(x => x.cure.voie === 'IV');
      const faites = iv.filter(x => x.cure.statut === 'realisee').length;
      const ctrl = R.controlesEntre(sem.lundi, sem.dimanche); const rdv = R.rdvEntre(sem.lundi, sem.dimanche);
      const alertes = R.alertes(); const retards = S.patients.filter(p => p.statut !== 'suspendu').reduce((n, p) => n + p.cures.filter(c => c.statut === 'prevue' && c.datePrevue < t && c.voie === 'IV').length, 0) + S.patients.reduce((n, p) => n + p.surveillance.filter(s => s.statut === 'prevue' && s.echeance && s.echeance < t).length, 0);
      const chart = R.curesParMois();
      return `
      <div class="page-head"><div><h1>Tableau de bord</h1><p>${R.esc(R.etab().hdj)} · semaine du ${R.fmtDateLong(sem.lundi)} au ${R.fmtDateLong(R.finSemaine(sem))}</p></div>
        <div class="page-actions">${R.can('dossier', 'w') ? `<button class="btn primary" data-go="nouveau">${R.icon('plus')}Nouveau dossier</button>` : ''}<button class="btn" data-go="planning">${R.icon('cal')}Planning</button></div></div>
      <div class="kpis">
        <button class="kpi" data-go="patients"><div class="label">Patients suivis</div><div class="value">${actifs.length}<small>${actifs.filter(p => p.statut === 'induction').length} en induction</small></div><div class="sub">${R.pluriel(S.patients.filter(p => p.statut === 'suspendu').length, 'traitement suspendu', 'traitements suspendus')}</div></button>
        <button class="kpi" data-go="planning"><div class="label">Séances de perfusion cette semaine</div><div class="value">${iv.length}<small>${faites} réalisée${faites > 1 ? 's' : ''}</small></div><div class="sub">${R.hdj().fauteuils} fauteuils · ${R.hdj().maxParJour} séances max/jour</div></button>
        <button class="kpi" data-go="planning"><div class="label">Contrôles et rendez-vous</div><div class="value">${ctrl.length + rdv.length}</div><div class="sub">${R.pluriel(ctrl.length, 'contrôle')} · ${rdv.length} rendez-vous cette semaine</div></button>
        <button class="kpi${retards ? ' attention' : ''}" data-go="patients"><div class="label">Retards</div><div class="value">${retards}</div><div class="sub">séances non réalisées et contrôles dépassés</div></button>
      </div>
      ${(() => { const jour = R.jourOuvert(t) ? t : null; const sIV = R.curesEntre(t, t); const sCtrl = R.controlesEntre(t, t); const rdvJ = R.rdvEntre(t, t); const rows = [...sIV.map(x => ({ h: x.cure.heure || (x.cure.voie !== 'IV' ? x.cure.voie : '—'), sort: x.cure.heure || '98', badge: '<span class="badge type-seance" style="padding:1px 7px">Séance</span>', t: R.nomComplet(x.patient), reac: R.reactionBadge(x.patient, true), d: `${R.protoDeCure(x.patient, x.cure)?.dci} ${x.cure.label} · ${x.cure.doseTexte}${x.cure.voie === 'IV' ? ' · fauteuil ' + (x.cure.fauteuil || '—') : ''}`, pid: x.patient.id, st: R.statutCureBadge(x.cure), act: x.cure.statut === 'prevue' && R.can('cures', 'w') ? `<button class="btn sm primary" data-action="cureEnregistrer" data-pid="${R.esc(x.patient.id)}" data-n="${R.esc(x.cure.n)}">${R.icon('check', 'ico')}Fait</button><button class="btn sm" data-action="cureReporter" data-pid="${R.esc(x.patient.id)}" data-n="${R.esc(x.cure.n)}">Reporter</button>` : '' })), ...sCtrl.map(x => ({ h: '—', sort: '97', tab: 'surveillance', badge: '<span class="badge type-ctrl" style="padding:1px 7px">Contrôle</span>', t: R.nomComplet(x.patient), d: x.surv.label, pid: x.patient.id, st: R.statutSurvBadge(x.surv), act: x.surv.statut === 'prevue' && R.can('cures', 'w') ? `<button class="btn sm primary" data-action="survSaisir" data-pid="${R.esc(x.patient.id)}" data-i="${x.patient.surveillance.indexOf(x.surv)}">${R.icon('check', 'ico')}Fait</button><button class="btn sm" data-action="survReporter" data-pid="${R.esc(x.patient.id)}" data-i="${x.patient.surveillance.indexOf(x.surv)}">Reporter</button>` : '' })), ...rdvJ.map(r => ({ h: r.heure, sort: r.heure, badge: '<span class="badge type-rdv" style="padding:1px 7px">RDV</span>', t: R.nomComplet(R.patient(r.patientId) || { nom: '?', prenom: '' }), d: `${r.type} · ${r.objet}`, pid: r.patientId, st: '', act: '' }))].sort((a, b) => a.sort.localeCompare(b.sort));
        return `<section class="card mb16"><div class="card-head"><div><h2>Ma journée — ${R.fmtDateLong(t)}</h2><div class="sub">${R.pluriel(sIV.length, 'séance')} · ${R.pluriel(sCtrl.length, 'contrôle')} · ${rdvJ.length} rendez-vous${jour ? ' — cochez « Fait » ou « Reporter » directement ici' : ' · hôpital de jour fermé aujourd’hui'}</div></div><button class="btn sm" data-go="planning">Voir le planning</button></div><div class="card-body" style="padding-top:2px;padding-bottom:2px">${rows.map(x => `<div class="jour-row"><span class="mono muted">${R.esc(x.h)}</span><div><div class="row" style="gap:6px">${x.badge}<button type="button" style="border:0;background:none;padding:0;cursor:pointer;font:inherit;font-weight:600;color:inherit" data-go="patient" data-params='${R.params({ id: x.pid, tab: x.tab || 'plan' })}'>${R.esc(x.t)}</button>${x.reac || ''}</div><div class="small ink2">${R.esc(x.d)}</div></div><div class="row" style="gap:6px">${x.st}${x.act}</div></div>`).join('') || '<div class="empty">Rien de programmé aujourd’hui</div>'}</div></section>`; })()}
      <div class="grid c21">
        <section class="card"><div class="card-head"><div><h2>Séances de perfusion réalisées par mois</h2><div class="sub">12 derniers mois</div></div></div><div class="card-body">${R.columnChart(chart)}</div></section>
        <section class="card"><div class="card-head"><h2>À traiter</h2><span class="badge ${alertes.some(a => a.sev === 'crit') ? 'crit' : alertes.length ? 'warn' : 'good'}">${alertes.length}</span></div>
          <div class="card-body" style="padding-top:4px;padding-bottom:4px">${!S.patients.length && !alertes.length ? `<div class="empty">Aucun patient. ${R.can('dossier', 'w') ? '<br><button class="btn sm primary mt8" data-go="nouveau">Créer le premier dossier</button>' : ''}</div>` : alertes.length ? alertes.slice(0, R.ui.alertesTout ? alertes.length : 8).map(a => `<button class="alert-row" data-go="${a.go[0]}" data-params='${R.params(a.go[1])}'><i class="sev ${a.sev}"></i><div><div class="t">${R.esc(a.t)}</div><div class="d">${R.esc(a.d)}</div></div></button>`).join('') : '<div class="empty">Rien à signaler</div>'}</div>
          ${alertes.length > 8 ? `<div class="card-foot"><button type="button" class="btn sm ghost" data-action="alertesTout">${R.ui.alertesTout ? 'Réduire la liste' : `Afficher ${R.pluriel(alertes.length - 8, 'autre alerte', 'autres alertes')}`}</button></div>` : ''}</section>
      </div>
      <div class="stack" style="margin-bottom:16px">
        <section class="card"><div class="card-head"><div><h2>Séances de la semaine</h2><div class="sub">perfusions à l’hôpital de jour</div></div><button class="btn sm" data-go="planning">Ouvrir le planning</button></div>
          <div class="card-body flush tbl-wrap"><table class="tbl"><thead><tr><th>Jour</th><th>Heure</th><th>Patient</th><th>Biothérapie</th><th>Dose</th><th>Fauteuil</th><th>Statut</th>${R.can('cures', 'w') ? '<th></th>' : ''}</tr></thead><tbody>
          ${iv.map(x => { const c = x.cure, p = x.patient, pr = R.protoDeCure(p, c); return `<tr class="row-link${c.datePrevue === t ? ' today' : ''}${c.statut === 'realisee' ? ' done' : ''}" data-go="patient" data-params='${R.params({ id: p.id, tab: 'plan' })}'>
            <td class="nowrap">${R.fmtDate(c.datePrevue, { weekday: 'short', day: 'numeric' })}</td><td class="mono">${R.esc(c.heure || '—')}</td>
            <td class="name">${R.esc(R.nomComplet(p))}<small>${R.esc(p.ipp)}</small></td>
            <td>${R.esc(pr?.dci || '')} <span class="tag">${R.esc(c.label)}</span></td>
            <td class="small dose">${R.esc(c.doseTexte)}</td><td class="num">${R.esc(c.fauteuil || '—')}</td>
            <td>${R.statutCureBadge(c)}</td>${R.can('cures', 'w') ? `<td class="actions">${c.statut === 'prevue' ? `<button class="btn sm primary" data-action="cureEnregistrer" data-pid="${R.esc(p.id)}" data-n="${R.esc(c.n)}">Marquer réalisée</button>` : ''}</td>` : ''}</tr>`; }).join('') || '<tr><td colspan="8" class="empty">Aucune séance cette semaine</td></tr>'}
          </tbody></table></div></section>
        <section class="card"><div class="card-head"><div><h2>Contrôles de la semaine</h2><div class="sub">biologie, calprotectine, endoscopie…</div></div></div>
          <div class="card-body flush tbl-wrap"><table class="tbl"><thead><tr><th>Jour</th><th>Patient</th><th>Contrôle</th><th>Statut</th></tr></thead><tbody>${ctrl.map(x => `<tr class="row-link${x.surv.statut === 'faite' ? ' done' : ''}" data-go="patient" data-params='${R.params({ id: x.patient.id, tab: 'surveillance' })}'><td class="nowrap">${R.fmtDate(x.surv.echeance, { weekday: 'short', day: 'numeric' })}</td><td class="name">${R.esc(R.nomComplet(x.patient))}</td><td class="small">${R.esc(x.surv.label)}</td><td>${R.statutSurvBadge(x.surv)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Aucun contrôle cette semaine</td></tr>'}</tbody></table></div></section>
      </div>`;
    }
  };

  /* ---------- Sélecteur de période (deux mois côte à côte) ---------- */
  R.rangePicker = ({ debut, fin, mois }) => {
    const t = R.today(); const [y, m] = mois.split('-').map(Number); const pick = R.ui.rapport.pick;
    const moisHTML = (yy, mm) => { const premier = new Date(yy, mm - 1, 1), nb = new Date(yy, mm, 0).getDate(), decal = (premier.getDay() + 6) % 7; let cells = ''; for (let i = 0; i < decal; i++) cells += '<div class="rp-cell vide"></div>'; for (let dd = 1; dd <= nb; dd++) { const iso = `${yy}-${pad(mm)}-${pad(dd)}`; const inR = debut && fin && iso >= debut && iso <= fin; const edge = iso === debut || iso === fin; cells += `<button type="button" class="rp-cell${inR ? ' in' : ''}${edge ? ' edge' : ''}${iso === t ? ' today' : ''}${iso === pick ? ' pick' : ''}" data-action="rapportJour" data-date="${iso}">${dd}</button>`; } return `<div class="rp-month"><div class="rp-title">${premier.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div><div class="rp-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<div class="rp-dow">${x}</div>`).join('')}${cells}</div></div>`; };
    const m2 = new Date(y, m, 1);
    return `<div class="rp"><div class="row between mb8"><button type="button" class="btn sm" data-action="rapportMois" data-delta="-1">${R.icon('chevL')}</button><span class="small muted">${pick ? 'Choisissez la date de fin' : 'Cliquez une date de début, puis une date de fin'}</span><button type="button" class="btn sm" data-action="rapportMois" data-delta="1">${R.icon('chevR')}</button></div><div class="rp-months">${moisHTML(y, m)}${moisHTML(m2.getFullYear(), m2.getMonth() + 1)}</div></div>`;
  };
  R.ui.rapport = { preset: 'mois', pick: null, anonyme: false, annexes: true };
  R.periodeRapport = () => {
    const r = R.ui.rapport, t = R.today(); const dt = R.parse(t); const y = dt.getFullYear(), m = dt.getMonth();
    if (r.preset === 'mois') return { debut: R.iso(new Date(y, m, 1)), fin: R.iso(new Date(y, m + 1, 0)) };
    if (r.preset === 'precedent') return { debut: R.iso(new Date(y, m - 1, 1)), fin: R.iso(new Date(y, m, 0)) };
    if (r.preset === '15j') return { debut: R.addDays(t, -14), fin: t };
    if (r.preset === '30j') return { debut: R.addDays(t, -29), fin: t };
    if (r.preset === 'trimestre') return { debut: R.iso(new Date(y, m - 2, 1)), fin: R.iso(new Date(y, m + 1, 0)) };
    if (r.preset === 'annee') return { debut: `${y}-01-01`, fin: `${y}-12-31` };
    return { debut: r.debut || R.iso(new Date(y, m, 1)), fin: r.fin || R.iso(new Date(y, m + 1, 0)) };
  };
  /* ---------- Rapport d'activité : outils ---------- */
  const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  /* libellé du titre : « septembre 2026 », « 3e trimestre 2026 », « août à octobre 2026 », « année 2026 », sinon « du 26/09/2026 au 10/10/2026 » */
  R.libellePeriode = (debut, fin) => {
    if (!debut || !fin || isNaN(R.parse(debut)) || isNaN(R.parse(fin))) return ''; const d = R.parse(debut), f = R.parse(fin);
    if (d.getDate() === 1 && R.addDays(fin, 1).slice(8) === '01') { const y1 = d.getFullYear(), m1 = d.getMonth(), y2 = f.getFullYear(), m2 = f.getMonth();
      if (y1 === y2 && m1 === 0 && m2 === 11) return `année ${y1}`; if (y1 === y2 && m1 === m2) return `${MOIS_FR[m1]} ${y1}`;
      if (y1 === y2 && m1 % 3 === 0 && m2 === m1 + 2) return `${m1 ? m1 / 3 + 1 + 'e' : '1er'} trimestre ${y1}`;
      return y1 === y2 ? `${MOIS_FR[m1]} à ${MOIS_FR[m2]} ${y1}` : `${MOIS_FR[m1]} ${y1} à ${MOIS_FR[m2]} ${y2}`; }
    return debut === fin ? R.fmtDate(debut) : `du ${R.fmtDate(debut)} au ${R.fmtDate(fin)}`;
  };
  /* tranche d'âge (version sans noms) à la date d : « 6–11 ans », « 12–17 ans »… */
  const ageAns = (p, d) => { if (!p || !p.ddn || isNaN(R.parse(p.ddn))) return null; const a = R.parse(p.ddn), b = R.parse(d); let n = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) n--; return n >= 0 ? n : null; };
  R.trancheAge = (p, d) => { const n = ageAns(p, d || R.today()); return n == null ? 'âge inconnu' : n < 2 ? 'moins de 2 ans' : n < 6 ? '2–5 ans' : n < 12 ? '6–11 ans' : n < 18 ? '12–17 ans' : '18 ans et plus'; };
  /* catégorie d'un motif libre (version sans noms) : catégorie du report si elle est connue, sinon d'après le texte */
  const CAT_ANON = { stock: 'Rupture de stock', clinique: 'Clinique', capacite: 'Organisation', patient: 'Patient', autre: 'Autre' };
  const RX_CAT = [['stock', /stock|rupture|approvision|livraison|pharmacie|\bPUI\b/i], ['clinique', /infect|fi[èe]vre|clinique|pouss[ée]e|r[ée]mission|r[ée]ponse|[ée]chec|inefficac|perte|tol[ée]rance|r[ée]action|allerg|effet|intol[ée]r|anticorps|taux|chirurg|hospitalis|grossesse|tuberc|vaccin|biolog|cytolyse|cancer|m[ée]dical|\bORL\b|covid|grippe|varicelle|douleur|diarrh|an[ée]mie/i], ['capacite', /fauteuil|capacit|organisation|planning|personnel|gr[èe]ve|f[ée]ri[ée]|fermeture|cr[ée]neau|administratif|transfert|transition|adulte/i], ['patient', /patient|famil|parent|d[ée]m[ée]nag|refus|voyage|d[ée]plac|choix|perdu de vue|injoignable|non venu|absent|absence|indisponib|scol|transport/i]];
  R.categorieMotif = (motif, categorie) => { if (categorie && categorie !== 'autre' && CAT_ANON[categorie]) return CAT_ANON[categorie]; const t = String(motif || ''); const k = (RX_CAT.find(x => x[1].test(t)) || [])[0]; return k ? CAT_ANON[k] : 'Autre'; };
  const lettre = i => { let s = '', n = i + 1; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  /* molécule (DCI sans voie ni indication) et présentation courte « 100 mg · flacon IV » */
  const molDe = (p, c) => { const pr = R.protoDeCure(p, c) || {}; const art = R.article(c.articleId) || R.article(pr.articleId); return (art && art.dci) || String(pr.dci || '').split(' — ')[0].replace(/\s+(IV|SC)\b.*$/, '') || 'Biothérapie non précisée'; };
  const presCourte = art => { const l = String(art.libelle || ''); const forme = /flacon/i.test(l) ? 'flacon' : /seringue/i.test(l) ? 'seringue' : /stylo/i.test(l) ? 'stylo' : /cartouche|injecteur/i.test(l) ? 'cartouche' : /poche/i.test(l) ? 'poche' : /amp/i.test(l) ? 'ampoule' : 'unité'; return { texte: `${R.nbFr(art.unite)} ${art.uniteLib || ''} · ${forme} ${art.voie || ''}`.replace(/\s+/g, ' ').trim(), forme }; };
  /* report enregistré par « Annuler cette séance » (dernier report, sans nouvelle date) : compté comme annulation, pas comme report */
  const estAnnulation = (c, r) => r.vers == null && c.statut === 'annulee' && !R.annulationAuto(c) && (c.reports || []).slice(-1)[0] === r && (!c.annuleLe || c.annuleLe === r.date);
  const catAnnulation = c => { const r = (c.reports || []).slice(-1)[0]; return r && r.vers == null && r.categorie ? r.categorie : 'autre'; };
  /* une voie (IV ou SC) : séances réalisées, non venus, à tracer (passées non saisies), reports, annulations (hors automatiques), réactions, taux */
  const statsVoie = (L, debut, fin, t) => {
    const dans = d => !!d && d >= debut && d <= fin;
    const realisees = L.filter(x => x.c.statut === 'realisee' && dans(x.c.dateReelle));
    const prevues = L.filter(x => dans(x.c.datePrevue) && x.c.statut !== 'annulee' && !R.annulationAuto(x.c));
    const aVenir = prevues.filter(x => x.c.statut === 'prevue' && x.c.datePrevue >= t); /* une séance du jour encore prévue reste « à venir » */
    const nonVenus = L.filter(x => (x.c.absences || []).some(a => dans(a.date)) || (x.c.statut === 'manquee' && dans(x.c.dateManquee || x.c.datePrevue)));
    const aTracer = L.filter(x => x.c.statut === 'prevue' && dans(x.c.datePrevue) && x.c.datePrevue < t);
    const annulees = L.filter(x => x.c.statut === 'annulee' && dans(x.c.datePrevue) && !R.annulationAuto(x.c));
    const auto = L.filter(x => R.annulationAuto(x.c) && dans(x.c.datePrevue)).length;
    const reports = L.flatMap(x => (x.c.reports || []).filter(r => r && dans(r.date) && !estAnnulation(x.c, r)).map(r => ({ r, c: x.c, p: x.p })));
    const passees = L.filter(x => { const d = x.c.dateReelle || x.c.datePrevue; return dans(d) && (x.c.statut === 'realisee' || x.c.statut === 'manquee' || (x.c.statut === 'prevue' && d < t)); });
    const tracees = passees.filter(x => x.c.statut !== 'prevue'), nR = tracees.filter(x => x.c.statut === 'realisee').length;
    const reactions = realisees.filter(x => R.estReaction(x.c.tolerance)), base = realisees.length + nonVenus.length; /* taux imprimé = réalisées ÷ (réalisées + non venus), les deux lignes du tableau : un non venu rattrapé reste compté dans les deux */
    return { realisees, prevues, aVenir, nonVenus, aTracer, annulees, auto, reports, reactions, passees: passees.length, tracees: tracees.length, nReal: nR, patients: new Set(realisees.map(x => x.p.id)), tauxRealisation: base ? Math.round(realisees.length / base * 100) : null };
  };
  R.statsPeriode = (debut, fin) => {
    const t = R.today(), dans = d => !!d && d >= debut && d <= fin, arret = fin < t ? fin : t; /* date d'arrêt des données */
    const toutes = S.patients.flatMap(p => (p.cures || []).map(c => ({ c, p })));
    const iv = statsVoie(toutes.filter(x => x.c.voie === 'IV'), debut, fin, t), sc = statsVoie(toutes.filter(x => x.c.voie === 'SC'), debut, fin, t);
    const reports = [...iv.reports, ...sc.reports].sort((a, b) => String(b.r.date).localeCompare(String(a.r.date)));
    const cat = {}; reports.forEach(x => { const k = x.r.categorie || 'autre'; cat[k] = (cat[k] || 0) + 1; });
    const realisees = [...iv.realisees, ...sc.realisees], annulees = [...iv.annulees, ...sc.annulees], nonVenus = [...iv.nonVenus, ...sc.nonVenus];
    const listeReactions = [...iv.reactions, ...sc.reactions].sort((a, b) => a.c.dateReelle.localeCompare(b.c.dateReelle));
    /* contrôles à date : faits sur la période, en retard (échéance passée, non faits), à venir */
    const ctrl = S.patients.flatMap(p => (p.surveillance || []).filter(s => s && s.mode === 'echeance').map(s => ({ s, p })));
    const controles = { faits: ctrl.filter(x => x.s.statut === 'faite' && dans(x.s.dateFaite)), retard: ctrl.filter(x => x.s.statut === 'prevue' && dans(x.s.echeance) && x.s.echeance < t), aVenir: ctrl.filter(x => x.s.statut === 'prevue' && dans(x.s.echeance) && x.s.echeance >= t) };
    /* file active à la date d'arrêt : traitement commencé, pas arrêté ; suspendus comptés à part */
    const debutPatient = p => [...(p.cures || []).filter(c => c.statut === 'realisee' && c.dateReelle).map(c => c.dateReelle), p.dateDebut].filter(Boolean).sort()[0] || null;
    const suspenduAu = (p, d) => { if ((p.suspensions || []).some(x => x && x.le && x.le <= d && (!x.repriseLe || x.repriseLe > d) && (!x.finLe || x.finLe > d) && (x.repriseLe || x.finLe || p.statut === 'suspendu'))) return true; /* suspension close par une reprise, un relais, un arrêt ou la suppression du cycle (finLe) ; ouverte : comptée seulement si le dossier est encore suspendu */ if (p.statut !== 'suspendu') return false; const s = R.suspensionEnCours(p); return !s || !s.le || s.le <= d; };
    const fileActive = S.patients.filter(p => { const d0 = debutPatient(p); return !!d0 && d0 <= arret && !(p.statut === 'termine' && (!p.dateFin || p.dateFin <= arret)); });
    const suspendus = fileActive.filter(p => suspenduAu(p, arret));
    /* mouvements de la file active : premières séances à l'HDJ, relais, suspensions, reprises, arrêts */
    const premieres = S.patients.map(p => { const c = (p.cures || []).filter(c => c.statut === 'realisee' && c.dateReelle && (c.voie === 'IV' || c.voie === 'SC')).sort((a, b) => a.dateReelle.localeCompare(b.dateReelle))[0]; return c && dans(c.dateReelle) ? { date: c.dateReelle, type: 'premiere', p, motif: '', texte: `Première séance — ${molDe(p, c)} ${c.voie}` } : null; }).filter(Boolean);
    const evts = S.patients.flatMap(p => R.evenementsTraitement(p).filter(e => e.type !== 'debut' && dans(e.date)).map(e => Object.assign({}, e, { p })));
    const mouvements = [...premieres, ...evts].sort((a, b) => a.date.localeCompare(b.date));
    const nbMouv = { premiere: 0, changement: 0, suspension: 0, reprise: 0, arret: 0 }; mouvements.forEach(m => { nbMouv[m.type] = (nbMouv[m.type] || 0) + 1; });
    /* occupation des fauteuils en heures : séances IV réalisées et à venir / (jours ouverts × amplitude × fauteuils) */
    const hd = R.hdj() || {}, hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] + m[2] / 60 : null; };
    const amplitude = hm(hd.fermeture) != null && hm(hd.ouverture) != null ? Math.max(0, hm(hd.fermeture) - hm(hd.ouverture)) : 0, fauteuils = +hd.fauteuils || 0;
    let joursOuverts = 0; if (Array.isArray(hd.jours)) for (let d = debut; d <= fin; d = R.addDays(d, 1)) if (R.jourOuvert(d)) joursOuverts++;
    const heures = L => L.reduce((a, x) => a + (+R.dureeSeance(R.protoDeCure(x.p, x.c), x.c) || 0) / 60, 0);
    const heuresCapacite = joursOuverts * amplitude * fauteuils, heuresRealisees = heures(iv.realisees), heuresAVenir = heures(iv.aVenir);
    /* par molécule : séances IV et SC, patients, présentations utilisées (quantité, dose), reports et annulations pour rupture de stock */
    const mol = {}; const ligne = k => mol[k] = mol[k] || { dci: k, iv: 0, sc: 0, patients: new Set(), pres: {}, ruptures: 0, reactions: 0 };
    realisees.forEach(x => { const o = ligne(molDe(x.p, x.c)); o[x.c.voie === 'IV' ? 'iv' : 'sc']++; o.patients.add(x.p.id); if (R.estReaction(x.c.tolerance)) o.reactions++;
      const pr = R.protoDeCure(x.p, x.c) || {}; const art = R.article(x.c.articleId) || R.article(pr.articleId); if (!art) return;
      const q = o.pres[art.id] = o.pres[art.id] || Object.assign({ art, dci: o.dci, voie: art.voie, quantite: 0, seances: 0, saisis: 0, mg: 0, patients: new Set() }, presCourte(art)); q.seances++; q.quantite += R.flaconsCure(x.c); q.mg += +x.c.dose || 0; q.patients.add(x.p.id); if (x.c.flaconsUtilises != null && x.c.flaconsUtilises !== '') q.saisis++; });
    reports.filter(x => x.r.categorie === 'stock').forEach(x => ligne(molDe(x.p, x.c)).ruptures++); annulees.filter(x => catAnnulation(x.c) === 'stock').forEach(x => ligne(molDe(x.p, x.c)).ruptures++);
    const molecules = Object.values(mol).sort((a, b) => a.dci.localeCompare(b.dci)); molecules.forEach(o => { o.presentations = Object.values(o.pres).sort((a, b) => String(a.voie).localeCompare(String(b.voie)) || a.art.unite - b.art.unite); });
    const conso = molecules.flatMap(o => o.presentations.map(q => ({ art: q.art, dci: q.dci, voie: q.voie, texte: q.texte, forme: q.forme, seances: q.seances, flacons: q.quantite, mg: q.mg, saisis: q.saisis, patients: q.patients })));
    const parJour = {}; realisees.forEach(x => { const o = parJour[x.c.dateReelle] = parJour[x.c.dateReelle] || { iv: 0, sc: 0 }; o[x.c.voie === 'IV' ? 'iv' : 'sc']++; });
    /* à régulariser à la date du jour (séances et contrôles de la période) */
    const enAttenteSusp = x => x.p.statut === 'suspendu' && (x.c.parSuspension || (x.p.motifSuspension && x.c.motif === x.p.motifSuspension)); /* séances mises en attente par une suspension : reprise à décider, pas à reprogrammer */
    const regul = { aTracer: [...iv.aTracer, ...sc.aTracer], sansDate: toutes.filter(x => (x.c.voie === 'IV' || x.c.voie === 'SC') && x.c.statut === 'reportee' && !R.annulationAuto(x.c) && !enAttenteSusp(x) && (dans(x.c.datePrevue) || (x.c.reports || []).some(r => r && dans(r.date)))), manquees: toutes.filter(x => (x.c.voie === 'IV' || x.c.voie === 'SC') && x.c.statut === 'manquee' && dans(x.c.dateManquee || x.c.datePrevue)), ctrlRetard: controles.retard, lots: realisees.filter(x => { const l = String(x.c.lot == null ? '' : x.c.lot).trim(); return !l || l === '—' || l === '-'; }) };
    const baseTaux = realisees.length + nonVenus.length;
    return { debut, fin, t, arret, enCours: fin >= t, iv, sc, realisees: iv.realisees, prevues: iv.prevues, aVenir: iv.aVenir, manquees: iv.nonVenus, annulees: iv.annulees, passees: iv.passees, tauxRealisation: iv.tauxRealisation, reactions: iv.reactions.length, /* champs historiques = perfusions IV */
      toutesRealisees: realisees, toutesAnnulees: annulees, nonVenus, reports, cat, listeReactions, controles, ctrlFaits: controles.faits, fileActive, suspendus, mouvements, nbMouv, patients: new Set(realisees.map(x => x.p.id)),
      joursOuverts, amplitude, fauteuils, heuresCapacite, heuresRealisees, heuresAVenir, occupation: heuresCapacite ? Math.round((heuresRealisees + heuresAVenir) / heuresCapacite * 100) : null,
      molecules, conso, parJour, regul, annulationsAuto: iv.auto + sc.auto, tauxGlobal: baseTaux ? Math.round(realisees.length / baseTaux * 100) : null };
  };
  const CATS = { stock: 'Rupture de stock', patient: 'Indisponibilité du patient', clinique: 'État clinique / infection', capacite: 'Capacité de l’HDJ', autre: 'Autre' };
  R.CATS_REPORT = CATS;
  let droitsRapport = false;
  R.pages.activite = {
    render() {
      const esc = R.esc;
      if (!droitsRapport && R.ajouterDroits) { R.ajouterDroits({ rapportAnonyme: ['dashboard', 'r'], rapportAnnexes: ['dashboard', 'r'], rapportCopier: ['dashboard', 'r'] }); droitsRapport = true; }
      const r = R.ui.rapport, anon = !!r.anonyme, annexes = r.annexes !== false; const { debut, fin } = R.periodeRapport(); const st = R.statsPeriode(debut, fin); const iv = st.iv, sc = st.sc;
      const presets = [['mois', 'Ce mois'], ['precedent', 'Mois précédent'], ['15j', '15 derniers jours'], ['30j', '30 derniers jours'], ['trimestre', 'Trimestre'], ['annee', 'Année'], ['perso', 'Personnalisé']];
      const nbJ = R.diffDays(debut, fin) + 1, lib = R.libellePeriode(debut, fin), fd = d => R.fmtDate(d), pct = v => v == null ? '—' : v + ' %', nb = (n, s, p) => R.pluriel(n, s, p);
      /* graphique : par jour jusqu'à 45 jours, par semaine jusqu'à 90 jours, par mois au-delà */
      const pas = nbJ > 90 ? 'mois' : nbJ > 45 ? 'semaine' : 'jour', barres = [];
      const somme = (a, b) => { let i = 0, s = 0; for (let x = a; x <= b && x <= fin; x = R.addDays(x, 1)) { const o = st.parJour[x]; if (o) { i += o.iv; s += o.sc; } } return { i, s }; };
      if (pas === 'mois') { const plusAn = debut.slice(0, 4) !== fin.slice(0, 4); for (let m = debut.slice(0, 7); m <= fin.slice(0, 7);) { const [yy, mm] = m.split('-').map(Number); const a = m + '-01' < debut ? debut : m + '-01', b = R.iso(new Date(yy, mm, 0)); const v = somme(a, b); barres.push({ label: R.fmtDate(m + '-01', { month: 'short' }) + (plusAn ? ' ' + String(yy).slice(2) : ''), ...v }); m = R.iso(new Date(yy, mm, 1)).slice(0, 7); } }
      else for (let d = debut; d <= fin; d = R.addDays(d, pas === 'semaine' ? 7 : 1)) { const v = somme(d, pas === 'semaine' ? R.addDays(d, 6) : d); barres.push({ label: pas === 'semaine' ? R.fmtDate(d, { day: 'numeric', month: 'short' }) : R.fmtDate(d, { day: 'numeric' }), ...v }); }
      const chart = R.columnChart({ labels: barres.map(b => b.label), series: [{ name: 'Perfusions IV', color: 'var(--rap-iv)', values: barres.map(b => b.i) }, { name: 'Injections SC', color: 'var(--rap-sc)', values: barres.map(b => b.s) }], height: 200 }).replace(/<div class="legend">[\s\S]*?<\/div>(?=<\/div>$)/, '') + `<div class="rap-legende"><span><i class="rap-sw" style="border-color:var(--rap-iv)"></i>Perfusions IV</span><span><i class="rap-sw" style="border-color:var(--rap-sc)"></i>Injections SC (au-dessus)</span></div>`;
      /* patients : nom (version nominative) ou « Patient A » + tranche d'âge (version sans noms), lettre stable dans tout le rapport */
      const pseudo = new Map(); if (anon) { const ids = new Set([...st.mouvements, ...st.reports, ...st.nonVenus, ...st.listeReactions, ...st.toutesAnnulees].map(x => x.p.id)); S.patients.filter(p => ids.has(p.id)).forEach((p, i) => pseudo.set(p.id, 'Patient ' + lettre(i))); }
      const qui = p => anon ? `<span class="name">${esc(pseudo.get(p.id) || 'Patient')}</span> <span class="rap-age">${esc(R.trancheAge(p, st.arret))}</span>` : `<span class="name">${esc(R.nomComplet(p))}</span>`;
      const lien = (p, tab) => anon ? '' : ` class="row-link" data-go="patient" data-params='${R.params({ id: p.id, tab: tab || 'plan' })}'`;
      const motif = (txt, categorie, defaut) => { if (!anon) return esc(txt || ''); const c = R.categorieMotif(txt, categorie); return esc(c === 'Autre' && defaut ? defaut : c); };
      const seance = x => `${esc(molDe(x.p, x.c))} ${esc(x.c.voie || '')}`;
      const tile = (label, val, sub, cls) => `<div class="kpi${cls ? ' ' + cls : ''}"><div class="label">${label}</div><div class="value">${val}</div><div class="sub">${sub || ''}</div></div>`;
      const carte = (titre, sub, corps, o) => `<section class="card${o && o.cls ? ' ' + o.cls : ''}"><div class="card-head"><div>${o && o.n ? `<div class="rap-h"><h2>${titre}</h2><span class="rap-n">(${o.n})</span></div>` : `<h2>${titre}</h2>`}${sub ? `<div class="sub aide">${sub}</div>` : ''}</div></div>${corps}</section>`; /* effectif hors du titre : la carte réduite à l'écran garde sa clé */
      const tableau = (tetes, lignes, vide, cls) => lignes.length ? `<div class="card-body flush tbl-wrap"><table class="tbl rap-tbl${cls ? ' ' + cls : ''}"><thead><tr>${tetes.map(h => `<th${/^(num:)/.test(h) ? ' class="num"' : ''}>${h.replace(/^num:/, '')}</th>`).join('')}</tr></thead><tbody>${lignes.join('')}</tbody></table></div>` : `<div class="card-body"><div class="empty">${vide}</div></div>`;
      /* ----- indicateurs ----- */
      const nR = st.toutesRealisees.length, aTracerN = st.regul.aTracer.length, ctl = st.controles;
      const tuiles = [
        tile('Séances réalisées', nR, `${nb(iv.realisees.length, 'perfusion IV', 'perfusions IV')} · ${nb(sc.realisees.length, 'injection SC', 'injections SC')}`),
        tile('Taux de réalisation', pct(st.tauxGlobal), `IV ${pct(iv.tauxRealisation)} · SC ${pct(sc.tauxRealisation)}${aTracerN ? ` · hors ${nb(aTracerN, 'séance à tracer', 'séances à tracer')}` : ''}`, st.tauxGlobal !== null && st.tauxGlobal < 85 ? 'attention' : ''),
        tile('Patients traités', st.patients.size, `file active au ${fd(st.arret)} : ${nb(st.fileActive.length, 'patient')}${st.suspendus.length ? `, dont ${nb(st.suspendus.length, 'suspendu')}` : ''}`),
        tile('Occupation des fauteuils', pct(st.occupation), st.heuresCapacite ? `${R.nbFr(st.heuresRealisees, 1)} h réalisées${st.heuresAVenir ? ` + ${R.nbFr(st.heuresAVenir, 1)} h programmées` : ''} sur ${Math.round(st.heuresCapacite).toLocaleString('fr-FR')} h-fauteuil` : 'horaires ou fauteuils non renseignés'),
        tile('Reports', st.reports.length, Object.keys(st.cat).map(k => `${esc(CATS[k] || k)} : ${st.cat[k]}`).join(' · ') || 'aucun', st.cat.stock ? 'attention' : ''),
        tile('Contrôles', `${ctl.faits.length}<small>${R.pluriel(ctl.faits.length, 'fait', 'faits', true)}</small>`, `${ctl.retard.length ? nb(ctl.retard.length, 'en retard', 'en retard') : 'aucun en retard'}${ctl.aVenir.length ? ` · ${ctl.aVenir.length} à venir` : ''}`, ctl.retard.length ? 'attention' : '')
      ].join('');
      /* ----- activité par voie (IV et SC séparées) ----- */
      const ligneVoie = (label, a, b, o) => `<tr${o && o.cls ? ` class="${o.cls}"` : ''}><td>${label}</td><td class="num">${a}</td><td class="num">${b}</td><td class="num">${o && o.total != null ? o.total : (+a || 0) + (+b || 0)}</td></tr>`;
      const voie = `<div class="card-body flush tbl-wrap"><table class="tbl rap-tbl rap-voie-t"><thead><tr><th></th><th class="num">Perf. IV</th><th class="num">Inj. SC</th><th class="num">Total</th></tr></thead><tbody>
        ${ligneVoie('Programmées', iv.prevues.length, sc.prevues.length)}
        ${ligneVoie('<b>Réalisées</b>', `<b>${iv.realisees.length}</b>`, `<b>${sc.realisees.length}</b>`, { total: `<b>${nR}</b>` })}
        ${ligneVoie('Non venus', iv.nonVenus.length, sc.nonVenus.length)}
        ${ligneVoie('À tracer (passées non saisies)', iv.aTracer.length, sc.aTracer.length)}
        ${iv.aVenir.length + sc.aVenir.length ? ligneVoie(`À venir (dès le ${R.fmtDate(st.t, { day: '2-digit', month: '2-digit' })})`, iv.aVenir.length, sc.aVenir.length) : ''}
        ${ligneVoie('Reports', iv.reports.length, sc.reports.length)}
        ${ligneVoie('Annulations', iv.annulees.length, sc.annulees.length)}
        ${ligneVoie('Réactions', iv.reactions.length, sc.reactions.length)}
        ${ligneVoie('Taux de réalisation', pct(iv.tauxRealisation), pct(sc.tauxRealisation), { total: pct(st.tauxGlobal) })}
        ${ligneVoie('Patients traités', iv.patients.size, sc.patients.size, { total: st.patients.size })}
      </tbody></table></div><p class="rap-note">Taux = réalisées ÷ (réalisées + non venus).${st.annulationsAuto ? ` Hors ${nb(st.annulationsAuto, 'séance annulée ou mise en attente', 'séances annulées ou mises en attente')} par un relais, une suspension ou un arrêt.` : ''}</p>`;
      /* ----- par molécule : séances et consommation ----- */
      const dose = mg => mg ? (mg >= 10000 ? R.nbFr(mg / 1000, 1) + ' g' : mg.toLocaleString('fr-FR') + ' mg') : '—';
      let sansSaisie = 0; const lignesMol = st.molecules.flatMap(o => { const P = o.presentations, n = Math.max(1, P.length); const rs = n > 1 ? ` rowspan="${n}"` : '';
        const tete = `<td class="name"${rs}>${esc(o.dci)}</td><td class="num"${rs}>${o.patients.size}</td><td class="num"${rs}>${o.iv || '—'}</td><td class="num"${rs}>${o.sc || '—'}</td>`, queue = `<td class="num"${rs}>${o.ruptures || '—'}</td>`;
        const pres = q => { if (q.saisis < q.seances) sansSaisie += q.seances - q.saisis; return `<td class="nowrap">${esc(q.texte)}</td><td class="num">${R.pluriel(q.quantite, q.forme)}${q.saisis < q.seances ? ' *' : ''}</td><td class="num">${dose(q.mg)}</td>`; };
        return P.length ? P.map((q, i) => `<tr>${i ? '' : tete}${pres(q)}${i ? '' : queue}</tr>`) : [`<tr>${tete}<td class="muted">—</td><td></td><td></td>${queue}</tr>`]; });
      const totMol = st.molecules.length > 1 ? `<tr class="total"><td>Total</td><td class="num">${st.patients.size}</td><td class="num">${iv.realisees.length}</td><td class="num">${sc.realisees.length}</td><td colspan="3"></td><td class="num">${st.molecules.reduce((a, o) => a + o.ruptures, 0) || '—'}</td></tr>` : '';
      const molHTML = tableau(['Molécule', 'num:Patients', 'num:Perf. IV', 'num:Inj. SC', 'Présentation', 'num:Quantité utilisée', 'num:Dose totale', 'num:Rupture de stock'], lignesMol.concat(totMol ? [totMol] : []), 'Aucune séance réalisée sur la période', 'rap-mol-t') + (sansSaisie ? `<p class="rap-note">* Quantité prévue retenue pour ${nb(sansSaisie, 'séance sans saisie', 'séances sans saisie')} du nombre utilisé. Rupture de stock : reports et annulations pour ce motif.</p>` : st.molecules.some(o => o.ruptures) ? '<p class="rap-note">Rupture de stock : reports et annulations pour ce motif.</p>' : '');
      /* ----- à régulariser ----- */
      const rg = st.regul; const itemsRegul = [[rg.aTracer.length, nb(rg.aTracer.length, 'séance passée non saisie', 'séances passées non saisies') + ' — à tracer', 'IDE'], [rg.sansDate.length, nb(rg.sansDate.length, 'séance reportée sans nouvelle date', 'séances reportées sans nouvelle date') + ' — à reprogrammer', 'IDE / secrétariat'], [rg.manquees.length, nb(rg.manquees.length, 'séance manquée', 'séances manquées') + ' — à reprogrammer', 'IDE / secrétariat'], [rg.ctrlRetard.length, nb(rg.ctrlRetard.length, 'contrôle en retard', 'contrôles en retard'), 'Médecin'], [rg.lots.length, nb(rg.lots.length, 'numéro de lot non saisi', 'numéros de lot non saisis'), 'IDE']].filter(x => x[0]);
      const regulHTML = `<div class="card-body">${itemsRegul.length ? `<ul class="rap-liste">${itemsRegul.map(x => `<li><span class="doc-case">☐</span><span>${x[1]}</span><span class="rap-qui">${x[2]}</span></li>`).join('')}</ul>` : '<p class="rap-rien">Rien à régulariser pour cette période.</p>'}</div>`;
      /* ----- file active et mouvements ----- */
      const nm = st.nbMouv, itemsMouv = [[nm.premiere, nb(nm.premiere, 'première séance', 'premières séances') + ' (nouveaux patients à l’hôpital de jour)'], [nm.changement, nb(nm.changement, 'changement de biothérapie', 'changements de biothérapie')], [nm.suspension, nb(nm.suspension, 'suspension')], [nm.reprise, nb(nm.reprise, 'reprise')], [nm.arret, nb(nm.arret, 'arrêt de traitement', 'arrêts de traitement')]].filter(x => x[0]);
      const fileHTML = `<div class="card-body"><p class="rap-fa"><b>${nb(st.fileActive.length, 'patient')}</b> en file active au ${fd(st.arret)}${st.suspendus.length ? `, dont ${nb(st.suspendus.length, 'suspendu')}` : ''}.</p>${itemsMouv.length ? `<ul class="rap-liste rap-mouv">${itemsMouv.map(x => `<li><span>•</span><span>${x[1]}</span><span></span></li>`).join('')}</ul>` : '<p class="rap-rien">Aucun mouvement sur la période.</p>'}</div>`;
      /* ----- annexes ----- */
      const mouvTxt = m => { const n = m.nbSeances; if (m.type === 'premiere') return esc(m.texte); if (m.type === 'changement') return `Relais ${esc(m.de || '')} → ${esc(m.vers || '')}${n ? ' — ' + nb(n, 'séance annulée', 'séances annulées') : ''}`; if (m.type === 'suspension') return `Suspension${n ? ' — ' + nb(n, 'séance mise en attente', 'séances mises en attente') : ''}`; if (m.type === 'reprise') return /rouvert/.test(m.texte || '') ? 'Dossier rouvert : reprise du suivi' : `Reprise${n ? ' — ' + nb(n, 'séance replanifiée', 'séances replanifiées') : ''}`; return `Arrêt du traitement${n ? ' — ' + nb(n, 'séance annulée', 'séances annulées') : ''}`; };
      const aMouv = st.mouvements.map(m => `<tr${lien(m.p, 'traitement')}><td class="nowrap">${fd(m.date)}</td><td>${qui(m.p)}</td><td>${mouvTxt(m)}</td><td class="small">${m.type === 'premiere' ? '' : motif(m.motif && m.motif !== '—' ? m.motif : '', null)}</td></tr>`);
      const destination = x => { if (x.r.vers) return fd(x.r.vers); const dernier = (x.c.reports || []).slice(-1)[0] === x.r; return dernier && x.c.statut === 'reportee' ? 'non reprogrammée' : 'sans date, reprogrammée ensuite'; };
      const aRep = st.reports.map(x => `<tr${lien(x.p)}><td class="nowrap">${fd(x.r.date)}</td><td>${qui(x.p)}</td><td>${seance(x)}</td><td class="nowrap">${fd(x.r.de)} → ${destination(x)}</td><td>${anon ? esc(R.categorieMotif(x.r.motif, x.r.categorie)) : R.badge(x.r.categorie === 'stock' ? 'crit' : x.r.categorie === 'capacite' ? 'warn' : 'info', CATS[x.r.categorie] || x.r.categorie || 'Autre')}</td>${anon ? '' : `<td class="small">${esc(x.r.motif || '')}</td>`}</tr>`);
      const aNv = st.nonVenus.map(x => { const ab = (x.c.absences || []).filter(a => a && a.date >= debut && a.date <= fin).pop(); const devenir = x.c.statut === 'manquee' ? 'à reprogrammer' : x.c.statut === 'realisee' ? 'réalisée le ' + fd(x.c.dateReelle) : x.c.statut === 'annulee' ? 'annulée ensuite' : x.c.statut === 'reportee' ? 'reportée, sans date' : 'replanifiée le ' + fd(x.c.datePrevue);
        return `<tr${lien(x.p)}><td class="nowrap">${fd(ab ? ab.date : x.c.dateManquee || x.c.datePrevue)}</td><td>${qui(x.p)}</td><td>${seance(x)}</td><td>${R.badge('crit', 'Non venu')} <span class="xs muted">${devenir}</span></td><td class="small">${motif(ab ? ab.motif || 'patient non venu' : x.c.motif || 'patient non venu', null, 'Patient')}</td></tr>`; });
      const aReac = st.listeReactions.map(x => `<tr${lien(x.p)}><td class="nowrap">${fd(x.c.dateReelle)}</td><td>${qui(x.p)}</td><td>${seance(x)}</td><td class="small">${anon ? 'Réaction signalée (détail dans le dossier)' : esc(x.c.tolerance)}</td></tr>`);
      const aAnn = st.toutesAnnulees.map(x => { const k = catAnnulation(x.c), rr = (x.c.reports || []).slice(-1)[0]; return `<tr${lien(x.p)}><td class="nowrap">${fd(x.c.annuleLe || (rr && rr.vers == null ? rr.date : '') || x.c.datePrevue)}</td><td>${qui(x.p)}</td><td>${seance(x)} <span class="xs muted">prévue le ${fd(x.c.datePrevue)}</span></td><td>${esc(anon ? R.categorieMotif(x.c.motif, k) : CATS[k] || k)}</td>${anon ? '' : `<td class="small">${esc(String(x.c.motif || '').replace(/^Annulée \([^)]*\)( : )?/, ''))}</td>`}</tr>`; });
      const aReg = anon ? [] : [...rg.aTracer.map(x => ['À tracer', x.c.datePrevue, x.p, `${seance(x)} — séance passée non saisie`, 'IDE']), ...rg.sansDate.map(x => { const rr = (x.c.reports || []).slice(-1)[0]; return ['À reprogrammer', (rr && rr.date) || x.c.datePrevue, x.p, `${seance(x)} — reportée${rr ? ` le ${fd(rr.date)} (${esc(CATS[rr.categorie] || rr.categorie || 'Autre')})` : ''}, sans nouvelle date`, 'IDE / secrétariat']; }), ...rg.manquees.map(x => ['À reprogrammer', x.c.dateManquee || x.c.datePrevue, x.p, `${seance(x)} — non venu`, 'IDE / secrétariat']), ...rg.ctrlRetard.map(x => ['Contrôle en retard', x.s.echeance, x.p, esc(x.s.label || 'contrôle'), 'Médecin']), ...rg.lots.map(x => ['Lot non saisi', x.c.dateReelle, x.p, `${seance(x)} — numéro de lot à saisir`, 'IDE'])].map(([type, d, p, txt, q]) => `<tr${lien(p, type === 'Contrôle en retard' ? 'surveillance' : 'plan')}><td>${type}</td><td class="nowrap">${fd(d)}</td><td>${qui(p)}</td><td class="small">${txt}</td><td class="nowrap small">${q}</td></tr>`);
      const vides = []; const annexe = (titre, n, tetes, lignes, vide) => { if (!lignes.length) { vides.push(vide); return ''; } return carte(titre, '', tableau(tetes, lignes, vide), { cls: 'rap-annexe', n }); }; /* section vide : une ligne à l'écran, rien à l'impression */
      const nbAnnexes = aMouv.length + aRep.length + aNv.length + aReac.length + aAnn.length + aReg.length;
      const annexesHTML = `<div class="rap-annexes${annexes && nbAnnexes ? '' : ' no-print'}"><h2 class="rap-annexe-t">${anon ? 'Annexe — détail (patients désignés par une lettre)' : 'Annexe — listes nominatives (usage interne au service)'}</h2>
        ${annexe('Mouvements de la file active', aMouv.length, ['Date', 'Patient', 'Mouvement', anon ? 'Catégorie' : 'Motif'], aMouv, 'aucun mouvement')}
        ${annexe('Reports et déplacements', aRep.length, ['Date', 'Patient', 'Traitement', 'Déplacement', 'Catégorie'].concat(anon ? [] : ['Motif']), aRep, 'aucun report')}
        ${annexe('Non venus', aNv.length, ['Date', 'Patient', 'Traitement', 'Devenir', anon ? 'Catégorie' : 'Motif'], aNv, 'aucun non venu')}
        ${annexe('Réactions', aReac.length, ['Date', 'Patient', 'Traitement', 'Description'], aReac, 'aucune réaction')}
        ${annexe('Annulations', aAnn.length, ['Date', 'Patient', 'Traitement', 'Catégorie'].concat(anon ? [] : ['Motif']), aAnn, 'aucune annulation')}
        ${anon ? '' : annexe('À régulariser — détail', aReg.length, ['À faire', 'Date', 'Patient', 'Détail', 'Qui'], aReg, 'rien à régulariser')}
        ${vides.length ? `<p class="rap-vides no-print">Sans objet sur la période : ${esc(vides.join(', '))}.</p>` : ''}</div>`;
      /* ----- synthèse en phrases (écran seulement, à copier) ----- */
      const synth = [['Période', `du ${R.fmtDateLong(debut)} au ${R.fmtDateLong(fin)} (${nb(nbJ, 'jour')}, ${nb(st.joursOuverts, 'jour d’ouverture', 'jours d’ouverture')})${st.enCours ? ` ; données arrêtées au ${fd(st.t)}` : ''}.`],
        ['Activité', `${nb(iv.realisees.length, 'perfusion IV réalisée', 'perfusions IV réalisées')} et ${nb(sc.realisees.length, 'injection SC réalisée', 'injections SC réalisées')} pour ${nb(st.patients.size, 'patient')} ; taux de réalisation ${pct(st.tauxGlobal)} (IV ${pct(iv.tauxRealisation)}, SC ${pct(sc.tauxRealisation)}) ; occupation des fauteuils ${pct(st.occupation)}.`],
        ['Qualité', `non venus : ${st.nonVenus.length} ; ${nb(st.reports.length, 'report')} dont ${st.cat.stock || 0} pour rupture de stock ; ${nb(st.toutesAnnulees.length, 'annulation')} ; ${nb(st.listeReactions.length, 'réaction')} ; contrôles : ${ctl.faits.length} ${R.pluriel(ctl.faits.length, 'fait', 'faits', true)}, ${ctl.retard.length} en retard, ${ctl.aVenir.length} à venir.`],
        ['Consommation', st.conso.length ? st.conso.map(q => `${q.dci} ${q.texte} : ${R.pluriel(q.flacons, q.forme)}`).join(' ; ') + '.' : 'aucune séance réalisée.'],
        ['File active', `${nb(st.fileActive.length, 'patient')} au ${fd(st.arret)}${st.suspendus.length ? `, dont ${nb(st.suspendus.length, 'suspendu')}` : ''} ; ${itemsMouv.length ? itemsMouv.map(x => x[1].replace(/ \(.*\)$/, '')).join(', ') : 'aucun mouvement'} sur la période.`]];
      const e = R.etab(), titre = `Rapport d’activité${lib ? ' — ' + lib : ''}${anon ? ' (version anonymisée)' : ''}`;
      return `<div class="page-head no-print"><div><h1>Activité & rapports</h1><p>Performance de l’hôpital de jour sur la période choisie</p></div><div class="page-actions">${R.boutonsDoc('Imprimer le rapport')}</div></div>
      <section class="card mb16 no-print"><div class="card-body"><div class="row" style="gap:6px;flex-wrap:wrap">${presets.map(x => `<button type="button" class="btn sm${r.preset === x[0] ? ' primary' : ''}" data-action="rapportPreset" data-v="${x[0]}">${x[1]}</button>`).join('')}<span class="grow"></span><span class="badge accent">${esc(lib)} · ${R.fmtDateLong(debut)} → ${R.fmtDateLong(fin)} · ${nbJ} j</span></div>
        ${r.preset === 'perso' ? `<div class="mt16">${R.rangePicker({ debut, fin, mois: r.mois || debut.slice(0, 7) })}</div>` : ''}
        <div class="rap-options"><label class="rap-opt"><input type="checkbox" data-change="rapportAnonyme"${anon ? ' checked' : ''}><span><b>Version sans noms (administration)</b></span></label><label class="rap-opt"><input type="checkbox" data-change="rapportAnnexes"${annexes ? ' checked' : ''}><span><b>Joindre les annexes</b> (listes détaillées)</span></label></div>
        <p class="rap-aide">Version sans noms : ni nom, ni IPP, ni date de naissance ; chaque patient devient « Patient A, B… » avec sa tranche d’âge, les motifs sont remplacés par leur catégorie et aucune note n’est reprise.</p></div></section>
      <div class="rapport${anon ? ' anonyme' : ''}">
      <div class="print-only doc-entete-imp" style="display:none">${R.enteteDoc({ titre, sousTitre: `${fd(debut)} → ${fd(fin)}${st.enCours ? ` · données arrêtées au ${fd(st.t)}` : ''}`, sansPatient: true })}</div>
      ${anon ? '<div class="rap-anon">Version anonymisée : ni nom, ni IPP, ni date de naissance ; patients désignés par une lettre ; motifs remplacés par leur catégorie.</div>' : ''}
      ${st.enCours ? `<div class="rap-encours no-print">Période en cours : données arrêtées au ${fd(st.t)} ; les séances suivantes sont comptées « à venir ».</div>` : ''}
      <div class="kpis rap-kpis">${tuiles}</div>
      <div class="rap-2col">
        <div class="rap-col">${carte('Activité par voie', 'perfusions IV et injections SC comptées séparément', voie, { cls: 'rap-voie' })}
        ${carte(`À régulariser au ${fd(st.t)}`, 'qui doit agir', regulHTML, { cls: 'rap-regul' })}</div>
        <div class="rap-col">${carte(`Séances réalisées par ${pas}`, `${fd(debut)} → ${fd(fin)}`, `<div class="card-body">${chart}</div>`, { cls: 'rap-graph' })}
        ${carte('File active et mouvements', 'nouveaux patients, relais, suspensions, arrêts', fileHTML, { cls: 'rap-file' })}</div>
      </div>
      ${carte('Par molécule', 'séances réalisées, présentations et quantités utilisées, ruptures de stock', molHTML, { cls: 'rap-mol' })}
      <div class="rap-valid"><div>Validé par le chef de service${e.chef ? ' : ' + esc(e.chef) : ''}</div><div>Date :</div><div>Signature :</div></div>
      ${annexesHTML}
      <section class="card no-print rap-synth"><div class="card-head"><div><h2>Synthèse pour le rapport</h2><div class="sub">texte à copier dans un courrier ou un rapport (non imprimé)</div></div><button type="button" class="btn sm" data-action="rapportCopier">Copier le texte</button></div><div class="card-body"><dl class="dl">${synth.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl></div></section></div>`;
    }
  };
  Object.assign(R.actions, {
    alertesTout() { R.ui.alertesTout = !R.ui.alertesTout; R.render(); },
    rapportPreset(el) { R.ui.rapport.preset = el.dataset.v; R.ui.rapport.pick = null; if (el.dataset.v === 'perso' && !R.ui.rapport.debut) { const p = R.periodeRapport(); R.ui.rapport.debut = p.debut; R.ui.rapport.fin = p.fin; } R.render(); },
    rapportMois(el) { const r = R.ui.rapport; const base = r.mois || (r.debut || R.today()).slice(0, 7); const [y, m] = base.split('-').map(Number); r.mois = R.iso(new Date(y, m - 1 + (+el.dataset.delta), 1)).slice(0, 7); R.render(); },
    rapportJour(el) { const r = R.ui.rapport; const d = el.dataset.date; if (!r.pick) { r.pick = d; } else { const a = r.pick < d ? r.pick : d, b = r.pick < d ? d : r.pick; r.debut = a; r.fin = b; r.pick = null; r.preset = 'perso'; } R.render(); },
    rapportAnonyme(el) { R.ui.rapport.anonyme = !!el.checked; R.render(); },
    rapportAnnexes(el) { R.ui.rapport.annexes = !!el.checked; R.render(); },
    /* synthèse en phrases → presse-papiers (repli : sélection + copie) */
    rapportCopier() { const dl = document.querySelector('#app .rap-synth .dl'); if (!dl) return; const txt = [...dl.children].map(d => `${d.querySelector('dt').textContent} : ${d.querySelector('dd').textContent}`).join('\n'); const ok = () => R.toast('Synthèse copiée', 'good');
      const repli = () => { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); let r = false; try { r = document.execCommand('copy'); } catch (e) {} ta.remove(); r ? ok() : R.toast('Copie impossible : sélectionnez le texte à la main', 'crit'); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, repli); else repli(); } catch (e) { repli(); } }
  });

  /* ---------- Impression en couleur ou en noir et blanc (décision D2) ----------
     réglage S.settings.impressionCouleur (vrai par défaut, Paramètres → Impression) : classe imp-couleur ou imp-nb sur <html>, à l'écran, à l'impression et dans le fichier exporté
     (R.docExport) ; palette unique des documents : index.html, couloir @couleur ; numéros de page (@page) dans l'encre d'accent en couleur */
  R.impressionCouleur = () => !(S.settings && S.settings.impressionCouleur === false);
  R.classeImpression = () => R.impressionCouleur() ? 'imp-couleur' : 'imp-nb';
  R.appliquerImpression = () => { const h = document.documentElement, c = R.impressionCouleur(); h.classList.toggle('imp-couleur', c); h.classList.toggle('imp-nb', !c);
    let st = document.getElementById('imp-pages'); if (!st) { st = document.createElement('style'); st.id = 'imp-pages'; document.head.appendChild(st); } const css = c ? '@media print{@page{@bottom-center{color:#0A6FA0}}}' : ''; if (st.textContent !== css) st.textContent = css; };
  /* rappel discret du réglage près des boutons d'impression (jamais imprimé) ; « modifier » ouvre la carte « Impression » de Paramètres (accès complet) */
  /* + consigne de la fenêtre d'impression d'Edge (en-têtes et pieds de page du navigateur, marges) ; Chromium < 131 : numéros de page (@page) et identité des pages suivantes non imprimés */
  const versionChromium = (() => { const m = /Chrom(?:e|ium)\/(\d+)/.exec((typeof navigator !== 'undefined' && navigator.userAgent) || ''); return m ? +m[1] : null; })();
  R.rappelImpression = () => `<span class="imp-rappel no-print" title="Réglage d’impression de tous les documents et des fichiers téléchargés">Impression : ${R.impressionCouleur() ? 'couleur' : 'noir et blanc'}${R.can('equipe', 'w') ? ' · <button type="button" class="imp-modifier" data-action="impressionModifier">modifier</button>' : ''}</span><span class="imp-consigne no-print">Dans la fenêtre d’impression d’Edge : Plus de paramètres → décocher « En-têtes et pieds de page » (une seule fois) ; garder Marges : Par défaut${versionChromium && versionChromium < 131 ? ' — <b>numéros de page et identité des pages suivantes non imprimés : mettre à jour Edge</b>' : ''}</span>`;
  /* ---------- Impression et téléchargement du document affiché ---------- */
  /* opts.tel : avertissement « téléphones à renseigner » (défaut : documents qui impriment les téléphones — carnet, carnet patient, compte rendu) */
  R.boutonsDoc = (lib, opts) => `${R.rappelImpression()}${R.alerteTelsHTML(opts)}<button class="btn" data-action="telechargerDoc" title="Fichier à ouvrir puis imprimer depuis l’ordinateur">${R.icon('download')}Télécharger</button><button class="btn primary" data-action="imprimer">${R.icon('print')}${lib || 'Imprimer / PDF'}</button>`;
  R.alerteTelsHTML = opts => { const o = opts || {}, page = (S.route || {}).page; const avec = o.tel != null ? !!o.tel : ['carnet', 'carnetPatient', 'compteRendu'].includes(page); if (!avec || !R.telsManquants) return ''; const m = R.telsManquants(); if (!m.length) return ''; const txt = `Téléphones à renseigner dans Paramètres (${m.join(', ')}) : le document imprime une ligne à remplir`; return R.can('equipe', 'w') ? `<button type="button" class="btn sm doc-tel-alerte no-print" data-go="parametres" title="${R.esc(txt)}">⚠ Téléphones à renseigner dans Paramètres</button>` : `<span class="doc-tel-alerte no-print" title="${R.esc(txt)}">⚠ Téléphones à renseigner dans Paramètres (accès complet)</span>`; };
  /* une impression bloquée (page intégrée dans un cadre isolé) échoue sans erreur : sans « beforeprint » on propose le fichier */
  R.imprimer = () => {
    let vu = false; const f = () => { vu = true; }; window.addEventListener('beforeprint', f);
    try { window.print(); } catch (e) {}
    setTimeout(() => { window.removeEventListener('beforeprint', f); if (vu) return;
      R.modal({ title: 'Impression directe indisponible ici', body: `<p style="margin:0 0 8px">Le navigateur bloque l’impression dans cette fenêtre (application affichée dans une page intégrée).</p><p class="small" style="margin:0">Téléchargez le document, ouvrez le fichier téléchargé puis <b>Ctrl+P</b> (ou <b>Cmd+P</b>) → imprimante ou « Enregistrer en PDF ».</p>`, foot: `<button type="button" class="btn" data-action="closeModal">Fermer</button><button type="button" class="btn primary" data-action="telechargerDoc">${R.icon('download')}Télécharger le document</button>` }); }, 500);
  };
  const CSS_EXPORT = `@media screen{body.export{background:#E4E9E7}.export-barre{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;padding:10px 16px;background:#fff;border-bottom:1px solid #DCE3E0;font-size:13px;color:#4E5E59}.export-barre button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:7px 18px;background:#1C6B62;color:#fff;cursor:pointer}.export .carnet-wrap{background:none;padding:22px 0 6px}.export-rapport{background:#fff;max-width:1180px;margin:22px auto;padding:24px 28px;box-shadow:0 8px 28px rgba(0,0,0,.12)}.export-imp{font-size:12px;color:#5F6E69;border-left:1px solid #DCE3E0;padding-left:14px}}
.export .rapport .print-only{display:flex!important}
@media print{.export-rapport{margin:0;padding:0}}`;
  const sansAccents = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  /* fichier HTML autonome du document affiché : styles et mode de rendu de l'application (sans doctype = même pagination), thème clair, zones modifiables figées */
  R.docExport = () => {
    const r = S.route || {}, par = r.params || {}; const p = par.id ? R.patient(par.id) : null;
    const anon = r.page === 'activite' && !!(R.ui.rapport || {}).anonyme; /* version sans noms : le nom du fichier le dit */
    const type = r.page === 'impression' ? (par.quoi === 'seances' ? ['Seances', 'Historique des séances'] : par.quoi === 'planification' ? ['Planification', 'Planification — séances et contrôles'] : ['Bilans', 'Relevé des bilans et contrôles']) : r.page === 'feuillePlanning' ? ['Planning', ((document.querySelector('#app .fp .doc-entete-titre') || {}).textContent || 'Feuille de planning').trim()] : { carnet: ['Carnet', 'Carnet de suivi biothérapique'], carnetPatient: ['Carnet-patient', 'Carnet patient (français / arabe)'], compteRendu: ['Compte-rendu', 'Compte rendu de suivi'], activite: anon ? ['Rapport-activite-anonyme', 'Rapport d’activité (version anonymisée)'] : ['Rapport-activite', 'Rapport d’activité'] }[r.page];
    const root = type && document.querySelector(r.page === 'activite' ? '#app .rapport' : r.page === 'feuillePlanning' ? '#app .carnet-wrap.fp' : '#app .carnet-wrap'); if (!root) return null;
    const doc = root.cloneNode(true);
    doc.querySelectorAll('.no-print, button, script').forEach(x => x.remove());
    doc.querySelectorAll('[data-placeholder]').forEach(x => { if (x.textContent.trim()) return; const sec = x.closest('.cr-sec'); x.remove(); if (sec && !sec.querySelector('li, table, .doc-box')) sec.remove(); }); /* zone facultative laissée vide : rien à imprimer */
    doc.querySelectorAll('*').forEach(x => { [...x.attributes].forEach(a => { if (/^data-|^(contenteditable|spellcheck|tabindex|title)$/.test(a.name) || (a.name === 'role' && /^(button|link)$/.test(a.value))) x.removeAttribute(a.name); }); x.classList.remove('cr-edit', 'vide', 'plie', 'pli-titre'); if (x.getAttribute('class') === '') x.removeAttribute('class'); });
    const titre = type[1] + (p ? ' — ' + R.nomComplet(p) : ''); const css = [...document.querySelectorAll('style')].filter(s => !root.contains(s)).map(s => s.textContent).join('\n'); /* le <style> interne au document reste dans la copie */
    const polices = window.RYZE_FONTS_CSS ? `<style>${window.RYZE_FONTS_CSS}</style>` : '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap">'; /* document autonome : polices intégrées si fonts/fonts-embed.js est chargé (poste hors ligne), sinon Google Fonts */
    const couleur = R.impressionCouleur(); /* même réglage d'impression que l'application : classe sur <html>, rappel dans la barre (jamais imprimé) */
    const html = `${document.compatMode === 'CSS1Compat' ? '<!doctype html>' : ''}<html lang="fr" data-theme="light" class="${R.classeImpression()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${R.esc(titre)}</title>${polices}<style>${css}\n${CSS_EXPORT}</style></head><body class="export"><div class="export-barre no-print"><button type="button" onclick="window.print()">Imprimer</button><span>${R.esc(titre)} — exporté de HDJ le ${R.fmtDate(R.today())}. Ctrl+P (ou Cmd+P) : imprimante ou « Enregistrer en PDF ».</span><span class="export-imp">Impression : ${couleur ? 'couleur' : 'noir et blanc'} (réglage de HDJ, Paramètres)</span></div>${r.page === 'activite' ? `<div class="export-rapport">${doc.outerHTML}</div>` : doc.outerHTML}</body></html>`;
    if (r.page === 'feuillePlanning') return { html, nom: ['HDJ', 'Planning', par.vue === 'semaine' ? 'semaine' : 'jour', /^\d{4}-\d{2}-\d{2}$/.test(par.date || '') ? par.date : R.today()].join('_') + '.html', droit: 'planning' };
    return { html, nom: ['HDJ', type[0], p && sansAccents(p.nom), p && sansAccents(p.prenom), R.today()].filter(Boolean).join('_') + '.html', droit: r.page === 'activite' ? 'dashboard' : 'carnet' };
  };
  /* dernier recours si le téléchargement est impossible ou peut-être bloqué : le contenu à copier dans un fichier */
  R.exportTexte = (nom, txt, lance) => { R.modal({ title: 'Télécharger le document', wide: true, body: `<p class="small" style="margin:0 0 8px">${lance ? `Le fichier <b>${R.esc(nom)}</b> a été proposé au téléchargement : ouvrez-le puis <b>Ctrl+P</b> (ou <b>Cmd+P</b>). Si aucun fichier n’apparaît (téléchargements bloqués dans cette fenêtre), copiez` : `Le téléchargement n’a pas pu démarrer. Copiez`} le contenu ci-dessous dans un fichier texte nommé <b>${R.esc(nom)}</b>, ouvrez-le dans le navigateur puis imprimez.</p><textarea id="export-txt" readonly style="min-height:160px;font-family:'IBM Plex Mono',monospace;font-size:11px"></textarea>`, foot: `<button type="button" class="btn" data-action="copierExport">Copier</button><button type="button" class="btn primary" data-action="closeModal">Fermer</button>` }); const ta = document.getElementById('export-txt'); if (ta) ta.value = txt; };
  /* charge une seule fois, au moment d'un export, les polices intégrées (1,7 Mo) ; continue sans elles si le fichier manque */
  R.chargerPolicesExport = cb => { if (window.RYZE_FONTS_CSS || R.ui.policesExportKo) { cb(); return; } const sc = document.createElement('script'); sc.src = 'fonts/fonts-embed.js'; sc.onload = () => cb(); sc.onerror = () => { R.ui.policesExportKo = true; cb(); }; document.head.appendChild(sc); };
  R.telechargerDoc = () => R.chargerPolicesExport(() => {
    const d = R.docExport(); if (!d) { R.toast('Aucun document à télécharger sur cette page', 'crit'); return; }
    if (!R.can(d.droit, 'r')) { R.toast('Action réservée : accès au document requis', 'crit'); return; }
    try { const url = URL.createObjectURL(new Blob([d.html], { type: 'text/html;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = d.nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); } catch (e) { R.exportTexte(d.nom, d.html, false); return; }
    let cadre = false; try { cadre = window.self !== window.top; } catch (e) { cadre = true; }
    if (cadre) { R.exportTexte(d.nom, d.html, true); return; } /* dans un cadre, un téléchargement bloqué ne se détecte pas */
    R.closeModal(); R.toast('Fichier téléchargé : ouvrez-le puis imprimez (Ctrl+P)', 'good');
  });

  /* ---------- Actions globales ---------- */
  Object.assign(R.actions, {
    loginCode(f, fd) { if (R.ui.baseIllisible && !R.ui.baseIllisibleAccepte) { R.toast('Téléchargez d’abord vos données, ou choisissez « Continuer avec une base neuve »', 'crit'); return; } const saisi = String(fd.get('code') || '').trim(), code = saisi.toUpperCase(); const u = S.users.find(x => x.actif && String(x.code).toUpperCase() === code); if (u) { u.derniere = R.today(); if (S.codeNeuf && String(u.code) === S.codeNeuf) delete S.codeNeuf; R.finirConnexion(u.id); return; } /* aucun code d'équipe : code de secours ? (vérification asynchrone ; même message de refus, pour ne rien révéler) */ R.verifierSecours(saisi).then(ok => { if (!ok) { R.toast('Code inconnu ou désactivé', 'crit'); return; } if (S.user) return; /* une autre connexion a abouti entre-temps */ S.user = SECOURS_ID; R.journal('Connexion par le code de secours (accès complet)', true); R.finirConnexion(SECOURS_ID); }); },
    loginFill(el) { const i = document.getElementById('login-code'); i.value = el.dataset.code; i.form.requestSubmit(); },
    logout() { R.session(null); S.route = { page: 'dashboard', params: {} }; R.ui.w = null; R.ui.cfgEdit = null; R.ui.synthOpen = {}; R.ui.filtres = {}; R.saveUi(); R.save(); R.render(); },
    closeModal() { R.closeModal(); },
    imprimer() { R.imprimer(); }, telechargerDoc() { R.telechargerDoc(); },
    toggleRail() { const r = document.getElementById('rail'); r.classList.toggle('open'); let b = document.getElementById('rail-backdrop'); if (r.classList.contains('open')) { if (!b) { b = document.createElement('div'); b.id = 'rail-backdrop'; b.className = 'rail-backdrop'; b.setAttribute('data-action', 'toggleRail'); document.body.appendChild(b); } } else if (b) b.remove(); },
    globalSearch(el) {
      const q = el.value.trim().toLowerCase(); const box = document.getElementById('search-results'); if (q.length < 2) { box.innerHTML = ''; return; }
      const res = S.patients.filter(p => (p.nom + ' ' + p.prenom + ' ' + p.ipp).toLowerCase().includes(q)).slice(0, 6);
      box.innerHTML = res.length ? `<div class="search-results">${res.map(p => `<button type="button" data-go="patient" data-params='${R.params({ id: p.id })}'><div class="avatar" style="width:26px;height:26px;font-size:10px">${R.initials(p.prenom, p.nom)}</div><div><b>${R.esc(R.nomComplet(p))}</b> <span class="mono muted">${R.esc(p.ipp)}</span></div><span class="muted small" style="margin-left:auto">${R.esc(R.proto(p.protocoleId)?.dci || '')}</span></button>`).join('')}</div>` : `<div class="search-results"><div class="empty" style="padding:14px">Aucun patient</div></div>`;
    },
    calPicker(el) { const pk = R.ui.cal.picker; R.ui.cal.picker = pk && pk.nav === el.dataset.nav ? null : { nav: el.dataset.nav, annee: +el.dataset.annee }; R.render(); },
    calPickerAnnee(el) { if (R.ui.cal.picker) { R.ui.cal.picker.annee += +el.dataset.delta; R.render(); } },
    calPickerFermer() { R.ui.cal.picker = null; R.render(); },
    pickPatient(el) {
      const q = el.value.trim().toLowerCase(); const box = el.parentElement.querySelector('.picker-results'); const hidden = el.parentElement.querySelector('input[type=hidden]'); hidden.value = '';
      if (q.length < 1) { box.innerHTML = ''; return; }
      const res = S.patients.filter(p => (p.nom + ' ' + p.prenom + ' ' + p.ipp).toLowerCase().includes(q)).sort((a, b) => a.nom.localeCompare(b.nom)).slice(0, 8);
      box.innerHTML = res.length ? res.map(p => `<button type="button" data-action="pickPatientChoisir" data-id="${R.esc(p.id)}" data-label="${R.esc(R.nomComplet(p) + ' — ' + p.ipp)}"><span class="avatar" style="width:24px;height:24px;font-size:10px">${R.initials(p.prenom, p.nom)}</span><b>${R.esc(R.nomComplet(p))}</b> <span class="mono muted small">${R.esc(p.ipp)}</span> <span class="muted small">· ${R.esc(R.proto(p.protocoleId)?.dci || '')}</span></button>`).join('') : '<div class="empty" style="padding:10px">Aucun patient</div>';
    },
    pickPatientChoisir(el) { const box = el.closest('.picker'); box.querySelector('input[type=hidden]').value = el.dataset.id; box.querySelector('.picker-input').value = el.dataset.label; box.querySelector('.picker-results').innerHTML = ''; },
    secoursAccueil() { S.route = { page: 'dashboard', params: {} }; R.save(); R.render(); }, secoursRecharger() { location.reload(); },
    exporterBase() { if (!R.can('equipe', 'w')) { R.toast('Connectez-vous avec un accès complet pour exporter', 'crit'); return; } S.derniereSauvegarde = R.today(); R.save(); const txt = R.texteBase(); const nom = `ryze-sauvegarde-${R.today()}.json`; try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {} R.modal({ title: 'Export de la base', body: `<p class="small" style="margin:0 0 8px">Le fichier <b>${nom}</b> a été proposé au téléchargement. Si rien ne s’est passé, copiez le contenu ci-dessous dans un fichier texte.</p><textarea id="export-txt" readonly style="min-height:160px;font-family:'IBM Plex Mono',monospace;font-size:11px"></textarea>`, foot: `<button type="button" class="btn" data-action="copierExport">Copier</button><button type="button" class="btn primary" data-action="closeModal">Fermer</button>` }); const ta = document.getElementById('export-txt'); if (ta) ta.value = txt; R.render(); },
    copierExport() { const t = document.getElementById('export-txt'); t.select(); try { document.execCommand('copy'); R.toast('Copié dans le presse-papiers', 'good'); } catch (e) { R.toast('Sélectionnez le texte et copiez-le manuellement', 'warn'); } },
    /* import d'un fichier Ryze : soit ajout des seuls dossiers absents (codes, protocoles, paramètres et dossiers actuels conservés), soit remplacement complet (restauration d'une sauvegarde) */
    importerBase() { if (!R.can('equipe', 'w')) { R.toast('Réservé à l’accès complet', 'crit'); return; } R.modal({ title: 'Importer un fichier HDJ', body: `<p class="small" style="margin:0 0 8px">Choisissez un fichier exporté par HDJ <b>ou</b> collez son contenu (texte copié depuis « Exporter la base »), puis la façon de l’importer.</p><input type="file" id="import-file" accept="application/json,.json" aria-label="Fichier exporté par HDJ"><textarea id="import-txt" aria-label="Contenu exporté à coller" placeholder="…ou collez ici le contenu exporté (commence par {&quot;version&quot;:…)" style="min-height:90px;margin-top:8px;font-family:'IBM Plex Mono',monospace;font-size:11px"></textarea><div class="stack" style="margin-top:12px;gap:8px"><label class="row" style="gap:8px;align-items:flex-start;cursor:pointer"><input type="radio" name="import-mode" value="ajouter" checked style="margin-top:3px"><span><b>Ajouter seulement les dossiers absents</b><br><span class="small ink2">Vos codes d’accès, protocoles, paramètres et dossiers actuels sont conservés ; seuls les dossiers du fichier qui n’existent pas encore ici sont ajoutés. Un récapitulatif est affiché avant.</span></span></label><label class="row" style="gap:8px;align-items:flex-start;cursor:pointer"><input type="radio" name="import-mode" value="remplacer" style="margin-top:3px"><span><b>Remplacer toute la base</b><br><span class="small ink2">Restauration d’une sauvegarde : <b>toutes les données actuelles sont remplacées</b> par celles du fichier.</span></span></label></div>`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="button" class="btn primary" data-action="importerBaseOk">Continuer</button>` }); },
    importerBaseOk() {
      if (!R.can('equipe', 'w')) return; const f = (document.getElementById('import-file') || {}).files ? document.getElementById('import-file').files[0] : null; const colle = ((document.getElementById('import-txt') || {}).value || '').trim();
      if (!f && !colle) { R.toast('Choisissez un fichier ou collez le contenu exporté', 'crit'); return; }
      if (f && colle) { R.toast('Choisissez un fichier OU collez le contenu, pas les deux : videz la zone de texte ou retirez le fichier', 'warn'); return; }
      const mode = (document.querySelector('input[name="import-mode"]:checked') || {}).value || 'ajouter';
      /* même traitement pour un fichier choisi ou un texte collé (poste où les fichiers sont bloqués) */
      const traiter = (texte, nom) => {
        let s; try { s = JSON.parse(texte); if (!s || !Array.isArray(s.patients) || !Array.isArray(s.users) || !s.settings || typeof s.settings !== 'object' || !Array.isArray(s.protocoles)) throw new Error('format'); } catch (e) { R.toast(f ? 'Fichier invalide' : 'Texte collé invalide : copiez tout le contenu affiché par « Exporter la base »', 'crit'); return; }
        if (+s.version > VERSION) { R.toast('Ce fichier vient d’une version plus récente de HDJ : mettez à jour l’application avant de l’importer', 'crit'); return; }
        /* tout élément de liste (dossiers, séances, notes, contrôles, bilan, rendez-vous, protocoles, codes) doit être un objet : fichier abîmé refusé plutôt que nettoyé en silence */
        { const bad = [], liste = (L, nom) => { if (L == null) return; if (!Array.isArray(L)) { bad.push(nom); return; } L.forEach((x, i) => { if (!estObjet(x)) bad.push(`${nom}[${i}]`); }); };
          liste(s.patients, 'patients'); liste(s.users, 'users'); liste(s.protocoles, 'protocoles'); liste(s.rdv, 'rdv'); s.patients.forEach((p, i) => { if (estObjet(p)) ['cures', 'notes', 'surveillance', 'bilan'].forEach(k => liste(p[k], `patients[${i}].${k}`)); });
          if (bad.length) { R.toast(`${f ? 'Fichier refusé' : 'Texte collé refusé'} : élément invalide (${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '…' : ''})`, 'crit'); return; } }
        try { s = migrer(s); } catch (e) { R.toast('Fichier impossible à mettre à niveau : ' + (e && e.message), 'crit'); return; }
        /* identifiants insérés tels quels dans les attributs HTML (data-pid, data-id…) : refusés s'ils sortent du format produit par l'application (R.uid, démonstration) ; numéros de séance entiers */
        { const ID = /^[A-Za-z0-9_-]{1,64}$/, bad = new Set(); const walk = (o, chemin) => { if (Array.isArray(o)) return o.forEach(x => walk(x, chemin)); if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object') walk(v, chemin + '.' + k); else if ((k === 'id' || /Id$/.test(k)) && v != null && v !== '' && !ID.test(String(v))) bad.add(chemin + '.' + k); } }; walk(s.patients, 'patients'); walk(s.rdv, 'rdv'); walk(s.users, 'users'); walk(s.protocoles, 'protocoles'); if (s.user != null && !ID.test(String(s.user))) bad.add('user'); s.patients.forEach(p => (p.cures || []).forEach(c => { if (c && c.n != null && !Number.isInteger(+c.n)) bad.add('patients.cures.n'); })); if (bad.size) { R.toast((f ? 'Fichier refusé' : 'Texte collé refusé') + ' : identifiants invalides (' + [...bad].slice(0, 4).join(', ') + ')', 'crit'); return; } }
        if (mode === 'remplacer' && !(s.users || []).some(u => u && u.actif && u.role === 'complet')) { R.toast('Ce fichier ne contient aucun accès complet actif : le remplacer bloquerait l’administration de la base (Équipe, export, import)', 'crit'); return; }
        R.ui.importBase = { s, nom, mode };
        if (mode === 'remplacer') { R.modal({ title: 'Remplacer toute la base ?', body: `<p style="margin:0 0 8px">${f ? `Le fichier <b>${R.esc(nom)}</b>` : 'Le contenu collé'} contient ${R.pluriel(s.patients.length, 'dossier', 'dossiers')}, ${R.pluriel((s.protocoles || []).length, 'protocole', 'protocoles')} et ${R.pluriel(s.users.length, 'code d’accès', 'codes d’accès')}.</p><p class="small" style="margin:0">${R.texteCopieAvant()} Les protocoles, codes d’accès et paramètres actuels sont aussi remplacés.</p>`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="button" class="btn danger" data-action="importerRemplacerOk">Remplacer toute la base</button>` }); return; }
        const plan = R.planImportAjout(s); R.ui.importBase.plan = plan;
        const li = (l, cls) => l.length ? `<ul class="doc-list" style="margin:4px 0 10px;padding-left:18px">${l.map(x => `<li${cls ? ` class="${cls}"` : ''}>${x}</li>`).join('')}</ul>` : '';
        R.modal({ title: 'Ajouter les dossiers absents', wide: true, body: `<p style="margin:0 0 8px">${f ? `Fichier <b>${R.esc(nom)}</b>` : 'Contenu collé'} : ${R.pluriel(s.patients.length, 'dossier')}.</p>
          <div><b>${plan.ajouts.length} à ajouter</b></div>${li(plan.ajouts.map(x => `${R.esc(R.nomComplet(x.q))} · n° ${R.esc(x.q.ipp || '—')} · ${R.esc((R.proto(x.q.protocoleId) || {}).dci || x.q.protocoleId || '—')}${x.medecinRemplace ? ' <span class="small ink2">(médecin référent inconnu ici : vous serez indiqué)</span>' : ''}`))}
          <div><b>${R.pluriel(plan.presents.length, 'déjà présent', 'déjà présents')}</b> <span class="small ink2">— conservés tels quels, rien n’est modifié</span></div>${li(plan.presents.map(x => `${R.esc(R.nomComplet(x.q))} <span class="small ink2">(${x.motif})</span>`))}
          <div><b>${R.pluriel(plan.ignores.length, 'ignoré')}</b></div>${li(plan.ignores.map(x => `${R.esc(R.nomComplet(x.q))} <span class="small ink2">(${x.motif})</span>`))}
          ${plan.rdv.length ? `<p class="small ink2" style="margin:0">${plan.rdv.length} rendez-vous de ces dossiers seront aussi ajoutés.</p>` : ''}
          <p class="small ink2" style="margin:8px 0 0">Codes d’accès, protocoles, paramètres et dossiers actuels : inchangés.</p>`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="button" class="btn primary" data-action="importerAjoutOk"${plan.ajouts.length ? '' : ' disabled'}>Ajouter ${R.pluriel(plan.ajouts.length, 'dossier')}</button>` });
      };
      if (f) { const rd = new FileReader(); rd.onload = () => traiter(rd.result, f.name); rd.readAsText(f); } else traiter(colle, 'texte collé');
    },
    fsChoisir() { if (!R.fs.dispo()) { R.toast('Sauvegarde automatique non disponible dans ce navigateur : utilisez Microsoft Edge 86 ou plus récent (non bloqué par une stratégie), sinon Paramètres → Exporter la base', 'crit'); return; } R.fs.choisir().then(ok => { R.toast(ok ? `Sauvegarde automatique activée dans « ${R.fs.etat.nom} »` : R.fs.etat.plusRecent ? 'Dossier choisi : il contient un ryze-base.json plus récent que la base de ce navigateur, rien n’a été écrasé — importez-le (Importer un fichier → Remplacer toute la base)' : 'Dossier choisi, mais l’écriture a échoué : ' + R.fs.etat.erreur, ok ? 'good' : 'crit'); R.render(); }).catch(e => { if (!(e && e.name === 'AbortError')) R.toast('Impossible de choisir un dossier ici : ' + ((e && e.message) || ''), 'crit'); }); },
    fsReprendre() { R.fs.reprendre(true).then(ok => { if (ok) R.fs.ecrire().then(() => R.render()); R.toast(ok ? 'Sauvegarde automatique réactivée' : 'Autorisation refusée : choisissez à nouveau le dossier', ok ? 'good' : 'warn'); R.render(); }); },
    fsEcrire() { R.fs.ecrire().then(ok => { R.toast(ok ? `Base enregistrée dans « ${R.fs.etat.nom} »` : R.fs.etat.plusRecent ? 'Rien n’a été écrit : ryze-base.json est plus récent que la base de ce navigateur — importez-le' : 'Écriture impossible : ' + R.fs.etat.erreur, ok ? 'good' : 'crit'); R.render(); }); },
    fsArreter() { R.fs.arreter().then(() => { R.toast('Sauvegarde automatique arrêtée (les fichiers déjà écrits sont conservés)', 'warn'); R.render(); }); },
    importerRemplacerOk() { if (!R.can('equipe', 'w') || illisibleBloque()) return; const b = R.ui.importBase; if (!b || b.mode !== 'remplacer') return; if (!(b.s.users || []).some(u => u && u.actif && u.role === 'complet')) return; R.closeModal();
      R.avantDestruction('import-remplacement', c => { if (R.ui.importBase !== b) return; const n0 = S.patients.length, moi = S.user; remplacer(b.s); S.user = moi; S.dirty = true; S.modifieLe = new Date().toISOString();
        R.journal(`Base remplacée par import — ${b.nom} : ${R.pluriel(S.patients.length, 'dossier', 'dossiers')} ; base précédente : ${R.pluriel(n0, 'dossier', 'dossiers')}${c && c.nom ? ` (copie de sécurité ${c.nom})` : ''}`, true);
        R.session(null); R.ui.importBase = null; R.fs.lever(); /* ryze-base.json plus récent protégé : la base importée peut l'écraser (copié d'abord) */ R.save(); R.render(); R.toast('Base importée : reconnectez-vous', 'good'); }); },
    importerAjoutOk() {
      if (!R.can('equipe', 'w')) return; const b = R.ui.importBase; if (!b || !b.plan || !b.plan.ajouts.length) return; const plan = b.plan;
      plan.ajouts.forEach(x => { const q = JSON.parse(JSON.stringify(x.q)); if (x.medecinRemplace) q.medecinId = S.user; S.patients.push(q); });
      S.rdv = S.rdv || []; plan.rdv.forEach(r => S.rdv.push(JSON.parse(JSON.stringify(r))));
      try { R.rafraichirCiblesTdm(S); } catch (e) {} /* cibles des dosages importés : réglage de CETTE base (le fichier a été migré avec le sien) ; cible saisie à la main intacte */
      R.journal(`Import en ajout — ${R.pluriel(plan.ajouts.length, 'dossier ajouté', 'dossiers ajoutés')} depuis ${b.nom}${plan.presents.length ? `, ${R.pluriel(plan.presents.length, 'déjà présent', 'déjà présents')}` : ''}${plan.ignores.length ? `, ${R.pluriel(plan.ignores.length, 'ignoré')}` : ''}`);
      R.ui.importBase = null; if (R.touch() === false) return; R.closeModal(); R.go('patients'); R.toast(`${R.pluriel(plan.ajouts.length, 'dossier ajouté', 'dossiers ajoutés')}`, 'good');
    },
    resetDemo() { if (illisibleBloque()) return; if (S.dirty && !R.can('equipe', 'w')) return; R.reset(); }, viderDemo() { if (illisibleBloque()) return; if (S.dirty && !R.can('equipe', 'w')) return; R.vider(); },
    /* base illisible : « Continuer avec une base neuve » seulement après le téléchargement des données (ou « j'ai téléchargé »), confirmé, avec une copie de sécurité */
    bakConfirme(el) { R.ui.bakConfirme = !!el.checked; R.render(); },
    baseNeuve() { if (!R.ui.baseIllisible || R.ui.baseIllisibleAccepte) return; if (!R.ui.bakTelecharge && !R.ui.bakConfirme) { R.toast('Téléchargez d’abord vos données (ou cochez « J’ai déjà téléchargé ou mis de côté ces données »)', 'crit'); return; } R.modal({ title: 'Continuer avec une base neuve ?', body: `<p style="margin:0 0 8px">Vos données d’origine (illisibles par cette version) seront remplacées dans ce navigateur par une base neuve. Elles restent dans la copie de secours de ce navigateur${R.ui.copieOk ? '' : ' — <b>aucune copie n’a pu être faite ici (espace plein) : le fichier téléchargé est la seule copie</b>'}.</p><p class="small" style="margin:0">Une copie de sécurité est faite juste avant : ${R.fs.handle && R.fs.etat.actif ? `fichier <b>ryze-avant-base-neuve-…json</b> dans le dossier « ${R.esc(R.fs.etat.nom)} »` : R.ui.bakTelecharge ? 'fichier déjà téléchargé' : 'fichier <b>ryze-avant-base-neuve-…json</b> téléchargé'}. La sauvegarde sur disque reste suspendue jusqu’au prochain lancement.</p>`, foot: `<button type="button" class="btn" data-action="closeModal">Annuler</button><button type="button" class="btn danger" data-action="baseNeuveOk">Continuer avec une base neuve</button>` }); },
    baseNeuveOk() { if (!R.ui.baseIllisible || R.ui.baseIllisibleAccepte || (!R.ui.bakTelecharge && !R.ui.bakConfirme)) return; let raw = R.ui.rawIllisible || null; try { raw = raw || localStorage.getItem(KEY + '.bak'); } catch (e) {} R.closeModal(); R.avantDestruction('base-neuve', () => { R.ui.baseIllisibleAccepte = true; R.render(); R.toast('Base neuve : pensez à réimporter vos données une fois l’application mise à jour', 'warn'); }, raw || '{}', !!R.ui.bakTelecharge); },
    telechargerBak() { let raw = R.ui.rawIllisible || null; try { raw = raw || localStorage.getItem(KEY + '.bak'); } catch (e) {} if (!raw) { R.toast('Aucune copie trouvée', 'crit'); return; } if (!telechargerTexte(`ryze-copie-${R.today()}.json`, raw)) { R.toast('Téléchargement impossible', 'crit'); return; } R.ui.bakTelecharge = true; R.toast('Copie téléchargée', 'good'); if (!S.user) R.render(); },
    /* copie de la base d'origine (.bak) : suppression confirmée, réservée à l'accès complet (Paramètres) */
    bakSupprimer() { if (!R.can('equipe', 'w')) return; R.confirmer('Supprimer la copie de la base d’origine ?', 'Cette copie (base qui n’avait pas pu être chargée) sera effacée de ce navigateur. Faites-le seulement après l’avoir téléchargée et réimportée.', 'bakSupprimerOk'); },
    bakSupprimerOk() { if (!R.can('equipe', 'w')) return; try { localStorage.removeItem(KEY + '.bak'); } catch (e) {} R.ui.bakPresent = false; R.journal('Copie de la base d’origine supprimée de ce navigateur', true); if (R.touch() === false) return; R.closeModal(); R.toast('Copie supprimée', 'good'); R.render(); },
    bandeauMasquer() { R.ui.saveErrPrecedente = false; R.bandeau(); },
    secoursTelecharger() { if (S.user) return; let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {} if (!telechargerTexte(`ryze-copie-${R.today()}.json`, raw || R.texteBase())) R.toast('Téléchargement impossible', 'crit'); },
    viderDemoConfirm() { if (illisibleBloque()) return; if (S.dirty && !R.can('equipe', 'w')) { R.toast('Réservé à l’accès complet', 'crit'); return; } R.confirmer('Démarrer avec une base vide ?', `${S.dirty ? `${R.texteCopieAvant()} Tous les dossiers et rendez-vous seront retirés.` : 'Les patients et rendez-vous de démonstration seront supprimés.'} Les protocoles, les paramètres et les codes d’accès sont conservés, sauf les codes de démonstration : ils sont désactivés et, si vous en utilisez un, un nouveau code d’accès complet vous sera donné.`, 'viderDemo'); }
  });

  /* ---------- Délégation d'événements ---------- */
  /* actions réservées : vérifiées ici quel que soit le bouton qui les déclenche */
  let pointeurDebut = null; document.addEventListener('pointerdown', e => { pointeurDebut = e.target; }, true);
  document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#modal-root form')) R.ui.modalSale = true; }, true);
  document.addEventListener('change', e => { if (e.target.closest && e.target.closest('#modal-root form')) R.ui.modalSale = true; }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('tabindex') === '0' && (e.target.dataset.go || e.target.dataset.action) && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); e.target.click(); } });
  const DROITS = { userSave: ['equipe', 'w'], userRole: ['equipe', 'w'], userToggle: ['equipe', 'w'], userSupprimer: ['equipe', 'w'], userSupprimerOk: ['equipe', 'w'], userCode: ['equipe', 'w'], settingsSave: ['equipe', 'w'], protoEditer: ['protocoles', 'w'], protoSupprimer: ['protocoles', 'w'], protoSupprimerOk: ['protocoles', 'w'], protoArchiver: ['protocoles', 'w'], protoReactiver: ['protocoles', 'w'], protoSave: ['protocoles', 'w'], protoAddStep: ['protocoles', 'w'], protoDelStep: ['protocoles', 'w'], protoAddVariante: ['protocoles', 'w'], patientModifier: ['dossier', 'w'], patientSave: ['dossier', 'w'], protoChanger: ['dossier', 'w'], chgValider: ['dossier', 'w'], protoChangerSave: ['dossier', 'w'], posologieModifier: ['dossier', 'w'], posologieSave: ['dossier', 'w'], patientTerminer: ['dossier', 'w'], patientTerminerSave: ['dossier', 'w'], patientRouvrir: ['dossier', 'w'], cycleEditer: ['dossier', 'w'], cycleSave: ['dossier', 'w'], planModifier: ['dossier', 'w'], planSave: ['dossier', 'w'], wCreate: ['dossier', 'w'], wCreatePrint: ['dossier', 'w'], patientSuspendre: ['dossier', 'w'], patientSuspendreSave: ['dossier', 'w'], patientReprendre: ['dossier', 'w'], prolongerPlan: ['dossier', 'w'], cureModifier: ['dossier', 'w'], cureModifierSave: ['dossier', 'w'], cureAjouter: ['dossier', 'w'], cureAjouterSave: ['dossier', 'w'], survAjouter: ['dossier', 'w'], survAjouterSave: ['dossier', 'w'], bilanAjouter: ['cures', 'w'], bilanAjoutOuvrir: ['cures', 'w'], bilanCorriger: ['cures', 'w'], wHomonyme: ['dossier', 'w'], wAtcd: ['dossier', 'w'], wPremiereOn: ['dossier', 'w'], wPremiere: ['dossier', 'w'], retroOuvrir: ['dossier', 'w'], retroModifier: ['dossier', 'w'], retroModifierW: ['dossier', 'w'], retroSupprimerW: ['dossier', 'w'], retroChamp: ['dossier', 'w'], retroGenerer: ['dossier', 'w'], retroEcart: ['dossier', 'w'], retroAjouterLigne: ['dossier', 'w'], retroSupprimerLigne: ['dossier', 'w'], retroLigne: ['dossier', 'w'], retroEnregistrer: ['dossier', 'w'], retroSupprimer: ['dossier', 'w'], retroSupprimerOk: ['dossier', 'w'], bilanSupprimer: ['cures', 'w'], bilanSupprimerOk: ['cures', 'w'], survAnnuler: ['dossier', 'w'], survAnnulerConfirm: ['dossier', 'w'], survRetablir: ['dossier', 'w'], rdvAjouter: ['planning', 'w'], rdvSave: ['planning', 'w'], rdvSupprimer: ['planning', 'w'], rdvSupprimerOk: ['planning', 'w'], importerBase: ['equipe', 'w'], importerBaseOk: ['equipe', 'w'], importerRemplacerOk: ['equipe', 'w'], importerAjoutOk: ['equipe', 'w'], noteModifier: ['equipe', 'w'], noteModifierSave: ['equipe', 'w'], noteSupprimer: ['equipe', 'w'], noteSupprimerOk: ['equipe', 'w'], fsChoisir: ['equipe', 'w'], fsReprendre: ['equipe', 'w'], fsEcrire: ['equipe', 'w'], fsArreter: ['equipe', 'w'], cureSupprimer: ['equipe', 'w'], cureSupprimerOk: ['equipe', 'w'], bakSupprimer: ['equipe', 'w'], bakSupprimerOk: ['equipe', 'w'], cycleSupprimer: ['equipe', 'w'], cycleSupprimerOk: ['equipe', 'w'], cureAjouterDose: ['dossier', 'w'], exporterBase: ['equipe', 'w'], crChamp: ['dossier', 'w'], crRegenerer: ['dossier', 'w'], crRestaurer: ['dossier', 'w'] };
  /* droits des actions ajoutées par un autre fichier : R.ajouterDroits({ nomAction: ['module', 'r'|'w'] }) — fusionné dans DROITS, vérifié par R.autorise */
  R.ajouterDroits = obj => { Object.keys(obj || {}).forEach(k => { const v = obj[k]; if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && (v[1] === 'r' || v[1] === 'w')) DROITS[k] = [v[0], v[1]]; }); return DROITS; };
  R.autorise = nom => { const d = DROITS[nom]; if (!d || R.can(d[0], d[1])) return true; R.toast('Action réservée à l’accès complet', 'crit'); return false; };
  document.addEventListener('click', e => { const sum = e.target.closest && e.target.closest('details.menu > summary'); R.fermerMenus(sum ? sum.parentElement : null); }, true); /* clic sur le « ⋯ » : bascule ce menu seul ; clic ailleurs ou sur une de ses actions : menus fermés */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-action]');
    if (!t) { if (e.target.classList.contains('modal-overlay') && pointeurDebut === e.target) R.fermerModalDemande(); return; }
    if (t.dataset.go) { let p = {}; try { p = t.dataset.params ? JSON.parse(t.dataset.params) : {}; } catch (err) {} R.go(t.dataset.go, p); return; }
    const fn = R.actions[t.dataset.action]; if (fn && R.autorise(t.dataset.action)) fn(t, e);
  });
  document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); const fn = R.actions[f.dataset.form]; if (fn && R.autorise(f.dataset.form)) fn(f, new FormData(f)); });
  document.addEventListener('change', e => { const t = e.target.closest('[data-change]'); if (t) { const fn = R.actions[t.dataset.change]; if (fn && R.autorise(t.dataset.change)) fn(t, e); } });
  document.addEventListener('input', e => { const t = e.target.closest('[data-input]'); if (t) { const fn = R.actions[t.dataset.input]; if (fn) fn(t, e); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const menu = document.querySelector('details.menu[open]'); if (menu) { R.fermerMenus(); const sm = menu.querySelector('summary'); if (sm) sm.focus(); return; } /* Échap ferme d’abord le menu ouvert, puis la fenêtre */ R.fermerModalDemande(); return; } if (e.key !== 'Tab') return; /* fenêtre ouverte : Tab et Maj+Tab restent dans la fenêtre */ const m = document.querySelector('#modal-root .modal'); if (!m) return; const f = [...m.querySelectorAll('button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, a[href], [contenteditable="true"], [tabindex="0"]')].filter(x => x.getClientRects().length); if (!f.length) { e.preventDefault(); return; } const a = f[0], z = f[f.length - 1], cur = document.activeElement; if (!m.contains(cur)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } else if (e.shiftKey && cur === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && cur === z) { e.preventDefault(); a.focus(); } });
  document.addEventListener('mousemove', e => { const tip = document.getElementById('tooltip'); const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.hidden = true; return; } tip.textContent = t.dataset.tip; tip.hidden = false; const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8); tip.style.left = x + 'px'; tip.style.top = (e.clientY + 14) + 'px'; });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) { const b = document.getElementById('search-results'); if (b) b.innerHTML = ''; } });

  window.addEventListener('DOMContentLoaded', R.render);
  if (document.readyState !== 'loading') setTimeout(R.render, 0);
})(window.RYZE);
