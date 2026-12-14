/* =====================================================================
   HDJ — rendu de la vidéo d’ouverture (video/situation/film.html).

   node video/situation/rendre.js [--ips 12|24|60] [--de 37 --a 52]
        [--sortie dossier] [--parallele 3] [--images 4.5,20,31]
        [--sans-controle]

   Chaque image : allerA(i / ips) dans la page, capture JPEG (qualité 92),
   envoi direct à ffmpeg par un tube (image2pipe) — aucune image du film
   n’est écrite sur le disque. --parallele N découpe le film en N morceaux
   rendus en même temps puis assemblés sans ré-encodage.
   Après un rendu complet : planche.jpg, images/ (une par scène),
   pastilles/ (PNG transparents 256 × 256), minutage.json et contrôles.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

function chargerPlaywright() {
  try { return require('playwright'); } catch (e) { /* suite */ }
  const g = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return require(path.join(g, 'playwright'));
}
const ICI = __dirname, RACINE = path.resolve(ICI, '..', '..');
const PAGE = 'file://' + path.join(ICI, 'film.html');
const SORTIE_DEFAUT = '/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad/situation';
const W = 1920, H = 1080;

function args() {
  const a = process.argv.slice(2), o = { ips: 60, sortie: SORTIE_DEFAUT, parallele: 1, controle: true };
  for (let i = 0; i < a.length; i++) {
    const k = a[i], v = a[i + 1];
    if (k === '--ips') { o.ips = +v; i++; }
    else if (k === '--de') { o.de = +v; i++; }
    else if (k === '--a') { o.a = +v; i++; }
    else if (k === '--sortie') { o.sortie = path.resolve(v); i++; }
    else if (k === '--parallele') { o.parallele = Math.max(1, +v); i++; }
    else if (k === '--images') { o.images = String(v).split(',').map(Number); i++; }
    else if (k === '--morceau') { o.morceau = v; i++; }
    else if (k === '--sans-controle') o.controle = false;
    else if (k === '--nom') { o.nom = v; i++; }
    else throw new Error('Option inconnue : ' + k);
  }
  if (![12, 24, 30, 60].includes(o.ips)) throw new Error('--ips : 12, 24, 30 ou 60');
  return o;
}

async function ouvrir() {
  const { chromium } = chargerPlaywright();
  const nav = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined, args: ['--hide-scrollbars', '--disable-background-networking', '--no-first-run', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--font-render-hinting=none'] });
  const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'fr-FR' });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.goto(PAGE);
  await page.evaluate(() => window.pret);
  const cdp = await ctx.newCDPSession(page);
  const info = await page.evaluate(() => ({ duree: window.DUREE, minutage: window.minutage(), instants: window.instantsImages() }));
  return { nav, page, cdp, erreurs, info };
}
async function capture(B, t, qualite) {
  await B.page.evaluate(x => window.allerA(x), t);
  const { data } = await B.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: qualite || 92, captureBeyondViewport: false });
  return Buffer.from(data, 'base64');
}

/* rend les images [i0, i1) dans un fichier mp4 */
async function rendreMorceau(o, i0, i1, fichier) {
  const B = await ouvrir();
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(o.ips), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', o.ips >= 60 ? 'medium' : 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(o.ips), '-g', String(o.ips * 2), '-an', '-movflags', '+faststart', fichier], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', d => { err += d; });
  const fin = new Promise(r => ff.on('close', r));
  let casse = null; ff.stdin.on('error', e => { casse = e; });
  const ecrire = buf => new Promise((res, rej) => { if (casse) return rej(casse); if (ff.stdin.write(buf)) res(); else ff.stdin.once('drain', res); });
  const t0 = Date.now();
  for (let i = i0; i < i1; i++) {
    await ecrire(await capture(B, i / o.ips));
    if (!o.morceau && (i - i0) % (o.ips * 5) === 0) process.stdout.write(`\r  ${((i) / o.ips).toFixed(1)} s / ${(i1 / o.ips).toFixed(1)} s`);
  }
  ff.stdin.end();
  const code = await fin;
  if (code !== 0) throw new Error('ffmpeg : ' + err);
  await B.nav.close();
  if (B.erreurs.length) console.log('\n  erreurs dans la page :', B.erreurs.slice(0, 5));
  return { images: i1 - i0, secondes: (Date.now() - t0) / 1000 };
}

function ffprobe(f) {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f], { encoding: 'utf8' }));
  const v = j.streams.find(s => s.codec_type === 'video');
  return { largeur: v.width, hauteur: v.height, ips: v.r_frame_rate, codec: v.codec_name, pix_fmt: v.pix_fmt, images: +v.nb_frames, duree: +(+j.format.duration).toFixed(3), octets: +j.format.size, pistesAudio: j.streams.filter(s => s.codec_type === 'audio').length };
}

