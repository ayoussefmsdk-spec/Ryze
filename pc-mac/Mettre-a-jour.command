#!/bin/bash
# ==========================================================================
#  HDJ - mise à jour de l'application (Mac).
#  À lancer depuis le NOUVEAU paquet HDJ décompressé (par exemple dans
#  Téléchargements ou sur une clé USB) : remplace le dossier « app » du HDJ
#  installé sur ce Mac par celui de ce paquet, après avoir gardé l'ancien
#  sous le nom app-ancien-AAAAMMJJ.
#  Le dossier « donnees » (la base) n'est JAMAIS modifié, ni déplacé.
#  Aucun droit administrateur n'est nécessaire.
# ==========================================================================

[ -n "$HOME" ] && [ -d "$HOME" ] || { echo " HOME introuvable : rien n'a été fait." >&2; exit 1; }
NOUVEAU="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)"
MEMO="$HOME/Library/Application Support/HDJ/chemin.txt"
ENCOURS="app-nouveau-en-cours"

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

# Chemin tapé ou glissé dans le Terminal : espaces en trop, guillemets,
# barres obliques inverses (« Mon\ dossier »), ~ en tête, / final.
nettoyer_chemin() {
  local c="$1"
  c="$(printf '%s' "$c" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
  case "$c" in
    \"*\") c="${c#\"}"; c="${c%\"}" ;;
    \'*\') c="${c#\'}"; c="${c%\'}" ;;
    *) c="$(printf '%s' "$c" | sed 's/\\\(.\)/\1/g')" ;;
  esac
  case "$c" in
    "~") c="$HOME" ;;
    "~/"*) c="$HOME/${c#\~/}" ;;
  esac
  while [ "${#c}" -gt 1 ] && [ "${c%/}" != "$c" ]; do c="${c%/}"; done
  printf '%s' "$c"
}

# Langue UTF-8 disponible (pgrep et ps remplacent les accents par « ? »
# dans une langue non UTF-8).
locale_utf8() {
  local l
  for l in "$LC_ALL" "$LANG" en_US.UTF-8 fr_FR.UTF-8 C.UTF-8; do
    [ -n "$l" ] || continue
    if LC_ALL="$l" locale charmap 2>/dev/null | grep -qi 'utf-*8'; then
      printf '%s' "$l"; return 0
    fi
  done
  printf 'C'
}

# HDJ ouvert avec ce dossier donnees ? (navigateur lancé avec
# --user-data-dir=<dossier>/donnees) : pgrep -f, puis comparaison exacte
# dans la liste des processus (motif passé par l'environnement : awk ne
# se trouve pas lui-même).
hdj_ouvert() {
  local motif loc
  loc="$(locale_utf8)"
  motif="$(printf '%s' "--user-data-dir=$1/donnees" | sed 's/[][\.*^$+?(){}|]/\\&/g')"
  if command -v pgrep >/dev/null 2>&1 && LC_ALL="$loc" pgrep -f -- "$motif" >/dev/null 2>&1; then
    return 0
  fi
  LC_ALL="$loc" ps axww -o command= 2>/dev/null | HDJ_MOTIF="--user-data-dir=$1/donnees" LC_ALL=C \
    awk 'index($0, ENVIRON["HDJ_MOTIF"]) { trouve = 1 } END { exit !trouve }'
}

# Supprime le dossier temporaire de copie (jamais app ni donnees).
retirer_encours() {
  [ -e "${CIBLE:?}/${ENCOURS:?}" ] && rm -rf "${CIBLE:?}/${ENCOURS:?}"
  return 0
}

if [ ! -f "$NOUVEAU/app/index.html" ]; then
  echo
  echo " Paquet incomplet : le dossier app doit se trouver à côté de"
  echo " Mettre-a-jour.command. Si vous êtes dans le fichier zip, décompressez-le"
  echo " d'abord (double-clic sur HDJ-Mac.zip), puis relancez Mettre-a-jour.command"
  echo " depuis le dossier obtenu."
  fin 1
fi

echo
echo " HDJ - mise à jour de l'application"
echo " =================================="
echo " Nouvelle version : $NOUVEAU/app"

# --- 1. dossier HDJ installé : noté par Installer.command, sinon demandé ---
CIBLE=""
[ -f "$MEMO" ] && CIBLE="$(head -n 1 "$MEMO" | tr -d '\r')"
if [ -n "$CIBLE" ] && [ -f "$CIBLE/app/index.html" ]; then
  echo
  echo " Dossier HDJ installé sur ce Mac (noté par Installer.command) :"
  echo "   $CIBLE"
  oui_non "Est-ce le bon dossier ?" || CIBLE=""
else
  CIBLE=""
