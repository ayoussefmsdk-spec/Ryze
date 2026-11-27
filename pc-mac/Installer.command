#!/bin/bash
# ==========================================================================
#  HDJ - installation sur ce Mac. À lancer une fois, depuis le dossier HDJ
#  déjà placé à son emplacement définitif (par exemple ~/HDJ) :
#   - fichiers du paquet débloqués (attribut de quarantaine retiré : zip
#     téléchargé ou reçu par messagerie) ;
#   - application « HDJ » (icône hdj.icns) créée sur ce Mac dans
#     ~/Applications/HDJ.app : elle ouvre HDJ.command de ce dossier ;
#     ajout au Dock si vous le souhaitez ;
#   - emplacement de ce dossier noté dans
#     ~/Library/Application Support/HDJ/chemin.txt (lu par Mettre-a-jour).
#  Aucun droit administrateur n'est nécessaire. Relancer ce fichier après
#  avoir déplacé le dossier HDJ suffit à refaire l'application HDJ.
# ==========================================================================

[ -n "$HOME" ] && [ -d "$HOME" ] || { echo " HOME introuvable : rien n'a été fait." >&2; exit 1; }
RACINE="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)"
APPLIS="$HOME/Applications"
BUNDLE="$APPLIS/HDJ.app"
MEMO_DIR="$HOME/Library/Application Support/HDJ"
IDENTIFIANT="ma.chu-ibnrochd.hdj"

fin() {
  echo
  if [ -t 0 ]; then
    read -r -p " Appuyez sur Entrée pour fermer cette fenêtre. " _
  fi
  exit "${1:-0}"
}

# Question O/N : renvoie 0 pour oui. Sans réponse lisible : non.
oui_non() {
  local rep
  while true; do
    if ! read -r -p " $1 (O = oui, N = non) " rep; then
      echo; return 1
    fi
    case "$rep" in
      [Oo]|[Oo][Uu][Ii]) return 0 ;;
      [Nn]|[Nn][Oo][Nn]) return 1 ;;
    esac
  done
}

# Encode un chemin pour une adresse file:// (pour l'entrée du Dock).
encoder_chemin() {
  printf '%s' "$1" | perl -pe 's/([^A-Za-z0-9\/._~-])/sprintf("%%%02X", ord($1))/ge'
}

# Texte entre apostrophes pour un script bash (gère ' dans le chemin).
entre_apostrophes() {
  printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"
}

# Échappe &, < et > pour un fichier .plist (XML).
xml() {
  printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'
}

echo
echo " HDJ - installation sur ce Mac"
echo " ============================="

if [ ! -f "$RACINE/HDJ.command" ] || [ ! -f "$RACINE/hdj.icns" ] || [ ! -f "$RACINE/app/index.html" ]; then
  echo
  echo " Dossier HDJ incomplet : HDJ.command, hdj.icns et le dossier app doivent"
  echo " se trouver à côté de Installer.command. Si vous êtes dans le fichier"
  echo " zip, décompressez-le d'abord (double-clic sur HDJ-Mac.zip), placez le"
  echo " dossier HDJ dans votre dossier personnel (~/HDJ), puis relancez"
  echo " Installer.command depuis ce dossier."
  fin 1
fi

