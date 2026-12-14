/* =====================================================================
   Ryze — suivi.js : bilans de surveillance structurés
   (clinique à chaque séance, endoscopique, biologique, radiologique),
   plan de surveillance configurable, formulaires de saisie, tableaux
   ===================================================================== */
'use strict';
(function (R) {
  R.actions = R.actions || {};
  const esc = s => R.esc(s);

  /* ---------- Référentiel des bilans (validé par le service) ---------- */
  R.PERIODES = [[14, '2 semaines'], [30, '1 mois'], [91, '3 mois'], [182, '6 mois'], [365, '1 an']];
  R.periodeDecompose = j => { j = +j; if (!j) return null; const m = Math.round(j / 30.44); if (m >= 1 && Math.abs(j - m * 30.44) < 1.6) return { n: m, u: 'mois' }; if (j % 7 === 0) return { n: j / 7, u: 'sem' }; return { n: Math.max(1, Math.round(j / 7)), u: 'sem' }; };
  R.periodeJours = (n, u) => u === 'mois' ? Math.round(n * 30.44) : n * 7;
  R.periodeLabel = j => { if (j === 'cure') return 'à chaque séance'; const p = R.PERIODES.find(x => x[0] === +j); if (p) return p[1]; const d = R.periodeDecompose(j); if (!d) return '—'; return d.u === 'mois' ? `tous les ${d.n} mois` : d.n === 1 ? 'chaque semaine' : `toutes les ${d.n} semaines`; };
  /* lit la période choisie dans un sélecteur (liste standard, ou nombre + unité si « Personnalisé ») */
  R.lirePeriode = el => { if (el.dataset.part) { const w = el.closest('.per'); const n = Math.max(1, +w.querySelector('[data-part="n"]').value || 1); const u = w.querySelector('[data-part="u"]').value; return R.periodeJours(n, u); } if (el.value === 'custom') return 28; if (el.value === '') return null; return +el.value; };
  R.BILANS = [
    { id: 'clinique', label: 'Bilan clinique', periode: 'cure', desc: 'rempli à chaque séance, dans la fenêtre « Fait »', items: [
      { id: 'clin', label: 'Examen clinique de la séance', type: 'clinique', desc: 'le poids et les remarques sont toujours relevés ; cochez les autres éléments à examiner', fixe: true, sous: [
        { id: 'taille', label: 'Taille' }, { id: 'puberte', label: 'Puberté (Tanner)' }, { id: 'digestif', label: 'Syndrome digestif' }, { id: 'douleur', label: 'Douleur articulaire / abdominale' }, { id: 'fievre', label: 'Fièvre et température' }, { id: 'perineal', label: 'Signes cutanés · atteinte périnéale' }
      ] }
    ] },
    { id: 'endo', label: 'Bilan endoscopique', periode: 365, items: [
      { id: 'colo', label: 'Coloscopie', desc: 'score endoscopique (SES-CD / Mayo), biopsies' },
      { id: 'fogd', label: 'Fibroscopie haute (FOGD)', desc: 'atteinte haute, symptômes digestifs hauts', defaut: false },
      { id: 'recto', label: 'Rectoscopie' }
    ] },
    { id: 'bio', label: 'Bilan biologique', periode: 91, items: [
      { id: 'biostd', label: 'Bilan biologique standard', type: 'composite', desc: 'décochez les analyses non souhaitées', sous: [
        { id: 'nfs', label: 'NFS', unite: '' }, { id: 'crp', label: 'CRP', unite: 'mg/L' }, { id: 'transa', label: 'ASAT / ALAT', unite: 'UI/L' }, { id: 'b12', label: 'Vitamine B12', unite: 'pg/mL' }, { id: 'alb', label: 'Albumine', unite: 'g/L' }, { id: 'ferr', label: 'Ferritine', unite: 'ng/mL' }
      ] },
      { id: 'vit', label: 'Dosage vitaminique', type: 'libre', desc: 'saisissez le dosage souhaité et sa période ; plusieurs possibles', placeholder: 'ex. vitamine D, folates, zinc' },
      { id: 'calpro', label: 'Calprotectine fécale', periode: 182, unite: 'µg/g', cible: '< 250 µg/g' },
      { id: 'tdm', label: 'Dosage de l’anti-TNF (taux résiduel : infliximab, adalimumab…)', periodeChoix: true, unite: 'µg/mL', cible: 'résiduel selon la molécule : infliximab ≥ 5 µg/mL, adalimumab ≥ 7,5 µg/mL ; atteinte périnéale : infliximab ≥ 10, adalimumab ≥ 12', defaut: false }, /* texte remplacé à la lecture par R.cibleTdmGenerique() (réglage de Paramètres) */
      { id: 'actnf', label: 'Suivi annuel des anticorps anti-TNF', periode: 365, defaut: false }
    ] },
    { id: 'radio', label: 'Bilan radiologique', periode: 365, items: [
      { id: 'irm', label: 'Entéro-IRM' },
      { id: 'echo', label: 'Échographie abdominale avec doppler', periode: 182 }
    ] }
  ];
  R.itemBilan = id => { for (const g of R.BILANS) { const it = g.items.find(x => x.id === id); if (it) return Object.assign({ groupe: g }, it, it.id === 'tdm' && R.cibleTdmGenerique ? { cible: R.cibleTdmGenerique() } : {}); } return null; }; /* dosage : cible lue dans le réglage de Paramètres */
  /* compatibilité : R.surv(id) sert encore aux anciens dossiers, à la prolongation et à l'éditeur de protocoles */
  const survAncien = R.surv;
  R.surv = id => { const it = R.itemBilan(id); if (it) { const per = it.periode || it.groupe.periode; return { id: it.id, label: it.label, cat: it.groupe.label, mode: per === 'cure' ? 'cure' : 'periodique', tousLes: per === 'cure' ? null : per, cible: it.cible, type: it.type }; } return survAncien(id); };
  R.CATALOGUE_SURV = () => R.BILANS.flatMap(g => g.items.map(it => ({ id: it.id, cat: g.label, label: it.label })));
  /* Anciens contrôles du premier catalogue (avant le référentiel du service) : on garde uniquement
     les résultats déjà saisis des examens qui existent dans le référentiel (calprotectine, dosage anti-TNF,
     entéro-IRM, échographie, coloscopie), renommés ; tout le reste est retiré puis le plan du service
     est régénéré pour les échéances à venir. */
  const ANC_CATS = ['Clinique', 'Biologie', 'Pharmacologie', 'Morphologie', 'Sécurité'];
  const EQUIV = { calpro: 'calpro', tdm: 'tdm', irm: 'irm', echo: 'echo', endo: 'colo' };
  R.purgerAncienCatalogue = s => {
    const t = R.today(); let retires = 0, convertis = 0;
    (s.patients || []).forEach(p => {
      const anciens = (p.surveillance || []).filter(x => ANC_CATS.includes(x.cat)); if (!anciens.length) return;
      p.surveillance = p.surveillance.filter(x => {
        if (!ANC_CATS.includes(x.cat)) return true;
        const nid = EQUIV[x.id]; const it = nid && R.itemBilan(nid);
        if (x.statut === 'faite' && it) { x.id = nid; x.label = it.label; x.cat = it.groupe.label; x.type = it.type; x.unite = it.unite || x.unite; x.cible = it.cible || x.cible; convertis++; return true; }
        retires++; return false;
      });
      const pr = (s.protocoles || []).find(x => x.id === p.protocoleId);
      const cfg = p.planSurveillance || R.cfgDefaut(pr); p.planSurveillance = cfg;
      const cyc = p.cycleCourant || 1; const h = (p.historiqueProtocoles || []).find(x => x.cycle === cyc); const j0 = (h && h.dateDebut) || p.dateDebut; if (!j0) return;
      const prev = (p.cures || []).filter(c => c.statut === 'prevue').map(c => c.datePrevue).sort(); const fin = prev.length ? prev[prev.length - 1] : R.addDays(t, 365);
      const horizon = Math.max(R.diffDays(j0, fin), R.diffDays(j0, t) + 365);
      const gen = R.genererSurveillanceCfg(cfg, j0, horizon, cyc).filter(x => x.mode === 'cure' || x.echeance >= t);
      gen.forEach(g => {
        if (g.mode === 'cure') { if (!p.surveillance.some(x => x.mode === 'cure' && x.id === g.id)) p.surveillance.push(g); return; }
        const doublon = p.surveillance.some(x => x.id === g.id && (x.nom || '') === (g.nom || '') && x.statut !== 'annulee' && (x.echeance || x.dateFaite) && Math.abs(R.diffDays(x.echeance || x.dateFaite, g.echeance)) < 21);
        if (!doublon) p.surveillance.push(g);
      });
    });
    return { retires, convertis };
  };

  /* ---------- Configuration d'un plan de surveillance ---------- */
  R.cfgDefaut = proto => {
    const cfg = { groupes: {}, items: {} }; const ANC = { nfs: 'biostd', crp: 'biostd', bh: 'biostd', creat: 'biostd', endo: 'colo', coloscopie: 'colo', calprotectine: 'calpro', tdm: 'tdm' }; const defs = ((proto && proto.surveillanceDefaut) || []).map(id => ANC[id] || id); if (defs.includes('colo') && ((proto && proto.surveillanceDefaut) || []).includes('endo')) defs.push('recto');
    const antiTNF = proto && /TNF/.test(proto.classe || '');
    R.BILANS.forEach(g => g.items.forEach(it => { const on = it.fixe || defs.includes(it.id) || (it.defaut !== false && !defs.length) || (antiTNF && (it.id === 'tdm' || it.id === 'actnf')); cfg.items[it.id] = { on: !!on, periode: null, sous: it.sous ? it.sous.map(s => s.id) : undefined, entries: it.type === 'libre' ? [] : undefined }; if (it.id === 'tdm' && on && !cfg.items[it.id].periode) cfg.items[it.id].periode = 91; }));
    cfg.libres = {};
    return cfg;
  };
  R.cfgDepuisPatient = p => { if (p.planSurveillance) return JSON.parse(JSON.stringify(p.planSurveillance)); const cfg = R.cfgDefaut(null); Object.values(cfg.items).forEach(c => c.on = false); R.BILANS.forEach(g => g.items.forEach(it => { const e = p.surveillance.filter(s => s.id === it.id); if (e.length) { cfg.items[it.id].on = true; if (it.sous && e[0].sous) cfg.items[it.id].sous = e[0].sous; if (it.type === 'libre') cfg.items[it.id].entries = [...new Set(e.map(x => x.nom).filter(Boolean))].map(nom => ({ nom, periode: e.find(x => x.nom === nom).periode || 91 })); else if (e[0].periode) cfg.items[it.id].periode = e[0].periode; } })); cfg.items.clin.on = true;
    cfg.libres = {}; p.surveillance.filter(s => /^libre-/.test(s.id) && s.nom && s.statut !== 'annulee').forEach(s => { const gid = s.id.slice(6); cfg.libres[gid] = cfg.libres[gid] || []; if (!cfg.libres[gid].some(e => e.nom === s.nom)) cfg.libres[gid].push({ nom: s.nom, periode: s.periode || 91 }); });
    return cfg; };
  R.periodeItem = (cfg, g, it, c) => { if (it.periode === 'cure' || g.periode === 'cure') return 'cure'; return +(c && c.periode) || it.periode || +(cfg.groupes && cfg.groupes[g.id]) || g.periode; };
  R.genererSurveillanceCfg = (cfg, dateDebut, horizon, cycle) => {
    const out = []; horizon = horizon || 365;
    const serie = (g, it, per, extra) => { const base = Object.assign({ id: it.id, label: it.label, cat: g.label, type: it.type, cible: it.id === 'tdm' && R.cibleTdmGenerique ? R.cibleTdmGenerique() : it.cible, unite: it.unite, gen: true, cycle: cycle || 1 }, extra); /* dosage : cible du réglage, précisée par molécule et dossier dans R.alignerTdm */ if (per === 'cure') { out.push(Object.assign(base, { mode: 'cure', echeance: null, statut: 'cure' })); return; } per = Math.max(7, +per || 91); for (let j = per; j <= horizon; j += per) out.push(Object.assign({}, base, { mode: 'echeance', jour: j, echeance: R.addDays(dateDebut, j), statut: 'prevue', periode: per })); };
    R.BILANS.forEach(g => g.items.forEach(it => { const c = cfg.items && cfg.items[it.id]; if (!c || !c.on) return;
      if (it.type === 'libre') { (c.entries || []).filter(e => e.nom && e.nom.trim()).forEach(e => serie(g, it, +e.periode || R.periodeItem(cfg, g, it, c), { label: `${it.label} : ${e.nom.trim()}`, nom: e.nom.trim() })); return; }
      if (it.type === 'composite' && Array.isArray(c.sous) && !c.sous.length) return; /* aucune analyse cochée : rien à programmer */
      serie(g, it, R.periodeItem(cfg, g, it, c), it.sous ? { sous: (Array.isArray(c.sous) ? c.sous : it.sous.map(s => s.id)) } : {}); }));
    /* examens personnalisés ajoutés dans chaque bilan */
    Object.keys(cfg.libres || {}).forEach(gid => { const g = R.BILANS.find(x => x.id === gid); if (!g) return; (cfg.libres[gid] || []).filter(e => e.nom && e.nom.trim()).forEach(e => { const per = +e.periode || (g.periode === 'cure' ? 91 : (+(cfg.groupes && cfg.groupes[gid]) || g.periode)); serie(g, { id: 'libre-' + gid, label: e.nom.trim(), type: 'libre' }, per, { nom: e.nom.trim() }); }); });
    return out.sort((a, b) => (a.jour || 0) - (b.jour || 0));
  };

  /* Formulaire de configuration (assistant et dossier) — ctx : { get: () => cfg, after: fn } */
  R.formPlanSurveillance = (cfg) => {
    const perSel = (val, id, extra, vide) => { if (val !== '' && val != null && !R.periodeDecompose(val)) val = ''; /* période illisible (plan importé) : « suivre le bilan » */ const std = val === '' || val == null || R.PERIODES.some(p => p[0] === +val); const d = std ? null : R.periodeDecompose(val);
      return `<span class="per row" style="gap:4px;flex-wrap:nowrap"><select class="inline-input" aria-label="Période" data-change="${id}" ${extra}>${vide ? `<option value="">${esc(vide)}</option>` : ''}${R.PERIODES.map(p => `<option value="${p[0]}"${std && +val === p[0] ? ' selected' : ''}>${p[1]}</option>`).join('')}<option value="custom"${std ? '' : ' selected'}>Personnalisé…</option></select>${std ? '' : `<input type="number" min="1" max="520" class="inline-input w70" value="${d.n}" data-change="${id}" data-part="n" ${extra} title="nombre" aria-label="Nombre (période personnalisée)"><select class="inline-input" aria-label="Unité de la période" data-change="${id}" data-part="u" ${extra}><option value="sem"${d.u === 'sem' ? ' selected' : ''}>sem</option><option value="mois"${d.u === 'mois' ? ' selected' : ''}>mois</option></select>`}</span>`; };
    const libresGroupe = (g, gp) => { const L = (cfg.libres && cfg.libres[g.id]) || []; return `<div class="stack" style="width:100%;gap:6px;padding-top:8px;border-top:1px dashed var(--line)"><span class="small muted">Examens personnalisés de ce bilan</span>${L.map((e, i) => `<div class="row" style="gap:6px"><input type="text" class="inline-input" style="width:260px!important" value="${esc(e.nom || '')}" placeholder="ex. fibroscopie haute, capsule, IRM pelvienne, ostéodensitométrie" data-input="cfgGrpLibreNom" data-g="${g.id}" data-i="${i}">${perSel(e.periode || '', 'cfgGrpLibrePer', `data-g="${g.id}" data-i="${i}"`, g.periode === 'cure' ? '' : `suivre le bilan (${R.periodeLabel(gp)})`)}<button type="button" class="btn sm ghost" data-action="cfgGrpLibreDel" data-g="${g.id}" data-i="${i}" title="Retirer">${R.icon('x', 'ico')}</button></div>`).join('')}<div><button type="button" class="btn sm" data-action="cfgGrpLibreAdd" data-g="${g.id}">+ Ajouter un examen personnalisé</button></div></div>`; };
    return `<div class="stack">${R.BILANS.map(g => { const gp = +(cfg.groupes && cfg.groupes[g.id]) || g.periode; return `<div class="card"><div class="card-head"><div><h2>${esc(g.label)}</h2>${g.desc ? `<div class="sub">${esc(g.desc)}</div>` : ''}</div>${g.periode === 'cure' ? '<span class="badge accent">à chaque séance</span>' : `<div class="row"><span class="small muted">Période du bilan</span>${perSel(gp, 'cfgGroupe', `data-g="${g.id}"`)}</div>`}</div>
      <div class="card-body stack" style="gap:8px">${g.items.map(it => { const c = (cfg.items && cfg.items[it.id]) || { on: false }; const per = R.periodeItem(cfg, g, it, c); const propre = it.periode && it.periode !== 'cure';
        return `<div class="check${c.on ? ' on' : ''}" style="flex-wrap:wrap"><input type="checkbox" id="cfg-${it.id}" data-change="cfgItem" data-id="${it.id}"${c.on ? ' checked' : ''}${it.fixe ? ' disabled' : ''}><label for="cfg-${it.id}" class="grow" style="cursor:pointer"><b>${esc(it.label)}</b><span>${it.desc ? esc(it.desc) + ' · ' : ''}${per === 'cure' ? 'à chaque séance' : (c.periode ? 'période propre : ' : propre ? 'période propre : ' : 'suit le bilan : ') + R.periodeLabel(per)}</span></label>
          ${c.on && per !== 'cure' ? `<div class="row" style="width:100%;padding-left:24px;gap:8px"><span class="small muted">Période de ce contrôle</span>${perSel(c.periode || '', 'cfgPeriode', `data-id="${it.id}"`, propre ? `période par défaut (${R.periodeLabel(it.periode)})` : `suivre le bilan (${R.periodeLabel(gp)})`)}</div>` : ''}
          ${c.on && it.sous ? `<div class="row" style="width:100%;padding-left:24px;gap:6px">${it.sous.map(s => `<label class="check" style="padding:4px 8px"><input type="checkbox" data-change="cfgSous" data-id="${it.id}" data-sid="${s.id}"${(Array.isArray(c.sous) ? c.sous : it.sous.map(x => x.id)).includes(s.id) ? ' checked' : ''}> ${esc(s.label)}</label>`).join('')}</div>` : ''}
          ${c.on && it.type === 'libre' ? `<div class="stack" style="width:100%;padding-left:24px;gap:6px">${(c.entries || []).map((e, i) => `<div class="row" style="gap:6px"><input type="text" class="inline-input" style="width:240px!important" value="${esc(e.nom || '')}" placeholder="${esc(it.placeholder || '')}" data-input="cfgLibreNom" data-id="${it.id}" data-i="${i}">${perSel(e.periode || 91, 'cfgLibrePer', `data-id="${it.id}" data-i="${i}"`)}<button type="button" class="btn sm ghost" data-action="cfgLibreDel" data-id="${it.id}" data-i="${i}" title="Retirer" aria-label="Retirer ce dosage">${R.icon('x', 'ico')}</button></div>`).join('')}<div><button type="button" class="btn sm" data-action="cfgLibreAdd" data-id="${it.id}">+ Ajouter un dosage</button></div></div>` : ''}</div>`; }).join('')}${libresGroupe(g, gp)}</div></div>`; }).join('')}</div>`;
  };
  const ctx = () => R.ui.cfgCtx; const cfgOf = () => ctx().get();
  Object.assign(R.actions, {
    cfgGroupe(el) { const cfg = cfgOf(); cfg.groupes = cfg.groupes || {}; cfg.groupes[el.dataset.g] = R.lirePeriode(el) || undefined; ctx().after(!!el.dataset.part); },
    cfgItem(el) { const cfg = cfgOf(); const it = R.itemBilan(el.dataset.id); cfg.items[el.dataset.id] = cfg.items[el.dataset.id] || { on: false, periode: null, sous: it && it.type === 'composite' ? it.sous.map(s => s.id) : undefined, entries: it && it.type === 'libre' ? [] : undefined }; cfg.items[el.dataset.id].on = el.checked; if (el.checked && el.dataset.id === 'tdm' && !cfg.items.tdm.periode) cfg.items.tdm.periode = 91; if (el.checked && it && it.type === 'libre' && !cfg.items[el.dataset.id].entries.length) cfg.items[el.dataset.id].entries.push({ nom: '', periode: 91 }); ctx().after(); },
    cfgPeriode(el) { cfgOf().items[el.dataset.id].periode = R.lirePeriode(el); ctx().after(!!el.dataset.part); },
    cfgSous(el) { const c = cfgOf().items[el.dataset.id]; c.sous = c.sous || []; if (el.checked) { if (!c.sous.includes(el.dataset.sid)) c.sous.push(el.dataset.sid); } else c.sous = c.sous.filter(x => x !== el.dataset.sid); const it = R.itemBilan(el.dataset.id); c.sous.sort((a, b) => it.sous.findIndex(s => s.id === a) - it.sous.findIndex(s => s.id === b)); ctx().after(true); },
    cfgLibreAdd(el) { const c = cfgOf().items[el.dataset.id]; c.entries = c.entries || []; c.entries.push({ nom: '', periode: 91 }); ctx().after(); },
    cfgLibreDel(el) { cfgOf().items[el.dataset.id].entries.splice(+el.dataset.i, 1); ctx().after(); },
    cfgLibreNom(el) { cfgOf().items[el.dataset.id].entries[+el.dataset.i].nom = el.value; ctx().after(true); },
    cfgLibrePer(el) { cfgOf().items[el.dataset.id].entries[+el.dataset.i].periode = R.lirePeriode(el) || 91; ctx().after(!!el.dataset.part); },
    cfgGrpLibreAdd(el) { const cfg = cfgOf(); cfg.libres = cfg.libres || {}; cfg.libres[el.dataset.g] = cfg.libres[el.dataset.g] || []; const g0 = R.BILANS.find(x => x.id === el.dataset.g); cfg.libres[el.dataset.g].push({ nom: '', periode: g0 && g0.periode === 'cure' ? 91 : null }); ctx().after(); setTimeout(() => { const inp = [...document.querySelectorAll(`[data-input="cfgGrpLibreNom"][data-g="${el.dataset.g}"]`)].pop(); if (inp) inp.focus(); }, 30); },
    cfgGrpLibreDel(el) { const cfg = cfgOf(); cfg.libres[el.dataset.g].splice(+el.dataset.i, 1); ctx().after(); },
    cfgGrpLibreNom(el) { cfgOf().libres[el.dataset.g][+el.dataset.i].nom = el.value; ctx().after(true); },
    cfgGrpLibrePer(el) { cfgOf().libres[el.dataset.g][+el.dataset.i].periode = R.lirePeriode(el); ctx().after(!!el.dataset.part); }
  });
  /* éléments cliniques retenus dans le plan du patient (null = tous) */
  R.sousClin = p => { if (!p) return null; const c = p.planSurveillance && p.planSurveillance.items && p.planSurveillance.items.clin; if (c && Array.isArray(c.sous)) return c.sous; const e = p.surveillance.find(s => s.id === 'clin' && s.mode === 'cure'); return e && Array.isArray(e.sous) ? e.sous : null; };

  /* ---------- Examen clinique (à chaque séance) ---------- */
  R.CLINIQUE = { puberte: ['Non applicable (adulte)', 'Tanner 1', 'Tanner 2', 'Tanner 3', 'Tanner 4', 'Tanner 5'], douleurLoc: [['articulaire', 'Articulaire'], ['abdominale', 'Abdominale']], perineal: [['abces', 'Abcès'], ['fissure', 'Fissure'], ['fistule', 'Fistule']] };
  /* libellés des codes cliniques (douleurLoc, perineal) ; code inconnu (ancienne base) : affiché tel quel */
  const libCl = (arr, ids) => (ids || []).map(x => (arr.find(y => y[0] === x) || [x, x])[1]);
  R.formClinique = (d, o) => { d = d || {}; o = o || {}; const chk = (name, arr, sel) => arr.map(x => `<label class="check" style="padding:5px 9px"><input type="checkbox" name="${name}" value="${x[0]}"${(sel || []).includes(x[0]) ? ' checked' : ''}> ${x[1]}</label>`).join('');
    const has = k => !Array.isArray(o.sous) || o.sous.includes(k);
    return `<div class="form-grid">
      ${o.avecPoids ? `<div class="field"><label>Poids (kg)</label><input type="number" step="0.1" name="cl_poids" value="${esc(d.poids ?? '')}"></div>` : ''}
      ${has('taille') ? `<div class="field"><label>Taille (cm)</label><input type="number" step="0.1" name="cl_taille" value="${esc(d.taille ?? '')}"></div>` : ''}
      ${has('puberte') ? (() => { const v = d.puberte || (o.patient ? R.puberteDefaut(o.patient, o.sauf) : ''), L = ['', ...R.CLINIQUE.puberte]; if (v && !L.includes(v)) L.push(v); /* valeur importée hors liste : conservée */ return `<div class="field"><label>Puberté</label><select name="cl_puberte">${L.map(x => `<option value="${esc(x)}"${v === x ? ' selected' : ''}>${x ? esc(x) : '— à préciser'}</option>`).join('')}</select></div>`; })() : ''}
      ${has('digestif') ? `<div class="field span3"><label>Syndrome digestif</label><input type="text" name="cl_digestif" value="${esc(d.digestif || '')}" placeholder="ex. 3 selles/j, sans sang, pas de douleur nocturne"></div>` : ''}
      ${!has('douleur') ? '' : `<div class="field span3"><label>Douleur</label><div class="row" style="gap:6px"><label class="check" style="padding:5px 9px"><input type="checkbox" name="cl_douleur"${d.douleur ? ' checked' : ''}> <b>Présente</b></label>${chk('cl_douleurLoc', R.CLINIQUE.douleurLoc, d.douleurLoc)}<input type="text" name="cl_douleurNote" class="grow" value="${esc(d.douleurNote || '')}" placeholder="où exactement, intensité, horaire…"></div></div>`}
      ${!has('fievre') ? '' : `<div class="field span3"><label>Fièvre</label><div class="row" style="gap:6px"><label class="check" style="padding:5px 9px"><input type="radio" name="cl_fievre" value="non"${d.fievre ? '' : ' checked'}> Non</label><label class="check" style="padding:5px 9px"><input type="radio" name="cl_fievre" value="oui"${d.fievre ? ' checked' : ''}> Oui</label><input type="number" step="0.1" name="cl_temperature" class="inline-input w110" value="${esc(d.temperature ?? '')}" placeholder="T° °C"><input type="text" name="cl_fievreNote" class="grow" value="${esc(d.fievreNote || '')}" placeholder="depuis quand, frissons, foyer…"></div></div>`}
      ${!has('perineal') ? '' : `<div class="field span3"><label>Signes cutanés · atteinte périnéale</label><div class="row" style="gap:6px">${chk('cl_perineal', R.CLINIQUE.perineal, d.perineal)}<input type="text" name="cl_cutaneNote" class="grow" value="${esc(d.cutaneNote || '')}" placeholder="autres signes cutanés, siège, évolution…"></div></div>`}
      <div class="field span3"><label>Remarques</label><input type="text" name="cl_remarques" value="${esc(d.remarques || '')}" placeholder="tout élément utile pour le suivi"></div></div>`; };
  R.lireClinique = fd => { const g = k => fd.get(k); const d = { taille: g('cl_taille') ? +g('cl_taille') : null, puberte: g('cl_puberte') || '', digestif: (g('cl_digestif') || '').trim(), douleur: !!g('cl_douleur'), douleurLoc: fd.getAll('cl_douleurLoc'), douleurNote: (g('cl_douleurNote') || '').trim(), fievre: g('cl_fievre') === 'oui', temperature: g('cl_temperature') ? +g('cl_temperature') : null, fievreNote: (g('cl_fievreNote') || '').trim(), perineal: fd.getAll('cl_perineal'), cutaneNote: (g('cl_cutaneNote') || '').trim(), remarques: (g('cl_remarques') || '').trim() }; if (fd.has('cl_poids') && g('cl_poids')) d.poids = +g('cl_poids'); if (d.douleurLoc.length || d.douleurNote) d.douleur = true; if (d.temperature && d.temperature >= 38) d.fievre = true; return d; };
  R.cliniqueVide = d => !d || !(d.douleur || d.fievre || (d.perineal && d.perineal.length) || d.digestif || d.remarques || d.taille || d.cutaneNote || (d.puberte && !/Non applicable/.test(d.puberte)));
  R.resumeClinique = d => { if (!d) return ''; const p = []; if (d.douleur) p.push('Douleur ' + ((d.douleurLoc || []).map(x => (R.CLINIQUE.douleurLoc.find(y => y[0] === x) || [x, x])[1].toLowerCase()).join(' + ') || 'présente') + (d.douleurNote ? ' (' + d.douleurNote + ')' : '')); if (d.fievre) p.push('Fièvre' + (d.temperature ? ' ' + R.tempTexte(d.temperature) : '') + (d.fievreNote ? ' (' + d.fievreNote + ')' : '')); if (d.perineal && d.perineal.length) p.push('Périnéal : ' + d.perineal.map(x => (R.CLINIQUE.perineal.find(y => y[0] === x) || [x, x])[1].toLowerCase()).join(', ') + (d.cutaneNote ? ' (' + d.cutaneNote + ')' : '')); else if (d.cutaneNote) p.push('Cutané : ' + d.cutaneNote); if (d.digestif) p.push('Digestif : ' + d.digestif); if (d.puberte && !/Non applicable/.test(d.puberte)) p.push(d.puberte); if (d.remarques) p.push(d.remarques); return p.length ? p.join(' · ') : 'Examen clinique sans particularité'; };
  /* syndrome digestif à imprimer (documents) : texte libre qui n'est pas un transit normal — signe d'alerte (sang, glaires, diarrhée, réveil nocturne, urgences…) ou plus de 3 selles par jour ; « transit normal », « 3 selles/j, pas de sang », « 1–2 selles/j, formées, sans sang » : normal */
  R.digestifAnormal = t => { const s = String(t == null ? '' : t).trim(); if (!s || s === '—' || /^(transit normal|normal|ras|r\.a\.s\.?|sans particularit[ée]s?|rien à signaler)\.?$/i.test(s)) return false;
    const net = s.replace(/\b(sans|pas de|aucune?|ni)\s+(?:de\s+)?(sang|glaires?|douleurs?|diarrh[ée]es?|rectorragies?|r[ée]veils?|vomissements?|urgences?|selles? nocturnes?)(\s+nocturnes?)?/gi, ' ');
    if (/glair|sang|rectorragi|diarrh|m[ée]l[ée]na|nocturne|imp[ée]riosit|urgence|t[ée]nesme|vomis|liquide|incontinen|ballonn|douleur|constipation|fécalome|occlusi/i.test(net)) return true;
    const m = net.match(/(\d+)\s*(?:[-–à]\s*(\d+)\s*)?selles?/i); if (m) return +(m[2] || m[1]) > 3; return !/normal|form[ée]es?|moul[ée]es?|r[ée]gulier/i.test(net); };
  /* stade pubertaire renseigné chez l'enfant (« Tanner 3 ») ; '' si absent ou « Non applicable » */
  R.pubertePediatrique = d => { const v = String((d && d.puberte) || '').trim(); return v && !/Non applicable/i.test(v) ? v : ''; };
  /* dernier stade de Tanner noté dans le dossier (séance réalisée ou examen clinique fait, le plus récent), hors élément en cours de saisie (sauf) ; '' si aucun */
  R.dernierTanner = (p, sauf) => { if (!p) return ''; const L = []; (p.cures || []).forEach(c => { const v = c && c !== sauf && c.statut === 'realisee' ? R.pubertePediatrique(c.clinique) : ''; if (v) L.push([c.dateReelle || c.datePrevue || '', v]); }); (p.surveillance || []).forEach(x => { const v = x && x !== sauf && x.statut === 'faite' ? R.pubertePediatrique(x.clinique) : ''; if (v) L.push([x.dateFaite || x.echeance || '', v]); }); L.sort((a, b) => String(a[0]).localeCompare(String(b[0]))); return L.length ? L[L.length - 1][1] : ''; };
  /* puberté proposée dans un bilan clinique neuf : moins de 18 ans (ou âge inconnu) → dernier Tanner du dossier, sinon vide (« — à préciser ») ; « Non applicable (adulte) » seulement à partir de 18 ans */
  R.puberteDefaut = (p, sauf) => { const a = p && p.ddn ? R.age(p.ddn) : NaN; return typeof a === 'number' && a >= 18 ? R.CLINIQUE.puberte[0] : R.dernierTanner(p, sauf); };
  R.alerteClinique = d => !!d && (d.fievre || (d.perineal && d.perineal.includes('abces')) || (d.perineal && d.perineal.includes('fistule')));

  /* ---------- Saisie d'un contrôle selon son type ---------- */
  R.formSaisieControle = (s, p) => {
    const it = R.itemBilan(s.id) || {};
    if (s.id === 'tdm') return R.formTdm(s, p);
    if (s.type === 'clinique' || it.type === 'clinique') return R.formClinique(s.clinique, { avecPoids: true, sous: Array.isArray(s.sous) ? s.sous : null, patient: p, sauf: s });
    if (s.type === 'composite' || it.type === 'composite') { const sous = (s.sous && s.sous.length ? s.sous : (it.sous || []).map(x => x.id)); return `<div class="form-grid">${sous.map(sid => { const d = (it.sous || []).find(x => x.id === sid) || { id: sid, label: sid, unite: '' }; return `<div class="field"><label>${esc(d.label)}${d.unite ? ` <span class="muted">(${esc(d.unite)})</span>` : ''}</label><input type="text" name="val_${esc(sid)}" value="${esc((s.valeurs || {})[sid] || '')}" placeholder="${d.unite ? 'valeur' : 'résultat'}"></div>`; }).join('')}</div>
      <div class="field"><label>Remarques (interprétation, conduite à tenir)</label><textarea name="note" placeholder="ex. anémie ferriprive → supplémentation ; CRP normale">${esc(s.note || '')}</textarea></div>`; }
    return `<div class="form-grid"><div class="field span2"><label>Résultat${s.unite ? ` <span class="muted">(${esc(s.unite)})</span>` : ''}</label><input type="text" name="resultat" value="${esc(s.resultat || '')}" placeholder="${esc(s.cible ? 'cible : ' + s.cible : 'résultat, conclusion')}"></div></div><div class="field"><label>Remarques (visibles dans l’historique et le carnet)</label><textarea name="note" placeholder="ex. cicatrisation muqueuse partielle → maintien du traitement">${esc(s.note || '')}</textarea></div>`;
  };
  R.lireSaisieControle = (s, fd) => {
    const it = R.itemBilan(s.id) || {};
    if (s.id === 'tdm' && fd.has('tdm_taux')) { const taux = fd.get('tdm_taux') === '' ? null : +fd.get('tdm_taux'); s.tdm = { molecule: fd.get('tdm_mol'), taux, ac: fd.get('tdm_ac') || 'nd', titre: (fd.get('tdm_titre') || '').trim() }; delete s.cibleFigee; if (s.statut === 'faite') R.figerCibleTdm(R.ctxTdm(s).p, s); /* cible du jour figée : un réglage changé ensuite ne réécrit pas ce dosage */ const i = R.interpTdm(s.tdm, R.ctxTdm(s)); /* conduite proposée (écran) ; les documents recalculent le constat */ s.interpretation = i.texte; s.resultat = `${s.tdm.molecule} : résiduel ${taux == null ? '—' : R.fmtV(taux) + ' µg/mL'} — ${R.AC_LIB[s.tdm.ac]}${s.tdm.ac === 'pos' && s.tdm.titre ? ' (titre ' + s.tdm.titre + ')' : ''}`; s.note = (fd.get('note') || '').trim();
      { const p = R.ctxTdm(s).p; if (p && R.rafraichirCiblesTdmPatient) R.rafraichirCiblesTdmPatient(p); } /* cible écrite sur le dosage fait : molécule saisie, atteinte périnéale à la date du dosage */ return; }
    if (s.type === 'clinique' || it.type === 'clinique') { s.clinique = R.lireClinique(fd); if (Array.isArray(s.sous)) s.clinique.sous = s.sous.slice(); /* éléments proposés à la saisie (bande des signes) */ s.resultat = R.resumeClinique(s.clinique); s.note = s.clinique.remarques || '';
      { const p = R.ctxTdm(s).p; if (p && R.rafraichirCiblesTdmPatient) R.rafraichirCiblesTdmPatient(p); } /* fistule ou abcès périnéal saisi en consultation : la cible écrite sur les dosages à venir du dossier suit aussitôt (sinon elle n'est réécrite qu'au prochain chargement) */ return; }
    if (s.type === 'composite' || it.type === 'composite') { const sous = (s.sous && s.sous.length ? s.sous : (it.sous || []).map(x => x.id)); s.valeurs = {}; sous.forEach(sid => { const v = (fd.get('val_' + sid) || '').trim(); if (v) s.valeurs[sid] = v; }); s.resultat = sous.filter(sid => s.valeurs[sid]).map(sid => { const d = (it.sous || []).find(x => x.id === sid) || { label: sid, unite: '' }; return `${d.label} ${R.decFr(s.valeurs[sid])}${d.unite ? ' ' + d.unite : ''}`; }).join(' · ') || 'fait'; s.note = (fd.get('note') || '').trim(); return; }
    s.resultat = (fd.get('resultat') || '').trim(); s.note = (fd.get('note') || '').trim();
  };

  /* ---------- Tableaux du dossier : examens cliniques et résultats biologiques ---------- */
  R.tableClinique = (p, depuis) => {
    const rows = [...p.cures.filter(c => c.statut === 'realisee' && c.clinique && !R.cliniqueVide(c.clinique)).map(c => ({ date: c.dateReelle, src: `Séance ${c.label}`, poids: c.poids, d: c.clinique })), ...p.surveillance.filter(s => s.statut === 'faite' && s.clinique).map(s => ({ date: s.dateFaite, src: s.label, poids: s.clinique.poids, d: s.clinique }))].filter(r => !depuis || r.date >= depuis).sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Contexte</th><th>Poids</th><th>Taille</th><th>Douleur</th><th>Fièvre</th><th>Périnéal / cutané</th><th>Digestif · remarques</th></tr></thead><tbody>${rows.map(r => `<tr${R.alerteClinique(r.d) ? ' class="doc-alert"' : ''}><td class="nowrap">${R.fmtDate(r.date)}</td><td class="small">${esc(r.src)}</td><td class="num">${r.poids ? esc(R.nbFr(r.poids)) + ' kg' : '—'}</td><td class="num">${r.d.taille ? esc(R.nbFr(r.d.taille)) + ' cm' : '—'}</td><td class="small">${r.d.douleur ? `<span class="badge warn">${esc(libCl(R.CLINIQUE.douleurLoc, r.d.douleurLoc).join(' + ')) || 'oui'}</span> ${esc(r.d.douleurNote || '')}` : '<span class="muted">non</span>'}</td><td class="small">${r.d.fievre ? `<span class="badge crit">${r.d.temperature ? esc(R.tempTexte(r.d.temperature)) : 'oui'}</span> ${esc(r.d.fievreNote || '')}` : '<span class="muted">non</span>'}</td><td class="small">${(r.d.perineal || []).length ? `<span class="badge crit">${esc(libCl(R.CLINIQUE.perineal, r.d.perineal).join(', '))}</span> ` : ''}${esc(r.d.cutaneNote || '')}${!(r.d.perineal || []).length && !r.d.cutaneNote ? '<span class="muted">RAS</span>' : ''}</td><td class="small">${esc(r.d.digestif || '')}${r.d.digestif && r.d.remarques ? ' · ' : ''}${esc(r.d.remarques || '')}${r.d.puberte && !/Non applicable/.test(r.d.puberte) ? ' · ' + esc(r.d.puberte) : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">Aucun examen clinique saisi — remplissez le bilan clinique dans la fenêtre « Fait » d’une séance</td></tr>'}</tbody></table></div>`;
  };
  /* ---------- Bilan pré-biothérapie : « à faire » séparé des examens déjà réalisés ----------
     o : { edit, change: action data-change, input: action pour le commentaire (data-input ou data-change), attrs: attributs communs (ex. data-pid) } */
  R.bilanPreHTML = (bilan, o) => {
    o = o || {}; const esc = R.esc, at = o.attrs || ''; const corr = o.edit && (o.corriger === true); const STAT = ['attente', 'fait_normal', 'fait_anormal'];
    const lig = b => ({ def: b, r: (bilan || []).find(x => x.id === b.id) || { id: b.id, statut: 'attente', date: '', commentaire: '' } });
    const all = R.bilanDefs(bilan).map(lig), faits = all.filter(x => R.bilanFait(x.r)), reste = all.filter(x => !R.bilanFait(x.r)), retenus = reste.filter(x => x.r.statut !== 'na');
    const sel = x => `<select class="inline-input w150" aria-label="Statut — ${esc(x.def.label)}" data-change="${o.change}" ${at} data-bid="${esc(x.def.id)}" data-k="statut">${STAT.map(k => `<option value="${k}"${k === x.r.statut ? ' selected' : ''}>${esc(R.BILAN_STATUTS[k])}</option>`).join('')}</select>`;
    const check = x => o.edit ? `<input type="checkbox" class="bp-ret" title="${x.r.statut === 'na' ? 'Retenir cet examen' : 'Décocher : non applicable pour ce patient'}" aria-label="Retenir — ${esc(x.def.label)}" data-change="${o.change}" ${at} data-bid="${esc(x.def.id)}" data-k="retenu"${x.r.statut !== 'na' ? ' checked' : ''}>` : (x.r.statut === 'na' ? '' : '<span class="muted">•</span>');
    const date = (x, ed) => ed ? `<input type="date" class="inline-input w150" aria-label="Date — ${esc(x.def.label)}" value="${esc(x.r.date)}" data-change="${o.change}" ${at} data-bid="${esc(x.def.id)}" data-k="date">` : (R.fmtDate(x.r.date) || '—');
    const com = (x, ed) => ed ? `<input type="text" class="inline-input" style="width:100%!important" aria-label="Résultat — ${esc(x.def.label)}" value="${esc(x.r.commentaire)}" placeholder="résultat, remarque" ${o.input === o.change ? `data-change="${o.change}"` : `data-input="${o.input}"`} ${at} data-bid="${esc(x.def.id)}" data-k="commentaire">` : (x.r.commentaire ? esc(x.r.commentaire) : '<span class="muted">—</span>');
    const suppr = x => o.edit && x.def.libre && o.supprimer ? ` <button type="button" class="btn sm ghost bp-del" title="Retirer cet examen personnalisé" aria-label="Retirer ${esc(x.def.label)}" data-action="${o.supprimer}" ${at} data-bid="${esc(x.def.id)}">${R.icon('x')}</button>` : '';
    const dem = x => x.r.date ? `<div class="xs" style="color:var(--info-ink)">${esc(R.bilanDemandeTxt(x.r))}</div>` : '';
    const norme = x => R.normeBilan(x.def.id) ? `<div class="xs muted bp-norme" title="Repères pédiatriques (valeurs usuelles ; les normes du laboratoire local priment)"><b>Normes enfant :</b> ${esc(R.normeBilan(x.def.id))}</div>` : '';
    const ligneAFaire = x => { const off = x.r.statut === 'na'; return `<tr class="${off ? 'bp-off' : x.r.date ? 'bp-dem' : ''}"><td class="bp-chk">${check(x)}</td><td>${esc(x.def.label)}${off ? '' : dem(x) + norme(x)}${suppr(x)}</td><td>${off ? '<span class="xs muted">non retenu</span>' : o.edit ? sel(x) : R.badge(x.r.date ? 'info' : 'warn', x.r.date ? 'Demandé' : 'En attente')}</td><td class="nowrap">${off ? '' : date(x, o.edit)}</td><td class="bp-com">${off ? '' : com(x, o.edit)}</td></tr>`; };
    const groupes = arr => [...new Set(arr.map(x => x.def.cat))].map(cat => { const L = arr.filter(x => x.def.cat === cat); const ordre = L.filter(x => x.r.statut !== 'na').concat(L.filter(x => x.r.statut === 'na')); return `<tr class="bp-cat"><td colspan="5">${esc(cat)}</td></tr>` + ordre.map(ligneAFaire).join(''); }).join('');
    const faitsRows = faits.map(x => { const anormal = x.r.statut === 'fait_anormal'; return `<tr class="bp-fait${anormal ? ' anormal' : ''}"><td class="bp-chk">${corr ? check(x) : `<span class="bp-ok${anormal ? ' ko' : ''}" aria-hidden="true">${anormal ? '!' : '✓'}</span>`}</td><td><span class="small muted">${esc(x.def.cat)}</span><br>${esc(x.def.label)}${corr ? suppr(x) + norme(x) : ''}</td><td>${corr ? sel(x) : R.badge(anormal ? 'crit' : 'good', anormal ? 'Anormal' : 'Normal')}</td><td class="nowrap">${date(x, corr)}</td><td class="bp-com">${com(x, corr)}</td></tr>`; }).join('');
    const tete = `<thead><tr><th class="bp-chk"></th><th>Examen</th><th>Statut</th><th>Date</th><th>Résultat / commentaire</th></tr></thead>`;
    const anormaux = faits.filter(x => x.r.statut === 'fait_anormal'); const dernier = faits.map(x => x.r.date).filter(Boolean).sort().slice(-1)[0];
    return `<div class="bp">
      <div class="bp-h"><h3>Réalisés <span class="count good">${faits.length}</span></h3><span class="small muted">${faits.length ? `${anormaux.length ? `<b style="color:var(--crit-ink)">${R.pluriel(anormaux.length, 'anormal', 'anormaux')}</b>` : 'aucune anomalie'}${dernier ? ` · dernier examen le ${R.fmtDate(dernier)}` : ''}` : 'aucun examen réalisé pour l’instant : un examen marqué « fait » ci-dessous remonte ici'}</span>${o.edit && o.corrigerAction && faits.length ? `<button type="button" class="btn sm${corr ? ' primary' : ' ghost'}" data-action="${o.corrigerAction}" ${at} style="margin-left:auto">${corr ? 'Terminer la correction' : 'Corriger une saisie'}</button>` : ''}</div>
      ${faits.length ? `<div class="tbl-wrap"><table class="tbl bp-t${corr ? '' : ' bp-lecture'}">${tete}<tbody>${faitsRows}</tbody></table></div>` : ''}
      <div class="bp-h mt16"><h3>À faire <span class="count">${retenus.length}</span></h3><span class="small muted">${o.edit ? `cochez les examens à réaliser pour ce patient (décoché = non applicable) ; pour chacun, laissez « En attente » avec la date prévue (même future) ou indiquez « Fait — normal » / « Fait — anormal »${o.dateDefaut ? ` · un examen marqué fait prend la date de saisie du dossier (${R.fmtDate(o.dateDefaut)}), modifiable` : ''}` : 'examens à réaliser ou demandés'}</span></div>
      ${reste.length ? `<div class="tbl-wrap"><table class="tbl bp-t">${tete}<tbody>${groupes(reste)}</tbody></table></div>` : '<p class="small muted" style="margin:6px 0 0">Tout le bilan est réalisé.</p>'}
      ${o.edit && o.ajouter ? `<details class="mt8 bp-add"${o.ajoutOuvert ? ' open' : ''}><summary class="small" style="cursor:pointer;color:var(--accent-ink);font-weight:600">${R.icon('plus', 'ico')} Ajouter un examen pré-biothérapie</summary><div class="form-grid mt8"><div class="field span2"><label>Examen</label><input type="text" id="bp-add-label" maxlength="120" placeholder="ex. Échographie hépatique, consultation dentaire, sérologie toxoplasmose"></div><div class="field"><label>Catégorie</label><select id="bp-add-cat">${R.BILAN_CATS().map(c => `<option${c === 'Personnalisé' ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div class="field"><label>Statut</label><select id="bp-add-statut">${STAT.map(k => `<option value="${k}"${k === 'attente' ? ' selected' : ''}>${esc(R.BILAN_STATUTS[k])}</option>`).join('')}</select></div><div class="field"><label>Date</label><input type="date" id="bp-add-date" value="${esc(o.dateDefaut || '')}"><span class="hint">date de saisie du dossier par défaut ; en attente : date prévue (peut être future)</span></div><div class="field span2"><label>Résultat / commentaire</label><input type="text" id="bp-add-com" placeholder="facultatif"></div></div><button type="button" class="btn sm mt8" data-action="${o.ajouter}" ${at}>Ajouter</button></details>` : ''}
    </div>`;
  };
  /* lit le formulaire « Ajouter un examen » et renvoie l'entrée à ajouter au bilan, ou null avec un message */
  R.lireAjoutBilan = dateDefaut => {
    const v = id => (document.getElementById(id) || {}).value || ''; const label = v('bp-add-label').trim(), statut = v('bp-add-statut') || 'attente', date = v('bp-add-date') || (statut !== 'attente' ? dateDefaut : '');
    if (date && isNaN(R.parse(date))) { R.toast('Date invalide', 'crit'); return null; } if (date && date > R.today() && statut.startsWith('fait')) { R.toast('Un examen fait ne peut pas être daté dans le futur : laissez-le « En attente » avec la date prévue', 'crit'); return null; }
    return { id: R.uid('libre-'), label: label || 'Examen à préciser', cat: v('bp-add-cat') || 'Personnalisé', statut, date: statut === 'attente' ? (v('bp-add-date') || '') : date, commentaire: v('bp-add-com').trim() };
  };
  /* examens de l'état de départ (calprotectine, endoscopie avec score, coloscopie et histologie de référence) : un résultat anormal est attendu avant le traitement, imprimé « fait » sans alerte dans tous les documents.
     La recherche de C. difficile (même catégorie « Référence ») n'en fait pas partie : positive, elle reste une anomalie */
  R.ETAT_REFERENCE = ['calpro0', 'endo0', 'colo0', 'histo0'];
  R.estEtatReference = id => R.ETAT_REFERENCE.includes(id);
  /* lignes du bilan pré-biothérapie pour les documents imprimés : anomalies et commentaires en évidence ; état de départ (R.estEtatReference) imprimé « fait » sans alerte */
  R.bilanPreDoc = bilan => {
    const esc = R.esc; const rows = R.bilanDefs(bilan).map(b => ({ b, r: (bilan || []).find(x => x.id === b.id) })).filter(x => x.r && x.r.statut !== 'na');
    const court = l => l.split(' (')[0].split(' :')[0];
    return rows.map(x => { const anormal = x.r.statut === 'fait_anormal' && !R.estEtatReference(x.b.id); const st = x.r.statut === 'attente' ? `<i>${x.r.date ? esc(R.bilanDemandeTxt(x.r)) : 'en attente'}</i>` : anormal ? '<b>anormal</b>' : x.r.statut === 'fait_anormal' ? 'fait' : 'normal'; return `<tr${anormal ? ' class="doc-alert"' : ''}><td>${esc(x.b.cat)}</td><td>${anormal ? '<b>' + esc(court(x.b.label)) + '</b>' : esc(court(x.b.label))}</td><td>${st}</td><td class="m">${x.r.date ? R.fmtDate(x.r.date) : ''}</td><td>${x.r.commentaire ? esc(x.r.commentaire) : ''}</td></tr>`; }).join('');
  };
  R.estBio = s => !!(s.valeurs || ['calpro', 'tdm', 'vit', 'actnf', 'libre-bio'].includes(s.id) || (R.itemBilan(s.id) && R.itemBilan(s.id).groupe.id === 'bio'));
  R.estClin = s => s.id === 'clin' || s.type === 'clinique' || !!s.clinique;
  /* Endoscopies, imagerie, contrôles personnalisés : prévus, faits et annulés */
  R.tableAutres = (p, w, d) => {
    const t = R.today(); const rows = p.surveillance.map((s, i) => ({ s, i })).filter(x => x.s.mode === 'echeance' && !R.estBio(x.s) && !R.estClin(x.s)).sort((a, b) => { const pa = a.s.statut === 'prevue', pb = b.s.statut === 'prevue'; if (pa !== pb) return pa ? -1 : 1; const da = a.s.dateFaite || a.s.echeance || '', db = b.s.dateFaite || b.s.echeance || ''; return pa ? da.localeCompare(db) : db.localeCompare(da); }); /* à venir d'abord (le plus proche en tête), puis faits et annulés du plus récent au plus ancien */
    if (!rows.length) return '<div class="empty">Aucune endoscopie, imagerie ou contrôle personnalisé dans ce dossier — ajoutez-en depuis Planification → Contrôle</div>';
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Échéance</th><th>Contrôle</th><th>Bilan</th><th>Statut</th><th>Fait le</th><th>Résultat</th><th>Remarques</th><th></th></tr></thead><tbody>${rows.map(({ s, i }) => `<tr class="${s.statut === 'annulee' ? 'done' : ''}"><td class="nowrap">${R.fmtDate(s.echeance)}${s.echeance < t && s.statut === 'prevue' ? ' <span class="badge crit" style="padding:0 6px">retard</span>' : ''}</td><td><b>${esc(s.label)}</b>${(s.reports || []).length ? ` <span class="tag" title="reporté ${s.reports.length} fois">reporté</span>` : ''}</td><td class="small">${esc(s.cat || '')}</td><td>${R.statutSurvBadge(s)}</td><td class="nowrap">${s.dateFaite ? R.fmtDate(s.dateFaite) : '—'}</td><td class="small">${esc(s.resultat || '')}</td><td class="small">${esc(s.note || '')}</td><td class="actions">${R.actionsControle ? R.actionsControle(p, s, i, w, d) : ''}</td></tr>`).join('')}</tbody></table></div>`;
  };
  R.tableBio = (p, depuis) => {
    const faits = p.surveillance.filter(s => s.statut === 'faite' && R.estBio(s) && (!depuis || (s.dateFaite || '') >= depuis));
    if (!faits.length) return '<div class="empty">Aucun résultat biologique saisi</div>';
    const cols = []; const add = (k, l) => { if (!cols.some(c => c.k === k)) cols.push({ k, l }); };
    const bio = R.itemBilan('biostd'); faits.forEach(s => { if (s.valeurs) Object.keys(s.valeurs).forEach(k => add(k, (bio.sous.find(x => x.id === k) || { label: k }).label)); else add(s.id + (s.nom ? ':' + s.nom : ''), s.nom ? s.nom : s.label.split(' (')[0]); });
    const dates = [...new Set(faits.map(s => s.dateFaite))].sort((a, b) => b.localeCompare(a));
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th>${cols.map(c => `<th>${esc(c.l)}</th>`).join('')}<th>Remarques</th></tr></thead><tbody>${dates.map(d => { const ss = faits.filter(s => s.dateFaite === d); return `<tr><td class="nowrap">${R.fmtDate(d)}</td>${cols.map(c => { let v = ''; ss.forEach(s => { if (s.valeurs && s.valeurs[c.k]) v = s.valeurs[c.k]; else if (!s.valeurs && c.k === s.id + (s.nom ? ':' + s.nom : '')) v = s.resultat; }); return `<td class="num small">${esc(v || '')}</td>`; }).join('')}<td class="small">${esc(ss.map(s => s.note).filter(Boolean).join(' · '))}</td></tr>`; }).join('')}</tbody></table></div>`;
  };


  /* ---------- Dosage pharmacologique : molécule, taux résiduel, anticorps, interprétation ---------- */
  /* R.TDM_MOLECULES, R.TDM_CIBLES_DEFAUT, R.tdmCibles(), R.cibleTdm(p, molecule), R.TDM_CIBLES (vue de compatibilité) : data.js — cibles pédiatriques minimales, réglables dans Paramètres */
  R.moleculeCycle = (p, cycle) => { const h = ((p && p.historiqueProtocoles) || []).find(x => x.cycle === (cycle || (p && p.cycleCourant) || 1)); const dci = ((R.proto((h && h.protocoleId) || (p && p.protocoleId)) || {}).dci || ''); const m = R.TDM_MOLECULES.find(x => new RegExp(x, 'i').test(dci)); return m || 'Autre'; };
  /* lit un dosage structuré, ou déduit la structure d'un ancien résultat en texte libre */
  R.tdmDe = (s, p) => {
    if (s.tdm) return s.tdm; const txt = String(s.resultat || ''); if (!txt) return null;
    const m = txt.replace(/,/g, '.').match(/(?:r[ée]siduel|taux)?\D*?(\d+(?:\.\d+)?)/i);
    const ac = /(ADA|anticorps|AAM)[^.;]*?(n[ée]gati|absen|ind[ée]tect|non\s+d[ée]tect|non\s+pr[ée]sen|pas\s+d['’]?\s*(anticorps|ADA|AAM))/i.test(txt) ? 'neg' : /(ADA|anticorps|AAM)[^.;]*?(positi|pr[ée]sen|d[ée]tect)/i.test(txt) ? 'pos' : 'nd';
    const titre = (txt.match(/titre\s*[:=]?\s*([\d.,]+\s*\S*)/i) || [])[1] || '';
    return { molecule: R.moleculeCycle(p, s.cycle), taux: m ? +m[1] : null, ac, titre };
  };
  R.AC_LIB = { neg: 'anticorps négatifs', pos: 'anticorps positifs', nd: 'anticorps non dosés' };
  /* libellés des anticorps sur les documents (constat) */
  R.AC_DOC = { neg: 'anticorps non détectés', pos: 'anticorps détectés', nd: 'anticorps non dosés' };
  /* phase du dosage : induction tant que la date du dosage précède la première séance d'entretien du cycle (sinon le début d'entretien du protocole) */
  R.tdmEnInduction = (p, s) => { if (!p || !s) return false; const d = s.dateFaite || s.echeance; if (!d) return false; const cyc = s.cycle || p.cycleCourant || 1;
    const ent = (p.cures || []).filter(c => (c.cycle || 1) === cyc && /entretien/i.test(c.phase || '') && c.statut !== 'annulee' && c.datePrevue).map(c => c.datePrevue).sort()[0]; if (ent) return d < ent;
    const h = (p.historiqueProtocoles || []).find(x => x.cycle === cyc), pr = R.proto ? R.proto((h && h.protocoleId) || p.protocoleId) : null, j0 = R.j0(p, cyc); if (!pr || !pr.entretien || !j0) return false; return d < R.addDays(j0, +pr.entretien.debutJour || 0); };
  /* lecture d'un dosage t = { molecule, taux, ac, titre } ; ctx = { p, s, induction, date } (date : référence de l'atteinte périnéale ; par défaut date du dosage fait, sinon aujourd'hui) : cible du dossier (R.cibleTdm : atteinte périnéale), aucune désescalade proposée en induction
     → { niveau: '' | '?' | 'bas' | 'cible' | 'haut', cible: '≥ 5 µg/mL', cibleMotif, perineal, induction, constat, texte }
     constat = « Taux résiduel 5,2 µg/mL — sous la cible (≥ 7,5) — anticorps non détectés » : seul texte automatique admis sur un document (R.lectureTdmDoc) ;
     texte = conduite à tenir proposée : À L'ÉCRAN SEULEMENT (fenêtre du contrôle, détail), jamais imprimée ni exportée */
  R.interpTdm = (t, ctx) => {
    ctx = ctx || {}; if (!t || t.taux == null || isNaN(t.taux)) return { niveau: '', texte: '', constat: '' };
    const fig = ctx.date === undefined && ctx.s && ctx.s.statut === 'faite' && ctx.s.cibleFigee && ctx.s.cibleFigee.molecule === R.moleculeTdm(t.molecule) ? ctx.s.cibleFigee : null; /* dosage fait : cible figée au jour du dosage (R.figerCibleTdm) */
    const c = fig ? (fig.texte ? fig : null) : R.cibleTdm(ctx.p || null, t.molecule, null, ctx.date !== undefined ? ctx.date : R.dateRefTdm(ctx.s)); /* sinon : atteinte périnéale à la date du dosage (fait), ou aujourd'hui */ const ind = ctx.induction != null ? !!ctx.induction : !!(ctx.p && ctx.s && R.tdmEnInduction(ctx.p, ctx.s));
    const ac = (R.AC_DOC[t.ac] || R.AC_DOC.nd) + (t.ac === 'pos' && t.titre ? ` (titre ${t.titre})` : ''), taux = `Taux résiduel ${R.fmtV(t.taux)} µg/mL`;
    if (!c) return { niveau: '?', cible: '', cibleMotif: '', perineal: false, induction: ind, constat: `${taux} — pas de cible enregistrée pour cette molécule — ${ac}`, texte: 'Pas de cible de référence enregistrée pour cette molécule : interprétation au cas par cas.' };
    const lo = c.min, hi = c.max; let niveau, niv, texte, phase = '';
    if (t.taux < lo) { niveau = 'bas'; niv = 'sous la cible';
      texte = t.ac === 'pos' ? 'Taux bas avec anticorps anti-médicament : immunisation. Discuter un changement de molécule ; si les anticorps sont faibles, une optimisation associée à un immunomodulateur peut se discuter.'
        : `Taux sous la cible${t.ac === 'neg' ? ' sans anticorps' : ''}${ind ? ' pendant l’induction' : ''} : sous-exposition. Discuter une optimisation (dose plus élevée ou intervalle raccourci), puis contrôler le taux${ind ? ' à la séance suivante' : ''}.${t.ac === 'nd' ? ' Doser les anticorps pour conclure.' : ''}`; }
    else if (hi != null && t.taux > hi) {
      if (ind) { niveau = 'cible'; niv = 'au-dessus de la cible'; phase = ', induction'; texte = 'Taux élevé pendant l’induction : attendu à ce stade, aucun allègement à proposer. Poursuivre le schéma prévu et contrôler le taux résiduel en entretien.'; } /* jamais de désescalade proposée en induction */
      else { niveau = 'haut'; niv = 'au-dessus de la cible'; texte = 'Taux au-dessus de la cible. En rémission prolongée, une désescalade peut se discuter ; si la maladie reste active, discuter un changement de classe.'; } }
    else { niveau = 'cible'; niv = 'dans la cible';
      texte = t.ac === 'pos' ? 'Taux dans la cible malgré des anticorps : contrôler le taux et les anticorps à la prochaine perfusion.'
        : ind ? 'Taux dans la cible pendant l’induction : poursuivre le schéma prévu et contrôler le taux résiduel en entretien.'
        : 'Taux dans la cible. En rémission : poursuivre. Si la maladie reste active : échec probable du mécanisme d’action, discuter un changement de classe.'; }
    return { niveau, cible: c.texte, cibleMotif: c.motif, perineal: c.perineal, induction: ind, constat: `${taux} — ${niv} (${c.court}${c.perineal ? ', atteinte périnéale' : ''}${phase}) — ${ac}`, texte }; /* constat factuel (D3) : au-dessus du maximum pendant l'induction, la phase est notée sans appréciation */
  };
  /* contexte de lecture d'un contrôle de dosage : patient qui le porte (référence dans p.surveillance) */
  R.ctxTdm = (s, p) => ({ p: p || ((R.S && R.S.patients) || []).find(x => (x.surveillance || []).includes(s)) || null, s, figee: (s && s.statut === 'faite' && s.cibleFigee) || null }); /* figee : cible figée d'un dosage fait, lue par R.interpTdm */
  R.formTdm = (s, p) => {
    const t = R.tdmDe(s, p) || { molecule: R.moleculeCycle(p, s.cycle), taux: null, ac: 'nd', titre: '' }; const i = R.interpTdm(t, R.ctxTdm(s, p));
    return `<div class="form-grid"><div class="field"><label>Molécule dosée</label><select name="tdm_mol" data-change="tdmInterp">${R.TDM_MOLECULES.map(m => `<option${m === t.molecule ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="field"><label>Taux résiduel (µg/mL)</label><input type="number" step="0.1" min="0" name="tdm_taux" value="${esc(t.taux ?? '')}" data-input="tdmInterp"></div>
      <div class="field"><label>Anticorps anti-médicament</label><select name="tdm_ac" data-change="tdmInterp"><option value="nd"${t.ac === 'nd' ? ' selected' : ''}>non dosés</option><option value="neg"${t.ac === 'neg' ? ' selected' : ''}>négatifs</option><option value="pos"${t.ac === 'pos' ? ' selected' : ''}>positifs</option></select></div>
      <div class="field"><label>Titre des anticorps</label><input type="text" name="tdm_titre" value="${esc(t.titre || '')}" placeholder="si positifs, ex. 45 ng/mL"></div></div>
      <div id="tdm-interp">${R.interpTdmHTML(i)}</div>
      <p class="small muted" style="margin:0">Prélèvement à faire juste avant la perfusion ou l’injection. Lecture indicative, à confronter à la clinique et aux normes du laboratoire ; cibles réglables dans Paramètres. Sur les documents imprimés, seul le constat (taux, cible, anticorps) et votre remarque apparaissent.</p>
      <div class="field"><label>Remarques (conduite à tenir, imprimée en gras sur les documents)</label><textarea name="note" placeholder="ex. optimisation à 10 mg/kg décidée en staff">${esc(s.note || '')}</textarea></div>`;
  };
  /* lecture à l'écran : niveau, cible (et son motif), phase, puis la conduite proposée */
  R.interpTdmHTML = i => !i.texte ? '<div class="callout">Saisissez le taux pour obtenir une lecture.</div>' : `<div class="callout ${i.niveau === 'bas' ? 'crit' : i.niveau === 'haut' ? 'warn' : i.niveau === 'cible' ? 'good' : ''}"><b>${i.niveau === 'bas' ? 'Sous la cible' : i.niveau === 'haut' ? 'Au-dessus de la cible' : i.niveau === 'cible' ? (/au-dessus de la cible/.test(i.constat || '') ? 'Au-dessus de la cible' : 'Dans la cible') : 'Lecture'}</b>${i.cible ? ` (cible ${esc(i.cible)}${i.cibleMotif ? ' — ' + esc(i.cibleMotif) : ''})` : ''}${i.induction ? ' · induction' : ''} — ${esc(i.texte)}</div>`;
  R.actions.tdmInterp = el => { const f = el.closest('form'); if (!f) return; const g = n => (f.querySelector(`[name="${n}"]`) || {}).value; const t = { molecule: g('tdm_mol'), taux: g('tdm_taux') === '' ? null : +g('tdm_taux'), ac: g('tdm_ac'), titre: g('tdm_titre') };
    const p = g('pid') ? R.patient(g('pid')) : null, s = p && g('i') !== undefined && g('i') !== '' ? p.surveillance[+g('i')] : null; /* fenêtre « Marquer fait » : cible du dossier et phase du contrôle */
    const d = document.getElementById('tdm-interp'); if (d) d.innerHTML = R.interpTdmHTML(R.interpTdm(t, { p, s: s || null, date: g('date') || null, induction: s ? undefined : (p ? R.tdmEnInduction(p, { echeance: g('date') || R.today(), cycle: p.cycleCourant }) : undefined) })); };
  /* ---------- Courbes : séries biologiques et cliniques ---------- */
  R.nums = s => { const t = String(s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/(\d) (?=\d{3}(?!\d))/g, '$1').replace(/,/g, '.').replace(/(\d)\s*[-–]\s*(?=\d)/g, '$1 '); return (t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number); };
  R.num = s => { const n = R.nums(s); return n.length ? n[0] : null; };
  R.uniteDe = s => { const m = String(s || '').match(/-?\d+(?:[.,]\d+)?\s*([a-zA-Zµ%]+(?:\/[a-zA-Zµ]+)?)/); return m ? m[1] : ''; };
  /* zones de référence indicatives : à adapter aux normes du laboratoire. Service pédiatrique : les zones adultes
     (IMC, FC, Hb selon le sexe, ferritine 30–300) ne valent qu'à partir de 18 ans ; âge inconnu : pas de zone d'âge */
  R.REFS = { crp: [0, 5], transa: [0, 40], alb: [35, 50], ferr: [30, 300], ferrEnfant: [15, 140], b12: [200, 900], calpro: [0, 250], temperature: [36, 37.5], fc: [50, 100], hbF: [12, 16], hbM: [13, 17], alatG: [0, 26], alatF: [0, 22] };
  const agePatient = p => { const a = R.age(p && p.ddn); return typeof a === 'number' && !isNaN(a) ? a : null; };
  const refAdulte = (p, ref) => { const a = agePatient(p); return a != null && a >= 18 ? ref : null; };
  /* hémoglobine : seuils OMS de l'anémie selon l'âge (comme BILAN_NORMES.hb) ; âge inconnu : pas de zone */
  R.refHb = p => { const a = agePatient(p); if (a == null) return null; return a < 5 ? [11, 14] : a < 12 ? [11.5, 15.5] : a < 18 ? (a < 15 || p.sexe === 'F' ? [12, 16] : [13, 17]) : (p.sexe === 'F' ? R.REFS.hbF : R.REFS.hbM); };
  /* ferritine : zone enfant (BILAN_NORMES.ferr) avant 18 ans */
  const refBio = (p, k) => k === 'ferr' ? (refAdulte(p, true) ? R.REFS.ferr : R.REFS.ferrEnfant) : (R.REFS[k] || null);
  /* transaminases : 0–40 UI/L chez l'adulte (et âge inconnu) ; avant 18 ans, ALAT ≤ 26 UI/L chez le garçon, ≤ 22 UI/L chez la fille (zone de la courbe = ALAT), ASAT gardée à 0–40 — { ch: zone de la courbe, lignes: zone de chaque ligne ou null, zone: libellé } */
  R.refTransa = p => { const a = agePatient(p); if (a == null || a >= 18) return { ch: R.REFS.transa, lignes: null, zone: '' }; const alat = p && p.sexe === 'F' ? R.REFS.alatF : R.REFS.alatG; return { ch: alat, lignes: { ALAT: alat, ASAT: R.REFS.transa }, zone: `zone : ALAT ≤ ${alat[1]}` }; };
  /* cible de taux résiduel d'une molécule (DCI du protocole) : [minimum, maximum ou null] ou null */
  R.cibleTdmDe = (dci, p, quand) => { const c = R.cibleTdm(p || null, dci, null, quand || null); return c ? [c.min, c.max] : null; }; /* [minimum, maximum ou null] : réglage de Paramètres, atteinte périnéale du dossier si p est donné (à la date quand, aujourd'hui par défaut) */
  /* texte d'une zone de référence : « 0–5 », « ≥ 5 » (pas de borne haute) */
  R.refTexte = ref => !ref ? '' : ref[1] == null ? `≥ ${fmtV(ref[0])}` : `${fmtV(ref[0])}–${fmtV(ref[1])}`;
  const nouvChart = (key, titre, unite, ref) => ({ key, titre, unite: unite || '', ref: ref || null, lignes: [] });
  const ajouterPt = (ch, nom, pt) => { let l = ch.lignes.find(x => x.nom === nom); if (!l) { l = { nom, pts: [] }; if (ch.refLignes && ch.refLignes[nom]) l.ref = ch.refLignes[nom]; /* zone propre à la ligne (ASAT / ALAT de l'enfant) */ ch.lignes.push(l); } const m = String(pt.brut || '').match(/[<>≤≥]/); if (m) pt.sym = m[0]; l.pts.push(pt); };
  const finaliser = charts => Object.values(charts).map(ch => { ch.lignes.forEach(l => { l.pts = l.pts.filter(pt => /^\d{4}-\d{2}-\d{2}$/.test(pt.date || '') && !isNaN(R.parse(pt.date)) && isFinite(pt.v)); /* date ou valeur invalide (texte saisi) : point absent, jamais NaN sur la courbe */ l.pts.sort((a, b) => a.date.localeCompare(b.date)); }); ch.lignes = ch.lignes.filter(l => l.pts.length); return ch; }).filter(ch => ch.lignes.length);

  R.seriesBio = p => {
    const charts = {}; const bio = R.itemBilan('biostd') || { sous: [] }; const antiTNF = /TNF/.test((R.proto(p.protocoleId) || {}).classe || ''); const rt = R.refTransa(p);
    p.surveillance.filter(s => s.statut === 'faite' && s.dateFaite && R.estBio(s)).forEach(s => {
      const note = s.note || '';
      if (s.valeurs) {
        Object.keys(s.valeurs).forEach(k => {
          const brut = s.valeurs[k]; const def = bio.sous.find(x => x.id === k) || { id: k, label: k, unite: '' }; const n = R.nums(brut); if (!n.length) return;
          if (k === 'transa') { const ch = charts.transa || (charts.transa = Object.assign(nouvChart('transa', 'ASAT / ALAT', def.unite || 'UI/L', rt.ch), rt.lignes ? { refLignes: rt.lignes, zoneLib: rt.zone } : {})); if (n.length >= 2) { ajouterPt(ch, 'ASAT', { date: s.dateFaite, v: n[0], brut, note }); ajouterPt(ch, 'ALAT', { date: s.dateFaite, v: n[1], brut, note }); } else if (/alat|alt\b|tgp/i.test(brut)) ajouterPt(ch, 'ALAT', { date: s.dateFaite, v: n[0], brut, note }); else if (/asat|ast\b|tgo/i.test(brut)) ajouterPt(ch, 'ASAT', { date: s.dateFaite, v: n[0], brut, note }); return; }
          if (k === 'nfs') { const m = String(brut).replace(/,/g, '.').match(/(?:h[ée]moglobine|hgb|hb)\s*[:=]?\s*(\d+(?:\.\d+)?)/i); if (m) { const ch = charts.hb || (charts.hb = nouvChart('hb', 'Hémoglobine', 'g/dL', R.refHb(p))); ajouterPt(ch, 'Hémoglobine', { date: s.dateFaite, v: +m[1], brut, note }); } return; }
          const ch = charts[k] || (charts[k] = nouvChart(k, def.label, def.unite || R.uniteDe(brut), refBio(p, k))); ajouterPt(ch, def.label, { date: s.dateFaite, v: n[0], brut, note });
        });
        return;
      }
      const td = s.id === 'tdm' ? R.tdmDe(s, p) : null; const n = td ? (td.taux != null && !isNaN(td.taux) ? [td.taux] : []) : R.nums(s.resultat); /* dosage sans taux : pas de point (le chiffre du texte serait le titre des anticorps) */ if (!n.length) return; const it = R.itemBilan(s.id) || {};
      const key = s.id + (s.nom ? ':' + s.nom : ''); const titre = s.nom ? `${s.nom}` : (s.id === 'tdm' ? 'Taux résiduel' : (it.label || s.label));
      const dciCycle = s.id === 'tdm' ? ((R.proto(((p.historiqueProtocoles || []).find(h => h.cycle === (s.cycle || 1)) || {}).protocoleId || p.protocoleId) || {}).dci || '') : '';
      const fig = s.id === 'tdm' && s.statut === 'faite' && s.cibleFigee && s.cibleFigee.texte ? s.cibleFigee : null; const refTdm = s.id === 'tdm' ? (fig ? [fig.min, fig.max] : R.cibleTdmDe(dciCycle, p)) : null; /* dosage fait : cible figée */ /* zone cible du dossier : [minimum, maximum ou null] (sans borne haute : zone « ≥ minimum ») */
      const ref = s.id === 'calpro' ? R.REFS.calpro : s.id === 'tdm' ? refTdm : null;
      const ch = charts[key] || (charts[key] = nouvChart(key, titre, it.unite || s.unite || R.uniteDe(s.resultat), ref)); if (s.id === 'tdm') { ch.refLib = 'cible'; if (ch.dci === undefined) ch.dci = dciCycle; else if (ch.dci !== dciCycle) ch.ref = null; /* molécules différentes : pas de zone commune */ }
      ajouterPt(ch, titre, { date: s.dateFaite, v: n[0], brut: s.resultat, dci: s.id === 'tdm' ? dciCycle : undefined, fig: fig || undefined, note: td ? [R.AC_LIB[td.ac] + (td.titre ? ' (titre ' + td.titre + ')' : ''), note].filter(Boolean).join(' · ') : note });
    });
    /* zone cible du taux résiduel : atteinte périnéale à la date du dernier dosage (comme son constat), pas à la date d'impression */
    return finaliser(charts).map(ch => { if (ch.key !== 'tdm' || !ch.ref || ch.dci === undefined) return ch; const l0 = ch.lignes[0], der = l0 && l0.pts[l0.pts.length - 1]; if (der) ch.ref = (der.fig ? [der.fig.min, der.fig.max] : R.cibleTdmDe(ch.dci, p, der.date)) || ch.ref; return ch; });
  };

  /* lignes cliniques : une par séance réalisée ou consultation faite (objet : la séance ou le contrôle d'origine)
     imc : poids du jour et taille du jour, sinon dernière taille mesurée avant, sinon celle du dossier (tailleImc) — courbe IMC (inchangée)
     imcMesure : taille du jour, sinon dernière taille mesurée AVANT (tailleMesuree), jamais celle du dossier — tableaux des documents (relevé des bilans, carnet A4, résumé du compte rendu) :
     p.taille est écrasé à chaque mesure (séance, consultation, dossier), il peut donc venir d'une mesure POSTÉRIEURE à la ligne (enfant qui grandit : IMC faux, et document qui change après coup) */
  R.lignesCliniques = p => {
    const rows = [...(p.curesRetro || []).filter(c => c.statut === 'realisee' && c.date && c.poids).map(c => ({ objet: c, date: c.date, src: `Séance antérieure ${c.label || ''}`.trim(), poids: c.poids, taille: null, temp: null, fc: null, ta: '', d: null, tolerance: '' })), ...p.cures.filter(c => c.statut === 'realisee' && c.dateReelle).map(c => ({ objet: c, date: c.dateReelle, src: `Séance ${c.label}`, poids: c.poids || null, taille: (c.clinique && c.clinique.taille) || null, temp: R.num(c.constantes && c.constantes.temp) ?? (c.clinique && c.clinique.temperature) ?? null, fc: R.num(c.constantes && c.constantes.fc), spo2: R.num(c.constantes && c.constantes.spo2), ta: (c.constantes && c.constantes.ta) || '', d: c.clinique || null, tolerance: c.tolerance || '' })),
      ...p.surveillance.filter(s => s.statut === 'faite' && s.dateFaite && s.clinique).map(s => ({ objet: s, date: s.dateFaite, src: s.label, poids: s.clinique.poids || null, taille: s.clinique.taille || null, temp: s.clinique.temperature || null, fc: null, ta: '', d: s.clinique, tolerance: '' }))];
    rows.sort((a, b) => a.date.localeCompare(b.date)); let tc = null;
    rows.forEach(r => { if (+r.taille > 0) tc = +r.taille; const t = +r.taille > 0 ? +r.taille : tc || (+p.taille > 0 ? +p.taille : null); r.tailleImc = t; r.imc = +r.poids > 0 && t ? +(r.poids / Math.pow(t / 100, 2)).toFixed(1) : null;
      r.tailleMesuree = tc; r.imcMesure = +r.poids > 0 && tc ? +(r.poids / Math.pow(tc / 100, 2)).toFixed(1) : null; });
    return rows;
  };
  R.seriesClinique = p => {
    const charts = {}; const rows = R.lignesCliniques(p);
    rows.forEach(r => {
      if (r.poids) { const ch = charts.poids || (charts.poids = nouvChart('poids', 'Poids', 'kg', null)); ajouterPt(ch, 'Poids', { date: r.date, v: r.poids, brut: R.nbFr(r.poids) + ' kg', note: r.src }); if (r.imc != null) { const c2 = charts.imc || (charts.imc = nouvChart('imc', 'IMC', 'kg/m²', refAdulte(p, [18.5, 25])) /* enfant : IMC lu en percentile (courbes de croissance), pas de zone fixe */); ajouterPt(c2, 'IMC', { date: r.date, v: r.imc, brut: R.nbFr(r.imc) + ' kg/m²', note: `${R.nbFr(r.poids)} kg · ${R.nbFr(r.tailleImc)} cm` }); } }
      if (r.taille) { const ch = charts.taille || (charts.taille = nouvChart('taille', 'Taille', 'cm', null)); ajouterPt(ch, 'Taille', { date: r.date, v: r.taille, brut: R.nbFr(r.taille) + ' cm', note: r.src }); }
      if (r.temp != null && r.temp > 30) { const ch = charts.temp || (charts.temp = nouvChart('temp', 'Température', '°C', R.REFS.temperature)); ajouterPt(ch, 'Température', { date: r.date, v: r.temp, brut: R.tempTexte(r.temp), note: r.src }); }
      if (r.fc) { const ch = charts.fc || (charts.fc = nouvChart('fc', 'Fréquence cardiaque', 'bpm', refAdulte(p, R.REFS.fc))); ajouterPt(ch, 'FC', { date: r.date, v: r.fc, brut: r.fc + ' bpm', note: r.src }); }
      if (r.spo2) { const ch = charts.spo2 || (charts.spo2 = nouvChart('spo2', 'Saturation (SpO₂)', '%', null)); ajouterPt(ch, 'SpO₂', { date: r.date, v: r.spo2, brut: r.spo2 + '\u00a0%', note: r.src }); } /* SpO₂ de la séance : sans zone de référence */
      const ta = R.nums(r.ta); if (ta.length >= 2) { const ch = charts.ta || (charts.ta = nouvChart('ta', 'Tension artérielle', 'mmHg', null)); ajouterPt(ch, 'Systolique', { date: r.date, v: ta[0], brut: r.ta, note: r.src }); ajouterPt(ch, 'Diastolique', { date: r.date, v: ta[1], brut: r.ta, note: r.src }); }
    });
    /* taille : courbe dès 2 mesures, même identiques, à tout âge (chez l'enfant, une taille qui stagne est une information) */
    if (charts.taille && charts.taille.lignes[0].pts.length < 2) delete charts.taille;
    const ordre = ['poids', 'imc', 'taille', 'temp', 'fc', 'spo2', 'ta'];
    return finaliser(charts).sort((a, b) => ordre.indexOf(a.key) - ordre.indexOf(b.key));
  };

  /* ---------- Traceur : courbe temporelle SVG avec survol et clavier ---------- */
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const fmtV = v => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('fr-FR');
  const niceStep = span => { const raw = span / 4 || 1; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  R.courbe = (ch, o) => {
    o = o || {}; const W = o.w || 520, H = o.h || 176, padL = o.compact ? 40 : 44, padR = o.compact ? 34 : 74, padT = 12, padB = o.compact ? 30 : 26; const plotW = W - padL - padR, plotH = H - padT - padB;
    const dates = [...new Set(ch.lignes.flatMap(l => l.pts.map(p => p.date)))].sort(); const t0 = R.parse(dates[0]).getTime(), t1 = R.parse(dates[dates.length - 1]).getTime();
    const span = Math.max(t1 - t0, 1); const x = d => dates.length === 1 ? padL + plotW / 2 : padL + (R.parse(d).getTime() - t0) / span * plotW;
    const vals = ch.lignes.flatMap(l => l.pts.map(p => p.v)); let lo = Math.min(...vals), hi = Math.max(...vals);
    if (ch.ref) { lo = Math.min(lo, ch.ref[0]); if (ch.ref[1] != null) hi = Math.max(hi, ch.ref[1]); }
    if (lo === hi) { lo -= 1; hi += 1; } const marge = (hi - lo) * 0.12; lo -= marge; hi += marge; if (lo > 0 && lo < 0.35 * hi) lo = 0; if (Math.min(...vals) >= 0 && lo < 0) lo = 0;
    const step = niceStep(hi - lo); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; const y = v => padT + plotH - (v - lo) / (hi - lo) * plotH;
    let g = ''; for (let v = lo; v <= hi + 1e-9; v += step) g += `<line class="grid-line" x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${padL - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${fmtV(v)}</text>`;
    /* graduations de l'axe des dates : au plus 5, sur des débuts de mois */
    let xt = ''; if (dates.length > 1) { const d0 = R.parse(dates[0]), d1 = R.parse(dates[dates.length - 1]); const nbMois = (d1.getFullYear() - d0.getFullYear()) * 12 + d1.getMonth() - d0.getMonth() + 1; const pas = Math.max(1, Math.ceil(nbMois / 5)); let d = new Date(d0.getFullYear(), d0.getMonth() + 1, 1); if (nbMois <= 2) d = new Date(d0.getFullYear(), d0.getMonth(), 1); for (let i = 0; d <= d1 && i < 12; d = new Date(d.getFullYear(), d.getMonth() + pas, 1), i++) { if (d < d0) continue; const px = x(R.iso(d)); xt += `<text x="${px.toFixed(1)}" y="${H - 8}" text-anchor="middle">${MOIS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}</text>`; } } else xt += `<text x="${x(dates[0]).toFixed(1)}" y="${H - 8}" text-anchor="middle">${R.fmtDate(dates[0])}</text>`;
    if (dates.length > 1 && !xt) xt = [dates[0], dates[dates.length - 1]].map(d => `<text x="${x(d).toFixed(1)}" y="${H - 8}" text-anchor="middle">${R.fmtDate(d, { day: '2-digit', month: '2-digit' })}</text>`).join('');
    /* zone de référence ; sans borne haute (cible minimale du taux résiduel) : du minimum jusqu'au haut du graphique */
    const ref = ch.ref ? (() => { const yH = ch.ref[1] != null ? y(ch.ref[1]) : padT, yL = y(ch.ref[0]); return `<rect class="ref" x="${padL}" y="${yH.toFixed(1)}" width="${plotW}" height="${Math.max(1, yL - yH).toFixed(1)}"/>${o.compact ? '' : `<text class="ref-lbl" x="${W - padR + 4}" y="${((yL + yH) / 2 + 3.5).toFixed(1)}">${esc(ch.refLib || 'réf.')} ${R.refTexte(ch.ref)}</text>`}`; })() : '';
    /* documents (compact) : point hors de la zone de référence ou sous la cible = triangle (▲ au-dessus, ▼ au-dessous) de classe « hors » — rouge à l'impression couleur, symbole lisible en noir et blanc */
    const point = (l, p, cls) => { const px = x(p.date), py = y(p.v), r = l.ref || ch.ref, haut = !!(r && r[1] != null && p.v > r[1]), bas = !!(r && p.v < r[0]);
      if (!o.compact || !(haut || bas)) return `<circle class="pt ${cls}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4"/>`;
      const d = haut ? `M${px.toFixed(1)} ${(py - 5.5).toFixed(1)}L${(px + 5).toFixed(1)} ${(py + 3.5).toFixed(1)}L${(px - 5).toFixed(1)} ${(py + 3.5).toFixed(1)}Z` : `M${px.toFixed(1)} ${(py + 5.5).toFixed(1)}L${(px + 5).toFixed(1)} ${(py - 3.5).toFixed(1)}L${(px - 5).toFixed(1)} ${(py - 3.5).toFixed(1)}Z`;
      return `<path class="pt hors ${haut ? 'haut' : 'bas'} ${cls}" d="${d}"><title>${haut ? 'au-dessus de la zone' : ch.refLib === 'cible' ? 'sous la cible' : 'au-dessous de la zone'}</title></path>`; };
    const lignes = ch.lignes.map((l, i) => { const cls = 's' + (i + 1); const d = l.pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' '); const last = l.pts[l.pts.length - 1]; const lab = ch.lignes.length === 1 || i === 0 ? `<text class="fin" x="${(x(last.date) + 8).toFixed(1)}" y="${(y(last.v) + 3.5).toFixed(1)}">${fmtV(last.v)}</text>` : ''; return `<path class="ligne ${cls}" d="${d}"/>${l.pts.map(p => point(l, p, cls)).join('')}${ch.ref ? '' : lab}`; }).join('');
    const data = { W, dates, unite: ch.unite, lignes: ch.lignes.map(l => ({ nom: l.nom, v: dates.map(d => { const p = l.pts.find(q => q.date === d); return p ? { v: p.v, brut: p.brut, note: p.note, sym: p.sym } : null; }) })), xs: dates.map(d => +x(d).toFixed(1)), ys: ch.lignes.map(l => dates.map(d => { const p = l.pts.find(q => q.date === d); return p ? +y(p.v).toFixed(1) : null; })) };
    return `<div class="courbe" data-courbe="${esc(JSON.stringify(data))}"><svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(ch.titre)}${ch.unite ? ' en ' + esc(ch.unite) : ''}, ${R.pluriel(dates.length, 'valeur')}">${ref}${g}${xt}<line class="axis" x1="${padL}" x2="${W - padR}" y1="${(padT + plotH).toFixed(1)}" y2="${(padT + plotH).toFixed(1)}"/>${lignes}<line class="cross" x1="0" x2="0" y1="${padT}" y2="${padT + plotH}"/><circle class="focus" r="6" cx="-20" cy="-20"/></svg>${ch.lignes.length > 1 ? `<div class="legend courbe-legend">${ch.lignes.map((l, i) => `<span><i class="lk s${i + 1}"></i>${esc(l.nom)}</span>`).join('')}</div>` : ''}</div>`;
  };

  /* signes cliniques par séance : une ligne par signe, un point par date */
  R.stripSignes = rows => {
    const items = rows.filter(r => r.d); if (!items.length) return '<div class="empty">Aucun examen clinique saisi</div>';
    const SIGNES = [['douleur', 'Douleur', r => r.d.douleur, r => (libCl(R.CLINIQUE.douleurLoc, r.d.douleurLoc).join(' + ') + (r.d.douleurNote ? ' — ' + r.d.douleurNote : '')) || 'présente'], ['fievre', 'Fièvre', r => r.d.fievre, r => (r.d.temperature ? R.tempTexte(r.d.temperature) : 'oui') + (r.d.fievreNote ? ' — ' + r.d.fievreNote : '')], ['perineal', 'Périnéal', r => (r.d.perineal || []).length > 0, r => libCl(R.CLINIQUE.perineal, r.d.perineal).join(', ') + (r.d.cutaneNote ? ' — ' + r.d.cutaneNote : '')], ['digestif', 'Digestif', r => !!r.d.digestif, r => r.d.digestif]];
    const W = 520, rowH = 22, padL = 70, padR = 16, padT = 6, padB = 24; const H = padT + rowH * SIGNES.length + padB; const plotW = W - padL - padR;
    const t0 = R.parse(items[0].date).getTime(), t1 = R.parse(items[items.length - 1].date).getTime(); const x = d => items.length === 1 ? padL + plotW / 2 : padL + (R.parse(d).getTime() - t0) / Math.max(1, t1 - t0) * plotW; const dl = items.map(r => esc(R.fmtDate(r.date)));
    let svg = ''; SIGNES.forEach(([k, lab], i) => { const cy = padT + rowH * i + rowH / 2; svg += `<line class="grid-line" x1="${padL}" x2="${W - padR}" y1="${cy}" y2="${cy}"/><text x="${padL - 8}" y="${cy + 3.5}" text-anchor="end">${lab}</text>`; items.forEach((r, j) => { const on = SIGNES[i][2](r); if (!on && Array.isArray(r.d.sous) && !r.d.sous.includes(k)) return; /* signe non proposé à la saisie : ni « absent » ni point */ svg += `<circle class="sig ${on ? 'on' : 'off'}" cx="${x(r.date).toFixed(1)}" cy="${cy}" r="${on ? 5 : 3}"><title>${dl[j]} · ${lab} : ${on ? esc(SIGNES[i][3](r)) : 'non'}</title></circle>`; }); });
    items.forEach((r, i) => { if (items.length <= 8 || i % Math.ceil(items.length / 8) === 0 || i === items.length - 1) svg += `<text x="${x(r.date).toFixed(1)}" y="${H - 8}" text-anchor="middle">${R.fmtDate(r.date, { day: '2-digit', month: '2-digit', year: '2-digit' })}</text>`; });
    return `<div class="courbe strip"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Signes cliniques par séance">${svg}</svg><div class="legend"><span><i class="sw" style="background:var(--crit)"></i>signe présent</span><span><i class="sw" style="background:var(--line-strong);width:6px;height:6px;border-radius:50%"></i>examiné, absent</span></div></div>`;
  };

  /* survol et clavier : un seul écouteur pour toutes les courbes de la page */
  const cacheCourbe = new WeakMap(); const lireCourbe = wrap => { const raw = wrap.dataset.courbe; const c = cacheCourbe.get(wrap); if (c && c.raw === raw) return c.data; let data = null; try { data = JSON.parse(raw); } catch (e) {} cacheCourbe.set(wrap, { raw, data }); return data; };
  let tip = null, tipWrap = null; const getTip = () => { if (!tip) { tip = document.createElement('div'); tip.id = 'courbe-tip'; document.body.appendChild(tip); } return tip; };
  const montrer = (wrap, idx, cx, cy) => {
    const data = lireCourbe(wrap); if (!data || idx == null || idx < 0 || idx >= data.dates.length) return;
    const t0 = getTip(); if (tipWrap === wrap && wrap.dataset.idx == idx && t0.style.display === 'block') { const r0 = wrap.querySelector('svg').getBoundingClientRect(); t0.style.left = Math.min(window.innerWidth - t0.offsetWidth - 8, r0.left + (data.xs[idx] / (data.W || 520)) * r0.width + 12) + 'px'; t0.style.top = Math.max(8, (cy != null ? cy : r0.top + 20) - t0.offsetHeight - 10) + 'px'; return; } /* même point : on ne fait que suivre le curseur */
    const svg = wrap.querySelector('svg'); const cross = svg.querySelector('.cross'); const foc = svg.querySelector('.focus'); const px = data.xs[idx]; cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.style.opacity = '.7';
    const firstY = data.ys.map(a => a[idx]).find(v => v != null); if (firstY != null) { foc.setAttribute('cx', px); foc.setAttribute('cy', firstY); }
    const t = getTip(); t.textContent = ''; const h = document.createElement('div'); h.className = 'tip-date'; h.textContent = R.fmtDateLong(data.dates[idx]); t.appendChild(h);
    data.lignes.forEach((l, i) => { const p = l.v[idx]; if (!p) return; const row = document.createElement('div'); row.className = 'tip-row'; const k = document.createElement('i'); k.className = 'lk s' + (i + 1); const nom = document.createElement('span'); nom.textContent = l.nom; const val = document.createElement('b'); val.textContent = `${p.sym || ''}${fmtV(p.v)}${data.unite ? ' ' + data.unite : ''}`; row.appendChild(k); row.appendChild(nom); row.appendChild(val); t.appendChild(row); if (p.note) { const n = document.createElement('div'); n.className = 'tip-note'; n.textContent = p.note; t.appendChild(n); } });
    t.style.display = 'block'; const r = svg.getBoundingClientRect(); const sx = r.left + (px / (data.W || 520)) * r.width; const left = Math.min(window.innerWidth - t.offsetWidth - 8, sx + 12); const top = Math.max(8, (cy != null ? cy : r.top + 20) - t.offsetHeight - 10); t.style.left = left + 'px'; t.style.top = top + 'px';
    wrap.dataset.idx = idx; tipWrap = wrap;
  };
  const cacher = wrap => { if (tip) tip.style.display = 'none'; if (wrap) { const c = wrap.querySelector('.cross'); if (c) c.style.opacity = '0'; const f = wrap.querySelector('.focus'); if (f) { f.setAttribute('cx', -20); f.setAttribute('cy', -20); } } };
  document.addEventListener('pointermove', e => { const wrap = e.target.closest && e.target.closest('.courbe[data-courbe]'); if (!wrap) { if (tip && tip.style.display === 'block' && !e.target.closest('#courbe-tip')) { document.querySelectorAll('.courbe[data-courbe]').forEach(cacher); cacher(); } return; } const data = lireCourbe(wrap); if (!data) return; const svg = wrap.querySelector('svg'); const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * (data.W || 520); let best = 0, bd = Infinity; data.xs.forEach((x, i) => { const d = Math.abs(x - px); if (d < bd) { bd = d; best = i; } }); montrer(wrap, best, e.clientX, e.clientY); });
  /* l'infobulle disparaît quand on clique ailleurs (fermeture d'une fenêtre comprise) ou sur Échap */
  document.addEventListener('click', e => { if (tip && tip.style.display === 'block' && !(e.target.closest && e.target.closest('.courbe[data-courbe]'))) document.querySelectorAll('.courbe[data-courbe]').forEach(cacher), cacher(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tip) { document.querySelectorAll('.courbe[data-courbe]').forEach(cacher); cacher(); } }, true);
  document.addEventListener('pointerleave', e => { if (e.target && e.target.closest && e.target.closest('.courbe[data-courbe]')) cacher(e.target.closest('.courbe')); }, true);
  document.addEventListener('keydown', e => { const wrap = e.target.closest && e.target.closest('.courbe[data-courbe]'); if (!wrap) return; if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault(); const data = lireCourbe(wrap); if (!data) return; const n = data.dates.length; let idx = wrap.dataset.idx != null ? +wrap.dataset.idx : n - 1; idx = e.key === 'ArrowLeft' ? Math.max(0, idx - 1) : e.key === 'ArrowRight' ? Math.min(n - 1, idx + 1) : e.key === 'Home' ? 0 : n - 1; const r = wrap.querySelector('svg').getBoundingClientRect(); montrer(wrap, idx, null, r.top + r.height / 2); });
  document.addEventListener('focusin', e => { const wrap = e.target.closest && e.target.closest('.courbe[data-courbe]'); if (!wrap) return; const data = lireCourbe(wrap); if (!data) return; const r = wrap.querySelector('svg').getBoundingClientRect(); montrer(wrap, data.dates.length - 1, null, r.top + r.height / 2); });
  document.addEventListener('focusout', e => { const wrap = e.target.closest && e.target.closest('.courbe[data-courbe]'); if (wrap) cacher(wrap); });

  /* ---------- Fenêtre « Détails et courbes » ---------- */
  const carteCourbe = ch => { const l0 = ch.lignes[0]; const last = l0.pts[l0.pts.length - 1], prev = l0.pts[l0.pts.length - 2] || l0.avant; const delta = prev ? (last.v - prev.v) : null;
    return `<div class="courbe-card"><div class="row between" style="align-items:baseline"><b>${esc(ch.titre)}</b><span class="small muted">${esc(ch.unite || '')}</span></div><div class="small ink2" style="margin:2px 0 6px">${ch.lignes.length > 1 ? esc(l0.nom) + ' ' : ''}<b class="mono">${last.sym || ''}${fmtV(last.v)}${ch.unite ? ' ' + esc(ch.unite) : ''}</b> le ${R.fmtDate(last.date)}${prev ? ` · <span class="muted">${delta > 0 ? '+' : ''}${fmtV(delta)} depuis le ${R.fmtDate(prev.date)}</span>` : ' · <span class="muted">première valeur</span>'}</div>${R.courbe(ch)}</div>`; };
  const filtrePeriode = () => { const per = (R.ui.courbes && R.ui.courbes.periode) || 0; const opts = [[6, '6 mois'], [12, '12 mois'], [24, '24 mois'], [0, 'Tout']]; return `<div class="row" style="gap:6px;align-items:center"><span class="small muted">Période</span>${opts.map(o => `<button type="button" class="btn sm${per === o[0] ? ' primary' : ''}" data-action="courbesPeriode" data-mois="${o[0]}">${o[1]}</button>`).join('')}</div>`; };
  const depuis = () => { const per = (R.ui.courbes && R.ui.courbes.periode) || 0; return per ? R.addDays(R.today(), -Math.round(per * 30.44)) : null; };
  const filtrerCharts = (charts, d) => !d ? charts : charts.map(ch => ({ ...ch, lignes: ch.lignes.map(l => ({ ...l, pts: l.pts.filter(p => p.date >= d), avant: l.pts.filter(p => p.date < d).slice(-1)[0] })).filter(l => l.pts.length) })).filter(ch => ch.lignes.length);
  R.modalCourbes = (p, quoi) => {
    R.ui.courbes = R.ui.courbes || { periode: 12 }; const d = depuis(); const bio = quoi === 'bio';
    const charts = filtrerCharts(bio ? R.seriesBio(p) : R.seriesClinique(p), d);
    const rows = bio ? null : R.lignesCliniques(p).filter(r => !d || r.date >= d);
    const body = `<div class="row between" style="gap:10px"><div class="small ink2">${bio ? 'Une courbe par analyse : les valeurs sont celles saisies dans les contrôles marqués « Fait ». Survolez un point ou utilisez les flèches du clavier pour lire les valeurs.' : 'Une courbe par mesure : poids, IMC, température, fréquence cardiaque, saturation (SpO₂) et tension viennent de chaque séance réalisée et de chaque consultation saisie.'}</div>${filtrePeriode()}</div>
      ${charts.length ? `<div class="courbes-grid">${charts.map(carteCourbe).join('')}</div>` : `<div class="empty">Aucune valeur numérique${d ? ' sur cette période' : ''}. ${bio ? 'Saisissez les résultats dans la fenêtre « Fait » des contrôles biologiques.' : 'Renseignez le poids et les constantes dans la fenêtre « Fait » des séances.'}</div>`}
      ${bio ? '' : `<div><div class="caps mb8">Signes cliniques par séance</div>${R.stripSignes(rows)}</div>`}
      <div><div class="caps mb8">${bio ? 'Tableau des résultats' : 'Tableau des examens cliniques'}</div>${bio ? R.tableBio(p, d) : R.tableClinique(p, d)}</div>
      ${bio ? '<p class="small muted" style="margin:0">Les zones de référence sont indicatives (enfant : seuils OMS pour l’hémoglobine, ferritine enfant ; zones adultes à partir de 18 ans) : adaptez-les aux normes de votre laboratoire.</p>' : ''}`;
    R.modal({ title: `${bio ? 'Résultats biologiques' : 'Examens cliniques'} — ${esc(R.nomComplet(p))}`, wide: true, body, foot: `<button type="button" class="btn primary" data-action="closeModal">Fermer</button>` });
    R.ui.courbes.pid = p.id; R.ui.courbes.quoi = quoi;
  };
  Object.assign(R.actions, {
    bioCourbes(el) { R.modalCourbes(R.patient(el.dataset.pid), 'bio'); },
    cliniqueCourbes(el) { R.modalCourbes(R.patient(el.dataset.pid), 'clinique'); },
    courbesPeriode(el) { R.ui.courbes.periode = +el.dataset.mois; const p = R.patient(R.ui.courbes.pid); if (p) R.modalCourbes(p, R.ui.courbes.quoi); const b = document.querySelector('#modal-root [data-action="courbesPeriode"][data-mois="' + R.ui.courbes.periode + '"]'); if (b) b.focus(); }
  });

  /* ---------- Courbes pour les documents imprimés (carnet professionnel, compte rendu) ---------- */
  R.fmtV = fmtV;
  const ORDRE_DOC = ['poids', 'crp', 'calpro', 'tdm', 'hb', 'alb', 'transa', 'ferr', 'b12', 'imc', 'temp', 'fc', 'ta'];
  /* séries des documents : taux résiduel coupé au dernier changement de molécule (zone = cible de cette molécule) */
  R.seriesDoc = p => [...R.seriesClinique(p), ...R.seriesBio(p)].map(ch => { if (ch.key !== 'tdm') return ch; const der = ch.lignes.flatMap(l => l.pts).sort((a, b) => a.date.localeCompare(b.date)).pop(); if (!der || der.dci === undefined) return ch;
    const dci = der.dci, mol = String(dci).split(' — ')[0], c = der.fig ? [der.fig.min, der.fig.max] : R.cibleTdmDe(dci, p, der.date), lignes = ch.lignes.map(l => ({ ...l, pts: l.pts.filter(x => x.dci === dci) })).filter(l => l.pts.length);
    return { ...ch, titre: mol ? `Taux résiduel — ${mol.toLowerCase()}` : ch.titre, dci: mol, ref: c || null, refLib: 'cible', lignes }; });
  /* température, fréquence cardiaque, tension : courbe imprimée seulement si une valeur est anormale
     FC de l'enfant : fréquence d'éveil PALS 2020 [âge maximal exclu, min, max] ; TA : ≥ 140/90 ou systolique < 90 (adulte), ≥ 130/80 avant 18 ans (seuil AAP 2017 de l'adolescent) */
  const FC_ENFANT = [[1, 100, 180], [3, 98, 140], [6, 80, 120], [12, 75, 118], [18, 60, 100]];
  const valeurAnormale = (p, ch, l, v) => { const a = agePatient(p); if (ch.key === 'temp') return v < R.REFS.temperature[0] || v > R.REFS.temperature[1];
    if (ch.key === 'fc') { const r = a == null ? null : a >= 18 ? R.REFS.fc : (FC_ENFANT.find(x => a < x[0]) || []).slice(1); return !!(r && r.length === 2 && (v < r[0] || v > r[1])); }
    if (ch.key === 'ta') { const sys = /^sys/i.test(l.nom || ''); return a != null && a < 18 ? (sys ? v >= 130 : v >= 80) : (sys ? v >= 140 || v < 90 : v >= 90); } return false; };
  const courbeUtile = (p, ch) => !['temp', 'fc', 'spo2', 'ta'].includes(ch.key) /* SpO₂ : aucun seuil défini, courbe jamais imprimée (écran seulement) */ || ch.lignes.some(l => l.pts.some(x => valeurAnormale(p, ch, l, x.v)));
  /* courbes des documents : au moins 2 points sur la période ; taille (dès 2 mesures, même identiques) en premier avant 18 ans, juste après le poids sinon —
     elle est dans l'ordre fixe, donc jamais évincée par le plafond (9 dans le carnet A4, 6 dans le relevé et le compte rendu) */
  const ORDRE_ADULTE = ORDRE_DOC.flatMap(k => k === 'poids' ? ['poids', 'taille'] : [k]);
  /* une série par courbe (décision D2, jamais deux séries ni deux axes) : ASAT / ALAT et tension systolique / diastolique deviennent une courbe par ligne, chacune avec sa zone */
  const zoneTxt = r => !r ? '' : +r[0] === 0 && r[1] != null ? `zone : ≤ ${fmtV(r[1])}` : `zone : ${R.refTexte(r)}`;
  const titreLigne = (ch, l) => ch.key === 'transa' ? l.nom : ch.key === 'ta' ? `${ch.titre} ${String(l.nom || '').toLowerCase()}` : `${ch.titre} — ${l.nom}`;
  const uneSerie = ch => ch.lignes.length < 2 ? [ch] : ch.lignes.map(l => { const r = l.ref || ch.ref || null; return Object.assign({}, ch, { titre: titreLigne(ch, l), ref: r, zoneLib: ch.zoneLib ? zoneTxt(r) : '', lignes: [l] }); });
  /* max : plafond du document compté AVANT la scission (ASAT / ALAT ou la tension n'occupent qu'un emplacement : aucune autre courbe n'est poussée hors du document) */
  R.chartsDoc = (p, depuis, max) => { const ordre = (agePatient(p) ?? 99) < 18 ? ['taille', ...ORDRE_DOC] : ORDRE_ADULTE; const rang = ch => { const i = ordre.indexOf(ch.key); return i < 0 ? 50 : i; }; const deux = ch => ch.lignes.some(l => l.pts.length >= 2);
    const L = filtrerCharts(R.seriesDoc(p), depuis || null).filter(ch => courbeUtile(p, ch) && deux(ch)).sort((a, b) => rang(a) - rang(b)); return (max ? L.slice(0, max) : L).flatMap(uneSerie).filter(deux); };
  /* o : { depuis, max (6), cols (3), valeurs (false : sans la ligne chiffrée sous le titre, quand le document a déjà le tableau des dernières valeurs),
         garderHauteur (true : si la scission ajoute une rangée au-delà du plafond, les courbes sont moins hautes et la grille garde la hauteur prévue — même nombre de pages) } */
  R.courbesDoc = (p, o) => {
    o = o || {}; const max = o.max || 6, cols = o.cols || 3, charts = R.chartsDoc(p, o.depuis, max); if (!charts.length) return '';
    const rangs = Math.ceil(charts.length / cols), rangsMax = Math.ceil(max / cols), h = o.garderHauteur && rangs > rangsMax ? Math.round(150 * rangsMax / rangs) : 150;
    return `<div class="doc-courbes" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${charts.map(ch => { const l0 = ch.lignes[0]; const last = l0.pts[l0.pts.length - 1], prev = l0.pts[l0.pts.length - 2] || l0.avant; const dv = prev ? last.v - prev.v : null;
      return `<div class="doc-courbe"><div class="dc-t"><b>${esc(ch.titre)}</b><span>${esc([ch.unite || '', ch.zoneLib || ''].filter(Boolean).join(' · '))}</span></div>${o.valeurs === false ? '' : `<div class="dc-v">${ch.lignes.length > 1 ? esc(l0.nom) + ' ' : ''}<b>${last.sym || ''}${fmtV(last.v)}</b> le ${R.fmtDate(last.date)}${dv != null ? ` · ${dv > 0 ? '+' : ''}${fmtV(dv)}` : ''}${ch.ref ? ` · ${esc(ch.refLib || 'réf.')} ${R.refTexte(ch.ref)}` : ''}</div>`}${R.courbe(ch, { h, w: 340, compact: true })}</div>`; }).join('')}</div>`;
  };
  /* dernière valeur d'une série, la précédente et le sens d'évolution (tableau des dernières valeurs, résumé du compte rendu) ; zone de la ligne si elle a la sienne (ASAT / ALAT de l'enfant) */
  R.evolSerie = (ch, l) => { const pts = l.pts, ref = l.ref || ch.ref; const last = pts[pts.length - 1], prev = pts[pts.length - 2]; return { last, prev, sens: !last || !prev ? '' : Math.abs(last.v - prev.v) < 1e-9 ? 'stable' : last.v > prev.v ? 'en hausse' : 'en baisse', hors: !!(last && ref && (last.v < ref[0] || (ref[1] != null && last.v > ref[1]))) }; };
  /* dernières valeurs : une ligne par donnée suivie, avec la précédente et le sens d'évolution */
  R.tableDernieres = (p, depuis) => {
    const charts = [...R.seriesClinique(p), ...R.seriesBio(p)].filter(ch => ['poids', 'imc', 'crp', 'calpro', 'tdm', 'hb', 'alb', 'transa', 'ferr', 'b12'].includes(ch.key) || /^libre-bio|^vit/.test(ch.key));
    const rows = []; charts.forEach(ch => ch.lignes.forEach(l => { const { last, prev, sens, hors } = R.evolSerie(ch, l); if (!last || (depuis && last.date < depuis)) return;
      rows.push(`<tr><td>${esc(ch.lignes.length > 1 ? l.nom : ch.titre)}</td><td class="m${hors ? ' hors' : ''}"${hors ? ' style="font-weight:700"' : ''}>${last.sym || ''}${fmtV(last.v)} ${esc(ch.unite || '')}${hors ? ' *' : ''}</td><td class="m">${R.fmtDate(last.date)}</td><td class="m">${prev ? `${prev.sym || ''}${fmtV(prev.v)} (${R.fmtDate(prev.date)})` : '—'}</td><td>${sens}</td><td>${(l.ref || ch.ref) ? `${ch.refLib === 'cible' ? 'cible ' : ''}${R.refTexte(l.ref || ch.ref)}` : ''}</td></tr>`); }));
    return rows.length ? `<table class="doc-table"><thead><tr><th>Donnée</th><th>Dernière valeur</th><th>Date</th><th>Précédente</th><th>Évolution</th><th>Réf. ou cible</th></tr></thead><tbody>${rows.join('')}</tbody></table><div style="font-size:8pt;color:#5F6E69;margin-top:3px">* hors de la zone de référence indicative ou sous la cible</div>` : '<p style="font-size:9.5pt;color:#5F6E69;margin:0">Aucun résultat chiffré sur la période.</p>';
  };
  /* Un contrôle annulé par l'équipe n'est pas recréé par le plan ou la prolongation (tolérance de 10 jours) */
  R.bloqueParAnnulation = (p, s) => p.surveillance.some(x => x.statut === 'annulee' && x.annuleLe && !x.annuleAuto && x.id === s.id && (x.nom || '') === (s.nom || '') && x.echeance && s.echeance && Math.abs(R.diffDays(x.echeance, s.echeance)) <= 10);
  /* séance à laquelle le dosage est réellement rattaché aujourd'hui (le libellé enregistré peut être périmé : report, suspension, annulation, renumérotation) */
  R.seanceAvantTdm = (p, s) => { if (!s || !s.avantSeance || s.statut !== 'prevue' || (p && p.statut === 'suspendu')) return ''; /* traitement suspendu : les séances sont en attente, le prélèvement n'est rattaché à aucune */ const c = ((p && p.cures) || []).find(x => x.statut === 'prevue' && x.datePrevue === s.echeance); return c ? c.label : ''; };
  /* Le dosage résiduel se prélève juste avant une perfusion : chaque dosage prévu est placé le jour de la séance suivante */
  R.alignerTdm = p => {
    if (!p || !p.cures || !p.surveillance) return 0; const t = R.today(); let n = 0; const prises = new Set();
    const seances = p.cures.filter(c => c.statut === 'prevue' && c.datePrevue >= t).sort((a, b) => a.datePrevue.localeCompare(b.datePrevue));
    p.surveillance.filter(s => s.id === 'tdm' && s.statut === 'prevue' && s.mode === 'echeance' && s.echeance >= t && !(s.reports || []).length).sort((a, b) => a.echeance.localeCompare(b.echeance)).forEach(s => {
      /* un dosage déjà posé sur une séance prévue libre y reste (fonction idempotente) ; sinon séance suivante dans la fenêtre ; aucune séance : la mention « avant la perfusion » est retirée */
      delete s.avantSeance; const c = seances.find(x => x.datePrevue === s.echeance && !prises.has(x)) || seances.find(x => x.datePrevue >= R.addDays(s.echeance, -21) && !prises.has(x)); if (!c || R.diffDays(s.echeance, c.datePrevue) > 60) return;
      prises.add(c); if (s.echeance !== c.datePrevue) { s.echeance = c.datePrevue; s.jour = R.diffDays(R.j0(p, s.cycle), s.echeance); n++; } s.avantSeance = c.label;
    });
    if (R.rafraichirCiblesTdmPatient) R.rafraichirCiblesTdmPatient(p); /* cible écrite sur chaque dosage généré : molécule du cycle, atteinte périnéale, réglage de Paramètres (idempotent, hors compte) */
    return n;
  };
})(window.RYZE);

