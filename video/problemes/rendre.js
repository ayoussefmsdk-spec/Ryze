/* =====================================================================
   Rendu du film : index.html est photographiée image par image
   (Playwright, allerA(t) déterministe) et envoyée à ffmpeg.

     node rendre.js --origine <vidéo du médecin.mp4> --sortie <dossier>/film.mp4
     node rendre.js --images 3.7,9.8 --dossier <dossier>      images fixes (essais)
     node rendre.js --arrets <dossier>                        arret-01.png … arret-10.png (scène seule, grise, rapprochée)
     options : --traitement sobre|cliche|gros-plans   (défaut : CONFIG.traitement)
               --scenes s03,s04   (quelques scènes seulement ; défaut : CONFIG.film)
               --ips 60 | --equipes 4 | --sans-son

   Rien n'est écrit dans le dépôt : sans --sortie ni --dossier, les fichiers
   vont dans le dossier temporaire du système (hdj-problemes).
   --origine : la vidéo du médecin, dont on reprend la nappe musicale.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ICI = __dirname;
const PAGE = 'file://' + path.join(ICI, 'index.html');
const CONFIG = require('./config.js');
const W = CONFIG.image.l, H = CONFIG.image.h;

function playwright() {
  try { return require('playwright'); } catch (e) { /* suite */ }
  return require(path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright'));
}
function options() {
  const a = process.argv.slice(2), o = { ips: CONFIG.image.ips, dossier: path.join(require('os').tmpdir(), 'hdj-problemes'), equipes: 4, son: true };
  for (let i = 0; i < a.length; i++) {
    const k = a[i], v = a[i + 1];
    if (k === '--images') { o.images = v.split(',').map(Number); i++; }
    else if (k === '--ips') { o.ips = Number(v); i++; }
    else if (k === '--sortie') { o.sortie = path.resolve(v); i++; }
    else if (k === '--dossier') { o.dossier = path.resolve(v); i++; }
    else if (k === '--origine') { o.origine = path.resolve(v); i++; }
    else if (k === '--equipes') { o.equipes = Number(v); i++; }
    else if (k === '--sans-son') o.son = false;
    else if (k === '--traitement') { o.traitement = v; i++; }
    else if (k === '--scenes') { o.scenes = v; i++; }
    else if (k === '--arrets') { o.arrets = path.resolve(v); i++; }
    else throw new Error('Option inconnue : ' + k);
  }
  o.sortie = o.sortie || path.join(o.dossier, 'film.mp4');
  return o;
}
const ff = argv => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { maxBuffer: 1 << 30 });

let ADRESSE = PAGE;
async function ouvrir() {
  const { chromium } = playwright();
  const nav = await chromium.launch({ args: ['--hide-scrollbars', '--no-first-run', '--font-render-hinting=none'] });
  const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.goto(ADRESSE);
  const infos = await page.evaluate(() => window.pret);
  const cdp = await ctx.newCDPSession(page);
  return { nav, page, cdp, erreurs, infos };
}
async function photo(B, t) {
  await B.page.evaluate(x => window.allerA(x), t);
  const { data } = await B.cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
  return Buffer.from(data, 'base64');
}

/* Rend les images [i0, i1) dans un fichier sans perte. */
async function tranche(i0, i1, ips, fichier, suivi) {
  const B = await ouvrir();
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(ips), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'yuv444p', '-r', String(ips), '-an', fichier], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; p.stderr.on('data', d => { err += d; });
  const fin = new Promise(r => p.on('close', r));
  const ecrire = buf => new Promise(res => { if (p.stdin.write(buf)) res(); else p.stdin.once('drain', res); });
  for (let i = i0; i < i1; i++) { await ecrire(await photo(B, i / ips)); suivi(); }
  p.stdin.end();
  const code = await fin;
  await B.nav.close();
  if (B.erreurs.length) throw new Error('Erreurs de la page : ' + B.erreurs.join(' | '));
  if (code !== 0) throw new Error('ffmpeg : ' + err);
}