# --- le dossier doit être sur le disque du Mac : pas une clé USB ni un
#     disque externe (/Volumes), pas iCloud Drive (la base, écrite en
#     continu, y serait synchronisée), pas Téléchargements ni un dossier
#     temporaire (zip ouvert sans être rangé) ---
PROBLEME=""
case "$RACINE/" in
  "$HOME/Library/Mobile Documents/"*|*"/iCloud Drive/"*|*"/Library/CloudStorage/"*)
    PROBLEME="icloud" ;;
  "$HOME/Downloads/"*|*"/Téléchargements/"*|/Volumes/*|/private/var/folders/*|/var/folders/*|/tmp/*|/private/tmp/*)
    PROBLEME="endroit" ;;
esac
if [ -n "$PROBLEME" ]; then
  echo
  if [ "$PROBLEME" = "icloud" ]; then
    echo " ATTENTION : ce dossier HDJ est dans iCloud Drive (ou un autre dossier"
    echo " synchronisé par Internet) : la base, écrite en continu, y serait"
    echo " synchronisée, avec un risque de conflits."
  else
    echo " ATTENTION : ce dossier HDJ n'est pas au bon endroit (Téléchargements,"
    echo " clé USB, disque externe ou dossier temporaire) : la base y serait"
    echo " enregistrée."
  fi
  echo " Conseil : placez d'abord le dossier HDJ dans votre dossier personnel"
  echo " (~/HDJ, c'est-à-dire $HOME/HDJ), puis lancez Installer.command"
  echo " depuis cet emplacement."
  echo
  if ! oui_non "Installer quand même ici ?"; then
    echo
    echo " Installation annulée : rien n'a été modifié."
    fin 0
  fi
fi

FAIT=()

# --- 1. quarantaine retirée sur tout le dossier HDJ ---
echo
echo " 1/4  Déblocage des fichiers du dossier HDJ..."
if command -v xattr >/dev/null 2>&1; then
  if xattr -dr com.apple.quarantine "$RACINE" 2>/dev/null; then
    FAIT+=("Fichiers du dossier HDJ débloqués (quarantaine retirée).")
  else
    FAIT+=("Quarantaine : certains fichiers n'ont pas pu être débloqués (sans gravité si HDJ s'ouvre).")
  fi
else
  FAIT+=("Quarantaine : commande xattr absente, étape ignorée.")
fi
chmod 755 "$RACINE"/*.command 2>/dev/null

# --- 2. application HDJ.app générée sur ce Mac (donc sans quarantaine) ---
echo " 2/4  Création de l'application HDJ dans $APPLIS..."
mkdir -p "$APPLIS" 2>/dev/null
if [ -e "$BUNDLE" ]; then
  if [ -f "$BUNDLE/Contents/Info.plist" ] && grep -q "$IDENTIFIANT" "$BUNDLE/Contents/Info.plist" 2>/dev/null; then
    rm -rf "${BUNDLE:?}"
  else
    echo
    echo " ECHEC : $BUNDLE existe déjà et n'a pas été créé par HDJ."
    echo " Il n'a pas été modifié. Renommez-le ou supprimez-le, puis relancez"
    echo " Installer.command."
    fin 1
  fi
fi
if ! mkdir -p "$BUNDLE/Contents/MacOS" "$BUNDLE/Contents/Resources"; then
  echo
  echo " ECHEC : impossible de créer $BUNDLE."
  echo " En attendant, HDJ s'ouvre par un double-clic sur HDJ.command dans"
  echo " le dossier HDJ."
  fin 1
fi

cat > "$BUNDLE/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>fr</string>
	<key>CFBundleDisplayName</key>
	<string>HDJ</string>
	<key>CFBundleExecutable</key>
	<string>HDJ</string>
	<key>CFBundleGetInfoString</key>
	<string>HDJ - Hôpital de jour, biothérapies ($(xml "$RACINE"))</string>
	<key>CFBundleIconFile</key>
	<string>hdj</string>
	<key>CFBundleIdentifier</key>
	<string>$IDENTIFIANT</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>HDJ</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>1.0</string>
	<key>CFBundleVersion</key>
	<string>1</string>
	<key>LSMinimumSystemVersion</key>
	<string>10.13</string>
	<key>LSUIElement</key>
	<false/>
	<key>NSHighResolutionCapable</key>
	<true/>
</dict>
</plist>
PLIST
printf 'APPL????' > "$BUNDLE/Contents/PkgInfo"
cp "$RACINE/hdj.icns" "$BUNDLE/Contents/Resources/hdj.icns"

LANCEUR="$(entre_apostrophes "$RACINE/HDJ.command")"
cat > "$BUNDLE/Contents/MacOS/HDJ" <<SCRIPT
#!/bin/bash
# Application HDJ générée par Installer.command : ouvre le lanceur du
# dossier HDJ installé. Si ce dossier a été déplacé, relancer
# Installer.command depuis le nouvel emplacement.
LANCEUR=$LANCEUR
if [ ! -f "\$LANCEUR" ]; then
  MSG="Le dossier HDJ est introuvable à l'emplacement noté lors de l'installation : \${LANCEUR%/HDJ.command}. S'il a été déplacé, ouvrez le dossier HDJ et double-cliquez sur Installer.command pour refaire l'application HDJ. Ne supprimez jamais le dossier donnees."
  echo "\$MSG" >&2
  command -v osascript >/dev/null 2>&1 && osascript - "\$MSG" >/dev/null 2>&1 <<'APPLESCRIPT'
on run argv
  display dialog (item 1 of argv) with title "HDJ" buttons {"OK"} default button 1 with icon caution
end run
APPLESCRIPT
  exit 1
fi
export HDJ_DEPUIS_APP=1
exec /bin/bash "\$LANCEUR"
SCRIPT
chmod 755 "$BUNDLE/Contents/MacOS/HDJ"
chmod -R u+rwX,go+rX "$BUNDLE"
# signature locale « ad hoc » (facultative, sans compte développeur)
command -v codesign >/dev/null 2>&1 && codesign --force --sign - "$BUNDLE" >/dev/null 2>&1
command -v xattr >/dev/null 2>&1 && xattr -dr com.apple.quarantine "$BUNDLE" 2>/dev/null
FAIT+=("Application HDJ créée : $BUNDLE")

# --- 3. icône rafraîchie (Finder, Launchpad, Spotlight) ---
echo " 3/4  Mise à jour de l'icône..."
touch "$BUNDLE" "$BUNDLE/Contents" "$BUNDLE/Contents/Info.plist"
LSREG="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
[ -x "$LSREG" ] && "$LSREG" -f "$BUNDLE" >/dev/null 2>&1

# --- 4. emplacement noté pour Mettre-a-jour.command ---
echo " 4/4  Emplacement du dossier HDJ noté..."
if mkdir -p "$MEMO_DIR" 2>/dev/null && printf '%s\n' "$RACINE" > "$MEMO_DIR/chemin.txt"; then
  FAIT+=("Emplacement noté dans : $MEMO_DIR/chemin.txt")
else
  FAIT+=("Emplacement : chemin.txt n'a pas pu être écrit (Mettre-a-jour le demandera).")
fi

# --- Dock (facultatif) ---
echo
if command -v defaults >/dev/null 2>&1; then
  URL_APP="file://$(encoder_chemin "$BUNDLE")/"
  if defaults read com.apple.dock persistent-apps 2>/dev/null | grep -q "$(encoder_chemin "$BUNDLE")"; then
    FAIT+=("Dock : HDJ y est déjà.")
  elif oui_non "Ajouter HDJ au Dock (barre d'icônes en bas de l'écran) ?"; then
    if defaults write com.apple.dock persistent-apps -array-add "<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>$(xml "$URL_APP")</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>" 2>/dev/null; then
      command -v killall >/dev/null 2>&1 && killall Dock >/dev/null 2>&1
      FAIT+=("Dock : HDJ ajouté.")
    else
      FAIT+=("Dock : ajout impossible ; faites glisser HDJ.app depuis $APPLIS vers le Dock.")
    fi
  else
    FAIT+=("Dock : non modifié (vous pouvez y glisser HDJ.app depuis $APPLIS).")
  fi
else
  FAIT+=("Dock : commande defaults absente, étape ignorée.")
fi

echo
echo " Installation terminée."
for ligne in "${FAIT[@]}"; do
  echo "   - $ligne"
done
echo "   - Dossier HDJ : $RACINE"
echo "   - La base sera enregistrée dans $RACINE/donnees :"
echo "     ne jamais le supprimer."
echo
echo " Première ouverture : cliquez sur HDJ dans le Dock (ou ouvrez HDJ dans"
echo " le dossier Applications de votre dossier personnel). L'écran de"
echo " connexion s'affiche ; voir LISEZMOI.txt (étapes 5 et 6) pour la suite :"
echo " codes d'accès, téléphones, chef de service, sauvegarde automatique."
fin 0
