const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [src, sortie, depot] = process.argv.slice(2);
const md = fs.readFileSync(src, 'utf8');
const champ = n => md.match(new RegExp('\\*\\*' + n + ' :\\*\\* (.+)'))[1].trim();
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const typo = t => esc(t).replace(/'/g, '’').replace(/ ([;:?!%»])/g, ' $1').replace(/« /g, '« ').replace(/(\d) (mois)/g, '$1 $2');
const titre = champ('Titre'), auteurs = champ('Auteurs'), affiliation = champ('Affiliation');
const sections = v => md.match(new RegExp('<!-- ' + v + '-debut -->\\n([\\s\\S]*?)<!-- ' + v + '-fin -->'))[1].split('\n').filter(l => l.trim()).map(l => { const m = l.match(/^\*\*(.+?)\.\*\* (.+)$/); return { t: m[1], x: m[2] }; });
const page = v => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title>
<link rel="stylesheet" href="file://${depot}/app/fonts/fonts.css">
<style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
html, body { margin: 0; padding: 0 }
body { width: 210mm; height: 297mm; padding: 15mm 19mm 13mm; font-family: 'Source Serif 4', 'Liberation Serif', serif; color: #1b2624; display: flex; flex-direction: column; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.tete { display: flex; align-items: center; justify-content: space-between; gap: 10mm; padding-bottom: 4.5mm; border-bottom: .5pt solid #b9c7c3 }
.tete img { height: 15mm; width: auto; display: block }
.tete .ou { font: 400 7.6pt/1.45 'IBM Plex Sans', sans-serif; color: #55655f; text-align: right; letter-spacing: .01em }
.tete .ou b { font-weight: 600; color: #14332e }
.sur { margin: 0; font: 600 7.4pt/1 'IBM Plex Sans', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #1c8a7a }
h1 { margin: 6.5mm 0 0; font: 650 19.5pt/1.2 'Source Serif 4', serif; color: #14332e; letter-spacing: -.005em; text-wrap: balance }
.aut { margin: 4.2mm 0 0; font: 600 10.2pt/1.35 'IBM Plex Sans', sans-serif; color: #1b2624 }
.aff { margin: 1mm 0 0; font: italic 400 8.6pt/1.4 'IBM Plex Sans', sans-serif; color: #55655f }
.corps { margin-top: 5.5mm; padding-top: 4.8mm; border-top: 1.6pt solid #14332e; flex: 1 }
.sec { display: grid; grid-template-columns: 31mm 1fr; column-gap: 5mm; margin-bottom: 3.6mm; break-inside: avoid }
.sec h2 { margin: .55mm 0 0; font: 600 7.5pt/1.35 'IBM Plex Sans', sans-serif; letter-spacing: .1em; text-transform: uppercase; color: #1c8a7a; padding-top: 1.3mm; border-top: .5pt solid #1c8a7a }
.sec p { margin: 0; font-size: var(--fs, 9.75pt); line-height: 1.43; text-align: justify; hyphens: auto; -webkit-hyphens: auto; text-wrap: pretty }
.mots { display: grid; grid-template-columns: 31mm 1fr; column-gap: 5mm; padding-top: 3.4mm; border-top: .5pt solid #b9c7c3 }
.mots h2 { margin: .3mm 0 0; font: 600 7.5pt/1.35 'IBM Plex Sans', sans-serif; letter-spacing: .1em; text-transform: uppercase; color: #55655f }
.mots p { margin: 0; white-space: nowrap; font: 400 8pt/1.5 'IBM Plex Sans', sans-serif; color: #1b2624 }
</style></head><body>
<div class="tete"><img id="logo" alt=""><div class="sur">Résumé de communication</div></div>
<h1>${typo(titre)}</h1>
<div class="aut">${typo(auteurs)}</div>
<div class="aff">${typo(affiliation)}</div>
<div class="corps">${sections(v).map(s => `<div class="sec"><h2>${typo(s.t)}</h2><p>${typo(s.x)}</p></div>`).join('')}</div>
<script src="file://${depot}/app/etablissement.js"></script>
<script>document.getElementById('logo').src = window.RYZE_ETABLISSEMENT.logo;</script>
</body></html>`;
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [v, nom] of [['A', 'Resume-HDJ_plan-problematique-solution'], ['B', 'Resume-HDJ_plan-scientifique-classique']]) {
    const h = path.join(sortie, nom + '.html'); fs.writeFileSync(h, page(v));
    const p = await b.newPage(); await p.goto('file://' + h); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const m = await p.evaluate(() => { let fs = 9.75; const mm = 96 / 25.4, deb = () => document.querySelector('.corps').lastElementChild.getBoundingClientRect().bottom > (297 - 13) * mm + 0.5; while (deb() && fs > 9) { fs = Math.round((fs - 0.05) * 100) / 100; document.documentElement.style.setProperty('--fs', fs + 'pt'); } const c = document.querySelector('.corps'), last = c.lastElementChild.getBoundingClientRect(), cb = c.getBoundingClientRect(); return { corps_pt: fs, marge_basse_mm: Math.round((297 - document.querySelector('.corps').lastElementChild.getBoundingClientRect().bottom / mm) * 10) / 10, deborde: deb(), polices: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((x, i, a) => a.indexOf(x) === i).join(', ') }; });
    await p.pdf({ path: path.join(sortie, nom + '.pdf'), format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log(nom, JSON.stringify(m)); await p.close();
  }
  await b.close();
})();
