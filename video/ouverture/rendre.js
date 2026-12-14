/* =====================================================================
   HDJ — vidéo d'ouverture, version 2 : rendu et assemblage.

   node video/ouverture/rendre.js <video-d-origine.mp4> [--sortie dossier]
        [--images 3.5,40]     quelques images fixes de scenes.html (s de la frise)
        [--sans-controle]     ne pas fabriquer planche, comparaisons, images

   1. Dessine les deux segments de scenes.html image par image
      (Playwright → ffmpeg par un tube, 30 i/s, sans perte).
   2. Assemble : [origine 0 → 84 s] + [ajout] + [origine 84 → 93 s]
      + [liste refaite] + [origine 106 → 116 s], coupes sur les images
      noires des fondus ; un seul encodage final (CRF 16, preset slow).
   3. Musique : la nappe d'origine a une période de 16,000 s ; on insère
      deux périodes (32 s, prises de 68 à 100 s) au point de 84 s,
      fondus enchaînés de 0,3 s.
   4. Contrôles : ffprobe, planche, comparaisons côte à côte, images,
      niveaux sonores par tranches, identité des images reprises.
   La vidéo d'origine n'est jamais copiée dans le dépôt.
   ===================================================================== */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

function chargerPlaywright() {
  try { return require('playwright'); } catch (e) { /* suite */ }
  const g = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return require(path.join(g, 'playwright'));
}
const ICI = __dirname;
const PAGE = 'file://' + path.join(ICI, 'scenes.html');
const W = 1920, H = 1080, IPS = 30;
const POLICE = '/usr/share/fonts/opentype/inter/Inter-Bold.otf';

/* Coupes dans l'original (numéros d'image à 30 i/s ; chaque coupe tombe
   sur l'image entièrement noire qui sépare deux plans). */
const COUPES = { insertion: 2520, debutListe: 2790, finListe: 3180, total: 3480 };
const PERIODE = 16;            // période de la nappe musicale (s), mesurée par autocorrélation
const FONDU_AUDIO = 0.3;       // fondu enchaîné au raccord musical (s)
const SOURCE_BOUCLE = 68;      // début des deux périodes recopiées : 68 → 100 s (84 − 16 ; sans le tic-tac de 53–61 s)

function args() {
  const a = process.argv.slice(2), o = { controle: true };
  for (let i = 0; i < a.length; i++) {
    const k = a[i], v = a[i + 1];
    if (k === '--sortie') { o.sortie = path.resolve(v); i++; }
    else if (k === '--images') { o.images = String(v).split(',').map(Number); i++; }
    else if (k === '--sans-controle') o.controle = false;
    else if (k.startsWith('--')) throw new Error('Option inconnue : ' + k);
    else o.origine = path.resolve(k);
  }
  o.sortie = o.sortie || process.env.HDJ_SORTIE || path.join(os.tmpdir(), 'hdj-ouverture-v2');
  if (!o.images && (!o.origine || !fs.existsSync(o.origine))) throw new Error('Donner le chemin de la vidéo d\'origine en argument.');
  return o;
}
function ff(argv, opts = {}) { return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { maxBuffer: 1 << 30, ...opts }); }
function sonde(f) {
  return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,nb_frames,duration,sample_rate,channels,bit_rate:format=duration,size', '-of', 'json', f], { encoding: 'utf8' }));
}

async function ouvrir() {
  const { chromium } = chargerPlaywright();
  const nav = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined,
    args: ['--hide-scrollbars', '--no-first-run', '--font-render-hinting=none'] });
  const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.goto(PAGE);
  await page.evaluate(() => window.pret);
  const cdp = await ctx.newCDPSession(page);
  const info = await page.evaluate(() => ({ seg: window.SEGMENTS, minutage: window.minutage() }));
  return { nav, page, cdp, erreurs, info };
}
async function capture(B, f, format = 'png') {
  await B.page.evaluate(x => window.allerA(x), f / IPS);
  const { data } = await B.cdp.send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? 95 : undefined });
  return Buffer.from(data, 'base64');
}

