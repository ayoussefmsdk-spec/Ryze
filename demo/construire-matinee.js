#!/usr/bin/env node
/* =====================================================================
   HDJ — demo/construire-matinee.js : construit la base « matinée »
   (demo/matinee.json) = la base vitrine (demo/vitrine.json, importée telle
   quelle) + le dossier d'Adam BOUKILI, ENTIÈREMENT FICTIF, créé et alimenté
   par les vraies fenêtres de l'application, comme construire-vitrine.js.

   Adam, 9 ans, maladie de Crohn, infliximab 5 mg/kg toutes les 8 semaines
   (données de la vidéo d'ouverture, docs/VIDEO-REPONSE.md) :
   - mardi 07/04/2026 : dossier créé par l'assistant (24 kg), J0 le mardi 14/04 à 08:30 ;
   - cinq cures réalisées par les IDE, des mardis : 14/04 (S0), 28/04 (S2),
     26/05 (S6), 21/07 (S14) et 15/09/2026 (S22 = cure n° 5) (poids, taille,
     lot, TA, FC, T°, SpO₂, tolérance, examen clinique) ; poids de 24 kg en
     avril à 25 kg le 15/09 (dernier poids du dossier) ;
   - 15/09, après la cure n° 5 : « Modifier la posologie » (5 mg/kg recalculés
     au poids de 25 kg) : les cures à venir passent à 125 mg. Dose prévue,
     dernier poids et feuille du jour disent donc la même chose (125 mg pour
     25 kg) jusqu'à la pesée du 10/11 (28 kg, soit 140 mg) ;
   - 14/04 : bilan biologique et calprotectine de J0 ajoutés (« Ajouter un
     contrôle ») ; contrôles du plan de surveillance « Marquer fait » à leur
     échéance (CRP et calprotectine en baisse nette d'avril à septembre) ;
   - 15/09 : réaction pendant la perfusion (prurit, flush du visage, débit
     ralenti, reprise sans incident), prémédication retenue pour les cures
     suivantes, note du médecin « Prochaine cure : débit lent, prémédication
     systématique. » ;
   - mardi 10/11/2026 à 08:30 : cure du jour PRÉVUE (125 mg), dosage
     résiduel à prélever avant la perfusion ; cure suivante le 05/01/2027.
   Lundi 9/11 (date de la vitrine) : les 4 séances du jour de la vitrine sont
   marquées réalisées par les IDE et le dosage de Yassine BENNANI fait par le
   médecin, pour qu'elles ne passent pas « en retard » au 10/11.
   L'horloge de la page avance de date en date (page.clock) et finit au
   mardi 10 novembre 2026 (lendemain de la date de la base vitrine). Export
   final par « Exporter la base » à cette date.

   Usage :
     export NODE_PATH=$(npm root -g)
     node demo/construire-matinee.js              construit + vérifie
     node demo/construire-matinee.js --sans-verif
   demo/vitrine.json n'est jamais modifié.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function chargerPlaywright() {
  try { return require('playwright'); } catch (e) { /* suite */ }
  try { const g = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); return require(path.join(g, 'playwright')); } catch (e) { /* suite */ }
  console.error('Playwright introuvable : export NODE_PATH=$(npm root -g)'); process.exit(2);
}
const RACINE = path.resolve(__dirname, '..');
const APP_URL = 'file://' + path.join(RACINE, 'app', 'index.html');
const VITRINE = path.join(__dirname, 'vitrine.json');
const SORTIE = path.join(__dirname, 'matinee.json');
const OUT = process.env.MATINEE_OUT || path.join(require('os').tmpdir(), 'matinee-verif');
const CHROMIUM = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
const ARGS = ['--disable-background-networking', '--disable-component-update', '--no-first-run'];
const log = (...a) => console.log(...a);