async function main() {
  const o = options();
  const q = [];
  if (o.traitement) { CONFIG.traitement = o.traitement; q.push('traitement=' + encodeURIComponent(o.traitement)); }
  if (o.scenes) q.push('scenes=' + encodeURIComponent(o.scenes));
  if (q.length) ADRESSE = PAGE + '?' + q.join('&');
  if (o.arrets) {                                        // les dix images figées, scène seule
    const B = await ouvrir(); fs.mkdirSync(o.arrets, { recursive: true }); let nb = 0;
    for (let k = 1; k <= CONFIG.problemes.length; k++) {
      if (!await B.page.evaluate(x => window.arretNu(x), k)) continue;
      const { data } = await B.cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(o.arrets, `arret-${String(k).padStart(2, '0')}.png`), Buffer.from(data, 'base64')); nb++;
    }
    await B.nav.close();
    if (B.erreurs.length) console.log('Erreurs de la page :', B.erreurs);
    console.log(nb, 'images d\'arrêt dans', o.arrets);
    return;
  }
  if (o.images) {
    const B = await ouvrir(), dos = path.join(o.dossier, 'essais'); fs.mkdirSync(dos, { recursive: true });
    for (const t of o.images) fs.writeFileSync(path.join(dos, `t${t.toFixed(3)}.png`), await photo(B, t));
    await B.nav.close();
    if (B.erreurs.length) console.log('Erreurs de la page :', B.erreurs);
    console.log('Images dans', dos, '— durée du film :', B.infos.duree.toFixed(3), 's');
    return;
  }
  fs.mkdirSync(path.dirname(o.sortie), { recursive: true });
  const B0 = await ouvrir(), infos = B0.infos; await B0.nav.close();
  const n = Math.round(infos.duree * o.ips), tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pilote-b-'));
  console.log(`Film : ${infos.duree.toFixed(3)} s, ${n} images à ${o.ips} i/s, traitement « ${infos.traitement} »`);
  const t0 = Date.now(); let faites = 0;
  const suivi = () => { faites++; if (faites % 30 === 0 || faites === n) process.stdout.write(`  ${faites}/${n} images (${((Date.now() - t0) / 1000).toFixed(0)} s)\r`); };
  const parts = [], taches = [], pas = Math.ceil(n / o.equipes);
  for (let k = 0; k < o.equipes; k++) {
    const i0 = k * pas, i1 = Math.min(n, i0 + pas); if (i0 >= i1) break;
    const f = path.join(tmp, `partie-${k}.mkv`); parts.push(f); taches.push(tranche(i0, i1, o.ips, f, suivi));
  }
  await Promise.all(taches);
  process.stdout.write('\n');
  const liste = path.join(tmp, 'liste.txt'); fs.writeFileSync(liste, parts.map(f => `file '${f}'`).join('\n'));

  /* son : nappe d'origine, étouffée pendant l'arrêt, et le coup grave du gel */
  let entreeSon = [], sortieSon = ['-an'];
  if (o.son) {
    if (!o.origine || !fs.existsSync(o.origine)) throw new Error('Donner --origine <vidéo du médecin> pour la musique, ou --sans-son.');
    const wav = path.join(tmp, 'son.wav');
    require('./son.js')({ origine: o.origine, duree: n / o.ips, infos, sortie: wav });
    entreeSon = ['-i', wav]; sortieSon = ['-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000'];
  }
  ff(['-f', 'concat', '-safe', '0', '-i', liste, ...entreeSon, '-map', '0:v',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-profile:v', 'high', '-r', String(o.ips), ...sortieSon, '-movflags', '+faststart', o.sortie]);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.writeFileSync(o.sortie.replace(/\.mp4$/, '') + '.json', JSON.stringify(infos, null, 2));
  console.log(`Fini : ${o.sortie} (${(fs.statSync(o.sortie).size / 1e6).toFixed(1)} Mo) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
main().catch(e => { console.error(e); process.exit(1); });
