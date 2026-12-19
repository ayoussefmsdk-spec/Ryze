/* =====================================================================
   Catalogue — planche de la bibliothèque (hors film), une page par seconde :
     0 personnages debout et objets tenus · 1 personnages assis, second fauteuil
     2 couloir, porte vitrée, balance, chariot · 3 archives, bureau, horloge murale
     4 gros plans (agenda, registre, feuille de dose, main)
   node rendre.js --scenes catalogue --images 0.5,1.5,2.5,3.5,4.5 --dossier <sorties>
   C'est aussi l'exemple à recopier pour appeler chaque élément.
   ===================================================================== */
(function () {
  'use strict';
  const M = window.MOTEUR, D = M.decor;
  window.SCENES = window.SCENES || {};

  window.SCENES.catalogue = function () {
    const debout = (nom, x, y, e, pose) => M.personnage(nom, Object.assign({ x, y, tour: -1, face: -1, pGx: x - e, pGy: 915, pDx: x + e, pDy: 915 }, pose));
    const inf = debout('infirmiere', 300, 694, 22, { mainD: [200, 560] }), med = debout('medecin', 560, 694, 22, { mainD: [470, 640] });
    const mamD = debout('maman-debout', 830, 706, 16, { tour: 1, face: 1, mainG: [900, 650] }), adaD = debout('adam-debout', 1040, 765, 11, { tour: 1, face: 1 });
    const msD = debout('maman-sara-debout', 1300, 706, 16), saD = debout('sara-debout', 1500, 765, 11);
    adaD.marcher(0.1, 0.8, 1110, 2);
    const mam = M.personnage('maman', { x: 290, y: 772, tour: 1, face: 1, mainG: [336, 748] }), ada = M.personnage('adam', { x: 704, y: 752, penche: -9, tour: 1, face: 1, teteX: -6, pliG: 1, mainG: [754, 738], eD: -6, cD: -3 });
    const sara = M.personnage('sara', { x: 1264, y: 752, penche: -9, tour: 1, face: 1, teteX: -6, pliG: 1, mainG: [1314, 738], eD: -6, cD: -3 }), ms = M.personnage('maman-sara', { x: 1640, y: 772, tour: 1, face: 1, mainG: [1686, 748] });
    const medV = debout('medecin', 1300, 694, 22, { tour: 1, face: 1 });
    const lignes = [{ heure: '8 h 00', lieu: 'Fauteuil 1', noms: ['Yanis T.'] }, { heure: '8 h 30', lieu: 'Fauteuil 2', noms: ['Sara M.', 'Adam B.'] }, { heure: '9 h 00', lieu: 'Fauteuil 1', noms: ['Lina K.'] }];
    return {
      defs: D.defs(), fond: '', persos: {},
      image(t) {
        let s;
        if (t < 1) {
          s = D.mur() + inf.svg(t) + M.objetTenu(inf.os(t).bD, 'stylo') + med.svg(t) + M.objetTenu(med.os(t).bD, 'registre') + mamD.svg(t) + M.objetTenu(mamD.os(t).bG, 'feuille', { gribouillis: [30, 3] });
          s += adaD.svg(t) + msD.svg(t) + M.objetTenu(msD.os(t).bD, 'papier', { texte: '140 mg' }) + saD.svg(t) + M.objetTenu(saD.os(t).bD, 'doigt');
        } else if (t < 2) {
          s = D.salle() + D.chaise(290) + mam.svg(t) + D.fauteuilDossier() + ada.svg(t) + D.fauteuilAssise() + D.potence('Biothérapie') + D.tubulure(ada.os(t).bG.M, 0) + D.molette();
          s += D.decale(560, 0, D.fauteuilDossier()) + sara.svg(t) + D.decale(560, 0, D.fauteuilAssise()) + D.miroir(1640, D.chaise(1640) + ms.svg(t));
        } else if (t < 3) {
          s = D.couloir('Hôpital de jour') + D.porteFond(1150) + medV.svg(t) + D.porteDevant(1150, 'Consultation', 0) + D.balance(300, '28 kg') + D.chariot(760) + D.tube(730, 640, 'Dosage : avant la perfusion', false);
        } else if (t < 4) {
          s = D.archives() + D.dossierEpais(520, 560, -8) + D.cascade(520, 640, t - 3.2, 7) + D.bureau(1180, 520) + D.horlogeMurale(1500, 300, 9, 30);
        } else {
          s = D.grosPlan() + D.agenda(420, 520, 0.92, { jour: 'Mardi', lignes, surligne: 1 }) + D.registre(1330, 380, 0.62, { page: 4, tourne: 0.3 });
          s += D.agrandi(1330, 800, 1.5, D.feuille(0, 0, 300, 130, -1, { lignes: ['125 mg (25 kg)', '5 mg/kg × 28 kg = ?'], couleur: '#24316c', corps: 24, interligne: 44, haut: 50, souligne: false, ecrit: 0.8, graine: 90 }));
          s += D.mainGrosPlan(700, 250);
        }
        return { svg: s, camera: { x: 960, y: 540, zoom: 1 }, visages: [], objet: null, affichages: { compteur: 0 } };
      },
    };
  };
})();
