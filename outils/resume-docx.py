import re, sys, zipfile
from xml.sax.saxutils import escape

src, sortie = sys.argv[1], sys.argv[2]
md = open(src, encoding='utf-8').read()

def champ(nom):
    return re.search(r'\*\*%s :\*\* (.+)' % nom, md).group(1).strip()

titre, auteurs, affiliation = champ('Titre'), champ('Auteurs'), champ('Affiliation')

def typo(t):
    t = t.replace("'", "’")
    t = re.sub(r' ([;:?!%»])', ' \\1', t)      # espace insécable avant ; : ? ! % »
    t = t.replace('« ', '« ')
    t = re.sub(r'(\d) (mois)', lambda m: m.group(1) + chr(160) + m.group(2), t)   # « 12 mois » jamais coupé
    return t

def run(texte, gras=False, ital=False, taille=None):
    p = ''
    if gras: p += '<w:b/>'
    if ital: p += '<w:i/>'
    if taille: p += '<w:sz w:val="%d"/><w:szCs w:val="%d"/>' % (taille, taille)
    return '<w:r>%s<w:t xml:space="preserve">%s</w:t></w:r>' % ('<w:rPr>%s</w:rPr>' % p if p else '', escape(typo(texte)))

def para(runs, align='both', apres=120, avant=0):
    return ('<w:p><w:pPr><w:spacing w:before="%d" w:after="%d" w:line="259" w:lineRule="auto"/><w:jc w:val="%s"/></w:pPr>%s</w:p>'
            % (avant, apres, align, ''.join(runs)))

def corps(version):
    bloc = re.search(r'<!-- %s-debut -->\n(.*?)<!-- %s-fin -->' % (version, version), md, re.S).group(1)
    out = []
    for ligne in [l for l in bloc.split('\n') if l.strip()]:
        m = re.match(r'\*\*(.+?)\*\* (.+)', ligne)
        out.append(para([run(m.group(1) + ' ', gras=True), run(m.group(2))]))
    return out

STYLES = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="fr-FR" w:eastAsia="fr-FR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
</w:styles>'''
TYPES = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'''
RELS = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'''
DOCRELS = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'''
CORE = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>%s</dc:title><dc:creator>Y. Moussaddek, A. Traifi</dc:creator><dc:language>fr-FR</dc:language></cp:coreProperties>'''

def document(version):
    p = [para([run(titre, gras=True, taille=28)], align='center', apres=160),
         para([run(auteurs, taille=22)], align='center', apres=40),
         para([run(affiliation, ital=True, taille=20)], align='center', apres=240)]
    p += corps(version)
    return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>%s'
            '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1247" w:bottom="1134" w:left="1247" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>'
            '</w:body></w:document>' % ''.join(p))

for version, nom in (('A', 'Resume-HDJ_plan-problematique-solution.docx'), ('B', 'Resume-HDJ_plan-scientifique-classique.docx')):
    with zipfile.ZipFile(sortie + '/' + nom, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', TYPES); z.writestr('_rels/.rels', RELS)
        z.writestr('word/document.xml', document(version)); z.writestr('word/styles.xml', STYLES)
        z.writestr('word/_rels/document.xml.rels', DOCRELS); z.writestr('docProps/core.xml', CORE % escape(typo(titre)))
    print(nom)
