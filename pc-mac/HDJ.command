#!/bin/bash
# ==========================================================================
#  HDJ - Hôpital de jour, biothérapies (CHU Ibn Rochd, Casablanca)
#  Lanceur pour Mac (Intel et Apple Silicon). Ouvre l'application dans sa
#  propre fenêtre : moteur de Google Chrome ou de Microsoft Edge en mode
#  application (--app), sans barre d'adresse et sans Internet. Le profil du
#  navigateur, donc toute la base, est dans le dossier « donnees » à côté
#  de ce fichier : ne jamais le supprimer.
#  Aucun droit administrateur n'est nécessaire.
#
#  Pour les essais :
#    HDJ_NAVIGATEUR=<exécutable>  navigateur à utiliser (chemin complet)
#    HDJ_DRY_RUN=1                affiche la commande sans rien lancer
#  Compatible avec le bash 3.2 fourni par macOS.
# ==========================================================================

RACINE="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)"
APP="$RACINE/app/index.html"
PROFIL="$RACINE/donnees"

# Affiche un message dans le Terminal et, si possible, dans une boîte de
# dialogue au premier plan (visible aussi quand HDJ est ouvert par HDJ.app,
# sans fenêtre Terminal).
message() {
  printf '\n%s\n\n' "$1" >&2
  if [ -z "$HDJ_DRY_RUN" ] && command -v osascript >/dev/null 2>&1; then
    osascript - "$1" >/dev/null 2>&1 <<'APPLESCRIPT'
on run argv
  display dialog (item 1 of argv) with title "HDJ" buttons {"OK"} default button 1 with icon caution
end run
APPLESCRIPT
  fi
}

# Encode un chemin pour une adresse file:// en ASCII (espaces, accents) :
# perl (fourni avec macOS, sans module), sinon bash seul, octet par octet.
encoder_chemin() {
  if command -v perl >/dev/null 2>&1; then
    printf '%s' "$1" | perl -pe 's/([^A-Za-z0-9\/._~-])/sprintf("%%%02X", ord($1))/ge' && return 0
  fi
  local LC_ALL=C
  local s="$1" i c n out=""
  for (( i = 0; i < ${#s}; i++ )); do
    c="${s:i:1}"
    case "$c" in
      [A-Za-z0-9/._~-]) out="$out$c" ;;
      *) n=$(printf '%d' "'$c"); [ "$n" -lt 0 ] && n=$(( n + 256 ))
         out="$out$(printf '%%%02X' "$n")" ;;
    esac
  done
  printf '%s' "$out"
}

if [ ! -f "$APP" ]; then
  message "Fichier introuvable : app/index.html. Le dossier app doit se trouver à côté de HDJ.command. Si vous êtes dans le fichier zip, décompressez-le d'abord (double-clic sur HDJ-Mac.zip), puis placez le dossier HDJ complet dans votre dossier personnel (~/HDJ)."
  exit 1
fi
[ -d "$PROFIL" ] || mkdir -p "$PROFIL" 2>/dev/null
if [ ! -d "$PROFIL" ] || [ ! -w "$PROFIL" ]; then
  message "Impossible de créer le dossier donnees à côté de HDJ.command. Copiez le dossier HDJ dans votre dossier personnel (~/HDJ), puis relancez Installer.command depuis la copie."
  exit 1
fi

# --- navigateurs présents : Google Chrome, puis Microsoft Edge ---
CHROME=""
EDGE=""
for d in "/Applications" "$HOME/Applications"; do
  [ -z "$CHROME" ] && [ -x "$d/Google Chrome.app/Contents/MacOS/Google Chrome" ] && CHROME="$d/Google Chrome.app/Contents/MacOS/Google Chrome"
  [ -z "$EDGE" ] && [ -x "$d/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" ] && EDGE="$d/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
done
if [ -n "$HDJ_NAVIGATEUR" ]; then
  if [ ! -x "$HDJ_NAVIGATEUR" ]; then
    message "HDJ_NAVIGATEUR ne désigne pas un programme exécutable : $HDJ_NAVIGATEUR"
    exit 1
  fi
  case "$HDJ_NAVIGATEUR" in
    *[Ee]dge*) EDGE="$HDJ_NAVIGATEUR"; CHROME="" ;;
    *) CHROME="$HDJ_NAVIGATEUR"; EDGE="" ;;
  esac