/* ---------- dates (chaînes AAAA-MM-JJ, calcul en UTC) ---------- */
const dt = s => new Date(s + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
const add = (s, n) => iso(new Date(dt(s).getTime() + n * 864e5));
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const dow = s => dt(s).getUTCDay();
const ouvert = s => dow(s) >= 1 && dow(s) <= 5;
const instant = (date, heure) => { const [h, m] = (heure || '08:00').split(':').map(Number); const d = dt(date); d.setUTCHours(h, m, 0, 0); return d; };
const fr = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
const decr = (t, a, b, tau) => b + (a - b) * Math.exp(-Math.max(0, t) / tau);

/* =====================================================================
   Le dossier d'Adam (fictif)
   ===================================================================== */
const AUJ = '2026-11-10'; /* « aujourd'hui » du film : mardi 10/11/2026 (la base vitrine est datée du lundi 9/11) */
const ADAM = {
  ipp: '2026-00148', prenom: 'Adam', nom: 'BOUKILI', sexe: 'M', ddn: '2017-06-14', tel: '06 62 37 51 84', medecin: 'MOUSSADDEK',
  patho: 'MC', paris: { A: 'A1a', L: 'L3', B: 'B1', G: 'G0', sev: 'jamais', score: 35 }, dateDiag: '2026-03-10',
  proto: 'ifx-iv', specialite: 'Remsima®', cree: '2026-04-07', j0: '2026-04-14', heure: '08:30',
  tt: 'Azathioprine 2,5 mg/kg/j (60 mg/j) ; fer per os 3 mois', allergies: 'Aucune allergie connue', consang: 'non', comorb: '—', atcd: { oui: false }
};
const POIDS_CREATION = 24.0, TAILLE_CREATION = 127.8;
/* cures réalisées (des mardis) : poids croissants (24 kg en avril, 25 kg le 15/09 : c'est le poids de la dose prévue du 10/11), taille, lot fictif, constantes, IDE */
const SEANCES = [
  { d: '2026-04-14', poids: 24.0, taille: 128.0, lot: 'RMS26C045', ta: '98/58', fc: 96, temp: '36.8', spo2: 99, ide: 'OUAHBI', digestif: '4 selles/j, douleurs abdominales post-prandiales' },
  { d: '2026-04-28', poids: 24.2, taille: 128.2, lot: 'RMS26C045', ta: '100/60', fc: 92, temp: '36.7', spo2: 99, ide: 'ZEMMOURI', digestif: '2 selles/j, molles, sans sang' },
  { d: '2026-05-26', poids: 24.5, taille: 128.6, lot: 'RMS26D112', ta: '102/62', fc: 90, temp: '36.9', spo2: 98, ide: 'OUAHBI', digestif: '1 à 2 selles/j, moulées, sans sang' },
  { d: '2026-07-21', poids: 24.8, taille: 129.5, lot: 'RMS26G218', ta: '100/58', fc: 88, temp: '36.6', spo2: 99, ide: 'ZEMMOURI', digestif: '1 selle/j, moulée, sans sang' },
  { d: '2026-09-15', poids: 25.0, taille: 130.4, lot: 'RMS26G218', ta: '102/60', fc: 90, temp: '36.9', spo2: 98, ide: 'ZEMMOURI', digestif: '1 selle/j, moulée, sans sang',
    tolerance: 'Réaction mineure (gérée, perfusion terminée)', commentaire: 'prurit et flush du visage à 40 min — débit ralenti, dexchlorphéniramine IV, reprise sans incident',
    premedication: 'Paracétamol + dexchlorphéniramine', premedDefaut: true, duree: '2 h' /* débit ralenti */ }
];
/* biologie : t = jours depuis J0 (CRP et calprotectine en baisse nette, bilans normaux ensuite) */
const BIO = t => ({ crp: decr(t, 36, 1.6, 40), calpro: decr(t, 1450, 55, 60), hb: decr(t, 10.9, 12.8, 80), alb: decr(t, 32, 41.5, 60), ferr: decr(t, 11, 55, 90), gb: 7.4, plq: decr(t, 470, 300, 60), asat: 27, alat: 18, b12: 410 });
function resultatControle(s, date) {
  const v = BIO(diff(ADAM.j0, date));
  switch (s.id) {
    case 'biostd': return { val_nfs: `Hb ${fr(v.hb)} g/dL · GB ${fr(v.gb)} G/L · plaquettes ${Math.round(v.plq)} G/L`, val_crp: fr(v.crp), val_transa: `${v.asat} / ${v.alat}`, val_b12: String(v.b12), val_alb: fr(v.alb, 0), val_ferr: fr(v.ferr, 0), note: v.ferr < 15 ? 'Carence martiale : fer per os poursuivi' : v.hb < 11.5 ? 'Anémie en cours de correction' : 'Bilan normal' };
    case 'calpro': return { resultat: `${Math.round(v.calpro)} µg/g`, note: v.calpro > 500 ? 'Inflammation muqueuse encore active' : v.calpro < 150 ? 'Normalisée' : 'En baisse' };
    case 'tdm': return { tdm_mol: 'Infliximab', tdm_taux: date < '2026-07-01' ? '6.4' : '5.8', tdm_ac: 'neg', tdm_titre: '', note: '' };
    case 'actnf': return { resultat: 'Anticorps anti-infliximab non détectés', note: '' };
    case 'echo': return { resultat: 'Paroi iléale 2,4 mm, doppler normal', note: '' };
    default: return { resultat: 'Normal', note: '' };
  }
}
/* bilan pré-biothérapie (fait avant la création du dossier) */
function bilanPre(date) {
  const A = s => ({ statut: 'fait_anormal', date, commentaire: s }), N = s => ({ statut: 'fait_normal', date, commentaire: s || '' }), NA = s => ({ statut: 'na', date: '', commentaire: s || '' });
  const b = {
    igra: N('QuantiFERON négatif'), rxt: N('Normale'), vhb: N('Ag HBs négatif, anti-HBc négatif, anti-HBs 112 UI/L (vacciné)'), vhc: N('Négatif'), vih: N('Négatif (accord des parents)'),
    ebv: N('IgG anti-VCA positives (immunisé)'), cmv: N('IgG négatives'), vzv: N('IgG positives (varicelle à 5 ans)'), sero2: N('Rougeole IgG positives, VHA IgG positives'),
    hb: A('Hb 10,9 g/dL, microcytaire'), nfs: N('GB 9,4 G/L, plaquettes 472 G/L'), crp: A('36 mg/L'), vs: A('34 mm à la 1re heure'),
    ferr: A('Ferritine 11 ng/mL, CST 9 % (carence martiale)'), bh: N('ASAT 27, ALAT 18 UI/L ; GGT 12 UI/L'), alb: A('32 g/L'), renal: N('Créatinine 4 mg/L, DFG normal'), iono: N('Normal'),
    lip: NA('sans objet (anti-TNF)'), sinus: N('Sinus clairs'), foyer: N('Pas de carie, ECBU stérile'),
    croiss: N('Taille et poids dans le couloir habituel ; Tanner 1'), hcg: NA('garçon'),
    derm: N('Peau saine'), ecg: NA(), oph: NA(), pni: N('Calendrier PNI à jour (BCG, ROR ×2) ; grippe faite'),
    calpro0: A('1 450 µg/g'), endo0: A('SES-CD 14 : ulcérations iléales et coliques'), colo0: A('Iléo-coloscopie : ulcérations aphtoïdes, iléon terminal et côlon droit'),
    histo0: A('Granulomes épithélioïdes sans nécrose, activité modérée'), clostr: N('Toxine C. difficile négative, coproculture négative')
  };
  return Object.keys(b).map(id => Object.assign({ id }, b[id]));
}
/* lundi 9/11/2026 dans la vitrine : séances prévues ce jour-là et dosage de Yassine BENNANI, laissés « prévus » par la base vitrine
   (datée du 9/11). Au mardi 10/11, ils passeraient « en retard » : on les marque faits le 9/11, par les vraies fenêtres
   (IDE pour les séances, médecin pour le dosage). Rien d'autre de la vitrine n'est touché (verifier-matinee.js le contrôle). */
const VEILLE = '2026-11-09';
const VEILLE_SEANCES = [
  { nom: 'BENNANI', prenom: 'Yassine', label: 'S62', saisie: '09:30', ide: 'OUAHBI', poids: 43.6, taille: 158.0, lot: 'RMS26K031', ta: '108/64', fc: 74, temp: '36.6', spo2: 99, duree: '1 h', puberte: 'Tanner 3', digestif: '1 à 2 selles/j, moulées, sans sang' },
  { nom: 'TAZI', prenom: 'Mehdi', label: 'S20', saisie: '10:15', ide: 'ZEMMOURI', poids: 43.8, taille: 160.6, lot: 'STL26J118', ta: '106/62', fc: 78, temp: '36.7', spo2: 99, duree: '— (SC / PO)', puberte: 'Tanner 3', digestif: '1 à 2 selles/j, moulées, sans sang' },
  { nom: 'AMRANI', prenom: 'Anas', label: 'S22', saisie: '11:00', ide: 'ZEMMOURI', poids: 25.4, taille: 123.6, lot: 'RMS26K031', ta: '98/60', fc: 86, temp: '36.8', spo2: 98, duree: '1 h', puberte: 'Tanner 1', digestif: '1 à 2 selles/j, moulées, sans sang' },
  { nom: 'ZNIBER', prenom: 'Kenza', label: 'S2', saisie: '14:15', ide: 'OUAHBI', poids: 38.4, taille: 152.6, lot: 'RMS26K031', ta: '104/62', fc: 80, temp: '36.7', spo2: 99, duree: '2 h', puberte: 'Tanner 2', digestif: '3 selles/j, quelques traces de sang, sans réveil nocturne' }
];
/* dosage de Yassine BENNANI (avant S62) : précédents 7,4 · 8,2 · 7,5 · 6,4 µg/mL sans anticorps, cible ≥ 5 µg/mL */
const VEILLE_TDM = { nom: 'BENNANI', prenom: 'Yassine', saisie: '07:50', par: 'MOUSSADDEK', vals: { tdm_mol: 'Infliximab', tdm_taux: '6.8', tdm_ac: 'neg', tdm_titre: '', note: '' } };

/* événements datés (heure, auteur) en dehors des séances et des contrôles */
const EV = [
  { date: '2026-04-07', heure: '11:00', par: 'OUAHBI', type: 'note', txt: 'Première perfusion prévue le mardi 14/04 à 8 h 30 : famille informée (à jeun non nécessaire, crème anesthésiante 1 h avant).' },
  /* bilan biologique et calprotectine de J0 (« Ajouter un contrôle », faits le matin de S0) : premier point des courbes en avril */
  { date: '2026-04-14', heure: '08:00', par: 'MOUSSADDEK', type: 'controle', vals: { id: 'biostd', date: '2026-04-14' } },
  { date: '2026-04-14', heure: '08:05', par: 'MOUSSADDEK', type: 'controle', vals: { id: 'calpro', date: '2026-04-14' } },
  { date: '2026-09-15', heure: '14:00', par: 'MOUSSADDEK', type: 'posologie', vals: { type: 'mgkg', valeur: '5', intervalle: '56', intervalle_sem: '8', motif: 'dose recalculée au poids de 25 kg (cure n° 5)' } },
  { date: '2026-09-15', heure: '14:30', par: 'MOUSSADDEK', type: 'note', titre: 'Réaction à la perfusion (cure n° 5)', txt: 'Prochaine cure : débit lent, prémédication systématique.' }
];

/* ---------- pilotage de la page (mêmes outils que construire-vitrine.js) ---------- */
const OUTILS = () => {
  const R = window.RYZE, S = R.S;
  window.__V = {
    el(ds, extra) { return Object.assign({ dataset: Object.assign({}, ds || {}), value: '', checked: false, closest: () => null }, extra || {}); },
    toasts() { const t = document.getElementById('toast-root'); return t ? t.innerText.replace(/\s+/g, ' ').trim() : ''; },
    viderToasts() { const t = document.getElementById('toast-root'); if (t) t.innerHTML = ''; },
    remplir(f, vals) {
      for (const [k, v] of Object.entries(vals || {})) {
        const els = [...f.querySelectorAll(`[name="${k}"]`)]; if (!els.length) throw new Error('champ absent : ' + k);
        const e0 = els[0];
        if (e0.type === 'radio') { els.forEach(e => { e.checked = e.value === String(v); }); const c = els.find(e => e.checked); if (!c) throw new Error(`choix absent : ${k}=${v}`); c.dispatchEvent(new Event('change', { bubbles: true })); }
        else if (e0.type === 'checkbox') { const arr = Array.isArray(v) ? v.map(String) : null; els.forEach(e => { e.checked = arr ? arr.includes(e.value) : !!v; }); }
        else if (e0.tagName === 'SELECT') { if (![...e0.options].some(o => o.value === String(v))) throw new Error(`option absente : ${k}=${v} (${[...e0.options].map(o => o.value).join(' | ')})`); e0.value = String(v); e0.dispatchEvent(new Event('change', { bubbles: true })); }
        else { e0.value = v == null ? '' : String(v); e0.dispatchEvent(new Event('input', { bubbles: true })); e0.dispatchEvent(new Event('change', { bubbles: true })); }
      }
    },
    fenetre(action, ds, vals, extra) {
      R.closeModal(); this.viderToasts(); R.actions[action](this.el(ds, extra));
      const f = document.querySelector('#modal-root form'); if (!f) throw new Error(`pas de fenêtre pour ${action} : ${this.toasts()}`);
      this.remplir(f, vals); const g = document.querySelector('#modal-root form') || f;
      const inv = [...g.querySelectorAll(':invalid')].map(e => e.name).filter(Boolean);
      if (inv.length) throw new Error(`${action} : champs invalides ${inv.join(', ')}`);
      g.requestSubmit();
      if (g.isConnected && document.querySelector('#modal-root form') === g) throw new Error(`${action} : non enregistré — ${this.toasts()}`);
      R.closeModal();
    },
    soumettre(action, obj) { if (!R.autorise(action)) throw new Error('droits : ' + action); const fd = new FormData(); Object.entries(obj).forEach(([k, v]) => { if (Array.isArray(v)) v.forEach(x => fd.append(k, x)); else if (v !== false && v != null) fd.append(k, v); }); R.actions[action](null, fd); },
    pid: ipp => { const p = S.patients.find(x => x.ipp === ipp); if (!p) throw new Error('dossier introuvable : ' + ipp); return p; },
    uid: nom => { const u = S.users.find(x => x.nom === nom); if (!u) throw new Error('code introuvable : ' + nom); return u.id; },
    connecte(nom) { R.session(this.uid(nom)); },
    calme() { R.closeModal(); if (S.route.page !== 'equipe') { S.route = { page: 'equipe', params: {} }; } }
  };
};

async function importerRemplacer(page, texte) {
  const R = (fn, a) => page.evaluate(fn, a);
  await R(() => window.RYZE.actions.importerBase()); await page.fill('#import-txt', texte); await page.check('input[name="import-mode"][value="remplacer"]');
  await R(() => window.RYZE.actions.importerBaseOk()); await page.waitForSelector('[data-action="importerRemplacerOk"]', { timeout: 5000 });
  const dl = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await R(() => window.RYZE.actions.importerRemplacerOk()); await dl; await page.waitForSelector('#login-code', { timeout: 10000 });
}
async function connexion(page, code) { await page.fill('#login-code', code); await page.click('form[data-form="loginCode"] button[type=submit]'); await page.waitForSelector('.shell', { timeout: 10000 }); }

async function principal() {
  const { chromium } = chargerPlaywright();
  fs.mkdirSync(OUT, { recursive: true });
  const texteVitrine = fs.readFileSync(VITRINE, 'utf8'); const vit = JSON.parse(texteVitrine);
  if (vit.patients.some(p => p.nom === ADAM.nom || p.ipp === ADAM.ipp)) throw new Error('nom ou numéro de dossier d’Adam déjà présent dans la vitrine');
  log(`Matinée — vitrine (${vit.patients.length} dossiers) + ${ADAM.prenom} ${ADAM.nom}, du ${ADAM.cree} au ${AUJ}`);
  const nav = await chromium.launch({ executablePath: CHROMIUM, args: ARGS });
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, locale: 'fr-FR', timezoneId: 'UTC', acceptDownloads: true });
  const page = await ctx.newPage();
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); }); page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.clock.install({ time: instant(ADAM.cree, '07:30') });
  let tCourant = 0;
  const heure = async (date, h) => { let t = instant(date, h).getTime(); if (t <= tCourant) t = tCourant + 60000; tCourant = t; await page.clock.setSystemTime(new Date(t)); };
  const E = async (fn, arg) => { try { return await page.evaluate(fn, arg); } catch (e) { throw new Error(String(e.message).split('\n')[0]); } };

  /* ---------- 1. base vitrine importée telle quelle (Paramètres → Importer → Remplacer) ---------- */
  await page.goto(APP_URL); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.reload(); await page.waitForSelector('#login-code');
  await connexion(page, 'MED001'); await importerRemplacer(page, texteVitrine); await connexion(page, 'AAA111');
  await page.evaluate(OUTILS);

  /* ---------- 2. création du dossier par l'assistant (Dr Y. MOUSSADDEK) ---------- */
  const creerDossier = async (D, poids, taille, bilan) => {
    const o = { d: { nom: D.nom, prenom: D.prenom, ddn: D.ddn, sexe: D.sexe, ipp: D.ipp, tel: D.tel, poids: String(poids), taille: String(taille), pathologie: D.patho, paris: D.paris, dateDiag: D.dateDiag, traitementsAssocies: D.tt, allergies: D.allergies, antecedentsBio: 'Aucune biothérapie antérieure', comorbidites: D.comorb, consanguinite: D.consang, atcdFam: D.atcd },
      medecin: D.medecin, proto: D.proto, specialite: D.specialite, j0: D.j0, heure: D.heure, horizon: Math.max(365, diff(D.j0, AUJ) + 300) /* comme la vitrine : planification au-delà de la date des films */, cfg: { biostd: { periode: 56 }, calpro: { periode: 56 } }, bilan };
    await E(o => { const R = window.RYZE, S = R.S, V = window.__V; V.connecte(o.medecin); R.closeModal(); R.ui.w = null; if (S.brouillons) delete S.brouillons[S.user];
      R.go('nouveau'); const w = R.ui.w; if (!w) throw new Error('assistant absent');
      Object.assign(w.d, o.d, { paris: Object.assign({}, o.d.paris), medecinId: V.uid(o.medecin) }); R.sevSync(w.d.paris, w.d.pathologie);
      R.actions.wProto(V.el({ id: o.proto })); w.specialite = o.specialite; w.dateDebut = o.j0; w.heure = o.heure; w.horizon = o.horizon; w.carnetMixte = true;
      Object.keys(o.cfg).forEach(k => { w.cfg.items[k] = Object.assign(w.cfg.items[k] || {}, o.cfg[k], { on: true }); });
      o.bilan.forEach(b => { const x = w.bilan.find(y => y.id === b.id); if (x) Object.assign(x, b); else w.bilan.push(b); });
      R.actions.wCreate(); const p = S.patients.find(x => x.ipp === o.d.ipp); if (!p) throw new Error(`dossier non créé : ${V.toasts()}`); V.calme(); }, o);
  };
  await heure(ADAM.cree, '10:00');
  await creerDossier(ADAM, POIDS_CREATION, TAILLE_CREATION, bilanPre(add(ADAM.cree, -5)));
  const plan = await E(ipp => { const p = window.__V.pid(ipp); return { cures: p.cures.map(c => `${c.label} ${c.datePrevue} ${c.heure} f${c.fauteuil} ${c.doseTexte}`), surv: p.surveillance.filter(s => s.mode === 'echeance').map(s => `${s.id} ${s.echeance}${s.avantSeance ? ' (avant ' + s.avantSeance + ')' : ''}`) }; }, ADAM.ipp);
  log('  séances planifiées : ' + plan.cures.join(' | ')); log('  contrôles : ' + plan.surv.join(' | '));

  /* ---------- 3. jour après jour jusqu'au lundi 9/11 ---------- */
  const evts = EV.slice().sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  const lancer = async e => {
    await heure(e.date, e.heure);
    await E(([e, ipp]) => { const V = window.__V; V.connecte(e.par); const p = V.pid(ipp);
      if (e.type === 'note') V.soumettre('noteAdd', { pid: p.id, titre: e.titre || '', txt: e.txt, epingle: false });
      else if (e.type === 'posologie') V.fenetre('posologieModifier', { pid: p.id }, e.vals);
      else if (e.type === 'controle') V.fenetre('survAjouter', { pid: p.id }, e.vals);
      else throw new Error('événement inconnu ' + e.type);
      V.calme(); }, [e, ADAM.ipp]);
  };
  let nS = 0, nC = 0;
  for (let d = ADAM.cree; d < AUJ; d = add(d, 1)) {
    if (!ouvert(d)) continue;
    for (const e of evts.filter(x => x.date === d && x.heure < '12:00')) await lancer(e);
    /* contrôles échus : faits le jour même (avant la perfusion) par le médecin référent */
    const surv = await E(([ipp, d]) => window.__V.pid(ipp).surveillance.map((s, i) => ({ i, id: s.id, statut: s.statut, mode: s.mode, echeance: s.echeance })).filter(s => s.statut === 'prevue' && s.mode === 'echeance' && s.echeance && s.echeance <= d), [ADAM.ipp, d]);
    for (const s of surv) {
      await heure(d, '08:20'); nC++;
      const vals = Object.assign({ date: d }, resultatControle(s, d));
      await E(([ipp, i, vals, nom]) => { const V = window.__V; V.connecte(nom); V.fenetre('survSaisir', { pid: V.pid(ipp).id, i: String(i) }, vals); V.calme(); }, [ADAM.ipp, s.i, vals, ADAM.medecin]);
    }
    /* séance du jour : marquée réalisée par l'IDE (fenêtre « Marquer réalisée ») */
    const sc = SEANCES.find(x => x.d === d);
    if (sc) {
      await heure(d, '10:00'); nS++;
      const v = { dateReelle: d, heure: ADAM.heure, poids: sc.poids.toFixed(1), lot: sc.lot, premedication: sc.premedication || 'Aucune', duree: sc.duree || (nS <= 3 ? '2 h' : '1 h'), ta: sc.ta, fc: String(sc.fc), temp: sc.temp, spo2: String(sc.spo2), tolerance: sc.tolerance || 'Bonne', commentaire: sc.commentaire || '',
        cl_taille: sc.taille.toFixed(1), cl_puberte: 'Tanner 1', cl_digestif: sc.digestif, cl_fievre: 'non', cl_remarques: '', cl_perineal: [], cl_douleur: false };
      if (sc.premedDefaut) v.premedDefaut = true;
      const r = await E(([ipp, d, v, nom]) => { const R = window.RYZE, V = window.__V; V.connecte(nom); const p = V.pid(ipp); const c = p.cures.find(x => x.statut === 'prevue' && x.datePrevue === d); if (!c) throw new Error('séance du ' + d + ' introuvable');
        if (p.premedication && p.premedication !== 'Aucune' && v.premedication === 'Aucune') v.premedication = p.premedication;
        R.closeModal(); R.actions.cureEnregistrer(V.el({ pid: p.id, n: String(c.n) })); const f = document.querySelector('#modal-root form'); if (!f) throw new Error('fenêtre séance absente : ' + V.toasts());
        const vals = Object.assign({}, v); if (!f.querySelector('[name="cl_perineal"]')) delete vals.cl_perineal; if (!f.querySelector('[name="flaconsUtilises"]')) delete vals.flaconsUtilises;
        V.remplir(f, vals); const calc = (document.getElementById('calc-dose') || {}).innerText || ''; f.requestSubmit(); if (f.isConnected && document.querySelector('#modal-root form') === f) throw new Error(`séance ${c.label} non enregistrée : ${V.toasts()}`); V.calme();
        return `${c.label} ${d} : ${calc}`; }, [ADAM.ipp, d, v, sc.ide]);
      log('  ' + r);
    }
    for (const e of evts.filter(x => x.date === d && x.heure >= '12:00')) await lancer(e);
  }

  /* ---------- 3 bis. lundi 9/11 : la journée de la vitrine terminée (dosage de Yassine, puis les 4 séances) ---------- */
  {
    await heure(VEILLE, VEILLE_TDM.saisie);
    const r = await E(([q, d]) => { const R = window.RYZE, S = R.S, V = window.__V; V.connecte(q.par); const p = S.patients.find(x => x.nom === q.nom && x.prenom === q.prenom); if (!p) throw new Error('dossier ' + q.nom);
      const i = p.surveillance.findIndex(s => s.id === 'tdm' && s.statut === 'prevue' && s.echeance === d); if (i < 0) throw new Error('dosage du ' + d + ' introuvable : ' + q.nom);
      V.fenetre('survSaisir', { pid: p.id, i: String(i) }, Object.assign({ date: d }, q.vals)); V.calme(); const s = p.surveillance[i]; const it = R.interpTdm(R.tdmDe(s, p), R.ctxTdm(s, p));
      return `${q.prenom} ${q.nom} : dosage ${s.statut} le ${s.dateFaite} — ${s.resultat} — ${it.constat} (${it.niveau})`; }, [VEILLE_TDM, VEILLE]);
    log('  9/11 vitrine : ' + r);
    for (const q of VEILLE_SEANCES) {
      await heure(VEILLE, q.saisie);
      const v = { dateReelle: VEILLE, poids: q.poids.toFixed(1), lot: q.lot, premedication: 'Aucune', duree: q.duree, ta: q.ta, fc: String(q.fc), temp: q.temp, spo2: String(q.spo2), tolerance: 'Bonne', commentaire: '',
        cl_taille: q.taille.toFixed(1), cl_puberte: q.puberte, cl_digestif: q.digestif, cl_fievre: 'non' };
      const res = await E(([q, v, d]) => { const R = window.RYZE, S = R.S, V = window.__V; V.connecte(q.ide); const p = S.patients.find(x => x.nom === q.nom && x.prenom === q.prenom); if (!p) throw new Error('dossier ' + q.nom);
        const c = p.cures.find(x => x.statut === 'prevue' && x.datePrevue === d && x.label === q.label); if (!c) throw new Error(`séance ${q.label} du ${d} introuvable : ${q.nom}`);
        R.closeModal(); R.actions.cureEnregistrer(V.el({ pid: p.id, n: String(c.n) })); const f = document.querySelector('#modal-root form'); if (!f) throw new Error('fenêtre séance absente : ' + V.toasts());
        const vals = {}; Object.keys(v).forEach(k => { const e = f.querySelector(`[name="${k}"]`); if (!e) return; if (e.tagName === 'SELECT' && ![...e.options].some(o => o.value === String(v[k]))) return; vals[k] = v[k]; });
        V.remplir(f, vals); const calc = (document.getElementById('calc-dose') || {}).innerText || ''; f.requestSubmit(); if (f.isConnected && document.querySelector('#modal-root form') === f) throw new Error(`séance ${c.label} non enregistrée : ${V.toasts()}`); V.calme();
        return `${q.prenom} ${q.nom} ${c.label} ${c.voie} ${c.heure || ''} : ${c.statut}, ${c.poids} kg, ${c.doseTexte} (${c.dose} mg)${calc ? ' — ' + calc.replace(/\s+/g, ' ') : ''}`; }, [q, v, VEILLE]);
      log('  9/11 vitrine : ' + res);
    }
  }

  /* ---------- 4. mardi 10/11/2026, 07:45 : état du jour, export ---------- */
  await heure(AUJ, '07:45');
  const bilan = await E(([ipp, auj]) => { const R = window.RYZE, p = window.__V.pid(ipp); const c = p.cures.find(x => x.datePrevue === auj);
    const suiv = p.cures.filter(x => x.statut === 'prevue' && x.datePrevue > auj)[0];
    const autres = R.S.patients.filter(q => q !== p).flatMap(q => q.cures.filter(x => x.datePrevue === auj && x.statut === 'prevue').map(x => `${q.prenom} ${x.heure} f${x.fauteuil || '-'}`));
    const plein = R.verifierCreneau(auj, '10:00', 180);   /* une séance de plus à 10:00 : refusée (chapitre 1 du film) */
    return { jour: c && `${c.label} ${c.statut} ${c.heure} fauteuil ${c.fauteuil} ${c.doseTexte} (${c.dose} mg)`, suivante: suiv && `${suiv.label} ${suiv.datePrevue}`, premed: p.premedication, poids: p.poids, autres, uneDePlus: plein.ok ? `libre, fauteuil ${plein.fauteuil}` : plein.motif, tdm: p.surveillance.filter(s => s.id === 'tdm').map(s => `${s.echeance} ${s.statut}${s.avantSeance ? ' avant ' + s.avantSeance : ''}`) }; }, [ADAM.ipp, AUJ]);
  log('  10/11 : ' + JSON.stringify(bilan));
  const texte = await E(() => { const R = window.RYZE; R.closeModal(); R.S.route = { page: 'dashboard', params: {} }; return R.texteBase(); });
  log(`Construction terminée : ${nS} séances, ${nC} contrôles ; erreurs JS : ${erreurs.length}`); erreurs.slice(0, 10).forEach(x => log('  ! ' + x));
  await ctx.close();

  /* ---------- 5. rechargement au 10/11/2026, connexion, « Exporter la base » ---------- */
  const ctx2 = await nav.newContext({ viewport: { width: 1360, height: 900 }, locale: 'fr-FR', timezoneId: 'UTC', acceptDownloads: true });
  const pg = await ctx2.newPage(); const err2 = []; pg.on('pageerror', e => err2.push(e.message)); pg.on('console', m => { if (m.type() === 'error') err2.push(m.text()); });
  await pg.clock.install({ time: instant(AUJ, '07:50') });
  await pg.goto(APP_URL); await pg.evaluate(t => { localStorage.clear(); localStorage.setItem('ryze-hdj-v1', t); }, texte); await pg.reload(); await pg.waitForSelector('#login-code');
  await connexion(pg, 'AAA111');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => window.RYZE.actions.exporterBase())]);
  const fichier = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(fichier);
  const s = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  s.route = { page: 'dashboard', params: {} };
  fs.writeFileSync(SORTIE, JSON.stringify(s));
  log(`Écrit : ${SORTIE} (${Math.round(fs.statSync(SORTIE).size / 1024)} Ko, version ${s.version}, ${s.patients.length} dossiers) ; erreurs JS au rechargement : ${err2.length}`);
  await ctx2.close(); await nav.close();
  if (erreurs.length || err2.length) return 1;
  if (!process.argv.includes('--sans-verif')) return require('./verifier-matinee.js').verifier(SORTIE);
  return 0;
}
module.exports = { ADAM, SEANCES, AUJ };
if (require.main === module) principal().then(c => process.exit(c)).catch(e => { console.error('ÉCHEC : ' + (e && e.stack || e)); process.exit(1); });
