#!/usr/bin/env node
// Assemble la livraison de la présentation du congrès :
//   HDJ-presentation/ (les deux pages, les vidéos, LISEZ-MOI.txt), HDJ-presentation-ecrans.pdf,
//   HDJ-presentation.pptx, HDJ-conducteur.pdf, HDJ-presentation.zip, HDJ-cle-USB.zip.
//
// node outils/construire-presentation.js --html <dossier> --videos <dossier> \
//      --conducteur docs/CONDUCTEUR-PRESENTATION.md --sortie <dossier hors dépôt> [--ecrans-video 6,10]
//
// Dépendances (hors dépôt) : playwright (export NODE_PATH=$(npm root -g)) ; pptxgenjs pour le
// PowerPoint (npm i pptxgenjs dans un dossier hors dépôt, puis l'ajouter à NODE_PATH) ; zip.
// Un fichier source manquant n'arrête pas l'outil : il est signalé à la fin.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');

const VIDEOS = ['une-matinee-sur-papier.mp4', 'la-meme-matinee-avec-hdj.mp4', 'la-meme-matinee-avec-hdj-courte.mp4'];
const PAGES = ['presentation.html', 'presentation-courte.html'];
const manques = [], notes = [];
const signaler = m => { manques.push(m); console.log('  ! ' + m); };

function options() {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  for (const k of ['html', 'videos', 'conducteur', 'sortie']) if (!o[k] || o[k] === true) {
    console.error('Usage : node outils/construire-presentation.js --html <dossier> --videos <dossier> --conducteur <fichier.md> --sortie <dossier> [--ecrans-video 6,10]');
    process.exit(2);
  }
  o.ecransVideo = o['ecrans-video'] && o['ecrans-video'] !== true ? o['ecrans-video'].split(',').map(n => +n).filter(Boolean) : null;
  return o;
}
function exiger(nom, conseil) {
  try { return require(nom); } catch (e) { return { absent: true, conseil }; }
}

// ---------- 1. Le dossier ----------
const LISEZ_MOI = `HDJ — présentation du congrès : mode d'emploi
1. Décompresser le zip (clic droit, « Extraire tout ») ; ne pas l'ouvrir sans l'extraire.
2. Double-cliquer sur presentation.html (version courte : presentation-courte.html). Chrome ou Edge de préférence.
3. Touche F : plein écran (Échap pour en sortir).
4. Flèche droite, espace ou télécommande : élément suivant, puis écran suivant. Flèche gauche : retour.
5. Touche S : afficher ou cacher les sous-titres.
6. Aux écrans vidéo : un appui lance la vidéo ; espace la met en pause ; à la fin, un appui passe à la suite.
7. Les chiffres 1 à 9 vont directement à un écran.
8. Ne jamais séparer le fichier HTML du dossier « videos » : sans lui, les vidéos ne se lisent pas.
9. Secours : HDJ-presentation.pptx (PowerPoint) ou HDJ-presentation-ecrans.pdf (images fixes).
10. Essayer le tout sur le vidéoprojecteur de la salle, son compris, avant le passage.
`;

function construireDossier(o, dossier) {
  fs.rmSync(dossier, { recursive: true, force: true });
  fs.mkdirSync(path.join(dossier, 'videos'), { recursive: true });
  for (const p of PAGES) {
    const src = path.join(o.html, p);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dossier, p)); else signaler('page absente : ' + src);
  }
  for (const v of VIDEOS) {
    const src = path.join(o.videos, v);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dossier, 'videos', v)); else signaler('vidéo absente : ' + src);
  }
  fs.writeFileSync(path.join(dossier, 'LISEZ-MOI.txt'), LISEZ_MOI.replace(/\n/g, '\r\n'));
}