fi

# --- les données sont liées au navigateur : on reprend celui déjà utilisé
#     avec ce dossier « donnees » (noté dans navigateur.txt), sinon Chrome,
#     sinon Edge ---
AVANT=""
[ -f "$PROFIL/navigateur.txt" ] && AVANT="$(head -n 1 "$PROFIL/navigateur.txt" | tr -d '\r\n\t ' | tr 'A-Z' 'a-z')"
NOM=""
[ "$AVANT" = "chrome" ] && [ -n "$CHROME" ] && NOM="chrome"
[ "$AVANT" = "edge" ] && [ -n "$EDGE" ] && NOM="edge"
[ -z "$NOM" ] && [ -n "$CHROME" ] && NOM="chrome"
[ -z "$NOM" ] && [ -n "$EDGE" ] && NOM="edge"
if [ -z "$NOM" ]; then
  message "Ni Google Chrome ni Microsoft Edge n'ont été trouvés sur ce Mac (dans Applications). Installez Google Chrome (google.com/chrome, ou demandez au service informatique), puis relancez HDJ. Safari et Firefox ne conviennent pas : la sauvegarde automatique n'y fonctionne pas."
  exit 1
fi
if [ -n "$AVANT" ] && [ "$AVANT" != "$NOM" ]; then
  message "Attention : HDJ était utilisé jusqu'ici avec un autre navigateur ($AVANT), introuvable sur ce Mac. HDJ va s'ouvrir avec $NOM. Si la base apparaît vide, réinstallez $AVANT, ou importez la dernière sauvegarde (Paramètres, Importer un fichier)."
fi
if [ "$NOM" = "chrome" ]; then NAV="$CHROME"; else NAV="$EDGE"; fi
# --- navigateur.txt garde le navigateur noté s'il est seulement introuvable
#     (repli sur l'autre) : les données restent liées à celui-là ---
if [ -z "$AVANT" ] || [ "$AVANT" = "$NOM" ]; then
  printf '%s\n' "$NOM" > "$PROFIL/navigateur.txt"
fi

# --- adresse file:// en ASCII (Chromium ouvre une fenêtre vide si le chemin
#     passé à --app contient un accent ou un espace non encodé) ---
URL="file://$(encoder_chemin "$APP")"
ARGS=(--app="$URL" --user-data-dir="$PROFIL" --no-first-run
      --no-default-browser-check --disable-features=TranslateUI --lang=fr)

# --- lancement détaché : « open -na » pour une application de /Applications
#     (nouvelle instance, indépendante du Terminal), sinon nohup ---
BUNDLE=""
case "$NAV" in
  *.app/Contents/MacOS/*) BUNDLE="${NAV%%.app/Contents/MacOS/*}.app" ;;
esac
if [ -n "$BUNDLE" ] && command -v open >/dev/null 2>&1; then
  CMD=(open -na "$BUNDLE" --args "${ARGS[@]}")
else
  CMD=("$NAV" "${ARGS[@]}")
fi

if [ -n "$HDJ_DRY_RUN" ]; then
  printf '%q ' "${CMD[@]}"
  printf '\n'
  exit 0
fi

if [ "${CMD[0]}" = "open" ]; then
  "${CMD[@]}" >/dev/null 2>&1
else
  nohup "${CMD[@]}" >/dev/null 2>&1 &
  disown 2>/dev/null
fi

# --- ouvert par double-clic sur HDJ.command : fermer la fenêtre Terminal
#     devenue inutile (rien à faire quand HDJ est ouvert par HDJ.app) ---
if [ -z "$HDJ_DEPUIS_APP" ] && [ "$TERM_PROGRAM" = "Apple_Terminal" ] && command -v osascript >/dev/null 2>&1; then
  ( sleep 1; osascript -e 'tell application "Terminal" to close (every window whose name contains "HDJ.command")' >/dev/null 2>&1 ) &
  disown 2>/dev/null
fi
exit 0
