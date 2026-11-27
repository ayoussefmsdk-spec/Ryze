#!/usr/bin/env python3
"""Construit pc-mac/hdj.icns (icône de HDJ.app sur Mac) à partir de pc/hdj.png.

Usage (depuis n'importe où) :
    python3 -I outils/construire-icns.py [source.png] [sortie.icns]

Chaque entrée est une image PNG (format accepté par macOS depuis 10.7) :
    icp4 16, icp5 32, icp6 64, ic07 128, ic08 256, ic09 512
    et les variantes Retina (@2x) ic11 32, ic12 64, ic13 256, ic14 512.
Le fichier produit est relu et vérifié (en-tête 'icns', table des entrées,
chaque PNG décodé à la bonne taille). Nécessite Pillow (PIL) : utiliser un
python3 où « from PIL import Image » fonctionne.
"""
import io
import os
import struct
import sys

from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (type, taille en pixels)
ENTREES = [
    (b"icp4", 16), (b"icp5", 32), (b"icp6", 64),
    (b"ic07", 128), (b"ic08", 256), (b"ic09", 512),
    (b"ic11", 32), (b"ic12", 64), (b"ic13", 256), (b"ic14", 512),
]


def png(image, taille):
    img = image if image.size == (taille, taille) else image.resize((taille, taille), Image.LANCZOS)
    tampon = io.BytesIO()
    img.save(tampon, format="PNG", optimize=True)
    return tampon.getvalue()


def construire(source, sortie):
    image = Image.open(source).convert("RGBA")
    if image.size[0] != image.size[1]:
        raise SystemExit("image source non carrée : %dx%d" % image.size)
    morceaux = []
    cache = {}
    for typ, taille in ENTREES:
        if taille not in cache:
            cache[taille] = png(image, taille)
        donnees = cache[taille]
        morceaux.append(typ + struct.pack(">I", len(donnees) + 8) + donnees)
    corps = b"".join(morceaux)
    with open(sortie, "wb") as f:
        f.write(b"icns" + struct.pack(">I", len(corps) + 8) + corps)
    return image.size[0]


def verifier(chemin):
    with open(chemin, "rb") as f:
        donnees = f.read()
    if donnees[:4] != b"icns":
        raise SystemExit("en-tête 'icns' absent")
    total = struct.unpack(">I", donnees[4:8])[0]
    if total != len(donnees):
        raise SystemExit("longueur annoncée %d, fichier %d" % (total, len(donnees)))
    attendu = dict(ENTREES)
    vus = []
    pos = 8
    print("%s : %d octets" % (chemin, total))
    while pos < total:
        typ = donnees[pos:pos + 4]
        long = struct.unpack(">I", donnees[pos + 4:pos + 8])[0]
        if long < 8 or pos + long > total:
            raise SystemExit("entrée %r tronquée" % typ)
        contenu = donnees[pos + 8:pos + long]
        if contenu[:8] != b"\x89PNG\r\n\x1a\n":
            raise SystemExit("entrée %r : pas un PNG" % typ)
        img = Image.open(io.BytesIO(contenu))
        img.load()
        taille = attendu.get(typ)
        if img.size != (taille, taille):
            raise SystemExit("entrée %r : %dx%d au lieu de %s" % (typ, img.size[0], img.size[1], taille))
        print("  %s  %4dx%-4d %7d octets" % (typ.decode(), img.size[0], img.size[1], long))
        vus.append(typ)
        pos += long
    if sorted(vus) != sorted(t for t, _ in ENTREES):
        raise SystemExit("entrées manquantes ou en double : %r" % vus)
    print("  OK : %d entrées valides" % len(vus))


def main():
    source = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, "pc", "hdj.png")
    sortie = sys.argv[2] if len(sys.argv) > 2 else os.path.join(RACINE, "pc-mac", "hdj.icns")
    cote = construire(source, sortie)
    if cote < 512:
        print("note : source %dx%d, tailles supérieures agrandies" % (cote, cote))
    verifier(sortie)


if __name__ == "__main__":
    main()