// ---------- 2. Les images des écrans ----------
async function photographier(chromium, page, dossierImages, forcees) {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const erreurs = []; p.on('pageerror', e => erreurs.push(e.message));
  await p.goto('file://' + page); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '#plein,#aide{visibility:hidden!important}' }).catch(() => {}); // boutons d'aide, hors des photos
  await p.mouse.move(1919, 1079);
  const hash = () => p.evaluate(() => location.hash);
  const repos = () => p.waitForTimeout(1800);
  // Vidéo visible à l'écran : élément <video> affiché et dans la fenêtre.
  const videoVisible = () => p.evaluate(() => {
    for (const v of document.querySelectorAll('video')) {
      const r = v.getBoundingClientRect(), s = getComputedStyle(v);
      if (r.width > 200 && r.height > 100 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05)
        return (v.currentSrc || v.getAttribute('src') || (v.querySelector('source') || {}).src || '').split('/').pop() || '?';
      if (!v.paused) return (v.currentSrc || v.src || '').split('/').pop() || '?';
    }
    return null;
  });
  const ecrans = []; // { image, video }
  for (let n = 1; n <= 40; n++) {
    const h0 = await hash();
    await p.waitForTimeout(2800);
    const image = path.join(dossierImages, String(n).padStart(2, '0') + '.png');
    let titre = await p.screenshot(), vid = forcees ? (forcees.includes(n) ? '?' : null) : await videoVisible(), precedente = titre, appuis = 0, fin = false;
    if (!vid) {
      for (; appuis < 30; appuis++) {
        await p.keyboard.press('ArrowRight'); await repos();
        if ((await hash()) !== h0) break;
        const v = forcees ? null : await videoVisible();
        if (v) { vid = v; break; }
        const img = await p.screenshot();
        if (img.equals(precedente)) { fin = true; break; } // plus rien ne bouge : dernier écran
        precedente = img;
      }
      if (appuis >= 30) fin = true;
    }
    fs.writeFileSync(image, vid ? titre : precedente);
    ecrans.push({ image, video: vid });
    console.log(`  écran ${n}${vid ? ' (vidéo ' + vid + ')' : ''} : ${vid ? 'écran de titre' : appuis + ' appui(s)'}`);
    if (vid) { // passer la vidéo par l'adresse
      await p.evaluate(() => document.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) { /* rien */ } }));
      await p.evaluate(m => { location.hash = '#' + m; }, n + 1); await p.waitForTimeout(300);
      if ((await hash()) === h0) break;
    } else if (fin || (await hash()) === h0) break;
  }
  await b.close();
  if (erreurs.length) notes.push('erreurs dans la page pendant les photos : ' + [...new Set(erreurs)].join(' | '));
  return ecrans;
}

async function pdfImages(chromium, ecrans, sortie) {
  const html = `<!doctype html><meta charset="utf-8"><style>@page{size:1920px 1080px;margin:0}html,body{margin:0}
img{display:block;width:1920px;height:1080px;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style>` +
    ecrans.map(e => `<img src="file://${e.image}">`).join('');
  const f = path.join(path.dirname(ecrans[0].image), 'planche.html'); fs.writeFileSync(f, html);
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + f, { waitUntil: 'load' });
  await p.pdf({ path: sortie, width: '1920px', height: '1080px', printBackground: true });
  await b.close();
}

