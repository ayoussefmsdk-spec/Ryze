/* =====================================================================
   Son du film entier (Node) :
   - la nappe de la vidéo d'origine, en boucle (strictement périodique, 16 s) ;
   - à chaque arrêt, ce que demande le traitement : bruits (coup grave,
     déclic) et nappe étouffée pendant la tenue ; rien pour un arrêt silencieux ;
   - l'adoucissement de la scène 8 bis : la nappe ne s'arrête jamais, elle baisse
     lentement de quelques décibels pendant les points rouges, puis remonte ;
   - la montée finale d'origine, calée sur la question de la scène 12
     (la boucle est déphasée pour s'y raccorder sans couture).

     require('./son.js')({ origine, duree, infos, sortie })   infos = window.INFOS de la page

   Le traitement décrit le son (arrets/<nom>.js → son()) ; ce fichier le
   fabrique. Ajouter un bruit = une fonction dans BRUITS.
   ===================================================================== */
'use strict';
const fs = require('fs');
const { execFileSync } = require('child_process');
const CONFIG = require('./config.js');
const M = require('./moteur/courbes.js');
const A = require('./arrets/interface.js');
require('./arrets/' + CONFIG.traitement + '.js');

const FE = 48000;

const BRUITS = {
  /* Déclic d'appareil photo : deux petits chocs mats à 60 ms d'écart (bruit filtré, sans sifflante). */
  declic(niveau) {
    const n = Math.round(0.3 * FE), b = new Float32Array(n); let g = 20261, y = 0, y2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / FE; g = (g * 1103515245 + 12345) & 0x7fffffff;
      const e = Math.exp(-t / 0.005) + 0.75 * (t > 0.06 ? Math.exp(-(t - 0.06) / 0.008) : 0);
      y += 0.3 * ((g / 0x3fffffff - 1) * e - y); y2 += 0.04 * (y - y2);
      b[i] = niveau * (1.1 * (y - y2) + 0.22 * e * Math.sin(2 * Math.PI * 210 * t));
    }
    return b;
  },
  /* Coup grave, bref, discret : une sinusoïde qui descend de 82 à 44 Hz, deux harmoniques courts
     pour rester audible sur de petits haut-parleurs, extinction en un tiers de seconde. */
  grave(niveau) {
    const n = Math.round(0.9 * FE), b = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / FE, f = 44 + 38 * Math.exp(-t / 0.045); ph += 2 * Math.PI * f / FE;
      const env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.17);
      b[i] = niveau * 0.5 * env * (Math.sin(ph) + 0.3 * Math.sin(2 * ph) * Math.exp(-t / 0.09) + 0.12 * Math.sin(3 * ph) * Math.exp(-t / 0.05));
    }
    return b;
  },
};