/* comparaison des textes de CONFIG avec docs/VIDEO-SITUATION.md */
function verifierTextes(info) {
  const md = fs.readFileSync(path.join(RACINE, 'docs', 'VIDEO-SITUATION.md'), 'utf8');
  const norm = s => s.replace(/\*\*/g, '').replace(/[’‘]/g, "'").replace(/[\u00A0\u202F\n]/g, ' ').replace(/ +/g, ' ').trim();
  const doc = norm(md);
  const m = info.minutage, liste = [];
  m.textes.forEach(x => { liste.push(x.ligne1); if (x.ligne2) liste.push(x.ligne2); });
  m.constat.mots.forEach(x => liste.push(x.texte)); liste.push(m.constat.phrase.texte); liste.push(m.question.texte); liste.push(m.mention.texte);
  const absents = liste.filter(s => !doc.includes(norm(s)));
  /* typographie : pas d’apostrophe droite, espace insécable avant : ; ? ! */
  const typo = liste.filter(s => /'/.test(s) || /[^\u00A0\u202F][:;?!](\s|$)/.test(s.replace(/\d:\d/g, '')));
  return { verifies: liste.length, absents, typo };
}

async function controles(o, fichierFilm, B0) {
  const B = B0 || await ouvrir();
  const info = B.info;
  /* images par scène */
  const dImg = path.join(o.sortie, 'images'); fs.mkdirSync(dImg, { recursive: true });
  for (const x of info.instants) {
    fs.writeFileSync(path.join(dImg, `scene-${x.scene}-${x.id}.jpg`), await capture(B, x.t, 95));
  }
  /* pastilles 256 × 256 transparentes */
  const dP = path.join(o.sortie, 'pastilles'); fs.mkdirSync(dP, { recursive: true });
  const p = await B.nav.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
  await p.goto(PAGE); /* même origine file:// que les polices */
  const css = 'file://' + path.join(RACINE, 'app', 'fonts', 'fonts.css');
  const modele = (contenu, fond) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${css}"><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body><svg width="256" height="256" viewBox="0 0 256 256"><defs><filter id="o" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#0B1F1B" flood-opacity=".28"/></filter></defs><circle cx="128" cy="124" r="104" fill="${fond}" stroke="#FFFFFF" stroke-width="11" filter="url(#o)"/>${contenu}</svg></body></html>`;
  const chiffre = n => `<text x="128" y="124" dy="0.355em" text-anchor="middle" font-family="IBM Plex Sans" font-weight="600" font-size="124" fill="#FFFFFF">${n}</text>`;
  const coche = '<path d="M 78 128 L 113 162 L 180 92" fill="none" stroke="#FFFFFF" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>';
  const faire = async (nom, html) => { await p.setContent(html); await p.evaluate(async () => { await document.fonts.load('600 124px "IBM Plex Sans"', '123456'); await document.fonts.ready; }); await p.screenshot({ path: path.join(dP, nom), omitBackground: true }); };
  for (let n = 1; n <= 6; n++) await faire(`pastille-${n}.png`, modele(chiffre(n), '#1C9C8A'));
  await faire('pastille-cochee.png', modele(coche, '#1C9C8A'));
  for (let n = 1; n <= 6; n++) await faire(`pastille-${n}-grise.png`, modele(chiffre(n), '#A8A196'));
  await p.close();
  const res = { textes: verifierTextes(info) };
  if (fichierFilm) {
    res.film = ffprobe(fichierFilm);
    /* planche : une image toutes les 5 s, horodatée */
    const police = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'].find(f => fs.existsSync(f));
    const n = Math.ceil(res.film.duree / 5), col = 6, lig = Math.ceil(n / col);
    const dt = police ? `,drawtext=fontfile=${police}:text='%{pts\\:hms}':x=10:y=10:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6` : '';
    const [ipsN, ipsD] = res.film.ips.split('/').map(Number), pas = Math.round(ipsN / (ipsD || 1) * 5);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', fichierFilm, '-vf', `select='not(mod(n\\,${pas}))',scale=480:-1${dt},tile=${col}x${lig}:padding=6:margin=6:color=white`, '-fps_mode', 'vfr', '-frames:v', '1', '-q:v', '3', path.join(o.sortie, 'planche.jpg')]);
  }
  return res;
}
function imagesVides(fichierFilm) {
  const { spawnSync } = require('child_process');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', fichierFilm, '-vf', 'fps=4,signalstats,metadata=print:key=lavfi.signalstats.YMIN:key=lavfi.signalstats.YMAX', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const txt = r.stderr || '';
  const vides = []; let t = null, ymin = null;
  txt.split('\n').forEach(l => {
    let m = l.match(/pts_time:([\d.]+)/); if (m) t = +m[1];
    m = l.match(/YMIN=(\d+)/); if (m) ymin = +m[1];
    m = l.match(/YMAX=(\d+)/); if (m && ymin != null) { if (+m[1] - ymin < 6) vides.push(t); ymin = null; }
  });
  return vides;
}

async function principal() {
  const o = args();
  fs.mkdirSync(o.sortie, { recursive: true });
  /* images fixes seulement */
  if (o.images) {
    const B = await ouvrir();
    for (const t of o.images) { const f = path.join(o.sortie, `t${t.toFixed(2).padStart(6, '0')}.jpg`); fs.writeFileSync(f, await capture(B, t, 90)); console.log(f); }
    if (B.erreurs.length) console.log('erreurs :', B.erreurs);
    await B.nav.close(); return;
  }
  /* processus enfant d’un rendu parallèle */
  if (o.morceau) { const [i0, i1] = [Math.round(o.de * o.ips), Math.round(o.a * o.ips)]; await rendreMorceau(o, i0, i1, o.morceau); return; }

  const B = await ouvrir(); const info = B.info; await B.nav.close();
  const N = Math.round(info.duree * o.ips);
  const i0 = o.de != null ? Math.max(0, Math.round(o.de * o.ips)) : 0, i1 = o.a != null ? Math.min(N, Math.round(o.a * o.ips)) : N;
  const complet = i0 === 0 && i1 === N;
  const nom = o.nom || (complet ? (o.ips === 60 ? 'HDJ-ouverture.mp4' : `HDJ-ouverture-${o.ips}ips.mp4`) : `extrait-${(i0 / o.ips).toFixed(1)}-${(i1 / o.ips).toFixed(1)}-${o.ips}ips.mp4`);
  const film = path.join(o.sortie, nom);
  console.log(`Rendu ${nom} : ${i1 - i0} images à ${o.ips} i/s (${((i1 - i0) / o.ips).toFixed(2)} s), ${o.parallele} processus`);
  const t0 = Date.now();
  if (o.parallele <= 1) await rendreMorceau(o, i0, i1, film);
  else {
    const n = o.parallele, bornes = [];
    for (let k = 0; k <= n; k++) bornes.push(i0 + Math.round((i1 - i0) * k / n));
    const morceaux = [];
    await Promise.all(bornes.slice(0, -1).map((b, k) => {
      const f = path.join(o.sortie, `morceau-${k}.mp4`); morceaux.push(f);
      return new Promise((res, rej) => {
        const p = spawn(process.execPath, [__filename, '--ips', String(o.ips), '--de', String(b / o.ips), '--a', String(bornes[k + 1] / o.ips), '--morceau', f, '--sortie', o.sortie], { stdio: ['ignore', 'inherit', 'inherit'], env: process.env });
        p.on('close', c => c === 0 ? res() : rej(new Error('morceau ' + k + ' : code ' + c)));
      });
    }));
    const liste = path.join(o.sortie, 'concat.txt');
    fs.writeFileSync(liste, morceaux.map(f => `file '${f}'`).join('\n') + '\n');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy', '-an', '-movflags', '+faststart', film]);
    morceaux.forEach(f => fs.rmSync(f, { force: true })); fs.rmSync(liste, { force: true });
  }
  const sec = (Date.now() - t0) / 1000;
  const vitesse = { images: i1 - i0, secondes: +sec.toFixed(1), imagesParSeconde: +((i1 - i0) / sec).toFixed(2), processus: o.parallele };
  console.log(`\n  rendu en ${sec.toFixed(1)} s (${vitesse.imagesParSeconde} images/s)`);
  if (!complet || !o.controle) { console.log(film); return; }

  const B2 = await ouvrir();
  const res = await controles(o, film, B2);
  await B2.nav.close();
  const vides = imagesVides(film);
  const minutage = Object.assign({ film: nom, ips: o.ips, largeur: W, hauteur: H }, info.minutage, { verification: { ffprobe: res.film, textesVerifies: res.textes.verifies, textesAbsentsDuScript: res.textes.absents, typographieDouteuse: res.textes.typo, imagesUniformes: vides }, rendu: vitesse });
  fs.writeFileSync(path.join(o.sortie, 'minutage.json'), JSON.stringify(minutage, null, 2));
  console.log(JSON.stringify(minutage.verification, null, 1));
  console.log(film);
}
principal().catch(e => { console.error(e); process.exit(1); });