// ---------- 3. Le PowerPoint ----------
function blocsConducteur(md) {
  const blocs = {};
  for (const part of md.split(/^### /m).slice(1)) {
    const m = part.match(/^(\d+)\.\s*(.*)/); if (!m) continue;
    const champ = nom => { const r = part.match(new RegExp('\\*\\*' + nom + '[^*]*\\*\\*\\s*:?\\s*(.*)')); return r ? r[1].replace(/\*\*|\*/g, '').trim() : ''; };
    blocs[+m[1]] = { titre: m[2].trim(), dire: champ('À dire'), passage: champ('Passage'), sous: champ('Sous-titre') };
  }
  return blocs;
}

async function powerpoint(PptxGenJS, ecrans, dossierVideos, md, sortie) {
  const pres = new PptxGenJS(); pres.layout = 'LAYOUT_WIDE'; pres.title = 'HDJ — présentation';
  const blocs = blocsConducteur(md); let ordreVideo = 0;
  const parDefaut = [VIDEOS[0], VIDEOS[1]];
  ecrans.forEach((e, i) => {
    const s = pres.addSlide();
    s.addImage({ path: e.image, x: 0, y: 0, w: 13.333, h: 7.5 });
    if (e.video) {
      let nom = e.video !== '?' && VIDEOS.includes(e.video) ? e.video : parDefaut[ordreVideo] || VIDEOS[0]; ordreVideo++;
      const v = path.join(dossierVideos, nom);
      if (fs.existsSync(v)) {
        const cover = 'data:image/png;base64,' + fs.readFileSync(e.image).toString('base64');
        s.addMedia({ type: 'video', path: v, x: 0, y: 0, w: 13.333, h: 7.5, cover });
      } else signaler(`PowerPoint, écran ${i + 1} : vidéo ${nom} absente, diapositive sans vidéo`);
    }
    const b = blocs[i + 1];
    if (b) s.addNotes([b.titre, b.sous && 'Sous-titre : ' + b.sous, b.dire && 'À dire : ' + b.dire, b.passage && 'Passage : ' + b.passage].filter(Boolean).join('\n\n'));
  });
  await pres.writeFile({ fileName: sortie });
}

// ---------- 4. Le conducteur ----------
const echap = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const enLigne = t => echap(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/`(.+?)`/g, '<code>$1</code>');
function conducteurHtml(md) {
  const L = md.replace(/\r/g, '').split('\n'); let h = '', liste = false, bloc = false, i = 0;
  const fermerListe = () => { if (liste) { h += '</ul>'; liste = false; } };
  const fermerBloc = () => { fermerListe(); if (bloc) { h += '</section>'; bloc = false; } };
  for (; i < L.length; i++) {
    const l = L[i];
    if (/^# /.test(l)) { fermerBloc(); h += `<h1>${enLigne(l.slice(2))}</h1>`; }
    else if (/^## /.test(l)) { fermerBloc(); h += `<h2>${enLigne(l.slice(3))}</h2>`; }
    else if (/^### /.test(l)) {
      fermerBloc(); const m = l.slice(4).match(/^(.*?)\s+—\s+(\d+:\d+)$/);
      h += `<section class="ecran"><h3>${enLigne(m ? m[1] : l.slice(4))}${m ? `<span class="duree">${m[2]}</span>` : ''}</h3>`; bloc = true;
    } else if (/^\|/.test(l)) {
      fermerListe(); const lignes = [];
      for (; i < L.length && /^\|/.test(L[i]); i++) if (!/^\|[\s|:-]+\|$/.test(L[i])) lignes.push(L[i].split('|').slice(1, -1).map(c => c.trim()));
      i--; h += '<table>' + lignes.map((r, k) => '<tr>' + r.map(c => k ? `<td>${enLigne(c)}</td>` : `<th>${enLigne(c)}</th>`).join('') + '</tr>').join('') + '</table>';
    } else if (/^> /.test(l)) { fermerListe(); h += `<blockquote>${enLigne(l.slice(2))}</blockquote>`; }
    else if (/^- /.test(l)) {
      if (!liste) { h += '<ul>'; liste = true; }
      const m = l.slice(2).match(/^\*\*(.+?)\*\*\s*(.*)$/);
      if (m) { const cle = m[1].replace(/\s+$/, ''), cls = /dire/i.test(cle) ? 'dire' : /passage/i.test(cle) ? 'passage' : /sous-titre/i.test(cle) ? 'sous' : ''; h += `<li class="${cls}"><span class="cle">${enLigne(cle.replace(/\s*:$/, ''))} :</span> ${enLigne(m[2].replace(/^[:,]\s*/, ''))}</li>`; }
      else h += `<li>${enLigne(l.slice(2))}</li>`;
    } else if (l.trim()) { fermerListe(); h += `<p>${enLigne(l)}</p>`; }
    else fermerListe();
  }
  fermerBloc();
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Conducteur</title><style>
@page{size:A4;margin:16mm 15mm 16mm}
:root{--a:#1f5f8b;--fond:#eef4f8;--t:#1d2329;--g:#5b6670}
body{font:10.5pt/1.45 "DejaVu Sans","Liberation Sans",Arial,sans-serif;color:var(--t);background:#fff;margin:0}
h1{font-size:19pt;color:var(--a);margin:0 0 8pt;border-bottom:2.5pt solid var(--a);padding-bottom:5pt}
h2{font-size:13.5pt;color:var(--a);margin:16pt 0 7pt;break-after:avoid}
blockquote{margin:0 0 4pt;padding:3pt 9pt;border-left:3pt solid var(--a);color:var(--g);font-size:9.5pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt;font-size:10pt}
th{background:var(--a);color:#fff;text-align:left;padding:4pt 7pt}td{padding:4pt 7pt;border-bottom:.6pt solid #cfd8df}
tr:nth-child(odd) td{background:var(--fond)}
.ecran{border:.8pt solid #c4d3de;border-left:4pt solid var(--a);border-radius:4pt;padding:7pt 11pt 6pt;margin:0 0 9pt;break-inside:avoid}
h3{font-size:12pt;margin:0 0 4pt;display:flex;justify-content:space-between;gap:10pt}
.duree{font-weight:normal;color:var(--a);background:var(--fond);border-radius:3pt;padding:0 6pt;font-size:10pt;white-space:nowrap}
ul{margin:2pt 0;padding-left:0;list-style:none}li{margin:2pt 0;padding-left:0}
.cle{font-weight:bold;color:var(--a)}
li.dire{background:var(--fond);padding:4pt 7pt;border-radius:3pt;font-size:11pt}
li.passage{font-style:italic}li.sous .cle,li.passage .cle{color:var(--g)}
p{margin:3pt 0}code{font-size:9pt}
</style><body>${h}</body></html>`;
}
async function conducteurPdf(chromium, md, dossierTmp, sortie) {
  const f = path.join(dossierTmp, 'conducteur.html'); fs.writeFileSync(f, conducteurHtml(md));
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + f);
  await p.pdf({ path: sortie, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8pt;color:#777;width:100%;text-align:center">Conducteur — page <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    margin: { top: '16mm', bottom: '16mm', left: '15mm', right: '15mm' } });
  await b.close();
}

// ---------- 5. Les zips ----------
function zipper(cwd, zip, elements) {
  fs.rmSync(zip, { force: true });
  execFileSync('zip', ['-r', '-q', '-X', zip, ...elements], { cwd });
}

(async () => {
  const o = options(), sortie = path.resolve(o.sortie);
  o.html = path.resolve(o.html); o.videos = path.resolve(o.videos);
  fs.mkdirSync(sortie, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-pres-'));
  const dossier = path.join(sortie, 'HDJ-presentation'), faits = [];
  const pw = exiger('playwright'), Pptx = exiger('pptxgenjs');

  console.log('1. Dossier HDJ-presentation/'); construireDossier(o, dossier); faits.push('HDJ-presentation/');

  const page = path.join(dossier, 'presentation.html');
  let ecrans = null;
  if (pw.absent) signaler('playwright introuvable (export NODE_PATH=$(npm root -g)) : ni PDF des écrans, ni PowerPoint, ni conducteur');
  else if (!fs.existsSync(page)) signaler('presentation.html absent : ni PDF des écrans, ni PowerPoint');
  else {
    console.log('2. Photos des écrans');
    const imgs = path.join(tmp, 'ecrans'); fs.mkdirSync(imgs);
    ecrans = await photographier(pw.chromium, page, imgs, o.ecransVideo);
    const pdf = path.join(sortie, 'HDJ-presentation-ecrans.pdf');
    await pdfImages(pw.chromium, ecrans, pdf); faits.push(`HDJ-presentation-ecrans.pdf (${ecrans.length} écrans)`);
    if (!ecrans.some(e => e.video)) notes.push('aucun écran vidéo détecté : le PowerPoint n\'a pas de vidéo (option --ecrans-video 6,10 pour les indiquer)');
  }

  const md = fs.existsSync(o.conducteur) ? fs.readFileSync(o.conducteur, 'utf8') : (signaler('conducteur absent : ' + o.conducteur), '');
  if (ecrans) {
    if (Pptx.absent) signaler('pptxgenjs introuvable (npm i pptxgenjs dans un dossier hors dépôt, puis l\'ajouter à NODE_PATH) : pas de PowerPoint');
    else {
      console.log('3. PowerPoint');
      try { await powerpoint(Pptx, ecrans, path.join(dossier, 'videos'), md, path.join(sortie, 'HDJ-presentation.pptx')); faits.push('HDJ-presentation.pptx'); }
      catch (e) { signaler('PowerPoint en échec : ' + e.message); }
    }
  }
  if (md && !pw.absent) {
    console.log('4. Conducteur');
    await conducteurPdf(pw.chromium, md, tmp, path.join(sortie, 'HDJ-conducteur.pdf')); faits.push('HDJ-conducteur.pdf');
  }

  console.log('5. Zips');
  try {
    zipper(sortie, path.join(sortie, 'HDJ-presentation.zip'), ['HDJ-presentation']); faits.push('HDJ-presentation.zip');
    const tout = ['HDJ-presentation', 'HDJ-presentation.zip', 'HDJ-presentation-ecrans.pdf', 'HDJ-presentation.pptx', 'HDJ-conducteur.pdf'].filter(f => fs.existsSync(path.join(sortie, f)));
    zipper(sortie, path.join(sortie, 'HDJ-cle-USB.zip'), tout); faits.push('HDJ-cle-USB.zip');
  } catch (e) { signaler('zip en échec (commande zip installée ?) : ' + e.message); }

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\nFabriqué dans ' + sortie + ' :'); faits.forEach(f => console.log('  - ' + f));
  notes.forEach(n => console.log('  note : ' + n));
  if (manques.length) { console.log('\nÀ SIGNALER (' + manques.length + ') :'); manques.forEach(m => console.log('  ! ' + m)); }
  else console.log('\nRien ne manque.');
})().catch(e => { console.error('Erreur : ' + (e.stack || e)); process.exit(1); });