module.exports = function fabriquer({ origine, duree, infos, sortie }) {
  const S = A.traitements[CONFIG.traitement].son(CONFIG.arret), c = CONFIG.son;
  const lire = (debut, d) => {
    const brut = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(debut), '-t', String(d), '-i', origine, '-vn', '-ac', '1', '-ar', String(FE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    const x = new Float32Array(Math.round(d * FE)); x.set(new Float32Array(brut.buffer, brut.byteOffset, Math.min(x.length, brut.length >> 2))); return x;
  };
  const periode = Math.round(c.periode * FE), nappe = lire(c.debutNappe, c.periode);
  const montee = infos.montee === null || infos.montee === undefined ? null : infos.montee, finale = montee === null ? null : lire(c.debutMontee, c.dureeMontee);
  // la montée d'origine commence à tel point de la période : la boucle est déphasée pour y arriver juste à l'instant voulu
  const phase = montee === null ? 0 : ((((c.debutMontee - c.debutNappe) % c.periode) - montee) % c.periode + c.periode) % c.periode;
  const gels = infos.plans.filter(p => p.gel !== null), adoucis = infos.plans.filter(p => p.silence).map(p => p.silence);
  const ad = c.adoucissement;
  // raccord de la boucle : un fondu enchaîné très court sur la couture de la période (évite tout clic)
  // (la fin de la période glisse vers les 30 ms qui précèdent son début dans la vidéo d'origine)
  const couture = Math.round(0.03 * FE), avant = lire(c.debutNappe - couture / FE, couture / FE);
  for (let i = 0; i < couture; i++) { const k = M.C.doux(i / couture), j = periode - couture + i; nappe[j] = nappe[j] * (1 - k) + avant[i] * k; }
  const n = Math.round(duree * FE), out = new Float32Array(n), dec = Math.round(phase * FE);

  /* nappe en boucle ; passe-bas à 12 dB par octave dont la coupure suit le traitement */
  let y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / FE; let x = nappe[(i + dec) % periode];
    if (montee !== null && t >= montee) {                 // raccord sur la montée finale d'origine
      const j = i - Math.round(montee * FE), k = M.borne((t - montee) / 0.3), f = j < finale.length ? finale[j] : 0;
      x = x * (1 - k) + f * k;
    }
    let gain = 1, fc = 18000;
    for (const p of gels) {
      if (p.sansBruit) continue;                          // arrêt silencieux : ni bruit ni étouffement brusque (l'adoucissement suffit)
      const m = S.musique(t - p.gel); if (m.coupure < fc) { fc = m.coupure; gain = m.gain; }
    }
    for (const z of adoucis) {                            // baisse en décibels, entrée et sortie lentes ; jamais de silence
      const k = M.C.doux(M.avance(t, z[0], ad.entree)) * (1 - M.C.doux(M.avance(t, z[1] - ad.sortie, ad.sortie)));
      gain *= Math.pow(10, -ad.baisse * k / 20);
    }
    const a = 1 - Math.exp(-2 * Math.PI * fc / FE);
    y1 += a * (x - y1); y2 += a * (y1 - y2);
    const k = M.borne((17000 - fc) / 5000);             // nappe intacte tant que le filtre est ouvert
    out[i] = (x * (1 - k) + y2 * k) * gain;
  }
  for (const p of gels) {
    if (p.sansBruit) continue;                            // arrêt silencieux : aucun bruit
    for (const b of S.bruits) {
      const son = BRUITS[b.type]; if (!son) throw new Error('Bruit inconnu : ' + b.type);
      const d = son(b.niveau), i0 = Math.round((p.gel + b.t) * FE);
      for (let i = 0; i < d.length && i0 + i < n; i++) out[i0 + i] += d[i];
    }
  }
  /* fondus d'entrée et de sortie, garde-fou contre la saturation */
  let crete = 0;
  for (let i = 0; i < n; i++) {
    const t = i / FE;
    out[i] *= M.C.doux(M.avance(t, 0, c.fondu)) * (1 - M.C.doux(M.avance(t, duree - 2 * c.fondu, 2 * c.fondu)));
    if (Math.abs(out[i]) > 0.95) out[i] = Math.sign(out[i]) * (0.95 + 0.05 * Math.tanh((Math.abs(out[i]) - 0.95) / 0.05));
    crete = Math.max(crete, Math.abs(out[i]));
  }
  /* fichier WAV, 16 bits mono */
  const pcm = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i])) * 32767), i * 2);
  const e = Buffer.alloc(44);
  e.write('RIFF', 0); e.writeUInt32LE(36 + pcm.length, 4); e.write('WAVEfmt ', 8); e.writeUInt32LE(16, 16); e.writeUInt16LE(1, 20); e.writeUInt16LE(1, 22);
  e.writeUInt32LE(FE, 24); e.writeUInt32LE(FE * 2, 28); e.writeUInt16LE(2, 32); e.writeUInt16LE(16, 34); e.write('data', 36); e.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(sortie, Buffer.concat([e, pcm]));
  return { crete, echantillons: n };
};