/* rend les images [i0, i1) de la frise dans un fichier sans perte */
async function rendreSegment(B, i0, i1, fichier) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(IPS), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'yuv420p', '-r', String(IPS), '-an', fichier], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; p.stderr.on('data', d => { err += d; });
  const fin = new Promise(r => p.on('close', r));
  const ecrire = buf => new Promise(res => { if (p.stdin.write(buf)) res(); else p.stdin.once('drain', res); });
  const t0 = Date.now();
  for (let i = i0; i < i1; i++) {
    await ecrire(await capture(B, i));
    if ((i - i0) % 60 === 0) process.stdout.write(`  ${path.basename(fichier)} : ${i - i0}/${i1 - i0} images (${((Date.now() - t0) / 1000).toFixed(0)} s)\r`);
  }
  p.stdin.end();
  const code = await fin;
  process.stdout.write('\n');
  if (code !== 0) throw new Error('ffmpeg : ' + err);
}

function assembler(o, ajout, liste, sortie) {
  const C = COUPES, d = PERIODE * 2, x = FONDU_AUDIO;
  const tIns = C.insertion / IPS;
  const filtre = [
    `[0:v]trim=start_frame=0:end_frame=${C.insertion},setpts=PTS-STARTPTS[v0]`,
    `[1:v]setpts=PTS-STARTPTS[v1]`,
    `[0:v]trim=start_frame=${C.insertion}:end_frame=${C.debutListe},setpts=PTS-STARTPTS[v2]`,
    `[2:v]setpts=PTS-STARTPTS[v3]`,
    `[0:v]trim=start_frame=${C.finListe}:end_frame=${C.total},setpts=PTS-STARTPTS[v4]`,
    `[v0][v1][v2][v3][v4]concat=n=5:v=1:a=0,fps=${IPS},format=yuv420p[v]`,
    // musique : origine jusqu'à 84 s, puis deux périodes prises de 68 à 100 s (passage sans
    // bruitage ; 68 = 84 − 16, donc même point du cycle), puis origine de 84 s à la fin ;
    // fondus enchaînés de x s centrés sur chaque raccord.
    `[0:a]atrim=0:${(tIns + x / 2).toFixed(3)},asetpts=PTS-STARTPTS[a0]`,
    `[0:a]atrim=start=${(SOURCE_BOUCLE - x / 2).toFixed(3)}:end=${(SOURCE_BOUCLE + d + x / 2).toFixed(3)},asetpts=PTS-STARTPTS[a1]`,
    `[0:a]atrim=start=${(tIns - x / 2).toFixed(3)},asetpts=PTS-STARTPTS[a2]`,
    `[a0][a1]acrossfade=d=${x}:c1=tri:c2=tri[a01]`,
    `[a01][a2]acrossfade=d=${x}:c1=tri:c2=tri[a]`,
  ].join(';');
  ff(['-i', o.origine, '-i', ajout, '-i', liste, '-filter_complex', filtre, '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(IPS),
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '1', '-movflags', '+faststart', sortie]);
}

/* ---------------------------------------------------------------- contrôles */
function image(fichier, t, sortie, filtre) {
  ff(['-ss', t.toFixed(3), '-i', fichier, '-frames:v', '1', ...(filtre ? ['-vf', filtre] : []), '-q:v', '2', sortie]);
}
function planche(fichier, sortie, duree) {
  const n = Math.floor(duree / 4) + 1, col = 6, lig = Math.ceil(n / col);
  ff(['-i', fichier, '-vf', `fps=1/4,scale=480:270,drawtext=fontfile=${POLICE}:text='%{pts\\:hms}':x=8:y=8:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6,tile=${col}x${lig}`,
    '-frames:v', '1', '-q:v', '3', sortie]);
}
function cote(origine, tO, nouveau, tN, sortie, titre) {
  ff(['-ss', tO.toFixed(3), '-i', origine, '-ss', tN.toFixed(3), '-i', nouveau, '-filter_complex',
    `[0:v]scale=960:540,drawtext=fontfile=${POLICE}:text='original ${tO.toFixed(1)} s':x=10:y=10:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[a];` +
    `[1:v]scale=960:540,drawtext=fontfile=${POLICE}:text='${titre}':x=10:y=10:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[b];[a][b]hstack=2`,
    '-frames:v', '1', '-q:v', '2', sortie]);
}
function rmsTranches(fichier, pas) { // via volumedetect, tranche par tranche
  const pcm = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', fichier, '-vn', '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  const x = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4), n = Math.round(44100 * pas), out = [];
  for (let i = 0; i + n <= x.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += x[j] * x[j]; out.push(+(10 * Math.log10(s / n + 1e-12)).toFixed(2)); }
  return out;
}
function ecartImages(a, ta, b, tb) { // écart moyen absolu (0–255) entre deux images, en gris réduit
  const g = (f, t) => ff(['-ss', t.toFixed(3), '-i', f, '-frames:v', '1', '-vf', 'scale=480:270,format=gray', '-f', 'rawvideo', '-']);
  const A = g(a, ta), B = g(b, tb); let s = 0;
  for (let i = 0; i < A.length; i++) s += Math.abs(A[i] - B[i]);
  return +(s / A.length).toFixed(3);
}

