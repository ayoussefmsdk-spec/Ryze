#!/usr/bin/env python3
"""Construit les paquets d'installation de HDJ à partir de l'arbre de travail.

    python3 -I outils/construire-paquets.py [--sortie DOSSIER] [--seulement pc|mac]

  HDJ-PC.zip   HDJ/app/… + contenu de pc/ à la racine de HDJ/ (fichiers
               Windows copiés octet pour octet : CRLF et BOM conservés).
  HDJ-Mac.zip  HDJ/app/… + HDJ.command, Installer.command,
               Mettre-a-jour.command, Desinstaller.command, LISEZMOI.txt,
               hdj.icns, hdj.png (de pc-mac/) ; .command en 0755, le reste
               en 0644 ; jamais de __MACOSX ni de .DS_Store.

Les fichiers sont lus dans l'arbre de travail (modifications non commitées
comprises), jamais dans git. Seuls app/, pc/ et pc-mac/ sont lus.

Sortie : --sortie, sinon $HDJ_SORTIE, sinon le dossier par défaut ci-dessous.

Contrôle des noms interdits : si la variable d'environnement
HDJ_NOMS_INTERDITS est définie (noms séparés par « | », « , », « ; » ou des
retours à la ligne), la construction est refusée dès que l'un d'eux apparaît
(sans tenir compte de la casse) dans un fichier de app/, pc/ ou pc-mac/.
Sans cette variable, pas de contrôle (la liste n'est jamais écrite ici).
"""
import argparse
import os
import re
import sys
import time
import zipfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE_DEFAUT = "/tmp/claude-0/-home-user-Ryze/d683416b-3238-53e6-a9a0-b6d3024a5424/scratchpad/paquets/"

FICHIERS_PC = ["HDJ.bat", "Installer.bat", "Mettre-a-jour.bat", "LISEZMOI.txt", "hdj.ico", "hdj.png"]
FICHIERS_MAC = ["HDJ.command", "Installer.command", "Mettre-a-jour.command", "Desinstaller.command",
                "LISEZMOI.txt", "hdj.icns", "hdj.png"]
DOSSIERS_LUS = ["app", "pc", "pc-mac"]
IGNORES = {".DS_Store", "Thumbs.db", "desktop.ini", "__MACOSX", "__pycache__", ".git"}


def erreur(msg):
    print("ERREUR : " + msg, file=sys.stderr)
    sys.exit(1)


def fichiers_app():
    """Tous les fichiers de app/ (chemin relatif à la racine du dépôt), triés."""
    base = os.path.join(RACINE, "app")
    if not os.path.isfile(os.path.join(base, "index.html")):
        erreur("app/index.html introuvable dans " + RACINE)
    liste = []
    for dossier, sous, noms in os.walk(base):
        sous[:] = sorted(d for d in sous if d not in IGNORES and not d.startswith("."))
        for nom in sorted(noms):
            if nom in IGNORES or nom.startswith("."):
                continue
            chemin = os.path.join(dossier, nom)
            if os.path.islink(chemin) or not os.path.isfile(chemin):
                erreur("élément inattendu dans app/ (lien ou fichier spécial) : " + chemin)
            liste.append(os.path.relpath(chemin, RACINE).replace(os.sep, "/"))
    return liste


def controle_noms():
    brut = os.environ.get("HDJ_NOMS_INTERDITS", "")
    noms = [n.strip() for n in re.split(r"[|,;\n]", brut) if n.strip()]
    if not noms:
        print("Contrôle des noms interdits : non fait (HDJ_NOMS_INTERDITS absente).")
        return
    motifs = [n.lower().encode("utf-8") for n in noms]
    trouves = []
    for d in DOSSIERS_LUS:
        base = os.path.join(RACINE, d)
        if not os.path.isdir(base):
            continue
        for dossier, sous, fichiers in os.walk(base):
            sous[:] = [s for s in sous if s not in (".git",)]
            for nom in fichiers:
                chemin = os.path.join(dossier, nom)
                try:
                    with open(chemin, "rb") as f:
                        contenu = f.read().lower()
                except OSError:
                    continue
                n = sum(1 for m in motifs if m in contenu)
                if n:
                    trouves.append((os.path.relpath(chemin, RACINE), n))
    if trouves:
        # on n'affiche pas les noms trouvés, seulement les fichiers concernés
        for chemin, n in trouves:
            print("  nom interdit trouvé (%d) dans : %s" % (n, chemin), file=sys.stderr)
        erreur("construction refusée : noms réels de patients présents (voir ci-dessus).")
    print("Contrôle des noms interdits : OK (%d noms, aucun trouvé)." % len(noms))


