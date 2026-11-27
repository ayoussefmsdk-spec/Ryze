#!/bin/bash
# ==========================================================================
#  HDJ - désinstallation de l'application HDJ de ce Mac.
#  Supprime SEULEMENT l'application ~/Applications/HDJ.app (créée par
#  Installer.command) et son icône dans le Dock.
#  Le dossier HDJ et son dossier « donnees » (la base) ne sont JAMAIS
#  supprimés, ni modifiés.
# ==========================================================================

[ -n "$HOME" ] && [ -d "$HOME" ] || { echo " HOME introuvable : rien n'a été fait." >&2; exit 1; }
BUNDLE="$HOME/Applications/HDJ.app"
IDENTIFIANT="ma.chu-ibnrochd.hdj"

fin() {
  echo
  if [ -t 0 ]; then
    read -r -p " Appuyez sur Entrée pour fermer cette fenêtre. " _
  fi
  exit "${1:-0}"
}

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

echo
echo " HDJ - désinstallation de l'application HDJ"
echo " =========================================="
echo " Seront supprimés : $BUNDLE et l'icône HDJ du Dock."
echo " Ne seront PAS touchés : le dossier HDJ et son dossier donnees (la base),"
echo " ni les sauvegardes."
echo
if ! oui_non "Continuer ?"; then
  echo
  echo " Désinstallation annulée : rien n'a été modifié."
  fin 0
fi

FAIT=()
if [ -e "$BUNDLE" ]; then
  if [ -f "$BUNDLE/Contents/Info.plist" ] && grep -q "$IDENTIFIANT" "$BUNDLE/Contents/Info.plist" 2>/dev/null; then
    if rm -rf "${BUNDLE:?}"; then
      FAIT+=("Application supprimée : $BUNDLE")
    else
      FAIT+=("ECHEC : $BUNDLE n'a pas pu être supprimé.")
    fi
  else
    FAIT+=("$BUNDLE n'a pas été créé par HDJ : non supprimé.")
  fi
else
  FAIT+=("Application HDJ absente de ~/Applications : rien à supprimer.")
fi

# --- entrée du Dock : réglages exportés, entrées HDJ retirées, réimportés ---
PB="/usr/libexec/PlistBuddy"
if command -v defaults >/dev/null 2>&1 && [ -x "$PB" ]; then
  TMP="$(mktemp -t hdj-dock 2>/dev/null)" || TMP=""
  if [ -n "$TMP" ] && defaults export com.apple.dock "$TMP" 2>/dev/null; then
    RETIRES=0
    i=0
    while "$PB" -c "Print :persistent-apps:$i" "$TMP" >/dev/null 2>&1; do
      U="$("$PB" -c "Print :persistent-apps:$i:tile-data:file-data:_CFURLString" "$TMP" 2>/dev/null)"
      case "$U" in
        */Applications/HDJ.app|*/Applications/HDJ.app/)
          if "$PB" -c "Delete :persistent-apps:$i" "$TMP" 2>/dev/null; then
            RETIRES=$((RETIRES + 1))
          else
            i=$((i + 1))
          fi ;;
        *) i=$((i + 1)) ;;
      esac
    done
    if [ "$RETIRES" -gt 0 ] && defaults import com.apple.dock "$TMP" 2>/dev/null; then
      command -v killall >/dev/null 2>&1 && killall Dock >/dev/null 2>&1
      FAIT+=("Dock : icône HDJ retirée.")
    elif [ "$RETIRES" -gt 0 ]; then
      FAIT+=("Dock : l'icône HDJ n'a pas pu être retirée (clic droit sur l'icône > Options > Supprimer du Dock).")
    else
      FAIT+=("Dock : pas d'icône HDJ.")
    fi
  else
    FAIT+=("Dock : réglages illisibles, non modifiés.")
  fi
  [ -n "$TMP" ] && rm -f "${TMP:?}"
else
  FAIT+=("Dock : non modifié (commandes macOS absentes).")
fi

echo
echo " Désinstallation terminée."
for ligne in "${FAIT[@]}"; do
  echo "   - $ligne"
done
echo "   - Le dossier HDJ et son dossier donnees (la base) n'ont PAS été"
echo "     supprimés. Pour réinstaller l'application : Installer.command."
fin 0