async function main() {
  const o = args();
  fs.mkdirSync(o.sortie, { recursive: true });
  const B = await ouvrir();
  const seg = B.info.seg;
  if (o.images) {
    const dos = path.join(o.sortie, 'essais'); fs.mkdirSync(dos, { recursive: true });
    for (const t of o.images) {
      const f = Math.round(t * IPS);
      fs.writeFileSync(path.join(dos, `essai-${t}.jpg`), await capture(B, f, 'jpeg'));
    }
    await B.nav.close();
    if (B.erreurs.length) console.log('Erreurs de la page :', B.erreurs);
    console.log('Images d\'essai dans', dos);
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-ouv-'));
  const fAjout = path.join(tmp, 'ajout.mp4'), fListe = path.join(tmp, 'liste.mp4');
  const t0 = Date.now();
  console.log('Rendu de la séquence ajoutée…');
  await rendreSegment(B, seg.ajout.debut, seg.ajout.debut + seg.ajout.images, fAjout);
  console.log('Rendu de la liste refaite…');
  await rendreSegment(B, seg.liste.debut, seg.liste.debut + seg.liste.images, fListe);
  await B.nav.close();
  if (B.erreurs.length) throw new Error('Erreurs de la page : ' + B.erreurs.join(' | '));
  console.log('Assemblage et encodage final…');
  const sortie = path.join(o.sortie, 'HDJ-systeme-actuel-v2.mp4');
  assembler(o, fAjout, fListe, sortie);

  const C = COUPES, nA = seg.ajout.images, nL = seg.liste.images;
  const deb = { ajout: C.insertion, b: C.insertion + nA, liste: C.insertion + nA + (C.debutListe - C.insertion) };
  deb.c = deb.liste + nL; const nTot = deb.c + (C.total - C.finListe);
  const decalage = (nTot - C.total) / IPS;
  const mn = {
    film: { images: nTot, duree_s: nTot / IPS, ips: IPS },
    raccords: [
      { a_s: deb.ajout / IPS, quoi: 'origine (0 → 84,000 s) → séquence ajoutée, sur l\'image noire de 84,000 s' },
      { a_s: deb.b / IPS, quoi: 'séquence ajoutée → origine (84,000 → 93,000 s), sur l\'image noire de 84,000 s' },
      { a_s: deb.liste / IPS, quoi: 'origine → liste refaite, sur l\'image noire de 93,000 s' },
      { a_s: deb.c / IPS, quoi: 'liste refaite → origine (106,000 → 116 s), sur l\'image noire de 106,000 s' },
    ],
    plans: [{ nom: 'origine 0 → 84 s', debut_s: 0, fin_s: C.insertion / IPS }]
      .concat(B.info.minutage.filter(x => x.nom !== 'liste').map(x => ({ nom: x.nom, debut_s: +((deb.ajout + x.debut) / IPS).toFixed(3), fin_s: +((deb.ajout + x.debut + x.images) / IPS).toFixed(3) })))
      .concat([{ nom: 'origine 84 → 93 s (« Huit semaines plus tard… », cycle)', debut_s: deb.b / IPS, fin_s: deb.liste / IPS },
        { nom: 'liste refaite (10 lignes)', debut_s: deb.liste / IPS, fin_s: deb.c / IPS },
        { nom: 'origine 106 → 116 s (question finale)', debut_s: deb.c / IPS, fin_s: nTot / IPS }]),
    musique: { periode_s: PERIODE, periodes_inserees: 2, insere_s: 2 * PERIODE, au_s: C.insertion / IPS, source_s: [SOURCE_BOUCLE, SOURCE_BOUCLE + 2 * PERIODE], fondu_s: FONDU_AUDIO,
      montee_finale_origine_s: 106, montee_finale_v2_s: 106 + 2 * PERIODE, question_finale_v2_s: deb.c / IPS },
    rendu_s: Math.round((Date.now() - t0) / 1000),
  };
  if (Math.abs(decalage - 2 * PERIODE) > 1e-6) throw new Error(`Durée ajoutée ${decalage} s ≠ deux périodes musicales`);
  const p = sonde(sortie);
  mn.ffprobe = p;
  if (o.controle) {
    const dImg = path.join(o.sortie, 'images'), dCmp = path.join(o.sortie, 'comparaisons');
    fs.mkdirSync(dImg, { recursive: true }); fs.mkdirSync(dCmp, { recursive: true });
    planche(sortie, path.join(o.sortie, 'planche.jpg'), nTot / IPS);
    const mil = B.info.minutage.filter(x => x.nom.startsWith('vignette'));
    const refs = [81.5, 72.0, 81.5, 10.0];       // image de l'original mise en regard de chaque vignette
    mil.forEach((x, i) => {
      const t = (deb.ajout + x.debut + x.images - 25) / IPS;
      image(sortie, t, path.join(dImg, `vignette-${7 + i}.jpg`));
      cote(o.origine, refs[i], sortie, t, path.join(dCmp, `vignette-${7 + i}.jpg`), `v2 ${t.toFixed(1)} s`);
    });
    const ti = (deb.ajout + 45) / IPS;
    image(sortie, ti, path.join(dImg, 'intertitre.jpg'));
    cote(o.origine, 85.5, sortie, ti, path.join(dCmp, 'intertitre.jpg'), `v2 ${ti.toFixed(1)} s`);
    const tl1 = (deb.liste + 200) / IPS, tl2 = (deb.c - 40) / IPS;
    image(sortie, tl1, path.join(dImg, 'liste-1.jpg'));
    image(sortie, tl2, path.join(dImg, 'liste-2.jpg'));
    cote(o.origine, 100.0, sortie, tl2, path.join(dCmp, 'liste.jpg'), `v2 ${tl2.toFixed(1)} s`);
    // les images reprises n'ont pas changé (écart dû au seul ré-encodage)
    mn.identite = [[20, 20], [60, 60], [83.5, 83.5], [88, 88 + nA / IPS], [92.5, 92.5 + nA / IPS], [110, 110 + decalage], [114, 114 + decalage]]
      .map(([a, b]) => ({ origine_s: a, v2_s: +b.toFixed(3), ecart_moyen: ecartImages(o.origine, a, sortie, b) }));
    // niveau sonore par tranches de 1 s autour des raccords
    const rv = rmsTranches(sortie, 1), ro = rmsTranches(o.origine, 1);
    // attendu : v2[t] = origine[t] avant 84 s, origine[t − 16] ensuite (musique périodique)
    const ecarts = rv.map((v, t) => +(v - ro[t < 84 ? t : (t < 116 ? t - 16 : t - 32)]).toFixed(2));
    mn.son = { ecart_max_db_par_seconde: Math.max(...ecarts.slice(0, -1).map(Math.abs)), rms_v2_db_par_seconde: rv, rms_origine_db_par_seconde: ro };
  }
  fs.writeFileSync(path.join(o.sortie, 'minutage.json'), JSON.stringify(mn, null, 2));
  console.log(`Fini : ${sortie} (${(fs.statSync(sortie).size / 1e6).toFixed(1)} Mo, ${(nTot / IPS).toFixed(2)} s)`);
  fs.rmSync(tmp, { recursive: true, force: true });
}
main().catch(e => { console.error(e); process.exit(1); });