def info(nom_zip, chemin_source, mode):
    st = os.stat(chemin_source)
    t = time.localtime(max(st.st_mtime, 315532800))  # zip : pas avant 1980
    zi = zipfile.ZipInfo(nom_zip, date_time=t[:6])
    zi.create_system = 3  # Unix : les permissions sont lues par macOS
    zi.external_attr = (0o100000 | mode) << 16
    zi.compress_type = zipfile.ZIP_DEFLATED
    return zi


def construire(nom, entrees, sortie):
    """entrees : liste de (nom dans le zip, chemin source, mode)."""
    chemin_zip = os.path.join(sortie, nom)
    temp = chemin_zip + ".en-cours"
    with zipfile.ZipFile(temp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for nom_zip, source, mode in entrees:
            with open(source, "rb") as f:
                z.writestr(info(nom_zip, source, mode), f.read())
    os.replace(temp, chemin_zip)

    with zipfile.ZipFile(chemin_zip) as z:
        mauvais = z.testzip()
        noms = z.namelist()
        infos = z.infolist()
    interdits = [n for n in noms if "__MACOSX" in n or n.endswith(".DS_Store") or not n.startswith("HDJ/")]
    print()
    print("%s : %s" % (nom, chemin_zip))
    print("  %d fichiers (dont %d dans HDJ/app/), %d octets" % (
        len(noms), sum(1 for n in noms if n.startswith("HDJ/app/")), os.path.getsize(chemin_zip)))
    print("  Hors de app/ :")
    for zi in infos:
        if not zi.filename.startswith("HDJ/app/"):
            print("    %s  %s  (%d octets)" % (oct((zi.external_attr >> 16) & 0o777)[2:], zi.filename, zi.file_size))
    print("  testzip() : %s" % ("OK (aucune erreur)" if mauvais is None else "ERREUR sur " + mauvais))
    if mauvais is not None or interdits or len(set(noms)) != len(noms):
        erreur("%s invalide (%s)" % (nom, mauvais or interdits or "doublons"))
    return chemin_zip


def main():
    p = argparse.ArgumentParser(description="Construit HDJ-PC.zip et HDJ-Mac.zip.")
    p.add_argument("--sortie", default=os.environ.get("HDJ_SORTIE") or SORTIE_DEFAUT,
                   help="dossier de sortie (défaut : $HDJ_SORTIE ou %s)" % SORTIE_DEFAUT)
    p.add_argument("--seulement", choices=["pc", "mac"], help="ne construire qu'un des deux paquets")
    args = p.parse_args()

    controle_noms()
    app = fichiers_app()
    sortie = os.path.abspath(os.path.expanduser(args.sortie))
    os.makedirs(sortie, exist_ok=True)
    entrees_app = [("HDJ/" + r, os.path.join(RACINE, r), 0o644) for r in app]
    produits = []

    if args.seulement in (None, "pc"):
        pc = []
        for n in FICHIERS_PC:
            src = os.path.join(RACINE, "pc", n)
            if not os.path.isfile(src):
                erreur("fichier manquant : pc/" + n)
            pc.append(("HDJ/" + n, src, 0o644))
        produits.append(construire("HDJ-PC.zip", entrees_app + pc, sortie))

    if args.seulement in (None, "mac"):
        mac = []
        for n in FICHIERS_MAC:
            src = os.path.join(RACINE, "pc-mac", n)
            if not os.path.isfile(src):
                erreur("fichier manquant : pc-mac/" + n)
            mac.append(("HDJ/" + n, src, 0o755 if n.endswith(".command") else 0o644))
        produits.append(construire("HDJ-Mac.zip", entrees_app + mac, sortie))

    print()
    for chemin in produits:
        print("Produit : " + chemin)


if __name__ == "__main__":
    main()
