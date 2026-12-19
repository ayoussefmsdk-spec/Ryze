/* =====================================================================
   Contrôle de la fluidité : suit les articulations image par image
   (60 i/s, temps d'action) et signale les sauts — un déplacement ou un
   changement de vitesse anormal d'une image à la suivante.
     node controle.js
   ===================================================================== */
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
function playwright() { try { return require('playwright'); } catch (e) { return require(path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')); } }
(async () => {
  const nav = await playwright().chromium.launch();
  const page = await nav.newPage();
  await page.goto('file://' + path.join(__dirname, 'index.html'));
  await page.evaluate(() => window.pret);
  const r = await page.evaluate(() => {
    const out = [];
    for (const p of window.PLANS) {
      const ips = 60, n = Math.round(p.cfg.duree * ips);
      for (const nom in p.scene.persos) {
        const perso = p.scene.persos[nom], pts = {};
        for (let i = 0; i <= n; i++) {
          const s = perso.os(i / ips);
          const q = { tete: s.H, cou: s.N, mainG: s.bG.M, mainD: s.bD.M, coudeG: s.bG.C, coudeD: s.bD.C };
          if (s.jD) { q.piedD = s.jD.P; q.genouD = s.jD.G; q.genouG = s.jG.G; }
          for (const k in q) (pts[k] = pts[k] || []).push(q[k]);
        }
        for (const k in pts) {
          const a = pts[k]; let vmax = 0, tv = 0, amax = 0, ta = 0;
          for (let i = 1; i < a.length; i++) {
            const v = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]);
            if (v > vmax) { vmax = v; tv = i / ips; }
            if (i > 1) {
              const acc = Math.hypot(a[i][0] - 2 * a[i - 1][0] + a[i - 2][0], a[i][1] - 2 * a[i - 1][1] + a[i - 2][1]);
              if (acc > amax) { amax = acc; ta = i / ips; }
            }
          }
          out.push({ scene: p.id, perso: nom, point: k, vmax: +vmax.toFixed(2), a_t: +tv.toFixed(2), saut: +amax.toFixed(2), saut_t: +ta.toFixed(2) });
        }
      }
    }
    return out;
  });
  console.log('scène, personnage, point : vitesse maximale (px par image) et plus fort à-coup (px par image²), avec leur instant d\'action');
  for (const x of r) console.log(`${x.scene.padEnd(5)} ${x.perso.padEnd(18)} ${x.point.padEnd(7)} v ${String(x.vmax).padStart(6)} à ${String(x.a_t).padStart(5)} s   à-coup ${String(x.saut).padStart(5)} à ${String(x.saut_t).padStart(5)} s${x.saut > 2.5 ? '   <<<' : ''}`);
  await nav.close();
})();