fi
while [ -z "$CIBLE" ]; do
  echo
  echo " Indiquez le dossier HDJ installé sur ce Mac : celui qui contient"
  echo " HDJ.command, le dossier app et le dossier donnees (par exemple ~/HDJ)."
  echo " Astuce : faites glisser ce dossier depuis le Finder dans cette fenêtre,"
  echo " puis appuyez sur Entrée."
  echo " Laisser vide et appuyer sur Entrée pour annuler."
  if ! read -r -p " Dossier HDJ : " SAISIE; then SAISIE=""; fi
  SAISIE="$(nettoyer_chemin "$SAISIE")"
  if [ -z "$SAISIE" ]; then
    echo
    echo " Mise à jour annulée : rien n'a été modifié."
    fin 0
  fi
  if [ -f "$SAISIE/app/index.html" ]; then
    CIBLE="$SAISIE"
  else
    echo
    echo " Ce dossier ne contient pas d'application HDJ (pas de app/index.html) :"
    echo "   $SAISIE"
  fi
done
CIBLE="$(cd "$CIBLE" && pwd -P)"
if [ -z "$CIBLE" ]; then
  echo
  echo " Dossier HDJ inaccessible. Rien n'a été modifié."
  fin 1
fi

if [ "$CIBLE" = "$NOUVEAU" ]; then
  echo
  echo " Ce Mettre-a-jour.command est celui du dossier installé lui-même. Lancez"
  echo " celui du NOUVEAU paquet HDJ (décompressé dans Téléchargements ou sur"
  echo " la clé USB, par exemple)."
  fin 1
fi

# --- 2. HDJ doit être fermé ---
while hdj_ouvert "$CIBLE"; do
  echo
  echo " HDJ est encore ouvert (fenêtre de l'application). Fermez-le :"
  echo " Cmd+Q dans la fenêtre HDJ (ou menu Chrome / Edge > Quitter)."
  if ! read -r -p " Puis appuyez sur Entrée (ou tapez A puis Entrée pour annuler). " REP; then REP="A"; fi
  case "$REP" in
    [Aa]*) echo; echo " Mise à jour annulée : rien n'a été modifié."; fin 0 ;;
  esac
done

# --- 3. noms : copie de sauvegarde app-ancien-AAAAMMJJ (jamais écrasée) ---
JOUR="$(date +%Y%m%d 2>/dev/null)"
[ -n "$JOUR" ] || JOUR="precedent"
ANCIEN="app-ancien-$JOUR"
N=1
while [ -e "$CIBLE/$ANCIEN" ]; do
  N=$((N + 1))
  ANCIEN="app-ancien-$JOUR-$N"
done
retirer_encours

# --- 4. copie du nouveau dossier app à côté de l'ancien (rien n'est encore
#        remplacé) ---
echo
echo " 1/3  Copie de la nouvelle application..."
if ! cp -R "$NOUVEAU/app" "$CIBLE/$ENCOURS" 2>/dev/null || [ ! -f "$CIBLE/$ENCOURS/index.html" ]; then
  retirer_encours
  echo
  echo " ECHEC : la copie de la nouvelle application a échoué : disque plein ou"
  echo " clé retirée ? Rien n'a été modifié dans $CIBLE."
  fin 1
fi
command -v xattr >/dev/null 2>&1 && xattr -dr com.apple.quarantine "$CIBLE/$ENCOURS" 2>/dev/null

# --- 5. ancien app -> app-ancien-AAAAMMJJ, puis nouveau -> app ---
echo " 2/3  Copie de sauvegarde de l'ancienne application : $ANCIEN"
if ! mv "$CIBLE/app" "$CIBLE/$ANCIEN" 2>/dev/null || [ -e "$CIBLE/app" ] || [ ! -f "$CIBLE/$ANCIEN/index.html" ]; then
  retirer_encours
  echo
  echo " ECHEC : l'ancien dossier app n'a pas pu être renommé : HDJ est"
  echo " peut-être encore ouvert. Rien n'a été modifié. Fermez HDJ et relancez"
  echo " Mettre-a-jour.command."
  fin 1
fi
echo " 3/3  Mise en place de la nouvelle application..."
if ! mv "$CIBLE/$ENCOURS" "$CIBLE/app" 2>/dev/null || [ ! -f "$CIBLE/app/index.html" ]; then
  [ -e "$CIBLE/app" ] || mv "$CIBLE/$ANCIEN" "$CIBLE/app"
  retirer_encours
  echo
  echo " ECHEC : la nouvelle application n'a pas pu être mise en place."
  echo " L'ancienne application a été remise en place ; les données n'ont pas"
  echo " été touchées. Fermez HDJ et relancez Mettre-a-jour.command."
  fin 1
fi

# --- emplacement noté pour la prochaine fois ---
mkdir -p "$(dirname "$MEMO")" 2>/dev/null && printf '%s\n' "$CIBLE" > "$MEMO"

echo
echo " Mise à jour terminée :"
echo "   - nouvelle application : $CIBLE/app"
echo "   - ancienne application : $CIBLE/$ANCIEN"
echo "     (copie de sauvegarde ; à supprimer dans quelques jours si tout va bien)"
echo "   - données              : $CIBLE/donnees (non modifiées)"
echo
echo " Relancez HDJ depuis le Dock (ou ~/Applications) et vérifiez vos patients."
echo " Pour revenir à la version précédente : HDJ fermé, supprimer le dossier"
echo " app, puis renommer $ANCIEN en app."
fin 0
